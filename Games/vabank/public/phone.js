// Пульт ведущего, а в «Лудке» ещё и стол для ставок у остальных. Что показать, присылает телевизор. Свайп работает по всему экрану, поэтому судить можно не глядя: вправо верно, влево неверно.
const $ = id => document.getElementById(id), field = $('field'), ARROW = { up: '↑ ', left: '← ', right: '→ ', down: '↓ ', tap: '' };
let d = null, start = null, swiped = false, shown = '';
const send = act => { Phone.vibrate(30); Phone.send({ act, n: d?.n }); };
// Вопрос самый крупный из тех, что оставляют кнопкам треть экрана
const fit = () => { let size = 28; if (d?.ask) do $('ask').style.fontSize = `${size}px`; while ((field.offsetHeight < Math.min(170, innerHeight * .3) || document.body.scrollHeight > innerHeight) && --size > 16); };
addEventListener('resize', fit); document.fonts.ready.then(fit);

Phone.on('data', data => {
  d = data; if (!d) return;
  for (const id of ['head', 'note', 'ask', 'answer', 'big']) $(id).textContent = d[id] ?? '';
  // Стол: mine это своя ставка, side то, что выпало. Лишнее гаснет, но места не меняет
  const table = $('bets'); table.hidden = !d.bets; document.body.className = !d.side || !d.mine ? '' : d.side === d.mine ? 'won' : 'lost';
  if (d.bets) for (const b of table.children) { const id = b.dataset.act, [name, pay] = d.bets[id], mark = d.side ?? d.mine; if (b.textContent !== name + pay) b.replaceChildren(name, Object.assign(document.createElement('b'), { textContent: pay })); b.disabled = !d.open; b.className = `${id === d.mine ? 'mine' : ''} ${mark && id !== mark ? 'rest' : ''} ${id === d.side ? 'fell' : ''}`; }
  const dirs = { ...d.dirs, ...(d.tap && { tap: d.tap }) }; field.className = `${Object.keys(dirs).length === 1 ? 'alone' : ''} ${d.dirs?.right === 'Верно' ? 'judge' : ''}`;
  for (const b of field.children) { const label = dirs[b.dataset.dir]; b.hidden = !label; b.textContent = label ? ARROW[b.dataset.dir] + label : ''; }
  const list = JSON.stringify(d.btns ?? []); if (list !== shown) $('btns').replaceChildren(...(d.btns ?? []).map(({ act, label }) => { const b = document.createElement('button'); b.textContent = label; b.dataset.act = act; return b; })); // только новые, иначе кнопка сменится прямо под пальцем
  shown = list; fit();
});

addEventListener('pointerdown', e => { start = [e.clientX, e.clientY]; swiped = false; });
addEventListener('pointermove', e => {
  if (!start || swiped) return; const dx = e.clientX - start[0], dy = e.clientY - start[1]; if (Math.hypot(dx, dy) < 44) return;
  swiped = true; const dir = Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up'; if (d?.dirs?.[dir]) send(dir);
});
for (const name of ['pointerup', 'pointercancel']) addEventListener(name, () => { start = null; });
addEventListener('click', e => { if (swiped) return; const b = e.target.closest('button'); if (b) send(b.dataset.act ?? b.dataset.dir); else if (d?.tap) send('tap'); });
