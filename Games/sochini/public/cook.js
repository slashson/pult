// Шаг «рассказ → рецепт партии». Единственное место, где игра что-то понимает в словах.
// Придёт настоящая модель, она заменит cook(): тот же вход, тот же рецепт из recipe.js, остальное не изменится.
//
// Как это устроено. read() находит в рассказе знакомые слова в любом падеже, а незнакомые узнаёт по окончанию и соседям.
// Глаголы выбирают заготовки, существительные дают героев, врага, вещи и места, настроение меняет цвет, музыку и темп.
// Слово игрока идёт на экран в именительном падеже, если оно есть в словаре, и ровно так, как написано, если нет.
import * as W from './words.js';
import { norm, cap, entry, full, decline, isAdj, adjective, vowels, sound } from './grammar.js';
import { clean, rude } from './clean.js';
import { luck } from './luck.js';
import { mend, GAMES } from './recipe.js';

/* ---------- указатель: любая форма слова → что это ---------- */
const split = s => s.split(/\s+/).filter(Boolean), RANK = { name: 1.5, place: 2, genre: 2, who: 3, foe: 3, item: 2.5, idea: 1 };
// Формы, которые чаще оказываются другим словом: «ели», «стали», «дали»
const TRAP = new Set(split('ели пили мели дали стали пали вари носи жила мыли суй рой пой бей вей пей шей лей дуй пара пару мой мою мыло три стой дела делу деле вес веса вали топи души жали белила чистил рос жал жало кати клей рою пол лай лаять воля воли волю пошли села сели стоит стою туши лечу лечь лети суши уже ужа том тома толку бита били бит род родом вид виду виде часть части рад рада тот ток сам один зад задом раз разом крой пройти быт быть гол голом тип типа вон мат шел прост просто точка точку края край бок боком давка миг мигом стих мирно мира мир боле боли болит спали палит палили клади закон краю куча кучу куче верх верху под подом порой рысью пирами долг долго долгу плати плата платят прав право права начала начал конец конце'));
let INDEX = null;
function index() {
  if (INDEX) return INDEX;
  const lex = [], forms = new Map(), phrases = new Map(), sounds = new Map(), mass = new Set(W.MASS.map(norm)), stop = new Set([...W.STOP.map(norm), ...split(W.NEIGHBORS.stop).map(norm)]);
  const put = (map, key, hit) => { const list = map.get(key); if (!list) map.set(key, [hit]); else if (!list.some(h => h.it === hit.it && h.pl === hit.pl)) list.push(hit); };
  const add = (raw, data) => {
    const e = entry(raw), d = decline(raw), word = full(e), it = { id: lex.length, word, many: d.many, gender: d.gender, mass: mass.has(norm(word)), lead: e.tail ? e.word : null, ...data }; lex.push(it);
    (/^\p{Lu}/u.test(word) && data.role !== 'name' ? [d.sg] : [d.sg, d.pl]).forEach((num, pl) => num.forEach((list, at) => list.forEach((f, k) => {
      const hit = { it, pl: !!pl, at, base: at === 0, sure: k === 0 }, parts = f.split(' ');
      if (parts.length > 1) put(phrases, parts[0], { ...hit, rest: parts.slice(1), form: f }); else put(forms, f, hit);
      if (parts.length === 1 && f.length > 4 && k === 0 && data.role !== 'name') { const s = sound(f), old = sounds.get(s); if (!old) sounds.set(s, [f]); else if (!old.includes(f)) old.push(f); }
    })));
  };
  for (const [role, hint, list] of W.NOUNS) for (const w of split(list)) add(w, { role, hints: hint ? hint.split(' ') : [] });
  for (const [kind, list] of W.PLACES) for (const w of split(list)) add(w, { role: 'place', place: kind, hints: [] });
  for (const [game, list] of W.GENRES) for (const w of split(list)) add(w, { role: 'genre', game, hints: [] });
  for (const w of split(W.NAMES)) add(w, { role: 'name', hints: [] });
  const hint = new Map(Object.entries(W.HINTS).map(([w, h]) => [norm(w), h.split(' ')])); for (const it of lex) if (hint.has(norm(it.word))) it.hints = [...it.hints, ...hint.get(norm(it.word))];
  // Корни глаголов лежат по первым двум буквам
  const roots = new Map(); for (const [game, list] of Object.entries(W.DEEDS)) for (const r of split(list)) { const m = /^(.*?)(\d?)$/.exec(norm(r)), key = m[1].slice(0, 2); if (!roots.has(key)) roots.set(key, []); roots.get(key).push({ root: m[1], game, w: m[2] ? +m[2] * .34 : 1 }); }
  const kin = new Map(); for (const [game, list] of Object.entries(W.NEIGHBORS)) if (GAMES.includes(game)) for (const r of split(list)) kin.set(norm(r), game);
  const pairs = (s, key = norm) => new Map(split(s).map(x => { const i = x.indexOf(':'); return [key(x.slice(0, i)), norm(x.slice(i + 1).replaceAll('_', ' '))]; })), bare = w => w.replace(/\ufe0f/g, '');
  const moods = Object.entries(W.MOODS).flatMap(([mood, list]) => split(list).map(x => x[0] === '=' ? { mood, word: norm(x.slice(1)) } : { mood, root: norm(x) }));
  return INDEX = { lex, forms, phrases, sounds, stop, roots, kin, neighbors: pairs(W.NEIGHBORS.words), moods, hush: new Set([...stop].filter(w => w.length > 3).map(sound)),
    english: pairs(W.ENGLISH, s => s.toLowerCase()), englishDeed: new Map(Object.entries(W.ENGLISH_DEEDS).flatMap(([g, l]) => split(l).map(w => [w, g]))), englishStop: new Set(split(W.ENGLISH_STOP)),
    emoji: pairs(W.EMOJI, bare), emojiDeed: new Map(Object.entries(W.EMOJI_DEEDS).flatMap(([g, l]) => split(l).map(w => [bare(w), g]))) };
}

