// Solid shapes with rounded edges and weathered surfaces: subdivide, displace with Perlin noise, keep the normals smooth.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from './device.js';

// ---------- Perlin gradient noise, seeded and repeatable ----------
const PM = (() => { const p = [...Array(256).keys()]; let k = 90721; for (let i = 255; i; i--) { k = k * 16807 % 2147483647; const j = k % (i + 1);[p[i], p[j]] = [p[j], p[i]]; } return new Uint8Array([...p, ...p]); })();
const G3 = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
const ease = t => t * t * t * (t * (t * 6 - 15) + 10), mix = (a, b, t) => a + (b - a) * t;
export function perlin(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), a = X & 255, b = Y & 255, c = Z & 255; x -= X; y -= Y; z -= Z; const u = ease(x), v = ease(y), w = ease(z);
  const g = (i, j, k) => { const q = G3[PM[PM[PM[a + i & 255] + (b + j & 255)] + (c + k & 255)] % 12]; return q[0] * (x - i) + q[1] * (y - j) + q[2] * (z - k); };
  return mix(mix(mix(g(0, 0, 0), g(1, 0, 0), u), mix(g(0, 1, 0), g(1, 1, 0), u), v), mix(mix(g(0, 0, 1), g(1, 0, 1), u), mix(g(0, 1, 1), g(1, 1, 1), u), v), w);
}
export const fbm = (x, y, z, n = 3) => { let s = 0, a = 1; for (let i = 0; i < n; i++) { s += a * perlin(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 5.3; a *= .5; } return s; };

// Push every point through a noise field. It depends on position only, so points that touch stay together and nothing cracks open;
// normals are turned by the field's slope, which keeps smooth faces smooth and chosen edges crisp.
export function warp(g, amp, freq = 1, seed = 0, oct = 2) {
  const p = g.attributes.position, n = g.attributes.normal, e = .02 / freq, F = (x, y, z) => { const a = x * freq + seed * 13.7, b = y * freq + seed * 5.1, c = z * freq - seed * 9.3; return [fbm(a, b, c, oct) * amp, fbm(a + 31.4, b + 11.8, c + 4.2, oct) * amp, fbm(a - 17.9, b + 27.3, c - 41.6, oct) * amp]; };
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), o = F(x, y, z), nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), dx = F(x + e, y, z), dy = F(x, y + e, z), dz = F(x, y, z + e), k = d => ((d[0] - o[0]) * nx + (d[1] - o[1]) * ny + (d[2] - o[2]) * nz) / e;
    const a = nx - k(dx), b = ny - k(dy), c = nz - k(dz), l = Math.hypot(a, b, c) || 1; p.setXYZ(i, x + o[0], y + o[1], z + o[2]); n.setXYZ(i, a / l, b / l, c / l);
  }
  return g;
}

