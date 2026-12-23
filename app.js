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
let battles, wars, more, events, reading, pages, map, trips, borders, past, list = [];
const at = { century: null, war: null, battle: null, event: null, layers: new Set(['battle', 'explore', 'invent', 'science', 'build', 'art', 'turn', 'harm']), wide: new Set(), campaign: null, stop: 0, replay: false, only3d: false, q: '' };
const warOf = {}, battleOf = {}, inWar = {};

const short = b => b.monthName ? `${b.monthName.slice(0, 3)} ${yr(b.year)}` : yr(b.year);
function prepare() {
  for (const w of wars) { warOf[w.id] = w; inWar[w.id] = []; }
  for (const b of battles) { battleOf[b.id] = b; const m = b.date.match(new RegExp(MONTHS.join('|'))); b.month = m ? MONTHS.indexOf(m[0]) + 1 : null; Object.assign(b, { key: b.id, top: true, kind: /siege|^Fall of/i.test(b.name) ? 'siege' : /^(salamis|actium|dan-no-ura|yamen|lepanto|armada|hansan|trafalgar|tsushima|midway|red-cliffs|bach-dang)$/.test(b.id) ? 'naval' : '' }); inWar[b.war].push(b); }
  more.forEach((b, i) => { Object.assign(b, { key: 'e' + i, kind: b.kind === 'siege' ? 'siege' : b.kind === 'naval battle' ? 'naval' : '' }); inWar[b.war].push(b); });
  for (const b of [...battles, ...more]) { b.monthName = b.month ? MONTHS[b.month - 1] : null; b.short = short(b); }
  // no month on record: keep it after the previous entry of the same year, otherwise at the end of the year
  more.forEach((b, i) => { const p = more[i - 1]; b.order = b.month || (p && p.war === b.war && p.year === b.year ? p.order : 12); });
  for (const w of wars) inWar[w.id].sort((a, b) => a.year - b.year || (a.order || a.month || 12) - (b.order || b.month || 12));
  for (const e of events) e.text = plain([e.name, e.place, e.who, e.what, past.layers.find(l => l[0] === e.layer)[1], yr(e.year)].join(' '));
  for (const b of battles) b.text = plain([b.name, b.country, b.a.name, b.a.led, b.b.name, b.b.led, warOf[b.war].name, warOf[b.war].group || '', yr(b.year)].join(' '));
}
function names() { // what the search also finds in the chosen language
  for (const e of events) e.local = plain([e.name, e.place, e.who].map(tr).join(' ')); for (const b of battles) b.local = plain([b.name, b.country, b.a.name, b.a.led, b.b.name, b.b.led, warOf[b.war].name].map(tr).join(' '));
}
// ---------- panels ----------
// Each panel folds to its name. The choice is kept in the browser, next to the replay's own panels (same key, other names).
const saved = () => { try { return JSON.parse(localStorage.getItem('panels')) || {}; } catch { return {}; } };
const shut = { mapList: !!saved().mapList, mapTime: !!saved().mapTime }, room = { list: 0, time: 0 };
function fold(change) { Object.assign(shut, change); try { localStorage.setItem('panels', JSON.stringify({ ...saved(), ...shut })); } catch { /* private window: the choice lasts until the page closes */ } folds(); }
function folds() {
  const all = shut.mapList && shut.mapTime, view = $('view'); document.body.classList.toggle('nolist', shut.mapList); document.body.classList.toggle('notime', shut.mapTime);
  for (const b of document.querySelectorAll('.fold')) { const off = shut[b.dataset.fold]; b.setAttribute('aria-expanded', !off); b.title = b.ariaLabel = `${off ? 'Show' : 'Hide'} ${b.dataset.fold === 'mapList' ? 'the list' : 'the centuries'}`; }
  $('hide').textContent = all ? 'Show' : 'Hide'; $('hide').ariaLabel = `${all ? 'Show' : 'Hide'} the panels`;
  $('title').textContent = shut.mapList && view.querySelector('h2')?.textContent || 'History explorer'; $('sub').textContent = shut.mapList ? view.querySelector('.when')?.textContent || (at.century || at.q ? $('count')?.textContent || '' : '') : '';
  const on = $('bars').querySelector('[aria-pressed=true]'), c = on && age(+on.dataset.c), y = borders.state.said; $('nowtime').textContent = (c ? c[0].toUpperCase() + c.slice(1) : 'All centuries') + (y ? `, borders of ${y}` : ''); $('nowtime').ariaLabel = `Show the centuries. Now: ${$('nowtime').textContent}`;
  measure();
}
function measure() { const wide = innerWidth >= 900; room.list = wide && shut.mapList ? $('panel').offsetHeight + 16 : 0; room.time = wide ? $('time').offsetHeight + 20 : 0; map.ask(); }
// the part of the map not covered by panels; strip is the height of the folded list, kept clear when fitting but still drawn on
const free = () => { const m = $('map').getBoundingClientRect(), side = innerWidth >= 900 && !shut.mapList ? 396 : 0, strip = room.list; return { x: window.lang?.rtl ? 0 : side, y: strip, strip, w: m.width - side, h: m.height - strip - room.time }; };

