// Предметы и враги: набор common грузится вместе с любым миром. Единицы игры, y вверх, имена с приставкой t.
import { SOFTS } from './common-soft.js';
import { BRASS } from './common-brass.js';
import { WOOD } from './common-wood.js';
import { FOLK } from './common-folk.js';
import { SIGN } from './common-sign.js';
export const ASSETS = [...SOFTS, ...BRASS, ...WOOD, ...FOLK, ...SIGN];