// ---------- shapes ----------
// A box whose edges are cut and shaded round, for no more points than a plain cube: right for things drawn hundreds of times.
export function softBox(w = 1, h = 1, d = 1, r = .07) {
  const H = [w / 2, h / 2, d / 2], pos = [], nor = [], idx = [], at = {}, R = Math.min(r, ...H);
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) for (const u of [-1, 1]) for (const v of [-1, 1]) { const b = (a + 1) % 3, c = (a + 2) % 3, P = [], S = []; P[a] = s * H[a]; P[b] = u * (H[b] - R); P[c] = v * (H[c] - R); S[a] = s; S[b] = u; S[c] = v; at[a + S.join()] = pos.length / 3; pos.push(...P); nor.push(...[0, 1, 2].map(i => i === a ? s : 0)); }
  const V = i => new THREE.Vector3().fromArray(pos, i * 3), tri = (i, j, k) => { const A = V(i), B = V(j), C = V(k), m = A.clone().add(B).add(C); B.sub(A).cross(C.sub(A)).dot(m) > 0 ? idx.push(i, j, k) : idx.push(i, k, j); }, id = (a, S) => at[a + S.join()];
  for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3, K = (s, u, v) => { const S = []; S[a] = s; S[b] = u; S[c] = v; return S; }; for (const s of [-1, 1]) { const q = [K(s, -1, -1), K(s, 1, -1), K(s, 1, 1), K(s, -1, 1)].map(S => id(a, S)); tri(q[0], q[1], q[2]); tri(q[0], q[2], q[3]); } for (const u of [-1, 1]) for (const v of [-1, 1]) { const A = K(-1, u, v), B = K(1, u, v); tri(id(b, A), id(b, B), id(c, A)); tri(id(c, A), id(b, B), id(c, B)); } }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) tri(id(0, [x, y, z]), id(1, [x, y, z]), id(2, [x, y, z]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}
// The full version: each face subdivided, corners truly round.
export function roundBox(w = 1, h = 1, d = 1, r = .06, seg = 6) {
  if (LITE) return softBox(w, h, d, r); const g = new THREE.BoxGeometry(w, h, d, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, H = [w / 2, h / 2, d / 2], R = Math.min(r, ...H);
  const cl = (v, m) => { const q = v / m, a = Math.abs(q), t = 2 / seg; return a > 1 - t * 1.01 && a < .999 ? Math.sign(q) * (m - R) : v; };      // the outer row of points hugs the edge
  for (let i = 0; i < p.count; i++) { const q = [cl(p.getX(i), H[0]), cl(p.getY(i), H[1]), cl(p.getZ(i), H[2])], c = q.map((v, k) => Math.max(-H[k] + R, Math.min(H[k] - R, v))), f = q.map((v, k) => v - c[k]), l = Math.hypot(...f) || 1; p.setXYZ(i, ...c.map((v, k) => v + f[k] / l * R)); n.setXYZ(i, ...f.map(v => v / l)); }
  return g;
}
// Broken stone: a subdivided ball pressed against a few random planes, roughened, then shaded smooth.
export function rock(seed = 1, detail = 3, size = .5) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-4); let k = seed * 7919 + 13; const r = () => (k = k * 16807 % 2147483647) / 2147483647; r(); r();
  const cuts = [...Array(9)].map((_, i) => { const y = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - y * y); return [s * Math.cos(a), y, s * Math.sin(a), .52 + r() * .26]; }), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const c of cuts) { const o = x * c[0] + y * c[1] + z * c[2] - c[3]; if (o > 0) { x -= c[0] * o * .98; y -= c[1] * o * .98; z -= c[2] * o * .98; } } const f = 1 + fbm(x * 1.7 + seed * 9, y * 1.7, z * 1.7, 2) * .11 + (detail > 1 ? fbm(x * 5, y * 5 + seed, z * 5, 2) * .07 : 0); p.setXYZ(i, x * f, y * f, z * f); }
  g.computeVertexNormals(); g.computeBoundingBox(); const b = g.boundingBox, s = new THREE.Vector3(); b.getSize(s); b.getCenter(_c); g.translate(-_c.x, -_c.y, -_c.z).scale(size * 2 / s.x, size * 2 / s.y, size * 2 / s.z); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g;
}
const _c = new THREE.Vector3();
// Turn the corners of a lathe outline into small curves
export const bevel = (pts, r = .03) => pts.flatMap((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) return [p]; const go = q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, t = Math.min(r, l * .45) / l; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }; return [go(a), go(b)]; });
// Growing crystal: six sides with rounded ridges, a little uneven
export function crystal(seed = 0) {
  const n = LITE ? 12 : 24, rows = LITE ? [[-.5, .42], [.2, .5], [.27, .44], [.5, .03]] : [[-.5, .42], [-.2, .455], [0, .48], [.16, .5], [.22, .49], [.27, .44], [.38, .24], [.48, .06], [.5, .02]], pos = [], idx = [], uv = [];
  for (const [y, R] of rows) for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, s = Math.PI / 3, f = Math.cos(s / 2) / Math.cos(((a % s) + s) % s - s / 2), q = R * mix(f, 1, .28); pos.push(Math.cos(a) * q, y, Math.sin(a) * q); uv.push(i / n, y + .5); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = g.attributes.normal; for (let j = 0; j < rows.length; j++) { const a = j * (n + 1), b = a + n, v = [0, 1, 2].map(k => m.array[a * 3 + k] + m.array[b * 3 + k]), l = Math.hypot(...v); for (const i of [a, b]) m.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); }
  return warp(g, .05, 2.2, seed);
}
