// Skills that belong to one class. Each class holds the first of its three from the start; the other two turn up at level-ups.
import * as THREE from 'three';
import { G, clamp, angDiff, dist, after, tide } from './state.js';
import { ABILITIES } from './data.js';
import { hitsProp, mat, glow } from './world.js';
import * as MD from './models.js';
import { BUBBLE, puff, flames, sparks, smoke, slash, wave, number, flatFx, SHARD, ICE, SMOKE, EMBER, FROST } from './fx.js';
import { sfx } from './audio.js';
import { near, thick, burst, held, hurtFoe, afflict, weaponHit, shot, smash, ignite, shake, heal, draw, pull } from './combat.js';

const R = Math.random, chance = p => R() < p, pick2 = a => a[Math.floor(R() * a.length)];
const def = k => ABILITIES.find(a => a.id === k), lv = k => G.run.abil[k] || 0;
const dm = (k, g = .28) => def(k).dmg * (1 + (lv(k) - 1) * g) * G.player.spell;
const foesIn = (x, z, r) => G.foes.filter(e => !e.dead && Math.hypot(e.x - x, e.z - z) < r + e.r);
const seg = (e, a, b) => { const x = b.x - a.x, z = b.z - a.z, t = clamp(((e.x - a.x) * x + (e.z - a.z) * z) / (x * x + z * z || 1), 0, 1); return Math.hypot(e.x - a.x - x * t, e.z - a.z - z * t); };
const heat = (x, z, r) => { wave(x, z, r, 0xff7a18, .35); flatFx(EMBER, x, z, r * .85, 0xff5a08, 1.2); flames(x, .4, z, 11, { spread: r * .55, sp: 4, size: .6, up: 5 }); sparks(x, .4, z, 0xffb040, 8, 10, { up: 8 }); };
let owl; const wheelG = new THREE.TorusGeometry(.9, .13, 8, 28);

