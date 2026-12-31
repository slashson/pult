// Лампа часовщика. Стойка с противовесом, шарниры на двух щеках и пружина между ними.
// Ось рычага лежит в плоскости стойки и центра плафона. Размеры в клетках стола.
import * as T from './lib/three.js';

const { PI, sin, cos } = Math;
const brass = '#bd7e39', gold = '#efbc67', edge = '#8b5125', oxide = '#564432', black = '#212227';
const enamel = '#088265', deep = '#075244', walnut = '#7d432b';

export function lamp(b) {
  function turn(x, y, z, profile, color, kind = 'brass', n = 48) {
    b.add(new T.LatheGeometry(profile.map(p => new T.Vector2(...p)), n), color, kind, x, y, z);
  }
  const base = (profile, color, kind) => turn(0, 0, 0, profile, color, kind);
  base([[2.46, 0], [2.52, .04], [2.52, .11]], black, 'plain');
  base([[2.5, .08], [2.62, .13], [2.65, .19], [2.64, .25], [2.57, .29], [2.48, .29]], brass);
  base([[2.49, .28], [2.5, .33], [2.52, .39], [2.47, .46], [2.22, .61], [2.2, .67], [2.08, .73], [1.9, .74]], walnut, 'wood');
  base([[2.25, .59], [2.26, .63], [2.24, .66], [2.18, .67]], gold);
  base([[2.08, .72], [2.08, .76], [2.02, .8], [.92, .8]], deep, 'paint');
  base([[1.89, .799], [1.87, .814], [1.83, .814], [1.81, .799]], gold);
  base([[1.14, .79], [1.12, .85], [.95, .89], [.88, .97], [.83, 1.08], [.55, 1.11], [.46, 1.3], [.41, 1.53], [.38, 1.58], [.24, 1.61]], brass);
  base([[.32, 1.55], [.32, 1.67], [.27, 1.7], [.27, 4.65]], deep, 'paint');
  base([[.31, 4.52], [.37, 4.58], [.37, 4.82], [.32, 4.86], [.28, 4.86], [.28, 5], [.2, 5.09], [.2, 7.22], [.26, 7.25], [.26, 7.49]], brass);
  for (const y of [1.71, 4.46, 4.67, 5.03, 7.18]) {
    const r = y < 5 ? (y === 4.67 ? .38 : .305) : .23;
    turn(0, y, 0, [[r - .04, 0], [r, .02], [r, .064], [r - .04, .075]], gold, 'brass', 24);
  }
  // Бакелитовый тумблер с латунной гайкой на передней стороне.
  turn(0, .8, 1.49, [[.28, 0], [.28, .09], [.23, .14], [0, .14]], brass, 'brass', 6);
  b.add(new T.CylinderGeometry(.087, .069, .33, 12), gold, 'brass', 0, 1.06, 1.49, 0, 0, -.32);
  b.add(new T.SphereGeometry(.144, 14, 8).scale(1, 1.42, 1), '#782319', 'paint', .068, 1.25, 1.49, 0, 0, -.32);

  const angle = Math.atan2(1, 4), c = cos(angle), s = sin(angle), len = Math.hypot(4, 1);
  function arm(g, color, x, y, z, kind = 'brass') {
    b.add(g, color, kind, c * x + s * z, y, c * z - s * x, 0, angle);
  }
  const pin = (x, y, z, r, h, color, n = 18) => arm(new T.CylinderGeometry(r, r, h, n).rotateX(PI / 2), color, x, y, z);
  function bar(x, y, z, x1, y1, height, depth, color) {
    const a = Math.atan2(y1 - y, x1 - x);
    arm(new T.BoxGeometry(Math.hypot(x1 - x, y1 - y), height, depth).rotateZ(a), color, (x + x1) / 2, (y + y1) / 2, z);
  }
  const elbow = [0, 7.62], tip = [-len, 10.97], back = [1.58, 6.34];
  for (const [x, y] of [elbow, tip, back]) {
    pin(x, y, 0, .31, .75, oxide);
    for (const i of [-1, 1]) {
      pin(x, y, .39 * i, .39, .14, brass);
      pin(x, y, .48 * i, .27, .066, gold);
      pin(x, y, .55 * i, .14, .09, edge, 6);
      bar(x - .08, y - .045, .6 * i, x + .08, y + .045, .028, .014, black);
    }
  }
  for (const i of [-1, 1]) {
    bar(...back, .29 * i, ...tip, .28, .135, brass);
    bar(...back, .36 * i, ...tip, .092, .01, deep);
    bar(0, 7.55, .28 * i, -.57, 8.86, .13, .11, gold);
    bar(-.57, 8.86, .28 * i, -3.64, 10.59, .104, .11, gold);
  }
  pin(-.57, 8.86, 0, .14, .84, edge);
  pin(...back, 0, .74, .54, deep);
  for (const i of [-1, 1]) pin(...back, i * .235, .76, .07, gold);
  const coil = [];
  for (let i = 0; i <= 144; i++) {
    const t = i / 144, a = t * 32 * PI, r = .14 * Math.min(1, t * 16, (1 - t) * 16);
    coil.push(new T.Vector3(-.57 - 2.45 * t + .5 * r * sin(a), 8.86 + 1.37 * t + .866 * r * sin(a), r * cos(a)));
  }
  arm(new T.TubeGeometry(new T.CatmullRomCurve3(coil), 144, .036, 5), oxide, 0, 0, 0);
  pin(-3.02, 10.23, 0, .12, .8, edge);

  const hood = (path, color, kind, n) => turn(-4, 7.2, 1, path, color, kind, n);
  hood([[2.99, .06], [2.96, .2], [2.78, .43], [2.47, .75], [2.01, 1.18], [1.48, 1.55], [.98, 1.79], [.86, 1.89], [.83, 1.99], [.74, 2.02]], enamel, 'paint', 64);
  hood([[.52, 1.85], [.91, 1.68], [1.43, 1.42], [2.07, .96], [2.53, .52], [2.89, .02]], '#ffda85', 'bulb');
  hood([[2.88, .07], [2.9, -.016], [3, -.041], [3.04, .016], [3.02, .102], [2.93, .12]], gold, 'brass', 64);
  hood([[2.75, .43], [2.8, .424], [2.76, .47], [2.69, .5]], gold, 'brass', 64);
  hood([[.83, 1.96], [.87, 2.02], [.87, 2.12], [.76, 2.17], [.67, 2.17], [.67, 2.61], [.53, 2.67], [.47, 2.74], [.32, 2.76], [.3, 3.65]], brass);
  for (let i = 0; i < 20; i++) {
    const a = i * PI / 10;
    b.add(new T.BoxGeometry(.09, .29, .026), oxide, 'plain', -4 + .67 * sin(a), 9.59, 1 + .67 * cos(a), 0, a);
  }
  hood([[.25, .62], [.53, 1.03], [.53, 1.79], [0, 1.9]], '#f5bc63', 'bulb');
  b.add(new T.SphereGeometry(.69, 32, 16).scale(1, 1.24, 1), '#fff3bb', 'bulb', -4, 7.52, 1);
}

