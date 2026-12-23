// Враги: слуги тишины. Что видно, лежит в полях: face, do (что делает), dt (сколько секунд уже делает), vx, how и kx, ky (чем и куда сбили).
import { N, DT, launchSpeed } from './numbers.js';
import { floorAt, floor, wallAt } from './sim-ground.js';
import { lift, guide } from './sim-move.js';
import { setPose, caught, busy, guarded } from './sim-hero.js';

export const FOES = { // размер, шаг, можно ли прыгать сверху, через сколько вернётся
  tsyk: { size: [78, 78], speed: 95, stomp: true },
  mol: { size: [88, 66], speed: 150, stomp: true, back: 2.4 },
  ezh: { size: [92, 72], speed: 60, stomp: false },
  pod: { size: [92, 104], speed: 45, stomp: true }
};
const SEES = 1800;

export function initFoe(sim, th) {
  Object.assign(th, { face: th.face ?? -1, do: th.kind === 'mol' ? 'fly' : 'walk', dt: 0, vx: 0, vy: 0, how: '', kx: 0, ky: 0, back: 0, paid: false, turn: 0, x0: th.x, y0: th.y });
  if (th.kind !== 'mol' && floorAt(sim, th.x, th.y - 60, th.y + 90, th.x, th.y - 60)) th.y = th.y0 = floor.y;
}
export function resetFoe(th) {
  if (th.kind !== 'mol') { th.x = th.x0; th.y = th.y0; }
  Object.assign(th, { gone: false, back: 0, how: '', do: th.kind === 'mol' ? 'fly' : 'walk', dt: 0, hit: 99, on: 0 });
}

const act = (th, what) => { if (th.do !== what) { th.do = what; th.dt = 0; } };

export function stepFoe(sim, th) {
  if (th.gone) {
    if (th.how === 'stomp' && th.hit < .5) for (const h of sim.heroes) if (h.i !== th.by && !busy(h) && lands(sim, th, h)) {
      th.by = -1; rebound(sim, h); sim.say('foe', h, { x: th.x, y: th.y - 33, id: th.id, kind: th.kind, how: 'stomp', dir: h.face, again: true });
    }
    if (th.back > 0 && (th.back -= DT) <= 0) { th.gone = false; th.how = ''; act(th, 'back'); }
    return;
  }
  let near = null, far = SEES;
  for (const h of sim.heroes) if (!caught(h)) { const d = Math.abs(h.x - th.x) + Math.abs(h.y - th.y) * .5; if (d < far) { far = d; near = h; } }
  if (!near) return; th.dt += DT;
  if (th.kind === 'mol') fly(sim, th, near); else if (th.kind === 'pod') guard(sim, th, near); else walk(sim, th, near);
  for (const h of sim.heroes) meet(sim, th, h);
}

function fly(sim, th, near) {
  const x = th.x; let bx = th.x0, by = th.y0;
  if (th.path?.length > 1) {
    const p = th.path, long = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), period = th.beats ?? Math.max(4, Math.round(long / FOES.mol.speed * sim.bps * 2)), k = .5 - .5 * Math.cos((sim.beat / period + (th.phase ?? 0)) * 2 * Math.PI);
    bx = p[0][0] + (p[1][0] - p[0][0]) * k; by = p[0][1] + (p[1][1] - p[0][1]) * k;
  }
  th.x = bx; th.y = by + Math.sin(sim.beat * Math.PI) * 9; th.vx = (th.x - x) / DT;
  th.face = Math.abs(th.vx) > 20 ? Math.sign(th.vx) : Math.sign(near.x - th.x) || 1; if (th.do === 'back' && th.dt > .4) act(th, 'fly');
}

function pace(sim, th, speed) { // шаг по земле; край, стена или конец пути: разворот
  const { path } = th, [w] = FOES[th.kind].size, x = th.x + th.face * speed * DT, ahead = x + th.face * w * .45;
  const end = path ? th.face > 0 ? x >= Math.max(...path.map(p => p[0])) : x <= Math.min(...path.map(p => p[0])) : Math.abs(x - th.x0) > 150 && (x - th.x0) * th.face > 0;
  if (end || !floorAt(sim, ahead, th.y - 34, th.y + 34, ahead, th.y - 34) || wallAt(sim, x, th.y, w / 2 + 4, 60) === th.face) {
    th.vx = 0; act(th, 'turn'); return;
  }
  if (floorAt(sim, x, th.y - 30, th.y + 30, x, th.y - 30)) { th.x = x; th.y = floor.y; } th.vx = th.face * speed;
}

