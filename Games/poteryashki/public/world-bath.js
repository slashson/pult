// Ванная ночью: бирюза, белая эмаль, луна в окошке, тёплая щель под дверью
import { alpha, ball, box, dice, glow, hash, lerp, lin, line, lineup, mix, painter, putAll, rad, shape, sheet, TAU } from './world-kit.js';
import { drawMoon, drawSky, drawStars, cloud } from './world-sky.js';

export const look = {
  shadow: '#031a24', light: '#eafffa', deep: '#0a3a48', base: '#9fd6d0',
  cap: '#ffffff', capLow: '#c5efe8', capHeight: 17, edge: '#ffffff',
  water: { top: 'rgba(122,240,226,.88)', mid: 'rgba(38,168,190,.93)', low: 'rgba(12,84,122,.97)', shine: '#eafffb', foam: '#ffffff' },
  mass, thing, trim, shelf,
};
const TOWELS = [['#ff9d8a', '#ffd9c9'], ['#ffc95e', '#fff0c2'], ['#f4f0e4', '#7cc7c4'], ['#7fd3c0', '#e8fff6'], ['#f3a0be', '#ffe3ec']];

function mass(g, x0, x1, h) {
  // плитка «кабанчик» вперебежку, разного тона, с редкими цветными поясами
  g.fillStyle = '#5fa3a6'; g.fillRect(x0, 0, x1 - x0, h);
  for (let r = 0, y = 0; y < h; r++, y += 40) {
    const belt = r % 8 === 5;
    for (let i = Math.floor(x0 / 90) - 1; i * 90 < x1 + 90; i++) {
      const v = hash(i, r, 3), x = i * 90 + (r % 2 ? 45 : 0), a = belt ? mix('#3fa7a6', '#2f8f98', v) : v > .93 ? '#f1c9a4' : mix('#c3e9e2', '#93cfca', v);
      box(g, x + 1.5, y + 1.5, 87, 37, 5, lin(g, 0, y, 0, y + 40, mix(a, '#ffffff', .22), mix(a, '#3f8d96', .22)));
      g.fillStyle = 'rgba(255,255,255,.33)'; g.fillRect(x + 8, y + 5, 40 + v * 24, 3);
      if (belt && i % 2 === 0) { g.save(); g.translate(x + 45, y + 20); g.fillStyle = 'rgba(235,255,248,.75)'; for (let k = 0; k < 4; k++) { g.rotate(TAU / 4); g.beginPath(); g.ellipse(0, -8, 4, 7, 0, 0, TAU); g.fill(); } g.restore(); }
    }
  }
}
function thing(g, o, r) {
  const { x, y, w, h } = o;
  if (h > 130 || r() < .6) { // стопка сложенных полотенец
    const n = Math.round(h / 30), lh = h / n;
    for (let i = 0; i < n; i++) {
      const [a, b] = r.pick(TOWELS), yy = y + i * lh, side = r() > .5;
      box(g, x - 2, yy + .5, w + 4, lh - 1, 13, lin(g, 0, yy, 0, yy + lh, mix(a, '#ffffff', .3), a, mix(a, '#6b2f5a', .34)));
      g.fillStyle = b; const sx = side ? x + w * .16 : x + w * .72; g.globalAlpha = .85; g.fillRect(sx, yy + 2, 12, lh - 4); g.fillRect(sx + 18, yy + 2, 5, lh - 4); g.globalAlpha = 1;
      line(g, alpha('#5a2348', .28), 2.5, x + 16, yy + lh * .55, x + w - 16, yy + lh * .55);
      g.fillStyle = 'rgba(255,255,255,.14)'; for (let q = x + 6; q < x + w; q += 9) g.fillRect(q, yy + 5 + hash(q | 0, i) * (lh - 14), 3, 2);
    }
  } else { // эмалевый таз вверх дном
    g.fillStyle = lin(g, 0, y, 0, y + h, '#ffffff', '#d5f1ec', '#8fc5c7'); g.fillRect(x, y, w, h);
    g.fillStyle = '#2f7fa8'; g.fillRect(x, y + h - 13, w, 13); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, y + h - 13, w, 3);
    for (let i = 0; i < w / 90; i++) { const px = x + 40 + i * 90 + r(-8, 8), py = y + h * .45; if (px > x + w - 26) break; g.save(); g.translate(px, py); for (let k = 0; k < 5; k++) { g.rotate(TAU / 5); ball(g, 0, -9, 5.5, 8, '#5aa9cf'); } ball(g, 0, 0, 5, 5, '#ffd36b'); g.restore(); }
    ball(g, x + w - 18, y + h - 26, 6, 4, '#3d5661');
  }
}
function trim(g, o, r, isThing) { // хлопья пены на кромке: свисают, но не выше пола
  if (isThing) return;
  for (let x = o.x + 50 + r(0, 160); x < o.x + o.w - 90; x += r(260, 620)) {
    const n = 3 + Math.floor(r() * 4); let q = x;
    for (let i = 0; i < n && q < o.x + o.w - 30; i++) { const s = r(9, 19); ball(g, q, o.y + 5 + s * .55, s, s * 1.05, lin(g, 0, o.y, 0, o.y + s * 2, '#ffffff', '#bfeee8')); ball(g, q - s * .3, o.y + 6 + s * .2, s * .26, s * .2, '#ffffff'); q += s * 1.25; }
  }
}
function shelf(g, o) { // стеклянная полочка на хромированных держателях
  const { x, y, w } = o;
  for (const q of w > 150 ? [x + 34, x + w - 34] : [x + w / 2]) { box(g, q - 9, y + 14, 18, 24, 7, lin(g, q - 9, 0, q + 9, 0, '#6b98a4', '#f4ffff', '#4d7f8e')); ball(g, q, y + 38, 6, 6, '#bfe0e2'); }
  box(g, x + 1, y, w - 2, 20, 9, lin(g, 0, y, 0, y + 20, '#ffffff', '#a8ece2', '#4fb3b4'));
  g.fillStyle = 'rgba(255,255,255,.95)'; box(g, x + 7, y + 1.5, w - 14, 5, 2.5, '#ffffff');
  g.fillStyle = 'rgba(8,70,84,.35)'; g.fillRect(x + 10, y + 15, w - 20, 2);
}

