// Предметы «Ночника»: облака из ваты, спящие плюшевые великаны, черепаха-ночник, мобиль, книжные горы, кроватка
import { alpha, ball, box, clamp, dice, glow, hash, lin, line, mix, rad, shape, TAU } from './world-kit.js';
import { bake, moon, planet, PLANETS, star } from './world-dream-sky.js';

// Свет или тень по краю фигуры изнутри: всё, что внутри неё, но вне её же сдвинутой копии. Мягкость набираем
// восемью тонкими слоями: настоящее размытие на таких больших картинках готовилось бы секунду
function edge(g, p, dx, dy, blur, color, a) {
  const n = 8, far = 1 + blur / Math.hypot(dx, dy); g.save(); g.clip(p); g.fillStyle = alpha(color, 1 - (1 - a) ** (1.6 / n));
  for (let i = 1; i <= n; i++) { const q = new Path2D(), k = i / n * far; q.rect(-3000, -3000, 6000, 6000); q.addPath(p, new DOMMatrix().translate(dx * k, dy * k)); g.fill(q, 'evenodd'); } g.restore();
}
const oval = (x, y, a, b, turn = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, turn, 0, TAU); return p; };
// Плюш: объём пятном света, бирюзовый край сверху слева, розовый отсвет снизу справа, ворс
function plush(g, p, x, y, r, [hi, mid, low], { rim = '#9df6ff', warm = '#ff9ade', k = 1, fur = 90 } = {}) {
  if (typeof p === 'string') p = new Path2D(p);
  g.fillStyle = rad(g, x - r * .35, y - r * .45, r * 1.65, [0, hi], [.45, mid], [1, low]); g.fill(p);
  edge(g, p, -16 * k, -20 * k, 15 * k, low, .75); edge(g, p, 7 * k, 9 * k, 7 * k, rim, .34); edge(g, p, -4 * k, -4 * k, 5 * k, warm, .24);
  if (fur) { g.save(); g.clip(p); const q = dice(x | 0, y | 0, r | 0); g.lineCap = 'round'; g.lineWidth = 2 * k; for (let i = 0; i < fur; i++) { const a = q() * TAU, d = Math.sqrt(q()) * r * 1.2, u = x + Math.cos(a) * d, v = y + Math.sin(a) * d; g.strokeStyle = q() > .5 ? alpha('#ffffff', .1) : alpha(low, .16); g.beginPath(); g.moveTo(u, v); g.quadraticCurveTo(u + q(-4, 4), v + 6 * k, u + q(-9, 9) * k, v + q(9, 17) * k); g.stroke(); } g.restore(); }
  return p;
}
const seam = (g, color, d, width = 4) => { g.save(); g.setLineDash([13, 9]); g.lineCap = 'round'; g.strokeStyle = color; g.lineWidth = width; g.stroke(new Path2D(d)); g.restore(); };
function lid(g, x, y, w, color, width = 7) { // закрытый глаз с ресницами
  g.strokeStyle = color; g.lineWidth = width; g.lineCap = 'round'; g.beginPath(); g.ellipse(x, y, w, w * .55, 0, .25, Math.PI - .25); g.stroke();
  for (const a of [.55, 1.05, 1.57, 2.09, 2.6]) { const u = x + Math.cos(a) * w, v = y + Math.sin(a) * w * .55; g.beginPath(); g.moveTo(u, v); g.lineTo(u + Math.cos(a) * w * .26, v + 3 + Math.sin(a) * w * .24); g.lineWidth = width * .62; g.stroke(); }
}
const NIGHT = '#26288c';
// Дальнее уходит в цвет ночи: заливка по уже нарисованному
function veil(g, w, h, top, low) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, 0, 0, g.canvas.height, top, low); g.fillRect(0, 0, g.canvas.width, g.canvas.height); g.restore(); }

