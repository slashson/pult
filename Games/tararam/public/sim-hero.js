// Герой: что нажали, в какой он позе и что из этого выходит. Движение в sim-move.js, приёмы на двоих в sim-pair.js.
import { N, T, DT, launchSpeed } from './numbers.js';
import { moveGround, moveAir, lift, nearWall, canStand, curled } from './sim-move.js';
import { strike, wave, bacStrike } from './sim-hits.js';
import { landOn, windAt } from './sim-things.js';
import { runSpeed } from './sim-run.js';

const toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

export const freshHero = (i, x, y) => ({
  i, x, y, vx: 0, vy: 0, face: 1, pose: 'fall', t: 0, ground: false, slope: 0, run: 0, spin: 0, land: 0, safe: 0, power: false, on: null,
  // дальше внутреннее
  stick: 0, finger: false, still: false, press: 9, clean: false, want: 0, wish: 0, wishDir: 1, dive: 0, // пальцы
  k: 0, mat: 'main', under: null, skip: null, skipT: 0, carryX: 0, carryY: 0, coy: 0, side: 0, wallT: 0, bonk: false, fell: 0, jam: 0, held: -1, palHead: false, ox: x, oy: y,
  dash: true, bacT: 0, bacRest: 0, strike: 0, struck: [], dir: 1, keep: 0, lock: 0, streak: 0, streakT: 0, path: 0, balled: 9, met: 9, lastJump: 9,
  shotT: 0, bounced: false, far: 0, why: '', s: 0, sv: 0, hold: 0, mark: 0, wallSide: 0, climb: 0, climbX: 0, climbY: 0, off: 0, bub: 0, crushed: 0
});

export function setPose(h, pose) { if (h.pose !== pose) { h.pose = pose; h.t = 0; } }
export const caught = h => h.pose === 'hurt' || h.pose === 'bubble';
export const busy = h => caught(h) || h.pose === 'pipe' || h.pose === 'five' || h.pose === 'win';
export const guarded = h => h.safe > 0 || h.power || h.pose === 'five' || h.pose === 'pipe' || h.pose === 'win' || h.pose === 'pop';

/* ---------- пальцы ---------- */
export function listen(h, me, early = N.early) {
  const down = me.hold > 0, x = me.x ?? 0; h.stick = Math.abs(x) < .14 ? 0 : Math.max(-1, Math.min(1, x * 1.12));
  if (down && !h.finger) { h.press = 0; h.clean = true; } // clean: палец просто лёг, без свайпа
  h.finger = down; h.still = me.hold === 2; if (down) h.press += DT; else h.clean = false;
  if (me.up) { h.want = early; h.clean = false; }
  if (me.side || me.tap) { h.wish = N.early; h.wishDir = me.side || h.face; h.clean = false; }
  if (me.down) { h.dive = N.early; h.clean = false; }
}
const holds = h => h.finger && (h.still || h.press > N.glideWait);

