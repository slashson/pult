// «Перезвон». Все размеры от оси часов. Передняя крышка смотрит вдоль +Z.
// Стекла нет, секундная стрелка ходит отдельно между минутной и гайкой в z = 1.15.
import * as T from './lib/three.js';

const PI = Math.PI, H = 3.72;
const enamel = '#0b998f', edge = '#055256', gold = '#e2a04b', light = '#ffdb87', copper = '#945229', ink = '#14262b';

// Вся полиграфия на одном листе, включая тень от бортика, минутную шкалу и зерно бумаги.
function dial() {
  const paper = document.createElement('canvas');
  paper.width = paper.height = 1024;
  const c = paper.getContext('2d');
  c.translate(512, 512);
  const shade = c.createRadialGradient(-42, -38, 40, 0, 0, 510);
  for (const [k, color] of [[0, '#fff6db'], [.8, '#fceac2'], [.95, '#ebcc94'], [1, '#935929']]) shade.addColorStop(k, color);
  c.fillStyle = shade; c.fillRect(-512, -512, 1024, 1024);
  const ring = (r, color, width) => {
    c.strokeStyle = color; c.lineWidth = width; c.beginPath(); c.arc(0, 0, r, 0, 2 * PI); c.stroke();
  };
  const dot = (x, y, r, color) => {
    c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 2 * PI); c.fill();
  };
  ring(462, ink, 3); ring(470, copper, 1.5); ring(415, '#97602b', 1.5); ring(276, '#cb9e64', 1.5); ring(269, '#cb9e64', 1);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (let i = 0; i < 60; i++) {
    const a = i * PI / 30, major = i % 5 === 0;
    c.save(); c.rotate(a);
    c.fillStyle = ink;
    if (major) {
      c.fillRect(-7, -462, 14, 42);
      dot(0, -482, 9, copper); dot(0, -482, 5, '#fff6d8');
    } else c.fillRect(-2, -462, 4, 21);
    c.restore();
    if (major) {
      c.font = 'bold 118px Georgia, serif'; c.fillStyle = i === 0 ? '#ae3423' : ink;
      c.fillText(String(i / 5 || 12), 347 * Math.sin(a), -347 * Math.cos(a) + 6, 132);
    }
  }
  // Клеймо фабрики, латунный колокол под строчкой двенадцати часов.
  c.save(); c.translate(0, -193);
  c.fillStyle = copper; c.beginPath(); c.moveTo(-29, 13);
  c.bezierCurveTo(-12, 4, -26, -21, 0, -21); c.bezierCurveTo(26, -21, 12, 4, 29, 13); c.fill();
  dot(0, -22, 5, copper); dot(0, 18, 5, copper);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++) c.fillRect(side * 33, i * 7 - 7, side * (43 - 12 * i), 3);
  c.restore();
  c.font = 'bold 31px Georgia, serif'; c.fillStyle = ink; c.fillText('ПЕРЕЗВОН', 0, -135);
  c.font = 'italic 27px Georgia, serif'; c.fillStyle = copper; c.fillText('11 камней', 0, 160);
  for (const side of [-1, 1]) c.fillRect(side * 77, 160, side * 48, 2);
  // Одно и то же зерно после каждого входа в мастерскую.
  const data = c.getImageData(0, 0, 1024, 1024);
  let seed = 327;
  for (let i = 0; i < data.data.length; i += 4) {
    seed = Math.imul(seed, 1664525) + 1013904223 | 0;
    const grain = (seed >> 28) * .85;
    for (let j = i; j < i + 3; j++) data.data[j] += grain;
  }
  c.putImageData(data, 0, 0);
  const tex = new T.CanvasTexture(paper); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

