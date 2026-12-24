// Who falls, when and by what, and everything that flies: arrows, javelins, stones from slings and engines.
// The battle file says how many of a unit are left at each keyframe. When between two keyframes they fall, and who, is worked out here: men fall where an enemy can touch them,
// or where his missiles reach, so nobody drops while the enemy is still far off. The numbers at the keyframes stay exactly as the battle file has them.
{
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k, STEPS = 16;
const REACH = { arrow: 420, javelin: 130, sling: 260, stone: 800, shot: 300, bullet: 800, shell: 2500, bomb: 350 }, FLIES = { arrow: 1, javelin: 1, sling: 1, stone: 1 }, BLAST = { stone: 2, shell: 4, bomb: 5 };
const FIRES = /arrow|sling|stone|shot|bullet|shell|bomb/;
const PEOPLE = /^(foot|light|horse|elephant|cattle|chariot)$/;

// ---- the losses of every unit. Sets track.fate (how the losses of each stretch are spread over it), u.died, u.cause and u.killer
window.makeLosses = ({ B, T, units, mins, stateAt, march, hash }) => {
  // "shoots" in the battle file: ships, elephants and others whose men shoot from them
  const arms = new Map(units.map(u => { const m = {}, all = u.d.look.reduce((a, l) => a + l[1], 0); if (u.d.shoots) m[u.d.shoots] = 1; for (const [name, part] of u.d.look) { const a = Figures.shoots(name); if (a) m[a] = (m[a] || 0) + part / all; } if (u.d.sortie?.bombs) m.bomb = 1; return [u, Object.entries(m)]; }));
  const busy = (u, t) => { let w = 0; for (const [a, b] of u.fights) w = Math.max(w, clamp(Math.min(t - a, b - t) / 2 + 0.5, 0, 1)); return w; };
  // the ground a unit covers, as a rectangle: middle, half width, half depth, direction
  const box = (u, t, o) => { const s = stateAt(u.track, t, o.s ||= []), h = s[3] * RAD; o.sn = Math.sin(h); o.cs = Math.cos(h); o.w = s[4] / 2; o.d = s[5] / 2; o.r = s[1] - o.sn * o.d; o.f = s[2] - o.cs * o.d; o.left = s[8]; return o; };
  const gap = (a, b) => { const dr = b.r - a.r, df = b.f - a.f, c = Math.abs(a.sn * b.sn + a.cs * b.cs), s = Math.abs(a.sn * b.cs - a.cs * b.sn), x = (p, q) => Math.max(Math.abs(dr * p.cs - df * p.sn) - p.w - q.w * c - q.d * s, Math.abs(dr * p.sn + df * p.cs) - p.d - q.w * s - q.d * c); return Math.max(x(a, b), x(b, a)); };
  for (const u of units) { const l = arms.get(u); u.melee = PEOPLE.test(u.d.kind || 'foot') && !u.up && u.d.kind !== 'cattle' && l.reduce((a, [k, p]) => a + (FIRES.test(k) && k !== u.d.shoots ? p : 0), 0) < 0.5; u.skirmish = u.melee && l.some(([k, p]) => k === 'javelin' && p >= 0.5); } // men with javelins keep their distance
  // Two units that both fight hand to hand have to touch. Where the battle file leaves up to 400 metres between them, each comes half of the way, unless water or a wall lies between
  const MEET = 400, CHASE = 140, walls = B.places.filter(p => /^(wall|fort|trench|palisade|chain)$/.test(p.kind) && p.line).flatMap(p => p.line.slice(1).map((q, i) => [p.line[i], q])), turnOf = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
  const barred = (a, b) => { if (B.land.water !== undefined) for (const k of [0.2, 0.5, 0.8]) { const [x, z] = T.world(lerp(a[0], b[0], k), lerp(a[1], b[1], k)); if (T.at(x, z) <= T.water) return true; } return walls.some(([p, q]) => turnOf(a, b, p) !== turnOf(a, b, q) && turnOf(p, q, a) !== turnOf(p, q, b)); };
  const into = (o, r, f) => { const dr = r - o.r, df = f - o.f, x = clamp(dr * o.cs - df * o.sn, -o.w, o.w), y = clamp(dr * o.sn + df * o.cs, -o.d, o.d); return [o.r + x * o.cs + y * o.sn, o.f - x * o.sn + y * o.cs]; };
  let pulled = -1; function meet(sec, t, dt, soon) { // soon: the time a moment later, so that they are together when the fight begins
    if (pulled === sec) return; pulled = sec; const hot = units.filter(u => { u.drawn ||= [0, 0]; u.want = [0, 0]; return u.melee && !u.d.duel && !u.d.marker && t >= u.from && t < u.until && Math.max(busy(u, t), busy(u, soon)) > 0.3; }); for (const u of hot) box(u, t, u.ground ||= {});
    for (const u of hot) { if (u.ground.left < 0.04) continue; let best = MEET, foe = null; for (const e of hot) if (e.d.side !== u.d.side && e.ground.left >= 0.04) { const g = gap(u.ground, e.ground); if (g < best) { best = g; foe = e; } }
      // the enemy no longer fights: catch up with him
      let whole = 0; if (!foe && !u.skirmish) { best = CHASE; for (const e of units) if ((e.melee ? !hot.includes(e) : u.d.kind === 'horse' && PEOPLE.test(e.d.kind || 'foot')) && e.d.side !== u.d.side && t >= e.from && t < e.until && !e.d.duel && !e.d.marker) { const b = box(e, t, e.ground ||= {}); if (b.left < 0.04) continue; const g = gap(u.ground, b); if (g < best) { best = g; foe = e; whole = 1; } } } const keep = foe && (u.skirmish || foe.skirmish) ? 35 : 5; if (!foe || best < keep + 1) continue;
      let a = into(u.ground, foe.ground.r, foe.ground.f), b; for (let k = 0; k < 4; k++) { b = into(foe.ground, ...a); a = into(u.ground, ...b); } const dr = b[0] - a[0], df = b[1] - a[1], d = Math.hypot(dr, df); if (d < keep + 1 || d > MEET || barred(a, b)) continue; const k = (d - keep) / d / (whole ? 1 : 2); u.want = [dr * k, df * k]; }
    const e = dt > 0 && dt < 0.5 ? 1 - Math.exp(-dt * 1.4) : 1; for (const u of units) for (const q of [0, 1]) { u.drawn[q] += (u.want[q] - u.drawn[q]) * e; if (Math.abs(u.drawn[q]) < 0.05) u.drawn[q] = 0; }
  }
  const kept = (a, b) => { let p = into(a, b.r, b.f), q; for (let k = 0; k < 2; k++) { q = into(b, ...p); p = into(a, ...q); } return barred(p, q); };
  const at = {}, seen = {}, found = []; let threats = [];
  // everything that can kill men of u at time t: [how strongly, which unit, with what, how far away]
  function dangers(u, t) {
    found.length = 0; const a = box(u, t, at), hot = busy(u, t);
    for (const e of threats) {
      if (t < e.from || t >= e.until) continue; const b = box(e, t, seen); if (b.left < 0.03) continue; const g = gap(a, b), fires = busy(e, t); if (g > 2600) continue;
      const both = u.melee && e.melee && !(g > 20 && g < MEET && kept(a, b)) ? Math.max(Math.min(hot, fires), g < CHASE ? 0.5 * Math.max(hot, fires) : 0) : 0, touch = PEOPLE.test(e.d.kind || 'foot') && !u.up && (e.melee || g < 20 && Math.max(hot, fires) > 0) ? Math.max(Math.max(hot, fires) * Math.exp(-Math.max(0, g) / 14), 0.25 * Math.exp(-Math.max(0, g) / 6), both * Math.exp(-Math.max(0, g - (g < MEET ? g * 0.9 : 0)) / 16)) : 0; if (touch > 1e-5) found.push([touch, e, 'blow', g]);
      if (fires > 0) for (const [kind, part] of arms.get(e)) if (g < REACH[kind] * 1.25) found.push([fires * part * 0.4 * (1 - 0.6 * clamp(g / REACH[kind], 0, 1)) * (g > REACH[kind] ? 0.4 : 1), e, kind, g]);
    }
    for (const e of B.effects || []) if (/gas|mine|flame|rockets|firepots/.test(e.kind) && t >= mins(e.from) && t < (e.until ? mins(e.until) : mins(e.from) + 6)) { const [r, f] = e.to || [e.r, e.f]; if (Math.hypot(r - a.r, f - a.f) < Math.max(a.w, a.d) + (e.width || 300) / 2) found.push([0.3, null, e.kind === 'gas' || e.kind === 'flame' ? 'burn' : 'shell', 0]); }
    return found.reduce((s, q) => s + q[0], 0);
  }
  const odd = [];                       // losses for which the battle file shows no enemy near: a list for whoever checks the files
  const T0 = [0, 0];
  for (const u of units) {
    const K = u.track, first = K[0][8]; u.cause = new Array(u.n); u.killer = new Array(u.n); if (!K.some((k, i) => i && k[8] < K[i - 1][8] - 1e-4)) continue;
    threats = units.filter(e => e.d.side !== u.d.side && e.d.kind !== 'cattle' && !e.d.marker); K.fate = []; const quiet = [], tops = [];
    for (let i = 1; i < K.length; i++) {
      const t0 = K[i - 1][0], w = K[i][0] - t0; if (K[i][8] >= K[i - 1][8] - 1e-4) continue; const sum = new Float32Array(STEPS + 1); let top = 0;
      for (let j = 0; j < STEPS; j++) { const v = dangers(u, t0 + (j + 0.5) / STEPS * w); top = Math.max(top, v); sum[j + 1] = sum[j] + v + 2e-4; }
      tops[i] = top; if (top < 0.02) { quiet.push(i); continue; }
      for (let j = 1; j <= STEPS; j++) sum[j] /= sum[STEPS]; K.fate[i] = sum;
    }
    // Nobody near who could have killed them: these losses belong to the nearest stretch in which there was a fight. Without one it is hunger, cold or an enemy who is not shown, and they stay
    for (const i of quiet) { const lost = K[i - 1][8] - K[i][8], own = u.fights.some(([a, b]) => a < K[i][0] && b > K[i - 1][0]); let to = 0; for (let j = 1; j < K.length; j++) if (tops[j] >= 0.02 && (!to || Math.abs(K[j][0] - K[i][0]) < Math.abs(K[to][0] - K[i][0]))) to = j; if (!to || lost > 0.2 && !own) { // so many at once with nobody striking them: they gave up or were taken
        odd.push([u.d.id, K[i - 1][0], K[i][0], +lost.toFixed(3), own ? 'fights' : '']); continue; }
      if (to < i) for (let j = to; j < i; j++) K[j][8] -= lost; else for (let j = i; j < to; j++) K[j][8] += lost; }
    // one man after another
    const standing = Array.from({ length: u.n }, (_, i) => i), state = [], pose = {}, seed = u.d.id.length * 7 + u.n; let k = 0, i = 1, last = null, cluster = 0;
    const when = gone => { for (; i < K.length; i++) { const a = 1 - K[i - 1][8], b = 1 - K[i][8]; if (b <= gone) continue; let q = clamp((gone - a) / (b - a), 0, 1); const F = K.fate[i]; if (F) { let j = 1; while (j < STEPS && F[j] < q) j++; q = (j - 1 + (q - F[j - 1]) / (F[j] - F[j - 1] || 1)) / STEPS; } return lerp(K[i - 1][0], K[i][0], q); } return 1e9; };
    for (; standing.length; k++) {
      const t = when((k + 0.5) / u.n); if (t >= 1e9) break; let who = 0, best = 1e9, cause = 'blow', killer = null; const total = t > K[0][0] ? dangers(u, t) : 0;
      if (total > 0.004) { let q = hash(k * 3.71 + seed) * total; for (const d of found) if ((q -= d[0]) <= 0) { killer = d[1]; cause = d[2]; break; } } else cause = busy(u, t) > 0.3 ? 'unseen' : 'none';
      march.pose(u, t, pose); const near = cause === 'blow' && killer ? box(killer, t, seen) : null, group = last && cluster > 0 && BLAST[cause];
      for (let q = 0; q < (near || group ? 22 : 3); q++) { // a blow falls on whoever stands nearest to the enemy, a shell on men who stand together, an arrow anywhere, though rather in front
        const j = (hash(k * 5.13 + q * 1.93 + seed) * standing.length) | 0, m = standing[j]; march.seat(pose, u.seat[m * 6], u.seat[m * 6 + 1], null, null, T0); let far;
        if (near) { const dr = T0[0] - near.r, df = T0[1] - near.f; far = Math.hypot(Math.max(0, Math.abs(dr * near.cs - df * near.sn) - near.w), Math.max(0, Math.abs(dr * near.sn + df * near.cs) - near.d)) + hash(m * 1.7 + k) * 6; }
        else if (group) far = Math.hypot(T0[0] - last[0], T0[1] - last[1]); else far = march.front(pose, u.seat[m * 6 + 1]) + hash(m + k * 1.3);
        if (far < best) { best = far; who = j; }
      }
      const m = standing[who]; standing[who] = standing[standing.length - 1]; standing.pop(); u.cause[m] = cause; u.killer[m] = killer;
      if (BLAST[cause]) { if (group) { cluster--; u.died[m] = Math.min(t, last[2]); } else { march.seat(pose, u.seat[m * 6], u.seat[m * 6 + 1], null, null, T0); last = [T0[0], T0[1], t + 1e-4]; cluster = u.how.machine ? 0 : ((hash(k + seed * 1.1) * BLAST[cause]) | 0); u.died[m] = t; } } else u.died[m] = t;
    }
  }
  return { odd, arms, busy, meet };
};

// ---- what flies in 3D
window.makeStrikes = ({ B, T, scene, units, losses, clockAt, total, groundY, few, state }) => {
  const MOST = few ? 110 : 260, STUCK = few ? 160 : 420, kinds = {}, air = []; let due = [], next = 0, wasClock = 0, turn = 0;
  const V = (x, y, z) => new THREE.Vector3(x, y, z), up = V(0, 1, 0);
  function shape(list) { const pos = [], nor = [], col = [], c = new THREE.Color(); for (const [g0, color] of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); c.set(color); for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b); } const g = new THREE.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); return g; }
  const rod = (r0, r1, z0, z1, sides = 4) => new THREE.CylinderGeometry(r1, r0, z1 - z0, sides).rotateX(Math.PI / 2).translate(0, 0, (z0 + z1) / 2), vane = (w, h, z) => new THREE.BoxGeometry(w, h, 0.17).translate(0, 0, z);
  // they point along +z, the point at 0; lengths in heights of a man, a little larger than life
  const looks = { arrow: () => shape([[rod(0.011, 0.011, -0.72, -0.05), '#c9a566'], [rod(0.024, 0.001, -0.08, 0), '#5b6066'], [vane(0.075, 0.006, -0.62), '#f4efe2'], [vane(0.006, 0.075, -0.62), '#d8493a']]),
    javelin: () => shape([[rod(0.013, 0.015, -1.1, -0.16), '#8a6238'], [rod(0.032, 0.001, -0.18, 0), '#6a6f75']]), sling: () => shape([[new THREE.SphereGeometry(0.045, 6, 5), '#77716a']]), stone: () => shape([[new THREE.IcosahedronGeometry(0.2, 0), '#7d776e']]) };
  // behind each arrow a faint streak, so that a volley can be followed with the eye
  const streaks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.001, 1, 3, 1, true).rotateX(Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false }), MOST); streaks.frustumCulled = false; streaks.count = 0; streaks.visible = false; scene.add(streaks);
  const mesh = kind => kinds[kind] ||= (() => { const g = looks[kind](), m = new THREE.MeshLambertMaterial({ vertexColors: true }), make = n => { const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.count = 0; scene.add(q); return q; }; return { fly: make(MOST), stuck: kind === 'stone' ? null : make(STUCK), next: 0, n: 0 }; })();
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = V(0, 0, 0), S = V(0, 0, 0), D = V(0, 0, 0), Z = V(0, 0, 1);
  const put = (m, i, x, y, z, dir, size, long = size) => { M.compose(P.set(x, y, z), Q.setFromUnitVectors(Z, dir), S.set(size, size, long)); m.setMatrixAt(i, M); };
  // deaths by missile, in the order in which they are played: the arrow has to leave in time
  const secAt = t => { let a = 0, z = total; for (let i = 0; i < 26; i++) { const q = (a + z) / 2; clockAt(q) < t ? a = q : z = q; } return z; };
  for (const u of units) for (let i = 0; i < u.n; i++) if (FLIES[u.cause[i]] && u.killer[i] && u.died[i] < 1e9) due.push({ u, i, kind: u.cause[i], by: u.killer[i], at: secAt(u.died[i]) }); due.sort((a, b) => a.at - b.at);
  // Roman foot throw their heavy javelins once, as the lines meet, and then fight hand to hand
  const pila = []; let volley = 0; for (const u of units) { if (!u.fights.length || !u.d.look.some(l => Figures.throwsFirst(l[0]))) continue; const from = secAt(u.fights[0][0]); for (let i = 0; i < Math.min(u.n, u.files * 2); i++) if (Figures.throwsFirst(u.d.look[u.look[i]][0])) pila.push({ u, i, at: from - 0.4 + (i / u.files | 0) * 0.7 + Math.random() * 0.9 }); } pila.sort((a, b) => a.at - b.at);
  const time = (kind, d) => clamp((kind === 'stone' ? 0.9 : 0.35) + d / (kind === 'javelin' ? 170 : 300), 0.4, kind === 'stone' ? 2.6 : 1.9);
  const shooter = (u, kind, x, z) => { let best = -1, near = 1e12; for (let q = 0; q < 14; q++) { const i = (Math.random() * u.n) | 0; if (u.down[i] || u.arms[u.look[i]] !== kind && u.d.shoots !== kind) continue; const d = (u.pos[i * 3] - x) ** 2 + (u.pos[i * 3 + 2] - z) ** 2; if (d < near) { near = d; best = i; } } return best; };
  function loose(kind, u, i, aim, left) { // aim: { u, i } a man, or { x, z } a spot on the ground
    if (air.length >= MOST) return; const a = u.yaw[i] * RAD, h = u.size[i], ship = u.how.machine === 'sink', reach = kind === 'stone' ? 0 : ship ? (Math.random() * 3 - 1.5) * h : 0.35 * h, x = u.pos[i * 3] + Math.sin(a) * reach, y = u.pos[i * 3 + 1] + h * (ship ? 0.7 : u.how.horse ? u.d.kind === 'elephant' ? 1.6 : 1.1 : kind === 'stone' ? 1.3 : 0.8), z = u.pos[i * 3 + 2] - Math.cos(a) * reach;
    const tx = aim.u ? aim.u.pos[aim.i * 3] : aim.x, tz = aim.u ? aim.u.pos[aim.i * 3 + 2] : aim.z, d = Math.hypot(tx - x, tz - z); if (d < 6) return; air.push({ kind, x, y, z, aim, k: 0, T: left || time(kind, d), h, arc: d * (kind === 'arrow' ? 0.16 : kind === 'stone' ? 0.3 : 0.09) + 2, spin: Math.random() * 6 });
  }
  const foeOf = (u, t) => { if (u.foeAt > turn) return u.foe; u.foeAt = turn + 1 + Math.random(); let best = 1e9; u.foe = null; for (const e of units) { if (e.d.side === u.d.side || e.gone || !e.shown || e.up) continue; const d = Math.hypot(e.mid.x - u.mid.x, e.mid.z - u.mid.z) - (Math.max(...e.companies.state.slice(4, 6), 1) || 0) / 2; if (d < best) { best = d; u.foe = e; } } return u.foe; };
  function step(sec, dt, clock, camera, tall) {
    const go = clock - wasClock; wasClock = clock; turn += dt; const t = clockAt(sec);
    while (next < due.length && due[next].at - 1.9 <= sec) { const q = due[next]; if (q.at <= sec) { next++; continue; } const i = shooter(q.by, q.kind, q.u.pos[q.i * 3], q.u.pos[q.i * 3 + 2]); // the arrow that will kill him
      next++; if (i < 0 || q.by.gone || q.u.gone) continue; const d = Math.hypot(q.by.pos[i * 3] - q.u.pos[q.i * 3], q.by.pos[i * 3 + 2] - q.u.pos[q.i * 3 + 2]), T0 = time(q.kind, d); waiting.push({ q, i, go: q.at - T0 }); }
    for (let k = waiting.length - 1; k >= 0; k--) { const w = waiting[k]; if (w.go > sec) continue; waiting.splice(k, 1); if (!w.q.by.down[w.i]) loose(w.q.kind, w.q.by, w.i, { u: w.q.u, i: w.q.i }, Math.max(0.2, w.q.at - sec)); }
    if (go > 0 && go < 0.5) for (const u of units) { // everybody else shoots too, at the moment his hand lets go
      if (u.gone || !FLIES[u.d.shoots] && !u.arms.some(k => FLIES[k])) continue; const part = losses.busy(u, t); if (part < 0.3) continue; const foe = foeOf(u, t); if (!foe) continue;
      const list = losses.arms.get(u), some = Math.min(1, (few ? 24 : 60) / (u.n * (list[0]?.[1] || 1))), ship = u.how.machine === 'sink';
      for (let i = 0; i < u.n; i++) {
        const own = u.arms[u.look[i]], kind = FLIES[own] ? own : u.d.shoots; if (!FLIES[kind] || u.down[i] || (ship ? 0 : u.move[i * 4 + 2]) < (ship ? 0 : 0.5)) continue; const w = u.move[i * 4 + 3]; let now;
        if (kind === 'arrow' && Figures.bow(u.d.look[u.look[i]][0])) { const [rate, let_go] = Figures.loose, a = (clock * rate + w * 3) % 1; now = a >= let_go && a - go * rate < let_go; } else if (kind === 'javelin') { const a = (clock * 0.42 + w * 3) % 1; now = a >= 0.53 && a - go * 0.42 < 0.53; } else if (kind === 'stone') { const a = (clock * 0.23 + w * 7) % 1; now = a >= 0.05 && a - go * 0.23 < 0.05; } else now = Math.random() < go * (ship ? 1.4 : u.how.horse && u.n < 60 ? 0.6 : kind === 'sling' ? 0.5 : 0.22);
        if (!now || kind !== 'stone' && Math.random() > some) continue; let j = -1; for (let q = 0; q < 6 && j < 0; q++) { const c = (Math.random() * foe.n) | 0; if (!foe.down[c]) j = c; } if (j < 0) continue;
        const x = foe.pos[j * 3], z = foe.pos[j * 3 + 2], dx = x - u.pos[i * 3], dz = z - u.pos[i * 3 + 2], d = Math.hypot(dx, dz), far = REACH[kind] * 1.15 * Math.random() ** 0.15, cut = d > far ? far / d : 1, miss = 5 + d * 0.05; loose(kind, u, i, { x: u.pos[i * 3] + dx * cut + (Math.random() - 0.5) * miss * 2, z: u.pos[i * 3 + 2] + dz * cut + (Math.random() - 0.5) * miss * 2 });
      }
    }
    while (volley < pila.length && pila[volley].at <= sec) { const { u, i, at } = pila[volley++]; if (sec - at > 0.3 || u.down[i] || u.gone) continue; const foe = foeOf(u, t); if (!foe) continue; let best = 130, j = -1; for (let q = 0; q < foe.n; q++) { if (foe.down[q]) continue; const d = Math.hypot(foe.pos[q * 3] - u.pos[i * 3], foe.pos[q * 3 + 2] - u.pos[i * 3 + 2]) + Math.random() * 25; if (d < best) { best = d; j = q; } } if (j >= 0) loose('javelin', u, i, { x: foe.pos[j * 3] + (Math.random() - 0.5) * 14, z: foe.pos[j * 3 + 2] + (Math.random() - 0.5) * 14 }); }
    for (const k in kinds) kinds[k].fly.count = 0; let lines = 0; const cam = camera.position;
    for (let k = air.length - 1; k >= 0; k--) {
      const a = air[k], m = mesh(a.kind), man = a.aim.u; a.k += dt / a.T; const x1 = man ? man.pos[a.aim.i * 3] : a.aim.x, z1 = man ? man.pos[a.aim.i * 3 + 2] : a.aim.z, y1 = man ? man.pos[a.aim.i * 3 + 1] + man.size[a.aim.i] * 0.62 : groundY(x1, z1), q = Math.min(1, a.k), x = lerp(a.x, x1, q), z = lerp(a.z, z1, q), y = lerp(a.y, y1, q) + a.arc * 4 * q * (1 - q);
      D.set((x1 - a.x), (y1 - a.y) + a.arc * 4 * (1 - 2 * q), (z1 - a.z)).normalize(); const away = Math.hypot(x - cam.x, y - cam.y, z - cam.z), big = a.h * clamp(away * 9 / tall / a.h, 1, 3);
      if (a.k >= 1) { air.splice(k, 1); if (a.kind === 'stone') { state.puff(x1, groundY(x1, z1) + 4, z1, { smoke: 0.2, life: 1.4, size: 42, rise: 10 }); continue; }
        if (man) { state.puff(x, y, z, { smoke: 0, life: 0.45, size: a.h * 0.9, rise: 2 }); if (a.kind === 'sling') continue; } const wet = B.land.water !== undefined && T.at(x1, z1) <= T.water; if (wet) { state.puff(x1, y1 + 1, z1, { smoke: 1, life: 0.5, size: a.h * 0.8, rise: 5 }); continue; } if (a.kind === 'sling') continue;
        put(m.stuck, m.next, x1, groundY(x1, z1) + (man ? a.h * 0.16 : -a.h * 0.07), z1, D.set(D.x, Math.min(D.y, -0.75), D.z).normalize(), a.h); m.next = (m.next + 1) % STUCK; m.n = Math.min(STUCK, m.n + 1); m.stuck.count = m.n; m.stuck.instanceMatrix.needsUpdate = true; continue; }
      if (a.kind === 'stone') D.set(Math.sin(a.spin + a.k * 9), Math.cos(a.spin + a.k * 9), 0.4).normalize(); put(m.fly, m.fly.count++, x, y, z, D, a.kind === 'sling' || a.kind === 'stone' ? a.h * Math.max(1, big / a.h * 0.8) : big);
      if (a.kind !== 'stone' && q > 0.05) put(streaks, lines++, x, y, z, D, Math.max(big, Math.min(away * 0.75 / tall, 4) / 0.012), Math.min(Math.max(big * 2.6, away * 16 / tall), q * a.arc * 6 + 4)); // never thinner than a line
    }
    for (const k in kinds) { kinds[k].fly.instanceMatrix.needsUpdate = true; kinds[k].fly.visible = kinds[k].fly.count > 0; } streaks.count = lines; streaks.visible = lines > 0; streaks.instanceMatrix.needsUpdate = true;
  }
  const waiting = [];
  // after a jump on the timeline: nothing is in the air
  function clear(sec) { air.length = waiting.length = 0; let a = 0, z = due.length; while (a < z) { const m = (a + z) >> 1; due[m].at <= sec ? a = m + 1 : z = m; } next = a; volley = pila.findIndex(q => q.at > sec); if (volley < 0) volley = pila.length; streaks.count = 0; streaks.visible = false; for (const k in kinds) { const m = kinds[k]; m.fly.count = 0; m.fly.visible = false; if (m.stuck) { m.stuck.count = m.n = m.next = 0; } } }
  return { step, clear, air, due };
};
}
