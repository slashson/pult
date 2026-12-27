// Колонка Sony ULT TOWER 9AC: башня лежит на спине, решёткой вверх, гонщик сидит между динамиками. Формат модели описан в cars.js.
// Как у настоящей: чёрный корпус, решётка, свет в прорезях у обоих концов и кольцо вокруг верхней панели. Панель смотрит назад, на камеру. Колёса и сопла из фазоинверторов уже наши.
import { PI, FULL, ball, tube, box, donut, hose, hull, join, clamp, mix } from './drivers.js';
import { group, words } from './heroes-kit.js';
import { p, both, coat, shell, onSide, onTop, lip, label, write, done, tire, disk, rimRing } from './cars-street.js';

const BODY = '#24222e', PANEL = '#17151f', GRILLE = '#33313f', CONE = '#3d3b4b', CAP = '#565468', RIM = '#8b90a6', PIPE = [.33, .5, 1.16];
const turnOf = (a, b) => Math.atan2(a, b) / (PI * 2);
// Свет: деталь с отрицательным coat = −1 − тон. Тон от 0 до 1 это место на цветовом круге, круг медленно ведёт KartView (toy с glow в drivers.js)
const around = (x, y, z) => turnOf(x, z) + 2; // по кругу вокруг машины, так же красит дорогу пятно под ней
const lamp = (g, o, tone = around) => { const q = p(g, { ...o, paint: '#ffffff' }), { position: v, coat: c } = q.attributes; for (let i = 0; i < c.count; i++) c.setX(i, -1 - tone(v.getX(i), v.getY(i), v.getZ(i))); return q; };

