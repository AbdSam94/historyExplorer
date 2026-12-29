// Battle viewer. Knows nothing about any one battle: everything it shows comes from battles/<id>.json.
{
const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let EXAG = 3;                        // vertical exaggeration of the ground
const RAD = Math.PI / 180;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
// a phone, upright or sideways: less scenery, no shadows, fewer names. phone.css uses the class
const PHONE = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600; document.documentElement.classList.toggle('phone', PHONE);
const mins = s => { const [h, m] = s.split(':'); return h * 60 + +m; };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const turnTo = (a, b, k) => a + ((((b - a) % 360) + 540) % 360 - 180) * k;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

let sky3 = null, weather = null, falling = null, night = 0, falls = 0; // weather.js: the state of the sky now
let leafy = null; const GROUND = { wet: { value: 0 }, mud: { value: 0 }, white: { value: 0 }, ice: { value: 0 }, haze: { value: null } };
let mist = 0, slow = 0, B, T, tally, map, onMap = false, zoomLeft = 0, zoomAt = null;                             // battle data, terrain data
let sec = 0, total = 1, playing = false, speed = 1, guided = true, dirty = true, phaseNow = -1;
let renderer, scene, camera, controls, sun, hemi, dust, sky, tufts;
const units = [], tags = [];
let plan, flat = false, flatView = null, shapes = []; // the 2D plan (plan.js): is it on, where it looks, and the rectangles last drawn

// ---------- loading ----------
async function getJSON(url, label) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' answered ' + r.status);
  if (!r.body) return r.json();
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; $('loadp').textContent = `${label}: ${Math.round(n / 1024)} KB`; }
  return JSON.parse(await new Blob(parts).text());
}

// ---------- ground ----------
function makeGround(t) {
  const bytes = Uint8Array.from(atob(t.heights), c => c.charCodeAt(0)); let grid = new Int16Array(bytes.buffer);
  if (PHONE && t.size > 400) { const m = (t.size + 1) >> 1, g = new Int16Array(m * m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) g[j * m + i] = grid[j * 2 * t.size + i * 2]; grid = g; t = { ...t, size: m, spacing: t.spacing * 2 }; } // very fine ground: every second height
  const base = B.land.base || 0, water = B.land.water ?? -1e4, bearing = B.frame.bearing * RAD, world = (r, f) => [f * Math.sin(bearing) + r * Math.cos(bearing), -(f * Math.cos(bearing) - r * Math.sin(bearing))];
  const { h, n, core, level, rim } = widen(grid, t.size, t.spacing, (water + base) * 10, world), half = (n - 1) / 2;
  if (B.land.water !== undefined) softCoast(h, n, (water + base) * 10);
  return {
    n, half: half * t.spacing, core, level: level / 10 - base, rim, spacing: t.spacing, water,
    raw: (i, j) => h[j * n + i] / 10 - base,
    // metres above sea level at x (east), z (south) of the origin
    at(x, z) {
      const u = clamp(x / t.spacing + half, 0, n - 1.001), v = clamp(z / t.spacing + half, 0, n - 1.001);
      const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j;
      return ((h[j * n + i] * (1 - a) + h[j * n + i + 1] * a) * (1 - b) + (h[(j + 1) * n + i] * (1 - a) + h[(j + 1) * n + i + 1] * a) * b) / 10 - base;
    },
    // battle frame (right, forward) to world (x east, z south)
    world
  };
}
// The measured heights jump from sea to land between two points, which draws the shore as saw teeth. Here the ground near the shore slopes evenly through the
// water line. Sea stays sea and land stays land at every measured point, so ships, walls and armies keep their places.
function softCoast(h, n, water) {
  const N = n * n, land = new Float32Array(N), high = new Float32Array(N), near = new Uint8Array(N); let any = 0;
  for (let q = 0; q < N; q++) if (h[q] > water) { land[q] = 1; high[q] = Math.min(h[q] - water, 400); any = 1; } if (!any) { for (let q = 0; q < N; q++) h[q] = Math.min(h[q], water - 60); return; }
  for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i; if (land[q] !== land[q + 1] || land[q] !== land[q + n]) for (let b = -2; b < 4; b++) for (let a = -2; a < 4; a++) { const o = q + b * n + a; if (o >= 0 && o < N) near[o] = 1; } }
  const blur = f => { const g = new Float32Array(f); for (const d of [1, n]) { const c = Float32Array.from(g); for (let q = 2 * d; q < N - 2 * d; q++) if (near[q]) g[q] = (c[q - 2 * d] + 4 * c[q - d] + 6 * c[q] + 4 * c[q + d] + c[q + 2 * d]) / 16; } return g; };
  const L = blur(land), H = blur(high);
  for (let q = 0; q < N; q++) if (near[q]) { const tall = clamp(H[q] / Math.max(L[q], 0.1), 15, 400), y = (L[q] - 0.5) * 2 * tall; h[q] = water + (land[q] ? L[q] > 0.97 ? h[q] - water : clamp(y, 6, Math.max(h[q] - water, 6)) : Math.min(y, -6)); } else if (!land[q]) h[q] = Math.min(h[q], water - 60);
}
// The measured square goes on for some kilometres, so that no army ever walks off the ground: hills are mirrored at the edge and sink to an even level, sea stays sea.
// The new margin is as wide as the marches in the battle file need.
function widen(from, n, spacing, water, world) {
  const core = (n - 1) / 2 * spacing; let far = 0;
  for (const u of B.units) for (const q of u.track) { const [x, z] = world(q[1], q[2]); far = Math.max(far, Math.abs(x) + Math.max(q[4] / 2, q[5]), Math.abs(z) + Math.max(q[4] / 2, q[5])); }
  const M = Math.ceil(clamp(far - core + 700, 1500, 4500) / spacing), N = n + 2 * M, h = new Int16Array(N * N), at = (i, j) => from[j * n + i], edge = []; for (let i = 0; i < n; i++) edge.push(at(i, 0), at(i, n - 1), at(0, i), at(n - 1, i));
  const land = edge.filter(v => v > water).sort((a, b) => a - b), sea = land.length < edge.length / 2, level = sea ? water - 20 : land.length < edge.length * 0.97 ? Math.min(land[land.length >> 1], water + 90) : land[land.length >> 1], back = i => i < 0 ? Math.min(n - 1, -i) : i >= n ? Math.max(0, 2 * (n - 1) - i) : i;
  // along each edge: the clusters of narrow sea arms and spits, as [middle, half width, is it sea or land that takes over behind them]
  const runs = [i => at(i, 0) <= water, i => at(i, n - 1) <= water, j => at(0, j) <= water, j => at(n - 1, j) <= water].map(ask => {
    const out = Array(n).fill(null), parts = []; for (let i = 1, start = 0; i <= n; i++) if (i === n || ask(i) !== ask(start)) { parts.push([start, i, start > 0 && i < n && (i - start) * spacing < 900]); start = i; }
    for (let q = 0; q < parts.length; q++) if (parts[q][2]) { let e = q; while (parts[e + 1]?.[2]) e++; const from = parts[q][0], to = parts[e][1], a = parts[q - 1], b = parts[e + 1], wins = a[1] - a[0] > b[1] - b[0] ? a : b; if ((to - from) * spacing < 2000) out.fill([(from + to - 1) / 2, (to - from) / 2, ask(wins[0])], from, to); q = e; }
    return out;
  });
  const arm = (a, b, u, v) => { if (a !== u && b !== v) return null; const run = a === u ? runs[b < 0 ? 0 : 1][a] : runs[a < 0 ? 2 : 3][b]; if (!run) return null; const past = a === u ? Math.abs(b - v) : Math.abs(a - u), off = ((a === u ? a : b) - run[0]) / run[1]; return (past / Math.min(M * 0.8, run[1] * 1.8)) ** 2 + off * off > 1 ? run[2] : null; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = i - M, b = j - M, u = clamp(a, 0, n - 1), v = clamp(b, 0, n - 1), out = Math.hypot(a - u, b - v) / M, side = at(u, v);
    if (!out) { h[j * N + i] = side; continue; }
    const cut = arm(a, b, u, v); // a narrow arm of the sea, or a narrow spit, comes to a round end instead of running on for ever
    if (cut ?? side <= water) { h[j * N + i] = Math.min(side, water - 20); continue; }
    let y = at(back(a), back(b)); if (y <= water) y = Math.max(side, water + 30); const k = clamp(out * 1.05, 0, 1); h[j * N + i] = lerp(y, level, k * k * (3 - 2 * k));
  }
  if (land.length < edge.length) { // hills beyond the edge come down to the sea instead of ending in a cliff
    const far = new Float32Array(N * N).fill(1e6), step = (q, o, d) => { if (far[o] + d < far[q]) far[q] = far[o] + d; };
    for (let q = 0; q < N * N; q++) if (h[q] <= water) far[q] = 0;
    for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) { const q = j * N + i; step(q, q - 1, 1); step(q, q - N, 1); step(q, q - N - 1, 1.41); step(q, q - N + 1, 1.41); }
    for (let j = N - 2; j > 0; j--) for (let i = N - 2; i > 0; i--) { const q = j * N + i; step(q, q + 1, 1); step(q, q + N, 1); step(q, q + N + 1, 1.41); step(q, q + N - 1, 1.41); }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = j * N + i, out = Math.max(M - i, i - M - n + 1, M - j, j - M - n + 1); if (out > 0 && h[q] > water) { const low = Math.min(h[q], water + 12 + far[q] * 14); h[q] = lerp(h[q], low, clamp(out / 14, 0, 1)); } }
  }
  // a river that reaches the edge flows on
  if (B.river && !B.river.long) for (const [last, before, put] of [[B.river.line.at(-1), B.river.line.at(-3) || B.river.line[0], q => B.river.line.push(q)], [B.river.line[0], B.river.line[2] || B.river.line.at(-1), q => B.river.line.unshift(q)]]) {
    const [x, z] = world(...last); if (Math.max(Math.abs(x), Math.abs(z)) < core - 500) continue; const d = Math.hypot(last[0] - before[0], last[1] - before[1]) || 1;
    for (let k = 1, a = last; k <= 5; k++) put(a = [a[0] + (last[0] - before[0]) / d * M * spacing * 0.32, a[1] + (last[1] - before[1]) / d * M * spacing * 0.32]);
  }
  // what the outermost edge is, side by side and corner by corner: runs of [from, to, sea]
  const wet = (i, j) => h[clamp(j, 0, N - 1) * N + clamp(i, 0, N - 1)] <= water, R = (N - 1) / 2 * spacing, rim = [];
  for (const [side, ask] of [['n', i => wet(i, 0)], ['s', i => wet(i, N - 1)], ['w', i => wet(0, i)], ['e', i => wet(N - 1, i)]]) for (let i = 1, start = 0; i <= N; i++) if (i === N || ask(i) !== ask(start)) { rim.push([side, start ? start * spacing - R : -R, i === N ? R : i * spacing - R, ask(start)]); start = i; }
  for (const [x, z] of [[0, 0], [N - 1, 0], [0, N - 1], [N - 1, N - 1]]) rim.push(['corner', x ? 1 : -1, z ? 1 : -1, wet(x, z)]);
  return { h, n: N, core, level, rim };
}
const groundY = (x, z) => Math.max(T.water, T.at(x, z)) * EXAG;
const field = (r, f) => { const [x, z] = T.world(r, f); return new THREE.Vector3(x, groundY(x, z), z); };

function buildLand() {
  const n = T.n, geo = new THREE.PlaneGeometry(2 * T.half, 2 * T.half, n - 1, n - 1).rotateX(-Math.PI / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), plots = new Float32Array(p.count), c = new THREE.Color();
  const L = B.land, straw = new THREE.Color(L.soil), olive = new THREE.Color(L.scrub), lime = new THREE.Color(L.rock), damp = new THREE.Color(L.damp);
  const RW = B.river ? B.river.width : 0, river = !B.river ? [] : new THREE.CatmullRomCurve3(B.river.line.map(q => { const [x, z] = T.world(...q); return new THREE.Vector3(x, 0, z); })).getPoints(150).map(v => [v.x, v.z]);
  T.river = river; const bogs = (L.marsh || []).map(m => m.map(q => T.world(...q))), inBog = (x, z) => bogs.some(m => { let on = false; for (let i = 0, j = m.length - 1; i < m.length; j = i++) if ((m[i][1] > z) !== (m[j][1] > z) && x < (m[j][0] - m[i][0]) * (z - m[i][1]) / (m[j][1] - m[i][1]) + m[i][0]) on = !on; return on; }), mud = new THREE.Color('#4f5a3e');
  // the same line as it is drawn, flowing on to the horizon where it leaves the square
  const onward = (end, before) => { const d = Math.hypot(end[0] - before[0], end[1] - before[1]) || 1, ux = (end[0] - before[0]) / d, uz = (end[1] - before[1]) / d; return Math.max(Math.abs(end[0]), Math.abs(end[1])) < T.half * 0.9 ? [] : [...Array(12)].map((_, k) => { const s = 500 * (k + 1) ** 1.8, sway = Math.min(s * 0.12, 900) * Math.sin(k * 0.9 + end[0]); return [end[0] + ux * s - uz * sway, end[1] + uz * s + ux * sway]; }); };
  T.flow = river.length ? [...onward(river[0], river[4]).reverse(), ...river, ...onward(river.at(-1), river.at(-5))] : [];
  let rough = 0; for (let i = 0; i < 200; i++) { const v = (i % 50 / 25 - 1) * T.core, e = T.core - 200, [x, z] = [[v, e], [v, -e], [e, v], [-e, v]][(i / 50) | 0]; rough += Math.hypot(T.at(x + 100, z) - T.at(x - 100, z), T.at(x, z + 100) - T.at(x, z - 100)) / 200 / 200; } // mean slope along the edge
  const toRiver = (x, z) => { let d = 1e9; for (let q = 1; q < river.length; q++) if (Math.abs(x - river[q][0]) < 700 && Math.abs(z - river[q][1]) < 700) d = Math.min(d, segDist(x, z, river[q - 1], river[q])); return d; };
  for (let k = 0; k < p.count; k++) {
    const i = k % n, j = (k / n) | 0, x = p.getX(k), z = p.getZ(k), y = T.raw(i, j);
    p.setY(k, y <= T.water ? Math.max(T.water - 10, y) * EXAG - 0.5 : y * EXAG + (y < T.water + 3 ? 0 : (hash(k * 1.31) - 0.5) * 0.8));
    let slope = Math.hypot(T.raw(Math.min(n - 1, i + 1), j) - T.raw(Math.max(0, i - 1), j), T.raw(i, Math.min(n - 1, j + 1)) - T.raw(i, Math.max(0, j - 1))) / (2 * T.spacing);
    const past = (Math.max(Math.abs(x), Math.abs(z)) - T.core) / (T.half - T.core || 1); if (past > 0) slope = lerp(slope, rough, clamp(past, 0, 1)); // the plain beyond keeps the look of the land at the edge
    c.copy(straw).lerp(olive, clamp((y - (L.cover?.hills ?? 26) + 4) / 60, 0, 0.55)).lerp(lime, clamp(slope * 8 - 0.3, 0, 0.75));
    const d = toRiver(x, z), bed = RW && clamp((RW * 0.85 - d) / (RW * 0.45), 0, 1);
    if (bed && y >= T.water) p.setY(k, y * EXAG - 10 * bed * bed * (3 - 2 * bed)); // cut the river bed into the plain
    c.lerp(damp, clamp(1 - d / 330, 0, 0.75)).lerp(lime, clamp(1.6 - d / (RW * 0.75 || 1), 0, 0.7));
    const bog = bogs.length && inBog(x, z); if (bog) c.lerp(mud, 0.35 + 0.35 * hash(k * 0.77));
    // the alpha-like fourth value says how much farmland pattern to draw: none on slopes, by the river or in the hills
    plots[k] = clamp(1 - slope * 14, 0, 1) * clamp((d - 90) / 160, 0, 1) * clamp(1.5 - y / 45, 0.12, 1) * (L.fields ?? 1) * (bog ? 0 : 1);
    col.set([c.r, c.g, c.b], k * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('plots', new THREE.BufferAttribute(plots, 1)); geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, fades(farmland())); land.receiveShadow = true; scene.add(land);

  for (const r of [...L.roads || [], ...(L.streams || []).flatMap(s => [{ ...s, width: (s.width || 40) * 1.7, bank: true }, { ...s, width: s.width || 40, stream: true }])]) {       // a trodden road or a small stream between its banks, laid over the ground
    const brook = r.bank || r.stream, way = brook ? new THREE.CatmullRomCurve3(r.line.map(q => { const [x, z] = T.world(...q); return new THREE.Vector3(x, 0, z); })).getPoints(r.line.length * 10).map(q => [q.x, q.z]) : (r.line || r).map(q => T.world(...q)), pos = [], idx = []; let n = 0;
    for (let k = 1; k < way.length; k++) { const [a, b] = [way[k - 1], way[k]], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, steps = Math.ceil(len / 18), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len; for (let i = k > 1 ? 1 : 0; i <= steps; i++) { const x = lerp(a[0], b[0], i / steps), z = lerp(a[1], b[1], i / steps), wet = T.at(x, z) < T.water + 0.3; for (const e of [-1, 0, 1]) { const w = (r.width || 14) / 2 * (0.85 + 0.3 * hash(n + e)), X = x - uz * e * w, Z = z + ux * e * w; pos.push(X, wet ? -1e3 : groundY(X, Z) + (r.stream ? 1.9 : 1.1), Z); } if (n) for (const q of [0, 1]) { const o = n * 3 + q; if (pos[o * 3 + 1] > -999 && pos[(o - 3) * 3 + 1] > -999) idx.push(o - 3, o, o - 2, o - 2, o, o + 1); } n++; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, r.stream ? new THREE.MeshPhongMaterial({ color: L.waterColor || '#5f8f99', specular: '#2f3836', shininess: 70, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }) : new THREE.MeshLambertMaterial({ color: r.bank ? damp.clone().lerp(mud, 0.45) : new THREE.Color(L.soil).lerp(new THREE.Color('#b89c6c'), 0.45), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  }

  // beyond the measured ground: plain land and open sea, fading into haze
  const water = fades(ripples(new THREE.MeshPhongMaterial({ color: L.waterColor || '#5f8f99', specular: '#2f3836', shininess: 70 })));
  const wide = straw.clone().lerp(olive, clamp((T.level - (L.cover?.hills ?? 26) + 4) / 60, 0, 0.55)).lerp(lime, clamp(rough * 8 - 0.3, 0, 0.75)), far = 60000, R = T.half, plain = land.material, outside = (x0, z0, x1, z1, sea) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), m = new THREE.Mesh(g, sea ? water : plain); m.position.y = sea ? T.water * EXAG - 0.5 : T.level * EXAG;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array(4).fill([wide.r, wide.g, wide.b]).flat()), 3)); g.setAttribute('plots', new THREE.BufferAttribute(new Float32Array(4), 1)); scene.add(m);
  };
  for (const [side, a, b, sea] of T.rim) if (side === 'corner') outside(a < 0 ? -far : R, b < 0 ? -far : R, a < 0 ? -R : far, b < 0 ? -R : far, sea); else if (side === 'n') outside(a, -far, b, -R, sea); else if (side === 's') outside(a, R, b, far, sea); else if (side === 'w') outside(-far, a, -R, b, sea); else outside(R, a, far, b, sea);
  if (L.water != null) { const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2 * T.half, 2 * T.half).rotateX(-Math.PI / 2), water); sheet.position.y = T.water * EXAG - 0.5; scene.add(sheet); }
  if (Array.isArray(L.sea)) {           // water past the measured square, as a polygon of [east, north] metres
    const g = new THREE.ShapeGeometry(new THREE.Shape(L.sea.map(([e, n]) => new THREE.Vector2(e, n)))).rotateX(-Math.PI / 2), m = new THREE.Mesh(g, fades(new THREE.MeshBasicMaterial({ color: L.waterColor, side: THREE.DoubleSide }))); m.position.y = Math.max(T.water, T.level) * EXAG + 1; scene.add(m);
  } else if (L.sea) {                          // carry the sea on past the edge of the measured ground, beyond the line where the coast leaves it on the north and east sides
    let west = n - 1, south = 0; while (west > 0 && T.raw(west - 1, 0) < T.water) west--; while (south < n - 1 && T.raw(n - 1, south + 1) < T.water) south++;
    const A = [(west - (n - 1) / 2) * T.spacing, -T.half], C = [T.half, (south - (n - 1) / 2) * T.spacing], ux = C[0] - A[0], uz = C[1] - A[1], ul = Math.hypot(ux, uz), P = (a, o) => [A[0] + ux / ul * a + uz / ul * o, A[1] + uz / ul * a - ux / ul * o];
    const open = new THREE.BufferGeometry(), pts = [A, P(-far, 0), P(-far, far), P(far, far), P(far, 0), C, [T.half, -T.half]];
    open.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, z]) => [x, Math.max(T.water, T.level) * EXAG + 1, z]), 3)); open.setIndex([6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5]);
    scene.add(new THREE.Mesh(open, fades(new THREE.MeshBasicMaterial({ color: L.waterColor, side: THREE.DoubleSide }))));
  }

  // river ribbon, laid over the ground
  if (B.river) {
  const curve = new THREE.CatmullRomCurve3(T.flow.map(([x, z]) => new THREE.Vector3(x, 0, z))), N = 6 * T.flow.length, rp = [], ri = [];
  for (let k = 0; k <= N; k++) {
    const a = curve.getPoint(k / N), t = curve.getTangent(k / N), w = RW * 0.72, past = Math.max(Math.abs(a.x), Math.abs(a.z)) - T.half, level = groundY(a.x, a.z) + (past < 0 ? -2.5 : 4 + past / 1500);
    const out = past > 0 && T.at(a.x, a.z) <= T.water;
    for (const s of [-1, 1]) { rp.push(a.x - t.z * w * s, level, a.z + t.x * w * s); }
    if (k && !out) { const q = k * 2; ri.push(q - 2, q - 1, q, q, q - 1, q + 1); }
  }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals();
  scene.add(new THREE.Mesh(rg, water));

  }
  // lakes that lie on the ground at any height, drawn as a sheet inside their outline
  const lakes = (L.lakes || []).map(l => T.world ? new THREE.CatmullRomCurve3(l.line.map(q => { const [x, z] = T.world(...q); return new THREE.Vector3(x, 0, z); }), true).getPoints(l.line.length * 8).map(q => [q.x, q.z]) : []);
  T.inLake = (x, z, only = -1) => lakes.some((m, n) => { if (only >= 0 && n !== only) return false; let on = false; for (let i = 0, j = m.length - 1; i < m.length; j = i++) if ((m[i][1] > z) !== (m[j][1] > z) && x < (m[j][0] - m[i][0]) * (z - m[i][1]) / (m[j][1] - m[i][1]) + m[i][0]) on = !on; return on; });
  lakes.forEach((m, n) => {
    const ice = L.lakes[n].ice, xs = m.map(q => q[0]), zs = m.map(q => q[1]), inside = []; for (let k = 0; k < 600; k++) { const x = lerp(Math.min(...xs), Math.max(...xs), hash(k + 0.3)), z = lerp(Math.min(...zs), Math.max(...zs), hash(k * 1.7 + 0.9)); if (T.inLake(x, z)) inside.push(groundY(x, z)); }
    inside.sort((a, b) => a - b); const y = (inside[inside.length >> 1] ?? 0) + 1, g = new THREE.ShapeGeometry(new THREE.Shape(m.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2); let look = water;
    if (ice) { // grey-blue ice with blown snow and a few cracks
      const c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d'); q.fillStyle = '#8fb1c2'; q.fillRect(0, 0, 512, 512);
      const wrap = (x, z, r, draw) => { for (const a of [-512, 0, 512]) for (const b of [-512, 0, 512]) if (x + a > -r && x + a < 512 + r && z + b > -r && z + b < 512 + r) draw(x + a, z + b); };
      for (let k = 0; k < 95; k++) { const r = 14 + 44 * hash(k + 0.2); wrap(hash(k * 2.3) * 512, hash(k * 3.7) * 512, r, (x, z) => { const s = q.createRadialGradient(x, z, 0, x, z, r); s.addColorStop(0, 'rgba(238,243,246,.62)'); s.addColorStop(1, 'rgba(238,243,246,0)'); q.fillStyle = s; q.fillRect(x - r, z - r, 2 * r, 2 * r); }); }
      q.strokeStyle = 'rgba(62,98,118,.6)'; q.lineWidth = 1.1; for (let k = 0; k < 16; k++) { let a = hash(k * 5.1) * 6.283; const way = [[hash(k * 7.3) * 512, hash(k * 9.1) * 512]]; for (let i = 0; i < 6; i++) { a += (hash(k * 11 + i) - 0.5) * 0.9; way.push([way[i][0] + Math.cos(a) * 24, way[i][1] + Math.sin(a) * 24]); } wrap(way[0][0], way[0][1], 150, (x, z) => { q.beginPath(); way.forEach(([u, w], i) => q[i ? 'lineTo' : 'moveTo'](u - way[0][0] + x, w - way[0][1] + z)); q.stroke(); }); }
      const map = new THREE.CanvasTexture(c); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1 / 520, 1 / 520); map.anisotropy = 8; look = new THREE.MeshPhongMaterial({ map, specular: '#3a4448', shininess: 60 });
    }
    const sheet = new THREE.Mesh(g, look); sheet.position.y = y; (T.lakeY ||= [])[n] = y; sheet.receiveShadow = true; sheet.frustumCulled = false; scene.add(sheet);
  });
  // trees, bushes and stones are decoration: riverside, slopes and hills, never on the fighting ground
  const lump = (parts) => { const pos = [], col = [], c = new THREE.Color(); parts.forEach(([kind, sx, sy, sz, x, y, z, color], n) => {
    const raw = (kind !== 'trunk' ? new THREE.IcosahedronGeometry(0.5, PHONE ? 0 : 1) : new THREE.CylinderGeometry(0.3, 0.5, 1, 6)), g = raw.index ? raw.toNonIndexed() : raw, q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const a = q.getX(i), b = q.getY(i), e = q.getZ(i), w = kind === 'trunk' ? 1 : 0.8 + 0.4 * hash(Math.round(a * 97) + Math.round(b * 89) * 3 + Math.round(e * 83) * 7 + n); pos.push(a * w * sx + x, b * w * sy + y, e * w * sz + z); c.set(color).multiplyScalar(kind === 'trunk' ? 1 : 0.62 + 0.55 * (b + 0.5)); col.push(c.r, c.g, c.b); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; };
  const kinds = {
    olive: lump([['trunk', 0.12, 0.45, 0.12, 0, 0.2, 0, '#5d4b38'], ['leaf', 0.75, 0.5, 0.7, -0.12, 0.62, 0, '#7f8a62'], ['leaf', 0.6, 0.45, 0.6, 0.24, 0.55, 0.12, '#737f58'], ['leaf', 0.5, 0.4, 0.5, 0.02, 0.8, -0.16, '#8a946c']]),
    oak: lump([['trunk', 0.13, 0.45, 0.13, 0, 0.2, 0, '#54402c'], ['leaf', 0.85, 0.65, 0.85, 0, 0.72, 0, '#55683a'], ['leaf', 0.6, 0.5, 0.6, 0.3, 0.58, 0.1, '#4c5f34'], ['leaf', 0.6, 0.5, 0.6, -0.25, 0.6, -0.15, '#5f7341']]),
    poplar: lump([['trunk', 0.1, 0.4, 0.1, 0, 0.18, 0, '#66523b'], ['leaf', 0.42, 1.25, 0.42, 0, 0.95, 0, '#5f7440'], ['leaf', 0.36, 0.7, 0.36, 0.08, 0.6, 0.05, '#556a38']]),
    bush: lump([['leaf', 0.8, 0.45, 0.7, 0, 0.15, 0, '#7b7d4c'], ['leaf', 0.5, 0.38, 0.55, 0.32, 0.12, 0.15, '#6d7344']]),
    stone: lump([['stone', 0.9, 0.5, 0.7, 0, 0.1, 0, L.rock], ['stone', 0.4, 0.3, 0.45, 0.5, 0.05, 0.2, L.rock]])
  }, C = { olive: 1, oak: 0, poplar: 1, bush: 1, stone: 1, groves: 90, hills: 26, open: 1500, ...L.cover }, spots = { olive: [], oak: [], poplar: [], bush: [], stone: [] };
  for (let k = 0; k < 15000 * Math.min(2, (T.half / T.core) ** 2); k++) {
    const x = (hash(k * 3 + 1) - 0.5) * 2 * T.half * 0.98, z = (hash(k * 3 + 2) - 0.5) * 2 * T.half * 0.98, y = T.at(x, z), d = toRiver(x, z), a = hash(k + 0.7), steep = Math.hypot(T.at(x + 30, z) - T.at(x - 30, z), T.at(x, z + 30) - T.at(x, z - 30)) / 60;
    if (y < T.water + 1.5 || d < RW * 0.85) continue; const calmGround = Math.hypot(x, z) < C.open && y < C.hills;
    if (d < 130) { if (a < 0.4) spots.poplar.push([x, z, 24 + 16 * hash(k)]); else spots.bush.push([x, z, 9 + 8 * hash(k)]); }
    else if (steep > 0.09) spots[a < 0.45 ? 'stone' : 'bush'].push([x, z, 7 + 9 * hash(k)]);
    else if (!calmGround && y > C.hills && a < 0.55) spots[hash(k + 0.3) < C.oak ? 'oak' : 'olive'].push([x, z, 18 + 9 * hash(k)]);
    else if (!calmGround && a < 0.12) spots[a < 0.06 ? 'olive' : 'bush'].push([x, z, 10 + 9 * hash(k)]);
  }
  for (let k = 0; k < 700 && B.river; k++) { const q = 1 + Math.floor(hash(k * 1.9) * (river.length - 2)), side = hash(k + 5) < 0.5 ? -1 : 1, a = river[q], b = river[q + 1], u = hash(k + 9), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, off = side * (RW * 0.85 + 60 * hash(k + 3) ** 2); // thicker growth along the banks
    const x = lerp(a[0], b[0], u) - (b[1] - a[1]) / l * off, z = lerp(a[1], b[1], u) + (b[0] - a[0]) / l * off; if (Math.abs(x) < T.half * 0.98 && Math.abs(z) < T.half * 0.98 && T.at(x, z) > T.water + 1 && toRiver(x, z) > RW * 0.8) spots[hash(k + 11) < 0.35 ? 'poplar' : 'bush'].push([x, z, (hash(k + 11) < 0.35 ? 22 : 8) + 10 * hash(k)]); }
  for (let k = 0, made = 0; k < 900 && made < C.groves; k++) { // planted groves in rows, away from the fighting
    const x = (hash(k * 5 + 0.2) - 0.5) * 1.8 * T.half, z = (hash(k * 5 + 0.4) - 0.5) * 1.8 * T.half, y = T.at(x, z); if (Math.hypot(x, z) < C.open + 300 || y < T.water + 3 || toRiver(x, z) < 300 || Math.abs(T.at(x + 120, z) - T.at(x - 120, z)) + Math.abs(T.at(x, z + 120) - T.at(x, z - 120)) > 16) continue; made++;
    const a = 0.6 + hash(k) * 0.25, cs = Math.cos(a), sn = Math.sin(a), nx = 4 + (hash(k + 1) * 4 | 0), nz = 3 + (hash(k + 2) * 4 | 0);
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const u = i * 36 + hash(i + j * 9 + k) * 7, v = j * 34 + hash(i * 4 + j + k) * 7; spots.olive.push([x + u * cs - v * sn, z + u * sn + v * cs, 17 + 7 * hash(i * 3 + j * 11 + k)]); }
  }
  if (lakes.length) for (const k of Object.keys(spots)) spots[k] = spots[k].filter(([x, z]) => !T.inLake(x, z));
  const trodden = new Set(), tread = (x, z) => Math.round(x / 40) * 4096 + Math.round(z / 40);
  if (C.clear !== false) {              // no trees where units stand, march or fight
    const st = [];
    for (const u of B.units) { const track = smoothTrack(u.track); let from = null;
      for (let k = 1; k < track.length; k++) { const len = Math.hypot(track[k][1] - track[k - 1][1], track[k][2] - track[k - 1][2]), n = Math.max(1, Math.ceil(len / 60)); if (from && !len && track[k][4] === track[k - 1][4]) continue; from = true;
        for (let i = 0; i <= n; i++) { stateAt(track, lerp(track[k - 1][0], track[k][0], i / n), st); const c = Math.cos(st[3] * RAD), q = Math.sin(st[3] * RAD);
          for (let w = -st[4] / 2 - 25; w <= st[4] / 2 + 25; w += 35) for (let d = 25; d >= -st[5] - 25; d -= 35) { const [x, z] = T.world(st[1] + w * c + d * q, st[2] - w * q + d * c); trodden.add(tread(x, z)); } } } }
    for (const n in spots) spots[n] = spots[n].filter(([x, z], i) => !trodden.has(tread(x, z)) || (n === 'bush' || n === 'stone') && hash(i * 4.7) < 0.2);
  }
  for (const n in spots) if (C[n] < 1 && n !== 'oak') spots[n] = spots[n].filter((_, i) => hash(i * 2.1) < C[n]);
  for (const line of L.woods || []) {   // woods: dense oaks inside an outline of [r, f] points, thinner where units pass through
    const P = line.map(q => T.world(...q)), xs = P.map(p => p[0]), zs = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), gap = Math.max(26, Math.sqrt((x1 - x0) * (z1 - z0) / 2500));
    const inside = (x, z) => { let on = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((zs[i] > z) !== (zs[j] > z) && x < (xs[j] - xs[i]) * (z - zs[i]) / (zs[j] - zs[i]) + xs[i]) on = !on; return on; };
    for (let x = x0, i = 0; x < x1; x += gap) for (let z = z0; z < z1; z += gap, i++) { const a = x + hash(i * 1.3) * gap, b = z + hash(i * 1.9 + 4) * gap; if (Math.abs(a) > T.half * 0.98 || Math.abs(b) > T.half * 0.98 || !inside(a, b) || T.at(a, b) < T.water + 1 || (trodden.has(tread(a, b)) && hash(i * 3.3) > 0.35)) continue; spots[hash(i * 2.7) < 0.85 ? 'oak' : 'bush'].push([a, b, 22 + 14 * hash(i * 0.9)]); }
  }
  if (L.crops) sowCrops(L.crops);
  T.trees = spots;                      // the plan shows the same trees
  const mm = new THREE.Matrix4(), qq = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), leaf = leafy = new THREE.MeshLambertMaterial({ vertexColors: true });
  for (const [name, every] of Object.entries(spots)) for (const close of [true, false]) { // only trees close to the fighting cast shadows
    const list = every.filter(([x, z], i) => Math.hypot(x, z) < 1900 === close && !(PHONE && i % 5 > 2)); if (!list.length) continue;
    const mesh = new THREE.InstancedMesh(kinds[name], leaf, list.length);
    list.forEach(([x, z, h], i) => { mesh.setMatrixAt(i, mm.compose(new THREE.Vector3(x, groundY(x, z) - 0.5, z), qq.setFromAxisAngle(Y, hash(i) * 6.28), new THREE.Vector3(h, h * (0.85 + 0.3 * hash(i + 4)), h))); mesh.setColorAt(i, new THREE.Color().setScalar(0.85 + 0.35 * hash(i + 2))); });
    mesh.castShadow = close; mesh.receiveShadow = close; scene.add(mesh);
    for (const area of L.cleared || []) { const [cx, cz] = T.world(area.r, area.f), hit = list.flatMap(([x, z, h], i) => Math.hypot(x - cx, z - cz) < area.radius ? [[i, new THREE.Matrix4().fromArray(mesh.instanceMatrix.array, i * 16), new THREE.Matrix4().compose(new THREE.Vector3(x, groundY(x, z) - 0.5, z), new THREE.Quaternion(), new THREE.Vector3(h * 0.12, h * 0.09, h * 0.12))]] : []); if (hit.length) felled.push({ mesh, hit, at: mins(area.from), down: false }); }
  }
  // dry grass, only drawn round the place you are looking at
  const blades = [], bc = [], c1 = new THREE.Color(L.grass), c2 = c1.clone().multiplyScalar(1.35);
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + hash(i), w = 0.09, h = 0.6 + 0.5 * hash(i + 3), ox = (hash(i + 20) - 0.5) * 0.7, oz = (hash(i + 30) - 0.5) * 0.7, lx = (hash(i + 40) - 0.5) * 0.7, lz = (hash(i + 50) - 0.5) * 0.7; blades.push(ox - Math.cos(a) * w, 0, oz - Math.sin(a) * w, ox + Math.cos(a) * w, 0, oz + Math.sin(a) * w, ox + lx, h, oz + lz); bc.push(c1.r, c1.g, c1.b, c1.r, c1.g, c1.b, c2.r, c2.g, c2.b); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(blades.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  tufts = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), PHONE ? 1 : 9000); tufts.frustumCulled = false; tufts.receiveShadow = true; tufts.visible = false; tufts.toRiver = toRiver; scene.add(tufts);
}
// "cleared": trees inside a circle are cut down at a clock time
const felled = [];
function fellTrees(t) { for (const f of felled) { const down = t >= f.at; if (down === f.down) continue; f.down = down; for (const [i, up, stump] of f.hit) f.mesh.setMatrixAt(i, down ? stump : up); f.mesh.instanceMatrix.needsUpdate = true; } }
// "wrecked": from this clock time the tents of a camp lie torn on the ground and its fires are out
function wreckCamps(t) { for (const p of B.places) if (p.wrecked && p.pitched) { const on = t >= mins(p.wrecked); if (on === !!p.lies) continue; p.lies = on; const o = new THREE.Object3D(); for (const { e, i, x, z, a, size, fire } of p.pitched) { const h = hash(x * 1.3 + z); o.position.set(x, groundY(x, z), z); o.rotation.set(on && !fire ? (h - 0.5) * 0.5 : 0, a + (on ? h - 0.5 : 0), on && !fire ? (hash(z) - 0.5) * 0.7 : 0); o.scale.set(size, fire ? (on ? 0.001 : size) : size * (on ? 0.25 + 0.5 * h * h : 1), size); o.updateMatrix(); e.mesh.setMatrixAt(i, o.matrix); e.mesh.instanceMatrix.needsUpdate = true; } } }
// tall crops, such as the rye at Waterloo: they stand until a unit walks through them
let crops = null;
function sowCrops(fields) {
  const S = 13, cells = new Map(), key = (x, z) => Math.round(x / S) * 8192 + Math.round(z / S), list = [], st = [];
  fields.forEach((area, k) => { const line = area.map(([r, f]) => T.world(r, f)), xs = line.map(q => q[0]), zs = line.map(q => q[1]), inside = (x, z) => { let on = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) if ((line[i][1] > z) !== (line[j][1] > z) && x < (line[j][0] - line[i][0]) * (z - line[i][1]) / (line[j][1] - line[i][1]) + line[i][0]) on = !on; return on; };
    for (let x = Math.ceil(Math.min(...xs) / S) * S; x < Math.max(...xs); x += S) for (let z = Math.ceil(Math.min(...zs) / S) * S; z < Math.max(...zs); z += S) if (list.length < 24000 && inside(x, z) && T.at(x, z) > T.water + 1) { const c = { x: x + (hash(x + z * 3) - 0.5) * 5, z: z + (hash(x * 3 + z) - 0.5) * 5, at: 1e9, k }; if (!cells.has(key(x, z))) { cells.set(key(x, z), c); list.push(c); } } });
  for (const u of B.units) { if (/ship|plane/.test(u.kind)) continue; const track = smoothTrack(u.track);
    for (let k = 1; k < track.length; k++) { const a = track[k - 1], b = track[k], n = Math.max(1, Math.ceil(Math.hypot(b[1] - a[1], b[2] - a[2]) / 25)); if (k > 1 && n === 1 && a[4] === b[4] && a[5] === b[5] && a[3] === b[3]) continue;
      for (let i = 0; i <= n; i++) { const t = lerp(a[0], b[0], i / n); stateAt(track, t, st); const c = Math.cos(st[3] * RAD), q = Math.sin(st[3] * RAD); for (let w = -st[4] / 2; w <= st[4] / 2; w += 10) for (let d = 5; d >= -st[5] - 5; d -= 10) { const [x, z] = T.world(st[1] + w * c + d * q, st[2] - w * q + d * c), cell = cells.get(key(x, z)); if (cell && t < cell.at) cell.at = t; } } } }
  list.sort((a, b) => a.at - b.at); const blades = [], shade = [], low = new THREE.Color('#8c8748'), top = new THREE.Color('#cfc07c'); // one clump: crossed leaves of stalks with a ragged top
  for (let i = 0; i < 7; i++) { const a = i * 0.9, ox = (hash(i + 5) - 0.5) * 9, oz = (hash(i + 15) - 0.5) * 9, w = 3.4, h = 3.6 + hash(i) * 1.4, c = Math.cos(a) * w, q = Math.sin(a) * w; for (const e of [-1, 0, 1]) { const x = ox + c * e * 0.8, z = oz + q * e * 0.8; blades.push(x - c * 0.45, 0, z - q * 0.45, x + c * 0.45, 0, z + q * 0.45, x + c * 0.12 * e, h * (0.85 + 0.25 * hash(i * 3 + e)), z); shade.push(low.r, low.g, low.b, low.r, low.g, low.b, top.r, top.g, top.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(blades.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  const mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), list.length); mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); crops = { list, mesh, down: -1 }; trample(-1e9);
}
function trample(t) { // lay down what has been walked on by now
  if (!crops) return; const { list, mesh } = crops; let a = 0, b = list.length; while (a < b) { const m = (a + b) >> 1; if (list[m].at <= t) a = m + 1; else b = m; } if (a === crops.down) return;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), E = new THREE.Vector3(), from = crops.down < 0 ? 0 : Math.min(a, crops.down), to = crops.down < 0 ? list.length : Math.max(a, crops.down);
  for (let i = from; i < to; i++) { const c = list[i], flat = i < a; mesh.setMatrixAt(i, M.compose(P.set(c.x, groundY(c.x, c.z) - 0.2, c.z), Q.setFromAxisAngle(Y, hash(c.x + c.z) * 6.28), E.set(1, flat ? 0.16 : 0.9 + 0.3 * hash(c.x * 2 + c.z), 1))); }
  crops.down = a; mesh.instanceMatrix.needsUpdate = true;
}
function growGrass() { const RW = B.river ? B.river.width : 0;
  const t = controls.target, near = camera.position.distanceTo(t) < 900; tufts.visible = near && !PHONE && innerWidth > 600 && !(sky3?.white > 0.4); if (!tufts.visible) return;
  const S = 5, R = 52, ci = Math.round(t.x / S), cj = Math.round(t.z / S); if (tufts.ci !== undefined && Math.hypot(ci - tufts.ci, cj - tufts.cj) < 5) return;
  tufts.ci = ci; tufts.cj = cj; const m = new THREE.Matrix4(); let n = 0;
  for (let i = -R; i <= R; i++) for (let j = -R; j <= R; j++) {
    if (i * i + j * j > R * R || n >= 9000) continue; const a = ci + i, b = cj + j, h = hash(a * 13.7 + b * 71.3); if (h < 0.25) continue;
    const x = (a + hash(a * 3.1 + b * 7.7)) * S, z = (b + hash(a * 9.1 + b * 2.3)) * S; if (T.at(x, z) < T.water + 0.4 || tufts.toRiver(x, z) < RW * 0.8 || T.inLake?.(x, z)) continue; const s = (1.3 + 1.7 * h * h) * (1 - (i * i + j * j) / (R * R) * 0.75);
    tufts.setMatrixAt(n++, m.makeScale(s, s * (0.45 + 0.45 * hash(a + b * 5)), s).setPosition(x, groundY(x, z) - 0.2, z));
  }
  tufts.count = n; tufts.instanceMatrix.needsUpdate = true;
}
const NOISE = `
  float h2(vec2 p){ p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, v = 0.; for (int i = 0; i < 4; i++) { v += a * ns(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return v; }`;
