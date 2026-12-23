// Проверка физики: числа против договора, приёмы на двоих, каждый предмет, случайная игра, повторяемость, скорость.
// node Games/tararam/tools/sim-check.mjs [минут случайной игры, обычно 20] [--only слово]
import { flatland, play, createSim, DT, T, random, monkey, deepIn, sameState, Build } from './sim-lab.mjs';
import { reach, highest } from '../public/sim-trails.js';
import { playground, shortRun } from '../public/levels-test.js';
import { placeAt } from '../public/sim-run.js';
import { checkRuns } from './sim-check-run.mjs';
import { N } from '../public/numbers.js';
const minutes = +(process.argv[2] ?? 20) || 20, only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
let bad = 0; const say = (ok, text) => { if (!ok) bad++; if (!only || text.includes(only) || !ok) console.log(`${ok ? 'Верно ' : 'НЕ ТАК'}  ${text}`); };
const near = (v, to, d) => Math.abs(v - to) <= d, f = (v, n = 2) => (+v).toFixed(n), G = 20; // G: клетка, где кончается первый ровный кусок

/* ---------- числа ---------- */
{
  const j = reach('jump'), g = reach({ glide: true }); say(g.cells > 15, `парение до той же высоты: вдаль ${f(g.cells)}, ${f(g.time)} с`);
  say(near(highest('jump'), 4.2, .06), `прыжок вверх ${f(highest('jump'))} клетки (4,2), вдаль ${f(j.cells)}, ${f(j.time)} с`);
  say(near(highest('boing'), 8.5, .25), `батут вверх ${f(highest('boing'))} (8,5), вдаль ${f(reach('boing').cells)}, ${f(reach('boing').time)} с`);
  say(near(highest('boingPlukh'), 11, .3), `батут плюхом вверх ${f(highest('boingPlukh'))} (11)`);
  say(reach('shot').cells > 18, `снаряд вдаль ${f(reach('shot').cells)}, вверх ${f(highest('shot'))}, ${f(reach('shot').time)} с`);
  say(near(highest('wall'), 3.4, .3), `прыжок от стены вверх ${f(highest('wall'))}, вбок ${f(reach('wall').cells)}`);
}
const flat = flatland();
{
  let full = 0, stop = 0;
  play(flat, [[0, 0, { x: 1 }], [.6, 0, { x: -1 }]], 1.6, { each: (s, t) => {
    const v = s.heroes[0].vx; if (!full && v >= 619) full = t; if (!stop && t > .6 && v <= -600) stop = t - .6;
  } });
  say(near(full, .15, .03), `разгон до 620 за ${f(full)} с`); say(stop < .32, `разворот на полном ходу за ${f(stop)} с`);
}
{ // поток: бег, прыжок, парение, бац, приземление, прыжок
  let low = 1e9, jumps = 0; const sim = createSim(flatland(b => b.flat(60)), { heroes: 1 }), [h] = sim.heroes;
  for (let i = 0; i < 360; i++) {
    const t = i * DT;
    sim.step(DT, [{ x: 1, hold: t > .55 && t < 1.3 ? 2 : 0, up: i === 60 || !h.ground && t > 1.5 && -h.y < h.vy * .1 ? 1 : 0, side: i === 156 ? 1 : 0 }]);
    if (t > .4) low = Math.min(low, h.vx); jumps += sim.events.filter(e => e.type === 'jump').length; sim.events.length = 0;
  }
  say(low > 600 && jumps >= 2, `поток бег → прыжок → парение → бац → прыжок: скорость не ниже ${f(low, 0)}`);
}
{ // прощение
  const gap = flatland(b => b.gap(6)); let ok = 0;
  for (const late of [.02, .06, .1]) {
    let off = 0; const sim = createSim(gap, { heroes: 1 });
    for (let i = 0; i < 400; i++) {
      const h = sim.heroes[0]; if (h.x > G * T + 14) off += DT;
      sim.step(DT, [{ x: 1, up: off > late && off - DT <= late ? 1 : 0 }]);
      if (h.x > (G + 7) * T && h.ground) { ok++; break; }
    }
  }
  say(ok === 3, `прыжок после края: ${ok} из 3 опоздавших до 0,1 с спаслись`);
  const early = play(flat, [[0, 0, { up: 1 }], [.68, 0, { up: 1 }]], 1.2);
  say(early.log.filter(e => e.type === 'jump').length === 2, 'раннее нажатие за 0,12 с до земли сработало');
  const r = play(flatland(b => b.step(4.45)), [[0, 0, { x: 1 }], [.6, 0, { up: 1 }]], 1.6, { heroes: 1 });
  say(r.a.y < -4.4 * T, `ступень 4,45 клетки: подтянулся (${f(-r.a.y / T)})`);
  const c = flatland(b => b.roof(12.9, 2.6, 3, 1));
  const q = play(c, [[0, 0, { x: 0 }], [.1, 0, { up: 1 }]], .5, { heroes: 1, sim: (() => {
    const s = createSim(c, { heroes: 1 }); s.heroes[0].x = 12.9 * T - 18; return s;
  })() });
  say(Math.min(...[q.a.y]) < 0 || q.has('jump'), 'угол потолка');
  let top = 0; const s = createSim(c, { heroes: 1 }); s.heroes[0].x = 12.9 * T - 16;
  for (let i = 0; i < 90; i++) { s.step(DT, [{ x: 0, up: i === 5 ? 1 : 0 }]); top = Math.min(top, s.heroes[0].y); }
  say(top < -4 * T, `задел угол потолка на 12 единиц: всё равно взлетел на ${f(-top / T)}`);
}
{ // склоны: ни подскоков, ни отрывов
  const hills = flatland(b => b.slope(6, 6).slope(6, -6).hill(12, 3).dip(12, 3).slope(3, -3).flat(3).curve(8, 5).slope(6, -5.5).flat(20));
  for (const [name, more] of [['бегом', { x: 1 }], ['клубком', { x: 1, hold: 2 }]]) {
    let air = 0, all = 0;
    play(hills, [[0, 0, { x: 1 }], [1, 0, more]], 9, { heroes: 1, each: s => { all++; if (!s.heroes[0].ground && s.heroes[0].x > 11 * T) air++; } });
    say(air <= (name === 'бегом' ? 0 : 60), `склоны ${name}: в воздухе ${air} шагов из ${all}`);
  }
}
{ // щель, спрыгнуть с полки, стена
  const r = play(flatland(b => b.crawl(8)), [[0, 0, { x: 1 }], [.55, 0, { hold: 1 }], [.65, 0, { hold: 2 }]], 3.5, { heroes: 1 });
  say(r.a.x > 28 * T, `щель 1,32 клетки: клубок проехал до ${f(r.a.x / T, 1)}`);
  const stay = play(flatland(b => b.crawl(8)), [[0, 0, { x: 1 }]], 2, { heroes: 1 }); say(stay.a.x < 20.6 * T, `в щель стоя не пройти (${f(stay.a.x / T, 1)})`);
  const let0 = play(flatland(b => b.crawl(8)), [[0, 0, { x: 1 }], [.55, 0, { hold: 2 }], [1.2, 0, { hold: 0, up: 1 }]], 6, { heroes: 1 });
  say(let0.a.x > 28 * T, `отпустил палец в щели: не застрял, выехал до ${f(let0.a.x / T, 1)}`);
  const d = play(flatland(b => b.ledge(8, 3, 4)), [[0, 0, { up: 1 }], [1, 0, { down: 1 }]], .95, { heroes: 1 });
  say(near(-d.a.y / T, 3, .05), 'встал на полку снизу');
  const d2 = play(flatland(b => b.ledge(8, 3, 4)), [[0, 0, { up: 1 }], [1, 0, { down: 1 }]], 2, { heroes: 1 });
  say(near(d2.a.y, 0, 1), 'спрыгнул с полки вниз');
  const w = play(flatland(b => b.step(12)), [[0, 0, { x: 1 }], [.9, 0, { up: 1 }], [1.5, 0, { up: 1, x: -1 }]], 1.56, { heroes: 1 });
  say(w.has('walljump'), 'прыжок от стены');
  let slide = 0;
  play(flatland(b => b.step(12)), [[0, 0, { x: 1 }], [.9, 0, { up: 1 }]], 1.9, { heroes: 1, each: s => {
    if (s.heroes[0].pose === 'wall' && s.heroes[0].t > .1) slide = Math.max(slide, s.heroes[0].vy);
  } });
  say(slide > 200 && slide <= 261, `сползает по стене ${f(slide, 0)} (до 260)`);
}

