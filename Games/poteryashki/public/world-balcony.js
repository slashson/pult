// Ночной балкон и двор: индиго, большая луна, окна напротив, бельё на верёвках, гирлянда
import { alpha, ball, box, dice, glow, hash, lin, line, lineup, mix, painter, putAll, shape, sheet, TAU } from './world-kit.js';
import { cloud, drawMoon, drawSky, drawStars } from './world-sky.js';

export const look = {
  shadow: '#0c0726', light: '#ffe6c9', deep: '#2b1440', base: '#c0604a',
  cap: '#ffeccb', capLow: '#dfa983', capHeight: 18, edge: '#fff6e0',
  water: { top: 'rgba(120,150,240,.85)', mid: 'rgba(62,76,190,.93)', low: 'rgba(30,26,104,.97)', shine: '#e6ecff', foam: null },
  mass, thing, trim, shelf,
};
const LEAF = ['#4fb58a', '#3b9a83', '#7ccf86'], BLOOM = ['#ff6f91', '#ffb45c', '#fff0d8', '#ff8a6b'];

function mass(g, x0, x1, h) {
  g.fillStyle = '#7e3a4a'; g.fillRect(x0, 0, x1 - x0, h);
  for (let r = 0, y = 0; y < h; r++, y += 30) for (let i = Math.floor(x0 / 68) - 1; i * 68 < x1 + 68; i++) {
    const v = hash(i, r, 11), x = i * 68 + (r % 2 ? 34 : 0), a = v > .92 ? '#efb183' : v < .1 ? '#8c4258' : mix('#dc7853', '#b2524e', v);
    box(g, x + 1.5, y + 1.5, 64 - v * 2, 27, 5, lin(g, 0, y, 0, y + 30, mix(a, '#ffd9b0', .25), mix(a, '#4a1c48', .25)));
    if (v > .4 && v < .5) { g.fillStyle = 'rgba(70,20,60,.3)'; ball(g, x + 18, y + 16, 4, 3); g.fill(); ball(g, x + 40, y + 10, 3, 2); g.fill(); }
  }
  // отдушины с узором, изредка
  for (let i = Math.floor(x0 / 540) - 1; i * 540 < x1; i++) for (let j = 0; j * 420 < h; j++) if (hash(i, j, 21) > .45) {
    const x = i * 540 + hash(i, j) * 200, y = j * 420 + 90 + hash(i, j, 4) * 200; box(g, x, y, 92, 58, 10, '#f0c79c'); box(g, x + 7, y + 7, 78, 44, 6, '#3a1746'); for (let q = 0; q < 5; q++) box(g, x + 13 + q * 14, y + 13, 8, 32, 4, '#d99a78'); box(g, x + 7, y + 25, 78, 7, 0, '#f0c79c');
  }
}
function planks(g, x, y, w, h, base, seed) {
  const n = Math.max(1, Math.round(h / 40)), ph = h / n;
  for (let i = 0; i < n; i++) {
    const v = hash(seed, i), a = mix(base, i % 2 ? '#8d5140' : '#f0b87c', .12 + v * .2), yy = y + i * ph; g.fillStyle = lin(g, 0, yy, 0, yy + ph, mix(a, '#ffffff', .18), a, mix(a, '#3a1740', .3)); g.fillRect(x, yy, w, ph);
    g.strokeStyle = 'rgba(80,30,50,.26)'; g.lineWidth = 2; for (let k = 0; k < 2; k++) { const q = yy + ph * (.32 + k * .32); g.beginPath(); g.moveTo(x, q); g.bezierCurveTo(x + w * .3, q + 6 * (v - .5), x + w * .6, q - 7 * (v - .4), x + w, q + 3); g.stroke(); }
    g.fillStyle = 'rgba(40,10,40,.55)'; g.fillRect(x, yy + ph - 3, w, 3);
  }
}
function thing(g, o, r) {
  const { x, y, w, h } = o;
  if (r() < .6 || h > 130) { // дощатый ящик
    planks(g, x, y, w, h, '#d99560', o.seed);
    const post = q => { g.fillStyle = lin(g, q, 0, q + 24, 0, '#f7c68b', '#b9714d'); g.fillRect(q, y, 24, h); for (let k = y + 18; k < y + h; k += 40) { ball(g, q + 12, k, 4, 4, '#5d2c48'); ball(g, q + 11, k - 1, 1.6, 1.6, '#ffe9c8'); } };
    post(x + 12); post(x + w - 36); if (w > 260) post(x + w / 2 - 12);
    if (w >= 120 && h >= 110) { g.fillStyle = 'rgba(255,240,214,.75)'; box(g, x + w / 2 - 28, y + h / 2 - 18, 56, 36, 6); g.fill(); shape(g, '#e2695f', `M${x + w / 2} ${y + h / 2 + 11} c-26 -16 -14 -30 0 -18 c14 -12 26 2 0 18 Z`); }
  } else { // глиняный вазон с узором
    g.fillStyle = lin(g, 0, y, 0, y + h, '#ffab7a', '#dd6f55', '#a5445a'); g.fillRect(x, y, w, h); g.fillStyle = '#ffc393'; g.fillRect(x, y, w, 22); g.fillStyle = 'rgba(80,20,60,.32)'; g.fillRect(x, y + 22, w, 6);
    g.strokeStyle = '#ffe3bd'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); for (let q = 0, i = 0; q <= w + 20; q += 20, i++) g.lineTo(x + q, y + 40 + (i % 2) * 13); g.stroke();
  }
}
function vine(g, x, y, len, r) {
  g.strokeStyle = '#2f7a6c'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); const sway = r(-16, 16); g.quadraticCurveTo(x + sway, y + len * .5, x + sway * .4, y + len); g.stroke();
  for (let q = 8; q < len; q += 13) { const k = q / len, px = x + sway * 2 * k * (1 - k) + sway * .4 * k * k, s = q % 2 ? 1 : -1, d = r(7, 12) * (1.15 - k * .5); g.save(); g.translate(px, y + q); g.rotate(s * .8); g.scale((q / 13 | 0) % 2 ? 1 : -1, 1); shape(g, r.pick(LEAF), `M0 0 Q${d} ${-d} ${d * 2} 0 Q${d} ${d} 0 0 Z`); g.restore(); }
}
function trim(g, o, r, isThing) {
  if (isThing && o.w > 130 && r() > .35 || !isThing && o.w > 170) for (let x = o.x + r(26, 120); x < o.x + o.w - 30; x += isThing ? r(60, 130) : r(240, 560)) {
    const n = 2 + Math.floor(r() * 3); for (let i = 0; i < n; i++) vine(g, x + i * 13, o.y + 5, r(24, isThing ? 52 : 96), r);
    if (r() > .4) { const a = r.pick(BLOOM); for (let k = 0; k < 5; k++) ball(g, x + 12 + Math.cos(k / 5 * TAU) * 7, o.y + 15 + Math.sin(k / 5 * TAU) * 7, 5.5, 5.5, a); ball(g, x + 12, o.y + 15, 4, 4, '#ffd76a'); }
  }
}
function shelf(g, o) { // дощечка на бельевых верёвках
  const { x, y, w } = o; for (const q of [x + 20, x + w - 20]) { g.strokeStyle = lin(g, 0, y - 150, 0, y, 'rgba(255,238,214,0)', 'rgba(255,238,214,.75)'); g.lineWidth = 4; g.beginPath(); g.moveTo(q, y - 150); g.lineTo(q, y); g.stroke(); }
  g.save(); box(g, x + 1, y, w - 2, 21, 7); g.clip(); planks(g, x, y, w, 21, '#eaa96c', o.seed); g.fillStyle = '#fff1d2'; g.fillRect(x, y, w, 6); g.restore();
  for (const q of [x + 20, x + w - 20]) { box(g, q - 6, y - 3, 12, 27, 5, '#fff0d6'); ball(g, q, y + 28, 7, 6, '#e8c9a6'); line(g, '#e8c9a6', 3, q - 2, y + 30, q - 5, y + 42); line(g, '#e8c9a6', 3, q + 2, y + 30, q + 4, y + 40); }
}

