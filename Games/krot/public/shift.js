// Смена: бег по мосту, лебёдки, вагонетки, обрывы. Только правила: ни экрана, ни телефонов, ни своих часов.
// Кто крот, здесь не знает никто. Кто порвал цепь, лежит отдельно, в world.broken: экран и звук туда не смотрят до самой развязки.
import { WORK, RUN, BRIDGE, WINCHES, CARTS } from './numbers.js';
import { finger, follow } from './spin.js';

export const SLOTS = [-1, 1, -1.86, 1.86]; // места у лебёдки, метры от её середины: сначала ближние
const STEP = 5.5; // метров между лебёдками
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (dt, time) => 1 - Math.exp(-dt / time);

export function bridge(ids) {
  return {
    round: 0, time: 0, left: 0, on: false, dark: false, crystals: 0, loads: 0, count: 0, gold: 0, due: 0, // due: через сколько можно цеплять следующую вагонетку
    hands: WORK.hands, gear: 1, // hands: какую долю времени люди правда крутят, gear: передача лебёдок под эту бригаду
    miners: ids.map((id, i) => ({
      id, x: (i - (ids.length - 1) / 2) * Math.min(2, 14 / ids.length), v: 0, face: i % 2 ? -1 : 1,
      winch: null, slot: null, shy: null, // у какой лебёдки держит рукоять, на каком месте; от какой только что отошёл сам
      finger: finger(), work: 0, turned: 0, push: 0, soot: 0, loads: 0,
    })),
    winches: Array.from({ length: WINCHES }, (_, i) => ({ i, x: (i - (WINCHES - 1) / 2) * STEP, cart: null, slots: [null, null, null, null], wait: 0, last: false })),
    snaps: [],  // обрывы: их видят все
    broken: [], // цепи, которые порвали люди, и кто это был: только для развязки
    rot: [], darks: [], events: [],
  };
}
const tell = (w, type, data) => { w.events.push({ type, ...data }); if (w.events.length > 200) w.events.shift(); };
export const crew = (w, l) => l.slots.map(id => w.miners.find(m => m.id === id)).filter(Boolean); // кто сейчас держит рукояти

/* ---------- смена началась и кончилась ---------- */
export function open(w, { time, dark, darkness = 0, gold }, rot, rnd) {
  const own = w.broken.filter(b => b.round === w.round).length; // столько цепей люди порвали сами за прошлую смену
  Object.assign(w, { round: w.round + 1, time: 0, left: time, on: true, dark: false, due: 0, gold, darkness, darks: dark.map(part => part * time) });
  // Старые цепи рвутся сами, по одной на каждый кусок смены, поэтому обрыв ещё ничего не доказывает
  // Неловкая бригада много рвёт сама, поэтому старых цепей ей достаётся меньше: иначе она утонула бы в обрывах
  if (rot) rot = Math.max(1, rot - Math.max(0, Math.round((own - WORK.own) / 1.5)));
  w.rot = Array.from({ length: rot }, (_, i) => time * (.1 + .74 * (i + .15 + .7 * rnd()) / rot));
  for (const l of w.winches) Object.assign(l, { cart: null, wait: 0, last: false });
  const first = [...w.winches]; while (first.length > CARTS) first.splice(Math.floor(rnd() * first.length), 1);
  for (const l of first) hook(w, l, rnd);
}
export function close(w) {
  if (w.dark) tell(w, 'light');
  Object.assign(w, { on: false, dark: false, rot: [], darks: [], left: 0 });
  for (const l of w.winches) Object.assign(l, { cart: null, wait: 0, last: false });
}

// Разминка не считается: всё, что в ней подняли, забываем
export function forget(w) { Object.assign(w, { round: 0, crystals: 0, loads: 0, count: 0, snaps: [], broken: [], hands: WORK.hands, gear: 1 }); for (const m of w.miners) Object.assign(m, { soot: 0, loads: 0 }); }

