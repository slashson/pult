// Немного русской грамматики: узнать слово в любом падеже и написать его на кнопке в именительном.
// Косвенные падежи на экран не идут, поэтому лишняя угаданная форма не страшна, а вот пропущенная страшна.
import { SOFT, FIRM, STRESSED } from './words.js';

const LOOKS = { a: 'а', c: 'с', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у', k: 'к', m: 'м', t: 'т', h: 'н', b: 'в' }; // латинские двойники русских букв
export const cyr = s => /[а-яё]/i.test(s) ? s.replace(/[aceopxykmthb]/gi, c => { const r = LOOKS[c.toLowerCase()]; return c === c.toLowerCase() ? r : r.toUpperCase(); }) : s;
export const norm = s => cyr(String(s).toLowerCase()).replaceAll('ё', 'е');
export const cap = s => s.replace(/^[^\p{L}\d]*\p{L}/u, m => m.toUpperCase());
const soft = new Set(SOFT.map(norm)), firm = new Set(FIRM.map(norm)), HUSH = 'жшчщц', KG = 'гкхжшчщ', V = 'аеиоуыэюя';
const MASCA = new Set('папа папочка папка дедушка дедуля дедка дядя дядька дядюшка мужчина юноша мужчинка судья воевода староста батя братишка мальчишка тамада добрыня зевака задира забияка коллега умница'.split(' '));
const YOUNG = /^(котенок|теленок|козленок|ягненок|поросенок|крольчонок|жеребенок|цыпленок|утенок|гусенок|орленок|совенок|зайчонок|мышонок|щенок-|волчонок|лисенок|медвежонок|ежонок|бельчонок|лосенок|олененок|кабаненок|тигренок|львенок|слоненок|мамонтенок|китенок|лягушонок|динозавренок|пингвиненок|роботенок|домовенок|поваренок|тракторенок|ребятенок)$/;

// Запись из словаря: «друг:друзья», «пёс/пс», «кофе=», «ножницы+», «домовой(adj)», «белый_медведь», «день~рождения»
export function entry(raw) {
  const adj = raw.includes('(adj)'), text = raw.replace(/\(.*?\)/g, ''), [lead, tail] = text.split('~'), [, head, , stem, , many] = /^([^/:=+]+)(\/([^:=+]+))?(:([^=+]+))?/.exec(lead), say = x => x?.replace(/[=+]/g, '').replaceAll('_', ' ') ?? null;
  return { word: say(head), tail: say(tail), stem: stem ?? null, many: say(many), fixed: text.includes('='), plural: text.includes('+'), adj };
}

export function gender(word, { fixed, plural, adj } = {}) {
  const w = norm(word), last = w.at(-1);
  if (plural) return 'p';
  if (adj) return /(ая|яя)$/.test(w) ? 'f' : /(ое|ее)$/.test(w) ? 'n' : 'm';
  if (fixed) return /[оеиую]$/.test(w) ? 'n' : 'm';
  if (last === 'ь') return soft.has(w) || /(тель|арь)$/.test(w) ? 'm' : 'f';
  if ('ая'.includes(last)) return MASCA.has(w) ? 'm' : /^(время|племя|семя|пламя|имя|знамя|темя|стремя|вымя|бремя)$/.test(w) ? 'n' : 'f';
  return 'ое'.includes(last) ? 'n' : 'm';
}

// Все падежи: { sg: [им, род, дат, вин, твор, пред], pl: […] }. В каждой ячейке список вариантов.
export function decline(raw) {
  const e = typeof raw === 'string' ? entry(raw) : raw; if (e.tail || e.word.includes(' ')) return phrase(e);
  const w = norm(e.word), g = gender(w, e), same = [w], last = w.at(-1);
  if (e.fixed) return { gender: g, sg: Array(6).fill(same), pl: Array(6).fill(same), many: e.word };
  if (e.adj) {
    const s = w.replace(/(ый|ий|ой|ая|яя|ое|ее)$/, ''), all = (...ends) => ends.map(x => s + x), many = s + (/[гкхжшчщ]$/.test(s) || /(ий|яя|ее)$/.test(w) ? 'ие' : 'ые');
    return { gender: g, many: yo(e.word, many), sg: [same, all('ого', 'его', 'ой', 'ей'), all('ому', 'ему', 'ой', 'ей'), all('ого', 'его', 'ую', 'юю', 'ое', 'ее'), all('ым', 'им', 'ой', 'ей'), all('ом', 'ем', 'ой', 'ей')], pl: [[many], all('ых', 'их'), all('ым', 'им'), all('ых', 'их', 'ые', 'ие'), all('ыми', 'ими'), all('ых', 'их')] };
  }
  let sg, many;
  if (e.plural) { many = w; sg = Array(6).fill([]); }
  else if (last === 'я' && g === 'n') { const s = w.slice(0, -1) + 'ен'; sg = [same, [s + 'и'], [s + 'и'], same, [s + 'ем'], [s + 'и']]; many = s + 'а'; }
  else if ('ая'.includes(last)) {
    const s = w.slice(0, -1), hard = last === 'а', i = !hard || KG.includes(s.at(-1)) ? 'и' : 'ы', ia = !hard && s.at(-1) === 'и';
    sg = [same, [s + i], [s + (ia ? 'и' : 'е')], [s + (hard ? 'у' : 'ю')], hard ? [s + 'ой', s + 'ей', s + 'ою'] : [s + 'ей', s + 'ею'], [s + (ia ? 'и' : 'е')]]; many = s + i;
  } else if ('ое'.includes(last)) {
    const s = w.slice(0, -1), hard = last === 'о' || HUSH.includes(s.at(-1)), a = hard ? 'а' : 'я';
    sg = [same, [s + a], [s + (hard ? 'у' : 'ю')], same, [s + 'ом', s + 'ем'], [s + (s.at(-1) === 'и' ? 'и' : 'е')]]; many = /[чшж]ко$|ико$/.test(w) ? s + 'и' : s + a;
  } else if (last === 'ь' && g === 'f') {
    const s = e.stem ? norm(e.stem) : w.slice(0, -1); sg = [same, [s + 'и'], [s + 'и'], same, [w + 'ю', s + 'ью'], [s + 'и']]; many = s + 'и';
  } else {
    // Мужской род. Беглая гласная: щенок → щенка, отец → отца. Кто её не теряет, перечислен в FIRM
    const cut = 'йь'.includes(last); let s = e.stem ? norm(e.stem) : cut ? w.slice(0, -1) : w;
    if (!e.stem && !firm.has(w) && w.length > 3) {
      if (new RegExp(`[^${V}][ое]к$`).test(w)) s = w.slice(0, -2) + 'к'; else if (new RegExp(`[^${V}]ец$`).test(w)) s = w.slice(0, -2) + 'ц'; else if (new RegExp(`[${V}]ец$`).test(w)) s = w.slice(0, -2) + 'йц';
    }
    const [a, u, om, eh] = cut ? ['я', 'ю', 'ем', 'е'] : ['а', 'у', 'ом', 'е'];
    sg = [same, [s + a, s + u], [s + u], [w, s + a], [s + om, s + 'ем', s + 'ом'], [s + eh, ...(cut && s.at(-1) === 'и' ? [s + 'и'] : []), s + u]];
    many = YOUNG.test(w) ? w.replace(/(е|о)нок$/, (_, v) => v === 'о' ? 'ата' : 'ята') : /[ая]нин$/.test(w) ? w.slice(0, -2) + 'е' : s + (cut || KG.includes(s.at(-1)) ? 'и' : 'ы');
  }
  if (e.many) many = norm(e.many);
  const root = many.replace(/[аяыие]$/, ''), mild = /ья$/.test(many) || /[яи]$/.test(many) && !KG.includes(root.at(-1)), am = mild ? 'я' : 'а', gens = new Set([root + 'ов', root + 'ев', root + 'ей', root, root + 'ь', root + 'й']);
  if (new RegExp(`[^${V}ьй][^${V}ьй]$`).test(root)) for (const v of 'ое') gens.add(root.slice(0, -1) + v + root.at(-1)); // тарелка → тарелок, кошка → кошек
  if (/[ьй][^аеиоуыэюяьй]$/.test(root)) gens.add(root.slice(0, -2) + 'е' + root.at(-1)); // копейка → копеек
  if (root.endsWith('ь')) gens.add(root.slice(0, -1) + 'ей').add(root.slice(0, -1) + 'ий'); // свинья → свиней
  if (many === 'люди') gens.add('людей').add('человек'); if (many === 'дети') gens.add('детей').add('детьми');
  return { gender: g, sg, pl: [[many], [...gens], [root + am + 'м'], [many, ...gens], [root + am + 'ми', root + 'ьми'], [root + am + 'х']], many: e.many ?? yo(e.word, many) };
}
// Несколько слов подряд: прилагательные склоняются вместе с последним словом, хвост после «~» не меняется
function phrase(e) {
  if (e.fixed) return { gender: 'n', sg: Array(6).fill([norm(full(e))]), pl: Array(6).fill([norm(full(e))]), many: full(e) };
  const parts = e.word.split(' '), head = decline({ ...e, word: parts.at(-1), tail: null, many: e.many?.split(' ').at(-1) ?? null }), fore = parts.slice(0, -1).map(w => isAdj(w) ? { ...decline({ word: w, adj: true }), adj: true } : decline(w));
  const mix = (num, i) => [...fore, head].reduce((list, d) => list.flatMap(a => d[num][i].map(b => a ? a + ' ' + b : b)), ['']).map(x => e.tail ? x + ' ' + norm(e.tail) : x);
  const many = e.many ?? [...parts.slice(0, -1).map((w, i) => fore[i].adj ? adjective(w, 'p') : fore[i].many), head.many].join(' ');
  return { gender: head.gender, sg: [0, 1, 2, 3, 4, 5].map(i => mix('sg', i)), pl: [0, 1, 2, 3, 4, 5].map(i => mix('pl', i)), many: e.tail ? many + ' ' + e.tail : many };
}
export const full = e => e.tail ? e.word + ' ' + e.tail : e.word;
// Во множественном «ё» остаётся там, где была: самолёт → самолёты
const yo = (word, many) => { const at = word.toLowerCase().indexOf('ё'); return at >= 0 && many[at] === 'е' && many.length > at + 1 && !/(ата|ята)$/.test(many) ? many.slice(0, at) + 'ё' + many.slice(at + 1) : many; };

/* ---------- прилагательные ---------- */
const ADJ = /(ыми|ими|ого|его|ому|ему|ый|ий|ой|ая|яя|ое|ее|ые|ие|ым|им|ом|ем|ую|юю|ых|их|ей|ою|ею)$/;
const stressed = new Set(STRESSED.map(norm)), YE = /(лис|медвеж|волч|птич|рыб|коз|заяч|кошач|собач|охотнич)$/;
export const isAdj = w => { const n = norm(w); return n.length > 4 && ADJ.test(n); };
// «белых» + медведи → «белые», «злого» + волк → «злой». Не похоже на прилагательное: вернёт null
export function adjective(form, g) {
  const n = String(form).toLowerCase(), m = ADJ.exec(n); if (!m) return null;
  const s = n.slice(0, -m[0].length), end = m[0], hush = /[гкхжшчщ]$/.test(s); if (s.length < 2) return null;
  const mild = !hush && /^(яя|юю|ее|его|ему|ий|ие|их|им|ими)$/.test(end);
  if (g === 'p') return s + (mild || hush ? 'ие' : 'ые');
  if (g === 'f') return s + (YE.test(s) && !hush ? 'ья' : mild ? 'яя' : 'ая');
  if (g === 'n') return s + (mild ? 'ее' : 'ое');
  return s + (stressed.has(norm(s)) ? 'ой' : mild || hush ? 'ий' : 'ый');
}

/* ---------- слоги ---------- */
const VOWEL = /[аеёиоуыэюяіїєaeiouy]/i;
export function syllables(word) {
  const w = String(word), at = [...w].map((c, i) => VOWEL.test(c) ? i : -1).filter(i => i >= 0); if (at.length < 2) return [w];
  const out = []; let from = 0;
  for (let k = 0; k + 1 < at.length; k++) {
    // Согласная между гласными уходит вперёд, а «й» и звонкие остаются при своей гласной: май-ка, кар-та
    const gap = at[k + 1] - at[k] - 1, first = w[at[k] + 1]?.toLowerCase(); let cut = at[k] + 1 + (gap <= 1 ? 0 : 'йрлмн'.includes(first) || gap > 2 ? 1 : 0);
    while ('ьъ'.includes(w[cut]?.toLowerCase() ?? '-')) cut++;
    out.push(w.slice(from, cut)); from = cut;
  }
  out.push(w.slice(from)); return out;
}
export const vowels = s => [...String(s)].filter(c => VOWEL.test(c)).length;

/* ---------- как слышится, так и пишется: «пенгвин», «сабака», «медветь» ---------- */
const DEAF = { б: 'п', в: 'ф', г: 'к', д: 'т', ж: 'ш', з: 'с' };
export function sound(word) {
  const s = norm(word).replace(/[^а-яіїєґў]/g, '').replace(/[тд]ь?ся$/, 'ца').replace(/[ьъ]/g, '').replace(/стн/g, 'сн').replace(/здн/g, 'зн').replace(/сч|зч/g, 'щ').replace(/[оа]/g, 'а').replace(/[еиыэяіїє]/g, 'и').replace(/ю/g, 'у');
  return [...s].map((c, i, a) => DEAF[c] && (i === a.length - 1 || 'пфктшсчщцх'.includes(a[i + 1])) ? DEAF[c] : c).join('').replace(/(.)\1+/g, '$1');
}
// Отличаются на одну букву: лишняя, пропущенная, не та или две соседние поменялись местами
export function near(a, b) {
  if (a === b) return true; const d = a.length - b.length; if (Math.abs(d) > 1) return false;
  let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (d === 1) return a.slice(i + 1) === b.slice(i); if (d === -1) return a.slice(i) === b.slice(i + 1);
  return a.slice(i + 1) === b.slice(i + 1) || a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}
