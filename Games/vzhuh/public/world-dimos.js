// «Квартира DiMos»: игрушечные машинки в настоящей квартире. Комнаты и мебель сняты с фото, двери шире, чтобы проехать туда и обратно.
// Едем по самой мебели и прыгаем с неё: столешница, табурет, дверца духовки, рабочий стол, кровать, обеденный стол, вторая кровать.
// Здесь верх вещей, края, пол, стены и бегуны. Комнаты в dimos-rooms.js, свет и шейдеры в dimos-light.js, детали и рисунки в dimos-kit.js.
// Всё в метрах квартиры: x на восток, z на юг, y от пола. Проезд проверен по треугольникам: над дорогой пусто на 8.5 метра макета.
import { T, PI, TAU, C, blend, mix, smooth, Shape, ball, cyl, cube, ring, aside, paved, ribbon, steps } from './world-kit.js';
import { M, X0, Y0, FLOOR, HIGH, EDGE, NORTH, EAST, NICHE, BEVEL, COUNTER, OVEN, DESK, BED1, TABLE, BED, SHEET, MATT, CLOTH, GLOSS, METAL, Toy, toy, mesh, mesh as sew, Cards, sheet, wall, frame, gift, sock, stick, dust, pillow, water, slipper, shoe as footwear, plushie, duckling, food, join } from './dimos-kit.js';
import { AIR, BEAT, S, L, B, ARCH, TV, SONY, mirror, bulbs, film, night, pools, rays } from './dimos-light.js';
import * as ROOM from './dimos-rooms.js';

const shady = (c, k = .22) => [blend(c, '#2f2540', k), C(c)];

/* ---------- бегуны и то, что стоит на дороге ---------- */
const robot = toy(o => { // робот-пылесос, ездит вперёд к +z
  o.of(GLOSS).cyl(0, 0, .082, .008, .04, ['#1a1a20', '#3a3a44'], .082, 30).cyl(0, 0, .078, .04, .048, ['#e8e8ec', '#ffffff'], .07, 30).cyl(0, 0, .03, .048, .058, '#2a2a32', .028, 20).of(METAL).put(ring(.079 * M, .003 * M, 5, 34), '#c8ccd6', 0, .04, 0, [PI / 2, 0, 0]).of(MATT); for (const k of [-1, 1]) o.cyl(k * .05, .01, .016, 0, .02, '#111115', .016, 10); });
const brush = toy(o => { for (let i = 0; i < 3; i++) o.rod([0, .006, 0], [Math.cos(i * 2.1) * .04, .003, Math.sin(i * 2.1) * .04], .0035, '#e8c84a', 4); });
function mover(w, { kind = 'slipper' } = {}) {
  const g = new T.Group(), { solid, glass, only } = paints(w), room = kind === 'robot' ? 3 : 1, mesh = (...v) => only(sew(...v), room); // чего не видно, того не рисуем
  if (kind === 'slipper') { const o = mesh(slipper(), solid); o.scale.setScalar(1.1); g.add(o); return { group: g, pose(d, way, time) { o.rotation.y = PI / 2 * Math.max(-1, Math.min(1, way * 3)); o.position.y = w.calm ? .1 : .1 + Math.abs(Math.sin(time * 7)) * .55 * Math.abs(way); o.rotation.x = w.calm ? 0 : -Math.sin(time * 7) * .16 * Math.abs(way); } }; }
  if (kind === 'robot') {
    const body = new T.Group(), o = mesh(robot, solid), q = mesh(brush, solid), eye = new T.Mesh(new T.CylinderGeometry(.012 * M, .012 * M, .004 * M, 14), new T.MeshBasicMaterial({ color: '#4ff0a0' })); q.position.set(.06 * M, 0, .055 * M); eye.position.set(0, .06 * M, 0); body.add(o, q, eye); g.add(body);
    return { group: g, pose(d, way, time) { body.rotation.y = PI / 2 * Math.max(-1, Math.min(1, way * 3)); q.rotation.y = w.calm ? time : time * 9; eye.material.color.setRGB(.2, .55 + .4 * Math.sin(time * 3), .4); body.position.y = w.calm ? 0 : Math.abs(Math.sin(time * 19)) * .04; } };
  }
  const f = food(kind), body = new T.Group(); g.add(body); body.add(mesh(f.solid, solid)); if (f.glass) { const q = mesh(f.glass, glass, 'glass'); q.renderOrder = 2; body.add(q); } const flame = f.lit && mesh(f.lit, new T.MeshBasicMaterial({ vertexColors: true }), 'flame'); if (flame) body.add(flame);
  // Задели: вещь качается и встаёт на место. hit: секунд с удара, way: куда толкнули
  return { group: g, pose(d, way, time, hit = 99) { const k = hit < 2.2 ? Math.sin(hit * 15) * Math.exp(-hit * 2.4) * (w.calm ? .08 : .3) : 0; body.rotation.set(k * .5, 0, k * (way || 1)); if (flame && !w.calm) flame.scale.y = 1 + .06 * Math.sin(time * 9) + .04 * Math.sin(time * 23); } };
}

