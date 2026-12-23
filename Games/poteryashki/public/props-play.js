// Предметы, где проходят физикой: вертушка, след по кругу, будущий полёт, канатка. Что стоит и лежит, в props-play-things.js
import { TAU, clamp, fract, hash, mix, light, dark, rgba, stamp, picture, blit, glow, shadow, rr, vgrad, hgrad, disc, stitch, grain, starPath, turned } from './props-kit.js';
export { drawToaster, drawSaw, drawCrate, drawCookie, drawFlood } from './props-play-things.js';

const READY = '#ffd24a', COPPER = '#ec9258', LILAC = '#a48dff', CREAM = '#fff1d6';
const isDream = theme => theme === 'dream';

/* ---------- вертушка ---------- */
// Колесо крутится, а губки в середине висят ровно: подшипник. Губки кончаются в точке хвата
const HUB = -40; // ось колеса над точкой хвата
export function drawSpinner(ctx, x, y, { t = 0, turn = 0, speed = 0, hot = 0, held = false, ready = 0, theme } = {}) {
  hot = clamp(hot); speed = clamp(speed); ready = clamp(ready);
  const d = isDream(theme), id = d ? 'D' : 'K', idle = held ? 0 : 1, beat = .5 + .5 * Math.sin(t * 13), way = turn < 0 ? -1 : 1;
  ctx.save(); ctx.translate(x, y + HUB);
  shadow(ctx, 0, 8, 104, 104, .62); // отделяет колесо от пёстрого фона
  glow(ctx, 0, 0, 118 + 70 * ready, ready > .5 ? READY : d ? '#8f7bff' : '#ffab4a', .26 + .3 * hot + .15 * speed + (.3 + .12 * beat) * ready);
  if (ready > .01) { // лучи: пора отпускать
    ctx.save(); ctx.rotate(t * .5); ctx.globalAlpha = ready; const k = .96 + .1 * beat; ctx.scale(k, k);
    stamp(ctx, 'spinRays', -122, -122, 244, 244, spinRays); ctx.restore();
  }
  if (idle || speed < .3) { // стрелки по кругу: эта штука крутится
    ctx.save(); ctx.rotate(t * (.7 + hot)); ctx.globalAlpha = (idle ? .62 + .38 * hot : .3) * (1 - ready); stamp(ctx, 'spinArrows' + (hot > .5), -88, -88, 176, 176, c => spinArrows(c, hot > .5 ? '#ffe9a8' : '#fff4dc')); ctx.restore();
  }
  stamp(ctx, 'spinRod' + id, -16, -210, 32, 156, c => { // жёсткая штанга, а не верёвочка
    c.translate(16, 210); const col = d ? LILAC : COPPER;
    c.fillStyle = hgrad(c, -5, 5, light(col, .7), col, dark(col, .45)); c.fillRect(-5, -210, 10, 150);
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = vgrad(c, -210, -120, 'rgba(0,0,0,0)', '#000'); c.fillRect(-16, -210, 32, 156); c.globalCompositeOperation = 'source-over';
    rr(c, -13, -80, 26, 24, 7); c.fillStyle = hgrad(c, -13, 13, light(col, .6), col, dark(col, .5)); c.fill(); disc(c, 0, -71, 4, dark(col, .6)); disc(c, -.6, -71.8, 2.6, CREAM);
  });
  ctx.save(); if (speed) ctx.translate(Math.cos(turn) * 2.5 * speed, Math.sin(turn) * 2.5 * speed); // колесо тянет за тем, кто летает
  if (speed > .05 && ready < 1) { // ветер от обода
    ctx.save(); ctx.scale(way, 1); ctx.rotate(turn * way); ctx.globalAlpha = Math.min(1, speed * 1.1) * .8 * (1 - ready); stamp(ctx, 'spinWind' + id, -88, -88, 176, 176, c => spinWind(c, d ? '#bff4ff' : '#ffe4b0')); ctx.restore();
  }
  stamp(ctx, 'spinRace' + id, -67, -67, 134, 134, c => spinRace(c, d));
  ctx.save(); ctx.rotate(turn * .5); stamp(ctx, 'spinBalls' + id, -67, -67, 134, 134, c => spinBalls(c, d, 0));
  const lamps = Math.max(ready * (.8 + .2 * beat), idle * hot * (.35 + .25 * Math.sin(t * 5)));
  if (lamps > .01) { ctx.globalAlpha = Math.min(1, lamps); stamp(ctx, 'spinLamps' + id, -67, -67, 134, 134, c => spinBalls(c, d, 1)); ctx.globalAlpha = 1; }
  ctx.restore();
  ctx.save(); ctx.rotate(turn); stamp(ctx, 'spinWheel' + id, -56, -56, 112, 112, d ? pinwheel : lemon); ctx.restore();
  stamp(ctx, 'spinShade', -56, -56, 112, 112, c => { // свет на колесе стоит, пока само оно крутится
    c.translate(56, 56); const g = c.createRadialGradient(-16, -20, 4, 0, 0, 56); g.addColorStop(0, 'rgba(255,255,245,.34)'); g.addColorStop(.45, 'rgba(255,255,245,0)'); g.addColorStop(1, 'rgba(40,10,50,.3)'); disc(c, 0, 0, 44, g);
  });
  if (ready > .01) { glow(ctx, 0, 0, 66, READY, ready * (.34 + .16 * beat)); ctx.globalAlpha = ready * (.8 + .2 * beat); ctx.strokeStyle = '#fff3bd'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 0, 60.5, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.restore();
  // губки: приоткрыты и ждут, сомкнуты и держат, в нужный миг подрагивают
  const open = held ? .02 + .07 * ready * beat : .1 + .12 * hot + Math.sin(t * 6) * .03 * hot;
  if (idle) ctx.rotate(Math.sin(t * 1.4 + x * .01) * .03);
  for (const side of [-1, 1]) { ctx.save(); ctx.scale(side * .84, 1); ctx.rotate(-open); stamp(ctx, 'claw' + id + side, -3, -34, 34, 88, c => claw(c, d, side)); ctx.restore(); }
  stamp(ctx, 'spinHub' + id, -17, -17, 34, 34, c => {
    c.translate(17, 17); const col = d ? '#ffe08a' : COPPER;
    disc(c, 0, 1.5, 15.5, 'rgba(40,10,40,.45)'); disc(c, 0, 0, 15, turned(c, col)); disc(c, 0, 0, 10, dark(col, .55));
    if (d) { starPath(c, 0, .5, 9, .52); c.fillStyle = '#fff6cf'; c.fill(); } else { disc(c, 0, 0, 8, vgrad(c, -8, 8, light(col, .8), col)); c.strokeStyle = dark(col, .6); c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(-4, 3); c.lineTo(4, -3); c.stroke(); }
  });
  ctx.restore();
}
function spinRays(c) {
  c.translate(122, 122);
  for (let i = 0; i < 16; i++) {
    const long = i % 2 === 0, r0 = 80, r1 = long ? 113 : 97, w = long ? 4.8 : 3.6;
    c.save(); c.rotate(i * TAU / 16); c.fillStyle = hgrad(c, r0, r1, '#ffc23d', '#ffe58a', '#fffbe0'); c.beginPath(); c.arc(r1, 0, w, -Math.PI / 2, Math.PI / 2); c.arc(r0, 0, w * .5, Math.PI / 2, -Math.PI / 2); c.closePath(); c.fill(); c.restore();
  }
}
function spinArrows(c, col) {
  c.translate(88, 88); c.strokeStyle = c.fillStyle = col; c.lineCap = c.lineJoin = 'round';
  for (const o of [0, Math.PI]) {
    c.save(); c.rotate(o); c.lineWidth = 5; c.setLineDash([12, 11]); c.beginPath(); c.arc(0, 0, 76, -1.05, .82); c.stroke(); c.setLineDash([]);
    c.rotate(1); c.beginPath(); c.moveTo(67, -6); c.lineTo(85, -6); c.lineTo(76, 9); c.closePath(); c.lineWidth = 3; c.stroke(); c.fill(); c.restore();
  }
}
function spinWind(c, col) { // хвосты сзади по ходу, крутится по часовой
  c.translate(88, 88); c.lineCap = 'round';
  for (const [r, w, a, len] of [[72, 5, 0, 1.5], [79, 3.4, .5, 1.1], [72, 5, Math.PI, 1.5], [79, 3.4, Math.PI + .5, 1.1], [84.5, 2.4, 1.9, .8], [84.5, 2.4, 1.9 + Math.PI, .8]]) {
    const g = c.createConicGradient(a - len, 0, 0); g.addColorStop(0, rgba(col, 0)); g.addColorStop(len / TAU, col); g.addColorStop(Math.min(1, len / TAU + .03), rgba(col, 0));
    c.strokeStyle = g; c.lineWidth = w; c.lineCap = 'butt'; c.beginPath(); c.arc(0, 0, r, a - len, a); c.stroke(); disc(c, Math.cos(a) * r, Math.sin(a) * r, w / 2, col);
  }
}
function spinRace(c, d) {
  c.translate(67, 67); const col = d ? LILAC : COPPER;
  disc(c, 0, 0, 64, turned(c, col)); disc(c, 0, 0, 55.5, dark(col, .72)); disc(c, 0, 2, 54, dark(col, .6));
  c.lineWidth = 2; c.strokeStyle = light(col, .85); c.beginPath(); c.arc(0, 0, 62.5, Math.PI * 1.06, Math.PI * 1.72); c.stroke();
  c.lineWidth = 1.6; c.strokeStyle = rgba(light(col, .6), .7); c.beginPath(); c.arc(0, 0, 56.2, .25, 2.2); c.stroke();
}
function spinBalls(c, d, lit) { // шарики подшипника, они же лампочки
  c.translate(67, 67);
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12, bx = Math.cos(a) * 49.5, by = Math.sin(a) * 49.5;
    if (lit) { const g = c.createRadialGradient(bx, by, 2, bx, by, 14); g.addColorStop(0, rgba(READY, .8)); g.addColorStop(1, rgba(READY, 0)); disc(c, bx, by, 14, g); disc(c, bx, by, 6.4, '#ffe27a'); disc(c, bx, by, 4.4, '#fffdf0'); continue; }
    if (d) { starPath(c, bx, by, 6.6, .55, 5, a); c.fillStyle = i % 2 ? '#8fe9ff' : '#ffb0dc'; c.fill(); disc(c, bx, by, 1.8, 'rgba(255,255,255,.85)'); } else { disc(c, bx, by, 5.6, '#4a1d24'); const g = c.createRadialGradient(bx - 1.6, by - 2, .5, bx, by, 5.6); g.addColorStop(0, '#ffffff'); g.addColorStop(.4, '#ffe3c4'); g.addColorStop(1, '#b86d4c'); disc(c, bx, by, 5.2, g); }
  }
}
function lemon(c) { // лимонная долька колесом
  c.translate(56, 56); disc(c, 0, 0, 43, '#5a2420'); disc(c, 0, 0, 42, '#f8ae22'); disc(c, 0, 0, 40.5, '#ffd23e'); disc(c, 0, 0, 37.5, '#fff6cf');
  for (let i = 0; i < 8; i++) {
    c.save(); c.rotate(i * TAU / 8); c.beginPath(); c.moveTo(8, 0); c.bezierCurveTo(12, -7, 22, -11.4, 31, -11.6); c.quadraticCurveTo(36.5, -7, 36, 0); c.quadraticCurveTo(36.5, 7, 31, 11.6); c.bezierCurveTo(22, 11.4, 12, 7, 8, 0); c.closePath();
    const g = c.createRadialGradient(0, 0, 6, 0, 0, 37); g.addColorStop(0, '#fff0a0'); g.addColorStop(.5, '#ffdb45'); g.addColorStop(1, '#ffb727'); c.fillStyle = g; c.fill(); c.clip();
    c.strokeStyle = 'rgba(255,250,205,.75)'; c.lineWidth = 1.5; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k < 7; k++) { const v = (k - 3) * 3, u = 15 + hash(i, k) * 12; c.moveTo(u, v * u / 32); c.lineTo(u + 6 + hash(k, i) * 5, v * (u + 8) / 32); } c.stroke();
    if (i % 3 === 0) { c.fillStyle = '#c9812a'; c.beginPath(); c.ellipse(17, 1, 4.6, 2.3, 0, 0, TAU); c.fill(); c.fillStyle = '#fff3c8'; c.beginPath(); c.ellipse(16.4, .2, 2.4, 1, 0, 0, TAU); c.fill(); }
    c.restore();
  }
}
function pinwheel(c) { // бумажная вертушка
  c.translate(56, 56); disc(c, 0, 0, 43, '#231a6e');
  const cols = ['#ff7fc4', '#7de8ff', '#ffd978', '#a58bff'];
  for (let i = 0; i < 8; i++) {
    const col = cols[i % 4]; c.save(); c.rotate(i * TAU / 8);
    c.beginPath(); c.moveTo(0, 0); c.lineTo(42, -9); c.quadraticCurveTo(45, 8, 29, 25); c.closePath(); c.fillStyle = hgrad(c, 0, 44, dark(col, .3), dark(col, .08), col); c.fill();
    c.beginPath(); c.moveTo(0, 0); c.lineTo(42, -9); c.quadraticCurveTo(29, 3, 20, 5); c.closePath(); c.fillStyle = hgrad(c, 4, 44, light(col, .2), light(col, .75)); c.fill();
    c.restore();
  }
}
function claw(c, d, side) {
  c.translate(3, 34); const col = d ? '#fff0fa' : '#ff6f61', tip = d ? ['#ff9fd6', '#e8559f'] : ['#fffaf0', '#e9c9a0'];
  const path = () => { c.beginPath(); c.moveTo(1, 48); c.lineTo(1, 32); c.quadraticCurveTo(8, 25, 1, 17); c.lineTo(1, 3); c.lineTo(6, -26); c.quadraticCurveTo(7, -32, 13, -32); c.lineTo(19, -31); c.quadraticCurveTo(25, -30, 24, -23); c.quadraticCurveTo(22, -6, 20, 6); c.quadraticCurveTo(19, 26, 14, 45); c.quadraticCurveTo(12, 51, 7, 51); c.lineTo(4, 51); c.closePath(); };
  c.save(); c.translate(1.5, 2); path(); c.fillStyle = 'rgba(50,12,40,.35)'; c.fill(); c.restore();
  path(); c.fillStyle = vgrad(c, -32, 50, light(col, .5), col, dark(col, .22)); c.fill(); c.save(); path(); c.clip();
  c.fillStyle = rgba('#4a1040', side > 0 ? .24 : .08); c.fillRect(side > 0 ? 14 : 1, -34, side > 0 ? 20 : 5, 90);
  c.fillStyle = vgrad(c, 35, 51, ...tip); c.fillRect(0, 35, 34, 20); c.fillStyle = d ? '#ffffff' : dark(col, .35); c.fillRect(0, 33, 34, 2.4); c.restore();
  c.strokeStyle = 'rgba(255,250,235,.9)'; c.lineWidth = 2.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(12, -30); c.lineTo(19, -29); c.stroke();
}