/* ---------- вдвоём ---------- */
const duo = (script, seconds, build, dx = 90) => {
  const level = flatland(build), sim = createSim(level); sim.heroes[0].x = 10 * T; sim.heroes[1].x = 10 * T + dx; return play(level, script, seconds, { sim });
};
{
  let wins = 0, all = 0;
  for (let at = -.3; at <= .3; at += .05) for (const x of [.6, 1]) for (const dx of [110, 180, 250]) {
    all++;
    const r = duo([[.3 + at, 1, { hold: 1 }], [.42 + at, 1, { hold: 2 }], [.3, 0, { x }], [.36, 0, { up: 1 }], [.75, 0, { x: .3 }]], 1.6, undefined, dx);
    if (r.has('boing')) wins++;
  }
  say(wins / all > .7, `батут на бегу вслепую, друг свернулся раньше или позже на 0,3 с, до него 110..250: вышло ${wins} из ${all}`);
  let top = 0; const r = duo([[0, 1, { hold: 2 }], [.5, 0, { x: 1 }], [.52, 0, { up: 1, x: .5 }]], 2.2, undefined, 150);
  void r;
  for (const [name, down, need] of [['батут', false, 8.3], ['батут плюхом', true, 10.7]]) {
    top = 0; const lvl = flatland(), sim = createSim(lvl); sim.heroes[0].x = 600; sim.heroes[1].x = 640;
    play(lvl, [[0, 1, { hold: 2 }], [.5, 0, { up: 1 }], ...(down ? [[.95, 0, { down: 1 }]] : [])], 2.4, { sim, each: s => { top = Math.min(top, s.heroes[0].y); } });
    say(-top / T > need, `${name} с места: ${f(-top / T)} клетки`);
  }
  const late = duo([[.3, 0, { up: 1 }], [1.0, 1, { hold: 2 }]], 2, undefined, 20);
  say(late.has('boing') || late.has('head'), `свернулся в последний миг: ${late.has('boing') ? 'батут' : 'только голова'}`);
}
{
  const r = duo([[0, 1, { hold: 2 }], [.6, 0, { side: 1 }]], 1.4, undefined, 80);
  say(r.has('shot') && r.b.x > 20 * T, `снаряд улетел вправо: ${f(r.b.x / T, 1)}`);
  const l = duo([[0, 1, { hold: 2 }], [.6, 0, { side: -1 }]], .9, undefined, -80);
  say(l.has('shot') && l.b.x < 8 * T, `снаряд улетел влево: ${f(l.b.x / T, 1)}`);
  const wall = duo([[0, 1, { hold: 2 }], [.6, 0, { side: 1 }]], 2, b => b.put('wall', 18, 0, { w: 1.4, h: 6, hard: true }).foe('tsyk', 15, 0), 80);
  say(wall.has('break') && wall.has('foe', e => e.how === 'shot') && wall.b.x > 22 * T, `снаряд сбил врага, проломил стену и летит дальше: ${f(wall.b.x / T, 1)}`);
  const stone = duo([[0, 1, { hold: 2 }], [.6, 0, { side: 1 }]], 2, b => b.step(8), 80);
  say(stone.log.filter(e => e.type === 'shotwall').length === 1 && stone.b.x < 20 * T, 'от камня снаряд отскочил один раз');
  const out = duo([[0, 1, { hold: 2 }], [.6, 0, { side: 1 }], [.9, 1, { up: 1, hold: 0 }]], 1, undefined, 80);
  say(out.has('jump'), 'выпрыгнул из снаряда на лету');
  const sh = duo([[.2, 0, { side: 1 }]], .6, undefined, 70); say(sh.has('shove') && sh.b.x > 11.6 * T, 'друга толкнуло');
  const head = duo([[.2, 0, { up: 1 }]], 1.6, undefined, 6); say(head.has('head'), 'подскок на голове');
  const plukh = duo([[.2, 0, { up: 1 }], [.6, 0, { down: 1 }]], 1.4, undefined, 170);
  say(plukh.has('splat') && plukh.has('shove', e => e.up), 'друг подскочил от плюха');
}
{ // ладонь в ладонь
  const level = flatland(b => b.foe('ezh', 16, 0).foe('pod', 6, 0).put('cage', 14, 5, { voice: 1 }).put('wall', 18, 0, { w: 1, h: 4, hard: true })), sim = createSim(level);
  sim.meter = 1; sim.heroes[1].x = sim.heroes[0].x + 80; const r = play(level, [[.1, 0, { side: 1 }]], 1.6, { sim });
  say(r.has('five') && r.has('tararam') && r.log.filter(e => e.type === 'foe' && e.how === 'wave').length === 2 && r.has('cage') && r.has('break') && sim.power > 4 && sim.meter === 0, 'ладонь в ладонь: ТАРАРАМ снёс двух врагов, клетку и стену, начался кураж');
}
{ // пузырь, wipe, отставание
  const level = flatland(b => b.gap(6)); let r = play(level, [[0, 1, { x: 1 }]], 9);
  say(r.has('hurt', e => e.why === 'pit') && r.has('bubble') && r.has('pop') && !r.has('wipe'), `пропасть → пузырь → друг освободил через ${f(r.when('pop') - r.when('bubble'), 1)} с`);
  r = play(level, [[0, 1, { x: 1 }], [0, 0, { x: 1 }]], 6);
  say(r.has('wipe') && r.has('respawn') && r.a.ground && r.b.ground, `оба упали: wipe, через ${f(r.when('respawn') - r.when('wipe'), 1)} с стоят у отметки`);
  const long = flatland(b => b.flat(120)); r = play(long, [[0, 0, { x: 1 }]], 12);
  say(r.has('bubble') && r.has('pop') && r.when('pop') - r.when('bubble') < 4, `отставший прилетел: пузырь на ${f(r.when('bubble'), 1)} с, выпущен на ${f(r.when('pop'), 1)} с`);
}

