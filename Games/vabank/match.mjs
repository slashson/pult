// Партии без браузера: настоящая game.js, подставной Pult и люди, которые жмут наугад. node Games/vabank/match.mjs [партий] [с какой]. Долго? Запустите несколько частей сразу: 50 0, 50 50, 50 100
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { play } from './public/game.js';
import { FINAL, WAVES } from './public/questions.js';
import { LUCK, MODS, SIDES, STEP, TIME, WHEEL, ZERO, sideOf } from './public/rules.js';

const random = seed => () => { seed = seed + 0x6d2b79f5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
const len = s => [...String(s ?? '')].length;
// В теме от четырёх вопросов. Ответа может не быть только у задания, а у задания всегда написано, сколько на него секунд. Все картинки и видео на месте, лишних нет
const pics = new Set(fs.readdirSync(new URL('./public/pics/', import.meta.url))), shown = new Set();
for (const w of WAVES) { assert(w.length >= 8); for (const [name, ...all] of w) { const time = typeof all[0] === 'number' ? all.shift() : 0; assert(!time || time >= 25 && time <= 60, name); assert(len(name) <= 22, name); assert(all.length >= 4 && all.length <= 10, name); for (const [q, a, ...files] of all) { assert(q && typeof a === 'string', name); assert(a || time, `ни ответа, ни времени: ${q}`); assert(len(q) <= 170, q); assert(len(a) <= 70, a); assert(files.length <= 2, q); for (const f of files) if (f) { const file = f.includes('.') ? f : `${f}.webp`; assert(pics.has(file), `нет картинки ${file}`); shown.add(file); } assert(!files[0]?.includes('.'), 'видео только в ответе'); } } }
assert.deepEqual([...pics].filter(f => !shown.has(f) && !f.startsWith('.')), [], 'лишние картинки'); for (const [name, ...all] of FINAL) for (const [q, a] of all) { assert(q && a, name); assert(len(q) <= 170, q); assert(len(a) <= 60, a); }
const names = [...WAVES.flat(), ...FINAL].map(t => t[0]); assert.equal(new Set(names).size, names.length); assert(!names.includes(LUCK.name)); assert(FINAL.length >= 10);
assert.deepEqual([...WHEEL].sort((a, b) => a - b), WHEEL.map((_, i) => i)); { const all = WHEEL.map((_, i) => sideOf(i)), n = side => all.filter(s => s === side).length; assert.deepEqual([n('black'), n('red'), n('zero')], [7, 7, 1]); assert.equal(ZERO, 14); }

function table(count, seed, storage = new Map(), more = {}) {
  const rnd = random(seed), on = {}, events = [], players = []; let result = null;
  const add = i => { const p = { id: `p${i}`, number: i + 1, name: i ? `Игрок${i}` : 'Константинов', color: '#fff', online: true, draft: null, vibrate() {}, pad(x) { assert(len(x.title) <= 40, x.title); assert(len(x.text) <= 90, x.text); if (x.type === 'page') { assert(x.data.head, 'пустой заголовок'); assert(JSON.stringify(x.data).length < 1500); } for (const b of x.buttons ?? []) assert(len(b.label) <= 12, b.label); this.current = x; } }; players.push(p); return p; };
  for (let i = 0; i < count; i++) add(i);
  const Pult = { players, on: (n, f) => (on[n] ??= []).push(f), storage: { get: (k, d) => storage.has(k) ? structuredClone(storage.get(k)) ?? d : d, set: (k, v) => storage.set(k, structuredClone(v)) }, finish: r => { assert(!result); result = r; } };
  let game, due = null, followed = 0; // due: кому выбирать после этого ответа. Сначала тот, кто ответил верно, потом тот, кто выбирал
  const follow = e => {
    if (e.type !== 'phase' || !game) return; const { S } = game;
    if (due && (e.phase === 'pick' || e.phase === 'intro' && !S.final)) { const want = due.find(id => game.here().some(p => p.id === id)); if (want) { assert.equal(S.turn, want, 'выбирает не тот'); followed++; } }
    due = e.phase === 'reveal' ? [S.winner, S.turn] : null;
    if (e.phase === 'intro' && S.themes.length) { // в каждой волне одна «Лудка»: цены как у соседей, модификаторов под ней нет
      const luck = S.themes.filter(t => t.luck); if (!storage.get('old')) assert.equal(luck.length, 1); for (const t of luck) { assert.equal(t.name, LUCK.name); assert.equal(t.cells.length, Math.max(...S.themes.filter(x => !x.luck).map(x => x.cells.length))); t.cells.forEach((c, i) => { assert.equal(c.price, STEP[S.wave] * (i + 1)); assert.equal(c.mod, null); }); }
    }
  };
  game = play(Pult, { rnd, event: e => { events.push(e); follow(e); }, ...more }); const emit = (n, d) => { for (const f of on[n] ?? []) f(d); };
  return { game, S: game.S, players, emit, events, rnd, storage, add, get result() { return result; }, get followed() { return followed; }, tick: s => { for (let t = 0; t < s && !result; t += .25) game.tick(.25); },
    act: (p, act) => emit('message', { player: p, data: { act, n: game.S.n } }), leave: p => { players.splice(players.indexOf(p), 1); emit('leave', { player: p }); } };
}
function poke(t) { // каждый делает что-то случайное, но возможное на его пульте
  const p = t.players[Math.floor(t.rnd() * t.players.length)], c = p.current, r = t.rnd(); if (!c || c.enabled === false) return; const dir = ['up', 'down', 'left', 'right'][Math.floor(r * 4)];
  if (c.type === 'page') { const all = [...Object.keys(c.data.dirs ?? {}), ...(c.data.tap ? ['tap'] : []), ...(c.data.btns ?? []).map(b => b.act).filter(a => a !== 'wave' || t.rnd() < .05), ...(c.data.open ? Object.keys(c.data.bets) : [])]; if (all.length) t.act(p, all[Math.floor(t.rnd() * all.length)]); return; }
  if (c.type === 'text') return t.emit('answer', { player: p, value: 'Ответ' }); if (c.buttons && t.rnd() < .6) return t.emit('press', { player: p, button: c.buttons[Math.floor(t.rnd() * c.buttons.length)].id });
  if (c.type === 'touch') { if (t.rnd() < .5) t.emit('tap', { player: p }); else t.emit('swipe', { player: p, dir }); }
}

const aside = S => S.themes.sort((a, b) => !!a.luck - !!b.luck); // «Лудку» последней строкой, чтобы рамка стояла на обычных вопросах

/* ---------- точные случаи ---------- */
{
  const t = table(4, 1), [h, a, b, c] = t.players; t.emit('press', { player: h, button: 'host' }); assert.equal(t.S.host, h.id); t.act(h, 'tap'); t.act(h, 'tap'); assert.equal(t.S.phase, 'pick'); assert.equal(t.S.themes.length, 8); aside(t.S); assert(t.S.themes.every(x => x.cells.length >= 4 && x.cells.length <= 7));
  for (const th of t.S.themes) for (const x of th.cells) x.mod = null; t.S.turn = a.id; t.S.at = [0, 2]; t.emit('tap', { player: b }); assert.equal(t.S.phase, 'pick', 'чужой ход'); t.emit('tap', { player: a }); assert.equal(t.S.phase, 'buzz');
  t.emit('press', { player: b, button: 'buzz' }); t.emit('press', { player: c, button: 'buzz' }); assert.equal(t.S.answerer, b.id, 'первый нажал');
  t.act(h, 'left'); assert.equal(t.game.score(b.id), -300); assert.equal(t.S.phase, 'buzz'); t.emit('press', { player: b, button: 'buzz' }); assert.equal(t.S.phase, 'buzz', 'второй попытки нет');
  t.act(h, 'undo'); assert.equal(t.game.score(b.id), 0); assert.equal(t.S.phase, 'answer'); t.act(h, 'left'); t.emit('press', { player: c, button: 'buzz' }); t.act(h, 'right'); assert.equal(t.game.score(c.id), 300); assert.equal(t.S.phase, 'reveal'); t.act(h, 'tap'); assert.equal(t.S.turn, c.id, 'выбирает тот, кто ответил верно');
  t.act(h, 'edit'); t.act(h, 'up'); t.act(h, 'sign'); assert.equal(t.game.score(a.id), -100); const left = t.S.left; t.tick(5); assert.equal(t.S.left, left, 'правка держит время'); t.act(h, 'tap'); assert(!t.S.edit);
  const open = (mod, scores) => { t.game.here().forEach((p, i) => t.S.scores.set(p.id, scores[i])); t.S.turn = a.id; if (t.S.phase !== 'pick') throw new Error(t.S.phase); const cell = t.S.themes[t.S.at[0]].cells[t.S.at[1]]; cell.mod = mod; t.emit('tap', { player: a }); assert.equal(t.S.phase, 'mod'); t.act(h, 'tap'); return cell; }, sums = () => [a, b, c].map(p => t.game.score(p.id)), skip = () => { while (t.S.phase !== 'pick') { if (t.S.phase === 'buzz') t.act(h, 'up'); else if (t.S.phase === 'answer') t.act(h, 'left'); else t.act(h, 'tap'); } };
  open('flip', [300, 500, 900]); assert.deepEqual(sums(), [-300, 500, 900]); skip();
  open('swap', [300, 500, 900]); t.emit('swipe', { player: a, dir: 'right' }); t.emit('tap', { player: a }); assert.deepEqual(sums(), [900, 500, 300]); skip();
  open('gift', [300, 500, 900]); t.S.aim = 0; t.emit('tap', { player: a }); t.act(h, 'tap'); assert.equal(t.S.phase, 'answer'); assert.equal(t.S.answerer, b.id); skip();
  open('robin', [300, 500, 1000]); assert.deepEqual(sums(), [500, 500, 800]); skip();
  let x = open('thief', [300, 500, 9000]); t.act(h, 'tap'); t.emit('press', { player: a, button: 'buzz' }); t.act(h, 'right'); assert.deepEqual(sums(), [300 + x.price, 500, 9000 - x.price]); skip();
  x = open('safe', [300, 500, 900]); t.act(h, 'tap'); t.emit('press', { player: a, button: 'buzz' }); t.act(h, 'left'); assert.deepEqual(sums(), [300, 500, 900]); skip();
  open('duel', [300, 500, 900]); t.S.aim = 0; t.emit('tap', { player: a }); t.act(h, 'tap'); t.emit('press', { player: c, button: 'buzz' }); assert.equal(t.S.phase, 'buzz'); skip();
  open('flip', [0, 500, 900]); assert.equal(t.S.mod, 'double'); skip();
  // Сохранение: новая партия возвращает баллы по именам
  const before = sums(), again = table(4, 2, t.storage); again.emit('press', { player: again.players[0], button: 'host' }); assert.equal(again.S.lengths[again.S.length].id, 'saved'); again.act(again.players[0], 'tap'); assert.deepEqual(again.players.slice(1).map(p => again.game.score(p.id)), before);
  // Финал
  [a, b, c].forEach((p, i) => t.S.scores.set(p.id, [6000, 17000, -100][i])); for (let i = 0; i < 6; i++) { if (t.S.phase === 'intro') t.act(h, 'tap'); if (t.S.phase === 'pick') { t.act(h, 'wave'); t.act(h, 'wave'); } } assert.equal(t.S.phase, 'strike'); assert.equal(t.S.turn, c.id, 'первым вычёркивает последний');
  for (let i = 0; i < 9; i++) t.emit('tap', { player: t.game.find(t.S.turn) }); assert.equal(t.S.phase, 'last'); t.act(h, 'tap'); assert.equal(t.S.phase, 'bet'); assert.deepEqual(t.S.final.queue, [a.id, b.id], 'без баллов не ставят');
  for (let i = 0; i < 99; i++) t.emit('swipe', { player: b, dir: 'up' }); assert.equal(t.S.final.bets.get(b.id).sum, 17000, 'больше своего не поставить'); t.emit('press', { player: b, button: 'bet' }); t.emit('press', { player: a, button: 'all' }); assert.equal(t.S.phase, 'write');
  t.emit('answer', { player: a, value: 'да' }); t.emit('answer', { player: b, value: 'нет' }); t.act(h, 'right'); assert.equal(t.game.score(a.id), 12000); t.act(h, 'undo'); assert.equal(t.game.score(a.id), 6000); t.act(h, 'right'); t.act(h, 'tap'); t.act(h, 'left'); assert.equal(t.game.score(b.id), 0); t.act(h, 'tap'); t.act(h, 'tap'); assert.equal(t.S.phase, 'win'); assert.equal(t.S.champion, a.id); t.tick(10); assert(t.result); assert(!t.storage.get('save'));
}
{ const t = table(3, 5); t.tick(900); assert.equal(t.result.title, 'Партия сохранена'); assert.equal(t.storage.get('save').turn, t.game.find(t.S.turn).name, 'после «Продолжить» выбирает он же'); }

/* ---------- кто выбирает следующий вопрос ---------- */
{
  const t = table(6, 3), [h, a, b, c, d, e] = t.players, { S, game } = t, press = (p, button = 'buzz') => t.emit('press', { player: p, button }), judge = act => t.act(game.hosts(), act);
  press(h, 'host'); S.length = 1; judge('tap'); aside(S); judge('tap'); S.turn = a.id; const calm = () => { aside(S); for (const th of S.themes) for (const x of th.cells) x.mod = null; }; calm();
  const open = () => { assert.equal(S.phase, 'pick'); t.emit('tap', { player: game.find(S.turn) }); }, next = (who, why) => { assert.equal(S.phase, 'reveal', why); assert.equal(game.nextUp()?.id, who.id, why); t.tick(.25); for (const p of game.here()) assert.equal(p.current.title, p === who ? 'Дальше выбираешь ты' : 'Смотри на экран', why); judge('tap'); assert.equal(S.phase, 'pick', why); assert.equal(S.turn, who.id, why); };
  open(); press(c); judge('right'); next(c, 'ответил верно');
  open(); judge('up'); next(c, 'никто не нажал');
  open(); press(b); judge('left'); judge('up'); next(c, 'ответили неверно');
  open(); press(b); judge('left'); press(d); judge('right'); next(d, 'верно со второй попытки');
  open(); press(d); judge('right'); next(d, 'сам выбрал, сам ответил');
  open(); press(a); judge('right'); judge('undo'); judge('left'); judge('up'); next(d, 'ведущий передумал');
  const gift = () => { S.themes[S.at[0]].cells[S.at[1]].mod = 'gift'; S.aim = 0; open(); judge('tap'); assert.equal(S.phase, 'target'); t.emit('tap', { player: game.find(S.turn) }); judge('tap'); assert.equal(S.phase, 'answer'); return game.find(S.answerer); };
  gift(); judge('left'); next(d, 'подарок не угадали'); const lucky = gift(); judge('right'); next(lucky, 'подарок угадали'); S.turn = d.id;
  open(); press(a); judge('right'); t.leave(a); next(d, 'ответивший ушёл');
  open(); press(b); judge('right'); t.leave(h); press(b, 'host'); next(d, 'ответивший стал ведущим');
  open(); t.leave(d); judge('up'); assert.equal(game.nextUp(), undefined, 'выбиравший ушёл, верного ответа нет'); judge('tap'); assert([c.id, e.id].includes(S.turn), 'тогда выбирает случай');
  // Новую волну начинает тот, кто верно ответил последним, а финал по-прежнему тот, у кого меньше баллов
  const last = () => { calm(); S.themes.flatMap(x => x.cells).slice(1).forEach(x => { x.done = true; }); S.at = [0, 0]; };
  for (const wave of [1, 2]) { last(); S.turn = c.id; open(); press(e); judge('right'); assert.equal(game.nextUp().id, e.id); judge('tap'); assert.equal(S.phase, 'intro'); assert.equal(S.wave, wave); judge('tap'); assert.equal(S.turn, e.id, 'новая волна'); }
  last(); open(); press(e); judge('right'); assert.equal(game.nextUp(), undefined, 'дальше финал'); S.scores.set(c.id, 100); S.scores.set(e.id, 900); judge('tap'); judge('tap'); assert.equal(S.phase, 'strike'); assert.equal(S.turn, c.id);
}

/* ---------- «Лудка» ---------- */
{
  const t = table(6, 7), [h, a, b, c, d, e] = t.players, { S, game } = t, press = (p, button) => button === 'host' ? t.emit('press', { player: p, button }) : t.act(p, button), act = x => t.act(game.hosts(), x), sums = () => [a, b, c, d, e].map(p => game.score(p.id)), at = side => WHEEL.findIndex((_, i) => sideOf(i) === side);
  press(h, 'host'); act('tap'); act('tap'); S.turn = a.id; let cell = 0; const row = () => S.themes.findIndex(x => x.luck), zero = () => [a, b, c, d, e].forEach(p => S.scores.set(p.id, 0));
  const open = () => { zero(); assert.equal(S.phase, 'pick'); S.at = [row(), cell++]; t.emit('tap', { player: game.find(S.turn) }); assert.equal(S.phase, 'wheel'); assert.equal(S.mod, null); }, fall = side => { if (S.phase === 'wheel') { assert(S.q.full, 'поставили не все'); t.tick(2); } assert.equal(S.phase, 'spin'); S.q.pocket = at(side); t.tick(TIME.spin + .25); assert.equal(S.phase, 'reveal'); }, next = (who, why) => { assert.equal(game.nextUp()?.id, who.id, why); act('tap'); assert.equal(S.phase, 'pick'); assert.equal(S.turn, who.id, why); };
  open(); t.tick(.25); assert.equal(a.current.data.head, 'Ставка: 100'); assert.deepEqual(a.current.data.bets, { black: ['Чёрное', '+100'], red: ['Красное', '+100'], zero: ['Зеро', '+1\u00a0400'] }); assert.equal(a.current.data.open, true); t.emit('message', { player: a, data: { act: 'red', n: S.n - 1 } }); t.emit('message', { player: a, data: { act: 'tap', n: S.n } }); t.emit('message', { player: a, data: { act: 'toString', n: S.n } }); t.emit('message', { player: a, data: null }); assert.equal(S.phase, 'wheel'); assert.equal(S.q.bets.size, 0, 'лишнего с телефона не слушаем');
  press(h, 'red'); assert.equal(S.q.bets.size, 0, 'ведущий не ставит'); press(b, 'red'); press(b, 'zero'); assert.equal(S.q.bets.get(b.id), 'red', 'ставку не меняют'); press(c, 'black'); press(a, 'red'); press(d, 'zero'); t.tick(.25); assert.equal(b.current.data.head, 'Ты на красном'); assert.equal(b.current.data.open, false); assert.equal(S.phase, 'wheel'); press(e, 'black');
  fall('red'); assert.deepEqual(sums(), [100, 100, -100, -100, -100]); t.tick(.25); assert.equal(b.current.data.head, 'Есть! +100'); assert.equal(b.current.data.note, 'Дальше выбираешь ты'); assert.equal(a.current.data.note, 'Смотри на экран'); assert.equal(c.current.data.head, 'Мимо: −100'); next(b, 'из угадавших выбирает тот, кто нажал раньше');
  open(); for (const [p, x] of [[a, 'red'], [b, 'black'], [c, 'zero'], [d, 'black'], [e, 'black']]) press(p, x); fall('zero'); assert.deepEqual(sums(), [-200, -200, 200 * ZERO, -200, -200], 'зеро платит в 14 раз больше'); next(c, 'угадал зеро');
  open(); press(a, 'black'); act('tap'); fall('black'); assert.deepEqual(sums(), [300, 0, 0, 0, 0], 'кто не ставил, при своём'); next(a, 'колесо крутит ведущий, не дожидаясь остальных');
  open(); press(b, 'red'); t.tick(TIME.wheel + .25); fall('black'); assert.deepEqual(sums(), [0, -400, 0, 0, 0]); next(a, 'никто не угадал: выбирает тот же');
  open(); act('tap'); assert.equal(S.phase, 'reveal', 'без ставок колесо не крутим'); assert.equal(S.q.side, null); assert.deepEqual(sums(), [0, 0, 0, 0, 0]); next(a, 'никто не поставил');
  // Люди уходят, а ведущий меняется
  open(); for (const p of [a, b, c, d]) press(p, 'red'); t.leave(e); assert(S.q.full, 'ждать больше некого'); t.tick(2.25); assert.equal(S.phase, 'spin'); t.leave(a); fall('red'); assert.equal(S.winner, b.id, 'ушедший не выбирает'); next(b, 'первый из оставшихся');
  open(); press(b, 'black'); press(c, 'red'); t.leave(h); assert.equal(S.phase, 'host'); press(b, 'host'); assert.equal(S.phase, 'wheel'); assert.equal(S.q.bets.get(c.id), 'red', 'ставки остались'); press(d, 'black'); fall('black'); assert.equal(game.score(d.id), 700); assert.equal(game.score(c.id), -700); assert.equal(S.winner, d.id, 'новый ведущий уже не играет');
}
{ // ведущий ушёл сразу после последней ставки, а за стол сел новый человек: его ставку тоже ждём
  const t = table(4, 17), { S } = t, [h, a, b, c] = t.players; t.emit('press', { player: h, button: 'host' }); t.act(h, 'tap'); t.act(h, 'tap'); S.turn = a.id; S.at = [S.themes.findIndex(x => x.luck), 0]; t.emit('tap', { player: a }); for (const p of [a, b, c]) t.act(p, 'red'); assert(S.q.full);
  t.leave(h); const d = t.add(30); t.emit('join', { player: d }); t.emit('press', { player: a, button: 'host' }); assert.equal(S.phase, 'wheel'); assert.equal(S.q.full, false); t.tick(3); assert.equal(S.phase, 'wheel'); t.act(d, 'zero'); assert(S.q.full); t.tick(1.25); assert.equal(S.phase, 'spin');
}
{ // колесо честное: сектора выпадают поровну
  const t = table(3, 11), { S, game } = t, [h, a] = t.players, hits = WHEEL.map(() => 0); t.emit('press', { player: h, button: 'host' }); t.act(h, 'tap'); t.act(h, 'tap'); const n = 6000;
  for (let i = 0; i < n; i++) { S.turn = a.id; const r = S.themes.findIndex(x => x.luck); S.at = [r, 0]; S.themes[r].cells[0].done = false; t.emit('tap', { player: a }); t.act(a, 'red'); t.act(h, 'tap'); hits[S.q.pocket]++; t.tick(TIME.spin + .25); t.act(h, 'tap'); assert.equal(S.phase, 'pick'); }
  for (const x of hits) assert(Math.abs(x - n / 15) < 90, `сектора: ${hits}`);
}
{ // партия, сохранённая до «Лудки», продолжается, а со следующей волны тема появляется
  const old = new Map(), t = table(4, 12, old); t.emit('press', { player: t.players[0], button: 'host' }); t.act(t.players[0], 'tap'); t.act(t.players[0], 'tap'); const save = old.get('save'); save.themes = save.themes.filter(x => !x.luck); for (const x of save.themes) for (const c of x.cells) for (const k of ['pic', 'shot', 'time']) delete c[k]; // картинок тогда тоже не было
  old.set('old', true);
  const u = table(4, 13, old), [h] = u.players; u.emit('press', { player: h, button: 'host' }); u.act(h, 'tap'); u.act(h, 'tap'); assert.equal(u.S.phase, 'pick'); assert.equal(u.S.themes.length, 7); u.act(h, 'wave'); u.act(h, 'wave'); assert.equal(u.S.wave, 1); assert.equal(u.S.themes.filter(x => x.luck).length, 1);
}

/* ---------- картинки, видео, задания и короткие темы ---------- */
{
  const one = (n, more = []) => Array.from({ length: n }, (_, i) => [`Вопрос ${i}`, `Ответ ${i}`, ...more]), waves = [0, 1, 2].map(w => [[`Короткая ${w}`, ...one(4)], [`Снимки ${w}`, ...one(5, ['mine1', 'four1a'])], [`Кино ${w}`, ...one(5, ['boom1', 'glass.mp4'])], [`Задания ${w}`, 40, ...one(9).map(([q]) => [q, ''])], [`Ответ снимком ${w}`, ...one(5, ['', 'tandem'])], [`Подсказка ${w}`, 30, ...one(6)], [`Обычная ${w}`, ...one(7)]]);
  const t = table(4, 21, new Map(), { waves }), { S, game } = t, [h, a, b] = t.players, press = (p, button = 'buzz') => t.emit('press', { player: p, button }), act = x => t.act(h, x);
  press(h, 'host'); act('tap'); act('tap'); assert.equal(S.phase, 'pick'); const row = name => S.themes.findIndex(x => x.name === `${name} 0`), size = name => S.themes[row(name)].cells.length;
  assert.deepEqual(['Короткая', 'Снимки', 'Задания', 'Подсказка', 'Обычная'].map(size), [4, 5, 7, 6, 7]); assert.equal(S.themes.find(x => x.luck).cells.length, 7); assert.deepEqual(S.themes[row('Короткая')].cells.map(c => c.price), [100, 200, 300, 400]);
  for (const x of S.themes) for (const c of x.cells) c.mod = null; const open = (name, i = 0) => { S.turn = a.id; S.at = [row(name), i]; t.emit('tap', { player: a }); assert.equal(S.phase, 'buzz', name); t.tick(.25); }, on = p => p.current.type === 'page' ? p.current.data : p.current;
  open('Снимки'); assert.deepEqual([S.q.pic, S.q.shot, S.q.task], ['mine1', 'four1a', false]); assert.equal(on(h).answer, 'Ответ 0'); assert.equal(on(h).note, undefined); press(a); assert.equal(S.left, TIME.answer + TIME.judge); act('right'); assert.equal(S.phase, 'reveal'); assert.equal(S.total, TIME.show); act('undo'); assert.equal(S.phase, 'answer'); act('left'); act('up'); assert.equal(S.total, TIME.show, 'снимок показываем, даже если никто не знал'); act('tap');
  open('Кино'); press(b); act('right'); assert.equal(S.total, TIME.film); t.tick(TIME.film + .5); assert.equal(S.phase, 'pick'); open('Ответ снимком'); act('up'); assert.equal(S.total, TIME.show); act('tap'); open('Обычная'); act('up'); assert.equal(S.total, TIME.reveal); act('tap');
  open('Задания'); assert.equal(S.q.task, true); assert.equal(on(h).note, 'Засчитать или нет, решаешь ты'); assert.equal(on(h).answer, ''); assert.equal(on(h).dirs.up, 'Никто не хочет'); assert.equal(on(a).title, 'Сможешь? Жми!'); press(a); assert.equal(S.left, 40 + TIME.judge); t.tick(.25); assert.equal(on(h).note, 'Засчитать или нет, решаешь ты'); act('right'); t.tick(.25); assert.equal(on(h).head, 'Засчитано!'); assert.equal(on(h).note, undefined); act('tap'); open('Задания', 1); act('up'); t.tick(.25); assert.equal(on(h).head, 'Никто не взялся'); act('tap');
  open('Подсказка'); assert.equal(S.q.task, false); assert.equal(on(a).title, 'Знаешь? Жми!'); press(a); assert.equal(S.left, 30 + TIME.judge); act('right'); act('tap');
  // Рамка ходит по рваному краю: справа у коротких тем клеток нет
  const seen = new Set(); S.turn = a.id; for (let i = 0; i < 4000; i++) { t.emit('swipe', { player: a, dir: ['up', 'down', 'left', 'right'][Math.floor(t.rnd() * 4)] }); const [r, c] = S.at, cell = S.themes[r].cells[c]; assert(cell && !cell.done, 'рамка на пустом месте'); seen.add(`${r}-${c}`); } assert.equal(seen.size, S.themes.flatMap(x => x.cells).filter(c => !c.done).length, 'до какой-то клетки не дойти');
  // Подарок с заданием: отвечает один, а судит всё равно ведущий
  S.themes[row('Задания')].cells[2].mod = 'gift'; S.at = [row('Задания'), 2]; S.aim = 0; t.emit('tap', { player: a }); act('tap'); t.emit('tap', { player: a }); act('tap'); assert.equal(S.phase, 'answer'); assert.equal(S.left, 40 + TIME.judge); act('right'); assert.equal(S.phase, 'reveal');
}

/* ---------- случайные партии ---------- */
const games = Number(process.argv[2] ?? 150), seen = new Set(), ends = { вся: 0, рано: 0 }, spins = { black: 0, red: 0, zero: 0 }; let followed = 0;
const start = Number(process.argv[3] ?? 0);
for (let g = start; g < start + games; g++) {
  const n = 3 + g % 6, t = table(n, 100 + g); let ticks = 0;
  while (!t.result) {
    poke(t); t.tick(.25); if (++ticks > 250000) throw new Error(`партия ${g} не кончается: ${t.S.phase}`);
    if (g % 3 === 0 && t.rnd() < .0006 && t.players.length) t.leave(t.players[Math.floor(t.rnd() * t.players.length)]); if (!t.result && g % 3 === 0 && t.rnd() < .0006 && t.players.length < 8) t.emit('join', { player: t.add(20 + ticks) });
    for (const p of t.game.here()) assert(Number.isInteger(t.game.score(p.id)), 'дробные баллы'); assert(t.S.seats.length <= 7);
  }
  for (const e of t.events) if (e.type === 'effect') seen.add(e.mod); else if (e.type === 'luck') spins[e.side]++; ends[t.result.title ? 'рано' : 'вся']++; followed += t.followed;
}
if (games >= 30) assert.equal(seen.size, Object.keys(MODS).length); console.log(`Всё сходится: ${games} случайных партий, ${followed} раз выбирал тот, кому положено`, ends, 'рулетка:', spins);
