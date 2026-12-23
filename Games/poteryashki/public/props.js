// Предметы уровня. Каждая функция рисует один предмет в координатах мира
import { TAU, clamp, smooth, fract, hash, light, dark, rgba, stamp, picture, blit, blitPart, glow, shadow, rr, vgrad, hgrad, disc, stitch, grain, sockPath, starPath, themeOf } from './props-kit.js';
export { drawHoover } from './props-hoover.js';

const WOOD = '#e9b877', CORAL = '#ff7466', MINT = '#5fe0c6', GOLD = '#ffcc4d', CREAM = '#fff1d6';

/* ---------- прищепка ---------- */
// Точка хвата в самых губках. Манит: губки приоткрыты; держит: сомкнуты, ручки врозь
export function drawHook(ctx, x, y, { t = 0, hot = 0, held = false } = {}) {
  hot = clamp(hot);
  const sway = Math.sin(t * 1.5 + x * .01) * .035 + Math.sin(t * 9) * .03 * hot * (held ? 0 : 1);
  const open = held ? 0 : .07 + .1 * hot + Math.sin(t * 6) * .025 * hot;
  ctx.save(); ctx.translate(x, y);
  glow(ctx, 0, -20, 90 + 30 * hot, '#ffb95e', .2 + .5 * hot);
  if (hot > .01 && !held) {
    ctx.globalAlpha = hot; ctx.strokeStyle = '#ffe9a8'; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.setLineDash([11, 12.6]); ctx.lineDashOffset = -t * 20;
    ctx.beginPath(); ctx.arc(0, 0, 37.5 + Math.sin(t * 6) * 1.5, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  ctx.rotate(sway);
  if (held) ctx.scale(.97, 1.04);
  stamp(ctx, 'hookCord', -24, -240, 48, 196, c => {
    c.translate(24, 240);
    c.lineWidth = 5; c.strokeStyle = vgrad(c, -240, -140, 'rgba(255,241,214,0)', 'rgba(255,241,214,.9)'); c.beginPath(); c.moveTo(0, -240); c.lineTo(0, -134); c.stroke();
    c.lineWidth = 6; c.strokeStyle = vgrad(c, -136, -96, '#ffffff', '#9db0cc'); c.beginPath(); c.arc(0, -117, 15, 0, TAU); c.stroke();
    disc(c, 0, -134, 6, CREAM); c.lineWidth = 5; c.strokeStyle = '#aebdd6'; c.beginPath(); c.moveTo(0, -46); c.lineTo(0, -103); c.stroke();
  });
  for (const side of [-1, 1]) {
    ctx.save(); ctx.scale(side, 1); ctx.translate(0, -46); ctx.rotate(-open);
    stamp(ctx, 'peg' + side, -6, -66, 48, 136, c => pegHalf(c, side));
    ctx.restore();
  }
  stamp(ctx, 'pegSpring', -26, -66, 52, 40, c => { // пружина: виток и усики поверх ручек
    c.translate(26, 20); c.lineCap = 'round'; c.lineWidth = 5; c.strokeStyle = '#7f8fb0'; c.beginPath(); c.moveTo(-21, 7); c.quadraticCurveTo(-8, 13, 0, 11); c.quadraticCurveTo(8, 13, 21, 7); c.stroke();
    disc(c, 0, 0, 14, '#5a6488'); disc(c, 0, 0, 12.5, vgrad(c, -12, 12, '#ffffff', '#a9b8d4')); disc(c, 0, 0, 7.5, '#5a6488'); disc(c, 0, 0, 4, '#e3eaf6');
  });
  ctx.restore();
}
function pegHalf(c, side) {
  c.translate(6, 66);
  const path = () => { c.beginPath(); c.moveTo(1, 57); c.lineTo(1, 38); c.quadraticCurveTo(10, 30, 1, 21); c.lineTo(1, 6); c.lineTo(11, -52); c.quadraticCurveTo(12, -59, 19, -59); c.lineTo(26, -58); c.quadraticCurveTo(33, -57, 32, -49); c.quadraticCurveTo(29, -14, 27, 6); c.quadraticCurveTo(26, 32, 17, 54); c.quadraticCurveTo(15, 60, 9, 60); c.lineTo(4, 60); c.closePath(); };
  path(); c.fillStyle = vgrad(c, -58, 60, light(WOOD, .55), WOOD, dark(WOOD, .1)); c.fill();
  c.save(); path(); c.clip();
  c.fillStyle = rgba('#7a3f2c', side > 0 ? .28 : .1); c.fillRect(side > 0 ? 20 : 1, -60, side > 0 ? 20 : 7, 130);
  c.strokeStyle = 'rgba(150,84,48,.3)'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(22, -42); c.quadraticCurveTo(17, -10, 14, 6); c.moveTo(17, 14); c.quadraticCurveTo(15, 24, 13, 30); c.stroke();
  c.fillStyle = vgrad(c, 40, 60, '#ff9a86', '#ea4d58'); c.fillRect(0, 41, 40, 40); // войлочные губки
  c.fillStyle = 'rgba(255,240,220,.75)'; c.fillRect(0, 38, 40, 3);
  c.fillStyle = '#ffd66b'; c.fillRect(0, -60, 40, 13);
  c.restore();
  c.strokeStyle = '#fff6de'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(16, -57); c.lineTo(27, -56); c.stroke();
}

/* ---------- пластина-пуговица ---------- */
export function drawPlate(ctx, x, y, { t = 0, down = 0, color = CORAL } = {}) {
  down = clamp(down);
  const lift = 18 * (1 - down), squash = 1 + .04 * down;
  ctx.save(); ctx.translate(x, y);
  glow(ctx, 0, -8, 105, color, .22 + .6 * down + Math.sin(t * 2.4) * .06 * (1 - down), 46 + 26 * down);
  stamp(ctx, 'plateBase' + color, -72, -20, 144, 28, c => { // суконная подложка
    c.translate(72, 20); disc(c, 0, -4, 68, dark(color, .72), 11); disc(c, 0, -6, 66, dark(color, .5), 10);
    c.beginPath(); c.ellipse(0, -6, 61, 8, 0, 0, TAU); stitch(c, light(color, .4), 2, [6, 6]);
  });
  ctx.translate(0, -lift); ctx.scale(squash, 1);
  stamp(ctx, 'plateTop' + color, -60, -34, 120, 48, c => {
    c.translate(60, 34);
    c.fillStyle = hgrad(c, -54, 54, dark(color, .2), dark(color, .42), dark(color, .6)); c.beginPath(); c.ellipse(0, -6, 54, 13, 0, 0, Math.PI); c.lineTo(-54, -14); c.lineTo(54, -14); c.fill();
    disc(c, 0, -15, 54, light(color, .6), 14);
    disc(c, 0, -13.5, 53, color, 13);
    disc(c, 0, -12.5, 42, dark(color, .28), 9.5); disc(c, 0, -11.5, 41, light(color, .16), 8.8);
    for (const [a, b] of [[-11, -14.5], [11, -14.5], [-13, -8.5], [13, -8.5]]) disc(c, a, b, 5.5, dark(color, .75), 2.3);
    c.strokeStyle = CREAM; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-11, -14.5); c.lineTo(13, -8.5); c.moveTo(11, -14.5); c.lineTo(-13, -8.5); c.stroke();
  });
  if (down > .02) glow(ctx, 0, -14, 62, light(color, .5), .5 * down, 18);
  ctx.restore();
}

/* ---------- дверь-молния ---------- */
export function drawDoor(ctx, x, y, w, h, { t = 0, open = 0, color = CORAL, theme } = {}) {
  open = smooth(open);
  const th = themeOf(theme), roll = 22, cx = x + w / 2, seam = h - (h - roll) * open; // докуда ещё застёгнуто
  ctx.save();
  if (open < 1) glow(ctx, cx, y + seam / 2, w * 1.3, color, .16, seam * .62);
  const pic = picture(`door${w}|${h}|${color}|${theme}`, w, h, c => doorCloth(c, w, h, color, th));
  if (open < .995) {
    const k = pic.sh / h, len = Math.min(h - seam, 170) * (1 - open * .55); // полы расходятся под бегунком и прячутся в косяки
    if (len > 1) for (const s of [-1, 1]) {
      const edge = () => { ctx.moveTo(cx, y + seam - 6); ctx.bezierCurveTo(cx + s * w * .06, y + seam + len * .3, cx + s * w * .34, y + seam + len * .5, cx + s * w * .5, y + seam + len); };
      ctx.save(); ctx.beginPath(); edge(); ctx.lineTo(cx + s * w * .5, y + seam - 6); ctx.clip();
      const from = s < 0 ? 0 : w / 2 + 12; // сама ткань без дорожки зубчиков
      blitPart(ctx, pic, from * k, (seam - 6) * k, (w / 2 - 12) * k, (len + 6) * k, s < 0 ? x : cx, y + seam - 6, w / 2, len + 6); ctx.restore();
      ctx.lineWidth = 9; ctx.strokeStyle = dark(color, .55); ctx.beginPath(); edge(); ctx.stroke();
      ctx.lineWidth = 6; ctx.strokeStyle = light(th.metal, .3); ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
    }
    blitPart(ctx, pic, 0, 0, pic.sw, seam * k, x, y, w, seam);
  }
  // валик под притолокой: сюда всё и уезжает
  const fat = roll + 6 * open;
  blit(ctx, picture(`roll${w}|${color}`, w + 10, roll, c => { rr(c, 0, 0, w + 10, roll, 11); c.fillStyle = vgrad(c, 0, roll, light(color, .55), color, dark(color, .5)); c.fill(); }), x - 5, y - 2, w + 10, fat);
  const sy = y + Math.max(Math.min(seam, h - 32), roll) - 6, swing = Math.sin(t * 2 + x) * .06 + open * (1 - open) * Math.sin(t * 30) * .8;
  ctx.translate(cx, sy); ctx.scale(open > .99 ? .8 : 1, open > .99 ? .8 : 1);
  stamp(ctx, 'slider' + theme, -16, -30, 32, 34, c => {
    c.translate(16, 30); rr(c, -13, -26, 26, 27, 8); c.fillStyle = vgrad(c, -26, 2, '#fffaf0', th.metal, dark(th.metal, .45)); c.fill();
    rr(c, -5, -20, 10, 12, 5); c.fillStyle = dark(th.metal, .65); c.fill();
  });
  ctx.translate(0, -14); ctx.rotate(swing);
  stamp(ctx, 'pull' + color + theme, -14, -4, 28, 50, c => {
    c.translate(14, 4); c.strokeStyle = th.metal; c.lineWidth = 4; c.beginPath(); c.ellipse(0, 7, 5, 8, 0, 0, TAU); c.stroke();
    rr(c, -9, 14, 18, 30, 8); c.fillStyle = vgrad(c, 14, 44, CREAM, '#e2b98f'); c.fill(); disc(c, 0, 36, 3.5, dark(color, .4));
  });
  ctx.restore();
}
function doorCloth(c, w, h, color, th) {
  const m = w / 2;
  rr(c, 0, 0, w, h, [4, 4, 8, 8]); c.fillStyle = hgrad(c, 0, w, light(color, .25), color, dark(color, .3)); c.fill(); c.save(); c.clip();
  c.fillStyle = vgrad(c, 0, h, 'rgba(26,15,51,.3)', 'rgba(26,15,51,0)', 'rgba(26,15,51,.38)'); c.fillRect(0, 0, w, h);
  if (th.cloth === 'waffle') { // вафельное полотенце
    for (let yy = 0; yy < h; yy += 12) for (let xx = 0; xx < w; xx += 12) { c.fillStyle = 'rgba(255,246,224,.15)'; c.fillRect(xx, yy, 12, 2.6); c.fillRect(xx, yy, 2.6, 12); c.fillStyle = 'rgba(60,16,50,.12)'; c.fillRect(xx + 2.6, yy + 2.6, 9.4, 3); c.fillRect(xx + 2.6, yy + 2.6, 3, 9.4); }
    for (const yy of [h - 34, h - 22]) { c.fillStyle = 'rgba(255,246,224,.8)'; c.fillRect(0, yy, w, yy === h - 34 ? 7 : 3); }
  } else if (th.cloth === 'stars') { // ночное одеяло со звёздами
    c.fillStyle = vgrad(c, 0, h, 'rgba(60,40,190,.42)', 'rgba(60,40,190,.1)', 'rgba(40,20,150,.45)'); c.fillRect(0, 0, w, h);
    for (let i = 0, n = Math.round(w * h / 620); i < n; i++) { const px = 4 + hash(i, 1) * (w - 8), py = 6 + (i + hash(i, 2)) / n * (h - 12), r = 2.4 + hash(i, 3) * 4; starPath(c, px, py, r, .48, 5, hash(i, 4) * 6); c.fillStyle = i % 3 ? 'rgba(255,240,190,.85)' : light(color, .7); c.fill(); }
  } else { c.strokeStyle = 'rgba(255,246,224,.09)'; c.lineWidth = 2; c.beginPath(); for (let d = -h; d < w; d += 11) { c.moveTo(d, 0); c.lineTo(d + h, h); } c.stroke(); } // саржа
  c.fillStyle = dark(color, .6); c.fillRect(m - 11, 0, 22, h);
  for (let yy = 4, i = 0; yy < h; yy += 7, i++) { rr(c, i % 2 ? m - 1 : m - 9, yy, 10, 5, 2); c.fillStyle = i % 2 ? dark(th.metal, .18) : light(th.metal, .4); c.fill(); }
  c.fillStyle = 'rgba(255,246,224,.5)'; c.fillRect(0, 0, 3, h);
  c.restore();
  for (const s of [-1, 1]) { c.beginPath(); c.moveTo(m + s * 16, 6); c.lineTo(m + s * 16, h - 6); stitch(c, light(color, .65), 2, [7, 7]); }
}

/* ---------- мост-линейка ---------- */
export function drawBridge(ctx, x, y, w, { t = 0, open = 0, color = CORAL, theme } = {}) {
  open = smooth(open);
  const H = 24, out = w * open;
  ctx.save(); ctx.translate(x, y);
  if (open < 1) {
    ctx.globalAlpha = (1 - open) * (.6 + Math.sin(t * 2.2) * .12);
    rr(ctx, 2, 2, w - 4, H - 4, 7); ctx.fillStyle = rgba(color, .18); ctx.fill();
    ctx.strokeStyle = light(color, .35); ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.setLineDash([12, 11]); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  }
  if (out > 1) {
    shadow(ctx, out / 2, H + 7, out * .52, 13, .4);
    const pic = picture(`ruler${w}|${color}|${theme}`, w, H, c => ruler(c, w, H, color, theme)), k = pic.sw / w;
    blitPart(ctx, pic, pic.sw - out * k, 0, out * k, pic.sh, 0, 0, out, H); // выезжает концом вперёд
  }
  stamp(ctx, 'rulerCase' + color, -8, -5, 34, 36, c => { // обойма у стены
    rr(c, 0, 1, 30, 32, 8); c.fillStyle = vgrad(c, 0, 34, light(color, .55), color, dark(color, .5)); c.fill();
    disc(c, 15, 17, 6, dark(color, .55)); disc(c, 15, 16, 5, CREAM); c.strokeStyle = dark(color, .5); c.lineWidth = 2; c.beginPath(); c.moveTo(12, 18); c.lineTo(18, 14); c.stroke();
  });
  ctx.restore();
}
function ruler(c, w, H, color, theme) {
  if (theme === 'kitchen' || theme === 'dream') return (theme === 'dream' ? rail : wafer)(c, w, H, color);
  const wood = { bath: '#e4f1e8', balcony: '#e0ab6e', room: '#eab566' }[theme] ?? WOOD, ink = dark(wood, .72);
  rr(c, 0, 0, w, H, 6); c.fillStyle = vgrad(c, 0, H, light(wood, .4), wood, dark(wood, .32)); c.fill(); c.save(); c.clip();
  if (theme !== 'bath') grain(c, 0, 4, w, H, 'rgba(120,60,40,.3)', 3, 6);
  c.fillStyle = ink; for (let i = 1, d = 12; d < w - 26; d += 12, i++) c.fillRect(d - 1, 4, 2, i % 5 ? 6 : 11);
  c.font = '700 11px "Golos Text", sans-serif'; c.textAlign = 'center'; for (let d = 60, n = 1; d < w - 34; d += 60, n++) c.fillText(n, d + 9, 20);
  c.fillStyle = vgrad(c, 0, H, light(color, .4), color, dark(color, .3)); c.fillRect(w - 22, 0, 22, H);
  c.fillStyle = 'rgba(255,252,240,.9)'; c.fillRect(0, 0, w, 3);
  c.restore();
}

function plankEnd(c, w, H, color) { c.fillStyle = vgrad(c, 0, H, light(color, .4), color, dark(color, .3)); c.fillRect(w - 22, 0, 22, H); c.fillStyle = 'rgba(255,252,240,.9)'; c.fillRect(0, 0, w, 3); }
function wafer(c, w, H, color) { // вафля с начинкой
  rr(c, 0, 0, w, H, 6); c.fillStyle = vgrad(c, 0, H, '#ffdc93', '#eeb05c', '#b9713c'); c.fill(); c.save(); c.clip();
  for (const [yy, h] of [[7.5, 3], [15, 3]]) { c.fillStyle = '#7a3a24'; c.fillRect(0, yy + .8, w, h + .8); c.fillStyle = '#fff3d4'; c.fillRect(0, yy, w, h); }
  c.fillStyle = 'rgba(140,72,34,.5)'; for (let d = 8; d < w - 22; d += 13) { c.fillRect(d, 3, 2.4, 4.5); c.fillRect(d + 6, 11, 2.4, 4); c.fillRect(d, 18.5, 2.4, 5.5); }
  c.fillStyle = 'rgba(255,246,208,.7)'; for (let d = 10.4; d < w - 22; d += 13) { c.fillRect(d, 3, 1.4, 4.5); c.fillRect(d + 6, 11, 1.4, 4); }
  plankEnd(c, w, H, color); c.restore();
}
function rail(c, w, H, color) { // дощечка со светящимися звёздами
  rr(c, 0, 0, w, H, 6); c.fillStyle = vgrad(c, 0, H, '#c4b5ff', '#8470f0', '#4a35b8'); c.fill(); c.save(); c.clip(); grain(c, 0, 5, w, H, 'rgba(46,24,130,.35)', 5, 7);
  for (let i = 0, d = 18; d < w - 30; d += 26, i++) { const g = c.createRadialGradient(d, 13, 1, d, 13, 11); g.addColorStop(0, 'rgba(255,240,170,.75)'); g.addColorStop(1, 'rgba(255,240,170,0)'); disc(c, d, 13, 11, g); if (i % 3 === 2) disc(c, d, 13, 3, '#a9f3ff'); else { starPath(c, d, 13.4, 6.6, .5); c.fillStyle = i % 3 ? '#ffc6ec' : '#fff0b0'; c.fill(); } }
  plankEnd(c, w, H, color); c.restore();
}

/* ---------- катушка ---------- */
export function drawSpool(ctx, x, y, { t = 0, lit = false, half = false } = {}) {
  const state = lit ? 2 : half ? 1 : 0;
  ctx.save(); ctx.translate(x, y);
  shadow(ctx, 0, 0, 52, 10, .5);
  if (state) glow(ctx, 0, -46, state === 2 ? 165 : 90, state === 2 ? '#ffb347' : CORAL, state === 2 ? .62 + Math.sin(t * 2) * .06 : .34);
  if (state === 2) { // игла с вымпелом: видно издалека
    stamp(ctx, 'needle', -8, -158, 16, 80, c => {
      c.translate(8, 158); c.fillStyle = hgrad(c, -4, 4, '#ffffff', '#8fa0c4'); c.beginPath(); c.moveTo(-3, -80); c.lineTo(-4, -148); c.quadraticCurveTo(0, -160, 4, -148); c.lineTo(3, -80); c.fill();
      rr(c, -1.4, -151, 2.8, 11, 1.4); c.fillStyle = '#46365f'; c.fill();
    });
    const f = i => Math.sin(t * 4 - i * 1.5) * 4 * i;
    ctx.fillStyle = MINT; ctx.beginPath(); ctx.moveTo(3, -143); ctx.quadraticCurveTo(22, -147 + f(1), 50, -128 + f(1.4)); ctx.quadraticCurveTo(24, -119 + f(1), 3, -109); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.moveTo(3, -143); ctx.quadraticCurveTo(22, -147 + f(1), 50, -128 + f(1.4)); ctx.quadraticCurveTo(22, -139 + f(1), 3, -137); ctx.fill();
  }
  stamp(ctx, 'spool' + state, -46, -96, 92, 100, c => spoolBody(c, state));
  if (state === 1) { // хвостик нитки ждёт второго
    ctx.strokeStyle = CORAL; ctx.lineWidth = 4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(25, -43); ctx.quadraticCurveTo(44, -48 + Math.sin(t * 3) * 3, 46, -30); ctx.quadraticCurveTo(47, -17, 55 + Math.sin(t * 3) * 3, -18); ctx.stroke();
  }
  if (state === 2) for (let i = 0; i < 5; i++) {
    const p = fract(t * .3 + i * .2), a = Math.sin(p * Math.PI);
    glow(ctx, Math.sin(i * 2.4 + p * 2) * 48, -30 - p * 120, 9, '#fff0b0', a);
  }
  ctx.restore();
}
function spoolBody(c, state) {
  c.translate(46, 96);
  const wood = state ? WOOD : '#b89a86';
  c.fillStyle = hgrad(c, -17, 17, light(wood, .1), dark(wood, .25), dark(wood, .55)); c.fillRect(-17, -76, 34, 62);
  if (!state) { c.save(); c.beginPath(); c.rect(-17, -76, 34, 62); c.clip(); grain(c, -17, -74, 34, 60, 'rgba(60,30,50,.4)', 4, 9); c.restore(); }
  const wind = (top, bot, col) => {
    rr(c, -31, top, 62, bot - top, 9); c.fillStyle = hgrad(c, -31, 31, light(col, .45), col, dark(col, .45)); c.fill();
    c.save(); c.clip(); c.lineWidth = 1.8;
    for (let yy = top + 5; yy < bot + 6; yy += 5) { c.strokeStyle = dark(col, .4); c.globalAlpha = .55; c.beginPath(); c.moveTo(-32, yy + 1); c.quadraticCurveTo(0, yy + 6, 32, yy - 3); c.stroke(); c.strokeStyle = hgrad(c, -31, 24, light(col, .75), rgba(col, 0)); c.beginPath(); c.moveTo(-32, yy - 1); c.quadraticCurveTo(0, yy + 4, 32, yy - 5); c.stroke(); }
    c.restore();
  };
  if (state === 2) wind(-76, -44, MINT);
  if (state) wind(-45, -14, CORAL);
  for (const [top, h] of [[-90, 16], [-17, 17]]) {
    rr(c, -41, top, 82, h, 7); c.fillStyle = hgrad(c, -41, 41, light(wood, .4), wood, dark(wood, .42)); c.fill();
    rr(c, -38, top, 76, 4, 2); c.fillStyle = light(wood, state ? .8 : .5); c.fill();
  }
  disc(c, 0, -89, 11, dark(wood, .6), 2.5);
}

/* ---------- золотая пуговица ---------- */
export function drawButton(ctx, x, y, { t = 0, taken = false } = {}) {
  ctx.save();
  if (taken) {
    ctx.translate(x, y);
    stamp(ctx, 'goldGone', -22, -22, 44, 44, c => {
      c.translate(22, 22); disc(c, 0, 0, 17, 'rgba(255,233,180,.1)'); c.beginPath(); c.arc(0, 0, 17, 0, TAU); stitch(c, 'rgba(255,233,180,.42)', 2.5, [5, 5.7]);
      for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) disc(c, a, b, 2.2, 'rgba(255,233,180,.35)');
    });
    ctx.restore(); return;
  }
  const ph = t * 2 + x * .013 + y * .007, turn = Math.sin(ph) * .95, kx = Math.cos(turn);
  ctx.translate(x, y + Math.sin(ph * .9) * 4);
  glow(ctx, 0, 0, 52, GOLD, .5);
  const edge = Math.sin(turn) * 7;
  ctx.fillStyle = '#b0672a'; ctx.beginPath(); ctx.ellipse(edge, 0, 20 * kx, 20, 0, 0, TAU); ctx.fill();
  ctx.save(); ctx.scale(kx, 1);
  stamp(ctx, 'gold', -21, -21, 42, 42, c => {
    c.translate(21, 21); disc(c, 0, 0, 20, vgrad(c, -20, 20, '#fff6c4', '#ffcf4a', '#e8932e'));
    disc(c, 0, 0, 14.5, vgrad(c, -14, 14, '#d9832c', '#ffd867')); disc(c, 0, 1, 13.5, vgrad(c, -13, 14, '#ffbe3d', '#ffdf79'));
    for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) disc(c, a, b, 3.1, '#8b4524');
  });
  ctx.restore();
  const g = fract(t * .45 + hash(x, y)); // редкий блик
  if (g < .22) {
    const a = Math.sin(g / .22 * Math.PI), r = 13 * a; ctx.translate(-9 * kx, -11); ctx.fillStyle = '#fffbe6'; ctx.beginPath();
    for (let i = 0; i < 8; i++) { const q = i * TAU / 8, R = i % 2 ? r * .2 : r; ctx.lineTo(Math.cos(q) * R, Math.sin(q) * R); } ctx.fill();
  }
  ctx.restore();
}

