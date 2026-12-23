// Рисует лабиринт, шарик и слова. Длина слов в rem (10 px макета), внутри лабиринта в клетках. Про правила ничего не знает.
const TAU = Math.PI * 2, INK = '#141a2e', LIGHT = '#f4f1ea', DIM = 'rgb(244 241 234 / .72)';
export const PAINT = ['#ff5a6e', '#45a6ff', '#ffd23d'];
let c; export const use = ctx => { c = ctx; };

export function oval(x, y, rx, ry, fill, turn = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, TAU); c.fillStyle = fill; c.fill(); }
export function box(x, y, w, h, r, fill) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill(); }
export function text(str, x, y, size, { fill = LIGHT, align = 'left', loud = false } = {}) { c.font = loud ? `800 ${size}px Unbounded` : `700 ${size}px "Golos Text"`; c.textAlign = align; c.textBaseline = 'middle'; c.fillStyle = fill; c.fillText(str, x, y); }
export const fit = (str, max, size, loud) => { c.font = loud ? `800 ${size}px Unbounded` : `700 ${size}px "Golos Text"`; return Math.min(size, size * max / c.measureText(str).width); };
export function lines(str, x, y, size, max, fill = LIGHT) {
  c.font = `700 ${size}px "Golos Text"`; let line = ''; const out = [];
  for (const word of str.split(' ')) { const next = line ? `${line} ${word}` : word; if (c.measureText(next).width > max && line) { out.push(line); line = word; } else line = next; } out.push(line);
  out.forEach((l, i) => text(l, x, y + i * size * 1.35, size, { fill }));
}

export function back(vw, vh, time, calm) {
  const g = c.createRadialGradient(vw / 2, vh / 2, 20, vw / 2, vh / 2, vw * .6); g.addColorStop(0, '#27305c'); g.addColorStop(1, '#0d1022'); c.fillStyle = g; c.fillRect(0, 0, vw, vh);
  for (let i = 0; i < 26; i++) oval((i * 53.7) % vw, (i * 31.3 + (calm ? 0 : time * (.6 + i % 4 * .3))) % (vh + 4) - 2, .35 + i % 3 * .25, .35 + i % 3 * .25, 'rgb(244 241 234 / .1)');
}

export function drum(r, n, s) { // барабан и пол, начало координат в его середине
  oval(0, 0, r, r, '#e9e2d0'); oval(0, 0, r - 1, r - 1, '#8f7bff'); oval(0, 0, r - 1.8, r - 1.8, '#5a49b8');
  for (let i = 0; i < 24; i++) { const a = i * TAU / 24; oval(Math.cos(a) * (r - .9), Math.sin(a) * (r - .9), .45, .45, i % 6 ? '#8f7bff' : '#ff9a3d'); }
  const h = n * s / 2; box(-h - 1, -h - 1, h * 2 + 2, h * 2 + 2, 2, INK);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.fillStyle = (x + y) % 2 ? '#232c4c' : '#293358'; c.fillRect(-h + x * s, -h + y * s, s, s); }
}

