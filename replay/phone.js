// The replay on a phone: the look of the play button, and swipes over the story. The gestures on the battlefield are in viewer.js, the layout in phone.css.
{
  const $ = id => document.getElementById(id), root = document.documentElement; // viewer.js has set its class phone
  // the button shows a picture on a phone; its word (Play, Pause, Replay) stays its name for screen readers
  const play = $('play'), look = () => { const s = window.explorer?.state; play.dataset.now = s?.playing ? 'on' : s && s.sec >= s.total ? 'again' : 'off'; };
  new MutationObserver(look).observe(play, { childList: true, characterData: true, subtree: true });
  // held sideways, the story starts under the top card, which is taller when a battle or a side has a long name. An opened card may lie over the story
  const bar = $('bar'), body = $('cardbody');
  new ResizeObserver(() => { if (body.hidden && bar.offsetHeight) root.style.setProperty('--bar', bar.offsetTop + bar.offsetHeight + 'px'); }).observe(bar);
  // over the story: a swipe to the side goes to the phase before or after, up and down opens and folds the text
  let from = null; const cap = $('cap');
  cap.addEventListener('touchstart', e => { from = root.classList.contains('phone') && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, text: !$('captext').hidden && e.target.closest('#captext') } : null; }, { passive: true });
  cap.addEventListener('touchend', e => {
    if (!from) return; const { clientX, clientY } = e.changedTouches[0], dx = clientX - from.x, dy = clientY - from.y, side = Math.abs(dx) > 50 && Math.abs(dx) > 1.6 * Math.abs(dy);
    if (side) { const all = [...$('marks').children], now = all.findIndex(b => b.getAttribute('aria-current') === 'true'); all[now + (dx < 0 ? 1 : -1)]?.click(); }
    else if (!from.text && Math.abs(dy) > 30 && dy > 0 !== $('captext').hidden) $('foldcap').click(); // down folds what is open, up opens what is folded
    from = null;
  }, { passive: true });
}
