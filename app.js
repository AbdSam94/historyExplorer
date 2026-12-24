// The directory: century strip, layers, list, war view and battle view. All content comes from data/*.json.
{
const $ = id => document.getElementById(id);
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
const btn = (cls, click, ...kids) => { const b = el('button', cls, ...kids); b.onclick = click; return b; };
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const yr = y => y < 0 ? `${-y} BC` : `${y}`;
const span = w => w.start === w.end ? yr(w.start) : w.start < 0 && w.end < 0 ? `${-w.start}–${yr(w.end)}` : w.start < 0 ? `${yr(w.start)} – AD ${w.end}` : `${w.start}–${w.end}`;
const nth = n => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const age = c => c === -99 ? 'before 4000 BC' : `${nth(Math.abs(c))} century${c < 0 ? ' BC' : ''}`;
const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f\u0640\u064b-\u065f]/g, '').replace(/đ/g, 'd').toLowerCase().replace(/ı/g, 'i').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); // Arabic vowel signs and letter variants are left out as well
const tr = s => window.lang?.tr(s) ?? s; // lang/lang.js translates what is on the page; this is for text that has to be known here
const NAMES = [['Europe', 50, 20, 1], ['Asia', 48, 90, 1], ['Africa', 8, 20, 1], ['North America', 45, -102, 1], ['South America', -12, -58, 1], ['Australia', -25, 134, 1],
  ['Spain', 40.2, -4.2, 5], ['France', 46.6, 2.4, 4], ['England', 52.6, -1.4, 7], ['Germany', 51.2, 10, 5], ['Italy', 42.8, 12.4, 5], ['Greece', 39.3, 21.8, 7], ['Turkey', 39, 33.5, 3], ['Egypt', 27, 29.5, 3], ['Syria', 35, 38.5, 5], ['Iraq', 32.8, 43.2, 5], ['Iran', 32.5, 54, 3], ['Saudi Arabia', 24, 44.5, 3], ['Tunisia', 34.2, 9.4, 7], ['Poland', 52, 19.3, 5], ['Ukraine', 49, 31.5, 4], ['Russia', 56, 39, 4], ['Hungary', 47.1, 19.4, 7], ['Serbia', 44, 20.8, 8], ['Bulgaria', 42.7, 25.3, 7], ['India', 22, 79, 3], ['Pakistan', 29.5, 68.5, 4], ['Afghanistan', 33.8, 66, 4], ['China', 32.5, 104, 3], ['Mongolia', 46.5, 103, 4], ['Korea', 37.8, 128, 5], ['Japan', 36.2, 138.3, 4], ['Vietnam', 15, 108, 5], ['Philippines', 12.5, 122.8, 4], ['Ethiopia', 9, 39.5, 3], ['Peru', -9.5, -75.5, 3], ['Mexico', 24, -102.5, 3], ['United States', 39.5, -98, 3], ['Canada', 51, -85, 3], ['Haiti', 19.2, -72.8, 12]];
let battles, wars, more, events, reading, pages, map, trips, borders, past, search, list = [];
const at = { century: null, war: null, battle: null, event: null, layers: new Set(['battle', 'explore', 'invent', 'science', 'build', 'art', 'turn', 'harm']), wide: new Set(), campaign: null, stop: 0, replay: false, kind: null, q: '' };
const LAYERS = [...at.layers], whole = () => at.layers.size === LAYERS.length; // whole: every layer is shown
const warOf = {}, battleOf = {}, inWar = {};

