// Keyboard + mouse, and touch (left stick). Systems only read `input`.
export const input = { x: 0, y: 0, mx: 0, my: 0, touch: false, pressed: new Set() };
const keys = new Set(), MAP = { KeyF: 'use', KeyE: 'use', KeyT: 'auto', Escape: 'pause', Tab: 'pause', KeyM: 'mute', Space: 'roll', ShiftLeft: 'roll', ShiftRight: 'roll' };
export const took = k => input.pressed.delete(k);
export function initInput(canvas, first) {
  const go = () => first();
  addEventListener('keydown', e => { go(); if (e.target.closest?.('#hud button')) e.target.blur(); else if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; if (MAP[e.code]) { e.preventDefault(); if (!e.repeat) input.pressed.add(MAP[e.code]); } if (/^Arrow/.test(e.code)) e.preventDefault(); keys.add(e.code); });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); input.x = input.y = 0; });
  canvas.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { input.mx = e.clientX; input.my = e.clientY; input.touch = false; } });
  canvas.addEventListener('pointerdown', e => { go(); if (e.pointerType !== 'mouse') return; input.mx = e.clientX; input.my = e.clientY; });
  addEventListener('contextmenu', e => e.preventDefault());
  const pad = document.getElementById('pad'), nub = document.getElementById('nub'); let pid = null;
  const drag = e => { if (e.pointerId !== pid) return; const r = pad.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width * .38), y = (e.clientY - r.top - r.height / 2) / (r.height * .38); const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } stick.x = x; stick.y = y; nub.style.transform = `translate(${x * r.width * .34}px,${y * r.height * .34}px)`; };
  pad.addEventListener('pointerdown', e => { go(); input.touch = true; pid = e.pointerId; pad.setPointerCapture(pid); drag(e); }); pad.addEventListener('pointermove', drag);
  for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, () => { pid = null; stick.x = stick.y = 0; nub.style.transform = ''; });
  document.querySelectorAll('[data-act]').forEach(b => {
    b.addEventListener('pointerdown', e => { e.preventDefault(); go(); if (e.pointerType !== 'mouse') input.touch = true; input.pressed.add(b.dataset.act); });
  });
}
const stick = { x: 0, y: 0 };
export function poll() {
  const h = (a, b) => keys.has(a) || keys.has(b);
  let x = h('KeyD', 'ArrowRight') - h('KeyA', 'ArrowLeft') + stick.x, y = h('KeyS', 'ArrowDown') - h('KeyW', 'ArrowUp') + stick.y; const d = Math.hypot(x, y);
  if (d > 1) { x /= d; y /= d; } input.x = x; input.y = y;
}
