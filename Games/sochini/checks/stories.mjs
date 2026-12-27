// Насколько игра понимает рассказы. Запуск: node Games/sochini/checks/stories.mjs [папка с рассказами] [rabota|otlozheno] [подробно]
// Рядом с каждым файлом рассказов лежит разметка независимого судьи: какие заготовки он счёл уместными и какие слова ждёт увидеть.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cook, read, clip } from '../public/cook.js';
import { mend, GAMES } from '../public/recipe.js';
import { norm } from '../public/grammar.js';

const here = dirname(fileURLToPath(import.meta.url)),
  dir = process.argv[2] ?? join(here, 'stories'),
  half = process.argv[3] ?? 'rabota',
  loud = process.argv.includes('подробно');
const files = readdirSync(dir)
    .filter(f => f.endsWith(`-${half}.json`))
    .sort(),
  all = files.flatMap(f => {
    const list = JSON.parse(readFileSync(join(dir, f), 'utf8')),
      marks = JSON.parse(readFileSync(join(dir, f.replace('.json', '-razmetka.json')), 'utf8'));
    return list.map((text, i) => ({ id: `${f[0]}${i}`, text, ...marks[i] }));
  });
const pct = (a, b) => (b ? `${Math.round((100 * a) / b)}%` : 'нет данных'),
  stem = w => norm(w).replace(/[^а-яa-z0-9ії]/g, '');
// Слово судьи и подпись в игре об одном, если совпадает начало: «пингвинами» и «Пингвины»
const same = (a, b) => {
  a = stem(a);
  b = stem(b);
  if (!a || !b) return false;
  const n = Math.max(3, Math.min(a.length, b.length) - 2);
  return a.slice(0, n) === b.slice(0, n);
};
const known = new Map(),
  label = w => {
    if (!known.has(w)) known.set(w, read(w).words[0]?.label ?? w);
    return known.get(w);
  }; // значок, опечатка и транслит: сверяем с тем, как слово называется в игре
const touch = (a, w) => same(a, w) || same(a, label(w));
const shown = (label, w) => label.split(/[ -]/).some(p => touch(p, w)) || touch(label, w);

let words = 0,
  onPads = 0,
  inGame = 0,
  inQuote = 0,
  first = 0,
  firstOf = 0,
  own = 0,
  fit = 0,
  fitOf = 0,
  fitRead = 0,
  blind = 0,
  slow = 0;
const miss = [],
  wrong = [],
  rnd = (() => {
    let s = 7;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  })();
const deck = [...all].sort(() => rnd() - 0.5),
  SIZE = 4,
  SEEDS = 5;
for (let g = 0; g < deck.length; g += SIZE)
  for (let seed = 1; seed <= SEEDS; seed++) {
    const group = deck.slice(g, g + SIZE),
      t = performance.now(),
      r = cook(
        group.map(s => s.text),
        { seed: seed * 101 + g, names: ['Аня', 'Боря', 'Вера', 'Гена'].slice(0, group.length), rounds: 5 }
      );
    slow = Math.max(slow, performance.now() - t);
    const everywhere = [
      r.title,
      ...r.titles,
      r.foe.word,
      r.place.word,
      ...r.things.map(t => t.word),
      ...r.rounds.map(x => x.word),
      ...r.rounds.map(x => x.place.word),
      ...r.lines.map(l => l.text),
      ...r.quiz.flatMap(q => q.options),
      ...r.votes.flatMap(q => q.options),
    ]
      .join(' ')
      .split(/\s+/);
    group.forEach((s, i) => {
      const p = r.people[i],
        pad = [...p.words, p.hero, p.short];
      let some = false;
      s.words.forEach((w, k) => {
        words++;
        const a = pad.some(x => shown(x, w)),
          b = a || everywhere.some(x => touch(x, w)),
          c = p.quote.includes(w);
        if (a) onPads++;
        if (b) {
          inGame++;
          some = true;
        }
        if (c || b) inQuote++;
        if (k === 0) {
          firstOf++;
          if (b) first++;
          else if (seed === 1) miss.push(`${s.id}: «${w}» нет, кнопки ${p.words.join(', ')}`);
        }
      });
      if (!s.words.length || some) own++;
      if (s.ok.length) {
        fitOf++;
        const mine = r.rounds.filter(x => x.by === i).map(x => x.game);
        if (r.rounds.some(x => s.ok.includes(x.game))) fit++;
        blind += 1 - [...Array(5)].reduce((q, _, k) => (q * (10 - s.ok.length - k)) / (10 - k), 1);
      }
    });
  }
let top = 0,
  topOf = 0,
  any = 0;