// ---- вата ----
export const COTTON = { sky: ['#7480dc', '#5a5cc6', '#4640a6'], far: ['#6c78dc', '#474cb8', '#2d2a8c'], near: ['#4c4cae', '#332d88', '#1d1666'] };
// Мягкий клуб для ваты, по которой ходят: свет сверху слева, край растворяется в соседях
export function softPuff(g, x, y, s, hi, mid, low, a = 1) {
  g.fillStyle = rad(g, x, y + s * .12, s * 1.32, [0, alpha(low, 0)], [.62, alpha(low, 0)], [.78, alpha(low, .15 * a)], [1, alpha(low, 0)]); g.fillRect(x - s * 1.4, y - s * 1.3, s * 2.8, s * 2.8);
  g.fillStyle = rad(g, x - s * .22, y - s * .30, s * 1.12, [0, alpha(hi, a)], [.38, alpha(mix(hi, mid, .45), .8 * a)], [.75, alpha(mid, .35 * a)], [1, alpha(mid, 0)]); g.fillRect(x - s * 1.4, y - s * 1.5, s * 2.7, s * 2.7);
}
export function cotton(g, w, h, seed, [hi, mid, low]) { // середина низа в (0, 0). Верх клуба чёткий, низ тает в облаке
  const r = dice(seed, 91), list = [], p = new Path2D(), add = (x, y, s) => { list.push([x, y, s]); p.moveTo(x + s, y); p.arc(x, y, s, 0, TAU); };
  for (const [n, up, size] of [[3, .56, .38], [5, .34, .29], [6, .1, .2]]) for (let i = 0; i < n; i++) { const k = (i + .5) / n + r(-.05, .05), e = Math.sin(Math.PI * clamp(k * .9 + .05)) ** .8, s = h * size * (.5 + .62 * e) * r(.86, 1.2); add((k - .5) * (w - s) * (1 - up * .4), Math.min(-s * .8, -h * (.1 + up * e * r(.85, 1.1))), s); }
  p.roundRect(-w * .46, -h * .3, w * .92, h * .3, h * .15); g.fillStyle = lin(g, 0, -h, 0, 0, mix(hi, mid, .3), mid, low); g.fill(p); g.save(); g.clip(p); list.sort((a, b) => a[1] - b[1]);
  for (const [x, y, s] of list) {
    g.fillStyle = rad(g, x, y - s * .1, s * 1.4, [0, alpha(low, .34)], [.7, alpha(low, .26)], [1, alpha(low, 0)]); g.fillRect(x - s * 1.5, y - s * 1.6, s * 3, s * 1.9);
    ball(g, x, y, s, s, lin(g, x - s * .2, y - s, x + s * .2, y + s * .9, [0, hi], [.3, mix(hi, mid, .5)], [.62, alpha(mid, .5)], [1, alpha(mid, 0)]));
  }
  g.fillStyle = lin(g, 0, -h * .6, 0, 0, alpha(low, 0), alpha(low, .85)); g.fillRect(-w, -h * .6, w * 2, h); g.restore();
}
export const cloudOf = (tone, i) => { const w = [420, 560, 320, 680][i % 4], h = [170, 190, 140, 210][i % 4]; return { w: w + 80, h: h + 90, img: bake(`cotton-${tone}-${i % 4}`, w + 80, (h + 90) * 2, g => cotton(g, w, h, 17 + i % 4 * 7, COTTON[tone]), .8), top: h + 90 }; };
export function putCloud(g, tone, i, x, y, s = 1, flip = 1) { const c = cloudOf(tone, i); g.save(); g.translate(x, y); g.scale(s * flip, s); g.drawImage(c.img, -c.w / 2, -c.top, c.w, c.h * 2); g.restore(); }

