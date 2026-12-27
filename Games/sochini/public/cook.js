// Шаг «рассказ → рецепт партии». Единственное место, где игра что-то понимает в словах.
// Придёт настоящая модель, она заменит cook(): тот же вход, тот же рецепт из recipe.js, остальное не изменится.
//
// Как это устроено. read() находит в рассказе знакомые слова в любом падеже, а незнакомые узнаёт по окончанию и соседям.
// Глаголы выбирают заготовки, существительные дают героев, врага, вещи и места, настроение меняет цвет, музыку и темп.
// Слово игрока идёт на экран в именительном падеже, если оно есть в словаре, и ровно так, как написано, если нет.
import * as W from './words.js';
import { norm, cap, entry, full, decline, isAdj, beast, stem, adjective, vowels, sound } from './grammar.js';
import { clean, rude } from './clean.js';
import { luck } from './luck.js';
import { mend, GAMES } from './recipe.js';

/* ---------- указатель: любая форма слова → что это ---------- */
const split = s => s.split(/\s+/).filter(Boolean),
  RANK = { name: 1.5, place: 2, genre: 2, who: 3, foe: 3, item: 2.5, idea: 1 };
// Формы, которые чаще оказываются другим словом: «ели», «стали», «дали»
const TRAP = new Set(
  split(
    'ел ели сел слез жил полез пугал мыл правил крыл пер пил пили мели дали стали пали вари носи жила мыли суй рой пой бей вей пей шей лей дуй пара пару мой мою три стой дела делу деле вес веса вали топи души жали белила чистил рос жал жало кати рою пол лай лаять воля воли волю пошли села сели стоит стою туши лечу лечь лети уже ужа том тома толку бита били бит род родом вид виду виде часть части рад рада тот ток сам один зад задом раз разом крой пройти быт быть голом тип типа вон мат шел прост просто точка точку края край бок боком давка миг мигом стих мирно мира боле боли болит спали палит палили клади закон краю куча кучу куче верх верху под подом порой рысью пирами долго долгу плати плата платят прав право права начала начал конец конце'
  )
);
const THING = new Set(split('пол край бок лай рой вес куча кучу закон воля точка точку')); // обычно мешают, но «моем пол» и «громкий лай» это вещи
const PAST = new Set(split('жил сел слез полез пугал мыл')); // это всегда действие, хотя есть «жилы», «сёла», «слёзы» и «мыло»
let INDEX = null;
function index() {
  if (INDEX) return INDEX;
  const lex = [],
    forms = new Map(),
    phrases = new Map(),
    sounds = new Map(),
    mass = new Set(W.MASS.map(norm)),
    stop = new Set([...W.STOP.map(norm), ...W.PLAIN.map(norm), ...split(W.NEIGHBORS.stop).map(norm)]);
  const put = (map, key, hit) => {
    const list = map.get(key);
    if (!list) return void map.set(key, [hit]);
    const old = list.find(h => h.it === hit.it && h.pl === hit.pl && h.form === hit.form);
    if (!old) return void list.push(hit);
    old.cases += hit.at;
    if (hit.sure) old.sure = true;
  };
  const add = (raw, data) => {
    const e = entry(raw),
      d = decline(raw),
      word = full(e),
      it = {
        id: lex.length,
        word,
        many: d.many,
        gender:
          e.fixed && (['who', 'foe', 'name'].includes(data.role) || word === 'кофе')
            ? 'm'
            : e.fixed && data.role === 'genre' && word.includes(' ')
              ? null
              : d.gender,
        adj: e.adj,
        fixed: e.fixed,
        mass: mass.has(norm(word)),
        lead: e.tail ? e.word : null,
        ...data,
      };
    lex.push(it);
    (/^\p{Lu}/u.test(word) && data.role !== 'name' ? [d.sg] : [d.sg, d.pl]).forEach((num, pl) =>
      num.forEach((list, at) =>
        list.forEach((f, k) => {
          const hit = { it, pl: !!pl, at, cases: `${at}`, base: at === 0, sure: k < (list.sure ?? 1) },
            parts = f.split(' ');
          if (parts.length > 1) put(phrases, parts[0], { ...hit, rest: parts.slice(1), form: f });
          else put(forms, f, hit);
          if (parts.length === 1 && f.length > 4 && hit.sure && data.role !== 'name') {
            const s = sound(f),
              old = sounds.get(s);
            if (!old) sounds.set(s, [f]);
            else if (!old.includes(f)) old.push(f);
          }
        })
      )
    );
  };
  for (const [role, hint, list] of W.NOUNS) for (const w of split(list)) add(w, { role, hints: hint ? hint.split(' ') : [] });
  for (const [kind, list] of W.PLACES) for (const w of split(list)) add(w, { role: 'place', place: kind, hints: [] });
  for (const [game, list] of W.GENRES) for (const w of split(list)) add(w, { role: 'genre', game, hints: [] });
  for (const w of split(W.NAMES)) add(w, { role: 'name', hints: [] });
  const hint = new Map(Object.entries(W.HINTS).map(([w, h]) => [norm(w), h.split(' ')]));
  for (const it of lex) if (hint.has(norm(it.word))) it.hints = [...it.hints, ...hint.get(norm(it.word))];
  const nudge = new Map();
  for (const [game, list] of Object.entries(W.NUDGE)) for (const w of split(list)) nudge.set(norm(w), [...(nudge.get(norm(w)) ?? []), game]);
  for (const it of lex) it.nudge = nudge.get(norm(it.word)) ?? [];
  // Корни глаголов лежат по первым двум буквам
  const roots = new Map();
  for (const [game, list] of Object.entries(W.DEEDS))
    for (const r of split(list)) {
      const m = /^=?(.*?)(\d?)$/.exec(norm(r)),
        key = m[1].slice(0, 2);
      if (!roots.has(key)) roots.set(key, []);
      roots.get(key).push({ root: m[1], game, exact: r[0] === '=', w: m[2] ? +m[2] * 0.34 : 1 });
    }
  // Какие тройки букв и в скольких словах встречаются
  const grams = new Map(),
    last = new Map();
  for (const [f, hits] of forms) {
    const s = `^${f}$`;
    for (let i = 0; i + 3 <= s.length; i++) {
      const g = s.slice(i, i + 3);
      if (last.get(g) === hits[0].it) continue;
      last.set(g, hits[0].it);
      grams.set(g, (grams.get(g) ?? 0) + 1);
    }
  }
  const kin = new Map();
  for (const [game, list] of Object.entries(W.NEIGHBORS)) if (GAMES.includes(game)) for (const r of split(list)) kin.set(norm(r), game);
  const pairs = (s, key = norm) =>
      new Map(
        split(s).map(x => {
          const i = x.indexOf(':');
          return [key(x.slice(0, i)), norm(x.slice(i + 1).replaceAll('_', ' '))];
        })
      ),
    bare = w => w.replace(/\ufe0f/g, '');
  const moods = Object.entries(W.MOODS).flatMap(([mood, list]) =>
    split(list).map(x => (x[0] === '=' ? { mood, word: norm(x.slice(1)) } : { mood, root: norm(x) }))
  );
  return (INDEX = {
    lex,
    forms,
    phrases,
    sounds,
    stop,
    roots,
    kin,
    grams,
    adjs: new Set(W.ADJS.map(norm)),
    manner: new Set(split(W.MANNER).map(norm)),
    neighbors: pairs(W.NEIGHBORS.words),
    moods,
    rare: new Map(W.PREFER.map(([often, seldom]) => [seldom, often])),
    hush: new Set([...stop].filter(w => w.length > 3).map(sound)),
    english: pairs(W.ENGLISH, s => s.toLowerCase()),
    englishDeed: new Map(Object.entries(W.ENGLISH_DEEDS).flatMap(([g, l]) => split(l).map(w => [w, g]))),
    englishStop: new Set(split(W.ENGLISH_STOP)),
    emoji: pairs(W.EMOJI, bare),
    emojiDeed: new Map(Object.entries(W.EMOJI_DEEDS).flatMap(([g, l]) => split(l).map(w => [bare(w), g]))),
  });
}

/* ---------- глаголы ---------- */
const BEFORE = split('по за на вы про при пере под подо с со из ис раз рас от ото до у о об обо в во вз вс не недо воз вос');
BEFORE.unshift('');
const NOT_DEED = new Set(
  split(
    'естественно полетать получает получилось получился понятно поняла помню решетка решетки стоимость стоит голова головой головы голове голову головами домой должно бритва бритвы вариант варианты заводной завод завтра готово готова готов готовы кончается кончился кончились кончилось остальные последний смелый смело лежачий'
  )
);
function deed(w) {
  const { roots, kin } = index();
  if (NOT_DEED.has(w) || (w.length < 3 && w !== 'ел' && w !== 'ем')) return null;
  for (const [r, game] of kin) if (r.length > 3 && w.startsWith(r)) return { game, games: { [game]: 1 }, root: r };
  let best = null;
  for (const pre of BEFORE) {
    if (!w.startsWith(pre)) continue;
    const rest = w.slice(pre.length);
    for (const r of roots.get(rest.slice(0, 2)) ?? []) {
      if (r.exact ? rest !== r.root : !rest.startsWith(r.root)) continue;
      const len = r.root.length,
        tail = rest.length - len;
      if (tail > (len > 4 ? 9 : len === 4 ? 6 : 3) || (len < 4 && pre.length > 2)) continue;
      const rank = len * 2 - pre.length;
      if (!best || rank > best.rank) best = { rank, root: pre + r.root, games: { [r.game]: r.w } };
      else if (rank === best.rank && best.root === pre + r.root) best.games[r.game] = Math.max(best.games[r.game] ?? 0, r.w);
    }
  }
  if (best) best.game = Object.entries(best.games).sort((a, b) => b[1] - a[1])[0][0];
  return best;
}
// «Поющие» → «поют», «сбежавший» → «сбежал»: причастие знает то же, что глагол
const doer = n => {
  const m = /^(.*)([аяую])щ(ий|ая|ее|ие|его|ему|им|ем|ей|ую|их|ими)(ся)?$/.exec(n) ?? /^(.*[аеиоуыя])вш(ий|ая|ее|ие|его|ему|им|ем|ей|ую|их|ими)(ся)?$/.exec(n);
  return m ? deed(m.length === 5 ? m[1] + m[2] + 'т' : m[1] + 'л') : null;
};
// «Дерёмся», «дружу», «орут»: личная форма знает то же, что «дерётся», «дружит», «орёт»
const person = n => {
  const m = /^(.+?)(ем|им|ешь|ишь|ете|ите|у|ю|ут|ют|ат|ят)(ся|сь)?$/.exec(n);
  if (!m) return null;
  for (const end of /^[еи]/.test(m[2]) ? [m[2][0] + 'т'] : ['ет', 'ит']) {
    const d = deed(m[1] + end + (m[3] ? 'ся' : ''));
    if (d) return d;
  }
  return null;
};
const VERBISH =
    /(шли|[зс]ли|[аяуе]ю|ешь|ишь|ать|ять|еть|ить|оть|уть|ыть|сть|зть|чь|ти|ться|тся|ешь|ишь|ет|ют|ут|ит|ают|яют|уют|аем|яем|уем|ете|ите|ал|ала|али|ало|ял|яла|яли|ил|ила|или|ило|ел|ела|ели|ело|ул|ула|ули|йте)$/,
  VERB = { test: w => VERBISH.test(w.replace(/(ся|сь)$/, '')) || /(ться|тся|лся|лась|лись|лось|йся|мся|шься|тесь|[а-я]{2}[ую]сь)$/.test(w) };
const NOUNISH = /(ость|ости|ести|тель|ник|ница|щик|чик|ция|ение|ание|ство|изм|ист|ек|ок|ка|ки)$/;

/* ---------- опечатки ---------- */
const ROWS = ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю'],
  NEXT = {};
ROWS.forEach((row, y) =>
  [...row].forEach((c, x) => {
    NEXT[c] = [row[x - 1], row[x + 1], ...[y - 1, y + 1].flatMap(v => (ROWS[v] ? [ROWS[v][x + (v < y ? 0 : -1)], ROWS[v][x + (v < y ? 1 : 0)]] : []))].filter(
      Boolean
    );
  })
);
const ABC = 'ьеоаинтсрвлкмдпуяыбзгчйхжшюцщэфъ',
  TWIN = ['ое', 'оа', 'еи', 'бп', 'дт', 'гк', 'гх', 'кх', 'жш', 'зс', 'вф', 'шщ', 'чщ', 'цс', 'ыи', 'ую', 'ая'],
  pairs2 = c => TWIN.filter(t => t.includes(c)).map(t => t.replace(c, ''));