words({ ultMesh: [640, 400, 232, 196], ultLogo: [776, 758, 248, 64], ultSony: [876, 546, 148, 48] }, {
  ultMesh(c, w, h) { c.fillStyle = 'rgba(8,7,14,.8)'; for (let j = 0, y = 4; y < h; y += 8, j++) for (let x = j % 2 ? 8 : 4; x < w; x += 8) { c.beginPath(); c.arc(x, y, 2.7, 0, PI * 2); c.fill(); } },
  ultLogo(c, w, h) { const g = c.createLinearGradient(20, 0, w - 20, h); ['#8fc0ff', '#bfa8f4', '#a9d4ff', '#c9b2ea', '#f2b3a4', '#9ff0dc'].forEach((v, i) => g.addColorStop(i / 5, v)); c.fillStyle = g; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '1000 74px Arial'; c.fillText('ULT', w / 2, h / 2 + 5, w - 60); },
  ultSony(c, w, h) { c.fillStyle = '#f3f5fb'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 46px Georgia, "Times New Roman", serif'; c.fillText('SONY', w / 2, h / 2 + 3, w - 10); },
});

// Динамик со светящимся кольцом. В нуле смотрит в +Z, turn ставит на место, tone: с какого цвета начинает кольцо
function driver(at, r, turn, tone) {
  const o = { at, turn }, [x, y, z] = at, n = r > .14 ? 26 : r > .1 ? 22 : 16, flat = Math.abs(turn[0]) > 1, side = Math.abs(turn[1]) === PI / 2;
  const ring = (px, py, pz) => tone + (flat ? turnOf(px - x, pz - z) : side ? turnOf(pz - z, py - y) : turnOf(px - x, py - y)) * .5 + 2, half = (...q) => { const v = ring(...q) - tone - 2; return tone + 2 + Math.abs(v); }; // туда и обратно, без шва
  return [lamp(donut(r, r * .13, n, 5), o, half), p(donut(r * .82, r * .09, n, 4), { ...o, paint: '#0f0e16' }), p(ball(n - 4, 5), { ...o, size: [r * .78, r * .78, r * .1], paint: CONE }),
    r > .14 && p(donut(r * .55, r * .025, 22, 3), { at: o.at.map((v, i) => v + (flat ? [0, r * .075, 0] : side ? [Math.sign(turn[1]) * r * .075, 0, 0] : [0, 0, (Math.abs(turn[1]) > 3 ? -1 : 1) * r * .075])[i]), turn, paint: '#1b1a25' }), p(ball(12, 5), { ...o, size: [r * .32, r * .32, r * .24], paint: CAP })];
}
// Прямоугольник со скруглением: точка на доле t периметра
function frame(t, w, h, r) {
  const a = w - r, b = h - r, arc = PI * r / 2, sides = [[2 * a, k => [-a + 2 * a * k, h]], [arc, k => [a + r * Math.sin(k * PI / 2), b + r * Math.cos(k * PI / 2)]], [2 * b, k => [w, b - 2 * b * k]], [arc, k => [a + r * Math.cos(k * PI / 2), -b - r * Math.sin(k * PI / 2)]],
    [2 * a, k => [a - 2 * a * k, -h]], [arc, k => [-a - r * Math.sin(k * PI / 2), -b - r * Math.cos(k * PI / 2)]], [2 * b, k => [-w, -b + 2 * b * k]], [arc, k => [-a - r * Math.cos(k * PI / 2), b + r * Math.sin(k * PI / 2)]]];
  let at = t * sides.reduce((sum, [l]) => sum + l, 0); for (const [l, f] of sides) { if (at <= l) return f(at / l); at -= l; } return sides[0][1](0);
}
const loop = (n, make) => { const list = Array.from({ length: n }, (_, i) => make(i / n)); return [...list, ...list.slice(0, 3)]; }; // конец заходит на начало, шва нет

const rims = (list, face) => join([list, both(face)], FULL); // колесу тоже нужен coat, чтобы обод светился

function ult() {
  const arches = [[-.6, .27, .315], [.62, .3, .345]], root = group(), W = z => mix(.655, .715, clamp((z + 1.12) / .9)), TOP = .73, LOW = .17, NOSE = -1.12, END = 1.13; // к основанию башня чуть уже
  const body = shell({ from: NOSE, to: END, end: .07, arches, cuts: [-.53, .64], paint: BODY, inside: '#12111a', form: z => ({ w: W(z), top: TOP, low: LOW, r: .1, tuck: .015, crown: 0, dip: z > -.53 && z < .64 ? .15 : 0 }) });
  const slot = (z, w) => [p(hull([[w, TOP - .006, z]], .042, { detail: 3 }), { paint: PANEL }), lamp(hull([[w - .02, TOP + .012, z]], .03, { detail: 3 }))]; // прорезь со светом поперёк корпуса
  const post = (s, z) => [p(hull([[s * (W(z) - .012), .33, z], [s * (W(z) - .012), .56, z]], .04, { mirror: false, detail: 3 }), { paint: PANEL }), lamp(hull([[s * (W(z) + .006), .35, z], [s * (W(z) + .006), .54, z]], .029, { mirror: false, detail: 3 }))];
  // Верхняя панель башни стала кормой: чёрная рама, в ней кольцо света, в середине пульт с номером
  const cy = .455, ring = (w, h, z, r) => loop(56, t => { const [x, y] = frame(t, w, h, r); return [x, cy + y, z]; });
  // Решётка с сеткой: на носу и за спиной
  const grille = (z, l) => { const q = p(box(1.16, .02, l), { at: [0, TOP + .002, z], paint: GRILLE }); label(root, 'ultMesh', onTop(body, 0, z, 1.12, l - .03, .014), 1, 1); return q; };
  const plates = [grille(-.76, .39), grille(.765, .2)];
  label(root, 'ultSony', onTop(body, 0, 1.055, .3, .085, .008), 1, 1);
  for (const s of [-1, 1]) label(root, 'ultLogo', onSide(body, s, 0, .25, .32, .1, .006), 2, 1);
  write(root, 'ultLogo', 2, 0, .5, NOSE - .012, .46, .15); write(root, 'ultSony', 2, 0, .3, NOSE - .01, .26, .075);
  return { glow: true, decals: done(root), radius: [.27, .3], plate: { back: { at: [0, cy, 1.171], tilt: 0, size: [.4, .29] }, nose: null },
    wheel: rims(tire(.7), s => [disk(s, .72, .34, PANEL, .06, 20), lamp(donut(.66, .06, 22, 4), { at: [s * .4, 0, 0], turn: [0, PI / 2, 0] }, () => s < 0 ? 1.1 : 1.6), p(ball(16, 5), { at: [s * .38, 0, 0], size: [.07, .54, .54], paint: CONE }), rimRing(s, .4, .025, .435, '#1b1a25'), p(ball(12, 6), { at: [s * .42, 0, 0], size: [.09, .22, .22], paint: CAP })]),
    parts: [body.parts, lip(arches, body, PANEL, .022), plates,
      // Рама решётки и ободок кабины цвета игрока
      p(hose(loop(40, t => { const [x, z] = frame(t, .515, .595, .13); return [x, TOP + .012, z + .055]; }), .036, 60, 6), { paint: coat() }),
      slot(1.0 - .075, .5), slot(-1.02, .46), both(s => [post(s, 1.04), post(s, -1.0)]),
      // Динамики: басовик и пара средних на носу, по одному на бортах, пищалки за спиной
      driver([0, TOP + .03, -.76], .165, [-PI / 2, 0, 0], 0), both(s => [driver([s * .4, TOP + .03, -.76], .125, [-PI / 2, 0, 0], .35), driver([s * .43, TOP + .03, .765], .07, [-PI / 2, 0, 0], .6),
        driver([s * (W(0) + .004), .505, .01], .15, [0, s * PI / 2, 0], .15), driver([s * .43, .46, NOSE - .008], .13, [0, PI, 0], .5)]),
      // Корма
      p(hull([[.56, cy + .17, 1.105], [.56, cy - .17, 1.105]], .055, { detail: 3 }), { paint: PANEL }), lamp(hose(ring(.565, .205, 1.15, .1), .042, 84, 6)), p(hose(ring(.62, .255, 1.125, .12), .03, 76, 5), { paint: BODY }),
      p(box(.94, .32, .06), { at: [0, cy, 1.135], paint: '#1f1d29' }),
      both(s => [p(donut(.078, .02, 20, 6), { at: [s * PIPE[0], PIPE[1], PIPE[2] + .006], paint: RIM }), p(ball(14, 6), { at: [s * PIPE[0], PIPE[1], PIPE[2] + .002], size: [.072, .072, .014], paint: '#08070d' }), [0, 1, 2].map(i => p(box(.03, .014, .01), { at: [s * (.27 + i * .06), .35, 1.166], paint: '#c9cede' }))]),
      // Ролики, на которых башню возят по квартире, и ручка
      both(s => [p(tube(.075, .09, 16), { at: [s * .46, .2, NOSE], turn: [0, 0, PI / 2], paint: '#100f17' }), p(tube(.045, .1, 14), { at: [s * .46, .2, NOSE], turn: [0, 0, PI / 2], paint: coat() })]),
      p(hull([[.24, .7, .56], [.2, .84, .6]], .07, { detail: 3 }), { paint: '#1f1d29' }), p(hull([[.16, .9, .61]], .03, { detail: 2 }), { paint: coat() })] };
}

export const SPEAKER = { ult };
