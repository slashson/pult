// Рисунки экранов: логотип, рисованные буквы и цифры, звучики, портреты, рамы, занавес, вата, ноты, ладони.
// Каждый рисунок описан кривыми, объём и свет добавляет hud-relief.js. Размеры в точках макета 1920×1080, k: во сколько раз крупнее печь.
import { relief, mount, shape, sheet, pen, mix, hash, clamp, INK } from './hud-relief.js';
export { sheet, mix, hash, clamp, INK };
import { face as portrait } from './marks.js';

export const CREAM = '#fff3dc', GOLD = '#ffc531';
export const fonts = () => Promise.all([['800 100px Unbounded', 'Аа12'], ['700 40px "Golos Text"', 'Аа12'], ['500 40px "Golos Text"', 'Аа12']].map(([f, t]) => document.fonts.load(f, t)));
export const make = (w, h, k, draw) => { const c = sheet(w * k, h * k), g = pen(c); g.scale(k, k); g.lineJoin = g.lineCap = 'round'; draw(g); return c; };
export const over = (a, ...more) => { const g = a.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); for (const b of more) g.drawImage(b, 0, 0); return a; };
export const P = d => new Path2D(d);

/* ---------- логотип: у каждой буквы раструбы вместо ног, у одной «Р» рог Рама, у другой хвост Тары ---------- */
const LETTERS = {
  T: { w: 200, d: 'M4 20C38 34 66 38 98 37C130 36 162 28 192 8C202 28 206 52 203 76C176 64 150 62 126 65C122 104 128 146 154 194C122 206 78 206 44 198C70 146 76 104 72 67C48 66 24 73 3 86C-3 62-2 40 4 20Z' },
  A: { w: 206, d: 'M72 10C92 0 116-1 136 7C148 64 172 130 206 188C186 203 158 207 132 202C130 188 127 175 123 163C108 158 92 159 78 165C74 178 70 191 66 204C42 208 16 203-2 190C34 132 58 68 72 10ZM101 66C94 86 89 101 85 119C95 123 108 122 117 117C113 100 107 84 101 66Z' },
  P: { w: 188, d: 'M8 18C42 4 76 0 102 3C104 60 98 110 92 146C93 166 99 182 110 197C78 208 34 208 4 199C18 140 20 78 8 18Z' },
  M: { w: 246, d: 'M2 196C20 132 26 72 20 16C44 4 74 3 94 10C102 38 112 62 123 84C134 60 146 36 154 8C176 0 204 2 226 12C220 70 228 130 246 190C220 205 190 206 166 200C167 172 165 144 160 118C150 136 141 152 131 166C124 171 116 171 109 166C98 151 89 136 81 118C78 146 77 174 80 202C54 208 24 205 2 196Z' },
};
// Труба вдоль точек, тоньше к концу
export const coil = (cx, cy, r0, r1, a0, turns, way = 1, n = 80) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1), a = a0 + way * t * turns * Math.PI * 2, r = r0 + (r1 - r0) * Math.pow(t, .8); return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, t]; });
// С контуром: каждый следующий виток ложится поверх прошлого
export const rope = (g, pts, wide, color, ink = 5) => { for (let i = 1; i < pts.length; i++) { const s = pts.slice(Math.max(0, i - 4), i + 1), t = s.at(-1)[2]; g.strokeStyle = INK; g.lineWidth = wide(t) + ink * 2; g.beginPath(); g.moveTo(s.at(-2)[0], s.at(-2)[1]); g.lineTo(s.at(-1)[0], s.at(-1)[1]); g.stroke(); tube(g, s, wide, color); } };
export const tube = (g, pts, wide, color) => { for (let i = 1; i < pts.length; i++) { const [x0, y0, t] = pts[i - 1], [x1, y1] = pts[i]; g.strokeStyle = typeof color === 'function' ? color(t, i) : color; g.lineWidth = wide(t); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } };

