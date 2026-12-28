import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { G, clamp, lerp, dist, loadMeta, saveMeta, tide } from './state.js';
import { HALLS, HALF, isEnd, sunk, TRAITS, TRAIT_MAX, ABILITIES, ABILITY_MAX, ABILITY_SLOTS, here, own, GEAR, SLOTS, RANKS, statLine, xpNeed } from './data.js';
import { generate, buildLevel, disposeLevel, uTime, uAir, uHero, uQuake, uSea, env, flood, glow, cullLevel, finish } from './world.js';
import { AtmosPass } from './atmos.js';
import * as FX from './fx.js';
import * as CB from './combat.js';
import { Crowd, well, chest } from './models.js';
import { ui, gearLines, setActions } from './ui.js';
import { SCENES } from './story.js';
import { input, initInput, poll, took } from './input.js';
import { LITE, TEST, firstTier, saveTier } from './device.js';
import { initAudio, sfx, toggleMute, water } from './audio.js';

const $ = i => document.getElementById(i), canvas = $('view'), ov = $('over');
G.meta = loadMeta(); G.ui = ui;
// Test version: all districts won, all gear at full rank. at: the point in the story the fountain court shows, which follows the last run played.
if (TEST) { const m = G.meta; m.done = HALLS.map((_, i) => i); m.owned = GEAR.map(g => g.id); for (const g of m.owned) m.rank[g] = RANKS; m.pearls = Math.max(m.pearls, 99999); m.seen = [9.5]; m.at ??= HALF; }
const renderer = new THREE.WebGLRenderer({ canvas, antialias: LITE, alpha: false, stencil: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = LITE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a4a78);
{ // small painted sky so gold and polished marble have something to reflect
  const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.SphereGeometry(10, 24, 16), new THREE.ShaderMaterial({ side: 1, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 c=mix(vec3(1.5,1.25,.95),vec3(.25,.55,1.05),smoothstep(0.,.6,p.y));c=mix(vec3(.5,.42,.34),c,smoothstep(-.15,.05,p.y));c+=vec3(9.,8.,6.)*smoothstep(.965,.99,dot(p,normalize(vec3(-.3,.75,.6))));gl_FragColor=vec4(c,1.);}' })); s.add(m);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = env.map = pm.fromScene(s, .03).texture; scene.environmentIntensity = .24; pm.dispose();
}
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -260, 420), OFF = new THREE.Vector3(1, 1.28, 1).multiplyScalar(32);
const hemi = new THREE.HemisphereLight(), moon = new THREE.DirectionalLight(), torch = new THREE.PointLight(0xffe2b8, 10, 14, 1.5);
moon.castShadow = true; moon.shadow.mapSize.set(LITE ? 1280 : 2048, LITE ? 1280 : 2048); Object.assign(moon.shadow.camera, { left: -25, right: 25, top: 25, bottom: -25, near: 1, far: 90 }); moon.shadow.bias = -.0006; moon.shadow.normalBias = .05; moon.shadow.radius = 3;
scene.add(hemi, moon, moon.target, torch);
// aether ring under the hero, with a pointer toward the aim, so they never get lost in a crowd
const halo = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: 0x18d8ff, transparent: true, opacity: .95, depthWrite: false, side: 2, toneMapped: false }), flat = g => new THREE.Mesh(g.rotateX(-Math.PI / 2), m); const back = new THREE.Mesh(new THREE.CircleGeometry(1.12, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x06385c, transparent: true, opacity: .5, depthWrite: false })); const tip = flat(new THREE.CircleGeometry(.3, 3, Math.PI * .5)); tip.position.z = -1.42; tip.rotation.y = 0; const h = new THREE.Group(); h.rotation.y = Math.PI; h.add(tip); halo.add(back, flat(new THREE.RingGeometry(.98, 1.12, 44)), h); back.renderOrder = -1; }
halo.position.y = .08; scene.add(halo);
const mark = new THREE.Mesh(new THREE.OctahedronGeometry(.2, 0), new THREE.MeshBasicMaterial({ color: 0x18e0ff, depthTest: false, transparent: true, toneMapped: false })); mark.scale.y = 1.7; mark.renderOrder = 9; scene.add(mark);
const lamps = [...Array(LITE ? 2 : 6)].map(() => { const l = new THREE.PointLight(0xffffff, 0, 15, 1.5), f = new THREE.Group(); scene.add(l, f); return { l, f, o: null }; });
FX.initFx(scene, ov.getContext('2d')); CB.initCombat(scene);

