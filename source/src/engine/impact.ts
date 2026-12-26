/** What a collision does to the suit. Detection lives in the player and city; this file only judges it. */
export type Stuff = 'ground' | 'concrete' | 'glass' | 'metal' | 'water' | 'vehicle' | 'body';
export const CRASH = {
  /** Speed into the surface, in m/s, after the material is counted. Below `brush` is a touch; at `fatal` nothing survives. */
  brush: 9, hard: 28, severe: 52, fatal: 85,
  /** How unforgiving each material is. Ground does not give, so it kills from 65 m/s; cars and bodies crumple. */
  bite: { ground: 1.3, concrete: 1, glass: 0.9, metal: 1.05, water: 1, vehicle: 0.5, body: 0.55 } as Record<Stuff, number>,
  /** The Forgiving setting raises every limit by this much. */ forgiving: 1.6,
  /** Seconds out of control after a hard and a severe crash. */ tumble: [0.45, 1.7],
};
export type Level = 0 | 1 | 2 | 3 | 4;
export interface Verdict { level: Level; sev: number; /** Share of full armor lost. */ loss: number; /** Share of sliding speed kept. */ keep: number; tumble: number }
const mix = (a: number, b: number, v: number, lo: number, hi: number) => a + (b - a) * Math.min(1, Math.max(0, (v - lo) / (hi - lo)));
/** `into` is speed along the surface normal, so a graze at full boost is mild and the same speed head-on is not. */
export function judge(into: number, stuff: Stuff, mass = 1, forgiving = false): Verdict {
  const C = CRASH, sev = (into * C.bite[stuff]) / (forgiving ? C.forgiving : 1), tough = 1 / (1 + 0.25 * Math.max(-0.5, mass - 1));
  if (sev >= C.fatal) return { level: 4, sev, loss: 1, keep: 0, tumble: 0 };
  if (sev >= C.severe) return { level: 3, sev, loss: mix(0.42, 0.85, sev, C.severe, C.fatal) * tough, keep: 0.35, tumble: mix(1, C.tumble[1], sev, C.severe, C.fatal) };
  if (sev >= C.hard) return { level: 2, sev, loss: mix(0.08, 0.36, sev, C.hard, C.severe) * tough, keep: 0.6, tumble: C.tumble[0] };
  if (sev >= C.brush) return { level: 1, sev, loss: mix(0.015, 0.07, sev, C.brush, C.hard) * tough, keep: 0.85, tumble: 0 };
  return { level: 0, sev, loss: 0, keep: 1, tumble: 0 };
}
export const SURFACE: Record<Stuff, string> = { ground: 'the ground', concrete: 'a wall', glass: 'a building', metal: 'a steel structure', water: 'the water', vehicle: 'a vehicle', body: 'an enemy' };
