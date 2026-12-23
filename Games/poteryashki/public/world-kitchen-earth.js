// Кухня, твёрдое: мраморная столешница с медным кантом, расписной кафель, съедобные и хозяйственные глыбы, полки, суп
import { alpha, ball, box, dice, hash, lin, line, mix, rad, shape, TAU } from './world-kit.js';

export const look = {
  shadow: '#12060a', light: '#ffe9bf', deep: '#2a100f', base: '#b8683f',
  cap: '#fffbea', capLow: '#ecd3a0', capHeight: 24, edge: '#ffffff',
  water: { top: 'rgba(255,146,72,.96)', mid: 'rgba(226,62,42,.97)', low: 'rgba(118,16,30,.98)', shine: '#ffeeb0', foam: null },
  mass, thing, trim, shelf, pool,
};

// ---- кафель: плитка в клетку уровня, глазурь тёплая, узор через одну ----
const CLAY = ['#d9824c', '#cf7443', '#e0935a', '#c96a3e'];
const petal = (g, n, d, a, b, fill) => { g.fillStyle = fill; for (let k = 0; k < n; k++) { g.rotate(TAU / n); g.beginPath(); g.ellipse(0, -d, a, b, 0, 0, TAU); g.fill(); } };
const MOTIF = [
  g => { for (const [x, y] of [[-27, -27], [27, -27], [27, 27], [-27, 27]]) { ball(g, x, y, 21, 21, '#1d7257'); ball(g, x, y, 14, 14, '#fbe8bd'); ball(g, x, y, 7, 7, '#d8543c'); } ball(g, 0, 0, 8, 8, '#e9a637'); petal(g, 4, 13, 3.6, 6, '#1d7257'); },
  g => { petal(g, 8, 14, 5, 11, '#d8543c'); petal(g, 8, 9, 2.4, 6, '#ffcf6a'); ball(g, 0, 0, 5.5, 5.5, '#1d7257'); for (const [x, y] of [[-24, -24], [24, -24], [24, 24], [-24, 24]]) ball(g, x, y, 4, 4, '#1d7257'); },
  g => { shape(g, '#1d7257', 'M0 -25 L25 0 L0 25 L-25 0 Z'); shape(g, '#fbe8bd', 'M0 -17 L17 0 L0 17 L-17 0 Z'); petal(g, 4, 7, 3.6, 7, '#e9a637'); ball(g, 0, 0, 3.5, 3.5, '#d8543c'); },
  g => { g.rotate(-.5); shape(g, lin(g, 0, -13, 0, 13, '#ffe57a', '#efae2f'), 'M-21 0 C-16 -15 14 -16 20 -4 L25 0 L20 4 C14 16 -16 15 -21 0 Z'); g.fillStyle = 'rgba(255,255,255,.6)'; ball(g, -6, -6, 6, 2.4, 'rgba(255,255,255,.7)'); shape(g, '#1d7257', 'M-20 -2 C-22 -16 -10 -20 -2 -17 C-4 -9 -12 -4 -20 -2 Z'); },
  g => { g.rotate(.5); shape(g, lin(g, 0, -10, 0, 12, '#ff7a55', '#c4332c'), 'M-14 -9 C4 -14 20 -4 24 14 C12 8 -4 12 -14 4 C-20 0 -20 -7 -14 -9 Z'); line(g, '#1d7257', 4, -15, -4, -23, -10); },
];
function mass(g, x0, x1, h) {
  g.fillStyle = '#6b2f22'; g.fillRect(x0, 0, x1 - x0, h);
  for (let y = 0, r = 0; y < h; y += 60, r++) for (let i = Math.floor(x0 / 60) - 1; i * 60 < x1; i++) {
    const v = hash(i, r, 3), x = i * 60, odd = (i + r) & 1, a = odd ? CLAY[Math.floor(v * 4)] : mix('#f3dcab', '#e6c68c', v);
    box(g, x + 1.5, y + 1.5, 57, 57, 6, lin(g, x, y, x + 20, y + 60, mix(a, '#ffffff', .2), a, mix(a, '#5a1f1c', .26)));
    if (!odd) { g.save(); g.translate(x + 30, y + 30); g.beginPath(); g.roundRect(-28, -28, 56, 56, 5); g.clip(); const pick = hash(i >> 1, r >> 1, 8), n = v > .93 ? 4 : v > .85 ? 3 : pick < .42 ? 0 : pick < .74 ? 1 : 2; g.globalAlpha = .92; MOTIF[n](g); g.restore(); }
    else { g.fillStyle = 'rgba(255,228,176,.18)'; g.beginPath(); g.roundRect(x + 9, y + 9, 42, 42, 4); g.fill(); }
    g.fillStyle = 'rgba(255,255,255,.38)'; g.beginPath(); g.roundRect(x + 6, y + 4.5, 24 + v * 20, 3, 1.5); g.fill(); // блик глазури
  }
}

