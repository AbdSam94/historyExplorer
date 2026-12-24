// Guns, chariots, ships, tanks and planes, one simple model per type. Sizes are in body heights; the front is -z.
{
const { J, V, man, steed, cow, dromedary, elephant, wood, iron, steel } = Figures.kit, still = 99, wheel = 30, recoil = 31, oar = 32, prop = 33, thrower = 34, dark = '#3b4045';

// draws with k, moved by (dx, dy, dz); fixed pins every part to one joint
const moved = (k, dx, dy, dz, fixed) => {
  const m = p => V(p.x + dx, p.y + dy, p.z + dz), t = { hi: k.hi };
  t.at = (type, y = 0, z = 0, knee = 0) => { k.at(fixed ?? type, y + dy, z + dz, knee + dy); return t; };
  for (const n of ['ball', 'dome', 'box', 'shell', 'fan']) t[n] = (p, ...r) => { k[n](m(p), ...r); return t; };
  t.quad = (...r) => { k.quad(...r.map(q => Array.isArray(q) ? [q[0] + dx, q[1] + dy, q[2] + dz] : q)); return t; };
  t.limb = (a, b, ...r) => { k.limb(m(a), m(b), ...r); return t; };
  return t;
};
const crew = (k, o, spots) => { if (Figures.leave(o, spots, 1)) return; for (const [x, z, y = 0] of spots) man(moved(k, x, y, z, still), { scabbard: false, hair: '#3a281b', head: 'bare', ...o }); };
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
const siegeTower = (plank, hide, clad) => k => { // storeys on wheels, hides on the front, bridge raised at the top
  wheels(k, 0.95, 0.3, 0.7, 0.3); wheels(k, 0.95, 0.3, -0.7, 0.3); k.at(still).box(V(0, 0.45, 0), [2, 0.2, 2], wood);
  for (const [y, w] of [[1.2, 1.8], [2.55, 1.6], [3.9, 1.4]]) { k.box(V(0, y, 0), [w, 1.3, w], plank).box(V(0, y, -w / 2 - 0.02), [w * 0.96, 1.18, 0.05], hide).box(V(0, y + 0.66, 0), [w + 0.14, 0.09, w + 0.14], wood); if (clad) for (const s of [-1, 1]) k.box(V(s * (w / 2 + 0.02), y, 0), [0.05, 1.18, w * 0.96], hide); if (k.hi) for (const s of [-1, 1]) k.box(V(s * (w / 2 + 0.01), y + 0.1, 0), [0.03, 0.3, 0.2], '#2a1f16'); }
  k.box(V(0, 5.15, -0.78), [1, 1.15, 0.07], plank, 0.12); for (const s of [-1, 1]) k.box(V(s * 0.68, 4.8, 0), [0.05, 0.45, 1.4], wood);
  crew(k, { ...oldCrew, weapon: 'spear' }, k.hi ? [[-0.3, 0.1, 4.6], [0.3, 0.2, 4.6], [0, -0.3, 4.6]] : [[0, 0, 4.6]]);
};
Figures.model('siege-tower', 2, siegeTower('#8a6b45', '#6b4a35'));
Figures.model('siege-tower-hides', 2, siegeTower('#6b5138', '#4a3226', true)); // covered all round with wet leather
// two camels side by side with a burning platform of wood on their backs
Figures.model('fire-camels', 1, k => {
  for (const x of [-0.5, 0.5]) { const m = moved(k, x, 0, 0); dromedary(m, {}); }
  k.at(J.horse).box(V(0, 1.2, 0.05), [1.7, 0.07, 1], '#5d4830'); for (const z of [-0.35, 0.05, 0.45]) k.box(V(0, 1.27, z), [1.6, 0.09, 0.12], '#3a2a1c');
  for (const [x, z, h, c] of [[-0.6, -0.2, 0.7, '#ff8a2a'], [-0.25, 0.25, 0.95, '#ff6a1c'], [0.15, -0.15, 1.05, '#ffb03a'], [0.5, 0.2, 0.8, '#ff7a22'], [0.1, 0.4, 0.7, '#ffc85a'], [-0.45, 0.4, 0.55, '#ffb03a']]) k.limb(V(x, 1.28, z), V(x + 0.08, 1.28 + h, z + 0.12), 0.17, 0.01, c, 1, 5);
});
// a heavy gun with its crew on a big platform, oxen in front, an elephant pushing behind
Figures.model('gun-platform', 2, k => {
  for (const z of [-1.1, 0, 1.1]) wheels(k, 0.95, 0.24, z, 0.24); k.at(still).box(V(0, 0.52, 0), [2.1, 0.12, 3.2], wood); for (const x of [-1, 1]) k.box(V(x, 0.62, 0), [0.08, 0.12, 3.2], '#5d4830');
  k.at(recoil, 0, 0, 0.3).limb(V(0, 0.95, 0.9), V(0, 1.05, -1.3), 0.17, 0.11, '#a08040'); k.at(still).box(V(0, 0.72, 0.35), [0.5, 0.3, 1.2], wood);
  crew(k, { tunic: '#e8dcc0', trousers: '#e8dcc0', skin: '#8f6242', head: 'turban', cap: '#c77718' }, (k.hi ? [[-0.7, 0.2, 0.58], [0.7, -0.2, 0.58], [0.6, 1.1, 0.58], [-0.6, 1.2, 0.58]] : [[-0.7, 0.2, 0.58], [0.7, 0.6, 0.58]]));
  for (const z of k.hi ? [-2.5, -3.9, -5.3] : [-2.5, -4.2]) for (const x of [-0.42, 0.42]) cow(moved(k, x, 0, z, still), { coat: x < 0 ? '#ddd3c0' : '#c9bda6' });
  k.at(still).limb(V(0, 0.5, -1.6), V(0, 0.55, k.hi ? -5.5 : -4.4), 0.035, 0.03, wood, 1, 4); elephant(moved(k, 0, 0, 3.1, still), {});
}, 5);
Figures.model('machine-gun', 2, k => {
  k.at(still); for (const [x, z] of [[-0.25, 0.25], [0.25, 0.25], [0, -0.3]]) k.limb(V(0, 0.36, 0), V(x, 0, z), 0.022, 0.018, dark, 1, 4); k.at(recoil, 0, 0, 0.03).limb(V(0, 0.4, 0.2), V(0, 0.4, -0.45), 0.055, 0.05, dark);
  crew(k, { tunic: '#5e6650', trousers: '#5e6650', head: 'coal', metal: '#4d534b' }, [[-0.3, 0.55, -0.25], [0.35, 0.45, -0.25]]);
}, 0.6);

const chariot = (o) => k => {
  for (const x of [-0.24, 0.24]) steed(moved(k, x, 0, -0.95), { coat: x < 0 ? o.coat : o.coat2 || o.coat, bareback: true });
  wheels({ ...k, at: (t, ...r) => (k.at(still, ...r), k), limb: k.limb }, 0.5, 0.34, 0.45, 0.34, o.wheel || wood); k.at(still);
  k.box(V(0, 0.4, 0.4), [0.8, 0.06, 0.6], wood).box(V(0, 0.62, 0.1), [0.8, 0.42, 0.05], o.color).box(V(-0.4, 0.56, 0.35), [0.05, 0.3, 0.5], o.color).box(V(0.4, 0.56, 0.35), [0.05, 0.3, 0.5], o.color).limb(V(0, 0.42, 0.2), V(0, 0.75, -1.15), 0.035, 0.03, wood, 1, 4);
  if (o.scythes) for (const s of [-1, 1]) k.limb(V(s * 0.55, 0.36, 0.45), V(s * 1.05, 0.3, 0.38), 0.03, 0.004, '#c3c8cc', 1, 4);
  crew(k, o.driver, [[-0.18, 0.4, 0.42]]); if (o.archer) crew(k, o.archer, [[0.2, 0.42, 0.42]]); if (o.third) crew(k, o.third, [[0.02, 0.42, 0.72]]);
};
Figures.model('chariot', 1, chariot({ coat: '#8a5a33', coat2: '#5a3a22', color: '#c9973a', driver: { tunic: '#efe8d6', skin: '#9a6a45', head: 'bare' }, archer: { tunic: '#efe8d6', skin: '#9a6a45', weapon: 'bow', aiming: true, head: 'cap', cap: '#3f6b95' } }));
Figures.model('chariot-three', 1, chariot({ coat: '#6d4527', coat2: '#8a5a33', color: '#8a4a3a', driver: { tunic: '#b58a5a', skin: '#a8754f', head: 'conical', metal: '#b08a48' }, archer: { tunic: '#8a4a3a', skin: '#a8754f', head: 'conical', metal: '#b08a48', weapon: 'spear' }, third: { tunic: '#a07a4a', skin: '#a8754f', head: 'conical', metal: '#b08a48', shield: { w: 0.36, h: 0.5, color: '#c9973a' } } }));
Figures.arrows('chariot'); Figures.arrows('chariot-three'); // an archer rides on both
Figures.model('scythed-chariot', 1, chariot({ coat: '#8a5a33', coat2: '#6d4527', color: '#7d2f45', scythes: true, driver: { tunic: '#b58a3c', skin: '#a8754f', beard: true, head: 'cap', cap: '#e0cf9a' } }));

const men = (k, o, spots, h = 0.45) => { for (const [x, z, y = 0.1] of spots) k.at(still).limb(V(x, y, z), V(x, y + h * 0.62, z - 0.02), 0.08, 0.1, o.tunic, 0.75).ball(V(x, y + h * 0.88, z - 0.03), [0.12, 0.15, 0.13], o.skin || '#c99a72').dome(V(x, y + h * 0.9, z - 0.02), [0.15, 0.16, 0.16], o.hat || '#2b211a'); };
// men who stand in a boat and draw a long bow over the bow of the boat: [x, z, y, turn]
const bowmen = (k, o, spots) => { for (const [x, z, y, turn = 0] of spots) {
  const c = Math.cos(turn), n = Math.sin(turn), P = (a, b, d) => V(x + a * c + d * n, y + b, z - a * n + d * c), skin = o.skin || '#c99a72'; // a: right, d: back
  k.at(still); for (const s of [-1, 1]) k.limb(P(0, 0, s * 0.11), P(0, 0.3, s * 0.03), 0.045, 0.06, o.legs || '#e4dccb', 1, 5);
  k.limb(P(0, 0.26, 0), P(0, 0.56, 0), 0.12, 0.1, o.tunic, 0.8).ball(P(0, 0.67, 0), [0.12, 0.15, 0.13], skin).dome(P(0, 0.685, 0), [0.15, 0.16, 0.16], o.hat);
  const grip = P(0, 0.62, -0.36), hand = P(0.05, 0.56, 0.09), tip = P(0, 0.665, -0.47), bow = q => P(0, 0.62 + (q + 0.3) * 0.5, -0.36 + 0.17 * q * q), m = k.hi ? 4 : 2; // held a third of the way up
  k.limb(P(-0.04, 0.52, -0.06), grip, 0.04, 0.026, o.tunic, 1, 5).limb(P(0.06, 0.52, 0.04), P(0.17, 0.52, 0.12), 0.04, 0.034, o.tunic, 1, 5).limb(P(0.17, 0.52, 0.12), hand, 0.034, 0.024, o.tunic, 1, 5);
  for (let i = -m; i < m; i++) k.limb(bow(i / m), bow((i + 1) / m), 0.014, 0.014, '#2a1c18', 1, 4);
  k.limb(bow(-1), hand, 0.005, 0.005, '#efe6cf', 1, 3).limb(hand, bow(1), 0.005, 0.005, '#efe6cf', 1, 3).limb(hand, tip, 0.008, 0.008, '#d9c08a', 1, 4);
  k.limb(P(0.07, 0.32, 0.13), P(0.1, 0.6, 0.15), 0.034, 0.042, '#6a3f22', 1, 5); } };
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
// rig: 'square' (ancient), 'set' (one three-cornered lateen sail) or 'furled' (the same sail rolled on its yard, for fighting under oars)
const galley = (rig, banner) => k => { hull(k, 5.6, 0.5, 0.42, '#7a4a2a'); mast(k, -0.3, 2.2);
  if (rig === 'square') sail(k, -0.4, 1.5, 1.5, 1.1, '#e6dcc0'); else k.limb(V(0.05, 0.95, -1.75), V(0.05, 2.75, 0.7), 0.045, 0.025, wood, 1, 5);
  if (rig === 'set') for (const s of [true, false]) k.quad([0.07, 0.98, -1.7], [0.07, 2.7, 0.65], [0.2, 1.75, 0.95], [0.26, 0.85, 1.05], '#e6dcc0', s);
  if (rig === 'furled') k.limb(V(0.05, 1.08, -1.6), V(0.05, 1.82, -0.55), 0.06, 0.1, '#e6dcc0', 1, 6).limb(V(0.05, 1.82, -0.55), V(0.05, 2.62, 0.55), 0.1, 0.05, '#e6dcc0', 1, 6);
  k.limb(V(0, 0.05, -2.7), V(0, 0.02, -3.2), 0.08, 0.02, '#a08040', 1, 4).box(V(0, 0.75, 2.3), [0.5, 0.35, 0.5], '#8e2430');
  k.at(oar); const n = k.hi ? 9 : 5; for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const z = -1.8 + i * 3.4 / (n - 1); k.limb(V(s * 0.42, 0.36, z), V(s * 1.15, -0.05, z + 0.1), 0.02, 0.03, wood, 1, 3); }  if (banner) { k.at(still).box(V(0.02, 2.05, 0.42), [0.03, 0.62, 1.3], banner[0]).box(V(0.03, 2.05, 0.42), [0.035, 0.2, 0.75], banner[1]).limb(V(0, 0.8, 2.7), V(0, 1.9, 2.9), 0.03, 0.02, wood, 1, 4).box(V(0, 1.65, 3.2), [0.03, 0.4, 0.6], banner[0]); } }; // the last part: a great banner at the mast and at the stern
