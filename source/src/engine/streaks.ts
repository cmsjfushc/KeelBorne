import * as THREE from 'three';
import { V } from '../core/math';
const N = 30, NOZZLES = ['footL', 'footR', 'handL', 'handR'] as const;
/** Camera-facing light streaks left by the hands and feet at speed. */
export class Streaks {
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; private hist = NOZZLES.map(() => [] as { p: THREE.Vector3; k: number }[]); private pos = new Float32Array(NOZZLES.length * N * 6); private dat = new Float32Array(NOZZLES.length * N * 6); private gap = 0;
  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = []; NOZZLES.forEach((_, r) => { for (let i = 0; i < N - 1; i++) { const a = (r * N + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('dat', new THREE.BufferAttribute(this.dat, 3).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { col: { value: new THREE.Color() } }, vertexShader: 'attribute vec3 dat; varying vec3 d; varying float z; void main(){ d=dat; vec4 mv=modelViewMatrix*vec4(position,1.); z=-mv.z; gl_Position=projectionMatrix*mv; }', fragmentShader: 'uniform vec3 col; varying vec3 d; varying float z; void main(){ float e=1.-abs(d.x), a=e*e*d.y*smoothstep(3.,9.,z); gl_FragColor=vec4(mix(col,vec3(1.),e*e*e*.6*d.y)*a*1.3,a*.2); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.visible = false;
  }
  clear() { this.hist.forEach((h) => { h.length = 0; }); this.mesh.visible = false; }
  /** `k` is how hard the thrusters are burning; streaks fade out by themselves when it drops. */
  update(dt: number, at: (n: string, out: THREE.Vector3) => THREE.Vector3, k: [number, number], color: string, cam: THREE.Vector3, style: [number, number] = [1, 1]) {
    this.gap += dt; const add = this.gap > 0.016; if (add) this.gap = 0; let any = false; const dir = V(), side = V(), eye = V();
    NOZZLES.forEach((n, r) => {
      const h = this.hist[r], p = at(n, V()), s = r < 2 ? k[0] : k[1]; if (h.length && h[0].p.distanceTo(p) > 60) h.length = 0; if (add || !h.length) { h.unshift({ p, k: s }); if (h.length > N) h.pop(); } else h[0].p.copy(p); for (const q of h) q.k *= Math.exp((-dt * 2.4) / style[1]);
      for (let i = 0; i < N; i++) { const q = h[Math.min(i, h.length - 1)], a = h[Math.max(0, Math.min(i, h.length - 1) - 1)], b = h[Math.min(i + 1, h.length - 1)]; dir.copy(a.p).sub(b.p); eye.copy(cam).sub(q.p); side.crossVectors(dir, eye); if (side.lengthSq() < 1e-8) side.set(0, 0, 0); else side.normalize(); const t = i / (N - 1), w = (r < 2 ? 0.05 : 0.034) * style[0] * (1 - t * 0.55), o = (r * N + i) * 6, f = i >= h.length - 1 ? 0 : q.k * (1 - t) ** 1.3 * Math.min(1, Math.max(0, q.p.distanceTo(h[0].p) - 1) / 3); if (f > 0.02) any = true; for (const [j, e] of [[0, 1], [3, -1]]) { this.pos[o + j] = q.p.x + side.x * w * e; this.pos[o + j + 1] = q.p.y + side.y * w * e; this.pos[o + j + 2] = q.p.z + side.z * w * e; this.dat[o + j] = e; this.dat[o + j + 1] = f; } }
    });
    this.mesh.visible = any; this.mesh.material.uniforms.col.value.set(color); this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.dat.needsUpdate = true;
  }
}
