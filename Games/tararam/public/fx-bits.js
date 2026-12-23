// Частицы: 1500 мест, память выделена один раз. Каждый вид (KIND) знает, как лететь, расти и гаснуть
import { quad, pack } from './fx-draw.js';
export const MAX = 1500;

let seq = 7; // своя случайность: одинаковая от запуска к запуску
export const rnd = () => { seq = Math.imul(seq, 1664525) + 1013904223 | 0; return (seq >>> 0) / 4294967296; };
export const span = (a, b) => a + (b - a) * rnd();
export const pick = a => a[Math.floor(rnd() * a.length)];
export const reseed = n => { seq = n | 0; };

// lay: 0 за спиной героев, 1 на плане игры, 2 поверх. top: короткая вспышка, рядом с героями не гаснет, остальное в слоях 1 и 2 возле них тает. g тяготение, drag торможение, spin кружится, aim летит носом вперёд и тянется от скорости, flap порхает (во сколько раз сильно)
// s0 → s1 размер за жизнь, up за сколько вырастает, out за сколько исчезает, fade: гаснет, а не сжимается, add сияние, glow свечение, land: что с ним на земле (1 лепёшка, 2 подскок, 3 ложится, 4 отскакивает и летит дальше)
const kind = o => ({ lay: 2, g: 0, drag: 0, spin: 0, aim: 0, flap: 0, s0: 1, s1: 1, up: .04, out: .25, fade: 1, alpha: 1, add: 0, glow: 0, land: 0, wind: 0, blink: 0, root: 0, sq: 1, top: 0, flat: 0, ...o });
export const KIND = {
  drop: kind({ g: 1900, drag: .5, aim: 1, out: .18, fade: 0, glow: .35, land: 1 }),
  stain: kind({ flat: 1, lay: 1, s0: .7, s1: 1.15, up: .06, out: .5, glow: .3 }),
  rest: kind({ flat: 1, lay: 1, up: 0, out: .4, fade: 0, glow: .2 }),
  speck: kind({ g: 700, drag: 3.2, out: .3, fade: 0, glow: .5, spin: 1 }),
  puff: kind({ lay: 1, g: -90, drag: 4.2, s0: .45, s1: 1.25, up: .05, out: .32, spin: .5, alpha: .92, glow: .12 }),
  haze: kind({ lay: 2, g: -40, drag: 3, s0: .5, s1: 1.6, up: .06, out: .4, spin: .4, alpha: .5, glow: .1 }),
  chunk: kind({ g: 2100, drag: .4, spin: 6, out: .2, fade: 0, land: 2 }),
  blade: kind({ g: 700, drag: 2.2, spin: 7, flap: .6, out: .25, fade: 0 }),
  petal: kind({ g: 330, drag: 2.6, spin: 2.4, flap: 1, out: .5, fade: 0, glow: .25, wind: 1, land: 3 }),
  plume: kind({ land: 3, g: 230, drag: 2.4, spin: 1.1, flap: 1.3, out: .6, glow: .2, wind: 1 }),
  wool: kind({ land: 3, g: 620, drag: 2.1, spin: 2, out: .4, fade: 0, glow: .15, s0: .7, s1: 1.1 }),
  note: kind({ land: 4, g: -30, drag: 2.4, flap: .35, out: .3, fade: 0, glow: .55, up: .1 }),
  party: kind({ g: 420, drag: 2.3, flap: .8, spin: 1.6, out: .5, fade: 0, glow: .5, up: .05, land: 3 }),
  curl: kind({ land: 3, g: 360, drag: 2.5, flap: 1, spin: 2.6, out: .5, fade: 0, glow: .4 }),
  star: kind({ top: 1, drag: 3, s0: .3, s1: 1, up: .05, out: .22, spin: 1.2, fade: 0, add: 1, glow: 1.5, blink: 1 }),
  flash: kind({ top: 1, s0: .5, s1: 1.25, up: .01, out: .16, add: 1, glow: 1.3 }),
  glow: kind({ top: 1, s0: .6, s1: 1.3, up: .02, out: .3, add: 1, glow: 1 }),
  spark: kind({ g: 1300, drag: 1.2, aim: 1, out: .16, fade: 0, add: .6, glow: 1.7, land: 2 }),
  streak: kind({ lay: 1, drag: 3, aim: 1, out: .16, up: .03, add: .4, glow: 1.1, alpha: .85 }),
  splat: kind({ top: 1, s0: .55, s1: 1.12, up: .035, out: .15, fade: 0, glow: .55 }),
  puddle: kind({ flat: 1, lay: 1, s0: .5, s1: 1.25, up: .035, out: .22, fade: 0, glow: .5, sq: .3 }),
  bubble: kind({ g: -160, drag: 2.4, flap: .5, out: .08, up: .1, glow: .3 }),
  film: kind({ g: 500, drag: 2.8, spin: 6, out: .3, glow: .6, alpha: .9 }),
  tuft: kind({ flat: 1, lay: 1, root: 1, up: .1, out: .2, fade: 0 }),
  zed: kind({ g: -10, drag: .8, flap: .3, s0: .4, s1: 1.15, up: .25, out: .7, glow: .4, alpha: .85 }),
};