// ---- великаны ----
const BLUE = ['#a8c4ff', '#5f7bea', '#2c2f9e'], LILAC = ['#d8c0ff', '#9474e0', '#46309a'], PINK = ['#ffd6f0', '#d593dc', '#6a429e'], PALE = ['#f4ecff', '#c4b4f4', '#6f5cc4'];
export const whaleBody = () => bake('whale', 1120, 640, (g, w, h) => {
  const body = 'M-440 34 C-452 -140 -300 -232 -84 -228 C130 -224 236 -118 352 -40 C380 -22 402 -16 424 -18 L430 36 C338 74 254 158 92 198 C-64 232 -240 226 -342 176 C-406 144 -436 98 -440 34 Z';
  plush(g, 'M20 120 C60 210 140 286 232 292 C268 294 262 256 236 214 C210 170 180 132 150 96 Z', 130, 190, 130, BLUE); const p = plush(g, body, -80, -20, 380, BLUE, { fur: 380 });
  g.save(); g.clip(p); const belly = plush(g, 'M-470 72 C-330 128 -120 134 60 82 C180 46 300 22 440 26 L440 320 L-470 320 Z', -130, 130, 330, PALE, { fur: 160, rim: '#ffffff' }); g.clip(belly); g.strokeStyle = alpha('#6f5cc4', .4); g.lineWidth = 7; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-420 + i * 14, 116 + i * 24); g.bezierCurveTo(-260, 164 + i * 24, -60, 158 + i * 20, 210 - i * 26, 92 + i * 22); g.stroke(); } g.restore();
  seam(g, alpha('#e8f2ff', .7), 'M-436 62 C-330 118 -120 124 60 72 C180 36 300 12 424 14', 4.5);
  lid(g, -286, 6, 34, '#232070', 8); ball(g, -232, 62, 40, 24, alpha('#ff8fd0', .5)); g.strokeStyle = '#232070'; g.lineWidth = 7; g.beginPath(); g.moveTo(-430, 56); g.quadraticCurveTo(-392, 84, -352, 74); g.stroke();
  plush(g, 'M-120 96 C-140 176 -90 262 -10 288 C26 298 34 262 22 226 C6 180 0 140 -4 100 Z', -60, 180, 120, BLUE); seam(g, alpha('#e8f2ff', .55), 'M-104 110 C-112 176 -74 238 -14 264');
  // звёздная карта на спине и пришитая заплата
  const dots = [[-150, -150], [-96, -176], [-44, -138], [10, -164], [60, -120], [22, -84], [130, -86], [196, -44]]; g.strokeStyle = alpha('#aefaff', .5); g.lineWidth = 3; g.beginPath(); dots.forEach(d => g.lineTo(...d)); g.stroke(); dots.forEach(([x, y], i) => { glow(g, x, y, 24, '#9ff8ff', .8); star(g, x, y, i % 3 ? 6 : 10, '#f2ffff', i); });
  g.save(); g.translate(-210, -128); g.rotate(-.3); box(g, -38, -34, 76, 68, 12, lin(g, 0, -34, 0, 34, '#ffc0e4', '#c86ac0')); star(g, 0, 0, 20, '#fff2c4'); g.setLineDash([9, 7]); g.strokeStyle = '#fff2fb'; g.lineWidth = 4; g.beginPath(); g.roundRect(-32, -28, 64, 56, 9); g.stroke(); g.restore();
  veil(g, w, h, alpha(NIGHT, .44), alpha(NIGHT, .62));
}, .9);
export const whaleTail = () => bake('whaletail', 360, 380, (g, w, h) => { // ось хвоста в (−110, 60)
  plush(g, 'M-128 20 C-90 -10 -84 -96 0 -146 C46 -172 78 -146 62 -96 C48 -56 20 -26 -6 -2 C40 -20 108 -14 134 32 C150 70 116 92 72 86 C10 78 -50 96 -124 90 Q-146 54 -128 20 Z', 0, -20, 150, BLUE); seam(g, alpha('#e8f2ff', .6), 'M-80 28 C-46 -10 -30 -60 22 -112 M-70 50 C-20 40 50 34 98 52'); seam(g, alpha('#e8f2ff', .7), 'M-104 24 Q-84 54 -100 86'); veil(g, w, h, alpha(NIGHT, .46), alpha(NIGHT, .56));
}, .9);
export const bear = () => bake('bear', 1040, 1240, (g, w, h) => { // спит на животе, пол на y = 0
  plush(g, 'M-80 4 C-110 -190 20 -366 210 -366 C400 -366 480 -190 462 4 Z', 200, -180, 280, LILAC, { fur: 260 }); seam(g, alpha('#f4e9ff', .5), 'M210 -360 C250 -260 252 -120 236 0');
  g.save(); g.translate(120, -262); g.rotate(-.35); box(g, -44, -40, 88, 80, 14, lin(g, 0, -40, 0, 40, '#8ff0e4', '#3f9fc8')); g.setLineDash([9, 7]); g.strokeStyle = '#e8fffb'; g.lineWidth = 4; g.beginPath(); g.roundRect(-37, -33, 74, 66, 10); g.stroke(); g.restore();
  plush(g, oval(404, -76, 92, 82), 404, -76, 92, LILAC); plush(g, oval(414, -70, 58, 54), 414, -70, 58, PALE, { fur: 20 }); for (const [x, y] of [[372, -128], [408, -142], [446, -132]]) ball(g, x, y, 14, 14, '#d9c8ff');
  for (const [x, y] of [[-318, -330], [16, -352]]) { plush(g, oval(x, y, 68, 66), x, y, 68, LILAC, { fur: 30 }); plush(g, oval(x + (x < 0 ? 6 : -6), y + 8, 40, 38), x, y, 42, PINK, { fur: 0 }); }
  plush(g, oval(-152, -206, 226, 186, -.05), -152, -206, 220, LILAC, { fur: 260 }); seam(g, alpha('#f4e9ff', .45), 'M-170 -388 C-176 -330 -174 -290 -166 -254');
  plush(g, oval(-160, -138, 108, 78), -160, -138, 106, PALE, { fur: 50, rim: '#ffffff' }); ball(g, -162, -178, 34, 24, rad(g, -172, -188, 46, '#7a5ac8', '#2a1c70')); ball(g, -174, -186, 9, 6, alpha('#ffffff', .7));
  g.strokeStyle = '#3a2784'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(-162, -156); g.lineTo(-162, -134); g.moveTo(-202, -126); g.quadraticCurveTo(-182, -104, -162, -132); g.quadraticCurveTo(-142, -104, -122, -126); g.stroke();
  lid(g, -262, -216, 36, '#3a2784', 8); lid(g, -56, -224, 36, '#3a2784', 8); ball(g, -304, -156, 38, 25, alpha('#ff8fd0', .55)); ball(g, -16, -166, 38, 25, alpha('#ff8fd0', .55));
  plush(g, oval(-346, -50, 116, 56, .06), -346, -50, 110, LILAC); plush(g, oval(26, -48, 124, 58, -.05), 26, -48, 116, LILAC); for (const x of [-420, -396, -372, 92, 68, 44]) line(g, alpha('#46309a', .6), 5, x, -40, x + 2, -18);
  // колпак свисает набок
  const cap = plush(g, 'M-286 -352 C-270 -500 -150 -584 -10 -566 C98 -550 170 -470 176 -386 C120 -450 60 -460 24 -372 Z', -90, -450, 200, ['#ffc4ea', '#e46cc4', '#7a2f9a'], { fur: 0 }); g.save(); g.clip(cap); for (let i = 0; i < 11; i++) star(g, -250 + i * 42, -400 - (i % 3) * 58, 12, alpha('#fff0b8', .95), i); g.restore();
  g.save(); g.translate(-134, -372); g.rotate(-.06); plush(g, (() => { const q = new Path2D(); q.roundRect(-178, -30, 356, 60, 30); return q; })(), 0, 0, 170, PALE, { fur: 60, rim: '#ffffff' }); g.restore(); plush(g, oval(180, -362, 42, 42), 180, -362, 42, PALE, { fur: 30, rim: '#ffffff' });
  veil(g, w, h, alpha(NIGHT, .46), alpha(NIGHT, .6));
}, .85);
export const bunny = () => bake('bunny', 640, 1320, (g, w, h) => { // спит сидя, обнимает светящуюся звезду
  plush(g, 'M-160 4 C-240 -80 -196 -300 -40 -322 C110 -330 206 -260 206 -120 C206 -50 190 -10 170 4 Z', 0, -150, 220, PINK, { fur: 200 });
  plush(g, 'M70 -520 C170 -600 262 -520 262 -400 C262 -320 246 -262 216 -240 C176 -230 160 -290 158 -340 C154 -400 130 -430 84 -440 Z', 200, -420, 130, PINK); plush(g, 'M124 -500 C184 -540 226 -480 228 -400 C228 -340 220 -296 206 -276 C188 -290 188 -350 180 -390 C170 -440 150 -460 118 -468 Z', 190, -420, 90, ['#ffe0ee', '#ff9fcf', '#a84fa8'], { fur: 0 });
  plush(g, oval(-14, -402, 172, 142, -.07), -14, -402, 170, PINK, { fur: 180 });
  plush(g, 'M-86 -520 C-180 -604 -276 -512 -270 -392 C-266 -310 -244 -248 -212 -232 C-172 -226 -164 -290 -164 -342 C-162 -400 -140 -430 -96 -446 Z', -210, -420, 130, PINK); plush(g, 'M-134 -504 C-190 -544 -236 -478 -236 -396 C-236 -336 -222 -286 -206 -268 C-190 -288 -192 -350 -186 -390 C-176 -444 -156 -462 -126 -472 Z', -200, -420, 90, ['#ffe0ee', '#ff9fcf', '#a84fa8'], { fur: 0 });
  lid(g, -82, -406, 30, '#5a2f8c', 7); lid(g, 58, -414, 30, '#5a2f8c', 7); shape(g, '#a8489c', 'M-30 -380 Q-12 -392 6 -382 Q2 -362 -12 -358 Q-26 -362 -30 -380 Z'); g.strokeStyle = '#5a2f8c'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(-12, -358); g.lineTo(-12, -344); g.moveTo(-36, -340); g.quadraticCurveTo(-24, -326, -12, -344); g.quadraticCurveTo(0, -326, 12, -342); g.stroke(); ball(g, -120, -362, 32, 20, alpha('#ff7fc0', .55)); ball(g, 98, -372, 32, 20, alpha('#ff7fc0', .55));
  for (const x of [-126, 134]) { plush(g, oval(x, -36, 104, 46), x, -36, 100, PINK); for (const q of [-46, -20, 6]) ball(g, x + (x < 0 ? q : -q), -56, 8, 8, alpha('#ffffff', .5)); }
  glow(g, 4, -178, 250, '#ffe9a0', .7); star(g, 4, -172, 104, lin(g, 0, -280, 0, -80, '#fffce4', '#ffe184', '#ffb56e'), .1); g.strokeStyle = alpha('#fffdf0', .8); lid(g, -26, -186, 15, '#b8644e', 5); lid(g, 30, -182, 15, '#b8644e', 5); g.lineWidth = 5; g.beginPath(); g.arc(2, -168, 12, .4, Math.PI - .4); g.stroke();
  plush(g, oval(-104, -168, 62, 40, .5), -104, -168, 60, PINK); plush(g, oval(114, -164, 62, 40, -.5), 114, -164, 60, PINK);
  veil(g, w, h, alpha(NIGHT, .46), alpha(NIGHT, .5)); glow(g, 4, -178, 210, '#ffd890', .34);
}, .85);
export const zed = () => bake('zed', 48, 48, g => { glow(g, 0, 0, 24, '#aef4ff', .4); line(g, '#eafcff', 5.5, -9, -10, 9, -10, -9, 10, 9, 10); }, 1.5);

