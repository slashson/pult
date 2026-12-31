// Скатерть новогоднего стола и всё, что на ней разлито: складки, заломы от утюга, жир, следы донышек, крошки, лужи водки, воды и колы, мокрые следы. Свет и вид остальных вещей: stol-vid.js.
// Для ног стол по-прежнему ровный: складка под дедом расправляется раньше, чем он на неё ступит, лужи никого не держат. Как движется вода, считает zhivoe-voda.js, здесь она только стоит выше, на столе.
// Все места берутся из stol.js, когда игра открывается: переставили вещи, и пятна, крошки и складки легли к ним заново.
// Оси экрана от середины скатерти: x вправо, z на зрителя, y вверх от скатерти.
import * as T from './lib/three.js';
import { makePool, shoreOf } from './stol-luzha.js';
import { makeMuka } from './stol-muka.js';
import { hash, pack } from './materialy.js';
import { glass, light, lm, matte } from './stol-svet.js';
import { makeWet } from './zhivoe-voda.js';
import { crowns, rain } from './zhivoe-voda-vid.js';
import { print, take } from './zapas.js';

const { PI, sin, cos, min, max, abs, hypot, floor, ceil, exp, sqrt, sign, atan2, round } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const W = 22, L = 40, HANG = 5.7;                    // полстола поперёк и вдоль, сколько свисает
const FOLD = 10, DIRT = 24, LIVE = 5;                // точек на клетку: складки, пятна, живая рябь ткани
const TALL = .15, DEEP = .05, BUMP = .10;            // складки от −DEEP до TALL−DEEP, живые в пределах ±BUMP: выше .1 нельзя, под ногами доска плоская
const MEN = 2, RINGS = 4, JETS = 2, GUST = 12;         // GUST: с какой скоростью чих бежит по столу, как его облако
const must = (text, from, to) => { if (!text.includes(from)) throw new Error(`скатерть: в шейдере нет места «${from.slice(0, 40)}»`); return text.replace(from, () => to); };

// Что где разлито. near: из какой вещи (part), их несколько: та, что ближе к at. by: куда от неё, blobs: из каких кругов лужа [x, z, радиус]. Числа как в stol.js: x вправо, z вперёд по дороге.
// Лужа сама отползает на ближайшее свободное место, pin: остаётся где сказано, хоть бы и затекла под вещь
export const SPILLS = [
  { brew: 'vodka', near: 'ryumka', at: [1, -39], by: [.3, 2.0], blobs: [[0, 0, 1.0], [.9, .45, .75], [-.85, -.3, .7], [-1.75, .3, .34], [.2, 1.3, .26], [1.8, -.35, .22]] },
  // Горлышко свисает за край: большая часть ушла вниз по скатерти, на столе короткий язык
  { brew: 'cola', near: 'kola', pin: true, by: [-3.5, -1.5], blobs: [[0, 0, 1.15], [-1.15, .15, .85], [-.5, 1.15, .75], [1.0, -.35, .7], [-2.25, .3, .42], [-1.75, 1.45, .36], [-.2, 2.25, .30], [-2.9, 1.0, .20]] },
  { brew: 'voda', near: 'tarelka', by: [-6.4, -1.2], blobs: [[0, 0, 1.15], [.5, 1.1, .85], [-1.2, 1.15, .36], [1.5, -.5, .30], [1.6, .7, .22], [-.9, -1.2, .24]] },
  { brew: 'vodka', near: 'butylka', at: [-11, 27.4], by: [.6, 7.0], blobs: [[0, 0, 1.3], [-.9, .9, .9], [1.0, .6, .8], [.2, -1.4, .55], [1.9, 1.1, .30], [-1.9, 1.7, .26]] },
  // В стакане была кола: у конца дороги большая липкая лужа
  { brew: 'cola', near: 'stakan', at: [20.2, 36.8], by: [-4.2, -.6], blobs: [[0, 0, 1.45], [1.35, .5, 1.05], [-1.3, .55, 1.0], [-.5, -1.25, .85], [-2.5, .0, .5], [.9, -1.6, .34], [-2.3, 1.5, .28], [.3, 1.75, .30]] },
  { brew: 'voda', near: 'ryumka', at: [-15.4, 37.8], by: [.6, -1.9], blobs: [[0, 0, .9], [.8, .3, .6], [-.8, -.35, .55], [.3, -1.15, .26], [-1.6, .3, .22]] },
];
// ink: какой цвет съедает жидкость на единицу толщины, stain: во сколько раз темнее след на ткани
const BREW = {
  vodka: { ink: [.62, .20, .16], stain: [.70, .69, .67], tint: null, fizz: 0 },
  voda: { ink: [.95, .26, .20], stain: [.70, .70, .69], tint: null, fizz: 0 },
  cola: { ink: [7, 21, 38], stain: [.50, .30, .17], tint: '#4a1c0c', fizz: 1 },
};

/* ---------- где что стоит ---------- */
function survey(S, level) {
  const [X, Y, Z] = S.origin, flat = [], parts = new Map(), keep = (part, b) => { if (!parts.has(part)) parts.set(part, []); parts.get(part).push(b); };
  for (const s of S.place.solids) { if (!s.part || s.part === 'skatert' || s.part === 'podol' || s.part === 'nozhki') continue; const b = { x0: s.x0 - X, x1: s.x1 - X, z0: -s.z1 - Z, z1: -s.z0 - Z, y0: s.y0 - Y, y1: s.y1 - Y, flat: s.flat && { x0: s.flat.x0 - X, x1: s.flat.x1 - X, z0: -s.flat.z1 - Z, z1: -s.flat.z0 - Z }, turn: s.turn?.a && { x: s.turn.x - X, z: -s.turn.z - Z, c: cos(s.turn.a), s: sin(s.turn.a) } }; keep(s.part, b); if (b.y0 < .3 && b.y1 > 0) flat.push(b); }
  const things = (level.things?.list ?? []).filter(t => t.part && t.p && t.place === S.place || t.part && t.zone === 'stol'); for (const t of things) { const r = t.shape === 'box' ? hypot(t.size[0], t.size[2]) / 2 : t.lie ? t.h / 2 : t.r, b = { x0: t.p.x - X - r, x1: t.p.x - X + r, z0: -t.p.z - Z - r, z1: -t.p.z - Z + r, y0: 0, y1: 1, r: t.r, thing: t }; keep(t.part, b); }
  // Повёрнутую вещь меряем в её осях
  const gap = (b, x, z) => { if (b.turn && b.flat) { const { turn: t } = b, u = x - t.x, v = z - t.z; x = u * t.c + v * t.s + t.x; z = v * t.c - u * t.s + t.z; b = b.flat; } return hypot(max(b.x0 - x, 0, x - b.x1), max(b.z0 - z, 0, z - b.z1)); }, room = (x, z, own = null) => { let d = min(W - abs(x), L - abs(z)); for (const b of flat) d = min(d, gap(b, x, z)); for (const list of parts.values()) for (const b of list) if (b.thing && b !== own) d = min(d, gap(b, x, z)); return d; };
  // Ближайшее свободное место: ходим по кругу всё шире
  const free = (x, z, r) => { let best = [x, z, room(x, z)]; for (let q = 0; q < 7 && best[2] < r; q += .35) for (let i = 0; i < 16; i++) { const a = i * PI / 8 + q, px = x + cos(a) * q, pz = z + sin(a) * q, d = room(px, pz); if (d > best[2] + .02) best = [px, pz, d]; if (best[2] >= r) break; } return best; };
  // Где ходят: дорога для камеры. Там скатерть вытоптана, складки разглажены, крошек больше
  const road = (S.place.roads ?? []).flatMap(q => q.slice(1).map((b, i) => [q[i], b].map(v => [v[0] - X, -v[1] - Z]))), worn = (x, z) => { let d = 9; for (const [a, b] of road) { const ux = b[0] - a[0], uz = b[1] - a[1], t = clamp(((x - a[0]) * ux + (z - a[1]) * uz) / (ux * ux + uz * uz || 1)); d = min(d, hypot(x - a[0] - ux * t, z - a[1] - uz * t)); } return soft(3.4, .4, d); };
  return { flat, parts, things, gap, room, free, worn };
}

