import { mirrored } from './mirror'; import { handheld } from '../core/save'; import { scarred } from './scars'; import { breakMat, shatter, type Shard, type Soup } from './shatter';
import * as THREE from 'three';
import DATA from './buildings.json';
import { loadTex } from './trees';
// Building models by aitortilla01 and others (sketchfab.com), CC BY 4.0; see README for the full list.
interface Part { t: string; th: number; alpha: boolean; near: number[]; mid: number[]; far: number[]; c: string }
interface Raw { w: number; d: number; h: number; boxes: number[][]; parts: Part[]; p: string; n: string; u: string; s: number; i: string; m: string; f: string }
const RAW = DATA as unknown as Record<string, Raw>;
export interface Placed { m: string; x: number; z: number; s: number; r: number; tint: number }
export const has = (m: string) => m in RAW;
export const info = (m: string) => RAW[m];
const un = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
/** Collision boxes of a placed building in world space: [x, z, w, d, top, bottom]. Made from the models by tools/fit.mjs. */
export function solids(b: Placed) {
  return RAW[b.m].boxes.map(([x0, x1, z0, z1, h, y0 = 0]) => { let cx = ((x0 + x1) / 2) * b.s, cz = ((z0 + z1) / 2) * b.s, w = (x1 - x0) * b.s, d = (z1 - z0) * b.s; for (let i = 0; i < b.r; i++) { [cx, cz] = [cz, -cx]; [w, d] = [d, w]; } return [b.x + cx, b.z + cz, w, d, h * b.s, y0 * b.s]; });
}
function material(raw: Part, night: { value: number }) {
  const map = loadTex(raw.t); map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map, color: raw.c, side: raw.alpha ? THREE.DoubleSide : THREE.FrontSide, roughness: 0.85, metalness: 0, alphaTest: raw.alpha ? 0.5 : 0 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uNight = night; s.uniforms.uTh = { value: raw.th };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vLn; flat varying float vSeed;').replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sc=length(instanceMatrix[1].xyz); vL=position; vLn=normal; vSeed=fract(dot(instanceMatrix[3].xz,vec2(.0137,.0291)));');
    // the darkest part of each wall texture is its glazing: make it reflective by day and light some rooms at night
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL,vLn; flat varying float vSeed; uniform float uNight,uTh; float gWin=0.; vec3 gLit=vec3(0.); float bh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}')
      .replace('#include <map_fragment>', `#include <map_fragment>
      { float lum=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722)); vec3 n=normalize(vLn); float wall=1.-smoothstep(.25,.45,abs(n.y)); gWin=wall*(1.-smoothstep(uTh*.75,uTh*1.15,lum))*step(.6,vL.y);
        vec2 t=normalize(vec2(-n.z,n.x)+1e-4); vec2 g=vec2(dot(vL.xz,t)/3.4,vL.y/3.3), id=floor(g); float r=bh(id+vSeed*211.+floor(n.x*3.)*7.), fl=bh(vec2(id.y,vSeed*97.)); float on=step(.68,r*.75+fl*.25); float far=clamp(max(fwidth(g.x),fwidth(g.y))*1.6-.4,0.,1.); on=mix(on,.3,far);
        gLit=mix(vec3(1.,.72,.4),vec3(.7,.8,.92),step(.85,fract(r*17.)))*gWin*on*uNight*(.5+.7*fract(r*53.)); gLit+=wall*step(vL.y,4.2)*step(.8,vL.y)*sampledDiffuseColor.rgb*vec3(1.,.78,.5)*uNight*1.1; }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.14,gWin*.85);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=gWin*.45;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gLit;');
  }; return m;
}
/** All placed buildings: three levels of detail, picked by distance, with off-screen ones skipped. */
export class Buildings {
  private sets: { lod: THREE.InstancedMesh[]; list: Placed[]; m: THREE.Matrix4[]; c: THREE.Color[]; top: number; rad: number }[] = []; private cut = new Map<string, Shard[]>(); private inside?: THREE.Material; private pos = new THREE.Vector3(1e9, 0, 0); private dir = new THREE.Vector3();
  constructor(list: Placed[], group: THREE.Group, night: { value: number }, private range: number) {
    const by = new Map<string, Placed[]>(); for (const b of list) (by.get(b.m) ?? by.set(b.m, []).get(b.m)!).push(b);
    for (const [k, l] of by) {
      const raw = RAW[k], pos = new THREE.BufferAttribute(Float32Array.from(new Int16Array(un(raw.p)), (x) => x / 180), 3), nor = new THREE.BufferAttribute(new Int8Array(un(raw.n)), 3, true), uv = new THREE.BufferAttribute(Float32Array.from(new Int16Array(un(raw.u)), (x) => x * raw.s), 2);
      const mats = raw.parts.map((p) => mirrored(scarred(material(p, night), 'building'), 4.5)), mat = mats.length > 1 ? mats : mats[0], Q = new THREE.Quaternion(), up = THREE.Object3D.DEFAULT_UP;
      const lod = ([['i', 'near'], ['m', 'mid'], ['f', 'far']] as const).map(([ix, gk], n) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('uv', uv); g.setIndex(new THREE.BufferAttribute(new Uint16Array(un(raw[ix])), 1)); if (mats.length > 1) raw.parts.forEach((p, i) => g.addGroup(p[gk][0], p[gk][1], i)); const im = new THREE.InstancedMesh(g, mat, l.length); im.setColorAt(0, new THREE.Color()); im.frustumCulled = false; im.castShadow = n < 2; im.receiveShadow = true; group.add(im); return im; });
      this.sets.push({ lod, list: l, top: raw.h, rad: Math.hypot(raw.w, raw.d, raw.h) / 2, m: l.map((b) => new THREE.Matrix4().compose(new THREE.Vector3(b.x, 0.36, b.z), Q.setFromAxisAngle(up, (b.r * Math.PI) / 2), new THREE.Vector3(b.s, b.s, b.s))), c: l.map((b) => new THREE.Color(b.tint, b.tint * 0.99, b.tint * 0.97)) });
    }
  }
  /** The pieces a building breaks into, cut once per model, with what they are made of and where the building stands. */
  pieces(b: Placed, count: number, groups: number) {
    const s = this.sets.find((x) => x.list.includes(b))!, id = b.m + count; let c = this.cut.get(id); if (!c) { const g = s.lod[1].geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index!, soup = (g.groups.length ? g.groups : [{ start: 0, count: ix.count }]).map((q) => { const o: number[] = []; for (let i = q.start; i < q.start + q.count; i++) { const v = ix.getX(i); o.push(p.getX(v), p.getY(v), p.getZ(v), n.getX(v), n.getY(v), n.getZ(v), u.getX(v), u.getY(v)); } return o; }); this.cut.set(id, (c = shatter(soup, RAW[b.m].boxes, count, groups, 7 + count))); }
    const w = s.lod[1].material, i = s.list.indexOf(b); return { shards: c, mats: [...(Array.isArray(w) ? w : [w]), (this.inside ??= breakMat())], at: this.home.get(b) ?? s.m[i], tint: s.c[i] };
  }
  private whole = new Map<string, Soup>();
  /** Triangles of a building (fewer on phones) for cutting into, with what they are made of. */
  model(b: Placed) { const s = this.sets.find((x) => x.list.includes(b))!, L = s.lod[handheld ? 1 : 0], w = L.material, i = s.list.indexOf(b); let c = this.whole.get(b.m); if (!c) { const g = L.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, ix = g.index!; c = (g.groups.length ? g.groups : [{ start: 0, count: ix.count }]).map((q) => { const o: number[] = []; for (let k = q.start; k < q.start + q.count; k++) { const v = ix.getX(k); o.push(p.getX(v), p.getY(v), p.getZ(v), n.getX(v), n.getY(v), n.getZ(v), u.getX(v), u.getY(v)); } return o; }); c.push([]); this.whole.set(b.m, c); } return { soup: c, boxes: RAW[b.m].boxes, mats: [...(Array.isArray(w) ? w : [w]), (this.inside ??= breakMat())], at: this.home.get(b) ?? s.m[i], tint: s.c[i] }; }
  private dirty = false; private gone = new Set<Placed>(); private home = new Map<Placed, THREE.Matrix4>();
  /** Moves a building by `m`, puts it back with null, or hides it. */
  shift(b: Placed, m: THREE.Matrix4 | null, gone: boolean) { this.dirty = true; if (gone) this.gone.add(b); else this.gone.delete(b); const s = this.sets.find((x) => x.list.includes(b)); if (!s) return; const i = s.list.indexOf(b); let h = this.home.get(b); if (!h) this.home.set(b, (h = s.m[i].clone())); s.m[i].copy(h); if (m) s.m[i].premultiply(m); }
  update(cam: THREE.Vector3, q: THREE.Quaternion) {
    const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q); if (!this.dirty && cam.distanceToSquared(this.pos) < 36 && f.dot(this.dir) > 0.9995) return; this.dirty = false; this.pos.copy(cam); this.dir.copy(f); const n = [0, 0, 0];
    for (const s of this.sets) {
      n.fill(0); s.list.forEach((p, i) => { if (this.gone.has(p)) return;
        const x = p.x - cam.x, z = p.z - cam.z, h = s.top * p.s, d = Math.hypot(x, z, Math.max(0, cam.y - h)), y = h / 2 - cam.y, len = Math.hypot(x, y, z), rad = s.rad * p.s;
        // a wide cone around the view; anything close stays, since its shadow may fall into the picture
        if (d > 300 && len > rad) { const c = (x * f.x + y * f.y + z * f.z) / len, a = Math.asin(Math.min(1, rad / len)); if (Math.acos(Math.max(-1, Math.min(1, c))) > 1.02 + a) return; }
        const e = d * Math.min(2.2, Math.max(0.7, 60 / rad)), k = e < this.range ? 0 : e < this.range * 3 ? 1 : 2, im = s.lod[k]; im.setMatrixAt(n[k], s.m[i]); im.setColorAt(n[k]++, s.c[i]);
      });
      s.lod.forEach((im, k) => { im.count = n[k]; im.visible = n[k] > 0; if (n[k]) { im.instanceMatrix.needsUpdate = true; im.instanceColor!.needsUpdate = true; } });
    }
  }
}
