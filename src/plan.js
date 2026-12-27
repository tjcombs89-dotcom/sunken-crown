// The ground plans, after Plato's Critias: rings of land and water about a centre, joined by bridges.
// Every shoreline is a signed distance (positive inland), so curves are smooth for both walking and drawing.
// A district is a stretch of one ring: the city's centre lies up-screen, R away. s runs along the ring, t outward from its middle.
import { rnd } from './state.js';
const TAU = Math.PI * 2, H = Math.PI / 4, R1 = 170, R2 = 120, R3 = 86;
const span = (R, o) => {
  const P = { R, C: { x: -R * Math.SQRT1_2, z: -R * Math.SQRT1_2 }, hw: 80, hh: 50, moat: 16, side: 10, canals: [], cuts: [], lawns: [], conduits: [], ...o }, per = (sp, off = 0) => ({ n: Math.round(TAU * R / sp), ph: H + off / R });
  P.canals = P.canals.map(c => ({ w: 7.5, ...c, a: R + c.a, b: R + c.b, ...per(c.sp, c.off) })); P.lawns = P.lawns.map(l => ({ gap: 4, ...l, a: R + l.a, b: R + l.b, ...per(l.sp, l.off) })); P.conduits = P.conduits.map(t => R + t); if (P.track) P.track = P.track.map(t => R + t);
  P.holes = (o.holes || []).map(([s, t, r, isle, kind, hot]) => ({ ...at(P, R + t, s / R), r, isle: isle || 0, kind, hot })); return P;
};
const at = (P, r, a) => ({ x: P.C.x + Math.cos(H + a) * r, z: P.C.z + Math.sin(H + a) * r });
const O = { x: 0, z: 0 };
export const PLANS = [
  // Act I: the outer city
  span(R1, { canals: [{ a: 14, b: 21, sp: 36 }], conduits: [-34, 4, 30], medal: 0, holes: [[-52, -26, 8.5, 0, 'dock'], [-18, -31, 6, 0, 'dock'], [34, -27, 8.5, 0, 'dock'], [62, -10, 6, 0, 'dock'], [-60, 40, 6.5, 0, 'dock'], [22, 41, 6.5, 0, 'dock']],
    props: [[-14, 13, 4, 'tent'], [8.5, 15, 0, 'crates'], [27, 12, 5, 'tent'], [37, 17, 3, 'ruin'], [-40, 14, 6, 'tent'], [-4, 22, 11, 'lamp'], [-20, 26, 8, 'ruin'], [45, 11, 0, 'crates'], [32, 25, 9, 'brazier'], [-45, 24, 0, 'brazier']] }),
  span(R1, { cuts: [{ a: -47, b: -39, t: [-30, 4, 34] }, { a: 39, b: 47, t: [-34, -4, 30] }], conduits: [-24, 24], medal: 1, holes: [[0, -34, 7, 4, 'tower'], [-64, 0, 6, 0, 'dock'], [64, 12, 6, 0, 'dock']], lawns: [{ a: 33, b: 38, sp: 40, off: 20, gap: 6 }],
    props: [[-18, 9, 2, 'tent'], [18, 9, 6, 'tent'], [-10, 15, 0, 'crates'], [28, 11, 3, 'crates'], [-28, 14, 6, 'tent'], [13, 26, 13, 'brazier'], [-41, 18, 4, 'ruin'], [42, 13, 2, 'tent'], [0, 27, 13.5, 'lamp'], [-4, 40, 27, 'statue']] }),
  span(R1, { canals: [{ a: -27, b: -20, sp: 40 }], cuts: [{ a: -40, b: -33, t: [2, 34] }], conduits: [-36, -10, 26], medal: 1, holes: [[34, 24, 7, 4.2, 'tower'], [-62, 20, 7, 0, 'dock']], lawns: [{ a: 32, b: 37, sp: 40, off: 20, gap: 5 }],
    props: [[-14, 20, 10, 'column'], [14, 20, 10, 'column'], [22, 12, 4, 'tent'], [42, 14, 7, 'crates'], [-40, 18, 9, 'statue'], [-32.5, 24, 12, 'lamp'], [4, 32, 16, 'brazier'], [29, 21, 0, 'ruin'], [-7, 28, 14, 'lamp']] }),
  // Act II: the great ring, with its racecourse and foundries
  span(R2, { track: [-13, 13], canals: [{ a: 27, b: 33, sp: 44 }], conduits: [-20, 20, 40], medal: 0, lawns: [{ a: -40, b: -27, sp: 44, gap: 5 }], holes: [[-55, -45, 0, 0, 'none']].slice(1),
    props: [[-16, 14, 0, 'column'], [16, 14, 7, 'column'], [0, 32, 16, 'orrery'], [-24, 22, 11, 'statue'], [-33, 11, 5, 'cypress'], [23, 22, 11, 'lamp'], [-46, 22, 0, 'lamp'], [38, 15, 7, 'tent'], [45, 22, 4, 'brazier']] }),
  span(R2, { canals: [{ a: -20, b: -14.5, sp: 38, molten: 1 }, { a: 22, b: 27.5, sp: 38, off: 19, molten: 1 }], conduits: [-30, 4, 36], medal: 1, holes: [[-52, 4, 6, 0, 'spring', 1], [50, -2, 6, 0, 'spring', 1], [0, -36, 6, 0, 'spring', 1], [-30, 40, 5, 0, 'spring', 1]],
    props: [[-9, 19, 9, 'brazier'], [16, 19, 0, 'brazier'], [12, 16, 8, 'gearworks'], [-26, 19, 9, 'column'], [33, 19, 0, 'column'], [-38, 14, 4, 'crates'], [40, 13, 6, 'crates'], [45, 19, 9, 'ruin'], [-44, 22, 11, 'gearworks']] }),
  span(R2, { canals: [{ a: -30, b: -23, sp: 42 }], cuts: [{ a: 34, b: 41, t: [-10, 24] }], conduits: [-40, -14, 18], medal: 1, holes: [[-34, 10, 7, 4.2, 'tower'], [60, 6, 6, 0, 'spring', 1]], lawns: [{ a: 24, b: 34, sp: 42, off: 21, gap: 5 }],
    props: [[-17, 21, 10.5, 'column'], [15, 21, 10.5, 'statue'], [29, 14, 7, 'tree'], [-36, 21, 10.5, 'king'], [41, 17, 4, 'orrery'], [21, 21, 0, 'lamp'], [-11, 28, 14, 'lamp'], [-44, 24, 12, 'cypress']] }),
  // Act III: the inner ring
  span(R3, { canals: [{ a: 18, b: 24, sp: 36 }], conduits: [-8, 14, 40], medal: 1, holes: [[-32, -26, 6, 0, 'spring'], [32, -26, 6, 0, 'spring'], [0, -36, 6, 2.6, 'tower'], [-55, 4, 5, 0, 'spring'], [55, 4, 5, 0, 'spring']], lawns: [{ a: -44, b: -13, sp: 24, off: 12, gap: 3.4 }, { a: 28, b: 37, sp: 36, gap: 5 }],
    props: [[-28, 12, 6, 'tree'], [-16, 12, 0, 'cypress'], [-40, 12, 0, 'cypress'], [32.5, 12, 6, 'tree'], [13, 24, 12, 'statue'], [43, 18, 9, 'orrery'], [9, 24, 0, 'lamp'], [-10.5, 24, 12, 'lamp'], [26.5, 36, 18, 'column']] }),
  span(R3, { track: [-9, 9], trackKind: 0, cuts: [{ a: -52, b: -45, t: [-24, 0, 26] }, { a: 45, b: 52, t: [-24, 0, 26] }], conduits: [-26, 26], medal: 1, holes: [[-22, 34, 5, 0, 'spring'], [22, 34, 5, 0, 'spring'], [0, -37, 8, 5, 'tower']], lawns: [{ a: -23, b: -15, sp: 26, off: 13, gap: 4 }, { a: 15, b: 23, sp: 26, off: 13, gap: 4 }],
    props: [[-12, 17, 8.5, 'king'], [12, 17, 8.5, 'king'], [-19, 13, 6.5, 'tree'], [19, 13, 6.5, 'tree'], [-30, 14, 7, 'column'], [29, 14, 0, 'column'], [42, 14, 7, 'cypress'], [-42, 18, 9, 'orrery'], [0, 34, 17, 'lamp'], [34, 40, 0, 'statue']] }),
  span(R3, { canals: [{ a: -28, b: -21, sp: 34 }, { a: 24, b: 30, sp: 34, off: 17 }], conduits: [-34, -12, 14, 38], medal: 1, holes: [[-36, 2, 7.5, 4.4, 'tower'], [36, 2, 7.5, 4.4, 'tower']], lawns: [{ a: -46, b: -37, sp: 34, gap: 7 }, { a: 35, b: 44, sp: 34, off: 17, gap: 5 }],
    props: [[-15, 17, 8.5, 'column'], [18, 17, 8.5, 'king'], [-33, 17, 8.5, 'statue'], [-41, 17, 8.5, 'tree'], [39.5, 11, 5, 'tree'], [9, 34, 17, 'lamp'], [-9, 34, 17, 'lamp'], [33, 34, 0, 'orrery']] }),
  // The centre: Poseidon's temple
  { R: 0, C: O, edge: 32, canals: [], cuts: [], lawns: [], conduits: [12.4, 17.6, 25.4], medal: 1, track: [18.4, 24.4], trackKind: 0, holes: [{ x: -17, z: -17, r: 8, isle: 5.8, kind: 'engine' }], props: [[28.2, 26, 0.12, 'colossal'], [21.4, 10, 0.314, 'king'], [15, 8, .4, 'lamp']] },
];
export const HUBPLAN = { R: 0, C: O, edge: 54, hub: 1, medal: 1, canals: [{ a: 15, b: 21.5, n: 6, ph: 0, w: 7 }, { a: 34, b: 40.5, n: 8, ph: Math.PI / 8, w: 7 }], cuts: [], lawns: [{ a: 25.4, b: 30, n: 6, ph: 0, gap: 4 }, { a: 44.6, b: 49.2, n: 8, ph: Math.PI / 8, gap: 4 }], conduits: [12.6, 23.8, 32, 42.6],
  holes: [5 * H, 0, 2 * H].map(a => ({ x: Math.cos(a) * 37.25, z: Math.sin(a) * 37.25, r: 6, isle: 3.6, kind: 'tower' })), props: [[12.4, 6, H * 2 / 3, 'column'], [27.7, 12, TAU / 24, 'tree'], [31.9, 6, TAU / 12, 'statue'], [23.6, 6, TAU / 12, 'lamp'], [46.9, 16, TAU / 32, 'cypress'], [46.9, 8, 0, 'tree'], [42.9, 16, TAU / 32, 'lamp'], [51.3, 8, TAU / 16, 'orrery'], [51.2, 8, 0, 'statue']] };