const CAST = {
  // ---------- Kleon: stands in the crowd and makes it pay ----------
  phalanx(p, dt, l, ready) { if (!p.guard && ready(8.4 - l * .8)) { p.guard = 1; sfx('build', .3); sparks(p.x, 1.2, p.z, 0xffd070, 6, 4); } if (p.guard) draw.disc(p.x + Math.sin(p.ang) * .95, 1.15 + Math.sin(G.time * 3) * .04, p.z + Math.cos(p.ang) * .95, p.ang, .78, .78, .78, 0xffc860, Math.PI / 2); },
  spears(p, dt, l, ready) {
    if (!near(p.x, p.z, 8) || !ready(4.4)) return; const a = p.aim, n = 6 + l, hit = new Set(), r = 1.15 * p.area, dmg = dm('spears'), up = []; sfx('heavy');
    held(p.x, p.z, { kind: 'skill', t: .1 * n * .5 + .5, k: 0, fn(o, dt) {
      const age = o.T - o.t; while (o.k < n && age > o.k * .05) { const d = 1.5 + o.k++ * 1.35, x = o.x + Math.sin(a) * d, z = o.z + Math.cos(a) * d; for (const s of [-.5, .5]) up.push({ x: x + Math.cos(a) * s * r, z: z - Math.sin(a) * s * r, at: age }); puff(x, .2, z, 0xc8b890, 4, 3, { k: SHARD, size: .13, up: 5, g: 14 }); smash(x, z, r); for (const e of foesIn(x, z, r)) if (!hit.has(e)) { hit.add(e); hurtFoe(e, dmg, { spell: 1, push: 5, from: p }); } }
      for (const s of up) { const q = Math.min(1, (age - s.at) * 12) * Math.min(1, Math.max(0, .5 - age + s.at) * 6); if (q > 0) { draw.shot(s.x, q * 1.1 - .2, s.z, a, .06, 1.25 * q, .06, 0xe8a838); draw.shot(s.x, q * 2.25 - .2, s.z, a, .13, .34 * q, .05, 0xfff0c0); } }
    } });
  },
  warcry(p, dt, l, ready) {
    p.rally = Math.max(0, (p.rally || 0) - dt); if (p.rally > 0 && chance(dt * 14)) sparks(p.x, .4, p.z, 0xff9a40, 1, 3, { up: 6, g: -2, spread: .5 });
    const r = 5.2 * p.area, c = foesIn(p.x, p.z, r); if (c.length < 3 || !ready(9)) return; p.rally = 4 + l * .3; p.rallyK = Math.min(.75, .12 + l * .04 + c.length * .03); wave(p.x, p.z, r, 0xffa030, .5); sfx('roar'); shake(.12);
    for (const e of c) { e.slow = Math.max(e.slow, 1.2); hurtFoe(e, dm('warcry'), { spell: 1, push: 4, from: p }); }
  },
  // ---------- Ianthe: one target at a time, always moving away ----------
  mark(p, dt, l) {
    const m = p.mark; if (m && m.dead) { p.mark = null; const r = (3 + l * .22) * p.area; burst(m, r, dm('mark'), 4, 0, { el: 'ice', t: .7 + l * .1, look() { wave(m.x, m.z, r, 0x8fd8ff, .4); flatFx(FROST, m.x, m.z, r, 0x5ab8ea, 1.2); puff(m.x, .7, m.z, 0xbfeaff, 16, 7, { k: ICE, size: .18, up: 5, g: 9, life: .7 }); } }); sfx('ice', .1); }
    if (!p.mark || dist(p.mark, p) > 17) { let b = null; for (const e of G.foes) if (!e.dead && dist(e, p) < 13 && (!b || e.hp - dist(e, p) * 2 > b.hp - dist(b, p) * 2)) b = e; p.mark = b; }
    if (p.mark) { const e = p.mark, y = e.h * e.sc + .75 + Math.sin(G.time * 5) * .12; draw.shot(e.x, y, e.z, G.time * 2, .13, .42, .13, 0x9fe8ff); if (chance(dt * 6)) puff(e.x, y, e.z, 0xbfeaff, 1, 1, { k: ICE, size: .09, up: 1 }); }
  },
  rain(p, dt, l, ready) {
    const c = thick(12, 3); if (!c || !ready(4.8)) return; const n = 9 + l * 4, r = 2.9 * p.area, dmg = dm('rain', .16), F = tide.on ? .55 : .3, down = []; sfx('xbow');
    held(c.x, c.z, { kind: 'skill', t: 1.1 + F, k: 0, fn(o) {
      const age = o.T - o.t; while (o.k < n && age > o.k / n * 1.1) { const a = R() * 6.283, q = Math.sqrt(R()) * r; down.push({ x: o.x + Math.cos(a) * q, z: o.z + Math.sin(a) * q, at: o.k++ / n * 1.1 }); }
      for (const s of down) { const q = (age - s.at) / F; if (s.hit) continue; if (q < 1) { draw.shot(s.x - (1 - q) * 2, .3 + (1 - q) * 9, s.z - (1 - q) * 2, 0, .07, 1, .07, 0xa8e8ff); if (tide.on && chance(.3)) puff(s.x - (1 - q) * 2, 1 + (1 - q) * 9, s.z - (1 - q) * 2, 0xd8f8ff, 1, .4); } else { s.hit = 1; puff(s.x, .3, s.z, 0xa8e4ff, 4, 4, { k: ICE, size: .12, up: 4 }); smash(s.x, s.z, .8); sfx('ice', .12); for (const e of foesIn(s.x, s.z, .95)) { hurtFoe(e, dmg, { spell: 1, push: 1, from: s }); if (chance(.5)) afflict(e, 'chill'); } } }
    } });
  },
  // ---------- Mestra: slow, huge, and best aimed ahead of the crowd ----------
  star(p, dt, l, ready) {
    if (!near(p.x, p.z, 11) || !ready(6)) return; const a = p.aim, r = (1.5 + l * .1) * p.area, dmg = dm('star'); sfx('fire');
    held(p.x + Math.sin(a), p.z + Math.cos(a), { kind: 'skill', t: 2.6, tick: 0, fn(o, dt) {
      if (!hitsProp(o.x + Math.sin(a) * .5, o.z + Math.cos(a) * .5)) { o.x += Math.sin(a) * 3.3 * dt; o.z += Math.cos(a) * 3.3 * dt; } const s = .24 + Math.sin(G.time * 11) * .03 + (o.T - o.t) * .03; draw.shot(o.x, 1.15, o.z, G.time * 3, s, s, s, 0xfff2c0, G.time * 2); puff(o.x, 1.15, o.z, 0xffa030, 1, .2, { k: 3, size: .62, up: 0, g: 0, life: .1 }); if (!tide.on) puff(o.x, .95, o.z, 0xff7a18, 1, .5, { k: 1, size: .95, up: .6, g: -1, life: .26, spread: .15 }); else { puff(o.x, 1.15, o.z, 0xdcfbff, 1, 0, { k: BUBBLE, size: 1 + Math.sin(G.time * 9) * .06, up: 0, g: 0, life: .09 }); puff(o.x, 1.15, o.z, 0xff8a20, 1, 0, { k: 3, size: .75, up: 0, g: 0, life: .1 }); if (chance(dt * 6)) puff(o.x, 1.5, o.z, 0xd0ecea, 1, 1.5, { k: SMOKE, size: .5, up: 2, g: -2, life: .6 }); }
      if (chance(dt * 40)) flames(o.x, 1.05, o.z, 1, { spread: .5, size: .6, sp: 2, up: 1.6, life: .45 }); if (tide.on && chance(dt * 40)) puff(o.x, .8, o.z, 0xdcfbff, 1, 1, { k: BUBBLE, ring: .75, size: .2, up: 2, g: -4, life: .5 }); if (chance(dt * 6)) flatFx(EMBER, o.x, o.z, r * .7, 0xff5a08, .8); if (chance(dt * 14)) sparks(o.x, 1.1, o.z, 0xffc050, 1, 6);
      if ((o.tick -= dt) <= 0) { o.tick = .25; ignite(o.x, o.z, r); smash(o.x, o.z, r); for (const e of foesIn(o.x, o.z, r)) { afflict(e, 'burn', dmg); hurtFoe(e, dmg, { spell: 1, dot: 1, num: 'blast' }); } }
      if (o.t <= 0) { const q = r * 1.9; burst(o, q, dmg * 3.4, 8, 0, { el: 'burn', look: () => heat(o.x, o.z, q) }); sfx('boom', .1); shake(.15); }
    } });
  },
  vortex(p, dt, l, ready) {
    const c = thick(11, 3.5); if (!c || !ready(6.6)) return; const r = (4 + l * .25) * p.area; sfx('nova');
    held(c.x, c.z, { kind: 'skill', t: 1.5, fn(o, dt) {
      pull(o.x, o.z, r, dt * 44); if (chance(dt * 60)) puff(o.x, .6, o.z, chance(.5) ? 0x8a70ff : 0x9fe0ff, 1, 5, { k: 3, ring: r * (.5 + R() * .5), inward: 1, size: .16, up: .6, g: 0, life: .5, drag: .4 }); if (chance(dt * 5)) wave(o.x, o.z, r * .5, 0x7a60ff, .3); const s = .2 + (o.T - o.t) * .22; draw.shot(o.x, 1, o.z, G.time * 6, s, s, s, 0x120828); puff(o.x, 1, o.z, 0x9070ff, 1, 0, { k: BUBBLE, size: s * 1.35, up: 0, g: 0, life: .09 }); if (chance(dt * 20)) flames(o.x, .9, o.z, 1, { color: 0x7a50ff, spread: s, size: .5, up: 1, life: .35 });
      if (o.t <= 0) { burst(o, r * .75, dm('vortex'), 11, 0, { look() { wave(o.x, o.z, r * .75, 0xa890ff, .4); sparks(o.x, .8, o.z, 0xc8b8ff, 16, 13, { up: 7 }); flames(o.x, .8, o.z, 7, { color: 0x7a50ff, spread: 1, sp: 4, size: .6 }); } }); sfx('boom', .1); shake(.14); }
    } });
  },
  constel(p, dt, l, ready) {
    const c = thick(9, 4); if (!c || !ready(8.5)) return; const r = (3.6 + l * .25) * p.area, dmg = dm('constel'), S = [...Array(5).keys()].map(k => ({ x: c.x + Math.cos(k * 1.2566) * r, z: c.z + Math.sin(k * 1.2566) * r })), L = S.map((s, k) => [s, S[(k + 2) % 5]]); sfx('level');
    const o = held(c.x, c.z, { kind: 'skill', t: 3.8 + l * .4, tick: 0, fn(o, dt) {
      const q = Math.min(1, (o.T - o.t) * 4, o.t * 4); o.m.scale.y = q; o.m.children.forEach(b => { b.scale.x = b.scale.y = .05 * q * (1 + Math.sin(G.time * 16) * .25); }); for (const s of S) { draw.shot(s.x, 1, s.z, G.time * 3, .2 * q, .3 * q, .2 * q, 0xfff0c8); if (chance(dt * 4)) sparks(s.x, 1, s.z, 0xffe0a0, 1, 3); }
      if ((o.tick -= dt) <= 0) { o.tick = .3; for (const e of [...G.foes]) if (!e.dead && dist(e, o) < r + 2 && L.some(([a, b]) => seg(e, a, b) < e.r + .25)) { e.slow = Math.max(e.slow, .5); hurtFoe(e, dmg, { spell: 1 }); } }
    } }), g = glow(0xffd27a, 2.4); for (const [a, b] of L) { const m = MD.add(o.m, MD.box(), g, (a.x + b.x) / 2 - o.x, 1, (a.z + b.z) / 2 - o.z, .05, .05, Math.hypot(b.x - a.x, b.z - a.z), 0, Math.atan2(b.x - a.x, b.z - a.z)); m.castShadow = false; } o.m.position.set(o.x, 0, o.z);
  },
  // ---------- Lykos: never stands still ----------
  stride(p, dt, l) {
    p.ran = (p.ran || 0) + Math.hypot(p.vx, p.vz) * dt; const far = 17 - l * 1.5; if (p.ran > far * .7 && chance(dt * 22)) sparks(p.x, .25, p.z, 0xffc850, 1, 3, { spread: .3 }); if (p.ran < far || !near(p.x, p.z, 9)) return; p.ran = 0; sfx('swing'); wave(p.x, p.z, 2, 0xffb030, .3);
    const n = 5 + l * 2; for (let k = 0; k < n; k++) shot({ mine: 1, spell: 1, disc: 1, trail: 'gold', x: p.x, z: p.z, ang: k / n * 6.283 + p.ang, sp: 14, life: .55 * p.area, dmg: dm('stride', .2), r: .4, color: 0xffb030, pierce: 3, push: 5 });
  },
  wheel(p, dt, l, ready) {
    if (!near(p.x, p.z, 10) || !ready(6.4)) return; let a = p.aim, turns = 0; const r = (1.15 + l * .09) * Math.sqrt(p.area), hit = new Map(); sfx('heavy'); shake(.08);
    const o = held(p.x + Math.sin(a), p.z + Math.cos(a), { kind: 'skill', t: 3.2, fn(o, dt) {
      const v = 8.5 * dt, x = o.x + Math.sin(a) * v, z = o.z + Math.cos(a) * v; if (hitsProp(x, z)) { if (++turns > 6) { o.t = 0; return; } const e = near(o.x, o.z, 14); a = e ? Math.atan2(e.x - o.x, e.z - o.z) : a + 2.6 + R(); sparks(o.x, .8, o.z, 0xffc850, 9, 9); sfx('smash', .1); shake(.06); if (hitsProp(o.x + Math.sin(a) * v, o.z + Math.cos(a) * v)) a += Math.PI; } else { o.x = x; o.z = z; }
      o.m.position.set(o.x, r, o.z); o.m.rotation.set(o.roll = (o.roll || 0) + v / r, a, 0); if (chance(dt * 34)) sparks(o.x, .1, o.z, 0xffb040, 1, 6, { dir: a + Math.PI, fan: .8 }); if (chance(dt * 14)) smoke(o.x, .15, o.z, 1, 0xb0a48c, { size: .4, life: .5 });
      smash(o.x, o.z, r); for (const e of foesIn(o.x, o.z, r)) if (!(hit.get(e) > G.time)) { hit.set(e, G.time + .5); hurtFoe(e, dm('wheel'), { spell: 1, push: 9, from: o }); }
    } }), gold = MD.gilt(), dark = mat(0x8a5428, { roughness: .4, metalness: .6 }); o.m.rotation.order = 'YXZ'; const rim = new THREE.Mesh(wheelG, gold); rim.scale.set(r, r, r); rim.rotation.y = Math.PI / 2; rim.castShadow = true; o.m.add(rim); for (let k = 0; k < 4; k++) MD.add(o.m, MD.box(), dark, 0, 0, 0, .13, r * 1.8, .12, k * Math.PI / 4); MD.add(o.m, MD.ball(), gold, 0, 0, 0, .3, .24, .24); for (let k = 0; k < 8; k++) { const q = k * Math.PI / 4 + .39; MD.add(o.m, MD.cone(4), gold, 0, Math.cos(q) * r * 1.08, Math.sin(q) * r * 1.08, .12, .28, .12, q); }
  },
  // ---------- Theron: slow, so the crowd has to come to the hammer ----------
  molten(p, dt) { if (p.heat && chance(dt * 9 * p.heat)) flames(p.x, .7, p.z, 1, { spread: .45, size: .34 }); },
  fault(p, dt, l, ready) {
    if (!near(p.x, p.z, 8) || !ready(5)) return; const a = p.aim, n = 7 + l, r = 1.5 * p.area, dmg = dm('fault'), hit = new Set(); shake(.12); sfx('boom');
    held(p.x, p.z, { kind: 'skill', t: n * .07 + .05, k: 0, fn(o) { while (o.k < n && o.T - o.t > o.k * .07) { const d = 1.6 + o.k * 1.25, w = Math.sin(o.k * 2.1) * .45, x = o.x + Math.sin(a) * d + Math.cos(a) * w, z = o.z + Math.cos(a) * d - Math.sin(a) * w; o.k++; if (hitsProp(x, z)) { o.t = 0; return; } flatFx(EMBER, x, z, r * .85, 0xff5a08, 1.5); flames(x, .2, z, 5, { spread: r * .4, size: .55, up: 6 }); puff(x, .2, z, 0x6a5a4c, 4, 4, { k: SHARD, size: .16, up: 6, g: 15 }); ignite(x, z, r); smash(x, z, r); for (const e of foesIn(x, z, r)) if (!hit.has(e)) { hit.add(e); hurtFoe(e, dmg, { spell: 1, push: 5, from: p }); afflict(e, 'burn', dmg); } } } });
  },
  chains(p, dt, l, ready) {
    const c = G.foes.filter(e => !e.dead && dist(e, p) > 3.6 && dist(e, p) < 10.5 * p.area); if (!c.length || !ready(5.2)) return; const T = []; while (T.length < 2 + l && c.length) T.push(c.splice(R() * c.length | 0, 1)[0]); sfx('build');
    held(p.x, p.z, { kind: 'skill', t: .62, did: 0, fn(o, dt) {
      const age = o.T - o.t, out = Math.min(1, age / .16); if (out === 1 && !o.did) { o.did = 1; sfx('smash'); for (const e of T) if (!e.dead) { sparks(e.x, 1, e.z, 0xffb040, 5, 8); hurtFoe(e, dm('chains'), { spell: 1 }); e.slow = Math.max(e.slow, 1.4); } }
      for (const e of T) { if (e.dead) continue; const d = dist(e, p), a = Math.atan2(e.x - p.x, e.z - p.z); if (o.did && !e.lord && d > 2.3) { const v = (e.heavy || e.champ ? 5 : 15); e.kx = -Math.sin(a) * v; e.kz = -Math.cos(a) * v; } for (let k = .8; k < d * out; k += .42) draw.shot(p.x + Math.sin(a) * k, 1.05 - Math.sin(k / d * 3.14) * .25, p.z + Math.cos(a) * k, a, .09 + (Math.round(k / .42) % 2) * .07, .16 - (Math.round(k / .42) % 2) * .06, .2, 0x3a2c24); if (out === 1) draw.shot(e.x, 1.05, e.z, a, .16, .16, .3, 0xffc070); }
    } });
  },
  // ---------- Phaidra: prepares the ground, then lets it do the work ----------
  mines(p, dt, l, ready) {
    const own = G.zones.filter(o => o.mine); if (own.length >= 4 + l * 2 || own.some(o => dist(o, p) < 1.6) || !G.foes.length || !ready(1.9 - l * .15)) return; const x = p.x - Math.sin(p.ang) * .7, z = p.z - Math.cos(p.ang) * .7; sfx('build', .4);
    held(x, z, { kind: 'skill', mine: 1, t: 16, fn(o, dt) {
      const on = o.T - o.t > .5; draw.disc(x, .1, z, G.time, .38, 1.1, .38, on && G.time % .6 < .3 ? 0xff7030 : 0xc08a40); if (o.t <= 0 || !on || !foesIn(x, z, .95).length) return; o.t = 0; const r = 2.2 * p.area; burst(o, r, dm('mines') * (1 + p.s.gren), 8, 0, { el: 'burn', look: () => heat(x, z, r) }); sfx('boom', .1); shake(.1);
    } });
  },
  owl(p, dt, l) {
    const s = owl.userData; if (s.x === undefined || Math.hypot(s.x - p.x, s.z - p.z) > 20) { s.x = p.x; s.z = p.z; s.t = .5; s.a = 0; } const w = G.time * 1.3, gx = p.x + Math.cos(w) * 1.9, gz = p.z + Math.sin(w) * 1.9, k = Math.min(1, dt * 5); s.x += (gx - s.x) * k; s.z += (gz - s.z) * k;
    let b = null; for (const e of G.foes) if (!e.dead && Math.hypot(e.x - s.x, e.z - s.z) < 11) { const v = (e.venT > 0 ? e.ven : 0) + dist(e, s) * .12 - (e.champ || e.lord ? 3 : 0); if (!b || v < b.v) b = { e, v }; } const a = b ? Math.atan2(b.e.x - s.x, b.e.z - s.z) : w + 1.57; s.a += angDiff(a, s.a) * Math.min(1, dt * 9);
    if ((s.t -= dt * p.cool) <= 0 && b) { s.t = 1 - l * .09; const n = 1 + (l > 2) + (l > 4); for (let j = 0; j < n; j++) shot({ mine: 1, wpn: 1, el: 'venom', trail: 'venom', x: s.x, z: s.z, ang: a + (j - (n - 1) / 2) * .16, sp: 23, life: .6, dmg: dm('owl', .2), r: .28, long: 1.1, thin: .05, color: 0xd8f0a0, pierce: 1, push: 1 }); sfx('xbow', .08); }
    owl.visible = true; owl.position.set(s.x, 2.35 + Math.sin(G.time * 3) * .15, s.z); owl.rotation.set(0, s.a, 0); const f = Math.sin(G.time * (tide.on ? 7 : 15)) * .6; s.w[0].rotation.z = f; s.w[1].rotation.z = -f;
  },
  naphtha(p, dt, l, ready) {
    if (!near(p.x, p.z, 7) || !ready(6.8)) return; const a = p.aim, w = (3 + l * .35) * p.area, cx = p.x + Math.sin(a) * 3.4, cz = p.z + Math.cos(a) * 3.4, A = { x: cx - Math.cos(a) * w, z: cz + Math.sin(a) * w }, B = { x: cx + Math.cos(a) * w, z: cz - Math.sin(a) * w }, dmg = dm('naphtha') * (1 + p.s.gren * .5); sfx('fire');
    for (let k = 0; k < 5; k++) flatFx(EMBER, A.x + (B.x - A.x) * k / 4, A.z + (B.z - A.z) * k / 4, 1.1, 0xff5a08, 4.2 + l * .3);
    held(cx, cz, { kind: 'skill', t: 4 + l * .3, tick: 0, fn(o, dt) {
      for (let n = dt * 46; n > 0; n--) if (chance(n)) { const q = R(); flames(A.x + (B.x - A.x) * q, .25, A.z + (B.z - A.z) * q, 1, { spread: .35, size: .62, up: 4 }); }
      if ((o.tick -= dt) <= 0) { o.tick = .4; for (let k = 0; k < 3; k++) ignite(A.x + (B.x - A.x) * (k + .5) / 3, A.z + (B.z - A.z) * (k + .5) / 3, w / 3); for (const e of [...G.foes]) if (!e.dead && dist(e, o) < w + 2 && seg(e, A, B) < e.r + .6) { afflict(e, 'burn', dmg * 1.6); e.slow = Math.max(e.slow, .45); hurtFoe(e, dmg, { spell: 1, dot: 1, num: 'blast' }); } }
    } });
  },
  // ---------- Nerea: through them, not round them ----------
  dance(p, dt, l, ready) {
    const c = G.foes.filter(e => !e.dead && dist(e, p) < 8.5); if (c.length < 2 || !ready(6)) return; const n = 4 + l, dmg = dm('dance'); p.iv = Math.max(p.iv, n * .075 + .1); sfx('dash');
    for (let k = 0; k < n; k++) after(k * .075, () => { if (G.mode !== 'play' && G.mode !== 'freeze') return; const live = G.foes.filter(e => !e.dead && dist(e, p) < 9.5), e = live.length && pick2(live); if (!e) return; const r = 1.9 * p.area, x = e.x, z = e.z, a = R() * 6.283; slash(x, z, a, r, 5.4, 0x60ffd8, k % 2 ? 1 : -1, { t: .3, inner: .15, y: 1 }); slash(x, z, a + 2, r * .8, 4, 0xe0f8ff, k % 2 ? -1 : 1, { t: .26, y: 1.3 }); puff(x, 1, z, 0xb0fff0, 5, 5, { k: 3, size: .14 }); sfx('swing', .04); smash(x, z, r); for (const q of foesIn(x, z, r)) hurtFoe(q, dmg, { spell: 1, push: 2, from: { x, z } }); });
  },
};