Figures.model('galley', 3, galley('set')); Figures.model('galley-rowed', 3, galley('furled')); Figures.model('trireme', 3, galley('square'));
// a trireme cleared for battle: mast and sail left ashore, three rows of oars, bronze ram, eyes at the bow, curved stern, a few marines on deck
Figures.model('trireme-battle', 3, k => { hull(k, 5.8, 0.48, 0.42, '#6f4527', '#b08a58', 0.35); k.at(still).box(V(0, 0.52, 0.1), [0.5, 0.05, 3.7], '#a98a5c').limb(V(0, 0.06, -2.75), V(0, 0.02, -3.45), 0.11, 0.04, '#b08d3c', 1, 5).limb(V(0, 0.55, -2.75), V(0, 1.15, -3.0), 0.07, 0.04, '#6f4527', 1, 4).limb(V(0, 0.65, 2.7), V(0, 1.25, 2.95), 0.08, 0.06, '#6f4527', 1, 4).limb(V(0, 1.25, 2.95), V(0, 1.5, 2.55), 0.06, 0.03, '#b08a58', 1, 4);
  if (k.hi) for (const s of [-1, 1]) k.ball(V(s * 0.17, 0.4, -2.45), [0.05, 0.13, 0.16], '#efe8d8').ball(V(s * 0.195, 0.4, -2.46), [0.04, 0.06, 0.07], '#23211f');
  men(k, { tunic: '#b8a27a', hat: '#a9823c' }, k.hi ? [[-0.12, -1.6, 0.55], [0.13, -1.1, 0.55], [-0.1, 0.1, 0.55], [0.12, 1.1, 0.55], [0, 2.1, 0.55]] : [[0, -1.3, 0.55], [0, 1.2, 0.55]], 0.45);
  for (const [i, y] of [0.46, 0.33, 0.2].entries()) oars(k, k.hi ? 13 - i : 6, -1.95 + i * 0.06, 1.95 + i * 0.06, 0.44 - i * 0.04, y, 0.95 - i * 0.17); });
