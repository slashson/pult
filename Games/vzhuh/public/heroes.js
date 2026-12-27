// Бойцы «Махача» за рулём: Паша, Юля Твикс, Вовико, DiMos. Янчик, Настя, Альбина и Ира в heroes-girls.js. Лица, волосы, одежда и надписи перенесены из игры «Махач» (portraits.js, voviko.js, dimos.js):
// там правили, поправьте и здесь. Ног нет, они в кузове. Голова крупнее, чем там.
// Каждый: { parts, arms, extra, decals, kit }. extra.kart: деталь на карте, в портрет не идёт. kit: чем его карт отличается, { trim, pipe, ring, stripe, parts, decals }.
import { join } from './drivers.js';
import { yanchik, nastya, albina, ira } from './heroes-girls.js';
import { T, pi, group, mesh, ball, box, tube, hoop, link, curve, surface, lock, speckle, label, flat, bake, reach, sew } from './heroes-kit.js';

const ink = 0x211c30, white = 0xfffbf2, red = 0xc51a32, berry = 0xa11149, cocoa = 0x47202a, caramel = 0x973b23, brass = 0xffbf45, yellow = 0xffc42c, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const glint = { pupil: .03 }, still = { still: true }, glow = { coat: 1.15 };

// Туловище и голова на сиденье. lean: наклон вперёд, чтобы спину было видно сверху
export function sit({ body = .66, head = .69, y = .57, z = .19, neck = 1.36, lean = .1 }) {
  const root = group(null, 0, y, z); root.rotation.set(-lean, pi, 0, 'XYZ'); const waist = group(root); waist.scale.setScalar(body);
  const top = group(root, 0, neck * body, .05); top.rotation.x = -lean * .8; top.scale.setScalar(head); return { root, waist, head: top };
}
export function finish(root, { arms, extra, kit }) {
  // Живая деталь: своя веточка дерева, качается вокруг начала своей группы
  const at = extra.node.getWorldPosition(new T.Vector3()); extra.node.removeFromParent(); const own = group(null); own.position.copy(at); extra.node.position.set(0, 0, 0); extra.node.quaternion.copy(extra.turn); extra.node.scale.copy(extra.size); own.add(extra.node);
  const shape = bake(own, { from: at }).parts, { parts, decals } = bake(root), k = kit ? bake(kit.root, { look: 0 }) : null;
  return { hero: true, parts, arms, decals: sew([...decals, ...arms.decals]), extra: { count: extra.count ?? 1, kart: extra.kart, shape, move: (set, s) => extra.move(set, s, at) }, kit: { ...kit, root: null, parts: k?.parts ?? [], decals: k ? sew(k.decals) : null } };
}
// Запомнить, как веточка стояла в мире, до того как её снимут
export function alive(node, move) { node.updateWorldMatrix(true, true); return { node, turn: node.getWorldQuaternion(new T.Quaternion()), size: node.getWorldScale(new T.Vector3()), move }; }

// Надпись на коробке со скруглением: face 1 спереди, −1 сзади
function onBox(root, kind, [bw, bh, bd, r], cy, x, y, w, h, face) {
  const drop = (v, half) => { const o = Math.max(0, Math.abs(v) - half + r); return r - Math.sqrt(Math.max(0, r * r - Math.min(o, r) ** 2)); };
  return label(root, kind, (u, v) => { const px = x + (u - .5) * w * face, py = y + (v - .5) * h; return [px, py, face * (bd / 2 - Math.max(drop(px, bw / 2), drop(py - cy, bh / 2)) + .008)]; }, 14, 6);
}
// Наклейка на боку карта, на крутом боку поплавка
function onPod(root, kind, w, h, y = .43) {
  for (const s of [-1, 1]) label(root, kind, (u, v) => { const z = .02 - s * (u - .5) * w, py = y + (v - .5) * h; return [s * (.578 + .232 * Math.sqrt(Math.max(0, 1 - ((py - .4) / .242) ** 2 - ((z - .02) / .443) ** 2))), py, z]; }, 10, 5);
}

