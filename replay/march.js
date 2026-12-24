// How a unit moves: not as one stiff piece, but in parts (companies in 3D, blocks in 2D). Every part starts a little later or earlier than its neighbour,
// takes the short way to its new place, turns on its own, sways in a fight and strays when order is lost. Where a unit is and when comes from the battle file alone,
// and everything here follows from the playback second, so a jump on the timeline shows the right moment.
{
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const chance = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const LOOSE = { foot: 0.12, light: 0.5, horse: 0.4, elephant: 0.6, cattle: 1, chariot: 0.6, gun: 0.25, ship: 0.45, tank: 0.45, plane: 0.3 };
window.makeMarch = ({ mins, stateAt, clockAt }) => {
  // A unit that turns right round does not swing round like a door: the men turn where they stand, and the rear becomes the front.
  // back[i]: how often that has happened up to keyframe i
  function prepare(u) {
    const t = u.track, back = [0], turned = i => Math.abs(t[i][3] - t[i - 1][3]) > 112; for (let i = 1; i < t.length; i++) back[i] = back[i - 1] + (turned(i) ? 1 : 0);
    const id = [...String(u.d.id)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
    return u.march = { back, id, free: u.d.order === 'tidy' ? 0.05 : u.d.order === 'loose' ? 0.8 : LOOSE[u.d.kind] ?? 0.12 };
  }
  // the unit at battle time t: its state and how it stands in it
  function pose(u, t, out = {}) {
    const m = u.march || prepare(u), k = u.track, s = out.s = stateAt(k, t, out.s || []); let i = 1; while (i < k.length - 1 && k[i][0] < t) i++;
    const flips = m.back[i] !== m.back[i - 1], h0 = k[i - 1][3], h1 = k[i][3]; out.odd = m.back[i - 1] % 2; out.q = flips ? clamp((s[3] - h0) / (h1 - h0), 0, 1) : 0; out.h0 = h0; out.h1 = h1; return out;
  }
  const inside = (s, a, b, W, D, odd, out) => { if (odd) { a = -a; b = 1 - b; } out[0] = a * W / 2; out[1] = -b * D + (1 - a * a) * lerp(s[6], s[7], b); }, p0 = [0, 0], p1 = [0, 0];
  // where the place (a: -1 left to 1 right, b: 0 front to 1 rear, as the unit first stood) is, without any play between the parts
  function seat(p, a, b, W, D, out) {
    const s = p.s; W ??= s[4]; D ??= s[5]; inside(s, a, b, W, D, p.odd, p0);
    if (!p.q) { const h = s[3] * RAD, sn = Math.sin(h), cs = Math.cos(h); out[0] = s[1] + p0[0] * cs + p0[1] * sn; out[1] = s[2] - p0[0] * sn + p0[1] * cs; return out; }
    inside(s, a, b, W, D, 1 - p.odd, p1); const q = p.q, turn = p.h1 - p.h0, way = turn > 0 ? turn - 180 : turn + 180, h = (p.h0 + way * q) * RAD, sn = Math.sin(h), cs = Math.cos(h), c = -D / 2; // both ways of standing, seen from the middle of the unit
    const x = lerp(p0[0], -p1[0], q), y = lerp(p0[1] - c, -(p1[1] - c), q), a0 = p.h0 * RAD, a1 = p.h1 * RAD;
    out[0] = s[1] + c * lerp(Math.sin(a0), Math.sin(a1), q) + x * cs + y * sn; out[1] = s[2] + c * lerp(Math.cos(a0), Math.cos(a1), q) - x * sn + y * cs; return out;
  }
  // the direction in which the ranks are laid out, for drawing a block
  const lie = p => { if (!p.q) return p.s[3]; const turn = p.h1 - p.h0; return p.h0 + (turn > 0 ? turn - 180 : turn + 180) * p.q; };
  const front = (p, b) => (p.q > 0.5 ? 1 - p.odd : p.odd) ? 1 - b : b; // how far from the front the place b is now

  // All parts of a unit at playback second sec. spots: [a, b] of each part. late: seconds by which this group of men comes after the first.
  // Each result: r, f (place), turn (degrees the part is turned out of the ranks), speed (metres per second of playback), lie, face
  const poses = [{}, {}, {}], A = [0, 0], M = [0, 0], C = [0, 0], nowPose = {}, soon = {}, before = {};
  function parts(u, spots, sec, out, { W, D, late = 0, keep } = {}) {
    const m = u.march || prepare(u); if (u.how?.up) return flight(u, spots, sec, out, keep); const t = clockAt(sec), n = spots.length; pose(u, t, nowPose); const s = nowPose.s, machine = u.how?.machine, lost = clamp((s[9] - 0.25) / 0.6, 0, 1), free = clamp(m.free + lost * 0.6, 0, 1);
    // how quickly the whole is turning: then the start runs from one wing to the other
    pose(u, clockAt(Math.max(0, sec - 0.8)), before); pose(u, clockAt(sec + 0.8), soon); const swing = clamp((lie(soon) - lie(before)) / 40, -1, 1);
    let fight = 0; for (const [a, b] of u.fights) fight = Math.max(fight, clamp(Math.min(t - a, b - t) / 2 + 0.5, 0, 1)); // 0 to 1
    const w = W ?? s[4], d = D ?? s[5], size = Math.sqrt(w * d / Math.max(1, spots.length)), gone = stateLoss(u, t);
    for (let i = 0; i < n; i++) {
      const [a, b] = spots[i], c = chance(m.id + i * 7.31), c2 = chance(m.id + i * 3.77 + 0.5), o = out[i] || (out[i] = {});
      const lag = late + (0.12 + 0.75 * free) * c + 0.3 * b * (0.4 + free) + Math.abs(swing) * 0.9 * (swing > 0 ? 1 + a : 1 - a) / 2, span = 0.55 + 0.35 * free;
      // the middle of a short stretch of the way: corners are cut, start and halt are soft
      for (let k = 0; k < 3; k++) { const q = poses[k]; pose(u, clockAt(Math.max(0, sec - lag - span + k * span)), q); const [W1, D1] = W == null ? [q.s[4], q.s[5]] : [W, D]; seat(q, a, b, W1, D1, k === 0 ? A : k === 1 ? M : C); }
      let r = A[0] * 0.25 + M[0] * 0.5 + C[0] * 0.25, f = A[1] * 0.25 + M[1] * 0.5 + C[1] * 0.25; const vr = (C[0] - A[0]) / (2 * span), vf = (C[1] - A[1]) / (2 * span), speed = Math.hypot(vr, vf), q = poses[1], way = speed > 1 ? Math.atan2(vr, vf) / RAD : 0, base = lie(q);
      // on the way each part follows its own nose: it lines up with where it goes, wavers a little, and dresses the line when it halts
      const go = smooth(4, 26, speed); let turn = speed > 1 ? ((way - base) % 180 + 270) % 180 - 90 : 0; turn = clamp(turn, -75, 75) * go * (machine === 'sink' || u.how?.horse ? 1 : 0.85);
      const calm = machine === 'sink' ? 0.3 : 1, wave = Math.sin(sec * calm * (0.9 + 0.5 * c) + c2 * 6.28), wave2 = Math.sin(sec * calm * (0.7 + 0.4 * c2) + c * 6.28), stray = size * (0.05 + 0.3 * free) * go * calm * calm, // ships hold a course
         h = q.s[3] * RAD, sn = Math.sin(h), cs = Math.cos(h);
      let ahead = stray * wave, aside = stray * 0.6 * wave2;
      // in a fight the front bends: one part presses on, the next gives way
      const near = 1 - clamp(front(q, b) * 1.6, 0, 1), push = fight * near * Math.min(size * (0.1 + 0.22 * free), 26) * (calm < 1 ? 0.6 : 1); ahead += push * (0.75 * Math.sin(sec * (calm < 1 ? 0.5 : 1) * (0.42 + 0.3 * c) + c2 * 6.28) - 0.35); turn += fight * near * (5 + 14 * free) * wave2;
      // when order is lost the parts run apart
      if (gone.run > 0) { const out2 = q.odd ? -a : a; aside += gone.run * (out2 * 0.35 * w + (c - 0.5) * size * 1.5); ahead += gone.run * (c2 - 0.5) * size * 2.2; turn += gone.run * (c - 0.5) * 70; }
      if (lost > 0) turn += lost * (c2 - 0.5) * 24;
      o.r = r + aside * cs + ahead * sn; o.f = f - aside * sn + ahead * cs; o.turn = turn; o.speed = speed; o.lie = base; o.face = q.s[3]; o.vr = vr; o.vf = vf; if (keep) save(o, q); o.a = a; o.b = b; o.size = size;
    }
    return out;
  }
  // Aircraft never stand still. Where the battle file keeps a group over one place, and during its attacks with "sortie", it flies circuits in waves: in over the target, round and back again.
  // over: 1 while the target lies below, when bombs fall
  const flyPose = {}, F0 = [0, 0], F1 = [0, 0], G = [0, 0], X = [0, 0];
  function fly(u, a, b, wave, waves, sec, out) {
    const at = q => (pose(u, clockAt(Math.max(0, q)), flyPose), seat(flyPose, 0, 0.5, null, null, G)), size = u.d.sortie?.radius || Math.max(800, u.track[0][4] * 0.9), lap = Math.max(9, size / 75);
    const [r0, f0] = at(sec - 2.5); at(sec + 2.5); let still = 1 - smooth(60, 170, Math.hypot(G[0] - r0, G[1] - f0) / 5);
    const t = clockAt(sec), pace = (clockAt(sec + 1) - clockAt(sec - 1)) / 2 || 1; let raid = 0; if (u.d.sortie) for (const [x, y] of u.fights) raid = Math.max(raid, smooth(-2, 1, Math.min(t - x, y - t) / pace));
    still = Math.max(still, raid); at(sec); const s = flyPose.s, cr = G[0], cf = G[1]; seat(flyPose, a, b, null, null, X); const dr = X[0] - cr, df = X[1] - cf, S = u.d.sortie, tr = S?.r === undefined ? cr : lerp(cr, S.r, raid), tf = S?.f === undefined ? cf : lerp(cf, S.f, raid);
    const phi = sec / lap * 6.283 + wave / waves * 6.283, side = wave % 2 ? -1 : 1, x = size * 0.5 * (1 - Math.cos(phi)) * side, y = size * Math.sin(phi), h = s[3] * RAD, way = h + side * Math.atan2(0.5 * Math.sin(phi), Math.cos(phi)) * still, sn = Math.sin(h), cs = Math.cos(h);
    const tight = lerp(1, 0.6, still); // a wave keeps closer together on the attack
    const lr = dr * cs - df * sn, lf = dr * sn + df * cs, wn = Math.sin(way), wc = Math.cos(way);
    out[0] = tr + (x * cs + y * sn) * still + (lr * wc + lf * wn) * tight; out[1] = tf + (-x * sn + y * cs) * still + (-lr * wn + lf * wc) * tight; out[2] = lerp(1, smooth(0.45, 0.8, Math.cos(phi)), still); return out;
  }
  function flight(u, spots, sec, out, keep) {
    const waves = Math.min(3, spots.length); spots.forEach(([a, b], i) => {
      const o = out[i] || (out[i] = {}); fly(u, a, b, i % waves, waves, sec - 0.12, F0); fly(u, a, b, i % waves, waves, sec + 0.12, F1); const over = F1[2], vr = (F1[0] - F0[0]) / 0.24, vf = (F1[1] - F0[1]) / 0.24; pose(u, clockAt(sec), nowPose);
      o.r = (F0[0] + F1[0]) / 2; o.f = (F0[1] + F1[1]) / 2; o.speed = Math.hypot(vr, vf); o.vr = vr; o.vf = vf; o.lie = lie(nowPose); o.face = o.speed > 3 ? Math.atan2(vr, vf) / RAD : nowPose.s[3]; o.turn = o.face - o.lie; o.over = over; o.a = a; o.b = b; o.size = 100; if (keep) save(o, nowPose);
    }); return out;
  }
  const save = (o, q) => { const p = o.pose || (o.pose = { s: [] }); p.odd = q.odd; p.q = q.q; p.h0 = q.h0; p.h1 = q.h1; for (let e = 0; e < q.s.length; e++) p.s[e] = q.s[e]; };
  const lossState = [], lossLater = []; // a broken unit: few are left, there is no order, and it is moving away
  function stateLoss(u, t) { const s = stateAt(u.track, t, lossState), p = stateAt(u.track, t - 1.5, lossLater), way = Math.hypot(s[1] - p[1], s[2] - p[2]) / 1.5; return { run: u.how?.machine ? 0 : smooth(0.5, 0.95, s[9]) * smooth(0.98, 0.7, s[8]) * smooth(4, 40, way) }; }

  // Parts of different units do not walk through each other. all: [{ u, r, f, rad, face, vr, vf }]; each gets a wanted step aside (pr, pf).
  // Friends step out of each other's way to the side, enemies are held apart front to front.
  function apart(all) {
    let cell = 1; for (const p of all) { p.pr = p.pf = 0; cell = Math.max(cell, p.rad * 2); } const grid = new Map(), key = (i, j) => i * 4099 + j;
    all.forEach((p, i) => { p.i = i; const q = key(Math.floor(p.r / cell), Math.floor(p.f / cell)); if (!grid.has(q)) grid.set(q, []); grid.get(q).push(p); });
    for (const p of all) { const ci = Math.floor(p.r / cell), cj = Math.floor(p.f / cell); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) for (const o of grid.get(key(i, j)) || []) {
      if (o.i <= p.i || o.u === p.u) continue; const dr = p.r - o.r, df = p.f - o.f, d = Math.hypot(dr, df), foe = p.u.d.side !== o.u.d.side, reach = foe && p.half && o.half ? Math.min(p.rad + o.rad, p.half + o.half + 3) : p.rad + o.rad, over = reach - d; if (over <= 0) continue; // half: half the depth of a company that fights hand to hand, so that two fronts can touch
      let nr, nf; if (d > 1e-3) { nr = dr / d; nf = df / d; } else { nr = 1; nf = 0; }
      if (!foe) { const vr = p.vr - o.vr, vf = p.vf - o.vf, v = Math.hypot(vr, vf), k = smooth(4, 25, v); if (k > 0) { const sr = -vf / v, sf = vr / v, side = dr * sr + df * sf, to = clamp(side / (reach * 0.12), -1, 1) || 1; nr = lerp(nr, sr * to, k); nf = lerp(nf, sf * to, k); const l = Math.hypot(nr, nf) || 1; nr /= l; nf /= l; } }
      const mp = p.heavy ? 0 : o.heavy ? 1 : 0.5, step = over * 0.9; p.pr += nr * step * mp; p.pf += nf * step * mp; const mo = o.heavy ? 0 : p.heavy ? 1 : 0.5; o.pr -= nr * step * mo; o.pf -= nf * step * mo;
    } }
    for (const p of all) { const d = Math.hypot(p.pr, p.pf), most = p.rad * 1.3; if (d > most) { p.pr *= most / d; p.pf *= most / d; } }
  }
  return { prepare, pose, seat, parts, fly, apart, front, lie };
};
}
