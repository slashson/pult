// Бьёт вниз по плёнке: камера не ныряет в коробку вслед за дедом, а на секунду встаёт над окном, и видно, как плёнка лопается, рвётся до углов и обвисает. Дальше ведёт обычная камера (eye.js). Это взгляд поверх неё, как у бутылки колы: поле peek.
import { free } from './eye.js';
const { sin, cos, abs, hypot, min, max } = Math, mix = (a, b, t) => a + (b - a) * t, soft = t => (t = min(1, max(0, t))) * t * (3 - 2 * t);
export const GLANCE = { near: [6.3, .98], back: [7.4, 1.17], slow: .9, punch: 16, calm: 6, man: .32, stay: 1.1, least: .5, out: .65, gone: .45, most: 16, far: 14 }; // near: к удару подлетает на столько клеток от окна и под таким наклоном, back: за slow секунд отплывает сюда, чтобы было видно и деда на дне. punch, calm: как быстро летит к удару и после. man: насколько смотрит на деда, а не на окно. stay, out: сколько стоит и за сколько возвращается. least, gone: столько показывает всегда, а дальше стоит ему пойти, и камера возвращается быстрее, чтобы его не закрыла крышка. most: быстрее не начинает. far: дед дальше этого от окна (стрелка на другой уровень, возрождение), значит, уже не здесь, и взгляд гаснет сразу
const looks = new WeakMap(), was = new WeakMap(), topOf = t => t.home.y + t.size[1] / 2;
// Плёнка, которую он сейчас пробьёт (уже летит вниз над её окном) или только что пробил
const target = (level, o) => level.things?.list.find(t => t.film && (t.broken ? t.broken.by === o && t.broken.age < .1 && !t.broken.call && hypot(o.x - t.home.x, o.y - topOf(t), o.z - t.home.z) < GLANCE.far : o.slam && !o.ground && t.body && o.y > topOf(t) - .1 && o.y < topOf(t) + 8 && abs(o.x - t.home.x) < t.size[0] / 2 && abs(o.z - t.home.z) < t.size[2] / 2));
let clock = 0;
// Раз в кадр для каждого, кто смотрит: o его дед, eye его камера, hand палец на камере. Отдаёт { k, cam, look } или null
export function glance(level, o, eye, hand, dt) {
  let q = looks.get(eye); if (!dt) return q?.o === o ? q : null; clock += dt;
  // Камера уже у другого деда, дед уже на другом уровне или взгляд давно не звали: не досматривает
  if (q && (q.o !== o || clock - q.at > .3 || hypot(o.x - q.t.home.x, o.y - q.top, o.z - q.t.home.z) > GLANCE.far)) { looks.delete(eye); was.delete(eye); q = null; }
  if (!q) {
    const now = [...eye.place, ...eye.target], old = was.get(eye) ?? now; was.set(eye, now); const t = !hand && !o.dead && target(level, o); if (!t) return null;
    const v = now.map((a, i) => (a - old[i]) / dt), slow = min(1, GLANCE.most / (hypot(v[0], v[1], v[2]) || 1)), top = topOf(t), walls = level.solids.concat(level.things.bulky ?? []), from = ([far, tilt]) => { const d = [-sin(eye.yaw) * cos(tilt), sin(tilt), -cos(eye.yaw) * cos(tilt)], k = max(3, free(walls, t.home.x, top + .4, t.home.z, ...d, far) - .3); return [t.home.x + d[0] * k, top + d[1] * k, t.home.z + d[2] * k]; };
    looks.set(eye, q = { o, t, at: clock, k: 1, age: 0, off: 0, x: now, v: v.map((a, i) => a * (i < 3 ? slow : min(1, slow * 1.5))), top, near: from(GLANCE.near), back: from(GLANCE.back), cam: now.slice(0, 3), look: now.slice(3) });
  }
  const { t } = q, { x, z } = t.home, b = t.broken; q.at = clock; if (b) q.age += dt; if (b && (abs(o.x - x) > t.size[0] / 2 || abs(o.z - z) > t.size[2] / 2 || q.age > GLANCE.least && o.ground && hypot(o.vx, o.vz) > 1.5)) q.goes = true; if (hand || o.dead || q.goes || (b ? b.call : !o.slam) || q.age > GLANCE.stay) q.off = max(q.off, 1e-6);
  if (q.off) { q.off += dt / (q.goes ? GLANCE.gone : GLANCE.out); if (q.off >= 1) { looks.delete(eye); was.delete(eye); return null; } } q.k = soft(1 - q.off);
  // Пружина без качания: подхватывает ту скорость, с которой летела камера, и плавно уводит к окну
  const n = GLANCE.man, e = soft(q.age / GLANCE.slow), goal = [...q.near.map((v, i) => mix(v, q.back[i], e)), x + (o.x - x) * n, q.top - .5 + (min(o.y, q.top) + .5 - q.top) * n, z + (o.z - z) * n], w = mix(GLANCE.punch, GLANCE.calm, soft((q.age - .1) / .3)), steps = max(1, Math.ceil(dt * 240)), h = dt / steps; for (let i = 0; i < steps; i++) for (let c = 0; c < 6; c++) { q.v[c] += ((goal[c] - q.x[c]) * w * w - 2 * w * q.v[c]) * h; q.x[c] += q.v[c] * h; }
  q.cam = q.x.slice(0, 3); q.look = q.x.slice(3); return q;
}
