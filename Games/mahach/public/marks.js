// Значки пульта. Нарисованы в натуральную величину, линия 5 px, те же лежат на доске в Figma.
import { DIRS, FIGURES } from './gestures.js';

const svg = (w, h, body, line = 5) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const TURN = { right: 0, down: 90, left: 180, up: 270 };
const outline = id => svg(88, 88, `<path d="M${FIGURES[id].points.map(p => p.map(v => Math.round(v * 88) / 100).join(' ')).join('L')}"/>`);
const compass = (dim = []) => svg(88, 88, DIRS.map(dir => `<path d="M57 44h27M73 33l11 11-11 11" transform="rotate(${TURN[dir]} 44 44)"${dim.includes(dir) ? ' opacity=".22"' : ''}/>`).join(''));

export const MARKS = { // высота у всех 88, поэтому подписи на двух половинах стоят на одной линии
  move: () => svg(128, 88, '<path d="M10 44h108M34 20 10 44l24 24M94 20l24 24-24 24"/>'),
  swipe: compass, all: compass,
  side: () => svg(128, 88, '<path d="M38 20 14 44l24 24M90 20l24 24-24 24"/>'),
  tall: () => svg(88, 88, '<path d="M20 32 44 8l24 24M20 56l24 24 24-24"/>'),
  tap: () => svg(88, 88, '<circle cx="44" cy="44" r="14"/><circle cx="44" cy="44" r="36" opacity=".45"/>'),
  up: () => svg(128, 88, '<path d="M36 80V12M14 34l22-22 22 22M92 80V12M70 34l22-22 22 22"/>'),
  square: () => outline('square'), check: () => outline('check'), bolt: () => outline('bolt'),
  wait: () => svg(112, 88, '<rect x="6" y="8" width="100" height="60" rx="10"/><path d="M38 82h36"/>'),
};
export const step = dir => svg(40, 40, `<path d="M6 20h28M22 8l12 12-12 12" transform="rotate(${TURN[dir]} 20 20)"/>`); // маленькая стрелка: «оба вниз»
export const big = { // ответ телефона на весь палец
  arrow: dir => svg(128, 128, `<path d="M20 64h88M72 28l36 36-36 36" transform="rotate(${TURN[dir]} 64 64)"/>`, 12),
  tap: () => svg(128, 128, '<circle cx="64" cy="64" r="30"/>', 12),
  no: () => svg(128, 128, '<circle cx="64" cy="64" r="46"/><path d="M32 32l64 64"/>', 12),
  back: () => svg(128, 128, '<path d="M44 28 16 56l28 28M16 56h64a28 28 0 0 1 0 56H56"/>', 12),
  up: () => svg(128, 128, '<path d="M34 108V20M14 40l20-20 20 20M94 108V20M74 40l20-20 20 20"/>', 12),
  down: () => svg(128, 128, '<path d="M34 20v88M14 88l20 20 20-20M94 20v88M74 88l20 20 20-20"/>', 12),
};
