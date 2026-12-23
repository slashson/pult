// Стенд пультов «Махача»: одиннадцать упражнений, по одному на каждый вид управления.
// Телефон рисует pad.js, движения понимает gestures.js, бой считает fight.js. Здесь решается, какое сейчас упражнение и что кому показать.
import { Fight, HEROES } from './fight.js';
import { FIGURES, TUNE } from './gestures.js';
import { stages } from './m/rules.js';
import { roar, tone } from './m/sound.js';
import { render, view } from './scene.js';

/* ---------- упражнения ---------- */
const LEVELS = [{ name: 'Лёгкий', wind: 1, every: 3, guard: .4, pace: .5 }, { name: 'Средний', wind: .72, every: 2.1, guard: 1.2, pace: .7 }, { name: 'Сложный', wind: .5, every: 1.5, guard: 2.4, pace: .9 }];
const WAYS = {
  strike: [
    { id: 'swipe', name: 'Свайпы', hint: 'Левый палец ведёт бойца, правый бьёт свайпами. Кнопок нет: пальцы можно класть куда угодно.', text: '' },
    { id: 'jab', name: 'Касание и свайпы', hint: 'Касание бьёт быстро и легко, свайп сильнее. Палец устаёт меньше, чем от одних свайпов.', text: 'Касание: быстрый удар' },
  ],
  block: [
    { id: 'tap', name: 'Касание', hint: 'Над соперником загорелся «!»: коснитесь правой половины. В последний миг это парирование.', text: 'Коснись: блок' },
    { id: 'hold', name: 'Держать', hint: 'Положите правый палец и держите: щит стоит полторы секунды. Свайп с того же места бьёт в ответ.', text: 'Держи: блок' },
    { id: 'back', name: 'Шаг назад', hint: 'Ведите левый палец от соперника: боец отступает и закрывается, как в старых драках.', text: '' },
  ],
  super: [
    { id: 'box', name: 'Квадрат', hint: 'Сила полна, половина телефона побелела. Нарисуйте правым пальцем квадрат, не отрываясь.', mark: 'square', text: 'Нарисуй квадрат' },
    { id: 'both', name: 'Оба вверх', hint: 'Сила полна, половина телефона побелела. Проведите двумя пальцами вверх одновременно.', mark: 'up', text: 'Оба пальца вверх' },
  ],
};
const LESSONS = [
  { name: 'Стандарт', title: 'Ходьба и удары', way: 'strike', rule: { heal: true, roam: true, pace: .35 } },
  { name: 'Рывок', title: 'Рывок', hint: 'Коротко смахните левым пальцем и отпустите: боец отскочит от удара или догонит соперника.', rule: { heal: true, roam: true, pace: .5, wind: .9, every: 2.6 }, dash: true },
  { name: 'Блок', title: 'Блок', way: 'block', rule: { heal: true, pace: .6, wind: .8, every: 2.1 } },
  { name: 'Супер', title: 'Суперудар', way: 'super', rule: { heal: true, pace: .35, power: true, full: true } },
  { name: 'Клинки', title: 'Клинки', hint: 'Рубите правым пальцем под любым углом. Удар навстречу чужому отбивает клинок.', rule: { heal: true, pace: .5, blades: true, wind: .9, every: 2.4 }, slash: true },
  { name: 'Комбо', title: 'Комбинации', hint: 'Повторите стрелки правым пальцем, можно не отрываясь. Три верных подряд дают серию.', rule: { heal: true, pace: .3, combo: true } },
  { name: 'Травма', title: 'Травма', hint: 'Рука болит: удары вбок слабые, телефон отвечает двойной дрожью. Бейте вверх и вниз.', rule: { heal: true, pace: .35, injury: true } },
  { name: 'Фаталити', title: 'Фаталити', hint: 'Нарисуйте фигуру одним росчерком: в любом месте и любого размера. Потом повторите три стрелки.', rule: { phase: 'trace' } },
  { name: 'Боец', title: 'Выбор бойца', hint: 'Листайте влево и вправо в любом месте телефона. Касание выбирает.', rule: { phase: 'pick' } },
  { name: 'Арена', title: 'Арена и уровень', hint: 'Влево и вправо меняют арену, вверх и вниз уровень. Касание начинает бой.', rule: { phase: 'select' } },
  { name: 'Бой', title: 'Всё вместе', hint: 'Обычный бой. Удары, блок и суперудар такие, какие вы выбрали в упражнениях 1, 3 и 4.', rule: { power: true, roam: true }, dash: true, all: true },
];
const FEEL = { // «средний» это то, что стоит в gestures.js
  travel: { name: 'Ползунок', list: [[36, 'короче'], [TUNE.travel, 'средний'], [64, 'длиннее']] },
  swipe: { name: 'Свайп', list: [[24, 'короче'], [TUNE.swipe, 'средний'], [46, 'длиннее']] },
};
const saved = Pult.storage.get('pads', {}), memory = { level: 0, stage: 1, ...saved, tune: { ...saved.tune }, way: { strike: 'swipe', block: 'tap', super: 'box', ...saved.way } }, keep = () => Pult.storage.set('pads', memory);

