// Guns, chariots, ships, tanks and planes, one simple model per type. Sizes are in body heights; the front is -z.
{
const { J, V, man, steed, wood, iron, steel } = Figures.kit, still = 99, wheel = 30, recoil = 31, oar = 32, prop = 33, thrower = 34, dark = '#3b4045';

// draws with k, moved by (dx, dy, dz); fixed pins every part to one joint
const moved = (k, dx, dy, dz, fixed) => {
  const m = p => V(p.x + dx, p.y + dy, p.z + dz), t = { hi: k.hi };
  t.at = (type, y = 0, z = 0, knee = 0) => { k.at(fixed ?? type, y + dy, z + dz, knee + dy); return t; };
  for (const n of ['ball', 'dome', 'box', 'shell', 'fan']) t[n] = (p, ...r) => { k[n](m(p), ...r); return t; };
  t.quad = (...r) => { k.quad(...r.map(q => Array.isArray(q) ? [q[0] + dx, q[1] + dy, q[2] + dz] : q)); return t; };
  t.limb = (a, b, ...r) => { k.limb(m(a), m(b), ...r); return t; };
  return t;
};
const crew = (k, o, spots) => { for (const [x, z, y = 0] of spots) man(moved(k, x, y, z, still), { scabbard: false, hair: '#3a281b', head: 'bare', ...o }); };
function wheels(k, x, y, z, r, color = wood) {
  for (const s of [-1, 1]) { k.at(wheel, y, z); const a = V(s * x, y, z), n = k.hi ? 10 : 6;
    for (let i = 0; i < n; i++) { const p = i / n * 6.283, q = (i + 1) / n * 6.283; k.limb(V(s * x, y + Math.cos(p) * r, z + Math.sin(p) * r), V(s * x, y + Math.cos(q) * r, z + Math.sin(q) * r), 0.035, 0.035, color, 1, 4); if (k.hi || i % 2) k.limb(a, V(s * x, y + Math.cos(p) * r, z + Math.sin(p) * r), 0.02, 0.02, color, 1, 3); }
    k.limb(V(s * (x - 0.05), y, z), V(s * (x + 0.05), y, z), 0.05, 0.05, dark, 1, 6); }
  k.at(still);
}
const fieldGun = (barrel, coat) => k => {
  wheels(k, 0.42, 0.4, 0, 0.4, '#5d6b4a'); k.limb(V(0, 0.42, 0.05), V(0, 0.05, 1.2), 0.08, 0.06, '#5d6b4a', 1, 4).limb(V(-0.42, 0.4, 0), V(0.42, 0.4, 0), 0.04, 0.04, wood, 1, 4);
  k.at(recoil, 0, 0, 0.3).limb(V(0, 0.48, 0.45), V(0, 0.6, -0.85), 0.12, 0.075, barrel);
  crew(k, coat, k.hi ? [[-0.75, 0.35], [0.8, 0.1], [0.55, 1.2]] : [[-0.75, 0.35], [0.7, 0.8]]);
};
Figures.model('field-gun', 2, fieldGun('#a08040', { tunic: '#2b3a5c', trousers: '#4e5a70', head: 'kepi' }), 5);
Figures.model('siege-gun', 2, fieldGun('#4a4f54', { tunic: '#6b6547', trousers: '#6b6547', head: 'steel' }), 6);
Figures.model('bombard', 2, k => {
  k.at(still); for (const z of [-0.6, 0.1, 0.8]) k.box(V(0, 0.12, z), [0.9, 0.24, 0.22], wood); for (const x of [-0.42, 0.42]) k.box(V(x, 0.3, 0.1), [0.12, 0.2, 2], wood);
  k.at(recoil, 0, 0, 0.12).limb(V(0, 0.48, 1.1), V(0, 0.48, 0.3), 0.2, 0.2, '#6f5a34').limb(V(0, 0.52, 0.3), V(0, 0.56, -1.2), 0.3, 0.32, '#8a6f3c');
  crew(k, { tunic: '#a8493a', trousers: '#cbb98f', head: 'turban' }, [[-0.9, 0.6], [0.9, 0.2], [0.8, 1.3]]);
}, 8);
const oldCrew = { tunic: '#b58a5a', skin: '#b98660', head: 'cap', cap: '#8a6b45' };
Figures.model('catapult', 2, k => { // one arm in twisted rope, stopped by a padded bar
  wheels(k, 0.55, 0.22, 0.7, 0.22); wheels(k, 0.55, 0.22, -0.7, 0.22); k.at(still);
  for (const x of [-0.42, 0.42]) k.box(V(x, 0.38, 0), [0.12, 0.16, 2.1], wood).limb(V(x, 0.45, 0.35), V(x, 1.25, -0.25), 0.06, 0.06, wood, 1, 4).limb(V(x, 0.45, -0.9), V(x, 1.25, -0.25), 0.05, 0.05, wood, 1, 4);
  k.limb(V(-0.5, 1.25, -0.25), V(0.5, 1.25, -0.25), 0.09, 0.09, '#8a6b45').limb(V(-0.5, 0.42, 0.1), V(0.5, 0.42, 0.1), 0.12, 0.12, '#cbb98f');
  k.at(thrower, 0.42, 0.1, 1.15).limb(V(0, 0.42, 0.1), V(0, 0.75, 1.35), 0.06, 0.05, wood, 1, 5).ball(V(0, 0.82, 1.4), [0.26, 0.2, 0.26], '#8b8577');
  crew(k, oldCrew, [[-0.85, 0.7], [0.85, 0.2]]);
});
Figures.model('trebuchet', 2, k => { // long arm with a hanging weight
  k.at(still); for (const x of [-0.5, 0.5]) k.box(V(x, 0.08, 0), [0.14, 0.16, 3], wood).limb(V(x, 0.1, -1), V(x, 2.3, 0), 0.07, 0.06, wood, 1, 4).limb(V(x, 0.1, 1), V(x, 2.3, 0), 0.07, 0.06, wood, 1, 4);
  for (const z of [-1.3, 0, 1.3]) k.box(V(0, 0.08, z), [1.1, 0.12, 0.12], wood); k.limb(V(-0.6, 2.3, 0), V(0.6, 2.3, 0), 0.06, 0.06, dark);
  k.at(thrower, 2.3, 0, 2.0).limb(V(0, 2.75, -0.75), V(0, 0.75, 2.6), 0.09, 0.04, wood, 1, 5).box(V(0, 2.35, -0.95), [0.6, 0.6, 0.55], '#6b4f33').limb(V(0, 0.75, 2.6), V(0, 0.3, 1.9), 0.012, 0.012, '#d9c9a0', 1, 3).ball(V(0, 0.27, 1.85), [0.24, 0.2, 0.24], '#8b8577');
  crew(k, oldCrew, [[-0.95, 0.9], [0.95, -0.4], [0.8, 1.7]]);
});
Figures.model('siege-tower', 2, k => { // storeys on wheels, hides on the front, bridge raised at the top
  const plank = '#8a6b45', hide = '#6b4a35'; wheels(k, 0.95, 0.3, 0.7, 0.3); wheels(k, 0.95, 0.3, -0.7, 0.3); k.at(still).box(V(0, 0.45, 0), [2, 0.2, 2], wood);
  for (const [y, w] of [[1.2, 1.8], [2.55, 1.6], [3.9, 1.4]]) { k.box(V(0, y, 0), [w, 1.3, w], plank).box(V(0, y, -w / 2 - 0.02), [w * 0.96, 1.18, 0.05], hide).box(V(0, y + 0.66, 0), [w + 0.14, 0.09, w + 0.14], wood); if (k.hi) for (const s of [-1, 1]) k.box(V(s * (w / 2 + 0.01), y + 0.1, 0), [0.03, 0.3, 0.2], '#2a1f16'); }
  k.box(V(0, 5.15, -0.78), [1, 1.15, 0.07], plank, 0.12); for (const s of [-1, 1]) k.box(V(s * 0.68, 4.8, 0), [0.05, 0.45, 1.4], wood);
  crew(k, { ...oldCrew, weapon: 'spear' }, k.hi ? [[-0.3, 0.1, 4.6], [0.3, 0.2, 4.6], [0, -0.3, 4.6]] : [[0, 0, 4.6]]);
});
Figures.model('machine-gun', 2, k => {
  k.at(still); for (const [x, z] of [[-0.25, 0.25], [0.25, 0.25], [0, -0.3]]) k.limb(V(0, 0.36, 0), V(x, 0, z), 0.022, 0.018, dark, 1, 4); k.at(recoil, 0, 0, 0.03).limb(V(0, 0.4, 0.2), V(0, 0.4, -0.45), 0.055, 0.05, dark);
  crew(k, { tunic: '#5e6650', trousers: '#5e6650', head: 'coal', metal: '#4d534b' }, [[-0.3, 0.55, -0.25], [0.35, 0.45, -0.25]]);
}, 0.6);

const chariot = (o) => k => {
  for (const x of [-0.24, 0.24]) steed(moved(k, x, 0, -0.95), { coat: x < 0 ? o.coat : o.coat2 || o.coat, bareback: true });
  wheels({ ...k, at: (t, ...r) => (k.at(still, ...r), k), limb: k.limb }, 0.5, 0.34, 0.45, 0.34, o.wheel || wood); k.at(still);
  k.box(V(0, 0.4, 0.4), [0.8, 0.06, 0.6], wood).box(V(0, 0.62, 0.1), [0.8, 0.42, 0.05], o.color).box(V(-0.4, 0.56, 0.35), [0.05, 0.3, 0.5], o.color).box(V(0.4, 0.56, 0.35), [0.05, 0.3, 0.5], o.color).limb(V(0, 0.42, 0.2), V(0, 0.75, -1.15), 0.035, 0.03, wood, 1, 4);
  if (o.scythes) for (const s of [-1, 1]) k.limb(V(s * 0.55, 0.36, 0.45), V(s * 1.05, 0.3, 0.38), 0.03, 0.004, '#c3c8cc', 1, 4);
  crew(k, o.driver, [[-0.18, 0.4, 0.42]]); if (o.archer) crew(k, o.archer, [[0.2, 0.42, 0.42]]);
};
Figures.model('chariot', 1, chariot({ coat: '#8a5a33', coat2: '#5a3a22', color: '#c9973a', driver: { tunic: '#efe8d6', skin: '#9a6a45', head: 'bare' }, archer: { tunic: '#efe8d6', skin: '#9a6a45', weapon: 'bow', head: 'cap', cap: '#3f6b95' } }));
Figures.model('scythed-chariot', 1, chariot({ coat: '#8a5a33', coat2: '#6d4527', color: '#7d2f45', scythes: true, driver: { tunic: '#b58a3c', skin: '#a8754f', beard: true, head: 'cap', cap: '#e0cf9a' } }));

// a hull as slices along the keel: [z, half width, deck height]
function hull(k, L, W, H, color, deck = '#b59a68', bow = 1) {
  const n = k.hi ? 10 : 5, at = i => { const t = i / n * 2 - 1, w = W * Math.pow(1 - Math.pow(Math.abs(t), t < 0 ? 2 : 3.2), 0.6); return [t * L / 2, Math.max(w, 0.02), H * (1 + 0.45 * bow * t * t)]; };
  k.at(still);
  for (let i = 0; i < n; i++) { const [z1, w1, h1] = at(i), [z2, w2, h2] = at(i + 1);
    for (const s of [-1, 1]) k.quad([s * w1, h1, z1], [s * w2, h2, z2], [s * w2 * 0.6, -0.25, z2], [s * w1 * 0.6, -0.25, z1], color, s > 0);
    k.quad([-w1, h1 * 0.86, z1], [w1, h1 * 0.86, z1], [w2, h2 * 0.86, z2], [-w2, h2 * 0.86, z2], deck, false, true); }
}
const sail = (k, z, y, w, h, color) => k.box(V(0, y + h * 0.25, z - 0.07), [w * 0.94, h * 0.54, 0.03], color, 0.25).box(V(0, y - h * 0.25, z - 0.07), [w, h * 0.54, 0.03], color, -0.25).limb(V(-w * 0.55, y + h * 0.5, z), V(w * 0.55, y + h * 0.5, z), 0.03, 0.03, wood, 1, 4);
const mast = (k, z, h, r = 0.05) => k.limb(V(0, 0, z), V(0, h, z), r, r * 0.6, wood, 1, 5);
Figures.model('galley', 3, k => { hull(k, 5.6, 0.5, 0.42, '#7a4a2a'); mast(k, -0.3, 2.2); sail(k, -0.4, 1.5, 1.5, 1.1, '#e6dcc0'); k.limb(V(0, 0.05, -2.7), V(0, 0.02, -3.2), 0.08, 0.02, '#a08040', 1, 4).box(V(0, 0.75, 2.3), [0.5, 0.35, 0.5], '#8e2430');
  k.at(oar); const n = k.hi ? 9 : 5; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const z = -1.8 + i * 3.4 / (n - 1); k.limb(V(s * 0.42, 0.36, z), V(s * 1.15, -0.05, z + 0.1), 0.02, 0.03, wood, 1, 3); } });