/* ---------- складки ---------- */
// Картинка: высота, наклон по x и z, насколько ткань тут свободна (под вещами ноль)
// Считается долго, поэтому готовое лежит в запасе (zapas.js): поменялся этот файл или на столе что-то переставили, и посчитается заново
const folds = data => { const t = new T.DataTexture(data, W * 2 * FOLD, L * 2 * FOLD); t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
function countFolds(map, ponds) {
  const nx = W * 2 * FOLD, nz = L * 2 * FOLD, H = new Float32Array(nx * nz), loose = new Float32Array(nx * nz).fill(1), px = i => (i + .5) / FOLD - W, pz = j => (j + .5) / FOLD - L; let seed = 5; const rnd = () => hash(seed++, 17);
  const span = (a, b, n, half) => [clamp(floor((a + half) * FOLD), 0, n - 1), clamp(ceil((b + half) * FOLD), 0, n - 1)];
  // Складка: середина, куда идёт, длина, ширина, высота, изгиб. С одной стороны круче
  const crease = (x, z, a, long, wide, high, bow = 0) => { const c = cos(a), s = sin(a), half = long / 2, reach = half + abs(bow) + wide * 4, [i0, i1] = span(x - reach, x + reach, nx, W), [j0, j1] = span(z - reach, z + reach, nz, L); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = px(i) - x, dz = pz(j) - z, u = (dx * c + dz * s) / half; if (abs(u) > 1) continue; const e = 1 - u * u, t = (-dx * s + dz * c - bow * e - .10 * sin(u * 4 + x)) / (wide * (.55 + .45 * e)), k = t > 0 ? t * 1.35 : t * .85, v = high * e * sqrt(e) * (1 / (1 + k * k) ** 1.6 - .16 * exp(-((k - 2.1) ** 2)) - .12 * exp(-((k + 2.1) ** 2))); const o = j * nx + i; H[o] += v; } };
  // Лежала сложенной в шкафу: заломы крест-накрест, через один вверх и вниз, местами разгладились
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = px(i), z = pz(j), o = j * nx + i; let h = .022 * sin(x * .31 + 1.3 * sin(z * .17)) * sin(z * .27 + x * .09) + .010 * sin(x * .9 + z * .5 + sin(z * .7)) * sin(z * .8 - x * .35);
    for (const [k, at] of [[1, -11.3], [-1, .25], [1, 11.1]]) { const d = x - at - .05 * sin(z * .4 + at), w = .55 + .45 * sin(z * .23 + at); h += k * .052 * w * exp(-abs(d) * 3.6); } for (const [k, at] of [[-1, -26.8], [1, -13.2], [-1, .4], [1, 13.6], [-1, 26.9]]) { const d = z - at - .05 * sin(x * .5 + at), w = .55 + .45 * sin(x * .31 + at); h += k * .052 * w * exp(-abs(d) * 3.6); } H[o] = h; }
  // От тяжёлых вещей ткань собралась лучами от углов
  const heavy = map.flat.filter(b => b.y0 < .05 && (b.x1 - b.x0) * (b.z1 - b.z0) > 12); for (const b of heavy) for (const [cx, sx] of [[b.x0, -1], [b.x1, 1]]) for (const [cz, sz] of [[b.z0, -1], [b.z1, 1]]) { if (map.room(cx + sx * .8, cz + sz * .8) < .5 || rnd() < .12) continue; const a0 = atan2(sz, sx), n = 1 + floor(rnd() * 2.6); for (let i = 0; i < n; i++) { const a = a0 + (rnd() - .5) * 1.5, long = 2.6 + rnd() * 4.2; crease(cx + cos(a) * (long * .40), cz + sin(a) * (long * .40), a, long, .15 + rnd() * .20, .07 + rnd() * .09, (rnd() - .5) * 1.3); } }
  // Где-то её дёрнули локтем: по две-три складки рядом
  for (let i = 0; i < 150; i++) { const x = (rnd() * 2 - 1) * (W - 1.5), z = (rnd() * 2 - 1) * (L - 1.5); if (map.room(x, z) < .55 || rnd() < .45 * map.worn(x, z)) continue; const a = rnd() * PI, n = 1 + floor(rnd() * 3), long = 1.5 + rnd() * 4, bow = (rnd() - .5) * 1.8; for (let k = 0; k < n; k++) crease(x - sin(a) * k * .95 + rnd() * .4, z + cos(a) * k * .95 + rnd() * .4, a + (rnd() - .5) * .3, long * (1 - k * .22), .12 + rnd() * .20, (.05 + rnd() * .10) * (1 - k * .2), bow); }
  // У края тянет вниз: складки поперёк края
  for (let i = 0; i < 44; i++) { const long = 1.6 + rnd() * 2.4, side = i % 2 ? 1 : -1; if (i % 3) crease(side * (W - long * .32), (rnd() * 2 - 1) * (L - 1), (rnd() - .5) * .7, long, .22 + rnd() * .16, .05 + rnd() * .08, (rnd() - .5) * .5); else crease((rnd() * 2 - 1) * (W - 1), side * (L - long * .32), PI / 2 + (rnd() - .5) * .7, long, .22 + rnd() * .16, .05 + rnd() * .08, (rnd() - .5) * .5); }
  // Под вещами ткань прижата
  for (const b of map.flat) { const [i0, i1] = span(b.x0 - .6, b.x1 + .6, nx, W), [j0, j1] = span(b.z0 - .6, b.z1 + .6, nz, L); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = j * nx + i, k = soft(.04, .55, map.gap(b, px(i), pz(j))); if (k < loose[o]) loose[o] = k; } }
  // Мокрая ткань тяжёлая и лежит ровно
  for (const p of ponds) { const far = shoreOf(p.local), a = p.local; const [i0, i1] = span(min(...a.map(b => b[0] - b[2])) - 1.6, max(...a.map(b => b[0] + b[2])) + 1.6, nx, W), [j0, j1] = span(min(...a.map(b => b[1] - b[2])) - 1.6, max(...a.map(b => b[1] + b[2])) + 1.6, nz, L); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const o = j * nx + i, k = soft(-.6, -1.5, far(px(i), pz(j))); if (k < loose[o]) loose[o] = k; } }
  const data = new Uint8Array(nx * nz * 4), q = v => clamp(round(v * 255), 0, 255); for (let j = 0; j < nz; j++) { const e = soft(0, .7, L - abs(pz(j))); for (let i = 0; i < nx; i++) { const o = j * nx + i, k = loose[o]; H[o] = clamp(H[o], -DEEP, TALL - DEEP) * k; loose[o] = min(k, e, soft(0, .7, W - abs(px(i)))); } }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * nx + i, l = H[i ? o - 1 : o], r = H[i < nx - 1 ? o + 1 : o], u = H[j ? o - nx : o], d = H[j < nz - 1 ? o + nx : o]; data[o * 4] = q((H[o] + DEEP) / TALL); data[o * 4 + 1] = q((r - l) * FOLD * .5 * .7 + .5); data[o * 4 + 2] = q((d - u) * FOLD * .5 * .7 + .5); data[o * 4 + 3] = q(loose[o]); }
  return data;
}

// Мятый лён: плитка из мелких заломов, шейдер кладёт её дважды в разном размере, поэтому повтора не видно. Только наклон: для ног и крошек ткань от неё не меняется
const rumple = (data, n = 256) => { const t = new T.DataTexture(data, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
function countRumple() {
  const n = 256, H = new Float32Array(n * n), dice = Array.from({ length: 3 }, (_, k) => Float32Array.from({ length: 1024 }, (_, i) => hash(i, k, 71))), noise = (u, v, m, k) => { const x = floor(u), y = floor(v), f = u - x, g = v - y, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), at = (i, j) => dice[k][((((y + j) % m + m) % m) * m + ((x + i) % m + m) % m) & 1023]; return mix(mix(at(0, 0), at(1, 0), a), mix(at(0, 1), at(1, 1), a), b); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const u = i / n, v = j / n, p = noise(u * 5, v * 5, 5, 0) - .5, q = noise(u * 5 + 2, v * 5 + 3, 5, 1) - .5, a = 1 - abs(noise(u * 7 + p * 2.4, v * 7 + q * 2.4, 7, 2) - .5) * 5, b = 1 - abs(noise(u * 13 + q * 3, v * 13 - p * 3, 13, 0) - .5) * 4.5; H[j * n + i] = max(0, a) ** 1.4 * .7 + max(0, b) ** 1.5 * .34 + p * .5; }
  const data = new Uint8Array(n * n * 4), at = (i, j) => H[((j + n) % n) * n + (i + n) % n], q = v => clamp(round(v * 127.5 + 127.5), 0, 255); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; data[o] = q((at(i + 1, j) - at(i - 1, j)) * 3.2); data[o + 1] = q((at(i, j + 1) - at(i, j - 1)) * 3.2); data[o + 2] = clamp(round(H[j * n + i] * 200 + 20), 0, 255); data[o + 3] = 255; }
  return data;
}

