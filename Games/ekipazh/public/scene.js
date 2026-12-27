// Режиссёр: камера, свет и что происходит с кораблём на каждое событие игры. Рисует из состояния, время берёт у игры.
import { T, PI, clamp, smooth, lerp, chase, rnd, out, paint, add, group, ball, box, tube, hoop, pill, rod } from './kit.js';
import { pipeline, lens } from './post.js';
import { sky, rush, globe, belt } from './space.js';
import { ship, debris } from './ship.js';
import { effects } from './fx.js';
import { asteroid, lasers, whale, pod } from './guests.js';
import { ground } from './ground.js';
import { EVENTS, BRAKE, TIME, LOSS } from './rules.js';

const canvas = document.getElementById('space'), WIDE = 16 / 9, FOV = 33, STAND = 3.26; // STAND: высота корабля, когда он стоит на площадке
let renderer, post, camera, all, space, land, sun, rim, stars, dust, planet, rocks, craft, fx, rig, rock, beams, beast, boat, quality = 2, calm = false, dead = false;
const V = new T.Vector3(), W = new T.Vector3(), cam = { pos: new T.Vector3(), look: new T.Vector3(), fov: FOV }, goal = { pos: new T.Vector3(), look: new T.Vector3(), fov: FOV };
const spring = (k, c) => ({ x: 0, v: 0, k, c, step(dt) { for (let n = Math.ceil(dt / .02), h = dt / n; n > 0; n--) { this.v += (-this.k * this.x - this.c * this.v) * h; this.x += this.v * h; } return this.x; } });
const roll = spring(30, 3.2), pitch = spring(34, 4), slide = spring(12, 3.4), hop = spring(120, 7);
const show = { speed: 4, boost: 0, burn: 0, shake: 0, blur: 0, split: 0, wash: 0, zoom: 0, turn: 0, choke: 0, onGround: false, cut: true, fire: 0, smoke: 0, vent: 0, dust: 0, spark: 0, salute: 0, chain: 0, gone: false, whaleX: 0, wake: 0, mend: 0, clear: 0, slow: 1 };
const windows = new Map(), outside = new Set(), flying = []; let trinkets = []; // outside: кто уже вышел из корабля, в окне его больше нет

/* ---------- отражения на хроме: сверху тёплая лампа, снизу голубой свет планеты ---------- */
function room() {
  const s = new T.Scene(), panel = (color, power, x, y, z, w, h, d) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })); m.position.set(x, y, z); s.add(m); };
  s.background = new T.Color(0x0a1020).multiplyScalar(.6);
  panel(0xf1e4d6, 1.3, 0, 9, 3, 16, .1, 7); panel(0xffffff, 3.4, -2, 7, 7, 7, .1, 1.1); panel(0x2f9dff, 1.9, 0, -8, 4, 18, .1, 7); panel(0x9fe8ff, 3.6, 3, -5.5, 8, 11, .7, .1); panel(0x7a2a52, 1.1, -11, 2, 0, .1, 8, 12); panel(0x24406e, 1.1, 11, 1, 0, .1, 9, 12); panel(0x101725, .8, 0, 0, -11, 20, 14, .1); panel(0xffe7c8, 2, 6, 3.4, 9, 2.4, 1.2, .1);
  const maker = new T.PMREMGenerator(renderer), map = maker.fromScene(s, .025).texture; maker.dispose(); return map;
}
// Что вылетает из пробоины вместе с искрами
function junk(root) {
  const list = [], thing = make => { const g = group(root); make(g); g.visible = false; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); list.push({ g, v: new T.Vector3(), w: new T.Vector3(), life: 0 }); };
  thing(g => { const c = paint(0xee5a3f, .3, .1); ball(g, c, 0, 0, 0, .3, .26, .3); tube(g, c, 0, .26, 0, .16, .06); ball(g, c, 0, .33, 0, .05); rod(g, c, [.22, 0, 0], [.5, .22, 0], .05); hoop(g, c, -.3, .03, 0, .16, .035); });
  thing(g => { tube(g, paint(0xe08a45, .8), 0, -.3, 0, .2, .26, .14); const c = paint(0x4cbf68, .8); pill(g, c, 0, .05, 0, .13, .34); rod(g, c, [.1, 0, 0], [.27, .02, 0], .06); rod(g, c, [.27, .02, 0], [.27, .22, 0], .06); rod(g, c, [-.1, .1, 0], [-.26, .12, 0], .06); rod(g, c, [-.26, .12, 0], [-.26, .28, 0], .06); });
  thing(g => { const c = paint(0xffd23c, .35); ball(g, c, 0, 0, 0, .3, .22, .24); ball(g, c, .2, .27, 0, .17); ball(g, paint(0xff8a2b, .4), .38, .25, 0, .1, .04, .07); for (const z of [-.08, .08]) ball(g, paint(0x111111, .3), .31, .33, z, .025); });
  thing(g => { const c = paint(0x8a5a36, .7); tube(g, c, 0, .14, 0, .14, .44, .15); const f = pill(g, c, .15, -.12, 0, .13, .26); f.rotation.z = PI / 2; box(g, paint(0x3a281c, .9), .1, -.26, 0, .56, .05, .24); tube(g, paint(0xe9c08a, .8), 0, .36, 0, .16, .08); });
  thing(g => { const c = paint(0x47bdf0, .4, .2); ball(g, c, 0, 0, 0, .34, .19, .11); const t = tube(g, c, -.42, 0, 0, .02, .26, .2, 4); t.rotation.z = -PI / 2; t.scale.z = .25; ball(g, paint(0xffffff, .3), .2, .05, .09, .06); ball(g, paint(0x111111, .3), .215, .05, .14, .03); });
  thing(g => { tube(g, paint(0xf0d9a8, .8), 0, 0, 0, .34, .05); tube(g, paint(0xf2a93c, .6), 0, .035, 0, .29, .03); for (let i = 0; i < 6; i++) tube(g, paint(0xc9312a, .6), Math.cos(i * 2.4) * .16, .055, Math.sin(i * 2.4) * .16, .06, .02); });
  return list;
}