// Как слышится: «сабака», «медветь». Соседняя клавиша: «рвба». Пропущенная, лишняя или переставленная буква: «пингивн»
// На слух путают «о» с «а», «е» с «и» и «я», «ы» с «и» после «ж», «ш», «ц» и «р». А «прыжок» с «пряжкой» не спутать
const alike = (a, b) => {
  const [x, y] = [a, b].map(s => [...s].flatMap((v, i) => (/[аеиоуыэюяіїє]/.test(v) ? [[s[i - 1] ?? '', v]] : []))); // гласные и что перед ними
  if (x.length !== y.length) return false;
  return x.every(([hard, v], i) => {
    const [firm, w] = y[i];
    return v === w || (v !== 'ы' && w !== 'ы') || (/[жшцр]/.test(hard) && /[жшцр]/.test(firm) && /[иы]/.test(v + w) && !/[яеэ]/.test(v + w));
  });
};
// Опечатка обычно даёт сочетание букв, какого в словах не бывает: «звркало», «собкаа». А «настройки» и «заезд» слова как слова, просто незнакомые: не трогаем
const likely = n => {
  const { grams } = index(),
    s = `^${n}$`;
  for (let i = 0; i + 3 <= s.length; i++) if ((grams.get(s.slice(i, i + 3)) ?? 0) < 2) return false;
  return true;
};
function typo(n) {
  const { forms, sounds } = index(),
    ok = f => forms.get(f)?.some(h => h.sure && h.it.role !== 'name'),
    at = (i, c, cut = 1) => n.slice(0, i) + c + n.slice(i + cut);
  const same = n.length > 4 ? sounds.get(sound(n))?.filter(f => vowels(f) === vowels(n) && Math.abs(f.length - n.length) < 3 && alike(n, f)) : null;
  // «Пасажиры» это «пассажиры», а не «пассажира»: из похожих берём самое похожее, и конец слова важнее середины
  if (same?.length)
    return same.map((f, k) => ({ f, d: (f.at(-1) === n.at(-1) ? 0 : 3) + Math.abs(f.length - n.length) + k * 0.01 })).sort((a, b) => a.d - b.d)[0].f;
  if (likely(n)) return null;
  if (n.length > 5) for (let i = 1; i < n.length; i++) for (const c of [...(NEXT[n[i]] ?? []), ...pairs2(n[i])]) if (ok(at(i, c))) return at(i, c);
  if (n.length > 6) {
    for (let i = 1; i < n.length; i++) {
      if (ok(at(i, ''))) return at(i, '');
      if (i + 1 < n.length && ok(at(i, n[i + 1] + n[i], 2))) return at(i, n[i + 1] + n[i], 2);
    }
    for (const c of ABC) for (let i = n.length; i > 0; i--) if (ok(at(i, c, 0))) return at(i, c, 0);
  }
  return null;
}
// То же для глаголов: «спосала», «угодай»
const slip = n => {
  if (n.length < 5) return null;
  for (let i = 0; i < n.length; i++)
    for (const [a, b] of ['оа', 'ао', 'еи', 'ие', 'дт', 'тд', 'зс', 'сз'])
      if (n[i] === a) {
        const d = deed(n.slice(0, i) + b + n.slice(i + 1));
        if (d && d.root.length > 4) return d;
      }
  return null;
};

/* ---------- текст до разбора ---------- */
const KEYS = Object.fromEntries([..."qwertyuiop[]asdfghjkl;'zxcvbnm,.`"].map((c, i) => [c, [...'йцукенгшщзхъфывапролджэячсмитьбюё'][i]]));
const BACK = Object.fromEntries(Object.entries(KEYS).map(([en, ru]) => [ru, en]));
const TRANSLIT = split(
  "tsya:тся shch:щ sch:щ zh:ж kh:х ts:ц ch:ч sh:ш yu:ю ya:я yo:ё ye:е ju:ю ja:я jo:ё ia:ия iu:ию a:а b:б v:в g:г d:д e:е z:з i:и j:й k:к l:л m:м n:н o:о p:п r:р s:с t:т u:у f:ф h:х c:к y:ы w:в x:кс q:к ':ь"
).map(x => x.split(':'));
const swapKeys = s =>
  [...s]
    .map(c => {
      const r = KEYS[c.toLowerCase()];
      return r ? (c === c.toLowerCase() ? r : r.toUpperCase()) : c;
    })
    .join('');
const translit = s =>
  s
    .replace(/(?<=[a-z])6(?=[a-z])/gi, 'sh')
    .replace(/(?<=^|[a-z]|\s)4(?=[a-z])/gi, 'ch')
    .replace(/[a-z']+/gi, w => {
      let out = '',
        rest = w;
      while (rest) {
        const [from, to] = TRANSLIT.find(([k]) => rest.toLowerCase().startsWith(k)) ?? [rest[0], rest[0]];
        out += rest[0] === rest[0].toLowerCase() ? to : cap(to);
        rest = rest.slice(from.length);
      }
      return out;
    })
    .replace(/(?<=[аеиоуыэюя])ы(?=\s|$|[.,!?])/gi, 'й');
const known = w => {
  const { forms, stop } = index(),
    n = norm(w);
  return stop.has(n) || forms.has(n) || !!deed(n);
};
const share = s => {
  const list = s.match(/[а-яё-]+/gi) ?? [];
  return list.length ? list.filter(known).length / list.length : 0;
};
const GLUE = 14,
  LETTER = 'аивксуоя';
