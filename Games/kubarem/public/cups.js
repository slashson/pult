// Стаканчик для костей: накрывает того, кто отстал за нижний край кадра, и высыпает позади тех, кто бежит сам. Здесь только когда, куда и где он сейчас, рисует игра.
// Кто упал и отстал, возвращается не назад, а к отметке поближе к своим (mark): так он сразу бежит сам, а не летит в стаканчике второй раз.
export const CUP = {
  edge: 1.02,                       // подошвы ушли за нижний край кадра, видно две трети кубика: пора
  grab: .2, fly: .65, pour: .2,     // накрыл, несёт, высыпает. Секунд
  back: 1.2,                        // высыпает на столько метров позади последнего из тех, кто бежит сам: иначе выгодно стоять и ждать стаканчика
  deep: .3,                         // а если тот и сам у нижнего края, то не глубже этой доли кадра от первого, иначе тут же отстанет снова
  soon: 6,                          // высыпали меньше стольких секунд назад, а он отстал снова: тяжело ему. Тогда сразу за спину первого
  seek: 3,                          // спокойного места там нет: ищет ещё на столько метров назад, потом вперёд, но первого не обгонит
  end: 75, last: 35, floor: .74,    // за end метров до черты высыпает у нижнего края, на этой строке: место стаканчик не дарит. Кого забирает подряд, того жалеем: за last метров позади всех, но не ниже
  low: .92, wait: 1,                // место ниже этой строки уже не видно: столько секунд ждёт на виду, пока подъедет другое
  lag: 5,                           // упал, а отметка дальше lag позади этой черты: вернётся к другой
  rest: .6,                         // столько секунд после не трогает
  sleep: 3,                         // столько секунд не касался заново, не вёл пальцем и не прыгал: его не ждёт камера, а в стаканчике он спит, пока не коснётся
  high: 3.2,                        // дуга, метров
};
const mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), P = { x: 0, y: 0, z: 0, a: 0 };

// Сколько в плане от точки до края тела в миг t, внутри меньше нуля
function gap(b, x, z, t) {
  P.x = b.x; P.z = b.z; P.a = b.a; if (b.move) b.move(t, P); const dx = x - P.x, dz = z - P.z; if (b.r) return Math.hypot(dx, dz) - b.r;
  const c = Math.cos(P.a), s = Math.sin(P.a), u = Math.abs(dx * c + dz * s) - b.hx, v = Math.abs(dz * c - dx * s) - b.hz; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v);
}
// Самое дальнее место между a и b, где спокойно именно в миг t: пол со всех сторон, рядом ни стены, ни карты, и ничего не прилетит, пока он не опомнится (что едет выше головы, high, не в счёт). Обрыв впереди не страшен: после стаканчика край держит 1,2 с.
// Сразу после стаканчика его секунду не сбивают, поэтому смотрим, что будет к её концу. x0: где по ширине хочется
const AROUND = [[.8, 0], [-.8, 0], [0, -.6], [0, 1]];
export function calm(bodies, a, b, t, x0 = 0) {
  const near = bodies.filter(o => !o.gone && o.z + Math.max(o.hx, o.hz, o.r) > a - 1 && o.z - Math.max(o.hx, o.hz, o.r) < b + 4), flat = near.filter(o => !o.hit && !o.move && !o.thin && !o.spring), moves = near.filter(o => (o.hit || o.move) && !o.high), thin = near.filter(o => o.thin);
  const top = (x, z) => { let y = -99; for (const o of flat) if (o.y > y && gap(o, x, z, t) < 0) y = o.y; return y; };
  for (let z = b; z >= a; z -= .5) for (const x of [x0, 0, 2, -2, 3.8, -3.8, 5, -5]) {
    const y = top(x, z); if (y < -90 || AROUND.some(([u, v]) => Math.abs(top(x + u, z + v) - y) > .3) || thin.some(o => gap(o, x, z, t) < .8)) continue;
    let free = true; for (let q = 0; q < 1.75 && free; q += .1) for (const o of moves) if ((q > .75 || !o.hit) && gap(o, x, z, t + q) < .8) { free = false; break; }
    if (free) return { x, y, z };
  }
  return null;
}