// ---- предметы фона, начало координат на полу посередине ----
const tub = { w: 1240, over: 160, draw(g, c, r) {
  for (const s of [-1, 1]) { g.save(); g.scale(s, 1); shape(g, lin(g, 0, -130, 0, 0, c('#e8c98d'), c('#8a6a45')), 'M330 -150 C420 -150 470 -110 452 -60 C444 -34 470 -26 490 -14 Q500 0 480 0 L416 0 Q398 -4 402 -24 C410 -60 380 -90 330 -96 Z'); g.restore(); }
  shape(g, lin(g, -560, 0, 560, 0, c('#ffffff'), c('#d9f0ee'), c('#7fb4bb')), 'M-590 -540 C-575 -250 -520 -90 -330 -84 L330 -84 C520 -90 575 -250 590 -540 Z');
  g.fillStyle = lin(g, 0, -540, 0, -84, c('#ffffff', .0), c('#2b6a7c', .5)); shape(g, g.fillStyle, 'M-590 -540 C-575 -250 -520 -90 -330 -84 L330 -84 C520 -90 575 -250 590 -540 Z');
  shape(g, c('#ffffff', .4), 'M-520 -480 C-510 -300 -470 -180 -400 -150 C-450 -220 -480 -330 -480 -480 Z');
  // пена и пузыри
  for (let i = 0; i < 26; i++) { const x = lerp(-500, 420, i / 25) + r(-14, 14), s = r(38, 86) * (1 - Math.abs(i - 10) / 30); ball(g, x, -560 - r(0, 46), s, s * .92, lin(g, 0, -680, 0, -520, c('#ffffff'), c('#a8dcdc'))); }
  box(g, -640, -566, 1280, 44, 22, lin(g, 0, -566, 0, -522, c('#ffffff'), c('#bfe0e0'), c('#6fa9b0')));
  // кран
  g.strokeStyle = c('#d9b46f'); g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(560, -540); g.lineTo(560, -760); g.quadraticCurveTo(556, -830, 480, -826); g.quadraticCurveTo(430, -820, 430, -766); g.stroke();
  g.strokeStyle = c('#fff1c4', .7); g.lineWidth = 7; g.beginPath(); g.moveTo(552, -550); g.lineTo(552, -756); g.quadraticCurveTo(546, -816, 484, -816); g.stroke();
  box(g, 520, -700, 80, 26, 13, c('#c39a56')); ball(g, 516, -687, 20, 20, c('#ffffff')); ball(g, 604, -687, 20, 20, c('#ffffff')); box(g, 408, -776, 44, 20, 6, c('#a27c42'));
} };
const washer = { w: 640, over: 40, draw(g, c, r) {
  box(g, -310, -790, 620, 780, 38, lin(g, -310, 0, 310, 0, c('#ffffff'), c('#d6ebec'), c('#7fabb6'))); box(g, -250, -14, 90, 16, 5, c('#36586a')); box(g, 160, -14, 90, 16, 5, c('#36586a'));
  box(g, -310, -790, 620, 128, [38, 38, 0, 0], c('#a9cfd4', .7)); box(g, -280, -760, 190, 68, 12, c('#6fa3ae')); line(g, c('#d6ebec'), 5, -262, -726, -110, -726);
  ball(g, 40, -726, 38, 38, c('#f6ffff')); line(g, c('#3d7787'), 8, 40, -726, 58, -750); box(g, 120, -748, 150, 44, 10, c('#0d3444')); for (let i = 0; i < 3; i++) box(g, 134 + i * 30, -738, 18, 24, 4, c('#ff9f58'));
  ball(g, 0, -360, 252, 252, lin(g, -200, -560, 200, -160, c('#f8ffff'), c('#6b9ba6'))); ball(g, 0, -360, 206, 206, c('#1f5265')); g.save(); g.clip();
  g.fillStyle = lin(g, 0, -560, 0, -150, c('#123a4b'), c('#3c93a4')); g.fillRect(-210, -570, 420, 420);
  const cols = ['#ff8f7c', '#ffd06b', '#f0f0e6', '#8c7fd6', '#6fd0b5'];
  for (let i = 0; i < 9; i++) { g.save(); g.translate(Math.cos(i * 2.3) * 110, -250 + Math.sin(i * 1.7) * 60); g.rotate(i * 1.1); box(g, -76, -34, 152, 68, 30, c(cols[i % 5])); line(g, c('#0d3444', .25), 5, -50, -8, 40, 6); g.restore(); }
  shape(g, c('#ffffff', .22), 'M-150 -470 C-100 -540 0 -560 60 -548 C-20 -520 -90 -460 -120 -380 C-150 -390 -168 -430 -150 -470 Z'); g.restore(); box(g, 206, -392, 34, 72, 14, c('#e9f7f7'));
} };
const sink = { w: 640, over: 40, draw(g, c) {
  shape(g, lin(g, -90, 0, 90, 0, c('#f4ffff'), c('#8dbcc2')), 'M-70 -480 L70 -480 C54 -300 60 -140 110 0 L-110 0 C-60 -140 -54 -300 -70 -480 Z');
  shape(g, lin(g, -300, 0, 300, 0, c('#ffffff'), c('#d4ecec'), c('#7eb1b9')), 'M-310 -640 L310 -640 C300 -520 190 -450 0 -450 C-190 -450 -300 -520 -310 -640 Z'); box(g, -326, -664, 652, 38, 19, lin(g, 0, -664, 0, -626, c('#ffffff'), c('#a5cfd2')));
  g.strokeStyle = c('#dcb872'); g.lineWidth = 28; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -664); g.lineTo(0, -750); g.quadraticCurveTo(4, -796, 62, -780); g.stroke(); box(g, -58, -716, 116, 18, 9, c('#dcb872'));
  // круглое зеркало ловит луну
  ball(g, 0, -1080, 236, 236, lin(g, 0, -1320, 0, -850, c('#f4dfb0'), c('#a88552'))); ball(g, 0, -1080, 208, 208, lin(g, -150, -1240, 150, -930, c('#bfeef0'), c('#4a98a8'), c('#2a6e84')));
  g.save(); ball(g, 0, -1080, 208, 208); g.clip(); g.fillStyle = c('#ffffff', .25); g.rotate(.4); g.fillRect(-560, -1300, 60, 600); g.fillRect(-470, -1300, 22, 600); g.restore();
} };
const curtain = { w: 760, over: 60, draw(g, c, r, area) {
  const topY = -1330, n = 11, w = 700; line(g, c('#d8c08c'), 18, -390, topY, 390, topY);
  g.save(); g.beginPath(); g.moveTo(-w / 2, topY + 26); g.lineTo(w / 2, topY + 26); g.lineTo(w / 2 + 14, -60); for (let i = n; i >= 0; i--) { const x = -w / 2 + i / n * w; g.quadraticCurveTo(x + w / n / 2, -30 - (i % 2) * 26, x, -60); } g.closePath();
  g.fillStyle = lin(g, 0, topY, 0, 0, c('#e6e2ff'), c('#b9d8f2')); g.fill(); g.clip();
  for (let i = 0; i < 34; i++) { const x = -320 + (i * 97 % 660), y = topY + 90 + (i * 211 % 1180); g.save(); g.translate(x, y); g.rotate((i % 3 - 1) * .2); g.scale(i % 2 ? 1 : -1, 1); shape(g, c(i % 3 ? '#ff8f7a' : '#ffd07a'), 'M-34 0 C-20 -22 14 -22 28 0 C14 22 -20 22 -34 0 Z M22 0 L48 -18 L44 0 L48 18 Z'); ball(g, -18, -4, 3.5, 3.5, c('#1a4a5a')); g.restore(); }
  for (let i = 0; i < n; i++) { const x = -w / 2 + i / n * w, q = w / n; g.fillStyle = lin(g, x, 0, x + q, 0, [0, c('#2f3a78', .45)], [.35, c('#ffffff', .22)], [.6, c('#ffffff', 0)], [1, c('#2f3a78', .45)]); g.fillRect(x, topY, q + 1, 1400); }
  g.restore(); for (let i = 0; i < n; i += 1) { g.strokeStyle = c('#f4dfb0'); g.lineWidth = 6; g.beginPath(); g.arc(-w / 2 + (i + .5) / n * w, topY + 8, 17, 0, TAU); g.stroke(); }
} };
const ladder = { w: 440, over: 40, draw(g, c, r) {
  const pipe = lin(g, 0, 0, 0, 40, c('#ffffff'), c('#8fb6bd')); for (const x of [-180, 180]) box(g, x - 14, -1180, 28, 900, 14, lin(g, x - 14, 0, x + 14, 0, c('#ffffff'), c('#7ea9b2')));
  for (let i = 0; i < 6; i++) { g.save(); g.translate(0, -1130 + i * 150); box(g, -180, 0, 360, 24, 12, pipe); g.restore(); }
  const drape = (x, y, w, h, a, b) => { box(g, x, y, w, h, [16, 16, 6, 6], lin(g, x, 0, x + w, 0, c(a), c(mix(a, '#ffffff', .25)), c(mix(a, '#4a2a5a', .3)))); g.fillStyle = c(b); g.fillRect(x, y + h - 70, w, 16); g.fillRect(x, y + h - 44, w, 8); for (let q = x + 4; q < x + w; q += 12) box(g, q, y + h - 2, 5, 16, 2, c(b)); };
  drape(-150, -988, 190, 420, '#f0f2ea', '#ff9480'); drape(30, -688, 130, 330, '#ffcb68', '#ffffff');
} };
const basket = { w: 480, over: 60, draw(g, c, r) {
  for (const [x, y, a, col] of [[-120, -480, -.2, '#ff9b86'], [10, -510, .1, '#f4f2e6'], [130, -478, .3, '#8fd8c5'], [60, -530, .5, '#a99be8']]) { g.save(); g.translate(x, y); g.rotate(a); box(g, -90, -60, 180, 150, 56, lin(g, 0, -60, 0, 90, c(col), c(mix(col, '#40305a', .4)))); g.restore(); }
  const body = shape(g, lin(g, -220, 0, 220, 0, c('#e9bd7e'), c('#c08a50'), c('#7a5236')), 'M-226 -470 L226 -470 L186 -16 Q184 0 166 0 L-166 0 Q-184 0 -186 -16 Z');
  g.save(); g.clip(body); for (let y = -450, j = 0; y < 0; y += 34, j++) for (let x = -230 + (j % 2) * 26; x < 230; x += 52) box(g, x, y, 44, 26, 12, c(j % 2 ? '#f6d59c' : '#dba765', .6)); g.restore(); box(g, -240, -492, 480, 38, 19, c('#f4d09a'));
} };
const door = { w: 760, over: 420, draw(g, c) { // приоткрытая дверь: за ней тёплый коридор
  box(g, -330, -1300, 660, 1320, 12, lin(g, -330, 0, 330, 0, c('#e6f4ef'), c('#8fbcc0'))); box(g, -290, -1256, 580, 1280, 6, lin(g, 0, -1256, 0, 0, '#c97a4e', '#e0a062'));
  g.fillStyle = lin(g, -290, 0, -80, 0, 'rgba(160,60,40,.45)', 'rgba(230,170,100,0)'); g.fillRect(-290, -1256, 210, 1270);
  shape(g, lin(g, -90, 0, 290, 0, c('#ffffff'), c('#cfe6e3'), c('#86b3ba')), 'M-96 -1296 L290 -1256 L290 6 L-96 50 Z'); for (const [a, b] of [[-1180, -760], [-680, -130]]) shape(g, lin(g, -50, 0, 250, 0, c('#a9ced0'), c('#dcefec')), `M-54 ${a} L250 ${a + 26} L250 ${b - 6} L-54 ${b + 14} Z`);
  g.fillStyle = 'rgba(255,196,120,.85)'; g.fillRect(-100, -1290, 7, 1330); ball(g, -56, -708, 20, 20, c('#e9b868')); ball(g, -61, -714, 7, 7, '#fff2cc'); glow(g, -190, -560, 420, '#ffb060', .42);
} };

