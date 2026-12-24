// Calm replays: while a battle plays, the panels step aside and only the play bar with the title of the moment stays.
// Moving the mouse, a tap on the field, a key or a pause brings them back. What somebody opened (Info, the story, the menu, a unit) stays open.
// Loaded before viewer.js, because it sets how the panels start. The look is in calm.css.
{
  const $ = id => document.getElementById(id), body = document.body, WAIT = 4000, phone = () => document.documentElement.classList.contains('phone'); // viewer.js sets that class
  const read = () => { try { return JSON.parse(localStorage.getItem('panels')) || {}; } catch { return {}; } }, keep = o => { try { localStorage.setItem('panels', JSON.stringify({ ...read(), ...o })); } catch { /* private window */ } };
  let calm = read().calm !== false; // the switch "Hide panels while playing"
  // Info starts folded in each battle and the story as one line, until somebody opens the story or switches the hiding off
  { const p = read(); if (calm || typeof p.replayCard !== 'boolean') keep({ replayCard: false, replayCard2d: false }); if (!p.short) keep({ replayStory: false, short: true }); }

  // ---------- hiding ----------
  let playing = false, timer = 0, reading = 0;
  const busy = () => !$('menu').hidden || !!document.querySelector('dialog[open]') || !$('map').hidden;
  const quiet = on => { if (on && (!calm || !playing || busy())) on = false; body.classList.toggle('quiet', on); if (!on) $('lead').classList.remove('on'); };
  const later = () => { clearTimeout(timer); if (calm && playing) timer = setTimeout(() => busy() ? later() : quiet(true), WAIT); };
  const wake = () => { quiet(false); later(); };
  const play = $('play');
  new MutationObserver(() => { const now = play.dataset.now === 'on'; if (now !== playing) { playing = now; wake(); } }).observe(play, { attributes: true, attributeFilter: ['data-now'] }); // phone.js notes there whether the battle plays

  let at = null, down = null;
  addEventListener('pointermove', e => { // a mouse that really moves; dragging the field and fingers do not count
    if (e.pointerType === 'touch') return; const was = at; at = [e.clientX, e.clientY]; if (was && !e.buttons && Math.hypot(at[0] - was[0], at[1] - was[1]) > 1) wake();
  }, true);
  addEventListener('pointerdown', e => {
    const field = !!e.target.closest('#stage') && !e.target.closest('#tags button');
    if (!field) { down = null; return wake(); }
    down = e.isPrimary && !e.button ? { x: e.clientX, y: e.clientY, at: e.timeStamp, touch: e.pointerType === 'touch' } : null;
  }, true);
  addEventListener('pointerup', e => { // a tap on the field shows the panels, and the next one hides them again
    if (!down || !e.isPrimary || e.timeStamp - down.at > 260 || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) return; const { touch } = down; down = null;
    if (!$('info').hidden) { $('info').hidden = true; return; } if (!touch) return; // first it closes the card of a unit
    if (phone() && !$('cardbody').hidden) { $('foldbar').click(); return later(); }
    if (body.classList.contains('quiet')) wake(); else if (playing) { clearTimeout(timer); quiet(true); }
  }, true);
  addEventListener('keydown', wake, true);

  // ---------- the title in the play bar and the first words of each part ----------
  const first = t => { const m = t.match(/^.{25,}?[.!?؟](?=\s|$)/s); return (m ? m[0] : t).trim(); };
  const copy = () => { $('now').textContent = $('ptitle').textContent; $('lead').textContent = first($('ptext').textContent); };
  new MutationObserver(copy).observe($('ptitle'), { childList: true, characterData: true, subtree: true }); new MutationObserver(copy).observe($('ptext'), { childList: true, characterData: true, subtree: true });
  let part = null;
  new MutationObserver(() => {
    const now = $('marks').querySelector('[aria-current=true]'); if (now === part) return; const start = !part; part = now;
    const lead = $('lead'); clearTimeout(reading); lead.classList.remove('on'); if (start || !body.classList.contains('quiet') || !$('captext').hidden || $('say')?.getAttribute('aria-pressed') === 'true') return;
    copy(); lead.classList.add('on'); reading = setTimeout(() => lead.classList.remove('on'), Math.min(9000, 2000 + lead.textContent.length * 60) / Math.max(1, +$('speed').value));
  }).observe($('marks'), { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current'] });
  const story = () => { if ($('captext').hidden) $('foldcap').click(); };
  $('lead').onclick = () => { wake(); story(); };
  $('cap').addEventListener('click', e => { if (!e.target.closest('button, a')) if ($('captext').hidden) story(); else if (e.target.closest('#capline')) $('foldcap').click(); });

  // ---------- switches in the menu ----------
  const show = (id, on) => $(id).setAttribute('aria-pressed', on);
  $('calm').onclick = () => { calm = !calm; keep({ calm }); show('calm', calm); wake(); }; show('calm', calm);
  $('overs').onclick = () => $('foldover').click();
  new MutationObserver(() => show('overs', !$('overmap').hidden)).observe($('overmap'), { attributes: true, attributeFilter: ['hidden'] });
  let bare = false; new MutationObserver(() => { const on = body.classList.contains('bare'); if (bare && !on) $('bare').textContent = 'Hide everything'; bare = on; }).observe(body, { attributes: true, attributeFilter: ['class'] }); // viewer.js writes "Hide" there
  document.addEventListener('DOMContentLoaded', () => { if (phone()) { const row = document.createElement('label'), word = document.createElement('span'); row.className = 'pick'; word.textContent = 'Speed'; row.append(word, $('speed')); $('panels').querySelector('.lang').before(row); } });
}
