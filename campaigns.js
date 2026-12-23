// Campaign mode: a commander's route on the world map, played stop by stop. Routes come from data/campaigns.json.
// A stop is either { battle: <id> }, which takes its name, date and place from the battle, or has its own.
// "via" holds the points passed on the way from the stop before; "sea" and "guess" change how that stretch is drawn.
// "sea" is true for the whole stretch, or [from, to] when only part of it is by ship: 0 is the stop before, 1 the first via point.
// "refs" lists what to read and watch: { kind: book, text or video, title, by, url }, plus "from" (start time) and "lang" for a video.
// "wiki" holds the Wikipedia page by language: { en: address, ar?, tr? }. A battle stop uses the page of its battle.
{
const mercator = ([lat, lon]) => [(lon + 180) / 360, (1 - Math.asinh(Math.tan(lat * Math.PI / 180)) / Math.PI) / 2];
const RED = '#b8232f', SEA = '#0f4f86', REST = 3600, STEPS = 14; // REST: ms at each stop while playing; STEPS: line pieces between two points
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// a smooth curve through the points, with the share of its length at each step
function curve(points) {
  const p = points.map(mercator), out = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let n = 1; n <= STEPS; n++) { const t = n / STEPS, u = t * t, v = u * t; out.push([0, 1].map(j => b[j] + ((c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * v) / 2)); }
  }
  let total = 0; const far = [0]; for (let i = 1; i < out.length; i++) far.push(total += Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1]));
  return { line: out, share: far.map(d => d / (total || 1)), length: total };
}

