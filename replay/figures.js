// Builds the soldiers. Each figure is one unit tall, faces -z, and is made of parts that the shader below swings at the joints.
{
const J = { body: 0, thighL: 1, thighR: 2, shinL: 3, shinR: 4, arm: 5, shield: 6, horse: 10, legFL: 11, legFR: 12, legBL: 13, legBR: 14, neck: 15, tail: 16, footFL: 21, footFR: 22, footBL: 23, footBR: 24, string: 41, nocked: 42, upper: 43, fore: 44, bow: 45, dart: 46, seat: 50 };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function builder(hi) {
  const pos = [], nor = [], col = [], part = [], c = new THREE.Color(), up = V(0, 1, 0);
  let joint = [0, 0, 0, 0];
  const put = (g, color) => {
    g = g.index ? g.toNonIndexed() : g; c.set(color); const p = g.attributes.position.array;
    pos.push(...p); nor.push(...g.attributes.normal.array);
    for (let i = 0; i < p.length; i += 3) { col.push(c.r, c.g, c.b); part.push(...joint); }
  };
  const k = {
    hi,
    at(type, y = 0, z = 0, knee = 0) { joint = [type, y, z, knee]; return k; },
    // tapered limb from a to b
    limb(a, b, r1, r2, color, flat = 1, sides = hi ? 8 : 4) {
      const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r1, d.length(), sides, 1, !hi); if (flat !== 1) g.scale(1, 1, flat);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); put(g, color); return k;
    },
    ball(p, s, color, tilt = 0) { const g = new THREE.SphereGeometry(0.5, hi ? 10 : 5, hi ? 7 : 3).scale(...s); if (tilt) g.rotateX(tilt); put(g.translate(p.x, p.y, p.z), color); return k; },
    dome(p, s, color) { put(new THREE.SphereGeometry(0.5, hi ? 10 : 5, hi ? 4 : 2, 0, Math.PI * 2, 0, Math.PI / 2).scale(...s).translate(p.x, p.y, p.z), color); return k; },
    box(p, s, color, rx = 0, ry = 0, rz = 0) { put(new THREE.BoxGeometry(...s).rotateZ(rz).rotateX(rx).rotateY(ry).translate(p.x, p.y, p.z), color); return k; },
    mesh(g, color) { put(g, color); return k; }, // any shape
    // curved shield, bulging to the front (-z); w and h in figure heights
    shell(p, w, h, color, rim, turn = 0, curve = 0.09) {
      const disc = (s, z, colour) => { const g = new THREE.CircleGeometry(0.5, hi ? 18 : 7), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i); q.setXYZ(i, x * w * s, y * h * s, -(1 - 4 * x * x) * curve - z); }
        const f = g.toNonIndexed(), a = f.attributes.position.array.slice(); for (let i = 0; i < a.length; i += 9) for (let n = 0; n < 3; n++) { const t = a[i + n]; a[i + n] = a[i + 3 + n]; a[i + 3 + n] = t; } // front face looks to -z
        const front = new THREE.BufferGeometry(); front.setAttribute('position', new THREE.BufferAttribute(a, 3)); front.computeVertexNormals(); put(front.rotateY(turn).translate(p.x, p.y, p.z), colour);
        if (s === 1) { f.computeVertexNormals(); put(f.rotateY(turn).translate(p.x, p.y, p.z), '#6b4f33'); } };
      disc(1, 0, rim); disc(0.9, 0.006, color); return k;
    },
    // four corners; out says which side the surface should face when it stands upright, top that it lies flat facing up
    quad(a, b, c, d, color, out, top) {
      const v = [a, b, c, a, c, d], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.computeVertexNormals();
      const n = g.attributes.normal; if (top ? n.getY(0) < 0 : (n.getX(0) > 0) !== out) { g.setAttribute('position', new THREE.Float32BufferAttribute([a, c, b, a, d, c].flat(), 3)); g.computeVertexNormals(); }
      put(g, color); return k;
    },
    // flat-edged shape given by its outline, bulging to the front like shell()
    fan(p, edge, z, color, turn, curve = 0.06) {
      const w = Math.max(...edge.map(e => Math.abs(e[0]))) || 1, at = ([x, y]) => [x, y, -(1 - x * x / w / w) * curve - z], mid = at([0, 0]), a = [], b = [];
      edge.forEach((e, i) => { const q = at(e), r = at(edge[(i + 1) % edge.length]); a.push(...mid, ...r, ...q); b.push(...mid, ...q, ...r); });
      for (const [v, colour] of z ? [[a, color]] : [[a, color], [b, '#6b4f33']]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); put(g.rotateY(turn).translate(p.x, p.y, p.z), colour); }
      return k;
    },
    reach() { const m = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const a = i % 3; m[a] = Math.min(m[a], pos[i]); m[a + 3] = Math.max(m[a + 3], pos[i]); } return m; }, // how far everything drawn so far extends
    done() {
      const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['part', part, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); return g;
    }
  };
  return k;
}

const bronze = '#b08a48', iron = '#8b9096', mail = '#747a80', leather = '#6a4527', wood = '#7a5a36', bone = '#e9dfc6';

