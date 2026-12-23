// Search over battles, smaller battles, wars, campaigns and events, in English and in the chosen language.
// Every entry has fields with a weight: a hit in a name counts more than one in a description. All words must be found.
// When nothing fits, it tries again without "siege", "battle" and the like, and then with small spelling mistakes.
{
const split = s => s.replace(/['’`ʿʾ]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
// other names for the same thing: the word typed, and what it may also mean. Several words in one entry must stand together in a field
const ALSO = {
  istanbul: 'constantinople', konstantinopolis: 'constantinople', konstantiniyye: 'constantinople', byzantium: 'byzantine,constantinople', canakkale: 'gallipoli', gelibolu: 'gallipoli', dardanelles: 'gallipoli',
  fatih: 'mehmed ii', kanuni: 'suleiman', salahuddin: 'saladin', selahaddin: 'saladin', salahaddin: 'saladin', salah: 'saladin', cengiz: 'genghis', chinggis: 'genghis', temujin: 'genghis', tamerlane: 'timur', timurlenk: 'timur', iskender: 'alexander', iskandar: 'alexander', ataturk: 'mustafa kemal',
  dday: 'd day', volgograd: 'stalingrad', edirne: 'adrianople', persia: 'iran,persian', persians: 'persian', ussr: 'soviet', soviets: 'soviet', usa: 'united states,american', us: 'united states', america: 'united states,american,americas', uk: 'britain,british', holland: 'netherlands,dutch', peking: 'beijing', zhongdu: 'beijing', nazi: 'germany,german', nazis: 'germany,german',
  makkah: 'mecca', mekke: 'mecca', madinah: 'medina', medine: 'medina', quds: 'jerusalem', kudus: 'jerusalem', halab: 'aleppo', halep: 'aleppo', sham: 'damascus', vikings: 'viking', turks: 'turkish,ottoman,seljuk', arabs: 'arab', mongols: 'mongol', romans: 'roman,rome', greeks: 'greek', crusaders: 'crusade,crusader', crusades: 'crusade', samurai: 'japan',
  plane: 'aircraft', planes: 'aircraft', airplane: 'aircraft', rocket: 'space', telephone: 'phone', tanks: 'tank', ships: 'ship', elephants: 'elephant'
};
const PHRASES = [ // before the text is cut into words
  [/\b(?:ww ?(?:2|ii)|(?:world war|dunya savasi) (?:2|ii|two)|(?:2nd|2\.?) (?:world war|dunya savasi))\b/g, 'second world war'], [/\b(?:ww ?(?:1|i)|(?:world war|dunya savasi) (?:1|i|one)|(?:1st|1\.?) (?:world war|dunya savasi))\b/g, 'first world war'],
  [/\bd-? ?day\b/g, 'd day'], [/\b9\/11\b/g, 'september 2001']
];
const KINDS = { siege: 'siege', sieges: 'siege', kusatma: 'siege', kusatmasi: 'siege', حصار: 'siege', naval: 'naval', sea: 'naval', fleet: 'naval', deniz: 'naval', بحريه: 'naval' };
const EMPTY = new Set('the of at in on and a an battle battles war savasi muharebesi savas معركه ve'.split(' ')); // left out when other words remain
const region = (lat, lon) => { // roughly, by the coast lines
  if (lon < -30) return lat > 12 ? 'North America' : 'South America'; if (lat < -10 && lon > 110) return 'Australia';
  if (lat < 37.4 && lon < 51.5 && !(lat > 35.4 && lon > 10.4 || lat > 34.4 && lon > 22 || lat > 35.95 && lon < -1 || lat > 30 && lon > 34 || lat > 12 && lat <= 30 && lon > 32.6 + (30 - lat) * 0.6)) return 'Africa';
  if (lat > 34.4 && lon < (lat > 50 ? 60 : lat > 43.5 ? 48 : 29) && !(lat < 41.2 && lon > 26.2)) return 'Europe'; return lon < 63 && lat > 12 && lat < 42 ? 'Asia, Middle East' : 'Asia';
};
const near = (a, b, most) => { // edit distance with swapped letters, up to most
  if (Math.abs(a.length - b.length) > most) return most + 1; let two = [], one = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const row = [i]; let low = i; for (let j = 1; j <= b.length; j++) { let d = Math.min(one[j] + 1, row[j - 1] + 1, one[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, two[j - 2] + 1); row.push(d); low = Math.min(low, d); } if (low > most) return most + 1; two = one; one = row; }
  return one[b.length];
};

window.makeSearch = ({ plain, tr }) => {
  let entries = [];
  // rows: [{ item, type, year, end, century, kind, lat, lon, fields: [[weight, text]...] }]
  function fill(rows) {
    entries = rows.map(r => ({ ...r, fields: r.fields.filter(f => f[1]).map(([w, t]) => { const own = tr(t), all = own === t ? [t] : [t, own]; return [w, all.map(x => split(plain(x)))]; }) }));
  }
  function word(e, token, loose) { // the best hit of one typed word in an entry
    let best = 0; const forms = [[token], ...(ALSO[token] || '').split(',').filter(Boolean).map(split)];
    for (const [w, texts] of e.fields) {
      if (w <= best) continue;
      for (const words of texts) for (const form of forms) {
        if (form.length > 1) { if (words.some((x, i) => form.every((f, k) => words[i + k]?.startsWith(f)))) best = Math.max(best, w); continue; }
        const f = form[0]; for (const x of words) {
          if (x === f) { best = Math.max(best, w); break; }
          if (f.length > 1 && x.startsWith(f)) best = Math.max(best, w * (w < 2 && f.length < 4 ? 0 : 0.8)); else if (f.length > 4 && w > 2 && x.includes(f)) best = Math.max(best, w * 0.4);
          else if (loose && w > 3 && f.length >= loose) { const most = f.length > 7 ? 2 : 1; if (near(f, x, most) <= most || x.length > f.length + 1 && near(f, x.slice(0, f.length), 1) <= 1 && f.length > 5) best = Math.max(best, w * 0.5); }
        }
      }
    }
    return best;
  }
  function read(text) { // what was typed: words, and conditions on the time and the kind
    let q = plain(text); const when = [], kinds = []; let m;
    for (const [re, to] of PHRASES) q = q.replace(re, to);
    const cut = (re, f) => { q = q.replace(re, (...a) => { const c = f(...a); if (c) when.push(c); return c ? ' ' : a[0]; }); };
    const age = (n, bc) => { const c = bc ? -n : +n; return e => e.century === c || e.end != null && e.year < (c < 0 ? c + 1 : c) * 100 && e.end >= (c < 0 ? c : c - 1) * 100; };
    cut(/\b(\d{1,2})(?:st|nd|rd|th)? century( bc)?/g, (_, n, bc) => age(n, bc)); cut(/(\bmo )?\b(\d{1,2})\. ?yuzyil\w*/g, (_, bc, n) => age(n, bc)); cut(/القرن (?:ال)?(\d{1,2})( ق م| ق\.م)?/g, (_, n, bc) => age(n, bc));
    const inside = (a, b) => Object.assign(e => e.end != null ? e.year <= b && e.end >= a : e.year >= a && e.year <= b, { exact: e => e.end != null && e.year === a && e.end === b });
    cut(/\b(\d{1,4}) ?[-–] ?(\d{1,4})( bc)?\b/g, (_, a, b, bc) => bc ? inside(-Math.max(a, b), -Math.min(a, b)) : +b > +a && b > 99 ? inside(+a, +b) : null);
    cut(/\b(\d{2,4})0s( bc)?\b/g, (_, a, bc) => { const y = +(a + '0'), n = y % 100 ? 9 : 99; return bc ? inside(-y - n, -y) : inside(y, y + n); });
    cut(/\b(\d{1,5}) bc\b/g, (_, y) => inside(-y, -y)); cut(/\bmo (\d{1,5})\b/g, (_, y) => inside(-y, -y)); cut(/\b(\d{1,5}) ق\.? ?م\.?/g, (_, y) => inside(-y, -y)); cut(/\b(?:ad )?(\d{3,4})(?: ad)?\b/g, (_, y) => inside(+y, +y)); cut(/(?:^|\s)(?:bc|mo)(?=\s|$)/g, () => e => e.year < 0);
    const all = split(q), kept = all.filter(w => !EMPTY.has(w)); let words = kept.length || when.length ? kept : all;
    for (const w of words) if (KINDS[w]) kinds.push(w);
    return { words, when, kinds };
  }
  function find(text) { // { hits: entries, best first; near: true when they are only similar }
    const { words, when, kinds } = read(text), whole = split(plain(text)).join(' ');
    const run = (list, wanted, loose) => { // loose: the length from which a word may hold a spelling mistake, or 0
      const out = [];
      for (const e of entries) {
        if (!when.every(f => f(e)) || !wanted.every(k => e.kind === KINDS[k])) continue; let score = 12 * wanted.length + (when.some(f => f.exact?.(e)) ? 10 : 0), ok = true;
        for (const w of list) { const s = word(e, w, loose); if (!s) { ok = false; break; } score += s; } if (!ok) continue;
        const name = e.fields[0][1].map(x => x.join(' ')); if (name.includes(whole)) score += 12; else if (whole.length > 2 && name.some(n => n.startsWith(whole))) score += 5;
        out.push({ ...e, score: score + (e.type === 'battle' ? 0.5 : 0) });
      }
      return out.sort((a, b) => b.score - a.score || a.year - b.year);
    };
    const rest = words.filter(w => !kinds.includes(w)); let hits = [];
    if (kinds.length) { hits = run(rest, kinds, 0); const as = new Set(hits.map(h => h.item)); hits.push(...run(words, [], 0).filter(h => !as.has(h.item))); } else hits = run(words, [], 0);
    if (hits.length) return { hits, near: false }; if (kinds.length && rest.length) { hits = run(rest, [], 0); if (hits.length) return { hits, near: true }; }
    hits = rest.length ? run(rest, [], rest.length > 1 ? 4 : 5) : []; return { hits, near: true };
  }
  return { fill, find, region };
};
}