/* ---------- булавки ---------- */
export function drawPins(ctx, x, y, w, { t = 0 } = {}) {
  const n = Math.max(2, Math.round(w / 20)), step = w / n;
  ctx.save(); ctx.translate(x, y);
  glow(ctx, w / 2, -12, w * .62, '#ff4d5e', .3, 40);
  stamp(ctx, 'pins' + w, 0, -46, w, 50, c => {
    c.translate(0, 46);
    const colors = ['#ff5f63', '#ffd05c', '#59d7ff', '#ff8fc0', '#9df07e'];
    rr(c, 1, -11, w - 2, 14, [8, 8, 3, 3]); c.fillStyle = vgrad(c, -11, 3, '#c23a55', '#5f1638'); c.fill(); // игольница
    c.beginPath(); c.moveTo(7, -4); c.lineTo(w - 7, -4); stitch(c, 'rgba(255,214,200,.5)', 1.6, [5, 6]);
    for (let i = 0; i < n; i++) {
      const px = step * (i + .5), lean = (hash(i, 5) - .5) * 7, top = -40 + (i % 2) * 5;
      c.fillStyle = hgrad(c, px - 4, px + 4, '#ffffff', '#e6eefc', '#8e9dc4'); c.beginPath(); c.moveTo(px - 4, -10); c.lineTo(px + lean, top); c.lineTo(px + 4, -10); c.fill();
      disc(c, px, -10, 7, dark(colors[i % 5], .35)); disc(c, px - .5, -11, 6.3, colors[i % 5]); disc(c, px - 2.5, -13, 2, 'rgba(255,255,255,.85)');
    }
  });
  const i = Math.floor(t * 1.6) % n, a = Math.sin(fract(t * 1.6) * Math.PI); // блик бежит по остриям
  glow(ctx, step * (i + .5) + (hash(i, 5) - .5) * 7, -38 + (i % 2) * 5, 13, '#ffffff', a);
  ctx.restore();
}

