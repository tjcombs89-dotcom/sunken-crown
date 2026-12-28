// Every creature is built from primitives here. Models face +z; limbs hang from pivots so they can be posed.
// q is the segment count: crowds use a low one, heroes and Lords a high one.
import * as THREE from 'three';
import { env, mat, glow, mergeGeometries, uTime, uSea, uDry, DETAIL, BUMP } from './world.js';
import { uGrunge } from './grunge.js';
import { lerp } from './state.js';
import { HEROES } from './data.js';
import { LITE } from './device.js';
import { softBox, warp } from './form.js';

const metal = (c, r = .3) => mat(c, { metalness: .85, roughness: r }), cloth = c => mat(c, { roughness: .92 }), skinM = c => mat(c, { roughness: .55 });
const geos = new Map(), geo = (k, f) => geos.get(k) || (geos.set(k, f()), geos.get(k)); let q = 8; const fine = n => LITE ? n : q < 9 ? n + 1 : Math.max(n + 3, Math.round(n * 1.5));      // rounder outlines where there is power to spare
const box = () => geo('b', () => softBox(1, 1, 1, .1));
const ball = () => geo('s' + q + fine(q), () => new THREE.SphereGeometry(1, fine(q + 2), Math.ceil(fine(q) * .7)));
const bead = () => geo('bead' + fine(6), () => new THREE.SphereGeometry(1, fine(6), fine(4)));
const cone = n => geo('c' + n + ',' + fine(n), () => new THREE.ConeGeometry(1, 1, n > 5 ? fine(n) : n));
const cyl = (n, t = 1) => geo('y' + n + ',' + t + ',' + fine(n), () => new THREE.CylinderGeometry(t, 1, 1, n > 5 ? fine(n) : n));
const ring = (t = .08) => geo('r' + q + t, () => new THREE.TorusGeometry(1, t, fine(5), fine(q * 2)));
const lathe = (k, pts, n = q) => geo('l' + k + n + ',' + fine(n), () => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), fine(n)));
// tapered curved horn: claws, tines, rays, leaves
export const horn = (R, arc, r0, r1 = .004, n = 6, s = 5) => geo(['h', R, arc, r0, r1, n, s].join(), () => {
  const pos = [], idx = [], nor = []; for (let i = 0; i <= n; i++) { const a = i / n * arc, r = lerp(r0, r1, (i / n) ** 1.3); for (let j = 0; j <= s; j++) { const b = j / s * 6.2832, ny = Math.cos(b), nx = Math.sin(b); pos.push(nx * r, Math.sin(a) * R + Math.sin(a) * ny * r, R - Math.cos(a) * R - Math.cos(a) * ny * r); nor.push(nx, Math.sin(a) * ny, -Math.cos(a) * ny); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < s; j++) { const a = i * (s + 1) + j, b = a + s + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g; });
const drape = (w, h, fold) => geo(['d', w, h, fold, q].join(), () => { const g = new THREE.PlaneGeometry(w, h, fine(q * 2), LITE ? 6 : 12).translate(0, -h / 2, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), t = -p.getY(i) / h, u = x / w * 2; p.setX(i, x * (.72 + t * .5)); p.setZ(i, (1 - u * u) * -.1 * (1 - t * .4) + Math.sin(u * fold) * .055 * (.25 + t) - t * .12); } g.computeVertexNormals(); return g; });
function add(p, g, m, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; p.add(o); return o;
}
const pivot = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); return g; };

export function weapon(type, metalC = 0xc89a48, edge = 0x30d8ff) {     // tip points to -y
  const g = new THREE.Group(), m = metal(metalC, .26), steel = metal(0xc8ccd0, .2), e = glow(edge, 1.2), w = mat(0x4a3222, { roughness: .7 });
  add(g, cyl(8), w, 0, -.3, 0, .028, 2.4, .028); for (const y of [.86, .4, -.05, -.5, -1.2]) add(g, cyl(8), m, 0, y, 0, .037, .07, .037); add(g, cone(8), m, 0, 1, 0, .035, .2, .035); add(g, cyl(8), cloth(0x5a2018), 0, .16, 0, .034, .34, .034);
  if (type === 'trident') {
    add(g, lathe('sock', [[.02, 0], [.05, .06], [.075, .14], [.045, .24], [.03, .3]]), m, 0, -1.62, 0, 1); add(g, bead(), e, 0, -1.48, .05, .035);
    add(g, cone(4), steel, 0, -2.05, 0, .055, .62, .022, Math.PI); add(g, box(), e, 0, -1.9, .012, .012, .34, .012); for (const s of [-1, 1]) { add(g, horn(.2, 1.5, .04, .028), m, 0, -1.6, 0, 1, 1, 1, 0, s * Math.PI / 2, Math.PI).rotation.set(Math.PI, s * Math.PI / 2, 0); add(g, cone(4), steel, s * .19, -1.98, 0, .04, .42, .018, Math.PI); add(g, cone(4), steel, s * .225, -1.9, 0, .025, .14, .015, 0, 0, s * .5); }
  } else if (type === 'harpoon') { add(g, lathe('sock', [[.02, 0], [.05, .06], [.075, .14], [.045, .24], [.03, .3]]), m, 0, -1.55, 0, 1); add(g, cone(4), steel, 0, -1.95, 0, .07, .8, .025, Math.PI); add(g, box(), e, 0, -1.8, .015, .014, .5, .014); for (const s of [-1, 1]) { add(g, horn(.3, 1.1, .03, .004), m, 0, -1.5, 0, 1).rotation.set(0, s * Math.PI / 2, 0); add(g, box(), m, s * .05, -1.1, 0, .02, .6, .05); } }
  else if (type === 'staff') { for (let k = 0; k < 4; k++) add(g, horn(.24, 2.3, .032, .008), m, 0, -1.45, 0, 1).rotation.set(Math.PI, k * Math.PI / 2, 0); add(g, ball(), e, 0, -1.72, 0, .12); add(g, ring(.05), m, 0, -1.72, 0, .2, .2, .2, .5); }
  else if (type === 'discus') { g.clear(); add(g, lathe('disc', [[.001, .09], [.16, .08], [.2, .05], [.4, .04], [.46, 0], [.4, -.04], [.2, -.05], [.16, -.08], [.001, -.09]], 24), m, 0, -.35, 0, 1, 1, 1, 0, 0, Math.PI / 2); add(g, ring(.06), e, .0, -.35, 0, .3, .3, .5, 0, Math.PI / 2); }
  else if (type === 'crossbow') { g.clear(); const wd = mat(0x5a3520, { roughness: .55 });      // belly bow with a hopper of bolts and two flasks
    add(g, box(), wd, 0, -.22, 0, .075, 1.05, .1); add(g, box(), wd, 0, .36, -.03, .07, .3, .17); add(g, box(), m, 0, -.3, .058, .05, .86, .02); add(g, box(), m, 0, -.66, 0, .15, .16, .13);
    for (const s of [-1, 1]) { add(g, box(), steel, s * .2, -.7, 0, .3, .055, .05, 0, 0, s * .16); add(g, box(), steel, s * .44, -.62, 0, .24, .042, .042, 0, 0, s * .5); add(g, ball(), m, s * .54, -.56, 0, .035); add(g, cyl(4), mat(0xe8dcc0), s * .27, -.43, .03, .009, .6, .009, 0, 0, s * 1.12); add(g, cyl(8), glow(s < 0 ? edge : 0xff8a28, 1.3), s * .075, -.02, .02, .034, .17, .034); for (const y of [.075, -.115]) add(g, cyl(8), m, s * .075, y, .02, .04, .025, .04); }
    add(g, box(), m, 0, -.2, .15, .09, .3, .14); add(g, box(), wd, 0, -.2, .15, .1, .2, .1); add(g, cone(4), steel, 0, -.86, .07, .035, .2, .03, Math.PI); add(g, box(), e, 0, -.76, .07, .014, .12, .014); add(g, box(), m, 0, .1, -.1, .025, .16, .03, .5); }
  else if (type === 'blades') { g.clear(); add(g, cyl(8), cloth(0x24304a), 0, .02, 0, .035, .26, .035); add(g, ball(), m, 0, .18, 0, .055); add(g, box(), m, 0, -.13, 0, .26, .05, .08); add(g, box(), steel, 0, -.58, 0, .085, .86, .022); add(g, cone(4), steel, 0, -1.1, 0, .06, .2, .016, Math.PI); add(g, box(), e, 0, -.56, 0, .018, .8, .03); }
  else { add(g, cyl(12), m, 0, -1.4, 0, .22, .86, .22, 0, 0, Math.PI / 2); for (const s of [-1, 1]) { add(g, cyl(12, 1.12), metal(0x7a5030), s * .44, -1.4, 0, .25, .14, .25, 0, 0, s * Math.PI / 2); add(g, cyl(12), e, s * .52, -1.4, 0, .15, .03, .15, 0, 0, Math.PI / 2); } for (const x of [-.2, 0, .2]) add(g, ring(.09), metal(0x7a5030), x, -1.4, 0, .23, .23, .23, 0, Math.PI / 2); add(g, lathe('sock', [[.02, 0], [.05, .06], [.075, .14], [.045, .24], [.03, .3]]), m, 0, -1.2, 0, 1.4); }
  return g;
}

