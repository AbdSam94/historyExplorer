// Gun crews and bridges. When the enemy reaches a gun its crew does not stand and watch: some fall, the others run to their own side or give up, and the gun stays behind, silent.
// When a bridge breaks, the men who are on it go down with it.
// Battle file, only where the source says something else: "taken": "15:20" and "crew": "run" | "fall" | "surrender" | "stay" on a gun unit (README, "Guns that are taken, bridges that break").
{
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;
const PEOPLE = /^(foot|light|horse|elephant|chariot|tank)$/, NEAR = 25, PANIC = 170, // once some of the battery is lost the next guns do not wait so long
  RUN = 62, FAR = 1100; // metres; metres in a second of the replay

// ---- before the losses are drawn: when is each gun taken? Sets u.lost (battle minutes) and u.foes
window.makeTaken = ({ B, T, units, mins, stateAt, march, clockAt, total, walls }) => {
  const s = [], boxes = new Map(), at = [0, 0];
  for (const u of units) {
    if (u.d.kind !== 'gun' || u.d.crew === 'stay') continue; const bare = u.d.look.map(l => Figures.crewless(l[0])); if (!bare.some(Boolean)) continue;
    u.bare = bare; u.lost = new Float64Array(u.n).fill(1e9); u.back = new Float64Array(u.n).fill(1e9); u.foes = new Array(u.n).fill(null); if (u.d.taken) { const t = mins(u.d.taken); for (let i = 0; i < u.n; i++) u.lost[i] = t + u.seat[i * 6 + 4] * 2; }
  }
  const guns = units.filter(u => u.lost), foes = units.filter(e => !e.up && PEOPLE.test(e.d.kind || 'foot') && !e.d.duel && !e.d.marker), pose = {}; if (!guns.length) return;
  // the enemy has gone again and own foot stands by the guns: the men who ran come back (Waterloo)
  // own foot or horse still stands by this gun: its men stay
  const helped = (u, t) => foes.some(e => { if (e.d.side !== u.d.side || t < e.from || t >= e.until) return false; stateAt(e.track, t, s); if (s[8] < 0.15) return false; const h = s[3] * RAD, sn = Math.sin(h), cs = Math.cos(h), dr = at[0] - s[1] + sn * s[5] / 2, df = at[1] - s[2] + cs * s[5] / 2; return Math.hypot(Math.max(0, Math.abs(dr * cs - df * sn) - s[4] / 2), Math.max(0, Math.abs(dr * sn + df * cs) - s[5] / 2)) < 130; });
  const hold = {}; function won(u, t) {
    for (let i = 0; i < u.n; i++) { if (u.lost[i] >= 1e9 || u.back[i] < 1e9 || t < u.lost[i] + 1 || u.died[i] <= t) continue; march.pose(u, u.lost[i], hold); march.seat(hold, u.seat[i * 6], u.seat[i * 6 + 1], null, null, at); let friend = false, foe = false;
      for (const e of foes) { if (t < e.from || t >= e.until || e === u) continue; stateAt(e.track, t, s); if (s[8] < 0.1) continue; const h = s[3] * RAD, sn = Math.sin(h), cs = Math.cos(h), dr = at[0] - s[1] + sn * s[5] / 2, df = at[1] - s[2] + cs * s[5] / 2, g = Math.hypot(Math.max(0, Math.abs(dr * cs - df * sn) - s[4] / 2), Math.max(0, Math.abs(dr * sn + df * cs) - s[5] / 2)); if (e.d.side !== u.d.side) { if (g < 130) { foe = true; break; } } else if (g < 260) friend = true; }
      if (friend && !foe) u.back[i] = t; } }
  for (let sec = 0; sec <= total; sec += 0.4) {
    const t = clockAt(sec); boxes.clear();
    for (const u of guns) { if (t < u.from || t >= u.until) continue; let posed = false; const near = u.lost.reduce((a, v, i) => a + (v < t - 0.5 && u.back[i] > t), 0) >= Math.max(2, u.n * 0.12) ? PANIC : NEAR; if (!u.d.taken && !u.d.crew) won(u, t);
      for (const e of foes) { if (e.d.side === u.d.side || t < e.from || t >= e.until) continue; let b = boxes.get(e); if (!b) { stateAt(e.track, t, s); const h = s[3] * RAD, sn = Math.sin(h), cs = Math.cos(h); boxes.set(e, b = { sn, cs, w: s[4] / 2, d: s[5] / 2, r: s[1] - sn * s[5] / 2, f: s[2] - cs * s[5] / 2, left: s[8] }); } if (b.left < 0.05) continue;
        if (!posed) { march.pose(u, t, pose); posed = true; } const g = pose.s; if (Math.hypot(b.r - g[1], b.f - g[2]) > b.w + b.d + near * 2 + g[4] / 2 + g[5]) continue;
        for (let i = 0; i < u.n; i++) { if (u.lost[i] < 1e9 || u.died[i] <= t) continue; march.seat(pose, u.seat[i * 6], u.seat[i * 6 + 1], null, null, at); const dr = at[0] - b.r, df = at[1] - b.f, x = dr * b.cs - df * b.sn, y = dr * b.sn + df * b.cs; if (Math.hypot(Math.max(0, Math.abs(x) - b.w), Math.max(0, Math.abs(y) - b.d)) > near * (near > NEAR ? 0.4 + 0.6 * u.seat[i * 6 + 5] : 1)) continue;
          const [x0, z0] = T.world(b.r + clamp(x, -b.w, b.w) * 0.6 * b.cs, b.f - clamp(x, -b.w, b.w) * 0.6 * b.sn), [x1, z1] = T.world(at[0], at[1]); if (near > NEAR && Math.hypot(Math.max(0, Math.abs(x) - b.w), Math.max(0, Math.abs(y) - b.d)) > NEAR && helped(u, t)) continue; if (walls?.any && walls.cross(x0, z0, x1, z1, t)) continue; u.lost[i] = t; u.foes[i] = e; } } }
  }
};

// ---- the men who served the guns, once they have left them. They are drawn like a unit of their own, but count nowhere
window.makeGangs = ({ B, T, scene, units, stateAt, march, clockAt, total, groundY, walls, inSea, decks }) => {
  const gangs = [], S = [], G = [], secAt = t => { let a = 0, z = total; for (let i = 0; i < 26; i++) { const q = (a + z) / 2; clockAt(q) < t ? a = q : z = q; } return z; };
  const rnd = n => { const x = Math.sin(n * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
  for (const u of units) {
    if (!u.lost) continue; const men = [], pose = {}, P = [0, 0]; u.lostAt = new Float64Array(u.n).fill(1e9);
    for (let i = 0; i < u.n; i++) {
      const hit = u.died[i] < u.lost[i], t = Math.min(u.died[i], u.lost[i]), bare = u.bare[u.look[i]]; if (t >= 1e9 || !bare) continue;
      const s0 = secAt(t); u.lostAt[i] = s0; march.pose(u, t, pose); const [gx, gz] = T.world(...march.seat(pose, u.seat[i * 6], u.seat[i * 6 + 1], null, null, P)), face = B.frame.bearing + pose.s[3] + u.seat[i * 6 + 2] * 4, a = -face * RAD, sn = Math.sin(a), cs = Math.cos(a), h = u.size[i], foe = u.foes[i] || u.killer?.[i];
      let ex = -Math.sin(face * RAD), ez = Math.cos(face * RAD); if (foe) { stateAt(foe.track, t, S); const [fx, fz] = T.world(S[1], S[2]), d = Math.hypot(gx - fx, gz - fz); if (d > 40) { ex = (gx - fx) / d; ez = (gz - fz) / d; } } // the way that leads away from the enemy
      // friends to run to: near, standing, and not on the enemy's side
      let to = null, best = FAR; for (const e of units) { if (e === u || e.up || e.d.side !== u.d.side || !/^(foot|light|horse)$/.test(e.d.kind || 'foot') || e.d.duel || e.d.marker || t < e.from || t + 5 >= e.until) continue; stateAt(e.track, t, G); if (G[8] < 0.15) continue; const [x, z] = T.world(G[1], G[2]), d = Math.hypot(x - gx, z - gz), c = ((x - gx) * ex + (z - gz) * ez) / (d || 1); if (d > best || d > 60 && c < -0.1 || walls?.any && walls.cross(gx, gz, x, z, t)) continue; best = d; to = e; }
      bare.spots.forEach(([px, pz], j) => {
        const q = rnd(i * 7.3 + j * 3.1 + u.n), q2 = rnd(i * 2.9 + j * 11.3 + 5), x = gx + (cs * px + sn * pz) * h, z = gz + (-sn * px + cs * pz) * h, what = u.d.crew || (q < (hit ? 0.6 : 0.4) ? 'fall' : 'run'), m = { i, x, z, y0: face, l: u.look[i], hit, q, q2, h: B.figure.height * (0.94 + 0.13 * q2) };
        m.go = s0 - (what === 'fall' || hit ? 0 : 1.2 * (0.4 + q)) + (hit ? 0.15 * q2 : 0); m.fall = what === 'fall' ? s0 + (hit ? 0.1 : 0.2 + 1.6 * q2) : 1e9; if (what === 'surrender') m.kneel = s0 + q2;
        if (what === 'run') { const w = (q2 - 0.5) * 1.1, dx = ex * Math.cos(w) - ez * Math.sin(w), dz = ex * Math.sin(w) + ez * Math.cos(w); if (to) { m.to = to; m.side = (q - 0.7) * 2.6; m.deep = q2; m.far = Math.max(30, best); } else { let far = 230 + 160 * q2; const c = walls?.any && walls.cross(x, z, x + dx * far, z + dz * far, t); if (c) far = Math.max(0, far * c.k - 10); for (let k = 20; k < far; k += 20) if (inSea(x + dx * k, z + dz * k)) { far = k - 20; break; } m.tx = x + dx * far; m.tz = z + dz * far; m.far = Math.max(1, far); m.kneel = m.go + far / RUN + 0.3; } }
        men.push(m); });
      if (u.back[i] < 1e9) { const own = men.filter(m => m.i === i && m.to); if (own.length) { const b = secAt(u.back[i]); u.back[i] = clockAt(b + 5); for (const m of own) m.back = b; } else u.back[i] = 1e9; }
    }
    if (!men.length) continue; const n = men.length, looks = u.bare.map(b => b && b.men), gang = { d: { id: u.d.id + '-crew', kind: 'foot', side: u.d.side }, how: {}, gang: true, of: u, men, n, up: 0, fords: true, gone: false, look: Uint8Array.from(men, m => m.l), stay: Float32Array.from(men, m => 0.02 + 0.9 * m.q2), seat: new Float32Array(n * 6).fill(0.5), size: Float32Array.from(men, m => m.h), pos: new Float32Array(n * 3), yaw: Float32Array.from(men, m => m.y0), move: new Float32Array(n * 4), down: new Float32Array(n), hill: new Float32Array(n * 2), off: new Uint8Array(n), mid: new THREE.Vector3() };
    men.forEach((m, k) => { gang.seat[k * 6 + 4] = m.q; gang.move[k * 4] = m.q * 6.28; gang.move[k * 4 + 3] = m.q; });
    gang.meshes = looks.map((name, l) => Figures.make(name || looks.find(Boolean), Math.max(1, men.filter(m => m.l === l).length))); gang.meshes.flat().forEach(m => scene.add(m)); gangs.push(gang);
  }
  const O = [0, 0], where = (m, s) => { // where he is at second s of the replay
    const k = clamp((s - m.go) * RUN / (m.far || 1), 0, 1); if (!m.to && m.tx === undefined || k <= 0) { O[0] = m.x; O[1] = m.z; return k; }
    let x = m.tx, z = m.tz; if (m.to) { stateAt(m.to.track, clockAt(s), S); const h = S[3] * RAD, sn = Math.sin(h), cs = Math.cos(h), a = clamp(m.side, -0.9, 0.9) * S[4] / 2, b = -m.deep * S[5]; [x, z] = T.world(S[1] + a * cs + b * sn, S[2] - a * sn + b * cs); } O[0] = lerp(m.x, x, k); O[1] = lerp(m.z, z, k); if (s > m.back) { const q = clamp((s - m.back) / 5, 0, 1); O[0] = lerp(O[0], m.x, q); O[1] = lerp(O[1], m.z, q); } return k; };
  const angle = (a, b, k) => a + ((b - a + 540) % 360 - 180) * k;
  function step(s, dt) {
    const t = clockAt(s);
    for (const g of gangs) {
      let any = 0; g.mid.set(0, 0, 0);
      for (let k = 0; k < g.n; k++) {
        const m = g.men[k], o = k * 3, w = k * 4; g.off[k] = s < Math.min(m.go, g.of.lostAt[m.i]) || t < g.of.from || t >= g.of.until || m.to && t >= m.to.until || s >= m.back + 5 ? 1 : 0; if (g.off[k]) { g.down[k] = 0; continue; } any++;
        where(m, s); if (decks?.any) decks.funnel(O, t, s); let x = O[0], z = O[1]; where(m, s - 0.05); if (decks?.any) decks.funnel(O, t, s); const vx = (x - O[0]) / 0.05, vz = (z - O[1]) / 0.05, v = Math.hypot(vx, vz), want = v < 1.5 ? 0 : clamp(Math.sqrt(v / 48) * 1.08, 0.22, 1.35);
        const down = s >= m.fall ? clamp((s - m.fall) / 1.2, 0.001, 1) : s >= m.kneel ? clamp((s - m.kneel) / 1.3, 0.001, 1) : 0, way = v > 2 ? Math.atan2(vx, -vz) / RAD : m.to ? B.frame.bearing + (stateAt(m.to.track, t, S), S[3]) : g.yaw[k];
        if (down && !g.down[k]) { g.hill[k * 2] = (groundY(x + 5, z) - groundY(x - 5, z)) / 10; g.hill[k * 2 + 1] = (groundY(x, z + 5) - groundY(x, z - 5)) / 10; }
        g.yaw[k] = !dt || down ? (dt ? g.yaw[k] : v > 2 || m.to ? way : m.y0) : angle(g.yaw[k], way, 1 - Math.exp(-dt * 8)); const e = dt ? 1 - Math.exp(-dt * 7) : 1; g.move[w + 1] += (want - g.move[w + 1]) * e; const gait = g.move[w + 1]; g.move[w] = (g.move[w] + Math.min(v / (m.h * 1.15 * Math.max(gait, 0.25) * (gait > 1 ? 1.35 : 1)), 3.3) * dt * 6.283) % 62.83;
        g.down[k] = down; g.move[w + 2] = down ? -(1 + (s >= m.fall ? (m.hit ? [5, 5, 1, 2][m.q * 40 % 4 | 0] : [0, 1, 2, 3, 6][m.q * 50 % 5 | 0]) : 8) + 0.98 * down) : s > m.go && m.fall < 1e9 && !m.hit ? 1 : 0; // he hits back until he falls
        g.pos[o] = x; g.pos[o + 1] = decks?.height(x, z, t, s) ?? groundY(x, z); g.pos[o + 2] = z; g.mid.x += x; g.mid.y += g.pos[o + 1]; g.mid.z += z;
      }
      g.gone = !any; if (any) g.mid.divideScalar(any);
    }
  }
  return { gangs, step };
};

// ---- bridges: whoever crosses the river near a bridge walks on it, in a narrow column, not beside it through the water
window.makeDecks = ({ B, mins }) => {
  const decks = B.places.filter(p => p.kind === 'bridge' && p.deck).map(p => { const [x, z, len, wide, a] = p.deck; return { x, z, len, wide, ux: Math.cos(a), uz: -Math.sin(a), floor: p.floor, t0: p.from ? mins(p.from) : -1e9, t1: p.until ? mins(p.until) : 1e9, p, sec: 1e9 }; }); // sec: the second of the replay in which it breaks
  return { any: decks.length > 0, list: decks,
    funnel(p, t, s = -1e9) { for (const b of decks) { if (t < b.t0) continue; const holds = t < b.t1 ? 1 : clamp(1 - (s - b.sec - 1.2) / 6, 0, 1); if (!holds || s === -1e9 && t >= b.t1) continue; const dx = p[0] - b.x, dz = p[1] - b.z, l = dx * b.ux + dz * b.uz, c = -dx * b.uz + dz * b.ux, e = Math.abs(l) - b.len / 2, side = Math.abs(c); if (e > 60 || side > 130) continue; const w = clamp(1 - e / 60, 0, 1) * clamp((130 - side) / 50, 0, 1) * holds, room = b.wide / 2 - 3, to = c * Math.min(1, room / 80), k = c + (to - c) * w; p[0] = b.x + l * b.ux - k * b.uz; p[1] = b.z + l * b.uz + k * b.ux; } return p; },
    height(x, z, t, s = -1e9) { for (const b of decks) { if (t < b.t0) continue; const dx = x - b.x, dz = z - b.z, l = Math.abs(dx * b.ux + dz * b.uz); if (l < b.len / 2 && Math.abs(-dx * b.uz + dz * b.ux) < b.wide / 2) { if (t < b.t1 || l > b.len * 0.35) return b.floor; const k = s - b.sec; return k >= 0 && k < 0.45 ? b.floor - 60 * k * k : null; } } return null; } };
};
// ---- a bridge that breaks: who is on it at that moment. Their places among the fallen are exchanged with men of the same unit who would have fallen later, so the numbers stay as they are
window.makeDrowned = ({ B, T, units, mins, march, decks }) => {
  const pose = {}, at = [0, 0], out = [];
  for (const p of B.places) { if (p.kind !== 'bridge' || !p.until || !p.deck) continue; const t = mins(p.until), [bx, bz, len, wide, a] = p.deck, ux = Math.cos(a), uz = -Math.sin(a); p.broke = t; let n = 0;
    for (const u of units) { if (u.up || !/^(foot|light|horse|cattle|elephant|chariot)$/.test(u.d.kind || 'foot') || t < u.from || t >= u.until) continue; march.pose(u, t, pose); const on = [], later = [];
      for (let i = 0; i < u.n; i++) { if (u.died[i] <= t) continue; const [x, z] = decks.funnel(T.world(...march.seat(pose, u.seat[i * 6], u.seat[i * 6 + 1], null, null, at)), t - 0.001), l = (x - bx) * ux + (z - bz) * uz, c = Math.abs(-(x - bx) * uz + (z - bz) * ux); if (Math.abs(l) < len * 0.42 && c < wide / 2 + 2) on.push(i); else if (u.died[i] < 1e9) later.push(i); }
      later.sort((i, j) => u.died[i] - u.died[j]); let free = 0;
      for (const i of on) { const was = u.died[i], j = was < 1e9 ? -1 : later[free++]; if (j === undefined) break; if (j >= 0) { u.died[i] = u.died[j]; u.died[j] = 1e9; } u.died[i] = t + 0.0001 * (n % 7); u.cause[i] = 'drown'; u.killer[i] = null; n++; } }
    out.push({ p, n }); }
  // the ice of a lake gives way where men stand on it: "breaks" on a lake of land.lakes
  const holes = [], rnd = n => { const x = Math.sin(n * 57.3 + 1.7) * 43758.5453; return x - Math.floor(x); };
  for (const [k, L] of (B.land.lakes || []).entries()) { if (!L.breaks) continue; const t = mins(L.breaks);
    for (const u of units) { if (u.up || !/^(foot|light|horse|cattle|elephant|chariot|gun)$/.test(u.d.kind || 'foot') || t < u.from || t >= u.until) continue; march.pose(u, t, pose); const on = [], later = [];
      for (let i = 0; i < u.n; i++) { if (u.died[i] <= t) continue; const [x, z] = T.world(...march.seat(pose, u.seat[i * 6], u.seat[i * 6 + 1], null, null, at)); if (T.inLake(x, z, k)) on.push([i, x, z]); if (u.died[i] < 1e9) later.push(i); }
      if (!on.length) continue; later.sort((i, j) => u.died[i] - u.died[j]); const own = [], many = Math.min(6, Math.max(2, Math.round(on.length / 45)));
      for (let q = 0; q < 40 && own.length < many; q++) { const [, x, z] = on[rnd(q + u.n) * on.length | 0]; if (own.every(h => Math.hypot(h.x - x, h.z - z) > 60)) own.push({ x, z, r: 17 + 13 * rnd(q * 3.1), t, at: q }); }
      const near = on.map(([i, x, z]) => [i, Math.min(...own.map(h => Math.hypot(h.x - x, h.z - z) - h.r))]).filter(v => v[1] < 6).sort((a, b) => a[1] - b[1]).slice(0, later.length), set = new Set(near.map(v => v[0])), free = later.filter(i => !set.has(i));
      for (const [i] of near) { if (u.died[i] >= 1e9) { const j = free.shift(); if (j === undefined) break; u.died[i] = u.died[j]; u.died[j] = 1e9; } u.died[i] = t + 0.4 * rnd(i); u.cause[i] = 'drown'; u.killer[i] = null; } holes.push(...own); } }
  out.holes = holes; return out;
};
}