// The two fleets of 480 BC. Greek ships low and small; Persian ships with high sterns and high decks (Plutarch, Themistocles 14).
// On deck: Greek armoured men and archers; on every ship of the king Persians, Medes and Saka (Herodotus 7.96) in soft caps and coloured coats.
// The stripe has the colour of the side. Hull colours, shields along the rail and the painted stripe are judgement.
const FLEETS = {
  athens: { hull: ['#3a2a20', '#57391f'], deck: '#b08a58', crew: 'greek' }, greek: { hull: ['#7d5230', '#694327'], deck: '#b89564', crew: 'greek' }, aegina: { hull: ['#96683a', '#80562f'], deck: '#c4a472', crew: 'greek' },
  phoenicia: { hull: ['#5f2f26', '#4c2a2a'], deck: '#a8834f', crew: 'king', high: true, shields: ['#c9973a', '#8e4a34', '#d8c79c'] }, cilicia: { hull: ['#a98052', '#927049'], deck: '#cdb07c', crew: 'king', high: true, shields: ['#a57f55', '#8a6340'] }, ionia: { hull: ['#6b4a38', '#7a5a3a'], deck: '#b99a68', crew: 'both' }
};
const DECK = { hoplite: ['#c9c2ae', '#b08a48'], hoplite2: ['#8f3b2c', '#a9823c'], archer: ['#d9ccaa', '#5a3b22'], persian: ['#7a4a86', '#e3c98a'], mede: ['#b0672e', '#d8b56a'], saka: ['#4f7a5a', '#b98a4a'] };
function trireme(k, F, color) {
  const L = F.high ? 6.0 : 5.6, H = F.high ? 0.5 : 0.38, y = F.high ? 0.74 : 0.5, side = k.accent || '#b08d3c'; hull(k, L, F.high ? 0.54 : 0.46, H, color, F.deck, F.high ? 0.75 : 0.3); k.at(still);
  k.box(V(0, y, 0.1), [F.high ? 0.72 : 0.5, 0.05, 3.9], F.deck); if (F.high) for (const s of [-1, 1]) k.box(V(s * 0.37, y - 0.12, 0.1), [0.03, 0.24, 3.9], color);
  for (const s of [-1, 1]) for (let i = 0, n = k.hi ? 6 : 3; i < n; i++) { const z0 = -1.95 + i * 3.9 / n, z1 = z0 + 3.9 / n, w = z => (F.high ? 0.54 : 0.46) * Math.pow(1 - Math.pow(Math.abs(z * 2 / L), z < 0 ? 2 : 3.2), 0.6) + 0.012; k.quad([s * w(z0), H * 0.98, z0], [s * w(z1), H * 0.98, z1], [s * w(z1) * 0.95, H * 0.68, z1], [s * w(z0) * 0.95, H * 0.68, z0], side, s > 0); }
  k.limb(V(0, 0.06, -L / 2 + 0.15), V(0, 0.02, -L / 2 - 0.55), 0.11, 0.04, '#b08d3c', 1, 5); // the ram
  if (F.high) k.limb(V(0, 0.8, L / 2 - 0.15), V(0, 1.75, L / 2 + 0.12), 0.11, 0.07, color, 1, 5).limb(V(0, 1.75, L / 2 + 0.12), V(0, 2.0, L / 2 - 0.4), 0.07, 0.03, F.deck, 1, 4).limb(V(0, 0.65, -L / 2 + 0.1), V(0, 1.3, -L / 2 - 0.02), 0.09, 0.06, color, 1, 5).ball(V(0, 1.38, -L / 2 - 0.05), [0.16, 0.24, 0.2], '#c9973a').box(V(0, 1.0, L / 2 - 0.75), [0.5, 0.34, 0.6], '#7d2f45');
  else { k.limb(V(0, 0.45, L / 2 - 0.15), V(0, 1.1, L / 2 + 0.12), 0.08, 0.06, color, 1, 4); for (const x of [-0.05, 0.05]) k.limb(V(x, 1.1, L / 2 + 0.12), V(x * 2.4, 1.42, L / 2 - 0.35), 0.05, 0.03, F.deck, 1, 4); k.limb(V(0, 0.42, -L / 2 + 0.1), V(0, 0.85, -L / 2 - 0.12), 0.07, 0.04, color, 1, 4); }
  if (k.hi) for (const s of [-1, 1]) k.ball(V(s * 0.17, H * 0.95, -L / 2 + 0.42), [0.05, 0.13, 0.16], '#efe8d8').ball(V(s * 0.195, H * 0.95, -L / 2 + 0.41), [0.04, 0.06, 0.07], '#23211f');
  if (F.shields) for (const s of [-1, 1]) for (let i = 0, n = k.hi ? 9 : 5; i < n; i++) k.limb(V(s * 0.385, y - 0.08, -1.65 + i * 3.4 / (n - 1)), V(s * 0.43, y - 0.08, -1.65 + i * 3.4 / (n - 1)), 0.14, 0.12, F.shields[i % F.shields.length], 1, k.hi ? 9 : 5);
  const spots = k.hi ? [[-0.13, -1.75], [0.14, -1.45], [-0.12, -1.1], [0.13, -0.5], [-0.1, 0.3], [0.13, 0.9], [-0.12, 1.4], [0.08, 1.8]] : [[-0.1, -1.6], [0.12, -0.9], [0, 0.6], [0, 1.6]], kinds = { greek: ['hoplite', 'hoplite2', 'hoplite', 'archer'], king: ['persian', 'mede', 'saka', 'mede'], both: ['hoplite', 'persian', 'mede', 'hoplite2'] }[F.crew];
  spots.forEach(([x, z], i) => { const [tunic, hat] = DECK[kinds[i % 4]]; men(k, { tunic, hat, skin: '#b98660' }, [[x, z, y + 0.02]], 0.5); if (k.hi && kinds[i % 4].startsWith('hoplite')) k.limb(V(x - 0.1, y + 0.2, z - 0.09), V(x - 0.1, y + 0.2, z - 0.13), 0.12, 0.1, i % 2 ? '#c9973a' : '#e9dfc6', 1, 9); if (k.hi) k.limb(V(x + 0.1, y + 0.05, z), V(x + 0.12, y + 0.8, z - 0.08), 0.012, 0.012, wood, 1, 3); });
  const rows = F.high ? [0.52, 0.37, 0.22] : [0.42, 0.3, 0.18]; rows.forEach((h, i) => oars(k, k.hi ? 13 - i : 6, -1.95 + i * 0.06, 1.95 + i * 0.06, (F.high ? 0.5 : 0.43) - i * 0.04, h, 0.95 - i * 0.17));
}
for (const [name, F] of Object.entries(FLEETS)) F.hull.forEach((c, i) => Figures.model('trireme-' + name + (i ? '-2' : ''), 3, k => trireme(k, F, c)));
// Octavian's light ships: small and low, two rows of oars. Antony's heavy ships: high sides, towers with fighters on deck
Figures.model('liburnian', 3, k => { hull(k, 4.3, 0.34, 0.27, '#8a5a34'); mast(k, -0.3, 1.4, 0.035); k.box(V(0, 1.25, -0.3), [1.0, 0.09, 0.09], '#e6dcc0').limb(V(0, 0.03, -2.05), V(0, 0.0, -2.5), 0.06, 0.02, '#a08040', 1, 4).box(V(0, 0.42, 1.8), [0.3, 0.2, 0.35], '#2f5d8a'); oars(k, k.hi ? 9 : 5, -1.45, 1.35, 0.3, 0.26, 0.6); oars(k, k.hi ? 8 : 4, -1.37, 1.27, 0.28, 0.15, 0.48); });
Figures.model('heavy-galley', 3, k => { hull(k, 6.2, 0.78, 0.8, '#6b3f26', '#a98a5c', 0.5); k.at(still).box(V(0, 0.82, 0), [1.5, 0.12, 4.3], '#8a5a34').limb(V(0, 0.1, -2.95), V(0, 0.05, -3.6), 0.12, 0.03, '#a08040', 1, 5).box(V(0, 1.15, 2.55), [0.7, 0.5, 0.6], '#8e2430'); for (const z of [-1.65, 1.3]) { k.box(V(0, 1.28, z), [0.75, 0.85, 0.75], '#9a7850').box(V(0, 1.72, z), [0.88, 0.16, 0.88], '#7a5a38'); men(k, { tunic: '#a8493a', hat: '#a08a50' }, [[-0.2, z - 0.15, 1.75], [0.2, z + 0.1, 1.75]], 0.45); } men(k, { tunic: '#a8493a', hat: '#a08a50' }, [[-0.4, -0.6, 0.86], [0.4, -0.3, 0.86], [-0.4, 0.3, 0.86], [0.4, 0.5, 0.86]], 0.45); mast(k, -0.35, 2.5, 0.06); k.box(V(0, 2.25, -0.35), [1.7, 0.14, 0.14], '#e6dcc0'); oars(k, k.hi ? 11 : 6, -2.0, 2.0, 0.7, 0.55, 0.85); oars(k, k.hi ? 10 : 5, -1.9, 1.9, 0.66, 0.32, 0.8); });

