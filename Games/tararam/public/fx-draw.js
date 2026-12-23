// Фигуры эффектов прямо в кисть: четырёхугольник без лишних объектов, кольцо из мазка, росчерк, след. Углы в радианах, y вниз
const FLOATS = 14, TAU = Math.PI * 2, clamp = v => v < 0 ? 0 : v > 1 ? 1 : v, byte = v => v <= 0 ? 0 : v >= 1 ? 255 : v * 255 | 0;
// add 1: сияние, складывается со светом
export const pack = (r, g, b, a, add) => (byte(a * (1 - add)) << 24 | byte(a * b) << 16 | byte(a * g) << 8 | byte(a * r)) >>> 0;
const room = (b, v, i) => b.n + v <= b.max && b.i + i <= b.idx.length;
function vert(b, x, y, u, v, page, col, tx, ty, glow) { const f = b.f, o = b.n++ * FLOATS; f[o] = x; f[o + 1] = y; f[o + 2] = u; f[o + 3] = v; f[o + 4] = page; b.c[o + 5] = col; f[o + 6] = tx; f[o + 7] = ty; f[o + 8] = 0; f[o + 9] = glow; f[o + 10] = 0; f[o + 11] = 0; f[o + 12] = x; f[o + 13] = y; }
function faces(b, n) { const d = b.idx; let i = b.i; d[i++] = n; d[i++] = n + 1; d[i++] = n + 2; d[i++] = n + 1; d[i++] = n + 3; d[i++] = n + 2; b.i = i; }

// Вещь a (объект атласа) опорной точкой в x, y. Всегда в цвете: эффекты не спят
export function quad(b, a, x, y, rot, sx, sy, col, glow) {
  if (!room(b, 4, 6)) return; const c = rot ? Math.cos(rot) : 1, s = rot ? Math.sin(rot) : 0, A = c * sx, B = s * sx, C = -s * sy, D = c * sy, x0 = -a.ox, x1 = a.W - a.ox, y0 = -a.oy, y1 = a.H - a.oy, page = a.page + (sx * sy < 0 ? 100 : 0), tx = sx < 0 ? -c : c, ty = sx < 0 ? -s : s, n = b.n;
  vert(b, A * x0 + C * y0 + x, B * x0 + D * y0 + y, a.u0, a.v0, page, col, tx, ty, glow); vert(b, A * x1 + C * y0 + x, B * x1 + D * y0 + y, a.u1, a.v0, page, col, tx, ty, glow);
  vert(b, A * x0 + C * y1 + x, B * x0 + D * y1 + y, a.u0, a.v1, page, col, tx, ty, glow); vert(b, A * x1 + C * y1 + x, B * x1 + D * y1 + y, a.u1, a.v1, page, col, tx, ty, glow); faces(b, n);
}

// Кольцо кистью. sq: сплющено по y (кольцо на земле), turn: наклон, rep: сколько раз повторить мазок, arc: какая доля круга от угла from (половина рисуется без растушёвки концов: из двух складывается целое), wob: рваность, cut 0..1: рассыпается на отдельные мазки
export function hoop(b, a, x, y, R, w, sq, turn, rep, from, arc, wob, cut, seed, r, g, bl, alpha, add, glow) {
  const per = Math.max(4, Math.round(Math.min(170, Math.max(56, R / 9)) * arc / rep)), n = rep * per; if (R <= 0 || w <= 0 || !room(b, (n + rep) * 2, n * 6)) return; const ct = Math.cos(turn), st = Math.sin(turn), open = arc < .999 && arc !== .5, du = a.u1 - a.u0, step = arc * TAU / n;
  for (let i = 0; i <= n; i++) {
    const an = from + i * step, c = Math.cos(an), s = Math.sin(an), s3 = Math.sin(an * 3 + seed), s5 = Math.sin(an * 5 - seed), tear = cut > 0 ? clamp((.62 + .5 * Math.sin(an * 3 + seed * 4) + .32 * s5 + .16 * Math.sin(an * 11 + seed) - cut * 1.5) * 2.2) : 1, W = w * tear * (1 + wob * (s3 * .5 + s5 * .3)), rr = R + wob * w * .5 * Math.sin(an * 4 + seed * 2.3), al = alpha * (.82 + .18 * Math.sin(an * 2 + seed * 3)) * (open ? Math.min(1, Math.min(i, n - i) / n * 5) : 1), col = pack(r, g, bl, al, add), tx = -s * ct - c * st * sq, ty = c * ct * sq - s * st;
    const d0 = rr + W * .5, d1 = rr - W * .5, y0 = s * d0 * sq, y1 = s * d1 * sq, ax = x + c * d0 * ct - y0 * st, ay = y + c * d0 * st + y0 * ct, bx = x + c * d1 * ct - y1 * st, by = y + c * d1 * st + y1 * ct, at = i % per;
    if (i) { const u = a.u0 + du * (at ? at / per : 1); vert(b, ax, ay, u, a.v0, a.page, col, tx, ty, glow); vert(b, bx, by, u, a.v1, a.page, col, tx, ty, glow); faces(b, b.n - 4); } // край общий у соседних кусков
    if (!at && i < n) { vert(b, ax, ay, a.u0, a.v0, a.page, col, tx, ty, glow); vert(b, bx, by, a.u0, a.v1, a.page, col, tx, ty, glow); } // здесь мазок начинается заново
  }
}

