import * as THREE from 'three'; import { seeded } from '../core/math';
/** One material's triangles as a flat list: x y z nx ny nz u v per corner. */
type Soup = number[][]; const F = 8;
export interface Shard { geo: THREE.BufferGeometry; /** Center and half size in the model's own space. */ c: THREE.Vector3; h: THREE.Vector3; /** Pieces with the same number start out joined. */ grp: number }
interface Piece { soup: Soup; cuts: THREE.Vector4[]; lo: number[]; hi: number[]; grp: number }
/** Cuts a building into tilted, uneven pieces. Every break gets a face showing floors and rooms. */
export function shatter(soup: Soup, boxes: number[][], count: number, groups: number, seed: number): Shard[] {
  const R = seeded(seed), cap = soup.length; let ps: Piece[] = [bound({ soup: [...soup, []], cuts: [], lo: [], hi: [], grp: 0 })];
  while (ps.length < count) {
    // heights count for more, so a tower breaks into sections before it breaks into halves
    let best = -1, bs = 0; ps.forEach((p, i) => { const s = Math.max(p.hi[0] - p.lo[0], (p.hi[1] - p.lo[1]) * 0.85, p.hi[2] - p.lo[2]); if (s > bs) { bs = s; best = i; } }); const p = ps[best]; if (!p) break; const d = [p.hi[0] - p.lo[0], (p.hi[1] - p.lo[1]) * 0.85, p.hi[2] - p.lo[2]], a = d.indexOf(Math.max(...d)), n = new THREE.Vector3((R() - 0.5) * 0.5, (R() - 0.5) * 0.5, (R() - 0.5) * 0.5); n.setComponent(a, 1).normalize();
    const at = new THREE.Vector3(...([0, 1, 2].map((i) => (p.lo[i] + p.hi[i]) / 2 + (i === a ? (R() - 0.5) * 0.24 * (p.hi[i] - p.lo[i]) : 0)) as [number, number, number])), w = -n.dot(at), A: Soup = [], B: Soup = []; for (const s of p.soup) { const [x, y] = split(s, n, w); A.push(x); B.push(y); }
    for (const f of faces(boxes, p.cuts, n, w)) { fan(A[cap], [...f].reverse(), n.clone().negate()); fan(B[cap], f, n); }
    const next = [bound({ soup: A, cuts: [...p.cuts, new THREE.Vector4(n.x, n.y, n.z, w)], lo: [], hi: [], grp: p.grp }), bound({ soup: B, cuts: [...p.cuts, new THREE.Vector4(-n.x, -n.y, -n.z, -w)], lo: [], hi: [], grp: p.grp })].filter((q) => q.soup.some((s) => s.length)); if (next.length < 2) { p.lo = [0, 0, 0]; p.hi = [0, 0, 0]; if (ps.every((q) => q.hi[1] === q.lo[1])) break; continue; } ps.splice(best, 1, ...next); if (ps.length <= groups) ps.forEach((q, i) => { q.grp = i; });
  }
  return ps.filter((p) => p.soup.some((s) => s.length)).map((p) => { bound(p); const c = new THREE.Vector3((p.lo[0] + p.hi[0]) / 2, (p.lo[1] + p.hi[1]) / 2, (p.lo[2] + p.hi[2]) / 2), all = p.soup.flatMap((s) => s), n = all.length / F, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const o = i * F; pos.set([all[o], all[o + 1], all[o + 2]], i * 3); nor.set([all[o + 3], all[o + 4], all[o + 5]], i * 3); uv.set([all[o + 6], all[o + 7]], i * 2); } const geo = new THREE.BufferGeometry(); const at0 = new THREE.BufferAttribute(pos, 3); geo.setAttribute('position', at0); /* where it was before it fell: the broken faces draw their floors from this */ geo.setAttribute('org', at0); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); let at = 0; p.soup.forEach((s, i) => { if (s.length) geo.addGroup(at, s.length / F, i); at += s.length / F; }); return { geo, c, h: new THREE.Vector3((p.hi[0] - p.lo[0]) / 2, (p.hi[1] - p.lo[1]) / 2, (p.hi[2] - p.lo[2]) / 2), grp: p.grp }; });
}
function bound(p: Piece) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const s of p.soup) for (let i = 0; i < s.length; i += F) for (let k = 0; k < 3; k++) { if (s[i + k] < lo[k]) lo[k] = s[i + k]; if (s[i + k] > hi[k]) hi[k] = s[i + k]; } p.lo = lo; p.hi = hi; return p; }
function split(s: number[], n: THREE.Vector3, w: number): [number[], number[]] {
  const A: number[] = [], B: number[] = []; for (let t = 0; t < s.length; t += F * 3) {
    const d = [0, 1, 2].map((i) => s[t + i * F] * n.x + s[t + i * F + 1] * n.y + s[t + i * F + 2] * n.z + w); if (d[0] >= 0 && d[1] >= 0 && d[2] >= 0) { for (let i = 0; i < F * 3; i++) A.push(s[t + i]); continue; } if (d[0] <= 0 && d[1] <= 0 && d[2] <= 0) { for (let i = 0; i < F * 3; i++) B.push(s[t + i]); continue; }
    const a: number[][] = [], b: number[][] = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, P = s.slice(t + i * F, t + i * F + F); (d[i] >= 0 ? a : b).push(P); if (d[i] >= 0 !== d[j] >= 0) { const k = d[i] / (d[i] - d[j]), m = P.map((v, e) => v + (s[t + j * F + e] - v) * k); a.push(m); b.push(m); } }
    for (const [q, o] of [[a, A], [b, B]] as const) for (let i = 1; i + 1 < q.length; i++) o.push(...q[0], ...q[i], ...q[i + 1]);
  } return [A, B];
}
function clip(q: THREE.Vector3[], x: number, y: number, z: number, w: number) { const o: THREE.Vector3[] = [], d = q.map((p) => p.x * x + p.y * y + p.z * z + w); for (let i = 0; i < q.length; i++) { const j = (i + 1) % q.length; if (d[i] >= 0) o.push(q[i]); if (d[i] >= 0 !== d[j] >= 0) o.push(q[i].clone().lerp(q[j], d[i] / (d[i] - d[j]))); } return o; }
/** Where the plane passes through solid building, inside what earlier cuts left. */
function faces(boxes: number[][], cuts: THREE.Vector4[], n: THREE.Vector3, w: number) {
  const u = new THREE.Vector3(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0).cross(n).normalize(), v = n.clone().cross(u), o = n.clone().multiplyScalar(-w), L = 900, big = [[-L, -L], [L, -L], [L, L], [-L, L]].map(([a, b]) => o.clone().addScaledVector(u, a).addScaledVector(v, b)), out: THREE.Vector3[][] = [];
  for (const [x0, x1, z0, z1, h, y0 = 0] of boxes) { let q = big; for (const [x, y, z, k] of [[1, 0, 0, -x0 - 0.12], [-1, 0, 0, x1 - 0.12], [0, 0, 1, -z0 - 0.12], [0, 0, -1, z1 - 0.12], [0, 1, 0, -y0], [0, -1, 0, h - 0.1]]) if (q.length) q = clip(q, x, y, z, k); for (const c of cuts) if (q.length) q = clip(q, c.x, c.y, c.z, c.w); if (q.length > 2) out.push(q); } return out;
}
function fan(o: number[], q: THREE.Vector3[], n: THREE.Vector3) { for (let i = 1; i + 1 < q.length; i++) for (const p of [q[0], q[i], q[i + 1]]) o.push(p.x, p.y, p.z, n.x, n.y, n.z, 0, 0); }
/** Broken concrete: floor slabs with dark rooms between them. */
export function breakMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0x8d877c, roughness: 0.95, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'break'; m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 org; varying vec3 vB,vBn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=org; vBn=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vB,vBn; float bh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5);} float bn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(bh(i),bh(i+vec3(1,0,0)),f.x),mix(bh(i+vec3(0,1,0)),bh(i+vec3(1,1,0)),f.x),f.y),mix(mix(bh(i+vec3(0,0,1)),bh(i+vec3(1,0,1)),f.x),mix(bh(i+vec3(0,1,1)),bh(i+vec3(1,1,1)),f.x),f.y),f.z);}')
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float n=bn(vB*1.3)*.6+bn(vB*4.1)*.4, side=1.-smoothstep(.55,.8,abs(vBn.y)); vec3 q=vB+(n-.5)*.5; float fl=smoothstep(.36,.40,abs(fract(q.y/3.3)-.5)), wl=max(smoothstep(.44,.47,abs(fract(q.x/6.4)-.5)),smoothstep(.44,.47,abs(fract(q.z/6.4)-.5))); float room=side*(1.-max(fl,wl)); vec3 rm=mix(vec3(.10,.09,.085),vec3(.34,.27,.2),bh(floor(vec3(q.x/6.4,q.y/3.3,q.z/6.4)))*.55); diffuseColor.rgb*=.62+.62*n; diffuseColor.rgb=mix(diffuseColor.rgb,rm*(.5+.8*n),room*.92); }`); }; return m;
}
