// Hero, horde, abilities, projectiles and pickups.
import * as THREE from 'three';
import { G, clamp, lerp, angDiff, dist, after, pick, tide } from './state.js';
import { HEROES, FOES, HALLS, TRAITS, GEAR, UPGRADES, ABILITIES, STATS, SEA_NAMES, HALF, xpNeed, gearStats } from './data.js';
import { detail, glow, mat, move, solid, hitsProp, flood, flowDir, reachable, resolve, hidePot } from './world.js';
import * as MD from './models.js';
import { hostile, endHostile, tideRing, FIRE, puff, telegraph, cancelTeles, slash, wave, bolt, number, flames, smoke, sparks, flatFx, SHARD, ICE, BUBBLE, SMOKE, EMBER, FROST, VENOM, SPLASH } from './fx.js';
import { sfx } from './audio.js';
import { initSkills, resetSkills, classSkills, blocked, armour, struck, rolled, rolling, landed } from './skills.js';
import { input, took } from './input.js';

const R = Math.random, chance = p => R() < p, MAXF = 320;
let scene, crowds, shotPool, discPool, siegePool, gemPool, urchPool, shark;
const byId = (a, i) => a.find(x => x.id === i);
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
class Pool {
  constructor(geo, m, max) { this.m = new THREE.InstancedMesh(geo, m, max); this.m.frustumCulled = false; this.max = max; this.n = 0; for (let i = 0; i < max; i++) this.m.setColorAt(i, C.set(0)); this.m.count = 0; scene.add(this.m); }
  put(x, y, z, ry, sx, sy, sz, c, rx = 0) { if (this.n >= this.max) return; const i = this.n++; this.m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, 0, 'YXZ')), S.set(sx, sy, sz))); this.m.setColorAt(i, C.set(c)); }
  end() { this.m.count = this.n; this.n = 0; this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true; }
}
export function initCombat(sc) {
  scene = sc; crowds = {}; for (const t in FOES) crowds[t] = new MD.Crowd(t, t === 'thrall' ? MAXF : t === 'king' || t === 'kallias' ? 2 : 130, scene);
  const bm = () => new THREE.MeshBasicMaterial({ color: 0xffffff });
  shotPool = new Pool(new THREE.IcosahedronGeometry(1, 1), bm(), 500); gemPool = new Pool(new THREE.OctahedronGeometry(.2, 0), bm(), 600);
  discPool = new Pool(new THREE.LatheGeometry([[.001, .11], [.3, .1], [.34, .13], [.42, .12], [.6, .07], [.93, .035], [1, 0], [.93, -.035], [.42, -.12], [.001, -.12]].map(q => new THREE.Vector2(...q)), 26), new THREE.MeshStandardMaterial({ roughness: .28, metalness: .75, emissive: 0xc06a10, emissiveIntensity: .45, side: 2 }), 60);
  siegePool = new Pool(MD.bake('ballista'), detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .4 })), 6); siegePool.m.castShadow = true;
  const u = MD.bake('guard'); u.translate(0, -1, 0); urchPool = new Pool(u, detail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .5, side: 2, emissive: 0x1878a0, emissiveIntensity: .35 })), 12);
  shark = new THREE.Group(); const sm = MD.gilt();
  MD.add(shark, MD.ball(), sm, 0, 0, 0, .42, .42, 1.35); MD.add(shark, MD.cone(4), sm, 0, .5, 0, .08, .6, .3, -.4); MD.add(shark, MD.cone(4), sm, 0, .1, -1.45, .08, .9, .4, -1.2); for (const x of [-1, 1]) MD.add(shark, MD.cone(4), sm, x * .55, -.1, .2, .12, .8, .3, 0, 0, -x * 1.9);
  for (const x of [-1, 1]) MD.add(shark, MD.ball(), glow(0x20d0ff, 2), x * .3, .12, .95, .09); MD.add(shark, MD.cone(6), sm, 0, -.05, 1.5, .16, .6, .14, Math.PI / 2);
  shark.visible = false; scene.add(shark); initSkills(scene);
}