Figures.model('galley-league', 3, galley('furled', ['#2c5aa0', '#f0d27a']));
Figures.model('galley-ottoman', 3, galley('furled', ['#2e7d4a', '#f0d27a']));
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
for (const [name, puff] of [['junk', 0], ['junk-guns', 1]]) Figures.model(name, 3, k => { hull(k, 4.4, 0.7, 0.6, '#6b3f2a', '#b59a68', 1.4); for (const [z, h] of [[-1.2, 2.1], [0, 2.8], [1.3, 2]]) { mast(k, z, h); k.box(V(0.05, h * 0.62, z - 0.05), [h * 0.55, h * 0.62, 0.03], '#b5764a', 0, 0.5); } k.box(V(0, 1.05, 1.7), [0.9, 0.5, 0.7], '#7d4a30'); }, puff);
// a ship of the line: bands of colour along the gun decks, with the gun ports in them
const liner = (paint, bands) => k => { hull(k, 6.2, 0.8, 0.85, paint, '#b59a68', 0.6); for (const [z, h] of [[-1.8, 3.6], [0, 4], [1.8, 3.2]]) { mast(k, z, h, 0.07); for (const [y, w, t] of [[0.36, 1.9, 1], [0.62, 1.6, 0.85], [0.84, 1.2, 0.6]]) sail(k, z - 0.08, h * y, w, t, '#efe8d8'); }
  const n = k.hi ? 10 : 4, side = (z, y, out = 0) => { const t = z / 3.1; return 0.8 * Math.pow(1 - Math.pow(Math.abs(t), t < 0 ? 2 : 3.2), 0.6) * (0.6 + 0.4 * (y + 0.25) / 1.1) + out; }; // the side of the hull, which leans in towards the water
  for (const [y, c] of bands) for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const a = -2.3 + 4.8 * i / n, b = a + 4.8 / n, q = (z, h) => [s * side(z, h, 0.012), h, z]; k.quad(q(a, y + 0.06), q(b, y + 0.06), q(b, y - 0.06), q(a, y - 0.06), c, s > 0); if (k.hi) k.box(V(s * side(a + 0.24, y, 0.016), y, a + 0.24), [0.03, 0.07, 0.1], '#1a1613'); }
  k.limb(V(0, 1.1, -3), V(0, 1.6, -4.1), 0.05, 0.02, wood, 1, 4); };
