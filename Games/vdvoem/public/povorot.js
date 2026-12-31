// Неподвижный ящик, повёрнутый вокруг вертикали: криво поставленная коробка, книга, самовар. Вся его геометрия здесь, остальные файлы только спрашивают.
// У ровного ящика есть x0…z1 и y0, y1. У повёрнутого ещё:
//   turn { x, z, a }: точка, вокруг которой повернули, и угол в радианах. Больше нуля это по часовой, если смотреть сверху, как turn у вещей. c и n: косинус и синус, чтобы не считать их каждый раз
//   flat { x0, x1, z0, z1 }: как он стоял бы ровно. А x0…z1 у него охват: кому хватает грубо, может про поворот не знать
//   p, q, e: середина, поворот и половины сторон для лучей и движка
const { abs, cos, sin } = Math;

// Поворачивает ящик на месте и отдаёт его же. x, z: вокруг чего, без них вокруг своей середины. Позвали ещё раз: считает от flat, углы не складываются
export function turnBox(s, a = s.turn?.a ?? 0, x = s.turn?.x, z = s.turn?.z) {
  const f = s.flat ?? { x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1 }, mx = (f.x0 + f.x1) / 2, mz = (f.z0 + f.z1) / 2, px = x ?? mx, pz = z ?? mz; if (abs(a) < 1e-6) { for (const k of ['flat', 'turn', 'p', 'q', 'e']) delete s[k]; return Object.assign(s, f); }
  const c = cos(a), n = sin(a), w = (f.x1 - f.x0) / 2, d = (f.z1 - f.z0) / 2, X = px + (mx - px) * c + (mz - pz) * n, Z = pz - (mx - px) * n + (mz - pz) * c, W = abs(c) * w + abs(n) * d, D = abs(n) * w + abs(c) * d;
  return Object.assign(s, { flat: f, turn: { x: px, z: pz, a, c, n }, x0: X - W, x1: X + W, z0: Z - D, z1: Z + D, p: { x: X, y: (s.y0 + s.y1) / 2, z: Z }, q: { x: 0, y: sin(a / 2), z: 0, w: cos(a / 2) }, e: [w, (s.y1 - s.y0) / 2, d] });
}
// Точка и направление в осях самого ящика: там он ровный и лежит в flat
export const into = ({ turn: t }, x, z) => { const dx = x - t.x, dz = z - t.z; return [t.x + dx * t.c - dz * t.n, t.z + dx * t.n + dz * t.c]; };
export const along = ({ turn: t }, dx, dz) => [dx * t.c - dz * t.n, dx * t.n + dz * t.c];

// Задевает ли ящик квадрат с половиной стороны r вокруг точки, если смотреть сверху. r = 0: сама точка
export const over = (s, x, z, r = 0) => x + r > s.x0 && x - r < s.x1 && z + r > s.z0 && z - r < s.z1 && (!s.turn || exact(s, x, z, r)); // коротко, чтобы ровным, а их почти все, это ничего не стоило
function exact(s, x, z, r) {
  const t = s.turn, dx = x - t.x, dz = z - t.z, u = t.x + dx * t.c - dz * t.n, w = t.z + dx * t.n + dz * t.c, R = r * (abs(t.c) + abs(t.n)), f = s.flat; return u + R > f.x0 && u - R < f.x1 && w + R > f.z0 && w - R < f.z1;
}
// Куда ближе всего вытолкнуть такой квадрат из повёрнутого ящика: x, z направление, by на сколько
export function aside(s, x, z, r) {
  const { c, n } = s.turn, f = s.flat, [u, w] = into(s, x, z), R = r * (abs(c) + abs(n)), out = (by, x, z) => ({ by, x, z });
  return [out(u + R - f.x0, -c, n), out(f.x1 - u + R, c, -n), out(w + R - f.z0, -n, -c), out(f.z1 - w + R, n, c), out(x + r - s.x0, -1, 0), out(s.x1 - x + r, 1, 0), out(z + r - s.z0, 0, -1), out(s.z1 - z + r, 0, 1)].reduce((a, b) => b.by < a.by ? b : a);
}
