// Баланс заготовок: играют соперники разной силы, смотрим, решает ли умение, сколько длится раунд и бьётся ли враг.
// Запуск: node Games/sochini/checks/balance.mjs [сколько раундов на строку]
import { ROUNDS, twist, alike } from '../public/rounds.js';
import { cook } from '../public/cook.js';
import { DOODLES } from '../public/doodles.js';
import { luck } from '../public/luck.js';

const TIMES = Number(process.argv[2]) || 60,
  ST = [
    'Кот ворует сыр у дракона на Луне',
    'Пираты поют песни и ищут клад',
    'Бабушка строит ракету из дивана',
    'Зомби бегут за мороженым',
    'Робот прыгает по крышам',
    'Лось продаёт пельмени на рынке',
    'Рыцарь спит под ёлкой',
    'Детектив считает улики',
  ];
function round(game, n, seed, skill) {
  const rnd = luck(seed),
    recipe = cook(ST.slice(0, n), { seed, rounds: 5, games: Object.keys(ROUNDS), names: ['А', 'Б', 'В', 'Г', 'Д', 'Е', 'Ж', 'З'].slice(0, n) }),
    seats = Array.from({ length: n }, (_, i) => ({ id: i, index: i, bot: true, input: {}, k: skill(i, n) })),
    state = new Map(),
    log = {},
    tpl = ROUNDS[game];
  const r = {
    spec: { game, by: 0 },
    recipe,
    index: 0,
    rnd,
    t: 0,
    seats,
    emit: name => {
      log[name] = (log[name] ?? 0) + 1;
    },
    of: s => {
      let o = state.get(s.id);
      if (!o) state.set(s.id, (o = {}));
      return o;
    },
    words: s => recipe.people[s.index].words,
    itemOf: s => recipe.people[s.index].words[1],
    waiting: null,
    wait(sec) {
      this.waiting ??= this.t;
      return this.t - this.waiting >= sec;
    },
    repad() {},
    pickModel: () => {
      const k = rnd.pick(Object.keys(DOODLES));
      return { lines: DOODLES[k], word: k };
    },
  };
  tpl.start(r);
  while (!tpl.over(r) && r.t < 200) {
    r.t += 1 / 60;
    for (const s of seats) tpl.bot(r, s, 1 / 60, s.k);
    tpl.step(r, 1 / 60);
  }
  return { r, log, raw: seats.map(s => tpl.raw(r, s)), len: r.t };
}
const avg = l => l.reduce((a, b) => a + b, 0) / l.length,
  f = x => x.toFixed(x < 10 ? 1 : 0);
console.log('Слева направо: слабый, средний, сильный. Сколько раз из ста выиграл сильный из четверых разной силы');
for (const game of Object.keys(ROUNDS)) {
  const weak = [],
    mid = [],
    pro = [],
    len = [];
  let win = 0,
    ties = 0;
  for (let i = 0; i < TIMES; i++) {
    const m = round(game, 4, i * 13 + 1, k => [0.15, 0.45, 0.7, 0.95][(k + i) % 4]),
      at = k => m.raw[(k - (i % 4) + 4) % 4];
    weak.push(at(0));
    mid.push(at(1));
    pro.push(at(3));
    len.push(m.len);
    const top = Math.max(...m.raw);
    if (at(3) === top) win++;
    if (m.raw.filter(x => x === top).length > 1) ties++;
  }
  console.log(
    `${ROUNDS[game].name.padEnd(10)} счёт ${f(avg(weak))} / ${f(avg(mid))} / ${f(avg(pro))}, сильный первый ${Math.round((100 * win) / TIMES)}%, ничьих ${Math.round((100 * ties) / TIMES)}%, длится ${avg(len).toFixed(0)} с (${Math.min(...len).toFixed(0)}–${Math.max(...len).toFixed(0)})`
  );
}
console.log('\nБитва: как часто враг побеждён и за сколько');
for (const k of [0.2, 0.5, 0.8])
  console.log(
    `  сила ${k}: ` +
      [1, 2, 4, 8]
        .map(n => {
          let won = 0;
          const t = [];
          for (let i = 0; i < TIMES / 3; i++) {
            const m = round('boss', n, i * 7 + n, () => k);
            if (!m.r.escaped) {
              won++;
              t.push(m.len);
            }
          }
          return `${n} чел. ${Math.round((100 * won) / Math.ceil(TIMES / 3))}%${t.length ? ` за ${avg(t).toFixed(0)} с` : ''}`;
        })
        .join(', ')
  );
const rnd = luck(3);
console.log('\nОбманки: ' + ['Сыр', 'Пингвины', 'Клад', 'Among us', 'Ъ'].map(w => `${w}→${twist(w, rnd)}, ${twist(w, rnd)}`).join('; '));
const smear = (l, k) => {
    const a = rnd.range(-0.4, 0.4) * k * 3,
      sx = 1 + rnd.range(-1, 1) * k * 1.4,
      sy = 1 + rnd.range(-1, 1) * k * 1.4;
    return l.map(s => {
      const dx = rnd.range(-k, k) * 0.7,
        dy = rnd.range(-k, k) * 0.7;
      return s.map(([x, y]) => [
        (x * Math.cos(a) - y * Math.sin(a)) * sx + dx + rnd.range(-k, k) * 0.15,
        (x * Math.sin(a) + y * Math.cos(a)) * sy + dy + rnd.range(-k, k) * 0.15,
      ]);
    });
  },
  names = Object.keys(DOODLES),
  all = make => names.map((k, i) => alike(DOODLES[k], make(DOODLES[k], i))),
  row = l => `${f(avg(l))} (${Math.min(...l)}–${Math.max(...l)})`;
console.log(
  'Подделка, процентов: сам себе ' +
    row(all(l => l)) +
    '; рука точная ' +
    row(all(l => smear(l, 0.06))) +
    '; обычная ' +
    row(all(l => smear(l, 0.13))) +
    '; кривая ' +
    row(all(l => smear(l, 0.22))) +
    '; половина линий ' +
    row(all(l => l.slice(0, Math.ceil(l.length / 2)))) +
    '; чужой рисунок ' +
    row(all((l, i) => DOODLES[names[(i + 5) % names.length]])) +
    '; каракули ' +
    row(all(() => [Array.from({ length: 60 }, () => [rnd.range(-1, 1), rnd.range(-1, 1)])])) +
    '; точка ' +
    row(all(() => [[[0, 0]]]))
);
