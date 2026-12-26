import { clamp, fbm2, smooth } from '../core/math';
export const P = 150, N = 16, HALF = N * P; // cell pitch; the city spans -N..N-1 cells on each axis
export type Zone = 'water' | 'downtown' | 'mid' | 'homes' | 'industry' | 'base' | 'airport' | 'park' | 'port' | 'hills';
export const POI = {
  hq: [-150, 1680], downtown: [-375, -75], port: [975, 1200], bridge: [600, 0], airport: [-1500, 1350], base: [1650, -1350], quarry: [-600, -2950], industry: [1425, 600], platform: [1250, 2700], park: [-1125, -375], halo: [-75, -525], stadium: [-1425, 375], ridge: [900, -2750],
} as const;
export type Poi = keyof typeof POI;
export const POI_NAMES: Record<Poi, string> = { hq: 'Tidewater Works', downtown: 'Meridian Core', port: 'Container port', bridge: 'Sallow Bridge', airport: 'Gannet Field', base: 'Fort Ansel', quarry: 'Quarry crater', industry: 'Ironside mills', platform: 'Offshore platform', park: 'Linden Green', halo: 'Halo Tower', stadium: 'Stadium', ridge: 'Ridge station' };
export const cellOf = (v: number) => Math.floor(v / P);
export function zoneAt(cx: number, cz: number): Zone {
  const x = (cx + 0.5) * P, z = (cz + 0.5) * P;
  if (cz < -13) return 'hills';
  if (cx >= 3 && cx <= 4) return 'water'; // the river
  const coastS = 1500 - Math.abs(Math.sin(cx * 1.3)) * 160, w = -2050 + Math.sin(cz * 0.9) * 180, e = 2150 + Math.sin(cz * 1.1) * 150;
  if (cx >= -13 && cx <= -7 && cz >= 7 && cz <= 10) return 'airport';
  if (cx >= 5 && cx <= 8 && cz >= 7 && cz <= 9) return 'port';
  if (z > coastS || x < w || x > e) return 'water';
  if (cx >= 9 && cx <= 12 && cz <= -7 && cz >= -11) return 'base';
  if (cx >= -9 && cx <= -7 && cz >= -4 && cz <= -2) return 'park';
  if (x > 800 && z > 200) return 'industry';
  const d = Math.hypot(x + 350, z + 80); if (d < 760) return 'downtown'; if (d < 1250 || (x > 750 && x < 1500 && z < 200 && z > -900)) return 'mid'; return 'homes';
}
export const isLand = (cx: number, cz: number) => zoneAt(cx, cz) !== 'water';
/** Hill terrain north of the city. Zero inside the city grid. */
export function terrain(x: number, z: number) {
  const n = smooth(-2080, -2700, z) ; if (n <= 0) return 0;
  let h = (fbm2(x * 0.0016 + 9, z * 0.0016, 5) * 520 + 40) * n; const edge = smooth(2600, 1900, Math.abs(x)); h = h * edge - (1 - edge) * 30;
  const q = Math.hypot(x - POI.quarry[0], z - POI.quarry[1]); h = h * smooth(170, 420, q) + 30 * (1 - smooth(170, 420, q)); if (q > 230 && q < 430) h += 50 * Math.sin(((q - 230) / 200) * Math.PI);
  const r = Math.hypot(x - POI.ridge[0], z - POI.ridge[1]); return h * smooth(70, 190, r) + 210 * (1 - smooth(70, 190, r));
}
export const clampWorld = (v: number) => clamp(v, -4300, 4300);
