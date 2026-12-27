// Колода: 45 карт, у каждой своё место, поворот и изгиб. Движение это «откуда сейчас, туда-то, за столько-то секунд».
import { Card, T, THICK } from './card.js';

export const COUNT = 45, WALL = 12, SPY = 12, HAND = 13;       // 0…11 места раунда, 12 карта шпиона, 13…20 карты игроков, остальные просто колода
const TAU = Math.PI * 2, STEP = THICK * 1.12, V = (x, y, z) => new T.Vector3(x, y, z), Q = (x, y, z, order = 'YXZ') => new T.Quaternion().setFromEuler(new T.Euler(x, y, z, order));
const FLAT = Q(-Math.PI / 2, 0, 0);
export const EASE = {
  soft: k => k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, out: k => 1 - (1 - k) ** 3.4, in: k => k ** 2.6, line: k => k, slam: k => k ** 3.2,
  back: k => 1 + 2.3 * (k - 1) ** 3 + 1.3 * (k - 1) ** 2,
};
const near = (a, b) => b + Math.atan2(Math.sin(a - b), Math.cos(a - b)); // тот же поворот, но ближайший к b

const PLAIN = { t: .8, wait: 0, ease: 'soft', arc: 0, turns: 0, roll: 0, kick: 0, side: 0, lift: 0 };
export class Actor {
  constructor(i, look) { this.i = i; this.card = new Card(look); this.mesh = this.card.mesh; this.pos = V(0, 0, 0); this.base = FLAT.clone(); this.flip = Math.PI; this.size = 1; this.bend = 0; this.twist = 0; this.halo = new T.Color(0, 0, 0); this.haloTo = new T.Color(0, 0, 0); this.rank = i; this.hop = 0; this.fall = 0; this.shake = 0; this.move = null; this.queue = []; this.wild = Math.sin(i * 91.7) * .5 + .5; }
  // to: { p, b, f, s, bend, twist } или функция от времени, тогда карта держится за неё и дальше. arc: взлёт дугой. turns: лишние обороты. roll: обороты в плоскости карты, лицо при них не видно. kick: изгиб в пути. side и lift: крюк вбок и к камере
  go(to, o) { this.queue = [{ ...PLAIN, ...o, to, cut: true }]; return this; }
  then(to, o) { this.queue.push({ ...PLAIN, ...o, to }); return this; }
  glow(color, power = 1) { if (color) this.haloTo.set(color).multiplyScalar(power); else this.haloTo.setRGB(0, 0, 0); return this; }
  get busy() { return this.queue.length > 0 || !!this.move && this.move.k < 1; }
  update(dt, time) {
    for (let guard = 0; guard < 4 && this.queue.length; guard++) {
      const q = this.queue[0]; if (!q.cut && this.move && this.move.k < 1) break;
      q.wait -= dt; if (q.wait > 0) break; this.queue.shift(); const to = typeof q.to === 'function' ? q.to(time) : q.to;
      this.move = { ...q, k: 0, from: { p: this.pos.clone(), b: this.base.clone(), f: near(this.flip, to.f ?? 0), s: this.size, bend: this.bend, twist: this.twist } }; break;
    }
    const m = this.move;
    if (m) {
      const was = m.k; m.k = Math.min(1, m.k + dt / Math.max(.001, m.t)); const e = EASE[m.ease](m.k), to = typeof m.to === 'function' ? m.to(time) : m.to, { from } = m, hill = Math.sin(Math.PI * Math.min(1, Math.max(0, e)));
      this.pos.lerpVectors(from.p, to.p, e); this.pos.y += m.arc * hill; this.pos.x += m.side * hill; this.pos.z += m.lift * hill; this.base.slerpQuaternions(from.b, to.b, Math.min(1, Math.max(0, e))); this.flip = from.f + ((to.f ?? 0) + TAU * m.turns - from.f) * e; this.size = from.s + ((to.s ?? 1) - from.s) * e; this.bend = from.bend + ((to.bend ?? 0) - from.bend) * e + m.kick * Math.sin(Math.PI * m.k); this.twist = from.twist + ((to.twist ?? 0) - from.twist) * e; this.spin = m.roll * TAU * (1 - e);
      if (was < 1 && m.k >= 1) { if (typeof m.to !== 'function') this.flip = to.f ?? 0; m.turns = m.roll = 0; from.f = to.f ?? 0; m.done?.(this); }
    }
    this.fall += (-this.hop * 60 - this.fall * 5) * dt; this.hop += this.fall * dt; this.halo.lerp(this.haloTo, 1 - 2 ** (-dt / .12));
    const { mesh, card: { u } } = this; mesh.position.copy(this.pos); mesh.position.y += this.hop; mesh.quaternion.copy(this.base).multiply(TURN.setFromAxisAngle(UP, this.flip + this.hop * 2)); if (this.spin) mesh.rotateZ(this.spin); mesh.scale.setScalar(this.size);
    if (this.shake) { mesh.position.x += Math.sin(time * 71 + this.i) * .018 * this.shake; mesh.position.y += Math.sin(time * 83 + 2) * .014 * this.shake; mesh.rotateZ(Math.sin(time * 57) * .03 * this.shake); }
    u.uBend.value = this.bend + this.hop * .4; u.uTwist.value = this.twist; u.uHalo.value.copy(this.halo); u.uTime.value = time;
  }
}
const UP = V(0, 1, 0), TURN = new T.Quaternion();

