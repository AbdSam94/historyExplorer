// Nobody walks through a wall. A man whose way is cut by a standing wall goes to the nearest breach, gate or ladder that is open at that time, waits for his turn, squeezes through or
// climbs over, and spreads out again behind it. If nothing is open he stops in front of the wall. The soldiers in 3D and the blocks in 2D use the same rules.
// Battle file: "breaches" and "crossings" of a wall (README, "Walls and how to cross them").
{
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), HIGH = 5; // men step over anything lower
const SLOW = { end: 1, gate: 1, breach: 0.75, ladders: 0.45, tower: 0.6, over: 0.6, ramp: 0.7 }, TURN = { end: 0, gate: 0.1, breach: 0.13, ladders: 0.4, tower: 0.25, over: 0.2, ramp: 0.15 };
window.makeWalls = ({ B, T, mins, stateAt, inSea }) => {
  const H = B.figure.height, m = H / 10, walls = [];
  for (const p of B.places) {
    if (!/^(wall|fort|palisade)$/.test(p.kind) || !p.line || (p.height ?? 24) <= HIGH && p.style !== 'wagons' && !p.crossings) continue;
    const pts = p.line.map(q => T.world(...q)), at = [0]; for (let i = 1; i < pts.length; i++) at[i] = at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const W = { p, pts, at, long: at[at.length - 1], high: p.style === 'wagons' ? H * 0.7 : p.height || (p.style === 'palisade' ? H * 1.5 : 24), t0: p.from ? mins(p.from) : -1e9, t1: p.until ? mins(p.until) : 1e9, ring: Math.hypot(pts[0][0] - pts.at(-1)[0], pts[0][1] - pts.at(-1)[1]) < 40 };
    W.x0 = Math.min(...pts.map(q => q[0])); W.x1 = Math.max(...pts.map(q => q[0])); W.z0 = Math.min(...pts.map(q => q[1])); W.z1 = Math.max(...pts.map(q => q[1]));
    const hole = (c, kind, t0, t1, wide) => { const [x, z] = T.world(c.r, c.f), n = nearest(W, x, z), half = (c.width || wide) / 2; return { W, kind, c, s: n.s, half, t0, t1, lanes: new Float64Array(Math.max(1, Math.floor(half * 1.7 / (kind === 'ladders' ? H * 1.4 : 5.5 * m)))) }; };
    W.holes = [...(p.breaches || []).map(c => hole(c, 'breach', c.open || c.until ? mins(c.open || c.until) : mins(c.from) + 2, 1e9, 80)), ...(p.crossings || []).map(c => hole(c, c.kind, c.from ? mins(c.from) : -1e9, c.until ? mins(c.until) : 1e9, 60))];
    walls.push(W);
  }
  // the place on a wall nearest to a point: s metres along it, how far off, on which side (1 or -1)
  function nearest(W, x, z) {
    let best = 1e18, s = 0, side = 1; for (let i = 1; i < W.pts.length; i++) { const [ax, az] = W.pts[i - 1], [bx, bz] = W.pts[i], dx = bx - ax, dz = bz - az, l = dx * dx + dz * dz || 1, k = clamp(((x - ax) * dx + (z - az) * dz) / l, 0, 1), ex = x - ax - dx * k, ez = z - az - dz * k, d = ex * ex + ez * ez; if (d < best) { best = d; s = W.at[i - 1] + k * Math.sqrt(l); side = ex * -dz + ez * dx >= 0 ? 1 : -1; } }
    return { s, d: Math.sqrt(best), side };
  }
  const place = (W, s, off, out) => { if (W.ring) s = (s % W.long + W.long) % W.long; let i = 1; while (i < W.at.length - 1 && W.at[i] < s) i++; const l = W.at[i] - W.at[i - 1] || 1, k = (s - W.at[i - 1]) / l, [ax, az] = W.pts[i - 1], [bx, bz] = W.pts[i]; out[0] = ax + (bx - ax) * k - (bz - az) / l * off; out[1] = az + (bz - az) * k + (bx - ax) / l * off; return out; };
  // a short wall can be passed round its free ends, where no other wall and no water is in the way
  for (const W of walls) if (!W.ring) for (const s of [0, W.long]) { const out = s ? 1 : -1, far = [15, 45].map(d => place(W, s + out * d, 0, [0, 0])); if (far.some(([x, z]) => walls.some(V => V !== W && nearest(V, x, z).d < 40) || nearest(W, x, z).d < 12 || T.at(x, z) <= T.water || inSea?.(x, z))) continue; W.holes.push({ W, kind: 'end', c: {}, s: s + out * 26, half: 20, t0: -1e9, t1: 1e9, lanes: new Float64Array(6) }); }
  const along = (W, a, b) => { let d = b - a; if (W.ring) { if (d > W.long / 2) d -= W.long; if (d < -W.long / 2) d += W.long; } return d; };
  const open = (o, t) => t >= o.t0 && t < o.t1;
  // the first standing wall between two points
  const hit = { W: null, k: 2, s: 0, side: 1 };
  function cross(ax, az, bx, bz, t) {
    hit.W = null; hit.k = 2; const x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), z0 = Math.min(az, bz), z1 = Math.max(az, bz), dx = bx - ax, dz = bz - az;
    for (const W of walls) { if (t < W.t0 || t >= W.t1 || x1 < W.x0 || x0 > W.x1 || z1 < W.z0 || z0 > W.z1) continue;
      for (let i = 1; i < W.pts.length; i++) { const p = W.pts[i - 1], q = W.pts[i]; if (p[0] < x0 && q[0] < x0 || p[0] > x1 && q[0] > x1 || p[1] < z0 && q[1] < z0 || p[1] > z1 && q[1] > z1) continue;
        const ex = q[0] - p[0], ez = q[1] - p[1], D = dx * ez - dz * ex; if (!D) continue; const k = ((p[0] - ax) * ez - (p[1] - az) * ex) / D, e = ((p[0] - ax) * dz - (p[1] - az) * dx) / D; if (k < 0 || k > 1 || e < 0 || e > 1 || k >= hit.k) continue;
        const s = W.at[i - 1] + e * (W.at[i] - W.at[i - 1]); if (W.holes.some(o => open(o, t) && Math.abs(along(W, o.s, s)) <= o.half)) continue;
        hit.W = W; hit.k = k; hit.s = s; hit.side = (ax - p[0]) * -ez + (az - p[1]) * ex >= 0 ? 1 : -1; } }
    return hit.W ? hit : null;
  }
  // does this unit come near a wall at all? Everybody else is left alone
  function mark(u) {
    if (!walls.length || u.up || u.d.kind === 'ship') return false; const s = []; const K = u.track;
    for (let i = 0; i < K.length; i++) { const a = K[Math.max(0, i - 1)], b = K[i], n = Math.max(1, Math.ceil(Math.hypot(a[1] - b[1], a[2] - b[2]) / 60)); for (let q = i ? 1 : 0; q <= n; q++) { stateAt(K, a[0] + (b[0] - a[0]) * q / n, s); const [x, z] = T.world(s[1], s[2]), far = Math.max(s[4] * 0.6, s[5] * 1.1) + 90; if (walls.some(W => x > W.x0 - far && x < W.x1 + far && z > W.z0 - far && z < W.z1 + far && nearest(W, x, z).d < far)) return true; } }
    return false;
  }
  const P = [0, 0], room = (o, pad) => pad ? Math.max(1, Math.min(o.lanes.length, Math.floor(o.half / pad))) : o.lanes.length; // how many abreast
  // One man (or one block) goes on for dt seconds. st: where he is and what he is doing; (tx, tz): his place in the unit; pace: metres a second; a, b: two numbers of his own, 0 to 1; pad: more room for a block
  function step(st, tx, tz, t, sec, dt, pace, a, b, pad = 0) {
    st.slow = 1;
    if (st.top && nearest(st.top, tx, tz).d < 12 + pad) { st.x = tx; st.z = tz; st.lift = st.top.high + 1; st.on = true; return st; } // he stands on the wall
    if (st.on) { st.on = false; const W = st.top, n = nearest(W, tx, tz); st.lift = 0; place(W, n.s, n.side * 6 * m, P); st.x = P[0]; st.z = P[1]; }
    if (!st.busy) { if (!cross(st.x, st.z, tx, tz, t)) { st.x = tx; st.z = tz; st.lift = lift(st, tx, tz, t); return st; } st.busy = true; st.o = null; }
    const choose = ({ W, s, side }) => { let best = 1e18, o = null; for (const h of W.holes) { if (!open(h, t)) continue; const d = Math.abs(along(W, s, h.s)) - h.half + (h.kind === 'ladders' ? 60 : 0) + 25 * b; if (d < (h.kind === 'end' ? Math.min(best, 420) : best)) { best = d; o = h; } } st.side = side; st.o = o; st.at = 1; st.near = false; if (o) { const many = room(o, pad); st.lane = Math.min(many - 1, b * many | 0); } return o; };
    let left = Math.max(pace, Math.hypot(tx - st.x, tz - st.z) / 2.2) * dt; left = Math.min(left, pace * 2.4 * dt);
    let wall = null; const go = (x, z, far = 0.6) => { const dx = x - st.x, dz = z - st.z, d = Math.hypot(dx, dz), can = left * st.slow, e = d <= can ? 1 : can / d; wall = d && cross(st.x, st.z, st.x + dx * e, st.z + dz * e, t); if (wall) { wall = { ...wall }; left = 0; return false; } if (d <= Math.max(far, can)) { if (d <= can) { st.x = x; st.z = z; left -= d / st.slow; } return true; } st.x += dx / d * can; st.z += dz / d * can; left = 0; return false; };
    for (let round = 0; round < 6 && left > 0; round++) {
      if (st.o && !(st.at === 3) && !open(st.o, t)) st.o = null;
      if (!st.o) {
        const c = cross(st.x, st.z, tx, tz, t); if (!c) { st.slow = 1; if (go(tx, tz)) st.busy = false; continue; }
        const { W, s, side } = c, o = choose(c);
        if (!o) { place(W, s + (b - 0.5) * 20 * m, side * ((9 + a * 34) * m + pad), P); const x = P[0], z = P[1]; if (!cross(st.x, st.z, x, z, t)) go(x, z); else { place(W, nearest(W, st.x, st.z).s, side * (9 * m + pad), P); if (!cross(st.x, st.z, P[0], P[1], t)) go(P[0], P[1]); } break; }
      }
      const o = st.o, W = o.W, mid = ((st.lane + 0.5) / room(o, pad) * 2 - 1) * o.half * 0.85;
      if (st.at === 1) { // to the place where he waits, along the wall if it is in the way
        const c = cross(st.x, st.z, tx, tz, t); if (!c || c.W !== W || c.side !== st.side) { st.o = null; if (!c) continue; }
        const off = st.side * (pad ? pad * (1.3 + 1.7 * (st.rank || 0)) : (12 + a * 42) * m); place(W, o.s + mid * (1 + (pad ? 0 : a * 0.9)), off, P);
        if (cross(st.x, st.z, P[0], P[1], t)) { const n = nearest(W, st.x, st.z), d = along(W, n.s, o.s); if (Math.abs(d) < 12 * m && cross(st.x, st.z, P[0], P[1], t)) place(W, o.s + mid, st.side * (10 * m + pad), P); else place(W, n.s + Math.sign(d) * Math.min(Math.abs(d), 45 * m), st.side * ((12 + a * 24) * m + pad), P); if (cross(st.x, st.z, P[0], P[1], t)) { place(W, n.s, st.side * (13 * m + pad), P); if (!go(P[0], P[1])) break; place(W, n.s + Math.sign(d) * 14 * m, st.side * (13 * m + pad), P); go(P[0], P[1]); } else go(P[0], P[1]); if (wall && wall.W !== W) { choose(wall); break; } continue; }
        if (!go(P[0], P[1], 5 * m) || pad && st.rank) { if (wall && wall.W !== W) choose(wall); break; } if (o.lanes[st.lane] > sec) break; o.lanes[st.lane] = sec + (pad ? pad * 2 / pace : TURN[o.kind] * 60 / Math.max(30, pace)); st.at = 2;
      }
      st.slow = SLOW[o.kind];
      if (st.at === 2) { place(W, o.s + mid, st.side * 9 * m, P); if (st.near || go(P[0], P[1])) st.near = true; else break; place(W, o.s + mid, 0, P); if (!go(P[0], P[1])) { if (wall) st.o = null; break; } st.at = 3; st.near = false; }
      if (st.at === 3) { place(W, o.s + mid, -st.side * (o.kind === 'ramp' || o.kind === 'gate' ? 14 : 16) * m, P); if (!go(P[0], P[1])) { if (wall) st.o = null; break; } st.o = null; st.slow = 1; }
    }
    st.lift = lift(st, st.x, st.z, t); return st;
  }
  // how high above the ground he is: on the ladder, on the ramp, on the stones of a breach
  function lift(st, x, z, t) {
    let y = 0; for (const W of walls) { if (!W.holes.length || x < W.x0 - 70 || x > W.x1 + 70 || z < W.z0 - 70 || z > W.z1 + 70) continue; const n = nearest(W, x, z); if (n.d > 70) continue;
      for (const o of W.holes) { if (!open(o, t) || o.kind === 'gate' || o.kind === 'end' || Math.abs(along(W, o.s, n.s)) > o.half + 3) continue; const out = o.kind === 'ramp' && n.side === (o.c.side || o.from || 1) ? W.high * 2.6 : o.kind === 'breach' ? 15 * m : 10 * m, top = o.kind === 'breach' ? 3.5 * m : W.high + (o.kind === 'over' ? 0 : 1); y = Math.max(y, top * clamp(1.15 - n.d / out, 0, 1)); } }
    return y;
  }
  // from which side a crossing is used: where the first unit that goes through it comes from
  function sides(units) {
    for (const W of walls) for (const o of W.holes) { if (o.c.side) { o.from = o.c.side; continue; } const v = [], w = []; let first = 1e9; const [x, z] = place(W, o.s, 0, [0, 0]);
      for (const u of units) { if (u.up || u.d.kind === 'ship') continue; const K = u.track; for (let i = 1; i < K.length; i++) { if (K[i][0] < o.t0 - 30 || K[i - 1][0] > o.t1 || K[i][0] >= first) continue; const p = T.world(K[i - 1][1], K[i - 1][2]), q = T.world(K[i][1], K[i][2]), a = nearest(W, ...p), b = nearest(W, ...q); if (a.side !== b.side && Math.min(Math.abs(along(W, a.s, o.s)), Math.abs(along(W, b.s, o.s))) < 900) { first = K[i][0]; o.from = a.side; } } }
      if (first === 1e9) { let turn = 0; for (let i = 1; i < W.pts.length; i++) turn += W.pts[i - 1][0] * W.pts[i][1] - W.pts[i][0] * W.pts[i - 1][1]; o.from = W.ring && turn > 0 ? -1 : 1; } }
  }
  const free = () => { for (const W of walls) for (const o of W.holes) o.lanes.fill(0); };
  return { walls, mark, step, nearest, place, cross, open, free, sides, any: walls.length > 0 };
};
}
