import type * as THREE from 'three';
import { clamp, lerp, rand, UP, V } from '../core/math'; import { G } from '../engine/ctx'; import { input } from '../core/input'; import { profile } from '../core/save'; import type { Foe } from './foes';
/** What a machine has decided to do. The HUD shows this for whatever you have locked. */
export type Mood = 'press' | 'flank' | 'evade' | 'chase' | 'cover' | 'retreat' | 'call';
export const MOOD_NAME: Record<Mood, string> = { press: '', flank: 'Flanking', evade: 'Evading', chase: 'Pursuing', cover: 'In cover', retreat: 'Falling back', call: 'Calling backup' };
export interface Skill { iq: number; react: number; team: number; acc: number }
/** Difficulty and level buy judgment, reflexes and teamwork. Health barely changes. */
export function skill(level: number, elite = false): Skill {
  const d = { easy: 0, normal: 1, hard: 2 }[profile.settings.difficulty], iq = clamp([0.28, 0.58, 0.88][d] + (level - 1) * 0.05 + (elite ? 0.2 : 0));
  return { iq, react: lerp(1.1, 0.28, iq), team: [0.3, 0.65, 1][d], acc: [1.7, 1, 0.55][d] * (elite ? 0.7 : 1) };
}
/** What the player is doing right now, worked out once a step and shared by every machine. */
export class Read {
  /** Seconds spent hanging still and shooting. */ camp = 0;
  update(dt: number) { const p = G.player, busy = input.fire || input.held('secondary') || p.charge > 0; this.camp = busy && p.speed < 16 ? Math.min(6, this.camp + dt) : Math.max(0, this.camp - dt * 1.6); }
  /** Coming straight at this machine. */
  charging(f: Foe, dist: number) { const p = G.player; return p.speed > 40 && dist < 190 && V().copy(f.pos).sub(p.pos).normalize().dot(p.vel) > p.speed * 0.92; }
  /** Making a run for it. */
  leaving(f: Foe) { const p = G.player; return p.speed > 65 && V().copy(p.pos).sub(f.pos).normalize().dot(p.vel) > p.speed * 0.35; }
  aimedAt(f: Foe) { return G.arsenal.lock === f && G.arsenal.lockK > 0.5; }
}
/** Picks a mood. Runs a few times a second per machine, slower for dull ones. */
export function think(f: Foe, dist: number, onPlayer: boolean) {
  const s = f.skill, R = G.foes.read, set = (m: Mood, t: number) => { if (f.mood !== m) f.side = Math.random() < 0.5 ? -1 : 1; f.mood = m; f.moodT = t; }; if (f.mood === 'call' && f.moodT > 0) return;
  if (f.hp < f.max * 0.28 && !f.fled && f.kind !== 'drone' && !f.boss) { f.fled = true; if (Math.random() < s.iq + 0.25) { set('retreat', rand(4, 6)); return; } }
  if (f.moodT > 0 && f.mood !== 'press') return; if (!onPlayer) { set('press', 1); return; }
  if (R.charging(f, dist) && Math.random() < 0.25 + s.iq) { set('evade', rand(0.9, 1.5)); return; }
  if (R.aimedAt(f) && f.sinceHurt < 0.7 && Math.random() < s.iq) { set('evade', rand(0.7, 1.2)); return; }
  if (G.foes.wantsHelp(f)) { set('call', 3.2); return; }
  if (R.leaving(f) && dist > f.def.ideal * 1.4) { set('chase', rand(1.5, 2.5)); return; }
  if (R.camp > 1.4 && Math.random() < 0.3 + s.iq * 0.6) { set('flank', rand(2.5, 4)); return; }
  set('press', 0);
}
/** Where that mood wants the machine to be, and how much of its speed to spend getting there. */
export function goal(f: Foe, prey: { pos: THREE.Vector3; vel: THREE.Vector3 }, to: THREE.Vector3, R: number, out: THREE.Vector3): number {
  const p = G.player, side = V().crossVectors(to, UP).normalize().multiplyScalar(f.side);
  switch (f.mood) {
    case 'flank': { const back = V(Math.sin(p.yaw), 0, Math.cos(p.yaw)), r = V(Math.cos(p.yaw), 0, -Math.sin(p.yaw)); out.copy(prey.pos).addScaledVector(back, R * 0.95).addScaledVector(r, f.side * R * (0.35 + (f.id % 3) * 0.3)); out.y += 6 + (f.id % 4) * 7; return 1.35; }
    case 'evade': out.copy(f.pos).addScaledVector(side, 70).addScaledVector(to, -18); out.y += f.id % 2 ? 26 : -14; return 1.5;
    case 'chase': out.copy(prey.pos).addScaledVector(prey.vel, 0.6 + f.skill.iq * 0.9).addScaledVector(side, R * 0.4); out.y += 8 + (f.id % 3) * 6; return 1.3;
    case 'retreat': out.copy(f.pos).addScaledVector(to, -130).addScaledVector(side, 60); return 1.35;
    case 'call': out.copy(prey.pos).addScaledVector(to, -R * 2.2).addScaledVector(side, 25); out.y += 25; return 0.8;
    default: return 0;
  }
}
