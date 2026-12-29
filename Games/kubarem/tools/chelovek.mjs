// Придуманный человек с телефоном в руках. Видит кадр с опозданием, воображает на секунду вперёд, ведёт палец с дрожью и дугой, жмёт с разбросом.
// Дальше всё настоящее: gestures.js, сообщения телефона и race.js со всем, что он собирает. Нет только экрана и звука.
//   node Games/kubarem/tools/chelovek.mjs [first|usual|used] [зерно]   один забег: где бежал, где упал и почему
//   import { race } from './chelovek.mjs'; const [o] = (await race({ who: ['first'], seed: 5 })).men;
import { Race } from '../public/race.js'; import { FEEL } from '../public/sim.js'; import { Hands } from '../public/gestures.js';

const D = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, bend = a => Math.atan2(Math.sin(a), Math.cos(a));
export function dice(seed) {
  let a = seed >>> 0; const f = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.n = (m = 0, s = 1) => m + s * Math.sqrt(-2 * Math.log(1 - f())) * Math.cos(2 * Math.PI * f()); f.in = (a, b) => a + (b - a) * f(); f.ln = (m, s) => m * Math.exp(f.n(0, s)); f.is = p => f() < p; f.pick = l => l[Math.floor(f() * l.length)]; return f;
}

/* ---------- кто бывает ---------- */
export const PEOPLE = {
  // eye + hand: глаз и рука вместе 200–300 мс. trust: какую долю опоздания телевизора и сети уже чувствует и жмёт раньше. every: как часто передумывает
  // spread: разброс нажатия, с. eyeErr: на сколько метров ошибается, где край. jump: на какую долю ошибается в длине прыжка. blind: как часто не замечает, что летит сбоку
  first: { name: 'впервые', eye: [.15, .19], hand: [.09, .12], trust: .2, every: [.24, .38], spread: .085, eyeErr: .3, jump: .16, blind: .3, find: .38, bias: -13, aim: 12, flaw: 1.5, fear: 2, panic: .4, wake: [2, 4] },
  usual: { name: 'обычный', eye: [.13, .16], hand: [.08, .1], trust: .6, every: [.18, .3], spread: .055, eyeErr: .18, jump: .08, blind: .12, find: .26, bias: -7, aim: 8, flaw: 1, fear: 1, panic: .2, wake: [1, 2.5] },
  used: { name: 'освоился', eye: [.12, .14], hand: [.07, .09], trust: .9, every: [.14, .22], spread: .035, eyeErr: .1, jump: .04, blind: .04, find: .16, bias: -3, aim: 5, flaw: .7, fear: .5, panic: .05, wake: [.5, 1.5] },
};
// Те, по кому видно, не играет ли игра сама. На экран они не смотрят. beat: прыгает раз в столько секунд. straight: палец ровно прямо, без дрожи: хуже всего для игры
export const ODD = { hold: { name: 'держит вперёд' }, mash: { name: 'долбит прыжок', beat: [.16, .28] }, blind: { name: 'прыгает не глядя', beat: [.78, .82], straight: true }, none: { name: 'не трогает' } };

/* ---------- что человек знает о мире ---------- */
const Q = { x: 0, y: 0, z: 0, a: 0 };
function pose(b, t) { Q.x = b.x; Q.y = b.y; Q.z = b.z; Q.a = b.a; if (b.move) b.move(t, Q); return Q; }
let D0 = 0, TOP = 0; // расстояние до края тела в плане, внутри меньше нуля, и высота верха под точкой
function edge(b, q, x, z) {
  const dx = x - q.x, dz = z - q.z; if (b.r) { D0 = Math.hypot(dx, dz) - b.r; TOP = b.kind === 'ball' ? q.y + b.r : q.y; return; }
  const c = Math.cos(q.a), s = Math.sin(q.a), lx = dx * c + dz * s, lz = dz * c - dx * s, ex = Math.abs(lx) - b.hx, ez = Math.abs(lz) - b.hz;
  D0 = ex > 0 && ez > 0 ? Math.hypot(ex, ez) : Math.max(ex, ez); TOP = q.y + (b.k ? b.k * clamp(lz, -b.hz, b.hz) : 0);
}
const STEP = .05, RISE = FEEL.rise, FALL = FEEL.fall, JUMP = FEEL.jump, RUN = FEEL.run;

