// Трасса: что где стоит и как движется. Ни экрана, ни правил, ни физики здесь нет.
// Метры и секунды. x вправо, y верх плиты, z вперёд, от зрителя. Всё ходит по часам мира, поэтому боты и камера знают, что где будет.
import { ball, box, disc } from './sim.js';

const PACE = 7;            // скорость бега, под которую сдвинуты бочонки: проскочил первый не тормозя, проскочишь и остальные
const TURN = Math.PI * 2, W = 6.5; // W: половина обычной ширины
const slide = (x, a, T, ph) => (t, p) => { p.x = x + a * Math.sin(TURN * (t / T + ph)); };

// Места по порядку. Каждое строится от своей линии z и высоты y и возвращает, где кончилось: лишнее убирают одной строкой
const PLACES = [yamki, karty, vertushki, kiker, shashki, loto, lesenka, bloshki];

export function makeCourse(random = Math.random) {
  const C = { bodies: [], marks: [], start: [], gate: null, finish: null, end: 0, places: [], way: [], toys: [], calm: [] };
  let place = 0;
  const b = {
    random,
    put(body, role, more) { C.bodies.push(Object.assign(body, { id: `${role}${C.bodies.length}`, role, place }, more)); return body; },
    // плита от x0 до x1 и от z0 до z1
    floor: (x0, x1, z0, z1, y = 0, role = 'floor') => b.put(box((x0 + x1) / 2, y, (z0 + z1) / 2, x1 - x0, z1 - z0, { h: 1.6 }), role),
    // Сужение от ширины a к ширине c. Край косой, поэтому вдоль него съезжаешь на дорогу, а не бежишь прямо в пустоту
    funnel(a, c, z0, z1, y = 0) {
      const dx = a - c, dz = z1 - z0, L = Math.hypot(dx, dz), turn = Math.atan2(dx, dz), w = dx * dz / L + .3, nx = Math.cos(turn), nz = Math.sin(turn);
      for (const s of [1, -1]) b.put(box(s * ((a + c) / 2 - nx * w / 2), y - .03, (z0 + z1) / 2 - nz * w / 2, w, L, { h: 1.5, a: s * turn }), 'floor');
    },
    mark: (z, hx, y = 0) => C.marks.push({ z, y, x0: -hx, x1: hx, place }),
    calm: (z0, z1, y = 0) => C.calm.push({ z0, z1, y }), // спокойно: ничего не заденет и до ямы не меньше трёх метров
    way: (what, z, more) => C.way.push({ do: what, z, place, ...more }), // z: край ямы, линия карт, середина вертушки
  };
  razminka(b, C);
  let z = 16, y = 0; b.floor(-W, W, 0, z); b.mark(1.5, 5.5); b.calm(1, z - 4.2);
  C.places.push({ name: 'Разминка', z0: -20, z1: 0, hx: W, y: 0 });
  for (const make of PLACES) { place++; const p = make(b, z, y, C); C.places.push({ name: p.name, z0: z, z1: p.z, hx: p.hx, y }); z = p.z; y = p.y; }
  C.end = z; C.marks.sort((p, q) => p.z - q.z); C.way.sort((p, q) => p.z - q.z);
  return C;
}

// Самое дальнее спокойное место между a и b
export function safe(course, a, b) {
  let best = null;
  for (const c of course.calm) { const z = Math.min(b, c.z1); if (z >= Math.max(a, c.z0) && (!best || z > best.z)) best = { x: 0, y: c.y, z }; }
  return best;
}

/* ---------- 0. Разминка: побегать, запрыгнуть на кубик, свалиться в канаву, взлететь на блошке. Упасть негде ---------- */
function razminka(b, C) {
  b.floor(-W, W, -20, -6.4); b.floor(-W, W, -6.4, -4.4, -.9, 'ditch'); b.floor(-W, W, -4.4, 0); b.mark(-18, 5.5); b.calm(-19, -15);
  b.floor(-5.9, -2.3, -13.8, -10.2, .9, 'step');
  b.put(disc(4.2, .12, -12, 1.5, { h: .12, spring: { soft: { vy: 12 }, strong: { vy: 13.5 } } }), 'spring');
  C.start = [.8, -.8, 2.4, -2.4, 4, -4, 5.5, -5.5].map(x => ({ x, y: 0, z: -16.5 }));       // люди первыми: они в середине
  C.gate = b.put(box(0, 3.6, .15, 2 * W, .3, { h: 3.6 }), 'gate');                         // выше прыжка: через ворота не перелезть
  const wall = (x, z, w, d) => b.put(box(x, 12, z, w, d, { h: 14 }), 'fence');              // выше полёта с блошки
  wall(-W - .25, -10, .5, 20.6); wall(W + .25, -10, .5, 20.6); wall(0, -20.25, 2 * W + 1, .5);
  for (const z of [7, 8.5, 10]) for (let i = 0; i < 8; i++) C.toys.push({ x: -5.6 + i * 1.6, y: 0, z, hx: .4, hy: .8, hz: .12 });
}

