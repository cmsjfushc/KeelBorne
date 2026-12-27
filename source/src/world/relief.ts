import { clamp, seeded, smooth } from '../core/math'; import { handheld } from '../core/save'; import { POI } from './map';
/** The mountains north of the city, as a grid of heights shaped by simulated rain. Physics and picture read the same grid. */
export const GRID = { x0: -2800, z0: -4430, step: 10, nx: 561, nz: 241 }; const { x0, z0, step, nx, nz } = GRID;
let H: Float32Array | null = null, S: Float32Array | null = null;
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Value noise with its slope: [value, d/dx, d/dy]. */
function slope(x: number, y: number, o: number[]) { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), v = g * g * g * (g * (g * 6 - 15) + 10), du = 30 * f * f * (f * (f - 2) + 1), dv = 30 * g * g * (g * (g - 2) + 1), a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1), k = a - b - c + d; o[0] = a + (b - a) * u + (c - a) * v + k * u * v; o[1] = du * (b - a + k * v); o[2] = dv * (c - a + k * u); }
/** Rough shape: octaves that go quiet on steep ground, so ridges stay sharp and valleys stay smooth. */
function raw(x: number, z: number) {
  let a = 0, b = 1, dx = 0, dz = 0, X = x * 0.00135 + 9.3, Y = z * 0.00135 + 4.1; const o = [0, 0, 0]; for (let i = 0; i < 8; i++) { slope(X, Y, o); dx += o[1] * b * 0.75; dz += o[2] * b * 0.75; a += (b * o[0]) / (1 + dx * dx + dz * dz); b *= 0.49; const t = X * 1.6 - Y * 1.2; Y = X * 1.2 + Y * 1.6; X = t; }
  slope(x * 0.0011 + 31, z * 0.0011 + 7, o); const ridge = 1 - Math.abs(o[0] * 2 - 1); return a * 0.6 + ridge * ridge * ridge * 0.62;
}
/** Rain: each drop runs downhill, digs where it is fast and drops its load where it slows. */
function rain(h: Float32Array, drops: number) {
  const R = seeded(77), bo: number[] = [], bk: number[] = []; let bw = 0; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const w = 3 - Math.sqrt(i * i + j * j); if (w > 0) { bo.push(j * nx + i); bk.push(w); bw += w; } } const BO = Int32Array.from(bo), BK = Float64Array.from(bk, (w) => w / bw), BN = BO.length; const silt = new Float32Array(h.length);
  for (let d = 0; d < drops; d++) {
    let x = 4 + R() * (nx - 9), y = 4 + R() * (nz - 9), vx = 0, vy = 0, sp = 1, water = 1, load = 0; for (let s = 0; s < 34; s++) {
      const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * nx + i, a = h[o], b = h[o + 1], c = h[o + nx], e = h[o + nx + 1], gx = (b - a) * (1 - v) + (e - c) * v, gy = (c - a) * (1 - u) + (e - b) * u, y0 = a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + e * u * v; vx = vx * 0.06 - gx * 0.94; vy = vy * 0.06 - gy * 0.94; const l = Math.sqrt(vx * vx + vy * vy); if (l < 1e-7) break; vx /= l; vy /= l; x += vx; y += vy; if (x < 4 || y < 4 || x > nx - 5 || y > nz - 5) break;
      const i2 = x | 0, j2 = y | 0, p = x - i2, q = y - j2, o2 = j2 * nx + i2, y1 = h[o2] * (1 - p) * (1 - q) + h[o2 + 1] * p * (1 - q) + h[o2 + nx] * (1 - p) * q + h[o2 + nx + 1] * p * q, dh = y1 - y0, cap = Math.max(-dh, 0.002) * sp * water * 7;
      if (load > cap || dh > 0) { const m = dh > 0 ? Math.min(dh, load) : (load - cap) * 0.3; load -= m; h[o] += m * (1 - u) * (1 - v); h[o + 1] += m * u * (1 - v); h[o + nx] += m * (1 - u) * v; h[o + nx + 1] += m * u * v; silt[o] += m; } else { const m = Math.min((cap - load) * 0.42, -dh); for (let e = 0; e < BN; e++) h[o + BO[e]] -= m * BK[e]; load += m; }
      sp = Math.sqrt(Math.max(0, sp * sp - dh * 4)); water *= 0.985;
    }
  } return silt;
}
function build() {
  const h = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = raw(x0 + i * step, z0 + j * step); const silt = rain(h, handheld ? 45000 : 110000);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * step, z = z0 + j * step, o = j * nx + i, n = smooth(-2080, -2860, z), side = smooth(2650, 2200, Math.abs(x)) * smooth(-4430, -4130, z); let y = Math.max(0, h[o] - 0.12) * 690 * Math.pow(n, 1.35) + 26 * n; y = y * side - (1 - side) * 30;
    const q = Math.hypot(x - POI.quarry[0], z - POI.quarry[1]), k = smooth(170, 420, q); y = y * k + 30 * (1 - k); if (q > 230 && q < 430) y += 50 * Math.sin(((q - 230) / 200) * Math.PI); const r = Math.hypot(x - POI.ridge[0], z - POI.ridge[1]), m = smooth(70, 230, r); y = y * m + 210 * (1 - m); h[o] = z >= -2080 ? -(1 - side) * 30 : y;
  } H = h; S = silt;
}
/** For slower machines that draw every second point: moves the skipped points onto the drawn triangles, so nobody hits rock that is not there. */
export function coarsen() { if (!H) build(); const h = H!; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i, a = i & 1, b = j & 1; if (a && b) h[o] = (h[o + 1 - nx] + h[o - 1 + nx]) / 2; else if (a) h[o] = (h[o - 1] + h[o + 1]) / 2; else if (b) h[o] = (h[o - nx] + h[o + nx]) / 2; } }
/** Height of the ground at a point. */
export function relief(x: number, z: number) { if (!H) build(); const h = H!, u = clamp((x - x0) / step, 0, nx - 1.001), v = clamp((z - z0) / step, 0, nz - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, o = j * nx + i; /* the two triangles of the drawn cell */ return f + g < 1 ? h[o] + (h[o + 1] - h[o]) * f + (h[o + nx] - h[o]) * g : h[o + nx + 1] + (h[o + nx] - h[o + nx + 1]) * (1 - f) + (h[o + 1] - h[o + nx + 1]) * (1 - g); }
/** Hollows (positive) and crests (negative) at a grid point, and how much silt the rain left there. */
export function traits(i: number, j: number): [number, number] { const at = (a: number, b: number) => H![clamp(b, 0, nz - 1) * nx + clamp(a, 0, nx - 1)]; return [clamp((at(i - 3, j) + at(i + 3, j) + at(i, j - 3) + at(i, j + 3) - 4 * at(i, j)) / 90, -1, 1), clamp(S![j * nx + i] * 60)]; }
export const heightAt = (i: number, j: number) => H![clamp(j, 0, nz - 1) * nx + clamp(i, 0, nx - 1)];