const wrap = (d, s) => { d %= s; if (d < 0) d += s; return d > s / 2 ? d - s : d; }, lateral = (r, a, n, ph) => r * Math.sin(wrap(a - ph, TAU / n));
export const polar = (P, x, z) => [Math.hypot(x - P.C.x, z - P.C.z), Math.atan2(z - P.C.z, x - P.C.x)];
export function shore(P, x, z) {          // [distance to water, the same ignoring bridges, bridge crosses a radial cut]
  const [r, a] = polar(P, x, z); let d, da = 0; if (P.R) { da = wrap(a - H, TAU); const l = s => r * Math.sin(da - s / P.R); d = Math.min(P.hh - Math.abs(r - P.R), l(-P.hw), -l(P.hw)); } else d = P.edge - r;
  for (const c of P.canals) d = Math.min(d, Math.max(c.a - r, r - c.b)); for (const h of P.holes) d = Math.min(d, Math.hypot(x - h.x, z - h.z) - h.r); let cut = 0; const L = P.cuts.map(c => [r * Math.sin(da - c.a / P.R), r * Math.sin(da - c.b / P.R)]); for (const [l0, l1] of L) { const q = Math.max(-l0, l1); if (q < 0) cut = 1; d = Math.min(d, q); }
  let b = d; for (const c of P.canals) b = Math.max(b, Math.min(c.w / 2 - Math.abs(lateral(r, a, c.n, c.ph)), r - c.a + 3, c.b + 3 - r, P.R ? P.hw - 1 - Math.abs(P.R * da) : 9)); P.cuts.forEach((c, i) => { for (const t of c.t) b = Math.max(b, Math.min(3.75 - Math.abs(r - P.R - t), L[i][0] + 3, 3 - L[i][1])); }); return [b, d, cut];
}
export function lawn(P, x, z, sd) { const [r, a] = polar(P, x, z); let d = -9; for (const l of P.lawns) d = Math.max(d, Math.min(r - l.a, l.b - r, Math.abs(lateral(r, a, l.n, l.ph)) - l.gap)); if (P.medal) d = Math.min(d, Math.hypot(x, z) - 12.5); return Math.min(d, sd - 1.9); }
export const track = (P, r) => P.track ? Math.min(r - P.track[0], P.track[1] - r) : -9;
const SIZE = { column: .85, tree: .75, statue: .95, lamp: .5, orrery: 1, cypress: .5, crystal: .6, king: .95, tent: 1.25, crates: .95, ruin: .95, brazier: .55, gearworks: 1.2, colossal: 1.35 };
export function furnish(P, clear) {       // fixed, regular furniture; clear(x,z,r) rejects water and crowding
  const out = [], add = (x, z, r, kind, o) => { if (Math.hypot(x, z) > (P.hub ? 12 : 9) && clear(x, z, r, out)) out.push({ x, z, r, kind, ry: P.R ? H + (Math.hypot(x - P.C.x, z - P.C.z) > P.R ? Math.PI : 0) : Math.atan2(-x, -z), ...o }); };
  const corner = (r, a, l) => add(P.C.x + Math.cos(a) * r - Math.sin(a) * l, P.C.z + Math.sin(a) * r + Math.cos(a) * l, 1.35, 'turret');
  P.canals.forEach((c, i) => { for (let k = 0; k < c.n; k++) { const a = c.ph + k * TAU / c.n; if (P.R && Math.abs(wrap(a - H, TAU)) * P.R > P.hw - 6) continue; for (const s of [-1, 1]) corner(i ? c.a - 2.3 : c.b + 2.3, a, s * (c.w / 2 + 2.1)); } });
  for (const c of P.cuts) for (const t of c.t) for (const s of [-1, 1]) corner(P.R + t + s * 5.6, H + (c.a > 0 ? c.a - 2.4 : c.b + 2.4) / P.R, 0);
  if (P.gate) for (const s of [-1, 1]) corner(P.R - P.hh + 2, H, s * 7.4); if (!P.R && !P.hub) add(9.5, -9.5, 1.5, 'law');
  for (const [r, n, ph, kind] of P.props) if (P.R) for (let s = -P.hw + ph; s < P.hw; s += n) { const q = at(P, P.R + r, s / (P.R + r)); add(q.x, q.z, SIZE[kind], kind); } else for (let k = 0; k < n; k++) { const a = ph + k * TAU / n; add(Math.cos(a) * r, Math.sin(a) * r, SIZE[kind], kind); }
  for (let k = 0, m = 0; k < 1500 && m < (P.R ? 130 : 40); k++) { const q = P.R ? at(P, P.R + (rnd() * 2 - 1) * P.hh, (rnd() * 2 - 1) * P.hw / P.R) : { x: (rnd() * 2 - 1) * P.edge, z: (rnd() * 2 - 1) * P.edge }, g = lawn(P, q.x, q.z, shore(P, q.x, q.z)[0]) > .5; if (Math.hypot(q.x, q.z) < 10 || track(P, polar(P, q.x, q.z)[0]) > -1 || !clear(q.x, q.z, 1.3, out)) continue; out.push({ ...q, r: 0, kind: g ? 'flowers' : m % 7 === 4 ? 'gear' : m % 7 < 3 ? 'amphora' : 'rubble', ry: rnd() * TAU }); m++; } return out;
}
