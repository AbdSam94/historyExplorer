// Villages, towns, forts and bridges. The style follows from where and when the battle was fought; a place can override it with "style".
{
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// builds one shape out of coloured pieces: x along the front, z depth, y up, in metres
function kit() {
  const pos = [], col = [], c = new THREE.Color();
  const put = (g, color) => { const q = (g.index ? g.toNonIndexed() : g).attributes.position; c.set(color); for (let i = 0; i < q.count; i++) { pos.push(q.getX(i), q.getY(i), q.getZ(i)); col.push(c.r, c.g, c.b); } return k; };
  const tri = (list, color) => { c.set(color); for (const t of list) for (const p of t) { pos.push(...p); col.push(c.r, c.g, c.b); } return k; };
  const k = {
    put,
    pole(a, b, r, color) { const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), g = new THREE.CylinderGeometry(r * 0.7, r, way.length(), 5).translate(0, way.length() / 2, 0); return put(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize())).translate(...a), color); },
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
// Tents, two to three times the height of a man. color is the colour of the side, or null.
const flag = (k, y, color) => k.pole([0, 0, 0], [0, y, 0], 0.5, '#5a4632').box(8, 4.5, 0.5, 4.2, y - 4.6, 0, color || '#a8763a');
const TENTS = {
  tipi: () => { const k = kit().tube(10.5, 3.6, 17, 0, -1, 0, '#e3d2ab', 11).tube(3.6, 1.4, 6, 0, 16, 0, '#8a6a4a', 11).box(4, 7, 1, 0, 0, 8.6, DARK); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4; k.pole([Math.cos(a) * 1.4, 19, Math.sin(a) * 1.4], [-Math.cos(a) * 4, 31, -Math.sin(a) * 4], 0.45, '#6b4f33'); } return k.done(); },
  yurt: () => kit().tube(11, 11, 9.5, 0, -1.5, 0, '#ece6d6', 14).tube(12, 3, 6, 0, 8, 0, '#f5f0e4', 14).tube(3, 2.6, 1.4, 0, 14, 0, '#a5703f', 10).tube(11.25, 11.25, 1.2, 0, 6, 0, '#a5703f', 14).box(5, 7, 1, 0, 0, 10.9, '#8c4a2c').done(),
  ridge: () => kit().box(24, 4, 17, 0, -1.5, 0, '#c2ab7f').roof(27, 14, 21, 0, 2.2, 0, '#d9c79f', 0, '#b79c6d').box(0.8, 10, 5, 13.2, 0, 0, DARK).pole([14, 0, 0], [14, 18.5, 0], 0.5, '#6b4f33').done(),
  desert: () => kit().roof(40, 11, 24, 0, 3, 0, '#4f4037', 9).box(36, 4.5, 1, 0, -1, -11, '#6b584a').box(1, 4.5, 20, -18, -1, 0, '#6b584a').box(1, 4.5, 20, 18, -1, 0, '#6b584a').box(34, 0.6, 18, 0, 0, 0, '#8d3f30').done(),
  pavilion: color => flag(kit().tube(9.5, 9.5, 11, 0, -1.5, 0, '#f0e8d6', 10).tube(12.5, 1, 13, 0, 9, 0, color || '#c79a52', 10).tube(12.6, 12.6, 1.6, 0, 7.8, 0, '#f0e8d6', 10).box(4.5, 8, 1, 0, 0, 9.4, DARK), 30, color).done(),
  bell: () => kit().tube(10, 10, 4, 0, -1.5, 0, '#ddd6c4', 14).tube(10.6, 0.5, 17, 0, 2.4, 0, '#f2eee2', 14).box(4, 7, 1, 0, 0, 9, DARK).pole([0, 18, 0], [0, 22, 0], 0.5, '#6b4f33').done(),
  wagon: () => { const k = kit().box(24, 4, 11, 0, 4, 0, '#7d5c3a'); k.put(new THREE.CylinderGeometry(6.6, 6.6, 21, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2 + Math.PI / 2).translate(0, 8, 0), '#efe7d4'); for (const x of [-8, 8]) for (const z of [-6.4, 6.4]) k.put(new THREE.CylinderGeometry(4.2, 4.2, 1.2, 10).rotateX(Math.PI / 2).translate(x, 4.2, z), '#54402c'); return k.pole([12, 5, 0], [23, 2, 0], 0.6, '#54402c').done(); },
  huts: () => kit().box(20, 13, 15, 0, -5, 0, '#a5835a').roof(25, 10, 21, 0, 7.4, 0, '#8f7647', 3, '#a5835a').box(4, 7, 0.8, 0, 0, 7.6, DARK).done(),
  fire: () => kit().tube(4.5, 4.5, 0.8, 0, 0, 0, '#3a322b', 9).pole([-4, 0.6, 0], [4, 2.4, 0], 0.7, '#5a4030').pole([0, 0.6, -4], [0, 2.4, 4], 0.7, '#5a4030').tube(2, 0.2, 6, 0, 1, 0, '#f08a2c', 6).done(),
};
const openings = (k, w, h, d, floors = 1, n = 2) => { k.box(3.4, 7, 0.6, w * 0.08, 0, d / 2, DARK).box(3.4, 7, 0.6, -w * 0.08, 0, -d / 2, DARK); for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.box(2.4, 3, 0.6, s * w * (0.24 + 0.17 * i / Math.max(1, n - 1)), 4.5 + f * (h / floors), d / 2, DARK).box(2.4, 3, 0.6, s * w * (0.24 + 0.17 * i / Math.max(1, n - 1)), 4.5 + f * (h / floors), -d / 2, DARK); return k; };
const gabled = (wall, roof, w = 28, h = 12, d = 18, rise = 11, floors = 1, bare = false) => { const k = kit().box(w, h + 6, d, 0, -6, 0, wall); openings(k, w, h, d, floors); k.roof(w + 1, rise, d + 4, 0, h - 0.8, 0, roof, 0, wall); return bare ? k.done() : k.box(3, rise * 0.75, 3, w * 0.3, h + rise * 0.4, 0, '#8d6f5c').done(); };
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
  inca: () => kit().box(62, 9, 22, 0, -3, 0, '#a0947f').roof(64, 17, 27, 0, 5.4, 0, '#9c8350', 0, '#a0947f').box(4, 6, 0.8, -16, 0, 11.2, DARK).box(4, 6, 0.8, 0, 0, 11.2, DARK).box(4, 6, 0.8, 16, 0, 11.2, DARK).done(),
  keep: () => { const k = kit(); for (let i = 0; i < 4; i++) k.box(58 - i * 4, 4, 48 - i * 4, 0, -3 + i * 4, 0, '#8f8a80'); for (let i = 0; i < 3; i++) k.box(36 - i * 9, 11, 28 - i * 7, 0, 13 + i * 13, 0, '#f2ede0').box(36.6 - i * 9, 3.4, 28.6 - i * 7, 0, 13 + i * 13, 0, '#3b332b').roof(48 - i * 10, 6, 40 - i * 8, 0, 23 + i * 13, 0, '#4a5350', 12 - i * 2); return k.done(); }, // a Japanese castle of wood and white plaster
  hall: () => gabled('#cdb894', '#8f7a4c', 46, 12, 20, 16), kraal: () => kit().tube(15, 15, 8, 0, -2, 0, '#8a6c45', 14).tube(18, 1, 17, 0, 6, 0, '#a98d56', 14).done(),
  works: () => { const k = kit().box(60, 18, 34, 0, -4, 0, '#a89a8a'); for (let i = 0; i < 4; i++) k.roof(34, 7, 15, 0, 0, 0, '#6d7072'); return kit().box(62, 20, 34, 0, -4, 0, '#a5806a').roof(63, 8, 18, 0, 16, 8.5, '#6d7072', 0, '#a5806a').roof(63, 8, 18, 0, 16, -8.5, '#6d7072', 0, '#a5806a').tube(3, 2.2, 42, 24, 0, -21, '#96654f').tube(3, 2.2, 42, 12, 0, -21, '#96654f').done(); }
};
function gabledChurch(wall, roof) { const k = kit().box(40, 24, 18, 4, -6, 0, wall); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(2.4, 8, 0.6, -8 + i * 8, 6, s * 9, DARK); return k.roof(41, 13, 21, 4, 17.4, 0, roof, 0, wall).box(13, 42, 13, -21, -6, 0, wall).box(0.6, 8, 5, -27.6, 0, 0, DARK).tube(9, 0.2, 22, -21, 36, 0, roof, 4).done(); }
// what is left of a house: broken walls of different height, burnt inside, with rubble round them
const ruined = (v, tall) => {
  const k = kit(), h = tall ? 24 : 9, wall = ['#a89a86', '#94877a', '#b3a48c'][v], burnt = '#3a332e', r = i => Math.abs(Math.sin((i + v * 7.3) * 12.9898) * 43758.5453) % 1;
  for (let i = 0; i < 6; i++) { k.box(4.6, h * (0.2 + 0.8 * r(i)), 1.4, -11.5 + i * 4.6, 0, -9, i % 3 === 1 ? burnt : wall).box(4.6, h * (0.12 + 0.55 * r(i + 9)), 1.4, -11.5 + i * 4.6, 0, 9, i % 3 === 2 ? burnt : wall); }
  for (let i = 0; i < 4; i++) k.box(1.4, h * (0.25 + 0.75 * r(i + 20)), 4.4, -13, 0, -6.6 + i * 4.4, wall).box(1.4, h * (0.1 + 0.5 * r(i + 30)), 4.4, 13, 0, -6.6 + i * 4.4, i % 2 ? burnt : wall);
  k.box(25, 0.8, 17, 0, 0, 0, burnt); for (let i = 0; i < 16; i++) k.box(1.5 + 3 * r(i + 40), 0.8 + 2.4 * r(i + 60), 1.5 + 3 * r(i + 80), (r(i + 100) - 0.5) * 34, 0, (r(i + 120) - 0.5) * 27, i % 3 ? wall : '#6f665b'); return k.done();
};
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
  brick: { homes: () => [gabled('#b5705a', '#5e5550', 28, 24, 19, 8, 3), gabled('#d9c7a8', '#7c4334', 26, 19, 18, 9, 2), gabled('#a8624c', '#4f4a48', 32, 27, 20, 7, 3)], mark: 'church', roof: '#8a5a4a' }, // towns of about 1860 to 1925
  inca: { homes: () => [gabled('#a89c88', '#9c8350', 30, 9, 17, 14, 1, true), gabled('#b3a791', '#8f774a', 24, 9, 16, 13, 1, true)], mark: 'inca', roof: '#8f774a' },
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
function tentOf(B, p) {
  if (TENTS[p.style]) return p.style; const year = yearOf(B), [lat, lon] = B.locator.at, name = p.name || '';
  if (/shrine|village|stronghold|shelter|augustins|saint-loup|hikoshima|flaminia/i.test(name)) return 'huts';
  if (/wagon|baggage|families/i.test(name) && year < 1910) return 'wagon';
  if (lon < -60 && lat > 30 && year < 1900) return 'tipi';
  if (/mongol|genghis|attila|hungarian|seljuk|timur|brothers/i.test(name) && year < 1500) return 'yurt';
  if (year >= 1750) return 'bell'; if (year < 500 || lon > 95) return 'ridge';
  if (lat < 20 && lon < 25) return 'huts';
  return year < 1200 && lat < 38 ? 'desert' : 'pavilion';
}
function styleOf(B, p) {
  if (STYLES[p.style || B.style]) return p.style || B.style;
  const year = yearOf(B), [lat, lon] = B.locator.at;
  if (lon < -30 && lon > -140) return year < 1535 ? (lat > 10 ? 'aztec' : 'ancient') : lat < 30 ? 'south' : p.kind === 'city' && year > 1900 ? 'modern' : 'europe';
  if (lon < -140 || year >= 1930 && p.kind === 'city') return 'modern'; if (year >= 1900 && p.kind === 'city') return 'brick';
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
  const add = (key, make, x, z, angle, size, tone) => { const l = (made[key] ||= { make, at: [] }).at, e = [x, z, angle, size, tone]; l.push(e); e.home = () => ({ mesh: made[key].mesh, i: l.indexOf(e) }); return e; };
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
    const built = []; best.forEach(([x, z, a], i) => { const v = (hash(i * 3.3 + seed) * homes) | 0; built.push(add(`${name}${v}`, () => (S.made ||= S.homes())[v], x, z, a, 0.88 + 0.26 * hash(i * 5.1 + seed), 0.84 + 0.3 * hash(i * 7.7 + seed))); });
    marks.forEach(([x, z, a]) => built.push(add(kind, LAND[kind], x, z, a, p.landmark || city ? 1.25 : 1, 1)));
    if (p.ruin) { // every house has its turn: by chance, the middle rather sooner, the landmark late
      const tall = name === 'modern', turn = built.map((e, i) => [i >= best.length ? 0.8 : hash(i * 9.1 + seed) * 0.75 + 0.25 * Math.hypot(e[0] - at[0], e[1] - at[1]) / (A || 1), e]).sort((a, b) => a[0] - b[0]);
      p.built = turn.map(([, e], i) => ({ at: (i + 1) / turn.length, x: e[0], z: e[1], e, k: 0 })); p.rubble = p.built.map((h, i) => { h.r = add(`ruin${tall}${i % 3}`, () => ruined(i % 3, tall), h.x, h.z, h.e[2], h.e[3], 0.8 + 0.3 * hash(i * 1.3 + seed)); return h.r; });
    }
    p.homes = [...best.map(q => [q[0], q[1], 28, 19, q[2]]), ...marks.map(q => [q[0], q[1], 44, 22, q[2], true])]; p.roof = S.roof; p.stand = at; if (p.ruin) for (const h of p.built) h.home = built.indexOf(h.e);
  });
  // a camp: rows of tents with two streets and the commander's tent in the middle, a ring of wagons, or circles of tipis open to the east
  for (const p of B.places) if (p.kind === 'camp') {
    const name = tentOf(B, p), color = B.sides[p.side]?.color || null, s = (p.size || 320) / 2, seed = Math.abs(p.r * 3 + p.f) % 997, spots = [], face = -B.frame.bearing * Math.PI / 180, wide = name === 'desert' ? 46 : 36; p.tent = name; p.tents = []; p.solid = [];
    const put = (key, u, v, a, size) => { const [x, z] = T.world(p.r + u, p.f + v); if (!dry(x, z, 10)) return; spots.push([x, z]); const id = `tent-${key}-${color}`; add(id, () => TENTS[key](color), x, z, a, size, key === 'fire' ? 1 : 0.88 + 0.2 * hash(seed + u * 7 + v)); (p.pitched ||= []).push({ e: made[id], i: made[id].at.length - 1, x, z, a, size, fire: key === 'fire' }); if (key !== 'fire') { const [w, d] = { ridge: [27, 21], desert: [40, 24], wagon: [26, 13], huts: [25, 21] }[key] || [21, 21]; p.tents.push([x, z]); p.solid.push([x, z, w * size, d * size, a]); } };
    if (name === 'tipi' || name === 'yurt' || name === 'wagon') {
      for (const ring of name === 'wagon' ? [0.9] : [0.92, 0.64]) { const R = s * ring, n = Math.max(4, Math.floor(6.28 * R / (name === 'wagon' ? 40 : 35))); for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 6.283; if (name !== 'wagon' && Math.cos(a) > 0.955) continue; put(name, Math.cos(a) * R, Math.sin(a) * R, face + a + (name === 'wagon' ? Math.PI / 2 : -Math.PI / 2), 0.92 + 0.2 * hash(seed + i * 3.1 + ring)); } }
      if (name === 'wagon') for (const [u, v] of [[-0.35, 0.3], [0.35, 0.3], [-0.35, -0.3], [0.35, -0.3]]) put(yearOf(B) < 500 ? 'ridge' : 'pavilion', u * s, v * s, face, 0.9); else put(name, -0.1 * s, 0, face, 1.3);
      put('fire', 0.25 * s, 0.12 * s, 0, 1); put('fire', 0.1 * s, -0.3 * s, 0, 1);
    } else {
      const step = Math.max(wide, s * 0.27), n = Math.max(1, Math.floor(s * 0.86 / step)); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) if (i && j) put(name, i * step, j * step, face + (hash(seed + i * 9 + j) - 0.5) * 0.16 + (j > 0 ? Math.PI : 0), 0.95);
      put(name, 0, 0, face, 1.45); for (const [i, j] of [[1, 0], [-1, 0], [0, 1.4]]) put('fire', i * step, j * step, 0, 1);
    }
  }
  // a bridge crosses the river at the point nearest to its place
  for (const p of B.places) if (p.kind === 'bridge') {
    let [x, z] = T.world(p.r, p.f), a = (B.frame.bearing + (p.turn || 0)) * Math.PI / 180, len = p.length || 120;
    if (p.free) a = (90 - B.frame.bearing - (p.turn || 0)) * Math.PI / 180; // exactly at its r, f; "turn" is the direction in which it runs, like the heading of a unit
    else if (river.length > 1) { let d = 1e9, q = 1; river.forEach(([rx, rz], i) => { const e = Math.hypot(rx - x, rz - z); if (i && e < d) { d = e; q = i; } }); [x, z] = river[q]; const u = [river[q][0] - river[q - 1][0], river[q][1] - river[q - 1][1]]; a = Math.atan2(u[1], -u[0]) + Math.PI; a = Math.atan2(-u[1], u[0]) + Math.PI / 2; len = p.length || RW * 1.44 + 50; }
    const paintIt = k => new THREE.Mesh(k.done(), new THREE.MeshLambertMaterial({ vertexColors: true })), top = Math.max(...[-1, 1].map(s => groundY(x + Math.cos(a) * s * len / 2, z - Math.sin(a) * s * len / 2)));
    const place = (m, y) => { m.position.set(x, y, z); m.rotation.y = a; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    if (p.pontoon) { // a row of boats with planks across
      const k = kit(), boats = Math.max(3, Math.round(len / 13)), rnd = i => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1; k.box(len, 0.9, 9, 0, 1.6, 0, '#a98c62'); for (const s of [-1, 1]) k.box(len, 0.7, 0.7, 0, 2.6, s * 4.4, '#6f5638');
      for (let i = 0; i < Math.round(len / 3); i++) k.box(0.35, 0.25, 9, (i + 0.5) * 3 - len / 2, 2.2, 0, rnd(i) < 0.5 ? '#8a6c48' : '#7b603f'); for (let i = 0; i < boats; i++) { const u = ((i + 0.5) / boats - 0.5) * len; k.box(4.6, 2.6, 17, u, -0.6, 0, '#5d4630').box(3, 2, 4, u, -0.1, 10, '#6b5238').box(3, 2, 4, u, -0.1, -10, '#6b5238'); }
      p.things = [place(paintIt(k), groundY(x, z) + 0.4)]; p.deck = [x, z, len, 12, a]; p.floor = groundY(x, z) + 2.9; p.stand = [x, z]; p.boats = boats; if (!p.until) continue;
      const w = kit(); for (const s of [-1, 1]) w.box(len * 0.16, 0.9, 9, s * len * 0.42, 1.2, 0, '#a98c62').box(4.6, 2.6, 17, s * len * 0.38, -0.8, 0, '#5d4630'); p.stumps = place(paintIt(w), groundY(x, z) + 0.4); continue;
    }
    const stone = p.style !== 'wood', k = kit(), color = stone ? '#b9ab90' : '#8a6c48', arches = Math.max(2, Math.round(len / 34)); k.box(len, 3, 22, 0, -0.6, 0, color).box(len, 5, 1.6, 0, 1, 10.4, color).box(len, 5, 1.6, 0, 1, -10.4, color); for (let i = 1; i < arches; i++) k.box(stone ? 7 : 2.5, 26, 20, (i / arches - 0.5) * len, -26, 0, stone ? '#a3967c' : '#6f5638');
    p.things = [place(paintIt(k), top + 0.5)];
    if (p.until) { // what is left when it has come down: both ends, and the piers broken off above the water
      const w = kit(), pier = stone ? '#a3967c' : '#6f5638'; for (const s of [-1, 1]) w.box(len * 0.17, 3, 22, s * len * 0.415, -0.6, 0, color).box(len * 0.15, 5, 1.6, s * len * 0.425, 1, 10.4, color).box(len * 0.12, 5, 1.6, s * len * 0.44, 1, -10.4, color).box(len * 0.05, 2.4, 13, s * len * 0.31, -1.4, 3, color);
      for (let i = 1; i < arches; i++) { const drop = 6 + 7 * ((i * 0.618) % 1); w.box(stone ? 7 : 2.5, 26 - drop, 18, (i / arches - 0.5) * len, -26, 0, pier); }
      p.stumps = place(paintIt(w), top + 0.5);
    }
    p.deck = [x, z, len, 22, a]; p.floor = top + 1.5; p.stand = [x, z];
  }
  const o = new THREE.Object3D(), c = new THREE.Color(), paint = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  for (const [key, { make, at }] of Object.entries(made)) {
    const m = new THREE.InstancedMesh(make(), paint, at.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    at.forEach(([x, z, a, size, tone], i) => { o.position.set(x, groundY(x, z), z); o.rotation.set(0, a, 0); o.scale.setScalar(size); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setScalar(tone)); }); scene.add(m); made[key].mesh = m;
  }
  for (const p of B.places) for (const h of p.built || []) { // the house sinks into itself, and what is left of its walls stays
    const whole = h.e.home(), rest = h.r.home(), lay = ({ mesh, i }, [x, z, a, size], y) => { o.position.set(x, groundY(x, z), z); o.rotation.set(0, a, 0); o.scale.set(size * (y > 0.01 ? 1 : 0), size * y, size * (y > 0.01 ? 1 : 0)); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.instanceMatrix.needsUpdate = true; };
    h.set = k => { lay(whole, h.e, 1 - k); lay(rest, h.r, Math.min(1, k * 1.4)); }; h.set(0);
  }
  return { dry };
};
}