/* ---------- пятна ---------- */
// Картинка: жир, бурое (чай, кола), красное (компот, вино), мокрое. Это не цвет, а «насколько близко к середине пятна»: чёткий рваный край делает шейдер, поэтому вблизи он не мылится
const stains = data => { const t = new T.DataTexture(data, W * 2 * DIRT, L * 2 * DIRT); t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
function countStains(map) {
  const nx = W * 2 * DIRT, nz = L * 2 * DIRT, data = new Uint8Array(nx * nz * 4); let seed = 900; const rnd = () => hash(seed++, 31), GREASE = 0, BROWN = 1, RED = 2, WET = 3;
  const lay = (x, z, reach, ch, fn) => { const i0 = max(0, floor((x - reach + W) * DIRT)), i1 = min(nx - 1, ceil((x + reach + W) * DIRT)), j0 = max(0, floor((z - reach + L) * DIRT)), j1 = min(nz - 1, ceil((z + reach + L) * DIRT)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const v = fn((i + .5) / DIRT - W - x, (j + .5) / DIRT - L - z); if (v <= 0) continue; const o = (j * nx + i) * 4 + ch, q = round(min(1, v) * 255); if (q > data[o]) data[o] = q; } };
  const spot = (x, z, r, ch, power = 1) => { const s = rnd() * 40, sx = .75 + rnd() * .5; lay(x, z, r * 1.7, ch, (dx, dz) => { const a = atan2(dz, dx), d = hypot(dx * sx, dz / sx) / r * (1 + .13 * sin(a * 3 + s) + .08 * sin(a * 5 - s * 2) + .05 * sin(a * 9 + s * 3)); return power * (1 - d * .5); }); };
  // Донышко: кольцо, где-то прервалось, где-то натекло
  const ring = (x, z, r, ch, power = 1) => { const s = rnd() * 40, wide = .055 + rnd() * .05; lay(x, z, r + .5, ch, (dx, dz) => { const a = atan2(dz, dx), d = abs(hypot(dx, dz) - r - .025 * sin(a * 2 + s)), k = .5 + .5 * sin(a + s) * .9 + .22 * sin(a * 4 + s * 2), w = wide * (.5 + .9 * k); return k < .14 ? 0 : power * (1 - d / w * .5); }); };
  const spray = (x, z, n, wide, r, ch) => { for (let i = 0; i < n; i++) { const a = rnd() * 6.283, d = sqrt(rnd()) * wide; spot(x + cos(a) * d, z + sin(a) * d, r * (.35 + rnd()), ch); } };
  const each = (part, fn) => (map.parts.get(part) ?? []).forEach((b, i) => fn(b, (b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, i)), beside = (b, far) => { const side = floor(rnd() * 4), t = rnd(); return side < 2 ? [side ? b.x1 + far : b.x0 - far, mix(b.z0, b.z1, t)] : [mix(b.x0, b.x1, t), side === 2 ? b.z1 + far : b.z0 - far]; };
  // Рюмки и стаканы стояли не там, где стоят сейчас
  each('ryumka', (b, x, z, i) => { const r = b.r * .80, a = rnd() * 6.283; ring(x + cos(a) * 1.15, z + sin(a) * 1.15, r, i % 3 === 1 ? RED : i % 3 ? BROWN : WET, .95); if (i % 2) ring(x + cos(a + 2) * 1.7, z + sin(a + 2) * 1.7, r, BROWN, .8); });
  each('stakan', (b, x, z) => { ring(x - 2.2, z + .7, b.r * .84, BROWN); ring(x - 3.0, z - .6, b.r * .84, BROWN, .85); }); each('butylka', (b, x, z) => { ring(x + 2.6, z - 1.2, b.r * .9, WET, .95); ring(x + 3.7, z + .5, b.r * .9, RED, .85); });
  for (let i = 0; i < 16; i++) { const x = (rnd() * 2 - 1) * 20, z = (rnd() * 2 - 1) * 38, r = [.68, 1.3, 1.75, 2.1][i % 4]; ring(x, z, r, i % 5 === 0 ? RED : i % 3 ? BROWN : WET, .75 + rnd() * .25); if (i % 4 === 1) ring(x + r * .7, z + r * .4, r, BROWN, .8); }
  // Жир: у колбасы, сала, рыбы, салата, пиццы и торта
  for (const [part, n, r] of [['kolbasa', 5, .55], ['kruzhok', 2, .6], ['salo-doska', 6, .6], ['gazeta', 7, .6], ['olivye', 8, .5], ['pizza', 6, .7], ['tort', 4, .5], ['tarelka', 5, .4], ['kastryulya', 3, .8]]) each(part, b => { for (let i = 0; i < n; i++) { const [x, z] = beside(b, .1 + rnd() * .9), k = r * (.4 + rnd()); spot(x, z, k, GREASE); if (rnd() < .6) spray(x, z, 4, k * 2.6, .10, GREASE); } });
  for (let i = 0; i < 90; i++) { const x = (rnd() * 2 - 1) * 21, z = (rnd() * 2 - 1) * 39; if (rnd() < .08 + .5 * map.worn(x, z)) spot(x, z, .18 + rnd() * rnd() * .9, GREASE, .7 + rnd() * .3); } // пальцы и рукава
  // Компот капал с банки, чай плескали мимо стакана, за магнитофоном кто-то уронил бокал
  each('banka', (b, x, z, i) => { if (i) for (let k = 0; k < 3; k++) { const [px, pz] = beside(b, .3 + rnd() * .5); spot(px, pz, .22 + rnd() * .30, RED); spray(px, pz, 6, 1.1, .07, RED); } }); each('chay', (b, x) => { spot(x - 1.2, b.z1 + .9, .75, BROWN); spot(x - .3, b.z1 + 1.35, .4, BROWN); spray(x - 1, b.z1 + 1.1, 12, 1.7, .08, BROWN); }); each('mandarin-shar', (b, x, z) => spray(x + .8, z + .9, 3, .7, .10, BROWN)); each('pepel', b => { for (let i = 0; i < 3; i++) { const [x, z] = beside(b, .3 + rnd() * .5); spot(x, z, .16 + rnd() * .18, BROWN, .7); } });
  { const [x, z] = map.free(-19, 26, 1.7); spot(x, z, 1.15, RED); spot(x + 1.2, z + .5, .7, RED); spray(x + .8, z + .3, 26, 2.8, .10, RED); }
  for (let i = 0; i < 60; i++) spot((rnd() * 2 - 1) * 21.5, (rnd() * 2 - 1) * 39.5, .035 + rnd() * .09, [BROWN, BROWN, RED, GREASE][i % 4], .9);
  return data;
}

/* ---------- шейдер ---------- */
// Высота ткани в точке: складки, живая рябь, кольцо от удара вниз. Под ногами всё ложится. Этим же кодом поднимаются крошки и следы, поэтому они не тонут
const SHAPE = `
uniform sampler2D skFold, skLive; uniform vec4 skMen[${MEN}], skRing[${RINGS}], skJet[${JETS}], skRun[${JETS}];
vec3 skShape(vec2 p, out float loose) {
  vec2 uv = (p + vec2(${W}., ${L}.)) / vec2(${W * 2}., ${L * 2}.); vec4 f = textureLod(skFold, uv, 0.); vec2 e = vec2(${(.5 / LIVE / W).toFixed(6)}, ${(.5 / LIVE / L).toFixed(6)}); loose = f.a;
  vec2 v = textureLod(skLive, uv, 0.).rg; float vx = textureLod(skLive, uv + vec2(e.x, 0.), 0.).r - textureLod(skLive, uv - vec2(e.x, 0.), 0.).r, vz = textureLod(skLive, uv + vec2(0., e.y), 0.).r - textureLod(skLive, uv - vec2(0., e.y), 0.).r;
  float down = 1. - v.g, h = (f.r * ${TALL.toFixed(2)} - ${DEEP.toFixed(2)}) * down + (v.r - .5) * ${(BUMP * 2).toFixed(2)} * loose; vec2 g = (f.gb - .5) / .7 * down + vec2(vx, vz) * ${(BUMP * 2 * LIVE / 2).toFixed(3)} * loose;
  for (int i = 0; i < ${RINGS}; i++) { vec4 q = skRing[i]; if (q.w <= 0.) continue; vec2 d = p - q.xy; float l = length(d) + .001, u = (l - .5 - q.z * 15.) / .95, a = q.w * exp(-q.z * 3.) / (1. + l * .12) * loose, w = exp(-u * u); h += a * w; g -= d / l * (a * w * 2. * u / .95); }
  // Чихнули вдоль стола: по ходу струи пробегает одна складка. skJet: откуда и куда, skRun: где гребень, сила, до какого места
  for (int i = 0; i < ${JETS}; i++) { vec4 q = skRun[i]; if (q.y <= 0.) continue; vec2 o = skJet[i].zw, d = p - skJet[i].xy; float u = dot(d, o), s = d.y * o.x - d.x * o.y, wide = .55 + .24 * max(u, 0.), e = (u - q.x) / .44, a = q.y * exp(-q.x * .24) * smoothstep(.1, .9, u) * smoothstep(q.z, q.z - .7, u) * loose, w = exp(-e * e - s * s / (wide * wide)); h += a * w; g -= a * w * 2. * (o * (e / .44) + vec2(-o.y, o.x) * (s / (wide * wide))); }
  for (int i = 0; i < ${MEN}; i++) { vec4 m = skMen[i]; if (m.z <= 0.) continue; vec2 d = p - m.xy; float l = length(d) + .001, t = clamp((l - .42) / .85, 0., 1.), k = mix(1., t * t * (3. - 2. * t), m.z); g = g * k + d / l * (h * m.z * 6. * t * (1. - t) / .85); h *= k; }
  return vec3(h, g); }
float skHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float skNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(skHash(i), skHash(i + vec2(1., 0.)), f.x), mix(skHash(i + vec2(0., 1.)), skHash(i + 1.), f.x), f.y); }`;
// Лён: нитки через одну, где тоньше, где толще. Мягкая клетка в две единицы, по краю вышивка крестиком. Потом пятна
const LINEN = `
vec2 skSlope = vec2(0.); float skLoose = 1., skShine = 0.;
vec3 skLinen(vec2 p, bool top, float down, float worn) {
  vec2 q = p + vec2(sin(p.y * .33 + 1.) * .16 + sin(p.y * .9) * .04, sin(p.x * .41) * .16 + sin(p.x * 1.1 + 2.) * .04); // ниткой никто не выравнивал
  vec2 y = q / .047, w = fwidth(y), i = floor(y), c = fract(y) - .5; float near = 1. - smoothstep(.30, .85, max(w.x, w.y)), over = mod(i.x + i.y, 2.);
  float slub = (skNoise(vec2(i.x * 1.7, q.y * .55)) + skNoise(vec2(q.x * .55, i.y * 1.7 + 40.)) - 1.) * (.16 * (1. - smoothstep(.6, 2.4, max(w.x, w.y))) + .02);
  vec2 along = over > .5 ? c.yx : c; float body = sqrt(max(0., 1. - 3.4 * along.x * along.x)) * (1. - .9 * along.y * along.y), hole = smoothstep(.10, .55, body);
  skSlope += (over > .5 ? vec2(c.x * .5, c.y * 1.6) : vec2(c.x * 1.6, c.y * .5)) * near * .42;
  vec2 k = q, kw = fwidth(k) * .75 + .035, b = smoothstep(1. - kw, 1. + kw, abs(fract(k * .25) - .5) * 4.); float t = (b.x + b.y) * .5;
  vec3 dye = mix(vec3(.56, .49, .385), vec3(.375, .305, .225), t); dye *= 1. + slub; dye *= mix(1., .62 + .50 * hole, near); if (top) dye *= mix(vec3(1.), vec3(.90, .875, .84), worn * (.45 + .75 * skNoise(p * .9)));
  vec2 e = vec2(${W}., ${L}.) - abs(p); float d = top ? min(e.x, e.y) : -1.;
  if (d > .9 && d < 3.1) { float s = e.x < e.y ? p.y : p.x; vec2 g = vec2(s, d - 2.) / .1666, n = floor(g), f = fract(g) - .5; float m = abs(mod(n.x, 12.) - 5.5), r = abs(n.y + .5), on = min(1., step(abs(m + r - 5.5), .6) + step(m + r, 2.1) + step(4.6, r) * step(mod(n.x, 2.), .5));
    if (on > 0.) { float far = clamp(fwidth(g.x) * 1.4, 0., 1.), u = f.x - f.y, v = f.x + f.y, wide = .17 + .05 * skHash(n), A = smoothstep(wide, wide - .07, abs(v)) * step(abs(u), .86), B = smoothstep(wide, wide - .07, abs(u)) * step(abs(v), .86) * step(max(abs(f.x), abs(f.y)), .47); A *= step(max(abs(f.x), abs(f.y)), .47); float cross1 = max(A, B), line = B > .1 ? abs(u) : abs(v), turn = sin((B > .1 ? v : u) * 34.); // крестик: верхний стежок лежит на нижнем, нитка витая
      vec3 yarn = vec3(.43, .022, .024) * (.72 + .5 * skHash(n + 7.)) * (1.12 - 1.5 * line + .13 * turn * near); dye = mix(dye, yarn, mix(cross1, .78, far) * (1. - (.12 + .75 * (top ? worn : 0.)) * smoothstep(.45 - .2 * worn, .85, skNoise(p * 1.1)))); dye *= 1. - .22 * (1. - cross1) * (1. - far); skSlope += (B > .1 ? vec2(1., -1.) * u : vec2(1., 1.) * v) * cross1 * (1. - far) * 1.6; } }
  if (!top) { float hem = abs(down - ${(HANG - .42).toFixed(2)}); dye *= 1. - .16 * smoothstep(.05, .02, hem) * step(.35, fract(q.x * 3.2 + q.y * 3.2)); dye *= 1. + .06 * step(${(HANG - .42).toFixed(2)}, down); } return dye; }
vec3 skStain(vec3 c, vec2 p) {
  vec2 uv = (p + vec2(${W}., ${L}.)) / vec2(${W * 2}., ${L * 2}.); vec4 d = texture2D(skDirt, uv); if (d.r + d.g + d.b + d.a < .02) return c; float n = (skNoise(p * 7.) - .5) * .10 + (skNoise(p * 21.) - .5) * .055, px = max(fwidth(d.r) + fwidth(d.g) + fwidth(d.b) + fwidth(d.a), .012); d += n; vec4 k = smoothstep(.5 - px, .5 + px + .03, d);
  // Жир: ткань стала прозрачнее и желтее, у края чуть темнее. Чай и вино подсохли: тёмный ободок, внутри бледно
  vec4 rim = k * (1. - smoothstep(.0, .085, d - .5)); float fat = k.r * (.80 + .35 * skNoise(p * 2.3)); c *= mix(vec3(1.), vec3(.76, .68, .50), fat * .85) * (1. - rim.r * .10); skShine = max(skShine, fat * .22);
  c *= mix(vec3(1.), vec3(.74, .55, .36), k.g * (.60 + .4 * skNoise(p * 3.1 + 9.))) * mix(vec3(1.), vec3(.70, .52, .36), rim.g); c *= mix(vec3(1.), vec3(.76, .33, .36), k.b * (.70 + .3 * skNoise(p * 2.7 + 4.))) * mix(vec3(1.), vec3(.74, .46, .50), rim.b);
  float seep = smoothstep(.44, .60, d.a); c *= mix(vec3(1.), vec3(.60, .585, .56), seep); skShine = max(skShine, seep * .45); return c; }`;
function clothMaterial(map, U) {
  const m = matte(map), was = m.onBeforeCompile, key = m.customProgramCacheKey;
  m.onBeforeCompile = function (s, r) {
    was.call(this, s, r); Object.assign(s.uniforms, U); let v = s.vertexShader, f = s.fragmentShader;
    v = must(v, '#include <common>', `#include <common>\nattribute vec4 skAt; varying vec4 vSk; uniform sampler2D skEdge;${SHAPE}`);
    // skAt: место на скатерти x, z, сколько свисает, где по краю. Свисающий край качает воздух
    v = must(v, '#include <begin_vertex>', `#include <begin_vertex>\nvSk = skAt; if (skAt.z < 0.) { float q; vec2 d = vec2(${(W - ROUND).toFixed(2)}, ${(L - ROUND).toFixed(2)}) - abs(skAt.xy); transformed.y += skShape(skAt.xy, q).x * smoothstep(0., .9, min(d.x, d.y)); } else { vec2 a = texture2D(skEdge, vec2(skAt.w, .5)).rg; float t = skAt.z / ${HANG.toFixed(1)}; transformed += (normal * a.x + vec3(-normal.z, 0., normal.x) * a.y) * pow(t, 1.5); }`);
    f = must(f, '#include <common>', `#include <common>\nvarying vec4 vSk; uniform sampler2D skDirt, skRump;${SHAPE}${LINEN}`);
    f = must(f, 'texture(skins, vec3(vUvx * tone.z, looks[k + 3].x))', 'vec4(.5, .5, .64, .6)');
    f = must(f, 'if (mSoft.x + mSoft.y > 0.)', `{ bool top = vSk.z < 0.; float crump = 0.; vec3 at = vec3(0.); if (top) { at = skShape(vSk.xy, skLoose); vec4 r1 = texture2D(skRump, vSk.xy * .105), r2 = texture2D(skRump, vec2(vSk.x * .8 - vSk.y * .6, vSk.x * .6 + vSk.y * .8) * .043 + .37); float soft1 = .30 + .70 * skLoose; vec2 r = ((r1.rg * 2. - 1.) * .60 + vec2(.8 * r2.r + .6 * r2.g - .7, .8 * r2.g - .6 * r2.r - .1) * 2. * .62) * soft1; skSlope = at.yz * 2.6 + r; crump = (r1.b + r2.b - .75) * soft1; } vec3 c = skLinen(vSk.xy, top, vSk.z, vSk.w); if (top) c = skStain(c, vSk.xy); mTint = c;
  float dip = top ? smoothstep(.05, -.045, at.x) : 0.; diffuseColor.rgb = c; svetTilt -= top ? 1.15 * dip * min(1., length(at.yz) * 6.) : 0.; if (top) diffuseColor.rgb *= 1. + .9 * at.x + .10 * crump;
  vec3 n = top ? normalize((viewMatrix * vec4(-skSlope.x, 1., -skSlope.y, 0.)).xyz) : normalize(normal - normalize(vTan) * skSlope.x * .8 - normalize(vBit) * skSlope.y * .8); normal = n; }
if (mSoft.x + mSoft.y > 0.)`);
    // Мокрое и жирное чуть блестит, остальное матовое
    f = must(f, '#include <opaque_fragment>', `if (skShine > .01) { vec3 n1 = vSk.z < 0. ? normalize((viewMatrix * vec4(-skSlope.x * .5, 1., -skSlope.y * .5, 0.)).xyz) : normalize(vNormal), v1 = normalize(vViewPosition), h1 = normalize(v1 + (viewMatrix * vec4(svetWay, 0.)).xyz); float s1 = pow(max(dot(n1, h1), 0.), 26.), lit1 = clamp(dot(reflectedLight.directDiffuse, vec3(1.)) * 2., 0., 1.); outgoingLight += skShine * (s1 * .55 * lit1 * vec3(1., .88, .68) + pow(1. - max(dot(n1, v1), 0.), 4.) * .28 * vec3(1., .9, .8)); }
#include <opaque_fragment>`); s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = function () { return `${key.call(this)}|скатерть`; }; return m;
}

/* ---------- сетка ---------- */
// Верх ровной сеткой, край загибается и свисает складками. По длине края всё одной линией: на углу ткани больше, там складка глубже
const ROUND = .32, ALL = 4 * (W + L);
function edgeAt(s) { s = ((s % ALL) + ALL) % ALL; const legs = [[2 * L, t => [W, L - t, 1, 0]], [2 * W, t => [W - t, -L, 0, -1]], [2 * L, t => [-W, -L + t, -1, 0]], [2 * W, t => [-W + t, L, 0, 1]]]; for (const [n, f] of legs) { if (s <= n) return [...f(s), min(s, n - s)]; s -= n; } }
function clothMesh(own, worn) {
  const out = pack(), id = out.kind('cloth'), tint = new T.Color('#e0d4bd'), at = [], step = .5, nx = ceil((W - ROUND) * 2 / step), nz = ceil((L - ROUND) * 2 / step), put = (p, n, uv, tan, sk, map) => { out.add(p, n, uv, [9, 9, 99, 99], tan, id, 0, tint, map ? lm(own, [0, 1, 0], p) : [0, 0]); at.push(...sk); };
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (W - ROUND) * (i / nx * 2 - 1), z = (L - ROUND) * (j / nz * 2 - 1); put([x, 0, z], [0, 1, 0], [x, z], [1, 0, 0, 1], [x, z, -1, worn(x, z)], true); } for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; out.index.push(a, c, b, b, c, e); }
  const first = out.size, n = 640, rows = [[0, 0], [.35, .04], [.7, .14], [1, .36], [1, .8], [1, 1.5], [1, 2.4], [1, 3.4], [1, 4.4], [1, 5.2], [1, HANG]], P = [];
  const wave = (s, near) => { const c = exp(-near * .55); return (sin(s * 1.32 + sin(s * .33) * 1.9) * .55 + sin(s * 2.7 + 1 + sin(s * .7)) * .20 + sin(s * .41 + 2) * .30) * (1 - c) + 1.9 * c; };
  for (const [k, y] of rows) for (let i = 0; i <= n; i++) { const s = i / n * ALL, [x, z, ax, az, near] = edgeAt(s), t = max(0, (y - .3) / (HANG - .3)), out1 = (wave(s, near) * .5 + .30) * .62 * t ** .8, tuck = ROUND * (1 - k), corner = near < .8 ? soft(.8, 0, near) * .30 * k : 0, q = -tuck + out1 - corner * (1 - t); P.push([x + ax * q, -y + .10 * t * sin(s * 1.1 + 1), z + az * q, s]); }
  const m = n + 1; rows.forEach(([k, y], j) => { for (let i = 0; i <= n; i++) { const p = P[j * m + i], a = P[j * m + (i ? i - 1 : n - 1)], b = P[j * m + (i < n ? i + 1 : 1)], u = P[max(0, j - 1) * m + i], d = P[min(rows.length - 1, j + 1) * m + i], e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [d[0] - u[0], d[1] - u[1], d[2] - u[2]]; let N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const [, , ax, az] = edgeAt(p[3]); if (N[0] * ax + N[2] * az < 0) N = N.map(v => -v); if (!j) N = [0, 1, 0]; const l = hypot(...N) || 1; N = N.map(v => v / l); put(p.slice(0, 3), N, [p[3], y], [-abs(az) || 0, 0, -abs(ax) || 0, 1], j < 3 ? [p[0], p[2], 0, p[3] / ALL] : [ax ? p[0] : p[0], ax ? p[2] : p[2], y, p[3] / ALL], false); } });
  // Узор на свисающем продолжает верхний: по краю место то же, вниз счёт идёт дальше
  for (let j = 0; j < rows.length; j++) for (let i = 0; i <= n; i++) { const o = (first + j * m + i) * 4, [x, z, ax, az] = edgeAt(P[j * m + i][3]), y = rows[j][1]; at[o] = ax ? ax * (W + y) : x; at[o + 1] = az ? az * (L + y) : z; at[o + 2] = y; }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = first + j * m + i, b = a + 1, c = a + m, e = c + 1; out.index.push(a, c, b, b, c, e); }
  const g = out.done(); g.setAttribute('skAt', new T.Float32BufferAttribute(at, 4)); g.computeBoundingSphere();
  // Изнанка: только свисающее и один большой лист вместо верха, чтобы под столом была тень
  const back = new T.BufferGeometry(), end = nz * (nx + 1); back.setAttribute('position', g.attributes.position); back.setIndex([0, end, nx, nx, end, end + nx, ...out.index.slice(nx * nz * 6)]); // Четыре куска по длине стола на одних вершинах: что за спиной, то не рисуется
  const PARTS = 4, cut = Array.from({ length: PARTS }, () => []), ix = out.index, q = g.attributes.position; for (let i = 0; i < ix.length; i += 3) cut[clamp(floor((q.getZ(ix[i]) + L) / (L * 2) * PARTS), 0, PARTS - 1)].push(ix[i], ix[i + 1], ix[i + 2]);
  const tops = cut.map((list, i) => { const t = new T.BufferGeometry(); for (const k in g.attributes) t.setAttribute(k, g.attributes[k]); t.setIndex(list); t.boundingSphere = new T.Sphere(new T.Vector3(0, -HANG / 2, ((i + .5) / PARTS * 2 - 1) * L), hypot(W + 2.5, HANG / 2 + .5, L / PARTS + 2.5)); return t; }); return { tops, back };
}

