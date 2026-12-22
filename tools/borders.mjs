// Builds ../borders/ from the historical-basemaps maps (github.com/aourednik/historical-basemaps, GPL-3.0).
// Usage: npm i mapshaper, then node borders.mjs <folder with the source maps, named bc500.json, 1400.json ...> <output folder>
import fs from 'fs'; import path from 'path'; import mapshaper from 'mapshaper';
const [src, out] = process.argv.slice(2), here = path.dirname(new URL(import.meta.url).pathname), fix = JSON.parse(fs.readFileSync(path.join(here, 'borders_fix.json')));
// source year, year shown, first year a battle may use it
const MAPS = [[-1500], [-1000], [-500], [-400], [-323, -323, -323], [-300], [-200], [-100], [-1], [100], [200], [300], [400], [500], [600], [700, 720], [800], [900], [1000], [1100], [1200], [1279], [1300], [1400], [1500], [1530], [1600], [1650], [1700], [1715], [1783], [1800], [1815, 1815, 1815], [1880], [1914, 1914, 1912], [1920, 1920, 1919], [1938, 1938, 1938], [1945, 1945, 1945], [1960], [1994]];
const PEOPLE = /hunt|cultur|peoples|tribes|nomad|farmer|pastoral|forag|gather|Saami|Sámi|Khoisan|Dorset|Thule|Tungus|Athab|Tupi|Bantu|Austrones|Inupiaq|Chukchi|Papuan|Polynes|Melanes|Micrones/i;
const load = y => JSON.parse(fs.readFileSync(path.join(src, `${y < 0 ? 'bc' + -y : y}.json`))).features.filter(f => f.geometry);
const polys = g => g.type === 'MultiPolygon' ? g.coordinates : g.type === 'Polygon' ? [g.coordinates] : [];
const area = r => { let t = 0; for (let i = 0; i < r.length - 1; i++) t += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]; return Math.abs(t / 2) * Math.cos(r.reduce((s, p) => s + p[1], 0) / r.length * Math.PI / 180); };
const middle = r => [0, 1].map(k => r.reduce((s, p) => s + p[k], 0) / r.length);
const people = new Set(fix.people), people2 = n => PEOPLE.test(n) || people.has(n);
// the interior of Anatolia, which the 1100 and 1200 source maps still give to Byzantium
const RUM = { type: 'Feature', properties: { n: 'Sultanate of Rum', o: 'Sultanate of Rum', p: 0 }, geometry: { type: 'Polygon', coordinates: [[[30.2, 39.6], [31.2, 40.3], [32.6, 40.9], [34.4, 41], [36, 40.7], [37.6, 40.3], [39.2, 39.9], [39.4, 38.9], [38.6, 38], [37.2, 37.7], [35.6, 37.6], [34.4, 37.2], [33, 36.9], [31.6, 37.1], [30.4, 37.5], [29.9, 38.4], [30.2, 39.6]]] } };

function features(y) {
  const own = fix.years[y] || {}, late = y >= 1914 && y <= 1945 ? fix.colonies_1914_1945 : {}, res = [], away = new Set(own.people || []);
  for (const f of load(y)) {
    const raw = (f.properties.NAME || '').trim(); let owner = (f.properties.SUBJECTO || '').trim(), n = raw, p = 0;
    if (!raw || owner === '1') { n = ''; p = 2; }
    if (/^United Kingdom|^UK$/.test(owner)) owner = 'United Kingdom'; if (owner === 'Spanish Habsburg') owner = 'Spain'; if (owner === 'USA') owner = 'United States'; if (/^Neth?erlands/.test(owner)) owner = 'Netherlands'; if (/^Prussia$|^German Empire$/.test(owner)) owner = 'Germany'; if (owner === 'Prussia' || raw === 'Prussia') owner = 'Germany'; if (/\(UK\)/.test(raw)) owner = 'United Kingdom'; if (owner === 'Empire of Japan') owner = 'Japan';
    const to = own.rename?.[raw] || late[raw] || fix.every[raw]; if (to) { n = to[0]; owner = to[1] || to[0]; } else if (n) n = n.replace(/\s*\((FR|UK|IT|GB|Spain|France|Italy|Portugal|Netherlands|England)\)$/i, '');
    if (n && (away.has(raw) || !to && people2(raw))) p = 1;
    for (const c of polys(f.geometry)) {
      const [lon, lat] = middle(c[0]); let q = p, m = n, o = owner || n;
      if (lat < -60) continue;
      if (y < 1783 && lon < -25 && lat > 59 && /Denmark|Kalmar|Norway/.test(raw)) { m = ''; q = 2; } // Greenland was not held as a whole
      if (!q && y < 1860 && !to && (lon < -30 && lat > 14 || lon > 112 && lon < 180 && lat < -10 || lat > 57 && lon > 62) && !f.properties.SUBJECTO?.replace(raw, '') && !fix.americas_states.some(s => raw.includes(s)) && !/Khanate|Horde|Empire|Russia|Musc|Mongol/.test(raw)) q = 1;
      res.push({ type: 'Feature', properties: { n: m, o: q ? '' : o, p: q }, geometry: { type: 'Polygon', coordinates: c } });
    }
  }
  return res;
}
const run = async (cmd, input) => mapshaper.applyCommands(cmd, input);
const geo = fs_ => JSON.stringify({ type: 'FeatureCollection', features: fs_ });
async function over(base, top) { // puts `top` in place of whatever `base` holds there
  const r = await run('-i a.json -clean -erase t.json -o a2.json format=geojson', { 'a.json': geo(base), 't.json': geo(top) });
  return [...JSON.parse(r['a2.json']).features.filter(f => f.geometry), ...top];
}