/* ---------- глаголы ---------- */
const BEFORE = split('по за на вы про при пере под подо с со из ис раз рас от ото до у о об обо в во вз вс не недо воз вос'); BEFORE.unshift('');
const NOT_DEED = new Set(split('естественно полетать получает получилось получился понятно поняла помню решетка решетки стоимость стоит голова головой головы голове голову головами домой должно бритва бритвы вариант варианты заводной завод завтра готово готова готов готовы кончается кончился кончились кончилось остальные последний смелый смело лежачий'));
function deed(w) {
  const { roots, kin } = index(); if (NOT_DEED.has(w) || w.length < 3) return null; for (const [r, game] of kin) if (r.length > 3 && w.startsWith(r)) return { game, games: { [game]: 1 }, root: r };
  let best = null;
  for (const pre of BEFORE) { if (!w.startsWith(pre)) continue; const rest = w.slice(pre.length);
    for (const r of roots.get(rest.slice(0, 2)) ?? []) { if (!rest.startsWith(r.root)) continue; const len = r.root.length, tail = rest.length - len; if (tail > (len > 4 ? 9 : len === 4 ? 6 : 3) || len < 4 && pre.length > 2) continue;
      const rank = len * 2 - pre.length; if (!best || rank > best.rank) best = { rank, root: pre + r.root, games: { [r.game]: r.w } }; else if (rank === best.rank && best.root === pre + r.root) best.games[r.game] = Math.max(best.games[r.game] ?? 0, r.w); }
  }
  if (best) best.game = Object.entries(best.games).sort((a, b) => b[1] - a[1])[0][0]; return best;
}
const VERBISH = /(шли|[зс]ли|[аяуеи]ю|ешь|ишь|ать|ять|еть|ить|оть|уть|ыть|сть|зть|чь|ти|ться|тся|ешь|ишь|ет|ют|ут|ит|ают|яют|уют|аем|яем|уем|ете|ите|ал|ала|али|ало|ял|яла|яли|ил|ила|или|ило|ел|ела|ели|ело|ул|ула|ули|йте)$/, VERB = { test: w => VERBISH.test(w.replace(/(ся|сь)$/, '')) || /(ться|тся|лся|лась|лись|лось|йся|мся)$/.test(w) };
const NOUNISH = /(ость|ести|тель|ник|ница|щик|чик|ция|ение|ание|ство|изм|ист|ек|ок|ка|ки)$/;

/* ---------- опечатки ---------- */
const ROWS = ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю'], NEXT = {}; ROWS.forEach((row, y) => [...row].forEach((c, x) => { NEXT[c] = [row[x - 1], row[x + 1], ...[y - 1, y + 1].flatMap(v => ROWS[v] ? [ROWS[v][x + (v < y ? 0 : -1)], ROWS[v][x + (v < y ? 1 : 0)]] : [])].filter(Boolean); }));
const ABC = 'ьеоаинтсрвлкмдпуяыбзгчйхжшюцщэфъ', TWIN = ['ое', 'оа', 'еи', 'бп', 'дт', 'гк', 'гх', 'кх', 'жш', 'зс', 'вф', 'шщ', 'чщ', 'цс', 'ыи', 'ую', 'ая'], pairs2 = c => TWIN.filter(t => t.includes(c)).map(t => t.replace(c, ''));
// Как слышится: «сабака», «медветь». Соседняя клавиша: «рвба». Пропущенная, лишняя или переставленная буква: «пингивн»
function typo(n) {
  const { forms, sounds } = index(), ok = f => forms.get(f)?.some(h => h.sure && h.it.role !== 'name'), at = (i, c, cut = 1) => n.slice(0, i) + c + n.slice(i + cut);
  const same = n.length > 4 ? sounds.get(sound(n))?.find(f => vowels(f) === vowels(n) && Math.abs(f.length - n.length) < 3) : null; if (same) return same;
  if (n.length > 4) for (let i = 0; i < n.length; i++) for (const c of [...(NEXT[n[i]] ?? []), ...(n.length > 5 ? pairs2(n[i]) : [])]) if (ok(at(i, c))) return at(i, c);
  if (n.length > 6) { for (let i = 1; i < n.length; i++) { if (ok(at(i, ''))) return at(i, ''); if (i + 1 < n.length && ok(at(i, n[i + 1] + n[i], 2))) return at(i, n[i + 1] + n[i], 2); } for (const c of ABC) for (let i = n.length; i > 0; i--) if (ok(at(i, c, 0))) return at(i, c, 0); }
  return null;
}
// То же для глаголов: «спосала», «угодай»
const slip = n => { if (n.length < 5) return null; for (let i = 0; i < n.length; i++) for (const [a, b] of ['оа', 'ао', 'еи', 'ие', 'дт', 'тд', 'зс', 'сз']) if (n[i] === a) { const d = deed(n.slice(0, i) + b + n.slice(i + 1)); if (d && d.root.length > 4) return d; } return null; };