/* ---------- краски: одни на весь мир ---------- */
const tile = (draw, size = 1024, repeat = true) => { const e = document.createElement('canvas'); e.width = e.height = size; draw(e.getContext('2d'), size); const m = new T.CanvasTexture(e); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 8; if (repeat) m.wrapS = m.wrapT = T.RepeatWrapping; return m; };
const DRAW = {
  // белая глянцевая плитка 60 × 30 вразбежку, серые швы, еле заметный мрамор
  floor(c, n) {
    c.fillStyle = '#8f8b8e'; c.fillRect(0, 0, n, n); const w = n / 2, h = n / 4;
    for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const x = i * w + j % 2 * w / 2 + 3, y = j * h + 3; c.save(); c.beginPath(); c.rect(x, y, w - 6, h - 6); c.clip(); c.fillStyle = ['#e6e2de', '#e0dcd9', '#ebe7e3', '#e3dfdd'][(i * 3 + j * 2 + 9) % 4]; c.fillRect(x, y, w, h);
      for (let k = 0; k < 7; k++) { const a = (k * 97 + i * 131 + j * 71 + 999) % w, b = (k * 53 + j * 37 + 400) % h; c.strokeStyle = k % 2 ? 'rgba(150,140,140,.13)' : 'rgba(255,255,255,.5)'; c.lineWidth = 2 + k * 1.7; c.beginPath(); c.moveTo(x + a - 90, y + b - 60); c.bezierCurveTo(x + a, y + b - 20, x + a + 30, y + b + 40, x + a + 130, y + b + 90); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3; c.strokeRect(x + 1, y + 1, w - 8, h - 8); c.restore(); }
  },
  desk(c, n) { c.fillStyle = '#1d1c22'; c.fillRect(0, 0, n, n); for (let i = 0; i < 900; i++) { c.fillStyle = i % 3 ? 'rgba(255,255,255,.05)' : 'rgba(0,0,0,.25)'; c.fillRect(i * 197 % n, i * 113 % n, 2 + i % 3, 2); } c.strokeStyle = 'rgba(200,205,225,.07)'; for (let i = 0; i < 26; i++) { c.lineWidth = 1 + i % 2; c.beginPath(); c.moveTo(i * 157 % n, i * 89 % n); c.lineTo(i * 157 % n + 90 - i * 7, i * 89 % n + 40); c.stroke(); } },
  table(c, n) { c.fillStyle = '#46444c'; c.fillRect(0, 0, n, n); for (let i = 0; i < 150; i++) { const y = i * 61 % n; c.strokeStyle = i % 3 ? 'rgba(20,18,26,.28)' : 'rgba(190,186,200,.13)'; c.lineWidth = 1 + i % 4; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(n * .3, y + 9, n * .7, y - 9, n, y); c.stroke(); } },
  // вафельный меховой плед: пухлые кочки рядами
  waffle(c, n) { c.fillStyle = '#b5a383'; c.fillRect(0, 0, n, n); const m = 8, q = n / m; for (let j = 0; j < m; j++) for (let i = -1; i <= m; i++) { const x = (i + .5 + j % 2 * .5) * q, y = (j + .5) * q, r = q * .62, g = c.createRadialGradient(x - r * .25, y - r * .3, r * .1, x, y, r); g.addColorStop(0, '#f2e8d6'); g.addColorStop(.55, '#e0d1b6'); g.addColorStop(1, 'rgba(196,176,142,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * .8, 0, 0, 7); c.fill(); } for (let i = 0; i < 2600; i++) { const x = i * 211 % n, y = i * 149 % n; c.strokeStyle = i % 2 ? 'rgba(255,255,255,.22)' : 'rgba(150,128,96,.16)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 7 - i % 15, y + 12); c.stroke(); } },
  // серо-бежевое стёганое покрывало с волной
  quilt(c, n) { c.fillStyle = '#c3b7b2'; c.fillRect(0, 0, n, n); const m = 16, q = n / m; for (let j = -1; j <= m; j++) { for (const [k, s, l] of [[0, 'rgba(90,76,84,.5)', 5], [6, 'rgba(255,250,246,.65)', 5], [q * .5, 'rgba(255,255,255,.22)', 14]]) { c.strokeStyle = s; c.lineWidth = l; c.beginPath(); for (let x = 0; x <= n; x += 16) c.lineTo(x, j * q + k + Math.sin(x / n * TAU * 4) * q * .55 + Math.sin(x / n * TAU) * q * .5); c.stroke(); } } },
  // бордовый плюшевый плед с кремовым узором
  plaid(c, n) { c.fillStyle = '#4a1a2e'; c.fillRect(0, 0, n, n); for (let i = 0; i < 1800; i++) { c.fillStyle = i % 2 ? 'rgba(255,190,210,.05)' : 'rgba(20,0,12,.16)'; c.fillRect(i * 173 % n, i * 101 % n, 5, 9); } c.strokeStyle = '#ecdfca'; c.lineJoin = 'miter'; const q = n / 4; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * q, y = j * q; if (j % 2) { c.lineWidth = q * .085; c.beginPath(); c.moveTo(x, y + q * .72); c.lineTo(x + q * .5, y + q * .28); c.lineTo(x + q, y + q * .72); c.stroke(); c.lineWidth = q * .05; c.beginPath(); c.moveTo(x, y + q * .92); c.lineTo(x + q * .5, y + q * .48); c.lineTo(x + q, y + q * .92); c.stroke(); } else { c.lineWidth = q * .075; c.beginPath(); c.moveTo(x + q * .12, y + q * .84); c.lineTo(x + q * .12, y + q * .16); c.lineTo(x + q * .86, y + q * .16); c.lineTo(x + q * .86, y + q * .7); c.lineTo(x + q * .4, y + q * .7); c.lineTo(x + q * .4, y + q * .44); c.lineTo(x + q * .62, y + q * .44); c.stroke(); } } },
  // чёрный камень с искрой
  stone(c, n) { c.fillStyle = '#15151b'; c.fillRect(0, 0, n, n); for (let i = 0; i < 5200; i++) { const x = i * 1033 % n, y = i * 719 % n, k = i % 13; c.fillStyle = k ? ['rgba(255,255,255,.07)', 'rgba(0,0,0,.4)', 'rgba(150,160,190,.13)'][i % 3] : 'rgba(235,240,255,.75)'; c.fillRect(x, y, k ? 2 + i % 3 : 2, k ? 2 : 2); } },
  // разделочная доска: брус к брусу, волокна вдоль
  board(c, n) { const m = 6, q = n / m; for (let i = 0; i < m; i++) { c.fillStyle = ['#c99558', '#dcb078', '#b98347', '#d3a468', '#e0b984', '#c08b50'][i]; c.fillRect(i * q, 0, q, n); for (let k = 0; k < 11; k++) { c.strokeStyle = k % 3 ? 'rgba(96,54,20,.17)' : 'rgba(255,240,210,.22)'; c.lineWidth = 1 + k % 3; const x = i * q + (k + .5) * q / 11; c.beginPath(); for (let y = 0; y <= n; y += 32) c.lineTo(x + Math.sin(y / n * TAU + i + k * .4) * 2.4, y); c.stroke(); } c.fillStyle = 'rgba(70,36,12,.45)'; c.fillRect(i * q, 0, 2, n); } },
  // кухонное полотенце в красную клетку
  check(c, n) { c.fillStyle = '#fbf6f0'; c.fillRect(0, 0, n, n); const m = 4, q = n / m; c.fillStyle = 'rgba(200,40,58,.5)'; for (let i = 0; i < m; i++) { c.fillRect(i * q, 0, q * .5, n); c.fillRect(0, i * q, n, q * .5); } c.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < n; i += 6) c.fillRect(0, i, n, 2); },
  // игровой коврик на рабочем столе: плотная ткань, еле видные линии рельефа
  mat(c, n) { c.fillStyle = '#20222e'; c.fillRect(0, 0, n, n); for (let i = 0; i < 2400; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.2)'; c.fillRect(i * 131 % n, i * 89 % n, 3, 2); } for (let k = 0; k < 9; k++) { c.strokeStyle = k % 3 ? 'rgba(96,130,220,.2)' : 'rgba(120,220,230,.26)'; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= n; x += 16) c.lineTo(x, (k + .5) * n / 9 + Math.sin(x / n * TAU + k * .9) * n * .06 + Math.sin(x / n * TAU * 2 + k) * n * .025); c.stroke(); } },
  // рождественская дорожка на обеденном столе
  runner(c, n) { c.fillStyle = '#8e1c28'; c.fillRect(0, 0, n, n); for (let i = 0; i < 1500; i++) { c.fillStyle = i % 2 ? 'rgba(255,200,190,.07)' : 'rgba(40,0,8,.16)'; c.fillRect(i * 173 % n, i * 101 % n, 7, 2); } c.fillStyle = '#efe2cc'; for (const y of [.03, .47, .53, .97]) c.fillRect(0, y * n - 4, n, 8); const star = (x, y, r) => { c.save(); c.translate(x, y); c.strokeStyle = '#efe2cc'; c.lineWidth = r * .22; for (let k = 0; k < 4; k++) { c.rotate(PI / 4); c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke(); for (const u of [-1, 1]) { c.beginPath(); c.moveTo(u * r * .5, -r * .26); c.lineTo(u * r * .76, 0); c.lineTo(u * r * .5, r * .26); c.stroke(); } } c.restore(); }; for (let i = 0; i < 2; i++) star((i + .5) * n / 2, n * .25, n * .15); for (let i = 0; i < 8; i++) { c.fillStyle = '#efe2cc'; c.save(); c.translate((i + .5) * n / 8, n * .75); c.beginPath(); c.moveTo(0, -n * .13); c.lineTo(n * .045, 0); c.lineTo(0, n * .13); c.lineTo(-n * .045, 0); c.fill(); c.restore(); } },
  // жёлтое махровое полотенце
  terry(c, n) { c.fillStyle = '#e6c04a'; c.fillRect(0, 0, n, n); for (let i = 0; i < 6000; i++) { c.fillStyle = i % 2 ? 'rgba(255,246,190,.34)' : 'rgba(150,100,10,.16)'; c.beginPath(); c.arc(i * 197 % n, i * 113 % n, 3 + i % 3, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,250,220,.75)'; for (const y of [.1, .16, .84, .9]) c.fillRect(0, y * n, n, n * .025); },
  // коричневый ворсистый ковёр
  rug(c, n) { c.fillStyle = '#3d3029'; c.fillRect(0, 0, n, n); for (let i = 0; i < 5200; i++) { const x = i * 223 % n, y = i * 157 % n; c.strokeStyle = ['rgba(120,98,84,.5)', 'rgba(24,16,14,.5)', 'rgba(86,68,58,.6)'][i % 3]; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 9 - i % 19, y + 13); c.stroke(); } },
};
let kept = null; // у каждого мира свои материалы
const paints = w => {
  if (kept?.w.deref() === w) return kept; const make = (o, d) => { const m = w.lam(o); m.defines = { [d]: 1 }; return m; }, cloth = { vertexColors: true, side: T.DoubleSide }, map = new Map(), pic = k => map.get(k) ?? map.set(k, tile(DRAW[k], ['board', 'check', 'mat', 'runner', 'terry', 'stone'].includes(k) ? 512 : 1024)).get(k), top = (k, d) => make({ map: pic(k), ...cloth }, d);
  return kept = { w: new WeakRef(w), only: sight(), solid: w.lam({ vertexColors: true }), glass: make({ vertexColors: true, transparent: true, side: T.DoubleSide, depthWrite: false }, 'GLASS'), mirror: make({ vertexColors: true }, 'MIRROR'), bright: new T.MeshBasicMaterial({ vertexColors: true }),
    floor: make({ map: pic('floor'), vertexColors: true, transparent: true, depthWrite: false }, 'FLOOR'), ...Object.fromEntries(['stone', 'desk', 'table', 'board'].map(k => [k, top(k, 'SATIN')])), ...Object.fromEntries(['waffle', 'quilt', 'plaid', 'rug', 'check', 'mat', 'runner', 'terry'].map(k => [k, top(k, 'PLUSH')])) };
};

/* ---------- по чему едем ---------- */
const TOPS = [ // [x0, z0, x1, z1, высота, чем покрыто, метров на рисунок, край вещей]
  [4.2, NORTH, 7.55, .6, COUNTER, 'stone', .9, 'counter'], [4.2, .6, 5.27, 2.12, COUNTER, 'stone', .9, 'counter'], [.12, .5, 3.25, 2.24, DESK, 'desk', 1.4, 'desk'], [.1, 2.6, 1.945, 5.28, BED1, 'waffle', .62, 'bed1'],
  [.4, 7, 1.68, 9.6, TABLE, 'table', 1.1, 'table'], [5.95, 10.26, 8.4, 12.2, BED, 'quilt', .62, 'bed2'], [5.27, 1.3, 6.02, 2.15, OVEN], [5.1, 2.15, 6.02, 2.84, OVEN]]; // последние два: табурет и дверца духовки, верх у них свой
const topAt = (x, z, gap = .02) => TOPS.find(([x0, z0, x1, z1]) => x > x0 - gap && x < x1 + gap && z > z0 - gap && z < z1 + gap);
const spotAt = (track, s, d = 0, out = {}) => { const p = aside(track, s, d, track.shelf(s), out); p.X = p.x / M + X0; p.Z = p.z / M + Y0; p.h = topAt(p.X, p.Z)?.[4] ?? 0; return p; };
const flatAt = (track, s) => { const p = spotAt(track, s); return Math.abs(p.y - p.h * M) < .06; }; // дорога лежит на вещи, а не поднимается
// Подъём на вторую кровать: единственное место, где лежать не на чем. Там свисает плед
const climbs = track => { const out = [], n = Math.round(track.length / 2); let from = null; for (let i = 0; i <= n; i++) { const s = i * 2, up = s < track.length && !flatAt(track, s) && paved(track, s); if (up && from === null) from = s; if (!up && from !== null) { if (s - from > 24) out.push([Math.max(0, from - 5), Math.min(track.length, s + 3)]); from = null; } } return out; };
// Там, где дорога чуть ниже верха кровати, матрас продавлен по дороге
const press = track => { const at = []; track.lanes.forEach(b => { for (let i = 0; i < b.x.length; i++) { const s = b.s + i / b.count * b.len, x = b.x[i] / M + X0, z = b.z[i] / M + Y0, t = topAt(x, z, .35), y = b.y[i] + track.shelf(s, b.i); if (t?.[5] === 'quilt' && y < t[4] * M - .02 && y > .4) at.push([b.x[i], b.z[i], y, (b.i ? b.edge : EDGE) + 1.6]); } });
  return (x, z, y) => { let low = y; for (const [a, b, h, e] of at) { const d = Math.hypot(x - a, z - b); if (d < e + 5) low = Math.min(low, mix(h - .1, y, smooth(d, e, e + 5))); } return low; }; };
const dent = (g, hole, h) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i) - X0 * M, z = p.getZ(i) - Y0 * M; p.setY(i, y - (h * M - hole(x, z, h * M)) * Math.min(1, Math.max(0, y / (h * M)))); } g.computeVertexNormals(); return g; };
// Верх столов и кроватей: рисунок в метрах квартиры, края темнее
function tops(w, lay, hole) {
  const m = paints(w);
  TOPS.forEach(([x0, z0, x1, z1, h, k, size], q) => {
    if (!k) return; const soft = m[k].defines.PLUSH, r = soft ? .035 : 0, n = k === 'quilt' ? 64 : 12, W = x1 - x0 - r * 2, D = z1 - z0 - r * 2, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, g = q === 1 ? new T.ShapeGeometry(new T.Shape(BEVEL.map(([x, z]) => new T.Vector2((x - mx) * M, (mz - z) * M)))).rotateX(-PI / 2) : new T.PlaneGeometry(W * M, D * M, n, n).rotateX(-PI / 2), p = g.attributes.position, uv = g.attributes.uv, c = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) / M, z = p.getZ(i) / M, e = Math.min(W / 2 - Math.abs(x), D / 2 - Math.abs(z)), t = q < 2 ? 1 : .8 + .2 * smooth(e, 0, .25); uv.setXY(i, (x + mx) / size, -(z + mz) / size); c.push(t, t, t); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.translate(mx * M, h * M, mz * M); lay(k, k === 'quilt' ? dent(g, hole, h) : g);
  });
}
// Плоский кусок ткани или доска. x0…z1 до поворота вокруг середины, h: на чём лежит, tone: чем темнить
const patch = (x0, z0, x1, z1, h, size, turn = 0, tone = 1) => { const g = new T.PlaneGeometry((x1 - x0) * M, (z1 - z0) * M, 8, 8), uv = g.attributes.uv, c = []; for (let i = 0; i < uv.count; i++) { const e = Math.min(uv.getX(i), 1 - uv.getX(i), uv.getY(i), 1 - uv.getY(i)), t = tone * (e < .01 ? .72 : 1); c.push(t, t, t); uv.setXY(i, uv.getX(i) * (x1 - x0) / size, uv.getY(i) * (z1 - z0) / size); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g.rotateX(-PI / 2).rotateY(turn).translate((x0 + x1) / 2 * M, h * M, (z0 + z1) / 2 * M); };
const hang = (x0, x1, z, h, long, size, way) => { const g = new T.PlaneGeometry((x1 - x0) * M, long * M, 6, 6), uv = g.attributes.uv, p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const t = .5 - p.getY(i) / M / long, k = 1 - .3 * t; uv.setXY(i, uv.getX(i) * (x1 - x0) / size, uv.getY(i) * long / size); p.setZ(i, (.012 + .03 * Math.sin(t * 2.2)) * M); c.push(k, k, k); } g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); if (way < 0) g.rotateY(PI); g.translate((x0 + x1) / 2 * M, (h - long / 2) * M, z * M); g.computeVertexNormals(); return g; };
// Полоса вдоль дороги с боками до пола: свисающий плед, полотенце, доска у края. lane: по какой полосе, thick: толщина вместо свисания, half: полширины
function strip(track, from, to, { lane = 0, half = EDGE, size = .8, thick = 0, off }) {
  const b = track.lanes[lane], y = s => track.at(s, {}, lane).y + track.shelf(s, lane), up = s => track.shelf(s, lane), down = s => thick ? up(s) - thick : up(s) - y(s) + FLOOR + .02, puff = s => up(s) + 1.2 + .2 * Math.sin(s * .5), list = steps(from, to, thick ? 1 : 1.4), e = half;
  const row = thick ? [[-e, down, .55], [-e, up, .9], [-e + .5, up, 1], [e - .5, up, 1], [e, up, .9], [e, down, .55]] : [[-e - 3, down, .5], [-e - 2.2, s => Math.max(down(s), up(s) - .5), .72], [-e - 1.4, puff, 1], [-e - .6, puff, 1], [-e, up, .74], [-e + 1.2, up, 1], [0, up, 1], [e - 1.2, up, 1], [e, up, .74], [e + .6, puff, 1], [e + 1.4, puff, 1], [e + 2.2, s => Math.max(down(s), up(s) - .5), .72], [e + 3, down, .5]];
  const g = ribbon(track, list, row.map(([d, q, t]) => ({ d, up: q, u: d / (size * M), c: new T.Color(t, t, t) })), { tile: size * M, lift: .04, lane }); g.computeVertexNormals(); return g.translate(-off[0], -off[1], -off[2]);
}
// Взлёт сделан из того, что лежит под ногами: коврик у двери, коробка от пиццы, подарок. Картинка с листа art, бока сплошные
function takeoffs(w, art, o, off) {
  const { track } = w, looks = [['doormat', '#1b191c'], ['pizza', '#b98d58'], ['wrap', '#7d1822']]; let n = 0;
  for (const r of track.ramps) { if (!r.fly) continue; const [cell, tone] = looks[n++ % 3], up = s => r.high * Math.max(0, Math.min(1, (s - r.s) / r.len)), list = steps(r.s, r.s + r.len, 1.6), e = EDGE + .3, home = g => g.translate(-off[0], -off[1], -off[2]);
    const g = ribbon(track, list, [-e, -e / 3, e / 3, e].map(d => ({ d, up, u: .5 + d / e / 2 })), { tile: r.len, lift: .05 }), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) - r.s / r.len); art.skin(cell, home(g), 0, 0, 0);
    const side = home(ribbon(track, list, [{ d: -e, up: -.05 }, { d: -e, up }], { lift: .04 })), other = home(ribbon(track, list, [{ d: e, up }, { d: e, up: -.05 }], { lift: .04 })); for (const q of [side, other]) { q.computeVertexNormals(); o.put(q, tone); }
    const s = r.s + r.len, p = [[-e, -.05], [e, -.05], [e, r.high], [-e, r.high]].map(([d, h]) => aside(track, s, d, h + .04, {})), back = new T.BufferGeometry(); back.setAttribute('position', new T.Float32BufferAttribute(p.flatMap(q => [q.x, q.y, q.z]), 3)); back.setIndex([0, 2, 1, 0, 3, 2]); back.computeVertexNormals(); o.put(home(back), blend(tone, '#ffffff', .12)); }
}

