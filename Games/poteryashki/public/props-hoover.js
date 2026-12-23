// Большой пылесос из погони. Всё рисуется левее x: край пасти и край пыли касаются x и никогда его не переходят
import { TAU, clamp, fract, hash, light, dark, rgba, stamp, picture, blit, glow, rr, vgrad, hgrad, disc, stitch, grain, sockPath } from './props-kit.js';

const RED = '#d93f4c', TILE = 640, DUST = 320;
// Пасть в своих единицах: x от -350 до 0, y от -505 до -22
const M = { l: -350, r: 0, t: -505, b: -22, rim: 34 };

export function drawHoover(ctx, x, y, h, { t = 0, near = 0, mouth = 1 } = {}) {
  near = clamp(near); mouth = clamp(mouth);
  const s = h / 800, j = 1.5 + near * 3;
  const dx = -(1 + Math.sin(t * 47)) * j * .5, dy = Math.sin(t * 39 + 1) * j * .5; // дрожит только назад, край честный
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const top = -1700, bottom = 700;

  ctx.fillStyle = '#1d1029'; ctx.fillRect(-4000, top, 4000 - 30, bottom - top); ctx.fillStyle = '#6e4a5c'; ctx.fillRect(-32, top, 26, bottom - top);
  const tile = picture('hooverDust', DUST, TILE, dustTile, 1.5), run = fract(t * .09) * TILE;
  for (let yy = top - run; yy < bottom; yy += TILE) blit(ctx, tile, -DUST, yy, DUST, TILE + .7);
  glow(ctx, -190, -300, 520, '#ff7a3a', .26 + .2 * near, 640);

  ctx.save(); ctx.translate(dx, dy);
  hose(ctx, t);
  bag(ctx, t);
  stamp(ctx, 'hooverBody', -1010, -810, 1010, 820, body);
  wheel(ctx, -640, -128, 126, t * 3.2);
  maw(ctx, t, near, mouth);
  face(ctx, t, near);
  ctx.restore();

  // граница: тонкий свет ровно по x
  ctx.fillStyle = `rgba(255,214,150,${.5 + .35 * near})`; ctx.fillRect(-3, -455, 3, 383);
  suction(ctx, t, near, mouth);
  ctx.restore();
}

function dustTile(c) {
  c.fillStyle = hgrad(c, 0, DUST, '#1d1029', '#2d1a38', '#4a2d47'); c.fillRect(0, 0, DUST - 34, TILE);
  const puff = (px, py, r, col, hi, n) => { // клок пыли: войлочный ком из спутанных ворсинок
    for (const o of [-TILE, 0, TILE]) {
      const g = c.createRadialGradient(px + r * .1, py + o - r * .3, r * .05, px, py + o, r); g.addColorStop(0, hi); g.addColorStop(1, col); disc(c, px, py + o, r, g);
      c.lineCap = 'round'; c.lineWidth = 2;
      for (let i = 0; i < 46; i++) {
        const a = hash(i, n) * TAU, k = Math.sqrt(hash(n, i)) * r * 1.04, l = 7 + hash(i, n + 7) * 12, b = a + 1.2 + hash(i, n + 3), x = px + Math.cos(a) * k, y = py + o + Math.sin(a) * k;
        if (x + l > DUST - 1) continue;
        c.strokeStyle = i % 3 ? rgba(light(hi, .12), .5) : rgba(dark(col, .3), .5); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(b) * l, y + Math.sin(b) * l, x + Math.cos(b + 1) * l, y + Math.sin(b + 1) * l); c.stroke();
      }
    }
  };
  for (let i = 0; i < 26; i++) puff(85 + hash(i, 1) * 125, hash(i, 2) * TILE, 38 + hash(i, 3) * 34, '#2a1a37', '#36233f', i);
  for (let i = 0; i < 20; i++) { const r = 40 + hash(i, 4) * 26; puff(DUST - r - 40 - hash(i, 9) * 26, i * 32 + 9, r, '#432b45', '#553a50', i + 30); }
  for (let i = 0; i < 24; i++) { const j = i * 7 % 20, r = 34 + hash(j, 5) * 22; puff(DUST - r, j * 32, r, '#664456', '#7f5a68', j + 60); }
  const cols = ['#ffce5c', '#62d3c2', '#ff8577', '#f3e3cf', '#9d8bf5'];
  for (let i = 0; i < 34; i++) { // сор, застрявший в пыли
    const px = 60 + hash(i, 6) * 225, py = 14 + hash(i, 7) * (TILE - 28); c.save(); c.translate(px, py); c.rotate(hash(i, 8) * 6); c.globalAlpha = .75;
    if (i % 3) { c.strokeStyle = cols[i % 5]; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-9, 0); c.quadraticCurveTo(-2, -9, 2, 0); c.quadraticCurveTo(6, 8, 11, 1); c.stroke(); } else { rr(c, -4, -3, 8, 6, 2); c.fillStyle = cols[i % 5]; c.fill(); }
    c.restore();
  }
}

