// Villages, towns, forts and bridges. The style follows from where and when the battle was fought; a place can override it with "style".
{
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// builds one shape out of coloured pieces: x along the front, z depth, y up, in metres
function kit() {
  const pos = [], col = [], c = new THREE.Color();
  const put = (g, color) => { const q = (g.index ? g.toNonIndexed() : g).attributes.position; c.set(color); for (let i = 0; i < q.count; i++) { pos.push(q.getX(i), q.getY(i), q.getZ(i)); col.push(c.r, c.g, c.b); } return k; };
  const tri = (list, color) => { c.set(color); for (const t of list) for (const p of t) { pos.push(...p); col.push(c.r, c.g, c.b); } return k; };
  const k = {
    box: (w, h, d, x, y, z, color) => put(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), color),
    tube: (r1, r2, h, x, y, z, color, n = 8) => put(new THREE.CylinderGeometry(r2, r1, h, n).translate(x, y + h / 2, z), color),
    dome: (r, x, y, z, color) => put(new THREE.SphereGeometry(r, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z), color),
    // a roof with its ridge along x; hip pulls the ends of the ridge in
    roof(w, h, d, x, y, z, color, hip = 0, wall) {
      const a = w / 2, b = d / 2, r = a - hip, P = (u, v, s) => [x + u, y + v, z + s], A = P(-a, 0, b), B = P(a, 0, b), C = P(a, 0, -b), D = P(-a, 0, -b), E = P(-r, h, 0), F = P(r, h, 0);
      tri([[A, B, F], [A, F, E], [C, D, E], [C, E, F], [D, A, B], [D, B, C]].map((t, i) => i > 3 ? [...t].reverse() : t), color); return tri([[B, C, F], [D, A, E]], hip ? color : wall || color);
    },
    done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return g; }
  };
  return k;
}
const DARK = '#3b3128';
const openings = (k, w, h, d, floors = 1, n = 2) => { k.box(3.4, 7, 0.6, w * 0.08, 0, d / 2, DARK).box(3.4, 7, 0.6, -w * 0.08, 0, -d / 2, DARK); for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(2.4, 3, 0.6, s * w * (0.24 + 0.17 * i / Math.max(1, n - 1)), 4.5 + f * (h / floors), d / 2, DARK).box(2.4, 3, 0.6, s * w * (0.24 + 0.17 * i / Math.max(1, n - 1)), 4.5 + f * (h / floors), -d / 2, DARK); return k; };
const gabled = (wall, roof, w = 28, h = 12, d = 18, rise = 11, floors = 1) => { const k = kit().box(w, h + 6, d, 0, -6, 0, wall); openings(k, w, h, d, floors); return k.roof(w + 1, rise, d + 4, 0, h - 0.8, 0, roof, 0, wall).box(3, rise * 0.75, 3, w * 0.3, h + rise * 0.4, 0, '#8d6f5c').done(); };
const flat = (wall, w, h, d) => { const k = kit().box(w, h + 6, d, 0, -6, 0, wall); openings(k, w, h, d); for (const s of [-1, 1]) k.box(w, 2, 1.4, 0, h, s * (d / 2 - 0.7), wall).box(1.4, 2, d, s * (w / 2 - 0.7), h, 0, wall); return k.box(w * 0.4, 7, d * 0.45, -w * 0.22, h, -d * 0.18, wall).done(); };
const tiled = (wall, roof, w, h, d) => { const k = kit().box(w + 3, 7, d + 3, 0, -5, 0, '#8f8a80').box(w, h, d, 0, 0, 0, wall); openings(k, w, h, d); return k.roof(w + 9, 4, d + 10, 0, h - 1, 0, roof, 5).roof(w + 1, 8, d - 2, 0, h + 1.6, 0, roof, 3, wall).done(); };
const block = (wall, w, h, d, floors) => { const k = kit().box(w, h + 6, d, 0, -6, 0, wall).box(w + 1, 1.6, d + 1, 0, h, 0, '#8b8680').box(5, 5, 5, w * 0.2, h, 0, '#7f7a74'); return openings(k, w, h, d, floors, 3).done(); };
const LAND = {                           // the building that everyone recognises
  church: () => gabledChurch('#e9e2d2', '#5e4a44'), stave: () => gabledChurch('#e4dccb', '#54585c'),
  temple: () => { const k = kit().box(52, 5, 30, 0, -2, 0, '#d9d0bc').box(34, 15, 16, 0, 3, 0, '#e8dfca'); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) k.tube(1.6, 1.4, 15, -21 + i * 7, 3, s * 12, '#f1ead9'); return k.box(48, 2.5, 28, 0, 18, 0, '#e8dfca').roof(50, 7, 29, 0, 20.5, 0, '#b5694a', 0, '#e8dfca').done(); },
  mosque: () => kit().box(38, 22, 34, 0, -6, 0, '#e3d3b0').box(24, 5, 24, 0, 16, 0, '#e3d3b0').dome(11.5, 0, 21, 0, '#8fb0a6').box(6, 10, 1, 0, 0, 17, DARK).tube(3, 2.4, 44, 23, -6, 13, '#eadcbd').tube(3.6, 3.6, 2, 23, 30, 13, '#d9c69d').tube(2.4, 0.2, 8, 23, 38, 13, '#8fb0a6').done(),
  ziggurat: () => kit().box(46, 12, 36, 0, -4, 0, '#c9ac7c').box(32, 9, 24, 0, 8, 0, '#cfb487').box(16, 9, 13, 0, 17, 0, '#d8c094').box(5, 7, 1, 0, 17, 6.6, DARK).done(),
  pagoda: () => { const k = kit().box(26, 6, 26, 0, -4, 0, '#8f8a80'); for (let i = 0; i < 4; i++) k.box(17 - i * 2.4, 10, 17 - i * 2.4, 0, 2 + i * 10, 0, '#a8432f').roof(27 - i * 3, 4, 27 - i * 3, 0, 10.5 + i * 10, 0, '#4a5350', 12 - i * 1.4); return k.tube(1, 0.2, 9, 0, 43, 0, '#b89a4a').done(); },
  pyramid: () => { const k = kit(); for (let i = 0; i < 5; i++) k.box(58 - i * 9, i ? 7 : 11, 58 - i * 9, 0, i ? i * 7 : -4, 0, i % 2 ? '#d8cdb4' : '#cabd9f'); for (const s of [-1, 1]) k.box(8, 9, 9, s * 6, 35, -3, s < 0 ? '#b5533c' : '#5b87a0'); for (let i = 0; i < 9; i++) k.box(14, 3.9 * (i + 1), 4, 0, 0, 34 - i * 3, '#e4dbc6'); return k.done(); },
  hall: () => gabled('#cdb894', '#8f7a4c', 46, 12, 20, 16), kraal: () => kit().tube(15, 15, 8, 0, -2, 0, '#8a6c45', 14).tube(18, 1, 17, 0, 6, 0, '#a98d56', 14).done(),
  works: () => { const k = kit().box(60, 18, 34, 0, -4, 0, '#a89a8a'); for (let i = 0; i < 4; i++) k.roof(34, 7, 15, 0, 0, 0, '#6d7072'); return kit().box(62, 20, 34, 0, -4, 0, '#a5806a').roof(63, 8, 18, 0, 16, 8.5, '#6d7072', 0, '#a5806a').roof(63, 8, 18, 0, 16, -8.5, '#6d7072', 0, '#a5806a').tube(3, 2.2, 42, 24, 0, -21, '#96654f').tube(3, 2.2, 42, 12, 0, -21, '#96654f').done(); }
};
function gabledChurch(wall, roof) { const k = kit().box(40, 24, 18, 4, -6, 0, wall); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(2.4, 8, 0.6, -8 + i * 8, 6, s * 9, DARK); return k.roof(41, 13, 21, 4, 17.4, 0, roof, 0, wall).box(13, 42, 13, -21, -6, 0, wall).box(0.6, 8, 5, -27.6, 0, 0, DARK).tube(9, 0.2, 22, -21, 36, 0, roof, 4).done(); }
const STYLES = {                         // two or three houses, the landmark, the roof colour on the plan
  europe: { homes: () => [gabled('#e6dcc6', '#7c4334'), gabled('#d9ccb0', '#8a6f45', 32, 10, 18, 14), gabled('#efe7d6', '#8a5140', 24, 17, 18, 11, 2)], mark: 'church', roof: '#9a4f38' },
  thatch: { homes: () => [gabled('#c9b48c', '#9c8350', 30, 8, 18, 14), gabled('#bfa67a', '#8f774a', 24, 8, 16, 13)], mark: 'hall', roof: '#8f774a' },
  roman: { homes: () => [gabled('#eadfc8', '#a3583f', 28, 12, 20, 6), gabled('#e3d2b2', '#a9664a', 24, 15, 20, 6, 2)], mark: 'temple', roof: '#b9694a' },
  south: { homes: () => [gabled('#efe6d2', '#a55c42', 28, 13, 20, 7), gabled('#e8d9bb', '#9a543c', 24, 18, 18, 6, 2)], mark: 'church', roof: '#b26346' },
  desert: { homes: () => [flat('#d8bd8d', 24, 13, 22), flat('#cfb180', 28, 10, 20), flat('#e2cba0', 20, 18, 20)], mark: 'mosque', roof: '#b8935c' },
  ancient: { homes: () => [flat('#d3b684', 24, 12, 22), flat('#c9a974', 28, 10, 20)], mark: 'ziggurat', roof: '#b08b55' },
  asia: { homes: () => [tiled('#e4d8c0', '#4d5557', 26, 11, 17), tiled('#cbb28a', '#5a5a52', 22, 10, 16)], mark: 'pagoda', roof: '#4d5557' },
  africa: { homes: () => [kit().tube(9, 9, 8, 0, -2, 0, '#9a7a4e', 12).tube(12, 0.6, 12, 0, 6, 0, '#a98d56', 12).box(3, 5, 1, 0, 0, 9, DARK).done()], mark: 'kraal', roof: '#8f7442' },
  aztec: { homes: () => [flat('#eee6d4', 24, 11, 22), flat('#e3d5b8', 20, 11, 20)], mark: 'pyramid', roof: '#d9cba9' },
  modern: { homes: () => [block('#cfc4b2', 28, 34, 20, 4), block('#bda893', 34, 26, 20, 3), gabled('#d9cbb4', '#8b5442', 28, 19, 19, 9, 2)], mark: 'church', roof: '#8d7f72' }
};
// the landmark only where and when there were such buildings
const yearOf = B => { const m = String(B.title).match(/(\d+)(?!.*\d)( BC)?/); return m ? (m[2] ? -m[1] : +m[1]) : 1700; };
function markOf(B, name) {
  const y = yearOf(B), [lat, lon] = B.locator.at, m = STYLES[name].mark;
  if (lat > 5 && lat < 18 && lon > 34 && lon < 44) return y > 400 ? 'church' : null;       // Ethiopia
  if (m === 'ziggurat') return lon > 42 && lon < 52 && lat > 29 && lat < 37.5 && y < -300 ? m : null;
  if (m === 'mosque') return lon < 60 || y > 1190 ? m : null;
  if (m === 'pagoda') return y > (lon > 124 ? 600 : 300) ? m : null;
  if (m === 'temple') return y < 390 ? m : null;
  return m;
}
function styleOf(B, p) {
  if (STYLES[p.style || B.style]) return p.style || B.style;
  const year = yearOf(B), [lat, lon] = B.locator.at;
  if (lon < -30 && lon > -140) return year < 1535 ? (lat > 10 ? 'aztec' : 'ancient') : lat < 30 ? 'south' : p.kind === 'city' && year > 1900 ? 'modern' : 'europe';
  if (lon < -140 || year >= 1900 && p.kind === 'city') return 'modern';
  if (lon > 95) return lat < 19 && lon > 117 && year > 1560 ? 'south' : 'asia';
  if (lon > 26 && lat < 38.5 || lon > 60) return lat < 5 ? 'africa' : year < 640 ? 'ancient' : 'desert';
  if (lat < 37.6 && year < 1900 && lon > -18 && lat < 36.5) return year < 640 ? 'roman' : 'desert';
  if (lat < 20) return 'africa';
  if (year < 450) return lat < 45.5 ? 'roman' : 'thatch';
  if (year < 1100 && lat > 46) return 'thatch';
  return lat < 45 ? 'south' : 'europe';
}
// T.river and T.water say where nothing can be built. Leaves on each place the houses it got, for the plan: [x, z, front, depth, angle, landmark]
window.buildTowns = ({ B, T, scene, groundY, clamp }) => {
  const RW = B.river?.width || 0, river = T.river || [], bank = RW * 0.85 + 20, made = {};
  const toRiver = (x, z) => { let d = 1e9; for (let q = 1; q < river.length; q++) { const [ax, az] = river[q - 1], [bx, bz] = river[q], dx = bx - ax, dz = bz - az, k = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); d = Math.min(d, Math.hypot(x - ax - k * dx, z - az - k * dz)); } return d; };
  const dry = (x, z, r = 18) => Math.abs(x) < T.half - 20 && Math.abs(z) < T.half - 20 && [[0, 0], [r, r], [r, -r], [-r, r], [-r, -r]].every(([a, b]) => T.at(x + a, z + b) > T.water + 0.4) && (!RW || toRiver(x, z) > (r ? bank : RW * 0.72));
  const add = (key, make, x, z, angle, size, tone) => (made[key] ||= { make, at: [] }).at.push([x, z, angle, size, tone]);
  B.places.forEach((p, n) => {
    if (p.kind !== 'town' && p.kind !== 'city') return;
    const name = styleOf(B, p), S = STYLES[name], usual = markOf(B, name), city = p.kind === 'city', seed = n * 31 + String(p.name).length * 7, [x0, z0] = T.world(p.r, p.f), sq = T.world(0, 1), big = p.size || (city ? 840 : 230), few = p.count;
    const A = big / 2, C = A * (city ? 0.82 : 0.72), tight = Math.max(1, Math.sqrt(4 * A * C * 0.78 / (37 * 52) / 230)), dx = 37 * tight, dz = 52 * tight, way = hash(seed) * Math.PI, cs = Math.cos(way), sn = Math.sin(way), spots = [];
    // houses stand in pairs of rows, facing the lane between them
    if (few) for (let i = 0; i < few; i++) spots.push([(i - (few - 1) / 2) * 40, 0, i % 2 ? Math.PI : 0]);
    else for (let j = -Math.ceil(C / dz); j <= C / dz; j++) for (let i = -Math.ceil(A / dx); i <= A / dx; i++) { const q = seed + i * 17.3 + j * 91.7, u = (i + (j % 2 ? 0.5 : 0)) * dx + (hash(q) - 0.5) * 9, v = j * dz + (j & 1 ? -5 : 5) + (hash(q + 3) - 0.5) * 7 + (city ? 0 : Math.sin(u / 60 + seed) * 8), e = Math.hypot(u / A, v / C); if (e > 1 || hash(q + 5) < (city ? 0.08 : 0.12) + 0.4 * Math.max(0, e - 0.7)) continue; spots.push([u, v, (j & 1 ? 0 : Math.PI) + (hash(q + 7) - 0.5) * 0.25]); }
    const place = (x, z) => spots.map(([u, v, a]) => [x + u * cs - v * sn, z + u * sn + v * cs, a - way]);
    // a village by the water moves a little, up to 200 m, to stand on dry ground; a city just stops at the shore
    let best = place(x0, z0).filter(q => dry(q[0], q[1])), at = [x0, z0]; const far = best.length ? (city ? 0 : 200) : 500;
    for (let r = 20; r <= far && best.length < spots.length * 0.94; r += 20) for (let k = 0; k < 12; k++) { const x = x0 + Math.cos(k * 0.5236) * r, z = z0 + Math.sin(k * 0.5236) * r, got = place(x, z).filter(q => dry(q[0], q[1])); if (got.length > best.length * 1.08 + 0.5) { best = got; at = [x, z]; } }
    if (!best.length) { p.homes = []; return; }
    // the landmark takes the place of the houses nearest the middle
    const kind = p.landmark === undefined ? (few ? null : usual === 'mosque' || usual === 'church' || hash(seed + 2) < 0.6 || city ? usual : null) : LAND[p.landmark] ? p.landmark : null, marks = [];
    if (kind) for (let i = 0; i < (city ? 3 : 1); i++) { const goal = i ? [at[0] + Math.cos(i * 2.4 + seed) * A * 0.5, at[1] + Math.sin(i * 2.4 + seed) * C * 0.5] : at, near = [...best].filter(q => dry(q[0], q[1], 30)).sort((a, b) => Math.hypot(a[0] - goal[0], a[1] - goal[1]) - Math.hypot(b[0] - goal[0], b[1] - goal[1]))[0]; if (!near || marks.some(m => Math.hypot(m[0] - near[0], m[1] - near[1]) < 120)) continue; marks.push(near); best = best.filter(q => Math.hypot(q[0] - near[0], q[1] - near[1]) > (kind === 'pyramid' ? 52 : 40)); }
    const homes = S.homes.length;
    best.forEach(([x, z, a], i) => { const v = (hash(i * 3.3 + seed) * homes) | 0; add(`${name}${v}`, () => (S.made ||= S.homes())[v], x, z, a, 0.88 + 0.26 * hash(i * 5.1 + seed), 0.84 + 0.3 * hash(i * 7.7 + seed)); });
    marks.forEach(([x, z, a]) => add(kind, LAND[kind], x, z, a, p.landmark || city ? 1.25 : 1, 1));
    p.homes = [...best.map(q => [q[0], q[1], 28, 19, q[2]]), ...marks.map(q => [q[0], q[1], 44, 22, q[2], true])]; p.roof = S.roof; p.stand = at;
  });
  // a bridge crosses the river at the point nearest to its place
  for (const p of B.places) if (p.kind === 'bridge') {
    let [x, z] = T.world(p.r, p.f), a = (B.frame.bearing + (p.turn || 0)) * Math.PI / 180, len = p.length || 120;
    if (river.length > 1) { let d = 1e9, q = 1; river.forEach(([rx, rz], i) => { const e = Math.hypot(rx - x, rz - z); if (i && e < d) { d = e; q = i; } }); [x, z] = river[q]; const u = [river[q][0] - river[q - 1][0], river[q][1] - river[q - 1][1]]; a = Math.atan2(u[1], -u[0]) + Math.PI; a = Math.atan2(-u[1], u[0]) + Math.PI / 2; len = p.length || RW * 1.44 + 50; }
    const stone = p.style !== 'wood', k = kit(), color = stone ? '#b9ab90' : '#8a6c48', arches = Math.max(2, Math.round(len / 34)); k.box(len, 3, 22, 0, -0.6, 0, color).box(len, 5, 1.6, 0, 1, 10.4, color).box(len, 5, 1.6, 0, 1, -10.4, color); for (let i = 1; i < arches; i++) k.box(stone ? 7 : 2.5, 26, 20, (i / arches - 0.5) * len, -26, 0, stone ? '#a3967c' : '#6f5638');
    const m = new THREE.Mesh(k.done(), new THREE.MeshLambertMaterial({ vertexColors: true })), ends = [-1, 1].map(s => groundY(x + Math.cos(a) * s * len / 2, z - Math.sin(a) * s * len / 2)); m.position.set(x, Math.max(...ends) + 0.5, z); m.rotation.y = a; m.castShadow = m.receiveShadow = true; scene.add(m); p.deck = [x, z, len, 22, a]; p.stand = [x, z];
  }
  const o = new THREE.Object3D(), c = new THREE.Color(), paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const { make, at } of Object.values(made)) {
    const m = new THREE.InstancedMesh(make(), paint, at.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    at.forEach(([x, z, a, size, tone], i) => { o.position.set(x, groundY(x, z), z); o.rotation.set(0, a, 0); o.scale.setScalar(size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(tone)); }); scene.add(m);
  }
  return { dry };
};
}
