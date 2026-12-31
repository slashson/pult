// Стекло на тестовой площадке, справа от старта: бутылки на столе, теплица и стеклянные этажи. Бьётся от удара вниз, прямо в стекло или рядом (things.js). На плите «заново» всё собирается обратно.
// Где стоит, решает этот файл. Как режется и падает: steklo.js, как выглядит: steklo-vid.js. Стеклянной любую вещь делает glass: true, ещё бывает still: true (не сдвинуть), framed: true (вставлено в раму), open: true (стакан без крышки), color
// liquid: { color, level } что налито и по какую долю высоты. Рисует и проливает zhivoe-vid.js
const FRAME = '#eef2f4', IRON = '#b9c4cf', WOOD = '#b98a55', OLD = { mat: 'enamel' }, STEEL = { mat: 'steel' }; // из чего рамы: naryad.js, крашеное дерево со сколами и сталь

export function makeStekla() {
  const list = [], plates = [], signs = [], solids = []; let zone = '';
  const put = (shape, x, y, z, more) => { const t = { zone, look: 'glass', shape, glass: true, at: [x, y, z], turn: 0, mass: 5, rub: .5, bounce: .15, grab: false, ...more }; list.push(t); return t; };
  const pane = (x, y, z, size, more) => put('box', x, y, z, { size, mass: 60, still: true, framed: true, ...more }); // лист: окно или пол
  const box = (x0, x1, z0, z1, y0, y1, color, more) => solids.push({ x0, x1, z0, z1, y0, y1, color, bed: true, ...more }); // bed: тонкая рама камере не мешает
  const place = (name, title, again, x, y, z, px, pz, more = { near: 30, far: 3 }) => { zone = name; signs.push({ text: title, x, y, z, ...more }); plates.push({ zone, x: px, z: pz, r: 1.1 }); signs.push({ text: `${again} заново`, x: px, y: .5, z: pz, near: 9 }); };

  // Бутылки, банки, стаканы и шар на низком столе: прыгни на стол или ударь рядом с ним
  place('butylki', 'Бутылки', 'Бутылки', 12, 2.9, -86.6, 9.9, -88.6); const T = .8; solids.push({ x0: 10.2, x1: 14.2, z0: -87.4, z1: -85.8, y0: 0, y1: T, color: WOOD });
  const can = (x, z, r, h, more) => put('can', x, T + h / 2, z, { r, h, mass: 3, stand: false, bounce: .1, ...more });
  can(10.7, -86.2, .24, .62, { neck: { r: .09, h: .42 }, color: '#2f8f55', liquid: { color: '#4f7d2a', level: .8 } }); can(11.35, -86.9, .24, .62, { neck: { r: .09, h: .42 }, color: '#a8662a', liquid: { color: '#e09a2b', level: .7 } }); can(12.95, -86.25, .22, .74, { neck: { r: .085, h: .36 }, color: '#3f7fd0' });
  can(12, -86.35, .34, .6, { open: true, liquid: { color: '#b9c65a', level: .75 } }); can(13.6, -86.85, .3, .7, { open: true, color: '#ffd9a0' }); can(11.9, -87.05, .2, .42, { open: true, liquid: { color: '#b5521f', level: .7 } }); can(12.5, -87.05, .2, .42, { open: true });
  put('ball', 13.75, T + .36, -86.2, { r: .36, mass: 3, roll: true, spin: .5, stand: false, color: '#ff8fb0' });

  // Теплица: стены и крыша из листов. Ударил внутри: волна добегает до стен, и всё сыплется. Ударил по крыше: провалился внутрь. Вход с запада, от старта
  place('teplica', 'Стекло', 'Теплица', 20, 4.6, -86.7, 15.9, -84.6, { far: 4 }); { const X0 = 17.4, X1 = 22.6, Z0 = -89.3, Z1 = -84.1, H = 2.7, b = .1, X = (X0 + X1) / 2, Z = (Z0 + Z1) / 2;
    for (const x of [X0, X, X1]) for (const z of [Z0, Z, Z1]) if (x !== X || z !== Z) box(x - b, x + b, z - b, z + b, 0, H, FRAME, OLD);
    for (const z of [Z0, Z1]) box(X0 - b, X1 + b, z - b, z + b, H, H + .16, FRAME, OLD); for (const x of [X0, X1]) box(x - b, x + b, Z0 + b, Z1 - b, H, H + .16, FRAME, OLD);
    pane(X, H + .09, Z, [X1 - X0 - b * 2 - .02, .08, Z1 - Z0 - b * 2 - .02], { thin: true }); // крыша одним листом: на перекладинах посередине дед оставался стоять, вместо того чтобы провалиться
    const w = (X1 - X0) / 2 - b * 2, y = H / 2; for (const x of [(X0 + X) / 2, (X + X1) / 2]) for (const z of [Z0, Z1]) pane(x, y, z, [w - .02, H - .04, .06]);
    for (const z of [(Z0 + Z) / 2, (Z + Z1) / 2]) { pane(X1, y, z, [.06, H - .04, w - .02]); if (z > Z) pane(X0, y, z, [.06, H - .04, w - .02]); } }

  // Этажи: забрался по кубам наверх, прыгнул и ударил вниз: пробивает все четыре пола подряд
  place('etazhi', 'Стеклянные этажи', 'Этажи', 38.2, 13.4, -87, 33, -83.9); { const S = 2.4, X0 = 36, X1 = 40.4, Z0 = -89.2, Z1 = -84.8, b = .13, X = (X0 + X1) / 2, Z = (Z0 + Z1) / 2, N = 4;
    for (let i = 0; i < N; i++) solids.push({ x0: 28 + i * 2, x1: 30 + i * 2, z0: Z0 - b, z1: Z + 1.4, y0: 0, y1: (i + 1) * S, look: 'gaps' }); // вплотную к забору, как и башня: в щели за ними камере тесно
    for (const x of [X0, X1]) for (const z of [Z0, Z1]) box(x - b, x + b, z - b, z + b, 0, N * S, IRON, STEEL);
    for (let i = 1; i <= N; i++) { const y = i * S; for (const z of [Z0, Z1]) box(X0 + b, X1 - b, z - b, z + b, y - .16, y, IRON, STEEL); for (const x of [X0, X1]) box(x - b, x + b, Z0 + b, Z1 - b, y - .16, y, IRON, STEEL); pane(X, y - .05, Z, [X1 - X0 - b * 2 - .02, .1, Z1 - Z0 - b * 2 - .02], { thin: true, dense: .22, color: ['#bfefff', '#c9f7dd', '#ffe6bf', '#ffd0dc'][i - 1] }); } }
  return { list, plates, signs, solids };
}