/* ---------- Паша и Юля ---------- */
function grin(head, pasha) {
  const ribbon = (paint, top, bottom, half, depth) => surface(head, paint, 14, 2, (u, v) => { const k = u * 2 - 1, x = k * half, y = bottom(k) + (top(k) - bottom(k)) * v; return [x, y, depth + .484 * Math.sqrt(1 - (x / .474) ** 2 - (y / .565) ** 2)]; });
  if (pasha) { ribbon(0x802932, u => -.184 + .036 * u * u, u => -.297 + .135 * u * u, .245, .017); ribbon(white, u => -.196 + .024 * u * u, u => -.264 + .087 * u * u, .207, .026); }
  else ribbon(0xaf1841, u => -.196 + .069 * u * u, u => -.258 + .125 * u * u, .169, .022);
}
function portrait(head, pasha) {
  const skin = pasha ? 0xf2ab85 : 0xf8ac82, hair = pasha ? 0x462e27 : cocoa; ball(head, skin, 0, 0, 0, .477, .565, .484);
  for (const s of [-1, 1]) {
    ball(head, skin, s * .466, -.049, 0, .099, .141, .098); ball(head, 0xd4715c, s * .506, -.052, .063, .049, .083, .045);
    const eye = group(head, s * .187, .026, .441); eye.rotation.y = s * .37; eye.userData.eye = true; const r = pasha ? .089 : .122;
    ball(eye, hair, 0, .012, 0, .133, r, .039); ball(eye, white, 0, 0, .008, .13, r, .042); ball(eye, pasha ? 0x545646 : 0x743c1b, .01, 0, .041, r * .702, r * .908, .02, glint); ball(eye, ink, .01, .002, .058, r * .48, r * .69, .013, glint); ball(eye, 0xffffff, -.006, .036, .069, .018, .018, .018, glint);
    ball(eye, hair, 0, .166, .003, .144, pasha ? .037 : .026, .03, still).rotation.z = s * (pasha ? .128 : .227);
    if (!pasha) { link(eye, ink, [s * .088, .059, .015], [s * .158, .092, .034], .012); hoop(head, brass, s * .485, -.207, .034, .082, .021).rotation.y = s * .59; for (let j = 0; j < 3; j++) ball(eye, 0xcd6b4a, s * (.022 + j * .035), -.135 + j % 2 * .017, -.008, .011, .011, .011, still); }
  }
  ball(head, skin, 0, -.074, .47, pasha ? .086 : .064, .065, pasha ? .101 : .065); grin(head, pasha);
  if (pasha) { // короткая стрижка с выбритыми висками
    const cap = (reach, line, rise, wide, deep) => (u, v) => { const a = (u - .5) * 2 * pi, c = Math.cos(a), t = (1 - v) * (reach - line * Math.max(0, c) ** .8), r = Math.sin(t) ** .8; return [wide * r * Math.sin(a), .05 + rise * Math.cos(t), -.01 + deep * r * c]; };
    surface(head, 0x77513f, 36, 12, cap(1.74, .8, .552, .494, .505)); surface(head, 0x3a261e, 36, 10, cap(1.1, .14, .575, .492, .503), { fur: [1900, .062, [0x35231c, 0x49312a, 0x614238, 0x2c1c17, 0x553a2d], -.1] });
    return null;
  }
  ball(head, hair, 0, .136, -.144, .566, .592, .537);
  for (const s of [-1, 1]) { ball(head, caramel, s * .415, .216, .142, .139, .362, .187).rotation.z = .203 * s; ball(head, hair, s * .248, .414, .235, .32, .184, .198).rotation.z = -s * .48; box(head, brass, s * .426, .31, .294, .059, .195, .041, .018).rotation.set(.195, s * .56, s * .54); }
  const tail = group(head, 0, .516, -.479); ball(tail, berry, 0, 0, 0, .226, .205, .191); ball(tail, brass, 0, .01, -.062, .225, .21, .159);
  ball(tail, cocoa, 0, -.138, -.349, .32, .486, .312).rotation.x = .64; ball(tail, caramel, 0, -.552, -.513, .222, .359, .256).rotation.x = -.156; ball(tail, cocoa, 0, -.758, -.598, .172, .143, .26); return tail;
}
const SHIRT = [.974, 1.013, .665, .221], JACKET = [1.003, .66, .695, .18];
function pasha() {
  const skin = 0xf2ab85, { root, waist, head } = sit({ neck: 1.4 }); portrait(head, true);
  box(waist, white, 0, .467, 0, ...SHIRT); tube(waist, skin, 0, .976, 0, .219, .24); tube(waist, ink, 0, .929, 0, .247, .097, .315).scale.z = .92; box(waist, ink, 0, -.116, 0, .897, .276, .617, .13);
  for (const s of [-1, 1]) { link(waist, ink, [s * .222, .899, .206], [0, .739, .335], .033); box(waist, red, s * .472, .431, 0, .041, .525, .117, .017); }
  onBox(waist, 'post', SHIRT, .467, 0, .627, .593, .185, 1); onBox(waist, 'dhl', SHIRT, .467, 0, .433, .769, .251, 1); box(waist, yellow, 0, .241, .334, .57, .032, .011);
  // На спине то же крупнее: туда смотрит камера
  onBox(waist, 'dhl', SHIRT, .467, 0, .7, .86, .3, -1); onBox(waist, 'post', SHIRT, .467, 0, .47, .74, .22, -1); box(waist, yellow, 0, .33, -.334, .6, .04, .011);
  // Жёлтые посылочные ящики по бокам. Крышки хлопают на кочках
  const kit = group(null), lids = group(root); lids.position.copy(root.worldToLocal(new T.Vector3(0, .84, .2))); lids.quaternion.copy(root.quaternion).invert();
  for (const s of [-1, 1]) {
    box(kit, yellow, s * .665, .7, .1, .27, .28, .44, .035); box(kit, red, s * .665, .7, .1, .276, .284, .05, .02);
    flat(kit, 'dhl', s * .803, .69, .1, .4, .15).rotation.y = s * pi / 2; flat(kit, 'dhl', s * .665, .7, .323, .24, .11);
  }
  box(lids, 0xffd65c, 0, .018, -.22, .29, .045, .46, .02); box(lids, red, 0, .02, -.22, .294, .05, .05, .02); box(lids, 0x8a5a12, 0, .018, -.45, .09, .05, .02, .008);
  return finish(root, { extra: { ...alive(lids, (set, s) => { for (let i = 0; i < 2; i++) { const k = i ? 1 : -1, open = clamp(Math.abs(s.bob) * 3.2 - .03 + Math.max(0, s.side * k) * .4, 0, .7); set(i, k * .665, .84, .32, open, 0, 0, 1, 1, 1); } }), count: 2, kart: true },
    arms: reach({ shoulder: [.33, 1.05, .12], r: .085, thick: t => t < .4 ? 1.18 : 1 - t * .2, sleeve: t => t < .42 ? white : skin, hand: skin, rings: [{ t: .42, r: .104, h: .045, paint: 0xffc330 }, { t: .8, r: .078, h: .03, paint: ink }] }),
    kit: { root: kit, trim: '#ffd23e', stripe: false, ring: '#c51a32' } });
}
function wrapper(parent) {
  const p = group(parent); box(p, brass, 0, 0, 0, .63, .213, .086, .036);
  for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) box(p, k % 2 ? brass : 0xffe083, s * .331, (k - 1.5) * .052, 0, .064, .052, .026).rotation.y = s * (k % 2 ? .46 : -.46); const l = flat(p, 'twix', 0, 0, s * .046, .652, .212); if (s < 0) l.rotation.y = pi; }
  return p;
}
function yulia() {
  const skin = 0xf8ac82, { root, waist, head } = sit({ neck: 1.4 }), tail = portrait(head, false);
  box(waist, berry, 0, .467, 0, ...SHIRT); tube(waist, skin, 0, .976, 0, .219, .24); tube(waist, yellow, 0, .929, 0, .247, .097, .315).scale.z = .92; box(waist, 0xffb629, 0, .602, 0, ...JACKET); box(waist, 0x601930, 0, .591, .338, .048, .604, .04, .019);
  link(waist, cocoa, [.322, .872, .286], [-.424, .142, .326], .058); link(waist, brass, [.308, .885, .318], [-.435, .154, .36], .014);
  link(waist, cocoa, [.33, .88, -.27], [-.44, .3, -.36], .05); link(waist, brass, [.33, .89, -.3], [-.44, .31, -.4], .014);
  onBox(waist, 'twix', JACKET, .602, 0, .56, .9, .33, -1);
  // Сумка с батончиками: на правом боку, но выше, чем в «Махаче», чтобы не утонула в кузове
  const bag = group(waist, -.66, .5, -.4); bag.rotation.y = pi - .45; bag.scale.setScalar(.82);
  box(bag, 0x681b36, 0, 0, 0, .886, .55, .323, .114); box(bag, 0xb5204e, 0, -.013, .11, .874, .474, .177, .079); box(bag, brass, 0, .226, 0, .901, .047, .325, .019); box(bag, ink, 0, .253, 0, .821, .019, .243, .008); flat(bag, 'twix', 0, -.022, .204, .679, .225);
  for (const s of [-1, 1]) { hoop(bag, brass, s * .419, .239, 0, .054, .018); const bar = wrapper(bag); bar.scale.setScalar(.68); bar.position.set(s * .189, .312, 0); bar.rotation.z = s * .67; }
  const kit = group(null); for (const s of [-1, 1]) { const w = wrapper(kit); w.scale.set(.8, .8, 1.3); w.position.set(s * .6, .655, -.02); w.rotation.set(-pi / 2 + .0, 0, 0); w.rotation.set(-1.05, s * pi / 2, 0, 'YXZ'); }
  return finish(root, { extra: alive(tail, (set, s, p) => set(0, p.x, p.y, p.z, s.bob * 1.6 + Math.sin(s.time * 4) * .05, 0, s.side * 1.25, 1, 1, 1)),
    arms: reach({ shoulder: [.32, 1.04, .12], r: .1, thick: t => 1.12 - t * .28, sleeve: t => t < .32 ? 0xffb629 : t < .86 ? 0xfbb337 : skin, hand: skin, fist: .092, rings: [{ t: .84, r: .088, h: .05, paint: 0x9b1740 }, { t: .76, r: .09, h: .02, paint: 0xffe083 }] }),
    kit: { root: kit, trim: '#ffc93c', pipe: '#ffc247', ring: '#8a1f45', stripe: true } });
}

