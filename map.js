// World map: relief tiles on a canvas that wraps east to west, with HTML pins on top. Positions are fractions of the Web Mercator world.
{
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const merc = (lat, lon) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2];
const TOP = 0.175, END = 0.7, MAX = 60;        // latitudes about 76 N to 57 S; deepest zoom
window.makeWorld = (box, tiles, free, names, onPick) => {
  const canvas = box.querySelector('canvas'), g = canvas.getContext('2d'), layer = box.querySelector('#pins'), nameLayer = box.querySelector('#names');
  const has = { 4: new Set(tiles[4].map(String)), 6: new Set(tiles[6].map(String)) }, cache = new Map();
  // goal: a flight to a place. aim: a zoom still going on round a point. slide: the map still moving after a drag
  let s = 1, x = 0.5, y = 0.4, goal = null, aim = null, slide = null, raf = 0, last = 0, pins = []; const world = { layers: [], plain: false }; // layers: { z, draw(g, view) } drawn on the canvas; plain hides today's country names
  const lands = names.map(([n, lat, lon, from]) => { const e = document.createElement('div'); e.className = 'land'; e.textContent = n; nameLayer.append(e); return { e, p: merc(lat, lon), from }; });
  const base = () => { const f = free(); return Math.max(f.w, (f.tall ?? f.h) / (END - TOP)); };   // world width in px at zoom 1
  const mid = () => { const f = free(); return [f.x + f.w / 2, f.y + f.h / 2]; };
  const wrap = d => d - Math.round(d);
  function tile(z, i, j) {
    const n = 2 ** z / 8; i = ((i % n) + n) % n; const key = `${z}-${i}-${j}`; if (!has[z].has(`${i},${j}`)) return null;
    let t = cache.get(key); if (!t) { t = new Image(); t.src = `map/${key}.jpg`; t.onload = () => { t.ok = true; ask(); }; cache.set(key, t); } return t.ok ? t : null;
  }
  function paint(z, k, mx, my) {
    const n = 2 ** z / 8, size = k / n, W = box.clientWidth, H = box.clientHeight, x0 = x - mx / k, y0 = y - my / k;
    for (let j = Math.max(0, Math.floor(y0 * n)); j < n && (j / n - y0) * k < H; j++) for (let i = Math.floor(x0 * n); (i / n - x0) * k < W; i++) {
      const t = tile(z, i, j); if (!t) continue;
      const a = Math.floor((i / n - x0) * k), b = Math.floor((j / n - y0) * k); g.drawImage(t, a, b, Math.ceil(size) + 1, Math.ceil(size) + 1);
    }
  }
  let resting = false; // under a replay nothing is drawn or loaded
  function draw() {
    if (resting) return;
    const k = base() * s, [mx, my] = mid(), f = free(), W = box.clientWidth, H = box.clientHeight, r = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(W * r) || canvas.height !== Math.round(H * r)) { canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); }
    y = clamp(y, Math.min(TOP + my / k, 0.44), Math.max(END - (f.y + f.h - my) / k, 0.44)); x -= Math.floor(x);
    g.setTransform(r, 0, 0, r, 0, 0); g.imageSmoothingQuality = 'high'; g.fillStyle = '#2f7f97'; g.fillRect(0, 0, W, H);
    paint(4, k, mx, my); if (k * r > 5000) paint(6, k, mx, my);
    const at = p => [wrap(p[0] - x) * k + mx, (p[1] - y) * k + my], seen = q => q[0] > f.x - 10 && q[0] < f.x + f.w + 10 && q[1] > f.y - (f.strip || 0) - 10 && q[1] < f.y + f.h + 10;
    // dots first, then as many labels as fit, most important first
    const keys = document.getElementById('zoom'), taken = keys ? [[keys.offsetLeft - 4, keys.offsetTop - 4, keys.offsetWidth + 8, keys.offsetHeight + 8]] : [], put = pins.map(p => { const q = at(p.p), near = clamp((s - 2) / 4, 0, 1); if (p.off) { q[0] += p.off[0] * near; q[1] += p.off[1] * near; } p.e.style.transform = `translate(${q[0]}px,${q[1]}px)`; const ok = seen(q); p.e.style.display = ok ? '' : 'none'; return ok ? [p, q] : null; }).filter(Boolean).sort((a, b) => b[0].rank - a[0].rank);
    const hits = (l, t, w, h) => taken.some(o => l < o[0] + o[2] && l + w > o[0] && t < o[1] + o[3] && t + h > o[1]);
    for (const [p, q] of put) { const big = p.num || p.b.layer, crowd = big && p.rank < 9 && hits(q[0] - 9, q[1] - 9, 18, 18); p.e.classList.toggle('tiny', !!crowd); const d = big && !crowd ? 11 : crowd && !p.num ? 5 : 7; taken.push([q[0] - d, q[1] - d, 2 * d, 2 * d, p]); }
    for (const [p, q] of put) {
      const w = p.w ||= p.e.lastChild.offsetWidth, clear = l => !taken.some(o => o[4] !== p && l < o[0] + o[2] && l + w > o[0] && q[1] - 12 < o[1] + o[3] && q[1] + 12 > o[1]);
      const right = q[0] + 13, left = q[0] - 13 - w; let side = right + w < f.x + f.w && clear(right) ? 1 : left > f.x && clear(left) ? -1 : 0;
      if (!side && p.rank >= 9) side = right + w < f.x + f.w ? 1 : -1;
      p.e.classList.toggle('lab', !!side); p.e.classList.toggle('flip', side ? side < 0 : right + w > f.x + f.w); if (side) taken.push([side > 0 ? right : left, q[1] - 12, w, 24, p]);
    }
    for (const n of lands) { const q = at(n.p), w = n.w ||= n.e.offsetWidth, ok = !world.plain && s >= n.from && s < n.from * 12 && seen(q) && !hits(q[0] - w / 2, q[1] - 10, w, 20); n.e.style.visibility = ok ? 'visible' : 'hidden'; n.e.style.transform = `translate(${q[0]}px,${q[1]}px)`; }
    const view = { at, k, s, x, y, mx, my, W, H, f, hits, taken }; for (const l of world.layers.sort((a, b) => a.z - b.z)) l.draw(g, view);
  }
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function ask() { raf ||= requestAnimationFrame(glide); }
  function glide(now = performance.now()) {
    raf = 0; const dt = Math.min(50, now - last < 200 ? now - last : 16.7), part = ms => 1 - Math.exp(-dt / ms); last = now; // the same pace on 60 and 120 Hz screens
    if (aim) { const d = Math.log(aim.s / s); if (Math.abs(d) < 0.003 || calm()) { scale(aim.s / s, aim.cx, aim.cy); aim = null; } else { scale(Math.exp(d * part(70)), aim.cx, aim.cy); ask(); } }
    if (slide) { const k = base() * s; x -= slide[0] * dt / k; y -= slide[1] * dt / k; const less = Math.exp(-dt / 190); slide = [slide[0] * less, slide[1] * less]; if (Math.hypot(...slide) < 0.02) slide = null; ask(); }
    if (goal) {
      const e = part(90), dx = wrap(goal.x - x), dy = goal.y - y, ds = Math.log(goal.s / s);
      if (Math.abs(ds) < 0.004 && Math.hypot(dx, dy) * base() * s < 0.6 || calm()) { ({ s, x, y } = goal); goal = null; }
      else { const s2 = s * Math.exp(ds * e), share = Math.abs(ds) > 0.02 ? clamp(1 - (1 / s2 - 1 / goal.s) / (1 / s - 1 / goal.s), 0, 1) : e; x += dx * share; y += dy * share; s = s2; ask(); }
    }
    draw();
  }
  function scale(f, cx, cy) { // keeps the point under the cursor still
    const [mx, my] = mid(), k = base() * s, px = x + (cx - mx) / k, py = y + (cy - my) / k;
    s = clamp(s * f, 1, MAX); const k2 = base() * s; x = px - (cx - mx) / k2; y = py - (cy - my) / k2;
  }
  function zoom(f, cx, cy, now) { // glides there; now: at once, for fingers on a screen or trackpad, which are smooth themselves
    const [mx, my] = mid(); cx ??= mx; cy ??= my; goal = slide = null; if (now) { aim = null; scale(f, cx, cy); } else aim = { s: clamp((aim ? aim.s : s) * f, 1, MAX), cx, cy }; ask();
  }
  function pan(dx, dy) { const k = base() * s; aim = slide = null; goal = { s, x: (goal ? goal.x : x) + dx / k, y: clamp((goal ? goal.y : y) + dy / k, TOP, END) }; ask(); }
  function fit(list, most = 14) {
    if (!list.length) return; const ps = list.map(b => merc(b.lat, b.lon)), xs = ps.map(p => p[0]).sort((a, b) => a - b), ys = ps.map(p => p[1]);
    let gap = xs[0] + 1 - xs[xs.length - 1], from = xs[0]; for (let i = 1; i < xs.length; i++) if (xs[i] - xs[i - 1] > gap) { gap = xs[i] - xs[i - 1]; from = xs[i]; } // the shortest way round the world
    if (gap < 0.25) { from = 0.03; gap = 0; } // all round the world: keep the usual view, with the Pacific at the edges
    const w = 1 - gap, y0 = Math.min(...ys), y1 = Math.max(...ys), f = free(), B = base();
    aim = slide = null; goal = { s: clamp(Math.min((f.w - 170) / Math.max(w, 1e-6), (f.h - 90) / Math.max(y1 - y0, 1e-6)) / B, 1, most), x: from + w / 2, y: (y0 + y1) / 2 }; ask();
  }
  const go = (b, z) => { const [a, c] = merc(b.lat, b.lon); aim = slide = null; goal = { s: Math.max(s, z), x: a, y: c }; ask(); };
  function setPins(list) {
    pins = list.map(b => {
      const e = document.createElement('button'), n =  document.createElement('i'), t = document.createElement('span'), d = document.createElement('small');
      e.tabIndex = -1; e.className = 'pin' + (b.num ? ' num' : ''); n.className = `n ${b.kind || ''} ${b.top ? 'top' : ''}`; n.style.fontStyle = 'normal'; n.textContent = b.num || ''; d.textContent = ' ' + b.short; t.append(b.name, d); e.append(n, t);
      e.setAttribute('aria-label', `${b.name}, ${b.short}`); e.onclick = () => { if (moved) return; if (finger && crowd(e)) zoom(3, ...start); else onPick(b); };
      return { b, e, num: b.num, p: merc(b.lat, b.lon), rank: b.rank, off: null };
    });
    pins.forEach((p, i) => { // events of the same town stand in a ring around the first pin there, so that each can be pressed
      if (!p.b.layer) return; const n = pins.filter((o, j) => (j < i || !o.b.layer) && o !== p && Math.hypot(o.p[0] - p.p[0], o.p[1] - p.p[1]) < 0.0004).length;
      if (n) { const a = (n - 1) % 6 * Math.PI / 3, d = n > 6 ? 44 : 23; p.off = [Math.cos(a) * d, Math.sin(a) * d]; }
    });
    layer.replaceChildren(...pins.map(p => p.e)); ask();
  }
  function mark(key) { for (const p of pins) { const on = p.b.key === key; p.e.classList.toggle('on', on); p.rank = on ? 9 : p.b.rank; p.e.style.zIndex = on ? 8 : p.b.top ? 2 : 1; } ask(); }

  // drag, pinch, wheel: all work with the pointer over a pin or label too
  // a finger on a heap of pins cannot choose one: the map comes closer there first, unless the pin carries its name
  const crowd = e => s < MAX * 0.8 && !e.classList.contains('lab') && !e.classList.contains('on') && pins.filter(p => { if (p.e.style.display) return false; const m = new DOMMatrix(p.e.style.transform); return Math.hypot(m.e - start[0], m.f - start[1]) < 17; }).length > 2;
  let finger = false, tapped = { t: -1e9 };
  const held = new Map(); let apart = 0, moved = false, start = null, pace = [0, 0], at = 0; // pace: px per ms at the end of a drag
  const spot = e => { const b = box.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  box.addEventListener('pointerdown', e => { held.set(e.pointerId, spot(e)); start = spot(e); if (!held.size || held.size === 1) moved = false; else moved = true; finger = e.pointerType === 'touch'; apart = 0; aim = slide = null; pace = [0, 0]; at = performance.now(); });
  addEventListener('pointermove', e => {
    const was = held.get(e.pointerId); if (!was) return; const now = spot(e);
    if (!moved && held.size < 2 && Math.hypot(now[0] - start[0], now[1] - start[1]) < (finger ? 9 : 5)) return;
    moved = true; goal = null; box.classList.add('drag'); const k = base() * s;
    x -= (now[0] - was[0]) / k / held.size; y -= (now[1] - was[1]) / k / held.size; held.set(e.pointerId, now);
    const t = performance.now(), dt = Math.max(1, t - at), mix = Math.min(1, dt / 60); at = t; pace = pace.map((v, i) => v + ((now[i] - was[i]) / dt - v) * mix);
    if (held.size === 2) { const [a, c] = [...held.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (apart) zoom(d / apart, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2, true); apart = d; }
    ask();
  });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => { const one = held.size === 1 && held.delete(e.pointerId); held.delete(e.pointerId); if (one && moved && performance.now() - at < 60 && Math.hypot(...pace) > 0.15 && !calm()) { slide = pace; ask(); } apart = 0; if (!held.size) box.classList.remove('drag');
    if (one && finger && !moved && t === 'pointerup' && !e.target.closest?.('.pin')) { const n = performance.now(); if (n - tapped.t < 320 && Math.hypot(start[0] - tapped.x, start[1] - tapped.y) < 30) { zoom(2.4, ...start); tapped.t = -1e9; } else tapped = { t: n, x: start[0], y: start[1] }; } });
  box.addEventListener('wheel', e => { e.preventDefault(); const d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; zoom(Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? 0.012 : 0.0035)), ...spot(e), e.ctrlKey); }, { passive: false });
  box.addEventListener('dblclick', e => { if (!finger && !e.target.closest('.pin')) zoom(2, ...spot(e)); });
  const watch = new ResizeObserver(() => ask()); watch.observe(box);
  const relabel = () => { pins.forEach(p => p.w = 0); lands.forEach(p => p.w = 0); ask(); }; // after a change of font or language
  document.fonts?.ready.then(relabel); document.fonts?.addEventListener('loadingdone', relabel);
  return Object.defineProperties(Object.assign(world, { setPins, mark, fit, go, zoom, pan, draw, ask, relabel, rest: on => { const was = resting; resting = !!on; if (was && !on) ask(); } }), { state: { get: () => ({ s, x, y, pins: pins.length, labels: pins.filter(p => p.e.classList.contains('lab')).length }) } });
};
}
