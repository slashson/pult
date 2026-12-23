// Пульт ведущего. Что показать, присылает телевизор. Свайп работает по всему экрану, поэтому судить можно не глядя: вправо верно, влево неверно.
const $ = id => document.getElementById(id), field = $('field'), ARROW = { up: '↑ ', left: '← ', right: '→ ', down: '↓ ', tap: '' };
let d = null, start = null, swiped = false, shown = '';
const send = act => { Phone.vibrate(30); Phone.send({ act, n: d?.n }); };

Phone.on('data', data => {
  d = data; if (!d) return;
  for (const id of ['head', 'note', 'ask', 'answer', 'big']) $(id).textContent = d[id] ?? '';
  const dirs = { ...d.dirs, ...(d.tap && { tap: d.tap }) }; field.className = `${Object.keys(dirs).length === 1 ? 'alone' : ''} ${d.dirs?.right === 'Верно' ? 'judge' : ''}`;
  for (const b of field.children) { const label = dirs[b.dataset.dir]; b.hidden = !label; b.textContent = label ? ARROW[b.dataset.dir] + label : ''; }
  const list = JSON.stringify(d.btns ?? []); if (list === shown) return; shown = list; // иначе кнопка сменится прямо под пальцем
  $('btns').replaceChildren(...(d.btns ?? []).map(({ act, label }) => { const b = document.createElement('button'); b.textContent = label; b.dataset.act = act; return b; }));
});

addEventListener('pointerdown', e => { start = [e.clientX, e.clientY]; swiped = false; });
addEventListener('pointermove', e => {
  if (!start || swiped) return; const dx = e.clientX - start[0], dy = e.clientY - start[1]; if (Math.hypot(dx, dy) < 44) return;
  swiped = true; const dir = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up'; if (d?.dirs?.[dir]) send(dir);
});
for (const name of ['pointerup', 'pointercancel']) addEventListener(name, () => { start = null; });
addEventListener('click', e => { if (swiped) return; const b = e.target.closest('button'); if (b) send(b.dataset.act ?? b.dataset.dir); else if (d?.tap) send('tap'); });