/* ---------- лужи: как выглядят ---------- */
// Толстая капля с круглым краем, ростом деду по щиколотку: для него она как мелкий бассейн. Отражает люстру, окно и цвет вещей вокруг
const headOf = m => ({ v: m.vertexShader.split('void main()')[0], f: m.fragmentShader.split('void main()')[0] });
// За краем стола лужа ложится по свисающей ткани: та же дуга и те же складки, что у edgeAt и wave в clothMesh, и качается вместе с ней
const DRAPE = `uniform sampler2D skEdge; varying vec3 vTx, vUp, vTz; varying float vOver;
vec3 skDrape(vec3 p) { vec2 over = abs(p.xz) - vec2(${(W - ROUND).toFixed(2)}, ${(L - ROUND).toFixed(2)}); bool byX = over.x >= over.y; float u = max(over.x, over.y); vOver = u; vTx = vec3(1., 0., 0.); vUp = vec3(0., 1., 0.); vTz = vec3(0., 0., 1.); if (u <= 0.) return p;
  vec3 side = byX ? vec3(sign(p.x), 0., 0.) : vec3(0., 0., sign(p.z)); float th = min(u / ${ROUND}, 1.5708), fall = max(0., u - ${(ROUND * 1.5708).toFixed(3)}), y = ${ROUND} * (1. - cos(th)) + fall, h = ${ROUND} * sin(th);
  float s = byX ? (p.x > 0. ? ${L}. - p.z : ${3 * L + 2 * W}. + p.z) : (p.z < 0. ? ${2 * L + W}. - p.x : ${4 * L + 3 * W}. + p.x), near = byX ? ${L}. - abs(p.z) : ${W}. - abs(p.x), c = exp(-max(near, 0.) * .55), w = (sin(s * 1.32 + sin(s * .33) * 1.9) * .55 + sin(s * 2.7 + 1. + sin(s * .7)) * .20 + sin(s * .41 + 2.) * .30) * (1. - c) + 1.9 * c, t = clamp((y - .3) / ${(HANG - .3).toFixed(2)}, 0., 1.);
  h += (w * .5 + .30) * .62 * pow(t, .8) + .02 * smoothstep(0., .5, u); vec2 a = texture2D(skEdge, vec2(s / ${ALL}., .5)).rg * pow(y / ${HANG.toFixed(1)}, 1.5); vUp = side * sin(th) + vec3(0., cos(th), 0.); vec3 down = side * cos(th) - vec3(0., sin(th), 0.); if (byX) vTx = down * sign(p.x); else vTz = down * sign(p.z);
  vec3 q = byX ? vec3(sign(p.x) * ${(W - ROUND).toFixed(2)}, 0., p.z) : vec3(p.x, 0., sign(p.z) * ${(L - ROUND).toFixed(2)}); return q + side * (h + a.x) + vec3(-side.z, 0., side.x) * a.y - vec3(0., y, 0.) + vUp * p.y; }`;
