// Правила партии: чей кубик, когда падают ворота, кто на каком месте и когда конец.
// Ни экрана, ни телефона, ни физики здесь нет, поэтому всё проверяет tools/match.test.mjs.
import { BOTS } from './words.js';

export const RULES = {
  seats: 8,                       // кубиков всегда восемь: столько строк помещается в итогах лаунчера
  warm: 6, warmMax: 20, ready: 3, // разминка: не меньше, не больше и сколько ещё после того, как готовы все
  ran: 4, jumped: 2,              // готов тот, кто пробежал столько метров и столько раз прыгнул
  sleep: 5, gone: 15,             // столько секунд на стекле нет пальцев: не ждут камера и стаканчик; не ждёт и забег
  tail: 15, limit: 150, show: 3.5,// после первого человека остальным; весь забег; развязка перед итогами
  pass: .5, again: 1.5,           // обогнал, когда впереди на столько метров: иначе места мигают; об обгоне говорим не чаще, секунд
};

export function makeMatch(ids) {
  const seats = Array.from({ length: RULES.seats }, (_, i) => ({ i, id: ids[i] ?? null, was: null, ran: 0, jumps: 0, touched: -Infinity, online: true, time: null, by: null, best: 9, passed: 0 }));
  return { phase: 'warm', now: 0, gate: null, left: 0, tail: null, ends: null, over: false, seats, order: seats.map(s => s.i), done: [] };
}
export const clock = m => m.phase === 'warm' ? 0 : m.now - m.gate;
export const ready = s => s.ran >= RULES.ran && s.jumps >= RULES.jumped;
export const awake = (m, s, wait = RULES.sleep) => s.online && m.now - s.touched < wait; // палец, который просто лежит на стекле, тоже касание
export const place = (m, s) => m.order.indexOf(s.i) + 1;
export const people = m => m.seats.filter(s => s.id !== null);
// На кого смотрит камера: первый из людей, кто ещё бежит и не спит. Все спят или дошли: null, камера стоит, где стояла
export const leader = (m, runs) => people(m).filter(s => s.time === null && awake(m, s)).sort((a, b) => runs[b.i].s - runs[a.i].s)[0] ?? null;

// runs[i]: { s: сколько метров пройдено по трассе, v: скорость вдоль неё }. Возвращает, что случилось: [имя, данные]
export function stepMatch(m, dt, runs, finish) {
  const out = []; if (m.over) return out;
  m.now += dt; const men = people(m);
  if (m.phase === 'warm') {
    if (m.gate === null) { const here = men.filter(s => s.online); if (here.length && here.every(ready)) m.gate = Math.max(RULES.warm, m.now + RULES.ready); else if (m.now > RULES.warmMax - RULES.ready) m.gate = RULES.warmMax; }
    if (m.gate === null) return out;
    const left = Math.ceil(m.gate - m.now); if (left > 0 && left <= 3 && left !== m.left) { m.left = left; out.push(['tick', left]); }
    if (m.now < m.gate) return out;
    m.phase = 'race'; out.push(['gate']);
  }
  const t = clock(m), fresh = [];
  for (const s of m.seats) if (s.time === null && runs[s.i].s >= finish) { s.time = Math.max(t - dt, t - (runs[s.i].s - finish) / Math.max(1, runs[s.i].v)); s.by = s.id; fresh.push(s); } // точнее кадра: на финише решают сотые
  fresh.sort((a, b) => a.time - b.time); m.done.push(...fresh.map(s => s.i));
  const far = i => runs[i].s, rest = m.order.filter(i => !m.done.includes(i));
  for (let k = 1; k < rest.length; k++) for (let j = k; j > 0 && far(rest[j]) > far(rest[j - 1]) + RULES.pass; j--) [rest[j], rest[j - 1]] = [rest[j - 1], rest[j]];
  m.order = [...m.done, ...rest];
  for (const s of fresh) out.push(['finish', { seat: s.i, place: place(m, s) }]);
  if (m.phase === 'race') for (const s of men) { const p = place(m, s); if (p < s.best && s.time === null && t - s.passed > RULES.again && t > RULES.again) { s.passed = t; out.push(['pass', { seat: s.i, place: p }]); } s.best = p; } // человек кого-то обогнал
  if (m.phase === 'race') {
    const wait = men.filter(s => s.time === null && awake(m, s, RULES.gone));
    if (m.tail === null && (t >= RULES.limit - RULES.tail || wait.length && men.some(s => s.time !== null))) { m.tail = Math.min(RULES.limit, t + RULES.tail); out.push(['tail', RULES.tail]); }
    if (t >= RULES.limit || m.tail !== null && t >= m.tail || m.done.length && !wait.length) { m.phase = 'show'; m.ends = m.now + RULES.show; out.push(['show', m.order[0]]); }
  } else if (m.now >= m.ends) { m.over = true; out.push(['end']); }
  return out;
}

// Человек вошёл посреди партии: берёт свой прежний кубик, а если его нет, то бота, который ближе всех к первому из людей. null: мест нет, смотрит
export function join(m, id, runs) {
  if (m.phase === 'show') return null;
  const free = m.seats.filter(s => s.id === null && s.time === null), at = Math.max(0, ...people(m).filter(s => s.time === null).map(s => runs[s.i].s)), near = s => Math.abs(runs[s.i].s - at);
  const s = free.find(s => s.was === id) ?? free.sort((a, b) => near(a) - near(b))[0]; if (!s) return null;
  Object.assign(s, { id, was: null, online: true, touched: m.now, ran: 0, jumps: 0 }); return s;
}
// Ушёл насовсем: дальше кубик ведёт бот с того же места, хоть посреди прыжка. Кто уже дошёл, остаётся в итогах
export function leave(m, id) { const s = m.seats.find(s => s.id === id); if (s) Object.assign(s, { id: null, was: id }); return s ?? null; }
// Строки для results: по местам. name(id): имя человека. Дошёл и вышел: его имя всё равно в итогах
export function table(m, runs, finish, name) {
  return m.order.map(i => { const s = m.seats[i], id = s.id ?? (s.time !== null ? s.by : null), who = id !== null ? name(id) : null; return { name: who ?? BOTS[i], man: who !== null && who !== undefined, time: s.time, left: Math.max(0, finish - runs[i].s), sleep: s.id !== null && s.time === null && !awake(m, s) }; });
}
