// Вещи трассы: плиты, ворота, карты, стрелки, бочонки, человечки, блошки, костяшки, финиш. Где они, решает физика, здесь только вид
import { T, merge, picture, turned, CREAM, INK } from './kit.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { dangerMaterial, floorMaterial, groundGeometry, inside, plateGeometry, springMaterial } from './floor.js';

// Верх плиты спокойный и темнее героев, бок того же тона, но сочный. По одному на место, соседи не повторяются
const SLATE = ['#5b5f92', '#6d50ea'], TEAL = ['#3c8084', '#10aab0'], PLUM = ['#8a5484', '#cf42b0'], MOSS = ['#4f8260', '#3cb863'], SAND = ['#96704a', '#ea922f'];
const PLACES = [SLATE, TEAL, PLUM, SAND, MOSS, SLATE, TEAL, SAND, PLUM], OTHER = { bridge: SAND, ditch: ['#454873', '#4b3aa0'], finish: SLATE, still: TEAL, ride: PLUM };
const FLOOR = new Set(['floor', 'ditch', 'bridge', 'disc', 'step', 'still', 'finish', 'ride']), STEEL = '#c9cbe0', cap = Math.PI / 2;
export const toneOf = b => (b.role === 'bridge' && b.place === 6 ? TEAL : OTHER[b.role]) ?? PLACES[b.place % PLACES.length];

const SUITS = { // масти рисуем сами: в шрифте они у каждого компьютера свои
  heart: (g, s) => { g.moveTo(0, s * .9); g.bezierCurveTo(-s * 1.5, -s * .2, -s * .75, -s * 1.15, 0, -s * .42); g.bezierCurveTo(s * .75, -s * 1.15, s * 1.5, -s * .2, 0, s * .9); },
  diamond: (g, s) => { g.moveTo(0, -s); g.lineTo(s * .72, 0); g.lineTo(0, s); g.lineTo(-s * .72, 0); },
  spade: (g, s) => { g.moveTo(0, -s); g.bezierCurveTo(s * 1.5, s * .15, s * .75, s * .95, s * .12, s * .38); g.lineTo(s * .34, s); g.lineTo(-s * .34, s); g.lineTo(-s * .12, s * .38); g.bezierCurveTo(-s * .75, s * .95, -s * 1.5, s * .15, 0, -s); },
  club: (g, s) => { for (const [x, y] of [[0, -.48], [-.48, .16], [.48, .16]]) { g.moveTo(x * s + s * .42, y * s); g.arc(x * s, y * s, s * .42, 0, 7); } g.moveTo(-s * .1, 0); g.lineTo(-s * .34, s); g.lineTo(s * .34, s); g.lineTo(s * .1, 0); },
};
const card = (suit, color) => picture(320, 358, (g, w, h) => {
  g.fillStyle = CREAM; g.fillRect(0, 0, w, h); g.strokeStyle = color; g.lineWidth = 9; g.beginPath(); g.roundRect(20, 20, w - 40, h - 40, 26); g.stroke(); g.fillStyle = color;
  for (const [x, y, s, a] of [[w / 2, h / 2, 92, 0], [58, 62, 22, 0], [w - 58, h - 62, 22, Math.PI]]) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); SUITS[suit](g, s); g.fill(); g.restore(); }
});
// Доска, которая падает от зрителя вокруг нижнего края: ворота и карты. Упала и лежит вровень с полом, по ней бегут
class Fall {
  constructor(scene, b, face, side) {
    this.b = b; this.angle = 0; this.v = 0; this.t = 0; this.shake = 0; this.down = false; const w = b.hx * 2, d = b.hz * 2, box = new T.Mesh(new RoundedBoxGeometry(w, b.h, d, 2, Math.min(.06, d / 2.1)), side), front = new T.Mesh(new T.PlaneGeometry(w - .06, b.h - .06), face);
    this.root = new T.Group(); this.root.position.set(b.x, b.y - b.h, -b.z + b.hz); box.position.set(0, b.h / 2, -b.hz); front.position.set(0, b.h / 2, .006); box.castShadow = true; front.receiveShadow = true; this.root.add(box, front); scene.add(this.root); this.box = box;
  }
  draw(dt, done) {
    if (this.b.gone && !this.down) { if (!this.angle && !this.v) this.v = this.b.card ? 6 : 1.2; /* карту толкнул бегущий, ворота падают сами */ this.v += (3.2 + 9 * Math.sin(this.angle)) * 2.6 / Math.sqrt(this.b.h) * dt; this.angle += this.v * dt; if (this.angle >= cap) { this.angle = cap; if (this.v > 1.4) { if (!this.hit) done(this.b); this.hit = true; this.v *= -.22; } else { this.down = true; this.box.castShadow = false; } } }
    this.shake = Math.max(0, this.shake - dt * 2.2); const s = this.shake; this.root.rotation.x = -this.angle + Math.sin(s * 34) * s * s * .13; this.root.position.y = this.b.y - this.b.h + (this.angle > 1 ? .025 : 0);
  }
}