function letterPlate(w, h, k, path, { top, low, rim = 9, seed = 0, deep = 20, round = 17, dots = false, shadow = .5 }) {
  const mask = make(w, h, k, g => { g.fillStyle = '#fff'; path(g); });
  const brass = relief(shape(mask, '#d98a2b', rim * k), { round: rim * k * .95, metal: 1, gloss: 60, shine: .7, rough: .4 * k, fat: .1, seed, k }), face = pen(mask);
  face.globalCompositeOperation = 'source-in'; const q = face.createLinearGradient(0, h * .14, 0, h * .86); q.addColorStop(0, top); q.addColorStop(1, low); face.fillStyle = q; face.fillRect(0, 0, w, h); face.globalCompositeOperation = 'source-atop'; dots && dots(face);
  const seat = shape(mask, '#4a1236', 1.6 * k); relief(mask, { round: round * k, high: .95, fat: .42, gloss: 26, shine: .5, rough: .6 * k, paint: .22, seed: seed + 5, k });
  return mount(over(brass, seat, mask), { ink: Math.min(2.6, 1.1 + rim * .2) * k, deep: deep * k, near: '#a8461d', far: '#3a0f40', shadow, blur: rim * 1.7 * k, drop: rim * 1.4 * k });
}
const HEAT = [['#fff0a0', '#ff9a24'], ['#ffe27a', '#ff7a22'], ['#ffd062', '#ff5a2c'], ['#ffc04e', '#f8402f'], ['#ffd062', '#ff5a2c'], ['#ffe27a', '#ff7a22'], ['#fff0a0', '#ff9a24']];
const WORD = [['T', 0, 26, .92, -7], ['A', 176, 6, 1.02, 4], ['P', 356, 30, 1.0, -4], ['A', 528, -14, 1.24, 2], ['P', 758, 26, 1.02, 5], ['A', 932, 8, 1.0, -5], ['M', 1112, 24, .98, 6]];
// Буквы логотипа по отдельности: [{ el, x, y, w, h }] на поле 1420×360, чтобы каждая могла скакать сама
export const LOGO = { w: 1440, h: 380 };
export function logoLetters(k = 1) {
  return WORD.map(([id, x, y, s, turn], i) => {
    const L = LETTERS[id], pad = 46, w = L.w * s + pad * 2 + (id === 'P' ? 18 : 0), h = 210 * s + pad * 2 + 20, [top, low] = HEAT[i], put = g => { g.translate(pad, pad); g.scale(s, s); };
    let el = letterPlate(w, h, k, g => { g.save(); put(g); g.fill(P(L.d), 'evenodd'); g.restore(); }, { top, low, seed: i * 7 });
    if (id === 'P') { // пузо буквы: рог или хвост
      const ram = i === 2, pts = coil(106, 74, 50, 7, -2.75, 1.62), wide = t => 40 - t * 25, body = make(w, h, k, g => { put(g); rope(g, pts, wide, ram ? '#e8a030' : (t => (t * 17 | 0) % 2 ? '#7a2850' : '#fff0d4'), 3); });
      relief(body, { k, round: 15 * k, high: 1, fat: .12, lines: true, metal: ram ? 1 : 0, gloss: ram ? 60 : 22, shine: ram ? .7 : .35, rough: (ram ? .5 : 1) * k, seed: 40 + i });
      over(el, mount(over(shape(body, '#3a0f40', 1.6 * k), body), { ink: k, deep: 14 * k, near: '#7a2c1c', far: '#3a0f40', shadow: 0 }));
    }
    return { el, x: x + 20 - pad, y: y + 60 - pad, w, h, turn, i };
  });
}
// Клякса краски под словом
export function splash(w, h, k, color, seed = 1) {
  const el = make(w, h, k, g => { g.fillStyle = color; g.translate(w / 2, h / 2); const n = 46, r = i => 1 + (hash(i * 3.1 + seed) - .5) * .34 + (hash(i * 7.7 + seed) > .8 ? .2 : 0), X = w * .4, Y = h * .32; const p = i => { const a = i / n * 6.2832, q = r((i + n) % n); return [Math.cos(a) * X * q, Math.sin(a) * Y * q]; };
    g.beginPath(); for (let i = 0; i <= n; i++) { const [x, y] = p(i), [u, v] = p(i + 1); g[i ? 'quadraticCurveTo' : 'moveTo'](...(i ? [x, y, (x + u) / 2, (y + v) / 2] : [(x + u) / 2, (y + v) / 2])); } g.fill();
    for (let i = 0; i < 26; i++) { const a = hash(i + seed * 5) * 6.2832, q = 1.12 + hash(i * 2 + seed) * .2; g.beginPath(); g.ellipse(Math.cos(a) * X * q, Math.sin(a) * Y * q * 1.12, 4 + hash(i * 5 + seed) * 13, 4 + hash(i * 5 + seed) * 10, a, 0, 7); g.fill(); } });
  return relief(el, { round: 13 * k, high: .7, fat: .06, gloss: 30, shine: .5, rough: .8 * k, paint: .3, seed, k });
}
export function logo(k = 1) {
  const out = sheet(LOGO.w * k, LOGO.h * k), g = out.getContext('2d');
  for (const l of logoLetters(k)) { g.save(); g.translate((l.x + l.w / 2) * k, (l.y + l.h / 2) * k); g.rotate(l.turn * Math.PI / 180); g.drawImage(l.el, -l.w / 2 * k, -l.h / 2 * k); g.restore(); }
  return out;
}