/* ---------- края: вместо бортика вещи, которым тут место, и гирлянда ---------- */
// Каждая вещь лежит вдоль дороги: long вдоль (по z), deep поперёк, метры квартиры. Низ на нуле
// Размер вещь меряет сама: сдвигаем её на середину, long и deep не меньше настоящих, чтобы ничего не торчало на дорогу
const item = (long, deep, f) => { let made; const get = () => { if (made) return made; const o = toy(f), p = o.s.p, b = [9e9, -9e9, 9e9, -9e9]; for (let i = 0; i < p.length; i += 3) { b[0] = Math.min(b[0], p[i]); b[1] = Math.max(b[1], p[i]); b[2] = Math.min(b[2], p[i + 2]); b[3] = Math.max(b[3], p[i + 2]); }
  const x = (b[0] + b[1]) / 2, z = (b[2] + b[3]) / 2; for (let i = 0; i < p.length; i += 3) { p[i] -= x; p[i + 2] -= z; } return made = { o, long: Math.max(long, (b[3] - b[2]) / M + .02), deep: Math.max(deep, (b[1] - b[0]) / M) }; }; return { get o() { return get().o; }, get long() { return get().long; }, get deep() { return get().deep; } }; };
const rodZ = (o, r, a, b, c, x = 0, y = r, n = 8) => o.rod([x, y, a], [x, y, b], r, c, n), lie = [PI / 2, 0, 0];
const flask = (c = '#9fdcc6', cap = '#6fd04a') => item(.33, .08, o => o.add(water(c, cap), 0, -.15, lie, .038));
const roll = (a, b, r = .05, kind = CLOTH) => item(.4, r * 2, o => o.of(kind).put(new T.CapsuleGeometry(r * M, (.4 - r * 1.6) * M, 4, 12), typeof a === 'function' ? a : (x, y) => blend(a, b, .5 + .5 * Math.sin(y / M * 46)), 0, r * .8, 0, lie, [1, 1, .8]));
const shoe = (...look) => item(.3, .11, o => o.add(footwear(...look), 0, 0));
const present = (c, d, s = .15) => item(s + .03, s, o => o.add(gift(s, c, d, .7), 0, 0, .12));
const bauble = c => item(.12, .1, o => o.of(METAL).ball(0, .046, 0, .046, [blend(c, '#2a1020', .4), blend(c, '#ffffff', .2)], 1, 16).cyl(0, 0, .012, .088, .102, '#d8b45a', .012, 8));
const tapok = item(.28, .11, o => o.add(slipper(), 0, 0, 0, 0, 1.05));
const board = c => item(.36, .06, o => o.of(CLOTH).soft(-.012, -.17, .012, .1, 0, .16, shady(c), .01, [0, 0, .5]).soft(-.012, .09, .012, .18, .06, .1, shady(c), .01, [0, 0, .5]));
const spoon = item(.34, .07, o => { o.of(CLOTH); rodZ(o, .01, -.16, .08, shady('#d8ac70'), 0, .014); o.ball(0, .018, .12, .03, shady('#e0b880'), [1, .5, 1.6], 12); });
const jar = (c, d = '#c9463a') => item(.09, .08, o => o.of(GLOSS).cyl(0, 0, .034, 0, .08, shady(c), .034, 16).of(MATT).cyl(0, 0, .0345, .02, .055, '#f6efe0', .0345, 16).cyl(0, 0, .035, .08, .1, d, .034, 16));
const pack = (c, d) => item(.2, .07, o => o.of(MATT).box(-.03, -.09, .03, .09, 0, .055, c).box(.03, -.07, .0304, .07, .012, .042, d).box(-.0304, -.07, -.03, .07, .012, .042, d));
const eggs = item(.3, .13, o => { o.of(CLOTH).soft(-.055, -.14, .055, .14, 0, .03, shady('#b3a88f'), .012); for (let i = 0; i < 12; i++) o.of(i % 5 === 3 ? CLOTH : MATT).ball((i % 2 - .5) * .05, .042, -.115 + (i >> 1) * .046, .021, i % 5 === 3 ? '#8f8570' : ['#d8a878', '#f4dcc0'], 1.2, 9); });
const fruit = (c, d) => item(.1, .09, o => o.of(CLOTH).ball(0, .04, 0, .043, shady(c), .93, 12).cyl(0, 0, .005, .076, .088, d, .004, 5));
const onion = item(.1, .09, o => o.of(GLOSS).ball(0, .038, 0, .042, ['#8a4a1a', '#e8b060'], .9, 12).cyl(0, 0, .012, .07, .1, ['#c88a3a', '#f0d8a0'], .002, 7));
const lid = item(.19, .19, o => o.of(METAL).spin([[0, .03], [.05, .026], [.082, .01], [.088, 0]].reverse(), 0, 0, 0, '#c8ccd4', 26).of(MATT).cyl(0, 0, .014, .028, .05, '#1c1c22', .018, 12));
const keys = item(.13, .08, o => { o.of(METAL).put(ring(.02 * M, .0028 * M, 5, 16), '#d8dce4', 0, .004, -.035, lie); for (const a of [-.4, .1, .6]) o.add(toy(q => q.of(METAL).box(-.004, 0, .004, .06, .002, .006, '#c8a85a').cyl(0, .012, .012, .002, .006, '#d8b86a', .012, 12)), 0, -.025, a); });
const glove = c => item(.2, .1, o => { o.of(CLOTH).soft(-.035, -.09, .035, .03, 0, .035, shady(c), .017); for (let i = 0; i < 4; i++) o.soft(-.035 + i * .018, .02, -.018 + i * .018, .1 - Math.abs(i - 1.5) * .012, .002, .026, shady(c), .008); o.soft(.03, -.03, .052, .035, .002, .026, shady(c), .008, [0, .5, 0]).box(-.038, -.1, .038, -.07, 0, .038, blend(c, '#ffffff', .3)); });
const brolly = c => item(.5, .06, o => { o.of(CLOTH).put(cyl(.027 * M, .01 * M, .32 * M, 9), shady(c), 0, .027, -.12, lie).of(METAL); rodZ(o, .005, -.24, .26, '#c4c8d4', 0, .027, 6); o.of(GLOSS).put(ring(.026 * M, .008 * M, 5, 10, PI), '#1c1b20', .026, .027, -.24, [-PI / 2, 0, PI]); });
const parcel = item(.3, .15, o => o.of(MATT).box(-.07, -.14, .07, .14, 0, .1, shady('#c89a62')).box(-.012, -.141, .012, .141, .1, .101, '#e8d8b4').box(.022, .03, .06, .11, .1, .1012, '#ffffff').box(-.0705, -.04, -.07, .04, .03, .065, '#7a5a34'));
const fork = item(.23, .04, o => { o.of(METAL); rodZ(o, .006, -.11, .05, '#d8dce6', 0, .01, 6); o.box(-.016, .045, .016, .065, .006, .013, '#d8dce6'); for (const x of [-.013, -.0045, .0045, .013]) o.box(x - .0025, .06, x + .0025, .108, .006, .012, '#e8ebf2'); });
const knife = item(.25, .04, o => o.of(METAL).soft(-.008, -.12, .008, -.01, .002, .016, '#d0d4de', .005).box(-.011, -.01, .009, .12, .006, .01, '#eef2f8'));
const corks = item(.1, .05, o => { o.of(CLOTH); for (const [x, z, a] of [[0, -.025, .3], [.01, .025, 2]]) o.put(cyl(.013 * M, .011 * M, .04 * M, 10), ['#b8854a', '#f0cc98'], x, .012, z, [PI / 2, 0, a]); });
const napkin = item(.26, .06, o => o.of(CLOTH).put(new T.CapsuleGeometry(.024 * M, .19 * M, 4, 12), (x, y) => Math.floor(y / M * 90 + 50) % 2 ? '#fff4f0' : '#dd5a64', 0, .021, 0, lie).of(METAL).put(ring(.026 * M, .004 * M, 6, 18), '#e0b84a', 0, .022, 0));
const tealight = item(.08, .08, o => o.of(METAL).cyl(0, 0, .03, 0, .022, '#c8ccd6', .03, 16).of(MATT).cyl(0, 0, .027, .022, .023, '#fff6e0', .027, 14));
const shot = item(.07, .06, o => o.of(GLOSS).spin([[0, 0], [.018, 0], [.024, .055], [.021, .055], [.016, .012], [0, .012]], 0, 0, 0, ['#b8d0dc', '#ffffff'], 14));
const eat = (kind, long, size = 1) => { const q = item(long, long, o => o.add(food(kind).solid, 0, 0, 0, 0, size)); return { long, deep: long, get o() { return q.o; }, get glass() { const f = food(kind); return f.glass && toy(o => o.add(f.glass, 0, 0, 0, 0, size)); } }; };
const wineLying = item(.32, .08, o => o.add(food('green').solid, 0, -.15, lie, .037));
const gold = item(.07, .06, o => { o.of(METAL); for (const [x, z] of [[0, -.018], [.006, .018]]) o.ball(x, .016, z, .0165, ['#8a5a14', '#ffd76a'], .95, 9); });
const bigsock = c => item(.3, .15, o => o.add(sock(c), 0, -.02, 0, 0, 1.2));
const sticks = item(.16, .13, o => { for (let i = 0; i < 6; i++) o.add(stick, (i < 3 ? i - 1 : i < 5 ? i - 3.5 : 0) * .038, 0, (i % 2 - .5) * .1, i < 3 ? 0 : i < 5 ? .032 : .064, 1.4); });
const stub = item(.06, .05, o => o.add(stick, 0, 0, [PI / 2 + .06, .5, .05], .1, 1.35));
const coins = item(.09, .08, o => { o.of(METAL); for (let i = 0; i < 4; i++) o.cyl(Math.sin(i * 2) * .006, Math.cos(i * 2) * .006, .032, i * .01, i * .01 + .009, i % 2 ? '#e0b048' : '#c8ccd6', .032, 18); });
const fluff = item(.15, .11, o => o.add(dust(.05, 3), 0, 0));
const remote = item(.2, .06, o => { o.of(GLOSS).soft(-.022, -.09, .022, .09, 0, .02, '#1b1b22', .008).of(MATT); for (let i = 0; i < 10; i++) o.ball((i % 2 - .5) * .02, .02, -.07 + (i >> 1) * .026, .006, i ? '#c4c8d4' : '#ff4a5a', .5, 6); });
const cable = c => item(.34, .05, o => o.of(GLOSS).wire([[0, .008, -.17], [.016, .008, -.1], [-.014, .008, -.03], [.016, .008, .05], [-.01, .008, .12], [0, .008, .17]], .007, c, 22, 6));
const mouse = item(.13, .07, o => o.of(GLOSS).ball(0, .012, 0, .036, ['#1a1a20', '#3a3a44'], [.8, .75, 1.45], 14).of(MATT).box(-.002, .012, .002, .042, .03, .04, '#7a7a86'));
const phones = item(.2, .17, o => { o.of(GLOSS).put(ring(.07 * M, .009 * M, 7, 22, PI), ['#1a1a20', '#3a3a44'], 0, .02, 0, [-PI / 2, 0, 0]); for (const k of [-1, 1]) o.of(CLOTH).cyl(k * .07, .012, .036, 0, .036, '#24242b', .034, 18).of(METAL).cyl(k * .07, .012, .024, .036, .04, '#a8acb8', .022, 16); });
const notes = (c, h = .025) => item(.22, .11, o => o.of(MATT).box(-.05, -.105, .05, .105, 0, h * .15, c).box(-.047, -.102, .049, .102, h * .15, h * .85, '#f2ecdf').box(-.05, -.105, .05, .105, h * .85, h, c).box(.036, -.106, .04, .106, h * .85, h + .001, '#1c1c22'));
const mic = item(.24, .06, o => { o.of(GLOSS).put(cyl(.012 * M, .017 * M, .15 * M, 14), ['#1a1a20', '#3a3a44'], 0, .024, -.11, lie).of(METAL).ball(0, .026, .068, .027, '#a8acb8', 1, 14); });
const duck = item(.11, .09, o => o.add(duckling, 0, 0));
const lighter = c => item(.1, .04, o => o.of(GLOSS).soft(-.01, -.035, .01, .02, 0, .013, c, .005).of(METAL).box(-.009, .02, .009, .036, .001, .012, '#d8dce4'));
const knobs = item(.2, .1, o => { o.of(GLOSS).soft(-.042, -.09, .042, .09, 0, .035, ['#6a1a20', '#b8303a'], .008).of(METAL); for (let i = 0; i < 4; i++) o.cyl(-.005, -.06 + i * .04, .011, .035, .045, '#d8dce4', .01, 12); });
const plush = (c, more) => item(.17, .13, o => o.add(plushie(c, more), 0, 0, 0, 0, 1.05));
const cushion = (c, w = .28, h = .11) => item(w + .02, w * .4, o => o.add(pillow(w, h, shady(c)), 0, 0, 0, 0, [.42, 1, 1]));
const santa = item(.24, .12, o => o.of(CLOTH).put(cyl(.055 * M, .012 * M, .17 * M, 14), ['#8f1620', '#d8323c'], 0, .05, -.05, [PI / 2 - .12, 0, 0]).put(ring(.052 * M, .018 * M, 7, 16), '#ffffff', 0, .052, -.055, [-.1, 0, 0]).ball(.01, .03, .13, .024, '#ffffff', 1, 9));
const BURG = (x, y) => { const v = Math.abs((y / M * 9 + 60) % 1 - .5), a = Math.atan2(x, 1); return v < .13 || Math.abs(v - .32 + .05 * Math.sin(a * 6)) < .05 ? '#e8dac4' : '#4a1a2e'; };
// Кухня: то, что бывает на столешнице
const mug = (c, d = '#5a3420') => item(.12, .09, o => o.of(GLOSS).spin([[0, 0], [.034, 0], [.038, .01], [.038, .085], [.033, .085], [.033, .07], [0, .07]], 0, 0, 0, shady(c), 18).cyl(0, 0, .032, .066, .07, d, .032, 16).put(ring(.022 * M, .007 * M, 6, 12), shady(c), 0, .043, .046, [0, PI / 2, 0]));
const shaker = (c, cap = '#c8ccd6') => item(.06, .05, o => o.of(GLOSS).cyl(0, 0, .02, 0, .07, c, .017, 12).of(METAL).cyl(0, 0, .018, .07, .09, cap, .013, 12));
const grinder = item(.07, .07, o => o.of(CLOTH).spin([[0, 0], [.03, 0], [.032, .02], [.018, .06], [.026, .11], [.028, .14], [.012, .155], [.02, .175], [.012, .195], [0, .2]], 0, 0, 0, ['#6a3a1c', '#b87440'], 14));
const spices = item(.24, .06, o => { for (let i = 0; i < 4; i++) { const z = -.09 + i * .06; o.of(GLOSS).cyl(0, z, .024, 0, .062, ['#c8481c', '#d8a81c', '#5a7a2a', '#7a4a2a'][i], .024, 12).of(MATT).cyl(0, z, .025, .062, .08, '#22222a', .025, 12); } });
const ginger = item(.17, .12, o => o.of(CLOTH).flat([[-.022, -.075], [-.05, -.07], [-.05, -.045], [-.026, -.015], [-.03, .012], [-.066, .012], [-.066, .04], [-.03, .045], [-.03, .07], [0, .088], [.03, .07], [.03, .045], [.066, .04], [.066, .012], [.03, .012], [.026, -.015], [.05, -.045], [.05, -.07], [.022, -.075], [0, -.04]], .014, ['#9a5a24', '#c98440'], 0, .001, 0, [-PI / 2, 0, PI], .003).of(MATT).ball(-.012, .018, -.062, .005, '#ffffff', .6, 6).ball(.012, .018, -.062, .005, '#ffffff', .6, 6).ball(0, .018, -.02, .006, '#d8303c', .6, 6).ball(0, .018, .005, .006, '#3f9a4a', .6, 6).wire([[-.018, .018, -.045], [0, .018, -.038], [.018, .018, -.045]], .003, '#ffffff', 8, 4));
const cutter = c => item(.1, .1, o => o.of(METAL).wire(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? .022 : .046; return [Math.cos(a) * r, .014, Math.sin(a) * r]; }), .0045, c, 40, 4, true));
const roller = item(.42, .07, o => { o.of(CLOTH).put(cyl(.03 * M, .03 * M, .26 * M, 14), shady('#dcb47c'), 0, .031, -.13, lie); for (const k of [-1, 1]) o.put(cyl(.012 * M, .015 * M, .07 * M, 9), shady('#b87a40'), 0, .031, k > 0 ? .13 : -.2, lie); });
const whisk = item(.3, .07, o => { o.of(METAL).put(cyl(.009 * M, .009 * M, .14 * M, 9), '#c8ccd6', 0, .026, -.15, lie); for (let i = 0; i < 4; i++) { const a = i / 4 * PI; o.wire([[0, .026, -.01], [Math.cos(a) * .026, .026 + Math.sin(a) * .024, .05], [Math.cos(a) * .024, .026 + Math.sin(a) * .022, .1], [0, .026, .13], [-Math.cos(a) * .024, .026 - Math.sin(a) * .022, .1], [-Math.cos(a) * .026, .026 - Math.sin(a) * .024, .05]], .0022, '#dfe3ea', 22, 4, true); } });
const garlic = item(.09, .08, o => { o.of(CLOTH).ball(0, .028, 0, .032, ['#cfc4b8', '#fbf6ee'], .85, 10).cyl(0, 0, .009, .05, .085, '#e8dccb', .004, 6); });
const lemon = item(.1, .07, o => o.of(CLOTH).ball(0, .03, 0, .031, ['#c8980e', '#ffdc3a'], [1, 1, 1.35], 12).ball(0, .03, .043, .008, '#e8b820', 1, 6));
const tin = (c, d) => item(.1, .09, o => o.of(METAL).cyl(0, 0, .037, 0, .1, '#c8ccd4', .037, 18).of(MATT).cyl(0, 0, .0376, .01, .09, c, .0376, 18).cyl(0, 0, .0379, .035, .062, d, .0379, 18));
const butter = item(.16, .1, o => o.of(MATT).soft(-.045, -.075, .045, .075, 0, .01, '#e8e4dc', .004).of(CLOTH).soft(-.03, -.055, .03, .05, .01, .05, ['#e0b83a', '#fff0a0'], .006));
// Рабочий стол
const pen = c => item(.17, .03, o => o.of(GLOSS).put(cyl(.0065 * M, .0065 * M, .13 * M, 8), c, 0, .008, -.075, lie).of(METAL).put(cyl(.0065 * M, .0015 * M, .02 * M, 8), '#d8dce4', 0, .008, .055, lie));
const stickers = item(.1, .1, o => o.of(MATT).box(-.04, -.04, .04, .04, 0, .02, ['#d8b820', '#ffe45a']).box(-.025, -.02, .02, -.016, .02, .0205, '#4a4a58').box(-.025, -.005, .026, -.001, .02, .0205, '#4a4a58'));
const pick = c => item(.05, .04, o => o.of(GLOSS).flat([[-.013, .012], [0, .016], [.013, .012], [0, -.018]], .003, c, 0, .001, 0, [-PI / 2, 0, .4], .001));
const stickUsb = item(.08, .03, o => o.of(GLOSS).soft(-.011, -.035, .011, .015, 0, .012, ['#a81c2a', '#f0404e'], .003).of(METAL).box(-.008, .015, .008, .034, .002, .009, '#d8dce4'));
const pad = item(.2, .14, o => { o.of(MATT).puff(-.05, -.055, .05, .055, .004, .042, ['#c8c8ce', '#ffffff'], .02, .004).puff(-.045, -.09, .055, -.045, 0, .04, ['#c8c8ce', '#ffffff'], .022, .003, [0, .25, 0]).puff(-.045, .045, .055, .09, 0, .04, ['#c8c8ce', '#ffffff'], .022, .003, [0, -.25, 0]).of(GLOSS); for (const [x, z] of [[-.012, -.03], [.02, .026]]) o.cyl(x, z, .011, .04, .054, '#1a1a20', .013, 12); for (const [x, z, c] of [[-.026, .058, '#4a8af0'], [-.012, .07, '#f05a5a'], [-.012, .046, '#e8b83a'], [.002, .058, '#4fc06a']]) o.ball(x, .043, z, .006, c, .6, 7); });
const barbell = item(.3, .11, o => { o.of(METAL).put(cyl(.014 * M, .014 * M, .14 * M, 10), '#c8ccd4', 0, .05, -.07, lie).of(CLOTH); for (const k of [-1, 1]) o.put(cyl(.05 * M, .05 * M, .06 * M, 8), ['#17171c', '#3a3a44'], 0, .05, k > 0 ? .07 : -.13, lie); });
const tie = c => item(.09, .08, o => o.of(CLOTH).put(ring(.026 * M, .008 * M, 6, 18), c, 0, .009, 0, lie, [1, 1.15, 1]));
const loop = (c, n = 3) => item(.17, .15, o => { o.of(GLOSS); for (let i = 0; i < n; i++) o.put(ring((.055 - i * .004) * M, .0055 * M, 5, 24), c, i * .004, .006 + i * .009, i * .003, lie, [1, 1.15, 1]); });
const sock1 = c => item(.24, .12, o => o.add(sock(c), 0, -.02, .1, 0, .95));
const SETS = {
  none: [], // табурет и дверца духовки: края держит сама вещь
  counter: [mug('#f4f2ee'), spices, fruit('#e8791c', '#4d7a2a'), ginger, spoon, jar('#a8562a'), garlic, onion, eggs, grinder, shaker('#f6f4f0'), shaker('#2a2a30'), lemon, cutter('#d84a5a'), roller, tin('#c8303c', '#f2e2b8'), whisk, butter, mug('#c8303c', '#f0e4d0'), ginger, jar('#5f7a35', '#2a2a30'), cutter('#4a9a6a'), lid],
  kitchen: [tapok, tapok, fruit('#e8791c', '#4d7a2a'), flask('#dfeee8', '#4a8ad8'), onion, spoon, pack('#f2c51f', '#c9301f'), lemon],
  studio: [barbell, sock1('#3a3a44'), loop('#1c1c24'), shoe('#ece8e2', '#f8f6f2', 0, '#2f8f5a'), shoe('#ece8e2', '#f8f6f2', 0, '#2f8f5a'), flask('#c8e4f0', '#e8e8ee'), notes('#26262e'), loop('#d8d8de', 2), sock1('#d8d4ce'), phones, cushion('#1d4a38'), pad],
  hall: [shoe('#2a2830', '#121216', .12), shoe('#2a2830', '#121216', .12), glove('#7a7680'), shoe('#ece8e2', '#f8f6f2', 0, '#d8404e'), shoe('#ece8e2', '#f8f6f2', 0, '#d8404e'), keys, parcel, brolly('#26262e'), shoe('#8a8f9a', '#ffffff', 0, '#e8c81f'), shoe('#8a8f9a', '#ffffff', 0, '#e8c81f'), glove('#1f1e24'), glove('#1f1e24'), bauble('#e0b45a'), shoe('#a8743c', '#5a3a1e', .1), shoe('#a8743c', '#5a3a1e', .1), coins],
  desk: [mug('#17171c'), pen('#2a4a9a'), cable('#2a2a32'), stickers, mouse, phones, pick('#d8404e'), lighter('#e8c81f'), notes('#c9b68e', .03), loop('#26262e'), duck, stickUsb, mic, pen('#1c1c22'), knobs, pick('#4a9ad8'), lighter('#d8d8de'), pad],
  bed1: [roll('#d9c8a8', '#fffaf0', .055), santa, sock1('#d8d4ce'), roll('#d9c8a8', '#fffaf0', .055), pad, remote, roll('#dcdcdc', '#ffffff', .045), notes('#4a6a8a', .03), cushion('#1d4a38'), loop('#f4f4f8', 2), roll('#d9c8a8', '#fffaf0', .055), tie('#1c1c22')],
  bed2: [roll('#a89c98', '#d8cdc8', .05), roll(BURG, null, .055), plush('#8a5a34', { bow: '#c8323c' }), roll('#a89c98', '#d8cdc8', .05), roll('#d8b94a', '#f6e08a', .042), plush('#f2ece2', { ears: 'long' }), roll('#a89c98', '#d8cdc8', .05), roll(BURG, null, .055), plush('#c8b49a', { ears: 'flop' })],
  table: [fork, knife, napkin, eat('mandarin', .16, .75), gold, shot, corks, eat('wine', .1, .75), tealight, wineLying, knife, fork, eat('cola', .1, .7), gold, napkin, lighter('#3a8ad8')],
  sofa: [bigsock('#d8d4ce'), stub, stub, sticks, fluff, coins, stub, bigsock('#3a3a44'), remote, stub, sticks, fluff, stub, coins, tapok],
  living: [present('#8f1f26', '#e9dcc0'), bauble('#e0b45a'), bauble('#b8706a'), tapok, tapok, flask(), bauble('#f0e0c0'), present('#efe3cc', '#b5282e', .13), remote, bauble('#e0b45a'), fruit('#e8791c', '#4d7a2a')],
};
const zone = (x, z, y) => { const t = topAt(x, z, .05); if (t && Math.abs(t[4] * M - y) < .3) return t[7] ?? 'none'; return x > 4.2 ? (z < 3.25 ? 'kitchen' : z < 8.5 ? 'hall' : 'bed2') : z < 5.4 ? 'studio' : z > 8.2 && x > 1.9 ? 'sofa' : 'living'; };
const DOORS = [['x', 4.2], ['z', 3.23], ['z', 8.5]];
// Где уже стоит мебель и посуда: [x0, z0, x1, z1]. Мелочь у дороги туда не кладём
const TAKEN = [[2.08, 5.06, 2.52, 5.4], [4.92, 5.12, 5.72, 5.95], [4.26, 5.3, 4.56, 6.0], [7.44, 3.3, 7.9, 4.75], [7.4, 7.85, 7.7, 8.25], [4.26, 8.1, 5.1, 8.5], [1.7, 7.2, 2.3, 8.3], [0, 9.6, .5, 11.5], [4.3, 1.68, 4.6, 2.02], [4.28, 1.38, 4.52, 1.62], [4.24, -.5, 4.7, -.06], [6.2, -.45, 7.12, -.3], [7.18, -.5, 7.5, .5],
  [1.5, 1.84, 2.22, 2.2], [2.96, 1.18, 3.24, 1.46], [.14, 1.24, .46, 1.6], [.8, .55, 1.16, .9], [2.55, .55, 3.25, 1.05], [1.4, 3.0, 1.93, 3.9], [.1, 5.04, 1.9, 5.3], [.4, 7, .68, 7.28], [6.0, 10.3, 6.78, 10.82], [6.0, 11.78, 7.4, 12.2], [7.55, 11.8, 8.4, 12.2], [2.35, 5.4, 3.5, 6.12]];
