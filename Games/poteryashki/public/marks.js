// Значки пульта, линия 5 px, как в «Махаче». Высота у всех 88, поэтому подписи на двух половинах стоят на одной линии.
import { DIRS } from './gestures.js';

const svg = (w, h, body, line = 5) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="${line}" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const TURN = { right: 0, down: 90, left: 180, up: 270 };
export const MARKS = {
  move: () => svg(128, 88, '<path d="M10 44h108M34 20 10 44l24 24M94 20l24 24-24 24"/>'),
  spin: () => svg(88, 88, '<path d="M74 44a30 30 0 1 1-9-21M66 8v16H50"/>'),
  jump: () => svg(88, 88, '<path d="M44 78V12M20 36l24-24 24 24"/>'),
  lift: () => svg(88, 88, '<path d="M20 42 44 18l24 24M20 72l24-24 24 24"/>'),
  all: () => svg(88, 88, DIRS.map(dir => `<path d="M57 44h27M73 33l11 11-11 11" transform="rotate(${TURN[dir]} 44 44)"/>`).join('')),
  sun: () => svg(88, 88, '<path d="M14 66h60M26 66a18 18 0 0 1 36 0M44 34V20M22 44l-9-9M66 44l9-9"/>'),
  home: () => svg(88, 88, '<path d="M14 44 44 16l30 28M22 38v34h44V38M37 72V54h14v18"/>'),
};
export const big = { // ответ телефона на весь палец
  arrow: dir => svg(128, 128, `<path d="M20 64h88M72 28l36 36-36 36" transform="rotate(${TURN[dir]} 64 64)"/>`, 12),
  tap: () => svg(128, 128, '<circle cx="64" cy="64" r="30"/>', 12),
};