/* ---------- шаг ---------- */
export function stepHero(sim, h) {
  h.t += DT;
  for (const key of ['want', 'wish', 'dive', 'coy', 'wallT', 'bacRest', 'strike', 'lock', 'skipT', 'safe', 'bub']) if (h[key] > 0) h[key] = Math.max(0, h[key] - DT);
  h.land = Math.max(0, h.land - DT * 4); h.balled += DT; h.met += DT; h.lastJump += DT; if (!h.skipT) h.skip = null; h.power = sim.power > 0;
  if (h.streakT > 0 && (h.streakT -= DT) <= 0) h.streak = 0;
  h.ox = h.x; h.oy = h.y; if (h.held >= 0 || h.pose === 'five' || h.pose === 'bubble') return; // этих двигает предмет или друг
  const was = h.ground; sim.carry(h);
  if (h.strike > 0) bacStrike(sim, h);
  (POSES[h.pose] ?? free)(sim, h);
  if (h.ground) {
    h.coy = N.late; h.dash = true; h.wallT = 0; const wall = moveGround(sim, h);
    if (wall) bump(sim, h, wall);
  } else if (moveAir(sim, h, h.g ?? gravity(sim, h)) === 'land') touchdown(sim, h);
  h.g = null; if (was && !h.ground && h.pose !== 'jump' && h.vy >= 0) h.vy = Math.max(h.vy, 0);
  if (h.side && !h.ground) { if (h.pose === 'shot') shotWall(sim, h, h.side); else if (h.pose === 'bac') { slap(sim, h, h.side); } }
  if (h.bonk && h.vy === 0 && h.pose === 'jump') setPose(h, 'fall');
  h.run = Math.min(1, Math.abs(h.vx) / N.run); if (curled(h)) h.spin += h.vx * DT / N.ball;
  if (h.ground && !curled(h) && Math.abs(h.vx) > 120 && h.pose !== 'bac') {
    h.path += Math.abs(h.vx) * DT; if (h.path > N.stride) { h.path -= N.stride; sim.say('step', h, { power: h.run }); }
  }
}
const gravity = (sim, h) => { const soft = Math.abs(h.vy) < N.apex ? N.soft : 1; return (h.vy < 0 ? N.up : N.down) * soft * sim.pace * sim.pace; };
const slap = (sim, h, side) => {
  sim.say('slap', h, { x: h.x + side * N.half, y: h.y - 52 }); h.vx = -side * 90; h.bacT = 0; setPose(h, h.ground ? 'idle' : 'fall');
};
function bump(sim, h, wall) {
  if (h.pose === 'bac') slap(sim, h, wall);
  else if (h.pose === 'ball' && Math.abs(h.vx) > 420) { sim.say('slap', h, { x: h.x + wall * N.half, y: h.y - 34 }); h.vx *= -.35; }
  else h.vx = 0;
}

/* ---------- бег и воздух ---------- */
function steer(sim, h) {
  if (sim.run) { h.vx = runSpeed(sim, h); return; }
  const x = h.stick, max = h.power ? N.courage : N.run;
  if (h.ground) {
    const c = Math.cos(h.slope), hill = h.k * (x || h.vx) < 0 ? .3 + .7 * c : .65 + .35 * c, to = x * max * hill, v = h.vx;
    if (x && v * x < -N.skid && h.pose !== 'skid') { setPose(h, 'skid'); sim.say('skid', h); }
    const rate = x && v * x < 0 ? N.brake : v * x > 0 && Math.abs(v) > Math.abs(to) ? N.over : x ? N.accel : N.coast;
    h.vx = toward(v, to, rate * DT);
  } else {
    const to = x * max, v = h.vx, rate = x && v * x > max ? N.airOver : x ? N.air : N.drift; h.vx = toward(v, to, rate * DT * (h.lock > 0 ? .12 : 1));
  }
  if (x && h.lock <= 0) h.face = Math.sign(x);
}