// ---- черепаха-ночник и её лучи ----
export const turtle = () => bake('turtle', 640, 640, g => {
  glow(g, 0, -110, 300, '#48d8dc', .4); const skin = ['#6fb8b4', '#3f8a98', '#263f86'];
  for (const [x, a] of [[-120, .2], [116, -.2]]) plush(g, oval(x, -18, 56, 26, a), x, -18, 52, skin, { fur: 12 }); plush(g, 'M-150 -46 C-190 -50 -214 -34 -222 -16 C-196 -14 -170 -18 -146 -28 Z', -180, -34, 40, skin, { fur: 0 });
  plush(g, oval(196, -92, 62, 54, .1), 196, -92, 60, skin, { fur: 20 }); plush(g, 'M120 -30 C150 -34 168 -50 176 -66 L214 -40 C190 -14 150 -8 120 -10 Z', 160, -36, 50, skin, { fur: 0 }); lid(g, 184, -98, 13, '#17526a', 5); lid(g, 226, -96, 12, '#17526a', 5); g.lineWidth = 4; g.strokeStyle = '#17526a'; g.beginPath(); g.arc(208, -82, 9, .3, 2.8); g.stroke(); ball(g, 170, -74, 12, 8, alpha('#ff8fc8', .6)); ball(g, 236, -76, 11, 8, alpha('#ff8fc8', .6));
  const dome = new Path2D('M-156 -40 C-162 -190 -78 -240 0 -240 C78 -240 162 -190 156 -40 Z'); g.fillStyle = rad(g, 0, -110, 190, '#8fe8dc', '#46b8c4', '#2c74b8', '#3a349c'); g.fill(dome); edge(g, dome, 6, 8, 8, '#b8fff4', .3); edge(g, dome, -10, -10, 12, '#8a4af0', .55);
  g.save(); g.clip(dome); g.strokeStyle = alpha('#2a50c0', .4); g.lineWidth = 6; for (const d of ['M-50 -240 L-74 -150 L-40 -40', 'M50 -240 L74 -150 L40 -40', 'M-160 -118 L-74 -150 L74 -150 L160 -118']) g.stroke(new Path2D(d)); g.restore();
  for (const [x, y, s, a] of [[0, -190, 21, 0], [0, -98, 27, .3], [-104, -92, 19, .6], [104, -94, 19, -.4], [-74, -194, 13, .2], [76, -192, 13, .5]]) { glow(g, x, y, s * 2.1, '#fffbd0', .55); star(g, x, y, s, '#fff6cf', a); }
  box(g, -174, -58, 348, 36, 18, lin(g, 0, -58, 0, -22, '#8a68c4', '#6a489e', '#3c2a80'));
}, .9);
export const beams = i => bake(`beams${i}`, 1700, 2000, g => { // лучи вверх из (0, 0)
  const r = dice(i, 71); g.filter = 'blur(9px)'; const colors = i ? ['#ff9fe4', '#8fb0ff', '#ffe7a8'] : ['#7ff8e6', '#a8c0ff', '#7ff8e6'];
  for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * .33 + r(-.09, .09), s = r(.03, .085), R = r(700, 980), c = colors[k % 3]; g.fillStyle = rad(g, 0, 0, R, [0, alpha(c, .0)], [.1, alpha(c, .5)], [.45, alpha(c, .22)], [1, alpha(c, 0)]); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R, a - s, a + s); g.closePath(); g.fill(); }
}, .4);

