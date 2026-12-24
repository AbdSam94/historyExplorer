// The "Where it happened" map: relief images with pins, dragged and zoomed. Data comes from the battle's "locator".
{
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const merc = (lat, lon) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2]; // fractions of the world's width
window.makeMap = (loc, frame, alternatives, open3d) => {
  const box = document.getElementById('map'), sheet = document.getElementById('sheetmap'), pins = document.getElementById('pins');
  const home = loc.images[0], WORLD = 1000 / home.w; // sheet units: the first image is 1000 wide
  const put = (lat, lon) => { const [x, y] = merc(lat, lon); return [(x - home.x) * WORLD, (y - home.y) * WORLD]; };
  const size = [1000, home.h * WORLD];
  loc.images.forEach(i => { const m = el('img'); m.src = i.file; m.alt = ''; m.draggable = false; Object.assign(m.style, { left: (i.x - home.x) * WORLD + 'px', top: (i.y - home.y) * WORLD + 'px', width: i.w * WORLD + 'px', height: i.h * WORLD + 'px' }); sheet.append(m); });

  // battle frame metres (right, forward) to latitude and longitude
  const [lat0, lon0] = loc.at, b = frame.bearing * Math.PI / 180;
  const ll = (r, f) => [lat0 + (f * Math.cos(b) - r * Math.sin(b)) / 111132, lon0 + (f * Math.sin(b) + r * Math.cos(b)) / (111320 * Math.cos(lat0 * Math.PI / 180))];
  const dots = loc.places.map(([name, lat, lon, kind, from, note]) => ({ p: put(lat, lon), e: el('div', 'dot ' + kind), from, name, note }));
  for (const a of alternatives || []) dots.push({ p: put(...ll(a.r, a.f)), e: el('div', 'dot alt'), from: 28, name: a.name, note: 'proposed, placed roughly' });
  for (const d of dots) { d.e.append(el('span', '', d.name)); d.e.title = d.note; pins.append(d.e); }
  const field = el('div'); field.id = 'field'; pins.prepend(field);
  const pin = el('button', '', loc.label); pin.id = 'pin'; pin.onclick = open3d; pins.append(pin);
  const at = put(...loc.at), fieldSize = 2600 / (40075016 * Math.cos(lat0 * Math.PI / 180)) * WORLD;

  let s = 1, [x, y] = at, goal = null, raf = 0;        // s: zoom, x and y: sheet point in the middle of the free area; the battle first, so that a narrow screen shows it
  const base = () => Math.max(box.clientWidth / size[0], box.clientHeight / size[1]) ;
  const mid = () => [box.clientWidth / 2, box.clientHeight / 2];
  function draw() {
    const k = base() * s, [mx, my] = mid();
    x = clamp(x, mx / k, size[0] - mx / k); y = clamp(y, my / k, size[1] - my / k);
    const at2 = ([px, py]) => [(px - x) * k + mx, (py - y) * k + my];
    sheet.style.transform = `translate(${mx - x * k}px,${my - y * k}px) scale(${k})`;
    const taken = ['bar', 'tools', 'mapcap'].map(i => document.getElementById(i)).filter(e => e?.offsetWidth).map(e => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]), p = at2(at), w = pin.offsetWidth; taken.push([p[0] - w / 2, p[1] - 58, w, 62]);
    pin.style.transform = `translate(${p[0] - w / 2}px,${p[1] - 56}px)`;
    const f = fieldSize * k; field.style.visibility = f > 14 ? 'visible' : 'hidden'; Object.assign(field.style, { width: f + 'px', height: f + 'px', transform: `translate(${p[0] - f / 2}px,${p[1] - f / 2}px) rotate(${frame.bearing}deg)` });
    for (const d of dots) {
      const q = at2(d.p), dw = d.w ||= d.e.firstChild.offsetWidth + 14; let ok = s >= d.from;
      const free = l => !taken.some(t => l < t[0] + t[2] && l + dw > t[0] && q[1] - 12 < t[1] + t[3] && q[1] + 12 > t[1]);
      const right = q[0] - 5, left = q[0] - dw + 5, flip = !free(right);
      if (ok && flip && !free(left)) ok = false;
      if (ok) taken.push([flip ? left : right, q[1] - 12, dw, 24]);
      d.e.classList.toggle('flip', flip); d.e.style.visibility = ok ? 'visible' : 'hidden'; d.e.style.transform = `translate(${q[0]}px,${q[1]}px)`;
    }
  }
  function glide() {
    raf = 0; if (!goal) return draw();
    const ds = Math.log(goal.s / s), k = 0.16;
    if (Math.abs(ds) < 0.01 && Math.hypot(goal.x - x, goal.y - y) * s < 1) { ({ s, x, y } = goal); goal = null; return draw(); }
    // keep the destination still on screen while zooming in, so the flight reads as a dive
    const s2 = s * Math.exp(ds * k), share = Math.abs(ds) > 0.02 ? 1 - (1 / s2 - 1 / goal.s) / (1 / s - 1 / goal.s) : k;
    x += (goal.x - x) * clamp(share, 0, 1); y += (goal.y - y) * clamp(share, 0, 1); s = s2; draw(); raf = requestAnimationFrame(glide);
  }
  const go = (lat, lon, z) => { let [a, c] = put(lat, lon);
    if (box.clientWidth < 600) { // a narrow picture shows less at the sides: come nearer and move over until the battle is well inside it
      const m = mid()[0] / base(); z = Math.max(z, Math.min(2, 0.6 * m / Math.min(at[0], size[0] - at[0])));
      a = clamp(a, at[0] - 0.4 * m / z, at[0] + 0.4 * m / z);
    }
    goal = { s: z, x: a, y: c }; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { ({ s, x, y } = goal); goal = null; } raf ||= requestAnimationFrame(glide); };
  function zoom(f, cx = box.clientWidth / 2, cy = box.clientHeight / 2) { // keep the point under the cursor still
    goal = null; const k = base() * s, [mx, my] = mid(), px = x + (cx - mx) / k, py = y + (cy - my) / k;
    s = clamp(s * f, 1, 150); const k2 = base() * s; x = px - (cx - mx) / k2; y = py - (cy - my) / k2; draw();
  }
  const held = new Map(); let apart = 0;
  box.addEventListener('pointerdown', e => { if (e.target === pin) return; held.set(e.pointerId, [e.clientX, e.clientY]); box.setPointerCapture(e.pointerId); box.classList.add('drag'); goal = null; apart = 0; });
  box.addEventListener('pointermove', e => {
    const was = held.get(e.pointerId); if (!was) return; const k = base() * s;
    x -= (e.clientX - was[0]) / k / held.size; y -= (e.clientY - was[1]) / k / held.size; held.set(e.pointerId, [e.clientX, e.clientY]);
    if (held.size === 2) { const [a, c] = [...held.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]); if (apart) zoom(d / apart, (a[0] + c[0]) / 2, (a[1] + c[1]) / 2); apart = d; }
    draw();
  });
  for (const t of ['pointerup', 'pointercancel']) box.addEventListener(t, e => { held.delete(e.pointerId); apart = 0; if (!held.size) box.classList.remove('drag'); });
  box.addEventListener('dblclick', e => { if (e.target !== pin) zoom(2, e.clientX, e.clientY); });
  new ResizeObserver(() => { if (!box.hidden) draw(); }).observe(box);
  return { go, zoom, draw, relabel() { dots.forEach(d => d.w = 0); if (!box.hidden) draw(); }, get state() { return { s, x, y }; }, pinShare: [at[0] / size[0], at[1] / size[1]] };
};
}