/* ---------- где карта может быть ---------- */
export const DECK = V(0, .02, .35);
export const places = {
  // Стопка на столе, рубашкой вверх
  stack: (rank, at = DECK) => ({ p: V(at.x + Math.sin(rank * 12.9) * .006, at.y + rank * STEP, at.z + Math.cos(rank * 7.3) * .006), b: Q(-Math.PI / 2, 0, Math.sin(rank * 5.1) * .018), f: Math.PI }),
  // Половина колоды перед тем, как её вложат во вторую
  half: (rank, side) => ({ p: V(DECK.x + side * .74, .16 + rank * STEP * 1.05, DECK.z), b: Q(-Math.PI / 2, side * .2, side * -.08), f: Math.PI, bend: 0, twist: 0 }),
  // Стена из двенадцати мест: два ряда по шесть, чуть дугой. big: крупно, на весь экран, пока табличек игроков нет
  wall: (k, big) => time => { const c = k % 6 - 2.5, r = Math.floor(k / 6), s = big ? 1.13 : 1; return { s, p: V(c * (big ? 1.46 : 1.31), (big ? 2.7 : 3.31) - r * 1.52 * s + Math.sin(time * .9 + k * 1.7) * .018, .04 * c * c - .05), b: Q(Math.sin(time * .7 + k) * .035 - .02, -c * .045 + Math.sin(time * .5 + k * 2.1) * .07, Math.sin(time * .6 + k * 1.3) * .008), f: 0, bend: Math.sin(time * .8 + k) * .03 }; },
};
// Вихрь: три кольца, крутятся в разные стороны. spin это общий поворот, wide расширяет кольца и отодвигает их назад
export const whirl = { turn: 0, wide: 0, speed: 1 };
places.whirl = i => time => {
  const ring = i % 3, k = Math.floor(i / 3), a = k / 15 * TAU + ring * .7 + whirl.turn * (ring % 2 ? -1 : 1) * (1 + ring * .12), R = 2.75 + ring * .28 + whirl.wide * 2.1;
  return { p: V(Math.sin(a) * R, .95 + ring * 1.1 + Math.sin(a * 2 + time * .8 + ring) * .16 + whirl.wide * .25, Math.cos(a) * R * (.86 - whirl.wide * .4) - .35 - whirl.wide * 3), b: Q(.12, a, .16 * (ring - 1)), f: time * 1.1 + k * .9 + ring, bend: .22, s: .9 };
};
export { FLAT, Q, V };
