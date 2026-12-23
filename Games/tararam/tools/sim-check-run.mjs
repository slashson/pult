// Проверки уровней-бегов и Цыца, зовёт их sim-check.mjs. Отдельно: node Games/tararam/tools/sim-check-run.mjs
import { fileURLToPath } from 'node:url';
import { createSim, DT, T, random, monkey, deepIn, sameState, Build } from './sim-lab.mjs';
import { N } from '../public/numbers.js';
import { solveRun } from './sim-solve-run.mjs';

const RUNS = ['bor-3', 'gory-3', 'disko-3', 'chas-2'], own = async id => (await import(`../public/levels-${id}.js`)).default;
const step = (sim, beat, acts = [{}, {}]) => sim.step(DT, acts, beat);
// Каждый кирпичик отдельно, на пяти скоростях
const BRICKS = {
  hop: b => b.hop(8), 'hop вверх': b => b.hop(8, { dh: 1 }), hops: b => b.hops(8, [1, -1, -1, -3]), glide: b => b.glide(8, { dh: -2 }), gust: b => b.gust(8), moths: b => b.moths(8, 3), rail: b => b.rail(8, 5, { dh: -3, kink: .4 }),
  rails: b => b.rails(8, [{ beats: 2 }, { beats: 2, dh: 1 }, { beats: 3, slope: -2 }]), stomp: b => b.stomp(8, 3), spikes: b => b.spikes(8), bell: b => b.bell(8), bac: b => b.walls(8, 3), foeOn: b => b.foeOn(8).foeOn(10, 'ezh'),
  plukh: b => b.plukh(9), toss: b => b.toss(8, { dh: 1 }), 'toss 4': b => b.toss(8, { beats: 4, dh: 3 }), roll: b => b.roll(8, 3), 'roll вниз': b => b.roll(8, 3, { dh: -4 }), bridge: b => b.bridge(8, 4), bloom: b => b.steps(8, [0, 1, 0]),
  eq: b => b.steps(8, [1, 1, -1], 'eq'), isle: b => b.steps(8, [0, 1], 'isle'), ledge: b => b.steps(8, [1, -1], 'ledge'), spring: b => b.spring(8), tube: b => b.tube(8), high: b => b.flat(60).high(8, 8, { holes: [12] })
};
// Короткий уровень с Цыцем: подлёты на 12, 28 и 48, последний ТАРАРАМ на 76
const duel = () => new Build({ id: 'duel', kind: 'run', bpm: 156, beats: 84 }).hop(6).tsyts(12).foeOn(15).rest(20).bac(24).tsyts(28).hop(32).rest(36).post(40).hop(41).tsyts(48).rest(56).post(62).hop(64).finale(76).end().done();
const JUMPS = [6, 32, 41, 64].map(n => ['up', n, 2]), WALLS = [15, 24].map(n => ['side', n, 2]);
function fight(level, acts, { from = 0, to = 90 } = {}) { // acts: [что, доля, кто (0, 1, 2 оба)]
  const sim = createSim(level), log = [], per = 60 / level.bpm; let beat = from; if (from) sim.jump(from);
  for (let f = 0; beat < to; f++) {
    const me = [{}, {}];
    for (const [k, b, who] of acts) if (Math.round((b - from) * per / DT) === f) for (const i of [0, 1]) if (who === 2 || who === i) me[i][k] = 1;
    beat = from + (f + 1) * DT / per; step(sim, beat, me); for (const e of sim.events) log.push({ ...e, beat }); sim.events.length = 0;
  }
  return { sim, log, how: h => log.filter(e => e.type === 'boss' && e.how === h), first: t => log.find(e => e.type === t)?.beat ?? NaN };
}

