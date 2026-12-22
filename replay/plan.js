// The battle as a flat plan: one rectangle per unit, to scale on the ground. Used full size (2D) and as the small overview beside the 3D view.
// Everything is drawn in the battle frame: r to the right, f up the page.
{
const RAD = Math.PI / 180, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
window.makePlan = ({ B, T, units, mins, stateAt }) => {
  const turn = B.frame.bearing * RAD, sn = Math.sin(turn), cs = Math.cos(turn), L = B.land;
  const paper = `rgb(${rgb(L.soil).map((v, i) => Math.round((v + [246, 241, 226][i]) / 2))})`;
  const frame = (x, z) => [x * cs + z * sn, x * sn - z * cs]; // world to battle frame
  const ground = paintGround();

  function paintGround() {               // the terrain once, seen from above with light from the north-west
    const N = 1024, c = Object.assign(document.createElement('canvas'), { width: N, height: N }), g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data, step = 2 * T.half / N;
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), pale = c => mix(rgb(c), [246, 241, 226], 0.5), soil = pale(L.soil), scrub = pale(L.scrub), sea = pale(L.waterColor || '#567f78'), hills = L.cover?.hills ?? 26;
    for (let j = 0, o = 0; j < N; j++) for (let i = 0; i < N; i++, o += 4) {
      const x = (i + 0.5) * step - T.half, z = (j + 0.5) * step - T.half, y = T.at(x, z); let k = sea;
      if (y > T.water) { const e = step * 1.5, light = clamp(1 + ((T.at(x + e, z) - T.at(x - e, z)) + (T.at(x, z + e) - T.at(x, z - e))) / (2 * e) * 1.5, 0.66, 1.14), h = clamp((y - hills + 4) / 60, 0, 1); k = mix(soil, scrub, h * 0.8).map(v => v * light); }
      d[o] = k[0]; d[o + 1] = k[1]; d[o + 2] = k[2]; d[o + 3] = 255 * clamp(Math.min(i, j, N - 1 - i, N - 1 - j) / 90, 0, 1); // fades out at the edge of the terrain
    }
    g.putImageData(im, 0, 0); return c;
  }
  const line = (g, pts, close) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); if (close) g.closePath(); };

  // view: { r, f, k } is the middle of the picture and pixels per metre. small: the overview, without details.
  function draw(canvas, view, t, small, eye) {
    const W = canvas.clientWidth, H = canvas.clientHeight, D = Math.min(devicePixelRatio || 1, 2); if (!W || !H) return [];
    if (canvas.width !== Math.round(W * D) || canvas.height !== Math.round(H * D)) { canvas.width = Math.round(W * D); canvas.height = Math.round(H * D); }
    const g = canvas.getContext('2d'), { k } = view, X = r => W / 2 + (r - view.r) * k, Y = f => H / 2 - (f - view.f) * k, P = q => [X(q[0]), Y(q[1])], shapes = [];
    g.setTransform(D, 0, 0, D, 0, 0); g.fillStyle = paper; g.fillRect(0, 0, W, H);
    g.save(); g.transform(cs * k, -sn * k, sn * k, cs * k, W / 2 - view.r * k, H / 2 + view.f * k); g.imageSmoothingQuality = 'high'; g.drawImage(ground, -T.half, -T.half, 2 * T.half, 2 * T.half); g.restore();
    g.lineJoin = g.lineCap = 'round';
    for (const w of L.woods || []) { line(g, w.map(P), true); g.fillStyle = '#5f7a4870'; g.fill(); }
    if (T.river?.length) { line(g, T.river.map(p => P(frame(...p)))); g.strokeStyle = '#4d8ea6'; g.lineWidth = Math.max(small ? 1.5 : 3, B.river.width * k); g.stroke(); }
    for (const p of B.places) {
      if (p.line && (p.kind === 'wall' || p.kind === 'trench')) { line(g, p.line.map(P)); g.strokeStyle = p.kind === 'wall' ? '#4a4034' : '#7d6846'; g.lineWidth = small ? 1.5 : 4; if (p.kind === 'trench') g.setLineDash([6, 5]); g.stroke(); g.setLineDash([]); }
      if (p.kind === 'camp') { const s = (p.size || 320) * k; g.strokeStyle = B.sides[p.side]?.color || '#7a5a36'; g.lineWidth = small ? 1 : 2; g.setLineDash(small ? [] : [5, 4]); g.strokeRect(X(p.r) - s / 2, Y(p.f) - s / 2, s, s); g.setLineDash([]); }
      if (p.kind === 'town' || p.kind === 'city') { const w = p.size || (p.kind === 'city' ? 840 : 210), s = Math.max(w * k, 5); g.fillStyle = '#6b5f4e66'; g.fillRect(X(p.r) - s / 2, Y(p.f) - s * 0.4, s, s * 0.8); }
    }
    const here = [], end = mins(B.phases[view.phase || 0].end);
    for (const u of units) if (!u.gone && u.shown !== false) {
      const s = stateAt(u.track, t), a = s[3] * RAD, c = Math.cos(a), q = Math.sin(a), at = (x, y) => P([s[1] + x * c + y * q, s[2] - x * q + y * c]);
      if (s[8] < 0.03) continue;
      // never so thin that it disappears; extra depth goes to the rear, so fronts that touch still touch
      const wide = Math.max(s[4], (small ? 5 : 16) / k), deep = Math.max(s[5], (small ? 3 : 11) / k), bend = (x, y) => (1 - x * x) * (s[6] + (s[7] - s[6]) * y) - y * deep;
      const edge = y => Array.from({ length: 13 }, (_, i) => { const x = i / 6 - 1; return at(x * wide / 2, bend(x, y)); }), body = [...edge(0), ...edge(1).reverse()], color = B.sides[u.d.side].color;
      here.push({ u, s, at, bend, wide, deep, edge, body, color });
    }
    if (!small) for (const { u, s, color } of here) { // where each unit goes before this part of the story ends
      const way = []; for (let i = 0; i <= 14; i++) { const q = stateAt(u.track, t + (end - t) * i / 14); way.push(P([q[1], q[2]])); }
      const b = way[14], a = way.findLast(p => Math.hypot(p[0] - b[0], p[1] - b[1]) > 9); if (!a || Math.hypot(b[0] - way[0][0], b[1] - way[0][1]) < 26) continue;
      const n = Math.atan2(b[1] - a[1], b[0] - a[0]); g.strokeStyle = g.fillStyle = color; g.globalAlpha = 0.75; g.lineWidth = 2.5; g.setLineDash([7, 6]); line(g, way); g.stroke(); g.setLineDash([]);
      line(g, [[b[0] + 5 * Math.cos(n), b[1] + 5 * Math.sin(n)], ...[2.5, -2.5].map(e => [b[0] + 11 * Math.cos(n + e), b[1] + 11 * Math.sin(n + e)])], true); g.fill(); g.globalAlpha = 1;
    }
    for (const h of here) {
      const { u, s, at, bend, wide, deep, edge, body, color } = h, left = clamp(s[8], 0, 1);
      line(g, body, true); g.fillStyle = small ? color : '#f4efe2'; g.globalAlpha = small ? 1 : 0.8; g.fill(); g.globalAlpha = 1;
      if (small) { g.strokeStyle = '#fff'; g.lineWidth = 0.7; g.stroke(); continue; }
      g.fillStyle = color; g.globalAlpha = 0.25; g.fill(); g.globalAlpha = 1;                                                  // the losses
      line(g, [...edge(0), ...edge(left).reverse()], true); g.fill();                                                          // the men still standing
      if (u.how.horse) { line(g, [at(-wide * 0.3, bend(-0.6, 0.94)), at(wide * 0.3, bend(0.6, 0.06))]); g.strokeStyle = '#ffffffcc'; g.lineWidth = 2; g.stroke(); } // the usual sign for cavalry
      line(g, body, true); g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.stroke();
      const e = 7 / k; line(g, [at(-e, bend(0, 0) + 2 / k), at(0, bend(0, 0) + e * 1.3), at(e, bend(0, 0) + 2 / k)], true); g.fillStyle = color; g.fill(); g.lineWidth = 1; g.stroke(); // which way it faces
      const ys = body.map(p => p[1]), xs = body.map(p => p[0]); shapes.push({ u, body, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], top: [0, 0], alive: left });
    }
    if (eye) { // what the 3D view is showing
      line(g, eye.map(p => P(frame(...p))), true); g.fillStyle = '#ffffff4d'; g.fill(); g.strokeStyle = '#14272e'; g.lineWidth = 1.5; g.stroke();
    }
    if (!small) compass(g, W - 40, view.low - 40);
    return shapes;
  }
  function compass(g, x, y) {
    g.save(); g.translate(x, y); g.fillStyle = '#ffffffd9'; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.fill(); g.rotate(-turn); g.fillStyle = '#b8232f'; line(g, [[0, -17], [5, -3], [-5, -3]], true); g.fill();
    g.fillStyle = '#14272e'; g.translate(0, 6); g.rotate(turn); g.font = '700 13px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', 0, 0); g.restore();
  }
  // the smallest view that holds every unit now on the field, and where each one is going
  function fit(W, H, from, to, pad = 0, busy = false) { // busy: leave out units that neither move nor fight in this part, and broken ones
    const doing = u => { const a = stateAt(u.track, from), b = stateAt(u.track, to); return b[8] > 0.45 && (Math.hypot(a[1] - b[1], a[2] - b[2]) > 60 || a[8] - b[8] > 0.004 || u.fights.some(q => q[0] < to && q[1] > from)); };
    let who = busy ? units.filter(doing) : units; if (new Set(who.map(u => u.d.side)).size < 2) who = units;
    // runaways far from the main bodies do not pull the view out
    const heart = [0, 0]; let men = 0; if (busy) { for (const u of who) if (from >= u.from && from < u.until) { const q = stateAt(u.track, from), n = u.d.men * q[8]; heart[0] += q[1] * n; heart[1] += q[2] * n; men += n; } } const near = (v, i) => busy && men ? clamp(v, heart[i] / men - 2200, heart[i] / men + 2200) : v;
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; const s = [];
    for (const u of who) for (const t of [from, (from + to) / 2, to]) { if (t < u.from || t >= u.until) continue; stateAt(u.track, t, s); if (s[8] < 0.06) continue; const m = Math.max(s[4], s[5]) / 2, r = near(s[1], 0), f = near(s[2], 1); a = Math.min(a, r - m); b = Math.max(b, r + m); c = Math.min(c, f - m); d = Math.max(d, f + m); }
    if (a > b) { a = c = -1500; b = d = 1500; }
    return { r: (a + b) / 2, f: (c + d) / 2, k: Math.min((W - pad) / (b - a), (H - pad) / (d - c), 0.6) };
  }
  return { draw, fit, frame, world: (r, f) => T.world(r, f) };
};
}
