import { H } from './sim.js';

const CREAM = '#fff3dc', INK = '#2a1b2e';
const mix = (hex, to, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`; };
const shades = new Map(); // цвет игрока приходит строкой, оттенки считаем один раз
const probe = document.createElement('canvas').getContext('2d');
const tone = color => { if (!shades.has(color)) { probe.fillStyle = color; const hex = /^#[0-9a-f]{6}$/i.test(probe.fillStyle) ? probe.fillStyle : '#ff8a5c'; shades.set(color, { base: hex, dark: mix(hex, '#1a0f2a', .34), light: mix(hex, '#ffffff', .34) }); } return shades.get(color); };

// Носок смотрит вправо: низ в нуле, голенище вверх, носок вперёд
const body = lean => { const p = new Path2D(); p.moveTo(-17 + lean, -62); p.bezierCurveTo(-18 + lean * .6, -44, -21, -34, -23, -18); p.bezierCurveTo(-26, -4, -18, 0, -8, 0); p.lineTo(18, 0); p.bezierCurveTo(33, 0, 34, -23, 18, -25); p.bezierCurveTo(11, -26, 14, -40, 15 + lean, -62); p.closePath(); return p; };

// look: куда глядит, [-1..1, -1..1]. mood: calm, happy, scared, strain, sleep
export function drawSock(ctx, x, y, { color, kind = 0, face = 1, t = 0, sx = 1, sy = 1, tilt = 0, look = [0, 0], mood = 'calm', walk = 0, moving = false, held = false, glow = 0 }) {
  const c = tone(color), hop = moving ? Math.abs(Math.sin(walk / 30)) : 0, sway = moving ? Math.sin(walk / 30) * .09 : 0, lean = moving ? 3 : held ? -3 : Math.sin(t * 1.7 + kind) * 1;
  ctx.save(); ctx.translate(x, y - hop * 7);
  if (glow) { const g = ctx.createRadialGradient(0, -34, 8, 0, -34, 70); g.addColorStop(0, `rgba(255,232,170,${.4 * glow})`); g.addColorStop(1, 'rgba(255,232,170,0)'); ctx.fillStyle = g; ctx.fillRect(-70, -104, 140, 140); }
  ctx.rotate(tilt + sway); ctx.scale(face * sx, sy);
  const p = body(lean);
  ctx.save(); ctx.clip(p);
  const g = ctx.createLinearGradient(-24, 0, 30, 0); g.addColorStop(0, c.dark); g.addColorStop(.35, c.base); g.addColorStop(1, c.light); ctx.fillStyle = g; ctx.fillRect(-40, -80, 90, 90);
  ctx.fillStyle = CREAM; ctx.globalAlpha = .92;
  if (kind) for (const [dx, dy, r] of [[-12, -22, 4.5], [2, -13, 4.5], [-3, -31, 4], [12, -27, 3.5], [-18, -8, 3.5]]) { ctx.beginPath(); ctx.arc(dx, dy, r, 0, 7); ctx.fill(); }
  else for (const dy of [-29, -17]) ctx.fillRect(-40, dy, 58, 6);
  ctx.globalAlpha = 1; // мысок и пятка довязаны другой пряжей
  ctx.beginPath(); ctx.ellipse(29, -11, 12, 17, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.ellipse(-24, -5, 11, 11, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(30,10,40,.13)'; ctx.lineWidth = 1.3; ctx.beginPath(); for (let i = -20; i < 34; i += 6) { ctx.moveTo(i, -66); ctx.lineTo(i + 1, 2); } ctx.stroke(); // петли вязки
  ctx.fillStyle = 'rgba(20,5,35,.18)'; ctx.fillRect(-40, -6, 90, 8);
  ctx.restore();
  // Резинка
  ctx.save(); ctx.translate(lean * 1.1 - 1, -62); const pinch = held === 'hook' ? .62 : 1; ctx.scale(pinch, 1);
  ctx.fillStyle = CREAM; ctx.beginPath(); ctx.roundRect(-20, -9, 40, 15, 6); ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,70,.35)'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = -14; i < 19; i += 6) { ctx.moveTo(i, -7); ctx.lineTo(i, 4); } ctx.stroke();
  ctx.fillStyle = c.base; ctx.fillRect(-19, 1, 38, 3); ctx.restore();
  // Лицо
  const lx = Math.max(-1, Math.min(1, look[0] * face)) * 3, ly = Math.max(-1, Math.min(1, look[1])) * 3, blink = mood === 'calm' && (t + kind * 1.9) % 3.7 < .12;
  for (const ex of [-6, 9]) {
    const cx = ex + lean * .7, cy = -45, r = mood === 'scared' ? 8.6 : 7.4;
    if (mood === 'happy' || mood === 'sleep' || blink) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.beginPath(); if (mood === 'happy') ctx.arc(cx, cy + 3, 5, Math.PI * 1.1, Math.PI * 1.9); else ctx.arc(cx, cy - 2, 5, .2, Math.PI - .2); ctx.stroke(); continue; }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(cx + lx, cy + ly, mood === 'scared' ? 2.7 : 4, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx + lx + 1.3, cy + ly - 1.5, 1.3, 0, 7); ctx.fill();
    if (mood === 'strain') { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineCap = 'round'; const s = ex < 0 ? 1 : -1; ctx.beginPath(); ctx.moveTo(cx - 7 * s, cy - 11); ctx.lineTo(cx + 6 * s, cy - 6); ctx.stroke(); }
  }
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineCap = 'round'; ctx.beginPath(); const mx = 2 + lean * .6;
  if (mood === 'scared') { ctx.fillStyle = INK; ctx.ellipse(mx, -30, 3.4, 4.6, 0, 0, 7); ctx.fill(); }
  else if (mood === 'strain') { ctx.moveTo(mx - 5, -30); ctx.lineTo(mx - 1.5, -32); ctx.lineTo(mx + 2, -30); ctx.lineTo(mx + 5, -32); ctx.stroke(); }
  else if (mood === 'happy') { ctx.fillStyle = INK; ctx.arc(mx, -34, 5, 0, Math.PI); ctx.fill(); }
  else { ctx.arc(mx, -34, 4, .3, Math.PI - .3); ctx.stroke(); }
  ctx.restore();
}

// Нитка: цепочка точек. Провисает, лежит на земле, а натянутая становится прямой
export class Thread {
  constructor(a, b, n = 20) { this.p = Array.from({ length: n }, (_, i) => { const k = i / (n - 1), x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k; return [x, y, x, y]; }); }
  step(a, b, length, blocked) {
    const p = this.p, n = p.length, seg = length / (n - 1);
    for (let i = 1; i < n - 1; i++) { const q = p[i], vx = (q[0] - q[2]) * .97, vy = (q[1] - q[3]) * .97; q[2] = q[0]; q[3] = q[1]; q[0] += vx; q[1] += vy + .5; }
    for (let k = 0; k < 14; k++) {
      p[0][0] = a[0]; p[0][1] = a[1]; p[n - 1][0] = b[0]; p[n - 1][1] = b[1];
      for (let i = 0; i < n - 1; i++) { const u = p[i], v = p[i + 1], dx = v[0] - u[0], dy = v[1] - u[1], d = Math.hypot(dx, dy) || 1; if (d < seg) continue; const m = (d - seg) / d / 2; u[0] += dx * m; u[1] += dy * m; v[0] -= dx * m; v[1] -= dy * m; }
    }
    p[0][0] = a[0]; p[0][1] = a[1]; p[n - 1][0] = b[0]; p[n - 1][1] = b[1];
    for (let i = 1; i < n - 1; i++) { const q = p[i], top = blocked(q[0], q[1]); if (top !== null && q[1] - top < 40) { q[1] = top - 2; q[2] = q[0]; } }
  }
  draw(ctx, { taut, pull, t }) {
    const p = this.p, line = () => { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length - 1; i++) ctx.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); ctx.lineTo(p.at(-1)[0], p.at(-1)[1]); };
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    line(); ctx.strokeStyle = 'rgba(20,8,34,.45)'; ctx.lineWidth = 11 - taut * 2; ctx.stroke();
    if (pull) { line(); ctx.strokeStyle = 'rgba(255,226,140,.35)'; ctx.lineWidth = 20; ctx.stroke(); }
    line(); ctx.strokeStyle = pull ? '#ffe28c' : '#ff6b5e'; ctx.lineWidth = 7 - taut * 1.6; ctx.stroke();
    line(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2; ctx.setLineDash([5, 8]); ctx.lineDashOffset = pull ? pull * t * 70 : 0; ctx.stroke();
    ctx.restore();
  }
}

// Куда пришита нитка на картинке
export const knot = (x, y) => [x, y - H * .5];