// ---- книги ----
const COVERS = ['#4a54d8', '#8a4fd0', '#3a8fc8', '#c85ab8', '#5a3fb8', '#3fb0b8'];
export function bookPile(g, c, r, w, n) { // стопка, верх на −n*46, низ на 0
  for (let i = 0; i < n; i++) { const a = r.pick(COVERS), q = w * r(.8, 1), x = -q / 2 + r(-14, 14), y = -(i + 1) * 46, s = r() > .5; box(g, x, y, q, 44, 6, lin(g, 0, y, 0, y + 44, c(mix(a, '#ffffff', .3)), c(a), c(mix(a, '#140a48', .4)))); box(g, s ? x + 26 : x - 2, y + 8, q - 24, 28, 3, lin(g, 0, y + 8, 0, y + 36, c('#f6ecff'), c('#a898e0'))); for (let k = 0; k < 3; k++) { g.fillStyle = c('#6a58b8', .35); g.fillRect(s ? x + 30 : x, y + 14 + k * 7, q - 30, 1.6); } box(g, s ? x : x + q - 34, y, 34, 44, [s ? 12 : 3, s ? 3 : 12, s ? 3 : 12, s ? 12 : 3], c(mix(a, '#ffffff', .12))); g.fillStyle = c('#ffe6a8', .8); g.fillRect(s ? x + 8 : x + q - 26, y + 9, 18, 3.5); g.fillRect(s ? x + 8 : x + q - 26, y + 31, 18, 3.5); }
}
// Гора: раскрытая книга домиком, на гребне снег из ваты, между страниц светятся окошки
export function bookPeak(g, c, r, w, h, n) {
  const a = COVERS[n % COVERS.length], L = w * .56, R = w * .44, top = w * .03, at = (k, s) => s < 0 ? [-top - (L - top) * k, -h + h * k] : [top + (R - top) * k, -h + h * k];
  const right = new Path2D(`M${top} ${-h} L${R + 40} 90 L${w * .02} 200 L${-w * .05} 20 Z`), left = new Path2D(`M${-top} ${-h - 4} L${-L - 40} 72 L${-L + 60} 200 L${w * .06} 200 L${top} ${-h - 4} Z`);
  g.fillStyle = lin(g, 0, -h, R, 0, c('#cfc4ff'), c('#6a56c8')); g.fill(right); g.save(); g.clip(right); // листы веером
  for (let i = 0; i < 15; i++) line(g, c(i % 3 ? '#43309c' : '#ffffff', i % 3 ? .3 : .4), 2.6, top - 2, -h, R + 40 - i * w * .034, 96); g.fillStyle = lin(g, -w * .02, 0, R * .8, 0, c('#22146c', .75), c('#22146c', .1)); g.fillRect(-w, -h, w * 2, h * 2);
  for (let i = 0; i < 4; i++) if (r() > .25) { const k = .4 + i * .15, x = R * k * .5 + r(-8, 14), y = -h * (1 - k) + 26 + r(0, 16); glow(g, x + 8, y + 10, 44, '#ffc56e', .6); box(g, x, y, 15, 21, [8, 8, 2, 2], '#ffe2a0'); } g.restore();
  g.fillStyle = lin(g, -L, 0, 0, -h * .5, c(mix(a, '#ffffff', .08)), c(mix(a, '#ffffff', .4))); g.fill(left); g.save(); g.clip(left);
  const band = (k, s, q) => { const [x, y] = at(k, -1); line(g, c('#ffe9b0', q), s, x - 30, y - 8, w * .1, y + 26); }; band(.34, 8, .55); band(.39, 3, .55); band(.84, 8, .5); band(.89, 3, .45); star(g, -L * .36, -h * .36, w * .055, c('#ffe9b0', .7), .2); g.restore(); line(g, c('#ffffff', .55), 5, -top, -h - 3, -L - 38, 70);
  const [x0, y0] = at(.27, -1), [x1, y1] = at(.22, 1), snow = new Path2D(); snow.moveTo(x0 - 12, y0 + 4); snow.quadraticCurveTo(-top - w * .05, -h - 12, 0, -h - 17); snow.quadraticCurveTo(top + w * .05, -h - 12, x1 + 12, y1 + 4);
  for (let i = 0, m = 6; i < m; i++) { const k = (i + 1) / m, x = x1 + 12 + (x0 - x1 - 24) * k, y = y1 + (y0 - y1) * k - Math.sin(k * Math.PI) * h * .1, px = x1 + 12 + (x0 - x1 - 24) * (k - .5 / m); snow.quadraticCurveTo(px, y + h * (.05 + .06 * r()), x, y); } snow.closePath();
  g.fillStyle = lin(g, x0, 0, x1, 0, c('#ffffff'), c('#eeeaff'), c('#a79ef0')); g.fill(snow);
}

