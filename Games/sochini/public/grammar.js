// Немного русской грамматики: узнать слово в любом падеже и написать его на кнопке в именительном.
// Косвенные падежи на экран не идут, поэтому лишняя угаданная форма не страшна, а вот пропущенная страшна.
import { SOFT, FIRM, STRESSED, HER, KEEP, MANY, STEMS } from './words.js';

const LOOKS = { a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в' }; // латинские двойники русских букв
export const cyr = s =>
  /[а-яё]/i.test(s)
    ? s.replace(/[aceopxykmthb]/gi, c => {
        const r = LOOKS[c.toLowerCase()];
        return c === c.toLowerCase() ? r : r.toUpperCase();
      })
    : s;
export const norm = s => cyr(String(s).toLowerCase()).replaceAll('ё', 'е');
export const cap = s => s.replace(/^[^\p{L}\d]*\p{L}/u, m => m.toUpperCase());
const soft = new Set(SOFT.map(norm)),
  firm = new Set(FIRM.map(norm)),
  her = new Set(HER.map(norm)),
  keep = new Set(KEEP.map(norm)),
  pairs = list => new Map(list.map(x => x.split(':')).map(([w, x2]) => [norm(w), x2])),
  odd = pairs(MANY),
  stems = pairs(STEMS),
  HUSH = 'жшчщц',
  KG = 'гкхжшчщ',
  V = 'аеиоуыэюя';
const MASCA = new Set(
  'папа папочка папка дедушка дедуля дедка дядя дядька дядюшка мужчина юноша мужчинка судья воевода староста батя братишка мальчишка тамада добрыня зевака задира забияка коллега умница слуга юнга старшина вельможа'.split(
    ' '
  )
);
const YOUNG = /..енок$|[жшчщ]онок$/,
  GROWN = /^(черенок|оттенок|застенок|простенок|бочонок|ребятенок|боровичонок)$/; // котёнок → котята, но оттенок → оттенки

// Запись из словаря: «друг:друзья», «пёс/пс», «кофе=», «ножницы+», «домовой(adj)», «белый_медведь», «день~рождения»
export function entry(raw) {
  const adj = raw.includes('(adj)'),
    text = raw.replace(/\(.*?\)/g, ''),
    [lead, tail] = text.split('~'),
    [, head, , stem, , many] = /^([^/:=+]+)(\/([^:=+]+))?(:([^=+]+))?/.exec(lead),
    say = x => x?.replace(/[=+]/g, '').replaceAll('_', ' ') ?? null;
  return { word: say(head), tail: say(tail), stem: stem ?? null, many: say(many), fixed: text.includes('='), plural: text.includes('+'), adj };
}

export function gender(word, { fixed, plural, adj } = {}) {
  const w = norm(word),
    last = w.at(-1);
  if (plural) return 'p';
  if (adj) return /(ая|яя)$/.test(w) ? 'f' : /(ое|ее)$/.test(w) ? 'n' : 'm';
  if (fixed) return /[оеиую]$/.test(w) ? 'n' : 'm';
  if (last === 'ь') return !her.has(w) && (soft.has(w) || /(тель|арь)$/.test(w)) ? 'm' : 'f';
  if ('ая'.includes(last)) return MASCA.has(w) ? 'm' : /^(время|племя|семя|пламя|имя|знамя|темя|стремя|вымя|бремя)$/.test(w) ? 'n' : 'f';
  return 'ое'.includes(last) ? 'n' : 'm';
}

// Все падежи: { sg: [им, род, дат, вин, твор, пред], pl: […] }. В каждой ячейке список вариантов.
export function decline(raw) {
  const e = typeof raw === 'string' ? entry(raw) : raw;
  if (e.tail || e.word.includes(' ')) return phrase(e);
  const w = norm(e.word),
    g = gender(w, e),
    same = [w],
    last = w.at(-1);
  if (odd.has(w) && !e.many) e.many = odd.get(w);
  if (stems.has(w) && !e.stem) e.stem = stems.get(w);
  if (e.fixed || (!e.plural && !e.adj && /[иуюэ]$/.test(w))) return { gender: g, sg: Array(6).fill(same), pl: Array(6).fill(same), many: e.word };
  if (e.adj) {
    const own = w.replace(/(ий|ья|ье|ьи)$/, '');
    if (YE.test(own)) {
      const s = own + 'ь',
        sg = [same, [s + 'его', s + 'ей'], [s + 'ему', s + 'ей'], [s + 'его', s + 'ю', s + 'е', w], [s + 'им', s + 'ей'], [s + 'ем', s + 'ей']];
      return { gender: g, many: yo(e.word, s + 'и'), sg, pl: [[s + 'и'], [s + 'их'], [s + 'им'], [s + 'и', s + 'их'], [s + 'ими'], [s + 'их']] };
    }
    const s = w.replace(/(ый|ий|ой|ая|яя|ое|ее)$/, ''),
      all = (...ends) => ends.map(x => s + x),
      many = s + (/[гкхжшчщ]$/.test(s) || /(ий|яя|ее)$/.test(w) ? 'ие' : 'ые');
    return {
      gender: g,
      many: yo(e.word, many),
      sg: [
        same,
        all('ого', 'его', 'ой', 'ей'),
        all('ому', 'ему', 'ой', 'ей'),
        all('ого', 'его', 'ую', 'юю', 'ое', 'ее'),
        all('ым', 'им', 'ой', 'ей'),
        all('ом', 'ем', 'ой', 'ей'),
      ],
      pl: [[many], all('ых', 'их'), all('ым', 'им'), all('ых', 'их', 'ые', 'ие'), all('ыми', 'ими'), all('ых', 'их')],
    };
  }
  let sg, many, usual;
  if (e.plural) {
    many = w;
    sg = Array(6).fill([]);
  } else if (last === 'я' && g === 'n') {
    const s = w.slice(0, -1) + 'ен';
    sg = [same, [s + 'и'], [s + 'и'], same, [s + 'ем'], [s + 'и']];
    many = s + 'а';
  } else if ('ая'.includes(last)) {
    const s = w.slice(0, -1),
      hard = last === 'а',
      i = !hard || KG.includes(s.at(-1)) ? 'и' : 'ы',
      ia = !hard && s.at(-1) === 'и';
    sg = [
      same,
      [s + i],
      [s + (ia ? 'и' : 'е')],
      [s + (hard ? 'у' : 'ю')],
      hard
        ? 'жшчщц'.includes(s.at(-1))
          ? Object.assign([s + 'ей', s + 'ой', s + 'ою', s + 'ею'], { sure: 2 })
          : [s + 'ой', s + 'ей', s + 'ою', s + 'ею']
        : [s + 'ей', s + 'ею'], // «птицей», но «душой»
      [s + (ia ? 'и' : 'е')],
    ];
    many = s + i;
  } else if ('ое'.includes(last)) {
    const s = w.slice(0, -1),
      hard = last === 'о' || HUSH.includes(s.at(-1)),
      a = hard ? 'а' : 'я';
    sg = [same, [s + a], [s + (hard ? 'у' : 'ю')], same, [s + 'ом', s + 'ем'], [s + (s.at(-1) === 'и' ? 'и' : 'е')]];
    many = /[чшж]ко$|ико$/.test(w) ? s + 'и' : s + a;
  } else if (last === 'ь' && g === 'f') {
    const s = e.stem ? norm(e.stem) : w.slice(0, -1);
    sg = [same, [s + 'и'], [s + 'и'], same, [w + 'ю', s + 'ью'], [s + 'и']];
    many = s + 'и';
  } else {
    // Мужской род. Беглая гласная: щенок → щенка, отец → отца. Кто её не теряет, перечислен в FIRM
    const cut = 'йь'.includes(last);
    let s = e.stem ? norm(e.stem) : cut ? w.slice(0, -1) : w;
    if (!e.stem && !firm.has(w) && w.length > 3) {
      if (/ень$/.test(w) && !keep.has(w)) s = w.slice(0, -3) + 'н';
      else if (new RegExp(`[^${V}][ое]к$`).test(w)) s = w.slice(0, -2) + 'к';
      else if (new RegExp(`[^${V}]ец$`).test(w)) s = w.slice(0, -2) + 'ц';
      else if (new RegExp(`[${V}]ец$`).test(w)) s = w.slice(0, -2) + 'йц';
    }
    const [a, u, om, eh] = cut ? ['я', 'ю', 'ем', 'е'] : ['а', 'у', 'ом', 'е'];
    sg = [same, [s + a, s + u], [s + u], [w, s + a], [s + om, s + 'ем', s + 'ом'], [s + eh, ...(cut && s.at(-1) === 'и' ? [s + 'и'] : []), s + u]];
    many =
      YOUNG.test(w) && !GROWN.test(w)
        ? w.replace(/(е|о)нок$/, (_, v) => (v === 'о' ? 'ата' : 'ята'))
        : /[ая]нин$/.test(w)
          ? w.slice(0, -2) + 'е'
          : s + (cut || KG.includes(s.at(-1)) ? 'и' : 'ы');
  }
  if (e.many) {
    usual = many;
    many = norm(e.many);
  }
  // «Листья» и «листы», «цветы» и «цветки»: на кнопке первое, а узнаём оба
  // «Пера» и «дерева» это одно перо и одно дерево, а не «перья» и «деревья»
  const pl = several(many, e.plural ? '' : usual ? '?' : w, g);
  if (usual && usual !== many) several(usual).forEach((list, i) => pl[i].push(...list.filter(f => (i % 3 || !sg[1].includes(f)) && !pl[i].includes(f))));
  return { gender: g, sg, pl, many: e.many ?? yo(e.word, many) };
}
const FORE = /(ый|ий|[^е]ой|ая|яя|ое|ее|ые|ие|ьи|ья|ье)$/;
// «Чего много»: коров, котов, мышей, окон. Верные окончания по роду и последней букве, одно или два
const BARE = new Set(['сапог', 'глаз', 'солдат', 'партизан', 'волос', 'чулок', 'погон', 'турок', 'человек']);
function plenty(root, w, g) {
  const [a, b] = root.slice(-2),
    last = w.at(-1),
    con = x => !!x && !V.includes(x) && !'ьй'.includes(x),
    thin = 'ьй'.includes(a) && con(b), // «копейка», «свадьба», «письмо»
    fleet = thin
      ? root.slice(0, -2) + 'е' + b
      : con(a) && con(b)
        ? root.slice(0, -1) + (b === 'к' ? ('жшчщц'.includes(a) ? 'е' : 'о') : 'кг'.includes(a) ? 'о' : 'е') + b
        : null,
    bare = fleet && b === 'к' ? [fleet] : fleet && (thin || 'нлрмц'.includes(b)) ? [fleet, root] : [root];
  if (!w) return [];
  if (w === '?') return root.endsWith('ь') ? [root + 'ев', root.slice(0, -1) + 'ей'] : [root + 'ов', root + 'ей'];
  if (last === 'а') return 'жшчщ'.includes(b) && g === 'm' ? [root + 'ей'] : bare;
  if (last === 'я' && g !== 'n')
    return V.includes(b)
      ? [root + 'й']
      : b === 'ь'
        ? [root.slice(0, -1) + 'ей', root.slice(0, -1) + 'ий']
        : fleet
          ? [fleet + 'ь', fleet]
          : [root + 'ь', root + 'ей'];
  if (g === 'f') return [root + 'ей'];
  if (g === 'n')
    return /ие$/.test(w)
      ? [root + 'й']
      : b === 'ь'
        ? [root.slice(0, -1) + 'ий', root + 'ев']
        : /[лр]е$/.test(w)
          ? [root + 'ей']
          : w === 'облако'
            ? [root + 'ов']
            : bare;
  if (last === 'й') return [root + 'ев'];
  if (last === 'ь' || 'жшчщ'.includes(b)) return [root + 'ей'];
  if (b === 'ц') return [root + 'ов', root + 'ев'];
  if (/[ая]нин$/.test(w) || /[ая]т$/.test(root) !== /[ая]т$/.test(w) || BARE.has(w)) return [root];
  return [root + 'ов'];
}
// Падежи множественного числа по именительному. Родительный угадываем с запасом: лишняя форма не видна, а пропущенная обидна
function several(many, w = '', g = '') {
  const root = many.replace(/[аяыие]$/, ''),
    mild = /ья$/.test(many) || (/[яи]$/.test(many) && !KG.includes(root.at(-1))),
    am = mild ? 'я' : 'а',
    likely = plenty(root, w, g),
    gens = new Set([...likely, root + 'ов', root + 'ев', root + 'ей', root + 'й']),
    faint = mild && !root.endsWith('ь');
  if (!root.endsWith('ь')) gens.add(root);
  if (faint) gens.add(root + 'ь'); // «братья» не дают «брать», а «пули» дают «пуль»
  if (new RegExp(`[^${V}ьй][^${V}ьй]$`).test(root))
    for (const v of 'ое') gens.add(root.slice(0, -1) + v + root.at(-1)).add(faint ? root.slice(0, -1) + v + root.at(-1) + 'ь' : root); // тарелка → тарелок, кошка → кошек, капля → капель
  if (/[ьй][^аеиоуыэюяьй]$/.test(root)) gens.add(root.slice(0, -2) + 'е' + root.at(-1)); // копейка → копеек
  if (root.endsWith('ь')) gens.add(root.slice(0, -1) + 'ей').add(root.slice(0, -1) + 'ий'); // свинья → свиней
  const rare = { люди: ['людей', 'человек'], дети: ['детей', 'детьми'], яйца: ['яиц'], семена: ['семян'], суда: ['судов'], господа: ['господ'] }[many];
  const all = [...new Set([...(rare ?? []), ...gens])];
  all.sure = rare?.length ?? likely.length; // остальные окончания наугад: узнаём их, но в споре двух слов они проигрывают
  return [[many], all, [root + am + 'м'], [many, ...gens], [root + am + 'ми', root + 'ьми'], [root + am + 'х']];
}
// Несколько слов подряд: прилагательные склоняются вместе с последним словом, хвост после «~» не меняется
function phrase(e) {
  if (e.fixed) return { gender: 'n', sg: Array(6).fill([norm(full(e))]), pl: Array(6).fill([norm(full(e))]), many: full(e) };
  const parts = e.word.split(' '),
    last = parts.at(-1),
    head = decline({
      ...e,
      word: last,
      tail: null,
      many: e.many?.split(' ').at(-1) ?? null,
      adj: e.adj || (!e.plural && parts.length > 1 && /(ый|[нс]кий|ская|нная|льная|ное)$/.test(norm(last))),
    }),
    fore = parts.slice(0, -1).map(w => (FORE.test(norm(w)) ? { ...decline({ word: w, adj: true }), adj: true } : decline(w)));
  const mix = (num, i) =>
    [...fore, head].reduce((list, d) => list.flatMap(a => d[num][i].map(b => (a ? a + ' ' + b : b))), ['']).map(x => (e.tail ? x + ' ' + norm(e.tail) : x));
  if (e.plural) {
    const all = fore.map((f, i) => {
      const s = norm(parts[i]).replace(/(ые|ие|ьи)$/, ''),
        soft = (/ие$/.test(parts[i]) && !/[гкхжшчщ]$/.test(s)) || /ьи$/.test(parts[i]),
        [y, k] = soft || /[гкхжшчщ]$/.test(s) ? ['и', s + (/ьи$/.test(parts[i]) ? 'ь' : '')] : ['ы', s];
      return [[norm(parts[i])], [k + y + 'х'], [k + y + 'м'], [norm(parts[i]), k + y + 'х'], [k + y + 'ми'], [k + y + 'х']];
    });
    const pl = [0, 1, 2, 3, 4, 5].map(i => [...all, head.pl].reduce((list, d) => list.flatMap(a => d[i].map(b => (a ? a + ' ' + b : b))), ['']));
    return { gender: 'p', sg: Array(6).fill([]), pl: e.tail ? pl.map(list => list.map(x => x + ' ' + norm(e.tail))) : pl, many: full(e) };
  }
  const many = e.many ?? [...parts.slice(0, -1).map((w, i) => (fore[i].adj ? adjective(w, 'p') : fore[i].many)), head.many].join(' ');
  return {
    gender: head.gender,
    sg: [0, 1, 2, 3, 4, 5].map(i => mix('sg', i)),
    pl: [0, 1, 2, 3, 4, 5].map(i => mix('pl', i)),
    many: e.tail ? many + ' ' + e.tail : many,
  };
}
export const full = e => (e.tail ? e.word + ' ' + e.tail : e.word);
// Во множественном «ё» остаётся там, где была: самолёт → самолёты
const yo = (word, many) => {
  const at = word.toLowerCase().indexOf('ё');
  return at >= 0 && many[at] === 'е' && many.length > at + 1 && !/(ата|ята)$/.test(many) ? many.slice(0, at) + 'ё' + many.slice(at + 1) : many;
};

/* ---------- прилагательные ---------- */
const ADJ = /(ыми|ими|ого|его|ому|ему|ый|ий|ой|ая|яя|ое|ее|ые|ие|ым|им|ом|ем|ую|юю|ых|их|ей|ою|ею)$/;
const stressed = new Set(STRESSED.map(norm)),
  YE =
    /^(лис|медвеж|волч|птич|рыб|коз|козл|заяч|кошач|собач|охотнич|поросяч|телеч|теляч|овеч|рыбач|пастуш|помещич|верблюж|черепаш|лягушач|индюш|человеч|бож|трет|баран|белич|бизон|быч|волов|ворон|враж|вдов|гадюч|говяж|гном|девич|девчач|дельфин|коров|кролич|мыш|обезьян|олен|орл|осл|павлин|пауч|песц|петуш|разбойнич|рыс|сороч|сов|тюлен|цыпляч|чертяч|щеняч|казач|княж|ребяч|старушеч)$/;
const OWN = /(ьего|ьему|ьими|ьих|ьим|ьей|ьем|ью|ья|ье|ьи|ий)$/;
// «Медвежьего», «кошачья»
export const beast = n => {
  const s = n.replace(OWN, '');
  return s !== n && YE.test(s) ? s : null;
};
export const isAdj = w => {
  const n = norm(w);
  return n.length > 3 && (ADJ.test(n) || !!beast(n));
};
export const stem = w => norm(w).replace(ADJ, ''); // «новом» → «нов»
// «белых» + медведи → «белые», «злого» + волк → «злой». Не похоже на прилагательное: вернёт null
export function adjective(form, g) {
  const n = String(form).toLowerCase(),
    own = beast(n);
  if (own) return own + { m: 'ий', f: 'ья', n: 'ье', p: 'ьи' }[g];
  const m = ADJ.exec(n);
  if (!m) return null;
  if (n.includes('-'))
    return n
      .split('-')
      .map(x => (isAdj(x) ? (adjective(x, g) ?? x) : x))
      .join('-'); // «тёмном-тёмном» лесу
  const s = n.slice(0, -m[0].length),
    end = m[0],
    hush = /[гкхжшчщ]$/.test(s);
  if (s.length < 2) return null;
  if (/[^аеиоуыэюя]ь$/.test(s)) return s.slice(0, -1) + { m: 'ий', f: 'ья', n: 'ье', p: 'ьи' }[g]; // «бараньего»
  const mild = !hush && /^(яя|юю|ее|его|ему|ий|ие|их|им|ими|ем|ей|ею)$/.test(end);
  if (g === 'p') return s + (mild || hush ? 'ие' : 'ые');
  if (g === 'f') return s + (mild ? 'яя' : 'ая');
  if (g === 'n') return s + (mild || (/[жшчщц]$/.test(s) && !stressed.has(norm(s))) ? 'ее' : 'ое'); // хорошее, но чужое
  return s + (stressed.has(norm(s)) ? 'ой' : (mild || hush) && !/ц$/.test(s) ? 'ий' : 'ый');
}

/* ---------- слоги ---------- */
const VOWEL = /[аеёиоуыэюяіїєaeiouy]/i;
export function syllables(word) {
  const w = String(word),
    at = [...w].map((c, i) => (VOWEL.test(c) ? i : -1)).filter(i => i >= 0);
  if (at.length < 2) return [w];
  const out = [];
  let from = 0;
  for (let k = 0; k + 1 < at.length; k++) {
    // Согласная между гласными уходит вперёд, а «й» и звонкие остаются при своей гласной: май-ка, кар-та
    const gap = at[k + 1] - at[k] - 1,
      first = w[at[k] + 1]?.toLowerCase();
    let cut = at[k] + 1 + (gap <= 1 ? 0 : 'йрлмн'.includes(first) || gap > 2 ? 1 : 0);
    while ('ьъ'.includes(w[cut]?.toLowerCase() ?? '-')) cut++;
    out.push(w.slice(from, cut));
    from = cut;
  }
  out.push(w.slice(from));
  return out;
}
// Длинное слово пополам по границе слога, ближайшей к середине. Короткое и составное не трогаем: у того свои пробелы и дефисы
export function halves(word, room = 7) {
  const w = String(word),
    parts = syllables(w);
  if ([...w].length <= room || /[\s-]/.test(w) || parts.length < 2) return [w];
  let a = '';
  while (parts.length > 1 && (!a || a.length + parts[0].length <= w.length / 2 + 1)) a += parts.shift();
  return [a, parts.join('')];
}
export const vowels = s => [...String(s)].filter(c => VOWEL.test(c)).length;

/* ---------- как слышится, так и пишется: «пенгвин», «сабака», «медветь» ---------- */
const DEAF = { б: 'п', в: 'ф', г: 'к', д: 'т', ж: 'ш', з: 'с' };
export function sound(word) {
  const s = norm(word)
    .replace(/[^а-яіїєґў]/g, '')
    .replace(/[тд]ь?ся$/, 'ца')
    .replace(/[ьъ]/g, '')
    .replace(/стн/g, 'сн')
    .replace(/здн/g, 'зн')
    .replace(/сч|зч/g, 'щ')
    .replace(/[оа]/g, 'а')
    .replace(/[еиыэяіїє]/g, 'и')
    .replace(/ю/g, 'у');
  return [...s]
    .map((c, i, a) => (DEAF[c] && (i === a.length - 1 || 'пфктшсчщцх'.includes(a[i + 1])) ? DEAF[c] : c))
    .join('')
    .replace(/(.)\1+/g, '$1');
}
