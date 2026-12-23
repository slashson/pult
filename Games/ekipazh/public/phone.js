// Пульт на телефоне. Рисует только то, что лежит в data: телефон могут перезагрузить в любой момент.
import { pic } from './pics.js';

const $ = id => document.getElementById(id), order = $('order'), keys = $('keys'), big = $('big'), word = $('word');
const BOLT = '<svg viewBox="0 0 24 24" fill="#54d3f3"><path d="M13.5 1 4 13.5h6L8.5 23 20 9.5h-6.5z"/></svg>';
const BIG = { fire: ['ОГОНЬ!', 'Жми, когда на телевизоре кольцо сойдётся'], hush: ['НЕ ЖМИ', 'Правда, не надо'], brake: ['ТОРМОЗИ!', 'Жми часто-часто!'] };
const REST = { won: ['Долетели!', 'Смотри на телевизор'], lost: ['Ой', 'Смотри на телевизор'] };
let data = null, shown = {};

/* ---------- слово во всю ширину ---------- */
const pen = document.createElement('canvas').getContext('2d');
function fit(el, text, font, width, height, most) {
  pen.font = `${font[0]} 100px ${font[1]}`; const size = Math.min(most, height, 100 * width / Math.max(1, pen.measureText(text).width));
  el.style.fontSize = `${Math.floor(size)}px`;
}
const HALF = { them: 'Жми свою!', me: 'Держи!' };           // поручение на двоих: чья половина уже нажата
const DISPLAY = ['800', 'Unbounded'], TEXT = ['800', '"Golos Text"'];
function measure() {
  if (!big.hidden) { const r = big.getBoundingClientRect(), long = BIG[data.mode][0].split(' ').sort((a, b) => b.length - a.length)[0]; fit($('big-word'), long, DISPLAY, (r.width - 56) * .97, r.height * .3, 96); }
  if (!data?.keys) return;
  if (data.order?.text) { const r = order.getBoundingClientRect(); fit(word, data.order.text, DISPLAY, (r.width - 32) * .97, r.height * (data.order.own ? .4 : .56), 118); } else word.style.fontSize = '';
  for (const el of keys.querySelectorAll('.key:not(.art)')) { const r = el.getBoundingClientRect(), t = el.textContent; fit(el.firstChild, t, TEXT, r.width - 20, r.height * .5, /^\d+$/.test(t) ? 84 : 40); }
}
addEventListener('resize', measure); document.fonts.addEventListener('loadingdone', measure);
for (const f of ['800 20px Unbounded', '800 20px "Golos Text"', '700 20px "Golos Text"']) document.fonts.load(f, 'Пульт 1').then(measure, () => {});

/* ---------- рисуем ---------- */
const again = (el, name) => { el.classList.remove(name); void el.offsetWidth; el.classList.add(name); };
function draw(next) {
  if (!next) return;
  const first = !data; data = next;
  const { mode } = next, one = BIG[mode], rest = REST[mode];
  document.body.className = [mode, next.look && 'look', (one || rest) && 'whole'].filter(Boolean).join(' ');
  big.hidden = !one; $('rest').hidden = !rest;
  if (one) { $('big-word').textContent = one[0]; $('big-tip').textContent = one[1]; if (shown.big !== next.key + mode) big.className = ''; shown.big = next.key + mode; measure(); }
  if (rest) { $('rest-word').textContent = rest[0]; $('rest-tip').textContent = rest[1]; }
  if (next.keys) { drawKeys(next); drawOrder(next); }
  const f = next.flash;
  if (f && f.n !== shown.flash) { shown.flash = f.n; if (!first) flash(f); }
}

