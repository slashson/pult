// Приёмы на двоих: батут, голова, снаряд, толчок, ладонь в ладонь, пузырь и отставание.
import { N, DT, launchSpeed } from './numbers.js';
import { lift, canStand, guide } from './sim-move.js';
import { vacant } from './sim-ground.js';
import { setPose, caught, busy, shoot, freshHero } from './sim-hero.js';
import { hitThing, hitBox, HITS } from './sim-hits.js';
import { flyRun, cutBeat } from './sim-run.js';

export function stepPair(sim) {
  const [a, b] = sim.heroes;
  if (b) {
    if (!sim.run) for (const [h, pal] of [[a, b], [b, a]]) {
      onto(sim, h, pal); if (h.strike > 0) slapPal(sim, h, pal);
    } else if (a.strike > 0 || b.strike > 0) highFive(sim, a, b);
  }
  for (const h of sim.heroes) if (h.i === 0 && h.pose === 'five' && h.t >= N.five) tararam(sim);
  if (sim.wave) stepWave(sim);
}

/* ---------- сверху на друга ---------- */
const isBall = h => h.pose === 'ball' || h.balled < N.boingGrace;
function onto(sim, h, pal) {
  if (busy(h) || busy(pal) || h.ground || h.pose === 'shot' || pal.pose === 'shot' || h.held >= 0) return;
  const dx = pal.x - h.x, dy = pal.y - h.y, ball = isBall(pal), far = Math.abs(dx);
  // клубок чуть притягивает того, кто падает сверху
  if (ball && h.pose !== 'bac') guide(sim, h, pal.x, pal.y - N.ball * 2, N.guide, N.guideSpeed, pal.vx);
  // только что оттолкнулись от головы, а друг как раз свернулся: засчитаем батут
  if (ball && h.met < .12 && h.palHead) { h.palHead = false; return boing(sim, h, pal, N.boing); }
  if (h.vy <= Math.min(60, pal.vy + 60) || h.met < .1) return;
  if (ball) { if (far < N.ball + N.half + 22 && dy < N.ball * 2 + 12 && dy > 6) boing(sim, h, pal, h.pose === 'plukh' ? N.boingPlukh : N.boing); return; }
  if (pal.ground && far < 40 && dy < N.height + 6 && dy > N.height - 34 && h.vy > 160) {
    bounce(h, N.head); h.palHead = true; pal.land = 1;
    if (Math.abs(pal.vx) < 60 && pal.pose === 'idle') setPose(pal, 'land');
    sim.say('head', h, { x: pal.x, y: pal.y - N.height, by: pal.i });
  }
}
function bounce(h, high) {
  lift(h); h.vy = -launchSpeed(high); h.dash = true; h.coy = 0; h.met = 0; h.bacT = 0; h.want = 0; h.lastJump = 0;
  h.clean = false; h.palHead = false; setPose(h, 'jump'); h.t = 0;
}
function boing(sim, h, pal, high) { // высота считается от земли под клубком
  bounce(h, high - Math.max(0, Math.min(N.ball * 2, pal.y - h.y))); h.vx *= .8; pal.land = 1; pal.met = 0;
  sim.say('boing', h, { x: pal.x, y: pal.y - N.ball * 2, power: high > N.boing ? 1 : .7, by: pal.i });
}

/* ---------- бац по другу ---------- */
const reaches = (h, pal, ahead, back, tall) => { const d = (pal.x - h.x) * h.dir; return d < ahead && d > -back && Math.abs(pal.y - h.y) < tall; };
function slapPal(sim, h, pal) {
  if (h.struck.includes(-1) || busy(h)) return;
  if (pal.pose === 'bubble') { if (reaches(h, pal, N.half + N.reach + 60, 60, 130)) pop(sim, pal, h); return; }
  if (busy(pal)) return;
  if (isBall(pal) || pal.pose === 'shot') {
    if (!reaches(h, pal, N.half + N.reach + 30, 44, 104)) return;
    h.struck = [...h.struck, -1]; shoot(sim, pal, h.dir * N.shotX, -N.shotY); pal.y -= 2; h.bacT = 0; h.vx = h.dir * 260;
    setPose(h, h.ground ? 'idle' : 'fall'); sim.say('shot', pal, { by: h.i, dir: h.dir }); return;
  }
  if (highFive(sim, h, pal) || h.t > N.strike || !reaches(h, pal, N.half + N.reach, 8, 90) || pal.safe > 0) return;
  h.struck = [...h.struck, -1]; lift(pal);
  Object.assign(pal, { vx: h.dir * N.shoveX, vy: -N.shoveY, lock: .22, bacT: 0, dash: true, face: -h.dir, met: 0 });
  setPose(pal, 'shove'); pal.t = 0; sim.say('shove', pal, { by: h.i, dir: h.dir });
}
function highFive(sim, h, pal) {
  if (sim.boss?.hold) return false; // сила бережётся для последнего удара
  if (sim.meter < 1 || busy(h) || busy(pal) || sim.power > 0 || Math.abs(h.x - pal.x) > N.half * 2 + N.reach + (sim.run ? 80 : 20) || Math.abs(h.y - pal.y) > 110) return false;
  const x = (h.x + pal.x) / 2, y = (h.y + pal.y) / 2 - 70, side = Math.sign(pal.x - h.x) || 1;
  sim.meter = 0; sim.say('five', h, { x, y }); if (sim.run) { tararam(sim); return true; } // песня не ждёт: хлопают на бегу
  h.face = side; pal.face = -side; for (const q of [h, pal]) { q.vx = q.vy = 0; q.strike = q.bacT = q.want = q.wish = 0; setPose(q, 'five'); q.t = 0; }
  return true;
}
export function tararam(sim) {
  const [a, b] = sim.heroes, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2 - 60;
  for (const h of sim.heroes) { h.dash = true; if (h.pose === 'five') setPose(h, h.ground ? 'idle' : 'fall'); }
  sim.power = N.courageTime; sim.wave = { x, y, r: 0, done: [] }; sim.say('tararam', null, { x, y });
}
const box = {};
function stepWave(sim) { // волна расходится кругом и бьёт каждого один раз
  const w = sim.wave = { ...sim.wave }; w.r += N.wide / N.wideTime * DT;
  for (const i of sim.kit.hits) {
    const th = sim.things[i]; if (th.gone || !HITS.has(th.type) || w.done.includes(i)) continue; hitBox(th, box);
    const dx = Math.max(box.x0 - w.x, 0, w.x - box.x1), dy = Math.max(box.y0 - w.y, 0, w.y - box.y1); if (dx * dx + dy * dy > w.r * w.r) continue;
    w.done = [...w.done, i]; hitThing(sim, th, 'wave', null, Math.sign(th.x - w.x) || 1);
  }
  if (w.r >= N.wide) sim.wave = null;
}

