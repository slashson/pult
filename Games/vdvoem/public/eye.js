// Камера за спиной кубика. У каждого игрока своя. Поворот: yaw вокруг кубика, pitch наклон. Экрана здесь нет, рисует view.js.
import { FEEL, along, roadPoint } from './sim.js';
export const VIEW = {
  far: 10, near: 2.6,          // расстояние и ближе скольки не подъезжает
  pitch: .52, low: -.08, high: 1.3, // наклон в начале и границы: почти с пола и почти сверху
  above: 1,                    // смотрит чуть выше кубика
  help: 2.2, turn: 1.9, wait: .9, // сама поворачивает вдоль дороги: как охотно, не быстрее скольких радиан в секунду и через сколько секунд после пальца
};
const bend = a => Math.atan2(Math.sin(a), Math.cos(a)); // угол от -π до π
const ease = (dt, k) => 1 - Math.exp(-dt * k);

export class Eye {
  constructor(hero, yaw = 0) { this.reset(hero, yaw); }
  reset(o, yaw = Math.atan2(o.fx, o.fz)) { Object.assign(this, { yaw, pitch: VIEW.pitch, sy: yaw, sp: VIEW.pitch, x: o.x, y: o.y, z: o.z, far: VIEW.far, idle: 9, hold: null }); }
  // Палец вправо: смотрим правее. Палец вверх: смотрим выше
  turn(yaw, pitch) { this.yaw += yaw; this.pitch = Math.max(VIEW.low, Math.min(VIEW.high, this.pitch + pitch)); this.idle = 0; if (this.hold) this.hold.yaw += yaw; }
  // Куда бежать в мире, если на телефоне палец ушёл вправо на x и вверх на up
  // Камера повернулась сама, а палец лежит как лежал: кубик бежит, куда бежал. Повёл палец иначе: считаем уже от новой камеры
  world(x, up) {
    if (!x && !up) { this.hold = null; return { x: 0, z: 0 }; }
    const at = Math.atan2(x, up); if (!this.hold || Math.abs(bend(at - this.hold.at)) > .4) this.hold = { yaw: this.sy, at };
    const s = Math.sin(this.hold.yaw), c = Math.cos(this.hold.yaw); return { x: x * c + up * s, z: up * c - x * s };
  }
  step(level, o, stick, dt) {
    this.idle += dt;
    if (this.idle > VIEW.wait && Math.hypot(stick.x, stick.up) > .3 && Math.hypot(o.vx, o.vz) > 1) {
      const s = along(level, o), a = roadPoint(level, s + 1), b = roadPoint(level, s + 4), way = Math.atan2(b.x - a.x, b.z - a.z), go = Math.atan2(o.vx, o.vz);
      // Бежит назад: не спорим. Иначе смотрим туда, куда ведёт дорога
      if (Math.abs(bend(go - way)) < 1.9) this.yaw += Math.max(-VIEW.turn, Math.min(VIEW.turn, bend(way - this.yaw) * VIEW.help)) * dt;
    }
    this.sy += (this.yaw - this.sy) * ease(dt, 28); this.sp += (this.pitch - this.sp) * ease(dt, 28);
    this.x += (o.x - this.x) * ease(dt, 16); this.z += (o.z - this.z) * ease(dt, 16); this.y += (o.y - this.y) * ease(dt, o.vy < -FEEL.limit * .6 ? 14 : 7); // прыжок не трясёт экран, а падение камера догоняет
    // Стена за спиной: подъезжаем ближе сразу, отъезжаем плавно
    const free = this.#room(level); this.far = free < this.far ? free : this.far + (free - this.far) * ease(dt, 5);
  }
  get target() { return [this.x, this.y + VIEW.above, this.z]; }
  get back() { const c = Math.cos(this.sp); return [-Math.sin(this.sy) * c, Math.sin(this.sp), -Math.cos(this.sy) * c]; }
  get place() { const t = this.target, b = this.back; return t.map((v, i) => v + b[i] * this.far); }
  #room(level) {
    const t = this.target, b = this.back; let far = VIEW.far;
    for (const s of level.solids) {
      if (s.glass || s.broken || s.open) continue; let a = 0, z = far; const lo = [s.x0, s.y0, s.z0], hi = [s.x1, s.y1, s.z1], pad = .25;
      for (let i = 0; i < 3 && a <= z; i++) { if (Math.abs(b[i]) < 1e-6) { if (t[i] < lo[i] - pad || t[i] > hi[i] + pad) z = -1; continue; } const p = (lo[i] - pad - t[i]) / b[i], q = (hi[i] + pad - t[i]) / b[i]; a = Math.max(a, Math.min(p, q)); z = Math.min(z, Math.max(p, q)); }
      if (a <= z && a > 0) far = Math.min(far, a);
    } return Math.max(VIEW.near, far);
  }
}
