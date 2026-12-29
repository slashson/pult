// Боты: характеры, голова одного бота и распорядитель толпы. Вход у бота тот же, что у человека: палец бега и касание прыжка.
// Трассу он знает из подсказок way и самих тел, поэтому новое место с теми же подсказками пройдёт без новых строк здесь.
import { FEEL, H, R, press, put } from './sim.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
const dice = seed => { let a = seed * 2654435761 >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// Характеры. run: насколько отклоняет стик. lead: откуда прыгает, 0 у самого края, 1 как можно раньше, spread разброс.
// slip: как часто ошибается на месте. care: запас перед бочонком, с. react: заминка, с. stare: как часто засматривается. hop: лишних прыжков в секунду. herd: тянет к другим или прочь
export const KINDS = {
  hurry: { run: 1, lead: .7, spread: .22, slip: .15, care: .02, react: .12, stare: .05, hop: .2, herd: -.3 },
  timid: { run: .95, lead: .4, spread: .14, slip: .06, care: .2, react: .34, stare: .22, hop: .03, herd: -.6 },
  star: { run: 1, lead: .2, spread: .1, slip: .07, care: .08, react: .16, stare: .04, hop: .14, herd: 0 },
  tail: { run: .98, lead: .5, spread: .2, slip: .11, care: .12, react: .26, stare: .12, hop: .08, herd: .8 },
};
// Кто где бежит: метров впереди первого из людей и позади последнего
export const PACE = {
  ahead: [3.5, 6.5, 9.5, 12.5], behind: [-1.5, -3, -4.5, -6, -7.5, -9],
  crowd: [3.5, 1.8], par: [.64, .84],                           // сколько ботов впереди у того, кто еле бежит, и у того, кто хорош: место должно зависеть от человека. par: какая доля от бега без остановок
  band: 12, slow: 1.2, spare: 3, swap: [6, 10], honest: 25, // на сколько метров растянуто старание, за сколько секунд меняется, запас поводка, как часто двое меняются местами, последние метры без поводка
  last: 50, nerves: 1.7, tired: .62,                          // на последних метрах устают и волнуются: старание не выше tired, ошибок больше во столько раз. Финиш решает человек
  jog: .74, wait: 3.5,                                      // убежал вперёд: трусит с такой силой и ждёт перед местом не дольше
};
const CAST = ['star', 'hurry', 'tail', 'timid', 'hurry', 'tail', 'timid'];

/* ---------- прыжок и удары ---------- */
const peak = () => FEEL.jump ** 2 / 2 / FEEL.rise, up = () => FEEL.jump / FEEL.rise;
const flight = (dy = 0) => up() + Math.sqrt(2 * Math.max(0, peak() - dy) / FEEL.fall); // через сколько секунд сядет на dy выше
const hop = q => { const t = q - up(); return Math.max(0, peak() - (t < 0 ? FEEL.rise : FEEL.fall) * t * t / 2); };
const fallTime = (o, y) => { const vy = o.vy, top = vy > 0 ? o.y + vy * vy / 2 / FEEL.rise : o.y, v0 = Math.min(0, vy); return Math.max(0, vy) / FEEL.rise + (Math.sqrt(v0 * v0 + 2 * FEEL.fall * Math.max(0, top - y)) + v0) / FEEL.fall; };
const P = { x: 0, y: 0, z: 0, a: 0 };
const at = (b, t) => { P.x = b.x; P.y = b.y; P.z = b.z; P.a = b.a; if (b.move) b.move(t, P); return P; };
// Сколько в плане от точки до края тела в миг t, внутри меньше нуля
function edge(b, x, z, t) {
  at(b, t); const dx = x - P.x, dz = z - P.z; if (b.r) return Math.hypot(dx, dz) - b.r;
  const c = Math.cos(P.a), s = Math.sin(P.a), qx = Math.abs(dx * c + dz * s) - b.hx, qz = Math.abs(dz * c - dx * s) - b.hz; return qx > 0 && qz > 0 ? Math.hypot(qx, qz) : Math.max(qx, qz);
}
const slim = () => FEEL.slim ?? .32, tuck = () => FEEL.tuck ?? .25;
// Заденет ли тело того, чьи подошвы в этот миг в x, y, z
function hurts(b, x, y, z, t, pad, air) {
  const d = Math.max(0, edge(b, x, z, t) + (b.kind === 'ball' ? b.r : 0) - slim() - pad);
  if (b.kind === 'ball') { const dy = P.y - clamp(P.y, y, y + H); return d * d + dy * dy < b.r * b.r; }
  return d <= 0 && y + (air ? tuck() : 0) < P.y && y + H > P.y - b.h;
}

/* ---------- подсказки трассы: полосы, прыжки, ожидания, удары ---------- */
const NOFLOOR = new Set(['hub', 'guy', 'spring', 'ditch']); // а тонкое (карты, ворота, забор) и так только стена
// Самый широкий сплошной кусок неподвижного пола на линии z: [x0, x1, y] или null
function floorAt(floors, z) {
  const parts = [];
  for (const b of floors) {
    const dz = z - b.z; let a = -99, c = 99;
    if (b.r) { if (Math.abs(dz) >= b.r) continue; c = Math.sqrt(b.r ** 2 - dz ** 2); a = -c; }
    else { const cs = Math.cos(b.a), sn = Math.sin(b.a); for (const [k, m, h] of [[cs, dz * sn, b.hx], [-sn, dz * cs, b.hz]]) { if (Math.abs(k) < 1e-6) { if (Math.abs(m) > h) c = -99; continue; } const p = (-h - m) / k, q = (h - m) / k; a = Math.max(a, Math.min(p, q)); c = Math.min(c, Math.max(p, q)); } }
    if (c > a) parts.push([b.x + a, b.x + c, b.y]);
  }
  parts.sort((p, q) => p[0] - q[0]); let best = null, now = null;
  for (const p of parts) { if (now && p[0] <= now[1] + .05) { now[1] = Math.max(now[1], p[1]); now[2] = Math.max(now[2], p[2]); } else now = [...p]; if (!best || now[1] - now[0] > best[1] - best[0]) best = now; }
  return best;
}
// Полоса: где её середина в миг t и полширины. У едущих середина едет
const still = (x0, x1, more) => ({ half: (x1 - x0) / 2, x: (x0 + x1) / 2, mid: null, ...more }), mid = (l, t) => l.mid ? l.mid(t) : l.x;
export function read(course) {
  const by = new Map(course.bodies.map(b => [b.id, b])), all = ids => (ids ?? []).map(id => by.get(id)).filter(Boolean), floors = course.bodies.filter(b => !b.hit && !b.move && !b.thin && !NOFLOOR.has(b.role)), line = z => floorAt(floors, z);
  const places = course.way.map((w, i) => {
    const p = { i, do: w.do, z: w.z, z0: w.z, z1: w.z + .3, stop: w.z - .7, lanes: [], bad: [] }, a = line(w.z - .8) ?? [-5, 5, 0], lane = (x0, x1, more) => p.lanes.push(still(x0, x1, more));
    const meet = q => q ? [Math.max(a[0], q[0]), Math.min(a[1], q[1])] : a, reach = b => b.r || Math.max(b.hx, b.hz);
    if (w.do === 'jump') { lane(...meet(line(w.z + w.gap + 1)), { gap: w.gap, rise: 0 }); if (w.bridge) lane(w.bridge[0], w.bridge[1], { bridge: true }); p.z1 = w.z + w.gap; }
    else if (w.do === 'up') { lane(...meet(line(w.z + 1)), { gap: 0, rise: w.rise }); p.z1 = w.z + .2; }
    else if (w.do === 'card') { for (const b of all(w.ids)) lane(b.x - b.hx, b.x + b.hx, { card: b }); p.z0 = w.z - .6; p.z1 = w.z + .6; }
    else if (w.do === 'arm') { const hub = course.bodies.find(b => b.role === 'hub' && Math.abs(b.z - w.z) < 1), r = (hub?.r ?? 0) + .4; for (const s of [-1, 1]) lane(Math.min(s * r, s * (r + 3)), Math.max(s * r, s * (r + 3)), { easy: s === w.easy }); p.z0 = w.z - w.r; p.stop = p.z0 - .4; p.turn = true; p.z1 = w.z + w.r - .6; }
    else if (w.do === 'slip') { const men = all(w.ids).sort((q, u) => q.x - u.x); for (let n = 1; n < men.length; n++) { const q = men[n - 1], u = men[n]; p.lanes.push({ half: (u.x - u.hx - q.x - q.hx) / 2, x: 0, mid: t => (at(q, t).x + at(u, t).x) / 2 }); } p.z0 = w.z - .5; p.z1 = w.z + .9; }
    else if (w.do === 'ride') { for (const b of all(w.ids)) p.lanes.push({ half: b.r || b.hx, x: b.x, mid: b.move ? t => at(b, t).x : null, raft: b }); p.z1 = w.to; }
    else if (w.do === 'ball' && by.has(w.id)) { const b = by.get(w.id), left = w.free[0] + w.free[1] < 0; lane(w.free[0], w.free[1], { easy: true }); lane(left ? w.free[1] : a[0] + 1, left ? a[1] - 1 : w.free[0], { risky: true }); p.z0 = w.z - b.r - .5; p.stop = p.z0 - .5; p.z1 = w.z + b.r + .4; }
    else if (w.do === 'fly') { lane(a[0] + 1, a[1] - 1); p.fly = true; p.z1 = w.z + .4; }
    if (!p.lanes.length) lane(a[0], a[1]); // незнакомая или неполная подсказка: просто бежит
    p.bad = course.bodies.filter(b => b.hit && b.z + reach(b) > p.z0 - 1 && b.z - reach(b) < p.z1 + 1);
    return p;
  });
  return { places, line };
}

/* ---------- голова одного бота ---------- */
class Bot {
  e = .6; lead = 0; leash = 99; role = 0; last = false;             // старание, на сколько метров впереди людей, где поводок, своё место в поезде. Их ведёт Crowd
  n = 0; t = 0; shakes = 0; carried = 0; waits = 0;
  #plans = new Map(); #fails = []; #land = null; #far = -99; #since = 0; #tries = 0; #down = false; #quick = .2; #hopAt = 0; #goal = null;
  constructor(kind, seed, u) { this.kind = kind; this.k = KINDS[kind]; this.rnd = dice(seed); this.u = u; this.sway = this.rnd() * 6; this.late = .12 + this.rnd() * .5; }
  #noise() { return (this.rnd() + this.rnd() + this.rnd() - 1.5) * 1.15; }
  #line() { return clamp(this.u + .3 * Math.sin(this.t * .7 + this.sway), -1, 1); }

  // Решения на одно место: полоса, откуда прыгнет, ошибётся ли, засмотрится ли. Принимает один раз, метров за девять
  #plan(p, me, W) {
    const ready = this.#plans.get(p.i); if (ready) return ready;
    const { k, rnd, e } = this, again = this.#fails[p.i] ?? 0, over = this.lead > this.leash;
    const L = { p, lane: null, slip: rnd() < (over ? .6 : k.slip * (this.last ? PACE.nerves : mix(2.6, .1, clamp(e * 1.3))) * [1, .35, 0][Math.min(2, again)]), late: rnd() < .5, back: rnd() * 1.1, go: false, since: 0, ready: 0, next: 0, lead: null, off: rnd() < .5 ? -1 : 1,
      stubborn: rnd() < .25 - k.herd * .3, stare: !this.last && rnd() < k.stare * mix(2.2, .1, clamp(e * 1.3)) ? .4 + rnd() * .9 : 0 };
    this.#plans.set(p.i, L); this.#choose(L, me, W); return L;
  }
  // Полоса дешевле всех: ближе к своей дорожке, свободнее, без человека, безопасная, карта уже упала
  #choose(L, me, W, not) {
    const { p } = L, half = 5, own = this.u * half, when = W.t + Math.max(0, p.z0 - me.z) / FEEL.run; let low = Infinity, best = p.lanes[0];
    for (const l of p.lanes) {
      const x = mid(l, when), room = Math.max(0, l.half - .7), near = (to, k) => Math.max(0, Math.abs(to - x) - room) * k; let cost = near(own, .22) + near(me.x, .2) + this.rnd() * .5 - (l === L.lane ? .5 : 0) + (l === not ? 9 : 0);
      if (l.card) cost += l.card.gone ? L.stubborn || L.slip ? .3 : -1.8 : W.firm.has(l.card) ? 50 : L.slip ? -.6 : .6;
      if (l.half < .7) cost += 9; if (l.easy) cost -= .3; if (l.bridge) cost += this.kind === 'timid' ? -1 : 1.2; if (l.raft && !l.mid) cost += this.kind === 'star' ? .2 : .9;
      if (p.do === 'ball') cost += this.#clear(p, x, me, W.t, FEEL.run * this.k.run, this.k.care) ? 0 : 4;
      for (const q of W.heroes) if (q !== me && q.done === null && !(q.out > 0) && Math.abs(q.x - x) < l.half + .3) { const way = q.z - me.z; if (q.man ? way > -3 && way < 8 : way > -.5 && way < 6) cost += (q.man ? 2 : .6 - this.k.herd * .6) * Math.min(1, 1.6 / l.half); }
      if (cost < low) { low = cost; best = l; }
    }
    L.lane = best; L.next = this.t + .35 + this.rnd() * .4;
  }
  // Через сколько секунд ударит, если бежать так же. leap: если прыгнуть прямо сейчас
  #strike(p, me, t, vx, vz, leap) { for (let q = .03; q < .9; q += .06) for (const b of p.bad) if (hurts(b, me.x + vx * q, me.y + (leap ? hop(q) : 0), me.z + vz * q, t + q, .06, leap)) return q; return 9; }
  // Пробежит ли опасный кусок, если пойдёт сейчас. slack: запас, с
  #clear(p, x, me, t, v, slack) { for (let z = p.z0; z <= p.z1; z += .3) { const at = t + Math.max(0, z - me.z) / v; for (const b of p.bad) if (hurts(b, x, me.y, z, at, .1) || slack && (hurts(b, x, me.y, z, at - slack, .1) || hurts(b, x, me.y, z, at + slack, .1))) return false; } return true; }
  #leap(me, land) { press(me); this.#land = land; }

  think(me, dt, W) {
    const { places, line, heroes, t } = W, { k, rnd, e } = this, run = FEEL.run; this.t += dt; me.ix = me.iz = 0; if (me.held) return;
    if (me.roll > 0 || me.out > 0) { // упал или катится: планы заново, а место, где упал, запомнил
      if (!this.#down) { this.#down = true; this.#fails[this.n] = (this.#fails[this.n] ?? 0) + 1; this.#plans.clear(); this.#land = null; this.#far = -99; this.#since = 0; } return;
    }
    this.#down = false; while (this.n > 0 && me.z < places[this.n - 1].z1) this.n--; while (places[this.n] && me.z >= places[this.n].z1) this.n++;
    const p = places[this.n], q = places[this.n + 1], A = p && p.z0 - me.z < 10 ? this.#plan(p, me, W) : null, B = A && q && q.z0 - me.z < 9 ? this.#plan(q, me, W) : null;
    for (const L of [A, B]) if (L && this.t > L.next && L.p.lanes.length > 1 && me.on && me.z < L.p.z0 - .4 || L?.lane.card && W.firm.has(L.lane.card)) this.#choose(L, me, W);

    // Куда: к своей полосе ближайшего места, а в пустоте по своей дорожке
    const G = A && !(A.p.turn && me.z > A.p.z + 1) ? A : B, raft = G?.lane.raft, onto = raft && me.z < raft.z - .3 && me.on !== raft, gate = G ? G.p.z0 - me.z : 9;
    const seat = L => { const l = L.lane, room = Math.max(0, l.half - .75); return mid(l, t + (l.raft ? (onto ? Math.max(0, gate) / run + flight() : 0) : Math.max(0, L.p.z - me.z) / run)) + (l.raft ? .4 : 1) * this.#line() * room; };
    const here = line(me.z + 1.5) ?? line(me.z) ?? [-5, 5], wide = [here[0] + .8, here[1] - .8]; let to = G ? seat(G) : mix(wide[0], wide[1], (this.#line() + 1) / 2);
    let a = k.run * mix(PACE.jog, 1, Math.min(1, e * 1.4)) * (1 + .04 * Math.sin(this.t * 1.1 + this.sway * 2));

    // Других обходит, человеку уступает: ни перед ним, ни вплотную за ним, там закрыл бы его от зрителя
    let side = 0; const tight = G && G.lane.half < 1.3 && gate < 3;
    for (const o of heroes) {
      if (o === me || o.out > 0 || o.held || Math.abs(o.y - me.y) > 1.5) continue; const ax = o.x - me.x, az = o.z - me.z, reach = o.man ? 1.35 : 1.05; if (Math.abs(ax) >= reach) continue;
      const block = az > 0 && az < (o.man ? 3 : 2) && (o.vz < me.vz + .3 || az < 1.2), chased = o.man && az <= 0 && az > -4 && o.vz > me.vz - .5; if (!block && !chased) continue;
      if (tight) { if (o.man && az > 0 && az < 1.5) a = Math.min(a, Math.max(.1, o.vz / run - .1)); if (chased) a = Math.max(a, 1); continue; }
      side += (Math.abs(ax) > .05 ? -Math.sign(ax) : Math.sign(this.u) || 1) * (reach - Math.abs(ax)) * (o.man ? 1.6 : 1.1);
    }
    if (side) to = clamp(me.x + clamp(side, -1.6, 1.6), wide[0], wide[1]);
    let dx = to - me.x, ahead = gate > .3 ? Math.max(gate - .5, G && Math.abs(dx) > G.lane.half - .25 ? 0 : 1.4) : 2.2; if (side) ahead = Math.min(ahead, 2.4);
    let long = Math.hypot(dx, ahead) || 1, x = dx / long, z = ahead / long;

    // В воздухе целится в место посадки
    if (!me.on) {
      const l = this.#land; if (l?.stay > this.t) return; if (l?.raft) { const left = Math.max(.06, fallTime(me, l.y)); at(l.raft, t + left); x = (P.x + l.dx - me.x) / left / run; z = (P.z + l.dz - me.z) / left / run; long = Math.max(1, Math.hypot(x, z)); me.ix = x / long; me.iz = z / long; return; }
      me.ix = x * a; me.iz = Math.max(.3, z) * a; return;
    }

    // Постоять перед местом: бочонок не пропускает, засмотрелся или убежал от людей слишком далеко
    if (A && !A.go && me.z > A.p.stop - A.back - 1.1 && me.z < A.p.z0) {
      if (!A.since) A.since = this.t; const stood = this.t - A.since, stop = A.p.stop - A.back, behind = heroes.some(o => o.man && o.z < me.z + .5 && o.z > me.z - 3.5 && Math.abs(o.x - me.x) < 1.3 && o.vz > 1); let hold = null;
      if (this.lead > this.leash && stood < Math.min(6, PACE.wait + (this.lead - this.leash) * .2) && !behind) hold = 'leash'; else if (stood < A.stare && !behind) hold = 'stare';
      else if (A.p.do === 'ball' && stood < 6 && !(A.slip && stood > .9) && !this.#clear(A.p, (to + me.x) / 2, me, t, run * a, Math.max(0, k.care - stood * .06))) hold = 'shut';
      if (!hold) { if (stood > .3 && !A.ready) A.ready = this.t + k.react * (.6 + rnd() * .8); if (this.t >= A.ready) A.go = true; else hold = 'shut'; } else A.ready = 0;
      if (hold) {
        this.waits += dt; const left = stop - me.z, quiet = Math.abs(left) < .35; me.iz = quiet ? 0 : clamp(left / .7, -.5, 1); me.ix = clamp((to - me.x) * .8, -.6, .6) * (quiet && hold !== 'shut' ? 0 : 1); if (quiet && hold !== 'shut') this.#idle(me, heroes); this.#since = 0; return;
      }
    }

    // Прыжок с края. Откуда именно, решил заранее, и ошибку тоже
    for (const L of [A, B]) {
      if (!L) continue; const l = L.lane, v = run * a;
      if (l.raft) {
        const b = l.raft, T = flight(), w2 = b.r || b.hx, deep = c => b.r ? Math.sqrt(Math.max(0, b.r ** 2 - c * c)) : b.hz;
        if (me.on === b) { if (me.z >= b.z + deep(me.x - b.x) - .55 && me.vz > run * .4) this.#leap(me, null); }
        else if (me.z > L.p.z - (L.lead ??= .3 + rnd() * .8)) { // садится не в середину, а куда долетает, и туда, где площадка тогда будет
          at(b, t + T); const { x: cx, y: cy, z: cz } = P, tx = clamp(me.x, cx - w2 * .45, cx + w2 * .45), h = deep(tx - cx), lz = Math.min(cz - h * .1, me.z + run * T * .92), miss = L.slip ? L.off * (w2 + .9) : 0;
          if (lz > cz - h + .3 && Math.hypot(tx - me.x, lz - me.z) < run * T * .96) this.#leap(me, { raft: b, dx: tx - cx + miss, dz: lz - cz, y: cy });
          else { z = Math.min(z, (L.p.z - .15 - me.z) * 3); x = clamp((tx - me.x) * 1.5, -1, 1); }
        }
      } else if (l.gap !== undefined) {
        const D = v * flight(l.rise), wall = l.rise > FEEL.step, lo = wall ? R + .1 + v * (FEEL.jump - Math.sqrt(Math.max(0, FEEL.jump ** 2 - 2 * FEEL.rise * l.rise))) / FEEL.rise : .1, hi = Math.max(lo + .1, Math.min(lo + 2.4, D - l.gap - .15)), early = D - l.gap + 1.7 + L.back * .5;
        L.lead ??= L.slip ? wall ? .4 : L.late || early > D - .6 ? -9 : early : mix(lo, hi, clamp(k.lead + this.#noise() * k.spread, .05, .9));
        if (wall && L.slip && me.z > L.p.z - .7) { L.bump ??= this.t + .25 + rnd() * .5; if (this.t > L.bump) this.#leap(me, null); }
        else if (me.z >= L.p.z - L.lead && (me.vz > v * .6 || me.z > L.p.z - Math.max(.4, lo))) this.#leap(me, null);
      } else if (L.p.fly) { L.strong ??= rnd() < .4; if (L.strong && me.z > L.p.z - 1.6) { L.strong = false; this.#leap(me, null); } }
      else if (!L.p.bad.length) continue; break;
    }
    // Низкое летит навстречу: прыгает, когда вот-вот ударит. Не выйдет чисто: притормаживает
    for (const L of [A, B]) if (L?.p.bad.length && L.p.do !== 'ball' && !(me.tap > 0)) {
      const vx = x * a * run, vz = z * a * run, soon = this.#strike(L.p, me, t, vx, vz); if (soon > .5) { this.#quick = .14 + rnd() * .16; continue; }
      if (L.slip) { if (soon < .1) L.slip = false; continue; } if (soon > this.#quick) continue;
      if (this.#strike(L.p, me, t, vx, vz, true) > .85) this.#leap(me, null); else if (this.#strike(L.p, me, t, 0, 0) > soon + .1) a = 0; else this.#leap(me, null); break;
    }
    // Прыгает просто так, как все
    if (!(me.tap > 0) && gate > 7.5 && rnd() < k.hop * dt) this.#leap(me, null);

    // Не продвигается: другая полоса и прыжок. Не помогло три раза: перенесут
    if (me.z > this.#far + .5) { this.#far = me.z; this.#since = 0; this.#tries = 0; } else if ((this.#since += dt) > 2.5) {
      this.#since = 1; this.shakes++; if (++this.#tries > 3) { this.#tries = 0; this.#far = -99; this.carried++; W.carry(me); return; } this.u = rnd() * 2 - 1; for (const L of [A, B]) if (L) { this.#choose(L, me, W, L.lane); L.slip = false; } this.#leap(me, null);
    }
    me.ix = x * a; me.iz = z * a;
  }
  // Стоит и живёт: хвастун лицом к зрителю подпрыгивает, торопыга топчется, трусишка примеряется, хвостик глазеет на соседа
  #idle(me, heroes) {
    const t = this.t; if (t > this.#hopAt) { this.#hopAt = t + .75 + this.rnd() * .5; if (this.kind === 'star' || this.kind === 'hurry' && this.rnd() < .5) this.#leap(me, { stay: this.t + .9 }); }
    if (this.kind === 'star') me.iz = Math.sin(t * 2) < -.9 ? -.2 : 0; else if (this.kind === 'hurry') me.ix = Math.sin(t * 9) * .25; else if (this.kind === 'timid') me.iz = Math.sin(t * 5) * .22; else { const q = heroes.find(q => q !== me && Math.hypot(q.x - me.x, q.z - me.z) < 5); if (q) { const d = Math.hypot(q.x - me.x, q.z - me.z) || 1, s = Math.sin(t * 2) > .8 ? .15 : 0; me.ix = (q.x - me.x) / d * s; me.iz = (q.z - me.z) / d * s; } }
  }
  // Разминка: бегает туда-сюда, подпрыгивает и собирается у ворот. Дальше канавы, стенки и людей не лезет
  warm(me, dt, W) {
    this.t += dt; me.ix = me.iz = 0; if (this.t < this.late || me.roll > 0 || me.out > 0 || me.held) return;
    const near = W.left === undefined ? this.t > 2.4 + this.late * 3 : W.left !== null && W.left < 1.8 + this.late * 2;
    if (!this.#goal || this.t > this.#goal.till || near && !this.#goal.near) { this.#goal = { near, x: near ? clamp(this.u * 5.6 + this.rnd() - .5, -5.8, 5.8) : (this.rnd() * 2 - 1) * 5.6, z: near ? -.9 - this.rnd() * 1.8 : -18 + this.rnd() * 10, till: this.t + 1 + this.rnd() * 1.6 }; }
    const g = this.#goal, dx = g.x - me.x, dz = g.z - me.z, d = Math.hypot(dx, dz); if (d < .5) { if (this.rnd() < this.k.hop * 3 * dt) press(me); this.#idle(me, W.heroes); return; }
    me.ix = dx / d * .9; me.iz = dz / d * .9; for (const o of W.heroes) if (o.man && Math.hypot(o.x - me.x, o.z - me.z) < 1.6) { me.ix += (me.x - o.x) * .7; me.iz += Math.max(0, me.z - o.z) * .3; }
    if (me.on && W.wall(me, me.ix, me.iz)) press(me);
  }
  // Дошёл: отбегает на своё место за чертой и радуется
  cheer(me, dt, finish) {
    this.t += dt; const x = this.u * 6, z = finish.z + 4 + (this.sway % 3) * 1.6, dx = x - me.x, dz = z - me.z, d = Math.hypot(dx, dz); me.ix = me.iz = 0; if (d > .6) { const k = Math.min(1, d) / d; me.ix = dx * k; me.iz = dz * k; } else { if (me.fz > -.5) me.iz = -.1; if (me.on && this.t > this.#hopAt) { this.#hopAt = this.t + .8 + this.rnd() * 1.4; press(me); } }
  }
}

/* ---------- распорядитель ---------- */
// Держит ботов рядом с людьми: каждому своё место в поезде, метров впереди или позади. Скорость и физику не трогает, меняет только старание
export class Crowd {
  left = undefined; // сколько секунд до ворот, null: ещё не решено. Не сказали: собираются у ворот сами секунде к четвёртой
  clock = 0; #bots = new Map(); #firm = new Set(); #next = 6;
  constructor(course, seed = 1) { this.course = course; Object.assign(this, read(course)); this.seed = Math.floor(seed) % 1e6 + 1; this.rnd = dice(this.seed); this.solid = course.bodies.filter(b => !b.hit && !b.move && !b.thin && b.z - b.hz - b.r < 1); }
  // Бот любого места: человек ушёл, и героя с этой же точки ведёт новый
  bot(o, i) { let b = this.#bots.get(o); if (!b) { const n = this.#bots.size; b = new Bot(CAST[n % CAST.length], this.seed * 31 + i * 7 + 1, clamp(-.95 + 1.9 * ((n * 3 + this.seed) % 7) / 6, -.95, .95)); this.#bots.set(o, b); this.#next = 0; } return b; }
  step(dt, w, heroes) {
    if (!(dt > 0)) return; const { course } = this, mine = []; heroes.forEach((o, i) => { if (o.man) { if (this.#bots.delete(o)) this.#next = 0; } else mine.push([o, this.bot(o, i)]); });
    const W = { places: this.places, line: this.line, heroes, t: w.t, firm: this.#firm, wall: this.#wall, left: this.left, carry: o => this.#carry(w, o) };
    if (!course.gate.gone) { for (const [o, b] of mine) b.warm(o, dt, W); return; }
    this.clock += dt; this.#pace(dt, mine, heroes); this.#cards(heroes);
    for (const [o, b] of mine) if (o.done !== null) b.cheer(o, dt, course.finish); else if (b.wait === undefined || (b.wait -= dt) <= 0) { b.wait ??= b.late; if (b.wait <= 0) b.think(o, dt, W); }
  }
  #pace(dt, mine, heroes) {
    const { ahead, behind, crowd, par, band, slow, spare, swap, honest } = PACE, { rnd } = this, men = heroes.filter(o => o.man && o.done === null && !o.held), run = mine.filter(([o]) => o.done === null), n = run.length;
    if ((this.#next -= dt) <= 0) { // места раздаём по тому, кто где бежит, и меняем двух соседей
      this.#next = mix(...swap, rnd()); const top = Math.max(0, ...men.map(o => o.z)), good = this.clock < 8 ? .5 : clamp((top / FEEL.run / this.clock - par[0]) / (par[1] - par[0])), front = Math.round(mix(...crowd, good) * n / 7), roles = [...ahead.slice(0, front).reverse(), ...behind.slice(0, n - front)], order = [...run].sort((a, b) => b[0].z - a[0].z), i = Math.floor(rnd() * (n - 1)); if (order[i + 1]) [order[i], order[i + 1]] = [order[i + 1], order[i]]; order.forEach(([, b], j) => { b.role = roles[j] ?? -4; });
    }
    if (!men.length) { for (const [, b] of mine) { b.e += (.9 - b.e) * Math.min(1, dt); b.lead = 0; b.leash = 99; } return; }
    const first = Math.max(...men.map(o => o.z)), last = Math.min(...men.map(o => o.z));
    for (const [o, b] of run) { const left = this.course.finish.z - o.z, want = clamp((b.role > 0 ? .7 : .55) + ((b.role > 0 ? first : last) + b.role - o.z) / band), to = left < PACE.last ? Math.min(PACE.tired, left < honest && b.role > 0 ? 1 : want) : want; b.e += clamp(to - b.e, -dt / slow, dt / slow); b.last = left < PACE.last; b.lead = o.z - first; b.leash = left < honest && b.role > 0 ? 99 : b.role + spare; }
  }
  // Кто-то упёрся в карту, а она стоит: тяжёлая, и это видели все
  #cards(heroes) { for (const p of this.places) if (p.do === 'card') for (const o of heroes) if (Math.abs(o.z - p.z) < 1.2 && o.y < 2) for (const { card } of p.lanes) if (!card.gone && !this.#firm.has(card) && Math.abs(o.x - card.x) < card.hx + .1 && edge(card, o.x, o.z, 0) < R + .08) { const k = this.touch ??= new Map(), v = (k.get(card) ?? 0) + 1; k.set(card, v); if (v > 4) this.#firm.add(card); } }
  // Впереди ступенька, канава или край: пора прыгать
  #wall = (o, x, z) => { const d = Math.hypot(x, z) || 1, px = o.x + x / d * .9, pz = o.z + z / d * .9; let y = -9; for (const b of this.solid) if (edge(b, px, pz, 0) < 0 && b.y > y) y = b.y; return y > o.y + .35 && y < o.y + 1.5 || y < o.y - .3; };
  #carry(w, o) { const m = this.course.marks.find(m => m.z > o.z + .5) ?? this.course.marks.at(-1); put(w, o, { x: clamp(o.x, m.x0, m.x1), y: m.y, z: m.z }); }
}