// ---- дома ----
const PANE = ['#ffd27a', '#ffb95e', '#ffe4a3', '#ff9f6b'];
function house(g, c, r, w, h, kind, warm) {
  g.fillStyle = lin(g, -w / 2, 0, w / 2, 0, c('#8d7fd0'), c('#6a5bb4'), c('#463b92')); g.fillRect(-w / 2, -h, w, h + 300);
  g.fillStyle = c('#b9a8ee', .5); g.fillRect(-w / 2, -h, w, 7);
  if (kind === 0) { shape(g, c('#5a4aa6'), `M${-w / 2 - 14} ${-h + 4} L${-w * .3} ${-h - 90} L${w * .3} ${-h - 90} L${w / 2 + 14} ${-h + 4} Z`); shape(g, c('#c6b5f4', .4), `M${-w * .3} ${-h - 90} L${w * .3} ${-h - 90} L${w * .31} ${-h - 82} L${-w * .31} ${-h - 82} Z`); box(g, w * .12, -h - 130, 30, 60, 3, c('#4a3c94')); }
  if (kind === 1) { line(g, c('#7668c0'), 4, -w * .2, -h, -w * .2, -h - 110); for (let i = 0; i < 4; i++) line(g, c('#7668c0'), 3, -w * .2 - 34 + i * 7, -h - 100 + i * 18, -w * .2 + 34 - i * 7, -h - 100 + i * 18); box(g, w * .1, -h - 40, w * .26, 40, 4, c('#5546a0')); }
  if (kind === 2) { ball(g, 0, -h - 74, 62, 46, lin(g, -60, 0, 60, 0, c('#9c8ce0'), c('#4a3c94'))); g.fillStyle = c('#7a6bc6'); g.fillRect(-62, -h - 74, 124, 46); for (const q of [-44, 0, 40]) line(g, c('#4d3f98'), 7, q, -h - 28, q * 1.2, -h); }
  const nx = Math.floor((w - 30) / 58), gx = (w - nx * 58) / 2; let n = 0;
  for (let y = -h + 40; y < 60; y += 78) for (let i = 0; i < nx; i++) {
    const x = -w / 2 + gx + i * 58 + 11, on = r() < warm; n++;
    if (on) { const a = r.pick(PANE); box(g, x - 3, y - 3, 42, 52, 5, alpha(a, .2)); box(g, x, y, 36, 46, 4, lin(g, 0, y, 0, y + 46, mix(a, '#ffffff', .25), mix(a, '#c25a6a', .3))); if (r() > .6) box(g, x, y, 13, 46, 4, alpha('#b04a5a', .45)); if (r() > .85) { ball(g, x + 22, y + 32, 7, 8, '#6b2f5a'); box(g, x + 13, y + 38, 18, 9, 4, '#6b2f5a'); } g.fillStyle = alpha('#6b3a6a', .6); g.fillRect(x + 17, y, 2.5, 46); }
    else { box(g, x, y, 36, 46, 4, c('#2c2470')); g.fillStyle = c('#a99af0', .25); g.fillRect(x, y, 36, 4); g.fillRect(x + 17, y, 2.5, 46); }
    if (kind === 1 && i % 3 === 1) { box(g, x - 9, y + 30, 54, 28, 4, c('#9a8ade')); g.fillStyle = c('#5546a0', .7); for (let q = 0; q < 5; q++) g.fillRect(x - 3 + q * 11, y + 35, 4, 20); }
  }
}
function tree(g, c, r, w, h) {
  line(g, c('#3a2a66'), 26, 0, 40, 4, -h * .5); line(g, c('#3a2a66'), 13, 4, -h * .35, 60, -h * .6); line(g, c('#3a2a66'), 11, 2, -h * .3, -56, -h * .55);
  const list = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4, q = Math.sqrt(i / 15); return [Math.cos(a) * q * w * .4, -h * .68 + Math.sin(a) * q * h * .3, r(.8, 1.2) * w * .19]; });
  for (const [x, y, s] of list) ball(g, x, y + 14, s, s * .92, c('#2b3f7a')); for (const [x, y, s] of list) ball(g, x - s * .1, y, s * .86, s * .76, lin(g, 0, y - s, 0, y + s, c('#6fa8b8'), c('#35528e')));
  for (let i = 0; i < 26; i++) { const p = list[i % 15]; ball(g, p[0] + r(-.6, .5) * p[2], p[1] + r(-.6, .3) * p[2], 9, 5, c('#a8dccb', .5)); }
}
// ---- бельё: нарисовано один раз, качается в кадре ----
const CLOTHES = {
  shirt: [230, 270, (g, a, b) => { shape(g, a, 'M60 6 L20 26 L-4 110 L42 122 L52 90 L50 258 Q115 272 180 258 L178 90 L188 122 L234 110 L210 26 L170 6 Q115 44 60 6 Z'); line(g, b, 5, 115, 38, 115, 262); for (let i = 0; i < 4; i++) ball(g, 123, 76 + i * 48, 5, 5, '#ffffff'); line(g, b, 7, 66, 10, 115, 42, 164, 10); }],
  sheet: [380, 330, (g, a, b) => { shape(g, a, 'M0 4 Q190 26 380 4 L372 320 Q330 334 284 318 Q236 334 190 318 Q140 334 94 318 Q46 334 8 320 Z'); g.fillStyle = b; for (let i = 0; i < 26; i++) { const x = 30 + (i * 83) % 330, y = 46 + (i * 61) % 250; ball(g, x, y, 10, 10, b); } }],
  sock: [120, 210, (g, a, b) => { shape(g, a, 'M24 4 L92 4 L90 110 Q92 140 70 158 L36 192 Q14 210 -4 190 Q-14 170 6 152 L26 128 Z'); g.fillStyle = b; g.fillRect(24, 4, 68, 26); g.fillRect(25, 48, 66, 12); g.fillRect(26, 74, 64, 12); }],
  pants: [220, 300, (g, a, b) => { shape(g, a, 'M20 4 L200 4 L214 290 L132 294 L112 110 L92 294 L8 290 Z'); g.fillStyle = b; g.fillRect(20, 4, 180, 22); box(g, 40, 50, 40, 46, 8, b); box(g, 142, 50, 40, 46, 8, b); }],
  towel: [190, 280, (g, a, b) => { box(g, 0, 4, 190, 264, 6, a); g.fillStyle = b; for (const y of [30, 52, 200, 222]) g.fillRect(0, y, 190, 12); for (let x = 3; x < 190; x += 11) g.fillRect(x, 264, 4, 14); }],
};
const PAIRS = [['#ff9d86', '#ffe2c4'], ['#f3efff', '#a996ee'], ['#ffd073', '#fff2cf'], ['#7ed0c0', '#e9fff4'], ['#a58cf0', '#efe6ff'], ['#ff8fae', '#ffe1ea']];