export const draw = { disc: (...a) => discPool.put(...a), shot: (...a) => shotPool.put(...a) };
// ---------- hero ----------
export function makePlayer(hero) {
  const h = HEROES[hero], m = MD.humanoid({ ...h.look, scale: 1.15 }); scene.add(m.root);
  G.player = { h, m, x: 0, z: 0, r: .45, ang: .8, aim: .8, hp: 0, cd: .5, atk: null, iv: 0, moving: 0, vx: 0, vz: 0, kx: 0, kz: 0, roll: null, rollCd: 0, rollWant: 0 }; m.root.rotation.order = 'YXZ'; recalc(); G.player.hp = G.player.maxHp; return G.player;
}
export function recalc() {
  const p = G.player, r = G.run, h = p.h, s = {}; for (const k in STATS) s[k] = 0; const add = (o, n = 1) => { for (const k in o) s[k] += o[k] * n; };
  for (const u of UPGRADES) if (u.s) add(u.s, G.meta.up[u.id] || 0); for (const k in r.traits) add(byId(TRAITS, k).s, r.traits[k]); for (const g of Object.values(r.gear)) if (g) add(gearStats(byId(GEAR, g), G.meta.rank[g]));
  const old = p.maxHp; p.s = s; p.maxHp = Math.max(20, h.hp + s.hp + (r.lvl - 1) * 2); if (old && p.maxHp > old) p.hp += p.maxHp - old; p.hp = Math.min(p.hp, p.maxHp);
  p.dmg = h.dmg * (1 + s.dmg); p.rate = h.rate * (1 + s.rate); p.area = 1 + s.area; p.crit = .05 + s.crit; p.critMul = 1.6 + s.critMul; p.def = h.def + s.def; p.speed = h.speed * (1 + s.speed); p.reach = 2.6 * (1 + s.reach); p.spell = (1 + s.spell) * (1 + s.dmg * .4) * (1 + r.lvl * .015); p.cool = 1 + s.cool;
}
// Dodge roll: a quick tumble the way you are moving (or facing). Nothing can hurt you until just before you are back on your feet.
export const ROLL = { T: .42, safe: .38, sp: 13.5, cool: 1.5 };
function startRoll(p, a) {
  p.roll = { t: 0, a }; p.rollWant = 0; p.rollCd = ROLL.cool; p.iv = Math.max(p.iv, ROLL.safe); p.kx = p.kz = 0; if (p.atk) { if (!p.atk.done) p.cd = 0; p.atk = null; }
  sfx('dash'); smoke(p.x, .2, p.z, 4, 0xa8957c, { spread: .4, size: .4, life: .6, dir: a + Math.PI, fan: 1.6, sp: 3 }); sparks(p.x, .2, p.z, 0x8fe4ff, 5, 6, { dir: a + Math.PI, fan: 1.4, up: 3 }); rolled(a);
}
// Turn the whole figure once about its middle, tucked in, on top of whatever pose it holds
function tumble(p) {
  const m = p.m, R0 = m.root, q = p.roll.t / ROLL.T, k = Math.sin(Math.PI * Math.min(1, q)), th = (q < .5 ? 2 * q * q : 1 - 2 * (1 - q) * (1 - q)) * 6.283, c = 1.12, h = lerp(c, .68, k), t = Math.min(1, k * 1.5), go = (o, v) => { o.rotation.x = lerp(o.rotation.x, v, t); };
  go(m.body, .95); go(m.head, .5); go(m.armR, -1.1); go(m.armL, -1.2); for (const l of m.legs) go(l, -1.7);
  R0.rotation.x = th; R0.position.set(p.x - Math.sin(p.ang) * c * Math.sin(th), h - c * Math.cos(th), p.z - Math.cos(p.ang) * c * Math.sin(th));
}
export const near = (x, z, r, skip) => { let b = null, bd = r; for (const e of G.foes) if (!e.dead && !(skip && skip.has(e))) { const d = Math.hypot(e.x - x, e.z - z) - e.r; if (d < bd) { bd = d; b = e; } } return b; };
export function updatePlayer(dt, aim) {
  const p = G.player, r = G.run, h = p.h; p.iv -= dt; p.cd -= dt; p.rollCd -= dt; p.rollWant -= dt; p.hp = Math.min(p.maxHp, p.hp + p.s.regen * dt);
  const dx = (input.x + input.y) * Math.SQRT1_2, dz = (input.y - input.x) * Math.SQRT1_2, mag = Math.hypot(dx, dz), k = 1 - Math.exp(-dt * 14);
  const t = near(p.x, p.z, h.kind === 'sweep' || h.kind === 'maul' ? h.range * p.area + 3 : 14);
  const melee = h.kind === 'sweep' || h.kind === 'maul', pot = t ? null : nearPot(p, melee ? h.range * (.55 + p.area * .45) - .3 : 6);
  if (G.meta.auto || input.touch || !aim) { if (pot) p.aim = Math.atan2(pot.x - p.x, pot.z - p.z); else if (t) p.aim = Math.atan2(t.x - p.x, t.z - p.z); else if (mag > .1) p.aim = Math.atan2(dx, dz); } else p.aim = Math.atan2(aim.x - p.x, aim.z - p.z);
  if (took('roll')) p.rollWant = .2; if (p.rollWant > 0 && p.rollCd <= 0 && !p.roll) startRoll(p, mag > .1 ? Math.atan2(dx, dz) : p.ang);
  const ro = p.roll; if (ro) { ro.t += dt; const v = ROLL.sp * (.75 + p.speed * .05) * (1.15 - .6 * ro.t / ROLL.T); p.vx = Math.sin(ro.a) * v; p.vz = Math.cos(ro.a) * v; p.ang = ro.a; if (chance(dt * 26)) smoke(p.x, .15, p.z, 1, 0xa8957c, { size: .34, life: .5, up: .8 }); if (chance(dt * 40)) puff(p.x, .7, p.z, 0x7fd8ff, 1, .3, { size: .16, up: .3, g: 0, life: .3 }); smash(p.x, p.z, .55); rolling(); if (ro.t >= ROLL.T) { p.roll = null; p.vx *= .5; p.vz *= .5; } }
  else { p.vx = lerp(p.vx, dx * p.speed, k); p.vz = lerp(p.vz, dz * p.speed, k); } const f = Math.exp(-dt * 9); p.kx *= f; p.kz *= f; move(p, (p.vx + p.kx) * dt, (p.vz + p.kz) * dt, p.r);
  if (!p.roll && p.cd <= 0 && (t || pot || (!G.meta.auto && !input.touch))) { p.cd = 1 / (p.rate * (p.rally > 0 ? 1.2 : 1)); p.combo = ((p.combo ?? 2) + 1) % 3; p.atk = { t: 0, T: Math.min(.52, .94 / p.rate), k: p.combo, type: h.disc ? 'disc' : h.kind === 'maul' ? 'maul' : h.look.weapon === 'blades' ? 'blades' : h.kind === 'sweep' ? 'trident' : h.kind === 'orb' ? 'staff' : h.kind === 'engineer' ? 'xbow' : 'bow', p: 0, ang: p.aim, n: 1 + Math.floor(p.s.multi) + (chance(p.s.multi % 1) ? 1 : 0) }; }
  if (p.atk) { const a = p.atk; a.t += dt; a.p = a.t / a.T; if (!a.done && a.p > .26) { a.done = 1; for (let i = 0; i < a.n; i++) i ? after(i * .13, () => strike(p.aim, i)) : strike(a.ang, 0); } if (a.p >= 1) p.atk = null; }
  const want = p.atk ? p.atk.ang : mag > .1 ? Math.atan2(dx, dz) : p.aim; p.ang += angDiff(want, p.ang) * (1 - Math.exp(-dt * 18)); p.moving = lerp(p.moving, mag, .2);
  p.m.root.position.set(p.x, 0, p.z); p.m.root.rotation.y = p.ang; p.m.root.rotation.x = 0; MD.animateHero(p.m, G.time * .85, p.moving, p.atk, dt); if (p.roll) tumble(p); if (h.kind === 'engineer') siege(dt); abilities(dt); classSkills(dt); void r;
}
// ---------- elements ----------
export const TINT = { burn: 0xff6a10, chill: 0x4ab8f0, zap: 0x2a78ff, venom: 0x58a81c };
const MARK = { ice: new THREE.Color(0x2a80c8), burn: new THREE.Color(0x8a2c04), venom: new THREE.Color(0x2c6408), zap: new THREE.Color(0x122a70) };
// burn: damage over 3 s. chill: slows, and the fourth in a row freezes. zap: takes a fifth more damage. venom: stacks to 10, and from 5 the machine slows and hits softer.
export const sick = e => e.venT > 0 && e.ven > 4;
// Fire sets poison off. The stacks burn up at once, hurting everything beside the machine. The blast itself carries no fire, so it cannot loop.
let blasts = 0, blastT = 0;
function combust(e) {
  if (!(e.venT > 0) || e.ven < 4) return; if (G.time > blastT || G.time < blastT - 1) { blastT = G.time + .12; blasts = 0; } if (++blasts > 5) return;
  const n = e.ven, dmg = n * e.venD * 4.5, r = (1.3 + n * .07) * G.player.area, x = e.x, z = e.z; e.ven = 0; e.venT = 0; gasFire(x, z, r); for (const q of [...G.foes]) if (!q.dead && Math.hypot(q.x - x, q.z - z) < r + q.r) hurtFoe(q, (q === e ? dmg : dmg * .6) * (q.lord ? .55 : 1), { spell: 1, push: 3, from: { x, z }, num: 'blast' });
}
const gasFire = (x, z, r) => { wave(x, z, r, 0xc8e030, .3); flames(x, .5, z, 5, { spread: r * .5, sp: 3.5, size: .5, up: 3.5, life: .4 }); puff(x, .5, z, 0x9ae020, 4, 3, { k: 1, spread: r * .4, size: .45, up: 3, g: -2, life: .45 }); sparks(x, .5, z, 0xd8f040, 5, 9, { up: 6 }); sfx('fire', .08); };
// A cloud touched by fire goes up all together
export function ignite(x, z, r) { for (const o of G.zones) if (o.kind === 'venom' && !o.lit && o.T - o.t > .25 && Math.hypot(o.x - x, o.z - z) < o.r + r) { o.lit = 1; const R0 = o.r * 1.15, dmg = o.dmg * (3 + o.t * 1.6); after(.07, () => { o.t = 0; if (o.f.userData === o.fd) o.fd.t = 0; for (let k = 0; k < 3; k++) { const a = k * 2.1; gasFire(o.x + Math.cos(a) * R0 * .45, o.z + Math.sin(a) * R0 * .45, R0 * .6); } wave(o.x, o.z, R0, 0xffa030, .4); flatFx(EMBER, o.x, o.z, R0 * .8, 0xff5a08, 1.2); smoke(o.x, .8, o.z, 4, 0x4a4a30, { spread: R0 * .5, size: .8 }); sfx('boom', .1); shake(.16); smash(o.x, o.z, R0); for (const e of [...G.foes]) if (!e.dead && dist(e, o) < R0 + e.r) { hurtFoe(e, dmg * (e.lord ? .55 : 1), { spell: 1, push: 6, from: o, num: 'blast' }); afflict(e, 'burn', dmg * .4); } }); } }
export function afflict(e, el, dmg) {
  if (e.dead) return; if (el === 'burn') { combust(e); if (e.dead) return; } const big = e.lord || e.champ;
  if (el === 'burn') { e.burn = 3; e.burnD = Math.max(e.burnT > 0 ? e.burnD : 0, dmg * .22); }
  else if (el === 'zap') e.shock = 3;
  else if (el === 'venom') { const on = e.venT > 0; dmg *= 1 + G.player.s.toxin; e.ven = Math.min(10, (on ? e.ven : 0) + 1); e.venT = 4; e.venD = on ? Math.max(e.venD, dmg) : dmg; }
  else { e.slow = Math.max(e.slow, 1.6); e.cold = (e.cold || 0) + 1; if (e.cold > 3 && !big) freeze(e, 1.1); }
}
function freeze(e, t) { if (e.lord || e.champ) { e.slow = Math.max(e.slow, t + 1); return; } if (!(e.ice > 0)) puff(e.x, .8, e.z, 0xa8e0ff, 5, 3, { k: ICE, size: .13, life: .5 }); e.cold = 0; e.ice = Math.max(e.ice || 0, t); if (e.st === 'wind') { cancelTeles(e); e.fn = null; e.st = 'rec'; e.t = .3; } }
function ail(e, dt) {      // returns true while frozen solid
  if (e.shock > 0 && (e.shock -= dt) > 0 && chance(dt * 1.5)) sparks(e.x, e.h * .7, e.z, 0x4a90ff, 2, 4);
  if (e.burn > 0) { e.burn -= dt; e.burnT = (e.burnT || .4) - dt; if (chance(dt * 4)) flames(e.x, e.h * .45, e.z, 1, { size: .36, spread: .3 }); if (e.burnT <= 0) { e.burnT = .5; hurtFoe(e, e.burnD, { spell: 1, dot: 1 }); } }
  if (!e.dead && e.venT > 0) { e.venT -= dt; e.venK = (e.venK || .5) - dt; if (chance(dt * (1 + e.ven * .35))) puff(e.x, e.h * .6, e.z, 0x70c020, 1, 1, { k: SMOKE, size: .25, up: 1.5, g: -1 }); if (e.venK <= 0) { e.venK = .6; hurtFoe(e, e.venD * e.ven, { spell: 1, dot: 1, num: 'ven' }); } }
  if (e.ice > 0) { e.ice -= dt; if (e.ice <= 0) puff(e.x, .6, e.z, 0xbfe8ff, 4, 3, { k: ICE, size: .12 }); return true; } return false;
}
let arcs = 0;
export function weaponHit(e, dmg, push, from, by) {      // the class element, plus whatever traits add
  const p = G.player, el = by || p.h.el, s = p.s, x = e.x, z = e.z; dmg = landed(e, dmg); hurtFoe(e, dmg, { push, from, el });
  if (chance((el === 'venom' ? .5 : 0) + s.venom)) afflict(e, 'venom', dmg * .16); if (chance((el === 'burn' ? .4 : 0) + s.burn)) afflict(e, 'burn', dmg); if (chance((el === 'chill' ? .45 : 0) + s.chill)) afflict(e, 'chill');
  if (arcs < 4 && chance((el === 'zap' ? .22 : 0) + s.zap)) { const n = near(x, z, 5 * p.area, new Set([e])); if (n) { arcs++; bolt({ x, z }, n, TINT.zap); sfx('zap', .12); afflict(n, 'zap'); hurtFoe(n, dmg * .5, { spell: 1 }); } }
}
// ---------- siege engineer ----------
// Grenades take turns, gas first, so the fire that follows has something to set off. Both aim for the thick of the crowd.
export function thick(far, r) { const p = G.player; let b = null, bn = 0; for (let k = 0; k < 8; k++) { const e = G.foes.length && pick2(G.foes); if (!e || dist(e, p) > far || dist(e, p) < 1.5) continue; let n = 1; for (const q of G.foes) if (Math.hypot(q.x - e.x, q.z - e.z) < r) n++; if (n > bn) { bn = n; b = e; } } return b; }
// Drag everything within r toward a point. Lords stand firm; heavy machines nearly do.
export const pull = (x, z, r, k) => { for (const e of G.foes) { const d = Math.hypot(e.x - x, e.z - z); if (!e.dead && !e.lord && d < r + e.r && d > .5) { const v = k * (e.heavy ? .25 : 1); e.kx -= (e.x - x) / d * v; e.kz -= (e.z - z) / d * v; } } };
function lob(a) {
  const p = G.player; const b = thick(11, 2.4);
  const fire = p.nade = !p.nade ? 1 : 0, at = !fire || !(p.gasT > G.time) ? b || { x: p.x + Math.sin(a) * 5, z: p.z + Math.cos(a) * 5 } : p.gas; const f = !fire; if (f) { p.gas = { x: at.x, z: at.z }; p.gasT = G.time + 4.5; }
  held(at.x, at.z, { kind: 'nade', t: .5, x0: p.x, z0: p.z, fire: !f, r: (f ? 2.5 : 2.3) * p.area, dmg: p.dmg * (f ? .42 : 2.6) * (1 + p.s.gren) }); sfx('swing');
}
function siege(dt) {      // a ballista goes up whenever the last one is spent and something is close
  const p = G.player; p.siegeT = (p.siegeT ?? 2.5) - dt * p.cool; if (p.siegeT > 0 || !near(p.x, p.z, 11)) return; p.siegeT = 13; const at = { x: p.x - Math.sin(p.ang) * .3 + Math.cos(p.ang) * 1.3, z: p.z - Math.cos(p.ang) * .3 - Math.sin(p.ang) * 1.3 }; resolve(at, .5); held(at.x, at.z, { kind: 'turret', t: 8 * (1 + p.s.siege), tick: .4, a: p.aim, kick: 0, n: 0 }); smoke(at.x, .2, at.z, 4, 0xb0a48c); sfx('build');
}
// ---------- clay pots ----------
let handy = [], handyT = 0;
const potsNear = () => { const p = G.player; if (G.time > handyT || G.time < handyT - 1) { handyT = G.time + .3; handy = G.level.pots.filter(o => !o.gone && Math.abs(o.x - p.x) + Math.abs(o.z - p.z) < 30); } return handy; };
const nearPot = (p, r) => { let b = null; for (const o of potsNear()) if (!o.gone) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < r) { r = d; b = o; } } return b; };
export function smash(x, z, r, a, arc) { let n = 0; for (const o of potsNear()) { if (o.gone || Math.hypot(o.x - x, o.z - z) > r + .35 || (arc < 6.2 && Math.hypot(o.x - x, o.z - z) > .9 && Math.abs(angDiff(Math.atan2(o.x - x, o.z - z), a)) > arc / 2 + .15)) continue; n++; o.gone = 1; hidePot(G.level, o.i);
  puff(o.x, .5, o.z, 0xb4552c, 13, 5, { k: SHARD, size: .15, up: 5, g: 15, life: .8, drag: 1.4 }); puff(o.x, .25, o.z, 0xc09070, 4, 2, { k: SMOKE, size: .32, up: 1, life: .6 }); sfx('pot', .05);
  if (chance(.22)) drop('heart', o.x, o.z, 8); else drop('pearl', o.x, o.z, chance(.15) ? 4 : 1); } return n; }

