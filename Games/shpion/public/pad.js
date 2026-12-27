// Телефон игрока. Вид у всех одинаковый: по словам, кнопкам и отсвету шпиона не узнать, отличается только лицо карты.
import { PAINTS, flat, word } from './places.js';
import { hand, plain } from './hand.js';

const $ = id => document.getElementById(id), HOLD = ['deal', 'look', 'talk']; // когда карту можно открывать
let d = null, round = 0, held = false, open = false, seen = false, gave = 0, sheet = '', drawn = '', naming = false, choice = null, note = ''; const out = new Set();
let H; try { H = hand($('glass'), $('slot'), $('card')); } catch (e) { console.warn('3D нет, показываю плоскую карту:', e.message); H = plain($('slot'), $('card')); }
const send = more => Phone.send({ r: d.r, ...more });

function flip(v) { open = v; if (v) seen = true; H.flip(v); send({ k: 'open', v }); say(); }
function give() { if (gave === d.r) return; gave = d.r; held = open = false; H.leave(); Phone.vibrate(15); send({ k: 'give' }); say(); }
function press() { if (['lobby', 'mix'].includes(d.phase)) { if (d.phase === 'mix') { H.shuffle(d.color); Phone.send({ k: 'mix' }); } return; } if (!held) return; if (d.phase === 'give') return give(); if (HOLD.includes(d.phase)) flip(!open); }

/* ---------- палец на карте: коснулся, перевернул. Повёл, карта наклонилась. Смахнул вверх, улетела ---------- */
{
  const el = $('card'); let from = null, moved = false;
  el.addEventListener('pointerdown', e => { from = { x: e.clientX, y: e.clientY, t: e.timeStamp }; moved = false; try { el.setPointerCapture(e.pointerId); } catch {} if (held) H.drag((e.offsetX / el.clientWidth - .5) * .9, (e.offsetY / el.clientHeight - .5) * .9); });
  el.addEventListener('pointermove', e => { if (!from || !held) return; const x = e.clientX - from.x, y = e.clientY - from.y; if (Math.hypot(x, y) > 10) moved = true; H.drag(x / el.clientWidth * 1.6, y / el.clientHeight * 1.6, d.phase === 'give' ? Math.max(0, -y) / el.clientHeight : 0); });
  const end = (e, ok) => { if (!from) return; const y = e.clientY - from.y, fast = -y / Math.max(1, e.timeStamp - from.t); from = null; if (ok && moved && held && d.phase === 'give' && (-y > el.clientHeight * .28 || -y > 30 && fast > .45)) return give(); H.drag(0, 0, 0); };
  el.addEventListener('pointerup', e => end(e, true)); el.addEventListener('pointercancel', e => { end(e, false); moved = false; }); el.addEventListener('click', () => { if (moved) { moved = false; return; } press(); });
}
document.addEventListener('visibilitychange', () => { if (document.hidden && open) { open = false; H.flip(false); say(); } }); // телефон отложили: карта прячется сама

/* ---------- слова ---------- */
let said = '';
function say() {
  const { phase } = d, win = (d.won === 'spies') === d.spy; let a = 'Смотри на экран', b = '';
  if (phase === 'lobby') [a, b] = ['Шпион', 'Сейчас раздадим карты'];
  else if (phase === 'mix') [a, b] = ['Помогай тасовать', 'Жми на колоду']; else if (phase === 'deal' && !held) [a, b] = ['Лови карту', 'Она летит с экрана к тебе'];
  else if (held && phase === 'give') [a, b] = ['Смахни карту вверх', 'Прямо в телевизор'];
  else if (held && HOLD.includes(phase)) [a, b] = open ? ['Нажми и спрячь', d.card === 'spy' ? 'Ты шпион. Узнай, где остальные' : 'Ты здесь. Не выдай место шпиону'] : seen ? ['Карта спрятана', 'Нажми, чтобы подсмотреть'] : ['Нажми на карту', 'И никому не показывай'];
  else if (phase === 'guess') b = 'Шпион угадывает место'; else if (phase === 'verdict') [a, b] = [win ? 'Победа!' : 'В этот раз мимо', d.gain ? 'Очки за этот раунд' : 'Очков в этом раунде нет']; else if (phase === 'finale') b = 'Карты сданы';
  if (said === a + b) return; const fresh = !said.startsWith(a); said = a + b; $('title').textContent = a; $('text').textContent = b; if (fresh) { $('say').classList.remove('in'); void $('say').offsetWidth; $('say').classList.add('in'); }
}

