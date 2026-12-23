// Комната перед рассветом: вино и слива, янтарный торшер, книги, игрушки, в окне светает
import { alpha, ball, box, dice, glow, hash, lin, line, lineup, mix, painter, putAll, rad, shape, sheet, TAU } from './world-kit.js';
import { cloud, drawMoon, drawSky, drawStars } from './world-sky.js';

export const look = {
  shadow: '#1a0616', light: '#ffe2b0', deep: '#2a0d20', base: '#7a4030',
  cap: '#ffe2a6', capLow: '#d9954f', capHeight: 24, edge: '#fff3cd', frame: '#c07f45', frameWidth: 15,
  water: { top: 'rgba(255,120,140,.9)', mid: 'rgba(214,44,96,.94)', low: 'rgba(122,14,72,.97)', shine: '#ffe3e6', foam: null },
  mass, thing, trim, shelf,
};
const BOOKS = ['#d9574f', '#3f8f8a', '#e8a63f', '#5b5fa8', '#efe0c0', '#a8456a', '#6f9a5a', '#2f6f8f'];

function mass(g, x0, x1, h) { // книжный шкаф: полки через две клетки, на них тесно стоят книги
  g.fillStyle = '#4a1f2c'; g.fillRect(x0, 0, x1 - x0, h);
  for (let y = 120, j = 0; y <= h + 120; y += 120, j++) {
    let x = Math.floor(x0 / 600) * 600 - 600, i = 0, r = dice(x / 600 | 0, j, 9);
    for (; x < x1 + 60; i++) {
      if (x % 600 === 0) r = dice(x / 600 | 0, j, 9);
      const end = Math.floor(x / 600) * 600 + 600; let w = r(19, 42); if (end - x - w < 16) w = end - x;
      const H = r(62, 100), a = r.pick(BOOKS), gap = r() > .93;
      if (!gap) {
        const lean = r() > .94 ? .1 : 0; g.save(); g.translate(x, y); g.rotate(lean); box(g, 1, -H, w - 2, H, [5, 5, 0, 0], lin(g, 0, 0, w, 0, mix(a, '#ffffff', .22), a, mix(a, '#2a0d20', .45)));
        g.fillStyle = alpha('#ffe9b8', .75); const s = r(); if (s > .5) { g.fillRect(3, -H + 12, w - 6, 3); g.fillRect(3, -H + 18, w - 6, 2); g.fillRect(3, -20, w - 6, 3); } else if (w > 26) box(g, 6, -H * .72, w - 12, H * .32, 3, alpha('#ffe9b8', .7)); else ball(g, w / 2, -H + 18, 4, 4, alpha('#ffe9b8', .8)); g.restore();
      }
      x += w;
    }
    g.fillStyle = lin(g, 0, y - 122, 0, y - 60, 'rgba(26,6,22,.6)', 'rgba(26,6,22,0)'); g.fillRect(x0, y - 122, x1 - x0, 62);
    g.fillStyle = lin(g, 0, y, 0, y + 15, '#eab56f', '#8a4a35'); g.fillRect(x0, y, x1 - x0, 15);
  }
}
function thing(g, o, r) {
  const { x, y, w, h } = o, kind = h > 190 ? 0 : r();
  if (kind < .5) { // стопка книг плашмя
    const n = Math.round(h / 30), lh = h / n;
    for (let i = 0; i < n; i++) {
      const a = r.pick(BOOKS), yy = y + i * lh, flip = r() > .5; g.fillStyle = '#5a2436'; g.fillRect(x, yy, w, lh);
      box(g, x, yy + 4, w, lh - 8, 2, lin(g, 0, yy, 0, yy + lh, '#fff3d4', '#d9b98c')); g.fillStyle = 'rgba(140,80,60,.35)'; for (let q = 1; q < 3; q++) g.fillRect(x, yy + 4 + q * (lh - 8) / 3, w, 1.5);
      g.fillStyle = lin(g, 0, yy, 0, yy + lh, mix(a, '#ffffff', .25), a, mix(a, '#2a0d20', .3)); g.fillRect(x, yy, w, 5.5); g.fillRect(x, yy + lh - 5.5, w, 5); const sp = Math.min(w * .7, 150 + r() * 60); box(g, flip ? x + w - sp : x, yy, sp, lh - .5, flip ? [9, 0, 0, 9] : [0, 9, 9, 0]); g.fill();
      g.fillStyle = 'rgba(255,233,184,.8)'; const tx = flip ? x + w - sp + 20 : x + 20; g.fillRect(tx, yy + lh / 2 - 2, sp - 62, 4); g.fillRect(tx + sp - 52, yy + 6, 4, lh - 12);
    }
  } else if (kind < .78) { // картонная коробка
    g.fillStyle = lin(g, 0, y, 0, y + h, '#f3c98d', '#dba063', '#a96b45'); g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,246,214,.75)'; g.fillRect(x + w / 2 - 19, y, 38, Math.min(h, 46)); g.fillStyle = 'rgba(120,60,40,.35)'; g.fillRect(x, y + 14, w / 2 - 19, 2.5); g.fillRect(x + w / 2 + 19, y + 14, w / 2, 2.5);
    if (h > 80) { box(g, x + w * .16, y + h - 48, 40, 14, 7, '#7a3f34'); g.strokeStyle = '#a85f42'; g.lineWidth = 4; g.strokeRect(x + w - 58, y + h - 52, 30, 30); line(g, '#a85f42', 4, x + w - 43, y + h - 28, x + w - 43, y + h - 46); line(g, '#a85f42', 4, x + w - 50, y + h - 40, x + w - 43, y + h - 47, x + w - 36, y + h - 40); }
  } else { // деревянные кубики
    const n = Math.max(1, Math.round(w / h)), cw = w / n; for (let i = 0; i < n; i++) { const a = r.pick(['#e8685c', '#4fa79a', '#f0b04a', '#7a78c8']), q = x + i * cw; box(g, q + 1, y + 1, cw - 2, h - 2, 12, lin(g, 0, y, 0, y + h, '#ffe3ab', '#dda264')); const m = Math.min(cw, h) * .14; box(g, q + m, y + m, cw - m * 2, h - m * 2, 8, a); g.fillStyle = '#fff1cf'; const cx = q + cw / 2, cy = y + h / 2, s = Math.min(cw, h) * .2; if (i % 3 === 0) ball(g, cx, cy, s, s, '#fff1cf'); else if (i % 3 === 1) shape(g, '#fff1cf', `M${cx} ${cy - s} L${cx + s} ${cy + s * .8} L${cx - s} ${cy + s * .8} Z`); else box(g, cx - s, cy - s, s * 2, s * 2, 4, '#fff1cf'); }
  }
}
function trim(g, o, r, isThing) { // вязаная дорожка с кистями
  if (isThing || o.w < 300) return;
  for (let x = o.x + r(60, 260); x < o.x + o.w - 200; x += r(600, 1100)) {
    const w = Math.min(r(130, 260), o.x + o.w - x - 40), a = r.pick(['#d9574f', '#3f8f8a', '#a8456a']), y = o.y - 1; box(g, x, y, w, 36, [6, 6, 2, 2], lin(g, 0, y, 0, y + 36, mix(a, '#ffffff', .3), a)); g.fillStyle = '#ffe6b4'; g.fillRect(x, y + 1, w, 5); for (let q = 0; q < w - 12; q += 22) shape(g, '#ffe6b4', `M${x + q + 4} ${y + 21} l8 -8 l8 8 l-8 8 Z`);
    for (let q = 3; q < w - 3; q += 11) box(g, x + q, y + 34, 5, 12 + hash(q, o.seed) * 6, 2.5, '#ffdf9f');
  }
}
function shelf(g, o) {
  const { x, y, w } = o; for (const q of w > 150 ? [x + 32, x + w - 32] : [x + w / 2]) shape(g, lin(g, 0, y, 0, y + 52, '#e0a05c', '#8a4a35'), `M${q - 8} ${y + 14} h16 v34 q-8 10 -16 0 Z`);
  box(g, x + 1, y, w - 2, 21, 7, lin(g, 0, y, 0, y + 21, '#ffe0a2', '#dd9d58', '#9c5a3a')); box(g, x + 6, y + 1, w - 12, 5, 2.5, '#fff5d6'); line(g, 'rgba(110,50,40,.35)', 2, x + 14, y + 12, x + w * .5, y + 13, x + w - 14, y + 11);
}