// ---------- moving between views ----------
const hash = () => at.replay ? 'replay-' + at.battle : at.battle ? at.battle : at.event ? 'event-' + at.event : at.campaign ? `campaign-${at.campaign}${at.stop ? '/' + at.stop : ''}` : at.war ? 'war-' + at.war : at.century ? `century-${Math.abs(at.century)}${at.century < 0 ? '-bc' : ''}` : '';
function open(change, keep) {
  Object.assign(at, { battle: null, event: null, war: null, campaign: null, stop: 0, replay: false }, change); const h = hash();
  if (location.hash.slice(1) !== h) history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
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
  if (at.campaign) return trips.press(b); if (b.id) return toBattle(b, at.war && { war: at.war });
  map.mark(b.key); map.go(b, 6); for (const r of document.querySelectorAll('.row')) { const on = r.dataset.key === b.key; r.classList.toggle('on', on); if (on) r.scrollIntoView({ block: 'nearest' }); }
}

// ---------- views ----------
// The replay is the viewer's own page (replay/), shown in a frame so the two stay independent.
function showReplay() {
  const box = $('film'), b = at.replay && battleOf[at.battle];
  if (!b) { if (!box.hidden) { box.hidden = true; $('stage').replaceChildren(); } return; }
  $('filmname').textContent = `${b.name}, ${yr(b.year)}`; if (!box.hidden && box.dataset.id === b.id) return;
  const f = el('iframe'); f.title = `3D replay of ${b.name}`; f.allow = 'fullscreen; autoplay'; f.src = `replay/index.html#${b.id}`; f.onload = () => { box.className = 'ready'; if (document.activeElement === $('back') || document.activeElement === document.body) f.focus(); }; box.className = ''; $('stage').replaceChildren(f); box.dataset.id = b.id; box.hidden = false; $('back').focus(); // our own way back shows only until the viewer, which has one, is there
}
const found = b => { const words = plain(at.q).split(/\s+/).filter(Boolean); return words.length ? words.every(w => b.text.includes(w) || b.local.includes(w)) : !at.century || b.century === at.century; };
const layerOf = b => b.layer || 'battle', seen = b => at.layers.has(layerOf(b)) && (!at.only3d || b.replay);
const everything = () => [...battles, ...events].sort((a, b) => a.year - b.year);
const many = (n, one, more) => `${n} ${n === 1 ? one : more}`;
const chip = (b, n) => el('span', `n ${b.kind} ${b.top ? 'top' : ''}`, n ?? '');
function row(b, n, where) { const r = btn('row' + (b.top ? ' top' : ''), () => pick(b), n ? chip(b, n) : el('span'), el('span', '', el('b', '', b.name), b.replay ? el('span', 'tag', '3D') : null, b.note && !b.top && !b.layer ? el('small', 'doubt', b.note) : null), el('small', '', where ? b.short : yr(b.year))); r.dataset.key = b.key; return r; }
function layerSection([id, name], es) { // folded in the full list, open once a century or a search has narrowed it
  const fold = !at.century && !at.q && at.layers.size > 1, shut = fold && !at.wide.has(id), head = el('span', '', el('h3', '', el('i', `n ev ${id}`), name), el('small', '', many(es.length, 'event', 'events')));
  const rows = shut ? null : el('div', es.length > 3 ? 'rows' : '', ...es.map(e => row(e)));
  if (!fold) return el('section', 'war', el('div', 'warname still', head), rows);
  const b = btn('warname', () => { at.wide[shut ? 'add' : 'delete'](id); show(true); $('view').querySelector(`[data-layer=${id}]`).focus(); }, head, el('i', '', shut ? 'Show' : 'Hide')); b.dataset.layer = id; b.setAttribute('aria-expanded', !shut); return el('section', 'war', b, rows);
}
function showList() {
  const all = everything().filter(found); list = all.filter(seen); const fights = list.filter(b => !b.layer), groups = new Map(); for (const b of fights) groups.set(b.war, [...groups.get(b.war) || [], b]);
  const war = at.layers.has('battle'), others = list.length - fights.length, told = [war && (fights.length || !others) && many(fights.length, 'battle', 'battles'), at.layers.size > war && !at.only3d && (others || !fights.length && !war) && many(others, 'event', 'events')].filter(Boolean).join(' and ');
  const count = el('p', '', !at.layers.size ? 'Every layer is off. Turn one on above.' : at.q ? `${told} ${list.length === 1 ? 'matches' : 'match'} “${at.q}”` : at.century ? `${age(at.century)[0].toUpperCase() + age(at.century).slice(1)}: ${told}` : at.only3d ? `${list.length} ${list.length === 1 ? 'battle has' : 'battles have'} a 3D replay so far.` : `${told}.${war ? ' Choose a war to see its other battles and sieges.' : ''}`); count.id = 'count';
  const off = at.q && !at.only3d ? all.filter(b => !at.layers.has(layerOf(b))) : [], more = off.length ? btn('only', () => { for (const b of off) at.layers.add(layerOf(b)); bars(); open({}); }, `Show ${off.length} more from layers that are off`) : null;
  const only = btn('only', () => { at.only3d = !at.only3d; open({}); }, 'Only battles with a 3D replay'); only.setAttribute('aria-pressed', at.only3d);
  $('view').replaceChildren(...[...(at.q || at.only3d || !war ? [] : trips.links(c => !at.century || trips.touches(c, at.century))), count, more, war ? only : null].filter(Boolean),
    ...past.layers.map(l => [l, list.filter(e => e.layer === l[0])]).filter(([, es]) => es.length).map(([l, es]) => layerSection(l, es)),
    ...[...groups].map(([id, bs]) => { const w = warOf[id], n = inWar[id].length;
      return el('section', 'war', btn('warname', () => open({ war: id }), el('span', '', el('h3', '', w.name), el('small', '', span(w))), el('i', '', n > bs.length ? `Show all ${n}` : 'View war')), el('div', bs.length > 3 ? 'rows' : '', ...bs.map(b => row(b)))); }));
  map.setPins(list.map(b => Object.assign(b, { num: 0, rank: 5 + (b.replay ? 1 : 0) }))); map.fit(list, 7);
}
// ---------- layers ----------
function layers() {
  $('layers').replaceChildren(...[['battle', 'Battles'], ...past.layers].map(([id, name]) => {
    const b = btn('', () => { if (!at.layers.delete(id)) at.layers.add(id); if (!at.layers.has('battle') || id !== 'battle') at.only3d = false; bars(); show(true); }, el('i', id === 'battle' ? 'n top' : `n ev ${id}`), name); b.dataset.layer = id; return b; }));
}
function showWar() {
  const w = warOf[at.war], all = inWar[w.id], kin = w.group ? wars.filter(o => o.group === w.group && o !== w) : [], extra = all.filter(b => !b.top).length;
  const key = el('div', 'key', el('span', '', el('i', 'n top'), 'Main battle, with details'), el('span', '', el('i', 'n'), 'Battle'), el('span', '', el('i', 'n siege'), 'Siege'), el('span', '', el('i', 'n naval'), 'At sea'));
  $('view').replaceChildren(btn('back', () => open({}), '‹ All battles'), el('div', 'sheet',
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
  $('view').replaceChildren(btn('back', () => open(backTo || {}), was ? `‹ ${was.name}` : '‹ All battles'), el('div', 'sheet',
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
  if (!keep) $('view').scrollTop = 0; showReplay();
  if (!at.campaign) trips.leave(); if (!at.event) past.leave();
  $('layers').hidden = !!(at.war || at.campaign); for (const b of $('layers').children) b.setAttribute('aria-pressed', at.layers.has(b.dataset.layer));
  if (at.battle) showBattle(); else if (at.event) past.show(at.event, everything().filter(o => o.century === past.of[at.event].century && at.layers.has(layerOf(o))), $('view')); else if (at.campaign) trips.show(at.campaign, at.stop); else if (at.war) showWar(); else showList(); showBorders();
  const c = at.battle ? battleOf[at.battle].century : at.event ? past.of[at.event].century : at.war || at.campaign ? null : at.q ? null : at.century;
  $('every').setAttribute('aria-pressed', !at.battle && !at.event && !at.war && !at.campaign && !at.century && !at.q);
  for (const b of $('bars').children) { const on = +b.dataset.c === c; b.setAttribute('aria-pressed', on); if (on) b.scrollIntoView({ inline: 'center', block: 'nearest' }); }
  folds();
}
function bars() {
  const n = new Map(); if (at.century) n.set(at.century, 0); for (const b of everything()) if (at.layers.has(layerOf(b))) n.set(b.century, (n.get(b.century) || 0) + 1); const most = Math.max(1, ...n.values()), all = [...n.keys()].sort((a, b) => a - b);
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
  map = makeWorld($('map'), tiles, free, NAMES, pick); past = makeEvents({ events, map, open, el, btn, yr }); prepare(); names(); trips = makeCampaigns({ routes, map, battleOf, open, toBattle, view: $('view'), el, btn, yr, span }); borders = makeBorders(map, $('borders'), eras); layers(); bars();
  for (const b of document.querySelectorAll('.fold')) b.onclick = () => fold({ [b.dataset.fold]: !shut[b.dataset.fold] });
  const hide = () => { const off = !(shut.mapList && shut.mapTime); fold({ mapList: off, mapTime: off }); };
  $('hide').onclick = hide; $('nowtime').onclick = () => fold({ mapTime: false }); $('borders').addEventListener('painted', folds); const size = new ResizeObserver(measure); for (const id of ['time', 'panel', 'map']) size.observe($(id));
  $('find').oninput = e => { at.q = e.target.value.trim(); if (at.q) at.century = null; open({}); };
  $('back').onclick = leaveReplay;
  $('in').onclick = () => map.zoom(1.7); $('out').onclick = () => map.zoom(1 / 1.7);
  $('all').onclick = () => at.campaign && !at.battle ? trips.fit() : at.war ? map.fit(inWar[at.war]) : at.battle ? map.go(battleOf[at.battle], 9) : at.event ? past.frame(past.of[at.event]) : map.fit(list, 7);
  addEventListener('message', e => { if (at.replay && e.source === $('stage').firstChild?.contentWindow && e.data?.type === 'back-to-map') leaveReplay(); }); // the viewer's own way back
  addEventListener('hashchange', fromHash); addEventListener('keydown', e => { if (e.key.toLowerCase() === 'h' && !at.replay && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA/.test(e.target.tagName)) return hide(); if (e.key !== 'Escape') return; if (at.replay) leaveReplay(); else if (at.battle || at.event || at.war || at.campaign) open({}); });
  addEventListener('language', () => { names(); layers(); bars(); show(true); map.relabel(); });
  fromHash(); $('load').hidden = true; window.directory = { map, borders, at, open, trips, past };
}
start().catch(e => { console.error(e); $('loadp').textContent = `The directory could not open: ${e.message}`; });
}
