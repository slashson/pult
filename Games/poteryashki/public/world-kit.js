// Мелочи для миров: случайность от координат, цвет, градиенты, запасные холсты

export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, k) => a + (b - a) * k;

export function hash(a, b = 0, c = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647 - 1640531527);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export function seedOf(text) { let h = 7; for (const s of String(text ?? '')) h = (h * 31 + s.charCodeAt(0)) | 0; return h; }
export function dice(a, b = 0, c = 0) { // последовательность: r() 0..1, r(от, до), r.pick(список)
  let n = 0;
  const r = (from = 0, to = 1) => from + (to - from) * hash(a + 1013 * ++n, b, c);
  r.pick = list => list[Math.floor(r() * list.length)];
  return r;
}

const parsed = new Map();
export function rgb(hex) {
  let v = parsed.get(hex);
  if (!v) { const n = parseInt(hex.slice(1), 16); parsed.set(hex, v = [n >> 16, n >> 8 & 255, n & 255]); }
  return v;
}
const toHex = v => '#' + v.map(n => Math.round(clamp(n, 0, 255)).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return toHex([0, 1, 2].map(i => lerp(p[i], q[i], k))); };
export const tint = (a, b) => { const p = rgb(a), q = rgb(b); return toHex([0, 1, 2].map(i => p[i] * q[i] / 255)); };
export const alpha = (hex, a) => { const v = rgb(hex); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; };

// Краска слоя: свет ночи поверх родного цвета и дымка расстояния. c('#fff') или c('#fff', .5)
// keep: насколько тёплые цвета держатся против дымки, иначе в бирюзе они сереют
export function painter(light, haze, k, keep = 0) {
  const seen = new Map();
  return (hex, a = 1) => {
    let v = seen.get(hex);
    if (!v) { const [r, , b] = rgb(hex), warm = keep && r > b + 40; seen.set(hex, v = mix(tint(hex, warm ? mix(light, '#ffe6cc', .7) : light), haze, warm ? k * (1 - keep) : k)); }
    return a === 1 ? v : alpha(v, a);
  };
}

export function lin(g, x0, y0, x1, y1, ...stops) {
  const f = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => Array.isArray(s) ? f.addColorStop(s[0], s[1]) : f.addColorStop(i / (stops.length - 1), s));
  return f;
}
export function rad(g, x, y, r, ...stops) {
  const f = g.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach((s, i) => Array.isArray(s) ? f.addColorStop(s[0], s[1]) : f.addColorStop(i / (stops.length - 1), s));
  return f;
}
export function glow(g, x, y, r, hex, a = 1) {
  g.fillStyle = rad(g, x, y, r, [0, alpha(hex, a)], [.25, alpha(hex, a * .55)], [.55, alpha(hex, a * .18)], [1, alpha(hex, 0)]);
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
export function box(g, x, y, w, h, r, fill) { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } }
export function ball(g, x, y, rx, ry, fill) { g.beginPath(); g.ellipse(x, y, Math.abs(rx), Math.abs(ry), 0, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } }
export function line(g, color, width, ...p) {
  g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
export function shape(g, fill, d) { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } return p; }

export function sheet(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }

// Лента фона. Собственные координаты: x от 0, y=1080 это низ экрана, когда камера стоит на дне уровня.
// Куски рисуются, когда нужны; соседние готовятся заранее, по одному за кадр. Сменился рассвет: новый оттенок
// готовится для всего видимого и слой переключается целиком, поэтому стыков между кусками не бывает.
export function createStrip({ p, pv = p, res = 1, paint }, { width, lift }) {
  const W = 900, top = -Math.ceil(lift * pv) - 60, bottom = 1140, length = width * p + 2800;
  let now = null, next = null;
  const fresh = (k, dawn) => ({ k, dawn, parts: new Map() });
  function build(set, i) {
    const { k, dawn } = set, c = sheet(Math.round((i + 1) * W * k) - Math.round(i * W * k), (bottom - top) * k), g = c.getContext('2d');
    g.setTransform(k, 0, 0, k, -Math.round(i * W * k), -top * k);
    paint(g, { x0: i * W, x1: (i + 1) * W, top, bottom, length, dawn });
    set.parts.set(i, c); return c;
  }
  return {
    draw(ctx, cam, dawn, job) {
      const m = ctx.getTransform(), s = m.a, k = Math.min(s, 1.5) * res, ox = cam.x * p, dy = -(cam.y - lift) * pv;
      const from = Math.floor(ox / W), to = Math.floor((ox + cam.w) / W), base = Math.round(m.e - ox * s), y = Math.round(m.f + (top + dy) * s), h = Math.round((bottom - top) * s);
      if (now?.k !== k) { now = fresh(k, dawn); next = null; }
      if (!next && Math.abs(now.dawn - dawn) > .05) next = fresh(k, dawn);
      const missing = set => { for (let i = from; i <= to; i++) if (!set.parts.has(i)) return i; return null; };
      if (next && missing(next) === null) { now = next; next = null; }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = from; i <= to; i++) { const x = base + Math.round(i * W * s); ctx.drawImage(now.parts.get(i) ?? build(now, i), x, y, base + Math.round((i + 1) * W * s) - x, h); }
      ctx.restore();
      if (job.free) {
        const i = next ? missing(next) : [to + 1, from - 1].find(n => n >= 0 && n * W < length && !now.parts.has(n)) ?? null;
        if (i !== null) { job.free = false; build(next ?? now, i); }
      }
      for (const set of [now, next]) if (set) for (const i of set.parts.keys()) if (i < from - 2 || i > to + 2) set.parts.delete(i);
    },
  };
}

// Расставляет предметы вдоль ленты: каждый вид по очереди, порядок и промежутки от зерна
// first: без этих предметов тема не тема, они встают вторым и третьим
export function lineup(items, length, seed, gap = [80, 260], first = []) {
  const out = [], r = dice(seed, 77); let x = r(-250, 60), bag = [];
  while (x < length) {
    if (!bag.length) { bag = [...items]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } if (out.length && bag.length > 1 && bag.at(-1) === out.at(-1).item) bag.unshift(bag.pop());
      if (!out.length) first.forEach((item, i) => { const a = bag.indexOf(item), b = bag.length - 2 - i; [bag[a], bag[b]] = [bag[b], bag[a]]; }); }
    const item = bag.pop(), w = item.w;
    out.push({ item, x: x + w / 2, seed: Math.floor(r() * 1e6), flip: item.flip && r() > .5 });
    x += w + r(gap[0], gap[1]);
  }
  return out;
}
export function putAll(g, list, area, y, c) {
  for (const { item, x, seed, flip } of list) {
    const half = item.w / 2 + (item.over ?? 60);
    if (x + half < area.x0 || x - half > area.x1) continue;
    g.save(); g.translate(x, typeof y === 'function' ? y(x) : y); if (flip) g.scale(-1, 1);
    item.draw(g, c, dice(seed), area); g.restore();
  }
}