// oars along both sides, from a deck's edge at half width x and height y
const oars = (k, n, z0, z1, x, y, out = 0.7) => { k.at(oar); for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const z = z0 + i * (z1 - z0) / (n - 1); k.limb(V(s * x, y, z), V(s * (x + out), -0.05, z + 0.1), 0.02, 0.03, wood, 1, 3); } k.at(still); };
const junkSail = (k, z, h, color) => { mast(k, z, h); k.box(V(0.05, h * 0.62, z - 0.05), [h * 0.5, h * 0.56, 0.03], color, 0, 0.45); if (k.hi) for (let i = 0; i < 5; i++) k.box(V(0.05, h * (0.38 + i * 0.12), z - 0.07), [h * 0.52, 0.02, 0.02], '#5b3a26', 0, 0.45); };
// gun mouths in a row along both sides
const ports = (k, n, z0, z1, x, y) => { for (let i = 0; i < n; i++) for (const s of [-1, 1]) k.limb(V(s * x, y, z0 + i * (z1 - z0) / (n - 1)), V(s * (x + 0.12), y, z0 + i * (z1 - z0) / (n - 1)), 0.045, 0.045, dark, 1, 5); };
// the Korean panokseon: broad and flat-bottomed, a square bow, a covered rowing deck, a fighting deck with a parapet above it and a tower for the commander
const panok = (k, tower) => { hull(k, 4.4, 0.85, 0.45, '#6d4a30', '#a98a5c', 0.5); k.box(V(0, 0.2, -2.05), [1.0, 0.75, 0.12], '#5b3d28', 0.35).box(V(0, 0.68, 0.05), [1.75, 0.5, 3.7], '#7d5838').box(V(0, 0.96, 0.05), [1.95, 0.06, 3.9], '#a98a5c'); for (const s of [-1, 1]) k.box(V(s * 0.95, 1.12, 0.05), [0.05, 0.3, 3.9], '#8d3b2c'); for (const z of [-1.9, 2]) k.box(V(0, 1.12, z), [1.9, 0.3, 0.05], '#8d3b2c');
  junkSail(k, -1.0, 2.9, '#d8c79c'); junkSail(k, 1.0, 2.6, '#d8c79c'); if (tower) { k.box(V(0, 1.45, 0.05), [0.75, 0.9, 0.7], '#8d3b2c').box(V(0, 1.95, 0.05), [1.15, 0.08, 1.05], '#3c4248').box(V(0, 2.05, 0.05), [0.7, 0.14, 0.6], '#3c4248'); } ports(k, k.hi ? 6 : 3, -1.5, 1.6, 0.88, 0.72); oars(k, k.hi ? 9 : 5, -1.6, 1.7, 0.85, 0.42); };
