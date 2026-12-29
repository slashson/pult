// Забег целиком, но без экрана, звука и «Пульта»: пальцы → герои → стаканчики → камера → правила. Поэтому проверки гоняют ровно то, во что играют.
import { hold, makeHero, makeWorld, press, put, step } from './sim.js';
import { makeCourse, safe } from './course.js';
import { Camera } from './camera.js';
import { CUP, Cups, calm } from './cups.js';
import { Crowd } from './bots.js';
import { clock, join, leave, makeMatch, people, stepMatch } from './match.js';

const SILENT = .8; // телефон молчит дольше: палец не залипает
const YARD = -12, WIDER = { yard: 2, end: 6 }; // людей двое и больше: на разминке кадр стоит и видно весь двор, а у последней блошки отходит, и до финиша видно всех. На сколько метров дальше обычного
const HIGH = 2.3; // выше обычного прыжка: значит, летит с блошки
const part = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0;

export class Race {
  // ids: кто играет, до четырёх. say(что, герой или null, значение): всё, что случилось: физика, стаканчики, правила и 'press', каждое касание прыжка
  constructor(ids, { random = Math.random, say = () => {}, aspect = 16 / 9 } = {}) {
    const course = this.course = makeCourse(random), m = this.m = makeMatch(ids); this.say = say; this.world = makeWorld(course, say);
    this.heroes = m.seats.map((s, i) => { const { x, y, z } = course.start[i]; return makeHero(x, y, z, { seat: i, man: s.id !== null, done: null }); });
    this.sticks = this.heroes.map(() => ({ x: 0, up: 0, n: 0, b: null, heard: -9, touch: false, led: 0 })); // b, n: какая страница на телефоне и сколько на ней коснулись прыжка. led: когда последний раз коснулся заново, вёл пальцем или прыгал
    this.land = this.heroes.map(o => o.level); // высота земли для камеры
    this.last = course.way.findLast(w => w.do === 'fly') ?? null; // последняя блошка: дальше неё стаканчик не носит, через неё каждый летит сам
    this.cam = new Camera(); this.cups = new Cups((a, b, wait, x) => calm(this.world.bodies, a, b, this.world.t + wait, x) ?? safe(course, a, b), course.marks); this.crowd = new Crowd(course, Math.floor(random() * 1e9));
    this.look(0, aspect, true);
  }
  seat(id) { return this.m.seats.find(s => s.id === id) ?? null; }

  /* ---------- пальцы ---------- */
  press(id) { const s = this.seat(id); if (!s) return; s.touched = this.sticks[s.i].led = this.m.now; s.jumps++; press(this.heroes[s.i]); this.say('press', this.heroes[s.i]); }
  // Состояние с телефона: { v: [вправо, от зрителя], n, b, t }. Потерялось одно, следующее всё исправит
  hear(id, data) {
    const s = this.seat(id); if (!s || !data || typeof data !== 'object') return; const k = this.sticks[s.i];
    k.x = part(data.v?.[0]); k.up = part(data.v?.[1]); k.heard = this.m.now; if (data.t > 0 && !k.touch) k.led = this.m.now; k.touch = data.t > 0; if (k.touch) s.touched = this.m.now;
    if (k.b !== data.b) { k.b = data.b; k.n = 0; }
    if (Number.isFinite(data.n) && data.n !== k.n) { k.n = data.n; this.press(id); }
  }
  keys(id, x, up, touch) { const s = this.seat(id); if (s) Object.assign(this.sticks[s.i], { x: part(x), up: part(up), touch, heard: this.m.now }); }
  drop() { for (const k of this.sticks) k.x = k.up = 0; } // пауза: пальцы забыты

  // Вошёл посреди забега: пару секунд мигает и подписан, чтобы нашёл себя
  join(id) { const s = join(this.m, id, this.runs); if (s) { const o = this.heroes[s.i]; o.man = true; if (this.m.phase === 'race') o.safe = Math.max(o.safe, 2); this.sticks[s.i].led = this.m.now; } return s; }
  leave(id) {
    const s = leave(this.m, id); if (!s) return s; const o = this.heroes[s.i], spot = this.cups.drop(s.i); o.man = false; Object.assign(this.sticks[s.i], { x: 0, up: 0, b: null, touch: false });
    if (o.held) { const q = this.course.marks[o.mark]; put(this.world, o, spot ?? { x: 0, y: q.y, z: q.z }); o.wasZ = null; } return s; // ушёл из стаканчика: бот бежит дальше, а не сидит в нём до конца
  }