/* ---------- бойцы ---------- */
const bot = { id: 'bot', name: 'Компьютер', color: '#4fd8e8', bot: true, online: true, vibrate() {} };
const crew = () => [Pult.players[0] ?? bot, Pult.players[1] ?? bot], fight = new Fight(crew()), { g } = fight, phones = new Map(); // phones: что сейчас делают пальцы
const phone = f => phones.get(f.player.id) ?? phones.set(f.player.id, { size: [844, 342], v: 0, l: 0, r: 0, path: [], ink: [], said: '', at: -9 }).get(f.player.id);
let index = 0, figure = 0; const lesson = () => LESSONS[index], way = kind => WAYS[kind].find(w => w.id === memory.way[kind]);
for (const name of ['join', 'leave']) Pult.on(name, () => { crew().forEach((player, i) => { g.fighters[i].player = player; }); go(index); });

function go(n, { keep: stay = false } = {}) {
  index = (n + LESSONS.length) % LESSONS.length; const { rule, all, way: own } = lesson();
  g.stage = memory.stage; fight.reset({ ...rule, ...(all && LEVELS[memory.level]), block: all || own === 'block' ? blocking() : '', jab: jabs() }, { keep: stay });
  for (const p of phones.values()) Object.assign(p, { ink: [], said: '' }); $('pops').replaceChildren();
  chrome();
}
fight.done = why => { if (why === 'fatal') figure = (figure + 1) % 3; go(index); };
// Касание не может и бить, и закрывать: если им бьют, закрываются удержанием
const jabs = () => (lesson().all || lesson().way === 'strike') && memory.way.strike === 'jab', blocking = () => jabs() && memory.way.block === 'tap' ? 'hold' : memory.way.block;
function choose(kind, id) { memory.way[kind] = id; keep(); go(index, { keep: true }); }