Figures.model('panokseon', 3, k => panok(k, true), 6);
// the turtle ship: the same hull under a curved roof with spikes, and a dragon's head at the bow
Figures.model('turtle-ship', 3, k => { hull(k, 4.4, 0.85, 0.45, '#5d4630', '#a98a5c', 0.5); k.box(V(0, 0.6, 0.05), [1.75, 0.36, 3.7], '#7d5838'); const c = '#4d5a48', n = k.hi ? 7 : 4, half = 0.95; for (let i = 0; i < n; i++) { const a = i / n * Math.PI, b = (i + 1) / n * Math.PI, p = q => [Math.cos(q) * half, 0.78 + Math.sin(q) * 0.55], [x1, y1] = p(a), [x2, y2] = p(b), up = (y1 + y2) > 1.9; k.quad([x1, y1, -1.85], [x1, y1, 1.95], [x2, y2, 1.95], [x2, y2, -1.85], c, x1 + x2 > 0, up); }
  for (const z of [-1.85, 1.95]) k.box(V(0, 0.95, z), [1.5, 0.45, 0.06], '#6b4a30'); for (let i = 0; i < (k.hi ? 9 : 5); i++) for (const x of [-0.55, 0, 0.55]) { const z = -1.6 + i * 3.3 / (k.hi ? 8 : 4), y = 0.78 + Math.sin(Math.acos(x / half)) * 0.55; k.limb(V(x, y, z), V(x * 1.12, y + 0.16, z), 0.022, 0.003, '#a7adb2', 1, 3); }
  k.limb(V(0, 0.75, -1.85), V(0, 1.05, -2.35), 0.15, 0.11, '#4d6b46', 1, 6).box(V(0, 1.1, -2.5), [0.24, 0.24, 0.42], '#4d6b46', -0.1).box(V(0, 1.0, -2.68), [0.18, 0.05, 0.2], '#b8392e'); for (const s of [-1, 1]) k.limb(V(s * 0.08, 1.2, -2.4), V(s * 0.16, 1.42, -2.25), 0.03, 0.008, '#d9c48a', 1, 4);
  ports(k, k.hi ? 6 : 3, -1.5, 1.6, 0.88, 0.66); oars(k, k.hi ? 9 : 5, -1.6, 1.7, 0.85, 0.4); }, 6);