// main battles whose name does not say it
const SIEGES = new Set('alesia sarmizegetusa trench cartagena yorktown dien-bien-phu'.split(' '));
const SEA = new Set('salamis actium red-cliffs bach-dang dan-no-ura yamen koan sluys poyang lepanto armada hansan myeongnyang quiberon-bay trafalgar tsushima jutland pearl-harbor midway leyte-gulf'.split(' '));
const short = b => b.monthName ? `${b.monthName.slice(0, 3)} ${yr(b.year)}` : yr(b.year);
function prepare() {
  for (const w of wars) { warOf[w.id] = w; inWar[w.id] = []; }
  for (const b of battles) { battleOf[b.id] = b; const m = b.date.match(new RegExp(MONTHS.join('|'))); b.month = m ? MONTHS.indexOf(m[0]) + 1 : null; Object.assign(b, { key: b.id, top: true, kind: /siege|^Fall of/i.test(b.name) || SIEGES.has(b.id) ? 'siege' : SEA.has(b.id) ? 'naval' : '' }); inWar[b.war].push(b); }
  more.forEach((b, i) => { Object.assign(b, { key: 'e' + i, kind: b.kind === 'siege' ? 'siege' : b.kind === 'naval battle' ? 'naval' : '' }); inWar[b.war].push(b); });
  for (const b of [...battles, ...more]) { b.monthName = b.month ? MONTHS[b.month - 1] : null; b.short = short(b); }
  // no month on record: keep it after the previous entry of the same year, otherwise at the end of the year
  more.forEach((b, i) => { const p = more[i - 1]; b.order = b.month || (p && p.war === b.war && p.year === b.year ? p.order : 12); });
  for (const w of wars) inWar[w.id].sort((a, b) => a.year - b.year || (a.order || a.month || 12) - (b.order || b.month || 12));
}
function index() { // what the search knows; again after a change of language, because it also finds the translated names
  const time = o => [o.month ? MONTHS[o.month - 1] : '', o.date].join(' '), about = o => [o.what, o.why, o.result].filter(Boolean).join(' ');
  search.fill([
    ...battles.map(b => { const w = warOf[b.war]; return { item: b, type: 'battle', year: b.year, century: b.century, kind: b.kind, fields: [[10, b.name], [6, b.a.led], [6, b.b.led], [5, w.name], [4, w.group], [4, b.a.name], [4, b.b.name], [4, b.country], [3, search.region(b.lat, b.lon)], [2, time(b)], [1, b.what], [1, b.why], [1, b.result]] }; }),
    ...more.map(b => { const w = warOf[b.war]; return { item: b, type: 'small', year: b.year, century: b.year < 0 ? Math.floor(b.year / 100) : Math.ceil(b.year / 100), kind: b.kind, fields: [[8, b.name], [4, w.name], [3, w.group], [2.5, search.region(b.lat, b.lon)], [2, time(b)]] }; }),
    ...wars.map(w => ({ item: w, type: 'war', year: w.start, end: w.end, fields: [[10, w.name], [5, w.group], [1, w.about]] })),
    ...Object.values(trips.of).map(c => ({ item: c, type: 'trip', year: c.start, end: c.end, fields: [[10, c.name], [8, c.leader], [1, c.about]] })),
    ...Object.values(trips.of).flatMap(c => c.stops.filter(s => !s.battle).map(s => ({ item: s, type: 'stop', trip: c, year: s.year ?? c.start, kind: s.kind, fields: [[4.5, s.name], [4, c.name], [1, s.what]] }))),
    ...events.map(e => ({ item: e, type: 'event', year: e.year, century: e.century, fields: [[10, e.name], [6, e.who], [5, e.place], [3, past.layers.find(l => l[0] === e.layer)[1]], [3, search.region(e.lat, e.lon)], [1, e.what], [1, e.why]] }))
  ]);
}
// ---------- panels ----------
// Each panel folds to its name. The choice is kept in the browser, next to the replay's own panels (same key, other names).
const saved = () => { try { return JSON.parse(localStorage.getItem('panels')) || {}; } catch { return {}; } };
const shut = { mapList: !!saved().mapList, mapTime: !!saved().mapTime }, room = { list: 0, time: 0, top: 0, sheet: 0 };
const wide = () => innerWidth >= 900 || innerWidth > 600 && innerHeight <= 500; // the list stands at the side: a large window, or a phone held sideways
const sheet = window.makeSheet({ panel: $('panel'), head: $('head'), view: $('view'), find: $('find'), folded: () => shut.mapList, fold: off => fold({ mapList: off }), changed: () => { if (map) measure(); } });
function fold(change) { Object.assign(shut, change); try { localStorage.setItem('panels', JSON.stringify({ ...saved(), ...shut })); } catch { /* private window: the choice lasts until the page closes */ } folds(); }
function folds() {
  const all = shut.mapList && shut.mapTime, view = $('view'); document.body.classList.toggle('nolist', shut.mapList); document.body.classList.toggle('notime', shut.mapTime);
  for (const b of document.querySelectorAll('.fold')) { const off = shut[b.dataset.fold]; b.setAttribute('aria-expanded', !off); b.title = b.ariaLabel = `${off ? 'Show' : 'Hide'} ${b.dataset.fold === 'mapList' ? 'the list' : 'the centuries'}`; }
  $('hide').textContent = all ? 'Show' : 'Hide'; $('hide').ariaLabel = `${all ? 'Show' : 'Hide'} the panels`;
  $('title').textContent = shut.mapList && view.querySelector('h2')?.textContent || 'History explorer'; $('sub').textContent = shut.mapList ? view.querySelector('.when')?.textContent || (at.century || at.q ? $('count')?.textContent || '' : '') : '';
  const on = $('bars').querySelector('[aria-pressed=true]'), c = on && age(+on.dataset.c), y = borders.state.said; $('nowtime').textContent = (c ? c[0].toUpperCase() + c.slice(1) : 'All centuries') + (y ? `, borders of ${y}` : ''); $('nowtime').ariaLabel = `Show the centuries. Now: ${$('nowtime').textContent}`;
  measure();
}
function measure() {
  const side = wide(), up = sheet.on(), css = document.documentElement.style; room.list = side && shut.mapList ? $('panel').offsetHeight + 16 : 0; room.time = side ? $('time').offsetHeight + 20 : 0;
  room.top = up ? $('time').offsetTop + $('time').offsetHeight : 0; room.sheet = up ? sheet.room() : 0; if (up) { css.setProperty('--under', `${room.top + 8}px`); css.setProperty('--lift', `${room.sheet}px`); } map.ask();
}
// the part of the map not covered by panels; strip is the height of what floats above it, kept clear when fitting but still drawn on.
// On a phone the sheet moves up and down over the map: tall is the height the scale is worked out from, so that the map does not grow and shrink with it.
const free = () => {
  const m = $('map').getBoundingClientRect(); if (sheet.on()) return { x: 0, y: room.top, strip: room.top, w: m.width, h: m.height - room.top - room.sheet, tall: m.height * 0.46 };
  const side = wide() && !shut.mapList ? $('panel').offsetWidth + 24 : 0, strip = room.list; return { x: window.lang?.rtl ? 0 : side, y: strip, strip, w: m.width - side, h: m.height - strip - room.time };
};

