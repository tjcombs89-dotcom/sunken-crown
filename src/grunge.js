// Surface maps drawn once at load, one layer per kind of stuff: 0 stone, 1 metal, 2 fibre (cloth and wood).
// Each texel holds r,g = the normal map's slope, b = grunge that darkens the colour, a = roughness.
import * as THREE from 'three';
import { LITE } from './device.js';

export const GRUNGE_SIZE = LITE ? 256 : 512;
const n = GRUNGE_SIZE, hash = (x, y, s) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Perlin gradient noise that wraps after cx by cy cells, as one n by n sheet
function sheet(cx, cy, s) {
  const o = new Float32Array(n * n), gx = new Float32Array(cx * cy), gy = new Float32Array(cx * cy); for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) { const a = hash(i, j, s) * 6.2832; gx[j * cx + i] = Math.cos(a); gy[j * cx + i] = Math.sin(a); }
  const e = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < n; y++) { const v = y / n * cy, j = v | 0, b = v - j, j1 = (j + 1) % cy, eb = e(b); for (let x = 0; x < n; x++) { const u = x / n * cx, i = u | 0, a = u - i, i1 = (i + 1) % cx, ea = e(a), k0 = j * cx + i, k1 = j * cx + i1, k2 = j1 * cx + i, k3 = j1 * cx + i1; const p = gx[k0] * a + gy[k0] * b, q = gx[k1] * (a - 1) + gy[k1] * b, r = gx[k2] * a + gy[k2] * (b - 1), t = gx[k3] * (a - 1) + gy[k3] * (b - 1); const m = p + (q - p) * ea; o[y * n + x] = (m + (r + (t - r) * ea - m) * eb) * 1.5; } }
  return o;
}
const sum = (L) => { const o = new Float32Array(n * n); for (const [cx, cy, amp, s] of L) { const q = sheet(cx, cy, s); for (let i = 0; i < o.length; i++) o[i] += q[i] * amp; } return o; };
// Cracks: the borders between scattered cells, bent by noise so none runs straight
function cracks(c, s, wx, wy, bend) {
  const o = new Float32Array(n * n), px = [], py = []; for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) { px.push(hash(i, j, s)); py.push(hash(i, j, s + 1)); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, u = x / n * c + wx[k] * bend, v = y / n * c + wy[k] * bend, i = Math.floor(u), j = Math.floor(v); let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const m = ((j + q) % c + c) % c * c + ((i + p) % c + c) % c, dx = i + p + px[m] - u, dy = j + q + py[m] - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; } o[k] = Math.sqrt(b) - Math.sqrt(a); }
  return o;
}
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, cl = v => Math.max(0, Math.min(1, v));
export const uGrunge = { value: (() => {
  const d = new Uint8Array(n * n * 4 * 3), H = new Float32Array(n * n);
  const put = (layer, steep, fn) => { const B = new Float32Array(n * n), R = new Float32Array(n * n); for (let i = 0; i < H.length; i++) { const q = fn(i, i % n, i / n | 0); H[i] = q[0]; B[i] = q[1]; R[i] = q[2]; }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = y * n + x, k = (layer * n * n + i) * 4, gx = (H[y * n + (x + 1) % n] - H[y * n + (x + n - 1) % n]) * n / 512 * steep, gy = (H[(y + 1) % n * n + x] - H[(y + n - 1) % n * n + x]) * n / 512 * steep; d[k] = 255 * cl(gx * .5 + .5); d[k + 1] = 255 * cl(gy * .5 + .5); d[k + 2] = 255 * cl(B[i]); d[k + 3] = 255 * cl(R[i]); } };
  const big = sum([[3, 3, .6, 1], [7, 7, .35, 2], [15, 15, .2, 3]]), bend = sum([[5, 5, .5, 11], [13, 13, .3, 12], [31, 31, .14, 13]]), fine = sum([[37, 37, .5, 21], [79, 79, .4, 22], [127, 127, .35, 23]]);
  { // stone: hairline cracks where the rock is weak, pits, grain, water stains
    const a = cracks(4, 31, bend, big, .9), b = cracks(9, 41, big, bend, 1.1), pit = sheet(43, 43, 51), W = LITE ? 1.8 : 1;
    put(0, 5.5, i => { const weak = sm(-.02, .22, big[i]), c1 = (1 - sm(.006, .03 * W, a[i])) * sm(-.25, .1, bend[i]), c2 = (1 - sm(.01, .04 * W, b[i])) * weak, p = sm(.34, .56, pit[i]), c = Math.max(c1, c2 * .7), st = sm(-.25, .35, bend[i] * .7 - big[i]); return [-c * .16 - p * .1 + fine[i] * .05 + bend[i] * .05, .6 + big[i] * .3 + fine[i] * .13 - c * .42 - p * .16 - st * .1 + .14, .52 + st * .2 + c * .3 + p * .2 - weak * .24 + fine[i] * .14]; });
  }
  { // metal: hammer dents, long scratches, bloom of tarnish
    const h = cracks(13, 61, bend, big, .35), s1 = sheet(5, 211, 71), s2 = sheet(190, 7, 72);
    put(1, 4, i => { const dent = Math.min(.5, h[i]), sc = Math.max(sm(.42, .6, s1[i]) * sm(-.1, .2, big[i]), sm(.44, .62, s2[i]) * sm(-.05, .2, -big[i])), t = sm(.08, .38, bend[i] * .8 + big[i] * .5 + fine[i] * .2); return [-dent * .13 - sc * .035 + t * .05 * (.5 + fine[i]) + big[i] * .05, .8 + big[i] * .16 - t * .45 + sc * .12 + fine[i] * .06, .34 + t * .5 - sc * .12 + fine[i] * .16 + big[i] * .14]; });
  }
  { // fibre: threads one way, looser fibres the other, folds and wear
    const g = sheet(97, 5, 81), g2 = sheet(41, 3, 82), w = sheet(9, 113, 83);
    put(2, 4.5, i => { const f = g[i] * .6 + g2[i] * .5 + w[i] * .22, k = sm(.3, .52, g2[i]); return [f * .1 - k * .07 + big[i] * .1, .7 + f * .22 + big[i] * .24 - k * .24 + fine[i] * .06, .74 + f * .14 + k * .12 - big[i] * .16]; });
  }
  const t = new THREE.DataArrayTexture(d, n, n, 3); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = LITE ? THREE.LinearMipmapNearestFilter : THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LITE ? 1 : 4; t.needsUpdate = true; return t;
})() };