// the Japanese ships of 1592: sharp bow, one square sail, a box of planks for the soldiers; the large one carries a small castle
const atake = (k, big) => { hull(k, big ? 4.6 : 4.2, big ? 0.72 : 0.5, 0.5, '#4f3524', '#a98a5c', 1.5); k.box(V(0, big ? 0.85 : 0.7, 0.15), [big ? 1.35 : 0.95, big ? 0.62 : 0.36, big ? 3.1 : 2.7], '#6b4a32'); for (const s of [-1, 1]) for (let i = 0; i < (k.hi ? 7 : 3); i++) k.box(V(s * (big ? 0.685 : 0.485), big ? 0.95 : 0.74, -1.1 + i * 2.5 / (k.hi ? 6 : 2)), [0.02, 0.14, 0.07], '#1d1712');
  if (big) k.box(V(0, 1.45, 0.75), [0.85, 0.6, 0.9], '#e8dfc8').box(V(0, 1.8, 0.75), [1.2, 0.1, 1.25], '#3c4248').box(V(0, 1.95, 0.75), [0.6, 0.25, 0.6], '#e8dfc8').box(V(0, 2.12, 0.75), [0.9, 0.08, 0.9], '#3c4248'); mast(k, -0.6, 2.7); k.box(V(0, 1.85, -0.68), [1.3, 1.25, 0.03], '#efe8d6').box(V(0, 1.85, -0.7), [0.3, 1.26, 0.02], '#2f2a26').limb(V(-0.7, 2.48, -0.62), V(0.7, 2.48, -0.62), 0.03, 0.03, wood, 1, 4);
  oars(k, k.hi ? 9 : 5, -1.4, 1.6, big ? 0.68 : 0.5, 0.4); };