{ // задел врага: hurt → пузырь → друг выпустил
  const r = play(flatland(b => b.foe('pod', 15, 0)), [[0, 0, { x: 1 }], [.5, 0, { x: 0 }]], 9), n = r.log.filter(e => e.type === 'hurt').length;
  say(n === 1 && near(r.when('bubble') - r.when('hurt'), .5, .03) && r.has('pop') && r.when('pop') - r.when('bubble') < 5, `враг → пузырь через 0,5 с → выпущен через ${f(r.when('pop') - r.when('bubble'), 1)} с`);
}

/* ---------- камера ---------- */
{
  const lvl = flatland(b => b.flat(150)); let y0 = null, sway = 0, jerk = 0, was = null, high = 0;
  play(lvl, [[0, 0, { x: 1 }], [0, 1, { x: 1 }], ...Array.from({ length: 9 }, (_, i) => [1.5 + i, i % 2, { up: 1 }])], 11, { each: (s, t) => {
    if (t > 1.4) { y0 ??= s.cam.y; sway = Math.max(sway, Math.abs(s.cam.y - y0) - Math.abs(s.cam.h - 1080) * .4); }
    const v = [s.cam.vx, s.cam.vy]; if (was && t > .1) jerk = Math.max(jerk, Math.hypot(v[0] - was[0], v[1] - was[1]) / DT);
    was = v; high = Math.max(high, s.cam.h);
  } });
  say(sway < 12, `камера: прыжки на ровном сдвигают её по высоте на ${f(Math.max(0, sway), 1)} единиц`);
  say(jerk < 9000, `камера: наибольшее ускорение ${f(jerk, 0)}`);
  say(high > 1160 && high <= 1500, `камера: на скорости отъезжает до ${f(high, 0)}`);
  let out = 0, all = 0;
  const hop = flatland(b => b.slope(12, 8).gap(5, -6).flat(8).step(-5).flat(10).slope(10, 7).gap(6).flat(20));
  play(hop, [[0, 0, { x: 1 }], [.3, 1, { x: 1 }], ...Array.from({ length: 14 }, (_, i) => [1 + i * .8, i % 2, { up: 1 }]), ...Array.from({ length: 14 }, (_, i) => [1.4 + i * .8, i % 2, { up: 1 }])], 12, { each: s => {
    const { x, y, h } = s.cam;
    for (const q of s.heroes) if (q.pose !== 'bubble' && q.y < s.level.bounds.y1) {
      all++; if (Math.abs(q.x - x) > h * 8 / 9 - 30 || q.y > y + h / 2 || q.y - 104 < y - h / 2) out++;
    }
  } });
  say(out / all < .02, `камера: герои за краем экрана ${f(out / all * 100, 1)} % времени на горках и ямах`);
}