// «мырыцаринаослах» → «мы рыцари на ослах»: режем слипшееся на знакомые слова, длинное ценнее.
// Если большая часть букв ушла в обрывки, это просто длинное слово: «железнодорожного» не трогаем
function unglue(w) {
  const { forms, stop } = index(),
    n = norm(w),
    cost = [0],
    from = [0];
  if (forms.has(n) || deed(n)?.root.length > 5) return w;
  for (let i = 1; i <= n.length; i++) {
    cost[i] = cost[i - 1] - 4;
    from[i] = i - 1;
    for (let len = 1; len <= Math.min(14, i); len++) {
      const part = n.slice(i - len, i),
        noun = len === 1 ? LETTER.includes(part) : stop.has(part) || (len > 2 && forms.has(part)),
        verb = !noun && len > 3 && (VERB.test(part) || /[ая]т$/.test(part)) && !!deed(part);
      if (!noun && !verb) continue;
      const c = cost[i - len] + (len === 1 ? -6 : len * len * (verb ? 0.35 : 0.5));
      if (c > cost[i]) {
        cost[i] = c;
        from[i] = i - len;
      }
    }
  }
  const out = [];
  let bad = 0;
  for (let i = n.length; i > 0; i = from[i]) {
    out.unshift(w.slice(from[i], i));
    if (i - from[i] === 1 && !LETTER.includes(n[from[i]])) bad++;
  }
  const solid = out.reduce((sum, x) => sum + (x.length > 3 ? x.length : 0), 0);
  return bad > (n.length > 20 ? n.length * 0.1 : 0) || out.length < 3 || solid < n.length * 0.55 ? w : out.join(' ');
}
const SIGNS = [
  [/\s*восклицательный знак/gi, '!'],
  [/\s*вопросительный знак/gi, '?'],
  [/\s*двоеточие/gi, ':'],
  [/\s*многоточие/gi, '…'],
  [/\s*(новая|новой) (строка|строки|строчка)/gi, '.'],
  [/\s*запятая/gi, ','],
  [/\s*точка/gi, '.'],
];
export function prepare(raw) {
  let s = String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300\u0301]/g, '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ')
    .replace(/[\u00ad\u200b\u200e\u200f\u202a-\u202e\u2060\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 400);
  const latin = (s.match(/[a-z]/gi) ?? []).length,
    russian = (s.match(/[а-яёіїєґў]/gi) ?? []).length;
  if (latin > 5 && latin > russian * 2) {
    const { english, englishStop, englishDeed } = index(),
      words = s.toLowerCase().match(/[a-z']+/g) ?? [],
      eng = words.filter(w => english.has(w) || englishStop.has(w) || englishDeed.has(w)).length / words.length;
    if (eng < 0.4) {
      const keys = swapKeys(s),
        letters = translit(s),
        a = share(keys),
        b = share(letters);
      if (Math.max(a, b) > 0.45) s = a > b ? keys : letters;
    }
  }
  // «[jxe cnhjbnm ,fiy», «ьштускфае»: часть набрали не в той раскладке
  if (latin && russian)
    s = s.replace(/\S*[a-z]\S*/gi, word => {
      const { english, englishStop } = index(),
        ru = swapKeys(word),
        core = ru.replace(/^[^а-яё]+|[^а-яё]+$/gi, '');
      return core.length > 2 && !english.has(word.toLowerCase()) && !englishStop.has(word.toLowerCase()) && known(core) ? ru : word;
    });
  s = s.replace(/[а-яё]{5,}/gi, word => {
    const back = [...word.toLowerCase()].map(x => BACK[x] ?? x).join('');
    return !known(word) && /^[a-z]+$/.test(back) && (index().english.has(back) || index().forms.has(back)) ? back : word;
  });
  // Надиктованные знаки: «игра такая двоеточие», но одинокая «точка на карте» остаётся
  if (SIGNS.reduce((n, [re]) => n + (s.match(re) ?? []).length, 0) > 2) for (const [re, to] of SIGNS) s = s.replace(re, to);
  s = s.replace(/[а-яё]+/gi, w => (w.length > GLUE ? unglue(w) : w));
  return clean(s).text;
}

/* ---------- разбор одного рассказа ---------- */
const GENERIC = new Set(
  split(
    'друг подруга человек люди ребенок ребята дети день время год дело команда место конец начало число сторона рука раз работа город дом мама папа час жизнь минута история сцена вещь толпа народ слово номер буква правда мир группа страна товар ум вход выход цена победа герой злодей враг противник соперник монстр жилец житель сон'
  ).map(norm)
);
const DREAD = /^(бо(ю|им|ит|иш|ят|ял)[а-я]*|испуга[а-я]+)(ся|сь)$/;
const HATE = /^(ненавиж|бес[яи]т|достал|надоел|задолбал|замучил|закукарек)/;
const KIN = /^(друз|подруг|внук|внуч|дет|родител|сосед|гост|враг|слуг|помощник|родн|брать|сёстр|сестр)/;
const LINK = /^(чуж|сво|мо|тво|наш|ваш|эт|одн|друг|сам|как|всяк|кажд|люб|котор)(ой|ей|ую|ю|ого|его|ому|ему|им|ым|их|ых|ими|ыми|ом|ём|ем|у)$/;
const MANY = /([уюая]т|ли)(ся|сь)?$/;
const INFINITIVE = /(ть|ти|чь)(ся|сь)?$/;
const WHO = new Set(split('я мы ты вы он она оно они кто')),
  HERE = new Set(split('в во на из с со под подо над за у около возле через по внутри к ко до от')),
  GEN = new Set(
    split(
      'посреди посередине вдоль напротив вблизи ради позади впереди вместо насчёт сзади снаружи изнутри поперёк насчет поперек без из от до у для около против с со возле вокруг кроме после среди из-под из-за нет нету мимо внутри много мало сколько несколько'
    )
  ),
  LOCAL = new Set(['в', 'во', 'на', 'по', 'о', 'при']),
  FEAR = new Set(['против', 'от']),
  COUNT = new Set(split('два две три четыре оба обе 2 3 4')),
  NAY = new Set(
    split('без не кроме никаких никакой никакого надоел надоела надоело надоели достали достал задолбали замучили закукарекали бесят бесит ненавижу хватит')
  ),
  THOSE = new Set(split('мой моя мои моих наш наша наши наших ваш ваша ваши ваших твой твоя твои твоих этот эта эти эту этих все всех всякие всяких')),
  WISH = new Set(split('хочу хотим хочется надо нужно нужен нужна нужны люблю любим будет давай давайте'));
const ASK = /^(хо[тч]|буд(у|е)|надо|нужно|можно|нельзя|дава[йт]|пора|уме(е|ю)|люб(и|лю)|нача|стал|реши|уч(ит|ат|им)ся|помога|собира|пошл|пойд|поех|чтоб)/;
const NOT_ADJ = new Set(
  split(
    'домой долой порой зимой весной собой тобой мной толпой ногой рукой рекой горой игрой водой едой бедой стой герой змей злодей музей копей скорей быстрей сильней умней веселей поскорей добрей хитрей живей одной другой какой такой самой всей этой той моей твоей своей нашей вашей чужой всем этим тем моим твоим своим нашим вашим чем совсем затем зачем никем ничем прием объем подъем заем водоем едим летим сидим спим хотим кричим бежим лежим держим смотрим горим идем поем поедем пойдем найдем будем знаем делаем играем живем можем ждем берем его него моего твоего своего всего сего чего ничего кого никого того этого нашего вашего одного самого ему нему кому тому этому всему моему твоему потому почему поэтому ихний свой твой мой какие такие всякие другие многие некоторые остальные последние первый второй третий четвертый пятый шестой седьмой восьмой девятый десятый все еще уже тоже далее ниже выше ближе хуже лучше больше меньше старше'
  ).map(norm)
);
// Кто гонится за нами или нападает на нас, тот и враг, даже если это ипотека. А «кот гонится за мышкой» это сам герой
// Сокращения пишем как положено, даже если набрали маленькими
const LOUD = new Set(
  split('гта рпг мкс нло бмв зп тц азс кфс мфц чгк cs пдд фсб дк мгу вднх рф днд кс фбр цру дтп чм ссср тв мчс гаи егэ огэ ммо фпс хп снт жкх gta rpg pubg')
);
const PURSUE = /^(по|до)?гон(ит|ят|ял)|^гна(л|в)|^преслед|^напа(л|д)|^атак(у|о)|^охот(ит|ят|ил)|^похи(т|щ)/,
  PREY = new Set(split('мной нами ним ней ними тобой вами нас меня его ее их него нее них мне нам')),
  US = /(^|[^а-яё])(я|мы|меня|мной|мне|нас|нами|нам)(?![а-яё])/i;
const EMO = /\p{Extended_Pictographic}(?:\ufe0f|\u200d\p{Extended_Pictographic}|\p{Emoji_Modifier})*/u,
  TOKEN = new RegExp(`${EMO.source}|[\\p{L}\\p{M}\\d]+(?:['’\\-][\\p{L}\\p{M}\\d]+)*`, 'gu');
const BASE = { who: 5, foe: 5, name: 4.7, item: 4, unknown: 3.7, genre: 3.6, place: 3.2, deed: 3, idea: 2.6, adj: 1.3, other: 0.8 };

// Прилагательное выдаёт род и число своего слова: «злой ведьмы» это одна ведьма, «злого повара» один повар, «злые повара» много
const AGREE = [
  [/(ую|юю|ая|яя|ою|ею)$/, 'f'],
  [/(ой|ей)$/, 'fm'],
  [/(ого|его|ому|ему|ом|ем)$/, 'mn'],
  [/(ый|ий)$/, 'm'],
  [/(ое|ее)$/, 'n'],
  [/(ые|ие|ых|их|ыми|ими)$/, 'p'],
];
const agree = (adj, gender, base) => {
  const fits = AGREE.find(([end]) => end.test(adj))?.[1];
  if (!fits || !gender) return 0;
  return fits === 'fm' ? (gender === 'f' || (gender === 'm' && base) ? 1 : -1) : fits.includes(gender) ? 1 : -1;
};
// Согласуется ли прилагательное с существительным: «злого волка» да, «вожатый отряда» и «герой мультика» нет. Дальше окончание, род, падежи
const SUITS = [
    [/(ый|ий|ой)$/, 'm', '0'],
    [/(ая|яя)$/, 'f', '0'],
    [/(ое|ее)$/, 'n', '0'],
    [/(ые|ие)$/, 'p', '0'],
    [/(ой|ей|ою|ею)$/, 'f', '1245'],
    [/(ую|юю)$/, 'f', '3'],
    [/(ого|его)$/, 'mn', '13'],
    [/(ому|ему)$/, 'mn', '2'],
    [/(ым|им)$/, 'mn', '4'],
    [/(ым|им)$/, 'p', '2'],
    [/(ом|ем)$/, 'mn', '5'],
    [/(ых|их)$/, 'p', '135'],
    [/(ыми|ими)$/, 'p', '4'],
  ],
  suits = (adj, sex, at) =>
    !!sex && (!!beast(adj) || SUITS.some(([end, who, cases]) => who.includes(sex) && [...`${at}`].some(k => cases.includes(k)) && end.test(adj)));
// Так кончаются и существительные: «с ланцетом», «гобой», «сценарий», «безумие». Незнакомому такому слову верим, только если рядом есть подходящее или суффикс не оставляет сомнений
const VAGUE = /([ое]м|[ое][йю]|[^жшчщ]ему|[^гкхжшщ]и[йе]|[^гкхжшчщ]и[мх])$/,
  STRONG = /(тельн|альн|ельн|ольн|ическ|ованн|[аяую]щ|ейш|айш|оват)(ом|ем|ой|ей|ою|ею|ий|ие|им|их)$|[ео]ньк(ом|ий|ие|им|их)$/;
// «Без щеночка»: отрезать «а» нельзя, выйдет «щеночк»
const CLUSTER = /([бвгджзкмнпрстфхчшщь]к|[бвгдзклмнпрстчйь]ц|[бвгдзмпрстфхчшь]л|[бгджзклпстфхцчшь]н|[бгджзкпстфхцчшь]м|[бвгдзкпстфхь]р|[стдзь]в|йск)$/;
const PLAIN_END = { m: /(ый|ий|ой)$/i, f: /(ая|яя|ья)$/i, n: /(ое|ее|ье)$/i, p: /(ые|ие|ьи)$/i };

// «Кот против ёлки», «на скорость», «кто дольше»: слова служебные, а смысл понятен
const SAYS = [
  [/(^|[^а-яё])(против|vs)([^а-яё]|$)|🆚/i, { boss: 1.6, vote: 0.7 }],
  [/выигра|проигра|обыгра|победит|продул/i, { race: 0.6, boss: 0.5 }],
  [/тихо|тихонько|молча|на цыпочках/i, { greedy: 0.8, grab: 0.5 }],
  [/на скорость|наперегонки|на перегонки|быстро[ -]быстро|кто (быстрее|скорее|первый|первым|вперёд|раньше)/i, { race: 1.5, grab: 0.5 }],
  [/кто (дольше|последний|терпеливее)|дольше всех|не (двига|шевел)/i, { greedy: 1.5 }],
  [/кто (громче|веселее|смешнее)|громче всех|хором/i, { karaoke: 1.2 }],
  [/кто (выше|дальше) |выше всех|не (упасть|упади|упасти|наступ)/i, { jump: 1.2 }],
  [/кто (это|врёт|врет|врал|угада|догада|умнее|лишний|убийца|предатель|виноват)|(один|кто-то|кто то) из (нас|них)/i, { quiz: 0.8, vote: 0.8 }],
  [/(^|[^а-яё])в (дурака|карты|козла|пьяницу)([^а-яё]|$)/i, { greedy: 1.2, grab: 0.6 }],
  [/кто кого|один на один|стенка на стенку|команда на команду|двое на двое|\d на \d|все против/i, { boss: 1.2 }],
];

// Что бы человек ни написал, партия будет: рассказ, на котором разбор споткнулся, считаем пустым и пишем об этом в журнал
export function read(raw) {
  try {
    return parse(raw);
  } catch (e) {
    console.error('Рассказ не разобран:', e);
    return { text: '', tokens: [], words: [], games: {}, moods: {}, not: [] };
  }
}
function parse(raw) {
  const ix = index(),
    text = prepare(raw),
    tokens = [],
    said = new Set(),
    refused = new Set(),
    games = {},
    moods = {},
    vote = (o, k, w) => {
      o[k] = (o[k] ?? 0) + w;
    };
  for (const m of text.matchAll(TOKEN)) tokens.push({ raw: m[0], n: norm(m[0]), at: m.index, to: m.index + m[0].length, kind: null });
  // «Без драк», «никаких песен и танцев», «не хочу викторину»: слово есть, а просят обойтись без него
  const no = i => {
      let j = i - 1;
      while (tokens[j] && (tokens[j].kind === 'adj' || THOSE.has(tokens[j].n)) && !NAY.has(tokens[j].n)) j--;
      const a = tokens[j],
        b = tokens[j - 1];
      if (!a || (a.n === 'не' && j < i - 1)) return false; // «не злой волк, а добрый»: волк остаётся
      return NAY.has(a.n) ? a.n : /^(и|или|ни)$/.test(a.n) && b?.no && same(b, tokens[i]) ? b.no : b?.n === 'не' && WISH.has(a.n);
    },
    // «Без воды и света»: союз продолжает отказ. «Без воды и верблюд нас бросил»: уже нет
    same = (a, b) => {
      const cases = t => (ix.forms.get(t.n) ?? []).filter(h => h.it === t.it && h.pl === !!t.plural).flatMap(h => [...h.cases]);
      return a.it && b.it ? cases(a).some(x => cases(b).includes(x)) : !a.it && !b.it && INFINITIVE.test(a.n) && INFINITIVE.test(b.n);
    },
    refuse = game => {
      if (game) refused.add(game);
    },
    start = i => i === 0 || /[.!?…]/.test(text.slice(tokens[i - 1].to, tokens[i].at)),
    capital = t => /^\p{Lu}\p{Ll}/u.test(t.raw),
    low = t => cap(t.raw.toLowerCase());
  const pick = (all, i, t) => {
    const hits = all.length > 1 ? all.filter(h => h.base || !all.some(x => x.it.word === ix.rare.get(h.it.word))) : all;
    if (!hits.length) return all[0];
    // «По крышам города», «король леса»: второе слово подряд скорее «чего?», чем «города» во множественном
    let j = i - 1;
    while (tokens[j]?.kind === 'adj' || LINK.test(tokens[j]?.n ?? '')) j--;
    const last = tokens[j],
      prev = last?.n,
      gen = GEN.has(prev) || COUNT.has(prev) || (last && j === i - 1 && last.kind !== 'verb' && /(ани|ени|яни|ств)[еояю]$/.test(prev)),
      whose = j === i - 1 && last?.kind === 'noun' && !/[^\s]/.test(text.slice(last.to, t.at)),
      adj = j < i - 1 && !/[^\s]/.test(text.slice(tokens[i - 1].to, t.at)) ? tokens[i - 1].n : null,
      next = tokens[i + 1]?.n ?? '',
      many = MANY.test(next) || [1, 2, 3].some(d => MANY.test(tokens[i - d]?.n ?? '') && !ix.forms.has(tokens[i - d].n)), // рядом глагол во множественном: «едят сыр мыши»
      owner = whose && !many && next !== 'и' && !LOCAL.has(tokens[j - 1]?.n) && (!last.plural || KIN.test(last.n)); // «туфля воспитательницы», «друзья бабушки», но не «в лесу ведьмы»
    return hits
      .map(h => ({
        h,
        s:
          (adj ? 3 * agree(adj, h.pl ? 'p' : h.it.gender, h.base) : 0) +
          RANK[h.it.role] +
          (h.base ? (h.pl ? 1.6 : 2) : 0) +
          (h.sure ? 0.6 : 0) +
          (h.it.role === 'name' ? (capital(t) && !start(i) ? 4 : capital(t) ? 1 : -1.5) : 0) +
          (!h.pl && h.at === 1
            ? gen
              ? 2.6
              : whose && (h.it.role === 'place' || (h.it.role === 'idea' && !MANY.test(next)))
                ? 1.9
                : owner && ['who', 'foe'].includes(h.it.role)
                  ? 1.9
                  : 0
            : 0) +
          (h.pl &&
          gen &&
          h.cases.includes('1') &&
          !h.base &&
          h.it.role !== 'name' &&
          !(/^со?$/.test(prev) && hits.some(x => !x.pl && x.sure && x.cases.includes('4')))
            ? 2.6
            : 0) + // «матрас от чаек»: чайки, а не чаёк. Но «с няней» одна няня
          (!h.pl &&
          !h.base &&
          !adj &&
          !many &&
          h.it.gender === 'm' &&
          ['who', 'foe'].includes(h.it.role) &&
          h.cases.includes('1') &&
          !hits.some(x => x.base && !x.pl)
            ? 1.9
            : 0) + // «вижу директора»: он один
          (LOCAL.has(prev) && h.it.role === 'place' && h.cases.includes('5') ? 2 : 0) + // «на горе»: гора, а не горе
          (LOCAL.has(prev) && h.base && !h.it.fixed && ['who', 'foe'].includes(h.it.role) ? -2 : 0) + // «в баре»: бар, а не баре
          (h.pl && h.base && LOCAL.has(prev) && h.it.gender === 'f' && /ь$/.test(h.it.word) ? -1.7 : 0) + // «на кровати»: кровать одна
          (h.it.role === 'name' && h.pl && !COUNT.has(prev) ? -4 : 0) + // «кроме Лены»: одна Лена
          (COUNT.has(prev) && !h.pl ? 1 : 0) -
          h.it.id * 1e-5,
      }))
      .sort((a, b) => b.s - a.s)[0].h;
  };
  // «С котом-воином», «жар-птицей»: каждую половину возвращаем в именительный. Не узнали хоть одну: остаётся как написано
  const both = (parts, t) => {
    const last = ix.forms.get(parts.at(-1))?.filter(h => h.it.role !== 'name');
    if (!last?.length || parts.length !== 2 || parts[0] === 'пол') return null; // «пол-ракеты»
    const best = pick(last, tokens.indexOf(t), t),
      twin = ix.forms.get(parts[0])?.find(h => h.pl === best.pl && [...h.cases].some(x => best.cases.includes(x)) && h.it.role !== 'name'),
      name = h => (h.pl ? h.it.many : h.it.word).toLowerCase(),
      first = twin ? name(twin) : /[бвгджзклнпрстфцчшщ]$/.test(parts[0]) ? parts[0] : null;
    return first && !name(best).includes('-') ? cap(first + '-' + name(best)) : null;
  };
  const noun = (t, hit, hits) => {
    t.kind = 'noun';
    t.it = hit.it;
    t.play = hits?.find(h => h.it.game)?.it.game ?? hit.it.game;
    t.pl = hit.pl && !hit.it.mass;
    t.plural = hit.pl;
    t.role = hit.it.role;
    t.case = hit.at;
    t.label = LOUD.has(norm(hit.it.word)) ? hit.it.word.toUpperCase() : cap(t.pl ? hit.it.many : hit.it.word);
    t.gender = t.pl ? 'p' : hit.it.gender;
  };
  const near = (i, j) => !!tokens[j] && !/[^\s]/.test(text.slice(tokens[i].to, tokens[j].at));
  // Прилагательное и существительное за ним стоят в одном роде, числе и падеже
  const pairs = (adj, t) =>
    t.counted
      ? /(ых|их|ые|ие|ый|ого)$/.test(adj.as ?? adj.n)
      : !t.it?.fixed && !t.raw.includes(' ') && ix.forms.get(t.n)?.some(h => h.it === t.it)
        ? ix.forms.get(t.n).some(h => h.it === t.it && h.pl === !!t.plural && suits(adj.as ?? adj.n, h.pl ? 'p' : h.it.gender, h.cases))
        : !!t.it?.fixed || suits(adj.as ?? adj.n, t.gender, t.case ?? 0);
  // Незнакомое слово с двусмысленным окончанием: прилагательное оно или нет
  const adjective2 = i => {
    const n = tokens[i].n;
    if (!VAGUE.test(n) || STRONG.test(n) || beast(n)) return true;
    let j = i + 1;
    while (near(j - 1, j) && isAdj(tokens[j].n) && ix.adjs.has(stem(tokens[j].n))) j++;
    if (!near(j - 1, j)) return false;
    const next = tokens[j].n,
      hits = ix.forms.get(next);
    if (hits) return hits.some(h => suits(n, h.pl ? 'p' : h.it.gender, h.cases));
    return !ix.stop.has(next) && !deed(next) && !VERB.test(next) && /[ое]м$/.test(n) && LOCAL.has(tokens[i - 1]?.n);
  };
  const find = word => ix.forms.get(word) ?? ix.phrases.get(word.split(' ')[0])?.filter(h => h.form === word);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.kind) continue;
    if (!/[\p{L}\d]/u.test(t.raw)) {
      // эмодзи
      const e = t.raw.replace(/\ufe0f|\p{Emoji_Modifier}/gu, ''),
        word = ix.emoji.get(e) ?? ix.emoji.get([...e][0]),
        game = ix.emojiDeed.get(e) ?? ix.emojiDeed.get([...e][0]);
      t.kind = 'emoji';
      if (word) {
        const hits = find(word);
        if (hits?.length) noun(t, pick(hits, i, t));
        else {
          t.kind = 'noun';
          t.role = 'item';
          t.label = cap(word);
        }
        t.emoji = true;
      }
      if (game) {
        t.game = game;
        vote(games, game, 1.2);
      }
      continue;
    }
    // Несколько слов подряд: «баба яга», «железный человек»
    const many = ix.phrases
      .get(t.n)
      ?.filter(h => h.rest.every((w, k) => tokens[i + 1 + k]?.n === w && !/[.,!?]/.test(text.slice(tokens[i + k].to, tokens[i + 1 + k].at))))
      .sort((a, b) => b.rest.length - a.rest.length || b.base - a.base)[0];
    if (many) {
      noun(t, many);
      t.to = tokens[i + many.rest.length].to;
      t.raw = text.slice(t.at, t.to);
      for (let k = 1; k <= many.rest.length; k++) tokens[i + k].kind = 'part';
      continue;
    }
    // «Не знаю», «врём по очереди», «в обнимку»: это не про героев и не про вещи
    if (t.n === 'незнаю' || (/^знае?[юм]$/.test(t.n) && tokens[i - 1]?.n === 'не') || (t.n === 'очереди' && tokens[i - 1]?.n === 'по')) {
      t.kind = 'stop';
      continue;
    }
    // «Бес зомбей»: ребёнок написал «без» как слышит
    if (t.n === 'бес' && !capital(t) && tokens[i + 1] && !VERB.test(tokens[i + 1].n)) {
      t.n = 'без';
      t.kind = 'stop';
      continue;
    }
    if (/^жил[аио]?$/.test(t.n) && /^был[аио]?$/.test(tokens[i + 1]?.n)) {
      t.kind = 'stop';
      continue;
    }
    // «Папа дома», «один дома»: место одно и зовётся «Дом». А «новые дома» и «два дома» дома
    if (
      t.n === 'дома' &&
      !HERE.has(tokens[i - 1]?.n) &&
      !GEN.has(tokens[i - 1]?.n) &&
      !/(ые|ие|ых|их)$/.test(tokens[i - 1]?.n ?? '') &&
      !COUNT.has(tokens[i - 1]?.n) &&
      !(tokens[i - 1]?.kind === 'noun' && !tokens[i - 1].it?.many)
    ) {
      noun(
        t,
        ix.forms.get('дом').find(h => !h.pl && h.base)
      );
      continue;
    }
    // «В дурака» это карты, а не обзывательство
    if (t.n === 'дурака' && tokens[i - 1]?.n === 'в') {
      noun(
        t,
        ix.forms.get('карты').find(h => h.pl && h.base)
      );
      continue;
    }
    // «Хотим есть», «будем печь», «учится петь»: тут это действие, а не печка и не Петя
    const asked = [1, 2].some(d => ASK.test(tokens[i - d]?.n ?? ''));
    const baking = t.n === 'печь' && !!tokens[i + 1] && ix.forms.get(tokens[i + 1].n)?.some(h => h.it.hints.includes('greedy'));
    if ((t.n === 'петь' && !capital(t)) || baking || (asked && ['есть', 'печь', 'петь'].includes(t.n))) {
      t.kind = 'deed';
      t.game = t.n === 'петь' ? 'karaoke' : 'greedy';
      t.label = low(t);
      t.no = no(i);
      if (t.no) refuse(t.game);
      else vote(games, t.game, 1.5);
      continue;
    }
    // «Тёма» с точками над «ё» это имя, а не тема разговора
    const friend = /^тём(а|ы|е|у|ой)$/i.test(t.raw) && ix.forms.get(t.n)?.find(h => h.it.role === 'name');
    if (friend) {
      noun(t, friend);
      continue;
    }
    if (/^\d+$/.test(t.n) || ix.stop.has(t.n)) {
      t.kind = 'stop';
      continue;
    }
    // «Потихоньку», «вприпрыжку»: это не вещь и не герой, даже если таким словом начали рассказ
    if (ix.manner.has(t.n) && (!capital(t) || start(i))) {
      t.kind = 'other';
      t.label = low(t);
      continue;
    }
    if (/^[a-z'’-]+$/i.test(t.raw)) {
      const w = t.raw.toLowerCase(),
        ru = ix.english.get(w),
        g = ix.englishDeed.get(w),
        hits = ix.forms.get(w) ?? (ru && find(ru));
      if (ix.englishStop.has(w)) {
        t.kind = 'stop';
        continue;
      }
      if (hits?.length) {
        noun(t, pick(hits, i, t), hits);
        t.label = t.raw.length < 5 && t.raw === t.raw.toUpperCase() ? t.raw : cap(w);
        t.foreign = true;
      }
      if (g) {
        t.game = g;
        t.kind ??= 'deed';
        vote(games, g, 1.4);
        if (t.kind === 'deed') t.label = cap(w);
      }
      if (!t.kind) {
        t.kind = 'noun';
        t.role = 'unknown';
        t.label = cap(w);
      }
      continue;
    }
    const kin = ix.neighbors.get(t.n);
    if (kin && ix.forms.has(kin) && !ix.forms.has(t.n)) {
      noun(t, pick(ix.forms.get(kin), i, t));
      t.label = low(t);
      t.foreign = true;
      continue;
    }
    const n = t.n;
    // «Слушатель», «хранитель»: корень глагола, а слово про человека
    const agent = /тел(ь|я|ю|ем|ей|ям|ями|ях)$/.test(n);
    const before = tokens[i - 1]?.n,
      framed =
        tokens[i - 1]?.kind === 'adj' ||
        (!n.startsWith('точк') &&
          (['deed', 'verb'].includes(tokens[i - 1]?.kind) || ['на', 'в', 'про', 'под', 'без', 'за', 'через'].includes(before)) &&
          !(n === 'пол' && ix.forms.get(tokens[i + 1]?.n)?.some(h => h.cases.includes('1')))); // «съел пол пиццы»
    let act = agent ? null : deed(n),
      hits =
        (TRAP.has(n) && (PAST.has(n) ? !GEN.has(before) && !/^(сёл|слёз)$/i.test(t.raw) : tokens.length > 2 && !(THING.has(n) && framed))) ||
        (n === 'мыла' && !GEN.has(before) && ['who', 'name', undefined].includes(tokens[i - 1]?.role) && tokens[i - 1]?.kind !== 'adj')
          ? null
          : ix.forms.get(n)?.filter(h => h.it.role !== 'name' || capital(t) || h.base || (!h.pl && !ix.forms.get(n).some(x => x.it.role !== 'name')));
    if (!hits?.length) hits = null; // «ник в игре» это не много Ник
    // «С Пушкиным», «с Ивановым»: фамилия, а не прилагательное
    if (!hits && capital(t) && !start(i) && /[а-яё]{2}(ин|[оеё]в)ым$/.test(t.raw)) {
      t.kind = 'noun';
      t.wild = true;
      t.role = 'name';
      t.label = t.raw.slice(0, -2);
      continue;
    }
    // «Я еду», «я бегу»: после «я» и «мы» это действие, а не еда и бег
    // «В дорогой машине», «тайной комнате»: прилагательное перед словом сильнее дороги и тайны
    const next = tokens[i + 1],
      glued = next && !/[^\s]/.test(text.slice(t.to, next.at)),
      known = !NOT_ADJ.has(n) && isAdj(n) && n.length - stem(n).length > 1 && ix.adjs.has(stem(n));
    if (hits && known && glued && !ix.stop.has(next.n) && !deed(next.n) && !hits.some(h => h.base && !h.it.many?.endsWith('ые'))) hits = null;
    if (hits && act && WHO.has(tokens[i - 1]?.n) && /(у|ю|ем|им|ешь|ишь|ете|ите|ет|ит|ут|ют|ат|ят|л|ла|ло|ли)(ся|сь)?$/.test(n) && !hits.some(h => h.base))
      hits = null;
    if (!hits && n.includes('-')) {
      const parts = n.split('-'),
        all = parts
          .map(p => ix.forms.get(p))
          .filter(Boolean)
          .map(h => pick(h, i, t))
          .sort((a, b) => RANK[b.it.role] - RANK[a.it.role]);
      hits = ix.forms.get(parts.join('')) ?? (all.length ? [all[0]] : null);
      if (hits) {
        noun(t, pick(hits, i, t));
        if (n !== norm(t.label)) t.label = both(parts, t) ?? low(t);
        if (capital(t) && ['в', 'из', 'до'].includes(tokens[i - 1]?.n)) t.role = 'place';
        continue;
      }
    }
    // Глагол и существительное совпали: точная форма слова сильнее корня, но действие тоже учтём
    if (hits) {
      const hit = pick(hits, i, t);
      noun(t, hit, hits);
      if (act && !t.play && act.root.length >= 4) {
        if (no(i)) refuse(act.game);
        else {
          t.hint = act.game;
          vote(games, act.game, 0.6);
        }
      }
      continue;
    }
    // «Бабушкин сарай», «в маминой шубе»: у таких прилагательных свои окончания
    const owner = /^(..+ин)(а|о|ы|у|ой|ого|ому|ым|ом|ых|ыми)?$/.exec(n);
    if (
      owner &&
      owner[1] !== 'ленин' &&
      'ая'.split('').some(v => ix.forms.get(owner[1].slice(0, -2) + v)?.some(h => h.base && !h.pl && ['who', 'foe', 'name'].includes(h.it.role)))
    ) {
      t.kind = 'adj';
      t.own = t.raw.toLowerCase().slice(0, owner[1].length);
      t.as = owner[1] + ({ а: 'ая', о: 'ое', ы: 'ые', у: 'ую' }[owner[2]] ?? owner[2] ?? 'ый');
      t.label = low(t);
      continue;
    }
    if ((TRAP.has(n) && !act) || (n.length > 3 && !act && ix.hush.has(sound(n)))) {
      t.kind = 'stop';
      continue;
    }
    const action =
      (VERB.test(n) && !NOUNISH.test(n) && !(capital(t) && !start(i))) ||
      /([аяуыюе]ем|[вдсзрлмтпб]им|[а-я]{2}ят)$/.test(n) ||
      (WHO.has(before) && /([еиаяую][мтшю]|ешь|ишь|[аяиуеыо]л[аио]?|[чшжл][уи])$/.test(n));
    if (!known && !act && /[а-я]{2}(им|ем|ешь|ишь)(ся)?$/.test(n)) act = person(n); // «клеим» раньше опечатки: это не «клей»
    if (!known && !act && !(capital(t) && !start(i)) && !(action && n.length < 8)) {
      const form = typo(n),
        end = /(ого|его|ому|ему|ыми|ими|ая|яя|ое|ее|ые|ый|ий|ую|юю|ых|ской|ском)$/.exec(n)?.[0];
      if (form && !(VERB.test(n) && n.length < 7) && !(end && !form.endsWith(end))) {
        const hits = ix.forms.get(form).filter(h => h.it.role !== 'name' && h.sure);
        if (hits.length) {
          noun(t, pick(hits, i, t), hits);
          t.mended = true;
          continue;
        }
      }
    }
    // «Мы готовим», «лечим», «дразним»: это действие, хотя окончание как у «синим»
    const mine = /[бвдзлмпрстф]им(ся)?$/.test(n) || (WHO.has(before) && /(ем|им|ешь|ишь|ете|ите|[а-я]{2}[ую])(ся|сь)?$/.test(n));
    if (!act && !agent) act = slip(n);
    if (!act && (action || mine)) act = person(n);
    const like =
      !mine &&
      (known ||
        /([аяую]щ|вш)(ую|(ий|ая|ее|ие|его|ему|им|ем|ей|ую|их|ими)ся)$/.test(n) ||
        (isAdj(t.raw) &&
          !NOT_ADJ.has(n) &&
          adjective2(i) &&
          !(action && !/(к|г|х|н|ч|щ|ш|ж)им$/.test(n) && !(/[ую]ю$/.test(n) && !act && !WHO.has(before))) &&
          !/([аеиоуыя][нтл]|ст|ств)ие$|ием$|[^нжшщчцья]ем$/.test(n)));
    // «Летающая корова», «говорящий кот»: действие выбирает заготовку, а само слово остаётся при корове
    if (like && !known && !act) act = doer(n);
    if (known && like) act = null;
    if (like && /ся$/.test(n)) t.as = n.slice(0, -2); // «светящийся» согласуется как «светящий»
    if (
      act &&
      like &&
      /([аяую]щ|[аяую]ч|[вбгдзкпрст]ш|нн|ем|им|[аеиоуыяр]т)(ий|ый|ая|ее|ое|ие|ые|его|ого|ему|ому|им|ым|ем|ом|ей|ой|ую|их|ых|ими|ыми)(ся)?$/.test(n)
    ) {
      t.kind = 'adj';
      t.hint = act.game;
      t.label = low(t);
      vote(games, act.game, 1);
      continue;
    }
    if (act && !(like && act.root.length < n.length && /(н|ск|ов|ев|ив|ист|чат|[ео]ньк)(ый|ой|ий|ая|ое|ые|их|ых|ым|им|ом|ому|ого|ую|ыми|ими)$/.test(n))) {
      t.kind = 'deed';
      t.game = act.game;
      t.label = low(t);
      // «Не хочу бегать», «только не драться» это отказ, а «кто не прыгает, тот картошка» нет: в такой игре прыгают
      const why = no(i);
      t.no = why !== 'не' ? why : tokens[i - 2]?.n === 'только' && INFINITIVE.test(n);
      if (t.no) {
        refuse(act.game);
        continue;
      }
      const again = said.has(act.root) ? 0.3 : 1;
      said.add(act.root);
      for (const [g, w] of Object.entries(act.games)) vote(games, g, w * again * (tokens[i - 1]?.n === 'не' ? 0.5 : 1.5));
      continue;
    }
    if (like) {
      t.kind = 'adj';
      t.label = low(t);
      continue;
    }
    if (action || mine) {
      t.kind = 'verb';
      t.label = low(t);
      continue;
    }
    if (/^(.)\1+$/.test(n) || ((n.length < 3 || vowels(n) === 0) && !LOUD.has(n))) {
      t.kind = 'odd';
      t.label = low(t);
      continue;
    }
    if (/([нкхвтсл]о|ше|же|че|ски)$/.test(n) && (!capital(t) || (start(i) && ix.adjs.has(n.slice(0, -1))))) {
      t.kind = 'other';
      t.label = low(t);
      continue;
    } // громко, выше, по-пиратски. С большой буквы в начале рассказа только от знакомого прилагательного: «Шевченко» это герой
    // Незнакомое слово берём как написано. С предлогом перед именем собственным это место
    const prev = tokens[i - 1];
    t.kind = 'noun';
    t.wild = true;
    t.label = LOUD.has(n) ? n.toUpperCase() : t.raw === t.raw.toUpperCase() && t.raw.length > 4 ? low(t) : cap(t.raw);
    // Первое слово рассказа телефон сам пишет с большой буквы, поэтому там именем считаем только явную фамилию: «Шевченко», «Ткачук»
    const family = capital(t) && /(енко|чук|швили|адзе)$/.test(n);
    t.role = capital(t) && (!start(i) || family) ? (prev && ['в', 'из', 'на', 'под', 'до'].includes(prev.n) ? 'place' : 'name') : 'unknown';
    const lead = prev?.kind === 'adj' ? tokens[i - 2] : prev;
    t.gen =
      !!lead &&
      ((GEN.has(lead.n) && lead.n !== 'с' && lead.n !== 'со' && /[бвгджзклмнпрстфхцчшщ]а$/.test(n) && 1) ||
        (capital(t) && prev.n === 'в' && /ске$/.test(n) && 1) ||
        (capital(t) && ['с', 'со'].includes(prev.n) && /[бвгджзклмнпрстфхцчшщ]ом$/.test(n) && 2));
    if (/([ая]н|[^г]ен)ием$/.test(n) && !capital(t)) t.gen = 1; // «под подозрением»: это «подозрение»
    if (t.gen && CLUSTER.test(n.slice(0, -t.gen)) && !(capital(t) && /[дт]ра$|[снр]ка$/.test(n))) t.gen = false;
    if (t.gen) t.label = [...t.label].slice(0, -t.gen).join(''); // «против Таноса», «из Урюпинска»: род ясен по предлогу, поэтому отрезаем уверенно
    t.loose =
      !t.gen &&
      !!prev &&
      (HERE.has(prev.n) || ['noun', 'deed', 'verb'].includes(prev.kind)) &&
      !/([бвгджзклмнпрстфхцчшщ]|[бвгджзклмнпрстфхцчшщй][оеё]й)$/.test(n.replace(/([ое]м|[ая]ми?|[ая]х)$/, 'а'));
  }
  tokens.forEach((t, i) => {
    const next = tokens[i + 1];
    // «Учёный кот», «больному зубу»: рядом с существительным в том же падеже это прилагательное. А «вожатый отряда», «герой мультика» сами герои
    if (t.kind === 'noun' && t.it?.adj && next?.kind === 'noun' && next.it && near(i, i + 1) && pairs(t, next)) {
      t.kind = 'adj';
      t.it = null;
    }
  });
  // «Два кота», «три злых волка»: их несколько, поэтому на телевизоре «Коты» и «Злые волки»
  tokens.forEach((t, i) => {
    if (t.kind !== 'noun' || !t.it?.many || t.plural || t.it.mass || t.it.fixed) return;
    let j = i - 1;
    while (tokens[j]?.kind === 'adj' || THOSE.has(tokens[j]?.n)) j--;
    if (!COUNT.has(tokens[j]?.n) || !ix.forms.get(t.n)?.some(h => h.it === t.it && !h.pl && h.cases.includes('1'))) return;
    t.pl = t.counted = true;
    t.label = cap(t.it.many);
    t.gender = 'p';
  });
  tokens.forEach((t, i) => {
    if (t.kind !== 'noun' || !t.it) return;
    t.no = no(i);
    if (t.no && !t.play && HATE.test(t.no)) t.fear = true;
    else if (t.no) return refuse(t.play);
    if (t.play) {
      vote(games, t.play, 3);
      t.game = t.play;
    }
    const alone = (tokens.length < 3 ? 1.8 : 1) * (said.has(t.it) ? 0.3 : 1);
    said.add(t.it);
    t.it.hints.forEach((g, k) => vote(games, g, (g === 'boss' ? 0.5 : k ? 0.5 : 0.9) * alone));
    t.it.nudge.forEach(g => vote(games, g, 0.4 * alone));
  });
  for (const [re, votes] of SAYS) if (re.test(text)) for (const [g, w] of Object.entries(votes)) vote(games, g, w);
  for (const t of tokens)
    for (const m of ix.moods)
      if (m.word ? t.n === m.word : t.n.startsWith(m.root) && m.root.length > 2) {
        vote(moods, m.mood, m.word ? 1.5 : 1);
        break;
      }
  if (/!{2,}/.test(text) || (text.length > 8 && text === text.toUpperCase() && /\p{L}/u.test(text))) vote(moods, 'mad', 0.8);
  if (/\){2,}|:\)|😂|🤣/.test(text)) vote(moods, 'fun', 0.8);

  // Прилагательное ставим в именительный по роду своего слова: «красную шапку» даёт «Красная», «светящегося кота» даёт «Светящийся»
  const inflect = (t, g) => {
    if (t.own) return t.own + { m: '', f: 'а', n: 'о', p: 'ы' }[g];
    const self = /ся$/.test(t.n),
      a = adjective(self ? t.raw.slice(0, -2) : t.raw, g);
    return a && self ? a + 'ся' : a;
  };
  tokens.forEach((t, i) => {
    if (t.kind !== 'adj') return;
    const next = tokens.slice(i + 1, i + 4).find(x => x.kind !== 'adj'),
      mate = next?.kind === 'noun' && pairs(t, next) ? next.gender : null,
      a =
        (!mate && (t.own || /(ый|ий|ая|яя|ое|ее|ые|ие)(ся)?$/.test(t.raw.toLowerCase()))) ||
        (mate && (next.it?.fixed ? /(ый|ий|ой|ая|яя|ое|ее|ые|ие)$/i.test(t.raw) : next.case === 0 && PLAIN_END[mate]?.test(t.raw)))
          ? null
          : inflect(t, mate ?? 'm');
    t.label = cap(a ?? t.raw.toLowerCase());
  });

  tokens.forEach((t, i) => {
    if (!PURSUE.test(t.n)) return;
    // «Гонится за мышкой» или «за нами»? Если добыча не названа, а в рассказе есть «мы», значит, гонятся за нами
    const aim = /гон|гна/.test(t.n) ? 'за' : 'на',
      other = tokens.some((x, k) => x.n === aim && Math.abs(k - i) < 4 && [1, 2].some(d => tokens[k + d]?.kind === 'noun') && !PREY.has(tokens[k + 1]?.n));
    if (![-3, -2, -1, 1, 2, 3].some(d => PREY.has(tokens[i + d]?.n)) && !(US.test(text) && !other)) return;
    const subject = k => {
      const x = tokens[k];
      return x.kind === 'noun' && x.role !== 'place' && (x.case === 0 || (x.wild && !x.loose)) && !WHO.has(tokens[k - 1]?.n) && !HERE.has(tokens[k - 1]?.n);
    };
    // Ищем того, кто гонится, рядом с глаголом: сперва справа, потом слева, но не дальше запятой и союза
    const side = step => {
      for (let k = i + step; tokens[k] && Math.abs(k - i) < 6; k += step) {
        const [a, b] = step > 0 ? [k - 1, k] : [k, k + 1];
        if (/[.,!?;]/.test(text.slice(tokens[a].to, tokens[b].at)) || ['а', 'но'].includes(tokens[k].n) || (tokens[k].n === 'и' && step < 0)) return null;
        if (subject(k)) return tokens[k];
      }
      return null;
    };
    const who = side(1) ?? side(-1);
    if (!who) return;
    who.fear = true;
    const k = tokens.indexOf(who);
    if (tokens[k + 1]?.n === 'и' && tokens[k + 2] && subject(k + 2)) tokens[k + 2].fear = true; // «гонятся гаишник и гуси»
  });

  /* ---------- кто здесь кто ---------- */
  const words = [],
    seen = new Map();
  tokens.forEach((t, i) => {
    if (!t.label || ['part', 'odd', 'stop'].includes(t.kind)) return;
    const prev = tokens[i - 1],
      role = t.kind === 'noun' ? t.role : t.kind === 'deed' ? 'deed' : t.kind === 'adj' ? 'adj' : 'other',
      mine = prev?.n === 'я' || prev?.n === 'мы';
    let s = BASE[role];
    if (GENERIC.has(norm(t.it?.word ?? t.n))) s -= 1.7;
    if (t.kind === 'noun') {
      const object =
        !['who', 'foe', 'name'].includes(t.role) &&
        /([аяиыоуе]л[аи]?|[уюмт])(ся|сь)?$/.test(tokens[i + 1]?.n ?? '') &&
        ['deed', 'verb'].includes(tokens[i + 1].kind); // «мы мангал держим»
      if ((mine || ['типа', 'вы', 'ты'].includes(prev?.n)) && [0, 4, undefined].includes(t.case) && !object) {
        s += mine ? 3 : 1.2;
        t.self = mine;
      }
      const near = prev?.kind === 'adj' ? tokens[i - 2] : prev;
      if (near && (FEAR.has(near.n) || (DREAD.test(near.n) && ix.forms.get(t.n)?.some(h => h.it === t.it && h.cases.includes('1'))))) t.fear = true; // «боится мышей», но не «испугались коты»
      if (t.case === 0) s += 0.5;
      if (t.game) s += 0.2;
    }
    if (t.wild && t.loose) s -= 1;
    if (t.label.length < 3) s -= 1.5;
    s -= (0.7 * t.at) / Math.max(80, text.length);
    const key = t.it ? 'i' + t.it.id : norm(t.label),
      old = seen.get(key);
    if (old) {
      old.score += 0.5;
      old.no &&= !!t.no && !t.fear;
      return;
    }
    // «чёрный кот», «злого волка»: прилагательное ставим в именительный вместе со словом
    let long = t.label;
    if (t.kind === 'noun' && prev?.kind === 'adj' && t.gender && !t.foreign && !t.emoji && near(i - 1, i) && pairs(prev, t)) {
      const a =
        t.case === 0 && !t.mended && (t.it?.fixed ? /(ый|ий|ой|ая|яя|ое|ее|ые|ие)$/i : PLAIN_END[t.gender])?.test(prev.raw)
          ? prev.raw.toLowerCase()
          : inflect(prev, t.gender);
      if (a) long = cap(a) + ' ' + (/^\p{Lu}/u.test(t.it?.word ?? '') ? t.label : t.label.toLowerCase());
    }
    const w = {
      label: t.label,
      long,
      role,
      at: t.at,
      to: t.to,
      score: s,
      it: t.it ?? null,
      pl: !!t.pl,
      gender: t.gender ?? null,
      game: t.game ?? t.hint ?? null,
      self: !!t.self,
      fear: !!t.fear,
      wild: !!t.wild,
      loose: !!t.wild && !!t.loose,
      proper: t.role === 'name' || /^\p{Lu}/u.test(t.it?.word ?? '') || (!!t.wild && t.role === 'place') || /^[\p{Lu}\d]{2,}$/u.test(t.label),
      raw: t.raw,
      no: !!t.no && !t.fear,
    };
    seen.set(key, w);
    words.push(w);
  });
  words.sort((a, b) => b.score - a.score || a.at - b.at);
  // От чего просили избавить, того и на кнопках нет. Но если больше ничего не сказано, хоть одно своё слово человек увидит
  const kept = words.filter(w => !w.no),
    list = kept.some(w => !['other', 'adj'].includes(w.role)) ? kept : words;
  return { text, tokens, words: list, games, moods, not: [...refused] };
}
// Для пульта рассказчика: что уже поймано. Коротко, чтобы влезло в подпись
export function peek(raw) {
  const none = { who: null, deed: null, place: null, thing: null, sketch: null, count: 0, named: [] };
  if (!String(raw ?? '').trim()) return none;
  const words = read(raw).words.filter(w => !rude(w.label)),
    first = (...roles) => words.find(w => roles.includes(w.role)),
    who = first('who', 'foe', 'name'),
    thing = words.find(w => ['item', 'unknown', 'idea', 'genre'].includes(w.role) && w !== who),
    say = w => (w ? clip(w.label) : null);
  const deed = first('deed') ?? first('genre'),
    place = first('place'),
    named = [...new Set([who, deed, thing, place])].filter(Boolean).map((w, i) => (i ? tame(clip(w.label), w) : clip(w.label)));
  return {
    named,
    who: say(who),
    deed: say(deed),
    place: say(place),
    thing: say(thing),
    sketch: say(words.find(w => ['item', 'unknown'].includes(w.role) && w !== who)), // что тут можно нарисовать
    count: words.filter(w => w.role !== 'other' && w.role !== 'adj').length,
  };
}