// ---- мебель вдали ----
const wood = (g, c, x0, x1, a = '#c4825a') => lin(g, x0, 0, x1, 0, c(mix(a, '#ffffff', .22)), c(a), c(mix(a, '#2a0d20', .45)));
const commode = { w: 860, draw(g, c) { // тот самый комод: из ящика выглядывает носок
  box(g, -400, -40, 60, 44, 8, c('#6a3634')); box(g, 340, -40, 60, 44, 8, c('#6a3634')); box(g, -420, -690, 840, 660, 26, wood(g, c, -420, 420)); box(g, -446, -720, 892, 44, 16, lin(g, 0, -720, 0, -676, c('#f3bd86'), c('#a8644a')));
  for (let j = 0; j < 3; j++) for (const s of [-1, 1]) { const x = s < 0 ? -396 : 12, y = -650 + j * 204; box(g, x, y, 384, 182, 14, c('#7a3f3c')); box(g, x + 6, y + 4, 372, 170, 12, lin(g, 0, y, 0, y + 170, c('#e0a070'), c('#b06c4c'))); ball(g, x + 192, y + 88, 21, 21, c('#ffdf98')); ball(g, x + 186, y + 81, 7, 7, c('#ffffff', .8)); }
  box(g, 12, -650, 384, 34, 8, c('#3a1424')); shape(g, c('#ff8470'), 'M120 -620 L196 -620 L194 -540 Q190 -506 156 -498 Q126 -494 128 -524 L134 -548 Z'); g.fillStyle = c('#fff0d0'); g.fillRect(120, -622, 76, 18); g.fillRect(124, -590, 70, 9); glow(g, 210, -634, 210, '#ffc774', .5);
  box(g, -300, -900, 150, 180, 10, c('#f0c890')); box(g, -284, -884, 118, 148, 4, c('#5a86a0')); ball(g, -225, -808, 30, 34, c('#ffd9b8')); box(g, -262, -778, 76, 44, 20, c('#e0685c')); shape(g, wood(g, c, 160, 300, '#5a9a94'), 'M190 -720 C140 -800 200 -840 206 -880 L254 -880 C260 -840 320 -800 270 -720 Z'); for (const [x, y] of [[206, -960], [250, -990], [232, -920]]) { line(g, c('#5f8f5a'), 6, 230, -880, x, y); ball(g, x, y, 28, 28, c('#ffb3a0')); ball(g, x, y, 10, 10, c('#ffe08a')); }
} };
const clock = { w: 380, draw(g, c, r, a) { // напольные часы, маятник отдельно
  box(g, -150, -60, 300, 60, 10, wood(g, c, -150, 150, '#8a4a40')); box(g, -116, -760, 232, 710, 12, wood(g, c, -116, 116, '#a65f48')); box(g, -80, -700, 160, 560, 12, c('#3a1626')); box(g, -150, -1060, 300, 310, 20, wood(g, c, -150, 150, '#b86f50')); shape(g, wood(g, c, -170, 170, '#c98258'), 'M-170 -1050 Q-80 -1070 0 -1150 Q80 -1070 170 -1050 Z');
  ball(g, 0, -905, 116, 116, c('#e8b56a')); ball(g, 0, -905, 100, 100, c('#fff0d0')); for (let i = 0; i < 12; i++) { const q = i / 12 * TAU; ball(g, Math.cos(q) * 82, -905 + Math.sin(q) * 82, i % 3 ? 4 : 8, i % 3 ? 4 : 8, c('#6a3634')); } line(g, c('#4a1c30'), 9, 0, -905, -34, -940); line(g, c('#4a1c30'), 6, 0, -905, 14, -975); ball(g, 0, -905, 9, 9, c('#e0685c'));
  for (const x of [-46, 58]) box(g, x - 13, -480, 26, 90, 9, c('#d9a45a'));
} };
const bookcase = { w: 720, draw(g, c, r) {
  box(g, -340, -1120, 680, 1120, 14, wood(g, c, -340, 340, '#a86248')); for (let j = 0; j < 5; j++) { const y = -1086 + j * 214; box(g, -306, y, 612, 188, 6, c('#3f1828')); let x = -300; while (x < 270) { const w = r(24, 50), H = r(110, 172); if (r() > .12) box(g, x, y + 188 - H, w - 3, H, [6, 6, 0, 0], lin(g, x, 0, x + w, 0, c(r.pick(BOOKS)), c('#5a2438'))); x += w; } }
} };
const chair = { w: 860, flip: true, draw(g, c) { // кресло с пледом
  for (const x of [-290, 270]) shape(g, c('#6a3634'), `M${x - 24} -60 L${x + 24} -60 L${x + 12} 0 L${x - 12} 0 Z`); shape(g, lin(g, 0, -820, 0, -200, c('#6fb0a8'), c('#38708a')), 'M-280 -200 L-300 -620 C-300 -800 -190 -830 0 -830 C190 -830 300 -800 300 -620 L280 -200 Z');
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4 - (j % 2); i++) { const x = -165 + i * 110 + (j % 2) * 55, y = -720 + j * 88; ball(g, x, y, 9, 9, c('#234a68')); line(g, c('#234a68', .35), 4, x, y, x - 55, y + 88); line(g, c('#234a68', .35), 4, x, y, x + 55, y + 88); }
  box(g, -290, -350, 580, 170, 50, lin(g, 0, -350, 0, -180, c('#8cc9ba'), c('#3f7d90'))); box(g, -330, -210, 660, 160, 30, lin(g, 0, -210, 0, -50, c('#4a8c98'), c('#294f70'))); for (const s of [-1, 1]) box(g, s * 330 - 80, -470, 160, 420, 74, lin(g, s * 330 - 80, 0, s * 330 + 80, 0, c('#86c4b6'), c('#4a8f98'), c('#2c5474')));
  shape(g, lin(g, 0, -860, 0, -380, c('#ffd98c'), c('#e29a55')), 'M60 -842 L250 -826 L286 -420 Q230 -392 180 -418 Q130 -390 84 -414 Z'); g.strokeStyle = c('#fff0cc'); g.lineWidth = 9; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(70 + i * 5, -760 + i * 95); g.lineTo(262 + i * 7, -748 + i * 95); g.stroke(); }
} };
const lamp = { w: 520, over: 420, draw(g, c, r, a) { // торшер, главный свет комнаты
  const y = -900; g.save(); g.filter = 'blur(16px)'; g.fillStyle = lin(g, 0, y + 190, 0, 0, alpha('#ffc56e', .5), alpha('#ffab5a', 0)); g.beginPath(); g.moveTo(-160, y + 190); g.lineTo(160, y + 190); g.lineTo(400, 0); g.lineTo(-400, 0); g.fill(); g.restore();
  glow(g, 0, y + 120, 470, '#ffb95e', .75); box(g, -9, y + 160, 18, 880, 9, wood(g, c, -9, 9, '#e0a860')); shape(g, wood(g, c, -120, 120, '#c98a50'), 'M-120 0 Q-110 -34 0 -40 Q110 -34 120 0 Z');
  shape(g, lin(g, 0, y - 40, 0, y + 200, '#ffd891', '#ffbe66', '#ffe9ae'), `M-92 ${y - 30} L92 ${y - 30} L170 ${y + 196} L-170 ${y + 196} Z`); g.strokeStyle = 'rgba(200,100,60,.35)'; g.lineWidth = 4; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(i * 25, y - 28); g.lineTo(i * 46, y + 194); g.stroke(); } box(g, -174, y + 188, 348, 14, 7, '#fff0c4'); for (let i = 0; i < 24; i++) box(g, -168 + i * 14.4, y + 200, 5, 22, 2, '#ffc878');
} };
const ficus = { w: 460, over: 80, draw(g, c, r) {
  line(g, c('#8a5a44'), 18, 0, -180, -14, -460, 20, -700); for (let i = 0; i < 26; i++) { const k = i / 25, y = -280 - k * 560, s = i % 2 ? 1 : -1, L = (150 + r(-20, 40)) * (1.1 - k * .55); g.save(); g.translate(0, y); g.scale(s, 1); g.rotate(-.5 - k * .5 + r(-.2, .2)); shape(g, lin(g, 0, -40, 0, 40, c('#8fd08a'), c('#357a62')), `M0 0 C${L * .3} ${-L * .42} ${L * .85} ${-L * .3} ${L * 1.1} 0 C${L * .8} ${L * .24} ${L * .3} ${L * .22} 0 0 Z`); line(g, c('#c5ecae', .5), 3, 6, 0, L, -2); g.restore(); }
  shape(g, wood(g, c, -130, 130, '#e0a060'), 'M-130 -210 L130 -210 L98 0 L-98 0 Z'); for (let i = 0; i < 6; i++) line(g, c('#8a4a40', .5), 5, -120 + i * 4, -180 + i * 34, 120 - i * 4, -180 + i * 34); box(g, -142, -226, 284, 34, 14, c('#f3bd80'));
} };