/* ---------- след по кругу ---------- */
export function drawOrbit(ctx, x, y, r, { t = 0, angle = 0, way = 1, speed = 0, color = '#ffb15c' } = {}) {
  speed = clamp(speed); way = way < 0 ? -1 : 1;
  ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
  ctx.strokeStyle = `rgba(255,246,224,${.16 + .16 * speed})`; ctx.lineWidth = 3; ctx.setLineDash([3, r * TAU / 60 - 3]); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  if (speed > .02) {
    ctx.rotate(angle); ctx.scale(1, way); // дальше голова в нуле, хвост в минус
    const len = .4 + speed * 2.7, tail = (R, w, col, a, l, from = 0) => { // сужается и тает к концу
      const g = ctx.createConicGradient(-l, 0, 0); g.addColorStop(0, rgba(col, 0)); g.addColorStop(l * .6 / TAU, rgba(col, a * .42)); g.addColorStop(l / TAU, rgba(col, a)); g.addColorStop(1, rgba(col, a));
      ctx.fillStyle = g; ctx.beginPath(); const n = Math.ceil(l * 6) + 2, at = (k, s) => { const b = -from - (l - from) * k, q = R + s * w * (1 - k) ** .8; ctx.lineTo(Math.cos(b) * q, Math.sin(b) * q); };
      for (let i = 0; i <= n; i++) at(i / n, 1); for (let i = n; i >= 0; i--) at(i / n, -1); ctx.fill();
    };
    tail(r, 27, color, .22 + .3 * speed, len); tail(r, 15, color, .4 + .5 * speed, len * .86); tail(r, 7, light(color, .5), .3 + .6 * speed, len * .72); tail(r, 2.8, '#fffbe8', .35 + .6 * speed, len * .55);
    if (speed > .35) for (let i = 0; i < 2; i++) { const p = fract(t * 1.7 + i / 2), R = r + [-34, 33][i]; tail(R, 2.6, light(color, .6), (speed - .35) * 1.3 * Math.sin(p * Math.PI), .25 + p * len * .55, p * len * .55 - .1); }
    glow(ctx, r, 0, 40 + 34 * speed, light(color, .2), .2 + .4 * speed);
  }
  ctx.restore();
}

