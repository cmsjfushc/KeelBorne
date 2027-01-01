import type { SuitStats } from '../core/save';
/** Field upgrades drafted between waves. They last for one night only. */
export type PerkId = 'hot' | 'quick' | 'plate' | 'core' | 'legs' | 'mend' | 'sip' | 'burst' | 'arc' | 'fists' | 'wake' | 'again';
export interface Perk { id: PerkId; name: string; text: string; kind: 'Guns' | 'Armor' | 'Flight' | 'Close combat'; max: number }
export const PERKS: Perk[] = [
  { id: 'hot', name: 'Hot barrels', text: 'All weapons hit 20% harder.', kind: 'Guns', max: 4 },
  { id: 'quick', name: 'Loose governors', text: 'Weapons fire 15% faster.', kind: 'Guns', max: 3 },
  { id: 'burst', name: 'Cracked shells', text: 'Every seventh hit sets off a small blast.', kind: 'Guns', max: 2 },
  { id: 'arc', name: 'Stray voltage', text: 'One hit in five jumps to the next machine along.', kind: 'Guns', max: 3 },
  { id: 'plate', name: 'Double plating', text: '30% more armor, and a full repair right now.', kind: 'Armor', max: 3 },
  { id: 'mend', name: 'Scavenger', text: 'Each kill repairs 5% of your armor.', kind: 'Armor', max: 2 },
  { id: 'again', name: 'Spare heart', text: 'Get back up once when your hull gives out.', kind: 'Armor', max: 1 },
  { id: 'core', name: 'Wide-open core', text: '25% more energy, and it refills 35% faster.', kind: 'Flight', max: 3 },
  { id: 'legs', name: 'Long legs', text: '12% more speed and 20% more thrust.', kind: 'Flight', max: 3 },
  { id: 'sip', name: 'Siphon', text: 'Each kill gives back 15 energy.', kind: 'Flight', max: 2 },
  { id: 'wake', name: 'Hard wake', text: 'Dashing throws off a shockwave.', kind: 'Close combat', max: 2 },
  { id: 'fists', name: 'Weighted fists', text: 'Melee hits 60% harder and repairs you.', kind: 'Close combat', max: 2 },
];
class Perks {
  got = new Map<PerkId, number>(); offer: Perk[] = []; private hits = 0;
  n(id: PerkId) { return this.got.get(id) ?? 0; }
  clear() { this.got.clear(); this.offer = []; this.hits = 0; }
  /** Three choices, from different corners of the suit where possible. */
  deal() { const pool = PERKS.filter((p) => this.n(p.id) < p.max).sort(() => Math.random() - 0.5), out: Perk[] = []; for (const p of pool) if (out.length < 3 && !out.some((o) => o.kind === p.kind)) out.push(p); for (const p of pool) if (out.length < 3 && !out.includes(p)) out.push(p); return (this.offer = out); }
  take(id: PerkId) { this.got.set(id, this.n(id) + 1); this.offer = []; }
  /** True on the hit that should go off. */
  seventh() { return this.n('burst') > 0 && ++this.hits % (this.n('burst') > 1 ? 4 : 7) === 0; }
  apply(s: SuitStats): SuitStats { const n = (i: PerkId) => this.n(i); if (!this.got.size) return s; return { ...s, damage: s.damage * (1 + 0.2 * n('hot')), rate: s.rate * (1 + 0.15 * n('quick')), armor: Math.round(s.armor * (1 + 0.3 * n('plate'))), energy: Math.round(s.energy * (1 + 0.25 * n('core'))), regen: s.regen * (1 + 0.35 * n('core')), topSpeed: s.topSpeed * (1 + 0.12 * n('legs')), accel: s.accel * (1 + 0.2 * n('legs')) }; }
}
export const perks = new Perks();
