// Партии без браузера: настоящая game.js, подставной Pult и люди, которые жмут наугад. node Games/vabank/match.mjs [партий] [с какой]. Долго? Запустите несколько частей сразу: 50 0, 50 50, 50 100
import assert from 'node:assert/strict';
import { play } from './public/game.js';
import { FINAL, WAVES } from './public/questions.js';
import { MODS } from './public/rules.js';

const random = seed => () => { seed = seed + 0x6d2b79f5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
const len = s => [...String(s ?? '')].length;
for (const w of WAVES) { assert(w.length >= 8); for (const [name, ...asks] of w) { assert(len(name) <= 22, name); assert.equal(asks.length, 7, name); for (const [q, a] of asks) { assert(q && a); assert(len(q) <= 110, q); assert(len(a) <= 60, a); } } }
const names = [...WAVES.flat(), ...FINAL].map(t => t[0]); assert.equal(new Set(names).size, names.length); assert(FINAL.length >= 10);

function table(count, seed, storage = new Map()) {
  const rnd = random(seed), on = {}, events = [], players = []; let result = null;
  const add = i => { const p = { id: `p${i}`, number: i + 1, name: i ? `Игрок${i}` : 'Константинов', color: '#fff', online: true, draft: null, vibrate() {}, pad(x) { assert(len(x.title) <= 40, x.title); assert(len(x.text) <= 90, x.text); for (const b of x.buttons ?? []) assert(len(b.label) <= 12, b.label); this.current = x; } }; players.push(p); return p; };
  for (let i = 0; i < count; i++) add(i);
  const Pult = { players, on: (n, f) => (on[n] ??= []).push(f), storage: { get: (k, d) => storage.has(k) ? structuredClone(storage.get(k)) ?? d : d, set: (k, v) => storage.set(k, structuredClone(v)) }, finish: r => { assert(!result); result = r; } };
  const game = play(Pult, { rnd, event: e => events.push(e) }), emit = (n, d) => { for (const f of on[n] ?? []) f(d); };
  return { game, S: game.S, players, emit, events, rnd, storage, add, get result() { return result; }, tick: s => { for (let t = 0; t < s && !result; t += .25) game.tick(.25); },
    act: (p, act) => emit('message', { player: p, data: { act, n: game.S.n } }), leave: p => { players.splice(players.indexOf(p), 1); emit('leave', { player: p }); } };
}
function poke(t) { // каждый делает что-то случайное, но возможное на его пульте
  const p = t.players[Math.floor(t.rnd() * t.players.length)], c = p.current, r = t.rnd(); if (!c || c.enabled === false) return; const dir = ['up', 'down', 'left', 'right'][Math.floor(r * 4)];
  if (c.type === 'page') { const all = [...Object.keys(c.data.dirs ?? {}), ...(c.data.tap ? ['tap'] : []), ...(c.data.btns ?? []).map(b => b.act).filter(a => a !== 'wave' || t.rnd() < .05)]; if (all.length) t.act(p, all[Math.floor(t.rnd() * all.length)]); return; }
  if (c.type === 'text') return t.emit('answer', { player: p, value: 'Ответ' }); if (c.buttons && t.rnd() < .6) return t.emit('press', { player: p, button: c.buttons[Math.floor(t.rnd() * c.buttons.length)].id });
  if (c.type === 'touch') { if (t.rnd() < .5) t.emit('tap', { player: p }); else t.emit('swipe', { player: p, dir }); }
}

/* ---------- точные случаи ---------- */
{
  const t = table(4, 1), [h, a, b, c] = t.players; t.emit('press', { player: h, button: 'host' }); assert.equal(t.S.host, h.id); t.act(h, 'tap'); t.act(h, 'tap'); assert.equal(t.S.phase, 'pick'); assert.equal(t.S.themes.length, 8); assert.equal(t.S.themes[0].cells.length, 7);
  for (const th of t.S.themes) for (const x of th.cells) x.mod = null; t.S.turn = a.id; t.S.at = [0, 2]; t.emit('tap', { player: b }); assert.equal(t.S.phase, 'pick', 'чужой ход'); t.emit('tap', { player: a }); assert.equal(t.S.phase, 'buzz');
  t.emit('press', { player: b, button: 'buzz' }); t.emit('press', { player: c, button: 'buzz' }); assert.equal(t.S.answerer, b.id, 'первый нажал');
  t.act(h, 'left'); assert.equal(t.game.score(b.id), -300); assert.equal(t.S.phase, 'buzz'); t.emit('press', { player: b, button: 'buzz' }); assert.equal(t.S.phase, 'buzz', 'второй попытки нет');
  t.act(h, 'undo'); assert.equal(t.game.score(b.id), 0); assert.equal(t.S.phase, 'answer'); t.act(h, 'left'); t.emit('press', { player: c, button: 'buzz' }); t.act(h, 'right'); assert.equal(t.game.score(c.id), 300); assert.equal(t.S.phase, 'reveal'); t.act(h, 'tap'); assert.equal(t.S.turn, b.id, 'ход по кругу');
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
{ const t = table(3, 5); t.tick(900); assert.equal(t.result.title, 'Партия сохранена'); }

/* ---------- случайные партии ---------- */
const games = Number(process.argv[2] ?? 150), seen = new Set(), ends = { вся: 0, рано: 0 };
const start = Number(process.argv[3] ?? 0);
for (let g = start; g < start + games; g++) {
  const n = 3 + g % 6, t = table(n, 100 + g); let ticks = 0;
  while (!t.result) {
    poke(t); t.tick(.25); if (++ticks > 250000) throw new Error(`партия ${g} не кончается: ${t.S.phase}`);
    if (g % 3 === 0 && t.rnd() < .0006 && t.players.length) t.leave(t.players[Math.floor(t.rnd() * t.players.length)]); if (!t.result && g % 3 === 0 && t.rnd() < .0006 && t.players.length < 8) t.emit('join', { player: t.add(20 + ticks) });
    for (const p of t.game.here()) assert(Number.isInteger(t.game.score(p.id)), 'дробные баллы'); assert(t.S.seats.length <= 7);
  }
  for (const e of t.events) if (e.type === 'effect') seen.add(e.mod); ends[t.result.title ? 'рано' : 'вся']++;
}
if (games >= 30) assert.equal(seen.size, Object.keys(MODS).length); console.log(`Всё сходится: ${games} случайных партий`, ends);