const UP = [[.03, .03], [.072, 0], [.088, -.1], [.076, -.22], [.058, -.34], [.05, -.37]], FORE = [[.05, 0], [.064, -.05], [.07, -.12], [.052, -.27], [.042, -.33]], THIGH = [[.06, .04], [.125, 0], [.13, -.12], [.1, -.3], [.078, -.44]], SHIN = [[.07, 0], [.078, -.04], [.088, -.14], [.07, -.28], [.05, -.42], [.056, -.46]];
export function humanoid(o) {
  const old = q; q = o.q || 8;
  const root = new THREE.Group(), body = pivot(root, 0, .95, 0), sk = o.auto ? metal(o.skin, .4) : skinM(o.skin), cl = cloth(o.cloth), me = metal(o.metal), dark = metal(0x3a2a20, .5), trim = metal(o.trim || 0xe0b050, .22), rot = (m, x, y, z, ord) => { m.rotation.order = ord || 'XYZ'; m.rotation.set(x, y, z); return m; };
  // cuirass with modelled chest, belly plates, belt and collar
  add(body, lathe('torso', [[.15, -.04], [.205, 0], [.2, .1], [.19, .18], [.225, .32], [.262, .46], [.258, .57], [.2, .67], [.1, .73], [.07, .75]], q + 2), me, 0, 0, 0, 1, 1, .72);
  for (const s of [-1, 1]) { add(body, ball(), me, s * .105, .5, .125, .115, .085, .07); for (let k = 0; k < 3; k++) add(body, ball(), me, s * .052, .36 - k * .095, .137 - k * .004, .05, .044, .03); add(body, ball(), me, s * .1, .52, -.13, .12, .13, .07); }
  add(body, ring(.1), trim, 0, .0, 0, .205, .15, .3, Math.PI / 2); add(body, ring(.12), trim, 0, .69, 0, .13, .1, .25, Math.PI / 2 - .1); add(body, cyl(8), sk, 0, .78, 0, .062, .16, .066);
  // tunic, two tiers of studded leather strips
  add(body, lathe('skirt', [[.19, .04], [.225, -.1], [.265, -.26], [.29, -.4]], q * 2), cl, 0, 0, 0, 1, 1, .8);
  const n = q > 9 ? 14 : 9; for (let k = 0; k < n; k++) { const a = k / n * 6.283, c = Math.cos(a), s = Math.sin(a); rot(add(body, box(), k % 2 ? me : cl, s * .262, -.17, c * .21, .085, .34, .018), -.2, a, 0, 'YXZ'); if (q > 9) rot(add(body, box(), dark, s * .235, -.1, c * .195, .07, .2, .03), -.17, a, 0, 'YXZ'); add(body, bead(), trim, s * .3, -.33, c * .245, .022); }
  // limbs
  const arm = s => { const p = pivot(body, s * .31, .62, 0); add(p, ball(), sk, 0, 0, 0, .09); add(p, lathe('up', UP), sk, 0, 0, 0, 1); add(p, ball(), o.auto ? dark : sk, 0, -.37, 0, .055); if (o.auto) add(p, ring(.2), glow(o.eyes, .9), 0, -.37, 0, .05, .05, .05, Math.PI / 2);
    add(p, lathe('fore', FORE), me, 0, -.38, .0, 1.12); add(p, ring(.14), trim, 0, -.42, 0, .072, .072, .1, Math.PI / 2); add(p, ring(.14), trim, 0, -.71, 0, .052, .052, .1, Math.PI / 2); add(p, ball(), o.auto ? me : sk, 0, -.78, .01, .045, .065, .055); add(p, ball(), o.auto ? me : sk, -s * .03, -.76, .05, .02, .04, .025);
    for (let k = 0; k < 3; k++) rot(add(p, geo('lame' + q, () => new THREE.SphereGeometry(1, q + 2, 4, 0, 6.2832, 0, 1.45)), me, s * (.015 + k * .02), .045 - k * .07, 0, .135 - k * .008, .1, .135 - k * .008), 0, 0, -s * (.35 + k * .12)); add(p, bead(), trim, s * .06, .12, .06, .025); return p; };
  const armL = arm(-1), armR = arm(1);
  const legs = [-1, 1].map(s => { const p = pivot(root, s * .115, .92, 0); add(p, lathe('thigh', THIGH), sk, 0, 0, 0, 1); add(p, ball(), me, 0, -.45, .03, .075, .085, .075); if (o.auto) add(p, ring(.2), glow(o.eyes, .9), 0, -.4, 0, .075, .075, .05, Math.PI / 2); add(p, lathe('shin', SHIN), me, 0, -.44, 0, 1.06); add(p, box(), trim, 0, -.62, .092, .014, .28, .012); add(p, ball(), o.auto ? me : dark, 0, -.885, .06, .055, .038, .125); return p; });
  // head
  const head = pivot(body, 0, .93, 0), H = 1.12; head.scale.setScalar(H); add(head, ball(), sk, 0, .02, 0, .098, .13, .112); add(head, ball(), sk, 0, -.07, .035, .065, .055, .07);
  if (o.crest) {
    add(head, geo('dome' + q, () => new THREE.SphereGeometry(1, q + 6, q, 0, 6.2832, 0, 1.75)), me, 0, .045, -.008, .132, .15, .148); add(head, geo('cheek' + q, () => new THREE.CylinderGeometry(1, .82, 1, q, 2, true, .32, 5.64)), mat(o.metal, { metalness: .85, roughness: .3, side: 2 }), 0, -.045, 0, .131, .19, .145);
    add(head, box(), me, 0, -.01, .143, .022, .12, .02); add(head, geo('brow' + q, () => new THREE.TorusGeometry(1, .09, 5, q, 2.3).rotateX(Math.PI / 2).rotateY(-.42 - Math.PI / 2 - .0)), trim, 0, .035, 0, .135, .16, .15); for (const s of [-1, 1]) add(head, ball(), glow(o.eyes || 0x9ff5ff, 1.8), s * .045, .005, .112, .026, .014, .02);
    const pl = q > 9 ? 26 : 13; for (let k = 0; k < pl; k++) { const a = -.5 + k / (pl - 1) * 2.75; rot(add(head, cone(4), cloth(o.crest), 0, .05 + Math.cos(a) * .215, -Math.sin(a) * .21, .034, .19 + (k % 2) * .025, .034), -a, 0, 0); } add(head, geo('rail', () => new THREE.TorusGeometry(1, .12, 4, 14, 2.75)), trim, 0, .05, 0, .148, .148, .1, 0, Math.PI / 2, 0).rotation.set(0, Math.PI / 2, 1.07 - .1, 'YXZ');
  } else {
    add(head, cone(4), sk, 0, .0, .118, .02, .06, .03); for (const s of [-1, 1]) { add(head, ball(), o.eyes ? glow(o.eyes, 1.8) : mat(0x20140c), s * .038, .025, .098, .018, .011, .012); add(head, ball(), sk, s * .1, .005, 0, .016, .035, .024); }
  }
  if (o.hair) { const hm = cloth(o.hair); add(head, geo('cap' + q, () => new THREE.SphereGeometry(1, q + 4, q, 0, 6.2832, 0, 1.6)), hm, 0, .05, -.018, .11, .115, .118); for (let k = 0; k < 11; k++) { const a = (k / 10 - .5) * 3.4; add(head, horn(.35, .9, .032, .006), hm, Math.sin(a) * .09, .06, -Math.cos(a) * .09, 1).rotation.set(Math.PI + .1, -a, 0); } add(head, ring(.1), trim, 0, .085, -.01, .11, .115, .11, Math.PI / 2 - .15); for (let k = 0; k < 7; k++) { const a = (k / 6 - .5) * 1.8; add(head, bead(), trim, Math.sin(a) * .112, .1, Math.cos(a) * .108, .016); } }
  if (o.crown) { add(head, lathe('crown', [[.115, 0], [.122, .02], [.118, .05], [.14, .1]], 18), mat(o.metal, { metalness: .9, roughness: .18, side: 2 }), 0, .07, -.005, 1); for (let k = 0; k < 11; k++) { const a = k / 11 * 6.283, h = k % 2 ? .1 : .19; rot(add(head, cone(4), k % 2 ? trim : me, Math.sin(a) * .135, .17 + h / 2, Math.cos(a) * .135, .018, h, .01), .12, a, 0, 'YXZ'); if (k % 2) add(head, bead(), glow(o.eyes, 1.8), Math.sin(a) * .13, .12, Math.cos(a) * .13, .016); } for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 2; add(head, horn(.5, .75 - Math.abs(a) * .25, .035, .006), cloth(0xe8e2d6), Math.sin(a) * .075, -.06, Math.cos(a) * .085, 1).rotation.set(Math.PI - .15, a, 0, 'YXZ'); } }
  if (o.core) { add(body, ring(.18), trim, 0, .43, .19, .062, .062, .1); add(body, ball(), glow(o.core, 2), 0, .43, .19, .042); }
  if (o.halo) { add(body, ring(.035), glow(o.core, 1.3), 0, 1.02, -.2, .36); add(body, ring(.05), trim, 0, 1.02, -.2, .42); for (let k = 0; k < 13; k++) { const a = (k / 12 - .5) * 4; add(body, cone(4), trim, Math.sin(a) * .5, 1.02 + Math.cos(a) * .5, -.2, .016, k % 2 ? .12 : .2, .012, 0, 0, -a); } }
  if (o.shield) { const s = pivot(armL, -.08, -.55, .06); s.rotation.set(Math.PI / 2, 0, .35); add(s, lathe('aspis', [[.001, .11], [.12, .1], [.25, .065], [.35, .015], [.37, .02], [.395, .0], [.37, -.015]], q * 2), me, 0, 0, 0, 1.12); add(s, ring(.05), trim, 0, .06, 0, .25, .25, .4, Math.PI / 2); for (let k = 0; k < 8; k++) { const a = k * .785; rot(add(s, cone(4), k % 2 ? trim : cl, Math.sin(a) * .17, .1, Math.cos(a) * .17, .03, .15, .014), Math.PI / 2 + .12, 0, -a); } add(s, ball(), glow(o.core || o.eyes, 1), 0, .115, 0, .05, .025, .05); }
  if (o.pack) {      // powder chest and flasks on the back, bandolier across the front, goggles pushed up
    const lt = cloth(0x5a3a22); add(body, box(), lt, 0, .36, -.25, .34, .38, .17); add(body, box(), me, 0, .56, -.25, .36, .03, .19); add(body, box(), me, 0, .17, -.25, .36, .03, .19); for (const s of [-1, 1]) add(body, box(), lt, s * .15, .5, 0, .045, .32, .36);
    for (let k = 0; k < 4; k++) { add(body, cyl(8), glow(k % 2 ? 0xff8a28 : 0x8ae020, 1.1), -.12 + k * .08, .66, -.25, .032, .2, .032); add(body, ball(), trim, -.12 + k * .08, .77, -.25, .03); }
    for (let k = 0; k < 6; k++) { const u = k / 5 - .5; add(body, box(), lt, u * .42, .37 + u * .4, .2 - u * u * .22, .1, .075, .03, 0, 0, .75); add(body, cyl(6), k % 2 ? trim : glow(0x8ae020, .8), u * .42, .385 + u * .4, .225 - u * u * .22, .017, .09, .017); }
    for (const s of [-1, 1]) { add(head, ring(.3), trim, s * .045, .085, .098, .032, .032, .032); add(head, ball(), glow(0xffb050, .8), s * .045, .085, .094, .026, .026, .012); } add(body, ball(), lt, .24, -.05, .02, .075, .1, .075); add(body, ball(), lt, -.24, -.05, .02, .075, .1, .075);
  }
  let cape; if (o.cape) { cape = pivot(body, 0, .67, -.15); add(cape, drape(.62, 1.32, 9), mat(o.cape, { roughness: .92, side: 2 }), 0, 0, 0, 1); for (const s of [-1, 1]) add(body, ball(), trim, s * .2, .66, .06, .038, .038, .025); }
  const hand = pivot(armR, 0, -.78, .03); hand.rotation.x = Math.PI - .25; if (o.weapon) hand.add(weapon(o.weapon, o.metal, o.edge)); if (o.weapon === 'blades') { const h2 = pivot(armL, 0, -.78, .03); h2.rotation.x = Math.PI - .9; h2.add(weapon('blades', o.metal, o.edge)); }
  root.scale.setScalar((o.scale || 1) * 1.06); q = old; return { root, body, head, armL, armR, legs, hand, cape, aim: o.weapon === 'crossbow', kind: 'human' };
}
const ease = t => 1 - (1 - t) ** 3;
const io = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
// Attack poses: [wind-up, end of swing]. by body turn, bx lean, ax/az weapon arm, lx/lz other arm, hx wrist
const POSES = {
  trident: [[{ by: 1.3, bx: -.05, ax: -1.05, az: .75, lx: -.9, lz: -.5, hx: .15 }, { by: -1.25, bx: .22, ax: -1.45, az: -.15, lx: .5, lz: -.55, hx: -.1 }], [{ by: -1.35, bx: 0, ax: -1.3, az: -.5, lx: .5, lz: -.6, hx: 0 }, { by: 1.15, bx: .2, ax: -1.4, az: .55, lx: -.9, lz: -.4, hx: .1 }], [{ by: 1.1, bx: -.12, ax: -1.2, az: .6, lx: -.6, lz: -.7, hx: .2 }, { by: 1.1 - 6.283, bx: .2, ax: -1.5, az: .25, lx: .3, lz: -1, hx: 0 }]],
  blades: [[{ by: .95, bx: .05, ax: -.8, az: .9, lx: -1.3, lz: .3, hx: .3 }, { by: -.95, bx: .3, ax: -1.55, az: -.35, lx: .4, lz: -.7, hx: -.2 }], [{ by: -.95, bx: .05, ax: -1.3, az: -.3, lx: -.8, lz: -.9, hx: .2 }, { by: .95, bx: .3, ax: .4, az: .7, lx: -1.55, lz: .35, hx: 0 }], [{ by: .8, bx: 0, ax: -1.4, az: 1.2, lx: -1.4, lz: -1.2, hx: .1 }, { by: .8 - 6.283, bx: .25, ax: -1.45, az: 1.1, lx: -1.45, lz: -1.1, hx: 0 }]],
  maul: [[{ by: .45, bx: -.3, ax: -2.95, az: .15, lx: -2.7, lz: -.05, hx: -.35 }, { by: -.2, bx: .6, ax: -.75, az: -.05, lx: -.8, lz: .1, hx: .1 }]],
  bow: [[{ by: .75, bx: -.12, ax: -2.2, az: .35, lx: -1.35, lz: .15, hx: .55 }, { by: -.5, bx: .3, ax: -1.3, az: -.05, lx: .55, lz: -.4, hx: -.1 }], [{ by: .95, bx: -.05, ax: -1.5, az: .7, lx: -1.4, lz: .2, hx: .1 }, { by: -.35, bx: .25, ax: -1.55, az: 0, lx: .6, lz: -.5, hx: 0 }]],
  staff: [[{ by: .55, bx: -.18, ax: -2.6, az: .3, lx: -.6, lz: -.7, hx: .9 }, { by: -.4, bx: .28, ax: -1.4, az: 0, lx: -1.2, lz: -.5, hx: .25 }], [{ by: -.6, bx: -.1, ax: -1.9, az: -.5, lx: -.9, lz: -.8, hx: .8 }, { by: .45, bx: .25, ax: -1.5, az: .35, lx: .4, lz: -.7, hx: .2 }]],
  xbow: [[{ by: .12, bx: .1, ax: -1.42, az: -.16, lx: -1.42, lz: .5, hx: -.05 }, { by: .2, bx: -.1, ax: -1.62, az: -.12, lx: -1.55, lz: .48, hx: -.18 }], [{ by: .05, bx: .1, ax: -1.4, az: -.16, lx: -1.4, lz: .5, hx: -.05 }, { by: -.05, bx: -.1, ax: -1.6, az: -.14, lx: -1.55, lz: .48, hx: -.18 }], [{ by: -.7, bx: -.18, ax: -1.05, az: .1, lx: -2.9, lz: -.35, hx: -.3 }, { by: .75, bx: .28, ax: -1, az: .1, lx: -.7, lz: .3, hx: -.35 }]],
  disc: [[{ by: 2, bx: .3, ax: .75, az: .5, lx: -1.1, lz: .2, hx: .4 }, { by: -1.1, bx: .15, ax: -1.75, az: -.1, lx: .7, lz: -.6, hx: 0 }], [{ by: 2, bx: .3, ax: .6, az: .7, lx: -1, lz: 0, hx: .4 }, { by: 1.2 - 6.283, bx: .1, ax: -1.6, az: .4, lx: .4, lz: -.9, hx: 0 }]],
};
export function poseHuman(m, t, mv, atk, dt) {     // atk: null or {p:0..1, k:combo step, type}
  const s = Math.sin(t * 11) * .75 * mv, br = Math.sin(t * 2.2), rest = { by: 0, bx: mv * .16, ax: -s * .8, az: .12, lx: s * .8, lz: -.12, hx: Math.PI - .25 }; let to = rest, L = 1 - Math.exp(-dt * 18), step = 0, cut = 0;
  if (m.aim) { rest.by = .1; rest.ax = -.72 + s * .12; rest.az = -.14; rest.hx = -.6; rest.lx = -1.02 - s * .12; rest.lz = .5; }      // both hands on the stock
  if (atk) {      // gather, cut through, then settle back into the walk with no pause between
    const set = POSES[atk.type] || POSES.trident, [W, E] = set[atk.k % set.length], w = io(atk.p / .24), c = io((atk.p - .16) / .3), r = io((atk.p - .6) / .4); to = {}; for (const k in rest) { const e = k === 'by' && r > 0 && E.by < -4 ? E.by + 6.283 : E[k]; to[k] = lerp(lerp(lerp(rest[k], W[k], w), E[k], c) + (e - E[k]), rest[k], r); }
    L = 1 - Math.exp(-dt * 45); cut = c * (1 - c) * 4; step = c * (1 - r) * (1 - mv * .75);
  }
  const turn = Math.atan2(Math.sin(to.by - m.body.rotation.y), Math.cos(to.by - m.body.rotation.y)); m.body.rotation.y += turn * L; const go = (o, k, v) => { o.rotation[k] = lerp(o.rotation[k], v, L); };
  go(m.body, 'x', to.bx); go(m.armR, 'x', to.ax + br * .02); go(m.armR, 'z', to.az); go(m.armL, 'x', to.lx - br * .02); go(m.armL, 'z', to.lz); go(m.hand, 'x', to.hx); go(m.head, 'y', -to.by % 6.283 * .55 * (Math.abs(to.by) < 2 ? 1 : 0));
  m.legs[0].rotation.x = lerp(m.legs[0].rotation.x, s - step * .6, L); m.legs[1].rotation.x = lerp(m.legs[1].rotation.x, -s + step * .55, L); m.body.position.z = lerp(m.body.position.z, step * .16, L); m.body.position.y = lerp(m.body.position.y, .95 + Math.abs(Math.cos(t * 11)) * .06 * mv + br * .012 - step * .07, L);
  if (m.cape) { m.cape.rotation.x = lerp(m.cape.rotation.x, .14 + mv * .75 + cut * .7 + Math.sin(t * 6) * .07, 1 - Math.exp(-dt * 9)); m.cape.rotation.z = lerp(m.cape.rotation.z, Math.max(-.6, Math.min(.6, -turn * 1.2)), 1 - Math.exp(-dt * 9)); }
}