function resize() {
  const w = Math.min([1120, 1440, 1920][quality], Math.round(innerWidth * devicePixelRatio)), h = Math.max(2, Math.round(w * innerHeight / Math.max(1, innerWidth))); if (w < 2) return;
  renderer.setSize(w, h, false); post.resize(w, h); camera.aspect = w / h;
}
// Не успевает рисовать: берём меньше точек. Точек вдвое меньше, а кадр тот же? Значит, это телевизор на 30 кадров, возвращаем всё как было
let last = null, late = 0, mean = 16, before = 0, measured = false;
function pace() {
  const now = document.timeline.currentTime, gap = now - last; last = now; if (measured || !(gap > 0 && gap < 250)) return;
  mean += (gap - mean) * .05; late = clamp(late + (gap > 27 ? gap / 1000 : -gap / 2500), 0, 3); if (late < 2.2) return;
  if (quality) { before ||= mean; quality--; } else { measured = true; if (mean > before * .85) quality = 2; }
  late = 0; resize();
}

/* ---------- кто в каком окне ---------- */
function settle(game) { windows.clear(); for (const s of game.seats.values()) windows.set(s.id, s.window); }
const windowAt = (id, to = V) => craft.face(windows.get(id) ?? 1, to);

/* ---------- откуда смотрим ---------- */
function frame({ game, clock }) {
  const t = game.time - game.since, sway = Math.sin(clock * .23), lift = Math.sin(clock * .31), p = goal.pos, l = goal.look, wide = clamp(WIDE / camera.aspect - 1, 0, .6); goal.fov = FOV;
  if (game.phase === 'intro') { const u = smooth(t / TIME.intro); p.set(lerp(.6, -4.8, u), lerp(1.5, 2.1, u), lerp(6.4, 13, u)); l.set(lerp(-1.5, -2.9, u), lerp(.5, 0, u), 0); }
  else if (game.phase === 'break') { const u = smooth(t / 8); p.set(lerp(-3.4, -5, u), lerp(2.7, 1.7, u), lerp(12, 13.4, u)); l.set(-3, .1, 0); }
  else if (game.phase === 'shock' && flying.length) { const part = flying.at(-1).it.position, u = smooth(t / .5); l.set(lerp(0, part.x, .55 * u), lerp(0, part.y, .55 * u) + .25, lerp(0, part.z, .4 * u)); p.set(l.x - 2.2, l.y + 1, lerp(12.6, 9.6, u)); }
  else if (game.phase === 'redeal') { p.set(-5 + sway * .3, 1.9 + lift * .2, 13.4); l.set(-3, .1, 0); }
  else if (game.phase === 'event' && game.event.name === 'rock') { p.set(-7.6 + sway * .4, 2.4 + lift * .2, 15.6); l.set(2.2, .85, -1); goal.fov = 34; }
  else if (game.phase === 'event') { p.set(-3.4 + sway * .6, 2.8 + lift * .3, 18.5); l.set(1, .7, -4); }
  else if (game.phase === 'lost') { const u = smooth((t - 1.6) / 2.4); p.set(lerp(-5.4, -3.6, u), lerp(2.3, 1.6, u), lerp(13, 16.5, u)); l.set(lerp(0, -3.4, u), 0, 0); }
  else if (game.phase === 'landing') { const y = rig.position.y; p.set(-5.4 + sway * .2, 1.6, 17.4); l.set(-3.5, clamp(y * .93, 3.5, 60), 0); goal.fov = lerp(30, 38, smooth(1 - (y - STAND) / 34)); }
  else if (game.phase === 'won') { const u = smooth((t - .5) / 1.6); p.set(-5.4 + sway * .25, lerp(1.6, 2.2, u), lerp(17.4, 16.2, u)); l.set(-3.5, 3.5, 0); goal.fov = 38; }
  else { p.set(-5.6 + sway * 1.5, 2.3 + lift * .8, 13.6 + Math.sin(clock * .17) * .7); l.set(-.2, -.15, 0); }
  p.sub(l).multiplyScalar(1 + wide * .25).add(l);
  const cut = show.cut, k = game.phase === 'landing' || game.phase === 'intro' ? 9 : game.phase === 'shock' ? 6 : 2.6; show.cut = false; return cut ? 1e9 : k;
}