/* ---------- список: места раунда или игроки ---------- */
const show = name => { if (sheet === name) return; sheet = name; naming = false; choice = null; note = ''; $('sheet').classList.toggle('in', !!name); $('sheet').inert = !name; H.cover(!!name); if (name && open) flip(false); };
function rows() {
  if (!sheet) return; const vote = sheet === 'vote', key = [vote ? 'who' : 'where', d.r, d.paint, vote ? d.who.map(w => w.id + w.name).join() : ''].join('|'), box = $('list');
  if (key !== drawn) { drawn = key; box.className = vote ? 'who' : 'where'; box.replaceChildren(...(vote ? d.who.filter(w => w.id !== d.me).map(w => { const el = document.createElement('button'); el.className = 'mate'; el.dataset.id = w.id; el.style.setProperty('--c', w.color); el.append(Object.assign(document.createElement('i'), { textContent: w.n }), Object.assign(document.createElement('span'), { textContent: w.name })); return el; })
    : d.list.map((id, i) => { const el = document.createElement('button'); el.className = 'spot'; el.dataset.i = i; el.innerHTML = `<div class="art">${flat(id, d.paint)}</div><b>${word(id)}</b>`; return el; }))); }
  const last = sheet === 'guess', pick = last || naming, at = last ? choice ?? d.aim : choice;
  for (const el of box.children) { const i = +el.dataset.i; el.classList.toggle('on', vote ? d.vote === el.dataset.id : pick && at === i); if (!vote) el.classList.toggle('out', !pick && out.has(i)); }
  $('ask').textContent = vote ? 'Кто шпион?' : pick ? 'Где были остальные?' : 'Места раунда'; $('tip').textContent = vote ? d.vote ? 'Ещё можно передумать' : 'Нажми на имя' : pick ? 'Попытка одна' : note || 'Нажми на место, чтобы вычеркнуть';
  $('keys').classList.toggle('off', vote); $('quiet').hidden = last; $('quiet').textContent = naming ? 'Назад' : 'Назвать место'; $('loud').textContent = pick ? at === null ? 'Выбери место' : `Это ${word(d.list[at])}` : 'Закрыть'; $('loud').disabled = pick && at === null; $('loud').style.opacity = $('loud').disabled ? .5 : 1;
}
$('list').addEventListener('click', e => {
  const el = e.target.closest('button'); if (!el) return; if (sheet === 'vote') { d.vote = el.dataset.id; send({ k: 'vote', v: d.vote }); } else { const i = +el.dataset.i; if (sheet === 'guess') { choice = i; send({ k: 'aim', v: i }); } else if (naming) choice = i; else if (!out.delete(i)) out.add(i); } rows();
});
$('quiet').onclick = () => { if (naming) naming = false; else if (d.card === 'spy') naming = true; else note = 'Место называет только шпион'; choice = null; rows(); }; // кнопка есть у всех, чтобы шпиона не выдала
$('loud').onclick = () => { if (sheet === 'guess' || naming) { const at = choice ?? d.aim ?? null; if (at !== null) send({ k: 'name', v: at }); } else { show(''); foot(); } };
$('places').onclick = () => { if (d.phase !== 'talk') return; show('places'); rows(); }; $('call').onclick = () => { if (!d.calls) return; d.called = !d.called; d.calls = [d.calls[0] + (d.called ? 1 : -1), d.calls[1]]; send({ k: 'call', v: d.called }); foot(); };

function foot() {
  const talk = d.phase === 'talk' && held; $('foot').classList.toggle('off', !talk); $('foot').inert = !talk; if (!talk) return;
  $('call').classList.toggle('on', d.called); const [n, need] = d.calls, dots = Array.from({ length: need }, (_, i) => `<i class="${i < n ? 'full' : ''}"></i>`).join(''); if ($('dots').innerHTML !== dots) $('dots').innerHTML = dots;
}

/* ---------- новые данные с телевизора ---------- */
let paint = -1, party = 0;
Phone.on('data', data => {
  if (!data) return; const first = !d; d = data;
  if (round !== d.r) { round = d.r; held = open = seen = false; out.clear(); show(''); }
  if (paint !== d.paint) { paint = d.paint; const P = PAINTS[paint], s = document.body.style; s.setProperty('--a', P.a); s.setProperty('--b', P.b); s.setProperty('--y', P.y); H.paint(paint); }
  H.pile(['lobby', 'mix'].includes(d.phase), true);
  if (d.card && !held && gave !== d.r) { held = true; H.arrive(d.card, first); if (!first) Phone.vibrate(25); } else if (!d.card && held) { held = open = false; H.leave(); }
  if (open && !HOLD.includes(d.phase)) { open = false; H.flip(false); }
  if (d.phase === 'vote') show('vote'); else if (d.last) show('guess'); else if (sheet !== 'places' || d.phase !== 'talk') show('');
  if (d.phase === 'verdict' && party !== d.r) { party = d.r; if (!first && (d.won === 'spies') === d.spy) H.party([d.color, '#ffd27a', '#fff4dc']); }
  $('gain').textContent = d.phase === 'verdict' && d.gain ? `+${d.gain}` : ''; $('gain').style.setProperty('--c', d.color); $('ghost').style.visibility = held || ['lobby', 'mix', 'verdict'].includes(d.phase) ? 'hidden' : '';
  say(); foot(); rows();
});
