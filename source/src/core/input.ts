import { profile, type Action } from './save';
import { ui } from './bus';
/** Keyboard, mouse and touch, reduced to actions and look deltas. */
class Input {
  private down = new Set<string>(); private hits = new Set<string>(); dx = 0; dy = 0; wheel = 0; locked = false; mouse0 = false; mouse1 = false; mouse2 = false; private el: HTMLElement | null = null; private edge = { x: 0, y: 0 };
  touch = { on: false, mx: 0, my: 0, held: new Set<Action>(), fire: false, aim: false }; onEscape: () => void = () => {}; onLockLost: () => void = () => {}; private lockRefused = false;
  attach(el: HTMLElement) {
    this.el = el;
    addEventListener('keydown', (e) => { if ((e.target as HTMLElement)?.tagName === 'INPUT') return; if (e.code === 'Escape') { if (!e.repeat) this.onEscape(); return; } if (ui.screen === 'play' || ui.screen === 'deploy' || ui.screen === 'assembly') { e.preventDefault(); } if (!e.repeat) { this.down.add(e.code); this.hits.add(e.code); } });
    addEventListener('keyup', (e) => this.down.delete(e.code)); addEventListener('blur', () => this.clear());
    addEventListener('mousemove', (e) => { if (ui.screen !== 'play' || this.touch.on) return; this.dx += e.movementX; this.dy += e.movementY; this.edge = { x: (e.clientX / innerWidth) * 2 - 1, y: (e.clientY / innerHeight) * 2 - 1 }; });
    el.addEventListener('mousedown', (e) => { if (ui.screen !== 'play') return; if (!this.locked && !this.lockRefused && !this.touch.on) { this.lock(); return; } if (e.button === 1) { e.preventDefault(); this.mouse1 = true; } if (e.button === 0) this.mouse0 = true; if (e.button === 2) this.mouse2 = true; });
    addEventListener('mouseup', (e) => { if (e.button === 1) this.mouse1 = false; if (e.button === 0) this.mouse0 = false; if (e.button === 2) this.mouse2 = false; }); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (ui.screen === 'play') this.wheel += Math.sign(e.deltaY); }, { passive: true });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; document.body.classList.toggle('locked', this.locked); if (was && !this.locked && (ui.screen === 'play' || ui.screen === 'deploy')) this.onLockLost(); }); document.addEventListener('pointerlockerror', () => { this.lockRefused = true; });
    addEventListener('touchstart', () => { if (profile.settings.touch !== 'off') this.touch.on = true; }, { passive: true, once: true });
  }
  lock() { if (this.touch.on || !this.el) return; try { const p = this.el.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => { this.lockRefused = true; }); } catch { this.lockRefused = true; } }
  unlock() { if (document.pointerLockElement) document.exitPointerLock(); this.clear(); }
  clear() { this.down.clear(); this.hits.clear(); this.mouse0 = this.mouse1 = this.mouse2 = false; this.touch.held.clear(); this.touch.fire = false; this.touch.mx = this.touch.my = 0; }
  held(a: Action) { return this.down.has(profile.keys[a]) || this.touch.held.has(a) || (a === 'down' && this.down.has('KeyZ')) || (a === 'blast' && this.mouse1); }
  hit(a: Action) { return this.hits.has(profile.keys[a]); }
  /** Raw key check for the few keys that are not rebindable. */
  key(...codes: string[]) { return codes.some((c) => this.hits.has(c)); }
  press(a: Action) { this.hits.add(profile.keys[a]); }
  digit() { for (let i = 1; i <= 5; i++) if (this.hits.has('Digit' + i)) return i; return 0; }
  get fire() { return this.mouse0 || this.touch.fire; } get aim() { return this.mouse2 || this.touch.aim; }
  /** Without pointer lock, pushing the cursor to the screen edge keeps turning. */
  look(dt: number) { let x = this.dx, y = this.dy; this.dx = this.dy = 0; if (!this.locked && this.lockRefused && !this.touch.on) { const d = (v: number) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.72) * 3600 * dt; x += d(this.edge.x); y += d(this.edge.y); } return [x, y] as const; }
  endFrame() { this.hits.clear(); this.wheel = 0; }
}
export const input = new Input();
export const keyLabel = (c: string) => c.replace(/^Key|^Digit/, '').replace('ControlLeft', 'Left Ctrl').replace('ShiftLeft', 'Shift').replace('AltLeft', 'Left Alt').replace(/^Arrow/, 'Arrow ');
/** What to tell the player to press: a key, or the name on the touch button. */
export const useKey = () => (input.touch.on ? 'Use' : keyLabel(profile.keys.interact));