function edges(w, piles, glow, glass) {
  const { track } = w, up = climbs(track), laid = s => up.some(([a, b]) => s > a - .1 && s < b + .1), q = {};
  // Есть ли под этим местом опора: вещь, пол или плед. Над щелями между мебелью ничего не лежит
  const held = (s, d, out) => { const p = spotAt(track, s, d, out); return paved(track, s) && (laid(s) || (Math.abs(p.y - p.h * M) < .5 && !(track.ramps.some(r => r.fly && track.wrap(s - r.s + 1) < r.len + 1)))); };
  // занято ли место полотном: своим в другом месте круга или срезкой
  const busy = (x, y, z, r, s0) => track.lanes.some(b => { for (let i = 0; i <= b.count; i += 1) { const dx = b.x[i] - x, dz = b.z[i] - z, e = (b.i ? b.edge : EDGE) + r; if (dx * dx + dz * dz < e * e - .4 && Math.abs(b.y[i] - y) < 7 && (b.i || Math.abs(track.wrap(b.s + i / b.count * b.len - s0 + track.length / 2) - track.length / 2) > 24)) return true; } return false; });
  const go = (s, long, d) => { const p = aside(track, s, d, 0, {}); let a = s, x = p.x, z = p.z, c = 0; while (c < long && a < track.length) { a += .5; aside(track, a, d, 0, q); c += Math.hypot(q.x - x, q.z - z); x = q.x; z = q.z; } return a; };
  // Снаружи поворота вещи стоят плотно, на прямых кучками по две-три, как их бросили
  for (const k of [-1, 1]) { let s = 2, n = k > 0 ? 3 : 0, left = 2; while (s < track.length - 3) {
    const p = spotAt(track, s, k * EDGE), name = zone(p.X, p.Z, p.y), list = SETS[name]; if (!list.length) { s += 4; continue; } const o = list[n % list.length], r = Math.abs(Math.sin(n * 12.9898 + k * 4.1) * 43758.5) % 1, hug = track.curve(s + o.long * M / 2) * -k > 1 / 60, skew = (r - .5) * (hug ? .14 : .5), deep = o.deep * Math.cos(skew) + o.long * Math.abs(Math.sin(skew)), d = k * (EDGE + deep * M / 2 + .25), t = go(s, o.long * M + .5, d), m = (s + t) / 2, c = {}, ok = held(m, d, c); s = t; n++;
    if (hug) left = 2; else if (--left < 0) { left = 1 + Math.floor(r * 2.4); s = go(s, (5 + 17 * (r * 7 % 1)) * (name === 'sofa' ? .5 : 1), d); }
    if (!ok || laid(m)) continue; if (DOORS.some(([ax, v]) => Math.abs((ax === 'x' ? c.X : c.Z) - v) < .13 + (o.long > .2 ? .05 : 0))) continue; if (c.h && topAt(c.X, c.Z, -deep * .3)?.[4] !== c.h) continue; if (busy(c.x, c.y, c.z, deep * M / 2 - .1, m) || TAKEN.some(q => c.X > q[0] - .03 && c.X < q[2] + .03 && c.Z > q[1] - .03 && c.Z < q[3] + .03)) continue;
    const turn = -c.a + (k > 0 ? PI : 0) + skew, high = (c.y - FLOOR - .03) / M; (piles[name] ??= new Toy()).add(o.o, c.X, c.Z, turn, high); if (o.glass) glass.add(o.glass, c.X, c.Z, turn, high);
  } }
  // Гирлянда вдоль обоих краёв: тонкий провод и лампочки, по ним бежит волна вперёд. Видно, куда ехать, даже там, где вокруг одни вещи. Вдоль срезок гирлянда розовая
  const wire = new Shape(), line = (from, to, tone, look, wave) => { let i = 0, old = null; for (let s = from; s < to; s += 1.5, i++) { const a = look(s); if (!a) { old = null; continue; }
    if (old) wire.add(cyl(.06, .06, Math.hypot(a.x - old.x, a.y - old.y, a.z - old.z), 3, true), '#d8d0bc', { at: [old.x, old.y, old.z], turn: [PI / 2 - Math.atan2(a.y - old.y, Math.hypot(a.x - old.x, a.z - old.z)), Math.atan2(a.x - old.x, a.z - old.z), 0] }); old = a; if (i % 2 === 0) glow.push([a.x / M + X0, (a.y + .3 - FLOOR) / M, a.z / M + Y0, .1, tone, Math.max(.01, wave(s))]); } };
  for (const k of [-1, 1]) line(1, track.length - 1, '#ffc76a', s => { const a = {}; if (!held(s, k * (EDGE + .45), a) || track.join(s, k * EDGE, 0, -.2)) return null; a.y += (laid(s) ? 1.4 : .16) + .1 * Math.sin(s * .7); return a; }, s => s);
  for (const b of track.lanes.slice(1)) for (const k of [-1, 1]) line(b.s + 1, b.s + b.len - 1, '#ff6fae', s => { const a = aside(track, s, k * (b.edge + .3), 0, {}, b.i); if (track.join(s, k * b.edge, b.i, -.2)) return null; a.y += .16; return a; }, s => s);
  return wire;
}