// ---------- moving between views ----------
const level = () => at.replay ? 3 : at.battle || at.event ? 2 : at.war || at.campaign ? 1 : 0, page = () => at.battle || at.event || at.war || at.campaign || `list ${at.q} ${at.century} ${at.kind}`;
const tops = new Map(); let shown = { level: 0, page: '' }; // how far each view was scrolled, for the way back
const hash = () => at.replay ? 'replay-' + at.battle : at.battle ? at.battle : at.event ? 'event-' + at.event : at.campaign ? `campaign-${at.campaign}${at.stop ? '/' + at.stop : ''}` : at.war ? 'war-' + at.war : at.century ? `century-${Math.abs(at.century)}${at.century < 0 ? '-bc' : ''}` : '';
function open(change, keep) {
  const trip = at.campaign; Object.assign(at, { battle: null, event: null, war: null, campaign: null, stop: 0, replay: false }, change); const h = hash();
  // a new view is a step for the browser's Back button; the next stop of the same campaign is not
  if (location.hash.slice(1) !== h) history[trip && trip === at.campaign ? 'replaceState' : 'pushState'](null, '', h ? '#' + h : location.pathname + location.search);
  show(keep);
}
function fromHash() {
  const h = decodeURIComponent(location.hash.slice(1)), c = h.match(/^century-(\d+)(-bc)?$/); Object.assign(at, { battle: null, event: null, war: null, century: null, campaign: null, stop: 0, replay: false }); backTo = null;
  const trip = h.match(/^campaign-([a-z0-9-]+)(?:\/(\d+))?$/); if (trip && trips.of[trip[1]]) { at.campaign = trip[1]; at.stop = Math.min(+trip[2] || 0, trips.of[trip[1]].stops.length); return show(); }
  const old = h.startsWith('event-') && past.of[h.slice(6)]; if (old) { at.event = old.id; return show(); }
  const film = battleOf[h.replace(/^replay-/, '')]; if (battleOf[h]) at.battle = h; else if (film) { at.battle = film.id; at.replay = !!film.replay; } else if (h.startsWith('war-') && warOf[h.slice(4)]) at.war = h.slice(4); else if (c) at.century = +c[1] * (c[2] ? -1 : 1); show();
}
let backTo = null; // where a battle was opened from: { war } or { campaign, stop }
const leaveReplay = () => backTo?.campaign ? open(backTo) : open({ battle: at.battle });
const toBattle = (b, from, still) => { backTo = from || null; open({ battle: b.id, replay: !!b.replay && !still }); }; // pressing a battle opens its replay when there is one
function pick(b) { // a pin or a row
  if (b.layer) return open({ event: b.id });
  if (at.campaign) return trips.press(b); if (!b.id && !at.war) open({ war: b.war }); if (b.id) return toBattle(b, at.war && { war: at.war });
  map.mark(b.key); map.go(b, 6); for (const r of document.querySelectorAll('.row')) { const on = r.dataset.key === b.key; r.classList.toggle('on', on); if (on) r.scrollIntoView({ block: 'nearest' }); }
}