/* ---------- куда полетят ---------- */
export function drawArc(ctx, points, { t = 0, ready = 0 } = {}) {
  if (!points || points.length < 2) return;
  ready = clamp(ready);
  const n = points.length, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const L = cum[n - 1], [sx, sy] = points[0], [ex, ey] = points[n - 1]; if (L < 2) return;
  const gap = 42 + 6 * ready, dash = 12 + 8 * ready, aim = 15 + 21 * ready, beat = .5 + .5 * Math.sin(t * 13);
  let j = 1; const at = s => { while (j < n - 1 && cum[j] < s) j++; const k = (s - cum[j - 1]) / (cum[j] - cum[j - 1] || 1), a = points[j - 1], b = points[j]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
  let last = [sx, sy];
  for (let s = 14 + fract(t * (1.3 + 2 * ready)) * gap; s + dash < L - aim - 12; s += gap) { const [a, b] = at(s), [c, d] = last = at(s + dash); ctx.moveTo(a, b); ctx.lineTo(c, d); }
  const flow = (a, b) => { const g = ctx.createLinearGradient(sx, sy, ex, ey); g.addColorStop(0, rgba(a, 0)); g.addColorStop(.16, a); g.addColorStop(1, b); return g; };
  const w = 6 + 6 * ready;
  ctx.globalAlpha = .34; ctx.lineWidth = w + 4; ctx.strokeStyle = flow('#1c0822', '#1c0822'); ctx.translate(0, 2.5); ctx.stroke(); ctx.translate(0, -2.5);
  ctx.globalAlpha = .5 + .5 * ready; ctx.lineWidth = w; ctx.strokeStyle = flow(mix('#ffffff', '#fff3b8', ready), mix('#ffffff', '#ffc940', ready)); ctx.stroke();
  // мишень-нашивка
  ctx.translate(ex, ey);
  if (ready > .02) {
    glow(ctx, 0, 0, 90, READY, ready * (.55 + .2 * beat));
    const p = fract(t * 1.6); ctx.globalAlpha = ready * p; ctx.lineWidth = 4; ctx.strokeStyle = '#fff0b0'; ctx.beginPath(); ctx.arc(0, 0, 36 + 34 * (1 - p), 0, TAU); ctx.stroke(); // кольца стягиваются к цели
  }
  ctx.globalAlpha = .5 + .5 * ready;
  const k = (.42 + .58 * ready) * (1 + .06 * beat * ready); ctx.scale(k, k);
  if (ready < .98) { ctx.save(); ctx.globalAlpha = .55 * (1 - ready); ctx.lineWidth = 9; ctx.strokeStyle = '#ffffff'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.stroke(); disc(ctx, 0, 0, 10, '#ffffff'); ctx.restore(); }
  if (ready > .02) { ctx.globalAlpha = ready; ctx.rotate(t * .9); stamp(ctx, 'arcAim', -40, -40, 80, 80, c => {
    c.translate(40, 40); disc(c, 0, 1.5, 37, 'rgba(40,8,40,.45)'); disc(c, 0, 0, 36, '#ff7a4d'); disc(c, 0, 0, 29, '#fff4d2'); disc(c, 0, 0, 20.5, '#ff7a4d'); disc(c, 0, 0, 12, '#ffe27a'); disc(c, 0, 0, 6, '#fffdf2');
    c.beginPath(); c.arc(0, 0, 32.6, 0, TAU); stitch(c, '#ffe6b0', 2.4, [7, 6.66]);
  }); }
  ctx.restore();
}

/* ---------- трос канатки ---------- */
// Высота троса над x. Под грузом он натянут и проходит ровно через прямую между опорами, пустой чуть провисает
export function ropeAt(x1, y1, x2, y2, x, load = null) {
  const line = q => y1 + (y2 - y1) * (q - x1) / (x2 - x1 || 1);
  let a = x1, b = x2, s = Math.min(26, Math.abs(x2 - x1) * .03), extra = 0;
  if (load) { const lx = Math.min(Math.max(load.x, Math.min(x1, x2)), Math.max(x1, x2)); s *= .35; if ((x - lx) * (x2 - x1) < 0) b = lx; else a = lx; s *= Math.abs((b - a) / (x2 - x1 || 1)); }
  const k = clamp((x - a) / (b - a || 1)); extra = 4 * k * (1 - k) * s;
  return line(x) + extra;
}
export function drawRope(ctx, x1, y1, x2, y2, { t = 0, theme, load = null } = {}) {
  const d = isDream(theme), S = Math.min(26, Math.abs(x2 - x1) * .03), W = x2 - x1 || 1;
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  const path = new Path2D(), hum = load ? Math.sin(t * 38) * 1.1 : 0; path.moveTo(x1, y1);
  const span = (a, ya, b, yb, s) => path.quadraticCurveTo((a + b) / 2, (ya + yb) / 2 + 2 * s, b, yb);
  if (load) { const lx = Math.min(Math.max(load.x, Math.min(x1, x2)), Math.max(x1, x2)), ly = y1 + (y2 - y1) * (lx - x1) / W; span(x1, y1, lx, ly, S * .35 * Math.abs((lx - x1) / W) + hum); span(lx, ly, x2, y2, S * .35 * Math.abs((x2 - lx) / W) - hum); } else span(x1, y1, x2, y2, S);
  const line = (col, w, dash) => { ctx.strokeStyle = col; ctx.lineWidth = w; if (dash) ctx.setLineDash(dash); ctx.stroke(path); if (dash) ctx.setLineDash([]); };
  const lean = Math.sign(W), ends = f => { for (const [px, py, s] of [[x1, y1, lean], [x2, y2, -lean]]) { ctx.save(); ctx.translate(px, py); ctx.scale(s, 1); f(px); ctx.restore(); } };
  ends(px => { if (d) { glow(ctx, 0, 0, 62, '#ffd98a', .4); ctx.rotate(Math.sin(t * 1.2 + px) * .05); stamp(ctx, 'ropeStar', -34, -34, 68, 68, ropeStar); } else { shadow(ctx, 2, 8, 34, 30, .4); stamp(ctx, 'ropeRose', -32, -32, 74, 78, ropeRose); } });
  ctx.translate(0, 3); line('rgba(16,6,28,.45)', 9); ctx.translate(0, -3);
  if (d) { line('#5a44c8', 7); line('#c9b6ff', 3.4); ctx.lineCap = 'butt'; line('rgba(255,255,255,.75)', 2, [9, 12]); } else { line('#b98a5e', 7.5); line('#fff0d2', 5); ctx.lineCap = 'butt'; line('#ff6f61', 5, [7, 11]); ctx.translate(0, -1.6); line('rgba(255,255,255,.55)', 1.4); ctx.translate(0, 1.6); }
  if (d) { // гирлянда ночников на нижней стороне
    const n = Math.max(1, Math.round(Math.abs(W) / 74)), cols = ['#ff8fd0', '#7fe9ff', '#ffe08a'];
    for (let i = 1; i < n; i++) {
      const px = x1 + W * i / n, col = cols[i % 3], py = ropeAt(x1, y1, x2, y2, px, load); if (load && Math.abs(px - load.x) < 34) continue;
      glow(ctx, px, py + 14, 26, col, .55 + .3 * Math.sin(t * 2 + i * 1.9));
      stamp(ctx, 'ropeLamp' + col, px - 8, py - 1, 16, 26, c => { c.translate(8, 1); rr(c, -3.4, 2, 6.8, 6, 2); c.fillStyle = '#4a37b0'; c.fill(); c.beginPath(); c.moveTo(-3.6, 8); c.bezierCurveTo(-9, 15, -4, 23, 0, 23.5); c.bezierCurveTo(4, 23, 9, 15, 3.6, 8); c.closePath(); c.fillStyle = vgrad(c, 7, 24, light(col, .25), '#ffffff', col); c.fill(); });
    }
  }
  ends(() => stamp(ctx, 'ropeKnot' + d, -15, -15, 30, 30, d ? ropeButton : ropeKnot));
  ctx.restore();
}
function ropeRose(c) { // медная розетка на стене, шпагат намотан и завязан
  c.translate(32, 32);
  c.strokeStyle = '#fff0d2'; c.lineWidth = 4.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(3, 8); c.quadraticCurveTo(12, 24, 4, 38); c.moveTo(-3, 8); c.quadraticCurveTo(-13, 20, -9, 31); c.stroke(); c.lineCap = 'butt'; c.strokeStyle = '#ff6f61'; c.setLineDash([6, 8]); c.stroke(); c.setLineDash([]);
  disc(c, 0, 0, 25, turned(c, COPPER)); disc(c, 0, 0, 20.5, dark(COPPER, .35)); disc(c, 0, -.8, 19.5, vgrad(c, -20, 20, light(COPPER, .35), dark(COPPER, .22)));
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * TAU / 4; disc(c, Math.cos(a) * 15, Math.sin(a) * 15, 2.4, dark(COPPER, .55)); }
}
function ropeKnot(c) { // виток шпагата
  c.translate(15, 15); disc(c, 0, 1.5, 13, 'rgba(60,20,30,.5)'); disc(c, 0, 0, 12.4, '#b98a5e');
  for (const [r, o] of [[10, 0], [5.6, 3]]) { c.lineWidth = 3.8; c.strokeStyle = '#fff0d2'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke(); c.strokeStyle = '#ff6f61'; c.setLineDash([r * TAU / 14, r * TAU / 7 - r * TAU / 14]); c.lineDashOffset = o; c.stroke(); c.setLineDash([]); }
  disc(c, 0, 0, 2.6, '#fff0d2');
}
function ropeButton(c) { c.translate(15, 15); disc(c, 0, 1.4, 10.5, 'rgba(120,60,40,.55)'); disc(c, 0, 0, 10, '#5a44c8'); disc(c, 0, -.8, 9, vgrad(c, -10, 9, '#efe6ff', '#a48dff')); for (const [a, b] of [[-3, -3.4], [3, -3.4], [-3, 2], [3, 2]]) disc(c, a, b, 1.5, '#4a37b0'); }
function ropeStar(c) { // плюшевая звезда, трос пришит к середине
  c.translate(34, 35); starPath(c, 0, 2, 31, .6); c.fillStyle = '#a8623f'; c.fill(); starPath(c, 0, 0, 31, .6); c.fillStyle = vgrad(c, -31, 28, '#fff3bf', '#ffd36b', '#f59a4e'); c.fill();
  starPath(c, 0, 0, 24, .6); stitch(c, 'rgba(190,96,50,.75)', 2, [5, 4.5]);
}