// Outside the measured square the ground is only a flat continuation: it fades into the haze, so that no straight edges run to the horizon. Not in the plan, which switches the fog off.
function fades(m) {
  const before = m.onBeforeCompile; m.onBeforeCompile = (s, r) => {
    before.call(m, s, r); s.uniforms.uEdge = { value: T.half };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOut = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uEdge; varying vec2 vOut;').replace('#include <fog_fragment>', '#include <fog_fragment>\n#ifdef USE_FOG\nif (fogNear < 1e6) gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, .88 * smoothstep(0., 3600., length(max(abs(vOut) - uEdge, 0.))));\n#endif');
  };
  return m;
}
function farmland() {                   // soil, stubble, rock and cloud shadow come from the shader, so the ground stays sharp at any zoom
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = s => {
    s.uniforms.uT = Figures.clock; s.uniforms.uWet = GROUND.wet; s.uniforms.uMud = GROUND.mud; s.uniforms.uWhite = GROUND.white; s.uniforms.uHaze = GROUND.haze;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float plots; varying float vPlots, vUp; varying vec2 vXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlots = plots; vXZ = position.xz; vUp = normal.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT, uWet, uMud, uWhite; uniform vec3 uHaze; varying float vPlots, vUp; varying vec2 vXZ;' + NOISE + `
      float bumps(vec2 p){ return fbm(p / 26.) * 5. + ns(p / 3.1) * .55 + ns(p / 1.1) * .2; }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      float px = fwidth(vXZ.x) + fwidth(vXZ.y);
      float broad = fbm(vXZ / 900.), mid = fbm(vXZ / 95. + 7.), fine = px > 22. ? .47 : mix(fbm(vXZ / 9.), .47, smoothstep(4., 22., px)), grit = mix(ns(vXZ / .9), .5, smoothstep(.4, 2., px));
      // small unfenced plots with ragged edges, some stubble, some fallow, some bare earth
      vec2 w = vXZ + 90. * (vec2(fbm(vXZ / 260.), fbm(vXZ / 240. + 40.)) - .5) + 9. * (vec2(ns(vXZ / 14.), ns(vXZ / 13. + 9.)) - .5);
      vec2 g = mat2(.82, .57, -.57, .82) * w / vec2(270., 170.); g.x += .6 * h2(vec2(floor(g.y), 3.));
      vec2 id = floor(g), e = fract(g); float t = h2(id), t2 = h2(id + 71.);
      vec3 crop = t < .3 ? vec3(1.2, 1.12, .92) : t < .52 ? vec3(.7, .56, .44) : t < .8 ? vec3(.98, .9, .74) : vec3(.66, .74, .47);
      crop = mix(crop, vec3(.96, .91, .76), .12 + .4 * smoothstep(.35, .65, mid));
      float furrow = .5 + .5 * sin((t2 > .5 ? e.x * 270. : e.y * 170.) * 1.5 + mid * 3.); furrow = mix(furrow, .5, smoothstep(.8, 3., px));
      vec2 ed = min(e, 1. - e) * vec2(270., 170.); float verge = (1. - smoothstep(1.5, 7. + px, min(ed.x, ed.y))) * step(.45, t2) * smoothstep(.35, .6, fine);
      vec3 land = mix(crop * (.94 + .1 * furrow), vec3(.62, .66, .42), verge * .7);
      vec3 wild = mix(vec3(1.05, 1., .86), vec3(.66, .72, .48), smoothstep(.42, .62, mid) * .8);
      vec3 rock = vec3(1.12, 1.08, 1.) * (.78 + .5 * fbm(vec2(vXZ.x + vXZ.y, vXZ.y) / vec2(60., 11.)));
      vec3 tint = mix(wild, land, vPlots); tint = mix(tint, rock, smoothstep(.975, .9, vUp) * smoothstep(.3, .55, mid));
      float cloud = smoothstep(.46, .66, fbm(vXZ / 2600. + uT * vec2(.004, -.006)));
      diffuseColor.rgb *= tint * mix(vec3(.92, .98, .9), vec3(1.05, .98, .9), broad) * (.5 + .95 * broad) * (.6 + .8 * fine) * (.82 + .36 * mid) * (.88 + .24 * grit) * (1. - .3 * cloud * (1. - uWhite));
      if (uWet > 0.) { float lie = fbm(vXZ / 17. + 3.), pool = smoothstep(.63, .67, lie) * smoothstep(.985, .999, vUp); // dark wet soil, trodden mud and standing water in the hollows
        diffuseColor.rgb *= 1. - .34 * uWet; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .115, .065) * (.55 + .9 * fine), uMud * (.5 + .4 * mid)); diffuseColor.rgb = mix(diffuseColor.rgb, uHaze * .55, pool * uWet * .7); }
      if (uWhite > 0.) { float lie = smoothstep(.12, .42, mid + .25 * fine + uWhite * .3 - .25) * smoothstep(.8, .95, vUp); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.8, .86, .93) * (.86 + .2 * fine), lie * min(1., uWhite * 1.05)); }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
      if (px < 40.) { float st = max(.6, px * .7), k = 1. - smoothstep(6., 40., px), b0 = bumps(vXZ); vec3 dn = vec3(b0 - bumps(vXZ + vec2(st, 0.)), 0., b0 - bumps(vXZ + vec2(0., st))) / st; normal = normalize(normal + (viewMatrix * vec4(dn, 0.)).xyz * .55 * k); }`);
  };
  return m;
}
function ripples(m) {
  m.onBeforeCompile = s => {
    s.uniforms.uT = Figures.clock; s.uniforms.uIce = GROUND.ice; s.uniforms.uSwell = { value: B.land.swell || 0 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vXZ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvXZ = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT, uIce, uSwell; varying vec2 vXZ;' + NOISE)
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat roll = sin(dot(vXZ, vec2(.86, .5)) / 34. + uT * .5 + 9. * fbm(vXZ / 420.)) * (1. - smoothstep(4., 22., fwidth(vXZ.x) + fwidth(vXZ.y))) * (.4 + 1.1 * fbm(vXZ / 160. + 5.)); diffuseColor.rgb *= (.8 + .45 * fbm(vXZ / 120. + uT * .02)) * (1. + .2 * uSwell * roll);\nif (uIce > 0.) { float a = fbm(vXZ / 45.), b = abs(fbm(vXZ / 30. + 9.) - .47), crack = (1. - smoothstep(.0, .012, b)) * .5; vec3 frozen = mix(vec3(.5, .64, .72), vec3(.86, .9, .94), smoothstep(.35, .6, a)); diffuseColor.rgb = mix(diffuseColor.rgb, frozen - crack * vec3(.3, .22, .16), uIce); } // ice with cracks and drifted snow')
      .replace('#include <normal_fragment_begin>', `vec3 normal = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); vec3 geometryNormal = normal; float faceDirection = 1.;
      { float q = fwidth(vXZ.x) + fwidth(vXZ.y), k = 1. - smoothstep(4., 60., q); vec2 a = vXZ / 7. + uT * vec2(.5, .3); normal = normalize(normal + (viewMatrix * vec4(ns(a) - ns(a + vec2(.4, 0.)), 0., ns(a) - ns(a + vec2(0., .4)), 0.)).xyz * .5 * k * (1. - uIce)); normal = normalize(normal + (viewMatrix * vec4(vec3(.86, 0., .5) * roll * .3 * uSwell, 0.)).xyz); }`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= mix(.22, 1., 1. - smoothstep(3., 45., fwidth(vXZ.x) + fwidth(vXZ.y)));'); // far away the waves are too small to see: a soft glint instead of a white mirror
  };
  return m;
}
function segDist(x, z, a, b) { const dx = b[0] - a[0], dz = b[1] - a[1], k = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - a[0] - k * dx, z - a[1] - k * dz); }

// ---------- units ----------
const COL = { r: 1, f: 2, h: 3, width: 4, depth: 5, bendFront: 6, bendRear: 7, alive: 8, loose: 9 };
function smoothTrack(keys) {            // monotone curves through the keyframes, so units speed up and slow down instead of jerking
  const t = keys.map(k => [mins(k[0]), ...k.slice(1)]);
  for (let i = 1; i < t.length; i++) t[i][COL.h] = turnTo(t[i - 1][COL.h], t[i][COL.h], 1);
  t.slope = t.map((k, i) => k.map((v, c) => {
    if (!c || !i || i === t.length - 1) return 0;
    const a = (v - t[i - 1][c]) / (k[0] - t[i - 1][0]), b = (t[i + 1][c] - v) / (t[i + 1][0] - k[0]);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  }));
  return t;
}
const spread = (F, k) => { const x = k * (F.length - 1), i = Math.min(F.length - 2, x | 0); return lerp(F[i], F[i + 1], x - i); }; // how much of the losses of a stretch has happened by then (strike.js)
function stateAt(track, t, out = []) {
  let i = 1; while (i < track.length - 1 && track[i][0] < t) i++;
  const a = track[i - 1], b = track[i], ma = track.slope[i - 1], mb = track.slope[i], w = b[0] - a[0], k = clamp((t - a[0]) / w, 0, 1), k2 = k * k, k3 = k2 * k;
  for (let c = 1; c < a.length; c++) out[c] = c === COL.alive ? lerp(a[c], b[c], track.fate?.[i] ? spread(track.fate[i], k) : k) : (2 * k3 - 3 * k2 + 1) * a[c] + (k3 - 2 * k2 + k) * w * ma[c] + (3 * k2 - 2 * k3) * b[c] + (k3 - k2) * w * mb[c];
  out[10] = track.lanes ? clamp((track.lanes.until + 3 - t) / 3, 0, 1) : 0; // 1 while the unit still stands in blocks with lanes between
  return out;
}
// Men walk round houses and tents. Each one pushes whoever would stand inside it out to its edge, and those close by a little farther, so nobody jumps.
const solids = new Map(), CELL = 40; let solidCount = 0;
function addSolids(list) {
  for (const [x, z, w, d, turn] of list) { const o = { x, z, a: w / 2 + 5, b: d / 2 + 5, c: Math.cos(turn), s: Math.sin(turn) }, r = Math.hypot(o.a, o.b) * 1.5; solidCount++;
    for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const key = i * 8192 + j; (solids.get(key) || solids.set(key, []).get(key)).push(o); } }
}
// Troops on land keep out of the water: whoever would stand in the sea or in a river steps towards the middle of his unit until his feet are dry.
// In a river only units that stand still do so, because marching units have to cross. hold: 0 to 1, how much of that step is taken
let bed = null, bedN = 0; const BED = 12;
function buildBed() {
  if (!B.river) return; bedN = Math.ceil(2 * T.half / BED); bed = new Uint8Array(bedN * bedN); const w = B.river.width * 0.78, stamp = (x, z, r, v) => { for (let i = Math.floor((x - r + T.half) / BED); i <= (x + r + T.half) / BED; i++) for (let j = Math.floor((z - r + T.half) / BED); j <= (z + r + T.half) / BED; j++) if (i >= 0 && j >= 0 && i < bedN && j < bedN && Math.hypot((i + 0.5) * BED - T.half - x, (j + 0.5) * BED - T.half - z) <= r) bed[j * bedN + i] = v; };
  for (let q = 1; q < T.river.length; q++) { const [ax, az] = T.river[q - 1], [bx, bz] = T.river[q], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 10) || 1; for (let k = 0; k <= n; k++) stamp(lerp(ax, bx, k / n), lerp(az, bz, k / n), w, 1); }
  for (const p of B.places) if (p.deck) { const [x, z, len, , a] = p.deck; for (let k = -len / 2; k <= len / 2; k += 8) stamp(x + Math.cos(a) * k, z - Math.sin(a) * k, 22, 0); }
}
const inSea = (x, z) => T.at(x, z) <= T.water + 0.45, inRiver = (x, z) => { if (!bed) return false; const i = Math.floor((x + T.half) / BED), j = Math.floor((z + T.half) / BED); return i >= 0 && j >= 0 && i < bedN && j < bedN && bed[j * bedN + i] === 1; };
function dryFeet(p, u) {
  const { mid, hold } = u.shore, wet = (x, z) => u.shore.sea && inSea(x, z) || u.shore.river && inRiver(x, z); if (!hold || !wet(p[0], p[1])) return p;
  let a = 0, b = 1; for (let k = 0; k < 7; k++) { const m = (a + b) / 2; if (wet(lerp(p[0], mid[0], m), lerp(p[1], mid[1], m))) a = m; else b = m; }
  b = Math.min(1, b * 1.04 + 0.01) * hold; p[0] = lerp(p[0], mid[0], b); p[1] = lerp(p[1], mid[1], b); return p;
}
function shoreOf(u, t, pace) {           // once per unit and moment: where its middle is, and what it has to keep out of
  if (u.up || u.how.machine === 'sink') return { hold: 0 }; const s = stateAt(u.track, t, shoreA), e = stateAt(u.track, t + pace * 0.5, shoreB), y = -s[5] / 2, a = s[3] * RAD, mid = T.world(s[1] + y * Math.sin(a), s[2] + y * Math.cos(a));
  if (sky3?.ice > 0.5) return { hold: 0 }; const still = 1 - clamp((Math.hypot(e[1] - s[1], e[2] - s[2]) * 2 - 4) / 25, 0, 1), sea = !inSea(...mid), river = still > 0 && !inRiver(...mid);
  u.lands ??= u.track.some(q => inSea(...T.world(q[1], q[2]))); return { mid, sea, river, hold: u.lands || river && !(T.water > -1e3) ? still : 1 };
}
const shoreA = [], shoreB = [];
// Ships keep off the land: every spot of land knows the nearest open water, and a ship whose place in the fleet lies there moves over to it
let shoals = null;
function nearestWater(x, z) {
  if (!shoals) {
    const n = 180, S = 2 * T.half / n, at = i => -T.half + (i + 0.5) * S, wet = new Uint8Array(n * n), from = new Int32Array(n * n).fill(-1); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) wet[j * n + i] = T.at(at(i), at(j)) <= T.water ? 1 : 0;
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i; if (wet[q] && wet[q - 1] && wet[q + 1] && wet[q - n] && wet[q + n]) from[q] = q; }
    const far = (q, s) => s < 0 ? 1e9 : Math.hypot(q % n - s % n, (q / n | 0) - (s / n | 0)); for (let round = 0; round < 2; round++) for (const way of [1, -1]) for (let k = 0; k < n * n; k++) { const q = way > 0 ? k : n * n - 1 - k, i = q % n, j = q / n | 0; for (const [a, b] of [[-way, 0], [0, -way], [-way, -way], [way, -way]]) if (i + a >= 0 && i + a < n && j + b >= 0 && j + b < n) { const s = from[(j + b) * n + i + a]; if (far(q, s) < far(q, from[q])) from[q] = s; } }
    shoals = { n, S, at, from };
  }
  const { n, S, at, from } = shoals, i = clamp(Math.floor((x + T.half) / S), 0, n - 1), j = clamp(Math.floor((z + T.half) / S), 0, n - 1), s = from[j * n + i]; return s < 0 || s === j * n + i ? null : [at(s % n), at(s / n | 0)];
}
function clearOf(p, odd) {              // p: [x, z], changed in place. odd: a number between 0 and 1 of this man's own
  for (let round = 0; round < 3; round++) {
    const near = solids.get(Math.floor(p[0] / CELL) * 8192 + Math.floor(p[1] / CELL)); if (!near) return p; let moved = false;
    for (const o of near) {
      const dx = p[0] - o.x, dz = p[1] - o.z; let u = (dx * o.c - dz * o.s) / o.a, v = (dx * o.s + dz * o.c) / o.b, m = Math.max(Math.abs(u), Math.abs(v)); const reach = round ? 1 : 1.45; if (m >= reach) continue;
      if (m < 0.02) { u = Math.cos(odd * 6.28) * 0.02; v = Math.sin(odd * 6.28) * 0.02; m = 0.02; }
      const k = (1 + m * (reach - 1) / reach + 0.01) / m; u *= k * o.a; v *= k * o.b; p[0] = o.x + u * o.c + v * o.s; p[1] = o.z - u * o.s + v * o.c; moved = true;
    }
    if (!moved) return p;
  }
  return p;
}
// Where figure i of unit u stands at the moment of pose p, in the battle frame. c: its company (see march.js), or nothing for a dead man's place
const seatA = [0, 0];
function spotOf(u, i, p, c, out) {
  const o = i * 6, q = u.seat, s = p.s, play = s[9] * 26 + 1.2; let across = q[o];
  if (s[10]) { const L = u.track.lanes, a = (across + 1) / 2 * L.count, b = Math.min(L.count - 1, Math.floor(a)); across = lerp(across, (b + 0.5 + (a - b - 0.5) * (1 - L.share)) / L.count * 2 - 1, s[10]); }
  march.seat(p, across, Math.max(0, q[o + 1] - (c && u.step[i] ? u.step[i] / (u.ranks - 1) : 0)), null, null, seatA); let r = q[o + 2] * play, f = q[o + 3] * play;
  if (!c) { out[0] = seatA[0] + r; out[1] = seatA[1] + f; return out; }
  r += seatA[0] - c.r0; f += seatA[1] - c.f0; const [sn, cs] = c.spin, w = q[o + 4];
  out[0] = lerp(c.r, c.r2, w) + r * cs + f * sn + c.pr; out[1] = lerp(c.f, c.f2, w) - r * sn + f * cs + c.pf; return out;
}
// A blow can only fall on a man who has an enemy in reach. If the one whose turn it is has none, somebody of his unit who does takes his place
const inReach = (u, i, d) => { if (d < u.size[i] * (u.how.horse ? 2.6 : 2)) u.touch.push(i); };
function tradePlaces(u, i) {
  if (!u.touch?.length || u.touch.includes(i)) return false; for (let q = 0; q < 6; q++) { const j = u.touch[(Math.random() * u.touch.length) | 0]; if (u.down[j] > 0 || u.died[j] <= u.died[i] || u.cause[j] && u.cause[j] !== 'blow') continue; for (const a of [u.died, u.cause, u.killer]) [a[i], a[j]] = [a[j], a[i]]; return true; } return false;
}
// Hand to hand: whoever fights goes up to the enemy nearest to him, and those behind him follow part of the way
const REACHES = 80; let closeAt = 0;
function closeUp(dt) {
  if (!dt) for (const u of units) u.lean.fill(0); closeAt -= dt; if (dt && closeAt > 0) return; closeAt = 0.2; for (const u of units) u.touch = []; const grid = new Map(), hot = units.filter(u => u.melee && !u.skirmish && !u.gone && u.d.kind !== 'cattle' && u.fights.length), sides = new Set(hot.map(u => u.d.side)); if (sides.size < 1) return;
  const key = (x, z) => Math.floor(x / 40) * 8191 + Math.floor(z / 40); let some = false; for (const u of hot) { u.near = false; for (let i = 0; i < u.n && !u.near; i += 7) if (u.move[i * 4 + 2] > 0.4) u.near = some = true; } if (!some) { for (const u of hot) u.goal.fill(0); return; }
  units.forEach((u, q) => { if (u.gone || u.up || u.how.machine || u.skirmish) return; for (let i = 0; i < u.n; i++) { if (u.down[i]) continue; const k = key(u.pos[i * 3], u.pos[i * 3 + 2]); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(q, i); } });
  for (const u of hot) for (let i = 0; i < u.n; i++) {
    const g = u.goal, a = i * 2, ahead = i - u.files; if (u.down[i]) continue; let far = REACHES, foe = null, who = 0; const x = u.pos[i * 3], z = u.pos[i * 3 + 2];
    if (u.near && u.move[i * 4 + 2] > 0.4) for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) { const l = grid.get(key(x + p * 40, z + q * 40)); if (l) for (let k = 0; k < l.length; k += 2) { const e = units[l[k]]; if (e.d.side === u.d.side) continue; const j = l[k + 1], d = Math.hypot(e.pos[j * 3] - x, e.pos[j * 3 + 2] - z); if (d < far) { far = d; foe = e; who = j; } } }
    if (foe) { inReach(u, i, far); inReach(foe, who, far); const touch = (u.size[i] + foe.size[who]) * (u.how.horse || foe.how.horse ? 0.62 : 0.42), k = (far - touch) / Math.max(far, 1) * (foe.melee ? 0.5 : 0.9); g[a] = u.lean[a] + (foe.pos[who * 3] - x) * k; g[a + 1] = u.lean[a + 1] + (foe.pos[who * 3 + 2] - z) * k; const l = Math.hypot(g[a], g[a + 1]); if (l > 55) { g[a] *= 55 / l; g[a + 1] *= 55 / l; } }
    else if (ahead >= 0 && u.near) { g[a] = g[ahead * 2] * 0.7; g[a + 1] = g[ahead * 2 + 1] * 0.7; } else g[a] = g[a + 1] = 0;
  }
}
// Walls (walls.js): each man of a unit that comes near one keeps track of where he is, because he cannot always go straight to his place
let walls = null; const guardPose = {};
function guard(u) {
  u.walk = Array.from({ length: u.n }, () => ({ x: 0, z: 0, lift: 0, slow: 1 })); u.pace = u.how.horse ? 95 : u.how.machine ? 40 : 62;
  const t0 = Math.max(u.track[0][0], u.from), p = march.pose(u, t0, guardPose); u.shore = shoreOf(u, t0, 1); if (!u.how.machine && !u.how.horse) u.walk.forEach((st, i) => { const [x, z] = standAt(u, i, p); for (const W of walls.walls) if (W.high >= B.figure.height && !/palisade|wagons/.test(W.p.style || '') && walls.nearest(W, x, z).d < 8) st.top = W; });
}
// after a jump on the timeline: the last seconds are gone through quickly, so that whoever is still on his way through the wall is there
function settleWalls(s) {
  walls.free(); const near = units.filter(u => u.walk); for (let k = 12; k >= 1; k--) { const sec = s - k, t = clockAt(Math.max(0, sec)); for (const u of near) { if (t < u.from || t >= u.until) { u.walk.fresh = true; continue; } const p = march.pose(u, t, guardPose); u.shore = shoreOf(u, t, 1); for (let i = 0; i < u.n; i++) { if (u.died[i] <= t) continue; const [x, z] = standAt(u, i, p), st = u.walk[i]; if (k === 12 || u.walk.fresh) { st.x = x; st.z = z; st.busy = st.on = st.near = false; st.o = null; } else walls.step(st, x, z, t, sec, 1, u.pace, u.seat[i * 6 + 4], u.seat[i * 6 + 5]); } u.walk.fresh = false; } }
}
// The companies of every unit at playback second s, kept from walking through each other
let march = null; const herd = [];
function moveCompanies(s, dt) {
  herd.length = 0; const ease = dt ? 1 - Math.exp(-dt * 3) : 1; losses.meet(s, clockAt(s), dt, clockAt(s + 2.4)); closeUp(dt);
  for (const u of units) {
    const C = u.companies, t = clockAt(s); if (t < u.from || t >= u.until) { C.fresh = true; continue; }
    march.parts(u, C.spots, s, C.one, { keep: true }); march.parts(u, C.spots, s, C.two, { late: u.up ? 0 : 0.4 }); const alive = stateAt(u.track, t, C.state)[COL.alive];
    C.one.forEach((c, k) => { const d = C.two[k]; c.r += u.drawn[0]; c.f += u.drawn[1]; d.r += u.drawn[0]; d.f += u.drawn[1]; const S = c.pose.s, turn = c.turn * (u.up ? 1 : 0.75) * RAD; march.seat(c.pose, c.a, c.b, null, null, seatA); c.r0 = seatA[0]; c.f0 = seatA[1]; c.spin = [Math.sin(turn), Math.cos(turn)]; c.r2 = d.r; c.f2 = d.f; if (C.fresh || !dt) c.fresh = true;
      if (u.up || u.d.marker || alive < 0.06) { c.pr = c.pf = 0; return; }
      herd.push({ u, c, r: c.r, f: c.f, vr: c.vr, vf: c.vf, heavy: !!u.d.duel, half: u.melee ? S[5] / C.cy / 2 : 0, rad: Math.sqrt(S[4] / C.cx * S[5] / C.cy) * 0.46 * Math.sqrt(clamp(alive, 0.2, 1)) }); });
    C.fresh = false;
  }
  march.apart(herd); for (const h of herd) { const c = h.c, e = c.fresh ? 1 : h.u.how.machine === 'sink' ? ease * 0.25 : ease; c.pr = lerp(c.pr || 0, h.pr, e); c.pf = lerp(c.pf || 0, h.pf, e); c.fresh = false; }
}
// how each kind of unit behaves: horse = strides like one; ratio = length over width of its space; machines never fall over like men
const KINDS = { foot: {}, light: {}, horse: { horse: true, ratio: 1.7 }, elephant: { horse: true, ratio: 6 }, cattle: { horse: true, ratio: 1.7, few: 250, loose: 3 }, chariot: { horse: true, ratio: 2, few: 40 }, gun: { machine: 'wreck', ratio: 1.5, few: 24 }, tank: { machine: 'wreck', ratio: 2, few: 40, dust: true }, ship: { machine: 'sink', ratio: 2.5, few: 36 }, plane: { machine: 'crash', ratio: 1, few: 24, up: 260 } };
function buildUnit(d) {
  if (d.marker) d.faceless = true; if (d.duel || d.marker) d.size ??= 3; // "faceless": religious figures. "marker" is the old name
  // single fighters are drawn three times as large as the men round them
  const how = KINDS[d.kind] || KINDS.foot;
  const track = smoothTrack(d.track); if (d.lanes) track.lanes = { ...d.lanes, until: mins(d.lanes.until) }; const each = d.each || (how.few ? Math.max(1, Math.ceil(d.men / how.few)) : B.figure.men), n = Math.max(1, Math.round(d.men / each)), form = stateAt(track, mins(B.phases[1].end));
  const files = Math.max(1, Math.round(Math.sqrt(n * form[4] / form[5] * (how.ratio || 1)))), ranks = Math.ceil(n / files);
  const seat = new Float32Array(n * 6), died = new Float32Array(n).fill(1e9), seed = d.id.length * 97 + d.men + d.track[0][1];
  const parts = d.look.reduce((a, l) => a + l[1], 0), look = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const file = i % files, rank = (i / files) | 0, inRank = Math.min(files, n - rank * files);
    seat.set([inRank > 1 ? ((file + 0.5) / inRank) * 2 - 1 : 0, ranks > 1 ? rank / (ranks - 1) : 0, (hash(i + seed) - 0.5) * 2 * (how.loose || 1), (hash(i * 1.7 + seed + 9) - 0.5) * 2 * (how.loose || 1), hash(i * 2.3 + seed), hash(i * 3.1 + seed + 5)], i * 6);
    // "companies" puts whole blocks of files in one dress, otherwise men are mixed
    let pick = (d.companies ? hash(((file / d.companies) | 0) * 3.7 + seed) : hash(i * 5.3 + seed)) * parts, l = 0; while (pick >= d.look[l][1]) pick -= d.look[l++][1]; look[i] = l;
  }
  // From far away fewer, larger figures stand for the unit. This is the order in which they give way: every fourth man of every fourth rank stays longest.
  const stay = new Float32Array(n); for (let i = 0; i < n; i++) { const a = i % files, b = (i / files) | 0, h = hash(i * 9.7 + seed); stay[i] = a % 4 === 1 % files && b % 4 === 0 ? h / 16 : a % 2 === 1 % files && b % 2 === 0 ? 1 / 16 + h * 3 / 16 : 1 / 4 + h * 3 / 4; }
  const order = [...stay.keys()].sort((a, b) => stay[a] - stay[b]); order.forEach((i, q) => { stay[i] = (q + 0.5) / n; });
  const meshes = d.look.map(([name], l) => Figures.make(Figures.dressed(name), look.reduce((a, v) => a + (v === l), 0), { faceless: d.faceless, accent: d.kind === 'ship' && !d.tied ? B.sides[d.side]?.color : '' }));
  const hauled = d.kind === 'ship' && d.hauled ? meshes.push(Figures.make('hauled-ship', n)) - 1 : 0; // the same ships without sail and oars, for the way over land
  // the way over the sea: tanks stand on landing craft, and "craft" names the boat that carries other troops, one for many figures
  const boat = d.craft || (d.kind === 'tank' ? 'landing-craft' : ''), few = d.craft ? clamp(Math.round(Math.min(n / 14, form[4] * form[5] / 2500)), 2, 16) : n;
  const afloat = boat && B.land.water !== undefined && (d.craft || d.track.some(q => inSea(...T.world(q[1], q[2])))) ? meshes.push(Figures.make(boat, n)) - 1 : 0;
  meshes.flat().forEach(m => scene.add(m));
  const u = { d, hauled, afloat, fords: /^(foot|light|horse|cattle|elephant)$/.test(d.kind || 'foot'), ferry: afloat && d.craft ? few / n : 0, wades: /^(foot|light|horse)$/.test(d.kind || 'foot') && B.land.water !== undefined, from: d.from ? mins(d.from) : -1e9, until: d.until ? mins(d.until) : 1e9, gone: false, how, up: how.up ? (d.altitude ?? how.up) : 0, smoke: d.look.map(l => Figures.smoke[l[0]] || 0), arms: d.look.map(l => Figures.shoots(l[0])), throws: d.look.map(l => /arrow|javelin|sling/.test(Figures.shoots(l[0]))), files, ranks, step: new Float32Array(n), lean: new Float32Array(n * 2), goal: new Float32Array(n * 2), drawn: [0, 0], fall: new Uint8Array(n), hill: new Float32Array(n * 2), each, track, n, seat, stay, died, look, meshes, fights: (d.fight || []).map(([a, b, who]) => [mins(a), mins(b), who]),
    down: new Float32Array(n), pos: new Float32Array(n * 3), yaw: new Float32Array(n).fill(NaN), move: new Float32Array(n * 4), size: new Float32Array(n), fell: 0, mid: new THREE.Vector3() };
  for (let i = 0; i < n; i++) { u.move[i * 4] = seat[i * 6 + 4] * 6.28; u.move[i * 4 + 3] = seat[i * 6 + 4]; u.size[i] = B.figure.height * (d.size || 1) * (how.machine === 'sink' && n > 1 ? 0.93 + 0.14 * hash(i * 7.7 + seed) : how.machine ? 1 : 0.94 + 0.13 * hash(i * 7.7 + seed)); }
  u.oars = d.look.some(l => /trireme|galley|galleass|liburnian|quinquereme|panokseon|turtle|bune|ram-ship|canoe|boat|brigantine/.test(l[0])); // ships that can row backwards
  u.bombs = !!how.up && (!!d.sortie?.bombs || d.look.some(l => Figures.shoots(l[0]) === 'bomb'));
  // companies: roughly square groups of files and ranks, or the blocks the battle file asks for
  const cy = how.up ? Math.min(ranks, 3) : clamp(Math.round(ranks / 5), 1, 4), cx = how.up ? clamp(Math.round(files / 3), 1, 5) : d.lanes ? Math.min(d.lanes.count, 16) : clamp(Math.round(form[4] / form[5] * cy), 1, Math.max(1, Math.min(14, Math.round(files / 3)))), of = u.companyOf = new Uint8Array(n), spots = [];
  for (let k = 0; k < cx * cy; k++) spots.push([(k % cx + 0.5) / cx * 2 - 1, ((k / cx | 0) + 0.5) / cy]);
  for (let i = 0; i < n; i++) of[i] = Math.min(cy - 1, seat[i * 6 + 1] * cy | 0) * cx + Math.min(cx - 1, (seat[i * 6] + 1) / 2 * cx | 0);
  u.companies = { cx, cy, spots, one: [], two: [], state: [], fresh: true };
  units.push(u); return u;
}
const spot = [0, 0], fallPose = {}, standAt = (u, i, p0, c) => { const p = dryFeet(T.world(...spotOf(u, i, p0, c, spot)), u); if (decks?.any && u.fords) decks.funnel(p, clockAt(sec), sec); return u.how.machine === 'sink' ? keepAfloat(p, u, i) : solidCount && !u.up ? clearOf(p, u.seat[i * 6 + 4]) : p; };
let drift = 1; // how much of the way to open water a ship makes up in this step
function keepAfloat(p, u, i) {
  if (B.land.water === undefined || u.d.hauled) return p; const w = T.at(p[0], p[1]) > T.water - 0.3 ? nearestWater(p[0], p[1]) : null, k = (u.keel ||= new Float32Array(u.n * 2)); if (!w && !k[i * 2] && !k[i * 2 + 1]) return p;
  for (const q of [0, 1]) { const goal = w ? w[q] - p[q] : 0; k[i * 2 + q] += (goal - k[i * 2 + q]) * drift; if (!w && Math.abs(k[i * 2 + q]) < 0.5) k[i * 2 + q] = 0; p[q] += k[i * 2 + q]; } return p;
}
// A ship has a rudder: it goes where its bow points, swings round slowly and gathers and loses way. Close to its place it only drifts, and it can back water.
const steers = u => u.how.machine === 'sink' && !u.d.hauled && !u.d.tied && B.land.water !== undefined;
function steer(u, i, x, z, face, c, dt) { // follows its place in the fleet like a weight on a soft spring that never overshoots, and turns its bow to where it really goes
  const p = i * 3, o = i * 3, h = (u.helm ||= new Float32Array(u.n * 3)), b = B.frame.bearing * RAD, cx = c.vf * Math.sin(b) + c.vr * Math.cos(b), cz = -(c.vf * Math.cos(b) - c.vr * Math.sin(b)), pace = Math.hypot(cx, cz); // h: speed east, speed south, turning
  if (!dt || !(u.yaw[i] === u.yaw[i])) { h[o] = cx; h[o + 1] = cz; h[o + 2] = 0; u.yaw[i] = pace > 14 ? Math.atan2(cx, -cz) / RAD : face; return [x, z]; }
  const W = 1.5, ex = x - u.pos[p], ez = z - u.pos[p + 2]; let vx = h[o] + (W * W * ex - 2 * W * (h[o] - cx)) * dt, vz = h[o + 1] + (W * W * ez - 2 * W * (h[o + 1] - cz)) * dt, v = Math.hypot(vx, vz);
  const way = Math.atan2(vx, -vz) / RAD, back = Math.abs(turnTo(0, way - face, 1)) > 100, astern = back && u.oars && v < 24, off = turnTo(0, (astern || v < 8 ? face : way) - u.yaw[i], 1), slow = u.oars ? 8 : 4;
  const free = astern ? 24 : Math.max(slow, (pace * 1.6 + 60) * Math.max(0, Math.cos(clamp(Math.abs(off) - 15, 0, 90) * RAD))); if (v > free) { const k = Math.max(free / v, 1 - 4 * dt); vx *= k; vz *= k; v *= k; } // first the bow comes round, then the ship gathers way
  h[o] = vx; h[o + 1] = vz; h[o + 2] += (clamp(off * 1.8, -55, 55) - h[o + 2]) * (1 - Math.exp(-dt * 5)); u.yaw[i] += h[o + 2] * dt; let nx = u.pos[p] + vx * dt, nz = u.pos[p + 2] + vz * dt;
  if (T.at(nx, nz) > T.water - 0.3) { const w = nearestWater(nx, nz), k = 1 - Math.exp(-dt * 3); if (w) { const wx = w[0] - nx, wz = w[1] - nz, d = Math.hypot(wx, wz) || 1, q = Math.min(d * k, 55 * dt) / d; nx += wx * q; nz += wz * q; } }
  return [nx, nz];
}
// Places every figure at playback second s. dt is the time since the last call, or 0 after a jump on the timeline.
let strikes = null, losses = null; // strike.js
// how a man falls: see "ways of falling" in figures.js. It follows from what hit him, and from whether he was running
const gaps = new Uint16Array(4096), TAKES = [1.3, 0.9, 1, 1.7, 1.1, 1, 2.6, 0.9, 1.4], RIDERS = [1.1, 1.1, 1.3, 1.4], WAYS = { blow: [0, 0, 1, 2, 2, 3, 4, 6], arrow: [0, 1, 1, 2, 3, 3, 4, 6], blast: [5, 5, 5, 1, 2, 4], none: [8] };
function wayToFall(u, i, speed) {
  const q = u.seat[i * 6 + 5], cause = u.cause[i]; if (u.how.horse) { const w = Math.min(7, q * 8 | 0); return Figures.mounted(u.d.look[u.look[i]][0]) ? [0, 1, 0, 1, 2, 2, 0, 1][w] : w & 1; }
  if (speed > 0.75 && cause !== 'none') return q < 0.7 ? 7 : 4; const list = /shell|bomb|stone/.test(cause) ? WAYS.blast : WAYS[/bullet|shot|sling|javelin/.test(cause) ? 'arrow' : cause] || (cause === 'burn' ? WAYS.arrow : WAYS.blow); return list[Math.min(list.length - 1, q * list.length | 0)];
}
const overIce = (x, z) => { const y = groundY(x, z); if (T.lakeY) for (let n = 0; n < T.lakeY.length; n++) if (B.land.lakes[n].ice && T.inLake(x, z, n)) return Math.max(y, T.lakeY[n]); return y; }; // men stand on the ice, not in it
function poseUnits(s, dt) {
  const t = clockAt(s), pace = (clockAt(s + 0.05) - clockAt(s - 0.05)) / (Math.min(total, s + 0.05) - Math.max(0, s - 0.05) || 1); // battle minutes per second
  const ease = dt ? 1 - Math.exp(-dt * 7) : 1; drift = dt ? 1 - Math.exp(-dt * 1.5) : 1;
  if (!dt && walls.any) settleWalls(s); moveCompanies(s, dt);
  for (const u of units) {
    if (t < u.from || t >= u.until) { u.gone = true; u.shown = false; u.yaw.fill(NaN); if (u.walk) u.walk.fresh = true; continue; }
    u.shore = shoreOf(u, t, pace);
    const horse = u.how.horse, { pos, yaw, move, seat } = u; let sx = 0, sz = 0, live = 0, fell = 0;
    let front = 0, edges = 0, rear = 0, all = 0; for (const [a, b, who] of u.fights) { const w = clamp(Math.min(t - a, b - t) / 2 + 0.5, 0, 1); if (who === 'front') front = Math.max(front, w); if (who === 'edges') edges = Math.max(edges, w); if (who === 'rear') rear = Math.max(rear, w); if (who === 'all') all = Math.max(all, w); }
    gaps.fill(0, 0, u.files); const closes = !u.how.machine && !u.up && u.ranks > 1 && !u.d.duel;
    for (let i = 0; i < u.n; i++) {
      const o = i * 6, p = i * 3, m = i * 4; let dead = u.died[i] <= t; if (dead && dt && u.cause[i] === 'blow' && !(u.down[i] > 0) && tradePlaces(u, i)) dead = false;
      if (dead) {
        if (dt > 0 && u.down[i] === 1) { fell++; gaps[i % u.files]++; continue; } // he lies where he fell
        fell++; gaps[i % u.files]++; const fresh = !(u.down[i] > 0) || !dt, k0 = (t - u.died[i]) / pace; if (fresh) { u.fall[i] = wayToFall(u, i, dt ? move[m + 1] : 0); if (!u.how.machine) { move[m + 1] = dt ? Math.max(0, move[m + 2]) : 0; } } const k = clamp(k0 / (u.how.machine ? 0.75 : (u.how.horse ? RIDERS : TAKES)[u.fall[i]] * (0.85 + 0.3 * seat[o + 4])), 0, 1); if (u.down[i] === 1 && k === 1) continue;
        if (fresh) { const at = march.pose(u, u.lost ? Math.min(u.died[i], u.lost[i]) : u.died[i], fallPose), st = at.s, w = standAt(u, i, at); if (dt) { w[0] = pos[p]; w[2 - 1] = pos[p + 2]; } else yaw[i] = B.frame.bearing + st[3] + seat[o + 2] * 40; pos[p] = w[0]; pos[p + 2] = w[1]; pos[p + 1] = overIce(w[0], w[1]); u.hill[i * 2] = (groundY(w[0] + 5, w[1]) - groundY(w[0] - 5, w[1])) / 10; u.hill[i * 2 + 1] = (groundY(w[0], w[1] + 5) - groundY(w[0], w[1] - 5)) / 10; }
        u.down[i] = Math.max(k, 0.001); move[m + 2] = u.how.machine ? 0 : -(1 + u.fall[i] + 0.98 * k); if (u.how.machine) move[m + 1] *= 0.8; continue;
      }
      u.down[i] = 0; live++;
      if (u.lost && u.lost[i] <= t && t < u.back[i]) { if (!dt || !(u.still[i] === 1)) { const at = march.pose(u, u.lost[i], fallPose), w = standAt(u, i, at); pos[p] = w[0]; pos[p + 1] = groundY(w[0], w[1]); pos[p + 2] = w[1]; yaw[i] = B.frame.bearing + at.s[3] + seat[o + 2] * 4; move[m + 1] = move[m + 2] = 0; u.still[i] = 1; } sx += pos[p]; sz += pos[p + 2]; continue; } else if (u.still) u.still[i] = 0; // a gun that was taken stays where it is
      const c = u.companies.one[u.companyOf[i]], st = c.pose.s; if (closes) { const want = c.pose.odd ? 0 : Math.min(gaps[i % u.files], (i / u.files) | 0) * clamp(1.6 - st[9] * 2, 0, 1); u.step[i] = dt ? u.step[i] + clamp(want - u.step[i], -dt * 1.2, dt * 1.2) : want; } // whoever stands behind a fallen man steps up
      const back0 = march.front(c.pose, Math.max(0, seat[o + 1] - u.step[i] / Math.max(1, u.ranks - 1))), at0 = standAt(u, i, c.pose, c), face = B.frame.bearing + (u.up ? c.face : st[3]) + seat[o + 2] * (4 + st[9] * 22), helm = steers(u); let [x, z] = helm ? steer(u, i, at0[0], at0[1], face, c, dt) : at0; if (u.melee) { const a = i * 2, gx = u.goal[a] - u.lean[a], gz = u.goal[a + 1] - u.lean[a + 1], l = Math.hypot(gx, gz), q = l > 0.4 ? Math.min(1, 34 * dt / l, dt * 3) : 0; u.lean[a] += gx * q; u.lean[a + 1] += gz * q; x += u.lean[a]; z += u.lean[a + 1]; }
      let lift = 0; if (u.walk) { const st = u.walk[i]; if (u.walk.fresh || st.x !== st.x) { st.x = x; st.z = z; st.busy = false; st.o = null; } walls.step(st, x, z, t, s, dt || 0.04, u.pace, seat[o + 4], seat[o + 5]); x = st.x; z = st.z; lift = st.lift; }
      const a = Math.abs(seat[o]), fight = clamp(Math.max(front * (back0 < 0.12), edges * (a > 0.86), rear * (back0 > 0.86), all, u.throws[u.look[i]] ? Math.max(front, edges, rear) : 0) - (seat[o + 4] > 0.88 && u.n > 1 ? 0.7 : 0), 0, 1);
      // speed over the ground drives the stride, so feet push off instead of sliding
      let dx = 0, dz = 0; if (dt) { dx = (x - pos[p]) / dt; dz = (z - pos[p + 2]) / dt; }
      const v = Math.hypot(dx, dz), unit = horse ? 95 : 48, want = v < 1.5 ? 0 : clamp(Math.sqrt(v / unit) * 1.08, 0.22, 1.45);
      if (dt) move[m + 1] += (want - move[m + 1]) * ease; else move[m + 1] = 0;
      let turn = face, back = 1; if (v > 2) { const way = Math.atan2(dx, -dz) / RAD, off = turnTo(0, way - face, 1); if (fight > 0.3 || v < 9) back = Math.abs(off) > 100 ? -1 : 1; else turn = way; }
      // men side by side in a fight turn to the enemy on their own side
      if (edges && a > 0.86 && v < 14) turn = turnTo(face, face + ((c.pose.odd ? -seat[o] : seat[o]) > 0 ? 90 : -90), edges); if (rear && back0 > 0.86 && v < 14) turn = turnTo(face, face + 180, rear);
      if (!helm) yaw[i] = dt && yaw[i] === yaw[i] ? turnTo(yaw[i], turn, ease) : turn;
      const g = move[m + 1], stride = u.size[i] * (horse ? 2.6 : 1.15) * Math.max(g, 0.25) * (g > 1 ? 1.35 : 1); move[m] = (move[m] + back * Math.min(v / stride, horse ? 3 : 3.3) * dt * 6.283) % 62.83;
      move[m + 2] += (fight - move[m + 2]) * ease; if (move[m + 2] < 0) move[m + 2] = 0;
      if (s >= u.yieldSec) { move[m + 2] = !horse && !u.how.machine && v < 3 ? -(9 + 0.98 * clamp((s - u.yieldSec) / 1.4 - seat[o + 4] * 1.6, 0.001, 1)) : 0; } // "yields": they give up and kneel
      pos[p] = x; pos[p + 1] = (decks.any && u.fords ? decks.height(x, z, t, s) : null) ?? overIce(x, z) + lift; pos[p + 2] = z; sx += x; sz += z;
    } if (u.walk) u.walk.fresh = false;
    if (live) { sx /= live; sz /= live; } else if (u.n === 1) { sx = pos[0]; sz = pos[2]; } u.fell = fell; u.mid.set(sx, groundY(sx, sz) + u.up + B.figure.height * (u.how.machine === 'sink' ? 4 : u.d.duel || u.d.marker ? 1.35 * u.d.size : 2.3), sz);
    u.gone = t < u.from || t >= u.until;  u.shown = !u.gone && (live > u.n * 0.06 || !!(u.d.duel || u.d.marker)) && Math.abs(sx) < T.half && Math.abs(sz) < T.half && !(u.d.labelFrom && t < mins(u.d.labelFrom));
  }
}
// "flag": a colour or a list of colours: some men of the unit carry flags
function fly(u, H) {
  if (!u.flags) { const cols = [u.d.flag].flat(), n = Math.min(12, Math.max(cols.length, Math.round(u.n / 14))), men = Array.from({ length: n }, (_, i) => Math.min(u.n - 1, Math.floor((i + 0.5) / n * u.n))), cloth = new THREE.PlaneGeometry(0.8, 0.55, 4, 1).translate(0.42, 1.95, 0), q = cloth.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, Math.sin(q.getX(i) * 7) * 0.07);
    const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.02, 0.025, 2, 5).translate(0, 1.25, 0), new THREE.MeshLambertMaterial({ color: '#6b4f33' }), n), cloths = new THREE.InstancedMesh(cloth, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), n); men.forEach((_, i) => cloths.setColorAt(i, new THREE.Color(cols[i % cols.length]))); for (const m of [poles, cloths]) { m.frustumCulled = false; scene.add(m); } u.flags = { men, meshes: [poles, cloths] }; }
  const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), E = new THREE.Vector3(), near = camera.position, tall = $('stage').clientHeight / (2 * Math.tan(camera.fov * RAD / 2));
  u.flags.men.forEach((from, i) => { let k = from; for (let q = 0; q < 30 && u.down[k] > 0; q++) k = (k + 1) % u.n; P.set(u.pos[k * 3], u.pos[k * 3 + 1], u.pos[k * 3 + 2]); const size = u.gone || u.down[k] > 0 ? 0 : H * clamp(P.distanceTo(near) * SEEN / tall / H, 1, 4.5); P.x += Math.cos(u.yaw[k] * RAD) * size * 0.2; P.z += Math.sin(u.yaw[k] * RAD) * size * 0.2; M.compose(P, Q.setFromAxisAngle(Y, Math.atan2(-(B.wind?.[1] || 3), B.wind?.[0] || 6) + Math.sin(Figures.clock.value * 1.7 + i) * 0.2), E.setScalar(size)); for (const m of u.flags.meshes) m.setMatrixAt(i, M); }); for (const m of u.flags.meshes) m.instanceMatrix.needsUpdate = true;
}
// the white water behind ships under way
let wakes = null; const trail = [];
function drawWakes() {
  if (!trail.length && !wakes) return; if (!wakes) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const q = c.getContext('2d'), I = q.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const l = y / 127, u = Math.abs(x - 31.5) / 32, edge = 0.16 + 0.8 * l, arm = Math.exp(-(((u - edge) / 0.09) ** 2)), mid = Math.exp(-((u / (0.12 + 0.16 * l)) ** 2)) * 0.8, a = Math.max(arm * 0.8, mid) * (1 - l) ** 1.3 * (0.65 + 0.35 * hash(x * 1.3 + y * 71)), o = (y * 64 + x) * 4; I.data[o] = I.data[o + 1] = I.data[o + 2] = 255; I.data[o + 3] = 255 * Math.min(1, a) * (u > 0.97 ? 0 : 1); } q.putImageData(I, 0, 0);
    wakes = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, opacity: 0.6, depthWrite: false, color: '#e9f3f4' }), Math.max(1, units.reduce((a, u) => a + (u.d.kind === 'ship' ? u.n : 0), 0))); wakes.material.map.flipY = false; wakes.frustumCulled = false; scene.add(wakes);
  }
  const o = new THREE.Object3D(); trail.forEach(([x, z, yaw, wide, long], i) => { o.position.set(x, T.water * EXAG + 0.25, z); o.rotation.set(0, -yaw * RAD, 0); o.scale.set(wide, 1, long); o.updateMatrix(); wakes.setMatrixAt(i, o.matrix); }); wakes.count = trail.length; wakes.instanceMatrix.needsUpdate = true; wakes.visible = trail.length > 0; wakes.material.color.set('#e9f3f4').multiplyScalar(1 - 0.65 * night); trail.length = 0;
}
const SEEN = PHONE ? 19 : 15;                         // how tall, in pixels, a figure should at least look
// a bridge that breaks: the middle of the deck comes down in pieces and drifts off
let holes = []; // in the ice of a lake
const breaks = [], cracks = []; let decks = null; // the bridges and the holes in the ice, crews.js
const secAt = t => { let lo = 0, hi = total; for (let i = 0; i < 26; i++) { const q = (lo + hi) / 2; clockAt(q) < t ? lo = q : hi = q; } return hi; }; // the second of play at a clock time
function buildBreaks() {
  for (const u of units) if (u.d.yields) u.yieldSec = secAt(u.gaveUp = mins(u.d.yields));
  cracks.push(...holes); for (const h of holes) { h.sec = secAt(h.t) + hash(h.at) * 1.6; h.y = Math.max(groundY(h.x, h.z), T.lakeY?.find((_, n) => T.inLake(h.x, h.z, n)) ?? -1e9); h.g = new THREE.Group(); h.g.userData.ground = true; const edge = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 6.283, r = h.r * (0.75 + 0.45 * hash(h.at + i * 2.3)); return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r); }), rim = edge.map(v => v.clone().multiplyScalar(1.14)); [[rim, '#eef5f8', 1], [edge, '#1f3d4c', 1.25]].forEach(([l, color, y]) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(l)).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); m.position.y = y; h.g.add(m); });
    const ice = new THREE.MeshLambertMaterial({ color: '#d5e4ea' }); h.floes = Array.from({ length: 7 }, (_, i) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 5), ice), a = i * 0.9 + h.at, d = h.r * (0.25 + 0.5 * hash(i * 3.7 + h.at)), s = h.r * (0.14 + 0.14 * hash(i * 1.9)); m.scale.set(s, 1.6, s * 0.8); m.position.set(Math.cos(a) * d, 1.4, Math.sin(a) * d); h.g.add(m); return m; }); h.g.position.set(h.x, h.y, h.z); h.g.visible = false; scene.add(h.g); }
  for (const p of B.places) { if (p.kind !== 'bridge' || p.broke === undefined) continue; const [x, z, len, wide, a] = p.deck; let lo = 0, hi = total; for (let i = 0; i < 26; i++) { const q = (lo + hi) / 2; clockAt(q) < p.broke ? lo = q : hi = q; }
    const mat = new THREE.MeshLambertMaterial({ color: p.style === 'wood' || p.pontoon ? '#8a6c48' : '#b9ab90' }), n = 9, top = p.things[0].position.y, list = Array.from({ length: n }, (_, i) => { const l = ((i + 0.5) / n - 0.5) * len * 0.68, m = new THREE.Mesh(new THREE.BoxGeometry(len * 0.68 / n * 0.95, 2.4, p.pontoon ? 9 : 20), mat); m.visible = false; m.castShadow = true; scene.add(m); return { m, x: x + Math.cos(a) * l, z: z - Math.sin(a) * l, wait: Math.abs(i - (n - 1) / 2) * 0.13 + hash(i * 3.3) * 0.15, roll: hash(i * 7.1) - 0.5, tip: hash(i * 5.7) - 0.5 }; });
    decks.list.find(d => d.p === p).sec = hi; breaks.push({ p, sec: hi, list, top, a, x, z, len, wide, water: groundY(x, z), wet: -1 }); }
}
const overBreak = (x, z) => breaks.some(b => { const dx = x - b.x, dz = z - b.z; return sec >= b.sec && Math.abs(dx * Math.cos(b.a) - dz * Math.sin(b.a)) < b.len * 0.36 && Math.abs(dx * Math.sin(b.a) + dz * Math.cos(b.a)) < b.wide / 2 + 14; });
function breakBridges(dt) {
  for (const h of holes) { const s = sec - h.sec; h.g.visible = s >= 0; if (s < 0) continue; const k = Math.min(1, 0.3 + s / 0.8); h.g.scale.set(k, 1, k); h.floes.forEach((m, i) => { const w = Math.exp(-s / 4), a = Math.sin(s * 2.3 + i) * 0.5 * w; m.rotation.set(a + 0.12 * Math.sin(i * 5), i, a * 0.7); }); if (dt && s < 1.4 && Math.random() < dt * 14) puff(h.x + (Math.random() - 0.5) * h.r, h.y + 4, h.z + (Math.random() - 0.5) * h.r, { size: 12 + Math.random() * 12, life: 0.8, rise: 18, smoke: 1 }); }
  for (const b of breaks) { const s = sec - b.sec; b.list.forEach((q, i) => { q.m.visible = s >= 0 && s < 14; if (!q.m.visible) return; const k = Math.max(0, s - q.wait), drop = 60 * k * k, low = b.water - 1 - Math.max(0, k - 2) * 0.5, y = Math.max(b.top - drop, low), in1 = y <= low + 0.01, turn = Math.min(1, k * 1.6); q.m.position.set(q.x + Math.sin(b.a) * (in1 ? k * 5 : 0), y, q.z + Math.cos(b.a) * (in1 ? k * 5 : 0)); q.m.rotation.set(q.roll * 0.9 * turn, b.a + q.tip * 0.7 * turn, q.tip * 0.8 * turn, 'YXZ');
      if (dt && k > 0.1 && k < 1.6 && Math.random() < dt * 6) puff(q.x + (Math.random() - 0.5) * 24, b.water + 4, q.z + (Math.random() - 0.5) * 24, { size: 12 + Math.random() * 14, life: 0.7 + Math.random() * 0.6, rise: 20, smoke: 1 }); }); }
}
let gangs = null; // crews.js: the men who left their guns
function fillMeshes() {                 // write the figures into the detailed or the plain mesh, by distance from the camera
  const near = PHONE ? 240 : innerWidth > 600 ? 520 : 300, tall = $('stage').clientHeight / (2 * Math.tan(camera.fov * RAD / 2)), least = SEEN / tall, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
  const crowd = PHONE ? clamp(Math.sqrt(units.reduce((a, u) => a + (u.gone || u.how.machine ? 0 : u.n), 0) / 3500), 1, 2) : 1; // a phone draws at most about 3,500 men, a little larger
  for (const u of gangs ? units.concat(gangs.gangs) : units) {
    if (u.d.tied) tieShips(u, clockAt(sec));
    const fill = u.meshes.map(() => [0, 0]), H = B.figure.height * (u.d.size || 1), most = u.how.machine ? 2.2 : 4.5, few = Math.min(1, 6 / u.n);
    const grow = q => clamp(q * least / H, 1, most); u.big = grow(u.mid.distanceTo(camera.position));
    for (let i = 0; i < u.n && !u.gone; i++) {
      if (u.off && u.off[i]) continue; const p = i * 3, x = u.pos[p], y = u.pos[p + 1], z = u.pos[p + 2], l = u.bareAt && (u.down[i] || u.still[i]) ? u.bareAt[u.look[i]] : u.hauled && !u.down[i] && T.at(x, z) > T.water + 0.5 ? u.hauled : u.afloat && T.at(x, z) <= T.water + 0.45 ? u.afloat : u.look[i], away = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2), big = u.bound ? Math.min(1.3, grow(away)) : crowd > 1 ? Math.max(grow(away), lerp(1, crowd, clamp((away - 240) / 500, 0, 1))) : grow(away), keep = Math.max(few, 1 / (big * big)), sails = u.ferry && l === u.afloat, come = sails ? (u.stay[i] < u.ferry && !u.down[i] ? 1 : 0) : u.bound ? 1 : big > 1 ? clamp((keep * 1.06 - u.stay[i]) / (keep * 0.06), 0, 1) : 1, show = 0.6 + 0.4 * come; // never drawn tiny
      if (!come) continue;
      const far = away > near ? 1 : 0, mesh = u.meshes[l][far], k = fill[l][far]++; // larger than life when far away, so an army stays visible
      const M = mesh.instanceMatrix.array, o = k * 16, h = u.size[i] * big * show, a = -u.yaw[i] * RAD, sn = Math.sin(a), cs = Math.cos(a), d = u.down[i];
      const wreck = d && !(u.lost && u.lost[i] < u.died[i]) && u.how.machine, fall = wreck ? { wreck: 0.12, sink: 0.45, crash: 0.5 }[wreck] * d : 0, cf = Math.cos(fall), sf = Math.sin(fall);
      M[o] = cs * h; M[o + 1] = 0; M[o + 2] = -sn * h; M[o + 4] = sf * sn * h; M[o + 5] = cf * h; M[o + 6] = sf * cs * h; M[o + 8] = cf * sn * h; M[o + 9] = -sf * h; M[o + 10] = cf * cs * h;
      if (d && !wreck) { const e = Math.min(1, d * 1.5), gx = clamp(u.hill[i * 2], -1, 1) * e, gz = clamp(u.hill[i * 2 + 1], -1, 1) * e; M[o + 1] = (cs * gx - sn * gz) * h; M[o + 9] = (sn * gx + cs * gz) * h; M[o + 4] = -gx * h; M[o + 6] = -gz * h; } // the fallen lie along the slope
      M[o + 3] = M[o + 7] = M[o + 11] = 0; M[o + 12] = x; M[o + 13] = y - (u.fords && !(sky3?.ice > 0.5) && (bed && inRiver(x, z) && !(decks.any && decks.height(x, z, clockAt(sec), sec) !== null) || breaks.length && overBreak(x, z) || holes.length && holes.some(q => sec >= q.sec && Math.hypot(q.x - x, q.z - z) < q.r + (d ? 8 : 0))) ? h * (u.cause?.[i] === 'drown' && d ? d < 0.35 && breaks.length ? (y - breaks[0].p.floor) / h * (1 - (d / 0.35) ** 2) : 1.4 * (d - 0.35) / 0.65 : 0.42 + 0.6 * d) : 0) - (u.wades && !sails && T.at(x, z) <= T.water ? h * 0.3 : 0) + (B.land.swell && u.d.kind === 'ship' ? Math.sin((x * 0.86 + z * 0.5) / 34 + Figures.clock.value * 0.5) * h * 0.22 * B.land.swell : 0) + u.up * (1 - d * d) * (0.8 + 0.4 * u.seat[i * 6 + 4]) + (wreck === 'sink' ? -h * 1.6 * d * d : 0); M[o + 14] = z; M[o + 15] = 1;
      if (u.helm && !d && l !== u.hauled) { const s = Math.hypot(u.helm[i * 3], u.helm[i * 3 + 1]); if (s > 9) trail.push([x, z, u.yaw[i], h * (0.9 + s / 110), h * clamp(2 + s / 14, 2, 9)]); }
      const c = mesh.instanceColor.array, tone = (0.84 + 0.32 * u.seat[i * 6 + 4]) * (wreck ? 1 - 0.6 * d : d ? 1 - 0.2 * d : 1); c[k * 3] = tone; c[k * 3 + 1] = tone * 0.99; c[k * 3 + 2] = tone * 0.97;
      const w = mesh.geometry.attributes.move.array; for (let q = 0; q < 4; q++) w[k * 4 + q] = u.move[i * 4 + q];
    }
    if (u.d.flag) fly(u, H);
    u.meshes.forEach((pair, l) => pair.forEach((m, f) => { m.count = fill[l][f]; m.visible = m.count > 0; if (!m.count) return; for (const [a, z] of [[m.instanceMatrix, 16], [m.instanceColor, 3], [m.geometry.attributes.move, 4]]) { a.updateRange.count = m.count * z; a.needsUpdate = true; } }));
  }
  drawWakes();
}

// ---------- camps, town, labels ----------
function buildPlaces() {
  const { dry } = window.buildTowns({ B, T, scene, groundY, clamp }), dryAt = v => dry(v.x, v.z, 0); // towns.js
  for (const p of B.places) {
    const had = scene.children.length;
    if (p.homes) addSolids(p.homes); if (p.solid) addSolids(p.solid);
    if (p.kind === 'camp') {
      const s = (p.size || 320) / 2, color = B.sides[p.side]?.color || '#7a5a36';
      if (p.open || ['tipi', 'yurt', 'wagon', 'huts'].includes(p.tent)) continue; // tents only, no bank round them (towns.js puts up the tents)
      const bank = new THREE.MeshLambertMaterial({ color });
      for (const [a, b, c, d] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) for (let k = 0; k < 10; k++) {
        const v = field(p.r + lerp(a, c, (k + 0.5) / 10) * s, p.f + lerp(b, d, (k + 0.5) / 10) * s), w = field(p.r + lerp(a, c, (k + 1) / 10) * s, p.f + lerp(b, d, (k + 1) / 10) * s);
        if (!dryAt(v)) continue; const wall = new THREE.Mesh(new THREE.BoxGeometry(5, 9, s / 5 + 1), bank); wall.position.copy(v); wall.position.y += 3; wall.lookAt(w.x, wall.position.y, w.z); scene.add(wall);
      }
    }
    if (p.kind === 'fort' && !p.line) { const s = (p.size || 180) / 2; p.line = [[p.r - s, p.f - s], [p.r + s, p.f - s], [p.r + s, p.f + s], [p.r - s, p.f + s], [p.r - s, p.f - s]]; }
    if ((p.kind === 'wall' || p.kind === 'fort') && p.line || p.kind === 'trench' && p.line) buildLine(p, dryAt); if (p.kind === 'chain' && p.line) buildChain(p); if (p.kind === 'logroad' && p.line) buildLogs(p); if (p.kind === 'stakes' && p.line) buildStakes(p); if (p.kind === 'camels') buildCamels(p); if (p.kind === 'platforms' && p.line) buildPlatforms(p); if (/^(causeway|hurdles|heaps|ladders)$/.test(p.kind) && p.line) buildAlong(p); if (p.kind === 'pits' && p.line) buildPits(p); if (p.kind === 'bushes' && p.line) buildBushes(p); if (p.kind === 'bank' && p.line) buildBank(p);
    if (p.from || p.until) p.things = [...(p.things || []), ...scene.children.slice(had)];
  }
  buildBed(); for (const F of B.land.flood || []) buildFlood(F);
}
// a wall with towers and battlements, or a trench with its bank of earth, along a line of [r, f] points
function buildLine(p, dryAt) {
  const holes = p.kind === 'trench' ? [] : walls.walls.find(W => W.p === p)?.holes.filter(o => !/breach|end/.test(o.kind)) || [], gates = holes.filter(o => o.kind === 'gate'); for (const o of holes) buildCrossing(o, p);
  const trench = p.kind === 'trench', high = p.height || (trench ? 5 : 24), breaches = trench ? [] : (p.breaches || []).map(b => ({ ...b, at: field(b.r, b.f), t0: mins(b.from), t1: b.open || b.until ? mins(b.open || b.until) : mins(b.from) + 2, half: (b.width || 80) / 2 })), step = trench ? 14 : breaches.length || holes.length ? 9 : 20, spots = [], towers = [];
  for (let k = 1; k < p.line.length; k++) {
    const [a, b] = [p.line[k - 1], p.line[k]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / step));
    for (let i = 0; i < n; i++) { const at = q => field(lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n)), v = at(i), w = at(i + 1); if (gates.some(o => Math.abs(walls.nearest(o.W, (v.x + w.x) / 2, (v.z + w.z) / 2).s - o.s) < o.half + 1)) continue; if (T.at(v.x, v.z) <= T.water - 1 || (B.river && !dryAt(v) && T.at(v.x, v.z) > T.water)) continue; spots.push([v, w]); if (i % (step === 9 ? 15 : 7) === 0 && !holes.some(o => Math.abs(walls.nearest(o.W, v.x, v.z).s - o.s) < o.half + 16)) towers.push([v, w]); }
    if (k === p.line.length - 1) towers.push([field(...b), field(...a)]);
  }
  const plainWall = p.style === 'plain', stone = new THREE.MeshLambertMaterial({ color: p.color || (trench ? '#7d6846' : '#c3b08c') }), o = new THREE.Object3D();
  const lay = (list, geo, size, up, side = 0) => { const m = new THREE.InstancedMesh(geo, stone, list.length); m.castShadow = m.receiveShadow = true; list.forEach(([v, w], i) => { const len = Math.hypot(w.x - v.x, w.z - v.z), dx = (w.z - v.z) / (len || 1), dz = -(w.x - v.x) / (len || 1); o.position.set((v.x + w.x) / 2 + dx * side, (v.y + w.y) / 2 + up, (v.z + w.z) / 2 + dz * side); o.rotation.set(0, Math.atan2(w.x - v.x, w.z - v.z), 0); o.scale.set(size[0], size[1], size[2] || len * 1.04); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (breaches.length) { const b = breaches.find(b => Math.hypot(o.position.x - b.at.x, o.position.z - b.at.z) < b.half + 7); if (b) falls3.push({ m, i, b, pos: o.position.clone(), turn: o.rotation.y, size: o.scale.clone(), base: (v.y + w.y) / 2 - 7, off: Math.hypot(o.position.x - b.at.x, o.position.z - b.at.z) / b.half, was: -1 }); } }); m.frustumCulled = false; scene.add(m); };
  if (p.style === 'wagons') return ringWagons(p, gates);
  if (p.style === 'palisade') { // a fence of pointed logs
    const logs = spots.flatMap(([v, w], i) => { const n = Math.max(1, Math.round(Math.hypot(w.x - v.x, w.z - v.z) / 3.4)); return Array.from({ length: n }, (_, q) => [lerp(v.x, w.x, q / n), lerp(v.z, w.z, q / n), i * 31 + q]); }), geo = new THREE.CylinderGeometry(1.5, 1.7, 1, 6).translate(0, 0.5, 0), tip = geo.attributes.position; for (let i = 0; i < tip.count; i++) if (tip.getY(i) > 0.9) tip.setXYZ(i, tip.getX(i) * 0.25, 1.12, tip.getZ(i) * 0.25);
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: p.color || '#7a5a3a' }), logs.length); m.castShadow = true; m.frustumCulled = false; const h = m.userData.high = p.height || B.figure.height * 1.5; m.userData.logs = breaches.map(b => ({ b, was: -1, list: logs.flatMap(([x, z, k], i) => Math.hypot(x - b.at.x, z - b.at.z) < b.half ? [[i, x, z, k]] : []) })); if (breaches.length) fences.push(m); logs.forEach(([x, z, k], i) => { o.position.set(x, groundY(x, z) - 1, z); o.rotation.set((hash(k) - 0.5) * 0.08, hash(k + 3) * 6, (hash(k + 5) - 0.5) * 0.08); o.scale.set(1, h * (0.9 + 0.2 * hash(k + 9)), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); scene.add(m); return;
  }
  for (const b of breaches) buildRubble(b, stone, p.line);
  const box = new THREE.BoxGeometry(1, 1, 1);
  if (trench) { const bank = new THREE.CylinderGeometry(0.5, 0.5, 1, 6).rotateX(Math.PI / 2); lay(spots, bank, [13, high * 1.5], 0, 7); lay(spots, bank, [9, high], 0, -7); const floor = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: p.wet ? '#4f8a99' : '#3d3222' }), spots.length); spots.forEach(([v, w], i) => { o.position.set((v.x + w.x) / 2, (v.y + w.y) / 2, (v.z + w.z) / 2); o.rotation.set(0, Math.atan2(w.x - v.x, w.z - v.z), 0); o.scale.set(8, 1.6, v.distanceTo(w) * 1.04); o.updateMatrix(); floor.setMatrixAt(i, o.matrix); }); scene.add(floor); return; }
  if (plainWall) { lay(spots, box, [6, high + 14], high / 2 - 7); return; } // a low stone wall without towers
  lay(spots, box, [9, high + 14], high / 2 - 7); lay(spots, box, [2.4, 4, 9], high + 2, 3.4); lay(towers, box, [22, high * 1.35 + 14, 22], high * 0.675 - 7); lay(towers, box, [26, 5, 26], high * 1.35 + 1);
}
// an iron chain on wooden floats across a harbour
function buildChain(p) {
  const pts = []; for (let k = 1; k < p.line.length; k++) { const a = T.world(...p.line[k - 1]), b = T.world(...p.line[k]), n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 26)); for (let i = k > 1 ? 1 : 0; i <= n; i++) pts.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n)]); }
  const y = T.water * EXAG, o = new THREE.Object3D(), log = new THREE.InstancedMesh(new THREE.CylinderGeometry(3.4, 3.4, 20, 8).rotateX(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#7a5637' }), pts.length), iron = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 1.6, 1), new THREE.MeshLambertMaterial({ color: '#2f3236' }), pts.length - 1);
  pts.forEach(([x, z], i) => { const q = pts[Math.min(i + 1, pts.length - 1)], r = pts[Math.max(0, i - 1)], turn = Math.atan2(q[0] - r[0], q[1] - r[1]); o.position.set(x, y + 0.8, z); o.rotation.set(0, turn + Math.PI / 2, 0); o.scale.setScalar(1); o.updateMatrix(); log.setMatrixAt(i, o.matrix); if (q !== pts[i]) { o.position.set((x + q[0]) / 2, y + 4, (z + q[1]) / 2); o.rotation.set(0, Math.atan2(q[0] - x, q[1] - z), 0); o.scale.set(1, 1, Math.hypot(q[0] - x, q[1] - z) + 2); o.updateMatrix(); iron.setMatrixAt(i, o.matrix); } });
  log.castShadow = iron.castShadow = true; log.frustumCulled = iron.frustumCulled = false; scene.add(log, iron);
}
// ---- ways through or over a wall: "crossings" in the battle file (walls.js)
function buildCrossing(o, p) {
  const { W } = o, H = B.figure.height, side = o.from || 1, high = W.high, mid = walls.place(W, o.s, 0, [0, 0]), e1 = walls.place(W, o.s - o.half, 0, [0, 0]), e2 = walls.place(W, o.s + o.half, 0, [0, 0]), dx = e2[0] - e1[0], dz = e2[1] - e1[1], len = Math.hypot(dx, dz) || 1, ux = dx / len, uz = dz / len, turn = Math.atan2(-uz, ux), nx = -uz * side, nz = ux * side, had = scene.children.length;
  const wood = new THREE.MeshLambertMaterial({ color: '#7a5836' }), stone = new THREE.MeshLambertMaterial({ color: p.color || (/palisade|wagons/.test(p.style) ? '#7a5a3a' : '#b9a581') }), box = (w, h, d, x, y, z, mat, a = turn) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.y = a; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  if (o.kind === 'gate') { // two posts or towers, a lintel over it when the wall is high enough, two leaves that swing inwards
    if (p.style === 'wagons') return; const post = /palisade|plain/.test(p.style || '') ? 5 : 16, tall = post > 5 ? Math.max(high * 1.35, H * 1.7) : high * 1.15; for (const [x, z, s] of [[...e1, -1], [...e2, 1]]) { box(post, tall + 14, post, x + ux * s * post * 0.4, groundY(x, z) + tall / 2 - 7, z + uz * s * post * 0.4, stone); if (post > 5) box(post + 4, 4, post + 4, x + ux * s * post * 0.4, groundY(x, z) + tall + 1, z + uz * s * post * 0.4, stone); }
    const door = Math.min(Math.max(high * 0.9, H * 1.1), tall); if (tall > H * 1.4 && post > 5) box(len, Math.max(3, tall - H * 1.3), 9, mid[0], groundY(...mid) + H * 1.3 + Math.max(3, tall - H * 1.3) / 2, mid[1], stone);
    for (const [x, z, s] of [[...e1, 1], [...e2, -1]]) { const g = new THREE.BoxGeometry(len / 2, Math.min(door, H * 1.35), 1.6).translate(len / 4 * s, Math.min(door, H * 1.35) / 2, 0), leaf = new THREE.Mesh(g, wood); leaf.position.set(x, groundY(x, z), z); leaf.rotation.y = turn; leaf.castShadow = true; scene.add(leaf); doors.push({ leaf, turn, way: s * side, o, was: -1 }); }
    return;
  }
  if (o.kind === 'ladders' && !B.places.some(q => q.kind === 'ladders' && q.line?.some(v => walls.nearest(W, ...T.world(...v)).d < 40 && Math.hypot(v[0] - o.c.r, v[1] - o.c.f) < o.half + 80))) { const off = (k, d) => T.world ? [k[0] + nx * d, k[1] + nz * d] : k, a = off(e1, 4.5 + high * 0.17), b = off(e2, 4.5 + high * 0.17), [r0, f0] = framed(a), [r1, f1] = framed(b); buildAlong({ kind: 'ladders', line: [[r0, f0], [r1, f1]], height: high * 1.22, lean: -side }); }
  if (o.kind === 'tower' && !B.units.some(u => u.look.some(l => /siege-tower/.test(l[0])))) { const x = mid[0] + nx * 13, z = mid[1] + nz * 13, y = groundY(x, z), up = high + H * 0.3; box(15, up, 15, x, y + up / 2 + 2, z, wood); for (const a of [-6, 6]) for (const b of [-6, 6]) box(1.6, H * 1.3, 1.6, x + ux * a + nx * b, y + up + H * 0.65, z + uz * a + nz * b, wood); box(17, 1.5, 17, x, y + up + H * 1.3, z, wood); box(13, 1.4, 14, mid[0] + nx * 2, y + high + 2.5, mid[1] + nz * 2, wood); }
  if (o.kind === 'ramp') { const L = high * 2.6, wide = len / 2, at = (a, b) => { const x = mid[0] + ux * a + nx * b, z = mid[1] + uz * a + nz * b; return [x, groundY(x, z), z]; }, V = [], add = (...q) => V.push(...q.flat()); const top = groundY(...mid) + high + 0.5, A = at(-wide, 0), C = at(wide, 0), D = at(-wide, L), E = at(wide, L), A0 = at(-wide * 1.4 - high * 0.5, 0), C0 = at(wide * 1.4 + high * 0.5, 0); A[1] = C[1] = top; D[1] += 0.4; E[1] += 0.4; add(A, D, E, A, E, C, A, A0, D, C, E, C0); // the slope and both flanks
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: new THREE.Color(B.land.soil).multiplyScalar(0.8), side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m); }
  const list = scene.children.slice(had); if (o.c.from && o.kind !== 'ramp' || o.c.until && o.kind !== 'ramp') passing.push({ list, o });
}
const passing = [], framed = ([x, z]) => { const a = B.frame.bearing * RAD, sn = Math.sin(a), cs = Math.cos(a); return [x * cs + z * sn, x * sn - z * cs]; };
// ---- walls that fall: the pieces of a wall inside a breach, and the rubble that grows as they come down
const falls3 = [], rubble = [], fences = [], doors = [];
function buildRubble(b, stone, line) {
  let best = 1e9, dir = [1, 0]; for (let k = 1; k < line.length; k++) { const d = segDist(b.r, b.f, line[k - 1], line[k]); if (d < best) { best = d; const [x0, z0] = T.world(...line[k - 1]), [x1, z1] = T.world(...line[k]), l = Math.hypot(x1 - x0, z1 - z0) || 1; dir = [(x1 - x0) / l, (z1 - z0) / l]; } }
  const n = Math.round(b.half * 6), m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stone, n), at = []; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
  for (let i = 0; i < n; i++) { const u = (hash(i * 3.1 + b.r) * 2 - 1) * b.half * 1.05, v = (hash(i * 5.7 + b.f) + hash(i * 7.9) - 1) * 30, x = b.at.x + dir[0] * u - dir[1] * v, z = b.at.z + dir[1] * u + dir[0] * v, near = 1 - Math.abs(v) / 32; at.push([x, groundY(x, z) + 3 * near * hash(i + 2), z, (1.4 + 3 * hash(i * 2.3)) * (0.5 + 0.6 * near), hash(i * 9.1)]); }
  b.dir = dir; rubble.push({ b, m, at, was: -1 });
}
const fallen = (b, t) => clamp((t - b.t0) / (b.t1 - b.t0), 0, 1);
// places that are only there for a while: "from" and "until" are clock times. A bridge leaves its stumps behind
const standing = (p, t) => (!p.from || t >= mins(p.from)) && (!p.until || t < mins(p.until));
function comeAndGo(t) { for (const q of passing) { const on = t >= q.o.t0 - 6 && t < q.o.t1 + 6; for (const m of q.list) m.visible = on; } for (const f of floods) f.m.visible = t >= f.t; fellTrees(t); wreckCamps(t); for (const p of B.places) if (p.from || p.until) { const on = standing(p, t), was = p.until && t >= mins(p.until); p.there = on || was && !!p.stumps; for (const m of p.things || []) m.visible = on; if (p.stumps) p.stumps.visible = was; } }
function crumble(t) {
  for (const d of doors) { const near = Math.min(t - d.o.t0, d.o.t1 - t), k = clamp(near / 1.5 + 1, 0, 1); if (k === d.was) continue; d.was = k; d.leaf.rotation.y = d.turn + d.way * k * 1.75; }
  for (const m of fences) for (const f of m.userData.logs) { const k = fallen(f.b, t); if (k === f.was) continue; f.was = k; const o = new THREE.Object3D(), h = m.userData.high; for (const [i, x, z, q] of f.list) { const g = clamp((k - hash(q + 1) * 0.6) / 0.4, 0, 1); o.position.set(x, groundY(x, z) - 1, z); o.rotation.set(g * 1.45 * (hash(q) < 0.5 ? 1 : -1), hash(q + 3) * 6 * g, 0); o.scale.set(1, h * (0.9 + 0.2 * hash(q + 9)) * (1 - 0.4 * g), 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true; }
  if (!rubble.length) return; const o = new THREE.Object3D();
  for (const f of falls3) {
    const k = fallen(f.b, t); if (k === f.was) continue; f.was = k; const h = hash(f.i * 4.3 + f.b.r), part = clamp((k - 0.55 * h * (0.4 + f.off * 0.6)) / 0.4, 0, 1), left = f.off > 1 ? 0.45 + 0.3 * h : 0.04 + 0.16 * h + 0.3 * Math.max(0, f.off - 0.7), s = lerp(1, left, part * part);
    o.position.set(f.pos.x, f.base + (f.pos.y - f.base) * s, f.pos.z); o.rotation.set((h - 0.5) * 0.5 * part, f.turn, (hash(f.i + 0.4) - 0.5) * 0.5 * part); o.scale.set(f.size.x * (1 + 0.3 * part), f.size.y * s, f.size.z); o.updateMatrix(); f.m.setMatrixAt(f.i, o.matrix); f.m.instanceMatrix.needsUpdate = true;
  }
  for (const q of rubble) { const k = fallen(q.b, t); if (k === q.was) continue; q.was = k; q.m.visible = k > 0.02; q.at.forEach(([x, y, z, s, h], i) => { const g = clamp((k - h * 0.7) / 0.3, 0, 1); o.position.set(x, y + (1 - g) * 14 * g, z); o.rotation.set(h * 6, h * 17, h * 11); o.scale.setScalar(Math.max(0.001, s * g)); o.updateMatrix(); q.m.setMatrixAt(i, o.matrix); }); q.m.instanceMatrix.needsUpdate = true; }
}
// a road of logs laid across the way, to drag ships over land
function buildLogs(p) {
  const pts = []; for (let k = 1; k < p.line.length; k++) { const a = T.world(...p.line[k - 1]), b = T.world(...p.line[k]), n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 9)); for (let i = 0; i < n; i++) pts.push([lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), Math.atan2(b[0] - a[0], b[1] - a[1])]); }
  const o = new THREE.Object3D(), m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.7, 1.7, 1, 7).rotateZ(Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#8a6238' }), pts.length), c = new THREE.Color(); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  pts.forEach(([x, z, turn], i) => { o.position.set(x, groundY(x, z) + 0.7, z); o.rotation.set(0, turn + (hash(i) - 0.5) * 0.12, 0); o.scale.set((p.width || 30) * (0.9 + 0.2 * hash(i + 0.5)), 1, 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(0.8 + 0.4 * hash(i * 1.7))); }); scene.add(m);
}
// sharpened stakes that point at the enemy, who is on the left of the line; "beach" makes them crossed steel bars and logs against landing craft, "abatis" felled trees
function ringWagons(p, gates) { // carts or covered wagons end to end, tied together with chains or ropes
  const H = B.figure.height, L = H * 2.3, list = [], covered = p.cover ?? true, parts = [], c = new THREE.Color(), put = (g, color) => { c.set(color); const q = g.index ? g.toNonIndexed() : g; parts.push([q, [c.r, c.g, c.b]]); }, wood = '#7d5c3a';
  put(new THREE.BoxGeometry(L * 0.78, H * 0.12, H * 0.6).translate(0, H * 0.45, 0), wood); for (const s of [-1, 1]) put(new THREE.BoxGeometry(L * 0.78, H * 0.28, H * 0.05).translate(0, H * 0.6, s * H * 0.3), '#8f6c45');
  for (const x of covered ? [-L * 0.27, L * 0.27] : [0]) for (const s of [-1, 1]) put(new THREE.CylinderGeometry(H * 0.36, H * 0.36, H * 0.07, 12).rotateX(Math.PI / 2).translate(x, H * 0.36, s * H * 0.38), '#4f3a26');
  if (covered) put(new THREE.CylinderGeometry(H * 0.36, H * 0.36, L * 0.76, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(0, H * 0.68, 0), '#efe7d4'); put(new THREE.CylinderGeometry(H * 0.02, H * 0.02, L * 0.34, 4).rotateZ(Math.PI / 2).translate(L * 0.5, H * 0.42, 0), covered ? '#cdb98c' : '#4a4f54');
  const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.Float32BufferAttribute(parts.flatMap(([q]) => [...q.attributes[n].array]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(parts.flatMap(([q, k]) => Array.from({ length: q.attributes.position.count }, () => k).flat()), 3));
  for (let k = 1; k < p.line.length; k++) { const a = p.line[k - 1], b = p.line[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / L)); for (let i = 0; i < n; i++) { const at = q => T.world(lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n)), [x, z] = at(i + 0.5), [x1, z1] = at(i), [x2, z2] = at(i + 1); if (!gates.some(o => Math.abs(walls.nearest(o.W, x, z).s - o.s) < o.half)) list.push([x, z, Math.atan2(-(z2 - z1), x2 - x1)]); } }
  const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), list.length), o = new THREE.Object3D(); m.castShadow = true; m.frustumCulled = false; list.forEach(([x, z, turn], i) => { o.position.set(x, groundY(x, z), z); o.rotation.set(0, turn + (hash(i) - 0.5) * 0.12, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); scene.add(m);
}
function buildStakes(p) {
  const o = new THREE.Object3D(), spots = [], beach = p.style === 'beach', gap = beach ? 26 : B.figure.height * 0.45, rows = p.rows || (beach || p.style === 'wire' ? 3 : 2);
  for (let k = 1; k < p.line.length; k++) { const a = p.line[k - 1], b = p.line[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.min(900, Math.max(1, Math.round(len / gap))), ur = (b[0] - a[0]) / len, uf = (b[1] - a[1]) / len; for (let q = 0; q < rows; q++) for (let i = 0; i < n; i++) { const d = (i + (q % 2) / 2 + (hash(i + q * 91) - 0.5) * 0.5) / n * len, away = q * (beach ? 32 : p.style === 'wire' ? B.figure.height * 1.1 : 4) + hash(i * 1.7 + q) * (beach ? 14 : 1.2), [x, z] = T.world(a[0] + ur * d - uf * away, a[1] + uf * d + ur * away), [x2, z2] = T.world(a[0] + ur * d - uf * (away + 10), a[1] + uf * d + ur * (away + 10)); spots.push([x, z, Math.atan2(x2 - x, z2 - z)]); } }
  const make = (geo, color, list, pose) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color }), list.length); m.castShadow = true; m.frustumCulled = false; list.forEach((s, i) => { pose(s, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); scene.add(m); };
  if (p.style === 'wire') { const H = B.figure.height, posts = spots.filter((_, i) => i % 4 === 0); make(new THREE.BoxGeometry(H * 0.05, H * 0.75, H * 0.05), '#4b4038', posts, ([x, z, turn], i) => { o.position.set(x, groundY(x, z) + H * 0.3, z); o.rotation.set((hash(i) - 0.5) * 0.3, turn, 0); }); make(new THREE.BoxGeometry(H * 2, 0.22, 0.22), '#3c3f42', posts.flatMap((s, i) => [0, 1, 2, 3, 4].map(k => [...s, k, i])), ([x, z, turn, k, i]) => { o.position.set(x, groundY(x, z) + H * [0.18, 0.4, 0.62, 0.4, 0.4][k], z); o.rotation.set(0, turn + (k > 2 ? 0.7 : (hash(i + k * 9) - 0.5) * 0.25), (k > 2 ? (k > 3 ? 0.32 : -0.32) : (hash(i * 3 + k) - 0.5) * 0.12), 'YXZ'); }); return; }
  if (beach) { const bars = spots.flatMap((s, i) => [0, 1, 2].map(k => [...s, k, i])); make(new THREE.BoxGeometry(0.7, 9, 0.7), '#4b4038', bars, ([x, z, turn, k, i]) => { o.position.set(x, groundY(x, z) + 2.4, z); o.rotation.set(0.95, turn + k * 2.094 + hash(i), 0, 'YXZ'); o.scale.setScalar(1); }); }
  else make(new THREE.CylinderGeometry(0.08, B.figure.height * 0.045, B.figure.height * 0.95, 5).translate(0, B.figure.height * 0.3, 0), p.style === 'abatis' ? '#5d4a34' : '#a5815a', spots, ([x, z, turn], i) => { o.position.set(x, groundY(x, z), z); o.rotation.set(0.95 + (hash(i) - 0.5) * 0.25, turn + (hash(i * 2.3) - 0.5) * (p.style === 'abatis' ? 1.6 : 0.4), 0, 'YXZ'); o.scale.setScalar(0.85 + 0.3 * hash(i * 3.1)); });
}
// things in a row along a line: a raised road, screens of woven branches, heaps of brick or stone
function buildAlong(p) {
  const H = B.figure.height, road = p.kind === 'causeway', gap = road ? 18 : p.kind === 'hurdles' ? H * 1.7 : p.kind === 'ladders' ? H * 1.4 : H * 3.2, spots = [], o = new THREE.Object3D(), c = new THREE.Color();
  for (let k = 1; k < p.line.length; k++) { const a = T.world(...p.line[k - 1]), b = T.world(...p.line[k]), len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / gap)), turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (let i = 0; i < n; i++) spots.push([lerp(a[0], b[0], (i + 0.5) / n), lerp(a[1], b[1], (i + 0.5) / n), turn, len / n]); }
  const make = (geo, color, list, pose) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff' }), list.length); m.castShadow = !road; m.receiveShadow = true; m.frustumCulled = false; list.forEach((q, i) => { o.rotation.order = 'YXZ'; pose(q, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(color).multiplyScalar(road ? 1 : 0.85 + 0.3 * hash(i * 1.7))); }); scene.add(m); };
  if (road) for (const [wide, up, color] of [[p.width || 34, 0, '#7d6a48'], [(p.width || 34) * 0.72, 0.9, p.color || '#c2a97a']]) make(new THREE.BoxGeometry(1, 4, 1), color, spots, ([x, z, turn, len]) => { o.position.set(x, groundY(x, z) - 0.6 + up, z); o.rotation.set(0, turn, 0); o.scale.set(len * 1.12, 1, wide); });
  else if (p.kind === 'hurdles') { make(new THREE.BoxGeometry(H * 1.5, H * 1.15, H * 0.08), '#8a7046', spots, ([x, z, turn], i) => { o.position.set(x, groundY(x, z) + H * 0.55, z); o.rotation.set(-0.18, turn + (hash(i) - 0.5) * 0.2, 0); }); make(new THREE.BoxGeometry(H * 0.07, H * 1.35, H * 0.14), '#5d4830', spots.flatMap(q => [-0.6, -0.2, 0.2, 0.6].map(u => [q[0] + Math.cos(q[2]) * u * H, q[1] - Math.sin(q[2]) * u * H, q[2]])), ([x, z, turn]) => { o.position.set(x, groundY(x, z) + H * 0.6, z); o.rotation.set(-0.18, turn, 0); }); }
  else if (p.kind === 'ladders') { const high = p.height || H * 2, lean = 0.32; make(new THREE.BoxGeometry(H * 0.05, high, H * 0.05), '#8a6b45', spots.flatMap(q => [-1, 1].map(s => [...q, s])), ([x, z, turn, , s]) => { o.position.set(x + Math.cos(turn) * s * H * 0.17, groundY(x, z) + high * 0.46, z - Math.sin(turn) * s * H * 0.17); o.rotation.set((p.lean || 1) * lean, turn, 0); });
    make(new THREE.BoxGeometry(H * 0.36, H * 0.04, H * 0.04), '#8a6b45', spots.flatMap(q => Array.from({ length: 9 }, (_, i) => [...q, i / 8 - 0.5])), ([x, z, turn, , u]) => { const back = Math.sin((p.lean || 1) * lean) * u * high * 0.94; o.position.set(x + Math.sin(turn) * back, groundY(x, z) + high * 0.46 + Math.cos(lean) * u * high * 0.94, z + Math.cos(turn) * back); o.rotation.set(0, turn, 0); }); }
  else if (p.style === 'sticks') make(new THREE.CylinderGeometry(H * 0.13, H * 0.13, H * 1.1, 7).rotateZ(Math.PI / 2), p.color || '#7a5f3a', spots.flatMap(([x, z, turn], k) => Array.from({ length: 9 }, (_, i) => [x, z, turn, k * 20 + i])), ([x, z, turn, q]) => { const X = x + (hash(q) - 0.5) * H * 2.6, Z = z + (hash(q + 0.4) - 0.5) * H * 2.2; o.position.set(X, groundY(X, Z) + H * (0.12 + 0.26 * hash(q + 0.8)), Z); o.rotation.set(0, turn + 1.57 + (hash(q + 2) - 0.5) * 1.1, (hash(q + 3) - 0.5) * 0.3); });
  else make(new THREE.BoxGeometry(H * 0.34, H * 0.2, H * 0.24), p.color || '#b0744a', spots.flatMap(([x, z], k) => Array.from({ length: 46 }, (_, i) => [x, z, k * 50 + i])), ([x, z, q]) => { const a = hash(q) * 6.283, d = Math.sqrt(hash(q + 0.4)) * H * 1.05, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d; o.position.set(X, groundY(X, Z) + H * 0.08 + (H * 1.05 - d) * 0.75 * hash(q + 0.7), Z); o.rotation.set(hash(q + 2) * 0.6, hash(q + 3) * 6, hash(q + 5) * 0.6); });
}
// a steep step in the ground along a line, falling to the right of its direction
function buildBank(p) {
  const high = p.height || 9, wide = p.width || 90, line = p.line, V = [], I = [], n = p.line.length; let q = 0;
  for (let k = 1; k < n; k++) { const a = line[k - 1], b = line[k], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = Math.ceil(len / 24), rr = (b[1] - a[1]) / len, ff = -(b[0] - a[0]) / len; // rr, ff: to the right of the line
    for (let i = k > 1 ? 1 : 0; i <= m; i++) { const r = lerp(a[0], b[0], i / m), f = lerp(a[1], b[1], i / m), g = 0.75 + 0.5 * hash(q * 1.9), end = Math.min(1, Math.min(q, 1e9) / 3) * (k === n - 1 ? Math.min(1, (m - i) / 3) : 1); for (const [out, up] of [[high * 1.6 * g, -1], [high * 0.35, high * g * end], [-wide * 0.25, high * 0.8 * end], [-wide, -1]]) { const [x, z] = T.world(r + rr * out, f + ff * out); V.push(x, groundY(x, z) + up, z); } if (q) for (let j = 0; j < 3; j++) { const o = q * 4 + j; I.push(o - 4, o, o - 3, o - 3, o, o + 1); } q++; } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: p.color || '#3b3835', side: THREE.DoubleSide })); mesh.receiveShadow = mesh.castShadow = true; mesh.frustumCulled = false; scene.add(mesh);
}
// low bushes in a strip along a line; burrows: rabbit holes between them
function buildBushes(p) {
  const H = B.figure.height, a = p.line[0], b = p.line[p.line.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, wide = p.width || 200, o = new THREE.Object3D(), c = new THREE.Color();
  const spot = i => { const u = hash(i * 1.3), v = (hash(i * 2.1 + 7) - 0.5) * wide; return T.world(lerp(a[0], b[0], u) - (b[1] - a[1]) / len * v, lerp(a[1], b[1], u) + (b[0] - a[0]) / len * v); };
  const put = (geo, n, seed, color, pose) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff', flatShading: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n; i++) { const [x, z] = spot(i + seed); pose(x, z, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(color).multiplyScalar(0.8 + 0.4 * hash(i * 1.7))); } scene.add(m); };
  put(new THREE.IcosahedronGeometry(1, 1), p.count || 80, 0, p.color || '#5f7038', (x, z, i) => { const s = H * (0.35 + 0.45 * hash(i + 3)); o.position.set(x, groundY(x, z) + s * 0.35, z); o.rotation.set(0, i, 0); o.scale.set(s * 1.3, s * 0.75, s); });
  if (p.burrows) put(new THREE.CircleGeometry(H * 0.24, 9).rotateX(-Math.PI / 2), p.burrows, 500, '#3a2a1a', (x, z) => { o.position.set(x, groundY(x, z) + 0.9, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); });
}
// rows of small pits: some still hidden under branches, some open
function buildPits(p) {
  const H = B.figure.height, a = p.line[0], b = p.line[p.line.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, wide = p.width || 100, n = p.count || 60, rows = Math.max(1, Math.round(Math.sqrt(n * wide / len))), files = Math.ceil(n / rows), o = new THREE.Object3D(), c = new THREE.Color(), spots = [];
  for (let i = 0; i < n; i++) { const row = i % rows, u = (((i / rows) | 0) + 0.5 + (row % 2) * 0.5 + (hash(i) - 0.5) * 0.3) / (files + 0.5), v = ((row + 0.5) / rows - 0.5) * wide, [x, z] = T.world(lerp(a[0], b[0], u) - (b[1] - a[1]) / len * v, lerp(a[1], b[1], u) + (b[0] - a[0]) / len * v); spots.push([x, z, i]); }
  const put = (geo, color, list, pose) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), list.length); m.receiveShadow = true; m.frustumCulled = false; list.forEach((q, i) => { o.rotation.set(0, 0, 0); pose(q, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(color).multiplyScalar(0.85 + 0.3 * hash(i * 1.7))); }); scene.add(m); };
  const disc = r => new THREE.CircleGeometry(r, 12).rotateX(-Math.PI / 2), on = up => ([x, z]) => o.position.set(x, groundY(x, z) + up, z);
  put(disc(H * 0.78), '#8b7350', spots, on(0.7)); put(disc(H * 0.56), '#241a10', spots, on(1));
  put(new THREE.BoxGeometry(H * 1.35, H * 0.05, H * 0.06), '#7a6a3c', spots.filter(q => q[2] % 5 < 3).flatMap(q => [0, 1, 2, 3, 4, 5].map(k => [...q, k])), ([x, z, i, k]) => { const t = hash(i) * 3 + (k > 2 ? 1.5 : 0), s = (k % 3 - 1) * H * 0.34; o.position.set(x + Math.sin(t) * s, groundY(x, z) + H * 0.12, z + Math.cos(t) * s); o.rotation.set(0, t, 0); });
}
// "flood": water that covers a piece of land from a clock time on
const floods = [];
function buildFlood(F) {
  const line = F.line.map(q => T.world(...q)), xs = line.map(q => q[0]), zs = line.map(q => q[1]), S = 40, V = [], inside = (x, z) => { let on = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) if ((zs[i] > z) !== (zs[j] > z) && x < (xs[j] - xs[i]) * (z - zs[i]) / (zs[j] - zs[i]) + xs[i]) on = !on; return on; }, y = (x, z) => groundY(x, z) + 1.6;
  for (let x = Math.min(...xs); x < Math.max(...xs); x += S) for (let z = Math.min(...zs); z < Math.max(...zs); z += S) if (inside(x + S / 2, z + S / 2)) for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 0], [0, 1], [1, 1]]) V.push(x + a * S, y(x + a * S, z + b * S), z + b * S);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshPhongMaterial({ color: F.color || '#5f8f98', transparent: true, opacity: 0.72, shininess: 60, depthWrite: false })); m.receiveShadow = true; m.visible = false; scene.add(m); floods.push({ m, t: mins(F.from) });
}
// "tied": ships that lie side by side with ropes and planks between them, from one clock time to another
function tieShips(u, t) {
  const [a, b] = u.d.tied; if (!u.planks) { u.planks = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.8, 2.4), new THREE.MeshLambertMaterial({ color: '#a98a5c' }), u.n * 2); u.planks.frustumCulled = false; scene.add(u.planks); }
  u.planks.visible = u.bound = !u.gone && t >= mins(a) && t < mins(b); if (!u.planks.visible) return;
  // each ship: its nearest neighbour, and the nearest one on its other side
  const o = new THREE.Object3D(), P = u.pos, up = [...u.seat.keys()].slice(0, u.n).filter(i => !u.down[i]), next = up.map(i => up.filter(j => j !== i).map(j => [Math.hypot(P[j * 3] - P[i * 3], P[j * 3 + 2] - P[i * 3 + 2]), j]).sort((p, q) => p[0] - q[0]).slice(0, 8)), usual = next.map(l => l[0]?.[0] || 0).sort((p, q) => p - q)[next.length >> 1] || 0, most = Math.min(200, usual * 1.7), done = new Set(); let k = 0;
  up.forEach((i, q) => { const [one, ...rest] = next[q].filter(([d]) => d < most); if (!one) return; const way = j => [P[j * 3] - P[i * 3], P[j * 3 + 2] - P[i * 3 + 2]], [vx, vz] = way(one[1]), other = rest.find(([d, j]) => { const [x, z] = way(j); return (x * vx + z * vz) / (d * one[0]) < -0.4; });
    for (const e of [one, other]) { if (!e) continue; const j = e[1], key = Math.min(i, j) * 1000 + Math.max(i, j); if (done.has(key)) continue; done.add(key); const [x, z] = way(j); o.position.set(P[i * 3] + x / 2, P[i * 3 + 1] + B.figure.height * 0.62, P[i * 3 + 2] + z / 2); o.rotation.set(0, Math.atan2(-z, x), 0); o.scale.set(e[0], 1, 1); o.updateMatrix(); u.planks.setMatrixAt(k++, o.matrix); } });
  u.planks.count = k; u.planks.instanceMatrix.needsUpdate = true;
}
function buildPlatforms(p) { // high wooden platforms from which archers shoot
  const H = B.figure.height, h = p.height || H * 3.2, parts = [], put = (g, color) => parts.push([g.toNonIndexed(), new THREE.Color(color)]), wood = '#7a5a38';
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(new THREE.CylinderGeometry(H * 0.06, H * 0.08, h * 1.03, 5).rotateX(z * -0.09).rotateZ(x * 0.09).translate(x * H * 0.78, h / 2, z * H * 0.78), wood);
  for (const y of [0.3, 0.62]) for (const q of [-1, 1]) { put(new THREE.BoxGeometry(H * 1.7, H * 0.07, H * 0.07).rotateZ(q * 0.55).translate(0, h * y, H * 0.74), wood); put(new THREE.BoxGeometry(H * 0.07, H * 0.07, H * 1.7).rotateX(q * 0.55).translate(H * 0.74, h * y, 0), wood); put(new THREE.BoxGeometry(H * 0.07, H * 0.07, H * 1.7).rotateX(q * 0.55).translate(-H * 0.74, h * y, 0), wood); }
  put(new THREE.BoxGeometry(H * 1.9, H * 0.1, H * 1.9).translate(0, h, 0), '#9a7850'); for (const q of [-1, 1]) { put(new THREE.BoxGeometry(H * 1.9, H * 0.5, H * 0.07).translate(0, h + H * 0.3, q * H * 0.92), '#8f6c45'); put(new THREE.BoxGeometry(H * 0.07, H * 0.5, H * 1.9).translate(q * H * 0.92, h + H * 0.3, 0), '#8f6c45'); }
  for (const [x, z] of [[-0.45, -0.3], [0.4, -0.35], [0, 0.35]]) { put(new THREE.CylinderGeometry(H * 0.13, H * 0.19, H * 0.75, 7).translate(x * H, h + H * 0.42, z * H), p.color || '#5a5f47'); put(new THREE.SphereGeometry(H * 0.12, 7, 6).translate(x * H, h + H * 0.88, z * H), '#c99a72'); put(new THREE.ConeGeometry(H * 0.14, H * 0.14, 7).translate(x * H, h + H * 1.0, z * H), '#4a4038'); }
  const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.Float32BufferAttribute(parts.flatMap(([q]) => [...q.attributes[n].array]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(parts.flatMap(([q, k]) => Array.from({ length: q.attributes.position.count }, () => [k.r, k.g, k.b]).flat()), 3));
  const [a, b] = [p.line[0], p.line[p.line.length - 1]], n = p.count || 6, [ax, az] = T.world(...a), [bx, bz] = T.world(...b), turn = Math.atan2(-(bz - az), bx - ax), m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), n), o = new THREE.Object3D(); m.castShadow = true; m.frustumCulled = false;
  for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0.5, x = lerp(ax, bx, k), z = lerp(az, bz, k); o.position.set(x, groundY(x, z) - 1, z); o.rotation.set(0, turn, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } scene.add(m);
}
function buildCamels(p) { // animals lying down behind an army
  const H = B.figure.height * 0.62, parts = [], put = (g, x, y, z, sx, sy, sz, color, turn = 0) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(turn, 0, 0)), new THREE.Vector3(sx, sy, sz)); parts.push([g.toNonIndexed().applyMatrix4(m), new THREE.Color(color)]); }, ball = new THREE.SphereGeometry(0.5, 9, 7), rod = new THREE.CylinderGeometry(0.4, 0.5, 1, 7), coat = '#c2a06a', dark = '#a88850';
  put(ball, 0, 0.3, 0.05, 0.5, 0.52, 1.25, coat); put(ball, 0, 0.6, 0.12, 0.28, 0.4, 0.42, dark); put(rod, 0, 0.4, -0.72, 0.16, 0.5, 0.18, coat, -0.9); put(rod, 0, 0.78, -0.95, 0.12, 0.6, 0.13, coat, -0.12); put(ball, 0, 1.08, -1.08, 0.15, 0.16, 0.38, coat); for (const s of [-1, 1]) { put(ball, s * 0.24, 0.08, -0.4, 0.13, 0.15, 0.55, coat); put(ball, s * 0.26, 0.1, 0.45, 0.16, 0.18, 0.55, coat); } put(ball, 0, 0.62, 0.1, 0.44, 0.14, 0.5, '#8e2430');
  const g = new THREE.BufferGeometry(); for (const n of ['position', 'normal']) g.setAttribute(n, new THREE.Float32BufferAttribute(parts.flatMap(([q]) => [...q.attributes[n].array]), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(parts.flatMap(([q, c]) => Array.from({ length: q.attributes.position.count }, () => [c.r, c.g, c.b]).flat()), 3));
  const n = p.count || 20, m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), n), o = new THREE.Object3D(), w = p.width || p.size || 200, d = p.depth || 60, files = Math.ceil(Math.sqrt(n * w / d)), rows = Math.ceil(n / files); m.castShadow = true; m.frustumCulled = false;
  for (let i = 0; i < n; i++) { const [x, z] = T.world(p.r + ((i % files + 0.5 + (hash(i) - 0.5) * 0.7) / files - 0.5) * w, p.f + ((((i / files) | 0) + 0.5 + (hash(i + 9) - 0.5) * 0.7) / rows - 0.5) * d); o.position.set(x, groundY(x, z), z); o.rotation.set(0, hash(i * 3) * 6.28, 0); o.scale.setScalar(H * (0.9 + 0.2 * hash(i + 4))); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, new THREE.Color().setScalar(0.75 + 0.4 * hash(i * 7))); } scene.add(m);
}
function buildTags() {
  const add = (text, cls, rank, pos, show, open) => { const b = el('button', cls, text); b.style.visibility = 'hidden'; b.onclick = open; $('tags').append(b); const t = { b, rank, pos, show, w: 0 }; tags.push(t); return t; };
  units.forEach((u, i) => { const t = add(u.d.label, u.d.side, (u.d.duel || u.d.marker ? 30 : 10) - i * 0.1, () => u.mid, () => u.shown, () => info(u.d.label, [`${B.sides[u.d.side].name}. About ${u.d.men.toLocaleString('en')} ${{ horse: 'riders', elephant: 'elephants', cattle: 'cattle', chariot: 'chariots', gun: 'guns', ship: 'ships', tank: 'tanks', plane: 'aircraft' }[u.d.kind] || 'men'}.`, `Led by: ${u.d.led}.`, u.d.about], `${u.d.sure[0].toUpperCase() + u.d.sure.slice(1)}. ${u.d.source}`)); t.u = u; t.b.append(t.num = el('em')); if (u.d.duel || u.d.marker) t.num.hidden = true; });
  for (const p of B.places) { if (!p.name) continue; const v = field(p.r, p.f); if (p.stand) v.set(p.stand[0], groundY(...p.stand), p.stand[1]); v.y += p.kind === 'water' ? 20 : 70; add(p.name, 'place', p.kind === 'town' || p.kind === 'city' ? 5 : 3, () => v, () => p.there !== false, () => info(p.name, [p.note])).spot = p.stand ? plan.frame(...p.stand) : [p.r, p.f]; }
}
function info(title, lines, small) {
  const box = $('info'), x = el('button', '', '✕'); x.setAttribute('aria-label', 'Close'); x.onclick = () => { box.hidden = true; };
  box.replaceChildren(el('h3', '', title), ...lines.map(l => el('p', '', l)), ...(small ? [el('small', '', small)] : []), x); box.hidden = false;
}
const v3 = new THREE.Vector3();
const solidAreas = () => ['bar', 'tools', 'menu', 'info', 'over', 'unitkey'].map(i => $(i)).filter(e => !e.hidden && e.offsetWidth).map(e => [e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]);
let hover = null; // where the mouse is, for the names of small units
if (!PHONE) { $('stage').addEventListener('pointermove', e => { if (e.pointerType !== 'mouse' || e.buttons) return; const b = $('stage').getBoundingClientRect(), p = [e.clientX - b.left, e.clientY - b.top]; if (hover && Math.hypot(p[0] - hover[0], p[1] - hover[1]) < 18) return; hover = p; dirty = true; }); $('stage').addEventListener('pointerleave', () => { hover = null; dirty = true; }); }
function placeTags() {
  const W = $('stage').clientWidth, H = $('stage').clientHeight, used = solidAreas(), top = 4, free = cover(), low = H - free.low, left = free.x0 + 2, right = free.x1 - 2;
  // only the most important names, fewer on a phone: who fights now, large units, and whoever already has a name, so that names do not flicker
  const t0 = clockAt(sec), big = Math.max(...units.map(u => u.d.men)), worth = t => t.u ? 10 + (t.u.d.duel || t.u.d.marker ? 20 : 0) + (t.u.fights.some(([a, b]) => t0 >= a && t0 < b) ? 6 : 0) + 5 * Math.sqrt(t.u.d.men / big) + (t.on ? 2 : 0) : t.rank;
  let room = PHONE ? clamp(Math.round((right - left) * low / (flat ? 21000 : 30000)), 3, 9) : clamp(Math.round((right - left) * low / 42000), 5, 16), spare = PHONE ? 2 : 1e9; const by = (x, y) => hover && Math.abs(x - hover[0]) < 110 && Math.abs(y - hover[1]) < 70; // the other names come up near the pointer
  for (const t of [...tags].map(t => [worth(t), t]).sort((a, b) => b[0] - a[0]).map(q => q[1])) {
    const spot = (t.u ? room : spare) > 0; let ok = t.show() && (spot || !!hover); t.on = false;
    if (ok) {
      let x, y;
      if (flat) {
        const s = t.u && shapes.find(q => q.u === t.u); if (t.u) { const n = u => { const m = u.d.men * (s?.alive ?? 0), e = u.d.men >= 1000 ? 100 : u.d.men >= 200 ? 10 : 1; return (Math.round(m / e) * e).toLocaleString('en'); }, was = t.num.textContent, now = n(t.u); if (was !== now) { t.num.textContent = now; if (was.length !== now.length) t.w = 0; } }
        t.w ||= t.b.offsetWidth; const at = s ? s.top : t.spot ? [W / 2 + (t.spot[0] - flatView.r) * flatView.k, H / 2 - (t.spot[1] - flatView.f) * flatView.k - 10] : [-1e4, 0]; v3.z = 0; x = at[0] - t.w / 2; y = at[1] - 30;
        const near = s || (t.spot && !t.water ? { box: [at[0] - 15, at[1] - 1, at[0] + 15, at[1] + 21] } : null);
        if (near) { // beside its rectangle where there is room, covering as little of the other units as possible
          const [a, b, c, d] = near.box, mx = (a + c) / 2 - t.w / 2, my = (b + d) / 2 - 10, spots = [[mx, b - 27], [mx, d + 6], [c + 8, my], [a - t.w - 8, my], [c + 4, b - 22], [a - t.w - 4, b - 22], [c + 4, d + 4], [a - t.w - 4, d + 4], [mx, b - 50], [mx, d + 29]]; let best = 1e9, pick = -1;
          spots.forEach(([px, py], i) => {
            if (px < left + 2 || px + t.w > right - 2 || py < top || py + 21 > low - 4 || used.some(q => px < q[0] + q[2] + 3 && px + t.w + 3 > q[0] && py < q[1] + q[3] + 2 && py + 23 > q[1])) return;
            let cost = i * 60 - (t.at === i ? 260 : 0); for (const o of shapes) { const [e, f, g, h] = o.box; cost += 1.5 * Math.max(0, Math.min(px + t.w, g) - Math.max(px, e)) * Math.max(0, Math.min(py + 21, h) - Math.max(py, f)); } if (cost < best) { best = cost; pick = i; }
          });
          if (!s && best > 1000) pick = -1; // a place name gives way to the blocks
          t.at = pick; if (pick < 0) { t.b.style.visibility = 'hidden'; continue; } [x, y] = spots[pick];
        }
      } else {
        v3.copy(t.pos()); if (t.u) v3.y += B.figure.height * (t.u.d.size || 1) * ((t.u.big || 1) - 1); v3.project(camera); t.w ||= t.b.offsetWidth;
        x = (v3.x + 1) / 2 * W - t.w / 2; y = (1 - v3.y) / 2 * H - 34;
      }
      if (PHONE && !flat && x + t.w / 2 > left && x + t.w / 2 < right) x = clamp(x, left + 1, right - t.w - 1); // at the edge of a small picture
      const tall = flat ? 21 : 24; ok = v3.z < 1 && x > left && x + t.w < right && y > top && y < low - tall - 2;
      if (ok) {
        let yy = y; const hit = () => used.find(q => x < q[0] + q[2] + 4 && x + t.w + 4 > q[0] && yy < q[1] + q[3] + 3 && yy + tall + 1 > q[1]);
        for (let k = 0, q; k < 4 && (q = hit()); k++) yy = q[1] - 28;
        ok = !hit() && y - yy < (PHONE ? 34 : 90) && yy > top && (spot || by(x + t.w / 2, yy + 10));
        if (ok) { t.on = spot; if (!spot); else if (t.u) room--; else spare--; used.push([x, yy, t.w, tall]); t.b.style.transform = `translate(${x.toFixed(1)}px,${yy.toFixed(1)}px)`; }
      }
    }
    t.b.style.visibility = ok ? 'visible' : 'hidden';
  }
}

// ---------- time ----------
const starts = [];
function clockAt(s) { s = clamp(s, 0, total); let i = phaseAt(s); const p = B.phases[i]; return lerp(mins(p.start), mins(p.end), clamp((s - starts[i]) / p.play, 0, 1)); }
function phaseAt(s) { let i = B.phases.length - 1; while (i > 0 && s < starts[i]) i--; return i; }
function setTime(s, dt = 0) {
  sec = clamp(s, 0, total); if (!dt) strikes?.clear(sec); const i = phaseAt(sec), t = clockAt(sec), p = B.phases[i];
  if (i !== phaseNow) {
    phaseNow = i; $('ptitle').textContent = p.title; $('ptext').textContent = p.text;
    $('psure').replaceChildren(...p.sure.map(sureLine), ...airNotes(mins(p.start), mins(p.end)));
    [...$('marks').children].forEach((m, k) => { m.classList.toggle('done', k < i); m.setAttribute('aria-current', k === i); });
    aim();
  }
  const five = Math.round(t / 5) * 5; $('clock').textContent = p.when ? p.when : B.clock === 'days' ? 'Time shortened' : `About ${(five / 60) | 0}:${String(five % 60).padStart(2, '0')}, estimated`;
  $('scrub').value = sec; $('scrub').setAttribute('aria-valuetext', `${$('clock').textContent}. ${p.title}`);
  if (!dt) { poseUnits(Math.max(0, sec - 0.05), 0); poseUnits(sec, 0.05); poseUnits(sec, 0); settleGait(); } else poseUnits(sec, dt);
  gangs?.step(sec, dt); breakBridges(dt);
  crumble(t); comeAndGo(t); decay(t); light(t); showEffects(t); $('air').textContent = sky3.entry ? WEATHER.words[sky3.entry.weather] : ''; if (tally) tally(); renderer.shadowMap.needsUpdate = true; dirty = true;
}
// after a jump on the timeline, show each figure in the stride it would be in
function settleGait() { const s = Math.max(0, sec - 0.04); poseUnits(s, 0); poseUnits(Math.min(total, s + 0.04), 0.04); for (const u of units) for (let i = 0; i < u.n; i++) { const m = i * 4; if (u.down[i] || u.move[m + 2] < 0) continue; u.move[m + 1] = clamp(u.move[m + 1] * 4.1, 0, 1.45); u.move[m] = u.seat[i * 6 + 4] * 6.28; u.move[m + 2] = Math.min(1, u.move[m + 2] * 4.1); } }
const sureLine = ([kind, a, b]) => { const li = el('li'), k = el('b', kind, kind[0].toUpperCase() + kind.slice(1)); li.append(k, ' '); if (b) li.append(el('strong', '', a + '. '), b); else li.append(a); return li; };
// what is known about the weather between two clock times
const airNotes = (from, to) => weather.list.filter((e, i) => e.note && e.t < to && (weather.list[i + 1]?.t ?? 1e9) > from).map(e => sureLine([e.sure || 'assumed', 'Weather and light', e.note]));
function setPlaying(on) {
  if (on && sec >= total) setTime(0);
  playing = on; $('play').textContent = on ? 'Pause' : sec >= total ? 'Replay' : 'Play'; if (dust) dust.visible = !calm; dirty = true;
}
function light(t) {                    // sun, sky, haze and ground at clock time t
  const S = sky3 = weather.at(t), up = Math.max(S.up, 9), a = up * RAD, az = S.az * RAD, low = clamp((38 - S.up) / 30, 0, 1) * (1 - S.cloud * 0.75); night = clamp((1 - S.up) / 9, 0, 1);
  const C = (c, d, k) => new THREE.Color(c).lerp(new THREE.Color(d), k), grey = S.cloud * S.cloud;
  sun.position.set(Math.sin(az) * Math.cos(a), Math.sin(a), -Math.cos(az) * Math.cos(a)); if (night) sun.position.lerp(new THREE.Vector3(-0.45, 0.8, 0.35), night); sun.position.normalize().multiplyScalar(4500); // at night the moon
  sun.color.copy(C('#fff3da', '#ffc07a', low)).lerp(new THREE.Color('#9db8e8'), night); sun.intensity = lerp(lerp(1.15, 1.2, low) * (1 - 0.68 * grey), 0.8 * (1 - 0.4 * grey), night); hemi.intensity = lerp(0.62 + 0.24 * grey, 0.6, night); hemi.color.copy(C('#f4fbff', '#8fa6d6', night)); hemi.groundColor.copy(C(S.white > 0.5 ? '#c9d2da' : '#b59a6a', '#4a5670', night));
  const haze = C('#cfdfe6', '#efcfa6', low).lerp(new THREE.Color('#c3cbce'), grey * 0.9), high = C('#4c8fc6', '#7f94b4', low).lerp(new THREE.Color('#8e9ba3'), grey * 0.95);
  mist = 0; if (B.mist) { const M = B.mist; for (let i = 0; i < M.length; i++) { const a = mins(M[i][0]), b = M[i + 1]; if (t >= a || !i) mist = b ? lerp(M[i][1], b[1], clamp((t - a) / (mins(b[0]) - a), 0, 1)) : M[i][1]; } } mist = Math.max(mist, S.fog);
  if (mist) { const m = C('#dfe3e1', '#d9bd8b', S.dust); haze.lerp(m, clamp(mist * (S.dust ? 1.6 : 0.8), 0, 0.9)); high.lerp(haze, mist * 0.8); }
  haze.lerp(new THREE.Color('#2b3a55'), night); high.lerp(new THREE.Color('#0d1730'), night);
  scene.fog.color.copy(haze).convertLinearToSRGB(); /* fog is mixed in after encoding */ const U = sky.material.uniforms; U.haze.value.copy(haze); U.high.value.copy(high); U.sunAt.value.copy(sun.position); U.cover.value = S.cloud; U.night.value = night;
  GROUND.wet.value = S.wet; GROUND.mud.value = S.mud; GROUND.white.value = S.white; GROUND.ice.value = S.ice; GROUND.haze.value.copy(haze); if (leafy) leafy.color.setRGB(1 + 1.6 * S.white, 1 + 1.7 * S.white, 1 + 2.2 * S.white);
}

// ---------- camera ----------
function shot(c) {
  const free = cover(), fit = Math.max(1, 1.45 / Math.max(0.1, (free.x1 - free.x0) / ($('stage').clientHeight || 1))) ** (PHONE ? 0.6 : 1), // a narrow picture needs more distance
     b = (B.frame.bearing + c.turn) * RAD, e = c.tilt * RAD, target = field(c.r, c.f), d = c.dist * fit;
  return { target, pos: new THREE.Vector3(target.x - Math.sin(b) * Math.cos(e) * d, target.y + Math.sin(e) * d, target.z + Math.cos(b) * Math.cos(e) * d) };
}
// The story camera of a phase, moved just far enough that the nearest unit is well inside the picture. Armies on a long march would otherwise be out of sight.
function withTroops(c) {
  const [x, z] = T.world(c.r, c.f), fight = withFoe(c, x, z); if (fight) return fight;
  let near = 1e9, to = null; for (const u of units) if (u.shown) { const d = Math.hypot(u.mid.x - x, u.mid.z - z); if (d < near) { near = d; to = u.mid; } }
  const room = c.dist * (PHONE && camera.aspect < 0.9 ? 0.12 : 0.3); if (!to) return c; if (near <= room) return besideCard(c, to);
  const k = 1 - room / near, [r, f] = plan.frame(x + (to.x - x) * k, z + (to.z - z) * k); return besideCard({ ...c, r, f }, to);
}
// While a unit near the story camera fights, the nearest enemy belongs in the picture too: first the camera slides towards the two, then it moves back.
let foes = null;
function withFoe(c, x, z) {
  const t = clockAt(sec), busy = u => u.shown && u.fights.some(([a, b]) => t >= a && t < b), off = u => Math.hypot(u.mid.x - x, u.mid.z - z), gap = (a, b) => Math.hypot(a.mid.x - b.mid.x, a.mid.z - b.mid.z);
  if (!foes || foes.phase !== phaseNow || foes.calm || !busy(foes.a) || !foes.b.shown) {
    const old = foes, wide = Math.max(c.dist * (PHONE ? 1.7 : 1.2), 1500); let best = 1e9; foes = null; const near = Math.min(...units.filter(u => u.shown).map(off));
    for (const a of units) if (busy(a) && off(a) < near + Math.max(c.dist * 0.6, 900)) for (const b of units) if (b.shown && b.d.side !== a.d.side) { const g = gap(a, b), far = off(a) * 0.5 + g; if (g < wide && far < best) { best = far; foes = { a, b, phase: phaseNow }; } }
    if (!foes && old && old.phase === phaseNow && old.a.shown && old.b.shown && gap(old.a, old.b) < wide) foes = { ...old, calm: true }; // stay with the same two, so that the camera does not wander
    // nobody fights here at this moment: riders on their way to the enemy still need that enemy in the picture
    if (!foes) { const a = units.filter(u => u.shown).sort((p, q) => off(p) - off(q))[0], b = a && units.filter(u => u.shown && u.d.side !== a.d.side).sort((p, q) => gap(a, p) - gap(a, q))[0]; if (b && gap(a, b) < Math.max(c.dist * 1.2, 1000)) foes = { a, b, phase: phaseNow, calm: true }; }
    if (!foes) return null;
  }
  if (PHONE && camera.aspect < 0.9) { // in a tall picture one side stands behind the other: turn until the line between them runs into the depth
    const [ar, af] = plan.frame(foes.a.mid.x, foes.a.mid.z), [br, bf] = plan.frame(foes.b.mid.x, foes.b.mid.z), line = Math.atan2(br - ar, bf - af) / RAD; let off = turnTo(0, line - c.turn, 1); if (off > 90) off -= 180; if (off < -90) off += 180;
    c = { ...c, turn: c.turn + Math.sign(off) * Math.max(0, Math.abs(off) - 30) };
  }
  const s = $('stage').getBoundingClientRect(), free0 = cover(), b = $('cardbody').parentElement.getBoundingClientRect(), tools = $('tools').getBoundingClientRect(), pad = PHONE ? 14 : 26, ltr = tools.left > s.left + s.width / 2;
  const x0 = Math.max(s.left + free0.x0 + pad, ltr ? 0 : tools.right + pad), x1 = Math.min(s.left + free0.x1 - pad, ltr && tools.width ? tools.left - pad : 1e9), y0 = s.top + pad, y1 = s.bottom - free0.low - pad * 1.5;
  // the free part of the picture: beside the card or below it
  const free = b.width ? [ltr ? [b.right + pad, y0, x1, y1] : [x0, y0, b.left - pad, y1], [x0, b.bottom + pad, x1, y1]].reduce((p, q) => { const w = v => Math.min(v[2] - v[0], (v[3] - v[1]) * 1.6); return w(q) > w(p) ? q : p; }) : [x0, y0, x1, y1];
  if (free[2] - free[0] < 90 || free[3] - free[1] < 60) return null;
  const mid = foes.a.mid.clone().add(foes.b.mid).multiplyScalar(0.5), both = [foes.a.mid, foes.b.mid], aim = q => { const g = shot(q); probe.copy(camera); probe.position.copy(g.pos); probe.lookAt(g.target); probe.updateMatrixWorld(); };
  const fits = (q, box) => { aim(q); return both.every(m => { const v = m.clone().project(probe), px = s.left + (v.x + 1) / 2 * s.width, py = s.top + (1 - v.y) / 2 * s.height; return v.z < 1 && (box ? px >= box[0] && px <= box[2] && py >= box[1] && py <= box[3] : px >= x0 && px <= x1 && py >= y0 && py <= y1 && !(b.width && px > b.left - pad && px < b.right + pad && py < b.bottom + pad)); }); };
  if (!PHONE && fits(c)) return c;
  const centred = dist => { let q = { ...c, dist }; for (let i = 0; i < 2; i++) { aim(q); ray.setFromCamera({ x: ((free[0] + free[2]) / 2 - s.left) / s.width * 2 - 1, y: 1 - ((free[1] + free[3]) / 2 - s.top) / s.height * 2 }, probe); const d = ray.ray.direction, o = ray.ray.origin, k = d.y < -0.02 ? (mid.y - o.y) / d.y : 0; if (k <= 0) return q; const [wx, wz] = T.world(q.r, q.f), [r, f] = plan.frame(wx + mid.x - o.x - d.x * k, wz + mid.z - o.z - d.z * k); q = { ...q, r, f }; } return q; };
  const least = (from, to, make, box) => { for (let i = 0; i < 9; i++) { const m = (from + to) / 2; if (fits(make(m), box)) to = m; else from = m; } return make(to); };
  if (PHONE) { const lo = c.dist * 0.8, hi = clamp(c.dist * 2.6, 3000, 9000); return fits(centred(lo), free) ? centred(lo) : fits(centred(hi), free) ? least(lo, hi, centred, free) : null; } // small picture: always the two in the middle, as near as possible
  const here = centred(c.dist); if (fits(here, free)) return least(0, 1, k => ({ ...c, r: lerp(c.r, here.r, k), f: lerp(c.f, here.f, k) }));
  const most = clamp(c.dist * 2.6, 3000, 9000); return fits(centred(most), free) ? least(c.dist, most, centred, free) : null;
}
// If the card would cover that unit, slide the camera sideways until it stands in the free strip next to the card.
const probe = new THREE.PerspectiveCamera();
function besideCard(c, to) {
  const s = $('stage').getBoundingClientRect(), b = $('cardbody').parentElement.getBoundingClientRect(), g = shot(c); if (!b.width) return c;
  probe.copy(camera); probe.position.copy(g.pos); probe.lookAt(g.target); probe.updateMatrixWorld(); const v = to.clone().project(probe), x = s.left + (v.x + 1) / 2 * s.width, y = s.top + (1 - v.y) / 2 * s.height;
  if (v.z > 1 || x < b.left - 20 || x > b.right + 20 || y < b.top || y > b.bottom + 10) return c;
  const left = b.left - s.left, right = s.right - b.right, strip = Math.max(left, right); if (strip < 150) return c;
  const want = left > right ? s.left + left * 0.6 : s.right - right * 0.6, deep = to.clone().sub(g.pos).dot(g.target.clone().sub(g.pos).normalize()), metres = (x - want) * 2 * deep * Math.tan(camera.fov * RAD / 2) / s.height, a = c.turn * RAD;
  return { ...c, r: c.r + metres * Math.cos(a), f: c.f - metres * Math.sin(a) };
}
// the battle file can set these two views; otherwise they frame whoever is on the field now
function overview(name) {
  if (B.views?.[name]) return B.views[name];
  const on = units.filter(u => u.shown), at = on.map(u => { const s = stateAt(u.track, clockAt(sec)); return [s[1], s[2]]; }); if (!at.length) return B.phases[phaseNow].camera;
  const lo = k => Math.min(...at.map(p => p[k])), hi = k => Math.max(...at.map(p => p[k])), wide = Math.max(hi(0) - lo(0), hi(1) - lo(1)) + 900;
  return { r: (lo(0) + hi(0)) / 2, f: (lo(1) + hi(1)) / 2, dist: clamp(wide * (name === 'top' ? 1.35 : 1.9), 1200, 11000), turn: name === 'top' ? 0 : -20, tilt: name === 'top' ? 88 : 24 };
}
let goal = null, sound = null; // sound comes from sound.js, when that file is there
let cinema = null, cine = false;        // the cinematic camera (cinema.js): `cine` says which of the two moving cameras is chosen, `guided` whether one of them is moving now
function setGuided(on) { guided = on; $('guide').setAttribute('aria-pressed', on && !cine); $('cine').setAttribute('aria-pressed', on && cine); $('follow').hidden = on; goal = null; cinema?.stop(); dirty = true; }
function setCine(on) {
  cine = on; try { localStorage.setItem('replayCamera', on ? 'cinema' : 'story'); } catch {} $('follow').textContent = on ? 'Cinematic camera' : 'Follow the story'; $('more').getAttribute('aria-expanded') === 'true' && on && $('more').click(); if (on && flat) setFlat(false); zoomLeft = 0; setGuided(true);
}
function film(dt) {
  const t = controls.target, arm = new THREE.Spherical().setFromVector3(camera.position.clone().sub(t)), one = shot({ r: 0, f: 0, dist: 1, turn: 0, tilt: 0 }), fit = one.pos.distanceTo(one.target), // a narrow picture needs more distance
    g = cinema.pose(sec, dt, speed, { x: t.x, y: t.y, z: t.z, dist: arm.radius / fit, turn: -arm.theta / RAD - B.frame.bearing, tilt: 90 - arm.phi / RAD }, fit);
  if (!Number.isFinite(g.x + g.y + g.z + g.dist + g.turn + g.tilt)) return cinema.stop(); const far = clamp(g.dist * fit, controls.minDistance, controls.maxDistance), b = (B.frame.bearing + g.turn) * RAD, e = clamp(g.tilt, 4, 88) * RAD;
  const from = [camera.position.clone(), t.clone()]; t.set(g.x, g.y, g.z); camera.position.set(t.x - Math.sin(b) * Math.cos(e) * far, t.y + Math.sin(e) * far, t.z + Math.cos(b) * Math.cos(e) * far); if (from[0].distanceTo(camera.position) + from[1].distanceTo(t) > 0.02) dirty = true;
}
// Zoom towards the ground under the pointer, so whatever is there stays there.
const ray = new THREE.Raycaster();
function groundHit(o, d, far) {         // first place where a line from o along d meets the ground, or null
  let a = 0, s = 0;
  while (a < far) {
    const b = a + Math.max(4, a * 0.012), x = o.x + d.x * b, z = o.z + d.z * b;
    if (o.y + d.y * b <= groundY(x, z)) { let lo = a, hi = b; for (s = 0; s < 14; s++) { const m = (lo + hi) / 2; if (o.y + d.y * m <= groundY(o.x + d.x * m, o.z + d.z * m)) hi = m; else lo = m; } return o.clone().addScaledVector(d, hi); }
    a = b;
  }
  return null;
}
function reseat() {                     // put the turning point on the ground in the middle of the view; the picture does not change
  const d = controls.target.clone().sub(camera.position).normalize(), hit = groundHit(camera.position, d, controls.maxDistance); if (hit && hit.distanceTo(camera.position) > controls.minDistance) controls.target.copy(hit);
}
function zoomBy(amount, cx, cy) {       // amount: natural log of the distance change, below 0 moves closer
  if (flat) return zoomFlat(amount, cx, cy);
  setGuided(false); zoomLeft = clamp(zoomLeft + amount, -2.5, 2.5); zoomAt = null;
  if (cx == null) return;
  const b = $('stage').getBoundingClientRect(), o = camera.position, d = o.distanceTo(controls.target); camera.updateMatrixWorld();
  ray.setFromCamera({ x: (cx - b.left) / b.width * 2 - 1, y: 1 - (cy - b.top) / b.height * 2 }, camera);
  const reach = d * 2.5, hit = groundHit(o, ray.ray.direction, reach); zoomAt = hit || ray.ray.at(reach, new THREE.Vector3()); // sky or far ground: still head that way
}
function applyZoom(dt) {
  if (!zoomLeft) return;
  const part = calm || Math.abs(zoomLeft) < 0.004 ? zoomLeft : zoomLeft * (1 - Math.exp(-dt * 11)); zoomLeft -= part;
  const t = controls.target, o = camera.position, d = o.distanceTo(t), p = zoomAt || t.clone(), gap = o.distanceTo(p);
  let f = Math.exp(part); f = f < 1 ? Math.max(f, Math.min(1, controls.minDistance / Math.min(d, gap))) : Math.min(f, Math.max(1, controls.maxDistance / d));
  if (Math.abs(f - 1) < 1e-6) { zoomLeft = 0; reseat(); return; }
  o.sub(p).multiplyScalar(f).add(p); t.sub(p).multiplyScalar(f).add(p); dirty = true; if (!zoomLeft) reseat();
}
// The mouse holds the ground: drag to move it. With Shift, Control or the right button, drag to turn round the spot under the pointer.
function dragGround(canvas) {
  let hold = null; const at = e => { const b = $('stage').getBoundingClientRect(); camera.updateMatrixWorld(); ray.setFromCamera({ x: (e.clientX - b.left) / b.width * 2 - 1, y: 1 - (e.clientY - b.top) / b.height * 2 }, camera); return ray.ray; };
  const press = e => { if (flat) return; // starts on the ground or on a label; a label still opens when the pointer does not move
    if (e.button === 1 || hold || fingers.size > 1) return; setGuided(false); zoomLeft = 0; reseat();
    const r = at(e), d = camera.position.distanceTo(controls.target), p = groundHit(camera.position, r.direction, d * 4);
    hold = { id: e.pointerId, turn: e.button === 2 || e.shiftKey || e.ctrlKey || e.metaKey, p: p || controls.target.clone(), sky: !p, x: e.clientX, y: e.clientY, still: true };
  };
  canvas.addEventListener('pointerdown', press); $('tags').addEventListener('pointerdown', press); $('tags').addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('pointermove', e => {
    if (!hold || e.pointerId !== hold.id) return; if (fingers.size > 1) { hold = null; return; } // a second finger: touchGround
    if (hold.still) { if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < (e.pointerType === 'touch' ? 8 : 4)) return; hold.still = false; try { canvas.setPointerCapture(e.pointerId); } catch {} $('stage').classList.add('drag'); } const o = camera.position, t = controls.target, dx = e.clientX - hold.x, dy = e.clientY - hold.y; hold.x = e.clientX; hold.y = e.clientY;
    if (hold.turn) {
      const k = Math.PI * 1.6 / $('stage').clientHeight, arm = o.clone().sub(t), was = Math.acos(clamp(arm.y / arm.length(), -1, 1)), tip = clamp(was - dy * k, 0.03, controls.maxPolarAngle) - was, side = new THREE.Vector3(arm.z, 0, -arm.x).normalize(), up = new THREE.Vector3(0, 1, 0);
      for (const v of [o, t]) v.sub(hold.p).applyAxisAngle(side, tip).applyAxisAngle(up, -dx * k).add(hold.p);
    } else {
      const r = at(e), reach = o.distanceTo(hold.p), step = new THREE.Vector3(), down = (hold.p.y - o.y) / r.direction.y; // where the pointer now meets the level of the spot being held
      if (!hold.sky && down > 0 && down < reach * 3) step.copy(hold.p).sub(o).addScaledVector(r.direction, -down);
      else { const u = o.distanceTo(t) * 1.1 / $('stage').clientHeight, f = t.clone().sub(o).setY(0).normalize(); step.set(-f.z, 0, f.x).multiplyScalar(-dx * u).addScaledVector(f, dy * u * 2); }
      step.y = 0; o.add(step); t.add(step);
    }
    dirty = true;
  });
  const drop = e => { if (hold && e.pointerId === hold.id) { hold = null; $('stage').classList.remove('drag'); reseat(); } };
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, drop);
}
// Two fingers on the ground: apart or together zooms and a twist turns, both round the spot between the fingers, which stays under them. Both up or both down tilts.
const fingers = new Map(); // finger: [x, y] now
function touchGround(canvas) {
  let g = null; const stage = $('stage'), clear = e => { if (!fingers.delete(e.pointerId)) return; if (g) { g = null; stage.classList.remove('drag'); reseat(); } };
  const both = () => { const [a, b] = [...fingers.values()]; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, gap: Math.max(20, Math.hypot(b[0] - a[0], b[1] - a[1])), way: Math.atan2(b[1] - a[1], b[0] - a[0]) }; };
  const beam = (x, y) => { const b = stage.getBoundingClientRect(); camera.updateMatrixWorld(); ray.setFromCamera({ x: (x - b.left) / b.width * 2 - 1, y: 1 - (y - b.top) / b.height * 2 }, camera); return ray.ray; };
  const press = e => { if (e.pointerType !== 'touch') return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (flat || fingers.size !== 2) return;
    setGuided(false); zoomLeft = 0; reseat(); const m = both(), o = camera.position; g = { from: m, m, starts: new Map([...fingers].map(([id, p]) => [id, [...p]])), p: groundHit(o, beam(m.x, m.y).direction, o.distanceTo(controls.target) * 4) || controls.target.clone(), kind: null }; };
  canvas.addEventListener('pointerdown', press); $('tags').addEventListener('pointerdown', press); $('plan').addEventListener('pointerdown', press);
  addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return; fingers.set(e.pointerId, [e.clientX, e.clientY]); if (!g || flat || fingers.size !== 2) return;
    const m = both(), o = camera.position, t = controls.target, Y = new THREE.Vector3(0, 1, 0);
    if (!g.kind) { // wait until it is clear which of the two it is
      const [a, b] = [...fingers].map(([id, p]) => { const q = g.starts.get(id) || p; return [p[0] - q[0], p[1] - q[1]]; }), up = q => Math.abs(q[1]) > 7 && Math.abs(q[1]) > 1.5 * Math.abs(q[0]);
      if (up(a) && up(b) && a[1] * b[1] > 0) g.kind = 'tilt'; else if (Math.abs(m.gap - g.from.gap) > 10 || Math.abs(m.way - g.from.way) > 0.12 || Math.hypot(m.x - g.from.x, m.y - g.from.y) > 18) g.kind = 'pinch'; else return;
      g.m = m; stage.classList.add('drag'); return;
    }
    if (g.kind === 'tilt') {
      const arm = o.clone().sub(t), was = Math.acos(clamp(arm.y / arm.length(), -1, 1)), tip = clamp(was - (m.y - g.m.y) * Math.PI / stage.clientHeight, 0.03, controls.maxPolarAngle) - was; o.copy(arm.applyAxisAngle(new THREE.Vector3(arm.z, 0, -arm.x).normalize(), tip).add(t));
    } else {
      const twist = Math.atan2(Math.sin(m.way - g.m.way), Math.cos(m.way - g.m.way)), d = o.distanceTo(t), k = clamp(g.m.gap / m.gap, controls.minDistance / d, controls.maxDistance / d);
      for (const v of [o, t]) v.sub(g.p).multiplyScalar(k).applyAxisAngle(Y, twist).add(g.p);
      const r = beam(m.x, m.y), down = (g.p.y - o.y) / r.direction.y; if (down > 0 && down < o.distanceTo(g.p) * 3) { const step = g.p.clone().sub(o).addScaledVector(r.direction, -down).setY(0); o.add(step); t.add(step); }
    }
    g.m = m; dirty = true;
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, clear);
}
let tapped = 0; // when a finger last tapped twice, so that the browser's own double click is not counted again
function doubleTap() {
  let down = null, last = null;
  addEventListener('pointerdown', e => { down = e.pointerType === 'touch' && fingers.size < 2 && !onMap && e.target.closest('#stage') ? { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp } : null; });
  addEventListener('pointerup', e => {
    if (!down || e.pointerId !== down.id || e.timeStamp - down.at > 260 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) { last = null; return; }
    if (last && e.timeStamp - last.at < 340 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 34) { last = null; tapped = performance.now(); $('info').hidden = true; zoomBy(-0.8, e.clientX, e.clientY); } else last = { x: e.clientX, y: e.clientY, at: e.timeStamp };
  });
}
function turnBy(angle) {                // the two turn buttons: a steady swing round the middle of the view
  const from = goal || { target: controls.target.clone(), pos: camera.position.clone() }, was = guided; setGuided(false); if (!goal && !was) reseat();
  const t = was ? controls.target.clone() : from.target, p = was ? camera.position.clone() : from.pos; goal = { target: t.clone(), pos: p.clone().sub(t).applyAxisAngle(new THREE.Vector3(0, 1, 0), angle).add(t) };
}
// what the story and play bar cover: a strip along the bottom, or on a phone held sideways a column at one side
function cover() {
  const s = $('stage').getBoundingClientRect(), d = $('dock').getBoundingClientRect(), side = d.width && d.width < s.width * 0.7; if (!side) return { low: d.height, x0: 0, x1: s.width };
  return d.left - s.left < s.right - d.right ? { low: 0, x0: d.right - s.left, x1: s.width } : { low: 0, x0: 0, x1: d.left - s.left };
}
function aim() {                        // put the subject in the part of the window that the panels leave free
  const W = $('stage').clientWidth, H = $('stage').clientHeight, { low, x0, x1 } = cover();
  document.documentElement.style.setProperty('--dock', low + 'px');
  camera.setViewOffset(W, H, (W - x0 - x1) / 2, low / 2 - Math.min(40, H * 0.05), W, H); dirty = true;
}
function moveCamera(dt) {
  applyZoom(dt);
  if (guided && cine && cinema) return film(dt);
  if (guided) goal = shot(withTroops(B.phases[phaseNow].camera));
  if (!goal) return;
  // swing round the target rather than cutting straight across it
  const k = calm ? 1 : 1 - Math.exp(-dt * 1.6), from = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target)), to = new THREE.Spherical().setFromVector3(goal.pos.clone().sub(goal.target));
  const dth = ((to.theta - from.theta + 3 * Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  if (Math.abs(dth) + Math.abs(to.phi - from.phi) < 0.002 && Math.abs(to.radius - from.radius) < 2 && controls.target.distanceTo(goal.target) < 2) { if (!guided) goal = null; return; }
  controls.target.lerp(goal.target, k);
  camera.position.setFromSpherical(new THREE.Spherical(lerp(from.radius, to.radius, k), lerp(from.phi, to.phi, k), from.theta + dth * k)).add(controls.target); dirty = true;
}

// ---------- the flat plan, and the small overview beside the 3D view ----------
const pxPerM = d => $('stage').clientHeight / (2 * Math.tan(camera.fov * RAD / 2) * d); // at distance d
let flatGoal = null;
function fitFlat(all) {                  // the whole battle in the part of the window that the panels leave free
  const W = $('stage').clientWidth, H = $('stage').clientHeight, free = cover(), low = H - free.low, bare = document.body.classList.contains('bare'), card = $('bar'), flip = $('tools').offsetLeft < W / 2, left = free.x0 + (flip ? 78 : 10), right = free.x1 - (flip ? 10 : 78), p = B.phases[phaseNow], from = mins(p.start), to = mins(p.end);
  const areas = bare ? [[left, 10, right, low]] : [[left, card.offsetTop + card.offsetHeight + 8, right, low], flip ? [left, 10, card.offsetLeft - 8, low] : [card.offsetLeft + card.offsetWidth + 8, 10, right, low]];
  return areas.filter(a => a[2] - a[0] > 120).map(([x0, y0, x1, y1]) => { const v = plan.fit(x1 - x0, Math.max(80, y1 - y0 - 34), from, to, PHONE ? 34 : 66, !all); return { k: v.k, r: v.r - ((x0 + x1) / 2 - W / 2) / v.k, f: v.f + ((y0 + y1) / 2 + 12 - H / 2) / v.k }; }).reduce((a, b) => b.k > a.k * 1.25 ? b : a); // the wide part below the card, unless the part beside it shows the battle much larger
}
function zoomFlat(amount, cx, cy) {
  setGuided(false); const v = flatGoal || flatView, b = $('stage').getBoundingClientRect(), x = cx == null ? 0 : cx - b.left - b.width / 2, y = cx == null ? 0 : cy - b.top - b.height / 2, k = clamp(v.k * Math.exp(-amount), 0.03, 3);
  flatGoal = { k, r: v.r + x / v.k - x / k, f: v.f - y / v.k + y / k }; dirty = true;
}
function glideFlat(dt) {
  if (guided) flatGoal = fitFlat(); if (!flatGoal) return; if (!flatView) flatView = flatGoal;
  const q = calm ? 1 : 1 - Math.exp(-dt * (guided ? 3 : 14)), v = flatView, k = v.k * Math.pow(flatGoal.k / v.k, q), still = Math.abs(flatGoal.k / v.k - 1) < 0.002 && Math.hypot(flatGoal.r - v.r, flatGoal.f - v.f) * v.k < 0.4;
  if (still) { if (!guided) flatGoal = null; return; }
  const m = Math.abs(flatGoal.k - v.k) > 1e-6 ? (1 / v.k - 1 / k) / (1 / v.k - 1 / flatGoal.k) : q; flatView = { k, r: lerp(v.r, flatGoal.r, m), f: lerp(v.f, flatGoal.f, m) }; dirty = true; // keeps the spot under the pointer in place
}
// The ground for the plan: the scene without armies, sky and smoke, seen from straight above, copied into the canvas g. The next 3D picture draws over it.
let above = null;
function photo(g, view, W, H, D) {
  above ||= new THREE.OrthographicCamera(-1, 1, 1, -1, 10, 16000); const w = W / view.k / 2, h = H / view.k / 2, [x, z] = plan.world(view.r, view.f), a = B.frame.bearing * RAD, F = scene.fog, { near, far } = F, hid = [];
  Object.assign(above, { left: -w, right: w, top: h, bottom: -h }); above.position.set(x, 9000, z); above.up.set(Math.sin(a), 0, -Math.cos(a)); above.lookAt(x, 0, z); above.updateProjectionMatrix(); F.near = 1e7; F.far = 2e7;
  for (const m of scene.children) if (!m.userData.ground && !m.isLight && m.visible) { m.visible = false; hid.push(m); }
  renderer.shadowMap.needsUpdate = true; renderer.render(scene, above); for (const m of hid) m.visible = true; F.near = near; F.far = far; renderer.shadowMap.needsUpdate = true; g.drawImage(renderer.domElement, 0, 0, W * D, H * D); photo.taken = true;
}
const airNow = () => ({ ...sky3, night, fog: mist });
function drawFlat() { document.body.classList.toggle('dark', night > 0.5); const { low, x1: W } = cover(), y = $('stage').clientHeight - low - 40, t = $('tools'), under = t.offsetWidth && t.offsetLeft > W / 2 && t.offsetTop + t.offsetHeight > y - 25; // in a low window the compass moves out from under the buttons
  shapes = plan.draw($('plan'), { ...flatView, phase: phaseNow, north: [under ? t.offsetLeft - 30 : W - 40, y] }, clockAt(sec), { air: airNow(), now: calm ? 0 : sec, sec, stamp: Math.floor(sec) }); }
function dragFlat() {                   // drag moves the plan, two fingers zoom it, a click opens the unit
  const on = new Map(), c = $('plan'); let from = null;
  const press = e => { if (!flat || e.button) return; on.set(e.pointerId, [e.clientX, e.clientY]); from = [e.clientX, e.clientY]; };
  c.addEventListener('pointerdown', press); $('tags').addEventListener('pointerdown', press);
  addEventListener('pointermove', e => {
    const was = on.get(e.pointerId); if (!flat || !was) return; if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) < (e.pointerType === 'touch' ? 8 : 4)) return;
    if (from) { from = null; try { c.setPointerCapture(e.pointerId); } catch {} $('stage').classList.add('drag'); setGuided(false); flatGoal = null; }
    const other = [...on].find(([id]) => id !== e.pointerId)?.[1], n = on.size, v = flatView;
    flatView = { k: v.k, r: v.r - (e.clientX - was[0]) / v.k / n, f: v.f + (e.clientY - was[1]) / v.k / n };
    if (other) { const gap = p => Math.hypot(p[0] - other[0], p[1] - other[1]); zoomFlat(-Math.log(gap([e.clientX, e.clientY]) / (gap(was) || 1)), (e.clientX + other[0]) / 2, (e.clientY + other[1]) / 2); flatView = flatGoal; flatGoal = null; }
    on.set(e.pointerId, [e.clientX, e.clientY]); dirty = true;
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (on.delete(e.pointerId) && !on.size) $('stage').classList.remove('drag'); });
  c.addEventListener('click', e => { if (!from) return; const b = c.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; const hit = shapes.findLast(({ body: P }) => { let q = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) q = !q; return q; }); if (hit) tags.find(t => t.u === hit.u).b.onclick(); });
}
function setFlat(on, quiet) {           // 2D or 3D, at the same moment and the same place
  if (on === flat && !quiet) return; flat = on; document.body.classList.toggle('flat', on); $('to3d').setAttribute('aria-pressed', !on); $('to2d').setAttribute('aria-pressed', on); cardFor();
  if (on) {
    zoomLeft = 0; const t = controls.target, [r, f] = plan.frame(t.x, t.z), { low, x0, x1 } = cover(), k = clamp(pxPerM(camera.position.distanceTo(t)), 0.03, 3);
    flatGoal = null; flatView = guided ? fitFlat() : { k, r: r - ((x0 + x1) / 2 - $('stage').clientWidth / 2) / k, f: f - low / 2 / k };
  } else if (!guided) {
    const t = controls.target, { low, x0, x1 } = cover(), [x, z] = plan.world(flatView.r + ((x0 + x1) / 2 - $('stage').clientWidth / 2) / flatView.k, flatView.f + low / 2 / flatView.k), arm = camera.position.clone().sub(t).setLength(clamp(pxPerM(1) / flatView.k, controls.minDistance * 2, controls.maxDistance));
    goal = null; t.set(clamp(x, -T.half, T.half), 0, clamp(z, -T.half, T.half)); t.y = groundY(t.x, t.z); camera.position.copy(t).add(arm); controls.update();
  }
  $('info').hidden = true; tags.forEach(t => t.w = 0); dirty = true; if (!quiet) try { localStorage.setItem('replayMode', on ? '2d' : '3d'); } catch {}
}
function drawOver() {                   // the overview: every unit, and the piece of ground that the 3D view shows
  const c = $('overmap'); if (flat || !c.offsetWidth) return;
  const p = B.phases[phaseNow], v = plan.fit(c.clientWidth, c.clientHeight, mins(B.phases[0].start), mins(B.phases[B.phases.length - 1].end), 6), t = controls.target, o = camera.position, reach = o.distanceTo(t) * 2.2; camera.updateMatrixWorld();
  const H = $('stage').clientHeight, y0 = -1 + 2 * cover().low / H, eye = [[-1, y0], [1, y0], [1, 0.75], [-1, 0.75]].map(([x, y]) => { ray.setFromCamera({ x, y }, camera); const d = ray.ray.direction, far = d.y < 0 ? Math.min(reach, (t.y - o.y) / d.y) : reach; return [o.x + d.x * far, o.z + d.z * far]; });
  overView = v; photo.taken = false; plan.draw(c, { ...v, phase: phaseNow }, clockAt(sec), { small: true, eye, air: airNow(), sec, stamp: Math.floor(sec / 12) }); if (photo.taken) renderer.render(scene, camera); // the small ground was drawn on the same canvas
}
let overView = null;
function useOver() {
  const c = $('overmap'); let held = false;
  const go = e => { const b = c.getBoundingClientRect(), [x, z] = plan.world(overView.r + (e.clientX - b.left - b.width / 2) / overView.k, overView.f - (e.clientY - b.top - b.height / 2) / overView.k), t = new THREE.Vector3(clamp(x, -T.half, T.half), 0, clamp(z, -T.half, T.half)); t.y = groundY(t.x, t.z); if (guided) reseat(); setGuided(false); zoomLeft = 0; goal = { target: t, pos: camera.position.clone().sub(controls.target).add(t) }; };
  c.onpointerdown = e => { held = true; c.setPointerCapture(e.pointerId); go(e); }; c.onpointermove = e => { if (held) go(e); }; c.onpointerup = c.onpointercancel = () => { held = false; };
}

// ---------- dust kicked up by moving feet and hooves, drifting on the wind ----------
const puffs = []; let puffNext = 0;
function buildDust() {
  const N = PHONE ? 420 : 900, geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); geo.setAttribute('puff', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  for (let i = 0; i < N; i++) puffs.push({ age: 9, life: 1, x: 0, y: 0, z: 0, size: 0 });
  dust = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { tint: { value: new THREE.Color('#e6cf9f') }, px: { value: 600 } },
    vertexShader: 'attribute vec3 puff; varying float a, w; uniform float px; void main(){ a = puff.y; w = puff.z; vec4 v = modelViewMatrix * vec4(position, 1.); gl_PointSize = min(puff.x * px / -v.z, 160.); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'uniform vec3 tint; varying float a, w; void main(){ float d = length(gl_PointCoord - .5) * 2.; float k = a * smoothstep(1., .0, d); if (k < .004) discard; gl_FragColor = vec4(w > 3.5 ? vec3(.8, .86, .3) : w > 2.5 ? mix(vec3(1., .97, .78), vec3(1., .55, .16), smoothstep(.15, .7, d)) : w > 1.5 ? vec3(.2, .185, .175) : mix(tint, vec3(.93, .93, .91), w), k); }' }));
  dust.frustumCulled = false; dust.visible = false; scene.add(dust);
}
function puff(x, y, z, more) { const p = puffs[puffNext = (puffNext + 1) % puffs.length]; Object.assign(p, { age: 0, smoke: 0, life: 1.5, size: 40, rise: 5, vx: 0, vz: 0, x, y, z }, more); }
// single events that the sources name: "effects" in the battle file (see README.md)
const rockets = [];
function buildEffects() {
  for (const e of B.effects || []) {
    e.t0 = mins(e.from); e.t1 = e.until ? mins(e.until) : e.t0 + 6; const [x, z] = T.world(e.r, e.f), [x1, z1] = T.world(e.r + 1, e.f), [x2, z2] = T.world(e.r, e.f + 1); e.spot = (a, b) => [x + a * (x1 - x) + b * (x2 - x), z + a * (z1 - z) + b * (z2 - z)]; const turn = (e.face || 0) * RAD; e.ahead = [Math.sin(turn) * (x1 - x) + Math.cos(turn) * (x2 - x), Math.sin(turn) * (z1 - z) + Math.cos(turn) * (z2 - z)];
    if (e.kind === 'searchlights') { // beams low over the ground, seen at night
      e.beams = new THREE.Group(); const n = e.count || 9, long = e.reach || 1500, g = new THREE.CylinderGeometry(long * 0.075, 5, long, 20, 10, true).translate(0, long / 2, 0), q = g.attributes.position, c = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) { const v = 0.075 * Math.max(0, 1 - q.getY(i) / long) ** 0.8; c.set([v, v * 0.98, v * 0.9], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
      const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }); for (let i = 0; i < n; i++) { const [a, b] = e.spot(((i + 0.5) / n - 0.5) * (e.width || 1500), 0), beam = new THREE.Mesh(g, m); beam.position.set(a, groundY(a, b) + 6, b); beam.rotation.set(Math.PI / 2 - (4 + 7 * hash(i)) * RAD, Math.atan2(e.ahead[0], e.ahead[1]) + (hash(i + 7) - 0.5) * 0.35, 0, 'YXZ'); e.beams.add(beam); } e.beams.visible = false; scene.add(e.beams); }
    if (e.kind === 'jets') { const [bx, bz] = e.to ? T.world(...e.to) : [x + e.ahead[0] * 90, z + e.ahead[1] * 90]; e.hole = new THREE.Mesh(new THREE.CircleGeometry((e.width || 80) * 0.75, 20).rotateX(-Math.PI / 2), new THREE.MeshPhongMaterial({ color: '#7a6238', shininess: 50, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); e.hole.position.set((x + bx) / 2, Math.max(groundY(bx, bz), groundY((x + bx) / 2, (z + bz) / 2)) + 1.2, (z + bz) / 2); e.hole.scale.set(0.8, 1, 0.8); e.hole.visible = false; scene.add(e.hole);
      const n = e.count || 4, l = Math.hypot(bx - x, bz - z) || 1, water = new THREE.MeshBasicMaterial({ color: '#e4eef0', transparent: true, opacity: 0.8 }); e.jets = new THREE.Group(); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * (e.width || 80) / n, sx = -(bz - z) / l * o, sz = (bx - x) / l * o, y0 = groundY(x, z) + 6, y1 = groundY(bx, bz) + 10; e.jets.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(x + sx * 0.7, y0, z + sz * 0.7), new THREE.Vector3((x + bx) / 2 + sx, Math.max(y0, y1) + l * 0.3, (z + bz) / 2 + sz), new THREE.Vector3(bx + sx, y1, bz + sz)), 14, 1.1, 5), water)); } e.jets.visible = false; scene.add(e.jets); }
    if (e.kind === 'mine') { const w = (e.width || 80) / 2; e.hole = new THREE.Mesh(new THREE.CircleGeometry(w, 24).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: '#4c3d2b', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); e.hole.position.set(x, groundY(x, z) + 1.5, z); e.hole.visible = false; scene.add(e.hole); }
  }
}
function showEffects(t) { trample(t); for (const e of B.effects || []) { if (e.beams) e.beams.visible = night > 0.25 && t >= e.t0 && t < e.t1; if (e.hole) e.hole.visible = t >= e.t0; if (e.jets) e.jets.visible = t >= e.t0 && t < e.t1; } }
function stepEffects(dt, t) {
  for (const e of B.effects || []) {
    if (t < e.t0) e.burst = 0; if (t < e.t0 || t >= e.t1) continue;
    const w = e.width || 300, d = e.depth || w / 3, on = e.unit && units.find(u => u.d.id === e.unit), any = () => { if (on) { const n = Math.min(on.n, e.count || 3), i = (e.few ||= [...on.stay.keys()].sort((p, q) => on.stay[p] - on.stay[q]).filter(q => on.died[q] > e.t1 || on.died[q] <= 0).slice(0, n))[Math.random() * e.few.length | 0] ?? 0, a = on.yaw[i] * RAD, k = (Math.random() - 0.5) * on.size[i] * 2.6; return [on.pos[i * 3] + Math.sin(a) * k, on.pos[i * 3 + 2] - Math.cos(a) * k]; } return e.spot((Math.random() - 0.5) * w, (Math.random() - 0.5) * d); }, at = more => { const [x, z] = any(); puff(x, groundY(x, z) + (more.up || 5), z, more); }, now = rate => Math.random() < rate * dt;
    if (e.kind === 'gas') { for (let k = 0; k < 2; k++) if (now(20)) at({ smoke: 4, life: 4 + Math.random() * 3, size: (0.7 + Math.random() * 0.6) * clamp(w / 12, 60, 300), rise: 1, up: 20 }); }
    else if (e.kind === 'smoke') { for (let k = 0; k < 3; k++) if (now(20)) at({ smoke: Math.random() < 0.7 ? 1 : 1.5, life: 4 + Math.random() * 4, size: (0.7 + Math.random() * 0.7) * clamp(w / 8, 60, 260), rise: 4, up: 16 }); }
    else if (e.kind === 'jets') { const [ax, az] = e.spot(0, 0), [bx, bz] = e.to ? T.world(...e.to) : [ax + e.ahead[0] * 90, az + e.ahead[1] * 90], y1 = groundY(bx, bz); for (let k = 0; k < 3; k++) if (now(20)) puff(bx + (Math.random() - 0.5) * w, y1 + 6 + Math.random() * 10, bz + (Math.random() - 0.5) * w * 0.7, { smoke: Math.random() < 0.6 ? 1 : 0, life: 0.8, size: 14 + Math.random() * 18, rise: 9 }); }
    else if (e.kind === 'searchlights') { if (on && e.beams) e.beams.children.forEach((m, i) => { e.few ||= [...on.stay.keys()].sort((p, q) => on.stay[p] - on.stay[q]); const q = e.few[i % Math.min(on.n, e.beams.children.length)] ?? 0; m.position.set(on.pos[q * 3], on.pos[q * 3 + 1] + 22, on.pos[q * 3 + 2]); }); }
    else if (e.kind === 'fire') { if (now(26)) at({ smoke: 3, life: 0.5 + Math.random() * 0.4, size: 14 + Math.random() * 14, rise: 12 }); if (now(16)) at({ smoke: on ? 2 : 1, life: 3 + Math.random() * 3, size: 60 + Math.random() * 50, rise: 12, up: 14 }); }
    else if (e.kind === 'steam') { if (now(5)) at({ smoke: 1, life: 2.5 + Math.random() * 2, size: 16 + Math.random() * 18, rise: 7 }); }
    else if (e.kind === 'flame') { for (let k = 0; k < 3; k++) if (now(30)) { const n = e.count || 4, [x, z] = e.spot((((Math.random() * n) | 0) + 0.5) / n * w - w / 2, 0), v = 90 + Math.random() * 40; puff(x, groundY(x, z) + 8, z, { smoke: Math.random() < 0.8 ? 3 : 2, life: 0.5 + Math.random() * 0.3, size: 16 + Math.random() * 16, rise: 3, vx: e.ahead[0] * v, vz: e.ahead[1] * v }); } }
    else if (e.kind === 'mine') { if ((e.burst = (e.burst || 0) + dt) < 1.6) for (let k = 0; k < 6; k++) { const [x, z] = e.spot(0, 0), a = Math.random() * 6.283, v = Math.random() * 26; puff(x + Math.cos(a) * w * 0.25, groundY(x, z) + 10, z + Math.sin(a) * w * 0.25, { smoke: e.burst < 0.15 ? 3 : Math.random() < 0.55 ? 2 : 0.2, life: 2 + Math.random() * 2.6, size: 90 + Math.random() * 130, rise: 50 + Math.random() * 190 * (1 - v / 40), vx: Math.cos(a) * v, vz: Math.sin(a) * v }); } }
    else if (e.kind === 'firepots') { if (now(e.count || 3) && rockets.length < 60) { const [x, z] = any(), [tx, tz] = e.to ? T.world(...e.to) : [x + e.ahead[0] * 300, z + e.ahead[1] * 300], off = () => (Math.random() - 0.5) * w * 0.8; rockets.push({ x, z, tx: tx + off(), tz: tz + off() * 0.3, k: 0, far: Math.hypot(tx - x, tz - z), pot: true }); } }
    else if (e.kind === 'rockets') { if (now(e.count || 8) && rockets.length < 60) { const [x, z] = any(), [tx, tz] = e.to ? T.world(...e.to) : [x + e.ahead[0] * 900, z + e.ahead[1] * 900], far = Math.hypot(tx - x, tz - z), off = () => (Math.random() - 0.5) * far * 0.2; rockets.push({ x, z, tx: tx + off(), tz: tz + off(), k: 0, far }); } }
  }
  for (let i = rockets.length - 1; i >= 0; i--) { const q = rockets[i]; q.k += dt * (q.pot ? 0.55 : Math.min(1.2, 700 / q.far)); const x = lerp(q.x, q.tx, q.k), z = lerp(q.z, q.tz, q.k), y = groundY(x, z) + 10 + Math.sin(Math.min(1, q.k) * Math.PI) * q.far * 0.22; if (q.k >= 1) { puff(x, y, z, { smoke: 3, life: 0.4, size: 60, rise: 10 }); puff(x, y + 8, z, { smoke: 2, life: 2, size: 55, rise: 16 }); rockets.splice(i, 1); } else if (q.pot) { puff(x, y + 6, z, { smoke: 3, life: 0.12, size: 20, rise: 0 }); if (Math.random() < 0.5) puff(x, y + 6, z, { smoke: 2, life: 0.7, size: 12, rise: 2 }); } else { const big = clamp(q.far / 45, 16, 40); puff(x, y, z, { smoke: 3, life: 0.2, size: big * 1.3, rise: 0 }); if (Math.random() < 0.6) puff(x, y, z, { smoke: 1, life: 1, size: big, rise: 2 }); } }
}
// bombs: they leave the aircraft while the target is below, fall, and throw up earth and smoke
const bombs = []; let bombMesh = null;
function dropBombs(dt) {
  const t = clockAt(sec);
  for (const u of units) if (u.bombs && !u.gone && u.fights.some(([a, b]) => t > a && t < b) && Math.random() < dt * 9 && bombs.length < 60) {
    const i = (Math.random() * u.n) | 0, c = u.companies.one[u.companyOf[i]]; if (u.down[i] || !(c?.over > 0.6)) continue; const [vx, vz] = T.world(c.vr, c.vf); bombs.push({ x: u.pos[i * 3], y: u.pos[i * 3 + 1] + u.up, z: u.pos[i * 3 + 2], vx: vx * 0.45, vy: 0, vz: vz * 0.45 });
  }
  if (!bombMesh) { if (!bombs.length) return; bombMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.9, 0.5, 7, 7), new THREE.MeshLambertMaterial({ color: '#33372f' }), 60); bombMesh.frustumCulled = false; scene.add(bombMesh); }
  const o = new THREE.Object3D(); for (let k = bombs.length - 1; k >= 0; k--) { const b = bombs[k]; b.vy -= 130 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; const y = groundY(b.x, b.z); if (b.y > y) continue; bombs.splice(k, 1);
    puff(b.x, y + 8, b.z, { smoke: 3, life: 0.45, size: 70, rise: 20 }); for (let q = 0; q < 3; q++) puff(b.x + (Math.random() - 0.5) * 24, y + 8 + q * 9, b.z + (Math.random() - 0.5) * 24, { smoke: q ? 2 : 0.2, life: 1.6 + Math.random() * 1.4, size: 45 + Math.random() * 30, rise: 14 + q * 10 }); }
  bombs.forEach((b, i) => { o.position.set(b.x, b.y, b.z); o.rotation.set(Math.atan2(Math.hypot(b.vx, b.vz), -b.vy), Math.atan2(b.vx, b.vz), 0, 'YXZ'); o.updateMatrix(); bombMesh.setMatrixAt(i, o.matrix); }); bombMesh.count = bombs.length; bombMesh.instanceMatrix.needsUpdate = true;
}
// a town that is destroyed step by step: "ruin" on the place gives the share of its houses that are down at each clock time
let flames = null;
function decay(t) {
  const F = []; for (const p of B.places) if (p.ruin && p.built?.length) {
    const K = p.ruinKeys ||= p.ruin.map(([a, b]) => [mins(a), b]), share = q => { let i = 1; while (i < K.length - 1 && K[i][0] < q) i++; const [a, b] = [K[i - 1], K[i] || K[i - 1]]; return lerp(a[1], b[1], clamp((q - a[0]) / (b[0] - a[0] || 1), 0, 1)); }, v = share(t), pace = (B.phases[phaseNow] && (mins(B.phases[phaseNow].end) - mins(B.phases[phaseNow].start)) / B.phases[phaseNow].play) || 1, hot = share(t - pace * 14); // what fell in the last seconds still burns
    p.down = v; p.fires = []; for (const h of p.built) { const k = clamp((v - h.at) / 0.02 + 1, 0, 1) * (v > 0 ? 1 : 0); if (k > 0.5 && h.at > hot - 0.02 && p.fires.length < 40) { p.fires.push([h.x, groundY(h.x, h.z), h.z]); } if (k !== h.k) { h.k = k; h.set(k); } }
    F.push(...p.fires);
  }
  if (!F.length && !flames) return; if (!flames) { const g = new THREE.ConeGeometry(4.5, 17, 7, 1, true).translate(0, 8, 0); flames = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), 160); flames.frustumCulled = false; scene.add(flames); }
  const o = new THREE.Object3D(), n = Math.min(160, F.length * 2); for (let i = 0; i < n; i++) { const [x, y, z] = F[i >> 1], j = sec * 7 + i * 1.9; o.position.set(x + (hash(i) - 0.5) * 16, y + 4, z + (hash(i + 0.5) - 0.5) * 14); o.rotation.set(Math.sin(j) * 0.16, j, Math.cos(j * 1.3) * 0.16); o.scale.set(0.8 + 0.3 * Math.sin(j * 1.7), 0.8 + 0.45 * Math.sin(j * 2.3), 0.8 + 0.3 * Math.cos(j)); o.updateMatrix(); flames.setMatrixAt(i, o.matrix); }
  flames.count = n; flames.instanceMatrix.needsUpdate = true;
}
function blowDust(dt) {
  if (dt && !flat) strikes.step(sec, dt, Figures.clock.value, camera, $('stage').clientHeight / (2 * Math.tan(camera.fov * RAD / 2)));
  if (!dust.visible || !dt) return;
  dust.material.uniforms.px.value = renderer.domElement.height / (2 * Math.tan(camera.fov * RAD / 2));
  for (let k = 0, made = 0; k < 160 && made < 9; k++) {
    const u = units[(Math.random() * units.length) | 0], i = (Math.random() * u.n) | 0, g = u.move[i * 4 + 1]; if (u.gone || u.down[i] || g < 0.55 || (u.how.machine && !u.how.dust) || bed && inRiver(u.pos[i * 3], u.pos[i * 3 + 2]) || B.land.water !== undefined && T.at(u.pos[i * 3], u.pos[i * 3 + 2]) <= T.water) continue;
    const p = puffs[puffNext = (puffNext + 1) % puffs.length]; made++;
    Object.assign(p, { age: 0, rise: 5, smoke: 0, life: 1 + Math.random(), x: u.pos[i * 3], y: u.pos[i * 3 + 1] + 3, z: u.pos[i * 3 + 2], size: (u.how.horse ? 30 : 18) * (0.6 + g * 0.5) });
  }
  for (const { b } of rubble) { const k = fallen(b, clockAt(sec)); if (k > 0 && k < 1) for (let q = 0; q < (k > 0.5 ? 4 : 2); q++) { const p = puffs[puffNext = (puffNext + 1) % puffs.length], a = (Math.random() * 2 - 1) * b.half; Object.assign(p, { age: 0, rise: 5, smoke: 0.4, life: 1.5 + Math.random() * 1.5, x: b.at.x + b.dir[0] * a, y: b.at.y + 6 + Math.random() * 10, z: b.at.z + b.dir[1] * a, size: 45 + 45 * k + Math.random() * 40 }); } } // dust of a falling wall
  stepEffects(dt, clockAt(sec)); dropBombs(dt); for (const p of B.places) if (p.fires?.length) for (let k = 0; k < 2; k++) if (Math.random() < dt * 14) { const [x, y, z] = p.fires[(Math.random() * p.fires.length) | 0]; puff(x, y + 14, z, { smoke: 2, life: 3 + Math.random() * 3, size: 60 + Math.random() * 50, rise: 26 }); } // burning houses
  const P = dust.geometry.attributes.position, Q = dust.geometry.attributes.puff;
  puffs.forEach((p, i) => { p.age += dt; const k = p.age / p.life; p.x += ((B.wind || [0, 0])[0] + (p.vx || 0)) * dt; p.z -= ((B.wind || [0, 0])[1] - (p.vz || 0)) * dt; p.y += (p.rise || 5) * dt; P.setXYZ(i, p.x, p.y, p.z); Q.setXYZ(i, p.size * (0.6 + 1.5 * k), k < 1 ? (p.smoke > 3.5 ? 0.75 : p.smoke > 2.5 ? 0.95 : p.smoke ? 0.62 : 0.34) * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.12)) : 0, p.smoke || 0); });
  P.needsUpdate = Q.needsUpdate = true;
}

// ---------- start ----------
function resize() { const s = $('stage'); renderer.setSize(s.clientWidth, s.clientHeight); camera.aspect = s.clientWidth / s.clientHeight; aim(); tags.forEach(t => t.w = 0); dirty = true; }
let last = 0;
function frame(now) {
  if (playing && now - last < 400) { slow = slow * 0.97 + (now - last) * 0.03; if (slow > 42) { slow = 16; const now = renderer.getPixelRatio(), less = [1.5, 1.25, 1].find(r => r < now - 0.01); if (less) { renderer.setPixelRatio(less); dirty = true; } else if (sun.castShadow) sun.castShadow = false; } } // ease off on slower computers
  requestAnimationFrame(frame); step(Math.min(0.1, (now - last) / 1000), now); last = now;
}
function step(dt, now) {
  if (playing) { Figures.clock.value += dt * Math.min(speed, 2); const want = sec + dt * speed, next = sound?.limit(sec, want) ?? want; setTime(next, next - sec); blowDust(dt); if (sec >= total) setPlaying(false); }
  sound?.tick({ sec, playing, phase: phaseNow, t: clockAt(sec), onMap, dist: flat ? pxPerM(1) / flatView.k : camera.position.distanceTo(controls.target) });
  if (flat && !onMap) { glideFlat(dt); if (dirty) { dirty = false; drawFlat(); placeTags(); } return; }
  moveCamera(dt); controls.update();
  if (dirty && !onMap) { dirty = false; const far = camera.position.distanceTo(controls.target); falls += dt; falling(sky3, camera, falls, renderer.domElement.height, night); scene.fog.near = lerp(far * 1.3 + 1500, far * 0.35, mist); scene.fog.far = lerp(far * 1.3 + 17000, far * 1.25 + 700, mist); sky.position.copy(camera.position); growGrass(); fillMeshes(); renderer.render(scene, camera); placeTags(); drawOver(); }
}
let cardFor = () => {};
// ---------- panels: each folds to its title, and one button hides them all. The choice is remembered under "panels", shared with the world map ----------
function panels(changed) {
  const read = () => { try { return JSON.parse(localStorage.getItem('panels')) || {}; } catch { return {}; } }, keep = (k, v) => { try { localStorage.setItem('panels', JSON.stringify({ ...read(), [k]: v })); } catch {} };
  const saved = read(), small = PHONE || innerWidth < 760;
  for (const [button, body, key, name, open] of [['foldbar', 'cardbody', 'replayCard', 'the armies', !small], ['foldcap', 'captext', 'replayStory', 'the story', true], ['foldmap', 'mbody', 'replayMap', 'the notes', !small], ['foldover', 'overmap', 'replayOverview', 'the overview', !small]]) {
    const b = $(button), set = on => { $(body).hidden = !on; b.setAttribute('aria-expanded', on); b.setAttribute('aria-label', `${on ? 'Hide' : 'Show'} ${name}`); b.title = b.getAttribute('aria-label'); changed(); };
    set(typeof saved[key] === 'boolean' ? saved[key] : open); b.onclick = () => { const on = $(body).hidden; set(on); keep(key, on); };
  }
  // the 2D plan needs the room: there the card starts folded unless the window is wide, and remembers its own state
  const card = on => { $('cardbody').hidden = !on; const b = $('foldbar'); b.setAttribute('aria-expanded', on); b.title = `${on ? 'Hide' : 'Show'} the armies`; b.setAttribute('aria-label', b.title); changed(); }, slot = () => flat ? 'replayCard2d' : 'replayCard';
  cardFor = () => { const v = read()[slot()]; card(typeof v === 'boolean' ? v : !PHONE && innerWidth >= (flat ? 1100 : 760)); };
  $('foldbar').onclick = () => { const on = $('cardbody').hidden; card(on); keep(slot(), on); };
  const bare = on => { document.body.classList.toggle('bare', on); $('bare').textContent = on ? 'Show' : 'Hide'; $('bare').setAttribute('aria-label', on ? 'Show panels' : 'Hide panels'); if (on) menu(false); changed(); };
  const menu = on => { $('menu').hidden = !on; $('more').setAttribute('aria-expanded', on); dirty = true; };
  $('bare').onclick = () => bare(!document.body.classList.contains('bare'));
  $('more').onclick = () => { if (document.body.classList.contains('bare')) bare(false); menu($('menu').hidden); };
  $('names').onclick = () => { const on = $('tags').style.display === 'none'; $('tags').style.display = on ? '' : 'none'; $('names').setAttribute('aria-pressed', on); if (!on) $('info').hidden = true; dirty = true; };
  addEventListener('pointerdown', e => { if (!$('menu').hidden && !e.target.closest('#menu, #more')) menu(false); }, true);
}
async function start() {
  await window.lang?.ready; addEventListener('language', () => window.explorer?.relabel()); // lang/lang.js translates what is on the page
  if (self !== top) { $('all').hidden = true; $('back').hidden = false; $('back').onclick = () => parent.postMessage({ type: 'back-to-map' }, '*'); } // inside the battle directory
  const list = await getJSON('battles/index.json', 'Battle list'), want = location.hash.slice(1), entry = list.find(b => b.id === want) || list[0];
  if (list.length > 1 && self === top) { const s = $('battle'); s.hidden = false; for (const b of list) s.add(new Option(`${b.title}, ${b.year}`, b.id, false, b === entry)); s.onchange = () => { location.hash = s.value; }; }
  addEventListener('hashchange', () => { const id = location.hash.slice(1); if (id !== entry.id && list.some(b => b.id === id)) location.reload(); });
  B = await getJSON(entry.file, 'Battle data');
  EXAG = B.exaggeration || 3; $('title').textContent = B.title; $('where').textContent = B.locator.short; $('loadh').textContent = `Loading ${B.title}`;
  document.head.append(el('style', '', Object.entries(B.sides).map(([id, s]) => `.${id}{--side:${s.color}}#tags .${id}{background:${s.color}}`).join('')));
  Figures.add({ ...await getJSON('outfits.json', 'Clothing').catch(() => ({})), ...B.outfits });
  const terrain = typeof B.terrain === 'object' ? B.terrain : await getJSON(B.terrain, 'Terrain'); T = makeGround(terrain);
  $('loadp').textContent = 'Placing the armies'; await new Promise(r => setTimeout(r, 30));

  try { renderer = new THREE.WebGLRenderer({ antialias: true }); } catch { throw new Error('This browser has 3D graphics (WebGL) turned off, and the map needs it.'); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; THREE.ColorManagement.legacyMode = false;
  renderer.shadowMap.enabled = !PHONE && innerWidth > 600; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.type = THREE.PCFSoftShadowMap; $('stage').prepend(renderer.domElement);
  scene = new THREE.Scene(); scene.fog = new THREE.Fog('#fff', 9000, 24000);
  camera = new THREE.PerspectiveCamera(42, 1, 15, 120000);
  hemi = new THREE.HemisphereLight('#f4fbff', '#b59a6a', 0.6); sun = new THREE.DirectionalLight('#fff', 1); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -1700, right: 1700, top: 1700, bottom: -1700, near: 500, far: 9000 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.001; sun.shadow.normalBias = 2;
  scene.add(hemi, sun);
  sky = new THREE.Mesh(new THREE.SphereGeometry(50000, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { haze: { value: new THREE.Color() }, high: { value: new THREE.Color() }, cover: { value: 0 }, night: { value: 0 }, sunAt: { value: new THREE.Vector3() }, uT: Figures.clock },
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 haze, high, sunAt; uniform float uT, cover, night; varying vec3 v;' + NOISE + `
      void main(){ vec3 d = normalize(v); float h = max(d.y, 0.); vec3 c = mix(haze, high, smoothstep(0., .42, h));
      vec2 p = d.xz / (h + .09); float q = smoothstep(.5 - .42 * cover, .82 - .3 * cover, fbm(p * .9 + uT * .004)) * smoothstep(.02, .16, h); vec3 lit = mix(vec3(1., .98, .95), haze, cover * .75) * mix(.9 - .22 * cover, 1.08, fbm(p * 2.3)); c = mix(c, lit * (1. - .8 * night), q * .8);
      vec3 s3 = floor(d * 260.); float st = fract(sin(dot(s3, vec3(12.9898, 78.233, 37.719))) * 43758.5453); c += step(.9975, st) * night * (1. - cover) * smoothstep(.03, .25, h) * .7;
      float s = max(dot(d, normalize(sunAt)), 0.); c += mix(vec3(1., .85, .6), vec3(.75, .85, 1.), night) * (pow(s, 12.) * .12 * (1. - .7 * night) + pow(s, 900.) * 1.5) * (1. - cover); gl_FragColor = vec4(c, 1.);
      #include <encodings_fragment>
      }` }));
  sky.renderOrder = -1; sky.frustumCulled = false; scene.add(sky);
  GROUND.haze.value = new THREE.Color(); weather = window.makeWeather({ B, mins }); falling = window.makeFalling(scene, B.wind || [6, 4]);
  { const y = +(String(B.title).match(/(\d+)(?!.*\d)/) || [])[1] || 1800; B.year = y; B.pace = [y < 1650 ? 2.6 : y < 1860 ? 1.6 : 1, y < 1700 ? 1.6 : 1]; Figures.pace.value = y < 1650 ? 0.13 : y < 1860 ? 0.2 : 0.36; } // old guns were slow to load
  buildLand(); walls = window.makeWalls({ B, T, mins, stateAt, inSea }); if (walls.any) walls.sides(B.units.map(d => ({ d, track: smoothTrack(d.track), up: d.kind === 'plane' }))); buildPlaces(); for (const m of scene.children) m.userData.ground = m !== sky && m !== tufts; march = window.makeMarch({ mins, stateAt, clockAt }); B.units.forEach(buildUnit); if (walls.any) for (const u of units) if (walls.mark(u)) guard(u); losses = window.makeLosses({ B, T, units, mins, stateAt, march, hash }); decks = window.makeDecks({ B, mins }); holes = window.makeDrowned({ B, T, units, mins, march, decks }).holes; window.oddLosses = losses.odd; plan = window.makePlan({ B, T, units, mins, stateAt, clockAt, march, losses, photo, walls, inSea }); buildTags(); buildDust(); buildEffects();

  renderer.domElement.addEventListener('webglcontextrestored', () => { dirty = true; }); // phones drop the picture of a page left in the background
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  Object.assign(controls, { enableDamping: !calm, dampingFactor: 0.12, minDistance: 45, maxDistance: 13000, maxPolarAngle: 86 * RAD, zoomSpeed: 1, screenSpacePanning: false, mouseButtons: { LEFT: -1, MIDDLE: -1, RIGHT: -1 }, touches: { ONE: -1, TWO: -1 } }); // dragGround does it all
  dragGround(renderer.domElement); touchGround(renderer.domElement); doubleTap(); dragFlat(); useOver();
  $('to3d').onclick = () => setFlat(false); $('to2d').onclick = () => setFlat(true);
  controls.addEventListener('start', () => { setGuided(false); reseat(); });
  controls.addEventListener('change', () => { // keep the target on the map and the camera above the ground
    const t = controls.target, x = clamp(t.x, -T.half, T.half) - t.x, z = clamp(t.z, -T.half, T.half) - t.z; t.x += x; t.z += z; camera.position.x += x; camera.position.z += z; // slide back, do not swing round
    camera.position.y = Math.max(camera.position.y, groundY(camera.position.x, camera.position.z) + 14); dirty = true;
  });

  for (const p of B.phases) { starts.push(total === 1 && !starts.length ? 0 : starts[starts.length - 1] + B.phases[starts.length - 1].play); }
  total = starts[starts.length - 1] + B.phases[B.phases.length - 1].play; $('scrub').max = total; window.makeTaken({ B, T, units, mins, stateAt, march, clockAt, total, walls }); for (const u of units) if (u.lost) { u.still = new Uint8Array(u.n); u.bareAt = u.bare.map((b, l) => b ? u.meshes.push(Figures.make(b.gun, u.look.reduce((a, v) => a + (v === l), 0))) - 1 : l); u.meshes.slice(u.d.look.length).flat().forEach(m => scene.add(m)); }
  gangs = window.makeGangs({ B, T, scene, units, stateAt, march, clockAt, total, groundY, walls, inSea, decks }); buildBreaks(); strikes = window.makeStrikes({ B, T, scene, units, losses, clockAt, total, groundY, few: PHONE, year: B.year, state: { puff } });
  cinema = window.makeCinema?.({ B, T, units, stateAt, clockAt, secAt, starts, total, groundY, mins, frame: plan.frame, breaks, holes: () => cracks, still: calm }) || null; $('cine').hidden = !cinema;
  sound = window.makeSound?.(B, { starts, total, bar: $('menu'), speed: () => speed }) || null;
  $('marks').replaceChildren(...B.phases.map((p, i) => { const b = el('button', '', p.title); b.style.flex = `${p.play} 1 0`; b.title = p.title; b.setAttribute('aria-label', p.title); b.onclick = () => { setTime(starts[i]); setPlaying(playing); }; return b; }));
  $('doubts').replaceChildren(...B.doubts.map(sureLine), ...airNotes(-1e9, 1e9));
  $('sources').replaceChildren(...B.sources.map(([name, why, url]) => { const li = el('li'), a = el('a', '', name); a.href = url; a.target = '_blank'; a.rel = 'noopener'; li.append(a, `. ${why}.`); return li; }));
  $('scale').textContent = `Each figure stands for about ${B.figure.men} men and is drawn about six times life size so you can see it. From far away fewer and larger figures are drawn, so the armies stay visible. In 2D every block stands for the same number, so more blocks means a larger army. Each group of blocks is as wide as the unit's front, and its depth follows from the number of blocks. Label colours tell the sides apart. ${B.dress} Distances on the ground are to scale. Heights are drawn ${EXAG} times taller. Fallen figures stay where they fell. How each company moves inside its unit, and the ground at the far edges, are drawn from imagination.`;
  $('clocknote').textContent = B.clockNote;

  $('play').onclick = () => setPlaying(!playing);
  $('scrub').oninput = e => { setTime(+e.target.value); setPlaying(playing && sec < total); };
  $('speed').onchange = e => { speed = +e.target.value; };
  $('views').addEventListener('click', () => { $('info').hidden = true; });
  $('follow').onclick = () => setGuided(true);
  $('guide').onclick = () => cine || !guided ? setCine(false) : setGuided(false);
  $('cine').onclick = () => { if (cine && guided) setCine(false); else setCine(true); };
  $('wide').onclick = () => { setGuided(false); if (flat) flatGoal = fitFlat(true); else goal = shot(overview('wide')); };
  $('top').onclick = () => { setGuided(false); goal = shot(overview('top')); };
  $('tleft').onclick = () => turnBy(-30 * RAD); $('tright').onclick = () => turnBy(30 * RAD);
  $('zin').onclick = () => onMap ? map.zoom(1.8) : zoomBy(-0.55); $('zout').onclick = () => onMap ? map.zoom(1 / 1.8) : zoomBy(0.55);
  // Wheel, trackpad scroll and pinch, anywhere over the picture, labels included. Pinches arrive as ctrl+wheel with small steps.
  const wheel = e => {
    e.preventDefault(); e.stopPropagation();
    const step = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1), a = clamp(step * (e.ctrlKey ? 0.011 : 0.0026), -0.5, 0.5);
    onMap ? map.zoom(Math.exp(-a * 1.3), e.clientX, e.clientY) : zoomBy(a, e.clientX, e.clientY);
  };
  for (const id of ['stage', 'map', 'tools', 'bar']) $(id).addEventListener('wheel', wheel, { passive: false, capture: true });
  $('stage').addEventListener('dblclick', e => { if (performance.now() - tapped > 700 && !e.target.closest('button')) zoomBy(-0.8, e.clientX, e.clientY); });
  $('how').onclick = () => { const open = $('psure').hidden; $('psure').hidden = !open; $('how').setAttribute('aria-expanded', open); dirty = true; };

  const links = await fetch('leaders.json').then(r => r.ok ? r.json() : {}).catch(() => ({})), wiki = v => { const url = typeof v === 'string' ? v : v?.[document.documentElement.lang] || v?.en; return /^https:\/\/[a-z-]+\.wikipedia\.org\//.test(url) ? url : null; }, named = name => { const link = links[`${B.id}:${name}`] || links[name], url = wiki(link); if (!url) return el('span', '', name); const a = el('a', '', name); a.href = url; addEventListener('language', () => { a.href = wiki(link); }); a.target = '_blank'; a.rel = 'noopener'; a.title = 'Read about this leader on Wikipedia'; return a; };
  // strength and losses of both sides, counted from the figures on the field
  const rows = Object.entries(B.sides).map(([id, side]) => {
    const mine = units.filter(u => u.d.side === id && u.d.kind !== 'cattle' && !u.d.extra), start = mine.reduce((a, u) => a + u.d.men, 0), row = el('div', id), left = el('b'), guess = !!B.numbers?.estimated?.includes(id), lost = el(guess ? 'button' : 'span', guess ? 'guess' : ''), cell = guess ? el('span') : lost, bar = el('i'), one = Math.max(...Object.values({ men: plan.worth.men || Math.max(...Object.values(plan.worth)) })), count = Math.max(1, Math.round(start / one)); bar.append(...Array.from({ length: count }, () => el('u')));
    row.append(el('strong', '', side.short), left, bar, cell, el('small')); if (guess) cell.append(lost); if (side.strengthNote) row.insertBefore(el('small', 'note', side.strengthNote), row.lastChild); (side.leaders || []).forEach((l, i) => { if (i) row.lastChild.append(', '); row.lastChild.append(named(l[0])); }); $('forces').append(row);
    if (guess) { const why = el('small', 'note', 'No source gives a number. This is an estimate.'); why.hidden = true; lost.type = 'button'; lost.setAttribute('aria-expanded', 'false'); cell.after(why); lost.onclick = e => { e.stopPropagation(); why.hidden = !why.hidden; lost.setAttribute('aria-expanded', !why.hidden); dirty = true; }; } // no source has a number for this side
    const few = start < 3000, men = n => (few ? Math.round(n) : Math.round(n / 100) * 100).toLocaleString('en'), st = []; // small forces are counted one by one, large ones to the nearest hundred
    return () => { const now = clockAt(sec), fell = Math.min(start, few ? mine.reduce((a, u) => a + Math.round(u.d.men * (1 - clamp(stateAt(u.track, now, st)[COL.alive], 0, 1))), 0) : mine.reduce((a, u) => a + u.fell * u.each, 0)); left.textContent = men(start - fell); if (side.countWord) left.append(el('em', '', ' ' + side.countWord)); lost.textContent = `${guess && fell ? 'about ' : ''}${men(fell)} ${side.countWord ? side.countWord + ' ' : ''}${B.lossWord || 'killed'}`; const up = (start - fell) / one; [...bar.children].forEach((b, i) => { const full = clamp(up - i, 0, 1); b.className = full >= 0.5 ? '' : 'gone'; }); };
  });
  // what one block stands for
  const things = { men: 'men', gun: 'guns', ship: 'ships', tank: 'tanks', plane: 'aircraft', elephant: 'elephants', cattle: 'cattle', chariot: 'chariots' }, single = { gun: 'gun', ship: 'ship', tank: 'tank', plane: 'aircraft', elephant: 'elephant', chariot: 'chariot' }, line = Object.entries(plan.worth).map(([k, n]) => `${n.toLocaleString('en')} ${n === 1 ? single[k] || 'man' : things[k]}`);
  const foot = el('p', 'unit'), all = el('button', '', 'Numbers and leaders'); foot.append(el('span', '', `Each block is ${plan.worth.men ? line[Object.keys(plan.worth).indexOf('men')] : line[0]}`), all); $('forces').append(foot); $('unitkey').textContent = `Each block is ${line.join(' or ')}`; if (plan.lines) $('unitkey').append(el('br'), el('span', '', `Height lines every ${plan.lines} m`));
  tally = () => rows.forEach(f => f()); $('forces').onclick = e => { if (!e.target.closest('a')) $('numbers').showModal(); }; $('nshut').onclick = () => $('numbers').close(); $('numbers').onclick = e => { if (e.target === $('numbers')) $('numbers').close(); };
  const cell = (tag, t) => el(tag, '', t); for (const [i, line] of B.numbers.table.entries()) { const tr = el('tr'); line.forEach((t, c) => tr.append(cell(i && c ? 'td' : 'th', t))); $('ntable').append(tr); }
  $('nnote').textContent = B.numbers.note;
  for (const [id, side] of Object.entries(B.sides)) { const box = el('div', id), ul = el('ul'); box.append(el('h3', '', side.name), ul); for (const [name, role, fate] of side.leaders || []) { const li = el('li'); const who = el('strong'); who.append(named(name)); li.append(who, `, ${role}. ${fate}`); ul.append(li); } $('leaders').append(box); }

  // the map of where it happened
  const L = B.locator; $('mtitle').textContent = L.title; $('mtext').textContent = L.text; $('mnote').textContent = L.note;
  map = makeMap(L, B.frame, B.alternatives, () => showMap(false));
  const seeView = i => { const [, la, lo, z] = L.views[i]; map.go(la, lo, z); };
  $('mapviews').replaceChildren(...L.views.map(([name], i) => { const b = el('button', 'pill', name); b.onclick = () => seeView(i); return b; }));
  let first = true;
  function showMap(on) {
    onMap = on; if (on) setPlaying(false); $('info').hidden = true;
    for (const id of ['map', 'mapcap', 'mapviews']) $(id).hidden = !on;
    for (const id of ['dock', 'unitkey', 'to2d', 'to3d', 'over', 'views', 'tags', 'forces', 'sounds']) if ($(id)) $(id).hidden = on;
    $('tab3d').setAttribute('aria-pressed', !on); $('tabmap').setAttribute('aria-pressed', on);
    if (on) { map.draw(); if (first) { first = false; map.go(L.views[0][1], L.views[0][2], L.views[0][3] * 1.15); } } else resize();
  }
  $('tab3d').onclick = () => showMap(false); $('tabmap').onclick = () => showMap(true); $('open3d').onclick = () => showMap(false);
  panels(resize);
  $('about').onclick = () => $('sheet').showModal(); $('shut').onclick = () => $('sheet').close();
  $('sheet').onclick = e => { if (e.target === $('sheet')) $('sheet').close(); };
  addEventListener('keydown', e => {
    if ($('sheet').open || $('numbers').open || e.target.closest('select')) return;
    if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && !e.altKey) return $('bare').click(); if (e.key === 'Escape') { $('info').hidden = true; if (!$('menu').hidden) $('more').click(); return; }
    if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey && !e.altKey && !onMap && cinema) return $('cine').click();
    if (e.key === '+' || e.key === '=') return $('zin').click(); if (e.key === '-') return $('zout').click();
    if (onMap) return; if (e.key === '2' || e.key === '3') return setFlat(e.key === '2');
    if (e.code === 'Space' && !e.target.closest('button')) { e.preventDefault(); setPlaying(!playing); }
    if (e.target.id !== 'scrub' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { e.preventDefault(); setTime(sec + (e.key === 'ArrowRight' ? 3 : -3)); setPlaying(playing && sec < total); }
  });
  const ro = new ResizeObserver(resize); ro.observe($('stage')); ro.observe($('dock')); resize(); setTime(0); let mode = null; try { mode = localStorage.getItem('replayMode'); } catch {}
  goal = shot(B.phases[0].camera); camera.position.copy(goal.pos); controls.target.copy(goal.target); controls.update();
  try { if (cinema && localStorage.getItem('replayCamera') === 'cinema') { cine = true; $('follow').textContent = 'Cinematic camera'; setGuided(true); } } catch {}
  if (mode === '2d') setFlat(true, true);
  $('load').hidden = true; document.fonts?.ready.then(() => { tags.forEach(t => t.w = 0); dirty = true; });
  window.explorer = { relabel() { tags.forEach(t => t.w = 0); map.relabel(); dirty = true; }, look(c) { setGuided(false); const g = shot(c); camera.position.copy(g.pos); controls.target.copy(g.target); controls.update(); dirty = true; step(0, 0); }, step, settle(quiet) { for (let i = 0; i < 60; i++) { if (flat) { glideFlat(0.1); continue; } applyZoom(0.1); moveCamera(0.1); controls.update(); } dirty = true; if (!quiet) step(0, 0); }, setTime, setPlaying, setFlat, get flat() { return flat && flatView; }, get map() { return map.state; }, get seen() { camera.updateMatrixWorld(); const low = -1 + 2 * cover().low / $('stage').clientHeight; return units.filter(u => { if (!u.shown) return false; for (let i = 0; i < u.n; i += Math.max(1, u.n >> 5)) { if (u.down[i]) continue; v3.set(u.pos[i * 3], u.pos[i * 3 + 1], u.pos[i * 3 + 2]).project(camera); if (v3.z < 1 && Math.abs(v3.x) < 0.95 && v3.y > low && v3.y < 0.95) return true; } return false; }).length; }, get places() { const RW = B.river?.width || 0; return B.places.map(p => ({ name: p.name, kind: p.kind, homes: p.homes?.length, wet: p.homes?.filter(q => T.at(q[0], q[1]) <= T.water || (RW && T.river.some((r, i) => i && segDist(q[0], q[1], T.river[i - 1], r) < RW * 0.72 + 9))).length, moved: p.stand && p.homes ? Math.round(Math.hypot(...T.world(p.r, p.f).map((n, i) => n - p.stand[i]))) : 0 })); }, get state() { return { sec, total, playing, guided, phase: phaseNow, camera: camera.position.toArray(), target: controls.target.toArray(), units: Object.fromEntries(units.map(u => [u.d.id, { mid: u.mid.toArray(), fallen: u.fell * u.each, gait: +(u.move.filter((v, i) => i % 4 === 1 && !u.down[i >> 2]).reduce((a, b) => a + b, 0) / Math.max(1, u.n - u.fell)).toFixed(2) }])) }; } };
  requestAnimationFrame(t => { last = t; frame(t); });
}
start().catch(e => { console.error(e); $('load').hidden = false; $('loadh').textContent = 'The map could not open'; $('loadp').textContent = e.message; });
}