// ---------- views ----------
// The replay is the viewer's own page (replay/), shown in a frame so the two stay independent.
// When a replay has played to its end, a small card offers what comes next: the next stop of the campaign, the next battle of the war, or the next one in time.
function follows(b) {
  const trip = backTo?.campaign && trips.of[backTo.campaign], stop = trip?.stops[backTo.stop]; if (trip) return stop ? ['Next stop', `${stop.name}, ${stop.short}`, () => open({ campaign: trip.id, stop: stop.num })] : null;
  const later = l => l.slice(l.indexOf(b) + 1).find(o => o.replay), next = later(inWar[b.war]) || later(battles); return next ? ['Next battle', `${next.name}, ${yr(next.year)}`, () => toBattle(next, backTo)] : null;
}
let watch = 0;
function watchEnd(f, b) {
  const card = $('after'); let ran = false; clearInterval(watch); card.hidden = true; if (!f) return;
  watch = setInterval(() => { let s = null; try { s = f.contentWindow.explorer?.state; } catch { return clearInterval(watch); } if (!s) return;
    if (s.sec < s.total - 0.05) { ran ||= s.playing; card.hidden = true; } else if (ran) { ran = false; const next = follows(b); if (!next) return; const [kind, name, go] = next, close = btn('shut', () => { card.hidden = true; f.focus(); }, '×'); close.setAttribute('aria-label', 'Close');
      card.style.bottom = `calc(${getComputedStyle(f.contentDocument.documentElement).getPropertyValue('--dock') || '112px'} + 12px)`; card.replaceChildren(btn('go', go, el('small', '', kind), el('b', '', name)), close); card.hidden = false; } }, 400);
}
function showReplay() {
  const box = $('film'), b = at.replay && battleOf[at.battle];
  if (!b) { watchEnd(); if (!box.hidden) { box.hidden = true; $('stage').replaceChildren(); } return; }
  $('filmname').textContent = `${b.name}, ${yr(b.year)}`; if (!box.hidden && box.dataset.id === b.id) return;
  const f = el('iframe'); f.title = `3D replay of ${b.name}`; f.allow = 'fullscreen; autoplay'; f.src = `replay/index.html#${b.id}`; f.onload = () => { box.className = 'ready'; try { f.contentWindow.addEventListener('keydown', e => { if (e.key === 'Escape' && !e.defaultPrevented && !f.contentDocument.querySelector('dialog[open], #menu:not([hidden]), #info:not([hidden])')) leaveReplay(); }); } catch { /* the replay lives elsewhere: its own way back remains */ } if (document.activeElement === $('back') || document.activeElement === document.body) f.focus(); }; box.className = ''; $('stage').replaceChildren(f); watchEnd(f, b); box.dataset.id = b.id; box.hidden = false; $('back').focus(); // our own way back shows only until the viewer, which has one, is there
}
const found = b => !at.century || b.century === at.century;
const layerOf = b => b.layer || 'battle', seen = b => at.layers.has(layerOf(b)) && (!at.kind || !b.layer && (b.kind || 'land') === at.kind);
const everything = () => [...battles, ...events].sort((a, b) => a.year - b.year);
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const chip = (b, n) => el('span', `n ${b.kind} ${b.top ? 'top' : ''}`, n ?? '');
function row(b, n, where) { const r = btn('row' + (b.top ? ' top' : ''), () => pick(b), n ? chip(b, n) : el('span'), el('span', '', el('b', '', b.name), b.replay ? el('span', 'tag', '3D') : null, b.note && !b.top && !b.layer ? el('small', 'doubt', b.note) : null), el('small', '', where ? b.short : yr(b.year))); r.dataset.key = b.key; return r; }
function layerSection([id, name], es) { // folded in the full list, open once a century or a search has narrowed it
  const fold = !at.century && at.layers.size > 1, shut = fold && !at.wide.has(id), head = el('span', '', el('h3', '', el('i', `n ev ${id}`), name), el('small', '', many(es.length, 'event', 'events')));
  const rows = shut ? null : el('div', es.length > 3 ? 'rows' : '', ...es.map(e => row(e)));
  if (!fold) return el('section', 'war', el('div', 'warname still', head), rows);
  const b = btn('warname', () => { at.wide[shut ? 'add' : 'delete'](id); show(true); $('view').querySelector(`[data-layer=${id}]`).focus(); }, head, el('i', '', shut ? 'Show' : 'Hide')); b.dataset.layer = id; b.setAttribute('aria-expanded', !shut); return el('section', 'war', b, rows);
}
function kinds() { // which battles: all, on land, sieges, at sea
  return el('div', 'kinds', ...[[null, 'All battles'], ['land', 'On land'], ['siege', 'Sieges'], ['naval', 'At sea']].map(([k, name]) => { const b = btn('only', () => { at.kind = k; bars(); open({}, true); $('view').querySelector('.only[aria-pressed=true]').focus(); }, name); b.setAttribute('aria-pressed', at.kind === k); return b; }));
}
function showList() {
  if (at.q) return showFound();
  list = everything().filter(b => found(b) && seen(b)); const fights = list.filter(b => !b.layer), groups = new Map(); for (const b of fights) groups.set(b.war, [...groups.get(b.war) || [], b]);
  const war = at.layers.has('battle'), others = list.length - fights.length, told = [war && (fights.length || !others) && many(fights.length, 'battle', 'battles'), others && many(others, 'event', 'events')].filter(Boolean).join(' and ') || many(0, 'event', 'events');
  const count = el('p', '', at.century ? `${age(at.century)[0].toUpperCase() + age(at.century).slice(1)}: ${told}` : `${told}.${war ? ' Choose a war to see its other battles and sieges.' : ''}`); count.id = 'count';
  const rest = past.layers.map(l => [l, list.filter(e => e.layer === l[0])]).filter(([, es]) => es.length).map(([l, es]) => layerSection(l, es));
  const fought = [war ? kinds() : null, ...[...groups].map(([id, bs]) => { const w = warOf[id], n = inWar[id].length;
    return el('section', 'war', btn('warname', () => open({ war: id }), el('span', '', el('h3', '', w.name), el('small', '', span(w))), el('i', '', n > bs.length ? `Show all ${n}` : 'View war')), el('div', bs.length > 3 ? 'rows' : '', ...bs.map(b => row(b)))); })].filter(Boolean);
  // in the full list the folded layers stand first; in one century, where they are open, the battles do
  $('view').replaceChildren(...(at.kind || !war ? [] : trips.links(c => !at.century || trips.touches(c, at.century))), count, ...(at.century ? [...fought, ...rest] : [...rest, ...fought]));
  map.setPins(list.map(b => Object.assign(b, { num: 0, rank: 5 + (b.replay ? 1 : 0) }))); map.fit(list, 7);
}
// ---------- search ----------
const FEW = 6; // results of one kind shown before "Show all"
function showFound() {
  const { hits, near } = search.find(at.q), words = at.q.split(/\s+/).length, top = hits[0]?.score || 0, clear = hits.filter(h => h.score >= 1.6 * words), all = top / words >= 4 && clear.length ? clear : hits; // words that only stand in a description count when no name fits
  const on = h => at.layers.has(h.type === 'event' ? h.item.layer : 'battle'), some = all.filter(on), hidden = all.length - some.length;
  const sort = [['Wars and campaigns', h => h.type === 'war' || h.type === 'trip'], ['Main battles', h => h.type === 'battle'], ['Smaller battles and sieges', h => h.type === 'small'], ['Stops of a campaign', h => h.type === 'stop'], ...past.layers.map(([id, name]) => [name, h => h.type === 'event' && h.item.layer === id, id])];
  const line = h => { const b = h.item; if (h.type === 'war') return btn('row top', () => open({ war: b.id }), el('span'), el('span', '', el('b', '', b.name), el('small', 'doubt', many(inWar[b.id].length, 'battle', 'battles'))), el('small', '', span(b)));
    if (h.type === 'trip') return btn('row top', () => open({ campaign: b.id }), el('span'), el('span', '', el('b', '', b.name), el('small', 'doubt', `${b.stops.length} stops`)), el('small', '', span(b)));
    if (h.type === 'stop') return btn('row', () => open({ campaign: h.trip.id, stop: b.num }), chip(b), el('span', '', el('b', '', b.name), el('small', 'doubt', h.trip.name)), el('small', '', b.short));
    const r = row(b, null, true); r.classList.add('hit'); r.children[0].replaceWith(chip(b)); if (!r.querySelector('.doubt')) r.children[1].append(el('small', 'doubt', b.layer ? b.place : warOf[b.war].name)); return r; };
  const weight = ([, [h]]) => h.score * (h.type === 'stop' ? 0.4 : 1); // battles stand before a campaign that only passes through
  const count = el('p', '', !hits.length ? `Nothing found for “${at.q}”. Try a person, a place, a war, a year or a century.` : near ? `Nothing is called “${at.q}”. This comes closest:` : `${many(some.length, 'result', 'results')} for “${at.q}”`); count.id = 'count';
  const rest = hidden ? btn('only', () => { LAYERS.forEach(l => at.layers.add(l)); bars(); open({}); }, `Show ${hidden} more from layers that are off`) : null;
  $('view').replaceChildren(...[count, rest].filter(Boolean), ...sort.map(([name, of, layer]) => [name, some.filter(of), layer]).filter(s => s[1].length).sort((a, b) => weight(b) - weight(a)).map(([name, hs, layer]) => {
    const long = hs.length > FEW + 2 && !at.wide.has('found ' + name), part = long ? hs.slice(0, FEW) : hs;
    return el('section', 'war', el('div', 'warname still', el('span', '', el('h3', '', layer ? el('i', `n ev ${layer}`) : null, name))), el('div', part.length > 3 ? 'rows' : '', ...part.map(line)), long ? btn('only', () => { at.wide.add('found ' + name); show(true); }, `Show all ${hs.length}`) : null);
  }));
  const best = new Map(some.map(h => [h.item, h.score])); list = some.filter(h => h.item.lat != null && h.type !== 'stop').map(h => h.item); const lands = list.length ? list : some.flatMap(h => h.type === 'war' ? inWar[h.item.id] : h.type === 'trip' ? h.item.stops : h.type === 'stop' ? [h.item] : []);
  map.setPins(lands.map(b => Object.assign(b, { num: 0, rank: 4 + Math.min(4, (best.get(b) || 0) / top * 4) }))); map.fit(lands, 7);
}
// ---------- layers ----------
// With everything shown, pressing one layer shows only that one; more can be added. Without any left, all are back.
function layers() {
  const press = id => { if (id === 'all' || whole()) at.layers = new Set(id === 'all' ? LAYERS : [id]); else if (!at.layers.delete(id)) at.layers.add(id); if (!at.layers.size) at.layers = new Set(LAYERS); if (!at.layers.has('battle')) at.kind = null; bars(); show(); };
  $('layers').replaceChildren(...[['all', 'All'], ['battle', 'Battles'], ...past.layers].map(([id, name]) => { const b = btn('', () => press(id), id === 'all' ? null : el('i', id === 'battle' ? 'n top' : `n ev ${id}`), name); b.dataset.layer = id; return b; }));
}
const toList = () => at.q ? '‹ Search results' : '‹ All battles';
function showWar() {
  const w = warOf[at.war], all = inWar[w.id], kin = w.group ? wars.filter(o => o.group === w.group && o !== w) : [], extra = all.filter(b => !b.top).length;
  const key = el('div', 'key', el('span', '', el('i', 'n top'), 'Main battle, with details'), el('span', '', el('i', 'n'), 'Battle'), el('span', '', el('i', 'n siege'), 'Siege'), el('span', '', el('i', 'n naval'), 'At sea'));
  $('view').replaceChildren(btn('back', () => open({}), toList()), el('div', 'sheet',
    el('div', '', el('h2', '', w.name), el('p', 'when', `${span(w)}. ${all.length} ${all.length === 1 ? 'battle' : 'battles and sieges'} on the map.`)), el('p', '', w.about), ...trips.links(c => [c.war].flat().includes(w.id)), key,
    el('div', 'rows', ...all.map((b, i) => row(b, i + 1, true))),
    el('p', 'fine', extra ? 'These are the main battles and sieges, not a complete list. Most dates and places were compared with Wikipedia (edition of October 2025). Some pins are approximate.' : 'No other battles of this war are recorded well enough to place here.'), references(null, w.wiki),
    ...(kin.length ? [el('h3', '', `Also part of the ${w.group}`), ...kin.map(o => btn('link', () => open({ war: o.id }), el('span', '', o.name, el('small', '', span(o))), el('i', '', `${inWar[o.id].length}`)))] : [])));
  map.setPins(all.map((b, i) => Object.assign(b, { num: i + 1, rank: b.top ? 6 : 4 }))); map.fit(all);
}
const KINDS = [['book', 'Books'], ['text', 'Original sources'], ['article', 'Articles'], ['video', 'Videos'], ['wiki', 'Wikipedia']];
const TONGUES = [['en', 'English'], ['ar', 'Arabic'], ['tr', 'Turkish']];
function references(own, wiki) { // wiki: { en: address, ar?, tr? }
  const refs = [...own || [], ...TONGUES.filter(([l]) => wiki?.[l]).map(([l, by]) => ({ kind: 'wiki', title: decodeURIComponent(wiki[l].split('/wiki/')[1]).replaceAll('_', ' '), by, url: wiki[l], tongue: l }))];
  if (!refs.length) return null;
  const line = r => { const a = el('a', '', r.title); a.href = r.url; a.target = '_blank'; a.rel = 'noopener'; if (r.tongue) a.lang = r.tongue; return el('li', '', a, el('small', '', [r.by, r.from && `from ${r.from}`, r.lang].filter(Boolean).join(', '))); };
  return el('div', 'refs', el('h4', '', 'Read and watch'), ...KINDS.map(([kind, name]) => [name, refs.filter(r => r.kind === kind)]).filter(([, some]) => some.length)
    .map(([name, some]) => el('div', '', el('h5', '', name), el('ul', '', ...some.map(line)))));
}
// each leader's name opens the Wikipedia page, in the chosen language if there is one
function leaders(b, led) {
  const page = n => { const p = pages[`${b.id}:${n}`] || pages[n]; return p && (p[window.lang?.now] || p.en); }, names = page(led) ? [led] : led.split(', ');
  return names.flatMap((n, i) => { const url = page(n), a = el(url ? 'a' : 'span', '', n); if (url) { a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.title = 'Wikipedia'; } return i ? [window.lang?.rtl ? '، ' : ', ', a] : [a]; });
}
function showBattle() {
  const b = battleOf[at.battle], w = warOf[b.war], i = battles.indexOf(b), n = inWar[w.id].length, was = backTo && (backTo.war ? warOf[backTo.war] : trips.of[backTo.campaign]);
  const side = (x, c) => el('section', c, el('h3', '', x.name), el('dl', '', ...[['Leaders', x.led], ['Forces', x.force], ['Losses', x.losses]].map(([k, v]) => el('div', '', el('dt', '', k), k === 'Leaders' ? el('dd', '', ...leaders(b, v)) : el('dd', '', v)))));
  const src = el('a', '', 'Wikipedia'); src.href = b.source; src.target = '_blank'; src.rel = 'noopener';
  const watch = b.replay ? btn('big', () => open({ battle: b.id, replay: true }), 'Watch the 3D replay') : el('p', 'fine none', 'The 3D replay of this battle isn’t made yet.');
  const step = d => { const o = battles[i + d]; return o ? btn('', () => toBattle(o, null, true), `${d < 0 ? '‹ ' : ''}${o.name}, ${yr(o.year)}${d > 0 ? ' ›' : ''}`) : null; };
  $('view').replaceChildren(btn('back', () => open(backTo || {}), was ? `‹ ${was.name}` : toList()), el('div', 'sheet',
    el('div', '', el('h2', '', b.name), el('p', 'when', `${b.date}. ${b.country}`)), watch,
    btn('link', () => open({ war: w.id }), el('span', '', w.name, el('small', '', span(w))), el('i', '', n > 1 ? `Map all ${n}` : 'View war')),
    ...trips.links(c => c.stops.some(s => s.battle === b.id)),
    el('p', 'res', b.result), el('div', 'sides', side(b.a, ''), side(b.b, '')), el('p', '', b.what), el('p', '', b.why),
    b.placeNote ? el('p', 'fine', `Place on the map: ${b.placeNote}`) : null,
    el('p', 'fine', 'Numbers are estimates and often disputed. ', b.checked ? (b.numbersChecked ? '' : 'The losses here are not yet checked against a source. ') : 'This entry is not yet checked against a source. ', 'Read more: ', src, '.'), references(reading[b.id], b.wiki), el('div', 'step', ...[step(-1), step(1)].filter(Boolean))));
  const around = everything().filter(o => o === b || o.century === b.century && at.layers.has(layerOf(o))); map.setPins(around.map(o => Object.assign(o, { num: 0, rank: 5 }))); map.mark(b.key); map.go(b, 9);
}
function showBorders() {
  const mapped = y => y > -1700; // the oldest map is of 1500 BC
  const b = battleOf[at.battle] || past.of[at.event], c = trips.of[at.campaign], w = c || warOf[at.war];
  if (b) mapped(b.year) ? borders.battle(b.year, b.century, !!b.layer) : borders.off(); else if (w) borders.span(w.start, w.end); else if (at.century && !at.q) { const of = l => l.filter(b => b.century === at.century).map(b => b.year), ys = of(battles).length ? of(battles) : of(events), y = ys[ys.length >> 1]; mapped(y) ? borders.century(at.century, y) : borders.off(); } else borders.off();
}
function show(keep) {
  const now = { level: level(), page: page() }, other = now.page !== shown.page; tops.set(shown.page, $('view').scrollTop); const up = now.level < shown.level; if (!keep) $('view').scrollTop = 0; showReplay(); map.rest(at.replay); document.body.classList.toggle('home', !now.level); if (other && sheet.tall && document.activeElement !== $('find')) sheet.set('half');
  if (!at.campaign) trips.leave(); if (!at.event) past.leave();
  $('layers').hidden = !!(at.war || at.campaign); for (const b of $('layers').children) b.setAttribute('aria-pressed', whole() ? b.dataset.layer === 'all' : at.layers.has(b.dataset.layer)); $('layers').classList.toggle('some', !whole());
  if (at.battle) showBattle(); else if (at.event) past.show(at.event, everything().filter(o => o.century === past.of[at.event].century && at.layers.has(layerOf(o))), $('view')); else if (at.campaign) trips.show(at.campaign, at.stop); else if (at.war) showWar(); else showList(); showBorders();
  const c = at.battle ? battleOf[at.battle].century : at.event ? past.of[at.event].century : at.war || at.campaign ? null : at.q ? null : at.century;
  $('every').setAttribute('aria-pressed', !at.battle && !at.event && !at.war && !at.campaign && !at.century && !at.q);
  const w = !at.battle && (at.war ? warOf[at.war] : trips.of[at.campaign]), cent = y => y < 0 ? -Math.ceil(-y / 100) : Math.ceil(y / 100); let first = null;
  for (const b of $('bars').children) { const n = +b.dataset.c, on = n === c, spans = !!w && n >= cent(w.start) && n <= cent(w.end); b.setAttribute('aria-pressed', on); b.classList.toggle('in', spans); if (on || spans) first ||= b; }
  const centre = () => first?.scrollIntoView({ inline: 'center', block: 'nearest' }); centre(); if (window.lang && lang.now !== 'en') setTimeout(centre, 60); // again once the names are translated, which changes their width
  if (up && tops.get(now.page)) $('view').scrollTop = tops.get(now.page); shown = now;
  folds();
}
function bars() {
  const n = new Map(); if (at.century) n.set(at.century, 0); for (const b of everything()) if (seen(b)) n.set(b.century, (n.get(b.century) || 0) + 1); const most = Math.max(1, ...n.values()), all = [...n.keys()].sort((a, b) => a - b);
  $('bars').replaceChildren(...all.map(c => { const k = n.get(c); const u = el('u'); u.style.height = 5 + k / most * 22 + 'px'; const b = btn('', () => century(c), u, c === -99 ? 'Early' : nth(Math.abs(c)), el('em', '', c < 0 ? 'BC' : 'AD')); b.dataset.c = c; b.title = b.ariaLabel = `${age(c)}, ${k} on the map`; return b; }));
  const move = d => { if (!all.length) return; const now = at.battle ? battleOf[at.battle].century : at.event ? past.of[at.event].century : at.century, i = all.indexOf(now); century(all[i < 0 ? (d > 0 ? 0 : all.length - 1) : Math.min(all.length - 1, Math.max(0, i + d))]); };
  $('prev').onclick = () => move(-1); $('next').onclick = () => move(1); $('every').onclick = () => century(null);
}
function century(c) { at.q = $('find').value = ''; open({ century: c }); }