{ // место, где уровень сам ставит камеру
  const lvl = flatland(b => b.flat(60).zone('cam', 40, 0, 20, 12, { high: 1450, dy: -120 })); let inZone = 0;
  const r = play(lvl, [[0, 0, { x: 1 }], [0, 1, { x: 1 }]], 7, { each: s => { if (Math.abs(s.heroes[0].x / T - 47) < 2) inZone = s.cam.h; } });
  say(inZone > 1380 && r.sim.cam.h < 1330, `камера: в своей зоне вид ${f(inZone, 0)}, после неё снова ${f(r.sim.cam.h, 0)}`);
}

/* ---------- конструктор ловит ошибки ---------- */
{
  const gate = (b, more) => b.put('gate', 14, 0, { id: 'g', w: 1, h: 5, ...more }), WRONG = {
    'предмет в земле': [b => b.put('drum', 5, -2, { w: 2, power: 5 }), /внутри земли/], 'нота в твёрдом': [b => b.note(5, -1), /нота в твёрдом/], 'земля на земле': [b => b.solid([[3, 3], [8, 3], [8, -3], [3, -3]]), /пересекаются/],
    'восьмёрка': [b => b.solid([[3, 9], [8, 9], [3, 5], [8, 5]]), /сама себя/], 'точки врозь': [b => b.put('string', 0, 0, { pts: [[5, 3], [4, 4], [9, 5]], speed: 900 }), /врозь/], 'ворота без колокола': [b => gate(b), /без колокола/],
    'колокол в никуда': [b => b.put('bell', 9, 2, { gate: 'zz' }), /такого нет/], 'один парный колокол': [b => gate(b.put('bell', 9, 2, { gate: 'g', duo: true })), /ровно два/], 'парные рядом': [b => gate(b.put('bell', 5, 2, { gate: 'g', duo: true }).put('bell', 9, 2, { gate: 'g', duo: true })), /ближе 14/],
    'враг в воздухе': [b => b.foe('tsyk', 9, 4), /висит/], 'неизвестный враг': [b => b.foe('kot', 9, 0), /нет такого врага/], 'неизвестный предмет': [b => b.put('stol', 9, 3), /такого предмета нет/], 'нет поля': [b => b.put('mover', 9, 3, { w: 3 }), /path/],
    'два одинаковых id': [b => b.foe('tsyk', 9, 0, { id: 'q' }).foe('tsyk', 12, 0, { id: 'q' }), /уже есть/], 'за краем': [b => b.note(900, 3), /за краем/], 'звучик дважды': [b => b.put('cage', 5, 3, { voice: 1 }).put('cage', 9, 3, { voice: 1 }), /уже есть/],
    'цветок без долей': [b => b.put('bloom', 9, 3, { w: 2 }), /beats/], 'не число': [b => b.put('drum', 5, NaN, { w: 2, power: 5 }), /не числа/], 'пушка в стену': [b => b.put('cannon', 17, 0, { deg: 55, power: 12 }).step(9), /стреляет в землю/], 'крутой склон': [b => b.slope(3, 6), /круче 50/]
  };
  const missed = Object.entries(WRONG).filter(([, [build, words]]) => {
    try { flatland(build); return true; } catch (e) { return !words.test(e.message); }
  }).map(([k]) => k);
  say(!missed.length, `конструктор ловит ошибок: ${Object.keys(WRONG).length - missed.length} из ${Object.keys(WRONG).length}${missed.length ? `, пропустил: ${missed.join(', ')}` : ''}`);
}