// ---- вещи на балконе ----
const pot = { w: 260, over: 60, draw(g, c, r) {
  for (let i = 0; i < 17; i++) { const a = -Math.PI * (.08 + .84 * i / 16), L = r(130, 230), x = Math.cos(a) * L * .75, y = -170 + Math.sin(a) * L; line(g, c('#3c8a78'), 5, 0, -150, x * .5, y * .7 - 40, x, y); ball(g, x, y, 30, 22, c(i % 2 ? '#4fae8c' : '#3a9080')); }
  for (let i = 0; i < 7; i++) { const x = r(-120, 120), y = r(-390, -230), a = r.pick(BLOOM); for (let k = 0; k < 6; k++) ball(g, x + Math.cos(k) * 15, y + Math.sin(k) * 15, 12, 12, c(a)); ball(g, x, y, 8, 8, c('#ffe08a')); }
  shape(g, lin(g, -100, 0, 100, 0, c('#ffb183'), c('#d8694f'), c('#83365a')), 'M-98 -160 L98 -160 L74 0 L-74 0 Z'); box(g, -112, -186, 224, 42, 10, lin(g, -112, 0, 112, 0, c('#ffc79c'), c('#a94c55')));
} };
const pickles = { w: 250, draw(g, c, r) { // трёхлитровая банка
  shape(g, lin(g, -100, 0, 100, 0, c('#d6f0b8'), c('#84b878'), c('#365f68')), 'M-70 -330 L70 -330 C74 -300 104 -296 104 -250 L104 -26 Q104 0 78 0 L-78 0 Q-104 0 -104 -26 L-104 -250 C-104 -296 -74 -300 -70 -330 Z');
  for (let i = 0; i < 9; i++) { g.save(); g.translate(-62 + (i % 4) * 41, -60 - Math.floor(i / 4) * 84); g.rotate(r(-.25, .25)); box(g, -17, -44, 34, 88, 17, lin(g, -17, 0, 17, 0, c('#8fca62'), c('#3b7f4c'))); for (let k = 0; k < 5; k++) ball(g, r(-9, 9), -30 + k * 15, 2.5, 2.5, c('#d8f3a0')); g.restore(); }
  box(g, -76, -356, 152, 34, 8, lin(g, -76, 0, 76, 0, c('#ffe0a0'), c('#c08a58'))); box(g, -88, -220, 16, 160, 8, c('#ffffff', .5));
} };
const can = { w: 420, flip: true, over: 40, draw(g, c) { // лейка
  g.strokeStyle = c('#4c9fb4'); g.lineWidth = 22; g.beginPath(); g.arc(-40, -230, 110, Math.PI * .95, Math.PI * 1.98); g.stroke(); shape(g, lin(g, 0, -220, 0, 0, c('#8fd8dc'), c('#3a7fa6')), 'M90 -80 L210 -290 L236 -278 L130 -20 Z'); shape(g, c('#a9e8e4'), 'M186 -318 L272 -272 L258 -250 L178 -292 Z');
  shape(g, lin(g, -140, 0, 110, 0, c('#a5e6e2'), c('#58b0c0'), c('#2f6a94')), 'M-130 -220 L70 -220 L108 -20 Q110 0 90 0 L-150 0 Q-170 0 -168 -20 Z'); box(g, -138, -232, 216, 24, 12, c('#c4f3ec')); ball(g, -30, -110, 34, 34, c('#ffe2a8')); ball(g, -30, -110, 15, 15, c('#ff9a72'));
} };
const bike = { w: 760, flip: true, over: 20, draw(g, c) {
  for (const x of [-220, 220]) { g.strokeStyle = c('#2d2360'); g.lineWidth = 24; g.beginPath(); g.arc(x, -165, 152, 0, TAU); g.stroke(); g.strokeStyle = c('#d9cff4'); g.lineWidth = 6; g.beginPath(); g.arc(x, -165, 134, 0, TAU); g.stroke(); for (let i = 0; i < 14; i++) line(g, c('#c5b8ee', .55), 2.5, x, -165, x + Math.cos(i / 14 * TAU) * 134, -165 + Math.sin(i / 14 * TAU) * 134); ball(g, x, -165, 15, 15, c('#ffe0b0')); }
  const a = c('#ff7f6e'); line(g, a, 20, -220, -165, -90, -400, 160, -400, -10, -165, -90, -400); line(g, a, 20, -10, -165, -220, -165); line(g, a, 20, 220, -165, 146, -470); g.strokeStyle = c('#e8dcff'); g.lineWidth = 16; g.beginPath(); g.moveTo(146, -470); g.lineTo(140, -496); g.bezierCurveTo(190, -512, 236, -500, 226, -462); g.stroke(); box(g, 190, -478, 62, 22, 11, c('#3a2a66')); line(g, c('#ffd9a8'), 14, -90, -400, -104, -446); box(g, -170, -476, 140, 34, 17, c('#3a2a66')); ball(g, -10, -165, 34, 34, c('#d9cff4')); ball(g, -10, -165, 20, 20, c('#3a2a66'));
  box(g, 186, -450, 130, 100, 16, c('#e9b27a')); for (let i = 0; i < 4; i++) line(g, c('#9a5f4c'), 4, 190, -430 + i * 22, 312, -430 + i * 22);
} };
const skis = { w: 230, over: 60, draw(g, c) { for (const [x, a, col] of [[-46, -.05, '#ff8a75'], [36, .06, '#ff8a75']]) { g.save(); g.translate(x, 0); g.rotate(a); shape(g, lin(g, -22, 0, 22, 0, c('#ffc0a4'), c(col), c('#8a3a64')), 'M-22 0 L-22 -720 Q-20 -800 8 -812 Q24 -800 22 -720 L22 0 Z'); g.fillStyle = c('#fff0d8'); g.fillRect(-22, -560, 44, 18); g.fillRect(-22, -530, 44, 8); box(g, -26, -330, 52, 80, 8, c('#3a2a66')); g.restore(); } line(g, c('#d9cff4'), 9, 88, 0, 70, -660); ball(g, 86, -46, 28, 9, c('#a392da')); } };
const sled = { w: 330, draw(g, c) { // санки стоят у стены
  g.save(); g.rotate(.05); for (const x of [-92, 92]) { g.strokeStyle = c('#d9cff4'); g.lineWidth = 13; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, -480); g.quadraticCurveTo(x, -560, x + 46 * Math.sign(-x), -566); g.stroke(); }
  ['#ff8f75', '#ffcf74', '#6fc9b8', '#ff8f75', '#ffcf74', '#6fc9b8'].forEach((a, i) => box(g, -124, -440 + i * 66, 248, 44, 12, lin(g, 0, -440 + i * 66, 0, -396 + i * 66, c(mix(a, '#ffffff', .3)), c(a)))); g.strokeStyle = c('#fff0d8'); g.lineWidth = 6; g.beginPath(); g.moveTo(-60, -562); g.bezierCurveTo(-90, -690, 60, -690, 50, -562); g.stroke(); g.restore();
} };

