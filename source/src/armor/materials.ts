import * as THREE from 'three';
import type { Finish } from '../data/frames'; import { mirrored } from '../world/mirror';
const F: Record<Finish, { m: number; r: number; c: number; cr: number; irid?: number }> = {
  gloss: { m: 0.35, r: 0.34, c: 1, cr: 0.06 }, metallic: { m: 0.92, r: 0.3, c: 0.8, cr: 0.08 }, matte: { m: 0.15, r: 0.78, c: 0, cr: 0.5 }, chrome: { m: 1, r: 0.04, c: 0, cr: 0 },
  brushed: { m: 1, r: 0.36, c: 0, cr: 0.3 }, worn: { m: 0.45, r: 0.5, c: 0.25, cr: 0.35 }, pearl: { m: 0.4, r: 0.28, c: 1, cr: 0.04, irid: 1 }, carbon: { m: 0.4, r: 0.4, c: 1, cr: 0.05 },
};
/** Paint with object-space scratches. `wear` rises as armor is lost in combat. */
export function paint(color: string, finish: Finish, wear: { value: number }) {
  const f = F[finish], m = new THREE.MeshPhysicalMaterial({ color, metalness: f.m, roughness: f.r, clearcoat: f.c, clearcoatRoughness: f.cr, iridescence: f.irid ?? 0, iridescenceIOR: 1.6, envMapIntensity: 1.25, side: THREE.DoubleSide });
  const base = finish === 'worn' ? 0.42 : 0, kind = finish === 'brushed' ? 1 : finish === 'carbon' ? 2 : 0;
  m.onBeforeCompile = (s) => {
    s.uniforms.uWear = wear; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 pl; varying vec3 vO; varying vec4 vPl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vPl=pl;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vO; varying vec4 vPl; uniform float uWear; float gS=0.,gB=0.,gH=0.,gE=0.,gR=0.;
      float ln(float d,float w){ float a=fwidth(d); return (1.-smoothstep(w-a,w+a,abs(d)))*(1.-smoothstep(w*1.5,w*5.,a)); } float h3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);} float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if(abs(vPl.z)>.045&&vPl.w>.03){ float W=abs(vPl.z); vec2 p=vPl.xy, q=min(p,vec2(W,vPl.w)-p); if(vPl.z<0.) q.x=1.; float d=min(q.x,q.y); vec2 id=floor(vec2(W,vPl.w)*733.); float r=h3(id.xyx);
        float cut=ln(d-.0085,.0009); float y0=vPl.w*(.3+r*.35), jog=clamp((p.x-W*(.3+r*.3))*1.2,0.,vPl.w*.16); if(W>.09&&vPl.w>.08) cut=max(cut,ln(p.y-y0-jog,.0008)*step(.0085,d)); if(W>.14) cut=max(cut,ln(p.x-W*(.62+r*.12),.0008)*step(.0085,d)*step(p.y,y0+jog));
        vec2 c=q-vec2(.0145); if(vPl.z>0.){ float b=length(c); gR=1.-smoothstep(.0021,.0021+fwidth(b),b); float o=ln(b-.0029,.0005); cut=max(cut,o); gR*=1.-smoothstep(.002,.006,fwidth(b)); }
        gE=(1.-smoothstep(.0008,.0032,d))*(1.-smoothstep(.002,.008,fwidth(d))); gH=cut; float tone=step(y0+jog,p.y)*step(.0085,d); if(W>.09&&vPl.w>.08) diffuseColor.rgb*=1.-.09*tone; diffuseColor.rgb*=1.-cut*.78; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.05,gE*.55); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.33,.32),gR); }
      float w=max(uWear,${base.toFixed(2)}); if(w>.01){ float a=n3(vO*34.)*.5+n3(vO*95.)*.3+n3(vO*vec3(20.,260.,40.))*.2; gS=smoothstep(1.02-w*.62,1.06-w*.62,a+.18); float burn=smoothstep(.6,.95,n3(vO*9.+4.)+uWear*.45)*uWear; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.41,.39),gS); diffuseColor.rgb*=1.-burn*.75; }
      ${kind === 2 ? 'vec2 q=fract(vec2(vO.x+vO.z,vO.y)*70.)-.5; float wv=step(0.,q.x*q.y); diffuseColor.rgb*=mix(.62,1.12,wv); gB=wv*.18;' : kind === 1 ? 'gB=(n3(vO*vec3(14.,700.,14.))-.5)*.3;' : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float sm=(n3(vO*13.)*.6+n3(vO*vec3(60.,22.,60.))*.4-.5)*.16; gB+=sm; } /* faint smears, so paint never looks factory-perfect */ roughnessFactor=clamp(mix(roughnessFactor+gB+gH*.4,.42,max(gS,gR)),.03,1.);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.95,max(gS,max(gR,gE*.6)));')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float hgt=gR*.0011-gH*.0013; vec3 sp=-vViewPosition, sx=dFdx(sp), sy=dFdy(sp), r1=cross(sy,normal), r2=cross(normal,sx); float dt=dot(sx,r1); normal=normalize(abs(dt)*normal-sign(dt)*(dFdx(hgt)*r1+dFdy(hgt)*r2)); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float rm=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.); totalEmissiveRadiance+=(diffuseColor.rgb*.5+.1)*rm*.28*(1.-gH); }');
  };
  m.customProgramCacheKey = () => 'paint' + base + kind + (f.irid ?? 0) + (f.c > 0); return mirrored(m);
}
export const darkMat = () => new THREE.MeshStandardMaterial({ color: 0x15181a, metalness: 0.55, roughness: 0.52 });
/** Bare steel that has been used: brushed grain, rubbed patches and fine scratches. */
export const steelMat = () => { const m = new THREE.MeshStandardMaterial({ color: 0xb4babd, metalness: 1, roughness: 0.2 }); m.customProgramCacheKey = () => 'steel'; m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; float q3(vec3 p){return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453);} float w3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(q3(i),q3(i+vec3(1,0,0)),f.x),mix(q3(i+vec3(0,1,0)),q3(i+vec3(1,1,0)),f.x),f.y),mix(mix(q3(i+vec3(0,0,1)),q3(i+vec3(1,0,1)),f.x),mix(q3(i+vec3(0,1,1)),q3(i+vec3(1,1,1)),f.x),f.y),f.z);}').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float rub=w3(vO*21.)*.6+w3(vO*57.)*.4, grain=w3(vO*vec3(30.,900.,30.)), sc=smoothstep(.93,.97,w3(vO*vec3(400.,18.,60.)+rub*3.)); roughnessFactor=clamp(roughnessFactor+(rub-.45)*.34+(grain-.5)*.12+sc*.25,.08,.75); diffuseColor.rgb*=mix(.80,1.04,rub)-sc*.18; }'); }; return mirrored(m); };
export const glowMat = (c: string, k = 3.2) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) }); m.userData.base = new THREE.Color(c); return m; };
/** Thruster beam. Premultiplied, so the color holds against a bright sky instead of washing out. `core` picks the white-hot inner jet. */
export function flameMat(color: string, core = false) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, uniforms: { col: { value: new THREE.Color(color) }, k: { value: 0 }, boost: { value: 0 }, time: { value: 0 } },
    vertexShader: 'uniform float time,k; varying vec2 vUv; varying float f,z; void main(){ vUv=uv; float y=1.-uv.y; vec3 p=position; p.xz*=1.+.06*y*sin(y*26.-time*58.); vec3 n=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(p,1.); f=abs(dot(n,normalize(-mv.xyz))); z=-mv.z; /* seen end-on, a jet would sit right over the suit: let it thin out */ float ax=abs(dot(normalize(normalMatrix*vec3(0.,1.,0.)),normalize(mv.xyz))); f*=mix(1.,.3,smoothstep(.55,.97,ax)); gl_Position=projectionMatrix*mv; }',
    fragmentShader: core ? 'uniform vec3 col; uniform float k,time,boost; varying vec2 vUv; varying float f,z; void main(){ float y=1.-vUv.y; float d=pow(.5+.5*cos(y*(30.-boost*8.)-.4),5.)*(1.-y); float a=(pow(1.-y,1.3)*.85+d*(.35+boost*.9))*f*k*smoothstep(.5,2.2,z); a*=.9+.1*sin(time*83.); gl_FragColor=vec4(mix(col,vec3(1.),.72)*a*2.7,min(1.,a)*.6); }'
      : 'uniform vec3 col; uniform float k,time,boost; varying vec2 vUv; varying float f,z; void main(){ float y=1.-vUv.y; float n=.78+.22*sin(y*31.-time*74.+sin(vUv.x*18.8+time*21.)*1.4); float a=pow(1.-y,1.5)*pow(f,1.7)*n*k*smoothstep(.6,2.6,z); gl_FragColor=vec4(mix(col*col*1.25,col,1.-y)*a*(1.5+boost*.5),min(1.,a)*.35); }' });
}
let dot: THREE.Texture | null = null;
/** Hot spot at a nozzle, always facing the camera. */
export function flareMat(color: string) {
  if (!dot) { const n = 64, d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { const x = ((i % n) + 0.5) / n * 2 - 1, y = (Math.floor(i / n) + 0.5) / n * 2 - 1, r = Math.hypot(x, y), v = Math.max(0, Math.exp(-r * r * 9) + 0.45 * Math.exp(-Math.abs(y) * 26 - Math.abs(x) * 3) * (1 - Math.abs(x))) * Math.max(0, 1 - r); d.set([255, 255, 255, Math.min(255, v * 255)], i * 4); } dot = new THREE.DataTexture(d, n, n); dot.magFilter = dot.minFilter = THREE.LinearFilter; dot.needsUpdate = true; }
  return new THREE.SpriteMaterial({ map: dot, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
}