/* ---------- что показать на телефоне ---------- */
const want = () => Object.keys(FIGURES)[figure];
function pad(f) {
  const l = lesson(), base = { n: index + 1, name: l.name, color: f.player.color, tune: memory.tune }, wait = (mark, title, text = '') => ({ ...base, kind: 'wait', right: { mark, title, text, state: 'rest' } });
  const ask = (mark, title, text = '', more) => ({ ...base, kind: 'menu', right: { mark, title, text }, ...more });
  if (g.phase === 'trace') {
    if (f.hp <= 0) return wait('wait', 'Смотри на экран');
    return f.drawn ? ask('seq', '', '', { seq: f.seq, at: f.cursor }) : { ...base, kind: 'draw', right: { mark: want(), title: 'Нарисуй', text: 'Где угодно, любого размера' } };
  }
  if (g.phase === 'pick') { const who = picker(f); return who ? ask('side', HEROES.find(h => h.id === who.hero).name, who === f ? 'Коснись, чтобы выбрать' : 'Это соперник. Коснись, чтобы выбрать') : wait('check', 'Выбрал'); }
  if (g.phase === 'select') return ask('both', stages[memory.stage].short, `${LEVELS[memory.level].name}. Коснись, чтобы начать`);
  if (g.phase !== 'fight') return wait('wait', 'Смотри на экран');
  const full = f.energy === 100, power = way('super'), block = WAYS.block.find(w => w.id === blocking()), blocks = l.all || l.way === 'block', left = { mark: 'move', title: 'Ходьба', text: l.dash ? 'Коротко смахни: рывок' : blocks && block.id === 'back' ? 'Отходи: блок' : '' };
  let right = { mark: l.slash ? 'slash' : 'swipe', title: 'Удары', text: [jabs() && way('strike').text, blocks && block.text].filter(Boolean).join('. ') };
  if (f.seq) right = { mark: 'seq' };
  if (f.injury) right = { mark: 'swipe', title: 'Удары', text: 'Вбок слабее', dim: ['left', 'right'] };
  if (full) right = { mark: power.mark, title: 'Супер', text: power.text, state: 'ready' };
  return { ...base, kind: 'fight', left, right, slash: !!l.slash, dash: !!l.dash, block: blocks ? block.id : '', jab: jabs(), super: full ? power.id : '', seq: f.seq ?? undefined, at: f.seq ? f.cursor : undefined };
}
// Один телефон выбирает по очереди себя и соперника
const picker = f => !f.locked ? f : g.fighters[1].player.bot && !g.fighters[1].locked ? g.fighters[1] : null;

