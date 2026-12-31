// Место «Плёнка» на тестовой площадке: коробка из-под торта, в крышке два окна под плёнкой, каждому деду своё. Здесь только что где стоит. Как плёнка держит ноги: plyonka-pol.js, как рвётся: plyonka.js, рисует её plyonka-scena.js.
// Размеры те же, что у торта на столе (hatch в stol.js): окно 4,5 на 4,8, крышка .4, верх на 5. Залезают по книгам, внутрь сквозь плёнку, наружу в дверцу: она широкая и смотрит туда, откуда пришли.
const { min, max } = Math;
export function makePlyonkaMesto() {
  const zone = 'plyonka', solids = [], signs = [], list = [], plates = [], decor = [], TOP = 5, LID = TOP - .4, OUT = '#e9c4c2', IN = '#f0e4d0';
  const box = (x0, x1, z0, z1, y0, y1, color = OUT, more = {}) => solids.push({ x0, x1, z0, z1, y0, y1, mat: 'card', color, round: .02, ...more }), bit = (x0, x1, z0, z1, y0, y1, mat, color) => decor.push({ x0, x1, z0, z1, y0, y1, mat, color, round: .01, shade: false });
  const [X0, X1, Z0, Z1] = [20.5, 31.5, -51.2, -44.7], [A, B, C, D] = [21.05, 25.55, 26.45, 30.95], [N, F] = [-50.05, -45.25], [L, R, HIGH] = [23.4, 28.6, 4]; // края крышки, края окон по x и по z, дверца
  signs.push({ text: '● Плёнка', hot: 2, x: (X0 + X1) / 2, y: TOP + 2.6, z: (Z0 + Z1) / 2 });

  // Крышка: рамка вокруг двух окон, на ладонь шире стенок
  box(X0, X1, Z0, N, LID, TOP); box(X0, X1, F, Z1, LID, TOP); for (const [a, b] of [[X0, A], [B, C], [D, X1]]) box(a, b, N, F, LID, TOP);
  // Стенки в два слоя: снаружи розовые, внутри белёные. Дверца в той, что смотрит на старт
  const [x0, x1, z0, z1] = [X0 + .1, X1 - .1, Z0 + .1, Z1 - .1], S = .16, T = .3; box(x0, x1, z1 - S, z1, 0, LID); box(x0, x0 + S, z0, z1 - S, 0, LID); box(x1 - S, x1, z0, z1 - S, 0, LID); box(x0 + S, x1 - S, z1 - T, z1 - S, 0, LID, IN); box(x0 + S, x0 + T, z0 + S, z1 - T, 0, LID, IN); box(x1 - T, x1 - S, z0 + S, z1 - T, 0, LID, IN);
  for (const [a, b, y] of [[x0 + S, L, 0], [R, x1 - S, 0], [L, R, HIGH]]) { box(a, b, z0, z0 + S, y, LID); box(max(a, x0 + T), min(b, x1 - T), z0 + S, z0 + T, y, LID, IN); }
  // Дно и клапан дверцы: отогнут наружу и лежит на полу белёной стороной вверх
  box(x0 + T, x1 - T, z0 + T, z1 - T, 0, .12, IN); box(L + .04, R - .04, -54.4, z0 + T, 0, .12, IN);

  // Плёнка вровень с крышкой, во всё окно
  for (const [a, b] of [[A, B], [C, D]]) list.push({ zone, look: 'plyonka', own: true, film: true, shape: 'box', size: [b - a, .12, F - N], at: [(a + b) / 2, TOP - .06, (N + F) / 2], turn: 0, mass: 12, rub: .8, bounce: 0, grab: false, skin: [0, -1], below: TOP - 1.5 });

  // Две стопки книг: ступени по 1,7
  box(X0 + .1, 22.9, -54.5, -52.85, 0, 1.7, undefined, { mat: 'book' }); box(X0 + .1, 22.9, -52.85, Z0, 0, 3.35, undefined, { mat: 'book' });
  plates.push({ zone, x: 30.3, z: -52.9, r: 1.1 }); signs.push({ text: 'Плёнка заново', x: 30.3, y: .5, z: -52.9, near: 9 });

  // Полоска скотча через край крышки, конец отклеился. В углу крошки от торта. Всё это только нарисовано
  bit(29.7, 30.35, Z0 - .02, N + .25, TOP, TOP + .012, 'plastic', '#d9b47c'); bit(29.7, 30.35, Z0 - .03, Z0 - .012, TOP - .95, TOP + .012, 'plastic', '#d9b47c');
  for (const [x, z, w, h, c] of [[30.6, -45.5, .34, .3, '#c99a5e'], [30.25, -45.35, .2, .16, '#c99a5e'], [30.75, -45.95, .16, .12, '#fbf3e2'], [29.8, -45.55, .13, .1, '#c99a5e']]) bit(x - w / 2, x + w / 2, z - w * .4, z + w * .4, .12, .12 + h, c === '#fbf3e2' ? 'bone' : 'bread', c);
  return { solids, signs, list, plates, decor };
}