// ---- one standing man; o says what he wears
const steel = '#a4abb1';
const hats = {                          // later headgear; q is the middle of the skull
  crested(k, o, q) { const c = o.metal || bronze; k.dome(V(0, 0.885, 0), [0.18, 0.23, 0.2], c).box(V(-0.066, 0.855, -0.05), [0.03, 0.11, 0.075], c).box(V(0.066, 0.855, -0.05), [0.03, 0.11, 0.075], c).box(V(0, 0.885, -0.098), [0.022, 0.07, 0.014], c).ball(V(0, 1.03, 0.03), [0.035, 0.12, 0.3], o.plume || '#8e2430', -0.25); },
  phrygian(k, o, q) { const c = o.metal || bronze; k.dome(V(0, 0.885, 0), [0.18, 0.24, 0.2], c).ball(V(0, 1.02, -0.035), [0.06, 0.1, 0.1], c); if (o.plume) k.ball(V(0, 1.05, 0.05), [0.03, 0.09, 0.2], o.plume, -0.5); },
  kettle(k, o, q) { const c = o.metal || steel; k.dome(V(0, 0.905, 0), [0.17, 0.2, 0.18], c).limb(V(0, 0.9, 0), V(0, 0.92, 0), 0.135, 0.09, c); },
  great(k, o, q) { const c = o.metal || steel; k.ball(V(0, 0.9, 0), [0.19, 0.24, 0.21], c).limb(V(0, 0.78, 0), V(0, 0.86, 0), 0.115, 0.09, c).box(V(0, 0.9, -0.1), [0.12, 0.014, 0.02], '#1d2226'); if (o.plume) k.ball(V(0, 1.06, 0.04), [0.04, 0.1, 0.14], o.plume, -0.4); },
  mitre(k, o, q) { const c = o.cap || '#a8322c', m = o.metal || '#c9a24a'; k.limb(V(0, 0.89, 0.005), V(0, 1.16, 0.0), 0.096, 0.02, c, 0.9).box(V(0, 0.99, -0.083), [0.15, 0.17, 0.014], m, -0.14).box(V(0, 1.115, -0.058), [0.08, 0.1, 0.014], m, -0.14).ball(V(0, 1.18, -0.02), [0.045, 0.05, 0.045], o.plume || '#efe8d6').limb(V(0, 0.885, 0.004), V(0, 0.925, 0.004), 0.102, 0.1, o.plume || '#efe8d6', 1.05); },
  bonnet(k, o, q) { const c = o.cap || '#2f4f86'; k.limb(V(0, 0.915, 0), V(0, 0.94, 0), 0.09, 0.128, c, 1.05).limb(V(0, 0.94, 0), V(0, 0.975, 0.01), 0.128, 0.07, c, 1.05).ball(V(0, 0.985, 0.01), [0.04, 0.035, 0.04], o.plume || '#a8322c'); },
  furcap(k, o, q) { const c = o.cap || '#8e2f2a'; k.dome(V(0, 0.93, 0.005), [0.18, 0.22, 0.19], c).limb(V(0, 0.9, 0), V(0, 0.955, 0), 0.112, 0.112, o.fur || '#5a4431', 1.05); },
  lobster(k, o, q) { const c = o.metal || '#8f959a'; k.dome(V(0, 0.9, 0), [0.185, 0.22, 0.2], c).box(V(0, 0.93, -0.12), [0.14, 0.014, 0.07], c, 0.2); for (const x of [-1, 1]) k.box(V(x * 0.086, 0.85, -0.01), [0.016, 0.1, 0.09], c); for (let i = 0; i < 3; i++) k.box(V(0, 0.875 - i * 0.035, 0.1 + i * 0.022), [0.15 + i * 0.012, 0.045, 0.03], c, -0.5); if (k.hi) for (const x of [-0.045, 0, 0.045]) k.box(V(x, 0.875, -0.115), [0.007, 0.11, 0.007], c); },
  fieldcap(k, o, q) { const c = o.cap || '#27395c'; k.limb(V(0, 0.91, 0), V(0, 0.945, 0), 0.09, 0.091, o.plume || c).limb(V(0, 0.945, 0), V(0, 0.985, 0.005), 0.092, 0.1, c); },
  quilted(k, o, q) { const c = o.cap || '#efe8d6', d = o.plume || '#a8322c'; k.dome(V(0, 0.895, 0), [0.2, 0.22, 0.215], c).limb(V(0, 0.885, 0), V(0, 0.93, 0), 0.108, 0.104, d, 1.05); if (k.hi) k.box(V(0, 0.955, 0), [0.015, 0.1, 0.2], d).box(V(0, 0.955, 0), [0.19, 0.1, 0.015], d).box(V(0, 0.82, 0.095), [0.15, 0.12, 0.03], c, -0.15); },
  burgonet(k, o, q) { const c = o.metal || steel; k.dome(V(0, 0.9, 0), [0.18, 0.22, 0.2], c).box(V(0, 1.0, 0.01), [0.014, 0.05, 0.18], c).box(V(0, 0.925, -0.115), [0.13, 0.014, 0.06], c, 0.25).box(V(0, 0.83, 0.095), [0.13, 0.05, 0.05], c, 0.5); for (const x of [-1, 1]) k.box(V(x * 0.082, 0.845, -0.02), [0.018, 0.1, 0.08], c); },
  morion(k, o, q) { const c = o.metal || steel; k.dome(V(0, 0.9, 0), [0.17, 0.22, 0.2], c).box(V(0, 1.0, 0), [0.014, 0.08, 0.17], c).ball(V(0, 0.915, 0), [0.23, 0.03, 0.32], c); },
  turban(k, o, q) { const c = o.cap || '#efe8d6'; k.ball(V(0, 0.95, 0.01), [0.22, 0.12, 0.23], c).ball(V(0, 0.99, 0.01), [0.15, 0.13, 0.16], o.plume || c); },
  spiked(k, o, q) { const c = o.metal || steel; k.dome(V(0, 0.89, 0), [0.18, 0.25, 0.2], c).limb(V(0, 1.0, 0), V(0, 1.12, 0), 0.02, 0.003, c, 1, 4).limb(V(0, 0.8, 0.02), V(0, 0.9, 0.012), 0.1, 0.09, mail); if (o.cap) k.limb(V(0, 0.9, 0), V(0, 0.94, 0), 0.104, 0.1, o.cap, 1.1); },
  tall(k, o, q) { const c = o.cap || '#efe8d6'; k.limb(V(0, 0.9, 0), V(0, 1.12, 0.01), 0.09, 0.085, c).box(V(0, 0.98, 0.1), [0.14, 0.26, 0.03], c, 0.12).box(V(0, 0.96, -0.092), [0.03, 0.1, 0.01], '#c9a24a'); },
  hood(k, o, q) { const c = o.cap || '#7a5a3a'; k.ball(V(0, 0.905, 0.025), [0.17, 0.2, 0.18], c).limb(V(0, 0.77, 0), V(0, 0.85, 0.02), 0.12, 0.085, c); },
  shako(k, o, q) { const c = o.cap || '#1f2226'; k.limb(V(0, 0.92, 0), V(0, 1.09, 0), 0.085, 0.1, c).box(V(0, 0.915, -0.1), [0.13, 0.012, 0.06], '#15171a', 0.25).box(V(0, 1.0, -0.094), [0.045, 0.05, 0.012], '#c9a24a').ball(V(0, 1.12, -0.07), [0.03, 0.08, 0.03], o.plume || '#e9e2d2'); },
  bearskin(k, o, q) { k.ball(V(0, 1.01, 0), [0.21, 0.32, 0.22], o.cap || '#1e1a18'); if (o.plume) k.ball(V(0.1, 1.04, 0), [0.03, 0.16, 0.04], o.plume); },
  busby(k, o, q) { k.limb(V(0, 0.91, 0), V(0, 1.06, 0), 0.095, 0.105, o.cap || '#2a211c'); if (o.plume) k.ball(V(0, 1.13, -0.04), [0.03, 0.14, 0.03], o.plume); },
  tricorne(k, o, q) { const c = o.cap || '#1f2226'; k.dome(V(0, 0.92, 0), [0.16, 0.15, 0.17], c); for (const a of [0, 2.094, -2.094]) k.box(V(Math.sin(a) * 0.09, 0.945, Math.cos(a) * 0.09), [0.23, 0.06, 0.015], c, 0, a); if (k.hi && o.hair) k.box(V(0, 0.83, 0.09), [0.03, 0.14, 0.03], o.hair); },
  bicorne(k, o, q) { const c = o.cap || '#1f2226'; k.dome(V(0, 0.91, 0), [0.16, 0.14, 0.17], c).box(V(0, 0.98, -0.03), [0.32, 0.13, 0.03], c).box(V(0, 0.98, 0.04), [0.3, 0.14, 0.03], c); },
  crestedDragoon(k, o, q) { const c = o.metal || '#c9a24a'; k.dome(V(0, 0.89, 0), [0.18, 0.23, 0.2], c).ball(V(0, 1.03, 0.02), [0.04, 0.12, 0.24], o.plume || '#1a1613', -0.2).box(V(0, 0.9, 0.13), [0.05, 0.2, 0.05], o.plume || '#1a1613'); },
  kepi(k, o, q) { const c = o.cap || '#2b3a5c'; k.limb(V(0, 0.92, 0), V(0, 1.0, -0.02), 0.087, 0.074, c).box(V(0, 0.92, -0.1), [0.12, 0.012, 0.055], '#15171a', 0.2); },
  slouch(k, o, q) { const c = o.cap || '#8a7a5e'; k.limb(V(0, 0.92, 0), V(0, 0.935, 0), 0.155, 0.15, c).dome(V(0, 0.93, 0), [0.17, 0.17, 0.18], c); if (o.plume) k.ball(V(0.1, 1.01, 0.03), [0.035, 0.17, 0.12], o.plume, -0.5); },
  straw(k, o, q) { k.limb(V(0, 0.91, 0), V(0, 1.02, 0), 0.19, 0.01, o.cap || '#cdb271'); },
  spike(k, o, q) { const c = o.cap || '#23262a'; k.dome(V(0, 0.9, 0), [0.18, 0.2, 0.2], c).limb(V(0, 0.99, 0), V(0, 1.09, 0), 0.02, 0.006, '#c9a24a', 1, 4).box(V(0, 0.905, -0.105), [0.12, 0.012, 0.05], c, 0.2); },
  bascinet(k, o, q) { const c = o.metal || steel; k.dome(V(0, 0.885, 0.008), [0.185, 0.3, 0.205], c).limb(V(0, 0.77, 0), V(0, 0.86, 0.004), 0.125, 0.092, mail).limb(V(0, 0.885, -0.05), V(0, 0.868, -0.17), 0.072, 0.012, c, 1.05); if (k.hi) k.box(V(0, 0.915, -0.092), [0.11, 0.012, 0.03], '#1d2226').ball(V(-0.092, 0.92, -0.01), [0.02, 0.04, 0.04], '#8a8f94').ball(V(0.092, 0.92, -0.01), [0.02, 0.04, 0.04], '#8a8f94'); if (o.plume) k.ball(V(0, 1.06, 0.05), [0.03, 0.12, 0.1], o.plume, -0.4); }, // pointed skull, visor with a snout, mail at the neck
  flatcap(k, o, q) { const c = o.cap || '#77704f'; k.limb(V(0, 0.92, 0), V(0, 0.955, 0), 0.087, 0.09, c).limb(V(0, 0.955, -0.004), V(0, 0.985, 0), 0.115, 0.1, c).box(V(0, 0.925, -0.1), [0.12, 0.012, 0.055], '#3d3526', 0.3); },
  pith(k, o, q) { const c = o.cap || '#d8cba4'; k.dome(V(0, 0.92, 0), [0.18, 0.2, 0.2], c).limb(V(0, 0.91, 0.004), V(0, 0.93, 0), 0.142, 0.1, c); },
  ushanka(k, o, q) { const c = o.cap || '#6b5a48'; k.limb(V(0, 0.92, 0), V(0, 1.0, 0), 0.105, 0.098, c).box(V(-0.085, 0.86, 0.01), [0.03, 0.14, 0.1], c).box(V(0.085, 0.86, 0.01), [0.03, 0.14, 0.1], c).box(V(0, 0.95, -0.098), [0.13, 0.055, 0.02], o.fur || c); },
  steel(k, o, q) { k.dome(V(0, 0.905, 0.003), [0.2, 0.2, 0.225], o.metal || '#5b6147'); },
  brodie(k, o, q) { const c = o.metal || '#6b6547'; k.dome(V(0, 0.92, 0), [0.18, 0.14, 0.19], c).limb(V(0, 0.915, 0), V(0, 0.93, 0), 0.14, 0.12, c); },
  coal(k, o, q) { const c = o.metal || '#4d534b'; k.dome(V(0, 0.9, 0), [0.19, 0.2, 0.2], c).limb(V(0, 0.855, 0.012), V(0, 0.905, 0.008), 0.115, 0.095, c); }
};
function man(k, o) {
  const s = o.skin || '#b98660', trousers = o.trousers, sole = o.shoes || leather;
  for (const [side, th, sh] of [[-1, J.thighL, J.shinL], [1, J.thighR, J.shinR]]) {
    const x = side * 0.075;
    k.at(th, 0.48).limb(V(x, 0.5, 0), V(x * 1.1, 0.26, 0), 0.066, 0.046, trousers || s, 1);
    k.at(sh, 0.48, 0, 0.26).limb(V(x * 1.1, 0.27, 0), V(x * 1.1, 0.04, 0.008), 0.046, 0.03, trousers || s, 1);
    if (k.hi && trousers && o.check) for (const y of [0.24, 0.17, 0.1]) k.limb(V(x * 1.1, y, 0.003), V(x * 1.1, y - 0.022, 0.004), 0.05, 0.046, o.check, 1);
    if (o.greaves && side < 0) k.limb(V(x * 1.1, 0.265, -0.006), V(x * 1.1, 0.07, 0), 0.054, 0.04, bronze, 1);
    k.box(V(x * 1.1, 0.022, -0.03), [0.062, 0.045, 0.15], sole);
  }
  k.at(J.body);
  if (o.tunic) { k.limb(V(0, 0.33, 0), V(0, 0.6, 0), 0.175, 0.125, o.tunic, 0.78); if (o.hem) k.limb(V(0, 0.325, 0), V(0, 0.355, 0), 0.179, 0.172, o.hem, 0.78); }
  else k.limb(V(0, 0.44, 0), V(0, 0.56, 0), 0.13, 0.115, trousers || s, 0.8);
  k.limb(V(0, 0.55, 0), V(0, 0.77, 0), 0.115, 0.158, o.chest || o.tunic || s, 0.68);
  if (o.mail) k.limb(V(0, o.mail === 'long' ? 0.29 : 0.42, 0), V(0, 0.6, 0), o.mail === 'long' ? 0.182 : 0.158, 0.13, mail, 0.8);
  if (o.coif) k.limb(V(0, 0.77, 0.005), V(0, 0.9, 0.012), 0.1, 0.084, mail, 1);
  if (k.hi) k.limb(V(0, 0.545, 0), V(0, 0.575, 0), 0.134, 0.132, leather, 0.8);
  if (o.plate) k.box(V(0, 0.68, -0.108), [0.15, 0.13, 0.022], bronze).box(V(-0.07, 0.75, -0.02), [0.03, 0.02, 0.2], leather).box(V(0.07, 0.75, -0.02), [0.03, 0.02, 0.2], leather);
  if (k.hi && !o.tunic) k.limb(V(0, 0.785, 0), V(0, 0.805, -0.01), 0.068, 0.062, '#d8b04c', 1); // Gaulish neck ring
  if (o.steel) { // plate or scale body armour with a skirt
    const c = o.steel; k.limb(V(0, 0.55, 0), V(0, 0.775, 0), 0.125, 0.166, c, 0.72).limb(V(0, 0.44, 0), V(0, 0.57, 0), 0.17, 0.128, o.skirt || c, 0.8);
    if (o.legs) for (const x of [-0.077, 0.077]) k.at(x < 0 ? J.thighL : J.thighR, 0.48).limb(V(x, 0.5, -0.002), V(x * 1.1, 0.27, -0.002), 0.071, 0.052, c).at(x < 0 ? J.shinL : J.shinR, 0.48, 0, 0.26).limb(V(x * 1.1, 0.28, -0.002), V(x * 1.1, 0.05, 0.004), 0.053, 0.036, c);
    k.at(J.body);
  }
  if (o.belts) k.box(V(0, 0.665, -0.115), [0.034, 0.27, 0.012], o.belts, 0.1, 0, 0.55).box(V(0, 0.665, -0.118), [0.034, 0.27, 0.012], o.belts, 0.1, 0, -0.55);
  if (o.greatcoat) { const c = o.greatcoat; k.limb(V(0, 0.2, 0), V(0, 0.6, 0), 0.2, 0.135, c, 0.8).limb(V(0, 0.55, 0), V(0, 0.775, 0), 0.128, 0.168, c, 0.74).limb(V(0, 0.765, 0), V(0, 0.81, 0), 0.085, 0.09, o.collar || c); if (k.hi) k.limb(V(0, 0.545, 0), V(0, 0.575, 0), 0.146, 0.144, leather, 0.82); }
  if (o.robe) k.limb(V(0, 0.17, 0), V(0, 0.6, 0), 0.19, 0.13, o.robe === true ? o.tunic : o.robe, 0.82); // a long coat
  const wide = o.steel ? 0.016 : 0;
  if (o.strips) for (const x of [-0.055, 0, 0.055]) k.box(V(x, 0.63, 0.108 + wide), [0.026, 0.24, 0.012], o.strips, -0.1); // strips of cloth on the back
  if (o.sash) for (const z of [-1, 1]) k.box(V(0, 0.665, z * (0.112 + wide)), [0.05, 0.3, 0.014], o.sash, z * 0.1, 0, z * 0.75); // a scarf from shoulder to hip
  if (o.blanket) k.limb(V(0.12, 0.8, -0.03), V(-0.14, 0.55, -0.07), 0.042, 0.042, o.blanket).limb(V(0.12, 0.8, 0.03), V(-0.14, 0.55, 0.07), 0.042, 0.042, o.blanket).ball(V(0.12, 0.81, 0), [0.1, 0.07, 0.12], o.blanket);
  if (o.fork) k.limb(V(-0.2, 0, -0.24), V(-0.18, 0.5, -0.2), 0.012, 0.012, wood, 1, 4).limb(V(-0.18, 0.49, -0.2), V(-0.23, 0.6, -0.2), 0.009, 0.007, iron, 1, 4).limb(V(-0.18, 0.49, -0.2), V(-0.13, 0.6, -0.2), 0.009, 0.007, iron, 1, 4); // the forked rest of a long musket
  if (o.patches) o.patches.forEach((c, i) => { const [x, y, z] = [[-0.06, 0.68, -0.113], [0.07, 0.5, -0.125], [-0.07, 0.42, -0.13], [0.05, 0.7, 0.113], [-0.06, 0.48, 0.125]][i % 5]; k.box(V(x, y, z), [0.075, 0.075, 0.012], c); }); // cloth squares sewn on
  if (o.armband) k.limb(V(-0.172, 0.74 - 0.05, -0.004), V(-0.176, 0.655, -0.01), 0.064, 0.06, o.armband, 1);
  if (o.sash) k.limb(V(0, 0.545, 0), V(0, 0.59, 0), 0.136, 0.134, o.sash, 0.82);
  if (o.pack) k.box(V(0, 0.68, 0.15), [0.2, 0.17, 0.09], o.pack).limb(V(-0.1, 0.785, 0.15), V(0.1, 0.785, 0.15), 0.032, 0.032, o.roll || '#8c8c86');
  if (o.spots && o.cloak) for (let i = 0; i < 7; i++) k.box(V(-0.1 + 0.1 * (i % 3), 0.47 + 0.095 * ((i / 2) | 0), 0.137 - 0.016 * ((i / 2) | 0)), [0.034, 0.045, 0.02], o.spots, -0.16); // the skin of a leopard or wolf
  if (o.cloak) k.box(V(0, 0.6, 0.118), [0.29, 0.36, 0.028], o.cloak, -0.16).limb(V(-0.13, 0.76, 0.02), V(0.13, 0.76, 0.02), 0.06, 0.06, o.cloak, 1);
  k.limb(V(0, 0.75, 0), V(0, 0.83, 0), 0.05, 0.045, s, 1).ball(V(0, 0.88, 0), [0.135, 0.17, 0.155], s);
  const veil = o.faceless || k.faceless; // a religious figure: plain white cloth in place of a face
  if (veil) o.head === 'conical' ? k.ball(V(0, 0.848, -0.048), [0.135, 0.115, 0.13], '#f4f0e6') : k.ball(V(0, 0.872, -0.022), [0.15, 0.2, 0.15], '#f4f0e6');
  else if (k.hi) k.box(V(0, 0.872, -0.08), [0.026, 0.045, 0.03], s).box(V(-0.03, 0.895, -0.072), [0.022, 0.012, 0.012], '#2a1c12').box(V(0.03, 0.895, -0.072), [0.022, 0.012, 0.012], '#2a1c12');
  if (o.moustache && k.hi && !veil) k.box(V(0, 0.848, -0.08), [0.085, 0.02, 0.018], o.hair);
  if (o.beard && !veil) k.ball(V(0, 0.835, -0.04), [0.115, 0.1, 0.1], o.hair);
  if (hats[o.head]) hats[o.head](k, o, V(0, 0.9, 0));
  else if (o.head === 'conical') { // riveted iron cone with a nose guard
    k.limb(V(0, 0.885, 0.005), V(0, 1.025, 0.005), 0.094, 0.018, o.metal || iron, 1.1); if (!veil) k.box(V(0, 0.875, -0.1), [0.022, 0.085, 0.014], o.metal || iron);
  } else if (o.head === 'helmet') { // Montefortino: a bronze bowl with a top knob, neck guard and cheek pieces
    k.dome(V(0, 0.895, 0), [0.175, 0.21, 0.195], o.metal || bronze).ball(V(0, 1.005, 0), [0.032, 0.035, 0.032], o.metal || bronze);
    if (k.hi) k.box(V(0, 0.895, 0.1), [0.13, 0.014, 0.05], o.metal || bronze, 0.4).box(V(-0.072, 0.86, -0.025), [0.014, 0.085, 0.06], o.metal || bronze).box(V(0.072, 0.86, -0.025), [0.014, 0.085, 0.06], o.metal || bronze);
    if (o.feathers) for (const x of k.hi ? [-0.03, 0, 0.03] : [0]) k.box(V(x * 1.5, 1.1, 0.02), [k.hi ? 0.022 : 0.075, 0.2, 0.012], x ? '#2a1b2f' : '#4b1f4d', 0.05, 0, -x * 5);
    if (o.plume) k.ball(V(0, 1.03, 0.07), [0.04, 0.07, 0.19], o.plume, -0.7);
  } else if (o.head === 'wolf') { k.dome(V(0, 0.89, 0.005), [0.18, 0.21, 0.21], '#77695a').box(V(0, 0.955, -0.085), [0.07, 0.045, 0.1], '#8b7c6b', 0.25).box(V(0, 0.8, 0.1), [0.15, 0.22, 0.03], '#6b5e50', -0.15); if (k.hi) for (const x of [-0.05, 0.05]) k.box(V(x, 1.01, -0.02), [0.03, 0.05, 0.015], '#5b5044'); }
  else if (o.head === 'cap') k.dome(V(0, 0.89, 0), [0.17, 0.2, 0.185], o.cap || '#b7a27a');
  else { k.dome(V(0, 0.885, 0.012), [0.165, 0.18, 0.175], o.hair || '#2d2018'); if (o.long) k.box(V(0, 0.84, 0.08), [0.13, 0.13, 0.045], o.hair); if (o.band) k.limb(V(0, 0.905, 0), V(0, 0.925, 0), 0.086, 0.084, o.band, 1.1); }
  if (k.hi && o.scabbard !== false && !o.ride) k.box(V(0.155, 0.45, 0.03), [0.03, o.scabbard || 0.3, 0.05], leather, 0.25);
  arms(k, o, s, 0.74);
}
// An archer has jointed arms, so that he can take an arrow, draw and loose (see "bows" in the shader). At rest both arms hang down and the bow lies along the left hand.
const bows = { // half length, bend, how far the tips turn forward, colours of wood and grip
  bow: { half: 0.31, bend: 0.12, tip: 0.06, wood: '#7a4a25', grip: '#3a2618' }, longbow: { half: 0.47, bend: 0.1, tip: 0, wood: '#9a6b38', grip: '#4a3320' },
  yumi: { half: 0.6, bend: 0.13, tip: 0.05, off: -0.3, wood: '#2a1c18', grip: '#b8a27a' } }; // the Japanese bow, held a third of the way up