// банки и щётки на бортике
const pump = { w: 210, draw(g, c, r) { const a = r.pick(['#ff8f7c', '#8f86e0', '#ffc15a', '#58c9b4']), h = r(330, 430);
  box(g, -92, -h, 184, h, [54, 54, 22, 22], lin(g, -92, 0, 92, 0, c(mix(a, '#ffffff', .4)), c(a), c(mix(a, '#1c2a5a', .45)))); box(g, -30, -h - 40, 60, 48, 8, c('#f4fbf8')); box(g, -11, -h - 92, 22, 60, 6, c('#dcebea')); shape(g, c('#ffffff'), `M-20 ${-h - 122} L86 ${-h - 122} Q100 ${-h - 118} 98 ${-h - 98} L82 ${-h - 98} L78 ${-h - 104} L-20 ${-h - 92} Z`);
  box(g, -64, -h * .74, 128, h * .42, 16, c('#fff6e4')); ball(g, 0, -h * .57, 34, 34, c(a)); shape(g, c('#ffffff', .85), `M0 ${-h * .57 - 24} C24 ${-h * .57 - 2} 18 ${-h * .57 + 20} 0 ${-h * .57 + 20} C-18 ${-h * .57 + 20} -24 ${-h * .57 - 2} 0 ${-h * .57 - 24} Z`); line(g, c(mix(a, '#1c2a5a', .3)), 6, -34, -h * .4, 34, -h * .4); box(g, -76, -h + 40, 14, h - 90, 7, c('#ffffff', .4)); } };