function mark(kind, x, y, r, fill) { // у каждого цвета двери своя фигура: круг, треугольник, квадрат
  c.fillStyle = fill; c.beginPath();
  if (kind === 0) c.arc(x, y, r, 0, TAU); else if (kind === 1) { c.moveTo(x, y - r * 1.15); c.lineTo(x + r * 1.1, y + r * .8); c.lineTo(x - r * 1.1, y + r * .8); } else c.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8);
  c.fill();
}
export function wall(s) { c.strokeStyle = '#f0e9d8'; c.lineWidth = .13; c.lineCap = 'round'; c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(s.x2, s.y2); c.stroke(); }
export function door(s, open) { // open от 0 до 1: створки уезжают к краям
  const color = PAINT[s.color], mx = (s.x1 + s.x2) / 2, my = (s.y1 + s.y2) / 2, half = .5 - open * (s.back ? .22 : .36); // полосатая обычно открыта, но полоски должно быть видно
  c.lineCap = 'butt'; c.strokeStyle = color; c.globalAlpha = .35; c.lineWidth = .05; c.setLineDash([.08, .08]); c.beginPath(); c.moveTo(s.x1, s.y1); c.lineTo(s.x2, s.y2); c.stroke(); c.setLineDash([]); c.globalAlpha = 1;
  for (const [x, y] of [[s.x1, s.y1], [s.x2, s.y2]]) {
    const ex = x + (mx - x) * half * 2, ey = y + (my - y) * half * 2;
    c.lineWidth = .2; c.strokeStyle = color; c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
    if (s.back) { c.lineWidth = .2; c.strokeStyle = INK; c.setLineDash([.07, .11]); c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke(); c.setLineDash([]); }
  }
  c.globalAlpha = 1 - open * (s.back ? .3 : .55); if (s.back) oval(mx, my, .235, .235, LIGHT); oval(mx, my, .2, .2, INK); mark(s.color, mx, my, .125, color); c.globalAlpha = 1;
}
export function hole(x, y, ready, time) {
  const p = ready ? .03 * Math.sin(time * 4) : 0;
  oval(x, y, .4 + p, .4 + p, ready ? '#adec97' : '#5b6484'); oval(x, y, .3, .3, '#05070f');
  if (!ready) { box(x - .13, y - .04, .26, .2, .04, '#aab2cc'); c.strokeStyle = '#aab2cc'; c.lineWidth = .05; c.beginPath(); c.arc(x, y - .04, .085, Math.PI, 0); c.stroke(); }
}
export function gem(x, y, turn, time) {
  c.save(); c.translate(x, y); c.rotate(turn); const k = 1 + .08 * Math.sin(time * 4); c.scale(k, k);
  c.beginPath(); c.moveTo(0, -.27); c.lineTo(.22, -.05); c.lineTo(0, .27); c.lineTo(-.22, -.05); c.closePath(); c.fillStyle = '#6ff0e0'; c.fill(); c.beginPath(); c.moveTo(0, -.27); c.lineTo(.08, -.05); c.lineTo(0, .27); c.lineTo(-.08, -.05); c.closePath(); c.fillStyle = '#d9fffa'; c.fill(); c.restore();
}
export function path(points, far) { points.slice(0, far).forEach(([x, y]) => oval(x, y, .055, .055, 'rgb(255 255 255 / .75)')); }
export function ball(x, y, r, turn, { look = [0, 0], fast = 0, happy = false, blink = false }) { // turn: чтобы лицо не переворачивалось вместе с лабиринтом
  oval(x, y, r, r, '#ff9a3d'); c.save(); c.translate(x, y); c.rotate(turn);
  oval(-r * .3, -r * .38, r * .3, r * .18, 'rgb(255 255 255 / .45)', -.5);
  for (const k of [-1, 1]) { if (happy || blink) { c.strokeStyle = INK; c.lineWidth = r * .13; c.lineCap = 'round'; c.beginPath(); c.arc(k * r * .35, -r * .02, r * .15, Math.PI, 0); c.stroke(); } else { oval(k * r * .35, -r * .08, r * .25, r * .29, '#fff'); oval(k * r * .35 + look[0] * r * .1, -r * .08 + look[1] * r * .12, r * .12, r * .14, INK); } }
  if (happy) { c.fillStyle = INK; c.beginPath(); c.arc(0, r * .3, r * .3, 0, Math.PI); c.fill(); } else oval(0, r * .45, r * (.12 + fast * .1), r * (.06 + fast * .16), INK);
  c.restore();
}

export function wheel(x, y, r, turn, color) {
  c.save(); c.translate(x, y); c.rotate(turn); c.strokeStyle = color; c.lineWidth = r * .2; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
  c.lineWidth = r * .16; for (const a of [Math.PI / 2, Math.PI * 1.08, -Math.PI * .08]) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); c.stroke(); } oval(0, 0, r * .3, r * .3, color); oval(0, -r, r * .1, r * .1, INK); c.restore();
}
export function key(x, y, r, i, down) { oval(x, y + r * .22, r, r, 'rgb(0 0 0 / .4)'); const d = down ? r * .16 : 0; oval(x, y + d, r, r, down ? '#fff' : PAINT[i]); mark(i, x, y + d, r * .45, down ? PAINT[i] : INK); }
export { DIM };