  /* ---------- один кадр ---------- */
  // Кто с последней блошки улетел мимо площадки, ещё не добежал, хоть и пролетел черту
  get runs() { const f = this.course.finish; return this.heroes.map(o => ({ s: Math.min(o.held ? o.wasZ ?? o.z : o.z, o.done === null && (Math.abs(o.x) > f.hx || o.y < f.y - .5) ? f.z - .1 : Infinity), v: o.held || o.out > 0 ? 0 : o.vz })); }
  step(dt, aspect) {
    const { m, course, heroes, world } = this, men = people(m);
    for (const s of men) { const o = heroes[s.i], k = this.sticks[s.i]; if (!s.online || m.now - k.heard > SILENT) { k.x = k.up = 0; k.touch = false; } if (k.touch) s.touched = m.now; if (Math.hypot(k.x, k.up) > .15) k.led = m.now; this.lead(o, k); }
    this.crowd.left = m.gate === null ? null : m.gate - m.now; this.crowd.step(dt, world, heroes); step(world, heroes, dt); // left: боты играют на разминке и к воротам подбегают вместе с отсчётом
    if (m.phase === 'warm') for (const s of men) { const o = heroes[s.i]; if (o.ix || o.iz) s.ran += Math.hypot(o.vx, o.vz) * dt; }
    this.look(dt, aspect);
    for (const [what, v] of stepMatch(m, dt, this.runs, course.finish.z)) {
      if (what === 'gate') course.gate.gone = true; if (what === 'finish') heroes[v.seat].done = m.seats[v.seat].time;
      this.say(what, what === 'finish' ? heroes[v.seat] : null, what === 'finish' ? v.place : v);
    }
  }
  // Палец ведёт. Накрыло или упал, пока он лежал «назад»: вернулся и стоит, пока человек не нашёл себя и не повёл иначе. Без этого сразу убегал за нижний край снова
  lead(o, k) {
    const away = o.held || o.out > 0, now = this.m.now; if (k.away && !away) k.stale = k.up < -.3 ? { x: k.x, up: k.up, till: now + .8 } : null; k.away = away;
    if (k.stale && (now > k.stale.till || k.x * k.stale.x + k.up * k.stale.up < .75 * Math.hypot(k.x, k.up) * Math.hypot(k.stale.x, k.stale.up) || !k.up)) k.stale = null; o.ix = k.stale ? 0 : k.x; o.iz = k.stale ? 0 : k.up;
  }
  // Кого держит камера и кому пора в стаканчик
  look(dt, aspect, now = false) {
    const { cam, cups, heroes, m } = this, men = people(m);
    for (const { i } of men) { // летит вниз: кадр опускается вместе с ним, а не после того, как он приземлился
      const o = heroes[i], low = o.on || o.held || o.out > 0 || o.eta > 8 || o.vy > 0 ? o.level : Math.min(o.level, Math.max(o.ly, o.y - HIGH)); this.land[i] = o.on || !dt ? o.level : this.land[i] + Math.max(-12 * dt, Math.min(12 * dt, low - this.land[i]));
    }
    const list = men.map(s => this.person(s)); this.frame(list);
    for (const [i, p] of list.entries()) if (p.state === 'fall') { const o = heroes[p.id], k = this.last && o.z > this.last.z + 2 ? this.course.marks.findIndex(q => q.z > this.last.to) : cups.mark(o.mark, p, list, cam); if (k > o.mark) { o.mark = k; o.same = 0; list[i] = this.person(m.seats[p.id]); } } // упал и отстал: вернётся к отметке ближе к своим. Мимо финишной площадки: встанет на неё, а не на 29 метров назад
    if (!now && m.phase !== 'warm') for (const e of cups.step(dt, cam, list)) { const o = heroes[e.id]; if (e.what === 'grab') { o.wasZ = o.z; hold(o); } else { put(this.world, o, e); o.wasZ = null; } this.say(e.what, o); }
    let held = list.map(p => cups.hold(p)).filter(Boolean); if (!held.length) held = list.filter(p => p.state !== 'cup').map(p => ({ x: p.x, z: p.z, floor: p.land, v: 0 })); // все дошли или уснули: на них и смотрим
    if (now) cam.jump(held, aspect); else cam.step(dt, held, aspect);
  }
  // Где камере можно ходить. Двор разминки и последний прыжок целиком в кадре, поэтому там её не дёргают ни отставшие, ни тот, кто дошёл первым
  frame(list) {
    const { cam, m, course, last } = this, many = list.length > 1, end = course.finish.z + 3, yard = many && m.phase === 'warm' && !(m.gate !== null && m.gate - m.now < 3);
    const wait = many && last && list.some(p => p.state !== 'done' && p.quiet < CUP.sleep && p.z < last.z + (p.air ? -1 : 1)), near = wait && list.some(p => p.z > last.z - 24);
    Object.assign(cam, { goal: end, from: yard ? YARD : course.start[0].z + 3, to: yard ? YARD : wait ? last.z + 4.3 : end, stop: wait ? last.z - 1.2 : null, more: yard ? WIDER.yard : near ? WIDER.end : 0 });
  }
  person(s) {
    const o = this.heroes[s.i], { m, course } = this, q = course.marks[Math.max(0, o.mark)], deep = o.out > 0 || !o.on && o.y < o.level - 1.2 && o.vy < 0 && o.eta > 8;
    return { id: s.i, x: o.x, y: o.y, z: o.z, v: o.roll > 0 ? 0 : o.vz, floor: o.level, land: this.land[s.i], high: !o.on && o.y > this.land[s.i] + HIGH + .1 ? o.y : 0, air: !!o.wing, state: o.done !== null ? 'done' : o.held ? 'cup' : deep ? 'fall' : o.roll > 0 ? 'down' : 'run', home: { x: Math.max(q.x0, Math.min(q.x1, o.x)), y: q.y, z: q.z }, wait: o.out > 0 ? o.out : .4, quiet: Math.min(99, m.now - this.sticks[s.i].led) };
  }
}