/* ---------- голова ---------- */
class Head {
  constructor(who, r) { Object.assign(this, { who, r, k: PEOPLE[who] ?? PEOPLE.usual, far: 1 + r.n(0, (PEOPLE[who] ?? PEOPLE.usual).jump), seen: new Map(), firm: new Set(), luck: new Map(), goal: null, off: [0, 0], offAt: 0, did: [] }); }
  // Что будет, если отсюда бежать так и прыгнуть через tau. run: [[угол или null, сколько секунд], …]. Ответ: насколько хорошо
  imagine(s, list, run, tau, top, end = 1.4) {
    let { x, y, z, vy, on, level, leapt } = s, t = 0, part = 0, left = run[0][1], cost = 0, was = null, ground = null; const z0 = z;
    while (t < end) {
      if (left <= 0 && part < run.length - 1) left = run[++part][1]; left -= STEP; const a = run[part][0];
      if (tau !== null && on && t >= tau) { vy = JUMP; on = false; leapt = true; tau = null; }
      const v = a === null ? 0 : RUN * (on ? 1 : this.far), px = x, pz = z, py = y; x += Math.sin(a ?? 0) * v * STEP; z += Math.cos(a ?? 0) * v * STEP;
      if (on && ground?.move) { const q = pose(ground, s.t + t), bx = q.x, by = q.y, bz = q.z; pose(ground, s.t + t + STEP); x += Q.x - bx; y += Q.y - by; z += Q.z - bz; }
      if (!on) { y += vy * STEP; vy -= (vy > 0 ? RISE : FALL) * STEP; }
      t += STEP; if (z > top) return z - z0 - cost; let best = -99, under = null;
      for (const b of list) {
        if (Math.abs(b.z - z) > b.reach || Math.abs(b.x - x) > b.reach) continue; edge(b, pose(b, s.t + t), x, z); const low = b.kind === 'ball' ? Q.y - b.r : TOP - (b.h ?? 1);
        if (b.hit) { if (D0 < .5 && TOP > y + .1 && low < y + 1) return z - z0 - cost - 5 + t; continue; }
        if (D0 < .3 && TOP <= Math.max(y, py) + (on ? .4 : .05) && TOP > best) { best = TOP; under = b; }
        if (D0 < .42 && TOP > y + .4 && low < y + .9) { // стена
          if (b.card && !this.firm.has(b)) { if (was !== b) { was = b; cost += 1.1; } continue; }
          if (!on && leapt && TOP - y < .7) { y = TOP; vy = 0; on = true; ground = b; cost += 1; continue; } // подтянется, но сам на это не надеется
          x = px; z = pz; if (was !== b) { was = b; cost += .4; }
        }
      }
      if (under?.spring && y <= best + .4 && vy <= 0) return z - z0 - cost + 7;
      if (on) { if (best > y - .4) { y = best; ground = under; level = y; } else { on = leapt = false; vy = 0; } }
      else if (vy <= 0 && best > -99 && y <= best + .02) { if (leapt) return z - z0 - cost + (end - t) * RUN * .8; y = best; vy = 0; on = true; ground = under; level = y; } // долетел, дальше решит на месте
      if (y < level - 2) return z - z0 - cost - 9 + t;
    }
    return z - z0 - cost - (on ? 0 : .3);
  }
  // Что сейчас, если верить последнему увиденному кадру и помнить, что рука уже сделала
  now(s, know, net, to) {
    const o = { ...s }, did = this.did.filter(d => d.t + net > s.t); let a = s.go; const end = s.t + know;
    for (let t = s.t; t < end - 1e-6; t += STEP) {
      for (const d of did) if (!d.used && d.t + net <= t) { d.used = true; if (d.press) { if (o.on) { o.vy = JUMP; o.on = false; o.leapt = true; } } else a = d.a; } const dt = Math.min(STEP, end - t);
      const v = a === null ? 0 : RUN; if (did.some(d => !d.press && d.used) || a === null) { o.x += Math.sin(a ?? 0) * v * dt; o.z += Math.cos(a ?? 0) * v * dt; } else { o.x += s.vx * dt; o.z += s.vz * dt; }
      if (!o.on) { o.y += o.vy * dt; o.vy -= (o.vy > 0 ? RISE : FALL) * dt; if (o.vy < 0 && o.y <= o.level && o.eta < 8) { o.y = o.level; o.on = true; o.vy = 0; } }
    } for (const d of did) d.used = false; o.t = end; return o;
  }
  // Стена карт: выбрал одну и бежит в неё, пока не узнает, что тяжёлая, или не увидит дыру поближе
  card(o, s, world, top) {
    const all = world.bodies.filter(b => b.card && b.z > o.z - .2 && b.z < Math.min(o.z + 7, top)); if (!all.length || !o.on) return null; const line = Math.min(...all.map(b => b.z)), row = all.filter(b => b.z < line + .5);
    const price = b => this.firm.has(b) ? 99 : Math.abs(b.x - o.x) + (s.gone.has(b) ? 0 : 2.6) + (b === this.goal ? -1.5 : 0) + (this.luck.get(b) ?? this.luck.set(b, this.r.in(0, 2)).get(b)); this.goal = row.reduce((a, b) => price(b) < price(a) ? b : a);
    const dx = this.goal.x - o.x, dz = line - o.z; if (Math.abs(dx) < .7) return [Math.atan2(dx * .5, 2), 9]; const a = Math.atan2(dx, Math.max(Math.abs(dx) * .6, dz - .9)); // вдоль стены ведёт наискосок, прижимаясь: в дыру тогда проваливается сам
    return [a, Math.abs(dx) / RUN / Math.abs(Math.sin(a))]; // куда и сколько секунд, дальше прямо
  }
  // Куда бежать и когда прыгать. at: когда рука это сделает
  think(s, know, net, world, top) {
    const r = this.r, k = this.k; if (s.t > this.offAt) { this.offAt = s.t + r.in(.8, 1.6); this.off = [r.n(0, k.eyeErr * .7), r.n(0, k.eyeErr)]; }
    const o = this.now(s, know, net), high = Math.max(0, o.y - o.level); o.x += this.off[0]; o.z += this.off[1] + high * k.eyeErr * .6;
    const list = []; for (const b of world.bodies) {
      if (s.gone.has(b) || b.role === 'fence' || b.z - b.far > Math.min(top, o.z + 13) || b.z + b.far < o.z - 4) continue;
      if (b.hit) { if (!this.seen.has(b)) this.seen.set(b, !r.is(k.blind)); if (!this.seen.get(b)) continue; } list.push(b);
    }
    const card = this.card(o, s, world, top); if (card !== null) { this.dir = card[0]; return this.last = { a: card[0], w: card[1], tau: null, v: 0, bad: false, on: o.on }; }
    const dir = this.dir ?? 0, bonus = a => (a === null ? -.5 - k.fear * .1 : -Math.abs(a) * .1) - (a !== null && Math.abs(bend(a - dir)) > .5 ? .25 : 0);
    const runs = [[[0, 9]]]; for (const a of o.on ? [-20, 20, -45, 45, -75, 75, -95, 95] : [-15, 15, -35, 35, -60, 60, -90, 90, 180]) for (const w of o.on ? [.25, .55, .95] : [9]) runs.push([[a * D, w], [0, 9]]);
    if (o.on) { for (const w of [.3, .6]) runs.push([[null, w], [0, 9]]); runs.push([[180 * D, .35], [0, 9]]); } else runs.push([[null, 9]]);
    const all = runs.map(run => ({ run, tau: null, v: this.imagine(o, list, run, null, top) + bonus(run[0][0]) + r.n(0, k.fear * .12) })).sort((a, b) => b.v - a.v); let best = all[0];
    if (o.on) for (const { run } of [...new Set([all.find(q => q.run.length === 1), ...all.slice(0, 6)])]) {
      const at = []; for (let i = 0; i <= 9; i++) at.push(this.imagine(o, list, run, i * .09, top)); // середина удачного куска лучше его края
      for (let i = 0; i <= 8; i++) { const v = .5 * at[i] + .25 * (at[i - 1] ?? at[i] - 1) + .25 * at[i + 1] + bonus(run[0][0]) - .6; if (v > best.v) best = { run, tau: i * .09, v }; }
    }
    this.dir = best.run[0][0]; return this.last = { a: best.run[0][0], w: best.run[0][1], tau: best.tau, v: best.v, bad: best.v < -4, on: o.on };
  }
}