Figures.model('sail', 3, liner('#3a2f28', [[0.62, '#d7b765']]), 5);
Figures.model('sail-nelson', 3, liner('#23211f', [[0.36, '#e0b43c'], [0.62, '#e0b43c']]), 5);
Figures.model('sail-french', 3, liner('#2a2622', [[0.36, '#b8392e'], [0.62, '#b8392e']]), 5);
Figures.model('sail-spanish', 3, liner('#2a2622', [[0.36, '#efe8d8'], [0.62, '#b8392e']]), 5);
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
// a war rocket on its stand: a tripod with a trough, the rocket with its long stick, and two men
const rocket = coat => k => { k.at(still); const a = V(0, 0.32, 0.55), b = V(0, 1.02, -0.45); k.limb(V(0, 0.8, -0.14), V(-0.42, 0, -0.5), 0.03, 0.03, wood, 1, 5).limb(V(0, 0.8, -0.14), V(0.42, 0, -0.5), 0.03, 0.03, wood, 1, 5).limb(V(0, 0.5, 0.3), V(0, 0, 0.62), 0.03, 0.03, wood, 1, 5).limb(a, b, 0.05, 0.05, '#4c4f52', 1, 6).limb(V(0, 0.72, 0.13), V(0, 1.12, -0.44), 0.075, 0.075, '#8a4a2c', 1, 8).limb(V(0, 1.12, -0.44), V(0, 1.24, -0.61), 0.075, 0.01, '#3b3d40', 1, 8).limb(V(0.03, 0.75, 0.1), V(0.03, 0.0, 1.17), 0.018, 0.014, '#b59a68', 1, 4);
  crew(k, coat, [[-0.7, 0.4], [0.65, 0.75]]); };
