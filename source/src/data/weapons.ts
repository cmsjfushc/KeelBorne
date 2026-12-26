import type { Cost } from './frames';
export const WSLOTS = ['handL', 'handR', 'forearms', 'shoulders', 'back', 'chest', 'legs'] as const;
export type WSlot = (typeof WSLOTS)[number];
export const WSLOT_NAMES: Record<WSlot, string> = { handL: 'Left hand', handR: 'Right hand', forearms: 'Forearms', shoulders: 'Shoulders', back: 'Back', chest: 'Chest', legs: 'Legs' };
export type Fire = 'bolt' | 'beam' | 'rail' | 'missile' | 'swarm' | 'mortar' | 'mine' | 'nova' | 'turret' | 'drones' | 'scatter';
export interface Weapon {
  id: WeaponId; name: string; at: ('hand' | Exclude<WSlot, 'handL' | 'handR'>); fire: Fire; text: string;
  damage: number; rate: number; range: number; energy: number; cooldown: number; ammo: number; speed: number; splash: number; mass: number; color: string; sound: string; count: number;
  cost: Cost; research?: [string, number]; mission?: string;
}
export type WeaponId = 'pulse' | 'pulse2' | 'scatter' | 'lance' | 'rail' | 'wrist' | 'cutter' | 'flak' | 'swarm' | 'heavy' | 'sentry' | 'cannon' | 'mortar' | 'wing' | 'keelbeam' | 'nova' | 'mines' | 'seekers';
const w = (id: WeaponId, name: string, at: Weapon['at'], fire: Fire, text: string, o: Partial<Weapon>): Weapon => ({ id, name, at, fire, text, damage: 10, rate: 4, range: 400, energy: 1, cooldown: 0, ammo: 0, speed: 520, splash: 0, mass: 1, color: '#ffc266', sound: 'pulse', count: 1, cost: { alloy: 0, data: 0, cores: 0 }, ...o });
/** rate = shots/s. ammo > 0 means a magazine that takes `cooldown` seconds to refill. */
export const WEAPONS: Weapon[] = [
  w('pulse', 'Pulse emitter', 'hand', 'bolt', 'Dependable palm-fired bolts.', { damage: 14, rate: 4.2, energy: 0.9 }),
  w('pulse2', 'Pulse emitter II', 'hand', 'bolt', 'Focused bolts with a small burst radius.', { damage: 25, rate: 4.6, energy: 1.3, speed: 640, splash: 4, color: '#fff0b0', cost: { alloy: 700, data: 250, cores: 0 }, research: ['w_energy', 1] }),
  w('scatter', 'Scatter emitter', 'hand', 'scatter', 'Seven short-range bolts per shot.', { damage: 9, rate: 2.2, range: 160, count: 7, energy: 2.4, speed: 260, color: '#ff9a5a', cost: { alloy: 550, data: 120, cores: 0 }, mission: 'm2' }),
  w('lance', 'Arc lance', 'hand', 'beam', 'Continuous laser. Damage ramps while held on target.', { damage: 62, rate: 20, range: 280, energy: 11, color: '#7fe8ff', sound: 'beam', cost: { alloy: 1100, data: 400, cores: 1 }, research: ['w_energy', 2] }),
  w('rail', 'Railcaster', 'hand', 'rail', 'Slow, instant, and pierces everything in line.', { damage: 120, rate: 0.9, range: 900, energy: 9, color: '#c9b4ff', sound: 'rail', cost: { alloy: 1600, data: 600, cores: 2 }, research: ['w_adv', 1] }),
  w('wrist', 'Wrist rockets', 'forearms', 'missile', 'Quick rockets that home lightly.', { damage: 55, rate: 3, range: 500, energy: 0, ammo: 6, cooldown: 6, speed: 200, splash: 9, sound: 'missile', color: '#ffb36a' }),
  w('cutter', 'Laser cutter', 'forearms', 'beam', 'Short twin beams. Brutal against heavy armor.', { damage: 130, rate: 20, range: 110, energy: 18, color: '#ff6f91', sound: 'beam', cost: { alloy: 1200, data: 420, cores: 1 }, mission: 'm5' }),
  w('flak', 'Flak burst', 'forearms', 'scatter', 'Explosive shells for clearing swarms.', { damage: 20, rate: 3, range: 260, count: 5, energy: 4, speed: 300, splash: 7, color: '#ffd27a', sound: 'flak', cost: { alloy: 800, data: 200, cores: 0 }, research: ['w_damage', 1] }),
  w('swarm', 'Micro-missile rack', 'shoulders', 'swarm', 'Eight seekers spread over everything in view.', { damage: 34, rate: 14, range: 600, count: 8, ammo: 8, energy: 0, cooldown: 8, speed: 165, splash: 6, mass: 2, sound: 'missile', color: '#ffc27a', cost: { alloy: 650, data: 150, cores: 0 }, mission: 'm1' }),
  w('heavy', 'Hammerhead missiles', 'shoulders', 'missile', 'Two hard-hitting shoulder missiles.', { damage: 210, rate: 2, range: 800, ammo: 2, energy: 0, cooldown: 9, speed: 120, splash: 20, mass: 4, sound: 'missile', color: '#ff8a4a', cost: { alloy: 1500, data: 450, cores: 1 }, research: ['w_missile', 2] }),
  w('sentry', 'Sentry turret', 'shoulders', 'turret', 'Shoulder gun that picks its own targets.', { damage: 11, rate: 7, range: 260, energy: 0.35, speed: 420, mass: 3, color: '#9dffb0', cost: { alloy: 1300, data: 500, cores: 1 }, research: ['w_target', 2] }),
  w('cannon', 'Breaker cannon', 'back', 'bolt', 'Folding energy cannon with a wide blast.', { damage: 165, rate: 1.1, range: 700, energy: 13, speed: 340, splash: 16, mass: 5, color: '#7dffd4', sound: 'cannon', cost: { alloy: 1400, data: 380, cores: 1 }, mission: 'm4' }),
  w('mortar', 'Cluster mortar', 'back', 'mortar', 'Lobbed shells that split over the target.', { damage: 60, rate: 1.6, range: 500, ammo: 4, cooldown: 8, count: 5, energy: 0, speed: 90, splash: 12, mass: 4, color: '#ffa24a', sound: 'flak', cost: { alloy: 1500, data: 350, cores: 1 }, research: ['w_damage', 3] }),
  w('wing', 'Wing drones', 'back', 'drones', 'Three escorts that fight beside you for 20 s.', { damage: 12, rate: 3, range: 300, ammo: 1, cooldown: 32, energy: 20, speed: 380, count: 3, mass: 4, color: '#8fe3ff', sound: 'ui', cost: { alloy: 2400, data: 900, cores: 3 }, research: ['w_adv', 2] }),
  w('keelbeam', 'Keel beam', 'chest', 'beam', 'The whole core, pointed forward.', { damage: 260, rate: 20, range: 450, energy: 34, splash: 5, color: '#ffc648', sound: 'bigbeam', cost: { alloy: 1000, data: 350, cores: 1 }, mission: 'm3' }),
  w('nova', 'Nova burst', 'chest', 'nova', 'Radial blast that also swats missiles.', { damage: 95, rate: 0.5, range: 45, energy: 22, splash: 45, color: '#ffd9a0', sound: 'cannon', cost: { alloy: 900, data: 260, cores: 0 }, research: ['w_energy', 1] }),
  w('mines', 'Drift mines', 'legs', 'mine', 'Dropped behind you. Pursuers find them.', { damage: 110, rate: 2, range: 60, ammo: 4, cooldown: 9, energy: 0, speed: 8, splash: 16, mass: 2, color: '#ff6f91', sound: 'ui', cost: { alloy: 700, data: 180, cores: 0 }, mission: 'm4' }),
  w('seekers', 'Calf seekers', 'legs', 'swarm', 'Four rear-launched missiles that loop forward.', { damage: 48, rate: 8, range: 600, ammo: 4, count: 4, cooldown: 7, energy: 0, speed: 140, splash: 8, mass: 2, color: '#a9d6ff', sound: 'missile', cost: { alloy: 1200, data: 400, cores: 1 }, research: ['w_missile', 1] }),
];
export const WEAPON = Object.fromEntries(WEAPONS.map((x) => [x.id, x])) as Record<WeaponId, Weapon>;
export const fits = (x: Weapon, s: WSlot) => (x.at === 'hand' ? s === 'handL' || s === 'handR' : x.at === s);
export const weaponUpgradeCost = (x: Weapon, lv: number): Cost => ({ alloy: Math.round((150 + x.cost.alloy * 0.35) * (lv + 1)), data: Math.round((30 + x.cost.data * 0.3) * (lv + 1)), cores: lv >= 3 ? 1 : 0 });