function archer(k, o, s, y, sleeve, arm) {
  const b = { off: 0, ...bows[o.weapon], ...(o.bow || {}) }, x = 0.165, low = y - 0.33, n = k.hi ? 5 : 2;
  k.at(J.shield, y).limb(V(-x, y + 0.01, 0), V(-x, y - 0.17, 0), 0.05, 0.036, arm, 1).limb(V(-x, y + 0.015, 0), V(-x, y - 0.08, 0), 0.062, 0.054, sleeve, 1).limb(V(-x, y - 0.17, 0), V(-x, low, 0), 0.036, 0.027, arm, 1).ball(V(-x, low, 0), [0.055, 0.06, 0.06], s);
  if (k.hi) k.limb(V(-x, y - 0.21, 0), V(-x, y - 0.3, 0), 0.04, 0.036, leather, 1); // the guard on the bow arm
  // the bow lies along z in the left hand; "up" the arm is towards the archer once he aims
  const at = q => { const a = Math.abs(q), e = Math.max(0, a - 0.75) / 0.25; return V(-x, low - 0.012 + b.bend * a ** 1.7 - b.tip * e * e, q * b.half * (1 + Math.sign(q) * b.off)); };
  k.at(J.bow, y, b.off, b.half); for (let i = -n; i < n; i++) { const [p, q] = [at(i / n), at((i + 1) / n)], w = v => 0.017 * (1 - 0.55 * Math.abs(v / n)); k.limb(p, q, w(i), w(i + 1), b.wood, 1, 4); }
  k.limb(V(-x, low - 0.012, -0.045), V(-x, low - 0.012, 0.045), 0.021, 0.021, b.grip, 1, 5);
  const t0 = at(-0.97), t1 = at(0.97), mid = V(-x, t0.y, 0); k.at(J.string, y, b.off, b.half).limb(t0, mid, 0.0045, 0.0045, '#efe6cf', 1, 3).limb(mid, t1, 0.0045, 0.0045, '#efe6cf', 1, 3);
  k.at(J.upper, y).limb(V(x, y + 0.01, 0), V(x, y - 0.17, 0), 0.05, 0.037, arm, 1).limb(V(x, y + 0.015, 0), V(x, y - 0.08, 0), 0.062, 0.054, sleeve, 1).at(J.fore, y).limb(V(x, y - 0.165, 0), V(x, y - 0.33, 0), 0.038, 0.027, arm, 1).ball(V(x, y - 0.335, 0), [0.055, 0.06, 0.06], s);
  const L = o.weapon === 'bow' ? 0.5 : 0.56; k.at(J.nocked, y).limb(V(x, low, 0), V(x, low, -L), 0.008, 0.008, '#d9c08a', 1, 4).limb(V(x, low, -L), V(x, low, -L - 0.05), 0.016, 0.002, iron, 1, 4).box(V(x, low, -0.075), [0.045, 0.003, 0.09], '#f1ece0').box(V(x, low, -0.075), [0.003, 0.045, 0.09], '#f1ece0');
  // the quiver: on the back, or at the belt of a rider
  const q0 = o.ride ? V(0.17, 0.42, 0.08) : V(0.05, 0.52, 0.135), q1 = o.ride ? V(0.2, 0.66, 0.0) : V(0.115, 0.83, 0.135), up = q1.clone().sub(q0).normalize(); k.at(J.body).limb(q0, q1, 0.036, 0.046, o.quiver || '#6a3f22', 1, k.hi ? 7 : 4);
  for (const [a, c] of k.hi ? [[-0.018, -0.01], [0.016, 0.012], [0.0, -0.018], [-0.008, 0.02], [0.02, -0.01]] : [[0, 0]]) { const p = q1.clone().add(V(a, 0, c)), e = p.clone().addScaledVector(up, 0.1); k.limb(p, e, 0.006, 0.006, '#d9c08a', 1, 3).limb(p.clone().addScaledVector(up, 0.045), e, k.hi ? 0.013 : 0.035, k.hi ? 0.013 : 0.035, o.fletch || '#f1ece0', 1, 3); }
  if (k.hi && !o.ride) k.box(V(0, 0.665, -0.118), [0.026, 0.27, 0.012], leather, 0.1, 0, -0.55);
}
function arms(k, o, s, y) {
  const sleeve = o.sleeve || (o.mail ? mail : o.greatcoat || o.tunic || s), arm = o.greatcoat || (o.trousers && o.tunic && !o.bare ? o.steel && o.sleeve || o.tunic : o.steel && o.sleeve || s), h = V(0.2, y - 0.17, -0.17); // right hand
  if (bows[o.weapon] && !o.aiming) return archer(k, o, s, y, sleeve, arm);
  k.at(J.arm, y).limb(V(0.165, y + 0.01, 0), V(0.19, y - 0.15, 0.015), 0.05, 0.038, arm, 1).limb(V(0.163, y + 0.015, 0), V(0.18, y - 0.075, 0.008), 0.062, 0.055, sleeve, 1).limb(V(0.19, y - 0.15, 0.015), h, 0.037, 0.028, arm, 1); if (arm !== s) k.ball(h, [0.055, 0.06, 0.06], s);
  const w = o.weapon;
  if (w === 'pilum') k.limb(V(h.x, h.y - 0.38, h.z + 0.05), V(h.x, h.y + 0.42, h.z - 0.05), 0.014, 0.014, wood, 1, 4).limb(V(h.x, h.y + 0.42, h.z - 0.05), V(h.x, h.y + 0.75, h.z - 0.09), 0.008, 0.005, iron, 1, 4);
  if (w === 'spear') k.limb(V(h.x, h.y - 0.45, h.z + 0.07), V(h.x, h.y + 0.75, h.z - 0.11), 0.013, 0.012, wood, 1, 4).limb(V(h.x, h.y + 0.75, h.z - 0.11), V(h.x, h.y + 0.88, h.z - 0.13), 0.026, 0.002, iron, 1, 4);
  if (w === 'javelin') k.at(J.dart, y).limb(V(h.x, h.y - 0.06, h.z + 0.42), V(h.x, h.y + 0.05, h.z - 0.42), 0.011, 0.011, wood, 1, 4).limb(V(h.x, h.y + 0.05, h.z - 0.42), V(h.x, h.y + 0.065, h.z - 0.53), 0.018, 0.002, iron, 1, 4);
  if (w === 'long') k.box(V(h.x, h.y + 0.27, h.z - 0.05), [0.02, 0.5, 0.045], '#b9bfc4', 0.12).box(V(h.x, h.y + 0.03, h.z - 0.01), [0.03, 0.025, 0.1], leather);
  if (w === 'short') k.box(V(h.x, h.y + 0.07, h.z - 0.17), [0.018, 0.05, 0.3], '#c3c8cc', -0.35).box(V(h.x, h.y + 0.015, h.z - 0.02), [0.028, 0.08, 0.025], leather, -0.35);
  if (w === 'pike') k.limb(V(h.x, h.y - 0.55, h.z + 0.1), V(h.x, h.y + 1.9, h.z - 0.22), 0.013, 0.01, wood, 1, 4).limb(V(h.x, h.y + 1.9, h.z - 0.22), V(h.x, h.y + 2.03, h.z - 0.24), 0.024, 0.002, iron, 1, 4);
  if (w === 'halberd') k.limb(V(h.x, h.y - 0.5, h.z + 0.07), V(h.x, h.y + 0.75, h.z - 0.11), 0.014, 0.013, wood, 1, 4).box(V(h.x, h.y + 0.68, h.z - 0.16), [0.014, 0.17, 0.12], '#b9bfc4', 0.12).limb(V(h.x, h.y + 0.75, h.z - 0.11), V(h.x, h.y + 0.95, h.z - 0.14), 0.018, 0.002, iron, 1, 4);
  if (w === 'curved') k.box(V(h.x, h.y + 0.17, h.z - 0.03), [0.016, 0.3, 0.04], '#c3c8cc', 0.1).box(V(h.x, h.y + 0.39, h.z - 0.025), [0.016, 0.2, 0.036], '#c3c8cc', -0.28).box(V(h.x, h.y + 0.02, h.z), [0.03, 0.025, 0.09], '#c9a24a');
  if (w === 'musket' || w === 'rifle' || w === 'smg') { const L = w === 'musket' ? 0.62 : w === 'rifle' ? 0.45 : 0.22, at = d => V(h.x - 0.01, h.y + d, h.z - d * 0.16);
    k.limb(at(-0.26), at(-0.02), 0.03, 0.017, wood, 1, 4).limb(at(-0.02), at(L * 0.8), 0.017, 0.013, wood, 1, 4).limb(at(0), at(L), 0.009, 0.008, '#4a4f54', 1, 4); if (w !== 'smg' && o.bayonet !== false) k.limb(at(L), at(L + 0.2), 0.008, 0.002, '#c3c8cc', 1, 4); else if (w === 'smg') k.box(V(h.x - 0.01, h.y + 0.08, h.z - 0.08), [0.018, 0.04, 0.12], '#2d3033'); }
  if (w === 'ak47') { const at = (d, e = 0) => V(h.x - 0.01, h.y + d, h.z - d * 0.16 - e); k.limb(at(-0.28), at(-0.04), 0.03, 0.018, '#8a4f2a', 1, 4).limb(at(-0.04), at(0.12), 0.02, 0.018, '#33373a', 1, 4).limb(at(0.12), at(0.24), 0.019, 0.016, '#8a4f2a', 1, 4).limb(at(0.24), at(0.4), 0.009, 0.008, '#33373a', 1, 4).limb(at(0.07), at(0.1, 0.09), 0.018, 0.017, '#33373a', 1.3, 4).limb(at(0.1, 0.09), at(0.17, 0.15), 0.017, 0.014, '#33373a', 1.3, 4); } // with the curved magazine
  if (w === 'handgun') { const at = d => V(h.x - 0.01, h.y + d, h.z - d * 0.16); k.limb(at(-0.42), at(0.3), 0.017, 0.017, wood, 1, 4).limb(at(0.26), at(0.52), 0.032, 0.027, o.barrel || '#4a4f54', 1, 6).limb(at(0.5), at(0.54), 0.034, 0.034, o.barrel || '#4a4f54', 1, 6); } // a short metal tube on a pole
  if (w === 'crossbow') { const at = (d, e = 0, x = 0) => V(h.x + x, h.y + d, h.z - d * 0.16 - e); // the stock along the arm like a musket, the bow across its front end, the string drawn to the nut, a bolt in the groove
    k.limb(at(-0.2), at(0.36), 0.026, 0.017, wood, 1, 4).box(at(-0.17), [0.03, 0.12, 0.055], wood, -0.16);
    for (const q of [-1, 1]) k.limb(at(0.33, 0.014), at(0.29, 0.014, q * 0.13), 0.015, 0.012, '#54595e', 1, 4).limb(at(0.29, 0.014, q * 0.13), at(0.2, 0.014, q * 0.21), 0.012, 0.007, '#54595e', 1, 4).limb(at(0.2, 0.014, q * 0.21), at(0.08, 0.024), 0.004, 0.004, '#efe6cf', 1, 3);
    k.limb(at(0.08, 0.026), at(0.37, 0.026), 0.007, 0.007, '#d9c08a', 1, 4).limb(at(0.37, 0.026), at(0.42, 0.026), 0.013, 0.002, iron, 1, 4); if (k.hi) k.limb(at(0.36, -0.03, -0.03), at(0.44, 0, -0.03), 0.005, 0.005, iron, 1, 3).limb(at(0.44, 0, -0.03), at(0.44, 0, 0.03), 0.005, 0.005, iron, 1, 3).limb(at(0.44, 0, 0.03), at(0.36, -0.03, 0.03), 0.005, 0.005, iron, 1, 3); }
  if (w === 'panzerfaust') k.limb(V(h.x, h.y - 0.24, h.z + 0.06), V(h.x, h.y + 0.34, h.z - 0.08), 0.02, 0.02, '#6b6a4a', 1, 6).limb(V(h.x, h.y + 0.34, h.z - 0.08), V(h.x, h.y + 0.46, h.z - 0.11), 0.055, 0.05, '#6b6a4a', 1, 7).limb(V(h.x, h.y + 0.46, h.z - 0.11), V(h.x, h.y + 0.54, h.z - 0.13), 0.05, 0.012, '#6b6a4a', 1, 7);
  if (w === 'axe') k.limb(V(h.x, h.y - 0.3, h.z + 0.04), V(h.x, h.y + 0.42, h.z - 0.06), 0.014, 0.013, wood, 1, 4).box(V(h.x, h.y + 0.37, h.z - 0.13), [0.016, 0.17, 0.12], '#b9bfc4', 0.12);
  if (bows[w]) { const q = [[-0.36, 0.09], [-0.2, -0.02], [0, -0.05], [0.2, -0.02], [0.36, 0.09]].map(([a, b]) => V(h.x, h.y + a, h.z + b)); for (let i = 1; i < 5; i++) k.limb(q[i - 1], q[i], 0.012, 0.012, wood, 1, 4); k.limb(q[0], q[4], 0.003, 0.003, '#e8dfc8', 1, 3); }
  if (w === 'sling') k.limb(V(h.x, h.y, h.z), V(h.x + 0.02, h.y - 0.22, h.z - 0.02), 0.006, 0.006, '#d9c9a0', 1, 3).ball(V(h.x + 0.02, h.y - 0.23, h.z - 0.02), [0.05, 0.04, 0.05], '#8b8577');
  k.at(J.shield, y).limb(V(-0.165, y + 0.01, 0), V(-0.185, y - 0.16, -0.02), 0.05, 0.036, arm, 1).limb(V(-0.163, y + 0.015, 0), V(-0.178, y - 0.075, -0.008), 0.062, 0.055, sleeve, 1).limb(V(-0.185, y - 0.16, -0.02), V(-0.13, y - 0.18, -0.16), 0.035, 0.027, arm, 1); if (arm !== s) k.ball(V(-0.13, y - 0.18, -0.16), [0.055, 0.06, 0.06], s);
  const d = o.shield; if (!d) return; if (o.overhead) { k.at(J.body).box(V(0, 1.06, -0.03), [d.w * 1.15, 0.04, d.h], d.rim || leather).box(V(0, 1.085, -0.03), [d.w * 1.02, 0.03, d.h * 0.9], d.color).ball(V(0, 1.11, -0.03), [0.1, 0.07, 0.1], d.boss || iron); return; } // held over the head
  const p = V(-0.12, y - (d.drop || 0.2), -0.2);
  if (d.kite) { // round top, long point
    const g = (s, z) => { const e = [], n = k.hi ? 14 : 6; for (let i = 0; i <= n; i++) { const a = Math.PI * i / n; e.push([Math.cos(a) * d.w / 2 * s, d.h * 0.28 + Math.sin(a) * d.w / 2 * s]); } e.push([0, d.h * 0.28 - (d.h - d.w / 2) * s]); return [e, z]; };
    for (const [[e, z], color] of [[g(1, 0), d.rim || leather], [g(0.88, 0.006), d.color]]) k.fan(p, e, z, color, 0.22);
    k.ball(V(p.x - 0.014, p.y + d.h * 0.24, p.z - 0.075), [0.07, 0.07, 0.05], d.boss || iron); return;
  }
  k.shell(p, d.w, d.h, d.color, d.rim || bronze, 0.22);
  if (d.spine) k.box(V(p.x - 0.022, p.y, p.z - 0.095), [0.022, d.h * 0.78, 0.022], d.spine, 0, 0.22);
  k.ball(V(p.x - 0.022, p.y, p.z - 0.095), [d.w * 0.26, d.w * (d.spine ? 0.42 : 0.26), 0.06], d.boss || iron);
  if (k.hi && d.mark) for (const q of [-1, 1]) k.box(V(p.x - 0.018 + q * d.w * 0.22, p.y + q * d.h * 0.17, p.z - 0.082 - q * 0.015), [d.w * 0.16, d.h * 0.13, 0.012], d.mark, 0, 0.22, 0.6);
}
// ---- horse and rider
function steed(k, o) {
  const c = o.coat || '#6d4527', dark = o.mane || '#2c1d13', b = o.pony ? 0.93 : 1;
  k.at(J.horse).ball(V(0, 0.62, 0.02), [0.29, 0.34, 0.86], c).ball(V(0, 0.64, -0.3), [0.27, 0.36, 0.34], c).ball(V(0, 0.65, 0.32), [0.3, 0.35, 0.36], c);
  k.at(J.neck, 0.7, -0.38).limb(V(0, 0.66, -0.36), V(0, 1.0, -0.62), 0.125, 0.07, c, 1.25).limb(V(0, 1.03, -0.58), V(0, 0.87, -0.86), 0.075, 0.042, c, 1.15).ball(V(0, 0.865, -0.86), [0.085, 0.085, 0.09], dark);
  k.limb(V(0, 0.78, -0.36), V(0, 1.07, -0.56), 0.022, 0.026, dark, 3.4);
  if (k.hi) k.limb(V(-0.04, 1.05, -0.58), V(-0.05, 1.13, -0.58), 0.022, 0.004, c, 1, 4).limb(V(0.04, 1.05, -0.58), V(0.05, 1.13, -0.58), 0.022, 0.004, c, 1, 4);
  if (k.hi && !o.bareback) k.limb(V(0, 0.925, -0.78), V(0, 0.905, -0.8), 0.062, 0.06, leather, 1.1).limb(V(0.05, 0.9, -0.79), V(0.1, 0.92, -0.2), 0.007, 0.007, leather, 1, 3).limb(V(-0.05, 0.9, -0.79), V(-0.1, 0.92, -0.2), 0.007, 0.007, leather, 1, 3);
  if (k.hi && o.bareback) k.limb(V(0, 0.76, -0.42), V(0, 0.74, -0.44), 0.125, 0.125, '#b59a62', 1.25); // Numidians rode with a neck rope, no bridle
  k.at(J.tail, 0.74, 0.46).limb(V(0, 0.74, 0.46), V(0, 0.36, 0.6), 0.045, 0.02, dark, 1);
  for (const [x, z, up, low] of [[-0.09, -0.32, J.legFL, J.footFL], [0.09, -0.32, J.legFR, J.footFR], [-0.1, 0.34, J.legBL, J.footBL], [0.1, 0.34, J.legBR, J.footBR]]) {
    const back = z > 0; k.at(up, 0.56, z).limb(V(x, 0.6, z), V(x, 0.3, z + (back ? 0.03 : 0)), back ? 0.085 : 0.068, 0.038, c, 1.2);
    k.at(low, 0.56, z, 0.3).limb(V(x, 0.31, z + (back ? 0.03 : 0)), V(x, 0.05, z), 0.036, 0.027, c, 1).limb(V(x, 0.055, z), V(x, 0, z - 0.012), 0.03, 0.042, dark, 1);
  }
}
// ---- cattle: heavier and lower than a horse, head held forward, two pale horns
function cow(k, o) {
  const c = o.coat, d = o.patch || c, hoof = '#2a211b';
  k.at(J.horse).ball(V(0, 0.55, 0.04), [0.4, 0.42, 0.96], c).ball(V(0, 0.6, -0.3), [0.34, 0.4, 0.36], d).ball(V(0, 0.58, 0.38), [0.37, 0.36, 0.34], c).ball(V(0, 0.78, -0.26), [0.16, 0.16, 0.24], d); // the last is the hump of West African cattle
  k.at(J.neck, 0.64, -0.42).limb(V(0, 0.62, -0.4), V(0, 0.7, -0.68), 0.14, 0.095, d, 1.35).limb(V(0, 0.73, -0.68), V(0, 0.55, -0.93), 0.095, 0.06, d, 1.1).ball(V(0, 0.55, -0.93), [0.12, 0.1, 0.09], '#4a3a32');
  for (const x of [-1, 1]) { k.limb(V(x * 0.05, 0.79, -0.67), V(x * 0.2, 0.86, -0.7), 0.028, 0.022, '#e6dcc0', 1, 5).limb(V(x * 0.2, 0.86, -0.7), V(x * 0.24, 1.08, -0.74), 0.022, 0.005, '#e6dcc0', 1, 5); if (k.hi) k.limb(V(x * 0.08, 0.74, -0.66), V(x * 0.2, 0.71, -0.64), 0.03, 0.012, d, 1, 4); }
  k.at(J.tail, 0.7, 0.52).limb(V(0, 0.7, 0.52), V(0, 0.3, 0.6), 0.02, 0.012, c).ball(V(0, 0.27, 0.6), [0.05, 0.12, 0.05], hoof);
  for (const [x, z, up, low] of [[-0.12, -0.34, J.legFL, J.footFL], [0.12, -0.34, J.legFR, J.footFR], [-0.13, 0.38, J.legBL, J.footBL], [0.13, 0.38, J.legBR, J.footBR]]) { k.at(up, 0.5, z).limb(V(x, 0.54, z), V(x, 0.26, z), 0.085, 0.045, c, 1.2); k.at(low, 0.5, z, 0.26).limb(V(x, 0.27, z), V(x, 0.05, z), 0.044, 0.034, c).limb(V(x, 0.055, z), V(x, 0, z - 0.012), 0.036, 0.046, hoof); }
}
// ---- a dromedary: long legs, one hump, a neck that dips and rises, the head carried high
function dromedary(k, o) {
  const c = o.coat || '#c2a06a', d = o.mane || '#a88850';
  k.at(J.horse).ball(V(0, 0.8, 0.02), [0.32, 0.36, 0.86], c).ball(V(0, 0.82, -0.26), [0.3, 0.36, 0.36], c).ball(V(0, 0.79, 0.34), [0.28, 0.32, 0.32], c).ball(V(0, 1.0, 0.14), [0.2, 0.26, 0.34], d);
  k.at(J.neck, 0.8, -0.4).limb(V(0, 0.82, -0.36), V(0, 0.76, -0.66), 0.12, 0.075, c, 1.25).limb(V(0, 0.76, -0.66), V(0, 1.24, -0.82), 0.075, 0.05, c, 1.1).limb(V(0, 1.27, -0.78), V(0, 1.2, -1.06), 0.066, 0.045, c, 1.1).ball(V(0, 1.19, -1.06), [0.08, 0.08, 0.08], d);
  if (k.hi) k.limb(V(-0.045, 1.31, -0.78), V(-0.06, 1.37, -0.76), 0.02, 0.005, d, 1, 4).limb(V(0.045, 1.31, -0.78), V(0.06, 1.37, -0.76), 0.02, 0.005, d, 1, 4).limb(V(0, 0.72, -0.62), V(0, 0.82, -0.72), 0.06, 0.05, d).limb(V(0.04, 1.2, -1.0), V(0.1, 1.05, -0.2), 0.007, 0.007, leather, 1, 3);
  k.at(J.tail, 0.84, 0.48).limb(V(0, 0.84, 0.48), V(0, 0.5, 0.56), 0.025, 0.012, d);
  for (const [x, z, up, low] of [[-0.1, -0.32, J.legFL, J.footFL], [0.1, -0.32, J.legFR, J.footFR], [-0.1, 0.36, J.legBL, J.footBL], [0.1, 0.36, J.legBR, J.footBR]]) { k.at(up, 0.72, z).limb(V(x, 0.78, z), V(x, 0.38, z), z > 0 ? 0.09 : 0.066, 0.036, c, 1.2); k.at(low, 0.72, z, 0.36).limb(V(x, 0.39, z), V(x, 0.05, z), 0.036, 0.026, c).ball(V(x, 0.03, z - 0.01), [0.1, 0.06, 0.12], d); }
}
function rider(k, o) {
  if (o.camel) { dromedary(k, o); const low = k, up = 0.24, m = p => V(p.x, p.y + up, p.z + 0.02); k = Object.create(low); for (const n of ['ball', 'dome', 'box', 'shell', 'fan']) k[n] = (p, ...r) => { low[n](m(p), ...r); return k; }; k.limb = (a, b, ...r) => { low.limb(m(a), m(b), ...r); return k; }; k.at = (t, y, ...r) => { low.at(t, (y || 0) + up, ...r); return k; }; } // the saddle sits higher
  else steed(k, o);
  k.at(J.horse); if (!o.bareback) k.box(V(0, 0.785, 0.03), [0.25, 0.03, 0.34], o.cloth || '#7b2a23').box(V(-0.142, 0.68, 0.03), [0.02, 0.22, 0.32], o.cloth || '#7b2a23', 0, 0, -0.14).box(V(0.142, 0.68, 0.03), [0.02, 0.22, 0.32], o.cloth || '#7b2a23', 0, 0, 0.14);
  // the rider: the same man from the hips up, seated, with bent legs
  const s = o.skin || '#c8946c', lift = 0.3; k.at(J.seat, lift);
  for (const x of [-1, 1]) k.limb(V(x * 0.08, 0.84, 0.03), V(x * 0.175, 0.7, -0.13), 0.066, 0.048, o.trousers || s, 1).limb(V(x * 0.175, 0.71, -0.13), V(x * 0.18, 0.47, -0.02), 0.045, 0.03, o.trousers || s, 1).box(V(x * 0.18, 0.45, -0.05), [0.055, 0.045, 0.14], leather);
  const seated = Object.create(k); // shift every upper-body part up on to the saddle
  const m = p => V(p.x, p.y + lift, p.z);
  Object.assign(seated, { limb: (a, b2, ...r) => (k.limb(m(a), m(b2), ...r), seated), ball: (p, ...r) => (k.ball(m(p), ...r), seated), dome: (p, ...r) => (k.dome(m(p), ...r), seated), box: (p, ...r) => (k.box(m(p), ...r), seated), shell: (p, ...r) => (k.shell(m(p), ...r), seated), at: (t, y, ...r) => { k.at(t >= 1 && t <= 4 ? 99 : t || J.seat, (y || 0) + lift, ...r); return seated; } });
  const upper = { ...o, ride: true };
  // man() also draws standing legs; feed it a filter that drops them
  let skip = false; const f = Object.create(seated);
  f.at = (t, ...r) => { skip = t >= 1 && t <= 4; seated.at(t, ...r); return f; };
  for (const n of ['limb', 'ball', 'dome', 'box', 'shell']) f[n] = (...a) => { if (!skip) seated[n](...a); return f; };
  man(f, upper);
}

