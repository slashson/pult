// Что лежит во дворе: размеры в клетках, вес в килограммах. Физика в things.js, рисунок в props.js.
// Дед весит 80. До 60 кг толкает почти бегом, 150 с усилием, 300 еле двигает, 600 только вдвоём.
// look: рисунок, stand: false на это нельзя встать, tip: толкают в верхнюю половину, чтобы падало вперёд, thin: сквозь ноги, на него наступают
// grab: берётся руками и едет перед дедом (shove.js), остальное толкают телом
const TAU = Math.PI * 2, HANDY = new Set(['card', 'crate', 'iron', 'wood', 'giant', 'barrel']);

export function makeStuff() {
  const list = [], plates = [], keep = [], signs = [], solids = []; let zone = '';
  const add = (look, x, y, z, more) => { const t = { zone, look, at: [x, y, z], turn: 0, mass: 5, rub: .5, bounce: .05, grab: HANDY.has(look), ...more }; list.push(t); return t; };
  const box = (look, x, z, [w, h, d], mass, more = {}) => add(look, x, (more.y ?? 0) + h / 2, z, { shape: 'box', size: [w, h, d], mass, ...more }), ball = (look, x, z, r, mass, more = {}) => add(look, x, (more.y ?? 0) + r, z, { shape: 'ball', r, mass, roll: true, spin: .35, ...more }), can = (look, x, z, r, h, mass, more = {}) => add(look, x, (more.y ?? 0) + h / 2, z, { shape: 'can', r, h, mass, ...more });
  const place = (name, title, again, x, z, px, pz) => { zone = name; if (title) signs.push({ text: title, x, y: 2.6, z, near: 24, far: 4 }); plates.push({ zone: name, x: px, z: pz, r: 1.1 }); signs.push({ text: again, x: px, y: .5, z: pz, near: 9 }); };
  const wall = (x, z, w, d, y1, look = 'yard', y0 = 0) => solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, look });

  // Домино: змейка, а в конце плиты всё больше. Последняя падает на гору коробок
  place('domino', 'Домино', 'Домино заново', 0, -79.5, -4, -78); let x = 0, z = -78, a = 0, n = 0;
  for (const [count, turn] of [[3, 0], [7, 13], [2, 0], [14, -13], [5, 0], [14, 13], [2, 0], [7, -13], [2, 0]]) for (let i = 0; i < count; i++, n++) { box('domino', x, z, [.9, 1.6, .26], 20, { turn: a, tip: true, thin: true, face: n % 6 }); a += turn * TAU / 720; x += Math.sin(a) * .8; z += Math.cos(a) * .8; a += turn * TAU / 720; }
  for (let i = 0, h = 1.6; i < 6; i++) { const was = h; h *= 1.22; if (i) z += was * .5; box('domino', x, z, [h * .56, h, h * .11], 20 * (h / 1.6) ** 3, { tip: h < 2.2, thin: true, face: (n + i) % 6, big: h > 2.2 }); }
  { const w = 1.15; for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) for (let j = 0; j < 2; j++) box('card', x + (i - (3 - r) / 2) * (w + .04), z + 4 + j * (w + .06), [w, w, w], 5, { y: r * w }); }
  keep.push({ x0: -3.6, x1: 10, z0: -79.3, z1: -36 });

  // Мячи и шары: от надувного до чугунного
  place('balls', 'Шары', 'Шары заново', -11, -75, -7.5, -81);
  ball('beach', -14, -78, .9, 1.5, { bounce: .75, air: .7, light: .4, spring: 15 }); ball('football', -10.5, -78.5, .36, 1, { bounce: .6, stand: false, fast: true }); ball('football', -12, -77.2, .36, 1, { bounce: .6, stand: false, fast: true }); ball('wood', -9, -75.5, .7, 60, { label: '60 кг' }); ball('iron', -12, -73.6, .8, 400, { label: '400 кг' }); ball('giant', -16, -72, 2, 120, { spin: .5, label: '120 кг', big: true });
  // Ворота для мяча
  for (const s of [-1, 1]) wall(-11 + s * 2.6, -88.6, .25, .25, 2.4, 'rail'); wall(-11, -88.6, 5.45, .25, 2.65, 'rail', 2.4); wall(-11, -89.7, 5.45, .2, 2.65, 'rail'); for (const s of [-1, 1]) wall(-11 + s * 2.6, -89.2, .2, .9, 2.65, 'rail');

  // Горка: с неё катится чугунный шар прямо в кирпичную стенку
  place('ramp', 'Шар и стенка', 'Стенка заново', -14, -64.4, -18, -58.5); { const h = 2.4, len = 8, X = -13, Z = -66; for (let i = 0; i < 8; i++) wall(X - 2.35 - i * .6, Z + 1.5, .6, 3, h - i * .3, 'step'); wall(X, Z + 1.5, 4.1, 3, h, 'step'); add('ramp', X, 0, Z + 3, { shape: 'wedge', size: [4.1, h, len], fixed: true, mass: 0, rub: .8 });
    ball('iron', X, Z + 1.7, .8, 400, { y: h, label: '400 кг' }); for (let r = 0; r < 6; r++) for (let i = 0; i < 5; i++) box('brick', X + (i - 2 + (r % 2 ? .12 : -.12)) * 1.02, Z + 14, [1, .5, .5], 8, { y: r * .5, rub: .7 }); keep.push({ x0: X - 3.4, x1: X + 3.4, z0: Z + 12.8, z1: Z + 15.2 }); }

  // Ящики: вес написан на каждом. Пирамида из пустых коробок, бочки
  place('boxes', 'Ящики', 'Ящики заново', 17, -75, 13, -80);
  box('card', 14, -76, [1.2, 1.2, 1.2], 5, { label: '5 кг' }); box('crate', 16.4, -76, [1.3, 1.3, 1.3], 60, { label: '60 кг' }); box('crate', 18.9, -76, [1.4, 1.4, 1.4], 150, { label: '150 кг' }); box('iron', 21.5, -76, [1.4, 1.4, 1.4], 300, { label: '300 кг', rub: .4 }); box('iron', 24, -76, [1.8, 1.8, 1.8], 600, { label: '600 кг', rub: .4 }); signs.push({ text: 'Вдвоём', x: 24, y: 2.7, z: -76, near: 9 });
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) for (let j = 0; j < 4 - r; j++) box('card', 16 + (i - (3 - r) / 2) * 1.16, -68.5 + (j - (3 - r) / 2) * 1.16, [1.12, 1.12, 1.12], 5, { y: r * 1.12 });
  for (const [bx, bz] of [[21.5, -70.5], [22.8, -69.6], [21.6, -68.9]]) can('barrel', bx, bz, .5, 1.3, 40, {}); can('barrel', 22.4, -66.6, .5, 1.3, 40, { lie: true, roll: true, y: -.15, spin: 1.2 });

  // Качели: встань на край или прыгни на него, и второй край подбросит
  place('seesaw', 'Качели', 'Качели заново', 16, -57.5, 11.5, -60); add('plank', 16, .95, -57.5, { shape: 'box', size: [8.4, .22, 1.7], mass: 60, thin: true, hinge: true, rub: .8 }); add('stand', 16, 0, -57.5, { shape: 'stand', size: [.9, .84, 1.5], fixed: true, mass: 0 }); box('card', 13, -61, [1, 1, 1], 5, { label: '5 кг' }); box('crate', 19, -61, [1, 1, 1], 60, { label: '60 кг' });

  // Кегли: шар стоит в начале дорожки
  place('bowling', 'Кегли', 'Кегли заново', 28.5, -82, 24.8, -84); wall(26.2, -69.5, .3, 25, .35, 'rail'); wall(30.8, -69.5, .3, 25, .35, 'rail'); wall(28.5, -56.6, 5.6, .5, 1.6, 'rail'); wall(28.5, -69.5, 4.3, 25, .03, 'lane'); ball('bowl', 28.5, -80.5, .55, 30, { spin: .1, fast: true, y: .03 }); for (let r = 0; r < 4; r++) for (let i = 0; i <= r; i++) add('pin', 28.5 + (i - r / 2) * .95, .73, -63 + r * .85, { shape: 'pin', r: .22, h: 1.4, mass: 4, stand: false, bounce: .2 });
  keep.push({ x0: 25.6, x1: 31.4, z0: -82.5, z1: -56 });

  // У большого туннеля: лёгкое и тяжёлое, протолкнуть насквозь
  place('tunnel', null, 'Груз заново', 0, 0, 41.6, -81.5); box('card', 35.2, -79.5, [1.4, 1.4, 1.4], 5, { label: '5 кг' }); box('crate', 37, -79.5, [1.3, 1.3, 1.3], 60, { label: '60 кг' }); box('iron', 38.9, -79.5, [1.3, 1.3, 1.3], 300, { label: '300 кг', rub: .4 }); ball('wood', 36, -82, .7, 60, { label: '60 кг' }); ball('iron', 38, -82, .7, 300, { label: '300 кг' }); ball('beach', 40.4, -79, .8, 1.5, { bounce: .75, air: .7, light: .4, spring: 15 });
  // В последнем колене лаза: протолкнуть перед собой ползком
  place('laz', null, 'Коробки заново', 0, 0, -20.5, -52.5); box('card', -23, -60, [1.4, .62, .62], 3, { label: '3 кг' }); box('iron', -23, -57, [1.4, .62, .62], 90, { label: '90 кг' });
  // Для чиха: стенка из пустых коробок, которую сдувает, и ящики потяжелее, которым чих нипочём: в одном ряду со стенкой, чтобы не стояли за спиной у того, кто в неё чихает
  place('chih', null, 'Коробки заново', 0, 0, -26.5, -88); for (let r = 0; r < 4; r++) for (let i = 0; i < 5 - (r % 2); i++) box('card', -31, -85 + (i - (4 - r % 2) / 2) * 1.16, [1.12, 1.12, 1.12], 5, { y: r * 1.12 }); box('crate', -31, -80.8, [1.3, 1.3, 1.3], 60, { label: '60 кг' }); box('crate', -31, -78.9, [1.4, 1.4, 1.4], 150, { label: '150 кг' });
  signs.push({ text: 'Предметы', x: 3, y: 3, z: -70, far: 26 });
  return { list, plates, keep, signs, solids };
}