function strike(a, i) {
  const p = G.player, h = p.h, el = h.el, last = p.combo === 2 && !i; arcs = 0;
  if (h.kind === 'sweep') {
    const range = h.range * (.55 + p.area * .45) * (last ? 1.12 : 1), arc = last ? 6.28 : Math.min(6.28, h.arc * (.5 + p.area * .5)), dir = (p.combo + i) % 2 ? 1 : -1, col = el ? 0x1c86ff : 0x18c8a8; slash(p.x, p.z, a, range, arc, col, dir, { follow: p, rag: el ? .55 : .15, t: last ? .44 : .34, inner: h.look.weapon === 'blades' ? .18 : .32, y: i ? 1.2 : .9 }); if (h.look.weapon === 'blades') slash(p.x, p.z, a, range * .82, arc, 0xd8f8ff, -dir, { follow: p, t: .3, y: 1.25 }); sfx(last ? 'heavy' : 'swing'); let n = 0;
    if (el) for (let k = 0; k < (last ? 3 : 1); k++) { const b = a + (R() - .5) * arc * .8, c = b + .5; bolt({ x: p.x + Math.sin(b) * range * .55, z: p.z + Math.cos(b) * range * .55 }, { x: p.x + Math.sin(c) * range, z: p.z + Math.cos(c) * range, y: .4 }, TINT.zap, { w: .2, t: .16 }); }
    smash(p.x, p.z, range, a, arc); for (const e of [...G.foes]) if (!e.dead && dist(e, p) < range + e.r && (dist(e, p) < 1.2 || arc > 6.2 || Math.abs(angDiff(Math.atan2(e.x - p.x, e.z - p.z), a)) < arc / 2 + e.r / 4)) { n++; weaponHit(e, p.dmg, last ? 7 : 5, p); } if (n > 3) shake(.08);
  } else if (h.kind === 'maul') {
    const r = 2.7 * p.area * (last ? 1.2 : 1), x = p.x + Math.sin(a) * h.range, z = p.z + Math.cos(a) * h.range; slash(p.x, p.z, a, h.range + 1.2, 1.5, 0xff7a18, p.combo % 2 ? 1 : -1, { rag: 1, follow: p }); wave(x, z, r, 0xff7a18, .35); flatFx(EMBER, x, z, r * .8, 0xff5a08, 1.1); flames(x, .3, z, 9, { spread: r * .6, size: .5, up: 4 }); sparks(x, .3, z, 0xffa030, 9, 9, { up: 8 }); smoke(x, .3, z, 4, 0x6a5a4c, { spread: r * .5 }); sfx('boom', .1); shake(last ? .2 : .12); ignite(x, z, r); smash(x, z, r); for (const e of [...G.foes]) if (!e.dead && Math.hypot(e.x - x, e.z - z) < r + e.r) weaponHit(e, p.dmg, 9, p);
  } else if (h.disc) { sfx('swing'); slash(p.x, p.z, a, 2, 3.4, 0xffb030, 1, { follow: p, t: .28 }); const n = 1 + Math.floor((p.area - 1) / .5); for (let k = 0; k < n; k++) shot({ mine: 1, wpn: 1, disc: 1, trail: 'gold', x: p.x, z: p.z, ang: a + (k - (n - 1) / 2) * .3 + (i ? (R() - .5) * .3 : 0), sp: 13.5, life: 1.05, dmg: p.dmg, r: .62 * Math.sqrt(p.area), color: 0xffb030, pierce: h.pierce + p.s.pierce * 2, push: 6 });
  } else if (h.kind === 'engineer') {
    for (let k = 0; k < 3; k++) after(k * .065, () => { const b = p.aim + (k - 1) * .07 + (i ? (R() - .5) * .3 : 0), sx = p.x + Math.sin(b) * 1.1, sz = p.z + Math.cos(b) * 1.1; sfx('xbow', .04); sparks(sx, 1.2, sz, 0xb0f040, 2, 5, { dir: b }); shot({ mine: 1, wpn: 1, trail: 'venom', x: p.x + Math.sin(b) * .5, z: p.z + Math.cos(b) * .5, ang: b, sp: 25, life: .56, dmg: p.dmg, r: .28, long: 1.25, thin: .045, color: 0xdcecb0, pierce: h.pierce + p.s.pierce, push: 2.5 }); }); if (last) lob(a);
  } else if (h.kind === 'harpoon') { sfx('ice', .1); sfx('swing'); puff(p.x + Math.sin(a) * .9, 1.1, p.z + Math.cos(a) * .9, 0xa8e4ff, 5, 5, { k: ICE, dir: a, fan: 1.2, size: .1, up: 2 }); const n = 1 + Math.floor((p.area - 1) / .42); for (let k = 0; k < n; k++) shot({ mine: 1, wpn: 1, trail: 'chill', x: p.x, z: p.z, ang: a + (k - (n - 1) / 2) * .13 + (i ? (R() - .5) * .2 : 0), sp: 26, life: .62, dmg: p.dmg, r: .32, long: 1.9, color: 0x9fe4ff, pierce: h.pierce + p.s.pierce, push: 4 }); }
  else { sfx('fire', .1); flames(p.x + Math.sin(a) * .9, 1.3, p.z + Math.cos(a) * .9, 4, { dir: a, sp: 4, size: .3 }); shot({ mine: 1, wpn: 1, trail: 'burn', x: p.x, z: p.z, ang: a + (i ? (R() - .5) * .35 : 0), sp: 15, life: .95, dmg: p.dmg, r: .4, vr: .24, color: 0xffd070, pierce: 0, burst: h.burst * p.area, push: 4 }); }
}
export const shake = v => { if (!G.reduced) G.shake = Math.max(G.shake, v); };
export function heal(n) { const p = G.player; n = Math.min(Math.round(n), Math.ceil(p.maxHp - p.hp)); if (n < 1) return; p.hp = Math.min(p.maxHp, p.hp + n); number(p.x, 2.6, p.z, '+' + n, 'heal'); }
export function hurtPlayer(d, src) { if (G.god) return false;
  const p = G.player; if (p.iv > 0 || G.mode !== 'play') return false; if (blocked()) return false; if (src && sick(src)) d *= .8; d = Math.max(1, Math.round(d * armour() * (.9 + R() * .2) - p.def)); p.hp -= d; p.iv = .34; number(p.x, 2.6, p.z, d, 'ow'); sparks(p.x, 1.1, p.z, 0xff3a28, 8, 7); puff(p.x, 1.1, p.z, 0xd01818, 4, 3, { size: .2, life: .3 }); shake(.2); sfx('hurt', .15); G.ui.hurt(); if (src) G.run.killer = src.name; if (p.hp > 0) struck();
  if (p.hp <= 0) { if (G.meta.up.breath && !G.run.breath) { G.run.breath = 1; p.hp = p.maxHp / 2; p.iv = 2.5; G.ui.toast('Phoenix circuit', 'The aether restarts your heart, once.'); burst(p, 8, 80, 18); } else { p.hp = 0; G.onEnd(false); } } return true;
}
export function burst(at, r, dmg, push, color = 0x18a8e8, o = {}) { if (o.el === 'burn') ignite(at.x, at.z, r); if (o.look) o.look(); else { wave(at.x, at.z, r, color, .45); flatFx(SPLASH, at.x, at.z, r * .9, 0x9fe0ff, .7); puff(at.x, .4, at.z, 0x7fd4f8, 26, r * 2.6, { up: 6, g: 14, size: .12, life: .6 }); } smash(at.x, at.z, r); for (const e of [...G.foes]) if (!e.dead && dist(e, at) < r + e.r) { hurtFoe(e, dmg, { push, from: at, spell: 1 }); if (o.el) o.el === 'ice' ? freeze(e, o.t) : afflict(e, o.el, dmg); } }

