// Уровень-бег: играет так, как задумано ударениями (level.accents), и меряет, сколько времени прощает каждое место каждому из двоих. Зовёт её sim-solve.mjs
// Проверяет ещё старт с отсчётом (доля -6), начало с каждой отметки, смелые места (level.dares) и толпу обычных людей, которые опаздывают и ошибаются
import { createSim, DT } from '../public/sim.js';
import { caught } from '../public/sim-hero.js';
import { placeAt, lane, backTo } from '../public/sim-run.js';
import { N } from '../public/numbers.js';
import { random } from './sim-lab.mjs';

const NONE = [0, 0], asInput = a => ({ x: a[0], hold: a[1], up: a[2] ?? 0, side: a[3] ?? 0, down: a[4] ?? 0 });
const UP = [0, 0, 1, 0, 0], BAC = [0, 0, 0, 1, 0], DOWN = [0, 0, 0, 0, 1], EDGE = 55; // EDGE: дальше 0,46 с запас не меряем
const press = (from, till, first) => Array.from({ length: Math.max(1, Math.round((till - from) / DT)) }, (_, i) => [from + i * DT, i || !first ? [0, i * DT > .12 ? 2 : 1] : first]);

// Что делает рука на ударении: [[секунды от доли, вход], …]
const HAND = {
  jump: () => [[0, UP]], glide: (b, long) => press(0, long * b, [0, 1, 1, 0, 0]), bac: () => [[0, BAC]], foe: () => [[0, BAC]], bell: () => [[0, BAC]], boss: () => [[0, BAC]], tararam: () => [[0, BAC]],
  plukh: b => [[-1.25 * b, UP], [-.225, DOWN]], ball: (b, long) => press(-.1, long * b)
};
export const marksOf = level => list => list.map(a => ({ ...a, moves: HAND[a.kind]?.(60 / level.bpm, a.long ?? 1) ?? [] })).filter(a => a.moves.length).sort((a, b) => a.beat - b.beat);

/* ---------- один прогон ---------- */
export class Game {
  constructor(level, from = 0) {
    this.level = level; this.per = 60 / level.bpm; this.from = from; this.sim = createSim(level); this.f = 0; if (from) this.sim.jump(from);
  }
  at(beat, dt = 0) { return Math.round(((beat - this.from) * this.per + dt) / DT); }
  beat(f = this.f) { return this.from + f * DT / this.per; }
  // Ладони на весь прогон: сначала какие кадры чем заняты. shift: { n: сдвиг в кадрах } для одного движения
  lay(marks, n = -1, d = 0) {
    const out = new Map(); marks.forEach((m, i) => { for (const [dt, input] of m.moves) out.set(this.at(m.beat, dt) + (i === n ? d : 0), input); }); return out;
  }
  // Играть до кадра to. Вернёт, кто и где сбился, или null
  play(hands, to) {
    const { sim } = this;
    while (this.f < to) {
      sim.step(DT, hands.map(h => asInput(h.get(this.f) ?? NONE)), this.beat(++this.f)); const h = lost(sim);
      if (h) return { who: h.i, beat: this.beat(), why: h.why };
    }
    return null;
  }
  fork() { const g = Object.assign(Object.create(Game.prototype), this); g.sim = this.sim.clone(); return g; }
}
const lost = sim => sim.beat < 0 ? null : sim.heroes.find(h => caught(h) || sim.beat < sim.run.beats && placeAt(sim.run, sim.beat) + lane(h) - h.x > 230);
const near = (level, beat) => level.accents.filter(a => Math.abs(a.beat - beat) < 4).map(a => `${a.kind} на ${a.beat}`).join(', ') || 'ударений рядом нет';

