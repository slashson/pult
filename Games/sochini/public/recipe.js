// Рецепт партии: простые данные между «поняли рассказы» и «играем». Их пишет cook.js, а когда-нибудь, может быть, настоящая модель.
// Раунды и картинка верят только тому, что прошло через mend(): она чинит любые негодные значения и никогда не падает.
import { cap, norm } from './grammar.js';
import { rude, clean } from './clean.js';
import { luck } from './luck.js';

export const GAMES = ['race', 'grab', 'jump', 'catch', 'fake', 'karaoke', 'quiz', 'greedy', 'boss', 'vote'];
export const MOODS = ['fun', 'scary', 'tender', 'mad', 'epic', 'mystery'];
export const PLACES = [
  'stage',
  'forest',
  'space',
  'city',
  'home',
  'school',
  'sea',
  'ice',
  'desert',
  'castle',
  'cave',
  'sky',
  'village',
  'park',
  'stadium',
  'scary',
  'market',
];

// Что внутри. Длина в знаках, «by» это номер рассказа с нуля, −1 значит «придумал Микрофон».
export const FIELDS = {
  version: 'всегда 1',
  title: 'название сочинённой игры, до 34 знаков. Слова игроков только в именительном',
  titles: '4 разных названия, из них выбирают в конце',
  mood: 'одно из MOODS: цвета, музыка, темп',
  place: '{ kind из PLACES, word до 20, by }: где всё происходит',
  people:
    'по одному на рассказ, в том же порядке: { hero до 20, short до 12, self: true, если hero это сам игрок и рисует он себя, odd: true, если hero не существо и не вещь и рисуют «героя по имени…», words: 4 разных слова до 12 для кнопок, quote до 170 кусок рассказа, marks: [[с, по, номер слова или −1]…] что в нём подсвечено, tail: чем продолжил Микрофон или пусто }',
  foe: '{ word до 16, by }: общий враг',
  things: 'от 4 до 8 вещей: { word до 12, by, odd: true, если это не предмет и рисовать нечего: «Викторина», «Воскресенье» }',
  rounds: 'от 3 до 5: { game из GAMES без повторов, by, word до 18 слово-причина, quote до 80, mark: [с, по], mood, place }',
  lines: '3 фразы для караоке: { text до 40, by }',
  quiz: '4 вопроса: { ask до 90, options: 3 или 4 разных до 20, right номер верного, by }',
  votes: '3 спорных вопроса: { ask до 80, options: 3 или 4 разных до 20 }',
};

// Чем закрываем дырки
const SPARE = {
  heroes: ['Барсук', 'Матрёшка', 'Осьминог', 'Бабуля', 'Робот', 'Хомяк', 'Пират', 'Единорог'],
  words: ['Батон', 'Тапок', 'Ракета', 'Кактус', 'Чайник', 'Гиря', 'Арбуз', 'Диван', 'Пельмень', 'Носок', 'Кефир', 'Труба'],
  titles: ['Микрофон сошёл с ума', 'Однажды в телевизоре', 'Всё смешалось', 'Кто всё это придумал?', 'Без названия, но с душой'],
  lines: ['Раз, два, три, поём!', 'Громче, громче, веселей!', 'Микрофон, не подведи!'],
  quiz: [
    ['Кто собирает эту игру из слов?', ['Микрофон', 'Чайник', 'Сосед', 'Почтальон'], 0],
    ['Чего точно не бывает?', ['Сухой воды', 'Тёплого чая', 'Кислого лимона', 'Круглого мяча'], 0],
    ['Сколько ног у двух котов?', ['Восемь', 'Шесть', 'Четыре', 'Десять'], 0],
    ['Что тяжелее?', ['Килограмм поровну', 'Килограмм ваты', 'Килограмм гирь'], 0],
  ],
  votes: [
    ['Что спасёт этот вечер?', ['Чай', 'Песни', 'Сон', 'Пельмени']],
    ['Кто главный в доме?', ['Кот', 'Бабушка', 'Телевизор', 'Холодильник']],
    ['Какая суперсила нужнее?', ['Летать', 'Не мыть посуду', 'Есть ночью', 'Замедлять время']],
  ],
};

export const tidy = (v, max, spare = '') => {
  let s =
    typeof v === 'string' || typeof v === 'number'
      ? String(v)
          .normalize('NFC')
          .replace(/\u00ad/g, '')
          .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060\ufeff]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      : '';
  if (s && rude(s)) s = clean(s).text;
  else if (/\s/.test(s)) s = clean(s).text;
  if (!/[\p{L}\p{N}\p{Extended_Pictographic}]/u.test(s)) return spare;
  const a = [...s];
  if (a.length <= max) return s;
  const cut = a.slice(0, max - 1).join(''),
    gap = cut.lastIndexOf(' ');
  return (gap > max * 0.55 ? cut.slice(0, gap) : cut).replace(/[\s,.:;–-]+$/, '') + '…';
};
const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}),
  arr = v => (Array.isArray(v) ? v : []),
  one = (v, list, spare) => (list.includes(v) ? v : spare);