Figures.model('atakebune', 3, k => atake(k, true), 0.9); Figures.model('sekibune', 3, k => atake(k, false), 0.9);
// the Venetian galleass: a very large galley with a round gun castle at the bow, guns along the sides and three slanting sails
Figures.model('galleass', 3, k => { hull(k, 6.0, 0.85, 0.75, '#6d3f26', '#b59a68', 0.8); k.limb(V(0, 0.55, -2.25), V(0, 1.15, -2.25), 0.62, 0.6, '#7d4a2c', 1, k.hi ? 12 : 7).box(V(0, 1.18, -2.25), [0.9, 0.06, 0.9], '#b59a68').box(V(0, 1.15, 2.2), [1.1, 0.75, 1.1], '#7d4a2c').box(V(0, 1.6, 2.35), [0.9, 0.3, 0.8], '#8e2430'); for (const a of [-0.8, -0.4, 0, 0.4, 0.8]) k.limb(V(Math.sin(a) * 0.55, 0.85, -2.25 - Math.cos(a) * 0.55), V(Math.sin(a) * 0.85, 0.85, -2.25 - Math.cos(a) * 0.85), 0.06, 0.05, dark, 1, 6);
  for (const [z, h] of [[-1.4, 2.5], [0.1, 3.1], [1.6, 2.3]]) { mast(k, z, h); k.limb(V(0, h * 0.5, z - h * 0.42), V(0, h * 1.12, z + h * 0.3), 0.03, 0.02, wood, 1, 4); for (const s of [true, false]) k.quad([0.02, h * 0.52, z - h * 0.4], [0.02, h * 1.1, z + h * 0.28], [0.02, h * 0.45, z + h * 0.42], [0.02, h * 0.44, z + h * 0.1], '#e6dcc0', s); }
  ports(k, k.hi ? 7 : 4, -1.4, 1.5, 0.8, 0.62); oars(k, k.hi ? 12 : 6, -1.7, 1.7, 0.8, 0.5, 0.9); }, 6);
