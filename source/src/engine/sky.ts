import * as THREE from 'three';
import { clamp, damp, smooth, V } from '../core/math';
const C = (h: string) => new THREE.Color(h);
/** Sky, sun/moon light, fog, clouds, weather and the reflection environment. */
export class Sky {
  hour = 16.8; night = 0; overcast = 0; rain = 0; target = { overcast: 0.15, rain: 0 };
  sun = new THREE.DirectionalLight(0xffffff, 3); hemi = new THREE.HemisphereLight(0xffffff, 0x223, 0.6); private warm = new THREE.Color('#e6ddcf');
  sunDir = V(0, 1, 0); fog = new THREE.FogExp2(0x88aabb, 0.00022);
  private dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>; private envScene = new THREE.Scene(); private envDome: THREE.Mesh;
  private pm: THREE.PMREMGenerator; private rt: THREE.WebGLRenderTarget | null = null; private envHour = -99; private envT = 0;
  private rainMesh: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial>; private weatherT = 90; flash = 0;
  time = { value: 0 };
  constructor(renderer: THREE.WebGLRenderer, private scene: THREE.Scene, shadowSize: number) {
    this.pm = new THREE.PMREMGenerator(renderer);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { sunDir: { value: this.sunDir }, top: { value: C('#2a66a8') }, mid: { value: C('#9cc4da') }, low: { value: C('#dfe6df') }, sunCol: { value: C('#fff2d8') }, night: { value: 0 }, over: { value: 0 }, time: this.time, flash: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 sunDir,top,mid,low,sunCol; uniform float night,over,time,flash;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
      void main(){ vec3 v=normalize(d); float y=v.y; vec3 c=mix(low,mid,smoothstep(-.02,.16,y)); c=mix(c,top,smoothstep(.08,.75,y));
        float s=max(dot(v,sunDir),0.); c+=sunCol*(pow(s,900.)*18.+pow(s,60.)*.35+pow(s,8.)*.16)*(1.-over*.85);
        vec3 md=normalize(vec3(-sunDir.x,abs(sunDir.y)+.25,-sunDir.z)); float m=dot(v,md); c+=vec3(.8,.88,1.)*(smoothstep(.9994,.9996,m)*1.6+pow(max(m,0.),200.)*.12)*night*(1.-over);
        if(y>0.02&&night>.05){ vec2 q=v.xz/(y+.35)*140.; vec2 id=floor(q); float r=h(id); vec2 o=fract(q)-.5; c+=step(.985,r)*smoothstep(.18,.0,length(o))*(.5+.5*sin(time*2.+r*90.))*night*(1.-over)*1.3; }
        if(y>0.01){ vec2 p=v.xz/(y+.12)*1.5+time*.006; float f=fbm(p+fbm(p*1.7)*.6); float cov=mix(.56,.28,over); float a=smoothstep(cov,cov+.28,f)*smoothstep(.01,.18,y);
          float lit=fbm(p+sunDir.xz*.18); vec3 cc=mix(low*1.12,sunCol*.98,clamp((f-lit)*2.5+.55,0.,1.)); cc=mix(cc,vec3(.45,.49,.52)*(1.-night*.85),over*.75); cc*=mix(1.,.16,night); c=mix(c,cc+flash,a*.9); }
        gl_FragColor=vec4(c+flash*.15,1.); }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.envDome = new THREE.Mesh(this.dome.geometry, mat); this.envScene.add(this.envDome);
    this.sun.castShadow = true; const sc = this.sun.shadow; sc.mapSize.set(shadowSize, shadowSize); sc.bias = -0.0004; sc.normalBias = 0.6;
    Object.assign(sc.camera, { left: -260, right: 260, top: 260, bottom: -260, near: 10, far: 1500 });
    scene.add(this.sun, this.sun.target, this.hemi); scene.fog = this.fog;
    const N = 5000, p = new Float32Array(N * 6), e = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); e[i * 2 + 1] = 1; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
    this.rainMesh = new THREE.LineSegments(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { time: this.time, cam: { value: V() }, vel: { value: V() }, a: { value: 0 } },
      vertexShader: 'attribute float e; uniform float time; uniform vec3 cam,vel; varying float v; void main(){ vec3 B=vec3(70.,50.,70.); vec3 p=position*B; p.y-=time*55.; p=mod(p-cam,B)-B*.5+cam; vec3 st=vec3(0.,1.1,0.)+vel*.012; p+=st*e; v=1.-e; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: 'uniform float a; varying float v; void main(){ gl_FragColor=vec4(.7,.82,.9,a*(.12+v*.25)); }',
    })); this.rainMesh.frustumCulled = false; this.rainMesh.visible = false; scene.add(this.rainMesh);
  }
  setWeather(k: 'clear' | 'overcast' | 'rain') { this.target = k === 'clear' ? { overcast: 0.08, rain: 0 } : k === 'overcast' ? { overcast: 0.75, rain: 0 } : { overcast: 1, rain: 1 }; }
  update(dt: number, focus: THREE.Vector3, cam: THREE.Vector3, vel: THREE.Vector3, cycle: boolean, weather: string) {
    this.time.value += dt; if (cycle) this.hour = (this.hour + dt / 45) % 24; // one day = 18 minutes
    if (weather === 'auto') { this.weatherT -= dt; if (this.weatherT < 0) { this.weatherT = 100 + Math.random() * 160; const r = Math.random(); this.setWeather(r < 0.55 ? 'clear' : r < 0.8 ? 'overcast' : 'rain'); } } else this.setWeather(weather as 'clear');
    this.overcast = damp(this.overcast, this.target.overcast, 0.12, dt); this.rain = damp(this.rain, this.target.rain, 0.15, dt);
    if (this.rain > 0.7 && Math.random() < dt * 0.05) this.flash = 1; this.flash = Math.max(0, this.flash - dt * 3);
    const a = ((this.hour - 6) / 24) * Math.PI * 2; this.sunDir.set(Math.cos(a) * 0.85, Math.sin(a), 0.42).normalize();
    const y = this.sunDir.y; this.night = 1 - smooth(-0.14, 0.1, y); const gold = smooth(-0.15, 0.02, y) * (1 - smooth(0.08, 0.42, y)), o = this.overcast;
    const u = this.dome.material.uniforms, mix = (d: string, g: string, n: string, grey: string) => C(d).lerp(C(g), gold).lerp(C(n), this.night).lerp(C(grey).multiplyScalar(1 - this.night * 0.9), o * 0.8);
    u.top.value = mix('#2467ad', '#3d6592', '#050c1a', '#7f8f99'); u.mid.value = mix('#8fbfdd', '#e2a878', '#0d1d30', '#9aa7ad'); u.low.value = mix('#dbe8ea', '#ffc488', '#1c3040', '#a9b3b5');
    u.sunCol.value = C('#fff3dc').lerp(C('#ff9a4a'), gold).multiplyScalar(1 - this.night); u.night.value = this.night; u.over.value = o; u.flash.value = this.flash;
    this.fog.color.copy(u.low.value).lerp(u.mid.value, 0.35); this.fog.density = 0.00015 + o * 0.00012 + this.rain * 0.00035 + this.night * 0.00004;
    const moon = this.night > 0.5; const L = this.sun; const d = V().copy(this.sunDir); if (moon) d.set(-d.x, Math.abs(d.y) + 0.25, -d.z).normalize(); d.y = Math.max(d.y, 0.12); d.normalize();
    L.color.copy(moon ? C('#7f9fd0') : C('#fff1dc').lerp(C('#ffa766'), gold)); L.intensity = (moon ? 0.9 * smooth(0.5, 1, this.night) : 4.7 * (1 - this.night * 2)) * (1 - o * 0.72) + this.flash * 4; L.intensity = Math.max(L.intensity, 0.02);
    const snap = 4; L.target.position.set(Math.round(focus.x / snap) * snap, Math.round(focus.y / snap) * snap, Math.round(focus.z / snap) * snap); L.position.copy(L.target.position).addScaledVector(d, 750);
    this.hemi.color.copy(u.mid.value).lerp(this.warm, 0.3 * (1 - this.night)); this.hemi.groundColor.set(moon ? '#1c2634' : '#4d5049'); this.hemi.intensity = 0.36 + o * 0.16 + this.night * 0.9 + this.flash;
    this.dome.position.copy(cam);
    this.rainMesh.visible = this.rain > 0.03; const ru = this.rainMesh.material.uniforms; ru.cam.value.copy(cam); ru.vel.value.copy(vel); ru.a.value = this.rain;
    this.envT -= dt; if (this.envT < 0 && (Math.abs(this.hour - this.envHour) > 0.25 || this.envHour === -99)) { this.bake(); this.envT = 4; }
    this.scene.environmentIntensity = clamp(0.78 + o * 0.12 - this.night * 0.23, 0.3, 1);
  }
  bake() { this.envHour = this.hour; const old = this.rt; this.rt = this.pm.fromScene(this.envScene, 0, 0.1, 100); this.scene.environment = this.rt.texture; old?.dispose(); }
  get env() { return this.rt?.texture ?? null; }
}
