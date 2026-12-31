// Насколько чёткой рисовать картинку. Управление портит не только палец, но и пропущенные кадры: видеокарта не успевает, и картинка становится чуть мягче, зато дальше идёт ровно.
// У каждого места чёткость своя: зал лёгкий, площадка тяжёлая. Мягче не стало быстрее: дело не в картинке, возвращаем как было и больше не трогаем.
const N = 90, STEPS = [1, .87, .76, .66, .56], CALM = 3, AGAIN = 60; // меряем по 90 кадров. CALM: столько раз подряд медленно, прежде чем убавить: один тяжёлый удар ещё не повод. AGAIN: через столько спокойных раз пробуем опять чётко
const FAST = 2, SLOW = 21; // пока кадр короче SLOW мс, ниже шага FAST не опускаемся: плавно, но мутно, это тоже плохо

export function makeSharp() {
  const places = new Map(), gaps = []; let best = Infinity, here = null, skip = 2000;
  const of = name => places.get(name) ?? places.set(name, { i: 0, bad: 0, good: 0, from: 0, tries: 0, fixed: false }).get(name);
  // name: какое место рисуем, gap: сколько мс прошло с прошлого кадра. Отдаёт долю от полной чёткости
  function step(name, gap) {
    if (name !== here) { here = name; gaps.length = 0; } const p = of(name); if (!(gap < 200)) return STEPS[p.i]; if (skip > 0) { skip -= gap; return STEPS[p.i]; } // пауза, окно не на виду, первые секунды
    gaps.push(gap); if (gaps.length < N) return STEPS[p.i]; const list = gaps.splice(0).sort((a, b) => a - b), mean = list.reduce((a, b) => a + b) / N; if (list[N >> 2] > 4) best = Math.min(best, list[N >> 2]); // так быстро этот экран умеет
    if (p.fixed) return STEPS[p.i]; const late = list.filter(g => g > best * 1.5).length / N; if (mean <= SLOW && late < .12) { p.bad = 0; if (p.i && ++p.good >= AGAIN && p.tries < 2) { p.i--; p.good = 0; p.tries++; } return STEPS[p.i]; }
    p.good = 0; if (++p.bad < CALM) return STEPS[p.i]; p.bad = 0; if (!p.i) p.from = mean; const last = mean > SLOW ? STEPS.length - 1 : FAST;
    if (p.i < last) p.i++; else { if (p.from > SLOW ? mean > p.from * .92 : late > .3) p.i = 0; p.fixed = true; } return STEPS[p.i]; // дальше некуда: помогло, так и оставляем
  }
  step.list = () => Object.fromEntries([...places].map(([name, p]) => [name, STEPS[p.i]])); return step;
}
