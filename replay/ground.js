// The ground of the 2D plan: the same 3D ground, seen from straight above (photo, in viewer.js), with stronger shade on the slopes and contour lines. The blocks go on top.
// makeRelief(...) returns { draw(canvas, g, view, W, H, D, small, stamp), every }.
{
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), css = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const chance = n => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
window.makeRelief = ({ B, T, sn, cs, photo }) => {
  const half = T.half, ink = [66, 46, 26];
  // how high and how steep this field is, so that a low ridge on a plain shows as well as a mountain
  const S = 160, tall = [], steep = []; for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = ((i + 0.5) / S - 0.5) * 2 * T.core, z = ((j + 0.5) / S - 0.5) * 2 * T.core, y = T.at(x, z); if (y > T.water) { tall.push(y); steep.push(Math.hypot(T.at(x + 60, z) - T.at(x - 60, z), T.at(x, z + 60) - T.at(x, z - 60)) / 120); } }
  tall.sort((a, b) => a - b); steep.sort((a, b) => a - b); const share = (a, k) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * k))] : 0, low = share(tall, 0.03), high = share(tall, 0.985), rise = Math.max(high - low, 25), gain = clamp(0.3 / Math.max(share(steep, 0.9), 0.01), 1.1, clamp(rise / 25, 1.4, 6)); // on a true plain the small bumps stay small
  const every = [2, 5, 10, 20, 25, 50, 100, 200, 250, 500].find(m => rise / m <= 9) || 1000;

  // lines of equal height, by marching squares on a slightly smoothed grid
  const M = 240, cell = 2 * half * 0.96 / M, at = (i, j) => [i * cell - half * 0.96, j * cell - half * 0.96], G = new Float32Array((M + 1) ** 2); for (let j = 0; j <= M; j++) for (let i = 0; i <= M; i++) { const [x, z] = at(i, j), e = cell * 0.7; G[j * (M + 1) + i] = (2 * T.at(x, z) + T.at(x + e, z) + T.at(x - e, z) + T.at(x, z + e) + T.at(x, z - e)) / 6; }
  const soft = (x, z) => { const u = clamp((x + half * 0.96) / cell, 0, M - 0.001), v = clamp((z + half * 0.96) / cell, 0, M - 0.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * (M + 1) + i; return (G[q] * (1 - a) + G[q + 1] * a) * (1 - b) + (G[q + M + 1] * (1 - a) + G[q + M + 2] * a) * b; }; // the same grid gives the coast its line and its colour
  const wetPart = tall.length < S * S * 0.997, picture = (() => { // light and shade of the slopes, stronger than the sun alone draws them from straight above
    const N = 1000, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, step = 2 * half / N, W = N + 2, H = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = T.at((i - 0.5) * step - half, (j - 0.5) * step - half);
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) { const q = (j + 1) * W + i + 1; if (wetPart && H[q] <= T.water + 0.5) continue;
      const l = clamp((H[q + 1] - H[q - 1] + H[q + W] - H[q - W]) / (2 * step) * gain * 0.8, -0.42, 0.2), rim = clamp(Math.min(i, j, N - 1 - i, N - 1 - j) / 60, 0, 1); if (l > 0) { d[o] = 255; d[o + 1] = 246; d[o + 2] = 220; d[o + 3] = 255 * l * 1.1 * rim; } else { d[o] = 38; d[o + 1] = 26; d[o + 2] = 30; d[o + 3] = -255 * l * 0.75 * rim; } }
    g.putImageData(im, 0, 0); return c; })();
  const trace = (h, dry) => { const p = new Path2D(); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const a = G[j * (M + 1) + i], b = G[j * (M + 1) + i + 1], c = G[(j + 1) * (M + 1) + i + 1], d = G[(j + 1) * (M + 1) + i]; if (dry && (Math.min(a, b, c, d) <= T.water || Math.max(Math.abs(at(i, j)[0]), Math.abs(at(i, j)[1])) > T.core * 0.985)) continue; const s = (a > h) + 2 * (b > h) + 4 * (c > h) + 8 * (d > h); if (!s || s === 15) continue;
    const [x, z] = at(i, j), cut = []; if ((a > h) !== (b > h)) cut.push([x + cell * (h - a) / (b - a), z]); if ((b > h) !== (c > h)) cut.push([x + cell, z + cell * (h - b) / (c - b)]); if ((d > h) !== (c > h)) cut.push([x + cell * (h - d) / (c - d), z + cell]); if ((a > h) !== (d > h)) cut.push([x, z + cell * (h - a) / (d - a)]);
    for (let q = 0; q + 1 < cut.length; q += 2) { p.moveTo(...cut[q]); p.lineTo(...cut[q + 1]); } } return p; };
  const thin = new Path2D(), thick = new Path2D(); for (let n = Math.ceil((low - rise * 0.1) / every); n * every < share(tall, 1); n++) if (n * every > T.water + 1) (n % 5 ? thin : thick).addPath(trace(n * every, true));
  const shore = wetPart ? trace(T.water + 0.5) : null;

  const crops = (B.land.crops || []).map(w => { const p = new Path2D(); w.forEach((q, i) => { const a = T.world(...q); i ? p.lineTo(...a) : p.moveTo(...a); }); p.closePath(); return p; }); // standing corn is hardly to be seen from above
  function paint(g, view, W, H, D, small) {
    const { k } = view; g.setTransform(1, 0, 0, 1, 0, 0); photo(g, view, W, H, D); g.setTransform(D, 0, 0, D, 0, 0); g.save(); g.transform(cs * k, -sn * k, sn * k, cs * k, W / 2 - view.r * k, H / 2 + view.f * k); g.imageSmoothingQuality = 'high'; g.lineJoin = g.lineCap = 'round';
    g.drawImage(picture, -half, -half, 2 * half, 2 * half);
    for (const c of crops) { g.fillStyle = '#d0aa4c80'; g.fill(c); }
    if (!small) { g.strokeStyle = css(ink, 0.24); g.lineWidth = 0.8 / k; g.stroke(thin); g.strokeStyle = css(ink, 0.42); g.lineWidth = 1.3 / k; g.stroke(thick); }
    if (shore) { g.strokeStyle = '#dff1ee70'; g.lineWidth = (small ? 0.8 : 1.6) / k; g.stroke(shore); }
    g.restore();
  }
  // The ground only changes with the view and slowly with the hour, so it is kept as a picture for each canvas. stamp: changes when it has to be taken again
  const kept = new WeakMap();
  function draw(canvas, g, view, W, H, D, small, stamp) {
    let c = kept.get(canvas); if (!c) kept.set(canvas, c = { pic: document.createElement('canvas') }); const key = [view.r.toFixed(1), view.f.toFixed(1), view.k.toFixed(6), W, H, D, stamp].join();
    if (c.key !== key) { c.key = key; if (c.pic.width !== canvas.width || c.pic.height !== canvas.height) { c.pic.width = canvas.width; c.pic.height = canvas.height; } paint(c.pic.getContext('2d'), view, W, H, D, small); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c.pic, 0, 0); g.setTransform(D, 0, 0, D, 0, 0);
  }
  return { draw, every: tall.length > S * S * 0.02 ? every : 0, rise };
};
}
