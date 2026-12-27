// Янчик, Настя, Альбина и Ира за рулём. Перенесены из «Махача» (yanchik.js, nastya.js, albina.js, ira.js), там правили, поправьте и здесь.
// Камера почти всегда сзади, поэтому главная примета у каждой на спине: букет, длинные пряди, баночки с химией, у Иры сумка с пивом.
import { T, pi, group, mesh, ball, box, tube, hoop, curve, link, surface, speckle, label, lock, reach } from './heroes-kit.js';
import { sit, finish, alive, shape } from './heroes.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, soft = t => (t = clamp(t), t * t * (3 - 2 * t));
const ink = 0x1d1826, snow = 0xfffaf4, steel = 0xdfe4ee, gold = 0xf2b544, glint = { pupil: .024 }, still = { still: true };

/* ---------- лицо ---------- */
// Глаз с подведённым веком. tilt: насколько выше внешний уголок, wing: стрелка
function gaze(head, face, s, { x = .18, y = .004, w = .122, h = .094, iris, lid, tilt = .2, wing = .03 }) {
  const eye = group(head, ...face(s * x, y, .002)); eye.rotation.set(0, s * .4, s * tilt * .5); eye.userData.eye = true;
  ball(eye, snow, 0, 0, 0, w, h, .04); ball(eye, iris, -s * .008, 0, .03, .064, .072, .02, glint); ball(eye, ink, -s * .008, 0, .046, .037, .046, .012, glint); ball(eye, 0xffffff, -s * .008 - .017, .026, .057, .015, .015, .015, glint);
  const top = [-1, -.6, -.2, .2, .6, 1].map(k => [k * w * 1.0, h * .82 * (1 - Math.abs(k) ** 2.2) + .008, .012 + .034 * Math.sqrt(1 - k * k * .96)]);
  curve(eye, lid, top.map(([x, y, z]) => [x * .96, y + .022, z - .008]), .021, {}, 10); if (s > 0) top.push([w + wing, wing * .7, .004]); else top.unshift([-w - wing, wing * .7, .004]); curve(eye, ink, top, .0115, {}, 14);
}
const brow = (head, face, s, paint, points, thick) => { const p = points.map(([x, y]) => face(s * x, y, .008)); curve(head, paint, p, thick, {}, 10); ball(head, paint, ...p[0], thick * 1.05, thick * 1.05, thick * .9); };
const blush = (head, face, s, paint) => ball(head, paint, ...face(s * .285, -.125, -.007), .082, .05, .014).rotation.y = s * .7;
function nose(head, face, skin, tip = .088) { ball(head, skin, ...face(0, -.03, 0), .032, .1, .04); const [, , z] = face(0, -.115); ball(head, skin, 0, -.115, z + tip * .35, .05, .046, tip * .72); for (const s of [-1, 1]) ball(head, skin, s * .042, -.128, z + .012, .03, .026, .032); }
// Губы: y линия рта, curve: на сколько подняты уголки, gap: открыт на столько, braces: брекеты
function lips(head, face, { y, w, bend, gap = 0, up = .034, low = .048, paint, line, braces }) {
  const mid = x => y + bend * x * x, round = x => Math.sqrt(Math.max(0, 1 - x * x)), floor = x => mid(x) - gap * round(x) ** 1.5, band = (color, from, to, puff, base = .006) => surface(head, color, 16, 3, (u, v) => { const x = 2 * u - 1; return face(w * x, mix(from(x), to(x), v), base + puff * Math.sin(pi * v) * round(x)); });
  if (gap) { band(0x5a1c2c, floor, mid, 0, .006); band(snow, x => Math.max(floor(x) + .004, mid(x) - gap * .74 * round(x)), mid, .002, .013); }
  if (braces) { const row = x => mid(x) - gap * .36 * round(x); curve(head, braces, [-.8, -.4, 0, .4, .8].map(x => face(w * x, row(x), .02)), .005, {}, 10); for (let j = -3; j <= 3; j++) ball(head, braces, ...face(w * j * .24, row(j * .24), .021), .0125, .0135, .008); }
  band(paint, mid, x => mid(x) + up * round(x) - .01 * Math.exp(-((x / .16) ** 2)), .022); band(paint, x => floor(x) - low * round(x), floor, .028);
  if (!gap) curve(head, line, [-1, -.5, 0, .5, 1].map(x => face(w * x, mid(x), .012)), .0065, {}, 10);
}
const skull = (rise, reach, line) => (u, v) => { const a = (u - .5) * 2 * pi, c = Math.cos(a), t = (1 - v) * (reach - line * Math.max(0, c) ** .7), r = Math.sin(t) ** .8; return [.485 * r * Math.sin(a), .05 + rise * Math.cos(t), -.03 + .5 * r * c]; };