// Старая книга. Крышки с закруглёнными углами, корешок на бинтах. Вся позолота — геометрия.
export function book(b, w, d, h, color) {
  const x = w / 2, z = d / 2, t = .105, leaf = '#d5b986', gild = '#d4a654';
  const dim = '#' + new T.Color(color).multiplyScalar(.52).getHexString();
  function box(width, height, depth, ink, kind, u, v, k, yaw = 0) {
    b.add(new T.BoxGeometry(width, height, depth), ink, kind, u, v, k, 0, yaw);
  }
  const pages = h - 2 * t;
  box(w - .23, pages, d - .39, leaf, 'paper', 0, h / 2, -.065);
  for (const f of [.06, .12, .29, .34, .55, .58, .77, .92]) {
    box(w - .219, .013, d - .38, '#bda071', 'plain', 0, t + pages * f, -.065);
  }
  // Закладка выступает со страницы, выцветший шёлк свисает через обрез.
  box(.31, .016, .52, '#a53828', 'paint', w * .23, h * .62, -z - .085);
  box(.31, h * .38, .018, '#98261a', 'paint', w * .23, h * .43, -z - .34);

  const p = new T.Shape(), r = .12, a = x - .03, l = z - .03;
  p.moveTo(-a + r, -l);
  p.lineTo(a - r, -l); p.quadraticCurveTo(a, -l, a, -l + r);
  p.lineTo(a, l - r); p.quadraticCurveTo(a, l, a - r, l);
  p.lineTo(-a + r, l); p.quadraticCurveTo(-a, l, -a, l - r);
  p.lineTo(-a, -l + r); p.quadraticCurveTo(-a, -l, -a + r, -l);
  const cover = new T.ExtrudeGeometry(p, { depth: .045, bevelSegments: 1, bevelSize: .03, bevelThickness: .03, curveSegments: 2 }).rotateX(-PI / 2);
  for (const y of [.03, h - t + .03]) b.add(cover, color, 'leather', 0, y, 0);

  // Усечённый эллипс закрывает листы со стороны корешка.
  function rib(width, rise, u, ink, kind) {
    const arc = new T.CylinderGeometry(1, 1, width, 16, 1, false, -PI / 2, PI).scale(h * .47, 1, rise).rotateZ(PI / 2);
    b.add(arc, ink, kind, u, h * .5, z - .28);
  }
  rib(w - .045, .27, 0, color, 'leather');
  for (const u of [-x + .42, -x * .56, x * .56, x - .42]) {
    rib(.22, .31, u, dim, 'leather');
    rib(.116, .327, u, gild, 'brass');
  }
  for (const i of [-1, 1]) {
    box(w - .42, .005, .029, gild, 'brass', 0, h, i * (z - .21));
    box(.029, .005, d - .42, gild, 'brass', i * (x - .21), h, 0);
    box(w - .61, .004, .022, gild, 'brass', 0, h, i * (z - .31));
    box(.022, .004, d - .61, gild, 'brass', i * (x - .31), h, 0);
    for (const j of [-1, 1]) {
      box(.33, .009, .33, gild, 'brass', i * (x - .36), h, j * (z - .36), PI / 4);
      box(.198, .01, .198, dim, 'leather', i * (x - .36), h + .002, j * (z - .36), PI / 4);
    }
    const mid = i * (x * .78 - .21);
    b.add(new T.BoxGeometry(.39, .39, .036), gild, 'brass', mid, h / 2, z - .024, 0, 0, PI / 4);
    b.add(new T.BoxGeometry(.23, .23, .037), dim, 'leather', mid, h / 2, z - .022, 0, 0, PI / 4);
  }
  // Латунный компас с восьмиконечной розой на крышке и маленькое клеймо сбоку.
  for (const r of [.88, 1.02]) b.add(new T.RingGeometry(r - .028, r, 40), gild, 'brass', 0, h + .005, 0, -PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4, reach = i % 2 ? .72 : 1.31;
    const g = new T.ConeGeometry(.148, reach, 4).rotateX(PI / 2).scale(1, .034, 1);
    b.add(g, gild, 'brass', sin(a) * reach / 2, h + .007, cos(a) * reach / 2, 0, a);
  }
  for (let i = -2; i <= 2; i++) {
    const n = .38 - Math.abs(i) * .075;
    b.add(new T.BoxGeometry(n, n, .03), gild, 'brass', i * .52, h / 2, z - .019, 0, 0, PI / 4);
  }
}