/* ---------- дела по времени ---------- */
const spark = (p, n, color, force, dir) => fx.spray(p, n, color, force, dir, show.onGround ? 6 : 0);
function shake(k, kick = k) { show.shake = Math.max(show.shake, k); show.split = Math.max(show.split, k * .006); show.zoom = Math.max(show.zoom, kick); }
function wound(at, power = 1) {
  const w = craft.hurt(), p = at ?? craft.at(w, W); fx.blast(p, power); const side = Math.sin(w.fi) > 0 ? 1 : -1;
  roll.v += side * rnd(1.6, 2.6) * power * (calm ? .4 : 1); pitch.v += rnd(-1, 1) * power * (calm ? .3 : .8); slide.v -= 2 * power; show.choke = .5; shake(.42 * power);
  const t = trinkets.find(t => t.life <= 0) ?? trinkets[0]; t.life = 3.4; t.g.visible = true; t.g.position.copy(p); t.v.set(rnd(-2.6, .6), rnd(1.2, 3) * (Math.random() < .3 ? -1 : 1), rnd(2.4, 4)); t.w.set(rnd(-4, 4), rnd(-4, 4), rnd(-4, 4)); trinkets.push(trinkets.splice(trinkets.indexOf(t), 1)[0]);
  return w;
}
// Кусок отрывается и кувыркается к зрителю, мимо окон
function loosen(count) { for (const s of craft.lose(count)) { flying.push(debris(all, s.lost, s.side ? [-1.6, s.side * 2.6, 3] : [-2.4, 1.5, 3.4])); V.set(s.side ? -1.9 : 2.9, s.side * 1.6, .2); rig.localToWorld(V); fx.blast(V, 1.15); shake(.7); } }
const spareAt = i => rig.localToWorld(V.set(...[[3, 0, .4], [-1.9, 2, .4], [-1.9, -2, .4]][i]));