async function start() {
  await window.lang?.ready;
  const get = async f => { const r = await fetch(f); if (!r.ok) throw new Error(`${f} answered ${r.status}`); return r.json(); };
  let tiles, films, routes, eras; [battles, wars, more, events, tiles, films, routes, eras, reading, pages] = await Promise.all(['data/battles.json', 'data/wars.json', 'data/engagements.json', 'data/events.json', 'map/tiles.json', 'replay/battles/index.json', 'data/campaigns.json', 'borders/index.json', 'data/reading.json', 'replay/leaders.json'].map(get));
  const made = new Set(films.map(f => f.id)); for (const b of battles) b.replay = made.has(b.id);
  map = makeWorld($('map'), tiles, free, NAMES, pick); past = makeEvents({ events, map, open, el, btn, yr }); prepare(); trips = makeCampaigns({ routes, map, battleOf, open, toBattle, view: $('view'), el, btn, yr, span }); borders = makeBorders(map, $('borders'), eras); search = makeSearch({ plain, tr }); index(); layers(); bars();
  for (const b of document.querySelectorAll('.fold')) b.onclick = () => fold({ [b.dataset.fold]: !shut[b.dataset.fold] });
  const hide = () => { const off = !(shut.mapList && shut.mapTime); fold({ mapList: off, mapTime: off }); };
  $('hide').onclick = hide; $('nowtime').onclick = () => fold({ mapTime: false }); $('borders').addEventListener('painted', folds); const size = new ResizeObserver(measure); for (const id of ['time', 'panel', 'map']) size.observe($(id));
  let soon = 0; const look = () => { clearTimeout(soon); soon = 0; const q = $('find').value.trim(); if (q === at.q && !at.battle && !at.event && !at.war && !at.campaign) return; for (const k of at.wide) if (k.startsWith('found ')) at.wide.delete(k); at.q = q; if (q) { at.century = null; if (at.kind) { at.kind = null; bars(); } } open({}); };
  $('find').oninput = () => { clearTimeout(soon); soon = setTimeout(look, 110); };
  const results = () => [...$('view').querySelectorAll('.row, .link, .warname:not(.still)')].filter(b => b.offsetParent);
  $('find').onkeydown = e => { if (e.key === 'Enter') { look(); if (sheet.on()) $('find').blur(); else $('view').querySelector('.row')?.click(); } else if (e.key === 'ArrowDown') { if (soon) look(); results()[0]?.focus(); e.preventDefault(); } };
  $('view').onkeydown = e => { const d = { ArrowDown: 1, ArrowUp: -1 }[e.key], all = d ? results() : [], i = all.indexOf(document.activeElement); if (i < 0) return; e.preventDefault(); (all[i + d] || (d < 0 ? $('find') : all[i])).focus(); };
  $('back').onclick = leaveReplay;
  $('in').onclick = () => map.zoom(1.7); $('out').onclick = () => map.zoom(1 / 1.7);
  $('all').onclick = () => at.campaign && !at.battle ? trips.fit() : at.war ? map.fit(inWar[at.war]) : at.battle ? map.go(battleOf[at.battle], 9) : at.event ? past.frame(past.of[at.event]) : map.fit(list, 7);
  addEventListener('message', e => { if (at.replay && e.source === $('stage').firstChild?.contentWindow && e.data?.type === 'back-to-map') leaveReplay(); }); // the viewer's own way back
  for (const t of ['popstate', 'hashchange']) addEventListener(t, () => { if (location.hash.slice(1) !== hash()) fromHash(); });
  addEventListener('keydown', e => { // keys of the map: arrows move it, + and - zoom, 0 fits, / goes to the search
    if (at.replay || e.metaKey || e.ctrlKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (way) { if (!e.target.closest('#view, #time')) { map.pan(way[0] * 140, way[1] * 140); e.preventDefault(); } } else if (e.key === '+' || e.key === '=') map.zoom(1.7); else if (e.key === '-') map.zoom(1 / 1.7); else if (e.key === '0') $('all').click(); else if (e.key === '/') { if (shut.mapList) fold({ mapList: false }); $('find').focus(); $('find').select(); e.preventDefault(); }
  });
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'h' && !at.replay && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA/.test(e.target.tagName)) return hide(); if (e.key !== 'Escape') return; if (at.replay) leaveReplay(); else if (at.battle || at.event || at.war || at.campaign) open({}); });
  addEventListener('language', () => { index(); layers(); bars(); show(true); map.relabel(); });
  fromHash(); $('load').hidden = true; window.directory = { map, borders, at, open, trips, past };
}
start().catch(e => { console.error(e); $('loadp').textContent = `The directory could not open: ${e.message}`; });
}
