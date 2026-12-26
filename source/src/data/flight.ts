import type { FamId } from './frames';
/** How a frame flies, beyond its raw numbers. */
export interface FlightStyle {
  /** How quickly full thrust arrives. 1 is typical. */ spool: number;
  /** How quickly it bites into a turn. Low values carry their momentum wide. */ bite: number;
  /** Flame length and width. */ plume: [number, number];
  /** Light streak width and how long it lingers. */ trail: [number, number];
  /** Engine note. */ pitch: number;
  /** What it sheds at speed. */ wake: 'spark' | 'vapor' | 'ember' | 'arc' | 'none';
}
export const FLIGHT: Record<FamId, FlightStyle> = {
  fledgling: { spool: 0.75, bite: 0.85, plume: [0.9, 1.05], trail: [0.9, 0.7], pitch: 0.92, wake: 'spark' },
  kestrel: { spool: 1, bite: 1, plume: [1, 1], trail: [1, 1], pitch: 1, wake: 'none' },
  heron: { spool: 1.6, bite: 1.5, plume: [1.25, 0.72], trail: [0.65, 1.5], pitch: 1.35, wake: 'vapor' },
  bastion: { spool: 0.55, bite: 0.55, plume: [0.85, 1.6], trail: [1.8, 0.8], pitch: 0.62, wake: 'ember' },
  nightjar: { spool: 1.3, bite: 1.35, plume: [0.75, 0.8], trail: [0.6, 0.6], pitch: 1.15, wake: 'none' },
  kiln: { spool: 0.8, bite: 0.75, plume: [1.1, 1.4], trail: [1.45, 0.9], pitch: 0.76, wake: 'ember' },
  tempest: { spool: 1.25, bite: 1.15, plume: [1.15, 0.95], trail: [1.1, 1.3], pitch: 1.1, wake: 'arc' },
  solstice: { spool: 1.4, bite: 1.4, plume: [1.3, 1], trail: [1.25, 1.6], pitch: 1.2, wake: 'spark' },
};