/* ---------- подписи ---------- */
// На кнопке помещается 12 знаков. Длинное режем по пробелу или дефису, иначе ставим многоточие
export const clip = (s, max = 12) => {
  if ([...s].length <= max) return s;
  const parts = s.split(/[ -]/);
  if (s.includes(' ') && parts.at(-1).length <= max && parts.at(-1).length > 2) return cap(parts.at(-1));
  if (parts.length > 1 && parts[0].length <= max && parts[0].length > 2) return cap(parts[0]);
  return [...s].slice(0, max - 1).join('') + '…';
};
// «Кот в сапогах» на кнопке это «Кот»: берём то, что до предлога
const head = s => s.split(/ (?:в|во|на|с|со|из|под|над|у|за|без|для|от|по|к|о|об|при) /)[0];
// «Угадай мелодию» на кнопку не влезает, остаётся «Мелодия», а не «Мелодию»
const whole = s => {
  const hits = s.includes(' ') ? null : index().forms.get(norm(s)),
    hit = hits?.find(h => h.base) ? null : hits?.[0];
  return hit ? cap(hit.pl ? hit.it.many : hit.it.word) : s;
};
const button = w =>
    [...w.label].length <= 12
      ? w.label
      : w.it?.lead
        ? clip(cap(w.it.lead))
        : w.pl && w.it && [...w.it.word].length <= 12
          ? cap(w.it.word)
          : whole(clip(head(w.label))),
  low = s => s.replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase()),
  tame = (text, w) => (w?.proper && !(text === w.long && w.long !== w.label) ? text : low(text)), // «Маша» и «Воронеж» и в середине строки с большой буквы
  fit = (list, max) => list.find(s => [...s].length <= max) ?? clip(list.at(-1), max),
  quoted = s => `«${s}»`;