function hose(ctx, t) {
  const pts = [], n = 25;
  for (let i = 0; i <= n; i++) { const p = i / n; pts.push([-430 - p * 560 + Math.sin(p * 9 + t * 1.6) * 10 * p, -745 - Math.sin(p * Math.PI) * 250 + Math.sin(p * 12 - t * 5) * 9 * Math.sin(p * Math.PI)]); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const [w, col, off] of [[92, '#1a0e2a', 0], [82, '#54457f', 0], [44, '#7a68ad', -12], [12, '#b7a5dd', -26]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([a, b], i) => ctx[i ? 'lineTo' : 'moveTo'](a, b + off)); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(26,14,42,.55)'; ctx.lineWidth = 6; ctx.beginPath(); // рёбра
  for (let i = 1; i < n; i++) { const [a, b] = pts[i], [c, d] = pts[i + 1], [e, f] = pts[i - 1], l = Math.hypot(c - e, d - f), nx = -(d - f) / l * 41, ny = (c - e) / l * 41; ctx.moveTo(a - nx, b - ny); ctx.lineTo(a + nx, b + ny); }
  ctx.stroke();
}

function bag(ctx, t) { // мешок дышит, внутри угадываются пропавшие носки
  const b = 1 + Math.sin(t * 3.1) * .035;
  ctx.save(); ctx.translate(-800, -470); ctx.scale(b, 2 - b);
  stamp(ctx, 'hooverBag', -230, -270, 460, 520, c => {
    c.translate(230, 270); const path = () => { c.beginPath(); c.moveTo(-60, -240); c.bezierCurveTo(-260, -200, -260, 220, -40, 235); c.bezierCurveTo(210, 250, 260, -200, 60, -240); c.closePath(); };
    path(); c.fillStyle = hgrad(c, -220, 220, '#3e2c5c', '#7a5d92', '#59406f'); c.fill(); c.save(); path(); c.clip();
    for (const [px, py, r, z] of [[-60, -60, .4, 150], [80, 60, -.5, 170], [-90, 130, .9, 130]]) { c.save(); c.translate(px, py); c.rotate(r); sockPath(c, 0, 0, z); c.fillStyle = 'rgba(200,170,220,.24)'; c.fill(); c.translate(6, 8); sockPath(c, 0, 0, z); c.fillStyle = 'rgba(40,20,60,.22)'; c.fill(); c.restore(); }
    c.restore(); rr(c, 40, -140, 92, 84, 10); c.fillStyle = '#e0935a'; c.fill(); rr(c, 47, -133, 78, 70, 7); stitch(c, '#ffe6b8', 4, [11, 9]);
  });
  ctx.restore();
}

function body(c) {
  c.translate(1010, 810);
  const shell = () => { c.beginPath(); c.moveTo(-960, -20); c.lineTo(-960, -240); c.bezierCurveTo(-930, -420, -760, -420, -690, -540); c.bezierCurveTo(-620, -740, -500, -795, -330, -795); c.lineTo(-150, -795); c.bezierCurveTo(-50, -795, -8, -740, -8, -640); c.lineTo(-8, -70); c.quadraticCurveTo(-8, -20, -60, -20); c.closePath(); };
  shell(); c.fillStyle = vgrad(c, -795, -20, '#ff7d6c', RED, '#a02548', '#5b1540'); c.fill();
  c.save(); shell(); c.clip();
  c.fillStyle = hgrad(c, -960, 0, 'rgba(30,10,50,.65)', 'rgba(30,10,50,.15)', 'rgba(30,10,50,0)'); c.fillRect(-960, -800, 960, 800);
  c.fillStyle = 'rgba(255,236,205,.92)'; c.beginPath(); c.moveTo(-960, -190); c.bezierCurveTo(-700, -250, -520, -330, -420, -800); c.lineTo(-385, -800); c.bezierCurveTo(-480, -300, -680, -200, -960, -145); c.fill(); // гоночная полоса
  c.strokeStyle = 'rgba(255,240,215,.85)'; c.lineWidth = 12; c.lineCap = 'round'; c.beginPath(); c.moveTo(-600, -690); c.bezierCurveTo(-540, -755, -460, -780, -330, -781); c.lineTo(-170, -781); c.stroke();
  c.fillStyle = 'rgba(30,10,50,.35)'; c.fillRect(-960, -60, 960, 60);
  c.restore();
  for (let i = 0; i < 5; i++) { rr(c, -560 + i * 12, -470 + i * 40, 120 - i * 10, 17, 8); c.fillStyle = '#4a1238'; c.fill(); } // жабры
  for (const [px, py, r] of [[-470, -210, .2], [-420, -640, -.3]]) { c.save(); c.translate(px, py); c.rotate(r); rr(c, -34, -13, 68, 26, 11); c.fillStyle = '#f0c9a0'; c.fill(); rr(c, -11, -10, 22, 20, 4); c.fillStyle = '#d39d74'; c.fill(); c.restore(); } // пластыри
}

function wheel(ctx, x, y, r, a) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  stamp(ctx, 'hooverWheel', -r - 4, -r - 4, r * 2 + 8, r * 2 + 8, c => {
    c.translate(r + 4, r + 4); disc(c, 0, 0, r, '#1a0f2e'); disc(c, 0, 0, r * .84, '#3a2c5c'); disc(c, 0, 0, r * .6, '#ffd9a0'); disc(c, 0, 0, r * .5, '#a3324c');
    c.strokeStyle = '#ffd9a0'; c.lineWidth = 14; for (let i = 0; i < 5; i++) { const q = i / 5 * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(q) * r * .55, Math.sin(q) * r * .55); c.stroke(); }
    disc(c, 0, 0, 20, '#ffcc4d'); c.strokeStyle = '#5a4a80'; c.lineWidth = 9; for (let i = 0; i < 16; i++) { const q = i / 16 * TAU; c.beginPath(); c.moveTo(Math.cos(q) * r * .88, Math.sin(q) * r * .88); c.lineTo(Math.cos(q) * r * .97, Math.sin(q) * r * .97); c.stroke(); }
  });
  ctx.restore();
}