/* ---------- Янчик ---------- */
const PETALS = [0xff5f8f, 0xfff3ea, 0xffb03b, 0xc06bff];
// Букет в крафтовой бумаге. Ось вверх
function bouquet(root) {
  for (let j = 0; j < 5; j++) tube(root, 0x4d8f3f, Math.cos(j * 1.26) * .035, -.2, Math.sin(j * 1.26) * .035, .018, .34, .018, 5);
  surface(root, 0xc99b63, 26, 3, (u, v) => { const a = 2 * pi * u, r = .075 + .27 * v ** .85 + .022 * v * Math.sin(a * 8); return [r * Math.cos(a), -.04 + .5 * v + .045 * v * Math.sin(a * 5), r * Math.sin(a)]; }, { both: true });
  tube(root, 0xff5f8f, 0, .02, 0, .108, .07, .092, 12);
  const bloom = (x, y, z, paint, daisy, size) => { const f = group(root, x, y, z); f.scale.setScalar(size); f.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(x, .32, z).normalize());
    if (daisy) { for (let j = 0; j < 7; j++) { const a = j * 2 * pi / 7; ball(f, paint, Math.cos(a) * .085, 0, Math.sin(a) * .085, .049, .02, .036).rotation.y = -a; } ball(f, 0xffc22e, 0, .016, 0, .05, .036, .05); }
    else { ball(f, paint, 0, 0, 0, .125, .1, .125); for (let j = 0; j < 4; j++) { const a = j * pi / 2; ball(f, paint, Math.cos(a) * .066, .05, Math.sin(a) * .066, .05); } ball(f, new T.Color(paint).multiplyScalar(.7), 0, .09, 0, .045, .036, .045); } };
  bloom(0, .58, 0, PETALS[0], false, 1.2); for (let j = 0; j < 4; j++) { const a = j * pi / 2; bloom(Math.cos(a) * .19, .52, Math.sin(a) * .19, PETALS[(j + 1) % 4], j % 2, 1.15); }
  for (let j = 0; j < 6; j++) { const a = j * pi / 3 + .3; bloom(Math.cos(a) * .32, .42, Math.sin(a) * .32, PETALS[j % 4], j % 2 === 0, 1.1); ball(root, 0x3f8b46, Math.cos(a + .4) * .36, .4, Math.sin(a + .4) * .36, .05, .05, .03).rotation.set(Math.sin(a) * .8, -a, -Math.cos(a) * .8); }
}
export function yanchik() {
  const skin = 0xf7bd9c, linen = 0xd2bd90, seam = 0xb09c70, roots = 0x93481d, ginger = 0xcd6a28, honey = 0xe89a45, sunny = 0xf5c077, { root, waist, head } = sit({ body: .62, neck: 1.4, head: .67, y: .56 });
  const face = shape(head, skin, [[-.565, 0, 0, .11], [-.55, .09, .1, .112], [-.505, .172, .185, .1], [-.42, .258, .275, .07], [-.28, .355, .382, .03], [-.11, .424, .452], [.05, .446, .47], [.2, .44, .458], [.32, .415, .424], [.43, .36, .358], [.515, .274, .261], [.566, .176, .178], [.583, 0, 0]]);
  for (const s of [-1, 1]) { gaze(head, face, s, { iris: 0x7d8b68, lid: 0xe9a888, tilt: .24, wing: .042 }); brow(head, face, s, 0x6e4128, [[.08, .146], [.16, .18], [.235, .192], [.33, .14]], .021); blush(head, face, s, 0xf5ab92); hoop(head, gold, .462 * s, -.21, .05, .045, .015).rotation.y = s * .6; }
  nose(head, face, skin); lips(head, face, { y: -.215, w: .185, bend: .06, gap: .085, paint: 0xdb6f76, braces: 0xb9c3d4 });
  // Рыжие волны до плеч: пробор сбоку, пряди у лица идут через лоб
  const all = [roots, ginger, honey], light = [ginger, honey, sunny], deep = [roots, roots, ginger], part = .12;
  surface(head, (x, y) => y > .5 ? roots : ginger, 30, 10, skull(.565, 2.15, 1.22));
  for (const s of [-1, 1]) for (let j = 0; j < 6; j++) { const t = j / 5, near = Math.max(0, 1 - t * 2.6);
    lock(head, j === 1 || j === 3 ? light : j === 4 ? deep : all, [[part + s * .012, .58 - .012 * t, .22 - .4 * t], [part + s * .15, .6 - .025 * t, .4 - .56 * t], [s * (.35 + .05 * t) + (s < 0 ? 0 : .03), .42 + .02 * near, .44 - .56 * t], [s * (.46 + .05 * t - .015 * near), .13, .34 - .47 * t], [s * (.51 + .04 * t), -.15, .31 - .44 * t], [s * (.545 + .02 * t), -.4, .33 - .44 * t], [s * (.5 + .06 * t), -.6 - .05 * (j % 3), .41 - .48 * t]], .135, { curl: .085, turns: 1.9, phase: .5 + t * 2.2 + (s > 0 ? .9 : 0), rings: 16 }); }
  for (let j = 0; j < 9; j++) { const a = pi * (.62 + .76 * j / 8), x = Math.sin(a), z = Math.cos(a);
    lock(head, j % 3 === 1 ? light : j % 3 ? all : deep, [[.06 + .12 * x, .6, -.06 + .14 * z], [.4 * x, .47, .4 * z - .05], [.515 * x, .16, .49 * z - .05], [.55 * x, -.16, .49 * z - .05], [.57 * x, -.4, .48 * z - .03], [.56 * x, -.62 - .06 * (j % 3), .52 * z]], .165, { curl: .075, turns: 1.9, phase: j * .9, rings: 15 }); }
  // Льняной топ на бретелях, цепочка с подвеской
  const top = shape(waist, linen, [[-.2, .452, .35, -.01], [-.12, .425, .33], [0, .365, .285], [.14, .335, .262], [.32, .368, .285, .006], [.5, .41, .32, .02], [.62, .418, .325, .018], [.7, .4, .292, .008], [.715, 0, 0]]);
  shape(waist, skin, [[.6, .36, .24], [.72, .418, .272], [.8, .4, .252], [.87, .27, .2], [.93, .19, .18], [1.02, .18, .18], [1.03, 0, 0]]);
  for (const s of [-1, 1]) { curve(waist, linen, [[s * .29, .69, .262], [s * .315, .8, .215], [s * .325, .85, .03], [s * .3, .8, -.2], [s * .27, .68, -.262]], .045, {}, 12); curve(waist, seam, [.69, .45, .14].map((y, j) => top(s * [.22, .2, .17][j], y, .004)), .008, {}, 8); }
  curve(waist, seam, [.7, .45, .14].map(y => top(0, y, .004)), .011, {}, 8); curve(waist, gold, [[-.19, .91, .06], [-.13, .84, .215], [0, .775, .275], [.13, .84, .215], [.19, .91, .06]], .015, {}, 14); ball(waist, gold, 0, .74, .29, .045, .05, .02);
  // Букет за спиной на ремешке, цветы над правым плечом
  curve(waist, 0x8a5a34, [[-.36, .84, -.1], [-.34, .84, .18], top(-.22, .62, .016), top(0, .42, .016), top(.2, .24, .016), [.39, .1, .05]], .028, {}, 18); const flowers = group(waist, .22, .52, -.52); flowers.rotation.set(-.32, 0, .62); flowers.scale.setScalar(1.05); bouquet(flowers);
  const arms = reach({ shoulder: [.3, .97, .13], r: .075, thick: t => 1.1 - t * .22, sleeve: () => skin, hand: skin, fist: .09, inks: [{ side: -1, kind: 'twig', from: .16, to: .76 }], rings: [{ t: .84, r: .078, h: .045, paint: gold, side: -1 }, { t: .84, paint: 0x3a2a1a, side: -1, shape: () => new T.BoxGeometry(.035, .07, .08).translate(-.05, 0, .03) }, { t: .85, r: .076, h: .02, paint: gold, side: 1 }] });
  return finish(root, { arms, extra: alive(flowers, (set, s, p) => set(0, p.x, p.y + Math.max(0, s.bob) * .3, p.z, s.bob * .6 + Math.sin(s.time * 5) * .015, 0, s.side * .5, 1, 1, 1)), kit: { root: group(null), trim: '#ffb8cb', ring: '#c99b63' } });
}