// ---- игрушки на переднем столе ----
const teddy = { w: 430, flip: true, over: 20, draw(g, c) {
  const f = (x, y, a, b, k = '#d9995c') => ball(g, x, y, a, b, rad(g, x - a * .3, y - b * .4, a * 1.7, c(mix(k, '#ffffff', .3)), c(k), c(mix(k, '#3a1424', .5)))); f(-112, -480, 52, 52); f(112, -480, 52, 52); ball(g, -112, -476, 27, 27, c('#ffcf9e')); ball(g, 112, -476, 27, 27, c('#ffcf9e')); f(-150, -210, 50, 104); f(156, -200, 50, 104); f(0, -160, 150, 158); ball(g, 0, -140, 94, 104, c('#f3c691')); f(-104, -46, 74, 56); f(108, -46, 74, 56); ball(g, -112, -44, 38, 32, c('#f7d3a4')); ball(g, 116, -44, 38, 32, c('#f7d3a4')); f(0, -390, 144, 126);
  ball(g, 0, -350, 62, 48, c('#f7d3a4')); ball(g, 0, -376, 21, 15, c('#4a1c30')); ball(g, -56, -410, 13, 15, c('#2a0d20')); ball(g, 56, -410, 13, 15, c('#2a0d20')); ball(g, -52, -415, 4, 5, c('#ffffff')); ball(g, 60, -415, 4, 5, c('#ffffff')); g.strokeStyle = c('#4a1c30'); g.lineWidth = 5; g.beginPath(); g.moveTo(0, -362); g.quadraticCurveTo(-4, -334, -26, -336); g.moveTo(0, -362); g.quadraticCurveTo(4, -334, 26, -336); g.stroke(); shape(g, c('#e0554f'), 'M0 -272 L-72 -304 L-66 -236 Z M0 -272 L72 -304 L66 -236 Z'); ball(g, 0, -270, 18, 18, c('#ff8470')); line(g, c('#8a4a40'), 4, 60, -200, 92, -180); line(g, c('#8a4a40'), 4, 82, -206, 70, -174);
} };
const pyramid = { w: 340, draw(g, c) { box(g, -12, -400, 24, 390, 12, c('#ffe0a2')); ['#e8685c', '#f0b04a', '#6fae62', '#4f9fae', '#7a78c8', '#c8609a'].forEach((a, i) => { const w = 300 - i * 38, y = -58 - i * 56; box(g, -w / 2, y, w, 58, 29, lin(g, 0, y, 0, y + 58, c(mix(a, '#ffffff', .4)), c(a), c(mix(a, '#3a1424', .4)))); }); ball(g, 0, -414, 40, 40, rad(g, -12, -430, 66, c('#ffb0a0'), c('#d9484f'))); } };
const cubes = { w: 400, draw(g, c, r) { const one = (x, y, t, a, q) => { g.save(); g.translate(x, y); g.rotate(q); box(g, -85, -170, 170, 170, 18, lin(g, 0, -170, 0, 0, c('#ffe6b4'), c('#d79a60'))); box(g, -65, -150, 130, 130, 12, c(a)); g.fillStyle = c('#fff3d4'); g.font = '800 104px "Golos Text", sans-serif'; g.textAlign = 'center'; g.fillText(t, 0, -48); g.restore(); }; one(-94, 0, 'Н', '#4fa79a', 0); one(94, 0, 'С', '#e8685c', 0); one(4, -170, 'О', '#f0b04a', -.1); } };
const train = { w: 640, flip: true, draw(g, c) { const wheel = (x, s) => { ball(g, x, -s, s, s, c('#5a2438')); ball(g, x, -s, s * .7, s * .7, c('#f0b04a')); ball(g, x, -s, s * .25, s * .25, c('#5a2438')); };
  box(g, -300, -170, 230, 110, 14, wood(g, c, -300, -70, '#4fa79a')); for (const [x, a] of [[-250, '#f0b04a'], [-180, '#c8609a'], [-120, '#7a78c8']]) ball(g, x, -180, 42, 42, c(a)); box(g, -300, -176, 230, 60, 10, c('#5fb8a8')); line(g, c('#5a2438'), 10, -72, -80, -20, -80); box(g, -20, -90, 320, 36, 10, c('#5a2438')); box(g, 80, -220, 210, 140, 60, wood(g, c, 80, 290, '#e8685c')); box(g, -20, -320, 130, 240, 14, lin(g, 0, -320, 0, -80, c('#ff9a84'), c('#c0485a'))); box(g, 6, -286, 78, 78, 12, c('#ffe2a0')); box(g, -40, -344, 170, 34, 14, c('#f0b04a')); shape(g, c('#f0b04a'), 'M190 -214 L180 -300 L250 -300 L238 -214 Z'); ball(g, 294, -150, 24, 34, c('#ffe2a0')); for (const x of [-250, -120]) wheel(x, 40); wheel(40, 56); wheel(160, 44); wheel(254, 44); } };