// colours: an owner keeps its colour from map to map unless a neighbour already has it
const N = 12, keep = new Map(); const same = (a, b) => a === b;
function colour(topo) {
  const g = topo.objects.a.geometries, by = new Map(); g.forEach((x, i) => { for (const a of (x.arcs || []).flat(Infinity)) { const k = a < 0 ? ~a : a; if (!by.has(k)) by.set(k, new Set()); by.get(k).add(x.properties.o); } });
  const near = new Map(); for (const s of by.values()) for (const a of s) for (const b of s) if (a && b && !same(a, b)) near.set(a, (near.get(a) || new Set()).add(b));
  const size = new Map(); for (const x of g) if (x.properties.o) size.set(x.properties.o, (size.get(x.properties.o) || 0) + x.properties.a);
  const now = new Map(); for (const [o] of [...size].sort((a, b) => b[1] - a[1])) {
    const taken = new Set([...near.get(o) || []].map(b => now.get(b)).filter(v => v != null)), old = keep.get(o); let c = old;
    if (c == null || taken.has(c)) { const use = Array(N).fill(0); for (const v of now.values()) use[v]++; c = [...Array(N).keys()].filter(i => !taken.has(i)).sort((a, b) => use[a] - use[b])[0] ?? 0; }
    now.set(o, c); if (old == null) keep.set(o, c);
  } return now;
}
// the roomiest point inside a ring, for the label
function inside(rings) {
  const r = rings[0], xs = r.map(p => p[0]), ys = r.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const dist = (x, y) => { let hit = false, d = 1e9; for (const g of rings) for (let i = 0, j = g.length - 1; i < g.length; j = i++) { const [ax, ay] = g[i], [bx, by] = g[j]; if (ay > y !== by > y && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit; const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1))); d = Math.min(d, Math.hypot((x - ax - t * dx) * .5, y - ay - t * dy)); } return hit ? d : -1; }; // a label is wide, so room to the sides counts half
  let best = [middle(r), -1]; for (let i = 1; i < 24; i++) for (let j = 1; j < 24; j++) { const p = [x0 + (x1 - x0) * i / 24, y0 + (y1 - y0) * j / 24], d = dist(...p); if (d > best[1]) best = [p, d]; }
  return best[0].map(v => +v.toFixed(2));
}

fs.mkdirSync(out, { recursive: true }); const index = [];
for (const [y, shown = y, since] of MAPS) {
  let fsr = features(y);
  if (y === 1100 || y === 1200) fsr = await over(fsr, [RUM]);
  if (y === 1200) { // north China was Jin land by then, down to the Huai river; the source map still gives it to Song
    const north = [{ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[104, 34.2], [107, 33.9], [111, 33.2], [115, 32.6], [118, 33.1], [124, 33.9], [124, 43], [104, 43], [104, 34.2]]] } }];
    const r = await run('-i a.json -clip n.json -o j.json format=geojson', { 'a.json': geo(fsr.filter(f => f.properties.n === 'Song Empire')), 'n.json': geo(north) });
    fsr = await over(fsr, JSON.parse(r['j.json']).features.filter(f => f.geometry).map(f => ({ ...f, properties: { n: 'Jin Empire', o: 'Jin Empire', p: 0 } })));
  }
  if (y === 1400) fsr = await over(fsr, features(1500).filter(f => /^(Ming Empire|Korea|Joseon)/.test(f.properties.n)));
  const r = await run('-i a.json -clean -dissolve n,o,p -simplify interval=4500 keep-shapes -clean -o t.json format=topojson quantization=30000 -o g.json format=geojson', { 'a.json': geo(fsr) });
  const topo = JSON.parse(r['t.json']), g = JSON.parse(r['g.json']).features.filter(f => f.geometry); topo.objects = { a: Object.values(topo.objects)[0] };
  topo.objects.a.geometries.forEach((x, i) => { x.properties.a = 0; }); const biggest = new Map();
  for (const f of g) { const { n, p } = f.properties, ps = polys(f.geometry), A = ps.reduce((s, c) => s + area(c[0]), 0), top = ps.reduce((a, c) => area(c[0]) > area(a[0]) ? c : a); const old = biggest.get(n + '|' + p); if (n && (!old || old.a < A)) biggest.set(n + '|' + p, { a: A, at: inside(top) }); const x = topo.objects.a.geometries.find(x => x.properties.n === n && x.properties.p === p && x.properties.o === f.properties.o); if (x) x.properties.a = A; }
  const col = colour(topo), areas = topo.objects.a.geometries.filter(x => x.arcs?.length).map(x => { const { n, o, p, a } = x.properties, l = biggest.get(n + '|' + p); return { n, c: p ? -p : col.get(o), ...(o && o !== n ? { o } : {}), s: +a.toFixed(1), at: l?.at, arcs: x.type === 'Polygon' ? [x.arcs] : x.arcs }; });
  const file = `${shown < 0 ? -shown + 'bc' : shown}.json`, body = JSON.stringify({ year: shown, scale: topo.transform.scale, translate: topo.transform.translate, arcs: topo.arcs, areas });
  fs.writeFileSync(path.join(out, file), body); index.push({ year: shown, file, ...(since != null ? { since } : {}) });
  console.log(shown, areas.length, (body.length / 1024 | 0) + ' KB', areas.filter(a => a.c >= 0).sort((a, b) => b.s - a.s).slice(0, 9).map(a => a.n).join(', '));
}
fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index));
