// Languages. The page is written in English; this file swaps each text as it appears, so the rest of the code needs no changes.
// Dictionaries: lang/<code>/<name>.json, { "English text": "translation" }. The script tag lists the names in data-load; "#" stands for the
// battle in the address. A text without a translation, or whose English has changed since, stays English.
// Keys may hold {n} number, {d} date or year, {c} century, {t} any text, {q} text to leave as it is, also {t2}, {n2}... A value may be { one, two, few, many, other } for the first {n}.
// Elements marked translate="no" are left alone. After a change of language the window gets a "language" event.
{
const CODES = { en: 'English', ar: 'العربية', tr: 'Türkçe' };
const me = document.currentScript, HOME = me.src.replace(/[^/]*$/, ''), LOAD = (me.dataset.load || 'ui').split(' ');
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const MONTH = { ar: 'يناير فبراير مارس أبريل مايو يونيو يوليو أغسطس سبتمبر أكتوبر نوفمبر ديسمبر'.split(' '), tr: 'Ocak Şubat Mart Nisan Mayıs Haziran Temmuz Ağustos Eylül Ekim Kasım Aralık'.split(' ') };
const PARTS = { ar: { Spring: 'ربيع', Summer: 'صيف', Autumn: 'خريف', Winter: 'شتاء', Early: 'أوائل', Mid: 'منتصف', Late: 'أواخر', Mostly: 'معظمه من', of: '', century: 'القرن', About: 'نحو', to: 'إلى', and: 'و', or: 'أو' }, tr: { Spring: 'İlkbahar', Summer: 'Yaz', Autumn: 'Sonbahar', Winter: 'Kış', Early: 'Başı', Mid: 'Ortası', Late: 'Sonu', Mostly: 'Çoğunlukla', of: '', About: 'Yaklaşık', to: '-', and: 've', or: 'veya' } };
const AFTER = { spring: 'ilkbaharı', summer: 'yazı', autumn: 'sonbaharı', winter: 'kışı', early: 'başı', mid: 'ortası', late: 'sonu' }, MANY = ['ler', 'lar', 'ler', 'lar', 'lar', 'ler', 'lar', 'ler', 'ler', 'lar']; // MANY: 1900'ler, 1910'lar...
const YEARS = '\\d[\\d,]*(?:s)?(?:[–-]\\d[\\d,]*)?';
let now = 'en', words = {}, forms = [], cache = new Map();

// ---------- dates, numbers, centuries ----------
const digits = s => now === 'tr' ? s.replace(/(\d),(?=\d{3}(?!\d))/g, '$1.') : s;
function date(s) { // "2 August 216 BC", "264–146 BC", "About 17,000 BC", "Sep 1187", "27 BC – AD 14"
  if (s.length > 60 || !/\d/.test(s)) return null; const P = PARTS[now], out = []; let m, rest = s;
  if (now === 'tr' && (m = s.match(/^(Spring|Summer|Autumn|Winter|Early|Mid|Late)[ -](.+)$/i))) { const when = date(m[2]); return when && `${when} ${AFTER[m[1].toLowerCase()]}`; } // Turkish names the part after the year
  const year = new RegExp(`^(AD )?(${YEARS})( BC| AD)?(?![\\w])`);
  while (rest) {
    if (m = rest.match(/^[ ]+/)) { out.push(' '); rest = rest.slice(m[0].length); continue; }
    if (m = rest.match(/^(?:, |[–-])/)) { out.push(m[0] === ', ' ? (now === 'ar' ? '، ' : ', ') : m[0]); rest = rest.slice(m[0].length); continue; }
    if (m = rest.match(/^([A-Za-z]+)/)) {
      if (m[1] !== 'AD') { const i = MONTHS.findIndex(x => x === m[1] || m[1].length === 3 && x.startsWith(m[1])), key = m[1][0].toUpperCase() + m[1].slice(1), w = i >= 0 ? MONTH[now][i] : P[key] ?? P[m[1]]; if (!w) return null; out.push(now === 'tr' && !out.length && /^[a-z]/.test(m[1]) ? w.toLowerCase() : w); rest = rest.slice(m[0].length); continue; }
    }
    if (!(m = rest.match(year))) return null; let y = digits(m[2]);
    if (/s$/.test(y)) y = now === 'ar' ? 'عقد ' + y.slice(0, -1) : `${y.slice(0, -1)}'${MANY[y.at(-3)]}`;
    out.push(m[3] === ' BC' ? (now === 'ar' ? `${y} ق.م` : `MÖ ${y}`) : m[1] || m[3] ? (now === 'ar' ? `${y} م` : `MS ${y}`) : y); rest = rest.slice(m[0].length);
  }
  return out.join('').replace(/ و (?=\d)/g, ' و');
}
const TENS = ['', 'العاشر', 'العشرون', 'الثلاثون', 'الأربعون'], ONES = ['', 'الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس', 'السابع', 'الثامن', 'التاسع'];
const nth = n => n < 10 ? ONES[n] : n === 10 ? TENS[1] : n < 20 ? (n === 11 ? 'الحادي' : ONES[n - 10]) + ' عشر' : n % 10 ? (n % 10 === 1 ? 'الحادي' : ONES[n % 10]) + ' و' + TENS[n / 10 | 0] : TENS[n / 10 | 0];
function century(s) {
  if (/^before 4000 BC$/i.test(s)) return now === 'ar' ? 'قبل 4000 ق.م' : 'MÖ 4000 öncesi';
  const m = s.match(/^(\d+)(?:st|nd|rd|th)(?: (century)( BC)?)?$/i); if (!m) return null; if (!m[2]) return now === 'ar' ? m[1] : m[1] + '.';
  return now === 'ar' ? `القرن ${nth(+m[1])}${m[3] ? ' ق.م' : ''}` : `${m[3] ? 'MÖ ' : ''}${m[1]}. yüzyıl`;
}

// ---------- looking a text up ----------
const KIND = { n: ['\\d[\\d,]*(?:\\.\\d+)?', s => digits(s)], d: ['.+', s => date(s)], c: ['.+', s => century(s)], t: ['.+', s => look(s) ?? s], q: ['.+', s => s] };
// "Paris, France", "Brutus and Cassius", "July 1799. Rashid, Egypt": translated when every piece is known
const JOINS = [['. ', '. ', '. '], ['; ', '؛ ', '; '], [', ', '، ', ', '], [' and ', ' و', ' ve '], [' or ', ' أو ', ' veya ']];
function pieces(s) {
  if (s.length > 400) return null;
  if (/[^.]\.$/.test(s)) { const all = look(s.slice(0, -1)); if (all != null) return all + '.'; }
  for (const [en, ar, tr] of JOINS) { if (!s.includes(en)) continue; const got = s.split(en).map(look); if (got.every(x => x != null)) return got.join(now === 'ar' ? ar : tr); }
  return null;
}
function compile(key, value) {
  const slots = [], re = key.split(/(\{[ndctq]\d?\})/).map(p => { const m = p.match(/^\{([ndctq])\d?\}$/); if (!m) return p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); slots.push([p, KIND[m[1]][1]]); return `(${KIND[m[1]][0]})`; }).join('');
  const rule = new Intl.PluralRules(now), first = slots.findIndex(s => s[0] === '{n}');
  return { re: new RegExp(`^${re}$`, 's'), fixed: key.replace(/\{\w+\}/g, '').length, fill(m) {
    let text = typeof value === 'string' ? value : value[rule.select(+m[first + 1].replace(/,/g, ''))] ?? value.other;
    for (const [i, [slot, turn]] of slots.entries()) { const got = turn(m[i + 1]); if (got == null) return null; text = text.replaceAll(slot, () => got); } return text;
  } };
}
function look(s) { // the translation, or null
  if (cache.has(s)) return cache.get(s); cache.set(s, null); let out = typeof words[s] === 'string' ? words[s] : null, m;
  if (out == null && (m = s.match(/^(‹ )(.+)$|^(.+)( ›)$/s))) { const mid = look(m[2] || m[3]); out = mid == null ? null : m[1] ? m[1] + mid : mid + m[4]; }
  if (out == null && (m = s.match(/^([,.]) (.+)$/s))) { const rest = look(m[2]); out = rest == null ? null : `${m[1] === ',' && now === 'ar' ? '،' : m[1]} ${rest}`; } // ", consul" after a name in bold
  if (out == null) out = century(s) ?? date(s);
  if (out == null) for (const f of forms) if ((m = s.match(f.re)) && (out = f.fill(m)) != null) break;
  if (out == null) out = pieces(s);
  if (out == null && now === 'tr' && /^\d[\d,]*$/.test(s)) out = digits(s);
  if (cache.size > 20000) cache.clear(); cache.set(s, out); return out;
}
const tr = s => { if (now === 'en' || typeof s !== 'string') return s; const t = s.trim(); if (!t) return s; const got = look(t); return got == null ? s : s.replace(t, () => got); };

