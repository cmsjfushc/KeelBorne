import * as THREE from 'three';
import { clamp, damp, lerp, rand, smooth, V } from '../core/math';
import { audio } from '../engine/audio';
import type { FX } from '../engine/fx';
import { SLOT_NAMES, type Slot } from '../data/frames';
import { HANDOFF, ORDER, RETRACT, STAGES, STYLES, TIMES, type Style } from '../data/suitup';
import type { Suit } from './suit';
type Slice = { tris: number[]; geo: THREE.BufferGeometry };
/** One physical plate, cut from the suit's own geometry. */
interface Shard { mesh: THREE.Mesh; slot: string; side: number; r: number; c: THREE.Vector3; dock: THREE.Vector3; start: THREE.Vector3; axis: THREE.Vector3; turn: number; t0: number; t1: number; locked: boolean; still: boolean }
interface Key { t: number; az: number; y: number; up: number; d: number; fov: number }
export interface SuitUpOptions { mode: 'deploy' | 'switch'; style: () => Style; fx: FX; scene: THREE.Scene; swap?: () => void; handoff?: boolean; onDone: (skipped: boolean) => void; onCancel?: () => void }
const HOLO = '#5fb4ff', WRAP: Record<string, 'x' | 'z'> = { boots: 'z', shins: 'z', thighs: 'z', upperArms: 'z', forearms: 'x', gauntlets: 'x', chest: 'x', waist: 'z', helmet: 'z', faceplate: 'x' };
const FALLBACK: Record<string, [number, number, number]> = { boots: [0, -0.2, 0.9], knees: [0, 0, 1], core: [0, 0, 1], back: [0, 0, -1], thrusters: [0, 0, -1], helmet: [0, 1, -0.2], faceplate: [0, 0, 1], hands: [0, -1, 0.2], chest: [0, 0, 1] };
const PITCH = [1, 0.78, 0.68, 1.02, 1.24, 1];
function slice(s: Slice) {
  const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(s.geo.attributes)) { const k = a.itemSize * 3, src = a.array as Float32Array, out = new Float32Array(s.tris.length * k); s.tris.forEach((t, i) => out.set(src.subarray(t * k, t * k + k), i * k)); g.setAttribute(n, new THREE.BufferAttribute(out, a.itemSize)); }
  g.computeBoundingSphere(); return g;
}
/** Subdivides triangles that cross the center plane, so shell halves part along a clean seam. */
function seam(geo: THREE.BufferGeometry, parts: number[], axis: 'x' | 'z') {
  const names = Object.keys(geo.attributes), src = names.map((n) => geo.attributes[n]), out: number[][] = names.map(() => []), P = names.indexOf('position'), ax = axis === 'x' ? 0 : 2, counts: number[] = []; let at = 0;
  const get = (i: number) => src.map((a) => Array.from((a.array as Float32Array).subarray(i * a.itemSize, (i + 1) * a.itemSize))), mix = (a: number[][], b: number[][]) => { const d = a[P][ax] / (a[P][ax] - b[P][ax]); const r = a.map((q, i) => q.map((v, j) => v + (b[i][j] - v) * d)); r[P][ax] = 0; return r; };
  for (const n of parts) { let c = 0; const put = (...v: number[][][]) => { for (const q of v) q.forEach((x, i) => { for (const y of x) out[i].push(y); }); c += v.length; }; for (let i = at; i < at + n; i += 3) { const v = [get(i), get(i + 1), get(i + 2)], s = v.map((q) => (q[P][ax] >= 0 ? 1 : -1)); if (s[0] === s[1] && s[1] === s[2]) { put(...v); continue; } const k = s[0] === s[1] ? 2 : s[0] === s[2] ? 1 : 0, a = v[k], b = v[(k + 1) % 3], d = v[(k + 2) % 3], ab = mix(a, b), ad = mix(a, d); put(a, ab, ad, ab, b, d, ab, d, ad); } at += n; counts.push(c); }
  const g = new THREE.BufferGeometry(); names.forEach((n, i) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(out[i]), src[i].itemSize))); return { g, counts };
}
/** Splits a merged mesh back into its plates. Wrapped shells open into two halves, and bolts ride with the nearest plate. */
function cut(geo: THREE.BufferGeometry, parts: number[], wrap?: 'x' | 'z') {
  if (wrap) { const s = seam(geo, parts, wrap); geo = s.g; parts = s.counts; }
  const pos = geo.attributes.position, box = new THREE.Box3(), v = V(), big: { s: Slice; c: THREE.Vector3 }[] = [], small: { tris: number[]; c: THREE.Vector3 }[] = []; let at = 0;
  const mid = (t: number, a: 'x' | 'z') => { const g = a === 'x' ? pos.getX.bind(pos) : pos.getZ.bind(pos); return g(t * 3) + g(t * 3 + 1) + g(t * 3 + 2); };
  for (const n of parts) {
    const tris = Array.from({ length: n / 3 }, (_, i) => at / 3 + i); box.makeEmpty(); for (let i = at; i < at + n; i++) box.expandByPoint(v.fromBufferAttribute(pos, i)); at += n; const size = box.getSize(V()), c = box.getCenter(V());
    if (size.length() < 0.075) { small.push({ tris, c }); continue; }
    if (wrap && box.min[wrap] < -0.02 && box.max[wrap] > 0.02 && size.length() > 0.12) for (const k of [-1, 1]) { const h = tris.filter((t) => (mid(t, wrap) >= 0 ? 1 : -1) === k); if (h.length) { const q = c.clone(); q[wrap] = k > 0 ? box.max[wrap] / 2 : box.min[wrap] / 2; big.push({ s: { tris: h, geo }, c: q }); } }
    else big.push({ s: { tris, geo }, c });
  }
  if (!big.length && small.length) big.push({ s: { tris: [], geo }, c: small[0].c }); for (const q of small) { const b = big.reduce((a, x) => (x.c.distanceToSquared(q.c) < a.c.distanceToSquared(q.c) ? x : a)); for (const t of q.tris) b.s.tris.push(t); } return big.map((b) => b.s);
}
/** Where a plate starts, in suit space with feet near y = -1. */
function entry(st: Style, i: number, n: number, side: number, at: THREE.Vector3) {
  const a = i * 2.39996, o = V();
  switch (st.entry) {
    case 'crane': return o.set((side || (i % 2 ? 1 : -1)) * rand(2, 2.5), rand(0.1, 0.7), rand(-0.9, -0.3)); case 'sweep': return o.set(Math.sin(a) * 2.3, at.y + rand(-0.5, 0.7), Math.cos(a) * 2.3);
    case 'feather': return o.set((side || Math.sin(a)) * rand(0.6, 2), at.y + rand(0, 0.8), -rand(2.4, 3.2)); case 'drop': return o.set(at.x * 1.6 + rand(-0.2, 0.2), rand(2.4, 3.2), at.z * 1.4);
    case 'unfold': return o.set(at.x * 2.2 + rand(-0.15, 0.15), at.y * 0.6 + rand(-0.2, 0.2), at.z - 0.55); case 'forge': return o.set(Math.sin(a) * 1.35, -0.96, Math.cos(a) * 1.35);
    case 'storm': return o.randomDirection().multiplyScalar(rand(1.7, 2.3)).setY(Math.abs(o.y) - 0.3); case 'halo': { const q = (i / Math.max(n, 1)) * 6.283; return o.set(Math.sin(q) * 1.45, 0.15 + Math.cos(q) * 1.1, -0.6); }
  }
}
/**
 * Plays every suit-up in the game, in the workshop and in the city. There is one instance, so two can never overlap.
 * start() refuses while active; skip() jumps to the finished suit; cancel() abandons a launch.
 */