// ---------- abilities: all cast themselves ----------
function abilities(dt) {
  const p = G.player, A = G.run.abil, cd = G.run.cds;
  const ready = (k, t) => { cd[k] = (cd[k] ?? .6) - dt * p.cool; if (cd[k] > 0) return false; cd[k] = t; return true; };
  const def = k => byId(ABILITIES, k), dm = (k, l, g = .3) => def(k).dmg * (1 + (l - 1) * g) * p.spell; let l;
  if ((l = A.eel) && ready('eel', def('eel').cd)) { let at = p; const seen = new Set(); for (let k = 0; k < 2 + l * 2; k++) { const n = near(at.x, at.z, k ? 5.5 * p.area : 9, seen); if (!n) break; seen.add(n); bolt(at, n, TINT.zap, { w: .36, fork: 2 }); smash(n.x, n.z, .8); if (tide.on) for (const q of [...G.foes]) if (q !== n && !q.dead && Math.hypot(q.x - n.x, q.z - n.z) < 1.5 + q.r) hurtFoe(q, dm('eel', l) * .35, { spell: 1, push: 5, from: { x: n.x, z: n.z } }); const to = { x: n.x, z: n.z }; afflict(n, 'zap'); hurtFoe(n, dm('eel', l), { spell: 1 }); at = to; } if (seen.size) sfx('zap'); else cd.eel = .3; }
  if ((l = A.maelstrom) && ready('maelstrom', def('maelstrom').cd)) { const r = (3.4 + l * .45) * p.area; if (tide.on) held(p.x, p.z, { kind: 'whirl', t: .75, r, dmg: dm('maelstrom', l) }); else burst(p, r, dm('maelstrom', l), 13); sfx('nova'); }
  if ((l = A.anchor) && ready('anchor', def('anchor').cd)) for (let k = 0; k < l; k++) { const c = G.foes.filter(e => dist(e, p) < 12), e = c.length && pick2(c); if (!e) { cd.anchor = .4; break; } const x = e.x, z = e.z, r = 2.1 * p.area, dmg = dm('anchor', l, .2); after(k * .16, () => { const sea = tide.on, m = sea ? MD.anchor() : MD.obelisk(); m.scale.setScalar(1.2); m.rotation.y = R() * 6; m.position.set(x, 15, z); scene.add(m); G.zones.push({ kind: 'anchor', m, x, z, t: sea ? .62 : .34, sea, r: sea ? r * 1.25 : r, dmg }); }); }
  if ((l = A.hands) && ready('hands', def('hands').cd)) { const c = G.foes.filter(e => dist(e, p) < 9), at = c.length ? pick2(c) : p; zone(at.x, at.z, (2.3 + l * .3) * p.area, 3 + l * .4, dm('hands', l)); }
  if ((l = A.teeth) && ready('teeth', def('teeth').cd)) { const n = 5 + l * 3; for (let k = 0; k < n; k++) tide.on ? shot({ mine: 1, spell: 1, disc: 1, trail: 'shell', turn: 3.4, x: p.x, z: p.z, ang: k / n * 6.283 + G.time, sp: 9.5, life: 1.35 * p.area, dmg: dm('teeth', l, .2), r: .36, color: 0xffd8c0, pierce: 2 + (l > 2), push: 3 }) : shot({ mine: 1, spell: 1, x: p.x, z: p.z, ang: k / n * 6.283 + G.time, sp: 15, life: .75 * p.area, dmg: dm('teeth', l, .2), trail: 'gold', r: .24, long: 1.4, color: 0xf0a010, pierce: 1 + (l > 2), push: 3 }); sfx('swing'); }
  if ((l = A.flame) && ready('flame', def('flame').cd)) { if (near(p.x, p.z, 7)) { held(p.x, p.z, { kind: 'flame', t: 1.15, tick: 0, r: (4.8 + l * .35) * p.area, dmg: dm('flame', l) }); sfx('fire'); } else cd.flame = .3; }
  if ((l = A.meteor) && ready('meteor', def('meteor').cd)) for (let k = 0; k <= l; k++) { const c = G.foes.filter(e => dist(e, p) < 11), e = c.length && pick2(c); if (!e) { cd.meteor = .4; break; } const x = e.x + R() - .5, z = e.z + R() - .5, dmg = dm('meteor', l, .22); after(k * .2, () => held(x, z, { kind: 'meteor', t: .55, r: 2 * p.area, dmg })); }
  if ((l = A.storm) && ready('storm', def('storm').cd)) for (let k = 0; k <= l; k++) { const c = G.foes.filter(e => dist(e, p) < 11), e = c.length && pick2(c); if (!e) { cd.storm = .4; break; } const dmg = dm('storm', l, .22); after(k * .13, () => { const x = e.x, z = e.z, r = 1.7 * p.area; if (tide.on) { held(x, z, { kind: 'fist', t: .32, r: r * 1.15, dmg }); return; } bolt({ x: x - 1.5 + R() * 3, y: 15, z: z - 1.5 + R() * 3 }, { x, y: .1, z }, 0x3a80ff, { w: .42, fork: 4, t: .34 }); burst({ x, z }, r, dmg, 4, 0, { el: 'zap', look() { wave(x, z, r, 0x4a90ff, .3); flatFx(EMBER, x, z, r * .5, 0x4a90ff, .9); sparks(x, .3, z, 0x8ac0ff, 12, 10, { up: 8 }); smoke(x, .3, z, 2, 0x50586a); } }); sfx('thunder', .1); shake(.12); }); }
  if ((l = A.rime) && ready('rime', def('rime').cd)) { const r = (3.6 + l * .4) * p.area; if (near(p.x, p.z, r)) { burst(p, r, dm('rime', l), 1, 0, { el: 'ice', t: .9 + l * .2, look() { wave(p.x, p.z, r, 0x8fd8ff, .5); flatFx(FROST, p.x, p.z, r, 0x5ab8ea, 1.9); puff(p.x, .4, p.z, 0xbfeaff, 30, r * 3, { k: ICE, size: .16, up: 3, g: 5, life: .7 }); puff(p.x, .4, p.z, 0xe8f8ff, 10, r * 2.2, { k: SMOKE, size: .5, up: 1, g: 0, life: .8 }); } }); sfx('ice'); } else cd.rime = .3; }
  if ((l = A.venom) && ready('venom', def('venom').cd)) { const c = G.foes.filter(e => dist(e, p) < 9); if (c.length) { const e = pick2(c); held(e.x, e.z, { kind: 'venom', t: 3.6 + l * .4, tick: 0, r: (2.3 + l * .25) * p.area, dmg: dm('venom', l) }); sfx('gas'); } else cd.venom = .3; }
  if ((l = A.urchin)) { const n = 1 + l, rad = 2.7 * p.area; for (let k = 0; k < n; k++) { const a = G.time * 2.6 + k / n * 6.283, x = p.x + Math.cos(a) * rad, z = p.z + Math.sin(a) * rad; urchPool.put(x, 1, z, a * 3, .95, .95, .95, 0xffffff, a * 2); if (chance(dt * 9)) sparks(x, 1, z, 0x5ac8ff, 1, 2, { g: 4, up: 1 }); smash(x, z, .55); for (const e of [...G.foes]) if (!e.dead && Math.hypot(e.x - x, e.z - z) < e.r + .7 && !(e.urch > G.time)) { e.urch = G.time + .45; hurtFoe(e, dm('urchin', l, .22), { spell: 1, push: 4, from: p }); } } }
  shark.visible = !!A.shark; if ((l = A.shark)) {
    const s = shark.userData; if (s.x === undefined || Math.hypot(s.x - p.x, s.z - p.z) > 22) { s.x = p.x; s.z = p.z; s.a = 0; } if (!s.t || s.t.dead || G.time > s.until) { s.t = near(p.x, p.z, 13); s.until = G.time + 1.4; if (s.t) { const c = G.foes.filter(e => dist(e, p) < 11); s.t = pick2(c.length ? c : [s.t]); } }
    const g = s.t || p, want = Math.atan2(g.x - s.x, g.z - s.z), sp = (9 + l) * (tide.on ? 1.3 : 1); s.a += angDiff(want, s.a) * Math.min(1, dt * 6); s.x += Math.sin(s.a) * sp * dt; s.z += Math.cos(s.a) * sp * dt; const sc = (.9 + l * .14) * Math.sqrt(p.area); shark.position.set(s.x, 1.1 + Math.sin(G.time * 4) * .15, s.z); shark.rotation.set(0, s.a + Math.sin(G.time * 9) * .15, 0); shark.scale.setScalar(sc); if (chance(dt * 26)) puff(s.x - Math.sin(s.a) * sc, 1, s.z - Math.cos(s.a) * sc, 0x9fe0ff, 1, 1.2, { size: .13, up: 2, g: 7 }); smash(s.x, s.z, sc * .7);
    for (const e of [...G.foes]) if (!e.dead && Math.hypot(e.x - s.x, e.z - s.z) < e.r + sc && !(e.shk > G.time)) { e.shk = G.time + .5; hurtFoe(e, dm('shark', l), { spell: 1, push: 3, from: { x: s.x, z: s.z } }); }
  }
}
const pick2 = a => a[Math.floor(R() * a.length)];
export const held = (x, z, o) => { const m = new THREE.Group(); scene.add(m); const q = { m, x, z, T: o.t, ...o }; if (o.kind === 'venom') q.f = flatFx(VENOM, x, z, o.r, 0x5fae18, o.t, { y: .3 }); if (q.f) q.fd = q.f.userData; G.zones.push(q); return q; };      // zones made only of particles
function zone(x, z, r, t, dmg) { const g = new THREE.Group(); flatFx(FROST, x, z, r, tide.on ? 0x4a8a9a : 0x4ab0e8, t); puff(x, .3, z, 0xc8eeff, 10, 4, { k: ICE, size: .14, spread: r * .6 }); sfx('ice'); const hm = tide.on ? mat(0xf0fcff, { emissive: 0xa8dcea, emissiveIntensity: .9, roughness: .15 }) : MD.spike(); g.userData.h = []; for (let k = 0; k < 9; k++) { const a = k * 2.4, q = r * Math.sqrt((k + .6) / 9), h = new THREE.Group(); MD.add(h, MD.cone(5), hm, 0, .6, 0, .2, 1.3, .2); for (let f = -1; f < 2; f += 2) MD.add(h, MD.cone(5), hm, f * .2, .35, .06, .12, .8, .12, 0, 0, -f * .4); h.position.set(Math.cos(a) * q, 0, Math.sin(a) * q); h.rotation.y = a * 3; if (tide.on) h.scale.x = h.scale.z = 1.35; g.add(h); g.userData.h.push(h); } g.position.set(x, 0, z); scene.add(g); G.zones.push({ kind: 'hands', m: g, x, z, r, t, T: t, tick: 0, dmg }); }
export function updateZones(dt) {
  for (const o of [...G.zones]) { o.t -= dt; if (o.fn) o.fn(o, dt);
    if (o.kind === 'anchor') { o.m.position.y = o.sea ? Math.max(0, o.t) * 21 : 2 + Math.max(0, o.t) * 40; if (o.sea) { o.m.rotation.z = Math.sin(o.t * 9) * .22; puff(o.x, o.m.position.y + 2, o.z, 0xd8f8ff, 1, 1); } if (o.t <= 0) { burst(o, o.r, o.dmg, 7, 0, { look() { wave(o.x, o.z, o.r, 0xe0b060, .35); puff(o.x, .5, o.z, 0xe8e2d4, 12, 7, { k: SHARD, size: .2, up: 7, g: 16, life: .7 }); smoke(o.x, .3, o.z, 6, 0xb0a48c, { spread: o.r * .6 }); } }); sfx('boom', .1); shake(.14); } }
    else if (o.kind === 'hands') { o.tick -= dt; o.m.userData.h.forEach((h, k) => { h.scale.y = Math.min(1, o.t * 3, (o.T - o.t) * 3) * (.8 + Math.sin(G.time * 7 + k * 2) * .3); h.rotation.x = Math.sin(G.time * 5 + k) * .3; }); if (o.tick <= 0) { o.tick = .4; for (const e of [...G.foes]) if (!e.dead && dist(e, o) < o.r + e.r * .5) { if (!(e.ice > 0) && chance(.35)) afflict(e, 'chill'); e.slow = Math.max(e.slow, .6); hurtFoe(e, o.dmg, { spell: 1 }); } } }
    else if (o.kind === 'flame') { const p = G.player, a = p.aim; o.tick -= dt; for (let n = dt * 85; n > 0; n--) if (chance(n)) { const s = o.r * (1.9 + R() * .6), x = p.x + Math.sin(a) * .8, z = p.z + Math.cos(a) * .8; flames(x, 1.05, z, 1, { dir: a, fan: .72, sp: s * 1.5, up: .7, g: -2, size: .52, life: .5, drag: 2.2 }); } if (chance(dt * 9)) smoke(p.x + Math.sin(a) * o.r * .8, 1.3, p.z + Math.cos(a) * o.r * .8, 1); if (chance(dt * 16)) sparks(p.x + Math.sin(a), 1, p.z + Math.cos(a), 0xffa030, 1, 14, { dir: a, fan: .8 });
      if (o.tick <= 0) { o.tick = .18; sfx('fire', .3); ignite(p.x + Math.sin(a) * o.r * .6, p.z + Math.cos(a) * o.r * .6, o.r * .4); smash(p.x, p.z, o.r, a, .95); for (const e of [...G.foes]) if (!e.dead && dist(e, p) < o.r + e.r && (dist(e, p) < 1.1 || Math.abs(angDiff(Math.atan2(e.x - p.x, e.z - p.z), a)) < .5 + e.r / 5)) { afflict(e, 'burn', o.dmg * 2.2); hurtFoe(e, o.dmg, { spell: 1, push: tide.on ? 4 : 1, from: p }); } } }
    else if (o.kind === 'whirl') { const p = G.player; o.x = p.x; o.z = p.z; pull(o.x, o.z, o.r * 1.6, dt * 46); if (chance(dt * 70)) { const a = R() * 6.283, d = o.r * (.5 + R() * .9); puff(o.x + Math.cos(a) * d, .7, o.z + Math.sin(a) * d, 0xc8f4ff, 1, 7, { dir: Math.atan2(-Math.cos(a), -Math.sin(a)) + 1.1, fan: .3, size: .15, up: .8, drag: 1 }); } if (chance(dt * 7)) wave(o.x, o.z, o.r * .7, 0x5ad0f0, .3); if (o.t <= 0) { burst(o, o.r, o.dmg, 15); sfx('nova', .1); } }
    else if (o.kind === 'meteor') { const q = Math.max(0, o.t / .55), x = o.x - q * 5, y = q * 12, z = o.z - q * 5; if (tide.on) { if (chance(dt * 34 * (1.4 - q))) flames(o.x, .1, o.z, 1, { spread: .6, size: .4, up: 3 }); if (!o.f && q < .9) o.f = flatFx(EMBER, o.x, o.z, o.r * .6, 0xff5a08, .7); if (o.t <= 0) for (let k = 0; k < 5; k++) flames(o.x, .3 + k * .6, o.z, 3, { spread: .35, size: .7, up: 9, sp: .8, life: .6 }); } else { for (let k = 0; k < 2; k++) flames(x, y + .5, z, 1, { size: .7, up: 1, sp: .6, life: .38 }); if (chance(.35)) smoke(x, y + 1, z, 1, 0x4a4038); } if (o.t <= 0) { burst(o, o.r, o.dmg, 7, 0, { el: 'burn', look() { wave(o.x, o.z, o.r, 0xff7a18, .35); flames(o.x, .4, o.z, 16, { spread: o.r * .6, sp: 4, size: .7, up: 5 }); sparks(o.x, .4, o.z, 0xffb040, 14, 11, { up: 9 }); smoke(o.x, .6, o.z, 5, 0x4a4038, { size: .8 }); } }); sfx('boom', .1); shake(.14); held(o.x, o.z, { kind: 'embers', t: 2.4, tick: .3, r: o.r * .85, dmg: o.dmg * .16 }); flatFx(EMBER, o.x, o.z, o.r * .95, 0xff5a08, 2.6); } }
    else if (o.kind === 'fist') { const s = .15 + Math.max(0, o.t) * 3.2; pull(o.x, o.z, o.r * 1.9, dt * 60); puff(o.x, .9, o.z, 0xd8fbff, 1, 0, { k: BUBBLE, size: s * 1.25, up: 0, g: 0, life: .09 }); puff(o.x, .9, o.z, 0xd0f6ff, 1, 8, { ring: o.r * 1.5, inward: 1, up: .4, drag: .5, life: .32, size: .14 }); if (o.t <= 0) { burst(o, o.r, o.dmg, 5, 0, { el: 'zap', look() { wave(o.x, o.z, o.r, 0x7fe8f0, .3); wave(o.x, o.z, o.r * 1.4, 0xe8fcff, .5); puff(o.x, .8, o.z, 0xd8fbff, 16, 11, { up: 6, size: .16 }); smoke(o.x, .3, o.z, 2, 0x8a9a8c); } }); sfx('thunder', .1); shake(.12); } }
    else if (o.kind === 'embers') { o.tick -= dt; if (chance(dt * 14)) flames(o.x, .15, o.z, 1, { spread: o.r * .8, size: .45 }); if (o.tick <= 0) { o.tick = .45; ignite(o.x, o.z, o.r * .7); for (const e of [...G.foes]) if (!e.dead && dist(e, o) < o.r + e.r * .5) { afflict(e, 'burn', o.dmg * 3); hurtFoe(e, o.dmg, { spell: 1, dot: 1 }); } } }
    else if (o.kind === 'venom') { const e = o.still ? null : near(o.x, o.z, 9); if (e) { const d = dist(e, o) || 1; if (d > .4) { o.x += (e.x - o.x) / d * dt * 1.5; o.z += (e.z - o.z) / d * dt * 1.5; } } if (o.f.userData === o.fd) { o.f.position.x = o.x; o.f.position.z = o.z; } if (chance(dt * 13)) puff(o.x, .4, o.z, chance(.5) ? 0x6fb820 : 0x3f7a18, 1, .7, { k: SMOKE, spread: o.r * .8, size: .65, up: 1, g: -.4, life: 1.1 }); if (chance(dt * 6)) puff(o.x, .2, o.z, 0xb8f040, 1, .4, { spread: o.r * .8, size: .08, up: 2, g: -.5, life: .8 }); o.tick -= dt; if (o.tick <= 0) { o.tick = .5; smash(o.x, o.z, o.r * .5); for (const q of [...G.foes]) if (!q.dead && dist(q, o) < o.r + q.r * .5) { afflict(q, 'venom', o.dmg * .45); hurtFoe(q, o.dmg, { spell: 1, dot: 1, num: 'ven' }); } } }
    else if (o.kind === 'nade') { const q = 1 - Math.max(0, o.t) / o.T, x = o.x0 + (o.x - o.x0) * q, z = o.z0 + (o.z - o.z0) * q, y = 1.3 * (1 - q) + Math.sin(q * 3.14) * 2.6 + .15; shotPool.put(x, y, z, G.time * 9, .17, .21, .17, o.fire ? 0xffa040 : 0xa0f030, G.time * 13); if (chance(dt * 45)) o.fire ? sparks(x, y, z, 0xffb040, 1, 2) : puff(x, y, z, 0x8ad020, 1, .5, { k: SMOKE, size: .16, up: .6, g: 0, life: .5 });
      if (o.t <= 0) { if (o.fire) { burst(o, o.r, o.dmg, 7, 0, { el: 'burn', look() { wave(o.x, o.z, o.r, 0xff7a18, .35); flames(o.x, .4, o.z, 14, { spread: o.r * .55, sp: 4, size: .62, up: 4.5, life: .45 }); sparks(o.x, .4, o.z, 0xffb040, 12, 11, { up: 9 }); smoke(o.x, .6, o.z, 3, 0x4a4038, { size: .7 }); flatFx(EMBER, o.x, o.z, o.r * .8, 0xff5a08, 1.2); } }); sfx('boom', .1); shake(.12); } else { held(o.x, o.z, { kind: 'venom', still: 1, t: 4.2, tick: .1, r: o.r, dmg: o.dmg }); puff(o.x, .4, o.z, 0x7ac024, 9, 5, { k: SMOKE, size: .6, up: 1.4, g: -.3, life: .9 }); sfx('gas', .1); smash(o.x, o.z, o.r); } } }
    else if (o.kind === 'turret') { const p = G.player, up = Math.min(1, (o.T - o.t) * 4, o.t * 4), e = near(o.x, o.z, 12); o.kick = Math.max(0, o.kick - dt * 5); if (e) o.a += angDiff(Math.atan2(e.x - o.x, e.z - o.z), o.a) * Math.min(1, dt * 10); siegePool.put(o.x - Math.sin(o.a) * o.kick * .16, 0, o.z - Math.cos(o.a) * o.kick * .16, o.a, up, up, up, 0xffffff, -o.kick * .07); o.tick -= dt * (1 + p.s.rate);
      if (e && o.tick <= 0 && up === 1) { o.tick = .5; o.kick = 1; o.n++; const fire = o.n % 3 === 0, sx = o.x + Math.sin(o.a) * 1.1, sz = o.z + Math.cos(o.a) * 1.1; sfx('xbow', .05); sparks(sx, 1.1, sz, fire ? 0xffa030 : 0xa0e030, 3, 6, { dir: o.a }); shot({ mine: 1, wpn: 1, el: fire ? 'burn' : 'venom', trail: fire ? 'burn' : 'venom', x: sx, z: sz, ang: Math.atan2(e.x - sx, e.z - sz), sp: 24, life: .6, dmg: p.dmg * 1.5 * (1 + p.s.siege), r: .34, long: 2, thin: .06, color: fire ? 0xffc060 : 0xdcecb0, pierce: 2 + p.s.pierce, push: 5 }); }
      if (o.t <= 0) { smoke(o.x, .5, o.z, 3, 0x9a8a70); puff(o.x, .6, o.z, 0x7a5030, 7, 4, { k: SHARD, size: .15, up: 4, g: 14, life: .6 }); } }
    if (o.t <= 0) { scene.remove(o.m); o.m.traverse(m => { if (m.material?.transparent) m.material.dispose(); }); G.zones.splice(G.zones.indexOf(o), 1); } }
}