// Вместо столбов посадки горят свечи: латунное блюдце, оплывший воск, огонёк
const candle = new Shape().add(cyl(1.25, 1.05, .3, 18), ['#7a5216', '#e8b84a']).add(cyl(.72, .6, .8, 14), ['#a8741f', '#ffd98a'], { at: [0, .3, 0] }).add(cyl(.5, .44, 6, 14), (x, y) => blend('#c98a4a', '#fff0cc', Math.pow(Math.max(0, y) / 6, .6)), { at: [0, .9, 0] }).add(ball(.46, 12, 6), '#fff2d2', { at: [0, 6.86, 0], size: [1, .3, 1] }).add(ball(.42, 12, 9), (x, y) => blend('#ff9a2a', '#fff6c8', Math.min(1, Math.max(0, .55 - y * .6))), { at: [0, 7.75, 0], size: [1, 2, 1] });

/* ---------- что видно с камеры ---------- */
// Все комнаты выходят только в коридор. Чего не видно через двери, то не рисуем. Камера у каждого игрока своя, поэтому считаем перед каждой отрисовкой
const HOMES = ['studio', 'living', 'kitchen', 'hall', 'bedroom'], CLOTHS = { desk: 0, mat: 0, waffle: 0, rug: 0, table: 1, runner: 1, stone: 2, board: 2, check: 2, quilt: 4, plaid: 4, terry: 4 }, HALLWAY = 3;
const GATES = [[4.2, S[0], 4.2, S[1]], [4.2, L[0], 4.2, L[1]], [ARCH.x - ARCH.r, 3.23, ARCH.x + ARCH.r, 3.23], null, [B[0], 8.5, B[1], 8.5]];
function sight() {
  let base = null; const eye = new T.Vector3(), back = new T.Matrix4(), view = new T.Matrix4(), cone = new T.Frustum(), box = new T.Box3(); let cam = null, frame = -1, mask = 31;
  const side = (a, b, x, z) => (a - eye.x) * (z - eye.z) - (b - eye.z) * (x - eye.x), shown = (g, m) => cone.intersectsBox(box.set(new T.Vector3(g[0] * M - 3, 0, g[1] * M - 3), new T.Vector3(g[2] * M + 3, HIGH * M, g[3] * M + 3)).applyMatrix4(m));
  const look = (gl, c) => {
    if (c === cam && gl.info.render.frame === frame) return mask; cam = c; frame = gl.info.render.frame; mask = 31; const m = base?.matrixWorld; if (!m) return mask; eye.setFromMatrixPosition(c.matrixWorld).applyMatrix4(back.copy(m).invert()).divideScalar(M);
    const { x, y, z } = eye; if (y > HIGH || x < 0 || z < NORTH - .05 || x > 8.6 || z > 13.2) return mask; const r = x < 4.2 ? (z < 5.4 ? 0 : z < 11.6 ? 1 : -1) : z < 3.23 ? 2 : z < 8.5 ? 3 : 4; if (r < 0) return mask;
    cone.setFromProjectionMatrix(view.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)); mask = 1 << r | 1 << HALLWAY; let g = r === HALLWAY ? null : GATES[r]; if (g && Math.min(Math.abs(g[0] === g[2] ? x - g[0] : z - g[1]), 9) < .3) g = null; else if (g && !shown(g, m)) return mask = 1 << r; // в самой двери видно всё, как из коридора
    if (g && side(g[0], g[1], g[2], g[3]) < 0) g = [g[2], g[3], g[0], g[1]];
    GATES.forEach((q, i) => { if (!q || i === r || !shown(q, m)) return; if (g && ((side(g[0], g[1], q[0], q[1]) < 0 && side(g[0], g[1], q[2], q[3]) < 0) || (side(g[2], g[3], q[0], q[1]) > 0 && side(g[2], g[3], q[2], q[3]) > 0))) return; mask |= 1 << i; }); return mask;
  };
  return (o, room, ground = false) => { if (ground) { base = o; return o; } const own = o.onBeforeRender; o.onBeforeRender = (gl, scene, c, ...more) => { o.geometry.drawRange.count = look(gl, c) >> room & 1 ? Infinity : -1; own?.call(o, gl, scene, c, ...more); }; o.onAfterRender = () => { o.geometry.drawRange.count = Infinity; }; return o; }; // тень считается один раз и видит всё
}

