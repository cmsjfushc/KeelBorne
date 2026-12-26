import * as THREE from 'three';
import { clamp, V } from '../core/math'; import { G } from './ctx'; import { audio } from './audio'; import { wren } from '../core/wren'; import { input } from '../core/input'; import { profile } from '../core/save'; import type { Foe } from '../combat/foes';
/** Scan pulse: a wave rolls out from the helmet and tags machines, weak points and buried tech as it passes them. */
class Scan {
  readonly range = 520; readonly wait = 9; t = 99; cd = 0; origin = V(); private tags = new Map<Foe, number>(); caches: { p: THREE.Vector3; t: number }[] = [];
  get front() { return this.t * 420; } get live() { return this.front < this.range; }
  has(f: Foe) { return (this.tags.get(f) ?? 0) > 0; }
  clear() { this.t = 99; this.cd = 0; this.tags.clear(); this.caches = []; }
  update(dt: number) {
    const b4 = this.front; this.t += dt; this.cd = Math.max(0, this.cd - dt); for (const [f, t] of this.tags) if (f.dead || t <= dt) this.tags.delete(f); else this.tags.set(f, t - dt); this.caches = this.caches.filter((c) => (c.t -= dt) > 0 && !this.taken(c.p));
    if (input.hit('scan')) { if (this.cd > 0 || G.player.dead) audio.play('deny'); else { this.t = 0; this.cd = this.wait; this.origin.copy(G.player.pos); audio.play('scan'); G.fx.ring(this.origin, 60, '#cfe4ff', 0.5); this.n = 0; return; } }
    if (b4 >= this.range) return; for (const f of G.foes.list) { const d = f.pos.distanceTo(this.origin); if (!f.dead && d <= this.front && d > b4 - 1) { this.tags.set(f, 10); this.n++; } } G.city.caches.forEach((p, i) => { const d = p.distanceTo(this.origin); if (d <= this.front && d > b4 - 1 && !profile.caches.includes(i)) this.caches.push({ p, t: 12 }); });
    if (this.front >= this.range) { if (this.caches.length) wren.tip('scanC', 'Buried tech on the scan. Marking it.', 25); else if (!this.n) wren.tip('scanN', 'Nothing hostile in range.', 25); }
  }
  private n = 0; private taken(p: THREE.Vector3) { return profile.caches.includes(G.city.caches.indexOf(p)); }
  /** How strongly the wave shows at a distance, 0 to 1. */
  glow() { return clamp(1 - this.front / this.range); }
}
export const scan = new Scan();