// ---------- the page ----------
const ATTRS = ['title', 'aria-label', 'placeholder', 'aria-valuetext'], texts = new Map(), marks = new Map(); // what each text and attribute said in English
const off = e => !e || e.closest('script, style, [translate=no], #tags em, .refs li');
function text(n) {
  const was = texts.get(n); if (was && was.out === n.data) return; if (off(n.parentElement)) return;
  const out = tr(n.data); if (out === n.data) { texts.delete(n); return; } texts.set(n, { en: n.data, out }); n.data = out;
}
function attrs(e) {
  for (const a of ATTRS) { const v = e.getAttribute(a); if (!v) continue; const was = marks.get(e) || {}; if (was[a]?.out === v || off(e)) continue; const out = tr(v); if (out !== v) { marks.set(e, { ...was, [a]: { en: v, out } }); e.setAttribute(a, out); } }
}
function sweep(root) {
  if (root.nodeType === 3) return text(root); if (root.nodeType !== 1) return; attrs(root);
  const walk = document.createTreeWalker(root, 5); for (let n; n = walk.nextNode();) n.nodeType === 3 ? text(n) : attrs(n);
}
let sweeps = 0;
const watch = new MutationObserver(list => {
  for (const c of list) if (c.type === 'characterData') text(c.target); else if (c.type === 'attributes') attrs(c.target); else c.addedNodes.forEach(sweep);
  if (++sweeps % 200 === 0) { for (const n of texts.keys()) if (!n.isConnected) texts.delete(n); for (const e of marks.keys()) if (!e.isConnected) marks.delete(e); }
});
function english() {
  watch.disconnect();
  for (const [n, was] of texts) if (n.data === was.out) n.data = was.en; for (const [e, all] of marks) for (const [a, was] of Object.entries(all)) if (e.getAttribute(a) === was.out) e.setAttribute(a, was.en);
  texts.clear(); marks.clear();
}