export function createScene({ seed, width, lift, calm }) {
  const len = p => width * p + 2800, S = (a, k) => painter(mix('#c4b4ff', '#ffe0d6', a.dawn), mix('#4a3a98', '#d98ba4', a.dawn * .9), k);
  const row = (n, l, lo, hi, w0, w1, gap) => { const r = dice(seed, n), out = []; for (let x = -200; x < l;) { const w = r(w0, w1); out.push({ x: x + w / 2, w, h: r(lo, hi), kind: Math.floor(r() * 4), seed: r() * 1e6 | 0 }); x += w + r(gap[0], gap[1]); } return out; };
  const skyline = row(1, len(.1), 250, 520, 180, 330, [-10, 40]), blocks = row(2, len(.22), 330, 640, 300, 460, [60, 260]), trees = row(3, len(.38), 420, 600, 360, 480, [380, 1000]);
  const poles = []; { const r = dice(seed, 4); for (let x = 60; x < len(.38); x += r(980, 1240)) poles.push(x); }
  const wash = []; { const r = dice(seed, 5), names = Object.keys(CLOTHES); poles.slice(0, -1).forEach((x, i) => { let q = x + 90; const e = poles[i + 1] - 80; while (true) { const name = r.pick(names), w = CLOTHES[name][0]; if (q + w > e) break; wash.push({ name, pair: Math.floor(r() * PAIRS.length), x: q, w, k: (q + w / 2 - x) / (poles[i + 1] - x), n: wash.length }); q += w + r(24, 130); } }); }
  const lineY = lift > 200 ? 330 : 390, sag = k => lineY + Math.sin(k * Math.PI) * 58, stuff = lineup([pot, pickles, can, bike, skis, sled, pot], len(.62), seed, [120, 420]), cloths = new Map();
  const beads = []; { const r = dice(seed, 6); for (let x = -60, i = 0; x < len(.62); x += 640, i++) for (let j = 0; j < 9; j++) beads.push({ x: x + j * 71, k: j / 9, n: i * 9 + j }); }
  const lights = ['#ffd36e', '#ff8f7a', '#8fe3cf', '#ffb0d0', '#a9b8ff'], bulb = new Map();
  const glowOf = a => { let c = bulb.get(a); if (!c) { c = sheet(150, 150); glow(c.getContext('2d'), 75, 75, 75, a, .8); bulb.set(a, c); } return c; };
  function cloth(o, dawn) {
    const bucket = Math.round(dawn * 5), key = `${o.name}${o.pair}:${bucket}`; let c = cloths.get(key);
    if (!c) { const [w, h, draw] = CLOTHES[o.name], [a, b] = PAIRS[o.pair], tone = painter(mix('#e2d4ff', '#fff0ea', bucket / 5), mix('#5a48a8', '#d98ba4', bucket / 5), .2); c = sheet(w + 40, h + 40); const g = c.getContext('2d'); g.translate(20, 10); draw(g, tone(a), tone(b)); g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < w; i += 62) { g.fillStyle = lin(g, i, 0, i + 62, 0, tone('#3a2470', .2), tone('#ffffff', .1), tone('#3a2470', .2)); g.fillRect(i - 1, -10, 63, h + 40); } g.fillStyle = lin(g, 0, 0, 0, h, tone('#3a2470', 0), tone('#3a2470', .4)); g.fillRect(-20, -10, w + 40, h + 40); cloths.set(key, c); }
    return c;
  }

  return {
    sky(ctx, cam, t, dawn) {
      const dy = -(cam.y - lift) * .05; drawSky(ctx, 0, 0, cam.w, 1080, dawn); drawStars(ctx, 0, 0, cam.w, 760, t, dawn, 120, seed);
      drawMoon(ctx, cam.w * .7 - cam.x * .03, 270 + dy + dawn * 150, 150, dawn);
      if (!calm && dawn < .7) { const p = t % 17; if (p < .7) { const n = Math.floor(t / 17), x = cam.w * (.2 + hash(n, seed) * .5) + p * 520, y = 90 + hash(n, 3) * 130 + p * 170; ctx.strokeStyle = lin(ctx, x - 130, y - 43, x, y, 'rgba(255,255,255,0)', `rgba(255,250,230,${Math.sin(p / .7 * Math.PI) * .9})`); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 130, y - 43); ctx.lineTo(x, y); ctx.stroke(); } }
    },
    layers: [
      { p: .06, res: .6, paint(g, a) { const r = dice(seed, 9); for (let x = 100; x < a.length; x += r(420, 760)) { const w = r(320, 620), y = r(240, 640); if (x + w > a.x0 && x - w < a.x1) cloud(g, x, y, w, alpha(mix('#7a69c6', '#ffd9c8', a.dawn), .86), alpha(mix('#43338c', '#f7a3b0', a.dawn), .6)); } } },
      { p: .1, res: .7, paint(g, a) { const c = painter('#d6ccff', mix('#6c60c8', '#f0a9b4', a.dawn * .9), .6); for (const o of skyline) if (o.x + o.w > a.x0 && o.x - o.w < a.x1) { g.save(); g.translate(o.x, 960); house(g, c, dice(o.seed), o.w, o.h, o.kind, .26); g.restore(); } mist(g, a, 560, .75, '#6a55b8', '#f3a9ae'); } },
      { p: .22, res: .85, paint(g, a) { const c = S(a, .26); for (const o of blocks) if (o.x + o.w > a.x0 && o.x - o.w < a.x1) { g.save(); g.translate(o.x, 1010); house(g, c, dice(o.seed), o.w, o.h, o.kind, .4); g.restore(); } mist(g, a, 620, .72, '#55429f', '#d98ba4'); },
        live(ctx, v) { // в нескольких окнах кто-то не спит: телевизор мерцает
          for (const o of blocks) if (o.seed % 2 && o.x > v.x0 - 200 && o.x < v.x1 + 200) { const nx = Math.floor((o.w - 30) / 58), i = o.seed % nx, x = o.x - o.w / 2 + (o.w - nx * 58) / 2 + i * 58 + 11, y = 1010 - o.h + 40 + 78 * (o.seed % 3), f = Math.floor(v.t * 2.2 + o.seed), a = .45 + .4 * hash(f, o.seed); ctx.fillStyle = `rgba(150,215,255,${a})`; ctx.fillRect(x, y, 36, 46); }
        } },
      { p: .38, res: .85, paint(g, a) {
        const c = S(a, .2); for (const o of trees) if (o.x + o.w > a.x0 && o.x - o.w < a.x1) { g.save(); g.translate(o.x, 1060); tree(g, c, dice(o.seed), o.w, o.h); g.restore(); }
        poles.forEach((x, i) => { if (x > a.x0 - 1300 && x < a.x1 + 100) { box(g, x - 10, lineY - 60, 20, 900, 6, lin(g, x - 10, 0, x + 10, 0, c('#b79ae0'), c('#54408f'))); box(g, x - 70, lineY - 16, 140, 16, 6, c('#a487d4')); ball(g, x, lineY - 62, 15, 15, c('#ffe0b0'));
          if (i + 1 < poles.length) { g.strokeStyle = c('#f0e6ff', .8); g.lineWidth = 4; g.beginPath(); for (let k = 0; k <= 1.001; k += .05) g.lineTo(x + (poles[i + 1] - x) * k, sag(k)); g.stroke(); } } });
        mist(g, a, 700, .75, '#3f2f85', '#b8728f');
      }, live(ctx, v) {
        for (const o of wash) { if (o.x + o.w < v.x0 - 60 || o.x > v.x1 + 60) continue; const img = cloth(o, v.dawn), a = (calm ? .02 : .06) * Math.sin(v.t * 1.1 + o.x * .004) + .025 * Math.sin(v.t * 2.3 + o.n); ctx.save(); ctx.translate(o.x + o.w / 2, sag(o.k)); ctx.transform(1, .02, a, 1, 0, 0); ctx.drawImage(img, -o.w / 2 - 20, -10); ctx.fillStyle = '#e9bd8c'; for (const q of [-o.w * .36, o.w * .36]) ctx.fillRect(q - 4, -10, 9, 30); ctx.restore(); }
      } },
      { p: .62, res: .85, paint(g, a) {
        const c = S(a, .34); // перила: кованые завитки, за ними двор
        for (let x = Math.floor(a.x0 / 90) * 90 - 90; x < a.x1 + 90; x += 90) { box(g, x - 7, 740, 14, 420, 5, lin(g, x - 7, 0, x + 7, 0, c('#8f79cc'), c('#43317c'))); if ((x / 90) % 4 === 0) { g.strokeStyle = c('#7a65bb'); g.lineWidth = 8; for (const s of [-1, 1]) { g.beginPath(); g.arc(x + s * 34, 830, 24, 0, TAU); g.stroke(); g.beginPath(); g.arc(x + s * 34, 890, 24, 0, TAU); g.stroke(); } } }
        putAll(g, stuff, a, 1000, c); box(g, a.x0 - 30, 714, a.x1 - a.x0 + 60, 30, 0, lin(g, 0, 714, 0, 744, c('#e4c8f0'), c('#6b56ab')));
        // провод гирлянды
        g.strokeStyle = c('#2a1c55'); g.lineWidth = 4; for (let x = -60; x < a.x1 + 640; x += 640) if (x + 640 > a.x0) { g.beginPath(); for (let k = 0; k <= 1.001; k += .05) g.lineTo(x + k * 640, strand(k)); g.stroke(); }
        mist(g, a, 760, .5, '#2c1f63', '#94587f');
      }, live(ctx, v) {
        for (const b of beads) { if (b.x < v.x0 - 80 || b.x > v.x1 + 80) continue; const col = lights[b.n % 5], y = strand(b.k) + 16, on = (.45 + .55 * (.5 + .5 * Math.sin(v.t * 1.5 + b.n * 1.9))) * (1 - v.dawn * .5); ctx.globalAlpha = on; ctx.drawImage(glowOf(col), b.x - 75, y - 75); ctx.globalAlpha = 1; ctx.fillStyle = '#2a1c55'; ctx.fillRect(b.x - 5, y - 18, 10, 10); ctx.fillStyle = mix(col, '#ffffff', on * .6); ctx.beginPath(); ctx.ellipse(b.x, y, 9, 12, 0, 0, TAU); ctx.fill(); }
      } },
    ],
    near: { p: 1.3, pv: 1.1, res: .35, paint(g, a) { const r = dice(seed, 33); for (let x = 300; x < a.length; x += r(1300, 2300)) { const s = r() * 1e5 | 0; if (x < a.x0 - 400 || x > a.x1 + 400) continue; const q = dice(s); for (let i = 0; i < 9; i++) { const px = x + (i - 4) * 46, L = q(60, 150); for (let y = 0; y < L; y += 26) ball(g, px + Math.sin(y * .05 + i) * 10, a.top - 10 + y, 26, 17, '#150c38'); } } } },
    front(ctx, cam, t) { // светлячки-пылинки
      for (let i = 0; i < 14; i++) { const w = cam.w + 200, x = ((hash(i, seed, 8) * w + Math.sin(t * .3 + i) * 60 + t * 9 - cam.x * .9) % w + w) % w - 100, y = 200 + hash(i, seed, 9) * 640 + Math.sin(t * .5 + i * 1.7) * 40, a = .5 + .5 * Math.sin(t * 1.4 + i * 2); ctx.globalAlpha = a * .55; ctx.drawImage(glowOf('#ffd36e'), x - 26, y - 26, 52, 52); } ctx.globalAlpha = 1;
    },
  };
  function strand(k) { return 96 - lift * .3 + Math.sin(k * Math.PI) * 74; }
}
function mist(g, a, y, max, night, day) { const col = mix(night, day, a.dawn * .85); g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, y - 200, 0, 1080, alpha(col, 0), alpha(col, max)); g.fillRect(a.x0, y - 200, a.x1 - a.x0, 1400 - y); g.globalCompositeOperation = 'source-over'; }
