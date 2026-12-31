// Вещи площадки «чистыми кубиками»: ровный матовый цвет, мягкие края (svetRm, их гнёт svet.js), без рамок, заклёпок и блеска. Рисунок только говорит, из чего вещь и сколько она весит
import * as T from './lib/three.js';

const FONT = '"Golos Text", Arial, sans-serif', { PI, sin, cos, abs, hypot, floor } = Math;
export const TONE = { card: '#dfae74', tape: '#ecca98', crate: ['#cf9456', '#d69c5e', '#c98d50', '#d3985a'], board: '#deab6c', iron: '#8b9fb3', plate: '#7e92a7', brick: '#cc6e54', plank: '#e0b070', end: '#d9604f', bone: '#f7f0e1', side: '#efe5d0', barrel: '#5b93b5', hoop: '#4b82a4', wedge: '#dba468', stand: '#8b9fb3' };
function paint(w, h, fn) { const el = document.createElement('canvas'); el.width = w; el.height = h; fn(el.getContext('2d'), w, h); const t = new T.CanvasTexture(el); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const words = (c, text, x, y, size, color) => { if (!text) return; c.font = `700 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = color; c.fillText(text, x, y); };
const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
const FACE = {
  card: t => paint(256, 256, (c, w, h) => { c.fillStyle = TONE.card; c.fillRect(0, 0, w, h); c.fillStyle = TONE.tape; c.fillRect(0, 106, w, 44); words(c, t.label, 128, 204, 54, '#8d6038'); }),
  crate: t => paint(256, 256, (c, w, h) => { for (let i = 0; i < 4; i++) { c.fillStyle = TONE.crate[i]; c.fillRect(0, i * 64, w, 64); c.fillStyle = 'rgba(110,66,28,.38)'; c.fillRect(0, i * 64 - 1.5, w, 3); } c.fillStyle = TONE.board; c.fillRect(0, 0, 34, h); c.fillRect(w - 34, 0, 34, h); c.fillStyle = 'rgba(110,66,28,.30)'; c.fillRect(34, 0, 3, h); c.fillRect(w - 37, 0, 3, h); words(c, t.label, 128, 130, 58, '#fff3dd'); }),
  iron: t => paint(256, 256, (c, w, h) => { c.fillStyle = TONE.iron; c.fillRect(0, 0, w, h); c.fillStyle = TONE.plate; c.beginPath(); c.roundRect(28, 28, w - 56, h - 56, 14); c.fill(); words(c, t.label, 128, 130, 56, '#f6f8fa'); }),
  brick: () => paint(8, 8, (c, w, h) => { c.fillStyle = TONE.brick; c.fillRect(0, 0, w, h); }),
  plank: () => paint(256, 64, (c, w, h) => { c.fillStyle = TONE.plank; c.fillRect(0, 0, w, h); c.fillStyle = TONE.end; c.fillRect(0, 0, 18, h); c.fillRect(w - 18, 0, 18, h); }),
};
const bone = n => paint(128, 228, (c, w, h) => { c.fillStyle = TONE.bone; c.fillRect(0, 0, w, h); c.fillStyle = '#cdc0a4'; c.fillRect(20, h / 2 - 2.5, w - 40, 5); c.fillStyle = '#3c404c'; for (const [k, y] of [[n % 6 + 1, h * .26], [(n * 2 + 3) % 6 + 1, h * .74]]) for (const [px, py] of PIPS[k]) { c.beginPath(); c.arc(w / 2 + px * 30, y + py * 30, 10.5, 0, 7); c.fill(); } });
// Шар: цвет каждой точки считаем по направлению, поэтому рисунок не сплющен у полюсов
function globe(fn, label, ink) { return paint(512, 256, (c, w, h) => { const img = c.createImageData(w, h), rgb = {}, of = s => rgb[s] ??= [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = (j + .5) / h * PI, u = (i + .5) / w * 2 * PI; img.data.set([...of(fn(-cos(u) * sin(v), cos(v), sin(u) * sin(v), u, v)), 255], (j * w + i) * 4); } c.putImageData(img, 0, 0); for (const x of [w / 4, w * 3 / 4]) words(c, label, x, h / 2, 38, ink); }); }
const BALL = {
  wood: t => globe((x, y) => abs(y) < .30 ? '#c98d51' : '#d69e61', t.label, '#fff3dd'),
  iron: t => globe((x, y) => abs(y) < .30 ? TONE.plate : TONE.iron, t.label, '#f6f8fa'),
  giant: t => globe((x, y, z, u) => abs(abs(y) - .55) < .035 || abs((u / PI * 3) % 1 - .5) > .475 ? '#c9682f' : '#f09a50', t.label, '#fff6e6'),
  bowl: () => globe((x, y, z) => [[.18, .95], [-.18, .95], [0, .85]].some(([a, b], i) => hypot(x - a, y - b * .98, z - (i === 2 ? .42 : .1)) < .11) ? '#2c2350' : '#6a55b0'),
};
// Единичный куб с мягкими краями: svetRm говорит, где точка на грани и какая это грань (w), размер берётся из матрицы вещи
let cube = null; export function softCube() { if (cube) return cube; cube = new T.BoxGeometry(1, 1, 1); const p = cube.attributes.position, n = cube.attributes.normal, R = []; for (let i = 0; i < p.count; i++) { const a = [n.getX(i), n.getY(i), n.getZ(i)].findIndex(v => abs(v) > .5), q = [p.getX(i) + .5, p.getY(i) + .5, p.getZ(i) + .5], [u, v] = [[2, 1], [0, 2], [0, 1]][a]; R.push(q[u], q[v], -1, -1 - a); } cube.setAttribute('svetRm', new T.Float32BufferAttribute(R, 4)); return cube; }
let ball = null; const flat = map => new T.MeshLambertMaterial({ map, shadowSide: T.FrontSide });
// Отдаёт [форма, материал] или null: такую вещь рисует props.js как раньше
export function dress(t) {
  if (t.look === 'domino') { const side = new T.MeshLambertMaterial({ color: TONE.side, shadowSide: T.FrontSide }), face = flat(bone(t.face)); return [softCube(), [side, side, side, side, face, face]]; }
  if (t.shape === 'box' && t.look !== 'plain' && FACE[t.look]) return [softCube(), flat(FACE[t.look](t))];
  if (t.shape === 'ball' && BALL[t.look]) return [ball ??= new T.SphereGeometry(1, 40, 24), flat(BALL[t.look](t))];
  return null;
}
