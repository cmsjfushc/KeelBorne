export type FamId = 'fledgling' | 'kestrel' | 'heron' | 'bastion' | 'nightjar' | 'kiln' | 'tempest' | 'solstice';
export const SLOTS = ['helmet', 'faceplate', 'eyes', 'chest', 'core', 'shoulders', 'upperArms', 'forearms', 'gauntlets', 'hands', 'waist', 'thighs', 'knees', 'shins', 'boots', 'back', 'thrusters'] as const;
export type Slot = (typeof SLOTS)[number];
export const SLOT_NAMES: Record<Slot, string> = { helmet: 'Helmet', faceplate: 'Faceplate', eyes: 'Visor', chest: 'Chest armor', core: 'Keel core', shoulders: 'Shoulders', upperArms: 'Upper arms', forearms: 'Forearms', gauntlets: 'Gauntlets', hands: 'Hands', waist: 'Waist', thighs: 'Thighs', knees: 'Knees', shins: 'Lower legs', boots: 'Boots', back: 'Back armor', thrusters: 'Thrusters' };
export type AbilityId = 'overclock' | 'slipstream' | 'boom' | 'bulwark' | 'cloak' | 'meltdown' | 'chain' | 'daybreak';
export interface Cost { alloy: number; data: number; cores: number }
export interface Fam {
  id: FamId; name: string; mark: string; role: string; blurb: string;
  /** hull shape: superellipse exponent, radial segments, bulk, limb width, height scale, shoulder width */
  n: number; seg: number; bulk: number; limb: number; tall: number; wide: number;
  colors: [string, string]; glow: string; finish: Finish;
  /** multipliers applied for the frame as a whole and, proportionally, for each fitted part */
  armor: number; mass: number; speed: number; accel: number; energy: number; handling: number;
  ability: AbilityId; cost: Cost; mission?: string; hardpoints: number;
}
export type Finish = 'gloss' | 'metallic' | 'matte' | 'chrome' | 'brushed' | 'worn' | 'pearl' | 'carbon';
export const FINISHES: Record<Finish, { name: string; cost: number }> = {
  gloss: { name: 'Gloss', cost: 0 }, matte: { name: 'Matte', cost: 0 }, worn: { name: 'Battle-worn', cost: 0 }, metallic: { name: 'Metallic', cost: 250 },
  brushed: { name: 'Brushed', cost: 350 }, carbon: { name: 'Carbon weave', cost: 500 }, pearl: { name: 'Pearl shift', cost: 800 }, chrome: { name: 'Chrome', cost: 1200 },
};
export const FAMS: Fam[] = [
  { id: 'fledgling', name: 'Fledgling', mark: 'Frame 0', role: 'Salvage prototype', blurb: 'Bolted together from dive gear and crane actuators. It flies. Mostly.', n: 3.4, seg: 10, bulk: 1.0, limb: 1.0, tall: 1, wide: 1, colors: ['#c9c2ae', '#d9772b'], glow: '#ffb347', finish: 'worn', armor: 1, mass: 1.05, speed: 1, accel: 1, energy: 1, handling: 1, ability: 'overclock', cost: { alloy: 0, data: 0, cores: 0 }, hardpoints: 4 },
  { id: 'kestrel', name: 'Kestrel', mark: 'Frame 1', role: 'All-round interceptor', blurb: 'The first Frame drawn before it was welded. Balanced and honest.', n: 2.3, seg: 18, bulk: 1.0, limb: 0.98, tall: 1.02, wide: 1.02, colors: ['#0e5a5e', '#e9dfc6'], glow: '#ffc266', finish: 'gloss', armor: 1.2, mass: 1.0, speed: 1.15, accel: 1.15, energy: 1.15, handling: 1.1, ability: 'slipstream', cost: { alloy: 900, data: 200, cores: 0 }, mission: 'm2', hardpoints: 5 },
  { id: 'heron', name: 'Heron', mark: 'Frame 2', role: 'High-speed scout', blurb: 'Nothing but spar, skin and nerve. Do not get hit.', n: 1.8, seg: 18, bulk: 0.88, limb: 0.86, tall: 1.06, wide: 0.94, colors: ['#e8ecee', '#3b78b8'], glow: '#8fe3ff', finish: 'pearl', armor: 0.8, mass: 0.75, speed: 1.42, accel: 1.4, energy: 1.1, handling: 1.4, ability: 'boom', cost: { alloy: 1600, data: 450, cores: 1 }, mission: 'm3', hardpoints: 5 },
  { id: 'bastion', name: 'Bastion', mark: 'Frame 3', role: 'Siege armor', blurb: 'Drydock plate on a flight core. Arrives slowly, stays permanently.', n: 4.6, seg: 14, bulk: 1.3, limb: 1.3, tall: 1.06, wide: 1.28, colors: ['#4d5a3c', '#d8b25a'], glow: '#ffd76a', finish: 'matte', armor: 2.1, mass: 1.75, speed: 0.92, accel: 0.75, energy: 1.35, handling: 0.72, ability: 'bulwark', cost: { alloy: 2600, data: 600, cores: 2 }, mission: 'm5', hardpoints: 7 },
  { id: 'nightjar', name: 'Nightjar', mark: 'Frame 4', role: 'Stealth', blurb: 'Radar sees a gull. The gull sees everything.', n: 2.0, seg: 7, bulk: 0.94, limb: 0.92, tall: 1.02, wide: 1.0, colors: ['#15181c', '#3a4048'], glow: '#b48cff', finish: 'matte', armor: 1.15, mass: 0.88, speed: 1.28, accel: 1.3, energy: 1.3, handling: 1.3, ability: 'cloak', cost: { alloy: 3200, data: 900, cores: 3 }, mission: 'm6', hardpoints: 6 },
  { id: 'kiln', name: 'Kiln', mark: 'Frame 5', role: 'Weapons platform', blurb: 'Vents, radiators, and an unreasonable number of things to vent.', n: 3.0, seg: 16, bulk: 1.14, limb: 1.12, tall: 1.03, wide: 1.14, colors: ['#26211f', '#c4622d'], glow: '#ff7a3c', finish: 'brushed', armor: 1.55, mass: 1.35, speed: 1.12, accel: 1.05, energy: 1.6, handling: 0.95, ability: 'meltdown', cost: { alloy: 4200, data: 1200, cores: 4 }, mission: 'm7', hardpoints: 7 },
  { id: 'tempest', name: 'Tempest', mark: 'Frame 6', role: 'Energy frame', blurb: 'A storm cell with a pilot in the middle of it.', n: 2.5, seg: 20, bulk: 1.02, limb: 1.0, tall: 1.05, wide: 1.06, colors: ['#1c3f8f', '#c9d3dc'], glow: '#6fd0ff', finish: 'metallic', armor: 1.5, mass: 1.05, speed: 1.4, accel: 1.35, energy: 2.1, handling: 1.2, ability: 'chain', cost: { alloy: 5600, data: 1700, cores: 6 }, mission: 'm8', hardpoints: 7 },
  { id: 'solstice', name: 'Solstice', mark: 'Frame 7', role: 'Apex frame', blurb: 'Everything Imani learned, in one suit, on one very long day.', n: 2.1, seg: 22, bulk: 1.06, limb: 1.02, tall: 1.08, wide: 1.1, colors: ['#ece6d8', '#1f2d33'], glow: '#fff0b8', finish: 'pearl', armor: 2.0, mass: 1.08, speed: 1.6, accel: 1.55, energy: 2.6, handling: 1.4, ability: 'daybreak', cost: { alloy: 9000, data: 3000, cores: 10 }, mission: 'm9', hardpoints: 7 },
];
export const FAM = Object.fromEntries(FAMS.map((f) => [f.id, f])) as Record<FamId, Fam>;
/** Share of the suit's stats that each slot contributes. */
export const SLOT_STATS: Record<Slot, { armor: number; mass: number; speed: number; accel: number; energy: number; handling: number }> = (() => {
  const w = (armor: number, mass: number, speed = 0, accel = 0, energy = 0, handling = 0) => ({ armor, mass, speed, accel, energy, handling });
  return { helmet: w(8, 5), faceplate: w(5, 2), eyes: w(0, 0, 0, 0, 0, 6), chest: w(24, 20), core: w(0, 4, 0, 6, 70), shoulders: w(12, 10, 0, 0, 0, 4), upperArms: w(5, 5), forearms: w(6, 6), gauntlets: w(5, 5, 0, 0, 6), hands: w(3, 3, 0, 8, 6, 8), waist: w(8, 7, 0, 0, 0, 10), thighs: w(8, 9), knees: w(4, 3), shins: w(6, 7, 6), boots: w(6, 5, 14, 14, 0, 8), back: w(0, 5, 24, 12, 18, 40), thrusters: w(0, 4, 56, 60, 0, 24) };
})();
export const PART_COST = (slot: Slot, f: Fam): Cost => ({ alloy: Math.round((60 + SLOT_STATS[slot].armor * 6 + SLOT_STATS[slot].mass * 6 + SLOT_STATS[slot].speed * 3) * (f.armor + f.speed + f.energy) / 3 / 10) * 10, data: Math.round((f.cost.data / 12) / 5) * 5, cores: 0 });
export const ABILITIES: Record<AbilityId, { name: string; text: string; cooldown: number; energy: number }> = {
  overclock: { name: 'Overclock', text: 'Doubles fire rate and energy regeneration for 7 s.', cooldown: 28, energy: 10 },
  slipstream: { name: 'Slipstream', text: 'Slows everything except you for 5 s.', cooldown: 30, energy: 25 },
  boom: { name: 'Sonic boom', text: 'Instant burst to top speed with a shock cone that wrecks light targets.', cooldown: 14, energy: 20 },
  bulwark: { name: 'Bulwark', text: 'Projects a dome that blocks all damage for 6 s.', cooldown: 32, energy: 30 },
  cloak: { name: 'Cloak', text: 'Enemies lose track of you for 9 s. First hit deals triple damage.', cooldown: 30, energy: 25 },
  meltdown: { name: 'Meltdown', text: 'Vents the core: heavy damage to everything within 60 m.', cooldown: 26, energy: 35 },
  chain: { name: 'Chain lightning', text: 'Arcs between up to eight enemies.', cooldown: 20, energy: 30 },
  daybreak: { name: 'Daybreak', text: 'Every emitter fires at once, tracking up to twelve targets for 4 s.', cooldown: 40, energy: 45 },
};
export const PRESETS: { name: string; main: string; accent: string; finish: Finish; glow: string }[] = [
  { name: 'Copper dusk', main: '#8a4a2a', accent: '#1d2c3a', finish: 'metallic', glow: '#ffc27a' }, { name: 'Emerald brass', main: '#0f4a38', accent: '#b08a42', finish: 'metallic', glow: '#a8ffd0' },
  { name: 'Violet steel', main: '#3c2a63', accent: '#b9c0c8', finish: 'metallic', glow: '#c9a8ff' }, { name: 'Champagne', main: '#c8b48e', accent: '#2a2522', finish: 'metallic', glow: '#fff0c8' },
  { name: 'Harbor', main: '#0e5a5e', accent: '#e9dfc6', finish: 'gloss', glow: '#ffc266' }, { name: 'Tern', main: '#c3cbd1', accent: '#2f6fb5', finish: 'metallic', glow: '#8fe3ff' },
  { name: 'Lantern', main: '#17181a', accent: '#d9a93f', finish: 'gloss', glow: '#ffd76a' }, { name: 'Nocturne', main: '#14171b', accent: '#2c3238', finish: 'matte', glow: '#b48cff' },
  { name: 'Quicksilver', main: '#dfe5e8', accent: '#8a959c', finish: 'chrome', glow: '#e8fbff' }, { name: 'Marsh', main: '#51603f', accent: '#c9b77c', finish: 'matte', glow: '#d7ff7a' },
  { name: 'Clay', main: '#a34e2c', accent: '#efe3cc', finish: 'worn', glow: '#ff9a4d' }, { name: 'Heather', main: '#5b4a86', accent: '#d8cfe8', finish: 'pearl', glow: '#ff9ee0' },
  { name: 'Drydock', main: '#7d868a', accent: '#e2a63a', finish: 'worn', glow: '#ffb347' }, { name: 'Weave', main: '#24282b', accent: '#3fb7a5', finish: 'carbon', glow: '#5fffd8' },
];