export function createBits(floor, wake) {
  const f = () => new Float32Array(MAX), P = { on: new Uint8Array(MAX), x: f(), y: f(), vx: f(), vy: f(), rot: f(), spin: f(), size: f(), age: f(), life: f(), floor: f(), ph: f(), r: f(), g: f(), b: f(), a: f(), flip: f(), lay: new Uint8Array(MAX), K: Array(MAX).fill(KIND.drop), art: Array(MAX).fill(null) };
  let next = 0, live = 0, stain = null, under = 0;
  const me = {
    P, get live() { return live; }, set stain(a) { stain = a; },
    get under() { return under; }, set under(v) { under = v; }, // 1: дальше всё рождается за спиной героев, кроме вспышек и лежачего; 2: и вспышки тоже
    clear() { P.on.fill(0); live = 0; },
    // Вернёт номер: потом можно подкрасить (tint) или задержать (wait)
    add(K, art, x, y, vx = 0, vy = 0, size = 1, life = 1) {
      let i = next; for (let n = 0; n < 40 && P.on[i]; n++) i = (i + 1) % MAX; next = (i + 1) % MAX; // занято: сорок шагов вперёд, потом самое старое место уступает
      P.on[i] = 1; P.lay[i] = under && !K.flat && (under > 1 || !K.top) ? 0 : K.lay; P.K[i] = K; P.art[i] = art; P.x[i] = x; P.y[i] = y; P.vx[i] = vx; P.vy[i] = vy; P.size[i] = size; P.life[i] = life; P.age[i] = 0; P.ph[i] = rnd() * 6.28; P.rot[i] = K.root ? 0 : K.flap && !K.spin ? span(-.3, .3) : rnd() * 6.28; P.spin[i] = K.spin * span(-1, 1); P.r[i] = P.g[i] = P.b[i] = P.a[i] = 1; P.flip[i] = rnd() < .5 ? -1 : 1;
      P.floor[i] = K.land ? floor.at(x + vx * .3, y, 60) : 1e9; return i;
    },
    tint(i, c, a = 1) { P.r[i] = c[0]; P.g[i] = c[1]; P.b[i] = c[2]; P.a[i] = a; return i; },
    wait(i, s) { P.age[i] = -s; return i; },
    turn(i, rot, spin = 0) { P.rot[i] = rot; P.spin[i] = spin; return i; },
    update(dt, wind) {
      live = 0; const { on, x, y, vx, vy, rot, spin, size, age, life, ph } = P;
      for (let i = 0; i < MAX; i++) {
        if (!on[i]) continue; live++; const t = age[i] += dt; if (t < 0) continue; if (t >= life[i]) { on[i] = 0; continue; } const K = P.K[i];
        if (K.root) continue; if (K === KIND.zed && wake.since(x[i], y[i]) > 0) life[i] = Math.min(life[i], t + .25); const k = 1 / (1 + K.drag * dt); vy[i] = (vy[i] + K.g * dt) * k; vx[i] = (vx[i] + K.wind * wind * dt) * k; let dx = vx[i], dy = vy[i];
        if (K.flap) { ph[i] += dt * 5; const q = Math.sin(ph[i]) * K.flap; dx += q * 70; dy += Math.cos(ph[i] * 2) * K.flap * 22; rot[i] += (spin[i] + q * 1.2) * dt; } else rot[i] += spin[i] * dt;
        x[i] += dx * dt; y[i] += dy * dt;
        if (K.land && y[i] > P.floor[i] && vy[i] > 0) {
          const real = floor.at(x[i], y[i] - 90, 0); if (real > y[i] + 4) { P.floor[i] = real === Infinity ? 1e9 : real; continue; } P.floor[i] = real; // до этого пол был прикинут, теперь точно
          if (K.land === 1) { P.K[i] = KIND.stain; P.lay[i] = 1; age[i] = 0; life[i] = span(.35, .7); y[i] = P.floor[i] + 3; vx[i] = vy[i] = rot[i] = spin[i] = 0; P.flip[i] *= .9; if (stain) P.art[i] = stain(P.art[i]); P.ph[i] = 99; } // капля расплылась лепёшкой
          else if (K.land === 4) { y[i] = P.floor[i]; vy[i] *= -.7; }
          else if (K.land === 2) { y[i] = P.floor[i]; vy[i] *= -.38; vx[i] *= .6; spin[i] *= .5; if (vy[i] > -60) life[i] = Math.min(life[i], t + .25); }
          else { y[i] = P.floor[i]; vx[i] = vy[i] = 0; spin[i] = 0; P.K[i] = KIND.rest; P.lay[i] = 1; life[i] = Math.min(.9, life[i] - t + .3); age[i] = 0; }
        }
      }
    },
    draw(b, lay, view, near) {
      const { on, x, y, vx, vy, rot, size, age, life, ph } = P, x0 = view[0] - view[2] - 140, x1 = view[0] + view[2] + 140, y0 = view[1] - view[3] - 140, y1 = view[1] + view[3] + 140;
      for (let i = 0; i < MAX; i++) {
        if (!on[i] || age[i] < 0) continue; if (P.lay[i] !== lay) continue; const K = P.K[i], X = x[i], Y = y[i]; if (X < x0 || X > x1 || Y < y0 || Y > y1) continue; const clear = lay && !K.top ? near(X, Y) : 1; if (clear < .02) continue;
        const t = age[i], L = life[i], k = t / L, grow = K.up > t ? t / K.up : 1, end = L - t < K.out ? (L - t) / K.out : 1, e = 1 - (1 - k) * (1 - k); let s = size[i] * (K.s0 + (K.s1 - K.s0) * e) * (K.root ? 1 : .35 + .65 * grow) * (K.fade ? 1 : Math.sqrt(end)), a = clear * P.a[i] * K.alpha * (K.fade ? end : 1), sx = s * P.flip[i], sy = s, q = rot[i];
        if (K.aim) { const v = Math.hypot(vx[i], vy[i]); q = Math.atan2(vy[i], vx[i]); sx = s * (.75 + Math.min(1.5, v / 900)); sy = s * (1 - Math.min(.35, v / 4000)); }
        else if (K.root) sy = s * Math.sin(Math.PI * Math.min(1, k * 1.02)) * (1 + .2 * Math.sin(k * 9)); // трава: поднялась и легла
        else if (K === KIND.stain) { if (ph[i] === 99) sy = s * .34; }
        else if (K.flap > .5) sy = s * (.35 + .65 * Math.abs(Math.cos(ph[i] * 1.3))) * (Math.cos(ph[i] * 1.3) < 0 ? -1 : 1); // лепесток переворачивается
        if (K.sq < 1) { q = 0; sy = s * K.sq; }
        if (K.blink) s = sx = sy = s * (.75 + .25 * Math.sin(t * 40 + ph[i]));
        quad(b, P.art[i], X, Y, q, sx, sy, pack(P.r[i], P.g[i], P.b[i], a, K.add), K.glow);
      }
    },
  };
  return me;
}
