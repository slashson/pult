/* Цыц в уровне-беге. level.boss = { hits: [доли, где он подлетает], final: доля последнего ТАРАРАМА }.

   sim.boss, что рисовать:
     x, y       середина и низ, как у врагов; тело около 150 × 190
     pose, t    fly летит, hush «цыц», throw бросает, hit получил, shake трясётся, fall падает, dance пляшет; t секунд в позе
     hits, left сколько раз попали и сколько осталось (вместе 3)
     face       -1 смотрит назад на героев, 1 вперёд
     open       true: сейчас его можно бацнуть
     near       0..1 насколько спустился к героям: 0 летит наверху, 1 прямо перед ними
     aim        { x, y, id } куда бросил (препятствие на земле), пока поза throw, иначе null
   События: boss { how: 'come' } пошёл вниз, { n, how: 'hit' }, { how: 'miss' }, { n, how: 'fall' }. Песня его не ждёт никогда. */
import { N, DT } from './numbers.js';
import { caught } from './sim-hero.js';
import { placeAt } from './sim-run.js';
import { floorAt, floor } from './sim-ground.js';
import { pop, tararam } from './sim-pair.js';

export const BOSS = { w: 150, h: 190, come: 2, before: .08, after: .24, again: 8, wait: 8 }; // доли: за сколько спускается, через сколько второй раз, сколько ждём в конце; секунды: окно до и после доли
const THROWS = new Set(['wall', 'foe', 'thorns', 'gate']), smooth = k => k * k * (3 - 2 * k), clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// beat: с какой доли идём. Что решилось раньше неё, остаётся
export function freshBoss(sim, beat = -Infinity, old = null) {
  const log = (old?.log ?? []).filter(r => r.beat < beat), hits = log.filter(r => r.how === 'hit').length;
  const boss = { x: 0, y: 0, pose: 'fly', t: 0, hits, left: Math.max(0, 3 - hits), face: -1, open: false, near: 0, aim: null, log, dip: null, warned: false, hold: false, ready: beat, stage: 'fly', vy: 0, thrown: 0 };
  sim.boss = boss; Object.assign(boss, above(sim)); return boss;
}
const act = (b, pose) => { if (b.pose !== pose) { b.pose = pose; b.t = 0; } };
const front = sim => sim.heroes.filter(h => !caught(h)).sort((a, b) => b.x - a.x)[0] ?? null;
const place = sim => placeAt(sim.run, Math.min(sim.beat, sim.run.beats));

// Место в вышине впереди и место прямо перед героями
const above = sim => ({ x: place(sim) + 700 + Math.sin(sim.beat * .7) * 60, y: sim.cam.y - 215 + Math.sin(sim.beat * Math.PI / 2) * 26 });
function before(sim, far) { const h = front(sim); return { x: (h ? h.x : place(sim) + 30) + far, y: (h ? h.line ?? h.y : sim.cam.y + 150) - 12 }; }

// Следующая доля, на которой он спустится: своя или вторая попытка
function nextDip(sim, b) {
  const { hits, final = Infinity } = sim.level.boss;
  for (let i = 0; i < hits.length; i++) {
    const tries = b.log.filter(r => r.i === i); if (tries.some(r => r.how === 'hit') || tries.length > 1) continue;
    const beat = tries.length ? tries[0].beat + BOSS.again : hits[i]; if (beat < sim.beat + .3) continue;
    if (tries.length && beat > Math.min(hits[i + 1] ?? Infinity, final - 4) - 4) continue; // не успеть: уже скоро следующая
    return { i, beat, again: tries.length > 0 };
  }
  return null;
}

export function stepBoss(sim) {
  const b = sim.boss, { final = Infinity } = sim.level.boss; b.t += DT; b.open = false;
  if (b.stage === 'fall') return tumble(sim, b);
  if (sim.beat >= final - 12) return finale(sim, b, final);
  b.dip ??= nextDip(sim, b); let low = false;
  if (b.dip) {
    const left = b.dip.beat - sim.beat, late = -left / sim.bps;
    if (left < BOSS.come && !b.warned) { b.warned = true; say(sim, b, 'come'); }
    low = left < BOSS.come; b.open = late > -BOSS.before && late < BOSS.after;
    if (b.open && struck(sim, b)) settle(sim, b, 'hit'); else if (late >= BOSS.after) settle(sim, b, 'miss');
  }
  low &&= !!b.dip; b.near = clamp(b.near + (low ? DT * sim.bps / (BOSS.come - .3) : -DT / .6), 0, 1); fly(sim, b, 150);
  if (!low) toss(sim, b);
  if (b.pose === 'hit' && b.t > .45) act(b, 'shake'); else if (b.pose === 'shake' && b.t > .8 || b.pose === 'hush' && b.t > 1 || b.pose === 'throw' && b.t > .5) {
    act(b, 'fly'); b.aim = null;
  }
}
function fly(sim, b, far) {
  const up = above(sim), low = before(sim, far), k = smooth(b.near); b.x = up.x + (low.x - up.x) * k; b.y = up.y + (low.y - up.y) * k;
}
function say(sim, b, how, more) { sim.say('boss', null, { x: b.x, y: b.y - BOSS.h / 2, how, ...more }); }

