// Забавы на тестовой площадке: вышка с люлькой (lyulka.js) и дрезина (drezina.js). Здесь только что где стоит. Новая точка, с которой можно взаимодействовать, это ещё одна вещь в devices.
import { LIFT, makeLift } from './lyulka.js';
import { makeCart, makeTrack, trackSolids } from './drezina.js';

// Рельсы по кругу: [x, z, высота]. Станция внизу, горка на западе, спуск, разрыв над лавой и обратно
export const ROAD = [[-28, -50.5, .35], [-36, -51, .35], [-44, -51.5, .6], [-52, -52, 1.6], [-60, -51.5, 2.7], [-67, -48.5, 3.5], [-70.5, -42, 3.9], [-68, -36, 3.9], [-62, -32.8, 3.5], [-56, -31.8, 1.9], [-50.5, -31.5, .8], [-46.5, -31.5, .95], [-45, -31.5, 1.35, 'lip'], [-40.4, -31.5, 1.05, 'land'], [-37, -31.5, .6], [-32, -31.8, .35], [-26, -33.5, .35], [-21.8, -38, .35], [-21.5, -44, .35], [-23.8, -48.6, .35]];
const TOP = 9;

export function makeToys() {
  const solids = [], signs = [], list = [], plates = [], box = (x, z, w, d, y1, look, y0 = 0) => solids.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, y0, y1, look }), add = (look, x, y, z, more) => list.push({ zone: 'lift', look, at: [x, y, z], turn: 0, mass: 5, rub: .5, bounce: .05, grab: true, ...more });
  // Вышка: наверху доска, под ней гора коробок. Прыгай на них с ударом вниз или скинь шар
  const X = 26, Z = -36.5; box(X, Z, 7, 7, TOP, 'tower'); box(X - 4.5, Z, 2.4, 1.3, TOP, 'beams', TOP - .3); signs.push({ text: '● Вышка', hot: true, x: X, y: TOP + 3.4, z: Z });
  for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) for (let j = 0; j < 4 - r; j++) add('card', X - 7.8 + (i - (3 - r) / 2) * 1.16, r * 1.12 + .56, Z + (j - (3 - r) / 2) * 1.16, { shape: 'box', size: [1.12, 1.12, 1.12] });
  add('wood', X - 1.6, TOP + .7, Z + 2.2, { shape: 'ball', r: .7, mass: 60, roll: true, spin: .35, label: '60 кг' }); add('beach', X + 2.2, TOP + .9, Z + 2, { shape: 'ball', r: .9, mass: 1.5, roll: true, spin: .35, bounce: .75, air: .7, light: .4, spring: 15, grab: false });
  plates.push({ zone: 'lift', x: X - 6.5, z: Z - 5.6, r: 1.1 }); signs.push({ text: 'Коробки заново', x: X - 6.5, y: .5, z: Z - 5.6, near: 9 });
  const lift = makeLift({ x: X, z: Z - 3.5 - .06 - 1.4, y1: TOP }), rope = lift.z + LIFT.drum[0] - .35 + .15; for (const s of [-1, 1]) { box(X + s * 1.98, Z - 3.1, .22, .22, TOP + LIFT.gallows, 'poles', TOP); solids.push({ x0: X + s * 1.98 - .11, x1: X + s * 1.98 + .11, z0: rope - .11, z1: Z - 2.99, y0: TOP + LIFT.gallows, y1: TOP + LIFT.gallows + .22, look: 'poles' }); } // балки, на которых висит люлька
  const track = makeTrack(ROAD), cart = makeCart(track, 4), stop = track.at(4); list.push(lift.thing, cart.thing);
  signs.push({ text: '● Дрезина', hot: true, x: stop.x, y: 3.3, z: stop.z }); solids.push(...trackSolids(track));
  return { solids, signs, list, plates, devices: [lift, cart], deadly: [{ x0: -46.2, x1: -38.8, z0: -34.7, z1: -28.3 }] };
}
