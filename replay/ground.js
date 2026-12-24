// The ground of the 2D plan: heights as colour, shade and contour lines, farmland, woods, single trees, marsh, roads and shores, all under the blocks.
// makeRelief(...) returns { draw(canvas, g, view, W, H, D, small), paper, every }. Everything except the shaded picture is drawn as lines and shapes, so it stays sharp at any zoom.
{
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), css = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const chance = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
window.makeRelief = ({ B, T, sn, cs }) => {
  const L = B.land, half = T.half, bright = (c, want) => { const l = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return c.map(v => clamp(v * want / l, 0, 250)); }, pale = (c, k = 0.42) => bright(mix(rgb(c), [246, 241, 226], k), k > 0.4 ? 206 : k > 0.32 ? 168 : 182), sea = mix(rgb(L.waterColor || '#567f78'), [122, 184, 206], 0.6), soil = pale(L.soil), damp = mix(pale(L.damp || L.grass || L.soil), [186, 204, 138], 0.35 * (L.fields ?? 1)), scrub = pale(L.scrub, 0.3), rock = pale(L.rock, 0.35), ink = [92, 70, 44];
  const world = line => line.map(q => T.world(...q));
  // how high and how steep this field is, so that a low ridge on a plain shows as well as a mountain
  const S = 160, tall = [], steep = []; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = ((i + 0.5) / S - 0.5) * 2 * T.core, z = ((j + 0.5) / S - 0.5) * 2 * T.core, y = T.at(x, z); if (y > T.water) { tall.push(y); steep.push(Math.hypot(T.at(x + 60, z) - T.at(x - 60, z), T.at(x, z + 60) - T.at(x, z - 60)) / 120); } }
  tall.sort((a, b) => a - b); steep.sort((a, b) => a - b); const share = (a, k) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * k))] : 0, low = share(tall, 0.03), high = share(tall, 0.985), rise = Math.max(high - low, 25), gain = clamp(0.3 / Math.max(share(steep, 0.9), 0.01), 1.1, clamp(rise / 25, 1.4, 6)); // on a true plain the small bumps stay small
  const every = [2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find(m => rise / m <= 9) || 1000, fields = L.fields ?? 1;

  // lines of equal height, by marching squares on a slightly smoothed grid
  const M = 240, cell = 2 * half * 0.96 / M, at = (i, j) => [i * cell - half * 0.96, j * cell - half * 0.96], G = new Float32Array((M + 1) ** 2); for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const [x, z] = at(i, j), e = cell * 0.7; G[j * (M + 1) + i] = (2 * T.at(x, z) + T.at(x + e, z) + T.at(x - e, z) + T.at(x, z + e) + T.at(x, z - e)) / 6; }
  const soft = (x, z) => { const u = clamp((x + half * 0.96) / cell, 0, M - 0.001), v = clamp((z + half * 0.96) / cell, 0, M - 0.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * (M + 1) + i; return (G[q] * (1 - a) + G[q + 1] * a) * (1 - b) + (G[q + M + 1] * (1 - a) + G[q + M + 2] * a) * b; }; // the same grid gives the coast its line and its colour
  const hue = u => u < 0.35 ? mix(mix(damp, soil, 0.2), soil, u / 0.35) : u < 0.75 ? mix(soil, mix(scrub, [168, 122, 74], 0.45), (u - 0.35) / 0.4 * 0.85) : mix(mix(soil, mix(scrub, [168, 122, 74], 0.45), 0.85), mix(rock, [150, 108, 72], 0.5), (u - 0.75) / 0.25), land = hue(clamp(((T.level ?? low) - low) / rise, 0, 1));
  const wetPart = tall.length < S * S * 0.997, picture = (() => {
    const N = 1400, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, step = 2 * half / N, crops = [mix(soil, [232, 214, 150], 0.55), mix(soil, [170, 140, 100], 0.4), soil, mix(soil, damp, 0.85), mix(soil, [236, 226, 196], 0.5)];
    const H = new Float32Array((N + 2) * (N + 2)), W = N + 2; for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = T.at((i - 0.5) * step - half, (j - 0.5) * step - half);
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
      const q = (j + 1) * W + i + 1, y = H[q], x = (i + 0.5) * step - half, z = (j + 0.5) * step - half; let k;
      if (wetPart && soft(x, z) <= T.water + 0.5) k = sea;
      else {
        const u = clamp((y - low) / rise, 0, 1), sx = (H[q + 1] - H[q - 1]) / (2 * step), sz = (H[q + W] - H[q - W]) / (2 * step), slope = Math.hypot(sx, sz);
        k = hue(u);
        const plots = clamp(1 - slope * 14, 0, 1) * clamp(1.3 - u * 1.8, 0, 1) * fields; if (plots > 0.05) { // the patchwork of fields on level ground, turned another way in each district
          const a = chance(Math.floor(x / 1400) * 7 + Math.floor(z / 1400) * 31) * 0.5 + 0.25, X = x * Math.cos(a) + z * Math.sin(a), Z = z * Math.cos(a) - x * Math.sin(a), I = Math.floor(X / 270), J = Math.floor(Z / 170), t = chance(I * 13.7 + J * 71.3), e = Math.min(X - I * 270, (I + 1) * 270 - X, Z - J * 170, (J + 1) * 170 - Z);
          k = mix(k, crops[Math.floor(t * 5)], plots * 0.3); if (e < 5 && t > 0.4) k = mix(k, scrub, plots * 0.35); }
        const l = clamp(1 + (sx + sz) * gain * 0.8, 0.6, 1.2); k = l > 1 ? mix(k, [255, 250, 232], (l - 1) * 1.6) : k.map((v, n) => v * (l + (1 - l) * [0.08, 0.05, 0.2][n]));
        const past = (Math.max(Math.abs(x), Math.abs(z)) - T.core * 0.97) / (half - T.core || half * 0.03); if (past > 0) k = mix(k, land, clamp(past * 2.2, 0, 1)); // the plain beyond the measured ground
      }
      d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2]; d[o + 3] = 255 * clamp(Math.min(i, j, N - 1 - i, N - 1 - j) / 90, 0, 1); // fades out at the edge of the terrain
    }
    g.putImageData(im, 0, 0); return c;
  })();
  // Beyond the square its edge goes on, sea as sea and land as plain land. Farther out the paper has the colour of whatever most of the edge is.
  const { around, paper } = (() => {
    const N = 192, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, rim = half * 0.985, wetAt = (x, z) => T.at(x, z) <= T.water;
    let wet = 0; for (let i = 0; i < 100; i++) { const v = (i / 50 - 1) * rim; wet += wetAt(v, rim) + wetAt(v, -rim) + wetAt(rim, v) + wetAt(-rim, v); }
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) { const k = 6 * half / N, x = (i + 0.5) * k - 3 * half, z = (j + 0.5) * k - 3 * half, v = wetAt(clamp(x, -rim, rim), clamp(z, -rim, rim)) ? sea : land; d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; d[o + 3] = 255 * clamp(Math.min(i, j, N - 1 - i, N - 1 - j) / 40, 0, 1); }
    g.putImageData(im, 0, 0); return { around: c, paper: css(wet > 200 ? sea : land) };
  })();

  const trace = (h, dry) => { const p = new Path2D(); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const a = G[j * (M + 1) + i], b = G[j * (M + 1) + i + 1], c = G[(j + 1) * (M + 1) + i + 1], d = G[(j + 1) * (M + 1) + i]; if (dry && (Math.min(a, b, c, d) <= T.water || Math.max(Math.abs(at(i, j)[0]), Math.abs(at(i, j)[1])) > T.core * 0.985)) continue; const s = (a > h) + 2 * (b > h) + 4 * (c > h) + 8 * (d > h); if (!s || s === 15) continue;
    const [x, z] = at(i, j), cut = []; if ((a > h) !== (b > h)) cut.push([x + cell * (h - a) / (b - a), z]); if ((b > h) !== (c > h)) cut.push([x + cell, z + cell * (h - b) / (c - b)]); if ((d > h) !== (c > h)) cut.push([x + cell * (h - d) / (c - d), z + cell]); if ((a > h) !== (d > h)) cut.push([x, z + cell * (h - a) / (d - a)]);
    for (let q = 0; q + 1 < cut.length; q += 2) { p.moveTo(...cut[q]); p.lineTo(...cut[q + 1]); } } return p; };
  const thin = new Path2D(), thick = new Path2D(); for (let n = Math.ceil((low - rise * 0.1) / every); n * every < share(tall, 1); n++) if (n * every > T.water + 1) (n % 5 ? thin : thick).addPath(trace(n * every, true));
  const shore = wetPart ? trace(T.water + 0.5) : null;

  const shape = (line, close) => { const p = new Path2D(); line.forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); if (close) p.closePath(); return p; };
  const crops = (L.crops || []).map(w => shape(world(w), true));
  const woods = (L.woods || []).map(w => shape(world(w), true)), roads = (L.roads || []).map(r => shape(world(r.line || r))), marsh = (L.marsh || []).map(m => { const line = world(m), xs = line.map(q => q[0]), zs = line.map(q => q[1]), in2 = (x, z) => { let on = false; for (let i = 0, j = line.length - 1; i < line.length; j = i++) if ((zs[i] > z) !== (zs[j] > z) && x < (xs[j] - xs[i]) * (z - zs[i]) / (zs[j] - zs[i]) + xs[i]) on = !on; return on; }, x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), gap = Math.max(70, Math.sqrt((x1 - x0) * (z1 - z0) / 500)), tufts = []; for (let x = x0, n = 0; x < x1; x += gap) for (let z = z0; z < z1; z += gap, n++) { const a = x + chance(n) * gap, b = z + chance(n + 0.5) * gap; if (in2(a, b)) tufts.push([a, b]); } return { path: shape(line, true), tufts }; });
  const trees = ['oak', 'olive', 'poplar'].flatMap(n => (T.trees?.[n] || []).map(([x, z, h], i) => [x, z, h, n === 'oak' ? 0 : n === 'olive' ? 1 : 2, chance(i + h)])).sort((a, b) => a[4] - b[4]); // in a mixed order, so that any first part of the list is an even sample

  function paint(g, view, W, H, D, small) {
    const { k } = view; g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = paper; g.fillRect(0, 0, W, H); g.save(); g.transform(cs * k, -sn * k, sn * k, cs * k, W / 2 - view.r * k, H / 2 + view.f * k); g.imageSmoothingQuality = 'high'; g.lineJoin = g.lineCap = 'round';
    g.drawImage(around, -3 * half, -3 * half, 6 * half, 6 * half); g.drawImage(picture, -half, -half, 2 * half, 2 * half);
    if (!small) { g.strokeStyle = css(ink, clamp(0.2 + k * 0.6, 0.2, 0.34)); g.lineWidth = 0.8 / k; g.stroke(thin); g.strokeStyle = css(ink, 0.5); g.lineWidth = 1.3 / k; g.stroke(thick); }
    if (shore) { if (!small) for (const w of [9, 5]) { g.strokeStyle = '#eaf6f238'; g.lineWidth = w / k; g.stroke(shore); } g.strokeStyle = '#4b7f93'; g.lineWidth = (small ? 0.8 : 1.6) / k; g.stroke(shore); }
    for (const m of marsh) { g.fillStyle = '#8fb3a470'; g.fill(m.path); if (!small) { const p = new Path2D(), e = Math.max(14, 5 / k); for (const [x, z] of m.tufts) for (const [a, b, c, d] of [[-1, 0, 1, 0], [-0.55, 0, -0.8, -0.7], [0, 0, 0, -1], [0.55, 0, 0.8, -0.7]]) { // reeds stand upright on the page whichever way the field is turned
      const put = (u, v) => [x + (u * cs - v * -sn) * e, z + (u * sn * -1 * -1 + v * cs) * e]; p.moveTo(...put(a, b)); p.lineTo(...put(c, d)); } g.strokeStyle = '#33707a'; g.lineWidth = 1.2 / k; g.stroke(p); } }
    g.lineCap = 'butt'; for (const r of roads) { const w = Math.max(small ? 1.2 : 3.2, 12 * k) / k; g.strokeStyle = '#7a5d3a'; g.lineWidth = w; g.stroke(r); if (!small) { g.strokeStyle = '#f3e4bd'; g.lineWidth = w - 1.6 / k; g.stroke(r); } }
    for (const c of crops) { g.fillStyle = '#d9b95c90'; g.fill(c); }
    for (const w of woods) { g.fillStyle = small ? '#6b8650b0' : '#7d975a90'; g.fill(w); }
    if (!small) { // round tree tops with a shadow on the side away from the light; from far away fewer and a little larger ones
      const near = trees.filter(([x, z]) => { const r = x * cs + z * sn - view.r, f = x * sn - z * cs - view.f; return Math.abs(r) * k < W / 2 + 20 && Math.abs(f) * k < H / 2 + 20; }), room = Math.round(clamp(W * H / 230, 1500, 6000)), some = near.slice(0, room), shade = new Path2D(), tops = [new Path2D(), new Path2D(), new Path2D()], lit = new Path2D(), least = 2.1 / k;
      for (const [x, z, h, kind, q] of some) { const r = Math.max(h * (kind === 2 ? 0.32 : 0.48), least * (0.8 + 0.5 * q)); shade.moveTo(x + r * 1.45, z + r * 0.45); shade.arc(x + r * 0.45, z + r * 0.45, r, 0, 6.283); tops[kind].moveTo(x + r, z); tops[kind].arc(x, z, r, 0, 6.283); if (r * k > 2.6) { lit.moveTo(x + r * 0.2, z - r * 0.3); lit.arc(x - r * 0.3, z - r * 0.3, r * 0.5, 0, 6.283); } }
      g.fillStyle = '#4a4a2c59'; g.fill(shade); ['#5f7d43', '#87955c', '#587a47'].forEach((c, i) => { g.fillStyle = c; g.fill(tops[i], 'nonzero'); }); g.fillStyle = '#ffffff30'; g.fill(lit); }
    g.restore();
  }
  // The ground only changes when the view does, so it is kept as a picture for each canvas
  const kept = new WeakMap();
  function draw(canvas, g, view, W, H, D, small) {
    let c = kept.get(canvas); if (!c) kept.set(canvas, c = { pic: document.createElement('canvas') }); const key = [view.r.toFixed(1), view.f.toFixed(1), view.k.toFixed(6), W, H, D].join();
    if (c.key !== key) { c.key = key; if (c.pic.width !== canvas.width || c.pic.height !== canvas.height) { c.pic.width = canvas.width; c.pic.height = canvas.height; } paint(c.pic.getContext('2d'), view, W, H, D, small); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c.pic, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
  }
  return { draw, paper, every: tall.length > S * S * 0.02 ? every : 0, rise };
};
}
