// Твёрдое в «Ночнике»: стёганое одеяло, кубики с буквами, книги, подушки, вата; полки висят на звёздах
import { alpha, ball, box, dice, glow, hash, lin, line, mix, rad, sheet, TAU } from './world-kit.js';
import { star } from './world-dream-sky.js';
import { softPuff } from './world-dream-toys.js';

const T = 60, S = 120;
const CLOTH = ['#3d4fd0', '#5540c4', '#2f6cc8', '#7a48cc', '#3a3fb4', '#2b8fc0', '#a04cc4', '#4a58dc'], GLOWS = ['#8ff6ea', '#ffb0e6', '#ffe6a4', '#c3d0ff'];

// Лоскуты готовятся один раз на масштаб, дальше только раскладываются
const quilts = new Map(), N = 24;
function quilt(k) {
  let c = quilts.get(k); if (c) return c;
  c = sheet(S * 6 * k, S * 4 * k); const g = c.getContext('2d'); quilts.clear(); quilts.set(k, c); g.scale(k, k);
  for (let i = 0; i < N; i++) { g.save(); g.translate(i % 6 * S, Math.floor(i / 6) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); patch(g, i); g.restore(); }
  return c;
}
function patch(g, i) {
  const r = dice(i, 401), a = CLOTH[i % CLOTH.length], b = GLOWS[Math.floor(i * 1.7) % 4], kind = i % 6;
  g.fillStyle = lin(g, 0, 0, S, S, mix(a, '#ffffff', .14), a, mix(a, '#160a52', .22)); g.fillRect(0, 0, S, S);
  // рисунок ткани
  if (kind === 0) for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) star(g, 24 + x * 36, 24 + y * 36, (x + y) % 2 ? 5 : 8, alpha(b, .62), r());
  if (kind === 1) for (let x = -S; x < S; x += 24) { g.fillStyle = alpha(b, .2); g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 11, 0); g.lineTo(x + 11 + S, S); g.lineTo(x + S, S); g.fill(); }
  if (kind === 2) { g.fillStyle = alpha(b, .85); g.beginPath(); g.arc(60, 60, 26, .5, TAU - .9); g.quadraticCurveTo(50, 62, 60 + 26 * Math.cos(.5), 60 + 26 * Math.sin(.5)); g.fill(); star(g, 78, 48, 7, alpha('#ffffff', .85), .2); }
  if (kind === 3) for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) ball(g, 12 + x * 24, 12 + y * 24, 3.6, 3.6, alpha(b, .55));
  if (kind === 5) { star(g, 60, 60, 27, alpha(b, .8), .1); star(g, 60, 60, 15, alpha(mix(b, a, .45), .8), .1); }
  // пухлость: свет сверху, провал у шва, складочки от стежков
  g.fillStyle = rad(g, 48, 42, 88, [0, 'rgba(210,225,255,.26)'], [.55, 'rgba(160,170,255,.05)'], [1, 'rgba(14,4,60,.5)']); g.fillRect(0, 0, S, S);
  for (const [x0, y0, x1, y1, f] of [[0, 0, 0, 15, .5], [0, S, 0, S - 22, .72], [0, 0, 15, 0, .45], [S, 0, S - 20, 0, .62]]) { g.fillStyle = lin(g, x0, y0, x1, y1, `rgba(14,4,60,${f})`, 'rgba(14,4,60,0)'); g.fillRect(0, 0, S, S); }
  g.lineCap = 'round'; for (let q = 0; q < 26; q++) { const side = q % 4, u = r(10, S - 10), L = r(9, 21), v = r(-4, 4); g.strokeStyle = q % 3 ? 'rgba(14,4,60,.24)' : 'rgba(215,225,255,.2)'; g.lineWidth = r(1.4, 3); const at = (d, w) => side === 0 ? [u + w, d] : side === 1 ? [u + w, S - d] : side === 2 ? [d, u + w] : [S - d, u + w]; g.beginPath(); g.moveTo(...at(3, 0)); g.lineTo(...at(L, v)); g.stroke(); }
  g.setLineDash([9, 7]); g.lineWidth = 2.6; g.strokeStyle = 'rgba(214,226,255,.5)'; g.beginPath(); g.roundRect(8, 8, S - 16, S - 16, 9); g.stroke(); g.setLineDash([]);
}
function mass(g, x0, x1, h) {
  const k = g.getTransform().a, q = quilt(k), w = S * k;
  for (let y = 0, j = 0; y < h; y += S, j++) for (let i = Math.floor(x0 / S); i * S < x1; i++) { // сосед не того же лоскута
    let n = Math.floor(hash(i, j, 31) * N); if (n % 8 === Math.floor(hash(i - 1, j, 31) * N) % 8) n = (n + 3) % N;
    g.drawImage(q, n % 6 * w, Math.floor(n / 6) * w, w, w, i * S, y, S + .5, S + .5);
  }
}

