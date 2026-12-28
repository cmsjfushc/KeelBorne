import type * as THREE from 'three';
import type { City } from '../world/city'; import type { Sky } from './sky'; import type { FX } from './fx'; import type { Player } from './player'; import type { CameraRig } from './camera'; import type { Combat } from '../combat/combat'; import type { Arsenal } from '../combat/arsenal'; import type { Foes } from '../combat/foes'; import type { Missions } from '../missions/runner';
import type { wreckage } from './wreckage'; import type { Snow } from '../world/snow';
/** Live references to the running world, shared by gameplay modules. */
export const G = { slow: 1, realDt: 0 } as { scene: THREE.Scene; cam: THREE.PerspectiveCamera; city: City; sky: Sky; fx: FX; player: Player; rig: CameraRig; combat: Combat; arsenal: Arsenal; foes: Foes; missions: Missions; wreck: typeof wreckage; /** Missing on Low. */ snow?: Snow; slow: number; realDt: number };