const duck = { w: 440, flip: true, over: 40, draw(g, c) {
  shape(g, lin(g, 0, -260, 0, 0, c('#ffe27a'), c('#ffc53d'), c('#d98324')), 'M-200 -150 C-240 -190 -190 -210 -150 -180 C-90 -150 -60 -170 -20 -190 C120 -220 210 -160 200 -80 C190 -10 120 0 0 0 C-130 0 -200 -40 -200 -150 Z');
  ball(g, 90, -268, 104, 98, rad(g, 60, -310, 180, c('#fff0a0'), c('#ffcf4a'), c('#e2952c'))); shape(g, lin(g, 0, -270, 0, -210, c('#ff9552'), c('#e25a35')), 'M178 -272 C230 -286 262 -268 260 -250 C250 -216 200 -214 176 -230 Z'); line(g, c('#a83a26'), 4, 184, -246, 246, -250);
  ball(g, 124, -290, 17, 21, c('#1c2c44')); ball(g, 130, -298, 6, 7, c('#ffffff')); shape(g, c('#e79a2e'), 'M-110 -120 C-60 -160 60 -150 90 -110 C70 -50 -20 -40 -70 -60 C-60 -80 -100 -90 -110 -120 Z'); shape(g, c('#ffe27a', .8), 'M-96 -124 C-50 -150 50 -144 78 -112 C40 -120 -30 -110 -60 -90 Z'); ball(g, 60, -320, 26, 14, c('#ffffff', .5)); } };