const HOSTILE = 0xff2a4a;
const crab = () => {
  const root = new THREE.Group(), body = pivot(root, 0, .75, 0), a = metal(0x9a5228, .34), b = metal(0xd8a850, .25), d = metal(0x3a2a22, .5), e = glow(HOSTILE, 1.8), legs = [];
  add(body, geo('hull', () => new THREE.SphereGeometry(1, 16, 7, 0, 6.2832, 1.5, 1.2)), d, 0, .0, 0, .88, .36, .7);
  for (let k = 0; k < 5; k++) add(body, geo('plate', () => new THREE.SphereGeometry(1, 16, 5, 0, 6.2832, 0, 1.5)), k % 2 ? b : a, 0, .0 + (k === 2 ? .04 : k % 2 ? .02 : 0), (k - 2) * .24, .93 - Math.abs(k - 2) * .17, .5 - Math.abs(k - 2) * .09, .22);
  add(body, geo('rim', () => new THREE.TorusGeometry(1, .05, 6, 26)), b, 0, .02, 0, .93, .72, 1.3, Math.PI / 2); for (let k = 0; k < 16; k++) { const t = k / 16 * 6.283; add(body, bead(), b, Math.sin(t) * .95, .06, Math.cos(t) * .74, .035); }
  add(body, ring(.16), b, 0, .5, 0, .2, .2, .25, Math.PI / 2); add(body, ball(), e, 0, .5, 0, .15, .1, .15);
  for (const s of [-1, 1]) {
    add(body, horn(.3, 1, .05, .035), a, s * .22, .2, .52, 1); add(body, ball(), d, s * .22, .47, .66, .085); add(body, ball(), e, s * .22, .48, .73, .055); add(body, cyl(6), b, s * .5, .3, -.45, .06, .35, .06, -.4);
    for (let k = 0; k < 3; k++) { const l = pivot(body, s * .78, -.05, (k - 1) * .4); add(l, ball(), d, 0, 0, 0, .1); add(l, lathe('femur', [[.03, 0], [.085, .1], [.07, .35], [.045, .55]], 7), a, 0, 0, 0, 1, 1, 1, 0, 0, -s * 1.15); add(l, ball(), b, s * .5, .22, 0, .075); add(l, lathe('tibia', [[.055, 0], [.075, .15], [.045, .5], [.008, .98]], 7), a, s * .5, .22, 0, 1, .98, 1, 0, 0, Math.PI + s * .22); add(l, cyl(5), b, s * .4, -.02, .07, .02, .45, .02, 0, 0, -s * .5); legs.push(l); }
  }
  const claws = [-1, 1].map(s => { const c = pivot(body, s * .72, .02, .48); add(c, ball(), d, 0, 0, 0, .13); add(c, lathe('arm', [[.06, 0], [.12, .1], [.1, .32], [.07, .4]], 8), a, 0, 0, 0, 1, 1, 1, Math.PI / 2, 0, -s * .25); add(c, ball(), a, s * .14, .02, .52, .2, .17, .26); add(c, ring(.12), b, s * .14, .02, .52, .18, .15, .3); for (const u of [-1, 1]) add(c, horn(.42, 1.35, .1, .012, 7, 6), u > 0 ? a : b, s * .14 + u * .06, .02, .66, 1).rotation.set(Math.PI / 2, 0, u > 0 ? -Math.PI / 2 : Math.PI / 2, 'ZXY'); return c; });
  return { root, body, legs, claws, kind: 'crab' };
};
const jelly = () => {
  const root = new THREE.Group(), body = pivot(root, 0, 1.9, 0), legs = [], m = metal(0xd8a850, .24), d = metal(0x3a2a22, .5), e = glow(0xff3a6a, 1.6);
  add(body, lathe('bell', [[.001, .52], [.2, .5], [.5, .36], [.7, .14], [.76, .02], [.7, 0]], 20), m, 0, 0, 0, 1); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283; add(body, horn(.62, 1.35, .03, .02, 6, 4), d, Math.sin(a) * .77, 0, Math.cos(a) * .77, 1, .86, 1.12).rotation.set(0, a + Math.PI, 0); add(body, bead(), e, Math.sin(a) * .73, .02, Math.cos(a) * .73, .035); }
  add(body, lathe('finial', [[.06, 0], [.1, .06], [.04, .12], [.07, .2], [.001, .36]], 10), m, 0, .5, 0, 1); add(body, ball(), e, 0, -.12, 0, .36); add(body, geo('gy1', () => new THREE.TorusGeometry(.5, .025, 5, 26)), m, 0, -.12, 0, 1, 1, 1, Math.PI / 2 + .3); add(body, geo('gy2', () => new THREE.TorusGeometry(.44, .02, 5, 26)), d, 0, -.12, 0, 1, 1, 1, .3, .5);
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.283, p = pivot(body, Math.cos(a) * .58, -.02, Math.sin(a) * .58); for (let i = 0; i < 5; i++) add(p, lathe('seg', [[.012, 0], [.04, -.05], [.03, -.17], [.012, -.2]], 6), i % 2 ? d : m, 0, -i * .2, 0, 1 - i * .12); add(p, cone(5), e, 0, -1.1, 0, .03, .2, .03, Math.PI); legs.push(p); }
  return { root, body, legs, kind: 'jelly' };
};
// a caged star: hostile ones burn red, the player's guard burns cyan
// The one thing down here that was never a machine, wearing plates it pulled off the others
const angler = () => {
  const root = new THREE.Group(), body = pivot(root, 0, 1.15, 0), old = q; q = 12; const s = mat(0x2a3a46, { roughness: .45 }), b = mat(0x6a7a70, { roughness: .6 }), m = metal(0xa87840, .34), t = mat(0xe8e4d0, { roughness: .3 }), e = glow(HOSTILE, 2), lure = glow(0xff5a7a, 2.4);
  add(body, lathe('gulp', [[.001, -.95], [.16, -.9], [.4, -.55], [.6, -.05], [.62, .3], [.5, .6], [.36, .7]], 14), s, 0, 0, 0, .92, 1, 1.02, Math.PI / 2); add(body, ball(), mat(0x3a0c18, { roughness: .8 }), 0, 0, .52, .44, .4, .2);
  add(body, geo('jaw', () => new THREE.SphereGeometry(1, 14, 7, 0, 6.2832, 1.6, 1.2)), b, 0, -.06, .32, .54, .52, .6, .28); for (const [y, n, up, r] of [[.24, 9, 1, .4], [-.24, 11, 0, .46]]) for (let k = 0; k < n; k++) { const a = (k / (n - 1) - .5) * 2.7; add(body, cone(5), t, Math.sin(a) * r, y + Math.cos(a) * .02 - (up ? .04 : 0), .42 + Math.cos(a) * .42, .04, k % 2 ? .22 : .32, .04, up ? Math.PI : 0); }
  for (const x of [-1, 1]) { add(body, ball(), t, x * .42, .32, .36, .12); add(body, ball(), e, x * .45, .33, .43, .085); add(body, horn(.7, 1.2, .1, .01, 6, 4), s, x * .5, -.05, -.1, .8, .5, 1).rotation.set(.2, x * 2.2, x * -.4); }
  add(body, lathe('collar', [[.6, 0], [.67, .03], [.67, .16], [.6, .2]], 14), m, 0, 0, .02, .95, 1, 1.05, Math.PI / 2); for (let k = 0; k < 4; k++) add(body, box(), m, 0, .58 - k * .1, -.05 - k * .2, .2 - k * .03, .06, .22, -.45); for (let k = 0; k < 4; k++) add(body, cone(4), s, 0, .72 - k * .1, -.1 - k * .22, .035, .4 - k * .05, .1, -.5);
  add(body, horn(.85, 2.2, .035, .015, 10, 5), m, 0, .5, .1, 1).rotation.set(0, 0, 0); add(body, ball(), lure, 0, 1.13, 1.42, .13); add(body, ring(.1), m, 0, 1.13, 1.42, .14, .14, .14, Math.PI / 2);
  const tail = pivot(body, 0, 0, -.8); add(tail, lathe('stalk', [[.17, 0], [.12, .25], [.07, .5], [.001, .55]], 9), s, 0, 0, .05, 1, 1, 1, -Math.PI / 2); for (const x of [-1, 1]) add(tail, horn(.6, 1.3, .11, .01, 6, 4), b, 0, 0, -.4, .35, 1, 1).rotation.set(x > 0 ? 3.4 : -.3, 0, x > 0 ? 0 : Math.PI);
  q = old; return { root, body, tail, legs: [], kind: 'angler' };
};
const puffer = (c = 0xff4a1a) => {
  const root = new THREE.Group(), body = pivot(root, 0, 1, 0), m = metal(0xc89040, .24), d = metal(0xe0a850, .2), old = q; q = 12; add(body, ball(), glow(c, 1.7), 0, 0, 0, .3);
  for (const [r, x, y] of [[.56, 0, 0], [.6, Math.PI / 2, 0], [.64, 0, Math.PI / 2]]) { add(body, geo('band', () => new THREE.CylinderGeometry(1, 1, .13, 26, 1, true).rotateX(Math.PI / 2)), mat(0xc89040, { metalness: .85, roughness: .24, side: 2 }), 0, 0, 0, r, r, r, x, y); add(body, ring(.045), d, 0, 0, 0, r, r, r, x, y); }
  for (const [x, y, z, rx, rz] of [[0, .64, 0, 0, 0], [0, -.64, 0, Math.PI, 0], [.64, 0, 0, 0, -1.57], [-.64, 0, 0, 0, 1.57], [0, 0, .64, 1.57, 0], [0, 0, -.64, -1.57, 0]]) add(body, lathe('spk', [[.07, -.05], [.09, 0], [.05, .06], [.06, .1], [.001, .34]], 8), m, x, y, z, 1, 1, 1, rx, 0, rz);
  q = old; return { root, body, legs: [], kind: 'puffer' };
};
export function creature(type) {
  if (type === 'ballista') { const g = new THREE.Group(), wd = mat(0x6a4224, { roughness: .6 }), m = metal(0xd8a040, .26), st = metal(0xc8ccd0, .2);
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + .5; const l = add(g, cyl(6), wd, Math.sin(a) * .3, .4, Math.cos(a) * .3, .05, .95, .05); l.rotation.order = 'YXZ'; l.rotation.set(-.62, a, 0); add(g, ball(), m, Math.sin(a) * .57, .04, Math.cos(a) * .57, .08); }
    add(g, cyl(10), m, 0, .8, 0, .13, .18, .13); add(g, box(), wd, 0, .98, .1, .16, .14, 1.7); add(g, box(), m, 0, 1.06, .1, .07, .03, 1.65); for (const s of [-1, 1]) { add(g, cyl(10), m, s * .24, 1, .62, .1, .42, .1); add(g, cyl(8), glow(s < 0 ? 0x8ae020 : 0xff8a28, 1.4), s * .24, 1.25, .62, .06, .1, .06); add(g, box(), st, s * .56, 1, .5, .62, .07, .07).rotation.y = s * .42; add(g, ball(), m, s * .84, 1, .37, .055); add(g, cyl(4), mat(0xe8dcc0), s * .42, 1, .0, .014, 1.1, .014, 0, 0, Math.PI / 2).rotation.set(0, -s * .71, Math.PI / 2); add(g, cyl(10), m, s * .13, .98, -.62, .1, .05, .1, 0, 0, Math.PI / 2); }
    add(g, cyl(6), wd, 0, 1.12, .35, .03, 1.2, .03, Math.PI / 2); add(g, cone(4), st, 0, 1.12, 1.05, .06, .26, .04, Math.PI / 2); return { root: g, legs: [], kind: 'prop' }; }
  if (type.startsWith('hero:')) { const l = HEROES[type.slice(5)].look; return humanoid({ ...l, q: 10 }); }
  if (type === 'kallias') return kallias();
  if (type === 'crab') return crab(); if (type === 'jelly') return jelly(); if (type === 'puffer') return puffer(); if (type === 'angler') return angler(); if (type === 'guard') return puffer(0x20d0ff);
  if (type === 'statue') return humanoid({ skin: 0xffffff, cloth: 0xffffff, metal: 0xffffff, trim: 0xffffff, hair: 0xffffff, cape: 0xffffff, shield: 1, core: 0xffffff, q: 10 });
  if (type === 'thrall') return humanoid({ auto: 1, skin: 0x8a5c38, cloth: 0x24507e, metal: 0xc08848, trim: 0xc89a50, crest: 0x1f4a78, eyes: HOSTILE, weapon: 'trident', edge: HOSTILE, core: HOSTILE, shield: 1, scale: 1.05, q: 7 });
  if (type === 'siren') return humanoid({ auto: 1, skin: 0xe6ded2, cloth: 0x5a3088, metal: 0xd8b060, eyes: HOSTILE, core: HOSTILE, hair: 0xe0d8cc, halo: 1, cape: 0x6a3a9a, scale: 1.1, q: 8 });
  if (type === 'talos') { const h = humanoid({ auto: 1, skin: 0x5a4438, cloth: 0x6a2018, metal: 0xa86a34, trim: 0xd09a48, crest: 0xa83420, eyes: 0xff5a1c, weapon: 'maul', edge: 0xff6a20, core: 0xff5a1c, scale: 1.65, q: 10 }); for (const s of [-1, 1]) { add(h.body, lathe('stack', [[.07, 0], [.085, .05], [.07, .1], [.07, .42], [.09, .46], [.07, .5]], 10), metal(0x5a3a28, .5), s * .17, .6, -.25, 1, 1, 1, -.15); add(h.body, bead(), glow(0xff6a20, 2.2), s * .17, 1.09, -.32, .06, .03, .06); } add(h.body, lathe('boiler', [[.05, -.2], [.16, -.18], [.18, 0], [.16, .18], [.05, .2]], 12), metal(0x7a4a2c, .4), 0, .38, -.24, 1, 1, .8); return h; }
  const k = humanoid({ skin: 0xb88a68, cloth: 0xf0eadc, metal: 0xe0b040, trim: 0xf4d080, crown: 1, eyes: HOSTILE, core: HOSTILE, halo: 1, cape: 0x24308e, weapon: 'trident', edge: HOSTILE, scale: 2.4, q: 14 });
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) add(k.body, horn(.4, 1, .04, .005), metal(0xe0b040, .2), s * (.33 + i * .035), .7, -.05 + i * .03, 1 - i * .12).rotation.set(0, s * (Math.PI / 2 - .3 + i * .2) + Math.PI, 0); return k;
}
// Kallias, wired into his own machine: a rich man's robe, silver plate, and the Engine's rings and pipes growing out of his back
function kallias() {
  const k = humanoid({ skin: 0xc09a7c, cloth: 0xf4efe4, metal: 0xc4ccd6, trim: 0xf0c050, hair: 0xb8b0a4, eyes: HOSTILE, core: 0xff5a3a, halo: 1, cape: 0x7a1c2c, weapon: 'staff', edge: 0xff5a3a, scale: 2.5, q: 14 }), old = q; q = 14; const m = metal(0xc4ccd6, .22), g = metal(0xe0a840, .22), e = glow(0xff5a3a, 1.8);
  for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) add(k.body, horn(.75 + i * .16, 1.9, .065, .03, 12, 7), i % 2 ? g : m, s * (.12 + i * .08), .25 + i * .16, -.16, 1).rotation.set(0, s * (2.3 - i * .25), 0); add(k.body, lathe('canister', [[.05, -.24], [.13, -.2], [.14, .2], [.05, .24]], 12), m, s * .27, .42, -.3, 1); add(k.body, ring(.12), e, s * .27, .42, -.3, .145, .145, .2, Math.PI / 2); }
  add(k.body, ring(.06), g, 0, .5, -.42, .62); add(k.body, ring(.03), e, 0, .5, -.42, .54); for (let i = 0; i < 10; i++) { const a = i * .628; add(k.body, box(), m, Math.cos(a) * .58, .5 + Math.sin(a) * .58, -.42, .1, .05, .07, 0, 0, a); } q = old; return k;
}
export const animateHero = poseHuman;