function free(sim, h) {
  steer(sim, h);
  if (h.want > 0 && tryJump(sim, h) || h.wish > 0 && startBac(sim, h) || h.dive > 0 && goDown(sim, h)) return;
  if (h.ground) {
    if (h.clean && (h.still || h.press > .3)) return curl(sim, h);
    const speed = Math.abs(h.vx);
    if (h.pose === 'skid' && h.vx * h.stick < 0) return;
    if (h.pose === 'land' && h.t < .14 && speed < 200) return;
    setPose(h, speed > 24 ? 'run' : 'idle'); return;
  }
  const wall = h.vy > 0 || h.pose === 'wall' ? nearWall(sim, h) : 0;
  if (wall) { h.wallT = N.late; h.wallSide = wall; }
  if (wall && h.stick * wall > 0 && h.vy > 0 && !sim.run) {
    setPose(h, 'wall'); h.face = -wall; if (h.vy >= N.slide) { h.vy = Math.max(N.slide, h.vy - N.glideBrake * DT); h.g = 0; } return;
  }
  const wind = sim.kit.winds.length ? windAt(sim, h) : null;
  if (holds(h) && (h.vy > -60 || h.pose === 'glide')) {
    if (h.pose !== 'glide') { setPose(h, 'glide'); sim.say('glide', h, { on: true }); }
    if (wind) {
      h.g = 0; h.vy = toward(h.vy, wind[1] || N.glide * .4, 3600 * DT);
      if (wind[0] && !sim.run) h.vx = toward(h.vx, wind[0] + h.stick * 300, 4200 * DT); return;
    }
    if (h.vy > N.glide * sim.pace) { h.vy = Math.max(N.glide * sim.pace, h.vy - N.glideBrake * DT); h.g = 0; }
    return;
  }
  if (wind) { h.vy += wind[1] * 1.3 * DT; if (!sim.run) h.vx += wind[0] * 1.6 * DT; }
  if (h.pose === 'glide') { sim.say('glide', h, { on: false }); setPose(h, 'fall'); }
  if (h.vy >= 0 || h.pose !== 'jump' && h.pose !== 'pop' && h.pose !== 'shove') {
    if (h.pose !== 'shove' && h.pose !== 'pop' || h.t > .3) setPose(h, h.vy < -80 ? 'jump' : 'fall');
  }
}

export function tryJump(sim, h) {
  if (h.ground || h.coy > 0) {
    if (curled(h) && !canStand(sim, h)) return false; // в щели не выпрямиться
    const { x, y } = h;
    lift(h); h.vy = -launchSpeed(N.jump) * sim.pace; h.vx = Math.max(-N.bacJump, Math.min(N.bacJump, h.vx));
    const p = sim.riding(h); if (p) { h.vx += p.dx / DT * .8; h.vy += Math.min(0, p.dy / DT) * .5; }
    h.want = h.coy = 0; h.clean = false; h.bacT = 0; h.lastJump = 0; setPose(h, 'jump'); sim.say('jump', h, { x, y }); return true;
  }
  const wall = sim.run ? 0 : nearWall(sim, h) || (h.wallT > 0 ? h.wallSide : 0); if (!wall) return false;
  const again = h.climb === wall && Math.abs(h.climbX - h.x) < 120;
  if (!again) Object.assign(h, { climb: wall, climbX: h.x, climbY: h.y }); // от одной и той же стены выше первого толчка не подняться: нужна вторая напротив
  h.vx = -wall * N.wallX; h.vy = again ? -Math.min(N.wallY, launchSpeed(Math.max(30, h.y - h.climbY))) : -N.wallY;
  h.face = -wall; h.lock = N.wallLock; h.want = h.wallT = 0; h.dash = true; h.lastJump = 0; setPose(h, 'jump');
  sim.say('walljump', h, { side: wall }); return true;
}

function goDown(sim, h) {
  if (h.ground) {
    if (!h.under || h.dive <= 0) return false; h.skip = h.under; h.skipT = .25; h.dive = 0; lift(h); h.vy = 120; h.coy = 0; setPose(h, 'fall'); return true;
  }
  h.dive = 0; setPose(h, 'plukh'); h.vy = 0; h.struck = []; h.lock = 0; sim.say('plukh', h); return true;
}