// Кусок рассказа, в котором больше всего пойманных слов. must: слово, которое обязано попасть
export function cut(text, max, words, must) {
  if (text.length <= max) return { text, from: 0, lead: 0 };
  const stops = [0];
  for (const m of text.matchAll(/\s+/g)) stops.push(m.index + m[0].length);
  let best = null;
  for (const from of stops) {
    let to = Math.min(text.length, from + max - 2);
    if (to < text.length) {
      const gap = text.lastIndexOf(' ', to);
      if (gap > from + max * 0.5) to = gap;
    }
    if (must && (must.at < from || must.to > to)) continue;
    let s = from === 0 || /[.!?…]\s*$/.test(text.slice(0, from)) ? 1.5 : 0;
    for (const w of words) if (w.at >= from && w.to <= to) s += w.score;
    if (!best || s > best.s) best = { s, from, to };
  }
  best ??= { from: must?.at ?? 0, to: Math.min(text.length, (must?.at ?? 0) + max - 2) };
  const body = text.slice(best.from, best.to).replace(/[\s,;:–-]+$/, ''),
    lead = best.from ? 1 : 0;
  return { text: (lead ? '…' : '') + body + (best.to < text.length && !/[.!?…]$/.test(body) ? '…' : ''), from: best.from, lead };
}

