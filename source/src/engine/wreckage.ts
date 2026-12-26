import * as THREE from 'three'; import { clamp, pick, rand, V } from '../core/math'; import { audio } from './audio'; import { G } from './ctx'; import type { Stuff } from './impact'; import { scar } from '../world/scars'; import type { Lamp } from '../world/city';
interface Body { m: THREE.Mesh; v: THREE.Vector3; w: THREE.Vector3; t: number; rest: boolean; h: number; car: boolean }
const TINT: Record<Stuff, string[]> = { ground: ['#6d675e', '#4c4843', '#857d70'], concrete: ['#8f897d', '#6f6a61', '#a39c8e'], glass: ['#bfe2ea', '#9fcbd6', '#7c8a8e'], metal: ['#70777b', '#4b5256', '#8d9498'], water: ['#d5e8ea'], vehicle: ['#2a2d30', '#8d9194', '#c9d3d6'], body: ['#4b5256', '#70777b'] };
/** Everything a crash leaves behind: holes, rubble, dust, wrecked cars and fallen lamps. Bodies come from a small fixed pool. */
class Wreckage {
  private bodies: Body[] = []; private dark = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.7, metalness: 0.5 }); private post = new THREE.MeshStandardMaterial({ color: 0x3b4144, roughness: 0.55, metalness: 0.4 });
  /** `k` runs from 0, a knock, to 1, a crash that kills. `n` points out of the surface. */
  hit(at: THREE.Vector3, n: THREE.Vector3, stuff: Stuff, k: number, mass = 1) {
    const fx = G.fx, tint = TINT[stuff], far = at.distanceTo(G.cam.position), v = V(), wet = stuff === 'water', floor = n.y > 0.6 ? at.y : G.city.ground_(at.x + n.x * 3, at.z + n.z * 3, at.y);
    if (!wet && stuff !== 'body' && stuff !== 'vehicle' && k > 0.22) scar(at, (0.7 + 4.6 * k) * Math.cbrt(mass), n.y > 0.6 && (stuff === 'ground' || at.y < 1));
    fx.burst(at, '#ffd9a0', 8 + 22 * k, 14 + 26 * k, 0.16, 0.45, n); if (stuff === 'glass' || stuff === 'concrete') for (let i = 0; i < 6 + 40 * k; i++) fx.spark(at, v.randomDirection().multiplyScalar(rand(4, 14 + 26 * k)).addScaledVector(n, 6 + 14 * k), '#cfeef6', rand(0.6, 1.8), 0.13, 0.05, 0.7);
    if (!wet) fx.rubble(at, n, Math.round((stuff === 'glass' ? 10 : 6) + 46 * k), 6 + 22 * k, 0.08 + 0.2 * k, tint, floor); const dust = wet ? '#d5e8ea' : stuff === 'glass' ? '#c4c6c4' : '#a59d90';
    for (let i = 0; i < 6 + 54 * k; i++) { v.randomDirection(); v.addScaledVector(n, 0.25 - v.dot(n) + Math.abs(v.dot(n)) * (wet ? 2.2 : 0.8)).multiplyScalar(rand(4, 12 + 22 * k)); fx.puff(at, v, dust, rand(0.9, 1.8 + 2.6 * k), 0.5 + 1.2 * k, 2 + 7 * k, 2); }
    if (k > 0.55 && !wet) { for (let i = 0; i < 16; i++) fx.puff(at, V(rand(-3, 3), rand(3, 10), rand(-3, 3)), pick(['#2b2826', '#45403c']), rand(2, 4), 1, 6, 1); fx.flash(V().copy(at).addScaledVector(n, 2), '#ffc890', 50 + 60 * k); }
    if (k > 0.3) fx.ring(V().copy(at).addScaledVector(n, 0.15), 4 + 9 * k, wet ? '#8fa6a8' : '#5a5348', 0.4, n); audio.play(k > 0.5 ? 'bigboom' : 'clank', far, clamp(0.5 + k), 1.1 - 0.35 * k); if (stuff === 'glass' && k > 0.15) audio.play('shield', far, 0.8, 1.5); if (k > 0.2) audio.play('slam', far, clamp(k * 1.2), 1);
    if (stuff !== 'body' && stuff !== 'vehicle') G.city.falls.batter(at, 620 * k * mass, G.player.pos.distanceTo(at) < 4); if (!wet && k > 0.5 && at.y < 8) this.blast(at, 5 + 9 * k);
  }
  /** A rocket or heavy shell opens a wall. */
  shell(at: THREE.Vector3, dir: THREE.Vector3, r: number) { const q = at.clone().addScaledVector(dir, 0.6), n = V(); if (!G.city.collide(q, 0.5, n)) return; const m = G.city.touched(q); if (m === 'water') return; scar(at, 0.5 + r * 0.13, n.y > 0.6); G.fx.rubble(at, n, Math.min(16, 3 + r), 9 + r * 0.4, 0.1 + r * 0.012, TINT[m], n.y > 0.6 ? at.y : G.city.ground_(at.x + n.x * 3, at.z + n.z * 3, at.y)); }
  /** Cars caught in an explosion go with it. */
  blast(p: THREE.Vector3, r: number) { if (p.y > r + 3) return; for (let i = 0; i < 3; i++) { const c = G.city.carNear(p, p, r); if (!c) return; this.car(c.i, V(c.x - p.x, 0, c.z - p.z).normalize().multiplyScalar(9)); } }
  /** Knocks a car out of traffic and sends it tumbling. */
  car(i: number, push: THREE.Vector3) {
    const at = G.city.takeCar(i); if (!at) return; const b = this.body(G.city.carGeo, this.dark, true); b.m.position.set(at.x, at.y + 0.6, at.z); b.m.rotation.set(0, at.yaw, 0); b.m.scale.set(1.06, 0.72, 0.9); b.h = 0.25; b.v.copy(push).clampLength(0, 34); b.v.y = Math.max(b.v.y, 5 + b.v.length() * 0.22); b.w.set(rand(-4, 4), rand(-3, 3), rand(-4, 4));
    const p = V(at.x, at.y + 1, at.z); G.fx.explode(p, 3.4, '#ff9a4a'); G.fx.rubble(p, V(0, 1, 0), 12, 11, 0.16, TINT.vehicle, at.y); audio.play('boom', p.distanceTo(G.player.pos), 0.9, 0.9, G.combat.pan(p));
  }
  lamp(l: Lamp, push: THREE.Vector3) { const M = G.city.takeLamp(l), b = this.body(l.im.geometry, this.post, false); M.decompose(b.m.position, b.m.quaternion, b.m.scale); b.m.scale.setScalar(1); b.h = 0.12; b.v.copy(push).multiplyScalar(0.35).clampLength(0, 22); b.v.y = 4; b.w.set(push.z, 0, -push.x).normalize().multiplyScalar(2.4); const p = b.m.position.clone(); p.y += 2; G.fx.burst(p, '#ffe2a8', 18, 16, 0.2, 0.5); audio.play('clank', p.distanceTo(G.player.pos)); }
  private body(g: THREE.BufferGeometry, m: THREE.Material, car: boolean): Body {
    let b = this.bodies.length < 14 ? null : this.bodies.reduce((a, c) => (a.t > c.t ? a : c)); if (!b) { b = { m: new THREE.Mesh(), v: V(), w: V(), t: 0, rest: false, h: 0, car }; b.m.castShadow = true; this.bodies.push(b); G.scene.add(b.m); }
    b.m.geometry = g; b.m.material = m; b.t = 0; b.rest = false; b.car = car; b.m.visible = true; return b;
  }
  update(dt: number) {
    for (const b of this.bodies) {
      if (!b.m.visible) continue; b.t += dt; if (b.t > 45) { b.m.visible = false; continue; } const p = b.m.position; if (b.car && b.t < 14 && Math.random() < dt * 9) G.fx.puff(V(p.x, p.y + 0.8, p.z), V(rand(-0.6, 0.6), 3, rand(-0.6, 0.6)), '#26221f', 2.4, 0.6, 3.2, 0.6); if (b.rest) continue;
      b.v.y -= 22 * dt; p.addScaledVector(b.v, dt); b.m.rotateX(b.w.x * dt); b.m.rotateY(b.w.y * dt); b.m.rotateZ(b.w.z * dt); const g = G.city.ground_(p.x, p.z, p.y + 1) + b.h; if (p.y < g) { p.y = g; if (b.v.y < -5) { audio.play('clank', p.distanceTo(G.player.pos), 0.6, 0.8); G.fx.burst(p, '#ffd9a0', 8, 9, 0.18, 0.4); } b.v.y *= -0.2; b.v.x *= 0.55; b.v.z *= 0.55; b.w.multiplyScalar(0.4); if (b.v.lengthSq() < 2.2) { b.rest = true; if (b.car) b.m.rotation.set(0, b.m.rotation.y, Math.abs(b.m.rotation.z) > 1.6 ? Math.PI : 0); if (b.car && b.m.rotation.z) p.y = g + 1.1; } }
    }
  }
  clear() { for (const b of this.bodies) b.m.visible = false; }
}
export const wreckage = new Wreckage();