/* ---------- предметы ---------- */
const solo = (build, script, seconds, x = 10, y = 0) => {
  const level = flatland(build), sim = createSim(level, { heroes: 1 });
  Object.assign(sim.heroes[0], { x: x * T, y: -y * T }); if (y) sim.heroes[0].ground = false; let top = 0, low = 1e9;
  const r = play(level, script, seconds, { sim, each: s => { top = Math.max(top, -s.heroes[0].y / T); low = Math.min(low, -s.heroes[0].y / T); } });
  return { ...r, top, low, level };
};
{
  let r = solo(b => b.put('drum', 14, null, { w: 2, power: 6 }), [[0, 0, { x: 1 }]], 1.2);
  say(near(r.top, 6.7, .2) && r.has('drum'), `барабан на 6: ${f(r.top)} от земли`);
  r = solo(b => b.put('drum', 10, null, { w: 2, power: 6 }), [[.02, 0, { down: 1 }]], 1.4, 10, 5); say(near(r.top, 9.7, .3), `барабан плюхом: ${f(r.top)}`);
  r = solo(b => b.gap(16).string([[21, 1], [28, -1], [35, 1.5]]), [[0, 0, { x: 1 }], [.9, 0, { up: 1 }]], 4);
  say(r.has('grind') && r.a.x > 36 * T && !r.has('hurt'), 'струна провезла над пропастью');
  r = solo(b => b.sling(8.5, 1.5, 3, { power: 7 }), [], 1.5, 10, 4); say(r.has('spring') && r.top > 8, `рогатка бросила на ${f(r.top)}`);
  r = solo(b => b.pipe([[14, 1], [17, 6], [24, 8]], { vx: 300, vy: -600 }), [[0, 0, { x: 1 }]], 2);
  say(r.has('pipein') && r.has('pipeout') && r.top > 8, 'труба провезла и выплюнула');
  r = solo(b => b.put('cannon', 13, null, { deg: 60, power: 12 }), [[0, 0, { x: 1 }]], 6);
  say(r.has('shot') && near(r.when('shot') - r.when('pipein'), 4, .1), 'пушка: один выстрелила сама через 4 с');
  {
    const lvl = flatland(b => b.put('cannon', 14, null, { deg: 60, power: 12 })), s = createSim(lvl);
    s.heroes[0].x = 12 * T; s.heroes[1].x = 9 * T;
    const q = play(lvl, [[0, 0, { x: 1 }], [.8, 1, { x: 1 }], [1.1, 1, { side: 1 }]], 2.4, { sim: s });
    say(q.has('shot') && q.when('shot') < 1.5, 'пушка: друг бацнул, выстрел сразу');
    const sim = createSim(flatland(b => b.flat(20).put('cannon', 14, null, { deg: 20, power: 13 }))); // друг справа и бьёт навстречу стволу
    sim.heroes[0].x = 12 * T; sim.heroes[1].x = 15.6 * T; let vx = 0;
    const back = play(sim.level, [[0, 0, { x: 1 }], [.8, 0, { x: 0 }], [1.2, 1, { side: -1 }]], 1.5, { sim, each: s => { vx = s.heroes[0].vx; } });
    say(back.log.filter(e => e.type === 'shot').length === 1 && vx > 0, `пушка бьёт туда, куда смотрит ствол, с какой стороны ни бацни (${f(vx, 0)})`);
  }
  r = solo(b => b.put('wind', 10, 0, { w: 6, h: 10, force: 520 }), [[0, 0, { up: 1, hold: 2 }]], 4);
  say(r.top > 8 && r.top < 11.5, `ветер держит парящего на ${f(r.top)}`);
  r = solo(b => b.put('wall', 14, null, { w: 1, h: 5 }), [[0, 0, { x: 1 }], [.35, 0, { side: 1 }]], 1.2);
  say(r.has('break') && r.a.x > 16 * T && r.a.vx > 600, 'вата сломана бацом на бегу, скорость осталась');
  r = solo(b => b.put('wall', 14, null, { w: 1, h: 5, hard: true }), [[0, 0, { x: 1 }], [.35, 0, { side: 1 }]], 1.2);
  say(!r.has('break') && r.has('crack') && r.a.x < 13.6 * T, 'толстая вата от баца только треснула');
  r = solo(b => b.put('bell', 13, 0, { gate: 'g', time: 1.5 }).put('gate', 16, null, { id: 'g', w: 1, h: 6 }), [[.1, 0, { x: 1 }], [.3, 0, { side: 1 }]], 1.6);
  say(r.has('gate', e => e.on) && r.a.x > 17 * T, 'колокол открыл ворота, успел пробежать');
  r = solo(b => b.put('bell', 13, 0, { gate: 'g', time: 1 }).put('gate', 16, null, { id: 'g', w: 1, h: 6 }), [[.2, 0, { x: 1 }], [.35, 0, { side: 1, x: 0 }]], 3);
  say(r.has('gate', e => !e.on) && r.sim.things.find(t => t.id === 'g').solid, 'ворота закрылись по времени');
  {
    const lvl = flatland(b => b.put('bell', 18, 0, { gate: 'g', duo: true }).put('bell', 3, 0, { gate: 'g', duo: true }).put('gate', 19.5, null, { id: 'g', w: 1, h: 6 })), two = () => {
      const s = createSim(lvl); s.heroes[0].x = 16.2 * T; s.heroes[1].x = 4.8 * T; return { sim: s };
    };
    const q = play(lvl, [[.1, 0, { side: 1 }], [1, 1, { side: -1 }]], 1.4, two()), one = play(lvl, [[.1, 0, { side: 1 }]], 2, two());
    say(q.has('gate') && !one.has('gate'), 'парные колокола: вдвоём открыли, одним нет');
  }
  r = solo(b => b.gap(8).put('bloom', 24, 0, { w: 3, beats: 8 }), [], 5, 24, 1);
  say(r.a.pose === 'bubble' || r.has('hurt') || r.has('wipe'), 'цветок закрылся, и герой упал');
  r = solo(b => b.put('mover', 0, 0, { w: 3, path: [[10, 2], [16, 4]], beats: 8 }), [], 1.9, 10, 2.5);
  say(r.a.on === 'mover1' && r.a.x > 15 * T, `площадка везёт (${f(r.a.x / T, 1)})`);
  r = solo(b => b.put('crumble', 10, 3, { w: 3 }), [], 5, 10, 3.5);
  say(r.has('crumble') && near(r.a.y, 0, 1) && !r.sim.things.find(t => t.type === 'crumble').gone, `рассыпалась через ${f(r.when('crumble'))} с и вернулась`);
  r = solo(b => b.put('disc', 10, 3, { r: 2, beats: 8 }), [], .8, 10, 5.5); say(r.a.x > 10.3 * T, 'пластинка повезла вправо');
  r = solo(b => b.put('eq', 10, 0, { w: 2, h: 5, beats: 4 }), [], 6, 10, 6); let gone = 0;
  say(r.a.on === 'eq1' && !r.has('hurt'), 'столбик держит и на подъёме, и на спуске'); void gone;
  {
    const lvl = flatland(b => b.put('seesaw', 10, .8, { half: 2.4 })), s = createSim(lvl);
    Object.assign(s.heroes[0], { x: 8.4 * T, y: -100, ground: false });
    Object.assign(s.heroes[1], { x: 11.7 * T, y: -330, ground: false }); let top = 0;
    const q = play(lvl, [[.02, 1, { down: 1 }]], 1.5, { sim: s, each: z => { top = Math.max(top, -z.heroes[0].y / T); } });
    say(top > 9 && q.has('spring'), `качели плюхом бросили на ${f(top)}`);
  }
  r = solo(b => b.put('thorns', 14, null, { w: 2, h: .8 }), [[0, 0, { x: 1 }]], 1); say(r.has('hurt', e => e.why === 'thorns'), 'шипы колют');
  r = solo(b => b.put('cage', 13, 1, { voice: 2 }).checkpoint(15), [[0, 0, { x: 1 }], [.2, 0, { side: 1 }]], 1);
  say(r.sim.got.length === 1 && r.sim.checkpoint === 1, 'звучик свободен, отметка запомнилась');
}
{ // враги
  const hit = (kind, script, x = 10, y = 0, at = 13) => solo(b => b.foe(kind, at, kind === 'mol' ? 1 : 0), script, 1.2, x, y);
  say(hit('tsyk', [], 13, 4).has('foe', e => e.how === 'stomp'), 'на цыка прыгнули'); say(hit('tsyk', [[0, 0, { x: 1 }]]).has('hurt'), 'в цыка врезались');
  say(hit('ezh', [], 13, 4).has('hurt'), 'на ежа прыгать нельзя'); say(hit('ezh', [[0, 0, { x: 1 }], [.12, 0, { side: 1 }]]).has('foe'), 'ежа можно бацнуть');
  say(hit('pod', [[0, 0, { x: 1 }], [.12, 0, { side: 1 }]]).has('shield'), 'подушка спереди держит бац');
  say(hit('pod', [[0, 0, { x: -1 }], [.12, 0, { side: -1 }]], 16).has('foe'), 'подушку сзади берёт');
  say(hit('pod', [], 13, 4).has('foe'), 'подушку сверху берёт');
  const roll = solo(b => b.slope(8, -5).foe('tsyk', 34, -5), [[0, 0, { x: 1 }], [.6, 0, { hold: 2 }]], 3.4);
  say(roll.has('foe', e => e.how === 'ball'), 'клубок с горки сбил цыка');
  const row = (gap, ...cs) => flatland(b => { b.gap(gap); for (const c of cs) b.foe('mol', G + c, -.9); });
  let level = row(29, 6.6, 14.6, 22.6), far = 0, best = 0; // цепочка: прыжок, отскок, дальше только палец вправо
  const first = .8;
  for (let i = 0; i < 16; i++) {
    const r = play(level, [[0, 0, { x: 1 }], [first + i * .02, 0, { up: 1 }]], 5, { heroes: 1 }), n = r.log.filter(e => e.type === 'foe').length;
    if (r.a.x > (G + 29) * T && !r.has('hurt')) far++; best += n;
  }
  say(far >= 11, `над тремя молями через 8 клеток, только палец вправо: ${far} из 16 моментов прыжка за 0,3 с (отскоков ${best})`);
  level = row(36, 6.6, 17.1, 27.6);
  let chain = 0;
  for (let at = first; at < first + .31; at += .02) {
    const sim = createSim(level, { heroes: 1 }); let wait = 0, ok = false;
    for (let i = 0; i < 600; i++) {
      const h = sim.heroes[0], me = { x: 1 }; if (i === Math.round(at / DT)) me.up = 1;
      if (sim.events.some(e => e.type === 'foe')) wait = .4; sim.events.length = 0;
      if (wait > 0 && (wait -= DT) <= 0) me.side = 1; sim.step(DT, [me]);
      if (h.x > (G + 36) * T && h.pose !== 'bubble' && h.pose !== 'hurt') { ok = true; break; }
    }
    if (ok) chain++;
  }
  say(chain >= 11, `моль, бац, моль, бац через 10,5 клеток: ${chain} из 16 моментов прыжка`);
}