/* ---------- рисованные буквы: шрифт «Пульта», но вырезан руками ---------- */
export const PAINTS = {
  sun: ['#fff2ae', '#ff9a26'], fire: ['#ffd56a', '#f8452f'], cream: ['#fffdf0', '#ffd99a'], mint: ['#e4ffcf', '#27b98e'], sea: ['#c8fff4', '#1f9fd0'], berry: ['#ffc4e4', '#d53a93'], sleep: ['#c9d3ff', '#6a72d6'],
};
const probe = pen(sheet(8, 8)), FONT = '800 200px Unbounded';
const boxes = new Map();
function measure(ch) { let b = boxes.get(ch); if (!b) { probe.font = FONT; const m = probe.measureText(ch); boxes.set(ch, b = { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent }); } return b; }
const CAP = 142, plates = new Map(); // высота прописной при 200 точках; вылепленные буквы: одна и та же второй раз не лепится
// Буква высотой size (для прописной). Сужена, у каждой свой наклон, рост и завал боков. Возвращает { w, h, step, pad, base, bake, has }: step сколько места занимает, base где строка от верха, bake() лепит (десяток-другой миллисекунд), has() уже ли вылеплена
export function letter(ch, { size = 160, k = 1, paint = 'sun', seed = 0, deep = .1, rim = .05, wild = 1, squeeze = .8, shadow = .5 } = {}) {
  const b = measure(ch), z = size / CAP, r = n => hash(seed * 13.7 + n) * 2 - 1, grow = 1 + r(1) * .07 * wild, zx = z * squeeze * (1 + r(2) * .05 * wild), zy = z * grow, pad = size * .24 + 5, iw = (b.l + b.r) * zx, ih = (b.up + b.down) * zy, w = iw + pad * 2, h = ih + pad * 2 + size * deep;
  const fan = r(3) * .1 * wild, lean = r(4) * .07 * wild, curl = r(5) * .035 * wild;
  const key = [ch, size.toFixed(1), k, paint, seed, deep, rim, wild, squeeze, shadow].join(), has = () => plates.has(key), bake = () => { let el = plates.get(key); if (!el) { plates.set(key, el = cut()); if (plates.size > 300) plates.delete(plates.keys().next().value); } return el; };
  function cut() {
  const flat = make(w, h, k, g => { g.translate(pad + b.l * zx, pad + b.up * zy); g.scale(zx, zy); g.font = FONT; g.fillStyle = '#fff'; g.fillText(ch, 0, 0); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeText(ch, 0, 0); });
  const [top, low] = Array.isArray(paint) ? paint : PAINTS[paint];
  return letterPlate(w, h, k, g => { // построчно: верх шире низа или наоборот, лёгкий изгиб
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); const H = flat.height, W = flat.width; for (let y = 0; y < H; y++) { const t = y / H - .5, s = 1 + fan * t * 2, dx = (-lean * t * H) + Math.sin(t * 5) * curl * H; g.drawImage(flat, 0, y, W, 1, W / 2 - W / 2 * s + dx, y, W * s, 1.6); } g.restore();
  }, { top, low, rim: size * rim, deep: size * deep, round: size * .085, seed, shadow });
  }
  return { bake, has, ch, w, h, step: iw, pad, base: pad + b.up * zy, tall: ih };
}
// Слово: [{ ...буква, x, y }], ширина строки. Пробел это место. tilt в градусах
export function word(text, o = {}) {
  const size = o.size ?? 160, gap = size * (o.gap ?? .075), list = []; let x = 0;
  [...text].forEach((ch, i) => { if (ch === ' ') { x += size * .5; return; } const q = letter(ch, { ...o, seed: (o.seed ?? 0) + i * 3 + ch.charCodeAt(0) }), n = hash((o.seed ?? 0) + i * 5.3) * 2 - 1; list.push({ ...q, x: x - q.pad, y: -q.base + n * size * .045 * (o.wild ?? 1), tilt: (hash(i * 9.1 + (o.seed ?? 0)) * 2 - 1) * 5 * (o.wild ?? 1), i }); x += q.step + gap; });
  return { list, w: Math.max(0, x - gap), size };
}
// Сколько займёт строка, не рисуя её
export const widthOf = (text, size, squeeze = .8, gap = .075) => [...text].reduce((x, ch) => { if (ch === ' ') return x + size * .5; const b = measure(ch); return x + (b.l + b.r) * size / CAP * squeeze + size * gap; }, -size * gap);