// Сам вид лужи в stol-luzha.js: его же берут для лужи на полу
function pondView({ P, brew, local }, U, S) {
  const [X, , Z] = S.origin, v = makePool({ T, S, uniforms: U, head: headOf(glass()), local, brew, men: MEN, drape: { code: DRAPE, call: 'skDrape' }, wave: { data: P.h, x0: P.x0 - X, z0: P.z0 - Z, nx: P.nx, nz: P.nz, cell: P.cell } });
  return { ...v, meshes: [v.dye, v.gloss], draw: () => v.step(P.high) };
}

/* ---------- мокрые следы ---------- */
// Темнят то, на чём лежат: на ткань ложатся по складкам
function prints(U, most) {
  const g = new T.InstancedBufferGeometry(), at = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4), form = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4), dye = new T.InstancedBufferAttribute(new Float32Array(most * 4), 4), q = new T.PlaneGeometry(2, 2, 2, 2); g.setIndex(q.index); g.setAttribute('position', q.attributes.position); for (const [k, a] of [['at', at], ['form', form], ['dye', dye]]) { a.setUsage(T.DynamicDrawUsage); g.setAttribute(k, a); } g.instanceCount = 0;
  const m = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor,
    vertexShader: `attribute vec4 at, form, dye; varying vec2 vUv; varying vec4 vF, vD; ${SHAPE} void main() { vUv = position.xy * 1.15; vF = form; vD = dye; float s = sin(at.w), c = cos(at.w), q; vec2 p = vUv * form.xy, w = at.xz + vec2(p.x * c + p.y * s, -p.x * s + p.y * c); float y = at.y < .02 ? skShape(w, q).x : 0.; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(w.x, at.y + y + .012, w.y, 1.); }`,
    fragmentShader: `varying vec2 vUv; varying vec4 vF, vD; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float nz(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
void main() { vec2 p = vUv; float wet = vF.w, d, seed = vD.w * 40.; if (vF.z < .5) { float a = atan(p.y, p.x); d = 1. - length(p) * (1. + .11 * sin(a * 3. + seed) + .07 * sin(a * 7. - seed * 2.)); } else { p.x *= vF.z > 1.5 ? 1. : -1.; vec2 toe = (p - vec2(.06, .38)) / vec2(.86, .60), heel = (p - vec2(-.05, -.66)) / vec2(.66, .32); d = max(max(1. - length(toe), 1. - length(heel)), .7 - .7 * length((p - vec2(.02, -.2)) / vec2(.5, .55))); }
  d += (nz(p * 6. + seed) - .5) * .30; float k = smoothstep(.0, .20, d - (1. - wet) * .45) * min(1., wet * 1.8); if (k < .01) discard; gl_FragColor = vec4(mix(vec3(1.), pow(vD.rgb, vec3(.62)), k), 1.); }` });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -1; return { mesh, at, form, dye };
}