function hook(w, l, rnd) {
  const gold = rnd() < w.gold;
  l.cart = { n: ++w.count, gold, value: gold ? 2 : 1, dir: rnd() < .5 ? -1 : 1, h: 0, v: 0, hands: 0, back: new Map(), crack: null }; // dir: куда крутить, по часовой 1. h: сколько пути проехала
  tell(w, 'hook', { winch: l.i });
}
// Новая вагонетка приходит к свободной лебёдке, но не туда, где только что была прошлая: людям надо перебегать
function refill(w, dt, rnd) {
  for (const l of w.winches) l.wait = Math.max(0, l.wait - dt);
  w.due = Math.max(0, w.due - dt); if (w.due || w.winches.filter(l => l.cart).length >= CARTS) return;
  const free = w.winches.filter(l => !l.cart && !l.wait), other = free.filter(l => !l.last); if (!free.length) return;
  hook(w, pick(rnd, other.length ? other : free), rnd); w.due = .4; for (const l of w.winches) l.last = false;
}

/* ---------- шахтёр ---------- */
function drop(w, m) { const l = w.winches[m.winch]; l.slots[m.slot] = null; Object.assign(m, { winch: null, slot: null, work: 0, push: 0, gone: { winch: l.i, at: w.time } }); tell(w, 'leave', { id: m.id, winch: l.i }); }
export function remove(w, id) { const m = w.miners.find(m => m.id === id); if (!m) return; if (m.winch !== null) drop(w, m); w.miners.splice(w.miners.indexOf(m), 1); }

function move(w, m, { x = 0, y = 0, touching = false } = {}, dt) {
  const { spin, on: circling } = follow(m.finger, x, y, touching, dt), side = touching && Math.abs(x) > .72 ? Math.sign(x) : 0;
  if (m.winch !== null) {
    const l = w.winches[m.winch];
    m.x += (l.x + SLOTS[m.slot] - m.x) * ease(dt, .06); m.v = 0; m.face = Math.sign(l.x - m.x) || 1;
    m.work = circling ? Math.min(1, Math.abs(spin) / WORK.full) : 0; if (circling) m.turned += Math.abs(spin) * dt;
    m.push = side && !circling ? m.push + dt : 0;
    if (m.push > RUN.leave) { m.shy = l.i; drop(w, m); }
    return;
  }
  const speed = touching && !circling && Math.abs(x) > .2 ? x * RUN.speed : 0;
  m.v += (speed - m.v) * ease(dt, RUN.quick); m.x = clamp(m.x + m.v * dt, -BRIDGE, BRIDGE); if (Math.abs(m.v) > .4) m.face = Math.sign(m.v);
  // За рукоять берётся сам: остановился рядом или уже крутит. Пробегает мимо или только что отошёл: нет.
  if (m.shy !== null && (circling || !touching || Math.abs(w.winches[m.shy].x - m.x) > RUN.reach)) m.shy = null;
  const near = w.winches.filter(l => l.i !== m.shy && Math.abs(l.x - m.x) < RUN.reach && l.slots.includes(null)).sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
  if (!near || !(circling || Math.abs(m.v) < .5 && Math.abs(x) < .3)) return;
  const far = i => Math.abs(near.x + SLOTS[i] - m.x), slot = [0, 1, 2, 3].filter(i => near.slots[i] === null).sort((a, b) => far(a) - far(b))[0];
  near.slots[slot] = m.id; Object.assign(m, { winch: near.i, slot, push: 0 }); tell(w, 'grab', { id: m.id, winch: near.i });
}

/* ---------- лебёдка ---------- */
const pull = hands => hands < WORK.pair ? 0 : (hands - .4) ** .9 / WORK.lift; // какую долю пути проедет груз за секунду
const crack = (cart, rnd) => { const [a, b] = WORK.creak; cart.crack = { left: a + (b - a) * rnd() }; }; // чья это работа, тут не пишем: экран эту трещину видит

