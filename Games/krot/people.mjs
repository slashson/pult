// Модели игроков для проверок: руки (бег и круги пальцем) и голова (за кого голосовать). Играют через те же правила, что и телефоны.
import { NOBODY } from './public/votes.js';
const TURN = Math.PI * 2;

export function random(seed) { // повторяемая случайность: одно зерно, одна партия
  let s = seed >>> 0; return () => { s = s + 0x6d2b79f5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
}
export const normal = rnd => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(TURN * rnd());

/* ---------- руки ---------- */
// wits: 0 растяпа, 1 обычный, 2 внимательный. sly про крота: -1 тихоня, 0 вредит наугад, 1 осторожный, 2 хитрый, у честных null. slow: во сколько раз медленнее обычного. aim: план, на который поглядывает крот
export function hands(id, rnd, wits, sly = null, slow = 1, aim = 0) {
  return { id, rnd, wits, sly, slow, aim, goal: null, think: rnd() * .8, a: rnd() * TURN, speed: (.95 + rnd() * .7) / slow, r: .55 + rnd() * .35, wrong: 0, late: 0, sign: 0, cart: 0, harm: false, flee: 0, out: { x: 0, y: 0, touching: false }, beat: 0, alone: 0 };
}
const others = (w, l, b) => w.miners.filter(m => m.id !== b.id && (m.winch === l.i || m.goal === l.i)).length;
// Крот решает у каждой вагонетки один раз, портить ли её. Осторожный и хитрый поглядывают на план: если он и так срывается, лишний раз не рискуют
const SHARE = [2 / 7, 2 / 7, 3 / 7]; // какая часть кристаллов приходится на смену: в последней половина вагонеток вдвое дороже
function plan(w, l, b) {
  const n = others(w, l, b), { rnd } = b, soot = id => w.miners.find(m => m.id === id)?.soot ?? 0;
  if (b.sly < 0) return false;
  if (b.sly === 0) return rnd() < .3; // как попало
  const pace = SHARE.slice(0, w.round - 1).reduce((a, x) => a + x, 0) + SHARE[w.round - 1] * w.time / (w.time + w.left), need = w.crystals > b.aim * pace - 1.5; // бригада пока успевает
  if (b.sly === 1) return n > 0 && rnd() < (need ? .4 : .08); // хотя бы не в одиночку
  if (w.dark) return n > 0 && rnd() < (need ? .85 : .3);      // хитрый любит темноту и компанию и следит, чтобы не быть грязнее всех
  const top = Math.max(0, ...w.miners.filter(m => m.id !== b.id && !b.clean?.has(m.id)).map(m => m.soot));
  return rnd() < (need ? .6 : .1) && (n > 1 || n > 0 && soot(b.id) <= top);
}
export function drive(w, b, dt) {
  const m = w.miners.find(m => m.id === b.id), { rnd } = b; if (!m) return b.out;
  b.think -= dt; b.flee -= dt; const at = m.winch === null ? null : w.winches[m.winch], carts = w.winches.filter(l => l.cart);
  if (at?.cart && b.goal === null) b.goal = at.i; // уже стоит у вагонетки
  if (b.think <= 0) {
    b.think = (.25 + rnd() * (b.wits > 1 ? .35 : .8)) * b.slow ** 2;
    const n = at?.cart ? others(w, at, b) : 0, crowd = n > 1 && carts.some(l => l !== at && others(w, l, b) === 1); b.alone = at?.cart && !n ? b.alone + 1 : 0;
    if (!at?.cart || b.alone > 5 || crowd && rnd() < .25 || b.flee > 0) { // не дождался напарника или видит, что рядом кому-то нужен второй
      const list = carts.filter(l => !(b.flee > 0 && l === at)).map(l => [l, [1, 1.7, .55, .15, -9][Math.min(4, others(w, l, b))] - Math.abs(l.x - m.x) * .1 + rnd() * .5 - (l === at ? .6 : 0)]).sort((a, b) => b[1] - a[1]);
      if (list[0]) { b.goal = list[0][0].i; b.alone = 0; b.flee = 0; }
    }
  }
  m.goal = b.goal;
  b.beat -= dt; if (b.beat > 0) return b.out; b.beat = dt < 1 / 40 ? 1 / 30 : dt; // телефон шлёт палец раз тридцать в секунду
  const goal = b.goal === null ? null : w.winches[b.goal];
  if (!goal) return b.out = { x: 0, y: 0, touching: false };
  if (at !== goal && (at || Math.abs(goal.x - m.x) > 1.7)) return b.out = { x: Math.sign(goal.x - m.x), y: .1, touching: true };
  if (at !== goal || !goal.cart) return b.out = { x: 0, y: 0, touching: true };
  const { cart } = goal;
  if (b.cart !== cart.n) { // новая вагонетка: смотрит на стрелку, иногда путает
    b.cart = cart.n; b.wrong = rnd() < [.3, .14, .06][b.wits] ? .5 + rnd() * 1.6 : 0; b.harm = b.sly !== null && plan(w, goal, b); b.hold = .4 + rnd() * 2.5; b.done = 0; b.enough = 2.2 + rnd() * .7;
  }
  // Стрелка сменилась на ходу: рука поворачивает не сразу
  if (b.sign !== cart.dir * cart.n) { if (Math.abs(b.sign) === cart.n) b.late = [.9, .55, .35][b.wits] * (.5 + rnd() * 1.6) * b.slow; b.sign = cart.dir * cart.n; }
  let dir = cart.dir; if (b.late > 0) { b.late -= b.beat; dir = -dir; }
  if (b.wrong > 0) { b.wrong -= b.beat; dir = -dir; }
  if (b.harm && (b.hold -= b.beat) < 0) {
    if ((b.done += b.speed * b.beat) < b.enough) dir = -dir; // считает свои обороты сам: лопнет ли цепь и когда, он не знает
    else { b.harm = false; if (rnd() < [.1, .5, others(w, goal, b) > 1 ? .8 : .5][b.sly]) { b.flee = 2; b.think = 0; } } // испортил и убегает к другой лебёдке
  }
  b.a += dir * b.speed * TURN * b.beat;
  const x = -b.r + b.r * Math.cos(b.a), y = b.r * Math.sin(b.a), far = Math.max(1, Math.hypot(x, y)); // палец лёг на край круга, а не в середину
  return b.out = { x: x / far, y: y / far, touching: true };
}

/* ---------- глаза: кто заметил, что от лебёдки отошли прямо перед обрывом ---------- */
// Рассказы копятся в общем списке: { by: кто говорит, id: про кого, cart, round }
export function witness(saw, bots, snap, rnd) {
  const crowd = Math.min(1, 2.5 / (snap.ids.length + snap.gone.length || 1)); // в толпе уследить труднее
  for (const b of bots) for (const id of snap.gone) {
    if (id === b.id || rnd() >= (snap.ids.includes(b.id) ? [.15, .35, .6] : [.02, .06, .15])[b.wits] * crowd) continue;
    const near = [...snap.ids, ...snap.gone].filter(p => p !== b.id), who = rnd() < [.3, .2, .1][b.wits] ? near[Math.floor(rnd() * near.length)] : id; // а иногда путают, кто именно
    saw.push({ by: b.id, id: who, cart: snap.cart, round: snap.round });
  }
  const mole = bots.find(b => b.sly !== null), list = bots.filter(b => b !== mole); // крот тоже рассказывает, но про честных
  if (mole && list.length && rnd() < .3) saw.push({ by: mole.id, id: list[Math.floor(rnd() * list.length)].id, cart: snap.cart, round: snap.round });
}

/* ---------- голова ---------- */
// people: все, clean: кого уже проверили, saw: рассказы. Возвращает id, NOBODY или null (промолчал)
export function vote(b, { people, clean, snaps, saw, last }) {
  const { rnd, id } = b, list = people.filter(p => p !== id && !clean.has(p)); if (!list.length) return null;
  const best = score => list.map(p => [p, score(p)]).sort((a, b) => b[1] - a[1]), count = p => snaps.filter(s => !s.dark && s.ids.includes(p)).length;
  // Чужим рассказам верят наполовину: крот тоже рассказывает. Два очевидца одного обрыва убедительнее одного
  const told = p => { const by = new Map(); for (const t of saw) if (t.id === p && t.by !== p) by.set(t.cart, Math.min(1, (by.get(t.cart) ?? 0) + (t.by === id ? 1 : .5))); return [...by.values()].reduce((sum, x) => sum + x, 0); };
  if (b.sly !== null) return best(p => (b.sly > 0 ? count(p) : 0) + rnd() * .5)[0][0]; // крот поддакивает большинству
  if (b.wits === 0) return !last && rnd() < .35 ? NOBODY : best(() => rnd())[0][0];
  if (b.wits === 1) { const top = best(p => count(p) + told(p) * .7 + normal(rnd) * .8); return !last && top[0][1] < 1.3 ? NOBODY : top[0][0]; }
  // Внимательный прикидывает, насколько каждая улика вероятнее, если крот этот человек: веса сняты со сыгранных партий
  const top = best(p => count(p) * CLUE.soot + told(p) * CLUE.told + normal(rnd) * .3), sum = top.reduce((s, [, v]) => s + Math.exp(v), 0);
  return !last && Math.exp(top[0][1]) / sum < 1.6 / list.length ? NOBODY : top[0][0];
}
const CLUE = { soot: .4, told: 1.1 };
