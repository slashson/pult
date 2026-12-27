// Ход партии: рассказ → сборка → рисунки → выход героев → короткие игры → победитель → название → афиша → итоги.
// Картинки и звука здесь нет: их рисует view, а он узнаёт обо всём из состояния и событий. Поэтому партию можно сыграть и без экрана.
import { N } from './numbers.js';
import { cook, peek } from './cook.js';
import { GAMES } from './recipe.js';
import { ROUNDS, pen, trim } from './rounds.js';
import { doodle, DOODLES } from './doodles.js';
import { luck } from './luck.js';
import { norm, halves } from './grammar.js';

const MIC = 'mic',
  AWAY = 4; // телефон не на связи дольше AWAY секунд: его больше не ждём, партия идёт дальше
const text = v => (typeof v === 'string' ? v : ''),
  list = v => (Array.isArray(v) ? v : []),
  num = (v, spare) => (Number.isFinite(v) ? v : spare);
const RIVAL = { id: MIC, name: 'Микрофон', color: '#a9b4cf', number: 0 };

// Название в кавычках. Кавычки внутри названия по правилам другие
export const quoted = t => `«${t.replaceAll('«', '„').replaceAll('»', '“')}»`;

export function createGame(Pult, view = {}, { seed = Math.floor(Math.random() * 1e9) } = {}) {
  const rnd = luck(seed);
  // Прошлая партия с диска. Файл мог испортиться или остаться от старой версии игры, поэтому берём только то, что похоже на правду
  const old = Pult.storage.get('last', null),
    last =
      old && typeof old === 'object'
        ? {
            stories: list(old.stories).filter(s => text(s?.id) && text(s?.text).trim()),
            games: list(old.games).map(text),
            heroes: list(old.heroes).map(text),
            title: text(old.title),
          }
        : null;
  const record = num(Pult.storage.get('best', 0), 0);
  const solo = Pult.players.length === 1;
  const art = new Map(); // слово → рисунок
  const seat = (id, player, index, bot) => ({
    id,
    player,
    index,
    bot,
    gone: false,
    input: bot ? {} : player,
    story: '',
    sent: bot,
    typed: 0,
    energy: 0,
    caught: null,
    said: null,
    knocks: 0, // рассказ
    sheet: null,
    drawn: 0,
    wipes: 0, // рисунок
    away: 0,
    score: 0,
    was: 0,
    gain: 0,
    place: 0,
    rank: 1, // счёт: rank место по сумме, place в последней игре
  });
  const seats = Pult.players.map((p, i) => seat(p.id, p, i, false));
  if (solo) seats.push(seat(MIC, RIVAL, 1, true));
  const g = {
    phase: 'wait',
    t: 0,
    left: null,
    seats,
    solo,
    rnd,
    art,
    last,
    same: false,
    over: false,
    recipe: null,
    round: null,
    roundNo: -1,
    tpl: null,
    build: null,
    titles: null,
    best: [],
    feats: [],
    prizes: [],
  };

  const emit = (name, data = {}) => view.event?.(name, data, g);
  const humans = () => seats.filter(s => !s.bot && !s.gone);
  const live = () => seats.filter(s => !s.gone);
  const here = () => humans().filter(s => s.away < AWAY); // те, кого стоит ждать
  const seatOf = p => seats.find(s => s.id === p.id && !s.gone);
  const pad = (s, spec) => {
    if (!s.bot && !s.gone) s.player.pad(spec);
  };
  const padAll = make => {
    for (const s of humans()) pad(s, make(s));
  };
  const enter = (phase, left = null) => {
    g.phase = phase;
    g.t = 0;
    g.left = left;
    g.hurry = false;
    emit('phase', { phase });
  };
  // За несколько секунд до конца телефон вздрагивает и говорит, сколько осталось
  const hurry = tell => {
    if (g.hurry || g.left === null || g.left > N.hurry) return;
    g.hurry = true;
    for (const s of humans()) if (tell(s)) s.player.vibrate(80);
  };

  /* ---------- тот же рассказ или новый ---------- */
  // Предлагаем, только когда у каждого, кто сейчас играет, есть свой прошлый рассказ
  const before = s => last?.stories?.find(x => x.id === s.id) ?? null;
  const canRepeat = () => !!last && humans().every(before);
  function again() {
    for (const s of seats) s.pick = null;
    enter('again', N.again);
    padAll(() => ({
      type: 'choice',
      key: 'again',
      title: 'Во что играем?',
      confirm: false,
      options: [
        { id: 'same', label: 'Тот же рассказ, другая игра' },
        { id: 'new', label: 'Новый рассказ' },
      ],
    }));
  }
  function decide() {
    const votes = humans().map(s => s.pick),
      fresh = votes.filter(v => v === 'new').length,
      same = votes.filter(v => v === 'same').length;
    if (fresh > votes.length / 2 || (fresh && fresh >= same)) return tell();
    g.same = true;
    for (const s of humans()) {
      s.story = before(s).text;
      s.sent = true;
    }
    build();
  }

  /* ---------- рассказ ---------- */
  const catches = c => {
    return c?.named.length ? `Поймано: ${c.named.join(', ')}` : 'Кто там, что делает и где';
  };
  const askStory = s =>
    pad(s, {
      type: 'text',
      key: 'story',
      title: g.hurry ? `Осталось ${N.hurry} секунд` : 'Сочини историю',
      text: catches(s.caught),
      placeholder: 'Кот ворует сыр',
      confirm: 'Готово',
      max: 300,
    });
  const knock = s =>
    pad(s, { type: 'buttons', key: 'knock', title: 'Рассказ у Микрофона', text: 'Пока остальные пишут, стучи', buttons: [{ id: 'knock', label: 'Тук-тук' }] });
  function tell() {
    enter('tell', solo ? N.tellSolo : N.tell);
    g.look = 0;
    for (const s of humans()) askStory(s);
  }
  function listen(s) {
    const draft = text(s.player.draft);
    if (draft === s.said) return;
    const grew = Math.abs(draft.length - s.typed),
      now = peek(draft),
      key = JSON.stringify(now);
    s.said = draft;
    s.typed = draft.length;
    s.energy = Math.min(1.6, s.energy + 0.16 + Math.min(0.6, grew * 0.03));
    if (key !== s.key) {
      const more = now.count > (s.caught?.count ?? 0);
      s.key = key;
      s.caught = now;
      askStory(s);
      if (more) emit('caught', { seat: s, count: now.count });
    }
    emit('typing', { seat: s });
  }
  function stepTell(dt) {
    // За кадр разбираем черновик одного человека, чтобы восемь рассказов сразу не тормозили картинку
    const list = humans(),
      s = list[g.look++ % list.length],
      sent = list.filter(x => x.sent).length,
      ready = here().every(x => x.sent);
    if (s && !s.sent) listen(s);
    for (const x of seats) x.energy *= Math.exp(-1.1 * dt);
    if (g.calm !== undefined || (sent && ready)) return gather(dt, list);
    if (sent && sent * 2 >= list.length && list.length > 1) g.left = Math.min(g.left, N.tellHurry);
    if (g.left <= 0) return build();
    hurry(x => {
      if (!x.sent) askStory(x);
      return !x.sent;
    });
  }
  // Все рассказали. Кто ещё дорисовывает, получает пару секунд, остальные не ждут
  function gather(dt, list) {
    const busy = list.filter(s => s.sheet && s.lines.length);
    if (g.calm === undefined) {
      g.calm = 0;
      g.left = null;
      for (const s of busy) {
        sheetPad(s);
        s.player.vibrate(80);
      }
    }
    g.calm += dt;
    if (g.calm > (busy.length ? N.tellDraw : N.tellCalm)) build();
  }
  function told(s, text) {
    s.story = String(text ?? '');
    s.sent = true;
    s.caught = peek(s.story);
    s.energy = 1.6;
    emit('sent', { seat: s });
    // Пока остальные пишут, рисуем вещь из своего рассказа: она потом упадёт с неба. Последнему рисовать уже некогда
    if (s.caught.sketch && humans().some(x => !x.sent)) give(s, { kind: 'thing', word: s.caught.sketch });
    else knock(s);
  }

  /* ---------- сборка ---------- */
  function build() {
    for (const s of seats) {
      if (s.sheet) keep(s);
      s.sheet = null;
      if (!s.sent) {
        s.story = text(s.player.draft) || s.said || '';
        s.sent = true;
      }
    }
    const people = (g.people = seats.filter(s => !s.gone || s.story.trim())),
      n = live().length;
    people.forEach((s, i) => {
      s.index = i;
    });
    g.names = people.map(s => s.player.name);
    g.recipe = cook(
      people.map(s => s.story),
      {
        seed: Math.floor(rnd.next() * 1e9),
        past: g.same ? last : { games: last?.games ?? [] },
        games: GAMES.filter(x => x !== 'vote' || n > 2),
        rounds: N.rounds,
        names: g.names,
      }
    );
    const stories = humans()
      .map(s => ({ id: s.id, text: s.story }))
      .filter(x => x.text.trim());
    if (stories.length)
      Pult.storage.set('last', { stories, games: g.recipe.rounds.map(r => r.game), heroes: g.recipe.people.map(p => p.hero), title: g.recipe.title });
    g.build = { i: 0, at: 0, each: people.length >= N.many ? N.buildMany : N.buildStory, landed: people.map(() => 0) };
    enter('build');
    tellNext();
  }
  const tellNext = () => {
    const { i } = g.build;
    emit('story', { seat: g.people[i], person: g.recipe.people[i], i });
    toys();
  };
  // Пульт из слов рассказа. Сколько слов уже прилетело, столько и кнопок: ими гремят, пока смотрят чужие рассказы
  const words = (s, data) => {
    const all = data.words ?? g.recipe.people[s.index].words;
    return {
      type: 'page',
      key: 'words',
      data: { color: s.player.color, landed: 4, ...data, words: data.mode === 'race' ? all.map(w => halves(w).join('\u00ad')) : all },
    };
  };
  const toys = () => padAll(s => words(s, { mode: 'build', landed: g.build.landed[s.index], now: g.build.i === s.index }));
  function stepBuild(dt) {
    const b = g.build,
      s = g.people[b.i],
      person = g.recipe.people[b.i];
    b.at += dt;
    while (b.landed[b.i] < 4 && b.at / b.each >= N.land[b.landed[b.i]]) {
      const n = b.landed[b.i]++;
      emit('landed', { seat: s, n, word: person.words[n] });
      toys();
      if (!s.bot && !s.gone) s.player.vibrate(n === 3 ? [40, 50, 90] : 35);
    }
    if (b.at < b.each) return;
    b.i++;
    b.at = 0;
    if (b.i < g.people.length) tellNext();
    else drawing();
  }

  /* ---------- рисунки ---------- */
  const key = w => norm(w);
  // Заголовок над листом всегда в одну строку, до 14 знаков: вторая строка отъедала бы лист прямо под пальцем
  const ask = s => {
    const { word, short = word, odd, self } = s.sheet,
      title = `${odd ? 'Герой' : 'Рисуй'}: ${short}`;
    if (g.phase === 'tell' && g.calm !== undefined) return 'Заканчивай!';
    if (s.sheet.late) return `Ещё ${N.hurry} секунд`;
    return self ? 'Нарисуй себя' : title.length > 14 ? short : title;
  };
  const sheetPad = s =>
    pad(s, { type: 'draw', key: `draw-${s.drawn}-${s.wipes}`, title: ask(s), confirm: 'Готово', buttons: [{ id: 'wipe', label: 'Стереть' }] });
  function give(s, sheet) {
    s.sheet = sheet;
    s.lines = [];
    s.wipes = 0;
    s.drawn++;
    emit('sheet', { seat: s, sheet });
    sheetPad(s);
  }
  function drawing() {
    enter('draw', N.draw);
    // Кто закончит раньше, рисует врага и вещи, которых ещё никто не нарисовал
    const r = g.recipe,
      seen = new Set([...r.people.map(p => key(p.hero)), ...art.keys()]);
    g.wanted = [{ kind: 'foe', word: r.foe.word }, ...r.things.filter(t => !t.odd || doodle(t.word)).map(t => ({ kind: 'thing', word: t.word }))].filter(
      x => !seen.has(key(x.word)) && seen.add(key(x.word))
    );
    for (const s of live()) {
      s.ready = false;
      const { hero, short, odd, self } = r.people[s.index];
      give(s, { kind: 'hero', word: hero, short, odd, self });
    }
    g.touched = false;
  }
  // Герой у каждого свой, даже если двое написали про кота. По слову рисунок ищут враг и вещи
  function keep(s) {
    if (!s.sheet || !s.lines?.some(l => l.length)) return;
    const made = { lines: s.lines, by: s, word: s.sheet.word },
      k = key(made.word);
    if (s.sheet.kind === 'hero') {
      s.art = made;
      if (!art.has(k)) art.set(k, made);
    } else art.set(k, made);
  }
  function drew(s, value) {
    if (!s.sheet) return;
    const lines = trim(value);
    if (lines.length) s.lines = lines;
    keep(s);
    s.ready = true;
    emit('drawn', { seat: s, sheet: s.sheet, lines: s.lines });
    if (g.phase === 'tell') {
      s.sheet = null;
      return knock(s);
    }
    const next = g.wanted.shift();
    if (next) return give(s, next);
    s.sheet = null;
    s.idle = true;
    pad(s, { type: 'notice', icon: 'star', title: 'Рисунки готовы', text: 'Сейчас они оживут' });
  }
  // Микрофон рисует, как умеет: по готовым рисункам. Подробный рисунок занимает столько же времени, сколько простой
  function scribble(s, dt) {
    s.plan ??= (doodle(s.sheet.word) ?? doodle('микрофон')).slice();
    s.pace = (s.pace ?? 0) + dt;
    const n = Math.min(s.plan.length, Math.floor(s.pace / Math.min(1.1, N.rivalDraw / s.plan.length)));
    if (n > s.lines.length) {
      s.lines = s.plan.slice(0, n);
      emit('pen', { seat: s });
    }
    if (n >= s.plan.length) {
      keep(s);
      s.ready = true;
      s.sheet = null;
      s.idle = true;
      emit('drawn', { seat: s, lines: s.lines });
    }
  }
  function stepDraw(dt) {
    for (const s of live()) if (s.bot && s.sheet) scribble(s, dt);
    const all = here().every(s => s.ready);
    if (all && !g.quick) {
      g.quick = true;
      g.left = Math.min(g.left, N.drawMore);
    }
    if (!g.touched && g.t > N.drawIdle) g.left = 0;
    if (g.left > 0 && !(all && live().every(s => s.idle || s.away >= AWAY)))
      return hurry(s => {
        if (s.sheet) {
          s.sheet.late = true;
          sheetPad(s);
        }
        return s.sheet && !s.ready;
      });
    for (const s of live()) {
      if (s.bot && s.plan && s.sheet) s.lines = s.plan;
      keep(s);
      s.sheet = null;
    }
    parade();
  }
  // Рисунок слова: чей-то, готовый или null. Null значит «на сцену выйдет само слово»
  g.picture = word => art.get(key(word)) ?? null;

  /* ---------- выход героев ---------- */
  function parade() {
    enter('title', N.title + N.titleEach * live().length);
    padAll(s => words(s, { mode: 'toy' }));
    emit('title', { title: g.recipe.title });
  }

  /* ---------- короткие игры ---------- */
  // Для «Подделки» нужен рисунок к слову из рассказов. Честнее тот, которого никто из игроков не рисовал: свой повторить легче
  function pickModel() {
    const rich = a => a.lines.reduce((n, l) => n + l.length, 0) > 14,
      good = [...art.values()].filter(rich),
      fair = good.filter(a => !a.by || a.by.bot || a.by.gone);
    const words = [...g.recipe.people.flatMap(p => p.words), ...g.recipe.things.map(t => t.word)];
    for (const word of words)
      if (!art.has(key(word)) && doodle(word) && !fair.some(a => key(a.word) === key(word))) fair.push({ lines: doodle(word), word, by: null });
    const pick = rnd.pick(fair.length ? fair : good.length ? good : [null]);
    if (pick) return pick;
    const name = rnd.pick(Object.keys(DOODLES));
    return { lines: DOODLES[name], word: name[0].toUpperCase() + name.slice(1), by: null };
  }
  // Кто-то переименовался посреди партии: в вопросах должно стоять новое имя
  function rename() {
    for (const [i, s] of g.people.entries()) {
      const was = g.names[i],
        now = s.player.name;
      if (was === now) continue;
      g.names[i] = now;
      for (const q of [...g.recipe.quiz, ...g.recipe.votes]) q.options = q.options.map(o => (o === was ? now : o));
    }
  }
  function nextRound() {
    rename();
    const spec = g.recipe.rounds[++g.roundNo];
    if (!spec) return winning();
    const tpl = (g.tpl = ROUNDS[spec.game]),
      state = new Map(),
      { recipe } = g;
    g.round = {
      spec,
      recipe,
      rnd,
      solo,
      pickModel,
      index: g.roundNo,
      t: 0,
      seats: live(),
      final: g.roundNo === recipe.rounds.length - 1,
      emit,
      of: s => {
        let o = state.get(s.id);
        if (!o) state.set(s.id, (o = {}));
        return o;
      },
      words: s => recipe.people[s.index].words,
      itemOf: s => recipe.things.find(t => t.by === s.index)?.word ?? recipe.people[s.index].words[1],
      waiting: null,
      wait(sec) {
        this.waiting ??= this.t;
        return this.t - this.waiting >= sec;
      },
      repad: () => {
        if (g.phase === 'play') pads(true);
      },
    };
    tpl.start(g.round);
    enter('card', N.card + N.count);
    g.ready = false;
    pads(false);
  }
  // Пока на экране правила, пульт уже виден, но погашен. Вопросы и листы до начала не показываем
  function pads(on) {
    const quiet = ['choice', 'draw', 'notice'],
      r = g.round;
    padAll(s => {
      if (!r.seats.includes(s)) return { type: 'notice', title: 'Смотри на экран' };
      let p = g.tpl.pad(r, s);
      if (p.words) p = words(s, p);
      if (on) return p;
      return quiet.includes(p.type) ? { type: 'notice', icon: 'star', title: g.tpl.name, text: 'Правила на экране' } : { ...p, enabled: false };
    });
  }
  function play() {
    enter('play');
    g.round.t = 0;
    g.round.on = true;
    pads(true);
    emit('go', { game: g.round.spec.game });
  }
  function stepPlay(dt) {
    const r = g.round,
      { tpl } = g;
    r.t += dt;
    for (const s of r.seats) if (s.bot && !s.gone) tpl.bot(r, s, dt, g.skill);
    tpl.step(r, dt);
    g.left = tpl.left ? tpl.left(r) : null;
    if (tpl.over(r)) score();
  }

  /* ---------- счёт ---------- */
  function gainOf(place, n, raw, times) {
    return raw > 0 ? Math.max(1, Math.round(N.top * (n > 1 ? (1 - (place - 1) / n) ** N.curve : 1) * times)) : 0;
  }
  function ranks() {
    const list = live();
    for (const s of list) s.rank = 1 + list.filter(x => x.score > s.score).length;
    g.table = list.sort((a, b) => b.score - a.score || a.index - b.index);
  }
  function score() {
    const r = g.round,
      { tpl } = g,
      times = (r.final ? N.lastTimes : 1) * (tpl.half?.(r) ? 0.5 : 1);
    const list = r.seats
      .filter(s => !s.gone)
      .map(s => ({ s, raw: tpl.raw(r, s) }))
      .sort((a, b) => b.raw - a.raw);
    for (const s of live()) {
      s.was = s.score;
      s.gain = 0;
      s.place = 0;
    }
    list.forEach(({ s, raw }, i) => {
      s.place = i && list[i - 1].raw === raw ? list[i - 1].s.place : i + 1;
      s.gain = gainOf(s.place, list.length, raw, times);
      s.score += s.gain;
    });
    ranks();
    feat(r, tpl);
    keepRecord();
    // Одиночке соперник подстраивается: обыграли, играет чуть лучше
    if (solo) {
      const [me, mic] = seats;
      g.skill = Math.max(0.25, Math.min(0.92, g.skill + Math.sign(me.gain - mic.gain) * N.rivalStep));
    }
    enter('score', r.final ? N.scoresLast : N.scores);
    const n = live().length;
    padAll(s => ({
      type: 'notice',
      icon: s.place === 1 && s.gain ? 'crown' : 'star',
      title: s.gain ? `+${s.gain}` : 'Ноль, зато красиво',
      text: r.final ? 'Сейчас узнаем, чья победа' : `Очков: ${s.score}. Место ${s.rank} из ${n}`,
    }));
  }
  // Награда за особый подвиг: у кого в этой игре чего-то заметно больше, чем у всех
  function feat(r, tpl) {
    const f = tpl.feat;
    if (!f) return;
    const list = r.seats.filter(s => !s.gone).map(s => ({ seat: s, n: f.of(r.of(s)) ?? 0 })),
      top = first(list);
    if (top && top.n >= f.from) g.feats.push({ title: f.title, seat: top.seat, text: f.say(top.n, r) });
  }
  // Лучший в списке. Двое наравне: выбираем того, у кого меньше очков. Трое и больше: это уже не подвиг
  function first(list) {
    const best = Math.max(0, ...list.map(x => x.n)),
      tops = list.filter(x => x.n === best);
    return best > 0 && tops.length < 3 ? tops.sort((a, b) => a.seat.score - b.seat.score)[0] : null;
  }
  // Подвигов не набралось на три награды: рассказ и рисунок есть в каждой партии
  const SPARE = [
    { title: 'Самый длинный рассказ', of: s => s.story.match(/[\p{L}\d]+/gu)?.length ?? 0, from: 6, say: n => `слов: ${n}` },
    { title: 'Самый подробный рисунок', of: s => (s.art?.by === s ? s.art.lines.length : 0), from: 4, say: n => `линий: ${n}` },
  ];
  // В одиночной игре рекорд пишем сразу: выйти могут в любую секунду
  function keepRecord() {
    if (!solo) return;
    const [me] = seats;
    Pult.storage.set('skill', g.skill);
    if (me.score > num(Pult.storage.get('best', 0), 0)) Pult.storage.set('best', me.score);
  }
  g.skill = Math.max(0.25, Math.min(0.92, num(Pult.storage.get('skill', N.rival), N.rival)));

  /* ---------- победитель, название, афиша ---------- */
  function winning() {
    ranks();
    g.round = null;
    const top = Math.max(0, ...live().map(s => s.score));
    if (!top) return naming();
    g.best = live().filter(s => s.score === top);
    g.prizes = [];
    // Сначала награды тем, у кого ещё ничего нет: победителю хватит победы
    const poor = f => (g.best.includes(f.seat) ? 1 : 0) + g.prizes.filter(p => p.seat === f.seat).length;
    const award = feats => {
      while (feats.length && g.prizes.length < 3) {
        feats.sort((a, b) => poor(a) - poor(b));
        g.prizes.push(feats.shift());
      }
    };
    award(rnd.shuffle(g.feats.filter(f => !f.seat.gone)));
    if (!solo)
      award(
        SPARE.flatMap(f => {
          const top = first(live().map(s => ({ seat: s, n: f.of(s) })));
          return top && top.n >= f.from ? [{ title: f.title, seat: top.seat, text: f.say(top.n) }] : [];
        })
      );
    enter('win', N.win);
    const n = live().length;
    padAll(s => {
      const won = g.best.includes(s),
        prize = g.prizes.find(p => p.seat === s);
      return {
        type: 'notice',
        icon: won ? 'crown' : prize ? 'trophy' : 'star',
        title: won ? (g.best.length > 1 ? 'Ничья за первое место' : 'Победа!') : `Место ${s.rank} из ${n}`,
        text: prize ? `${prize.title}: ${prize.text}` : `Очков: ${s.score}`,
      };
    });
    for (const s of g.best) if (!s.bot) s.player.vibrate([60, 60, 60, 60, 160]);
  }
  function naming() {
    g.round = null;
    g.titles = g.recipe.titles.map(text => ({ text, votes: [] }));
    for (const s of seats) s.pick = null;
    enter('name', N.name);
    padAll(() => ({
      type: 'choice',
      key: 'title',
      title: 'Как назовём игру?',
      confirm: false,
      options: g.titles.map((t, i) => ({ id: String(i), label: t.text })),
    }));
  }
  function named() {
    const top = Math.max(...g.titles.map(t => t.votes.length)),
      best = g.titles.filter(t => t.votes.length === top);
    g.title = (top ? rnd.pick(best) : (g.titles.find(t => t.text === g.recipe.title) ?? g.titles[0])).text;
    const saved = Pult.storage.get('last', null);
    if (saved) Pult.storage.set('last', { ...saved, title: g.title });
    enter('poster', N.poster);
    padAll(() => ({ type: 'notice', icon: 'trophy', title: 'Премьера', text: 'Афиша на экране' }));
  }
  function finish() {
    if (g.over) return;
    g.over = true;
    const title = g.title ?? g.recipe?.title,
      called = title ? quoted(title) : undefined;
    if (solo) return finishSolo(called);
    const silent = seats.every(s => !s.score),
      rows = Math.max(0, 8 - seats.length),
      stats = g.prizes.slice(0, rows).map(p => ({ label: p.title, value: `${p.seat.player.name}, ${p.text}` }));
    Pult.finish({
      ...(silent ? { title: 'Никто не играл' } : {}),
      text: called,
      scores: seats.map(s => ({ player: s.player, score: s.score })),
      unit: ['очко', 'очка', 'очков'],
      ...(stats.length ? { stats } : {}),
    });
  }
  function finishSolo(called) {
    const [me, mic] = seats,
      best = Math.max(me.score, record),
      fresh = me.score > record;
    if (me.gone) return Pult.finish({ title: 'До новых рассказов', text: called });
    const title = !me.score
      ? 'Микрофон играл один'
      : me.score > mic.score
        ? 'Микрофон обыгран'
        : me.score === mic.score
          ? 'Ничья с Микрофоном'
          : 'Микрофон сегодня ловчее';
    Pult.finish({
      win: me.score > mic.score,
      title,
      text: called,
      stats: [
        { label: 'Ваши очки', value: me.score },
        { label: 'Очки Микрофона', value: mic.score },
        { label: fresh ? 'Новый рекорд' : 'Рекорд', value: best },
      ],
    });
  }

  /* ---------- время и люди ---------- */
  const STEPS = {
    again: () => {
      if (g.left <= 0 || (here().length && here().every(s => s.pick))) decide();
    },
    tell: stepTell,
    build: stepBuild,
    draw: stepDraw,
    title: () => {
      if (g.left <= 0) nextRound();
    },
    card: () => {
      if (g.left <= N.count && !g.ready) {
        g.ready = true;
        emit('steady');
      }
      if (g.left <= 0) play();
    },
    play: stepPlay,
    score: () => {
      if (g.left <= 0) nextRound();
    },
    win: () => {
      if (g.left <= 0) naming();
    },
    name: () => {
      if (g.left <= 0 || (g.t > 2.4 && here().length && here().every(s => s.pick !== null))) named();
    },
    poster: () => {
      if (g.left <= 0) finish();
    },
  };
  g.start = () => {
    if (canRepeat()) again();
    else tell();
  };
  g.step = dt => {
    if (g.over || !STEPS[g.phase]) return;
    g.t += dt;
    for (const s of humans()) s.away = s.player.online === false ? s.away + dt : 0;
    if (g.left !== null && g.phase !== 'play') g.left = Math.max(0, g.left - dt);
    STEPS[g.phase](dt);
  };

  const playing = s => g.phase === 'play' && g.round.seats.includes(s);
  Pult.on('press', ({ player, button }) => {
    const s = seatOf(player);
    if (!s) return;
    if (g.phase === 'tell' && button === 'knock') {
      s.knocks++;
      s.energy = Math.min(1.6, s.energy + 0.5);
      player.vibrate(20);
      emit('knock', { seat: s });
    } else if (button === 'wipe' && s.sheet) {
      s.lines = [];
      s.wipes++;
      s.sheet.late = false;
      emit('wipe', { seat: s });
      sheetPad(s);
    } else if (playing(s)) g.tpl.press?.(g.round, s, button);
  });
  Pult.on('release', ({ player, button, forced }) => {
    const s = seatOf(player);
    if (s && playing(s)) g.tpl.release?.(g.round, s, button, !!forced);
  });
  Pult.on('draw', e => {
    const s = seatOf(e.player);
    if (!s) return;
    if (s.sheet) {
      g.touched = true;
      pen(s.lines, e);
      emit('pen', { seat: s, start: e.start });
    } else if (playing(s)) g.tpl.line?.(g.round, s, e);
  });
  Pult.on('answer', ({ player, value }) => {
    const s = seatOf(player);
    if (!s) return;
    if (g.phase === 'tell' && !s.sent) told(s, value);
    else if (s.sheet) drew(s, value);
    else if (g.phase === 'again' && !s.pick) {
      s.pick = value === 'new' ? 'new' : 'same';
      emit('picked', { seat: s });
    } else if (g.phase === 'name' && s.pick === null) {
      const t = g.titles[Number(value)];
      if (t) {
        s.pick = Number(value);
        t.votes.push(s);
        emit('picked', { seat: s });
      }
    } else if (playing(s)) g.tpl.answer?.(g.round, s, value);
  });
  // Плитки со словами: в сборке ими гремят, в «Погоне» и «Битве» ими играют
  Pult.on('message', ({ player, data }) => {
    const s = seatOf(player),
      n = data?.tap;
    if (!s || !Number.isInteger(n) || n < 0 || n > 3) return;
    if (playing(s)) g.tpl.tap?.(g.round, s, n);
    else if (g.phase === 'title' || (g.phase === 'build' && n < g.build.landed[s.index])) {
      player.vibrate(20);
      emit('toy', { seat: s, word: g.recipe.people[s.index].words[n], n });
    }
  });
  Pult.on('leave', ({ player }) => {
    const s = seatOf(player);
    if (!s) return;
    if (g.phase === 'tell' && !s.sent) s.story = s.said ?? '';
    if (s.sheet) {
      keep(s);
      if (g.phase === 'draw' && s.sheet.kind !== 'hero') g.wanted.unshift(s.sheet);
    }
    s.gone = true;
    s.sheet = null;
    emit('left', { seat: s });
    if (g.round) {
      g.round.seats = g.round.seats.filter(x => x !== s);
      if (g.phase === 'play') g.tpl.leave?.(g.round, s);
    }
    if (!humans().length) return finish();
    // Вдвоём спорить о большинстве не с кем: «Сговор» дальше не понадобится
    if (g.recipe && live().length < 3) {
      const left = g.recipe.rounds,
        spare = GAMES.filter(x => x !== 'vote' && !left.some(y => y.game === x));
      for (let i = g.roundNo + 1; i < left.length; i++)
        if (left[i].game === 'vote') left[i] = { ...left[i], game: rnd.pick(spare), by: -1, word: '', quote: '', mark: null };
    }
  });
  return g;
}
