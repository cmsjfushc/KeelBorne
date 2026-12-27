import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShadePass } from './shade';
const Lens = {
  uniforms: { tDiffuse: { value: null }, speed: { value: 0 }, pan: { value: new THREE.Vector2() }, hurt: { value: 0 }, slow: { value: 0 }, center: { value: new THREE.Vector2(0.5, 0.5) }, time: { value: 0 }, bars: { value: 0 }, lines: { value: 0 }, heat: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, aspect: { value: 1.78 }, film: { value: 1 }, dusk: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float speed,hurt,slow,time,bars,lines,aspect,film,dusk; uniform vec4 heat[4]; uniform vec2 pan,center; varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float n1(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
  void main(){ vec2 uv=vUv; for(int i=0;i<4;i++){ if(heat[i].w<=.01) continue; vec2 q=(vUv-heat[i].xy)*vec2(aspect,1.)/heat[i].z; float m=exp(-dot(q,q)*1.6)*heat[i].w; if(m>.02) uv+=m*heat[i].z*.09*(vec2(n1(vUv*vec2(60.,34.)-vec2(0.,time*7.)),n1(vUv.yx*vec2(52.,40.)+vec2(time*6.,3.)))-.5); }
    vec2 r=vUv-center; float d=length(r*vec2(1.5,1.)); float edge=smoothstep(.12,.85,d); vec2 v=r*speed*.13*edge+pan*edge; vec3 c=vec3(0.);
    if(dot(v,v)>1e-7){ float j=h(gl_FragCoord.xy+time)*.9; for(int i=0;i<9;i++){ float t=(float(i)+j)/9.-.5; c+=texture2D(tDiffuse,uv-v*t).rgb; } c/=9.; } else c=texture2D(tDiffuse,uv).rgb;
    float ca=(.0012+speed*.004+hurt*.008+slow*.004)*edge; if(ca>.0004){ c.r=mix(c.r,texture2D(tDiffuse,vUv-r*ca*2.).r,.6); c.b=mix(c.b,texture2D(tDiffuse,vUv+r*ca*2.).b,.6); }
    float g=dot(c,vec3(.3,.59,.11)); c=mix(c,vec3(g)*vec3(.8,1.02,1.1),slow*.55); c=mix(c,vec3(g*1.2,g*.25,g*.22),hurt*edge*.8);
    if(lines>.01){ float a=atan(r.y,r.x*aspect)*38.; float id=floor(a), u=fract(a)-.5, sd=h(vec2(id,floor(time*9.+h(vec2(id,3.))*5.))); float reach=smoothstep(.34+.3*sd,1.05,d); c+=vec3(.82,.93,1.)*step(.8,sd)*reach*smoothstep(.5,.05,abs(u))*lines*.2; }
    if(film>0.){ /* cool shadows, warm light, a little more punch: worked in stops around middle grey */ float L=dot(c,vec3(.2126,.7152,.0722)); vec3 s=log2(max(c,vec3(1e-4))/.18); s=s*1.07+.03; vec3 k=.18*exp2(s); float sh=1.-smoothstep(.02,.32,L), hi=smoothstep(.22,1.1,L); k*=mix(vec3(1.),vec3(.90,1.0,1.09),sh*.8); k*=mix(vec3(1.),mix(vec3(1.05,1.0,.93),vec3(1.10,.98,.86),dusk),hi); float M=dot(k,vec3(.2126,.7152,.0722)), ch=max(k.r,max(k.g,k.b))-min(k.r,min(k.g,k.b)); k=mix(vec3(M),k,1.+.16*(1.-smoothstep(.1,.7,ch/max(M,.02)))); c=mix(c,max(k,vec3(0.)),film); }
    c*=1.-smoothstep(.55,1.35,d)*.42; c+=(h(gl_FragCoord.xy+fract(time)*61.)-.5)*.012; if(abs(vUv.y-.5)>.5-bars*.11) c=vec3(0.);
    gl_FragColor=vec4(c,1.); }`,
};
export class Post {
  composer: EffectComposer; shade = new ShadePass(); bloom: UnrealBloomPass; lens: ShaderPass; private rp: RenderPass;
  constructor(private r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, samples: number) {
    const s = r.getDrawingBufferSize(new THREE.Vector2());
    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(s.x, s.y, { type: THREE.HalfFloatType, samples, depthTexture: new THREE.DepthTexture(s.x, s.y, THREE.UnsignedIntType) })); this.shade.cam = cam;
    this.rp = new RenderPass(scene, cam); this.bloom = new UnrealBloomPass(new THREE.Vector2(s.x / 2, s.y / 2), 0.42, 0.55, 1.0); this.lens = new ShaderPass(Lens);
    this.composer.addPass(this.rp); this.composer.addPass(this.shade); this.composer.addPass(this.bloom); this.composer.addPass(this.lens); this.composer.addPass(new OutputPass());
  }
  use(scene: THREE.Scene, cam: THREE.Camera) { this.rp.scene = scene; this.rp.camera = this.shade.cam = cam; }
  size(w: number, h: number, pr: number) { this.composer.setPixelRatio(pr); this.composer.setSize(w, h); this.bloom.setSize(w * pr / 2, h * pr / 2); this.u.aspect.value = w / h; }
  get u() { return this.lens.uniforms as typeof Lens.uniforms; }
  /** Heat and wind lines are set afresh each flying frame, so they are cleared once drawn. */
  render(dt: number) { this.composer.render(dt); this.u.lines.value = 0; for (const h of this.u.heat.value) h.w = 0; }
  dispose() { this.composer.dispose(); }
}