/* ---------- 1. Ямки: прыжок. На двух последних сбоку мостик ---------- */
function yamki(b, z) {
  for (const [gap, len, bridge] of [[1.8, 9.2], [2.4, 9.2], [3, 9.2, [3.4, 6]], [3, 8, [-6, -3.4]]]) {
    b.mark(z - 4.2, 5.5); b.way('jump', z, { gap, bridge });
    if (bridge) b.floor(bridge[0], bridge[1], z - .4, z + gap + .4, -.03, 'bridge');
    z += gap; b.floor(-W, W, z, z + len); b.mark(z + 1.2, 5.5); b.calm(z + 1, z + len - 4.2); z += len;
  }
  return { name: 'Ямки', z, y: 0, hx: W };
}

/* ---------- 2. Карты: угадай, какая упадёт ---------- */
// Тяжёлых две из пяти, и рядом они не стоят: стукнулся лбом, шагни вбок, и соседняя упадёт. Подряд одни и те же не повторяются
const HEAVY = [[1, 3], [0, 2], [2, 4], [0, 3], [1, 4]];
function row(b, z, y, last) {
  const sets = HEAVY.filter(p => p !== last), heavy = sets[Math.floor(b.random() * sets.length)];
  const ids = [0, 1, 2, 3, 4].map(i => b.put(box((i - 2) * 2.6, y + 2.8, z, 2.5, .24, { h: 2.8, card: heavy.includes(i) ? 'firm' : 'loose' }), 'card').id);
  b.way('card', z, { ids }); return heavy;
}
function karty(b, z) {
  const from = z; let heavy;
  for (const s of [5, 14, 23]) { heavy = row(b, z + s, 0, heavy); b.mark(z + s + 1.6, 5.5); b.calm(z + s + 1.6, z + s + 6); }
  z += 28; b.floor(-W, W, from, z);
  return { name: 'Карты', z, y: 0, hx: W };
}

/* ---------- 3. Вертушки: перепрыгни стрелку или беги с той стороны, где она убегает ---------- */
function vertushki(b, z) {
  const R = 6.5, road = 4.2, lip = Math.sqrt(R * R - road * road) - .1; b.funnel(W, road, z, z + 3.6); // lip: где край круга сходится с краем дороги, щели нет
  for (const [w, a, len, mark] of [[1.25, .3, 6, 1.2], [-1.6, 1.2, 6.4, 2.6]]) {
    b.floor(-road, road, z, z + len); b.mark(z + mark, 3); b.calm(z + mark - .4, z + len - 2.2); const c = z + len + lip;
    b.put(disc(0, .04, c, R, { h: .8 }), 'disc'); b.put(disc(0, 1.3, c, .8, { h: 1.3 }), 'hub');
    const arm = b.put(box(0, .65, c, 11.8, .5, { h: .5, hit: true, a, move: (t, p) => { p.a = a + w * t; } }), 'arm');
    b.way('arm', c, { r: R, id: arm.id, easy: Math.sign(w) }); z = c + lip; // easy: с какой стороны, 1 справа, стрелка бежит от зрителя
  }
  b.floor(-road, road, z, z + 6); b.mark(z + 2.6, 3); b.calm(z + 2.2, z + 6);
  return { name: 'Вертушки', z: z + 6, y: 0, hx: R };
}

/* ---------- 4. Кикер: ряды человечков ездят вбок, проскочи между ними ---------- */
function kiker(b, z) {
  const HX = 7, from = z; // между крайним человечком и краем всегда больше метра: в пустоту он не столкнёт
  [[-3.6, 0, 3.6], [-2.4, 2.4, -6.3, 6.3], [-3.6, 0, 3.6], [-2.4, 2.4, -6.3, 6.3]].forEach((men, i) => {
    const s = z + 5 + i * 5.5, ids = men.map(x => b.put(box(x, 1.2, s, 1.2, .7, { h: 1.2, move: Math.abs(x) > 6 ? null : slide(x, i < 2 ? 1.5 : -1.5, 4.4 - i * .3, i * .13) }), 'guy').id);
    b.way('slip', s, { ids }); b.mark(s + 2.2, 5.8); b.calm(s + 1.6, s + 3.6);
  });
  z += 26; b.floor(-HX, HX, from, z);
  return { name: 'Кикер', z, y: 0, hx: HX };
}

