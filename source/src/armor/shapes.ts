import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { clamp, lerp } from '../core/math';
/** y, half-width, half-depth, x offset, z offset */
export type Ring = [number, number, number, number?, number?];
const D = Math.PI / 180;
/** Level of refinement: 1 as modeled, 2 subdivides every surface once more so curves and corners stay round up close. */ export const detail = { k: 1, /** Share of plate segments to keep. Enemy copies of the armor are seen from afar. */ share: 1 };
export function ringAt(R: Ring[], t: number): Required<Ring> {
  const f = clamp(t) * (R.length - 1), i = Math.min(Math.floor(f), R.length - 2), u = f - i, g = (k: number, j: number) => (R[clamp(k, 0, R.length - 1)][j] ?? 0) as number;
  const c = (j: number) => { const a = g(i - 1, j), b = g(i, j), d = g(i + 1, j), e = g(i + 2, j); return 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u); };
  return [lerp(g(i, 0), g(i + 1, 0), u), Math.max(c(1), 0.001), Math.max(c(2), 0.001), c(3), c(4)];
}
/** Point on a superellipse loft. Angle 0 faces +Z, positive turns toward +X. */
export function onRing(R: Ring[], t: number, deg: number, n: number, inset = 0): [number, number, number] {
  const [y, rx, rz, cx, cz] = ringAt(R, t), a = deg * D, s = Math.sin(a), c = Math.cos(a), e = 2 / n;
  const px = Math.sign(s) * Math.pow(Math.abs(s), e), pz = Math.sign(c) * Math.pow(Math.abs(c), e);
  return [cx + px * Math.max(rx - inset, 0.001), y, cz + pz * Math.max(rz - inset, 0.001)];
}
/** A curved plate with thickness and beveled edges, cut from a loft between two angles. */
export function plate(R: Ring[], a0: number, a1: number, n: number, seg: number, th = 0.012, o: { rows?: number; t0?: number; t1?: number; skew?: number; flat?: boolean; /** How much narrower the plate gets at its low and high end, 0 to 1. */ lo?: number; hi?: number; /** How far the middle of the low and high edge is pushed along the loft. */ vlo?: number; vhi?: number; /** Side the taper keeps: -1 the a0 edge, 1 the a1 edge. */ keep?: number } = {}): THREE.BufferGeometry {
  seg *= detail.k * detail.share; const full = a1 - a0 >= 359, rows = Math.max(o.flat ? 1 : 2, Math.round((o.rows ?? Math.max(o.vlo || o.vhi || o.lo || o.hi ? 5 : 2, Math.ceil((R.length - 1) * 2.4))) * (o.flat ? 1 : detail.k * detail.share))), cols = Math.max(2, Math.round((seg * (a1 - a0)) / 180)), t0 = o.t0 ?? 0, t1 = o.t1 ?? 1, bev = th * 0.45;
  const us: [number, number][] = [], vs: [number, number][] = [];
  const bu = Math.min(0.06, 0.5 / cols), bv = Math.min(0.06, 0.4 / rows);
  if (full) for (let i = 0; i <= cols; i++) us.push([i / cols, 0]); else { us.push([0, th], [0, bev]); for (let i = 0; i <= cols; i++) us.push([lerp(bu, 1 - bu, i / cols), 0]); us.push([1, bev], [1, th]); }
  vs.push([0, th], [0, bev]); for (let i = 0; i <= rows; i++) vs.push([lerp(bv, 1 - bv, i / rows), 0]); vs.push([1, bev], [1, th]);
  const pos: number[] = [], idx: number[] = [], W = us.length;
  const shaped = !!(o.lo || o.hi || o.vlo || o.vhi), at = (v: number, u: number, d: number) => { let t = lerp(t0, t1, v), a = lerp(a0, a1, u); if (shaped) { const k = 1 - (o.lo ?? 0) * (1 - v) ** 1.6 - (o.hi ?? 0) * v ** 1.6, c = o.keep === -1 ? a0 : o.keep === 1 ? a1 : (a0 + a1) / 2, p = o.keep === -1 ? 1 - u : o.keep === 1 ? u : 1 - Math.abs(2 * u - 1); a = c + (a - c) * k; t += p * ((o.vlo ?? 0) * (1 - v) + (o.vhi ?? 0) * v); } return onRing(R, t, a + (o.skew ?? 0) * (v - 0.5), n, d); };
  for (const [v, iv] of vs) for (const [u, iu] of us) pos.push(...at(v, u, Math.max(iu, iv)));
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1; idx.push(a, b, d, a, d, c); }
  // back face, so open plates read as solid from any side
  // plate-space coordinates in meters, used to cut seams and rivets into the paint
  const mid = onRing(R, lerp(t0, t1, 0.5), a0, n), pw = (() => { let L = 0, p = mid; for (let i = 1; i <= 8; i++) { const q = onRing(R, lerp(t0, t1, 0.5), lerp(a0, a1, i / 8), n); L += Math.hypot(q[0] - p[0], q[2] - p[2]); p = q; } return L; })(), ph = Math.abs(ringAt(R, t1)[0] - ringAt(R, t0)[0]), pl: number[] = []; for (const [v] of vs) for (const [u] of us) pl.push(u * pw, v * ph, full ? -pw : pw, ph);
  const m = pos.length / 3; for (let i = 0; i < us.length * 2; i++) pl.push(0, 0, 0, 0); for (const v of [0, 1]) for (const u of us) pos.push(...at(v, u[0], th));
  if (!full) for (let i = 0; i < W - 1; i++) idx.push(m + i, m + W + i + 1, m + i + 1, m + i, m + W + i, m + W + i + 1);
  const rising = ringAt(R, t1)[0] > ringAt(R, t0)[0]; if (!rising) for (let i = 0; i < idx.length; i += 3) { const k = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = k; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('pl', new THREE.Float32BufferAttribute(pl, 4)); g.setIndex(idx);
  return toCreasedNormals(g, o.flat ? 0.05 : 0.62);
}
export const solid = (R: Ring[], n = 2, seg = 10, rows?: number) => plate(R, -180, 180, n, seg, 0.01, { rows });
const strip = (g: THREE.BufferGeometry) => { const x = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(x.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'pl') x.deleteAttribute(k); if (!x.attributes.pl) x.setAttribute('pl', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 4), 4)); return x; };
/** A cylinder with its edges rounded over, like a part from a lathe. */
function turned(r0: number, r1: number, h: number, s: number) { const e = Math.min(h * 0.22, Math.min(r0, r1) * 0.2, 0.012), p: THREE.Vector2[] = [new THREE.Vector2(0, -h / 2)], n = 3; if (Math.min(r0, r1) < 0.004) return new THREE.CylinderGeometry(r0, r1, h, s, 1); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push(new THREE.Vector2(r1 - e + Math.sin(a) * e, -h / 2 + e - Math.cos(a) * e)); } for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push(new THREE.Vector2(r0 - e + Math.cos(a) * e, h / 2 - e + Math.sin(a) * e)); } p.push(new THREE.Vector2(0, h / 2)); return toCreasedNormals(new THREE.LatheGeometry(p, s), 0.7); }
/** Corner cutting: each pass replaces a corner with two softer ones, and long edges stay straight. */
function soften(p: [number, number][], th: number) { for (let k = 0; k < 2; k++) { const o: [number, number][] = []; p.forEach((b, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], q = (e: [number, number]): [number, number] => { const L = Math.hypot(e[0] - b[0], e[1] - b[1]), t = Math.min(0.25, (th * (k ? 0.22 : 0.6)) / (L || 1)); return [b[0] + (e[0] - b[0]) * t, b[1] + (e[1] - b[1]) * t]; }; o.push(q(a), q(c)); }); p = o; } return p; }
export const box = (w: number, h: number, d: number, r = 0.2) => strip(new RoundedBoxGeometry(w, h, d, detail.k > 1 ? 4 : 2, Math.min(w, h, d) * r));
export const cyl = (r0: number, r1: number, h: number, s = 16, open = false) => strip(detail.k > 1 && !open && h > 0.012 ? turned(r0, r1, h, s * 2) : new THREE.CylinderGeometry(r0, r1, h, detail.k > 1 ? s * 2 : s, 1, open));
export const tor = (r: number, t: number, s = 24) => strip(new THREE.TorusGeometry(r, t, detail.k > 1 ? 12 : 8, s * detail.k));
export const ball = (r: number, s = 14) => strip(new THREE.SphereGeometry(r, s * detail.k, Math.round(s * 0.7) * detail.k));
/** Extruded outline in XY, centered in Z, with a small bevel. */
export function blade(pts: [number, number][], th: number, bev = 0.25) {
  if (detail.k > 1) pts = soften(pts, th); const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1]))), b = th * bev;
  return toCreasedNormals(strip(new THREE.ExtrudeGeometry(s, { depth: th - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: detail.k > 1 ? 3 : 1, curveSegments: 6 }).translate(0, 0, -th / 2 + b)), detail.k > 1 ? 0.62 : 0.4);
}
export type Kind = 'main' | 'accent' | 'dark' | 'glow' | 'steel' | 'glass';
/** Collects geometry by joint and material, then merges it. */
export class Kit {
  /** Joints that sit on the center line, so mirrored parts stay on the same joint. */
  constructor(private solo = new Set(['spine', 'hips', 'head'])) {}
  bins = new Map<string, THREE.BufferGeometry[]>();
  add(joint: string, kind: Kind, g: THREE.BufferGeometry, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1) {
    const q = strip(g).clone(), sc = typeof s === 'number' ? [s, s, s] : s;
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(sc as [number, number, number]))));
    if (sc[0] * sc[1] * sc[2] < 0) flip(q); const k = joint + '|' + kind; (this.bins.get(k) ?? this.bins.set(k, []).get(k)!).push(q);
  }
  /** Adds to the left joint and mirrors to the right (left is +X). */
  pair(joint: string, kind: Kind, g: THREE.BufferGeometry, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1, dir?: [number, number]) {
    if (dir) g = strip(g).clone().applyMatrix4(new THREE.Matrix4().makeRotationY(dir[1]).multiply(new THREE.Matrix4().makeRotationX(dir[0])));
    const l = this.solo.has(joint);
    this.add(l ? joint : joint + 'L', kind, g, p, r, s);
    const sc = typeof s === 'number' ? [s, s, s] : s, q = strip(g).clone();
    q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(sc as [number, number, number]))).premultiply(new THREE.Matrix4().makeScale(-1, 1, 1)));
    if (sc[0] * sc[1] * sc[2] > 0) flip(q); const k = (l ? joint : joint + 'R') + '|' + kind; (this.bins.get(k) ?? this.bins.set(k, []).get(k)!).push(q);
  }
  build() { return [...this.bins].map(([k, g]) => { const [joint, kind] = k.split('|'); return { joint, kind: kind as Kind, geo: mergeGeometries(g)!, parts: g.map((x) => x.attributes.position.count) }; }); }
}
function flip(g: THREE.BufferGeometry) { for (const a of [g.attributes.position, g.attributes.normal]) { const r = a.array as Float32Array; for (let i = 0; i < r.length; i += 9) for (let j = 0; j < 3; j++) { const t = r[i + 3 + j]; r[i + 3 + j] = r[i + 6 + j]; r[i + 6 + j] = t; } } const p = g.attributes.pl?.array as Float32Array | undefined; if (p) for (let i = 0; i < p.length; i += 12) for (let j = 0; j < 4; j++) { const t = p[i + 4 + j]; p[i + 4 + j] = p[i + 8 + j]; p[i + 8 + j] = t; } }
