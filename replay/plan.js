// The battle as a flat plan: every unit is a group of equal blocks, and each block stands for the same number of men. Used full size (2D) and as the small overview beside the 3D view.
// Everything is drawn in the battle frame: r to the right, f up the page.
{
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
window.makePlan = ({ B, T, units, mins, stateAt }) => {
  const turn = B.frame.bearing * RAD, sn = Math.sin(turn), cs = Math.cos(turn), L = B.land;
  const pale = c => rgb(c).map((v, i) => Math.round((v + [246, 241, 226][i]) / 2)), css = c => `rgb(${c})`;
  const frame = (x, z) => [x * cs + z * sn, x * sn - z * cs]; // world to battle frame
  const ground = paintGround(), { around, paper } = paintAround();
  // One block is a round number of men. Guns, ships and the like count separately, in their own round number.
  const sort = u => ['gun', 'ship', 'tank', 'plane', 'elephant', 'cattle', 'chariot'].includes(u.d.kind) ? u.d.kind : 'men', sum = {}; for (const u of [...units].sort((a, b) => (sort(b) === 'men') - (sort(a) === 'men'))) sum[sort(u)] = (sum[sort(u)] || 0) + u.d.men;
  const all = Object.values(sum).reduce((a, b) => a + b, 0), round = v => { const e = 10 ** Math.floor(Math.log10(Math.max(1, v))); return Math.max(1, [1, 2, 5, 10].find(m => m * e >= v * 0.75) * e); };
  const worth = Object.fromEntries(Object.entries(sum).map(([s, n]) => [s, round(n / (n > all / 2 ? 100 : 15))])), blocks = u => Math.max(1, Math.round(u.d.men / worth[sort(u)]));
  const cell = (() => { const t = mins(B.phases[Math.min(1, B.phases.length - 1)].end), a = units.map(u => { const s = stateAt(u.track, t); return Math.sqrt(s[4] * s[5] / blocks(u) / 0.7); }).sort((x, y) => x - y); return clamp(a[a.length >> 1], 25, 260); })(); // metres of front for one block

  function paintGround() {               // the terrain once, seen from above with light from the north-west
    const N = 1400, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, step = 2 * T.half / N;
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), soil = pale(L.soil), scrub = pale(L.scrub), sea = pale(L.waterColor || '#567f78'), hills = L.cover?.hills ?? 26;
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
      const x = (i + 0.5) * step - T.half, z = (j + 0.5) * step - T.half, y = T.at(x, z); let k = sea;
      if (y > T.water) { const e = step * 1.5, light = clamp(1 + ((T.at(x + e, z) - T.at(x - e, z)) + (T.at(x, z + e) - T.at(x, z - e))) / (2 * e) * 1.5, 0.66, 1.14), h = clamp((y - hills + 4) / 60, 0, 1); k = mix(soil, scrub, h * 0.8).map(v => v * light); }
      d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2]; d[o + 3] = 255 * clamp(Math.min(i, j, N - 1 - i, N - 1 - j) / 90, 0, 1); // fades out at the edge of the terrain
    }
    g.putImageData(im, 0, 0); return c;
  }
  // Beyond the measured square its edge goes on, sea as sea and land as plain land. Farther out the paper has the colour of whatever most of the edge is.
  function paintAround() {
    const N = 192, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, land = pale(L.soil), sea = pale(L.waterColor || '#567f78'), rim = T.half * 0.985, wetAt = (x, z) => T.at(x, z) <= T.water;
    let wet = 0; for (let i = 0; i < 100; i++) { const v = (i / 50 - 1) * rim; wet += wetAt(v, rim) + wetAt(v, -rim) + wetAt(rim, v) + wetAt(-rim, v); }
    const far = wet > 200 ? sea : land;
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
      const k = 6 * T.half / N, x = (i + 0.5) * k - 3 * T.half, z = (j + 0.5) * k - 3 * T.half, v = wetAt(clamp(x, -rim, rim), clamp(z, -rim, rim)) ? sea : land;
      d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = 255 * clamp(Math.min(i, j, N - 1 - i, N - 1 - j) / 40, 0, 1);
    }
    g.putImageData(im, 0, 0); return { around: c, paper: css(far) };
  }
  const line = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); };

  const quad = (x, z, w, d, turn, P) => { const c = Math.cos(turn), s = Math.sin(turn); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const u = a * w / 2, v = b * d / 2; return P(frame(x + u * c + v * s, z - u * s + v * c)); }); };

  // ---- weather on the paper. air is what weather.js gives for this moment, plus night (0 to 1)
  const chance = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
  const cloud = tint => { const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 }), g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [at, q] of [[0, 0.95], [0.45, 0.6], [1, 0]]) a.addColorStop(at, `rgba(${tint},${q})`); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return c; };
  const SMOKE = cloud('246,246,243'), FOG = cloud('236,239,240'), DUST = cloud('226,200,150'), DIRT = cloud('92,74,54');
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
  const arms = new Map(units.map(u => { const m = {}, all = u.d.look.reduce((a, l) => a + l[1], 0); for (const [name, part] of u.d.look) { const a = Figures.shoots(name); if (a) m[a] = (m[a] || 0) + part / all; } return [u, Object.entries(m)]; }));
  function shooting(g, here, k, t, now, night) {
    const z = clamp(Math.sqrt(k / 0.14), 0.75, 1.7), px = Math.max(2 / k, 1), blow = [wind[0] / gust, -wind[1] / gust], puff = (sprite, x, y, r, a) => { g.globalAlpha = a; g.drawImage(sprite, x - r, y - r, 2 * r, 2 * r); g.globalAlpha = 1; };
    const flying = [], stones = [], tracers = [], flashes = [];
    for (const h of here) {
      const { u, s } = h, busy = Math.max(0, ...u.fights.map(([a, b]) => clamp(Math.min(t - a, b - t) / 2 + 0.5, 0, 1))); if (busy < 0.3 || !arms.get(u).length) continue;
      const seed = u.d.id.length * 31 + u.d.men + (u.d.track[0][1] | 0) % 97, foes = here.filter(o => o.u.d.side !== u.d.side).map(o => [Math.hypot(o.s[1] - s[1], o.s[2] - s[2]) - (o.wide + h.wide) / 4, o]).sort((a, b) => a[0] - b[0]), foe = foes[0]?.[1];
      for (const [kind, part] of arms.get(u)) {
        const S = SHOTS[kind], n = clamp(Math.round(h.wide * k / S.apart * part * Math.min(1, s[8] + 0.2) * busy), 1, kind === 'shell' || kind === 'stone' || kind === 'bomb' ? Math.max(2, Math.min(10, h.n)) : 34);
        for (let i = 0; i < n; i++) {
          const run = now / S.every + chance(seed + i * 3.3), turnNo = Math.floor(run), p = run - turnNo, q = seed + i * 17.1 + (turnNo % 997) * 5.7, x = (i + 0.2 + 0.6 * chance(q)) / n * 2 - 1, a = h.at(x * h.wide / 2, h.bend(x, 0) + px);
          // aim at the nearest part of the nearest enemy, or straight ahead when nobody is in reach
          let b = null; if (foe) { let best = 1e9; for (let j = -2; j <= 2; j++) { const v = clamp(j * 0.45 + (chance(q + 1) - 0.5) * 0.3, -1, 1), c = foe.at(v * foe.wide / 2, foe.bend(v, 0.15 + 0.7 * chance(q + 2))), d = Math.hypot(c[0] - a[0], c[1] - a[1]); if (d < best) { best = d; b = c; } } if (best > S.reach * k * 1.6) b = null; }
          if (!b) b = h.at(x * h.wide / 2 + (chance(q + 3) - 0.5) * S.reach * 0.1, h.bend(x, 0) + S.reach * (0.7 + 0.25 * chance(q + 4)));
          if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 8 && SHOTS[kind].reach > 200) { const e = chance(q + 5) * 6.28; b = [a[0] + 7 * Math.cos(e), a[1] + 7 * Math.sin(e)]; } // at close quarters only the smoke shows
          const dx = b[0] - a[0], dy = b[1] - a[1], far = Math.hypot(dx, dy), w = p / S.fly;
          if (kind === 'shot' || kind === 'bullet' || kind === 'shell') { // flash, smoke drifting off, and the ball
            const big = kind === 'shell' ? 1.7 : kind === 'shot' ? 1 : 0.6, ux = dx / (far || 1), uy = dy / (far || 1), out = (3 + 5 * p) * big * z;
            puff(SMOKE, a[0] + ux * out + blow[0] * p * 9 * z, a[1] + uy * out + blow[1] * p * 9 * z, (5 + 9 * Math.sqrt(p)) * big * z, Math.min(1, 1.7 * (1 - p)) * (1 - night * 0.45));
            if (p < 0.09) flashes.push([a[0] + ux * 3 * big * z, a[1] + uy * 3 * big * z, 2.6 * big * z]);
            if (w < 1 && far > 10) { if (kind === 'shell') stones.push([a[0] + dx * w, a[1] + dy * w - Math.sin(w * Math.PI) * far * S.arc, 1.9 * z]); else { const e = Math.min(1, w + 7 / far); tracers.push([a[0] + dx * w, a[1] + dy * w, a[0] + dx * e, a[1] + dy * e]); } }
          } else if (w < 1 && S.fly) {
            if (far < 12) continue; // hand to hand: nothing flies
            const high = v => [a[0] + dx * v, a[1] + dy * v - Math.sin(v * Math.PI) * far * S.arc], c = high(w);
            if (kind === 'stone' || kind === 'sling') stones.push([...c, (kind === 'stone' ? 2.6 : 1.3) * z]); else { const e = high(w + 0.02), m = Math.hypot(e[0] - c[0], e[1] - c[1]) || 1, l = (kind === 'arrow' ? 7 : 8) * z; flying.push([c[0], c[1], c[0] - (e[0] - c[0]) / m * l, c[1] - (e[1] - c[1]) / m * l]); }
          }
          if (kind === 'shell' || kind === 'stone' || kind === 'bomb') { const e = (p - S.fly) / 0.4; if (e > 0 && e < 1 && far > 10) { puff(DIRT, b[0], b[1], (5 + 9 * Math.sqrt(e)) * z, 0.85 * (1 - e)); if (kind !== 'stone' && e < 0.2) flashes.push([b[0], b[1], 3.4 * z]); } }
        }
      }
    }
    const strokes = (list, color, width) => { g.beginPath(); for (const [a, b, c, d] of list) { g.moveTo(a, b); g.lineTo(c, d); } g.strokeStyle = color; g.lineWidth = width; g.stroke(); }, dots = (list, color, more) => { g.beginPath(); for (const [x, y, r] of list) { g.moveTo(x + r + more, y); g.arc(x, y, r + more, 0, 7); } g.fillStyle = color; g.fill(); };
    strokes(flying, '#ffffffb8', 3); strokes(flying, '#241b14', 1.3); strokes(tracers, '#fff3c4', 2); strokes(tracers, '#a8641c', 0.8); dots(stones, '#ffffffc0', 1); dots(stones, '#241b14', 0); dots(flashes, '#ff9a2ecc', 1.2); dots(flashes, '#fff2b0', -0.4);
  }

  // view: { r, f, k } is the middle of the picture and pixels per metre. small: the overview, without details.
  // air: the weather and light now. now: the playback second, which moves rain and shots.
  function draw(canvas, view, t, { small = false, eye = null, air = null, now = 0 } = {}) {
    const W = canvas.clientWidth, H = canvas.clientHeight, D = Math.min(devicePixelRatio || 1, 2); if (!W || !H) return [];
    if (canvas.width !== Math.round(W * D) || canvas.height !== Math.round(H * D)) { canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); }
    const g = canvas.getContext('2d'), { k } = view, X = r => W / 2 + (r - view.r) * k, Y = f => H / 2 - (f - view.f) * k, P = q => [X(q[0]), Y(q[1])], shapes = [];
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = paper; g.fillRect(0, 0, W, H);
    g.save(); g.transform(cs * k, -sn * k, sn * k, cs * k, W / 2 - view.r * k, H / 2 + view.f * k); g.imageSmoothingQuality = 'high'; g.drawImage(around, -3 * T.half, -3 * T.half, 6 * T.half, 6 * T.half); g.drawImage(ground, -T.half, -T.half, 2 * T.half, 2 * T.half); g.restore();
    if (air) { wash(g, W, H, '#8b7a66', air.wet * 0.28 + air.mud * 0.14); wash(g, W, H, '#e6edf3', air.white * 0.72, 'source-over'); }
    g.lineJoin = g.lineCap = 'round';
    for (const w of L.woods || []) { line(g, w.map(P), true); g.fillStyle = '#5f7a4870'; g.fill(); }
    if (T.flow?.length) { line(g, T.flow.map(p => P(frame(...p)))); g.strokeStyle = air?.ice > 0.5 ? '#c4dbe6' : '#4d8ea6'; g.lineWidth = Math.max(small ? 1.5 : 3, B.river.width * k); g.stroke(); }
    // 0: the wall stands, up to 1: it is down
    const broken = (p, r, f) => Math.max(0, ...(p.breaches || []).map(b => { const from = mins(b.from), end = b.open || b.until ? mins(b.open || b.until) : from + 2; return Math.hypot(b.r - r, b.f - f) < (b.width || 80) / 2 ? clamp((t - from) / (end - from), 0, 1) : 0; }));
    for (const p of B.places) {
      const gone = p.until && t >= mins(p.until); if (p.from && t < mins(p.from) || gone && !p.ruin) continue;
      if (p.line && p.kind === 'logroad') { line(g, p.line.map(P)); g.strokeStyle = '#8a6238'; g.lineWidth = small ? 1.5 : Math.max(7, (p.width || 30) * k); g.lineCap = 'butt'; if (!small) g.setLineDash([2.5, 2.5]); g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
      if (p.line && (p.kind === 'wall' || p.kind === 'trench' || p.kind === 'fort')) {
        const w = small ? 1.5 : 4; g.strokeStyle = p.kind !== 'trench' ? '#4a4034' : '#7d6846'; g.lineWidth = w; if (p.kind === 'trench') g.setLineDash([6, 5]);
        if (!p.breaches) { line(g, p.line.map(P)); g.stroke(); } else { // a wall with gaps where it has come down
          g.beginPath(); let on = false; const stones = []; for (let q = 1; q < p.line.length; q++) { const [a, b] = [p.line[q - 1], p.line[q]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let i = 0; i <= n; i++) { const r = a[0] + (b[0] - a[0]) * i / n, f = a[1] + (b[1] - a[1]) * i / n; const down = broken(p, r, f); if (down > 0.15) { stones.push([X(r), Y(f), r]); if (down >= 1 || (i % 4) / 4 < down) { on = false; continue; } } if (on) g.lineTo(X(r), Y(f)); else g.moveTo(X(r), Y(f)); on = true; } }
          g.stroke(); g.fillStyle = '#6b5a45'; g.strokeStyle = '#fff3d6'; g.lineWidth = 0.7; for (const [x, y, r] of small ? [] : stones) for (let i = 0; i < 2; i++) { const e = 1.3 + 1.6 * chance(r + i * 3), dx = (chance(r * 1.7 + i) - 0.5) * 13, dy = (chance(r * 2.3 + i) - 0.5) * 13; g.beginPath(); g.rect(x + dx - e, y + dy - e, 2 * e, 2 * e); g.fill(); g.stroke(); }
        }
        g.setLineDash([]);
      }
      if (p.line && p.kind === 'chain') { line(g, p.line.map(P)); g.strokeStyle = '#fff'; g.lineWidth = small ? 2 : 5; g.stroke(); g.setLineDash(small ? [2, 2] : [5, 3]); g.lineCap = 'butt'; g.strokeStyle = '#2f3236'; g.lineWidth = small ? 1.2 : 3; g.stroke(); g.setLineDash([]); g.lineCap = 'round'; }
      if (p.kind === 'camp') { const s = (p.size || 320) * k; g.strokeStyle = B.sides[p.side]?.color || '#7a5a36'; g.lineWidth = small ? 1 : 2; g.setLineDash(small ? [] : [5, 4]); g.strokeRect(X(p.r) - s / 2, Y(p.f) - s / 2, s, s); g.setLineDash([]);
        const all = p.tents || [], w = clamp(26 * k, small ? 2.4 : 6, 14), few = s < w * 3 ? 1 : s < w * 7 ? 5 : 18, every = Math.ceil(all.length / few); if (!small) { g.fillStyle = '#fff6dc80'; g.fillRect(X(p.r) - s / 2, Y(p.f) - s / 2, s, s); }
        for (const [x, z] of few === 1 ? [T.world(p.r, p.f)] : all.filter((_, i) => i % every === 0)) { const [a, b] = P(frame(x, z)); line(g, [[a - w * 0.55, b + w * 0.4], [a, b - w * 0.5], [a + w * 0.55, b + w * 0.4]], true); g.fillStyle = '#fffaf0'; g.fill(); g.strokeStyle = '#5a4226'; g.lineWidth = small ? 0.6 : 1.1; g.stroke(); if (!small) { line(g, [[a - w * 0.12, b + w * 0.4], [a, b], [a + w * 0.12, b + w * 0.4]], true); g.fillStyle = '#5a4226'; g.fill(); } } }
if (p.deck) { const [x, z, a, b, turn] = p.deck; g.fillStyle = '#efe6d2'; g.strokeStyle = '#4a4034'; g.lineWidth = 1; for (const [m, l] of gone ? [[-0.42, 0.16], [0.42, 0.16]] : p.boats ? [...Array(Math.min(p.boats, small ? 3 : 9))].map((_, i, q) => [(i + 0.5) / q.length - 0.5, 0.75 / q.length]) : [[0, 1]]) { line(g, quad(x + Math.cos(turn) * a * m, z - Math.sin(turn) * a * m, a * l, Math.max(b, 5 / k), turn, P), true); g.fill(); g.stroke(); } }
      if (p.homes?.length) { // the houses themselves, spread a little when they would be too small to see
        const [cx, cz] = p.stand, grow = Math.max(1, (small ? 7 : 30) / (k * (p.size || (p.kind === 'city' ? 840 : 230)))), least = Math.max(1, (small ? 1.6 : 4.5) / (k * 28)); g.fillStyle = p.roof; g.strokeStyle = '#3b3128'; g.lineWidth = 0.6;
        for (const [x, z, w, d, turn, mark] of small || grow > 1.5 ? p.homes.filter((_, i, l) => i % Math.ceil(l.length / (small ? 12 : 16)) === 0 || l[i][5]) : p.homes) { line(g, quad(cx + (x - cx) * grow, cz + (z - cz) * grow, w * least * (mark ? 1.3 : 1), d * least * (mark ? 1.3 : 1), turn, P), true); g.fillStyle = mark ? '#4a4034' : p.roof; g.fill(); if (!small && w * least * k > 7) g.stroke(); }
      }
    }
    if (air) { // light first, then what hangs in the air; the blocks go on top and keep their colours
      wash(g, W, H, '#aab4bc', air.cloud * air.cloud * 0.24 * (1 - air.night)); wash(g, W, H, '#f0b877', clamp((30 - air.up) / 26, 0, 1) * 0.36 * (1 - air.night) * (1 - air.cloud * 0.7)); wash(g, W, H, '#465a8c', air.night * 0.88);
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
      const n = Math.atan2(b[1] - a[1], b[0] - a[0]); g.strokeStyle = g.fillStyle = color; g.globalAlpha = 0.75; g.lineWidth = 2.5; g.setLineDash([7, 6]); line(g, way); g.stroke(); g.setLineDash([]);
      line(g, [[b[0] + 5 * Math.cos(n), b[1] + 5 * Math.sin(n)], ...[2.5, -2.5].map(e => [b[0] + 11 * Math.cos(n + e), b[1] + 11 * Math.sin(n + e)])], true); g.fill(); g.globalAlpha = 1;
    }
    for (const { u, s, color } of here) if (u.d.duel || u.d.marker) { // single fighters: a ring in the colour of the side
      const [x, y] = P([s[1], s[2]]), r = small ? 2 : 8, there = here.find(h => h.u.d.id === u.d.duel); if (small) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); continue; }
      if (there && u.d.id < there.u.d.id) { line(g, [[x, y], P([there.s[1], there.s[2]])]); g.strokeStyle = '#14272e99'; g.lineWidth = 1.5; g.setLineDash([3, 4]); g.stroke(); g.setLineDash([]); }
      const down = s[8] < 0.5; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = down ? '#ffffff80' : '#fff'; g.fill(); g.strokeStyle = color; g.lineWidth = 4.5; g.globalAlpha = down ? 0.5 : 1; g.stroke(); if (down) { line(g, [[x - 5, y - 5], [x + 5, y + 5]]); g.stroke(); line(g, [[x + 5, y - 5], [x - 5, y + 5]]); g.stroke(); } g.globalAlpha = 1;
      const e = r + 3; shapes.push({ u, body: [[x - e, y - e], [x + e, y - e], [x + e, y + e], [x - e, y + e]], box: [x - e, y - e, x + e, y + e], top: [0, 0], alive: 1 });
    }
    for (const h of here) {
      if (h.u.d.duel || h.u.d.marker) continue;
      const { u, s, at, bend, wide, deep, body, color, n, files, ranks, size } = h, left = clamp(s[8], 0, 1);
      if (small) { line(g, body, true); g.fillStyle = color; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 0.7; g.stroke(); continue; }
      const gap = Math.min(size * 0.13, 2.2 / k), step = wide / files, bw = (Math.min(step, size) - gap) / 2, bh = size * 0.7 - gap, up = left * n; // blocks still standing; the last one can be part full
      line(g, body, true); g.fillStyle = '#fff'; g.globalAlpha = 0.45; g.fill(); g.globalAlpha = 1; g.lineWidth = 1;
      for (let i = 0; i < n; i++) {
        const row = (i / files) | 0, many = Math.min(files, n - row * files), x = (i % files - (many - 1) / 2) * step, ax = 2 * x / wide, y0 = bend(ax, row / ranks) - gap / 2;
        const sl = (bend(ax + 0.02, row / ranks) - bend(ax - 0.02, row / ranks)) / (0.02 * wide), box = f => [at(x - bw, y0 - bw * sl), at(x - bw + 2 * bw * f, y0 - bw * sl + 2 * bw * f * sl), at(x - bw + 2 * bw * f, y0 - bh - bw * sl + 2 * bw * f * sl), at(x - bw, y0 - bh - bw * sl)], full = clamp(up - i, 0, 1), P4 = box(1);
        line(g, P4, true); g.fillStyle = color; g.globalAlpha = 0.22; g.fill(); g.globalAlpha = 1; if (full > 0.04) { line(g, box(full), true); g.fill(); }
        if (u.how.horse && full > 0.5) { line(g, [P4[3], P4[1]]); g.strokeStyle = '#ffffffd9'; g.stroke(); } // the usual sign for cavalry
      }
      const e = 7 / k; line(g, [at(-e, bend(0, 0) + 2 / k), at(0, bend(0, 0) + e * 1.3), at(e, bend(0, 0) + 2 / k)], true); g.fillStyle = color; g.fill(); g.lineWidth = 1; g.stroke(); // which way it faces
      const ys = body.map(p => p[1]), xs = body.map(p => p[0]); shapes.push({ u, body, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], top: [0, 0], alive: left });
    }
    if (!small) shooting(g, here, k, t, now, air?.night || 0); if (!small && air) falling(g, W, H, air, now);
    if (eye) { // what the 3D view is showing
      line(g, eye.map(p => P(frame(...p))), true); g.fillStyle = '#ffffff4d'; g.fill(); g.strokeStyle = '#14272e'; g.lineWidth = 1.5; g.stroke();
    }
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
  return { draw, fit, frame, worth, world: (r, f) => T.world(r, f) };
};
}
