// Фонарик на телефоне: тёмный лист, где лежит палец, туда и светит луч в игре. Низ листа это ближний край, верх дальний.
export const PAPER = { u: 6.4, w0: 8, w1: 39 }, SPOT = 2.7; // полширины страницы, от какой клетки до какой, радиус пятна
// Рисунки над пропастью, по дороге: вбок, вдаль, верх, полразмера вбок и вдаль, что это
export const PLATES = [[-2.3, 12.5, .4, 1.5, .95, 'domino'], [1.5, 15.3, 1.5, 1.35, 1.35, 'shashka'], [-1.9, 18.2, 2.6, 1.3, 1.3, 'kolbasa'], [2.2, 20.6, 3.6, 1.5, .95, 'domino'], [-1.1, 23.6, 4.5, 1.2, 1.2, 'sahar'], [-3.6, 26.7, 3.3, 1.35, 1.35, 'shashka'], [.2, 28.9, 2.1, 1.5, 1.05, 'spichki']];
export function makeTel(box, { send, buzz }) {
  const paper = document.createElement('canvas'), c = paper.getContext('2d'); box.append(paper); paper.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  let w = 1, h = 1, k = 1, own = null, who = null, at = null, clock = 0, sent = 0, feel = 0; const X = u => (u / PAPER.u / 2 + .5) * w, Y = q => h - (q - PAPER.w0) / (PAPER.w1 - PAPER.w0) * h, part = (x, y) => [Math.round((x / w - .5) * 2 * PAPER.u * 100) / 100, Math.round((PAPER.w0 + (h - y) / h * (PAPER.w1 - PAPER.w0)) * 100) / 100];
  function draw() {
    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#10131f'; c.fillRect(0, 0, w, h); const [u, q] = at ?? own?.at ?? [0, 12], x = X(u), y = Y(q), R = SPOT / PAPER.u / 2 * w, r = SPOT / (PAPER.w1 - PAPER.w0) * h;
    c.save(); const g = c.createLinearGradient(X(-4.4), h + 30, x, y); g.addColorStop(0, 'rgb(255 226 160 / .42)'); g.addColorStop(1, 'rgb(255 226 160 / .10)'); c.fillStyle = g; c.beginPath(); c.moveTo(X(-4.4), h + 40); c.lineTo(x - R, y); c.lineTo(x + R, y); c.closePath(); c.fill(); const s = c.createRadialGradient(0, 0, 0, 0, 0, 1); s.addColorStop(0, 'rgb(255 236 188 / .95)'); s.addColorStop(.7, 'rgb(255 221 148 / .72)'); s.addColorStop(1, 'rgb(255 214 130 / 0)'); c.translate(x, y); c.scale(R * 1.2, r * 1.2); c.fillStyle = s; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore();
    c.lineWidth = 2; c.strokeStyle = 'rgb(150 172 226 / .75)'; for (const [a, b] of [[PAPER.w0 - 2, 10], [32, PAPER.w1 + 2]]) { c.fillStyle = 'rgb(120 146 210 / .16)'; c.beginPath(); c.roundRect(X(-6), Y(b), X(6) - X(-6), Y(a) - Y(b), 6); c.fill(); c.stroke(); }
    PLATES.forEach(([a, b, , p, z], i) => { const on = own?.lit?.[i]; c.beginPath(); c.roundRect(X(a - p), Y(b + z), X(a + p) - X(a - p), Y(b - z) - Y(b + z), 5); if (on) { c.fillStyle = '#e0a23a'; c.fill(); } c.setLineDash(on ? [] : [5, 6]); c.strokeStyle = on ? '#fff3cf' : 'rgb(150 172 226 / .8)'; c.stroke(); }); c.setLineDash([]);
    for (const [a, b, t] of own?.men ?? []) { c.fillStyle = t; c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(X(a), Y(b), 8, 0, 7); c.fill(); c.stroke(); }
    if (who === null && !sent) { c.fillStyle = '#fff'; c.font = `800 ${Math.min(26, w / 14)}px Unbounded, sans-serif`; c.textAlign = 'center'; c.fillText('Свети пальцем', w / 2, h * .5 + Math.sin(clock * 3) * 3); }
  }
  const go = (x, y, fresh) => { const p = part(Math.max(0, Math.min(w, x)), Math.max(0, Math.min(h, y))); if (!fresh && at && Math.hypot(p[0] - at[0], (p[1] - at[1]) * .5) < .08) return; feel += at ? Math.hypot(p[0] - at[0], p[1] - at[1]) : 0; at = p; sent++; send({ p }); if (feel > 3) { feel = 0; buzz(4); } draw(); };
  return {
    size(a, b) { w = a; h = b; k = Math.min(3, devicePixelRatio || 1); paper.width = w * k; paper.height = h * k; draw(); }, data(q) { own = q; if (who === null) at = null; draw(); },
    down(id, x, y) { if (who !== null) return; who = id; buzz(10); go(x, y, true); }, move(id, x, y) { if (id === who) go(x, y); }, up(id) { if (id === who) { who = null; at = null; } }, frame(dt) { clock += dt; if (who === null && !sent) draw(); },
  };
}
