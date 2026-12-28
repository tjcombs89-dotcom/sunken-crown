// The air and the dark: soft shadows everywhere, and, where there is power for it, ambient occlusion and lit volumetric fog.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { LITE } from './device.js';
import { NOISE, uNoise, uFbm, uTime, uSea } from './world.js';

const C = THREE.ShaderChunk, ign = 'fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))';
// ---------- shadows ----------
{ // Phones: nine turned taps in place of seventeen fixed ones. Elsewhere: look for what casts the shadow, and widen the edge with the distance to it.
  const swap = (from, to, body) => { const s = C.shadowmap_pars_fragment, i = s.indexOf(from), j = s.indexOf(to, i); if (i < 0 || j < 0) throw new Error('shadow filter moved'); C.shadowmap_pars_fragment = s.slice(0, i) + from + '\n' + body + '\n' + s.slice(j); };
  const disc = `vec2 texel=1./shadowMapSize;float turn=${ign}*6.2832;`, tap = (i, n) => `sqrt((float(${i})+.5)/${n}.)*vec2(cos(float(${i})*2.39996+turn),sin(float(${i})*2.39996+turn))`;
  if (LITE) swap('#if defined( SHADOWMAP_TYPE_PCF )', '#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', `vec2 texel=1.9/shadowMapSize;float turn=${ign}*6.2832,cs=cos(turn),sn=sin(turn);mat2 R=mat2(cs*texel.x,sn*texel.y,-sn*texel.x,cs*texel.y);shadow=(${[...Array(7)].map((_, i) => { const r = Math.sqrt((i + .5) / 7), a = i * 2.39996; return `texture2DCompare(shadowMap,shadowCoord.xy+R*vec2(${(Math.cos(a) * r).toFixed(4)},${(Math.sin(a) * r).toFixed(4)}),shadowCoord.z)`; }).join('+')})/7.;`);
  else swap('#elif defined( SHADOWMAP_TYPE_PCF_SOFT )', '#elif defined( SHADOWMAP_TYPE_VSM )', `${disc}float zb=0.,nb=0.;for(int i=0;i<10;i++){float d=unpackRGBAToDepth(texture2D(shadowMap,shadowCoord.xy+${tap('i', 10)}*texel*11.));if(d<shadowCoord.z-.0005){zb+=d;nb+=1.;}}
if(nb>0.){float R=clamp((shadowCoord.z-zb/nb)*620.,1.3,13.),z=shadowCoord.z-R*.00006;shadow=0.;for(int i=0;i<22;i++)shadow+=texture2DCompare(shadowMap,shadowCoord.xy+${tap('i', 22)}*texel*R,z);shadow/=22.;}`);
}
// ---------- phones: ground mist inside each surface shader, no extra pass ----------
// The two numbers a Fog carries stand for strength and time here.
if (LITE) {
  C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec4 vMist;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\nvec3 mw=(mvPosition.xyz-viewMatrix[3].xyz)*mat3(viewMatrix);vMist=vec4(length(mvPosition.xy*vec2(1.25,.9)),mw);\n#endif';
  C.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogNear,fogFar;varying vec4 vMist;\n#endif';
  C.fog_fragment = '#ifdef USE_FOG\nfloat mt=fogFar*.25,mn=.62+.38*sin(vMist.y*.31+vMist.w*.12+mt)*sin(vMist.w*.37-mt*.8);if(fogNear>5.){vec2 cq=(vMist.yw+vMist.z*.4)*.95;float ct=fogFar*.55,cx=cq.x+sin(cq.y*.9+ct)*.9,cy=cq.y+sin(cq.x*.8-ct*.8)*.9,ca=pow(1.-min(1.,abs(sin(cx)+sin(cy*1.2+cx*.4))*.75),3.)*(.5+.5*mn);gl_FragColor.rgb*=.92+ca*.75;gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*1.25,clamp(vMist.x*.045-.3,0.,.42));}gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,(fogNear>5.?fogNear-10.:fogNear)*mn*clamp(1.-vMist.z*.38,0.,1.3)*clamp(vMist.x*.07-.25,.18,1.));\n#endif';
  // no pass after the scene either: film grain and the closing contrast go here
  C.colorspace_fragment += `\n{vec3 q=gl_FragColor.rgb;q=mix(q,q*q*(3.-2.*q),.5);gl_FragColor.rgb=q+(${ign}-.5)*.022;}`;
}
// ---------- everything else ----------
const VERT = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', RAY = 'uniform sampler2D tDepth;uniform mat4 uInv;uniform vec2 uFull;vec3 at(vec2 u){u=(floor(u/uFull+.01)+.5)*uFull;vec4 q=uInv*vec4(vec3(u,texture2D(tDepth,u).r)*2.-1.,1.);return q.xyz/q.w;}\n';
export class AtmosPass extends Pass {
  constructor(scene, cam, sun) {
    super(); this.needsSwap = false; Object.assign(this, { scene, cam, sun, on: true }); const rt = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.full = rt({ samples: 4, depthBuffer: true }); this.full.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.a = rt(); this.b = rt(); this.lamps = [...Array(8)].map(() => new THREE.Vector4()); this.tone = [...Array(8)].map(() => new THREE.Vector3());
    // Half size: r = sunlight caught by the fog, g = how much shows through it, b = occlusion, a = lamplight caught by the fog
    this.half = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, uniforms: { tDepth: { value: this.full.depthTexture }, uInv: { value: new THREE.Matrix4() }, uFull: { value: new THREE.Vector2(1, 1) }, uDir: { value: new THREE.Vector3() }, uHero: { value: new THREE.Vector3() }, uScale: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2() }, uNoise, uFbm, uTime, tSun: { value: null }, uSun: { value: new THREE.Matrix4() }, uDense: { value: 1 }, uLamp: { value: this.lamps } },
      fragmentShader: `varying vec2 v;uniform vec3 uDir,uHero;uniform vec2 uScale,uPx;uniform float uTime,uDense;uniform sampler2D tSun;uniform mat4 uSun;uniform vec4 uLamp[8];\n#include <packing>\n${NOISE}${RAY}
void main(){vec3 P=at(v);vec2 g=floor(mod(gl_FragCoord.xy,4.));float j=fract((g.x+g.y*4.)*.4375);
vec3 a=at(v+vec2(uPx.x,0.))-P,b=P-at(v-vec2(uPx.x,0.)),c=at(v+vec2(0.,uPx.y))-P,d=P-at(v-vec2(0.,uPx.y));vec3 N=cross(dot(a,a)<dot(b,b)?a:b,dot(c,c)<dot(d,d)?c:d);N/=max(length(N),1e-6);
float o=0.;for(int i=0;i<14;i++){float k=(float(i)+j)/14.,an=float(i)*2.39996+j*6.2832;vec3 q=at(v+vec2(cos(an),sin(an))*uScale*(.06+1.15*k*k+.1*k))-P;float l=dot(q,q);o+=max(0.,dot(q,N)-.025-.004*l)/(l+.03)*max(0.,1.-l/2.4);}
float ao=pow(clamp(1.-o*.21,0.,1.),1.5);
float cl=smoothstep(.36,.6,fb((P.xz+uDir.xz*P.y)*.085+vec2(uTime*.022,uTime*.013))*.8+fb(P.xz*.23+uTime*.02)*.2),hr=length(P.xz-uHero.xz);ao*=mix(1.,mix(.34,1.,max(cl,.62*smoothstep(6.5,1.5,hr))),min(1.,uDense));
float S=0.,T=1.,L=0.;if(uDense>.01){float top=4.2,len=max(0.,(top-P.y)/max(.2,-uDir.y)),st=len/11.;for(int i=0;i<11;i++){vec3 p=P-uDir*st*(11.-float(i)-j);vec2 w=p.xz*.42+vec2(uTime*.11,uTime*-.07)+p.y*.25;float n=smoothstep(.3,.68,fb(w)*.7+fb(w*2.7+9.)*.3);float far=smoothstep(4.,15.,length(p.xz-uHero.xz));float den=uDense*n*exp(-max(p.y+.1,0.)*.72)*(.2+.8*far)*.085;
vec4 q=uSun*vec4(p,1.);q.xyz/=q.w;float lit=q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.?step(q.z-.002,unpackRGBAToDepth(texture2D(tSun,q.xy))):1.;float ab=T*den*st;S+=ab*lit*(.25+.75*cl);for(int k=0;k<8;k++){vec3 e=uLamp[k].xyz-p;L+=ab*uLamp[k].w/(.5+dot(e,e));}T*=exp(-den*st);}}
gl_FragColor=vec4(S,T,ao,L);if(!(dot(gl_FragColor,gl_FragColor)<1e6))gl_FragColor=vec4(0.,1.,1.,0.);}` });
    // The jitter repeats every four pixels, so a four by four average that respects depth removes it
    this.soft = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, uniforms: { t: { value: this.a.texture }, tDepth: this.half.uniforms.tDepth, uInv: this.half.uniforms.uInv, uFull: this.half.uniforms.uFull, uDir: this.half.uniforms.uDir, uPx: { value: new THREE.Vector2() } }, fragmentShader: `varying vec2 v;uniform sampler2D t;uniform vec3 uDir;uniform vec2 uPx;\n${RAY}
void main(){float z=texture2D(tDepth,v).r;vec4 s=vec4(0.);float w=0.;for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 u=v+(vec2(x,y)-1.5)*uPx;float k=1e-3+max(0.,1.-abs(texture2D(tDepth,u).r-z)*900.);s+=texture2D(t,u)*k;w+=k;}gl_FragColor=s/w;}` });
    this.join = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, uniforms: { tScene: { value: this.full.texture }, t: { value: this.b.texture }, tDepth: this.half.uniforms.tDepth, uPx: this.soft.uniforms.uPx, uOn: { value: 1 }, uSea, uTime, uInv: this.half.uniforms.uInv, uFull: this.half.uniforms.uFull, uHero: this.half.uniforms.uHero, uSunC: { value: new THREE.Color() }, uSky: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() } }, fragmentShader: `varying vec2 v;uniform sampler2D tScene,t;uniform vec2 uPx;uniform float uOn,uSea,uTime;uniform vec3 uSunC,uSky,uGlow,uHero;
${RAY}
// Sunlight bent by the waves far above: bright threads that cross and drift
float caus(vec2 q,float t){vec2 p=mod(q,6.28318)-250.,i=p;float c=1.;for(int n=0;n<4;n++){float k=t*(1.-3.5/float(n+1));i=p+vec2(cos(k-i.x)+sin(k+i.y),sin(k-i.y)+cos(k+i.x));c+=1./length(vec2(p.x/(sin(i.x+k)/.005),p.y/(cos(i.y+k)/.005)));}c=1.17-pow(c*.25,1.4);return min(1.6,pow(abs(c),8.));}
void main(){vec4 c=texture2D(tScene,v);if(!(dot(c,c)<1e8))c=vec4(0.,0.,0.,1.);if(uSea>.5){vec3 P=at(v);float ca=caus((P.xz+P.y*.4)*.78,uTime*.42+20.);if(!(ca<9.))ca=0.;c.rgb*=mix(vec3(.8,.88,.94),vec3(1.75,2.5,2.5),smoothstep(.04,1.,ca));c.rgb=mix(c.rgb,uSky*1.5,smoothstep(9.,30.,length(P.xz-uHero.xz))*.42);}if(uOn>.5){float z=texture2D(tDepth,v).r,w=0.;vec4 s=vec4(0.);for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 u=v+(vec2(x,y)-.5)*uPx;float k=1e-3+max(0.,1.-abs(texture2D(tDepth,u).r-z)*900.);s+=texture2D(t,u)*k;w+=k;}s/=w;
float l=dot(c.rgb,vec3(.3,.59,.11)),ao=mix(s.b,1.,smoothstep(.7,1.5,l)*.85);c.rgb*=mix(vec3(ao),vec3(ao*.9,ao*.98,ao*1.12),1.-ao);c.rgb=c.rgb*mix(s.g,1.,.25)+uSunC*s.r+uSky*(1.-s.g)+uGlow*s.a;}gl_FragColor=vec4(c.rgb,1.);}` });
    this.quad = new FullScreenQuad();
  }
  setSize(w, h) { this.full.setSize(w, h); const a = Math.max(1, w >> 1), b = Math.max(1, h >> 1); this.a.setSize(a, b); this.b.setSize(a, b); this.half.uniforms.uPx.value.set(1 / w, 1 / h); this.half.uniforms.uFull.value.set(1 / w, 1 / h); this.soft.uniforms.uPx.value.set(1 / a, 1 / b); this.h = h; this.w = w; }
  render(r, write, read) {
    r.setRenderTarget(this.full); r.clear(); r.render(this.scene, this.cam); const sm = this.sun.shadow, u = this.half.uniforms, on = this.on && !!sm.map, go = (m, t) => { this.quad.material = m; r.setRenderTarget(t); this.quad.render(r); };
    u.uInv.value.copy(this.cam.matrixWorld).multiply(this.cam.projectionMatrixInverse); if (on) { const c = this.cam, k = 1.05 / (c.top - c.bottom); c.getWorldDirection(u.uDir.value); u.uScale.value.set(k * this.h / this.w, k); u.tSun.value = sm.map.texture; u.uSun.value.copy(sm.matrix); go(this.half, this.a); go(this.soft, this.b); }
    this.join.uniforms.uOn.value = on ? 1 : 0; go(this.join, this.renderToScreen ? null : read);
  }
}