// a galley dragged over land: bare hull in a cradle on rollers, mast laid down, ropes to the front
Figures.model('hauled-ship', 2, k => {
  hull(moved(k, 0, 0.42, 0), 5.6, 0.5, 0.42, '#7a4a2a'); k.at(still).limb(V(0.1, 0.86, -1.9), V(0.1, 0.92, 2.2), 0.05, 0.04, wood, 1, 5).box(V(0, 1.17, 2.3), [0.5, 0.35, 0.5], '#8e2430');
  for (const s of [-1, 1]) { k.box(V(s * 0.32, 0.24, 0), [0.1, 0.1, 5], '#5f4326').limb(V(s * 0.34, 0.5, -2.3), V(s * 0.75, 0.28, -5.4), 0.022, 0.022, '#cdb98c', 1, 3); for (const z of [-1.5, 0, 1.5]) k.limb(V(s * 0.75, 0.2, z), V(s * 0.45, 0.8, z), 0.045, 0.04, '#6b4c2c', 1, 4); }
  for (let i = 0; i < 7; i++) k.limb(V(-0.85, 0.1, -2.4 + i * 0.8), V(0.85, 0.1, -2.4 + i * 0.8), 0.1, 0.1, '#8a6238', 1, 6);
}, 0);
Figures.model('canoe', 3, k => { // a dugout with four men kneeling, paddles on alternate sides
  hull(k, 2.3, 0.2, 0.17, '#7a5232', '#5f3f26', 0.9);
  [-0.68, -0.24, 0.2, 0.64].forEach((z, i) => { const s = i % 2 ? 1 : -1, skin = '#9a5f3c', wear = i === 3 ? '#a8322c' : '#efe8d6';
    k.at(still).limb(V(0, 0.1, z), V(0, 0.42, z - 0.02), 0.09, 0.115, wear, 0.75).ball(V(0, 0.54, z - 0.03), [0.13, 0.16, 0.14], skin).dome(V(0, 0.55, z - 0.02), [0.15, 0.16, 0.16], '#19110c').limb(V(-s * 0.1, 0.4, z), V(s * 0.13, 0.42, z - 0.12), 0.03, 0.025, skin);
    k.at(oar).limb(V(s * 0.11, 0.4, z), V(s * 0.22, 0.26, z - 0.13), 0.03, 0.025, skin).limb(V(s * 0.12, 0.48, z - 0.12), V(s * 0.3, 0.02, z - 0.1), 0.014, 0.014, wood, 1, 4).box(V(s * 0.32, -0.03, z - 0.1), [0.03, 0.2, 0.09], wood, 0, 0, s * 0.35); });
});
Figures.model('brigantine', 3, k => { // small, two masts, sails and oars, a gun in the bow
  hull(k, 3.6, 0.42, 0.4, '#6d4a2c'); mast(k, -0.7, 1.9); sail(k, -0.78, 1.3, 1.1, 0.9, '#eee6d0'); mast(k, 0.6, 2.1); sail(k, 0.52, 1.4, 1.25, 1, '#eee6d0'); k.limb(V(0, 0.55, -1.5), V(0, 0.8, -2.2), 0.04, 0.02, wood, 1, 4);
  k.at(recoil, 0, 0, 0.1).limb(V(0, 0.52, -1), V(0, 0.56, -1.6), 0.06, 0.05, '#a08040'); k.at(oar); const n = k.hi ? 6 : 4; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const z = -1 + i * 2.1 / (n - 1); k.limb(V(s * 0.36, 0.34, z), V(s * 0.95, -0.05, z + 0.1), 0.018, 0.028, wood, 1, 3); }
}, 2);
Figures.model('round-ship', 3, k => { hull(k, 4, 0.75, 0.7, '#6d4a2c'); mast(k, 0, 2.9, 0.07); sail(k, -0.1, 1.9, 1.9, 1.4, '#eee6d0'); k.box(V(0, 1.05, 1.5), [1, 0.5, 0.8], '#7d5a36').box(V(0, 1.0, -1.45), [0.7, 0.35, 0.6], '#7d5a36'); });
Figures.model('junk', 3, k => { hull(k, 4.4, 0.7, 0.6, '#6b3f2a', '#b59a68', 1.4); for (const [z, h] of [[-1.2, 2.1], [0, 2.8], [1.3, 2]]) { mast(k, z, h); k.box(V(0.05, h * 0.62, z - 0.05), [h * 0.55, h * 0.62, 0.03], '#b5764a', 0, 0.5); } k.box(V(0, 1.05, 1.7), [0.9, 0.5, 0.7], '#7d4a30'); });
Figures.model('sail', 3, k => { hull(k, 6.2, 0.8, 0.85, '#3a2f28', '#b59a68', 0.6); for (const [z, h] of [[-1.8, 3.6], [0, 4], [1.8, 3.2]]) { mast(k, z, h, 0.07); for (const [y, w, t] of [[0.36, 1.9, 1], [0.62, 1.6, 0.85], [0.84, 1.2, 0.6]]) sail(k, z - 0.08, h * y, w, t, '#efe8d8'); }
  for (const s of [-1, 1]) k.box(V(s * 0.79, 0.62, 0), [0.03, 0.12, 3.6], '#d7b765'); k.limb(V(0, 1.1, -3), V(0, 1.6, -4.1), 0.05, 0.02, wood, 1, 4); }, 5);