/* ---------- рецепт ---------- */
const EMPTY = [
  [
    /^(я )?(даже )?(не|ни) ?(знаю|имею понятия|придумал|придумала)( (что|чего|о ч[её]м)( тут| сюда| тебе)?( писать| сказать| придумать| делать| написать)?)?|^хз+$|без понятия|понятия не имею/i,
    'Незнайка',
    'm',
  ],
  [/(в[сc][её] равно|без разницы|пофиг|по барабану|какая разница)( что| какая| какой)?/i, 'Всё равно', null],
  [
    /на (твой|ваш) (вкус|выбор)(,? удиви(те)?( меня)?)?|удиви(те)? меня|сам(а|и)? придумай(те)?|придумай(те)? сам(а|и)?|(что|во что|как|какую|про что|о ч[её]м) (угодно|хочешь|хотите|попало)|^люб(ое|ую|ая)$/i,
    'Сюрприз',
    'm',
  ],
  [/^[^\p{L}\p{N}\p{Extended_Pictographic}]*$/u, 'Молчун', 'm'],
  [/(^|[,.!] ?)((я )?не (хочу|буду)( играть| ничего( делать| писать)?)?|ничего|нет|неа|лень|мне лень|пас|пропускаю|потом)$/i, 'Лентяй', 'm'],
  [/(ничего )?(в голову )?(ничего )?не (лезет|идёт|идет|приходит)( в голову)?|пусто в голове|нет идей|не придумывается/i, 'Пустая голова', 'f'],
];
const NAMED = ['who', 'foe', 'item', 'unknown', 'place', 'genre', 'name', 'idea'];
const FEEL = {
  race: 'tap',
  grab: 'react',
  jump: 'time',
  catch: 'move',
  fake: 'draw',
  karaoke: 'time',
  quiz: 'think',
  greedy: 'hold',
  boss: 'words',
  vote: 'think',
};
// stories: рассказы по порядку игроков, вместо пустого берём готовый рассказ Микрофона.
// seed: зерно случая. past: прошлая партия { games, heroes, title }. games: какие заготовки годятся. rounds: сколько раундов. names: имена игроков
export function cook(stories, { seed = 1, past = {}, games: allowed = GAMES, rounds = 4, names = [] } = {}) {
  const rnd = luck(seed),
    list = v => (Array.isArray(v) ? v.filter(x => typeof x === 'string') : []),
    before = { games: list(past?.games), heroes: list(past?.heroes).map(norm), title: typeof past?.title === 'string' ? past.title : '' },
    tails = rnd.shuffle(W.TAILS),
    ready = rnd.shuffle(W.READY),
    shake = () => 0.75 + 0.5 * rnd.next();
  const people = stories.map((raw, i) => {
    const said = String(raw ?? '').trim(),
      given = !said;
    let r = read(said || ready[i % ready.length]),
      joke = null;
    const matter = list => list.filter(w => !['other', 'adj'].includes(w.role)).length;
    // «Не знаю», «удиви меня»: отговорка тоже герой, если кроме неё ничего нет
    let skip = [];
    const dodge = (said.length < 80 ? EMPTY : []).map(([re, label, gender]) => ({ m: re.exec(r.text), label, gender })).filter(x => x.m),
      rest = r.words.filter(w => !dodge.some(({ m }) => w.at >= m.index && w.at < m.index + m[0].length));
    if (dodge.length && !matter(rest)) {
      joke = dodge.at(-1);
      r.words = rest;
      skip = dodge.map(({ m }) => [m.index, m.index + m[0].length]);
    }
    const useful = matter(r.words);
    // Слов мало: Микрофон продолжает рассказ сам и не скрывает этого
    if (!given && useful < 3) {
      const own = r,
        fits = x => !own.not.length || !own.not.some(g => read(x).games[g] > 0.5),
        tail = tails.find((x, k) => k >= i % tails.length && fits(x)) ?? tails[i % tails.length],
        head = r.text.replace(/[\s.,;:–-]+$/, ''),
        base = head ? head + (/[!?…)]$/.test(head) ? ' ' : '. ') : '';
      r = read(base + tail);
      r.words = r.words.filter(w => !skip.some(([a, b]) => w.at >= a && w.at < b));
      if (!r.words.some(w => w.at < base.length)) r.words.push(...own.words); // «без драк»: кроме этого слова у человека ничего нет
      r.tail = tail;
      r.body = base.length;
      for (const w of r.words)
        if (w.at >= base.length) {
          w.score -= 2.5;
          w.lent = true;
        }
      r.words.sort((a, b) => b.score - a.score);
      for (const g in r.games) r.games[g] = (own.games[g] ?? 0) + (r.games[g] - (own.games[g] ?? 0)) * 0.3;
    }
    return { i, r, joke, given, text: r.body === undefined ? r.text : r.text.slice(0, r.body).trim() };
  });
  /* герой: своё слово каждого. В повторной партии чаще другое */
  const taken = new Set();
  for (const p of people) {
    const { words } = p.r,
      bonus = { who: 5, foe: 4.6, name: 5.3, unknown: 3.4, item: 3, idea: 2, genre: 2, place: 1.6, deed: 1, adj: 0.8, other: 0.5 };
    const list = words
      .filter(w => !w.lent && !rude(w.label))
      .map(w => ({
        w,
        s:
          bonus[w.role] +
          (w.self ? 3.5 : 0) -
          (GENERIC.has(norm(w.it?.word ?? w.label)) ? 1.4 : 0) +
          (w.score - BASE[w.role]) * 0.8 -
          (taken.has(norm(w.label)) ? 2.5 : 0) -
          (before.heroes.includes(norm(w.label)) ? 2.2 : 0) -
          (w.fear ? 2.4 : 0) +
          rnd.next() * 0.5,
      }))
      .sort((a, b) => b.s - a.s);
    // Ни одного слова: «ъ», «ааааа», «лвлвдв». Значит, это и есть герой
    const odd = p.r.tokens.filter(t => t.at < (p.r.body ?? 1e9) && t.kind !== 'part').sort((a, b) => b.raw.length - a.raw.length)[0],
      made = (label, at = -1, to = -1, gender = null) => ({ label, long: label, role: 'who', score: 5, at, to, it: null, gender, pl: false });
    // «За нами гонится дракон», «мы ловим вампира»: все, кто есть в рассказе, враги. Тогда герой это сам рассказчик
    const nouns = words.filter(w => !w.lent && !['deed', 'adj', 'other'].includes(w.role)),
      alive = nouns.filter(w => ['who', 'foe', 'name'].includes(w.role)),
      me =
        names[p.i] &&
        !p.given &&
        (US.test(p.text) || p.r.tokens.some(t => HATE.test(t.n)) || (!nouns.length && words.some(w => !w.lent))) && // «хочу прыгать», «пусть все поют»: героя не назвали, значит, это сам рассказчик
        (alive.length ? alive.every(w => (w.fear || w.role === 'foe') && !w.self) : nouns.every(w => w.fear)); // «я устал, хочу лежать», «ненавижу понедельники»
    p.self = !!me && !p.joke && !taken.has(norm(names[p.i])) && !rude(names[p.i]);
    if (p.self) p.hero = { ...made(cap(names[p.i])), role: 'name', proper: true };
    else
      p.hero = p.joke
        ? made(p.joke.label, -1, -1, p.joke.gender)
        : (list[0]?.w ?? (odd ? made(cap(odd.raw.toLowerCase()), odd.at, odd.to) : made('Молчун', -1, -1, 'm')));
    taken.add(norm(p.hero.label));
    // На четырёх кнопках хочется разного: герой, вещь, действие, место
    const lean = { item: 0.6, unknown: 0.4, genre: 0.3, deed: 0.2, idea: -0.2, adj: -2.5, other: -1 },
      group = r => ({ foe: 'who', name: 'who', unknown: 'item', genre: 'deed' })[r] ?? r,
      four = [p.hero],
      roles = new Set([group(p.hero.role)]),
      rest = words
        .filter(w => w !== p.hero && !rude(w.label) && norm(w.label) !== norm(p.hero.label))
        .map(w => ({ w, s: w.score * shake() + (lean[w.role] ?? 0) }))
        .sort((a, b) => b.s - a.s)
        .map(x => x.w);
    for (const w of rest)
      if (four.length < 4 && !roles.has(group(w.role)) && !w.lent) {
        four.push(w);
        roles.add(group(w.role));
      }
    for (const w of rest) if (four.length < 4 && !four.includes(w)) four.push(w);
    p.four = four;
  }

  /* общее: враг, вещи, место, настроение */
  const every = people.flatMap(p =>
    p.r.words
      .filter(w => !rude(w.label))
      .map(w => ({ ...w, by: w.lent || p.given ? -1 : p.i, from: p.i, hero: w === p.hero, worth: w.score - (w.lent ? 3 : 0) - (p.given ? 1.5 : 0) }))
  );
  const bad = every
      .filter(w => (w.role === 'foe' || w.fear) && NAMED.includes(w.role) && w.role !== 'place' && !w.self && (!w.hero || people.length > 1))
      .map(w => ({ w, s: w.worth * shake() + (w.fear ? 2.5 : 0) + (w.role === 'foe' ? 1 : 0) - (w.hero ? 4 : 0) }))
      .sort((a, b) => b.s - a.s)[0]?.w,
    angry = { m: 'Злой', f: 'Злая', n: 'Злое', p: 'Злые' },
    thingy = rnd.shuffle(every.filter(w => w.role === 'item' && w.gender && !w.lent && !w.hero && [...w.label].length <= 11))[0];
  const foe = bad
    ? { word: fit([bad.long, bad.label], 16), by: bad.by, pl: bad.pl, w: bad }
    : thingy
      ? { word: `${angry[thingy.gender]} ${thingy.label.toLowerCase()}`, by: thingy.by, pl: thingy.pl }
      : { word: rnd.pick(['Дракон', 'Мамонт', 'Троглодит', 'Ипотека', 'Понедельник']), by: -1, pl: false };
  const things = [],
    put = w => {
      const word = button(w);
      if (things.length < 8 && !things.some(t => norm(t.word) === norm(word)) && norm(word) !== norm(foe.word))
        things.push({ word, by: w.by, gender: w.gender, w });
    },
    good = every.filter(w => ['item', 'unknown', 'idea', 'genre'].includes(w.role) && !w.hero);
  for (const p of rnd.shuffle(people)) {
    const w = good.filter(w => w.from === p.i).sort((a, b) => b.worth - a.worth)[0];
    if (w) put(w);
  }
  for (const { w } of good.map(w => ({ w, s: w.worth * shake() })).sort((a, b) => b.s - a.s)) if (things.length < 6) put(w);
  for (const w of every) if (things.length < 4 && !w.hero && ['who', 'place', 'name'].includes(w.role)) put(w);
  const spots = every
      .filter(w => w.role === 'place')
      .map(w => ({ w, s: (w.worth + (w.it ? 1 : 0)) * shake() }))
      .sort((a, b) => b.s - a.s)
      .map(x => x.w),
    spot = w => ({ kind: w.it?.place ?? 'stage', word: fit([w.long, w.label], 20), by: w.by }),
    place = spots[0] ? spot(spots[0]) : { kind: rnd.pick(['forest', 'space', 'city', 'sea', 'castle', 'park']), word: '', by: -1 };
  const feel = list => {
      const sum = {};
      for (const p of list) for (const [m, w] of Object.entries(p.r.moods)) sum[m] = (sum[m] ?? 0) + Math.min(3, w);
      return (
        Object.entries(sum)
          .map(([m, w]) => [m, w * shake()])
          .sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
      );
    },
    mood = feel(people) ?? rnd.pick(['fun', 'mad', 'fun', 'epic', 'mystery']);

  /* раунды: каждый хочет увидеть своё действие, а пульты пусть будут разными */
  const chosen = [],
    used = new Map(),
    shy = new Set(people.flatMap(p => p.r.not)), // «без драк»: такую игру берём, только если её просит кто-то другой
    wants = people.map(p => Object.fromEntries(GAMES.map(g => [g, Math.min(6, p.r.games[g] ?? 0) * (p.given ? 0.4 : 1)])));
  while (chosen.length < Math.min(rounds, allowed.length)) {
    const options = [];
    for (const game of allowed)
      if (!chosen.some(c => c.game === game))
        for (const p of people) {
          const w = wants[p.i][game];
          let s = w ? 2 + Math.min(3, w) : 0;
          if (used.has(p.i)) s *= 0.3 ** used.get(p.i);
          if (chosen.some(c => FEEL[c.game] === FEEL[game])) s *= 0.75;
          if (before.games.includes(game)) s *= 0.45;
          if (game === 'boss' && bad) s += 0.8;
          if (shy.has(game) && w < 2) s = -0.119;
          options.push({ game, by: w ? p.i : -1, s: (s + 0.12) * (0.7 + 0.6 * rnd.next()) });
        }
    const top = options.sort((a, b) => b.s - a.s)[0];
    chosen.push(top);
    if (top.by >= 0) used.set(top.by, (used.get(top.by) ?? 0) + 1);
  }
  // Сидячие игры в середину, битва напоследок
  const line = rnd.shuffle(chosen.filter(c => c.game !== 'boss')),
    still = c => FEEL[c.game] === 'think';
  if (still(line[0]) && line.some(c => !still(c))) line.push(line.shift());
  if (line.length > 2 && still(line.at(-1))) line.splice(1 + rnd.int(line.length - 2), 0, line.pop());
  if (chosen.some(c => c.game === 'boss')) line.push(chosen.find(c => c.game === 'boss'));
  // Каждому раунду своё место: сперва автора, потом ещё не показанное чужое, а кончились, придумываем сами
  const been = new Set(),
    spare = rnd.shuffle(['forest', 'space', 'city', 'sea', 'castle', 'park', 'ice', 'desert', 'cave', 'village', 'sky']),
    where = by => {
      const fresh = w => !been.has(w.it?.place ?? 'stage'),
        w = spots.find(s => s.from === by && fresh(s)) ?? spots.find(fresh),
        p = w ? spot(w) : { kind: spare.find(k => !been.has(k)) ?? 'stage', word: '', by: -1 };
      been.add(p.kind);
      return p;
    };
  const plan = line.map(c => {
    const p = people[c.by],
      act =
        p &&
        (p.r.words
          .filter(w => w.game === c.game && !w.lent)
          .sort((a, b) => (['deed', 'genre'].includes(b.role) ? 1 : 0) - (['deed', 'genre'].includes(a.role) ? 1 : 0) || b.score - a.score)[0] ??
          p.r.words.find(w => (w.it?.hints.includes(c.game) || w.it?.nudge.includes(c.game)) && !w.lent));
    if (!act) return { game: c.game, by: -1, word: '', quote: '', mark: null, mood, place: where(-1) };
    const q = cut(p.text, 78, p.r.words, act),
      at = act.at - q.from + q.lead;
    return {
      game: c.game,
      by: p.given ? -1 : c.by,
      word: act.label,
      quote: q.text,
      mark: [at, at + act.to - act.at],
      mood: feel([p]) ?? mood,
      place: where(c.by),
    };
  });

  /* рассказы для сборки: что подсвечено и на какую кнопку летит */
  const cards = people.map(p => {
    const own = p.r.words.filter(w => !w.lent),
      q = cut(
        p.text,
        165,
        own.map(w => ({ at: w.at, to: w.to, score: w.score + (w === p.hero ? 9 : p.four.includes(w) ? 3 : 0) }))
      ),
      marks = own
        .filter(w => w.role !== 'other' && w.at >= q.from && w.to - q.from + q.lead <= q.text.length)
        .map(w => [w.at - q.from + q.lead, w.to - q.from + q.lead, p.four.indexOf(w)]);
    return {
      hero: fit([p.hero.long, p.hero.label], 20),
      short: button(p.hero),
      self: p.self,
      odd: !!p.joke || !['who', 'foe', 'name', 'item', 'unknown', 'place'].includes(p.hero.role),
      words: p.four.map(button),
      quote: q.text,
      marks,
      tail: p.r.tail ?? '',
    };
  });

  /* названия: слова только в именительном */
  const all = people.map(p => {
    const t = fit([p.hero.long, p.hero.label], 20);
    return {
      t,
      l: tame(t, p.hero),
      s: p.hero.label,
      sl: tame(p.hero.label, p.hero),
      g: p.hero.pl ? 'p' : p.hero.gender,
      by: p.i,
      sure: !p.hero.loose,
      act: ['deed', 'adj', 'other'].includes(p.hero.role),
    };
  });
  const foeLow = tame(foe.word, foe.w),
    sure = list => {
      const good = list.filter(x => x.sure);
      return good.length ? good : list;
    }; // незнакомое слово в косвенном падеже в название не берём
  const H = sure(all),
    I = things.length
      ? sure(things.map(t => ({ t: t.word, l: tame(t.word, t.w), g: t.gender, by: t.by, sure: !t.w.loose })))
      : [{ t: foe.word, l: foeLow, by: foe.by }],
    uses = new Map(),
    least = list => {
      const n = x => uses.get(x.by) ?? 0,
        low = Math.min(...list.map(n)),
        x = rnd.pick(list.filter(x => n(x) === low));
      uses.set(x.by, n(x) + 1);
      return x;
    }, // чьи слова ещё не звучали
    h = () => least(H),
    some = make => (H.some(x => !x.act) ? make(least(H.filter(x => !x.act))) : null), // «Мама, там драться!» не годится
    it = x => {
      const list = I.filter(i => !x || (i.by !== x.by && norm(i.t) !== norm(x.t)));
      return least(list.length ? list : I);
    },
    two = make => {
      if (H.length < 2) return null;
      const a = h(),
        rest = H.filter(x => norm(x.s) !== norm(a.s));
      return rest.length ? make(a, least(rest)) : null;
    },
    by = (o, make) => (o.g ? make(o, { m: 0, f: 1, n: 2, p: 3 }[o.g]) : null);
  const MAKE = [
    () => some(a => `${a.t} и ${it(a).l}`),
    () => `${it().t} или жизнь!`,
    () => `Где ${it().l}?`,
    () => `Осторожно, ${foeLow}!`,
    () => `Операция «${it().t}»`,
    () => `Сила, честь и ${it().l}`,
    () => {
      const a = h();
      return `${a.t}, ${it(a).l} и немного паники`;
    },
    () => some(a => `Мама, там ${a.l}!`),
    () => some(a => `Это не ${a.sl}, это ${it(a).l}!`),
    () => by(it(), (a, k) => `В начале ${['был', 'была', 'было', 'были'][k]} ${a.l}`),
    () => (place.word ? `${place.word}. Ночь. ${h().t}` : null),
    () => by(h(), (a, k) => `${['Последний', 'Последняя', 'Последнее', 'Последние'][k]} ${a.sl}`),
    () => by(it(), (a, k) => `${['Сплошной', 'Сплошная', 'Сплошное', 'Сплошные'][k]} ${a.l}`),
    () => `Внезапно ${h().l}`,
    () => `${h().t} навсегда`,
    () => two((a, b) => `${a.s} + ${b.sl} = ${it(a).l}`),
    () => two((a, b) => `${a.s}, ${b.sl} и все-все-все`),
    () => `${it().t} всему голова`,
    () => `Тайна по имени ${h().t}`,
    () => `${h().t} 2: снова в деле`,
  ];
  // «Кот + кот = сыр»: одно слово дважды в название не ставим. «Все-все-все» это одно слово
  const twice = t => {
    const list = norm(t).match(/[\p{L}-]{3,}/gu) ?? [];
    return new Set(list).size < list.length;
  };
  const titles = [];
  for (const make of rnd.shuffle(MAKE)) {
    if (titles.length > 3) break;
    const old = [...uses],
      t = make();
    if (t && [...t].length <= 34 && t !== before.title && !titles.includes(t) && !twice(t)) titles.push(t);
    else {
      uses.clear();
      for (const [k, n] of old) uses.set(k, n);
    }
  }

  return mend(
    {
      version: 1,
      title: titles[0],
      titles,
      mood,
      place,
      people: cards,
      foe: { word: foe.word, by: foe.by },
      things: things.map(({ word, by, w }) => ({ word, by, odd: ['genre', 'idea'].includes(w?.role) })),
      rounds: plan,
      ...asks(people, { rnd, names, things, foe: { ...foe, low: foeLow }, place, heroes: all }),
    },
    { count: people.length, games: allowed, rounds, seed }
  );
}

