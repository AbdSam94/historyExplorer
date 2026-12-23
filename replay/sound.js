// Optional narration and battle sounds. Battle sounds start on and begin with Play;
// narration starts off. Nothing is downloaded before it is needed.
// Narration: battles/<id>-voice.json has one line per phase and, in `at`, where each line starts and how long it lasts in audio/<id>.mp3.
// Battle sounds: loops in audio/battle/, mixed from what the units are doing, so every battle gets them.
// The viewer calls makeSound() once, limit() while playing and tick() every frame.
window.makeSound = (B, { starts, total, bar, speed }) => {
  const LOOP = 12;   // each file holds a 12 s cycle plus 1 s
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), mins = s => { const [h, m] = s.split(':'); return h * 60 + +m; };
  const endOf = i => i + 1 < starts.length ? starts[i + 1] : total;
  let lines = null, voiceOn = false, soundsOn = true, spoken = -1, waited = 0, heard = 0, lastSec = 0, was = {};

  // ---------- buttons ----------
  const box = document.createElement('div'); box.className = 'pills'; box.id = 'sounds'; bar.append(box);
  const pill = (text, press) => { const b = document.createElement('button'); b.className = 'pill'; b.textContent = text; b.setAttribute('aria-pressed', false); b.onclick = press; box.append(b); return b; };
  const say = pill('Narration', () => { voiceOn = !voiceOn; say.setAttribute('aria-pressed', voiceOn); spoken = -1; if (voiceOn) unlock(); else voice.pause(); });
  const fx = pill('Battle sounds', async () => { soundsOn = !soundsOn; fx.setAttribute('aria-pressed', soundsOn); if (soundsOn) await openMixer(); });
  fx.setAttribute('aria-pressed', true);
  say.hidden = true;
  (B.voice ? Promise.resolve(B.voice) : fetch(`battles/${B.id}-voice.json`).then(r => r.ok ? r.json() : null)).then(v => { if (v?.at?.length === B.phases.length) { lines = v.at; say.hidden = false; say.title = v.voice || ''; } }).catch(() => {});

  // ---------- narration ----------
  const voice = new Audio(); let ready = null, over = false;            // over: the current line has been said
  const SILENCE = 'data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==';
  // Browsers only let a page start sound from a click, so the element plays a moment of silence inside the click.
  // The recording is fetched whole: jumping to a line then works whatever the server supports.
  function unlock() {
    if (ready) return;
    voice.src = SILENCE; voice.play().catch(() => {});
    ready = fetch(`audio/${B.id}.mp3`).then(r => { if (!r.ok) throw new Error('narration answered ' + r.status); return r.blob(); })
      .then(b => new Promise((ok, no) => { voice.onloadedmetadata = ok; voice.onerror = no; voice.src = URL.createObjectURL(b); }))
      .then(() => { voice.loaded = true; })
      .catch(e => { console.error(e); ready = null; voiceOn = false; say.setAttribute('aria-pressed', false); say.textContent = 'Narration failed, try again'; });
  }
  function speak(i, into) { const [at, long] = lines[i]; spoken = i; waited = heard = 0; over = into >= long; voice.currentTime = at + (into < 1.5 ? 0 : Math.min(into, long)); }
  const checkEnd = () => { if (spoken >= 0 && lines && voice.loaded && voice.currentTime >= lines[spoken][0] + lines[spoken][1] + 0.1) { over = true; voice.pause(); } };
  voice.addEventListener('timeupdate', checkEnd);
  const tooFast = () => speed() > 2;
  const talking = () => voiceOn && lines && voice.loaded && !tooFast() && spoken >= 0 && !over && !voice.ended;

  // ---------- battle sounds ----------
  let ctx, gains, master, loading;
  async function openMixer() {
    ctx ||= new AudioContext(); ctx.resume();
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
  const armies = B.units.map(u => {
    const looks = (Array.isArray(u.look?.[0]) ? u.look.map(l => l[0]) : [u.look?.[0] ?? '']).join(' '), is = re => re.test(looks), foot = u.kind === 'foot' || u.kind === 'light';
    return {
      kind: u.kind, foot, horse: ['horse', 'elephant', 'chariot', 'cattle'].includes(u.kind), men: u.men * (is(/canoe/) ? 6 : HEAD[u.kind] || 1),
      oared: u.kind === 'ship' && is(/galley|trireme|quinquereme|ram-ship|junk|canoe|brigantine/), arm: u.kind === 'gun' && is(/catapult|trebuchet/), ram: u.kind === 'gun' && is(/siege-tower/), // towers and battering rams
      mg: is(/machine-gun|soviet|anzac|desert-|viet-minh|-19\d\d/),
      powder: foot && looks.split(' ').some(l => window.Figures?.smoke?.[l] > 0),
      big: u.kind === 'tank' || u.kind === 'plane' || (u.kind === 'gun' ? is(/field-gun|siege-gun|bombard|cannon|howitzer|camel|zamburak/) : u.kind === 'ship' && is(year < 1500 ? /steam/ : /sail|frigate|steam|ironclad|battleship|carrier|carrack|brigantine|galley|junk/)),
      fight: (u.fight || []).map(([a, b]) => [mins(a), mins(b)]), track: u.track.map(k => [mins(k[0]), ...k.slice(1)])
    };
  });
  const any = f => armies.some(f), afloat = any(u => u.kind === 'ship');
  const loops = Object.entries({
    wind: true, march: any(u => u.foot), hooves: any(u => u.horse), clash: any(u => u.foot && !u.powder || u.horse), crowd: true, musket: any(u => u.powder), cannon: any(u => u.big),
    sea: afloat, oars: any(u => u.oared), timber: any(u => u.oared || u.ram), catapult: any(u => u.arm), engine: any(u => u.kind === 'tank'), plane: any(u => u.kind === 'plane'), mg: any(u => u.mg)
  }).filter(l => l[1]).map(l => l[0]);
  const all = armies.reduce((n, u) => n + u.men, 0), riders = armies.reduce((n, u) => n + (u.horse ? u.men : 0), 0) || 1;
  function mixAt(t) {
    let foot = 0, horse = 0, blade = 0, shots = 0, hulls = 0; const on = { big: 0, arm: 0, ram: 0, mg: 0, oars: 0, tank: 0, plane: 0 };
    for (const u of armies) {
      const k = u.track.findIndex((q, i) => i && q[0] >= t); if (k < 1) continue;
      const a = u.track[k - 1], b = u.track[k], men = u.men * a[8], moved = Math.hypot(b[1] - a[1], b[2] - a[2]) / Math.max(1, b[0] - a[0]) > 1;
      if (a[8] < 0.02) continue;
      if (moved) { if (u.horse) horse += men; else if (u.foot) foot += men; else if (u.oared) on.oars = 1; }
      if (u.kind === 'tank') on.tank = moved ? 1 : 0.5; if (u.kind === 'plane') on.plane = 1;
      if (!(u.fight.length ? u.fight.some(([p, q]) => t >= p && t <= q) : a[8] - b[8] > 0.004)) continue;
      if (u.big) on.big = 1; if (u.arm) on.arm = 1; if (u.ram) on.ram = 1; if (u.mg) on.mg = 1;
      if (u.powder) shots += men; else if (u.oared) hulls += men; else if (u.foot || u.horse) blade += men;
    }
    const loud = n => Math.sqrt(clamp(n / all / 0.6, 0, 1)), f = loud(blade + shots + hulls), blades = loud(blade + hulls);
    return {
      wind: 0.35 - 0.2 * f, march: 0.55 * Math.sqrt(foot / all), hooves: 0.8 * Math.sqrt(horse / riders), clash: 0.6 * loud(blade + hulls * 0.3), crowd: 0.75 * blades + 0.35 * (f - blades), musket: 0.8 * loud(shots), cannon: 0.85 * on.big,
      sea: 0.35, oars: 0.6 * on.oars, timber: Math.max(0.8 * loud(hulls), 0.5 * on.ram), catapult: 0.6 * on.arm, engine: 0.6 * on.tank, plane: 0.6 * on.plane, mg: 0.7 * on.mg
    };
  }

  return {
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
      if (soundsOn && s.playing && ctx?.state === 'suspended') ctx.resume();
      if (gains && ctx.state !== 'closed') {
        const now = ctx.currentTime, on = soundsOn && s.playing && !s.onMap, near = clamp(1.25 - s.dist / 6000, 0.35, 1);
        master.gain.setTargetAtTime(on ? near * (talking() && !voice.paused ? 0.4 : 0.9) : 0, now, on ? 0.4 : 0.12);
        const mix = mixAt(s.t); for (const name in gains) gains[name].gain.setTargetAtTime(mix[name], now, 0.8);
      }
    },
    get state() { return { voiceOn, soundsOn, spoken, sound: ctx?.state, at: voice.currentTime, length: voice.duration, paused: voice.paused, over, ended: voice.ended, error: voice.error?.message, rate: voice.playbackRate, master: master?.gain.value, mix: gains && Object.fromEntries(Object.entries(gains).map(([k, g]) => [k, +g.gain.value.toFixed(3)])) }; }
  };
};