// Bake a model into one geometry. Each vertex carries its colour, glow, metalness, limb pivot and limb kind so the GPU can shade and animate it.
// Phones: merge the points of one part that sit within a pixel or two of each other, and drop the triangles that vanish. Thin parts use a finer grid, so spears and crests stay whole.
function thin(src, scale, cell) {
  const g = src.index ? src.toNonIndexed() : src.clone(), p = g.attributes.position, n = g.attributes.normal; g.computeBoundingBox(); const b = g.boundingBox, S = [scale.x, scale.y, scale.z].map(Math.abs), size = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].map((v, i) => v * S[i]), c = size.map(v => Math.max(.002, Math.min(cell, v * .5))), sum = new Map(), key = i => `${Math.round((p.getX(i) - b.min.x) * S[0] / c[0])},${Math.round((p.getY(i) - b.min.y) * S[1] / c[1])},${Math.round((p.getZ(i) - b.min.z) * S[2] / c[2])}`, ks = [];
  for (let i = 0; i < p.count; i++) { const k = key(i), q = sum.get(k) || [0, 0, 0, 0]; q[0] += p.getX(i); q[1] += p.getY(i); q[2] += p.getZ(i); q[3]++; sum.set(k, q); ks.push(k); }
  const P = [], N = [], seen = new Set(); for (let i = 0; i < p.count; i += 3) { const [x, y, z] = [ks[i], ks[i + 1], ks[i + 2]]; if (x === y || y === z || x === z) continue; const nm = [0, 1, 2].map(j => [n.getX(i + j), n.getY(i + j), n.getZ(i + j)]), id = [x, y, z].sort().join('|') + (nm[0][0] + nm[0][1] * 2 + nm[0][2] * 3 > 0); if (seen.has(id)) continue; seen.add(id); [x, y, z].forEach((k, j) => { const q = sum.get(k); P.push(q[0] / q[3], q[1] / q[3], q[2] / q[3]); N.push(...nm[j]); }); }
  if (!P.length) return g; const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return r;
}
const _w = new THREE.Vector3();
export function bake(type) {
  const m = creature(type), parts = [], P = new THREE.Vector3(); if (m.kind === 'human') { if (!type.startsWith('hero:')) m.hand.rotation.x = type === 'statue' ? Math.PI : -Math.PI / 2; m.armR.rotation.z = .12; m.armL.rotation.z = -.12; if (type === 'statue') { m.armR.rotation.set(-2.2, 0, .3); m.head.rotation.y = .4; m.legs[0].rotation.x = -.2; m.legs[1].rotation.x = .15; m.hand.add(weapon('trident')); } }
  m.root.updateMatrixWorld(true); const limb = new Map();
  m.legs.forEach((l, i) => limb.set(l, m.kind === 'human' ? 1 + i : m.kind === 'crab' ? 7 + (i % 2) : 6)); if (m.armR) { limb.set(m.armR, 3); limb.set(m.armL, 4); } if (m.cape) limb.set(m.cape, 5); if (m.tail) limb.set(m.tail, 10); m.claws?.forEach(c => limb.set(c, 9));
  m.root.traverse(o => {
    if (!o.isMesh) return; const g = LITE ? thin(o.geometry, o.getWorldScale(_w), type === 'crab' || type === 'talos' ? .15 : .11) : o.geometry.clone(); if (o.matrixWorld.determinant() < 0) throw new Error('mirrored part'); g.applyMatrix4(o.matrixWorld); g.deleteAttribute('uv'); if (!LITE && o.material.metalness < .4 && !o.material.emissive.getHex()) warp(g, .022, 5, 1, 2); let a = o, k = 0; while (a && !k) { if (limb.has(a)) { k = limb.get(a); a.getWorldPosition(P); } a = a.parent; }
    const n = g.attributes.position.count, t = o.material, c = t.color, e = t.emissiveIntensity * (t.emissive.getHex() ? 1 : 0), col = new Float32Array(n * 3), piv = new Float32Array(n * 4), em = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); piv.set([P.x, P.y, P.z, k], i * 4); em.set([e, t.metalness, t.roughness], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPiv', new THREE.BufferAttribute(piv, 4)); g.setAttribute('aEm', new THREE.BufferAttribute(em, 3)); parts.push(g);
  });
  return mergeGeometries(parts);
}
const VERT = `attribute vec4 aPiv;attribute vec3 aEm;attribute vec4 iA;attribute vec3 iRim;varying float vFl;varying vec3 vRim,vEm,vO;
vec3 limb(vec3 p,bool n){float k=aPiv.w,a=0.;float s=sin(iA.x*3.2)*iA.y*.7;bool side=false;
if(k==1.)a=s;else if(k==2.)a=-s;else if(k==3.)a=-s*.4-(iA.z<.5?iA.z*5.2:2.6-(iA.z-.5)*4.4);else if(k==4.)a=s*.5-.5;else if(k==5.)a=.15+iA.y*.5+sin(iA.x*2.)*.08;else if(k==6.)a=sin(iA.x*1.1+aPiv.x*5.)*.3;else if(k==9.)a=-iA.z*.9;else if(k==10.){a=sin(iA.x*4.5)*(.3+iA.y*.3);if(!n)p-=aPiv.xyz;float c=cos(a),d=sin(a);p.xz=vec2(p.x*c-p.z*d,p.x*d+p.z*c);return n?p:p+aPiv.xyz;}else if(k>6.5){a=sin(iA.x*5.+k*3.+aPiv.z*4.)*.35*iA.y;side=true;}
if(k==0.)return p;if(!n)p-=aPiv.xyz;float c=cos(a),d=sin(a);if(side)p.xy=vec2(p.x*c-p.y*d,p.x*d+p.y*c);else p.yz=vec2(p.y*c-p.z*d,p.y*d+p.z*c);return n?p:p+aPiv.xyz;}
`;
const patch = (m, lit, sea = uSea) => { m.onBeforeCompile = s => {
  s.uniforms.uTime = uTime; s.uniforms.uGrunge = uGrunge; s.uniforms.uSea = sea; s.vertexShader = VERT + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=limb(position,false);transformed.y+=abs(sin(iA.x*3.2))*.05*iA.y;vEm=aEm;vO=position;vFl=iA.w;vRim=iRim;`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal=limb(normal,true);');
  if (lit) s.fragmentShader = 'varying float vFl;varying vec3 vRim,vEm;\n#define DM vEm.y\n#define DR vEm.z\n#define DK .4\n' + DETAIL.head + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + DETAIL.color + 'if(vEm.x<.01)diffuseColor.rgb*=mix(.6,1.,smoothstep(-.1,1.,vO.y));').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(dR,.08,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=dM;').replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + BUMP).replace('#include <emissivemap_fragment>', `float fr=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.);totalEmissiveRadiance+=vColor.rgb*vEm.x+vRim*(.12+fr*1.6)+vColor.rgb*${LITE ? '.05' : '.085'}*step(vEm.x,.01)+vec3(.62,.66,.78)*fr*.3+vec3(1.,.7,.5)*vFl*.28;`);
}; m.customProgramCacheKey = () => 'crowd' + lit; return m; };
export class Crowd {
  constructor(type, max, scene) {
    const g = bake(type); this.max = max; this.a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); this.r = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); g.setAttribute('iA', this.a); g.setAttribute('iRim', this.r);
    this.m = new THREE.InstancedMesh(g, patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: 2, envMap: env.map, envMapIntensity: LITE ? .6 : .8 }), true, type.startsWith('hero:') ? uDry : uSea), max); this.m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), false);
    this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; this.m.count = 0; this.n = 0; scene.add(this.m);
  }
  put(x, y, z, ang, sc, phase, mv, atk, flash, rim, tilt = 0) {
    if (this.n >= this.max) return; const i = this.n++; this.m.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(tilt, ang, 0, 'YXZ')), _s.setScalar(sc))); this.a.setXYZW(i, phase, mv, atk, flash); rim ? this.r.setXYZ(i, rim.r, rim.g, rim.b) : this.r.setXYZ(i, 0, 0, 0);
  }
  end() { this.m.count = this.n; this.n = 0; this.m.instanceMatrix.needsUpdate = this.a.needsUpdate = this.r.needsUpdate = true; }
}
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
export function well() {       // the sending gate
  const g = new THREE.Group(), w = mat(0xe6dfd0, { roughness: .5 }), m = metal(0xd8a040); add(g, cyl(16), w, 0, .15, 0, 2, .3, 2); add(g, cyl(16), m, 0, .32, 0, 1.75, .08, 1.75);
  add(g, geo('gate', () => new THREE.TorusGeometry(1.6, .13, 10, 48)), m, 0, 2.1, 0, 1); add(g, geo('gate2', () => new THREE.TorusGeometry(1.78, .05, 8, 48)), metal(0x6a4a2c, .4), 0, 2.1, 0, 1); for (const s of [-1, 1]) add(g, lathe('foot', [[.42, 0], [.42, .12], [.3, .18], [.26, .5], [.34, .62], [.34, .7]], 14), w, s * 1.45, .35, 0, 1); for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; add(g, box(), metal(0x6a4a2c, .4), Math.cos(a) * 1.7, 2.1 + Math.sin(a) * 1.7, 0, .12, .07, .3, 0, 0, a); } add(g, new THREE.CircleGeometry(1.48, 28), mat(0x30d8ff, { emissive: 0x18b8f0, emissiveIntensity: 1, transparent: true, opacity: .55, side: 2 }), 0, 2.1, 0, 1); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; add(g, ball(), glow(0x30d8ff, 1.8), Math.cos(a) * 1.62, 2.1 + Math.sin(a) * 1.62, .12, .12); } return g;
}
export function obelisk() { const g = new THREE.Group(); add(g, cyl(4, 1.5), mat(0xe6dfd0, { roughness: .5 }), 0, .2, 0, .42, 3, .42); add(g, cone(4), metal(0xd8a040), 0, -1.7, 0, .42, .8, .42, Math.PI); add(g, ring(), glow(0x30d8ff, 1.6), 0, .2, 0, .75, .75, .75, Math.PI / 2); return g; }
export function anchor() { const g = new THREE.Group(), b = metal(0x7a8a72), o = metal(0xb08040); add(g, cyl(8), b, 0, 1.5, 0, .16, 2.6, .16); add(g, cyl(6), b, 0, 2.45, 0, .11, 1.5, .11, 0, 0, Math.PI / 2); for (const x of [-1, 1]) { add(g, cyl(6), b, x * .55, .42, 0, .15, 1.35, .15, 0, 0, x * 1.05); add(g, cone(4), o, x * 1.12, .95, 0, .26, .6, .16, 0, 0, -x * .25); } add(g, geo('ankring', () => new THREE.TorusGeometry(.3, .07, 6, 14)), o, 0, 3, 0); return g; }
export function spike() { return mat(0x30c8f0, { emissive: 0x1090d0, emissiveIntensity: .8, roughness: .1 }); }
export const gilt = () => metal(0xe8b040);
export function chest() {
  const g = new THREE.Group(), b = mat(0x1f4a78, { roughness: .45 }), m = metal(0xd8a040, .24); add(g, box(), b, 0, .36, 0, 1.36, .62, .86); add(g, box(), m, 0, .06, 0, 1.46, .1, .96); for (const x of [-.66, .66]) for (const z of [-.41, .41]) { add(g, cyl(8), m, x, .36, z, .06, .68, .06); add(g, ball(), m, x, .04, z, .09); }
  for (let k = 0; k < 5; k++) add(g, cyl(8), m, -.44 + k * .22, .36, .435, .02, .5, .02); const lid = pivot(g, 0, .67, -.43); add(lid, geo('lid', () => new THREE.CylinderGeometry(1, 1, 1, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2 + Math.PI)), b, 0, 0, .43, 1.36, .4, .43).rotation.set(0, 0, 0);
  for (const x of [-.6, -.2, .2, .6]) add(lid, geo('strap', () => new THREE.TorusGeometry(1, .05, 5, 16, Math.PI).rotateY(Math.PI / 2)), m, x, 0, .43, 1.6, .41, .44); add(lid, box(), m, 0, .02, .88, .26, .3, .05); add(lid, ball(), glow(0x30d8ff, 1.6), 0, .04, .91, .06); g.userData.lid = lid; return g;
}
export { add, box, ball, cone, cyl };