// Крутит против стрелки. Цепь лопнет у кого угодно: правила вообще не знают, кто крот. Поэтому игра ничем не может его выдать, а просьба «покрути назад, проверим» ничего не докажет.
// Сколько оборотов она выдержит, каждый раз случайно. Нечаянные пол-оборота сходят с рук.
function damage(w, l, m, dt, rnd) {
  const { cart } = l, { spin } = m.finger; if (cart.crack || Math.sign(spin) === cart.dir) return;
  if (!cart.back.has(m.id)) { const [a, b] = WORK.back; cart.back.set(m.id, { turns: 0, limit: a + (b - a) * rnd() }); }
  const back = cart.back.get(m.id); back.turns += Math.abs(spin) * dt; if (back.turns < back.limit) return;
  crack(cart, rnd); w.broken.push({ round: w.round, cart: cart.n, winch: l.i, at: w.time, by: m.id });
}

function lift(w, l, dt, rnd) {
  const { cart } = l; if (!cart) return;
  const people = crew(w, l); cart.hands = people.reduce((sum, m) => sum + m.work, 0);
  cart.v += (pull(cart.hands) * w.gear - cart.v) * ease(dt, .12); cart.h += cart.v * dt;
  for (const m of people) if (m.work) damage(w, l, m, dt, rnd);
  if (cart.crack && (cart.crack.left -= dt) <= 0) snap(w, l, people); else if (cart.h >= 1) load(w, l, people);
}
const empty = (w, l, wait) => { l.cart = null; l.wait = w.due = wait; l.last = true; };

function load(w, l, people) {
  const { gold, value } = l.cart; empty(w, l, WORK.hook); w.loads++; w.crystals += value; for (const m of people) m.loads++;
  tell(w, 'load', { winch: l.i, gold, value, ids: people.map(m => m.id) });
}
// Обрыв. В саже все, кто в эту секунду держал рукояти. В темноте не видно, кто это был, поэтому и сажи нет.
function snap(w, l, people) {
  const { gold, h, n } = l.cart, fine = Math.min(WORK.fine, w.crystals); empty(w, l, WORK.repair); w.crystals -= fine;
  const ids = people.map(m => m.id), s = { round: w.round, cart: n, winch: l.i, at: w.time, dark: w.dark, ids, gone: w.miners.filter(m => m.winch !== l.i && m.gone?.winch === l.i && w.time - m.gone.at < 4).map(m => m.id) }; // gone: кто был тут только что. На экране этого не пишем, это дело очевидцев
  if (!w.dark) for (const m of people) m.soot++;
  w.snaps.push(s); tell(w, 'snap', { winch: l.i, h, gold, fine, dark: w.dark, ids });
}
// Старая цепь рвётся у случайной вагонетки, которую поднимают хотя бы двое. Со стороны это ничем не отличается от проделки крота.
function rust(w, rnd) {
  if (!(w.rot[0] <= w.time)) return;
  const list = w.winches.filter(l => l.cart && !l.cart.crack && l.cart.v > .02 && l.cart.h > .08 && l.cart.h < .85);
  if (list.length) { w.rot.shift(); crack(pick(rnd, list).cart, rnd); }
}
function light(w) {
  const dark = w.darks.some(at => w.time >= at && w.time < at + w.darkness);
  if (dark !== w.dark) { w.dark = dark; tell(w, dark ? 'dark' : 'light'); }
}
// Бабушке с внуками и компании геймеров нужен один и тот же накал. Меряем, сколько все вместе крутят, и незаметно меняем передачу, одну на все лебёдки.
// Обрывы сюда не входят: то, что уронил крот, игра бригаде не возвращает.
function adapt(w, dt) {
  const now = w.miners.reduce((sum, m) => sum + (m.winch !== null && w.winches[m.winch].cart ? m.work : 0), 0) / (w.miners.length || 1);
  w.hands += (now - w.hands) * ease(dt, 25); w.gear = clamp(WORK.hands / Math.max(.05, w.hands), ...WORK.ease);
}

// hand(id): что сейчас делает палец этого человека, { x, y, touching }
export function step(w, dt, hand, rnd) {
  for (const m of w.miners) move(w, m, hand(m.id), dt);
  if (!w.on) return;
  w.time += dt; w.left = Math.max(0, w.left - dt);
  adapt(w, dt); light(w); rust(w, rnd);
  for (const l of w.winches) lift(w, l, dt, rnd);
  refill(w, dt, rnd);
}
