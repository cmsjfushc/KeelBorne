import * as THREE from 'three'; import { P } from './map'; import type { City } from './city'; import type { Sky } from '../engine/sky'; import { handheld, profile } from '../core/save';
/** Phones and Low keep the plain sky reflection. */ const TRACE = !handheld && profile.settings.quality !== 'low';
/** Traced reflections. The whole city is kept as a grid of heights, and each shiny pixel sends a ray through it, so towers slide across paint, glass, puddles and sea even when they are off screen. */
const S = 1024, CELL = 6, HALF = (S * CELL) / 2;
const U = { mCity: { value: null as THREE.Texture | null }, mOn: { value: 0 }, mFine: { value: 18 }, mFar: { value: 20 }, mSun: { value: new THREE.Vector3(0, 1, 0) }, mSunC: { value: new THREE.Color() }, mAmb: { value: new THREE.Color() }, mHaze: { value: new THREE.Color() }, mCloud: { value: new THREE.Color() }, mNight: { value: 0 }, mCover: { value: 0 }, mTime: { value: 0 } };
const PARS = `
  uniform sampler2D mCity; uniform float mOn,mNight,mCover,mTime; uniform int mFine,mFar; uniform vec3 mSun,mSunC,mAmb,mHaze,mCloud;
  float mh(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x); } float mn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mh(i),mh(i+vec2(1,0)),f.x),mix(mh(i+vec2(0,1)),mh(i+vec2(1,1)),f.x),f.y); }
  /* walks the grid cell by cell: exact where the ray enters a wall or comes down on a roof */
  bool mWalk(vec3 o,vec3 d,int lod,int n,inout float t,out vec3 N,out vec4 c){ float C=${CELL}.*exp2(float(lod)); int W=${S}>>lod; vec2 q=d.xz/C, s=sign(q), v=1./max(abs(q),vec2(1e-5)), p=(o.xz+d.xz*t+${HALF}.)/C, i=floor(p), m=(s*(i-p)+s*.5+.5)*v; float b=0.;
    for(int k=0;k<64;k++){ if(k>=n) break; bool x=m.x<m.y; float a=x?m.x:m.y; if(x){ m.x+=v.x; i.x+=s.x; } else { m.y+=v.y; i.y+=s.y; } b=min(m.x,m.y); ivec2 I=ivec2(i); if(I.x<0||I.y<0||I.x>=W||I.y>=W) return false; float y=o.y+d.y*(t+a); if(d.y>0.&&y>520.) return false; c=texelFetch(mCity,I,lod); float h=(c.r*255.*256.+c.g*255.)*.02-10.;
      if(y<h){ t+=a; N=x?vec3(-s.x,0.,0.):vec3(0.,0.,-s.y); return true; } if(o.y+d.y*(t+b)<h){ t+=(h-y)/d.y+a; N=vec3(0.,1.,0.); return true; } } t+=b; return false; }
  vec4 mTrace(vec3 o,vec3 d){ float t=0.; vec3 N; vec4 c; bool hit=mWalk(o,d,0,mFine,t,N,c); if(!hit&&mFar>0&&o.y+d.y*t<520.&&d.y*t>-600.) hit=mWalk(o,d,2,mFar,t,N,c);
    if(!hit){ if(d.y<.03) return vec4(0.); vec2 p=(o+d*((900.-o.y)/d.y)).xz*.0013+mTime*.004; float f=mn(p)*.5+mn(p*2.1+3.7)*.28+mn(p*4.3+8.1)*.14+mn(p*8.9)*.08; float a=smoothstep(.62-mCover*.3,.80-mCover*.3,f)*smoothstep(.03,.2,d.y); return vec4(mCloud*mix(1.,.62,smoothstep(.6,.95,f)),a*.85); }
    vec3 P=o+d*t, al=vec3(.16,.155,.15), gl=vec3(0.); float k=c.a*255.; if(k>2.5) al=vec3(.03,.07,.08); else if(k>1.5) al=mix(vec3(.13,.13,.10),vec3(.6,.65,.72),smoothstep(300.,420.,P.y)); else if(k>.5){ al=mix(vec3(.20,.21,.22),vec3(.46,.43,.38),c.b); if(N.y<.5){ float u=abs(N.x)>.5?P.z:P.x; vec2 g=vec2(u/3.2,P.y/3.5), id=floor(g), f=fract(g); float far=smoothstep(140.,420.,t), w=mix(smoothstep(.16,.24,f.x)*smoothstep(1.,.93,f.x)*smoothstep(.24,.32,f.y)*smoothstep(1.,.94,f.y),.55,far); al=mix(al,vec3(.12,.16,.19),w*.65); gl=mix(vec3(1.,.72,.4),vec3(.65,.78,.92),step(.85,mh(id.yx)))*w*mix(step(.7,mh(id+c.b*91.))*(.25+.9*mh(id*1.7+3.)),.17,far)*mNight*.75; al*=mix(.6,1.,smoothstep(0.,14.,P.y)); } }
    vec3 L=al*(mSunC*max(dot(N,mSun),0.)+mAmb*(.55+.45*N.y))+gl; return vec4(mix(mHaze,L,exp(-t*.0011)),1.); }`;
