// Машины на выбор. Различаются только видом: колёса стоят, где у обычного карта, поэтому столкновения, следы и огонь у всех одни. Модели в cars-street.js и cars-fun.js.
// Модель: { parts, decals?, wheel?, radius?, plate? } в координатах карта: нос в −Z, вправо +X, дорога y = 0.
//   parts: детали put(…, { look: 0 }), paint: { coat: яркость } красит цветом игрока. decals: надписи, как у бойцов. wheel: своё колесо (ось x, радиус 1, ширина ±.44),
//   radius: [передние, задние], plate: { back: { at, tilt, size }, nose: … | null } где номер игрока.
import { PI, WHEEL_AT, WHEEL_TILT, put, box, donut, tube } from './drivers.js';
import { STREET } from './cars-street.js';
import { FUN } from './cars-fun.js';

const all = { ...STREET, ...FUN }, ready = new Map();
export const carModel = id => { if (!all[id]) return null; if (!ready.has(id)) ready.set(id, all[id]()); return ready.get(id); };
// Руль, который держит гонщик: есть у каждой машины, добавляется сам
export const rudder = () => { const o = { turn: [-WHEEL_TILT, 0, 0], at: WHEEL_AT, steer: 1, look: 0 }, dark = '#2a2c3d';
  return [put(donut(.18, .032, 18, 6), { ...o, paint: dark }), put(box(.34, .05, .03), { ...o, paint: '#aeb7cc' }), put(tube(.03, .36, 8), { at: [0, .62, -.57], turn: [PI / 2 - WHEEL_TILT, 0, 0], look: 0, paint: dark })]; };