/* ---------- 5. Шашки: на едущую и с неё, а рядом неподвижная, но маленькая ---------- */
// Прыжок летит пять метров, поэтому первая щель длиннее второй: приземляешься в начале шашки, и до её края ещё полсекунды
function shashki(b, z) {
  const HX = 7, pit = 10.4; b.floor(-HX, HX, z, z + 5.4); b.mark(z + 1, 5.8); b.calm(z + .6, z + 2.4); z += 5.4;
  for (const { ride, still } of [
    { ride: [[-1.7, 3.2, 1.7, 5.4, 0]], still: 5.1 },
    { ride: [[1.7, 3.2, -1.7, 5, .2]], still: -5.1 },
    { ride: [[-3.6, 2.9, 1.5, 5, .4], [3.6, 2.9, 1.5, 5, .4]] },
  ]) {
    const ids = ride.map(([x, r, a, T, ph]) => b.put(disc(x, 0, z + 2.3 + r, r, { h: .6, move: slide(x, a, T, ph) }), 'ride').id);
    if (still) ids.push(b.put(disc(still, 0, z + 5, 1.9, { h: .6 }), 'still').id);
    b.way('ride', z, { to: z + pit, ids }); z += pit; b.floor(-HX, HX, z, z + 6.4); b.mark(z + 1.2, 5.8); b.calm(z + 1, z + 3.4); z += 6.4;
  }
  return { name: 'Шашки', z, y: 0, hx: HX };
}

/* ---------- 6. Лото: бочонки качаются с двух сторон, у другого края всегда свободно ---------- */
function loto(b, z) {
  const HX = 4.5, step = 7.5, from = z; b.funnel(7, HX, z, z + 4.5); b.mark(z + 2, 3); b.calm(z + 1, z + 4); z += 7;
  for (let i = 0; i < 5; i++) {
    const s = i % 2 ? 1 : -1, x = s * 3.7, L = 9, side = slide(x, s * -3.6, 2.8, -(i * step / PACE) / 2.8);
    const move = (t, p) => { side(t, p); p.y = 1.2 + L - Math.sqrt(L * L - (p.x - x) ** 2); }; // на верёвке: с краю он чуть выше
    const o = b.put(ball(x, 1.2, z, .95, { move, rope: L }), 'ball');
    b.way('ball', z, { id: o.id, free: s < 0 ? [1.4, HX] : [-HX, -1.4] }); b.mark(z + step / 2, 3); b.calm(z + step / 2 - .6, z + step / 2 + .8); z += step;
  }
  z -= 2; b.floor(-HX, HX, from, z, 0, 'bridge');
  return { name: 'Лото', z, y: 0, hx: HX };
}

/* ---------- 7. Лесенка: последняя стена карт и четыре ступени ---------- */
function lesenka(b, z) {
  const rise = 1.2, len = 5; let y = 0;
  b.floor(-W, W, z, z + 11.5); row(b, z + 5, 0); b.mark(z + 1, 5.5); b.calm(z + .8, z + 3); b.mark(z + 6.8, 5.5); b.calm(z + 6.6, z + 8.5); z += 11.5;
  for (let i = 0; i < 4; i++) { y += rise; b.way('up', z, { rise }); b.floor(-W, W, z, z + len, y, 'step'); b.mark(z + 1.2, 5.5, y); b.calm(z + 1, z + 1.6, y); z += len; }
  return { name: 'Лесенка', z, y, hx: W };
}

/* ---------- 8. Блошки: последний прыжок ---------- */
function bloshki(b, z, y, C) {
  b.floor(-W, W, z, z + 8, y); b.mark(z + 1, 5.5, y); b.calm(z + .5, z + 4.6, y); z += 8;
  // Блошка во всю ширину: мимо не пробежишь. Нажал прыжок около неё, летишь дальше
  const o = b.put(box(0, y + .12, z - 1.1, 2 * W, 2.2, { h: .12, spring: { soft: { vy: 11, vz: 11 }, strong: { vy: 12.2, vz: 13 }, fly: 20 } }), 'spring');
  const low = y - 4.8, front = z + 11; b.way('fly', z - 2.2, { to: front, id: o.id });
  b.floor(-9, 9, front, front + 20, low, 'finish'); b.mark(front + 1.5, 6.5, low); b.calm(front + 1, front + 18, low);
  const wall = (x, z, w, d) => b.put(box(x, low + 6, z, w, d, { h: 8 }), 'fence'); // добежал: радуйся, упасть уже негде
  wall(-9.25, front + 11.5, .5, 17); wall(9.25, front + 11.5, .5, 17); wall(0, front + 20.25, 19, .5);
  C.finish = { z: front + 8, y: low, hx: 9 };
  return { name: 'Блошки', z: front + 20, y: low, hx: 9 };
}