// ---- мобиль ----
const TOY = {
  saturn: g => planet(g, 44, PLANETS.saturn, 3), ocean: g => planet(g, 48, PLANETS.ocean, 5), plum: g => planet(g, 40, PLANETS.plum, 7), moon: g => moon(g, 50),
  star: g => { glow(g, 0, 0, 92, '#ffe08a', .6); star(g, 0, 0, 50, lin(g, 0, -50, 0, 50, '#fffbe0', '#ffdc78', '#ff9f7a')); star(g, -4, -5, 30, alpha('#ffffff', .3)); lid(g, -14, -2, 8, '#a8564e', 4); lid(g, 14, -2, 8, '#a8564e', 4); },
  rocket: g => { glow(g, 0, 0, 90, '#ff8fd0', .45); g.rotate(.35); shape(g, lin(g, 0, 40, 0, 92, '#fff3b0', '#ff9f6a', alpha('#ff5fa0', 0)), 'M-15 44 Q0 118 15 44 Z'); for (const s of [-1, 1]) shape(g, s < 0 ? '#ff7fc4' : '#a83aa0', `M${s * 22} 6 Q${s * 56} 26 ${s * 48} 58 L${s * 18} 42 Z`); shape(g, lin(g, -28, 0, 28, 0, '#ffffff', '#cfd4ff', '#6a62d8'), 'M0 -74 C34 -44 34 14 20 46 L-20 46 C-34 14 -34 -44 0 -74 Z'); shape(g, lin(g, -20, 0, 20, 0, '#ff9fd4', '#c8489c'), 'M0 -74 C15 -61 23 -46 27 -30 L-27 -30 C-23 -46 -15 -61 0 -74 Z'); ball(g, 0, -6, 14, 14, '#5a58d0'); ball(g, 0, -6, 9.5, 9.5, rad(g, -3, -9, 14, '#d8fff8', '#38c8d8')); },
};
export const TOYS = Object.keys(TOY);
export const toy = name => bake(`toy-${name}`, 210, 210, TOY[name], 1);

