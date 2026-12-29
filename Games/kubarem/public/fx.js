// Мелкие отклики: пыль, осколки, брызги, конфетти, след за человеком, полоски скорости по краям
import { T, CREAM } from './kit.js';

const MAX = 260, PAPER = 220, FUN = ['#ff5b6b', '#ffd23f', '#4fd8e8', '#8f7bff', '#7be08a', '#ff9a3d', '#ffffff'];
export class Fx {
  constructor(scene, { calm = false } = {}) {
    const many = (geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = 5; mat.transparent = true; /* после силуэтов героев, иначе те штрихуют пыль */ m.setColorAt(0, new T.Color('#fff')); m.count = 0; scene.add(m); return m; };
    this.calm = calm; this.n = 0; this.balls = []; this.papers = []; this.m = new T.Matrix4(); this.c = new T.Color(); this.q = new T.Quaternion(); this.e = new T.Euler(); this.p = new T.Vector3(); this.s = new T.Vector3();
    this.ball = many(new T.IcosahedronGeometry(1, 2), new T.MeshLambertMaterial({ color: '#ffffff' }), MAX); this.paper = many(new T.BoxGeometry(1, .06, .62), new T.MeshLambertMaterial({ color: '#ffffff' }), PAPER);
  }
  rnd() { this.n += 1; const v = Math.sin(this.n * 127.1) * 43758.5; return v - Math.floor(v); }
  add(p) { if (this.balls.length >= MAX) this.balls.shift(); this.balls.push({ t: 0, vx: 0, vy: 0, vz: 0, g: 0, drag: 5, color: '#ffffff', ...p }); }
  // Дальше все места в осях three: z к зрителю
  step(x, y, z, vx, vz, color, big) { const r = () => this.rnd() - .5, v = Math.hypot(vx, vz) || 1; for (let i = 0; i < (big ? 4 : 2); i++) this.add({ x: x - vx / v * .35 + r() * .36, y: y + .06, z: z - vz / v * .35 + r() * .36, vx: r() * 1.6 - vx * .1, vy: .6 + this.rnd() * .9, vz: r() * 1.6 - vz * .1, r: (big ? .09 : .07) + this.rnd() * .08, life: .24 + this.rnd() * .2, color }); }
  land(x, y, z, power, color) { const n = Math.round(6 + power * 12); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + this.rnd() * .4, v = 2.2 + power * 2.8; this.add({ x: x + Math.cos(a) * .42, y: y + .07, z: z + Math.sin(a) * .42, vx: Math.cos(a) * v, vy: .7 + this.rnd() * .8, vz: Math.sin(a) * v, r: .07 + power * .06 + this.rnd() * .05, life: .26 + this.rnd() * .18, color }); } }
  // Осколки: цвета того, кого ударили, и белые
  hit(x, y, z, color, n = 16) { for (let i = 0; i < (this.calm ? 6 : n); i++) { const a = this.rnd() * 6.283, v = 3 + this.rnd() * 5; this.add({ x, y: y + .6, z, vx: Math.cos(a) * v, vy: 2 + this.rnd() * 5, vz: Math.sin(a) * v, g: 18, drag: 1.2, r: .06 + this.rnd() * .06, life: .55, color: i % 2 ? color : '#ffffff' }); } }
  // Полоса пыли вдоль упавшей карты
  slam(x, y, z, half, color) { for (let i = 0; i < 16; i++) { const k = i / 15 * 2 - 1; this.add({ x: x + k * half, y: y + .08, z, vx: k * 2.4 + (this.rnd() - .5), vy: .8 + this.rnd() * 1.3, vz: -1.5 - this.rnd() * 2.5, r: .11 + this.rnd() * .1, life: .34 + this.rnd() * .24, color }); } }
  // Упал в бездну: столб брызг своего цвета
  splash(x, y, z, color) { for (let i = 0; i < 34; i++) { const a = this.rnd() * 6.283, v = this.rnd() * 2.6; this.add({ x, y, z, vx: Math.cos(a) * v, vy: 7 + this.rnd() * 7, vz: Math.sin(a) * v, g: 19, drag: .4, r: .1 + this.rnd() * .12, life: .95, color: i % 3 ? color : '#ffffff' }); } }
  // Вернулся: кольцо искр сходится к месту
  arrive(x, y, z, color) { for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; this.add({ x: x + Math.cos(a) * 1.5, y: y + .5 + this.rnd() * .4, z: z + Math.sin(a) * 1.5, vx: -Math.cos(a) * 5.5, vy: 0, vz: -Math.sin(a) * 5.5, drag: .8, r: .07 + this.rnd() * .05, life: .26, color: i % 2 ? color : '#ffffff' }); } }
  // Конфетти: хлопушка из точки
  confetti(x, y, z, side, n = 60) { for (let i = 0; i < (this.calm ? n / 3 : n); i++) { if (this.papers.length >= PAPER) this.papers.shift(); this.papers.push({ t: 0, life: 2.2 + this.rnd() * 1.2, x, y, z, vx: side * (3 + this.rnd() * 17) + (this.rnd() - .5) * 4, vy: 5 + this.rnd() * 8, vz: (this.rnd() - .6) * 8, r: .17 + this.rnd() * .13, a: this.rnd() * 6, w: 4 + this.rnd() * 9, low: y - 3.6, color: FUN[Math.floor(this.rnd() * FUN.length)] }); } }
  update(dt) {
    const { m, c, ball, paper } = this; this.balls = this.balls.filter(p => (p.t += dt) < p.life); this.papers = this.papers.filter(p => (p.t += dt) < p.life);
    this.balls.forEach((p, i) => {
      const e = Math.exp(-p.drag * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * (p.g ? 1 : e) - p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      const k = p.t / p.life, r = p.r * (k < .18 ? .45 + k / .18 * .55 : 1) * Math.sqrt(1 - k) * (p.g ? 1 : 1 + k * .7); ball.setMatrixAt(i, m.makeScale(r, r, r).setPosition(p.x, p.y, p.z)); ball.setColorAt(i, c.set(p.color));
    });
    this.papers.forEach((p, i) => {
      const e = Math.exp(-1.6 * dt); p.vx *= e; p.vz *= e; p.vy = Math.max(-2.4, p.vy - 13 * dt); p.x += p.vx * dt; p.y = Math.max(p.low, p.y + p.vy * dt); p.z += p.vz * dt; const spin = p.y > p.low ? p.t : 0, r = p.r * Math.min(1, (p.life - p.t) * 4);
      paper.setMatrixAt(i, m.compose(this.p.set(p.x, p.y, p.z), this.q.setFromEuler(this.e.set(spin * p.w, p.a, spin * p.w * .7)), this.s.set(r, r, r))); paper.setColorAt(i, c.set(p.color));
    });
    for (const [mesh, list] of [[ball, this.balls], [paper, this.papers]]) { mesh.count = list.length; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }
}
// Кольцо человека над пустотой: пол его не нарисует, поэтому висит пунктир. Лежит на 3 см ниже верха плит, поэтому виден только там, где пола нет
export function pitRing(scene) {
  const g = []; for (let i = 0; i < 10; i++) g.push(new T.RingGeometry(.5, .64, 5, 1, i * Math.PI / 5, Math.PI / 5 * .58)); const pos = g.flatMap(x => [...x.toNonIndexed().attributes.position.array]), geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.rotateX(-Math.PI / 2);
  return Array.from({ length: 4 }, () => { const m = new T.Mesh(geo, new T.MeshBasicMaterial({ transparent: true, opacity: .95, depthWrite: false })); m.visible = false; m.renderOrder = 4; scene.add(m); return m; });
}
// След: лента там, где тело только что было. Видно и скорость, и дугу прыжка
const LONG = 22, KEEP = .34;
export class Trail {
  constructor(scene) {
    this.list = []; this.geo = new T.BufferGeometry(); this.pos = new Float32Array(LONG * 6); this.col = new Float32Array(LONG * 8); const idx = []; for (let i = 0; i < LONG - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.geo.setAttribute('position', new T.BufferAttribute(this.pos, 3)); this.geo.setAttribute('color', new T.BufferAttribute(this.col, 4)); this.geo.setIndex(idx);
    this.mesh = new T.Mesh(this.geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; scene.add(this.mesh); this.c = new T.Color();
  }
  clear() { this.list.length = 0; }
  // k: сила 0…1, на полном ходу 1
  draw(x, y, z, color, k, dt) {
    const { list, pos, col, c } = this; if (dt) { for (const p of list) p.t += dt; while (list.length && list.at(-1).t > KEEP) list.pop(); if (!list.length || Math.hypot(x - list[0].x, z - list[0].z) > .16) list.unshift({ x, y, z, t: 0, k }); if (list.length > LONG - 1) list.length = LONG - 1; }
    const all = [{ x, y, z, t: 0, k }, ...list]; this.mesh.visible = all.length > 2; if (!this.mesh.visible) return; c.set(color);
    for (let i = 0; i < LONG; i++) {
      const p = all[Math.min(i, all.length - 1)], a = all[Math.max(0, Math.min(i, all.length - 1) - 1)], b = all[Math.min(all.length - 1, i + 1)], dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1, f = i < all.length ? 1 - p.t / KEEP : 0, w = .4 * (.2 + .8 * f), nx = -dz / l * w, nz = dx / l * w;
      pos.set([p.x + nx, p.y, p.z + nz, p.x - nx, p.y, p.z - nz], i * 6); const q = f * p.k * .7; col.set([c.r, c.g, c.b, q, c.r, c.g, c.b, q], i * 8);
    } this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
}
// Полоски скорости: бегут от точки схода к зрителю, только у левого и правого края, где пусто
export class Streaks {
  constructor(scene) {
    this.u = { k: { value: 0 }, way: { value: 0 }, wide: { value: 16 / 9 } }; this.k = 0; this.z = null;
    this.mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 v; uniform float k, way, wide;
        void main(){ vec2 p = vec2(v.x * wide, 3.75 - v.y); float a = p.x / p.y * 34., lane = floor(a), h = fract(sin(lane * 127.1) * 43758.5), r = length(p), q = fract(r * .42 - way * (.075 + h * .03) + h * 9.);
          float line = smoothstep(.5, .06, abs(fract(a) - .5) / (.1 + .16 * h)), dash = smoothstep(.62, .93, q) * smoothstep(1., .97, q), side = smoothstep(.62, .98, abs(v.x));
          gl_FragColor = vec4(.86, .82, 1., k * side * line * dash * step(.35, h) * .42); }` }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; scene.add(this.mesh);
  }
  // z: где камера вдоль трассы. Сила от её скорости, поэтому сбитый и стоящий полосок не видят
  draw(z, wide, dt) { if (dt) { const v = this.z === null ? 0 : (z - this.z) / dt, to = Math.max(0, Math.min(1, (v - 4) / 3)); this.k += (to - this.k) * (1 - Math.exp(-dt * 3)); this.u.way.value += Math.max(0, Math.min(12, v)) * dt; this.z = z; } this.u.k.value = this.k; this.u.wide.value = wide; this.mesh.visible = this.k > .02; }
}