Figures.model('steam', 3, k => { const g = '#7c858b'; hull(k, 8.5, 0.72, 0.55, g, '#a08c68', 0.3); k.box(V(0, 0.85, 0), [0.7, 0.6, 2.4], g).box(V(0, 1.4, -0.9), [0.4, 0.8, 0.4], g).limb(V(0, 1.1, 0.1), V(0, 1.8, 0.15), 0.2, 0.18, dark).limb(V(0, 1.1, 0.8), V(0, 1.75, 0.85), 0.2, 0.18, dark); mast(k, -0.9, 2.7, 0.04);
  for (const [z, d] of [[-2.5, -1], [2.4, 1]]) { k.at(still).limb(V(0, 0.5, z), V(0, 0.82, z), 0.36, 0.32, g); k.at(recoil, 0, 0, -0.15 * d).limb(V(-0.12, 0.72, z), V(-0.12, 0.8, z + d), 0.05, 0.04, dark, 1, 5).limb(V(0.12, 0.72, z), V(0.12, 0.8, z + d), 0.05, 0.04, dark, 1, 5); } }, 5);
Figures.model('carrier', 3, k => { const g = '#7c858b'; hull(k, 11, 0.9, 0.65, g, g, 0.15); k.box(V(0, 0.98, 0), [1.7, 0.1, 10.6], '#8f7f62').box(V(0.75, 1.4, -0.4), [0.3, 0.8, 1.3], g).limb(V(0.75, 1.7, 0.1), V(0.75, 2.1, 0.15), 0.14, 0.12, dark); mast(k, -0.6, 0.1); for (let z = 1.5; z < 4.6; z += 1) for (const x of [-0.4, 0.3]) k.box(V(x, 1.08, z), [0.6, 0.05, 0.12], '#3f5570').box(V(x, 1.08, z + 0.1), [0.08, 0.07, 0.5], '#3f5570'); });

