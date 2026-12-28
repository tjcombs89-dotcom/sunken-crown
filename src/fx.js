// Particles, lightning, sword trails, ground effects, telegraphs and floating numbers. Each kind is one batched draw.
import * as THREE from 'three';
import { G, tide } from './state.js';
import { LITE } from './device.js';
import { NOISE, uTime, uNoise, uFbm } from './world.js';

const MAX = LITE ? 420 : 1100, P = new THREE.Vector3(), C = new THREE.Color();
const ps = [], dyn = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }; let pg, aP, aV, aC, scene, layer, head = 0, dens = 1;
export const setDensity = v => { dens = v; };
export const SOFT = 0, FIRE = 1, SMOKE = 2, SPARK = 3, SHARD = 4, ICE = 5, BUBBLE = 6;
const premult = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
export function initFx(sc, el) {
  scene = sc; layer = el; pg = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(2, 2); pg.index = q.index; pg.setAttribute('position', q.attributes.position); pg.setAttribute('aP', aP = dyn(MAX, 4)); pg.setAttribute('aV', aV = dyn(MAX, 4)); pg.setAttribute('aC', aC = dyn(MAX, 4)); pg.instanceCount = 0;
  const m = new THREE.Mesh(pg, new THREE.ShaderMaterial({ ...premult, uniforms: { uTime, uNoise, uFbm }, vertexShader: `attribute vec4 aP,aV,aC;varying vec2 u;varying vec3 c;varying float k,q,sd;
void main(){u=position.xy;q=aV.w;k=floor(aC.w+.001);sd=fract(aC.w);c=aC.rgb;vec4 mv=modelViewMatrix*vec4(aP.xyz,1.);float s=aP.w,a=sd*6.283;vec2 o=u;
if(k==1.)s*=.55+1.1*sin(min(1.,(1.-q)*1.5+.2)*1.7);else if(k==2.)s*=1.+(1.-q)*1.7;else if(k<4.)s*=q;else{s*=min(1.,q*4.);a+=(1.-q)*(sd-.5)*22.;}
if(k==3.){vec2 d=(modelViewMatrix*vec4(aV.xyz,0.)).xy;float l=length(d);d=l>.01?d/l:vec2(0.,1.);o=d*u.y*(1.+l*.32)+vec2(-d.y,d.x)*u.x*.42;}else if(k>0.&&k!=1.&&k<6.)o=mat2(cos(a),sin(a),-sin(a),cos(a))*u;
mv.xy+=o*s;gl_Position=projectionMatrix*mv;}`, fragmentShader: `varying vec2 u;varying vec3 c;varying float k,q,sd;uniform float uTime;` + NOISE + `void main(){float d=length(u),a;vec3 o=c;
if(k==0.)a=smoothstep(1.,.25,d);
else if(k==1.){vec2 w=vec2(u.x*(1.25+u.y*.6),u.y*.92+.08);float n=fb(vec2(w.x*2.1+sd*29.,w.y*1.2+sd*17.-uTime*2.4)),r=length(w),h=1.-r*1.12+(n-.5)*1.9-(1.-q)*.55;a=smoothstep(.02,.22,h)*smoothstep(1.,.72,d);float t=h*(.35+q*.85);o=mix(c*vec3(.5,.1,.05),c,smoothstep(.06,.34,t));o=mix(o,mix(c,vec3(1.,.9,.35),.8)*1.35,smoothstep(.36,.66,t));o=mix(o,vec3(1.,.97,.8)*1.6,smoothstep(.72,1.,t));}
else if(k==2.){float n=fb(u*1.3+sd*31.);a=smoothstep(1.,.15,d+(n-.5)*1.1)*.5*min(1.,q*1.6);o=c*(.7+n*.6);}
else if(k==3.){a=smoothstep(1.,.1,d);o=mix(c,vec3(1.,.98,.9)*1.5,smoothstep(.55,.0,d));}
else if(k==6.){float r=smoothstep(.55,.88,d)*smoothstep(1.,.92,d),w=smoothstep(.36,.05,length(u-vec2(-.34,.4)));a=max(max(r*.85,w),.14*step(d,.95))*min(1.,q*3.);o=mix(c,vec3(1.),max(w,r*.45));}
else{float e=abs(u.x)*(1.3+sd)+abs(u.y);if(e>1.)discard;a=min(1.,q*3.);o=k==4.?c*(.5+.7*step(0.,u.x*.6+u.y)):mix(c,vec3(.93,.99,1.)*1.2,.35+.6*step(0.,u.x));}
if(a<.01)discard;gl_FragColor=vec4(o,a);}` })); m.frustumCulled = false; m.renderOrder = 7; scene.add(m); for (let i = 0; i < MAX; i++) ps.push({ l: 0 });
  initLines(); initFlats(); initHostile(); { const m = tideRing(0, 0, 0xff2430); m.position.y = -50; setTimeout(() => scene.remove(m), 4000); }
}
export function puff(x, y, z, color, n = 8, sp = 5, o = {}) {
  if (tide.on) { const g = o.g ?? 8; if (!o.k && g > 5) o = { ...o, k: BUBBLE, g: -4, size: (o.size || .13) * 1.2, life: (o.life || .5) * 1.3 }; else if (g > 0) o = { ...o, g: g * .3, drag: Math.max(o.drag ?? 3, 3.4) }; }      // drops become bubbles, and what would fall drifts
  n *= dens; n = Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); C.set(color);
  for (let i = 0; i < n; i++) {
    const p = ps[head], a = o.dir != null ? o.dir + (Math.random() - .5) * (o.fan ?? .6) : Math.random() * 6.28, v = sp * (.3 + Math.random() * .7), L = (o.life || .5) * (.6 + Math.random() * .7), sh = o.k > 3 ? .7 + Math.random() * .5 : 1;
    p.x = x; p.y = y; p.z = z; p.vx = (o.dir != null ? Math.sin(a) : Math.cos(a)) * v; p.vz = (o.dir != null ? Math.cos(a) : Math.sin(a)) * v; p.vy = (o.up ?? 3) * (.2 + Math.random()); p.l = p.L = L; p.s = (o.size || .13) * 1.2 * (.6 + Math.random() * .8); p.g = o.g ?? 8; p.k = (o.k || 0) + Math.random() * .98; p.r = C.r * sh; p.gg = C.g * sh; p.b = C.b * sh; p.drag = o.drag ?? 3;
    if (o.ring) { p.x += Math.cos(a) * o.ring; p.z += Math.sin(a) * o.ring; if (o.inward) { p.vx = -Math.cos(a) * v; p.vz = -Math.sin(a) * v; } } if (o.spread) { const b = Math.random() * 6.28, r = Math.sqrt(Math.random()) * o.spread; p.x += Math.cos(b) * r; p.z += Math.sin(b) * r; }
    head = (head + 1) % MAX;
  }
}
// Under the sea a flame is a brief hot core inside a rush of boiling water
export const flames = (x, y, z, n, o = {}) => {
  const c = o.color || 0xff6a10, sp = o.sp ?? 1.2, s = o.size || .42; if (!tide.on) { puff(x, y, z, c, n, sp, { k: FIRE, size: .42, up: 3, g: -2.5, life: .5, ...o }); return; }
  puff(x, y, z, c, n * .2, sp, { ...o, k: FIRE, size: s * .55, up: (o.up ?? 3) * .5, g: -2, life: (o.life || .5) * .6 }); puff(x, y, z, c, n * .4, sp, { ...o, k: SPARK, size: s * .5, up: (o.up ?? 3) * .4, g: -1, life: (o.life || .5) * .7 }); puff(x, y, z, o.color ? 0xffc8c0 : 0xdcfbff, n * 1.5, sp * 1.2, { ...o, k: BUBBLE, size: s * .36, spread: (o.spread || 0) + s * .5, up: (o.up ?? 3) + 1, g: -4.5, life: (o.life || .5) * 1.5 }); puff(x, y + .1, z, 0xc8e8e6, n * .4, sp, { ...o, k: SMOKE, size: s * .95, up: (o.up ?? 3) * .8, g: -2, life: (o.life || .5) * 1.4 });
};
export const smoke = (x, y, z, n, color = 0x5a5048, o = {}) => puff(x, y, z, color, n, 1.6, { k: SMOKE, size: .5, up: 1.8, g: -.8, life: 1, ...o });
export const sparks = (x, y, z, color, n, sp = 9, o = {}) => puff(x, y, z, color, n, sp, { k: SPARK, size: .15, up: 5, g: 16, life: .38, drag: 1.5, ...o });

