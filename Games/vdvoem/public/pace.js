// Чёрный ящик: как шли кадры. Лежит в памяти игры на этом же компьютере (ключ plavno, файл .data/games/vdvoem.json):
// по нему видно, плавно ли было на самом деле, и в каком месте карты нет. Раз в полминуты, в самой игре ничего не считает.
const EVERY = 30000;
export function makePace(note) {
  let last = 0, n = 0, sum = 0, late = 0, left = EVERY; const bins = new Uint32Array(101), worst = [];
  const part = k => { let need = n * k, i = 0; while (i < 100 && (need -= bins[i]) > 0) i++; return i; };
  return where => {
    const t = performance.now(), ms = t - last; last = t; if (!(ms < 1000)) return; // пауза или окно не на виду
    sum += ms; if (sum < 2000) return; // первые секунды: модели и тени ещё готовятся
    n++; late += ms > 25; bins[Math.min(100, Math.round(ms))]++;
    if (ms > 40 && (worst.length < 6 || ms > worst.at(-1)[0])) { worst.push([Math.round(ms), ...where()]); worst.sort((a, b) => b[0] - a[0]); worst.length = Math.min(6, worst.length); }
    if ((left -= ms) < 0) { left = EVERY; note({ frames: n, mid: part(.5), slow: part(.95), rare: part(.99), late, worst: structuredClone(worst) }); }
  };
}