/* ---------- уровень-бег ---------- */
{
  const level = shortRun(), { run } = level, sim = createSim(level); let beat = 0, off = 0, land = null, up = null;
  for (let i = 0; i < 480; i++) {
    beat += DT * level.bpm / 60; const go = up === null && beat >= 1; if (go) up = beat;
    sim.step(DT, [{ up: go ? 1 : 0 }, {}], beat);
    if (up !== null && land === null && beat > up + .3 && sim.heroes[0].ground) land = beat - up;
    if (beat < 4) off = Math.max(off, Math.abs(sim.heroes[1].x - placeAt(run, beat) + N.lane));
  }
  say(near(land, 2, .03), `прыжок в беге длится ${f(land, 3)} доли`); say(off < 6, `место держится за песней с точностью ${f(off, 1)} единиц`);
  const s = createSim(level); beat = 0; let rewind = null, camOk = 0;
  for (let i = 0; i < 4000 && !rewind; i++) {
    beat += DT * level.bpm / 60; s.step(DT, [{}, {}], beat);
    camOk = Math.max(camOk, Math.abs(s.cam.x - placeAt(run, beat) - s.cam.h * s.aspect * .17));
    rewind = s.events.find(e => e.type === 'rewind'); s.events.length = 0;
  }
  say(rewind && rewind.beat === 0, `никто не жмёт: rewind на долю ${rewind?.beat}`); s.jump(rewind.beat);
  say(s.heroes.every(h => h.pose === 'run' && h.ground === false || h.ground) && near(s.heroes[0].x, placeAt(run, 0) + N.lane, 2), 'jump вернул обоих к началу куска');
}