const hole = c => { c.beginPath(); c.roundRect(M.l + M.rim, M.t + M.rim, M.r - M.l - M.rim * 2 + 14, M.b - M.t - M.rim * 2, [130, 70, 70, 130]); };
function maw(ctx, t, near, mouth) {
  const cx = -175, cy = -262;
  ctx.save(); hole(ctx); ctx.clip();
  stamp(ctx, 'hooverThroat', -330, -490, 330, 460, c => {
    c.translate(330, 490); const g = c.createRadialGradient(cx, cy, 10, cx, cy, 255);
    for (const [p, q] of [[0, '#fffbd0'], [.14, '#ffd45e'], [.36, '#ff7a35'], [.66, '#a3204f'], [1, '#33103f']]) g.addColorStop(p, q);
    c.fillStyle = g; c.fillRect(-330, -490, 330, 460);
  });
  const swirl = picture('hooverSwirl', 520, 520, c => {
    c.translate(260, 260);
    for (let i = 0; i < 6; i++) { c.save(); c.rotate(i / 6 * TAU); c.fillStyle = i % 2 ? 'rgba(255,226,140,.34)' : 'rgba(70,10,70,.42)'; c.beginPath(); c.moveTo(12, 0); c.bezierCurveTo(70, 26, 150, 10, 236, -118); c.lineTo(258, -40); c.bezierCurveTo(170, 60, 80, 62, 8, 16); c.fill(); c.restore(); }
  }, 1);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(.82, 1.12); ctx.rotate(t * 2.4); blit(ctx, swirl, -260, -260, 520, 520); ctx.restore();
  glow(ctx, cx, cy, 130 + 20 * near + Math.sin(t * 11) * 6, '#ffe9a0', .75);
  // ковровый язык
  const lick = Math.sin(t * 4.5) * 9;
  const tongue = () => { ctx.beginPath(); ctx.moveTo(-262, -150); ctx.bezierCurveTo(-215, -205, -150, -190, -120, -140); ctx.bezierCurveTo(-95, -108 + lick, -70, -112 + lick, -30, -106 + lick); ctx.lineTo(-24, -40 + lick); ctx.bezierCurveTo(-120, -20, -300, -30, -262, -150); };
  tongue(); ctx.fillStyle = '#c23a62'; ctx.fill();
  ctx.save(); ctx.clip(); ctx.lineWidth = 11; for (const [i, col] of ['#ffce7a', '#7c1d47', '#62d3c2'].entries()) { ctx.strokeStyle = col; ctx.beginPath(); ctx.moveTo(-250 + i * 40, -205 + i * 8); ctx.bezierCurveTo(-190 + i * 26, -120 + i * 6, -150 + i * 10, -58 - i * 16 + lick, -20, -56 - i * 17 + lick); ctx.stroke(); } ctx.restore();
  ctx.strokeStyle = '#ffdca0'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 6; i++) { ctx.moveTo(-28, -101 + i * 11 + lick); ctx.lineTo(-15 + Math.sin(t * 9 + i) * 2, -100 + i * 11 + lick); } ctx.stroke();
  // зубы-щетина
  const shut = (1 - mouth) * 120 + Math.max(0, Math.sin(t * 7)) * 14 * mouth;
  for (const d of [1, -1]) {
    const base = d > 0 ? M.t + 28 + shut : M.b - 28 - shut;
    if (shut > 1) { ctx.fillStyle = '#4a1238'; ctx.fillRect(-330, d > 0 ? M.t : base, 344, shut + 30); }
    ctx.fillStyle = '#ffeccb'; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = -322 + i * 54, l = (62 + (i % 2) * 22) * (d > 0 ? 1 : .7); ctx.moveTo(a, base); ctx.quadraticCurveTo(a + 14, base + d * l * .7, a + 27, base + d * l); ctx.quadraticCurveTo(a + 42, base + d * l * .6, a + 54, base); } ctx.fill();
    ctx.fillStyle = 'rgba(150,60,80,.3)'; ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = -322 + i * 54, l = (62 + (i % 2) * 22) * (d > 0 ? 1 : .7); ctx.moveTo(a + 30, base); ctx.quadraticCurveTo(a + 32, base + d * l * .7, a + 27, base + d * l); ctx.quadraticCurveTo(a + 42, base + d * l * .6, a + 54, base); } ctx.fill();
  }
  ctx.restore();
  stamp(ctx, 'hooverRim', -354, -509, 354, 491, c => { // резиновая губа, справа прямая
    c.translate(354, 509);
    c.beginPath(); c.roundRect(M.l, M.t, M.r - M.l, M.b - M.t, [150, 50, 50, 150]); c.roundRect(M.l + M.rim, M.t + M.rim, M.r - M.l - M.rim - 13, M.b - M.t - M.rim * 2, [125, 36, 36, 125]);
    c.fillStyle = hgrad(c, M.l, M.r, '#33244f', '#57457f', '#8c76b8'); c.fill('evenodd');
    c.lineCap = 'round'; c.strokeStyle = '#cbb8ee'; c.lineWidth = 7; c.beginPath(); c.moveTo(-205, M.t + 9); c.lineTo(-52, M.t + 9); c.stroke();
    c.strokeStyle = 'rgba(255,170,90,.8)'; c.lineWidth = 5; c.beginPath(); c.roundRect(M.l + M.rim, M.t + M.rim, M.r - M.l - M.rim - 13, M.b - M.t - M.rim * 2, [125, 36, 36, 125]); c.stroke();
    for (const [a, b] of [[-292, -430], [-334, -264], [-292, -97], [-110, -488], [-110, -39]]) { disc(c, a, b, 7, '#1d1029'); disc(c, a - 1, b - 2, 5, '#ffcc7a'); }
  });
}

