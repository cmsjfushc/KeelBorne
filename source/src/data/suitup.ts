import type { FamId, Slot } from './frames';
import type { WSlot } from './weapons';
/** How plates reach the pilot. Each frame has its own. */
export type Entry = 'crane' | 'sweep' | 'feather' | 'drop' | 'unfold' | 'forge' | 'storm' | 'halo';
export interface Style { entry: Entry; color: string; tempo: number; pitch: number; spin: number; swirl: number; weight: number; accent: string; line: string }
export const STYLES: Record<FamId, Style> = {
  fledgling: { entry: 'crane', color: '#ffb060', tempo: 1.05, pitch: 0.86, spin: 2.2, swirl: 0.1, weight: 0.7, accent: 'clank', line: 'Cranes are moving. Keep your elbows in.' },
  kestrel: { entry: 'sweep', color: '#ffd08a', tempo: 1, pitch: 1, spin: 2.6, swirl: 1.1, weight: 0.5, accent: 'su_whir', line: 'Kestrel plates inbound.' },
  heron: { entry: 'feather', color: '#a8ecff', tempo: 0.8, pitch: 1.3, spin: 1.2, swirl: 0.35, weight: 0.25, accent: 'dodge', line: 'Light plates. Blink and you will miss them.' },
  bastion: { entry: 'drop', color: '#ffe08a', tempo: 1.18, pitch: 0.64, spin: 0.6, swirl: 0, weight: 1, accent: 'su_hyd', line: 'Heavy plate overhead. Brace.' },
  nightjar: { entry: 'unfold', color: '#b48cff', tempo: 0.92, pitch: 0.94, spin: 0.5, swirl: 0.2, weight: 0.2, accent: 'su_scan', line: 'Nightjar is unfolding. Quietly, for once.' },
  kiln: { entry: 'forge', color: '#ff7a3c', tempo: 1.08, pitch: 0.76, spin: 1.6, swirl: 0.3, weight: 0.8, accent: 'su_hyd', line: 'Plates are still hot. That is normal.' },
  tempest: { entry: 'storm', color: '#7fd6ff', tempo: 0.92, pitch: 1.12, spin: 3.4, swirl: 2, weight: 0.45, accent: 'zap', line: 'Static is climbing. Do not touch anything.' },
  solstice: { entry: 'halo', color: '#fff0b8', tempo: 1, pitch: 1.06, spin: 1, swirl: 0.5, weight: 0.5, accent: 'ring', line: 'Solstice, assembling in formation.' },
};
export const STAGES = ['Wake', 'Legs', 'Body', 'Arms', 'Helmet', 'Power'] as const;
/** Seconds per stage. A mission run ends with the camera swinging behind the pilot. */
export const TIMES = { deploy: [1.7, 2.8, 2.8, 2.6, 2.0, 1.6], switch: [0.35, 1.35, 1.45, 1.35, 1.25, 1.1] };
export const RETRACT = 2.2, HANDOFF = 1.5;
export const ORDER: (Slot | WSlot)[][] = [[], ['boots', 'shins', 'knees', 'thighs', 'thrusters', 'legs'], ['core', 'waist', 'chest', 'back'], ['shoulders', 'upperArms', 'forearms', 'gauntlets', 'hands', 'handL', 'handR'], ['helmet', 'faceplate', 'eyes'], []];