// ---- a war elephant with its driver, no tower
function elephant(k, o) {
  const c = o.coat || '#77706a', d = '#5f5954';
  k.at(J.horse).ball(V(0, 1.02, 0.08), [0.78, 0.86, 1.35], c).ball(V(0, 1.05, -0.38), [0.66, 0.78, 0.6], c).ball(V(0, 0.98, 0.5), [0.7, 0.8, 0.6], c);
  k.at(J.neck, 1.15, -0.6).ball(V(0, 1.24, -0.82), [0.5, 0.56, 0.5], c).limb(V(0, 1.16, -1.0), V(0, 0.72, -1.16), 0.12, 0.075, c).limb(V(0, 0.73, -1.16), V(0, 0.3, -1.08), 0.075, 0.04, c);
  for (const x of [-1, 1]) { k.box(V(x * 0.37, 1.2, -0.68), [0.06, 0.5, 0.4], d, 0, x * 0.55); k.limb(V(x * 0.12, 1.06, -1.0), V(x * 0.15, 0.88, -1.24), 0.032, 0.026, bone, 1, 5).limb(V(x * 0.15, 0.88, -1.24), V(x * 0.14, 0.92, -1.4), 0.026, 0.006, bone, 1, 5); if (k.hi) k.ball(V(x * 0.21, 1.27, -0.98), [0.035, 0.035, 0.035], '#1c1714'); }
  k.at(J.tail, 1.2, 0.76).limb(V(0, 1.2, 0.76), V(0, 0.7, 0.84), 0.03, 0.014, d);
  for (const [x, z, up, low] of [[-0.24, -0.4, J.legFL, J.footFL], [0.24, -0.4, J.legFR, J.footFR], [-0.24, 0.5, J.legBL, J.footBL], [0.24, 0.5, J.legBR, J.footBR]]) { k.at(up, 0.8, z).limb(V(x, 0.95, z), V(x, 0.42, z), 0.18, 0.13, c); k.at(low, 0.8, z, 0.42).limb(V(x, 0.44, z), V(x, 0, z), 0.13, 0.14, d); }
  k.at(J.horse); if (o.cloth) k.box(V(0, 1.44, 0.08), [0.5, 0.04, 0.55], o.cloth).box(V(-0.36, 1.18, 0.08), [0.05, 0.42, 0.55], o.cloth, 0, 0, -0.35).box(V(0.36, 1.18, 0.08), [0.05, 0.42, 0.55], o.cloth, 0, 0, 0.35);
  k.limb(V(0, 1.42, -0.5), V(0, 1.68, -0.5), 0.1, 0.13, o.tunic || '#e2d5b5', 0.7).ball(V(0, 1.79, -0.5), [0.13, 0.16, 0.15], '#8a5d3f').dome(V(0, 1.8, -0.49), [0.16, 0.17, 0.17], '#1d1510');
  for (const x of [-1, 1]) k.limb(V(x * 0.13, 1.66, -0.5), V(x * 0.14, 1.46, -0.68), 0.04, 0.028, '#8a5d3f').limb(V(x * 0.1, 1.44, -0.5), V(x * 0.25, 1.2, -0.66), 0.06, 0.04, '#8a5d3f');
  if (o.plates) { // metal plates on head, trunk and flanks, and two shooters behind the driver
    const s = o.plates; k.at(J.neck, 1.15, -0.6).box(V(0, 1.38, -1.0), [0.34, 0.36, 0.05], s, 0.5).box(V(0, 1.02, -1.14), [0.2, 0.26, 0.04], s, 0.3).box(V(0, 0.8, -1.2), [0.15, 0.16, 0.04], s, 0.2); if (k.hi) k.ball(V(0, 1.4, -1.03), [0.09, 0.09, 0.04], '#c9a24a');
    k.at(J.horse); for (const x of [-1, 1]) for (const [i, z] of (k.hi ? [-0.32, -0.04, 0.24, 0.52] : [-0.18, 0.38]).entries()) for (const y of k.hi ? [1.28, 1.03, 0.8] : [1.05]) k.box(V(x * (0.4 + (1.28 - y) * 0.06), y, z), [0.03, k.hi ? 0.22 : 0.7, k.hi ? 0.26 : 0.52], (i + Math.round(y * 4)) % 2 ? s : '#8b9196', 0, 0, x * 0.1);
    k.box(V(0, 1.5, 0.2), [0.62, 0.05, 0.72], '#6b4a2f'); for (const x of [-1, 1]) k.box(V(x * 0.31, 1.58, 0.2), [0.03, 0.14, 0.72], '#8a5a34');
    for (const [z, face] of [[0.02, -1], [0.4, 1]]) { k.limb(V(0, 1.5, z), V(0, 1.82, z), 0.11, 0.13, z < 0.2 ? '#7a8a5a' : '#a8623c', 0.7).ball(V(0, 1.93, z), [0.13, 0.16, 0.15], '#8a5d3f').ball(V(0, 2.0, z), [0.2, 0.11, 0.2], '#efe8d6'); for (const x of [-1, 1]) k.limb(V(x * 0.13, 1.78, z), V(x * 0.05 + 0.05, 1.76, z + face * 0.22), 0.036, 0.028, '#8a5d3f'); k.limb(V(0.08, 1.74, z - face * 0.05), V(0.06, 1.84, z + face * 0.62), 0.02, 0.011, '#3a2f28', 1, 4); }
  }
}