function build(w) {
  const m = paints(w), off = [-X0 * M, FLOOR, -Y0 * M], place = q => { q.position.set(...off); return w.own(q); }; w.glint = (x, y, z, size, tint) => w.light(x * M + off[0], y * M + FLOOR, z * M + off[2], size, tint);
  const page = document.createElement('canvas'); [page.width, page.height] = SHEET; sheet(page.getContext('2d')); const map = new T.CanvasTexture(page); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  const { track } = w, hole = press(track); for (const q of [...w.group.children]) if (['cut', 'ramp', 'landing', 'cliff'].includes(q.name)) w.group.remove(q); // полотна тут нет: взлёты, срезки и посадки из домашних вещей
  w.air.calm = w.calm; const { only } = m, cloth = {}, lay = (k, g) => (cloth[k] ??= []).push(g), artM = w.lam({ map, alphaTest: .35 }), art = new Cards(), lit = new Toy(), glass = new Toy(), glow = [], beams = [], shown = [], piles = {}, wire = edges(w, piles, glow, glass), home = { studio: ['desk', 'bed1', 'studio'], living: ['living', 'sofa', 'table'], kitchen: ['counter', 'kitchen'], hall: ['hall'], bedroom: ['bed2'] };
  for (const [name, own] of Object.entries(home)) { // каждая комната одна сетка вместе с вещами у дороги: что в других комнатах, не рисуется
    const o = new Toy(), r = HOMES.indexOf(name); ROOM[name]({ o, lit, glass, art, glow, beams, food, w, place: q => only(place(q), r), press: g => dent(g, hole, BED), live: (q, x, y, z, tick) => { q.position.set(x * M + off[0], y * M + off[1], z * M + off[2]); return only(w.own(q, w.calm ? undefined : t => tick(t, q)), r); }, lay, m }); if (name === 'hall') takeoffs(w, art, o, off); o.s.floor(1.6, .8); for (const k of own) if (piles[k]) o.add(piles[k], 0, 0); if (!o.s.i.length) continue; only(place(mesh(o, m.solid)), r); only(place(mesh(mirror([o]), m.mirror, 'mirror')), r);
  }
  w.own(mesh(wire.geometry(), m.solid, 'wire'));
  if (lit.s.i.length) place(mesh(lit, m.bright, 'light')); if (glass.s.i.length) place(mesh(glass, m.glass, 'glass')).renderOrder = 2; if (art.i.length) place(mesh(art.geometry(), artM, 'card')); tops(w, lay, hole);
  // что постелено: доска у края столешницы, полотенце под посадкой, коврик на столе, дорожка на обеденном, плед и полотенце на второй кровати
  { const lip = track.ramps.find(r => r.ledge), end = lip.s + lip.len, b = track.lanes[2], e = EDGE + 1.6; lay('board', strip(track, lip.s + 3, end - .03, { half: e, size: .42, thick: 1, off })); const face = new T.BufferGeometry(), q = [[-e, -1], [e, -1], [e, .04], [-e, .04]].map(([d, h]) => aside(track, end, d, h + track.shelf(end - .01), {})); face.setAttribute('position', new T.Float32BufferAttribute(q.flatMap(p => [p.x - off[0], p.y - off[1], p.z - off[2]]), 3)); face.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 2, .1, 0, .1], 2)); face.setAttribute('color', new T.Float32BufferAttribute(Array(12).fill(.62), 3)); face.setIndex([0, 1, 2, 0, 2, 3]); face.computeVertexNormals(); lay('board', face);
    lay('check', patch(6.24, -.16, 6.94, .4, COUNTER + .003, .4, .42)); lay('mat', patch(.45, .93, 3.2, 2.228, DESK + .003, .62)); lay('runner', patch(.7, 7, 1.32, 9.6, TABLE + .003, .62)); lay('runner', hang(.7, 1.32, 9.6, TABLE + .003, .2, .62, 1)); lay('runner', hang(.7, 1.32, 7, TABLE + .003, .2, .62, -1));
    for (const [from, to] of climbs(track)) lay('plaid', strip(track, from, to, { size: .8, off })); lay('terry', strip(track, b.s + b.len * .27, b.s + b.len * .7, { lane: 2, half: b.edge - .7, size: .34, off })); }
  for (const [k, list] of Object.entries(cloth)) only(place(mesh(join(list), m[k], 'top')), CLOTHS[k]); // каждая ткань одной сеткой

  /* пол и потолок */
  const ROOMS = [[0, 0, 4.2, 5.4], [0, 5.4, 4.2, 11.6], [4.2, NORTH, 8, 3.23], [4.2, 3.23, NICHE, 8.5], [4.2, 8.5, 8.55, 13.15]], ground = { p: [], n: [], uv: [], c: [], i: [] }, roof = new Toy();
  ROOMS.forEach(([x0, z0, x1, z1], r) => {
    const nx = Math.ceil((x1 - x0) / .35), nz = Math.ceil((z1 - z0) / .35), base = ground.p.length / 3, across = r === 2 || r === 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = mix(x0, x1, i / nx), z = mix(z0, z1, j / nz), k = .74 + .26 * smooth(Math.min(x - x0, x1 - x, z - z0, z1 - z), -.05, .45); ground.p.push(x * M, 0, z * M); ground.n.push(0, 1, 0); ground.uv.push((across ? z : x) / 1.2, -(across ? x : z) / 1.2); ground.c.push(k, k, k); if (i && j) { const a = base + j * (nx + 1) + i, b = a - nx - 1; ground.i.push(b - 1, a - 1, b, a - 1, a, b); } }
    const g = new T.PlaneGeometry((x1 - x0) * M, (z1 - z0) * M, 8, 8), a = (x1 - x0) / 2, b = (z1 - z0) / 2; roof.put(g, (x, y) => blend('#dbd9d6', '#ffffff', smooth(Math.min(a - Math.abs(x) / M, b - Math.abs(y) / M), -.1, .8)), (x0 + x1) / 2, HIGH, (z0 + z1) / 2, [PI / 2, 0, 0]);
  });
  const floorG = new T.BufferGeometry(); for (const [k, q, n] of [['position', 'p', 3], ['normal', 'n', 3], ['uv', 'uv', 2], ['color', 'c', 3]]) floorG.setAttribute(k, new T.Float32BufferAttribute(ground[q], n)); floorG.setIndex(ground.i); only(place(mesh(floorG, m.floor, 'floor')), 0, true).renderOrder = -1; // от пола считаем, где камера

  /* стены */
  const o = new Toy(), D = 2.05, t = .06, s_ = [...S, 0, D], l_ = [...L, 0, D], b_ = [...B, 0, D], CREAM = '#f3efe7', COOL = '#f3f4f6', HALL = '#f7f4ef';
  wall(o, 'n', t, 0, 4.2, COOL, [[.5, 3.2, .8, 2.3]]); wall(o, 'w', t, 0, 5.4, COOL); wall(o, 's', 5.4 - t, 0, 4.2, COOL); wall(o, 'e', 4.2 - t, 0, 5.4, COOL, [s_]);
  wall(o, 'n', 5.4 + t, 0, 4.2, CREAM); wall(o, 'w', t, 5.4, 11.6, CREAM, [[7.0, 8.85, .9, 2.25]]); wall(o, 's', 11.6 - t, 0, 4.2, CREAM, [[.3, 1.3, .06, 2.22], [1.5, 3.95, .72, 2.22]]); wall(o, 'e', 4.2 - t, 5.4, 11.6, CREAM, [l_]);
  wall(o, 'n', NORTH, 4.2, 8, COOL, [[5.15, 6.2, 1, 2.2]]); wall(o, 'w', 4.2 + t, NORTH, 3.23, COOL); wall(o, 'e', 8, NORTH, 3.23, COOL);
  wall(o, 'w', 4.2 + t, 3.23, 8.5, HALL, [s_, l_]); wall(o, 'e', NICHE, 3.23, 4.75, HALL); wall(o, 'e', EAST, 4.75, 8.5, HALL); o.box(EAST, 4.72, NICHE, 4.76, 0, HIGH, HALL); wall(o, 's', 8.5 - t, 4.2, EAST, HALL, [b_]);
  wall(o, 'n', 8.5 + t, 4.2, 8.55, CREAM, [b_]); wall(o, 'w', 4.2 + t, 8.5, 13.15, CREAM); wall(o, 'e', 8.55 - t, 8.5, 13.15, CREAM); wall(o, 's', 13.15 - t, 4.2, 8.55, CREAM, [[5.3, 7.2, .84, 2.35]]);
  frame(o, 'z', 4.2, ...S); frame(o, 'z', 4.2, ...L); frame(o, 'x', 8.5, ...B);
  { // арка на кухню: стена с вырезом и белый обвод
    const q = new T.Shape(), { x, y, r } = ARCH; q.moveTo(4.2 * M, 0); q.lineTo((x - r) * M, 0); q.lineTo((x - r) * M, y * M); q.absarc(x * M, y * M, r * M, PI, 0, true); q.lineTo((x + r) * M, 0); q.lineTo(8 * M, 0); q.lineTo(8 * M, HIGH * M); q.lineTo(4.2 * M, HIGH * M);
    o.put(new T.ExtrudeGeometry(q, { depth: .12 * M, bevelEnabled: false, curveSegments: 30 }), (a, b) => blend('#b8adb4', HALL, .5 + .5 * smooth(b / M, 0, .8)), 0, 0, 3.17);
  }
  place(mesh(o, m.solid, 'wall')); place(mesh(roof, m.solid, 'wall')); shown.push(o, roof); place(mesh(mirror(shown), m.mirror, 'mirror'));
  place(night([{ way: 'w', at: .02, a: 7.0, b: 8.85, y0: .9, y1: 2.25, tree: 1 }, { way: 's', at: 11.6, a: .3, b: 1.3, y0: .06, y1: 2.22, tree: 1 }, { way: 's', at: 11.6, a: 1.5, b: 3.95, y0: .72, y1: 2.22 }, { way: 'n', at: .02, a: .5, b: 3.2, y0: .8, y1: 2.3 }, { way: 'n', at: NORTH - .07, a: 5.15, b: 6.2, y0: 1, y1: 2.2 }, { way: 's', at: 13.13, a: 5.3, b: 7.2, y0: .84, y1: 2.35 }], w.air));

  /* телевизор и его отражение в плитке */
  const screen = low => new T.PlaneGeometry(1.26 * M, .72 * M).rotateY(PI / 2).scale(1, low, 1).translate(TV[0] * M, TV[1] * M * low, TV[2] * M); only(place(film(screen(1), w.air)), 1); only(place(film(screen(-1), w.air, true)), 1);
  // кольца колонки: цвет плывёт, яркость в такт песне
  const rings = new Shape(); for (const y of [.32, .76]) for (const [r, q] of [[.135, .011], [.06, .006]]) rings.add(ring(r * M, q * M, 6, 34), '#fff', { at: [0, (y - .56) * M, 0] }); const lamp = new T.Mesh(rings.geometry(), new T.MeshBasicMaterial({ color: '#7a5aff' })), tone = new T.Color(); lamp.name = 'light'; lamp.position.set(SONY[0] * M + off[0], .56 * M + FLOOR, SONY[2] * M + off[2]); lamp.rotation.y = PI / 2;
  w.own(lamp, time => { const k = w.calm ? .8 : .55 + .45 * Math.exp(-3 * (time * BEAT % 1)); tone.setRGB(.5 + .5 * Math.cos(time * .35), .45 + .4 * Math.cos(time * .35 + 2.1), .75 + .25 * Math.cos(time * .35 + 4.2)).multiplyScalar(k); lamp.material.color.copy(tone); });
  place(bulbs(glow, w.air, q => q[1] < 2.55));
  // тёплые пятна под лампочками вдоль обоих краёв
  { const up = climbs(track), laid = s => up.some(([a, b]) => s > a && s < b), parts = []; for (const k of [-1, 1]) { const cross = [-6, -3, -1, 0, 1.6].map(d => ({ d: k * (EDGE + d), up: s => (d > 1 ? .5 : .1) + track.shelf(s), u: k * (EDGE + d), c: new T.Color(1, 1, 1) })); if (k < 0) cross.reverse(); let from = null; for (let s = 0; s <= track.length; s += 2) { const on = s < track.length - 1 && paved(track, s) && (laid(s) || flatAt(track, s)) && !track.join(s, k * EDGE, 0, -.2); if (on && from === null) from = s; if (!on && from !== null) { if (s - from > 3) parts.push(ribbon(track, steps(from, Math.min(s - 1, track.length), 2), cross, { tile: 1, lift: .06 })); from = null; } } }
    const one = new T.BufferGeometry(), p = [], uv = [], id = []; for (const g of parts) { const base = p.length / 3; p.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); for (const i of g.index.array) id.push(base + i); } one.setAttribute('position', new T.Float32BufferAttribute(p, 3)); one.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); one.setIndex(id); w.own(pools(one, w.air, EDGE + .45)); }
  place(rays(beams, w.air));
}

