// Партия: кто ведущий, чей ход, сколько баллов. Ни картинки, ни звука здесь нет, поэтому её проверяет match.mjs без браузера.
// Каждый шаг партии это функция (pick, buzz, answer…). Шаг можно начать заново в любой момент: так игра переживает уход человека и смену ведущего.
import { BET_FIRST, FINAL_THEMES, HIDDEN, IDLE, LENGTHS, LUCK, MIN, MODS, SEATS, SIDES, STEP, TIME, WHEEL, money, pays, sideOf } from './rules.js';
import { FINAL, WAVES } from './questions.js';

export function play(Pult, { event = () => {}, rnd = Math.random, waves = WAVES, final = FINAL } = {}) {
  const S = {
    phase: 'host', n: 0, left: 0, total: 0, host: null, seats: [], scores: new Map(), wave: 0, themes: [], length: 0, turn: null, at: [0, 0],
    q: null, mod: null, note: '', targets: [], aim: 0, answerer: null, undo: null, last: null, edit: null, sure: false, idle: 0,
    final: null, over: false,
  };
  const any = list => list[Math.floor(rnd() * list.length)], shuffle = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const find = id => Pult.players.find(p => p.id === id), here = () => S.seats.filter(p => find(p.id)), score = id => S.scores.get(id) ?? 0;
  const vibrate = (id, v) => find(id)?.vibrate(v), change = (id, d) => { if (!d) return; S.scores.set(id, score(id) + d); event({ type: 'score', id, d }); };
  const say = p => `${p.number}. ${p.name}`, order = () => [...here()].sort((a, b) => score(b.id) - score(a.id)), cell = ([r, c] = S.at) => S.themes[r]?.cells[c];

  /* ---------- шаги ---------- */
  let end = () => {}, again = () => {};
  function go(phase, time, onEnd, restart) { Object.assign(S, { phase, left: time, total: time, sure: false }); S.n++; end = onEnd; if (restart) again = restart; event({ type: 'phase', phase }); }

  function chooseHost() { S.host = null; go('host', TIME.host, () => setHost(Pult.players[0])); }
  function setHost(p) {
    if (!p) return; S.host = p.id; S.seats = S.seats.filter(s => s.id !== p.id); for (const q of Pult.players) if (q.id !== p.id) sit(q);
    vibrate(p.id, 80); event({ type: 'host', id: p.id }); if (S.themes.length || S.final) again(); else chooseLength();
  }
  function sit(p) {
    if (S.seats.some(s => s.id === p.id)) return; const free = S.seats.findIndex(s => !find(s.id));
    if (S.seats.length >= SEATS && free >= 0) S.seats[free] = p; else S.seats.push(p);
    if (!S.scores.has(p.id)) S.scores.set(p.id, saved?.on ? saved.scores[p.name] ?? 0 : 0);
  }

  /* ---------- начало: длина партии или прошлая партия ---------- */
  let saved = Pult.storage.get('save', null); if (!saved?.themes?.length || !(saved.wave >= 0)) saved = null;
  S.lengths = [...LENGTHS, ...(saved ? [{ id: 'saved', name: 'Продолжить', note: `Волна ${saved.wave + 1}, баллы вернутся по именам` }] : [])];
  if (saved) S.length = S.lengths.length - 1;
  function chooseLength() { go('length', TIME.length, begin, chooseLength); }
  function begin() {
    const L = S.lengths[S.length];
    if (L.id !== 'saved') { S.size = L; return startWave(0); }
    saved.on = true; S.size = LENGTHS.find(l => l.id === saved.size) ?? LENGTHS[0]; S.wave = saved.wave;
    S.themes = saved.themes; for (const p of S.seats) S.scores.set(p.id, saved.scores[p.name] ?? 0);
    S.turn = S.seats.find(p => p.name === saved.turn)?.id ?? null; event({ type: 'board' }); intro();
  }
  function save() {
    const scores = { ...(saved?.on ? saved.scores : {}) }; for (const p of S.seats) scores[p.name] = score(p.id);
    Pult.storage.set('save', { size: S.size.id, wave: S.wave, themes: S.themes, scores, turn: S.seats.find(p => p.id === S.turn)?.name });
  }

  /* ---------- волна ---------- */
  function startWave(wave) {
    const { themes, asks } = S.size, used = Pult.storage.get('used', {}), luck = LUCK.waves[wave]; S.wave = wave;
    // Берём темы, которые выпадали реже, а внутри темы оставляем порядок от лёгкого к трудному
    const list = shuffle(waves[wave]).sort((a, b) => (used[a[0]] ?? 0) - (used[b[0]] ?? 0)).slice(0, themes - !!luck); for (const [name] of list) used[name] = (used[name] ?? 0) + 1; Pult.storage.set('used', used);
    S.themes = list.map(([name, ...all]) => {
      const time = typeof all[0] === 'number' ? all.shift() : 0; // перед вопросами может стоять, сколько секунд дать на ответ
      return { name, cells: shuffle(all.map((_, i) => i)).slice(0, asks).sort((a, b) => a - b).map((i, c) => { const [ask, answer, pic = '', shot = ''] = all[i]; return { price: STEP[wave] * (c + 1), ask, answer, pic, shot, time, mod: null, done: false }; }) };
    });
    // «Лудка» занимает место одной из тем, клеток в ней столько же, сколько в самой длинной. Модификаторов под ней нет: там и так решает случай
    if (luck) S.themes.push({ name: LUCK.name, luck: true, cells: Array.from({ length: Math.max(...S.themes.map(t => t.cells.length)) }, (_, c) => ({ price: STEP[wave] * (c + 1), ask: LUCK.ask, answer: 'Решает рулетка', mod: null, done: false })) });
    S.themes = shuffle(S.themes); const cells = shuffle(S.themes.filter(t => !t.luck).flatMap(t => t.cells)); let bag = [];
    for (const one of cells.slice(0, Math.round(cells.length * HIDDEN[wave]))) { if (!bag.length) bag = shuffle(Object.keys(MODS)); one.mod = bag.pop(); }
    S.at = [0, 0]; event({ type: 'board' }); intro();
  }
  function intro() { go('intro', TIME.intro, pick, intro); }

  function pick() {
    Object.assign(S, { q: null, mod: null, note: '', answerer: null, undo: null, last: null });
    if (!S.themes.some(t => t.cells.some(c => !c.done))) return S.wave < 2 ? startWave(S.wave + 1) : startFinal();
    if (!here().some(p => p.id === S.turn)) S.turn = any(here()).id;
    if (!cell() || cell().done) S.at = nearest(S.at);
    save(); vibrate(S.turn, [60, 60, 60]); go('pick', TIME.pick, () => { S.at = any(open()); choose(); }, pick);
  }
  const open = () => S.themes.flatMap((t, r) => t.cells.flatMap((c, i) => c.done ? [] : [[r, i]])), far = ([a, b], [r, c]) => Math.abs(a - r) * 1.5 + Math.abs(b - c);
  const nearest = from => open().sort((a, b) => far(from, a) - far(from, b))[0];
  // Рамка прыгает через сыгранные клетки: сначала по прямой, а если там пусто, то к ближайшей в ту сторону
  function move(dir) {
    const [r, c] = S.at, [dr, dc] = { up: [-1, 0], down: [1, 0], left: [0, -1], right: [0, 1] }[dir], ahead = open().filter(([a, b]) => (a - r) * dr + (b - c) * dc > 0);
    const side = ([a, b]) => dr ? Math.abs(b - c) : Math.abs(a - r), along = ([a, b]) => Math.abs(dr ? a - r : b - c), next = ahead.sort((a, b) => side(a) * 3 + along(a) - side(b) * 3 - along(b))[0];
    if (!next) return event({ type: 'edge' }); S.at = next; event({ type: 'move' });
  }
  // Ход по кругу: так в финале убирают темы
  function nextTurn() { const list = S.seats, i = list.findIndex(p => p.id === S.turn); for (let k = 1; k <= list.length; k++) { const p = list[(i + k) % list.length]; if (find(p.id)) { S.turn = p.id; return; } } }

  /* ---------- модификаторы ---------- */
  function choose() {
    const c = cell(), { name, luck } = S.themes[S.at[0]]; c.done = true; S.q = { theme: name, ask: c.ask, answer: c.answer, pic: c.pic, shot: c.shot, time: c.time || TIME.answer, task: !c.answer, price: c.price, only: null, locked: [], safe: false, thief: false, straight: null, luck: !!luck, bets: new Map(), full: false, pocket: null, side: null };
    S.mod = c.mod && fit(c.mod); event({ type: 'open', at: [...S.at], mod: S.mod, luck: !!luck }); if (luck) wheel(); else if (S.mod) reveal(); else ask();
  }
  // Модификатор, который сейчас ничего не изменит, заменяем двойной ценой
  function fit(mod) {
    const top = order(), rich = top[0], poor = top.at(-1), others = here().filter(p => p.id !== S.turn);
    if (mod === 'flip' && !score(S.turn) || mod === 'robin' && (score(rich.id) < 500 || rich === poor) || MODS[mod].need && !others.length || mod === 'swap' && others.every(p => score(p.id) === score(S.turn))) return 'double';
    return mod;
  }
  function reveal() { go('mod', TIME.mod, () => MODS[S.mod].need ? target() : effect(null), reveal); }
  function target() {
    S.targets = here().filter(p => p.id !== S.turn).map(p => p.id); S.aim = Math.min(S.aim, S.targets.length - 1);
    if (!S.targets.length) return ask(); if (!find(S.turn)) return effect(any(S.targets));
    vibrate(S.turn, 60); go('target', TIME.target, () => effect(any(S.targets)), target);
  }
  function effect(id) {
    const q = S.q, me = find(S.turn), who = find(id), mine = score(S.turn), top = order(); let note = '';
    if (S.mod === 'gift') { q.only = [id]; q.straight = id; note = `Отвечает ${say(who)}`; }
    if (S.mod === 'duel') { q.only = [S.turn, id].filter(find); note = `${q.only.map(i => say(find(i))).join(' против ')}`; }
    if (S.mod === 'flip') { change(S.turn, -2 * mine); note = `${money(mine)} → ${money(-mine)}`; }
    if (S.mod === 'double') { q.price *= 2; note = `Цена вопроса ${money(q.price)}`; }
    if (S.mod === 'swap') { const his = score(id); change(S.turn, his - mine); change(id, mine - his); note = `${me ? say(me) : 'Игрок'} ⇄ ${say(who)}`; }
    if (S.mod === 'safe') { q.safe = true; note = 'Ошибайтесь на здоровье'; }
    if (S.mod === 'thief') { q.thief = true; note = `Сейчас лидер: ${say(top[0])}`; }
    if (S.mod === 'robin') { const gift = Math.floor(Math.max(0, score(top[0].id)) / 500) * 100; change(top[0].id, -gift); change(top.at(-1).id, gift); note = `${say(top[0])} → ${say(top.at(-1))}: ${money(gift)}`; }
    if (S.mod === 'spin') { const k = any([.5, 2, 5]); q.price *= k; note = `${k === .5 ? 'Половина' : k === 2 ? 'Вдвое' : 'Впятеро'}: ${money(q.price)}`; }
    if (S.mod === 'rain') { for (const p of here()) change(p.id, q.price); note = `Каждому +${money(q.price)}`; }
    S.note = note; event({ type: 'effect', mod: S.mod, id }); go('effect', TIME.effect, ask, ask); // ask: сделанное второй раз не делаем
  }

  /* ---------- «Лудка»: ставят все сразу и втайне, решает колесо ---------- */
  const stakes = () => [...S.q.bets].filter(([id]) => here().some(p => p.id === id)), ready = () => here().every(p => S.q.bets.has(p.id)); // stakes: в том порядке, в котором нажимали
  function wheel() { if (stakes().length && ready()) return spin(); S.q.full = false; go('wheel', TIME.wheel, () => { if (!stakes().length) S.idle++; spin(); }, wheel); }
  function stake(id, side) { S.q.bets.set(id, side); vibrate(id, 120); event({ type: 'bet', id }); if (ready()) full(); }
  // Поставили все: миг, чтобы увидеть, кто где, и шарик летит. К этому времени колесо уже точно стоит на месте
  function full() { S.q.full = true; S.left = Math.min(S.left, Math.max(.8, 2 - S.total + S.left)); }
  function spin() { if (!stakes().length) return truth(null); S.q.pocket ??= Math.floor(rnd() * WHEEL.length); go('spin', TIME.spin, land, spin); }
  function land() {
    const q = S.q, side = q.side = sideOf(q.pocket), list = stakes(), won = list.filter(([, s]) => s === side).map(([id]) => id), lost = list.filter(([, s]) => s !== side).map(([id]) => id);
    q.answer = q.pocket ? `${SIDES[side].name}, ${WHEEL[q.pocket]}` : SIDES[side].name; for (const id of won) { change(id, pays(side, q.price)); vibrate(id, [60, 40, 60, 40, 160]); } for (const id of lost) { change(id, -q.price); vibrate(id, 400); }
    event({ type: 'luck', side, won, lost }); truth(won[0] ?? null); // угадали несколько: дальше выбирает тот, кто нажал раньше
  }

  /* ---------- вопрос ---------- */
  const can = id => !!find(id) && !!S.q && !S.q.locked.includes(id) && (!S.q.only || S.q.only.includes(id));
  function ask() { event({ type: 'ask' }); const only = S.q.straight; if (only && can(only)) { S.answerer = only; return answer(); } S.q.straight = null; buzz(TIME.buzz); }
  function buzz(time = TIME.again) {
    S.answerer = null; if (!here().some(p => can(p.id))) return truth(null);
    go('buzz', typeof time === 'number' ? time : TIME.again, () => { S.idle++; truth(null); }, () => buzz());
  }
  function answer() { if (!find(S.answerer)) return buzz(); vibrate(S.answerer, 200); go('answer', S.q.time + TIME.judge, () => { S.q.locked.push(S.answerer); S.undo = null; buzz(); }, answer); }
  function judge(right) {
    const id = S.answerer, q = S.q, sum = q.price, list = [];
    if (right) { list.push([id, sum]); const top = order().find(p => p.id !== id); if (q.thief && top) list.push([top.id, -sum]); } else { q.locked.push(id); if (!q.safe) list.push([id, -sum]); }
    for (const [who, d] of list) change(who, d);
    S.undo = { id, list }; S.last = { id, right, d: list.find(([who]) => who === id)?.[1] ?? 0 }; vibrate(id, right ? [60, 40, 60, 40, 160] : 400); event({ type: right ? 'right' : 'wrong', id });
    if (right) truth(id); else buzz();
  }
  function truth(id) { S.winner = id; S.answerer = null; const { shot } = S.q; go('reveal', shot ? shot.endsWith('.mp4') ? TIME.film : TIME.show : TIME.reveal, close, () => truth(id)); if (!id && !S.q.side) event({ type: 'nobody' }); }
  // Следующий вопрос выбирает тот, кто ответил верно или угадал на рулетке. Верного ответа не было или ответивший уже не играет: тот же, кто выбирал этот
  const chooser = () => here().find(p => p.id === S.winner) ?? here().find(p => p.id === S.turn);
  // Его имя видно сразу, пока на экране ответ. Если дальше финал или партия закрывается, называть некого
  const nextUp = () => S.phase === 'reveal' && S.idle < IDLE && (S.wave < 2 || open().length) ? chooser() : undefined;
  function close() { S.turn = chooser()?.id ?? null; if (S.idle >= IDLE) { save(); return finish('Партия сохранена'); } pick(); }
  function takeBack() {
    const { id, list } = S.undo; for (const [who, d] of list) change(who, -d); S.undo = null; S.last = null;
    if (S.final) { S.final.i = S.final.queue.indexOf(id); return verdict(); }
    S.q.locked = S.q.locked.filter(x => x !== id); S.answerer = id; answer();
  }

  /* ---------- финал ---------- */
  function startFinal() {
    Pult.storage.set('save', null); S.themes = []; S.q = null; const used = Pult.storage.get('usedFinal', {});
    const list = shuffle(final).slice(0, FINAL_THEMES).map(([name, ...asks]) => { const [text, answer] = asks[(used[name] ?? Math.floor(rnd() * asks.length)) % asks.length]; return { name, text, answer, out: false }; });
    S.final = { themes: list, at: 0, bets: new Map(), answers: new Map(), queue: [], i: 0, theme: null }; S.wave = 3; S.turn = order().at(-1)?.id; // первым вычёркивает тот, у кого меньше баллов
    event({ type: 'board' }); const intro = () => go('intro', TIME.intro, strike, intro); intro();
  }
  const alive = () => S.final.themes.flatMap((t, i) => t.out ? [] : [i]);
  function strike() {
    const F = S.final, list = alive(); if (list.length === 1) return last();
    if (!find(S.turn) || S.turn === S.host) nextTurn(); if (!list.includes(F.at)) F.at = list.find(i => i > F.at) ?? list[0];
    vibrate(S.turn, [60, 60, 60]); go('strike', TIME.strike, () => { F.at = any(alive()); remove(); }, strike);
  }
  function remove() { const F = S.final; F.themes[F.at].out = true; event({ type: 'removed', i: F.at }); nextTurn(); strike(); }
  // Темы стоят в два столбца
  function hop(dir) {
    const F = S.final, list = alive(), row = i => i >> 1, col = i => i % 2, cost = i => ({ up: row(F.at) - row(i), down: row(i) - row(F.at), left: col(F.at) - col(i), right: col(i) - col(F.at) })[dir];
    const off = i => dir === 'up' || dir === 'down' ? Math.abs(col(i) - col(F.at)) * 3 : Math.abs(row(i) - row(F.at)), next = list.filter(i => cost(i) > 0).sort((a, b) => cost(a) + off(a) - cost(b) - off(b))[0];
    if (next === undefined) return event({ type: 'edge' }); F.at = next; event({ type: 'move' });
  }
  function last() {
    const F = S.final; F.theme = F.themes[alive()[0]]; const used = Pult.storage.get('usedFinal', {}), all = final.find(([name]) => name === F.theme.name).slice(1); used[F.theme.name] = (all.findIndex(a => a[0] === F.theme.text) + 1) % all.length; Pult.storage.set('usedFinal', used);
    F.queue = order().reverse().map(p => p.id).filter(id => score(id) > 0); event({ type: 'theme' }); go('last', TIME.last, F.queue.length ? bets : win, last);
  }
  const inFinal = () => S.final.queue.filter(find);
  function bets() { const F = S.final; for (const id of F.queue) if (!F.bets.has(id)) F.bets.set(id, { sum: 0, done: false }); if (inFinal().every(id => F.bets.get(id).done)) return write(); go('bet', TIME.bet, write, bets); }
  function betStep(id, dir) {
    const b = S.final.bets.get(id), max = score(id), tenth = Math.max(100, Math.round(max / 1000) * 100), to = b.sum + { up: tenth, down: -tenth, right: 100, left: -100 }[dir], sum = Math.max(0, Math.min(max, to));
    if (sum === b.sum) return vibrate(id, [30, 30, 30]); b.sum = sum; vibrate(id, 25);
  }
  function betDone(id, all) { const b = S.final.bets.get(id); if (all) b.sum = score(id); b.done = true; vibrate(id, 120); event({ type: 'bet', id }); if (inFinal().every(i => S.final.bets.get(i).done)) write(); }
  function write() { if (inFinal().every(id => S.final.answers.has(id))) return startVerdicts(); go('write', TIME.write, () => { for (const id of inFinal()) if (!S.final.answers.has(id)) S.final.answers.set(id, String(find(id).draft ?? '').trim()); startVerdicts(); }, write); }
  function startVerdicts() { S.final.i = 0; verdict(); }
  function verdict() {
    const F = S.final; S.last = null; while (F.i < F.queue.length && !find(F.queue[F.i])) F.i++;
    if (F.i >= F.queue.length) return go('truth', TIME.truth, win, () => win());
    S.answerer = F.queue[F.i]; event({ type: 'show', id: S.answerer }); go('verdict', TIME.verdict, () => settle(false), verdict);
  }
  function settle(right) {
    const id = S.answerer, d = (right ? 1 : -1) * S.final.bets.get(id).sum; change(id, d); S.undo = { id, list: [[id, d]] }; S.last = { id, right, d }; vibrate(id, right ? [60, 40, 160] : 400);
    event({ type: right ? 'right' : 'wrong', id }); const next = () => { S.undo = null; S.final.i++; verdict(); }; go('result', TIME.result, next, next);
  }
  function win() { S.answerer = null; S.champion = order()[0]?.id; event({ type: 'win', id: S.champion }); go('win', TIME.win, () => finish(), win); }
  function finish(title) {
    if (S.over) return; S.over = true; const host = find(S.host);
    Pult.finish({ ...(title && { title }), text: title ? 'Выберите «Продолжить» в начале следующей партии' : host ? `Ведущий: ${host.name}` : '', scores: here().map(p => ({ player: p, score: score(p.id), label: money(score(p.id)) })), unit: ['балл', 'балла', 'баллов'] });
  }

  /* ---------- ведущий правит баллы ---------- */
  function edit(act) {
    const E = S.edit, list = here(); if (!list.length) return void (S.edit = null); E.left = TIME.edit; E.i = Math.max(0, Math.min(E.i, list.length - 1)); const p = list[E.i];
    if (act === 'left' || act === 'right') { E.i = (E.i + (act === 'left' ? -1 : 1) + list.length) % list.length; event({ type: 'move' }); return; }
    const d = { up: 100, down: -100, plus: 1000, minus: -1000, sign: -2 * score(p.id) }[act]; if (d) { change(p.id, d); vibrate(S.host, 25); event({ type: 'edited' }); }
    if (act === 'tap') { S.edit = null; if (!S.final) save(); }
  }
  const canEdit = () => !['host', 'length', 'spin', 'win'].includes(S.phase);

  function command(act) { // всё, что делает ведущий
    if (S.edit) return edit(act);
    if (act === 'edit' && canEdit()) { S.edit = { i: 0, left: TIME.edit }; return; }
    const { phase } = S;
    if (phase === 'length') { if (act === 'left' || act === 'right') { S.length = (S.length + (act === 'left' ? -1 : 1) + S.lengths.length) % S.lengths.length; event({ type: 'move' }); } if (act === 'tap') begin(); return; }
    if (act === 'undo' && S.undo && ['buzz', 'reveal', 'result'].includes(phase)) return takeBack();
    if (act === 'wave' && phase === 'pick') { if (!S.sure) { S.sure = true; return; } return S.wave < 2 ? startWave(S.wave + 1) : startFinal(); }
    if (phase === 'answer' && (act === 'right' || act === 'left')) return judge(act === 'right');
    if (phase === 'verdict' && (act === 'right' || act === 'left')) return settle(act === 'right');
    if (phase === 'buzz' && act === 'up') return truth(null);
    if (act === 'tap' && ['intro', 'mod', 'effect', 'wheel', 'reveal', 'result', 'last', 'truth'].includes(phase)) return end();
  }

  /* ---------- события пульта ---------- */
  const live = () => !S.over, busy = player => { S.idle = 0; return S.edit && player.id !== S.host; };
  Pult.on('press', ({ player, button }) => {
    if (!live() || busy(player)) return; const { id } = player;
    if (button === 'host' && S.phase === 'host') return setHost(player);
    if (button === 'buzz' && S.phase === 'buzz' && can(id)) { S.answerer = id; S.undo = null; S.last = null; event({ type: 'buzz', id }); return answer(); }
    if (S.phase === 'bet' && S.final.bets.get(id) && !S.final.bets.get(id).done) { if (button === 'bet') betDone(id); if (button === 'all') betDone(id, true); }
  });
  Pult.on('swipe', ({ player, dir }) => {
    if (!live() || busy(player)) return; const { id } = player;
    if (S.phase === 'pick' && id === S.turn) return move(dir);
    if (S.phase === 'strike' && id === S.turn) return hop(dir);
    if (S.phase === 'target' && id === S.turn && (dir === 'left' || dir === 'right')) { S.aim = (S.aim + (dir === 'left' ? -1 : 1) + S.targets.length) % S.targets.length; event({ type: 'move' }); }
    if (S.phase === 'bet' && S.final.bets.get(id) && !S.final.bets.get(id).done) betStep(id, dir);
  });
  Pult.on('tap', ({ player }) => {
    if (!live() || busy(player) || player.id !== S.turn) return;
    if (S.phase === 'pick') choose(); else if (S.phase === 'strike') remove(); else if (S.phase === 'target') effect(S.targets[S.aim]);
  });
  Pult.on('answer', ({ player, value }) => { if (!live()) return; S.idle = 0; if (S.phase !== 'write' || !S.final.queue.includes(player.id) || S.final.answers.has(player.id)) return; S.final.answers.set(player.id, String(value).trim()); event({ type: 'bet', id: player.id }); if (inFinal().every(id => S.final.answers.has(id))) startVerdicts(); });
  Pult.on('message', ({ player, data }) => {
    if (!live() || !data?.act) return; const { id } = player, act = String(data.act); if (id === S.host) { if (data.n !== S.n && !S.edit) return; S.idle = 0; return command(act); }
    if (busy(player) || data.n !== S.n || S.phase !== 'wheel') return; if (Object.hasOwn(SIDES, act) && !S.q.bets.has(id) && S.seats.some(p => p.id === id)) stake(id, act);
  });
  Pult.on('join', ({ player }) => { if (S.host && player.id !== S.host) sit(player); });
  Pult.on('leave', ({ player }) => {
    if (!live()) return; const { id } = player;
    if (Pult.players.length < MIN) return finish(S.themes.length ? 'Партия сохранена' : undefined);
    if (id === S.host) { S.edit = null; return chooseHost(); }
    if (S.phase === 'host') return; if (S.phase === 'target' && S.targets.includes(id)) return target(); if (S.phase === 'wheel') return void (stakes().length && ready() && full());
    if ([S.turn, S.answerer].includes(id) && ['pick', 'strike', 'target', 'answer', 'verdict'].includes(S.phase) || ['buzz', 'bet', 'write'].includes(S.phase) && (S.phase !== 'buzz' || !here().some(p => can(p.id)))) { if (S.phase === 'answer') S.q.locked.push(id); again(); }
  });

  /* ---------- пульты: каждый кадр из состояния ---------- */
  function hostPage() {
    const q = S.q, F = S.final, who = find(S.answerer), page = (head, more = {}) => ({ n: S.n, head, ...more }), btns = canEdit() ? [{ act: 'edit', label: 'Баллы' }] : [], turn = find(S.turn), full = q && { ask: q.ask, answer: q.answer, ...(q.task && { note: 'Засчитать или нет, решаешь ты' }) }; // у задания верного ответа нет
    if (S.edit) { const p = here()[S.edit.i] ?? here()[0]; return page('Правка баллов', { big: p ? `${p.name}: ${money(score(p.id))}` : '', dirs: { left: 'Игрок', right: 'Игрок', up: '+100', down: '−100' }, tap: 'Касание: готово', btns: [{ act: 'minus', label: '−1000' }, { act: 'sign', label: '±' }, { act: 'plus', label: '+1000' }] }); }
    const undo = S.undo ? [{ act: 'undo', label: 'Передумать' }] : [], next = 'Касание: дальше';
    switch (S.phase) {
      case 'length': return page('Ты ведущий', { big: S.lengths[S.length].name, note: 'Какую партию играем?', dirs: { left: 'Листать', right: 'Листать' }, tap: 'Касание: начать' });
      case 'pick': return page(`Выбирает ${turn?.name ?? ''}`, { note: 'Ответ на вопрос увидишь только ты', btns: [...btns, { act: 'wave', label: S.sure ? 'Точно?' : S.wave < 2 ? 'След. волна' : 'В финал' }] });
      case 'target': return page(MODS[S.mod].name, { note: `${MODS[S.mod].need} Решает ${turn?.name ?? ''}`, btns });
      case 'mod': case 'effect': return page(MODS[S.mod].name, { note: MODS[S.mod].text, tap: next, btns });
      case 'buzz': return page('Прочитай вслух', { ...full, dirs: { up: q.task ? 'Никто не хочет' : 'Никто не знает' }, btns: [...undo, ...btns] });
      case 'answer': return page(`Отвечает ${who?.name ?? ''}`, { ...full, dirs: { left: 'Неверно', right: 'Верно' }, btns });
      case 'wheel': return page(`${q.theme}: ${money(q.price)}`, { note: `Ставят все, ты крутишь колесо. Поставили: ${stakes().length} из ${here().length}`, tap: stakes().length ? 'Касание: крутить' : 'Касание: никто не ставит', btns });
      case 'spin': return page('Колесо крутится', { note: 'Смотри на большой экран' });
      case 'reveal': return page(q.luck ? q.side ? S.winner ? 'Есть угадавшие' : 'Никто не угадал' : 'Никто не поставил' : S.last?.right ? q.task ? 'Засчитано!' : 'Верно!' : q.task ? 'Никто не взялся' : 'Никто не ответил', { ask: q.ask, answer: q.answer, tap: next, btns: [...undo, ...btns] });
      case 'strike': return page(`Вычёркивает ${turn?.name ?? ''}`, { note: 'Останется одна тема', btns });
      case 'bet': return page('Все ставят', { note: `Тема: ${F.theme.name}`, btns });
      case 'write': return page('Прочитай вслух', { ask: F.theme.text, answer: F.theme.answer, btns });
      case 'verdict': return page(`${who?.name ?? ''} отвечает`, { ask: F.answers.get(S.answerer) || 'Ответа нет', answer: F.theme.answer, dirs: { left: 'Неверно', right: 'Верно' }, btns });
      case 'result': return page(S.last?.right ? 'Верно' : 'Неверно', { answer: F.theme.answer, tap: next, btns: [...undo, ...btns] });
      default: return page('Ты ведущий', { note: 'Смотри на большой экран', tap: ['intro', 'last', 'truth'].includes(S.phase) ? next : '', btns });
    }
  }
  // Стол «Лудки»: один и тот же экран от ставки до итога, меняются только слова и подсветка
  function table(p) {
    const { price, bets, side } = S.q, mine = bets.get(p.id) ?? null, page = (head, note) => ({ n: S.n, head, note, mine, side, open: S.phase === 'wheel' && !mine, bets: Object.fromEntries(Object.entries(SIDES).map(([id, { name }]) => [id, [name, `+${money(pays(id, price))}`]])) });
    if (S.phase === 'wheel') return mine ? page(`Ты ${SIDES[mine].on}`, S.q.full ? 'Смотри на экран' : 'Ждём остальных') : page(`Ставка: ${money(price)}`, `Не угадаешь: минус ${money(price)}`);
    if (S.phase === 'spin') return page(mine ? `Ты ${SIDES[mine].on}` : 'Без ставки', 'Смотри на экран');
    return page(!mine ? 'Без ставки' : mine === side ? `Есть! +${money(pays(side, price))}` : `Мимо: −${money(price)}`, nextUp()?.id === p.id ? 'Дальше выбираешь ты' : 'Смотри на экран');
  }
  function pad(p) {
    const key = `${S.phase}-${S.n}`, still = !!S.edit, turn = find(S.turn), wait = (title, text) => ({ type: 'buttons', key: 'wait', title, text, enabled: false, buttons: [{ id: 'buzz', label: 'Отвечаю!' }] }), look = (title, text) => ({ type: 'notice', title, text });
    if (S.phase === 'host') return { type: 'buttons', key, title: 'Кто ведёт игру?', text: 'Ведущий читает вопросы и судит, сам не отвечает', buttons: [{ id: 'host', label: 'Я ведущий' }] };
    if (p.id === S.host) return { type: 'page', data: hostPage() };
    const mine = p.id === S.turn, F = S.final;
    if (S.phase === 'pick' && mine) return { type: 'touch', key, enabled: !still, icon: 'swipe', title: 'Твой ход', text: 'Свайпами веди рамку на экране, коснись, чтобы открыть' };
    if (S.phase === 'strike' && mine) return { type: 'touch', key, enabled: !still, icon: 'close', title: 'Вычеркни тему', text: 'Свайпами веди рамку на экране, коснись, чтобы убрать' };
    if (S.phase === 'target' && mine) return { type: 'touch', key, enabled: !still, icon: 'players', title: MODS[S.mod].need, text: 'Свайп влево или вправо, потом касание' };
    if (S.phase === 'buzz') { const on = can(p.id); return { type: 'buttons', key, title: on ? S.q.task ? 'Сможешь? Жми!' : 'Знаешь? Жми!' : S.q.locked.includes(p.id) ? 'Уже была попытка' : 'Этот вопрос не твой', enabled: on && !still, buttons: [{ id: 'buzz', label: 'Отвечаю!' }] }; }
    if (S.phase === 'answer' && S.answerer === p.id) return look('Говори ответ вслух', 'Ведущий слушает');
    if (S.q?.luck && ['wheel', 'spin', 'reveal'].includes(S.phase)) return { type: 'page', enabled: !still, data: table(p) };
    if (F) {
      const b = F.bets.get(p.id), plays = F.queue.includes(p.id);
      if (S.phase === 'bet' && plays) return b.done ? look(`Ставка: ${money(b.sum)}`, 'Принято. Ждём остальных') : { type: 'touch', key, enabled: !still, icon: 'star', title: `Ставка: ${money(b.sum)}`, text: 'Вверх и вниз много, вбок по 100', buttons: [{ id: 'bet', label: 'Поставить' }, { id: 'all', label: 'Ва-банк!' }] };
      if (S.phase === 'write' && plays) return { type: 'text', key, enabled: !still, title: 'Твой ответ', text: F.bets.get(p.id) ? `Ставка: ${money(F.bets.get(p.id).sum)}` : '', max: 40, placeholder: 'Напиши ответ' };
      if (['bet', 'write'].includes(S.phase)) return look('В финале нужны баллы', 'Болей за остальных');
      return look(S.phase === 'strike' ? `Вычёркивает ${turn?.name ?? ''}` : 'Смотри на экран');
    }
    return wait(S.phase === 'pick' ? `Выбирает ${turn?.name ?? ''}` : S.phase === 'answer' ? `Отвечает ${find(S.answerer)?.name ?? ''}` : nextUp()?.id === p.id ? 'Дальше выбираешь ты' : 'Смотри на экран');
  }
  const pads = () => { for (const p of Pult.players) p.pad(pad(p)); };

  function tick(dt) {
    if (S.over) return;
    if (S.edit) { S.edit.left -= dt; if (S.edit.left <= 0) edit('tap'); } else { S.left -= dt; if (dt && S.left <= 0) { S.left = 0; end(); } }
    if (!S.over) pads();
  }
  go('host', TIME.host, () => setHost(Pult.players[0])); pads();
  return { S, tick, score, find, here, can, order, say, nextUp, hosts: () => find(S.host) };
}