// ---------- horde ----------
const RIM = { champ: new THREE.Color(0x8a5a10), lord: new THREE.Color(0x701020) };
export const minutes = () => G.run.t / 60;
const hard = () => 1 + (HALLS[G.hall].hard - 1) * Math.min(1, .25 + minutes() / 8);      // deeper halls start gentle and climb
const hpScale = () => { const m = minutes(); return (1 + m * .3 + m * m * .055) * hard(); };
export function spawn(type, x, z, o = {}) {
  const d = FOES[type], hs = hard(), k = o.champ ? 1.7 : o.lord ? ({ crab: 3, talos: 1.75, thrall: 2.3, siren: 2.1, jelly: 2.2, puffer: 2.5 }[type] || 1) : .92 + R() * .16;
  const hp = o.hp || d.hp * hpScale() * (o.champ ? 14 : 1), e = { ...d, type, x, z, sc: k, r: d.r * (o.champ || o.lord ? Math.min(k, 2.1) : 1), hp, max: hp, dmg: d.dmg * (1 + (hs - 1) * .3) * (1 + minutes() * .05) * (o.champ ? 1.4 : o.lord ? 1.5 : 1), speed: d.speed * (.88 + R() * .24) * (1 + minutes() * .018) * (o.lord ? 1.35 : 1), champ: o.champ, lord: o.lord, rim: o.lord ? RIM.lord : o.champ ? RIM.champ : null, ph: R() * 9, ang: 0, mv: 0, at: 0, st: 'move', t: 0, cdT: R() * (d.cd || 0), kx: 0, kz: 0, flash: 0, slow: 0, side: R() < .5 ? 1 : -1, rise: 1 }; const sea = HALLS[G.hall].sea; if (sea) e.name = SEA_NAMES[type] || e.name;
  if (o.lord) { e.atk = 'lord'; e.name = HALLS[G.hall].lordName; e.heavy = 1; e.cd = 1.3; e.cdT = 2; e.keep = 0; e.fly = 0; } if (o.champ) { e.name = 'Champion ' + e.name.toLowerCase(); e.heavy = 1; }
  G.foes.push(e); return e;
}
function spot(min = 19, max = 24) { const p = G.player; for (let k = 0; k < 24; k++) { const a = R() * 6.283, d = min + R() * (max - min), q = { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d }; if (Math.abs(q.x) < 96 && Math.abs(q.z) < 96 && !solid(q.x, q.z) && reachable(q.x, q.z)) return q; } return null; }
let sp = 0;
export function director(dt) {
  const r = G.run, m = minutes(), H = HALLS[G.hall]; if (r.lord) { if (r.lord.dead) return; } sp -= dt; if (sp > 0) return; sp = .25;
  let ranged = G.foes.filter(e => e.keep).length; let giants = G.foes.filter(e => e.type === 'talos').length; const alive = G.foes.length, want = r.lord ? 45 : Math.min(270, 22 + m * 24 + Math.sin(m * 5) * 8), kinds = m < .75 ? ['thrall'] : H.mix.slice(0, 2 + Math.floor(m * .75));
  for (let k = 0; k < Math.min(3 + m, want - alive); k++) { const q = spot(); let t = pick2(kinds); if (t === 'talos' && (m < 3 || giants++ >= Math.floor(m * .9) - 1)) t = 'thrall'; if (FOES[t].keep && ranged++ > 3 + m * 2.5) t = 'thrall'; if (q) spawn(t, q.x, q.z); }
  const due = r.events[0]; if (due && r.t >= due.t) { r.events.shift(); due.fn(); }
  for (const e of G.foes) if (!e.lord && !e.champ && dist(e, G.player) > 36) { const q = spot(); if (q) { e.x = q.x; e.z = q.z; } }
}
// The island gives way: marked ground bursts, hurting machines and heroes alike.
export function tremor(n) {
  G.quake = 1; shake(.75); sfx('boom'); G.ui.toast('The hammer falls', 'Stay out of the orange rings.');
  for (let k = 0; k < n; k++) after(k * .16, () => { const q = k % 4 ? spot(2.5, 13) : { x: G.player.x, z: G.player.z }; if (q) telegraph({ x: q.x, z: q.z, r: 2.3, time: 1.35, color: 0xff8a1c, fn: t => { flatFx(EMBER, t.x, t.z, 2.1, 0xff6a10, 1.4); wave(t.x, t.z, 2.4, 0xd8a878, .4); puff(t.x, .2, t.z, 0x9a8468, 12, 7, { k: SHARD, up: 8, g: 17, size: .2, life: .8 }); flames(t.x, .2, t.z, 7, { spread: 1.1, size: .5, up: 5, life: .5 }); smoke(t.x, .3, t.z, 5, 0x9a8874, { spread: 1.5, size: .7 }); sfx('boom', .12); shake(.2); for (const e of [...G.foes]) if (!e.dead && dist(e, t) < 2.3 + e.r) hurtFoe(e, e.lord ? 120 : 26 * hpScale(), { push: 8, from: t, spell: 1 }); if (dist(t, G.player) < 2.5) hurtPlayer(13 + minutes() * 2.2, { name: 'the earthquake' }); } }); });
}
export function schedule() {
  const ev = [], H = HALLS[G.hall], T = H.time, act = H.act % 4, ringOf = (t, n) => () => { const p = G.player; G.ui.toast(H.sea ? 'The drowned close in' : 'The machines close in', ''); for (let k = 0; k < n; k++) { const a = k / n * 6.283, e = { x: p.x + Math.cos(a) * 15, z: p.z + Math.sin(a) * 15 }; if (!solid(e.x, e.z) && reachable(e.x, e.z)) spawn(t, e.x, e.z); } };
  const champ = t => () => { const q = spot(14, 18) || { x: 0, z: 0 }; spawn(t, q.x, q.z, { champ: 1 }); G.ui.toast(`Champion ${((H.sea && SEA_NAMES[t]) || FOES[t].name).toLowerCase()}`, 'It carries something worth taking.'); sfx('roar'); }, say = i => () => G.ui.toast(...H.talk[i]), at = (f, fn) => ev.push({ t: f * T, fn });
  at(.045, say(0)); at(.2, ringOf('thrall', 22 + act * 3)); at(.28, () => tremor(4 + act * 2)); at(.36, champ(H.champs[0])); at(.47, ringOf('puffer', 14 + act * 3)); at(.54, say(1)); at(.6, () => tremor(6 + act * 2)); if (H.champs[1]) at(.68, champ(H.champs[1])); at(.8, ringOf('thrall', 36 + act * 6)); at(.9, () => tremor(8 + act * 3));
  at(1, () => { G.foes.filter(e => !e.champ).forEach(e => { puff(e.x, 1, e.z, 0xd8a850, 3, 3); drop('gem', e.x, e.z, e.xp); e.dead = 1; }); G.foes = G.foes.filter(e => !e.dead); const q = spot(12, 15) || { x: 0, z: 0 }; G.run.lord = spawn(H.lord, q.x, q.z, { lord: 1, hp: H.lordHp }); G.ui.toast(H.lordName, act === 3 ? H.sea ? 'He is part of it now.' : 'He will not let go of the lever.' : 'The Lord of the district has come.'); sfx('roar'); shake(.8); });
  return ev;
}
// For the test version's pause menu
export const toLord = () => { const r = G.run; r.t = HALLS[G.hall].time; r.events = r.events.slice(-1); };
export const allAbilities = () => { for (const a of ABILITIES) if (!a.cls || a.cls === G.meta.hero) G.run.abil[a.id] = 5; recalc(); };
export function hurtFoe(e, d, o = {}) {
  if (e.dead) return; const p = G.player; d *= .88 + R() * .24; if (e.shock > 0) d *= 1.2; const crit = !o.dot && chance(p.crit); if (crit) d *= p.critMul; d = Math.max(1, Math.round(d)); e.hp -= d; e.flash = o.dot ? Math.max(e.flash, .35) : 1; G.run.dealt += d; if (!o.dot || chance(.3)) number(e.x, e.h * e.sc, e.z, d, crit ? 'crit' : o.num || (o.spell ? 'spell' : '')); if (!o.dot) { if (G.foes.length < 120 || chance(.4)) { const f = o.from, a = f ? Math.atan2(e.x - f.x, e.z - f.z) : null; o.el === 'chill' ? puff(e.x, e.h * .5, e.z, 0xa8e4ff, crit ? 7 : 3, 6, { k: ICE, size: .12, dir: a, fan: 1.6 }) : sparks(e.x, e.h * .5, e.z, o.el === 'zap' ? 0x60a8ff : 0xffb030, crit ? 8 : 3, crit ? 13 : 9, { dir: a, fan: 1.7 }); } sfx(crit ? 'crit' : 'hit', .05); }
  if (o.push && o.from) { const a = Math.atan2(e.x - o.from.x, e.z - o.from.z), k = (e.lord ? 0 : e.heavy ? .15 : 1) * (1 + p.s.force); e.kx += Math.sin(a) * o.push * k; e.kz += Math.cos(a) * o.push * k; }
  if (e.hp <= 0) die(e);
}
function die(e) {
  if (e.dead) return; e.dead = 1; cancelTeles(e); G.foes.splice(G.foes.indexOf(e), 1); const r = G.run; r.kills++; if (e.venT > 0 && e.ven > 1) { let n = 2; const give = Math.ceil(e.ven / 2); for (const q of G.foes) if (n && !q.dead && Math.hypot(q.x - e.x, q.z - e.z) < 2.4 + q.r) { n--; q.venD = Math.max(q.venT > 0 ? q.venD : 0, e.venD); q.ven = Math.min(10, (q.venT > 0 ? q.ven : 0) + give); q.venT = 4; } puff(e.x, .6, e.z, 0x6fb820, 3, 2.5, { k: SMOKE, size: .5, up: 1, g: -.3, life: .8 }); } if (e.ice > 0) { puff(e.x, e.h * .4, e.z, 0xb0e4ff, 12, 6, { k: ICE, size: .22, up: 5, g: 14, life: .7 }); sfx('ice', .1); } else { puff(e.x, e.h * .4, e.z, 0xc88a3a, e.heavy ? 22 : 4, 6, { k: SHARD, life: .7, size: .15, up: 5, g: 14 }); if (e.burn > 0 || e.heavy) flames(e.x, e.h * .3, e.z, e.heavy ? 14 : 4, { spread: .4 * e.sc, up: 4 }); sparks(e.x, e.h * .5, e.z, 0xffa030, e.heavy ? 16 : 4); if (G.foes.length < 90) smoke(e.x, .5, e.z, e.heavy ? 6 : 1); } sfx('die', .08);
  if (G.player.s.leech && r.kills % 20 === 0) heal(G.player.s.leech);
  if (e.lord) { sfx('roar'); shake(1); G.shots = G.shots.filter(s => s.mine); for (const o of [...G.foes]) die(o); after(2.2, () => G.onEnd(true)); return; }
  if (e.xp && !e.burstSelf) drop('gem', e.x, e.z, e.xp * (e.champ ? 15 : 1)); if (e.champ) { thing('gear', e.x, e.z); for (let k = 0; k < 8; k++) drop('pearl', e.x, e.z, 2); }
  const q = R(); if (q < .012) drop('pearl', e.x, e.z, 1); else if (q < .018) drop('heart', e.x, e.z, 20); else if (q < .0195) drop('stone', e.x, e.z, 0);
}
// ---------- how the machines' attacks look. Theirs burn crimson; the hero's burn orange, blue and green ----------
const RED = 0xff2430, HEAT = 0xff4a14, ROSE = 0xff1f58;
const inView = o => { const s = G.sight, p = G.player; if (!s) return true; const dx = o.x - p.x, dz = o.z - p.z; return Math.abs(dx - dz) * .7071 < s.w + 2 && Math.abs(dx + dz) * .7071 < s.d + 3; };
const SHOTLOOK = { jelly: ['spark', ROSE], siren: ['song', 0xff2f8a], talos: ['ember', HEAT], puffer: ['ember', HEAT], kallias: ['ember', 0xff3a20], king: ['spark', RED], crab: ['ember', HEAT], thrall: ['spark', RED] };
// Power drawn in before a blow
const gather = (e, n = 5, y = e.h * .55 * e.sc) => { if (inView(e)) puff(e.x, y, e.z, RED, n, 3.2 * e.sc, { k: 3, ring: 1.5 * e.sc, inward: 1, up: .6, g: 0, size: .16, life: .45, drag: .5 }); };
// A swung weapon or claw
function swipe(e) {
  if (!inView(e)) return; const big = e.champ || e.lord ? 1.35 : 1, r = (e.r + 1.35) * big, o = { foe: 1, rag: .5, t: .26, y: Math.min(1.7, e.h * .7 * e.sc) };
  if (e.type === 'crab') { slash(e.x, e.z, e.ang + .25, r, 1.3, HEAT, 1, { ...o, inner: .4 }); slash(e.x, e.z, e.ang - .25, r, 1.3, HEAT, -1, { ...o, inner: .4, y: .5 }); }
  else if (e.type === 'jelly' || e.type === 'puffer') { const p = G.player; bolt({ x: e.x, y: e.h * .6, z: e.z }, { x: p.x, z: p.z }, ROSE, { w: .2, t: .16 }); }
  else slash(e.x, e.z, e.ang, r, e.type === 'thrall' ? 1.15 : 1.9, RED, chance(.5) ? 1 : -1, { ...o, inner: e.type === 'thrall' ? .18 : .32 });
  sparks(e.x + Math.sin(e.ang) * r * .8, 1, e.z + Math.cos(e.ang) * r * .8, 0xff6a40, 2, 6, { dir: e.ang, fan: 1.4 }); sfx('swing', .12);
}
// What comes down out of the sky while a rain warning fills: embers trailing fire, or red lightning at the last moment
const falling = (t, q, dt) => { if (q < .5 || !inView(t)) return; const y = (1 - q) / .5 * 13 + .4, x = t.x + y * .22, z = t.z - y * .3; if (chance(dt * 80)) flames(x, y, z, 1, { color: 0xff5010, size: .62, up: .6, sp: .4, life: .3 }); if (chance(dt * 40)) sparks(x, y, z, 0xffb060, 1, 3, { up: 2 }); if (chance(dt * 14)) smoke(x, y + .4, z, 1, 0x4a3a34, { size: .4, life: .6 }); };
const area = (at, r, dmg, src, look) => { wave(at.x, at.z, r, look === 'bolt' ? RED : 0xff3818, .42); flatFx(EMBER, at.x, at.z, r * .85, look === 'bolt' ? 0xf01838 : 0xff4a10, 1.1);
  if (look === 'bolt') { for (let k = 0; k < 2; k++) bolt({ x: at.x + (R() - .5) * 3, y: 13, z: at.z + (R() - .5) * 3 }, { x: at.x, y: .1, z: at.z }, RED, { w: .34, fork: 3, t: .26 }); sparks(at.x, .3, at.z, 0xff7a60, 10, 11, { up: 8 }); smoke(at.x, .3, at.z, 2, 0x4a3a3c, { spread: r * .4 }); sfx('zap', .1); }
  else { flames(at.x, .4, at.z, 7 + r * 2, { color: 0xff4a10, spread: r * .55, sp: 2.5, size: .52, up: 4, life: .5 }); puff(at.x, .3, at.z, 0x8a7460, 6, 7, { k: SHARD, size: .17, up: 7, g: 16, life: .7 }); sparks(at.x, .3, at.z, 0xffa050, 9, 10, { up: 8 }); smoke(at.x, .3, at.z, 4, 0x6a584c, { spread: r * .6 }); }
  sfx('boom', .1); shake(.15); if (dist(at, G.player) < r + G.player.r * .4) hurtPlayer(dmg, src); };