const DEEDS = {
  order: e => { const w = craft.windows[windows.get(e.by)]; if (w) w.hop = 1; },
  fix(e, { people, game }) {
    show.boost = Math.min(1.6, show.boost + (e.double ? .8 : .5)); show.turn += 1; const hot = e.series >= 8; rig.localToWorld(V.set(-3.3, 0, 0)); fx.ring(V, e.double ? 3.4 : 2.3, hot ? 0xffc52e : 0x5fdcff, .5, 'x', 1.4);
    for (const id of [e.by, e.owner]) { const w = craft.windows[windows.get(id)]; if (!w) continue; w.hop = 1; windowAt(id, V); fx.ring(V, 1.05, people.get(id)?.color ?? 0xffffff, .4, null, 2.4); spark(V, e.double ? 12 : 6, people.get(id)?.color ?? 0xffffff, .55); }
  },
  short(e) { const w = craft.windows[windows.get(e.who)]; if (!w) return; w.zap = 1.1 + e.level * .7; windowAt(e.who, V); spark(V, 12, 0x7fe6ff, .8); fx.light(V, 0x7fe6ff, .5); shake(.12); },
  half(e) { windowAt(e.who, V); fx.ring(V, .8, 0xffffff, .35); },
  miss(e) { wound(null, .9 + Math.min(.5, e.damage / 24)); loosen(e.gone); },
  rock() { show.turn = 0; rock.launch(0, V.set(2.9, .5, .9)); },
  beat(e) { show.zoom = Math.max(show.zoom, e.left ? .16 : .3); if (rock.live) rock.hot = Math.max(rock.hot, .5); },
  shot(e, { people, game }) {
    const i = windows.get(e.who) ?? 0; rig.localToWorld(V.set(...[[-.9, 2.5, 0], [3.2, .1, .1], [-.9, -2.5, 0], [-.9, 0, 2.5]][i])); W.copy(rock.rock.position); if (!e.hit || !rock.live) W.add(new T.Vector3(rnd(2, 6), rnd(-4, 4), rnd(-3, 3)).multiplyScalar(rock.live ? .8 : 2));
    beams.shoot(V, W, people.get(e.who)?.color ?? '#ffffff', e.hit); if (e.hit) { rock.hot = Math.min(1.1, rock.hot + .5); spark(rock.rock.position, 14, people.get(e.who)?.color ?? 0xffffff, 1.2); } spark(V, 5, people.get(e.who)?.color ?? 0xffffff, .5);
  },
  blast(e, { game }) {
    if (!e.late.length) { fx.blast(rock.rock.position, 3.2, [0x8a7468, 0x5f5048, 0xb39a8a]); fx.ring(rock.rock.position, 9, 0xffd9a0, .8); fx.ring(rock.rock.position, 5, 0xffffff, .5); rock.burst(true); show.boost = 1.4; shake(.45, .8); }
    else { W.copy(rock.rock.position); rock.burst(false); wound(W, 1.6); loosen(e.gone); shake(1); }
    if (game.event?.waves[game.event.wave] !== undefined) show.next = game.event.wave;
  },
  whale() { beast.all.visible = true; show.whaleX = 34; show.wake = 0; show.turn = 0; },
  asleep() { show.flick = 0; },
  woke(e) { show.wake = .01; shake(.9); roll.v += calm ? 1 : 5; fx.ring(beast.all.position, 14, 0xff5a45, .8); loosen(e.gone); },
  go() { show.boost = 1.5; show.zoom = .8; rig.localToWorld(V.set(-3.2, 0, 0)); fx.ring(V, 4.4, 0x5fdcff, .7, 'x'); fx.light(V, 0x5fdcff, 1); shake(.3); },
  break() { show.mend = 0; show.mending = true; show.boost = .8; },
  landing() { show.onGround = true; show.cut = true; show.wash = 1; for (const w of craft.wounds) w.fire = 0; hop.x = hop.v = 0; fx.clear(); },
  tap() { show.burn = Math.min(1.5, show.burn + .22); },
  won(e) { const hard = 1 - e.soft; hop.v = -3 - hard * 9; shake(.35 + hard * .8); V.set(0, .2, 0); fx.ring(V, 9 + hard * 4, 0xffe0b0, .9, 'floor'); for (let i = 0; i < 46; i++) { const a = rnd(2 * PI), s = rnd(3, 8) * (1 + hard); fx.smoke.spawn(V.set(Math.cos(a) * 1.4, .25, Math.sin(a) * 1.4), Math.cos(a) * s, rnd(.3, 1.8), Math.sin(a) * s, show.soil, rnd(.8, 1.7), rnd(1.2, 2.6), { drag: 1.7, alpha: .5, grow: 1.7, wind: 0 }); } show.salute = 1.3; if (hard > .5) spark(V.set(0, .5, 1), 40, 0xffb040, 1.6); },
  lost() { show.chain = 0; show.gone = false; craft.throttle = 0; show.boost = 0; rock.hide(); },
  left(e, { game }) { const i = windows.get(e.who); if (i !== undefined) { windowAt(e.who, V); spark(V, 10, 0xffffff, .5); } settle(game); },
  joined(e, { game }) { settle(game); windowAt(e.who, V); fx.ring(V, 1.2, 0xffffff, .5); },
};