// Запас первого и второго на каждом движении: сдвигаем одно, остальное и напарник точны. good: что ещё должно случиться
function margins(level, marks, { from = 0, until = Infinity, only = null, base = marks, good = () => true } = {}) {
  const game = new Game(level, 0), rows = [], straight = game.lay(marks), pal = game.lay(base);
  marks.forEach((m, n) => {
    if (m.beat < from || m.beat > until || only && !only.includes(m)) return;
    const first = game.at(m.beat, m.moves[0][0]), start = Math.max(0, first - 60), next = marks[n + 1], to = Math.max(next ? game.at(next.beat, next.moves[0][0]) + 40 : 0, game.at(m.beat, m.moves.at(-1)[0]) + 110);
    if (start > game.f) game.play([straight, pal], start); const row = { beat: m.beat, kind: m.kind, early: 9, late: 9 };
    for (const who of base === marks ? [0, 1] : [0]) {
      const ok = d => {
        const g = game.fork(), mine = g.lay(marks, n, d), hands = who ? [straight, mine] : [mine, pal];
        return !g.play(hands, to) && (m.kind !== 'boss' || g.sim.boss.log.some(r => r.beat === m.beat && r.how === 'hit')) && good(g.sim, m);
      };
      let early = 0, late = 0; while (early < EDGE && ok(-early - 1)) early++; while (late < EDGE && ok(late + 1)) late++;
      row.early = Math.min(row.early, early * DT); row.late = Math.min(row.late, late * DT);
    }
    rows.push(row);
  });
  return rows;
}

/* ---------- толпа ---------- */
// Обычные люди: у каждого своё опоздание 0,02..0,1 с, рука дрожит на 0,045 с, каждое тридцатое движение забыто. Новички: опоздание до 0,14, дрожь 0,07, забыто каждое двенадцатое
export function crowd(level, { pairs = 12, seed = 5, lag = .08, shake = .045, miss = .033 } = {}) {
  const rnd = random(seed), gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(Math.PI * 2 * rnd()), marks = marksOf(level)(level.accents), spots = new Map();
  let rewinds = 0, bubbles = 0, worst = 0, hits = 0, stuck = 0;
  for (let p = 0; p < pairs; p++) {
    const late = [.02 + rnd() * lag, .02 + rnd() * lag], g = new Game(level, -6); let mine = 0;
    const hands = () => late.map(l => {
      const out = new Map();
      for (const m of marks) {
        if (rnd() < miss) continue; const d = l + gauss() * shake + (rnd() < .01 ? .25 : 0);
        for (const [dt, input] of m.moves) out.set(g.at(m.beat, dt + d), input);
      }
      return out;
    });
    let now = hands();
    for (let guard = 0; guard < 150000 && g.sim.phase === 'play'; guard++) {
      g.sim.step(DT, now.map(h => asInput(h.get(g.f) ?? NONE)), g.beat(++g.f));
      for (const e of g.sim.events) {
        if (e.type === 'bubble') { bubbles++; const b = Math.round(g.beat()); spots.set(b, (spots.get(b) ?? 0) + 1); }
        if (e.type === 'rewind') { mine++; if (mine > 40) { stuck++; guard = 1e9; } g.from = e.beat; g.f = 0; g.sim.jump(e.beat); now = hands(); break; }
      }
      g.sim.events.length = 0;
    }
    rewinds += mine; worst = Math.max(worst, mine); hits += g.sim.boss?.hits ?? 0;
  }
  return { rewinds: rewinds / pairs, bubbles: bubbles / pairs, worst, stuck, hits: hits / pairs, spots: [...spots].sort((a, b) => b[1] - a[1]).slice(0, 8) };
}