function settle(sim, b, how) {
  b.log = [...b.log, { i: b.dip.i, beat: b.dip.beat, how }]; b.dip = null; b.warned = false; b.open = false;
  if (how === 'hit') { b.hits++; b.left = Math.max(0, 3 - b.hits); act(b, 'hit'); b.t = 0; sim.fill(N.perCage); say(sim, b, 'hit', { n: b.hits }); }
  else { act(b, 'hush'); say(sim, b, 'miss'); }
}
// Достал ли кто-нибудь: бац, плюх, клубок, снаряд или волна тарарама
function struck(sim, b) {
  if (sim.wave) return true;
  return sim.heroes.some(h => {
    if (caught(h)) return false; const dx = b.x - h.x, side = BOSS.w / 2; if (h.y - N.height > b.y || h.y < b.y - BOSS.h - 40) return false;
    if (h.strike > 0) return dx < side + N.half + N.reach + N.lane * 2 && dx > -side; // второй бежит позади, но достаёт тоже
    return ['ball', 'shot', 'plukh'].includes(h.pose) && Math.abs(dx) < side + 90;
  });
}
// Пролетая над препятствием, бросает подушку: само препятствие стоит там с начала, его видно заранее
function toss(sim, b) {
  const { throws } = sim.kit; while (b.thrown < throws.length && throws[b.thrown].x < b.x - 260) b.thrown++;
  const to = throws[b.thrown]; if (!to || to.x > b.x + 60 || b.pose === 'hit' || b.pose === 'hush') return;
  b.thrown++; act(b, 'throw'); b.t = 0; b.aim = { x: to.x, y: to.y, id: to.id };
}

// Конец песни: сила набирается сама, Цыц висит перед героями, любой бац любого из двоих это последний ТАРАРАМ
function finale(sim, b, final) {
  const { beat } = sim; b.hold = true; b.aim = null; b.dip = null; const fill = clamp((beat - final + 10) / 8, 0, 1);
  if (sim.meter < fill) sim.fill(fill - sim.meter);
  if (beat > final - 5) for (const h of sim.heroes) if (h.pose === 'bubble') { h.bub = 0; pop(sim, h, null); }
  const low = beat > final - 6; b.near = clamp(b.near + (low ? DT * sim.bps / 4 : -DT / .6), 0, 1); fly(sim, b, 215);
  if (b.near > .05) { b.y -= 34 + Math.sin(beat * Math.PI) * 14; act(b, 'shake'); } else act(b, 'fly');
  if (beat < final - .75) return; b.open = true;
  const who = sim.heroes.find(h => !caught(h) && h.strike > 0); if (!who && beat < final + BOSS.wait) return;
  const [p, q = p] = sim.heroes; sim.meter = 0; sim.say('five', who ?? p, { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 - 70 }); tararam(sim);
  b.stage = 'fall'; b.open = false; b.vy = -1050; b.log = [...b.log, { i: 9, beat, how: 'fall' }]; act(b, 'fall'); say(sim, b, 'fall', { n: b.hits });
}
// Кувырком вперёд, шлёп, и пошёл плясать впереди героев, пока все не остановятся
function tumble(sim, b) {
  const to = place(sim) + 400; b.x += (to - b.x) * Math.min(1, DT * 3) + (sim.beat < sim.run.beats ? sim.run.speed * DT : 0); b.near = 1;
  if (b.pose === 'dance') { if (floorAt(sim, b.x, b.y - 90, b.y + 200, b.x, b.y - 90)) b.y = floor.y; return; }
  b.vy += 2300 * DT; const was = b.y; b.y += b.vy * DT;
  if (b.vy > 0 && floorAt(sim, b.x, was - 40, b.y, b.x, was - 40)) {
    b.y = floor.y; if (b.vy > 500) { b.vy = -430; sim.say('splat', null, { x: b.x, y: b.y, power: 1 }); } else act(b, 'dance');
  }
}
export const throwsOf = things => things.filter(t => THROWS.has(t.type)).map(t => ({ x: t.x, y: t.y, id: t.id })).sort((a, b) => a.x - b.x);