/* ---------- ветер ---------- */
export function drawWind(ctx, x, y, w, h, { t = 0, dir = 'right', theme } = {}) {
  const air = themeOf(theme).air, up = dir === 'up', L = up ? h : w, C = up ? w : h;
  ctx.save();
  if (up) { ctx.translate(x, y + h); ctx.rotate(-Math.PI / 2); } else if (dir === 'left') { ctx.translate(x + w, y); ctx.scale(-1, 1); } else ctx.translate(x, y);
  // дальше всегда дует вдоль +x, поперёк 0..C
  blit(ctx, picture('windBed' + air, 64, 64, c => {
    c.fillStyle = hgrad(c, 0, 64, rgba(air, 0), rgba(air, .16), rgba(air, .16), rgba(air, .09), rgba(air, 0)); c.fillRect(0, 0, 64, 64);
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = vgrad(c, 0, 64, 'rgba(0,0,0,0)', '#000', '#000', '#000', 'rgba(0,0,0,0)'); c.fillRect(0, 0, 64, 64);
  }), 0, 0, L, C);
  const line = picture('windLine' + air, 220, 30, c => {
    c.strokeStyle = hgrad(c, 0, 220, rgba(air, 0), rgba(air, .6), light(air, .4)); c.lineCap = 'round'; c.lineWidth = 5.5;
    c.beginPath(); c.moveTo(4, 21); c.bezierCurveTo(70, 9, 130, 30, 196, 20); c.bezierCurveTo(214, 17, 216, 3, 204, 3.5); c.bezierCurveTo(195, 4, 195, 14, 203, 13); c.stroke();
  });
  const n = Math.round(clamp(C / 26, 2, 10)) + (L > 500 ? 3 : 0), len = Math.min(220, L * .6);
  for (let i = 0; i < n; i++) {
    const p = fract(t * (150 + hash(i, 2) * 110) / L + hash(i, 1)), v = (i + .5) / n * (C - 24) + Math.sin(t * 1.3 + i * 2) * 5;
    ctx.globalAlpha = Math.sin(p * Math.PI) * (.7 + .3 * hash(i, 3)); blit(ctx, line, p * (L - len), v - 3, len, 30);
  }
  const bits = themeOf(theme).bits, fluff = picture('fluff' + (bits ?? ''), 30, 30, c => {
    c.translate(15, 15);
    if (bits === 'steam') { for (const [a, b, r, k] of [[-5, 3, 9.5, .3], [5, 2, 9.5, .3], [0, -5, 9.5, .34], [0, 2, 11, .3]]) { const g = c.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, `rgba(255,250,238,${k * 1.7})`); g.addColorStop(1, 'rgba(255,250,238,0)'); disc(c, a, b, r, g); } return; } // клубок пара
    if (bits === 'spark') { const g = c.createRadialGradient(0, 0, 0, 0, 0, 14); g.addColorStop(0, 'rgba(150,226,255,.7)'); g.addColorStop(1, 'rgba(150,226,255,0)'); disc(c, 0, 0, 14, g); starPath(c, 0, 0, 9, .42, 4); c.fillStyle = '#ffffff'; c.fill(); return; } // звёздная пыль
    const g = c.createRadialGradient(0, 0, 1, 0, 0, 14); g.addColorStop(0, 'rgba(255,255,255,.75)'); g.addColorStop(.5, 'rgba(255,255,255,.28)'); g.addColorStop(1, 'rgba(255,255,255,0)'); disc(c, 0, 0, 14, g);
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 19; i++) { const a = i / 19 * TAU + hash(i) * .3, r = 8 + hash(i, 1) * 5; c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a + .25) * r * .6, Math.sin(a + .25) * r * .6, Math.cos(a) * r, Math.sin(a) * r); } c.stroke();
  });
  const m = Math.round(clamp(L * C / 22000, 3, 9));
  for (let i = 0; i < m; i++) {
    const p = fract(t * (90 + hash(i, 7) * 90) / L + hash(i, 6)), v = 14 + hash(i, 8) * (C - 28) + Math.sin(t * 2.2 + i * 1.7) * 11, s = 16 + hash(i, 9) * 14;
    ctx.globalAlpha = Math.min(1, Math.sin(p * Math.PI) * 1.8); blit(ctx, fluff, p * L - s / 2, v - s / 2, s, s);
  }
  ctx.restore();
}

