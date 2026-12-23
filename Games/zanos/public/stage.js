// Сцена: берёт машины из правил и рисует их в мире. Сама ничего не решает: сколько ни рисуй, заезд от этого не меняется.
import { T, DEG, clamp, mix, color } from './model.js';
import { buildWorld } from './world.js';
import { Car } from './car.js';
import { Effects } from './fx.js';
import { Camera } from './camera.js';
import { pipeline, lens, LEVELS } from './post.js';
import { DRIFT, TIME } from './numbers.js';

const ease = (dt, time) => 1 - Math.exp(-dt / time);

// За кем едет камера: за всеми на дороге и за вылетевшим, пока он набирает высоту
export const followed = c => c.mode !== 'sunk' && (c.air !== 'off' || c.vy > 0);

// Комната из света вокруг машин: её видно в краске и стёклах
function studio(renderer, look) {
  const room = new T.Scene(), panel = (hex, power, x, y, z, w, h, d) => {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshBasicMaterial({ color: color(hex, power) })); m.position.set(x, y, z); room.add(m);
  };
  room.background = color(look.mid, .55); panel(look.low, .9, 0, -.5, -9, 18, 3, .1); panel(look.low, .9, 0, -.5, 9, 18, 3, .1);
  panel(look.lamp, 5, -5, 6, 0, 1, .1, 8); panel(look.lamp, 5, 5, 6, 0, 1, .1, 8); panel(look.asphalt, .6, 0, -4, 0, 20, .1, 20);
  const maker = new T.PMREMGenerator(renderer), map = maker.fromScene(room, .03).texture; maker.dispose(); return map;
}

export class Stage {
  constructor(canvas, game, { calm, solo, tones, level = 3 }) {
    this.canvas = canvas; this.calm = calm; this.solo = solo; this.tones = tones.map(t => new T.Color(t));
    // цвет сводит последний проход в post.js
    const r = this.renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.info.autoReset = false;
    this.pipe = pipeline(r); this.fx = new Effects(calm); this.camera = new Camera(calm);
    this.worlds = game.tracks.map(track => { const w = buildWorld(track, calm); w.scene.environment = studio(r, track.theme.look); return w; });
    this.cars = game.cars.map((c, i) => new Car(c.seat, tones[i]));
    this.view = game.cars.map(() => ({ x: 0, y: 0, z: 0, a: 0, vx: 0, vz: 0, v: 0, s: 0, d: 0, pitch: 0, bounce: 0, jolt: 0, sink: 0, stop: 0,
      screen: { x: 0, y: 0, near: 0 } }));
    this.group = new T.Group(); this.group.add(this.fx.group, ...this.cars.map(c => c.root));
    this.level = level; this.top = level; this.slow = 0; this.frames = 0; this.sum = 0; this.first = 0; this.rest = 0;
    this.time = 0; this.dark = 0; this.size = [0, 0]; this.forward = new T.Vector3(); this.p = {}; this.links = [];
    this.race = -1; this.party = 0; this.v = new T.Vector3();
  }

  // Прогреть всё до начала партии: сборка шейдеров посреди заезда дала бы рывок
  warm(game) {
    for (let i = 0; i < this.worlds.length; i++) {
      this.enter(i, game.tracks[i]); this.fx.confetti(0, -5, 0, this.tones, 4);
      this.fx.splash(0, 0, this.tones[0], { x: 0, z: 0 }); this.fx.back(0, 0, 0, this.tones[0]); this.fx.step(.001, []);
      this.draw(game, 0);
    }
    this.fx.lit.fill(.001); this.fx.step(.1, []); this.race = -1;
  }
  enter(n, track) {
    this.race = n; this.world = this.worlds[n]; this.track = track; this.world.scene.add(this.group); this.world.enter();
    this.fx.enter(track); this.camera.cut(); this.links = [];
    const { shade, tint } = track.theme.look; lens.shade.value.set(...shade); lens.tint.value.set(...tint);
    for (const v of this.view) Object.assign(v, { fresh: true, sink: 0, pitch: 0, bounce: 0, jolt: 0 });
  }

  dress(i, hex, number) { if (this.cars[i].hex !== hex) this.tones[i].set(hex); this.cars[i].dress(hex, number); }