// parts: стрелки и боёк ездят отдельно, сюда приходят их кисти с теми же координатами
export function clock(b, parts = {}) {
  const { minute = b, hour = b, striker = b } = parts;
  const lathe = (points, n = 64) => new T.LatheGeometry(points.map(([r, h]) => new T.Vector2(r, h)), n);
  const casing = (points, color, kind = 'brass') => b.add(lathe(points), color, kind, 0, H, 0, PI / 2);
  const pin = (r, depth, x, y, z, color, kind = 'brass', n = 24) =>
    b.add(new T.CylinderGeometry(r, r, depth, n), color, kind, x, y, z, PI / 2);
  const screw = (x, y, z, a) => {
    const dir = Math.sign(z);
    pin(.089, .045, x, y, z, gold, 'brass', 12);
    b.add(new T.BoxGeometry(.141, .024, .012), ink, 'plain', x, y, z + dir * .022, 0, 0, a);
  };
  // Штампованный корпус, кант по шву и завальцованная латунная оправа.
  casing([[0, -1.14], [2.91, -1.14], [3.04, -1.11], [3.15, -1.03], [3.2, -.89], [3.2, .74], [3.18, .86], [3.11, .96], [3.03, 1], [2.75, 1], [2.68, .94]], enamel, 'paint');
  casing([[3.18, -.82], [3.216, -.798], [3.216, -.745], [3.18, -.731]], edge, 'paint');
  casing([[3.19, .62], [3.215, .65], [3.215, .71], [3.19, .72]], gold);
  casing([[3.026, .98], [3.017, 1.055], [2.98, 1.104], [2.93, 1.126], [2.89, 1.118], [2.79, 1.063], [2.748, 1.084], [2.705, 1.079], [2.674, 1.02], [2.674, .96]], gold);
  casing([[2.89, 1.12], [2.87, 1.114], [2.855, 1.103]], copper);
  casing([[2.767, 1.08], [2.746, 1.091], [2.722, 1.09], [2.699, 1.073]], light);
  b.add(new T.CircleGeometry(2.70, 72), 'white', 'lume', 0, H, 1.02, 0, 0, 0, dial());
  for (let i = 0; i < 4; i++) {
    const a = PI * (.25 + i / 2);
    screw(2.938 * Math.cos(a), H + 2.938 * Math.sin(a), 1.142, a + .77);
  }

  // Две гранёные стрелки с узкими вставками светомассы.
  const hand = (b, angle, length, w, z) => {
    const spear = (path, depth) => {
      const s = new T.Shape(path.map(([x, y]) => new T.Vector2(x * w, y * length)));
      return new T.ExtrudeGeometry(s, { depth, bevelEnabled: false });
    };
    b.add(spear([[0, 1], [1, .77], [.4, .26], [.65, .07], [.45, -.13], [0, -.19], [-.45, -.13], [-.65, .07], [-.4, .26], [-1, .77]], .029), ink, 'paint', 0, H, z, 0, 0, angle);
    b.add(spear([[0, .899], [.51, .76], [0, .4], [-.51, .76]], .005), '#ffe4a3', 'lume', 0, H, z + .03, 0, 0, angle);
  };
  pin(.25, .043, 0, H, 1.046, copper);
  hand(hour, (2 - 9 / 60) * PI / 6, 1.64, .159, 1.044);
  hand(minute, -9 * PI / 30, 2.29, .104, 1.086);
  pin(.158, .031, 0, H, 1.123, ink);
  pin(.105, .052, 0, H, 1.169, light);
  pin(.044, .007, 0, H, 1.195, copper);

  // Три опоры. Пятки параллельны столу, латунные ножки расходятся наружу.
  const leg = lathe([[.12, 0], [.174, .065], [.171, .115], [.115, .163], [.185, .91], [.262, .935], [.264, 1.18]], 18);
  for (const side of [-1, 1]) {
    const x = side * 1.95;
    b.add(leg, gold, 'brass', x, .09, .69, 0, 0, side * .465);
    b.add(new T.CylinderGeometry(.19, .21, .12, 16), ink, 'plain', x, .06, .69);
  }
  b.add(new T.CylinderGeometry(.21, .13, .78, 16), gold, 'brass', 0, .44, -.92);
  b.add(new T.CylinderGeometry(.16, .18, .10, 16), ink, 'plain', 0, .05, -.92);

  // Колокола полые. Раструб, внутренняя латунь, мягкое ребро и гайка на макушке.
  const bell = lathe([[1.43, 0], [1.459, .075], [1.37, .16], [1.328, .34], [1.24, .59], [1.09, .81], [.84, 1.04], [.54, 1.19], [.25, 1.26], [0, 1.27]], 36);
  const inner = lathe([[0, 1.19], [.52, 1.09], [1.08, .74], [1.29, .23], [1.33, 0]], 32);
  const rim = lathe([[1.331, .055], [1.34, -.043], [1.43, -.066], [1.479, -.025], [1.479, .05], [1.443, .096]], 36);
  const rod = lathe([[.23, -.52], [.23, -.274], [.12, -.233], [.12, .94], [.17, 1.24], [.24, 1.26], [.23, 1.35], [.12, 1.37], [.126, 1.58], [.08, 1.64], [0, 1.64]], 18);
  for (const side of [-1, 1]) {
    const a = side * .514, x = 3.55 * Math.sin(a), y = H + 3.55 * Math.cos(a);
    b.add(rod, gold, 'brass', x, y, 0, 0, 0, -a);
    b.add(inner, copper, 'brass', x, y, 0, 0, 0, -a);
    b.add(bell, enamel, 'paint', x, y, 0, 0, 0, -a);
    b.add(rim, light, 'brass', x, y, 0, 0, 0, -a);
  }
  // Дужка позади бойка.
  const loop = new T.CatmullRomCurve3([[-.59, 6.72], [-.56, 7.72], [-.38, 8.19], [0, 8.31], [.38, 8.19], [.56, 7.72], [.59, 6.72]].map(([x, y]) => new T.Vector3(x, y, -.77)));
  b.add(new T.TubeGeometry(loop, 22, .071, 8), gold, 'brass', 0, 0, 0);
  striker.add(new T.CylinderGeometry(.055, .074, .78, 12), ink, 'paint', 0, 7.12, .31);
  striker.add(new T.CylinderGeometry(.16, .16, .68, 18), gold, 'brass', 0, 7.49, .31, 0, 0, PI / 2);

  // Тыльная сторона тоже в кадре, когда обходят будильник. Ключи и прорези резонатора.
  pin(2.59, .033, 0, H, -1.15, edge, 'paint', 56);
  pin(2.53, .035, 0, H, -1.17, enamel, 'paint', 56);
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3;
    screw(2.34 * Math.cos(a), H + 2.34 * Math.sin(a), -1.2, a + .4);
  }
  for (let i = -3; i <= 3; i++) {
    const w = 1.75 - i * i * .093;
    b.add(new T.BoxGeometry(w, .086, .01), edge, 'plain', 0, H - 1.2 + i * .17, -1.19);
  }
  for (const side of [-1, 1]) {
    const x = side * 1.11, y = H + .66;
    pin(.386, .033, x, y, -1.199, edge, 'paint');
    pin(.283, .09, x, y, -1.236, copper);
    pin(.114, .28, x, y, -1.357, gold);
    for (const d of [-1, 1]) b.add(new T.TorusGeometry(.23, .056, 6, 18), gold, 'brass', x + .24 * d, y + .14 * d * side, -1.49);
  }
}
