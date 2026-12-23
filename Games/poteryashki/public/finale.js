import { drawSock, Thread, knot } from './sock.js';
import { Fx } from './fx.js';

// Развязка: ящик комода, соседи просыпаются, двое прижимаются друг к другу
const KIN = ['#7aa7d9', '#d98a7a', '#8fc59a', '#c9a0d8', '#e0b866', '#7fc4c9', '#d28aa8'];
export class Finale {
  constructor(calm) { this.t = 0; this.fx = new Fx(calm); this.thread = null; this.burst = false; }
  update(dt) { this.t += dt; this.fx.update(dt); if (this.t > 2.6 && !this.burst) { this.burst = true; this.fx.stars(0, -60, 50); } }
  draw(ctx, seats, pxw, pxh) {
    const s = pxh / 1080, w = pxw / s, t = this.t, k = Math.min(1, t / 2.6), go = k * k * (3 - 2 * k), up = 1 - Math.pow(1 - Math.min(1, t / 1.2), 3);
    ctx.setTransform(s, 0, 0, s, 0, 0);
    let g = ctx.createLinearGradient(0, 0, 0, 1080); g.addColorStop(0, '#5b2b4d'); g.addColorStop(.55, '#a8525a'); g.addColorStop(1, '#f0a868'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, 1080);
    g = ctx.createRadialGradient(w / 2, 560, 60, w / 2, 560, 900); g.addColorStop(0, 'rgba(255,226,150,.75)'); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, 1080);
    // задняя стенка ящика
    const dx = w / 2 - 860, top = 330; ctx.fillStyle = '#5a2f38'; ctx.beginPath(); ctx.roundRect(dx, top, 1720, 560, 30); ctx.fill(); ctx.fillStyle = 'rgba(255,214,140,.14)'; ctx.fillRect(dx + 30, top + 30, 1660, 480);
    KIN.forEach((color, i) => { // соседи спят стопкой, потом выглядывают
      const x = w / 2 + (i - 3) * 235, wake = Math.min(1, Math.max(0, (t - 1.2 - Math.abs(i - 3) * .18) / .4)), y = 800 - wake * 34 + Math.sin(t * 2 + i) * 3;
      ctx.save(); ctx.translate(x, y); ctx.scale(2.5, 2.5); drawSock(ctx, 0, 0, { color, kind: i % 2, face: i < 3 ? 1 : -1, t: t + i, mood: wake < 1 ? 'sleep' : 'happy' }); ctx.restore();
    });
    // передняя стенка
    ctx.save(); for (let i = 0; i < 9; i++) { ctx.globalAlpha = .1; ctx.fillStyle = '#ffe9b0'; const a = (i - 4) * .3 + Math.sin(t * .3) * .05; ctx.beginPath(); ctx.moveTo(w / 2, 700); ctx.lineTo(w / 2 + Math.sin(a - .07) * 1500, 700 - Math.cos(a - .07) * 1500); ctx.lineTo(w / 2 + Math.sin(a + .07) * 1500, 700 - Math.cos(a + .07) * 1500); ctx.fill(); } ctx.restore();
    ctx.fillStyle = '#8d4a43'; ctx.beginPath(); ctx.roundRect(dx - 30, 780, 1780, 340, 34); ctx.fill(); ctx.fillStyle = '#c9785a'; ctx.fillRect(dx - 10, 780, 1740, 14);
    ctx.strokeStyle = 'rgba(70,25,35,.28)'; ctx.lineWidth = 5; ctx.beginPath(); for (let i = 0; i < 5; i++) { const y = 835 + i * 52; ctx.moveTo(dx, y); ctx.bezierCurveTo(dx + 500, y + (i % 2 ? 26 : -18), dx + 1100, y - (i % 2 ? 14 : -24), dx + 1720, y + 6); } ctx.stroke();
    for (const kx of [w / 2 - 520, w / 2 + 520]) { const m = ctx.createRadialGradient(kx - 14, 926, 6, kx, 940, 52); m.addColorStop(0, '#fff0c0'); m.addColorStop(.4, '#f0b455'); m.addColorStop(1, '#8a5320'); ctx.fillStyle = 'rgba(40,10,25,.35)'; ctx.beginPath(); ctx.arc(kx, 954, 50, 0, 7); ctx.fill(); ctx.fillStyle = m; ctx.beginPath(); ctx.arc(kx, 940, 46, 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(w / 2, 790); ctx.scale(3.4, 3.4);
    const gap = 46 - go * 24, y = -(1 - up) * 160 + (t > 2.6 ? -Math.abs(Math.sin((t - 2.6) * 5)) * 7 * Math.max(0, 1 - (t - 2.6) / 3) : 0), lean = go * .13, a = knot(-gap, y), b = knot(gap, y);
    this.thread ??= new Thread(a, b, 14); this.thread.step(a, b, 150, (x, yy) => yy > 0 ? 0 : null); this.thread.draw(ctx, { taut: 0, pull: 0, t });
    drawSock(ctx, -gap, y, { color: seats[0].color, kind: 0, face: 1, t, tilt: lean, look: [1, 0], mood: go > .9 ? 'happy' : 'calm', glow: go });
    drawSock(ctx, gap, y, { color: seats[1].color, kind: 1, face: -1, t, tilt: -lean, look: [-1, 0], mood: go > .9 ? 'happy' : 'calm', glow: go });
    if (go > .9) { const p = Math.min(1, (t - 2.4) / .5); ctx.save(); ctx.translate(0, -98 - Math.sin(t * 3) * 2); ctx.scale(p, p); ctx.fillStyle = '#ff5f6d'; ctx.beginPath(); ctx.moveTo(0, 9); ctx.bezierCurveTo(-20, -4, -11, -19, 0, -9); ctx.bezierCurveTo(11, -19, 20, -4, 0, 9); ctx.fill(); ctx.restore(); }
    this.fx.draw(ctx); ctx.restore();
  }
}