Figures.model('rocket-stand-1813', 3, rocket({ tunic: '#27395c', trousers: '#8c8c86', head: 'cap', cap: '#23211f' }), 5);
Figures.model('rocket-stand-1879', 3, rocket({ tunic: '#2b3a5c', trousers: '#2b3a5c', head: 'cap', cap: '#e2d5b5' }), 5);
// ---- ships and engines of single periods
// an open boat with rowers and a few fighters
const rowboat = (L, W, color, crew1, more) => k => { hull(k, L, W, 0.34, color, '#a98a5c', 1.1); const n = k.hi ? 7 : 4; oars(k, n, -L * 0.3, L * 0.32, W * 0.86, 0.32, 0.55); men(k, crew1, Array.from({ length: n * 2 }, (_, i) => [(i % 2 ? 1 : -1) * W * 0.42, -L * 0.28 + ((i / 2) | 0) * L * 0.6 / (n - 1), 0.12])); more?.(k); };
Figures.model('river-boat', 3, rowboat(3.6, 0.42, '#6b4a30', { tunic: '#7a5a3a' }));
Figures.model('river-boat-viet', 3, rowboat(3.9, 0.36, '#5b3a26', { tunic: '#6d4a2c', hat: '#c9b078' }, k => k.at(still).limb(V(0, 0.45, -1.8), V(0, 0.85, -2.3), 0.07, 0.03, '#8d3b2c', 1, 5)));
Figures.model('japan-boat', 3, rowboat(4.2, 0.5, '#7d5a3a', { tunic: '#e4dccb' }, k => { k.at(still).box(V(0, 0.62, 0.9), [0.8, 0.05, 1.1], '#a98a5c'); for (const x of [-0.36, 0.36]) for (const z of [0.42, 1.38]) k.limb(V(x, 0.2, z), V(x, 0.62, z), 0.02, 0.02, wood, 1, 4); men(k, { tunic: '#8e2430', hat: '#23211f' }, [[0, -0.9]], 0.5); bowmen(k, { tunic: '#8e2430', hat: '#23211f' }, [[-0.19, 0.72, 0.64, 0.25], [0.17, 1.15, 0.64, -0.2]]); mast(k, 1.95, 1.7, 0.025); k.box(V(0.02, 1.35, 2.1), [0.02, 0.6, 0.26], '#a8322c'); }));
Figures.model('japan-boat-white', 3, rowboat(4.2, 0.5, '#7d5a3a', { tunic: '#e4dccb' }, k => { k.at(still).box(V(0, 0.62, 0.9), [0.8, 0.05, 1.1], '#a98a5c'); men(k, { tunic: '#3f5f8a', hat: '#23211f' }, [[0, -0.9]], 0.5); bowmen(k, { tunic: '#3f5f8a', hat: '#23211f' }, [[-0.19, 0.72, 0.64, 0.25], [0.17, 1.15, 0.64, -0.2]]); mast(k, 1.95, 1.7, 0.025); k.box(V(0.02, 1.35, 2.1), [0.02, 0.6, 0.26], '#f5f1e6'); }));
// a small boat full of dry reeds, burning
Figures.model('fire-boat', 3, k => { hull(k, 3.4, 0.5, 0.36, '#4f3524', '#6b5636', 0.9); k.at(still); for (let i = 0; i < (k.hi ? 9 : 4); i++) k.limb(V(-0.3 + (i % 3) * 0.3, 0.3, -1 + i * 0.24), V(-0.2 + (i % 3) * 0.2, 0.75, -0.9 + i * 0.24), 0.13, 0.05, i % 2 ? '#b59a4a' : '#8f7a3a', 1, 5); for (const [x, z, h] of [[0, -0.6, 1.5], [0.2, 0.2, 1.9], [-0.2, 0.9, 1.4], [0.05, 0.5, 1.2]]) k.limb(V(x, 0.5, z), V(x, h, z + 0.15), 0.24, 0.01, '#f08a2c', 1, 6).limb(V(x, 0.5, z), V(x, h * 0.7, z + 0.1), 0.13, 0.01, '#ffd36b', 1, 5); }, 8);
// the galleon: beak, high stern, four masts, square sails and a slanting one at the back
const galleon = (paint, stripe, cross) => k => { hull(k, 5.4, 0.8, 0.75, paint, '#b59a68', 0.9); k.at(still).box(V(0, 0.92, 1.75), [1.25, 0.5, 1.3], paint).box(V(0, 1.3, 2.05), [1.05, 0.42, 0.8], stripe).box(V(0, 1.65, 2.25), [0.85, 0.3, 0.5], paint).box(V(0, 0.95, -1.55), [1.0, 0.36, 0.7], stripe).limb(V(0, 0.85, -2.3), V(0, 1.0, -3.2), 0.16, 0.04, stripe, 1, 5).limb(V(0, 1.1, -2.4), V(0, 1.9, -3.6), 0.05, 0.02, wood, 1, 4);
  for (const [z, h] of [[-1.25, 3.1], [0.1, 3.6]]) { mast(k, z, h, 0.07); sail(k, z - 0.08, h * 0.48, 1.9, 1.25, '#eee6d0'); sail(k, z - 0.08, h * 0.83, 1.1, 0.7, '#eee6d0'); if (cross) k.box(V(0, h * 0.48, z - 0.17), [0.14, 0.95, 0.02], '#a8322c', 0.05).box(V(0, h * 0.5, z - 0.17), [0.9, 0.14, 0.02], '#a8322c', 0.05); }
  for (const [z, h] of [[1.3, 2.7], [2.1, 2.3]]) { mast(k, z, h, 0.05); k.limb(V(0, h * 0.55, z - 0.6), V(0, h * 1.05, z + 0.45), 0.025, 0.02, wood, 1, 4); for (const q of [true, false]) k.quad([0.02, h * 0.56, z - 0.58], [0.02, h * 1.04, z + 0.43], [0.02, h * 0.55, z + 0.62], [0.02, h * 0.53, z + 0.1], '#e6dcc0', q); }
  ports(k, k.hi ? 7 : 4, -1.3, 1.5, 0.7, 0.42); };