// ---- who wore what. Shield and cloak colours mark the sides; they are a drawing choice.
const R = '#94302a', Rd = '#782822', Bl = '#2f6ba3', Bd = '#28598a', white = '#e9e2d2';
const oval = (color, spine, mark) => ({ w: 0.4, h: 0.66, color, spine, mark });
const round = (color, w = 0.32, boss = bronze) => ({ w, h: w, color, boss, drop: 0.16 });
const looks = {
  legionary: k => man(k, { tunic: '#9c3b2e', plate: true, greaves: true, head: 'helmet', feathers: true, weapon: 'pilum', shield: oval(R, bone, '#d9b14a') }),
  legionaryOverhead: k => man(k, { tunic: '#9c3b2e', plate: true, greaves: true, head: 'helmet', feathers: true, weapon: 'pilum', shield: oval(R, bone, '#d9b14a') , overhead: true }),
  legionaryMail: k => man(k, { tunic: '#c8b48f', mail: true, chest: mail, greaves: true, head: 'helmet', feathers: true, weapon: 'pilum', shield: oval(Rd, bone, '#d9b14a') }),
  veles: k => man(k, { tunic: '#d8ccae', head: 'wolf', weapon: 'javelin', shield: round(R, 0.34) }),
  velesPlain: k => man(k, { tunic: '#a8493a', head: 'cap', cap: '#8a6b45', weapon: 'javelin', shield: round(Rd, 0.34) }),
  eques: k => rider(k, { tunic: white, hem: '#8e2430', chest: '#ddd2b8', head: 'helmet', plume: R, cloak: R, weapon: 'spear', shield: round(R, 0.36), cloth: Rd, coat: '#6d4527' }),
  allyRider: k => rider(k, { tunic: '#b5523f', plate: true, head: 'helmet', plume: white, weapon: 'spear', shield: round('#b8432f', 0.36, white), cloth: '#c9b184', coat: '#8a5a33' }),
  gaul: k => man(k, { trousers: '#2c5f8c', check: '#d0b36a', head: 'bare', hair: '#c08a3c', long: true, moustache: true, skin: '#d9a884', weapon: 'long', shield: oval(Bl, wood, '#e6d8a8') }),
  gaulPlaid: k => man(k, { trousers: '#9a7a45', check: '#2c5f8c', head: 'bare', hair: '#94602c', long: true, moustache: true, skin: '#d9a884', cloak: Bl, weapon: 'long', shield: oval('#d8c79c', Bl, Bl) }),
  spaniard: k => man(k, { tunic: '#f1ecdf', hem: '#6d2a78', head: 'cap', cap: '#6f5a3c', hair: '#2d2018', weapon: 'short', shield: oval(Bl, '#e6d8a8') }),
  libyan: k => man(k, { tunic: '#3f6b95', mail: true, chest: mail, greaves: true, head: 'helmet', skin: '#a8754f', beard: true, hair: '#231811', weapon: 'spear', shield: oval(Bd, bone, bone) }),
  slinger: k => man(k, { tunic: '#e4d8ba', hem: Bl, head: 'bare', hair: '#2d2018', band: Bl, weapon: 'sling', cloak: null }),
  spearman: k => man(k, { tunic: '#7fa3bf', head: 'cap', skin: '#a8754f', weapon: 'javelin', shield: round(Bl, 0.34) }),
  celtRider: k => rider(k, { tunic: '#8a7445', mail: true, chest: mail, trousers: '#2c5f8c', head: 'helmet', metal: iron, plume: Bl, cloak: Bl, moustache: true, hair: '#c08a3c', skin: '#d9a884', weapon: 'spear', shield: { ...oval(Bl, bone), w: 0.34, h: 0.5 }, cloth: '#bfa46a', coat: '#4d3322' }),
  spanishRider: k => rider(k, { tunic: '#f1ecdf', hem: '#6d2a78', head: 'cap', cap: '#6f5a3c', cloak: Bd, weapon: 'spear', shield: round(Bl, 0.34), cloth: Bd, coat: '#8a5a33' }),
  ligurian: k => man(k, { tunic: '#8c7a58', hem: Bd, head: 'bare', hair: '#5a3b22', long: true, beard: true, weapon: 'spear', shield: oval(Bl, wood) }),
  carthaginian: k => man(k, { tunic: '#e8dfc9', hem: '#6d2a78', chest: '#ddd3ba', greaves: true, head: 'helmet', plume: Bl, skin: '#b07f58', beard: true, hair: '#1f1611', weapon: 'spear', shield: round(Bl, 0.46, bone) }),
  triarius: k => man(k, { tunic: '#9c3b2e', mail: true, chest: mail, greaves: true, head: 'helmet', plume: '#2a1b2f', weapon: 'spear', shield: oval(R, bone, '#d9b14a') }),
  elephant: k => elephant(k, { cloth: Bl }), elephantPlates: k => elephant(k, { cloth: '#7a2f28', plates: '#aab0b4' }),
  cattle: k => cow(k, { coat: '#75492c' }), cattleBlack: k => cow(k, { coat: '#2b2522' }), cattleWhite: k => cow(k, { coat: '#ddd3c0', patch: '#6b4a33' }),
  numidian: k => rider(k, { tunic: '#a9c0cf', head: 'bare', hair: '#19110c', beard: true, skin: '#7d5236', weapon: 'javelin', shield: round('#3a78ad', 0.34, '#d8c08c'), bareback: true, pony: true, coat: '#a57f55', mane: '#3b2818' })
};
// how the weapon arm fights: 1 thrust, 2 slash, 3 throw, 4 sling
const style = { legionary: 1, legionaryMail: 1, veles: 3, velesPlain: 3, eques: 1, allyRider: 1, gaul: 2, gaulPlaid: 2, spaniard: 1, libyan: 1, slinger: 4, spearman: 3, celtRider: 1, spanishRider: 1, numidian: 3, ligurian: 1, carthaginian: 1, triarius: 1, elephant: 1, elephantPlates: 1 };