/* ---------- Настя ---------- */
export function nastya() {
  const skin = 0xf3b896, down = 0x34313f, fold = 0x1b1a23, polish = 0xff2d6f, dark = 0x4a3222, brown = 0x6a4630, chestnut = 0x4c2c22, bronde = 0x9c7347, honey = 0xc99a5f, wheat = 0xe6c48a, { root, waist, head } = sit({ body: .65, neck: 1.4 });
  const face = shape(head, skin, [[-.575, 0, 0, .1], [-.56, .105, .115, .1], [-.51, .2, .21, .088], [-.42, .288, .3, .06], [-.27, .372, .394, .026], [-.09, .424, .452], [.05, .44, .468], [.2, .435, .456], [.32, .41, .422], [.43, .355, .356], [.515, .27, .26], [.566, .174, .177], [.583, 0, 0]]);
  for (const s of [-1, 1]) { gaze(head, face, s, { x: .177, iris: 0x86a3b8, lid: 0xd99a7c, h: .088 }); brow(head, face, s, 0x38241d, [[.072, .13], [.16, .162], [.245, .172], [.335, .122]], .026); blush(head, face, s, 0xefa88a); }
  nose(head, face, skin, .094); lips(head, face, { y: -.262, w: .14, bend: .042, paint: 0xc46f6c, line: 0x74323a }); ball(head, steel, ...face(.07, -.125, .045), .016); ball(head, steel, ...face(.05, -.36, .012), .016);
  // Прямые волосы ниже лопаток, у лица светлые пряди
  const part = .03, plain = [dark, brown, brown, chestnut], bright = [brown, wheat, wheat, honey, bronde], blend = [dark, brown, bronde, brown], deep = [dark, dark, chestnut];
  surface(head, (x, y) => y > .5 ? dark : brown, 30, 10, skull(.56, 2.15, 1.36));
  for (const s of [-1, 1]) for (let j = 0; j < 6; j++) { const t = j / 5;
    lock(head, j < 1 ? bright : j === 2 ? blend : j % 2 ? plain : deep, [[part + s * .01, .578 - .015 * t, .21 - .42 * t], [part + s * (.17 + .02 * t), .565, .37 - .55 * t], [s * (.36 + .045 * t), .35 + .05 * t, .405 - .55 * t], [s * (.435 + .07 * t), .04, .345 - .49 * t], [s * (.455 + .065 * t), -.3, .335 - .48 * t], [s * (.485 + .04 * t), -.6, .31 - .42 * t], [s * (.45 + .07 * t), -.86 - .05 * (j % 3), .36 - .44 * t]], .125, { flat: .42, curl: .03, turns: 1.5, phase: t * 1.6 + (s > 0 ? 1 : 0), rings: 14 }); }
  // Затылок: шапка прядей качается целиком, это и есть живая деталь
  const tail = group(head, 0, .3, -.1), own = group(tail, 0, -.3, .1);
  for (let j = 0; j < 9; j++) { const a = pi * (.62 + .76 * j / 8), x = Math.sin(a), z = Math.cos(a);
    lock(own, j === 2 || j === 6 ? [dark, brown, honey, wheat] : j % 2 ? plain : deep, [[.02 + .12 * x, .59, -.06 + .14 * z], [.4 * x, .455, .4 * z - .05], [.505 * x, .16, .495 * z - .05], [.535 * x, -.25, .5 * z - .08], [.52 * x, -.62, .53 * z - .1], [.48 * x, -.94 - .06 * (j % 3), .56 * z - .12]], .16, { flat: .4, curl: .028, turns: 1.4, phase: j * .7, rings: 14 }); }
  // Чёрный бомбер: резинки, молния, складки
  const coat = shape(waist, down, [[-.02, 0, 0], [-.01, .42, .33], [.03, .49, .375], [.1, .53, .405], [.22, .525, .4], [.38, .5, .38], [.54, .515, .385], [.66, .51, .365], [.75, .47, .33], [.83, .38, .295], [.89, .3, .26], [.9, 0, 0]]);
  tube(waist, fold, 0, -.03, 0, .43, .11, .43).scale.z = .79; tube(waist, fold, 0, .945, 0, .27, .17, .3).scale.z = .93; tube(waist, 0x1d1a22, 0, -.18, 0, .41, .24, .44).scale.z = .8;
  for (const s of [-1, 1]) { curve(waist, fold, [coat(s * .45, .46, .002), coat(s * .36, .5, .006), coat(s * .27, .62, .004)], .013, {}, 8); curve(waist, steel, [coat(s * .206, .3, .013), coat(s * .294, .21, .015)], .009, {}, 4); }
  curve(waist, fold, [.02, .3, .6, .86].map(y => coat(0, y, .004)), .026, {}, 10); curve(waist, steel, [.02, .3, .6, .86].map(y => coat(0, y, .024)), .009, {}, 10); box(waist, steel, ...coat(0, .8, .05), .034, .08, .016, .005);
  // Рукава поддёрнуты: на правой руке змея, на левой доберман, ногти как в «Махаче»
  const arms = reach({ shoulder: [.33, 1.0, .12], r: .1, thick: t => t < .46 ? 1.2 : .8 - (t - .46) * .15, sleeve: t => t < .46 ? down : skin, hand: skin, fist: .088, claws: polish, inks: [{ side: 1, kind: 'snake', from: .5, to: .86 }, { side: -1, kind: 'dober', from: .5, to: .86 }], rings: [{ t: .46, r: .112, h: .06, paint: fold }, { t: .88, r: .075, h: .014, paint: steel }] });
  return finish(root, { arms, extra: alive(tail, (set, s, p) => set(0, p.x, p.y, p.z, clamp(s.bob * .9 + Math.sin(s.time * 4) * .02, -.05, .3), 0, s.side * .55, 1, 1, 1)), kit: { root: group(null), trim: '#ff5f92', ring: '#1d1a22', pipe: '#dfe4ee' } });
}

