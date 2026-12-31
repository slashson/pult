// Что из живого для камеры стена. Огромное полотенце заслоняет полэкрана, как коробка, поэтому и камера с ним обходится как с коробкой: проходит вперёд, к деду. Столб у самого объектива тоже прячет деда целиком.
// Обычного белья здесь нет нарочно: камера смотрит поверх него, а деда за ним видно тенью на ткани. С ним она только дёргалась бы.
// Отдаёт ящики в осях игры (z ВНУТРЬ): q, p, e, как у вещей, и soft: ткань сама налетает на камеру, та проходит её плавно (eye.js). men: за кем эта камера.

const { min, max, abs, hypot } = Math;
export const WALL = {
  wide: 4,           // ткань уже этого камера не замечает
  from: 4, to: 3.2,  // дед отошёл от ткани дальше from: камера проходит к нему вперёд. Подошёл ближе to: ткань снова не стена, иначе камера упёрлась бы ему в затылок. Рядом с тканью он виден на ней тенью
  thin: .07,         // полтолщины
  wild: .75,         // ткань так сильно выгнуло: стены нет
  body: .7,          // ширина деда. Столб прячет его целиком, только если стоит близко к камере
  arm: 11, near: 5,  // на таком расстоянии камера, и ближе near к деду она из-за столба не подъезжает
  far: 16,           // дальше этого от деда не считаем
};

// sheets: [{ S, t }] вещь t на верёвке S. posts: столбы из solids, на которых всё это висит. clock: сколько времени прошло
export function makeWalls(sheets, posts, clock) {
  const list = sheets.filter(({ t }) => t.w > WALL.wide).map(({ S, t }) => { const { ux, uz } = S.rope, a = Math.atan2(uz, ux) / 2; return { S, t, ux, uz, q: { x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }, on: new WeakMap(), time: -1, box: null }; });
  const poles = posts.map(({ x0, x1, y0, y1, z0, z1 }) => ({ x0, x1, y0, y1, z0, z1, soft: true, off: max(WALL.near, WALL.arm * (1 - max(x1 - x0, z1 - z0) / WALL.body)) }));
  // Где вещь сейчас: середина, края вдоль верёвки и по высоте, и насколько её выгнуло
  function measure(c) {
    const now = clock(); if (c.time === now) return c.box; c.time = now; const { S, t, ux, uz } = c, { v } = S; if (t.loose || t.back || !S.live) return c.box = null;
    let a0 = 1e9, a1 = -1e9, y0 = 1e9, y1 = -1e9, w = 0, n = 0, bend = 0; for (let i = t.first; i < t.last; i++) { const j = i * 3, a = v[j] * ux + v[j + 2] * uz, y = v[j + 1]; a0 = min(a0, a); a1 = max(a1, a); y0 = min(y0, y); y1 = max(y1, y); w += v[j + 2] * ux - v[j] * uz; n++; }
    w /= n; for (let i = t.first; i < t.last; i++) bend += abs(v[i * 3 + 2] * ux - v[i * 3] * uz - w) / n; if (bend > WALL.wild) return c.box = null;
    const a = (a0 + a1) / 2, e = [(a1 - a0) / 2, (y1 - y0) / 2, max(WALL.thin, min(.3, bend))], p = { x: a * ux - w * uz, y: (y0 + y1) / 2, z: -(a * uz + w * ux) }, fx = abs(ux) * e[0] + abs(uz) * e[2], fz = abs(uz) * e[0] + abs(ux) * e[2];
    return c.box = { x0: p.x - fx, x1: p.x + fx, y0, y1, z0: p.z - fz, z1: p.z + fz, q: c.q, e, p, soft: true, a, w };
  }
  const away = (c, o, b) => hypot(max(0, abs(o.x * c.ux - o.z * c.uz - b.a) - b.e[0]), max(0, abs(-o.z * c.ux - o.x * c.uz - b.w) - b.e[2]), max(0, b.y0 - o.y - 1.1, o.y - b.y1));
  return function walls(men) {
    const out = poles.filter(b => men.every(o => { const d = hypot(o.x - (b.x0 + b.x1) / 2, o.z - (b.z0 + b.z1) / 2); return d > b.off && d < WALL.far; }));
    for (const c of list) { if (men.some(o => hypot(o.x - c.S.mid[0], -o.z - c.S.mid[2]) > c.S.reach + WALL.far)) continue; const b = measure(c); let ok = !!b; for (const o of men) { const on = !!b && away(c, o, b) > (c.on.get(o) ? WALL.to : WALL.from); c.on.set(o, on); ok &&= on; } if (ok) out.push(b); }
    return out;
  };
}