/* ---------- фазы, где всё идёт по часам ---------- */
function astronomy(dt, world) {
  const { game, clock } = world, { phase, event: e } = game, t = game.time - game.since;
  // Астероид
  if (phase === 'event' && e.name === 'rock') {
    const n = e.wave, at = e.waves[n], start = n ? e.results[n - 1].t + .35 : 0; if (show.next === n && e.t > start) { rock.launch(1, V.set(2.2, -.7, 1)); show.next = null; }
    if (rock.live && at !== undefined) { rock.fly((e.t - start) / (at - start), (e.t - at) / EVENTS.rock.window, dt, clock); if (Math.random() < dt * 40) fx.sparks.spawn(V.copy(rock.rock.position).add(W.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))), rnd(2, 7), rnd(-1, 1), rnd(-1, 1), 0xff9a3a, rnd(.25, .6), rnd(.4, .9), { drag: .6, wind: 0 }); }
  } else if (rock.live) rock.hide();
  // Кит
  if (beast.all.visible) {
    const on = phase === 'event' && e?.name === 'whale'; if (show.wake > 0) show.wake += dt; if (on && show.flick !== null) show.flick += dt;
    const aim = !on ? -60 : show.wake > 0 ? 2.5 - show.wake * 1.5 : show.flick > .4 ? -10 : 5.5 - t * .75; show.whaleX = chase(show.whaleX, aim, on ? (t < 2 ? 2.1 : 1.5) : 1.1, dt);
    beast.all.position.set(show.whaleX, 1 + Math.sin(clock * .5) * .3 + (show.wake > 0 ? smooth(show.wake / 2) * .8 : 0), -9.5 + smooth(show.wake) * 2.4); beast.all.rotation.set(smooth(show.wake) * .12, smooth(show.wake) * -.42, Math.sin(clock * .7) * .03 + (show.wake > 0 && !calm ? Math.sin(clock * 30) * .03 * Math.max(0, 1 - show.wake) : 0));
    beast.step(dt, clock, { awake: show.wake > 0 ? 1 : 0, flap: show.wake > 0 ? 2.4 : show.flick !== null && show.flick < 1.6 ? 3.2 : 1 }); if (show.whaleX < -42) beast.all.visible = false;
    if (show.flick > .35 && show.flick - dt <= .35) { world.cue('whoosh', { rate: .8 }); show.boost = 1.6; show.zoom = .7; rig.localToWorld(V.set(-3.2, 0, 0)); fx.ring(V, 5, 0x9fe0ff, .8, 'x'); slide.v += 3; } if (!on) show.flick = null;
  }
  // Ремонт между отрезками: заплатка за заплаткой
  if (phase === 'break' && show.mending) { show.mend += dt; for (const d of craft.mend(show.mend / (TIME.briefing + .6))) { world.cue(['hammer', 'ratchet', 'tape'][Math.floor(rnd(3))], { rate: rnd(.9, 1.2), pan: rnd(-.4, .4) }); if (d.spot) craft.at(d, V); else spareAt(craft.spares.indexOf(d)); spark(V, 16, 0xfff0b0, .7); fx.ring(V, 1.3, 0xfff0b0, .35); } if (show.mend > TIME.briefing + 1) { show.mending = false; craft.settle(); } }
  // Гибель: цепочка взрывов, большой взрыв, шлюпка
  if (phase === 'lost') {
    show.chain -= dt; if (t < 1.6 && show.chain <= 0) { show.chain = calm ? .9 : .38; // вспышки не чаще трёх в секунду
      const w = craft.wounds[Math.floor(rnd(craft.wounds.length))]; craft.at(w, W); fx.blast(W, rnd(.7, 1.15)); world.cue('bang', { rate: rnd(.8, 1.3), pan: rnd(-.5, .5) }); roll.v += rnd(-2, 2) * (calm ? .3 : 1); shake(.4); }
    if (t > .9 && !boat.all.visible) { boat.all.visible = true; boat.t = 0; for (const id of game.seats.keys()) outside.add(id); }
    if (t >= 1.8 && !show.gone) { show.gone = true; world.cue('big'); craft.explode(); rig.localToWorld(V.set(0, 0, 0)); fx.blast(V, 3.6); fx.blast(rig.localToWorld(V.set(-1.8, .2, .4)), 2.2); fx.blast(rig.localToWorld(V.set(1.9, -.2, .4)), 2.2); fx.ring(V.set(0, 0, 0), 13, 0xffb45a, 1.1); fx.ring(V, 9, 0xffffff, .8, 'x'); show.wash = calm ? .25 : .62; shake(1.4); }
    if (show.gone && Math.random() < dt * 9) { const c = craft.chunks[Math.floor(rnd(craft.chunks.length))]; c.getWorldPosition(V); V.add(W.set(rnd(-.6, .6), rnd(-.6, .6), rnd(-.6, .6))); fx.sparks.spawn(V, rnd(-1, 1), rnd(-1, 1), rnd(-1, 1), 0xff8a3a, rnd(.3, .9), rnd(.4, .9), { wind: .1 }); fx.smoke.spawn(V, rnd(-.5, .5), rnd(-.5, .5), 0, 0x2a2430, rnd(.6, 1.1), 1.6, { alpha: .4, grow: 1.6, wind: .1 }); }
  }
  if (boat.all.visible) { boat.t += dt; const u = out(boat.t / 3.4); boat.all.position.set(lerp(.4, -.35, u) + boat.t * .06, lerp(.2, -1.75, u) + Math.sin(clock * 1.3) * .14, lerp(.8, 5.6, u)); boat.all.rotation.set(Math.sin(clock * 1.1) * .14, -.3, .12 + Math.sin(clock * .9) * .1); boat.step(dt, clock, crewList(world)); }
}