// Самолётик из тетрадного листа, нос вправо
export const plane = i => bake(`plane${i}`, 170, 120, g => {
  const [a, b, d] = [['#ffffff', '#c3ccff', '#7f86e4'], ['#ffe6f4', '#f0a4d8', '#a45cc0'], ['#e0fffa', '#8fe0e4', '#4a8fd0']][i]; g.lineJoin = 'round';
  shape(g, d, 'M72 4 L-58 14 L-40 34 Z'); shape(g, lin(g, -60, -40, 60, 0, a, b), 'M72 4 L-70 -38 L-46 10 Z'); shape(g, lin(g, -50, 30, 60, 0, b, a), 'M72 4 L-46 10 L-30 40 Z'); shape(g, d, 'M72 4 L-46 10 L-52 32 L-36 16 Z');
  g.save(); g.clip(new Path2D('M72 4 L-70 -38 L-46 10 Z')); for (let k = 0; k < 6; k++) line(g, alpha('#6f8cf0', .35), 1.6, -72 + k * 6, -30 + k * 8, 72, -8 + k * 5); g.restore(); line(g, '#ffffff', 2.5, 71, 4, -69, -37);
}, 1.2);

// ---- спинка кроватки ----
export function crib(g, c, w = 900) { // тихий силуэт: без светлых кромок, иначе верх кажется полкой
  const H = w / 2, post = x => { box(g, x - 20, -540, 40, 900, 14, lin(g, x - 20, 0, x + 20, 0, c('#5650b4'), c('#3a3294'), c('#231a70'))); ball(g, x, -566, 32, 32, rad(g, x - 10, -578, 52, c('#6a62c4'), c('#453a9e'), c('#271c76'))); box(g, x - 26, -544, 52, 15, 7, c('#4a42a6')); };
  for (let i = 1; i < 9; i++) { const x = -H + i * w / 9; box(g, x - 8, -430 - Math.sin(i / 9 * Math.PI) * 60, 16, 700, 7, lin(g, x - 8, 0, x + 8, 0, c('#4a44a8'), c('#332a8a'), c('#21186c'))); }
  g.fillStyle = lin(g, 0, -560, 0, -360, c('#4c46aa'), c('#372e90'), c('#292078')); g.fill(new Path2D(`M${-H} -430 C${-H * .55} -450 ${-H * .5} -556 0 -556 C${H * .5} -556 ${H * .55} -450 ${H} -430 L${H} -366 C${H * .6} -384 ${H * .42} -460 0 -460 C${-H * .42} -460 ${-H * .6} -384 ${-H} -366 Z`));
  glow(g, 0, -508, 90, '#ffd890', .3); star(g, 0, -508, 22, c('#ffe0a0', .8), .1); for (const q of [-1, 1]) star(g, q * w * .15, -490, 11, c('#8fe0e0', .7), q * .4);
  box(g, -H, -80, w, 50, 12, c('#2d257e')); post(-H); post(H);
}
