// Картинка целиком: сцена, герои, вещи трассы, стаканчики. Ничего не решает: рисует то, что насчитали физика и камера
import { T, lamps, studio } from './kit.js';
import { makeMarks } from './floor.js';
import { abyss } from './abyss.js';
import { Things, toneOf } from './things.js';
import { CupView, HeroView } from './hero.js';
import { makePose, place, pose, react } from './pose.js';
import { Fx, Streaks, Trail, pitRing } from './fx.js';

const PALE = ['#aca2c8', '#bfa898', '#98b0ba', '#a5b39c', '#bd9fae', '#a0a5c4', '#bcae8f', '#a7b7b0'], WIDE = [1920, 1600, 1280, 960], clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dusty = new Map(), dust = b => { const [tone] = b ? toneOf(b) : ['#8a88a8']; if (!dusty.has(tone)) dusty.set(tone, '#' + new T.Color(tone).lerp(new T.Color('#ffffff'), .58).getHexString()); return dusty.get(tone); };

export class View {
  constructor(canvas, course, { calm = false } = {}) {
    const renderer = this.renderer = new T.WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' }); renderer.toneMapping = T.NoToneMapping;
    Object.assign(this, { course, calm, scene: new T.Scene(), camera: new T.PerspectiveCamera(40, 16 / 9, 1, 140), marks: makeMarks(), shake: 0, step: 0, slow: 0, pace: 1 / 60, size: '', tone: new T.Color() });
    this.light = lamps(this.scene, renderer); this.env = studio(renderer); this.deep = abyss(this.scene); this.fx = new Fx(this.scene, { calm }); this.things = new Things(this.scene, course, this); this.pits = pitRing(this.scene); this.streaks = calm ? null : new Streaks(this.scene);
    this.cast = Array.from({ length: 8 }, (_, i) => ({ i, man: null, number: 0, color: PALE[i], pose: makePose(i), view: null, cup: null, trail: null, spot: { vx: 0, vz: 0, fly: 0, x: 0, y: 0, z: 0, wide: .62 }, was: { held: false, out: 0 } })); for (const c of this.cast) this.seat(c.i, {});
  }
  // Кто на этом месте: человек (man 0…3) или бот (man null). Можно менять посреди забега
  seat(i, { man = null, number = 1, color } = {}) {
    const c = this.cast[i], paint = man === null ? PALE[i] : color ?? '#ffffff'; if (c.view && c.man === man && c.number === number && c.color === paint) return;
    c.view?.remove(); if (c.man !== null) { this.marks.tone.value[c.man].w = 0; this.pits[c.man].visible = false; } Object.assign(c, { man, number, color: paint, view: new HeroView(this.scene, { color: paint, number, man, env: this.env }) }); if (man !== null) c.trail ??= new Trail(this.scene); c.trail?.clear(); if (c.trail) c.trail.mesh.visible = false; if (c.cup) { c.cup.remove(); c.cup = null; }
  }
  bump(k) { if (!this.calm) this.shake = Math.max(this.shake, k); }
  // Случилось в физике. v: скорость падения, опора, сила
  say(what, o, v) {
    const c = this.cast[o.seat]; if (!c) return; const { fx } = this, z = -o.z, under = () => dust(this.things.under(o.x, o.y, o.z)), mine = c.man !== null; react(c.pose, what, v); this.things.say(what, v);
    if (what === 'land') fx.land(o.x, o.y, z, clamp(v / 14, .1, 1), under());
    if (what === 'jump') fx.land(o.x, o.y, z, .05, under());
    if (what === 'lift') fx.land(o.x, o.y, z, .45, '#ffffff');
    if (what === 'spring') { fx.land(o.x, o.y, z, 1, '#ffe27a'); if (mine) this.bump(.4); }
    if (what === 'knock') { fx.hit(o.x, o.y, z, c.color); if (mine) this.bump(1); }
    if (what === 'bump') fx.land(o.x, o.y, z, .6, under());
    if (what === 'wall') { fx.hit(o.x, o.y + .3, z - .4, '#ffe27a', 9); if (mine) this.bump(.6); }
    if (what === 'fall') { fx.splash(o.x, o.level - 3, z, c.color); if (mine) this.bump(.35); }
    if (what === 'back') { fx.arrive(o.x, o.y, z, c.color); c.trail?.clear(); }
    if (what === 'finish') { const f = this.course.finish; for (const s of [-1, 1]) fx.confetti(s * (f.hx - .6), f.y + 3.6, -f.z, -s, mine ? 70 : 14); }
  }
  // Перед первым кадром рисует всё разом: шейдеры и рисунки готовятся до старта, а не рывком посреди забега
  warm() {
    const { scene, fx, env } = this, was = [], spare = this.spare = [new CupView(scene, { color: '#ffffff', env }).root, new HeroView(scene, { color: '#ffffff', number: 1, man: 0, env }).root, new Trail(scene).mesh];
    scene.traverse(x => { was.push([x, x.visible, x.frustumCulled]); x.visible = true; x.frustumCulled = false; }); const many = [fx.ball, fx.paper].map(m => [m, m.count]); for (const [m] of many) m.count = 1; this.renderer.render(scene, this.camera); for (const [m, n] of many) m.count = n;
    for (const [x, seen, culled] of was) { x.visible = seen; x.frustumCulled = culled; } scene.remove(...spare); // не выбрасываем: шейдер живёт, пока цел хоть один его материал
  }
  // dt 0: пауза, тот же кадр
  draw({ dt, time, w, heroes, cam, cups = [] }) {
    const { renderer, camera, scene } = this; this.fit(dt); cups = this.bedside(cups, cam); this.shake *= Math.exp(-9 * dt);
    const [ex, ey, ez] = cam.eye, [lx, ly, lz] = cam.look, sx = Math.sin(time * 71) * this.shake * .1, sy = Math.sin(time * 83) * this.shake * .08; camera.fov = cam.view.fov; camera.aspect = this.wide; camera.position.set(ex + sx, ey + sy, -ez); camera.lookAt(lx + sx, ly + sy, -lz); camera.updateProjectionMatrix();
    this.light.follow(lx, ly, -lz - 5); this.deep(time, -lz); this.things.draw(dt, w, heroes, b => this.bump(b.role === 'gate' ? .8 : .25)); heroes.forEach((o, i) => this.hero(this.cast[o.seat ?? i], o, dt, cups.find(c => c.seat === (o.seat ?? i)))); this.fx.update(dt); this.streaks?.draw(lz, this.wide, dt);
    if (!this.spare) this.warm(); renderer.render(scene, camera);
  }
  // Спящие стоят рядком в правом нижнем углу: посередине они закрывали дорогу и друг друга
  bedside(cups, cam) {
    let n = 0; return cups.map(c => { if (!c.asleep) return c; const a = cam.at(c.x, c.y, c.z).x, one = cam.at(c.x + 1, c.y, c.z).x - a; return { ...c, x: c.x + (.93 - .085 * n++ - a) / one }; });
  }
  hero(c, o, dt, cup) {
    const { view, was } = c, out = o.out > 0, held = !!o.held, { fx } = this;
    if (cup && !c.cup) c.cup = new CupView(this.scene, { color: c.color, number: c.number, env: this.env });
    if (c.cup && !c.cup.draw(cup ?? null, dt)) { c.cup.remove(); c.cup = null; }
    if (was.held && !held) { react(c.pose, 'pour'); fx.land(o.x, o.y, -o.z, 1, c.color); c.trail?.clear(); } was.held = held;
    const hide = out || held && (!c.cup || c.cup.covers); view.root.visible = !hide; const blob = this.marks.blob.value[c.i]; if (hide) { blob.w = 0; this.ring(c, null); if (c.trail) c.trail.mesh.visible = false; return; }
    for (const [, k] of held ? [] : pose(c.pose, o, dt)) if (k > .4) fx.step(o.x, o.y, -o.z, o.vx, -o.vz, dust(o.on), c.man !== null);
    const sunk = o.on || o.eta < 9 ? 0 : clamp((o.level - .5 - o.y) / 3.2, 0, 1), under = this.things.under(o.x, o.y, o.z), fast = Math.hypot(o.vx, o.vz), blink = o.safe > .05 && !(o.roll > 0) ? .5 + .5 * Math.sin(o.safe * 15) : 0;
    view.draw(place(c.pose, o), { deep: o.on ? 0 : sunk, glow: blink }); if (under && !sunk) blob.set(o.x, under.y, -o.z, .5 * Math.max(.45, 1 - (o.y - under.y) * .25)); else blob.w = 0;
    if (c.man !== null) { this.mark(c, o, dt); this.ring(c, sunk > .1 || o.roll > 0 || held ? null : c.spot); c.trail.draw(o.x, o.y + .34, -o.z, c.color, sunk ? 0 : clamp((fast - 3.5) / 3, 0, 1), dt); }
  }
  // Кольцо одно: на земле вокруг ног, в воздухе там, где приземлится. Сглаживаем скорость, а не место, поэтому кольцо не отстаёт
  mark(c, o, dt) {
    const m = c.spot, air = !o.on, some = o.eta < 9; let t = 0, x = o.x, y = o.y, z = o.z;
    if (air) if (some) { t = Math.max(.02, o.eta); x = o.lx; y = o.ly; z = o.lz; } else { t = (o.vy + Math.sqrt(o.vy * o.vy + 60 * Math.max(0, o.y - o.level))) / 30; x += o.vx * t; z += o.vz * t; y = o.level; } // некуда: висит над пустотой на высоте последней земли
    const e = 1 - Math.exp(-22 * dt); if (air) { m.vx += ((x - o.x) / Math.max(.05, t) - m.vx) * e; m.vz += ((z - o.z) / Math.max(.05, t) - m.vz) * e; m.fly += (1 - m.fly) * (1 - Math.exp(-26 * dt)); } else { m.vx = o.vx; m.vz = o.vz; m.fly = 0; }
    m.x = o.x + m.vx * t * m.fly; m.z = o.z + m.vz * t * m.fly; m.y = y; m.wide = .62 + Math.min(1, t / .5) * .2;
  }
  ring(c, m) {
    if (c.man === null) return; const { marks, pits, tone } = this, pit = pits[c.man], k = marks.tone.value[c.man]; pit.visible = !!m; if (!m) { k.w = 0; return; }
    tone.set(c.color); marks.ring.value[c.man].set(m.x, m.y, -m.z, m.wide); k.set(tone.r, tone.g, tone.b, 1); pit.position.set(m.x, m.y - .03, -m.z); pit.scale.setScalar(m.wide / .62); pit.material.color.copy(tone);
  }
  // Точек по ширине не больше 1920. Опаздывает хотя бы каждый шестой кадр: через несколько секунд берём меньше. Дошли до самой мелкой картинки, а кадры не пошли чаще: значит, это телевизор на 30 Гц, возвращаем чёткую и больше не трогаем
  fit(dt) {
    if (dt && this.step !== null) {
      this.pace += (dt - this.pace) * .05; this.slow = dt > 1 / 45 ? this.slow + dt : Math.max(0, this.slow - dt / 4);
      if (this.slow > 2) { this.slow = 0; if (!this.step) this.full = this.pace; if (this.step < WIDE.length - 1) this.step++; else { this.top = this.pace > this.full * .9 && this.full < .045 ? WIDE[0] : WIDE[this.step]; this.step = null; } }
    }
    const w = innerWidth, h = innerHeight, k = Math.min(devicePixelRatio, (this.step === null ? this.top : WIDE[this.step]) / w), size = `${w} ${h} ${k}`; this.wide = w / h; if (size === this.size) return; this.size = size; this.renderer.setPixelRatio(k); this.renderer.setSize(w, h, false);
  }
}