// Посадка и праздник
function homecoming(dt, world) {
  const { game, clock, people } = world, t = game.time - game.since, hard = 1 - (game.landed ?? 1);
  if (game.phase === 'landing') { const u = clamp(t / BRAKE.time); rig.position.set(Math.sin(clock * 1.3) * .25 * (1 - u), STAND + 52 * (1 - u) ** 2.2, 0); }
  else rig.position.set(0, STAND + Math.abs(hop.step(dt)) * (hop.x < 0 ? .5 : 1), 0);
  const y = rig.position.y - STAND, near = clamp(1 - y / 9);
  if (game.phase === 'landing' && near > 0) { show.dust += dt * 60 * near; while (show.dust > 1) { show.dust--; const a = rnd(2 * PI), s = rnd(3, 7); fx.smoke.spawn(V.set(Math.cos(a), .2, Math.sin(a)), Math.cos(a) * s, rnd(.2, 1), Math.sin(a) * s, show.soil, rnd(.6, 1.3), rnd(.7, 1.4), { drag: 1.6, alpha: .32 * near, grow: 1.6, wind: 0 }); } }
  if (game.phase === 'won') {
    const tilt = smooth(t / .9) * hard * .17; rig.rotation.set(0, 0, -tilt + (calm ? 0 : Math.sin(t * 9) * .05 * hard * Math.exp(-t * 1.6)));
    land.crew.forEach((c, i) => { const s = [...game.seats.keys()][i], n = game.crew, go = t - 1.1 - i * .18; c.g.visible = !!s && go > 0; if (!c.g.visible) return; outside.add(s); const u = out(go / .8), x = lerp(0, (i - (n - 1) / 2) * 1.35 - 1.1, u); c.paint(people.get(s).color, people.get(s).number); c.dance(clock, i * 1.4); c.g.position.x = x; c.g.position.z = lerp(1.2, 4.2, u); c.g.position.y += Math.sin(u * PI) * .8; c.g.scale.setScalar(1.15); });
    show.salute -= dt; if (show.salute <= 0 && t < 8) { show.salute = calm ? .9 : .42; const c = [0xff5a45, 0xffc52e, 0x54d3f3, 0xda5ab6, 0x7dffb0][Math.floor(rnd(5))], q = V.set(rnd(-13, 9), rnd(8, 14), rnd(-16, -9)); world.cue('pop', { rate: rnd(.8, 1.2), pan: q.x / 16, delay: .12 }); fx.sparks.spawn(q, 0, 0, 0, c, 3.4, .22, { wind: 0 }); for (let i = 0; i < 34; i++) { const a = rnd(2 * PI), z = rnd(-1, 1), r = Math.sqrt(1 - z * z), s = rnd(3.4, 5.4); fx.sparks.spawn(q, Math.cos(a) * r * s, z * s, Math.sin(a) * r * s, i % 4 ? c : 0xffffff, rnd(.3, .5), rnd(1, 1.7), { fall: 2.6, drag: 1.1, wind: 0 }); } }
    if (hard > .45 && Math.random() < dt * 12) { const w = craft.wounds[Math.floor(rnd(4))]; craft.at(w, V); fx.smoke.spawn(V, rnd(-.3, .3), rnd(.6, 1.4), rnd(-.2, .4), 0x3a3440, rnd(.5, .9), 2, { alpha: .4, grow: 1.6, wind: 0 }); }
  } else rig.rotation.set(0, 0, Math.sin(clock * 1.7) * .03);
  land.step(clock, near > 0);
}

// Ставит камеру. s: как сильно трясёт
function place(s, clock = 0) {
  camera.position.copy(cam.pos); V.copy(cam.look); if (s > .01) { const k = s * .16; camera.position.x += Math.sin(clock * 71) * k; camera.position.y += Math.sin(clock * 83 + 1) * k; V.x += Math.sin(clock * 67 + 2) * k * .5; V.y += Math.sin(clock * 97) * k * .5; }
  camera.lookAt(V); if (!calm) camera.rotateZ(Math.sin(clock * 59) * s * .012 + roll.x * .01);
  camera.fov = 2 * Math.atan(Math.tan((cam.fov - (calm ? 0 : show.zoom * 1.6)) * PI / 360) * Math.max(1, WIDE / camera.aspect * .98)) * 180 / PI; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}
const seen = p => { W.copy(p).project(camera); return { x: W.x * .5 + .5, y: .5 - W.y * .5 }; };
function crewList({ game, people }, inside = false) {
  const list = [], shock = game.phase === 'shock', loud = [...game.seats.values()].filter(s => s.order).sort((a, b) => b.order.id - a.order.id)[0], at = shock ? game.gone === 1 ? 9 : -9 : loud ? windows.get(loud.id) : null; // оторвало кусок: все кричат и смотрят на него
  for (const s of game.seats.values()) { if (inside && outside.has(s.id)) continue; const p = people.get(s.id), i = windows.get(s.id); list[i] = { color: p.color, number: p.number, online: p.online, shout: !!s.order || shock || ['lost', 'landing'].includes(game.phase), look: at === null || at === i ? 0 : Math.sign(at - i) }; }
  return list;
}