const foeShot = (e, ang, sp, x = e.x, z = e.z) => shot({ x: x + Math.sin(ang) * e.r, z: z + Math.cos(ang) * e.r, ang, sp, dmg: e.dmg * .8, life: 4, r: e.lord ? .34 : .25, look: (SHOTLOOK[e.type] || SHOTLOOK.jelly)[0], color: (SHOTLOOK[e.type] || SHOTLOOK.jelly)[1], owner: e });
const ring = (e, n, sp, off = 0, x, z) => { if (x == null && inView(e)) { wave(e.x, e.z, 1.8 * e.sc, ROSE, .25); sparks(e.x, 1, e.z, 0xff6080, 6, 8, { up: 2 }); } for (let k = 0; k < n; k++) foeShot(e, off + k / n * 6.283, sp, x, z); sfx('lance'); };
export function shot(o) { if (G.shots.length < 480) G.shots.push({ hit: new Set(), ...o }); }

function act(e, d, a) {        // returns true once the foe commits to an attack
  const p = G.player, touch = d < e.r + p.r + (e.champ ? 1.1 : .55); const wind = t => { e.st = 'wind'; e.t = e.W = t; e.ang = a; e.gl = e.atk !== 'melee' && t > .5; }; const free = () => { e.st = 'rec'; e.t = .35; e.cdT = e.cd || 0; };
  if (e.atk === 'melee' || ((e.atk === 'radial' || e.atk === 'volley' || e.atk === 'charge') && touch)) { if (!touch) return; wind(.38); e.fn = () => { swipe(e); if (dist(e, p) < e.r + p.r + (e.champ ? 1.5 : .95)) hurtPlayer(e.dmg, e); e.st = 'rec'; e.t = .55; }; return true; }
  if (e.atk === 'burst') { if (!touch) return; wind(.6); telegraph({ owner: e, x: e.x, z: e.z, r: 2.4, time: .6, tick: (t, q, dt) => { if (chance(dt * (12 + q * 40)) && inView(e)) sparks(e.x, 1, e.z, 0xff8040, 1, 6); }, fn: t => { e.burstSelf = 1; die(e); area(t, 2.4, e.dmg, e); } }); return true; }
  if (e.cdT > 0 || (!e.lord && !e.champ && G.teles.length > 3 && (e.atk === 'charge' || e.atk === 'slam'))) return;
  if (e.atk === 'charge' && d < 7.5 && d > 2.5) { wind(.75); telegraph({ owner: e, x: e.x, z: e.z, line: 8.5, w: e.r * 2, ang: a, time: .75, fn: () => { e.st = 'charge'; e.t = .6; e.did = 0; e.cs = 14; } }); return true; }
  if (e.atk === 'radial' && d < 9) { wind(.8); e.fn = () => { ring(e, e.champ ? 14 : 7, 5, R()); free(); }; return true; }
  if (e.atk === 'volley' && d < 11) { wind(.6); e.fn = () => { for (const s of e.champ ? [-.3, -.15, 0, .15, .3] : [0]) foeShot(e, a + s, 7.5); free(); }; return true; }
  if (e.atk === 'slam' && d < e.r + 3) { wind(.95); telegraph({ owner: e, x: e.x + Math.sin(a) * 2.2, z: e.z + Math.cos(a) * 2.2, r: 2.9, time: .95, fn: t => { area(t, 2.9, e.dmg, e); free(); } }); return true; }
  if (e.atk === 'lord') { if (d > 12) return; lord(e, d, a, wind, free); return true; }
}
function lord(e, d, a, wind, free) {
  const p = G.player, ph = e.hp < e.max * .35 ? 3 : e.hp < e.max * .7 ? 2 : 1, set = { thrall: ['charge', 'slam', 'charge', 'call', 'volley'], jelly: ['ring', 'spiral', 'rain', 'call'], siren: ['volley', 'spiral', 'tide', 'call'], puffer: ['rain', 'charge', 'ring', 'slam'], kallias: ['tide', 'rain', 'spiral', 'quake', 'ring', 'volley', 'slam', 'call'], crab: ['charge', 'charge', 'slam', 'ring', 'call'], talos: ['slam', 'rain', 'ring', 'spiral', 'volley'], king: ['slam', 'charge', 'tide', 'rain', 'spiral', 'call', 'volley'] }[e.type]; let m = pick2(set.filter(o => o !== e.last)); if (d < 4.5 && chance(.4)) m = 'slam'; if (e.force) m = e.force; e.last = m; sfx('warn'); const f = 1.1 - ph * .1;
  const end = t => { e.st = 'rec'; e.t = t; e.cdT = e.cd / ph; };
  if (m === 'slam') { const x = e.x + Math.sin(a) * 3, z = e.z + Math.cos(a) * 3; wind(.95 * f); telegraph({ owner: e, x, z, r: 4.6, time: .95 * f, fn: t => { area(t, 4.6, e.dmg, e); if (ph > 1) ring(e, 12, 6, 0, x, z); end(.6); } }); }
  else if (m === 'charge') { wind(.85 * f); telegraph({ owner: e, x: e.x, z: e.z, line: 15, w: e.r * 2.2, ang: a, time: .85 * f, fn: () => { e.st = 'charge'; e.t = .65; e.did = 0; e.cs = 23; sfx('roar'); } }); }
  else if (m === 'ring') { wind(.8); e.fn = () => { for (let k = 0; k < ph + 1; k++) after(k * .4, () => !e.dead && ring(e, 14, 6, k * .22)); end(1.2); }; }
  else if (m === 'volley') { wind(.6); e.fn = () => { for (let w = 0; w < 1 + ph; w++) after(w * .3, () => { if (!e.dead) { const b = Math.atan2(p.x - e.x, p.z - e.z); for (let k = -2; k <= 2; k++) foeShot(e, b + k * .19, 9.5); sfx('lance'); } }); end(1); }; }
  else if (m === 'rain') { wind(.5); e.fn = () => { for (let k = 0; k < 6 + ph * 3; k++) after(k * .15, () => { if (e.dead) return; const s = k % 3 ? 5 : 0; telegraph({ owner: e, x: p.x + (R() - .5) * s * 2, z: p.z + (R() - .5) * s * 2, r: 2.1, time: .95, tick: e.type === 'puffer' || e.type === 'talos' ? falling : null, fn: t => area(t, 2.1, e.dmg * .8, e, e.type === 'puffer' || e.type === 'talos' ? '' : 'bolt') }); }); end(1.6); }; }
  else if (m === 'spiral') { wind(.7); e.fn = () => { for (let k = 0; k < 26; k++) after(k * .075, () => { if (!e.dead) for (let o = 0; o < ph + 1; o++) foeShot(e, k * .24 + o * 6.283 / (ph + 1), 6.5); }); end(2.1); }; }
  else if (m === 'tide') { wind(.8); e.fn = () => { for (let w = 0; w < ph; w++) after(w * 1, () => { if (e.dead) return; const g = tideRing(e.x, e.z, RED); wave(e.x, e.z, 3, RED, .3); G.zones.push({ kind: 'tide', m: g, x: e.x, z: e.z, t: 2.4, rad: 1, dmg: e.dmg, src: e, tick: 9 }); sfx('nova'); }); end(1.3); }; }
  else if (m === 'quake') { wind(.8); e.fn = () => { tremor(6 + ph * 3); end(2); }; }
  else { wind(.8); e.fn = () => { sfx('roar'); for (let k = 0; k < 8 + ph * 3; k++) { const q = spot(7, 12); if (q) { spawn(G.hall % HALF < 3 ? 'thrall' : pick2(['thrall', 'puffer', 'siren']), q.x, q.z); wave(q.x, q.z, 1.5, RED, .4); if (k < 8) flatFx(EMBER, q.x, q.z, 1.2, 0xf01838, .9); flames(q.x, .2, q.z, 3, { color: 0xff3020, spread: .6, up: 4 }); sparks(q.x, .3, q.z, 0xff8060, 4, 5, { up: 7 }); } } end(1); }; }
}
export function updateTides(dt) { const p = G.player; for (const o of G.zones) if (o.kind === 'tide') { o.rad += dt * 7.5; o.m.material.uniforms.rad.value = o.rad; o.m.material.uniforms.f.value = Math.min(1, o.t * 2.5, o.rad); if (chance(dt * 40)) { const b = R() * 6.283, x = o.x + Math.sin(b) * o.rad, z = o.z + Math.cos(b) * o.rad; if (inView({ x, z })) sparks(x, .6, z, 0xff8050, 1, 4, { dir: b, up: 5 }); } if (Math.abs(dist(o, p) - o.rad) < .4 && !(o.hit > G.time)) { o.hit = G.time + 1; hurtPlayer(o.dmg, o.src); } } }