/* ---------- что пришло с телефона ---------- */
const WORDS = { up: 'Апперкот ↑', down: 'Нога ↓', left: 'Хук ←', right: 'Прямой →' }, ARROWS = { up: '↑', down: '↓', left: '←', right: '→' };
Pult.on('message', ({ player, data: m }) => {
  const f = g.fighters.find(f => f.player.id === player.id); if (!f || !m) return;
  const p = phone(f), said = text => { p.said = text; p.at = g.real; };
  if (m.n) return go(index + m.n);
  if (m.hi) { p.size = m.hi; return; }
  p.heard = g.real;
  if ('v' in m) { if (!m.r !== !p.r) fight.palm(f, !!m.r); Object.assign(p, m); if (m.r) p.path.push([...m.r, g.real]); return fight.walk(f, m.v); }
  if (m.g) return draw(f, p, m, said);
  if (g.phase === 'pick' || g.phase === 'select') return menu(f, m, said);
  if (m.s) {
    if (m.back && m.s !== f.seq?.[f.cursor]) return; // палец просто вернулся
    if (f.seq) { const ok = fight.arrow(f, m.s); said(`${ok ? 'Верно' : 'Не та'} ${ARROWS[m.s]}`); if (!ok) shake('arrows'); return; }
    if (g.phase !== 'fight') return;
    said(lesson().slash ? 'Росчерк' : WORDS[m.s]); fight.strike(f, m.s, { angle: m.a });
  }
  if (m.t) { said('Касание'); if (jabs()) fight.jab(f); else fight.tap(f); }
  if ('h' in m) { if (fight.rule.block === 'hold') said(m.h ? 'Держит' : ''); fight.hold(f, !!m.h); }
  if (m.d) { said(m.d < 0 ? 'Рывок ←' : 'Рывок →'); if (lesson().dash) fight.dash(f, m.d); }
  if (m.b || m.u) { said(m.b ? 'Квадрат' : 'Оба вверх'); if ((m.b ? 'box' : 'both') === memory.way.super) fight.power(f); }
});
function menu(f, m, said) {
  if (m.s) { said(ARROWS[m.s]); tone(520, .06, 'triangle'); }
  const step = { left: -1, right: 1 }[m.s] ?? 0;
  if (g.phase === 'select') {
    if (step) memory.stage = g.stage = (memory.stage + step + stages.length) % stages.length;
    if (m.s === 'up' || m.s === 'down') memory.level = Math.max(0, Math.min(2, memory.level + (m.s === 'up' ? 1 : -1)));
    keep(); if (m.t) { said('Касание'); tone(660, .2, 'triangle', 990); go(LESSONS.length - 1); }
    return;
  }
  const who = picker(f); if (!who) return;
  if (step) { const i = HEROES.findIndex(h => h.id === who.hero); who.hero = HEROES[(i + step + HEROES.length) % HEROES.length].id; }
  if (m.t) {
    said('Касание'); who.locked = true; who.lockedAt = g.time; tone(660, .2, 'triangle', 990);
    if (g.fighters.every(x => x.locked)) { const now = index; Pult.after(1.1, () => { if (index === now && g.phase === 'pick') go(index + 1); }); }
  }
}
// Рисунок: точки приходят кусками, в тысячных долях высоты телефона
function draw(f, p, m, said) {
  if (g.phase !== 'trace' || f.drawn || f.hp <= 0) return;
  if (m.start) p.ink = []; p.ink.push(...m.g); if (!m.end) return;
  if (m.is === null) { p.ink = []; return; } // просто задели
  const id = want();
  if (m.is === id) { said(`${FIGURES[id].name}: да`); f.drawn = true; f.cursor = 0; f.seq = [['right', 'up', 'left'], ['down', 'right', 'up'], ['left', 'down', 'right']][figure]; tone(523, .34, 'triangle', 1046); roar(.4); f.player.vibrate([40, 30, 90]); }
  else { said(m.is ? `Похоже: ${FIGURES[m.is].name.toLowerCase()}` : 'Не понял'); shake('board'); tone(130, .2, 'triangle', 75); f.player.vibrate([24, 32, 24]); setTimeout(() => { if (!f.drawn && !p.r) p.ink = []; }, 500); }
}

/* ---------- экран ---------- */
const $ = id => document.getElementById(id), put = (el, text) => { if (el.textContent !== text) el.textContent = text; };
const TURN = { right: 0, down: 90, left: 180, up: 270 }, arrow = dir => `<svg viewBox="0 0 88 88" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(${TURN[dir]} 44 44)"><path d="M14 44h60M50 20l24 24-24 24"/></g></svg>`;
function buttons(box, list, on, act) { box.replaceChildren(...list.map(([id, text]) => { const b = document.createElement('button'); b.textContent = text; b.className = id === on ? 'on' : ''; b.onclick = () => act(id); return b; })); }
function chrome() {
  const l = lesson(), own = l.way && WAYS[l.way], letter = own ? 'АБВ'[own.findIndex(w => w.id === memory.way[l.way])] : '';
  put($('task').querySelector('b'), `${index + 1}${letter}`); put($('task').querySelector('h1 span'), l.title); put($('task').querySelector('p'), own ? way(l.way).hint : l.hint);
  buttons($('variants'), (own ?? []).map((w, i) => [w.id, `${'АБВ'[i]}  ${w.name}`]), memory.way[l.way], id => choose(l.way, id)); $('variants').hidden = !own;
  buttons($('list'), LESSONS.map((x, i) => [i, `${i + 1}`]), index, go);
  $('tune').replaceChildren(...Object.entries(FEEL).map(([key, { name, list }]) => { const row = document.createElement('div'), label = document.createElement('span'), box = document.createElement('nav'); label.textContent = name; buttons(box, list, memory.tune[key] ?? TUNE[key], v => { memory.tune[key] = v; keep(); chrome(); }); row.append(label, box); return row; }));
}
function shake(id) { const el = $(id); el.classList.remove('wrong'); void el.offsetWidth; el.classList.add('wrong'); }
fight.pop = (f, text, kind) => {
  const el = document.createElement('b'), spot = f ? view.spots[f.id] : { x: 960, y: 850 }; el.className = `pop ${kind}`; el.textContent = text;
  el.style.left = `${spot.x / 10 + (f && kind !== 'say' ? Math.random() * 8 - 4 : 0)}rem`; el.style.top = `${Math.max(30, spot.y / 10 - { hit: 0, heavy: 3, super: 5, word: 12, say: 8, gold: 9 }[kind] ?? 0)}rem`;
  el.addEventListener('animationend', () => el.remove()); $('pops').append(el); while ($('pops').children.length > 12) $('pops').firstChild.remove();
};
const sized = canvas => { const k = canvas.clientWidth * devicePixelRatio / canvas.clientWidth || 1, w = Math.round(canvas.clientWidth * k), h = Math.round(canvas.clientHeight * k); if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; } const c = canvas.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w, h); c.lineCap = c.lineJoin = 'round'; return [c, canvas.clientWidth, canvas.clientHeight]; };
const line = (c, list, width, color) => { if (list.length < 2) return; c.beginPath(); list.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.lineWidth = width; c.strokeStyle = color; c.stroke(); };

