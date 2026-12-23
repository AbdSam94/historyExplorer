// Historical events: the layers beside the battles. Content comes from data/events.json, made by tools/build_events.py.
// An event with a "route" draws it on the map while the event is open; a route point is [lat, lon, name?], and lon may run past 180.
// "refs" lists what to read and watch, in the same form as a campaign stop: { kind: book, text or video, title, by, url }.
// "wiki" holds the Wikipedia page by language: { en: address, ar?, tr? }.
{
const LAYERS = [['explore', 'Exploration'], ['invent', 'Inventions'], ['science', 'Science'], ['build', 'Landmarks'], ['art', 'Arts'], ['turn', 'Turning points'], ['harm', 'Disasters']];
const INK = { explore: '#0b6f62', invent: '#9a5200', science: '#6a3fa0', build: '#56651a', art: '#2d5fa8', turn: '#a3246c', harm: '#4a4f55' };
const KINDS = [['book', 'Books'], ['text', 'Articles'], ['video', 'Videos']];
const TONGUES = [['en', 'English'], ['ar', 'العربية'], ['tr', 'Türkçe']];
const merc = (lat, lon) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2];
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// a smooth curve through the points, with the share of its length at each step
function curve(route) {
  const p = route.map(([lat, lon]) => merc(lat, lon)), out = [p[0]], stops = [0];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let n = 1; n <= 12; n++) { const t = n / 12, u = t * t, v = u * t; out.push([0, 1].map(j => b[j] + ((c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v) / 2)); }
    stops.push(out.length - 1);
  }
  let total = 0; const far = [0]; for (let i = 1; i < out.length; i++) far.push(total += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  const share = far.map(d => d / total); return { line: out, share, names: route.map((r, i) => ({ p: p[i], name: r[2], share: share[stops[i]] })).filter(s => s.name) };
}

window.makeEvents = ({ events, map, open, el, btn, yr }) => {
  const of = {}; let trip = null, since = 0;
  for (const e of events) { of[e.id] = e; Object.assign(e, { key: 'v-' + e.id, kind: 'ev ' + e.layer, top: false, short: yr(e.year), num: 0, rank: 5 }); }

  map.layers.push({ z: 20, draw(g, v) {
    if (!trip) return; const upTo = still() ? 1 : Math.min(1, Math.max(0, (performance.now() - since - 500) / 2600)), { line, share, names } = trip.curve;
    const first = v.at(line[0]), xy = p => [first[0] + (p[0] - line[0][0]) * v.k, first[1] + (p[1] - line[0][1]) * v.k];
    g.save(); g.lineJoin = g.lineCap = 'round';
    for (const turn of [-2, -1, 0, 1, 2]) { // the map repeats east to west, and a line may run round the world
      g.save(); g.translate(turn * v.k, 0); g.beginPath(); g.moveTo(...xy(line[0]));
      for (let i = 1; i < line.length; i++) {
        let p = line[i]; const over = share[i] > upTo; if (over) { const q = line[i - 1], t = (upTo - share[i - 1]) / (share[i] - share[i - 1] || 1); p = [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]; }
        g.lineTo(...xy(p)); if (over) break;
      }
      g.strokeStyle = '#fffffff2'; g.lineWidth = 7; g.stroke(); g.strokeStyle = INK[trip.layer]; g.lineWidth = 3.5; g.stroke(); g.restore();
    }
    g.font = `500 14px ${window.lang?.rtl ? '"IBM Plex Sans Arabic", ' : ''}"Alegreya Sans", system-ui, sans-serif`; g.textBaseline = 'middle';
    for (const s of names) {
      if (s.share > upTo) continue; const [x, y] = v.at(s.p), home = v.at(merc(trip.lat, trip.lon)); if (Math.hypot(x - home[0], y - home[1]) < 12) continue; // the pin already names it
      if (x < v.f.x || x > v.f.x + v.f.w || y < v.f.y || y > v.f.y + v.f.h) continue;
      g.beginPath(); g.arc(x, y, 4.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = INK[trip.layer]; g.stroke();
      const name = window.lang?.tr(s.name) ?? s.name, w = g.measureText(name).width, l = [x + 9, x - 9 - w].find(l => l > v.f.x && l + w < v.f.x + v.f.w && !v.hits(l - 2, y - 9, w + 4, 18)); if (l == null) continue;
      v.taken.push([l - 2, y - 9, w + 4, 18]); g.lineWidth = 4; g.strokeStyle = '#ffffffe6'; g.strokeText(name, l, y); g.fillStyle = '#14272e'; g.fillText(name, l, y);
    }
    g.restore(); if (upTo < 1) map.ask();
  } });

  function references(e) {
    const wiki = TONGUES.filter(([l]) => e.wiki?.[l]).map(([l, name]) => ({ kind: 'wiki', title: decodeURIComponent(e.wiki[l].split('/wiki/')[1]).replaceAll('_', ' '), by: name, url: e.wiki[l], lang: l }));
    const all = [...e.refs || [], ...wiki]; if (!all.length) return null;
    const line = r => { const a = el('a', '', r.title); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; if (r.lang) { a.lang = r.lang; a.dir = 'auto'; } return el('li', '', a, el('small', '', r.by)); };
    return el('div', 'refs', el('h4', '', 'Read and watch'), ...[...KINDS, ['wiki', 'Wikipedia']].map(([kind, name]) => [name, all.filter(r => r.kind === kind)]).filter(([, some]) => some.length)
      .map(([name, some]) => el('div', '', el('h5', '', name), el('ul', '', ...some.map(line)))));
  }
  const frame = e => e.route ? map.fit(e.route.map(([lat, lon]) => ({ lat, lon: ((lon + 180) % 360 + 360) % 360 - 180 })), 9) : map.go(e, 6);
  function leave() { if (trip) { trip = null; map.ask(); } }
  // the panel for one event; around: what else to pin
  function show(id, around, view) {
    const e = of[id], kin = events.filter(o => o.layer === e.layer), i = kin.indexOf(e);
    const step = d => { const o = kin[i + d]; return o ? btn('', () => open({ event: o.id }), `${d < 0 ? '‹ ' : ''}${o.name}, ${yr(o.year)}${d > 0 ? ' ›' : ''}`) : null; };
    view.replaceChildren(btn('back', () => open({}), '‹ Back to the list'), el('div', 'sheet',
      el('div', '', el('p', 'kind', el('i', 'n ' + e.kind), LAYERS.find(l => l[0] === e.layer)[1]), el('h2', '', e.name), el('p', 'when', `${e.date}. ${e.place}`)),
      el('p', 'res', e.who), el('p', '', e.what), el('p', '', e.why), e.note ? el('p', 'fine', e.note) : null, references(e),
      e.checked ? null : el('p', 'fine', 'The date here is not yet checked against a source.'),
      el('div', 'step', ...[step(-1), step(1)].filter(Boolean))));
    map.setPins([...new Set([e, ...around])]); map.mark(e.key);
    if (trip !== e) { trip = e.route ? e : null; if (trip) { e.curve ||= curve(e.route); since = performance.now(); } } frame(e);
  }
  return { of, layers: LAYERS, show, leave, frame };
};
}