export const scene = {
  async prepare(world) {
    outside.clear(); renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping;
    await Promise.all(['800 90px Unbounded', '700 34px "Golos Text"'].map(f => document.fonts.load(f, 'Пятница SOS 12'))).catch(() => {}); // имя планеты рисуем на щите
    post = pipeline(renderer); camera = new T.PerspectiveCamera(FOV, WIDE, .1, 700); all = new T.Scene(); all.environment = room(); space = group(all);
    stars = sky(space, renderer); dust = rush(space); planet = globe(space, renderer, world.planet); rocks = belt(space); rock = asteroid(space); beams = lasers(space); beast = whale(space); boat = pod(space);
    land = ground(all, renderer, world.planet); show.soil = new T.Color(world.planet.land).lerp(new T.Color(0xffffff), .35); fx = effects(all, () => calm); trinkets = junk(all); rig = group(all); craft = ship(rig); craft.body.rotation.order = 'ZYX';
    sun = add(all, new T.DirectionalLight(0xffe6cf, 2.4), -4, 9, 8); all.add(sun.target); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; rim = add(all, new T.DirectionalLight(0x5fb4ff, 2), 3, -8, 4); add(all, new T.DirectionalLight(0xff8fb0, .8), -8, 1, -6);
    settle(world.game); resize(); addEventListener('resize', resize); canvas.addEventListener('webglcontextlost', () => { dead = true; });
    // Первый показ чего угодно дёргает кадр, поэтому показываем всё заранее. Тени собираются по свету прошлого кадра: нужны и повторы, и переходы туда и обратно
    for (const g of [true, true, false, false, true, false]) { show.onGround = g; stage(); const hidden = []; all.traverse(o => { if (!o.visible && o !== land.all && o !== space) { hidden.push(o); o.visible = true; } }); camera.position.set(-5, 2, 16); camera.lookAt(0, 1, 0); camera.updateProjectionMatrix(); post.render(all, camera); for (const o of hidden) o.visible = false; }
    show.cut = true; this.step(1 / 60, world); show.cut = true;
  },
  step(real, world) {
    const { game, clock } = world, { phase } = game; calm = world.calm;
    // Отвалился кусок: мир вокруг почти замирает, чтобы его проводили взглядом
    show.slow = chase(show.slow, phase === 'shock' && game.left > .5 ? .24 : 1, phase === 'shock' ? 12 : 5, real); const dt = real * show.slow;
    for (const k of ['boost', 'burn', 'shake', 'split', 'zoom']) show[k] *= Math.exp(-dt * { boost: 1.5, burn: 3.4, shake: 4.2, split: 6, zoom: 4.5 }[k]); show.wash = Math.max(0, show.wash - dt * (show.onGround ? 1.1 : 1.6)); show.choke = Math.max(0, show.choke - dt);
    const cruise = { intro: 5, break: 9, lost: 3 }[phase] ?? (phase === 'event' ? game.event.name === 'whale' ? 7 : 13 : 16 + game.leg * 3); show.speed = chase(show.speed, cruise * (1 + show.boost * 1.5), 5, dt);
    craft.upright = show.onGround; craft.throttle = phase === 'lost' ? 0 : show.onGround ? (phase === 'won' ? 0 : .75 + show.burn * .55) : show.choke > 0 ? .25 + .3 * Math.max(0, Math.sin(clock * 17)) : .55 + .1 * (phase === 'play') + show.boost * .5;
    craft.step(dt, { clock, hull: game.hull, crew: crewList(world, true), silent: game.silent, calm });
    if (show.onGround) homecoming(dt, world); else {
      dust.u.scroll.value += show.speed * dt; dust.u.streak.value = show.speed * .05; const legs = game.legs[game.leg]; rocks.step(dt, show.speed, phase === 'intro' ? 0 : ['echo', 'count', 'landing'].includes(legs) ? .95 : legs === 'vacuum' ? .12 : .35); planet.step(dt); astronomy(dt, world);
      rig.position.set(slide.step(dt) * .4, Math.sin(clock * .8) * .09, 0); rig.rotation.set(Math.sin(clock * .6) * .05 + roll.step(dt) * .5, 0, .1 + Math.sin(clock * .5) * .025 + pitch.step(dt) * .2);
      blaze(dt, game);
    }
    rock.step(dt); beams.step(dt); fx.step(dt, show.onGround ? 0 : show.speed * .32, show.onGround);
    for (let i = flying.length - 1; i >= 0; i--) if (!flying[i].step(dt)) flying.splice(i, 1);
    for (const j of trinkets) { if (j.life <= 0) continue; j.life -= dt; j.g.position.addScaledVector(j.v, dt); j.v.x -= dt * 3; j.g.rotation.x += j.w.x * dt; j.g.rotation.y += j.w.y * dt; j.g.rotation.z += j.w.z * dt; j.g.scale.setScalar(1.25 * smooth(j.life * 3)); if (j.life <= 0) j.g.visible = false; }
    const k = frame(world); if (k > 1e6) { cam.pos.copy(goal.pos); cam.look.copy(goal.look); cam.fov = goal.fov; } else { const u = 1 - Math.exp(-k * real); cam.pos.lerp(goal.pos, u); cam.look.lerp(goal.look, u); cam.fov = lerp(cam.fov, goal.fov, u); }
    place(0); world.aim = rock.live && phase === 'event' ? seen(rock.rock.position) : null;
    const legs = game.legs[game.leg], cold = game.silent ? 1 : 0; show.clear = chase(show.clear, cold, 3, dt); show.nebula = chase(show.nebula ?? 0, { start: 0, echo: .5, count: .9, signs: 1.7, stuff: 2.3, vacuum: 3, landing: 3.6 }[legs] ?? 0, .35, dt);
  },
  draw(world) {
    if (dead) throw Error('Видеокарта отключилась, дальше без корабля'); // небо, планета и отражения рисуются один раз, после сбоя они были бы чёрными
    const { game, clock } = world; calm = world.calm; pace(); stage();
    place(calm ? 0 : show.shake, clock);
    const near = game.total ** 1.5; planet.all.position.set(lerp(82, 78, near), lerp(-38, -44, near), -78); planet.all.scale.setScalar(lerp(20, 68, near));
    stars.dome.position.copy(camera.position); stars.points.position.copy(camera.position); stars.set(clock, canvas.height, .3, 1.2 + (show.nebula ?? 0), 1 - .45 * show.clear); dust.u.aspect.value = camera.aspect; dust.u.power.value = 1 - .4 * show.clear; fx.aim(camera, canvas.height);
    lens.blur.value = calm ? 0 : clamp(show.zoom * .05 + show.boost * .008); lens.split.value = calm ? 0 : show.split; lens.wash.value = smooth(show.wash); lens.cold.value = .5 * show.clear;
    if (show.onGround) lens.flood.value.set(land.fog.r * 1.5, land.fog.g * 1.5, land.fog.b * 1.5).multiplyScalar(calm ? .3 : 1); else lens.flood.value.set(1.1, .72, .36); const c = show.clear; lens.shade.value.set(1 - .25 * c, 1 - .05 * c, 1 + .2 * c); lens.tint.value.set(1.02 - .16 * c, 1, .98 + .1 * c);
    post.render(all, camera);
  },
  react(e, world) { calm = world.calm; DEEDS[e.type]?.(e, world); },
  lab: () => ({ renderer, camera, cam, goal, craft, planet, stars, dust, rocks, fx, rig, all, lens, show, land, beast, rock, boat, windows, get quality() { return quality; }, set quality(q) { quality = q; resize(); } }),
};