// Телефон в углу: где лежат пальцы и что из этого понято
const mini = $('phone').querySelector('canvas');
function mirror(f) {
  const p = phone(f), [c, w, h] = sized(mini), [W, H] = p.size, k = Math.min(w / W, h / H), x0 = 0, y0 = h - H * k, whole = pad(f).kind !== 'fight', X = v => x0 + v / 1000 * W * k, Y = v => y0 + v / 1000 * H * k, half = (W * k - 6) / 2;
  const box = (x, wide, on) => { c.beginPath(); c.roundRect(x, y0, wide, H * k, 16); c.fillStyle = on ? '#2d313d' : 'rgb(7 8 11 / .72)'; c.fill(); if (on) { c.lineWidth = 2; c.strokeStyle = '#f4f1ea'; c.stroke(); } };
  if (whole) box(x0, W * k, p.r); else { box(x0, half, p.l); box(x0 + half + 6, half, p.r); }
  const dot = ([x, y]) => { c.beginPath(); c.arc(X(x), Y(y), 10, 0, 7); c.fillStyle = f.player.color; c.fill(); };
  if (p.l && !whole) { const cx = X(p.l[2]), cy = Math.max(y0 + 14, Y(p.l[1]) - 34); c.beginPath(); c.roundRect(cx - 40, cy - 12, 80, 24, 12); c.lineWidth = 2; c.strokeStyle = '#f4f1ea'; c.stroke(); c.beginPath(); c.roundRect(cx - 13 + 25 * Math.max(-1, Math.min(1, (p.l[0] - p.l[2]) / 1000 * W / (memory.tune.travel ?? TUNE.travel))), cy - 8, 26, 16, 8); c.fillStyle = p.v ? f.player.color : '#f4f1ea'; c.fill(); dot(p.l); }
  while (p.path.length && g.real - p.path[0][2] > .4) p.path.shift();
  line(c, p.path.map(([x, y]) => [X(x), Y(y)]), 6, f.player.color); if (p.r) dot(p.r);
  put($('phone').querySelector('p'), g.real - p.at < 1.6 ? p.said : '');
}
// Фаталити: фигура посередине экрана, поверх неё то, что рисует палец. Место на экране то же, что на телефоне
function board(f) {
  const show = g.phase === 'trace' && !f.drawn; $('board').hidden = !show; if (!show) return;
  const p = phone(f), [c, w, h] = sized($('board')), [W, H] = p.size, k = h / H, x0 = (w - W * k) / 2, s = h * .84;
  const shape = FIGURES[want()].points.map(([x, y]) => [w / 2 + (x - 50) / 100 * s, h / 2 + (y - 50) / 100 * s]);
  line(c, shape, h * .05, 'rgb(7 8 11 / .6)'); c.setLineDash([h * .035, h * .045]); line(c, shape, h * .018, 'rgb(244 241 234 / .8)'); c.setLineDash([]);
  line(c, p.ink.map(([x, y]) => [x0 + x / 1000 * h, y / 1000 * h]), h * .034, f.player.color);
}
let shown = '';
function hud() {
  const [a, b] = g.fighters, fighting = ['fight', 'knock'].includes(g.phase), alive = g.phase === 'fight';
  g.fighters.forEach((f, i) => { const el = $(`life${i}`); el.hidden = !fighting; put(el.firstChild, f.player.name); el.style.setProperty('--c', f.player.color); el.children[1].style.setProperty('--v', f.hp); el.children[2].style.setProperty('--v', f.energy); el.children[2].hidden = !fight.rule.power; el.classList.toggle('full', f.energy === 100); });
  const warned = alive && g.fighters.find(f => f.player.bot && f.ai.go); $('warn').hidden = !warned; if (warned) { $('warn').style.left = `${view.spots[warned.id].x / 10}rem`; $('warn').style.top = `${Math.max(38, view.spots[warned.id].y / 10 - 7)}rem`; }
  const s = a.seq && (alive || g.phase === 'trace' && a.drawn) ? JSON.stringify([a.seq, a.cursor]) : ''; if (s !== shown) { shown = s; $('arrows').innerHTML = s ? a.seq.map((dir, i) => `<span class="${i < a.cursor ? 'done' : i === a.cursor ? 'now' : ''}">${arrow(dir)}</span>`).join('') : ''; $('arrows').style.setProperty('--c', a.player.color); }
  $('names').hidden = g.phase !== 'pick'; if (g.phase === 'pick') g.fighters.forEach((f, i) => { const h = HEROES.find(h => h.id === f.hero), later = i && b.player.bot && !a.locked, el = $('names').children[i], text = later ? '' : `${h.name}|${f.locked ? 'Готов' : i && b.player.bot ? 'Соперник' : f.player.name}`; if (el.dataset.text !== text) { el.dataset.text = text; const small = document.createElement('small'), [name, note = ''] = text.split('|'); small.textContent = note; el.replaceChildren(name, small); } });
  $('arena').hidden = g.phase !== 'select'; if (g.phase === 'select') { put($('arena').firstChild, `‹  ${stages[memory.stage].name}  ›`); put($('arena').lastChild, `↑ ↓  Уровень: ${LEVELS[memory.level].name.toLowerCase()}`); }
  mirror(a); board(a);
}

/* ---------- клавиатура компьютера: листать упражнения и варианты ---------- */
addEventListener('keydown', e => {
  const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key], v = { ArrowUp: -1, ArrowDown: 1 }[e.key], own = WAYS[lesson().way];
  if (n) go(index + n); if (/^[1-9]$/.test(e.key)) go(e.key - 1);
  if (v && own) choose(lesson().way, own[(own.findIndex(w => w.id === memory.way[lesson().way]) + v + own.length) % own.length].id);
});

go(Math.max(0, Number(Pult.storage.get('at', 1)) - 1));
Pult.loop(dt => {
  for (const f of g.fighters) { if (!f.player.bot && f.want && (!f.player.online || g.real - phone(f).heard > 1)) fight.walk(f, 0); } // телефон замолчал с пальцем на ползунке: дальше сам не идёт
  if (dt) fight.step(dt);
  for (const f of g.fighters) if (!f.player.bot) f.player.pad({ type: 'page', key: 'pads', data: pad(f) });
  render(g); hud();
});
Pult.ready();
window.bench = { fight, g, go, phones, memory }; // проверке: заглянуть внутрь
