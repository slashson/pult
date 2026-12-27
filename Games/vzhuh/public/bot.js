// Водитель-компьютер. Раз в несколько мгновений выбирает, где ехать, потом рулит туда. Правила для него те же, что для людей:
// руль, занос, свайпы, срезки, полёт. Дебаффы он сбивает сам (rules.js, #ridTime). Слабый видит позже, рука дрожит, срезает хуже, реже заносит и дольше думает над предметом.
import { KART, DRIFT, SLIDE, FLY, START, ITEMS, TRICK, SHOVE } from './numbers.js';
import { random, TUBE } from './track.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), LANES = [-.95, -.78, -.6, -.42, -.2, 0, .2, .42, .6, .78, .95];

export class Driver {
  #t = 0; #aim = 0; #next = 0; #error = 0; #sway = 0; #x = 0; #drift = false; #since = 9; #turn = 0; #dare = true; #item = null; #held = 0; #patience = 1; #goal = 1; #pressAt; #hand = new Float32Array(48); #n = 0; #flips = 0; #flew = false; #push = 0; #fork = 0; #take = false; #on = 0; #ring = null; #want = false; #careful = false; // fork: перед какой срезкой уже решил, take: едет ли на неё; ring: кольцо впереди, want: целится ли в него; careful: впереди что-то стоит на дороге
  // love: как часто заносит, gain: насколько резко правит, delay: на сколько секунд рука отстаёт от глаз. cuts: как часто сворачивает на срезку (число или по срезкам: { 1: .5, 2: 0 }). auto: занос включается сам, как у человека. Человеку-образцу в проверке задаём отдельно
  constructor({ skill = .5, seed = 1, love, gain, delay, cuts, auto = false } = {}) {
    this.auto = auto; this.wide = 2.8;
    this.skill = skill = clamp(skill * 1.15 - .15); // внизу шкалы силы убывают быстрее
    this.gain = gain ?? 1.9 + 3.3 * skill; this.late = Math.min(47, Math.round((delay ?? .32 * (1 - skill) ** 1.5) * 120));
    this.rnd = random(seed); this.love = love ?? .12 + .86 * skill; this.cuts = cuts ?? .15 + .75 * skill;
    this.blink = .34 - .24 * skill;                 // как часто решает заново
    this.blur = 2.6 - 2.3 * skill;                  // на сколько метров ошибается местом
    this.noise = .3 - .26 * skill;                  // дрожь руки
    this.hand = 3 + 6 * skill;                      // как быстро поворачивает руль
    this.cut = .1 + .62 * skill;                    // насколько срезает повороты
    const r = this.rnd(); this.#pressAt = r < .15 + .75 * skill ? START.good[0] + .05 + this.rnd() * (START.good[1] - .12) : r < .8 ? -1 : START.good[1] + .3; // рывок со старта
  }