/* ---------- ездящая полка ---------- */
export function drawMover(ctx, x, y, w, { t = 0, theme } = {}) {
  ctx.save(); ctx.translate(x, y);
  shadow(ctx, w / 2, 34, w * .5, 13, .4);
  if (theme === 'bath') {
    stamp(ctx, 'tray' + w, -14, -4, w + 28, 44, c => { // эмалевый поднос
      c.translate(14, 4); c.lineWidth = 7; c.strokeStyle = '#3aa79f';
      for (const s of [0, 1]) { c.beginPath(); c.ellipse(s ? w - 4 : 4, 14, 9, 6, 0, 0, TAU); c.stroke(); }
      c.beginPath(); c.moveTo(0, 5); c.lineTo(w, 5); c.quadraticCurveTo(w - 4, 26, w - 26, 26); c.lineTo(26, 26); c.quadraticCurveTo(4, 26, 0, 5); c.fillStyle = vgrad(c, 2, 26, '#f7fffa', '#bfe0d8', '#6fa9a8'); c.fill();
      for (let i = 0; i < w / 34; i++) { const px = 30 + i * 34; if (px < w - 24) { disc(c, px, 15, 4, '#ff8d7b'); disc(c, px + 11, 15, 2.5, '#43b9ab'); } }
      rr(c, -2, 0, w + 4, 8, 4); c.fillStyle = vgrad(c, 0, 8, '#ffffff', '#4cc0b1'); c.fill();
    });
    for (let i = 0; i < 3; i++) { // мыльные пузыри вместо мотора
      const p = fract(t * .5 + i / 3), px = w * (.25 + i * .25) + Math.sin(t * 2 + i * 2) * 5; ctx.globalAlpha = (1 - p) * .8; ctx.strokeStyle = '#d8fff4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, 32 + p * 26, 4 + i + p * 3, 0, TAU); ctx.stroke();
    }
  } else if (theme === 'balcony') {
    ctx.save(); ctx.translate(w / 2, -104); ctx.rotate(Math.sin(t * 1.7 + w) * .012); ctx.translate(-w / 2, 104);
    stamp(ctx, 'hanger' + w, -8, -132, w + 16, 136, c => {
      c.translate(8, 132); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = vgrad(c, -130, 0, '#fff3d6', '#c9a06a'); c.lineWidth = 6;
      c.beginPath(); c.moveTo(12, 8); c.lineTo(w / 2, -74); c.lineTo(w - 12, 8); c.moveTo(w / 2, -74); c.lineTo(w / 2, -90); c.bezierCurveTo(w / 2 + 3, -99, w / 2 + 15, -99, w / 2 + 15, -111); c.arc(w / 2, -111, 15, 0, Math.PI, true); c.stroke();
    });
    ctx.restore();
    stamp(ctx, 'hangerBar' + w, -2, -2, w + 4, 32, c => {
      c.translate(2, 2); rr(c, 0, 0, w, 26, 13); c.fillStyle = vgrad(c, 0, 26, '#f3c588', '#c07f4e', '#6d3b46'); c.fill(); c.save(); c.clip(); grain(c, 8, 7, w - 16, 18, 'rgba(90,40,50,.45)', 2, 6);
      c.fillStyle = '#8b7bf0'; c.fillRect(22, 0, 16, 26); c.fillRect(w - 38, 0, 16, 26); c.fillStyle = 'rgba(20,10,50,.25)'; c.fillRect(0, 17, w, 10); c.restore();
      rr(c, 8, 0, w - 16, 4, 2); c.fillStyle = '#ffeec6'; c.fill();
    });
  } else if (theme === 'kitchen') {
    for (let i = 0; i < 4; i++) { // держится на пару
      const p = fract(t * .75 + i / 4), px = w * (.2 + .2 * i) + Math.sin(t * 2 + i * 2) * 5, r = 12 + 16 * p; ctx.globalAlpha = Math.sin(p * Math.PI) * .7;
      blit(ctx, picture('moverSteam', 40, 40, c => { const g = c.createRadialGradient(20, 20, 0, 20, 20, 20); g.addColorStop(0, 'rgba(255,248,232,.62)'); g.addColorStop(.55, 'rgba(255,248,232,.42)'); g.addColorStop(1, 'rgba(255,248,232,0)'); c.fillStyle = g; c.fillRect(0, 0, 40, 40); }), px - r, 26 + p * 28 - r * .5, r * 2, r * 2);
    } ctx.globalAlpha = 1;
    stamp(ctx, 'pan' + w, -18, -4, w + 36, 36, c => { // медная жаровня
      c.translate(18, 4); const cu = '#ec9258';
      for (const s of [0, 1]) { c.lineWidth = 7; c.strokeStyle = dark(cu, .45); c.beginPath(); c.ellipse(s ? w + 3 : -3, 11, 9, 6, 0, 0, TAU); c.stroke(); c.lineWidth = 4; c.strokeStyle = light(cu, .35); c.beginPath(); c.ellipse(s ? w + 3 : -3, 10.4, 9, 6, 0, 0, TAU); c.stroke(); }
      const body = () => { c.beginPath(); c.moveTo(1, 3); c.lineTo(w - 1, 3); c.lineTo(w - 6, 18); c.quadraticCurveTo(w - 9, 26, w - 20, 26); c.lineTo(20, 26); c.quadraticCurveTo(9, 26, 6, 18); c.closePath(); };
      body(); c.fillStyle = vgrad(c, 2, 26, dark(cu, .28), light(cu, .28), cu, dark(cu, .5)); c.fill(); c.save(); body(); c.clip(); c.fillStyle = hgrad(c, 0, w, 'rgba(255,240,210,0)', 'rgba(255,240,210,.5)', 'rgba(255,240,210,0)', 'rgba(255,240,210,.12)', 'rgba(70,10,40,.3)'); c.fillRect(0, 2, w, 26);
      for (let i = 0; i < w * .28; i++) disc(c, hash(i, 1) * w, 11 + hash(i, 2) * 14, 2.2, i % 2 ? 'rgba(255,232,196,.28)' : 'rgba(110,40,40,.2)', 1.5); c.restore(); // следы чеканки
      for (const s of [14, w - 14]) { disc(c, s, 14, 3, dark(cu, .6)); disc(c, s - .5, 13.3, 2.1, '#fff1d6'); }
      rr(c, -2, 0, w + 4, 8, 4); c.fillStyle = vgrad(c, 0, 8, '#fff4dc', light(cu, .3), dark(cu, .1)); c.fill(); rr(c, 4, .6, w - 8, 2.2, 1.1); c.fillStyle = '#fffaf0'; c.fill();
    });
  } else if (theme === 'dream') {
    ctx.save(); ctx.translate(w / 2, -112); ctx.rotate(Math.sin(t * 1.5 + w) * .014); ctx.translate(-w / 2, 112);
    stamp(ctx, 'mobile' + w, -4, -190, w + 8, 196, c => { // мобиль: две ленты к колечку
      c.translate(4, 190); c.lineWidth = 3; c.lineCap = 'round'; c.strokeStyle = vgrad(c, -110, 6, '#fff3c4', '#bfaeff'); c.beginPath(); c.moveTo(14, 6); c.lineTo(w / 2, -92); c.lineTo(w - 14, 6); c.stroke();
      c.strokeStyle = vgrad(c, -188, -112, 'rgba(255,243,196,0)', 'rgba(255,243,196,.9)'); c.beginPath(); c.moveTo(w / 2, -188); c.lineTo(w / 2, -110); c.stroke();
      c.lineWidth = 5; c.strokeStyle = '#ffd27a'; c.beginPath(); c.arc(w / 2, -100, 9, 0, TAU); c.stroke(); starPath(c, w / 2, -100, 8, .5); c.fillStyle = '#fff3bf'; c.fill();
    });
    ctx.restore();
    const toys = Math.max(2, Math.round(w / 60)); // под полкой качаются звёзды и луны
    for (let i = 0; i < toys; i++) {
      const px = w * (i + .5) / toys, l = 13 + (i % 2) * 9, col = ['#ffe08a', '#ff9ad4', '#8feaff'][i % 3]; ctx.save(); ctx.translate(px, 24); ctx.rotate(Math.sin(t * 2.1 + i * 1.7) * .16);
      glow(ctx, 0, l + 8, 24, col, .5); stamp(ctx, 'mobToy' + i % 3 + i % 2, -13, 0, 26, 38, c => { c.translate(13, 0); c.strokeStyle = '#cfc4ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, l); c.stroke(); c.fillStyle = vgrad(c, l - 2, l + 18, light(col, .7), col); if (i % 3 === 1) { c.beginPath(); c.arc(0, l + 8, 9, -1.9, 1.9, true); c.arc(4.5, l + 8, 7.6, 1.75, -1.75); c.fill(); } else { starPath(c, 0, l + 8, 10, .5); c.fill(); } });
      ctx.restore();
    }
    stamp(ctx, 'mobBar' + w, -2, -2, w + 4, 32, c => {
      c.translate(2, 2); rr(c, 0, 0, w, 26, 13); c.fillStyle = vgrad(c, 0, 26, '#d3c6ff', '#8b76f2', '#46329f'); c.fill(); c.save(); c.clip(); grain(c, 8, 7, w - 16, 18, 'rgba(50,24,130,.32)', 2, 6);
      for (const [px, col] of [[20, '#ff8fcf'], [30, '#8feaff'], [w - 26, '#8feaff'], [w - 36, '#ff8fcf']]) { c.fillStyle = col; c.fillRect(px, 0, 6, 26); } c.fillStyle = 'rgba(30,10,90,.24)'; c.fillRect(0, 18, w, 10); c.restore();
      rr(c, 8, 0, w - 16, 4, 2); c.fillStyle = '#fbf6ff'; c.fill();
    });
  } else {
    stamp(ctx, 'book' + w, -4, -2, w + 8, 66, c => { // лежащая книга
      c.translate(4, 2); c.fillStyle = '#ffb84d'; c.beginPath(); c.moveTo(w - 46, 20); c.lineTo(w - 32, 20); c.lineTo(w - 32, 58); c.lineTo(w - 39, 50); c.lineTo(w - 46, 58); c.fill(); // закладка
      rr(c, 8, 5, w - 14, 16, 3); c.fillStyle = vgrad(c, 5, 21, '#c7a588', '#fbe8c8', '#dfba94'); c.fill();
      c.fillStyle = 'rgba(130,80,70,.45)'; for (const d of [9.5, 13, 16.5]) c.fillRect(12, d, w - 20, 1.2);
      rr(c, 0, 19, w, 7, 3.5); c.fillStyle = '#7d2644'; c.fill();
      c.beginPath(); c.roundRect(0, 0, 20, 26, [9, 0, 0, 9]); c.fillStyle = hgrad(c, 0, 20, '#ee6b71', '#9c2f4e'); c.fill(); c.fillStyle = GOLD; c.fillRect(7, 1, 3, 24); c.fillRect(13, 1, 2, 24);
      rr(c, 0, 0, w, 8, 4); c.fillStyle = vgrad(c, 0, 8, '#ffb09a', '#d64c5e'); c.fill();
    });
  }
  ctx.restore();
}

/* ---------- робот-пылесос ---------- */
export function drawRobot(ctx, x, y, w, h, { t = 0, dir = 1, angry = 0 } = {}) {
  angry = clamp(+angry); const s = dir === 'left' || dir < 0 ? -1 : 1;
  ctx.save(); ctx.translate(x + w / 2, y);
  shadow(ctx, 0, h + 1, w * .58, 9, .6);
  ctx.scale(s * w / 150, h / 48); // дальше едет вправо, 150×48
  glow(ctx, 48, 28, 70, angry > .5 ? '#ff4438' : '#ffb45e', .25 + .4 * angry);
  const spin = t * (9 + 9 * angry);
  for (const bx of [-58, 60]) { // щётки
    // 13 одинаковых пучков: хватает восьми кадров на один шаг
    const f = Math.floor(fract(spin * (bx < 0 ? -1 : 1) / TAU * 13) * 8);
    stamp(ctx, 'brush' + f, bx - 26, 34, 52, 18, c => {
      c.translate(26, 5); c.lineCap = 'round'; c.lineWidth = 3;
      for (const front of [0, 1]) {
        c.strokeStyle = front ? '#ffd98a' : '#a8703f'; c.beginPath();
        for (let i = 0; i < 13; i++) { const a = (i + f / 8) * TAU / 13, cy = Math.sin(a); if (cy > 0 === !!front) { c.moveTo(Math.cos(a) * 5, 0); c.quadraticCurveTo(Math.cos(a) * 17, 1 + cy * 2, Math.cos(a) * 22, 6 + cy * 3); } } c.stroke();
      }
    });
  }
  stamp(ctx, 'robot', -78, -2, 156, 52, c => {
    c.translate(78, 2);
    c.beginPath(); c.roundRect(-70, 6, 140, 38, [8, 8, 16, 16]); c.fillStyle = vgrad(c, 6, 44, '#7d6fb8', '#4c3f80', '#281f4d'); c.fill();
    rr(c, -73, 31, 146, 9, 4.5); c.fillStyle = vgrad(c, 31, 40, '#ff9b84', '#d8434f'); c.fill(); // бампер
    for (let i = 0; i < 4; i++) { rr(c, -58 + i * 11, 17, 5, 9, 2.5); c.fillStyle = '#231a45'; c.fill(); }
    rr(c, -75, 0, 150, 11, 5.5); c.fillStyle = vgrad(c, 0, 11, '#ffffff', '#ddd2f5', '#9c8cc9'); c.fill();
    disc(c, 0, 45, 5, '#1a1236'); disc(c, -30, 45, 5, '#1a1236');
  });
  disc(ctx, -8, 21, 4, angry > .5 ? '#ff5548' : '#7dffb0');
  // глаза бегают рывками, но без случайности: положение только от t
  const k = Math.floor(t * 1.4 + x * .001), go = smooth(fract(t * 1.4 + x * .001) * 5), look = a => (hash(k - 1, a) * (1 - go) + hash(k, a) * go) * 2 - 1;
  const lx = angry * 4 + look(1) * 4.5 * (1 - angry), ly = 1 + look(2) * 3 * (1 - angry), blink = fract(t * .23 + .4) > .97 && angry < .5 ? .12 : 1;
  for (const [ex, r] of [[23, 12.5], [51, 14.5]]) {
    const R = r + 3, squeeze = blink === 1 ? 1 : .3;
    blit(ctx, picture('robotEye', 36, 36, c => { disc(c, 18, 18, 17.4, '#231a45'); disc(c, 18, 18, 14.8, '#fffaf0'); }), ex - R, 20 - R * squeeze, R * 2, R * 2 * squeeze);
    if (blink === 1) {
      const px = ex + lx * r / 14, py = 20 + ly;
      const col = angry > .5 ? '#d5202f' : '#231a45', q = r * .52; blit(ctx, picture('robotPupil' + col, 16, 16, c => { disc(c, 8, 8, 8, col); disc(c, 5.6, 5, 2.5, '#fff'); }), px - q, py - q, q * 2, q * 2);
      if (angry > .01) { // веко сердится
        const a = Math.round(angry * 8) / 8, left = ex < 37;
        stamp(ctx, 'robotLid' + a + left, ex - R, 20 - R, R * 2, R * 2, c => {
          c.translate(R, R); c.beginPath(); c.arc(0, 0, r + 1, 0, TAU); c.clip(); c.fillStyle = '#4c3f80';
          const low = -r - 3 + a * r * .35, deep = -r - 3 + a * r * 1.35;
          c.beginPath(); c.moveTo(-r - 3, -r - 9); c.lineTo(r + 3, -r - 9); c.lineTo(r + 3, left ? deep : low); c.lineTo(-r - 3, left ? low : deep); c.fill();
        });
      }
    }
  }
  const bite = Math.round((Math.sin(t * (5 + 9 * angry)) * .5 + .5) * 8) / 2 + 5; // пасть с зубками
  stamp(ctx, 'bite' + bite, 18, 36, 48, 11, c => {
    rr(c, 0, 0, 48, bite + 2, 5); c.fillStyle = '#1a0d30'; c.fill();
    c.fillStyle = '#fff3d8'; c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(3 + i * 7, 0); c.lineTo(6.5 + i * 7, bite * .75); c.lineTo(10 + i * 7, 0); } c.fill();
  });
  for (let i = 0; i < 4; i++) { const p = fract(t * 1.1 + i / 4); const q = 2 + (1 - p) * 2; ctx.globalAlpha = Math.sin(p * Math.PI) * .7; blit(ctx, picture('crumb', 8, 8, c => disc(c, 4, 4, 4, '#ffe8c4')), 72 + (1 - p) * 42 - q, 42 - Math.sin(i * 3) * 6 * (1 - p) - q, q * 2, q * 2); }
  ctx.restore();
}

/* ---------- выход ---------- */
export function drawExit(ctx, x, y, { t = 0, ready = 0, theme, last = false } = {}) {
  ready = clamp(ready);
  const breath = Math.sin(t * 1.8) * .05;
  ctx.save(); ctx.translate(x, y);
  glow(ctx, 0, -90, 260 + 50 * ready, '#ffa545', .5 + breath + .2 * ready);
  if (last) drawer(ctx, t, ready); else door(ctx, t, ready, theme);
  for (let i = 0; i < 7; i++) { // золотые пылинки плывут на свет
    const p = fract(t * .16 + hash(i, 3)), a = Math.sin(p * Math.PI);
    glow(ctx, (hash(i, 1) - .5) * 230 * (1 - p * .6), -20 - hash(i, 2) * 130 - Math.sin(t + i) * 10, 9, '#fff0b8', a);
  }
  if (!last) stamp(ctx, 'exitSign', -44, -232, 88, 46, c => { rr(c, 2, 4, 84, 40, 14); c.fillStyle = '#b57f62'; c.fill(); rr(c, 2, 1, 84, 40, 14); c.fillStyle = '#4b2850'; c.fill(); rr(c, 14, 3, 60, 3, 1.5); c.fillStyle = 'rgba(255,230,190,.5)'; c.fill(); });
  for (const s of [0, 1]) { // нашивки: сколько носков дома
    const on = ready > s * .5 + .25, sx = -17 + s * 34, sy = last ? -163 : -211;
    if (on) glow(ctx, sx, sy, 34, GOLD, .7);
    stamp(ctx, 'mark' + on, sx - 18, sy - 18, 36, 36, c => { sockPath(c, 16, 18, 28); c.fillStyle = on ? '#ffe27a' : 'rgba(24,10,38,.8)'; c.fill(); if (!on) { c.strokeStyle = 'rgba(255,220,164,.75)'; c.lineWidth = 2; c.stroke(); } });
  }
  ctx.restore();
}
const arch = (c, l, r, top, bot) => { const R = (r - l) / 2; c.beginPath(); c.moveTo(l, bot); c.lineTo(l, top + R); c.arc(l + R, top + R, R, Math.PI, 0); c.lineTo(r, bot); c.closePath(); };
function door(ctx, t, ready, theme) {
  const col = { bath: '#4fb5ac', balcony: '#7d6be0', room: '#b8574f', kitchen: '#e9604f', dream: '#5661ee' }[theme] ?? '#b8574f', frame = { bath: '#eef8f1', balcony: '#e7c08a', room: '#dca063', kitchen: '#ec9a62', dream: '#c6b6ff' }[theme] ?? '#dca063';
  stamp(ctx, 'exitFrame' + theme, -90, -194, 180, 198, c => {
    c.translate(90, 194);
    arch(c, -80, 80, -190, 0); c.fillStyle = hgrad(c, -80, 80, light(frame, .35), frame, dark(frame, .35)); c.fill();
    c.beginPath(); c.arc(0, -110, 78, Math.PI * 1.02, Math.PI * 1.75); c.strokeStyle = '#fffbea'; c.lineWidth = 4; c.lineCap = 'round'; c.stroke();
    arch(c, -61, 61, -171, 0); c.fillStyle = vgrad(c, -171, 0, '#ffb347', '#ffdf7e', '#fffbe0'); c.fill(); c.save(); c.clip();
    const g = c.createRadialGradient(10, -30, 5, 10, -40, 120); g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.fillRect(-70, -180, 140, 180); c.restore();
    rr(c, -88, -9, 176, 11, 5); c.fillStyle = vgrad(c, -9, 2, '#fff3cf', dark(frame, .3)); c.fill();
  });
  if (theme === 'kitchen') stamp(ctx, 'exitRivets', -84, -190, 168, 190, c => { c.translate(84, 190); for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8; disc(c, Math.cos(a) * 70.5, -110 + Math.sin(a) * 70.5, 3.6, '#7a3628'); disc(c, Math.cos(a) * 70.5 - .6, -110.8 + Math.sin(a) * 70.5, 2.5, '#ffe7c8'); } for (const s of [-1, 1]) for (const yy of [-80, -50, -20]) { disc(c, s * 70.5, yy, 3.6, '#7a3628'); disc(c, s * 70.5 - .6, yy - .8, 2.5, '#ffe7c8'); } });
  if (theme === 'dream') for (let i = 0; i <= 8; i++) { const a = Math.PI + i * Math.PI / 8, lx = Math.cos(a) * 70.5, ly = -110 + Math.sin(a) * 70.5, col = ['#fff0a8', '#ff9ad4', '#8feaff'][i % 3]; glow(ctx, lx, ly, 20, col, .55 + .35 * Math.sin(t * 2.4 + i * 2)); stamp(ctx, 'exitBulb' + col, lx - 6, ly - 6, 12, 12, c => { disc(c, 6, 6, 5.6, dark(col, .4)); disc(c, 6, 5.6, 4.6, light(col, .55)); }); } // ночники по арке
  const k = .66 - .16 * ready - (ready > .9 ? .22 : 0) + Math.sin(t * 1.3) * .025; // створка в повороте
  ctx.save(); ctx.transform(k, .1 * (1 - k), 0, 1, -61 * (1 - k), 0);
  stamp(ctx, 'exitLeaf' + theme, -64, -174, 130, 178, c => {
    c.translate(64, 174); arch(c, -61, 61, -171, -3); c.fillStyle = hgrad(c, -61, 61, dark(col, .42), col, light(col, .2)); c.fill();
    arch(c, -44, 44, -154, -88); c.fillStyle = dark(col, .4); c.fill(); arch(c, -42, 44, -151, -88); c.fillStyle = theme === 'balcony' ? '#ffcf74' : light(col, .1); c.fill();
    if (theme === 'balcony') { c.fillStyle = col; c.fillRect(-3, -156, 6, 70); }
    if (theme === 'kitchen') { arch(c, -42, 44, -151, -88); c.fillStyle = vgrad(c, -151, -88, '#fff3c4', '#ffc35a'); c.fill(); c.save(); c.clip(); for (const s of [-1, 1]) { c.fillStyle = '#fff6e4'; c.beginPath(); c.moveTo(1, -156); c.quadraticCurveTo(s * 10, -108, s * 46, -98); c.lineTo(s * 60, -160); c.fill(); c.fillStyle = 'rgba(233,96,79,.75)'; for (let i = 0; i < 9; i++) disc(c, s * (12 + i % 3 * 12), -144 + Math.floor(i / 3) * 14 + i % 3 * 3, 2.8, c.fillStyle); } c.restore(); } // занавески в горох
    if (theme === 'dream') { arch(c, -42, 44, -151, -88); c.fillStyle = vgrad(c, -151, -88, '#2b2596', '#4a45d8'); c.fill(); const g = c.createRadialGradient(0, -116, 4, 0, -116, 34); g.addColorStop(0, 'rgba(255,240,170,.6)'); g.addColorStop(1, 'rgba(255,240,170,0)'); disc(c, 0, -116, 34, g); c.fillStyle = '#ffeaa0'; c.beginPath(); c.arc(0, -116, 19, -2.1, 1.5, true); c.arc(9, -119, 15.5, 1.75, -2.45); c.fill(); for (const [a, b, r] of [[22, -132, 6], [26, -104, 4], [-28, -104, 4]]) { starPath(c, a, b, r, .5); c.fill(); } } // окошко с месяцем
    rr(c, -44, -76, 88, 58, 9); c.fillStyle = dark(col, .4); c.fill(); rr(c, -42, -73, 86, 55, 9); c.fillStyle = light(col, .1); c.fill();
    c.fillStyle = '#ffe9b0'; c.fillRect(57, -112, 4, 108); disc(c, 46, -82, 8, '#8b4524'); disc(c, 45, -84, 7, GOLD);
  });
  ctx.restore();
  glow(ctx, 40, -6, 150, '#ffb04d', .55 + ready * .25, 26); // свет ложится на пол
}
function drawer(ctx, t, ready) {
  stamp(ctx, 'dresser', -112, -204, 224, 208, c => {
    c.translate(112, 204); const wood = '#a95f45';
    rr(c, -98, -196, 196, 194, 10); c.fillStyle = hgrad(c, -98, 98, light(wood, .18), wood, dark(wood, .4)); c.fill(); c.save(); c.clip(); grain(c, -98, -190, 196, 190, 'rgba(70,20,40,.25)', 8, 12); c.restore();
    rr(c, -108, -203, 216, 17, 8); c.fillStyle = vgrad(c, -203, -186, '#ffdca4', '#8a4238'); c.fill();
    rr(c, -86, -182, 172, 38, 9); c.fillStyle = dark(wood, .45); c.fill(); rr(c, -84, -180, 170, 35, 9); c.fillStyle = vgrad(c, -180, -145, light(wood, .3), wood); c.fill();
    for (const s of [-1, 1]) { disc(c, s * 60, -161, 8, '#6d3427'); disc(c, s * 60, -163, 7, GOLD); }
    rr(c, -88, -138, 176, 134, 9); c.fillStyle = vgrad(c, -138, -20, '#d9682f', '#ffb74d', '#fff3b8'); c.fill();
  });
  glow(ctx, 0, -66, 120, '#fff0b0', .55 + .3 * ready + Math.sin(t * 1.8) * .05, 74);
  stamp(ctx, 'nest', -90, -130, 180, 116, c => { // спят те, кто уже дома
    c.translate(90, 130);
    for (const [px, top, w, col, lean] of [[-54, -92, 40, '#ff8577', -.1], [54, -88, 40, '#62d3c2', .12], [-19, -108, 40, '#8f7cf0', -.03], [21, -98, 38, '#ffb547', .06]]) {
      c.save(); c.translate(px, -30); c.rotate(lean); c.translate(0, 30);
      rr(c, -w / 2, top, w, 90, [9, 9, 4, 4]); c.fillStyle = hgrad(c, -w / 2, w / 2, light(col, .3), col, dark(col, .3)); c.fill();
      rr(c, -w / 2 - 2, top, w + 4, 13, 6); c.fillStyle = '#fff4dc'; c.fill(); c.fillStyle = 'rgba(255,246,224,.55)'; c.fillRect(-w / 2, top + 17, w, 4);
      c.strokeStyle = '#3b2246'; c.lineWidth = 2.6; c.lineCap = 'round'; for (const e of [-8, 8]) { c.beginPath(); c.arc(e, top + 29, 4.5, .15, Math.PI - .15); c.stroke(); }
      c.restore();
    }
    rr(c, -80, -56, 160, 46, 22); c.fillStyle = vgrad(c, -56, -10, '#fffdf0', '#ffd9a0'); c.fill();
  });
  stamp(ctx, 'drawerFront', -108, -52, 216, 58, c => { // выдвинутый передок
    c.translate(108, 52); rr(c, -102, -48, 204, 50, 10); c.fillStyle = vgrad(c, -48, 2, '#f0a868', '#b86547', '#743546'); c.fill();
    rr(c, -98, -48, 196, 6, 3); c.fillStyle = '#ffeabb'; c.fill(); rr(c, -86, -34, 172, 27, 8); c.strokeStyle = 'rgba(90,30,40,.5)'; c.lineWidth = 3; c.stroke();
    disc(c, 0, -19, 13, '#6d3427'); disc(c, 0, -21, 11.5, GOLD); disc(c, -4, -25, 3.5, '#fff8d0');
  });
}

