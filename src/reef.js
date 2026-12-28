// What the sea adds to a district: coral, kelp, shoals of fish, and the bell of air over the fountain.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LITE } from './device.js';
import { rnd } from './state.js';

const keep = g => { g.userData.keep = 1; return g; };
const UP = new THREE.Vector3(0, 1, 0), hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
// Branch coral: a trunk that forks and thins, drawn as short tapered tubes
function branch(sd, forks, spread) {
  const parts = []; let n = sd * 100; const r = () => hash(++n);
  const grow = (p, d, len, w, k) => { const e = p.clone().addScaledVector(d, len), g = new THREE.CylinderGeometry(w * .72, w, len, LITE ? 5 : 7, 1, k > 0); g.translate(0, len / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d)).translate(p.x, p.y, p.z); parts.push(g);
    if (k <= 0) { const t = new THREE.SphereGeometry(w * .85, 6, 4); t.translate(e.x, e.y, e.z); parts.push(t); return; }
    for (let i = 0; i < forks; i++) { const a = (i + r()) / forks * 6.283, s = spread * (.6 + r() * .6), q = new THREE.Vector3(Math.cos(a) * s, 1, Math.sin(a) * s).normalize().lerp(d, .3).normalize(); grow(e, q, len * (.7 + r() * .25), w * .72, k - 1); } };
  for (let i = 0; i < 3; i++) { const a = i * 2.1 + r(); grow(new THREE.Vector3(Math.cos(a) * .1, -.05, Math.sin(a) * .1), new THREE.Vector3(Math.cos(a) * .5, 1, Math.sin(a) * .5).normalize(), .34, .085, LITE ? 1 : 2); }
  return keep(mergeGeometries(parts));
}
// Brain coral and sponges: lobed mounds
function mound() {
  const parts = []; for (let i = 0; i < 4; i++) { const g = new THREE.SphereGeometry(1, LITE ? 10 : 20, LITE ? 7 : 14, 0, 6.2832, 0, 1.75), p = g.attributes.position, s = .42 - i * .07, a = i * 2.3; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k), z = p.getZ(k), w = 1 + .07 * Math.sin(x * 11 + Math.sin(z * 7) * 2) * Math.sin(y * 9 + z * 8); p.setXYZ(k, x * w, y * w * .8, z * w); } g.computeVertexNormals(); g.scale(s, s, s).translate(Math.cos(a) * .32 * (i ? 1 : 0), 0, Math.sin(a) * .32 * (i ? 1 : 0)); parts.push(g); }
  return keep(mergeGeometries(parts));
}
// Table coral: a stalk and two flat plates
function table() {
  const plate = (r, y, x, z, tilt) => { const g = new THREE.CylinderGeometry(r, r * .2, .16, LITE ? 18 : 40, LITE ? 1 : 3), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const X = p.getX(k), Z = p.getZ(k), q = Math.hypot(X, Z), a = Math.atan2(Z, X), w = 1 + (.09 * Math.sin(a * 5 + r * 9) + .05 * Math.sin(a * 13)) * q / r; p.setXYZ(k, X * w, p.getY(k) + (q < .01 && p.getY(k) > 0 ? -.13 : 0) + Math.sin(a * 5) * .03 * q / r, Z * w); } g.computeVertexNormals(); return g.rotateZ(tilt).translate(x, y, z); };
  return keep(mergeGeometries([new THREE.CylinderGeometry(.09, .17, .4, 8).translate(0, .18, 0), plate(.48, .42, 0, 0, .1), plate(.36, .6, .16, .14, -.16), plate(.25, .27, -.36, .24, .2)]));
}
export const corals = [branch(1, 2, .8), branch(2, 3, .55), mound(), table()];
// One clump of kelp: a few ribbons, one unit tall. uv.y runs up the blade so the current can bend it.
export const kelp = (() => {
  const n = LITE ? 5 : 9, parts = []; for (let i = 0; i < (LITE ? 3 : 5); i++) { const a = i * 1.9, h = .65 + hash(i + 3) * .35, g = new THREE.PlaneGeometry(.34, 1, 2, n).translate(0, .5, 0), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const y = p.getY(k), w = (1 - y * .75) * (.75 + .25 * Math.sin(y * 24 + i)); p.setXYZ(k, p.getX(k) * w, y * h, Math.sin(y * 7 + i * 2) * .1 + Math.abs(p.getX(k)) * .25); } g.rotateY(a).translate(Math.cos(a) * .28, 0, Math.sin(a) * .28); g.computeVertexNormals(); parts.push(g); }
  return keep(mergeGeometries(parts));
})();
export function kelpMat(uTime) {
  const m = new THREE.MeshStandardMaterial({ side: 2, roughness: .55 }); m.onBeforeCompile = s => { s.uniforms.uTime = uTime; s.vertexShader = 'uniform float uTime;varying float vT;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvT=uv.y;{float kt=uTime*.9+instanceMatrix[3].x*.35+instanceMatrix[3].z*.21;transformed.xz+=vec2(sin(kt-uv.y*2.6),cos(kt*.8-uv.y*2.2))*uv.y*uv.y*.75;}'); s.fragmentShader = 'varying float vT;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.3+vT*1.15;').replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);'); };
  m.customProgramCacheKey = () => 'kelp'; return m;
}
// Shoals that circle through the view, high enough to stay out of the fighting
export function shoal() {
  const body = new THREE.OctahedronGeometry(1, 1).scale(.13, .24, .52), tail = new THREE.ConeGeometry(.2, .34, 4).rotateX(Math.PI / 2).scale(.25, 1, 1).translate(0, 0, -.6), g = mergeGeometries([body, tail.toNonIndexed()].map(x => { x.deleteAttribute('uv'); return x; }));
  const n = LITE ? 42 : 110, m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: .35, metalness: .1 }), n), c = new THREE.Color(), fish = []; m.frustumCulled = false;
  for (let k = 0; k < n; k++) { const s = k % (LITE ? 2 : 4); fish.push({ s, a: rnd() * .9 + s * 1.7, r: 9 + s * 3 + rnd() * 2.4, y: 3.6 + s * .7 + rnd() * 1.1, sp: (s % 2 ? -.17 : .2), ph: rnd() * 9, k: .36 + rnd() * .3 }); m.setColorAt(k, c.set([0x7ab0c0, 0xe0a050, 0x6a8ad0, 0xc0d0d8][s]).multiplyScalar(.7 + rnd() * .5)); }
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3();
  return { m, move(t, x, z) { fish.forEach((f, k) => { const w = 60, cx = Math.sin(f.s * 2.4) * 11, cz = Math.cos(f.s * 3.1) * 9, wx = ((cx - x) % w + w * 1.5) % w - w / 2, wz = ((cz - z) % w + w * 1.5) % w - w / 2, a = f.a + t * f.sp, r = f.r + Math.sin(t * .7 + f.ph) * .7; const y = f.y + Math.sin(t * .9 + f.ph) * .3; let dx = wx + Math.cos(a) * r - y * .78, dz = wz + Math.sin(a) * r - y * .78; const d = Math.hypot(dx, dz) || 1, o = d < 9 ? (6 + d / 3) / d : 1; dx *= o; dz *= o; P.set(x + dx + y * .78, y, z + dz + y * .78); E.set(0, -a + (f.sp > 0 ? 0 : Math.PI) + Math.sin(t * 9 + f.ph) * .22, 0); m.setMatrixAt(k, M.compose(P, Q.setFromEuler(E), S.setScalar(f.k))); }); m.instanceMatrix.needsUpdate = true; } };
}
// The wall of air: clear in the middle, bright where you look along it, with ripples running down
export function bell(uTime, NOISE, uNoise, uFbm, r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 32, 0, 6.2832, 0, 1.62), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uNoise, uFbm }, vertexShader: 'varying vec3 n,w;void main(){n=normalize(normalMatrix*normal);w=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 n,w;uniform float uTime;' + NOISE + 'void main(){float f=1.-abs(normalize(n).z),a=atan(w.z,w.x),q=fb(vec2(a*3.,w.y*.22+uTime*.12)),e=pow(f,3.4)*(.6+q*.9)+smoothstep(.95,1.,f)*.8+smoothstep(.62,.8,q)*.05;gl_FragColor=vec4(vec3(.3,.85,1.)*e,e);}' })); m.renderOrder = 12; m.userData.bell = 1; return m;
}
