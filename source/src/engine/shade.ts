import * as THREE from 'three'; import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';
const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,1.,1.); }';
const COMMON = `varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 invP;
  vec3 at(vec2 uv){ vec4 p=invP*vec4(vec3(uv,texture2D(tDepth,uv).r)*2.-1.,1.); return p.xyz/p.w; }`;
/** Grounds the picture using scene depth: darker creases, short contact shadows, and haze that glows toward the sun. */
export class ShadePass extends Pass {
  /** Sun direction in world space, its color, and how much of each effect to use. */ sun = new THREE.Vector3(0, 1, 0); tint = new THREE.Color(); strength = 1; contact = 0; haze = 0; cam!: THREE.Camera;
  private ao = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  private find = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tDepth: { value: null }, invP: { value: new THREE.Matrix4() }, P: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, sunV: { value: new THREE.Vector3() }, contact: { value: 0 } }, vertexShader: VERT, fragmentShader: `${COMMON} uniform mat4 P; uniform vec2 px; uniform vec3 sunV; uniform float contact;
    /* depth is only true at pixel centers; anywhere else, flat ground shades itself in stripes */ vec2 sn(vec2 uv){ return (floor(uv/px)+.5)*px; }
    void main(){ gl_FragColor=vec4(1.); vec2 o0=sn(vUv+px*.01); if(texture2D(tDepth,o0).r>=.99999) return; vec3 p=at(o0); float z=-p.z; if(z>700.) return;
      vec3 l=p-at(o0-vec2(px.x,0.)), r=at(o0+vec2(px.x,0.))-p, d=p-at(o0-vec2(0.,px.y)), u=at(o0+vec2(0.,px.y))-p; vec3 n=normalize(cross(abs(l.z)<abs(r.z)?l:r,abs(d.z)<abs(u.z)?d:u));
      float R=clamp(z*.07,.22,4.), j=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715)))), o=0.; float scr=min(R*P[1][1]/z*.5,.16); vec2 asp=vec2(P[0][0]/P[1][1],1.);
      for(int i=0;i<12;i++){ float a=(float(i)+j)*2.39996, k=sqrt((float(i)+.5)/12.); vec2 q=sn(o0+vec2(cos(a),sin(a))*k*scr*asp); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) continue; vec3 v=at(q)-p; float L=length(v); o+=max(0.,dot(n,v)/max(L,1e-4)-.12-.0006*z)*smoothstep(R*2.2,R*.4,L); }
      float ao=1.-clamp(o/12.*3.6,0.,.85); float c=0.; if(contact>0.&&z<60.&&dot(n,sunV)>.05){ float S=clamp(z*.07,.3,1.6); for(int i=0;i<10;i++){ vec3 s=p+n*(.006*z+.01)+sunV*S*(float(i)+j+.2)/10.; vec4 h=P*vec4(s,1.); vec2 q=h.xy/h.w*.5+.5; if(q.x<0.||q.x>1.||q.y<0.||q.y>1.) break; float g=at(q).z-s.z; if(g>.006*z+.02&&g<S*.6){ c=1.-float(i)/14.; break; } } c*=1.-smoothstep(30.,60.,z); }
      gl_FragColor=vec4(mix(ao,1.,smoothstep(350.,700.,z)),1.-c*contact,0.,1.); }` });
  private mix = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, tAO: { value: null }, invP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, sunV: { value: new THREE.Vector3() }, tint: { value: new THREE.Color() }, strength: { value: 1 }, haze: { value: 0 } }, vertexShader: VERT, fragmentShader: `${COMMON} uniform sampler2D tDiffuse,tAO; uniform vec2 px; uniform vec3 sunV,tint; uniform float strength,haze;
    void main(){ vec4 c=texture2D(tDiffuse,vUv); float d0=texture2D(tDepth,vUv).r; vec3 p=at(vUv); float z=-p.z;
      if(d0<.99999){ vec2 s=vec2(0.); float w=0.; for(int y=0;y<4;y++) for(int x=0;x<4;x++){ vec2 q=vUv+(vec2(float(x),float(y))-1.5)*px; float e=exp(-abs(at(q).z-p.z)/(z*.012+.02)); s+=texture2D(tAO,q).rg*e; w+=e; } s=w>.01?s/w:vec2(1.);
        /* jets, beams and lit windows give off their own light, so shade never dulls them */ float lum=max(c.r,max(c.g,c.b)), k=strength*(1.-smoothstep(.75,1.5,lum)); vec3 a=mix(vec3(1.),pow(vec3(s.x),vec3(1.1,1.02,.95)),k); c.rgb*=a*mix(1.,s.y,k);
        float m=pow(max(dot(normalize(p),sunV),0.),6.), f=1.-exp(-z*.00055); c.rgb+=tint*m*f*haze*.55; }
      gl_FragColor=c; }` });
  private q = new FullScreenQuad();
  setSize(w: number, h: number) { const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1); this.ao.setSize(a, b); this.find.uniforms.px.value.set(1 / w, 1 / h); this.mix.uniforms.px.value.set(1 / a, 1 / b); }
  render(r: THREE.WebGLRenderer, write: THREE.WebGLRenderTarget, read: THREE.WebGLRenderTarget) {
    const f = this.find.uniforms, m = this.mix.uniforms, c = this.cam; f.tDepth.value = m.tDepth.value = read.depthTexture; f.invP.value.copy(c.projectionMatrixInverse); m.invP.value.copy(c.projectionMatrixInverse); f.P.value.copy(c.projectionMatrix); f.sunV.value.copy(this.sun).transformDirection(c.matrixWorldInverse); m.sunV.value.copy(f.sunV.value); f.contact.value = this.contact; m.tint.value.copy(this.tint); m.strength.value = this.strength; m.haze.value = this.haze;
    this.q.material = this.find; r.setRenderTarget(this.ao); this.q.render(r); m.tAO.value = this.ao.texture; m.tDiffuse.value = read.texture; this.q.material = this.mix; r.setRenderTarget(this.renderToScreen ? null : write); this.q.render(r);
  }
  dispose() { this.ao.dispose(); this.find.dispose(); this.mix.dispose(); this.q.dispose(); }
}