const brushes = { w: 260, over: 80, draw(g, c, r) {
  for (const [x, a, col, h] of [[-40, -.2, '#ff7f73', 420], [30, .14, '#7c86e6', 450]]) { g.save(); g.translate(x, -60); g.rotate(a); box(g, -13, -h, 26, h, 13, lin(g, -13, 0, 13, 0, c(mix(col, '#ffffff', .4)), c(col))); box(g, -15, -h - 10, 30, 96, 13, c(col)); box(g, 10, -h - 4, 40, 84, 6, c('#ffffff')); for (let i = 0; i < 4; i++) box(g, 10, -h + 2 + i * 20, 40, 9, 3, c(i % 2 ? '#8fe0dc' : '#d6f7f4')); g.restore(); }
  shape(g, lin(g, -100, 0, 100, 0, c('#ffffff'), c('#cfe9ea'), c('#76a9b3')), 'M-104 -240 L104 -240 L90 -18 Q88 0 70 0 L-70 0 Q-88 0 -90 -18 Z'); box(g, -98, -150, 196, 20, 3, c('#ff9f80')); box(g, -95, -118, 190, 9, 3, c('#ffd27a')); box(g, -108, -250, 216, 20, 10, c('#ffffff')); } };
const paste = { w: 220, draw(g, c) {
  shape(g, lin(g, -80, 0, 80, 0, c('#ffffff'), c('#d9f1ee'), c('#83b4bd')), 'M-96 -440 L96 -440 L64 -70 L-64 -70 Z'); box(g, -100, -460, 200, 30, 6, c('#bfdcde')); box(g, -44, -70, 88, 70, 10, lin(g, -44, 0, 44, 0, c('#ff9a88'), c('#c95560'))); for (let i = -3; i < 4; i++) g.fillRect(i * 12, -66, 3, 60);
  const s = shape(g, c('#38b1b8'), 'M-90 -370 C-20 -330 30 -400 90 -360 L78 -230 C30 -270 -20 -200 -78 -240 Z'); g.save(); g.clip(s); shape(g, c('#ff8f7c'), 'M-90 -330 C-20 -290 30 -360 90 -320 L86 -290 C30 -330 -20 -260 -86 -300 Z'); g.restore(); } };
