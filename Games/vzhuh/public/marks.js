// Значки пульта, линия 5 px, как в «Махаче». Высота у всех 88, поэтому подписи на двух половинах стоят на одной линии.
import { DIRS } from './gestures.js';

const svg = (w, h, body, line = 5) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const TURN = { right: 0, down: 90, left: 180, up: 270 }, one = dir => svg(88, 88, `<path d="M10 44h68M48 14l30 30-30 30" transform="rotate(${TURN[dir]} 44 44)"/>`, 9);
export const MARKS = {
  move: () => svg(128, 88, '<path d="M10 44h108M34 20 10 44l24 24M94 20l24 24-24 24"/>'),
  side: () => svg(128, 88, '<path d="M38 20 14 44l24 24M90 20l24 24-24 24"/>'),
  all: () => svg(88, 88, DIRS.map(dir => `<path d="M57 44h27M73 33l11 11-11 11" transform="rotate(${TURN[dir]} 44 44)"/>`).join('')),
  tap: () => svg(88, 88, '<circle cx="44" cy="44" r="15"/><circle cx="44" cy="44" r="33"/>'),
  flag: () => svg(88, 88, '<path d="M20 80V10h48L56 28l12 18H20"/>'),
  wait: () => svg(112, 88, '<rect x="6" y="8" width="100" height="60" rx="10"/><path d="M38 82h36"/>'),
  left: () => one('left'), right: () => one('right'), up: () => one('up'), down: () => one('down'),
};
export const big = { // ответ телефона на весь палец
  arrow: dir => svg(128, 128, `<path d="M20 64h88M72 28l36 36-36 36" transform="rotate(${TURN[dir]} 64 64)"/>`, 12),
  tap: () => svg(128, 128, '<circle cx="64" cy="64" r="30"/>', 12),
};
