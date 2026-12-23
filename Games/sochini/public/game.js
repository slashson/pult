// Ход партии: рассказ → сборка → рисунки → раунды → название → афиша → итоги.
// Картинки и звука здесь нет: их рисует view, а он узнаёт обо всём из состояния и событий. Поэтому партию можно сыграть и без экрана.
import { N } from './numbers.js';
import { cook, peek } from './cook.js';
import { GAMES } from './recipe.js';
import { ROUNDS, pen, trim } from './rounds.js';
import { doodle, DOODLES } from './doodles.js';
import { luck } from './luck.js';
import { norm } from './grammar.js';

const MIC = 'mic', RIVAL = { id: MIC, name: 'Микрофон', color: '#f4f1ea', number: 0 };

export function createGame(Pult, view = {}, { seed = Math.floor(Math.random() * 1e9) } = {}) {
  const rnd = luck(seed), last = Pult.storage.get('last', null), solo = Pult.players.length === 1, art = new Map();
  const seats = Pult.players.map((player, i) => ({ id: player.id, player, index: i, bot: false, story: '', sent: false, typed: 0, energy: 0, caught: null, said: null, knocks: 0, score: 0, gain: 0, place: 0, gone: false, input: player, sheet: null, drawn: 0 }));
  if (solo) seats.push({ id: MIC, player: RIVAL, index: 1, bot: true, story: '', sent: true, typed: 0, energy: 0, caught: null, said: null, knocks: 0, score: 0, gain: 0, place: 0, gone: false, input: {}, sheet: null, drawn: 0 });
  const g = { phase: 'wait', t: 0, left: null, seats, solo, rnd, art, recipe: null, round: null, roundNo: -1, tpl: null, build: null, titles: null, over: false, last, same: false };
  const emit = (name, data = {}) => view.event?.(name, data, g), humans = () => seats.filter(s => !s.bot && !s.gone), live = () => seats.filter(s => !s.gone), seatOf = p => seats.find(s => s.id === p.id && !s.gone), size = seats.length;
  const pad = (s, spec) => { if (!s.bot && !s.gone) s.player.pad(spec); }, padAll = make => { for (const s of humans()) pad(s, make(s)); };
  const enter = (phase, left = null) => { g.phase = phase; g.t = 0; g.left = left; emit('phase', { phase }); };

  /* ---------- тот же рассказ или новый ---------- */
  // Предлагаем, только когда у каждого, кто сейчас играет, есть свой прошлый рассказ
  const before = s => last?.stories?.find(x => x.id === s.id) ?? null, canRepeat = () => !!last && Array.isArray(last.stories) && humans().every(s => before(s)?.text);
  function again() { for (const s of seats) s.pick = null; enter('again', N.again); padAll(() => ({ type: 'choice', key: 'again', title: 'Во что играем?', confirm: false, options: [{ id: 'same', label: 'Тот же рассказ, другая игра' }, { id: 'new', label: 'Новый рассказ' }] })); }
  function decide() { const votes = humans().map(s => s.pick), fresh = votes.filter(v => v === 'new').length; if (fresh > votes.length / 2 || fresh && fresh >= votes.filter(v => v === 'same').length) return tell(); g.same = true; for (const s of humans()) { s.story = before(s).text; s.sent = true; } build(); }

  /* ---------- рассказ ---------- */
  const catches = c => { const list = c ? [c.who, c.deed, c.thing, c.place].filter(Boolean) : []; return list.length ? `Поймано: ${list.map((w, i) => i ? w.toLowerCase() : w).join(', ')}` : 'Кто там, что делает и где. Можно надиктовать'; };
  const askStory = s => pad(s, { type: 'text', key: 'story', title: 'Во что сыграем?', text: catches(s.caught), placeholder: 'Кот ворует сыр', confirm: 'Готово', max: 300 });
  const knock = s => pad(s, { type: 'buttons', key: 'knock', title: 'Рассказ у Микрофона', text: 'Пока остальные пишут, стучи', buttons: [{ id: 'knock', label: 'Тук-тук' }] });
  function tell() { enter('tell', solo ? N.tellSolo : N.tell); g.look = 0; for (const s of humans()) askStory(s); }
  function stepTell(dt) {
    // За кадр разбираем черновик одного человека, чтобы восемь рассказов сразу не тормозили картинку
    const list = humans(), s = list[g.look++ % list.length]; if (s && !s.sent) { const draft = typeof s.player.draft === 'string' ? s.player.draft : ''; if (draft !== s.said) { const grew = draft.length - s.typed; s.said = draft; s.typed = draft.length; s.energy = Math.min(1.6, s.energy + .16 + Math.min(.6, Math.abs(grew) * .03)); const now = peek(draft), key = JSON.stringify(now); if (key !== s.key) { const more = now.count > (s.caught?.count ?? 0); s.key = key; s.caught = now; askStory(s); if (more) emit('caught', { seat: s, count: now.count }); } emit('typing', { seat: s }); } }
    for (const x of seats) x.energy *= Math.exp(-1.1 * dt); const sent = list.filter(x => x.sent).length; if (sent && sent * 2 >= list.length && list.length > 1) g.left = Math.min(g.left, N.tellHurry);
    if (sent === list.length) { g.left = null; if ((g.calm = (g.calm ?? 0) + dt) > 1.1) build(); } else if (g.left <= 0) { for (const x of list) if (!x.sent) { x.story = typeof x.player.draft === 'string' ? x.player.draft : ''; x.sent = true; } build(); }
  }
  function told(s, text) { if (s.sent) return; s.story = String(text ?? ''); s.sent = true; s.caught = peek(s.story); s.energy = 1.6; emit('sent', { seat: s }); knock(s); }

  /* ---------- сборка ---------- */
  function build() {
    const people = seats.filter(s => !s.gone || s.story.trim()); people.forEach((s, i) => { s.index = i; }); g.people = people; const n = live().length, games = GAMES.filter(x => x !== 'vote' || n > 2);
    g.recipe = cook(people.map(s => s.story), { seed: Math.floor(rnd.next() * 1e9), past: g.same ? last : { games: last?.games ?? [] }, games, rounds: N.rounds, names: people.map(s => s.player.name) });
    const stories = humans().map(s => ({ id: s.id, text: s.story })).filter(x => x.text.trim()); if (stories.length) Pult.storage.set('last', { stories, games: g.recipe.rounds.map(r => r.game), heroes: g.recipe.people.map(p => p.hero), title: g.recipe.title });
    const each = people.length >= N.many ? N.buildMany : N.buildStory; g.build = { i: 0, at: 0, each, landed: people.map(() => 0), title: false, wall: people.length * each }; enter('build'); emit('story', { seat: people[0], person: g.recipe.people[0], i: 0 }); toys();
  }
  // Пульт, который собирается: сколько слов уже прилетело. Собранным можно греметь, пока смотрят чужие рассказы
  const toys = () => padAll(s => ({ type: 'page', key: 'build', data: { words: g.recipe.people[s.index].words, landed: g.build.landed[s.index], now: g.build.i === s.index && !g.build.title, color: s.player.color, done: g.build.title } }));
  const LAND = [.42, .5, .58, .66]; // в какой доле рассказа слово падает на телефон
  function stepBuild(dt) {
    const b = g.build; b.at += dt; if (b.title) { if (b.at >= N.buildTitle) drawing(); return; }
    const k = b.at / b.each, person = g.recipe.people[b.i], s = g.people[b.i]; while (b.landed[b.i] < 4 && k >= LAND[b.landed[b.i]]) { const n = b.landed[b.i]++; emit('landed', { seat: s, n, word: person.words[n] }); toys(); if (!s.bot && !s.gone) s.player.vibrate(n === 3 ? [40, 50, 90] : 35); }
    if (b.at < b.each) return; b.i++; b.at = 0; if (b.i < g.people.length) { emit('story', { seat: g.people[b.i], person: g.recipe.people[b.i], i: b.i }); toys(); } else { b.title = true; emit('title', { title: g.recipe.title }); toys(); }
  }

  /* ---------- рисунки ---------- */
  const key = w => norm(w), sheetPad = s => pad(s, { type: 'draw', key: `draw-${s.drawn}-${s.wipes}`, title: `Нарисуй: ${s.sheet.word}`, confirm: 'Готово', buttons: [{ id: 'wipe', label: 'Стереть' }] });
  function give(s, sheet) { s.sheet = sheet; s.lines = []; s.wipes = 0; s.drawn++; emit('sheet', { seat: s, sheet }); if (!s.bot) sheetPad(s); }
  function drawing() {
    enter('draw', N.draw); const r = g.recipe, seen = new Set(r.people.map(p => key(p.hero))); g.wanted = [{ kind: 'foe', word: r.foe.word }, ...r.things.map(t => ({ kind: 'thing', word: t.word }))].filter(x => !seen.has(key(x.word)) && seen.add(key(x.word)));
    for (const s of live()) { s.ready = false; give(s, { kind: 'hero', word: r.people[s.index].hero }); } g.touched = false;
  }
  const keep = s => { if (s.sheet && s.lines?.some(l => l.length)) art.set(key(s.sheet.word), { lines: s.lines, by: s, word: s.sheet.word }); };
  function drew(s, value) {
    if (g.phase !== 'draw' || !s.sheet) return; const lines = trim(value); if (lines.length) s.lines = lines; keep(s); s.ready = true; emit('drawn', { seat: s, sheet: s.sheet, lines: s.lines });
    // Успел раньше других: рисует врага или вещь
    const next = g.wanted.shift(); if (next) give(s, next); else { s.sheet = null; s.idle = true; pad(s, { type: 'notice', icon: 'star', title: 'Рисунки готовы', text: 'Сейчас они побегут' }); }
  }
  function stepDraw(dt) {
    // Микрофон рисует, как умеет: по готовым рисункам
    for (const s of live()) if (s.bot && s.sheet) { s.plan ??= (doodle(s.sheet.word) ?? doodle('микрофон')).slice(); s.pace = (s.pace ?? 0) + dt; const n = Math.min(s.plan.length, Math.floor(s.pace / 1.1)); if (n > s.lines.length) { s.lines = s.plan.slice(0, n); emit('pen', { seat: s }); } if (n >= s.plan.length) { keep(s); s.ready = true; s.sheet = null; s.idle = true; emit('drawn', { seat: s, lines: s.lines }); } }
    const list = humans(), all = list.every(s => s.ready); if (all && !g.quick) { g.quick = true; g.left = Math.min(g.left, N.drawMore); } if (!g.touched && g.t > 20) g.left = Math.min(g.left, 0);
    if (g.left <= 0 || all && list.every(s => s.idle) && live().every(s => !s.bot || s.idle)) { for (const s of live()) { keep(s); if (s.bot && s.plan) art.set(key(g.recipe.people[s.index].hero), { lines: s.plan, by: s, word: g.recipe.people[s.index].hero }); s.sheet = null; } nextRound(); }
  }
  // Рисунок слова: чей-то, готовый или null. Null значит «на сцену выйдет само слово»
  g.picture = word => art.get(key(word)) ?? null;

  /* ---------- раунды ---------- */
  function nextRound() {
    g.roundNo++; const spec = g.recipe.rounds[g.roundNo]; if (!spec) return naming(); const tpl = ROUNDS[spec.game], state = new Map(), active = live();
    const r = { spec, recipe: g.recipe, index: g.roundNo, rnd, t: 0, seats: active, solo, final: g.roundNo === g.recipe.rounds.length - 1, emit: (name, data) => emit(name, data), of: s => { let o = state.get(s.id); if (!o) state.set(s.id, o = {}); return o; }, words: s => g.recipe.people[s.index].words, itemOf: s => g.recipe.things.find(t => t.by === s.index)?.word ?? g.recipe.people[s.index].words[1], waiting: null, wait(sec) { this.waiting ??= this.t; return this.t - this.waiting >= sec; }, repad: () => { if (g.phase === 'play') pads(true); } };
    // Для «Подделки» берём настоящий рисунок кого-то из игроков, лучше врага или вещь: их рисовали на скорую руку
    r.pickModel = () => { const good = [...art.values()].filter(a => a.lines.reduce((n, l) => n + l.length, 0) > 14), calm = good.filter(a => !g.recipe.people.some(p => key(p.hero) === key(a.word))), pick = rnd.pick(calm.length ? calm : good.length ? good : [null]); if (pick) return pick; const name = rnd.pick(Object.keys(DOODLES)); return { lines: DOODLES[name], word: name[0].toUpperCase() + name.slice(1), by: null }; };
    g.round = r; g.tpl = tpl; tpl.start(r); enter('card', N.card + N.count); pads(false);
  }
  function pads(on) { const quiet = ['choice', 'draw', 'notice']; padAll(s => { if (!g.round.seats.includes(s)) return { type: 'notice', title: 'Смотри на экран' }; const p = g.tpl.pad(g.round, s); return on ? p : quiet.includes(p.type) ? { type: 'notice', icon: 'star', title: g.tpl.name, text: 'Правила на экране' } : { ...p, enabled: false }; }); }
  function play() { enter('play'); g.round.t = 0; pads(true); emit('go', { game: g.round.spec.game }); }
  function stepPlay(dt) {
    const r = g.round, tpl = g.tpl; r.t += dt; for (const s of r.seats) if (s.bot && !s.gone) tpl.bot(r, s, dt, g.skill); tpl.step(r, dt); g.left = tpl.left ? tpl.left(r) : null; if (tpl.over(r)) score();
  }
  function score() {
    const r = g.round, tpl = g.tpl, times = r.final ? N.lastTimes : 1, list = r.seats.filter(s => !s.gone).map(s => ({ s, raw: tpl.raw(r, s) })).sort((a, b) => b.raw - a.raw), n = list.length;
    list.forEach((x, i) => { const s = x.s; s.place = i && list[i - 1].raw === x.raw ? list[i - 1].s.place : i + 1; s.was = s.score; s.gain = x.raw > 0 ? Math.max(1, Math.round(N.top * (n > 1 ? (1 - (s.place - 1) / n) ** N.curve : 1) * times * (tpl.half?.(r) ? .5 : 1))) : 0; s.score += s.gain; s.note = tpl.note(r, s); }); g.table = [...live()].sort((a, b) => b.score - a.score || a.index - b.index);
    // Одиночке соперник подстраивается: обыграли, играет чуть лучше
    if (solo) { const [me, mic] = seats; g.skill = Math.max(.25, Math.min(.92, g.skill + (me.gain > mic.gain ? 1 : me.gain < mic.gain ? -1 : 0) * N.rivalStep)); }
    enter('score', r.final ? N.scoresLast : N.scores); padAll(s => ({ type: 'notice', icon: s.place === 1 && s.gain ? 'crown' : 'star', title: s.gain ? `+${s.gain}` : 'Ноль, зато красиво', text: r.final ? 'Дальше название игры' : 'Следующая игра уже близко' }));
  }
  g.skill = Pult.storage.get('skill', N.rival);

  /* ---------- название и афиша ---------- */
  function naming() { g.round = null; g.titles = g.recipe.titles.map(text => ({ text, votes: [] })); for (const s of seats) s.pick = null; enter('name', N.name); padAll(() => ({ type: 'choice', key: 'title', title: 'Как назовём игру?', confirm: false, options: g.titles.map((t, i) => ({ id: String(i), label: t.text })) })); }
  function named() {
    const top = Math.max(...g.titles.map(t => t.votes.length)), best = g.titles.filter(t => t.votes.length === top), pick = top ? rnd.pick(best) : g.titles.find(t => t.text === g.recipe.title) ?? g.titles[0]; g.title = pick.text; const saved = Pult.storage.get('last', null); if (saved) Pult.storage.set('last', { ...saved, title: g.title }); if (solo) Pult.storage.set('skill', g.skill);
    enter('poster', N.poster); padAll(() => ({ type: 'notice', icon: 'trophy', title: 'Премьера', text: 'Афиша на экране' }));
  }
  function finish() {
    if (g.over) return; g.over = true; const title = g.title ?? g.recipe?.title, called = title ? `«${title}»` : undefined, quiet = seats.every(s => s.bot || !s.score);
    if (solo) {
      const [me, mic] = seats, best = Math.max(me.score, Pult.storage.get('best', 0)), fresh = me.score > Pult.storage.get('best', 0) && me.score > 0; if (fresh) Pult.storage.set('best', best); if (me.gone) return Pult.finish({ title: 'До новых рассказов', text: called });
      return Pult.finish({ win: me.score > mic.score, title: !me.score ? 'Микрофон играл один' : me.score > mic.score ? 'Микрофон обыгран' : me.score === mic.score ? 'Ничья с Микрофоном' : 'Микрофон сегодня ловчее', text: called, stats: [{ label: 'Ваши очки', value: me.score }, { label: 'Очки Микрофона', value: mic.score }, { label: fresh ? 'Новый рекорд' : 'Рекорд', value: best }] });
    }
    Pult.finish({ ...(quiet ? { title: 'Микрофон играл один' } : {}), text: called, scores: seats.map(s => ({ player: s.player, score: s.score })), unit: ['очко', 'очка', 'очков'] });
  }

  /* ---------- время и люди ---------- */
  g.start = () => { if (canRepeat()) again(); else tell(); };
  g.step = dt => {
    if (g.over || g.phase === 'wait') return; g.t += dt; if (g.left !== null && g.phase !== 'play') g.left = Math.max(0, g.left - dt);
    if (g.phase === 'again') { if (g.left <= 0 || humans().every(s => s.pick)) decide(); } else if (g.phase === 'tell') stepTell(dt); else if (g.phase === 'build') stepBuild(dt); else if (g.phase === 'draw') stepDraw(dt); else if (g.phase === 'card') { if (g.left <= N.count && !g.ready) { g.ready = true; emit('steady', {}); } if (g.left <= 0) { g.ready = false; play(); } } else if (g.phase === 'play') stepPlay(dt); else if (g.phase === 'score') { if (g.left <= 0) nextRound(); } else if (g.phase === 'name') { if (g.left <= 0 || g.t > 2.4 && humans().every(s => s.pick !== null)) named(); } else if (g.phase === 'poster' && g.left <= 0) finish();
  };
  Pult.on('press', ({ player, button }) => {
    const s = seatOf(player); if (!s) return; if (g.phase === 'tell' && button === 'knock') { s.knocks++; s.energy = Math.min(1.6, s.energy + .5); player.vibrate(20); emit('knock', { seat: s }); } else if (g.phase === 'draw' && button === 'wipe' && s.sheet) { s.lines = []; s.wipes++; emit('wipe', { seat: s }); sheetPad(s); } else if (g.phase === 'play' && g.round.seats.includes(s)) g.tpl.press?.(g.round, s, button);
  });
  Pult.on('release', ({ player, button, forced }) => { const s = seatOf(player); if (s && g.phase === 'play' && g.round.seats.includes(s)) g.tpl.release?.(g.round, s, button, !!forced); });
  Pult.on('draw', e => { const s = seatOf(e.player); if (!s) return; if (g.phase === 'draw' && s.sheet) { g.touched = true; pen(s.lines, e); emit('pen', { seat: s, start: e.start }); } else if (g.phase === 'play' && g.round.seats.includes(s)) g.tpl.line?.(g.round, s, e); });
  Pult.on('answer', ({ player, value }) => { const s = seatOf(player); if (!s) return; if (g.phase === 'tell') told(s, value); else if (g.phase === 'again') { if (!s.pick) { s.pick = value === 'new' ? 'new' : 'same'; emit('picked', { seat: s }); } } else if (g.phase === 'draw') drew(s, value); else if (g.phase === 'name') { const t = g.titles[Number(value)]; if (t && s.pick === null) { s.pick = Number(value); t.votes.push(s); emit('picked', { seat: s }); } } else if (g.phase === 'play' && g.round.seats.includes(s)) g.tpl.answer?.(g.round, s, value); });
  Pult.on('message', ({ player, data }) => { const s = seatOf(player), n = Number(data?.tap); if (s && g.phase === 'build' && n >= 0 && n < g.build.landed[s.index]) { player.vibrate(20); emit('toy', { seat: s, word: g.recipe.people[s.index].words[n] ?? '', n }); } });
  Pult.on('leave', ({ player }) => {
    const s = seatOf(player); if (!s) return; if (g.phase === 'tell' && !s.sent) s.story = s.said ?? ''; if (g.phase === 'draw') { keep(s); if (s.sheet && s.sheet.kind !== 'hero') g.wanted.unshift(s.sheet); } s.gone = true; s.sheet = null; emit('left', { seat: s });
    if (g.round) g.round.seats = g.round.seats.filter(x => x !== s); if (!humans().length) return finish();
    // Вдвоём спорить о большинстве не с кем: «Сговор» дальше не понадобится
    if (g.recipe && live().length < 3) { const left = g.recipe.rounds, spare = GAMES.filter(x => x !== 'vote' && !left.some(y => y.game === x)); for (let i = g.roundNo + 1; i < left.length; i++) if (left[i].game === 'vote') left[i] = { ...left[i], game: rnd.pick(spare), by: -1, word: '', quote: '', mark: null }; }
  });
  return g;
}
