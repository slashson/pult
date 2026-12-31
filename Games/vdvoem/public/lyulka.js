// Люлька у вышки. Крутишь палец по кругу, дед крутит ворот, и люлька ползёт вверх вместе со всеми, кто на ней. Второй взялся за другую ручку: вдвое быстрее.
// С земли любая сторона это вверх, а потом в обратную сторону это вниз. Отпустил наверху: стоит, пока на ней кто-то есть, пустая сама спускается.
export const LIFT = {
  turn: 1.15,   // клеток за полный оборот
  most: 15,     // быстрее ворот не крутится, рад/с
  size: [4.6, .3, 2.8],
  empty: 1.1, down: 5, // сколько ждёт пустой и как быстро спускается
  drum: [.43, .49, .17], // ручка: насколько впереди деда, как высоко её середина, радиус круга
  apart: 1.3,   // от середины люльки до места
  gallows: 2.7, // насколько выше крыши балки, на которых висят канаты
};
const { min, max, abs, sin, cos, PI, sign, exp, hypot } = Math;

// x, z: середина люльки, y0 и y1: верх настила внизу и наверху. Деды стоят лицом туда, куда растёт z, там вышка
export function makeLift({ x, z, y0 = .3, y1 }) {
  const [w, h, l] = LIFT.size, spots = [-1, 1].map(s => ({ x: x + s * LIFT.apart, y: y0, z: z - .35, fx: 0, fz: 1 })), thing = { zone: 'lift', look: 'lift', kin: true, thin: true, shape: 'box', size: LIFT.size, at: [x, y0 - h / 2, z], turn: 0, mass: 900, rub: .8, bounce: 0, grab: false }; // thin: борт низкий, ноги в него не упираются, заходишь пешком
  const look = (i, yaw) => ({ yaw: (yaw - Math.round(yaw / 6.2832) * 6.2832 < 0 ? -1 : 1) * .62, pitch: .34 + .16 * (d.y - y0) / (y1 - y0), more: -.8, speed: 2.6 }); // камера сбоку: видно и ручку, и сколько ещё вверх
  const d = { kind: 'vorot', walk: true, look, x, z, y0, y1, y: y0, v: 0, phase: 0, rate: 0, spots, thing, left: 0, news: [], stuck: 0, queue: 0,
    pace: () => ({ x: 0, y: d.v, z: 0 }), bar: i => { const [far, high, r] = LIFT.drum, a = d.phase + i * PI; return { x: spots[i].x, y: d.y + high + r * cos(a), z: spots[i].z + far + r * sin(a), half: .26 }; },
    step(dt, level, crew, heroes) {
      let ask = 0; for (const c of crew) if (c) { ask += rise(c); c.s.rate = (c.s.rate ?? 0) + (c.spin / dt - (c.s.rate ?? 0)) * (1 - exp(-dt * 12)); }
      d.queue = max(-1.2, min(1.2, d.queue + ask)); let turn = d.queue * (1 - exp(-dt * 34)); turn = max(-LIFT.most * dt * 1.6, min(LIFT.most * dt * 1.6, turn)); d.queue -= turn; if (!crew.some(Boolean)) { d.queue = turn = 0; }
      const was = d.y, k = LIFT.turn / (2 * PI), on = heroes.some(o => o.on?.thing === thing || o.seat?.d === d);
      if (crew.some(Boolean)) { d.left = 0; const to = max(d.y0, min(d.y1, d.y + turn * k)); if (to < d.y && below(level, heroes)) turn = 0; else { d.stuck = abs(to - (d.y + turn * k)) > 1e-4 ? 1 : 0; turn = (to - d.y) / k; d.y = to; const old = d.phase; d.phase += turn; if (Math.floor(old / (PI / 4)) !== Math.floor(d.phase / (PI / 4))) d.news.push('tick'); if (d.y === d.y1 && was < d.y1) { d.news.push('top'); for (const c of crew) c?.o.news.push('top'); } } }
      else if (!on && d.y > d.y0) { d.left += dt; if (d.left > LIFT.empty && !below(level, heroes)) { d.y = max(d.y0, d.y - LIFT.down * min(1, (d.left - LIFT.empty) * 2) * dt); d.phase -= (was - d.y) / k; if (d.y === d.y0) d.news.push('down'); } } else d.left = 0;
      d.v = (d.y - was) / dt; d.rate = d.v / k; for (const s of spots) s.y = d.y; thing.goal = { p: { x, y: d.y - h / 2, z }, q: { x: 0, y: 0, z: 0, w: 1 } };
      for (const c of crew) if (c) { const a = d.phase + c.s.i * PI; Object.assign(c.s, { phase: a, speed: d.rate, effort: d.stuck ? 1 : min(1, abs(d.rate) / 12) * (.45 + .4 * max(0, -sin(a))) }); }
    } };
  // У каждого своя сторона «вверх»: куда он закрутил сначала, туда и поднимает, а обратно это вниз. Двое крутят кто как привык и друг другу не мешают. Наверху первая сторона это вниз, а с земли можно передумать
  function rise({ s, spin }) {
    if (!spin) return 0; if (s.way) { if (d.y <= d.y0 + .001) { s.lead = sign(spin) === s.way ? 0 : s.lead + spin; if (abs(s.lead) > .7) { s.way = -s.way; s.lead = 0; } } return spin * s.way; }
    s.lead = (s.lead ?? 0) + spin; if (abs(s.lead) < .35) return 0; const all = s.lead; s.way = sign(all) * (d.y >= d.y1 - .001 ? -1 : 1); s.lead = 0; return all * s.way;
  }
  // Под люлькой кто-то есть: не давит
  function below(level, heroes) { const in_ = (p, m) => abs(p.x - x) < w / 2 + m && abs(p.z - z) < l / 2 + m; return heroes.some(o => !o.dead && !o.seat && o.on?.thing !== thing && in_(o, .4) && o.y < d.y - h && o.y + 1.35 > d.y - h) || !!level.things?.list.some(t => t !== thing && !t.fixed && t.p && in_(t.p, t.reach * .7) && t.p.y < d.y - h && t.p.y + t.reach + .12 > d.y - h); }
  return d;
}