  /* ---------- размер и качество ---------- */
  fit() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight),
      k = Math.min(devicePixelRatio || 1, LEVELS[this.level].width / Math.max(w, h * 16 / 9)), W = Math.max(2, Math.round(w * k)),
      H = Math.max(2, Math.round(h * k));
    if (this.size[0] === W && this.size[1] === H && this.pipe.level === this.level && this.done) return;
    this.size = [W, H]; this.done = true; this.renderer.setPixelRatio(1); this.renderer.setSize(W, H, false);
    this.pipe.resize(W, H, this.level); this.camera.size(w / h);
  }
  // Экран не успевает: рисуем проще. Скорость игры от этого не меняется. Проще не помогло: дело не в картинке, возвращаем как было.
  watch(dt) {
    if (!dt) return; if (this.rest > 0) { this.rest--; return; }
    this.sum += dt; if (++this.frames < 24) return; const mean = this.sum / this.frames; this.sum = this.frames = 0; this.mean = mean;
    if (mean < 1 / 46 || this.fixed) { this.slow = 0; return; } if (++this.slow < 2 && mean < .04) return;
    this.slow = 0; this.first ||= mean; if (this.level) this.level = Math.max(0, this.level - (mean > .045 ? 2 : 1));
    else { this.fixed = true; if (mean > this.first * .88) this.level = this.top; } this.rest = 16;
  }

  /* ---------- машина из правил в мир ---------- */
  place(game, dt) {
    const k = game.mix, { track } = this, uniforms = this.world.road; this.links = [];
    game.cars.forEach((c, i) => {
      const v = this.view[i], w = c.was ?? c, at = track.at(mix(w.s, c.s, k), this.p), d = mix(w.d, c.d, k), angle = mix(w.angle, c.angle, k),
        spin = mix(w.spinning, c.spinning, k), car = this.cars[i], tone = this.tones[i];
      const x = at.x + Math.cos(at.a) * d, z = at.z + Math.sin(at.a) * d; let y = mix(w.y, c.y, k);
      v.sink = c.mode === 'sunk' ? v.sink + dt : 0; if (v.sink) y -= v.sink * 3.4;
      const go = v.fresh || c.mode === 'drop' && !v.dropped ? 0 : Math.hypot(x - v.x, z - v.z); v.dropped = c.mode === 'drop';
      v.fresh = false; v.vx = Math.sin(at.a) * c.v + Math.cos(at.a) * c.u; v.vz = -Math.cos(at.a) * c.v + Math.sin(at.a) * c.u;
      const yaw = Math.atan2(c.u, Math.max(9, c.v)) * (c.mode === 'road' ? .8 : .3);
      Object.assign(v, { x, y, z, s: c.s, d, v: c.v, a: at.a + angle * DEG + yaw + spin, road: at.a });
      // Кузов: клюёт носом, приседает на рывке, подпрыгивает
      const pitch = c.air === 'jump' && c.mode === 'air' ? clamp(c.vy * .05, -.24, .34) : c.boost > 0 ? .05 : c.done && c.v > 3 ? -.05 : 0;
      v.pitch += (pitch - v.pitch) * ease(dt, .12);
      v.jolt += (-v.bounce * 190 - v.jolt * 13) * dt; v.bounce = clamp(v.bounce + v.jolt * dt, -.16, .3);
      const lean = mix(w.lean, c.lean, k), shake = c.mode === 'road' && !this.calm ? Math.sin(this.time * 47 + i * 2) * .006 * clamp(c.v / 30) : 0,
        sliding = c.side || c.twirl > 0;
      car.root.position.set(x, y, z); car.root.rotation.y = -v.a; car.root.visible = v.sink < .5;
      car.move({ steer: clamp(-angle * DEG * .8 + c.x * .28, -.62, .62) * (c.twirl > 0 ? .3 : 1), go, brake: sliding ? 1 : c.done ? .6 : 0, lean,
        pitch: v.pitch, roll: mix(w.roll, c.roll, k), tumble: mix(w.tumble, c.tumble, k), bounce: v.bounce + shake });
      uniforms.cars.value[i].set(x, z, v.a, y > -.3 ? .5 + (c.side ? .55 + c.heat * .07 : 0) + (c.boost > 0 ? .5 : 0) + (c.ghost > 0 ? .5 : 0) : 0);
      uniforms.carColor.value[i].copy(tone); uniforms.carHead.value[i] = y > -.3 ? 1 / (1 + Math.max(0, y) * .5) : 0;
      uniforms.carUp.value[i] = Math.max(0, y); uniforms.carStop.value[i] = sliding ? .9 : 0;
    });
    for (let i = game.cars.length; i < 4; i++) { uniforms.cars.value[i].set(0, 1e4, 0, 0); uniforms.carHead.value[i] = 0; }
    for (const [a, b] of game.link) {
      const p = this.view[a.seat], q = this.view[b.seat]; this.links.push([p, q, this.tones[a.seat].clone().lerp(this.tones[b.seat], .5)]);
    }
  }
  effects(game, dt) {
    const wet = this.track.theme.id === 'storm' ? 1 : .35;
    game.cars.forEach((c, i) => {
      const v = this.view[i], slide = c.mode === 'road' && (c.side && Math.abs(c.angle) > 12 || c.twirl > 0 || Math.abs(c.whirl) > 1.5),
        power = slide ? clamp(Math.abs(c.angle) / DRIFT.angle[1], c.twirl > 0 || c.whirl ? .8 : 0, 1) : 0, heat = clamp(c.heat / DRIFT.burst);
      this.fx.trail(i, v, this.tones[i], power, heat);
      this.fx.car(i, v, { x: v.vx, z: v.vz }, this.tones[i], {
        slide: power, wet, heat, boost: c.mode === 'road' || c.air === 'jump' ? c.boost : 0,
        scrape: c.scrape > .2 && c.mode === 'road' ? Math.sign(c.d) : 0, pipes: this.cars[i].pipes,
      }, dt);
    });
    this.fx.step(dt, this.links);
  }

  /* ---------- события заезда ---------- */
  react(e, game) {
    const c = e.car, i = c?.seat, v = this.view[i], tone = this.tones[i], cam = this.camera, on = i !== undefined && (!this.solo || i === 0),
      big = on ? 1 : .35;
    if (e.type === 'phase' && (e.phase === 'results' || e.phase === 'final')) { cam.cut(); lens.blur.value = 0; }
    if (e.type === 'bank') this.fx.bank(v.x, v.z, tone, clamp(e.points / game.factor / 900));
    if (e.type === 'bump') {
      const o = this.view[e.other.seat]; this.fx.bump((v.x + o.x) / 2, .6, (v.z + o.z) / 2, e.power, { x: v.vx, z: v.vz });
      cam.hit((.14 + e.power * .4) * big); v.jolt += 1.2 * e.power; o.jolt += 1.2 * e.power;
    }
    if (e.type === 'scrape' && e.speed > 2) cam.hit(.16 * big);
    if (e.type === 'off') cam.hit(.2 * big);
    if (e.type === 'splash') { this.fx.splash(v.x, v.z, tone, { x: v.vx, z: v.vz }); cam.hit(.32 * big); }
    // луч там, куда машина упадёт
    if (e.type === 'back') { const p = this.track.at(c.s + 4, {}); this.fx.back(i, p.x + Math.cos(p.a) * c.d, p.z + Math.sin(p.a) * c.d, tone); }
    if (e.type === 'land' || e.type === 'stunt' || e.type === 'flop') {
      v.jolt -= e.type === 'flop' ? 5 : 3; this.fx.land(v.x, v.z, tone, e.type === 'land' ? .7 : 1);
      cam.hit((e.type === 'flop' ? .42 : .22) * big); if (e.type === 'stunt') this.fx.bank(v.x, v.z, tone, .4 + e.rolls * .25);
    }
    if (e.type === 'cone') {
      this.fx.cone(game.cones.indexOf(e.pin), { x: v.vx, z: v.vz }, { x: 0, z: 0 });
      if (e.strike) { this.fx.bank(v.x, v.z, tone, .8); cam.hit(.2 * big); }
    }
    if (e.type === 'burst') this.fx.land(v.x, v.z, new T.Color('#ff7040'), 1.1);
    if (e.type === 'finish' && e.place === 1) {
      const p = this.track.at(this.track.finish + 1, {});
      for (const side of [-1, 1]) {
        const d = side * (this.track.half - 1);
        this.fx.confetti(p.x + Math.cos(p.a) * d, 5, p.z + Math.sin(p.a) * d, [tone, ...this.tones, new T.Color('#ffffff')], 60, 5);
      }
    }
  }

  /* ---------- кадр ---------- */
  // Считаем каждый раз, рисуем отдельно: в проверке на один кадр экрана приходится много шагов
  step(game, dt) {
    const real = dt * game.rate; this.time += real; if (this.race !== Math.max(0, game.race - 1)) this.enter(Math.max(0, game.race - 1), game.track);
    this.place(game, real); this.effects(game, real); this.shoot(game, dt, real); for (const v of this.view) this.spot(v.x, v.y + .8, v.z, v.screen);
    const s = this.camera.s + 12; this.camera.eye.getWorldDirection(this.forward);
    const lead = game.cars.reduce((a, c) => Math.max(a, c.v), 0);
    const rest = game.phase === 'results' || game.phase === 'final';
    this.world.step(this.time, real, rest ? this.track.finish + 88 : s, rest ? 0 : this.camera.s - this.camera.back, this.forward.multiplyScalar(lead));
    if (game.phase === 'lights' || game.phase === 'race' && game.raced < 2) this.world.lamps(game.lamps ?? 0, game.phase === 'race');
    else if (this.lampsOn) this.world.lamps(0, false); this.lampsOn = game.phase === 'lights' || game.phase === 'race';
    // Победителю конфетти, пока он крутит пончики
    if (game.phase === 'final') for (const [n, at] of [1.4, 3, 4.6].entries()) if (game.clock >= at && this.party === n) {
      this.party++;
      for (const hero of game.heroes) {
        const v = this.view[hero.seat];
        for (const side of [-1, 1]) this.fx.confetti(v.x + Math.cos(v.road) * side * 5, 4.5, v.z + Math.sin(v.road) * side * 5,
          [this.tones[hero.seat], this.tones[hero.seat], new T.Color('#ffd25d'), new T.Color('#ffffff')], 34, 4);
      }
    }
    lens.dark.value = clamp(this.dusk(game)); this.watch(dt);
  }
  // Затемнение на стыках. Между частями партии камера встаёт на новое место сразу: облёт с разворотом укачивает.
  dusk({ phase, clock, until, settled }) {
    if (phase === 'intro') return 1 - clock / .55;
    if (phase === 'finish') return settled === undefined ? 0 : 1 - (TIME.first - clock + settled) / .25;
    if (phase === 'results') return Math.max(1 - clock / .35, 1 - (until - clock) / .4);
    return phase === 'final' ? 1 - clock / .35 : 0;
  }
  shoot(game, dt, real) {
    const cam = this.camera, { track } = this, list = [], people = game.cars.filter(c => !this.solo || c.seat === 0);
    for (const c of people) if (followed(c) && !(c.gone && people.some(o => !o.gone))) list.push(c);
    const fly = people.find(c => c.air === 'off' || c.mode === 'sunk'),
      boost = Math.max(0, ...people.map(c => c.boost > 0 && c.mode === 'road' ? 1 : 0)) * (this.solo ? 1 : .5);
    const speed = people.reduce((n, c) => n + c.v, 0) / people.length; lens.at.value.set(.5, .62);
    const blur = this.calm || game.phase !== 'race' && game.phase !== 'finish' ? 0 : (this.solo ? .05 : .035) * clamp(speed / 31) + boost * (this.solo ? .07 : .04);
    lens.blur.value += (blur - lens.blur.value) * ease(dt, .18);
    if (game.phase === 'intro') return cam.intro(track, game.clock / game.until, list.length ? list : people, this.solo);
    if (game.phase === 'results' || game.phase === 'final') return cam.park(track, track.finish + (game.phase === 'final' ? 103 : 93), game.clock, dt,
      game.phase === 'final' ? 1.08 : 1, game.phase === 'final' ? 2.3 : 4.4);
    cam.race(track, list.length ? list : this.lost(people), real,
      { solo: this.solo, speed: list.length ? Math.min(...list.map(c => c.v)) : speed, boost, fly, crowd: this.solo ? this.crowd(game.cars) : 0 });
  }
  // Улетели все, за кем следим: камера катится дальше по дороге, где машина и появится
  lost(people) { return [{ s: Math.min(...people.map(c => c.s)) - 9, d: this.solo ? people[0].d * .3 : 0 }]; }
  // Едет ли кто-то между камерой и машиной того, кто играет один: от 0 до 1
  crowd([me, ...others]) { return Math.max(0, ...others.map(c => clamp(1.7 - Math.abs(me.s - c.s - 5.5) / 3.5) * clamp(1.8 - Math.abs(me.d - c.d) / 2.4))); }
  draw() { this.fit(); this.renderer.info.reset(); this.pipe.render(this.world.scene, this.camera.eye); }
  // Где точка мира на экране, в долях от ширины и высоты
  spot(x, y, z, out) {
    const v = this.v.set(x, y, z).project(this.camera.eye); out.x = v.x * .5 + .5; out.y = .5 - v.y * .5; out.near = v.z < 1; return out;
  }
}