export default {
  quiet: .1,
  look: { shade: .42, air: AIR, rim: ['#fff0dc', .2], haze: ['#fff0d8', .3], glow: { cut: .9, power: .34 }, grade: { sat: 1.04, tone: [1, 1.005, .985], deep: -.03, edge: .2 } },
  sky: { top: '#141c50', mid: '#24306e', low: '#efe0d2', sun: [-.3, .9, .3], glow: '#fff0d0' },
  fog: ['#efdfd4', 170, 1250], light: { hemi: ['#fffaf4', '#dedbd6', 2.2], sun: ['#fff0d6', 1.6, [-.3, .9, .28]] }, shade: '#3a2a4a', halo: .8, ice: ['#8fdcff', '#ffffff'], belt: ['#3a6fd0', '#ffd23f'],
  drift: { n: 90, box: 46, size: [.05, .1], colors: ['#fff2cf', '#ffffff'], speed: [.2, .05, .15], sway: 1, shape: 'dot', add: true, power: .4 },
  under: [-1, 1].flatMap(k => { const p = [[k * EDGE, -.02, '#a8763e'], [k * (EDGE + .1), -1.2, '#9a6a38']]; return k < 0 ? p : p.reverse(); }), // полотна в квартире нет, это только знак миру, что земли под дорогой нет
  ground: { x0: -X0 * M - 60, x1: 110, z0: -Y0 * M - 60, z1: 330, cell: 6, tile: 10, base: () => 0, paint: () => C('#fff4e4') }, // только высоты для щитов у дороги
  road: { ink: '#3a9cff', dark: '#fffaf0', rhythm: false, soft: .25, only: () => [], draw(c, { edge, tile }) { c.fillStyle = '#e4dfda'; c.fillRect(-edge, 0, edge * 2, tile); } }, // едем по самим вещам
  curb: { step: 3.2, wide: 1, pieces: [] }, // у трека борт свой, из under, а на вещах бортика нет
  // Срезки ничем не застелены: одна под стулом в коридоре, вторая по полотенцу с кровати. На развилках ёлочные шары
  cut: { flat: true, edge: '#ff9ac4', low: '#ff6fae', high: '#ffb4d4', side: '#ff6fae', sign: { back: '#fff1a8', ink: '#c82a3a', rim: '#ff6fae' }, stand: false, nose: new Shape().add(ball(1.15, 18, 12), (x, y) => blend('#8a1430', '#ff8fae', .5 + y * .42), { at: [0, 1.15, 0] }).add(cyl(.3, .3, .4, 12), '#e8c46a', { at: [0, 2.2, 0] }).add(ring(.2, .06, 5, 12), '#f4dc9a', { at: [0, 2.75, 0] }) },
  gorge: { floor: null }, ring: { a: '#ffd23f', b: '#ff6a9a', trail: '#fff0a8' }, landing: { low: '#7ac0f4', high: '#ffd9a0', long: 24, pylon: candle }, marks: false,
  spring: { base: '#3a6fd0', cap: '#ff8ab4', ink: '#ffffff', round: true }, pad: { low: '#2f8f6a', high: '#fff3a0', rim: '#ffffff' }, ramp: { low: '#cf3a49', high: '#fff8f2' },
  sign: { post: '#e0b070', rim: '#ffffff', back: '#3a4ac0', ink: '#ffd23f', size: .66, far: 2.7, foot: new Shape().add(cube(3.2, .5, 1.6), '#e0b070', { at: [0, -1.2, 0] }) },
  // Старт у входной двери: два зонта ручками вверх, между ними крышка от коробки
  arch: { back: '#3a4ac0', edge: '#1a1450', ink: '#ffffff', check: ['#ffffff', '#1a1450'],
    post: k => { const c = k < 0 ? '#23232b' : '#9a2434'; return new Shape().add(cyl(.12, .12, 1.4, 6), '#c8ccd6', { at: [0, -.2, 0] }).add(cyl(.28, 1.05, 9.6, 14), (x, y, z) => blend(c, y > 7.2 && y < 7.9 ? '#000000' : '#ffffff', y > 7.2 && y < 7.9 ? .5 : .05 + .16 * Math.abs(Math.sin(Math.atan2(z, x) * 4 + y * .12))), { at: [0, 1, 0] }).add(cyl(1.0, .3, .7, 14), blend(c, '#000000', .3), { at: [0, 10.6, 0] }).add(cyl(.17, .17, 3.4, 8), '#c8ccd6', { at: [0, 11, 0] }).add(cyl(.34, .34, 2, 10), ['#6a4020', '#b07a48'], { at: [0, 14, 0] }).add(ring(1.0, .34, 8, 16, PI), ['#8a5a30', '#b07a48'], { at: [k * -1.0, 16, 0] }).add(ball(.36, 10, 7), '#6a4020', { at: [k * -2, 16, 0] }); },
    beam: p => new Shape().add(cube(p * 2 + .6, 4.3, .5), ['#b88a58', '#e0b886'], { at: [0, 11.9, 0] }).add(cube(p * 2 + 1, .5, .9), '#c89a62', { at: [0, 13.9, 0] }).add(cube(p * 2 + 1, .5, .9), '#a87a48', { at: [0, 9.9, 0] }) },
  mover, build,
};
