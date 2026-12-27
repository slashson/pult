// Случай с зерном: одно и то же зерно даёт одну и ту же партию, поэтому любую партию можно повторить в проверке.
export function luck(seed = 1) {
  let s = (Math.floor(Number(seed)) || 1) >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const r = {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: n => Math.floor(next() * n),
    chance: p => next() < p,
    pick: list => list[Math.floor(next() * list.length)],
    shuffle(list) {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    // Чем больше вес, тем чаще. Все веса нулевые: берём любой.
    weigh(list, weight) {
      const w = list.map(x => Math.max(0, weight(x))),
        sum = w.reduce((a, b) => a + b, 0);
      if (!sum) return r.pick(list);
      let at = next() * sum;
      for (let i = 0; i < list.length; i++) if ((at -= w[i]) < 0) return list[i];
      return list.at(-1);
    },
  };
  return r;
}
