// Витрина материалов у старта, слева от ворот: ступени из двенадцати кубов, каждый из своего. По ним можно бегать.
// Ящику хватает записи mat (список в materialy.js), цвет свой или обычный для материала
const ROW = [
  [['Дерево', 'planks'], ['Металл', 'steel'], ['Краска', 'paint'], ['Пластик', 'plastic', '#e8b52c']],
  [['Вязка', 'knit'], ['Ковёр', 'carpet', '#a8443c'], ['Картон', 'card'], ['Книги', 'book']],
  [['Сыр', 'cheese'], ['Колбаса', 'salami'], ['Хлеб', 'bread'], ['Глина', 'clay']],
];
export function makeVitrina(X = -24.3, Z = -84.2, W = 2.3, D = 1.9) {
  const solids = [], signs = [{ text: 'Материалы', x: X + W * 2, y: 4.6, z: Z - D * 2, near: 30, far: 5 }];
  ROW.forEach((row, r) => row.forEach(([text, mat, color], i) => { const x = X + i * W, z = Z - r * D, y = .9 * (r + 1); solids.push({ x0: x, x1: x + W, z0: z - D, z1: z, y0: 0, y1: y, mat, look: `m-${mat}`, ...color && { color } }); signs.push({ text, x: x + W / 2, y: y + .45, z: z - D / 2, near: 8 }); }));
  return { solids, signs };
}
