// Shared mutable game state. Systems read and write G rather than importing each other.
export const G = {
  mode: 'title',              // title | play | choose | pause | end
  time: 0, hall: 0, level: null, player: null, run: null, meta: null, ui: null,
  foes: [], shots: [], gems: [], things: [], zones: [], timers: [], teles: [],
  shake: 0, hitstop: 0, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
};
export const tide = { on: false };   // true while the district lies under the sea: heat boils, sound replaces lightning, everything floats
export const T = 2, N = 100;   // world units per tile, tiles per side
let s = 1;
export const seed = v => { s = v >>> 0 || 1; };
export const rnd = () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
export const pick = a => a[Math.floor(rnd() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const after = (t, fn) => G.timers.push({ t, fn });
export const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const KEY = window.__unlocked ? 'sunken-crown-test' : 'sunken-crown-v2';
export const loadMeta = () => { const d = { pearls: 0, up: {}, owned: [], rank: {}, loadout: {}, done: null, seen: [], best: 0, runs: 0, hero: 'hoplite', auto: true }; const tidy = m => { m.done ||= Array.from({ length: (m.lords?.length || 0) * 3 }, (_, i) => i); return m; };   // saves from the three-hall version count each hall as an act
  try { return tidy({ ...d, ...JSON.parse(localStorage.getItem(KEY) || '{}') }); } catch { return tidy(d); } };
export const saveMeta = () => { try { localStorage.setItem(KEY, JSON.stringify(G.meta)); } catch {} };
