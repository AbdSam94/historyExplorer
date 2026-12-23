// which texts of the app have no translation: node cover.mjs <directory folder> <lang folder> <ar|tr>
import fs from 'fs'; import vm from 'vm';
const [,, dir, langs, code] = process.argv, j = f => JSON.parse(fs.readFileSync(`${dir}/data/${f}.json`));
const noop = () => {}, doc = { currentScript: { src: 'x/lang/lang.js', dataset: { load: 'ui battles wars engagements events campaigns borders' } }, documentElement: { nodeType: 0 }, querySelectorAll: () => [], getElementById: () => ({}) };
const ctx = { document: doc, window: {}, location: { hash: '' }, localStorage: { getItem: () => code }, navigator: {}, addEventListener: noop, dispatchEvent: noop, Event: class {}, MutationObserver: class { observe() {} disconnect() {} }, Option: class {}, Intl, fetch: async u => { const f = `${langs}/${u.split('/lang/')[1]}`; return { ok: fs.existsSync(f), json: async () => JSON.parse(fs.readFileSync(f)) }; }, console };
vm.runInNewContext(fs.readFileSync(`${langs}/lang.js`, 'utf8'), ctx); await ctx.window.lang.ready; const tr = ctx.window.lang.tr;
const miss = {}, add = (k, s) => { if (!s) return; const t = tr(s); if (t === s || (code === 'ar' ? /[A-Za-z]{2}/.test(t.replace(/\([^)]*\)/g, '')) : /\b(the|of|and)\b/i.test(t))) (miss[k] ||= new Set()).add(s); };
for (const b of j('battles')) { add('battle', b.name); add('country', b.country); add('date', b.date); add('result', b.result); for (const s of [b.a, b.b]) { add('side', s.name); add('led', s.led); add('force', s.force); add('losses', s.losses); } add('text', b.what); add('text', b.why); add('note', b.placeNote); }
for (const w of j('wars')) { add('war', w.name); add('war', w.about); add('war', w.group); }
for (const b of j('engagements')) add('eng', b.name);
for (const e of j('events')) { add('ev', e.name); add('evplace', e.place); add('evdate', e.date); add('evwho', e.who); for (const k of ['what', 'why', 'note']) add('evtext', e[k]); for (const r of e.route || []) add('evroute', r[2]); }
for (const c of j('campaigns')) { for (const k of ['name', 'leader', 'about', 'note']) add('camp', c[k]); for (const s of c.stops) { add('campstop', s.name); add('campdate', s.date); for (const k of ['what', 'army', 'place']) add('camptext', s[k]); } }
for (const [k, v] of Object.entries(miss)) console.log(`== ${k} ${v.size}\n` + [...v].slice(0, +process.argv[5] || 12).join('\n'));