// ---- вещи ----
const kindOf = o => { const v = hash(o.seed, 77); if (o.float && o.h <= 120 && v < .42) return 'cloud'; if (o.w >= 120 && v > .74) return 'pillow'; return o.w >= 180 && v < .6 ? 'books' : 'cubes'; };
const WORDS = { 3: ['СОН', 'ДОМ', 'НИТ'], 4: ['НОЧЬ', 'ЛУНА'], 5: ['НОСОК', 'НОСКИ'], 6: ['ЗВЕЗДА'] }, PAINT = ['#ff7fc0', '#3fd0cc', '#ffc066', '#8f7dff', '#5fa8ff'];
function cubes(g, o, r) {
  const { x, y, w, h } = o, s = h % S === 0 && w % S === 0 ? S : T, nx = Math.round(w / s), ny = Math.round(h / s), word = ny === 1 && WORDS[nx] ? r.pick(WORDS[nx]) : null, shift = Math.floor(r() * 5);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = PAINT[(i * 2 + j * 3 + shift) % 5], q = x + i * s, v = y + j * s, m = s * .11, cx = q + s / 2, cy = v + s / 2;
    g.fillStyle = lin(g, q, v, q + s * .4, v + s, '#fff6ff', '#dccbff', '#9a80dc'); g.fillRect(q, v, s, s);
    box(g, q + m, v + m, s - m * 2, s - m * 2, s * .1, lin(g, 0, v, 0, v + s, mix(a, '#ffffff', .3), a, mix(a, '#4a1f9a', .3))); g.lineWidth = s * .025; g.strokeStyle = 'rgba(60,20,120,.35)'; g.stroke();
    if (word) { g.font = `800 ${s * .56}px "Golos Text", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(60,20,120,.4)'; g.fillText(word[i], cx + s * .015, cy + s * .055); g.fillStyle = '#fffaff'; g.fillText(word[i], cx, cy + s * .025); g.textBaseline = 'alphabetic'; }
    else { const n = (i + j * 2 + shift) % 4; if (n === 0) star(g, cx, cy, s * .23, '#fffaff', .1); else if (n === 1) { g.fillStyle = '#fffaff'; g.beginPath(); g.arc(cx, cy, s * .22, .6, TAU - .8); g.quadraticCurveTo(cx - s * .06, cy + s * .02, cx + s * .22 * Math.cos(.6), cy + s * .22 * Math.sin(.6)); g.fill(); } else if (n === 2) { g.fillStyle = '#fffaff'; g.beginPath(); g.arc(cx - s * .1, cy + s * .04, s * .1, 0, TAU); g.arc(cx + s * .02, cy - s * .05, s * .13, 0, TAU); g.arc(cx + s * .13, cy + s * .05, s * .09, 0, TAU); g.rect(cx - s * .1, cy + s * .02, s * .23, s * .12); g.fill(); } else { g.fillStyle = '#fffaff'; g.beginPath(); g.moveTo(cx, cy + s * .2); g.bezierCurveTo(cx - s * .38, cy - s * .06, cx - s * .14, cy - s * .28, cx, cy - s * .08); g.bezierCurveTo(cx + s * .14, cy - s * .28, cx + s * .38, cy - s * .06, cx, cy + s * .2); g.fill(); } }
    g.fillStyle = 'rgba(40,14,100,.5)'; if (i) g.fillRect(q - 1.5, v, 3, s); if (j) g.fillRect(q, v - 1.5, s, 3);
  }
}
function books(g, o, r) {
  const { x, y, w, h } = o, n = Math.round(h / 30), lh = h / n;
  for (let i = 0; i < n; i++) {
    const a = r.pick(['#ff7fbe', '#4a63e8', '#36bcc4', '#8a5cf0', '#ffb45e', '#5a48d0']), v = y + i * lh, flip = r() > .5; g.fillStyle = '#2a1c7c'; g.fillRect(x, v, w, lh);
    box(g, x, v + 4, w, lh - 8, 2, lin(g, 0, v, 0, v + lh, '#ffffff', '#bfb4ec')); g.fillStyle = 'rgba(90,70,190,.32)'; for (let q = 1; q < 3; q++) g.fillRect(x, v + 4 + q * (lh - 8) / 3, w, 1.5);
    g.fillStyle = lin(g, 0, v, 0, v + lh, mix(a, '#ffffff', .32), a, mix(a, '#1c0a5a', .35)); g.fillRect(x, v, w, 5.5); g.fillRect(x, v + lh - 5.5, w, 5); const sp = Math.min(w * .66, 140 + r() * 60), q = flip ? x + w - sp : x; box(g, q, v, sp, lh - .5, flip ? [9, 0, 0, 9] : [0, 9, 9, 0]); g.fill();
    g.fillStyle = 'rgba(255,240,190,.9)'; g.fillRect(q + 34, v + lh / 2 - 2, sp - 74, 4); star(g, q + 18, v + lh / 2, 5.5, '#fff0be', .1); star(g, q + sp - 20, v + lh / 2, 5.5, '#fff0be', .1);
  }
}
function pillow(g, o, r) { // атласная подушка с пуговицами-утяжками
  const { x, y, w, h } = o, a = r.pick(['#ff8fcb', '#7f8cff', '#58cfe0', '#a87cff']), n = Math.max(1, Math.round(w / 120)), rows = Math.max(1, Math.round(h / 100)), cw = w / n, ch = h / rows;
  g.fillStyle = lin(g, 0, y, 0, y + h, mix(a, '#ffffff', .5), a, mix(a, '#2a1080', .4)); g.fillRect(x, y, w, h);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) {
    const cx = x + (i + .5) * cw, cy = y + (j + .52) * ch, R = Math.max(cw, ch) * .7; g.save(); g.beginPath(); g.rect(x + i * cw, y + j * ch, cw, ch); g.clip(); g.fillStyle = rad(g, cx, cy, R, [0, alpha('#2a1080', .55)], [.22, alpha('#2a1080', .1)], [.5, alpha('#ffffff', .26)], [.8, alpha('#ffffff', .02)], [1, alpha('#2a1080', .3)]); g.fillRect(x + i * cw, y + j * ch, cw, ch);
    g.lineCap = 'round'; for (let q = 0; q < 12; q++) { const b = q / 12 * TAU + .2, d = R * r(.4, .75); g.strokeStyle = q % 2 ? 'rgba(42,16,128,.28)' : 'rgba(255,255,255,.32)'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx + Math.cos(b) * 13, cy + Math.sin(b) * 11); g.quadraticCurveTo(cx + Math.cos(b + .12) * d * .6, cy + Math.sin(b + .12) * d * .5, cx + Math.cos(b) * d, cy + Math.sin(b) * d * .8); g.stroke(); } g.restore();
    ball(g, cx, cy, 10, 9, lin(g, 0, cy - 9, 0, cy + 9, '#fff4d0', '#ffc27a')); ball(g, cx - 3, cy - 3, 3, 2.4, '#ffffff');
  }
  g.lineWidth = 9; g.strokeStyle = mix(a, '#ffffff', .62); g.beginPath(); g.roundRect(x + 3, y + 3, w - 6, h - 6, 15); g.stroke(); g.setLineDash([5, 8]); g.lineWidth = 9; g.strokeStyle = alpha(mix(a, '#2a1080', .3), .55); g.stroke(); g.setLineDash([]);
}
function thing(g, o, r) {
  const kind = kindOf(o);
  if (kind === 'cloud') { g.fillStyle = lin(g, 0, o.y, 0, o.y + o.h, '#ffffff', '#c9ccff', '#8f8af0'); g.fillRect(o.x, o.y, o.w, o.h); } else ({ cubes, books, pillow })[kind](g, o, r);
}
function woolCloud(g, o) { // клубы ваты вокруг ровного верха: стоять можно ровно там, где светлая кромка
  const { x, y, w, h } = o, r = dice(o.seed, 303), p = new Path2D(), list = [], add = (u, v, s) => { list.push([u, v, s]); p.moveTo(u + s, v); p.arc(u, v, s, 0, TAU); }, n = Math.round(w / 40);
  for (let i = 0; i <= n; i++) { const k = i / n, s = r(20, 27) * (h > 70 ? 1.2 : 1); add(x + s * .8 + k * (w - s * 1.6), y + h - s * .8 + Math.sin(k * Math.PI) * 7, s); }
  for (let j = 0; j < h / 40 - .5; j++) for (const e of [0, 1]) { const s = r(20, 25); add(e ? x + w - s * .78 : x + s * .78, y + 25 + j * 36, s); } const deep = list.length;
  for (let i = 0; i < n * h / 70; i++) list.push([x + 28 + r() * (w - 56), y + 24 + r() * Math.max(6, h - 54), r(20, 30)]);
  p.roundRect(x, y, w, h * .8, 17); g.fillStyle = lin(g, 0, y, 0, y + h, '#ffffff', '#cdd0ff', '#8b84ee'); g.fill(p); g.save(); g.clip(p);
  list.map((q, i) => [...q, i < deep]).sort((a, b) => b[1] - a[1]).forEach(([u, v, s, low]) => softPuff(g, u, v, s, low ? '#eceeff' : '#ffffff', low ? '#b4b4fb' : '#d8dcff', '#6a5fd8', .9));
  g.fillStyle = lin(g, 0, y + h * .45, 0, y + h + 8, 'rgba(92,72,208,0)', 'rgba(92,72,208,.5)'); g.fillRect(x - 20, y, w + 40, h + 20); g.fillStyle = lin(g, 0, y, 0, y + 24, '#ffffff', 'rgba(255,255,255,0)'); g.fillRect(x, y, w, 24); g.restore();
}
function halo(g, x0, x1, y, color, a, blur) { // свечение кромки: тень от невидимой линии, поэтому без жёстких краёв
  const k = g.getTransform().a; g.save(); g.shadowColor = alpha(color, a); g.shadowBlur = blur * k; g.shadowOffsetY = 4000 * k; g.fillStyle = '#ffffff'; g.fillRect(x0, y - 4000, x1 - x0, 5); g.restore();
}
function trim(g, o, r, one) {
  const { x, y, w } = o, x1 = x + w;
  if (one && kindOf(one) === 'cloud') woolCloud(g, one);
  halo(g, x + 10, x1 - 10, y - 1, '#7ff2ff', .95, one ? 20 : 26);
  if (one) { box(g, x + 9, y, w - 18, 5, 2.5, '#ffffff'); return; }
  // пушистая оторочка: вата свисает с кромки, верх ровный
  const from = x + (o.left ? 14 : 4), to = x1 - (o.right ? 14 : 4); if (to - from < 12) return;
  const list = []; for (let q = from; q <= to;) { list.push([q, r(9, 15)]); q += r(14, 23); }
  for (const [q, s] of list) ball(g, q, y + 15 + s * .35, s + 2, s + 3, 'rgba(24,10,90,.35)');
  for (const [q, s] of list) ball(g, q, y + 12 + s * .3, s, s * .98, rad(g, q - s * .3, y + 8, s * 1.7, '#ffffff', '#dfe4ff', '#a7a6f6'));
  box(g, x + (o.left ? 8 : 0), y, w - (o.left ? 8 : 0) - (o.right ? 8 : 0), 13, [6, 6, 8, 8], lin(g, 0, y, 0, y + 13, '#ffffff', 'rgba(240,243,255,.2)'));
}
function shelf(g, o) { // дощечка висит на двух нитках, а нитки на звёздах
  const { x, y, w } = o, r = dice(o.seed, 9), hang = w > 100 ? [x + 22, x + w - 22] : [x + w / 2];
  hang.forEach((q, i) => { const L = 112 + r(0, 46) + i * 14; line(g, 'rgba(206,222,255,.62)', 2.6, q, y - L, q, y); glow(g, q, y - L, 40, i % 2 ? '#ffa6e2' : '#8ff6ec', .75); star(g, q, y - L, 10, i % 2 ? '#ffe0f5' : '#e6fffb', .15 - i * .3); });
  halo(g, x + 8, x + w - 8, y, '#7ff2ff', .95, 20);
  box(g, x + 1, y, w - 2, 21, 9, lin(g, 0, y, 0, y + 21, '#ffffff', '#c8b8ff', '#7a62dc')); g.save(); g.clip();
  for (let q = x + 12, i = 0; q < x + w; q += 30, i++) { g.fillStyle = alpha(PAINT[i % 5], .8); g.fillRect(q, y + 7, 15, 14); } g.fillStyle = lin(g, 0, y + 6, 0, y + 21, 'rgba(60,20,140,0)', 'rgba(60,20,140,.45)'); g.fillRect(x, y + 6, w, 15); g.restore();
  box(g, x + 5, y + .5, w - 10, 6, 3, '#ffffff'); for (const q of hang) { ball(g, q, y + 11, 6.5, 6.5, '#fff3cf'); ball(g, q, y + 11, 2.4, 2.4, '#6a4ad0'); }
}

export const look = {
  shadow: '#0a0438', light: '#dff3ff', deep: '#150a4c', base: '#3d3fb8',
  cap: '#ffffff', capLow: '#b9c4ff', capHeight: 15, edge: '#ffffff', frame: '#8b7cf4', frameWidth: 7,
  water: { top: 'rgba(255,120,214,.88)', mid: 'rgba(176,50,206,.93)', low: 'rgba(64,18,140,.97)', shine: '#ffe6fb', foam: '#ffd0f4' },
  mass, thing, trim, shelf,
};
