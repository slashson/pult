// «Тихий час»: вещи мира. Единицы игры, y вверх. k: пикселей на единицу
import { LAND_ASSETS } from './chas-land.js';
import { FAR } from './chas-far.js';
import { MID } from './chas-mid.js';
import { ROOM } from './chas-room.js';
export const ASSETS = [...LAND_ASSETS, ...FAR, ...MID, ...ROOM];
