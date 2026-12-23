// Эффекты и пробуждение мира. Часть кадра (раздел 11 договора) и ещё fx.frame для scene.frame({ fx }), fx.stop: сколько секунд держать замирание удара.
// Частицы в fx-bits.js, воздух в fx-air.js, карта пробуждения в fx-wake.js, фигуры в fx-draw.js, что на какое событие рисовать: fx-events.js
import { createBits, rnd, span, pick, reseed, KIND } from './fx-bits.js';
import { createWake, createFloor } from './fx-wake.js';
import { createAir, WORLDS } from './fx-air.js';
import { quad, hoop, sweep, trail, gloom, pack } from './fx-draw.js';
import { ON, other, SHINE } from './fx-events.js';

// То, что сыплется от самих героев: рождается у них за спиной и лиц не закрывает
const OWN = new Set('step skid jump walljump land glide bac slap plukh splat ball boing head shot shotwall shove grind pipein pipeout hurt bubble pop respawn powerend ready drum spring'.split(' ')), PUFFS = ['puff1', 'puff2', 'puff3'], LOUD = [[1, .74, .12], [1, .26, .52], [.12, .72, 1], [.98, .95, .86], [.6, .3, 1], [.25, .88, .42], [1, .42, .2]];
const TAU = Math.PI * 2, UP = -Math.PI / 2, LEN = 26, WHITE = [1, 1, 1], CREAM = [1, .95, .8], GOLD = [1, .78, .28], clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, ease = t => 1 - (1 - t) ** 3;
const hex = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const pool = (n, make) => Array.from({ length: n }, make), free = list => { let old = list[0]; for (const q of list) { if (!q.on) return q; if (q.age > old.age) old = q; } return old; };

