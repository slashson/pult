// Проверка без экрана: что умеет каждое движение, нужно ли оно в своём месте и доходит ли бот.
// node Games/vdvoem/tools/walk.mjs
import { along, makeHero, roadPoint, stepHero, stepWorld } from '../public/sim.js'; import { makeLevel } from '../public/level.js'; import { makeBot } from '../public/bot.js';
let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); }, DT = 1 / 60;

// Человек бежит по дороге и жмёт два-три свайпа. Перебираем, где прыгнул и какие паузы между свайпами, и считаем долю удач
function luck({ from, y, jumps, goal, high }, moves, slit = false) {
  let ok = 0, all = 0; const [a, b] = jumps, gaps = [4, 8, 12, 16, 20, 24], sets = moves.slice(1).reduce((q, m) => q.flatMap(s => gaps.map(g => [...s, [g, m]])), [[]]);
  const p = roadPoint(makeLevel(), from), q = roadPoint(makeLevel(), from + 1), run = { x: q.x - p.x, z: q.z - p.z, held: slit };
  for (let s = a; s <= b; s += (b - a) / 12) for (const set of sets) {
    all++; const level = makeLevel(), o = makeHero(p.x, y, p.z); let at = -1;
    for (let i = 0; i < 260; i++) {
      if (at < 0 && along(level, o) >= s) { at = i; if (moves[0]) o.asked.push(moves[0]); } let t = at; for (const [g, m] of set) if (at >= 0 && i === (t += g)) o.asked.push(m);
      stepHero(level, o, run, DT); if (o.y < y - 5) break; if (o.ground && along(level, o) > goal && o.y > high - .01) { ok++; break; }
    }
  } return Math.round(ok / all * 100);
}
const need = (name, place, all, without, rare = 0) => { const a = luck(place, all, all[0] === 'down'), b = luck(place, without); check(name, a >= 30 && b <= rare, `с движением удач ${a}%, без него ${b}%`); };
need('ступенька: прыжок', { from: 7, y: 0, jumps: [8.6, 11.4], goal: 12.5, high: 2 }, ['up'], ['dash']);
need('стена: второй прыжок', { from: 21, y: 2, jumps: [23, 26.4], goal: 27.2, high: 6.2 }, ['up', 'up'], ['up', 'dash']);
need('щель: присесть', { from: 35, y: 6.2, jumps: [36, 38], goal: 40, high: 6.2 }, ['down'], ['up', 'dash']);
need('низкий потолок: рывок', { from: 47, y: 6.2, jumps: [49, 51.5], goal: 57.5, high: 6.2 }, ['up', 'dash'], ['up', 'up'], 25);
need('широкая яма: всё вместе', { from: 119, y: 1.2, jumps: [122, 124.5], goal: 135.6, high: 1.2 }, ['up', 'up', 'dash'], ['up', 'up']);

// Два бота проходят весь уровень, с разной частотой кадров. Первый торопится за «человека»: ждать ему некого
for (const fps of [30, 60, 144]) {
  const level = makeLevel(), a = makeHero(-1, 0, 0), b = makeHero(1, 0, 0), ta = makeBot(true), tb = makeBot(), dt = 1 / fps; let t = 0;
  for (; t < 200; t += dt) {
    const sa = along(level, a), sb = along(level, b), ahead = { ...b, ...roadPoint(level, Math.max(sb, sa + 9)) };
    stepHero(level, a, ta(level, a, sb > 73 && sb < 119 ? b : ahead, dt), dt); stepHero(level, b, tb(level, b, a, dt), dt); stepWorld(level, [a, b]); if ([a, b].every(o => o.ground && along(level, o) > level.end)) break;
  }
  check(`${fps} кадров: оба дошли`, t < 200 && a.falls + b.falls < 1, `${t.toFixed(0)} с, место ${along(level, a).toFixed(1)} и ${along(level, b).toFixed(1)}, высота ${a.y.toFixed(1)} и ${b.y.toFixed(1)}, падений ${a.falls} и ${b.falls}`);
}
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;