let ft = 0; const cells = new Map();
export function updateFoes(dt) {
  const p = G.player; ft -= dt; if (ft <= 0) { ft = .3; flood(p); }
  cells.clear(); for (const e of G.foes) { const k = (Math.floor(e.x / 2.4) + 200) * 1000 + Math.floor(e.z / 2.4) + 200; e.cell = k; const l = cells.get(k); l ? l.push(e) : cells.set(k, [e]); }
  for (const e of [...G.foes]) {
    if (e.dead) continue; const dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz) || .01, a = Math.atan2(dx, dz); e.slow -= dt; if (!e.lord || e.st === 'move') e.cdT -= dt; e.flash = Math.max(0, e.flash - dt * 7); e.rise = Math.max(0, e.rise - dt * 1.8); let vx = 0, vz = 0; const solidIce = ail(e, dt); if (e.dead) continue;
    if (solidIce) { e.at = 0; e.mv = 0; e.ph -= dt * (1 + e.speed * .55) / Math.sqrt(e.sc); }
    else if (e.st === 'move') {
      if (!act(e, d, a)) { let v = e.speed * (e.slow > 0 ? .5 : sick(e) ? .75 : 1), dir; if (d < 5 || e.fly) dir = [dx / d, dz / d]; else { if (!(e.nt > G.time)) { e.nt = G.time + .2 + R() * .15; e.dir = flowDir(e); if (!e.dir[0] && !e.dir[1]) e.dir = [dx / d, dz / d]; } dir = e.dir; }
        if (e.keep && d < e.keep) { const s = d < e.keep - 2 ? -.6 : 0; dir = [dx / d * s + dz / d * .5 * e.side, dz / d * s - dx / d * .5 * e.side]; } vx = dir[0] * v; vz = dir[1] * v; e.ang += angDiff(d < 5 ? a : Math.atan2(vx, vz), e.ang) * Math.min(1, dt * 8); }
    } else if (e.st === 'wind') { e.t -= dt; e.at = clamp(.5 * (1 - e.t / e.W), 0, .5); if (e.gl && chance(dt * 9)) gather(e, e.lord || e.champ ? 5 : 2); if (e.t <= 0 && e.fn) { const f = e.fn; e.fn = null; e.at = .5; f(); } }
    else if (e.st === 'charge') { e.t -= dt; vx = Math.sin(e.ang) * e.cs; vz = Math.cos(e.ang) * e.cs; if (!e.did && d < e.r + p.r + .3 && hurtPlayer(e.dmg, e)) e.did = 1; if (inView(e)) { const b = e.ang + Math.PI; if (chance(dt * 26)) smoke(e.x, .25, e.z, 1, 0x9a8468, { dir: b, sp: 2, spread: e.r * .6, size: .5, life: .6 }); if (chance(dt * 34)) sparks(e.x, .2, e.z, 0xff9040, 1, 7, { dir: b, fan: 1.3, up: 3 }); if (chance(dt * (e.lord ? 40 : 22))) flames(e.x, .5, e.z, 1, { color: HEAT, spread: e.r * .8, size: .42 * e.sc ** .5, up: 1.4, life: .36 }); if ((e.tr = (e.tr || 0) - dt) <= 0) { e.tr = .09; if (e.lord || e.champ) flatFx(EMBER, e.x, e.z, e.r * .9, 0xff3a10, .7); } } if (e.t <= 0) { e.st = 'rec'; e.t = .7; e.cdT = e.cd; } }
    else { e.t -= dt; e.at = e.at > 0 && e.at < 1 ? Math.min(1, e.at + dt * 3) : 0; if (e.t <= 0) { e.st = 'move'; e.at = 0; } }
    for (const o of [0, 1, -1, 1000, -1000, 1001, 999, -999, -1001]) { const l = cells.get(e.cell + o); if (l) for (let i = 0, n = Math.min(l.length, 7); i < n; i++) { const b = l[i]; if (b === e || b.dead) continue; const x = e.x - b.x, z = e.z - b.z, m = e.r + b.r, q = x * x + z * z; if (q < m * m && q > 1e-5) { const s = Math.sqrt(q), k = (m - s) / s * (e.heavy && !b.heavy ? .4 : 5); vx += x * k; vz += z * k; } } }
    const f = Math.exp(-dt * 8); let hit = false; if (e.fly) { e.x += (vx + e.kx) * dt; e.z += (vz + e.kz) * dt; } else hit = move(e, (vx + e.kx) * dt, (vz + e.kz) * dt, Math.min(e.r, .9)); e.kx *= f; e.kz *= f; if (hit && e.st === 'charge' && e.t < .4) e.t = 0; const s = Math.min(1, Math.hypot(vx, vz) / 2); e.mv = lerp(e.mv, e.st === 'move' ? s : 0, .15); e.ph += dt * (e.st === 'charge' ? 6 : 1 + e.speed * .55) / Math.sqrt(e.sc);
  }
}
export function foeShadows(on) { for (const t in crowds) crowds[t].m.castShadow = on; }
export function drawFoes() { const p = G.player; for (const e of G.foes) { if (p) { const dx = e.x - p.x, dz = e.z - p.z, s = G.sight; if (s ? Math.abs(dx - dz) * .7071 > s.w + 3 * e.sc || Math.abs(dx + dz) * .7071 > s.d + 4 * e.sc : Math.abs(dx) + Math.abs(dz) > 46) continue; } const y = e.type === 'jelly' || e.type === 'puffer' || e.type === 'angler' ? Math.sin(e.ph * 1.4) * .15 : 0, sw = e.atk === 'burst' && e.st === 'wind' ? 1 + e.at : 1; crowds[e.type].put(e.x, y - e.rise * e.h * e.sc, e.z, e.ang, e.sc * sw, e.ph, e.mv, e.at, e.flash, e.ice > 0 ? MARK.ice : e.rim || (e.burn > 0 ? MARK.burn : e.venT > 0 ? MARK.venom : e.shock > 0 ? MARK.zap : null)); } for (const t in crowds) crowds[t].end(); urchPool.end(); siegePool.end(); }