let turn = 0;
async function use(code) {
  if (!CODES[code]) code = 'en'; const mine = ++turn, id = location.hash.slice(1).replace(/[^\w-]/g, '');
  const got = code === 'en' ? [] : await Promise.all(LOAD.map(f => f.replace('#', id)).filter(Boolean).map(f => fetch(`${HOME}${code}/${f}.json`).then(r => r.ok ? r.json() : {}).catch(() => ({}))));
  if (mine !== turn) return; english(); now = code; cache = new Map(); words = Object.assign({}, ...got);
  forms = code === 'en' ? [] : Object.entries(words).filter(([k]) => /\{[ndctq]\d?\}/.test(k)).map(([k, v]) => compile(k, v)).sort((a, b) => b.fixed - a.fixed);
  const root = document.documentElement; root.lang = code; root.dir = code === 'ar' ? 'rtl' : 'ltr'; if (code === 'ar') font();
  if (code !== 'en') { sweep(root); watch.observe(root, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); }
  for (const s of document.querySelectorAll('select[data-lang]')) s.value = code; for (const e of document.querySelectorAll('[data-lang-now]')) e.textContent = code === 'ar' ? 'ع' : code.toUpperCase(); dispatchEvent(new Event('language'));
}
function font() { if (document.getElementById('arabic')) return; const l = document.createElement('link'); l.id = 'arabic'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=IBM+Plex+Sans+Arabic:wght@400;500;700&display=swap'; document.head.append(l); }
const kept = () => { try { const l = localStorage.getItem('language'); if (l) return l; } catch { /* no storage */ } try { return parent !== window && parent.lang?.now; } catch { return null; } };
const set = code => { try { localStorage.setItem('language', code); } catch { /* private window: lasts until the page closes */ } return use(code); };
for (const s of document.querySelectorAll('select[data-lang]')) { s.translate = false; s.setAttribute('aria-label', 'Language, Dil, اللغة'); s.replaceChildren(...Object.entries(CODES).map(([c, n]) => new Option(n, c))); s.onchange = () => set(s.value); }
addEventListener('storage', e => { if (e.key === 'language' && e.newValue && e.newValue !== now) use(e.newValue); }); // the world map and the replay in its frame follow each other
const mine = kept() || (navigator.languages || []).map(l => l.slice(0, 2)).find(l => CODES[l]) || 'en';
window.lang = { tr, set, get now() { return now; }, get rtl() { return now === 'ar'; }, ready: use(mine) };
}
