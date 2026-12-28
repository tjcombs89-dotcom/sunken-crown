// All sound is synthesised; nothing is loaded.
import { tide } from './state.js';
let ac, out, wet, noise, muted = false;
export function initAudio() {
  if (ac) { ac.resume(); return; }
  try {
    ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); out.gain.value = muted ? 0 : .5; wet = ac.createBiquadFilter(); wet.type = 'lowpass'; wet.frequency.value = 20000; wet.Q.value = .4; out.connect(wet).connect(ac.destination); water();
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(); n.buffer = noise; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220; const g = ac.createGain(); g.gain.value = .07; n.connect(f).connect(g).connect(out); n.start();
    const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = .07; lg.gain.value = 110; l.connect(lg).connect(f.frequency); l.start();
    bell();
  } catch { ac = null; }
}
const SCALE = [293.7, 329.6, 370, 415.3, 440, 554.4, 587.3];
function bell() { if (ac.state === 'running' && !muted) tone(SCALE[Math.random() * SCALE.length | 0], 2.4, .05, 'triangle', 1, .008); setTimeout(bell, Math.random() < .6 ? 330 : 900 + Math.random() * 1600); }
export const toggleMute = () => { muted = !muted; if (out) out.gain.value = muted ? 0 : .5; return muted; };
function tone(f, d, v, type = 'sine', slide = 1, a = .005) { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); }
function hiss(f, d, v, slide = 1, q = 1) { const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime; s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(40, f * slide), t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + d); }
const FX = {
  swing: () => hiss(900, .16, .25, 2.2), heavy: () => hiss(400, .3, .4, 2), hit: () => { hiss(1500, .09, .35, .4); tone(170, .1, .28, 'triangle', .5); }, crit: () => { hiss(2400, .14, .4, .3); tone(240, .18, .35, 'square', .4); },
  dash: () => hiss(500, .25, .35, 3, .7), lance: () => { tone(620, .25, .16, 'triangle', .4); hiss(1800, .2, .2, .5); }, nova: () => { tone(90, .8, .5, 'sine', .5); hiss(300, .8, .6, 4, .6); }, hurt: () => { tone(130, .25, .4, 'sawtooth', .5); hiss(500, .15, .35, .5); },
  xbow: () => { hiss(2600, .07, .3, .4, 1.5); tone(210, .09, .2, 'triangle', .55); }, build: () => { hiss(1200, .1, .35, .5, 2); tone(320, .07, .16, 'square', .7); setTimeout(() => { hiss(900, .12, .35, .5, 2); tone(220, .1, .18, 'square', .6); }, 130); },
  pot: () => { hiss(3200, .12, .4, .5, 2); hiss(1500, .22, .3, .4, 1.5); tone(900 + Math.random() * 300, .08, .08, 'triangle', .6); }, fire: () => { hiss(420, .5, .45, 2.2, .5); tone(80, .3, .2, 'sine', .6); }, zap: () => { hiss(4200, .12, .4, .3, .8); tone(1300, .09, .09, 'sawtooth', .15); hiss(900, .3, .2, .3, .6); }, thunder: () => { hiss(3800, .1, .5, .3, .7); tone(62, .8, .55, 'sine', .5); hiss(260, .9, .6, .3, .6); }, ice: () => { hiss(5200, .3, .25, .7, 3); tone(1760, .35, .06, 'triangle', .7); tone(2350, .25, .04, 'sine', .8); }, gas: () => hiss(700, .8, .25, .6, .8),
  die: () => { hiss(700, .35, .3, .25); tone(120, .3, .22, 'triangle', .4); }, boom: () => { tone(70, .6, .6, 'sine', .4); hiss(250, .5, .7, .3, .5); }, gem: () => tone(520 + Math.random() * 160, .1, .05, 'triangle', 1.25), item: () => [392, 523, 659].forEach((f, i) => setTimeout(() => tone(f, .4, .12), i * 70)),
  level: () => [294, 370, 440, 587].forEach((f, i) => setTimeout(() => tone(f, .7, .14, 'triangle'), i * 90)), potion: () => { tone(300, .3, .14, 'sine', 2); hiss(900, .3, .12, 2); }, smash: () => hiss(2200, .16, .4, .5, 2), warn: () => tone(330, .16, .05, 'square', .9), roar: () => { tone(95, 1.3, .5, 'sawtooth', .5); hiss(280, 1.3, .6, .5, .8); }, no: () => tone(140, .12, .12, 'square', .8),
};
// Under the sea everything is heard through water, and a few sounds are different things altogether
export const water = () => { if (ac) wet.frequency.setTargetAtTime(tide.on ? 1900 : 20000, ac.currentTime, .1); };
const SEA = {
  fire: () => { hiss(300, .6, .5, 2.6, 1.6); for (let k = 0; k < 3; k++) setTimeout(() => tone(180 + Math.random() * 260, .09, .09, 'sine', 2.2), k * 60); }, zap: () => { tone(980, .5, .13, 'sine', .82); tone(1470, .3, .05, 'sine', .8); hiss(700, .12, .3, .5, 1); }, thunder: () => { tone(420, .14, .2, 'sine', .15); setTimeout(() => { tone(58, .9, .6, 'sine', .45); hiss(220, .7, .6, .4, .6); }, 90); },
};
const last = {};      // a horde can trigger the same sound dozens of times a frame, so each is rate-limited
export const sfx = (k, gap = .06) => { if (!ac || muted || ac.state !== 'running' || ac.currentTime - (last[k] ?? -9) < gap) return; last[k] = ac.currentTime; (tide.on && SEA[k] || FX[k])?.(); };
