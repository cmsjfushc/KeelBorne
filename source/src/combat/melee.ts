import { perks } from '../missions/perks'; import * as THREE from 'three';
import { clamp, rand, V } from '../core/math'; import { G } from '../engine/ctx'; import { input } from '../core/input'; import { audio } from '../engine/audio'; import { loadout } from '../core/save'; import type { Foe } from './foes';
type Move = 'jabL' | 'jabR' | 'kick' | 'heavy' | 'dive' | 'throw';
const DMG: Record<Move, number> = { jabL: 55, jabR: 60, kick: 130, heavy: 210, dive: 150, throw: 0 }, PUSH: Record<Move, number> = { jabL: 14, jabR: 16, kick: 48, heavy: 62, dive: 58, throw: 70 };
export const MOVE_POSE: Record<Move, string> = { jabL: 'punchL', jabR: 'punchR', kick: 'kick', heavy: 'punchR', dive: 'punchR', throw: 'punchL' };
/** Fists and boots: the suit closes the gap by itself, then hits. Aim plus melee winds up a heavy punch. */
export class Melee {
  move: Move | null = null; private t = 0; private foe: Foe | null = null; private chain = 0; private chainT = 0; private windup = 0; private hitDone = false; cd = 0; at = V(); lands = 0;
  get active() { return !!this.move; }
  /** Pose weight, and whether the arm is still being drawn back. */
  get k() { return this.move ? clamp(this.windup > 0 ? 1 : this.hitDone ? this.t / 0.24 : 1) : 0; } get winding() { return this.windup > 0; }
  /** Which arm to point at the target. */
  get arm(): 'L' | 'R' | null { return !this.move || this.move === 'kick' || this.windup > 0 ? null : this.move === 'jabL' || this.move === 'throw' ? 'L' : 'R'; }
  cancel() { this.move = null; this.foe = null; this.chain = 0; }
  private pick(): Foe | null {
    const p = G.player, reach = 26 + Math.min(38, p.speed * 0.3), ok = (f: Foe) => !f.dead && f.kind !== 'node' && f.pos.distanceTo(p.pos) - f.def.r < reach, L = G.arsenal.lock; if (L && ok(L)) return L; let best: Foe | null = null, bs = Infinity;
    for (const f of G.foes.list) { if (!ok(f)) continue; const d = V().copy(f.pos).sub(p.pos), l = d.length(), a = d.divideScalar(l || 1).angleTo(p.fwd); if (a > 1.15) continue; const s = l + a * 22; if (s < bs) { bs = s; best = f; } } return best;
  }
  update(dt: number) {
    const p = G.player; this.cd -= dt; this.chainT -= dt; if (this.chainT < 0) this.chain = 0; if (p.dead || p.slam) { this.move = null; return; }
    if (input.hit('melee') && this.cd <= 0 && (!this.move || this.hitDone) && p.use(5)) {
      const f = (this.foe = this.pick()); const heavy = input.aim; this.move = f && this.canThrow(f) ? 'throw' : heavy ? 'heavy' : p.speed > 70 ? 'dive' : (['jabL', 'jabR', 'kick'] as const)[this.chain % 3]; this.windup = this.move === 'heavy' ? 0.26 : 0; this.t = 0.5; this.hitDone = false; this.cd = this.move === 'heavy' ? 0.8 : 0.24; audio.play('dash', 0, 0.55, 1.25); if (this.windup) audio.play('charge', 0, 0.6, 1.4); p.combatCue();
    }
    if (!this.move) return; const f = this.foe; if (f) this.at.copy(f.pos); else this.at.copy(p.pos).addScaledVector(p.fwd, 6);
    if (this.windup > 0) { this.windup -= dt; G.fx.spark(p.suit.worldOf('handR'), p.vel, loadout().glow, 0.12, 0.6, 0.2, 0); return; }
    this.t -= dt; if (this.hitDone) { if (this.t <= 0) { this.move = null; this.foe = null; } return; }
    if (!f || f.dead) { if (this.t < 0.28) { this.hitDone = true; this.t = 0.2; } return; }
    const d = V().copy(f.pos).sub(p.pos), L = d.length(), gap = L - f.def.r - 1.7; d.divideScalar(L || 1);
    if (gap > 0.5) { if (this.t <= 0) { this.hitDone = true; this.t = 0.15; p.vel.multiplyScalar(0.6); return; } p.grounded = false; p.vel.copy(f.vel).addScaledVector(d, Math.min(Math.max(64, p.speed), gap / Math.max(dt, 0.01))); return; }
    this.land(f, d);
  }
  private canThrow(f: Foe) { return !f.boss && f.def.fly && f.hp < f.max * 0.32 && f.kind !== 'warhead' && f.kind !== 'courier'; }
  private land(f: Foe, d: THREE.Vector3) {
    const p = G.player, m = this.move!, fast = m === 'dive' ? Math.min(220, p.speed * 0.9) : 0, at = V().copy(f.pos).addScaledVector(d, -f.def.r * 0.8); this.hitDone = true; this.t = 0.24; this.lands++; if (perks.n('fists')) p.heal(p.stats.armor * 0.04 * perks.n('fists')); this.chain++; this.chainT = 0.95; const dmg = (DMG[m] + fast) * p.stats.damage * (1 + 0.6 * perks.n('fists')), h = f.boss ? f.nearest(p.pos) : null;
    p.vel.copy(f.vel).multiplyScalar(0.5).addScaledVector(d, m === 'dive' ? 16 : -4); p.invuln = Math.max(p.invuln, 0.3); const big = m === 'heavy' || m === 'kick' || m === 'dive' || m === 'throw';
    /* small and past the target, so your own suit stays in view */ const o = V().copy(at).addScaledVector(d, 0.8); G.fx.burst(o, '#ffe6b0', big ? 26 : 12, big ? 30 : 20, 0.3, 0.16, d); G.fx.flash(V().copy(o).addScaledVector(d, 1.5), '#ffd9a0', big ? 60 : 25); audio.play('clank', 0, big ? 1 : 0.65, big ? 0.7 : 1.05); audio.play('hit', 0, 1, big ? 0.65 : 0.9); G.rig.shake(big ? 0.5 : 0.22); G.rig.punch(big ? 0.4 : 0.12);
    if (m === 'throw') { const down = V().copy(d).multiplyScalar(0.6).add(V(rand(-0.2, 0.2), -1, rand(-0.2, 0.2))).normalize(); f.vel.copy(down).multiplyScalar(PUSH.throw); f.breakGuard(); G.combat.strike(f, f.hp * 20, at, -1, 'melee'); G.combat.award('Takedown', 30); G.combat.finish(0.55); return; }
    G.combat.strike(f, dmg, h ? h.p : at, h ? h.part : -1, 'melee'); if (!f.dead) { f.shove(d, PUSH[m]); if (big) f.stagger(m === 'heavy' ? 1.1 : 0.7); } G.combat.hold(big ? 0.07 : 0.03);
  }
}