// ---------- lightning: jagged ribbons that re-strike a few times while they fade ----------
const SEG = LITE ? 420 : 900, VIEW = new THREE.Vector3(1, 1.28, 1).normalize(), A3 = new THREE.Vector3(), B3 = new THREE.Vector3(), N3 = new THREE.Vector3(); let lg, lp, ls, lc; const bolts = [];
function initLines() {
  lg = new THREE.BufferGeometry(); const f = (k) => { const a = new THREE.BufferAttribute(new Float32Array(SEG * 4 * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }; lg.setAttribute('position', lp = f(3)); lg.setAttribute('aS', ls = f(2)); lg.setAttribute('aC', lc = f(3)); const ix = new Uint16Array(SEG * 6); for (let i = 0; i < SEG; i++) ix.set([0, 1, 2, 2, 1, 3].map(v => v + i * 4), i * 6); lg.setIndex(new THREE.BufferAttribute(ix, 1)); lg.setDrawRange(0, 0);
  const m = new THREE.Mesh(lg, new THREE.ShaderMaterial({ ...premult, side: 2, vertexShader: 'attribute vec2 aS;attribute vec3 aC;varying vec2 s;varying vec3 c;void main(){s=aS;c=aC;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 s;varying vec3 c;void main(){float x=abs(s.x),k=smoothstep(.36,.14,x),g=pow(max(0.,1.-x),1.7);gl_FragColor=vec4(mix(c,mix(vec3(1.),c,step(c.g,.1)*.5)*1.7,k),max(k,g*.72)*s.y);}' })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
}
function jag(b) {
  const go = (a, c, n, amp) => { let pts = [a, c]; for (let d = 0; d < n; d++) { const o = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1]; o.push({ x: (p.x + q.x) / 2 + (Math.random() - .5) * amp, y: (p.y + q.y) / 2 + (Math.random() - .5) * amp, z: (p.z + q.z) / 2 + (Math.random() - .5) * amp }, q); } pts = o; amp *= .52; } return pts; };
  const L = Math.hypot(b.b.x - b.a.x, b.b.y - b.a.y, b.b.z - b.a.z), main = go(b.a, b.b, L > 9 ? 5 : L > 4 ? 4 : 3, Math.min(3, L * .34)); b.lines = [[main, b.w]]; for (let k = 0; k < b.fork; k++) { const i = 1 + Math.floor(Math.random() * (main.length - 2)), p = main[i], r = L * .28 * Math.random() + .5, e = { x: p.x + (Math.random() - .5) * r * 2, y: Math.max(.1, p.y - Math.random() * r), z: p.z + (Math.random() - .5) * r * 2 }; b.lines.push([go(p, e, 2, r * .5), b.w * .5]); } b.j = .05;
}
// Under the sea: no spark crosses salt water, so the same blow travels as sound, a line of rings that swell and crack
function pulse(a, b, color, o) { const w = (o.w || .3) * 3.6, L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.min(3, 1 + Math.floor(L / 2.4)), col = new THREE.Color(color).g < .1 ? color : 0x7fe8f0; for (let k = 1; k <= n; k++) { const q = k / n; wave(a.x + (b.x - a.x) * q, a.z + (b.z - a.z) * q, w * (.6 + q * .7), col, .2 + q * .14); } for (let k = 0; k < 4 + L * 1.5; k++) { const q = Math.random(); puff(a.x + (b.x - a.x) * q, (a.y ?? 1.1) + ((b.y ?? 1.1) - (a.y ?? 1.1)) * q, a.z + (b.z - a.z) * q, 0xd4f8ff, 1, .8, { k: BUBBLE, size: .15, up: 1, g: -4, life: .5 }); } }
export function bolt(a, b, color = 0x2a78ff, o = {}) { if (tide.on) { pulse(a, b, color, o); return; } if (bolts.length > 40) bolts.shift(); const q = { a: { x: a.x, y: a.y ?? 1.1, z: a.z }, b: { x: b.x, y: b.y ?? 1.1, z: b.z }, c: new THREE.Color(color), w: o.w || .3, fork: o.fork ?? 1, t: o.t || .22, T: o.t || .22 }; jag(q); bolts.push(q); sparks(q.b.x, q.b.y, q.b.z, q.c.g < .1 ? 0xff7060 : 0x70b0ff, 4, 7); }
function drawBolts(dt) {
  let n = 0; for (let i = bolts.length; i--;) { const b = bolts[i]; b.t -= dt; if (b.t <= 0) { bolts.splice(i, 1); continue; } if ((b.j -= dt) <= 0) jag(b); const al = Math.min(1, b.t / b.T * 1.6) * (.7 + Math.random() * .3);
    for (const [pts, w] of b.lines) for (let k = 0; k < pts.length - 1 && n < SEG; k++, n++) { const p = pts[k], q = pts[k + 1]; A3.set(q.x - p.x, q.y - p.y, q.z - p.z); N3.crossVectors(VIEW, A3).normalize().multiplyScalar(w); A3.multiplyScalar(.08); const v = n * 4; for (let e = 0; e < 4; e++) { const s = e & 1 ? 1 : -1, r = e < 2 ? p : q, x = e < 2 ? -1 : 1; lp.setXYZ(v + e, r.x + N3.x * s + A3.x * x, r.y + N3.y * s + A3.y * x, r.z + N3.z * s + A3.z * x); ls.setXY(v + e, s, al); lc.setXYZ(v + e, b.c.r, b.c.g, b.c.b); } } }
  lg.setDrawRange(0, n * 6); if (n) for (const a of [lp, ls, lc]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4 * a.itemSize); a.needsUpdate = true; }
}

