// The battle as a flat plan: every unit is a group of equal blocks, and each block stands for the same number of men. Used full size (2D) and as the small overview beside the 3D view.
// Everything is drawn in the battle frame: r to the right, f up the page.
{
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
window.makePlan = ({ B, T, units, mins, stateAt, clockAt, march, losses, photo, walls, inSea }) => {
  const turn = B.frame.bearing * RAD, sn = Math.sin(turn), cs = Math.cos(turn), L = B.land;
  const frame = (x, z) => [x * cs + z * sn, x * sn - z * cs]; // world to battle frame
  const ground = window.makeRelief({ B, T, sn, cs, photo });
  // One block is a round number of men. Guns, ships and the like count separately, in their own round number.
  const sort = u => ['gun', 'ship', 'tank', 'plane', 'elephant', 'cattle', 'chariot'].includes(u.d.kind) ? u.d.kind : 'men', sum = {}; for (const u of [...units].sort((a, b) => (sort(b) === 'men') - (sort(a) === 'men'))) sum[sort(u)] = (sum[sort(u)] || 0) + u.d.men;
  const all = Object.values(sum).reduce((a, b) => a + b, 0), round = v => { const e = 10 ** Math.floor(Math.log10(Math.max(1, v))); return Math.max(1, [1, 2, 5, 10].find(m => m * e >= v * 0.75) * e); };
  const worth = Object.fromEntries(Object.entries(sum).map(([s, n]) => [s, round(n / (n > all / 2 ? 100 : 15))])), blocks = u => Math.max(1, Math.round(u.d.men / worth[sort(u)]));
  const cell = (() => { const t = mins(B.phases[Math.min(1, B.phases.length - 1)].end), a = units.map(u => { const s = stateAt(u.track, t); return Math.sqrt(s[4] * s[5] / blocks(u) / 0.7); }).sort((x, y) => x - y); return clamp(a[a.length >> 1], 25, 260); })(); // metres of front for one block

  const line = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); };

  const quad = (x, z, w, d, turn, P) => { const c = Math.cos(turn), s = Math.sin(turn); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * w / 2, v = b * d / 2; return P(frame(x + u * c + v * s, z - u * s + v * c)); }); };

  // ---- weather on the paper. air is what weather.js gives for this moment, plus night (0 to 1)
  const chance = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const cloud = tint => { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [at, q] of [[0, 0.95], [0.45, 0.6], [1, 0]]) a.addColorStop(at, `rgba(${tint},${q})`); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return c; };
  const SMOKE = cloud('246,246,243'), FOG = cloud('236,239,240'), DUST = cloud('226,200,150'), DIRT = cloud('92,74,54'), SOOT = cloud('48,43,40'), GAS = cloud('176,186,74');
  const wash = (g, W, H, color, amount, mode = 'multiply') => { if (amount < 0.01) return; g.globalCompositeOperation = mode; g.globalAlpha = Math.min(1, amount); g.fillStyle = color; g.fillRect(0, 0, W, H); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; };
  const wind = (([x, z]) => frame(x, -z))(B.wind || [6, 4]), gust = Math.hypot(...wind) || 1; // where the wind blows, in the battle frame
  function mistOver(g, W, H, view, amount, sprite, now) { // banks of fog or dust that lie on the ground and drift
    const size = 1100, [r0, f0] = [view.r - W / 2 / view.k, view.f - H / 2 / view.k], step = Math.max(size, W / view.k / 7), move = now * 14, big = step * 2.3 * view.k;
    const ox = wind[0] / gust * move, oy = wind[1] / gust * move; g.globalAlpha = amount;
    for (let i = Math.floor((r0 - ox) / step) - 1; i * step + ox < r0 + W / view.k + step; i++) for (let j = Math.floor((f0 - oy) / step) - 1; j * step + oy < f0 + H / view.k + step; j++) {
      const h = chance(i * 13.7 + j * 71.3); if (h < 0.3) continue; const x = W / 2 + ((i + chance(i + j * 9)) * step + ox - view.r) * view.k, y = H / 2 - ((j + chance(j + i * 5)) * step + oy - view.f) * view.k; g.drawImage(sprite, x - big / 2, y - big / 3, big, big * 0.66);
    }
    g.globalAlpha = 1;
  }
  function falling(g, W, H, air, now) {  // rain and snow, thin enough to read the blocks through
    if (air.rain > 0.02) {
      const n = Math.round(air.rain * W * H / 2600), lean = clamp(wind[0] / gust, -1, 1) * 5; g.beginPath();
      for (let i = 0; i < n; i++) { const v = 420 + 160 * chance(i + 0.3), y = (chance(i * 1.7) * (H + 30) + now * v) % (H + 30) - 15, x = (chance(i * 2.9) * W + lean * y / 14 + W) % W; g.moveTo(x, y); g.lineTo(x + lean, y + 13); }
      g.strokeStyle = air.night > 0.5 ? '#c9d8ea' : '#3f5a70'; g.globalAlpha = 0.34; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
    }
    if (air.snow > 0.02) {
      const n = Math.round(air.snow * W * H / 2000); g.beginPath();
      for (let i = 0; i < n; i++) { const v = 26 + 22 * chance(i + 0.3), y = (chance(i * 1.7) * (H + 10) + now * v) % (H + 10) - 5, x = (chance(i * 2.9) * W + 9 * Math.sin(now * 0.9 + i) + now * 8 * wind[0] / gust + 1e4 * W) % W, r = 1.2 + chance(i * 5.1) * 1.5; g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); }
      g.fillStyle = '#fff'; g.globalAlpha = 0.95; g.fill(); g.strokeStyle = '#7d93a8'; g.lineWidth = 0.5; g.globalAlpha = 0.6; g.stroke(); g.globalAlpha = 1;
    }
  }

  // ---- what flies between the armies. Every shot follows from the playback second alone, so a jump on the timeline shows the right moment.
  // every: seconds between two shots of one shooter; fly: part of that time in the air; reach: metres; apart: pixels of front for one shooter; arc: how high it is drawn
  const SHOTS = { arrow: { every: 1.7, fly: 0.62, reach: 420, apart: 9, arc: 0.16 }, javelin: { every: 2, fly: 0.35, reach: 130, apart: 12, arc: 0.12 }, sling: { every: 1.6, fly: 0.45, reach: 260, apart: 11, arc: 0.1 }, stone: { every: 4, fly: 0.45, reach: 700, apart: 22, arc: 0.2 },
    shot: { every: 2.4, fly: 0.12, reach: 260, apart: 10, arc: 0 }, bullet: { every: 1.5, fly: 0.12, reach: 700, apart: 11, arc: 0 }, shell: { every: 3, fly: 0.24, reach: 1800, apart: 12, arc: 0.05 }, bomb: { every: 2.2, fly: 0, reach: 900, apart: 20, arc: 0 } };
  const arms = losses.arms; // strike.js
  function shooting(g, here, k, t, now, night, Pt, sec) {
    const z0 = () => clamp(Math.sqrt(k / 0.14), 0.75, 1.7);
    const z = clamp(Math.sqrt(k / 0.14), 0.75, 1.7), px = Math.max(2 / k, 1), blow = [wind[0] / gust, -wind[1] / gust], puff = (sprite, x, y, r, a) => { g.globalAlpha = a; g.drawImage(sprite, x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };
    const P0 = Pt, hit = [0, 0, 0], shades = [], landed = [], flying = [], stones = [], tracers = [], flashes = [];
    for (const p of B.places) if (p.fires?.length) { const [cx, cz] = p.stand, grow = Math.max(1, 30 / (k * (p.size || (p.kind === 'city' ? 840 : 230)))), every = Math.ceil(p.fires.length / 12); p.fires.forEach(([x, , z], i) => { if (i % every) return; const [a, b] = Pt(frame(cx + (x - cx) * grow, cz + (z - cz) * grow)), q = (now / 2.6 + chance(i * 3.1)) % 1; puff(SOOT, a + blow[0] * q * 26 * z0(), b + blow[1] * q * 26 * z0() - q * 8, (6 + 13 * Math.sqrt(q)) * z0(), 0.75 * (1 - q)); flashes.push([a + chance(i) * 3, b, (2.2 + Math.sin(now * 9 + i)) * z0()]); }); } // burning houses
    for (const e of B.effects || []) { if (t < e.t0 || t >= e.t1) continue; // events of the battle file, in the same places as in 3D
      const w = e.width || 300, d = e.depth || w / 3, turn = (e.face || 0) * RAD, ahead = [Math.sin(turn), Math.cos(turn)], many = clamp(Math.round(w * k / 16), 4, 14), spread = (i, j) => [e.r + (chance(i * 3.7 + 1) - 0.5) * w, e.f + (chance(i * 5.3 + j) - 0.5) * d];
      if (e.kind === 'jets') { const to = e.to || [e.r + ahead[0] * 90, e.f + ahead[1] * 90], [a, b] = Pt([e.r, e.f]), [c, y] = Pt(to), n = e.count || 4; puff(DIRT, c, y, 14 * z0(), 1.2); g.strokeStyle = '#ffffffd0'; g.lineWidth = 1.4; g.setLineDash([4, 3]); g.lineDashOffset = -now * 18; g.beginPath(); for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 3.5; g.moveTo(a + o, b); g.lineTo(c + o * 1.6, y); } g.stroke(); g.setLineDash([]); for (let i = 0; i < 4; i++) puff(SMOKE, c + (chance(i) - 0.5) * 16, y + (chance(i + 9) - 0.5) * 12, (6 + 6 * ((now + i / 4) % 1)) * z0(), 0.8); }
      if (e.kind === 'smoke') for (let i = 0; i < many * 2; i++) { const [a, b] = Pt(spread(i, 2)), v = (now / 7 + chance(i * 3.1)) % 1; puff(SMOKE, a + blow[0] * v * 20, b + blow[1] * v * 20, Math.max(16 * z0(), w * k / 8) * (0.7 + v * 0.6), 1.6 * Math.sin(v * Math.PI)); }
      if (e.kind === 'gas' || e.kind === 'fire' || e.kind === 'steam') for (let i = 0; i < many; i++) { const [a, b] = Pt(spread(i, 2)), q = (now / (e.kind === 'gas' ? 6 : 3) + chance(i * 3.1)) % 1; if (e.kind === 'fire') flashes.push([a, b, (2 + Math.sin(now * 9 + i)) * z0()]); puff(e.kind === 'gas' ? GAS : SMOKE, a + blow[0] * q * 22 * z0(), b + blow[1] * q * 22 * z0(), (e.kind === 'gas' ? Math.max(14 * z0(), w * k / many * 0.75) : (e.kind === 'steam' ? 4 : 8) * z0()) * (0.7 + q), (e.kind === 'gas' ? 0.7 : 0.8) * Math.sin(Math.PI * Math.min(1, q + 0.15))); }
      else if (e.kind === 'flame') { const n = e.count || 4; for (let i = 0; i < n; i++) { const [a, b] = Pt([e.r + ((i + 0.5) / n - 0.5) * w, e.f]), [c, g2] = Pt([e.r + ((i + 0.5) / n - 0.5) * w + ahead[0] * 60, e.f + ahead[1] * 60]), m = Math.hypot(c - a, g2 - b) || 1, l = Math.max(12, m); for (let j = 1; j < 4; j++) flashes.push([a + (c - a) / m * l * j / 3, b + (g2 - b) / m * l * j / 3, (1.2 + j * 0.8 + Math.sin(now * 12 + i + j) * 0.5) * z0()]); } }
      else if (e.kind === 'mine') { const [a, b] = Pt([e.r, e.f]), q = clamp((t - e.t0) / (e.t1 - e.t0), 0, 1), big = 34 * z0(); if (q < 0.15) flashes.push([a, b, big * 0.4]); for (let i = 0; i < 9; i++) puff(i % 2 ? DIRT : SOOT, a + Math.cos(i * 0.7) * big * Math.sqrt(q) * 0.6, b + Math.sin(i * 0.7) * big * Math.sqrt(q) * 0.6, big * (0.4 + Math.sqrt(q) * 0.7), 0.9 * (1 - q)); }
      else if (e.kind === 'searchlights' && night > 0.25) { const n = e.count || 9, reach = e.reach || 1500; for (let i = 0; i < n; i++) { const r = e.r + ((i + 0.5) / n - 0.5) * (e.width || 1500), [a, b] = Pt([r, e.f]), v = turn + (chance(i + 7) - 0.5) * 0.35, end = o => Pt([r + Math.sin(v + o) * reach, e.f + Math.cos(v + o) * reach]), [c1, d1] = end(-0.07), [c2, d2] = end(0.07), m = end(0), shade = g.createLinearGradient(a, b, m[0], m[1]); shade.addColorStop(0, '#fff8d8b0'); shade.addColorStop(1, '#fff8d800'); g.fillStyle = shade; g.beginPath(); g.moveTo(a, b); g.lineTo(c1, d1); g.lineTo(c2, d2); g.fill(); } }
      else if (e.kind === 'firepots') for (let i = 0; i < 6; i++) { const run = now / 2.4 + chance(i * 1.9), v = run % 1, j = Math.floor(run) % 97, a = Pt(spread(i + j * 3, 1)), to = e.to || [e.r + ahead[0] * 300, e.f + ahead[1] * 300], b = Pt([to[0] + (chance(i + j) - 0.5) * w * 0.8, to[1] + (chance(i * 2 + j) - 0.5) * w * 0.2]); if (v < 0.7) flashes.push([a[0] + (b[0] - a[0]) * v / 0.7, a[1] + (b[1] - a[1]) * v / 0.7 - Math.sin(v / 0.7 * Math.PI) * 14, 1.5 * z0()]); else puff(SOOT, ...b, 8 * z0(), (1 - v) * 2.8); }
      else if (e.kind === 'rockets') for (let i = 0; i < 9; i++) { const run = now / 2.2 + chance(i * 1.9), p = run % 1, j = Math.floor(run) % 97, [r, f] = spread(i + j * 3, 1), to = e.to || [r + ahead[0] * 900, f + ahead[1] * 900], a = Pt([r, f]), b = Pt([to[0] + (chance(i + j) - 0.5) * w, to[1] + (chance(i * 2 + j) - 0.5) * w]), far = Math.hypot(b[0] - a[0], b[1] - a[1]), high = v => [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v - Math.sin(v * Math.PI) * far * 0.18]; if (p < 0.75) { const v = p / 0.75; tracers.push([...high(Math.max(0, v - 0.08)), ...high(v)]); flashes.push([...high(v), 1.6 * z0()]); } else puff(DIRT, ...b, 9 * z0(), (1 - p) * 3.2); }
    }
    for (const h of here) {
      const { u, s } = h, busy = Math.max(0, ...u.fights.map(([a, b]) => clamp(Math.min(t - a, b - t) / 2 + 0.5, 0, 1))); if (busy < 0.3 || !arms.get(u).length || u.lost && !u.lost.some((v, i) => (v > t || t >= u.back[i]) && u.died[i] > t)) continue;
      const seed = u.d.id.length * 31 + u.d.men + (u.d.track[0][1] | 0) % 97, foes = here.filter(o => o.u.d.side !== u.d.side).map(o => [Math.hypot(o.s[1] - s[1], o.s[2] - s[2]) - (o.wide + h.wide) / 4, o]).sort((a, b) => a[0] - b[0]), foe = foes[0]?.[1];
      for (const [kind, part] of arms.get(u)) {
        const slow = kind === 'shell' ? B.pace?.[0] || 1 : kind === 'shot' ? B.pace?.[1] || 1 : 1, S = slow === 1 ? SHOTS[kind] : { ...SHOTS[kind], every: SHOTS[kind].every * slow, fly: SHOTS[kind].fly / slow }, n = clamp(Math.round(h.wide * k / S.apart * part * Math.min(1, s[8] + 0.2) * busy), 1, kind === 'shell' || kind === 'stone' || kind === 'bomb' ? Math.max(2, Math.min(10, h.n)) : 34);
        for (let i = 0; i < n; i++) {
          const run = now / S.every + chance(seed + i * 3.3), turnNo = Math.floor(run), p = run - turnNo, q = seed + i * 17.1 + (turnNo % 997) * 5.7, x = (i + 0.2 + 0.6 * chance(q)) / n * 2 - 1, air = u.how.up && h.one, o = air && h.one[i % h.one.length], late = kind === 'bomb' ? sec - (p - S.fly) * S.every : 0, a = !air ? h.at(x * h.wide / 2, h.bend(x, 0) + px) : kind === 'bomb' ? P0(march.fly(u, o.a, o.b, i % h.one.length % Math.min(3, h.one.length), Math.min(3, h.one.length), late, hit)) : P0([o.r, o.f]); if (air && kind === 'bomb' && hit[2] < 0.6) continue;
          // aim at the nearest part of the nearest enemy, or straight ahead when nobody is in reach
          let b = null; if (air) { const m = kind === 'bomb' ? [(chance(q + 3) - 0.5) * 160, (chance(q + 4) - 0.5) * 160 + 40] : [Math.sin(o.face * RAD) * S.reach * 0.5, Math.cos(o.face * RAD) * S.reach * 0.5]; b = P0(kind === 'bomb' ? [hit[0] + m[0], hit[1] + m[1]] : [o.r + m[0], o.f + m[1]]); } else if (foe) { let best = 1e9; for (let j = -2; j <= 2; j++) { const v = clamp(j * 0.45 + (chance(q + 1) - 0.5) * 0.3, -1, 1), c = foe.at(v * foe.wide / 2, foe.bend(v, 0.15 + 0.7 * chance(q + 2))), d = Math.hypot(c[0] - a[0], c[1] - a[1]); if (d < best) { best = d; b = c; } } if (best > S.reach * k * 1.6) b = null; }
          if (!b) b = h.at(x * h.wide / 2 + (chance(q + 3) - 0.5) * S.reach * 0.1, h.bend(x, 0) + S.reach * (0.7 + 0.25 * chance(q + 4)));
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 8 && SHOTS[kind].reach > 200) { const e = chance(q + 5) * 6.28; b = [a[0] + 7 * Math.cos(e), a[1] + 7 * Math.sin(e)]; } // at close quarters only the smoke shows
          const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy), w = p / S.fly;
          if (kind === 'shot' || kind === 'bullet' || kind === 'shell') { // flash, smoke drifting off, and the ball
            const big = kind === 'shell' ? 1.7 : kind === 'shot' ? 1 : 0.6, ux = dx / (far || 1), uy = dy / (far || 1), out = (3 + 5 * p) * big * z;
            puff(SMOKE, a[0] + ux * out + blow[0] * p * 9 * z, a[1] + uy * out + blow[1] * p * 9 * z, (5 + 9 * Math.sqrt(p)) * big * z, Math.min(1, 1.7 * (1 - p)) * (1 - night * 0.45));
            if (p * slow < 0.09) flashes.push([a[0] + ux * 3 * big * z, a[1] + uy * 3 * big * z, 2.6 * big * z]);
            if (w < 1 && far > 10) { if (kind === 'shell') stones.push([a[0] + dx * w, a[1] + dy * w - Math.sin(w * Math.PI) * far * S.arc, 1.9 * z]); else { const e = Math.min(1, w + 7 / far); tracers.push([a[0] + dx * w, a[1] + dy * w, a[0] + dx * e, a[1] + dy * e]); } }
          } else if (w < 1 && S.fly) {
            if (far < 12) continue; // hand to hand: nothing flies
            const high = v => [a[0] + dx * v, a[1] + dy * v - Math.sin(v * Math.PI) * far * S.arc], c = high(w);
            if (kind === 'stone' || kind === 'sling') stones.push([...c, (kind === 'stone' ? 2.6 : 1.3) * z]); else { const e = high(w + 0.02), m = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, l = (kind === 'arrow' ? 10 : 12) * z; flying.push([c[0], c[1], c[0] - (e[0] - c[0]) / m * l, c[1] - (e[1] - c[1]) / m * l, kind]); shades.push([a[0] + dx * w, a[1] + dy * w, a[0] + dx * w - dx / far * l * 0.8, a[1] + dy * w - dy / far * l * 0.8]); }
          }
          if ((kind === 'arrow' || kind === 'javelin') && w >= 1 && far >= 12) landed.push([b[0], b[1], b[0] - dx / far * 4 * z, b[1] - dy / far * 4 * z - 3.5 * z, 1 - (p - S.fly) / (1 - S.fly)]); // stuck in the ground for a while
          if (kind === 'shell' || kind === 'stone' || kind === 'bomb') { const e = (p - S.fly) / 0.4; if (e > 0 && e < 1 && far > 10) { puff(DIRT, b[0], b[1], (5 + 9 * Math.sqrt(e)) * z, 0.85 * (1 - e)); if (kind !== 'stone' && e < 0.2) flashes.push([b[0], b[1], 3.4 * z]); } }
        }
      }
    }
    const strokes = (list, color, width) => { g.beginPath(); for (const [a, b, c, d] of list) { g.moveTo(a, b); g.lineTo(c, d); } g.strokeStyle = color; g.lineWidth = width; g.stroke(); }, dots = (list, color, more) => { g.beginPath(); for (const [x, y, r] of list) { g.moveTo(x + r + more, y); g.arc(x, y, r + more, 0, 7); } g.fillStyle = color; g.fill(); };
    strokes(shades, '#00000030', 1.4); for (const q of landed) { g.globalAlpha = 0.75 * q[4]; strokes([q], '#3a2a1c', 1.2); g.globalAlpha = 1; }
    if (flying.length) { // arrows and javelins: a light edge, the shaft, the iron point and the feathers
      strokes(flying, '#ffffffd0', 3.2); strokes(flying, '#4a3220', 1.5); const heads = [], vanes = []; for (const [a, b, c, d, kind] of flying) { const m = Math.hypot(a - c, b - d) || 1, x = (a - c) / m, y = (b - d) / m, e = 3.4 * z, f = 1.7 * z; heads.push([a + x * e, b + y * e, a - y * f, b + x * f, a + y * f, b - x * f]); if (kind === 'arrow') for (const q of [0.4, 2]) for (const v of [-1, 1]) vanes.push([c + x * (q + 1.8) * z, d + y * (q + 1.8) * z, c + x * q * z - y * v * 1.9 * z, d + y * q * z + x * v * 1.9 * z]); }
      g.beginPath(); for (const [a, b, c, d, e, f] of heads) { g.moveTo(a, b); g.lineTo(c, d); g.lineTo(e, f); g.closePath(); } g.strokeStyle = '#ffffffd0'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = '#20262b'; g.fill(); strokes(vanes, '#c23a2c', 1.2);
    } strokes(tracers, '#fff3c4', 2); strokes(tracers, '#a8641c', 0.8); dots(stones, '#ffffffc0', 1); dots(stones, '#241b14', 0); dots(flashes, '#ff9a2ecc', 1.2); dots(flashes, '#fff2b0', -0.4);
  }

  // view: { r, f, k } is the middle of the picture and pixels per metre. small: the overview, without details.
  // air: the weather and light now. now: the playback second, which moves rain and shots.
  // the outline round a group of points
  const hull = pts => { const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = l => { const o = []; for (const q of l) { while (o.length > 1 && (o.at(-1)[0] - o.at(-2)[0]) * (q[1] - o.at(-2)[1]) - (o.at(-1)[1] - o.at(-2)[1]) * (q[0] - o.at(-2)[0]) <= 0) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(p), ...half(p.reverse())]; };
  // every block goes its own way (march.js). When a unit forms up with more or fewer files, its blocks walk to their new places
  const herd = [], corner = {}, kept = new Map(); let lastSec = -9;
  // blocks do not go through a wall either: they go round to the breach or gate and squeeze through it, with the rules of walls.js
  const ways = walls?.any ? window.makeWalls({ B, T, mins, stateAt, inSea }) : null, C = [];
  let now2 = 0, lastWalk = 0; const line2 = new Map(), Q = [0, 0];
  const queue = (st, pad) => { if (!st.o || st.at !== 1) { st.rank = 0; return; } const n = line2.get(st.o) || 0, many = Math.max(1, Math.min(st.o.lanes.length, Math.floor(st.o.half / pad))); line2.set(st.o, n + 1); st.lane = n % many; st.rank = (n / many) | 0; }; // waiting blocks stand in rows before the opening
  const clear = (st, pad, t) => { Q[0] = st.x; Q[1] = st.z; if (st.on || st.o && st.at > 1) return Q; for (const W of ways.walls) { if (t < W.t0 || t >= W.t1 || Q[0] < W.x0 - pad || Q[0] > W.x1 + pad || Q[1] < W.z0 - pad || Q[1] > W.z1 + pad) continue; const n = ways.nearest(W, ...Q); if (n.d < pad && !W.holes.some(o => ways.open(o, t) && Math.abs(o.s - n.s) < o.half)) ways.place(W, n.s, n.side * pad, Q); } return Q; }; // a block does not lie across a wall
  function walled(h, K, sec, dt, on) {
    const { u, size } = h, pace = u.pace || 62, pad = size * 0.4, top = u.walk.filter(q => q.top); if (!on || !K.walk || K.walk.length !== K.one.length || K.lastWalk !== lastWalk) {
      const top1 = top.length > u.n / 2 ? top[0].top : null, now = h.s, rad = now[3] * RAD, sn = Math.sin(rad), cs = Math.cos(rad), rel = K.one.map(o => { const x = o.r + o.pr + o.er - now[1], y = o.f + o.pf + o.ef - now[2]; return [x * cs - y * sn, x * sn + y * cs]; });
      K.walk = rel.map((_, i) => ({ x: 0, z: 0, lift: 0, slow: 1, squeeze: 1, top: top1, a: chance(i * 3.7 + 1), b: chance(i * 5.3 + 2) })); let first = true;
      for (let q = 14; q >= 1; q--) { const t = clockAt(Math.max(0, sec - q)); if (t < u.from || t >= u.until) continue; stateAt(u.track, t, C); const e = C[3] * RAD, a = Math.sin(e), c = Math.cos(e); line2.clear(); K.walk.forEach((st, i) => { const [x, y] = rel[i], [wx, wz] = T.world(C[1] + x * c + y * a, C[2] - x * a + y * c); if (first) { st.x = wx; st.z = wz; } else queue(st, pad), ways.step(st, wx, wz, t, sec - q, 1, pace, st.a, st.b, pad); }); first = false; }
      if (first) K.walk.forEach((st, i) => { const o = K.one[i]; [st.x, st.z] = T.world(o.r + o.pr + o.er, o.f + o.pf + o.ef); });
    }
    K.one.forEach((o, i) => { const st = K.walk[i], [x, z] = T.world(o.r + o.pr + o.er, o.f + o.pf + o.ef); queue(st, pad); ways.step(st, x, z, now2, sec, Math.max(dt, 0), pace, st.a, st.b, pad); const [r, f] = frame(...clear(st, pad, now2)), tight = st.o && ways.nearest(st.o.W, st.x, st.z).d < size * 0.9 ? clamp(st.o.half * 1.8 / size, 0.3, 1) : 1; o.wr = r; o.wf = f; o.squeeze = st.squeeze += (tight - st.squeeze) * (on ? 1 - Math.exp(-dt * 5) : 1); });
  }

  function moveBlocks(here, sec, t) {
    const dt = sec - lastSec, on = dt >= 0 && dt < 0.5, ease = 1 - Math.exp(-dt * 3); lastSec = sec; herd.length = 0; now2 = t; if (!on) { lastWalk++; ways?.free(); }
    for (const h of here) { const { u, n, files, ranks, wide, deep, size } = h; if (u.d.duel || u.d.marker) { herd.push({ u, r: h.s[1], f: h.s[2], vr: 0, vf: 0, rad: 25, heavy: true }); continue; }
      const step = wide / files, spots = Array.from({ length: n }, (_, i) => { const row = (i / files) | 0, many = Math.min(files, n - row * files); return [2 * (i % files - (many - 1) / 2) * step / wide, (row + 0.5) / ranks]; });
      let K = kept.get(u); if (!K || K.one.length !== n) kept.set(u, K = { one: [], at: [], files }); const seen = on && K.sec === K.last && K.at.length; march.parts(u, spots, sec, K.one, { W: wide, D: deep, keep: true }); for (const o of K.one) { o.r += u.drawn[0]; o.f += u.drawn[1]; }
      K.one.forEach((o, i) => { if (!seen) { o.pr = o.pf = o.er = o.ef = 0; o.fresh = true; } else if (K.files !== files) { o.gr = o.er = K.at[i][0] - o.r - o.pr; o.gf = o.ef = K.at[i][1] - o.f - o.pf; o.way = 0; } else if (o.er || o.ef) { o.way = Math.min(1, o.way + dt / 1.6); const e = 1 - o.way * o.way * (3 - 2 * o.way); o.er = o.gr * e; o.ef = o.gf * e; } if (!u.up) herd.push({ u, o, r: o.r + o.er, f: o.f + o.ef, vr: o.vr, vf: o.vf, rad: size * 0.42 * (i < h.s[8] * n ? 1 : 0.1) }); }); K.files = files; h.one = K.one; K.here = sec;
    }
    march.apart(herd); for (const { o, pr, pf } of herd) if (o) { const e = o.fresh ? 1 : ease; o.pr += (pr - o.pr) * e; o.pf += (pf - o.pf) * e; o.fresh = false; }
    for (const [u, K] of kept) { if (K.here === sec) { K.sec = K.last = sec; K.at = K.one.map(o => [o.r + o.pr + o.er, o.f + o.pf + o.ef]); } else K.at = []; }
    line2.clear(); if (ways) for (const h of here) if (h.one && h.u.walk) { const K = kept.get(h.u); walled(h, K, sec, dt, on); K.lastWalk = lastWalk; }
  }
  // gates, ladders, siege towers, ramps and places to climb over, drawn on the line of the wall
  function openings(g, p, t, P) {
    for (const o of walls?.walls.find(W => W.p === p)?.holes || []) { if (/breach|end/.test(o.kind)) continue; const open = walls.open(o, t); if (!open && o.kind !== 'gate') continue;
      const [a, b] = [-1, 1].map(e => P(frame(...walls.place(o.W, o.s + e * o.half, 0, [0, 0])))), len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len, q = P(frame(...walls.place(o.W, o.s, (o.from || 1) * 20, [0, 0]))), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], far = Math.hypot(q[0] - m[0], q[1] - m[1]) || 1, nx = (q[0] - m[0]) / far, ny = (q[1] - m[1]) / far, half = Math.max(len / 2, 5), at = (x, y) => [m[0] + ux * x + nx * y, m[1] + uy * x + ny * y];
      if (o.kind === 'gate') { if (open) { line(g, [at(-half, 0), at(half, 0)]); g.strokeStyle = '#efe6d2'; g.lineWidth = 5; g.stroke(); } g.strokeStyle = '#7a4a22'; g.lineWidth = 3; for (const e of [-1, 1]) { line(g, [at(e * half, 0), open ? at(e * half, -half * 0.9) : at(0, 0)]); g.stroke(); } g.fillStyle = '#4a4034'; for (const e of [-1, 1]) { const [x, y] = at(e * (half + 2), 0); g.fillRect(x - 3.5, y - 3.5, 7, 7); } }
      else if (o.kind === 'ladders') { g.strokeStyle = '#6b4a24'; g.lineWidth = 1.6; const n = Math.max(2, Math.round(half * 2 / 11)); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n * 2 - 1) * half; for (const e of [-1.8, 1.8]) { line(g, [at(x + e, -2), at(x + e, 10)]); g.stroke(); } for (const y of [1, 4, 7]) { line(g, [at(x - 1.8, y), at(x + 1.8, y)]); g.stroke(); } } }
      else if (o.kind === 'tower') { line(g, [at(-7, 1), at(7, 1), at(7, 15), at(-7, 15)], true); g.fillStyle = '#9a7850'; g.fill(); g.strokeStyle = '#4a3420'; g.lineWidth = 1.3; g.stroke(); line(g, [at(-7, 1), at(7, 15)]); g.stroke(); line(g, [at(7, 1), at(-7, 15)]); g.stroke(); }
      else if (o.kind === 'ramp') { const L = Math.max(16, o.W.high * 2.6 * (far / 20)); line(g, [at(-half, 0), at(half, 0), at(half * 1.3, L), at(-half * 1.3, L)], true); g.fillStyle = '#b08a55e0'; g.fill(); g.strokeStyle = '#5f4526'; g.lineWidth = 1.2; g.stroke(); for (const y of [0.3, 0.55, 0.8]) { line(g, [at(-half, L * y), at(half, L * y)]); g.stroke(); } }
      else { line(g, [at(-half, 0), at(half, 0)]); g.strokeStyle = '#efe6d2'; g.lineWidth = 2; g.setLineDash([3, 4]); g.stroke(); g.setLineDash([]); } }
  }
  function draw(canvas, view, t, { small = false, eye = null, air = null, now = 0, sec = 0, stamp = 0 } = {}) {
    const W = canvas.clientWidth, H = canvas.clientHeight, D = Math.min(devicePixelRatio || 1, 2); if (!W || !H) return [];
    if (canvas.width !== Math.round(W * D) || canvas.height !== Math.round(H * D)) { canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); }
    const g = canvas.getContext('2d'), { k } = view, X = r => W / 2 + (r - view.r) * k, Y = f => H / 2 - (f - view.f) * k, P = q => [X(q[0]), Y(q[1])], shapes = [];
    ground.draw(canvas, g, view, W, H, D, small, stamp);
    g.lineJoin = g.lineCap = 'round';
    if (T.flow?.length && B.river.width * k < 3) { line(g, T.flow.map(p => P(frame(...p)))); const wide = small ? 1.5 : 3; g.strokeStyle = air?.ice > 0.5 ? '#c4dbe6' : L.waterColor || '#5f8f99'; g.lineWidth = wide; g.stroke(); }
    for (const s of B.land.streams || []) { if ((s.width || 40) * k >= 2.5) continue; const q = s.line.map(P), wide = Math.max(small ? 1 : 2.5, (s.width || 40) * k); g.beginPath(); g.moveTo(...q[0]); for (let i = 1; i < q.length - 1; i++) g.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); g.lineTo(...q[q.length - 1]); g.strokeStyle = air?.ice > 0.5 ? '#c4dbe6' : L.waterColor || '#5f8f99'; g.lineWidth = wide; g.stroke(); }
    for (const F of B.land.flood || []) if (t >= mins(F.from)) { line(g, F.line.map(P)); g.closePath(); g.fillStyle = '#6fb0c9b0'; g.fill(); }
    // 0: the wall stands, up to 1: it is down
    const broken = (p, r, f) => Math.max(0, ...(p.breaches || []).map(b => { const from = mins(b.from), end = b.open || b.until ? mins(b.open || b.until) : from + 2; return Math.hypot(b.r - r, b.f - f) < (b.width || 80) / 2 ? clamp((t - from) / (end - from), 0, 1) : 0; }));
    for (const p of B.places) {
      const gone = p.until && t >= mins(p.until); if (p.from && t < mins(p.from) || gone && !p.stumps) continue;
      if (p.line && p.kind === 'logroad') { line(g, p.line.map(P)); g.strokeStyle = '#8a6238'; g.lineWidth = small ? 1.5 : Math.max(7, (p.width || 30) * k); g.lineCap = 'butt'; if (!small) g.setLineDash([2.5, 2.5]); g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
      if (p.kind === 'camels' && !small) { const n = p.count || 20, w = p.width || p.size || 200, d = p.depth || 60, files = Math.ceil(Math.sqrt(n * w / d)), rows = Math.ceil(n / files); g.fillStyle = '#a88850'; g.strokeStyle = '#5b4226'; g.lineWidth = 0.7; g.beginPath(); for (let i = 0; i < n; i++) { const [x, y] = P([p.r + ((i % files + 0.5) / files - 0.5) * w, p.f + ((((i / files) | 0) + 0.5) / rows - 0.5) * d]), e = Math.max(1.6, 4 * k); g.moveTo(x + e, y); g.ellipse(x, y, e, e * 0.6, i, 0, 7); } g.fill(); g.stroke(); }
      if (p.line && p.kind === 'stakes' && !small) { g.strokeStyle = '#5b4226'; g.lineWidth = 1.5; g.beginPath(); for (let q = 1; q < p.line.length; q++) { const [a, b] = [P(p.line[q - 1]), P(p.line[q])], len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(len / 7)), ux = (b[0] - a[0]) / len, uy = (b[1] - a[1]) / len; for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; if (p.style === 'beach' || p.style === 'wire') { g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); } else { g.moveTo(x, y); g.lineTo(x + uy * 7, y - ux * 7); } } } g.stroke(); }
      if (p.line && /^(causeway|hurdles|heaps|ladders)$/.test(p.kind) && !(small && p.kind !== 'causeway')) { const q = p.line.map(P), path = () => { g.beginPath(); q.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }; if (p.kind === 'causeway') { const w = small ? 2 : Math.max(5, (p.width || 34) * k); g.strokeStyle = '#6b5434'; g.lineWidth = w; path(); g.strokeStyle = '#ead6a6'; g.lineWidth = w * 0.6; path(); } else { g.strokeStyle = p.kind === 'heaps' ? p.color || (p.style === 'sticks' ? '#7a5f3a' : '#a8623c') : '#6b5434'; g.lineWidth = p.kind === 'heaps' ? 6 : p.kind === 'ladders' ? 8 : 3; g.setLineDash(p.kind === 'heaps' ? [6, 9] : p.kind === 'ladders' ? [2, 5] : [8, 3]); path(); g.setLineDash([]); } }
      if (p.line && p.kind === 'bank' && !small) { const pts = p.line.map(P); g.strokeStyle = p.color || '#3b3835'; g.lineWidth = 2.5; line(g, pts); g.stroke(); g.lineWidth = 1.2; g.beginPath(); for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; for (let d = 4; d < len; d += 8) { const x = a[0] + (b[0] - a[0]) * d / len, y = a[1] + (b[1] - a[1]) * d / len; g.moveTo(x, y); g.lineTo(x - (b[1] - a[1]) / len * 6, y + (b[0] - a[0]) / len * 6); } } g.stroke(); }
      if (p.line && p.kind === 'bushes' && !small) { const [u, v] = [P(p.line[0]), P(p.line[p.line.length - 1])], len = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, w = (p.width || 200) * k, e = Math.max(2, 7 * k); g.fillStyle = '#5f7038'; g.beginPath(); for (let i = 0; i < Math.min(60, p.count || 80); i++) { const a = chance(i * 1.3), d = (chance(i * 2.1 + 7) - 0.5) * w, x = u[0] + (v[0] - u[0]) * a - (v[1] - u[1]) / len * d, y = u[1] + (v[1] - u[1]) * a + (v[0] - u[0]) / len * d; g.moveTo(x + e, y); g.arc(x, y, e, 0, 7); } g.fill(); }
      if (p.line && p.kind === 'pits' && !small) { const [u, v] = [P(p.line[0]), P(p.line[p.line.length - 1])], len = Math.hypot(v[0] - u[0], v[1] - u[1]) || 1, w = (p.width || 100) * k, e = Math.max(1.6, 5 * k), step = e * 3.4, rows = Math.max(2, Math.round(w / step)), files = Math.max(3, Math.round(len / step)); g.fillStyle = '#3a2a18'; g.beginPath(); for (let i = 0; i < files; i++) for (let j = 0; j < rows; j++) { const a = (i + 0.5 + (j % 2) * 0.5) / (files + 0.5), d = ((j + 0.5) / rows - 0.5) * w, x = u[0] + (v[0] - u[0]) * a - (v[1] - u[1]) / len * d, y = u[1] + (v[1] - u[1]) * a + (v[0] - u[0]) / len * d; g.moveTo(x + e, y); g.arc(x, y, e, 0, 7); } g.fill(); }
      if (p.line && p.kind === 'platforms') { const [u, v] = [P(p.line[0]), P(p.line[p.line.length - 1])], n = p.count || 6, e = small ? 2 : 9; for (let i = 0; i < n; i++) { const q = n > 1 ? i / (n - 1) : 0.5, x = u[0] + (v[0] - u[0]) * q, y = u[1] + (v[1] - u[1]) * q; g.fillStyle = '#9a7850'; g.fillRect(x - e / 2, y - e / 2, e, e); if (!small) { g.strokeStyle = '#4a3420'; g.lineWidth = 1; g.strokeRect(x - e / 2, y - e / 2, e, e); g.beginPath(); g.moveTo(x - e / 2, y - e / 2); g.lineTo(x + e / 2, y + e / 2); g.moveTo(x + e / 2, y - e / 2); g.lineTo(x - e / 2, y + e / 2); g.stroke(); } } }
      if (p.line && (p.kind === 'wall' || p.kind === 'trench' || p.kind === 'fort' || p.kind === 'palisade')) {
        const w = small ? 1.5 : 4; g.strokeStyle = p.kind !== 'trench' ? '#4a4034' : '#7d6846'; g.lineWidth = w; if (p.kind === 'trench') g.setLineDash([6, 5]);
        if (!p.breaches) { line(g, p.line.map(P)); g.stroke(); } else { // a wall with gaps where it has come down
          g.beginPath(); let on = false; const stones = []; for (let q = 1; q < p.line.length; q++) { const [a, b] = [p.line[q - 1], p.line[q]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let i = 0; i <= n; i++) { const r = a[0] + (b[0] - a[0]) * i / n, f = a[1] + (b[1] - a[1]) * i / n; const down = broken(p, r, f); if (down > 0.15) { stones.push([X(r), Y(f), r]); if (down >= 1 || (i % 4) / 4 < down) { on = false; continue; } } if (on) g.lineTo(X(r), Y(f)); else g.moveTo(X(r), Y(f)); on = true; } }
          g.stroke(); g.fillStyle = '#6b5a45'; g.strokeStyle = '#fff3d6'; g.lineWidth = 0.7; for (const [x, y, r] of small ? [] : stones) for (let i = 0; i < 2; i++) { const e = 1.3 + 1.6 * chance(r + i * 3), dx = (chance(r * 1.7 + i) - 0.5) * 13, dy = (chance(r * 2.3 + i) - 0.5) * 13; g.beginPath(); g.rect(x + dx - e, y + dy - e, 2 * e, 2 * e); g.fill(); g.stroke(); }
        }
        g.setLineDash([]); if (!small && p.kind !== 'trench') openings(g, p, t, P);
      }
      if (p.line && p.kind === 'chain') { line(g, p.line.map(P)); g.strokeStyle = '#fff'; g.lineWidth = small ? 2 : 5; g.stroke(); g.setLineDash(small ? [2, 2] : [5, 3]); g.lineCap = 'butt'; g.strokeStyle = '#2f3236'; g.lineWidth = small ? 1.2 : 3; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
      if (p.kind === 'camp') { const s = (p.size || 320) * k; g.strokeStyle = B.sides[p.side]?.color || '#7a5a36'; g.lineWidth = small ? 1 : 2; g.setLineDash(small ? [] : [5, 4]); g.strokeRect(X(p.r) - s / 2, Y(p.f) - s / 2, s, s); g.setLineDash([]);
        const all = p.tents || [], w = clamp(26 * k, small ? 2.4 : 6, 14), few = s < w * 3 ? 1 : s < w * 7 ? 5 : 18, every = Math.ceil(all.length / few); if (!small) { g.fillStyle = '#fff6dc80'; g.fillRect(X(p.r) - s / 2, Y(p.f) - s / 2, s, s); }
        for (const [x, z] of few === 1 ? [T.world(p.r, p.f)] : all.filter((_, i) => i % every === 0)) { const [a, b] = P(frame(x, z)); line(g, [[a - w * 0.55, b + w * 0.4], [a, b - w * 0.5], [a + w * 0.55, b + w * 0.4]], true); g.fillStyle = '#fffaf0'; g.fill(); g.strokeStyle = '#5a4226'; g.lineWidth = small ? 0.6 : 1.1; g.stroke(); if (!small) { line(g, [[a - w * 0.12, b + w * 0.4], [a, b], [a + w * 0.12, b + w * 0.4]], true); g.fillStyle = '#5a4226'; g.fill(); } } }
if (p.deck) { const [x, z, a, b, turn] = p.deck; g.fillStyle = '#efe6d2'; g.strokeStyle = '#4a4034'; g.lineWidth = 1; for (const [m, l] of gone ? [[-0.42, 0.16], [0.42, 0.16]] : p.boats ? [...Array(Math.min(p.boats, small ? 3 : 9))].map((_, i, q) => [(i + 0.5) / q.length - 0.5, 0.75 / q.length]) : [[0, 1]]) { line(g, quad(x + Math.cos(turn) * a * m, z - Math.sin(turn) * a * m, a * l, Math.max(b, 5 / k), turn, P), true); g.fill(); g.stroke(); } }
      if (p.homes?.length) { // the houses themselves, spread a little when they would be too small to see
        const [cx, cz] = p.stand, grow = Math.max(1, (small ? 7 : 30) / (k * (p.size || (p.kind === 'city' ? 840 : 230)))); if (grow === 1) continue; const least = Math.max(1, (small ? 1.6 : 4.5) / (k * 28)); g.fillStyle = p.roof; g.strokeStyle = '#3b3128'; g.lineWidth = 0.6;
        const downAt = new Map(); if (p.built && p.down > 0) for (const h of p.built) if (h.at <= p.down + 0.005) downAt.set(p.homes[h.home], h);
        for (const home of small || grow > 1.5 ? p.homes.filter((_, i, l) => i % Math.ceil(l.length / (small ? 12 : 16)) === 0 || l[i][5]) : p.homes) { const [x, z, w, d, turn, mark] = home; line(g, quad(cx + (x - cx) * grow, cz + (z - cz) * grow, w * least * (mark ? 1.3 : 1), d * least * (mark ? 1.3 : 1), turn, P), true); g.fillStyle = mark ? '#4a4034' : p.roof; if (downAt.has(home)) { g.fillStyle = '#8d8276'; g.fill(); if (!small) { const [a, b] = P(frame(cx + (x - cx) * grow, cz + (z - cz) * grow)), e = clamp(w * least * k * 0.5, 2, 6); g.strokeStyle = '#2e2824'; g.lineWidth = 1.3; line(g, [[a - e, b - e * 0.7], [a + e, b + e * 0.7]]); g.stroke(); line(g, [[a + e, b - e * 0.7], [a - e, b + e * 0.7]]); g.stroke(); g.lineWidth = 0.6; g.strokeStyle = '#3b3128'; } continue; } g.fill(); if (!small && w * least * k > 7) g.stroke(); }
      }
    }
    if (air) { // what hangs in the air; the light is already on the ground, and the blocks keep their colours
      const thick = air.fog * (1 - 0.45 * air.night); if (thick > 0.02) { wash(g, W, H, air.dust > 0.3 ? '#e0c898' : '#e6eaeb', thick * 0.38, 'source-over'); if (!small) mistOver(g, W, H, view, Math.min(0.85, thick * 1.2), air.dust > 0.3 ? DUST : FOG, now); }
    }
    const here = [], end = mins(B.phases[view.phase || 0].end);
    for (const u of units) if (!u.gone && u.shown !== false) {
      const s = stateAt(u.track, t), a = s[3] * RAD, c = Math.cos(a), q = Math.sin(a), at = (x, y) => P([s[1] + x * c + y * q, s[2] - x * q + y * c]);
      if (s[8] < 0.03 && !u.d.duel && !u.d.marker) continue;
      // never so thin that it disappears; extra depth goes to the rear, so fronts that touch still touch
      const wide0 = Math.max(s[4], 5 / k), size = Math.max(cell, 9 / k), n = blocks(u), files = clamp(Math.round(s[4] / size), Math.ceil(Math.sqrt(n / 8)), n), ranks = Math.ceil(n / files), deep = small ? Math.max(s[5], 3 / k) : ranks * size * 0.7, wide = small ? wide0 : Math.max(s[4], files * size), bend = (x, y) => (1 - x * x) * (s[6] + (s[7] - s[6]) * y) - y * deep;
      const edge = y => Array.from({ length: 13 }, (_, i) => { const x = i / 6 - 1; return at(x * wide / 2, bend(x, y)); }), body = [...edge(0), ...edge(1).reverse()], color = B.sides[u.d.side].color;
      here.push({ u, s, at, bend, wide, deep, edge, body, color, n, files, ranks, size });
    }
    if (!small) for (const { u, s, color } of here) { // where each unit goes before this part of the story ends
      const way = []; for (let i = 0; i <= 14; i++) { const q = stateAt(u.track, t + (end - t) * i / 14); way.push(P([q[1], q[2]])); }
      const b = way[14], a = way.findLast(p => Math.hypot(p[0] - b[0], p[1] - b[1]) > 9); if (!a || Math.hypot(b[0] - way[0][0], b[1] - way[0][1]) < 26) continue;
      const n = Math.atan2(b[1] - a[1], b[0] - a[0]); g.strokeStyle = '#ffffff'; g.globalAlpha = 0.6; g.lineWidth = 5; line(g, way); g.stroke(); g.strokeStyle = g.fillStyle = color; g.globalAlpha = 0.9; g.lineWidth = 2.5; g.setLineDash([7, 6]); line(g, way); g.stroke(); g.setLineDash([]);
      line(g, [[b[0] + 5 * Math.cos(n), b[1] + 5 * Math.sin(n)], ...[2.5, -2.5].map(e => [b[0] + 11 * Math.cos(n + e), b[1] + 11 * Math.sin(n + e)])], true); g.fill(); g.globalAlpha = 1;
    }
    if (!small) moveBlocks(here, sec, t);
    for (const { u, s, color } of here) if (u.d.duel || u.d.marker) { // single fighters: a ring in the colour of the side
      const [x, y] = P([s[1], s[2]]), r = small ? 2 : 8, there = here.find(h => h.u.d.id === u.d.duel); if (small) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); continue; }
      if (there && u.d.id < there.u.d.id) { line(g, [[x, y], P([there.s[1], there.s[2]])]); g.strokeStyle = '#14272e99'; g.lineWidth = 1.5; g.setLineDash([3, 4]); g.stroke(); g.setLineDash([]); }
      const down = s[8] < 0.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = down ? '#ffffff80' : '#fff'; g.fill(); g.strokeStyle = color; g.lineWidth = 4.5; g.globalAlpha = down ? 0.5 : 1; g.stroke(); if (down) { line(g, [[x - 5, y - 5], [x + 5, y + 5]]); g.stroke(); line(g, [[x + 5, y - 5], [x - 5, y + 5]]); g.stroke(); } g.globalAlpha = 1;
      const e = r + 3; shapes.push({ u, body: [[x - e, y - e], [x + e, y - e], [x + e, y + e], [x - e, y + e]], box: [x - e, y - e, x + e, y + e], top: [0, 0], alive: 1 });
    }
    for (const h of here) {
      if (h.u.d.duel || h.u.d.marker) continue;
      const { u, s, wide, deep, color, n, files, ranks, size, one } = h, left = Math.min(clamp(s[8], 0, 1), u.lost ? u.lost.reduce((a, v, i) => a + ((v > t || t >= u.back[i]) && u.died[i] > t), 0) / u.n : 1); // guns that were taken fade
      if (small) { const p = march.pose(u, t, corner), body = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => P(march.seat(p, a, b, wide, deep, [0, 0]))); line(g, body, true); g.fillStyle = color; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.7; g.stroke(); continue; }
      const gap = Math.min(size * 0.13, 2.2 / k), step = wide / files, bw = (Math.min(step, size) - gap) / 2, bh = (size * 0.7 - gap) / 2, up = left * n, all = []; // blocks still standing; the last one can be part full
      g.lineWidth = 1; let tip = [0, 0], tips = 0;
      for (let i = 0; i < n; i++) {
        const o = one[i], r = o.wr ?? o.r + o.pr + o.er, f = o.wf ?? o.f + o.pf + o.ef, a = (o.lie + o.turn) * RAD, z = o.squeeze ?? 1, c = Math.cos(a) * z, q = Math.sin(a) * z, at = (x, y) => P([r + x * c + y * q, f - x * q + y * c]), box = v => [at(-bw, bh), at(-bw + 2 * bw * v, bh), at(-bw + 2 * bw * v, -bh), at(-bw, -bh)], full = clamp(up - i, 0, 1), P4 = box(1);
        line(g, P4, true); g.fillStyle = color; g.globalAlpha = 0.16; g.fill(); g.globalAlpha = 1; if (full > 0.04) { line(g, box(full), true); if (t >= u.gaveUp) { g.fillStyle = '#f4f1e8'; g.fill(); g.globalAlpha = 0.45; g.fillStyle = color; } g.fill(); g.globalAlpha = 1; if (bw * k > 2.5) { g.strokeStyle = '#1a1410a0'; g.stroke(); } all.push(...P4); }
        if (full > 0.5 && bw * k > 3 && !u.how.up) { const arm = arms.get(u).reduce((a, q) => q[1] > (a?.[1] || 0.45) ? q : a, null)?.[0], e = Math.min(bw, bh); if (arm === 'arrow') { g.strokeStyle = '#ffffffe6'; g.lineWidth = 1.3; line(g, [[-0.75, -0.15], [-0.5, 0.25], [0, 0.45], [0.5, 0.25], [0.75, -0.15]].map(([x, y]) => at(x * e, y * e))); g.stroke(); line(g, [at(-0.75 * e, -0.15 * e), at(0.75 * e, -0.15 * e)]); g.lineWidth = 0.7; g.stroke(); line(g, [at(0, -0.55 * e), at(0, 0.8 * e)]); g.lineWidth = 1.1; g.stroke(); g.lineWidth = 1; } else if (arm === 'javelin') { g.strokeStyle = '#ffffffe6'; g.lineWidth = 1.2; line(g, [at(0, -0.7 * e), at(0, 0.75 * e)]); g.stroke(); line(g, [at(-0.28 * e, 0.4 * e), at(0, 0.75 * e), at(0.28 * e, 0.4 * e)]); g.stroke(); g.lineWidth = 1; } } // a bow for archers, a javelin for those who throw
        if (u.how.horse && full > 0.5) { line(g, [P4[3], P4[1]]); g.strokeStyle = '#ffffffd9'; g.stroke(); } // the usual sign for cavalry
        if (u.how.up && full > 0.5) { line(g, [at(-bw * 0.6, -bh * 0.3), at(0, bh * 0.75), at(bw * 0.6, -bh * 0.3)]); g.strokeStyle = '#ffffffe6'; g.lineWidth = 1.6; g.stroke(); g.lineWidth = 1; } // aircraft: which way each group flies
        if (march.front(o.pose, o.b) < 1 / ranks && Math.abs(o.a) < 1.6 / files + 0.01 && full > 0.04) { tip[0] += r; tip[1] += f; tips++; }
      }
      if (tips && !u.how.up) { const e = 7 / k, a = s[3] * RAD, c = Math.cos(a), q = Math.sin(a), m = size * 0.35 + 2 / k, at = (x, y) => P([tip[0] / tips + x * c + y * q, tip[1] / tips - x * q + y * c]); line(g, [at(-e, m), at(0, m + e * 1.3), at(e, m)], true); g.fillStyle = color; g.fill(); g.lineWidth = 1; g.strokeStyle = '#ffffffd9'; g.stroke(); } // which way it faces
      if (!all.length) continue; const body = hull(all), ys = body.map(p => p[1]), xs = body.map(p => p[0]); shapes.push({ u, body, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], top: [0, 0], alive: left });
    }
    if (!small) shooting(g, here, k, t, now, air?.night || 0, P, sec); if (!small && air) falling(g, W, H, air, now);
    if (eye) { // what the 3D view is showing
      line(g, eye.map(p => P(frame(...p))), true); g.fillStyle = '#ffffff4d'; g.fill(); g.strokeStyle = '#14272e'; g.lineWidth = 1.5; g.stroke();
    }
    if (small) { g.strokeStyle = '#ffffffd9'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, W - 3, H - 3); } // the overview stands out from the same ground behind it
    if (!small) compass(g, ...(view.north || [W - 40, H - 40]));
    return shapes;
  }
  function compass(g, x, y) {
    g.save(); g.translate(x, y); g.fillStyle = '#ffffffd9'; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill(); g.rotate(-turn); g.fillStyle = '#b8232f'; line(g, [[0, -17], [5, -3], [-5, -3]], true); g.fill();
    g.fillStyle = '#14272e'; g.translate(0, 6); g.rotate(turn); g.font = '700 13px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, 0); g.restore();
  }
  // the smallest view that holds every unit now on the field, and where each one is going
  function fit(W, H, from, to, pad = 0, busy = false) { // busy: leave out units that neither move nor fight in this part, and broken ones
    const doing = u => { const a = stateAt(u.track, from), b = stateAt(u.track, to); return b[8] > 0.45 && (Math.hypot(a[1] - b[1], a[2] - b[2]) > 60 || a[8] - b[8] > 0.004 || u.fights.some(q => q[0] < to && q[1] > from)); };
    // while single fighters are out between the armies, look at them
    const pairs = busy ? units.filter(u => (u.d.duel || u.d.marker) && u.from < to - 0.01 && u.until > from + 0.01) : [];
    let who = pairs.length ? pairs : busy ? units.filter(doing) : units; if (!pairs.length && new Set(who.map(u => u.d.side)).size < 2) who = units;
    // runaways far from the main bodies do not pull the view out
    const heart = [0, 0]; let men = 0; if (busy) { for (const u of who) if (from >= u.from && from < u.until) { const q = stateAt(u.track, from), n = u.d.men * q[8]; heart[0] += q[1] * n; heart[1] += q[2] * n; men += n; } } const near = (v, i) => busy && men ? clamp(v, heart[i] / men - 3000, heart[i] / men + 3000) : v;
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const s = [];
    for (const u of who) for (const t of [from, (from + to) / 2, to]) { if (t < u.from || t >= u.until) continue; stateAt(u.track, t, s); if (s[8] < 0.06 && !pairs.length) continue; const m = pairs.length ? 70 : Math.max(s[4], s[5]) / 2, r = near(s[1], 0), f = near(s[2], 1); a = Math.min(a, r - m); b = Math.max(b, r + m); c = Math.min(c, f - m); d = Math.max(d, f + m); }
    if (a > b) { a = c = -1500; b = d = 1500; }
    return { r: (a + b) / 2, f: (c + d) / 2, k: Math.min((W - pad) / (b - a), (H - pad) / (d - c), pairs.length ? 1.5 : 0.6) };
  }
  return { draw, fit, frame, worth, lines: ground.every, blocks: kept, world: (r, f) => T.world(r, f) };
};
}