const composer = LITE ? null : new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })), atmos = LITE ? null : new AtmosPass(scene, cam, moon), bloom = LITE ? null : new UnrealBloomPass(new THREE.Vector2(1, 1), .5, .62, .82);
if (LITE) scene.fog = new THREE.Fog(0x506070, .5, 0);
if (bloom) { const m = bloom.materialHighPassFilter; m.fragmentShader = m.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = texture2D( tDiffuse, vUv ); if (!(dot(texel, texel) < 1e8)) texel = vec4(0., 0., 0., 1.);'); }      // one invalid pixel must not spread through the blur and black out the picture
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tint: { value: new THREE.Vector3(1, 1, 1) }, t: { value: 0 }, low: { value: 0 }, px: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform sampler2D tDiffuse;uniform vec3 tint;uniform vec2 px;uniform float t,low;
void main(){vec3 c=texture2D(tDiffuse,v).rgb,sb=(texture2D(tDiffuse,v+vec2(px.x,0.)).rgb+texture2D(tDiffuse,v-vec2(px.x,0.)).rgb+texture2D(tDiffuse,v+vec2(0.,px.y)).rgb+texture2D(tDiffuse,v-vec2(0.,px.y)).rgb)*.25;c=clamp(c+clamp(c-sb,-.09,.09)*.55,0.,1.);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.04);c=mix(c,c*c*(3.-2.*c),.5)*tint;vec2 q=(v-.5)*vec2(1.05,1.2);float d=dot(q,q);c*=1.-smoothstep(.12,.72,d)*.58;c.r+=low*smoothstep(.12,.5,d)*.2*(.7+.3*sin(t*5.));
vec2 gp=floor(gl_FragCoord.xy/1.25)+floor(fract(t*.37)*60.)*vec2(17.,43.);float n=fract(sin(dot(gp,vec2(12.9898,78.233)))*43758.5)+fract(sin(dot(gp+7.,vec2(39.346,11.135)))*24634.6)-1.;c+=n*.034*(1.-.65*dot(c,vec3(.3,.59,.11)));gl_FragColor=vec4(c,1.);}` });
if (composer) { composer.addPass(atmos); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(grade); }
// Steps taken when frames run late. Shadows give way before sharpness does.
const TIERS = LITE ? [{ q: 1.75 }, { q: 1.5, every: 3 }, { q: 1.5, every: 3, foes: 0 }, { q: 1.25, every: 4, foes: 0 }, { q: 1.1, every: 4, foes: 0 }, { q: 1, foes: 0, off: 1 }, { q: .85, foes: 0, off: 1 }] : [{ q: 1.75 }, { q: 1.5 }, { q: 1.25, aa: 0 }, { q: 1, aa: 0 }, { q: 1, aa: 0, air: 0 }, { q: .8, aa: 0, air: 0, foes: 0, bloom: 0 }, { q: .6, aa: 0, air: 0, foes: 0, bloom: 0 }];
let W = 1, H = 1, tier = firstTier, quality = 1, view = 11, shadowEvery = 1, tick = 0;
function setTier(n) { tier = Math.min(TIERS.length - 1, n); const t = TIERS[tier]; quality = window.__q || Math.min(devicePixelRatio || 1, t.q); shadowEvery = t.every || (LITE ? 2 : 1); moon.castShadow = !t.off; CB.foeShadows(t.foes !== 0); FX.setDensity(LITE ? (tier < 3 ? .6 : tier < 5 ? .45 : .3) : tier < 3 ? 1 : .6); if (composer) { bloom.enabled = t.bloom !== 0; atmos.on = t.air !== 0; if (t.aa === 0 && atmos.full.samples) { atmos.full.samples = 0; atmos.full.dispose(); } } resize(); }
const short = () => innerHeight <= 560 && innerWidth > innerHeight;      // a phone on its side
function resize() { if (!innerWidth || !innerHeight) return; W = innerWidth; H = innerHeight; const a = W / H, d = Math.min(devicePixelRatio || 1, LITE ? 1.5 : 2); view = window.__view || (a < 1 ? clamp(7.6 / a, 11, 15) : short() ? 9.6 : 11); renderer.setPixelRatio(quality); renderer.setSize(W, H, false); if (composer) { composer.setPixelRatio(quality); composer.setSize(W, H); } culled = null; grade.uniforms.px.value.set(1 / (W * quality), 1 / (H * quality)); ov.width = W * d; ov.height = H * d; ov.getContext('2d').setTransform(d, 0, 0, d, 0, 0); }
let culled = null; renderer.shadowMap.autoUpdate = false; addEventListener('resize', resize); setTier(tier);

const COOL = new THREE.Color(0x4a6a9a), LOW = new THREE.Color(0xffa860), FIRE = new THREE.Color(0xff8a3c); let warm = 0, mesh; const classes = {};
function load(hall, seed) {
  FX.clearFx(); CB.clearAll(); if (mesh) { scene.remove(mesh); disposeLevel(mesh); } G.hall = hall; const L = G.level = generate(hall, seed), b = L.biome, sea = !!b.sea; uSea.value = sea ? 1 : 0; tide.on = sea; water(); scene.background.set(sea ? 0x02202a : 0x0a4a78); scene.environmentIntensity = sea ? .13 : .24; mesh = buildLevel(L); scene.add(mesh); finish(scene); culled = null; warm = 1.5;
  for (const k in classes) classes[k].end(); hemi.color.set(b.hemi[0]).lerp(COOL, .5); hemi.groundColor.set(b.hemi[1]).multiplyScalar(.6); hemi.intensity = b.hemiI * (hall < 0 ? .85 : .55); moon.color.set(b.sun).lerp(LOW, sea ? 0 : .16); moon.intensity = b.sunI * (hall < 0 ? 1.25 : 1.22); { const f = sea ? new THREE.Color(b.hemi[0]).multiplyScalar(.62) : new THREE.Color(b.aether).lerp(COOL, .8); if (LITE) scene.fog.color.copy(f).multiplyScalar(.55); else { const u = atmos.join.uniforms; u.uSunC.value.copy(moon.color).multiplyScalar(.3); u.uSky.value.copy(f).multiplyScalar(sea ? .34 : .16); u.uGlow.value.set(b.aether).multiplyScalar(.5); } } grade.uniforms.tint.value.set(...b.grade); if (LITE) { const t = new THREE.Color(...b.grade); hemi.color.multiply(t); moon.color.multiply(t); } const fm = glow(b.aether, 1.8);
  for (const s of lamps) { s.o = null; s.l.color.set(b.aether); s.f.clear(); for (let k = 0; k < 2; k++) { const f = new THREE.Mesh(flameG, fm); f.scale.setScalar(1 - k * .25); s.f.add(f); } }
  flood({ x: 0, z: 0 });
}
const flameG = new THREE.TorusGeometry(.62, .035, 5, 32);
const focus = new THREE.Vector3();
function start(hall) {
  if (TEST) { G.meta.at = hall; saveMeta(); } G.time = 0; G.quake = 0; load(hall, (Math.random() * 1e9) | 0); const m = G.meta, H = HALLS[hall]; G.run = { t: 0, lvl: 1, xp: 0, kills: 0, pearls: 0, dealt: 0, traits: {}, abil: { [own(m.hero)[0].id]: 1 }, cds: {}, gear: { ...m.loadout }, found: [], rerolls: (m.up.reroll || 0) + 1, pend: [], events: [], lord: null }; G.run.events = CB.schedule();
  CB.makePlayer(m.hero); focus.set(0, 0, 0); G.level.chests.forEach(c => CB.thing('chest', c.x, c.z)); air = LITE || G.reduced || window.__test ? 0 : .62;
  const begin = () => { ui.screen(); $('hud').hidden = false; G.mode = 'play'; ui.toast(H.name, isEnd(hall) ? H.sea ? 'Break the heart of the Engine.' : 'Do not let the hammer fall.' : `Hold out until ${H.lordName} comes, and win the way inward.`); }; if (tells(hall)) { G.mode = 'scene'; ui.scene(hall, begin); } else begin();
}
// Each scene plays once by itself
const tells = at => { const m = G.meta; if (window.__test && !window.__scenes || !SCENES.some(s => s.at === at) || m.seen.includes(at) && !(TEST && at !== 9.5)) return false; m.seen.push(at); saveMeta(); return true; };
let air = LITE ? 0 : 1, seen = false, skipped = 0;
function home() { G.run = null; G.quake = 0; load(-1, 7); const L = G.level, w = well(), c = chest(); w.position.set(L.door.x, 0, L.door.z); w.rotation.y = Math.PI / 4; w.scale.setScalar(.8); c.position.set(L.vault.x, 0, L.vault.z); c.rotation.y = Math.PI / 4 - .25; c.scale.setScalar(1.55); c.userData.lid.rotation.x = -.9; mesh.add(w, c); air = LITE || seen || window.__test ? 0 : 1; seen = true; pickHero(G.meta.hero); ui.hub(); if (sunk(G.meta) && tells(9.5)) ui.scene(9.5, () => ui.hub()); }
function pickHero(k) { const h = G.level.heroes.find(o => o.k === k && o.open) || G.level.heroes[0]; G.meta.hero = h.k; if (G.player) scene.remove(G.player.m.root); G.run = { lvl: 1, traits: {}, gear: { ...G.meta.loadout }, abil: {}, cds: {} }; const p = CB.makePlayer(h.k); G.stats = { hp: p.maxHp, dmg: p.dmg, rate: p.rate, speed: p.speed, def: p.def }; G.run = null; p.x = h.x; p.z = h.z; p.ang = p.aim = h.ang; focus.set(0, 0, 0); }
const project = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
// Everything picked up goes to the chest at the fountain, win or lose. A second copy tempers the first.
G.onEnd = won => { if (G.mode === 'end' || !G.run) return; const r = G.run, m = G.meta, got = r.pearls + Math.floor(r.t / 12) + (won ? 40 + 20 * G.hall : 0), first = won && !m.done.includes(G.hall); m.pearls += got; m.best = Math.max(m.best, Math.floor(r.t)); m.runs++;
  const haul = r.found.map(id => { const own = m.owned.includes(id), k = m.rank[id] || 1; if (!own) { m.owned.push(id); m.rank[id] = 1; return [id, 'New']; } if (k < RANKS) { m.rank[id] = k + 1; return [id, `Tempered to ${k + 1}`]; } m.pearls += 25; return [id, 'Sold for 25']; }); if (first) m.done.push(G.hall); if (TEST && won) { m.at = G.hall + 1; if (isEnd(G.hall)) m.seen = []; } saveMeta(); G.mode = 'end'; sfx(won ? 'level' : 'die'); ui.end(won, got, haul, first); };
setActions({ picture: d => { if (d) { setTier(Math.max(0, tier + d)); saveTier(tier); warm = 1; } return TIERS.length - tier; }, pictures: TIERS.length, start, home, pickHero, end: G.onEnd });

// ---------- levelling, gear, the well ----------
G.gainXp = n => { const r = G.run; r.xp += n * (1 + G.player.s.xp); while (r.xp >= xpNeed(r.lvl)) { r.xp -= xpNeed(r.lvl); r.lvl++; r.pend.push('level'); CB.recalc(); sfx('level'); FX.wave(G.player.x, G.player.z, 4, 0xf0a010, .5); } };
const byId = (a, i) => a.find(x => x.id === i);
function rollLevel() {
  const r = G.run, mine = own(G.meta.hero), ab = Object.keys(r.abil).filter(k => k !== mine[0].id), pool = []; const early = !ab.length;      // the skill a class starts with does not use up a place
  for (const a of ABILITIES) { if (a.cls && a.cls !== G.meta.hero) continue; const l = r.abil[a.id] || 0; if (l ? l < ABILITY_MAX : ab.length < ABILITY_SLOTS) pool.push({ a, w: (early && !l ? 6 : l ? 1.7 : r.lvl > ab.length * 4 ? 1.8 : .5) * (a.cls && !l ? 3 : 1) }); }
  for (const t of TRAITS) if ((r.traits[t.id] || 0) < TRAIT_MAX && (!t.only || t.only.includes(G.meta.hero))) pool.push({ t, w: r.traits[t.id] ? 1.2 : 1 });
  const out = []; while (out.length < 3 && pool.length) { let s = Math.random() * pool.reduce((x, y) => x + y.w, 0), i = 0; while (i < pool.length - 1 && (s -= pool[i].w) > 0) i++; out.push(pool.splice(i, 1)[0]); } return out;
}
function levelUp() {
  const r = G.run, o = rollLevel(); if (!o.length) { CB.heal(30); return; }
  const say = ({ a }) => { const q = here(a), l = r.abil[a.id]; return { name: q.name, icon: q.icon || a.id, rare: 1, tag: (a.cls ? 'Class skill' : l ? 'Ability' : 'New ability') + (l ? `, rank ${l + 1}` : ''), lines: [l ? q.up : q.d] }; };
  ui.choose(`Level ${r.lvl - r.pend.filter(x => x === 'level').length}`, null, o.map(({ a, t }) => a ? say({ a }) : { name: here(t).name, icon: 'trait', tag: r.traits[t.id] ? `Trait, ${r.traits[t.id]} of ${TRAIT_MAX} held` : 'Trait', lines: Object.entries(t.s).map(statLine) }),
    i => { const { a, t } = o[i]; if (a) r.abil[a.id] = (r.abil[a.id] || 0) + 1; else r.traits[t.id] = (r.traits[t.id] || 0) + 1; CB.recalc(); }, [{ label: `Reroll (${r.rerolls} left)`, off: r.rerolls < 1, fn: () => { r.rerolls--; r.pend.unshift('again'); } }]);
}
function offerGear() {
  const r = G.run, pool = GEAR.filter(g => !r.found.includes(g.id)), o = []; while (o.length < 2 && pool.length) o.push(pool.splice(Math.random() * pool.length | 0, 1)[0]);
  ui.choose('Something still shines', 'Take one. It goes to your chest when the run ends, whatever happens.', o.map(g => { const c = r.gear[g.slot] && byId(GEAR, r.gear[g.slot]); return { name: g.name, icon: g.slot, rare: 1, tag: `${g.slot[0].toUpperCase() + g.slot.slice(1)}${G.meta.owned.includes(g.id) ? ', in your chest' : ''}`, lines: gearLines(g), note: c ? `Replaces ${c.name}: ${gearLines(c).join(', ')}` : 'Slot is empty' }; }), i => { r.gear[o[i].slot] = o[i].id; r.found.push(o[i].id); CB.recalc(); }, [{ label: 'Leave both for 15 drachmae', fn: () => { r.pearls += 15; } }]);
}
function things(dt) {
  const p = G.player;
  for (const t of [...G.things]) { if (t.m.userData.spin) t.m.userData.spin.rotation.y += dt * 2; const d = dist(t, p);
    if (d < t.r && !t.open) { t.open = 1; if (t.kind === 'gear') { G.run.pend.push('gear'); scene.remove(t.m); G.things.splice(G.things.indexOf(t), 1); } else { t.m.userData.lid.rotation.x = -1.9; sfx('smash'); FX.puff(t.x, 1, t.z, 0xc89a50, 20, 4); for (let k = 0; k < 6; k++) CB.drop('pearl', t.x, t.z, 2); if (Math.random() < .55) G.run.pend.push('gear'); else { CB.drop('heart', t.x, t.z, 40); CB.drop('stone', t.x, t.z, 0); } } } }
}

// ---------- loop ----------
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.9), hit = new THREE.Vector3(), v2 = new THREE.Vector2();
const aimPoint = () => { v2.set(input.mx / W * 2 - 1, 1 - input.my / H * 2); ray.setFromCamera(v2, cam); return ray.ray.intersectPlane(plane, hit); };
function step(dt) {
  G.time += dt; const r = G.run; if (!r.lord) r.t += dt; for (const t of [...G.timers]) if ((t.t -= dt) <= 0) { G.timers.splice(G.timers.indexOf(t), 1); t.fn(); }
  FX.updateTeles(dt); if (G.mode !== 'play') return; CB.updatePlayer(dt, input.mx || input.my ? aimPoint() : null); CB.director(dt); CB.updateFoes(dt); CB.updateShots(dt); CB.updateTides(dt); CB.updateZones(dt); CB.updateGems(dt); things(dt); CB.drawFoes();
  if (G.mode === 'play' && r.pend.length) { const k = r.pend.shift(); k === 'gear' ? offerGear() : levelUp(); }
}
function dressing(dt, now) {
  const p = G.player; uTime.value = now; const title = G.mode === 'title', tx = title ? 0 : p.x, tz = title ? 0 : p.z; focus.x = lerp(focus.x, tx, 1 - Math.exp(-dt * 8)); focus.z = lerp(focus.z, tz, 1 - Math.exp(-dt * 8));
  G.quake = Math.max(0, (G.quake || 0) - dt * .3); const T = G.run && HALLS[G.hall]; uQuake.value = lerp(uQuake.value, Math.min(1, T ? .05 + G.hall % HALF * .035 + .4 * Math.min(1, G.run.t / T.time) + G.quake * .3 + (isEnd(G.hall) ? .3 : 0) : G.level.biome.sea ? .3 : G.meta.done.length * .06), Math.min(1, dt * 1.5));
  G.shake = Math.max(0, G.shake - dt * 1.8); const goal = title && ui.aloft ? 1 : 0; air = G.reduced ? goal : lerp(air, goal, 1 - Math.exp(-dt * (title ? 1.5 : 2.3))); if (Math.abs(air - goal) < .002) air = goal; uAir.value = air; if (mesh.userData.far) mesh.userData.far.visible = air > .01; const s = G.shake ** 2 * 1.1, a = W / H, v0 = title ? W < H ? Math.min(17.5, 7.7 / a) : Math.max(8.9, Math.min(17, 9.6 / a)) : view, v = v0 * Math.pow((W < H ? 74 : 50) / v0, air), side = title && short(), sh = side ? 318 / H * v : title && ui.aloft && W > 900 ? -v * a * .4 * air : 0, up = title && !side ? -v * (W < H ? .3 : .1) * (1 - air) : 0;
  cam.left = -v * a + sh; cam.right = v * a + sh; cam.top = v + up; cam.bottom = -v + up; cam.updateProjectionMatrix(); cam.position.set(focus.x + (Math.random() - .5) * s, (title ? 1.2 : 0) + (Math.random() - .5) * s, focus.z).add(OFF); cam.lookAt(cam.position.x - OFF.x, cam.position.y - OFF.y, cam.position.z - OFF.z);
  uHero.value.set(p.x, title ? -999 : 1, p.z); const hf = LITE ? Math.max(19, v * 1.75, title ? 0 : v * Math.min(a, 2.4)) : Math.max(25, Math.min(125, v * 2.3)), sc = moon.shadow.camera; if (Math.abs(sc.right - hf) > hf * .015) { sc.right = sc.top = hf; sc.left = sc.bottom = -hf; sc.far = 90 + hf * 4; sc.updateProjectionMatrix(); moon.shadow.normalBias = .05 * hf / 25; } const md = 1 + (hf - 25) / 22; moon.position.set(focus.x - 22 * md, 20 * md, focus.z + 8 * md); moon.target.position.copy(focus); const fl = 1 + Math.sin(now * 9) * .04 + Math.sin(now * 23) * .03; torch.position.set(p.x + .6, 5, p.z + .6); torch.intensity = 21 * fl; if (LITE) { scene.fog.near = .38 * (1 - air) + (uSea.value ? 10 : 0); scene.fog.far = now % 3600; } else { const u = atmos.half.uniforms; u.uHero.value.copy(focus); u.uDense.value = (1 - air) * (title ? .3 : uSea.value ? 1.25 : 1); atmos.lamps.forEach((v, i) => { const o = lamps[i]?.o; o ? v.set(o.x, 2.2, o.z, lamps[i].l.intensity / 42) : v.set(0, 0, 0, 0); }); }
  // redo the visible set only after the view has moved a little, with that much slack around it
  G.sight = air > .02 ? null : { w: v * a + 1, d: v * 1.5 + 1 }; if (G.recull) { G.recull = 0; culled = null; } { const w = air > .02 ? 9999 : v * a + Math.abs(sh) + 3, d = air > .02 ? 9999 : (v + Math.abs(up)) * 1.5 + 3; if (!culled || culled.w !== w || culled.d !== d || (w < 9999 && Math.hypot(culled.x - focus.x, culled.z - focus.z) > 2.2)) { cullLevel(mesh, focus.x, focus.z, w, d); culled = { x: focus.x, z: focus.z, w, d }; } }
  const list = [...G.level.lamps, ...G.level.fires].filter(o => dist(o, focus) < 27).sort((m, n) => dist(m, focus) - dist(n, focus)).slice(0, lamps.length);
  for (const L of lamps) if (L.o && !list.includes(L.o)) L.o = null; for (const o of list) if (!lamps.some(L => L.o === o)) { const L = lamps.find(q => !q.o); if (L) { L.o = o; L.l.intensity = 0; L.l.position.set(o.x, 2.7, o.z); L.l.color.set(o.kind === 'brazier' ? FIRE : G.level.biome.aether); L.f.position.set(o.x, 2.35, o.z); } }
  lamps.forEach((L, i) => { const hot = L.o?.kind === 'brazier', g = L.o ? (hot ? 34 + Math.sin(now * 11 + i) * 3 + Math.sin(now * 27 + i * 5) * 2 : 25) * (1 + Math.sin(now * 2 + i * 2) * .15) : 0; L.l.intensity = lerp(L.l.intensity, g, Math.min(1, dt * 5)); L.f.visible = !!L.o && !hot; L.f.children.forEach((f, k) => { f.rotation.set(now * (k ? 1.3 : -.9) + i, now * .8 * (k ? -1 : 1), 0); }); if (L.o && !hot && Math.random() < dt * 4) FX.puff(L.o.x, 2, L.o.z, G.level.biome.aether, 1, .5, { up: 2, g: -1.5, size: .05, life: 1 }); });
  halo.position.x = p.x; halo.position.z = p.z; halo.rotation.y = p.aim; mark.visible = !title; mark.position.set(p.x, 3.35 + Math.sin(now * 3) * .12, p.z); mark.rotation.y = now * 2;
  for (const o of G.level.spin) { o.m.rotation.y = now * o.speed; o.m.rotation.x += dt * o.speed * .4; }
  G.level.fish?.move(now, focus.x, focus.z); if (uSea.value && Math.random() < dt * 12) { const bx = focus.x + (Math.random() - .5) * 34, bz = focus.z + (Math.random() - .5) * 26; for (let k = 0; k < 3; k++) FX.puff(bx + Math.random() * .4, .1 + k * .3, bz + Math.random() * .4, 0x9fdcec, 1, .25, { up: 2.6, g: -1.4, size: .05 + Math.random() * .06, life: 3 }); }
  for (const o of G.level.float) { const a = o.a + now * o.sp; o.m.position.set(o.cx + Math.cos(a) * o.r, -1.72 + Math.sin(now * 1.1 + o.ph) * .06, o.cz + Math.sin(a) * o.r); o.m.rotation.set(Math.sin(now * .8 + o.ph) * .02, -a, Math.sin(now + o.ph) * .035); }
  for (const h of G.level.steam) if (dist(h, focus) < 26 && Math.random() < dt * 5) { const a = Math.random() * 6.28, r = Math.random() * h.r; FX.puff(h.x + Math.cos(a) * r, -1.2, h.z + Math.sin(a) * r, 0xeaf6f4, 1, .3, { up: 1.4, g: -.5, size: .3, life: 2.4 }); }
  halo.visible = air < .5; if (title) { p.m.root.position.set(p.x, 0, p.z); p.m.root.rotation.y = p.ang; animTitle(dt); for (const h of G.level.heroes) if (h.open) { const c = classes[h.k] ||= new Crowd('hero:' + h.k, 1, scene); if (h.k !== G.meta.hero) c.put(h.x, 0, h.z, h.ang, 1.15, now * .35 + h.x, 0, 0, 0, null); c.end(); } $('screen').classList.toggle('flying', air > .12); if (!ui.aloft) ui.place(project); }
  for (const o of G.level.fires) if (dist(o, focus) < 24 && Math.random() < dt * 7) FX.puff(o.x, 1.7, o.z, 0xff7018, 1, .4, { k: FX.FIRE, up: 1.8, g: -1.2, size: .3, life: .6 }); if (Math.random() < dt * 9) FX.puff(focus.x + (Math.random() - .5) * 36, .1, focus.z + (Math.random() - .5) * 28, G.level.biome.aether, 1, .4, { up: 1.2, g: -.6, size: .045, life: 3 });
  grade.uniforms.t.value = now % 100; grade.uniforms.low.value = G.run && G.mode !== 'end' ? clamp(1 - p.hp / p.maxHp / .35, 0, 1) : 0;
}
import { animateHero } from './models.js';
const animTitle = dt => animateHero(G.player.m, uTime.value * .8, 0, null, dt);
let prev = performance.now(), slow = 0, frames = 0;
function frame(t) {
  requestAnimationFrame(frame); if (LITE && t - prev < 13) return; const real = (t - prev) / 1000; prev = t; const dt = Math.min(.05, Math.max(0, real)); if (document.hidden) return; if (innerWidth !== W || innerHeight !== H) resize(); poll(); if (G.mode !== 'play') input.pressed.delete('roll');
  if (took('mute')) ui.toast(toggleMute() ? 'Sound off' : 'Sound on', ''); if (took('auto')) { G.meta.auto = !G.meta.auto; saveMeta(); }
  if (took('pause')) { if (G.mode === 'play') ui.pause(); else if (G.mode === 'pause') { ui.screen(); G.mode = 'play'; } }
  if (G.mode === 'play') { step(dt); ui.hud(); } const fx = G.mode === 'choose' || G.mode === 'pause' ? 0 : dt; dressing(dt, t / 1000); FX.updateFx(fx, cam, W, H); renderer.info.autoReset = false; renderer.info.reset(); if (!lost && !$('screen').classList.contains('black') && !(window.__skip && ++skipped % window.__skip)) { if (moon.castShadow && tick++ % shadowEvery === 0) renderer.shadowMap.needsUpdate = true; composer ? composer.render(dt) : renderer.render(scene, cam); }
  // Late frames, however late, on any screen, move down a step; very late ones move down two
  if (!window.__test || window.__adapt) { if (warm > 0) { warm -= Math.min(real, .75); slow = frames = 0; } else { slow += Math.min(real, 2); frames++; if (slow > 1.5 && frames > 3 || slow > 4) { const f = slow / frames; if (f > .03 && tier < TIERS.length - 1) { setTier(tier + (f > .07 ? 2 : 1)); saveTier(tier); warm = .5; } slow = frames = 0; } } }
}
// If the graphics chip gives up, keep the save, step down and offer a way back in
let lost = false;
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; saveTier(Math.min(TIERS.length - 1, tier + 2)); saveMeta(); G.mode = 'lost'; const b = document.createElement('button'); b.className = 'main'; b.textContent = 'Reload'; b.onclick = () => location.reload(); const d = document.createElement('div'), h = document.createElement('h2'), p = document.createElement('p'); d.className = 'panel end'; h.textContent = 'The graphics stopped'; p.textContent = 'This device ran out of graphics memory. Your chest, upgrades and won districts are safe. The game will come back with lighter settings.'; d.append(h, p, b); ui.screen(d); });
initInput(canvas, initAudio);
addEventListener('pointerdown', initAudio); addEventListener('keydown', e => { if (G.mode === 'choose' && /^Digit[1-4]$/.test(e.code)) ui.keys?.(+e.code[5] - 1); });
$('autob').onclick = () => { G.meta.auto = !G.meta.auto; saveMeta(); }; $('pauseb').onclick = () => input.pressed.add('pause'); 
addEventListener('blur', () => { if (G.mode === 'play' && !window.__test) ui.pause(); });
home(); $('load').remove(); requestAnimationFrame(frame);
addEventListener('keydown', e => { if (e.key === 'Escape' && G.mode === 'title' && document.querySelector('#screen .panel')) { e.preventDefault(); ui.hub(); } });
canvas.addEventListener('pointerup', e => { if (G.mode !== 'title' || air > .3) return; let best = 80, hit = null; for (const [k, x, y, z] of ui.spots()) { const [a, b] = project(x, y, z), d = Math.hypot(a - e.clientX, b - e.clientY); if (d < best) { best = d; hit = k; } } if (hit) ui.press(hit); });
window.__game = { atmos, bloom, moon, renderer, setTier, tier: () => tier, LITE, scene, cam, home, HALLS, air: v => { air = v; }, info: renderer.info, resize, G, step, start, ui, input, CB, fx: dt => FX.updateFx(dt, cam, W, H) };