/* ---------- звучики: у каждого свой голос и свой силуэт ---------- */
const line = (d, w, c = INK) => ['path', d, 'none', c, w], blob = (d, fill, w = 6) => ['path', d, fill, INK, w];
const face = (x, y, awake, r = 1, gap = 21) => awake
  ? [['ellipse', x - gap * r, y, 12 * r, 15 * r, '#fffdf6', INK, 5], ['ellipse', x + gap * r, y, 12 * r, 15 * r, '#fffdf6', INK, 5], ['ellipse', x - gap * r + 3, y + 2, 5.5 * r, 8 * r, INK], ['ellipse', x + gap * r - 2, y + 2, 5.5 * r, 8 * r, INK], ['ellipse', x - gap * r + 5, y - 2, 2.3 * r, 2.3 * r, '#fff'], ['ellipse', x + gap * r, y - 2, 2.3 * r, 2.3 * r, '#fff'], blob(`M${x - 15 * r} ${y + 21 * r}Q${x} ${y + 15 * r} ${x + 15 * r} ${y + 21 * r}C${x + 15 * r} ${y + 48 * r} ${x - 15 * r} ${y + 48 * r} ${x - 15 * r} ${y + 21 * r}Z`, '#8a1f4a', 5), ['ellipse', x, y + 35 * r, 7.5 * r, 5 * r, '#ff8fa3']]
  : [line(`M${x - 33 * r} ${y + 2}q${12 * r} ${10 * r} ${24 * r} 0M${x + 9 * r} ${y + 2}q${12 * r} ${10 * r} ${24 * r} 0`, 5.5), line(`M${x - 8 * r} ${y + 26 * r}q${8 * r} ${-6 * r} ${16 * r} 0`, 5)];
