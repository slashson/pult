// Физические предметы, на которых стоят: тостер, качели, кубик, печенье. И молоко, в котором стоять нельзя
import { TAU, clamp, smooth, fract, hash, light, dark, rgba, stamp, picture, blit, glow, shadow, rr, vgrad, hgrad, disc, stitch, grain, sockPath, starPath, twinkle } from './props-kit.js';

const COPPER = '#ec9258', CREAM = '#fff1d6';
const isDream = theme => theme === 'dream';

/* ---------- тостер и шкатулка с пружиной ---------- */
// Два окошка-носка на боку: сколько встало, столько горит. Полный заряд: оба добела
export function drawToaster(ctx, x, y, w = 180, { t = 0, charge = 0, count = 0, pop = 0, theme } = {}) {
  charge = clamp(charge); pop = clamp(pop); count = clamp(count, 0, 2);
  const d = isDream(theme), id = d ? 'D' : 'K', rise = Math.sqrt(pop) * (64 + 14 * Math.cos((1 - pop) * 17)), hum = charge > .02 && !pop ? Math.sin(t * 71) * 1.3 * charge : 0;
  ctx.save(); ctx.translate(x, y); ctx.scale(w / 180, w / 180);
  shadow(ctx, 0, 119, 112, 13, .55);
  const heat = d ? '#b48cff' : '#ff8a3c'; glow(ctx, 0, 62, 150, heat, .16 + .1 * count + .4 * charge + .3 * pop, 100);
  if (pop > .01) { // столб тепла вслед улетевшим
    ctx.globalAlpha = pop; blit(ctx, picture('toastBeam' + id, 64, 64, c => { c.fillStyle = vgrad(c, 0, 64, rgba(heat, 0), rgba(d ? '#ffd0f0' : '#ffd27a', .85)); c.fillRect(0, 0, 64, 64); c.globalCompositeOperation = 'destination-in'; c.fillStyle = hgrad(c, 0, 64, 'rgba(0,0,0,0)', 'rgba(0,0,0,.12)', 'rgba(0,0,0,.5)', 'rgba(0,0,0,.86)', '#000', 'rgba(0,0,0,.86)', 'rgba(0,0,0,.5)', 'rgba(0,0,0,.12)', 'rgba(0,0,0,0)'); c.fillRect(0, 0, 64, 64); }), -108, -200 - 70 * pop, 216, 250 + 70 * pop); ctx.globalAlpha = 1;
  }
  ctx.translate(hum, 0);
  if (d) boxTop(ctx, t, rise, pop); else if (pop > .01) for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 41, 10 - rise * (s < 0 ? 1 : .88)); ctx.rotate(s * .05 * pop); stamp(ctx, 'toast', -34, -4, 68, 84, toast); ctx.restore(); }
  stamp(ctx, 'toaster' + id, -96, -4, 192, 128, d ? musicBox : toasterBody);
  for (const i of [0, 1]) { // свет в окошках
    const on = count > i ? 1 : 0, a = Math.max(on * (.62 + .06 * Math.sin(t * 5 + i)), charge * .9), cx = -46 + i * 58;
    if (a > .01) { glow(ctx, cx + 4, 62, 50, d ? '#ff9ae0' : '#ff9a3c', a * .75); ctx.globalAlpha = Math.min(1, a * 1.3); stamp(ctx, 'toastLit' + id + i, cx - 26, 28, 64, 68, c => sockLamp(c, d ? ['#ff7fd0', '#ffc0ec'] : ['#ff7a2c', '#ffc24a'], d)); }
    const w = clamp(charge * 1.7 - .55) * (.85 + .15 * Math.sin(t * 31)); if (w > .01) { ctx.globalAlpha = w; stamp(ctx, 'toastHot' + id + i, cx - 26, 28, 64, 68, c => sockLamp(c, d ? ['#c9f8ff', '#ffffff'] : ['#ffe07a', '#fffbe6'], d)); } ctx.globalAlpha = 1;
  }
  if (d) { // заводная ручка
    ctx.save(); ctx.translate(88, 64); ctx.rotate(-.6 + charge * TAU * 1.5 + pop * pop * 9);
    stamp(ctx, 'boxCrank', -12, -12, 24, 56, c => { c.translate(12, 12); rr(c, -4, -3, 8, 38, 4); c.fillStyle = hgrad(c, -4, 4, '#fff3bf', '#e0a04a'); c.fill(); disc(c, 0, 0, 9, '#b87432'); disc(c, 0, -.8, 7.6, '#ffe08a'); disc(c, 0, 34, 9.4, '#a63a7c'); disc(c, 0, 33, 8.4, '#ff86c8'); disc(c, -2.5, 30.5, 2.8, '#ffe6f6'); });
    ctx.restore();
  } else stamp(ctx, 'toastKnob', 60, 22 + (1 - (1 - charge) ** 2) * 50, 30, 24, c => { c.translate(15, 11); rr(c, -13, -7, 26, 16, 7); c.fillStyle = 'rgba(60,14,30,.45)'; c.fill(); rr(c, -13, -9, 26, 16, 7); c.fillStyle = vgrad(c, -9, 7, '#ffffff', '#ffe9c4', '#d6a878'); c.fill(); rr(c, -8, -3, 16, 3, 1.5); c.fillStyle = 'rgba(150,90,60,.5)'; c.fill(); });
  if (charge > .3 && !pop) for (let i = 0; i < 4; i++) { const p = fract(t * .9 + i / 4); twinkle(ctx, -60 + i * 40 + Math.sin(t * 3 + i * 2) * 6, 4 - p * 44, 9, Math.sin(p * Math.PI) * (charge - .3) * 1.4, d ? '#ffd9f6' : '#ffd98a'); }
  if (pop > .02) for (let i = 0; i < 10; i++) { // крошки и звёздочки
    const p = 1 - pop, a = -Math.PI / 2 + (hash(i, 3) - .5) * 1.9, v = 150 + hash(i, 4) * 170, px = (hash(i, 5) - .5) * 130 + Math.cos(a) * v * p, py = -34 - rise * .5 * pop + Math.sin(a) * v * p + 210 * p * p;
    if (d) twinkle(ctx, px, py, 15, pop, i % 2 ? '#ffe9a0' : '#a8f2ff'); else { ctx.globalAlpha = Math.min(1, pop * 2); disc(ctx, px, py, 2.5 + hash(i, 6) * 3.5, i % 3 ? '#e09a52' : '#ffdf9a'); ctx.globalAlpha = 1; }
  }
  ctx.restore();
}
function lampSock(c, grow = 0) { c.save(); c.translate(26, 34); sockPath(c, 0, 0, 56 + grow); c.restore(); }
function sockLamp(c, [a, b], d) {
  lampSock(c); const g = c.createRadialGradient(24, 34, 4, 26, 36, 38); g.addColorStop(0, b); g.addColorStop(1, a); c.fillStyle = g; c.fill(); c.save(); c.clip();
  if (d) for (const [px, py, r] of [[18, 18, 6], [30, 46, 7], [16, 44, 4], [44, 54, 5]]) { starPath(c, px, py, r, .5); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); }
  else { c.strokeStyle = 'rgba(255,252,225,.9)'; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(6, 12 + i * 9); c.lineTo(52, 12 + i * 9); } c.stroke(); }
  c.restore();
}
function sockHole(c, cx, rim, a = '#2a0f24', b = '#471a2c') { // окошко в виде носка, внутри темно и видны нити накала
  c.save(); c.translate(cx - 26, 28); lampSock(c); c.lineWidth = 9; c.lineJoin = 'round'; c.strokeStyle = dark(rim, .35); c.stroke(); c.lineWidth = 6; c.strokeStyle = vgrad(c, 0, 66, light(rim, .7), rim, dark(rim, .3)); c.stroke();
  lampSock(c); c.fillStyle = vgrad(c, 0, 66, a, b); c.fill(); c.clip(); c.strokeStyle = rgba(rim, .32); c.lineWidth = 2.4; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(6, 12 + i * 9); c.lineTo(52, 12 + i * 9); } c.stroke(); c.restore();
}
function toasterBody(c) {
  c.translate(96, 4);
  for (const s of [-1, 1]) { rr(c, s < 0 ? -74 : 48, 108, 26, 12, [2, 2, 6, 6]); c.fillStyle = vgrad(c, 108, 120, '#4a2030', '#24101f'); c.fill(); }
  const shell = () => rr(c, -90, 0, 180, 113, [18, 18, 24, 24]);
  shell(); c.fillStyle = vgrad(c, 0, 113, '#ff9a86', '#fb6a5c', '#d63f50', '#9b2848'); c.fill(); c.save(); shell(); c.clip();
  c.fillStyle = hgrad(c, -90, 90, 'rgba(255,240,220,.25)', 'rgba(255,240,220,0)', 'rgba(60,10,50,0)', 'rgba(60,10,50,.38)'); c.fillRect(-90, 0, 180, 120);
  c.fillStyle = vgrad(c, 97, 113, light(COPPER, .55), COPPER, dark(COPPER, .4)); c.fillRect(-90, 98, 180, 16); c.fillStyle = 'rgba(255,246,220,.6)'; c.fillRect(-90, 98, 180, 1.8);
  c.fillStyle = vgrad(c, 0, 14, light(COPPER, .8), COPPER, dark(COPPER, .25)); c.fillRect(-90, 0, 180, 14); c.fillStyle = 'rgba(90,20,40,.35)'; c.fillRect(-90, 14, 180, 2.5); // медная крышка, на ней стоят
  c.restore();
  for (const s of [-41, 41]) { rr(c, s - 32, 4.5, 64, 6, 3); c.fillStyle = '#3a1220'; c.fill(); rr(c, s - 32, 9.6, 64, 1.6, .8); c.fillStyle = 'rgba(255,246,220,.7)'; c.fill(); }
  rr(c, -75, 0, 150, 3, 1.5); c.fillStyle = '#fff8e2'; c.fill();
  c.strokeStyle = 'rgba(255,250,235,.75)'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-82, 34); c.quadraticCurveTo(-83, 24, -77, 21); c.moveTo(-82, 46); c.lineTo(-82, 74); c.stroke();
  sockHole(c, -46, COPPER); sockHole(c, 12, COPPER);
  rr(c, 71, 26, 8, 66, 4); c.fillStyle = '#4c1428'; c.fill(); rr(c, 77.6, 28, 1.6, 62, .8); c.fillStyle = 'rgba(255,220,190,.5)'; c.fill();
}
function toast(c) {
  c.translate(34, 4); const loaf = k => { c.beginPath(); c.moveTo(-26 + k, 80); c.lineTo(-26 + k, 28); c.bezierCurveTo(-40 + k, 16, -28 + k, k, -12, k); c.quadraticCurveTo(0, 4 + k, 12, k); c.bezierCurveTo(28 - k, k, 40 - k, 16, 26 - k, 28); c.lineTo(26 - k, 80); c.closePath(); };
  loaf(0); c.fillStyle = vgrad(c, 0, 80, '#d98a45', '#9c5230'); c.fill(); loaf(5); c.fillStyle = vgrad(c, 0, 80, '#ffe6a8', '#f6bd6c'); c.fill();
  c.save(); loaf(5); c.clip(); for (let i = 0; i < 26; i++) disc(c, (hash(i, 1) - .5) * 48, 10 + hash(i, 2) * 66, 1 + hash(i, 3) * 1.8, i % 3 ? 'rgba(190,110,50,.4)' : 'rgba(255,252,225,.7)'); c.restore();
  c.strokeStyle = 'rgba(255,240,200,.9)'; c.lineWidth = 2.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(-22, 8); c.quadraticCurveTo(-16, 2.5, -10, 2.5); c.stroke();
}
function boxTop(ctx, t, rise, pop) { // подушка на пружине
  if (pop > .01) {
    const top = 14 - rise, n = 7;
    for (const [w, col] of [[9, '#4a2f86'], [6, '#e9dcff']]) { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-34, 24); for (let i = 1; i <= n; i++) ctx.lineTo(i % 2 ? 34 : -34, 24 + (top - 24) * i / n); ctx.stroke(); }
  }
  stamp(ctx, 'boxPillow', -94, -rise - 2, 188, 26, c => {
    c.translate(94, 2); rr(c, -90, 4, 180, 18, 9); c.fillStyle = '#6a2f8c'; c.fill(); rr(c, -92, 0, 184, 18, 9); c.fillStyle = vgrad(c, 0, 18, '#ffb8e2', '#ff7fc4', '#c04a9c'); c.fill();
    rr(c, -84, 1, 168, 3, 1.5); c.fillStyle = '#fff2fb'; c.fill(); c.beginPath(); c.moveTo(-82, 11); c.lineTo(82, 11); stitch(c, 'rgba(255,240,250,.7)', 2, [7, 7]);
  });
}
function musicBox(c) {
  c.translate(96, 4); const gold = '#ffd27a';
  rr(c, -88, 104, 176, 16, 7); c.fillStyle = vgrad(c, 104, 120, light(gold, .5), gold, dark(gold, .5)); c.fill();
  const shell = () => rr(c, -84, 14, 168, 94, [8, 8, 6, 6]); shell(); c.fillStyle = vgrad(c, 14, 108, '#7f86ff', '#4b50df', '#2e2a9c'); c.fill(); c.save(); shell(); c.clip();
  c.fillStyle = hgrad(c, -84, 84, 'rgba(255,255,255,.2)', 'rgba(255,255,255,0)', 'rgba(20,0,70,.35)'); c.fillRect(-84, 14, 168, 96); c.fillStyle = 'rgba(20,8,70,.4)'; c.fillRect(-84, 14, 168, 8);
  for (let i = 0; i < 26; i++) { const px = -80 + hash(i, 1) * 160, py = 26 + hash(i, 2) * 78, r = 1.4 + hash(i, 3) * 2.6; if (r > 2.7) { starPath(c, px, py, r * 1.6, .45, 4); c.fillStyle = 'rgba(255,236,170,.8)'; c.fill(); } else disc(c, px, py, r * .7, 'rgba(214,222,255,.6)'); }
  c.restore();
  for (const [px, py, a] of [[-84, 14, 0], [84, 14, 1], [84, 108, 2], [-84, 108, 3]]) { c.save(); c.translate(px, py); c.rotate(a * Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.lineTo(22, 0); c.quadraticCurveTo(18, 8, 10, 10); c.quadraticCurveTo(8, 18, 0, 22); c.closePath(); c.fillStyle = gold; c.fill(); disc(c, 6, 6, 2, '#a8623f'); c.restore(); }
  sockHole(c, -46, gold, '#14103f', '#2c1f74'); sockHole(c, 12, gold, '#14103f', '#2c1f74');
}

/* ---------- качели ---------- */
export function drawSaw(ctx, x, y, half = 180, angle = 0, { t = 0, theme } = {}) {
  const d = isDream(theme);
  ctx.save(); ctx.translate(x, y);
  shadow(ctx, 0, 60, 84, 11, .55); glow(ctx, 0, 34, 110, d ? '#ffe08a' : '#ffb95e', .22, 60);
  stamp(ctx, 'sawFoot' + (d ? 'D' : 'K'), -66, 8, 132, 56, d ? moonFoot : cheese);
  ctx.rotate(angle);
  shadow(ctx, 0, 24, half * .9, 9, .28);
  stamp(ctx, (d ? 'xylo' : 'spoon') + half, -half - 4, -4, half * 2 + 8, 40, c => { c.translate(half + 4, 4); (d ? xylophone : spoon)(c, half); });
  if (d) { const i = Math.floor(t * 1.3), a = Math.sin(fract(t * 1.3) * Math.PI); twinkle(ctx, -half + 22 + hash(i, 2) * (half * 2 - 44), 2, 15, a * .9, '#ffffff'); }
  ctx.restore();
}
function cheese(c) { // сырный клин
  c.translate(66, -8); const wedge = () => { c.beginPath(); c.moveTo(-60, 60); c.lineTo(-61, 54); c.quadraticCurveTo(-60, 50, -54, 47); c.lineTo(-8, 16); c.quadraticCurveTo(0, 11, 8, 16); c.lineTo(54, 47); c.quadraticCurveTo(60, 50, 61, 54); c.lineTo(60, 60); c.closePath(); };
  wedge(); c.fillStyle = vgrad(c, 12, 60, '#fff0a0', '#ffce45', '#f0a136'); c.fill(); c.save(); wedge(); c.clip();
  for (const [px, py, r] of [[-22, 44, 8.5], [4, 34, 6], [24, 47, 9.5], [-41, 54, 5], [2, 54, 5], [44, 54, 3.6], [-9, 24, 3]]) { disc(c, px, py, r, '#c9782c', r * .86); disc(c, px + .6, py + 1.8, r * .86, '#eaa238', r * .66); }
  c.fillStyle = 'rgba(255,253,225,.85)'; c.beginPath(); c.moveTo(-62, 53); c.lineTo(-8, 16); c.quadraticCurveTo(0, 11, 2, 13); c.lineTo(-54, 52); c.fill(); c.restore();
}
function spoon(c, half) {
  const bowl = Math.min(124, half * .7), L = -half, R = half;
  const path = () => { c.beginPath(); c.moveTo(L + 9, 0); c.lineTo(R - 10, 0); c.quadraticCurveTo(R, 0, R, 10); c.quadraticCurveTo(R, 20, R - 11, 20); c.lineTo(L + bowl + 34, 22); c.bezierCurveTo(L + bowl + 6, 22, L + bowl - 6, 32, L + bowl * .5, 32); c.bezierCurveTo(L + 14, 32, L, 16, L, 8); c.quadraticCurveTo(L, 0, L + 9, 0); c.closePath(); };
  path(); c.fillStyle = vgrad(c, 0, 32, '#ffe2ab', '#e8ab68', '#b2703f', '#8a4a38'); c.fill(); c.save(); path(); c.clip();
  grain(c, L, 6, half * 2, 24, 'rgba(120,60,36,.34)', 2, 5.5);
  c.fillStyle = vgrad(c, 0, 22, '#ff9a86', '#e4505a', '#a02e4c'); c.fillRect(R - 58, 0, 60, 24); c.fillStyle = '#fff1d6'; c.fillRect(R - 64, 0, 6, 24); c.fillRect(R - 74, 0, 3, 24); // крашеный черенок
  c.beginPath(); c.ellipse(L + bowl * .5, 6.5, bowl * .4, 4.6, 0, 0, TAU); c.fillStyle = '#8f5238'; c.fill(); c.beginPath(); c.ellipse(L + bowl * .5, 8.4, bowl * .36, 2.6, 0, 0, TAU); c.fillStyle = '#c98452'; c.fill(); // ямка ложки
  c.fillStyle = '#fff6d8'; c.fillRect(L, 0, half * 2, 2.8); c.restore();
  disc(c, R - 18, 11, 4.4, '#5e1c36'); disc(c, R - 18, 12, 3, '#ffcf9a', 1.6);
  rr(c, -13, -.5, 26, 23, 5); c.fillStyle = vgrad(c, 0, 22, light(COPPER, .7), COPPER, dark(COPPER, .4)); c.fill(); disc(c, 0, 12, 5, dark(COPPER, .6)); disc(c, -.5, 11.3, 3.8, CREAM); // медный хомут на оси
}
function moonFoot(c) { // спит полумесяц-подушка
  c.translate(66, -8); const dome = () => { c.beginPath(); c.arc(0, 60, 46, Math.PI, 0); c.closePath(); };
  dome(); const g = c.createRadialGradient(-16, 26, 6, 0, 56, 56); g.addColorStop(0, '#fffbe0'); g.addColorStop(.5, '#ffe394'); g.addColorStop(1, '#e99a62'); c.fillStyle = g; c.fill(); c.save(); dome(); c.clip();
  for (const [px, py, r] of [[-31, 48, 5], [32, 40, 6.5], [22, 55, 3.4], [-16, 27, 3.6]]) { disc(c, px, py, r, 'rgba(214,134,70,.42)', r * .85); }
  c.restore(); c.beginPath(); c.arc(0, 60, 41, Math.PI * 1.04, Math.PI * 1.96); stitch(c, 'rgba(196,112,60,.55)', 1.8, [5, 5]);
  c.strokeStyle = '#5c2f4a'; c.lineWidth = 2.8; c.lineCap = 'round'; for (const s of [-13, 9]) { c.beginPath(); c.arc(s, 42, 5, .2, Math.PI - .2); c.stroke(); } c.beginPath(); c.arc(-2, 51, 3.4, .3, Math.PI - .3); c.stroke();
  disc(c, -21, 50, 4.4, 'rgba(255,120,130,.45)', 3); disc(c, 17, 50, 4.4, 'rgba(255,120,130,.45)', 3); rr(c, -54, 57, 108, 5, 2.5); c.fillStyle = vgrad(c, 57, 62, '#cdbcff', '#5a44c8'); c.fill();
}
function xylophone(c, half) {
  const cols = ['#ff7fc0', '#ff9a86', '#ffd76e', '#86efb8', '#6fdcff', '#a58bff'], n = Math.max(6, Math.round(half * 2 / 46)), w = half * 2 / n;
  rr(c, -half + 4, 10, half * 2 - 8, 12, 6); c.fillStyle = vgrad(c, 10, 22, '#7a62e8', '#3a2a9c'); c.fill(); rr(c, -half + 10, 18.5, half * 2 - 20, 1.6, .8); c.fillStyle = 'rgba(214,200,255,.55)'; c.fill();
  for (let i = 0; i < n; i++) {
    const col = cols[i % 6], a = -half + i * w + 1.2; rr(c, a, 0, w - 2.4, 14, 5); c.fillStyle = vgrad(c, 0, 14, light(col, .55), col, dark(col, .28)); c.fill(); rr(c, a + 3, 1, w - 8.4, 2.6, 1.3); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill();
    disc(c, a + w / 2 - 1.2, 8.6, 2.6, dark(col, .55)); disc(c, a + w / 2 - 1.6, 8, 1.5, '#fff6dc');
  }
  rr(c, -10, 11, 20, 12, 5); c.fillStyle = '#ffd27a'; c.fill(); disc(c, 0, 17, 3, '#a8623f');
}

/* ---------- кубик ---------- */
const FONT = '800 66px "Golos Text", system-ui, sans-serif';
let fontReady = false;
export function drawCrate(ctx, x, y, size = 104, { t = 0, seed = 0, wet = false, theme } = {}) {
  const d = isDream(theme), n = Math.abs(Math.round(seed)) % 5, S = 104, sink = wet === true ? .42 : clamp(+wet || 0);
  ctx.save(); ctx.translate(x, y); ctx.scale(size / S, size / S);
  if (!sink) shadow(ctx, 0, 1, 66, 11, .55); else ctx.rotate(Math.sin(t * 1.9 + n) * .018);
  if (d) glow(ctx, 0, -52, 96, BLOCK[n], .22);
  if (d) fontReady ||= document.fonts?.check(FONT, 'Аб') ?? true;
  stamp(ctx, d ? `block${n}${fontReady}` : `sugar${n % 3}`, -56, -108, 112, 112, c => { c.translate(56, 108); d ? block(c, n) : sugar(c, n % 3); });
  if (!d) for (const i of [0, 1]) { const q = t * .55 + i * .5 + n * .3, k = Math.floor(q); twinkle(ctx, (hash(k, i + n) - .5) * 80, -14 - hash(i + n, k) * 78, 13, Math.sin(fract(q) * Math.PI) ** 3, '#ffffff'); }
  if (sink) { // намокший низ и пена вокруг
    const h = S * sink; stamp(ctx, 'crateWet' + Math.round(sink * 20) + d, -52, -h - 6, 104, h + 6, c => { rr(c, 0, 6, 104, h, [0, 0, 14, 14]); c.fillStyle = vgrad(c, 0, h, 'rgba(120,130,190,.12)', 'rgba(110,120,190,.5)'); c.fill(); });
    for (let i = 0; i < 7; i++) { const p = -54 + i * 18, r = 9 + hash(i, n) * 5 + Math.sin(t * 2.4 + i * 1.7) * 1.6; blit(ctx, picture('foamBall', 32, 32, foamBall), p - r, -h - r * .7 + Math.sin(t * 2.1 + i) * 1.6, r * 2, r * 2); }
  }
  ctx.restore();
}
function sugar(c, n) {
  const path = () => { // кромка чуть обсыпалась
    c.beginPath(); const P = [[-52, -92], [-40, -104], [40, -104], [52, -92], [52, -12], [40, 0], [-40, 0], [-52, -12]];
    for (let i = 0; i < 8; i += 2) { const a = P[i], b = P[i + 1], e = P[(i + 2) % 8]; c[i ? 'lineTo' : 'moveTo'](...a); c.quadraticCurveTo(i > 1 && i < 6 ? 52 : -52, i < 4 ? -104 : 0, ...b); const m = 5; for (let k = 1; k <= m; k++) { const q = k / (m + 1), o = (hash(i * 7 + k, n) - .2) * 2.6, nx = [0, -1, 0, 1][i / 2], ny = [1, 0, -1, 0][i / 2]; c.lineTo(b[0] + (e[0] - b[0]) * q + nx * o * (i ? 1 : .25), b[1] + (e[1] - b[1]) * q + ny * o * (i ? 1 : .25)); } } c.closePath();
  };
  path(); c.fillStyle = vgrad(c, -104, 0, '#fffdf6', '#fbf5ea', '#e8e2e4', '#b7b4d0'); c.fill(); c.save(); path(); c.clip();
  c.fillStyle = hgrad(c, -52, 52, 'rgba(255,236,196,.45)', 'rgba(255,240,205,0)', 'rgba(90,80,160,0)', 'rgba(90,80,160,.32)'); c.fillRect(-52, -104, 104, 104);
  for (let i = 0; i < 170; i++) { // кристаллы
    const px = -51 + hash(i, n + 1) * 102, py = -103 + hash(i, n + 2) * 102, r = 1.2 + hash(i, n + 3) * 2.2, a = hash(i, n + 4) * TAU; c.fillStyle = i % 4 ? 'rgba(255,255,255,.62)' : i % 8 ? 'rgba(134,130,188,.2)' : 'rgba(255,206,140,.32)';
    c.beginPath(); for (let k = 0; k < 4; k++) c.lineTo(px + Math.cos(a + k * 1.57) * r * (k % 2 ? .7 : 1), py + Math.sin(a + k * 1.57) * r * (k % 2 ? .7 : 1)); c.fill();
  }
  c.translate(-4, -50); sockPath(c, 1.6, 2, 46); c.fillStyle = '#ffffff'; c.fill(); sockPath(c, 0, 0, 46); c.fillStyle = '#b3a9c6'; c.fill(); sockPath(c, .9, 2, 43); c.fillStyle = '#ddd5dc'; c.fill(); c.restore(); // вдавленный носок
  rr(c, -42, -104, 84, 4, 2); c.fillStyle = '#ffffff'; c.fill();
}
const BLOCK = ['#ff7fc0', '#5fd4ff', '#ffc85a', '#a58bff', '#6fe6b4'];
function block(c, n) {
  const col = BLOCK[n]; rr(c, -52, -104, 104, 104, 14); c.fillStyle = vgrad(c, -104, 0, light(col, .45), col, dark(col, .38)); c.fill(); c.save(); c.clip(); c.fillStyle = hgrad(c, -52, 52, 'rgba(255,255,255,.22)', 'rgba(255,255,255,0)', 'rgba(30,0,80,.28)'); c.fillRect(-52, -104, 104, 104); c.restore();
  rr(c, -40, -104, 80, 4, 2); c.fillStyle = light(col, .9); c.fill();
  rr(c, -39, -91, 78, 78, 10); c.fillStyle = dark(col, .5); c.fill(); rr(c, -37.5, -88, 76, 75, 9); c.fillStyle = vgrad(c, -90, -13, '#fff1d8', '#ffe2bb', '#e9bd92'); c.fill(); c.save(); c.clip(); grain(c, -36, -84, 74, 70, 'rgba(190,120,80,.28)', n + 2, 9); c.restore();
  c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const ch = 'НОСКИ'[n]; c.fillStyle = 'rgba(255,255,255,.8)'; c.fillText(ch, 1.5, -26); c.fillStyle = dark(col, .45); c.fillText(ch, 0, -28); c.fillStyle = dark(col, .14); c.fillText(ch, -.8, -29.4);
  for (const [a, b] of [[-45.5, -97.5], [45.5, -97.5], [-45.5, -6.5], [45.5, -6.5]]) disc(c, a, b, 2, dark(col, .5));
}

/* ---------- печенье и облачко ---------- */
// Трещины идут ровно там, где потом разломится
const cutsOf = w => { const n = Math.max(3, Math.round(w / 38)); return Array.from({ length: n - 1 }, (_, i) => { const a = w * (i + 1) / n + (hash(i, w) - .5) * 14; return [[a, -12], [a + 5 - hash(i, 2) * 12, 7], [a + 6 * (hash(i, 3) - .3) + 5, 13], [a - 7 + hash(i, 4) * 9, 21], [a + (hash(i, 5) - .5) * 16, 50]]; }); };
export function drawCookie(ctx, x, y, w = 120, { t = 0, crack = 0, gone = 0, theme } = {}) {
  crack = clamp(crack); gone = clamp(gone);
  const d = isDream(theme), id = d ? 'D' : 'K', H = 62, draw = c => { c.translate(10, 12); (d ? cloud : biscuit)(c, w); };
  ctx.save(); ctx.translate(x, y);
  if (gone > .02) { // бледный след: сюда вернётся
    ctx.save(); ctx.globalAlpha = gone * (.5 + .1 * Math.sin(t * 2.2)); rr(ctx, 2, 2, w - 4, 24, 12); ctx.fillStyle = d ? 'rgba(170,200,255,.12)' : 'rgba(255,214,150,.12)'; ctx.fill(); ctx.strokeStyle = d ? '#c3dcff' : '#ffdca4'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.setLineDash([9, 10]); ctx.stroke(); ctx.restore();
  }
  if (gone < 1) {
    ctx.globalAlpha = 1 - gone; shadow(ctx, w / 2, 36, w * .5, 11, .38); if (d) glow(ctx, w / 2, 14, w * .72, '#8fd0ff', .3 - .12 * crack, 46); ctx.globalAlpha = 1;
    const shake = crack * (1 - gone); ctx.save(); ctx.translate(Math.sin(t * 61) * 1.7 * shake, Math.sin(t * 47 + 1) * 1.1 * shake);
    if (gone < .02) {
      stamp(ctx, `cookie${id}${w}`, -10, -12, w + 20, H, draw);
      if (crack > .02) for (const [col, lw, o] of d ? [['#4a6ad8', 5, 0], ['#ffb4ea', 2.4, 0]] : [['#5a2618', 4.4, 0], ['rgba(255,232,180,.9)', 1.5, 2.4]]) {
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
        cutsOf(w).forEach((cut, i) => { const k = clamp(crack * 1.5 - hash(i, 9) * .5) * 3; cut.slice(0, 4).forEach(([a, b], j) => { const u = Math.min(1, k - j + 1), e = cut[j - 1], yy = v => clamp(v, 1.5, d ? 27 : 25.5); if (!j) ctx.moveTo(a + o, yy(b)); else if (u > 0) ctx.lineTo(e[0] + (a - e[0]) * u + o, yy(e[1] + (b - e[1]) * u)); }); }); ctx.stroke();
      }
    } else if (d) for (let i = 0, n = Math.round(w / 22); i < n; i++) { // облачко тает клочками ваты
      const g = clamp(gone * 1.2 - hash(i, 6) * .2), a = 1 - g ** 1.5, r = (27 - 13 * g) * (.85 + .35 * hash(i, 7)); if (a <= 0) continue;
      ctx.globalAlpha = a; blit(ctx, picture('cloudTuft', 48, 48, c => { const lobes = (dy, f) => { c.fillStyle = f; c.beginPath(); for (const [a, b, r] of [[12, 27, 10], [24, 19, 13], [36, 27, 10.5], [24, 30, 11]]) { c.moveTo(a + r, b + dy); c.arc(a, b + dy, r, 0, TAU); } c.fill(); }; lobes(2.6, '#7f92ea'); lobes(0, vgrad(c, 6, 41, '#ffffff', '#dcefff', '#a3bcff')); disc(c, 22, 15, 7, 'rgba(255,255,255,.7)'); }), w * (i + .5) / n + (hash(i, 8) - .5) * 60 * g - r, 15 + Math.sin(i * 2.2) * 4 * (1 - g) + g * g * (70 + 60 * hash(i, 9)) - r, r * 2, r * 2); ctx.globalAlpha = 1;
    } else {
      const cuts = cutsOf(w), n = cuts.length + 1;
      for (let i = 0; i < n; i++) { // куски падают порознь
        const l = cuts[i - 1], r = cuts[i], mid = ((l?.[2][0] ?? 0) + (r?.[2][0] ?? w)) / 2, g = clamp(gone * 1.25 - hash(i, 6) * .25), a = 1 - g ** 1.6; if (a <= 0) continue;
        ctx.save(); ctx.globalAlpha = a; ctx.translate(mid + (hash(i, 7) - .5) * 30 * g, 14 + g * g * (150 + 90 * hash(i, 8))); ctx.rotate((hash(i, 9) - .5) * 2.4 * g);
        blit(ctx, picture(`cookie${id}${w}|${i}`, w + 20, H, c => { c.beginPath(); (l ?? [[-20, -20], [-20, 60]]).forEach(([a, b]) => c.lineTo(a + 10, b + 12)); [...(r ?? [[w + 20, -20], [w + 20, 60]])].reverse().forEach(([a, b]) => c.lineTo(a + 10, b + 12)); c.clip(); draw(c); }), -mid - 10, -26, w + 20, H); ctx.restore();
      }
    }
    ctx.restore();
  }
  if (crack > .08 && gone < .9) for (let i = 0; i < 9; i++) { // крошки сыплются
    const p = fract(t * (1.1 + hash(i, 4)) + hash(i, 5)); if (hash(i, 6) > crack + .15) continue; const px = w * (.08 + .84 * hash(i, 7)) + Math.sin(i * 5) * 8 * p, py = 26 + 84 * p * p + 14 * p;
    if (d) twinkle(ctx, px, py, 11, (1 - p) * .9, i % 2 ? '#d6f4ff' : '#ffc9ee'); else { ctx.globalAlpha = (1 - p) * (1 - gone); const r = 2 + hash(i, 8) * 2.6; disc(ctx, px, py, r, i % 3 ? '#e8a653' : '#7a3a22'); ctx.globalAlpha = 1; }
  }
  ctx.restore();
}
function biscuit(c, w) { // овсяное с шоколадом, вид сбоку: верх ровный
  const path = () => { c.beginPath(); c.moveTo(12, 0); c.lineTo(w - 12, 0); c.bezierCurveTo(w + 1, 0, w + 3, 14, w - 5, 21); const n = Math.round(w / 15); for (let i = 1; i <= n; i++) { const a = w - 5 - (w - 10) * i / n, b = a + (w - 10) / n / 2; c.quadraticCurveTo(b, 28 + (hash(i, w) - .4) * 3, a, i === n ? 21 : 26.5); } c.bezierCurveTo(-3, 14, -1, 0, 12, 0); c.closePath(); };
  path(); c.fillStyle = vgrad(c, 0, 28, '#ffdf98', '#f0b05c', '#c97a3a', '#8f4a2c'); c.fill(); c.save(); path(); c.clip();
  for (let i = 0; i < w * .55; i++) { const px = hash(i, 11) * w, py = hash(i, 12) * 28; disc(c, px, py, .8 + hash(i, 13) * 1.7, i % 2 ? 'rgba(140,70,30,.35)' : 'rgba(255,240,190,.55)'); }
  for (let i = 0; i < w / 19; i++) { const px = 12 + i * 19 + hash(i, 14) * 8, py = 8 + hash(i, 15) * 12, r = 4 + hash(i, 16) * 2.6; disc(c, px, py + 1, r + .6, 'rgba(110,50,20,.5)', r * .85); disc(c, px, py, r, '#5a2618', r * .8); disc(c, px - 1.4, py - 1.6, r * .4, '#a8614a', r * .24); }
  c.fillStyle = '#fff2c4'; c.fillRect(0, 0, w, 3); c.restore();
}
function cloud(c, w) { // ватное облачко с ночником внутри: сверху ровно, снизу пышно
  const puffs = []; const n = Math.max(4, Math.round(w / 27)); for (let i = 0; i < n; i++) { const k = (i + .5) / n, r = 13.5 + 7 * Math.sin(k * Math.PI) + hash(i, w) * 3; puffs.push([k * (w - 12) + 6, 16 + 5 * Math.sin(k * Math.PI), r]); }
  c.save(); c.beginPath(); c.rect(-10, 0, w + 20, 60); c.clip();
  for (const [a, b, r] of puffs) disc(c, a, b + 3, r, '#6f7fe0'); for (const [a, b, r] of puffs) disc(c, a, b, r, vgrad(c, b - r, b + r, '#ffffff', '#d5ecff', '#98b4ff'));
  for (const [a, b, r] of puffs) disc(c, a - r * .1, b - r * .25, r * .72, 'rgba(255,255,255,.5)');
  rr(c, 1, 0, w - 2, 9, [5, 5, 4.5, 4.5]); c.fillStyle = vgrad(c, 0, 9, '#ffffff', '#e6f4ff'); c.fill();
  puffs.forEach(([a, b], i) => { if (i % 2) return; starPath(c, a + 4, b + 2, 5.6, .5); c.fillStyle = '#ffd98a'; c.fill(); }); c.restore();
}

/* ---------- молоко ---------- */
function foamBall(c) { c.translate(16, 16); const g = c.createRadialGradient(-4, -6, 1, 0, 0, 15.5); g.addColorStop(0, '#ffffff'); g.addColorStop(.7, '#fdf6ec'); g.addColorStop(1, '#e3deea'); disc(c, 0, 0, 15.5, g); }
export function drawFlood(ctx, x0, x1, y, bottom, { t = 0, near = 0 } = {}) {
  near = clamp(near); if (bottom <= y || x1 <= x0) return;
  const W = x1 - x0, A = 4.5 + 4.5 * near, wave = (x, o = 0) => Math.sin(x * .0125 + t * 1.6 + o) * A + Math.sin(x * .031 - t * 2.5 + o * 2) * A * .45;
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y - 260, W, bottom - y + 260); ctx.clip();
  const mist = picture('milkMist', 64, 64, c => { c.fillStyle = vgrad(c, 0, 64, 'rgba(255,238,214,0)', 'rgba(255,238,214,.12)', 'rgba(255,240,220,.5)'); c.fillRect(0, 0, 64, 64); });
  ctx.globalAlpha = .55 + .45 * near; blit(ctx, mist, x0 - W * .02, y - 90 - 70 * near, W * 1.04, 96 + 70 * near); ctx.globalAlpha = 1;
  const top = (o, lift, low = bottom) => { ctx.beginPath(); ctx.moveTo(x0, low); ctx.lineTo(x0, y - lift + wave(x0, o)); for (let x = x0; x < x1; x += 36) { const e = Math.min(x1, x + 36), m = (x + e) / 2; ctx.quadraticCurveTo(m, y - lift + wave(m, o), e, y - lift + wave(e, o)); } ctx.lineTo(x1, low); ctx.closePath(); };
  top(2.4, 11 + 4 * near, Math.min(bottom, y + 24)); ctx.fillStyle = '#c2a9ab'; ctx.fill(); // дальняя волна
  const domes = Math.ceil(W / 150); // пузыри вздуваются и лопаются
  for (let i = 0; i < domes; i++) {
    const q = t * (.34 + .3 * near) + hash(i, 1), k = Math.floor(q), p = fract(q), px = x0 + (i + .15 + .7 * hash(i, k + 2)) * 150, R = 20 + 20 * hash(i, k + 5) + 8 * near, py = y + wave(px) + 5;
    if (p < .86) { const r = R * smooth(p / .8); if (r > 2) blit(ctx, picture('milkDome', 96, 96, milkDome), px - r, py - r, r * 2, r * 2); }
    else { const u = (p - .86) / .14; ctx.globalAlpha = 1 - u; for (let j = 0; j < 7; j++) { const a = -Math.PI * (j + .5) / 7, v = R * (.9 + u * 1.5); disc(ctx, px + Math.cos(a) * v, py + Math.sin(a) * v + 26 * u * u, 4.6 * (1 - u * .5), '#fff6e8'); } ctx.globalAlpha = 1; }
  }
  const jets = Math.ceil(W / (240 - 110 * near)); // брызги
  for (let i = 0; i < jets; i++) {
    const q = t * (.55 + .35 * hash(i, 21)) + hash(i, 22), k = Math.floor(q), p = fract(q) * 1.25; if (p > 1) continue; const px = x0 + W * hash(i, k + 23), h = (46 + 70 * near) * (.5 + .5 * hash(i, k + 24)), dx = (hash(i, k + 25) - .5) * 90;
    for (const [o, r] of [[0, 7], [.2, 4]]) { const v = p - o; if (v <= 0) continue; const s = 1 + Math.abs(1 - 2 * v) * .35; disc(ctx, px + dx * v, y + 4 - h * 4 * v * (1 - v), r / s, '#fff4e4', r * s); }
  }
  top(0, 0); const g = ctx.createLinearGradient(0, y - 8, 0, y + 620); for (const [k, c] of [[0, '#fbeedd'], [.05, '#efdcc9'], [.18, '#d3bcb2'], [.45, '#ab9199'], [1, '#6f5c79']]) g.addColorStop(k, c); ctx.fillStyle = g; ctx.fill();
  const puff = picture('milkPuff', 96, 96, c => { const g = c.createRadialGradient(48, 34, 4, 48, 48, 47); g.addColorStop(0, 'rgba(255,250,240,.34)'); g.addColorStop(.6, 'rgba(255,250,240,.15)'); g.addColorStop(1, 'rgba(255,250,240,0)'); c.fillStyle = g; c.fillRect(0, 0, 96, 96); }, 1);
  for (let i = 0, n = Math.ceil(W / 130), wide = W + 440; i < n; i++) { // сливки ворочаются в толще: мягкие светлые клубы
    const r = 70 + 70 * hash(i, 61), q = i * 130 + hash(i, 62) * 60 + t * (i % 2 ? 11 : -9), px = x0 - 220 + ((q % wide) + wide) % wide, py = y + 96 + fract(i * .618) * 380 + Math.sin(t * .6 + i) * 12; blit(ctx, puff, px - r * 1.7, py - r, r * 3.4, r * 2);
  }
  for (let i = 0, n = Math.ceil(W / 130); i < n; i++) { // пузырьки со дна
    const p = fract(t * (.16 + .12 * hash(i, 31)) + hash(i, 32)), px = x0 + (i + hash(i, 33)) * 130 + Math.sin(t * 1.5 + i) * 8, r = 5 + 9 * hash(i, 34); ctx.globalAlpha = Math.sin(p * Math.PI) * .8; blit(ctx, picture('milkBead', 32, 32, c => { c.translate(16, 16); disc(c, 0, 0, 14, 'rgba(255,255,255,.28)'); c.lineWidth = 2; c.strokeStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(0, 0, 13, 0, TAU); c.stroke(); disc(c, -5, -5, 2.8, '#ffffff'); }), px - r, y + 330 - 310 * p - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;
  for (const [step, o, dy, s, v] of [[74, 0, 3, 1, 9], [92, 40, -1, .74, -13]]) { // пена двумя рядами едет в разные стороны
    const shift = t * v + o, from = Math.floor((x0 - 70 - shift) / step), to = Math.ceil((x1 + 70 - shift) / step);
    for (let i = from; i <= to; i++) { const px = i * step + shift + (hash(i, 41) - .5) * 26, k = s * (.8 + .4 * hash(i, 42)) * (1 + .25 * near); if (hash(i, 44) < .2) continue; blit(ctx, picture('milkFoam' + Math.floor(hash(i, 43) * 3), 120, 52, c => milkFoam(c, Math.floor(hash(i, 43) * 3))), px - 60 * k, y + dy + wave(px) - 22 * k, 120 * k, 52 * k); }
  }
  ctx.restore();
}
function milkDome(c) { c.translate(48, 48); const g = c.createRadialGradient(-14, -20, 3, 0, 0, 47); g.addColorStop(0, '#ffffff'); g.addColorStop(.6, '#fbf0e2'); g.addColorStop(1, '#cbb7c0'); disc(c, 0, 0, 46.5, g); c.lineWidth = 5; c.lineCap = 'round'; c.strokeStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.arc(0, 0, 36, Math.PI * 1.12, Math.PI * 1.42); c.stroke(); }
function milkFoam(c, n) { // шапка пены: одним пятном, без колечек вокруг каждого шарика
  const list = Array.from({ length: 13 }, (_, i) => { const k = (i + .5) / 13 * 2 - 1, r = (7 + 8 * hash(i, n + 52)) * (1.2 - Math.abs(k) * .75); return [60 + k * 48, 27 + (hash(i, n + 53) - .5) * 9 * (1 - Math.abs(k)), r]; });
  const blob = (dy, g) => { c.fillStyle = g; c.beginPath(); for (const [a, b, r] of list) { c.moveTo(a + r, b + dy); c.arc(a, b + dy, r, 0, TAU); } c.fill(); };
  blob(-1.6, 'rgba(186,164,180,.55)'); blob(0, vgrad(c, 8, 44, '#fffdf8', '#fbefe0', '#efdcc9'));
  for (const [a, b, r] of list) if (r > 9) { const g = c.createRadialGradient(a - r * .3, b - r * .45, r * .2, a, b, r); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(.7, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(196,174,186,.17)'); disc(c, a, b, r, g); }
}