await checkRuns(say);

/* ---------- сквозь себя не пропускает ---------- */
{
  const box = flatland(b => b.flat(4).island(20, 8.5, 1, 8.5, { mat: 'alt' }).island(6, 9, 12, .4, { mat: 'alt' }).put('wall', 4, 0, { w: .5, h: 8, hard: true }));
  let leaks = 0, tests = 0; const rnd = random(5);
  for (let i = 0; i < 4000; i++) {
    const s = createSim(box, { heroes: 1 }), h = s.heroes[0], x = (6 + rnd() * 11) * T, y = -(1 + rnd() * 5) * T, a = rnd() * 6.283, v = 1200 + rnd() * 600;
    Object.assign(h, { x, y, ground: false, vx: Math.cos(a) * v, vy: Math.sin(a) * v, pose: rnd() < .5 ? 'shot' : 'jump', shotT: .5, bounced: true, lock: 1, dir: 1 });
    tests++;
    for (let f = 0; f < 60; f++) {
      s.step(DT, [{ x: Math.sign(h.vx) }]);
      const why = h.y > 2 ? 'пол' : deepIn(box, h.x, h.y - 40) ? 'внутри' : h.x > 20 * T && h.y > -5.5 * T ? 'стена' : 'вата';
      if (h.y > 2 || deepIn(box, h.x, h.y - 40) || h.x > 20 * T && h.y > -5.5 * T || s.things[0].gone === false && Math.abs(h.x - 4 * T) < 10 && h.y > -7 * T) {
        leaks++;
        if (leaks < 6) console.log('          ', why, i, f, h.pose, (x / T).toFixed(2), (y / T).toFixed(2), a.toFixed(2), v.toFixed(0), '→', (h.x / T).toFixed(2), (h.y / T).toFixed(2));
        break;
      }
    }
  }
  say(!leaks, `${tests} бросков на 1200–1800 в стены, пол, тонкую плиту и вату: насквозь ${leaks}`);
}