export class Cups {
  // safe(a, b, wait, x): самое дальнее место между a и b по z, спокойное через wait секунд, или null. marks: отметки трассы, туда можно всегда
  constructor(safe, marks) { this.safe = safe; this.marks = marks; this.mind = new Map(); }
  of(id) { if (!this.mind.has(id)) this.mind.set(id, { rest: 0, soon: 0, cup: null, seat: this.mind.size }); return this.mind.get(id); }
  // Человек ушёл прямо из стаканчика. Ответ: куда собирались высыпать, или null
  drop(id) { const m = this.of(id), s = m.cup?.spot ?? null; m.cup = null; return s; }
  // Где остальные: кто сам стоит на ногах или вот-вот вернётся. Кто уснул, не в счёт
  #free(people, id) { return people.filter(p => p.id !== id && ['run', 'down', 'fall'].includes(p.state) && p.quiet < CUP.sleep).map(p => p.state === 'fall' ? p.home.z : p.z); }
  first(people, id) { const l = this.#free(people, id); return l.length ? Math.max(...l) : null; }
  // Дальше этой черты никого не ставим
  #line(people, id, cam) {
    const l = this.#free(people, id), first = l.length ? Math.max(...l) : cam.z, last = l.length ? Math.min(...l) : first, seen = Math.max(cam.z, cam.was ?? cam.z) + cam.d * cam.ground(CUP.floor); // seen: ниже этого места, когда высыплет, уже не видно
    const { soon } = this.of(id), near = first - CUP.back, end = first > cam.goal - (soon ? CUP.last : CUP.end);
    return Math.min(cam.stop ?? Infinity, end && !soon ? Math.min(near, seen) : Math.max(last - CUP.back, Math.min(near, end ? seen : soon ? Infinity : first - cam.reach * CUP.deep)));
  }
  #upto(z, k = 0) { while (this.marks[k + 1]?.z <= z) k++; return k; }
  // Упал: номер отметки, к которой вернуть. now: его собственная. Звать каждый кадр, пока его нет
  mark(now, p, people, cam) { if (this.first(people, p.id) === null) return now; const line = this.#line(people, p.id, cam); return line - this.marks[now].z < CUP.lag ? now : this.#upto(line, now); }
  // Куда высыпать через wait секунд
  #spot(people, id, cam, wait) {
    const go = Math.max(0, cam.run) * wait * .8, line = this.#line(people, id, cam), to = Math.min(cam.stop ?? Infinity, line + go), first = (this.first(people, id) ?? cam.z) + go, x = (this.of(id).seat % 4 - 1.5) * 1.2;
    const s = this.safe(to - CUP.seek, to, wait, x) ?? (first > cam.goal - CUP.last ? null : this.safe(to, first - CUP.back, wait, x)) ?? this.safe(to - cam.reach, to, wait, x); if (s) { const rise = cam.lift(CUP.floor, s.y - cam.y) - cam.lift(CUP.floor, 0); return rise > .3 ? this.safe(s.z + .3, Math.min(first - CUP.back, to + rise), wait, x) ?? s : s; } // ступенью ниже кадра видно на столько же ближе
    const q = this.marks[this.#upto(to)]; return { x: Math.max(q.x0, Math.min(q.x1, x)), y: q.y, z: q.z };
  }

  // people: [{ id, x, y, z, floor, state, air, home, wait, quiet }]. Вернёт [{ id, what: 'grab' | 'pour', x, y, z }]
  step(dt, cam, people) {
    const out = [];
    for (const p of people) {
      const m = this.of(p.id); m.rest = Math.max(0, m.rest - dt); if (!m.cup) m.soon = Math.max(0, m.soon - dt);
      if (m.cup) {
        const c = m.cup, end = CUP.grab + CUP.fly; c.t += dt; const spot = c.fixed ?? this.#spot(people, p.id, cam, Math.max(0, end - c.t));
        const k = c.to ? 1 - Math.exp(-dt * 9) : 1; c.to ??= { ...spot }; c.spot = spot; for (const q of ['x', 'y', 'z']) c.to[q] = mix(c.to[q], spot[q], k); c.seen = cam.z + cam.lift(CUP.low, c.to.y - cam.y);
        if (c.t >= end && !c.fixed) { c.asleep = p.quiet > CUP.sleep; if (c.asleep) c.t = end; else if (c.t >= end + CUP.wait || cam.at(spot.x, spot.y, spot.z).row <= CUP.low) { c.fixed = spot; c.t = end; } }
        if (c.fixed && c.t >= end + CUP.pour) { out.push({ id: p.id, what: 'pour', ...c.fixed }); m.cup = null; m.rest = CUP.rest; m.soon = CUP.soon; }
        continue;
      }
      if (p.state === 'done' || p.state === 'cup' || p.air || m.rest) continue; // с последней блошки летит сам: это лучший миг забега
      const first = this.first(people, p.id); if (first === null || first <= p.z) continue;
      const falls = p.state === 'fall', at = falls ? p.home : p; if (falls && p.wait > .1) continue; // падает: сначала узнаем, куда вернётся
      if (cam.at(at.x, falls ? at.y : p.floor, at.z).row <= CUP.edge) continue;
      m.cup = { t: 0, from: { x: p.x, y: Math.max(p.y, p.floor), z: p.z - cam.z }, to: null, fixed: null, spot: null, asleep: false }; out.push({ id: p.id, what: 'grab', x: p.x, y: p.y, z: p.z });
    }
    return out;
  }

  // Кого и где держит камера. null: не держит
  hold(p) {
    const c = this.of(p.id).cup; if (c) return c.asleep || !c.to ? null : { x: c.to.x, z: Math.max(c.to.z, c.seen), floor: c.to.y, v: 0 }; // за местом, которое уже ниже кадра, камера не пятится
    return p.state === 'done' || p.quiet > CUP.sleep ? null : p.state === 'fall' ? { x: p.home.x, z: p.home.z, floor: p.home.y, v: 0 } : { x: p.x, z: p.z, floor: p.land, v: p.v, high: p.high };
  }
  // Где стаканчик сейчас: летит вместе с кадром, поэтому хозяин видит его всё время
  at(id, cam) {
    const c = this.of(id).cup; if (!c) return null; const k = ease(Math.max(0, Math.min(1, (c.t - CUP.grab) / CUP.fly))), to = c.to ?? { x: 0, y: 0, z: cam.z };
    if (c.asleep) return { x: cam.x, y: cam.y, z: cam.z + cam.d * cam.ground(.88), asleep: true };
    const y = mix(c.from.y, to.y, k), low = cam.z + cam.lift(mix(1.1, .88, Math.min(1, c.t / CUP.grab / 2)), y - cam.y); // ниже кадра не бывает: хозяин ищет глазами его
    return { x: mix(c.from.x, to.x, k), y: y + Math.sin(k * Math.PI) * CUP.high, z: Math.max(low, mix(c.from.z + cam.z, to.z, k)), asleep: false };
  }
}