// grunge(p, face, layer, s): read the maps for a point p on a surface facing `face`, s repeats per unit. Phones take the one main side; elsewhere three sides blend.
// Returns b and a; adds the slope to sN, which BUMP turns into the lit normal through how p moves across the screen. That needs no tangents and follows limbs that swing.
export const GRUNGE = `uniform sampler2DArray uGrunge;vec3 sN=vec3(0.);
vec2 grunge(vec3 p,vec3 f,float layer,float s,float k){vec3 w=abs(f),X=dFdx(p)*s,Y=dFdy(p)*s;p*=s;
${LITE ? `if(w.y>w.x&&w.y>w.z){vec4 t=textureGrad(uGrunge,vec3(p.xz,layer),X.xz,Y.xz);sN+=vec3(t.r-.5,0.,t.g-.5)*k;return t.ba;}
if(w.x>w.z){vec4 t=textureGrad(uGrunge,vec3(p.zy,layer),X.zy,Y.zy);sN+=vec3(0.,t.g-.5,t.r-.5)*k;return t.ba;}
vec4 t=textureGrad(uGrunge,vec3(p.xy,layer),X.xy,Y.xy);sN+=vec3(t.r-.5,t.g-.5,0.)*k;return t.ba;}` : `w=pow(w,vec3(5.));w/=w.x+w.y+w.z;vec4 a=textureGrad(uGrunge,vec3(p.zy,layer),X.zy,Y.zy),b=textureGrad(uGrunge,vec3(p.xz,layer),X.xz,Y.xz),c=textureGrad(uGrunge,vec3(p.xy,layer),X.xy,Y.xy);
sN+=(vec3(0.,a.g-.5,a.r-.5)*w.x+vec3(b.r-.5,0.,b.g-.5)*w.y+vec3(c.r-.5,c.g-.5,0.)*w.z)*k;return a.ba*w.x+b.ba*w.y+c.ba*w.z;}`}
`;