/* ---------- Вовико ---------- */
const COAT = ['#5d616e', '#686c7a', '#747887', '#555965'], HAIRS = ['#c3c7d0', '#7d8191', '#565865', '#444552', '#9ca3af'];
function voviko() {
  const skin = 0xe6a57d, wine = 0x861832, scarlet = 0xca3048, coat = speckle(...COAT), felt = speckle('#45434a', '#4c4a51', '#3e3c43', '#504e56'), beard = speckle('#83523a', '#74472f', '#8f5d43', '#7c4c35');
  const { root, waist, head } = sit({ neck: 1.36, head: .68 }), sphere = limit => { const g = new T.SphereGeometry(1, 26, 18), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.min(p.getZ(i), limit)); g.computeVertexNormals(); return g; };
  // Капюшон чуть сполз: над ним видно кепку. Он и есть живая деталь
  const hood = group(head, 0, -.5, -.2); const in_ = group(hood, 0, .5, .2);
  mesh(in_, sphere(.414), coat, 0, -.13, -.23, { fur: [1300, .08, HAIRS] }).scale.set(.67, .6, .62); mesh(in_, sphere(.43), scarlet, 0, -.12, -.1).scale.set(.575, .56, .573);
  curve(in_, coat, [[-.46, -.612, .15], [-.607, -.245, .16], [-.59, .13, .06], [-.4, .37, -.06], [0, .46, -.12], [.4, .37, -.06], [.59, .13, .06], [.607, -.245, .16], [.46, -.612, .15]], .105, { fur: [1200, .07, HAIRS] }, 30);
  box(head, wine, 0, -.339, .133, .924, .52, .163, .08);
  for (const s of [-1, 1]) { curve(head, scarlet, [[s * .127, -.57, .356], [s * .414, -.417, .274], [s * .503, -.116, .164], [s * .477, .208, .076]], .079); curve(head, wine, [[s * .16, -.537, .378], [s * .397, -.355, .339], [s * .471, .117, .204]], .012); }
  const f = group(head, 0, .007, .048); ball(f, skin, 0, -.004, .041, .455, .531, .455);
  surface(f, beard, 40, 8, (u, v) => { const a = (u - .5) * 3.94, y = -.532 + v * (.187 + .295 * Math.sin(a) ** 2), r = .463 * Math.sqrt(Math.max(0, 1 - ((y + .004) / .532) ** 2)); return [r * Math.sin(a), y, .042 + r * Math.cos(a)]; });
  for (const s of [-1, 1]) {
    const eye = group(f, s * .172, -.026, .456); eye.rotation.y = s * .386; eye.userData.eye = true;
    ball(eye, white, 0, 0, 0, .132, .076, .031); ball(eye, 0x59402a, 0, .007, .024, .062, .07, .02, glint); ball(eye, ink, 0, .006, .04, .039, .052, .013, glint); ball(eye, 0xffffff, -.017, .027, .051, .011, .011, .011, glint);
    ball(eye, 0x5d3928, 0, .122, .037, .133, .022, .021, still).rotation.z = s * .143; ball(eye, skin, 0, .068, .04, .133, .028, .017, still).rotation.z = s * .119; ball(f, 0x74472f, .075 * s, -.202, .463, .086, .016, .018).rotation.set(0, s * .175, -s * .13);
  }
  ball(f, skin, 0, -.077, .48, .079, .095, .074); ball(f, 0x904537, 0, -.252, .443, .113, .019, .016); ball(f, 0xda8567, 0, -.279, .431, .073, .013, .012);
  // Кепка с надписью. Сзади надпись повторена: лица в гонке почти не видно
  const hat = group(head, 0, .245, .064); mesh(hat, new T.SphereGeometry(1, 32, 14, 0, 2 * pi, 0, pi * .54), felt, 0, .041, 0).scale.set(.529, .417, .555); ball(hat, 0x5a585f, 0, .46, 0, .05, .025, .05);
  const visor = (u, v) => [(u - .5) * 1.116, .038 - .147 * (2 * u - 1) ** 2 - .032 * v, .103 + Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)) * (.263 + .501 * v)];
  surface(hat, felt, 26, 5, visor, { both: true }); curve(hat, 0x6a6870, Array.from({ length: 21 }, (_, i) => visor(i / 20, 1)), .021, {}, 30);
  for (const back of [0, pi]) label(hat, 'cap', (u, v) => { const a = (u - .5) * 1.5 + back, y = .084 + .23 * v + (back ? .035 : 0), r = .54 * Math.sqrt(1 - ((y - .041) / .417) ** 2); return [Math.sin(a) * r, y, Math.cos(a) * r * 1.05]; }, 22, 6);
  box(waist, coat, 0, .472, -.06, 1.174, .989, .831, .226).userData.fur = [950, .065, HAIRS]; box(waist, scarlet, 0, .527, .323, .618, .874, .168, .083); box(waist, wine, 0, .531, .417, .023, .852, .018, .009); box(waist, 0xceced2, 0, .801, .437, .046, .09, .028, .012);
  for (const s of [-1, 1]) curve(waist, coat, [[s * .24, .097, .364], [s * .297, .558, .362], [s * .405, .887, .288]], .121, { fur: [300, .06, HAIRS] });
  // Меховой ободок кабины и две синие бутылки, как на экране выбора «Махача»
  const kit = group(null), trim = mesh(kit, new T.TorusGeometry(.47, .08, 7, 26), coat, 0, .61, .12, { fur: [800, .05, HAIRS] }); trim.rotation.x = pi / 2;
  for (const s of [-1, 1]) { const b = group(kit, s * .5, 1.1, .73), glass = 0x1d4fc0; b.rotation.z = -s * .2; b.scale.setScalar(.8); tube(b, glass, 0, -.412, 0, .121, .442, .12); tube(b, glass, 0, -.143, 0, .065, .12, .122); tube(b, glass, 0, .03, 0, .057, .27); tube(b, 0x9fc0ff, 0, .17, 0, .073, .06); tube(b, white, 0, -.4, 0, .1235, .17, .1235); ball(b, glass, 0, -.626, 0, .12, .028, .12); }
  onPod(kit, 'flight', .3, .22);
  return finish(root, { extra: alive(hood, (set, s, p) => set(0, p.x, p.y, p.z, clamp(s.bob * 1.3 + Math.sin(s.time * 5) * .012, -.08, .4), 0, s.side * .4, 1, 1, 1)),
    arms: reach({ shoulder: [.36, 1.02, .14], r: .125, thick: t => 1.05 - t * .2, sleeve: coat, hand: skin, hair: [450, .06, HAIRS], rings: [{ t: .86, r: .1, h: .05, paint: scarlet }] }),
    kit: { root: kit, trim: '#e23a50', stripe: false, pipe: '#d9dbe4' } });
}

