import * as THREE from 'three';
import DATA from './elms.json';
// "High Detail Elm Tree Collection" by Jagobo (sketchfab.com/Jagobo), CC BY 4.0.
// Four trees, reduced for close range and baked to crossed cards for distance.
interface Pack { p: string; n: string; u: string; s: number; i: string }
export interface Tree { x: number; y: number; z: number; s: number; r: number; v: number }
const RANGE = 85, CAP = 22, W = 9 * 0.62, TOP = 9 * 1.02, BOTTOM = TOP - W * 2;
const un = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const pending: Promise<void>[] = [];
/** Starts a texture load; `texturesReady` settles when all of them are in. */
export const loadTex = (url: string) => { let done = () => {}; pending.push(new Promise<void>((r) => { done = r; })); return new THREE.TextureLoader().load(url, done, undefined, done); };
export const texturesReady = () => Promise.all(pending);
const tex = (url: string, wrap = false) => { const t = loadTex(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
function unpack(k: Pack) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(new Int16Array(un(k.p)), (x) => x / 2500), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(un(k.n)), 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(new Int16Array(un(k.u)), (x) => x * k.s), 2)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(un(k.i)), 1)); return g;
}
/** Two crossed cards; the per-instance variant picks the atlas column. */
function cards() {
  const p: number[] = [], n: number[] = [], u: number[] = [], ix: number[] = [];
  for (let k = 0; k < 2; k++) { const b = p.length / 3; for (const [a, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const h = y ? TOP : BOTTOM; p.push(k ? 0 : a * W, h, k ? -a * W : 0); const l = Math.hypot(a * 0.6, 1); n.push(k ? 0 : (a * 0.6) / l, 1 / l, k ? (-a * 0.6) / l : 0); u.push((a + 1) / 8, (1 - k) / 2 + y / 2); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
export class Trees {
  private near: THREE.InstancedMesh[] = []; private bins: { im: THREE.InstancedMesh; list: Tree[]; c: THREE.Vector3; r: number }[] = []; private hidden: { im: THREE.InstancedMesh; i: number; t: Tree }[] = []; private last = new THREE.Vector3(1e9, 0, 0);
  constructor(list: Tree[], group: THREE.Group, cull: THREE.Object3D[]) {
    const bark = new THREE.MeshStandardMaterial({ map: tex(DATA.barkT, true), roughness: 0.95 }), leaf = new THREE.MeshStandardMaterial({ map: tex(DATA.leafT), alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.75, color: 0xdde6c4 }); for (const m of [bark, leaf]) m.map!.flipY = false;
    // keep both faces lit from the canopy normal, so leaves do not flip dark when seen from behind
    const flat = (s: { fragmentShader: string }) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;'); }; leaf.onBeforeCompile = flat;
    for (const v of DATA.v as { bark: Pack; leaf: Pack }[]) for (const [g, m] of [[v.bark, bark], [v.leaf, leaf]] as const) { const im = new THREE.InstancedMesh(unpack(g), m, CAP); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = im.receiveShadow = true; this.near.push(im); group.add(im); }
    const fm = new THREE.MeshStandardMaterial({ map: tex(DATA.far), color: 0x8d9a6c, alphaTest: 0.32, side: THREE.DoubleSide, roughness: 0.9 }); fm.onBeforeCompile = (s) => { flat(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x+=kind*.25;'); };
    const base = cards(), bins = new Map<string, Tree[]>(); for (const t of list) { const k = `${Math.floor(t.x / 600)}|${Math.floor(t.z / 600)}`; (bins.get(k) ?? bins.set(k, []).get(k)!).push(t); }
    for (const l of bins.values()) { const g = base.clone(); g.setAttribute('kind', new THREE.InstancedBufferAttribute(Float32Array.from(l, (t) => t.v), 1)); const im = new THREE.InstancedMesh(g, fm, l.length); l.forEach((t, i) => im.setMatrixAt(i, this.mat(t))); im.computeBoundingSphere(); im.receiveShadow = true; const c = im.boundingSphere!.center.clone(); im.userData.c = c; im.userData.d = 2200; this.bins.push({ im, list: l, c, r: im.boundingSphere!.radius }); group.add(im); cull.push(im); }
  }
  private M = new THREE.Matrix4(); private Q = new THREE.Quaternion(); private P = new THREE.Vector3(); private S = new THREE.Vector3();
  private mat(t: Tree) { return this.M.compose(this.P.set(t.x, t.y, t.z), this.Q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.r), this.S.setScalar(t.s)); }
  /** Swaps cards for full trees around the camera. */
  update(cam: THREE.Vector3) {
    if (cam.distanceToSquared(this.last) < 64) return; this.last.copy(cam); const dirty = new Set<THREE.InstancedMesh>(); for (const h of this.hidden) { h.im.setMatrixAt(h.i, this.mat(h.t)); dirty.add(h.im); } this.hidden = [];
    const c: { im: THREE.InstancedMesh; i: number; t: Tree; d: number }[] = []; for (const b of this.bins) { if (b.c.distanceTo(cam) > b.r + RANGE) continue; b.list.forEach((t, i) => { const d = Math.hypot(t.x - cam.x, t.y + 5 - cam.y, t.z - cam.z); if (d < RANGE) c.push({ im: b.im, i, t, d }); }); }
    c.sort((a, b) => a.d - b.d); const n = [0, 0, 0, 0], zero = new THREE.Matrix4().makeScale(0, 0, 0); for (const x of c) { const v = x.t.v; if (n[v] >= CAP) continue; const m = this.mat(x.t); this.near[v * 2].setMatrixAt(n[v], m); this.near[v * 2 + 1].setMatrixAt(n[v]++, m); x.im.setMatrixAt(x.i, zero); dirty.add(x.im); this.hidden.push(x); }
    this.near.forEach((m, i) => { m.count = n[i >> 1]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }); dirty.forEach((m) => { m.instanceMatrix.needsUpdate = true; });
  }
}