/* ---------- Альбина ---------- */
const BREWS = [0x4fe05c, 0xff5fc0];
export function albina() {
  const skin = 0xf8c0a4, suit = 0xf0f4f9, seam = 0xb9c4d2, net = 0x5bbcf0, glove = 0x2f9fe0, strap = 0x2a2f3a, { root, waist, head } = sit({ body: .65, neck: 1.38, head: .67 });
  const face = shape(head, skin, [[-.565, 0, 0, .1], [-.55, .11, .12, .1], [-.5, .215, .225, .085], [-.41, .31, .32, .056], [-.27, .392, .408, .026], [-.09, .436, .455], [.05, .446, .468], [.2, .438, .456], [.32, .412, .422], [.43, .356, .356], [.515, .27, .26], [.566, .174, .177], [.583, 0, 0]]);
  for (const s of [-1, 1]) { gaze(head, face, s, { iris: 0x5b3a22, lid: 0xe6ab8e, w: .114, h: .088, tilt: .16, wing: .012 }); brow(head, face, s, 0x7d5a42, [[.085, .132], [.16, .16], [.23, .168], [.33, .118]], .0155); blush(head, face, s, 0xf6b09a); }
  nose(head, face, skin, .09); lips(head, face, { y: -.256, w: .135, bend: .045, paint: 0xdc7d7c, line: 0x8a3f42 });
  // Капюшон на резинке, под ним голубая шапочка. Сетка идёт от края вокруг лица к затылку
  const rim = a => { const s = Math.sin(a), c = Math.cos(a), x = .418 * Math.sign(s) * Math.abs(s) ** .86, y = -.075 + (c > 0 ? .475 : .5) * c, [, , z] = face(x * .97, clamp(y, -.5, .44)); return [x, y, Math.max(.2, z) + .05 + .02 * Math.max(0, -c)]; };
  const back = (a, w) => { const t = mix(1.12, pi, w), s = Math.sin(t), up = Math.max(0, Math.cos(a)), peak = Math.cos(a) > 0 ? .035 * Math.exp(-((Math.sin(a) / .22) ** 2)) : 0; return [.535 * s * Math.sin(a) * (1 + .2 * up * Math.abs(Math.sin(a))), -.03 + (Math.cos(a) > 0 ? .685 + peak : .64) * s * Math.cos(a), -.05 + (Math.cos(t) > 0 ? .5 : .55) * Math.cos(t) - .02 * up]; };
  const at = (u, v) => { const a = (u - .5) * 2 * pi, k = clamp(v / .24), p = rim(a), q = back(a, clamp((v - .24) / .76)), out = .075 * Math.sin(pi * k) + .02 * Math.sin(a * 20) * Math.exp(-(((v - .06) / .08) ** 2)), e = soft(k) * .5 + k * .5; return [mix(p[0], q[0], e) + out * Math.sin(a), mix(p[1], q[1], e) + out * Math.cos(a), mix(p[2], q[2], e) + out * .6]; };
  surface(head, suit, 80, 18, at); curve(head, 0xffffff, Array.from({ length: 33 }, (_, j) => { const p = rim(j / 32 * 2 * pi - pi); return [p[0], p[1], p[2] + .004]; }), .022, {}, 40); curve(head, seam, [.26, .34, .5, .66, .82, .95].map(v => at(.5, v)), .016, {}, 20);
  surface(head, net, 40, 2, (u, v) => { const a = (u - .5) * 3.5, p = rim(a), k = 1 - v * .085 * Math.max(.12, Math.cos(a * .9)) / .47, x = p[0] * k, y = (p[1] + .075) * k - .075, [, , z] = face(x * .97, y); return [x, y, Math.max(z + .014, p[2] * .35 + z * .65) + .006 * Math.sin(a * 21)]; }, { both: true });
  // Маска спущена под подбородок
  const mask = group(head, 0, -.42, .09); mask.rotation.x = .5; mask.scale.set(.84, .7, .86); surface(mask, 0xffffff, 14, 6, (u, v) => { const x = 2 * u - 1, [, , z] = face(x * .36, -.24 + (v - .5) * .376); return [x * .37, -.24 + mix(-.27, .2, v) * (1 - .34 * x * x), z + .15 * (1 - Math.abs(x) ** 1.5) * (.35 + .65 * Math.sin(pi * clamp(v * .86 + .1))) + .022]; }, { both: true });
  // Комбинезон с молнией. На спине знак завода
  const rows = [[-.34, .38, .3], [-.2, .445, .365], [-.04, .452, .37], [.08, .43, .345], [.2, .432, .342], [.36, .46, .356], [.52, .49, .362], [.66, .49, .345], [.76, .44, .31], [.84, .34, .27], [.9, .27, .25], [1.0, .25, .24], [1.01, 0, 0]], coat = shape(waist, suit, rows);
  curve(waist, 0xffffff, [0, .2, .4, .6, .8, .93].map(y => coat(.035, y, .006)), .032, {}, 12); curve(waist, seam, [0, .2, .4, .6, .8, .93].map(y => coat(-.012, y, .016)), .009, {}, 12);
  for (const s of [-1, 1]) for (const d of [1, -1]) curve(waist, seam, [coat(s * .4, .72, .002, d), coat(s * .31, .6, .004, d), coat(s * .26, .4, .003, d)], .009, {}, 8);
  label(waist, 'chem', (u, v) => coat((.5 - u) * .58, .46 + .39 * v, .012, -1), 12, 6); tube(waist, strap, 0, .06, 0, .458, .09, .462).scale.z = .82;
  // Баночки с химией: две большие за плечами, как ранец, подпрыгивают на кочках
  const rack = group(waist, 0, .62, -.4);
  BREWS.forEach((paint, j) => { const s = j ? 1 : -1, g = group(rack, s * .49, 0, 0); g.rotation.z = -s * .1; tube(g, paint, 0, 0, 0, .135, .42, .135, 16); ball(g, paint, 0, .21, 0, .135, .06, .135); tube(g, 0xffffff, 0, -.03, 0, .139, .15, .139, 16); tube(g, 0x23262e, 0, .31, 0, .09, .1, .09, 14); for (const y of [-.17, .15]) tube(g, strap, 0, y, 0, .142, .035, .142, 16); });
  for (const s of [-1, 1]) curve(waist, strap, [[s * .4, .42, -.3], [s * .36, .82, -.2], [s * .33, .88, .05], [s * .34, .72, .29], [s * .4, .45, .31]], .028, {}, 14);
  const arms = reach({ shoulder: [.33, 1.0, .12], r: .1, thick: t => t < .82 ? 1.12 - t * .16 : .8, sleeve: t => t < .82 ? suit : glove, hand: glove, fist: .1, rings: [{ t: .8, r: .108, h: .05, paint: 0xffffff }, { t: .86, r: .086, h: .05, paint: glove }] });
  return finish(root, { arms, extra: alive(rack, (set, s, p) => set(0, p.x, p.y + Math.max(0, s.bob) * .4, p.z, s.bob * .5, 0, s.side * .25, 1, 1, 1)), kit: { root: group(null), trim: '#5bbcf0', ring: '#2a2f3a', stripe: true } });
}