/* ---------- DiMos ---------- */
// Сечения снизу вверх. Возвращает функцию: точка на передней стороне
export function shape(root, paint, rows, what) {
  const g = new T.LatheGeometry(rows.map(([y, w]) => new T.Vector2(w, y)), 32), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const [, w, d, z = 0] = rows[j % rows.length]; p.setZ(j, z + p.getZ(j) * d / (w || 1)); }
  g.computeVertexNormals(); const n = g.attributes.normal, last = p.count - rows.length, v = new T.Vector3(), w = new T.Vector3(); // шов развёртки сглаживаем
  for (let j = 0; j < rows.length; j++) { v.fromBufferAttribute(n, j).add(w.fromBufferAttribute(n, j + last)).normalize(); n.setXYZ(j, v.x, v.y, v.z); n.setXYZ(j + last, v.x, v.y, v.z); }
  mesh(root, g, paint, 0, 0, 0, what);
  return (x, y, offset = 0, face = 1) => { let k = 1; while (k < rows.length - 1 && y > rows[k][0]) k++; const a = rows[k - 1], b = rows[k], u = clamp((y - a[0]) / (b[0] - a[0])), at = i => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * u; return [x, y, at(3) + face * (at(2) * Math.sqrt(Math.max(0, 1 - (x / at(1)) ** 2)) + offset)]; };
}
function dimos() {
  const skin = 0xe6a682, coffee = 0x422a24, dark = 0x141421, snow = 0xfafaff, jersey = 0xebebf6, rubber = 0x171524, pink = 0xff87ac, { root, waist, head } = sit({ neck: 1.42, lean: .1 });
  const face = shape(head, skin, [[-.56, 0, 0, .09], [-.544, .126, .135, .087], [-.49, .232, .235, .079], [-.398, .323, .318, .053], [-.255, .397, .407, .022], [-.09, .448, .46], [.05, .454, .471], [.2, .445, .459], [.32, .42, .424], [.43, .362, .358], [.515, .274, .261], [.566, .176, .178], [.583, 0, 0]]);
  for (const s of [-1, 1]) {
    ball(head, skin, .445 * s, -.033, -.027, .1, .152, .096).rotation.z = -s * .18; ball(head, 0xc67357, .48 * s, -.04, .04, .05, .089, .036); ball(head, skin, .46 * s, -.081, .067, .033, .042, .022);
    const eye = group(head, ...face(s * .181, .009, .002)), px = .01 - s * .021, lift = s === 1 ? .018 : 0; eye.rotation.y = s * .405; eye.userData.eye = true;
    ball(eye, coffee, 0, .009, 0, .119, .078, .036); ball(eye, snow, 0, 0, .01, .117, .076, .039); ball(eye, 0x505c52, px, 0, .044, .059, .073, .018, glint); ball(eye, dark, px, .002, .058, .04, .055, .012, glint); ball(eye, 0xffffff, px - .015, .031, .069, .015, .015, .015, glint);
    curve(head, coffee, [face(s * .076, .131 + lift, .008), face(s * .169, .169 + lift, .012), face(s * .249, .165 + lift, .012), face(s * .307, .127 + lift, .003)], .025, {}, 10); ball(head, coffee, ...face(s * .139, .151 + lift, .004), .083, .032, .024).rotation.set(0, s * .345, s * .34);
  }
  ball(head, skin, 0, -.064, .447, .058, .116, .063); ball(head, skin, 0, -.103, .47, .074, .061, .086);
  const smile = (paint, w, top, bottom, depth) => surface(head, paint, 18, 3, (u, v) => { const x = 2 * u - 1; return face(w * x, bottom(x) + (top(x) - bottom(x)) * v + .013 * x, depth); });
  smile(0x9d4246, .207, x => -.196 + .024 * x * x, x => -.309 + .137 * x * x, .009); smile(0x531e2b, .2, x => -.212 + .038 * x * x, x => -.293 + .119 * x * x, .016); smile(0xfffaf1, .171, x => -.21 + .024 * x * x, x => -.267 + .081 * x * x, .024); ball(head, 0x713b33, ...face(.08, -.403, .002), .018, .018, .012);
  surface(head, 0x543b31, 40, 14, (u, v) => { const a = (u - .5) * 2 * pi, c = Math.cos(a), end = 1.64 - .7 * c + .054 * Math.cos(a * 4) * Math.max(0, c) ** 4, t = (1 - v) * end, r = Math.sin(t) ** .76; return [.472 * r * Math.sin(a), .054 + .56 * Math.cos(t), -.006 + .501 * r * c]; }, { fur: [1100, .026, [0x34241e, 0x452922, 0x785442, 0x56372c], .2] });
  const shirt = shape(waist, jersey, [[-.035, 0, 0], [0, .377, .285], [.19, .385, .294], [.34, .414, .307], [.55, .48, .342], [.706, .519, .344], [.79, .493, .33], [.862, .383, .286], [.925, .218, .204], [.93, 0, 0]]);
  tube(waist, skin, 0, .978, 0, .186, .238, .212); tube(waist, snow, 0, .921, 0, .231, .052, .25).scale.z = .93; box(waist, snow, 0, -.105, 0, .86, .31, .607, .123);
  for (const s of [-1, 1]) for (const d of [1, -1]) curve(waist, 0xc3c6da, [shirt(.215 * s, .885, 0, d), shirt(.348 * s, .78, 0, d), shirt(.405 * s, .663, 0, d), shirt(.423 * s, .57, 0, d)], .009, {}, 10);
  label(waist, 'ua', (u, v) => shirt(.214 + (u - .5) * .274, .501 + .16 * v, .008), 10, 4); label(waist, 'ua', (u, v) => shirt((.5 - u) * .62, .4 + .36 * v, .01, -1), 14, 6);
  // Наушники на шее подпрыгивают на кочках
  const cans = group(waist, 0, .9, 0), can = group(cans, 0, -.9, 0);
  curve(can, rubber, [[-.229, .897, .289], [-.37, .94, .06], [-.32, .97, -.22], [0, .985, -.33], [.32, .97, -.22], [.37, .94, .06], [.229, .897, .289]], .055, {}, 24); curve(can, pink, [[-.3, 1.0, -.24], [0, 1.025, -.345], [.3, 1.0, -.24]], .032, {}, 12);
  for (const s of [-1, 1]) { const c = group(can, s * .2, .856, .345); c.rotation.set(-.3, s * .43, s * -.17); ball(c, rubber, 0, 0, -.031, .163, .161, .084); tube(c, 0x2a2a3c, 0, 0, .03, .151, .078, .147).rotation.x = pi / 2; hoop(c, 0x5d5c6e, 0, 0, .071, .133, .012); tube(c, dark, 0, 0, .076, .124, .024, .122).rotation.x = pi / 2; hoop(c, pink, 0, 0, .09, .087, .012); for (let n = -2; n <= 2; n++) box(c, 0xd5d4e0, n * .021, 0, .093, .012, [.042, .078, .11, .056, .031][2 + n], .006); }
  curve(waist, dark, [[-.144, .74, .385], [-.191, .57, .345], [-.148, .237, .315], [-.214, .062, .29]], .01, {}, 12);
  // Плюшевый ободок кабины, как его тапочки, крокодил на боку и две пластинки SoAmI сзади
  const kit = group(null); mesh(kit, new T.TorusGeometry(.47, .08, 7, 26), pink, 0, .61, .12, { fur: [750, .055, [0xff99bd, 0xff78a4, 0xffc7d7, 0xf4789c, 0xffabc3]] }).rotation.x = pi / 2;
  for (const s of [-1, 1]) { const d = group(kit, s * .52, 1.0, .9); d.rotation.set(-.2, s * .25, -s * .12); tube(d, 0x1b1826, 0, 0, 0, .23, .03, .23, 26).rotation.x = pi / 2; for (const r of [.13, .165, .2]) hoop(d, 0x55496f, 0, 0, .014, r, .004); for (const z of [-1, 1]) { tube(d, 0xd73175, 0, 0, z * .012, .105, .014, .105).rotation.x = pi / 2; const l = flat(d, 'soami', 0, 0, z * .021, .2, .1); if (z < 0) l.rotation.y = pi; } }
  onPod(kit, 'croc', .44, .26);
  return finish(root, { extra: alive(cans, (set, s, p) => set(0, p.x, p.y + Math.max(0, s.bob) * .5, p.z, s.bob * .7, 0, s.side * .45, 1, 1, 1)),
    arms: reach({ shoulder: [.33, 1.07, .13], r: .085, thick: t => 1.12 - t * .22, sleeve: t => t < .9 ? jersey : skin, hand: skin, rings: [{ t: .88, r: .078, h: .05, paint: snow }, { t: .8, r: .082, h: .055, paint: rubber, side: -1 }, { t: .8, paint: 0x44455c, side: -1, shape: () => new T.BoxGeometry(.05, .085, .1).translate(-.05, 0, .03) }, { t: .8, r: .083, h: .04, paint: 0x2545b2, side: 1 }, { t: .74, r: .084, h: .018, paint: pink, side: 1 }] }),
    kit: { root: kit, trim: '#ffffff', stripe: false } });
}
export const HERO = { pasha, yulia, voviko, dimos, yanchik, nastya, albina, ira };
