// Общие приёмы предметов: запасные картинки, свечение, цвета, материалы
export const TAU = Math.PI * 2, SS = 2; // SS: запас чёткости запасных картинок
const LIMIT = 400, SHEET = 2048, PAGES = 4, cache = new Map();

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v || 0));
export const smooth = v => { v = clamp(v); return v * v * (3 - 2 * v); };
export const fract = v => v - Math.floor(v);
export const hash = (a, b = 0) => fract(Math.sin(a * 127.1 + b * 311.7 + 1.3) * 43758.5453);

/* ---------- цвета ---------- */
const rgbs = new Map();
let probe;
export function rgb(color) {
  let c = rgbs.get(color);
  if (c) return c;
  probe ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  probe.clearRect(0, 0, 1, 1); probe.fillStyle = '#888'; probe.fillStyle = color; probe.fillRect(0, 0, 1, 1);
  c = [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3);
  if (rgbs.size > 200) rgbs.clear();
  rgbs.set(color, c);
  return c;
}
export function mix(a, b, k) {
  const p = rgb(a), q = rgb(b);
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('');
}
export const light = (c, k) => mix(c, '#fff6e0', k); // светлеем в тёплое
export const dark = (c, k) => mix(c, '#1a0f33', k); // темнеем в ночное
export function rgba(c, a) { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; }

/* ---------- запасные картинки ---------- */
// Мелочь лежит на общих листах: видеокарте не приходится менять картинку на каждый вызов. Крупное живёт само по себе.
let sheets = [];
function place(w, h) { // место на листе, полками
  if (w > 1000 || h > 700) return { img: blank(w, h), sx: 0, sy: 0 };
  let s = sheets.at(-1);
  if (s && s.x + w > SHEET) { s.x = 0; s.y += s.row + 4; s.row = 0; }
  if (!s || s.y + h > SHEET) {
    if (sheets.length >= PAGES) { sheets = []; cache.clear(); } // переполнились (сменилась тема): начинаем заново
    sheets.push(s = { img: blank(SHEET, SHEET), x: 0, y: 0, row: 0 });
  }
  const at = { img: s.img, sx: s.x, sy: s.y };
  s.x += w + 4; s.row = Math.max(s.row, h);
  return at;
}
function blank(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
// Один раз рисует draw в запасную картинку w×h единиц и помнит её по ключу
export function picture(key, w, h, draw, ss = SS) {
  let p = cache.get(key);
  if (!p) {
    if (cache.size >= LIMIT) { sheets = []; cache.clear(); }
    const sw = Math.ceil(w * ss), sh = Math.ceil(h * ss);
    p = { ...place(sw, sh), sw, sh };
    const c = p.img.getContext('2d');
    c.save(); c.translate(p.sx, p.sy); c.beginPath(); c.rect(0, 0, sw, sh); c.clip(); c.scale(sw / w, sh / h); draw(c); c.restore();
    cache.set(key, p);
  }
  return p;
}
export const blit = (ctx, p, x, y, w, h) => ctx.drawImage(p.img, p.sx, p.sy, p.sw, p.sh, x, y, w, h);
// Часть картинки: a, b, c, d в пикселях картинки
export const blitPart = (ctx, p, a, b, c, d, x, y, w, h) => ctx.drawImage(p.img, p.sx + a, p.sy + b, c, d, x, y, w, h);
export const stamp = (ctx, key, x, y, w, h, draw) => blit(ctx, picture(key, w, h, draw), x, y, w, h);

export function glow(ctx, x, y, rx, color, a = 1, ry = rx) {
  if (a <= .004) return;
  const s = picture('glow' + color, 64, 64, c => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [p, k] of [[0, 1], [.15, .8], [.35, .43], [.6, .14], [.8, .035], [1, 0]]) g.addColorStop(p, rgba(color, k));
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  const old = ctx.globalAlpha, op = ctx.globalCompositeOperation;
  ctx.globalAlpha = old * Math.min(1, a); ctx.globalCompositeOperation = 'lighter';
  blit(ctx, s, x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = old; ctx.globalCompositeOperation = op;
}
export function shadow(ctx, x, y, rx, ry, a = .45) {
  const s = picture('shadow', 64, 64, c => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(8,4,24,1)'); g.addColorStop(.5, 'rgba(8,4,24,.6)'); g.addColorStop(1, 'rgba(8,4,24,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
  const old = ctx.globalAlpha;
  ctx.globalAlpha = old * a; blit(ctx, s, x - rx, y - ry, rx * 2, ry * 2); ctx.globalAlpha = old;
}

/* ---------- формы ---------- */
export function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, Math.max(0, w), Math.max(0, h), r); }
export function vgrad(ctx, y0, y1, ...stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
export function hgrad(ctx, x0, x1, ...stops) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
export function disc(ctx, x, y, r, fill, ry = r) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, TAU); ctx.fill(); }
export function stitch(ctx, color, width = 2, dash = [8, 6]) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.setLineDash(dash); ctx.stroke(); ctx.restore();
}
// Древесные волокна внутри текущей фигуры (вызывать под clip)
export function grain(ctx, x, y, w, h, color, seed = 1, step = 7) {
  ctx.save(); ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.lineCap = 'round'; ctx.beginPath();
  for (let i = 0; i * step < h; i++) {
    const yy = y + i * step + hash(seed, i) * step, a = x + hash(i, seed) * w * .4, b = x + w - hash(i + 9, seed) * w * .4;
    ctx.moveTo(a, yy); ctx.bezierCurveTo(a + (b - a) * .3, yy + 3, a + (b - a) * .6, yy - 3, b, yy + 1);
  }
  ctx.stroke(); ctx.restore();
}
// Маленький носок: центр x, y, размер s по высоте
export function sockPath(ctx, x, y, s) {
  const k = s / 40;
  ctx.beginPath();
  ctx.moveTo(x - 11 * k, y - 20 * k); ctx.lineTo(x + 5 * k, y - 20 * k); ctx.lineTo(x + 5 * k, y);
  ctx.quadraticCurveTo(x + 7 * k, y + 5 * k, x + 13 * k, y + 7 * k);
  ctx.quadraticCurveTo(x + 21 * k, y + 11 * k, x + 17 * k, y + 18 * k);
  ctx.quadraticCurveTo(x + 14 * k, y + 21 * k, x + 6 * k, y + 20 * k);
  ctx.lineTo(x - 3 * k, y + 19 * k); ctx.quadraticCurveTo(x - 13 * k, y + 17 * k, x - 12 * k, y + 6 * k); ctx.closePath();
}

