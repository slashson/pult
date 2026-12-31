// Лист на телефоне для «Моста пальцем»: ущелье сбоку, как в тетради. Ведёшь пальцем, и в игре тем же движением растёт дорога. Точки шлём сразу в клетках карты: где на листе, там и в мире.
export const PAPER = { w0: 3.4, w1: 36.8, y0: -7, left: 9, right: 33 }, INK = 45, STARS = [[13, 3.6], [17.6, 6.8], [22, 3.2], [26.4, 7.4], [30.4, 3.6]]; // какая часть полосы на листе: от w0 до w1 вдаль, y0 снизу, где кончается один стол и начинается другой. INK: сколько клеток чернил, дальше стирается старый конец. STARS: где висят звёзды
export function makeTel(box, { send, buzz }) {
  const paper = document.createElement('canvas'), c = paper.getContext('2d'); box.append(paper); paper.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  let w = 1, h = 1, k = 1, s = 1, color = '#2f9c95', own = null, who = null, last = null, mine = [], quiet = 1, clock = 0, feel = 0;
  const X = q => (q - PAPER.w0) * s, Y = q => h - (q - PAPER.y0) * s, part = (x, y) => [Math.round((x / s + PAPER.w0) * 100) / 100, Math.round(((h - y) / s + PAPER.y0) * 100) / 100];
  const trim = () => { let sum = 0; for (let i = mine.length - 1; i > 0; i--) { if (!mine[i][2]) sum += Math.hypot(mine[i][0] - mine[i - 1][0], mine[i][1] - mine[i - 1][1]); if (sum > INK) { mine.splice(0, i); break; } } };
  function draw() {
    c.setTransform(k, 0, 0, k, 0, 0); c.fillStyle = '#f3ecdc'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgb(74 117 178 / .22)'; c.lineWidth = 1; for (let q = Math.ceil(PAPER.w0); q < PAPER.w1; q++) { c.beginPath(); c.moveTo(X(q), 0); c.lineTo(X(q), h); c.stroke(); } for (let q = Math.ceil(PAPER.y0); Y(q) > 0; q++) { c.beginPath(); c.moveTo(0, Y(q)); c.lineTo(w, Y(q)); c.stroke(); }
    c.lineCap = c.lineJoin = 'round'; // два стола по краям
    for (const [a, b, leg] of [[PAPER.w0 - 1, PAPER.left, PAPER.left - 1], [PAPER.right, PAPER.w1 + 1, PAPER.right + 1]]) { c.fillStyle = '#d9c49a'; c.fillRect(X(a), Y(0), X(b) - X(a), s * .6); c.fillStyle = 'rgb(47 156 149 / .55)'; c.fillRect(X(leg) - s * .3, Y(-.6), s * .6, h); c.strokeStyle = '#3b3f4c'; c.lineWidth = 2.5; c.strokeRect(X(a), Y(0), X(b) - X(a), s * .6); }
    for (const [i, [a, b]] of STARS.entries()) { const got = own?.stars?.[i], R = s * (got ? .7 : .95); c.beginPath(); for (let i = 0; i < 10; i++) { const t = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? R * .44 : R; c.lineTo(X(a) + Math.cos(t) * r, Y(b) + Math.sin(t) * r); } c.closePath(); c.fillStyle = got ? 'rgb(59 63 76 / .12)' : '#f2c23c'; c.fill(); c.strokeStyle = got ? 'rgb(59 63 76 / .3)' : '#3b3f4c'; c.lineWidth = 2; c.stroke(); }
    const line = who !== null || quiet < .25 ? mine : own?.line ?? []; c.strokeStyle = color; c.lineWidth = Math.max(5, s * .55); c.beginPath(); line.forEach(([a, b, cut], i) => c[i && !cut ? 'lineTo' : 'moveTo'](X(a), Y(b))); c.stroke();
    if (line.length < 2) { c.setLineDash([9, 11]); c.lineDashOffset = -clock * 26; c.strokeStyle = 'rgb(59 63 76 / .55)'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i <= 20; i++) { const q = PAPER.left - .5 + (PAPER.right - PAPER.left + 1) * i / 20; c[i ? 'lineTo' : 'moveTo'](X(q), Y(.3 + Math.sin(i / 20 * Math.PI) * 4)); } c.stroke(); c.setLineDash([]); c.fillStyle = '#20242e'; c.font = `800 ${Math.min(26, w / 14)}px Unbounded, sans-serif`; c.textAlign = 'center'; c.fillText('Веди пальцем', w / 2, Y(8.5)); }
    for (const [a, b, t] of own?.men ?? []) { c.fillStyle = t; c.strokeStyle = '#20242e'; c.lineWidth = 2; c.beginPath(); c.arc(X(a), Y(b + .62), Math.max(5, s * .5), 0, 7); c.fill(); c.stroke(); }
    if (who !== null && last) { c.save(); c.translate(X(last[0]), Y(last[1])); c.rotate(.6); c.fillStyle = color; c.strokeStyle = '#20242e'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(-9, -26); c.lineTo(-9, -96); c.lineTo(9, -96); c.lineTo(9, -26); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  }
  return {
    size(a, b) { w = a; h = b; k = Math.min(3, devicePixelRatio || 1); s = w / (PAPER.w1 - PAPER.w0); paper.width = w * k; paper.height = h * k; draw(); },
    data(q, t) { own = q && { ...q, line: Array.from({ length: (q.line?.length ?? 0) >> 1 }, (_, i) => { const w = q.line[i * 2], cut = w > 700; return [(cut ? w - 1000 : w) / 10, q.line[i * 2 + 1] / 10, cut ? 1 : 0]; }) }; color = t; draw(); },
    down(id, x, y) { if (who !== null) return; who = id; last = part(x, y); if (quiet > .25) mine = (own?.line ?? []).map(q => [...q]); mine.push([...last, 1]); trim(); send({ p: last, new: 1 }); buzz(8); draw(); },
    move(id, x, y) { if (id !== who) return; const p = part(x, y), far = Math.hypot(p[0] - last[0], p[1] - last[1]); if (far * s < 4) return; last = p; mine.push(p); trim(); send({ p }); feel += far; if (feel > 1.4) { feel = 0; buzz(4); } draw(); },
    up(id) { if (id !== who) return; who = null; quiet = 0; send({ end: 1 }); draw(); },
    frame(dt) { quiet += dt; clock += dt; if ((own?.line?.length ?? 0) < 2 && who === null) draw(); },
  };
}