function walk(sim, th, near) {
  if (sim.run && !th.path) { act(th, 'wait'); th.vx = 0; th.face = -1; return; } // в уровне-беге стоят на своей доле
  if (th.do === 'turn') { th.vx = 0; if (th.dt > .28) { th.face *= -1; act(th, 'walk'); } return; }
  const dx = near.x - th.x, sees = Math.abs(dx) < 380 && Math.abs(near.y - th.y) < 130 && dx * th.face > 0;
  if (th.do === 'notice') { th.vx = 0; if (th.dt > .35) act(th, 'chase'); return; }
  if (th.kind === 'ezh') {
    const above = Math.abs(dx) < 170 && near.y < th.y - 70; act(th, above ? 'bristle' : 'walk'); th.vx = 0; if (!above) pace(sim, th, FOES.ezh.speed); return;
  }
  if (sees && th.do === 'walk' && th.dt > .5) { act(th, 'notice'); return; }
  if (th.do === 'chase' && (!sees || th.dt > 2.5)) act(th, 'walk');
  pace(sim, th, th.do === 'chase' ? 155 : FOES.tsyk.speed);
}

function guard(sim, th, near) {
  const side = Math.sign(near.x - th.x) || 1; th.turn = side === th.face ? 0 : th.turn + DT; th.vx = 0;
  if (th.do === 'bonk' && th.dt < .3) return;
  if (th.turn > .6) { th.face = side; th.turn = 0; act(th, 'turn'); }
  if (th.do === 'turn' && th.dt < .2) return;
  act(th, 'guard');
  if (th.path && !sim.run) { const face = th.face; pace(sim, th, FOES.pod.speed); if (th.do === 'turn') { th.face = face; act(th, 'guard'); } }
}

/* ---------- встреча с героем ---------- */
function meet(sim, th, h) {
  if (busy(h) || th.gone || h.pose === 'shot') return;
  const [w, tall] = FOES[th.kind].size, dx = Math.abs(h.x - th.x), top = th.y - tall;
  if (FOES[th.kind].stomp && lands(sim, th, h)) { stomp(sim, th, h); return; }
  if ((th.kind === 'mol' || sim.run && FOES[th.kind].stomp) && h.pose !== 'plukh' && h.pose !== 'bac') guide(sim, h, th.x, top, N.guide, N.guideSpeed, th.vx);
  if (dx > w / 2 + 14 || h.y < top + 14 || h.y - (h.pose === 'ball' ? 66 : 92) > th.y - 8) return;
  if (h.power) { hitFoe(sim, th, 'wave', h, Math.sign(th.x - h.x) || 1); return; }
  if (guarded(h) || h.strike > 0 || h.pose === 'plukh' || h.pose === 'splat') return;
  if (h.pose === 'ball') { if (th.kind !== 'mol' && (h.x - th.x) * th.face > 0) act(th, 'turn'); return; } // клубку не страшно
  if (h.lastJump < .06 && FOES[th.kind].stomp) return;
  sim.hurt(h, th.kind); act(th, th.kind === 'pod' ? 'guard' : th.do);
}

// Падает сверху: щедро по ширине и по высоте
const lands = (sim, th, h) => { // в беге ещё шире: место героя задаёт песня, подрулить нельзя
  const [w, tall] = FOES[th.kind].size;
  return h.pose !== 'plukh' && !h.ground && h.vy > 0 && Math.abs(h.x - th.x) < w / 2 + (sim.run ? 80 : 34) && h.y > th.y - tall - 22 && h.y < th.y - tall * .4 + 14;
};
function stomp(sim, th, h) { hitFoe(sim, th, 'stomp', h, h.face); th.by = h.i; rebound(sim, h); }
function rebound(sim, h) {
  const high = h.want > 0; h.want = 0; lift(h);
  h.vy = -launchSpeed(high ? N.stompHigh : N.stomp) * sim.pace; h.dash = true; h.coy = 0; h.bacT = 0; h.lastJump = 0; setPose(h, 'jump'); h.t = 0;
}

// Вернёт true, если враг готов
export function hitFoe(sim, th, how, h, dir) {
  const front = th.kind === 'pod' && (how === 'bac' || how === 'ball') && th.face * dir < 0;
  if (front) {
    th.hit = 0; act(th, 'bonk'); th.dt = 0; sim.say('shield', h, { x: th.x + th.face * 50, y: th.y - 60, id: th.id });
    h.vx = -dir * 440; h.bacT = 0; h.strike = 0; if (!h.ground) { h.vy = -300; h.dash = true; }
    if (h.pose === 'bac') setPose(h, h.ground ? 'idle' : 'fall'); return false;
  }
  const { back = 0, size } = FOES[th.kind];
  Object.assign(th, { gone: true, how, hit: 0, back, kx: how === 'stomp' ? 0 : dir * (how === 'shot' ? 1500 : 900), ky: how === 'stomp' ? 300 : -520 });
  if (!th.paid) { th.paid = true; sim.fill(N.perFoe); }
  sim.say('foe', h, { x: th.x, y: th.y - size[1] / 2, id: th.id, kind: th.kind, how, dir }); return true;
}