/* ---------- всё вместе ---------- */
export function solveRun(level, { silent = false, quick = false, fast = false } = {}) { // quick: без толпы, fast: ещё и без запасов
  const began = Date.now(), print = silent ? () => {} : console.log, make = marksOf(level), marks = make(level.accents), bad = [], total = Math.ceil((level.run.beats + N.runUp + .5) * 60 / level.bpm / DT);
  const game = new Game(level), hands = game.lay(marks), late = new Map(), lag = Math.round(.03 / DT);
  for (const [f, a] of hands) late.set(f + lag, a); // в записи второй чуть позже первого, как в жизни
  const fell = game.play([hands, late], total), done = ok => ({ ok, tries: 1, spent: (Date.now() - began) / 1000, time: game.f * DT, sim: game.sim, inputs: pack(hands, late, game.f), tight: 0, bad });
  if (fell) {
    const text = `как задумано не проходит: ${fell.who ? 'второй' : 'первый'} сбился на доле ${fell.beat.toFixed(1)}${fell.why ? ` (${fell.why})` : ''}, рядом ${near(level, fell.beat)}`;
    print('  ' + text); return { ...done(false), text };
  }
  if (game.sim.phase !== 'win') bad.push('песня кончилась, а уровень нет');

  const rows = fast ? [] : margins(level, marks);
  if (!fast) print('  Как задумано, проходится. Запас (худший из двоих), секунды:\n  доля    что        раньше  позже');
  for (const r of rows) {
    r.need = r.beat < 32 ? .15 : .1; r.thin = Math.min(r.early, r.late) < r.need - .003;
    print(`  ${r.beat.toFixed(1).padStart(5)}   ${r.kind.padEnd(9)}  ${r.early.toFixed(2)}    ${r.late.toFixed(2)}${r.thin ? '   ТЕСНО' : ''}`);
  }
  const tight = rows.filter(r => r.thin).length; if (tight) print(`  тесных мест: ${tight} (надо 0,15 до доли 32, дальше 0,1)`);

  const dares = (level.dares ?? []).map(d => {
    const mine = make([...level.accents.filter(a => a.beat < d.from || a.beat >= d.to), ...d.accents]), taken = sim => sim.things.some(t => t.type === 'cage' && t.voice === d.voice && t.gone);
    const last = d.accents.at(-1), got = (sim, m) => (d.min === undefined || m.beat >= d.to - 3 || sim.heroes[0].y < -d.min * 60) && (d.voice === undefined || m.beat !== last.beat || taken(sim));
    const g = new Game(level), fall = g.play([g.lay(mine), g.lay(marks)], g.at(d.to + 3)), cage = d.voice !== undefined && !taken(g.sim), name = `${d.voice !== undefined ? `звучик ${d.voice}` : 'верхняя дорога'}, доли ${d.from}–${d.to}`;
    if (fall || cage) { bad.push(`${name}: ${fall ? `сбился на доле ${fall.beat.toFixed(1)}` : 'звучик не достали'}`); return null; }
    if (fast) return null;
    const list = margins(level, mine, { base: marks, only: mine.filter(m => d.accents.some(a => a.beat === m.beat && a.kind === m.kind)), good: got });
    print(`  смелое место: ${name}. ${list.map(r => `${r.kind} на ${r.beat}: ${r.early.toFixed(2)} / ${r.late.toFixed(2)}`).join(', ')}`);
    for (const r of list) if (Math.min(r.early, r.late) < .06) bad.push(`${name}: ${r.kind} на ${r.beat} слишком тесно`); return list;
  });

  for (const from of [-6, ...new Set(level.things.filter(t => t.type === 'checkpoint').map(t => backTo(level.run, t)))]) {
    const g = new Game(level, from), soon = marks.find(m => m.beat + m.moves[0][0] / g.per > from), fall = g.play([g.lay(marks), g.lay(marks)], g.at(from + 12));
    if (fall) bad.push(`начать с доли ${from}: сбился на ${fall.beat.toFixed(1)}`); else if (soon && soon.beat - from < 1.4) bad.push(`начать с доли ${from}: ${soon.kind} уже на ${soon.beat}, не успеть`);
  }
  if (!quick && !fast) {
    for (const [who, c] of [['обычные', crowd(level)], ['новички', crowd(level, { lag: .12, shake: .07, miss: .083 })]]) {
      print(`  ${who}, 12 пар: возвратов к отметке за уровень ${c.rewinds.toFixed(1)}, больше всего ${c.worst}; пузырей ${c.bubbles.toFixed(1)}${level.boss ? `; попали по Цыцу ${c.hits.toFixed(1)} из 3` : ''}. Чаще падают: ${c.spots.map(([b, n]) => `${b} (${n})`).join(', ')}`);
      if (c.stuck) bad.push(`${who}: ${c.stuck} пар застряли насовсем`);
    }
  }
  for (const b of bad) print(`  ПЛОХО: ${b}`); return { ...done(!bad.length), tight, rows, dares, text: bad.join('; ') };
}
function pack(a, b, frames) {
  const out = []; for (let f = 0; f < frames; f++) {
    const p = a.get(f) ?? NONE, q = b.get(f) ?? NONE, old = out.at(-1), plain = p.length < 3 && q.length < 3;
    if (old && plain && old[3] && old[1][1] === p[1] && old[2][1] === q[1]) old[0]++; else out.push([1, p, q, plain]);
  }
  return out.map(([n, p, q]) => [n, p, q]);
}