/* ---------- случайная игра ---------- */
{
  const run = (level, seed, seconds, each) => {
    const sim = createSim(level), rnd = random(seed), men = [monkey(rnd, .7), monkey(rnd, .65)]; let beat = 0;
    const start = performance.now();
    for (let i = 0; i < seconds / DT; i++) {
      beat += DT * level.bpm / 60; sim.step(DT, men.map(m => m()), beat);
      const re = sim.events.find(e => e.type === 'rewind'); if (re) { beat = re.beat; sim.jump(beat); }
      if (each) each(sim, i); sim.events.length = 0; if (sim.phase === 'win') break;
    }
    return { sim, ms: performance.now() - start };
  };
  const level = playground(), cps = level.things.filter(t => t.type === 'checkpoint');
  let nan = 0, sunk = 0, stuck = 0, longest = 0, sims = 0, far = 0; const where = new Set(), poses = new Set();
  const parts = Math.ceil(minutes * 60 / 60);
  for (let p = 0; p < parts; p++) {
    const sim = createSim(level), rnd = random(100 + p), men = [monkey(rnd, .7), monkey(rnd, .65)], cp = p % (cps.length + 1);
    if (cp) { sim.checkpoint = cp; sim.respawn(); } const still = [0, 0], last = [[0, 0], [0, 0]];
    for (let i = 0; i < 60 / DT; i++) {
      sim.step(DT, men.map(m => m())); sims++; sim.events.length = 0;
      sim.heroes.forEach((h, n) => {
        poses.add(h.pose); if (![h.x, h.y, h.vx, h.vy, sim.cam.x, sim.cam.y, sim.cam.h].every(Number.isFinite)) nan++;
        if (h.pose !== 'bubble' && h.pose !== 'pipe' && h.pose !== 'hurt' && h.held < 0 && (deepIn(level, h.x, h.y - 34) || h.ground && deepIn(level, h.x, h.y - 3))) {
          sunk++; where.add(`${h.pose} ${f(h.x / T, 1)},${f(-h.y / T, 1)} (семя ${100 + p}, шаг ${i})`);
        }
        if (h.pose === 'jump' || h.pose === 'fall' || h.pose === 'shot' ? Math.hypot(h.x - last[n][0], h.y - last[n][1]) < .3 : false) {
          still[n]++;
          if (still[n] === 60) { stuck++; where.add(`висит ${h.pose} ${f(h.x / T, 1)},${f(-h.y / T, 1)} (семя ${100 + p})`); }
          longest = Math.max(longest, still[n]);
        } else still[n] = 0;
        last[n] = [h.x, h.y]; far = Math.max(far, h.x);
      }); if (sim.phase === 'win') break;
    }
  }
  say(!nan && !sunk && !stuck, `${f(sims * DT / 60, 0)} минут случайной игры на полигоне: NaN ${nan}, в земле ${sunk}, висят ${stuck}, самое дальнее ${f(far / T, 0)} клеток, поз ${poses.size}: ${[...poses].join(' ')}`);
  for (const w of [...where].slice(0, 12)) console.log('         ', w);
  { // уровень-бег наугад: ни NaN, ни провалов, отсчёт назад всегда срабатывает
    const lvl = shortRun(); let odd = 0, back = 0, wins = 0;
    for (let s = 0; s < Math.max(4, minutes); s++) {
      const { sim } = run(lvl, 40 + s, 60, z => {
        for (const h of z.heroes) if (!Number.isFinite(h.x + h.y) || h.pose !== 'bubble' && h.pose !== 'hurt' && deepIn(lvl, h.x, h.y - 34)) odd++;
        if (z.events.some(e => e.type === 'rewind')) back++;
      });
      if (sim.phase === 'win') wins++;
    }
    say(!odd && back > 0, `уровень-бег наугад: плохих шагов ${odd}, откатов ${back}, доиграно ${wins}`);
  }
  { // погоня вбок и вверх
    const side = flatland(b => {
      b.flat(60); b.checkpoint(15); b.chase({ from: 18, to: 70, speed: 520 });
    }), up = flatland(b => { for (let i = 0; i < 14; i++) b.ledge(6 + i % 2 * 5, 3 * (i + 1), 5); b.chase({ dir: 'up', from: 4, to: 40, speed: 200 }); });
    const idle = play(side, [[0, 0, { x: 1 }], [1.2, 0, { x: 0 }]], 9), fast = play(side, [[0, 0, { x: 1 }], [0, 1, { x: 1 }]], 9);
    say(idle.has('hurt', e => e.why === 'chase') && idle.has('respawn') && !fast.has('hurt') && fast.a.x > 70 * T, 'погоня: стоящего догнала, бегущих нет');
    const sim = createSim(up); sim.heroes[0].y = sim.heroes[1].y = -9.2 * T;
    for (const h of sim.heroes) { h.x = 8 * T; h.ground = false; } const r = play(up, [], 9, { sim });
    say(r.has('chase') && r.has('hurt', e => e.why === 'chase'), 'погоня снизу вверх догоняет стоящих');
  }
  { // столбик под потолком зажимает: пузырь, а не вечный застрял
    const r = solo(b => b.put('eq', 10, 0, { w: 2, h: 5, beats: 6 }).roof(8, 5.6, 4, 1), [], 6, 10, 2);
    say(r.has('hurt', e => e.why === 'crush') && Number.isFinite(r.a.y), 'столбик прижал к потолку: пузырь');
    const d = solo(b => b.put('eq', 10, 0, { w: 2, h: 4, beats: 6 }), [[2, 0, { down: 1 }], [3, 0, { down: 1 }]], 5, 10, 5);
    say(!d.has('hurt') && d.a.on === 'eq1', 'свайп вниз на столбике не роняет внутрь');
  }
  const a = run(level, 7, 60), b = run(level, 7, 60); say(sameState(a.sim, b.sim), 'два одинаковых прогона совпали до последнего знака');
  const r1 = run(shortRun(), 9, 60), r2 = run(shortRun(), 9, 60); say(sameState(r1.sim, r2.sim), 'и в уровне-беге тоже');
  const c = createSim(level), copy = c.clone(), m = [{ x: 1, up: 1 }, { x: -1 }];
  for (let i = 0; i < 200; i++) c.step(DT, i % 40 ? [{ x: 1 }, { x: -1 }] : m);
  for (let i = 0; i < 200; i++) copy.step(DT, i % 40 ? [{ x: 1 }, { x: -1 }] : m);
  say(sameState(c, copy), 'копия идёт так же, как оригинал');
  const speed = run(level, 3, 120); say(speed.ms / (120 / DT) < .03, `шаг двух героев: ${f(speed.ms / (120 / DT) * 1000, 1)} мкс`);
  const big = new Build({ id: 'big', name: '' }); for (let i = 0; i < 28; i++) big.flat(6).hill(8, 2).gap(4).flat(4);
  for (let i = 0; i < 100; i++) big.island(5 + i * 6, 7 + i % 3, 3, 1, { round: .4 }).foe('tsyk', 3 + i * 6, 7 + i % 3).note(4 + i * 6, 12);
  big.flat(5).gong(big.mark().c - 2); const bl = big.done({ soft: true }), bs = run(bl, 5, 60);
  say(bs.ms / (60 / DT) < .04, `шаг на уровне ${f(bl.bounds.x1, 0)} единиц и ${bl.solids.length} многоугольников: ${f(bs.ms / (60 / DT) * 1000, 1)} мкс`);
}
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;