const USE = `#include <lights_fragment_maps>
  #if defined(USE_ENVMAP) && defined(RE_IndirectSpecular)
  { float mr=material.roughness; vec3 mN=normal;
    #ifdef USE_CLEARCOAT
    mr=min(mr,mix(1.,material.clearcoatRoughness,step(.2,material.clearcoat))); mN=clearcoatNormal;
    #endif
    float mk=1.-smoothstep(.2,.42,mr), mz=length(vViewPosition); mk*=MIRROR_KEEP*(1.-smoothstep(MIRROR_FAR,mz)); if(mOn>.5&&mk>.01){ vec3 mV=vViewPosition/mz, mW=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition, mG=inverseTransformDirection(mN,viewMatrix), mR=inverseTransformDirection(reflect(-mV,mN),viewMatrix); vec4 mc=mTrace(mW+mG*MIRROR_GAP,mR); mc.rgb*=envMapIntensity; mc.a*=mk;
      radiance=mix(radiance,mc.rgb,mc.a*(1.-smoothstep(.3,.6,material.roughness)));
      #ifdef USE_CLEARCOAT
      clearcoatRadiance=mix(clearcoatRadiance,mc.rgb,mc.a);
      #endif
    } }
  #endif`;
/** Lets a material reflect the city. `gap` is how far off the surface rays start, so a wall does not hit its own cell. */
export function mirrored<T extends THREE.Material>(m: T, gap = 0.1, keep = 1, far = 2200): T {
  if (!TRACE) return m; const before = m.onBeforeCompile, key = m.customProgramCacheKey.call(m); m.customProgramCacheKey = () => key + 'mirror' + gap;
  m.onBeforeCompile = (s, r) => { before.call(m, s, r); Object.assign(s.uniforms, U); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + PARS).replace('#include <lights_fragment_maps>', USE.replace('MIRROR_GAP', gap.toFixed(2)).replace('MIRROR_KEEP', keep.toFixed(2)).replace('MIRROR_FAR', `${(far * 0.3).toFixed(1)},${far.toFixed(1)}`)); }; return m;
}
export class Mirror {
  private px: Uint8Array<ArrayBuffer>[] = []; private tex: THREE.DataTexture | null = null; private was = new Map<object, number>(); private wait = 0;
  constructor(private city: City) {}
  /** Heights are measured the first time they are needed, and again wherever a building comes down. */
  private scan(x0: number, x1: number, z0: number, z1: number) {
    const a = (v: number) => Math.max(0, Math.min(S - 1, Math.floor((v + HALF) / CELL))), A = this.px[0]; let i0 = a(x0), i1 = a(x1), j0 = a(z0), j1 = a(z1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = (i + 0.5) * CELL - HALF, z = (j + 0.5) * CELL - HALF, h = this.city.ground_(x, z), v = Math.round(Math.max(0, Math.min(1300, h + 10)) * 50), o = (j * S + i) * 4, k = Math.sin(Math.round(x / 50) * 12.9 + Math.round(z / 50) * 78.2) * 43758.5; A[o] = v >> 8; A[o + 1] = v & 255; A[o + 2] = (k - Math.floor(k)) * 255; A[o + 3] = h < -1 ? 3 : z < -2050 ? 2 : h > 3 ? 1 : 0; }
    // coarser grids keep the tallest thing in each square
    for (let l = 1; l < this.px.length; l++) { const W = S >> l, B = this.px[l - 1], C = this.px[l]; i0 >>= 1; i1 >>= 1; j0 >>= 1; j1 >>= 1; for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { let b = -1, q = 0; for (let e = 0; e < 4; e++) { const o = ((j * 2 + (e >> 1)) * W * 2 + i * 2 + (e & 1)) * 4, v = B[o] * 256 + B[o + 1]; if (v > b) { b = v; q = o; } } const o = (j * W + i) * 4; for (let e = 0; e < 4; e++) C[o + e] = B[q + e]; } }
  }
  /** Done on the loading screen, so launching never stalls. */ prepare() { if (!this.tex) this.make(); }
  private make() { for (let l = 0; S >> l >= 1; l++) this.px.push(new Uint8Array((S >> l) * (S >> l) * 4)); this.scan(-HALF, HALF, -HALF, HALF); const t = (this.tex = new THREE.DataTexture(this.px[0], S, S)); t.mipmaps = this.px.map((d, l) => ({ data: d, width: S >> l, height: S >> l })) as never; t.generateMipmaps = false; t.minFilter = THREE.NearestMipmapNearestFilter; t.magFilter = THREE.NearestFilter; t.needsUpdate = true; U.mCity.value = t; for (const f of this.city.falls.frames) this.was.set(f, f.state); }
  /** Steps per ray: 0 turns tracing off. */
  update(dt: number, sky: Sky, fine: number, far: number) {
    U.mOn.value = fine > 0 ? 1 : 0; if (!fine) return; if (!this.tex) this.make(); U.mFine.value = fine; U.mFar.value = far;
    if ((this.wait -= dt) < 0) { this.wait = 0.5; for (const f of this.city.falls.frames) if (this.was.get(f) !== f.state) { this.was.set(f, f.state); this.scan(f.x0 - P / 4, f.x1 + P / 4, f.z0 - P / 4, f.z1 + P / 4); this.tex!.needsUpdate = true; } }
    const L = sky.sun, t = sky.tones; U.mSun.value.copy(L.position).sub(L.target.position).normalize(); U.mSunC.value.copy(L.color).multiplyScalar(L.intensity / Math.PI); U.mAmb.value.copy(t.mid).multiplyScalar(1.15 + sky.night * 0.2); U.mHaze.value.copy(t.low).lerp(t.mid, 0.4); U.mCloud.value.copy(t.low).multiplyScalar(1.15 - 0.6 * sky.night); U.mNight.value = sky.night; U.mCover.value = sky.overcast; U.mTime.value = sky.time.value;
  }
  get ready() { return !!this.tex; }
  /** Height the reflections see at a point; for tests. */
  seen(x: number, z: number) { const o = (Math.floor((z + HALF) / CELL) * S + Math.floor((x + HALF) / CELL)) * 4, A = this.px[0]; return (A[o] * 256 + A[o + 1]) / 50 - 10; }
}
/** The workshop has no city around it. */
export const mirrorOff = () => { U.mOn.value = 0; };
