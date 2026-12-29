// The cinematic camera: while a battle plays it shows the whole field, flies down to the most important thing that happens, and pulls back again.
// The shots come from the battle file alone (tracks, fights, losses, breaches, bridges), so that every battle has them. viewer.js asks for a pose in every frame.
// No two close shots follow each other, so the whole battlefield is in the picture every few seconds. Times are seconds of play; `speed` stretches the shots.
window.makeCinema = ({ B, T, units, stateAt, clockAt, secAt, starts, total, groundY, mins, frame, breaks, holes, still }) => {
  const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, near = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180; // near: the short way from angle a to angle b
  const WIDE = 5.5, CLOSE = 8.5, OPEN = 6.5, tall = B.figure.height || 10, field = units.filter(u => u.d.kind !== 'cattle' && !u.d.marker), most = Math.max(1, ...field.map(u => u.d.men));
  const FAST = new Set(['horse', 'chariot', 'elephant', 'tank']), SIZE = { ship: 2, plane: 1.9, tank: 1.3, elephant: 1.2, gun: 1.1 };

  // ---------- what is there at a moment, from the tracks ----------
  const there = (u, t) => { if (t < u.from || t >= u.until) return null; const s = stateAt(u.track, t); return s[8] > 0.08 && Math.hypot(...T.world(s[1], s[2])) < T.half * 1.3 && Math.max(...T.world(s[1], s[2]).map(Math.abs)) < T.half ? s : null; };
  const fighting = (u, t) => u.fights.some(([a, b]) => t >= a && t < b);
  // the middle of the block; the track gives the middle of its front
  const middle = s => [s[1] - Math.sin(s[3] * RAD) * s[5] / 2, s[2] - Math.cos(s[3] * RAD) * s[5] / 2];
  const foeOf = (u, t) => { const s = there(u, t); if (!s) return null; const p = middle(s); let best = null, d = 1e9; for (const e of field) if (e.d.side !== u.d.side && (e.d.kind === 'plane') === (u.d.kind === 'plane')) { const q = there(e, t); if (!q) continue; const m = middle(q), g = Math.max(0, Math.hypot(m[0] - p[0], m[1] - p[1]) - (s[4] + q[4]) * 0.3); if (g < d) { d = g; best = e; } } return best && { e: best, gap: d }; };

  // ---------- things that happen at one place: walls that break, gates, bridges, ice ----------
  const events = [];
  for (const p of B.places || []) {
    const line = p.line, way = (r, f) => { let d = 1e9, a = null; if (line) for (let i = 1; i < line.length; i++) { const [x, y] = line[i - 1], [z, w] = line[i], l = Math.hypot(z - x, w - y) || 1, k = clamp(((r - x) * (z - x) + (f - y) * (w - y)) / l / l, 0, 1), g = Math.hypot(x + (z - x) * k - r, y + (w - y) * k - f); if (g < d) { d = g; a = Math.atan2(z - x, w - y) / RAD; } } return a; }; // the direction of the wall there
    for (const b of p.breaches || []) events.push({ t: mins(b.open || b.until || b.from), r: b.r, f: b.f, wall: way(b.r, b.f), worth: 3.4 });
    for (const c of p.crossings || []) if (c.from) events.push({ t: mins(c.from), r: c.r, f: c.f, wall: way(c.r, c.f), worth: 2.6, late: 3 });
  }
  for (const b of breaks) { const [r, f] = frame(b.x, b.z); events.push({ sec: b.sec, r, f, wall: null, worth: 3.6 }); }
  for (const l of B.land.lakes || []) if (l.breaks && l.line) events.push({ t: mins(l.breaks), r: l.line.reduce((a, q) => a + q[0], 0) / l.line.length, f: l.line.reduce((a, q) => a + q[1], 0) / l.line.length, wall: null, worth: 3.4, ice: true });
  for (const e of events) { e.sec ??= secAt(e.t); e.at = e.sec + (e.late || 0) * 0.5; } events.sort((p, q) => p.at - q.at);
  // a wall is worth a look only when somebody is close to it then
  const used = events.filter(e => e.ice || e.wall === null || field.some(u => { const s = there(u, clockAt(Math.min(total, e.sec + 2.5))); if (!s) return false; const dr = e.r - s[1], df = e.f - s[2], h = s[3] * RAD, x = Math.abs(dr * Math.cos(h) - df * Math.sin(h)), y = dr * Math.sin(h) + df * Math.cos(h); const m = e.late ? 60 : 200; return x < s[4] / 2 + m && y < m + 50 && y > -s[5] - m; })); events.length = 0; events.push(...used);

  // ---------- the plan ----------
  let shots = [], paced = 0;
  function plan(speed) {
    paced = speed; shots = []; const k = clamp(speed, 0.6, 5), seen = new Map(); let last = null;
    B.phases.forEach((p, i) => {
      const a = starts[i], b = a + p.play; let t = a, wide = !shots[shots.length - 1]?.wide; // a part that begins after a view of the whole field goes straight to the action
      while (b - t > 0.01) {
        let e = t + (wide ? t === 0 ? OPEN : WIDE : CLOSE) * k;
        if (wide && t > 0 && shots.length && !shots[shots.length - 1].wide && events.some(v => !seen.has(v) && v.at > t + 1.5 && v.at < Math.min(b, t + 7))) { wide = false; e = t + CLOSE * k; } // no time to pull back before it falls
        if (wide) { const ev = events.find(v => !seen.has(v) && v.at > t + 4 && v.at < Math.min(b, e + (CLOSE + WIDE) * k)); if (ev && (ev.at < e + 2 || ev.at > e + CLOSE * k - 1)) e = clamp(ev.at - 4.5, t + 2.8, t + 11 * k); } // a wall or a bridge that breaks belongs in a close shot
        let next = !wide; if (!wide) { const ev = events.find(v => !seen.has(v) && v.at >= e - 0.8 && v.at < Math.min(b - 1, e + 6.5)); if (ev && ev.at - 4.5 > t + 4) { e = ev.at - 4.5; next = false; } } // it falls soon: go there at once
        if (next !== wide && b - e < (wide ? CLOSE * 0.75 : WIDE * 0.6) * k) e = b; // no scrap at the end
        const s = { a: t, b: e, i, wide }; if (!wide) { const c = choose(t, e, last, seen, i); if (c) { Object.assign(s, c); last = c.u || null; if (c.u) seen.set(c.u, (seen.get(c.u) || 0) + 1); if (c.ev) for (const v of events) if (Math.abs(v.at - c.ev.at) < 5) seen.set(v, 1); } else s.wide = true; }
        const old = shots[shots.length - 1]; if (s.wide && old?.wide && old.i === i) old.b = e; else shots.push(s); t = e; wide = next;
      }
    });
  }
  function choose(a, b, last, seen, i) {
    let best = null, top = 0.55; const put = (worth, c) => { if (worth > top) { top = worth; best = c; } }, m = (a + b) / 2;
    for (const ev of events) if (ev.at > a + 1.2 && ev.at < b - 0.8 && !seen.has(ev)) put(ev.worth, { ev, kind: 'place' });
    for (const u of field) {
      const t0 = clockAt(a + 2), t1 = clockAt(m), t2 = clockAt(b - 0.5), s0 = there(u, t0), s1 = there(u, t1), s2 = there(u, t2); if (!s1 || !s2 && !s0) continue;
      const size = Math.sqrt(u.d.men / most) - (u.n < 6 && !u.d.duel && u.d.kind !== 'ship' ? 0.7 : 0), p0 = middle(s0 || s1), p2 = middle(s2 || s1), speed = Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) / (b - a), tired = (u === last ? 1 : 0) + 0.45 * (seen.get(u) || 0), fight = [t0, t1, t2].some(t => fighting(u, t)), fall = s0 && s2 ? (s0[8] - s2[8]) * size : 0;
      if (u.d.duel) { put(fight ? 5 : 2, { u, kind: 'pair', foe: foeOf(u, t1)?.e }); continue; }
      if (fight) { const g = foeOf(u, t1), begins = u.fights.some(([x]) => x > t0 && x < t2); if (g && g.gap < 700) { put(1.4 + size + Math.min(1, fall * 4) + (begins ? 0.8 : 0) + (FAST.has(u.d.kind) ? 0.35 : 0) - tired, { u, foe: g.e, kind: g.gap < 260 ? 'pair' : 'follow' }); continue; } put(1 + size * 0.6 - tired, { u, kind: 'follow' }); continue; }
      const flees = (s2 || s1)[9] >= 0.7 && speed > 8; put((flees ? 1.1 : 0.45) + size * 0.7 + Math.min(0.5, speed / 60) + (FAST.has(u.d.kind) && speed > 15 ? 0.3 : 0) + (u.d.kind === 'plane' ? -0.6 : 0) - tired, { u, kind: flees ? 'flee' : 'follow' });
    }
    return best;
  }

  // ---------- one shot: where the camera should be now ----------
  const towns = (B.places || []).filter(p => /^(town|city|camp|fort)$/.test(p.kind)).map(p => ({ at: T.world(p.r, p.f), rad: (p.built?.length ? Math.max(...p.built.map(h => Math.hypot(h.x - T.world(p.r, p.f)[0], h.z - T.world(p.r, p.f)[1]))) : p.radius || 160) + 40, high: p.kind === 'camp' ? 16 : 34 }));
  const lines = (B.places || []).filter(p => p.line && /^(wall|fort|palisade)$/.test(p.kind)).flatMap(p => { const L = p.line.map(q => T.world(q[0], q[1])); return L.slice(1).map((q, i) => ({ a: L[i], b: q, high: (p.height || 24) + 8 })); });
  const high = (x, z) => { let h = 6; for (const t of towns) if (Math.hypot(x - t.at[0], z - t.at[1]) < t.rad) h = Math.max(h, t.high); for (const { a, b, high: g } of lines) { const vx = b[0] - a[0], vz = b[1] - a[1], k = clamp(((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1), 0, 1); if (Math.hypot(a[0] + vx * k - x, a[1] + vz * k - z) < 22) h = Math.max(h, g); } return groundY(x, z) + h; };
  // the lowest tilt, from `tilt` upwards, at which no hill, house or wall stands between the camera and the place
  function clear(x, y, z, dist, turn, tilt) {
    const b = (B.frame.bearing + turn) * RAD;
    for (; tilt < 62; tilt += 4) { const c = Math.cos(tilt * RAD), s = Math.sin(tilt * RAD); let ok = true; for (let k = 0.16; k <= 1.001 && ok; k += 0.12) { const d = dist * k; if (y + s * d < high(x - Math.sin(b) * c * d, z + Math.cos(b) * c * d)) ok = false; } if (ok) break; }
    return tilt;
  }
  const men = (u, cap) => { const out = [], step = Math.max(1, Math.floor(u.n / cap)); for (let i = 0; i < u.n; i += step) if (!u.down[i]) out.push([u.pos[i * 3], u.pos[i * 3 + 1] + u.up, u.pos[i * 3 + 2]]); return out; };
  const mean = L => L.reduce((a, p) => [a[0] + p[0] / L.length, a[1] + p[1] / L.length, a[2] + p[2] / L.length], [0, 0, 0]);
  // where two units touch: the men of both who stand closest to each other, near the place looked at before
  function touch(u, e, old) {
    const A = men(u, 90), E = men(e, 90); if (!A.length || !E.length) return null; const L = [];
    for (const p of A) { let d = 1e9, q = null; for (const w of E) { const g = Math.hypot(p[0] - w[0], p[2] - w[2]); if (g < d) { d = g; q = w; } } L.push([d + (old ? Math.hypot(p[0] - old[0], p[2] - old[2]) * 0.35 : 0), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], d]); }
    L.sort((p, q) => p[0] - q[0]); const n = Math.max(1, Math.round(L.length * 0.12)), first = L[0][1], C = L.slice(0, n * 3).filter(l => Math.hypot(l[1][0] - first[0], l[1][2] - first[2]) < 160).slice(0, n); return { p: mean(C.map(l => l[1])), gap: L[0][2] };
  }
  // the men in the middle of a unit: a bent or split block may have nobody at its middle
  function crowd(u, old) { const A = men(u, 160); if (!A.length) return null; const m = old || [u.mid.x, 0, u.mid.z]; A.sort((p, q) => Math.hypot(p[0] - m[0], p[2] - m[2]) - Math.hypot(q[0] - m[0], q[2] - m[2])); return mean(A.slice(0, Math.max(3, Math.round(A.length * 0.15)))); }

  let narrow = 1, now = null, live = null, from = null, blend = 1, took = 1, look = 0, was = -1;
  function begin(s) {
    const c = B.phases[s.i].camera, base = c.turn, t = clockAt((s.a + s.b) / 2), pick = L => L.reduce((p, q) => Math.abs(near(base, q)) < Math.abs(near(base, p)) ? q : p); live = { s, base, turn: base, sign: s.a * 7 % 2 < 1 ? 1 : -1 };
    if (s.wide) {
      let at = []; for (const q of [s.a, s.b - 0.05]) for (const u of field) { const w = there(u, clockAt(q)); if (w) { const [r, f] = middle(w); at.push({ r, f, men: u.d.men, half: Math.min(500, w[4] / 2) }); } }
      if (!at.length) at = [{ r: c.r, f: c.f, men: 1, half: c.dist / 4 }]; const box = L => [Math.min(...L.map(p => p.r - p.half)), Math.max(...L.map(p => p.r + p.half)), Math.min(...L.map(p => p.f - p.half * 0.5)), Math.max(...L.map(p => p.f + p.half * 0.5))], wide = L => { const [a, b, e, g] = box(L); return Math.max(b - a, (g - e) * 1.15); }, all = at.reduce((a, p) => a + p.men, 0);
      for (let n = 0, out = 0; n < 6 && at.length > 3; n++) { const W = wide(at); let j = -1, less = W * 0.86; at.forEach((p, i) => { if (out + p.men > all * 0.12) return; const w = wide(at.filter((_, k) => k !== i)); if (w < less) { less = w; j = i; } }); if (j < 0) break; out += at[j].men; at.splice(j, 1); } // a small party far away does not make everything else tiny
      const [r0, r1, f0, f1] = box(at), a = base * RAD, across = Math.abs(Math.cos(a)) * (r1 - r0) + Math.abs(Math.sin(a)) * (f1 - f0), deep = Math.abs(Math.sin(a)) * (r1 - r0) + Math.abs(Math.cos(a)) * (f1 - f0);
      Object.assign(live, { r: (r0 + r1) / 2, f: (f0 + f1) / 2, dist: clamp(Math.max(across * 0.95, deep * 0.9) + 300, 900, 11000), tilt: 32 });
      live.r -= Math.sin(a) * deep * 0.08; live.f -= Math.cos(a) * deep * 0.08; return;
    }
    const big = s.u ? Math.max(1, SIZE[s.u.d.kind] || 1, s.foe ? (SIZE[s.foe.d.kind] || 1) * 0.8 : 1) : 1.25; live.dist = clamp(tall * 27 * big * (s.u?.d.duel ? 0.5 : 1), 130, 1300); live.tilt = s.kind === 'place' ? 22 : 15;
    if (s.ev) { live.turn = s.ev.wall === null ? base : pick([90, 270].flatMap(q => [-35, 35].map(d => s.ev.wall + q + d))); return; }
    const w = there(s.u, t), p = w && middle(w), g = s.foe && there(s.foe, t), q = g && middle(g), a = there(s.u, clockAt(s.a + 1)) || w, b = there(s.u, clockAt(s.b - 0.3)) || w, go = Math.hypot(b[1] - a[1], b[2] - a[2]) > 25 ? Math.atan2(b[1] - a[1], b[2] - a[2]) / RAD : w[3];
    if (s.kind === 'pair' && q) { const l = Math.atan2(q[0] - p[0], q[1] - p[1]) / RAD; live.turn = pick([l + 58, l - 58, l + 122, l - 122]); }
    else live.turn = pick(s.kind === 'flee' ? [go + 145, go - 145] : [go + 38, go - 38, go + 142, go - 142]);
  }
  function aimAt(s, sec, dt) {          // the pose of the shot now
    const k = clamp((sec - s.a) / (s.b - s.a), 0, 1), drift = still ? 0.5 : k;
    if (s.wide) { const [x, z] = T.world(live.r, live.f), y = groundY(x, z), turn = live.turn + live.sign * (drift - 0.5) * 9; live.up ??= clear(x, y + 20, z, live.dist, turn, live.tilt); return { x, y, z, dist: live.dist * (1.04 - 0.08 * drift), turn, tilt: live.up }; }
    look -= dt; if (!live.p || look <= 0 || !dt) {
      look = 0.25; let p = null;
      if (s.ev) { const h = s.ev.ice && holes().filter(q => q.sec < sec + 3), [x, z] = h?.length ? [h.reduce((a, q) => a + q.x, 0) / h.length, h.reduce((a, q) => a + q.z, 0) / h.length] : T.world(s.ev.r, s.ev.f); p = [x, groundY(x, z) + 8, z]; }
      else { const hit = s.foe && !s.foe.gone && s.kind === 'pair' && s.u.d.kind !== 'plane' && touch(s.u, s.foe, live.want); p = hit && hit.gap < 260 ? hit.p : crowd(s.u, null); live.room = hit && hit.gap < 260 ? Math.max(1, (hit.gap * 1.7 + 60) / live.dist) : 1; 
        if (p && s.u.n > 1) { const A = men(s.u, 160).map(q => Math.hypot(q[0] - p[0], q[2] - p[2])).sort((a, b) => a - b); if (A.length) live.room = Math.max(live.room, Math.min(2.3, A[Math.min(A.length - 1, Math.ceil(Math.min(9, s.u.n * 0.6)) - 1)] * 2.1 / live.dist)); } // guns, ships and planes stand far apart: at least a handful of them
        live.more ??= live.room; if (p) p = [p[0], p[1] + tall * 0.4, p[2]]; }
      if (p) live.want = p; live.want ||= live.p || [T.world(0, 0)[0], groundY(...T.world(0, 0)), T.world(0, 0)[1]]; if (!live.p) live.p = [...live.want];
      const [x, y, z] = live.want; live.need = clear(x, y, z, live.dist, live.turn, live.tilt); live.up ??= live.need;
    }
    live.more ??= 1; const far = Math.hypot(live.want[0] - live.p[0], live.want[2] - live.p[2]), q = Math.min(1 - Math.exp(-dt * 2.2), dt * live.dist * live.more * 0.6 / (far || 1)); for (let i = 0; i < 3; i++) live.p[i] = mix(live.p[i], live.want[i], q); live.more = mix(live.more ?? 1, live.room ?? 1, q); live.up = mix(live.up, live.need, 1 - Math.exp(-dt * 1.2));
    return { x: live.p[0], y: live.p[1], z: live.p[2], dist: live.dist * live.more / narrow * (1.22 - 0.38 * drift), turn: live.turn + live.sign * (drift - 0.5) * 14, tilt: live.up };
  }
  return {
    get shots() { return shots; }, get now() { return now; }, plan, events,
    stop() { now = null; },             // the next pose starts from wherever the camera is then
    // `here` is the pose of the camera now; dt is the time that really passed, `run` whether the battle plays
    pose(sec, dt, speed, here, fit = 1) {
      narrow = fit ** 0.55; // a tall picture shows less width, but close shots need not go so far back for that
      if (speed !== paced) { plan(speed); now = null; }
      const s = shots.find(q => sec < q.b) || shots[shots.length - 1], jump = Math.abs(sec - was) > 1.5 + dt * speed * 2; was = sec;
      if (s !== now || jump) { now = s; begin(s); from = here; blend = still ? 1 : 0; const first = aimAt(s, sec, 0); took = clamp(1.7 + Math.abs(Math.log(first.dist / here.dist)) * 0.55 + Math.hypot(first.x - here.x, first.z - here.z) / 4000, 2, 3.4); }
      const g = aimAt(s, sec, dt); if (blend >= 1) return g;
      blend = Math.min(1, blend + dt / took); const k = blend * blend * blend * (blend * (blend * 6 - 15) + 10), dist = Math.exp(mix(Math.log(from.dist), Math.log(g.dist), k)), w = Math.abs(from.dist / g.dist - 1) > 0.15 ? (from.dist - dist) / (from.dist - g.dist) : k; // the place slides as far as the zoom has gone, so that nothing rushes past close to the ground
      const hop = clamp(Math.hypot(g.x - from.x, g.z - from.z) / Math.max(from.dist, g.dist) - 0.6, 0, 3) * Math.sin(Math.PI * k); // from one close shot to another: over the field in an arch
      return { x: mix(from.x, g.x, w), y: mix(from.y, g.y, w), z: mix(from.z, g.z, w), dist: dist * (1 + hop), turn: from.turn + near(from.turn, g.turn) * k, tilt: mix(from.tilt, g.tilt, k) };
    },
  };
};
