import { T, W, H, LEN, ORBIT, SPIN, CRATE, SAW, TOASTER, CRUMBLE, BAKE, hookAt, moverAt, robotAt, gustAt, held, hand, shot } from './sim.js';
import { createWorld } from './world.js';
import * as props from './props.js';
import * as play from './props-play.js';
import { drawSock, Thread, knot } from './sock.js';
import { Fx } from './fx.js';

const PAIRS = ['#ff9f43', '#4fd1c5', '#c58bff']; // пластина и её дверь одного цвета
const BIG = 1.2; // рисуем крупнее, чем считает физика: с дивана виднее, а промахи прощаются
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = (v, to, speed, dt) => v + (to - v) * (1 - Math.exp(-speed * dt));

export class Scene {
  constructor(level, sim, { calm, dawn, last }) {
    Object.assign(this, { level, calm, dawn, last }); this.world = createWorld(level, { calm }); this.fx = new Fx(calm);
    this.look = sim.socks.map(() => ({ sx: 1, sy: 1, tilt: 0, happy: 0, rot: 0, whirl: 0 })); this.cam = null; this.names = 7; this.reset(sim);
    if (level.chase) for (const near of [0, 1]) props.drawHoover(document.createElement('canvas').getContext('2d'), 0, 840, 860, { t: 0, near, mouth: 1 }); // заготовки пылесоса рисуем заранее, чтобы погоня не начиналась с рывка
    this.shot = null; this.ready = 0; this.popped = level.toasters.map(() => 0); this.speed = [0, 0];
    const dry = document.createElement('canvas').getContext('2d'), theme = level.theme, t = 0; // новые предметы тоже готовим заранее
    if (level.hooks.some(h => h.spin)) { play.drawSpinner(dry, 0, 0, { t, turn: 0, speed: 1, hot: 1, held: true, ready: 1, theme }); play.drawOrbit(dry, 0, 0, ORBIT, { t, angle: 0, way: 1, speed: 1, color: '#ffffff' }); play.drawArc(dry, [[0, 0], [90, 40], [200, 90]], { t, ready: 1 }); }
    if (level.hooks.some(h => h.ride)) { play.drawRope(dry, 0, 0, 600, 60, { t, theme, load: null }); play.drawRide(dry, 0, 0, { t, speed: 1, dir: 1, hot: 1, held: true, theme }); }
    if (level.toasters.length) for (const count of [0, 1, 2]) play.drawToaster(dry, 0, 0, TOASTER, { t, charge: count / 2, count, pop: count / 2, theme });
    if (level.saws.length) play.drawSaw(dry, 0, 0, SAW, 0, { t, theme }); level.crates.forEach((c, i) => play.drawCrate(dry, 0, 0, CRATE, { t, seed: i, theme }));
    for (const p of level.cookies) for (const gone of [0, .5]) play.drawCookie(dry, p.x, p.y, p.w, { t, crack: gone * 2, gone, theme }); if (level.flood) play.drawFlood(dry, 0, 300, 0, 150, { t, near: 1 });
    this.lit = level.spools.map(() => 0); this.down = level.plates.map(() => 0);
  }
  reset(sim) { for (const l of this.look) l.rot = l.whirl = 0; const [a, b] = sim.socks; this.thread = new Thread(knot(a.x, a.y), knot(b.x, b.y)); this.names = Math.max(this.names, 3); }
  aim(sim, dt, w) {
    const { level } = this, [a, b] = sim.socks, ahead = level.chase && sim.chasing ? 260 : a.fly || b.fly ? clamp((a.vx + b.vx) * .22, -330, 330) : clamp((a.vx + b.vx) * .16, -120, 120), h = 1080;
    let mx = (a.x + b.x) / 2 + ahead, my = (a.y + b.y) / 2 - h * (level.up ? .62 : .56) + h / 2; // середина кадра
    const wheel = sim.socks.find(q => q.hook >= 0 && level.hooks[q.hook].spin), aim = wheel && level.hooks[wheel.hook].aim; // на вертушке показываем и то место, куда лететь
    if (aim) { mx = wheel.x + clamp((aim[0] - wheel.x) * .5, -w * .3, w * .3); my = wheel.y + clamp((aim[1] - wheel.y) * .5, -h * .26, h * .26) - 30; }
    const x = clamp(mx - w / 2, 0, Math.max(0, level.cols * T - w)), y = clamp(my - h / 2, 0, Math.max(0, level.rows * T - h));
    if (!this.cam) this.cam = { x, y, w, h };
    this.cam.w = w; this.cam.x = clamp(ease(this.cam.x, x, aim ? 2.6 : 4.5, dt), 0, Math.max(0, level.cols * T - w)); this.cam.y = ease(this.cam.y, y, aim ? 2.6 : 4, dt);
    this.speed = [ease(this.speed[0], a.fly && b.fly ? clamp((a.vx + b.vx) / 2 / 1100, -1, 1) : 0, 7, dt), ease(this.speed[1], a.fly && b.fly ? clamp((a.vy + b.vy) / 2 / 1300, -1, 1) : 0, 7, dt)];
  }
  // Что случилось в физике, то видно и слышно
  react(events, sim, seats, sound) {
    const { level } = this;
    for (const e of events) {
      const pan = this.cam ? clamp((e.x - this.cam.x) / this.cam.w * 2 - 1, -1, 1) : 0, me = this.look[e.who], fx = this.fx;
      sound.play(e.name, { pan, power: e.power ?? .7 });
      if (e.name === 'jump') { Object.assign(me, { sx: .78, sy: 1.25 }); fx.dust(e.x, e.y, .3); }
      if (e.name === 'land') { Object.assign(me, { sx: 1 + e.power * .4, sy: 1 - e.power * .4 }); fx.dust(e.x, e.y, e.power); }
      if (e.name === 'headstep') Object.assign(me, { sx: 1.25, sy: .72 });
      if (e.name === 'grip') Object.assign(me, { sx: 1.18, sy: .84 });
      if (e.name === 'yank') { Object.assign(me, { sx: .68, sy: 1.4 }); fx.streak(e.x, e.y); fx.stars(e.x, e.y - 40, 6); }
      if (e.name === 'bounce') { Object.assign(me, { sx: .7, sy: 1.36 }); fx.dust(e.x, e.y, 1); }
      if (e.name === 'hook') fx.stars(e.x, e.y - H, 5, '#ffffff');
      if (e.name === 'spinHook' || e.name === 'rideStart') fx.stars(e.x, e.y - H, 9, '#ffe28c');
      if (e.name === 'boost') { Object.assign(me, { sx: .74, sy: 1.3 }); fx.stars(e.x, e.y - 40, 5, seats[e.who].color); }
      if (e.name === 'launch') { fx.stars(e.x, e.y - 50, e.ready ? 26 : 8); fx.wave(e.x, e.y - 50, .5 + e.power * .5); if (e.ready && !this.calm) fx.flash = .35; for (const l of this.look) Object.assign(l, { sx: .7, sy: 1.35, happy: e.ready ? 1.4 : 0 }); }
      if (e.name === 'toast') { this.popped[e.i] = 1; fx.stars(e.x, e.y - 20, 24, '#ffb35c'); fx.wave(e.x, e.y, 1); fx.dust(e.x, e.y, 1); if (!this.calm) { fx.flash = .4; fx.shake = 9; } for (const l of this.look) Object.assign(l, { sx: .62, sy: 1.5, happy: 1.4 }); }
      if (e.name === 'crumble') fx.crumbs(e.x, e.y, e.w, level.theme === 'dream' ? '#ffe9a8' : '#c98a4a');
      if (e.name === 'saw') { fx.dust(e.x, e.y, 1); fx.wave(e.x, e.y, .5); }
      if (e.name === 'splash') { fx.crumbs(e.x, e.y - 10, 110, '#ffffff'); fx.wave(e.x, e.y, .4); }
      if (e.name === 'rideStop') { fx.stars(e.x, e.y, 10, '#ffe28c'); if (!this.calm) fx.shake = 6; }
      if (e.name === 'yank') fx.wave(e.x, e.y - 30, .4);
      if (e.name === 'button') { fx.stars(e.x, e.y - 40, 22); for (const l of this.look) l.happy = 1.3; }
      if (e.name === 'spool') { fx.stars(e.x, e.y - 60, 16, '#ff8a7a'); for (const l of this.look) l.happy = 1.2; }
      if (e.name === 'exitBoth') { fx.stars(e.x, e.y - 90, 40); for (const l of this.look) l.happy = 9; }
      if (e.name === 'pop') { fx.wave(e.x, e.y - 35, 1); sim.socks.forEach((a, i) => fx.pop(a.x, a.y, seats[i].color)); }
      if (e.name === 'respawn') { fx.stars(e.x, e.y - 30, 8, '#ffffff'); if (e.who === 1) this.reset(sim); }
    }
  }
  update(dt, sim) {
    const { level, look } = this;
    sim.socks.forEach((a, i) => { const l = look[i]; l.sx = ease(l.sx, 1, 11, dt); l.sy = ease(l.sy, 1, 11, dt); l.happy = Math.max(0, l.happy - dt); const air = a.hook >= 0 || a.on !== null ? 0 : clamp(a.vx / 1500, -.4, .4); const pal = sim.socks[1 - i]; l.tilt = ease(l.tilt, a.hook >= 0 ? pal.orb ? clamp(Math.cos(pal.ang) * -.3, -.3, .3) : clamp(-(pal.x - a.x) / 900, -.35, .35) : a.fly || a.orb ? 0 : air, 10, dt);
      const near = v => Math.atan2(Math.sin(v), Math.cos(v)); // раскрутка: нитка тянет носок макушкой к вертушке, в полёте он кувыркается, на земле встаёт ровно
      if (a.orb) { l.rot += near(a.ang - Math.PI / 2 - l.rot) * (1 - Math.exp(-16 * dt)); l.whirl = a.om; } else if (a.fly) { l.whirl ||= a.vx / 260; l.rot += l.whirl * dt; } else { l.rot = near(l.rot) * Math.exp(-13 * dt); l.whirl = 0; }
    });
    this.shot = sim.dead ? null : shot(level, sim); this.ready = ease(this.ready, this.shot?.ready ? 1 : 0, 18, dt); this.popped = this.popped.map(v => Math.max(0, v - dt * 2.4));
    sim.seen.forEach((v, i) => { this.lit[i] = v; }); sim.down.forEach((v, i) => { this.down[i] = ease(this.down[i], v ? 1 : 0, 16, dt); });
    this.names = Math.max(0, this.names - dt); this.fx.update(dt);
    if (dt) { const [a, b] = sim.socks, top = (x, y) => { const c = Math.floor(x / T), r = Math.floor(y / T); return '#w='.includes(level.at(c, r)) && !(level.at(c, r) === '=' && y - r * T > 18) ? r * T : null; }; const pull = sim.taut, round = a.orb ? a.r : b.orb ? b.r : 0; for (let n = Math.max(1, Math.round(dt * 60)); n--;) this.thread.step(knot(a.x, a.y), knot(b.x, b.y), round ? round * .97 : LEN * (1 - .02 * pull), top); }
  }
  // pull: кого сейчас можно вытянуть
  draw(ctx, sim, seats, t, pxw, pxh, { k = 1, iris = null } = {}) {
    const { level, cam } = this, scale = pxh / 1080, onScreen = (x, y, m = 160) => x > cam.x - m && x < cam.x + cam.w + m && y > cam.y - m && y < cam.y + cam.h + m;
    const jolt = this.fx.shake, ox = jolt ? Math.sin(t * 90) * jolt : 0, oy = jolt ? Math.cos(t * 77) * jolt * .7 : 0, view = { x: cam.x - ox, y: cam.y - oy, w: cam.w, h: cam.h };
    ctx.setTransform(scale, 0, 0, scale, 0, 0); this.world.back(ctx, view, t, this.dawn);
    ctx.setTransform(scale, 0, 0, scale, -view.x * scale, -view.y * scale);
    const [a, b] = sim.socks, near = (x, y, r) => clamp(1.4 - Math.min(Math.hypot(a.x - x, a.y - H - y), Math.hypot(b.x - x, b.y - H - y)) / r, 0, 1), wind = gustAt(level, sim.t);
    for (const p of level.winds) if (p.x < cam.x + cam.w && p.x + p.w > cam.x) { ctx.save(); ctx.globalAlpha = p.dir === 'up' ? 1 : .12 + wind * .88; props.drawWind(ctx, p.x, p.y, p.w, p.h, { t, dir: p.dir, theme: level.theme }); ctx.restore(); }
    for (const p of level.tags) if (onScreen(p.x, p.y, 420)) props.drawTag(ctx, p.x, p.y, p.text, { t, icon: p.icon });
    const e = level.exit; if (onScreen(e.x, e.y, 300)) props.drawExit(ctx, e.x, e.y, { t, ready: sim.ready / 2, theme: level.theme, last: this.last });
    for (const d of level.doors) if (onScreen(d.x, d.y, 400)) props.drawDoor(ctx, d.x, d.y, d.w, d.h, { t, open: sim.open[d.id], color: PAIRS[d.id], theme: level.theme });
    level.hooks.forEach((h, i) => { if (h.ride && Math.min(h.x, h.x + h.dx) < cam.x + cam.w + 200 && Math.max(h.x, h.x + h.dx) > cam.x - 200) play.drawRope(ctx, h.x, h.y - 46, h.x + h.dx, h.y + h.dy - 46, { t, theme: level.theme, load: sim.socks.some(q => q.hook === i) ? { x: hookAt(level, sim, i)[0] } : null }); });
    level.toasters.forEach((p, i) => { if (onScreen(p.x, p.y, 300)) play.drawToaster(ctx, p.x, p.y, TOASTER, { t, charge: sim.toast[i], count: sim.socks.filter(q => typeof q.on === 'number' && Math.abs(q.x - p.x) < TOASTER / 2 + W / 2 && Math.abs(q.y - p.y) < 6).length, pop: this.popped[i], theme: level.theme }); });
    for (const p of level.pins) if (p.x < cam.x + cam.w && p.x + p.w > cam.x) props.drawPins(ctx, p.x, p.y, p.w, { t });
    this.world.terrain(ctx, view, t, scale);
    for (const d of level.bridges) if (onScreen(d.x, d.y, 400)) props.drawBridge(ctx, d.x, d.y, d.w, { t, open: sim.open[d.id], color: PAIRS[d.id], theme: level.theme });
    level.plates.forEach((p, i) => { if (onScreen(p.x, p.y)) props.drawPlate(ctx, p.x, p.y, { t, down: this.down[i], color: PAIRS[p.id] }); });
    level.spools.forEach((p, i) => { if (onScreen(p.x, p.y)) props.drawSpool(ctx, p.x, p.y, { t, lit: this.lit[i] === 3, half: this.lit[i] === 1 || this.lit[i] === 2 }); });
    for (const m of level.movers) { const [x, y] = moverAt(m, sim.t); if (onScreen(x, y, 300)) props.drawMover(ctx, x, y, m.w, { t, theme: level.theme }); }
    for (const m of level.robots) { const r = robotAt(m, sim.t); if (onScreen(r.x, r.y, 300)) props.drawRobot(ctx, r.x, r.y, r.w, r.h, { t, dir: r.dir, angry: sim.socks.some(q => q.on === 'floor' && Math.abs(q.y - r.y - 48) < 30 && Math.abs(q.x - r.x - 75) < 330) }); }
    level.saws.forEach((p, i) => { if (onScreen(p.x, p.y, 300)) play.drawSaw(ctx, p.x, p.y, SAW, sim.saws[i].a, { t, theme: level.theme }); });
    level.cookies.forEach((p, i) => { const v = sim.cookies[i]; if (onScreen(p.x, p.y, 300)) play.drawCookie(ctx, p.x, p.y, p.w, { t, crack: clamp(v / CRUMBLE, 0, 1), gone: v > CRUMBLE ? Math.min(1, (v - CRUMBLE) / .25, (BAKE - v) / .25) : 0, theme: level.theme }); });
    sim.crates.forEach((c, i) => { const x = c.px + (c.x - c.px) * k, y = c.py + (c.y - c.py) * k; if (onScreen(x, y, 200)) play.drawCrate(ctx, x, y, CRATE, { t, seed: i, wet: c.wet, theme: level.theme }); });
    level.hooks.forEach((h, i) => {
      const [x, y] = hookAt(level, sim, i); if (!onScreen(x, y)) return; const is = sim.socks.some(q => q.hook === i), hot = near(x, y, h.spin ? 420 : 330);
      if (h.spin) play.drawSpinner(ctx, x, y, { t, turn: sim.turn[i], speed: is && this.shot ? this.shot.fast : 0, hot, held: is, ready: is ? this.ready : 0, theme: level.theme });
      else if (h.ride) play.drawRide(ctx, x, is ? y : play.ropeAt(h.x, h.y - 46, h.x + h.dx, h.y + h.dy - 46, x) + 46, { t, speed: sim.rides[i].v / h.ride, dir: Math.sign(h.dx), hot, held: is, theme: level.theme }); else props.drawHook(ctx, x, y, { t, hot, held: is });
    });
    level.buttons.forEach((p, i) => { if (onScreen(p.x, p.y)) props.drawButton(ctx, p.x, p.y, { t, taken: sim.taken[i] }); });
    if (!sim.dead) {
      const at = sim.socks.map(q => [q.px + (q.x - q.px) * k, q.py + (q.y - q.py) * k]), up = sim.socks.findIndex((q, i) => held(sim.socks[i]) && q.y < sim.socks[1 - i].y - 60);
      if (this.shot) { // след по кругу и дуга будущего полёта
        const m = sim.socks[this.shot.who], { from, mean, g, fast, ready, time } = this.shot, way = Math.sign(m.om) || 1, [hx, hy] = hookAt(level, sim, sim.socks[1 - this.shot.who].hook);
        play.drawOrbit(ctx, hx, hy, m.r, { t, angle: m.ang, way, speed: fast, color: seats[this.shot.who].color });
        if (fast > .4) { const pts = [], long = ready ? time : .75; for (let n = 0; n <= 22; n++) { const q = long * n / 22; pts.push([from[0] + mean[0] * q, from[1] + mean[1] * q + g * q * q / 2]); } play.drawArc(ctx, pts, { t, ready: this.ready }); }
      }
      this.thread.draw(ctx, { taut: sim.taut, pull: up < 0 ? 0 : up ? -1 : 1, t });
      sim.socks.map((q, i) => i).sort((i, j) => sim.socks[i].y - sim.socks[j].y).forEach(i => {
        const q = sim.socks[i], pal = sim.socks[1 - i], l = this.look[i], [x, y] = at[i], far = Math.hypot(pal.x - q.x, pal.y - q.y) || 1, chased = level.chase && sim.chasing && q.x - sim.hoover < 420;
        const mood = l.happy || q.orb && Math.abs(q.om) > 2 ? 'happy' : chased || q.on === null && q.hook < 0 && q.vy > 620 ? 'scared' : held(q) && sim.taut > .4 ? 'strain' : 'calm';
        ctx.save(); ctx.translate(x, y - H * .55); ctx.rotate(l.rot); ctx.translate(-x, H * .55 - y);
        drawSock(ctx, x, y, { color: seats[i].color, kind: i, face: q.face, t, sx: l.sx * BIG, sy: l.sy * BIG, tilt: l.tilt, look: chased ? [-1, 0] : [(pal.x - q.x) / far, (pal.y - q.y) / far], mood, walk: q.walk, moving: q.on !== null && !q.grip && Math.abs(q.vx) > 40, held: q.hook >= 0 ? 'hook' : q.grip, glow: held(q) ? 1 : 0 }); ctx.restore();
      });
      if (up >= 0 && !this.shot) { const [x, y] = at[1 - up], lift = this.calm ? 0 : (t * 50) % 14; ctx.save(); ctx.strokeStyle = '#ffe28c'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const n of [0, 1]) { const yy = y - H - 34 - n * 16 - lift; ctx.globalAlpha = n ? .55 : 1; ctx.beginPath(); ctx.moveTo(x - 13, yy); ctx.lineTo(x, yy - 12); ctx.lineTo(x + 13, yy); ctx.stroke(); } ctx.restore(); }
      this.labels(ctx, sim, seats, at);
    }
    this.fx.draw(ctx);
    if (sim.flood !== null && sim.flood < cam.y + cam.h + 200) play.drawFlood(ctx, 0, level.cols * T, sim.flood, Math.max(level.rows * T, cam.y + cam.h) + 60, { t, near: this.near(sim) });
    if (level.chase && sim.chasing) props.drawHoover(ctx, sim.hoover, level.rows * T - 4 * T, 860, { t, near: this.calm ? 0 : clamp(1.3 - (Math.min(a.x, b.x) - sim.hoover) / 700, 0, 1), mouth: 1 });
    ctx.setTransform(scale, 0, 0, scale, 0, 0); this.world.front(ctx, view, t);
    if (iris !== null) { const x = clamp((a.x + b.x) / 2 - view.x, 0, cam.w), y = clamp((a.y + b.y) / 2 - 35 - view.y, 0, 1080), r = iris * Math.hypot(cam.w, 1080); ctx.fillStyle = '#120c22'; ctx.beginPath(); ctx.rect(-5, -5, cam.w + 10, 1090); ctx.moveTo(x + Math.max(0, r), y); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2, true); ctx.fill('evenodd'); }
  }
  near(sim) { const [a, b] = sim.socks; return sim.flood === null ? 0 : clamp(1.15 - (sim.flood - Math.max(a.y, b.y)) / 560, 0, 1); } // близко ли молоко
  // Что отдать шейдерам: огни, волны, скорость. Места в долях экрана
  shine(sim, seats, t) {
    const { cam, level, fx } = this, X = x => (x - cam.x) / cam.w, Y = y => (y - cam.y) / 1080, rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255), list = [];
    const add = (x, y, r, color, power) => { if (x > cam.x - r && x < cam.x + cam.w + r && y > cam.y - r && y < cam.y + 1080 + r && list.length < 24) list.push({ x: X(x), y: Y(y), r: r / 1080, color, power }); };
    if (!sim.dead) sim.socks.forEach((q, i) => add(q.x, q.y - 40, q.orb || q.fly ? 300 : 240, rgb(seats[i].color), q.orb || q.fly ? .42 : .3));
    level.hooks.forEach((h, i) => { const [x, y] = hookAt(level, sim, i), on = sim.socks.some(q => q.hook === i); add(x, y, on ? 330 : 220, h.spin ? [1, .82, .4] : [1, .9, .7], on ? .35 + this.ready * .3 : .22); });
    level.spools.forEach((p, i) => { if (this.lit[i]) add(p.x, p.y - 60, 300, [1, .72, .4], this.lit[i] === 3 ? .6 : .3); });
    level.toasters.forEach((p, i) => add(p.x, p.y + 30, 330, [1, .5, .2], .3 + sim.toast[i] * .8 + this.popped[i]));
    level.exit && add(level.exit.x, level.exit.y - 80, 420, [1, .85, .5], .7);
    for (const q of this.world.lights?.(cam, t) ?? []) if (list.length < 24) list.push({ x: q.x / cam.w, y: q.y / 1080, r: q.r / 1080, color: q.color, power: q.power });
    return { lights: list, waves: fx.waves.map(q => ({ x: X(q.x), y: Y(q.y), age: q.age, power: q.power })), speed: { x: this.speed[0], y: this.speed[1] }, flash: fx.flash, haze: level.theme === 'kitchen' ? sim.flood !== null ? .5 : .28 : 0 };
  }
  // Имена первые секунды и после падения, дальше только номера
  labels(ctx, sim, seats, at) {
    const close = Math.abs(at[0][0] - at[1][0]) < 230 && Math.abs(at[0][1] - at[1][1]) < 120, low = at[0][1] === at[1][1] ? (at[0][0] < at[1][0] ? 0 : 1) : at[0][1] > at[1][1] ? 0 : 1;
    ctx.save(); ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.font = '700 28px "Golos Text"';
    at.forEach(([x, y], i) => {
      const p = seats[i], full = this.names > 0, text = full ? `${p.number} ${p.name}` : `${p.number}`, w = Math.max(40, ctx.measureText(text).width + 26), yy = full && close && i === low ? y + 34 : y - H - 54, side = !full && Math.abs(at[0][0] - at[1][0]) < 46 && Math.abs(at[0][1] - at[1][1]) < 50 ? (at[i][0] < at[1 - i][0] || at[0][0] === at[1][0] && !i ? -24 : 24) : 0;
      if (this.shot && this.shot.who !== i) return; // тут горит вертушка
      if (!full && held(sim.socks[1 - i]) && sim.socks[1 - i].y < sim.socks[i].y - 60) return; // там сейчас стрелка вверх
      ctx.globalAlpha = p.online ? full ? Math.min(1, this.names * 2) * .35 + .65 : .85 : .4; ctx.fillStyle = p.color; ctx.beginPath(); ctx.roundRect(x + side - w / 2, yy - 19, w, 38, 19); ctx.fill(); ctx.fillStyle = '#1b1024'; ctx.fillText(text, x + side, yy + 1);
    });
    ctx.restore();
  }
}
