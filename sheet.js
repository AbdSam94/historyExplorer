// The list on a phone held upright (index.html, max-width 600px): a sheet at the bottom of the map with three heights.
// low: only its head, the same as the folded list elsewhere. half: under the map. tall: over the map, for reading and searching.
window.makeSheet = ({ panel, head, view, find, folded, fold, changed }) => {
  const root = document.documentElement.style, on = () => innerWidth <= 600, half = () => Math.round(innerHeight * 0.46), full = () => innerHeight - 12;
  let tall = false, drag = null, still = 0;
  const rest = h => { clearTimeout(still); panel.style.height = ''; if (h) root.setProperty('--sheet', `${h}px`); };
  function set(stop) { // low, half or tall
    if (!on()) return; const from = panel.offsetHeight; tall = stop === 'tall'; panel.classList.add('held'); if (folded() !== (stop === 'low')) fold(stop === 'low');
    rest(tall ? full() : half()); const to = panel.offsetHeight; if (Math.abs(to - from) > 1) { panel.style.height = `${from}px`; panel.offsetHeight; panel.classList.remove('held'); panel.style.height = `${to}px`; still = setTimeout(rest, 260); } panel.classList.remove('held'); changed();
  }
  // a drag moves the sheet; when the finger leaves, it goes on to the height it was heading for
  function begin(y) { const h = panel.offsetHeight; if (folded()) fold(false); drag = { y, h, now: h, at: performance.now(), pace: 0 }; panel.classList.add('held'); clearTimeout(still); panel.style.height = `${h}px`; }
  function move(y) { const h = Math.max(60, Math.min(full(), drag.h + drag.y - y)), t = performance.now(), dt = Math.max(1, t - drag.at); drag.pace += ((h - drag.now) / dt - drag.pace) * Math.min(1, dt / 50); drag.now = h; drag.at = t; panel.style.height = `${h}px`; changed(); }
  function end() { const { now, pace, at } = drag, goal = now + (performance.now() - at < 80 ? pace * 180 : 0); drag = null; set(goal < half() * 0.62 ? 'low' : goal < (half() + full()) / 2 ? 'half' : 'tall'); }
  let from = null;
  const quiet = () => { const no = e => { e.stopPropagation(); e.preventDefault(); }; addEventListener('click', no, { capture: true, once: true }); setTimeout(() => removeEventListener('click', no, true), 60); }; // the end of a drag is not a press
  head.addEventListener('pointerdown', e => { if (on() && e.isPrimary && !e.target.closest('#layers')) from = { x: e.clientX, y: e.clientY, id: e.pointerId, grip: e.target.id === 'grip' }; });
  addEventListener('pointermove', e => { if (!from || e.pointerId !== from.id) return; if (!drag) { if (Math.abs(e.clientY - from.y) < 7) return; begin(from.y); find.blur(); } move(e.clientY); });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { if (!from || e.pointerId !== from.id) return; if (drag) { end(); quiet(); } else if (from.grip && t === 'pointerup') set(folded() || tall ? 'half' : 'tall'); from = null; });
  // the list itself scrolls; pulled down at its top it moves the sheet instead
  let pull = null;
  view.addEventListener('touchstart', e => { find.blur(); pull = on() && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, top: view.scrollTop <= 0 || folded() } : null; }, { passive: true });
  view.addEventListener('touchmove', e => { if (!pull) return; const { clientX: x, clientY: y } = e.touches[0];
    if (!drag) { const dy = y - pull.y; if (Math.max(Math.abs(x - pull.x), Math.abs(dy)) < 5) return; if (!pull.top || Math.abs(x - pull.x) > Math.abs(dy) || dy < 0 && !folded()) { pull = null; return; } begin(pull.y); } e.preventDefault(); move(y); }, { passive: false });
  for (const t of ['touchend', 'touchcancel']) view.addEventListener(t, () => { if (pull && drag) { end(); quiet(); } pull = null; });
  find.addEventListener('focus', () => { if (on() && !tall) set('tall'); });
  addEventListener('resize', () => { if (on() && !drag) { rest(tall ? full() : half()); changed(); } });
  if (on()) rest(half());
  return { on, set, half, get tall() { return tall; }, room: () => Math.min(panel.offsetHeight, half()) }; // room: what the map leaves free for it
};