// Космос или площадка: что видно и откуда свет
function stage() {
  const g = show.onGround; space.visible = !g; land.all.visible = g; craft.body.rotation.z = g ? 0 : -PI / 2; craft.body.rotation.y = g ? -.42 : 0; craft.upright = g; rim.intensity = g ? .25 : 2; const dusk = g && land.dusk; sun.intensity = dusk ? 1.15 : 2.4;
  const s = sun.shadow.camera, size = g ? 17 : 5.4; if (s.right !== size) { Object.assign(s, { left: -size, right: size, top: size, bottom: -size, near: .5, far: g ? 60 : 30 }); s.updateProjectionMatrix(); }
  if (g) { sun.position.set(-9, 20, 17); sun.target.position.set(0, 2, -4); } else { sun.position.set(-4, 9, 8); sun.target.position.set(0, 0, 0); }
}
// Из открытых пробоин бьёт огонь, а в вакууме выходит воздух
function blaze(dt, game) {
  if (craft.dead) return; const open = craft.wounds.filter(w => w.open), airless = game.silent; if (!open.length) return; show.fire += dt * (airless ? 34 : 46) * Math.min(1.6, .5 + open.length * .25); show.vent += dt * 9;
  while (show.fire > 1) { show.fire--; const w = open[Math.floor(rnd(open.length))]; craft.at(w, V); if (airless) { W.set(Math.sin(w.fi) * .2 - .6, -Math.sin(w.fi), Math.cos(w.fi)); fx.sparks.spawn(V, W.x * 3 + rnd(-.4, .4), W.y * 3.4 + rnd(-.4, .4), W.z * 3 + rnd(-.4, .4), 0xbfe6ff, rnd(.18, .42), rnd(.25, .5), { drag: 1.2, wind: .5, power: .35 }); } else if (Math.random() < .25 + w.fire * .75) fx.sparks.spawn(V.add(W.set(rnd(-.1, .1), rnd(-.1, .1), rnd(-.1, .1))), rnd(-1.6, -.2), rnd(.1, 1.1), rnd(0, .9), [0xff5a14, 0xff8a24, 0xffc05a][Math.floor(rnd(3))], rnd(.28, .62) * (.5 + .5 * w.fire), rnd(.25, .6), { drag: 1.4, wind: .7, power: .6 }); }
  while (show.vent > 1) { show.vent--; if (airless) continue; const w = open[Math.floor(rnd(open.length))]; craft.at(w, V); fx.smoke.spawn(V, rnd(-1, 0), rnd(.2, .9), rnd(0, .5), 0x241f28, rnd(.35, .7), rnd(.9, 1.8), { drag: 1, alpha: .5, grow: 2.2, wind: .8 }); if (game.hull < LOSS.at(-1).below + 6 && Math.random() < .3) fx.spray(V, 7, 0xffc060, .7); }
}