export const THEMES = {
  bath: { deep: '#123c47', body: '#dcefe8', shade: '#7fb3b0', accent: '#5fd3c0', metal: '#cfe6ea', air: '#c9fff1' },
  balcony: { deep: '#28235c', body: '#a9764f', shade: '#5f3a48', accent: '#ffc861', metal: '#e8c98c', air: '#dcd6ff' },
  room: { deep: '#43203c', body: '#b8733f', shade: '#653040', accent: '#ffb35c', metal: '#eab56e', air: '#ffe6c4' },
  kitchen: { deep: '#0f3a30', body: '#e8935f', shade: '#7a3a30', accent: '#ffd94f', metal: '#f7cfa6', air: '#ffefcf', cloth: 'waffle', bits: 'steam' },
  dream: { deep: '#1c1e6b', body: '#8d7cf5', shade: '#3b2f9a', accent: '#74e8ff', metal: '#cfc8ff', air: '#a9ecff', cloth: 'stars', bits: 'spark' },
};
export const themeOf = name => THEMES[name] ?? THEMES.room;

/* ---------- общее для новых предметов ---------- */
// Звезда со скруглёнными лучами: r внешний радиус, k глубина впадин
export function starPath(c, x, y, r, k = .5, n = 5, turn = -Math.PI / 2) {
  const p = (b, R) => [x + Math.cos(b) * R, y + Math.sin(b) * R];
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a = turn + i * TAU / n, h = Math.PI / n;
    c[i ? 'lineTo' : 'moveTo'](...p(a - h * .22, r * .9)); c.quadraticCurveTo(...p(a, r * 1.06), ...p(a + h * .22, r * .9)); c.lineTo(...p(a + h, r * k));
  }
  c.closePath();
}
// Блеск точёного металла по кругу, центр в нуле
export function turned(c, col, from = -2.5) {
  const g = c.createConicGradient(from, 0, 0);
  for (const [k, s] of [[0, light(col, .8)], [.1, light(col, .2)], [.28, dark(col, .42)], [.42, col], [.52, light(col, .55)], [.64, col], [.84, dark(col, .5)], [1, light(col, .8)]]) g.addColorStop(k, s);
  return g;
}
// Четырёхлучевой блик, a: яркость и размер разом
export function twinkle(ctx, x, y, r, a, color = '#fffbe6') {
  if (a <= .02) return;
  const old = ctx.globalAlpha, R = r * (.5 + .5 * a);
  ctx.globalAlpha = old * Math.min(1, a * 1.4);
  blit(ctx, picture('twinkle' + color, 48, 48, c => {
    c.translate(24, 24); c.fillStyle = color; c.beginPath(); c.moveTo(23, 0);
    for (let i = 1; i <= 4; i++) { const q = i * TAU / 4; c.quadraticCurveTo(0, 0, Math.cos(q) * 23, Math.sin(q) * 23); }
    c.fill(); disc(c, 0, 0, 5, color);
  }), x - R, y - R, R * 2, R * 2);
  ctx.globalAlpha = old;
}