export const VOICES = [
  { id: 'bum', name: 'Бум', color: '#ff5a45', draw: a => [line('M66 44C54 26 44 22 34 22M134 44C146 26 156 22 166 22', 7), ['ellipse', 32, 22, 13, 12, '#fff0d4', INK, 6], ['ellipse', 168, 22, 13, 12, '#fff0d4', INK, 6], blob('M34 66C30 104 32 136 42 160C70 186 130 186 158 160C168 136 170 104 166 66Z', '#ff5a45'), blob('M34 66C34 38 166 38 166 66C166 90 34 90 34 66Z', '#fff0d4'), blob('M36 142C62 168 138 168 164 142L160 160C132 186 68 186 40 160Z', '#ffc531', 5), ...face(100, 108, a)] }, // барабан с палочками
  { id: 'gu', name: 'Гу', color: '#2fa8f0', draw: a => [blob('M84 62C84 46 70 34 52 28C70 12 130 12 148 28C130 34 116 46 116 62Z', '#ffc531'), ['ellipse', 100, 25, 40, 9, '#8a4a1a', INK, 5], blob('M100 54C140 54 172 98 172 134C172 170 140 184 100 184C60 184 28 170 28 134C28 98 60 54 100 54Z', '#2fa8f0'), ['ellipse', 100, 152, 42, 25, '#a8e6ff'], ...face(100, 108, a, 1.05)] }, // бас с раструбом на макушке
  { id: 'din', name: 'Динь', color: '#ffc531', draw: a => [['ellipse', 100, 178, 17, 14, '#d9702a', INK, 6], ['ellipse', 100, 26, 13, 12, '#fff0a0', INK, 7], blob('M100 36C142 36 152 70 154 104C156 132 166 146 180 156C174 178 26 178 20 156C34 146 44 132 46 104C48 70 58 36 100 36Z', '#ffc531'), line('M34 150C70 162 130 162 166 150', 5), ...face(100, 92, a)] }, // колокольчик
  { id: 'tren', name: 'Трень', color: '#4fcf6a', draw: a => [blob('M74 60C44 44 30 14 44 8C62 2 88 28 92 54Z', '#4fcf6a'), blob('M126 60C156 44 170 14 156 8C138 2 112 28 108 54Z', '#4fcf6a'), line('M52 18L82 52M148 18L118 52', 4, '#fff0d4'), blob('M100 46C138 46 158 74 158 104C158 118 150 124 150 134C172 146 160 184 100 184C40 184 28 146 50 134C50 124 42 118 42 104C42 74 62 46 100 46Z', '#4fcf6a'), ['ellipse', 100, 160, 34, 17, '#d8ffc0'], line('M84 146V174M95 144V177M106 144V177M117 146V174', 3.4), ...face(100, 94, a)] }, // струнный, с ушами
  { id: 'lya', name: 'Ля', color: '#ff6fb8', draw: a => [blob('M100 50C92 30 72 24 62 6C84 6 92 14 100 24C106 8 120 0 140 4C132 14 128 24 124 34C120 44 110 48 100 50Z', '#ffc531'), blob('M100 42C120 42 126 54 142 58C160 62 172 74 170 94C168 110 178 120 174 138C168 158 150 158 138 170C126 182 112 186 100 186C88 186 74 182 62 170C50 158 32 158 26 138C22 120 32 110 30 94C28 74 40 62 58 58C74 54 80 42 100 42Z', '#ff6fb8'), ['ellipse', 54, 126, 11, 8, '#ffb3d6'], ['ellipse', 146, 126, 11, 8, '#ffb3d6'], ...face(100, 102, a, 1.08)] }, // певун с хохолком
];
function trace(g, list) {
  for (const [kind, ...q] of list) {
    const p = new Path2D(); let fill, stroke, w; if (kind === 'path') { p.addPath(P(q[0])); [, fill, stroke, w] = q; } else { p.ellipse(q[0], q[1], q[2], q[3], 0, 0, 7); [, , , , fill, stroke, w] = q; }
    if (fill && fill !== 'none') { g.fillStyle = fill; g.fill(p); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(p); }
  }
}
const toSvg = list => `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${list.map(([kind, ...q]) => kind === 'path' ? `<path d="${q[0]}" fill="${q[1]}"${q[2] ? ` stroke="${q[2]}" stroke-width="${q[3]}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>` : `<ellipse cx="${q[0]}" cy="${q[1]}" rx="${q[2]}" ry="${q[3]}" fill="${q[4]}"${q[5] ? ` stroke="${q[5]}" stroke-width="${q[6]}"` : ''}/>`).join('')}</svg>`;
export const voiceSvg = (i, awake = true) => toSvg(VOICES[i % 5].draw(awake)); // плоский рисунок: годится и для телефона
export function voice(i, size, k, awake = true) {
  const z = size / 200, pad = size * .06, el = make(size + pad * 2, size + pad * 2, k, g => { g.translate(pad, pad); g.scale(z, z); trace(g, VOICES[i % 5].draw(awake)); });
  if (!awake) sleepy(el); relief(el, { k: z * k * 1.6, round: 17 * z * k, high: .9, fat: .3, lines: true, gloss: 24, shine: awake ? .6 : .2, rough: .7 * z * k, paint: .2, seed: i, dark: awake ? 1 : .7 }); return mount(el, { ink: 1.2 * k, shadow: .45, blur: 8 * k, drop: 4 * k });
}
// Перекрасить в цвета сна: всё синее, светлое остаётся светлым
export function sleepy(el, { deep = [26, 22, 92], mid = [78, 88, 206], high = [196, 212, 255] } = {}) {
  const g = pen(el), img = g.getImageData(0, 0, el.width, el.height), p = img.data; for (let i = 0; i < p.length; i += 4) { const v = (p[i] * .32 + p[i + 1] * .55 + p[i + 2] * .13) / 255, t = v < .5 ? v * 2 : v * 2 - 1, a = v < .5 ? deep : mid, b = v < .5 ? mid : high; p[i] = a[0] + (b[0] - a[0]) * t; p[i + 1] = a[1] + (b[1] - a[1]) * t; p[i + 2] = a[2] + (b[2] - a[2]) * t; } g.putImageData(img, 0, 0); return el;
}

/* ---------- портреты: сами герои с шарфом цвета игрока ---------- */
export async function bust(hero, color, size, k) { const img = await portrait(hero, color, Math.round(size * k)); return make(size, size, k, g => g.drawImage(img, 0, 0, size, size)); }
