// Optional narration and battle sounds. Battle sounds start on and begin with Play;
// narration starts off. Both choices are kept in the browser for the next battle. Nothing is downloaded before it is needed.
// Narration: battles/<id>-voice.json has one line per phase and, in `at`, where each line starts and how long it lasts in audio/<id>.mp3.
// Other languages stand in the same file as blocks of the same form, `ar` and `tr`, with their recordings in audio/<language>/<id>.webm.
// Without a block for the chosen language the English one is used. `file` and `part` name a joined recording and the bytes in it.
// Battle sounds: loops in audio/battle/, mixed from what the units are doing, so every battle gets them.
// The viewer calls makeSound() once, limit() while playing and tick() every frame.
window.makeSound = (B, { starts, total, bar, speed }) => {
  const LOOP = 12;   // each file holds a 12 s cycle plus 1 s
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mins = s => { const [h, m] = s.split(':'); return h * 60 + +m; };
  const endOf = i => i + 1 < starts.length ? starts[i + 1] : total;
  const kept = () => { try { return JSON.parse(localStorage.getItem('sound')) || {}; } catch { return {}; } }, keep = () => { try { localStorage.setItem('sound', JSON.stringify({ voice: voiceOn, fx: soundsOn })); } catch { /* private window: lasts until the page closes */ } };
  let lines = null, takes = null, voiceOn = !!kept().voice, soundsOn = kept().fx !== false, spoken = -1, waited = 0, heard = 0, lastSec = 0, was = {};

  // ---------- buttons ----------
  const box = document.createElement('div'); box.className = 'pills'; box.id = 'sounds'; bar.append(box);
  const pill = (text, press) => { const b = document.createElement('button'); b.className = 'pill'; b.textContent = text; b.setAttribute('aria-pressed', false); b.onclick = press; box.append(b); return b; };
  const fx = pill('Battle sounds', async () => { soundsOn = !soundsOn; keep(); fx.setAttribute('aria-pressed', soundsOn); if (soundsOn) await openMixer(); });
  fx.setAttribute('aria-pressed', soundsOn);
  // Narration has its place in the play bar, where it is seen, always with its word
  const say = pill('', () => { voiceOn = !voiceOn; keep(); told(); spoken = -1; if (voiceOn) unlock(); else voice.pause(); }), dock = document.getElementById('dock');
  say.id = 'say'; say.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M3 9v6h4l5 4.5v-15L7 9zM14.5 8.2v7.6a4.2 4.2 0 0 0 0-7.6zM14.5 4.6v2.2a5.6 5.6 0 0 1 0 10.4v2.2a7.7 7.7 0 0 0 0-14.8z"/></svg><span>Narration</span>';
  const word = say.lastChild; say.setAttribute('aria-label', 'Narration'); say.hidden = true;
  const also = pill('Narration', () => say.click()); also.id = 'say2'; also.hidden = true; // the same switch once more in the menu
  function told() { for (const b of [say, also]) b.setAttribute('aria-pressed', voiceOn); } told();
  if (dock) {
    const look = document.createElement('style'); look.textContent = '#dock{grid-template-columns:auto minmax(0,1fr) auto auto}#say{display:flex;align-items:center;gap:6px;width:auto;min-height:44px;white-space:nowrap}#say[hidden]{display:none}';
    document.head.append(look); const speed = document.getElementById('speed'); if (speed.parentNode === dock) speed.before(say); else dock.append(say); // on a phone the speed stands in the menu (calm.js)
  }
  const named = () => { word.textContent = window.lang && window.lang.now !== 'en' && !lines?.from.code ? 'Narration in English' : 'Narration'; };
  function choose() { // the recording in the chosen language, or the English one
    const own = takes?.[window.lang?.now], v = own?.at?.length === B.phases.length ? { ...own, code: window.lang.now } : takes; if (v?.at?.length !== B.phases.length) return;
    const other = lines && v !== lines.from && v.code !== lines.from.code; lines = Object.assign(v.at, { from: v }); say.hidden = also.hidden = false; say.title = v.voice || ''; named();
    if (other) { voice.pause(); voice.loaded = false; ready = null; spoken = -1; if (voiceOn) unlock(); }
  }
  (B.voice ? Promise.resolve(B.voice) : fetch(`battles/${B.id}-voice.json`).then(r => r.ok ? r.json() : null)).then(v => { takes = v; choose(); }).catch(() => {});
  const sheet = document.getElementById('sheet'); // the credit stands with the sources
  if (sheet) { const p = document.createElement('p'); p.id = 'voices'; p.textContent = 'The narration is spoken by computer voices. English: Kokoro 82M. Arabic: Chatterbox by Resemble AI (MIT license). Turkish: VoxCPM2 by OpenBMB (Apache 2.0 license).'; (sheet.firstElementChild || sheet).append(p); }
  addEventListener('language', choose);
  for (const t of ['click', 'keydown']) addEventListener(t, () => { if (voiceOn && lines && !ready) unlock(); if (soundsOn) wake(); }, true); // narration kept on from the last battle: the first press lets it start

  // ---------- narration ----------
  const voice = new Audio(); let ready = null, over = false;            // over: the current line has been said
  const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
  // Browsers only let a page start sound from a click, so the element plays a moment of silence inside the click.
  // The recording is fetched whole: jumping to a line then works whatever the server supports.
  function unlock() {
    if (ready) return;
    voice.src = SILENCE; voice.play().catch(() => {});
    const { file, part, code } = lines.from, name = file ? (file.includes('.') ? file : file + '.mp3') : code ? `${code}/${B.id}.webm` : `${B.id}.mp3`; named();
    const mine = ready = fetch(`audio/${name}`).then(r => { if (!r.ok) throw new Error('narration answered ' + r.status); return r.blob(); })
      .then(b => part ? b.slice(...part, name.endsWith('webm') ? 'audio/webm' : 'audio/mpeg') : b).then(b => { if (mine !== ready) throw new Error('another language was chosen'); return b; }).then(b => new Promise((ok, no) => { voice.onloadedmetadata = ok; voice.onerror = part || !name.endsWith('webm') ? no : () => { voice.onerror = no; voice.src = `audio/${name}`; }; voice.src = URL.createObjectURL(b); })) // Safari before 17.5 plays WebM only from its own address
      .then(() => { if (mine === ready) voice.loaded = true; })
      .catch(e => { if (mine !== ready) return; console.error(e); ready = null; voiceOn = false; told(); word.textContent = say.title = 'Narration failed, try again'; });
  }
  function speak(i, into) { const [at, long] = lines[i]; spoken = i; waited = heard = 0; over = into >= long; voice.currentTime = at + (into < 1.5 ? 0 : Math.min(into, long)); }
  const checkEnd = () => { if (spoken >= 0 && lines && voice.loaded && voice.currentTime >= lines[spoken][0] + lines[spoken][1] + 0.1) { over = true; voice.pause(); } };
  voice.addEventListener('timeupdate', checkEnd);
  const tooFast = () => speed() > 2;
  const talking = () => voiceOn && lines && voice.loaded && !tooFast() && spoken >= 0 && !over && !voice.ended;

  // ---------- battle sounds ----------
  let ctx, gains, master, loading;
  const wake = () => { ctx ||= new AudioContext(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); }; // Safari lets sound start only inside a press, and stops it after a call or a locked screen
  async function openMixer() {
    wake();
    loading ||= (async () => {
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination); gains = {};
      await Promise.all(loops.map(async name => {
        const r = await fetch(`audio/battle/${name}.mp3`); if (!r.ok) throw new Error(name + ' answered ' + r.status);
        const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = await ctx.decodeAudioData(await r.arrayBuffer());
        src.loop = true; src.loopStart = 0.3; src.loopEnd = LOOP + 0.3; g.gain.value = 0; src.connect(g).connect(master); src.start(0, 0.3); gains[name] = g;
      }));
    })();
    try { await loading; } catch (e) { console.error(e); loading = null; soundsOn = false; fx.setAttribute('aria-pressed', false); fx.textContent = 'Sounds failed, try again'; }
  }
  // What each unit does between two points of its track: how fast it moves and whether it is losing men.
  const HEAD = { gun: 25, ship: 150, tank: 20, plane: 20 };              // people per machine, so fleets and foot can be compared
  const year = /BC/.test(B.date) ? 0 : +(/(\d{3,4})\D*$/.exec(B.date)?.[1] ?? 0); // ships carried cannon from about 1500
  // How much of a unit's fighting is heard as muskets, rifles, arrows (javelins and slings too) and blades. A mixed unit gets a mix.
  // The weapon comes from the outfit. Riders with guns have to be named here, and so do peoples who fought with several weapons.
  const RIDING_RIFLES = /native-american-rider|boer-rider|camel-corps|-1921-rider|carbine/, MIXED = { 'native-american': [0, 0.55, 0.3, 0.15], 'native-american-rider': [0, 0.55, 0.3, 0.15] };
  const HEARD = { shot: [1, 0, 0, 0], bullet: [0, 1, 0, 0], arrow: [0, 0, 0.85, 0.15], sling: [0, 0, 0.8, 0.2], javelin: [0, 0, 0.4, 0.6] };
  function arms(u, foot) {
    const sum = [0, 0, 0, 0];
    if (u.kind === 'ship') { // the men on deck: boarding and archers on the old sailing ships, arquebuses and bows on oared ships that also carry cannon
      const name = u.look?.map?.(l => Array.isArray(l) ? l[0] : l).join(' ') || ''; if (/steam|canoe/.test(name)) return { sum };
      return { sum: year >= 1500 ? (/junk/.test(name) ? [0.2, 0, 0.3, 0] : /galley/.test(name) ? [0.4, 0, 0.1, 0.2] : sum) : /junk|galley|trireme|quinquereme|ram-ship/.test(name) ? [0, 0, 0.2, 0.3] : [0, 0, 0.4, 0.6] };
    }
    if (!foot && !['horse', 'elephant', 'chariot'].includes(u.kind)) return { sum };
    const list = Array.isArray(u.look?.[0]) ? u.look : [[u.look?.[0] ?? '', 1]], whole = list.reduce((n, l) => n + (l[1] ?? 1), 0) || 1;
    for (const [look, part = 1] of list) {
      const own = (year >= 1700 && MIXED[look]) || (RIDING_RIFLES.test(look) || (u.kind === 'horse' && year > 1865 && /union/.test(look)) ? HEARD.bullet : HEARD[window.Figures?.shoots?.(look)]) || [0, 0, 0, 1];
      if (year < 1360 && own[0] + own[1]) { sum[3] += part / whole; continue; } // no handguns yet: the figure is a stand-in
      const gun = own[0] + own[1], old = look === 'rifleman' || look === 'greenjacket' ? !own[0] ? 0 : gun : year > 1866 ? 0 : year < 1850 ? gun : own[0]; // muskets before, rifles after
      [old, gun - old, own[2], own[3]].forEach((x, i) => { sum[i] += x * part / whole; });
    }
    return { sum };
  }
  const armies = B.units.map(u => {
    const looks = (Array.isArray(u.look?.[0]) ? u.look.map(l => l[0]) : [u.look?.[0] ?? '']).join(' '), is = re => re.test(looks), foot = u.kind === 'foot' || u.kind === 'light';
    return {
      kind: u.kind, side: u.side, foot, horse: ['horse', 'elephant', 'chariot', 'cattle'].includes(u.kind), men: u.men * (is(/canoe/) ? 6 : HEAD[u.kind] || 1),
      oared: u.kind === 'ship' && is(/galley|trireme|quinquereme|ram-ship|junk|canoe|brigantine/), arm: u.kind === 'gun' && is(/catapult|trebuchet/), ram: u.kind === 'gun' && is(/siege-tower/), // towers and battering rams
      mg: is(/machine-gun|soviet|anzac|desert-|viet-minh|-19\d\d/),
      ...arms(u, foot),
      big: u.kind === 'tank' || u.kind === 'plane' || (u.kind === 'gun' ? is(/field-gun|siege-gun|bombard|cannon|howitzer|camel|zamburak/) : u.kind === 'ship' && is(year < 1500 ? /steam/ : /sail|frigate|steam|ironclad|battleship|carrier|carrack|brigantine|galley|junk/)),
      fight: (u.fight || []).map(([a, b]) => [mins(a), mins(b)]), track: u.track.map(k => [mins(k[0]), ...k.slice(1)])
    };
  });
  const any = f => armies.some(f), uses = i => any(u => u.sum[i] > 0), afloat = any(u => u.kind === 'ship');
  const loops = Object.entries({
    wind: true, march: any(u => u.foot), hooves: any(u => u.horse), clash: uses(3), crowd: true, musket: uses(0), rifle: uses(1), arrows: uses(2), cannon: any(u => u.big),
    sea: afloat, oars: any(u => u.oared), timber: any(u => u.oared || u.ram), catapult: any(u => u.arm), engine: any(u => u.kind === 'tank'), plane: any(u => u.kind === 'plane'), mg: any(u => u.mg)
  }).filter(l => l[1]).map(l => l[0]);
  const all = armies.reduce((n, u) => n + u.men, 0), riders = armies.reduce((n, u) => n + (u.horse ? u.men : 0), 0) || 1;
  // Since the age of muskets, blades are only heard when the enemy is close: a charge that is still being shot at has hooves and guns, no swords.
  const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) - p.r - q.r;
  function mixAt(t) {
    let foot = 0, horse = 0, hulls = 0; const heard = [0, 0, 0, 0], on = { big: 0, arm: 0, ram: 0, mg: 0, oars: 0, tank: 0, plane: 0 }, here = [];
    for (const u of armies) {
      const k = u.track.findIndex((q, i) => i && q[0] >= t); if (k < 1) continue;
      const a = u.track[k - 1], b = u.track[k], s = clamp((t - a[0]) / Math.max(0.01, b[0] - a[0]), 0, 1); if (a[8] < 0.02) continue;
      here.push({ u, a, b, x: a[1] + (b[1] - a[1]) * s, y: a[2] + (b[2] - a[2]) * s, r: Math.max(a[4], a[5]) / 2 });
    }
    for (const p of here) {
      const { u, a, b } = p, men = u.men * a[8], moved = Math.hypot(b[1] - a[1], b[2] - a[2]) / Math.max(1, b[0] - a[0]) > 1;
      if (moved) { if (u.horse) horse += men; else if (u.foot) foot += men; else if (u.oared) on.oars = 1; }
      if (u.kind === 'tank') on.tank = moved ? 1 : 0.5; if (u.kind === 'plane') on.plane = 1;
      if (!(u.fight.length ? u.fight.some(([p, q]) => t >= p && t <= q) : a[8] - b[8] > 0.004)) continue;
      if (u.big) on.big = 1; if (u.arm) on.arm = 1; if (u.ram) on.ram = 1; if (u.mg) on.mg = 1;
      if (u.oared) hulls += men;
      const close = u.sum[3] > 0 && (year < 1700 && u.fight.length > 0 || here.some(q => q.u.side !== u.side && gap(p, q) < (year < 1700 ? 150 : 60)));
      u.sum.forEach((x, i) => { if (i < 3 || close) heard[i] += x * men; });
    }
    const bang = year < 1700 ? 3 : 8, [shots, rifles, arrows, blade] = heard, loud = n => Math.sqrt(clamp(n / all / 0.6, 0, 1)), f = loud(blade + shots + rifles + arrows + hulls), blades = loud(blade + arrows * 0.5 + hulls);
    return {
      wind: 0.35 - 0.2 * f, march: 0.55 * Math.sqrt(foot / all), hooves: 0.8 * Math.sqrt(horse / riders), clash: 0.6 * loud(blade), crowd: 0.75 * blades + 0.35 * (f - blades), musket: 0.8 * loud(shots * bang), rifle: 0.7 * loud(rifles * bang), arrows: 0.45 * loud(arrows * 1.5), cannon: (year < 1500 ? 0.5 : 0.85) * on.big,
      sea: 0.35, oars: 0.6 * on.oars, timber: Math.max(0.8 * loud(hulls), 0.5 * on.ram), catapult: 0.6 * on.arm, engine: 0.6 * on.tank, plane: 0.6 * on.plane, mg: 0.7 * on.mg
    };
  }

  return {
    mixAt, armies,                                                        // for tools/check-sounds.cjs
    // The replay waits at the end of a phase until its line is finished. If the voice stops moving for 3 s, it goes on without it.
    limit(sec, next) {
      if (!talking()) return next;
      const end = endOf(spoken); if (sec >= end || next < end) return next;
      const now = performance.now(); if (voice.currentTime !== heard || !waited) { heard = voice.currentTime; waited = now; }
      return now - waited > 3000 ? next : end - 0.001;
    },
    tick(s) {
      was = s;
      if (voiceOn && lines && voice.loaded) {
        checkEnd();
        const run = s.playing && !s.onMap && !tooFast();
        const jumped = Math.abs(s.sec - lastSec) > 0.45 * Math.max(1, speed());
        if (run && (s.phase !== spoken || jumped)) speak(s.phase, spoken < 0 ? 0 : s.sec - starts[s.phase]); // just switched on: begin the line, do not cut into it;
        voice.playbackRate = speed() > 1 ? 1.3 : 1;
        if (run && voice.paused && !over && !voice.ended) voice.play().catch(() => {});
        if (!run && !voice.paused) voice.pause();
      }
      lastSec = s.sec;
      if (soundsOn && s.playing && !loading) openMixer();       // the press on Play is what lets the browser start sound
      if (soundsOn && s.playing && ctx && ctx.state !== 'running') wake();
      if (gains && ctx.state !== 'closed') {
        const now = ctx.currentTime, on = soundsOn && s.playing && !s.onMap, near = clamp(1.25 - s.dist / 6000, 0.35, 1);
        master.gain.setTargetAtTime(on ? near * (talking() && !voice.paused ? 0.4 : 0.9) : 0, now, on ? 0.4 : 0.12);
        const mix = mixAt(s.t); for (const name in gains) gains[name].gain.setTargetAtTime(mix[name], now, 0.8);
      }
    },
    get state() { return { voiceOn, soundsOn, spoken, sound: ctx?.state, at: voice.currentTime, length: voice.duration, paused: voice.paused, over, ended: voice.ended, error: voice.error?.message, rate: voice.playbackRate, master: master?.gain.value, mix: gains && Object.fromEntries(Object.entries(gains).map(([k, g]) => [k, +g.gain.value.toFixed(3)])) }; }
  };
};