Figures.model('galleon', 3, galleon('#4a3526', '#7a3a2c', true), 5); Figures.model('galleon-english', 3, galleon('#5a4030', '#3f6b4a', false), 5);
// a river gunboat of the American Civil War: low, sloping iron sides, two tall funnels
Figures.model('river-ironclad', 3, k => { hull(k, 5.4, 0.95, 0.3, '#3b3f42', '#5a5148', 0.2); const c = '#4a4f54', a = [0.98, 0.3], b = [0.62, 0.82], z0 = -1.9, z1 = 1.8, d = 0.36; for (const s of [-1, 1]) k.quad([s * a[0], a[1], z0], [s * a[0], a[1], z1], [s * b[0], b[1], z1 - d], [s * b[0], b[1], z0 + d], c, s > 0);
  k.quad([-a[0], a[1], z0], [a[0], a[1], z0], [b[0], b[1], z0 + d], [-b[0], b[1], z0 + d], c, false); k.quad([-a[0], a[1], z1], [a[0], a[1], z1], [b[0], b[1], z1 - d], [-b[0], b[1], z1 - d], c, true); k.quad([-b[0], b[1], z0 + d], [b[0], b[1], z0 + d], [b[0], b[1], z1 - d], [-b[0], b[1], z1 - d], '#6b6358', false, true);
  k.at(still); for (const s of [-1, 1]) k.limb(V(s * 0.34, 0.8, -0.5), V(s * 0.34, 2.5, -0.5), 0.13, 0.13, '#26282a', 1, 9).limb(V(s * 0.34, 2.5, -0.5), V(s * 0.34, 2.62, -0.5), 0.19, 0.19, '#26282a', 1, 9); k.box(V(0, 1.0, -1.05), [0.45, 0.38, 0.4], '#5a5f63').box(V(0, 0.95, 1.05), [1.05, 0.4, 0.6], '#7d6846'); ports(k, 4, -1.1, 1.1, 0.82, 0.55); for (const x of [-0.35, 0, 0.35]) k.limb(V(x, 0.5, -1.85), V(x, 0.5, -2.12), 0.05, 0.05, dark, 1, 6); }, 5);