export async function checkRuns(say) {
  const near = (v, to, d) => Math.abs(v - to) <= d, bad = [];
  for (const bpm of [112, 126, 140, 150, 168]) for (const [name, build] of Object.entries(BRICKS)) {
    const b = new Build({ id: name, kind: 'run', bpm, beats: 40 }); build(b); b.to(Math.ceil(b.now()) + 2); b.run.beats = Math.ceil(b.now()); b.end();
    const r = solveRun(b.done(), { silent: true, quick: true }), thin = r.rows?.filter(q => Math.min(q.early, q.late) < .1) ?? [];
    if (!r.ok || thin.length) bad.push(`${name} на ${bpm}: ${r.text || thin.map(q => `${q.kind} ${q.early.toFixed(2)}/${q.late.toFixed(2)}`)}`);
  }
  say(!bad.length, `кирпичики бега: ${Object.keys(BRICKS).length} видов на 112, 126, 140, 150 и 168 ударах, запас у обоих не меньше 0,1 с${bad.length ? `. Плохо: ${bad.join('; ')}` : ''}`);

  for (const id of RUNS) {
    const level = await own(id), r = solveRun(level, { silent: true, fast: true }), kinds = new Set(level.accents.map(a => a.kind)), long = (level.run.beats + N.runUp) * 60 / level.bpm;
    say(r.ok, `${id}: проходится как задумано, со всех отметок и со смелыми местами${r.ok ? '' : `. ${r.text}`}`);
    say(long >= 70 && long <= 100 && kinds.size >= 6 && level.total.cages === 3, `${id}: ${long.toFixed(0)} с, видов ударений ${kinds.size}, звучиков ${level.total.cages}`);
    const sim = createSim(level); sim.jump(-6); let least = 1e9, fell = 0, cam = 0; // отсчёт 3-2-1
    for (let beat = -6; beat < 4;) {
      beat += DT * level.bpm / 60; step(sim, beat); least = Math.min(least, ...sim.heroes.map(h => h.x - level.bounds.x0));
      fell += sim.events.filter(e => e.type === 'bubble' || e.type === 'rewind').length; sim.events.length = 0;
      cam = Math.max(cam, level.bounds.x0 - (sim.cam.x - sim.cam.h * sim.aspect / 2));
    }
    say(!fell && least > 200 && cam < 1, `${id}: отсчёт с доли -6, до левого края ${(least / T).toFixed(0)} клеток, никто не упал`);
  }

  { // ладонь в ладонь на бегу, полосы разведены
    const b = new Build({ id: 'five', kind: 'run', bpm: 150, beats: 20 }).end(), sim = createSim(b.done()); let five = 0, gap = 1e9; sim.meter = 1;
    for (let f = 0, beat = 0; beat < 8; f++) {
      beat = (f + 1) * DT * 2.5; step(sim, beat, [{ side: Math.round(4 / 2.5 / DT) === f ? 1 : 0 }, {}]);
      five += sim.events.filter(e => e.type === 'tararam').length; sim.events.length = 0;
      if (beat > 2 && beat < 3.5) gap = Math.min(gap, sim.heroes[0].x - sim.heroes[1].x);
    }
    say(five === 1 && near(gap, 2 * N.lane, 6), `ладонь в ладонь на бегу срабатывает, между героями ${gap.toFixed(0)} единиц`);
  }

  { // Цыц
    const level = duel(), hits = [12, 28, 48].map(n => ['side', n, 2]), base = [...JUMPS, ...WALLS];
    const a = fight(level, [...base, ...hits, ['side', 76.2, 1]]);
    say(a.how('hit').length === 3 && a.how('hit')[2].n === 3 && !a.how('miss').length && near(a.first('five'), 76.2, .1) && a.how('fall').length === 1, `Цыц: три попадания, последний ТАРАРАМ по бацу второго на доле ${a.first('five').toFixed(1)}`);
    say(near(a.first('win'), 88, .1) && a.sim.boss.pose === 'dance', `Цыц упал и пляшет, уровень кончился на доле ${a.first('win').toFixed(1)}`);
    const m = fight(level, [...base, ['side', 20, 0], ['side', 28, 0], ['side', 56, 1]]);
    say(m.how('hit').length === 3 && m.how('miss').length === 2, `Цыц: промах на 12 и 48, попали со второй попытки на 20 и 56. Попаданий ${m.how('hit').length}, «цыц» ${m.how('miss').length}`);
    const n = fight(level, base);
    say(!n.how('hit').length && n.how('miss').length === 6 && near(n.first('tararam'), 84, .1) && n.how('fall').length === 1 && near(n.first('win'), 88, .1), `Цыц: ни разу не попали, ТАРАРАМ сам на доле ${n.first('tararam').toFixed(1)}, уровень всё равно пройден`);
    let early = 9, late = 9; // окно каждого в одиночку
    for (const who of [0, 1]) for (const way of [-1, 1]) {
      let d = 0;
      while (d < .6 && fight(level, [JUMPS[0], ['side', 12 + way * (d + .01) * 2.6, who]], { to: 13 }).how('hit').length) d += .01;
      if (way < 0) early = Math.min(early, d); else late = Math.min(late, d);
    }
    say(early > .1 && late > .15 && early + late > .3, `Цыц: окно удара ${early.toFixed(2)} с до доли и ${late.toFixed(2)} с после, у худшего из двоих`);
    const r = createSim(level); r.jump(-6);
    for (let beat = -6; beat < 30; beat += DT * 2.6) step(r, beat + DT * 2.6, near(beat, 12, .02) || near(beat, 28, .02) ? [{ side: 1 }, {}] : near(beat, 6, .02) ? [{ up: 1 }, { up: 1 }] : near(beat, 15, .02) || near(beat, 24, .02) ? [{ side: 1 }, { side: 1 }] : undefined);
    const was = r.boss.hits; r.jump(24); const kept = r.boss.hits; r.jump(0);
    say(was === 2 && kept === 1 && r.boss.hits === 0, `Цыц: откат на долю 24 помнит попадание на 12 и забывает то, что на 28: ${was} → ${kept} → ${r.boss.hits}`);
  }

  { // наугад по финалу: ни NaN, ни провалов, два прогона одинаковы
    const level = await own('chas-2'); let nan = 0, sunk = 0, wins = 0, back = 0; const ends = [];
    for (const seed of [1, 1, 2, 3, 4]) {
      const sim = createSim(level), rnd = random(seed), men = [monkey(rnd), monkey(rnd)]; let beat = -6; sim.jump(-6);
      const from = seed % 2 ? -6 : 160; if (from > 0) { beat = from; sim.jump(from); }
      for (let i = 0; i < 90 / DT && sim.phase === 'play'; i++) {
        step(sim, beat += DT * 2.6, men.map(m => m())); const re = sim.events.find(e => e.type === 'rewind');
        if (re) { back++; if (back % 40 === 39) beat = 190; else beat = re.beat; sim.jump(beat); } sim.events.length = 0;
        if (![sim.boss.x, sim.boss.y, ...sim.heroes.flatMap(h => [h.x, h.y])].every(Number.isFinite)) nan++;
        for (const h of sim.heroes) if (!['bubble', 'hurt', 'pipe'].includes(h.pose) && h.held < 0 && deepIn(level, h.x, h.y - 34)) sunk++;
      }
      wins += sim.phase === 'win'; ends.push(sim); if (ends.length === 1) back = 0;
    }
    say(!nan && !sunk, `финал наугад: NaN ${nan}, в земле ${sunk}, откатов ${back}, доиграно ${wins} из 5`);
    say(sameState(ends[0], ends[1]) && JSON.stringify(ends[0].boss) === JSON.stringify(ends[1].boss), 'финал: два одинаковых прогона совпали вместе с Цыцем');
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let bad = 0; await checkRuns((ok, text) => { if (!ok) bad++; console.log(`${ok ? 'Верно ' : 'НЕ ТАК'}  ${text}`); });
  console.log(bad ? `Не так: ${bad}` : 'Всё верно');
}