export function initSkills(scene) {
  owl = new THREE.Group(); const m = MD.gilt(), dark = mat(0x7a5030, { roughness: .4 }); MD.add(owl, MD.ball(), m, 0, 0, 0, .27, .34, .27); MD.add(owl, MD.ball(), dark, 0, .36, .06, .23, .2, .22); for (const x of [-1, 1]) { MD.add(owl, MD.ball(), glow(0x9aff30, 2), x * .09, .39, .24, .065); MD.add(owl, MD.cone(4), m, x * .14, .58, .02, .05, .14, .05); } MD.add(owl, MD.cone(4), dark, 0, .32, .3, .035, .12, .035, Math.PI / 2); MD.add(owl, MD.cone(4), dark, 0, -.12, -.34, .16, .4, .05, -1.9);
  owl.userData.w = [-1, 1].map(x => { const w = new THREE.Group(); w.position.set(x * .2, .1, 0); MD.add(w, MD.box(), m, x * .3, 0, 0, .6, .04, .32); MD.add(w, MD.box(), dark, x * .62, 0, -.08, .3, .035, .22); owl.add(w); return w; }); owl.visible = false; scene.add(owl);
}
export const resetSkills = () => { owl.visible = false; owl.userData.x = undefined; };
export function classSkills(dt) {
  const p = G.player, A = G.run.abil, cd = G.run.cds; owl.visible = false;
  for (const k in CAST) if (A[k]) CAST[k](p, dt, A[k], t => { if (cd[k] > 0) return false; cd[k] = t; return true; }), cd[k] = (cd[k] ?? 1) - dt * p.cool;
}
// ---------- hooks the fight calls ----------
// A blow is about to land. True means it was turned aside.
export function blocked() {
  const p = G.player; if (!p.guard) return false; p.guard = 0; G.run.cds.phalanx = 8.4 - lv('phalanx') * .8; p.iv = .55; number(p.x, 2.7, p.z, 'Blocked', 'heal'); const r = (3 + lv('phalanx') * .2) * p.area; burst(p, r, dm('phalanx'), 14, 0, { look() { wave(p.x, p.z, r, 0xffc050, .4); sparks(p.x, 1.1, p.z, 0xffe0a0, 16, 13, { up: 6 }); } }); sfx('smash'); shake(.14); return true;
}
export const armour = () => lv('molten') ? 1 - .07 * (G.player.heat || 0) : 1;
export function struck() {
  const p = G.player, l = lv('molten'); if (!l) return; p.heat = (p.heat || 0) + 1; if (p.heat < 3) { sfx('fire', .1); return; } p.heat = 0; const r = (3.7 + l * .25) * p.area; burst(p, r, dm('molten'), 12, 0, { el: 'burn', look() { heat(p.x, p.z, r); flames(p.x, .8, p.z, 10, { spread: r * .8, size: .7, up: 4, sp: 5 }); } }); heal(1 + l); sfx('boom'); shake(.2);
}
export function rolled(a) {      // the moment a dodge roll starts
  const p = G.player, l = lv('parting'); p.cut = new Set(); if (!l) return; p.rollCd *= 1 - .07 * l; const n = 4 + l * 2; for (let k = 0; k < n; k++) shot({ mine: 1, spell: 1, trail: 'chill', ice: 1, x: p.x, z: p.z, ang: a + Math.PI + (k - (n - 1) / 2) * .17, sp: 21, life: .5, dmg: dm('parting', .2), r: .32, long: 1.6, color: 0x9fe4ff, pierce: 2, push: 7 }); sfx('ice'); flatFx(FROST, p.x, p.z, 1.6, 0x5ab8ea, .9);
}
export function rolling() {      // every frame of the roll
  const p = G.player, l = lv('shadow'); if (!l) return; for (const e of foesIn(p.x, p.z, 1.25)) if (!p.cut.has(e)) { p.cut.add(e); if (p.cut.size < 7) slash(e.x, e.z, p.ang + 1, 1.7, 3, 0x60ffd8, p.cut.size % 2 ? 1 : -1, { t: .28, inner: .1, y: 1 }); weaponHit(e, dm('shadow'), 2, p); p.rollCd -= .1; } if (chance(.5)) puff(p.x, 1, p.z, 0x60ffd8, 1, .5, { k: 3, size: .22, up: .3, g: 0, life: .3 });
}
export function landed(e, dmg) {      // a weapon hit, before it is dealt
  const p = G.player; if (p.rally > 0) dmg *= 1 + p.rallyK; if (e === p.mark) dmg *= 1.45 + .2 * lv('mark');
  const l = lv('knives'); if (l && (p.edge = (p.edge || 0) + 1) >= 11 - l) { p.edge = 0; const n = 3 + l; after(0, () => { for (let k = 0; k < n; k++) shot({ mine: 1, spell: 1, trail: 'gold', x: p.x, z: p.z, ang: p.aim + (k - (n - 1) / 2) * .15, sp: 23, life: .5, dmg: dm('knives', .2), r: .26, long: 1, thin: .06, color: 0xd8fff4, pierce: 1, push: 2 }); sfx('swing'); }); } return dmg;
}
