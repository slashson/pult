// Как выглядят предметы. Рисунки делает код на холсте, одинаковые предметы уходят в видеокарту одной пачкой. Где они сейчас, знает things.js
import * as T from './lib/three.js';
import { farMany } from './dal.js';
import { placeOf } from './places.js';
import { fixture, outfit, sort } from './naryad.js';
import { TONE, dress } from './kubiki.js';

const FONT = '"Golos Text", Arial, sans-serif', { PI, sin, cos, hypot, abs, floor, round } = Math;
function paint(w, h, fn) { const el = document.createElement('canvas'); el.width = w; el.height = h; fn(el.getContext('2d'), w, h); const t = new T.CanvasTexture(el); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const dot = (c, x, y, r, color) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, frame = (c, w, h, d, color) => { c.strokeStyle = color; c.lineWidth = d; c.strokeRect(d / 2, d / 2, w - d, h - d); };
const words = (c, text, x, y, size, color, edge) => { if (!text) return; c.font = `800 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; if (edge) { c.strokeStyle = edge; c.lineWidth = size * .22; c.strokeText(text, x, y); } c.fillStyle = color; c.fillText(text, x, y); };
let seed = 3; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, grain = (c, w, h, color, n, long) => { c.strokeStyle = color; c.lineWidth = 1.5; for (let i = 0; i < n; i++) { const y = rnd() * h, x = rnd() * w; c.beginPath(); c.moveTo(x, y); c.lineTo(x + long * (.4 + rnd()), y + rnd() * 4 - 2); c.stroke(); } };

const BOX = {
  card: label => paint(256, 256, (c, w, h) => { c.fillStyle = '#c9995f'; c.fillRect(0, 0, w, h); grain(c, w, h, 'rgba(120,80,40,.16)', 60, 70); c.fillStyle = '#e2c48f'; c.fillRect(0, 108, w, 40); c.fillStyle = 'rgba(120,80,40,.35)'; c.fillRect(0, 127, w, 2); frame(c, w, h, 7, '#a3743f'); for (const x of [190, 218]) { c.fillStyle = '#7d5429'; c.fillRect(x - 3, 40, 6, 34); c.beginPath(); c.moveTo(x - 11, 44); c.lineTo(x, 26); c.lineTo(x + 11, 44); c.fill(); } words(c, label, 128, 200, 58, '#6b4420'); }),
  crate: label => paint(256, 256, (c, w, h) => { for (let i = 0; i < 5; i++) { c.fillStyle = ['#a56c36', '#b17740', '#9b6430', '#ad733b', '#a06a35'][i]; c.fillRect(0, i * 51.2, w, 51.2); c.fillStyle = 'rgba(50,25,8,.55)'; c.fillRect(0, i * 51.2, w, 3); } grain(c, w, h, 'rgba(60,30,10,.25)', 90, 90); c.save(); c.translate(128, 128); c.rotate(-PI / 4); c.fillStyle = '#8a5627'; c.fillRect(-180, -17, 360, 34); c.restore(); frame(c, w, h, 34, '#8f5a2a'); frame(c, w, h, 4, '#5f3a18'); for (const x of [17, 239]) for (const y of [17, 239]) dot(c, x, y, 5, '#3c2814'); words(c, label, 128, 130, 60, '#fff2d8', '#4a2a0f'); }),
  iron: label => paint(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#8792a0'); g.addColorStop(.5, '#66707d'); g.addColorStop(1, '#4e5763'); c.fillStyle = g; c.fillRect(0, 0, w, h); frame(c, w, h, 26, '#56606d'); frame(c, w, h, 3, '#2d333b'); for (let i = 0; i < 6; i++) for (const [x, y] of [[13 + i * 46, 13], [13 + i * 46, 243], [13, 13 + i * 46], [243, 13 + i * 46]]) { dot(c, x, y + 1, 6, '#2d333b'); dot(c, x, y, 5, '#a9b4c1'); } words(c, label, 128, 130, 60, '#ffffff', '#23282f'); }),
  brick: () => paint(128, 64, (c, w, h) => { c.fillStyle = '#b4523a'; c.fillRect(0, 0, w, h); grain(c, w, h, 'rgba(70,20,10,.3)', 40, 14); frame(c, w, h, 5, '#d9c6b4'); }),
  plank: () => paint(256, 64, (c, w, h) => { c.fillStyle = '#d3a05b'; c.fillRect(0, 0, w, h); grain(c, w, h, 'rgba(110,60,20,.35)', 50, 120); frame(c, w, h, 4, '#8a5a28'); c.fillStyle = '#c4453a'; c.fillRect(0, 0, 18, h); c.fillRect(w - 18, 0, 18, h); }),
};
const PIPS = [[], [[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, -1], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]];
const bone = n => paint(128, 228, (c, w, h) => { c.fillStyle = '#f4ecd8'; c.fillRect(0, 0, w, h); frame(c, w, h, 5, '#c9bb9a'); c.fillStyle = '#8f8468'; c.fillRect(16, h / 2 - 2, w - 32, 4); for (const [k, y] of [[n % 6 + 1, h * .26], [(n * 2 + 3) % 6 + 1, h * .74]]) for (const [px, py] of PIPS[k]) dot(c, w / 2 + px * 30, y + py * 30, 11, '#22252e'); });
// Шар: цвет каждой точки считаем по направлению, поэтому рисунок не сплющен у полюсов
function globe(fn, label, ink = '#fff', edge = '#222') { return paint(512, 256, (c, w, h) => { const img = c.createImageData(w, h), rgb = {}; const of = s => rgb[s] ??= [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const v = (j + .5) / h * PI, u = (i + .5) / w * 2 * PI, q = of(fn(-cos(u) * sin(v), cos(v), sin(u) * sin(v), u, v)); img.data.set([...q, 255], (j * w + i) * 4); } c.putImageData(img, 0, 0); for (const x of [w / 4, w * 3 / 4]) words(c, label, x, h / 2, 40, ink, edge); }); }
const G = (1 + Math.sqrt(5)) / 2, ICO = [-1, 1].flatMap(a => [-1, 1].flatMap(b => [[0, a, b * G], [a, b * G, 0], [b * G, 0, a]])).map(v => v.map(q => q / hypot(1, G)));
const BALL = {
  beach: () => globe((x, y, z, u) => abs(y) > .95 ? '#ffffff' : ['#f2503b', '#ffffff', '#2f8fd8', '#ffffff', '#ffc93c', '#ffffff'][floor(u / (2 * PI) * 6)]),
  football: () => globe((x, y, z) => { const near = ICO.map(v => v[0] * x + v[1] * y + v[2] * z).sort((a, b) => b - a); return near[0] > .925 ? '#23262e' : near[0] - near[1] < .025 ? '#8a8f99' : '#f6f6f2'; }),
  wood: label => globe((x, y, z) => sin((y * 9 + sin(x * 3) * .6 + z * .5) * 3) > .55 ? '#8f5a2b' : '#b87b41', label, '#fff2d8', '#4a2a0f'),
  iron: label => globe((x, y, z) => abs(y) < .06 ? '#2d333b' : ICO.some(v => v[0] * x + v[1] * y + v[2] * z > .988) ? '#b4bfcc' : '#59636f', label, '#ffffff', '#23282f'),
  giant: label => globe((x, y, z, u) => abs(abs(y) - .55) < .04 || abs((u / PI * 3) % 1 - .5) > .47 ? '#7a3417' : '#ef8b3a', label, '#ffffff', '#7a3417'),
  bowl: () => globe((x, y, z) => [[.18, .95], [-.18, .95], [0, .85]].some(([a, b], i) => hypot(x - a, y - b * .98, z - (i === 2 ? .42 : .1)) < .11) ? '#0b0a14' : sin(x * 7 + sin(y * 5) * 2 + z * 4) > .6 ? '#5a3fa0' : '#33246b'),
};
const can = () => paint(256, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, i % 2 ? '#3f7fae' : '#336a94'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#24506f'; for (const y of [0, 38, 84, 120]) c.fillRect(0, y, w, 8); words(c, '40 кг', 64, 64, 30, '#fff', '#1c3d55'); words(c, '40 кг', 192, 64, 30, '#fff', '#1c3d55'); });

// Клин и подставка: грани без общих вершин, чтобы свет ложился ровно
function solid(faces) { const p = []; for (const f of faces) for (let i = 2; i < f.length; i++) p.push(...f[0], ...f[i - 1], ...f[i]); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g; }
const wedge = ([w, h, l]) => { const a = w / 2, A = [-a, 0, 0], B = [a, 0, 0], C = [a, h, 0], D = [-a, h, 0], E = [-a, 0, -l], F = [a, 0, -l]; return solid([[D, C, F, E], [B, A, D, C].reverse(), [A, E, D], [B, C, F]].map((f, i) => i === 1 ? [A, B, C, D] : f)); };
const prism = ([w, h, l]) => { const a = w / 2, b = l / 2; return solid([[[-a, 0, b], [a, 0, b], [0, h, b]], [[a, 0, -b], [-a, 0, -b], [0, h, -b]], [[a, 0, b], [a, 0, -b], [0, h, -b], [0, h, b]], [[-a, 0, -b], [-a, 0, b], [0, h, b], [0, h, -b]]]); };
const pin = () => new T.LatheGeometry([[0, -.7], [.13, -.7], [.2, -.5], [.22, -.28], [.18, 0], [.1, .24], [.085, .34], [.12, .5], [.115, .6], [.06, .69], [0, .7]].map(([x, y]) => new T.Vector2(x, y)), 20);
const pinSkin = () => paint(32, 256, (c, w, h) => { c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#d8352f'; c.fillRect(0, 74, w, 10); c.fillRect(0, 92, w, 10); });

export function makeProps(scene, things, level) {
  const flat = map => new T.MeshLambertMaterial({ map }), shiny = map => new T.MeshPhongMaterial({ map, shininess: 60, specular: '#59606b' }), cube = new T.BoxGeometry(1, 1, 1), sphere = new T.SphereGeometry(1, 40, 24), tube = new T.CylinderGeometry(1, 1, 1, 28), packs = new Map(), m = new T.Matrix4(), q = new T.Quaternion(), at = new T.Vector3(), size = new T.Vector3();
  const skin = t => { const real = t.place?.real && outfit(t); if (real) return real; const clean = t.place?.name === 'yard' && dress(t); if (clean) return clean; if (t.look === 'plain') return [t.shape === 'box' ? cube : t.shape === 'ball' ? sphere : tube, new T.MeshLambertMaterial({ color: t.color })]; if (t.look === 'domino') { const side = new T.MeshLambertMaterial({ color: '#d9cdae' }), face = flat(bone(t.face)); return [cube, [side, side, side, side, face, face]]; } if (t.shape === 'box') return [cube, (t.look === 'iron' ? shiny : flat)(BOX[t.look](t.label))]; if (t.shape === 'ball') return [sphere, (t.look === 'iron' || t.look === 'bowl' ? shiny : flat)(BALL[t.look](t.label))]; if (t.shape === 'can') { const lid = new T.MeshLambertMaterial({ color: '#2b5c80' }); return [tube, [flat(can()), lid, lid]]; } return [pin(), flat(pinSkin())]; };
  const near = t => { const [g, m] = skin(t); if (t.place?.name === 'yard' && !t.place.real) for (const q of [m].flat()) q.shadowSide = T.FrontSide; return [g, m]; }; // тень считаем по лицу вещи, а не по спине: иначе под шаром светлый серп
  const put = mesh => { mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; scene.add(mesh); return mesh; };
  for (const t of things.list) {
    if (t.kin || t.glass || t.own) continue; // рисуют другие: люльку и дрезину tochki-vid.js, стекло steklo-vid.js, вещи с own тот, кто их поставил
    if (t.fixed) { const mesh = put(t.place?.real ? fixture(t, t.shape === 'wedge' ? wedge(t.size) : prism(t.size)) : new T.Mesh(t.shape === 'wedge' ? wedge(t.size) : prism(t.size), new T.MeshLambertMaterial({ color: t.place?.name === 'yard' ? t.shape === 'wedge' ? TONE.wedge : TONE.stand : t.shape === 'wedge' ? '#c98a4b' : '#6b7480' }))); mesh.position.set(t.home.x, t.home.y, -t.home.z); continue; }
    const key = `${t.look} ${t.shape} ${t.label ?? ''} ${t.look === 'domino' ? t.face : ''} ${t.color ?? ''} ${t.place?.name} ${t.place?.real ? `${t.mat} ${sort(t)}` : ''}`; if (!packs.has(key)) packs.set(key, []); packs.get(key).push(t);
  }
  const meshes = [...packs.values()].map(list => { const mesh = put(new T.InstancedMesh(...near(list[0]), list.length)); mesh.instanceMatrix.setUsage(T.DynamicDrawUsage); return [farMany(mesh, put => { for (const t of list) put(t.p.x, t.p.y, -t.p.z, (t.size ? Math.hypot(...t.size) / 2 : Math.hypot(t.r ?? 1, (t.h ?? 0) / 2, t.shape === 'can' ? t.r : 0)) + .3); }, Math.max(...list.map(t => t.shape === 'ball' ? t.r : 1))), list]; });
  // Горлышки бутылок и ручки скалки (neck, tail), и что налипло (parts: кольцо [r, h, y, цвет] или брусок [x, y, z, w, h, d, цвет] от середины вещи, y вдоль неё): ездят вместе с вещью
  const extras = t => [...[[t.neck, 1], [t.tail, -1]].filter(([n]) => n).map(([n, s]) => [tube, [n.r, n.h, n.r], [0, (t.h + n.h) / 2 * s, 0], n.color ?? t.color]), ...(t.parts ?? []).map(p => p.length === 4 ? [tube, [p[0], p[1], p[0]], [0, p[2], 0], p[3]] : [cube, p.slice(3, 6), [p[0], p[1], -p[2]], p[6]])];
  const necks = things.list.filter(t => !t.glass && !t.own).flatMap(t => extras(t).map(([shape, scale, off, color]) => { const mesh = put(new T.Mesh(shape, new T.MeshLambertMaterial({ color }))); mesh.scale.set(...scale); return [mesh, t, off]; })), up = new T.Vector3(), hold = ([mesh, t, off]) => { q.set(-t.q.x, -t.q.y, t.q.z, t.q.w); up.set(...off).applyQuaternion(q); mesh.quaternion.copy(q); mesh.position.set(t.p.x, t.p.y, -t.p.z).add(up); }; necks.forEach(hold);
  const place = (mesh, i, t) => { at.set(t.p.x, t.p.y, -t.p.z); q.set(-t.q.x, -t.q.y, t.q.z, t.q.w); if (t.shape === 'box') size.set(...t.size); else if (t.shape === 'ball') size.setScalar(t.r); else if (t.shape === 'can') size.set(t.r, t.h, t.r); else size.setScalar(1); mesh.setMatrixAt(i, m.compose(at, q, size)); };
  for (const [mesh, list] of meshes) list.forEach((t, i) => place(mesh, i, t));
  // Плиты «Заново»: наступил, и всё рядом возвращается на место
  const discs = things.plates.map(p => { const disc = new T.Mesh(new T.CylinderGeometry(p.r, p.r + .08, .06, 40), new T.MeshLambertMaterial(placeOf(level, p)?.name === 'yard' ? { color: '#7fae86', emissive: '#7fae86', emissiveIntensity: .04 } : { color: '#2f9e6b', emissive: '#4dffac', emissiveIntensity: .15 })), ring = new T.Mesh(new T.RingGeometry(p.r * .55, p.r * .7, 40), new T.MeshBasicMaterial(placeOf(level, p)?.name === 'yard' ? { color: '#f1f4e2' } : { color: '#d9ffe9' })); ring.rotation.x = -PI / 2; ring.position.y = .035; disc.add(ring); disc.position.set(p.x, (p.y ?? 0) + .03, -p.z); disc.receiveShadow = true; scene.add(disc); return [disc, p]; });
  const all = [...meshes.map(([mesh, list]) => [mesh, list[0].home]), ...necks.map(([mesh, t]) => [mesh, t.home]), ...discs.map(([disc, p]) => [disc, p])].map(([mesh, at]) => [mesh, placeOf(level, at)]);
  // here: где сейчас деды. Предметы соседнего места не рисуем
  return function show(here) {
    for (const [mesh, place] of all) mesh.visible = place === here;
    for (const n of necks) if (n[1].moved) hold(n);
    for (const [mesh, list] of meshes) { let any = false; list.forEach((t, i) => { if (t.moved) { place(mesh, i, t); t.moved = false; any = true; } }); if (any) mesh.instanceMatrix.needsUpdate = true; }
    for (const [disc, p] of discs) { disc.material.emissiveIntensity = .15 + (p.glow ?? 0) * .9; disc.position.y = (p.y ?? 0) + (p.on ? .005 : .03); }
  };
}