window.makeCampaigns = ({ routes, map, battleOf, open, toBattle, view, el, btn, yr, span }) => {
  const of = {};
  for (const c of routes) {
    of[c.id] = c;
    c.stops = c.stops.map((s, i) => {
      const b = battleOf[s.battle]; if (s.battle && !b) throw new Error(`campaign ${c.id}: no battle called ${s.battle}`);
      const date = b ? b.date : s.date;
      return { ...s, name: b ? b.name : s.name, date, short: date, lat: b ? b.lat : s.lat, lon: b ? b.lon : s.lon, kind: b ? b.kind : s.kind || 'halt', what: b ? b.what : s.what, place: b ? b.placeNote : s.place, wiki: b ? b.wiki : s.wiki, top: !!b, replay: !!b?.replay, num: i + 1, key: `stop-${c.id}-${i + 1}`, rank: b ? 6 : 4 };
    });
    c.legs = c.stops.slice(1).map((s, i) => { const a = c.stops[i], points = [[a.lat, a.lon], ...s.via || [], [s.lat, s.lon]]; return { ...curve(points), points, sea: s.sea, guess: s.guess }; });
  }

  let trip = null, stop = 0, reached = 0, playing = false, frame = 0, timer = 0, playButton = null, left = ''; // left: the stop a battle was opened from

  // ---------- the line on the map ----------
  function stroke(g, at, leg, upTo, faint) { // a stretch that is partly by ship is drawn in pieces
    const end = leg.line.length - 1, [a, b] = Array.isArray(leg.sea) ? leg.sea.map(n => n * STEPS) : leg.sea ? [0, end] : [end, end]; let head = null;
    for (const [from, to, sea] of [[0, a, false], [a, b, true], [b, end, false]]) if (to > from && (!from || leg.share[from] < upTo)) head = piece(g, at, leg, from, to, sea, upTo, faint) || head;
    return head;
  }
  function piece(g, at, leg, from, to, sea, upTo, faint) {
    g.beginPath(); let head = null;
    for (let i = from; i <= to; i++) {
      let p = leg.line[i]; const over = leg.share[i] > upTo;
      if (over) { const q = leg.line[i - 1], t = (upTo - leg.share[i - 1]) / (leg.share[i] - leg.share[i - 1] || 1); p = [q[0] + (p[0] - q[0]) * t, q[1] + (p[1] - q[1]) * t]; }
      head = at(p); g[i > from ? 'lineTo' : 'moveTo'](...head); if (over) break;
    }
    g.setLineDash([]); g.strokeStyle = faint ? '#ffffff80' : '#fffffff2'; g.lineWidth = faint ? 5 : 7; g.stroke();
    g.setLineDash(sea ? [2, 7] : leg.guess ? [9, 7] : []); g.globalAlpha = faint ? 0.5 : 1; g.strokeStyle = sea ? SEA : RED; g.lineWidth = faint ? 2.5 : 3.5; g.stroke(); g.globalAlpha = 1;
    return head;
  }
  map.layers.push({ z: 20, draw(g, { at }) {
    if (!trip) return; g.save(); g.lineJoin = g.lineCap = 'round';
    const legs = trip.legs, all = !stop, done = Math.floor(reached), part = reached - done;
    if (!all) legs.forEach((l, i) => { if (i >= done) stroke(g, at, l, 1, true); });
    legs.forEach((l, i) => { if (all || i < done) stroke(g, at, l, 1); });
    if (!all && part > 0 && legs[done]) { const [x, y] = stroke(g, at, legs[done], part); g.setLineDash([]); g.beginPath(); g.arc(x, y, 9, 0, 7); g.fillStyle = RED; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
    g.restore();
  } });

  // ---------- moving along it ----------
  const halt = () => { cancelAnimationFrame(frame); clearTimeout(timer); };
  const places = points => points.map(([lat, lon]) => ({ lat, lon }));
  const goTo = n => open({ campaign: trip.id, stop: n }, true);
  function label() { if (playButton) playButton.textContent = playing ? 'Pause' : !stop || stop === trip.stops.length ? 'Play the campaign' : 'Play on'; }
  function rest() { // after a stop: go on, unless it is the last one or has a replay, which is the viewer's choice
    if (!playing) return; const s = trip.stops[stop - 1];
    if (s.replay || stop === trip.stops.length) { playing = false; return label(); } timer = setTimeout(() => goTo(stop + 1), REST);
  }
  function play() { playing = !playing; halt(); if (!playing) { reached = Math.max(0, stop - 1); map.ask(); return label(); } goTo(!stop || stop === trip.stops.length ? 1 : stop + 1); }
  function travel(n) { // draws the stretch that leads to stop n, then settles there
    const leg = trip.legs[n - 2], s = trip.stops[n - 1];
    if (n === 1 || still()) { reached = n - 1; map.go(s, 7); return rest(); }
    map.fit(places(leg.points), 24); const from = performance.now() + 350, time = 1300 + Math.min(2600, leg.length * 90000);
    const step = now => { const t = Math.min(1, Math.max(0, (now - from) / time)); reached = n - 2 + t * t * (3 - 2 * t); map.ask(); if (t < 1) frame = requestAnimationFrame(step); else { reached = n - 1; rest(); } };
    frame = requestAnimationFrame(step);
  }

  // ---------- the panel ----------
  function row(s) {
    const n = el('span', `n ${s.kind} ${s.top ? 'top' : ''}`, s.num), r = btn('row' + (s.top ? ' top' : '') + (s.num === stop ? ' on' : ''), () => press(s), n, el('span', '', el('b', '', s.name), s.replay ? el('span', 'tag', '3D') : null), el('small', '', s.short));
    r.dataset.key = s.key; if (s.num === stop) r.setAttribute('aria-current', 'step'); return r;
  }
  const KINDS = [['book', 'Books'], ['text', 'Original sources'], ['video', 'Videos'], ['wiki', 'Wikipedia']], TONGUES = [['en', 'English'], ['ar', 'Arabic'], ['tr', 'Turkish']];
  function references(s) {
    const pages = TONGUES.filter(([l]) => s.wiki?.[l]).map(([l, by]) => ({ kind: 'wiki', title: decodeURIComponent(s.wiki[l].split('/wiki/')[1]).replaceAll('_', ' '), by, url: s.wiki[l], tongue: l }));
    const all = [...s.refs || [], ...pages]; if (!all.length) return null;
    const line = r => { const a = el('a', '', r.title); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; if (r.tongue) { a.lang = r.tongue; a.dir = 'auto'; } return el('li', '', a, el('small', '', [r.by, r.from && `from ${r.from}`, r.lang].filter(Boolean).join(', '))); };
    return el('div', 'refs', el('h4', '', 'Read and watch'), ...KINDS.map(([kind, name]) => [name, all.filter(r => r.kind === kind)]).filter(([, some]) => some.length)
      .map(([name, some]) => el('div', '', el('h5', '', name), el('ul', '', ...some.map(line)))));
  }
  function card(s) {
    const here = { campaign: trip.id, stop: s.num }, b = battleOf[s.battle], far = battleOf[s.also];
    return el('section', 'now', el('div', '', el('h3', '', s.name), el('p', 'fine', s.date)), el('p', '', s.what), s.army ? el('p', 'fine', `${trip.leader}'s army: ${s.army}`) : null, s.place ? el('p', 'fine', s.place) : null,
      b?.replay ? el('div', 'choose', btn('big', () => toBattle(b, here), 'Watch the 3D replay'), s.num < trip.stops.length ? btn('skip', () => { if (!playing) play(); }, 'Go on without it') : null) : null,
      b ? btn('link', () => toBattle(b, here, true), el('span', '', 'Leaders, forces and losses'), el('i', '', 'Open')) : null,
      far ? btn('link', () => toBattle(far, here), el('span', '', far.name, el('small', '', far.date)), el('i', '', 'Open')) : null, references(s));
  }
  function press(s) { playing = false; goTo(s.num); } // the stop itself offers the replay
  function show(id, n) {
    halt(); const same = trip?.id === id, before = stop; if (!same) playing = false; trip = of[id]; stop = n;
    const move = (d, name, text) => { const b = btn('', () => { playing = false; goTo(stop + d); }, text); b.setAttribute('aria-label', name); b.disabled = stop + d < 1 || stop + d > trip.stops.length; return b; };
    const back = move(-1, 'Previous stop', '‹'), on = move(1, 'Next stop', '›'); playButton = btn('play', play); label();
    const held = document.activeElement?.closest?.('.walk') ? [...document.activeElement.parentNode.children].indexOf(document.activeElement) : -1;
    const walk = el('div', 'walk', back, playButton, on);
    view.replaceChildren(btn('back', () => open({}), '‹ All battles'), el('div', 'sheet',
      el('div', '', el('h2', '', trip.name), el('p', 'when', stop ? `Stop ${stop} of ${trip.stops.length}` : `${span(trip)}. ${trip.stops.length} stops.`)),
      walk, stop ? card(trip.stops[stop - 1]) : el('p', '', trip.about),
      el('div', 'rows', ...trip.stops.map(row)),
      el('p', 'fine', trip.note), el('p', 'fine', 'Sources: ', ...trip.sources.flatMap(([name, url], i) => { const a = el('a', '', name); a.href = url; a.target = '_blank'; a.rel = 'noopener'; return [i ? ', ' : '', a]; }), '.')));
    if (held >= 0) (walk.children[held].disabled ? playButton : walk.children[held]).focus();
    if (stop) view.scrollTop = 0;
    map.setPins(trip.stops); map.mark(stop ? trip.stops[stop - 1].key : null);
    if (!stop) { reached = 0; fit(); } else if (same && before === stop || left === trip.stops[stop - 1].key) { reached = stop - 1; map.go(trip.stops[stop - 1], 18); } else travel(stop);
    left = '';
  }
  function fit() { map.fit(places(trip.legs.flatMap(l => l.points)), 13); }
  function leave() { if (!trip) return; halt(); left = stop ? trip.stops[stop - 1].key : ''; trip = null; playing = false; stop = reached = 0; map.ask(); }

  const centuryOf = y => y < 0 ? -(Math.floor((-y - 1) / 100) + 1) : Math.floor((y - 1) / 100) + 1;
  const touches = (c, age) => centuryOf(c.start) <= age && centuryOf(c.end) >= age;
  const named = c => el('span', '', el('b', '', c.name)), follow = c => () => open({ campaign: c.id });
  let shut = false; // the list of campaigns, folded by the reader
  function links(want) { // one campaign is a button, more of them a short list that folds
    const some = routes.filter(want).sort((a, b) => a.start - b.start); if (!some.length) return [];
    if (some.length === 1) { const [c] = some; return [btn('link trip', follow(c), el('span', '', el('b', '', c.name), el('small', '', `Campaign on the map, ${span(c)}`)), el('i', '', 'Follow'))]; }
    const word = el('i'), rows = el('div', '', ...some.map(c => btn('row', follow(c), el('span'), named(c), el('small', '', span(c)))));
    const head = btn('warname', () => { shut = !shut; set(); }, el('span', '', el('h3', '', 'Follow a campaign'), el('small', '', `${some.length} routes on the map, stop by stop`)), word);
    const set = () => { rows.hidden = shut; word.textContent = shut ? 'Show' : 'Hide'; head.setAttribute('aria-expanded', !shut); }; set();
    return [el('section', 'war trips', head, rows)];
  }
  return { of, show, leave, press, fit, links, touches, get state() { return { trip: trip?.id, stop, reached, playing }; } };
};
}