const rolls = { w: 380, draw(g, c) { const one = (x, y) => { box(g, x - 88, y - 150, 176, 150, 26, lin(g, x - 88, 0, x + 88, 0, c('#ffffff'), c('#e8efe8'), c('#96bcc0'))); ball(g, x, y - 146, 86, 22, c('#ffffff')); ball(g, x, y - 146, 28, 8, c('#b98d66')); g.fillStyle = c('#8fb8bd', .35); g.fillRect(x + 20, y - 128, 3, 120); }; one(-92, 0); one(92, 0); one(0, -152); } };
const plunger = { w: 250, over: 30, draw(g, c) { box(g, -14, -560, 28, 440, 14, lin(g, -14, 0, 14, 0, c('#ffd89b'), c('#b57a46'))); shape(g, lin(g, -110, 0, 110, 0, c('#ff9b83'), c('#e65f55'), c('#8a2f4c')), 'M-30 -150 L30 -150 C44 -120 110 -110 112 -30 L118 0 L-118 0 L-112 -30 C-110 -110 -44 -120 -30 -150 Z'); shape(g, c('#ffffff', .3), 'M-80 -40 C-76 -84 -40 -100 -26 -118 C-30 -90 -56 -70 -60 -34 Z'); } };
const jar = { w: 250, draw(g, c, r) { for (let i = 0; i < 11; i++) { g.save(); g.translate(-70 + i * 14, -150); g.rotate((i - 5) * .06); box(g, -5, -140, 10, 200, 5, c('#f6fffd')); ball(g, 0, -142, 13, 20, c('#ffffff')); g.restore(); } box(g, -104, -210, 208, 210, 34, lin(g, -104, 0, 104, 0, c('#c9fbf4', .75), c('#74c9cc', .55), c('#2f8798', .8))); box(g, -84, -190, 18, 150, 9, c('#ffffff', .5)); } };
const soap = { w: 330, draw(g, c) { box(g, -120, -120, 240, 92, 44, lin(g, 0, -120, 0, -28, c('#ffc7d6'), c('#f08fb0'))); box(g, -70, -96, 140, 40, 20, c('#ffe2ea', .5)); shape(g, lin(g, 0, -50, 0, 0, c('#ffffff'), c('#87b9bf')), 'M-160 -56 L160 -56 C150 -14 120 0 80 0 L-80 0 C-120 0 -150 -14 -160 -56 Z'); for (const [x, s] of [[-90, 26], [-52, 16], [96, 20]]) ball(g, x, -120, s, s, c('#ffffff', .8)); } };

const foamHeap = { w: 520, over: 120, draw(g, c, r) { for (let i = 0; i < 24; i++) { const k = i / 23 * 2 - 1, s = r(46, 104) * (1.1 - Math.abs(k) * .5); ball(g, k * 300, -Math.cos(k * 1.4) * r(20, 140), s, s, rad(g, k * 300 - s * .3, -Math.cos(k * 1.4) * 80 - s * .5, s * 2, c('#e6fffb'), c('#7fc6c9'))); } } };
const valve = { w: 300, draw(g, c, r) { box(g, -20, -520, 40, 560, 10, lin(g, -20, 0, 20, 0, c('#cfe6e4'), c('#4c7e8a'))); box(g, -34, -330, 68, 30, 8, c('#9fc4c6')); box(g, -34, -210, 68, 30, 8, c('#9fc4c6')); g.save(); g.translate(0, -266); g.strokeStyle = c('#e2705a'); g.lineWidth = 18; g.beginPath(); g.arc(0, 0, 58, 0, TAU); g.stroke(); for (let i = 0; i < 3; i++) { g.rotate(TAU / 3); box(g, -6, -56, 12, 56, 4, c('#e2705a')); } ball(g, 0, 0, 16, 16, c('#ffd2a0')); g.restore(); } };