/* ---------- бац ---------- */
function startBac(sim, h) {
  if (h.bacRest > 0 || !h.ground && !h.dash && h.coy <= 0) return false;
  if (curled(h) && !canStand(sim, h)) return false;
  const dir = h.wishDir; h.keep = h.vx * dir > 0 ? Math.abs(h.vx) : 0; h.dash = false; h.wish = 0; h.face = h.dir = dir;
  h.bacT = N.bacTime; h.strike = N.strike; h.struck = [];
  h.vy = h.ground ? h.vy : sim.aimBac(h, dir); setPose(h, 'bac'); h.t = 0; sim.say('bac', h, { dir }); bacStrike(sim, h);
  if (h.pose === 'bac') bac(sim, h); return true;
}
function bac(sim, h) {
  if (h.want > 0 && h.t > .05 && tryJump(sim, h)) return;
  h.vx = sim.run ? runSpeed(sim, h) + 380 : h.dir * N.bac; h.g = h.vy === 0 ? 120 : 0; h.bacT -= DT;
  if (h.bacT > 0) return;
  const same = h.stick * h.dir > 0; h.bacRest = N.bacRest;
  h.vx = h.dir * (same ? Math.max(h.keep, N.run) : h.stick ? 180 : Math.max(h.keep * .7, 380)); h.vy *= .4;
  setPose(h, h.ground ? 'run' : 'fall');
}

/* ---------- плюх ---------- */
function plukh(sim, h) {
  if (h.t < N.plukhWait) { h.vy = 0; h.vx *= .86; h.g = 0; return; }
  if (sim.run) h.vx = runSpeed(sim, h); else h.vx = toward(h.vx, h.stick * 240, 2400 * DT);
  h.vy = N.plukh; h.g = 0; strike(sim, h, { x0: h.x - 46, x1: h.x + 46, y0: h.y - 40, y1: h.y + 30 }, 'plukh', h.face);
}
function splat(sim, h) {
  if (h.want > 0 && tryJump(sim, h)) return;
  if (sim.run) steer(sim, h); else h.vx = toward(h.vx, 0, N.brake * DT);
  if (h.t > N.splat || h.t > .08 && (h.stick || h.wish > 0)) { setPose(h, 'idle'); free(sim, h); }
}

// Приземлился
export function touchdown(sim, h) {
  h.vy = h.vx * h.k; const power = Math.max(0, Math.min(1, (h.fell - 180) / 1000)); h.land = Math.max(h.land, power);
  if (h.pose === 'hurt' || h.pose === 'win') return;
  if (h.press > .12 && h.pose !== 'ball') h.clean = false; // в клубок только если палец положили у самой земли
  if (h.on) landOn(sim, h, h.pose === 'plukh'); if (!h.ground) return; // качели уже подбросили
  if (h.pose === 'plukh') { setPose(h, 'splat'); h.land = 1; sim.say('splat', h, { power: 1 }); wave(sim, h); return; }
  if (h.pose === 'shot') return shotDown(sim, h);
  if (h.fell > 240) sim.say('land', h, { power });
  if (h.pose === 'glide') sim.say('glide', h, { on: false });
  if (h.pose === 'ball') return;
  if (h.pose === 'bac') { h.vy = 0; return; }
  if (h.want > 0) return; // следующим шагом сразу прыгнет
  setPose(h, Math.abs(h.vx) > 200 ? 'run' : 'land'); h.t = 0;
}

/* ---------- клубок ---------- */
function curl(sim, h) { setPose(h, 'ball'); h.balled = 0; h.struck = []; sim.say('ball', h, { on: true }); }
function uncurl(sim, h) {
  if (!canStand(sim, h)) return false; setPose(h, h.ground ? Math.abs(h.vx) > 24 ? 'run' : 'idle' : 'fall'); sim.say('ball', h, { on: false }); return true;
}
function ball(sim, h) {
  h.balled = 0;
  if (h.want > 0 && tryJump(sim, h) || h.wish > 0 && startBac(sim, h) || h.dive > 0 && h.ground && h.under && goDown(sim, h)) return;
  if (!h.finger && uncurl(sim, h)) return free(sim, h);
  if (sim.run) { h.vx = runSpeed(sim, h); }
  else if (h.ground) {
    const tight = !canStand(sim, h), max = tight ? N.rollWalk + 60 : N.rollWalk;
    h.vx += N.slopePull * Math.sin(h.slope) * DT; h.vx = toward(h.vx, 0, N.rollBrake * DT);
    if (h.stick && (h.vx * h.stick < max || tight)) h.vx = h.vx * h.stick < max ? Math.max(-max, Math.min(max, h.vx + h.stick * (h.vx * h.stick < 0 ? 2 : 1) * N.rollStick * DT)) : h.vx;
    h.vx = Math.max(-N.roll, Math.min(N.roll, h.vx));
  } else if (h.stick && h.vx * h.stick < N.run) h.vx += h.stick * 900 * DT;
  if (Math.abs(h.vx) > 30) h.face = Math.sign(h.vx);
  if (Math.abs(h.vx) >= N.rollHit) strike(sim, h, { x0: h.x - 48, x1: h.x + 48, y0: h.y - 84, y1: h.y }, 'ball', Math.sign(h.vx));
}