for (const s of all)
  if (s.ok.length) {
    topOf++;
    const g = Object.entries(read(s.text).games).sort((a, b) => b[1] - a[1]);
    if (g[0] && s.ok.includes(g[0][0])) top++;
    else
      wrong.push(
        `${s.id}: судья ${s.ok.join('/')}, игра ${
          g
            .slice(0, 3)
            .map(x => x.join(' '))
            .join(', ') || 'не нашла действия'
        } | ${s.text.slice(0, 110)}`
      );
    if (g.slice(0, 3).some(x => s.ok.includes(x[0]))) any++;
  }

// Разные ли партии: один и тот же рассказ дважды подряд и разные рассказы между собой
const jac = (a, b) => {
  const A = new Set(a),
    B = new Set(b),
    n = [...A].filter(x => B.has(x)).length;
  return n / (A.size + B.size - n || 1);
};
let sameGames = 0,
  sameTitle = 0,
  sameHero = 0,
  pairs = 0;
const sets = new Map(),
  titles = new Set(),
  heroes = new Set();
for (const s of all) {
  const a = cook([s.text, ''], { seed: 11, rounds: 5 }),
    past = { games: a.rounds.map(x => x.game), heroes: a.people.map(p => p.hero), title: a.title },
    b = cook([s.text, ''], { seed: 12, past, rounds: 5 });
  pairs++;
  sameGames += jac(
    a.rounds.map(x => x.game),
    b.rounds.map(x => x.game)
  );
  if (a.title === b.title) sameTitle++;
  if (a.people[0].hero === b.people[0].hero) sameHero++;
  const key = a.rounds
    .map(x => x.game)
    .sort()
    .join(' ');
  sets.set(key, (sets.get(key) ?? 0) + 1);
  titles.add(a.title);
  heroes.add(a.people[0].hero);
}

// Поломки: рецепт цел, подписи влезают, починка ничего не меняет во второй раз
let broken = 0,
  made = 0;
for (let k = 0; k < 400; k++)
  for (const n of [1, 2, 4, 8]) {
    const group = Array.from({ length: n }, () => all[Math.floor(rnd() * all.length)].text),
      rounds = 5,
      games = n > 2 ? GAMES : GAMES.filter(g => g !== 'vote' || n === 2),
      r = cook(group, { seed: k * 31 + n, rounds, games, names: Array.from({ length: n }, (_, i) => 'Игрок ' + (i + 1)) }),
      again = mend(structuredClone(r), { count: n, rounds, games, seed: 3 }),
      bad = [];
    made++;
    if (JSON.stringify(again) !== JSON.stringify(r)) bad.push('починка меняет готовый рецепт');
    if (/undefined|null|NaN|\[object/.test(JSON.stringify({ ...r, rounds: r.rounds.map(x => ({ ...x, mark: 0 })) }))) bad.push('пустое значение');
    if (r.people.some(p => p.words.some(w => [...w].length > 12) || new Set(p.words).size < 4 || !p.hero)) bad.push('кнопки');
    if (r.rounds.length !== rounds || new Set(r.rounds.map(x => x.game)).size !== rounds) bad.push('раунды');
    if (r.quiz.length !== 4 || r.votes.length !== 3 || r.lines.length !== 3) bad.push('вопросы');
    if (r.quiz.some(q => q.right < 0 || q.right >= q.options.length)) bad.push('ответ');
    if (bad.length) {
      broken++;
      if (broken < 6) console.log('ПОЛОМКА', bad.join(', '), JSON.stringify(group));
    }
  }

console.log(`Рассказов ${all.length} (${files.join(', ')}), партий по ${SIZE} человека ${Math.ceil(deck.length / SIZE) * SEEDS}`);
console.log(
  `Слова, которых ждёт автор: на его кнопках ${pct(onPads, words)}, где-нибудь в игре ${pct(inGame, words)}, вместе с рассказом на экране ${pct(inQuote, words)}`
);
console.log(`Главное слово рассказа стало частью игры: ${pct(first, firstOf)}. Хоть одно ожидаемое слово: ${pct(own, all.length * SEEDS)}`);
console.log(
  `Заготовка к действию: первой выбрана верная ${pct(top, topOf)}, верная в первой тройке ${pct(any, topOf)}. В партии на четверых есть верный раунд: ${pct(fit, fitOf)}, при выборе наугад было бы ${pct(blind, fitOf)}`
);
console.log(
  `Второй раз с тем же рассказом: общих раундов ${pct(sameGames, pairs)}, то же название ${pct(sameTitle, pairs)}, тот же герой ${pct(sameHero, pairs)}. На ${pairs} рассказов ${sets.size} разных наборов раундов, ${titles.size} названий, ${heroes.size} героев`
);
console.log(`Поломок ${broken} на ${made} партий. Самый долгий разбор четырёх рассказов ${slow.toFixed(0)} мс`);
if (loud) {
  console.log('\nГлавного слова нет:\n' + miss.join('\n'));
  console.log('\nНе та заготовка:\n' + wrong.join('\n'));
}