export class Things {
  constructor(scene, course, { marks, env, fx, renderer }) {
    Object.assign(this, { scene, fx, course, renderer }); const mat = floorMaterial(marks), std = (color, more) => new T.MeshStandardMaterial({ color, roughness: .5, envMap: env, envMapIntensity: .35, ...more }), add = (geo, m, parent = scene, shade = true) => { const x = new T.Mesh(geo, m); x.castShadow = shade; x.receiveShadow = shade; parent.add(x); return x; };
    const painted = std('#ffffff', { vertexColors: true }), of = role => course.bodies.filter(b => b.role === role), tinted = b => { const [tone, flank] = toneOf(b); return { b, tone, flank }; };
    this.live = []; this.falls = new Map(); this.solid = course.bodies.filter(b => FLOOR.has(b.role));
    /* плиты: неподвижные одной фигурой, едущие каждая сама */
    const ground = add(groundGeometry(this.solid.filter(b => !b.move).map(tinted)), mat); ground.frustumCulled = false;
    for (const b of this.solid.filter(b => b.move)) { const [tone, flank] = toneOf(b); this.live.push([b, add(plateGeometry(b, tone, flank), mat)]); }
    /* опасное */
    const stripes = dangerMaterial(), spiral = dangerMaterial(true); const hub = std(CREAM);
    for (const b of of('arm')) { const r = Math.min(b.hz, b.h / 2) + .03, m = add(new T.CapsuleGeometry(r, b.hx * 2 - r * 2, 6, 18).rotateZ(cap).translate(0, -b.h / 2, 0), stripes); this.live.push([b, m]); }
    for (const b of of('hub')) add(merge([[new T.CylinderGeometry(b.r * .86, b.r, b.h, 32), [0, -b.h / 2, 0], CREAM], [new T.CylinderGeometry(b.r * .62, b.r * .9, .16, 32), [0, .06, 0], '#e2574c']]), painted).position.set(b.x, b.y, -b.z);
    for (const b of of('rail')) { const m = add(new RoundedBoxGeometry(b.hx * 2, b.h, b.hz * 2, 2, Math.min(.08, b.hx * .9, b.hz * .9)), hub); m.position.set(b.x, b.y - b.h / 2, -b.z); m.rotation.y = b.a; } // бортик, как у коробки игры
    this.ropes = []; const rope = new T.CylinderGeometry(.015, .045, 1, 8).translate(0, .5, 0), hemp = std('#e9dcc0'); // кверху тоньше: верх у самой камеры и шёл через экран бревном
    for (const b of of('ball')) {
      const long = b.rope ?? 9, barrel = new T.LatheGeometry([[0, -.98], [.6, -.98], [.68, -.9], [.9, -.4], [.95, 0], [.9, .4], [.68, .9], [.6, .98], [0, .98]].map(([x, y]) => new T.Vector2(x * b.r / .95, y * b.r / .95)), 28), root = new T.Group();
      add(barrel, spiral, root); add(new T.TorusGeometry(b.r * .9, .06, 8, 32).rotateX(cap).translate(0, b.r * .5, 0), hub, root); add(new T.TorusGeometry(b.r * .9, .06, 8, 32).rotateX(cap).translate(0, -b.r * .5, 0), hub, root); const line = add(rope, hemp, root); line.scale.y = long; line.position.y = b.r * .9; scene.add(root); this.ropes.push({ b, root, long, x0: null });
    }
    /* человечки кикера: штанга видна только у плеч, сплошная читалась как перила поперёк дороги */
    const rows = new Map(); for (const b of of('guy')) { const k = b.z.toFixed(1); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(b); }
    [...rows.values()].forEach((list, i) => {
      const shirt = i % 2 ? '#ffb8c4' : '#a9d4ff', { hx, h, hz } = list[0], man = merge([[new RoundedBoxGeometry(hx * 1.5, .26, hz * 2, 2, .1), [0, .13, 0], INK], [new T.CylinderGeometry(.06, .06, hx * 2 + 1, 8).rotateZ(cap), [0, h * .78, 0], '#6d6a86'], [new T.CapsuleGeometry(hx * .52, h * .34, 6, 18), turned(0, h * .53, 0, 0, 0, 0, [1.42, 1, .92]), shirt], [new T.CylinderGeometry(hx * .5, hx * .5, h * .12, 18), turned(0, h * .32, 0, 0, 0, 0, [1.36, 1, .9]), CREAM], [new T.SphereGeometry(hx * .46, 20, 14), [0, h * 1.02, 0], '#ffe2c4']]);
      for (const b of list) this.live.push([b, add(man.clone().translate(0, -b.h, 0), painted)]);
    });
    /* блошки */
    this.springs = of('spring').map(b => { const round = !!b.r, m = springMaterial(round), h = .2, x = add(round ? new T.LatheGeometry([[0, h], [b.r - .22, h], [b.r - .04, h * .6], [b.r, 0], [b.r, -.1], [0, -.1]].reverse().map(p => new T.Vector2(...p)), 48) : new RoundedBoxGeometry(b.hx * 2 - .1, h + .1, b.hz * 2, 3, .1).translate(0, h / 2 - .05, 0), m); x.position.set(b.x, b.y - (b.h ?? 0), -b.z); return { b, m, x, k: 0, v: 0 }; });
    /* ворота и карты */
    const edge = std('#e8dcc4'), suits = [card('heart', '#d3263a'), card('spade', '#2b2350'), card('diamond', '#d3263a'), card('club', '#2b2350')].map(map => new T.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .12 }));
    of('card').forEach((b, i) => this.falls.set(b, new Fall(scene, b, suits[(i * 3 + Math.floor(i / 5)) % 4], edge)));
    if (course.gate) {
      const b = course.gate, map = picture(2048, Math.round(2048 * b.h / b.hx / 2), (g, w, h) => {
        g.fillStyle = '#3a2c84'; g.fillRect(0, 0, w, h); g.fillStyle = '#5546ad'; for (let i = 0; i < 7; i++) { const x = w * (i + .5) / 7, s = h * .24; g.beginPath(); g.moveTo(x, h * .5 - s); g.lineTo(x + s * .95, h * .5); g.lineTo(x + s * .95, h * .5 + s * .62); g.lineTo(x, h * .5 - s * .38); g.lineTo(x - s * .95, h * .5 + s * .62); g.lineTo(x - s * .95, h * .5); g.closePath(); g.fill(); }
        const q = h / 14; for (let i = 0; i * q < w; i++) for (const y of [0, 1, 12, 13]) { g.fillStyle = (i + y) % 2 ? CREAM : INK; g.fillRect(i * q, y * q, q + 1, q + 1); }
      }); this.falls.set(b, new Fall(scene, b, new T.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: .1 }), std('#5a48b8')));
    }
    /* костяшки домино: стоят рядами, толпа их сносит */
    const pips = [[0, 0], [-1, 1], [1, -1], [-1, -1], [1, 1]], bone = merge([[new RoundedBoxGeometry(.8, 1.6, .24, 2, .07), [0, .8, 0], CREAM], ...[.125, -.125].flatMap(z => [[new T.BoxGeometry(.6, .05, .01), [0, .8, z], INK], ...pips.map(([x, y]) => [new T.CylinderGeometry(.075, .075, .012, 12).rotateX(cap), [x * .2, 1.2 + y * .2, z], INK]), ...pips.slice(1, 3).map(([x, y]) => [new T.CylinderGeometry(.075, .075, .012, 12).rotateX(cap), [x * .2, .4 + y * .2, z], INK])])]);
    this.bones = course.toys.map(t => ({ t, x: t.x, y: t.y ?? 0, z: t.z, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, wx: 0, wy: 0, state: 0, age: 0 })); this.bone = new T.InstancedMesh(bone, painted, Math.max(1, this.bones.length)); this.bone.count = this.bones.length; this.bone.castShadow = this.bone.receiveShadow = true; this.bone.frustumCulled = false; scene.add(this.bone); this.m = new T.Matrix4(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.p = new T.Vector3(); this.one = new T.Vector3(1, 1, 1); this.moved = true;
    this.finish(course.finish, std); this.names(course);
  }
  // Название места напечатано на полу перед ним, как на поле настольной игры
  names({ places, bodies }) {
    const all = places.slice(1).map((p, i) => {
      const floor = bodies.filter(b => FLOOR.has(b.role) && !b.move && !b.r && !b.a && inside(b, 0, p.z0 - 2.4)).sort((a, b) => b.y - a.y)[0]; if (!floor) return null;
      const map = picture(1024, 256, () => {}), wide = Math.min(6, floor.hx * 2 - 1.6), m = new T.Mesh(new T.PlaneGeometry(wide, wide / 4).rotateX(-cap), new T.MeshBasicMaterial({ map, transparent: true, opacity: .3, depthWrite: false })); m.position.set(0, floor.y + .01, -(p.z0 - 2.4)); this.scene.add(m);
      return () => { const c = map.image, g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 132px Unbounded, sans-serif'; const s = `${i + 1} ${p.name}`, k = Math.min(1, 980 / g.measureText(s).width); g.setTransform(k, 0, 0, k, 512, 136); g.fillText(s, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); map.needsUpdate = true; this.renderer.initTexture(map); /* сразу в видеокарту: иначе уходила туда посреди забега, когда место впервые попадало в кадр */ };
    }).filter(Boolean), print = () => all.forEach(f => f()); print(); document.fonts?.load('800 20px Unbounded', 'Ямки 1').then(print, () => {});
  }
  finish({ z, y, hx }, std) {
    const chess = picture(1024, 128, (g, w, h) => { const q = h / 2; for (let i = 0; i < w / q; i++) for (const r of [0, 1]) { g.fillStyle = (i + r) % 2 ? CREAM : INK; g.fillRect(i * q, r * q, q, q); } }), map = new T.MeshLambertMaterial({ map: chess }), arch = new T.Group();
    const line = new T.Mesh(new T.PlaneGeometry(hx * 2 - .5, 1.5).rotateX(-cap), map); line.position.set(0, .012, 0); line.receiveShadow = true;
    const post = std('#e2574c'), high = 7.2, flag = new T.Mesh(new T.BoxGeometry(hx * 2, .9, .18), [post, post, post, post, map, map]); flag.position.y = high - .7; // высоко: иначе закрывает тех, кто уже дошёл
    for (const s of [-1, 1]) { const m = new T.Mesh(new T.CylinderGeometry(.24, .34, high, 20), std(CREAM)); m.position.set(s * (hx - .45), high / 2, 0); m.castShadow = true; const top = new T.Mesh(new T.SphereGeometry(.42, 20, 14), post); top.position.set(s * (hx - .45), high + .2, 0); arch.add(m, top); }
    arch.add(line, flag); arch.position.set(0, y, -z); this.scene.add(arch);
  }
  say(what, v) { if (what === 'wall') { const f = this.falls.get(v); if (f) f.shake = 1; } if (what === 'spring') this.pressed = true; }
  // Какая плита под точкой: для тени под героем и цвета пыли
  under(x, y, z) { let best = null; for (const b of this.solid) if (b.y <= y + .3 && (!best || b.y > best.y) && Math.abs(b.z - z) < 14 && inside(b, x, z, .2)) best = b; return best; }
  draw(dt, w, heroes, slam) {
    for (const [b, m] of this.live) { m.position.set(b.x, b.y, -b.z); m.rotation.y = b.a; }
    for (const r of this.ropes) { r.x0 ??= pivot(r.b); const d = r.b.x - r.x0; r.root.position.set(r.b.x, r.b.y, -r.b.z); r.root.rotation.z = Math.asin(Math.max(-1, Math.min(1, d / r.long))); }
    for (const [b, f] of this.falls) f.draw(dt, () => { this.fx.slam(b.x, b.y - b.h, -b.z - b.h, b.hx, '#efe6d6'); slam?.(b); });
    for (const s of this.springs) { // наступили: проседает и выстреливает
      s.m.run.value += dt * (s.b.r ? 1.1 : 1.5); const on = heroes.some(o => !o.held && !(o.out > 0) && Math.abs(o.z - s.b.z) < (s.b.r || s.b.hz) + .3 && Math.abs(o.x - s.b.x) < (s.b.r || s.b.hx) && o.y < s.b.y + .5 && o.vy > 6); if (on && s.k < .2) s.v = 14; for (let t = Math.min(dt, .2); t > 1e-6; t -= .01) { const h = Math.min(t, .01); s.v += (-s.k * 420 - s.v * 16) * h; s.k += s.v * h; } /* мелкими шагами: от длинного кадра пружина разлетается */ s.x.scale.y = Math.max(.3, 1 + s.k * 2.2);
    }
    this.sweep(dt, heroes);
  }
  sweep(dt, heroes) {
    if (dt) for (const k of this.bones) {
      if (k.state === 0) for (const o of heroes) {
        if (o.held || o.out > 0 || Math.abs(o.x - k.x) > .85 || Math.abs(o.z - k.z) > .62 || Math.abs(o.y - k.y) > 1.5) continue; const r = Math.sin(k.x * 77 + k.z * 31 + o.x) * .5 + .5, v = Math.max(3, Math.hypot(o.vx, o.vz));
        Object.assign(k, { state: 1, vx: o.vx * .7 + (k.x - o.x) * 5 + Math.sign(k.x - o.x) * 2.5, vz: Math.max(1, o.vz * (.3 + r * .3)) /* в стороны и назад: вперёд они ложились на край первой ямы и закрывали его */, vy: 3.4 + r * 4 + v * .2, wx: 7 + r * 7, wy: (r - .5) * 9 }); break;
      }
      if (k.state === 1) { k.vy -= 24 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.z += k.vz * dt; k.rx += k.wx * dt; k.ry += k.wy * dt; const low = (k.t.y ?? 0) + .13; if (k.y < low && k.vy < 0) { k.y = low; if (k.vy < -4) { k.vy *= -.35; k.vx *= .6; k.vz *= .6; k.wx *= .6; } else { k.state = 2; k.rx = cap; } } this.moved = true; }
      if (k.state === 2) { k.age += dt; if (k.age > 1.6 && k.age < 3) { k.y -= dt * .25; this.moved = true; } } // полежала и ушла в пол, чтобы не мешать
    }
    if (!this.moved) return; this.moved = false; const { m, q, e, p, one } = this; this.bones.forEach((k, i) => { this.bone.setMatrixAt(i, m.compose(p.set(k.x, k.y, -k.z), q.setFromEuler(e.set(-k.rx, k.ry, 0)), one)); }); this.bone.instanceMatrix.needsUpdate = true;
  }
}
// Над каким местом висит бочонок: середина его качания
function pivot(b) { const p = { x: b.x, y: b.y, z: b.z, a: 0 }; let lo = 1e9, hi = -1e9; if (!b.move) return b.x; for (let t = 0; t < 12; t += .05) { b.move(t, p); lo = Math.min(lo, p.x); hi = Math.max(hi, p.x); } return (lo + hi) / 2; }