/* ---------- попался, пузырь ---------- */
export function hurt(sim, h, why, now = false) {
  if (caught(h) || sim.phase !== 'play' || !now && (h.safe > 0 || h.power || busy(h))) return;
  sim.say('hurt', h, { why }); h.why = why; h.streak = 0; h.bacT = h.strike = 0; h.on = null;
  if (now) return blow(sim, h); lift(h); h.vx = -h.face * 300; h.vy = -640; setPose(h, 'hurt'); h.t = 0;
}
export function blow(sim, h) { // надуть пузырь
  h.y = Math.min(h.y, sim.level.bounds.y1 - 10); lift(h); h.mark = sim.beat; h.bub = N.bubbleWait; setPose(h, 'bubble');
  h.t = 0; sim.say('bubble', h, { why: h.why });
}
export function stepCaught(sim, h) {
  if (h.pose === 'hurt') { if (h.t > N.hurt) blow(sim, h); return; }
  if (sim.wiped) { h.vx *= .97; h.y -= 40 * DT; return; }
  if (sim.run) { if (flyRun(sim, h)) pop(sim, h, null); return; }
  const pal = sim.heroes.find(q => q !== h && !caught(q)); if (!pal) return;
  // вдогонку: далеко быстро, рядом не спеша, но всегда чуть быстрее друга
  const dx = pal.x - h.x, dy = pal.y - 40 - h.y, d = Math.hypot(dx, dy) || 1, close = Math.min(2200, 150 + Math.max(0, d - 130) * 1.9), vx = pal.vx * .92 + dx / d * close + h.stick * Math.min(260, close * .6), vy = Math.max(-900, Math.min(900, pal.vy * .3)) + dy / d * close;
  h.vx += (vx - h.vx) * Math.min(1, DT * 7); h.vy += (vy - h.vy) * Math.min(1, DT * 5); h.x += h.vx * DT; h.y += h.vy * DT;
  if (Math.abs(h.vx) > 60) h.face = Math.sign(h.vx);
  if (!h.bub && d < N.bubbleTouch && !busy(pal)) pop(sim, h, pal);
}
export function pop(sim, h, pal) {
  if (h.pose !== 'bubble' || h.bub > 0) return; const keep = { finger: h.finger, stick: h.stick, off: h.off, face: pal ? pal.face : 1, streak: 0 };
  let { x, y } = h; const tight = pal && !vacant(sim, x, y); if (tight) { x = pal.x; y = pal.y; }
  sim.say('pop', h, { x: h.x, y: h.y - 52, by: pal ? pal.i : -1 });
  Object.assign(h, freshHero(h.i, x, y), keep, { vy: -460, vx: pal ? pal.vx * .7 : sim.run?.speed ?? 0, safe: N.pop, coy: .35 });
  setPose(h, 'pop'); h.t = 0;
  if (tight && !canStand(sim, h)) { setPose(h, 'ball'); h.vy = 0; }
}

// Оба попались: назад к отметке. Отстал и пропал с экрана: в пузырь и к другу
export function stepTeam(sim) {
  if (sim.phase !== 'play') return;
  if (sim.wiped > 0) {
    sim.wiped -= DT; if (sim.wiped <= 0) { if (sim.run) { sim.wiped = -1; sim.say('rewind', null, { beat: cutBeat(sim) }); } else sim.respawn(); } return;
  }
  if (sim.wiped < 0) return; // ждём, пока main позовёт jump
  if (sim.heroes.every(caught)) { sim.wiped = N.wipe; sim.say('wipe', null, sim.cam); return; }
  if (sim.heroes.length < 2 || sim.run) return;
  const { x, y, h: high } = sim.cam, w = high * sim.aspect, lead = sim.leader();
  for (const h of sim.heroes) {
    const out = !caught(h) && (Math.abs(h.x - x) > w / 2 + 50 || h.y < y - high / 2 - 30 || h.y - N.height > y + high / 2 + 30);
    h.far = out && h !== lead && h.pose !== 'pipe' ? h.far + DT : 0; if (h.far > N.far && !caught(lead)) { h.far = 0; h.why = 'far'; blow(sim, h); h.bub = .3; }
  }
}
