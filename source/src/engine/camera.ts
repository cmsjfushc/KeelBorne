import * as THREE from 'three';
import { clamp, damp, lerp, rand, UP, V } from '../core/math'; import { input } from '../core/input'; import { profile } from '../core/save'; import { G } from './ctx'; import type { Post } from './post';
/** Third-person chase camera with speed FOV, banking, collision, shake and a cinematic mode. */
export class CameraRig {
  private dist = 6; private off = V(1, 0.7, 0); private sh = 0; private roll = 0; private fov = 65; private lag = V(); cinematic = false; private cinP = V(); private cinT = 0; private last = V(); pan = new THREE.Vector2(); private py = 0; private pp = 0; private bars = 0; private len = 6; private kickK = 0; private slamW = 0; private swing = 0; private q = V(); t = 0;
  constructor(private cam: THREE.PerspectiveCamera) {}
  shake(v: number) { this.sh = Math.min(1.4, this.sh + v * profile.settings.shake); }
  /** A short shove back and wide, for launches and impacts. */
  punch(v: number) { this.kickK = Math.max(this.kickK, v * profile.settings.shake); }
  /** Degrees of instant widening on a heavy hit, gone in a fifth of a second. Capped so stacked blasts stay readable. */
  jolt(v: number) { this.jk = Math.min(6, this.jk + v * profile.settings.shake); } private jk = 0;
  /** Gun recoil: the view jumps up and to the side, then springs back to exactly where you aimed. */
  recoil(k: number, side = 0) { this.rv.x += k * profile.settings.shake; this.rv.y += side * k * 0.45 * profile.settings.shake; }
  private rv = new THREE.Vector2(); rk = new THREE.Vector2();
  snap() { this.lag.set(0, 0, 0); }
  update(dt: number, post: Post) {
    const p = G.player, c = this.cam, s = profile.settings; this.t += dt; const sp = p.speed, k = clamp(sp / 260); if (input.hit('cinematic')) { this.cinematic = !this.cinematic; this.cinT = 0; }
    for (const a of ['x', 'y'] as const) { this.rv[a] = clamp(this.rv[a] - (this.rk[a] * 420 + this.rv[a] * 32) * Math.min(dt, 0.02), -2.4, 2.4); this.rk[a] += this.rv[a] * Math.min(dt, 0.02); }
    this.sh = Math.max(0, this.sh - dt * 1.9 * (0.4 + this.sh)); const boost = p.boosting ? 1 : 0, od = p.overdrive, aim = input.aim ? 1 : 0; const q = this.sh * this.sh + ((boost * 0.02 + od * 0.05) * k + p.rush * 0.045) * s.shake, sx = Math.sin(this.t * 61) * q, sy = Math.sin(this.t * 73 + 2) * q, sr = Math.sin(this.t * 53 + 4) * q; this.bars = damp(this.bars, this.cinematic ? 1 : 0, 4, dt);
    if (this.cinematic) { this.cinT -= dt; if (this.cinT <= 0 || this.cinP.distanceTo(p.pos) > 190 + sp * 0.4) { this.cinT = 5.5; const d = sp > 5 ? p.vel.clone().normalize() : p.fwd.clone(); this.cinP.copy(p.pos).addScaledVector(d, 25 + sp * 1.1).addScaledVector(p.right, rand(-1, 1) > 0 ? 9 : -9).addScaledVector(UP, rand(-3, 9)); G.city.collide(this.cinP, 2, this.last); } c.position.copy(this.cinP); c.up.copy(UP); c.lookAt(p.pos.x + sx, p.pos.y + sy, p.pos.z); this.fov = damp(this.fov, clamp(2 * Math.atan(9 / Math.max(6, this.cinP.distanceTo(p.pos))) * 57.3, 14, 62), 5, dt); }
    else {
      const C = p.combatW * (1 - k), slam = p.slam ? 1 : 0; this.slamW = damp(this.slamW, slam, slam ? 5 : 3, dt); this.kickK = damp(this.kickK, 0, 4.5, dt); const d = lerp(p.grounded ? 4.6 : 5.6, 6.4, Math.pow(k, 0.8)) * lerp(1, 0.52, aim) * (1 - 0.18 * C * (1 - aim)) - p.charge * 0.7 + this.slamW * 3.5 + this.kickK * 1.2; this.dist = damp(this.dist, d, 4, dt); this.swing = damp(this.swing, p.grounded ? 0 : clamp(p.bank, -1, 1) * k * (1 - aim), 2.6, dt); this.off.x = damp(this.off.x, -this.swing * 2.1 + lerp(lerp(lerp(0.9, 0.15, k), 1.15, C), 0.95, aim), 5, dt); this.off.y = damp(this.off.y, lerp(lerp(0.95, 1.5, k), 0.62, aim), 5, dt); this.lag.lerp(V().copy(p.vel).multiplyScalar(0.012 + (boost ? 0.012 : 0)), 1 - Math.exp(-dt * 3.2)); if (this.lag.length() > 2) this.lag.setLength(2);
      const piv = V().copy(p.pos).addScaledVector(p.right, this.off.x).addScaledVector(UP, this.off.y).sub(this.lag.clone().multiplyScalar(0.55)), look = this.q.copy(p.fwd); if (this.slamW > 0.01) look.lerp(V(-Math.sin(p.yaw) * 0.75, -0.66, -Math.cos(p.yaw) * 0.75), this.slamW * 0.85).normalize(); const back = look.clone().negate();
      // never leave the shoulder pivot inside a wall, then shorten at once and ease back out
      const side = piv.clone().sub(p.pos), sl = side.length(); if (sl > 0.05) { side.divideScalar(sl); const free = G.city.ray(p.pos, side, sl + 0.4) - 0.4; if (free < sl) piv.copy(p.pos).addScaledVector(side, Math.max(0, free)); } const L = clamp(G.city.ray(piv, back, this.dist + 0.6) - 0.5, 0.6, this.dist); this.len = L < this.len ? L : damp(this.len, L, 6, dt); c.position.copy(piv).addScaledVector(back, this.len); const gy = G.city.ground_(c.position.x, c.position.z, c.position.y + 1) + 0.4; if (c.position.y < gy) c.position.y = gy;
      this.roll = damp(this.roll, p.grounded ? 0 : p.bank * 0.24 * (0.3 + k), 4, dt); c.up.set(0, 1, 0); c.lookAt(piv.clone().addScaledVector(look, 60)); c.rotateX(sy * 0.05 + this.rk.x); c.rotateY(sx * 0.05 - this.rk.y); c.rotateZ(this.roll + sr * 0.05); this.fov = damp(this.fov, s.fov + (k * 11 + boost * 5 + od * 12 + p.rush * 5 + this.slamW * 9 + this.kickK * 9 - p.charge * 5) * (1 - aim) - aim * 22, 4.5, dt);
    }
    this.jk *= Math.exp(-dt / 0.16); if (this.jk < 0.01) this.jk = 0; c.fov = this.fov + this.jk * (this.cinematic ? 0 : input.aim ? 0.4 : 1); c.updateProjectionMatrix(); c.updateMatrixWorld(); const dy = (p.yaw - this.py) / Math.max(dt, 0.004), dp = (p.pitch - this.pp) / Math.max(dt, 0.004); this.py = p.yaw; this.pp = p.pitch; const mb = s.motionBlur ? 1 : 0; this.pan.set(damp(this.pan.x, clamp(dy * 0.012, -0.05, 0.05), 12, dt), damp(this.pan.y, clamp(-dp * 0.012, -0.05, 0.05), 12, dt)); const U = post.u; U.pan.value.copy(this.pan).multiplyScalar(mb * (this.cinematic ? 0 : 1)); U.speed.value = this.cinematic ? 0 : mb * clamp((sp - 60) / 330) * (0.7 + boost * 0.4 + od * 0.5); this.air(post, sp, boost, od); U.hurt.value = p.hurt; U.time.value = this.t; U.bars.value = this.bars; U.slow.value = damp(U.slow.value, p.has('slipstream') ? 1 : 0, 6, dt);
  }
  /** Wind lines at the frame edge, and heat over the hand and foot jets. */
  private air(post: Post, sp: number, boost: number, od: number) {
    const U = post.u, p = G.player, c = this.cam; U.lines.value = this.cinematic || !profile.settings.motionBlur ? 0 : clamp((sp - 75) / 240) * (0.45 + boost * 0.4 + od * 0.4) + p.rush * 0.35 + p.dashT * 0.4 + (p.slam === 2 ? 0.6 : 0); if (profile.settings.quality === 'low' || p.grounded || p.suit.cloak > 0.5) return;
    ['footL', 'footR', 'handL', 'handR'].forEach((n, i) => { const w = p.suit.worldOf(n, this.q), d = w.distanceTo(c.position); if (sp > 5) w.addScaledVector(p.vel, -0.5 / Math.max(sp, 20)); else w.y -= 0.5; w.project(c); if (w.z > 1 || d < 0.8) return; U.heat.value[i].set(w.x * 0.5 + 0.5, w.y * 0.5 + 0.5, clamp(0.32 / (d * Math.tan(c.fov * 0.00873)), 0.01, 0.06), clamp(p.thrust * (i < 2 ? 1 : 0.7)) * (p.boosting ? 0.22 : 0.14)); });
  }
}
