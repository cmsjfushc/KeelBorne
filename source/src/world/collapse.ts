import * as THREE from 'three'; import { clamp, pick, rand, smooth, UP, V } from '../core/math'; import { audio } from '../engine/audio'; import { wren } from '../core/wren'; import { G } from '../engine/ctx'; import { profile } from '../core/save';
import type { Box } from './city'; import type { Placed } from './buildings'; import { sinkScars } from './scars';
export const FALL = {
  /** Structure points: this times the square root of the volume in cubic meters. A house takes a few rockets, a tower a real beating. */ strength: 4.6,
  /** Share of damage done to walls by enemy fire. */ stray: 0.3, /** Share that light shots do. Walls shrug off what armor cannot. */ light: 0.4, /** Seconds of groaning before it goes. */ warn: 1.7, /** How fast it comes down, m/s². */ g: 11,
};
/** One ordinary building as a structure: what it stands on, what it can take, and how far it has fallen. */
export interface Frame { b: Placed; boxes: Box[]; tops: number[]; hp: number; max: number; h: number; x0: number; x1: number; z0: number; z1: number; /** 0 standing, 1 giving way, 2 falling, 3 down. */ state: 0 | 1 | 2 | 3; t: number; v: number; drop: number; axis: THREE.Vector3; hole: THREE.Vector3; out: THREE.Vector3; heap: number; boomT: number }
const DUST = ['#c2b8a6', '#aea492', '#d0c7b6', '#9b9284'], SLABS = 720, GREY = ['#8f897d', '#77726a', '#a39c8e', '#5f5b55', '#8a7566', '#4b4d50'];
export class Collapse {
  frames: Frame[] = []; private live = new Set<Frame>(); private slabs: THREE.InstancedMesh; private next = 0; /** Building you last damaged, for the HUD. */ seen: Frame | null = null; seenT = 0;
  constructor(mat: THREE.Material, group: THREE.Group, private move: (b: Placed, m: THREE.Matrix4 | null, gone: boolean) => void, private sites: { caches: THREE.Vector3[]; beacons: () => THREE.BufferAttribute }) {
    this.slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, SLABS); this.slabs.frustumCulled = false; this.slabs.castShadow = this.slabs.receiveShadow = true; this.slabs.count = 0; this.slabs.setColorAt(0, new THREE.Color()); group.add(this.slabs);
  }
  add(b: Placed, boxes: Box[]) {
    let vol = 0, h = 0; const f = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; for (const q of boxes) { vol += (q.x1 - q.x0) * (q.z1 - q.z0) * (q.y1 - q.y0); h = Math.max(h, q.y1); f.x0 = Math.min(f.x0, q.x0); f.x1 = Math.max(f.x1, q.x1); f.z0 = Math.min(f.z0, q.z0); f.z1 = Math.max(f.z1, q.z1); } const max = FALL.strength * Math.sqrt(vol);
    const fr: Frame = { b, boxes, tops: boxes.map((q) => q.y1), hp: max, max, h, ...f, state: 0, t: 0, v: 0, drop: 0, axis: V(1, 0, 0), hole: V(), out: V(), heap: clamp(1.5 + h * 0.05, 1.5, 8), boomT: 0 }; for (const q of boxes) q.own = fr; this.frames.push(fr);
  }
  /** Hits the building at a point. `d` is in the same units as weapon damage. */
  batter(p: THREE.Vector3, d: number, mine = true) { const f = this.at(p, 1.6); if (f) this.hurt(f, d * (mine ? 1 : FALL.stray), p, mine); }
  /** An explosion works on every wall it reaches. */
  blast(p: THREE.Vector3, r: number, d: number, mine: boolean) { const done = new Set<Frame>(); for (const [x, z] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]]) for (const b of G.city.cell(p.x + x, p.z + z)) { const f = b.own; if (!f || done.has(f) || f.state) continue; const e = Math.hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)); if (e > r) continue; done.add(f); this.hurt(f, d * (1 - 0.65 * (e / r)) * (mine ? 1 : FALL.stray), p, mine); } }
  private at(p: THREE.Vector3, pad: number) { let best: Frame | null = null, bd = pad; for (const b of G.city.cell(p.x, p.z)) { if (!b.own || b.own.state) continue; const e = Math.hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)); if (e < bd) { bd = e; best = b.own; } } return best; }
  private hurt(f: Frame, d: number, p: THREE.Vector3, mine: boolean) {
    if (f.state || d <= 0 || G.missions?.safe) return; const was = f.hp / f.max; f.hp -= d; if (mine) { this.seen = f; this.seenT = 2.2; }
    f.hole.copy(p).setY(clamp(p.y, 2, f.h - 1)); f.hole.x = clamp(f.hole.x, f.x0, f.x1); f.hole.z = clamp(f.hole.z, f.z0, f.z1); f.out.set(f.hole.x - (f.x0 + f.x1) / 2, 0, f.hole.z - (f.z0 + f.z1) / 2).normalize();
    // people are waiting on this roof, or an ally is beside it: it holds until they are clear
    if (f.hp <= 0 && G.missions.needs(f)) f.hp = f.max * 0.04; const k = f.hp / f.max; if (k < 0.55) this.live.add(f); if (k < 0.25 && was >= 0.25) { audio.play('groan', p.distanceTo(G.player.pos)); wren.tip('weak', 'That building will not take much more. Mind who is under it.', 40, 2); this.shed(f, 10); } if (f.hp <= 0) this.go(f);
  }
  private go(f: Frame) { f.hp = 0; f.state = 1; f.t = 0; f.v = 0; f.drop = 0; /* it leans toward the side that was hit */ f.axis.set(f.out.z, 0, -f.out.x); if (f.axis.lengthSq() < 0.5) f.axis.set(1, 0, 0); this.live.add(f); const d = this.dist(f); audio.play('groan', d * 0.5); if (d < 260) wren.tip('fall', 'It’s coming down! Get clear!', 8, 3); this.shed(f, 24); }
  private dist(f: Frame) { const p = G.player.pos; return Math.hypot(p.x - clamp(p.x, f.x0, f.x1), p.z - clamp(p.z, f.z0, f.z1)); }
  private edge(f: Frame, y: number, o = 0) { const a = Math.random() < 0.5, s = Math.random() < 0.5; return V(a ? (s ? f.x0 - o : f.x1 + o) : rand(f.x0, f.x1), y, a ? rand(f.z0, f.z1) : s ? f.z0 - o : f.z1 + o); }
  /** Loose pieces dropping off the walls. */
  private shed(f: Frame, n: number) { for (let i = 0; i < n / 4; i++) { const p = this.edge(f, rand(0.3, 1) * Math.max(2, f.h - f.drop), 0.6), o = V(p.x - (f.x0 + f.x1) / 2, 0, p.z - (f.z0 + f.z1) / 2).normalize(); G.fx.rubble(p, o, 4, 7, 0.5, GREY, 0); G.fx.puff(p, o.multiplyScalar(4), '#a59d90', 2.4, 2, 8, 1); } }
  update(dt: number) {
    this.seenT -= dt; for (const f of this.live) {
      if (f.state === 0) { /* wounded: smoke from the hole */ if (f.hole.distanceTo(G.cam.position) < 900 && Math.random() < dt * (f.hp < f.max * 0.25 ? 9 : 4)) G.fx.puff(V().copy(f.hole).add(V(rand(-2, 2), rand(0, 2), rand(-2, 2))), V(rand(-1, 1), rand(3, 6), rand(-1, 1)), pick(['#2b2826', '#45403c']), rand(3, 5), 1.6, 9, 0.4); continue; }
      if (f.state === 3) { f.t += dt; if (f.t > 22) { this.live.delete(f); continue; } if (Math.random() < dt * 5) G.fx.puff(V(rand(f.x0, f.x1), f.heap, rand(f.z0, f.z1)), V(rand(-1, 1), rand(1.5, 4), rand(-1, 1)), '#6f6a62', rand(4, 7), 3, 14, 0.4); continue; }
      f.t += dt; const near = this.dist(f);
      if (f.state === 1) { if (Math.random() < dt * 5) this.shed(f, 6); if (near < 200) G.rig.shake(dt * 1.1 * (1 - near / 200)); if (f.t > FALL.warn) { f.state = 2; f.t = 0; audio.play('collapse', near * 0.6); G.fx.ring(V((f.x0 + f.x1) / 2, 1, (f.z0 + f.z1) / 2), Math.max(f.x1 - f.x0, f.z1 - f.z0) * 1.6, '#5a5348', 1.2); } }
      else { const y = f.drop; f.v += FALL.g * dt; f.drop = Math.min(f.h, f.drop + f.v * dt); sinkScars(f, f.drop - y); this.falling(f, dt, near); }
      this.pose(f); if (f.state === 2 && f.drop >= f.h - f.heap) this.land(f);
    }
  }
  private falling(f: Frame, dt: number, near: number) {
    f.boxes.forEach((q, i) => { q.y1 = Math.max(Math.min(f.heap * 0.6, f.tops[i]), f.tops[i] - f.drop); }); const top = f.h - f.drop, wide = Math.max(f.x1 - f.x0, f.z1 - f.z0), big = clamp(f.h / 90, 0.35, 1.4), n = (150 + 230 * big) * dt; f.boomT -= dt; if (f.boomT < 0) { f.boomT = rand(0.22, 0.5); audio.play('boom', near * 0.7, 0.55, 0.6); }
    // dust rolls out along the streets and pours off the walls
    for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) { const p = this.edge(f, rand(0.5, 3), 1), o = V(p.x - (f.x0 + f.x1) / 2, 0, p.z - (f.z0 + f.z1) / 2).normalize(); if (i % 4) G.fx.puff(p, o.multiplyScalar(rand(6, 34) * big ** 0.5).setY(rand(1, 16) * big), pick(DUST), rand(4, 8), rand(5, 11), rand(18, 34) * big ** 0.6, 0.7); else G.fx.puff(this.edge(f, rand(0, 1) * top, 0.5), o.multiplyScalar(5).setY(2), pick(DUST), rand(2.5, 4), 5, 17, 0.8); }
    if (Math.random() < dt * 16) this.shed(f, 5); if (near < 260) G.rig.shake(dt * 2.6 * big * (1 - near / 260));
    // anything under it, or standing on it, is in trouble
    const P = G.player, out = 5 + wide * 0.12; if (!P.dead && near < out && P.pos.y < Math.min(top * 0.6, 34) + 2) P.damage(75 * dt * Math.max(0.8, big), V((f.x0 + f.x1) / 2, P.pos.y + 6, (f.z0 + f.z1) / 2)); for (const e of [...G.foes.list]) { if (e.dead || e.boss) continue; const x = Math.hypot(e.pos.x - clamp(e.pos.x, f.x0, f.x1), e.pos.z - clamp(e.pos.z, f.z0, f.z1)); if (x < out && e.pos.y < f.tops[0] + 12 && (!e.def.fly || e.pos.y < Math.max(top * 0.6, 8))) e.hurt(e.max * dt * 0.9, -1, e.pos.clone(), 'collapse'); }
  }
  /** Leans, shudders and drops the whole model through its own footprint. */
  private pose(f: Frame) { const k = f.state === 1 ? smooth(0, FALL.warn, f.t) * 0.14 : 0.14 + clamp((f.drop / f.h) * 1.5) * 0.86, sh = f.state === 1 ? 0.12 * (f.t / FALL.warn) : 0.25, c = V((f.x0 + f.x1) / 2, 0, (f.z0 + f.z1) / 2), lean = clamp(f.h / (Math.max(f.x1 - f.x0, f.z1 - f.z0) * 6), 0.12, 0.42) * k; this.move(f.b, new THREE.Matrix4().makeTranslation(c.x + rand(-sh, sh), -f.drop, c.z + rand(-sh, sh)).multiply(new THREE.Matrix4().makeRotationAxis(f.axis, lean)).multiply(new THREE.Matrix4().makeTranslation(-c.x, 0, -c.z)), false); }
  private land(f: Frame) {
    f.state = 3; f.t = 0; this.move(f.b, null, true); this.settle(f); const c = V((f.x0 + f.x1) / 2, 2, (f.z0 + f.z1) / 2), w = Math.max(f.x1 - f.x0, f.z1 - f.z0), near = this.dist(f), big = clamp(f.h / 90, 0.35, 1.4); audio.play('bigboom', near * 0.6, 1, 0.7); audio.play('slam', near * 0.6, 1, 0.7); if (near < 320) { G.rig.shake(1.2 * big * (1 - near / 320)); if (near < 120) G.rig.jolt(5); } G.fx.ring(c, w * 1.9, '#6a6255', 0.9);
    for (let i = 0; i < 260 * big; i++) { const a = rand(0, 6.283), v = rand(10, 34) * big ** 0.5; G.fx.puff(this.edge(f, rand(1, 4)), V(Math.cos(a) * v, rand(1, 15), Math.sin(a) * v), pick(DUST), rand(5, 10), rand(6, 11), rand(20, 36) * big ** 0.6, 0.6); } this.shed(f, 40);
    for (let i = 0; i < 10; i++) { const q = this.edge(f, 1, rand(3, 9)), car = G.city.carNear(q, q, 7); if (car) G.wreck.car(car.i, V(car.x - c.x, 0, car.z - c.z).normalize().multiplyScalar(12)); const l = G.city.lampNear(q, q, 7); if (l) G.wreck.lamp(l, V(l.x - c.x, 0, l.z - c.z).normalize().multiplyScalar(22)); }
    // neighbors take a knock, but not enough to topple a sound one
    for (const o of this.frames) if (!o.state && o.x0 < f.x1 + 14 && o.x1 > f.x0 - 14 && o.z0 < f.z1 + 14 && o.z1 > f.z0 - 14) this.hurt(o, Math.min(f.max * 0.18, o.max * 0.45), c, false); wren.tip('down', 'Building’s down. Crews had it empty, thank God. Dust is going to be hell.', 90, 1); profile.stats.felled = (profile.stats.felled ?? 0) + 1;
  }
  /** Leaves a hill of broken floors where it stood, solid enough to land on. */
  private settle(f: Frame) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, tilt: number, c: string) => { const i = this.next; this.next = (i + 1) % SLABS; this.slabs.count = Math.max(this.slabs.count, i + 1); Q.setFromEuler(new THREE.Euler(rand(-tilt, tilt), rand(0, 6.28), rand(-tilt, tilt))); this.slabs.setMatrixAt(i, M.compose(V(x, y, z), Q, V(sx, sy, sz))); this.slabs.setColorAt(i, new THREE.Color(c)); };
    f.boxes.forEach((q, i) => { const w = q.x1 - q.x0, d = q.z1 - q.z0, H = Math.min(f.heap, f.tops[i]); q.y1 = H * 0.6; const n = Math.round(clamp((w * d) / 9, 14, 110) / Math.max(1, f.boxes.length ** 0.5)); for (let j = 0; j < n; j++) { const u = rand(-1, 1), v = rand(-1, 1), m = 1 - Math.max(Math.abs(u), Math.abs(v)) ** 1.5, s = rand(0.5, 1); put((q.x0 + q.x1) / 2 + (u * w) / 1.85, H * (0.12 + 0.62 * m) * rand(0.6, 1.1), (q.z0 + q.z1) / 2 + (v * d) / 1.85, rand(2, 7) * s, rand(0.4, 1.5) + H * 0.12 * m, rand(2, 6) * s, 0.55, pick(GREY)); } for (let j = 0; j < n / 6; j++) put(rand(q.x0, q.x1), H * rand(0.4, 0.8), rand(q.z0, q.z1), 0.22, rand(3, 7), 0.22, 1.1, '#5a4335'); });
    this.slabs.instanceMatrix.needsUpdate = true; this.slabs.instanceColor!.needsUpdate = true; for (const p of this.sites.caches) if (this.over(f, p)) { p.userY ??= p.y; p.y = f.heap + 2.4; } const a = this.sites.beacons(); for (let i = 0; i < a.count; i++) if (a.getY(i) > 0 && this.over(f, { x: a.getX(i), z: a.getZ(i) })) { a.setY(i, -a.getY(i)); a.needsUpdate = true; }
  }
  over(f: Frame, p: { x: number; z: number }, pad = 0) { return p.x > f.x0 - pad && p.x < f.x1 + pad && p.z > f.z0 - pad && p.z < f.z1 + pad; }
  /** Rebuilds everything. */
  mend() {
    for (const f of this.frames) { if (f.state || f.hp < f.max) { f.hp = f.max; if (f.state) { f.boxes.forEach((q, i) => { q.y1 = f.tops[i]; }); this.move(f.b, null, false); } f.state = 0; f.t = f.v = f.drop = 0; } } this.live.clear(); this.slabs.count = 0; this.next = 0; this.seen = null; for (const p of this.sites.caches) if (p.userY !== undefined) { p.y = p.userY; p.userY = undefined; } const a = this.sites.beacons(); for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) a.setY(i, -a.getY(i)); a.needsUpdate = true;
  }
}
void UP; declare module 'three' { interface Vector3 { /** Original height of a cache whose roof has fallen. */ userY?: number } }
