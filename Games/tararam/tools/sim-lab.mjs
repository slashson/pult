// Общее для проверок физики: маленький полигон, сценарий по секундам, случайные люди.
import { Build } from '../public/build.js';
import { createSim, DT } from '../public/sim.js';
import { inside } from '../public/sim-ground.js';
import { T } from '../public/numbers.js';
export { createSim, DT, T, Build };

export const flatland = (build = () => {}, more = {}) => {
  const b = new Build({ id: 'proba', ...more }); b.flat(20).start(10); build(b); b.flat(20).gong(b.mark().c - 1.5); return b.done();
};

// script: [[секунда, герой, что]], где что: { x, hold } держится дальше, { up, side, down, tap } один раз
export function play(level, script = [], seconds = 3, { heroes = 2, each = () => {}, sim = createSim(level, { heroes }) } = {}) {
  const now = [{ x: 0, hold: 0 }, { x: 0, hold: 0 }], list = [...script].sort((a, b) => a[0] - b[0]), log = []; let k = 0;
  for (let f = 0; f < seconds / DT; f++) {
    const t = f * DT, once = [{}, {}];
    while (k < list.length && list[k][0] <= t + 1e-9) {
      const [, who, what] = list[k++]; for (const [key, v] of Object.entries(what)) (key === 'x' || key === 'hold' ? now : once)[who][key] = v;
    }
    sim.step(DT, [{ ...now[0], ...once[0] }, { ...now[1], ...once[1] }]); for (const e of sim.events) log.push({ ...e, t });
    sim.events.length = 0; if (each(sim, t, f) === false) break;
  }
  return { sim, log, a: sim.heroes[0], b: sim.heroes[1], has: (type, ok = () => true) => log.some(e => e.type === type && ok(e)), when: type => log.find(e => e.type === type)?.t };
}

export function random(seed) { let s = seed >>> 0; return () => (s = Math.imul(s ^ s >>> 15, 1 | s) + 0x6D2B79F5 >>> 0, ((s ^ s >>> 14) >>> 0) / 2 ** 32); }
// Случайный человек: ведёт палец и смахивает не чаще 5 раз в секунду
export function monkey(rnd, right = .6) {
  let x = 1, hold = 0, held = 0, turn = 0, rest = 0;
  return () => {
    const me = { x: 0, hold: 0 };
    if ((turn -= DT) <= 0) { turn = .2 + rnd() * 1.2; x = rnd() < right ? 1 : rnd() < .5 ? -1 : rnd() * 2 - 1; }
    if ((rest -= DT) <= 0 && rnd() < .05) {
      rest = .2; const k = rnd();
      if (k < .5) me.up = 1; else if (k < .75) me.side = rnd() < .8 ? 1 : -1; else if (k < .85) me.down = 1; else if (k < .9) me.tap = 1;
      hold = rnd() < .5 ? .1 + rnd() * 1.4 : 0; held = 0; if (k >= .9) hold = .3 + rnd() * 2;
    }
    if (hold > 0) { hold -= DT; held += DT; me.hold = held > .12 ? 2 : 1; } me.x = x; return me;
  };
}
export const deepIn = (level, x, y) => level.solids.some(s => inside(s.pts, x, y));
export const sameState = (a, b) => JSON.stringify([a.heroes, a.cam, a.meter, a.notes, a.things]) === JSON.stringify([b.heroes, b.cam, b.meter, b.notes, b.things]);