const globe = { w: 360, draw(g, c) { box(g, -90, -26, 180, 26, 13, wood(g, c, -90, 90, '#a65f48')); box(g, -10, -80, 20, 64, 6, c('#e0a860')); g.strokeStyle = c('#e8b56a'); g.lineWidth = 13; g.beginPath(); g.arc(0, -232, 166, -1.2, 1.9); g.stroke(); ball(g, 0, -232, 144, 144, rad(g, -50, -290, 240, c('#a8e0e0'), c('#4f9fb8'), c('#2f4f88'))); g.save(); g.clip(); shape(g, c('#c5d98a'), 'M-120 -320 C-60 -370 0 -340 -10 -300 C-30 -270 -60 -270 -50 -230 C-60 -190 -90 -230 -120 -240 Z M20 -250 C70 -280 130 -260 120 -210 C100 -180 90 -130 60 -120 C40 -160 0 -200 20 -250 Z M30 -350 C70 -360 110 -330 100 -310 C70 -300 40 -320 30 -350 Z'); g.restore(); } };
const cup = { w: 330, flip: true, draw(g, c) { g.strokeStyle = c('#f7e3c4'); g.lineWidth = 26; g.beginPath(); g.arc(104, -130, 56, -1.5, 1.6); g.stroke(); shape(g, lin(g, -120, 0, 120, 0, c('#fff6e2'), c('#f0d8b8'), c('#a87872')), 'M-124 -230 L116 -230 C116 -90 90 -20 40 -14 L-48 -14 C-98 -20 -124 -90 -124 -230 Z'); ball(g, -4, -230, 120, 20, c('#a85a3c')); box(g, -150, -16, 292, 18, 9, c('#f7e3c4')); shape(g, c('#e8685c'), 'M-4 -70 C-60 -110 -40 -156 -4 -128 C32 -156 52 -110 -4 -70 Z'); line(g, c('#fff6e2'), 3, 60, -226, 86, -170); box(g, 70, -170, 40, 46, 5, c('#f0b04a')); } };