// Росчерк по дуге: хвост в угле a0, голова в a1
export function sweep(b, a, x, y, R, w, sq, turn, a0, a1, r, g, bl, alpha, add, glow) {
  const n = 14; if (!room(b, n * 2 + 2, n * 6)) return; const ct = Math.cos(turn), st = Math.sin(turn), first = b.n, col = pack(r, g, bl, alpha, add);
  for (let i = 0; i <= n; i++) { const k = i / n, an = a0 + (a1 - a0) * k, c = Math.cos(an), s = Math.sin(an), u = a.u0 + (a.u1 - a.u0) * k; for (let q = 0; q < 2; q++) { const d = R + (q ? -w : w) * .5, px = c * d, py = s * d * sq; vert(b, x + px * ct - py * st, y + px * st + py * ct, u, q ? a.v1 : a.v0, a.page, col, -s, c, glow); } if (i) faces(b, first + i * 2 - 2); }
}

// След по точкам X, Y (кольцевая память длиной len, самая свежая в head). S: сила в точке, A: сколько ей секунд, life: за сколько тает
export function trail(b, a, X, Y, S, A, len, head, life, w, r, g, bl, alpha, add, glow) {
  if (!room(b, len * 2, len * 6)) return; let on = false, run = 0, px = 0, py = 0, all = 0;
  for (let i = 0; i < len - 1; i++) { const j = (head - i + len) % len, q = (j - 1 + len) % len; if (S[j] * (1 - A[j] / life) <= .01) { if (all) break; continue; } const l = Math.hypot(X[j] - X[q], Y[j] - Y[q]); if (l > 700) break; all += l; } if (all < 8) return; // мазок натянут на весь след: сухой хвост всегда в конце
  for (let i = 0; i < len; i++) {
    const j = (head - i + len) % len, x = X[j], y = Y[j], k = S[j] * Math.max(0, 1 - A[j] / life), join = on, live = k > .01; if (!live && !join) continue;
    const q = (head - Math.min(len - 1, i + 1) + len) % len, p = i ? (head - i + 1 + len) % len : j; let dx = X[p] - X[q], dy = Y[p] - Y[q]; const l = Math.hypot(dx, dy); if (l < .5 || l > 700) { on = false; continue; } dx /= l; dy /= l; run += on ? Math.hypot(x - px, y - py) : 0; px = x; py = y;
    const W = w * .5 * (.55 + .45 * Math.sqrt(k)), u = a.u1 - (a.u1 - a.u0) * Math.min(1, run / all * .97), col = pack(r, g, bl, alpha * Math.min(1, k * 1.6), add); vert(b, x - dy * W, y + dx * W, u, a.v0, a.page, col, dx, dy, glow); vert(b, x + dy * W, y - dx * W, u, a.v1, a.page, col, dx, dy, glow);
    if (join) faces(b, b.n - 4); on = live; if (!on) run = 0;
  }
}

// Темнота вокруг светлого круга
export function gloom(b, a, x, y, r0, r1, r2, r, g, bl, alpha) {
  const n = 40; if (!room(b, (n + 1) * 3, n * 12)) return; const first = b.n, u = (a.u0 + a.u1) / 2, v = (a.v0 + a.v1) / 2, c0 = pack(r, g, bl, 0, 0), c1 = pack(r, g, bl, alpha, 0);
  for (let i = 0; i <= n; i++) { const an = i / n * TAU, c = Math.cos(an), s = Math.sin(an); vert(b, x + c * r0, y + s * r0, u, v, a.page, c0, 1, 0, 1); vert(b, x + c * r1, y + s * r1, u, v, a.page, c1, 1, 0, 1); vert(b, x + c * r2, y + s * r2, u, v, a.page, c1, 1, 0, 1); if (i) { const o = first + i * 3, d = b.idx; for (let q = 0; q < 2; q++) { d[b.i++] = o - 3 + q; d[b.i++] = o - 2 + q; d[b.i++] = o + q; d[b.i++] = o - 2 + q; d[b.i++] = o + 1 + q; d[b.i++] = o + q; } } }
}
