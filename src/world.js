// Hall layout, marble shaders, collision and pathfinding.
import * as THREE from 'three';
import { LITE } from './device.js';
import { GRUNGE, uGrunge } from './grunge.js';
import { softBox, roundBox, rock, warp, bevel, crystal } from './form.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, T, N, rnd, ri, pick, seed } from './state.js';
import { HALLS, HUB, HUB_SEA, HALF as HALVES, sunk, HEROES } from './data.js';
import * as Reef from './reef.js';
import { bake } from './models.js';
import { PLANS, HUBPLAN, shore, lawn, track, furnish, polar } from './plan.js';
import * as City from './city.js';

export const wx = i => (i - N / 2) * T;
export const ti = x => Math.round(x / T + N / 2);
const id = (i, j) => j * N + i;

const K = 3, FW = N * T * K, HALF = N * T / 2;      // the baked ground field: K samples per unit
export const shoreAt = (x, z, F = G.level.sd) => { const u = Math.max(0, Math.min(FW - 1.01, (x + HALF) * K - .5)), v = Math.max(0, Math.min(FW - 1.01, (z + HALF) * K - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * FW + i; return (F[k] * (1 - a) + F[k + 1] * a) * (1 - b) + (F[k + FW] * (1 - a) + F[k + FW + 1] * a) * b; };
export function generate(hall, sd) {
  seed(sd); const biome = hall < 0 ? sunk(G.meta) ? HUB_SEA : HUB : HALLS[hall], plan = hall < 0 ? HUBPLAN : PLANS[hall % HALVES]; plan.gate = biome.gate; const L = { hall, plan, biome, grid: new Uint8Array(N * N), block: new Uint8Array(N * N), flow: new Int16Array(N * N), sd: new Float32Array(FW * FW), near: new Map(), lamps: [], chests: [], spin: [], float: [], pots: [], steam: plan.holes.filter(h => h.hot), heroes: [] };
  for (let v = 0; v < FW; v++) for (let u = 0; u < FW; u++) L.sd[v * FW + u] = shore(plan, (u + .5) / K - HALF, (v + .5) / K - HALF)[0];
  const at = (x, z) => shoreAt(x, z, L.sd), clear = (x, z, r, l) => at(x, z) > r + .75 && Math.hypot(x, z + 6) > 5 + r && l.every(o => Math.hypot(o.x - x, o.z - z) > o.r + r + 1.5);
  L.obst = furnish(plan, clear); if (biome.sea) for (const o of L.obst) { if (o.kind === 'brazier') o.kind = 'lamp'; else if (o.kind === 'tent' && rnd() < .7) o.kind = 'ruin'; else if (o.kind === 'tree' || o.kind === 'cypress') { o.bed = o.kind === 'tree'; o.kind = 'kelp'; } }      // no fires, cloth or leaves on the sea floor
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (i && j && i < N - 1 && j < N - 1 && at(wx(i), wx(j)) > 1.15) L.grid[id(i, j)] = 1;
  for (const o of L.obst) { if (o.kind === 'lamp') L.lamps.push(o); if (!o.r) continue; const m = Math.ceil((o.r + 3) / T), ci = ti(o.x), cj = ti(o.z); for (let j = cj - m; j <= cj + m; j++) for (let i = ci - m; i <= ci + m; i++) { const d = Math.hypot(wx(i) - o.x, wx(j) - o.z), k = id(i, j); if (d < o.r + 3) L.near.has(k) ? L.near.get(k).push(o) : L.near.set(k, [o]); if (d < o.r + .4) L.block[k] = 1; } }
  for (let t = 0; plan.R && L.chests.length < 7 && t < 2500; t++) { const p = { x: (rnd() * 2 - 1) * 90, z: (rnd() * 2 - 1) * 90 }; if (Math.hypot(p.x, p.z) > 20 && clear(p.x, p.z, 1.6, L.obst) && L.chests.every(o => Math.hypot(o.x - p.x, o.z - p.z) > 20)) L.chests.push(p); }
  return L;
}

// ---------- materials ----------
export const uTime = { value: 0 }, uAir = { value: 0 }, uQuake = { value: 0 }, uHero = { value: new THREE.Vector3() }, uSea = { value: 0 }, uDry = { value: 0 };   // uSea: 1 = on the sea floor. Heroes take uDry, so the sea never tarnishes them. uAir: 1 = seen from the clouds
const cache = new Map(); export const env = { map: null };      // figures and gilding reflect more sky than the stones around them
// Surface detail for props and creatures: tarnished, hammered metal; worn cloth and wood; pored skin and cracked stone. All of it comes from the maps in grunge.js.
export const DETAIL = { head: GRUNGE + `#define GP vO
#ifndef DK
#define DK 1.
#endif
uniform float uSea;varying vec3 vO;float sH=0.,dM,dR;
`, color: `dM=DM;dR=DR;{vec3 fc=cross(dFdx(vO),dFdy(vO));
if(dM>.4){vec2 g=grunge(vO,fc,1.,.62,.85);float pt=max(smoothstep(.66,.42,g.x),uSea*smoothstep(1.,.5,g.x));diffuseColor.rgb*=.42+g.x*.78;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.1,.27,.22),pt*(.4+.38*uSea));dR+=(g.y-.38)*.8;dM-=pt*.4;}
else if(dR>.8){vec2 g=grunge(vO,fc,2.,.5,1.1);diffuseColor.rgb*=.38+g.x*.9;dR+=(g.y-.74)*.7;}
else{vec2 g=grunge(vO,fc,0.,.42,.95*DK);diffuseColor.rgb*=mix(1.,.34+g.x*1.02,DK);dR+=(g.y-.55)*.75*DK;}}
` };
// Give any standard material that treatment, on top of whatever else it does
export function detail(m, sea = uSea) {
  const own = m.onBeforeCompile, key = m.customProgramCacheKey; m.onBeforeCompile = (s, r) => { own?.call(m, s, r); s.uniforms.uGrunge = uGrunge; s.uniforms.uSea = sea; s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
vO=vec3(length(modelMatrix[0].xyz),length(modelMatrix[1].xyz),length(modelMatrix[2].xyz));
#ifdef USE_INSTANCING
vO*=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vO=vO*position+instanceMatrix[3].xyz*.37;
#else
vO*=position;
#endif`);
    s.fragmentShader = '#define DM metalness\n#define DR roughness\n' + DETAIL.head + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + DETAIL.color).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(dR,.08,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=dM;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP); };
  m.customProgramCacheKey = () => 'detail' + (own ? own.toString().length + key.call(m).length : ''); return m;
}
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o); if (cache.has(k)) return cache.get(k); const m = new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: 0, ...o }); cache.set(k, m); if (o.metalness > .4) { m.envMap = env.map; m.envMapIntensity = .8; } if (o.emissive || o.transparent) return m;
  return detail(m, uDry);
}
export const glow = (color, i = 1.6) => mat(color, { emissive: color, emissiveIntensity: i });
// Value noise comes from a small table: one texture read per octave in place of four hashes, on every pixel of stone.
const noiseMap = (() => { const n = 256, d = new Uint8Array(n * n); let k = 48271; for (let i = 0; i < d.length; i++) { k = k * 16807 % 2147483647; d[i] = k >> 8 & 255; } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
export const uNoise = { value: noiseMap };
// Four octaves of it, layered once at load. Repeats every 32 units; half floats keep the hairline cracks smooth.
export const uFbm = { value: (() => { const n = 1024, sum = new Float32Array(n * n), src = noiseMap.image.data; [[32, .5, 0], [67, .27, 7], [138, .15, 93], [291, .08, 151]].forEach(([c, amp, o]) => { const at = new Int32Array(n), nx = new Int32Array(n), w = new Float32Array(n); for (let i = 0; i < n; i++) { const q = (i + .5) / n * c, k = Math.floor(q), f = q - k; at[i] = k; nx[i] = (k + 1) % c; w[i] = f * f * (3 - 2 * f); } const cell = (x, y) => src[(y * 7 + o & 255) * 256 + (x + o + (y >> 5) * 31 + (x >> 8) * 77 & 255)] / 255; const row = [new Float32Array(c), new Float32Array(c)]; let last = -1; for (let j = 0; j < n; j++) { if (at[j] !== last) { last = at[j]; for (let x = 0; x < c; x++) { row[0][x] = cell(x, last); row[1][x] = cell(x, nx[j]); } } const v = w[j]; for (let i = 0; i < n; i++) { const a = at[i], b = nx[i], u = w[i], p = row[0][a] + (row[0][b] - row[0][a]) * u, q = row[1][a] + (row[1][b] - row[1][a]) * u; sum[j * n + i] += (p + (q - p) * v) * amp; } } }); const d = new Uint16Array(n * n); for (let i = 0; i < d.length; i++) d[i] = THREE.DataUtils.toHalfFloat(sum[i]); const t = new THREE.DataTexture(d, n, n, THREE.RedFormat, THREE.HalfFloatType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })() };
export const NOISE = `uniform highp sampler2D uNoise,uFbm;float h2(vec2 p){p=fract(p*vec2(.1031,.1030)+.17);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*97.);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return texture2D(uNoise,(i+f+.5)/256.).r;}
float fb(vec2 p){return texture2D(uFbm,p/32.).r;}
`;
export const BUMP = `vec3 bsx=dFdx(-vViewPosition),bsy=dFdy(-vViewPosition);if(!(dot(normal,normal)>.5&&dot(normal,normal)<2.)){vec3 bf=cross(bsx,bsy);normal=dot(bf,bf)>1e-20?normalize(bf):vec3(0.,0.,1.);}vec3 bR1=cross(bsy,normal),bR2=cross(normal,bsx);float bd=dot(bsx,bR1)*faceDirection;vec3 bn=abs(bd)*normal-sign(bd)*((dFdx(sH)+dot(sN,dFdx(GP)))*bR1+(dFdy(sH)+dot(sN,dFdy(GP)))*bR2);float bnl=dot(bn,bn);if(bnl>1e-16&&bnl<1e8)normal=bn*inversesqrt(bnl);`;
// Greek key: each row of the 8x7 cell is a bitmask. u runs along the band, v across it (0..1).
const KEY = `float key(float u,float v){if(v<0.||v>1.)return 0.;float r=floor(v*7.),c=floor(fract(u)*8.);float b=r<1.?254.:r<2.?130.:r<3.?186.:r<4.?162.:r<5.?190.:r<6.?128.:255.;return mod(floor(b/exp2(7.-c)),2.);}
float vein(vec2 p){float w=fb(p*.8);float a=1.-abs(2.*fb(p*.55+w*1.6)-1.);return pow(a,16.)*.8+pow(1.-abs(2.*vn(p*1.7+w*3.)-1.),22.)*.35;}\n`;
// Greek key drawn once into a mip-mapped texture, so bands stay clean at any distance
const keyMap = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); x.fillStyle = '#fff'; [254, 130, 186, 162, 190, 128, 255].forEach((b, r) => { for (let k = 0; k < 8; k++) if (b >> 7 - k & 1) x.fillRect(k * 32, 224 - r * 32 - 16, 32, 32); }); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; })();
const COAT = {
  // Curved ashlar courses in Plato's white, black and red stone; planted arcs; the racecourse; aether conduits; a sun at the centre.
  floor: `vec2 lp=vW.xz,p=lp-uC;float px=length(fwidth(lp))*.6;vec4 F=texture2D(uMap,lp/200.+.5);float sd=F.r,lw=F.b,sp=F.a;if(sd<.05)discard;
    float r=length(p),an=atan(p.y,p.x);vec2 rd=p/max(r,.01);
    #define A(e,x) clamp(((x)-(e))/px+.5,0.,1.)
    #define LN(x,w) clamp(((w)-abs(x))/px+.5,0.,1.)
    float cw=1.45,ci=floor(r/cw),cn=max(6.,floor(6.28318*(ci+.5)*cw/2.3+.5)),ca=an/6.28318*cn+.5*mod(ci,2.),si=mod(floor(ca),cn),fr=fract(r/cw),fa=fract(ca);
    float jr=min(fr,1.-fr)*cw,ja=min(fa,1.-fa)*6.28318*r/cn,jt=min(jr,ja),seam=smoothstep(.012,.03+px,jt),bev=smoothstep(.0,.09,jt),th=h2(vec2(ci,si)+3.1),th2=h2(vec2(si,ci)+8.7);
    p=lp;vec4 GT=textureGrad(uGrunge,vec3((lp+floor(vec2(th,th2)*97.)*.31*step(10.6,length(lp)+99.*(1.-uMed)))*.36,0.),dFdx(lp)*.36,dFdy(lp)*.36);float g=fb(p*.9),ve=vein(p*.9+th*9.),fine=vn(p*9.)*.35+GT.b*.6,micro=GT.a,dk=clamp(uDecay+(fb(p*.07+5.)-.5)*1.5*smoothstep(0.,.2,uDecay),0.,1.);float lost=smoothstep(.0,.05,fb(p*.42+50.)+(h2(vec2(ci,si)+21.7)-.5)*.16-(.78-dk*.3));
    vec3 white=diffuseColor.rgb*(.84+th*.2)*(.86+g*.26)*mix(vec3(1.),vec3(1.04,.96,.86),th2);white=mix(white,white*vec3(.55,.58,.64),ve*.75);
    vec3 dark=mix(vec3(.045,.052,.062),vec3(.5,.5,.48),ve*.6)*(.7+g*.6),red=mix(vec3(.3,.075,.045),vec3(.75,.52,.42),ve*.45)*(.7+g*.6);
    float acc=1.-step(.5,mod(ci+2.,7.));float duo=step(.5,mod(ci+5.,7.));white*=mix(vec3(.84,.8,.74),vec3(1.),duo);vec3 col=mix(white,mod(si,3.)<1.?dark:mod(si,3.)<2.?red:white,acc);float shine=.72-fine*.2+acc*.12,gold=0.,cond=0.;
    float grime=(1.-smoothstep(0.,.22,jt))*fb(p*2.3+7.);col=mix(col,vec3(.25,.2,.14),grime*.38);float ck=(1.-smoothstep(0.,.014+px*.4,abs(fb(p*.7+30.)-.5)))*step(.86,h2(vec2(ci,si)+1.3));col*=1.-ck*.5;col*=.9+fine*.12+micro*.06;float big2=fb(p*.055+71.);col*=mix(vec3(.86,.83,.8),vec3(1.06,1.04,1.),smoothstep(.3,.65,big2));col*=.5+.5*seam;
    float lr=length(lp),la=atan(lp.y,lp.x),pt=abs(fract(la/6.28318*16.)-.5)*2.,med=(1.-A(10.6,lr))*uMed;vec3 lap=uAlt*(.65+g*.7);lap=mix(lap,vec3(.85,.72,.42),pow(fine,9.)*.9);
    if(uMed>.5&&lr<11.){float m=lr/2.38,bu=A(0.,2.55*pt+1.-m)*A(.9,m);col=mix(col,mix(lap*.9,mix(white*1.05,uInlay*.85,step(.5,fract(la/6.28318*32.+.5))),bu),med);gold=max(LN(lr-10.55,.09),max(LN(lr-9.1,.07),LN(lr-2.2,.07)))*step(0.,11.-lr);gold=max(gold,med*bu*step(.5,fract(la/6.28318*32.+.5)));shine=mix(shine,.82,med);cond=med*(1.-A(2.05,lr))*.55;}
    float tr=uTrack.x>0.?A(0.,sp):0.;if(tr>0.){if(uTrack.y>.5){float n=fb(vec2(r*5.,an*9.)),h=fb(p*3.);col=mix(col,vec3(.55,.37,.2)*(.62+n*.5+h*.25)*(.92+micro*.14),tr);shine=mix(shine,0.,tr);gold*=1.-tr;col=mix(col,vec3(.8,.76,.68),tr*LN(mod(sp,2.6)-1.3,.05)*smoothstep(.35,.6,n+.12));}
      else{float pl=smoothstep(.0,.05,jt);col=mix(col,vec3(.62,.2,.075)*(.55+g*.6+fine*.2)*(.6+.4*pl),tr);gold=max(gold,tr);shine=mix(shine,.8,tr);}}
    float tl=uTrack.x>0.?LN(sp,.13):0.;gold=max(gold,tl);
    // key band beside every shoreline
    vec2 e=vec2(.35,0.),gs=vec2(texture2D(uMap,(p+e.xy)/200.+.5).r-texture2D(uMap,(p-e.xy)/200.+.5).r,texture2D(uMap,(p+e.yx)/200.+.5).r-texture2D(uMap,(p-e.yx)/200.+.5).r);gs=normalize(gs+1e-4);float ra=dot(gs,rd),rc=floor((r-(sd-1.35)*sign(ra))*2.+.5)*.5,u=abs(ra)>.72?an/6.28318*floor(rc*6.28318/1.02+.5):r/1.02;
    for(int i=0;i<7;i++){vec3 h=uHole[i];if(h.z>0.){vec2 q=p-h.xy;if(abs(length(q)-h.z-sd)<.12)u=atan(q.y,q.x)/6.28318*floor((h.z+1.35)*6.28318/1.02+.5);}}
    float v=(sd-.98)/.76,bm=A(.9,sd)*(1.-A(1.82,sd));vec2 tn=vec2(-gs.y,gs.x)/1.02,dx=vec2(dot(dFdx(p),tn),dot(dFdx(p),gs)/.76),dy=vec2(dot(dFdy(p),tn),dot(dFdy(p),gs)/.76);float kk=v>0.&&v<1.?textureGrad(uKey,vec2(u,v*.94+.03),dx,dy).r:0.;
    col=mix(col,lap,bm);float ed=max(LN(sd-.92,.045),LN(sd-1.8,.045));gold=mix(gold*(1.-bm),kk,bm);gold=max(gold,ed);shine=mix(shine,.8,bm);
    // conduits
    float cd=99.;for(int i=0;i<4;i++)cd=min(cd,abs(r-uCond[i]));vec4 R=r<uRA.w?uRA:uRB;if(R.x>0.&&r>R.z){float s=6.28318/R.x,da=mod(an-R.y+s*.5,s)-s*.5;if(abs(da)<1.)cd=min(cd,abs(r*sin(da)));}
    float cm=(1.-A(0.,lw))*(1.-tr)*(1.-bm)*(1.-uMed*step(lr,11.));float groove=(1.-A(.2,cd))*cm,rim2=LN(cd-.24,.045)*cm,fl=.5+.5*sin((abs(ra)>.7?an*r:r)*.7-uTime*2.6);gold=max(gold*(1.-groove),rim2);
    // stone and gold, worn
    vec3 gc=uInlay*(.62+g*.5+fine*.15);float worn=smoothstep(.52,.74,fb(p*1.9+40.));col=mix(col,gc,gold*(1.-worn*.35));
    sA=GT.a;sB=GT.b;sN=vec3(GT.r-.5,0.,GT.g-.5);float ruinG=dk*smoothstep(.42,.58,fb(p*1.1+80.));col=mix(col,white*.55,gold*ruinG*.8);gold*=1.-ruinG;
    vec3 dirt=mix(vec3(.2,.15,.1),vec3(.36,.29,.2),fine)*(.55+g*.8);float ls=lost*(1.-med*.7)*(1.-bm*.6)*(1.-tr);col=mix(col,dirt,ls);col=mix(col,col*vec3(.74,.7,.62),dk*(.35+.5*smoothstep(.4,.7,fb(p*.5+12.))));gold*=1.-ls;shine*=1.-dk*.55;
    // planted arcs
    float gr=A(.16,lw),kb=A(0.,lw)*(1.-gr);col=mix(col,white*.9,kb);gold*=1.-max(gr,kb);if(gr>0.){float b1=vn(p*34.),b2=vn(p*vec2(70.,64.)+5.),b3=fb(p*.55+3.),st=.5+.5*sin(r*4.35);vec3 gg=mix(vec3(.04,.1,.012),vec3(.17,.31,.05),b1*.55+b2*.45)*(.78+st*.2)*(.72+b3*.55);gg=mix(gg,vec3(.3,.31,.09),clamp(smoothstep(.56,.76,b3)*.35+dk*1.1*smoothstep(.3,.6,b3+b1*.2),0.,1.));col=mix(col,gg*mix(.55,1.,smoothstep(.16,.5,lw)),gr);shine*=1.-gr;sN*=1.-gr;sB=mix(sB,.7,gr);}sN*=1.-gold*.6;sB=mix(sB,.74,.25+.5*max(tr,bm));
    float big=smoothstep(.25,.6,fb(p*.13+9.));col*=.8+.26*big;col=mix(col,uAether*.08,groove*.9);
    diffuseColor.rgb=col*F.g;sG=gold;sM=.55;sW=clamp(shine-grime*.35-worn*gold*.3,0.,1.);sC=(groove*(.1+pow(1.-min(1.,cd/.17),1.5)*(.45+fl*.9))+cond*(.35+.2*sin(uTime*2.)))*F.g;float f1=abs(fb(p*.11+vec2(20.,3.))-.5)+fine*.004,fw=.0022+.0085*uQuake,fm=smoothstep(.62-.42*uQuake,.72-.42*uQuake,fb(p*.045+33.))*step(.04,uQuake);float fis=(1.-smoothstep(fw,fw+.0035,f1))*fm,edg=(1.-smoothstep(fw,fw+.02,f1))*fm;diffuseColor.rgb=diffuseColor.rgb*(1.-edg*.45)*(1.-fis*.95);sX=vec3(1.9,.42,.07)*fis*smoothstep(fw,0.,f1)*(.6+.4*sin(uTime*2.+p.x));sW*=1.-fis;sC*=1.-fis;sC*=1.-dk*.8*step(.35,vn(floor(p*.12)+floor(uTime*3.)*.13*step(.7,dk)));sH=-fis*.12+((bev*.02+th*.012)*(1.-med)+fine*.0035-ck*.015)*(1.-gr)*(1.-bm)-gold*.004+gr*vn(p*30.)*.045;`,
  // canal walls sheathed in Plato's three metals: orichalcum within, tin between, brass without. Arches open under the bridges.
  quay: `float u=vQ.x,y=vW.y,px=length(fwidth(vW))*.6,g=fb(vec2(u,y)*1.4),fine=vn(vec2(u,y)*14.);vec2 qp=vW.xz-uC;float r=length(qp);bool br=vQ.y>.5;if(br){float c=abs(mod((vQ.y>1.5?atan(qp.y,qp.x)*r:r)+.2,3.5)-1.75);if(c<1.32&&y<-.62-(1.-sqrt(max(0.,1.-c*c/1.75)))*1.15)discard;}
    vec3 clad=uClad;float pu=mod(u,2.6),fx=min(pu,2.6-pu),fy=min(y+2.4,-.42-y),fm=min(fx,fy),frame=1.-smoothstep(.12,.12+px,fm),riv=0.;vec2 rq=vec2(mod(pu,.52)-.26,fy-.06);riv=1.-smoothstep(.028,.04+px,length(rq));
    vec2 dq=vec2(pu-1.3,(y+1.35));float dr=length(dq),disc=1.-smoothstep(.42,.42+px,dr),ring=smoothstep(.07,.05,abs(dr-.5)),ray=disc*step(.5,fract(atan(dq.y,dq.x)*2.546));
    float pat=smoothstep(.5,.75,fb(vec2(u*.8,y*2.)+3.));vec3 mc=clad*(.55+g*.55+fine*.15);mc=mix(mc,vec3(.09,.25,.2),pat*(.4+uDecay*.4));mc=mix(mc,vec3(.86,.62,.24),max(frame*.75,ring));mc*=1.-ray*.35;
    float cs=min(fract(u*.55+.5*floor(mod(y*2.,2.))),fract(y*2.)),ss=smoothstep(0.,.05,cs);vec3 st=diffuseColor.rgb*(.62+g*.45)*(.65+.35*ss);
    diffuseColor.rgb=br?st:mc;sG=br?0.:1.;sM=.8;sW=br?.25:.7-pat*.5;sC=br?0.:smoothstep(.05,.02,abs(y+.6))*.35*(.6+.4*sin(u*.8-uTime*2.));sH=br?ss*.03:frame*.03+riv*.02+ring*.03+ray*.012-pat*.008;
    float wet=smoothstep(-1.35,-1.75,y);diffuseColor.rgb*=1.-wet*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.09,.05),smoothstep(-1.65,-1.9,y+fine*.15)*.6);`,
  // blades of pale stone, coursed and fluted, gilt at the tips, light running in the seams
  tower: `float t=vQ.y,f=fract(vQ.x),sd8=floor(vQ.x),g=fb(vec2(vW.x+vW.z,vW.y)*.8),y=vW.y;float wide=step(.5,mod(sd8,2.))*step(sd8,8.);vec2 uq=vec2(vW.x-vW.z,y);float cr=fract(y*1.1),cb=fract(uq.x*.45+.5*floor(mod(y*1.1,2.))),ln=smoothstep(0.,.05,min(cr,1.-cr))*smoothstep(0.,.03,min(cb,1.-cb));
    float fine=vn(uq*8.)*.6+vn(uq*21.)*.4,dr=smoothstep(.5,.8,vn(vec2(uq.x*1.9,y*.16)));diffuseColor.rgb*=(.74+g*.38)*(.86+fine*.2)*(.78+.22*ln);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.66,.62),dr*.55);
    float fl=wide*smoothstep(.1,.14,abs(f-.5))*step(abs(f-.5),.3);diffuseColor.rgb*=1.-fl*.28;float wn=wide*step(abs(f-.5),.06)*step(.16,t)*step(t,.86);float slot=wn*step(.28,fract(y*.9));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.05,.08),slot);
    float gd=smoothstep(.935,.94,t)+smoothstep(.012,.009,abs(t-.3))+smoothstep(.008,.006,abs(t-.62));gd=min(gd,1.);diffuseColor.rgb=mix(diffuseColor.rgb,uInlay*(.7+g*.6),gd);sG=gd;sM=.75;sW=.35+gd*.4;float pl=pow(.5+.5*sin(t*16.-uTime*1.4),6.);sC=slot*(.22+pl*.9)+(sd8>8.5?.35+pl*.5:0.);sH=ln*.03-fl*.05+fine*.008;diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,1.6,y));`,
  turret: `float y=vW.y,a=vQ.x*8.,w=abs(fract(a)-.5),g=fb(vec2(a,y)*1.6),fine=vn(vec2(a*3.,y*9.)),gd=step(.6,vQ.y);float cr=fract(y*2.),cb=fract(a+.5*floor(mod(y*2.,2.))),ln=smoothstep(0.,.08,cr)*smoothstep(0.,.05,cb);diffuseColor.rgb*=(.72+g*.4)*(.9+fine*.14)*(.72+.28*ln);
    float ar=step(w,.2)*step(1.,y)*step(y,1.75+sqrt(max(0.,.04-w*w))*1.7),fr=step(w,.27)*step(.9,y)*step(y,1.8+sqrt(max(0.,.073-w*w))*1.7)*(1.-ar);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.04,.07),ar);float bnd=smoothstep(.03,.02,abs(y-.62))+step(3.05,y)*step(y,3.5)*step(.3,w)*0.+fr;gd=min(1.,gd+bnd);diffuseColor.rgb=mix(diffuseColor.rgb,uInlay*(.75+g*.6),gd);sG=gd;sM=.8;sW=.4+gd*.35-fine*gd*.2;sC=ar*(.25+.2*sin(uTime*1.7+vW.x))+step(3.08,y)*step(y,3.5)*step(w,.13)*.7;sH=ln*.025*(1.-gd)+fine*.004;diffuseColor.rgb*=mix(.6,1.,smoothstep(0.,.8,y));`,
  house: `vec3 wn=normalize(cross(dFdx(vW),dFdy(vW)));float wl=step(abs(wn.y),.5),y=vW.y,uu=abs(wn.x)>abs(wn.z)?vW.z:vW.x,g=fb(vW.xz*.6+y);vec2 q=vec2(fract(uu*.9),fract(y*.62+.1));float wi=wl*step(abs(q.x-.5),.17)*step(abs(q.y-.55),.24)*step(.3,h2(floor(vec2(uu*.9,y*.62+.1))+floor(vW.xz*.2)));diffuseColor.rgb*=(.7+g*.5)*mix(1.,.93,wl);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.05,.07,.1),wi);diffuseColor.rgb*=mix(.5,1.,smoothstep(0.,1.6,y));sG=0.;sW=.2;sC=wi*step(.93,h2(floor(vec2(uu*.9,y*.62))+7.))*.4;sH=0.;`,
  // the districts beyond the arena, seen mostly from above
  land: `vec2 lp=vW.xz,p=lp-uC;float r=length(p),an=atan(p.y,p.x),ed,t=0.,st1=0.;if(uBand.x>0.){t=abs(r-uBand.x)-uBand.z;st1=abs(mod(an-.7854+3.14159,6.28318)-3.14159)*uBand.x-uBand.y;if(t<0.?st1<10.:t<16.)discard;ed=t<0.?min(st1-10.,-t):t-16.;}else ed=min(abs(r-66.),min(abs(r-84.),abs(r-96.)));p=lp;
    float n=fb(p*.12),f=fb(p*.9),m=vn(p*5.);vec3 gr=mix(vec3(.045,.095,.02),vec3(.17,.25,.06),f)*(.7+n*.6);float ri=floor(r/8.),sr=abs(mod(r,8.)-4.),sn=max(6.,floor((ri+.5)*8.*6.28318/15.)),sa=abs(fract(an/6.28318*sn+ri*.37)-.5)/sn*6.28318*r;float road=1.-smoothstep(.62,.72,min(4.-sr,sa)),pave=smoothstep(.38,.52,n+.12);
    vec3 st=diffuseColor.rgb*(.62+f*.42+m*.1);vec3 c=mix(gr,st*.7,pave*.65);c=mix(c,st*.95,road);c=mix(c,vec3(.12,.22,.04)*(.7+f*.6)*mix(vec3(1.),vec3(1.7,1.1,.9),uDecay),step(ed,3.6)*step(1.5,ed));c=mix(c,st,step(ed,1.5)+step(abs(ed-3.75),.18));diffuseColor.rgb=c;sW=.1;sG=0.;sC=0.;sH=f*.05;`,
  // the pillar on which the kings' laws were written
  law: `float u=vQ.x*6.28318,y=vW.y;vec2 q=vec2(u*7.,y*4.2),c=floor(q),f=fract(q);vec2 b=floor(f*vec2(4.,5.));float on=step(.45,h2(c*7.+b))*step(.5,b.x)*step(b.x,3.5)*step(.5,b.y)*step(.12,h2(c))*step(.9,y)*step(y,6.2);float g=fb(vec2(u*4.,y*2.));diffuseColor.rgb*=.6+g*.7;sG=1.;sM=.85;sW=.75;sC=on*(.55+.6*pow(.5+.5*sin(y*1.3-uTime*1.8),4.));sH=-on*.02;`,
  pot: `float g=fb(vec2(vW.x+vW.z,vW.y)*3.),an=vW.x*3.+vW.z*3.;float bl=step(.86,vW.y)+step(vW.y,.1)+step(.6,vW.y)*step(vW.y,.64)+step(.38,vW.y)*step(vW.y,.41)+key(an,(.57-vW.y)/.13);diffuseColor.rgb*=.75+g*.5;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03,.025,.022),min(bl,1.)*(.7+g*.3));sW=.6;sG=0.;sC=0.;sH=g*.01;`,
  plain: `vec2 u=vec2(vW.x+vW.z,vW.y*1.2+vW.x*.4);float g=fb(u*1.3);diffuseColor.rgb*=.86+g*.28;diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.6,.63,.68),vein(u)*.45);float fn=vn(u*12.)*.6+vn(u*27.)*.4;diffuseColor.rgb*=(.86+fn*.22)*mix(.6,1.,smoothstep(0.,.7,vW.y));sW=.3+fn*.2;sG=0.;sC=0.;sH=g*.012+fn*.007;`,
};
// Phones: the grunge sheet already holds this fine grain, so the extra noise reads go
if (LITE) for (const [k, a, b] of [['floor', 'fine=vn(p*9.)*.35+GT.b*.6', 'fine=GT.b*.8'], ['plain', 'fn=vn(u*12.)*.6+vn(u*27.)*.4', 'fn=sB*.8'], ['tower', 'fine=vn(uq*8.)*.6+vn(uq*21.)*.4', 'fine=sB*.8'], ['turret', 'fine=vn(vec2(a*3.,y*9.))', 'fine=sB*.8'], ['quay', 'fine=vn(vec2(u,y)*14.)', 'fine=sB*.8']]) { if (!COAT[k].includes(a)) throw new Error('shader moved: ' + k); COAT[k] = COAT[k].replace(a, b); }
// tall masonry dissolves around the hero when it stands between them and the camera
const VEIL = `if(vW.y>1.6){vec3 vq=vW-uHero,vo=vec3(.524,.671,.524);float va=dot(vq,vo),vr=length(vq-vo*va);if(va>1.8&&vr<5.){float ig=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(ig<smoothstep(5.,3.,vr)*.86)discard;}}\n`;
// On the sea floor: sand drifted over the paving; weed and lime on everything that stands
const GROWTH = ['if(uSea>.5){float sd=fb(vW.xz*.12+40.),sn=smoothstep(.5,.66,sd+vn(vW.xz*1.7)*.07);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.34,.24)*(.7+.5*sB+.12*sin(dot(vW.xz,vec2(2.1,1.4))+sd*26.)),sn*.8);sG*=1.-sn;sW*=1.-sn*.9;sC*=1.-sn*.6;}', 'if(uSea>.5){float al=fb(vec2(vW.x+vW.z*.6,vW.y*.7+vW.z*.5)*.42+7.),am=smoothstep(.42,.66,al);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.3,.56,.34)+vec3(.004,.016,.006),am*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5,.5,.42),smoothstep(.62,.7,vn(vec2(vW.x+vW.z,vW.y+vW.z*.3)*3.1))*.35);sW*=1.-am*.8;}'];
function stone(m, b, kind) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uNoise, uFbm, uGrunge, uTime, uHero, uQuake, uSea, uMed: { value: b.med }, uDecay: { value: b.decay }, uC: { value: b.C }, uBand: { value: b.band }, uClad: { value: new THREE.Color(b.clad) }, uMap: { value: b.map }, uKey: { value: keyMap }, uHole: { value: b.hole }, uCond: { value: b.cond }, uRA: { value: b.ra }, uRB: { value: b.rb }, uTrack: { value: b.track }, uAlt: { value: new THREE.Color(b.alt) }, uInlay: { value: new THREE.Color(b.inlay) }, uAether: { value: new THREE.Color(b.aether) } });
    s.vertexShader = 'varying vec3 vW;varying vec2 vQ;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vQ=uv;
      vec4 cw=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      cw=instanceMatrix*cw;
      #endif
      vW=(modelMatrix*cw).xyz;`);
    s.fragmentShader = 'varying vec3 vW;varying vec2 vQ;uniform float uTime,uCond[4],uMed,uDecay,uQuake,uSea;uniform vec2 uC;uniform vec4 uBand;uniform vec3 uClad;uniform sampler2D uMap,uKey;uniform vec4 uRA,uRB;uniform vec2 uTrack;uniform vec3 uAlt,uInlay,uAether,uHero,uHole[7];float sH=0.,sW=0.,sC=0.,sG=0.,sM=.3,sA=.55,sB=.74;vec3 sX=vec3(0.);\n#define GP vW\n' + GRUNGE + NOISE + KEY + s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (/plain|tower|turret|law/.test(kind) ? VEIL : '') + (kind === 'floor' ? '' : /land|house/.test(kind) && LITE ? '' : `{vec2 g=grunge(vW,cross(dFdx(vW),dFdy(vW)),${/quay|law/.test(kind) ? '1.' : '0.'},${kind === 'pot' ? '.9' : '.36'},${kind === 'pot' ? '.5' : /tower|house|land/.test(kind) ? '1.3' : '.95'});sB=g.x;sA=g.y;}\n`) + COAT[kind] + 'diffuseColor.rgb*=.26+sB*1.02;' + GROWTH[/floor|land/.test(kind) ? 0 : 1])
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(mix(mix(.78,.2,sW),.32,sG)+(sA-.55)*.8,.07,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=sG*sM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uAether*sC*1.7+sX;');
  };
  m.customProgramCacheKey = () => 'marble-' + kind; return m;
}

const box = roundBox(1, 1, 1, .045, 6), slab = softBox(1, 1, 1, .02), post = LITE ? softBox(1, 1, 1, .09) : warp(roundBox(1, 1, 1, .07, 4), .03, 2.6, 4), rocks = [1, 2, 3].map(k => rock(k * 5, LITE ? 1 : 3)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler(), C = new THREE.Color();
const chunk = new THREE.SphereGeometry(.5, LITE ? 10 : 18, LITE ? 7 : 12), cone = new THREE.ConeGeometry(.5, 1, LITE ? 9 : 20), tor = new THREE.TorusGeometry(1, .06, LITE ? 6 : 12, LITE ? 40 : 72);
// leaf spray: cards scattered through a ball, normals pointing outward so the canopy shades as one volume
const leafMap = () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); let k = 5; const r = () => (k = k * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { x.save(); x.translate(64 + (r() - .5) * 70, 64 + (r() - .5) * 70); x.rotate(r() * 6.28); const v = 150 + r() * 105 | 0; x.fillStyle = `rgb(${v},${v},${v * .9 | 0})`; x.beginPath(); x.moveTo(0, -23); x.quadraticCurveTo(10, 0, 0, 23); x.quadraticCurveTo(-10, 0, 0, -23); x.fill(); x.strokeStyle = 'rgba(60,60,50,.5)'; x.beginPath(); x.moveTo(0, -20); x.lineTo(0, 20); x.stroke(); x.restore(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
const spray = (() => { const n = 46, parts = [], q = new THREE.Object3D(); let k = 11; const r = () => (k = k * 16807 % 2147483647) / 2147483647; for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, a = i * 2.39996, d = Math.sqrt(1 - y * y), R = .36 + r() * .14, g = new THREE.PlaneGeometry(.42, .42); q.position.set(Math.cos(a) * d * R, y * R, Math.sin(a) * d * R); q.rotation.set(r() * 6.28, r() * 6.28, r() * 6.28); q.updateMatrix(); g.applyMatrix4(q.matrix); const p = g.attributes.position, m = g.attributes.normal; for (let v = 0; v < 4; v++) { const X = p.getX(v), Y = p.getY(v), Z = p.getZ(v), l = Math.hypot(X, Y, Z) || 1; m.setXYZ(v, X / l, Y / l, Z / l); } parts.push(g); } return mergeGeometries(parts); })();
const L2 = (pts, n) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n).toNonIndexed(), bareUV = g => { const h = g.index ? g.toNonIndexed() : g; return h; };
// a full column one unit tall-ish (height 5): plinth, torus base, fluted shaft with entasis, leafy capital, abacus
const pillar = (() => {
  const HI = LITE ? 1 : 1.7, P = [roundBox(1.5, .22, 1.5, .04, 10).translate(0, .11, 0), L2([[.74, .22], [.76, .29], [.72, .36], [.62, .4], [.66, .46], [.63, .54], [.56, .58]], 28 * HI | 0)];
  const s = new THREE.CylinderGeometry(1, 1, 3.55, LITE ? 60 : 90, LITE ? 5 : 22, true).translate(0, 2.35, 0), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), t = Math.min(1, Math.max(0, (y - .575) / 3.55)), R = (.54 - .09 * t ** 1.6) * (1 - .085 * Math.abs(Math.sin(a * 7.5)) ** .6 * Math.min(1, t * 14, (1 - t) * 14)); p.setX(i, x * R); p.setZ(i, z * R); } s.computeVertexNormals(); warp(s, .035, 1.5, 2, 3); P.push(s);
  P.push(L2([[.45, 4.1], [.5, 4.14], [.45, 4.18], [.45, 4.3], [.52, 4.55], [.64, 4.75]], 24 * HI | 0)); for (let r = 0; r < 2; r++) for (let k = 0; k < 10; k++) { const a = (k + r * .5) / 10 * 6.283, g = new THREE.CylinderGeometry(.02, .12, .42, 4, 3).scale(1, 1, .35), q2 = g.attributes.position; for (let i = 0; i < q2.count; i++) { const t = q2.getY(i) / .42 + .5; q2.setZ(i, q2.getZ(i) + t ** 3 * .17); } g.computeVertexNormals(); g.translate(0, 4.4 + r * .2, .47 + r * .04).rotateY(a); P.push(g); }
  for (let k = 0; k < 4; k++) P.push(new THREE.TorusGeometry(.12, .045, 6, 14).rotateY(Math.PI / 4).translate(.5, 4.68, .5).rotateY(k * Math.PI / 2)); P.push(roundBox(1.42, .16, 1.42, .03, 6).translate(0, 4.86, 0), roundBox(1.56, .1, 1.56, .025, 6).translate(0, 4.98, 0)); return (g => LITE ? g : warp(g, .022, 1.1, 7, 3))(mergeGeometries(P.map(bareUV))); })();
const LN = LITE ? 24 : 44, urnBase = L2([[.001, 0], [.62, 0], [.62, .1], [.5, .15], [.46, .3], [.56, .5], [.74, .64], [.8, .72], [.74, .78], [.62, .74], [.001, .7]], LN), pedestal = warp(L2(bevel([[.001, 0], [.8, 0], [.8, .14], [.7, .2], [.62, .3], ...(LITE ? [] : [[.6, .5], [.585, .7]]), [.58, .9], [.66, 1], [.78, 1.06], [.78, 1.18], [.4, 1.18], [.001, 1.18]], .025), LN), .025, 1.8, 3, 3), candel = L2([[.001, 0], [.34, 0], [.34, .06], [.2, .12], [.09, .2], [.07, .5], [.12, .58], [.07, .66], [.06, 1.2], [.13, 1.28], [.08, 1.34], [.24, 1.46], [.36, 1.58], [.33, 1.6], [.001, 1.5]], LITE ? 14 : 28);
const trunk = (() => { const TS = LITE ? 9 : 20, TR = LITE ? 7 : 13; const P = []; for (let k = 0; k < 6; k++) { const a = k * 1.9, big = k < 2, c = new THREE.CatmullRomCurve3(big ? [new THREE.Vector3((k - .5) * .18, 0, 0), new THREE.Vector3(.08 - k * .1, .5, .1), new THREE.Vector3(.12 * (k - .5) * 3, 1, -.05), new THREE.Vector3((k - .5) * .7, 1.6, .1)] : [new THREE.Vector3(0, .8, 0), new THREE.Vector3(Math.cos(a) * .25, 1.15, Math.sin(a) * .25), new THREE.Vector3(Math.cos(a) * .65, 1.7, Math.sin(a) * .65)]); const g = new THREE.TubeGeometry(c, TS, 1, TR), p = g.attributes.position, m = g.attributes.normal; for (let i = 0; i < p.count; i++) { const t = Math.floor(i / (TR + 1)) / TS, r = lerp1(big ? .15 : .08, .025, t) * (1 + .22 * Math.sin((i % (TR + 1)) / TR * 6.2832 * 3 + t * 5)); p.setXYZ(i, p.getX(i) - m.getX(i) * (1 - r), p.getY(i) - m.getY(i) * (1 - r), p.getZ(i) - m.getZ(i) * (1 - r)); } g.computeVertexNormals(); P.push(bareUV(warp(g, .05, 5, k + 1, 3))); } return mergeGeometries(P); })();
function lerp1(a, b, t) { return a + (b - a) * t; }
const quartz = crystal(1);
const cog = (() => { const s = new THREE.Shape(), n = 14; for (let k = 0; k < n * 4; k++) { const a = k / (n * 4) * 6.283, r = k % 4 < 2 ? .72 : .58; s[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } for (let k = 0; k < 5; k++) { const h = new THREE.Path(), a = k / 5 * 6.283; h.absarc(Math.cos(a) * .32, Math.sin(a) * .32, .13, 0, 6.283); s.holes.push(h); } return new THREE.ExtrudeGeometry(s, { depth: .08, bevelSize: .015, bevelThickness: .015, bevelSegments: LITE ? 1 : 3, curveSegments: LITE ? 8 : 14 }).rotateX(-Math.PI / 2); })();
let statueG;
const jar = (() => { const p = [[.12, 0], [.2, .04], [.36, .4], [.32, .62], [.13, .78], [.12, .9], [.2, .96]].map(p => new THREE.Vector2(...p)); return new THREE.LatheGeometry(LITE ? p : new THREE.SplineCurve(p).getPoints(22), LITE ? 18 : 36); })();
function inst(g, geo, material, list, shadow = true) {
  if (!list.length) return; const m = new THREE.InstancedMesh(geo, material, list.length);
  list.forEach((o, k) => { m.setMatrixAt(k, M.compose(P.set(o.x, o.y, o.z), Q.setFromEuler(E.set(o.rx || 0, o.ry || 0, o.rz || 0)), S.set(o.sx, o.sy, o.sz))); m.setColorAt(k, C.set(o.c).multiplyScalar(o.v ?? 1)); });
  m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); g.add(m);
  if (list.length > 8) { if (!geo.boundingSphere) geo.computeBoundingSphere(); const b = geo.boundingSphere, reach = Math.hypot(b.center.x, b.center.z) + b.radius, box = new Float32Array(list.length * 4); list.forEach((o, k) => { const s = Math.max(o.sx, o.sy, o.sz); box.set([o.x, o.z, reach * s, Math.max(0, o.y + (b.center.y + b.radius) * s)], k * 4); }); m.userData.all = { box, mat: m.instanceMatrix.array.slice(), col: m.instanceColor.array.slice(), n: list.length }; }
  return m;
}
// Keep only the instances that can be seen, or can throw a shadow into view, from a camera centred on x, z. w and d are the half width and half depth of the view on the ground.
export function cullLevel(g, x, z, w, d) {
  g.traverse(m => {
    const a = m.userData.all; if (!a) return; let n = 0; const M4 = m.instanceMatrix.array, C3 = m.instanceColor.array;
    for (let k = 0; k < a.n; k++) { const b = k * 4, dx = a.box[b] - x, dz = a.box[b + 1] - z, r = (dx - dz) * .7071, u = (dx + dz) * .7071, pad = a.box[b + 2] + a.box[b + 3] * .85 + 4;   // u grows toward the viewer, where tall things still poke into view
      if (Math.abs(r) > w + pad || -u > d + pad || u > d + pad + a.box[b + 3] * 1.15) continue; if (n !== k || m.userData.mixed) { for (let i = 0; i < 16; i++) M4[n * 16 + i] = a.mat[k * 16 + i]; for (let i = 0; i < 3; i++) C3[n * 3 + i] = a.col[k * 3 + i]; } n++; }
    m.userData.mixed = n < a.n; m.count = n; m.visible = n > 0; for (const [q, s] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * s); q.needsUpdate = true; }
  });
}
// Take one pot out of the drawn set, in both the full list and what is on screen now
export function hidePot(L, i) { const m = L.potMesh, a = m.userData.all; if (a) { for (let k = 0; k < 11; k++) a.mat[i * 16 + k] = 0; m.userData.mixed = true; G.recull = 1; } else { m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); m.instanceMatrix.needsUpdate = true; } }
// Raw shaders: hand them the noise table, and let them encode their own colour when there is no later pass to do it
export function finish(g) { g.traverse(o => { const m = o.material; if (!m?.isShaderMaterial || m.userData.ok) return; m.userData.ok = 1; if (m.fragmentShader.includes('uNoise')) { m.uniforms.uNoise = uNoise; m.uniforms.uFbm = uFbm; } m.fragmentShader = m.fragmentShader.replace(/}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'); }); }
// Ground field for the shaders: shore distance, contact shadow, lawn distance, track distance
function field(L) {
  const d = new Uint16Array(FW * FW * 4), h = THREE.DataUtils.toHalfFloat, P = L.plan;
  for (let v = 0; v < FW; v++) for (let u = 0; u < FW; u++) { const x = (u + .5) / K - HALF, z = (v + .5) / K - HALF, k = v * FW + u, sd = L.sd[k], q = k * 4; d[q] = h(sd); if (sd < -1) { d[q + 1] = h(1); d[q + 2] = d[q + 3] = h(-9); continue; } let o = .42 * Math.exp(-Math.max(0, sd - .78) * 2.6); const l = L.near.get(id(ti(x), ti(z))); if (l) for (const b of l) o = Math.max(o, .62 * Math.exp(-Math.max(0, Math.hypot(x - b.x, z - b.z) - b.r * .92) * 2.2)); d[q + 1] = h(1 - o); d[q + 2] = h(lawn(P, x, z, sd)); d[q + 3] = h(track(P, Math.hypot(x, z))); }
  const t = new THREE.DataTexture(d, FW, FW, THREE.RGBAFormat, THREE.HalfFloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function waterMat(L, b) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .1, metalness: 0, envMapIntensity: 1.5 }), c = L.plan.canals.find(c => c.molten), hot = [...L.plan.holes.filter(h => h.hot).map(h => new THREE.Vector3(h.x, h.z, h.r)), ...Array(4).fill(0).map(() => new THREE.Vector3(0, 0, 0))].slice(0, 4);
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { uNoise, uFbm, uTime, uAir, uSea, uMap: { value: b.map }, uC: { value: b.C }, uBand: { value: b.band }, uMolten: { value: new THREE.Vector4(c ? c.a : -9, c ? c.b : -9, c && L.plan.canals[1] ? L.plan.canals[1].a : -9, c && L.plan.canals[1] ? L.plan.canals[1].b : -9) }, uHot: { value: hot } }); s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = 'varying vec3 vW;uniform float uTime,uAir,uSea;uniform sampler2D uMap;uniform vec2 uC;uniform vec4 uBand,uMolten;uniform vec3 uHot[4];vec3 wE=vec3(0.);float wR=.1;\n' + NOISE + `float wv(vec2 p){float t=uTime;vec2 q=p+vec2(vn(p*.35+t*.12),vn(p*.35-t*.1+9.))*2.2;return sin(q.x*1.3+q.y*.7+t*1.1)*.3+sin(q.x*-.8+q.y*1.7-t*1.4)*.24+vn(q*2.1+vec2(t*.6,-t*.4))*.7+vn(q*4.7-t*.7)*.32;}
      float gl(vec2 p,float s,float d){vec2 q=p/s,c=floor(q),o=vec2(h2(c),h2(c+5.3))*.7+.15;float ph=h2(c+11.7);vec2 f=abs(fract(q)-o);float st=max(1.-(f.x+f.y)*15.,max(1.-f.x*5.-f.y*90.,1.-f.y*5.-f.x*90.));return smoothstep(0.,.35,st)*step(d,ph)*pow(max(0.,sin(uTime*(1.2+ph*2.)+ph*40.)),5.);}\n` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p=vW.xz,pc=p-uC;float r=length(pc),sd=-texture2D(uMap,p/200.+.5).r,ws;if(uBand.x>0.){float t=abs(r-uBand.x)-uBand.z,sx=abs(atan(pc.y,pc.x)-.7854)*uBand.x-uBand.y;ws=max(t,sx)<0.?sd:t>0.?min(t,16.-t):min(sx,10.-sx);}else ws=r<75.?min(sd,66.-r):min(r-84.,96.-r);float under=max(abs(p.x),abs(p.y))<99.?step(ws,-.12):0.;ws=max(ws,under*4.);float hv=wv(p),big=fb(p*.09+uTime*.012);
        vec3 deep=mix(vec3(.004,.07,.2),vec3(.006,.17,.36),big),sh=vec3(.03,.46,.56);float k=1.-smoothstep(0.,mix(3.2,5.5,uAir),ws+hv*.35);vec3 wc=mix(deep,sh,k*.62+.1);vec2 cp=p*1.15+vec2(hv*.35);float ca=pow(1.-abs(2.*vn(cp+uTime*.35)-1.),7.)*pow(1.-abs(2.*vn(cp*1.3-uTime*.3+4.)-1.),3.);wc+=vec3(.25,.6,.6)*ca*(.12+k*.7);
        float foam=smoothstep(.34,.12,ws+(hv-.6)*.3)*(.5+.5*vn(p*7.+uTime));wc=mix(wc,vec3(.8,.93,.95),foam*.75);wE=vec3(.9,.97,1.)*(gl(p,mix(.95,2.1,uAir),.62)*1.5+gl(p+31.,mix(1.7,3.4,uAir),.5)*1.9)*(1.-uAir*.25);
        if(uSea>.5){float sn=fb(p*.35),lt=pow(vn(p*2.3+uTime*.05),9.)*(.5+.5*sin(uTime*.8+big*40.));wc=mix(vec3(.004,.022,.034),vec3(.05,.1,.085)*(.6+sn),k*.8+.12);wE=vec3(.1,1.,.75)*lt*1.4*(1.-k);wR=.95;}
        for(int i=0;i<4;i++)if(uHot[i].z>0.){float hd=length(p-uHot[i].xy);if(hd<uHot[i].z+1.){float bb=pow(vn(p*3.+vec2(0.,-uTime*1.5)),4.);wc=mix(vec3(.02,.5,.46),vec3(.5,.9,.82),bb*.8+foam*.3);wE*=.5;}}
        if(r>uMolten.x&&r<uMolten.y||r>uMolten.z&&r<uMolten.w){float a=pc.x*.35-pc.y*.35;vec2 q=vec2(a-uTime*.5,r*1.2);float cr=fb(q*.9+fb(q*.7)*1.5),h=smoothstep(.34,.66,cr);wc=mix(vec3(.75,.3,.08),vec3(.1,.03,.015),h);wE=mix(vec3(2.1,.72,.12),vec3(.12,.02,.005),h)*(.8+.2*sin(uTime+a));wR=.35;}
        wc*=1.-under*.8;wE*=1.-under;diffuseColor.rgb=wc;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=wR;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nvec2 we=vec2(.06,0.);vec2 wg=vec2(wv(vW.xz+we.xy)-hv,wv(vW.xz+we.yx)-hv)/.06;normal=normalize((viewMatrix*vec4(-wg.x*.11,1.,-wg.y*.11,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=wE;'); };
  m.customProgramCacheKey = () => 'water'; return m;
}
const H45 = Math.PI / 4, heroG = {};
// The fountain court: classes round the fountain, locked ones still marble. The water falls as the story goes on.
function hubPieces(L, g, b, sm, add, bx, l) {
  const n = b.sea ? 0 : G.meta.at ?? G.meta.done.length, dry = n >= 9; if (b.sea) g.add(Reef.bell(uTime, NOISE, uNoise, uFbm, 12.6)); add(City.fountain, sm('plain', { color: b.wall })); const pool = (r, y) => { const m = add(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1a86a8, roughness: .06, envMapIntensity: 1.6 }), false); m.position.y = y; };
  const fall = (...a) => { const m = new THREE.Mesh(City.skirt(...a), new THREE.ShaderMaterial({ ...City.fallShader(NOISE, 0), uniforms: { uTime, uNoise, uFbm } })); g.add(m); }; if (!dry) { pool(2.85, n < 5 ? .66 : .45); if (n < 8) { pool(1.42, 1.94); fall(1.55, 2.15, 1.96, .6); } if (n < 5) { pool(.68, 2.83); fall(.74, 1.1, 2.82, 1.95); } }
  bx(l.stat, 0, 3.05, 0, 1.15, 1.15, 1.15, 0xf2ece0, { ry: H45 }); bx(l.ringI, 0, .76, 0, 3.27, 3.27, 1, l.G1, { rx: Math.PI / 2 });
  const names = Object.keys(HEROES), at = [-38, 68, -74, 97, -112, 38, 126]; names.forEach((k, i) => { const a = H45 + at[i] * Math.PI / 180, r = 5.1, x = Math.cos(a) * r, z = Math.sin(a) * r, open = !HEROES[k].open || HEROES[k].open(G.meta), ang = H45 + (at[i] ? -Math.sign(at[i]) * Math.min(.75, Math.abs(at[i]) / 110) * -1 : 0) * -1; L.heroes.push({ k, x, z, ang, open }); if (!open) { heroG[k] ||= bake('hero:' + k); heroG[k].userData.keep = 1; const m = add(heroG[k], sm('plain', { color: 0xc9c6c0 })); m.position.set(x, .24, z); m.rotation.y = ang; m.scale.setScalar(1.15); bx(l.peds, x, 0, z, .8, .2, .8, b.wall); } });
  const tall = innerWidth < innerHeight, s = L.station = tall ? { x: -7.6, z: -1.2 } : { x: -7.2, z: 5.6 }; bx(l.peds, s.x, 0, s.z, 1.5, .75, 1.5, b.wall); bx(l.cry, s.x, 2.1, s.z, .6, 1.2, .6, b.aether); l.spinner(s.x, 2.1, s.z, .95, .8, .5); l.spinner(s.x, 2.1, s.z, 1.25, -.5, 1.2); bx(l.cogs, s.x, 1.1, s.z, 1.15, 1, 1.15, l.G1); L.vault = tall ? { x: -1.2, z: -7.6 } : { x: 5.6, z: -7.2 }; L.door = { x: -6.1, z: -6.1 };
}
export function buildLevel(L) {
  const g = new THREE.Group(), Pn = L.plan, v4 = c => c ? Pn.R ? new THREE.Vector4(c.n, c.ph, Pn.canals[1] === c ? Pn.canals[0].b : 1, Pn.canals[1] && c !== Pn.canals[1] ? Pn.canals[1].a - 8 : 9999) : new THREE.Vector4(c.n, c.ph, Pn.canals[1] === c ? Pn.canals[0].b + 2 : 11, c.b + 4) : new THREE.Vector4(), b = { ...L.biome, map: field(L), hole: [...Pn.holes.map(h => new THREE.Vector3(h.x, h.z, h.r)), ...Array(7).fill(0).map(() => new THREE.Vector3())].slice(0, 7), cond: [...Pn.conduits, -99, -99, -99, -99].slice(0, 4), med: Pn.medal ? 1 : 0, C: new THREE.Vector2(Pn.C.x, Pn.C.z), band: new THREE.Vector4(Pn.R, Pn.hw || 0, Pn.hh || 0, 0), ra: v4(Pn.canals[0]), rb: v4(Pn.canals[1]), track: new THREE.Vector2(Pn.track ? 1 : 0, Pn.trackKind === 0 ? 0 : 1) };
  const sm = (k, o) => stone(new THREE.MeshStandardMaterial({ roughness: .5, ...o }), b, k), G1 = 0xd09a40, gold1 = mat(G1, { metalness: .85, roughness: .26 }), inG = (r = .3, m = .85) => detail(new THREE.MeshStandardMaterial({ roughness: r, metalness: m })); g.userData.ao = b.map; if (!statueG) { statueG = bake('statue'); statueG.userData.keep = 1; }
  const pale = [], col = [], leaf = [], bloom = [], metal = [], ringI = [], cry = [], pots = [], bases = [], peds = [], cand = [], trunks = [], stat = [], kings = [], cogs = [], domes = [], towers = [], turrets = [], roof = [], bal = [], posts = [], balls = [], tufts = [], fall = [], spouts = [], cloths = [], poles = [], boxes = [], ruins = [], works = [], fire = [], stones = [], reef = [[], [], [], []], weed = []; L.fires = [];
  const bx = (l, x, y, z, sx, sy, sz, c, o) => l.push({ x, y, z, sx, sy, sz, c, ...o }), lf = (x, y, z, sx, sy, sz, v = .7 + rnd() * .55) => bx(leaf, x, y, z, sx, sy, sz, b.leaf, { v, ry: rnd() * 6.3, rx: rnd() * .6 }), fl = (x, y, z, s) => bx(bloom, x, y, z, s, s * .7, s, b.bloom, { v: .75 + rnd() * .5, ry: rnd() * 6 });
  const add = (geo, m, sh = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = sh; o.receiveShadow = true; g.add(o); return o; }, C = c => ({ color: c });
  const spinner = (x, y, z, r, speed, tilt) => { const m = new THREE.Mesh(tor, gold1); m.position.set(x, y, z); m.scale.setScalar(r); m.rotation.set(tilt, 0, 0); m.castShadow = true; const s = new THREE.Mesh(chunk, mat(pick([0x9a4a30, 0x3a6a9a, 0xc8b890]))); s.position.x = 1; s.scale.setScalar(.22); m.add(s); g.add(m); L.spin.push({ m, speed }); };
  const coral = (x, z, s, y = 0) => bx(reef[rnd() * 4 | 0], x, y, z, s * (.8 + rnd() * .5), s * (.7 + rnd() * .7), s * (.8 + rnd() * .5), pick(b.coral), { ry: rnd() * 6, v: .9 + rnd() * .7 }), kelp = (x, y, z, h) => bx(weed, x, y, z, .8 + rnd() * .5, h, .8 + rnd() * .5, b.leaf, { v: .5 + rnd() * .7, ry: rnd() * 6 });
  // ground, shorelines and water
  add(new THREE.PlaneGeometry(N * T, N * T).rotateX(-Math.PI / 2), sm('floor', C(b.stone)), false); add(new THREE.PlaneGeometry(620, 620).rotateX(-Math.PI / 2), waterMat(L, b), false).position.y = -1.9;
  const loops = City.shoreLoops(L.sd, FW, K, (x, z) => shoreAt(x, z, L.sd), (x, z) => { const q = shore(Pn, x, z); return q[1] < -.3 && q[2] ? -9 : q[1]; }), isles = Pn.holes.filter(h => h.isle).map(h => City.shift(City.circle(h.isle, 1, 72), h.x, h.z)), far = Pn.R ? City.neighbours(Pn) : [City.circle(66, -1), City.circle(84, 1), City.circle(96, -1)], all = [...loops, ...isles, ...far], PR = City.PROFILE;
  add(City.sweep(all, PR.coping), sm('plain', C(b.wall))); add(City.sweep(all, PR.band), gold1); add(City.sweep(all, PR.wall), sm('quay', { ...C(b.wall), side: 2 })); add(City.sweep(loops, PR.rail), sm('plain', C(b.wall)));
  City.along(loops, .78, (p, i) => { const x = p.x - p.nx * .39, z = p.z - p.nz * .39; if (i % 6) bx(bal, x, 0, z, 1, 1, 1, b.wall); else { bx(posts, x, .56, z, .42, 1.12, .42, b.wall, { ry: Math.atan2(p.nx, p.nz) }); bx(posts, x, 1.14, z, .54, .1, .54, b.wall, { ry: Math.atan2(p.nx, p.nz) }); bx(balls, x, 1.33, z, .34, .34, .34, G1); } });
  City.along([...loops, ...isles], 11, p => { if (!p.b && p.nx + p.nz > .25) { const o = { ry: Math.atan2(p.nx, p.nz) }; bx(spouts, p.x, -.1, p.z, 1, 1, 1, G1, o); if (!b.sea) bx(fall, p.x, 0, p.z, 1.1, 1, 1, 0xffffff, o); } });
  if (b.sea) City.along([...loops, ...isles], LITE ? 2.6 : 1.7, p => { if (p.b) return; if (rnd() < .55) { const q = 1.1 + rnd() * 2.2; kelp(p.x + p.nx * q, -1.9, p.z + p.nz * q, 2 + rnd() * 2); } if (rnd() < .36) coral(p.x - p.nx * (1.1 + rnd() * .5), p.z - p.nz * (1.1 + rnd() * .5), .6 + rnd() * .6); }), City.along([...loops], 1.9, p => { if (!p.b && rnd() < .3) coral(p.x + p.nx * .35, p.z + p.nz * .35, .6 + rnd() * .6, -1.1); });
  if (b.sea) for (let k = 0, n = 0; k < 900 && n < (Pn.hub ? 14 : 70); k++) { const x = (rnd() * 2 - 1) * (Pn.hub ? 26 : 92), z = (rnd() * 2 - 1) * (Pn.hub ? 26 : 92); if (shoreAt(x, z, L.sd) < 2 || Math.hypot(x, z) < 13) continue; n++; for (let q = 0, m = ri(3, 6); q < m; q++) coral(x + rnd() * 1.8 - .9, z + rnd() * 1.8 - .9, .3 + rnd() * .45); }
  for (const h of Pn.holes) if (h.isle) { const d = add(new THREE.CircleGeometry(h.isle, 64).rotateX(-Math.PI / 2), sm('land', C(b.stone)), false); d.position.set(h.x, .02, h.z); if (h.kind === 'engine') { bx(peds, h.x, 0, h.z, 4.6, 1.2, 4.6, b.wall); bx(cry, h.x, 5.2, h.z, 2.2, 5, 2.2, 0xff5a3a); for (const [r, sp, ti] of [[2.6, .9, .4], [3.5, -.6, 1.1], [4.4, .4, 1.6], [5.2, -.25, .8]]) spinner(h.x, 5.2, h.z, r, sp, ti); for (let k = 0; k < 6; k++) { const a = k * 1.047; bx(works, h.x + Math.cos(a) * 4.3, 0, h.z + Math.sin(a) * 4.3, 1, 1, 1, 0xffffff, { ry: -a }); } const q = City.beam(uTime, 0xff7a4a, 1.6, 70); q.position.set(h.x, 5, h.z); g.add(q); }
    if (h.kind === 'tower') { bx(towers, h.x, 0, h.z, 1.75, 17, 1.75, b.wall, { ry: rnd() }); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; lf(h.x + Math.cos(a) * 2.6, .35, h.z + Math.sin(a) * 2.6, 1, .8, 1); } } }
  for (let k = 0, n = 0; Pn.lawns.length && k < 90000 && n < 4600; k++) { const e = Pn.R ? 98 : 50, x = (rnd() * 2 - 1) * e, z = (rnd() * 2 - 1) * e; if (lawn(Pn, x, z, shoreAt(x, z, L.sd)) < .3) continue; bx(tufts, x, 0, z, 1 + rnd() * .5, .6 + rnd() * .7, 1 + rnd() * .5, b.leaf, { v: .75 + rnd() * .5, ry: rnd() * 6 }); n++; }
  for (const o of L.obst) {
    const { x, z } = o; if (b.sea && o.r > .6) for (let k = 0; k < 3; k++) if (rnd() < .5) { const a = rnd() * 6.283; coral(x + Math.cos(a) * (o.r + .05), z + Math.sin(a) * (o.r + .05), .5 + rnd() * .55); }
    if (o.kind === 'kelp') { if (o.bed) { bx(bases, x, 0, z, 1, 1, 1, b.wall); bx(ringI, x, .74, z, .74, .74, .8, G1, { rx: Math.PI / 2 }); } for (let k = 0; k < 5; k++) kelp(x + Math.cos(k * 2.4) * .28 * (k ? 1 : 0), o.bed ? .6 : 0, z + Math.sin(k * 2.4) * .28 * (k ? 1 : 0), 2.6 + rnd() * 1.8); for (let k = 0; k < 3; k++) coral(x + Math.cos(k * 2.1) * .55, z + Math.sin(k * 2.1) * .55, .5, o.bed ? .7 : 0); }
    if (o.kind === 'turret') bx(turrets, x, 0, z, 1, 1, 1, b.wall, { ry: o.ry });
    if (o.kind === 'tent') { const q = { ry: o.ry + (rnd() - .5) * 1.6 }; bx(cloths, x, 0, z, 1, .95 + rnd() * .15, 1, pick([0xc9b58e, 0x9a5a44, 0x6a7f86, 0xb89a62, 0xd2c6ac, 0x7d8a5c]), q); bx(poles, x, 0, z, 1, 1, 1, 0xffffff, q); }
    if (o.kind === 'crates') bx(boxes, x, 0, z, 1, 1, 1, 0xffffff, { ry: rnd() * 6 }); if (o.kind === 'ruin') bx(ruins, x, 0, z, 1.05, 1, 1.05, b.wall, { ry: rnd() * 6 }); if (o.kind === 'gearworks') bx(works, x, 0, z, 1, 1, 1, 0xffffff, { ry: o.ry });
    if (o.kind === 'rubble') for (let k = 0, n = ri(4, 9); k < n; k++) { const a = rnd() * 6.283, q = rnd() ** .7 * 1.3, w = .16 + rnd() ** 2 * .5; bx(stones, x + Math.cos(a) * q, w * .22, z + Math.sin(a) * q, w * (1 + rnd()), w * .75, w * (1 + rnd() * .6), rnd() < .2 ? 0x7a3a2c : b.wall, { rx: rnd() * .7, ry: rnd() * 6, rz: rnd() * .6, v: .7 + rnd() * .35 }); }
    if (o.kind === 'brazier') { bx(cand, x, 0, z, 1.35, .75, 1.35, 0x6a4a34); for (let k = 0; k < 5; k++) bx(fire, x + Math.cos(k * 2.4) * .13 * (k ? 1 : 0), 1.4 + (k ? 0 : .12), z + Math.sin(k * 2.4) * .13 * (k ? 1 : 0), .24, .62 - k * .06, .24, 0xff7a1c, { rx: Math.sin(k) * .3, ry: k }); L.fires.push(o); }
    if (o.kind === 'colossal') { bx(col, x, 0, z, 1.75, 1.9, 1.75, 0xdfe4ec); bx(ringI, x, 1.15, z, .98, .98, 1.4, G1, { rx: Math.PI / 2 }); }
    if (o.kind === 'cypress') { bx(trunks, x, 0, z, .7, .5, .7, 0x5a4632, { ry: o.ry }); for (let k = 0; k < 7; k++) lf(x, .75 + k * .62, z, 1.45 - k * .17, 1.35, 1.45 - k * .17, .5 + rnd() * .3); }
    if (o.kind === 'king') { bx(peds, x, 0, z, 1.1, 1.1, 1.1, 0x3a3f4a); bx(ringI, x, 1.2, z, .8, .8, 1, G1, { rx: Math.PI / 2 }); bx(kings, x, 1.3, z, 1.45, 1.45, 1.45, 0xe0a83c, { ry: o.ry }); }
    if (o.kind === 'law') { bx(peds, x, 0, z, 1.75, .6, 1.75, b.wall); add(City.lathe([[1.25, .7], [1.25, .85], [.95, .9], [.95, .9], [.88, 6.3], [.88, 6.3], [1.15, 6.5], [1.15, 6.7], [.001, 6.7]], 40), sm('law', C(0xc85a28))).position.set(x, 0, z); bx(cry, x, 7.5, z, .6, 1.1, .6, b.aether); spinner(x, 7.5, z, 1.05, .6, .4); spinner(x, 7.5, z, 1.35, -.4, 1.1); }
    if (o.kind === 'column') { bx(col, x, 0, z, 1.15, 1, 1.15, b.wall); bx(ringI, x, 2.6, z, .78, .78, .78, b.aether, { rx: Math.PI / 2 }); bx(ringI, x, .62, z, .66, .66, 1.4, G1, { rx: Math.PI / 2 }); bx(ringI, x, 4.12, z, .56, .56, 1.2, G1, { rx: Math.PI / 2 }); }
    if (o.kind === 'tree') { bx(bases, x, 0, z, 1, 1, 1, b.wall); bx(ringI, x, .74, z, .74, .74, .8, G1, { rx: Math.PI / 2 }); bx(trunks, x, .65, z, 1, 1, 1, 0x6a5440, { ry: rnd() * 6 }); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = k ? .35 + (k % 3) * .22 : 0; lf(x + Math.cos(a) * r, 2.35 + (k % 4) * .24, z + Math.sin(a) * r, 1.25, 1, 1.25); } for (let k = 0; k < 9; k++) { const a = rnd() * 6.28, r = .5 + rnd() * .5; fl(x + Math.cos(a) * r, 2.2 + rnd(), z + Math.sin(a) * r, .1); } }
    if (o.kind === 'statue') { bx(peds, x, 0, z, 1, 1, 1, b.wall); bx(ringI, x, 1.1, z, .74, .74, 1, G1, { rx: Math.PI / 2 }); bx(stat, x, 1.18, z, 1.2, 1.2, 1.2, 0xf2ece0, { ry: .6 + rnd() * .5 }); }
    if (o.kind === 'orrery') { bx(peds, x, 0, z, 1.05, .8, 1.05, b.wall); bx(cand, x, .92, z, .9, .6, .9, G1); bx(cry, x, 2.1, z, .4, .7, .4, b.aether); spinner(x, 2.1, z, .7, 1.1, .5); spinner(x, 2.1, z, .95, -.7, 1.2); spinner(x, 2.1, z, 1.15, .45, 1.6); }
    if (o.kind === 'crystal') for (let k = 0; k < 11; k++) { const a = k * 2.4, t = .08 + k * .055, h = 2.1 - k * .15; bx(cry, x + Math.cos(a) * t, h * .4, z + Math.sin(a) * t, .32 - k * .012, h, .32 - k * .012, b.aether, { rx: Math.sin(a) * .45, rz: -Math.cos(a) * .45, ry: a, v: .45 + rnd() * .45 }); }
    if (o.kind === 'amphora') for (let k = 0; k < ri(1, 3); k++) { const X = x + rnd() * 1.4 - .7, Z = z + rnd() * 1.4 - .7; L.pots.push({ x: X, z: Z, i: pots.length }); bx(pots, X, 0, Z, 1, 1 + rnd() * .2, 1, pick([0xb85c34, 0xa84e2c, 0xc47244])); }
    if (o.kind === 'gear') bx(cogs, x, .03, z, 1, 1, 1, G1, { ry: rnd() * 6 }), bx(cogs, x + .75, .05, z + .5, .6, 1, .6, 0x8a5a34, { ry: rnd() * 6, rx: .12 });
    if (o.kind === 'flowers' && b.sea) { for (let k = 0; k < 5; k++) coral(x + rnd() * 1.6 - .8, z + rnd() * 1.6 - .8, .35 + rnd() * .5); } else if (o.kind === 'flowers') for (let k = 0; k < 16; k++) { const X = x + rnd() * 1.6 - .8, Z = z + rnd() * 1.6 - .8, h = .35 + rnd() * .5; bx(tufts, X, 0, Z, .9, h * 2.2, .9, b.leaf, { ry: rnd() * 6 }); if (k % 2) fl(X, h * .62, Z, .1); else lf(X, .14, Z, .4, .3, .4); }
    if (o.kind === 'lamp') { bx(cand, x, 0, z, 1.15, 1.1, 1.15, G1); bx(cry, x, 2.4, z, .36, 1, .36, b.aether); }
  }
  // the rings and mainland beyond the arena. 'far' is drawn only from the air.
  const ho = [[], [], []], hf = [[], [], []], tr = [], tf = [], out = new THREE.Group(), WH = b.homes, block = (x, z, near, big) => { const w = big * (1.5 + rnd() * 1.6), h = big * (1.3 + rnd() ** 2 * 4), k = rnd() * 3 | 0; bx((near ? ho : hf)[k], x, 0, z, w, h, w * (.7 + rnd() * .6), k === 2 && rnd() < .6 ? b.roof : pick(WH), { ry: Math.atan2(x, z) + pick([0, 1.571]), v: .82 + rnd() * .2 }); };
  if (!Pn.R) {
  for (let r = 70.4; r < 81; r += 2.5) for (let a = 0, n = Math.floor(r * 6.283 / 2.9); a < n; a++) { const t = (a + rnd() * .5) / n * 6.283, x = Math.cos(t) * r, z = Math.sin(t) * r; if (Math.abs(Math.sin(t * 2 + H45 * 2)) < .1) continue; rnd() < .62 ? block(x, z, 1, 1) : bx(tr, x, 0, z, 2.4 + rnd(), 2 + rnd() * 1.6, 2.4 + rnd(), b.leaf, { v: .4 + rnd() * .3, ry: rnd() * 6 }); }
  for (let k = 0; k < 5200; k++) { const t = rnd() * 6.283, r = 100 + rnd() ** .8 * 95, x = Math.cos(t) * r, z = Math.sin(t) * r, city = Math.sin(x * .07) * Math.cos(z * .06 + 1) + rnd() * .9 > .25 + (r - 100) * .006; city ? block(x, z, 0, .92) : bx(tf, x, 0, z, 2.6 + rnd() * 2, 2.2 + rnd() * 1.8, 2.6 + rnd() * 2, b.leaf, { v: .34 + rnd() * .3, ry: rnd() * 6 }); }
  for (const [r, n, s, h] of [[60, 5, 2.1, 20], [75, 8, 2.6, 27], [106, 9, 3, 34]]) for (let k = 0; k < n; k++) { const a = k / n * 6.283 + (r === 60 ? .3 : .15), x = Math.cos(a) * r, z = Math.sin(a) * r; bx(towers, x, 0, z, s, h * (.85 + rnd() * .3), s, b.wall, { ry: rnd() * 3 }); if (r === 60) { const L1 = [City.shift(City.circle(4.3, 1, 60), x, z)]; add(City.sweep(L1, PR.coping), sm('plain', C(b.wall))); add(City.sweep(L1, PR.wall), sm('quay', { ...C(b.wall), side: 2 })); const d = add(new THREE.CircleGeometry(4.3, 60).rotateX(-Math.PI / 2), sm('land', C(b.stone)), false); d.position.set(x, .02, z); } }
  bx(towers, Math.cos(5 * H45) * 76, 0, Math.sin(5 * H45) * 76, 6.4, 62, 6.4, b.wall, { ry: .3 }); { const q = City.beam(uTime, 0xff8a4a, 2.2, 90); q.position.set(Math.cos(5 * H45) * 76, 50, Math.sin(5 * H45) * 76); out.add(q); }
  for (const [r, n] of [[67.6, 26], [82.4, 30], [97.8, 34]]) for (let k = 0; k < n; k++) { const a = (k + .5) / n * 6.283; bx(turrets, Math.cos(a) * r, 0, Math.sin(a) * r, 1.15, 1.15, 1.15, b.wall, { ry: a }); }
  for (let k = 0; k < 4; k++) { const a = H45 + k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), o = { ry: -a }; for (const [m, l] of [[60, 12.4], [90, 12.4]]) { bx(pale, c * m, -.2, s * m, l, .5, 5, b.wall, o); for (const q of [-1, 1]) { bx(pale, c * m - s * q * 2.35, .35, s * m + c * q * 2.35, l, .7, .3, b.wall, o); for (let i = -1; i < 2; i++) bx(pale, c * (m + i * 3.4) - s * q * 1.8, -1.6, s * (m + i * 3.4) + c * q * 1.8, 1, 2.6, 1.1, b.wall, o); } } for (const q of [-1, 1]) bx(turrets, c * 67.6 - s * q * 3.6, 0, s * 67.6 + c * q * 3.6, 1.2, 1.3, 1.2, b.wall, o); }
  add(new THREE.RingGeometry(66.2, 83.8, 200, 1).rotateX(-Math.PI / 2), sm('land', C(b.stone)), false).position.y = .01; add(new THREE.RingGeometry(96.2, 300, 200, 1).rotateX(-Math.PI / 2), sm('land', C(b.stone)), false).position.y = .01;
  if (!Pn.hub) { const y = 9.3; add(City.sweep([City.circle(28.2, 1, 160).slice(60, 141)], [[-1.1, y], [-1.1, y + .9], [-1.4, y + 1], [-1.4, y + 1.5], [1.4, y + 1.5], [1.4, y + 1], [1.1, y + .9], [1.1, y], [-1.1, y]]), sm('plain', C(0xdfe4ec))); }
  } else {
    const P = (s, r) => { const a = H45 + s / Pn.R; return [Pn.C.x + Math.cos(a) * r, Pn.C.z + Math.sin(a) * r]; }, inn = Pn.R - Pn.hh, ou = Pn.R + Pn.hh, e = Pn.hw + Pn.side, land = add(new THREE.PlaneGeometry(700, 700).rotateX(-Math.PI / 2), sm('land', C(b.stone)), false); land.position.y = .01;
    const plot = (s, r, near) => { const [x, z] = P(s, r); if (r < 9) return; rnd() < (b.act % 4 === 2 ? .5 : .72) ? block(x, z, near, near ? .95 : .92) : bx(near ? tr : tf, x, 0, z, 2.3 + rnd() * 1.4, 2 + rnd() * 1.6, 2.3 + rnd() * 1.4, b.leaf, { v: .4 + rnd() * .3, ry: rnd() * 6 }); };
    for (const [r0, d] of [[inn - Pn.moat - 4.8, -1], [ou + Pn.moat + 4.8, 1]]) for (let q = 0; q < 34; q++) { const r = r0 + d * q * 2.9, near = q < 8; for (let s = -Math.min(170, r * 3); s < Math.min(170, r * 3); s += 3) if (rnd() < .86 - q * .006 && !(b.gate && d < 0 && Math.abs(s) < 7)) plot((s + rnd()) * Pn.R / Math.max(6, r), r + rnd(), near); }
    for (const q of [-1, 1]) for (let s = e + 5; s < Math.min(190, Pn.R * 3); s += 3) for (let r = inn + 5; r < ou - 4; r += 3) if (rnd() < .84) plot(q * (s + rnd()), r + rnd(), s < e + 26);
    for (let k = -4; k <= 4; k++) for (const [r, S, H1] of [[inn - Pn.moat - 3.4, 1.7, 15], [ou + Pn.moat + 14, 2, 19], [inn - 52, 2.6, 30]]) if (r > 24 && k !== 0) { const [x, z] = P(k * 27 * Pn.R / r, r); bx(towers, x, 0, z, S, H1 * (.85 + rnd() * .3), S, b.wall, { ry: rnd() * 3 }); }
    for (let k = -9; k <= 9; k++) for (const [r, o] of [[inn - Pn.moat - 1.7, 0], [ou + Pn.moat + 1.7, 0]]) { const [x, z] = P((k + .5) * 14 * Pn.R / r, r); bx(turrets, x, 0, z, 1.05, 1.05, 1.05, b.wall, { ry: H45 }); }
    { const r = 0, [x, z] = P(0, r); bx(towers, x, 0, z, 7, 58, 7, b.wall, { ry: .3 }); const q = City.beam(uTime, 0xff8a4a, 2.4, 110); q.position.set(x, 46, z); g.add(q); }
    // a causeway: sideways to the next district, or inward to the next act
    const way = (s0, r0, s1, r1, w) => { const [ax, az] = P(s0, r0), [cx, cz] = P(s1, r1), l = Math.hypot(cx - ax, cz - az), mx = (ax + cx) / 2, mz = (az + cz) / 2, ry = Math.atan2(ax - cx, az - cz), dx = (cx - ax) / l, dz = (cz - az) / l, O = { ry }; bx(pale, mx, -.24, mz, w, .5, l, b.wall, O); for (const q of [-1, 1]) { bx(pale, mx - dz * q * (w / 2 - .15), .4, mz + dx * q * (w / 2 - .15), .34, .8, l, b.wall, O); for (let k = 0; k < 4; k++) { const f = (k + .5) / 4 - .5; bx(pale, mx + dx * l * f - dz * q * w * .36, -1.6, mz + dz * l * f + dx * q * w * .36, 1.3, 2.6, 1.1, b.wall, O); } for (const [x, z] of [[cx + dx * .8, cz + dz * .8]]) bx(turrets, x - dz * q * (w / 2 + 1.5), 0, z + dx * q * (w / 2 + 1.5), 1.25, 1.35, 1.25, b.wall, O); } };
    if (b.gate) way(0, inn + .5, 0, inn - Pn.moat - .5, 9.5); else way(Pn.hw - .5, Pn.R, e + .5, Pn.R, 7.5);
  }
  const hm = sm('house'), cm2 = detail(new THREE.MeshStandardMaterial({ roughness: .95 })); City.houses.forEach((geo, k) => { inst(g, geo, hm, ho[k]); if (!LITE) inst(out, geo, hm, hf[k]); }); inst(g, City.clump, cm2, tr); if (!LITE) { inst(out, City.clumpFar, cm2, tf); if (!b.sea) out.add(City.clouds(uTime, uAir, NOISE, uNoise, uFbm)); g.add(out); g.userData.far = out; }
  let k0 = 0; const drive = b.sea ? mat(0x26302e) : glow(b.aether, 1.8), berth = (r, a, s, sp, cx = 0, cz = 0) => { const m = City.ship(mat, drive); m.scale.setScalar(s); g.add(m); if (b.sea) { m.position.set(cx + Math.cos(a) * r, -1.25, cz + Math.sin(a) * r); m.rotation.set(.1, -a + .3, k0++ % 2 ? .5 : -.42); return; } L.float.push({ m, r, a, sp, cx, cz, ph: rnd() * 6 }); };
  if (Pn.hub) { for (const k of [1, 3, 7]) berth(37.6, k * H45, 1, 0); for (let k = 0; k < 6; k++) berth(k % 2 ? 90 : 59.4, k * 1.05 + .5, 1.15, k % 2 ? .012 : 0); }
  if (Pn.R) { for (const h of Pn.holes) if (h.kind === 'dock' && h.r > 6.2) berth(0, rnd() * 6, .95, 0, h.x, h.z); for (let k = -2; k < 3; k++) for (const [r, q] of [[Pn.R - Pn.hh - 8, 9], [Pn.R + Pn.hh + 8, 0]]) if (!(b.gate && r < Pn.R && !k)) berth(r, H45 + (k * 34 + q) / Pn.R, 1.1, 0, Pn.C.x, Pn.C.z); }
  if (Pn.hub) hubPieces(L, g, b, sm, add, bx, { stat, ringI, cry, peds, cogs, G1, spinner });
  inst(g, City.tentCloth, detail(new THREE.MeshStandardMaterial({ side: 2, roughness: .95 })), cloths); for (const [geo, l] of [[City.tentPoles, poles], [City.crates, boxes]]) inst(g, geo, detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .88 })), l); inst(g, City.gearworks, detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .55 })), works); inst(g, City.ruin, sm('plain'), ruins); rocks.forEach((r, k) => inst(g, r, sm('plain'), stones.filter((_, i) => i % 3 === k)));
  inst(g, City.tower, sm('tower'), towers); inst(g, City.turret, sm('turret'), turrets); inst(g, City.prism, inG(.32), roof); inst(g, City.baluster, sm('plain'), bal); inst(g, post, sm('plain'), posts); inst(g, chunk, inG(.24), balls); inst(g, City.spout, inG(.28), spouts); inst(g, statueG, inG(.24, .8), kings);
  const fm = new THREE.ShaderMaterial({ ...City.fallShader(NOISE, 1), uniforms: { uTime, uNoise, uFbm } }); inst(g, City.cascade, fm, fall, false);
  inst(g, slab, sm('plain'), pale); inst(g, pillar, sm('plain'), col); inst(g, urnBase, sm('plain'), bases); inst(g, pedestal, sm('plain'), peds); inst(g, statueG, sm('plain'), stat);
  inst(g, box, inG(), metal); inst(g, tor, detail(new THREE.MeshStandardMaterial({ roughness: .28, metalness: .7 })), ringI); inst(g, candel, inG(.26), cand); inst(g, cog, inG(.36), cogs); inst(g, chunk, inG(.3), domes, false); inst(g, trunk, detail(new THREE.MeshStandardMaterial({ roughness: .95 })), trunks);
  const lm = new THREE.MeshStandardMaterial({ map: leafMap(), alphaTest: .45, side: 2, roughness: .62 }); lm.onBeforeCompile = s => { s.uniforms.uTime = uTime; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed+=sin(uTime*1.7+position.yzx*9.+instanceMatrix[3].x)*.018;'); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.09;'); };
  inst(g, spray, lm, leaf); inst(g, spray, new THREE.MeshStandardMaterial({ side: 2, roughness: .6 }), bloom, false);
  const cm = new THREE.MeshStandardMaterial({ roughness: .08, metalness: .1 }); cm.onBeforeCompile = s => { s.uniforms.uTime = uTime; s.fragmentShader = 'uniform float uTime;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat fr=1.-abs(dot(normal,normalize(vViewPosition)));totalEmissiveRadiance+=diffuseColor.rgb*(.35+pow(fr,2.5)*1.8);'); }; inst(g, quartz, detail(cm), cry); inst(g, quartz, new THREE.MeshStandardMaterial({ emissive: 0xff5a10, emissiveIntensity: 1.5, roughness: 1 }), fire, false);
  if (b.sea) { const rm = detail(new THREE.MeshStandardMaterial({ roughness: .9 }), uDry); Reef.corals.forEach((geo, k) => inst(g, geo, rm, reef[k], !LITE)); inst(g, Reef.kelp, Reef.kelpMat(uTime), weed, false); L.fish = Reef.shoal(); g.add(L.fish.m); }
  L.potMesh = inst(g, jar, sm('pot'), pots);
  const km = new THREE.MeshStandardMaterial({ side: 2, roughness: .8 }); km.onBeforeCompile = s => { s.uniforms.uTime = uTime; s.vertexShader = 'uniform float uTime;varying float vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=uv.y;transformed.xz+=vec2(sin(uTime*1.7+instanceMatrix[3].x*.6),cos(uTime*1.3+instanceMatrix[3].z*.5))*uv.y*uv.y*.05;'); s.fragmentShader = 'varying float vT;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.35+vT*.95;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); }; inst(g, City.tuft, km, tufts, false);
  const flatPlane = (size, y, o) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 w;void main(){w=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', ...o })); m.position.y = y; g.add(m); return m; };
  if (LITE && !b.sea) flatPlane(500, .035, { transparent: true, depthWrite: false, uniforms: { uTime, uNoise, uFbm }, fragmentShader: 'varying vec2 w;uniform float uTime;' + NOISE + 'void main(){float n=fb(w*.085+vec2(uTime*.022,uTime*.013));gl_FragColor=vec4(.008,.014,.035,smoothstep(.6,.38,n)*.42);}' });   // drifting cloud shadow
  return g;
}
for (const o of [City.fountain, box, chunk, cone, tor, jar, spray, pillar, urnBase, pedestal, candel, trunk, quartz, cog, slab, post, ...rocks]) o.userData.keep = 1;
export function disposeLevel(g) { g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.userData.ao) o.userData.ao.dispose(); if (o.material?.map) o.material.map.dispose(); if (o.isMesh) { if (!o.geometry.userData.keep) o.geometry.dispose(); if (![...cache.values()].includes(o.material)) o.material.dispose(); } }); }

// ---------- collision ----------
const EDGE = .5;      // room taken by the balustrade
export const solid = (x, z) => shoreAt(x, z) < EDGE;
export function hitsProp(x, z) { const l = G.level.near.get(id(ti(x), ti(z))); if (l) for (const o of l) if (o.r > .6 && Math.hypot(o.x - x, o.z - z) < o.r) return true; return false; }
export function resolve(e, r) {
  const l = G.level.near.get(id(ti(e.x), ti(e.z))); let hit = false;
  if (l) for (const o of l) { const dx = e.x - o.x, dz = e.z - o.z, m = r + o.r, d2 = dx * dx + dz * dz; if (d2 < m * m && d2 > 1e-9) { const d = Math.sqrt(d2); e.x = o.x + dx / d * m; e.z = o.z + dz / d * m; hit = true; } }
  const s = shoreAt(e.x, e.z), m = r + EDGE; if (s < m) { const h = .3, gx = shoreAt(e.x + h, e.z) - shoreAt(e.x - h, e.z), gz = shoreAt(e.x, e.z + h) - shoreAt(e.x, e.z - h), g = Math.hypot(gx, gz); if (g > 1e-5) { e.x += gx / g * (m - s); e.z += gz / g * (m - s); hit = true; } }
  return hit;
}
export function move(e, dx, dz, r) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .45)); let hit = false;
  for (let k = 0; k < n; k++) { const ox = e.x, oz = e.z; e.x += dx / n; e.z += dz / n; if (resolve(e, r)) hit = true; if (solid(e.x, e.z)) { e.x = ox; e.z = oz; return true; } }
  return hit;
}
const queue = new Int32Array(N * N);
export function flood(p) {      // distance field toward the player, shared by the whole horde
  const L = G.level, f = L.flow; f.fill(-1); let h = 0, t = 0; const s = id(ti(p.x), ti(p.z)); f[s] = 0; queue[t++] = s;
  while (h < t) { const c = queue[h++]; for (const n of [c - 1, c + 1, c - N, c + N]) if (f[n] < 0 && L.grid[n] && !L.block[n]) { f[n] = f[c] + 1; queue[t++] = n; } }
}
export function flowDir(e) {
  const f = G.level.flow, i = ti(e.x), j = ti(e.z); let best = 1e9, bx = 0, bz = 0;
  for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { if (!p && !q) continue; const v = f[id(i + p, j + q)]; if (v < 0) continue; if (p && q && (f[id(i + p, j)] < 0 || f[id(i, j + q)] < 0)) continue; const c = v + (p && q ? -.3 : 0); if (c < best) { best = c; bx = wx(i + p) - e.x; bz = wx(j + q) - e.z; } }
  const d = Math.hypot(bx, bz) || 1; return [bx / d, bz / d];
}
export const reachable = (x, z) => { const k = id(ti(x), ti(z)); return G.level.flow[k] >= 0; };
export { mergeGeometries };