export function createScene({ seed, width, lift, calm }) {
  const len = p => width * p + 2800, S = (a, k) => painter(mix('#fbd9c6', '#ffeedd', a.dawn), mix('#5c2648', '#c98088', a.dawn * .75), k);
  const WX = 820 + hash(seed, 1) * 300, WY = 60, WW = 620, WH = 640, windows = [WX, WX + 1900];
  const far = lineup([commode, lamp, chair, clock, bookcase, lamp, ficus], len(.24), seed + 2, [60, 200], [lamp, commode]), toys = lineup([teddy, pyramid, cubes, train, globe, cup], len(.46), seed + 5, [160, 460]);
  const mote = sheet(40, 40); glow(mote.getContext('2d'), 20, 20, 20, '#ffe0a0', 1);
  const pics = Array.from({ length: 12 }, (_, i) => ({ x: 180 + i * 330 + hash(i, seed) * 90, y: 170 + hash(i, seed, 2) * 150, w: 150 + hash(i, seed, 3) * 80, h: 170 + hash(i, seed, 4) * 60, n: i })).filter(p => windows.every(x => p.x + p.w < x - 170 || p.x > x + WW + 170));

  return {
    sky(ctx, cam, t, dawn) {
      for (const wx of windows) {
        const x = wx - cam.x * .1, y = WY - (cam.y - lift) * .1; if (x > cam.w || x + WW < 0) continue; const d = Math.min(1, .18 + dawn * .82);
        ctx.save(); ctx.beginPath(); ctx.rect(x - 4, y - 4, WW + 8, WH + 8); ctx.clip(); drawSky(ctx, x, y - 40, WW, WH + 60, d); drawStars(ctx, x, y, WW, WH * .7, t, d, 40, 5); drawMoon(ctx, x + WW * .26, y + 170, 62, d);
        if (dawn > .05) { ctx.fillStyle = rad(ctx, x + WW * .7, y + WH, 420, [0, `rgba(255,214,150,${dawn * .8})`], [1, 'rgba(255,170,140,0)']); ctx.fillRect(x, y, WW, WH); }
        cloud(ctx, x + 420 + Math.sin(t * .03) * 50, y + 330, 380, mix('#7a62b4', '#ffd8c4', dawn), mix('#54408f', '#f7a3a8', dawn));
        for (let i = 0; i < 9; i++) { const h = 80 + hash(i, 6) * 120, bx = x + i * 74 - 10; ctx.fillStyle = mix('#33245f', '#a8688c', dawn); ctx.fillRect(bx, y + WH - h, 66, h + 10); ctx.fillStyle = '#ffce7a'; for (let j = 0; j < 4; j++) if (hash(i, j, 8) > .62) ctx.fillRect(bx + 12 + (j % 2) * 26, y + WH - h + 16 + (j >> 1) * 34, 14, 18); }
        ctx.restore();
      }
    },
    layers: [
      { p: .1, res: .8, paint(g, a) {
        const c = S(a, .16); g.fillStyle = lin(g, 0, a.top, 0, a.bottom, c('#5a2048'), c('#82345a'), c('#8f3f58')); g.fillRect(a.x0, a.top, a.x1 - a.x0, a.bottom - a.top);
        for (let i = Math.floor(a.x0 / 120) - 1; i * 120 < a.x1 + 120; i++) { if (i % 2) { g.fillStyle = c('#c06a80', .1); g.fillRect(i * 120, a.top, 120, 1600); } for (let j = -8; j < 10; j++) { const x = i * 120 + 60, y = j * 150 + (i % 2 ? 75 : 0); g.save(); g.translate(x, y); shape(g, c('#ffb59a', .17), 'M0 -46 C26 -24 26 6 0 26 C-26 6 -26 -24 0 -46 Z M-8 30 C-44 28 -46 -2 -34 -14 C-32 8 -20 20 -8 30 Z M8 30 C44 28 46 -2 34 -14 C32 8 20 20 8 30 Z'); ball(g, 0, 42, 5, 5, c('#ffd9a0', .22)); g.restore(); } }
        // деревянная панель понизу
        g.fillStyle = lin(g, 0, 800, 0, 1140, c('#9a5648'), c('#5a2638')); g.fillRect(a.x0, 800, a.x1 - a.x0, 360); box(g, a.x0 - 20, 780, a.x1 - a.x0 + 40, 30, 0, lin(g, 0, 780, 0, 810, c('#eab07a'), c('#94523f'))); for (let x = Math.floor(a.x0 / 260) * 260; x < a.x1; x += 260) { box(g, x + 20, 840, 220, 260, 10, c('#4a1c30', .5)); box(g, x + 26, 846, 212, 260, 10, c('#a05c4a')); }
        for (const p of pics) { if (p.x > a.x1 + 40 || p.x + p.w < a.x0 - 40) continue; line(g, c('#e8b56a', .7), 3, p.x + p.w / 2, p.y - 50, p.x + 20, p.y); line(g, c('#e8b56a', .7), 3, p.x + p.w / 2, p.y - 50, p.x + p.w - 20, p.y); box(g, p.x + 6, p.y + 12, p.w, p.h, 10, 'rgba(26,6,22,.35)'); box(g, p.x, p.y, p.w, p.h, 10, lin(g, p.x, p.y, p.x + p.w, p.y + p.h, c('#f3c07c'), c('#a5613f'))); g.save(); box(g, p.x + 16, p.y + 16, p.w - 32, p.h - 32, 4); g.clip(); g.translate(p.x + p.w / 2, p.y + p.h / 2);
          if (p.n % 3 === 0) { g.fillStyle = lin(g, 0, -90, 0, 90, c('#7fb8c8'), c('#ffd9a8')); g.fillRect(-120, -120, 240, 240); ball(g, 26, -30, 22, 22, c('#fff0c0')); shape(g, c('#4f8a7a'), 'M-130 60 L-50 -20 L10 40 L60 -4 L140 80 L140 160 L-130 160 Z'); } else if (p.n % 3 === 1) { g.fillStyle = c('#f7dfb8'); g.fillRect(-120, -120, 240, 240); for (const [x, y] of [[-24, 0], [24, -14], [0, -44]]) { line(g, c('#6f9a5a'), 5, 0, 70, x, y); ball(g, x, y, 21, 21, c('#e8685c')); ball(g, x, y, 8, 8, c('#ffe08a')); } } else { g.fillStyle = c('#8fb8a0'); g.fillRect(-120, -120, 240, 240); shape(g, c('#4a2a48'), 'M-40 100 C-60 20 -36 -10 -38 -60 L-16 -38 L16 -38 L38 -60 C36 -10 60 20 40 100 Z'); ball(g, -14, -16, 5, 7, c('#ffe08a')); ball(g, 14, -16, 5, 7, c('#ffe08a')); } g.restore(); }
        for (const wx of windows) { // окно с тяжёлыми шторами
          if (wx + WW + 700 < a.x0 || wx - 700 > a.x1) continue; glow(g, wx + WW / 2, WY + 340, 820, mix('#a88ae0', '#ffb79c', a.dawn), .3 + a.dawn * .25); g.clearRect(wx, WY, WW, WH);
          g.strokeStyle = c('#ffe6c8'); g.lineWidth = 32; g.beginPath(); g.roundRect(wx - 6, WY - 6, WW + 12, WH + 12, 12); g.stroke(); for (const k of [1 / 3, 2 / 3]) line(g, c('#ffe6c8'), 14, wx + WW * k, WY, wx + WW * k, WY + WH); line(g, c('#ffe6c8'), 14, wx, WY + 200, wx + WW, WY + 200); box(g, wx - 70, WY + WH + 14, WW + 140, 34, 10, c('#fff0d8'));
          for (const s of [-1, 1]) { g.save(); g.translate(wx + WW / 2, 0); g.scale(s, 1); const p = shape(g, lin(g, 200, 0, 480, 0, c('#e0685c'), c('#a83a5a')), 'M150 6 C180 260 260 420 390 470 C330 560 330 700 318 860 L510 860 L500 6 Z'); g.save(); g.clip(p); for (let i = 0; i < 8; i++) { g.fillStyle = lin(g, 150 + i * 46, 0, 196 + i * 46, 0, c('#5a1438', .42), c('#ffb09a', .22), c('#5a1438', .3)); g.fillRect(150 + i * 46, -40, 47, 920); } g.restore(); box(g, 330, 452, 176, 26, 13, c('#f3c07c')); ball(g, 340, 486, 16, 22, c('#f3c07c')); g.restore(); }
          box(g, wx - 230, WY - 66, WW + 460, 26, 13, c('#f3c07c')); ball(g, wx - 236, WY - 53, 26, 26, c('#f3c07c')); ball(g, wx + WW + 236, WY - 53, 26, 26, c('#f3c07c')); for (let i = 0; i < 12; i++) shape(g, lin(g, 0, WY - 40, 0, WY + 70, c('#f28474'), c('#b2425c')), `M${wx - 200 + i * 86} ${WY - 44} h86 v66 q-43 60 -86 0 Z`);
        }
      } },
      { p: .24, res: .8, paint(g, a) { const c = S(a, .32); putAll(g, far, a, 990, c); haze(g, a, 560, .62, '#5a2444', '#b0707c'); g.fillStyle = lin(g, 0, 990, 0, 1140, c('#a8604a'), c('#5a2638')); g.fillRect(a.x0, 988, a.x1 - a.x0, 160); },
        live(ctx, v) { // свет торшера еле заметно дышит
          for (const o of far) if (o.item === lamp && o.x > v.x0 - 500 && o.x < v.x1 + 500) { ctx.globalAlpha = .55 + .2 * Math.sin(v.t * .8 + o.x); ctx.drawImage(mote, o.x - 380, -180, 760, 760); } ctx.globalAlpha = 1;
          for (const o of far) if (o.item === clock && o.x > v.x0 - 300 && o.x < v.x1 + 300) { ctx.save(); ctx.translate(o.x, 300); ctx.rotate((calm ? .03 : .07) * Math.sin(v.t * 2.4)); ctx.fillStyle = '#c98b5a'; ctx.fillRect(-3.5, 0, 7, 370); ball(ctx, 0, 384, 36, 36, rad(ctx, -14, 368, 66, '#f7d59a', '#b8743f')); ctx.restore(); }
        } },
      { p: .46, res: .85, paint(g, a) { const c = S(a, .28); putAll(g, toys, a, 930, c); haze(g, a, 640, .55, '#471a3a', '#a0606c'); box(g, a.x0 - 30, 928, a.x1 - a.x0 + 60, 34, 0, lin(g, 0, 928, 0, 962, c('#f3bd86'), c('#9a5644'))); g.fillStyle = lin(g, 0, 962, 0, 1140, c('#7a3a40'), c('#3a1426')); g.fillRect(a.x0, 962, a.x1 - a.x0, 190); },
        live(ctx, v) { for (let i = 0; i < 46; i++) { const W = v.w + 120, x = v.x0 - 60 + ((hash(i, seed, 1) * W + Math.sin(v.t * .22 + i) * 50 + v.t * 5 - v.x0) % W + W) % W, y = v.y0 + 60 + ((hash(i, seed, 2) * 900 - v.t * (4 + hash(i, 5) * 7)) % 900 + 900) % 900, s = 5 + hash(i, seed, 3) ** 2 * 15; ctx.globalAlpha = .25 + .45 * (.5 + .5 * Math.sin(v.t * .9 + i * 1.7)); ctx.drawImage(mote, x - s, y - s, s * 2, s * 2); } ctx.globalAlpha = 1; } },
    ],
    near: { p: 1.3, pv: 1.1, res: .35, paint(g, a) { // листья цветка с верхней полки, не в фокусе
      const r = dice(seed, 35); for (let x = 500; x < a.length; x += r(1700, 2900)) { const s = r() * 1e5 | 0; if (x < a.x0 - 400 || x > a.x1 + 400) continue; const q = dice(s); for (let i = 0; i < 7; i++) { g.save(); g.translate(x + (i - 3) * 40, a.top - 10); g.rotate((3 - i) * .22 + q(-.1, .1)); shape(g, '#2a0d22', `M0 0 C34 40 34 90 0 ${q(110, 170)} C-34 90 -34 40 0 0 Z`); g.restore(); } }
    } },
    front() {},
  };
}
function haze(g, a, y, max, night, day) { const col = mix(night, day, a.dawn * .75); g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, y - 200, 0, 1000, alpha(col, 0), alpha(col, max)); g.fillRect(a.x0, y - 200, a.x1 - a.x0, 1400 - y); g.globalCompositeOperation = 'source-over'; }