export function createScene({ seed, width, lift, calm }) {
  let beam = null;
  const len = p => width * p + 2800, windowX = 960 + hash(seed, 1) * 240, windowY = 70, WW = 430, WH = 560;
  const tone = (area, k) => painter(mix('#b4d6e0', '#ffe2da', area.dawn * .85), mix('#1b6673', '#c9a09a', area.dawn * .75), k, .5);
  const far = lineup([tub, curtain, door, washer, sink, ladder, basket], len(.24), seed, [70, 220], [door, tub]), mid = lineup([pump, duck, brushes, paste, rolls, plunger, jar, soap, pump], len(.44), seed + 1, [60, 380]), close = lineup([foamHeap, valve, foamHeap], len(.68), seed + 2, [500, 1100]);
  const hung = lineup([{ w: 200 }, { w: 200 }, { w: 200 }], len(.44), seed + 3, [800, 1500]);

  return {
    sky(ctx, cam, t, dawn) { // видно только в окне
      const x = windowX - cam.x * .1, y = windowY - (cam.y - lift) * .1; if (x > cam.w || x + WW < 0) return;
      ctx.save(); ctx.beginPath(); ctx.rect(x - 4, y - 4, WW + 8, WH + 8); ctx.clip(); drawSky(ctx, x, y - 60, WW, WH + 80, dawn); drawStars(ctx, x, y, WW, WH, t, dawn, 34, 5); drawMoon(ctx, x + WW * .62, y + 190, 78, dawn);
      cloud(ctx, x + 100 + Math.sin(t * .03) * 60, y + 420, 340, mix('#6c5aa8', '#ffc3bd', dawn), mix('#3f3380', '#f29aa6', dawn)); ctx.restore();
    },
    layers: [
      { p: .1, res: .8, paint(g, a) {
        const c = tone(a, .1), h = a.bottom - a.top;
        g.fillStyle = lin(g, 0, a.top, 0, a.bottom, c('#0f4a5c'), c('#237a86'), c('#2f8f95')); g.fillRect(a.x0, a.top, a.x1 - a.x0, h);
        for (let y = -900; y < 1140; y += 130) for (let x = Math.floor(a.x0 / 130) * 130; x < a.x1; x += 130) {
          const v = hash(x, y); box(g, x + 3, y + 3, 124, 124, 9, lin(g, x, y, x + 130, y + 130, c('#bff2ee', .15 + v * .09), c('#3a95a0', .10))); g.fillStyle = c('#eafffb', .13); g.fillRect(x + 14, y + 11, 70, 4);
          if (v > .9) { g.save(); g.translate(x + 65, y + 65); for (let k = 0; k < 8; k++) { g.rotate(TAU / 8); ball(g, 0, -30, 8, 17, c('#d9fff8', .22)); } g.restore(); }
        }
        g.fillStyle = c('#ffdf9e', .34); g.fillRect(a.x0, 760, a.x1 - a.x0, 14); g.fillRect(a.x0, 820, a.x1 - a.x0, 6);
        for (let x = Math.floor(a.x0 / 65) * 65; x < a.x1; x += 65) ball(g, x + 32, 797, 9, 9, c('#ffb79c', .4));
        // окно: лунный свет вокруг, рама, подоконник, занавесочка
        glow(g, windowX + WW / 2, windowY + 240, 900, a.dawn > .5 ? '#ffc6b8' : '#a9d8ff', .34);
        g.clearRect(windowX, windowY, WW, WH);
        g.strokeStyle = c('#f4fffd'); g.lineWidth = 34; g.beginPath(); g.roundRect(windowX - 8, windowY - 8, WW + 16, WH + 16, 20); g.stroke(); g.lineWidth = 16; line(g, c('#f4fffd'), 18, windowX + WW / 2, windowY, windowX + WW / 2, windowY + WH); line(g, c('#f4fffd'), 18, windowX, windowY + 190, windowX + WW, windowY + 190);
        box(g, windowX - 60, windowY + WH + 12, WW + 120, 34, 12, c('#ffffff')); g.fillStyle = 'rgba(3,40,54,.35)'; g.fillRect(windowX - 50, windowY + WH + 46, WW + 100, 18);
        for (let i = 0; i < 9; i++) shape(g, lin(g, 0, windowY - 40, 0, windowY + 110, c('#fff0dc'), c('#ffb99c')), `M${windowX - 40 + i * 57} ${windowY - 46} h57 v${96 + i % 2 * 12} q-28 34 -57 0 Z`);
      } },
      { p: .24, res: .75, paint(g, a) {
        const c = tone(a, .36); g.save(); putAll(g, far, a, 985, c); g.restore();
        g.fillStyle = lin(g, 0, 985, 0, 1140, c('#7fc4c2'), c('#1f6672')); g.fillRect(a.x0, 985, a.x1 - a.x0, 160);
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, 380, 0, 1060, c('#1b6673', 0), alpha(mix('#1a6470', '#a77785', a.dawn * .55), .62)); g.fillRect(a.x0, 300, a.x1 - a.x0, 840); g.globalCompositeOperation = 'source-over';
      } },
      { p: .44, res: .85, paint(g, a) {
        const c = tone(a, .3); putAll(g, mid, a, 930, c);
        // бортик, на котором всё стоит
        box(g, a.x0 - 40, 926, a.x1 - a.x0 + 80, 44, 0, lin(g, 0, 926, 0, 970, c('#ffffff'), c('#a9d9d8'))); g.fillStyle = lin(g, 0, 970, 0, 1140, c('#4a98a2'), c('#134a5a')); g.fillRect(a.x0, 970, a.x1 - a.x0, 180);
        for (const o of hung) { if (o.x < a.x0 - 160 || o.x > a.x1 + 160) continue; const r = dice(o.seed), L = r(180, 360) + lift * .1, y = a.top; line(g, c('#f3e6c8'), 6, o.x, y, o.x, y + L); // мочалка на верёвочке
          for (let i = 0; i < 40; i++) { const an = i * 2.4, q = Math.sqrt(i / 40) * 78; ball(g, o.x + Math.cos(an) * q, y + L + 70 + Math.sin(an) * q, 24, 24, rad(g, o.x + Math.cos(an) * q - 6, y + L + 62 + Math.sin(an) * q, 34, c(o.seed % 2 ? '#ffc0cf' : '#bfe8ff'), c(o.seed % 2 ? '#e87f9f' : '#5fa6cf'))); } }
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, 480, 0, 1100, alpha('#14525f', 0), alpha(mix('#14525f', '#8f6476', a.dawn * .5), .6)); g.fillRect(a.x0, 400, a.x1 - a.x0, 740); g.globalCompositeOperation = 'source-over';
      }, live(ctx, v) { bubbles(ctx, v, seed, calm); } },
      { p: .68, res: .8, paint(g, a) { const c = tone(a, .62); putAll(g, close, a, 1090, c); } },
    ],
    near: { p: 1.3, pv: 1.1, res: .35, paint(g, a) {
      const r = dice(seed, 31); for (let x = 500; x < a.length; x += r(1500, 2600)) { if (x < a.x0 - 500 || x > a.x1 + 500) continue; for (let i = 0; i < 9; i++) ball(g, x + i * 58 - 230, 1120 - Math.sin(i / 8 * Math.PI) * 26, 64, 64, alpha('#0d4856', .92)); }
    } },
    front(ctx, cam, t, dawn) { // луч из окна поверх всего, совсем слабый
      const warm = dawn > .5; if (!beam || beam.warm !== warm) beam = { warm, c: ray(warm ? '#ffb9a0' : '#9fd6ff') };
      ctx.globalAlpha = .88 + .12 * Math.sin(t * .4); ctx.drawImage(beam.c, windowX - cam.x * .1 - 1000, 0, 1500, 1080); ctx.globalAlpha = 1;
    },
  };
}
// Размытый луч: нарисован маленьким, края тают
function ray(color) {
  const c = sheet(375, 270), g = c.getContext('2d'); g.scale(.25, .25); g.filter = 'blur(12px)';
  for (const [x, w, a] of [[0, 210, .17], [230, 190, .17]]) { g.fillStyle = lin(g, 0, 60, 0, 1040, [0, alpha(color, 0)], [.18, alpha(color, a)], [.6, alpha(color, a * .55)], [1, alpha(color, 0)]); g.beginPath(); g.moveTo(1000 + x, 40); g.lineTo(1000 + x + w, 40); g.lineTo(420 + x * 1.5 + w * 1.5, 1080); g.lineTo(300 + x * 1.2, 1080); g.fill(); }
  return c;
}

function bubbles(ctx, v, seed, calm) {
  const span = v.w + 300;
  for (let i = 0; i < 26; i++) {
    const s = 7 + hash(i, seed, 1) ** 2 * 30, speed = (24 + hash(i, seed, 2) * 40) * (calm ? .5 : 1), life = (v.t * speed + hash(i, seed, 3) * 1400) % 1400, y = v.y0 + 1150 - life;
    let x = hash(i, seed, 4) * span + Math.sin(v.t * .8 + i) * 16; x = v.x0 - 150 + ((x - v.x0) % span + span) % span;
    ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fillStyle = 'rgba(190,255,248,.10)'; ctx.fill(); ctx.strokeStyle = 'rgba(225,255,250,.42)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, s * .72, 3.5, 4.6); ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = s * .14 + 1; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, s * .75, .5, 1.1); ctx.strokeStyle = 'rgba(255,190,220,.5)'; ctx.stroke();
  }
}
