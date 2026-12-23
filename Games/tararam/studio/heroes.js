// Набор heroes: всё, из чего собраны Тара и Рам. Куклу складывает public/heroes.js
import { TARA } from './heroes-tara.js';
import { RAM } from './heroes-ram.js';
import { BITS } from './heroes-bits.js';
export const ASSETS = [...TARA, ...RAM, ...BITS];