/* ---------- крошки ---------- */
// Хлеб, зола, сахар, укроп. Лежат, пока не заденешь: разлетаются из-под ног, подскакивают от удара вниз и остаются где упали
function crumbs(map, U, S, ponds) {
  const list = []; let seed = 300; const rnd = () => hash(seed++, 53), wet = (x, z) => ponds.some(p => p.P.at(x + S.origin[0], z + S.origin[2]) > -.1);
  const strew = (part, n, wide, size, colors, long = 1) => { for (const b of map.parts.get(part) ?? []) for (let i = 0; i < n; i++) { const side = floor(rnd() * 4), t = rnd() * 1.2 - .1, far = .12 + rnd() * rnd() * wide, x = side < 2 ? side ? b.x1 + far : b.x0 - far : mix(b.x0, b.x1, t), z = side < 2 ? mix(b.z0, b.z1, t) : side === 2 ? b.z1 + far : b.z0 - far; drop(x, z, size, colors, long); } };
  const drop = (x, z, size, colors, long = 1) => { if (map.room(x, z) < .06 || wet(x, z)) return; list.push({ x, z, y: 0, vx: 0, vy: 0, vz: 0, r: size * (.45 + rnd() * rnd() * 1.1), a: rnd() * 6.283, w: 0, long, light: colors === ASH ? 1.45 : colors === SUGAR ? 1.25 : colors === DILL ? 1.35 : 1, c: new T.Color(colors[floor(rnd() * colors.length)]).multiplyScalar(.85 + rnd() * .3), on: false }); };
  const BREAD = ['#d9ae72', '#c08a4c', '#e8cb98', '#96602f'], ASH = ['#8f8b85', '#5d5954', '#b9b4aa'], SUGAR = ['#f6f1e6', '#fffaf0'], DILL = ['#4f7a34', '#6c9442'], CAKE = ['#7a4a2a', '#f1e3c9', '#5b3625'];
  strew('buhanka-srez', 90, 3.6, .11, BREAD); strew('buhanka', 50, 2.6, .10, BREAD); strew('olivye', 40, 2.4, .09, DILL, 2.8); strew('olivye', 16, 2.2, .12, ['#e9a04a', '#7fae4a', '#e2a19a']); strew('pepel', 60, 1.6, .06, ASH); strew('sahar', 14, 1.4, .045, SUGAR); strew('tort', 44, 2.4, .11, CAKE); strew('tarelka', 26, 1.8, .08, DILL, 2.6); strew('gazeta', 26, 1.8, .09, ['#c99a52', '#8f6a35']); strew('salo-doska', 26, 1.6, .09, BREAD); strew('kolbasa', 18, 1.6, .09, BREAD); strew('pizza', 30, 1.8, .10, BREAD);
  for (let i = 0, m = 0; i < 400 && m < 34; i++) { const x = (rnd() * 2 - 1) * 21, z = (rnd() * 2 - 1) * 39; if (rnd() > .12 + .88 * map.worn(x, z)) continue; m++; for (let k = 0; k < 9; k++) drop(x + (rnd() - .5) * 2.2, z + (rnd() - .5) * 2.2, .085, BREAD); }
  // Общие вершины: крошка гладкая и рваная, а не гранёная, и вершин меньше, чем было
  const n = list.length, raw = new T.IcosahedronGeometry(1, 1).attributes.position, base = new T.BufferGeometry(), spot = new Map(), P = [], I = []; for (let i = 0; i < raw.count; i++) { const v = [raw.getX(i), raw.getY(i), raw.getZ(i)], key = v.map(q => round(q * 50)).join(); if (!spot.has(key)) { const k = .66 + .56 * hash(round(v[0] * 9), round(v[1] * 9), round(v[2] * 9)); spot.set(key, P.length / 3); P.push(v[0] * k, v[1] * k, v[2] * k); } I.push(spot.get(key)); } const p = new T.Float32BufferAttribute(P, 3); base.setAttribute('position', p); base.setIndex(I); base.computeVertexNormals();
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', p); g.setAttribute('normal', base.attributes.normal); g.setIndex(base.index); const at = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), turn = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4), dye = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); at.setUsage(T.DynamicDrawUsage); turn.setUsage(T.DynamicDrawUsage); g.setAttribute('at', at); g.setAttribute('turn', turn); g.setAttribute('dye', dye); g.instanceCount = n;
  const put = i => { const c = list[i]; at.setXYZW(i, c.x, c.y, c.z, c.r); turn.setXYZW(i, c.a, c.w, c.long, 0); }; list.forEach((c, i) => { put(i); dye.setXYZ(i, c.c.r, c.c.g, c.c.b); });
  const H = headOf(glass()), m = new T.ShaderMaterial({ uniforms: { ...S.U, ...U }, vertexShader: `${H.v.replace('attribute vec3 color; attribute vec2 glass;', 'attribute vec4 at, turn; attribute vec3 dye; varying vec3 vO;')} ${SHAPE}
void main() { float q, c = cos(turn.x), s = sin(turn.x), e = cos(turn.y), f = sin(turn.y); mat3 R = mat3(c, 0., -s, 0., 1., 0., s, 0., c) * mat3(1., 0., 0., 0., e, f, 0., -f, e); float leaf = step(1.5, turn.z); vec3 k = mix(vec3(turn.z, .72, 1.), vec3(turn.z / 1.35, .20, .30), leaf), o = position * k; o.z += leaf * (.34 * position.x * position.x + .16 * sin(position.x * 5. + turn.x * 9.)); vO = position + at.w * 40.; vec3 h = skShape(at.xz, q); vec4 p = modelMatrix * vec4(R * o * at.w + vec3(at.x, at.y + h.x + at.w * .42, at.z), 1.); vP = p.xyz; vN = R * normalize(normal / k); vC = dye * (.55 + .45 * smoothstep(-.8, .6, position.y)); vL = svetAir(vP, vN); vS = stolSee * p; vG = vec2(0.); gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${H.f} varying vec3 vO; void main() { float sun = 1.; vec3 k = vS.xyz; if (all(greaterThan(k.xy, vec2(0.))) && all(lessThan(k.xy, vec2(1.)))) sun = texture(svetShade, vec3(k.xy, k.z - .0016)); vec3 n = normalize(vN), w = vO * 3.1; float pit = sin(w.x * 1.9 + sin(w.y * 2.3) * 1.6) * sin(w.y * 2.1 + sin(w.z * 1.7) * 1.8) * sin(w.z * 2.4 + sin(w.x * 2.) * 1.4); n = normalize(n + .5 * vec3(sin(w.y * 3.3 + w.z), sin(w.z * 2.9 + w.x), sin(w.x * 3.1 + w.y)) * .7); vec3 c = vC * (1. - .42 * smoothstep(.10, .55, pit)) * (vL + svetSunC * sun * max(0., dot(n, svetWay)) * .95); gl_FragColor = linearToOutputTexel(vec4(stolGrade(c), 1.)); }` }), mesh = new T.Mesh(g, m); mesh.frustumCulled = false;
  // Тень под каждой: без неё крошка висит
  const sg = new T.InstancedBufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1], 3)); sg.setIndex([0, 1, 2, 0, 2, 3]); sg.setAttribute('at', at); sg.setAttribute('turn', turn); sg.instanceCount = n; const shade = new T.Mesh(sg, new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8, vertexShader: `attribute vec4 at, turn; varying vec2 q; varying float k; ${SHAPE} void main() { float l; q = position.xz; k = 1. - smoothstep(0., .5, at.y); float c = cos(turn.x), s = sin(turn.x); vec2 p = q * vec2(1.75 * turn.z, 1.75) / mix(1., 1.6, step(1.5, turn.z)) * at.w; p = vec2(p.x * c + p.y * s, -p.x * s + p.y * c) + at.xz + vec2(.28, -.42) * at.w; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p.x, skShape(p, l).x + .008, p.y, 1.); }`, fragmentShader: 'varying vec2 q; varying float k; void main() { float r = max(0., 1. - length(q)); gl_FragColor = vec4(.10, .05, .025, r * (2. - r) * .48 * k); }' })); shade.frustumCulled = false; shade.renderOrder = -1;
  // Сетка по две клетки: рядом с дедом проверяем только ближних
  let busy = 0, late = []; const kick = (c, vx, vy, vz) => { c.vx = vx; c.vy = vy; c.vz = vz; if (!c.on) { c.on = true; busy++; } };
  const step = (men, rings, dt) => {
    for (const o of men) { if (!o.on) continue; const v = hypot(o.vx, o.vz); for (const c of list) { const dx = c.x - o.x, dz = c.z - o.z; if (dx > .5 || dx < -.5 || dz > .5 || dz < -.5 || c.y > .5) continue; const d = hypot(dx, dz) || .01; if (d > .42 || v < 1) continue; if (!c.on) kick(c, dx / d * v * .22 + o.vx * (.15 + rnd() * .35), min(3, .6 + v * .22 * rnd()), dz / d * v * .22 + o.vz * (.15 + rnd() * .35)); } }
    for (const r of rings) if (r.fresh) for (const c of list) { const dx = c.x - r.x, dz = c.z - r.z, d = hypot(dx, dz) || .01; if (d < 7) r.wait.push([c, max(0, (d - .5) / 15), dx / d, dz / d, (1 - d / 7) * r.power * 6]); } for (const r of rings) if (r.wait.length) r.wait = r.wait.filter(([c, t, x, z, p]) => { if (r.age < t) return true; kick(c, x * p * (1.1 + rnd()), 1.2 + p * (2.6 + 2.4 * rnd()), z * p * (1.1 + rnd())); return false; });
    // Облако чиха дошло до крошки: сорвалась. Лёгкое летит дальше и выше
    if (late.length) late = late.filter(q => { if ((q.t -= dt) > 0) return true; kick(q.c, q.x, q.y, q.z); return false; });
    if (!busy) return; for (let i = 0; i < n; i++) { const c = list[i]; if (!c.on) continue; c.vy -= 24 * dt; let x = c.x + c.vx * dt, z = c.z + c.vz * dt; c.y += c.vy * dt; if (c.y < 1.2 && map.flat.some(b => x > b.x0 - .05 && x < b.x1 + .05 && z > b.z0 - .05 && z < b.z1 + .05)) { c.vx *= -.35; c.vz *= -.35; x = c.x; z = c.z; } if (abs(x) > W - .15 || abs(z) > L - .15) { x = clamp(x, -W + .15, W - .15); z = clamp(z, -L + .15, L - .15); c.vx = c.vz = 0; } c.w += (abs(c.vx) + abs(c.vz)) * dt * 6; c.x = x; c.z = z;
      if (c.y <= 0) { c.y = 0; c.vy = c.vy < -1.6 ? -c.vy * .32 : 0; const k = exp(-dt * 9) * .86; c.vx *= k; c.vz *= k; if (!c.vy && abs(c.vx) + abs(c.vz) < .12) { c.on = false; busy--; } } put(i); } at.needsUpdate = turn.needsUpdate = true; };
  // g: порыв из chih.js, оси игры. Куда и как сильно дует, знает он сам, стены тоже учитывает
  const gust = (g, [X, Y, Z]) => { const far = g.range + .3, gx = g.x - X, gz = -g.z - Z; for (const c of list) { const dx = c.x - gx, dz = c.z - gz; if (dx > far || dx < -far || dz > far || dz < -far) continue; const v = g.at(c.x + X, c.y + Y + .15, -(c.z + Z)); if (!(v.k > .03)) continue; const q = c.light * (.55 + .5 * rnd()), top = min(1, 13 / (hypot(v.x, v.z) * q || 1)); late.push({ c, t: hypot(dx, dz, g.y - Y) / GUST, x: v.x * q * top + (rnd() - .5) * 1.2, y: min(6.5, (1 + 4.2 * sqrt(v.k) * (.4 + .6 * g.power) * (.5 + rnd())) * c.light), z: -v.z * q * top + (rnd() - .5) * 1.2 }); } };
  return { meshes: [mesh, shade], step, gust, count: n };
}