/* ---------- фразы для караоке, вопросы «Памяти», спорные вопросы «Сговора» ---------- */
const DANGLE = new Set(split('и а но в на с к у по за из от до не чтобы что как или бы же под над для то потом там'));
function asks(people, { rnd, names, things, foe, place, heroes }) {
  const pool = rnd.shuffle(people);
  // Кусок рассказа на 4–11 слогов, лучше со своим словом и без оборванного конца
  const sing = p => {
    const tokens = p.r.tokens.filter(t => t.at < p.text.length && /\p{L}/u.test(t.raw) && t.kind !== 'part');
    let best = null;
    for (let a = 0; a < tokens.length; a++)
      for (let b = a, n = 0; b < Math.min(tokens.length, a + 7); b++) {
        n += Math.max(1, vowels(tokens[b].raw));
        const line = p.text.slice(tokens[a].at, tokens[b].to);
        if (n > 11 || line.length > 38 || /[.!?…\d]/.test(line)) break;
        if (n < 4) continue;
        const s =
          p.r.words.filter(w => w.at >= tokens[a].at && w.to <= tokens[b].to && w.role !== 'other').length * 2 +
          (b === tokens.length - 1 || /^\s*[.,!?…]/.test(p.text.slice(tokens[b].to)) ? 1.5 : 0) +
          (a === 0 || /[.,!?…]\s*$/.test(p.text.slice(0, tokens[a].at)) ? 1 : 0) -
          (DANGLE.has(tokens[b].n) ? 4 : 0) -
          (DANGLE.has(tokens[a].n) ? 0.8 : 0) -
          (HERE.has(tokens[a - 1]?.n) || ['не', 'ни'].includes(tokens[a - 1]?.n) ? 7 : 0) -
          (tokens[a].kind === 'noun' && tokens[a - 1]?.kind === 'adj' ? 1.6 : 0) -
          (tokens[b].kind === 'adj' && tokens[b + 1]?.kind === 'noun' ? 2 : 0) -
          Math.abs(n - 8) * 0.2 +
          rnd.next() * 0.8;
        if (!best || s > best.s) best = { s, line };
      }
    const w = clip(p.hero.label),
      l = tame(w, p.hero);
    return best ? cap(best.line) + '!' : rnd.pick([`Раз, два, ${l}!`, `${w}, ${l}, ${l}!`, `${w}! Давай! ${w}!`]);
  };
  const lines = [];
  for (const p of [...pool, ...pool, ...pool]) {
    const text = sing(p);
    if (lines.length < 3 && [...text].length <= 40 && !lines.some(l => l.text === text)) lines.push({ text, by: p.given ? -1 : p.i });
  }

  // Ответы длиннее кнопок: на экране и в списке на телефоне места хватает
  const answer = w => ([...w.label].length <= 20 ? w.label : button(w));
  const quiz = [],
    add = (ask, right, wrong, by) => {
      const seen = new Set([norm(right)]),
        bad = rnd
          .shuffle(wrong)
          .filter(w => w && !seen.has(norm(w)) && seen.add(norm(w)))
          .slice(0, 3);
      if (bad.length < 2 || ask.length > 90 || quiz.length >= 4 || quiz.some(q => q.ask === ask)) return;
      const options = rnd.shuffle([right, ...bad]);
      quiz.push({ ask, options, right: options.indexOf(right), by });
    };
  const own = p => p.r.words.filter(w => !w.lent && NAMED.includes(w.role) && !rude(w.label)),
    others = p => people.filter(q => q !== p).flatMap(q => own(q).slice(0, 4).map(answer)),
    spare = rnd.shuffle(split(W.DECOYS).map(w => cap(w)));
  const blank = p => {
    const w = rnd.shuffle(own(p).slice(0, 4))[0];
    if (!w) return;
    const q = cut(p.text, 62, p.r.words, w),
      at = w.at - q.from + q.lead,
      s = (q.text.slice(0, at) + '…' + q.text.slice(at + w.to - w.at)).replace(/[«»"]/g, '').replace(/…[.…]+/g, '…');
    if (/\p{L}{3}/u.test(s))
      add(
        `Какое слово пропало? ${quoted(s)}`,
        answer(w),
        [
          ...others(p),
          ...own(p)
            .filter(x => x !== w)
            .map(answer)
            .slice(0, 1),
          ...spare.slice(0, 3),
        ].filter(x => !norm(s).includes(norm(x).slice(0, 4))),
        p.i
      );
  };
  // Верный ответ должен быть один: слово, которое в любой форме есть и в чужом рассказе, не спрашиваем и не предлагаем
  const told = (p, w) => {
    const s = norm(w).replace(/[^а-яa-zіїєґ\d -]/g, '');
    return new RegExp(`(?<![а-яa-zіїєґ\\d])${s.slice(0, Math.max(3, s.length - 2))}`).test(norm(p.r.text));
  };
  const whose = p => {
    const list = people.map(q => names[q.i]).filter(Boolean),
      w = rnd.shuffle(own(p).slice(0, 5))[0];
    if (list.length > 2 && w && names[p.i] && !people.some(q => q !== p && told(q, w.label)))
      add(
        `Чьё это слово: ${quoted(w.label)}?`,
        names[p.i],
        list.filter(n => n !== names[p.i]),
        p.i
      );
  };
  const none = () => {
    const list = rnd.shuffle(people.flatMap(p => own(p).slice(0, 4).map(answer))).slice(0, 3),
      odd = spare.find(s => !people.some(p => norm(p.r.text).includes(norm(s).slice(0, 5))));
    if (list.length === 3 && odd) add('Какого слова не было ни в одном рассказе?', odd, list, -1);
  };
  const pair = p => {
    const [a, b] = rnd.shuffle(own(p).slice(0, 3));
    if (a && b && people.length > 1 && !people.some(q => q !== p && told(q, a.label)))
      add(
        `Рассказ со словом ${quoted(a.label)}. Что там ещё было?`,
        answer(b),
        others(p).filter(w => !told(p, w)),
        p.i
      );
  };
  const order = rnd.shuffle([...pool.map(p => () => blank(p)), ...pool.slice(0, 3).map(p => () => whose(p)), ...pool.slice(0, 2).map(p => () => pair(p))]);
  order.splice(2, 0, none);
  for (const ask of [...order, ...pool.map(p => () => blank(p))]) ask();

  const cast = [...new Set(heroes.map(h => fit([h.t, h.s], 20)))],
    stuff = things.map(t => t.word),
    crowd = cast.length > 2 ? cast : [...new Set([...cast, foe.word, ...rnd.shuffle(['Микрофон', 'Бабушка', 'Кот'])])],
    four = list => rnd.shuffle(list).slice(0, 4),
    run = crowd.filter(w => w !== foe.word),
    three = make => (names.length > 2 ? make() : null);
  const ASK = [
    () => ['Кто здесь самый опасный?', four(crowd)],
    () => ['Кому можно доверить кошелёк?', four(crowd)],
    () => ['Кто съел последний пельмень?', four(crowd)],
    () => ['Кто никогда не моет посуду?', four(crowd)],
    () => [`Если ${foe.pl ? 'придут' : 'придёт'} ${foe.low}, кто убежит первым?`, four(run)],
    () => ['С кем не страшно застрять в лифте?', four(crowd)],
    () => ['Кто станет президентом?', four(crowd)],
    () => ['Без чего эта игра развалится?', four(stuff)],
    () => ['Что возьмём на необитаемый остров?', four(stuff)],
    () => ['Что лучше всего на завтрак?', four(stuff)],
    () => ['Что подарить бабушке?', four(stuff)],
    () => three(() => ['Кого первым съест медведь?', four(names)]),
    () => three(() => ['Чей рассказ покажут по телевизору?', four(names)]),
    () => three(() => ['Кто из вас тайный злодей?', four(names)]),
  ];
  const votes = [];
  for (const make of rnd.shuffle(ASK)) {
    const q = make();
    if (q && q[1].length > 2 && votes.length < 3) votes.push({ ask: q[0], options: q[1] });
  }
  return { lines, quiz, votes };
}