/* ---------- ручка на ролике ---------- */
export function drawRide(ctx, x, y, { t = 0, speed = 0, dir = 1, hot = 0, held = false, theme } = {}) {
  hot = clamp(hot); speed = clamp(speed); dir = dir < 0 || dir === 'left' ? -1 : 1;
  const d = isDream(theme), id = d ? 'D' : 'K', axle = -60;
  ctx.save(); ctx.translate(x, y);
  glow(ctx, 0, -18, 82 + 26 * hot, d ? '#6fe3ff' : '#ffb95e', .24 + .45 * hot);
  if (speed > .04) { // искры из-под ролика, назад по ходу
    glow(ctx, -dir * 8, -46, 46 + 30 * speed, d ? '#8ff0ff' : '#ffb03c', .3 + .5 * speed);
    ctx.lineCap = 'round';
    for (const [col, w, o] of d ? [['#8ff0ff', 3.2, 0], ['#ff9fe0', 3.2, .5]] : [['#ffb03c', 3.6, 0], ['#fff2b8', 2.6, .5]]) {
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const p = fract(t * (2 + hash(i, 4)) + i / 9 + o), v = (90 + 170 * hash(i, o + 1)) * speed, up = 26 * (hash(i, o + 2) - .25); if (p > .35 + .65 * speed) continue;
        const px = -dir * (8 + v * p), py = -46 - up * p + 70 * p * p, l = (1 - p) * 9; ctx.moveTo(px, py); ctx.lineTo(px + dir * l, py + (up - 140 * p) * l / Math.max(40, v));
      } ctx.stroke();
    }
    ctx.globalAlpha = speed * .7; ctx.scale(dir, 1); // полосы ветра за ручкой
    blit(ctx, picture('rideWind' + id, 130, 60, c => { c.lineCap = 'round'; c.lineWidth = 4; for (const [yy, a, b] of [[8, 40, 122], [30, 4, 112], [51, 52, 120]]) { c.strokeStyle = hgrad(c, a, b, 'rgba(255,250,230,0)', d ? '#c9f6ff' : '#ffeccb'); c.beginPath(); c.moveTo(a, yy); c.lineTo(b, yy); c.stroke(); } }), -160 - Math.sin(t * 23) * 5, -38, 130, 60); ctx.scale(dir, 1); ctx.globalAlpha = 1;
  }
  if (hot > .01 && !held) { // то же «хватай», что у прищепки
    ctx.globalAlpha = hot; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([11, 12.6]); ctx.lineDashOffset = -t * 20;
    ctx.beginPath(); ctx.arc(0, -6, 47 + Math.sin(t * 6) * 1.5, .1, Math.PI - .1); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  if (!held) { ctx.translate(0, axle); ctx.rotate(Math.sin(t * 1.6 + x * .01) * .035 + Math.sin(t * 9) * .03 * hot); ctx.translate(0, -axle); }
  stamp(ctx, 'rideBody' + id, -50, -74, 100, 84, d ? rideRing : ridePin);
  ctx.save(); ctx.translate(0, axle); ctx.rotate(x / 13); // катится честно: угол от пройденного пути
  stamp(ctx, 'rideRoll' + id, -18, -18, 36, 36, c => {
    c.translate(18, 18); const col = d ? '#ff9ad4' : COPPER; disc(c, 0, 0, 16.5, dark(col, .55)); disc(c, 0, 0, 15.5, d ? light(col, .2) : turned(c, col)); disc(c, 0, 0, 11.5, dark(col, .5));
    if (d) { starPath(c, 0, 0, 11, .5); c.fillStyle = '#fff3bf'; c.fill(); disc(c, 0, 0, 3, '#e8559f'); } else { disc(c, 0, 0, 10.5, light(col, .35)); for (let i = 0; i < 5; i++) { const a = i * TAU / 5; disc(c, Math.cos(a) * 6.6, Math.sin(a) * 6.6, 2.5, dark(col, .65)); } disc(c, 0, 0, 3, '#fff1d6'); }
  });
  ctx.restore();
  stamp(ctx, 'rideCap' + id, -9, axle - 19, 18, 26, c => { c.translate(9, 19); const col = d ? LILAC : COPPER; rr(c, -5, -17, 10, 21, 5); c.fillStyle = hgrad(c, -5, 5, light(col, .7), col, dark(col, .4)); c.fill(); disc(c, 0, 0, 3, dark(col, .6)); disc(c, -.5, -.6, 1.9, CREAM); });
  ctx.restore();
}
function ridePin(c) { // скалка на медной скобе
  c.translate(50, 74); c.lineCap = c.lineJoin = 'round';
  for (const [w, col] of [[8, dark(COPPER, .5)], [5.6, COPPER], [1.8, light(COPPER, .8)]]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.moveTo(-28, -9); c.lineTo(-24, -30); c.quadraticCurveTo(-20, -42, 0, -60); c.quadraticCurveTo(20, -42, 24, -30); c.lineTo(28, -9); c.stroke(); }
  for (const s of [-1, 1]) { rr(c, s < 0 ? -48 : 32, -13, 16, 11, 5.5); c.fillStyle = vgrad(c, -13, -2, '#ffa08e', '#e24c50'); c.fill(); }
  rr(c, -36, -17, 72, 19, 8); c.fillStyle = vgrad(c, -17, 2, '#fff0cc', '#eebb7c', '#b06f48'); c.fill(); c.save(); c.clip(); grain(c, -30, -13, 60, 14, 'rgba(140,70,40,.35)', 3, 5); c.restore();
  rr(c, -31, -15.5, 62, 3, 1.5); c.fillStyle = 'rgba(255,255,245,.85)'; c.fill();
}
function rideRing(c) { // колечко-грызунок на атласной ленте
  c.translate(50, 74);
  c.fillStyle = hgrad(c, -10, 10, '#ffc2e6', '#ff86c8', '#c4509c'); c.beginPath(); c.moveTo(-5, -62); c.lineTo(5, -62); c.lineTo(9, -30); c.lineTo(-9, -30); c.fill(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.6; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(-2.6, -58); c.lineTo(-5, -32); c.moveTo(2.6, -58); c.lineTo(5, -32); c.stroke(); c.setLineDash([]);
  c.save(); c.translate(0, -14); for (const [w, col] of [[13, '#2f4fc0'], [10.5, '#58d4f5'], [6, '#a4f3ff']]) { c.lineWidth = w; c.strokeStyle = col; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.stroke(); }
  c.lineCap = 'round'; c.lineWidth = 2.6; c.strokeStyle = '#ffffff'; c.beginPath(); c.arc(0, 0, 20, Math.PI * 1.05, Math.PI * 1.6); c.stroke(); for (const a of [.25, 1.1, 2.05, 2.9]) disc(c, Math.cos(a) * 18, Math.sin(a) * 18, 2, '#ff9ad4'); c.restore();
  rr(c, -12, -37, 24, 11, 5); c.fillStyle = vgrad(c, -37, -26, '#ffd9f0', '#ff86c8'); c.fill();
}
