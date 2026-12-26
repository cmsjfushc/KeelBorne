import type { Cost } from './frames';
export type Branch = 'flight' | 'weapons' | 'armor';
export interface Tech { id: string; branch: Branch; name: string; text: string; max: number; tier: number; needs?: [string, number]; cost: Cost }
const t = (id: string, branch: Branch, name: string, text: string, tier: number, max: number, alloy: number, data: number, cores = 0, needs?: [string, number]): Tech => ({ id, branch, name, text, tier, max, needs, cost: { alloy, data, cores } });
export const TECHS: Tech[] = [
  t('f_accel', 'flight', 'Impulse injectors', '+12% acceleration per level', 0, 4, 150, 60),
  t('f_hover', 'flight', 'Hover stabilizers', 'Tighter stops, +15% braking per level', 0, 3, 120, 40),
  t('f_speed', 'flight', 'Laminar plating', '+9% top speed per level', 1, 5, 220, 90, 0, ['f_accel', 1]),
  t('f_eff', 'flight', 'Lean burn', '−15% boost energy per level', 1, 3, 200, 90, 0, ['f_hover', 1]),
  t('f_turn', 'flight', 'Gimballed nozzles', '+12% turn rate per level', 2, 4, 260, 120, 0, ['f_speed', 1]),
  t('f_after', 'flight', 'Afterburner', 'Unlocks supersonic overdrive on held boost', 3, 1, 900, 400, 2, ['f_turn', 2]),
  t('w_damage', 'weapons', 'Hot loads', '+8% weapon damage per level', 0, 5, 180, 70),
  t('w_rate', 'weapons', 'Fast cycling', '+7% fire rate per level', 0, 4, 180, 70),
  t('w_energy', 'weapons', 'Focused optics', '+10% energy damage. Opens new emitters', 1, 3, 280, 130, 0, ['w_damage', 1]),
  t('w_target', 'weapons', 'Lock-on suite', '+20% lock range, stronger aim assist', 1, 3, 220, 110, 0, ['w_rate', 1]),
  t('w_missile', 'weapons', 'Deep magazines', '+25% missile capacity per level', 2, 3, 320, 140, 0, ['w_target', 1]),
  t('w_adv', 'weapons', 'Keel weaponry', 'Opens the railcaster, then wing drones', 3, 2, 800, 380, 2, ['w_energy', 2]),
  t('a_plate', 'armor', 'Layered plate', '+10% armor per level', 0, 5, 180, 60),
  t('a_core', 'armor', 'Dense core', '+10% energy capacity per level', 0, 4, 180, 80),
  t('a_resist', 'armor', 'Ablative weave', '−6% damage taken per level', 1, 4, 260, 110, 0, ['a_plate', 1]),
  t('a_repair', 'armor', 'Mender swarm', 'Armor repairs in the field, faster per level', 1, 3, 280, 120, 0, ['a_core', 1]),
  t('a_shield', 'armor', 'Energy shield', 'Regenerating shield, +60 per level', 2, 4, 420, 200, 1, ['a_resist', 1]),
  t('a_last', 'armor', 'Dead-man circuit', 'Survive one lethal hit every 90 s', 3, 1, 1000, 420, 3, ['a_shield', 2]),
];
export const TECH = Object.fromEntries(TECHS.map((x) => [x.id, x]));
export const techCost = (x: Tech, lv: number): Cost => ({ alloy: Math.round(x.cost.alloy * (1 + lv * 0.7)), data: Math.round(x.cost.data * (1 + lv * 0.7)), cores: x.cost.cores + (lv >= 3 ? 1 : 0) });
export type ModuleId = 'capacitor' | 'mender' | 'targeter' | 'tuner' | 'plating' | 'siphon' | 'magnet' | 'loader';
export const MODULES: Record<ModuleId, { name: string; text: string; cost: Cost }> = {
  capacitor: { name: 'Shield capacitor', text: '+80 shield', cost: { alloy: 500, data: 200, cores: 0 } }, mender: { name: 'Field mender', text: 'Armor repairs twice as fast', cost: { alloy: 450, data: 180, cores: 0 } },
  targeter: { name: 'Targeting suite', text: '+25% lock range, +5% damage', cost: { alloy: 400, data: 220, cores: 0 } }, tuner: { name: 'Thruster tuning', text: '+8% speed, +10% acceleration', cost: { alloy: 550, data: 200, cores: 0 } },
  plating: { name: 'Extra plating', text: '+20% armor, +10% mass', cost: { alloy: 600, data: 80, cores: 0 } }, siphon: { name: 'Core siphon', text: 'Kills restore 12 energy', cost: { alloy: 700, data: 300, cores: 1 } },
  magnet: { name: 'Salvage magnet', text: '+30% alloy from wrecks', cost: { alloy: 400, data: 100, cores: 0 } }, loader: { name: 'Auto-loader', text: 'Magazines refill 30% faster', cost: { alloy: 650, data: 260, cores: 1 } },
};