// ---- глыбы ----
const hole = (g, x, y, a, b) => { ball(g, x, y, a, b, lin(g, 0, y - b, 0, y + b, '#b96a14', '#e9a42c', '#f7c24a')); g.strokeStyle = 'rgba(255,248,190,.8)'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(x, y + 1, a, b, 0, .3, 2.8); g.stroke(); };
function cheese(g, { x, y, w, h }, r) {
  g.fillStyle = lin(g, 0, y, 0, y + h, '#fff09a', '#ffd250', '#eda02f'); g.fillRect(x, y, w, h);
  const n = Math.round(w * h / 2300); for (let i = 0; i < n; i++) { const a = r(7, 21), px = x + (i + r(.2, .8)) / n * w, py = y + 24 + r(0, Math.max(6, h - 42)); hole(g, px, py, a, a * r(.78, .98)); }
  g.fillStyle = lin(g, 0, y + h - 12, 0, y + h, '#e4623f', '#a93328'); g.fillRect(x, y + h - 11, w, 11);
}
function ginger(g, { x, y, w, h }, r) { // пряник: глазурь волной, мармелад
  g.fillStyle = lin(g, 0, y, 0, y + h, '#d98a4a', '#b8632f', '#86401f'); g.fillRect(x, y, w, h);
  for (let i = 0; i < w * h / 700; i++) ball(g, x + r() * w, y + r() * h, r(1, 3), r(1, 2.2), i % 2 ? 'rgba(90,36,16,.35)' : 'rgba(255,204,140,.3)');
  // глазурь стекает сверху
  g.beginPath(); g.moveTo(x - 4, y - 4); g.lineTo(x - 4, y + 15); let q = x - 4, i = 0; while (q < x + w + 4) { const s = 16 + hash(i, w, h) * 16, d = 13 + hash(i, h, 5) * Math.min(22, h * .24); g.bezierCurveTo(q, y + 12 + d, q + s, y + 12 + d, q + s, y + 13); q += s; i++; } g.lineTo(x + w + 4, y - 4); g.closePath();
  g.save(); g.shadowColor = 'rgba(70,20,10,.55)'; g.shadowBlur = 5; g.shadowOffsetY = 3; g.fillStyle = lin(g, 0, y, 0, y + 40, '#ffffff', '#ffe9d2'); g.fill(); g.restore();
  g.strokeStyle = '#fff3e0'; g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); for (let p = x + 14; p < x + w - 12; p += 4) { const v = y + h - 17 + Math.sin((p - x) * .22) * 5; p === x + 14 ? g.moveTo(p, v) : g.lineTo(p, v); } g.stroke();
  if (h > 90) for (let p = x + 34, k = 0; p < x + w - 20; p += 52, k++) { const c = ['#ff6f52', '#ffd046', '#37a377'][(k + w / 60) % 3 | 0], v = y + h * .6; ball(g, p, v + 2, 11, 11, 'rgba(70,20,10,.4)'); ball(g, p, v, 11, 11, rad(g, p - 4, v - 5, 17, mix(c, '#ffffff', .6), c, mix(c, '#4a1020', .35))); ball(g, p - 4, v - 5, 3, 2, 'rgba(255,255,255,.9)'); }
}
const JARS = ['МУКА', 'СОЛЬ', 'ЧАЙ', 'САХАР', 'РИС', 'МАК'];
function tin(g, { x, y, w, h }, r) { // эмалевая посудина с подписью
  const red = r() > .5, a = red ? '#e4573f' : '#fbf0d6', b = red ? '#fff3da' : '#1f7a5e';
  g.fillStyle = lin(g, x, 0, x + w, 0, [0, mix(a, '#ffffff', .25)], [.2, mix(a, '#ffffff', .5)], [.45, a], [1, mix(a, '#4a1a24', .42)]); g.fillRect(x, y, w, h); g.fillStyle = lin(g, 0, y, 0, y + h, 'rgba(255,255,255,.25)', 'rgba(255,255,255,0)', 'rgba(60,14,20,.3)'); g.fillRect(x, y, w, h);
  g.fillStyle = b; g.fillRect(x, y + 13, w, 6); g.fillRect(x, y + h - 15, w, 9);
  if (h > 100 && w > 110) {
    const text = JARS.filter(s => s.length * 26 < w - 50)[Math.floor(r() * 3)] ?? 'ЧАЙ', s = Math.min(46, h * .34), cw = Math.min(w - 30, text.length * s * .74 + 40), cy = y + h * .53;
    box(g, x + w / 2 - cw / 2, cy - s * .72, cw, s * 1.44, 12, red ? '#fff3da' : '#fffaf0'); g.strokeStyle = red ? '#f0b04a' : '#1f7a5e'; g.lineWidth = 3; g.beginPath(); g.roundRect(x + w / 2 - cw / 2 + 5, cy - s * .72 + 5, cw - 10, s * 1.44 - 10, 8); g.stroke();
    g.fillStyle = red ? '#8c2a24' : '#165a46'; g.font = `800 ${s}px "Golos Text", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x + w / 2, cy + 2);
  } else for (let p = x + 28, k = 0; p < x + w - 14; p += 30, k++) ball(g, p, y + h * (k % 2 ? .42 : .66), 6.5, 6.5, b);
}
const PLANKS = [['#f2c07c', '#c98548'], ['#d98f55', '#a55c34'], ['#ffdca2', '#dba262'], ['#b8683f', '#7c3c28']];
function boards(g, { x, y, w, h }, r) { // стопка разделочных досок
  const n = Math.max(2, Math.round(h / 32)), lh = h / n; g.fillStyle = '#4a1d18'; g.fillRect(x, y, w, h);
  for (let i = 0; i < n; i++) {
    const [a, b] = PLANKS[(i + Math.floor(r() * 3)) % 4], yy = y + i * lh, l = i ? r(0, Math.min(16, w * .08)) : 0, q = i ? r(0, Math.min(16, w * .08)) : 0;
    box(g, x + l, yy + 1, w - l - q, lh - 3, 9, lin(g, 0, yy, 0, yy + lh, mix(a, '#ffffff', .35), a, b));
    g.save(); g.clip(); for (let k = 0; k < 3; k++) { const v = yy + 9 + k * (lh - 12) / 3; g.strokeStyle = alpha(b, .55); g.lineWidth = 1.8; g.beginPath(); g.moveTo(x, v); g.bezierCurveTo(x + w * .3, v + r(-4, 4), x + w * .6, v + r(-4, 4), x + w, v); g.stroke(); } g.restore();
    const side = r() > .5; box(g, side ? x + l + 16 : x + w - q - 50, yy + lh / 2 - 5, 34, 10, 5, '#4a1d18');
  }
}
function choco(g, { x, y, w, h }) { // плитка шоколада, угол ещё в фольге
  const nx = Math.round(w / 60), ny = Math.max(1, Math.round(h / 60)), cw = w / nx, ch = h / ny; g.fillStyle = '#5a2a1c'; g.fillRect(x, y, w, h);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const u = x + i * cw, v = y + j * ch; box(g, u + 2, v + 2, cw - 4, ch - 4, 5, '#7a3c26'); shape(g, '#a55c3a', `M${u + 2} ${v + 2} h${cw - 4} l-9 9 h${-(cw - 22)} v${ch - 22} l-9 9 Z`); shape(g, '#421a14', `M${u + cw - 2} ${v + ch - 2} h${-(cw - 4)} l9 -9 h${cw - 22} v${-(ch - 22)} l9 -9 Z`); box(g, u + 11, v + 11, cw - 22, ch - 22, 3, lin(g, u, v, u + cw, v + ch, '#8a4a2e', '#6b3222')); }
  const e = x + w * .62; shape(g, lin(g, e, 0, x + w, 0, '#ffe08a', '#e8a038', '#fff0b0', '#c9772c'), `M${e + 16} ${y - 2} l-14 ${h * .2} l12 ${h * .18} l-20 ${h * .22} l14 ${h * .2} l-10 ${h * .24} H${x + w + 2} V${y - 2} Z`); shape(g, lin(g, 0, y, 0, y + h, '#f2674c', '#a82a30'), `M${e + 46} ${y - 2} l-8 ${h * .5} l10 ${h * .54} H${x + w + 2} V${y - 2} Z`); g.fillStyle = 'rgba(255,240,200,.85)'; g.fillRect(e + 64, y + h * .5 - 4, Math.max(0, x + w - e - 84), 8);
}
function thing(g, o, r) {
  const { w, h } = o, k = r();
  if (h > 190) return (k < .5 ? boards : tin)(g, o, r);
  if (h <= 60 && w >= 180 && k > .72) return choco(g, o);
  (k < .28 ? cheese : k < .52 ? ginger : k < .76 ? tin : boards)(g, o, r);
}

// ---- столешница: жилки мрамора, медный кант, полотенца, мёд ----
function trim(g, o, r, isThing) {
  if (isThing) return; const { x, y, w } = o, h = look.capHeight;
  g.save(); g.beginPath(); g.rect(x + (o.left ? 15 : 0), y + 6, w - (o.left ? 15 : 0) - (o.right ? 15 : 0), h - 6); g.clip();
  for (let q = x + r(20, 90); q < x + w; q += r(60, 210)) { g.strokeStyle = `rgba(150,110,70,${r(.16, .4)})`; g.lineWidth = r(1, 2.6); g.beginPath(); g.moveTo(q, y + 4); g.bezierCurveTo(q + r(6, 20), y + 10, q + r(8, 30), y + 14, q + r(20, 60), y + h + 2); g.stroke(); }
  g.restore();
  const l = o.left ? 5 : 0, e = o.right ? 5 : 0; g.fillStyle = lin(g, 0, y + h, 0, y + h + 7, '#ffc48c', '#d2753f', '#7c3420'); g.fillRect(x + l, y + h, w - l - e, 7);
  if (w < 300) return;
  for (let q = x + r(70, 330); q < x + w - 200; q += r(560, 1050)) {
    if (r() < .55) { // клетчатое полотенце
      const W = r(96, 150), L = r(58, 84), a = r.pick(['#e4573f', '#23815f', '#e9a637']);
      g.save(); g.shadowColor = 'rgba(30,6,8,.5)'; g.shadowBlur = 9; g.shadowOffsetY = 5; shape(g, '#fff4dc', `M${q} ${y - 1} h${W} v${L} q${-W * .13} 9 ${-W * .25} 0 t${-W * .25} 0 t${-W * .25} 0 t${-W * .25} 0 Z`); g.restore();
      g.save(); g.beginPath(); g.rect(q, y - 1, W, L + 1); g.clip(); g.fillStyle = alpha(a, .5); for (let k = 8; k < W; k += 26) g.fillRect(q + k, y, 13, L + 8); for (let k = 8; k < L; k += 26) g.fillRect(q, y + k, W, 13); g.fillStyle = lin(g, q, 0, q + W, 0, [0, 'rgba(60,10,20,.22)'], [.22, 'rgba(255,255,255,.2)'], [.5, 'rgba(60,10,20,.12)'], [.75, 'rgba(255,255,255,.18)'], [1, 'rgba(60,10,20,.3)']); g.fillRect(q, y, W, L + 8); g.restore(); g.fillStyle = 'rgba(255,255,255,.9)'; g.fillRect(q, y - 1, W, 5);
    } else { // пролитый мёд
      const n = 3 + Math.floor(r() * 3); let p = q; g.beginPath(); g.moveTo(p - 16, y); for (let i = 0; i < n; i++) { const s = r(17, 30), L = r(18, 74); g.bezierCurveTo(p, y + 4, p, y + L, p + s / 2, y + L); g.bezierCurveTo(p + s, y + L, p + s - 2, y + 14, p + s + 9, y + 12); p += s + 9; } g.quadraticCurveTo(p + 6, y + 8, p + 18, y); g.closePath();
      g.save(); g.shadowColor = 'rgba(50,10,4,.5)'; g.shadowBlur = 7; g.shadowOffsetY = 4; g.fillStyle = lin(g, 0, y, 0, y + 80, '#ffe27a', '#ffb02e', '#dd7416'); g.fill(); g.restore(); g.save(); g.clip(); g.fillStyle = 'rgba(255,252,214,.85)'; g.fillRect(q - 16, y, p - q + 40, 4); let z = q; for (let i = 0; i < n; i++) { box(g, z + 6, y + 9, 4, 18 + hash(i, q | 0) * 20, 2, 'rgba(255,250,200,.7)'); z += 33; } g.restore();
    }
  }
}
function shelf(g, o) { // дубовая полка на медных уголках, под ней чашки
  const { x, y, w } = o, r = dice(o.seed, 11);
  for (const q of w > 150 ? [x + 28, x + w - 28] : [x + w / 2]) shape(g, lin(g, q - 9, 0, q + 9, 0, '#ffcf9c', '#d2753f', '#7c3420'), `M${q - 8} ${y + 14} h16 v20 q0 14 -8 18 q-8 -4 -8 -18 Z`);
  if (w > 170) for (let q = x + 64; q < x + w - 56; q += 56) { if (r() < .3) continue; const a = r.pick(['#fff0d4', '#e8634a', '#f0b83e', '#2f8f6c']); g.strokeStyle = '#e8a268'; g.lineWidth = 3; g.beginPath(); g.arc(q, y + 22, 5, -1.6, 2.6); g.stroke(); g.save(); g.translate(q, y + 26); g.rotate(.32); g.strokeStyle = a; g.lineWidth = 4; g.beginPath(); g.arc(0, 6, 7, 0, TAU); g.stroke(); shape(g, lin(g, -4, 0, 22, 24, mix(a, '#ffffff', .4), a, mix(a, '#3a1020', .35)), 'M4 -4 L26 -4 Q28 20 14 22 Q2 20 4 -4 Z'); g.restore(); }
  box(g, x + 1, y, w - 2, 21, 7, lin(g, 0, y, 0, y + 21, '#ffe3ad', '#e0a05c', '#9a5530')); box(g, x + 6, y + 1, w - 12, 5.5, 2.7, '#fffbe6'); line(g, 'rgba(120,60,30,.4)', 2, x + 14, y + 13, x + w * .5, y + 14, x + w - 14, y + 12);
}

// ---- суп в ямах: пузыри лопаются, капли жира, пар. Рисуется каждый кадр ----
function pool(ctx, o, cam, t, calm) {
  if (!o.open) return; const x0 = Math.max(o.x + 16, cam.x - 30), x1 = Math.min(o.x + o.w - 16, cam.x + cam.w + 30);
  for (let i = Math.floor(x0 / 64); i <= x1 / 64; i++) {
    const v = hash(i, 5), x = i * 64 + v * 46; if (x < x0 || x > x1) continue;
    ctx.fillStyle = `rgba(255,214,96,${.5 + .3 * v})`; ctx.beginPath(); ctx.ellipse(x + Math.sin(t * .6 + i) * 9, o.y + 13 + v * 8, 9 + v * 9, 3.2, 0, 0, TAU); ctx.fill();
    const life = ((t * (calm ? .25 : .55) + hash(i, 7) * 5) % 1.6) / 1.6, s = (6 + hash(i, 9) * 9) * Math.min(1, life * 2.2), bx = i * 64 + hash(i, 8) * 58; if (life > .86 || bx < x0 || bx > x1) continue;
    ctx.beginPath(); ctx.arc(bx, o.y + 4, s, Math.PI, 0); ctx.fillStyle = 'rgba(255,150,84,.95)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,238,184,.9)'; ctx.lineWidth = 2.2; ctx.stroke(); ctx.beginPath(); ctx.arc(bx - s * .3, o.y + 4 - s * .5, s * .22, 0, TAU); ctx.fillStyle = '#fff8dc'; ctx.fill();
  }
}
