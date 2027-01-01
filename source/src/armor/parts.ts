import { FAM, type FamId, type Slot, type Fam } from '../data/frames';
import { ball, blade, box, cyl, Kit, onRing, plate, solid, tor, type Ring } from './shapes';
type G = (k: Kit, f: Fam, look: (s: Slot) => Fam) => void;
const scale = (R: Ring[], sx: number, sz = sx): Ring[] => R.map(([y, a, b, c = 0, d = 0]) => [y, a * sx, b * sz, c, d]);
/** Face loft per family. Several have a prow, so no two read alike head-on. */
const FACE: Record<FamId, Ring[]> = {
  fledgling: [[-0.142, 0.042, 0.096, 0, 0.028], [-0.08, 0.072, 0.124, 0, 0.02], [-0.005, 0.089, 0.123, 0, 0.008], [0.055, 0.091, 0.115]],
  kestrel: [[-0.14, 0.036, 0.1, 0, 0.03], [-0.085, 0.066, 0.128, 0, 0.024], [-0.015, 0.088, 0.124, 0, 0.008], [0.055, 0.09, 0.114]],
  heron: [[-0.15, 0.02, 0.112, 0, 0.045], [-0.085, 0.052, 0.142, 0, 0.034], [-0.01, 0.078, 0.128, 0, 0.012], [0.055, 0.08, 0.11]],
  bastion: [[-0.13, 0.086, 0.092, 0, 0.014], [-0.07, 0.1, 0.112, 0, 0.012], [0, 0.106, 0.118, 0, 0.006], [0.05, 0.106, 0.116]],
  nightjar: [[-0.145, 0.03, 0.098, 0, 0.03], [-0.075, 0.07, 0.122, 0, 0.022], [0, 0.088, 0.128, 0, 0.012], [0.055, 0.088, 0.116]],
  kiln: [[-0.14, 0.064, 0.108, 0, 0.026], [-0.08, 0.088, 0.128, 0, 0.018], [0, 0.098, 0.12, 0, 0.006], [0.055, 0.098, 0.114]],
  tempest: [[-0.138, 0.046, 0.094, 0, 0.022], [-0.075, 0.074, 0.12, 0, 0.018], [0, 0.09, 0.124, 0, 0.008], [0.06, 0.09, 0.116]],
  solstice: [[-0.15, 0.03, 0.1, 0, 0.032], [-0.08, 0.066, 0.126, 0, 0.022], [0, 0.088, 0.124, 0, 0.008], [0.06, 0.09, 0.114]],
};
const TORSO: Ring[] = [[0.0, 0.115, 0.082], [0.12, 0.125, 0.088], [0.26, 0.172, 0.118, 0, 0.008], [0.38, 0.2, 0.128, 0, 0.006], [0.47, 0.168, 0.105], [0.53, 0.085, 0.075]];
const torso = (f: Fam, out = 0): Ring[] => TORSO.map(([y, a, b, c = 0, d = 0]) => [y, a * (0.6 + 0.4 * f.wide) * (0.75 + 0.25 * f.bulk) + out, b * (0.7 + 0.3 * f.bulk) + out, c, d]);
const limb = (f: Fam, r: Ring[], out = 0): Ring[] => r.map(([y, a, b, c = 0, d = 0]) => [y, a * f.limb + out, b * f.limb + out, c, d]);
const UPPER: Ring[] = [[-0.265, 0.046, 0.05], [-0.15, 0.056, 0.062, 0.002], [-0.02, 0.054, 0.058]];
const FORE: Ring[] = [[-0.25, 0.034, 0.038], [-0.17, 0.042, 0.047], [-0.08, 0.055, 0.062], [-0.02, 0.056, 0.063], [0.03, 0.046, 0.052]];
const THIGH: Ring[] = [[-0.405, 0.058, 0.066, -0.006, 0.01], [-0.3, 0.07, 0.08, -0.008, 0.018], [-0.16, 0.082, 0.09, -0.008, 0.024], [-0.02, 0.086, 0.096, -0.006, 0.016]];
/** Belly and flanks, measured off the pilot, in the spine's space; and the pelvis, in the hips'. */
const BELLY: Ring[] = [[-0.05, 0.148, 0.099, 0, 0.038], [0.04, 0.139, 0.098, 0, 0.035], [0.13, 0.145, 0.103, 0, 0.029], [0.24, 0.176, 0.114, 0, 0.022]], PELVIS: Ring[] = [[-0.115, 0.1, 0.086, 0, 0.022], [-0.05, 0.142, 0.102, 0, 0.026], [0.02, 0.154, 0.106, 0, 0.03], [0.08, 0.146, 0.1, 0, 0.036]];
const SHIN: Ring[] = [[-0.405, 0.04, 0.047, 0, 0.002], [-0.3, 0.045, 0.055, 0, -0.006], [-0.17, 0.06, 0.073, 0, -0.016], [-0.08, 0.062, 0.073, 0, -0.016], [-0.015, 0.054, 0.062, 0, -0.01]];
/** Hardware on the pilot's flight suit: collar ring, belt, boots, headset and the studs plates lock to. Hidden once armored. */
export function pilot(k: Kit) {
  const H = Math.PI / 2, stud = cyl(0.012, 0.015, 0.014, 12);
  // helmet ring at the collar, chest harness, belt and docking studs for the armor
  k.add('spine', 'steel', tor(0.076, 0.009, 40), [0, 0.507, -0.004], [H + 0.16, 0, 0], [1, 1.06, 1]); k.add('spine', 'accent', tor(0.076, 0.005, 40), [0, 0.522, -0.002], [H + 0.16, 0, 0], [1, 1.06, 1]);
  k.add('hips', 'dark', plate([[0.045, 0.158, 0.116, 0, 0.006], [0.095, 0.150, 0.112, 0, 0.006]], -180, 180, 2.2, 22, 0.006)); k.add('hips', 'steel', box(0.05, 0.036, 0.012), [0, 0.07, 0.124]); k.pair('hips', 'dark', box(0.045, 0.06, 0.028), [0.115, 0.055, 0.085], [0, 0.8, 0]);
  for (const y of [-0.16, -0.3]) k.pair('hip', 'steel', stud, [0.083, y, 0], [0, 0, -H]); k.pair('knee', 'steel', stud, [0.058, -0.16, 0], [0, 0, -H]); k.pair('shoulder', 'steel', stud, [0.05, -0.15, 0], [0, 0, -H]); k.pair('elbow', 'steel', stud, [0.042, -0.09, 0], [0, 0, -H]);
  k.pair('wrist', 'steel', tor(0.034, 0.005), [0, 0.012, 0], [H, 0, 0]); k.pair('ankle', 'dark', box(0.098, 0.026, 0.265, 0.35), [0.008, -0.088, 0.052]); k.pair('ankle', 'accent', box(0.102, 0.007, 0.268, 0.4), [0.008, -0.073, 0.052]); k.pair('knee', 'dark', tor(0.052, 0.006), [0, -0.285, -0.008], [H, 0, 0]); k.pair('knee', 'steel', box(0.018, 0.012, 0.008), [0.02, -0.285, 0.048]);
  // headset
  k.add('head', 'dark', cyl(0.017, 0.017, 0.012, 18), [0.079, -0.004, -0.016], [0, 0, H]); k.add('head', 'accent', cyl(0.009, 0.009, 0.014, 14), [0.081, -0.004, -0.016], [0, 0, H]);
}
const i8 = (f: Fam) => ['fledgling', 'kestrel', 'heron', 'bastion', 'nightjar', 'kiln', 'tempest', 'solstice'].indexOf(f.id);
const facet = (f: Fam) => ({ flat: f.id === 'nightjar' });
const vents = (k: Kit, j: string, n: number, w: number, p: [number, number, number], ry = 0, gap = 0.016) => { for (let i = 0; i < n; i++) k.pair(j, i % 2 ? 'glow' : 'dark', box(w, 0.006, 0.008), [p[0], p[1] - i * gap, p[2]], [0, ry, 0]); };
type P3 = [number, number, number];
/** A rod between two points, with a wider sleeve on its first part. */
const piston = (k: Kit, j: string, a: P3, b: P3, r: number) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), rx = Math.acos(d[1] / L), ry = Math.atan2(d[0], d[2]), at = (t: number): P3 => [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]; k.pair(j, 'steel', cyl(r * 0.6, r * 0.6, L, 10), at(0.5), [0, 0, 0], 1, [rx, ry]); k.pair(j, 'dark', cyl(r, r, L * 0.55, 12), at(0.28), [0, 0, 0], 1, [rx, ry]); k.pair(j, 'accent', cyl(r * 1.18, r * 1.18, L * 0.05, 12), at(0.55), [0, 0, 0], 1, [rx, ry]); };
const hinge = (k: Kit, j: string, r: number, p: P3) => { const z: P3 = [0, 0, -Math.PI / 2]; k.pair(j, 'dark', cyl(r, r, 0.016, 20), p, z); k.pair(j, 'accent', cyl(r * 0.78, r * 0.7, 0.012, 20), [p[0] + 0.011, p[1], p[2]], z); k.pair(j, 'steel', cyl(r * 0.36, r * 0.32, 0.01, 6), [p[0] + 0.019, p[1], p[2]], z); };
/** Second layer over the base plates: overlapping armor, pistons, hinges and cabling. */
export const HARDWARE: Partial<Record<Slot, G>> = {
  chest(k, f) { const T = torso(f, 0.03), c = i8(f); if (!c) return; k.pair('spine', 'accent', plate(T, 88, 118, f.n, f.seg + 4, 0.012, { t0: 0.42, t1: 0.66, skew: 14, ...facet(f) })); for (let i = 0; i < 3; i++) k.pair('spine', 'steel', cyl(0.0045, 0.0045, 0.012, 6), [0.045 + i * 0.03, 0.425 - i * 0.004, 0.128 + f.bulk * 0.016], [Math.PI / 2, 0, 0]); for (let i = 0; i < 4; i++) k.pair('spine', 'dark', box(0.05, 0.006, 0.02), [0.09 * f.bulk ** 0.5, 0.215 - i * 0.013, 0.112 * (0.7 + 0.3 * f.bulk)], [0, 0.55, 0]); piston(k, 'spine', [0.105, 0.05, 0.075], [0.135, 0.235, 0.085], 0.011); },
  waist(k, f) { hinge(k, 'hip', 0.032, [0.09 * f.limb, 0.008, 0.01]); },
  upperArms(k, f) { piston(k, 'shoulder', [0.012, -0.11, -0.066 * f.limb], [0.006, -0.262, -0.058 * f.limb], 0.0095); },
  forearms(k, f) { hinge(k, 'elbow', 0.028, [0.054 * f.limb, 0, 0]); const F = limb(f, FORE, 0.02); k.pair('elbow', 'accent', plate(F, 42, 138, f.n, f.seg, 0.01, { t0: 0.22, t1: 0.82, lo: 0.74, hi: 0.12, vhi: 0.07, ...facet(f) })); k.pair('elbow', 'steel', cyl(0.004, 0.004, 0.13, 8), [-0.045 * f.limb, -0.12, 0.028]); },
  thighs(k, f) { const H = limb(f, THIGH, 0.021); k.pair('hip', 'main', plate(limb(f, THIGH, 0.014), 124, 236, f.n, f.seg, 0.012, { t0: 0.16, t1: 0.86, lo: 0.34, hi: 0.18, vlo: 0.07, vhi: -0.05, ...facet(f) })); k.pair('hip', 'accent', plate(H, 40, 124, f.n, f.seg, 0.011, { t0: 0.34, t1: 0.9, lo: 0.72, hi: 0.1, vhi: 0.05, skew: -18, ...facet(f) })); piston(k, 'hip', [0.02, -0.12, -0.082 * f.limb], [0.008, -0.37, -0.068 * f.limb], 0.011); },
  knees(k, f) { hinge(k, 'knee', 0.038, [0.068 * f.limb, 0, 0]); },
  shins(k, f) { const S = limb(f, SHIN, 0.022); k.pair('knee', 'main', plate(limb(f, SHIN, 0.014), 112, 248, f.n, f.seg, 0.011, { t0: 0.3, t1: 0.95, lo: 0.5, hi: 0.16, vlo: -0.1, vhi: -0.06, ...facet(f) })); k.pair('knee', 'accent', plate(S, -30, 30, f.n, f.seg + 4, 0.011, { t0: 0.26, t1: 0.86, lo: 0.9, hi: 0.1, vhi: 0.07, ...facet(f) })); for (const x of [-0.016, 0.016]) k.pair('knee', 'steel', cyl(0.006, 0.006, 0.14, 10), [x, -0.315, -0.062 * f.limb]); },
  boots(k, f) { const b = f.limb; hinge(k, 'ankle', 0.024, [0.05 * b, 0.004, -0.008]); for (const x of [-0.018, 0.018]) k.pair('ankle', 'steel', cyl(0.0045, 0.0045, 0.07, 8), [x, 0.018, 0.056], [0.55, 0, 0]); for (let i = 0; i < 3; i++) k.pair('ankle', 'dark', box(0.01, 0.009, 0.026), [0.052 * b, -0.078 + i * 0.016, 0.004 - i * 0.005]); },
  shoulders(k, f) { for (const z of [-0.045, 0.045]) k.pair('pauldron', 'steel', cyl(0.007, 0.007, 0.012, 6), [0.03, 0.088 * f.limb ** 0.5, z], [0, 0, -0.35]); },
  back(k, f) { for (let i = 0; i < 5; i++) k.add('spine', i % 2 ? 'accent' : 'steel', box(0.045 - i * 0.003, 0.02, 0.02), [0, 0.1 + i * 0.035, -0.112 * (0.7 + 0.3 * f.bulk) - i * 0.004]); },
};
export const GEN: Record<Slot, G> = {
  helmet(k, f, look) {
    const F = FACE[look('faceplate').id], w = F[3][1], z = F[3][2], c = i8(f), S: Ring[] = [[-0.1, w * 0.92, z * 0.86, 0, -0.008], [0, w * 1.1, z * 1.03, 0, -0.008], [0.07, w * 1.08, z * 1.02, 0, -0.006], [0.125, w * 0.8, z * 0.8, 0, -0.008], [0.152, w * 0.3, z * 0.36, 0, -0.012]];
    k.add('head', 'main', plate(S, 64, 296, f.n, f.seg, 0.014, facet(f))); k.add('head', 'main', plate(S, -63, 63, f.n, f.seg, 0.014, { t0: 0.52, ...facet(f) }));
    const pod = (r: number) => { k.pair('head', 'accent', cyl(r, r * 0.8, 0.02, f.seg > 10 ? 20 : 6), [w * 1.13, -0.01, -0.01], [0, 0, -Math.PI / 2]); k.pair('head', 'dark', cyl(r * 0.55, r * 0.5, 0.012), [w * 1.13 + 0.011, -0.01, -0.01], [0, 0, -Math.PI / 2]); };
    if (c === 0) { pod(0.036); k.add('head', 'accent', box(0.03, 0.02, 0.2), [0, 0.148, -0.01]); k.pair('head', 'dark', cyl(0.012, 0.012, 0.09, 8), [w * 1.02, 0.06, 0.05], [Math.PI / 2, 0, 0]); k.add('head', 'glow', cyl(0.011, 0.011, 0.01, 10), [w * 1.02, 0.06, 0.098], [Math.PI / 2, 0, 0]); }
    if (c === 1) { pod(0.026); k.pair('head', 'accent', blade([[0, 0], [0.05, 0.02], [-0.11, 0.075], [-0.07, 0]], 0.012), [w * 1.12, 0.02, -0.03], [0, Math.PI / 2, 0]); k.add('head', 'accent', plate(S, -9, 9, f.n, 40, 0.02, { t0: 0.56 }), [0, 0.006, 0.006]); }
    if (c === 2) { k.add('head', 'accent', blade([[0.1, 0], [0.06, 0.028], [-0.24, 0.075], [-0.12, -0.01]], 0.013), [0, 0.125, 0], [0, -Math.PI / 2, 0]); pod(0.02); }
    if (c === 3) { k.add('head', 'main', plate(scale(S, 1.12, 1.16), -75, 75, f.n, f.seg, 0.03, { t0: 0.5, t1: 0.66 })); pod(0.042); k.pair('head', 'accent', box(0.03, 0.12, 0.09), [w * 1.12, -0.055, 0.035]); k.add('head', 'dark', box(0.05, 0.02, 0.12), [0, 0.15, -0.03]); }
    if (c === 4) { k.pair('head', 'main', blade([[0.05, -0.012], [0.02, 0.018], [-0.16, 0.03], [-0.07, -0.016]], 0.01), [w * 1.08, 0.03, -0.01], [0, Math.PI / 2 - 0.14, 0]); }
    if (c === 5) { pod(0.03); for (let i = 0; i < 4; i++) k.add('head', i % 2 ? 'dark' : 'accent', box(0.07 - i * 0.008, 0.024, 0.02), [0, 0.142 - i * 0.02, -0.03 - i * 0.03], [-0.5, 0, 0]); k.pair('head', 'dark', cyl(0.013, 0.016, 0.1, 10), [w * 0.85, -0.075, -0.07], [0.6, 0, 0]); }
    if (c === 6) { k.pair('head', 'glow', tor(0.03, 0.0045), [w * 1.14, 0, -0.01], [0, Math.PI / 2, 0]); pod(0.023); k.pair('head', 'accent', blade([[0, 0], [0.012, 0], [-0.03, 0.15], [-0.04, 0.15]], 0.008), [w * 1.08, 0.03, -0.03], [0, Math.PI / 2, 0]); }
    if (c === 7) { for (const [a, h] of [[0, 0.17], [30, 0.13], [-30, 0.13], [58, 0.09], [-58, 0.09]]) k.add('head', a ? 'accent' : 'main', blade([[-0.011, 0], [0.011, 0], [0, h]], 0.01), [Math.sin(a * 0.0175) * 0.07, 0.09 + Math.cos(a * 0.0175) * 0.03, -0.06], [-0.55, 0, -a * 0.0175]); pod(0.022); }
  },
  faceplate(k, f) {
    const R = FACE[f.id], c = i8(f), a = 60; k.add('head', c === 4 || c === 1 ? 'main' : 'accent', plate(R, -a, a, Math.min(f.n, 3), f.seg + 6, 0.012, { t1: 0.62, ...facet(f) }));
    k.add('head', 'dark', plate(R, -a + 2, a - 2, Math.min(f.n, 3), f.seg + 6, 0.012, { t0: 0.6 }), [0, 0, -0.007]);
    if (c === 0) { k.add('head', 'main', plate(R, -11, 11, 2, 40, 0.012, { t0: 0.02, t1: 0.56, lo: 0.5, vhi: 0.05 }), [0, 0, 0.005]); k.pair('head', 'dark', plate(R, 26, 52, 2.4, 40, 0.009, { t0: 0.12, t1: 0.3, skew: -12, lo: 0.3 }), [0.001, 0, 0.001]); }
    if (c === 1) k.pair('head', 'accent', plate(R, 24, 56, 2.3, 30, 0.014, { t0: 0.1, t1: 0.52, skew: -14 }), [0.002, 0, 0.004]);
    if (c === 2) k.add('head', 'main', plate(R, -8, 8, 1.8, 40, 0.014, { t1: 0.56 }), [0, 0, 0.006]);
    if (c === 3) for (let i = 0; i < 4; i++) k.add('head', 'dark', box(0.11, 0.007, 0.012), [0, -0.045 - i * 0.018, 0.125]);
    if (c === 5) for (let i = 0; i < 3; i++) k.pair('head', 'glow', box(0.03, 0.005, 0.008), [0.045, -0.06 - i * 0.019, 0.122], [0, 0.5, 0.3]);
    if (c === 6) k.pair('head', 'glow', plate(R, 38, 42, 2.4, 60, 0.008, { t0: 0.05, t1: 0.55 }), [0.002, 0, 0.002]);
    if (c === 7) { k.add('head', 'main', plate(R, -14, 14, 2, 40, 0.012, { t1: 0.6 }), [0, 0, 0.005]); k.pair('head', 'main', plate(R, 36, 58, 2, 40, 0.012, { t0: 0.15, t1: 0.6, skew: -16 }), [0.002, 0, 0.003]); }
  },
  eyes(k, f, look) {
    const R = FACE[look('faceplate').id], n = Math.min(look('faceplate').n, 3), c = i8(f), v = (a: number, b: number, t0: number, t1: number, skew = 0) => k.add('head', 'glow', plate(R, a, b, n, 40, 0.006, { t0, t1, skew, rows: 3 }), [0, 0, 0.003]), m = (a: number, b: number, t0: number, t1: number, s = 0) => { v(a, b, t0, t1, s); v(-b, -a, t0, t1, -s); };
    if (c === 0) v(-34, 34, 0.7, 0.86); if (c === 1) { m(3, 50, 0.74, 0.83, 6); m(34, 52, 0.83, 0.9); } if (c === 2) m(10, 54, 0.72, 0.77);
    if (c === 3) v(-46, 46, 0.74, 0.8); if (c === 4) { m(8, 24, 0.7, 0.76, 8); m(28, 42, 0.76, 0.82, 8); m(46, 56, 0.82, 0.88, 8); } if (c === 5) { v(-7, 7, 0.68, 0.9); m(16, 48, 0.76, 0.82); }
    if (c === 6) { v(-50, 50, 0.72, 0.76); v(-50, 50, 0.82, 0.86); } if (c === 7) { v(-54, 54, 0.75, 0.82); v(-3, 3, 0.62, 0.95); }
  },
  chest(k, f) {
    const T = torso(f, 0.022), c = i8(f), n = Math.min(f.n, 3.2), s = f.seg + 4, o = facet(f), th = 0.018;
    const hi = c === 3 ? 0.9 : 0.87, T2 = torso(f, 0.013); k.pair('spine', 'main', plate(T, 9, 90, n, s + 4, th, { t0: 0.5, t1: hi, lo: 0.22, keep: -1, vlo: -0.09, skew: c === 4 ? 12 : -6, ...o }));
    k.pair('spine', c === 5 ? 'dark' : 'accent', plate(T2, 11, 84, n, s + 2, th * 0.85, { t0: 0.36, t1: 0.56, lo: 0.3, keep: -1, vlo: -0.11, vhi: -0.05, ...o })); k.pair('spine', 'main', plate(torso(f, 0.006), 12, 74, n, s, th * 0.85, { t0: 0.24, t1: 0.42, lo: 0.34, keep: -1, vlo: -0.1, vhi: -0.06, ...o }));
    k.pair('spine', 'main', plate(T2, 92, 140, n, s, th, { t0: 0.34, t1: 0.82, lo: 0.36, hi: 0.2, vlo: -0.05, ...o })); k.pair('spine', 'dark', box(0.055, 0.012, 0.014), [0.105 * f.bulk ** 0.5, 0.452, 0.088 * f.bulk ** 0.5], [0.5, 0.35, -0.16]);
    if (c === 0) { k.pair('spine', 'dark', cyl(0.009, 0.009, 0.2, 10), [0.155, 0.3, 0.128], [0.12, 0, -0.3]); k.pair('spine', 'accent', box(0.022, 0.03, 0.022), [0.184, 0.395, 0.116], [0.1, 0, -0.3]); }
    k.add('spine', 'main', plate(T, 134, 226, n, s, th, { t0: 0.3, t1: 0.86, lo: 0.36, vlo: -0.1, ...o }));
    const col: Ring[] = [[0.44, 0.12, 0.1], [0.52, 0.088 * (0.8 + f.bulk * 0.2), 0.084], [0.56, 0.082, 0.078]]; k.add('spine', 'accent', plate(col, 28, 332, 2, 14, 0.012));
    if (c === 3) { k.pair('spine', 'accent', box(0.13, 0.1, 0.05), [0.105, 0.4, 0.165], [0.1, 0.25, 0]); k.pair('spine', 'dark', cyl(0.01, 0.01, 0.02, 6), [0.15, 0.425, 0.19], [Math.PI / 2, 0, 0]); k.add('spine', 'main', plate([[0.46, 0.17, 0.14], [0.6, 0.15, 0.13]], 60, 300, 4, 12, 0.03)); }
    if (c === 2) k.pair('spine', 'accent', blade([[0, 0], [0.09, 0.1], [0.07, 0.115], [-0.02, 0.03]], 0.014), [0.05, 0.27, 0.13], [0, 0.45, 0]);
    if (c === 5) { vents(k, 'spine', 7, 0.075, [0.115, 0.445, 0.142], 0.45); k.pair('spine', 'accent', plate(T, 40, 50, n, 40, 0.03, { t0: 0.5, t1: 0.88 }), [0.004, 0, 0.004]); }
    if (c === 6) for (let i = 0; i < 3; i++) k.pair('spine', i === 1 ? 'glow' : 'accent', plate(T, 26 + i * 16, 31 + i * 16, n, 60, 0.02, { t0: 0.5, t1: 0.9, skew: -18 }), [0.003, 0, 0.004]);
    if (c === 7) { k.pair('spine', 'accent', plate(T, 40, 88, n, s, 0.02, { t0: 0.68, t1: 0.92, skew: -20 }), [0.006, 0.004, 0.007]); k.pair('spine', 'glow', plate(T, 38, 41, n, 90, 0.012, { t0: 0.54, t1: 0.7 }), [0.002, 0, 0.004]); }
    if (c === 4) k.pair('spine', 'accent', blade([[0, 0], [0.06, 0.05], [0.05, 0.09], [0.005, 0.03]], 0.012), [0.06, 0.38, 0.145], [0, 0.35, 0]);
  },
  core(k, f, look) {
    const T = torso(look('chest'), 0.02), z = onRing(T, 0.66, 0, 2)[2] + 0.006, y = 0.335, c = i8(f), g = (kind: 'glow' | 'accent' | 'dark', s: ReturnType<typeof box>, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0]) => k.add('spine', kind, s, [p[0], y + p[1], z + p[2]], [r[0] - 0.06, r[1], r[2]]);
    g('dark', blade([[-0.03, 0.09], [0.03, 0.09], [0.022, -0.12], [0, -0.15], [-0.022, -0.12]], 0.03));
    if (c === 0) { g('glow', box(0.018, 0.12, 0.012), [0, 0, 0.014]); for (const s of [0.05, -0.05]) g('accent', box(0.05, 0.012, 0.022), [0, s, 0.012]); }
    if (c === 1) g('glow', blade([[-0.011, 0.075], [0.011, 0.075], [0.006, -0.1], [0, -0.125], [-0.006, -0.1]], 0.016), [0, 0, 0.013]);
    if (c === 2) for (let i = 0; i < 4; i++) g('glow', blade([[-0.02, 0.012], [0, 0], [0.02, 0.012], [0, -0.012]], 0.012), [0, 0.06 - i * 0.042, 0.013]);
    if (c === 3) { for (const x of [-0.013, 0.013]) g('glow', box(0.013, 0.15, 0.012), [x, -0.01, 0.014]); g('accent', box(0.075, 0.03, 0.03), [0, 0.09, 0.008]); g('accent', box(0.07, 0.03, 0.03), [0, -0.11, 0.008]); }
    if (c === 4) { g('glow', box(0.005, 0.18, 0.01), [0, -0.015, 0.014]); g('glow', box(0.034, 0.004, 0.01), [0, 0.03, 0.014]); }
    if (c === 5) for (let i = 0; i < 6; i++) g('glow', box(0.04 - i * 0.004, 0.012, 0.012), [0, 0.07 - i * 0.031, 0.014]);
    if (c === 6) { g('glow', blade([[-0.02, 0.08], [0.012, 0.08], [0.002, 0.005], [0.02, 0.005], [-0.012, -0.11], [-0.002, -0.02], [-0.02, -0.02]], 0.012), [0, 0, 0.014]); }
    if (c === 7) { g('glow', blade([[0, 0.1], [0.008, 0.018], [0.045, 0], [0.008, -0.018], [0, -0.14], [-0.008, -0.018], [-0.045, 0], [-0.008, 0.018]], 0.014), [0, 0, 0.015]); g('accent', blade([[-0.045, 0.02], [0, 0.05], [0.045, 0.02], [0, 0.035]], 0.02), [0, 0.045, 0.012]); }
  },
  shoulders(k, f) {
    const c = i8(f), b = f.limb, S: Ring[] = [[-0.085, 0.088 * b, 0.092 * b, 0.012], [-0.02, 0.098 * b, 0.102 * b, 0.01], [0.05, 0.08 * b, 0.086 * b, 0.004], [0.086, 0.03 * b, 0.035 * b]];
    k.pair('pauldron', 'main', plate(S, -44, 224, f.n, f.seg + 6, 0.016, { t0: 0.24, lo: 0.12, vlo: -0.16, ...facet(f) })); k.pair('pauldron', 'accent', plate(scale(S, 0.94), -36, 216, f.n, f.seg + 4, 0.013, { t0: 0, t1: 0.36, lo: 0.24, vlo: -0.14, ...facet(f) }));
    if (c === 0) k.pair('pauldron', 'dark', plate(scale(S, 1.05), 62, 118, f.n, 30, 0.01, { t0: 0.34, t1: 0.94, hi: 0.4 }));
    if (c === 1) { k.pair('pauldron', 'accent', plate(scale(S, 1.1), -10, 190, f.n, f.seg, 0.014, { t0: 0.02, t1: 0.3 })); k.pair('pauldron', 'accent', blade([[0, 0], [0.03, 0.005], [-0.12, 0.05], [-0.09, 0]], 0.014), [0.075, 0.05, -0.02], [0, Math.PI / 2, 0]); }
    if (c === 2) k.pair('pauldron', 'accent', blade([[0.05, -0.01], [0.03, 0.02], [-0.2, 0.05], [-0.06, -0.02]], 0.012), [0.095, 0.02, 0], [0, Math.PI / 2, 0.2]);
    if (c === 3) { k.pair('pauldron', 'main', plate(scale(S, 1.18), -45, 225, 5, 12, 0.03, { t0: 0.3, t1: 0.9 }), [0.012, 0.025, 0]); k.pair('pauldron', 'accent', box(0.05, 0.1, 0.17), [0.15, 0.02, 0], [0, 0, 0.15]); k.pair('pauldron', 'dark', cyl(0.012, 0.012, 0.02, 6), [0.178, 0.03, 0.05], [0, 0, 1.4]); k.pair('pauldron', 'dark', cyl(0.012, 0.012, 0.02, 6), [0.178, 0.03, -0.05], [0, 0, 1.4]); }
    if (c === 4) k.pair('pauldron', 'accent', blade([[-0.07, 0], [0.07, 0], [0.02, 0.09], [-0.09, 0.05]], 0.012), [0.085, 0.01, 0], [0, Math.PI / 2, 0.45]);
    if (c === 5) { for (let i = 0; i < 4; i++) k.pair('pauldron', i % 2 ? 'dark' : 'accent', box(0.03, 0.045, 0.13), [0.03 + i * 0.026, 0.09 - i * 0.014, 0], [0, 0, -0.35 - i * 0.14]); vents(k, 'pauldron', 3, 0.05, [0.085, -0.02, 0.09], 0.6); }
    if (c === 6) { k.pair('pauldron', 'glow', tor(0.062, 0.005), [0.096, 0, 0], [0, Math.PI / 2, 0]); k.pair('pauldron', 'accent', tor(0.078, 0.009), [0.088, 0, 0], [0, Math.PI / 2, 0]); k.pair('pauldron', 'accent', cyl(0.02, 0.028, 0.025), [0.1, 0, 0], [0, 0, -Math.PI / 2]); }
    if (c === 7) for (let i = 0; i < 3; i++) k.pair('pauldron', i === 1 ? 'main' : 'accent', plate(scale(S, 1.08 + i * 0.09), -20 + i * 14, 200 - i * 14, 2.1, 22, 0.012, { t0: 0.16 + i * 0.12, t1: 0.42 + i * 0.14 }), [i * 0.008, i * 0.014, 0]);
  },
  upperArms(k, f) {
    const c = i8(f), U = limb(f, UPPER, 0.01); k.pair('shoulder', 'main', plate(U, -40, 220, f.n, f.seg + 2, 0.012, { t0: 0.04, t1: 0.9, lo: 0.1, vlo: 0.08, ...facet(f) }));
    if (c === 0) k.pair('shoulder', 'dark', cyl(0.011, 0.011, 0.2, 8), [-0.045, -0.15, 0.03]); if (c === 1 || c === 7) k.pair('shoulder', 'accent', plate(U, 50, 130, 2.4, 20, 0.012, { t0: 0.2, t1: 0.7 }), [0.006, 0, 0]);
    if (c === 3) k.pair('shoulder', 'accent', box(0.03, 0.11, 0.08), [0.085, -0.15, 0]); if (c === 5) vents(k, 'shoulder', 4, 0.03, [0.045, -0.11, 0.06], 0.6); if (c === 6) for (const y of [-0.1, -0.16, -0.22]) k.pair('shoulder', y === -0.16 ? 'glow' : 'accent', tor(0.062, 0.005), [0, y, 0], [Math.PI / 2, 0, 0]);
    if (c === 2 || c === 4) k.pair('shoulder', 'accent', blade([[0, 0], [0.02, 0], [-0.03, 0.12], [-0.04, 0.12]], 0.01), [0.062 * f.limb, -0.22, 0], [0, Math.PI / 2, 0]);
  },
  forearms(k, f) {
    const c = i8(f), F = limb(f, FORE, 0.012); k.pair('elbow', 'main', plate(F, -24, 204, f.n, f.seg + 4, 0.014, { t0: 0.1, t1: 1, hi: 0.34, vlo: 0.05, vhi: 0.02, ...facet(f) })); k.pair('elbow', c === 0 ? 'dark' : 'accent', plate(limb(f, FORE, 0.007), 196, 344, f.n, f.seg, 0.011, { t0: 0.12, t1: 0.84, hi: 0.2, vhi: -0.08, ...facet(f) }));
    if (c === 0) { k.pair('elbow', 'dark', cyl(0.007, 0.007, 0.16, 8), [0.05, -0.11, -0.055]); }
    if (c === 1) k.pair('elbow', 'main', blade([[0, -0.09], [0.022, 0.02], [0, 0.1], [-0.02, 0.02]], 0.016), [0.074, -0.06, -0.006], [0, Math.PI / 2, -0.06]);
    if (c === 2) k.pair('elbow', 'accent', blade([[0.01, -0.16], [0.02, -0.02], [-0.06, 0.13], [-0.03, -0.02]], 0.01), [0.064, -0.05, -0.01], [0, Math.PI / 2, 0]);
    if (c === 3) { k.pair('elbow', 'main', box(0.05, 0.19, 0.13), [0.082, -0.1, 0]); k.pair('elbow', 'accent', box(0.02, 0.05, 0.09), [0.11, -0.06, 0]); } if (c === 4) k.pair('elbow', 'main', blade([[0, -0.14], [0.03, 0], [-0.05, 0.1], [-0.02, 0]], 0.014), [0.06, -0.05, -0.02], [0, Math.PI / 2 + 0.3, 0]);
    if (c === 5) for (let i = 0; i < 5; i++) k.pair('elbow', i % 2 ? 'glow' : 'dark', box(0.022, 0.01, 0.075), [0.072, -0.03 - i * 0.026, 0]); if (c === 6) for (let i = 0; i < 3; i++) k.pair('elbow', i === 1 ? 'glow' : 'accent', tor(0.064, 0.006), [0, -0.05 - i * 0.045, 0], [Math.PI / 2, 0, 0]);
    if (c === 7) { k.pair('elbow', 'accent', plate(scale(F, 1.14), 30, 150, 2.1, 22, 0.012, { t0: 0.42, t1: 1 })); k.pair('elbow', 'glow', box(0.005, 0.12, 0.006), [0.082, -0.12, 0]); }
  },
  gauntlets(k, f) {
    const c = i8(f), b = f.limb, C: Ring[] = [[-0.245, 0.044 * b, 0.05 * b], [-0.205, 0.052 * b, 0.06 * b], [-0.165, 0.055 * b, 0.064 * b]];
    k.pair('elbow', 'accent', plate(C, -178, 178, f.n, f.seg, 0.012, { rows: 3, ...facet(f) })); if (c === 1 || c === 6) k.pair('elbow', 'glow', tor(0.05 * b, 0.004), [0, -0.25, 0], [Math.PI / 2, 0, 0], [1, 1.14, 1]); if (c === 3) k.pair('elbow', 'main', box(0.13, 0.05, 0.14), [0.004, -0.205, 0]);
    if (c === 5) k.pair('elbow', 'dark', box(0.03, 0.05, 0.05), [0.06, -0.2, 0]); if (c === 2 || c === 7) k.pair('elbow', 'main', blade([[-0.03, 0], [0.03, 0], [0.012, 0.09], [-0.014, 0.075]], 0.01), [0.056, -0.22, 0], [0, Math.PI / 2, 0]); if (c === 4) k.pair('elbow', 'main', blade([[-0.04, 0], [0.04, 0], [0, 0.07]], 0.012), [0.052, -0.225, 0], [0, Math.PI / 2, 0]);
  },
  hands(k, f) {
    const c = i8(f), b = 0.6 + 0.4 * f.limb, m = c === 0 || c === 5 ? 'dark' : 'main'; k.pair('wrist', m, box(0.034 * b, 0.085, 0.078 * b, 0.35), [0, -0.05, 0]); k.pair('wrist', 'accent', box(0.012, 0.06, 0.06 * b, 0.3), [0.02 * b, -0.045, 0]);
    k.pair('wrist', 'glow', cyl(0.019, 0.019, 0.008, c === 4 || c === 0 ? 6 : 16), [-0.02 * b, -0.05, 0], [0, 0, Math.PI / 2]); k.pair('wrist', 'dark', tor(0.023, 0.005), [-0.018 * b, -0.05, 0], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 4; i++) { const z = (i - 1.5) * 0.02 * b, l = [0.03, 0.036, 0.034, 0.027][i]; k.pair('wrist', m, box(0.018 * b, l, 0.017 * b, 0.4), [0, -0.108, z]); k.pair('wrist', 'dark', box(0.015 * b, l, 0.015 * b, 0.4), [-0.007, -0.108 - l * 0.92, z], [0, 0, -0.3]); if (c === 3) k.pair('wrist', 'accent', box(0.02, 0.018, 0.02), [0.014, -0.094, z]); if (c === 4) k.pair('wrist', 'accent', blade([[-0.006, 0], [0.006, 0], [0, -0.035]], 0.008), [-0.012, -0.15, z]); }
    k.pair('wrist', m, box(0.018, 0.045, 0.02, 0.4), [-0.012, -0.055, 0.05 * b], [0.5, 0, -0.3]);
  },
  waist(k, f) {
    const c = i8(f), n = Math.min(f.n, 2.8), w = 0.93 + 0.07 * f.bulk, A = scale(BELLY, w).map(([y, a, b, x, z]) => [y, a + 0.006, b + 0.006, x, z] as Ring), H = scale(PELVIS, w).map(([y, a, b, x, z]) => [y, a + 0.008, b + 0.008, x, z] as Ring), o = facet(f), sg = f.seg + 4;
    for (let i = 0; i < 4; i++) { const t = 0.05 + i * 0.205; k.pair('spine', i % 2 ? 'accent' : 'main', plate(A, 4, 46 + i * 5, n, sg, 0.011, { t0: t, t1: t + 0.235, lo: 0.16, keep: -1, vlo: -0.06, vhi: -0.045, ...o }), [0, 0, 0.002 * i]); k.pair('spine', i % 2 ? 'dark' : 'main', plate(A, 54 + i * 4, 118, n, sg, 0.01, { t0: t, t1: t + 0.215, hi: 0.06, vlo: -0.04, vhi: -0.04, ...o })); }
    k.add('spine', 'dark', plate(A, -5, 5, n, 60, 0.008, { t0: 0.02, t1: 0.95 }), [0, 0, -0.002]); for (let i = 0; i < 3; i++) k.add('spine', i % 2 ? 'accent' : 'main', plate(A, 126, 234, n, sg, 0.011, { t0: 0.04 + i * 0.26, t1: 0.33 + i * 0.26, lo: 0.16, vlo: -0.07, vhi: -0.05, ...o }));
    k.add('hips', 'accent', plate(H, -180, 180, n, sg, 0.012, { t0: 0.8, t1: 1, rows: 2 })); k.pair('hips', 'main', plate(H, 14, 78, n, sg, 0.013, { t0: 0.32, t1: 0.82, lo: 0.62, keep: 1, vlo: -0.1, ...o })); k.pair('hips', 'main', plate(H, 98, 176, n, sg, 0.013, { t0: 0.2, t1: 0.82, lo: 0.3, vlo: -0.06, ...o })); k.add('hips', 'dark', box(0.05, 0.034, 0.018), [0, 0.066, 0.142 * w], [0.05, 0, 0]);
    k.add('hips', 'main', blade([[-0.042, 0.05], [0.042, 0.05], [0.032, -0.03], [0, -0.095], [-0.032, -0.03]], 0.018), [0, 0.0, 0.136 * w], [0.12, 0, 0]);
    k.pair('hips', 'main', blade([[-0.055, 0.04], [0.055, 0.04], [0.05, -0.05 * f.bulk], [0, -0.1 * f.bulk], [-0.05, -0.05 * f.bulk]], 0.018), [0.168 * f.bulk ** 0.6, -0.012, 0.03], [0, Math.PI / 2, 0.14]);
    if (c === 3) k.pair('hips', 'main', box(0.1, 0.13, 0.03), [0.085, -0.075, 0.12], [-0.15, 0.2, 0]); if (c === 2 || c === 7) k.pair('hips', 'accent', blade([[0, 0], [0.03, 0], [-0.04, -0.2], [-0.05, -0.14]], 0.01), [0.12, 0, -0.08], [0, Math.PI / 2 - 0.5, 0]);
    if (c === 5) k.pair('hips', 'dark', cyl(0.026, 0.026, 0.09, 14), [0.13, 0.005, -0.07], [Math.PI / 2, 0, 0]); if (c === 0) k.pair('hips', 'dark', box(0.05, 0.06, 0.035), [0.09, -0.01, 0.105], [0, 0.4, 0]);
  },
  thighs(k, f) {
    const c = i8(f), T = limb(f, THIGH, 0.012), o = facet(f); k.pair('hip', 'main', plate(T, -50, 62, f.n, f.seg + 4, 0.016, { t0: 0.12, t1: 0.93, lo: 0.24, hi: 0.1, vlo: 0.06, vhi: 0.04, ...o })); k.pair('hip', 'main', plate(limb(f, THIGH, 0.007), 56, 134, f.n, f.seg, 0.013, { t0: 0.1, t1: 0.9, lo: 0.1, vlo: -0.05, ...o })); k.pair('hip', c === 0 ? 'dark' : 'accent', plate(limb(f, THIGH, 0.007), 226, 304, f.n, f.seg, 0.012, { t0: 0.1, t1: 0.66, vhi: -0.06, ...o }));
    if (c === 1) k.pair('hip', 'accent', plate(T, 40, 74, 2.3, 30, 0.012, { t0: 0.25, t1: 0.86, skew: -20 }), [0.005, 0, 0.004]); if (c === 3) k.pair('hip', 'accent', box(0.03, 0.22, 0.13), [0.12, -0.18, 0]); if (c === 5) vents(k, 'hip', 6, 0.035, [0.07, -0.12, 0.088], 0.6, 0.02);
    if (c === 6) k.pair('hip', 'glow', plate(T, 42, 46, 2.5, 60, 0.01, { t0: 0.15, t1: 0.8, skew: 24 }), [0.004, 0, 0.003]); if (c === 0) k.pair('hip', 'dark', cyl(0.013, 0.013, 0.26, 8), [0.09, -0.2, 0.02]); if (c === 7) k.pair('hip', 'accent', plate(scale(T, 1.1), 20, 110, 2.1, 22, 0.012, { t0: 0.52, t1: 0.95, skew: -14 }));
    if (c === 2 || c === 4) k.pair('hip', 'accent', blade([[0, -0.15], [0.025, 0], [-0.03, 0.14], [-0.03, 0]], 0.01), [0.088 * f.limb + 0.01, -0.2, 0], [0, Math.PI / 2, 0]);
  },
  knees(k, f) {
    const c = i8(f), b = f.limb, K: Ring[] = [[-0.065, 0.045 * b, 0.07 * b, 0, 0.012], [0, 0.062 * b, 0.086 * b, 0, 0.01], [0.065, 0.05 * b, 0.07 * b, 0, 0.012]]; k.pair('knee', 'accent', plate(K, -74, 74, f.n, f.seg + 6, 0.018, { lo: 0.45, hi: 0.35, vlo: -0.1, vhi: 0.16, ...facet(f) })); k.pair('knee', 'dark', solid([[-0.05, 0.05 * b, 0.058 * b, 0, -0.004], [0.06, 0.052 * b, 0.062 * b, -0.004, 0]], 2.2, 14));
    if (c === 1 || c === 7) k.pair('knee', 'main', blade([[-0.02, 0], [0, 0.075], [0.02, 0], [0, -0.06]], 0.018), [0, 0.01, 0.1 * b]); if (c === 2 || c === 4) k.pair('knee', 'main', blade([[-0.022, 0], [0.022, 0], [0, 0.13]], 0.014), [0, 0.02, 0.09 * b], [-0.12, 0, 0]);
    if (c === 3) { k.pair('knee', 'main', box(0.12, 0.09, 0.04), [0, 0, 0.115]); k.pair('knee', 'dark', cyl(0.016, 0.016, 0.02, 6), [0, 0, 0.14], [Math.PI / 2, 0, 0]); } if (c === 6) k.pair('knee', 'glow', tor(0.022, 0.005), [0, 0, 0.1], [0, 0, 0]); if (c === 5) k.pair('knee', 'dark', box(0.07, 0.015, 0.03), [0, 0, 0.1]); if (c === 0) k.pair('knee', 'dark', cyl(0.03, 0.03, 0.13, 12), [0, 0, 0], [0, 0, Math.PI / 2]);
  },
  shins(k, f) {
    const c = i8(f), S = limb(f, SHIN, 0.012), o = facet(f); k.pair('knee', 'main', plate(S, -74, 74, f.n, f.seg + 4, 0.016, { t0: 0.02, t1: 0.9, hi: 0.2, vlo: 0.05, vhi: 0.05, ...o })); k.pair('knee', c === 0 ? 'dark' : 'accent', plate(limb(f, SHIN, 0.006), 70, 290, f.n, f.seg + 2, 0.013, { t0: 0.02, t1: 0.94, vlo: 0.05, ...o }));
    if (c === 1) k.pair('knee', 'accent', blade([[0, -0.12], [0.02, 0.05], [-0.06, 0.09], [-0.03, 0]], 0.012), [0.072, -0.14, -0.03], [0, Math.PI / 2, 0]); if (c === 2) k.pair('knee', 'accent', blade([[0, -0.15], [0.02, 0.02], [-0.13, 0.12], [-0.03, 0]], 0.01), [0.062, -0.14, -0.05], [0, Math.PI / 2, 0]);
    if (c === 3) { k.pair('knee', 'main', plate(scale(S, 1.2), -80, 80, 5, 12, 0.03, { t0: 0, t1: 0.5 })); k.pair('knee', 'accent', box(0.035, 0.18, 0.1), [0.1, -0.2, -0.01]); } if (c === 5) for (let i = 0; i < 5; i++) k.pair('knee', i % 2 ? 'glow' : 'dark', box(0.05, 0.009, 0.02), [0, -0.1 - i * 0.03, -0.092]);
    if (c === 6) for (const y of [-0.12, -0.2, -0.28]) k.pair('knee', y === -0.2 ? 'glow' : 'accent', tor(0.082, 0.006), [0, y, -0.008], [Math.PI / 2, 0, 0], [0.9, 1, 1]); if (c === 7) k.pair('knee', 'accent', plate(scale(S, 1.14), 70, 170, 2.1, 22, 0.012, { t0: 0.3, t1: 0.86, skew: 20 })); if (c === 4) k.pair('knee', 'accent', blade([[0, -0.16], [0.02, 0], [-0.07, 0.12], [-0.03, 0]], 0.012), [0.055, -0.14, -0.05], [0, Math.PI / 2 + 0.3, 0]);
    if (c === 0) k.pair('knee', 'dark', cyl(0.012, 0.012, 0.28, 8), [0.07, -0.18, 0]);
  },
  boots(k, f) {
    const c = i8(f), b = 0.55 + 0.45 * f.limb, toe = c === 2 || c === 4 ? 0.2 : c === 3 ? 0.165 : 0.18; const prof: [number, number][] = [[-0.085, -0.1], [toe, -0.1], [toe * 0.97, -0.072], [0.085, -0.03], [0.05, 0.035], [-0.06, 0.035], [-0.09, -0.04]];
    void prof; const L = (toe + 0.09) / 2, m = (toe - 0.09) / 2, B: Ring[] = [[-0.1, 0.05 * b, L, 0, m], [-0.07, 0.05 * b, L * 0.97, 0, m * 0.96], [-0.035, 0.049 * b, L * 0.86, 0, m * 0.72], [0.01, 0.049 * b, L * 0.64, 0, 0.018], [0.05, 0.05 * b, L * 0.5, 0, -0.008]], out = (q: number) => B.map(([y, a, e, x, z]) => [y, a + q, e + q, x, z] as Ring); k.pair('ankle', 'main', solid(B, 2.6, 16, 10)); k.pair('ankle', 'dark', solid([[-0.112, 0.053 * b, L + 0.004, 0, m], [-0.094, 0.054 * b, L + 0.006, 0, m]], 2.6, 16, 2)); k.pair('ankle', 'accent', plate(out(0.006), -70, 70, 2.6, 16, 0.01, { t0: 0.05, t1: 0.5, hi: 0.3, vhi: 0.1 })); k.pair('ankle', 'main', plate(out(0.008), 116, 244, 2.6, 14, 0.011, { t0: 0.12, t1: 0.96, hi: 0.3, vhi: 0.06 }));
    if (c === 3) { k.pair('ankle', 'main', box(0.15, 0.07, 0.17), [0, -0.055, 0.05]); k.pair('ankle', 'accent', box(0.13, 0.03, 0.04), [0, -0.08, 0.155]); } if (c === 1 || c === 7 || c === 2) k.pair('ankle', 'accent', blade([[0, 0], [0.05, -0.01], [-0.08, 0.075], [-0.05, 0]], 0.01), [0.05 * b, 0, -0.01], [0, Math.PI / 2, 0]);
    if (c === 5) vents(k, 'ankle', 3, 0.03, [0.045, -0.01, -0.06], Math.PI / 2); if (c === 6) k.pair('ankle', 'glow', box(0.096 * b, 0.005, 0.14), [0, -0.082, 0.02]); if (c === 0) k.pair('ankle', 'dark', box(0.11, 0.025, 0.03), [0, -0.02, 0.06], [0.5, 0, 0]);
  },
  back(k, f, look) {
    const z = -onRing(torso(look('chest'), 0.02), 0.62, 0, 2)[2], c = i8(f), P = (kind: 'main' | 'accent' | 'dark' | 'glow', g: ReturnType<typeof box>, p: [number, number, number], r: [number, number, number] = [0, 0, 0]) => k.pair('spine', kind, g, [p[0], p[1], z + p[2]], r);
    k.add('spine', 'dark', box(0.16, 0.26, 0.05), [0, 0.33, z - 0.02]);
    const vane = (kind: 'main' | 'accent', pts: [number, number][], th = 0.012, at: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0]) => k.pair('vane', kind, blade(pts, th), at, r);
    if (c === 0) { P('dark', cyl(0.045, 0.045, 0.24, 16), [0.07, 0.31, -0.07]); P('accent', tor(0.046, 0.007), [0.07, 0.38, -0.07], [Math.PI / 2, 0, 0]); P('main', box(0.05, 0.05, 0.04), [0.07, 0.45, -0.06]); }
    if (c === 1) { P('main', box(0.085, 0.24, 0.05), [0.055, 0.34, -0.05], [0.1, 0, 0]); vane('main', [[0, 0.02], [0.17, -0.1], [0.14, -0.19], [0, -0.09]]); vane('accent', [[0.1, -0.05], [0.23, -0.2], [0.14, -0.19]]); }
    if (c === 2) { P('main', box(0.06, 0.2, 0.04), [0.045, 0.36, -0.045]); vane('main', [[0, 0.02], [0.2, -0.12], [0.3, -0.36], [0.12, -0.22], [0, -0.07]], 0.009); vane('accent', [[0, -0.04], [0.09, -0.2], [0.13, -0.44], [0.03, -0.22]], 0.009, [0, 0, -0.02]); }
    if (c === 3) { P('main', box(0.15, 0.34, 0.12), [0.09, 0.34, -0.09]); P('accent', box(0.12, 0.05, 0.13), [0.09, 0.49, -0.09]); P('dark', cyl(0.05, 0.06, 0.1, 18), [0.09, 0.13, -0.09]); vane('main', [[0.03, 0.05], [0.12, 0.03], [0.12, -0.16], [0.03, -0.2]], 0.03); }
    if (c === 4) { P('main', blade([[-0.05, 0.12], [0.05, 0.14], [0.07, -0.1], [0, -0.17]], 0.04), [0.05, 0.34, -0.045], [0, 0.3, 0]); vane('main', [[0, 0.03], [0.24, 0.02], [0.33, -0.16], [0.18, -0.09], [0.1, -0.2], [0, -0.08]], 0.008); }
    if (c === 5) { P('main', box(0.11, 0.26, 0.07), [0.07, 0.33, -0.06]); for (let i = 0; i < 6; i++) P(i % 2 ? 'glow' : 'dark', box(0.09, 0.014, 0.02), [0.07, 0.43 - i * 0.034, -0.1]); P('dark', cyl(0.024, 0.03, 0.16, 14), [0.13, 0.5, -0.07], [-0.3, 0, -0.25]); vane('accent', [[0.02, 0.02], [0.12, 0], [0.1, -0.12], [0.02, -0.12]], 0.02); }
    if (c === 6) { P('main', box(0.08, 0.22, 0.05), [0.055, 0.34, -0.05]); k.add('spine', 'accent', tor(0.15, 0.011, 40), [0, 0.36, z - 0.09]); k.add('spine', 'glow', tor(0.128, 0.006, 40), [0, 0.36, z - 0.09]); vane('main', [[0.06, 0.03], [0.2, -0.03], [0.22, -0.14], [0.06, -0.06]]); }
    if (c === 7) { P('main', box(0.075, 0.24, 0.045), [0.05, 0.34, -0.05]); for (let i = 0; i < 4; i++) { const a = 0.75 - i * 0.62; vane(i % 2 ? 'accent' : 'main', [[0.03, -0.018], [0.05, 0.024], [0.36 - i * 0.035, 0.012], [0.4 - i * 0.04, -0.006]], 0.008, [0, 0, -i * 0.011], [0, 0, a]); } }
  },
  thrusters(k, f, look) {
    const c = i8(f), z = -onRing(torso(look('chest'), 0.02), 0.62, 0, 2)[2], r = [0.03, 0.03, 0.024, 0.044, 0.026, 0.036, 0.032, 0.032][c], s = c === 4 ? 4 : c === 0 ? 8 : 20;
    k.pair('ankle', 'dark', cyl(r * 0.8, r, 0.028, s), [0, -0.108, -0.035]); k.pair('ankle', 'glow', cyl(r * 0.72, r * 0.72, 0.006, s), [0, -0.121, -0.035]); if (c !== 0 && c !== 2) { k.pair('ankle', 'glow', cyl(r * 0.45, r * 0.45, 0.006, s), [0, -0.111, 0.06]); }
    const n = (x: number, y: number, dz: number, q: number) => { k.pair('spine', 'accent', cyl(q * 0.72, q, 0.07, s), [x, y, z + dz], [0.25, 0, 0.1]); k.pair('spine', 'glow', cyl(q * 0.8, q * 0.8, 0.008, s), [x + 0.004, y - 0.036, z + dz + -0.009], [0.25, 0, 0.1]); };
    n(0.062, 0.18, -0.06, r * 1.05); if (c === 3 || c === 7 || c === 5) n(0.125, 0.22, -0.055, r * 0.75); if (c === 6) k.pair('ankle', 'accent', tor(0.05, 0.007), [0, -0.09, -0.035], [Math.PI / 2, 0, 0]);
  },
};
export const lookOf = (cfg: Record<Slot, { fam: FamId }>) => (s: Slot) => FAM[cfg[s].fam];