/* ---------- текст до разбора ---------- */
const KEYS = Object.fromEntries([...'qwertyuiop[]asdfghjkl;\'zxcvbnm,.`'].map((c, i) => [c, [...'йцукенгшщзхъфывапролджэячсмитьбюё'][i]]));
const TRANSLIT = split('tsya:тся shch:щ sch:щ zh:ж kh:х ts:ц ch:ч sh:ш yu:ю ya:я yo:ё ye:е ju:ю ja:я jo:ё ia:ия iu:ию a:а b:б v:в g:г d:д e:е z:з i:и j:й k:к l:л m:м n:н o:о p:п r:р s:с t:т u:у f:ф h:х c:к y:ы w:в x:кс q:к \':ь').map(x => x.split(':'));
const swapKeys = s => [...s].map(c => { const r = KEYS[c.toLowerCase()]; return r ? c === c.toLowerCase() ? r : r.toUpperCase() : c; }).join('');
const translit = s => s.replace(/[a-z']+/gi, w => { let out = '', rest = w; while (rest) { const [from, to] = TRANSLIT.find(([k]) => rest.toLowerCase().startsWith(k)) ?? [rest[0], rest[0]]; out += rest[0] === rest[0].toLowerCase() ? to : cap(to); rest = rest.slice(from.length); } return out; }).replace(/(?<=[аеиоуыэюя])ы(?=\s|$|[.,!?])/gi, 'й');
const known = w => { const { forms, stop } = index(), n = norm(w); return stop.has(n) || forms.has(n) || !!deed(n); };
const share = s => { const list = s.match(/[а-яё-]+/gi) ?? []; return list.length ? list.filter(known).length / list.length : 0; };
const GLUE = 14, LETTER = 'аивксуоя';
// «мырыцаринаослах» → «мы рыцари на ослах»: режем слипшееся на знакомые слова, длинное ценнее
function unglue(w) {
  const { forms, stop } = index(), n = norm(w), cost = [0], from = [0]; if (forms.has(n) || deed(n)?.root.length > 5) return w;
  for (let i = 1; i <= n.length; i++) { cost[i] = cost[i - 1] - 4; from[i] = i - 1; for (let len = 1; len <= Math.min(14, i); len++) { const part = n.slice(i - len, i), ok = len === 1 ? LETTER.includes(part) : stop.has(part) || len > 2 && forms.has(part) || len > 3 && VERB.test(part) && !!deed(part); if (!ok) continue; const c = cost[i - len] + (len === 1 ? -1.5 : len * len * .5); if (c > cost[i]) { cost[i] = c; from[i] = i - len; } } }
  const out = []; let bad = 0; for (let i = n.length; i > 0; i = from[i]) { out.unshift(w.slice(from[i], i)); if (i - from[i] === 1 && !LETTER.includes(n[from[i]])) bad++; }
  return bad > n.length * .15 || out.length < 3 ? w : out.join(' ');
}
const SIGNS = [[/\s*восклицательный знак/gi, '!'], [/\s*вопросительный знак/gi, '?'], [/\s*двоеточие/gi, ':'], [/\s*многоточие/gi, '…'], [/\s*(новая|новой) (строка|строки|строчка)/gi, '.'], [/\s*запятая/gi, ','], [/\s*точка/gi, '.']];
export function prepare(raw) {
  let s = String(raw ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, ' ').replace(/[\u200b\u200e\u200f\u202a-\u202e\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 400);
  const latin = (s.match(/[a-z]/gi) ?? []).length, russian = (s.match(/[а-яёіїєґў]/gi) ?? []).length;
  if (latin > 5 && latin > russian * 2) { const { english, englishStop, englishDeed } = index(), words = s.toLowerCase().match(/[a-z']+/g) ?? [], eng = words.filter(w => english.has(w) || englishStop.has(w) || englishDeed.has(w)).length / words.length; if (eng < .4) { const keys = swapKeys(s), letters = translit(s), a = share(keys), b = share(letters); if (Math.max(a, b) > .45) s = a > b ? keys : letters; } }
  // Надиктованные знаки: «игра такая двоеточие», но одинокая «точка на карте» остаётся
  if (SIGNS.reduce((n, [re]) => n + (s.match(re) ?? []).length, 0) > 2) for (const [re, to] of SIGNS) s = s.replace(re, to);
  s = s.replace(/[а-яё]+/gi, w => w.length > GLUE ? unglue(w) : w);
  return clean(s).text;
}

/* ---------- разбор одного рассказа ---------- */
const GENERIC = new Set(split('друг подруга человек люди ребенок ребята дети день время год дело команда место конец начало число сторона рука раз работа город дом мама папа час жизнь минута история сцена вещь толпа народ слово номер буква правда мир группа страна товар ум вход выход цена победа герой злодей враг противник соперник монстр жилец житель сон').map(norm));
const WHO = new Set(split('я мы ты вы он она оно они кто')), HERE = new Set(split('в во на из с со под подо над за у около возле через по внутри к ко до от')), GEN = new Set(split('без из от до у для около против с со возле вокруг кроме после среди из-под из-за нет нету мимо внутри много мало сколько несколько')), FEAR = new Set(['против', 'от']), COUNT = new Set(split('два две три четыре оба обе 2 3 4'));
const NOT_ADJ = new Set(split('домой долой порой зимой весной собой тобой мной толпой ногой рукой рекой горой игрой водой едой бедой стой герой змей злодей музей копей скорей быстрей сильней умней веселей поскорей добрей хитрей живей одной другой какой такой самой всей этой той моей твоей своей нашей вашей чужой всем этим тем моим твоим своим нашим вашим чем совсем затем зачем никем ничем прием объем подъем заем водоем едим летим сидим спим хотим кричим бежим лежим держим смотрим горим идем поем поедем пойдем найдем будем знаем делаем играем живем можем ждем берем его него моего твоего своего всего сего чего ничего кого никого того этого нашего вашего одного самого ему нему кому тому этому всему моему твоему потому почему поэтому ихний свой твой мой какие такие всякие другие многие некоторые остальные последние первый второй третий четвертый пятый шестой седьмой восьмой девятый десятый все еще уже тоже далее ниже выше ближе хуже лучше больше меньше старше').map(norm));
const EMO = /\p{Extended_Pictographic}(?:\ufe0f|\u200d\p{Extended_Pictographic}|\p{Emoji_Modifier})*/u, TOKEN = new RegExp(`${EMO.source}|[\\p{L}\\p{M}\\d]+(?:['’\\-][\\p{L}\\p{M}\\d]+)*`, 'gu');
const BASE = { who: 5, foe: 5, name: 4.7, item: 4, unknown: 3.7, genre: 3.6, place: 3.2, deed: 3, idea: 2.6, adj: 1.3, other: .8 };

export function read(raw) {
  const ix = index(), text = prepare(raw), tokens = [], said = new Set(), games = {}, moods = {}, vote = (o, k, w) => { o[k] = (o[k] ?? 0) + w; };
  for (const m of text.matchAll(TOKEN)) tokens.push({ raw: m[0], n: norm(m[0]), at: m.index, to: m.index + m[0].length, kind: null });
  const no = i => tokens[i - 1]?.n === 'без' || tokens[i - 1]?.kind === 'adj' && tokens[i - 2]?.n === 'без', start = i => i === 0 || /[.!?…]/.test(text.slice(tokens[i - 1].to, tokens[i].at)), capital = t => /^\p{Lu}\p{Ll}/u.test(t.raw), low = t => cap(t.raw.toLowerCase());
  const pick = (hits, i, t) => {
    const prev = tokens[i - 1]?.n, gen = GEN.has(prev) || COUNT.has(prev);
    return hits.map(h => ({ h, s: RANK[h.it.role] + (h.base ? h.pl ? 1.6 : 2 : 0) + (h.sure ? .6 : 0) + (h.it.role === 'name' ? capital(t) && !start(i) ? 4 : capital(t) ? 1 : -1.5 : 0) + (!h.pl && gen && h.at === 1 ? 2.6 : 0) + (COUNT.has(prev) && !h.pl ? 1 : 0) - h.it.id * 1e-5 })).sort((a, b) => b.s - a.s)[0].h;
  };
  const noun = (t, hit, hits) => { t.kind = 'noun'; t.it = hit.it; t.play = hits?.find(h => h.it.game)?.it.game ?? hit.it.game; t.pl = hit.pl && !hit.it.mass; t.role = hit.it.role; t.case = hit.at; t.label = cap(t.pl ? hit.it.many : hit.it.word); t.gender = t.pl ? 'p' : hit.it.gender; };
  const find = word => ix.forms.get(word) ?? ix.phrases.get(word.split(' ')[0])?.filter(h => h.form === word);
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]; if (t.kind) continue;
    if (!/[\p{L}\d]/u.test(t.raw)) { // эмодзи
      const e = t.raw.replace(/\ufe0f|\p{Emoji_Modifier}/gu, ''), word = ix.emoji.get(e) ?? ix.emoji.get([...e][0]), game = ix.emojiDeed.get(e) ?? ix.emojiDeed.get([...e][0]); t.kind = 'emoji';
      if (word) { const hits = find(word); if (hits?.length) noun(t, pick(hits, i, t)); else { t.kind = 'noun'; t.role = 'item'; t.label = cap(word); } t.emoji = true; } if (game) { t.game = game; vote(games, game, 1.2); } continue;
    }
    // Несколько слов подряд: «баба яга», «железный человек»
    const many = ix.phrases.get(t.n)?.filter(h => h.rest.every((w, k) => tokens[i + 1 + k]?.n === w && !/[.,!?]/.test(text.slice(tokens[i + k].to, tokens[i + 1 + k].at)))).sort((a, b) => b.rest.length - a.rest.length || b.base - a.base)[0];
    if (many) { noun(t, many); t.to = tokens[i + many.rest.length].to; t.raw = text.slice(t.at, t.to); for (let k = 1; k <= many.rest.length; k++) tokens[i + k].kind = 'part'; continue; }
    if (/^\d+$/.test(t.n) || ix.stop.has(t.n)) { t.kind = 'stop'; continue; }
    if (/^[a-z'’-]+$/i.test(t.raw)) {
      const w = t.raw.toLowerCase(), ru = ix.english.get(w), g = ix.englishDeed.get(w), hits = ix.forms.get(w) ?? (ru && find(ru)); if (ix.englishStop.has(w)) { t.kind = 'stop'; continue; }
      if (hits?.length) { noun(t, pick(hits, i, t), hits); t.label = t.raw.length < 5 && t.raw === t.raw.toUpperCase() ? t.raw : cap(w); t.foreign = true; } if (g) { t.game = g; t.kind ??= 'deed'; vote(games, g, 1.4); if (t.kind === 'deed') t.label = cap(w); } if (!t.kind) { t.kind = 'noun'; t.role = 'unknown'; t.label = cap(w); } continue;
    }
    const kin = ix.neighbors.get(t.n); if (kin && ix.forms.has(kin) && !ix.forms.has(t.n)) { noun(t, pick(ix.forms.get(kin), i, t)); t.label = low(t); t.foreign = true; continue; }
    const n = t.n; let act = deed(n), hits = TRAP.has(n) && tokens.length > 2 ? null : ix.forms.get(n)?.filter(h => h.it.role !== 'name' || capital(t) || h.base || !ix.forms.get(n).some(x => x.it.role !== 'name'));
    if (!hits && n.includes('-')) { const parts = n.split('-'), all = parts.map(p => ix.forms.get(p)).filter(Boolean).map(h => pick(h, i, t)).sort((a, b) => RANK[b.it.role] - RANK[a.it.role]); hits = ix.forms.get(parts.join('')) ?? (all.length ? [all[0]] : null); if (hits) { noun(t, pick(hits, i, t)); if (n !== norm(t.label)) t.label = low(t); if (capital(t) && ['в', 'из', 'до'].includes(tokens[i - 1]?.n)) t.role = 'place'; continue; } }
    // Глагол и существительное совпали: точная форма слова сильнее корня, но действие тоже учтём
    if (hits) { const hit = pick(hits, i, t); noun(t, hit, hits); if (act && !t.play && !no(i) && act.root.length >= 4) { t.hint = act.game; vote(games, act.game, .6); } continue; }
    if (TRAP.has(n) || n.length > 3 && !act && ix.hush.has(sound(n))) { t.kind = 'stop'; continue; }
    const before = tokens[i - 1]?.n, action = VERB.test(n) && !NOUNISH.test(n) && !(capital(t) && !start(i)) || /([аяуыюе]ем|[вдсзрлмтпб]им|[а-я]{2}ят)$/.test(n) || WHO.has(before) && /([еиаяую][мтшю]|ешь|ишь|[аяиуеыо]л[аио]?|[чшжл][уи])$/.test(n);
    if (!act && !(capital(t) && !start(i)) && !(action && n.length < 8)) { const form = typo(n); if (form && !(VERB.test(n) && n.length < 7)) { const hits = ix.forms.get(form).filter(h => h.it.role !== 'name' && h.sure); noun(t, pick(hits, i, t), hits); t.mended = true; continue; } } if (!act) act = slip(n);
    const like = isAdj(t.raw) && !NOT_ADJ.has(n) && !(action && !/(к|г|х|н|ч|щ|ш|ж)им$/.test(n)) && !/[нтл]ие$/.test(n);
    if (act && !(like && act.root.length < n.length && /(н|ск|ов|ев|ив|ист|чат)(ый|ой|ий|ая|ое|ые|их|ых|ым|им|ому|ого|ую|ыми|ими)$/.test(n))) { t.kind = 'deed'; t.game = act.game; t.label = low(t); const again = said.has(act.root) ? .3 : 1; said.add(act.root); for (const [g, w] of Object.entries(act.games)) vote(games, g, w * again * (tokens[i - 1]?.n === 'не' ? .5 : 1.5)); continue; }
    if (like) { t.kind = 'adj'; t.label = low(t); continue; }
    if (action) { t.kind = 'verb'; t.label = low(t); continue; }
    if (n.length < 3 || /^(.)\1+$/.test(n) || vowels(n) === 0) { t.kind = 'odd'; t.label = low(t); continue; }
    if (/([нкхвтсл]о|ше|же|че|ски)$/.test(n) && !capital(t)) { t.kind = 'other'; t.label = low(t); continue; } // громко, выше, по-пиратски
    // Незнакомое слово берём как написано. С предлогом перед именем собственным это место
    const prev = tokens[i - 1]; t.kind = 'noun'; t.wild = true; t.label = t.raw === t.raw.toUpperCase() && t.raw.length > 4 ? low(t) : cap(t.raw); t.role = capital(t) && !start(i) ? prev && ['в', 'из', 'на', 'под', 'до'].includes(prev.n) ? 'place' : 'name' : 'unknown';
    const lead = prev?.kind === 'adj' ? tokens[i - 2] : prev; t.gen = !!lead && (GEN.has(lead.n) && lead.n !== 'с' && lead.n !== 'со' && /[бвгджзклмнпрстфхцчшщ]а$/.test(n) && 1 || capital(t) && prev.n === 'в' && /ске$/.test(n) && 1 || capital(t) && ['с', 'со'].includes(prev.n) && /[бвгджзклмнпрстфхцчшщ]ом$/.test(n) && 2); if (t.gen) t.label = [...t.label].slice(0, -t.gen).join(''); // «против Таноса», «из Урюпинска»: род ясен по предлогу, поэтому отрезаем уверенно
    t.loose = !t.gen && !!prev && (HERE.has(prev.n) || ['noun', 'deed', 'verb'].includes(prev.kind)) && !/[бвгджзклмнпрстфхцчшщ]$/.test(n);
  }
  tokens.forEach((t, i) => { const next = tokens[i + 1]; if (t.kind === 'noun' && t.it && isAdj(t.it.word) && next?.kind === 'noun' && !t.raw.includes(' ') && !/[.,!?]/.test(text.slice(t.to, next.at))) { t.kind = 'adj'; t.it = null; } });
  tokens.forEach((t, i) => { if (t.kind !== 'noun' || !t.it) return; t.no = no(i); if (t.no) return; if (t.play) { vote(games, t.play, 3); t.game = t.play; } t.it.hints.forEach((g, k) => vote(games, g, (g === 'boss' ? .5 : k ? .5 : .9) * (tokens.length < 3 ? 1.8 : 1))); });
  // «кот против ёлки», «чтоб Вадим не выиграл»: слова служебные, а смысл понятен
  if (/(^|[^а-яё])(против|vs)([^а-яё]|$)|🆚/i.test(text)) { vote(games, 'boss', 1.6); vote(games, 'vote', .7); } if (/выигра|победит/i.test(text)) { vote(games, 'race', .6); vote(games, 'boss', .5); } if (/тихо|тихонько|молча|на цыпочках/i.test(text)) { vote(games, 'greedy', .8); vote(games, 'grab', .5); }
  for (const t of tokens) for (const m of ix.moods) if (m.word ? t.n === m.word : t.n.startsWith(m.root) && m.root.length > 2) { vote(moods, m.mood, m.word ? 1.5 : 1); break; }
  if (/!{2,}/.test(text) || text.length > 8 && text === text.toUpperCase() && /\p{L}/u.test(text)) vote(moods, 'mad', .8); if (/\){2,}|:\)|😂|🤣/.test(text)) vote(moods, 'fun', .8);

  /* ---------- кто здесь кто ---------- */
  const words = [], seen = new Map();
  tokens.forEach((t, i) => {
    if (!t.label || ['part', 'odd', 'stop'].includes(t.kind)) return; const prev = tokens[i - 1], role = t.kind === 'noun' ? t.role : t.kind === 'deed' ? 'deed' : t.kind === 'adj' ? 'adj' : 'other', mine = prev?.n === 'я' || prev?.n === 'мы'; let s = BASE[role];
    if (GENERIC.has(norm(t.it?.word ?? t.n))) s -= 1.7;
    if (t.kind === 'noun') { if ((mine || ['типа', 'вы', 'ты'].includes(prev?.n)) && [0, 4, undefined].includes(t.case)) { s += mine ? 3 : 1.2; t.self = mine; } if (prev && FEAR.has(prev.n) || prev?.kind === 'adj' && FEAR.has(tokens[i - 2]?.n)) t.fear = true; if (t.case === 0) s += .5; if (t.game) s += .2; }
    if (t.no) s -= 2; if (t.wild && t.loose) s -= 1; if (t.label.length < 3) s -= 1.5; s -= .7 * t.at / Math.max(80, text.length);
    const key = t.it ? 'i' + t.it.id : norm(t.label), old = seen.get(key); if (old) { old.score += .5; return; }
    // «чёрный кот», «злого волка»: прилагательное ставим в именительный вместе со словом
    let long = t.label; if (t.kind === 'noun' && prev?.kind === 'adj' && t.gender && !t.foreign && !t.emoji && !/[.,!?]/.test(text.slice(prev.to, t.at))) { const a = t.case === 0 && !t.mended && /(ый|ий|ой|ая|яя|ое|ее|ые|ие)$/i.test(prev.raw) ? prev.raw.toLowerCase() : adjective(prev.raw, t.gender); if (a) long = cap(a) + ' ' + (/^\p{Lu}/u.test(t.it?.word ?? '') ? t.label : t.label.toLowerCase()); }
    const w = { label: t.label, long, role, at: t.at, to: t.to, score: s, it: t.it ?? null, pl: !!t.pl, gender: t.gender ?? null, game: t.game ?? t.hint ?? null, self: !!t.self, fear: !!t.fear && !t.no, wild: !!t.wild, raw: t.raw }; seen.set(key, w); words.push(w);
  });
  words.sort((a, b) => b.score - a.score || a.at - b.at);
  return { text, tokens, words, games, moods };
}
// Для пульта рассказчика: что уже поймано. Коротко, чтобы влезло в подпись
export function peek(raw) {
  const none = { who: null, deed: null, place: null, thing: null, count: 0 }; if (!String(raw ?? '').trim()) return none;
  const words = read(raw).words.filter(w => !rude(w.label)), first = (...roles) => words.find(w => roles.includes(w.role)), who = first('who', 'foe', 'name'), thing = words.find(w => ['item', 'unknown', 'idea', 'genre'].includes(w.role) && w !== who), say = w => w ? clip(w.label) : null;
  return { who: say(who), deed: say(first('deed') ?? first('genre')), place: say(first('place')), thing: say(thing), count: words.filter(w => w.role !== 'other' && w.role !== 'adj').length };
}

/* ---------- подписи ---------- */
// На кнопке помещается 12 знаков. Длинное режем по пробелу или дефису, иначе ставим многоточие
export const clip = (s, max = 12) => { if ([...s].length <= max) return s; const parts = s.split(/[ -]/); if (s.includes(' ') && parts.at(-1).length <= max && parts.at(-1).length > 2) return cap(parts.at(-1)); if (parts.length > 1 && parts[0].length <= max && parts[0].length > 2) return cap(parts[0]); return [...s].slice(0, max - 1).join('') + '…'; };
const button = w => [...w.label].length <= 12 ? w.label : w.it?.lead ? clip(cap(w.it.lead)) : w.pl && w.it && [...w.it.word].length <= 12 ? cap(w.it.word) : clip(w.label), low = s => s.replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase()), fit = (list, max) => list.find(s => [...s].length <= max) ?? clip(list.at(-1), max), quoted = s => `«${s}»`;
// Кусок рассказа, в котором больше всего пойманных слов. must: слово, которое обязано попасть
export function cut(text, max, words, must) {
  if (text.length <= max) return { text, from: 0, lead: 0 }; const stops = [0]; for (const m of text.matchAll(/\s+/g)) stops.push(m.index + m[0].length); let best = null;
  for (const from of stops) { let to = Math.min(text.length, from + max - 2); if (to < text.length) { const gap = text.lastIndexOf(' ', to); if (gap > from + max * .5) to = gap; } if (must && (must.at < from || must.to > to)) continue; let s = from === 0 || /[.!?…]\s*$/.test(text.slice(0, from)) ? 1.5 : 0; for (const w of words) if (w.at >= from && w.to <= to) s += w.score; if (!best || s > best.s) best = { s, from, to }; }
  best ??= { from: must?.at ?? 0, to: Math.min(text.length, (must?.at ?? 0) + max - 2) }; const body = text.slice(best.from, best.to).replace(/[\s,;:–-]+$/, ''), lead = best.from ? 1 : 0;
  return { text: (lead ? '…' : '') + body + (best.to < text.length && !/[.!?…]$/.test(body) ? '…' : ''), from: best.from, lead };
}

/* ---------- рецепт ---------- */
const EMPTY = [[/^(я )?(не|ни) ?(знаю|имею понятия|придумал|придумала)|^хз+$|без понятия|понятия не имею/i, 'Незнайка'], [/^[^\p{L}\p{N}\p{Extended_Pictographic}]*$/u, 'Молчун'], [/^(ничего|нет|неа|не хочу|не буду|лень|мне лень|пас|пропускаю|потом)$/i, 'Лентяй'], [/не лезет|пусто в голове|нет идей|не придумыва/i, 'Пустая голова']];
const NAMED = ['who', 'foe', 'item', 'unknown', 'place', 'genre', 'name', 'idea'];
const FEEL = { race: 'tap', grab: 'react', jump: 'time', catch: 'move', fake: 'draw', karaoke: 'time', quiz: 'think', greedy: 'hold', boss: 'words', vote: 'think' };
// stories: рассказы по порядку игроков, вместо пустого берём готовый рассказ Микрофона.
// seed: зерно случая. past: прошлая партия { games, heroes, title }. games: какие заготовки годятся. rounds: сколько раундов. names: имена игроков
export function cook(stories, { seed = 1, past = {}, games: allowed = GAMES, rounds = 4, names = [] } = {}) {
  const rnd = luck(seed), before = { games: past.games ?? [], heroes: (past.heroes ?? []).map(norm), title: past.title ?? '' }, tails = rnd.shuffle(W.TAILS), ready = rnd.shuffle(W.READY), shake = () => .75 + .5 * rnd.next();
  const people = stories.map((raw, i) => {
    const said = String(raw ?? '').trim(), given = !said; let r = read(said || ready[i % ready.length]), joke = null; const useful = r.words.filter(w => !['other', 'adj'].includes(w.role)).length; if (!useful) joke = EMPTY.find(([re]) => re.test(r.text))?.[1] ?? null;
    // Слов мало: Микрофон продолжает рассказ сам и не скрывает этого
    if (!given && useful < 3) {
      const own = r, tail = tails[i % tails.length], head = r.text.replace(/[\s.,;:–-]+$/, ''), base = head ? head + (/[!?…)]$/.test(head) ? ' ' : '. ') : ''; r = read(base + tail); r.tail = tail; r.body = base.length;
      for (const w of r.words) if (w.at >= base.length) { w.score -= 2.5; w.lent = true; } r.words.sort((a, b) => b.score - a.score); for (const g in r.games) r.games[g] = (own.games[g] ?? 0) + (r.games[g] - (own.games[g] ?? 0)) * .3;
    }
    return { i, r, joke, given, text: r.body === undefined ? r.text : r.text.slice(0, r.body).trim() };
  });
  /* герой: своё слово каждого. В повторной партии чаще другое */
  const taken = new Set();
  for (const p of people) {
    const { words } = p.r, bonus = { who: 5, foe: 4.6, name: 5.3, unknown: 3.4, item: 3, idea: 2, genre: 2, place: 1.6, deed: 1, adj: .8, other: .5 };
    const list = words.filter(w => !w.lent && !rude(w.label)).map(w => ({ w, s: bonus[w.role] + (w.self ? 3.5 : 0) - (GENERIC.has(norm(w.it?.word ?? w.label)) ? 1.4 : 0) + (w.score - BASE[w.role]) * .8 - (taken.has(norm(w.label)) ? 2.5 : 0) - (before.heroes.includes(norm(w.label)) ? 2.2 : 0) + rnd.next() * .5 })).sort((a, b) => b.s - a.s);
    // Ни одного слова: «ъ», «ааааа», «лвлвдв». Значит, это и есть герой
    const odd = p.r.tokens.filter(t => t.at < (p.r.body ?? 1e9) && t.kind !== 'part').sort((a, b) => b.raw.length - a.raw.length)[0], made = (label, at = -1, to = -1, gender = null) => ({ label, long: label, role: 'who', score: 5, at, to, it: null, gender, pl: false });
    p.hero = p.joke ? made(p.joke, -1, -1, 'm') : list[0]?.w ?? (odd ? made(cap(odd.raw.toLowerCase()), odd.at, odd.to) : made('Молчун', -1, -1, 'm')); taken.add(norm(p.hero.label));
    // На четырёх кнопках хочется разного: герой, вещь, действие, место
    const lean = { item: .6, unknown: .4, genre: .3, deed: .2, idea: -.2, adj: -2.5, other: -1 }, group = r => ({ foe: 'who', name: 'who', unknown: 'item', genre: 'deed' })[r] ?? r, four = [p.hero], roles = new Set([group(p.hero.role)]), rest = words.filter(w => w !== p.hero && !rude(w.label) && norm(w.label) !== norm(p.hero.label)).map(w => ({ w, s: w.score * shake() + (lean[w.role] ?? 0) })).sort((a, b) => b.s - a.s).map(x => x.w);
    for (const w of rest) if (four.length < 4 && !roles.has(group(w.role)) && !w.lent) { four.push(w); roles.add(group(w.role)); } for (const w of rest) if (four.length < 4 && !four.includes(w)) four.push(w); p.four = four;
  }

  /* общее: враг, вещи, место, настроение */
  const every = people.flatMap(p => p.r.words.filter(w => !rude(w.label)).map(w => ({ ...w, by: w.lent || p.given ? -1 : p.i, from: p.i, hero: w === p.hero, worth: w.score - (w.lent ? 3 : 0) - (p.given ? 1.5 : 0) })));
  const bad = every.filter(w => (w.role === 'foe' || w.fear) && NAMED.includes(w.role) && w.role !== 'place' && (!w.hero || people.length > 1)).map(w => ({ w, s: w.worth * shake() + (w.fear ? 2.5 : 0) + (w.role === 'foe' ? 1 : 0) - (w.hero ? 1.5 : 0) })).sort((a, b) => b.s - a.s)[0]?.w, angry = { m: 'Злой', f: 'Злая', n: 'Злое', p: 'Злые' }, thingy = rnd.shuffle(every.filter(w => w.role === 'item' && w.gender && !w.lent && !w.hero && [...w.label].length <= 11))[0];
  const foe = bad ? { word: fit([bad.long, bad.label], 16), by: bad.by, pl: bad.pl } : thingy ? { word: `${angry[thingy.gender]} ${thingy.label.toLowerCase()}`, by: thingy.by, pl: thingy.pl } : { word: rnd.pick(['Дракон', 'Мамонт', 'Троглодит', 'Ипотека', 'Понедельник']), by: -1, pl: false };
  const things = [], put = w => { const word = button(w); if (things.length < 8 && !things.some(t => norm(t.word) === norm(word)) && norm(word) !== norm(foe.word)) things.push({ word, by: w.by, gender: w.gender }); }, good = every.filter(w => ['item', 'unknown', 'idea', 'genre'].includes(w.role) && !w.hero);
  for (const p of rnd.shuffle(people)) { const w = good.filter(w => w.from === p.i).sort((a, b) => b.worth - a.worth)[0]; if (w) put(w); } for (const { w } of good.map(w => ({ w, s: w.worth * shake() })).sort((a, b) => b.s - a.s)) if (things.length < 6) put(w); for (const w of every) if (things.length < 4 && !w.hero && ['who', 'place', 'name'].includes(w.role)) put(w);
  const spots = every.filter(w => w.role === 'place').map(w => ({ w, s: (w.worth + (w.it ? 1 : 0)) * shake() })).sort((a, b) => b.s - a.s).map(x => x.w), spot = w => ({ kind: w.it?.place ?? 'stage', word: fit([w.long, w.label], 20), by: w.by }), place = spots[0] ? spot(spots[0]) : { kind: rnd.pick(['forest', 'space', 'city', 'sea', 'castle', 'park']), word: '', by: -1 };
  const feel = list => { const sum = {}; for (const p of list) for (const [m, w] of Object.entries(p.r.moods)) sum[m] = (sum[m] ?? 0) + Math.min(3, w); return Object.entries(sum).map(([m, w]) => [m, w * shake()]).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null; }, mood = feel(people) ?? rnd.pick(['fun', 'mad', 'fun', 'epic', 'mystery']);

  /* раунды: каждый хочет увидеть своё действие, а пульты пусть будут разными */
  const chosen = [], used = new Map(), wants = people.map(p => Object.fromEntries(GAMES.map(g => [g, Math.min(6, p.r.games[g] ?? 0) * (p.given ? .4 : 1)])));
  while (chosen.length < Math.min(rounds, allowed.length)) {
    const options = []; for (const game of allowed) if (!chosen.some(c => c.game === game)) for (const p of people) { const w = wants[p.i][game]; let s = w ? 2 + Math.min(3, w) : 0; if (used.has(p.i)) s *= .3 ** used.get(p.i); if (chosen.some(c => FEEL[c.game] === FEEL[game])) s *= .75; if (before.games.includes(game)) s *= .45; if (game === 'boss' && bad) s += .8; options.push({ game, by: w ? p.i : -1, s: (s + .12) * (.7 + .6 * rnd.next()) }); }
    const top = options.sort((a, b) => b.s - a.s)[0]; chosen.push(top); if (top.by >= 0) used.set(top.by, (used.get(top.by) ?? 0) + 1);
  }
  // Сидячие игры в середину, битва напоследок
  const line = rnd.shuffle(chosen.filter(c => c.game !== 'boss')), still = c => FEEL[c.game] === 'think'; if (still(line[0]) && line.some(c => !still(c))) line.push(line.shift()); if (line.length > 2 && still(line.at(-1))) line.splice(1 + rnd.int(line.length - 2), 0, line.pop()); if (chosen.some(c => c.game === 'boss')) line.push(chosen.find(c => c.game === 'boss'));
  const plan = line.map(c => {
    const p = people[c.by], act = p && (p.r.words.filter(w => w.game === c.game && !w.lent).sort((a, b) => (['deed', 'genre'].includes(b.role) ? 1 : 0) - (['deed', 'genre'].includes(a.role) ? 1 : 0) || b.score - a.score)[0] ?? p.r.words.find(w => w.it?.hints.includes(c.game) && !w.lent)); if (!act) return { game: c.game, by: -1, word: '', quote: '', mark: null, mood, place };
    const q = cut(p.text, 78, p.r.words, act), at = act.at - q.from + q.lead, own = spots.find(s => s.from === c.by);
    return { game: c.game, by: p.given ? -1 : c.by, word: act.label, quote: q.text, mark: [at, at + act.to - act.at], mood: feel([p]) ?? mood, place: own ? spot(own) : place };
  });

  /* рассказы для сборки: что подсвечено и на какую кнопку летит */
  const cards = people.map(p => { const own = p.r.words.filter(w => !w.lent), q = cut(p.text, 150, own), marks = own.filter(w => w.role !== 'other' && w.at >= q.from && w.to - q.from + q.lead <= q.text.length).map(w => [w.at - q.from + q.lead, w.to - q.from + q.lead, p.four.indexOf(w)]); return { hero: fit([p.hero.long, p.hero.label], 20), short: button(p.hero), words: p.four.map(button), quote: q.text, marks, tail: p.r.tail ?? '' }; });

  /* названия: слова только в именительном */
  const H = people.map(p => ({ t: fit([p.hero.long, p.hero.label], 20), s: p.hero.label, g: p.hero.pl ? 'p' : p.hero.gender, by: p.i })), I = things.length ? things.map(t => ({ t: t.word, g: t.gender, by: t.by })) : [{ t: foe.word, by: foe.by }], h = () => rnd.pick(H), it = x => { const list = I.filter(i => !x || i.by !== x.by && norm(i.t) !== norm(x.t)); return rnd.pick(list.length ? list : I); }, two = make => { if (H.length < 2) return null; const [a, b] = rnd.shuffle(H); return make(a, b); }, by = (o, make) => o.g ? make(o, { m: 0, f: 1, n: 2, p: 3 }[o.g]) : null;
  const MAKE = [() => { const a = h(); return `${a.t} и ${low(it(a).t)}`; }, () => `${it().t} или жизнь!`, () => `Где ${low(it().t)}?`, () => `Осторожно, ${low(foe.word)}!`, () => `Операция «${it().t}»`, () => `Сила, честь и ${low(it().t)}`, () => { const a = h(); return `${a.t}, ${low(it(a).t)} и немного паники`; }, () => `Мама, там ${low(h().t)}!`, () => { const a = h(); return `Это не ${low(a.s)}, это ${low(it(a).t)}!`; }, () => by(it(), (a, k) => `В начале ${['был', 'была', 'было', 'были'][k]} ${low(a.t)}`), () => place.word ? `${place.word}. Ночь. ${h().t}` : null, () => by(h(), (a, k) => `${['Последний', 'Последняя', 'Последнее', 'Последние'][k]} ${low(a.s)}`), () => by(it(), (a, k) => `${['Сплошной', 'Сплошная', 'Сплошное', 'Сплошные'][k]} ${low(a.t)}`), () => `Внезапно ${low(h().t)}`, () => `${h().t} навсегда`, () => two((a, b) => `${a.s} + ${low(b.s)} = ${low(it(a).t)}`), () => two((a, b) => `${a.s}, ${low(b.s)} и все-все-все`), () => `${it().t} всему голова`, () => `Тайна по имени ${h().t}`, () => `${h().t} 2: снова в деле`];
  const titles = []; for (const make of rnd.shuffle(MAKE)) { const t = make(); if (t && [...t].length <= 34 && titles.length < 4 && t !== before.title && !titles.includes(t)) titles.push(t); }

  return mend({ version: 1, title: titles[0], titles, mood, place, people: cards, foe: { word: foe.word, by: foe.by }, things: things.map(({ word, by }) => ({ word, by })), rounds: plan, ...asks(people, { rnd, names, things, foe, place, heroes: H }) }, { count: people.length, games: allowed, rounds, seed });
}

/* ---------- фразы для караоке, вопросы «Памяти», спорные вопросы «Сговора» ---------- */
const DANGLE = new Set(split('и а но в на с к у по за из от до не чтобы что как или бы же под над для то потом там'));
function asks(people, { rnd, names, things, foe, place, heroes }) {
  const pool = rnd.shuffle(people);
  // Кусок рассказа на 4–11 слогов, лучше со своим словом и без оборванного конца
  const sing = p => {
    const tokens = p.r.tokens.filter(t => t.at < p.text.length && /\p{L}/u.test(t.raw) && t.kind !== 'part'); let best = null;
    for (let a = 0; a < tokens.length; a++) for (let b = a, n = 0; b < Math.min(tokens.length, a + 7); b++) {
      n += Math.max(1, vowels(tokens[b].raw)); const line = p.text.slice(tokens[a].at, tokens[b].to); if (n > 11 || line.length > 38 || /[.!?…\d]/.test(line)) break; if (n < 4) continue;
      const s = p.r.words.filter(w => w.at >= tokens[a].at && w.to <= tokens[b].to && w.role !== 'other').length * 2 + (b === tokens.length - 1 || /^\s*[.,!?…]/.test(p.text.slice(tokens[b].to)) ? 1.5 : 0) + (a === 0 || /[.,!?…]\s*$/.test(p.text.slice(0, tokens[a].at)) ? 1 : 0) - (DANGLE.has(tokens[b].n) ? 4 : 0) - (DANGLE.has(tokens[a].n) ? .8 : 0) - Math.abs(n - 8) * .2 + rnd.next() * .8; if (!best || s > best.s) best = { s, line };
    }
    const w = clip(p.hero.label); return best ? cap(best.line) + '!' : rnd.pick([`Раз, два, ${low(w)}!`, `${w}, ${low(w)}, ${low(w)}!`, `${w}! Давай! ${w}!`]);
  };
  const lines = []; for (const p of [...pool, ...pool, ...pool]) { const text = sing(p); if (lines.length < 3 && [...text].length <= 40 && !lines.some(l => l.text === text)) lines.push({ text, by: p.given ? -1 : p.i }); }

  const quiz = [], add = (ask, right, wrong, by) => { const seen = new Set([norm(right)]), bad = rnd.shuffle(wrong).filter(w => w && !seen.has(norm(w)) && seen.add(norm(w))).slice(0, 3); if (bad.length < 2 || ask.length > 90 || quiz.length >= 4 || quiz.some(q => q.ask === ask)) return; const options = rnd.shuffle([right, ...bad]); quiz.push({ ask, options, right: options.indexOf(right), by }); };
  const own = p => p.r.words.filter(w => !w.lent && NAMED.includes(w.role) && !rude(w.label)), others = p => people.filter(q => q !== p).flatMap(q => own(q).slice(0, 4).map(button)), spare = rnd.shuffle(split(W.DECOYS).map(w => cap(w)));
  const blank = p => { const w = rnd.shuffle(own(p).slice(0, 4))[0]; if (!w) return; const q = cut(p.text, 62, p.r.words, w), at = w.at - q.from + q.lead, s = (q.text.slice(0, at) + '…' + q.text.slice(at + w.to - w.at)).replace(/[«»"]/g, '').replace(/…[.…]+/g, '…'); if (/\p{L}{3}/u.test(s)) add(`Что пропало? ${quoted(s)}`, button(w), [...others(p), ...own(p).filter(x => x !== w).map(button).slice(0, 1), ...spare.slice(0, 3)].filter(x => !norm(s).includes(norm(x).slice(0, 4))), p.i); };
  const whose = p => { const list = people.map(q => names[q.i]).filter(Boolean), w = rnd.shuffle(own(p).slice(0, 5))[0]; if (list.length > 2 && w && names[p.i] && !people.some(q => q !== p && own(q).some(x => norm(x.label) === norm(w.label)))) add(`Чьё это слово: ${quoted(w.label)}?`, names[p.i], list.filter(n => n !== names[p.i]), p.i); };
  const none = () => { const list = rnd.shuffle(people.flatMap(p => own(p).slice(0, 4).map(button))).slice(0, 3), odd = spare.find(s => !people.some(p => norm(p.r.text).includes(norm(s).slice(0, 5)))); if (list.length === 3 && odd) add('Какого слова не было ни в одном рассказе?', odd, list, -1); };
  const pair = p => { const [a, b] = rnd.shuffle(own(p).slice(0, 3)); if (a && b && people.length > 1) add(`Что ещё было в рассказе, где ${quoted(a.label)}?`, button(b), others(p), p.i); };
  const order = rnd.shuffle([...pool.map(p => () => blank(p)), ...pool.slice(0, 3).map(p => () => whose(p)), ...pool.slice(0, 2).map(p => () => pair(p))]); order.splice(2, 0, none); for (const ask of [...order, ...pool.map(p => () => blank(p))]) ask();

  const cast = [...new Set(heroes.map(h => fit([h.t, h.s], 20)))], stuff = things.map(t => t.word), crowd = cast.length > 2 ? cast : [...new Set([...cast, foe.word, ...rnd.shuffle(['Микрофон', 'Бабушка', 'Кот'])])], four = list => rnd.shuffle(list).slice(0, 4), run = crowd.filter(w => w !== foe.word), three = make => names.length > 2 ? make() : null;
  const ASK = [() => ['Кто здесь самый опасный?', four(crowd)], () => ['Кому можно доверить кошелёк?', four(crowd)], () => ['Кто съел последний пельмень?', four(crowd)], () => ['Кто никогда не моет посуду?', four(crowd)], () => [`Если ${foe.pl ? 'придут' : 'придёт'} ${low(foe.word)}, кто убежит первым?`, four(run)], () => ['С кем не страшно застрять в лифте?', four(crowd)], () => ['Кто станет президентом?', four(crowd)], () => ['Без чего эта игра развалится?', four(stuff)], () => ['Что возьмём на необитаемый остров?', four(stuff)], () => ['Что лучше всего на завтрак?', four(stuff)], () => ['Что подарить бабушке?', four(stuff)], () => three(() => ['Кого первым съест медведь?', four(names)]), () => three(() => ['Чей рассказ покажут по телевизору?', four(names)]), () => three(() => ['Кто из вас тайный злодей?', four(names)])];
  const votes = []; for (const make of rnd.shuffle(ASK)) { const q = make(); if (q && q[1].length > 2 && votes.length < 3) votes.push({ ask: q[0], options: q[1] }); }
  return { lines, quiz, votes };
}
