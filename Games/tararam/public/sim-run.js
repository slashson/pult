// Уровень-бег: место в мире привязано к доле песни, левый палец лишь сдвигает героя вперёд и назад от этого места.
import { N, DT } from './numbers.js';
import { caught, freshHero, setPose } from './sim-hero.js';
import { floorAt, floor, vacant } from './sim-ground.js';
import { freshBoss } from './sim-boss.js';

export const placeAt = (run, beat) => run.from + run.speed * 60 / run.bpm * beat;
export const beatAt = (run, x) => (x - run.from) / (run.speed * 60 / run.bpm);
export const lane = h => h.i ? -N.lane : N.lane; // чтобы не бежать друг в друге

// Держим место по песне: отстал, догоняет
export function runSpeed(sim, h) {
  const { run } = sim, to = lane(h) + h.stick * N.sway, end = sim.beat >= run.beats;
  h.off += Math.max(-420 * DT, Math.min(420 * DT, to - h.off)); h.off = Math.max(-N.sway, Math.min(N.sway, h.off));
  const want = placeAt(run, Math.min(sim.beat, run.beats)) + h.off, gap = want - h.x, base = end ? 0 : run.speed;
  h.face = 1; return Math.max(end ? -200 : run.speed * .35, Math.min(run.speed * 1.75, base + gap * 7));
}

export function stepRun(sim) {
  const { run } = sim, x = placeAt(run, Math.min(sim.beat, run.beats));
  for (const h of sim.heroes) if (!caught(h) && x - h.x > N.lag) sim.hurt(h, 'chase', true);
  const last = sim.heroes.filter(h => !caught(h));
  sim.near = Math.max(-1, Math.min(1, last.reduce((n, h) => Math.max(n, (x + lane(h) - h.x) / N.lag * 2 - 1), -1)));
  if (sim.beat >= run.beats + N.runUp && sim.phase === 'play') sim.finish(); // песня кончилась
}

// Пузырь летит рядом и через шесть долей лопается сам
export function flyRun(sim, h) {
  const { run } = sim, x = placeAt(run, Math.min(sim.beat, run.beats)) + h.off, pal = sim.heroes.find(q => q !== h && !caught(q)), y = (pal ? Math.min(pal.y, h.y + 400) : h.y) - 190;
  h.off += Math.max(-420 * DT, Math.min(420 * DT, lane(h) + h.stick * N.sway - h.off));
  h.vx = run.speed + (x - h.x) * 5; h.vy = Math.max(-700, Math.min(700, (y - h.y) * 4)); h.x += h.vx * DT; h.y += h.vy * DT;
  const flown = sim.beat - h.mark; if (flown < N.runBubble || !vacant(sim, h.x, h.y)) return false;
  return flown > N.runBubble + 6 || calm(sim, h); // дальше ждать уже скучно
}

// Под пузырём и впереди земля, а до следующего ударения есть время: можно выпускать
function calm(sim, h) {
  const { speed } = sim.run, next = sim.level.accents?.find(a => a.beat > sim.beat); if (next && next.beat - sim.beat < 1.4) return false;
  return [.2, .45, .7].every(t => floorAt(sim, h.x + speed * t, h.y - 60, h.y + 620, h.x + speed * t, h.y - 60));
}

// Поставить обоих на долю: после «оба пойманы» и в начале
export function jumpTo(sim, beat) {
  const { run } = sim; sim.beat = sim.was = beat; sim.wiped = 0;
  sim.checkpoint = 0;
  for (const q of sim.kit.checkpoints) {
    const th = sim.things[q]; if (backTo(run, th) <= beat + .01) sim.checkpoint = Math.max(sim.checkpoint, th.n);
  }
  sim.heroes.forEach((h, i) => {
    const x = placeAt(run, beat) + lane(h), y = groundUnder(sim, x), old = sim.heroes[i];
    Object.assign(h, freshHero(i, x, y), { off: lane(h), vx: run.speed, safe: 1, finger: old.finger, streak: 0 });
    setPose(h, 'run');
  });
  sim.restore(x => x > placeAt(run, beat) - 600); sim.snap(); if (sim.boss) freshBoss(sim, beat, sim.boss); for (const h of sim.heroes) sim.say('respawn', h);
}
// Пол в точке x, ближайший по высоте к последней отметке
function groundUnder(sim, x) {
  const cp = sim.kit.checkpoints.map(i => sim.things[i]).find(t => t.n === sim.checkpoint), home = cp ? cp.y : sim.level.start.y;
  let best = home, far = Infinity;
  for (let y = sim.level.bounds.y0 - 600, i = 0; i < 30 && floorAt(sim, x, y, sim.level.bounds.y1 + 400, x, y); i++) {
    y = floor.y + 1; if (Math.abs(floor.y - home) < far) { far = Math.abs(floor.y - home); best = floor.y; }
  }
  return best;
}
export const cutBeat = sim => { // откуда начинать кусок заново, уже с разбегом
  const cp = sim.kit.checkpoints.map(i => sim.things[i]).filter(t => t.n === sim.checkpoint)[0];
  return cp ? backTo(sim.run, cp) : 0;
};
export function backTo(run, cp) { return Math.max(0, Math.round((beatAt(run, cp.x) - .075) * 2) / 2 - (cp.back ?? N.runUp)); }