// a grey rubber boat with soldiers and paddles
Figures.model('assault-boat', 3, k => { k.at(still); const c = '#3d4238'; for (const s of [-1, 1]) k.limb(V(s * 0.45, 0.12, 1.4), V(s * 0.45, 0.14, -1.0), 0.17, 0.17, c, 1, 8).limb(V(s * 0.45, 0.14, -1.0), V(0, 0.3, -1.65), 0.17, 0.14, c, 1, 8); k.box(V(0, 0.03, 0.1), [0.8, 0.06, 2.5], '#2b2e28').box(V(0, 0.16, 1.4), [0.8, 0.26, 0.1], c).box(V(0, 0.4, 1.6), [0.2, 0.45, 0.22], '#1f2123'); men(k, { tunic: '#b09a68', hat: '#8f8458', skin: '#a8754f' }, [[-0.38, -0.8], [0.38, -0.7], [-0.38, -0.2], [0.38, -0.1], [-0.38, 0.4], [0.38, 0.5], [0, 1.05]], 0.5); });
// a landing craft with a ramp, which carries a tank until the shore
Figures.model('landing-craft', 3, k => { const c = '#6f7a78'; k.at(still).box(V(0, 0.16, 0.05), [1.7, 0.42, 4.3], c); for (const s of [-1, 1]) k.box(V(s * 0.8, 0.62, 0.05), [0.12, 0.55, 4.3], c); k.box(V(0, 0.68, -2.15), [1.6, 0.85, 0.1], '#5d6765', -0.25).box(V(0, 0.75, 1.85), [1.6, 0.85, 0.7], c).box(V(0, 1.3, 1.9), [0.6, 0.35, 0.5], '#5d6765').box(V(0, 0.55, -0.2), [1.1, 0.4, 2.0], '#5a5f47').box(V(0, 0.88, -0.1), [0.75, 0.3, 0.95], '#5a5f47').limb(V(0, 0.9, -0.5), V(0, 0.98, -1.6), 0.05, 0.04, '#4a4f3a', 1, 6); });
// boats that bring men ashore: a tracked landing vehicle, a landing boat with a ramp, and a ship's boat with rowers
const helmets = { tunic: '#6d6f4c', hat: '#545a3a' }, seats = (x, z0, z1, n, y) => Array.from({ length: n * 2 }, (_, i) => [i % 2 ? x : -x, z0 + ((i / 2) | 0) * (z1 - z0) / (n - 1), y]);
Figures.model('amtrac', 3, k => { const c = '#5f6b5c', t = '#2f322d'; k.at(still).box(V(0, 0.42, 0.1), [1.05, 0.5, 3.1], c).box(V(0, 0.5, -1.55), [1.05, 0.5, 0.5], c, 0.5).box(V(0, 0.82, -1.1), [1.0, 0.34, 0.5], c).box(V(0, 0.82, 1.62), [1.05, 0.34, 0.1], c); for (const s of [-1, 1]) { k.box(V(s * 0.66, 0.45, 0.05), [0.3, 0.62, 3.3], c).box(V(s * 0.66, 0.79, 0.05), [0.32, 0.07, 3.3], t).box(V(s * 0.66, 0.16, 0.05), [0.32, 0.12, 2.7], t).box(V(s * 0.66, 0.5, -1.65), [0.32, 0.5, 0.2], t, 0.5).box(V(s * 0.66, 0.5, 1.72), [0.32, 0.5, 0.2], t, -0.5); k.limb(V(s * 0.4, 1.05, -0.8), V(s * 0.4, 1.08, -1.45), 0.035, 0.025, dark, 1, 5).box(V(s * 0.4, 1.0, -0.85), [0.18, 0.2, 0.06], c); } men(k, helmets, seats(0.27, -0.55, 1.35, k.hi ? 5 : 3, 0.62), 0.5); });
Figures.model('landing-boat', 3, k => { const c = '#76817c'; k.at(still).box(V(0, 0.16, 0.05), [1.15, 0.4, 3.7], c); for (const s of [-1, 1]) k.box(V(s * 0.55, 0.52, 0.05), [0.1, 0.5, 3.7], c); k.box(V(0, 0.55, -1.85), [1.1, 0.75, 0.1], '#5d6765', -0.25).box(V(0, 0.52, 1.85), [1.1, 0.5, 0.1], c).box(V(0, 0.6, 1.4), [0.5, 0.4, 0.4], '#5d6765'); men(k, helmets, seats(0.27, -1.45, 0.95, k.hi ? 6 : 4, 0.5), 0.5); });
for (const [name, coat, hat, skin] of [['ship-boat-red', '#a8322c', '#23211f'], ['ship-boat-khaki', '#8a7a52', '#7d6f4a'], ['ship-boat-turk', '#a8493a', '#efe8d8', '#b58a64']]) Figures.model(name, 3, rowboat(3.8, 0.55, '#75593c', { tunic: '#e2dccb', hat: '#2f3e57' }, k => men(k, { tunic: coat, hat, skin }, seats(0.13, -1.05, 1.15, k.hi ? 6 : 4, 0.2), 0.5)));
// the early trebuchet: a team pulls the short end down with ropes
Figures.model('traction-trebuchet', 2, k => { k.at(still); for (const x of [-0.42, 0.42]) k.box(V(x, 0.07, 0), [0.12, 0.14, 2.2], wood).limb(V(x, 0.1, -0.85), V(x * 0.8, 1.9, 0), 0.055, 0.045, wood, 1, 4).limb(V(x, 0.1, 0.85), V(x * 0.8, 1.9, 0), 0.055, 0.045, wood, 1, 4); for (const z of [-0.95, 0.95]) k.box(V(0, 0.07, z), [0.95, 0.1, 0.1], wood); k.limb(V(-0.5, 1.9, 0), V(0.5, 1.9, 0), 0.05, 0.05, dark);
  k.at(thrower, 1.9, 0, 1.6).limb(V(0, 2.25, -0.8), V(0, 0.75, 2.1), 0.05, 0.03, wood, 1, 5).limb(V(-0.35, 2.25, -0.8), V(0.35, 2.25, -0.8), 0.035, 0.035, wood, 1, 4).limb(V(0, 0.75, 2.1), V(0, 0.3, 1.6), 0.01, 0.01, '#d9c9a0', 1, 3).ball(V(0, 0.28, 1.56), [0.2, 0.17, 0.2], '#8b8577'); k.at(still); for (const x of [-0.33, -0.11, 0.11, 0.33]) k.limb(V(x, 2.15, -0.82), V(x * 1.9, 0.95, -1.75), 0.009, 0.009, '#d9c9a0', 1, 3);
  crew(k, { tunic: '#8a7a5e', trousers: '#6b5b45', head: 'cap', cap: '#5b4a3a' }, [[-0.62, -1.75], [-0.2, -1.95], [0.22, -1.8], [0.64, -1.95], [0.5, 1.5]]); });
}
