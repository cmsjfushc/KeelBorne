import * as THREE from 'three';
import { pick, rand, V } from '../core/math';
/** GPU-animated particles: the CPU only writes a particle once, when it is born. */
class Particles {
  mesh: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>; private i = 0; private lo = Infinity; private hi = -1; private wrapped = false;
  private p: THREE.BufferAttribute; private v: THREE.BufferAttribute; private c: THREE.BufferAttribute; private d: THREE.BufferAttribute;
  constructor(private n: number, additive: boolean, time: { value: number }, px: { value: number }) {
    const g = new THREE.BufferGeometry(), A = (s: number) => new THREE.BufferAttribute(new Float32Array(n * s), s).setUsage(THREE.DynamicDrawUsage);
    this.p = A(3); this.v = A(4); this.c = A(3); this.d = A(4); g.setAttribute('position', this.p); g.setAttribute('vel', this.v); g.setAttribute('col', this.c); g.setAttribute('dat', this.d);
    this.mesh = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { time, px },
      vertexShader: `attribute vec4 vel,dat; attribute vec3 col; uniform float time,px; varying vec4 c; varying float r; void main(){ float t=time-dat.x, k=t/dat.y; if(k<0.||k>=1.||dat.y<=0.){ gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=0.; return; }
        float dr=max(vel.w,.001); vec3 p=position+vel.xyz*(1.-exp(-dr*t))/dr; p.y+=${additive ? '-4.' : '1.2'}*t*t*${additive ? '.5' : '.4'}; vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        float s=mix(dat.z,dat.w,sqrt(k)); gl_PointSize=min(s*px/max(-mv.z,.3),420.); float a=${additive ? '(1.-k)*(1.-k)' : 'smoothstep(0.,.12,k)*(1.-k)*.6'}*smoothstep(.4,3.,-mv.z); c=vec4(col,a); r=fract(dat.x*17.3)*6.28; }`,
      fragmentShader: additive ? 'varying vec4 c; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=exp(-d*d*4.)-.018; if(a<=0.) discard; gl_FragColor=vec4(c.rgb*c.a*a*2.2,1.); }'
        : 'varying vec4 c; varying float r; float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} void main(){ vec2 q=gl_PointCoord-.5; float d=length(q)*2.; q=mat2(cos(r),-sin(r),sin(r),cos(r))*q; float m=n(q*5.+r*9.)*.6+n(q*11.+r)*.4; float a=smoothstep(1.,.1,d+m*.55-.2)*c.a; if(a<.01) discard; gl_FragColor=vec4(c.rgb*(.72+m*.5),a); }',
    })); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 6 : 5;
  }
  emit(t: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, drag: number, r: number, g: number, b: number, life: number, s0: number, s1: number) {
    const i = this.i; this.p.setXYZ(i, x, y, z); this.v.setXYZW(i, vx, vy, vz, drag); this.c.setXYZ(i, r, g, b); this.d.setXYZW(i, t, life, s0, s1);
    this.lo = Math.min(this.lo, i); this.hi = Math.max(this.hi, i); this.i = i + 1; if (this.i >= this.n) { this.i = 0; this.wrapped = true; }
  }
  flush() {
    if (this.hi < 0) return;
    for (const a of [this.p, this.v, this.c, this.d]) { /* the renderer clears these once sent, so steps that run between two frames all get through */ if (this.wrapped || a.updateRanges.length > 12) { a.clearUpdateRanges(); a.addUpdateRange(0, a.array.length); } else a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize); a.needsUpdate = true; }
    this.lo = Infinity; this.hi = -1; this.wrapped = false;
  }
}
interface Beam { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; life: number; max: number; w: number }
/** A bright heart, a soft sheath, and strands of light twisting down its length. Narrow at the muzzle so the suit stays in view. */
const BEAM = { v: 'uniform float w,len; varying float f,z,an; void main(){ float tp=mix(.3,1.,smoothstep(0.,3.5,position.z*len)); vec4 mv=modelViewMatrix*vec4(position.xy*tp,position.z,1.); vec3 ax=normalize((modelViewMatrix*vec4(0.,0.,1.,0.)).xyz),n=normalize((modelViewMatrix*vec4(position.xy,0.,0.)).xyz),v=normalize(-mv.xyz); v=normalize(v-ax*dot(v,ax)); f=max(dot(n,v),0.); z=position.z*len; an=atan(position.y,position.x); gl_Position=projectionMatrix*mv; }', f: 'uniform float t,op,w; uniform vec3 col; varying float f,z,an; void main(){ float k=1.1/max(w,.12); float s=pow(max(sin(an*2.+z*k*.7-t*26.),0.),6.)+pow(max(sin(-an*3.+z*k*.45-t*19.),0.),8.)*.7; float p=.82+.18*sin(z*k*1.7-t*60.); float h=pow(f,9.)*p; vec3 c=col*(f*f*.8*p+s*f*1.1+pow(f,4.)*.9)+vec3(1.)*h*2.2; /* covers a little of what is behind, so the color holds against a bright sky */ gl_FragColor=vec4(c*op,clamp(f*f*.6+s*f*.4+h,0.,.85)*op); }' };
interface Ring { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; t: number; life: number; r: number; col: THREE.Color }
const SOOT = new THREE.Color(0x3a3d40);
interface Chunk { p: THREE.Vector3; v: THREE.Vector3; q: THREE.Euler; w: THREE.Vector3; s: number; life: number; c?: THREE.Color; /** Height it comes to rest at. */ y?: number }
export class FX {
  time = { value: 0 }; px = { value: 700 }; private add: Particles; private smoke: Particles; private lights: { l: THREE.PointLight; k: number }[] = []; private beams: Beam[] = []; private rings: Ring[] = []; private shells: { m: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; t: number; r: number }[] = []; private later: { t: number; f: () => void }[] = [];
  private chunks: Chunk[] = []; private debris: THREE.InstancedMesh; shake = 0; /** Share of heavy dust to draw; drops while the game runs slowly. */ ease = 1; private col = new THREE.Color(); private budget = 1;
  constructor(public scene: THREE.Scene, q: number) {
    this.budget = q; this.add = new Particles(Math.round(9000 * q), true, this.time, this.px); this.smoke = new Particles(Math.round(4600 * q), false, this.time, this.px); scene.add(this.add.mesh, this.smoke.mesh);
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight(0xffaa55, 0, 140, 1.6); scene.add(l); this.lights.push({ l, k: 0 }); }
    const bg = new THREE.CylinderGeometry(1, 1, 1, 14, 12, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
    for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(bg, new THREE.ShaderMaterial({ transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false, uniforms: { t: this.time, op: { value: 1 }, w: { value: 1 }, len: { value: 1 }, col: { value: new THREE.Color() } }, vertexShader: BEAM.v, fragmentShader: BEAM.f })); m.visible = false; m.frustumCulled = false; scene.add(m); this.beams.push({ m, life: 0, max: 1, w: 1 }); }
    const rg = new THREE.RingGeometry(0.45, 1, 56), N = 128, px = new Uint8Array(N * N * 4); /* a front that is sharp outside and trails off inward, instead of a flat hoop */
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = Math.hypot(x - N / 2 + 0.5, y - N / 2 + 0.5) / (N / 2), a = d > 0.97 ? Math.max(0, (1 - d) / 0.03) : Math.pow(Math.max(0, (d - 0.5) / 0.47), 3.4); px.fill(Math.round(a * 255), (y * N + x) * 4, (y * N + x) * 4 + 4); }
    const tex = new THREE.DataTexture(px, N, N); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true; const sg = new THREE.SphereGeometry(1, 28, 18);
    for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(sg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { k: { value: 0 }, col: { value: new THREE.Color() } }, vertexShader: 'varying float f; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); f=1.-abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz))); gl_Position=projectionMatrix*mv; }', fragmentShader: 'uniform float k; uniform vec3 col; varying float f; void main(){ float a=(1.-k)*(1.-k); gl_FragColor=vec4((mix(col,vec3(1.),.35)*pow(f,3.5)*.9+col*exp(-k*9.)*.5)*a,1.); }' })); m.visible = false; scene.add(m); this.shells.push({ m, t: 1, r: 1 }); }
    for (let i = 0; i < 16; i++) { const m = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.visible = false; scene.add(m); this.rings.push({ m, t: 1, life: 1, r: 1, col: new THREE.Color() }); }
    this.debris = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.8, 0), new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.2 }), 260); this.debris.setColorAt(0, new THREE.Color()); this.debris.count = 0; this.debris.frustumCulled = false; scene.add(this.debris);
  }
  spark(p: THREE.Vector3, v: THREE.Vector3, color: THREE.ColorRepresentation, life: number, s0: number, s1 = 0, drag = 1.5) { const c = this.col.set(color); this.add.emit(this.time.value, p.x, p.y, p.z, v.x, v.y, v.z, drag, c.r, c.g, c.b, life, s0, s1); }
  puff(p: THREE.Vector3, v: THREE.Vector3, color: THREE.ColorRepresentation, life: number, s0: number, s1: number, drag = 1.5) { const c = this.col.set(color); this.smoke.emit(this.time.value, p.x, p.y, p.z, v.x, v.y, v.z, drag, c.r, c.g, c.b, life, s0, s1); }
  burst(p: THREE.Vector3, color: THREE.ColorRepresentation, n: number, speed: number, size = 0.5, life = 0.5, dir?: THREE.Vector3) {
    const v = V(); n = Math.ceil(n * this.budget); for (let i = 0; i < n; i++) { v.randomDirection().multiplyScalar(speed * rand(0.2, 1)); if (dir) v.addScaledVector(dir, speed * 0.7); this.spark(p, v, color, life * rand(0.5, 1.2), size, 0, 3); }
  }
  /** Keeps one light burning at a spot for as long as it is called each step. */
  hold(p: THREE.Vector3, color: THREE.ColorRepresentation, power: number) { const s = this.lights[0]; if (power < s.k * 0.9) return; s.l.position.copy(p); s.l.color.set(color); s.k = power; }
  flash(p: THREE.Vector3, color: THREE.ColorRepresentation, power: number) { const s = this.lights.reduce((a, b) => (a.k < b.k ? a : b)); s.l.position.copy(p); s.l.color.set(color); s.k = power; }
  ring(p: THREE.Vector3, r: number, color: THREE.ColorRepresentation, life = 0.5, normal?: THREE.Vector3) { const o = this.rings.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); o.t = 0; o.life = life; o.r = r; o.col.set(color); o.m.position.copy(p); o.m.visible = true; if (normal) o.m.quaternion.setFromUnitVectors(V(0, 0, 1), normal); else o.m.rotation.set(-Math.PI / 2, 0, 0); }
  beam(a: THREE.Vector3, b: THREE.Vector3, color: THREE.ColorRepresentation, w: number, life = 0.05) {
    const o = this.beams.find((x) => x.life <= 0); if (!o) return; const m = o.m, L = a.distanceTo(b), u = m.material.uniforms; m.position.copy(a); m.lookAt(b); o.w = w * 1.9; m.scale.set(o.w, o.w, L); u.col.value.set(color).multiplyScalar(1.5); u.len.value = L; u.w.value = o.w; u.op.value = 1; m.visible = true; o.life = o.max = life;
  }
  bolt(a: THREE.Vector3, b: THREE.Vector3, color: THREE.ColorRepresentation, w = 0.12) { const n = 6; let p = a.clone(); for (let i = 1; i <= n; i++) { const q = a.clone().lerp(b, i / n); if (i < n) q.add(V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(a.distanceTo(b) * 0.06)); this.beam(p, q, color, w, 0.16); p = q; } }
  explode(p: THREE.Vector3, r: number, color: THREE.ColorRepresentation = '#ff9a3c', chunks = true) {
    const n = Math.ceil(Math.min(46, 10 + r * 1.6) * this.budget), v = V(), q = V();
    for (let i = 0; i < n; i++) { v.randomDirection(); q.copy(p).addScaledVector(v, r * 0.2); v.multiplyScalar(r * rand(0.6, 2.4)); this.spark(q, v, i % 3 ? color : '#fff0c8', rand(0.25, 0.7), r * rand(0.35, 0.8), r * 0.1, 4); }
    for (let i = 0; i < n * 1.2; i++) { v.randomDirection().multiplyScalar(r * rand(2, 7)); this.spark(p, v, pick(['#ffd28a', '#ff8a3a', '#fff3cf']), rand(0.4, 1.3), 0.35 + r * 0.015, 0.05, 1.6); }
    for (let i = 0; i < n * 0.45; i++) { v.randomDirection().multiplyScalar(r * rand(0.3, 0.9)); this.puff(p, v, pick(['#2b2826', '#4a4541', '#6a625a']), rand(1.2, 2.8), r * 0.5, r * rand(1, 1.7), 2); }
    this.flash(p, color, 700 + r * 220); const sh = this.shells.reduce((a, b) => (a.t > b.t ? a : b)); sh.t = 0; sh.r = r * 1.9; sh.m.position.copy(p); sh.m.material.uniforms.col.value.set(color); sh.m.visible = true;
    /* burning pieces arc out and leave smoke, then the wreck cooks off a second and third time */ if (r >= 4 && this.ease > 0.5) { const at = p.clone(); for (let i = 0; i < Math.min(7, 2 + r * 0.35); i++) { const d = V().randomDirection(); d.y = Math.abs(d.y) * 0.8 + 0.2; d.multiplyScalar(r * rand(1.6, 3)); for (let j = 1; j < 7; j++) { const t = j * 0.07; this.later.push({ t, f: () => { const o = V().copy(at).addScaledVector(d, t * 1.6); o.y -= 9 * t * t; this.puff(o, V(), '#3a3532', 1.1, r * 0.05 + 0.2, r * 0.14 + 0.5); this.spark(o, d, '#ffb060', 0.16, r * 0.07 + 0.2, 0.1); } }); } } for (const t of [0.1, 0.22]) this.later.push({ t, f: () => { const o = V().randomDirection().multiplyScalar(r * 0.55).add(at); for (let i = 0; i < 7; i++) this.spark(o, V().randomDirection().multiplyScalar(r * rand(0.3, 1.2)), i % 2 ? color : '#fff0c8', rand(0.2, 0.45), r * rand(0.2, 0.42), r * 0.05, 4); } }); }
    if (chunks) for (let i = 0; i < Math.min(9, r * 0.8); i++) if (this.chunks.length < 160) this.chunks.push({ p: p.clone(), v: V().randomDirection().multiplyScalar(rand(8, 14 + r)).add(V(0, 9, 0)), q: new THREE.Euler(rand(0, 6), rand(0, 6), 0), w: V(rand(-9, 9), rand(-9, 9), 0), s: rand(0.12, 0.25 + r * 0.02), life: rand(1.5, 3) });
  }
  update(dt: number) {
    this.time.value += dt; this.add.flush(); this.smoke.flush();
    for (const s of this.lights) { s.k *= Math.exp(-dt * 9); if (s.k < 1) s.k = 0; s.l.intensity = s.k; }
    if (this.later.length) { const due = this.later.filter((l) => (l.t -= dt) <= 0); if (due.length) { this.later = this.later.filter((l) => l.t > 0); due.forEach((l) => l.f()); } }
    for (const o of this.shells) if (o.m.visible) { o.t += dt / 0.42; if (o.t >= 1) o.m.visible = false; else { o.m.scale.setScalar(o.r * (1 - (1 - o.t) ** 3) + 0.01); o.m.material.uniforms.k.value = o.t; } }
    for (const b of this.beams) if (b.life > 0) { b.life -= dt; if (b.life <= 0) b.m.visible = false; else { const k = b.life / b.max; b.m.scale.x = b.m.scale.y = b.w * (0.4 + 0.6 * k); b.m.material.uniforms.op.value = k; } }
    for (const o of this.rings) if (o.m.visible) { o.t += dt; const k = o.t / o.life; if (k >= 1) o.m.visible = false; else { o.m.scale.setScalar(o.r * (1 - (1 - k) ** 3)); o.m.material.color.copy(o.col).multiplyScalar((1 - k) ** 2 * 1.6); } }
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V(); let n = 0;
    this.chunks = this.chunks.filter((c) => (c.life -= dt) > 0);
    for (const c of this.chunks) { c.v.y -= 22 * dt; c.p.addScaledVector(c.v, dt); if (c.y !== undefined && c.p.y < c.y) { c.p.y = c.y; c.v.y *= -0.28; c.v.x *= 0.6; c.v.z *= 0.6; c.w.multiplyScalar(0.5); } this.debris.setColorAt(n, c.c ?? SOOT); c.q.x += c.w.x * dt; c.q.y += c.w.y * dt; this.debris.setMatrixAt(n++, M.compose(c.p, Q.setFromEuler(c.q), S.set(1, 0.45, 0.75).multiplyScalar(c.s * Math.min(1, c.life * 2)))); if (Math.random() < (c.c ? 0.02 : 0.2)) this.puff(c.p, S.set(0, 0, 0), '#3a3633', 0.7, 0.3, 1); }
    this.debris.count = n; this.debris.instanceMatrix.needsUpdate = true; if (n) this.debris.instanceColor!.needsUpdate = true;
  }
  /** Broken pieces of whatever was hit, thrown out along `n`, that land and lie there. */
  rubble(p: THREE.Vector3, n: THREE.Vector3, count: number, speed: number, size: number, tint: string[], floor: number) { count = Math.ceil(count * this.budget); for (let i = 0; i < count && this.chunks.length < 260; i++) { const v = V().randomDirection(); if (v.dot(n) < 0) v.addScaledVector(n, -2 * v.dot(n)); v.multiplyScalar(speed * rand(0.3, 1)).addScaledVector(n, speed * 0.35); const s = size * rand(0.35, 1.25); this.chunks.push({ p: V().copy(p).addScaledVector(v, 0.03), v, q: new THREE.Euler(rand(0, 6), rand(0, 6), 0), w: V(rand(-9, 9), rand(-9, 9), 0), s, life: rand(4, 9), c: new THREE.Color(pick(tint)), y: floor + s * 0.3 }); } }
  /** Additive points composite unevenly over the lab, so the lab hides them. */
  clear() { for (const b of this.beams) { b.life = 0; b.m.visible = false; } this.chunks = []; this.later = []; }
}
