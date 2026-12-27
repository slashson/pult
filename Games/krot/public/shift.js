// Смена: бег по мосту, лебёдки, вагонетки, обрывы. Только правила: ни экрана, ни телефонов, ни своих часов.
// Кто крот, здесь не знает никто. Кто порвал цепь, лежит отдельно, в world.broken: экран и звук туда не смотрят до самой развязки.
import { WORK, RUN, BRIDGE, WINCHES, CARTS } from './numbers.js';
import { finger, follow } from './spin.js';

export const SLOTS = [-1, 1, -1.86, 1.86]; // места у лебёдки, метры от её середины: сначала ближние
const STEP = 5.5; // метров между лебёдками
const place = (i, n) => (i - (n - 1) / 2) * Math.min(2, 14 / n); // где человек стоит до гудка
const pick = (rnd, list) => list[Math.floor(rnd() * list.length)], clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (dt, time) => 1 - Math.exp(-dt / time);

export function bridge(ids) {
  return {
    round: 0, time: 0, left: 0, on: false, dark: false, crystals: 0, loads: 0, count: 0, gold: 0, due: 0, // due: через сколько можно цеплять следующую вагонетку
    hands: WORK.hands, gear: 1, pace: WORK.pace, help: 0, lift: 14, // hands: какую долю времени люди правда крутят, gear: передача лебёдок под эту бригаду, pace: как быстро они крутят, help: насколько бригада путается, 0…1, lift: вес вагонетки
    miners: ids.map((id, i) => ({
      id, x: place(i, ids.length), v: 0, face: i % 2 ? -1 : 1,
      winch: null, slot: null, shy: null, // у какой лебёдки держит рукоять, на каком месте; от какой только что отошёл сам
      finger: finger(), work: 0, turned: 0, slip: 0, held: false, gone: null, soot: 0, loads: 0, // turned и slip: оборотов всего и против стрелки, held: крутил и ещё не поднял палец, gone: откуда и когда отошёл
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
// Все встают в ряд: к началу смены видно каждого
export function line(w) { w.miners.forEach((m, i) => { if (m.winch !== null) drop(w, m); Object.assign(m, { x: place(i, w.miners.length), v: 0, shy: null, held: false }); }); }

export function open(w, { time, dark, darkness = 0, gold, flip = 0 }, { rot = 0, lift = 14 }, rnd) {
  // Какая доля оборотов идёт не в ту сторону у всех, кроме самого путаного. Им чаще всего и окажется крот, а ему игра не помогает
  const miss = w.miners.map(m => m.slip / Math.max(8, m.turned)).sort((a, b) => a - b).slice(0, -1), part = miss.reduce((sum, x) => sum + x, 0) / (miss.length || 1), [few, many] = WORK.miss;
  w.help = w.round ? clamp((part - few) / (many - few), 0, 1) : 0;
  Object.assign(w, { round: w.round + 1, time: 0, left: time, on: true, dark: false, due: 0, gold, flip: flip * (1 - w.help * (1 - WORK.calm)), lift, darkness, darks: dark.map(part => part * time) }); for (const m of w.miners) m.gone = null;
  // Старые цепи рвутся сами, по одной на каждый кусок смены, поэтому обрыв ещё ничего не доказывает. Сколько их выпадет, заранее не знает никто.
  // Запутавшейся бригаде легче: старых цепей меньше, стрелки меняются реже, лебёдки тянут быстрее. Иначе она утонула бы в обрывах
  if (rot) rot = Math.max(0, Math.round(rot * (1 - w.help) + (rnd() * 2 - 1) * .9));
  w.rot = Array.from({ length: rot }, (_, i) => time * (.1 + .74 * (i + .15 + .7 * rnd()) / rot));
  for (const l of w.winches) Object.assign(l, { cart: null, wait: 0, last: false });
  const first = [...w.winches]; while (first.length > CARTS) first.splice(Math.floor(rnd() * first.length), 1);
  for (const l of first) hook(w, l, rnd);
}
export function close(w) {
  if (w.dark) tell(w, 'light');
  Object.assign(w, { on: false, dark: false, rot: [], darks: [], left: 0 });
  for (const l of w.winches) Object.assign(l, { cart: null, wait: 0, last: false });
  for (const s of w.snaps) s.torn ??= w.broken.some(b => b.cart === s.cart && b.round === s.round); // порвали или лопнула сама. Пока смена идёт, этого не знает никто
}

// Сколько раз человек был в саже до этого обрыва: в повторе он такой, каким был тогда
export const sooted = (w, id, snap) => w.snaps.slice(0, w.snaps.indexOf(snap)).filter(s => !s.dark && s.ids.includes(id)).length;

// Разминка не считается: всё, что в ней подняли, забываем
export function forget(w) { Object.assign(w, { round: 0, crystals: 0, loads: 0, count: 0, snaps: [], broken: [], hands: WORK.hands, gear: 1, pace: WORK.pace, help: 0 }); for (const m of w.miners) Object.assign(m, { soot: 0, loads: 0, turned: 0, slip: 0 }); }

function hook(w, l, rnd) {
  const gold = rnd() < w.gold;
  l.cart = { n: ++w.count, gold, value: gold ? 2 : 1, dir: rnd() < .5 ? -1 : 1, flip: rnd() < w.flip ? .3 + .35 * rnd() : null, h: 0, v: 0, hands: 0, back: new Map(), crack: null }; // dir: куда крутить, по часовой 1. flip: где стрелка сменится. h: сколько пути проехала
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
function drop(w, m) { const l = w.winches[m.winch]; l.slots[m.slot] = null; Object.assign(m, { winch: null, slot: null, work: 0, gone: { winch: l.i, at: w.time } }); tell(w, 'leave', { id: m.id, winch: l.i }); }
export function remove(w, id) { const m = w.miners.find(m => m.id === id); if (!m) return; if (m.winch !== null) drop(w, m); w.miners.splice(w.miners.indexOf(m), 1); }

function move(w, m, { x = 0, y = 0, touching = false } = {}, dt) {
  const { spin, on: circling } = follow(m.finger, x, y, touching, dt), side = touching && Math.abs(x) > .72 ? Math.sign(x) : 0;
  if (m.winch !== null) {
    const l = w.winches[m.winch];
    m.x += (l.x + SLOTS[m.slot] - m.x) * ease(dt, .06); m.v = 0; m.face = Math.sign(l.x - m.x) || 1;
    m.work = circling ? Math.min(1, Math.abs(spin) / WORK.full) : 0; if (circling) m.turned += Math.abs(spin) * dt;
    // Отходит, если отвёл палец вбок и держит. Перестал крутить, а палец не поднял: это ещё не «ухожу», ждём дольше. Но если вагонетки уже нет и он тянет к другим лебёдкам, отпускаем сразу
    if (!touching) m.held = false; else if (circling) m.held = true;
    if (side && m.finger.still > (m.held && (l.cart || side === Math.sign(l.x)) ? RUN.rest : RUN.leave)) { m.shy = l.i; drop(w, m); }
    return;
  }
  const speed = touching && !circling && Math.abs(x) > .2 ? x * RUN.speed : 0;
  m.v += (speed - m.v) * ease(dt, RUN.quick); m.x = clamp(m.x + m.v * dt, -BRIDGE, BRIDGE); if (Math.abs(m.v) > .4) m.face = Math.sign(m.v);
  // За рукоять берётся сам: остановился рядом или уже крутит. Пробегает мимо или только что отошёл: нет.
  if (m.shy !== null && (circling || !touching || Math.abs(w.winches[m.shy].x - m.x) > RUN.reach)) m.shy = null;
  const near = w.winches.filter(l => l.i !== m.shy && Math.abs(l.x - m.x) < RUN.reach && l.slots.includes(null)).sort((a, b) => Math.abs(a.x - m.x) - Math.abs(b.x - m.x))[0];
  if (!near || !(circling || Math.abs(m.v) < .5 && Math.abs(x) < .3)) return;
  const far = i => Math.abs(near.x + SLOTS[i] - m.x), slot = [0, 1, 2, 3].filter(i => near.slots[i] === null).sort((a, b) => far(a) - far(b))[0];
  near.slots[slot] = m.id; Object.assign(m, { winch: near.i, slot, held: false }); tell(w, 'grab', { id: m.id, winch: near.i });
}

/* ---------- лебёдка ---------- */
const pull = (w, hands) => hands < WORK.pair ? 0 : (hands - .4) ** .9 / w.lift; // какую долю пути проедет груз за секунду
const crack = (cart, rnd) => { const [a, b] = WORK.creak; cart.crack = { left: a + (b - a) * rnd() }; }; // чья это работа, тут не пишем: экран эту трещину видит

// Крутит против стрелки. Цепь лопнет у кого угодно: правила вообще не знают, кто крот. Поэтому игра ничем не может его выдать, а просьба «покрути назад, проверим» ничего не докажет.
// Сколько оборотов она выдержит, каждый раз случайно, и быстрым нужно больше, чем медленным: одна и та же ошибка у всех длится секунды, а не обороты. Нечаянные пол-оборота сходят с рук.
function damage(w, l, m, dt, rnd) {
  const { cart } = l, { spin } = m.finger; if (Math.sign(spin) === cart.dir) return; m.slip += Math.abs(spin) * dt; if (cart.crack) return;
  if (!cart.back.has(m.id)) { const [a, b] = WORK.back; cart.back.set(m.id, { turns: 0, limit: (a + (b - a) * rnd()) * clamp(w.pace / WORK.pace, ...WORK.swing) }); }
  const back = cart.back.get(m.id); back.turns += Math.abs(spin) * dt; if (back.turns < back.limit) return;
  crack(cart, rnd); w.broken.push({ round: w.round, cart: cart.n, winch: l.i, at: w.time, by: m.id });
}

function lift(w, l, dt, rnd) {
  const { cart } = l; if (!cart) return;
  const people = crew(w, l); cart.hands = people.reduce((sum, m) => sum + m.work, 0);
  cart.v += (pull(w, cart.hands) * w.gear - cart.v) * ease(dt, .12); cart.h += cart.v * dt;
  if (cart.flip && cart.h >= cart.flip) { cart.flip = null; cart.dir = -cart.dir; tell(w, 'flip', { winch: l.i, ids: people.map(m => m.id) }); } // стрелка сменилась: кто зазевался, рвёт цепь не хуже крота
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
  const busy = w.miners.filter(m => m.work); if (busy.length) w.pace += (busy.reduce((sum, m) => sum + Math.abs(m.finger.spin), 0) / busy.length - w.pace) * ease(dt, 15);
  w.hands += (now - w.hands) * ease(dt, 25); w.gear = clamp(WORK.hands / Math.max(.05, w.hands), ...WORK.ease) * (1 + WORK.help * w.help);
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