/* ---------- ярлычок ---------- */
const FONT = '700 30px "Golos Text", system-ui, sans-serif';
let fontReady = false, ruler2d;
export function drawTag(ctx, x, y, text, { t = 0, icon } = {}) {
  text = String(text ?? ''); fontReady ||= document.fonts?.check(FONT, 'Аб') ?? true;
  const lines = text ? text.split('\n') : [];
  const key = `tag${fontReady}|${icon ?? ''}|${text}`, ic = icon ? 52 : 0;
  let size = sizes.get(key);
  if (!size) {
    ruler2d ??= document.createElement('canvas').getContext('2d'); ruler2d.font = FONT;
    size = { w: Math.ceil(Math.max(0, ...lines.map(l => ruler2d.measureText(l).width))) + ic + (ic && lines.length ? 14 : 0) + 60, h: Math.max(ic, lines.length * 37) + 36 };
    if (sizes.size > 100) sizes.clear(); sizes.set(key, size);
  }
  const { w, h } = size;
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 1.1 + x * .01) * .008);
  shadow(ctx, 0, h * .5, w * .56, 24, .5);
  stamp(ctx, key, -w / 2 - 4, -h / 2 - 4, w + 8, h + 10, c => {
    c.translate(w / 2 + 4, h / 2 + 4);
    rr(c, -w / 2, -h / 2 + 5, w, h, 18); c.fillStyle = '#b57f62'; c.fill();
    rr(c, -w / 2, -h / 2, w, h, 18); c.fillStyle = vgrad(c, -h / 2, h / 2, '#fff8e6', '#f6dfbb'); c.fill();
    rr(c, -w / 2 + 9, -h / 2 + 9, w - 18, h - 18, 11); stitch(c, '#e2745f', 2.6, [9, 7]);
    c.fillStyle = '#3b2246'; c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
    const mid = ic ? (ic + 14) / 2 : 0; lines.forEach((l, i) => c.fillText(l, mid, (i - (lines.length - 1) / 2) * 37 + 2));
    if (ic) { c.translate(lines.length ? -w / 2 + 30 + ic / 2 : 0, 0); tagIcon(c, icon); }
  });
  ctx.restore();
}
const sizes = new Map();
// Значки ярлычка: left right up down jump grab pull hook two button; любой другой текст печатается как есть
function tagIcon(c, icon) {
  disc(c, 0, 0, 26, '#e2604f'); disc(c, 0, -1.5, 24.5, '#ff8270');
  c.strokeStyle = c.fillStyle = '#fffaf0'; c.lineWidth = 6; c.lineCap = c.lineJoin = 'round';
  const arrow = a => { c.save(); c.rotate(a); c.beginPath(); c.moveTo(-12, 0); c.lineTo(12, 0); c.moveTo(3, -9); c.lineTo(12, 0); c.lineTo(3, 9); c.stroke(); c.restore(); };
  const turn = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[icon];
  if (turn !== undefined) return arrow(turn);
  if (icon === 'jump') { c.translate(0, -5); arrow(-Math.PI / 2); c.beginPath(); c.moveTo(-10, 18); c.lineTo(10, 18); c.stroke(); }
  else if (icon === 'grab') { rr(c, -11, -3, 22, 17, 7); c.fill(); for (let i = 0; i < 4; i++) { rr(c, -11 + i * 5.7, -12 + (i === 0 || i === 3 ? 3 : 0), 4.8, 15, 2.4); c.fill(); } }
  else if (icon === 'pull') { c.lineWidth = 5; c.beginPath(); c.moveTo(-16, 0); c.bezierCurveTo(-6, -14, 6, 14, 16, 0); c.stroke(); disc(c, -16, 0, 5, '#fffaf0'); disc(c, 16, 0, 5, '#fffaf0'); }
  else if (icon === 'hook') { c.save(); c.scale(.36, .36); c.translate(0, -2); for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.beginPath(); c.moveTo(2, 46); c.lineTo(3, 0); c.lineTo(16, -46); c.lineTo(36, -46); c.lineTo(20, 46); c.fill(); c.restore(); } disc(c, 0, -2, 17, '#ff8270'); disc(c, 0, -2, 10, '#fffaf0'); c.restore(); }
  else if (icon === 'two') { sockPath(c, -9, 0, 25); c.fill(); sockPath(c, 8, 0, 25); c.fill(); }
  else if (icon === 'button') { disc(c, 0, 0, 15, '#fffaf0'); for (const [a, b] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) disc(c, a, b, 2.6, '#e2604f'); }
  else { c.font = '800 28px "Golos Text", system-ui, sans-serif'; c.fillText(icon, 0, 1); }
}