const uniq = list => {
  const seen = new Set();
  return list.filter(w => {
    const k = norm(w);
    if (!w || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

// Чинит рецепт. count сколько рассказов, games какие заготовки сейчас годятся, rounds сколько нужно раундов
export function mend(raw, { count = 1, games = GAMES, rounds = 4, seed = 1 } = {}) {
  const r = obj(raw),
    rnd = luck(seed ^ 0x5eed),
    n = Math.max(1, Math.min(8, count | 0)),
    allowed = games.filter(g => GAMES.includes(g)),
    by = v => (Number.isInteger(v) && v >= 0 && v < n ? v : -1),
    spareWords = rnd.shuffle(SPARE.words);
  const mood = one(r.mood, MOODS, 'fun'),
    place = (v, spare) => {
      const p = obj(v),
        kind = one(p.kind, PLACES, spare?.kind ?? 'stage');
      return { kind, word: tidy(p.word, 20, p.kind === kind ? '' : (spare?.word ?? '')), by: by(p.by) };
    };
  const people = Array.from({ length: n }, (_, i) => {
    const p = obj(arr(r.people)[i]),
      hero = cap(tidy(p.hero, 20, SPARE.heroes[i % 8])),
      quote = tidy(p.quote, 170),
      all = uniq([...arr(p.words).map(w => cap(tidy(w, 12))), ...spareWords.slice(i % 4), ...spareWords]);
    const marks =
      quote === p.quote
        ? arr(p.marks)
            .filter(m => Array.isArray(m) && Number.isInteger(m[0]) && Number.isInteger(m[1]) && m[0] >= 0 && m[1] > m[0] && m[1] <= quote.length)
            .sort((a, b) => a[0] - b[0])
            .filter((m, k, l) => !k || m[0] >= l[k - 1][1])
            .map(m => [m[0], m[1], Number.isInteger(m[2]) && m[2] >= 0 && m[2] < 4 ? m[2] : -1])
        : [];
    return {
      hero,
      short: cap(tidy(p.short, 12, tidy(hero, 12))),
      self: p.self === true,
      odd: p.odd === true,
      words: all.slice(0, 4),
      quote,
      marks,
      tail: tidy(p.tail, 90),
    };
  });
  const things = [];
  for (const t of [
    ...arr(r.things).map(obj),
    ...people.flatMap((p, i) => p.words.slice(1, 2).map(word => ({ word, by: i, odd: true }))), // вещи кончились, дальше обычно действия: «Рисуй: Сидим» телефон просить не должен
    ...spareWords.map(word => ({ word, by: -1 })),
  ]) {
    const word = cap(tidy(t.word, 12));
    if (word && things.length < 8 && !things.some(x => norm(x.word) === norm(word))) things.push({ word, by: by(t.by), odd: t.odd === true });
    if (things.length >= 5 && things.length >= arr(r.things).length) break;
  }
  const foe = { word: cap(tidy(obj(r.foe).word, 16, 'Дракон')), by: by(obj(r.foe).by) },
    main = place(r.place);
  const list = [];
  for (const x of arr(r.rounds).map(obj))
    if (allowed.includes(x.game) && list.length < rounds && !list.some(y => y.game === x.game)) {
      const quote = tidy(x.quote, 80),
        mark = arr(x.mark);
      list.push({
        game: x.game,
        by: by(x.by),
        word: cap(tidy(x.word, 18)),
        quote,
        mark:
          quote === x.quote && Number.isInteger(mark[0]) && Number.isInteger(mark[1]) && mark[0] >= 0 && mark[1] > mark[0] && mark[1] <= quote.length
            ? [mark[0], mark[1]]
            : null,
        mood: one(x.mood, MOODS, mood),
        place: place(x.place, main),
      });
    }
  for (const game of rnd.shuffle(allowed))
    if (list.length < Math.min(rounds, allowed.length) && !list.some(x => x.game === game))
      list.push({ game, by: -1, word: '', quote: '', mark: null, mood, place: main });
  const lines = arr(r.lines)
    .map(obj)
    .map(l => ({ text: tidy(l.text, 40), by: by(l.by) }))
    .filter(l => l.text);
  for (const text of SPARE.lines) if (lines.length < 3) lines.push({ text, by: -1 });
  const ask = (q, max) => {
    const x = obj(q),
      src = arr(x.options),
      full = src.map(o => cap(tidy(o, 20))),
      options = uniq(full).slice(0, 4),
      right = Number.isInteger(x.right) ? options.indexOf(full[x.right]) : -1;
    return { ask: tidy(x.ask, max), options, right, by: by(x.by) };
  };
  const quiz = arr(r.quiz)
    .map(q => ask(q, 90))
    .filter(q => q.ask && q.options.length >= 2 && q.right >= 0);
  for (const [a, options, right] of SPARE.quiz) if (quiz.length < 4) quiz.push({ ask: a, options, right, by: -1 });
  const votes = arr(r.votes)
    .map(q => ask(q, 80))
    .filter(q => q.ask && q.options.length >= 3);
  for (const [a, options] of SPARE.votes) if (votes.length < 3) votes.push({ ask: a, options, right: -1, by: -1 });
  const titles = uniq([...arr(r.titles), ...rnd.shuffle(SPARE.titles)].map(t => cap(tidy(t, 34)))).slice(0, 4),
    title = cap(tidy(r.title, 34, titles[0]));
  return {
    version: 1,
    title,
    titles: titles.includes(title) ? titles : [title, ...titles].slice(0, 4),
    mood,
    place: main,
    people,
    foe,
    things,
    rounds: list,
    lines: lines.slice(0, 3),
    quiz: quiz.slice(0, 4),
    votes: votes.slice(0, 3),
  };
}
