import * as THREE from 'three'; import { clamp, pick, rand, smooth, UP, V } from '../core/math'; import { audio } from '../engine/audio'; import { wren } from '../core/wren'; import { G } from '../engine/ctx'; import { profile } from '../core/save';
import type { Box } from './city'; import type { Buildings, Placed } from './buildings'; import { sinkScars } from './scars'; import { CRASH } from '../engine/impact';
export const FALL = {
  /** Structure points: this times the square root of the volume in cubic meters. A house takes a few rockets, a tower a real beating. */ strength: 4.6,
  /** Share of damage done to walls by enemy fire. */ stray: 0.3, /** Share that light shots do. Walls shrug off what armor cannot. */ light: 0.4, /** Seconds of groaning before it goes. */ warn: 1.7, /** How fast it comes down, m/s². */ g: 11,
};
/** One ordinary building as a structure: what it stands on, what it can take, and how far it has fallen. */
export interface Frame { b: Placed; boxes: Box[]; tops: number[]; lows: number[]; /** Outer bounds. */ hull: Box; hp: number; max: number; h: number; x0: number; x1: number; z0: number; z1: number; /** 0 standing, 1 giving way, 2 falling, 3 down. */ state: 0 | 1 | 2 | 3; t: number; v: number; drop: number; axis: THREE.Vector3; hole: THREE.Vector3; out: THREE.Vector3; heap: number; boomT: number; groups: Group[]; chunks: Chunk[]; rest: Box[]; hit: boolean; /** The finished rubble, as one mesh. */ pile: THREE.InstancedMesh | null }
/** A piece of a building. It falls joined to its group, then on its own. */
interface Chunk { m: THREE.InstancedMesh; /** Where it was in the standing building. */ c: THREE.Vector3; h: THREE.Vector3; p: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3; w: THREE.Vector3; mode: 0 | 1 | 2; t: number; to: THREE.Quaternion | null }
interface Group { l: Chunk[]; c: THREE.Vector3; p: THREE.Vector3; q: THREE.Quaternion; v: THREE.Vector3; w: THREE.Vector3; mode: 0 | 1 | 2; wait: number; lo: number; hp: number }
const DUST = ['#c2b8a6', '#aea492', '#d0c7b6', '#9b9284'], SLABS = 6000, GREY = ['#8f897d', '#77726a', '#a39c8e', '#5f5b55', '#8a7566', '#4b4d50'];
export class Collapse {
  frames: Frame[] = []; private live = new Set<Frame>(); private slabs: THREE.InstancedMesh; private next = 0; /** Building you last damaged, for the HUD. */ seen: Frame | null = null; seenT = 0;
  constructor(mat: THREE.Material, group: THREE.Group, private real: { move: (b: Placed, m: THREE.Matrix4 | null, gone: boolean) => void; pieces: Buildings['pieces'] }, private sites: { caches: THREE.Vector3[]; beacons: () => THREE.BufferAttribute }) {
    this.slabs = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, SLABS); this.slabs.frustumCulled = false; this.slabs.castShadow = this.slabs.receiveShadow = true; this.slabs.count = 0; this.slabs.setColorAt(0, new THREE.Color()); group.add(this.slabs);
  }
  add(b: Placed, boxes: Box[]) {
    let vol = 0, h = 0; const f = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }; for (const q of boxes) { vol += (q.x1 - q.x0) * (q.z1 - q.z0) * (q.y1 - q.y0); h = Math.max(h, q.y1); f.x0 = Math.min(f.x0, q.x0); f.x1 = Math.max(f.x1, q.x1); f.z0 = Math.min(f.z0, q.z0); f.z1 = Math.max(f.z1, q.z1); } const max = FALL.strength * Math.sqrt(vol);
    const fr: Frame = { b, boxes, tops: boxes.map((q) => q.y1), lows: boxes.map((q) => q.y0), hull: { ...f, y0: 0, y1: h, m: boxes[0]?.m }, groups: [], chunks: [], rest: [], hit: false, pile: null, hp: max, max, h, ...f, state: 0, t: 0, v: 0, drop: 0, axis: V(1, 0, 0), hole: V(), out: V(), heap: clamp(1.5 + h * 0.05, 1.5, 8), boomT: 0 }; for (const q of boxes) q.own = fr; this.frames.push(fr);
  }
  /** Hits the building at a point. `d` is in the same units as weapon damage. */
  batter(p: THREE.Vector3, d: number, mine = true) { const f = this.at(p, 1.6); if (!f) this.chip(p, 1.2, d); else this.hurt(f, d * (mine ? 1 : FALL.stray), p, mine); }
  /** An explosion works on every wall it reaches. */
  blast(p: THREE.Vector3, r: number, d: number, mine: boolean) { this.chip(p, r, d); const near = new Map<Frame, number>(), K = Math.ceil(r / 50); for (let i = -K; i <= K; i++) for (let j = -K; j <= K; j++) for (const b of G.city.cell(p.x + (i * r) / K, p.z + (j * r) / K)) { const f = b.own; if (!f || f.state) continue; const e = Math.hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)); if (e <= r && e < (near.get(f) ?? 1e9)) near.set(f, e); } for (const [f, e] of near) this.hurt(f, d * (1 - 0.65 * (e / r)) * (mine ? 1 : FALL.stray), p, mine); }
  private at(p: THREE.Vector3, pad: number) { let best: Frame | null = null, bd = pad; for (const [x, z] of [[-pad, -pad], [pad, -pad], [-pad, pad], [pad, pad]]) for (const b of G.city.cell(p.x + x, p.z + z)) { if (!b.own || b.own.state) continue; const e = Math.hypot(p.x - clamp(p.x, b.x0, b.x1), p.y - clamp(p.y, b.y0, b.y1), p.z - clamp(p.z, b.z0, b.z1)); if (e < bd) { bd = e; best = b.own; } } return best; }
  /** Pieces still in the air. */
  private *flying() { for (const f of this.live) if (f.state === 2) for (const g of f.groups) for (const c of g.l) if (c.mode !== 2) yield { f, g, c }; }
  /** Distance to the nearest falling piece along a ray, or `max`. */
  ray(o: THREE.Vector3, d: THREE.Vector3, max: number) { for (const { c } of this.flying()) { const x = L_.copy(c.p).sub(o), k = x.dot(d), R = c.h.length(); if (k < -R || k - R > max || x.lengthSq() - k * k > R * R) continue; Q_.copy(c.q).invert(); x.applyQuaternion(Q_); const e = A_.copy(d).applyQuaternion(Q_); let a = 0, b = max; for (let i = 0; i < 3 && a <= b; i++) { const u = x.getComponent(i), v = e.getComponent(i) || 1e-9, h = c.h.getComponent(i), p = (u - h) / v, q = (u + h) / v; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } if (a <= b) max = a; } return max; }
  /** Hitting a falling piece knocks chunks off it. Enough of that blows a joined section apart in the air. */
  private chip(p: THREE.Vector3, r: number, d: number) { const hit = new Set<Group>(); for (const { f, g, c } of [...this.flying()]) { const x = L_.copy(p).sub(c.p).applyQuaternion(Q_.copy(c.q).invert()), e = Math.hypot(Math.max(0, Math.abs(x.x) - c.h.x), Math.max(0, Math.abs(x.y) - c.h.y), Math.max(0, Math.abs(x.z) - c.h.z)); if (e > r) continue; const n = V().copy(c.p).sub(p).normalize(), k = Math.min(9, d * 0.03); if (Math.random() < 0.4 || d > 20) G.fx.rubble(p, n.clone().negate(), Math.min(6, 1 + d / 12), 9, 0.3, GREY, 0); c.v.addScaledVector(n, k); if (hit.has(g) || g.mode === 2) continue; hit.add(g); g.hp -= d; if (g.mode === 1) g.v.addScaledVector(n, k * 0.4); if (g.hp <= 0) this.burst(f, g, false); } }
  private hurt(f: Frame, d: number, p: THREE.Vector3, mine: boolean) {
    if (f.state || d <= 0 || G.missions?.safe) return; const was = f.hp / f.max; f.hp -= d; if (mine) { this.seen = f; this.seenT = 2.2; }
    f.hole.copy(p).setY(clamp(p.y, 2, f.h - 1)); f.hole.x = clamp(f.hole.x, f.x0, f.x1); f.hole.z = clamp(f.hole.z, f.z0, f.z1); f.out.set(f.hole.x - (f.x0 + f.x1) / 2, 0, f.hole.z - (f.z0 + f.z1) / 2).normalize();
    // people are waiting on this roof, or an ally is beside it: it holds until they are clear
    if (f.hp <= 0 && G.missions.needs(f)) f.hp = f.max * 0.04; const k = f.hp / f.max; if (k < 0.55) this.live.add(f); if (k < 0.25 && was >= 0.25) { audio.play('groan', p.distanceTo(G.player.pos)); wren.tip('weak', 'That building will not take much more. Mind who is under it.', 40, 2); this.shed(f, 10); } if (f.hp <= 0) this.go(f);
  }
  private go(f: Frame) { /* cut it now, while it only groans, so the break itself never stutters */ this.parts(f); f.hp = 0; f.state = 1; f.t = 0; f.v = 0; f.drop = 0; /* it leans toward the side that was hit */ f.axis.set(f.out.z, 0, -f.out.x); if (f.axis.lengthSq() < 0.5) f.axis.set(1, 0, 0); this.live.add(f); const d = this.dist(f); audio.play('groan', d * 0.5); if (d < 260) wren.tip('fall', 'It’s coming down! Get clear!', 8, 3); this.shed(f, 24); }
  private dist(f: Frame) { const p = G.player.pos; return Math.hypot(p.x - clamp(p.x, f.x0, f.x1), p.z - clamp(p.z, f.z0, f.z1)); }
  private edge(f: Frame, y: number, o = 0) { const a = Math.random() < 0.5, s = Math.random() < 0.5; return V(a ? (s ? f.x0 - o : f.x1 + o) : rand(f.x0, f.x1), y, a ? rand(f.z0, f.z1) : s ? f.z0 - o : f.z1 + o); }
  /** Loose pieces dropping off the walls. */
  private shed(f: Frame, n: number) { for (let i = 0; i < n / 4; i++) { const p = this.edge(f, rand(0.3, 1) * Math.max(2, f.h - f.drop), 0.6), o = V(p.x - (f.x0 + f.x1) / 2, 0, p.z - (f.z0 + f.z1) / 2).normalize(); G.fx.rubble(p, o, 4, 7, 0.5, GREY, 0); G.fx.puff(p, o.multiplyScalar(4), '#a59d90', 2.4, 2, 8, 1); } }
  update(dt: number) {
    this.seenT -= dt; for (const f of this.live) {
      if (f.state === 0) { /* wounded: smoke from the hole */ if (f.hole.distanceTo(G.cam.position) < 900 && Math.random() < dt * (f.hp < f.max * 0.25 ? 9 : 4)) G.fx.puff(V().copy(f.hole).add(V(rand(-2, 2), rand(0, 2), rand(-2, 2))), V(rand(-1, 1), rand(3, 6), rand(-1, 1)), pick(['#2b2826', '#45403c']), rand(3, 5), 1.6, 9, 0.4); continue; }
      if (f.state === 3) { f.t += dt; if (f.t > 22) { this.live.delete(f); continue; } if (Math.random() < dt * 5) G.fx.puff(V(rand(f.x0, f.x1), f.heap, rand(f.z0, f.z1)), V(rand(-1, 1), rand(1.5, 4), rand(-1, 1)), '#6f6a62', rand(4, 7), 3, 14, 0.4); continue; }
      f.t += dt; const near = this.dist(f);
      if (f.state === 1) { if (Math.random() < dt * 5) this.shed(f, 6); if (near < 200) G.rig.shake(dt * 1.1 * (1 - near / 200)); if (f.t > FALL.warn) { f.state = 2; f.t = 0; this.crack(f); audio.play('collapse', near * 0.6); G.fx.ring(V((f.x0 + f.x1) / 2, 1, (f.z0 + f.z1) / 2), Math.max(f.x1 - f.x0, f.z1 - f.z0) * 1.6, '#5a5348', 1.2); } }
      else { this.tumble(f, dt); this.falling(f, dt, near); }
      if (f.state === 1) this.pose(f);
    }
  }
  private falling(f: Frame, dt: number, near: number) {
    const top = f.h - f.drop, wide = Math.max(f.x1 - f.x0, f.z1 - f.z0), big = clamp(f.h / 90, 0.35, 1.4), n = (150 + 230 * big) * dt * (f.groups.some((g) => g.mode === 1) ? 1 : f.t < 7 ? 0.35 : 0.08) * G.fx.ease; f.boomT -= dt; if (f.boomT < 0) { f.boomT = rand(0.22, 0.5); audio.play('boom', near * 0.7, 0.55, 0.6); }
    // dust rolls out along the streets and pours off the walls
    for (let i = 0; i < n || (i === 0 && Math.random() < n); i++) { const p = this.edge(f, rand(0.5, 3), 1), o = V(p.x - (f.x0 + f.x1) / 2, 0, p.z - (f.z0 + f.z1) / 2).normalize(); if (i % 4) G.fx.puff(p, o.multiplyScalar(rand(6, 34) * big ** 0.5).setY(rand(1, 16) * big), pick(DUST), rand(4, 8), rand(5, 11), rand(18, 34) * big ** 0.6, 0.7); else G.fx.puff(this.edge(f, rand(0, 1) * top, 0.5), o.multiplyScalar(5).setY(2), pick(DUST), rand(2.5, 4), 5, 17, 0.8); }
    if (Math.random() < dt * 16) this.shed(f, 5); if (near < 260) G.rig.shake(dt * 2.6 * big * (1 - near / 260));
    // anything under it, or standing on it, is in trouble
    const P = G.player, out = 5 + wide * 0.12; if (!P.dead && near < out && f.t < 6 && P.pos.y < Math.min(top * 0.6, 34) + 2) P.damage(75 * dt * Math.max(0.8, big), V((f.x0 + f.x1) / 2, P.pos.y + 6, (f.z0 + f.z1) / 2)); for (const e of [...G.foes.list]) { if (e.dead || e.boss) continue; const x = Math.hypot(e.pos.x - clamp(e.pos.x, f.x0, f.x1), e.pos.z - clamp(e.pos.z, f.z0, f.z1)); if (x < out && e.pos.y < f.h + 12 && (!e.def.fly || e.pos.y < Math.max(top * 0.6, 8))) e.hurt(e.max * dt * 0.9, -1, e.pos.clone(), 'collapse'); }
  }
  private parts(f: Frame) { const n = Math.round(clamp(5 + f.h * 0.16 + (f.x1 - f.x0) * 0.09, 7, 30)); return this.real.pieces(f.b, n, Math.round(clamp(n / 3.4, 2, 8))); }
  /** Breaks the model into its pieces, joined in a few big sections. */
  private crack(f: Frame) {
    const { shards, mats, at, tint } = this.parts(f), P = this.lean(f), M = new THREE.Matrix4().multiplyMatrices(P, at), Q = new THREE.Quaternion().setFromRotationMatrix(P), by = new Map<number, Chunk[]>(), turn = f.b.r % 2 === 1; this.room(f);
    for (const s of shards) { const m = new THREE.InstancedMesh(s.geo, mats, 1); m.setMatrixAt(0, at); m.setColorAt(0, tint); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.computeBoundingSphere(); const h = s.h.clone().multiplyScalar(f.b.s); if (turn) h.set(h.z, h.y, h.x); const c: Chunk = { m, c: s.c.clone().applyMatrix4(at), h, p: s.c.clone().applyMatrix4(M), q: Q.clone(), v: V(), w: V(), mode: 0, t: 0, to: null }; f.chunks.push(c); G.scene.add(m); (by.get(s.grp) ?? by.set(s.grp, []).get(s.grp)!).push(c); this.show(c); }
    const mid = V((f.x0 + f.x1) / 2, 0, (f.z0 + f.z1) / 2); for (const l of by.values()) { const c = V(); for (const k of l) c.addScaledVector(k.c, 1 / l.length); const up = c.y > f.hole.y || f.h < 26, k = clamp((c.y - f.hole.y) / 60), o = V(c.x - mid.x, 0, c.z - mid.z).multiplyScalar(0.12), G_: Group = { l, c, p: c.clone().applyMatrix4(P), q: Q.clone(), v: V().copy(f.out).multiplyScalar(2 + 5 * k).add(o), w: V().copy(f.axis).multiplyScalar(0.07 + 0.2 * k).add(V(rand(-0.07, 0.07), rand(-0.12, 0.12), rand(-0.07, 0.07))), mode: 0, /* what is above the wound goes first; the rest waits to be hit */ wait: up ? rand(0, 0.3) + (c.y < f.hole.y + 12 ? 0 : 0.12) : 99, lo: 0, hp: 60 + f.h }; f.groups.push(G_); }
    if (!f.groups.some((q) => q.wait < 9)) f.groups.reduce((a, b) => (a.c.y > b.c.y ? a : b)).wait = 0; this.real.move(f.b, null, true); sinkScars(f, 9999); f.boxes.forEach((q) => { q.y0 = q.y1 = -60; }); this.shed(f, 30);
  }
  private show(c: Chunk) { c.m.matrix.makeRotationFromQuaternion(c.q).setPosition(c.p).multiply(T_.makeTranslation(-c.c.x, -c.c.y, -c.c.z)); c.m.matrixWorldNeedsUpdate = true; }
  /** How far a turned piece reaches below its center. */
  private under(c: Chunk) { const e = R_.makeRotationFromQuaternion(c.q).elements; return Math.abs(e[1]) * c.h.x + Math.abs(e[5]) * c.h.y + Math.abs(e[9]) * c.h.z; }
  private tumble(f: Frame, dt: number) {
    let busy = false; for (const g of f.groups) { if (g.mode === 2) continue; busy = true; if (g.mode === 0) { if ((g.wait -= dt) < 0 || f.t > 7) { g.mode = 1; G.fx.puff(V().copy(g.p), V(0, 2, 0), pick(DUST), 3, 6, 22, 1); } for (const c of g.l) this.push(c, V()); continue; }
      g.v.y -= FALL.g * 1.25 * dt; g.p.addScaledVector(g.v, dt); this.spin(g.q, g.w, dt); g.lo = 1e9; for (const c of g.l) { c.p.copy(c.c).sub(g.c).applyQuaternion(g.q).add(g.p); c.q.copy(g.q); g.lo = Math.min(g.lo, c.p.y - this.under(c)); this.show(c); this.push(c, g.v); }
      let smash = g.lo < f.heap * 0.3; for (const o of f.groups) if (o.mode === 0 && !smash) for (const a of g.l) { const y = a.p.y - this.under(a); if (o.l.some((b) => y < b.p.y + b.h.y * 0.7 && a.p.y > b.p.y && Math.abs(a.p.x - b.p.x) < (a.h.x + b.h.x) * 0.8 && Math.abs(a.p.z - b.p.z) < (a.h.z + b.h.z) * 0.8)) { smash = true; o.mode = 1; o.v.copy(g.v).multiplyScalar(0.45); o.w.copy(g.w).multiplyScalar(0.6); break; } }
      if (smash) this.burst(f, g);
    }
    let hi = 0; for (const g of f.groups) if (g.mode < 2) for (const c of g.l) hi = Math.max(hi, c.p.y + c.h.y); f.drop = clamp(f.h - hi, f.drop, f.h - 2);
    for (const c of f.chunks) if (c.mode === 1) { busy = true; this.drop(f, c, dt); } if (!busy && f.t > 2.5) { if (!f.hit) this.land(f); f.state = 3; f.t = 0; this.bake(f); }
  }
  private spin(q: THREE.Quaternion, w: THREE.Vector3, dt: number) { const a = w.length() * dt; if (a > 1e-6) q.premultiply(Q_.setFromAxisAngle(A_.copy(w).normalize(), a)); }
  /** A section comes apart where it strikes. */
  private burst(f: Frame, g: Group, ground = true) {
    g.mode = 2; const sp = Math.min(30, -g.v.y), near = this.dist(f); audio.play('bigboom', near * 0.7 + 10, 0.8, rand(0.65, 0.9)); if (near < 260) G.rig.shake(0.55 * (1 - near / 260) * clamp(sp / 18, 0.4, 1)); if (!f.hit && ground) this.land(f);
    for (const c of g.l) { c.mode = 1; const o = V(c.p.x - g.p.x, 0, c.p.z - g.p.z); if (o.lengthSq() > 0.1) o.normalize(); c.v.copy(g.v).multiplyScalar(0.6).addScaledVector(o, rand(1.5, 5) + sp * 0.1); c.v.y *= 0.8; c.w.copy(g.w).add(V(rand(-0.7, 0.7), rand(-0.4, 0.4), rand(-0.7, 0.7))); const at = V(c.p.x, c.p.y - c.h.y * 0.5, c.p.z); G.fx.rubble(at, UP, 5, 11, 0.55, GREY, 0); for (let i = 0; i < 6 * G.fx.ease; i++) G.fx.puff(at, V(rand(-14, 14), rand(0, 9), rand(-14, 14)), pick(DUST), rand(3, 6), 5, rand(14, 26), 0.8); }
  }
  private drop(f: Frame, c: Chunk, dt: number) {
    c.t += dt; c.v.y -= FALL.g * 1.4 * dt; c.p.addScaledVector(c.v, dt); this.spin(c.q, c.w, dt); const side = V().copy(c.p); side.y = Math.max(c.p.y, 1.5); if (G.city.collide(side, Math.min(c.h.x, c.h.z, 5) * 0.6, N_) && Math.abs(N_.y) < 0.5) { c.p.x = side.x; c.p.z = side.z; const i = -c.v.dot(N_); if (i > 0) c.v.addScaledVector(N_, i * 1.15); }
    const u = this.under(c), over = this.over(f, c.p, 14), tall = 4.5 + f.heap * 0.6, /* what lands in the pile crushes it, so it never stacks up into a new tower */ sunk = Math.max(Math.min(c.h.x, c.h.y, c.h.z) * 0.35, u * 2 - tall), g = Math.min(G.city.ground_(c.p.x, c.p.z, c.p.y - u * 0.3), over ? f.heap * 0.7 : 1e9) - sunk; if (c.p.y - u < g) {
      const hard = -c.v.y; c.p.y += (g - (c.p.y - u)) * Math.min(1, dt * 9); if (hard > 5) { const at = V(c.p.x, g + sunk + 0.5, c.p.z); G.fx.rubble(at, UP, 4, 8, 0.4, GREY, g + sunk); for (let i = 0; i < 4; i++) G.fx.puff(at, V(rand(-12, 12), rand(1, 5), rand(-12, 12)), pick(DUST), rand(3, 5), 4, rand(12, 20), 0.8); audio.play('slam', at.distanceTo(G.player.pos), 0.6, rand(0.6, 0.9)); }
      c.v.y = Math.max(c.v.y, hard > 5 ? hard * 0.08 : 0); const fr = Math.exp(-4.5 * dt); c.v.x *= fr; c.v.z *= fr; c.w.multiplyScalar(Math.exp(-6 * dt));
      /* it topples onto whichever side is nearest the ground */ if (!c.to) { const e = new THREE.Matrix4().makeRotationFromQuaternion(c.q).elements, a = [e[1], e[5], e[9]], k = a.reduce((b, x, i) => (Math.abs(x) > Math.abs(a[b]) ? i : b), 0), ax = V(e[k * 4], e[k * 4 + 1], e[k * 4 + 2]).multiplyScalar(Math.sign(a[k]) || 1); c.to = new THREE.Quaternion().setFromUnitVectors(ax, V(rand(-0.13, 0.13), 1, rand(-0.13, 0.13)).normalize()).multiply(c.q); } c.q.rotateTowards(c.to, dt * 1.5);
      if (c.t > 1.2 && c.v.lengthSq() < 1.5 && c.q.angleTo(c.to) < 0.02) { c.mode = 2; c.p.y = g + this.under(c); this.show(c); this.block(f, c); return; }
    } if (c.t > 9) { c.mode = 2; if (c.to) c.q.copy(c.to); c.p.y = g + this.under(c); this.show(c); this.block(f, c); return; } this.show(c); this.push(c, c.v);
  }
  /** Turns the settled pieces into one mesh, so ruins cost next to nothing to draw and can stay. */
  private bake(f: Frame) {
    const l = f.chunks; if (!l.length) return; const mats = l[0].m.material as THREE.Material[], at = new THREE.Matrix4(); l[0].m.getMatrixAt(0, at); const inv = at.clone().invert(), n = l.reduce((a, c) => a + c.m.geometry.attributes.position.count, 0), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), org = new Float32Array(n * 3), uv = new Float32Array(n * 2), geo = new THREE.BufferGeometry(), N = new THREE.Matrix3(); let o = 0;
    const M = l.map((c) => new THREE.Matrix4().multiplyMatrices(inv, c.m.matrix).multiply(at)); mats.forEach((_, k) => { const from = o; l.forEach((c, i) => { const g = c.m.geometry, e = g.groups.find((x) => x.materialIndex === k); if (!e) return; const P = g.attributes.position, S = g.attributes.normal, U = g.attributes.uv; N.setFromMatrix4(M[i]); for (let v = e.start; v < e.start + e.count; v++, o++) { L_.fromBufferAttribute(P, v); org[o * 3] = L_.x; org[o * 3 + 1] = L_.y; org[o * 3 + 2] = L_.z; L_.applyMatrix4(M[i]); pos[o * 3] = L_.x; pos[o * 3 + 1] = L_.y; pos[o * 3 + 2] = L_.z; L_.fromBufferAttribute(S, v).applyMatrix3(N).normalize(); nor[o * 3] = L_.x; nor[o * 3 + 1] = L_.y; nor[o * 3 + 2] = L_.z; uv[o * 2] = U.getX(v); uv[o * 2 + 1] = U.getY(v); } }); if (o > from) geo.addGroup(from, o - from, k); });
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('org', new THREE.BufferAttribute(org, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); const m = new THREE.InstancedMesh(geo, mats, 1), tint = new THREE.Color(); l[0].m.getColorAt(0, tint); m.setMatrixAt(0, at); m.setColorAt(0, tint); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); G.scene.add(m); f.pile = m; for (const c of l) { G.scene.remove(c.m); c.m.dispose(); c.m.geometry.dispose(); } f.chunks = []; f.groups = [];
  }
  /** A piece that has come to rest is solid: strips of boxes along its turned footprint. */
  private block(f: Frame, c: Chunk) {
    const e = new THREE.Matrix4().makeRotationFromQuaternion(c.q).elements, ax = [0, 1, 2].map((i) => V(e[i * 4], e[i * 4 + 1], e[i * 4 + 2])), up = ax.reduce((b, v, i) => (Math.abs(v.y) > Math.abs(ax[b].y) ? i : b), 0), [i, j] = [0, 1, 2].filter((k) => k !== up), hh = c.h.toArray(), a = V(ax[i].x, 0, ax[i].z).multiplyScalar(hh[i]), b = V(ax[j].x, 0, ax[j].z).multiplyScalar(hh[j]), top = c.p.y + hh[up] * 0.92, q = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([s, t]) => [c.p.x + a.x * s + b.x * t, c.p.z + a.z * s + b.z * t]), x0 = Math.min(...q.map((v) => v[0])), x1 = Math.max(...q.map((v) => v[0])), n = Math.round(clamp((x1 - x0) / 2.5, 1, 7));
    for (let s = 0; s < n; s++) { const l = x0 + ((x1 - x0) * s) / n, r = l + (x1 - x0) / n, m = (l + r) / 2; let z0 = 1e9, z1 = -1e9; for (let k = 0; k < 4; k++) { const [ux, uz] = q[k], [vx, vz] = q[(k + 1) % 4]; if ((ux - m) * (vx - m) > 0 || ux === vx) continue; const z = uz + ((vz - uz) * (m - ux)) / (vx - ux); z0 = Math.min(z0, z); z1 = Math.max(z1, z); } if (z1 - z0 < 0.4 || top < 0.3) continue; const box: Box = { x0: l, x1: r, y0: Math.min(-1, c.p.y - hh[up]), y1: top, z0, z1, m: 'concrete' }; f.rest.push(box); G.city.addBox(box); }
  }
  /** Moving pieces shove and hurt whoever they meet, so nobody passes through one. */
  private push(c: Chunk, v: THREE.Vector3) {
    const P = G.player, r = 0.95, d = L_.copy(P.pos).sub(c.p); if (d.lengthSq() < (c.h.length() + 2) ** 2) { d.applyQuaternion(Q_.copy(c.q).invert()); const o = [c.h.x + r - Math.abs(d.x), c.h.y + r - Math.abs(d.y), c.h.z + r - Math.abs(d.z)]; if (o.every((x) => x > 0)) { const i = o.indexOf(Math.min(...o)), n = V().setComponent(i, Math.sign(d.getComponent(i)) || 1).applyQuaternion(c.q); P.pos.addScaledVector(n, o[i]); const into = v.dot(n) - P.vel.dot(n); if (into > 0) { P.vel.addScaledVector(n, into); if (into > CRASH.brush && !P.dead) P.damage(into * 1.6, V().copy(c.p)); } if (P.pos.y < 1.03) P.pos.y = 1.03; } }
  }
  /** A very long rampage finally clears the oldest ruins, to protect memory. */
  private room(f: Frame) { this.order.push(f); while (this.order.length > 60) { const i = this.order.findIndex((x) => x.state === 3); if (i < 0) break; this.sweep(this.order.splice(i, 1)[0]); } }
  private order: Frame[] = [];
  private sweep(f: Frame) { for (const c of f.chunks) { G.scene.remove(c.m); c.m.dispose(); c.m.geometry.dispose(); } f.chunks = []; f.groups = []; if (f.pile) { G.scene.remove(f.pile); f.pile.geometry.dispose(); f.pile.dispose(); f.pile = null; } G.city.dropBoxes(f.rest); f.rest = []; }
  private lean(f: Frame) { const c = V((f.x0 + f.x1) / 2, 0, (f.z0 + f.z1) / 2); return new THREE.Matrix4().makeTranslation(c.x, 0, c.z).multiply(new THREE.Matrix4().makeRotationAxis(f.axis, 0.045 * smooth(0, FALL.warn, f.t || FALL.warn))).multiply(new THREE.Matrix4().makeTranslation(-c.x, 0, -c.z)); }
  /** Leans and shudders before it goes. */
  private pose(f: Frame) { const sh = 0.14 * (f.t / FALL.warn); this.real.move(f.b, new THREE.Matrix4().makeTranslation(rand(-sh, sh), 0, rand(-sh, sh)).multiply(this.lean(f)), false); }
  private land(f: Frame) {
    f.hit = true; this.settle(f); const c = V((f.x0 + f.x1) / 2, 2, (f.z0 + f.z1) / 2), w = Math.max(f.x1 - f.x0, f.z1 - f.z0), near = this.dist(f), big = clamp(f.h / 90, 0.35, 1.4); audio.play('bigboom', near * 0.6, 1, 0.7); audio.play('slam', near * 0.6, 1, 0.7); if (near < 320) { G.rig.shake(1.2 * big * (1 - near / 320)); if (near < 120) G.rig.jolt(5); } G.fx.ring(c, w * 1.9, '#6a6255', 0.9);
    for (let i = 0; i < 260 * big * G.fx.ease; i++) { const a = rand(0, 6.283), v = rand(10, 34) * big ** 0.5; G.fx.puff(this.edge(f, rand(1, 4)), V(Math.cos(a) * v, rand(1, 15), Math.sin(a) * v), pick(DUST), rand(5, 10), rand(6, 11), rand(20, 36) * big ** 0.6, 0.6); } this.shed(f, 40);
    for (let i = 0; i < 10; i++) { const q = this.edge(f, 1, rand(3, 9)), car = G.city.carNear(q, q, 7); if (car) G.wreck.car(car.i, V(car.x - c.x, 0, car.z - c.z).normalize().multiplyScalar(12)); const l = G.city.lampNear(q, q, 7); if (l) G.wreck.lamp(l, V(l.x - c.x, 0, l.z - c.z).normalize().multiplyScalar(22)); }
    // neighbors take a knock, but not enough to topple a sound one
    for (const o of this.frames) if (!o.state && o.x0 < f.x1 + 14 && o.x1 > f.x0 - 14 && o.z0 < f.z1 + 14 && o.z1 > f.z0 - 14) this.hurt(o, Math.min(f.max * 0.18, o.max * 0.45), c, false); wren.tip('down', 'Building’s down. Crews had it empty, thank God. Dust is going to be hell.', 90, 1); profile.stats.felled = (profile.stats.felled ?? 0) + 1;
  }
  /** Leaves a hill of broken floors where it stood, solid enough to land on. */
  private settle(f: Frame) {
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), put = (x: number, y: number, z: number, sx: number, sy: number, sz: number, tilt: number, c: string) => { const i = this.next; this.next = (i + 1) % SLABS; this.slabs.count = Math.max(this.slabs.count, i + 1); Q.setFromEuler(new THREE.Euler(rand(-tilt, tilt), rand(0, 6.28), rand(-tilt, tilt))); this.slabs.setMatrixAt(i, M.compose(V(x, y, z), Q, V(sx, sy, sz))); this.slabs.setColorAt(i, new THREE.Color(c)); };
    const area = f.boxes.reduce((n, q, i) => n + (f.lows[i] < 1 ? (q.x1 - q.x0) * (q.z1 - q.z0) : 0), 0) || 1; f.boxes.forEach((q, i) => { if (f.lows[i] >= 1) return; const w = q.x1 - q.x0, d = q.z1 - q.z0, H = Math.min(f.heap, f.tops[i]); q.y0 = 0; q.y1 = H * 0.5; const n = Math.round((clamp(area / 9, 14, 110) * w * d) / area); for (let j = 0; j < n; j++) { const s = rand(0.4, 0.9); put(rand(q.x0, q.x1), H * rand(0.1, 0.55), rand(q.z0, q.z1), rand(2, 6) * s, rand(0.4, 1.5) + H * 0.1, rand(2, 5) * s, 0.55, pick(GREY)); } for (let j = 0; j < n / 6; j++) put(rand(q.x0, q.x1), H * rand(0.4, 0.8), rand(q.z0, q.z1), 0.22, rand(3, 7), 0.22, 1.1, '#5a4335'); });
    this.slabs.instanceMatrix.needsUpdate = true; this.slabs.instanceColor!.needsUpdate = true; for (const p of this.sites.caches) if (this.over(f, p)) { p.userY ??= p.y; p.y = f.heap + 2.4; } const a = this.sites.beacons(); for (let i = 0; i < a.count; i++) if (a.getY(i) > 0 && this.over(f, { x: a.getX(i), z: a.getZ(i) })) { a.setY(i, -a.getY(i)); a.needsUpdate = true; }
  }
  over(f: Frame, p: { x: number; z: number }, pad = 0) { return p.x > f.x0 - pad && p.x < f.x1 + pad && p.z > f.z0 - pad && p.z < f.z1 + pad; }
  /** Rebuilds everything. */
  mend() {
    for (const f of this.frames) { if (f.state || f.hp < f.max) { f.hp = f.max; if (f.state) { this.sweep(f); f.boxes.forEach((q, i) => { q.y1 = f.tops[i]; q.y0 = f.lows[i]; }); this.real.move(f.b, null, false); } f.hit = false; f.state = 0; f.t = f.v = f.drop = 0; } } this.live.clear(); this.order = []; this.slabs.count = 0; this.next = 0; this.seen = null; for (const p of this.sites.caches) if (p.userY !== undefined) { p.y = p.userY; p.userY = undefined; } const a = this.sites.beacons(); for (let i = 0; i < a.count; i++) if (a.getY(i) < 0) a.setY(i, -a.getY(i)); a.needsUpdate = true;
  }
}
const T_ = new THREE.Matrix4(), R_ = new THREE.Matrix4(), Q_ = new THREE.Quaternion(), A_ = V(), N_ = V(), L_ = V();
declare module 'three' { interface Vector3 { /** Original height of a cache whose roof has fallen. */ userY?: number } }
