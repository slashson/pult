// Клетка для пойманного крота: падает сверху, когда бригада победила.
import { T, TAU, clamp, smooth, part, group, mood } from './model.js';

const IRON = 0x8f95a6, DARK = 0x343844, STEEL = { shine: .3, metal: .85, glow: .06 }, R = .78, TALL = 2.15, FALL = .42; // радиус, высота, секунд в полёте
export function cage(scene) {
  const g = group(scene), bars = part(p => {
    for (const [y, k] of [[.05, .06], [.66, .035], [TALL, .055]]) p.hoop(DARK, [0, y, 0], R, k, [Math.PI / 2, 0, 0], STEEL);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, x = Math.cos(a) * R, z = Math.sin(a) * R; p.rod(IRON, [x, 0, z], [x, TALL, z], .034, STEEL, 8); p.rod(IRON, [x, TALL, z], [x * .12, TALL + .5, z * .12], .03, STEEL, 8); }
    p.hoop(DARK, [0, TALL + .62, 0], .12, .035, undefined, STEEL); p.rod(DARK, [0, TALL + .74, 0], [0, 9, 0], .03, STEEL, 6);
  }); g.add(bars); g.visible = false;
  return {
    // t: сколько секунд назад её отпустили. Вернёт true в тот кадр, когда она стукнулась о мост
    drop(x, z, t) {
      g.visible = t > 0; if (!g.visible) return; const { calm } = mood, before = g.position.y, u = clamp(t / FALL), hop = !calm && t > FALL && t < FALL + .34 ? Math.sin((t - FALL) / .34 * Math.PI) * .16 : 0;
      const y = calm ? 7 * (1 - smooth(t / 1.1)) : 7 * (1 - u * u) + hop; g.position.set(x, y, z); return before > .001 && y <= .001;
    },
    hide() { g.visible = false; g.position.y = 7; },
  };
}