/* ---------- Ира, мама Димы ---------- */
export function ira() {
  const skin = 0xf6bfa0, wool = speckle('#a9abb4', '#b4b6bf', '#9c9ea8', '#bcbec7'), edge = 0x8b8d97, knit = (x, y, z) => Math.sin(Math.atan2(x, z) * 26) > 0 ? '#8dbcf4' : '#6b9cdb', black = 0x1b1a21, leather = 0x24222c, roots = 0x6a523c, ash = 0xb79a72, blond = 0xe0c89c, light = 0xf6e7c4, { root, waist, head } = sit({ body: .65, neck: 1.4 });
  const face = shape(head, skin, [[-.572, 0, 0, .105], [-.558, .11, .12, .105], [-.508, .205, .215, .09], [-.42, .292, .306, .062], [-.27, .378, .398, .028], [-.09, .434, .454], [.05, .444, .468], [.2, .437, .456], [.32, .412, .422], [.43, .356, .356], [.515, .27, .26], [.566, .174, .177], [.583, 0, 0]]);
  for (const s of [-1, 1]) { gaze(head, face, s, { x: .178, y: 0, iris: 0x7e9a92, lid: 0xe2a68a, w: .118, h: .086, tilt: .12, wing: .018 }); brow(head, face, s, 0x85664e, [[.082, .142], [.16, .17], [.24, .182], [.336, .13]], .019); blush(head, face, s, 0xf3ab95); }
  nose(head, face, skin, .092); lips(head, face, { y: -.255, w: .155, bend: .055, up: .03, low: .044, paint: 0xcf6f74, line: 0x7d353d });
  // Одна сторона убрана за ухо, в мочке гвоздик
  ball(head, skin, .465, -.04, -.01, .06, .12, .085); ball(head, 0xd98f78, .492, -.04, .03, .035, .075, .04); ball(head, steel, .5, -.145, .02, .02);
  // Светлое каре: косой пробор, тёмные корни, концы внутрь
  const all = [roots, ash, blond, blond], bright = [ash, blond, light, light], blend = [roots, ash, blond, ash], part = .17;
  surface(head, (x, y) => y > .5 ? roots : ash, 30, 10, skull(.565, 2.02, 1.42));
  for (let j = 0; j < 7; j++) { const t = j / 6; lock(head, j < 2 || j === 4 ? bright : j % 3 ? all : blend, [[part - .01, .585 - .02 * t, .2 - .44 * t], [part - .17, .6, .4 - .6 * t], [-.2 - .09 * t, .44 + .08 * t, .48 - .62 * t], [-.39 - .09 * t, .16 + .04 * t, .41 - .56 * t], [-.49 - .03 * t, -.1, .285 - .44 * t], [-.505 - .02 * t, -.33, .27 - .42 * t], [-.44 - .03 * t, -.52 - .03 * (j % 2), .3 - .42 * t]], .13, { flat: .42, curl: .012, turns: 1.1, phase: t * 2, rings: 14, tip: .3 }); }
  for (let j = 0; j < 5; j++) { const t = j / 4; lock(head, j < 2 ? bright : j % 2 ? all : blend, [[part + .01, .583 - .02 * t, .2 - .42 * t], [part + .12, .56, .35 - .52 * t], [.36 + .03 * t, .4, .33 - .42 * t], [.465 + .02 * t, .17, .12 - .25 * t], [.49, -.06, -.1 - .12 * t], [.505, -.3, -.12 - .14 * t], [.5 + .04 * (j % 2), -.5, -.08 - .16 * t]], .125, { flat: .42, curl: .012, turns: 1.1, phase: t, rings: 13, tip: .3 }); }
  for (let j = 0; j < 9; j++) { const a = pi * (.62 + .76 * j / 8), x = Math.sin(a), z = Math.cos(a); lock(head, j % 3 === 1 ? bright : j % 3 ? all : blend, [[.08 + .12 * x, .6, -.06 + .14 * z], [.4 * x, .475, .4 * z - .05], [.505 * x, .18, .5 * z - .05], [.53 * x, -.12, .5 * z - .05], [.52 * x, -.34, .46 * z - .04], [.44 * x, -.54, .4 * z - .03]], .165, { flat: .42, curl: .014, turns: 1.1, phase: j * .7, rings: 13, tip: .34 }); }
  // Голубой свитер, поверх пальто нараспашку: полотно, кант, лацканы и воротник
  shape(waist, knit, [[-.16, 0, 0], [-.15, .4, .32], [.1, .41, .325], [.4, .425, .33], [.58, .43, .32], [.7, .4, .29], [.8, .32, .25], [.88, .23, .215], [.96, .2, .2], [.97, 0, 0]]); hoop(waist, 0x8dbcf4, 0, .88, 0, .215, .042).rotation.x = pi / 2 - .12;
  const cut = [[-.2, .56, .445], [.08, .53, .41], [.25, .52, .395], [.42, .52, .39], [.56, .525, .38], [.68, .505, .352], [.78, .44, .31], [.86, .35, .27], [.92, .29, .25]], open = y => .03 + .62 * clamp((y - .1) / .68) ** .9;
  const wrap = (a, y, out = 0) => { let k = 1; while (k < cut.length - 1 && y > cut[k][0]) k++; const p = cut[k - 1], q = cut[k], u = clamp((y - p[0]) / (q[0] - p[0])); return [(mix(p[1], q[1], u) + out) * Math.sin(a), y, (mix(p[2], q[2], u) + out) * Math.cos(a)]; };
  surface(waist, wool, 40, 12, (u, v) => { const y = mix(-.2, .92, v), g = open(y); return wrap(mix(g, 2 * pi - g, u), y, .008 * Math.sin(y * 19 + u * 12)); });
  for (const s of [-1, 1]) {
    curve(waist, edge, [-.2, .1, .24, .4, .56, .7].map(y => wrap(s * (open(y) + .012), y, .004)), .02, {}, 14); const wide = y => mix(.02, .6, clamp((y - .1) / .44) ** .85), lift = v => soft((v - .7) / .3);
    surface(waist, wool, 8, 8, (u, v) => { const y = mix(.1, .6, v), k = s > 0 ? u : 1 - u; return wrap(s * (open(y) + wide(y) * k), y + .075 * k * lift(v), .022 + .034 * Math.sin(pi * clamp(k * .85 + .12))); }); curve(waist, edge, [.12, .24, .36, .48, .6].map(y => wrap(s * (open(y) + wide(y)), y + .075 * lift((y - .1) / .5), .028)), .011, {}, 10);
  }
  const collar = v => (u => { const a = mix(.6, 2 * pi - .6, u), front = Math.max(0, Math.cos(a)) ** 1.4, k = soft(v * 1.1), y = mix(.99 - .2 * front, .72 - .1 * front, v), r = 1 + .05 * Math.sin(pi * v), [w, , d] = [Math.abs(wrap(pi / 2, Math.min(.86, y))[0]), 0, Math.abs(wrap(0, Math.min(.86, y))[2])]; return [mix(.27, w + .04, k) * Math.sin(a) * r, y + .03 * Math.sin(pi * v), mix(.255, d + .04, k) * Math.cos(a) * r]; });
  surface(waist, wool, 32, 5, (u, v) => collar(1 - v)(u), { both: true }); curve(waist, edge, Array.from({ length: 13 }, (_, j) => collar(1)(j / 12)), .014, {}, 26); tube(waist, black, ...wrap(-.16, .06, .03), .05, .025, .05, 12).rotation.x = pi / 2;
  // Чёрная сумка на ремне за спиной, из неё торчит кружка пива и подпрыгивает на кочках
  curve(waist, leather, [[.34, .84, -.26], [.36, .9, 0], [.3, .8, .3], wrap(.1, .52, .07), wrap(-.5, .24, .05), [-.53, .1, .1], [-.5, .1, -.25]], .03, {}, 26);
  const bag = group(waist, -.02, .4, -.52); bag.rotation.z = .08; ball(bag, leather, 0, -.03, 0, .37, .2, .13); curve(bag, black, [[-.33, .05, .02], [-.18, .13, -.07], [0, .15, -.09], [.18, .13, -.07], [.33, .05, .02]], .02, {}, 14); for (const s of [-1, 1]) ball(bag, steel, s * .33, .06, 0, .034); box(bag, steel, 0, .06, -.125, .1, .05, .03, .012);
  const mug = group(bag, .02, .27, .02); mug.scale.setScalar(1.12); tube(mug, 0xf0a01c, 0, 0, 0, .13, .3, .125, 14); for (let j = 0; j < 7; j++) { const a = j * 2 * pi / 7; link(mug, 0xffc95a, [Math.cos(a) * .127, -.13, Math.sin(a) * .127], [Math.cos(a) * .132, .12, Math.sin(a) * .132], .017); ball(mug, snow, Math.cos(a) * .095, .17 + .02 * (j % 3), Math.sin(a) * .095, .06); } ball(mug, snow, 0, .2, 0, .1, .08, .1); ball(mug, snow, -.06, .1, -.12, .035, .08, .03); hoop(mug, 0xffe2a0, .17, 0, 0, .085, .024);
  const arms = reach({ shoulder: [.34, 1.0, .12], r: .115, thick: t => t < .66 ? 1.12 : .64, sleeve: t => t < .66 ? wool() : skin, hand: skin, fist: .09, peace: 1, inks: [{ side: 1, kind: 'runes', from: .75, to: .87 }], rings: [{ t: .62, r: .14, h: .07, paint: 0xb9bbc4 }, { t: .68, r: .095, h: .05, paint: 0x86b6f0 }, { t: .73, r: .084, h: .02, paint: 0xf3c3cb }] });
  return finish(root, { arms, extra: alive(bag, (set, s, p) => set(0, p.x, p.y + Math.max(0, s.bob) * .4, p.z, s.bob * .5, 0, s.side * .35, 1, 1, 1)), kit: { root: group(null), trim: '#8dbcf4', ring: '#1b1a21' } });
}