function drawKeys({ n, keys: list, jam, order: o }) {
  if (shown.n !== n) {
    shown.n = n; shown.jam = null;
    keys.replaceChildren(...list.map(k => { const b = document.createElement('button'), s = document.createElement('span'); b.type = 'button'; b.className = `key${k.art ? ' art' : ''}`; b.dataset.id = k.id; b.setAttribute('aria-label', k.text ?? k.art); if (k.art) s.innerHTML = pic(k.art); else s.textContent = k.text; b.append(s); return b; }));
    const j = document.createElement('div'); j.id = 'jam'; j.innerHTML = `${BOLT}Замкнуло<i></i>`; keys.append(j); measure();
  }
  for (const el of keys.querySelectorAll('.key')) el.classList.toggle('pair', !!o?.own && el.dataset.id === o.own);
  keys.classList.toggle('jam', !!jam);
  if (jam && jam.n + jam.for !== shown.jam) { shown.jam = jam.n + jam.for; $('jam').style.setProperty('--jam', `${jam.for}s`); again(keys, 'jam'); }
}

function drawOrder({ order: o, look, flash: f }) {
  const id = o ? `${o.id}/${o.sync}` : `-${look ?? ''}`, mine = o?.own && data.keys.find(k => k.id === o.own);
  if (mine) { order.classList.toggle('half', !!o.half); $('own').textContent = HALF[o.half] ?? (mine.text ? `Твоя: ${mine.text}` : 'Твоя мигает'); }
  if (shown.order === id) return;
  const fresh = !o || shown.id !== o.id; shown.order = id; shown.id = o?.id;
  const end = look || !f ? 'idle' : f.kind === 'lost' ? 'lost' : 'done';
  order.className = o ? `on${o.art ? ' art' : ''}${o.own ? ' own' : ''}${o.half ? ' half' : ''}` : end;
  if (!o) {
    $('say').textContent = look ? { intro: 'Это твои кнопки', break: 'Новые кнопки', redeal: 'Кнопки сменились' }[look] : ''; word.textContent = look ? 'Запоминай' : { idle: 'Слушай', done: 'Есть!', lost: 'Поздно' }[end];
    word.style.fontSize = '30px'; return;
  }
  $('say').textContent = o.say; if (o.art) word.innerHTML = pic(o.art); else word.textContent = o.text;
  order.style.setProperty('--total', `${o.total}s`); order.style.setProperty('--from', `${o.left - o.total}s`);
  const fuse = $('fuse'); fuse.replaceWith(fuse.cloneNode()); measure();
  if (fresh) { again(order, 'fresh'); Phone.vibrate(35); }
}
// «Есть!» и «Поздно» видны мгновение, потом табло снова просит слушать
order.addEventListener('animationend', e => { if (e.animationName === 'settle' && !data.order) { order.className = 'idle'; word.textContent = 'Слушай'; } });

function flash({ key, kind }) {
  const el = key === 'fire' || key === 'hush' ? big : keys.querySelector(`[data-id="${key}"]`); if (!el) return;
  for (const k of ['ok', 'bad', 'early', 'half']) el.classList.remove(k);
  if (kind !== 'late') again(el, kind);
  Phone.vibrate(kind === 'ok' ? 30 : kind === 'bad' ? [70, 40, 70] : 12);
}

/* ---------- пальцы: жмём по касанию, а не по отрыву, и сколько угодно пальцев сразу ---------- */
const fingers = new Map();
const target = el => el?.closest?.('.key, #big');
function down(e) {
  const el = target(e.target); if (!el || !data || fingers.has(e.pointerId)) return;
  const k = el === big ? data.mode : el.dataset.id; fingers.set(e.pointerId, { el, k }); el.classList.add('down');
  try { el.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ }
  if (el === big || data.live && !data.jam) Phone.send({ d: k, n: data.n }); Phone.vibrate(12);
}
function up(e) {
  const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId);
  if (![...fingers.values()].some(x => x.el === f.el)) f.el.classList.remove('down');
  if (f.el !== big) Phone.send({ u: f.k, n: data.n });
}
addEventListener('pointerdown', down); for (const name of ['pointerup', 'pointercancel']) addEventListener(name, up);
addEventListener('touchmove', e => e.preventDefault(), { passive: false });
Phone.on('data', draw);