/* ---------- два больших пальца ---------- */
// Место в px CSS на телефоне, который держат боком, 844 × 390. Всё, что понял телефон, решает настоящий gestures.js, а отправляет он так же, как pad.js
const W = 844, REACH = [95, 78];
export class Fingers {
  constructor(r, k, wheel = false, born = 1) {
    Object.assign(this, { r, k, wheel, hands: new Hands(), born, home: [135 + r.n(0, 14), 190 + r.n(0, 12)], hz: r.pick([60, 120]), p: null, stroke: null, lay: null, lift: null, sure: null, pushed: -9, roll: null, jolt: null, taps: [], id: 1, ms: 0, toldAt: -1e9, told: '', timer: null, out: [], asked: null, went: [], beat: r.in(8, 12), curl: r.in(1 / 420, 1 / 170) * (r.is(.8) ? -1 : 1), feel: 32 * Math.exp(r.n(0, .15)), lifts: 0 });
    this.hands.w = W;
  }
  get on() { return this.p !== null; }
  // want: куда вести на экране, угол от «вверх» вправо; null и undefined: отпустить. now: куда бежит на экране; null: ответа на прошлый толчок ещё не видно; undefined: стоит
  aim(want, at, now) {
    const { k, r } = this; if (want === null || want === undefined) { this.lay = null; if (this.on) this.lift ??= at; this.sure = null; return false; }
    if (!this.on || this.lift !== null) { if (!this.lay) { this.lay = { at: Math.max(at, (this.lift ?? 0) + .1), want }; this.sure = want; return true; } this.lay.want = want; return false; }
    if (this.stroke) return false; const stands = now === undefined, cur = now ?? this.sure ?? want, miss = Math.abs(bend(want - cur)); if (now === null && miss < 45 * D) return false; // ещё не видел, что вышло из прошлого толчка if (!stands && miss < (7 + k.flaw * 5) * D) return false;
    // Большой поворот: толкает туда, куда хочет. Маленький, а у тех, кто привык к геймпаду, любой: ведёт вокруг середины
    const again = !stands && now !== null && this.sure !== null && Math.abs(bend(now - this.sure)) > 40 * D; // увидел, что толкнул, а бежит не туда: пробует другим движением
    const [x, y] = stands || miss > 50 * D && this.wheel === again ? this.#way(want, r.ln(48, .3)) : [(Math.sin(want) - Math.sin(cur)) * this.feel * .9, -(Math.cos(want) - Math.cos(cur)) * this.feel * .9];
    this.sure = want; this.#push(x, y, at); return true;
  }
  #way(a, l) { const { k, r } = this, b = a + (k.bias * Math.cos(a) + r.n(0, k.aim)) * D; return [Math.sin(b) * l, -Math.cos(b) * l]; }
  #push(x, y, at) {
    const { r } = this, len = Math.hypot(x, y), noise = 1 + len * .12 * this.k.flaw; x += r.n(0, noise); y += r.n(0, noise); const q = Math.hypot(x, y); if (q < 5) { x *= 5 / q; y *= 5 / q; }
    const far = [0, 1].some(i => Math.abs(this.p[i] + [x, y][i] - this.home[i]) > REACH[i]); if (far) { this.lift = at; this.lay = { at: at + r.in(.12, .2), want: this.sure ?? 0 }; this.lifts++; return; } // дальше палец не тянется: переставит
    const L = Math.hypot(x, y); if (!this.asked) this.asked = { want: this.sure, big: L > 32 }; this.stroke = { at, from: null, x, y, L, T: (.07 + .0015 * L) * Math.exp(r.n(0, .18)) }; this.pushed = at + this.stroke.T;
  }
  tap(at) { const { r } = this; this.taps.push({ id: ++this.id, at, up: at + r.in(.06, .16), x: r.in(500, 800), y: r.in(80, 340), on: false }); }
  // Кусок времени от t до t + dt: сообщения, которые ушли с телефона
  move(t, dt) {
    const n = Math.max(1, Math.round(dt * this.hz)); this.out = []; for (let i = 1; i <= n; i++) this.#sample(t + dt * i / n, dt / n); return this.out;
  }
  // Толчок кончился, прошла десятая секунды: туда ли показывает телефон, куда человек хотел
  #check(t) {
    const a = this.asked; if (!a || this.stroke || t < this.pushed + .1) return; this.asked = null; if (a.want === null || !this.on || this.lift !== null) return; const [x, y] = this.hands.v; this.went.push({ t, want: a.want, big: a.big, off: Math.hypot(x, y) ? Math.abs(bend(Math.atan2(x, y) - a.want)) / D : 180 });
  }
  #sample(t, dt) {
    const { r, k, hands: h } = this, ms = this.ms = t * 1000, was = [h.n, h.fingers.size];
    for (const q of this.taps) { if (!q.on && t >= q.at) { q.on = true; h.down(q.id, q.x, q.y, ms); this.jolt = { t, by: this.#any(Math.min(14, r.ln(3 * k.flaw, .45))), back: r.in(.3, 1) }; } if (q.on && t >= q.up) { h.up(q.id, ms); q.gone = true; } } if (this.taps.some(q => q.gone)) this.taps = this.taps.filter(q => !q.gone);
    if (this.lift !== null && t >= this.lift) { h.up(this.main, ms); this.p = this.stroke = this.jolt = null; this.lift = null; }
    if (!this.on && this.lay && t >= this.lay.at) {
      const { want } = this.lay; this.lay = null; this.p = [this.home[0] + r.n(0, 10 * k.flaw), this.home[1] + r.n(0, 9 * k.flaw)]; this.main = ++this.id; h.down(this.main, ...this.p, ms); this.roll = { t, by: this.#any(Math.min(13, r.ln(3 * k.flaw, .5))) };
      const [x, y] = this.#way(want, r.ln(46, .3)); this.#push(x, y, t + r.in(0, .03));
    } else if (this.on) {
      const s = this.stroke, p = this.p; if (s && t >= s.at) {
        s.from ??= [...p]; const q = Math.min(1, (t - s.at) / s.T), e = q * q * q * (10 - 15 * q + 6 * q * q), side = this.curl * s.L * e * (1 - e) / 2; p[0] = s.from[0] + s.x * e - s.y * side; p[1] = s.from[1] + s.y * e + s.x * side; // дуга: путь гнётся, конец там же
        if (q === 1) { this.stroke = null; if (!s.back && s.L > 25 && r.is(.4 * Math.min(1, k.flaw))) { const b = -r.in(.05, .2) * k.flaw; this.stroke = { at: t, from: null, x: s.x * b, y: s.y * b, L: s.L * -b, T: r.in(.06, .14), back: true }; } }
      } else if (!s) { const c = 6 * k.flaw * dt, x = this.home[0] - p[0], y = this.home[1] - p[1], l = Math.hypot(x, y); if (l > 12) { p[0] += x / l * c; p[1] += y / l * c; } for (const i of [0, 1]) p[i] += r.n(0, 3 * k.flaw) * Math.sqrt(dt); if (r.is(dt * .25)) { const [a, b] = this.#any(r.ln(3 * k.flaw, .4)); p[0] += a; p[1] += b; } }
      let [x, y] = p; if (this.roll) { const q = 1 - Math.exp(-(t - this.roll.t) / .03); x += this.roll.by[0] * q; y += this.roll.by[1] * q; }
      const j = this.jolt; if (j) { const q = (t - j.t) / .045, e = q < 1 ? q : 1 - j.back * Math.min(1, (q - 1) / 2); x += j.by[0] * e; y += j.by[1] * e; if (q > 3) { p[0] += j.by[0] * (1 - j.back); p[1] += j.by[1] * (1 - j.back); this.jolt = null; } }
      x += Math.sin(t * 6.283 * this.beat) * .5 * k.flaw + r.n(0, .35); y += Math.cos(t * 6.9 * this.beat) * .5 * k.flaw + r.n(0, .35); h.move(this.main, Math.round(x * 3) / 3, Math.round(y * 3) / 3, ms);
    }
    this.#check(t); this.#tell(was[0] !== h.n || was[1] !== h.fingers.size);
  }
  #any(l) { const a = this.r.in(0, 6.283); return [Math.sin(a) * l, Math.cos(a) * l]; }
  // Как в pad.js: прыжок и «поднял» сразу, стик не чаще 60 раз в секунду, лежит палец: повтор каждые 300 мс
  #tell(hurry) {
    const h = this.hands, ms = this.ms; if (this.timer?.again && ms >= this.timer.at) { this.told = ''; hurry = true; } if (!hurry && ms < this.toldAt + 15) return;
    const s = { v: h.v, n: h.n, b: this.born, t: h.fingers.size ? 1 : 0 }, json = JSON.stringify(s); this.timer = h.fingers.size ? { at: json === this.told && this.timer ? this.timer.at : ms + 300, again: true } : null; if (json === this.told) return; this.told = json; this.toldAt = ms; this.out.push({ t: ms / 1000, data: s });
  }
}

/* ---------- человек целиком ---------- */
export class Human {
  constructor(who, r, { tv, wheel }) {
    const k = PEOPLE[who] ?? PEOPLE.usual; Object.assign(this, { who, k, r, tv, eye: r.in(...k.eye), hand: r.in(...k.hand), head: new Head(who, r), film: [], next: 0, lost: 0, press: null, slip: r.n(0, k.spread), wake: r.in(...k.wake), warmJump: 0, goal: null, mail: [], heard: 0, sent: [], loose: 0 });
    this.hands = new Fingers(r, k, wheel ?? r.is(.25));
  }
  // Кадр ушёл на телевизор. Человек увидит его позже
  show(f) { this.film.push(f); while (this.film.length > 2 && this.film[1].t <= f.t - this.tv - this.eye) this.film.shift(); }
  // Один кадр времени: посмотреть, подумать, двинуть пальцы. Ответ: сообщения телефона с временем прихода
  live(t, dt, g, cam, me) {
    const r = this.r, k = this.k, s = this.film[0], H = this.hands; if (t > this.wake && s && this.who !== 'none') {
      if (ODD[this.who]) { const { beat, straight } = ODD[this.who], tap = beat && t > this.loose; if (tap) this.loose = t + r.in(...beat); if (straight) { this.taps = (this.taps ?? 0) + tap; this.mail.push({ at: t, data: { v: [0, 1], n: this.taps, b: 1, t: 1 } }); return; } H.aim(0, t); if (tap) this.hit(t); }
      else if (s.done !== null) H.aim(undefined, t);
      else if (s.warm) this.play(t, s, g);
      else this.run(t, s, g, cam);
    }
    if (this.press !== null && t >= this.press) { this.press = null; this.hit(t); this.slip = r.n(0, k.spread); this.head.far += (1 - this.head.far) * .15; }
    for (const m of H.move(t, dt)) { const at = Math.max(this.heard, m.t + r.in(.015, .04)); this.heard = at; this.mail.push({ at, data: m.data }); }
  }
  hit(t) { this.hands.tap(t); this.head.did.push({ t, press: true }); this.sent.push(t); }
  // Разминка: бегает по площадке туда-сюда и прыгает
  play(t, s, g) {
    const r = this.r, home = g.course.start[0], u = g.course.gate.z - home.z; if (!this.goal || t > this.goal.till || Math.hypot(this.goal.x - s.x, this.goal.z - s.z) < 1) this.goal = { x: r.in(-4, 4), z: home.z + r.in(0, Math.max(2, u - 1.5)), till: t + r.in(1.2, 2.6) };
    this.steer(t, Math.atan2(this.goal.x - s.x, this.goal.z - s.z), s, g); if (t > this.warmJump) { this.warmJump = t + r.in(.9, 2.6); this.hit(t); this.head.far += (1 - this.head.far) * .15; }
  }
  run(t, s, g, cam) {
    const k = this.k, r = this.r, H = this.head; H.did = H.did.filter(d => t - d.t < 1.2);
    if (s.out > 0 || s.held || s.roll > .1) { if (!this.lost && r.is(k.panic * .5)) this.hit(t + .05); this.lost = t + k.find; this.press = null; return; } // потерял себя: палец лежит, как лежал
    if (t < this.lost) return; this.lost = 0; for (const b of s.bumped) H.firm.add(b); for (const b of s.struck) H.seen.set(b, true);
    if (t < this.next || this.press !== null && this.press - t < .12) return; this.next = t + r.in(...k.every);
    const net = .027, know = this.eye + this.hand + k.trust * (this.tv + net), top = s.top, plan = H.think(s, know, net * k.trust, g.world, top);
    if (plan.w < 1.5) this.next = Math.min(this.next, Math.max(t + .1, t + plan.w)); this.steer(t, plan.a, s, g); this.press = plan.tau === null ? null : t + this.hand + plan.tau + this.slip;
    if (!plan.on && plan.bad && r.is(k.panic)) this.press = t + this.hand + .02; // летит мимо: жмёт ещё раз со страху
  }
  // Направление на земле → направление на экране → толчок пальца. Человек сравнивает, куда хотел и куда бежит на экране
  steer(t, a, s, g) {
    const { cam } = g, C = this.k; if (a === null || a === undefined) { this.hands.aim(null, t + this.hand); this.head.did.push({ t: t + this.hand, a: null }); return; }
    const on = (dx, dz) => { const p = cam.at(s.x, s.level, s.z), q = cam.at(s.x + dx, s.level, s.z + dz); return Math.atan2((q.x - p.x) * cam.aspect, p.row - q.row); };
    // Верит глазам, только когда бежит в полную силу и прошлый толчок уже виден. Отскочил или упёрся: рука помнит сама
    const want = on(Math.sin(a), Math.cos(a)), v = Math.hypot(s.vx, s.vz), ago = t - this.hands.pushed - this.tv - this.eye - (s.on ? .14 : .35), now = ago < 0 ? null : v > 5.5 ? on(s.vx / v, s.vz / v) : v < 1 && s.on && ago > .2 ? undefined : null;
    if (this.hands.aim(want, t + this.hand, now)) this.head.did.push({ t: t + this.hand + .05, a });
  }
}

/* ---------- забег в настоящей игре ---------- */
/**
 * who: кто играет, до четырёх из PEOPLE и ODD. seed: зерно, один и тот же забег повторяется. tv: опоздание телевизора, с. fps: кадров в секунду.
 * wheel: большой палец ходит вокруг середины, как на геймпаде; сам по себе так делает каждый четвёртый. limit: сколько секунд ждать конца. watch(t, race, люди): заглянуть в каждый кадр.
 * Ответ: { men: [{ who, time, place, falls, fell, hurt, … }], bots, log, time }
 */
export async function race({ who = ['usual'], seed = 1, tv, wheel, fps = 60, limit = 220, watch } = {}) {
  const r = dice(seed * 7919 + 17), log = [], men = [], gone = new Map(), lag = tv ?? r.in(.06, .13); let t = 0, over = false;
  const say = (what, o, v) => { if (what === 'end') over = true; log.push({ t, what, seat: o?.seat ?? null, z: o?.z, v }); const h = o && men[o.seat]; if (h?.o === o) hear(h, what, v, t, g); };
  const g = new Race(who.map((_, i) => `p${i}`), { random: dice(seed), say, aspect: 16 / 9 }), { heroes, cam, world, course, m } = g, dt = 1 / fps;
  for (const b of world.bodies) { b.far = b.r || Math.hypot(b.hx, b.hz); if (b.move) { let q = 0; for (let t = 0; t < 12; t += .2) { pose(b, t); q = Math.max(q, Math.hypot(Q.x - b.x, Q.z - b.z)); } b.far += q; } b.reach = b.far + 1; }
  who.forEach((w, i) => { const s = g.seat(`p${i}`); men[s.i] = Object.assign(new Human(w, dice(seed * 104729 + i * 31 + 7), { tv: lag, wheel }), { o: heroes[s.i], id: `p${i}`, seat: s.i, bumped: [], struck: [], got: score(w), n: 0 }); });
  const list = men.filter(Boolean); for (let n = 0; !over && t < limit; n++) {
    t = n * dt; for (const h of list) while (h.mail.length && h.mail[0].at <= t) g.hear(h.id, h.mail.shift().data);
    g.step(dt, 16 / 9); for (const b of world.bodies) if (b.gone && !gone.has(b)) gone.set(b, t); const warm = m.phase === 'warm', away = new Set(gone.keys());
    for (const h of list) {
      const o = h.o; let top = o.z + 40; for (let z = o.z + 2; z < o.z + 40; z += .5) if (cam.at(o.x, o.level, z).row < .05) { top = z; break; }
      h.show({ t: world.t, x: o.x, y: o.y, z: o.z, vx: o.vx, vy: o.vy, vz: o.vz, on: !!o.on, leapt: o.leapt, eta: o.eta, level: o.level, roll: o.roll, out: o.out, held: !!o.held, done: o.done, go: Math.hypot(o.vx, o.vz) > 1 ? Math.atan2(o.vx, o.vz) : null, warm, top, gone: away, bumped: h.bumped.slice(), struck: h.struck.slice() });
      measure(h, g, dt, t, top); h.live(t, dt, g, cam, o);
    } watch?.(t, g, list);
  }
  const at = i => m.order.indexOf(i) + 1; for (const h of list) { const s = m.seats[h.seat]; Object.assign(h.got, { time: s.time, place: at(s.i), falls: h.o.falls, left: Math.max(0, course.finish.z - h.o.z), tv: lag, wheel: h.hands.wheel, went: h.hands.went, presses: h.sent.length }); }
  return { men: list.map(h => h.got), bots: m.seats.filter(s => s.id === null).map(s => ({ time: s.time, place: at(s.i), falls: heroes[s.i].falls })), log, time: t, over };
}

/* ---------- что запоминаем ---------- */
const score = who => ({ who, fell: [], hurt: [], walls: 0, asked: 0, eaten: 0, jumps: 0, lifts: 0, bend: [], stuck: 0, stuckAt: [], cup: 0, cups: 0, longest: 0, air: 0, airLost: 0, cost: [], seen: 0, all: 0, small: 1, blind: [], ahead: [], row: [], near: [] });
const spot = (g, z) => g.course.places.find(p => z >= p.z0 && z < p.z1)?.name ?? 'разминка';
function hear(h, what, v, t, g) {
  const q = h.got, o = h.o; if (what === 'jump' || what === 'lift') { q[`${what}s`]++; h.answer = t; } if (what === 'spring') h.answer = t; if (g.m.phase === 'warm') return;
  if (what === 'fall') { q.fell.push({ t, place: spot(g, o.z), z: +o.z.toFixed(1), mark: o.mark, late: h.sent.length ? +(t - h.sent.at(-1)).toFixed(2) : null }); h.down ??= { t: h.lastOn ?? t, how: 'fall' }; }
  if (what === 'knock') { q.hurt.push({ t, place: spot(g, o.z), role: v?.role ?? '?', id: v?.id, z: +o.z.toFixed(1) }); if (v) h.struck.push(v); h.down ??= { t, how: 'knock' }; }
  if (what === 'wall') { q.walls++; if (v) h.bumped.push(v); }
}
function measure(h, g, dt, t, top) {
  const q = h.got, o = h.o, k = g.sticks[h.seat]; if (o.done !== null || g.m.phase === 'warm') return;
  // Касание: сколько из них не дали ничего. Катится, падает, в стаканчике: не считаем
  if (k.n !== h.count) { if (h.count !== undefined) { const free = o.roll <= 0 && o.out <= 0 && !o.held; if (free && h.ground) { q.asked++; h.wait = { t }; } else if (free) h.early = t; } h.count = k.n; }
  if (o.on && !h.ground && h.early) { q.air++; if (h.answer < h.early) q.airLost++; h.early = null; } // коснулся в воздухе и приземлился, а прыжка нет
  h.ground = !!o.on; if (o.on) h.lastOn = t;
  if (h.wait) { if (o.roll > 0 || o.out > 0 || o.held) { q.asked--; h.wait = null; } else if (h.answer >= h.wait.t) h.wait = null; else if (t - h.wait.t > .35) { q.eaten++; h.wait = null; } }
  // Упал или сбили: через сколько снова бежит в полную силу
  if (h.down && o.out <= 0 && o.roll <= 0 && !o.held && o.on && Math.hypot(o.vx, o.vz) > 4) { q.cost.push([h.down.how, +(t - h.down.t).toFixed(2)]); h.down = null; }
  if (o.held) { q.cup += dt; h.inCup = (h.inCup || 0) + dt; if (h.inCup === dt) q.cups++; q.longest = Math.max(q.longest, h.inCup); } else h.inCup = 0;
  // Где на экране, мелкий ли, сколько видно вперёд
  if (o.out <= 0 && !o.held && o.y > o.level - .6) { const p = g.cam.at(o.x, o.y, o.z); q.all++; if (p.x > .02 && p.x < .98 && p.row > .06 && p.row < 1) { q.seen++; q.small = Math.min(q.small, p.size); if (h.dark > .1) q.blind.push(+h.dark.toFixed(2)); h.dark = 0; } else h.dark = (h.dark ?? 0) + dt; // сколько подряд себя не видел
    if (++h.n % 6 === 0) { q.ahead.push(+((top - o.z) / RUN).toFixed(2)); q.row.push(+p.row.toFixed(2)); q.near.push(g.heroes.filter(b => { if (b === o || b.out > 0 || b.held) return false; const c = g.cam.at(b.x, b.y, b.z); return c.x > 0 && c.x < 1 && c.row > 0 && c.row < 1; }).length); } }
  // Палец против бега на экране
  const f = Math.hypot(k.x, k.up), v = Math.hypot(o.vx, o.vz); if (f > .3 && v > 3 && o.on && o.roll <= 0) { const a = Math.atan2(k.x, k.up); if (Math.abs(bend(a - (h.wasA ?? a))) < .02) h.calm = (h.calm ?? 0) + dt; else h.calm = 0; h.wasA = a; if (h.calm > .12) { const p = g.cam.at(o.x, o.y, o.z), e = g.cam.at(o.x + o.vx / v, o.y, o.z + o.vz / v); q.bend.push(Math.abs(bend(Math.atan2((e.x - p.x) * g.cam.aspect, p.row - e.row) - a)) / D); } }
  // Топчется на месте, хотя палец ведёт
  h.best ??= { z: o.z, t }; if (o.z > h.best.z + 1.5 || o.held) h.best = { z: Math.max(o.z, h.best.z), t }; else if (o.z < h.best.z - 6) h.best = { z: o.z, t }; const still = t - h.best.t; if (still > q.stuck) { q.stuck = still; q.stuckZ = +o.z.toFixed(1); } if (still > 6 && h.toldAt !== h.best.t) { h.toldAt = h.best.t; q.stuckAt.push({ z: +o.z.toFixed(1), x: +o.x.toFixed(1), place: spot(g, o.z), t: +t.toFixed(1) }); }
}

if (process.argv[1] === import.meta.filename) {
  const who = process.argv[2] ?? 'first', seed = Number(process.argv[3] ?? 1), marks = []; let last = '';
  const res = await race({ who: who.split(','), seed, watch(t, g, men) { const p = spot(g, men[0].o.z); if (p !== last && g.m.phase !== 'warm') { marks.push(`${(t - (g.m.gate ?? t)).toFixed(1)} с ${p}`); last = p; } } });
  console.log(marks.join(' → ')); for (const q of res.men) { const { bend, ahead, row, near, went, ...o } = q; console.log(o); } console.log('боты:', res.bots.map(b => `${b.place}: ${b.time?.toFixed(1) ?? 'не дошёл'} (падал ${b.falls})`).join(', '));
}
