// Небо, луна, звёзды: общее для балкона и окон
import { alpha, ball, glow, hash, lin, mix, rad, sheet, TAU } from './world-kit.js';

const NIGHT = ['#0d0f33', '#241c5c', '#4a3486', '#7a4d9c'], MORNING = ['#7480c8', '#bd8fc6', '#ffada3', '#ffdfa8'];
export const skyColors = dawn => NIGHT.map((n, i) => mix(n, MORNING[i], dawn * dawn * (3 - 2 * dawn)));

export function drawSky(ctx, x, y, w, h, dawn) {
  const s = skyColors(dawn); ctx.fillStyle = lin(ctx, 0, y, 0, y + h, [0, s[0]], [.4, s[1]], [.76, s[2]], [1, s[3]]); ctx.fillRect(x, y, w, h);
}
export function drawStars(ctx, x, y, w, h, t, dawn, n, seed = 1) {
  const fade = 1 - dawn * .95; if (fade <= .03) return;
  for (let i = 0; i < n; i++) {
    const a = hash(i, seed), px = x + hash(i, seed, 1) * w, py = y + a * a * h, r = 1.1 + hash(i, seed, 2) ** 3 * 2.8, blink = .62 + .38 * Math.sin(t * (.6 + hash(i, seed, 4) * 1.6) + i * 2.4);
    ctx.fillStyle = i % 5 ? '#e6e4ff' : '#ffe9bd'; ctx.globalAlpha = fade * blink * (1 - a * .5);
    ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill();
    if (r > 3.1) { ctx.globalAlpha *= .5; ctx.fillRect(px - r * 4, py - .7, r * 8, 1.4); ctx.fillRect(px - .7, py - r * 4, 1.4, r * 8); }
  }
  ctx.globalAlpha = 1;
}
const moons = new Map();
export function drawMoon(ctx, x, y, r, dawn, halo = 1) {
  const key = Math.round(r); let c = moons.get(key);
  if (!c) {
    c = sheet(r * 8, r * 8); const g = c.getContext('2d'); g.translate(r * 4, r * 4);
    glow(g, 0, 0, r * 4, '#cfc4ff', .5); glow(g, 0, 0, r * 2, '#fff2d0', .45);
    ball(g, 0, 0, r, r, rad(g, -r * .3, -r * .35, r * 1.7, '#fffdf0', '#ffeec4', '#d9b8c8')); g.save(); g.clip();
    for (const [a, b, s] of [[-.35, -.2, .26], [.3, .12, .19], [-.1, .45, .22], [.42, -.42, .13], [-.62, .28, .12], [.12, -.55, .1], [.6, .5, .15]]) { ball(g, a * r, b * r, s * r, s * r * .92, alpha('#cfa9b4', .38)); ball(g, a * r + s * r * .12, b * r + s * r * .16, s * r * .82, s * r * .74, alpha('#ffeccb', .55)); }
    g.fillStyle = lin(g, -r, -r, r, r, [0, 'rgba(255,255,255,.25)'], [.5, 'rgba(120,80,160,0)'], [1, 'rgba(110,70,160,.4)']); g.fillRect(-r, -r, r * 2, r * 2); g.restore(); moons.set(key, c);
  }
  ctx.globalAlpha = halo * (1 - dawn * .55); ctx.drawImage(c, x - r * 4, y - r * 4, r * 8, r * 8); ctx.globalAlpha = 1;
}
// Пухлое облако: шапка из кругов на ровном дне
export function cloud(g, x, y, w, color, low) {
  const n = 7, h = w * .2; g.beginPath();
  for (let i = 0; i < n; i++) { const k = i / (n - 1), r = h * (.35 + .75 * Math.sin(Math.PI * (k * .86 + .07)) * (.7 + .5 * hash(i, w | 0))); g.moveTo(x + (k - .5) * w * .84 + r, y - r * .5); g.arc(x + (k - .5) * w * .84, y - r * .5, r, 0, TAU); }
  g.roundRect(x - w / 2, y - h * .35, w, h * .5, h * .25);
  g.fillStyle = lin(g, 0, y - h * 1.3, 0, y + h * .2, color, low); g.fill();
}
