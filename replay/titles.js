// The titles on the sections of the progress bar. viewer.js fills #marks with one button per phase and marks the ones played and the current one.
// Here each section gets the room its title needs: one line where all of them fit, else two; on a phone one line in a row that moves with the story.
{
  const marks = document.getElementById('marks'), pen = document.createElement('canvas').getContext('2d'); let hands = -9999;
  const wide = t => pen.measureText(t).width, half = t => { const w = t.split(' '); return Math.min(wide(t), ...w.slice(1).map((_, i) => Math.max(wide(w.slice(0, i + 1).join(' ')), wide(w.slice(i + 1).join(' '))))); };
  function centre(calm) { // the current section stays in sight, except while somebody moves the row by hand
    const now = marks.querySelector('[aria-current=true]'); if (!now || performance.now() - hands < 4000 || marks.scrollWidth <= marks.clientWidth) return;
    marks.scrollTo({ left: now.offsetLeft - (marks.clientWidth - now.offsetWidth) / 2, behavior: calm || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }
  function fit() {
    const all = [...marks.children]; if (!all.length || !marks.clientWidth) return;
    const phone = document.documentElement.classList.contains('phone'), names = all.map(b => b.textContent), fits = a => a.reduce((n, x) => n + x + 3, -3) <= marks.clientWidth;
    marks.style.removeProperty('--letters'); const css = getComputedStyle(all[0]), size = parseFloat(css.fontSize), room = (f, px) => { pen.font = `700 ${px}px ${css.fontFamily}`; return names.map(t => 8 + Math.ceil(f(t))); }; // the current one is bold
    let least = room(wide, size); const single = phone || fits(least); marks.classList.toggle('single', single);
    if (!single) for (let px = size; px > 11.5; px--) { least = room(half, px); marks.style.setProperty('--letters', px + 'px'); if (fits(least)) break; } // nine or ten sections in a narrow window: smaller letters
    all.forEach((b, i) => { b.style.minWidth = least[i] + 'px'; }); centre(true);
  }
  new MutationObserver(list => list.some(m => m.type !== 'attributes') ? fit() : centre()).observe(marks, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['aria-current'] });
  new ResizeObserver(fit).observe(marks); document.fonts?.ready.then(fit);
  for (const t of ['touchmove', 'wheel']) marks.addEventListener(t, () => { hands = performance.now(); }, { passive: true });
  marks.addEventListener('click', () => { hands = -9999; centre(); });
}
