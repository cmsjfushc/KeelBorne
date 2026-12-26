import * as THREE from 'three';
const MAX = 12, slots = Array.from({ length: MAX }, () => new THREE.Vector4(0, -9999, 0, 0)); let next = 0;
export const scarU = { uScar: { value: slots }, uScarN: { value: 0 } };
/** Breaks a hole open at `p`. Hitting the same spot again widens it. Ground gets a crater instead of an opening. */
export function scar(p: THREE.Vector3, r: number, ground = false) {
  for (let i = 0; i < scarU.uScarN.value; i++) { const s = slots[i], R = Math.abs(s.w); if (s.w < 0 === ground && Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) < Math.max(R, r) * 0.7) { s.w = Math.min(8, Math.cbrt(R ** 3 + r ** 3)) * (ground ? -1 : 1); return; } }
  slots[next].set(p.x, p.y, p.z, ground ? -r : r); next = (next + 1) % MAX; scarU.uScarN.value = Math.min(MAX, scarU.uScarN.value + 1);
}
/** Carries the damage on a falling building down with it. */
export function sinkScars(f: { x0: number; x1: number; z0: number; z1: number }, dy: number) { for (const s of slots) if (s.w > 0 && s.x > f.x0 - 2 && s.x < f.x1 + 2 && s.z > f.z0 - 2 && s.z < f.z1 + 2) { s.y -= dy; if (s.y < -6) s.set(0, -9999, 0, 0); } }
export function healScars() { for (const s of slots) s.set(0, -9999, 0, 0); scarU.uScarN.value = 0; next = 0; }
/** Lets a city material show holes, cracks and soot. `key` keeps different materials from sharing one shader. */
export function scarred<T extends THREE.Material>(m: T, key: string): T {
  const before = m.onBeforeCompile; m.customProgramCacheKey = () => 'scar-' + key;
  m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); Object.assign(s.uniforms, scarU);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSc;').replace('#include <project_vertex>', '#include <project_vertex>\n{ vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvSc=(modelMatrix*wq).xyz; }');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vSc; uniform vec4 uScar[${MAX}]; uniform int uScarN; float sh(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);} float sn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(sh(i),sh(i+vec3(1,0,0)),f.x),mix(sh(i+vec3(0,1,0)),sh(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh(i+vec3(0,0,1)),sh(i+vec3(1,0,1)),f.x),mix(sh(i+vec3(0,1,1)),sh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <opaque_fragment>', `for(int i=0;i<${MAX};i++){ if(i>=uScarN) break; vec3 d=vSc-uScar[i].xyz; float R=abs(uScar[i].w), L=length(d); if(L>R*2.8) continue; bool gr=uScar[i].w<0.;
        float n=sn(vSc*1.1+float(i)*7.)*.6+sn(vSc*3.7)*.4, e=L/R+(n-.5)*.75, hole=1.-smoothstep(.84,.9,e), rim=(1.-hole)*(1.-smoothstep(.95,1.3,e));
        float ck=(1.-smoothstep(.0,.03,abs(sn(vSc*.75+float(i)*3.)-.5)))+(1.-smoothstep(.0,.03,abs(sn(vSc*1.7+9.)-.5))); ck=clamp(ck,0.,1.)*(1.-smoothstep(1.1,2.5,e));
        /* floors and torn edges show inside a wall; a crater is broken earth */ float slab=smoothstep(.40,.44,abs(fract(vSc.y/3.4)-.5)); vec3 lum=vec3(dot(outgoingLight,vec3(.3,.59,.11))), in_=gr?lum*(.22+.4*n)+vec3(.012,.010,.008):vec3(.010,.010,.012)+lum*(.05+.45*slab)*(.6+.8*n);
        outgoingLight*=1.-.5*(1.-smoothstep(.9,2.5,e)); outgoingLight*=1.-.7*ck; outgoingLight=mix(outgoingLight,lum*(1.1+.5*n)+.02,rim*.75); outgoingLight=mix(outgoingLight,in_,hole); }
      #include <opaque_fragment>`);
  }; return m;
}
