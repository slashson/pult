// Где что стоит, в rem от верха и от середины экрана. Одни и те же числа у надписей и у 3D
export const FAR = 170;                        // от камеры до сцены
export const CARD = { w: 150, h: 56 }, MAN = { w: 23.4, gap: 1.2, h: 13.5, bottom: 5.4 }, BOARD = { top: 14, bottom: 30.5, w: 172.8, gap: 1.2 };
export const cardTop = H => Math.max(13, 13 + (H - 13 - 30 - CARD.h) / 2);
export const manX = (i, n) => (i - (n - 1) / 2) * (MAN.w + MAN.gap);
export function boardCells(rows, cols, H) { // темы строками: слева название, дальше цены
  const label = 47, { w, gap, top, bottom } = BOARD, cw = (w - label - gap * cols) / cols, ch = Math.min(12, (H - top - bottom - gap * (rows - 1)) / rows), head = top + (H - top - bottom - rows * ch - (rows - 1) * gap) / 2, y = r => head + ch / 2 + r * (ch + gap);
  return { name: r => ({ x: -w / 2 + label / 2, y: y(r), w: label, h: ch }), cell: (r, c) => ({ x: -w / 2 + label + gap + cw / 2 + c * (cw + gap), y: y(r), w: cw, h: ch }) };
}
export function finalCells(n, H) { const rows = Math.ceil(n / 2), h = Math.min(11, (H - BOARD.top - BOARD.bottom - 1.6 * (rows - 1)) / rows); return i => ({ x: i % 2 ? 41 : -41, y: BOARD.top + h / 2 + (i >> 1) * (h + 1.6), w: 80, h }); }