// ---------- trails and ground effects, drawn from small pools ----------
const trails = [], foeTrails = [], flats = [], take = l => l.find(m => !m.visible) || l.reduce((a, b) => a.userData.t < b.userData.t ? a : b);
export const WAVE = 0, EMBER = 1, FROST = 2, VENOM = 3, SPLASH = 4, BOIL = 5;
function initFlats() {
  const tg = new THREE.PlaneGeometry(1, 1, 44, 1), fg = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), add = (l, g, m, ro) => { const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.renderOrder = ro; o.userData.t = 0; scene.add(o); l.push(o); };
  for (let i = 0; i < 18; i++) add(i < 10 ? trails : foeTrails, tg, new THREE.ShaderMaterial({ ...premult, side: 2, uniforms: { uTime, uNoise, uFbm, arc: { value: 1 }, dir: { value: 1 }, rng: { value: 1 }, inn: { value: .3 }, h: { value: 0 }, f: { value: 1 }, c: { value: new THREE.Color() }, rag: { value: 0 }, sd: { value: 0 } }, vertexShader: 'uniform float arc,dir,rng,inn;varying vec2 u;void main(){u=uv;float a=(uv.x-.5)*arc*dir,r=mix(inn,1.,uv.y)*rng;gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(a)*r,.12*sin(uv.x*3.14),cos(a)*r,1.);}', fragmentShader: 'varying vec2 u;uniform float h,f,rag,uTime,sd;uniform vec3 c;' + NOISE + 'void main(){float t=h-u.x;if(t<0.)discard;float soft=smoothstep(0.,.05,t),n=fb(vec2(u.y*7.+sd,u.x*2.2-uTime*1.5)),m=fb(vec2(u.y*3.+sd*3.,u.x*6.-uTime*3.)),tr=exp(-t*2.6),body=smoothstep(.02,.75,u.y)*smoothstep(1.,.95,u.y),a=tr*body*(.35+n*1.1);a*=mix(1.,smoothstep(.3,.62,m+tr*.3-(1.-u.y)*.15),rag);float edge=smoothstep(.72,.86,u.y)*smoothstep(1.,.9,u.y)*tr,lead=smoothstep(.2,.05,t)*smoothstep(0.,.05,t)*body;vec3 o=mix(c*vec3(.7,.55,.6),c,clamp(n*1.4*tr,0.,1.));o=mix(o,mix(c,vec3(1.),step(.1,c.g)*.5+.3)*1.5,clamp(edge*.9+lead*.45,0.,1.));gl_FragColor=vec4(o,clamp(a+edge*.75+lead*.3,0.,1.)*f*soft);}' }), 6);
  for (let i = 0; i < 34; i++) add(flats, fg, new THREE.ShaderMaterial({ ...premult, uniforms: { uTime, uNoise, uFbm, k: { value: 0 }, q: { value: 0 }, f: { value: 1 }, c: { value: new THREE.Color() }, sd: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float k,q,f,uTime,sd;uniform vec3 c;' + NOISE + `void main(){float d=length(u),a=0.,an=atan(u.y,u.x);if(d>1.)discard;vec3 o=c;
if(k==0.||k==4.){float r=(1.-(1.-q)*(1.-q))*.97,n=fb(vec2(cos(an),sin(an))*(k==0.?2.2:4.)+sd),t=r-d+(n-.5)*(k==0.?.1:.2);a=(smoothstep(0.,.03,t)*exp(-max(t,0.)*(k==0.?11.:6.)))*(1.-q)*(1.-q*.3)*1.25;o=mix(c,mix(c,vec3(1.),.8)*1.4,smoothstep(.1,.0,abs(t-.035)));}
else if(k==1.){float n=fb(u*2.6+vec2(sd,-uTime*.7)),m=fb(u*5.+sd*3.+uTime*.4),h=1.-d+(n-.5)*.9;a=smoothstep(.1,.45,h);float t=smoothstep(.35,.7,m)*smoothstep(.2,.7,h);o=mix(vec3(.055,.03,.022),c,t);o=mix(o,vec3(1.,.85,.4)*1.6,smoothstep(.62,.8,m)*t);a*=.62+t*.38;}
else if(k==2.){float n=fb(u*2.+sd),v=abs(fb(u*3.4+sd*2.)-.5),h=1.-d+(n-.5)*.55;a=smoothstep(.05,.25,h)*.62;o=mix(c,vec3(.92,.98,1.)*1.2,smoothstep(.05,.0,v)*.9+smoothstep(.22,.06,h)*.6);a=max(a,smoothstep(.03,0.,v)*smoothstep(.05,.2,h)*.9);}
else if(k==5.){float n=fb(u*3.+vec2(sd,uTime*.5)),v=abs(fb(u*6.-vec2(uTime*.6,sd*2.))-.5),h=1.-d+(n-.5)*.8;a=smoothstep(.08,.42,h)*.72;o=mix(vec3(.42,.66,.68)*(.45+n*.7),c,smoothstep(.62,.95,h+(n-.5)*.7)*.8);o=mix(o,vec3(.94,1.,1.)*1.15,smoothstep(.06,.0,v)*.75);}
else{float n=fb(u*1.7+vec2(uTime*.22,sd-uTime*.16)),m=fb(u*3.6-vec2(uTime*.3,sd)),h=1.-d*1.05+(n-.5)*.8;a=smoothstep(.0,.6,h)*(.35+m*.65);o=mix(c*.35,mix(c,vec3(.9,1.,.4),.35),smoothstep(.35,.72,m));}
gl_FragColor=vec4(o,clamp(a,0.,1.)*f);}` }), 3);
}
export function flatFx(kind, x, z, r, color, t, o = {}) { if (tide.on && kind === EMBER) kind = BOIL; const m = take(flats), u = m.material.uniforms; u.k.value = kind; u.c.value.set(color); u.sd.value = Math.random() * 20; u.q.value = 0; m.position.set(x, o.y ?? (kind === WAVE || kind === SPLASH ? .25 : .06 + Math.random() * .02), z); m.scale.setScalar(kind === WAVE || kind === SPLASH ? r * 1.04 : r * 1.15); m.userData = { t, T: t, k: kind }; m.visible = true; return m; }
const planeG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, .5), teleG = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const flat = (color, opacity, add) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: 2, blending: THREE.NormalBlending, toneMapped: !add });
// ---------- enemy warnings: heat gathers in the floor behind a burning edge, and the strike lands when it reaches the rim ----------
const HOT = `vec3 hot(vec3 c,float t){vec3 o=mix(c*vec3(.34,.12,.14),c,smoothstep(.05,.45,t));o=mix(o,mix(c,vec3(1.,.72,.35),.7)*1.3,smoothstep(.45,.75,t));return mix(o,vec3(1.,.95,.82)*1.6,smoothstep(.78,1.,t));}`;
const telePool = []; let lift = 0;
const teleMat = () => new THREE.ShaderMaterial({ ...premult, uniforms: { uTime, uNoise, uFbm, q: { value: 0 }, sz: { value: new THREE.Vector2(1, 1) }, ln: { value: 0 }, c: { value: new THREE.Color() }, sd: { value: 0 } }, vertexShader: 'uniform vec2 sz;varying vec2 u;void main(){u=position.xz*sz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;uniform float q,uTime,ln,sd;uniform vec2 sz;uniform vec3 c;' + NOISE + HOT + `void main(){float n=fb(u*.62+vec2(sd,-uTime*.32)),m=fb(u*1.25+vec2(uTime*.2,sd*3.)),e,fr;
if(ln>.5){e=min(sz.x-abs(u.x),sz.y-abs(u.y));fr=(q*2.-1.)*sz.y-u.y;}else{float d=length(u);e=sz.x-d;fr=q*sz.x-d;}
if(e<0.)discard;float w=(n-.5)*.34,rim=smoothstep(.13,.05,abs(e-.09))+smoothstep(.75+w,.0,e)*.38,in1=smoothstep(-.06,.05,fr+w),front=smoothstep(.34,.0,abs(fr+w))*step(.02,q),vein=smoothstep(.055,.0,abs(m-.5))*smoothstep(.35,.6,n);
float ch=ln>.5?smoothstep(.1,.0,abs(fract((u.y-abs(u.x)*.8)*.42-uTime*1.6)-.5)-.13)*.3:0.;
float heat=clamp(rim*.34+front*.5+vein*in1*(.45+q*.5)+ch*.7,0.,1.),a=clamp(.17+in1*(.2+q*.14+(n-.5)*.35)+rim*.8+front*.5+vein*in1*.55+ch,0.,.96);gl_FragColor=vec4(hot(c,.24+heat*.72),a*smoothstep(0.,.05,e));}` });
// Warning shape on the floor that fills up, then calls fn. Cancelled when its owner dies or is stunned. tick(t, q) runs while it fills.
export function telegraph(o) {
  let g = telePool.find(m => !m.visible); if (!g) { g = new THREE.Mesh(teleG, teleMat()); g.frustumCulled = false; g.renderOrder = 2; scene.add(g); telePool.push(g); }
  const u = g.material.uniforms, w = o.line ? o.w / 2 : o.r, l = o.line ? o.line / 2 : o.r; lift = (lift + .004) % .04; g.position.set(o.x + (o.line ? Math.sin(o.ang) * l : 0), .06 + lift, o.z + (o.line ? Math.cos(o.ang) * l : 0)); g.rotation.y = o.line ? o.ang : 0; g.scale.set(w, 1, l); u.sz.value.set(w, l); u.ln.value = o.line ? 1 : 0; u.q.value = 0; u.sd.value = Math.random() * 20; u.c.value.set(o.color || 0xf01838); g.visible = true;
  const t = { ...o, g, el: 0 }; G.teles.push(t); return t;
}
const kill = g => { g.visible = false; };
export function cancelTeles(owner) { G.teles = G.teles.filter(t => t.owner !== owner || (kill(t.g), false)); }

// ---------- enemy shots: white-hot heads with a torn tail, all in one draw ----------
const SHOTS = 500, HK = { spark: 0, song: 1, ember: 2 }; let hg, hP, hD, hC, hn = 0;
function initHostile() {
  hg = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(2, 2); hg.index = q.index; hg.setAttribute('position', q.attributes.position); hg.setAttribute('aP', hP = dyn(SHOTS, 4)); hg.setAttribute('aD', hD = dyn(SHOTS, 4)); hg.setAttribute('aC', hC = dyn(SHOTS, 3)); hg.instanceCount = 0;
  const m = new THREE.Mesh(hg, new THREE.ShaderMaterial({ ...premult, uniforms: { uTime, uNoise, uFbm }, vertexShader: `attribute vec4 aP,aD;attribute vec3 aC;varying vec2 u;varying vec3 c;varying float k,sd;
void main(){k=aD.z;sd=aD.w;c=aC;vec4 mv=modelViewMatrix*vec4(aP.xyz,1.);vec2 d=(modelViewMatrix*vec4(aD.x,0.,aD.y,0.)).xy;d=normalize(d+vec2(1e-5));u=vec2(position.x*1.9,position.y*2.9-1.);mv.xy+=(d*u.y+vec2(d.y,-d.x)*u.x)*aP.w;gl_Position=projectionMatrix*mv;}`, fragmentShader: 'varying vec2 u;varying vec3 c;varying float k,sd;uniform float uTime;' + NOISE + HOT + `void main(){float n=fb(vec2(u.x*1.5+sd*19.,u.y*.8+uTime*(k==1.?1.6:3.4)+sd*7.)),d=length(u),back=max(0.,-u.y),h,core;
if(k==1.){float r=length(u-vec2(0.,-.75)),an=abs(atan(u.x,u.y+.75));h=smoothstep(.42,.0,abs(r-1.35)+(n-.5)*.22)*smoothstep(1.35,.5,an);float e=smoothstep(.3,.0,abs(r-.72)+(n-.5)*.25)*smoothstep(1.1,.35,an)*.6;core=smoothstep(.13,.02,abs(r-1.38))*smoothstep(1.1,.4,an);h=max(h,e);}
else{float w=mix(1.,.16,smoothstep(0.,3.4,back)),r=length(vec2(u.x/w,max(u.y,0.)*1.08));h=(1.08-r*.82+(n-.5)*(.55+back*.75))*smoothstep(3.7,.3,back);core=smoothstep(.66,.26,d);if(k==0.){float an=atan(u.y,u.x),z=abs(vn(vec2(an*2.2+sd*9.,floor(uTime*18.)*.7+sd*5.))-.5);h=max(h,smoothstep(.09,.0,z)*smoothstep(1.75,.7,d)*.75);}}
float halo=smoothstep(1.85,.3,d)*.34,b=smoothstep(.12,.5,h),a=max(b,halo);if(a<.012)discard;vec3 o=mix(c*vec3(.5,.16,.2),hot(c,clamp(h*.72,0.,.78)),b);o=mix(o,vec3(1.,.96,.88)*1.75,core);gl_FragColor=vec4(o,max(a,core));}` })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
}
export function hostile(s) { if (hn >= SHOTS) return; const i = hn++, j = i * 4; hP.array[j] = s.x; hP.array[j + 1] = 1; hP.array[j + 2] = s.z; hP.array[j + 3] = s.r * (s.look === 'song' ? 1.35 : 1.05); hD.array[j] = Math.sin(s.ang); hD.array[j + 1] = Math.cos(s.ang); hD.array[j + 2] = HK[s.look] || 0; hD.array[j + 3] = s.sd ??= Math.random(); C.set(s.color); hC.array[i * 3] = C.r; hC.array[i * 3 + 1] = C.g; hC.array[i * 3 + 2] = C.b; }
export function endHostile() { hg.instanceCount = hn; if (hn) for (const a of [hP, hD, hC]) { a.clearUpdateRanges(); a.addUpdateRange(0, hn * a.itemSize); a.needsUpdate = true; } hn = 0; }

// ---------- the travelling ring: a low wall of fire that rolls outward ----------
const tideG = (() => { const n = 96, p = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j < 4; j++) p.push(i / n, j, 0); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; ix.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; })();
export function tideRing(x, z, color, life) {
  const m = new THREE.Mesh(tideG, new THREE.ShaderMaterial({ ...premult, side: 2, uniforms: { uTime, uNoise, uFbm, rad: { value: 1 }, f: { value: 1 }, c: { value: new THREE.Color(color) } }, vertexShader: 'uniform float rad;varying vec2 u;varying float an;void main(){an=position.x*6.28318;float j=position.y;u=vec2(position.x,j<.5?-1.:j<1.5?0.:j<2.5?.35:1.);float r=j<.5?max(0.,rad-2.1):j<2.5?rad:rad-.35,y=j<.5?.06:j<1.5?.07:j<2.5?.55:1.7;gl_Position=projectionMatrix*modelViewMatrix*vec4(sin(an)*r,y,cos(an)*r,1.);}', fragmentShader: 'varying vec2 u;varying float an;uniform float rad,f,uTime;uniform vec3 c;' + NOISE + HOT + 'void main(){vec2 q=vec2(sin(an),cos(an))*rad;float a,t;if(u.y<0.){float n=fb(q*(1.+u.y*.25)*.9+uTime*.3);t=.2+.36*smoothstep(-.35,.0,u.y);a=smoothstep(-1.,0.,u.y)*(.25+n*.75);}else{float n=fb(vec2(q.x*.75+q.y*.55,q.y*.75-q.x*.55)*1.3+vec2(0.,-uTime*1.4)-vec2(0.,u.y*.9)),h=1.02-u.y*1.05+(n-.5)*1.25;a=smoothstep(.08,.42,h);t=h*.66;}gl_FragColor=vec4(hot(c,clamp(t,0.,1.)),clamp(a*f,0.,1.));}' })); m.frustumCulled = false; m.renderOrder = 6; m.position.set(x, 0, z); m.userData.life = life; scene.add(m); return m;
}
const fades = [];
// A blade trail that follows the swing round. rag tears it up, for fire and lightning.
export function slash(x, z, ang, range, arc, color, dir = 1, o = {}) { const m = o.foe ? foeTrails.find(q => !q.visible) : take(trails); if (!m) return; const u = m.material.uniforms; u.arc.value = arc; u.dir.value = dir; u.rng.value = range; u.inn.value = o.inner ?? .28; u.c.value.set(color); u.rag.value = o.rag || 0; u.sd.value = Math.random() * 20; u.h.value = 0; m.position.set(x, o.y ?? .95, z); m.rotation.y = ang; m.userData = { t: o.t || .34, T: o.t || .34, follow: o.follow }; m.visible = true; }
export const wave = (x, z, r, color, t = .4) => flatFx(WAVE, x, z, r, color, t * 1.25);
export function streak(x0, z0, x1, z1, color) { const m = new THREE.Mesh(planeG, flat(color, .4, true)); m.position.set(x0, .8, z0); m.rotation.y = Math.atan2(x1 - x0, z1 - z0); m.scale.set(.9, 1, Math.hypot(x1 - x0, z1 - z0)); scene.add(m); fades.push({ m, t: .25, T: .25, o: .4 }); }

const nums = [];
const STYLE = { '': ['#fffaf0', 15], crit: ['#ffc83a', 22], spell: ['#8fe9ff', 14], ow: ['#ff4b3a', 22], heal: ['#8fd07a', 18], ven: ['#b6f03c', 14], blast: ['#ff9a3c', 20] };
export function number(x, y, z, text, cls = '') { if (nums.length > 70) nums.shift(); nums.push({ x: x + (Math.random() - .5) * .8, y, z, t: .65, text: String(text), s: STYLE[cls] }); }
export function clearFx() { G.teles.forEach(t => kill(t.g)); G.teles = []; fades.forEach(f => { scene.remove(f.m); }); fades.length = 0; nums.length = bolts.length = 0; ps.forEach(p => { p.l = 0; }); for (const m of [...trails, ...foeTrails, ...flats]) { m.visible = false; m.userData.t = 0; }
  for (const m of [trails[0], flats[0]]) { m.position.y = -50; m.userData = { t: .1, T: .1, k: 0 }; m.visible = true; }      // drawn once out of sight, so the first blow does not wait for its shader
  telegraph({ x: 0, z: 0, r: .1, time: .1, fn() {} }).g.position.y = -50;
  }

export function updateTeles(dt) {
  const due = [];
  G.teles = G.teles.filter(t => { t.el += dt; const q = Math.min(1, t.el / t.time); t.g.material.uniforms.q.value = q; if (q < 1) { t.tick?.(t, q, dt); return true; } kill(t.g); due.push(t); return false; });
  for (const t of due) t.fn(t);
}
export function updateFx(dt, cam, W, H) {
  let n = 0; const p4 = aP.array, v4 = aV.array, c4 = aC.array;
  for (const p of ps) { if (p.l <= 0) continue; p.l -= dt; if (p.l <= 0) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < .05) { p.y = .05; p.vy *= -.35; } p.vy -= p.g * dt; const f = Math.exp(-p.drag * dt), i = n++ * 4; p.vx *= f; p.vz *= f;
    p4[i] = p.x; p4[i + 1] = p.y; p4[i + 2] = p.z; p4[i + 3] = p.s; v4[i] = p.vx; v4[i + 1] = p.vy; v4[i + 2] = p.vz; v4[i + 3] = p.l / p.L; c4[i] = p.r; c4[i + 1] = p.gg; c4[i + 2] = p.b; c4[i + 3] = p.k; }
  pg.instanceCount = n; if (n) for (const a of [aP, aV, aC]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  drawBolts(dt);
  for (const l of [trails, foeTrails]) for (const m of l) if (m.visible) { const d = m.userData, u = m.material.uniforms; d.t -= dt; const q = 1 - d.t / d.T; u.h.value = 1.05 * Math.min(1, 1 - (1 - Math.min(1, q / .5)) ** 2) + Math.max(0, q - .5) * .9; u.f.value = Math.min(1, d.t / d.T * 2.4); if (d.follow) { m.position.x = d.follow.x; m.position.z = d.follow.z; } if (d.t <= 0) m.visible = false; }
  for (const m of flats) if (m.visible) { const d = m.userData, u = m.material.uniforms; d.t -= dt; u.q.value = 1 - d.t / d.T; u.f.value = d.k === WAVE || d.k === SPLASH ? 1 : Math.min(1, d.t * 2.5, (d.T - d.t) * 5); if (d.t <= 0) m.visible = false; }
  for (let i = fades.length; i--;) { const f = fades[i]; f.t -= dt; const q = Math.max(0, f.t / f.T); f.m.material.opacity = f.o * q; if (f.r) f.m.scale.setScalar(f.r * (1 - q * q * .9)); if (f.spin) f.m.rotation.y += f.spin * dt; if (f.t <= 0) { scene.remove(f.m); f.m.material.dispose(); if (f.own) f.m.geometry.dispose(); fades.splice(i, 1); } }
  layer.clearRect(0, 0, W, H); layer.textAlign = 'center'; layer.lineWidth = 3; layer.strokeStyle = 'rgba(16,32,54,.9)';
  for (let i = nums.length; i--;) { const n = nums[i]; n.t -= dt; n.y += dt * 2; if (n.t <= 0) { nums.splice(i, 1); continue; } P.set(n.x, n.y, n.z).project(cam); const x = (P.x + 1) / 2 * W, y = (1 - P.y) / 2 * H; layer.globalAlpha = Math.min(1, n.t * 4); layer.font = `700 ${n.s[1]}px "Alegreya Sans",sans-serif`; layer.strokeText(n.text, x, y); layer.fillStyle = n.s[0]; layer.fillText(n.text, x, y); }
  layer.globalAlpha = 1;
}