export function updateShots(dt) {
  const p = G.player;
  for (const s of G.shots) {
    s.life -= dt; if (s.turn) { s.ang += s.turn * dt; s.turn *= 1 - dt * 1.1; } if (s.back) { s.ang = Math.atan2(p.x - s.x, p.z - s.z); if (dist(s, p) < .9) { s.life = 0; continue; } } else if (s.wpn && s.disc && G.run.abil.homing && (s.life <= 0 || hitsProp(s.x, s.z) || s.pierce < 1)) { s.back = 1; s.life = 2.5; s.sp = 17; s.pierce = 99; s.hit = new Set(); s.dmg *= .55 + .17 * G.run.abil.homing; } s.x += Math.sin(s.ang) * s.sp * dt; s.z += Math.cos(s.ang) * s.sp * dt; if (!s.back && hitsProp(s.x, s.z) && !(s.wpn && s.disc && G.run.abil.homing)) { s.life = 0; if (s.burst) boom(s); else if (s.mine) sparks(s.x, 1, s.z, s.color, 3, 5); else pop(s); }
    if (s.life <= 0) continue;
    if (s.mine) { if (s.trail === 'burn') { if (chance(dt * 45)) flames(s.x, 1, s.z, 1, { size: .42, up: .8, sp: .5, life: .34 }); if (chance(dt * 8)) sparks(s.x, 1, s.z, 0xffa030, 1, 4); } else if (s.trail === 'chill') { if (chance(dt * 34)) puff(s.x, 1, s.z, 0xb8ecff, 1, .8, { k: ICE, size: .1, up: .8, g: 2, life: .4 }); if (chance(dt * 50)) puff(s.x, 1, s.z, 0x7fd0ff, 1, .1, { size: .13, up: 0, g: 0, life: .25 }); } else if (s.trail === 'venom') { if (chance(dt * 26)) puff(s.x, 1, s.z, 0x9ae030, 1, .3, { size: .12, up: .2, g: 2, life: .28 }); } else if (s.trail === 'shell') { if (chance(dt * 26)) puff(s.x, .95, s.z, 0xe0fbff, 1, .5); } else if (s.trail) { if (chance(dt * 22)) sparks(s.x, 1, s.z, 0xffc850, 1, 2, { size: .12, up: 1.5, g: 5 }); if (s.disc && chance(dt * 40)) puff(s.x, .95, s.z, 0xffa838, 1, .2, { size: s.r * .55, up: 0, g: 0, life: .22 }); }
      if (smash(s.x, s.z, s.r) && s.burst) { boom(s); s.life = 0; continue; } for (const e of G.foes) { if (e.dead || s.hit.has(e)) continue; const x = e.x - s.x, z = e.z - s.z, m = e.r + s.r; if (x * x + z * z < m * m) { s.hit.add(e); if (s.burst) { boom(s); s.life = 0; break; } const from = { x: s.x - Math.sin(s.ang), z: s.z - Math.cos(s.ang) }; if (s.wpn) { arcs = 0; weaponHit(e, s.dmg, s.push, from, s.el); } else hurtFoe(e, s.dmg, { push: s.push, from, spell: s.spell }), s.ice && afflict(e, 'chill'); if (s.pierce-- <= 0) { s.life = 0; break; } } } }
    else if (Math.hypot(s.x - p.x, s.z - p.z) < s.r + p.r * .8 && hurtPlayer(s.dmg, s.owner)) { s.life = 0; pop(s, 1); }
  }
  G.shots = G.shots.filter(s => s.life > 0); const fc = dt * 7 * Math.min(1, 50 / Math.max(1, G.shots.length)); for (const s of G.shots) !s.mine ? inView(s) && (hostile(s), chance(fc) && (s.look === 'ember' ? flames(s.x, 1, s.z, 1, { color: s.color, size: .24, up: .6, sp: .4, life: .3 }) : sparks(s.x, 1, s.z, s.color, 1, 2, { up: 1, g: 3, size: .1 }))) : s.disc ? discPool.put(s.x, .95, s.z, G.time * 20, s.r, s.r, s.r, 0xffc060, .16) : shotPool.put(s.x, 1, s.z, s.ang, s.long ? s.thin || .09 : s.vr || s.r, s.long ? s.thin || .09 : s.vr || s.r, s.long ? s.long * .55 : s.vr || s.r, s.color); shotPool.end(); discPool.end(); endHostile();
}
const pop = (s, hit) => { if (!inView(s)) return; sparks(s.x, 1, s.z, 0xff8070, hit ? 6 : 3, 7); s.look === 'ember' ? flames(s.x, 1, s.z, 2, { color: s.color, size: .32, life: .3 }) : puff(s.x, 1, s.z, s.color, 2, 1.5, { size: .24, up: .5, g: 0, life: .2 }); };
const boom = s => { arcs = 0; wave(s.x, s.z, s.burst, 0xff7a18, .3); flatFx(EMBER, s.x, s.z, s.burst * .6, 0xff5a08, .8); flames(s.x, .7, s.z, 10, { spread: s.burst * .45, sp: 4, size: .5, up: 3, life: .42 }); sparks(s.x, .8, s.z, 0xffb040, 7, 10, { up: 7 }); smoke(s.x, .9, s.z, 2, 0x4a4038); sfx('fire', .08); ignite(s.x, s.z, s.burst); smash(s.x, s.z, s.burst); for (const e of [...G.foes]) if (!e.dead && dist(e, s) < s.burst + e.r) weaponHit(e, s.dmg, s.push, s); };

// ---------- pickups ----------
export function drop(kind, x, z, n) { if (kind === 'gem' && G.gems.length > 520) { const g = pick2(G.gems.filter(q => q.kind === 'gem')); if (g) { g.n += n; return; } } const a = R() * 6.28; G.gems.push({ kind, n, x: x + Math.cos(a) * .4, z: z + Math.sin(a) * .4, t: R() * 6 }); }
export function updateGems(dt) {
  const p = G.player;
  for (const g of G.gems) { g.t += dt; const d = dist(g, p); if (g.pull || d < p.reach) { g.pull = (g.pull || 3) + dt * 34; const s = Math.min(1, g.pull * dt / d); g.x += (p.x - g.x) * s; g.z += (p.z - g.z) * s; }
    if (d < .8) { g.got = 1; if (g.kind === 'gem') { G.gainXp(g.n); sfx('gem', .04); } else if (g.kind === 'pearl') { G.run.pearls += g.n; sfx('gem', .04); } else if (g.kind === 'heart') { heal(g.n); sfx('potion'); } else { for (const o of G.gems) o.pull ||= 6; sfx('level'); G.ui.toast('Lodestone', 'Every shard in the hall flies to you.'); } }
    const c = g.kind === 'pearl' ? 0xffb000 : g.kind === 'heart' ? 0xf02840 : g.kind === 'stone' ? 0x9a30ff : g.n > 20 ? 0xf07000 : g.n > 4 ? 0x10a860 : 0x0a80d8, z = g.kind === 'gem' ? 1 + Math.min(1, g.n * .04) : 1.6; gemPool.put(g.x, .4 + Math.sin(g.t * 3) * .08, g.z, g.t, z, z * 1.3, z, c); }
  G.gems = G.gems.filter(g => !g.got); gemPool.end();
}
export function thing(kind, x, z) {        // chests, dropped gear and the well
  const at = { x, z }; let m, r = 1.5; if (kind === 'chest') { m = MD.chest(); m.rotation.y = .8; } else if (kind === 'well') { m = MD.well(); m.rotation.y = .8; r = 3; }
  else { resolve(at, .9); m = new THREE.Group(); const g = MD.add(m, MD.ball(), glow(0xffa030, 1.2), 0, 1, 0, .32); m.userData.spin = g; const b = new THREE.Mesh(new THREE.CylinderGeometry(.05, .2, 9, 6), new THREE.MeshBasicMaterial({ color: 0xffa040, transparent: true, opacity: .45, depthWrite: false })); b.position.y = 4.5; m.add(b); }
  m.position.set(at.x, 0, at.z); scene.add(m); const t = { kind, ...at, r, m }; G.things.push(t); return t;
}
export function clearAll() { for (const l of [G.things, G.zones]) l.forEach(o => scene.remove(o.m)); if (G.player) scene.remove(G.player.m.root); G.foes = []; G.shots = []; G.gems = []; G.things = []; G.zones = []; G.timers = []; shark.visible = false; shark.userData = {}; resetSkills(); drawFoes(); shotPool.end(); discPool.end(); endHostile(); gemPool.end(); }