export class SuitUp {
  active = false; t = 0; mode: 'deploy' | 'switch' = 'deploy'; stage = 0; total = 0; locked = 0; label = ''; labelAt = V(); retracting = false; handK = 0; kick = 0;
  private o!: SuitUpOptions; private suit!: Suit; private st!: Style; private shards: Shard[] = []; private marks: number[] = []; private end = 0; private cues: { t: number; f: () => void }[] = []; private keys: Key[] = []; private rack: THREE.Group | null = null; private hold = 0; private glowK = { core: 0, palm: 0, rest: 0, eye: 0 }; private glows: { m: THREE.MeshBasicMaterial; k: 'core' | 'palm' | 'rest' | 'eye' }[] = []; private lastLock = 0; private lastTick = 0; private lastFlash = 0; private pulse = -1; private swapped = false; private fromTall = 1; private drift = 0;
  get length() { return this.end + (this.o?.handoff ? HANDOFF : 0); }
  start(suit: Suit, o: SuitUpOptions) {
    if (this.active) return false; this.active = true; this.o = o; this.suit = suit; this.mode = o.mode; this.t = 0; this.stage = 0; this.locked = 0; this.label = ''; this.kick = 0; this.handK = 0; this.pulse = -1; this.drift = rand(0, 6); suit.setCloak(0); suit.whole = false; suit.root.updateMatrixWorld(true);
    this.fromTall = suit.root.scale.y; this.swapped = !o.swap; this.hold = o.swap ? RETRACT : 0; this.st = o.style(); this.timeline(); if (o.swap) { this.retracting = true; this.shatter(true); this.set(1, 1, 1, 1); audio.play('su_retract', 0, 1, this.st.pitch); } else { this.retracting = false; this.shatter(false); this.set(0, 0, 0, 0); }
    this.props(); this.apply(); return true;
  }
  private timeline() {
    const d = TIMES[this.mode], m = (this.marks = [this.hold]); for (const x of d) m.push(m[m.length - 1] + x); this.end = m[6]; const [wake, legs, body, arms, helm, power] = m, E = this.end, side = this.st.pitch > 1 ? 1 : -1;
    this.keys = this.mode === 'deploy' ? [{ t: 0, az: 0.85, y: 1.0, up: 0.35, d: 4.6, fov: 38 }, { t: legs - 0.35, az: 0.6, y: 0.95, up: 0.1, d: 4.0, fov: 38 }, { t: legs + 0.7, az: 0.35, y: 0.6, up: 0.02, d: 3.1, fov: 36 }, { t: (legs + body) / 2, az: -0.1, y: 0.5, up: 0.12, d: 2.7, fov: 38 }, { t: body + 0.95, az: 0.2, y: 1.36, up: 0.06, d: 1.9, fov: 34 }, { t: body + 1.9, az: 0.5, y: 1.25, up: 0.1, d: 2.8, fov: 38 }, { t: arms, az: -0.55, y: 1.25, up: 0.15, d: 3.0, fov: 38 }, { t: helm - 0.5, az: -0.85, y: 1.1, up: 0, d: 2.7, fov: 38 }, { t: helm + 0.5, az: 0.7, y: 1.76, up: 0.05, d: 1.75, fov: 32 }, { t: power - 0.3, az: 0.12, y: 1.78, up: 0.0, d: 1.3, fov: 32 }, { t: E, az: -0.38, y: 1.12, up: -0.35, d: 3.5, fov: 40 }, { t: E + HANDOFF * 0.6, az: -2.2, y: 1.45, up: 0.3, d: 4.0, fov: 50 }, { t: E + HANDOFF, az: -2.95, y: 1.75, up: 0.25, d: 4.3, fov: 58 }]
      : [{ t: 0, az: 0.45 * side, y: 1.05, up: 0.2, d: 3.7, fov: 38 }, { t: RETRACT * 0.8, az: 0.05 * side, y: 0.95, up: 0.25, d: 3.2, fov: 38 }, { t: body - 0.4, az: -0.45 * side, y: 0.65, up: 0.05, d: 3.1, fov: 38 }, { t: body + 0.7, az: -0.25 * side, y: 1.25, up: 0.1, d: 2.8, fov: 38 }, { t: arms + 0.6, az: 0.4 * side, y: 1.2, up: 0.1, d: 3, fov: 38 }, { t: power - 0.25, az: 0.2 * side, y: 1.72, up: 0.04, d: 1.7, fov: 34 }, { t: E, az: 0.42 * side, y: 1.05, up: 0.2, d: 3.5, fov: 38 }];
    const p = this.st.pitch, col = () => this.st.color, S = this.suit, fx = this.o.fx, c = (t: number, f: () => void) => this.cues.push({ t, f }); this.cues = [];
    if (this.mode === 'deploy') { c(0.05, () => audio.play('su_boot')); c(0.7, () => audio.play('su_scan')); c(1.25, () => audio.play('ui')); }
    c(legs - 0.05, () => { audio.play('su_whir', 0, 1, p * 0.8); audio.play(this.st.accent, 0, 0.7); }); c(legs + d[1] * 0.45, () => audio.play('su_hyd', 0, 0.9, p)); c(body + d[2] * 0.35, () => { this.glowK.core = 0.55; audio.play('su_core', 0, 1, p); const q = S.worldOf('chest'); fx.flash(this.front(q), S.light.color, 4); fx.burst(q, col(), 26, 1.6, 0.04, 0.6); }); c(body + d[2] * 0.6, () => audio.play('su_hyd', 0, 1, p * 0.8));
    c(arms + 0.05, () => audio.play('su_whir', 0, 0.9, p * 1.15)); for (const [n, k] of [['handR', 0.8], ['handL', 0.93]] as const) c(arms + d[3] * k, () => { this.glowK.palm = 1; audio.play('su_palm', 0, 1, p * (n === 'handL' ? 1.12 : 1)); const q = S.worldOf(n); fx.flash(this.front(q), S.light.color, 3); fx.burst(q, S.light.color, 16, 1.1, 0.035, 0.5); });
    c(helm + 0.05, () => audio.play('su_whir', 0, 0.8, p * 1.4)); c(power - 0.28, () => { audio.play('su_visor', 0, 1, p); this.kick = 0.9; }); c(power - 0.02, () => { this.glowK.eye = 1.5; audio.play('su_eyes', 0, 1, p); });
    c(power + 0.25, () => { this.pulse = 0; this.glowK.core = 1.6; this.glowK.rest = 1; audio.play('su_final', 0, 1, p); const f = S.root.getWorldPosition(V()); f.y -= 0.98 * S.root.scale.y; fx.ring(f, 3, S.light.color, 0.9); fx.flash(this.front(S.worldOf('chest')), S.light.color, 7); this.arcs(5); }); c(power + 0.7, () => { this.glowK.core = 1; this.glowK.eye = 1; this.arcs(3); }); this.cues.sort((a, b) => a.t - b.t);
  }
  /** Lights sit off the armor so they shape it instead of burning it out. */
  private front(p: THREE.Vector3) { return p.clone().add(V(0, 0.2, 0.7).applyQuaternion(this.suit.root.quaternion)); }
  private arcs(n: number) { const S = this.suit, a = ['chest', 'handL', 'handR', 'footL', 'footR', 'shoulderL', 'shoulderR', 'back']; for (let i = 0; i < n; i++) this.o.fx.bolt(S.worldOf('chest'), S.worldOf(a[1 + Math.floor(rand(0, 7))]).add(V(rand(-0.1, 0.1), rand(-0.1, 0.1), rand(0, 0.15))), S.light.color, 0.004); }
  private set(core: number, palm: number, rest: number, eye: number) { Object.assign(this.glowK, { core, palm, rest, eye }); for (const g of this.glows) g.m.color.copy(g.m.userData.base).multiplyScalar(g.m.userData.k * this.glowK[g.k]); }
  /** Replaces the merged meshes with loose plates and gives each one a flight plan. */
  private shatter(out: boolean) {
    const S = this.suit, st = this.st, by = new Map<string, Shard[]>(); S.undress(true); this.shards = []; const inv = S.root.matrixWorld.clone().invert(), clones = new Map<string, THREE.MeshBasicMaterial>();
    for (const p of S.pieces) {
      if (p.slot === 'under') continue; p.mesh.visible = p.slot === 'pilot'; if (p.slot === 'pilot') continue; const kind = p.mesh.userData.kind as string, slot = p.slot as string; let mat = p.mesh.material as THREE.Material;
      if (kind === 'glow') { const k = slot === 'eyes' ? 'eye' : slot === 'core' || slot === 'chest' ? 'core' : ['hands', 'gauntlets', 'handL', 'handR'].includes(slot) ? 'palm' : 'rest', src = mat as THREE.MeshBasicMaterial; let m = clones.get(k); if (!m) { m = src.clone(); m.userData = { base: (src.userData.base as THREE.Color).clone(), k: k === 'eye' ? 4 : 3.2 }; clones.set(k, m); this.glows.push({ m, k }); } mat = m; }
      const joint = p.mesh.parent!, jp = joint.getWorldPosition(V()).applyMatrix4(inv), side = /L$/.test(joint.name) ? 1 : /R$/.test(joint.name) ? -1 : 0;
      for (const s of cut(p.mesh.geometry, p.mesh.userData.parts as number[], WRAP[slot])) {
        const g = slice(s), b = g.boundingSphere!, m = new THREE.Mesh(g, mat); m.castShadow = S.shadows && b.radius > 0.05 && kind !== 'glow'; m.receiveShadow = S.shadows; m.visible = false; joint.add(m); const c = b.center.clone(), f = FALLBACK[slot] ?? [side || 1, 0, 0.2], dock = V(c.x, 0, c.z); if (slot === 'shoulders') dock.set(side || Math.sign(c.x), 0.9, 0); else if (dock.length() < 0.022 || slot === 'boots' || slot === 'hands') dock.set(...f); dock.normalize().multiplyScalar(0.13 + b.radius * 0.35);
        const q: Shard = { mesh: m, slot, side: side || Math.sign(Math.round(c.x * 50)), r: b.radius, c, dock, start: jp, axis: V().randomDirection(), turn: st.spin * rand(0.6, 1.2) * (Math.random() < 0.5 ? -1 : 1), t0: 0, t1: 0, locked: false, still: slot === 'eyes' }; this.shards.push(q); (by.get(slot) ?? by.set(slot, []).get(slot)!).push(q);
      }
    }
    const groups = ORDER.flatMap((slots, i) => slots.filter((s) => by.has(s)).map((s, j, a) => ({ s, stage: i, j, n: a.length }))); let idx = 0; const N = this.shards.length;
    groups.forEach(({ s, stage, j, n }, gi) => {
      const list = by.get(s)!.sort((a, b) => b.r - a.r); let a: number, len: number, D: number; if (out) { const T = RETRACT - 0.15; D = 0.62; a = (T - D) * (1 - (gi + 1) / groups.length); len = (T - D) / groups.length; } else { a = this.marks[stage]; const b = this.marks[stage + 1], L = b - a; D = Math.min(L * 0.5, 0.95 * st.tempo); len = (L - D) / n; a += len * j; if (s === 'faceplate') a = b - D - 0.28 - len * 0.2; }
      list.forEach((q, i) => { q.t0 = a + (i / list.length) * len * 0.9 + (q.side < 0 ? 0.06 : 0); q.t1 = q.t0 + D; if (!out && s === 'faceplate') { q.t1 = this.marks[stage + 1] - 0.28; q.t0 = q.t1 - D; } if (q.still && !out) { q.t0 = q.t1 = this.marks[stage + 1] - 0.3; } const at = q.start.clone().add(q.c), p = entry(st, idx++, N, q.side, at); if (s === 'faceplate') { p.set((q.side || 1) * 0.7, at.y + 0.05, at.z + 0.45); q.turn *= 0.25; } q.start = p.sub(at); });
    });
    this.total = N; this.locked = out ? N : 0; this.set(this.glowK.core, this.glowK.palm, this.glowK.rest, this.glowK.eye);
  }
  private clearShards() { for (const q of this.shards) { q.mesh.removeFromParent(); q.mesh.geometry.dispose(); } this.shards = []; this.glows.forEach((g) => g.m.dispose()); this.glows = []; }
  /** Moves one plate: fly in, line up, then slide home and lock. */
  private place(q: Shard, k: number, after: number) {
    const m = q.mesh; if (k <= 0) { m.visible = false; return; } m.visible = true; if (q.still) { m.position.set(0, 0, 0); m.quaternion.identity(); return; }
    const u = clamp(k / 0.64), e = 1 - (1 - u) ** 2.6, d = smooth(0.74, 0.8, k) * 0.12 + 0.88 * clamp((k - 0.78) / 0.22) ** 2.4, off = V().copy(q.start).lerp(q.dock, e); if (this.st.swirl && e < 1) off.applyAxisAngle(V(0, 1, 0), this.st.swirl * (1 - e)); off.lerp(V(), d); if (k >= 1) off.copy(q.dock).multiplyScalar(0.07 * Math.exp(-after * 16) * Math.max(0, Math.cos(after * 40)));
    const twist = 0.22 * (1 - smooth(0.62, 0.76, k)), s = 0.25 + 0.75 * smooth(0, 0.16, k); m.quaternion.setFromAxisAngle(q.axis, q.turn * (1 - e) + twist * (k < 1 ? 1 : 0)); m.scale.setScalar(s); m.position.copy(q.c).multiplyScalar(-s).applyQuaternion(m.quaternion).add(q.c).add(off);
  }
  private apply() { for (const q of this.shards) { if (this.retracting) this.place(q, 1 - clamp((this.t - q.t0) / (q.t1 - q.t0)), 0); else this.place(q, q.t1 === q.t0 ? (this.t >= q.t0 ? 1 : 0) : clamp((this.t - q.t0) / (q.t1 - q.t0)), this.t - q.t1); } }
  private worldC(q: Shard) { return q.mesh.localToWorld(q.c.clone()); }
  update(dt: number) {
    if (!this.active) return; const S = this.suit, st = this.st, fx = this.o.fx; this.t += dt; const t = this.t; this.kick = damp(this.kick, 0, 7, dt);
    if (this.retracting && t >= RETRACT) { this.retracting = false; this.clearShards(); this.swapped = true; this.o.swap!(); this.st = this.o.style(); this.glowK = { core: 0, palm: 0, rest: 0, eye: 0 }; S.whole = false; S.root.updateMatrixWorld(true); this.timeline(); this.cues = this.cues.filter((c) => c.t >= t - 0.1); this.shatter(false); audio.play('su_boot', 0, 0.7); }
    if (this.swapped && this.o.swap) { const tall = S.tall; S.root.scale.setScalar(lerp(this.fromTall, tall, smooth(RETRACT, RETRACT + 0.5, t))); }
    let s = 0; while (s < 5 && t >= this.marks[s + 1]) s++; this.stage = s; while (this.cues.length && this.cues[0].t <= t) this.cues.shift()!.f();
    this.pose(dt); S.root.updateMatrixWorld(true); this.apply(); let sound: Shard | null = null;
    for (const q of this.shards) {
      const at = this.retracting ? q.t0 : q.t1; if (!q.locked && t >= at) { q.locked = true; this.locked += this.retracting ? -1 : 1; if (q.still) continue; if (!sound || q.r > sound.r) sound = q; q.mesh.updateMatrixWorld(true); const w = this.worldC(q), big = q.r > 0.07; if (big || Math.random() < 0.35) fx.burst(w, st.color, big ? 10 : 4, big ? 1.5 : 0.9, 0.028, 0.4); if (big && !this.retracting) { this.kick = Math.min(1, this.kick + 0.14 + q.r * st.weight * 1.6); if (t - this.lastFlash > 0.22 || t < this.lastFlash) { this.lastFlash = t; fx.flash(this.front(w), st.color, 1.3 + st.weight); } this.label = SLOT_NAMES[q.slot as Slot] ?? 'Hardpoint'; this.labelAt.copy(w); if (st.entry === 'storm') fx.bolt(w, w.clone().add(V().randomDirection().multiplyScalar(0.45)), st.color, 0.006); if (st.entry === 'drop') fx.puff(w, V(0, -0.2, 0), '#8a8274', 0.7, 0.05, 0.25); } }
      else if (q.mesh.visible && !q.locked && q.r > 0.06 && Math.random() < dt * (st.entry === 'forge' ? 14 : 5)) { q.mesh.updateMatrixWorld(true); fx.spark(this.worldC(q), V(rand(-0.1, 0.1), rand(-0.3, 0.1), rand(-0.1, 0.1)), st.color, 0.45, 0.022, 0); }
    }
    if (sound && t - this.lastLock > 0.07 || (sound && t < this.lastLock)) { this.lastLock = t; const big = sound!.r > 0.1; audio.play(this.retracting ? 'su_unlatch' : big ? 'su_lock' : 'su_latch', 0, big ? 0.6 + st.weight * 0.4 : 0.55, st.pitch * PITCH[s] * rand(0.93, 1.07)); }
    if (!this.retracting && s > 0 && s < 5 && Math.floor(t / 0.62) !== this.lastTick) { this.lastTick = Math.floor(t / 0.62); if (this.lastTick % 2) audio.play('su_servo', 0, 0.8, st.pitch * PITCH[s] * rand(0.85, 1.2)); }
    this.light(dt, s); if (this.rack) this.animateProps(dt, s); if (this.o.handoff) this.handK = smooth(this.end + HANDOFF * 0.45, this.end + HANDOFF, t); if (t >= this.end && !S.whole) this.settle(); if (t >= this.length) this.finish(false);
  }
  private light(dt: number, s: number) {
    const S = this.suit, L = S.light, on = this.glowK.core, k = this.retracting ? clamp(1 - this.t / RETRACT) : on; if (S.whole) return; if (this.retracting) this.set(k, clamp(1 - this.t / 0.7), k, clamp(1 - this.t / 0.35)); else for (const g of this.glows) { const v = g.m.userData, tgt = this.glowK[g.k] * (g.k === 'core' && on < 1 && on > 0 ? 0.85 + 0.15 * Math.sin(this.t * 38) : 1); v.now = damp(v.now ?? 0, tgt, g.k === 'eye' ? 16 : 7, dt); g.m.color.copy(v.base).multiplyScalar(v.k * v.now); }
    const f = clamp(on * 2); L.position.set(0, lerp(0.75, 0.34, f), lerp(1.25, 0.3, f)); L.color.set(HOLO).lerp(S.glowColor, f); L.intensity = damp(L.intensity, this.retracting ? 0.5 + k : on > 0 ? 0.5 + on * 1.1 : s === 0 ? 1.1 * smooth(0.1, 1, this.t - this.hold) : 1.4, 6, dt);
    if (this.pulse >= 0) { this.pulse += dt * 1.5; for (const q of this.shards) { const m = q.mesh.material as THREE.MeshPhysicalMaterial; if (!m.isMeshPhysicalMaterial) continue; const d = Math.abs(this.worldC(q).y - S.worldOf('chest').y); m.emissive.copy(S.glowColor); m.emissiveIntensity = 0.26 * Math.exp(-(((this.pulse - d) * 5) ** 2)); } }
  }
  private pose(dt: number) {
    const t = this.t - this.hold, m = this.marks.map((x) => x - this.hold), w = (a: number, b: number) => smooth(a, a + 0.5, t) * (1 - smooth(b - 0.3, b + 0.3, t)), fit = this.retracting ? 0.8 : w(m[1] - 0.4, m[5]), offer = this.retracting ? 0 : w(m[4] - TIMES[this.mode][3] * 0.45, m[4] + 0.3), hero = smooth(m[5], m[5] + 0.6, t) * (this.o.handoff ? 1 - smooth(m[6], m[6] + 1, t) : 1), k = this.kick;
    this.suit.pose([['stand', Math.max(0.001, 1 - Math.max(fit, hero))], ['fit', fit * (1 - offer * 0.75)], ['offer', offer], ['hero', hero]], dt, 5, { spine: [Math.sin(this.t * 1.5) * 0.014 + k * 0.05, 0, 0], neck: [k * 0.07 - 0.1 * w(m[4], m[5] - 0.3), Math.sin(this.t * 0.6) * 0.05, 0], kneeL: [k * 0.05, 0, 0], kneeR: [k * 0.05, 0, 0] });
  }
  /** Floor rings, a scanning band and indicator lights around the pilot. */
  private props() {
    if (!this.rack) { const g = (this.rack = new THREE.Group()), mat = () => new THREE.MeshBasicMaterial({ color: HOLO, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), ring = (r: number, w: number, a: number) => { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + w, 72, 1, 0, a), mat()); m.rotation.x = -Math.PI / 2; g.add(m); return m; }; ring(0.72, 0.012, 5.2); ring(0.92, 0.03, 1.4); ring(0.92, 0.03, 1.4).rotation.z = Math.PI; const band = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.035, 64, 1, true), mat()); g.add(band); for (let i = 0; i < 16; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.05, 0.012), mat()), a = (i / 16) * 6.283; p.position.set(Math.sin(a) * 1.08, 0.03, Math.cos(a) * 1.08); p.rotation.y = a; g.add(p); } }
    this.rack.position.copy(this.suit.root.position); this.rack.position.y -= 0.985 * this.suit.root.scale.y; this.rack.quaternion.copy(this.suit.root.quaternion); this.o.scene.add(this.rack);
  }
  private animateProps(dt: number, s: number) { const c = this.rack!.children as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[], fade = smooth(0, 0.5, this.t) * (1 - smooth(this.end - 0.5, this.end, this.t)), done = clamp(this.locked / Math.max(1, this.total)); c.forEach((m, i) => { if (i < 3) { m.rotation.z += dt * (i ? 0.9 : -0.5); m.material.opacity = fade * 0.75; } else if (i === 3) { const y = (this.t * (s ? 0.45 : 1.25)) % 2; m.position.y = 0.05 + (y < 1 ? y : 2 - y) * 1.85; m.material.opacity = fade * (s ? 0.12 : 0.8); } else m.material.opacity = fade * ((i - 4) / 16 < done ? 1 : 0.18 + 0.12 * Math.sin(this.t * 6 + i)); }); }
  /** Puts the real, optimized meshes back. */
  private settle() { const S = this.suit; this.clearShards(); for (const p of S.pieces) p.mesh.visible = true; S.undress(false); for (const p of S.pieces) { const m = p.mesh.material as THREE.MeshPhysicalMaterial; if (m.isMeshPhysicalMaterial) m.emissiveIntensity = 0; } S.whole = true; S.root.scale.setScalar(S.tall); S.light.position.set(0, 0.34, 0.3); S.light.color.copy(S.glowColor); this.rack?.removeFromParent(); }
  private close() { if (!this.swapped) { this.clearShards(); this.swapped = true; this.o.swap!(); } this.settle(); this.retracting = false; this.cues = []; this.handK = 1; this.active = false; }
  private finish(skipped: boolean) { this.close(); this.o.onDone(skipped); }
  skip() { if (!this.active) return; audio.play('su_visor', 0, 0.8, this.st.pitch); this.finish(true); }
  cancel() { if (!this.active) return; if (!this.o.onCancel) { this.skip(); return; } const f = this.o.onCancel; this.close(); f(); }
  /** Camera for the current moment, in world space. `clear` shortens the boom when something is in the way. */
  shot(cam: THREE.PerspectiveCamera, shake: number, clear?: (from: THREE.Vector3, dir: THREE.Vector3, d: number) => number) {
    const K = this.keys, t = this.t; let i = 0; while (i < K.length - 2 && t > K[i + 1].t) i++; const a = K[i], b = K[i + 1], h = b.t - a.t, u = clamp((t - a.t) / h), p = K[Math.max(0, i - 1)], n = K[Math.min(K.length - 1, i + 2)];
    const f = (k: keyof Key) => { const ma = p === a ? 0 : ((b[k] - p[k]) / (b.t - p.t)) * h, mb = n === b ? 0 : ((n[k] - a[k]) / (n.t - a.t)) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a[k] + (u3 - 2 * u2 + u) * ma + (-2 * u3 + 3 * u2) * b[k] + (u3 - u2) * mb; };
    const R = this.suit.root, sc = R.scale.y, az = f('az') + Math.sin(this.t * 0.5 + this.drift) * 0.03, wide = cam.aspect < 1 ? 1.45 : 1, d = Math.max(0.85, f('d')) * sc * wide, y = f('y') * sc, base = V(0, 0, 0).copy(R.position); base.y -= 1.02 * sc; const q = this.kick * 0.012 * shake, tgt = base.clone().add(V(0, y + Math.sin(t * 71) * q, 0)), dir = V(Math.sin(az), f('up') / d, Math.cos(az)).applyQuaternion(R.quaternion).normalize();
    let L = d; if (clear) L = clear(tgt, dir, d); cam.position.copy(tgt).addScaledVector(dir, L); cam.position.y = Math.max(cam.position.y, base.y + 0.14); cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.fov = f('fov'); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return { az, y: y / sc, d };
  }
  get stageName() { return this.retracting ? 'Release' : STAGES[this.stage]; }
}
export const suitup = new SuitUp();