function face(ctx, t, near) {
  const lx = 9 + Math.sin(t * .9) * 7 + near * 5, ly = 8 + Math.sin(t * 1.7 + 1) * 10;
  for (const [ex, ey, r, side] of [[-300, -632, 76, -1], [-108, -640, 90, 1]]) {
    glow(ctx, ex, ey, r * 1.75, '#ffd66e', .5 + .2 * near);
    stamp(ctx, 'hooverEye' + r, ex - r - 18, ey - r - 18, r * 2 + 36, r * 2 + 36, c => {
      c.translate(r + 18, r + 18); disc(c, 0, 0, r + 16, vgrad(c, -r, r, '#fffaf0', '#a894cc', '#3d2c5e')); disc(c, 0, 0, r + 4, '#271638');
      const g = c.createRadialGradient(0, 0, r * .1, 0, 0, r); g.addColorStop(0, '#fffef0'); g.addColorStop(.6, '#fff0a6'); g.addColorStop(1, '#ffb548'); disc(c, 0, 0, r, g);
    });
    const p = r * (.4 - .1 * near) + Math.sin(t * 13) * 1.2 * near; // зрачок сужается, когда добыча рядом
    disc(ctx, ex + lx * r / 40, ey + ly * r / 60, p, '#2a1238'); disc(ctx, ex + lx * r / 40 - p * .3, ey + ly * r / 60 - p * .35, p * .28, '#ffffff');
    const twitch = Math.sin(t * 5 + side) * 2, inner = -r * (.12 - .1 * near) + twitch, outer = -r * .78;
    ctx.save(); ctx.beginPath(); ctx.arc(ex, ey, r + 5, 0, TAU); ctx.clip(); // тяжёлое веко
    const a = side < 0 ? outer : inner, b = side < 0 ? inner : outer;
    ctx.fillStyle = '#a92a48'; ctx.beginPath(); ctx.moveTo(ex - r - 8, ey - r - 8); ctx.lineTo(ex + r + 8, ey - r - 8); ctx.lineTo(ex + r + 8, ey + b); ctx.lineTo(ex - r - 8, ey + a); ctx.fill();
    ctx.strokeStyle = '#ff8a78'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(ex + r + 8, ey + b); ctx.lineTo(ex - r - 8, ey + a); ctx.stroke(); ctx.restore();
  }
}

