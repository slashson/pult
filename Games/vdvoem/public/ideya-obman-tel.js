// «Обман зрения» на телефоне: та же картинка, что на телевизоре у того, кто ставит кубики. Взял кубик пальцем и ведёшь: на экране он всегда одного размера, а в мире чем дальше, тем больше.
const { sin, cos, min, max, hypot, tan: TAN, PI, round } = Math;
export const EYE = { y: 7.5, w: -7, pitch: .185, tan: TAN(23 * PI / 180) }, SIZE = .09, NEAR = 3.9, PLACES = [[-.6, -.63], [-.1, -.63], [.4, -.63]], VIEW = .93; // откуда смотрит камера, полкубика на каждую клетку расстояния, где полка с кубиками и где они на ней лежат на экране, полширины листа на телефоне
export const LAND = { u: 7, w: 42 }, TOWER = { u: 2.8, w0: 37.4, w1: 42, y: 11.6 }, PAINT = ['#cf5a4a', '#dfb53a', '#4f82cf'], DOTS = [[[0, 0]], [[-.24, .24], [.24, -.24]], [[-.25, .25], [0, 0], [.25, -.25]]];
const s = sin(EYE.pitch), c = cos(EYE.pitch);
// Точка мира на экране: вбок и вверх (1 это верхний край) и расстояние. И обратно: что лежит в этой точке экрана на таком расстоянии
export const see = (u, y, w) => { const a = y - EYE.y, b = w - EYE.w, deep = b * c - a * s; return [u / deep / EYE.tan, (a * c + b * s) / deep / EYE.tan, deep]; }, spot = (a, b, deep) => [a * EYE.tan * deep, EYE.y + deep * (b * EYE.tan * c - s), EYE.w + deep * (c + b * EYE.tan * s)];
export function makeTel(box, { send, buzz }) {
  const paper = document.createElement('canvas'), k = paper.getContext('2d'); box.append(paper); paper.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  let W = 1, H = 1, sharp = 1, own = null, who = null, hold = -1, off = [0, 0], at = null, sent = 0, clock = 0; const X = a => (a / VIEW / 2 + .5) * W, Y = b => (.5 - b / 2) * H, part = (x, y) => [(x / W - .5) * 2 * VIEW, 1 - y / H * 2], half = SIZE / EYE.tan;
  const face = (list, fill, line = '#3b3f4c') => { k.beginPath(); list.forEach((p, i) => { const q = see(...p); k[i ? 'lineTo' : 'moveTo'](X(q[0]), Y(q[1])); }); k.closePath(); k.fillStyle = fill; k.fill(); k.strokeStyle = line; k.lineWidth = 2; k.stroke(); };
  function draw() {
    k.setTransform(sharp, 0, 0, sharp, 0, 0); k.fillStyle = '#dfd6c2'; k.fillRect(0, 0, W, H); const { u, w } = LAND, t = TOWER; face([[-u, 0, 0], [u, 0, 0], [u, 0, w], [-u, 0, w]], '#f3ecda');
    k.strokeStyle = 'rgb(90 130 190 / .35)'; k.lineWidth = 1; for (let i = 6; i < w; i += 6) { const a = see(-u, 0, i), b = see(u, 0, i); k.beginPath(); k.moveTo(X(a[0]), Y(a[1])); k.lineTo(X(b[0]), Y(b[1])); k.stroke(); }
    face([[-t.u, 0, t.w0], [t.u, 0, t.w0], [t.u, t.y, t.w0], [-t.u, t.y, t.w0]], '#cbb68f'); face([[-t.u, t.y, t.w0], [t.u, t.y, t.w0], [t.u, t.y, t.w1], [-t.u, t.y, t.w1]], '#e4d5b0'); { const q = see(0, t.y + 1.6, 40); k.fillStyle = '#e0a21e'; k.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 6 : 14, a = i * PI / 5 - PI / 2; k.lineTo(X(q[0]) + cos(a) * r, Y(q[1]) + sin(a) * r); } k.fill(); }
    const things = (own?.d ?? PLACES).map(([a, b, deep = NEAR], i) => ({ i, a, b, deep })), men = (own?.men ?? []).map(([a, b, deep, color]) => ({ a, b, deep, color })); if (hold >= 0 && at) Object.assign(things[hold], { a: at[0], b: at[1], deep: 0 });
    for (const q of [...things, ...men].sort((a, b) => b.deep - a.deep)) { if (q.color) { const r = max(5, 26 / q.deep * 9); k.fillStyle = q.color; k.strokeStyle = '#fff'; k.lineWidth = 2; k.beginPath(); k.arc(X(q.a), Y(q.b), r, 0, 7); k.fill(); k.stroke(); continue; } const x = X(q.a), y = Y(q.b), rx = half / VIEW / 2 * W, ry = half / 2 * H, up = q.i === hold ? 1.06 : 1; k.fillStyle = PAINT[q.i]; k.strokeStyle = '#3b3f4c'; k.lineWidth = q.i === hold ? 4 : 2.5; k.beginPath(); k.roundRect(x - rx * up, y - ry * up, rx * 2 * up, ry * 2 * up, 6); k.fill(); k.stroke(); k.fillStyle = '#fbf6ea'; for (const [a, b] of DOTS[q.i]) { k.beginPath(); k.arc(x + a * rx * 2, y - b * ry * 2, rx * .17, 0, 7); k.fill(); } }
    if (!sent) { k.fillStyle = '#3b3f4c'; k.font = `800 ${min(24, W / 15)}px Unbounded, sans-serif`; k.textAlign = 'center'; k.fillText('Тащи кубик вдаль', W / 2, max(26, H * .07) + sin(clock * 3) * 2); }
  }
  const go = (x, y) => { const p = part(x, y); at = [max(-VIEW, min(VIEW, p[0] + off[0])), max(-1, min(1, p[1] + off[1]))]; sent++; send({ g: hold, p: at.map(v => round(v * 500) / 500) }); draw(); };
  return {
    size(a, b) { W = a; H = b; sharp = min(3, devicePixelRatio || 1); paper.width = W * sharp; paper.height = H * sharp; draw(); }, data(q) { own = q; draw(); },
    down(id, x, y) { if (who !== null) return; const p = part(x, y), list = (own?.d ?? PLACES).map(([a, b], i) => [hypot((a - p[0]) * 1.1, b - p[1]), i]).sort((a, b) => a[0] - b[0]); if (list[0][0] > .34) return; who = id; hold = list[0][1]; const q = (own?.d ?? PLACES)[hold]; off = [q[0] - p[0], q[1] - p[1]]; buzz(20); go(x, y); },
    move(id, x, y) { if (id === who) go(x, y); }, up(id) { if (id !== who) return; who = null; hold = -1; at = null; buzz(12); send({ up: 1 }); draw(); }, frame(dt) { clock += dt; if (!sent) draw(); }, close() { if (hold >= 0) send({ up: 1 }); },
  };
}