/* ---------- всё вместе ---------- */
// Что приходит на вход и что отдаём: stol/CHASTI.md
export const SKATERT = { skatert: () => {}, podol: () => {} }, SKATERT_INK = {}; // всё рисует makeSkatert
export function makeSkatert({ root: home, level, solid }) {
  const S = light.state, map = solid.map, { place } = S, [X, Y, Z] = S.origin, root = new T.Group(), lay = survey(S, level); root.position.set(X, Y, Z);
  const ponds = SPILLS.map(q => { const c = b => [(b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2], by = [...lay.parts.get(q.near) ?? []].sort((a, b) => { const d = v => q.at ? hypot(c(v)[0] - q.at[0], c(v)[1] + q.at[1]) : 0; return d(a) - d(b); })[0]; if (!by) return null; const [cx, cz] = c(by), want = [cx + q.by[0], cz - q.by[1]], [x, z] = q.pin ? want : lay.free(...want, 1.5), blobs = q.blobs.map(([a, b, r]) => [a, -b, r]).filter(([a, b, r]) => q.pin ? abs(x + a) < W + r * .3 && abs(z + b) < L + r * .3 : lay.room(x + a, z + b) > r * .55); // Дотекла до края: по ткани вниз бегут потёки разной длины, на конце капля
    for (const [k, half] of [[0, W], [1, L]]) for (const g of [-1, 1]) { const to = [x, z], wide = blobs.filter(b => (to[k] + b[k]) * g + b[2] > half + .1).flatMap(b => { const r2 = b[2] ** 2 - (half * g - to[k] - b[k]) ** 2; return r2 > 0 ? [[b[1 - k] - sqrt(r2), b[1 - k] + sqrt(r2)]] : []; }); if (!wide.length) continue; const lo = min(...wide.map(v => v[0])), hi = max(...wide.map(v => v[1])); for (const [f, long, r] of [[.14, 1.3, .17], [.42, 3.6, .24], [.66, .7, .15], [.90, 2.4, .20]]) { if ((hi - lo) < .9 && f !== .47) continue; for (let q = -.4; q <= long; q += r * .55) { const e = q / long, b = [0, 0, r * (e > .9 ? 1.05 : mix(1.5, .62, clamp(e * 2.2))), e > .86 ? .9 : 0]; b[k] = g * (half + q) - to[k]; b[1 - k] = mix(lo, hi, f) + .10 * sin(q * 2.1 + f * 9); blobs.push(b); } } }
 return { brew: q.brew, x, z, blobs, local: blobs.map(([a, b, r, k]) => [x + a, z + b, r, k]) }; }).filter(p => p?.blobs.length);

  /* вода: та же физика, что во дворе, только всё опущено на высоту стола */
  const news = [], low = o => { const v = { get x() { return o.p.x; }, get y() { return o.p.y - Y; }, get z() { return o.p.z; } }; return Object.create(o, { p: { get: () => o.p && v } }); }, lowMan = new WeakMap(), air = level.air, airLow = () => ({ get quakes() { return level.air.quakes; }, tremor: (x, z) => level.air.tremor(x, z), near: (x, y, z, r) => level.air.near(x, y + Y, z, r), at: (x, y, z, list) => level.air.at(x, y + Y, z, list) });
  let dice = 41; const rnd = () => (dice = dice * 16807 % 2147483647) / 2147483647; let wet = null, views = [], rains = [], foot = null;
  const wetLevel = { soft: ponds.map(p => ({ kind: 'puddle', at: [X + p.x, -(Z + p.z)], blobs: p.blobs.map(([dx, dz, r]) => [dx, -dz, r]) })), stuff: { list: [] }, things: { list: lay.things.map(low) }, solids: place.solids.filter(s => s.part && s.part !== 'skatert').map(s => ({ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, y0: s.y0 - Y, y1: s.y1 - Y })) };
  wet = makeWet(wetLevel, { air: airLow(), rnd, news, placeOf: () => place }); wet?.puddles.forEach((P, i) => { ponds[i].P = P; });

  const liveW = W * 2 * LIVE, liveL = L * 2 * LIVE, bump = new Float32Array(liveW * liveL), press = new Float32Array(liveW * liveL), rest = new Float32Array(liveW * liveL), liveData = new Uint8Array(liveW * liveL * 2).fill(0); for (let i = 0; i < liveData.length; i += 2) liveData[i] = 128;
  const liveTex = new T.DataTexture(liveData, liveW, liveL, T.RGFormat); liveTex.magFilter = liveTex.minFilter = T.LinearFilter; liveTex.needsUpdate = true;
  const NODES = 128, edgeData = new Uint16Array(NODES * 2), edgeTex = new T.DataTexture(edgeData, NODES, 1, T.RGFormat, T.HalfFloatType); edgeTex.magFilter = edgeTex.minFilter = T.LinearFilter; edgeTex.wrapS = T.RepeatWrapping; edgeTex.needsUpdate = true;
  const where = print(JSON.stringify([[...lay.parts].map(([k, list]) => [k, list.map(({ thing, ...b }) => b)]), S.place.roads ?? null, S.origin, ponds.map(p => p.local)])); // всё, от чего зависят складки и пятна: ящики, вещи, дорога, лужи
  const U = { skFold: { value: folds(take(`складки ${where}`, 'stol-skatert.js', () => countFolds(lay, ponds))) }, skLive: { value: liveTex }, skDirt: { value: stains(take(`пятна ${where}`, 'stol-skatert.js', () => countStains(lay))) }, skRump: { value: rumple(take('лён', 'stol-skatert.js', countRumple)) }, skEdge: { value: edgeTex }, skMen: { value: Array.from({ length: MEN }, () => new T.Vector4()) }, skRing: { value: Array.from({ length: RINGS }, () => new T.Vector4()) }, skJet: { value: Array.from({ length: JETS }, () => new T.Vector4()) }, skRun: { value: Array.from({ length: JETS }, () => new T.Vector4()) } };
  const sheet = clothMesh(S.solids[0], lay.worn), linen = clothMaterial(map, U), cloth = sheet.tops.map(g => { const m = new T.Mesh(g, linen); m.receiveShadow = true; m.frustumCulled = false; root.add(m); return m; });
  // Изнанка свисающего края: её видно с пола. Она же бросает тень под стол
  const back = new T.Mesh(sheet.back, new T.MeshBasicMaterial({ color: '#3b3228', side: T.BackSide })); back.position.y = -.07; back.castShadow = true; back.frustumCulled = false; root.add(back);
  // Прыгнул со стола: камера едет вниз у самого края, сквозь него и за складками ткани. Изнанка закрывала весь экран на треть секунды, поэтому оттуда её не рисуем. По взгляду, а не visible: у двоих камеры разные, а тень должна остаться
  back.onBeforeRender = (r, s, { position: p }) => { const out = max(abs(p.x - X) - W, abs(p.z - Z) - L); if (out > -1.5 && out < 1.6 && p.y < Y + .5 && p.y > Y - HANG - .5) sheet.back.setDrawRange(0, -1); }; back.onAfterRender = () => sheet.back.setDrawRange(0, Infinity); // не colorWrite: выключенный цвет для видеокарты Mac это другая сборка шейдера, и был бы рывок
  views = ponds.map(p => pondView(p, U, S)); for (const v of views) for (const m of v.meshes) { m.frustumCulled = false; root.add(m); }
  const bits = crumbs(lay, U, S, ponds); root.add(...bits.meshes);

  /* брызги и короны рисует тот же код, что во дворе: свет берём у стола, высоту прибавляем */
  const splashes = new T.Group(); if (wet) { foot = prints(U, 220); root.add(foot.mesh); const brown = d => { const p = ponds.find(p => hypot(d.x - p.P.mid.x, d.z - p.P.mid.z) < p.P.mid.reach + 2.5); return p ? BREW[p.brew].tint : null; };
    const ghost = { get flying() { return wet.flying; }, crowns: wet.crowns, drops: wet.drops.map(d => Object.create(d, { tint: { get: () => brown(d) } })) }; rains = [rain(splashes, ghost), crowns(splashes, ghost)];
    for (const { mesh } of rains) { const m = mesh.material; Object.assign(m.uniforms, S.U, { lite: { value: 1 } }); m.vertexShader = m.vertexShader.replaceAll('viewMatrix * ', 'viewMatrix * modelMatrix * '); m.fragmentShader = must(m.fragmentShader, 'vec3 svetTex(vec3 p) {', `vec3 svetTex(vec3 p) { p -= vec3(${X.toFixed(3)}, 0., ${Z.toFixed(3)});`).replaceAll('cameraPosition', `(cameraPosition - vec3(0., ${Y.toFixed(3)}, 0.))`).replaceAll('svetHaze(c, at)', 'c'); }
  }
  splashes.position.set(0, Y, 0); home.add(root, splashes);
  const muka = makeMuka({ root, S, U, lay, level, head: headOf(glass()), shape: SHAPE });

  /* живая ткань */
  let active = 0, time = 0, warm = 20; const rings = [], jets = [], men = new Map(), known = new WeakSet(), edge = Array.from({ length: NODES }, (_, i) => { const [x, z, ax, az] = edgeAt((i + .5) / NODES * ALL); return { x, z, ax, az, d: 0, v: 0, s: 0, w: 0 }; });
  // Бугор на ткани: длинный поперёк хода, острый по ходу
  const awake = new Uint8Array(liveL), wake = (a, b) => { awake.fill(1, a, b + 1); active = 1; }; /* считаем только те ряды ткани, где что-то шевелится */ const ruck = (x, z, a, long, wide, high) => { const c = cos(a), s = sin(a), r = long + .4, i0 = max(1, floor((x - r + W) * LIVE)), i1 = min(liveW - 2, ceil((x + r + W) * LIVE)), j0 = max(1, floor((z - r + L) * LIVE)), j1 = min(liveL - 2, ceil((z + r + L) * LIVE)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = (i + .5) / LIVE - W - x, dz = (j + .5) / LIVE - L - z, u = (dx * c + dz * s) / wide, v = (-dx * s + dz * c) / long; if (abs(v) >= 1) continue; const o = j * liveW + i, e = 1 - v * v; bump[o] = clamp(bump[o] + high * e * e * exp(-u * u), -BUMP * .6, BUMP * .95); } wake(j0, j1); };
  const flatten = (list, x, z, r, k) => { const i0 = max(0, floor((x - r + W) * LIVE)), i1 = min(liveW - 1, ceil((x + r + W) * LIVE)), j0 = max(0, floor((z - r + L) * LIVE)), j1 = min(liveL - 1, ceil((z + r + L) * LIVE)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = hypot((i + .5) / LIVE - W - x, (j + .5) / LIVE - L - z), v = k * soft(r, r * .5, d), o = j * liveW + i; if (v > list[o]) list[o] = v; } if (list === press) wake(j0, j1); };
  let sat = ''; const settle = () => { const key = lay.things.map(t => t.p ? `${round(t.p.x * 8)} ${round(t.p.z * 8)}` : '').join(); if (key === sat) return; sat = key; rest.fill(0); for (const t of lay.things) { if (!t.p) continue; const half = t.shape === 'box' ? t.size[1] / 2 : t.shape === 'ball' ? t.r : t.lie ? t.r : t.h / 2; if (t.p.y - half - Y > .5 || t.p.y < Y) continue; const r = t.shape === 'box' ? hypot(t.size[0], t.size[2]) / 2 : t.lie ? t.h * .5 : t.r; flatten(rest, t.p.x - X, -t.p.z - Z, r + .45, 1); } wake(0, liveL - 1); for (let i = 0; i < rest.length; i++) if (rest[i] > press[i]) press[i] = rest[i]; };
  let slow = 0, owed = 1, turnOf = 0; function fabric(people, dt) {
    if ((slow -= dt) < 0) { slow = .12; settle(); }
    const now = people.map((p, i) => { const o = p.hero, x = o.x - X, z = -o.z - Z, h = o.y - Y; let m = men.get(o); if (!m) men.set(o, m = { x, z, vx: 0, vz: 0, k: 0, owe: 0 }); const jump = hypot(x - m.x, z - m.z) > 2.2, vx = jump ? 0 : (x - m.x) / dt, vz = jump ? 0 : (z - m.z) / dt, on = !o.dead && abs(x) < W && abs(z) < L && h > -.2 && h < .3 && o.ground, near = !o.dead && h > -.2 && h < 1.6, ax = (vx - m.vx) / dt, az = (vz - m.vz) / dt;
      if (on && !jump) { flatten(press, x, z, .55, .85); const push = (ax * m.vx + az * m.vz), v0 = hypot(m.vx, m.vz); m.owe = push < -30 && v0 > 3 ? m.owe + -push / v0 * dt : m.owe * exp(-dt * 6); if (m.owe > 3.2) { const a = atan2(m.vz, m.vx); ruck(x + cos(a) * 1.0, z + sin(a) * 1.0, a, 1.5, .28, .085); ruck(x + cos(a) * 1.7, z + sin(a) * 1.7, a + .15, 1.1, .24, .055); m.owe = -2; } } // резко встал: ткань поехала перед ним гармошкой
      if (jump) m.owe = 0; Object.assign(m, { x, z, vx, vz, on }); m.k += ((near ? 1 : 0) - m.k) * min(1, dt * 14); if (i < MEN) U.skMen.value[i].set(x, z, m.k, 0); return m; }); for (let i = people.length; i < MEN; i++) U.skMen.value[i].z = 0;
    for (const q of level.air.quakes) { if (known.has(q)) continue; known.add(q); const x = q.x - X, z = q.z - Z, who = people.find(p => hypot(p.hero.x - q.x, -p.hero.z - q.z) < 2.5), h = (who?.hero.y ?? 1e9) - Y; if (abs(x) > W + 1 || abs(z) > L + 1 || h < -.5 || h > 14) continue; const power = h < .5 ? .24 : .10; rings.push({ x, z, age: 0, power, fresh: true, wait: [] }); if (rings.length > RINGS) rings.shift(); if (h < .5) for (let i = 0; i < 9; i++) { const a = i * .698 + rnd() * .4; ruck(x + cos(a) * 1.7, z + sin(a) * 1.7, a + PI / 2, .95, .17, .05 + .05 * rnd()); } for (const e of edge) { const d = hypot(e.x - x, e.z - z); if (d < 16) e.kick = [d / 15, (1 - d / 16) * power * 16]; } }
    // Чихнули: крошки срывает, по ткани бежит складка, под ноги расходится мягкое кольцо
    for (const g of level.chih?.gusts ?? []) { if (known.has(g)) continue; known.add(g); const x = g.x - X, z = -g.z - Z, h = g.y - Y; if (abs(x) > W + 4 || abs(z) > L + 4 || h < -.5 || h > 6) continue; bits.gust(g, S.origin); if (g.down) { if (h < 1.2 && abs(x) < W && abs(z) < L) { rings.push({ x, z, age: 0, power: .07 + .10 * g.power, fresh: false, wait: [] }); if (rings.length > RINGS) rings.shift(); } continue; }
      const flat = hypot(g.dx, g.dz), low = 1 - soft(.7, 2.2, h + g.dy * 2.5); if (flat < .3 || low < .05) continue; jets.push({ x, z, dx: g.dx / flat, dz: -g.dz / flat, run: 0, power: (.07 + .29 * g.power) * low, end: min(6.5, g.hit?.d ?? 99) * flat }); if (jets.length > JETS) jets.shift(); }
    while (jets[0] && jets[0].run > jets[0].end + 1.2) jets.shift(); for (let i = 0; i < JETS; i++) { const j = jets[i]; if (!j) { U.skRun.value[i].y = 0; continue; } j.run += GUST * dt; U.skJet.value[i].set(j.x, j.z, j.dx, j.dz); U.skRun.value[i].set(j.run, j.power, j.end, 0); }
    bits.step(now, rings, dt); for (const r of rings) { r.fresh = false; r.age += dt; } while (rings[0]?.age > 1.8 && !rings[0].wait.length) rings.shift(); for (let i = 0; i < RINGS; i++) { const r = rings[i]; U.skRing.value[i].set(r?.x ?? 0, r?.z ?? 0, r?.age ?? 0, r && r.age < 1.8 ? r.power : 0); }
    if (active && (owed += dt) > 1 / 32) { let top = 0; const k = exp(-owed / 9), q = exp(-owed / 3.5); owed = 0; /* ткань расправляется медленно, тридцати раз в секунду хватает */ for (let j = 0; j < liveL; j++) { if (!awake[j]) continue; let most = 0; for (let i = j * liveW, e = i + liveW; i < e; i++) { const b = bump[i] *= k, r = rest[i], p = press[i] = r + (press[i] - r) * q; const t = abs(b) + (p - r); if (t > most) most = t; liveData[i * 2] = b * (127 / BUMP) + 128.5; liveData[i * 2 + 1] = p * 255; } if (most < .003) awake[j] = 0; else if (most > top) top = most; } liveTex.needsUpdate = true; if (top < .003) active = 0; }
    // Край: каждая полоска ткани как тяжёлый маятник, соседи тянут друг друга. Дует общий воздух: сквозняк, бег рядом, чих
    const h = min(dt, .02), mine = turnOf = (turnOf + 1) & 3; edge.forEach((e, i) => { const l = edge[(i + NODES - 1) % NODES], r = edge[(i + 1) % NODES]; if (e.out === undefined || (i & 3) === mine) { const list = level.air.puffs.length ? level.air.near(X + e.x, Y - 3, Z + e.z, 3) : [], w = level.air.at(X + e.x + e.ax * .5, Y - 2.5, Z + e.z + e.az * .5, list), w1 = w.x * e.ax + w.z * e.az, w2 = -w.x * e.az + w.z * e.ax; e.out = w1; e.side = w2; } let f = clamp(e.out, -14, 14) * .55 + .10 * sin(time * .7 + i * .35), g = clamp(e.side, -14, 14) * .3; if (e.kick) { e.kick[0] -= dt; if (e.kick[0] < 0) { e.v += e.kick[1]; e.kick = null; } } e.fv = -e.d * 7 - e.v * 1.5 + (l.d + r.d - 2 * e.d) * 9 + f; e.fw = -e.s * 8 - e.w * 1.8 + (l.s + r.s - 2 * e.s) * 9 + g; }); edge.forEach((e, i) => { e.v += e.fv * h; e.w += e.fw * h; e.d = clamp(e.d + e.v * h, -.25, 2.2); e.s = clamp(e.s + e.w * h, -1, 1); edgeData[i * 2] = T.DataUtils.toHalfFloat(e.d); edgeData[i * 2 + 1] = T.DataUtils.toHalfFloat(e.s); }); edgeTex.needsUpdate = true;
  }

  /* мокрое */
  let last = 0; const soles = new Map(), shown = new Map(); function water(here, people, balls, dt, reset) {
    if (!wet) return; const each = balls.length / people.length, limbs = each === 9, lowered = balls.map(b => ({ x: b.x, y: b.y - Y, z: b.z, r: b.r, px: b.px, py: b.py - Y, pz: b.pz })), folk = people.map(p => { let m = lowMan.get(p.hero); if (!m) { const o = p.hero; lowMan.set(o, m = Object.create(o, { y: { get: () => o.y - Y } })); } return { hero: m, events: p.events }; });
    news.length = 0; const n = max(1, ceil(dt * 125 - .05)); wet.step(here, folk, lowered, limbs, dt, n, dt / n, reset);
    for (const p of people) { const q = ponds.find(e => e.P.at(p.hero.x, -p.hero.z) > .04); if (q && p.hero.y - Y < .3) soles.set(p.hero, q.brew); }
    let i = 0; for (const s of wet.spots) { if (s.id > last || !shown.has(s.id)) { last = max(last, s.id); const by = s.kind ? people.reduce((a, b) => hypot(b.hero.x - s.x, -b.hero.z - s.z) < hypot(a.hero.x - s.x, -a.hero.z - s.z) ? b : a) : null, pond = by ? null : ponds.reduce((a, b) => hypot(b.P.mid.x - s.x, b.P.mid.z - s.z) < hypot(a.P.mid.x - s.x, a.P.mid.z - s.z) ? b : a); shown.set(s.id, BREW[by ? soles.get(by.hero) ?? 'voda' : pond.brew].stain); } const c = shown.get(s.id); foot.at.setXYZW(i, s.x - X, s.y, s.z - Z, s.a); foot.form.setXYZW(i, s.w, s.l, s.kind, s.wet); foot.dye.setXYZW(i, ...c, s.seed); i++; }
    if (shown.size > 600) { const ids = new Set(wet.spots.map(s => s.id)); for (const k of shown.keys()) if (!ids.has(k)) shown.delete(k); } foot.mesh.geometry.instanceCount = i; if (i) for (const a of [foot.at, foot.form, foot.dye]) a.needsUpdate = true;
    for (const e of news) level.alive?.news.push({ ...e, y: e.y + Y }); // звук берёт отсюда же, что и лужу во дворе
  }
  // Когда деды шагнули. Зовёт zhivoe.js: там уже есть шары на костях, воздух и список звуков
  function live(here, people, balls, dt, reset) { if (here !== place || !dt) return; time += dt; fabric(people, dt); water(here, people, balls, dt, reset); muka?.live(people, balls, dt, reset, e => level.alive?.news.push(e)); }
  (level.lively ??= []).push(live);
  // Каждый кадр, перед рисованием
  function step() { const first = warm > 0; if (first && !--warm) for (const m of [...cloth, ...views.flatMap(v => v.meshes)]) m.frustumCulled = true; for (const v of views) v.draw(first); muka?.step(first); for (const r of rains) { r.draw(); if (first) { r.mesh.visible = true; r.mesh.geometry.instanceCount = max(1, r.mesh.geometry.instanceCount); } else r.mesh.visible = r.mesh.geometry.instanceCount > 0; } if (foot && first) foot.mesh.geometry.instanceCount = max(1, foot.mesh.geometry.instanceCount); }
  return { step, muka, ponds, bits, wet, edge, lay, state: { U, bump, press, rings, get active() { return active; } } };
}
