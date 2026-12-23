// Borders over time: colours the states of one year on the world map, under the pins. Data: borders/*.json, made by tools/borders.mjs.
{
const HUES = ['#c8453b', '#3f78b5', '#d9a02b', '#5b9a4a', '#8a5aa8', '#2f9c95', '#d9743a', '#b8578c', '#6f7fce', '#97903a', '#a8683f', '#4f8f74'];
const said = y => y < 0 ? `${-y} BC` : y < 1000 ? `AD ${y}` : `${y}`;
const merc = (lon, lat) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan(Math.max(-84, Math.min(84, lat)) * Math.PI / 180)) / Math.PI) / 2];
// map: from makeWorld. bar: the strip that holds the years. maps: borders/index.json
window.makeBorders = (map, bar, maps) => {
  const made = new Map(); let now = null, old = null, since = 0, want = null, on = true, asked = '', years = [];
  const y0 = m => m.year === -1 ? 0 : m.year, able = (m, y) => m.since == null || y >= m.since;
  // the closest map, leaning to the one before the year: a battle belongs with the borders it was fought over
  const pick = (y, list = maps) => { const far = m => y0(m) <= y ? y - y0(m) : 2 * (y0(m) - y), ok = list.filter(m => able(m, y)); return (ok.length ? ok : list).reduce((a, m) => far(m) < far(a) ? m : a); };
  const within = (a, b) => maps.filter(m => y0(m) >= a && y0(m) <= b);
  const range = c => c < 0 ? [c * 100, (c + 1) * 100] : [(c - 1) * 100, c * 100];

  function build(d) {
    const [kx, ky] = d.scale, [tx, ty] = d.translate, used = new Map();
    const arcs = d.arcs.map(a => { let x = 0, y = 0; return a.map(p => { x += p[0]; y += p[1]; return [x * kx + tx, y * ky + ty]; }); }), flat = arcs.map(a => a.map(p => merc(...p)));
    const fills = HUES.map(() => new Path2D()), lines = new Path2D(), coast = new Path2D(), folk = new Path2D();
    for (const s of d.areas) {
      for (const poly of s.arcs) for (const ring of poly) {
        for (const i of ring) { const k = i < 0 ? ~i : i; if (!used.has(k)) used.set(k, []); used.get(k).push(s.c); }
        if (s.c < 0) continue; const path = fills[s.c]; let first = true;
        for (const i of ring) { const a = flat[i < 0 ? ~i : i], n = a.length; for (let j = first ? 0 : 1; j < n; j++) { const p = a[i < 0 ? n - 1 - j : j]; first ? path.moveTo(p[0], p[1]) : path.lineTo(p[0], p[1]); first = false; } } path.closePath();
      }
    }
    for (const [k, who] of used) { // one owner: a coast. Two: a border. Two peoples without a state: a faint line
      if (who.every(c => c === -2)) continue; const path = who.length < 2 ? who[0] >= 0 ? coast : null : who.some(c => c >= 0) ? lines : folk; if (!path) continue; let pen = false;
      arcs[k].forEach((p, j) => { const q = flat[k][j]; if (Math.abs(p[0]) > 179.8) { pen = false; return; } pen ? path.lineTo(q[0], q[1]) : path.moveTo(q[0], q[1]); pen = true; });
    }
    const names = d.areas.filter(s => s.n && s.at && s.c > -2).map(s => ({ n: s.n, folk: s.c < 0, s: s.s, p: merc(...s.at), grow: 1 / Math.cos(s.at[1] * Math.PI / 180) })).sort((a, b) => a.folk - b.folk || b.s - a.s);
    return { year: d.year, fills, lines, coast, folk, names, wide: new Map() };
  }
  async function load(m) { if (!made.has(m.file)) made.set(m.file, fetch('borders/' + m.file).then(r => { if (!r.ok) throw new Error(`borders/${m.file} answered ${r.status}`); return r.json(); }).then(build).catch(e => { made.delete(m.file); throw e; })); return made.get(m.file); }

  function shapes(g, v, b, strength) {
    const deep = Math.min(1, Math.max(0, (v.s - 5) / 7));
    for (let w = Math.floor(v.x - v.mx / v.k); (w - v.x) * v.k + v.mx < v.W; w++) { // the map repeats east to west
      g.save(); g.translate((w - v.x) * v.k + v.mx, -v.y * v.k + v.my); g.scale(v.k, v.k); g.lineJoin = 'round';
      g.globalAlpha = strength * (0.5 - 0.26 * deep); b.fills.forEach((p, i) => { g.fillStyle = HUES[i]; g.fill(p, 'evenodd'); });
      g.globalAlpha = strength * 0.35; g.strokeStyle = '#14272e'; g.lineWidth = 0.7 / v.k; g.stroke(b.coast); g.setLineDash([3 / v.k, 4 / v.k]); g.stroke(b.folk); g.setLineDash([]);
      g.globalAlpha = strength * 0.75; g.strokeStyle = '#fff'; g.lineWidth = 2.6 / v.k; g.stroke(b.lines); g.globalAlpha = strength; g.strokeStyle = '#3a2a2a'; g.lineWidth = 1.1 / v.k; g.stroke(b.lines); g.restore();
    }
  }
  function labels(g, v, b, strength) {
    g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.globalAlpha = strength; 
    for (const n of b.names) {
      const size = Math.sqrt(n.s) / 360 * v.k * n.grow; if (n.folk ? size < 90 || v.s < 2 : size < 26) continue; const q = v.at(n.p); if (q[0] < v.f.x || q[0] > v.f.x + v.f.w || q[1] < v.f.y || q[1] > v.f.y + v.f.h) continue;
      const px = n.folk ? 13 : Math.round(Math.min(21, Math.max(13, 11 + size / 40))), font = `${n.folk ? 'italic ' : ''}${px}px ${window.lang?.rtl ? 'Amiri, ' : ''}Marcellus, Georgia, serif`, name = window.lang?.tr(n.n) ?? n.n; g.font = font; const key = px + name; let w = b.wide.get(key); if (w == null) b.wide.set(key, w = g.measureText(name).width);
      if (w > size * (n.folk ? 1.1 : 1.9)) continue; const l = q[0] - w / 2 - 3, t = q[1] - px / 2 - 2; if (l < v.f.x || l + w + 6 > v.f.x + v.f.w || v.hits(l, t, w + 6, px + 4)) continue; v.taken.push([l, t, w + 6, px + 4]);
      g.strokeStyle = '#ffffffd9'; g.lineWidth = 3.5; g.strokeText(name, q[0], q[1]); g.fillStyle = n.folk ? '#46585e' : '#14272e'; g.fillText(name, q[0], q[1]);
    }
    g.restore();
  }
  map.layers.push({ z: 10, draw(g, v) {
    if (!now && !old) return; const t = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : Math.min(1, (performance.now() - since) / 450);
    if (old && t < 1) shapes(g, v, old, 1 - t); if (now) { shapes(g, v, now, t); labels(g, v, now, t); }
    if (t < 1) map.ask(); else old = null;
  } });

  function swap(b) { if (b === now) return; old = now; now = b; since = performance.now(); map.plain = !!b; map.ask(); }
  async function show(m) {
    want = m; paintBar(); if (!m || !on) return swap(null);
    try { const b = await load(m); if (want === m && on) { swap(b); paintBar(); } } catch (e) { console.error(e); if (want === m) { swap(null); paintBar(true); } }
  }
  function paintBar(failed) {
    bar.hidden = !want; if (!want) return bar.dispatchEvent(new Event('painted')); const el = (t, text, cls) => { const e = document.createElement(t); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
    const flip = el('button', on ? 'Hide borders' : 'Show borders', 'flip'); flip.onclick = () => { on = !on; show(want); };
    const row = []; if (on) { row.push(el('span', 'Borders')); for (const m of years) { const b = el('button', said(m.year)); b.setAttribute('aria-pressed', m === want); b.onclick = () => show(m); row.push(b); } } row.push(flip);
    const note = el('p', failed ? 'These borders could not load. Pick the year again to retry.' : ''); if (!failed) { const a = el('a', 'Historical Basemaps'); a.href = 'https://github.com/aourednik/historical-basemaps'; a.target = '_blank'; a.rel = 'noopener'; note.append(want.year < 1650 ? 'Rough estimates from ' : 'Approximate, from ', a); }
    bar.replaceChildren(...row, ...(on ? [note] : [])); bar.dispatchEvent(new Event('painted'));
  }
  function set(key, list, m) { if (key === asked) return; asked = key; years = list; show(m); }
  const join = (list, m) => list.includes(m) ? list : [...list, m].sort((a, b) => a.year - b.year);
  return {
    century(c, year) { const list = within(...range(c)), m = pick(year, list.length ? list : maps); set('c' + c, join(list, m), m); },   // year: the middle one of the century's battles
    battle(year, c, near) { const m = near ? maps.reduce((a, m) => able(m, year) && Math.abs(y0(m) - year) < Math.abs(y0(a) - year) ? m : a) : pick(year); set('b' + year, join(within(...range(c)), m), m); },
    span(a, b) { const m = pick(a); set(`s${a},${b}`, join(within(a, b), m), m); },   // a war or a campaign
    off() { set('', [], null); },
    get state() { return { said: on && want ? said(want.year) : '', year: now?.year ?? null, years: years.map(m => m.year), on }; }
  };
};
}