/* ---------- снаряд ---------- */
export function shoot(sim, h, vx, vy, time = N.shotTime) {
  lift(h);
  Object.assign(h, { vx, vy, shotT: time, bounced: false, struck: [], dash: true, coy: 0, want: 0, dir: Math.sign(vx) || h.face });
  h.face = h.dir; setPose(h, 'shot'); h.t = 0;
}
function shot(sim, h) {
  h.shotT -= DT; h.balled = 0;
  if (h.want > 0 && h.t > .06 && canStand(sim, h)) { // выпрыгнуть на лету
    h.want = 0; h.vy = -launchSpeed(N.jump); h.vx = Math.max(-N.shotOut, Math.min(N.shotOut, h.vx)); h.lastJump = 0;
    setPose(h, 'jump'); sim.say('jump', h); return;
  }
  const ahead = 62 + Math.abs(h.vx) * DT;
  strike(sim, h, { x0: h.x - (h.vx < 0 ? ahead : 44), x1: h.x + (h.vx > 0 ? ahead : 44), y0: h.y - 90 + Math.min(0, h.vy * DT * 2), y1: h.y + 14 + Math.max(0, h.vy * DT * 2) }, 'shot', h.dir);
  if (h.shotT > 0) { h.g = N.shotG; return; }
  h.vx = toward(h.vx, 0, 500 * DT); if (h.stick * h.vx < 0) h.vx += h.stick * 900 * DT;
}
function shotWall(sim, h, side) {
  sim.say('shotwall', h, { x: h.x + side * N.half, y: h.y - 34, side });
  if (h.bounced) { h.vx = -side * 160; h.vy = Math.min(h.vy, -200); endShot(sim, h); return; }
  h.bounced = true; h.vx = -side * 1150; h.vy = -520; h.dir = h.face = -side; h.shotT = .25; h.struck = [];
}
function shotDown(sim, h) {
  if (h.shotT > 0 || h.vx * h.k < -200) { // чиркнул по земле: летит вдоль неё дальше
    const away = Math.min(-90, h.vx * h.k * 1.02 - 40); lift(h); h.vy = away; h.y -= 1; return;
  }
  sim.say('land', h, { power: .7 }); h.land = .7; h.vx = Math.max(-N.roll, Math.min(N.roll, h.vx)); endShot(sim, h);
}
function endShot(sim, h) {
  h.shotT = 0; if (h.finger || !canStand(sim, h)) { h.clean = h.finger; setPose(h, 'ball'); } else setPose(h, h.ground ? 'run' : 'fall');
}

function shove(sim, h) { if (h.t > N.shoveTime) { free(sim, h); return; } if (h.ground && h.t > .05) h.vx = toward(h.vx, 0, 1800 * DT); }
function hurt(sim, h) { h.vx = toward(h.vx, 0, 500 * DT); if (h.ground) h.vx = toward(h.vx, 0, 3000 * DT); }
function win(sim, h) { h.vx = toward(h.vx, 0, 3000 * DT); if (h.ground && h.t > 1.1 + h.i * .22) { h.t = 0; lift(h); h.vy = -760; } }

const POSES = { bac, plukh, splat, ball, shot, shove, hurt, win };
export { T };