// Справа летит сор: он вне опасной зоны и затягивается в глотку
function suction(ctx, t, near, mouth) {
  const cx = -175, cy = -262, power = .35 + .65 * mouth;
  const streak = picture('hooverStreak', 200, 12, c => { c.fillStyle = hgrad(c, 0, 200, 'rgba(255,238,200,.85)', 'rgba(255,238,200,0)'); c.beginPath(); c.moveTo(0, 6); c.quadraticCurveTo(60, 0, 200, 6); c.quadraticCurveTo(60, 12, 0, 6); c.fill(); });
  for (let i = 0; i < 12; i++) {
    const p = fract(t * (.8 + hash(i, 1) * .5) + hash(i, 2)), y0 = -560 + i * 50, q = 1 - p, px = -60 + q * q * 560, py = cy + (y0 - cy) * (.55 + .45 * q);
    ctx.save(); ctx.globalAlpha = Math.sin(p * Math.PI) * .55 * power; ctx.translate(px, py); ctx.rotate(Math.atan2((y0 - cy) * .45, 1120 * Math.max(q, .3))); blit(ctx, streak, 0, -6, 90 + 130 * q, 12); ctx.restore();
  }
  for (let i = 0; i < 18; i++) {
    const p = fract(t * (.36 + hash(i, 11) * .22) + hash(i, 12)), q = 1 - p, a = hash(i, 13) * TAU + p * p * 7, R = q ** 1.5;
    const px = cx + R * 640 * (.75 + .25 * hash(i, 14)) + Math.cos(a) * 60 * Math.min(1, q * 2), py = cy + Math.sin(hash(i, 15) * TAU) * 300 * R + Math.sin(a) * 60 * Math.min(1, q * 2);
    const z = (.45 + .75 * Math.min(1, q * 1.8)) * (.8 + .5 * hash(i, 16)), k = i % 6;
    ctx.save(); ctx.globalAlpha = Math.min(1, p * 5) * power * Math.min(1, q * 6); ctx.translate(px, py); ctx.rotate(t * (2 + hash(i, 17) * 3) + i); ctx.scale(z, z);
    blit(ctx, picture('junk' + k, 56, 56, c => junk(c, k)), -28, -28, 56, 56); ctx.restore();
  }
}
function junk(c, k) {
  c.translate(28, 28); c.lineCap = c.lineJoin = 'round';
  if (k === 0) { disc(c, 0, 0, 16, '#62d3c2'); disc(c, 0, 0, 11, '#3da395'); for (const [a, b] of [[-4, -4], [4, -4], [-4, 4], [4, 4]]) disc(c, a, b, 2.4, '#173c47'); }
  if (k === 1) { sockPath(c, 0, 0, 44); c.fillStyle = '#7d6a86'; c.fill(); c.save(); c.clip(); c.fillStyle = '#a593ab'; c.fillRect(-20, -14, 40, 6); c.fillRect(-20, -2, 40, 6); c.restore(); }
  if (k === 2) { disc(c, 0, 0, 13, '#b8a3b4'); c.strokeStyle = '#d9c8d0'; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.moveTo(Math.cos(a) * 8, Math.sin(a) * 8); c.quadraticCurveTo(Math.cos(a + .3) * 16, Math.sin(a + .3) * 16, Math.cos(a) * 21, Math.sin(a) * 21); } c.stroke(); }
  if (k === 3) { c.strokeStyle = '#ffce5c'; c.lineWidth = 4; c.beginPath(); c.moveTo(-20, 5); c.bezierCurveTo(-8, -22, 0, 22, 8, 0); c.bezierCurveTo(12, -12, 20, -4, 21, 8); c.stroke(); }
  if (k === 4) { c.fillStyle = '#fff6e4'; c.beginPath(); c.moveTo(-17, -12); c.lineTo(12, -18); c.lineTo(19, 11); c.lineTo(-11, 18); c.fill(); c.strokeStyle = '#a99cc0'; c.lineWidth = 2; for (const d of [-6, 1, 8]) { c.beginPath(); c.moveTo(-10, d); c.lineTo(11, d - 4); c.stroke(); } }
  if (k === 5) { rr(c, -6, -20, 12, 40, 5); c.fillStyle = '#e9b877'; c.fill(); rr(c, -9, -3, 18, 7, 3); c.fillStyle = '#c9d6ea'; c.fill(); }
}