export function createFx(scene, { calm = false } = {}) {
  const wake = createWake(scene), floor = createFloor(), bits = createBits(floor, wake), air = createAir(wake, floor), less = calm ? .5 : 1;
  const frame = { shake: [0, 0, 0], zoom: 0, punch: 0, flash: 0, flashColor: [1, .95, .8], speed: [0, 0], fade: 0, waves: [] };
  const rings = pool(48, () => ({ on: false, age: 0, x: 0, y: 0, r0: 0, r1: 0, w: 0, life: 1, c: WHITE, sq: 1, turn: 0, from: 0, arc: 1, wob: .35, alpha: 1, seed: 0, rep: 2, rise: 0, lay: 2 })), slashes = pool(6, () => ({ on: false, age: 0, hero: 0, x: 0, y: 0, dir: 1, c: WHITE })), beams = pool(8, () => ({ on: false, age: 0, x: 0, y: 0, n: 0, r: 0, life: 1, c: WHITE, a: 1, seed: 0, top: false }));
  const lamps = pool(4, () => ({ on: false, age: 0, x: 0, y: 0, r: 0, c: WHITE, p: 0, life: 1 })), flyers = pool(28, () => ({ on: false, age: 0, x: 0, y: 0, big: false, life: 1, bow: 0 })), ripples = pool(6, () => ({ on: false, age: 0, x: 0, y: 0, r: 0, power: 0, life: 1, p: 0, far: 0 }));
  const heroes = pool(2, i => ({ i, X: new Float32Array(LEN), Y: new Float32Array(LEN), S: new Float32Array(LEN), A: new Float32Array(LEN).fill(9), head: 0, x: 0, y: 0, vx: 0, vy: 0, face: 1, pose: 'idle', power: false, run: 0, ground: true, wx: 1e9, wy: 0, s: 0, tick: 0, glow: 0, here: false })); heroes.forEach((h, i) => h.i = i);
  let A = null, world = WORLDS.bor, T = 0, real = 0, view = [0, 0, 960, 540], beat = 0, colors = [[1, .5, .3], [.3, .7, 1]], names = ['', ''], stains = new Map(), sleepy = 0, tunes = 'PMBR'; // золотые ноты собирают, поэтому нот-украшений такого цвета нет
  let trauma = 0, kx = 0, ky = 0, flash = 0, punch = 0, zoom = 0, zoomV = 0, zoomTo = 0, dim = 0, fadeTo = 0, fadeWait = 0, fadeSpeed = 3, fadeAge = 0, readyT = -1, fiveT = -1, fx5 = 0, fy5 = 0, boomT = -1, bx = 0, by = 0, rainT = 0, rainN = 0, hold = 0;

  // Насколько можно рисовать поверх в этой точке: у самых героев 0, дальше 110 единиц 1
  const near = (x, y) => { let m = 1; for (let i = 0; i < 2; i++) { const h = heroes[i]; if (!h.here) continue; const dx = x - h.x, dy = y - h.y + 54, d = dx * dx + dy * dy; if (d < 12100) m = Math.min(m, clamp((Math.sqrt(d) - 58) / 52)); } return m; };

  /* ---------- кисти для fx-events.js ---------- */
  const looks = {}, curls = [], artOf = (shape, c) => { const l = looks[shape]; return typeof c === 'string' ? l[c[Math.floor(rnd() * c.length)]] ?? l.G : l.W; }, many = n => { const q = n * less; return Math.floor(q) + (rnd() < q % 1 ? 1 : 0); };
  const toss = (K, art, x, y, ang, cone, v0, v1, size, life) => { const a = ang + span(-cone, cone), v = span(v0, v1); return bits.add(K, art, x, y, Math.cos(a) * v, Math.sin(a) * v, size, life); };
  const k = {
    bits, floor, heroes, SHINE, get A() { return A; }, get world() { return world; }, color: i => colors[i] ?? CREAM, near: (x, y, r) => Math.abs(x - view[0]) < view[2] + r && Math.abs(y - view[1]) < view[3] + r, stir: wake.stir,
    // За спиной героя пыль закрыла бы трава: поднимаем её над кромкой
    puff(x, y, vx, vy, size) { if (bits.under) { y -= 20; vy -= 55; size *= 1.3; } return bits.tint(bits.add(rnd() < .8 ? KIND.puff : KIND.haze, A[pick(PUFFS)], x, y, vx, vy, size, span(.45, .85)), world.dust); },
    dust(x, y, n, vx, vy, spread, size) { for (let i = many(n); i > 0; i--) k.puff(x + span(-spread, spread), y, vx * span(.7, 1.3), vy * span(.6, 1.4), size * span(.8, 1.2)); },
    paint(x, y, n, ang, cone, v0, v1, size, c) { if (bits.under) { y -= 14; v0 *= 1.25; v1 *= 1.25; size *= 1.1; } for (let i = many(n); i > 0; i--) { const s = size * span(.55, 1.45), j = toss(KIND.drop, artOf('drop', c), x, y, ang, cone, v0, v1 * (1.2 - s * .3), s, span(.55, 1.05)); if (typeof c !== 'string') bits.tint(j, c); } },
    debris(x, y, n, ang, cone, v0, v1, size) { for (let i = many(n); i > 0; i--) { const name = pick(world.bits), soft = name.startsWith('blade'), big = name.startsWith('clod'); toss(soft ? KIND.blade : KIND.chunk, A[name], x + span(-12, 12), y, ang, cone, v0, v1, size * span(.6, 1.2) * (big ? .55 : 1), span(.5, .95)); } },
    chunks(x, y, n, ang, cone, v0, v1, size) { for (let i = many(n); i > 0; i--) toss(KIND.chunk, A[pick(world.big)], x + span(-20, 20), y + span(-20, 20), ang, cone, v0, v1, size * span(.5, 1.2), span(.6, 1.1)); },
    wool(x, y, n, ang, cone, v0, v1, size, tall = 10) { for (let i = many(n); i > 0; i--) toss(KIND.wool, A[rnd() < .5 ? 'wool1' : 'wool2'], x, y + span(-tall, tall), ang, cone, v0, v1, size * span(.45, 1.3), span(.6, 1.2)); },
    plumes(x, y, n, ang, cone, v0, v1, size, tall = 10) { for (let i = many(n); i > 0; i--) toss(KIND.plume, A.feather, x, y + span(-tall, tall), ang, cone, v0, v1, size * span(.5, 1.2), span(1.4, 2.8)); },
    petals(x, y, n, ang, cone, v0, v1, size) { for (let i = many(n); i > 0; i--) toss(KIND.petal, A[pick(rnd() < .6 ? world.petals : world.leaves)], x, y, ang, cone, v0, v1, size * span(.7, 1.3), span(1, 2.1)); },
    note(x, y, vx, vy, size, life) { return bits.add(KIND.note, artOf(rnd() < .7 ? 'note1' : 'note2', tunes), x, y, vx, vy, size, life); },
    notes(x, y, n, ang, cone, v0, v1, size, life) { for (let i = many(n); i > 0; i--) { const a = ang + span(-cone, cone), v = span(v0, v1); k.note(x, y, Math.cos(a) * v, Math.sin(a) * v, size * span(.7, 1.25), life * span(.7, 1.2)); } },
    stars(x, y, n, r, size) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, d = r * (.35 + .65 * rnd()); bits.wait(bits.tint(bits.add(KIND.star, A.star, x + Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * 60, Math.sin(a) * 60, size * span(.4, 1.1), span(.25, .5)), CREAM), rnd() * .16); } },
    sparkle(x, y, a, v) { bits.tint(bits.add(KIND.spark, A.spark, x, y, Math.cos(a) * v, Math.sin(a) * v, span(.4, .9), span(.2, .5)), rnd() < .4 ? CREAM : GOLD); },
    splat(x, y, size, c, life, K = KIND.splat) { const i = bits.add(K, artOf('splat', c), x, y, 0, 0, size, life); if (typeof c !== 'string') bits.tint(i, c); return i; },
    ring(x, y, r0, r1, w, life, c, sq = 1) { const q = free(rings); q.on = true; q.age = 0; q.x = x; q.y = y; q.r0 = r0; q.r1 = r1; q.w = w; q.life = life; q.c = c; q.sq = sq; q.turn = 0; q.from = rnd() * TAU; q.arc = 1; q.wob = .35; q.alpha = 1; q.seed = rnd() * 9; q.rep = Math.max(1, Math.round((r0 + r1) * 3 / (512 * w / 80))); q.rise = 0; q.lay = sq < .5 ? 1 : 2; return q; },
    beams(x, y, n, r, life, c, a) { const q = free(beams); q.on = true; q.age = 0; q.x = x; q.y = y; q.n = n; q.r = r; q.life = life; q.c = c; q.a = calm ? a * .5 : a; q.seed = rnd() * 9; q.top = false; return q; },
    slash(hero, x, y, dir, c) { const q = free(slashes); q.on = true; q.age = 0; q.hero = hero ?? -1; q.x = x; q.y = y; q.dir = dir; q.c = c; },
    lamp(x, y, r, c, p, life) { const q = free(lamps); q.on = true; q.age = 0; q.x = x; q.y = y; q.r = r; q.c = c; q.p = calm ? p * .4 : p; q.life = life; },
    wave(x, y, life, power, far, age = 0) { const q = free(ripples); q.on = true; q.age = age; q.x = x; q.y = y; q.life = life; q.p = power; q.far = far; },
    fly(x, y, big) { if (!me.goal) return; const q = free(flyers); q.on = true; q.age = 0; q.x = x; q.y = y; q.big = !!big; q.life = span(.5, .62) + (big ? .15 : 0); q.bow = span(-140, 140); },
    shake(p) { trauma = Math.min(1, trauma + p * (calm ? .15 : 1)); }, kick(x, y) { if (!calm) { kx += x; ky += y; } }, stop(s) { me.stop = Math.max(me.stop, s); hold = Math.max(hold, s); }, punch(p) { punch = Math.max(punch, calm ? p * .25 : p); }, flash(p, c) { flash = Math.max(flash, calm ? p * .35 : p); frame.flashColor = c; },
    fade(to, time, wait = 0) { fadeTo = to; fadeSpeed = 1 / time; fadeWait = wait; fadeAge = 0; },
    gather() { readyT = 0; },
    // Салют: ноты, ленты, лепестки, краска во все стороны, потом всё кружится вниз
    party(x, y, n, power) { for (let i = 0; i < n * less; i++) { const a = rnd() * TAU, v = (300 + 2700 * rnd() ** .7) * power, vx = Math.cos(a) * v, vy = Math.sin(a) * v * .8 - 420 * power, q = rnd(); if (q < .42) bits.add(KIND.party, artOf(rnd() < .65 ? 'note1' : 'note2', tunes), x, y, vx, vy, span(.55, 1.15), span(1.6, 3.4)); else if (q < .6) bits.add(KIND.curl, pick(curls), x, y, vx, vy, span(.6, 1.1), span(1.6, 3.2)); else if (q < .8) bits.add(KIND.petal, A[pick(world.petals)], x, y, vx * 1.1, vy, span(.7, 1.2), span(1.4, 3)); else bits.add(KIND.drop, artOf('drop', world.colors), x, y, vx * .6, vy * .7, span(.4, 1), span(.7, 1.3)); } },
    rain(n, time) { rainN = n * less; rainT = time; },
    // Ладони встретились: всё стягивается к ним
    five(x, y) { fiveT = 0; fx5 = x; fy5 = y; k.shake(.16); k.stop(.05); bits.tint(bits.add(KIND.flash, A.glow, x, y, 0, 0, 1.4, .2), CREAM); for (let i = 0; i < 70 * less; i++) { const a = rnd() * TAU, d = span(260, 760), t = span(.2, .36), j = bits.add(KIND.streak, rnd() < .5 ? A.spark : artOf('drop', world.colors), x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d / t * 1.35, -Math.sin(a) * d / t * 1.35, span(.6, 1.2), t); bits.wait(j, rnd() * .1); } },
    // ТАРАРАМ
    boom(x, y) {
      boomT = 0; bx = x; by = y; fiveT = readyT = -1; k.stop(.2); k.shake(1); k.flash(.42, CREAM); k.punch(.8); zoom = 0; zoomV = calm ? -.12 : -1.25; if (!calm) ky += 46;
      for (let i = 0; i < 7; i++) { const q = k.ring(x, y, 30, 820 + i * 210, 210 - i * 16, .85 + i * .09, LOUD[i]); q.age = -i * .09; q.wob = .5; q.rep = 5; } k.wave(x, y, 1, 2.6, 1500); k.wave(x, y, 1, 1.8, 1500, -.16); k.wave(x, y, 1, 1.2, 1500, -.32);
      for (const c of ['P', 'B', 'G']) { bits.wait(k.splat(x + span(-40, 40), y + span(-40, 40), c === 'G' ? 3.4 : c === 'B' ? 4.6 : 5.6, c, .42), c === 'P' ? 0 : c === 'B' ? .03 : .06); } bits.tint(bits.add(KIND.star, A.star, x, y, 0, 0, calm ? 2 : 4, .22), CREAM); k.beams(x, y, 20, 1900, 1.5, GOLD, .6); k.beams(x, y, 13, 1700, .75, [1, .45, .7], .4); k.party(x, y, 330, 1); k.paint(x, y, 70, 0, 3.14, 500, 2100, .95, world.colors); k.stars(x, y, 26, 620, 1.5); k.lamp(x, y, 1700, CREAM, .22, 1.1); k.rain(110, 1.8); wake.stir(x, y, 260, 9);
    },
  };

  /* ---------- кромка краски, сонные z ---------- */
  function spill(x, y, a) {
    if (bits.live > 1150) return; const n = less * .8, m = Math.floor(n) + (rnd() < n % 1 ? 1 : 0);
    for (let i = 0; i < m; i++) { const px = x + span(-32, 32), py = y + span(-32, 32), q = rnd(), an = a + span(-.7, .7), v = span(80, 360), vx = Math.cos(an) * v, vy = Math.sin(an) * v - span(40, 190); if (q < .42) { const j = bits.add(KIND.drop, artOf('drop', world.colors), px, py, vx, vy, span(.18, .5), span(.5, .9)); if (py > bits.P.floor[j] - 4) bits.P.on[j] = 0; } else if (q < .74) bits.add(KIND.petal, A[pick(rnd() < .6 ? world.petals : world.leaves)], px, py, vx * .8, vy, span(.5, .95), span(.9, 1.9)); else if (q < .84) k.note(px, py, vx * .6, vy * .8 - 60, span(.34, .62), span(.7, 1.3)); else bits.tint(bits.add(KIND.star, A.star, px, py, vx * .3, vy * .3, span(.25, .6), span(.25, .5)), CREAM); }
  }
  function snore(dt) { sleepy += dt; if (sleepy < .55) return; sleepy = 0; const x = view[0] + span(-.95, .95) * view[2], y = floor.at(x, view[1] - view[3], 0); if (y > view[1] + view[3] || wake.since(x, y - 60) > -1 || wake.since(x - 220, y) > 0 || wake.since(x + 220, y) > 0) return; for (let i = 0; i < 3; i++) bits.wait(bits.turn(bits.add(KIND.zed, A.z, x + i * 6, y - 70, 16 + i * 5, -58 - i * 8, .42 + i * .2, 2.5), span(-.2, .2), .06), i * .42); }

  /* ---------- то, что тянется за героем ---------- */
  const due = (h, every) => { if (h.tick < every) return false; h.tick = 0; return true; }; // чему пора случиться
  function follow(h, q, dt) {
    const jumped = Math.hypot(q.x - h.x, q.y - h.y) > 260; h.x = q.x; h.y = q.y; h.vx = q.vx ?? 0; h.vy = q.vy ?? 0; h.face = q.face ?? 1; h.pose = q.pose; h.power = !!q.power; h.run = q.run ?? 0; h.ground = !!q.ground; h.here = q.pose !== 'pipe';
    if (!dt || q.pose === 'pipe') return; const { pose } = h, speed = Math.hypot(h.vx, h.vy), gone = pose === 'bubble' || pose === 'hurt', up = pose === 'ball' || pose === 'shot' ? 40 : 54; for (let i = 0; i < LEN; i++) h.A[i] += dt; if (jumped) h.A.fill(9);
    if (Math.hypot(h.x - h.wx, h.y - h.wy) > 80 && !gone) { h.wx = h.x; h.wy = h.y; wake.stir(h.x, h.y - 50, 70, h.power ? 1.7 : pose === 'shot' ? 1.4 : 1); }
    const s = pose === 'shot' ? 1 : pose === 'bac' ? .75 : pose === 'plukh' ? .85 : h.power ? .62 : pose === 'ball' && speed > 420 ? .45 : pose === 'grind' ? .4 : speed > 900 ? .35 : 0; h.head = (h.head + 1) % LEN; h.X[h.head] = h.x; h.Y[h.head] = h.y - up; h.S[h.head] = h.s = s > h.s ? h.s + (s - h.s) * .4 : s; h.A[h.head] = 0;
    h.tick += dt; const c = colors[h.i], d = Math.sign(h.vx) || h.face, feet = h.y - 5;
    if (pose === 'grind') { for (let n = 0; n < 2; n++) if (rnd() < dt * 55) { k.sparkle(h.x - d * 8, h.y - 1, (d > 0 ? Math.PI + .35 : -.35) + span(-.5, .5), span(200, 760)); } if (due(h, .11)) k.note(h.x - d * 20, h.y - 20, -d * span(60, 200), -span(120, 260), .4, .7); }
    else if (pose === 'skid') { if (due(h, .035)) { k.dust(h.x + d * 26, feet, 1, d * 260, -90, 8, .4); k.debris(h.x + d * 28, feet, 1, UP + d * .8, .4, 240, 560, .5); } }
    else if (pose === 'wall') { if (due(h, .07)) { k.dust(h.x + h.face * 26, h.y - span(10, 90), 1, -h.face * 70, -70, 4, .26); k.debris(h.x + h.face * 26, h.y - 20, 1, UP - h.face * .8, .5, 80, 220, .42); } }
    else if (pose === 'glide') { if (due(h, .09)) { bits.tint(bits.add(KIND.streak, A.spark, h.x + span(-64, 64), h.y + span(-10, 40), -h.vx * .1, -span(260, 420), span(.4, .8), span(.2, .34)), CREAM, .7); if (rnd() < .35) k.petals(h.x + span(-50, 50), h.y, 1, UP, .5, 80, 200, .55); } }
    else if (pose === 'shot') { if (due(h, .028)) { k.puff(h.x - d * 30, h.y - 40 + span(-20, 20), -d * span(20, 160), span(-40, 40), span(.24, .42)); k.paint(h.x - d * 24, h.y - 40, 2, d > 0 ? Math.PI : 0, .6, 120, 520, .4, c); if (rnd() < .4) k.note(h.x, h.y - 40, -d * span(40, 240), span(-160, 160), .5, .8); } }
    else if (pose === 'ball') { if (h.ground && speed > 240 && due(h, .06)) { k.dust(h.x - d * 26, feet, 1, -d * 120, -60, 6, .26); k.debris(h.x - d * 20, feet, 1, UP - d * .9, .4, 160, 420, .42); k.paint(h.x - d * 16, feet, 1, UP - d * .8, .4, 160, 380, .3, c); } }
    else if (pose === 'plukh') { if (due(h, .03)) bits.tint(bits.add(KIND.streak, A.spark, h.x + span(-40, 40), h.y - span(60, 150), 0, 900, span(.8, 1.4), .16), CREAM); }
    else if (pose === 'bubble') { if (due(h, .3)) bits.add(KIND.bubble, A.bub, h.x + span(-50, 50), h.y - 20, 0, -60, span(.14, .3), span(.8, 1.4)); }
    if (h.power && !gone && rnd() < dt * 15) { const j = k.note(h.x - d * 14, h.y - span(10, 96), -h.vx * .12, span(-150, -30), span(.36, .62), .8); bits.P.vx[j] += span(-60, 60); if (rnd() < .5) k.stars(h.x, h.y - 54, 1, 60, .5); }
  }

  /* ---------- камера и кадр ---------- */
  function lens(dt) {
    trauma = Math.max(0, trauma - dt * 1.9); const q = trauma * trauma * 34, t = real, damp = Math.exp(-dt * 13); kx *= damp; ky *= damp; frame.shake[0] = q * (Math.sin(t * 61) * .6 + Math.sin(t * 97 + 1) * .4) + kx * Math.cos(t * 40); frame.shake[1] = q * (Math.sin(t * 73 + 2) * .6 + Math.sin(t * 113) * .4) + ky * Math.cos(t * 34); const most = calm ? 4 : 52, far = Math.hypot(frame.shake[0], frame.shake[1]); if (far > most) { frame.shake[0] *= most / far; frame.shake[1] *= most / far; } // сколько бы ни случилось разом
    const five = fiveT >= 0; zoomTo = five ? calm ? .02 : .1 : 0; zoomV += ((zoomTo - zoom) * 150 - zoomV * 14) * dt; zoom += zoomV * dt; frame.zoom = zoom; punch *= Math.exp(-dt * 6); frame.punch = punch < .01 ? 0 : punch + (five ? .1 : 0); flash *= Math.exp(-dt * (calm ? 4 : 7)); frame.flash = flash < .004 ? 0 : flash; dim += ((five ? 1 : 0) - dim) * (1 - Math.exp(-dt * (five ? 16 : 11))); if (dim < .01) dim = 0;
    let sx = 0, sy = 0; for (const h of heroes) { if (h.pose === 'shot') sx += Math.sign(h.vx) * .8; else if (h.power && Math.abs(h.vx) > 500) sx += Math.sign(h.vx) * .22; if (h.pose === 'plukh') sy += .4; } const s = 1 - Math.exp(-dt * 12); frame.speed[0] += (Math.max(-1, Math.min(1, sx)) - frame.speed[0]) * s; frame.speed[1] += (sy - frame.speed[1]) * s;
    if (dt) { fadeAge += dt; if (fadeWait > 0) fadeWait -= dt; else frame.fade += Math.max(-dt * fadeSpeed, Math.min(dt * fadeSpeed, fadeTo - frame.fade)); if (fadeTo && fadeAge > 2.4) { fadeTo = 0; fadeSpeed = 3; } } // никто не открыл: откроем сами
    const { waves } = frame; waves.length = 0; for (const q of ripples) { if (!q.on) continue; q.age += dt; if (q.age >= q.life) { q.on = false; continue; } if (q.age < 0) continue; const t = q.age / q.life; q.r = 20 + (q.far - 20) * ease(t); q.power = q.p * (1 - t) * (1 - t); waves.push(q); }
  }

  const me = {
    frame, stop: 0,
    goal: [.06, .075],   // null: ноты к счётчику ведёт кто-то другой (hud). куда на экране летят собранные ноты, доли ширины и высоты: счётчик скажет сам
    landed: 0,           // сколько нот долетело: счётчик может подпрыгнуть
    wake: wake.stir,     // будить мир только этим: тогда по кромке полетит краска
    awake: wake.since,
    asleep() { scene.asleep(); wake.sleep(); },
    live: () => bits.live,
    level(level) {
      const { art } = scene; A = {}; for (const [name, a] of art.map) if (name.startsWith('f.')) A[name.slice(2)] = a; for (const shape of ['drop', 'blob', 'splat', 'note1', 'note2']) { looks[shape] = {}; for (const c of 'GRPVBMW') looks[shape][c] = A[shape + c]; } curls.length = 0; for (let i = 1; i < 5; i++) curls.push(A[`curl${i}`]); stains = new Map([...'GRPVBMW'].map(c => [A[`drop${c}`], A[`blob${c}`]])); bits.stain = a => stains.get(a) ?? a;
      world = WORLDS[level.world] ?? WORLDS.bor; tunes = world.colors.replace('G', ''); reseed(level.id.length * 977 + 7); wake.level(level); floor.level(level); bits.clear(); air.level(A, world); for (const list of [rings, slashes, beams, lamps, flyers, ripples]) for (const q of list) q.on = false; for (const h of heroes) { h.A.fill(9); h.wx = 1e9; h.x = level.start.x; h.y = level.start.y; h.power = false; h.pose = 'idle'; }
      T = real = trauma = kx = ky = flash = punch = zoom = zoomV = dim = fadeTo = rainT = rainN = hold = me.stop = 0; frame.fade = 0; readyT = fiveT = boomT = -1; view = [level.start.x, level.start.y - 200, 960, 540];
    },
    event(e, ctx) { take(ctx); const h = e.hero === undefined ? null : heroes[e.hero]; bits.under = e.type === 'note' ? 2 : OWN.has(e.type) ? 1 : 0; (ON[e.type] ?? (e.type.startsWith('boss') ? other : null))?.(k, e, h); bits.under = 0; },
    update(dt, ctx) {
      take(ctx); real += dt; const slow = dt * (hold > 0 && !ctx.level?.run ? .1 : 1); hold = Math.max(0, hold - dt); T += slow; // удар замер: брызги тоже почти стоят. В уровне-беге замирания нет
      wake.tick(dt); const { sim } = ctx, list = sim?.heroes ?? []; for (let i = 0; i < 2; i++) if (list[i]) { bits.under = 1; follow(heroes[i], list[i], slow); } else heroes[i].here = false; bits.under = 0;
      if (slow) {
        if (readyT >= 0) { readyT += slow; if (ctx.meter !== undefined && ctx.meter < .999 && readyT > .1) readyT = -1; } else if (ctx.meter >= .999 && boomT < 0) readyT = 0; if (fiveT >= 0 && (fiveT += slow) > 1.2) fiveT = -1; if (boomT >= 0 && (boomT += slow) > 3) boomT = -1;
        if (dt) wake.edge(dt, view[0], view[1], view[2], view[3], spill); snore(slow); bits.update(slow, world.wind);
        if (rainT > 0) { rainT -= slow; for (let n = rainN * slow / 1.7 + rnd(); n > 1; n--) { const x = view[0] + span(-1, 1) * view[2], y = view[1] - view[3] - 60, q = rnd(); bits.add(q < .5 ? KIND.party : q < .75 ? KIND.curl : KIND.petal, q < .5 ? artOf('note1', tunes) : q < .75 ? pick(curls) : A[pick(world.petals)], x, y, span(-80, 80), span(160, 420), span(.55, 1), span(1.8, 3)); } }
        for (const l of [rings, slashes, beams, lamps]) for (let i = 0; i < l.length; i++) { const q = l[i]; if (q.on && (q.age += slow) >= (q.life ?? .3)) q.on = false; }
        for (const q of flyers) if (q.on) { if ((q.age += slow) >= q.life) { q.on = false; me.landed++; } else if (rnd() < slow * (q.big ? 60 : 26)) { where(q, q.age / q.life); bits.under = 2; bits.tint(bits.add(KIND.star, A.star, spot[0] + span(-12, 12), spot[1] + span(-12, 12), 0, 30, span(.2, .45), span(.2, .4)), CREAM); bits.under = 0; } }
      }
      lens(dt);
    },
    behind(b) { air.draw(b, true, T, beat, view, near); for (const q of beams) if (q.on && !q.top) shine(b, q); circles(b, 0); orbit(b, false); for (const h of heroes) tail(b, h); bits.draw(b, 0, view, near); },
    get loud() { return boomT >= 0 && boomT < 1.5; },
    actors(b) { circles(b, 1); bits.draw(b, 1, view, near); },
    fx(b) {
      for (const q of beams) if (q.on && q.top) shine(b, q); if (dim > 0) hush(b); bits.draw(b, 2, view, near);
      circles(b, 2);
      for (const q of slashes) if (q.on) swish(b, q); for (const q of flyers) if (q.on) flight(b, q); orbit(b, true); air.draw(b, false, T, beat, view, near);
    },
    light(add) {
      for (const q of lamps) if (q.on) add(q.x, q.y, q.r, q.c, q.p * (1 - q.age / q.life) ** 1.5); if (dim > 0) add(fx5, fy5, 480, CREAM, .3 * dim); for (let i = 0; i < air.lit; i++) { const l = air.lamps[i]; add(l[0], l[1], 130, l[3], l[2]); }
      for (const h of heroes) { h.glow += ((h.power ? .5 : readyT >= 0 ? .16 : h.pose === 'shot' || h.pose === 'grind' ? .6 : 0) - h.glow) * .12; if (h.glow > .05) add(h.x, h.y - 50, 300, h.power || readyT >= 0 ? GOLD : colors[h.i], h.glow); }
    },
  };
  function take(ctx) { if (ctx.view) view = ctx.view; beat = ctx.beat ?? beat; if (ctx.colors) for (let i = 0; i < 2; i++) if (ctx.colors[i] && ctx.colors[i] !== names[i]) { names[i] = ctx.colors[i]; colors[i] = hex(names[i]); } }

  /* ---------- фигуры ---------- */
  // Кольца кистью: раскрываются рывком и рвутся на мазки. Лежащие на земле обнимают героя: дальняя половина за спиной, ближняя перед ним
  function circles(b, lay) {
    for (let i = 0; i < rings.length; i++) {
      const q = rings[i], flat = q.lay === 1; if (!q.on || q.age < 0 || (flat ? lay > 1 : q.lay !== lay)) continue; const t = q.age / q.life, R = q.r0 + (q.r1 - q.r0) * ease(t), w = q.w * Math.min(1, .3 + t * 5) * (1 - t * .45);
      hoop(b, A.stroke, q.x, q.y - q.rise * ease(t), R, w, q.sq, q.turn, flat ? Math.max(1, Math.round(q.rep / 2)) : q.rep, flat ? lay ? 0 : Math.PI : q.from + t * .5, flat ? .5 : q.arc, q.wob, Math.max(.01, (t - .3) / .7), q.seed, q.c[0], q.c[1], q.c[2], q.alpha * Math.min(1, (1 - t) * 4), .1, 1.02);
    }
  }
  function tail(b, h) { const c = colors[h.i], fat = h.pose === 'shot' ? 104 : h.power ? 92 : 86; if (h.power) { const n = SHINE[Math.floor(T * 7 + h.i * 3) % 6]; trail(b, A.swipe, h.X, h.Y, h.S, h.A, LEN, h.head, .42, fat * 1.25, n[0], n[1], n[2], .75, .2, 1); } trail(b, A.swipe, h.X, h.Y, h.S, h.A, LEN, h.head, .34, fat, c[0], c[1], c[2], .95, .05, .9); trail(b, A.swipe, h.X, h.Y, h.S, h.A, LEN, h.head, .2, fat * .42, 1, .97, .86, .9, .3, 1.1); }
  // Росчерк баца: кисть проводит дугу сверху вниз перед героем
  function swish(b, q) {
    const h = heroes[q.hero], x = (h ? h.x : q.x) + q.dir * 14, y = h ? h.y - 56 : q.y, t = q.age, go = ease(clamp(t / .13)), out = clamp((.3 - t) / .17), a1 = -1.9 + 3.1 * go, a0 = -1.9 + 3.1 * clamp((t - .07) / .2) ** 1.5, s = q.dir, c = q.c; if (a1 - a0 < .05) return; const p0 = s > 0 ? a0 : Math.PI - a0, p1 = s > 0 ? a1 : Math.PI - a1;
    sweep(b, A.swipe, x, y, 92, 104, .92, 0, p0, p1, c[0], c[1], c[2], out, .05, 1); sweep(b, A.swipe, x, y, 100, 58, .92, 0, p0 + (p1 - p0) * .16, p1, 1, .97, .88, out, .25, 1.15); sweep(b, A.swipe, x, y, 134, 26, .92, 0, p0 + (p1 - p0) * .3, p1 - s * .12, c[0], c[1], c[2], out * .9, .1, 1);
  }
  function shine(b, q) { const t = q.age / q.life, a = q.a * Math.min(1, t * 9) * (1 - t) ** 1.4 * .42, R = q.r * (.45 + .55 * ease(t)); if (a < .005) return; for (let i = 0; i < q.n; i++) { const w = Math.sin(i * 7.3 + q.seed * 5) * .5 + .5; quad(b, A.ray, q.x, q.y, i / q.n * TAU + q.seed + t * .7 + w * .4, (.5 + w * 1.1) * q.r / 520, R / 400 * (.6 + w * .55), pack(q.c[0], q.c[1], q.c[2], a * (.45 + .55 * w), 1), 1.1); } const g = Math.min(2.2, q.r / 420); quad(b, A.glow, q.x, q.y, 0, g, g, pack(q.c[0], q.c[1], q.c[2], a * (calm ? .25 : .5), 1), 1); }
  // Нота летит к счётчику: дугой, с хвостом из света
  function where(q, t) { const gx = view[0] + (me.goal[0] * 2 - 1) * view[2], gy = view[1] + (me.goal[1] * 2 - 1) * view[3], e = t * t * (1.6 - .6 * t), hop = Math.sin(Math.min(1, t * 1.25) * Math.PI); spot[0] = q.x + (gx - q.x) * e + hop * q.bow * .6; spot[1] = q.y + (gy - q.y) * e - hop * 60; }
  const spot = [0, 0], tx = new Float32Array(14), ty = new Float32Array(14), ts = new Float32Array(14), ta = new Float32Array(14);
  function flight(b, q) { const t = q.age / q.life, n = 14; for (let i = 0; i < n; i++) { where(q, Math.max(0, t - i * .02)); tx[n - 1 - i] = spot[0]; ty[n - 1 - i] = spot[1]; ts[n - 1 - i] = (1 - i / n) * Math.min(1, t * 5) * near(spot[0], spot[1]); ta[n - 1 - i] = 0; } trail(b, A.swipe, tx, ty, ts, ta, n, n - 1, 1, q.big ? 54 : 26, 1, .78, .28, .9, .75, 1.1); where(q, t); const clear = near(spot[0], spot[1]); if (clear < .02) return; const s = (q.big ? 1.15 : .62) * (1 + .5 * Math.sin(Math.min(1, t * 4) * Math.PI)); quad(b, A.glow, spot[0], spot[1], 0, s * .5, s * .5, pack(1, .8, .35, .55 * clear, 1), 1); quad(b, A.note1G, spot[0], spot[1], Math.sin(t * 14) * .25, s, s, pack(1, 1, 1, clear, 0), .9); }
  // Сила полна: ноты бегут вокруг обоих. half: те, что сейчас впереди. На «ладонях» стягиваются
  function orbit(b, front) {
    if (readyT < 0 && fiveT < 0) return; const suck = fiveT >= 0 ? ease(clamp(fiveT / .3)) : 0, grow = clamp(readyT < 0 ? 1 : readyT * 2.5), n = 7, bump = 1 + .16 * Math.max(0, 1 - (beat % 1) * 2.2) ** 2;
    for (const h of heroes) { if (h.pose === 'bubble' || h.pose === 'hurt' || h.pose === 'pipe') continue; if (!front) quad(b, A.glow, h.x, h.y - 52, 0, 1.25 * bump * grow, 1.45 * bump * grow, pack(1, .72, .25, .15 * (1 - suck), 1), 1); for (let i = 0; i < n; i++) { const a = T * 3.1 * (h.i ? -1 : 1) + i / n * TAU, s = Math.sin(a); if (s >= 0 !== front) continue; const R = 86 * (.4 + .6 * grow); let x = h.x + Math.cos(a) * R, y = h.y - 50 + s * 34 + Math.sin(a * 2 + i) * 10 + (i % 3 - 1) * (front ? 9 : 24); x += (fx5 - x) * suck; y += (fy5 - y) * suck; const z = (.5 + .16 * s) * bump * grow * (1 - suck * .5), c = 'GPBMRV'[(i + h.i * 2) % 6]; const clear = front ? Math.max(suck, clamp((Math.abs(x - h.x) - 24) / 26)) : 1; if (clear < .02) continue; quad(b, i % 3 ? A[NOTE1[c]] : A[NOTE2[c]], x, y, Math.sin(T * 5 + i) * .2, z, z, pack(1, 1, 1, clear, 0), .75 + .4 * (s > 0)); if (front) quad(b, A.mote, x + 8, y - 8, 0, z, z, pack(1, .9, .6, .5 * clear, 1), 1.2); } }
  }
  // Тишина перед громом: вокруг темно, у ладоней круг света
  function hush(b) { const t = fiveT < 0 ? 1 : clamp(fiveT / .35), R = 330 - 90 * t; gloom(b, A.white, fx5, fy5, R, R + 460, 4200, .03, .03, .14, dim * .86); quad(b, A.glow, fx5, fy5, 0, 2.6 * dim, 2.6 * dim, pack(1, .8, .42, .12 * dim, 1), 1); hoop(b, A.stroke, fx5, fy5, R * .86, 20, 1, 0, 4, T * 2.2, .82, .4, 0, 2, 1, .86, .5, dim * .8, .3, 1.15); hoop(b, A.stroke, fx5, fy5, R * .62, 12, 1, 0, 3, -T * 3.1, .7, .4, 0, 5, 1, .97, .9, dim * .7, .3, 1.15); const s = (.4 + 1 * t) * dim; quad(b, A.star, fx5, fy5, T * 1.6, s, s, pack(1, .97, .85, 1, .8), 1.3); }
  return me;
}
const NOTE1 = {}, NOTE2 = {}; for (const c of 'GPBMRV') { NOTE1[c] = `note1${c}`; NOTE2[c] = `note2${c}`; }
