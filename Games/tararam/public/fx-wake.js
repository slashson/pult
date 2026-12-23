// Где мир уже проснулся: та же волна, что в шейдере, но в уме и грубой сеткой. По ней эффекты знают, где сейчас бежит кромка краски, а где ещё спят
import { within } from './scene-build.js';
const CELL = 64, PAD = 1200, REACH = 640, WAKE = .35, FAST = 1500, SLOW = 850;
export function createWake(scene) {
  let at = new Float32Array(1), hard = new Uint8Array(1), x0 = 0, y0 = 0, w = 1, h = 1, now = 0; const speed = e => SLOW + (FAST - SLOW) * Math.max(0, Math.min(1, (e - 1) / 2));
  const me = {
    level({ bounds: b, solids }) { x0 = b.x0 - PAD; y0 = b.y0 - PAD; w = Math.ceil((b.x1 - b.x0 + PAD * 2) / CELL); h = Math.ceil((b.y1 - b.y0 + PAD * 2) / CELL); at = new Float32Array(w * h).fill(1e9); now = 0;
      hard = new Uint8Array(w * h); for (const { pts } of solids) { let l = 1e9, r = -1e9, t = 1e9, d = -1e9; for (const [x, y] of pts) { l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); d = Math.max(d, y); } for (let j = Math.max(0, Math.floor((t - y0) / CELL)); j <= Math.min(h - 1, (d - y0) / CELL); j++) for (let i = Math.max(0, Math.floor((l - x0) / CELL)); i <= Math.min(w - 1, (r - x0) / CELL); i++) if (!hard[j * w + i] && within(pts, x0 + (i + .5) * CELL, y0 + (j + .5) * CELL)) hard[j * w + i] = 1; } },
    sleep() { at.fill(1e9); },
    tick(dt) { now += dt; },
    // Разбудить: и на экране, и здесь
    stir(x, y, r, power) {
      scene.wake(x, y, r, power); const far = Math.max(r, (power - WAKE) * REACH), i0 = Math.max(0, Math.floor((x - far - x0) / CELL)), i1 = Math.min(w - 1, Math.floor((x + far - x0) / CELL)), j0 = Math.max(0, Math.floor((y - far - y0) / CELL)), j1 = Math.min(h - 1, Math.floor((y + far - y0) / CELL)), v0 = speed(power);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = x0 + (i + .5) * CELL - x, dy = y0 + (j + .5) * CELL - y, d = Math.sqrt(dx * dx + dy * dy); if (d > far) continue; const t = now + Math.max(0, d - r * .9) * 2 / (v0 + speed(power - d / REACH)), k = j * w + i; if (t < at[k]) at[k] = t; }
    },
    // Сколько секунд место уже не спит, меньше нуля: спит
    since(x, y) { const i = Math.floor((x - x0) / CELL), j = Math.floor((y - y0) / CELL); return i < 0 || j < 0 || i >= w || j >= h ? -1 : Math.max(-1, now - at[j * w + i]); },
    // Насколько место в толще земли, 0..1, с мягким краем
    earth(x, y) { const u = (x - x0) / CELL - .5, v = (y - y0) / CELL - .5, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= w - 1 || j >= h - 1) return 0; const a = u - i, c = v - j, k = j * w + i; return (hard[k] * (1 - a) + hard[k + 1] * a) * (1 - c) + (hard[k + w] * (1 - a) + hard[k + w + 1] * a) * c; },
    // Клетки на экране, которые проснулись за этот шаг: fn(x, y, куда бежит краска). В толще земли пусто
    edge(dt, vx, vy, vw, vh, fn) {
      const i0 = Math.max(1, Math.floor((vx - vw - x0) / CELL)), i1 = Math.min(w - 2, Math.floor((vx + vw - x0) / CELL)), j0 = Math.max(1, Math.floor((vy - vh - y0) / CELL)), j1 = Math.min(h - 2, Math.floor((vy + vh - y0) / CELL)), from = now - dt;
      for (let j = j0; j <= j1; j++) for (let i = i0, k = j * w + i0; i <= i1; i++, k++) { const t = at[k]; if (t <= from || t > now || hard[k]) continue; const gx = Math.min(at[k + 1], t + 1) - Math.min(at[k - 1], t + 1), gy = Math.min(at[k + w], t + 1) - Math.min(at[k - w], t + 1); fn(x0 + (i + .5) * CELL, y0 + (j + .5) * CELL, Math.atan2(gy, gx)); }
    },
  };
  return me;
}
// Пол уровня: ближайший под точкой. Для брызг, которые должны упасть на землю, и волны от плюха
export function createFloor() {
  const BIN = 240; let bins = new Map();
  return {
    level(level) {
      bins = new Map(); const add = (p, q) => { if (q[0] - p[0] < 1 || Math.abs(q[1] - p[1]) > (q[0] - p[0]) * 1.7) return; for (let i = Math.floor(p[0] / BIN); i <= Math.floor(q[0] / BIN); i++) { if (!bins.has(i)) bins.set(i, []); bins.get(i).push([p[0], p[1], q[0], q[1]]); } };
      for (const s of level.solids) s.pts.forEach((p, i) => add(p, s.pts[(i + 1) % s.pts.length])); for (const l of level.ledges) for (let i = 1; i < l.pts.length; i++) add(l.pts[i - 1], l.pts[i]);
    },
    // y пола не выше чем на lift над точкой. Нет пола: Infinity
    at(x, y, lift = 40) { const list = bins.get(Math.floor(x / BIN)); let best = Infinity; if (list) for (let i = 0; i < list.length; i++) { const s = list[i]; if (x < s[0] || x > s[2]) continue; const f = s[1] + (s[3] - s[1]) * (x - s[0]) / (s[2] - s[0]); if (f >= y - lift && f < best) best = f; } return best; },
  };
}