  think(k, race, dt) {
    const { rnd, skill } = this, { track } = race; this.#t += dt;
    if (race.phase === 'lights') return { x: 0, drift: this.#pressAt > 0 && -race.time <= this.#pressAt, use: false };
    const root = Math.sqrt(dt);
    this.#error += -this.#error * .9 * dt + (rnd() - .5) * (this.blur + (k.jam > 0 ? 2.5 : 0)) * 4 * root; // в варенье видно хуже
    this.#sway += -this.#sway * 2.4 * dt + (rnd() - .5) * this.noise * 6 * root;
    // f: где он на той полосе, на которую едет. У развилки это уже может быть срезка, хотя карт ещё на главной
    const v = Math.max(14, k.v), f = this.#road(k, race), rate = race.track.lanes[f.lane].len / race.track.lanes[f.lane].own, tube = f.lane ? 0 : track.tube(f.s), roll = f.d * tube / TUBE, flat = Math.cos(roll), look = t => track.curve(f.s + v * t * rate, f.lane) * flat, now = look(.06), soon = (look(.35) + look(.6) + look(.85)) / 3, sky = track.sky(k.s, k.lane);
    let y = 0; if (sky) y = this.#soar(k, race);
    if (f.lane !== this.#on) { this.#on = f.lane; this.#next = 0; } // другая полоса, другие d
    if ((this.#next -= dt) <= 0) { this.#next = this.blink * (.7 + rnd() * .6); this.#aim = sky && this.#want ? this.#ring.d : this.#choose(k, f, race, v, soon, tube); }

    // Куда смотреть, чтобы приехать в своё место, и сколько для этого поворачивать
    let off = this.#aim + this.#error * (f.lane || this.#careful ? .5 : 1) - f.d; if (tube > .99 && Math.abs(off) > Math.PI * TUBE) off -= Math.sign(off) * 2 * Math.PI * TUBE;
    const own = f.lane === k.lane ? now : track.curve(k.s, k.lane), want = clamp(off / (v * .75), -.55, .55), need = (want - f.h) * this.gain + (now - own) * v + (1 - KART.assist) * own * v / Math.max(.4, 1 - own * k.d * flat) + k.h * (this.#drift ? DRIFT.back : 1.7);
    let x = k.fly ? off * 1.6 / FLY.side : need / KART.turn; this.#since += dt;
    const side = Math.sign(soon), sharp = Math.abs(soon) > .0078 && !tube && !sky && f.lane === k.lane;
    if (sharp && side !== this.#turn) { this.#turn = side; this.#dare = rnd() < this.love; this.#goal = rnd() < skill * 1.1 ? 2 : 1; }
    if (!sharp && Math.abs(soon) < .0038) this.#turn = 0;
    if (this.auto) x = f.lane !== k.lane ? x : this.#lean(k, x, now, sharp && !track.sky(k.s + v * .9, k.lane), side); // перед полётом поворот не закладывают
    else if (this.#drift) {
      const dir = k.drift || side, spare = (need * dir - DRIFT.base) / DRIFT.range; x = dir * clamp(spare, -1, 1); if (!k.drift) x = dir * Math.max(.45, x * dir);
      const ripe = k.level >= this.#goal, far = track.half - k.d * dir; // far: сколько дороги осталось внутрь поворота
      if (k.drift && (spare < -1.5 && (ripe || spare < -2.6) || far < .4 && k.h * dir > .1 || ripe && (!sharp || side !== dir) || k.level === 3)
        || this.#since > .5 && !k.drift || k.spin > 0) { this.#drift = false; this.#since = 0; this.#dare = rnd() < this.love; }
    } else if (sharp && this.#dare && this.#since > .3 && k.v > DRIFT.min + 4 && !k.air && !k.broom && k.finished === null && !k.rough && Math.sign(now) === side && Math.abs(now) > .0056
      && need * side > DRIFT.base - DRIFT.range * .9) { this.#drift = true; this.#since = 0; x = side; }

    x = clamp(x + this.#sway, -1, 1); const step = this.hand * dt; this.#x += clamp(x - this.#x, -step, step);
    const n = this.#n++; this.#hand[n % 48] = this.#x;
    return { x: n < this.late ? 0 : this.#hand[(n - this.late) % 48], y, drift: this.#drift, swipe: this.#trick(k, race) ?? this.#useful(k, race, soon, dt) ?? this.#shove(k, race, dt) };
  }

  // Где он сам: s, d, h, lane. Перед срезкой один раз решает, сворачивать ли, и у развилки смотрит на дорогу с той полосы, куда едет
  #road(k, race) {
    const { track } = race, here = { s: k.s, d: k.d, h: k.h, lane: k.lane }; let ahead = null;
    for (const b of track.lanes) if (b.i) { const g = track.apart(b.s, k.s); if (g < 175 && g > -b.len * .5) ahead = b; }
    if (!ahead) { this.#fork = 0; this.#take = false; return here; }
    if (this.#fork !== ahead.i) { this.#fork = ahead.i; this.#take = this.rnd() < (this.cuts[ahead.i] ?? this.cuts); }
    const at = race.joint(k.s, k.lane);
    if (k.lane && at === 2) { const j = track.join(k.s, k.d, k.lane, 2); if (j && Math.abs(j.turn) < .4) return { s: j.s, d: j.d, h: k.h + j.turn, lane: 0 }; } // срезка кончается: выруливает на середину главной
    if (at !== 1 || !!k.lane === this.#take) return here;
    const j = track.join(k.s, k.d, k.lane, -8); if (j && Math.abs(j.d) > track.lanes[j.lane].half + 8) { this.#take = !!k.lane; return here; } // уже не успеть: едет, куда вынесло
    return j ? { s: j.s, d: j.d, h: k.h + j.turn, lane: j.lane } : here;
  }
  // Полёт: целится в ближайшее кольцо, слабый о нём иногда забывает
  #soar(k, race) {
    const { track } = race; let ring = null, near = 125; for (const r of track.rings) { const g = track.apart(r.s, k.s), t = g / k.v; if (g > 0 && g < near && (Math.abs(r.d - k.d) < 4 + 22 * t && Math.abs(r.up - .8 - k.up) < 3 + 12 * t)) { near = g; ring = r; } } // ближайшее из тех, до которых ещё дотянуться
    if (ring !== this.#ring) { this.#ring = ring; this.#want = !!ring && this.rnd() < .25 + .7 * this.skill; }
    return this.#want ? clamp((ring.up - .8 + this.#error * .4 - k.up) * .3) - clamp((k.up - ring.up + .8 - this.#error * .4) * .3) : 0;
  }
  // Рука человека: смелый держит руль крепче, чтобы пошёл занос, и отпускает, когда искры созрели. Осторожный крепко не держит
  #lean(k, x, now, sharp, side) {
    if (!this.love) return clamp(x, -SLIDE.hold * .9, SLIDE.hold * .9);
    if (k.drift && x * k.drift < -.25) return x; // надо объехать
    if (k.drift) { const ripe = k.level >= this.#goal && (!sharp || k.level === 3); if (ripe) this.#since = 0; return ripe ? 0 : k.d * k.drift > (k.lane ? this.wide + .5 : 9) ? x : k.drift * Math.max(SLIDE.off * 1.5, x * k.drift); }
    return sharp && this.#dare && this.#since > .3 && Math.abs(now) > SLIDE.bend && Math.sign(now) === side && x * side > .1 && k.d * side < (k.lane ? this.wide : 7) ? side * Math.max(SLIDE.hold * 1.35, x * side) : x;
  }

  // Трюк, если до земли ещё хватит времени. Слабый прыгает просто так или ошибается на глаз
  #trick(k, race) {
    if (!k.leap) { this.#flew = false; return null; }
    if (!this.#flew) { this.#flew = true; this.#flips = 0; for (const love of [.3 + .7 * this.skill, this.skill, this.skill]) if (this.rnd() < love) this.#flips++; else break; }
    if (!this.#flips || k.trick || k.spin) return null;
    const g = KART.gravity * race.track.gravity, left = (k.vy + Math.sqrt(Math.max(0, k.vy * k.vy + 2 * g * k.up))) / g;
    if (left < TRICK.time * (.9 + .25 * this.skill)) { this.#flips = 0; return null; }
    this.#flips--; return ['up', 'down', 'left', 'right'][Math.floor(this.rnd() * 4)];
  }
  // Сосед бок о бок: толкнуть. Сильный замечает чаще. Себя об ближний бортик не бьёт
  #shove(k, race, dt) {
    if ((this.#push -= dt) > 0 || k.shoveIn || k.finished !== null || k.air || k.spin) return null;
    const near = race.karts.find(q => q !== k && q.lane === k.lane && q.finished === null && Math.abs(q.s - k.s) < 1.8 && Math.abs(q.d - k.d) < KART.radius * 2 + SHOVE.reach + 1.4); if (!near) return null;
    this.#push = .8; return this.rnd() < .12 + .4 * this.skill ? near.d > k.d ? 'right' : 'left' : null;
  }

  // Полоса дешевле всех: ближе к своей траектории, без луж, бегунов и чужих спин, лучше с коробкой или площадкой
  #choose(k, f, race, v, soon, tube) {
    const { track, karts } = race, { lane } = f, { length } = track, road = track.road(f.s, lane), half = tube > .99 ? road : Math.min(road, track.half * 1.25) - (lane ? .5 : .6), rate = track.lanes[lane].len / track.lanes[lane].own, { skill } = this, gap = s => ((s - f.s) % length + length) % length / rate,
      line = tube ? 0 : clamp(soon * 67, -1, 1) * half * this.cut * (lane ? .6 : 1), care = .35 + .65 * skill, sight = (47 + 47 * skill) * (k.jam > 0 ? .4 : 1), list = [], round = d => tube > .99 && Math.abs(d) > Math.PI * TUBE ? 2 * Math.PI * TUBE - Math.abs(d) : Math.abs(d);
    if (!lane && this.#take && this.#fork) { const b = track.lanes[this.#fork]; if (gap(b.s) < 120) return b.from + 4 * Math.sign(track.curve(b.s + 8, b.i) - track.curve(b.s + 8)); } // срезка скоро: к её краю, с той стороны, куда она уходит
    let ends = 999; for (const q of track.tubes) { const w = track.apart(f.s, q.s); if (w > 0 && w < q.len) ends = q.len - w; } // труба вот-вот развернётся: пора вниз
    const same = o => (o.lane ?? 0) === lane, add = (d, wide, cost) => list.push([d, wide, cost]);
    this.#careful = false;
    if (k.finished === null) {
      for (const t of race.things) if (t.kind === 'kisel' && same(t)) { const g = gap(t.s); if (g < sight) add(t.d, 2.7, 9 * care); }
      if (!lane) race.movers.forEach((m, n) => { const g = gap(m.s); if (m.still !== undefined) { if (g < 140) { add(m.still, m.r + 1.9, (12 + 9 * skill) * (g < 62 ? 1 : .35)); this.#careful ||= g < 90; } } else if (g < sight + 8) add(race.moverAt(n, race.time + g / v), 4, 9 * care); }); // то, что стоит, видно издалека
      if (!k.item && !k.roulette) for (const b of race.boxes) if (same(b)) { const g = gap(b.s); if (g < 95 && (b.ready || g > 75)) add(b.d, 1.7, -3.2); }
      for (const p of track.pads) if (same(p)) { const g = gap(p.s); if (g < 90) add(p.d, 2.8, -4 * (.3 + skill)); }
      if (!lane) for (const p of track.springs) { const g = gap(p.s); if (g < 90) add(p.d, p.r, -2.6 * (.4 + skill)); }
      if (!lane) for (const r of track.rings) if (r.road) { const g = gap(r.s); if (g < 80) add(r.d, r.r, -2 * skill); }
    }
    for (const q of karts) if (q !== k && q.lane === lane && (q.finished === null) === (k.finished === null)) {
      const g = (q.s - f.s) / rate; if (g > -2 && g < 14 && (q.v < k.v + 1 || g < 3)) add(q.d + Math.sin(q.h) * 4, 2.6, k.broom ? 0 : 3.5 * (1 - g / 18));
    }
    let best = 0, low = Infinity;
    for (const at of LANES) {
      const d = at * half; let cost = Math.abs(d - line) * (tube ? ends < 140 ? .3 : .04 : .26) + round(d - f.d) * .1;
      for (const [at, wide, c] of list) { const off = round(d - at); if (c > 0) cost += c * clamp((wide + .8 - off) / 1.6); else if (off < wide) cost += c * (1 - off / wide * .4); }
      if (cost < low) { low = cost; best = d; }
    }
    return best;
  }

  // Когда бросить предмет и куда: 'up' вперёд, 'down' назад, null ещё рано. Целится в того, кто впереди, кто бы это ни был
  #useful(k, race, soon, dt) {
    if (!k.item) { this.#item = null; return null; }
    if (k.item !== this.#item) { this.#item = k.item; this.#held = 0; this.#patience = .4 + this.rnd() * (2.4 - 1.7 * this.skill); }
    this.#held += dt; if (this.#held < this.#patience || k.spin > 0) return null;
    const others = race.karts.filter(q => q !== k && q.finished === null), long = this.#held > 9, ahead = others.filter(q => q.s > k.s).sort((a, b) => a.s - b.s)[0], g = ahead ? ahead.s - k.s : 999,
      tail = others.some(q => k.s - q.s > 3 && k.s - q.s < 20), behind = others.some(q => k.s - q.s > 4 && k.s - q.s < 25 && Math.abs(q.d - k.d) < 2), go = yes => yes ? 'up' : null, line = ahead?.lane === k.lane;
    switch (k.item) {
      case 'pepper': return go(k.rough || Math.abs(soon) < .01 && k.boost <= 0 || long);
      case 'kisel': return tail ? 'down' : go(line && g > 12 && g < 32 && Math.abs(ahead.d - k.d) < 2.5) ?? (long ? 'down' : null);
      case 'tomato': return go(line && g > 3 && g < 45 && Math.abs(ahead.d - k.d) < 2.6 && Math.abs(soon) < .0125) ?? (behind || long ? 'down' : null);
      case 'bee': return go(g > 4 && g < 90 || long && ahead);
      case 'lid': return go(this.skill < .4 || long || race.things.some(t => t.owner !== k.i && t.kind !== 'kisel' && k.s - t.s > 0 && k.s - t.s < 45));
      case 'jam': return go(k.place > 1 || long);
      case 'cloud': return go(k.place > 1 || long);
      case 'magnet': return go(g > 9 && g < ITEMS.magnet.range - 5 || long);
      default: return 'up';
    }
  }
}