const tank = (c, o = {}) => k => {
  k.at(still).box(V(0, 0.62, 0), [1.3, 0.42, 3.1], c).box(V(0, 0.55, -1.6), [1.3, 0.3, 0.4], c, 0.6);
  for (const s of [-1, 1]) { k.box(V(s * 0.74, 0.36, 0), [0.32, 0.5, 3.3], '#34332c').box(V(s * 0.74, 0.7, 0), [0.36, 0.06, 3.4], c); if (k.hi) for (let z = -1.2; z <= 1.2; z += 0.6) k.at(wheel, 0.28, z).limb(V(s * 0.88, 0.28, z), V(s * 0.93, 0.28, z), 0.22, 0.22, c, 1, 7).at(still); }
  k.dome(V(0, 0.8, -0.15), [1.15, 0.85, 1.5], c).limb(V(0.2, 1.15, 0.1), V(0.2, 1.27, 0.1), 0.18, 0.18, c);
  k.at(recoil, 0, 0, 0.35).limb(V(0, 1.0, -0.7), V(0, 1.04, -(o.gun || 2.5)), 0.075, 0.055, c, 1, 6);
};
Figures.model('tank', 2, tank('#6b6b47'), 5);
Figures.model('tank-grey', 2, tank('#7a7a6c'), 5);
Figures.model('tank-sand', 2, tank('#b39a68'), 5);
Figures.model('tank-ww1', 2, k => { const c = '#7a7050'; k.at(still); for (const s of [-1, 1]) k.box(V(s * 0.65, 0.75, 0.2), [0.35, 1.3, 2.6], c).box(V(s * 0.65, 0.95, -1.35), [0.35, 0.75, 1], c, 0.5).box(V(s * 0.95, 0.75, 0), [0.35, 0.45, 0.8], c); k.box(V(0, 0.8, 0), [1, 0.9, 2.4], c).box(V(0, 1.35, -0.6), [0.7, 0.3, 0.6], c); k.at(recoil, 0, 0, 0.15); for (const s of [-1, 1]) k.limb(V(s * 0.95, 0.78, -0.3), V(s * 0.98, 0.78, -1), 0.05, 0.04, dark, 1, 5); }, 4);

const plane = (c, o = {}) => k => {
  k.at(still).limb(V(0, 0, -1.6), V(0, 0.03, 0.2), 0.27, 0.27, c).limb(V(0, 0.03, 0.2), V(0, 0.12, 2.2), 0.27, 0.07, c).box(V(0, 0.12, 2.05), [1.8, 0.04, 0.45], c).box(V(0, 0.42, 2.1), [0.05, 0.65, 0.5], c).ball(V(0, 0.26, -0.1), [0.3, 0.32, 0.9], '#a9c3cf');
  k.box(V(0, -0.08, -0.45), [5.4, 0.06, 0.95], c); if (o.bi) { k.box(V(0, 0.75, -0.55), [5.4, 0.05, 0.9], c); for (const x of [-1.8, 1.8]) k.limb(V(x, -0.05, -0.5), V(x, 0.75, -0.5), 0.03, 0.03, wood, 1, 4); }
  if (o.engines) for (const x of [-1.2, 1.2]) k.limb(V(x, -0.05, -1.2), V(x, -0.05, 0.2), 0.2, 0.12, c);
  if (o.mark) for (const x of [-2, 2]) k.box(V(x, -0.03, -0.45), [0.5, 0.05, 0.5], o.mark);
  if (!o.jet) for (const x of o.engines ? [-1.2, 1.2] : [0]) k.at(o.engines ? still : prop, 0).box(V(x, 0, o.engines ? -1.25 : -1.65), [1.3, 0.09, 0.03], dark);
};
Figures.model('plane', 2, plane('#6b7355', { mark: '#e9e2d2' }), 0);
Figures.model('plane-blue', 2, plane('#4d6480', { mark: '#e9e2d2' }), 0);
Figures.model('plane-pale', 2, plane('#c9ccbb', { mark: '#b8232f' }), 0);
Figures.model('biplane', 2, plane('#a08b5c', { bi: true, mark: '#e9e2d2' }), 0);
Figures.model('bomber', 2, plane('#5f6650', { engines: true, mark: '#e9e2d2' }), 0);
Figures.model('jet', 2, plane('#9aa3a8', { jet: true, mark: '#3f6b95' }), 0);
}