// ---- the joints. move = (stride phase, how hard he walks 0..1.6, how hard he fights 0..1, a random number).
// For the fallen: move.y is how hard he was fighting when he was hit, and move.z = -(1 + way of falling + 0.98 * how far the fall has got).
// ways of falling. On foot: 0 to his knees and forward, 1 on his back, 2 on his side, 3 to his knees and over to the side, 4 turned round and down, 5 thrown by a blast, 6 on one knee for a while and then down, 7 headlong while running, 8 on his knees and no farther: given up, taken or worn out, with no enemy striking him.
// Riders and beasts: 0 and 1 over to one side, the rider thrown off to the other; 2 the forelegs give way first; 3 only the rider falls and the horse stays
const DRAW = 0.4, LOOSE = 0.76; // an archer looses 0.4 arrows in a second, at this point of his round
const glsl = `
attribute vec4 part; attribute vec4 move; uniform float uT, uHorse, uStyle, uShot;
void turnX(inout vec3 p, inout vec3 n, float a, vec2 o){ float c = cos(a), s = sin(a); p.yz -= o; p.yz = vec2(c*p.y - s*p.z, s*p.y + c*p.z) + o; n.yz = vec2(c*n.y - s*n.z, s*n.y + c*n.z); }
void turnY(inout vec3 p, inout vec3 n, float a){ float c = cos(a), s = sin(a); p.xz = vec2(c*p.x + s*p.z, -s*p.x + c*p.z); n.xz = vec2(c*n.x + s*n.z, -s*n.x + c*n.z); }
void turnZ(inout vec3 p, inout vec3 n, float a, vec2 o){ float c = cos(a), s = sin(a); p.xy -= o; p.xy = vec2(c*p.x - s*p.y, s*p.x + c*p.y) + o; n.xy = vec2(c*n.x - s*n.y, s*n.x + c*n.y); }
// bows: the left arm holds the bow out, the right hand fetches an arrow, draws the string to the cheek and lets go
void bows(inout vec3 p, inout vec3 n, float t, float ph, float g, float f){
  float w = fract(uT * ${DRAW} + move.w * 3.), aim = f * (.55 + .45 * smoothstep(.12, .4, w) * (1. - smoothstep(.86, 1., w))), pull = smoothstep(.4, .62, w) * (1. - smoothstep(${LOOSE}, ${LOOSE + 0.015}, w)), yaw = -1.05 * f, high = .1 + .22 * move.w, y = part.y;
  if (t == 0. || t == 50.) { float neck = smoothstep(.77, .81, p.y - y); turnY(p, n, yaw * (1. - neck)); return; }
  float cy = cos(yaw), sy = sin(yaw); vec3 L = vec3(-.165 * cy, y, .165 * sy), R = vec3(.165 * cy, y, -.165 * sy), fd = vec3(0., sin(high), -cos(high));
  float turn = mix(.5 + sin(ph) * .25 * min(g, 1.), 1.5708 + high, aim), a = turn - 1.5708; vec3 grip = L + .33 * vec3(0., sin(a), -cos(a));
  if (t == 6. || t == 41. || t == 45.) {
    float q = clamp(abs(p.z) / max(part.w * (1. + sign(p.z) * part.z), .01), 0., 1.);
    if (t == 41.) p.y += .36 * pull * (1. - q); if (t == 45. || t == 41.) p.y += .07 * pull * q * q;
    turnX(p, n, turn, vec2(y, 0.)); p.x += L.x + .165; p.z += L.z; return;
  }
  // where the right hand is: by his side, at the quiver, at the string, drawn back, flung open
  vec3 rest = vec3(.2, y - .3, -.05 - sin(ph) * .1 * min(g, 1.)), quiver = vec3(.16, y + .1, .13), nock = grip - fd * (.13 + .4 * pull), open = grip - fd * .62 + vec3(.12, .0, .06), H = mix(quiver, nock, smoothstep(.16, .36, w));
  H = mix(H, open, smoothstep(${LOOSE}, ${LOOSE + 0.05}, w)); H = mix(H, quiver, max(1. - smoothstep(.0, .001, w), smoothstep(.86, 1., w))); H = mix(rest, H, f);
  if (t == 42.) { float seen = step(.12, w) * step(w, ${LOOSE}) * step(.5, f); p = H + (p - vec3(.165, y - .33, 0.)) * seen; turnX(p, n, high * smoothstep(.2, .36, w), H.yz); return; }
  vec3 d = H - R; float l = clamp(length(d), .06, .335); d = normalize(d); vec3 pole = mix(vec3(.4, -.3, .7), vec3(.55, .25, .75), pull * f); pole = normalize(pole - d * dot(pole, d));
  vec3 E = R + d * l * .5 + pole * sqrt(max(.0286 - l * l * .25, 0.)), A = t == 43. ? R : E, along = normalize((t == 43. ? E : R + d * l) - A), bx = normalize(cross(along, vec3(.13, .21, 1.))), bz = cross(along, bx);
  vec3 o = vec3(p.x - .165, y - (t == 43. ? 0. : .165) - p.y, p.z); p = A + along * o.y + bx * o.x + bz * o.z; n = -along * n.y + bx * n.x + bz * n.z;
}
void live(inout vec3 p, inout vec3 n, float ph, float g, float f){
  float t = part.x, sd = move.w * 6.2832, H = step(.5, uHorse);
  if (uHorse > 1.5) {                              // guns, vehicles, ships and aircraft: wheels, recoil, oars and swell
    float shot = fract(uT * (t == 31. ? uShot : .23) + move.w * 7.), kick = f * smoothstep(.0, .015, shot) * (1. - smoothstep(.03, .3, shot));
    if (t == 30.) turnX(p, n, -ph, part.yz);
    if (t == 31.) p.z += part.w * kick;
    if (t == 34.) turnX(p, n, -part.w * f * (smoothstep(.0, .06, shot) * (1. - smoothstep(.35, .9, shot))), part.yz); // throwing arm: quick up, slow back
    if (t == 32.) { p.y += sin(ph * 1.5) * .12 * min(g, 1.) * abs(p.x); p.z += cos(ph * 1.5) * .18 * min(g, 1.) * abs(p.x); }
    if (t == 33.) turnZ(p, n, uT * 40., vec2(0., part.y));
    if (uHorse > 2.5) { turnZ(p, n, .035 * sin(uT * .9 + sd), vec2(0.)); turnX(p, n, .02 * sin(uT * .7 + sd * 2.), vec2(0.)); }
    return;
  }
  if (t >= 1. && t <= 4.) {                       // a man's legs: swing from the hip, bend the knee as the foot comes forward
    float q = (t == 1. || t == 3.) ? ph : ph + 3.14159;
    if (t >= 3.) turnX(p, n, -(1.15 * min(g, 1.3) * max(0., cos(q)) + .12 * f), vec2(part.w, 0.));
    turnX(p, n, sin(q) * .6 * g + ((t == 1. || t == 3.) ? .32 : -.3) * f * (1. - min(g, 1.)), part.yz);
    p.y += .03 * g * abs(cos(ph)) - .02 * f;
    return;
  }
  if (t >= 11. && t <= 24. && t != 15. && t != 16.) { // a horse's legs
    float leg = t > 20. ? t - 21. : t - 11., q = ph + (leg < .5 ? 0. : leg < 1.5 ? .7 : leg < 2.5 ? 3.3 : 4.);
    if (t > 20.) turnX(p, n, (leg < 1.5 ? -1. : -.75) * 1.2 * min(g, 1.2) * max(0., cos(q)), vec2(part.w, part.z));
    float still = 1. - min(g, 1.), step = pow(max(0., sin(uT * (.7 + 3.6 * f) + sd * 3. + leg * 2.4)), 6. - 4. * f) * still * (.35 + .4 * f); // on the spot he paws the ground, in a fight he dances
    if (t > 20.) turnX(p, n, -1.5 * step, vec2(part.w, part.z));
    turnX(p, n, sin(q) * .62 * g + (leg < 1.5 ? .8 : .35) * step, part.yz);
  }
  if (t == 15.) turnX(p, n, .1 * g * sin(ph + 1.) + .07 * sin(uT * 1.3 + sd) - .16 * max(0., g - .6) + (1. - min(g, 1.)) * (.13 * sin(uT * .8 + sd * 5.) + f * .24 * sin(uT * 3.3 + sd * 3.)), part.yz);
  if (t == 16.) turnX(p, n, -.75 * g + (.12 + .2 * (1. - min(g, 1.))) * sin(uT * 2. + sd), part.yz);
  bool bow = uStyle == 6. && (t < 7. || t > 40.);
  if (bow) bows(p, n, t, ph, g, f);
  else if (t == 5. || t == 46.) {
    float w = fract(uT * (uStyle == 3. ? .42 : .8) + move.w * 3.), hit = smoothstep(.45, .6, w) * (1. - smoothstep(.6, .95, w)), a = -sin(ph) * .32 * min(g, 1.) * (1. - f) * (1. - H);
    if (uStyle == 1.) { a += f * (-.95 - .25 * hit); turnX(p, n, a, part.yz); p.z -= f * (.26 * hit - .08); }
    else if (uStyle == 2.) turnX(p, n, a + f * mix(1.9, .15, hit), part.yz);
    else if (uStyle == 3.) { a += f * mix(2.75, 1.1, hit); vec2 hand = vec2(part.y - .17, -.17); if (t == 46.) { if (w > .54 && w < .95 && f > .5) p.yz = hand; turnX(p, n, .2 * f - a, hand); } turnX(p, n, a, part.yz); } // the javelin stays pointed at the enemy, and leaves the hand
    else if (uStyle == 5.) { turnX(p, n, a - f * (1.28 + .1 * hit), part.yz); p.z += f * .05 * hit; }
    else { turnX(p, n, a + f * 2.8, part.yz); turnZ(p, n, f * .45 * sin(uT * 13. + sd), vec2(.17, part.y)); }
  }
  else if (t == 6.) turnX(p, n, sin(ph) * .16 * min(g, 1.) * (1. - H) + f * (.22 + .1 * sin(uT * 4. + sd)), part.yz);
  if (H > .5) { if (t < 11. || t == 15. || t == 16. || t > 40.) { turnX(p, n, .075 * g * sin(ph + 2.2) + .07 * f * (1. - min(g, 1.)) * sin(uT * 2.6 + sd * 3.), vec2(.6, 0.)); } p.y += .05 * g * (sin(ph * 1. + .6) * .5 + .5); }
  else { turnX(p, n, -(.13 * g + (bow ? 0. : .14) * f), vec2(.48, 0.)); p.y += .03 * g * abs(cos(ph)) - .02 * f; p.x += .012 * sin(ph) * g; }
}
float drop(float k, float a, float b){ float x = clamp((k - a) / (b - a), 0., 1.); return x * x * (2.2 - 1.2 * x); }  // slow at first, then with his whole weight
void fallen(inout vec3 p, inout vec3 n, float way, float k){
  float t = part.x, r = move.w, r2 = fract(r * 7.31), r3 = fract(r * 13.7), side = r2 < .5 ? -1. : 1.;
  if (uHorse > .5) {
    if (t == 5. || t == 6. || t > 40. && t < 51.) { // the rider: out of the saddle, over in an arc, and down beside the horse
      float q = clamp((k - .08) / .6, 0., 1.), s = way == 1. ? -1. : way == 0. ? 1. : side, high = part.y > 1. ? .24 : 0.; if (way == 0. || way == 1.) s = -s;
      if (t == 5. || t == 46.) turnZ(p, n, (.4 + r) * q, vec2(.16, part.y)); if (t == 6.) turnZ(p, n, -(.4 + r2) * q, vec2(-.16, part.y));
      p.y -= .78; if (way == 2.) turnX(p, n, -1.5 * drop(q, 0., 1.), vec2(0.)); else { turnX(p, n, (r3 - .5) * 1.2 * q, vec2(0.)); turnZ(p, n, -s * 1.52 * drop(q, 0., 1.), vec2(0.)); }
      float a = q * q; p += vec3(way == 2. ? side * .25 * q : s * (.42 + .25 * r3) * q, mix(.78, .14, a) + .16 * sin(q * 3.14), way == 2. ? -.75 * q : (r3 - .3) * .5 * q); return;
    }
    if (way == 3.) { if (t == 15.) turnX(p, n, -(.75 + .15 * sin(uT * .9 + r * 6.)) * smoothstep(.5, 1., k), part.yz); return; } // the horse is left standing, its head down
    float s = way == 1. ? -1. : 1., front = smoothstep(0., .4, k), b = way == 2. ? drop(k, .35, 1.) : drop(k, .12, .9), wide = (uHorse - 1.) * 1.1; if (way == 2.) s = side;
    if (t == 11. || t == 12. || t == 21. || t == 22.) { if (t > 20.) turnX(p, n, -(way == 2. ? 1.9 * front * (1. - .6 * b) : .7 * b * r), vec2(part.w, part.z)); turnX(p, n, (way == 2. ? .5 * front : .25 * b) * (t == 11. || t == 21. ? 1. : -.4), part.yz); }
    if (t == 13. || t == 14. || t == 23. || t == 24.) turnX(p, n, .35 * b * (t == 13. || t == 23. ? 1. : -.6) + .1 * r, part.yz);
    if (t == 15.) turnX(p, n, (.35 * front - .75 * b) * (way == 2. ? -1. : 1.) * .6, part.yz);
    if (way == 2.) turnX(p, n, -.34 * front * (1. - b), vec2(0., .4));
    turnZ(p, n, -s * 1.5 * b, vec2(0.)); p.x -= s * .3 * b; p.y += (wide + .02) * sin(1.5 * b); return;
  }
  float knees = smoothstep(0., .38, k), b, P = 0., R = 0., Y = 0., air = 0., slide = 0., bend = .15 + .5 * r3, K = knees; bool flank = false;
  if (way < .5) { b = drop(k, .42, .95); P = -1.52; K = knees; }
  else if (way < 1.5) { b = drop(k, .04, .8); P = 1.5; K = .22 * knees; slide = .22 * b; bend = .3 + .9 * r3; }
  else if (way < 2.5) { b = drop(k, .1, .85); R = 1.5; K = .5 * knees; flank = true; bend = .5 + .9 * r3; }
  else if (way < 3.5) { b = drop(k, .5, 1.); R = 1.5; flank = true; bend = .7 + .8 * r3; }
  else if (way < 4.5) { b = drop(k, .22, .9); P = -1.52; Y = 2.6 * smoothstep(0., .6, k); K = .3 * knees; }
  else if (way < 5.5) { b = clamp(k / .7, 0., 1.); P = r < .6 ? 1.5 : -1.52; air = .75 * 4. * b * (1. - b); slide = (.7 + .6 * r3) * b; K = .1; bend = .3 + .8 * r3; Y = (r3 - .5) * 1.6 * b; }
  else if (way < 6.5) { b = drop(k, .68, 1.); R = 1.5; flank = true; K = smoothstep(0., .25, k); bend = .9 + .5 * r3; }
  else if (way > 7.5) { b = 0.; K = smoothstep(0., .6, k); }
  else { b = drop(k, .05, .62); P = -1.52; slide = -.75 * smoothstep(0., .8, k); K = .25 * knees; }
  if (t >= 1. && t <= 4.) {                       // knees give way, then the legs lie half bent
    bool left = t == 1. || t == 3.; float m = left ? 1. : .35 + .6 * r2, lay = (P < 0. ? .25 : 1.) * bend * m, up = way > 5.5 && way < 6.5 && left ? 1.2 * K * (1. - b) : 0.;
    if (t >= 3.) turnX(p, n, -mix(1.5 * K, lay * 1.25, b), vec2(part.w, 0.)); turnX(p, n, mix(up, lay * .7, b), part.yz);
  }
  if (t == 5. || t == 46. || t > 41. && t < 45.) { if (t == 42.) p = vec3(.16, .7, 0.); if (flank) turnX(p, n, (.5 + 1.1 * r) * b, vec2(.74, 0.)); else turnZ(p, n, (.35 + 1.5 * r) * b + .25 * knees, vec2(.16, .74)); }
  if (t == 6. || t == 41. || t == 45.) { if (flank) turnX(p, n, (.3 + 1.2 * r2) * b, vec2(.74, 0.)); else turnZ(p, n, -(.3 + 1.4 * r2) * b - .2 * knees, vec2(-.16, .74)); }
  if (K > .3 && (t < 1. || t > 4.)) turnX(p, n, (way < .5 || way > 7.5 ? -.35 : .12) * K * (1. - b), vec2(.5, 0.)); // he sinks in on himself
  p.y -= .235 * K * (1. - b); if (R != 0.) { turnZ(p, n, side * R * b, vec2(0.)); p.y += .15 * b; p.x += side * .3 * b; } else { turnX(p, n, P * b, vec2(0.)); p.y += .095 * b; }
  p.y += air; turnY(p, n, Y); p.z += slide;
}
void act(inout vec3 p, inout vec3 n){
  if (move.z > -.5) { live(p, n, move.x, move.y, max(move.z, 0.)); return; }
  float q = -move.z - 1., way = floor(q), k = clamp((q - way) / .98, 0., 1.); live(p, n, 0., 0., move.y * (1. - smoothstep(0., .3, k))); if (uHorse < 1.5) fallen(p, n, way, k);
}`;
const made = new Set(); // names taken by machines and ships
const clock = { value: 0 }, pace = { value: 0.23 },  rig = { elephant: 1, elephantPlates: 1, cattle: 1, cattleBlack: 1, cattleWhite: 1 }, smoke = { elephantPlates: 1 }, throws = { veles: 'javelin', velesPlain: 'javelin', spearman: 'javelin', numidian: 'javelin', slinger: 'sling', catapult: 'stone', trebuchet: 'stone', 'traction-trebuchet': 'stone' }; // rig: 0 on foot, 1 horse or elephant, 2 machine, 3 ship
const first = new Set(['legionary', 'legionaryMail']), wide = { elephant: 0.4, elephantPlates: 0.4, cattle: 0.2, cattleBlack: 0.2, cattleWhite: 0.2 }; // half the width of a beast or chariot, for how it lies
for (const name of ['eques', 'allyRider', 'celtRider', 'spanishRider', 'numidian']) rig[name] = 1;
function animate(material, horse, st) {
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uT: clock, uShot: pace, uHorse: { value: horse }, uStyle: { value: st } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + glsl)
      .replace('#include <beginnormal_vertex>', 'vec3 aP = position, aN = normal; act(aP, aN); vec3 objectNormal = aN;')
      .replace('#include <begin_vertex>', s.vertexShader.includes('#include <beginnormal_vertex>') && !s.vertexShader.includes('vHighPrecisionZW') ? 'vec3 transformed = aP;' : 'vec3 dP = position, dN = vec3(0.); act(dP, dN); vec3 transformed = dP;');
  };
  material.customProgramCacheKey = () => 'soldier'; return material;
}
// Turns the plain words an outfit may use (armour, helmet, shield names) into the parts above.
// a flag in the colour of the side on a staff at the stern, so that two fleets of the same build can be told apart. Rowing boats have none
function ensign(k, c) {
  const [, , , , , z1] = k.reach(); if (z1 < 1.9) return; const z = Math.min(z1, 3.4) - 0.35, y = 1.75;
  k.at(99).limb(V(0, 0.3, z), V(0, y, z + 0.12), 0.035, 0.025, wood, 1, 4).box(V(0, y - 0.24, z + 0.62), [0.03, 0.46, 0.95], c, 0.05).box(V(0, y - 0.24, z + 0.14), [0.034, 0.46, 0.07], '#f2ecdc', 0.05);
}
function plain(o) {
  o = { ...o };
  if (o.armour === 'mail') Object.assign(o, { mail: o.mail || 'long', chest: o.chest || mail }); if (o.armour === 'plate') Object.assign(o, { steel: o.metal || steel, legs: o.legs ?? true, sleeve: o.metal || steel });
  if (o.armour === 'cuirass') o.steel ||= o.metal || steel, o.skirt ||= o.tunic; if (o.armour === 'scale') o.steel ||= '#a08a5a'; if (o.armour === 'linen') o.steel ||= '#e6dfcc';
  o.head ||= ({ none: 'bare', cone: 'conical' })[o.helmet] || o.helmet || 'bare'; o.weapon = ({ sword: 'long', sabre: 'curved', lance: 'spear' })[o.weapon] || o.weapon; o.hair ||= '#3a281b';
  if (typeof o.shield === 'string') { const c = { color: o.shieldColor || o.tunic, rim: o.shieldRim }; o.shield = { round: { w: 0.36, h: 0.36, drop: 0.16 }, big: { w: 0.46, h: 0.46, drop: 0.18 }, oval: { w: 0.38, h: 0.6 }, tall: { w: 0.36, h: 0.72 }, kite: { w: 0.3, h: 0.74, kite: true }, heater: { w: 0.3, h: 0.42, kite: true } }[o.shield]; if (o.shield) Object.assign(o.shield, c); }
  return o;
}
let alone = null; const bared = new Map();
window.Figures = {
  clock, get looks() { return Object.keys(looks); },
  smoke, pace, // pace: shots a second of a gun
  // what a look sends at the enemy: arrow, javelin, sling, stone, shot (musket), bullet (rifle), shell (guns, tanks, warships), bomb (aircraft) or nothing
  loose: [DRAW, LOOSE], bow: look => style[look] === 6, mounted: look => rig[look] === 1 && !wide[look],
  throwsFirst: look => first.has(look), // carries a pilum: one throw just before contact
  shoots: look => throws[look] || (smoke[look] > 2 ? 'shell' : smoke[look] >= 1 ? 'shot' : smoke[look] > 0 ? 'bullet' : null), kit: { J, V, man, steed, cow, dromedary, elephant, wood, iron, steel },
  // a gun, vehicle or ship from models.js. Everything it draws goes through the builder k.
  model(name, kind, draw, puff = 0) { made.add(name); looks[name] = draw; rig[name] = kind; if (kind === 1) wide[name] = 0.4; style[name] = 1; smoke[name] = puff; },
  // the same gun without its men, and one of these men by himself, for crews that run (crews.js). null where a machine has no crew that could leave it
  leave(coat, spots, f) { if (!alone) return false; alone.coat ||= coat; alone.spots.push(...spots.map(([x, z]) => [x * f, z * f])); return true; },
  crewless(name) {
    if (bared.has(name)) return bared.get(name); this.dressed(name); let out = null; const draw = looks[name];
    if (rig[name] === 2 && !/tower|platform|camel|zamburak/.test(name)) { const seen = { coat: null, spots: [] }, none = { hi: true }, self = new Proxy(none, { get: (o, q) => q === 'hi' ? true : () => self }); alone = seen; try { draw(self); } catch { seen.coat = null; } alone = null;
      if (seen.coat) { const gun = name + '~', men = name + '~men'; this.model(gun, 2, k => { alone = { spots: [] }; try { draw(k); } finally { alone = null; } }); this.model(men, 0, k => man(k, { scabbard: false, hair: '#3a281b', head: 'bare', ...seen.coat })); out = { gun, men, spots: seen.spots.slice(0, 5) }; } }
    bared.set(name, out); return out; },
  bombs(name) { throws[name] = 'bomb'; }, guns(name) { throws[name] = 'bullet'; }, arrows(name) { throws[name] = 'arrow'; }, // an aircraft that drops bombs
  // outfits from outfits.json or a battle file: { name: { like: 'other', mount: true, fight: 'thrust', ...what he wears } }
  add(outfits) {
    const full = (name, seen = 0) => { const o = outfits[name]; return !o || seen > 5 ? {} : { ...(o.like ? full(o.like, seen + 1) : {}), ...o }; };
    for (const name of Object.keys(outfits)) {
      const { like, mount, fight, ...o } = plain(full(name)); if (o.model) { if (looks[o.model]) { looks[name] = looks[o.model]; rig[name] = rig[o.model]; wide[name] = wide[o.model]; style[name] = 1; smoke[name] = smoke[o.model]; throws[name] = throws[o.model]; } continue; }
      if (made.has(name)) console.warn(`outfits.json hides the model "${name}": give one of them another name`);
      looks[name] = k => (mount ? rider : man)(k, o); rig[name] = mount ? 1 : 0;
      const fires = /musket|handgun|rifle|smg|ak47|panzerfaust/.test(o.weapon); smoke[name] = fires ? (/musket|handgun/.test(o.weapon) ? 1 : 0.4) : 0;
      if (o.weapon === 'pilum') first.add(name); throws[name] = /bow|yumi/.test(o.weapon) ? 'arrow' : /javelin|sling/.test(o.weapon) ? o.weapon : undefined;
      style[name] = { thrust: 1, slash: 2, throw: 3, sling: 4, shoot: 5 }[fight] || (fires || o.weapon === 'crossbow' ? 5 : bows[o.weapon] ? 6 : /long|curved|axe|halberd/.test(o.weapon) ? 2 : o.weapon === 'javelin' ? 3 : o.weapon === 'sling' ? 4 : 1);
    }
  },
  // two InstancedMeshes per look: detailed for soldiers near the camera, plain for the rest
  make(look, count, { faceless = false, accent = '' } = {}) { // accent: the colour of the side, for the flag at the stern of a ship
    const horse = rig[look] || 0, shape = horse === 1 ? 1 + (wide[look] || 0.16) : horse;
    return [true, false].map(hi => {
      const k = builder(hi); k.faceless = faceless; k.accent = accent; (looks[look] || looks.spearman)(k); if (accent && horse === 3) ensign(k, accent); // an outfit nobody has described yet gets a plain spearman
      const g = k.done(), move = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4); move.setUsage(THREE.DynamicDrawUsage); g.setAttribute('move', move);
      const m = new THREE.InstancedMesh(g, animate(new THREE.MeshLambertMaterial({ vertexColors: true }), shape, style[look] || 1), count);
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.customDepthMaterial = animate(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), shape, style[look] || 1); m.frustumCulled = false; m.castShadow = true; m.count = 0; return m;
    });
  }
};
}
