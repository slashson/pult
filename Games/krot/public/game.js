// Партия целиком: что за чем идёт, пульты, голоса, кто ушёл и чем кончилось.
// Кто крот, знает только этот файл. Экрану и звуку (stage) достаётся game: в нём лишь то, что и так видно всем. Имя крота попадает туда одно, в reveal, когда игра уже решена.
import { CREW, SHIFTS, TIME } from './numbers.js';
import * as S from './shift.js';
import { NOBODY, tally } from './votes.js';

// Обе роли на любом телефоне занимают ровно четыре строки: через плечо видно только, что текст есть у каждого.
// Внутри строки пробелы неразрывные, а две строки в одну не помещаются даже на большом телефоне
const lines = (...rows) => rows.map(r => r.replaceAll(' ', '\u00a0').replace('-', '\u2060-\u2060')).join(' ');
export const ROLE = {
  crew: lines('Ты в бригаде.', 'Крути по стрелке', 'и смотри, у кого', 'рвутся цепи.'),
  mole: lines('Ты крот. Вреди:', 'два-три оборота', 'против стрелки,', 'и цепь лопнет.'),
};
const WORKING = { type: 'stick', key: 'work', title: 'Беги и крути', icon: 'restart' }, WATCH = { type: 'notice', title: 'Смотри на телевизор', icon: 'up' };
const LEARN = 1.5, FRAME = .05; // оборотов по стрелке, чтобы разминка засчитала; шаг записи для повтора

export function play(Pult, stage, rnd = Math.random) {
  const seats = Pult.players.map(p => ({ id: p.id, player: p, gone: false })), crew = n => CREW[Math.max(4, Math.min(8, n))];
  const world = S.bridge(seats.map(s => s.id)), game = {
    phase: 'lobby', now: 0, since: 0, until: 0, // часы партии: на паузе стоят
    seats, world, shift: 0, plan: crew(seats.length).plan, charges: [...crew(seats.length).charges], best: 0, spent: 0,
    ready: new Set(),  // кто уже нажал, проголосовал или прошёл разминку: только сам факт
    clean: new Set(),  // кого проверили прожектором: не крот
    ballot: null,      // идёт голосование. votes появятся, когда закончат все
    verdict: null,     // под прожектором. guilty появится вместе с ответом
    reveal: null,      // развязка: кто крот и повтор его проделок
  };
  let mole = null, turn = null, ballots = new Map(), again = new Map(), asked = 0, tape = [], shot = 0;

  const go = (phase, time, next) => { Object.assign(game, { phase, since: game.now, until: game.now + time, ready: new Set() }); turn = next; stage.event({ type: 'phase', phase }); };
  const hurry = time => { game.until = Math.min(game.until, game.now + time); };
  const everyone = () => Pult.players.every(p => game.ready.has(p.id));
  const suspects = () => Pult.players.filter(p => !game.clean.has(p.id));
  const charged = () => game.charges.filter(c => game.best >= c).length; // сколько зарядов уже накопили за партию

  /* ---------- разминка: крота ещё нет, поэтому можно сказать человеку, что он крутит не туда ---------- */
  function warm() {
    Pult.pad(WORKING); S.open(world, { time: 999, dark: [], gold: 0 }, 0, rnd);
    for (const m of world.miners) Object.assign(m, { hint: 'run', right: 0, wrong: 0 });
    go('warm', TIME.warm[1], role);
  }
  function learn(dt) {
    for (const m of world.miners) {
      const cart = m.winch === null ? null : world.winches[m.winch].cart, turning = cart && m.work > .2, ok = turning && Math.sign(m.finger.spin) === cart.dir;
      if (ok) { m.right += Math.abs(m.finger.spin) * dt; m.wrong = 0; } else if (turning) m.wrong += dt;
      if (m.right > LEARN && !game.ready.has(m.id)) { game.ready.add(m.id); stage.event({ type: 'learned', id: m.id }); }
      m.hint = turning && !ok ? m.wrong > .3 ? 'wrong' : m.hint : game.ready.has(m.id) ? 'done' : m.winch === null ? 'run' : 'turn';
    }
    if (everyone() && game.now - game.since > TIME.warm[0]) hurry(1.6);
  }

  /* ---------- роли ---------- */
  function role() {
    S.close(world); S.forget(world); for (const m of world.miners) m.hint = null;
    mole = Pult.players[Math.floor(rnd() * Pult.players.length)].id;
    go('role', TIME.role, () => brief(0)); tell('role', 'Понятно');
  }
  // Тайна у всех одним и тем же пультом. Её дают и на летучке: роль можно перечитать
  const tell = (key, label) => { for (const p of Pult.players) p.pad({ type: 'secret', key: `${key}-${game.shift}`, title: 'Кто ты?', text: p.id === mole ? ROLE.mole : ROLE.crew, icon: 'players', buttons: [{ id: 'ok', label, enabled: !game.ready.has(p.id) }] }); };

  /* ---------- смена ---------- */
  function brief(k) { game.shift = k; Pult.pad(WORKING); go('brief', TIME.brief, shift); }
  function shift() {
    const k = game.shift; S.open(world, SHIFTS[k], crew(Pult.players.length).rot[k], rnd); shot = 0;
    go('shift', SHIFTS[k].time, debrief);
  }
  function work(dt) {
    record(); game.best = Math.max(game.best, world.crystals);
    if (world.crystals >= game.plan) { S.close(world); finale('plan'); }
  }
  function record() { // запись для повтора. Экран её не видит
    if (world.time < shot) return; shot = world.time + FRAME;
    tape.push({ round: world.round, at: world.time, dark: world.dark, miners: world.miners.map(m => [m.id, m.x, m.winch, m.slot, m.work ? m.finger.spin : 0, m.face]), carts: world.winches.map(l => l.cart && { n: l.cart.n, h: l.cart.h, dir: l.cart.dir, gold: l.cart.gold }) });
  }

  /* ---------- летучка и голосование ---------- */
  function debrief() {
    S.close(world); const last = game.shift === SHIFTS.length - 1, left = charged() - game.spent + (last ? 1 : 0);
    if (left > 0) vote(last, left); else { go('talk', TIME.talk, next); tell('talk', 'Дальше'); }
  }
  const next = () => brief(game.shift + 1);
  function vote(last, left) {
    ballots = new Map(); again = new Map(); asked++;
    if (suspects().length < 2) return judge(suspects()[0].id, true); // остался один непроверенный: и так ясно
    game.ballot = { last, left, votes: null, how: null, tied: [] }; go('vote', last ? TIME.last : TIME.vote, count); for (const p of Pult.players) ask(p);
  }
  function ask(p) {
    const options = suspects().filter(o => o !== p).map(o => ({ id: o.id, player: o })); if (!game.ballot.last) options.push({ id: NOBODY, label: 'Пока никого' });
    p.pad({ type: 'choice', key: `vote-${asked}-${again.get(p.id) ?? 0}`, title: 'Кто крот?', confirm: 'Голосовать', options });
  }
  function voted() { if (everyone()) hurry(.7); else if (Pult.players.length - game.ready.size === 1) hurry(TIME.hurry); }
  function count() {
    const { last, left } = game.ballot, known = suspects().map(p => p.id);
    // Выбрал, но не успел нажать «Голосовать»: считаем
    for (const p of Pult.players) if (!ballots.has(p.id) && p.draft !== p.id && (known.includes(p.draft) || p.draft === NOBODY && !last)) ballots.set(p.id, p.draft);
    const { how, who, tied } = tally(ballots, known, last, rnd); Object.assign(game.ballot, { votes: new Map(ballots), how, tied, who });
    Pult.pad(WATCH); go('count', TIME.count + ballots.size * .22, () => {
      if (who) judge(who); else if (last) finale('escaped'); // в последний раз промолчали все: проверять некого
      else next();
    });
  }

  /* ---------- прожектор ---------- */
  function judge(who, sure = false) {
    Pult.pad(WATCH); game.verdict = { who, sure, guilty: null };
    go('drum', TIME.drum, () => {
      game.verdict.guilty = who === mole;
      if (who === mole) return finale('caught');
      game.clean.add(who); if (!sure) game.spent++;
      go('verdict', TIME.verdict, proceed);
    });
  }
  function proceed() {
    if (game.shift < SHIFTS.length - 1) return next();
    const left = charged() - game.spent + 1; if (left > 0) vote(true, left); else finale('escaped');
  }

  /* ---------- развязка ---------- */
  function finale(how) {
    Pult.pad(WATCH);
    // Показываем до трёх проделок: по одной из каждой смены, при свете и поближе к концу
    const done = world.broken.map(t => ({ ...t, snap: world.snaps.find(s => s.cart === t.cart && s.round === t.round) })).filter(t => t.snap), tricks = done.filter(t => t.by === mole), best = [];
    for (let k = 1; k <= SHIFTS.length; k++) { const list = tricks.filter(t => t.round === k); if (list.length) best.push(list.findLast(t => !t.snap.dark) ?? list.at(-1)); }
    const acts = [{ type: 'unmask', time: TIME.unmask }]; for (const t of best) { const from = Math.max(0, t.at - 1.7), to = t.snap.at + 1.1; acts.push({ type: 'replay', time: to - from + .3, from, to, trick: t, frames: tape.filter(f => f.round === t.round && f.at >= from - .1 && f.at <= to + .1) }); }
    acts.push({ type: 'end', time: TIME.end }); let at = 0; for (const a of acts) { a.at = at; at += a.time; }
    game.reveal = { how, mole, tricks: tricks.length, slips: done.length - tricks.length, acts }; /* slips: столько цепей порвала сама бригада, по ошибке */ result = how; go('finale', at, () => end(how));
  }
  let result = null; // чем кончилось, если это уже ясно
  function end(how) {
    const people = Pult.players, him = seats.find(s => s.id === mole)?.player, tricks = world.broken.filter(t => t.by === mole && world.snaps.some(s => s.cart === t.cart && s.round === t.round)).length;
    const won = { escaped: [him], few: null }[how] ?? people.filter(p => p !== him), total = Pult.storage.get('wins', { crew: 0, mole: 0 });
    if (won) { total[how === 'escaped' ? 'mole' : 'crew']++; Pult.storage.set('wins', total); }
    const title = { plan: 'План готов! Бригада победила', caught: 'Крот пойман! Бригада победила', fled: 'Крот сбежал! Бригада победила', escaped: `Победа крота: ${him?.name}`, few: 'Бригада распалась' }[how];
    const loads = id => world.miners.find(m => m.id === id)?.loads ?? 0, many = (n, words) => `${n} ${Pult.plural(n, words)}`;
    Pult.finish({
      title, ...(won ? { winners: won } : { win: false }), text: `${how === 'escaped' ? `Кристаллы: ${world.crystals} из ${game.plan}. ` : him ? `Вредитель: ${him.name}. ` : ''}Всего\u00a0побед: бригада\u00a0${total.crew}, крот\u00a0${total.mole}`,
      // У проигравших мест нет: «Второе место» после победы крота никого не порадует
      scores: people.map(p => ({ player: p, score: won && !won.includes(p) ? null : loads(p.id), label: p === him ? `Крот, ${many(tricks, ['обрыв', 'обрыва', 'обрывов'])}` : many(loads(p.id), ['подъём', 'подъёма', 'подъёмов']) })),
    });
  }

  /* ---------- люди ---------- */
  Pult.on('press', ({ player, button }) => {
    if (button !== 'ok' || !['role', 'talk'].includes(game.phase) || game.ready.has(player.id)) return;
    game.ready.add(player.id); stage.event({ type: 'ready', id: player.id }); tell(game.phase, game.phase === 'role' ? 'Понятно' : 'Дальше'); if (everyone()) hurry(.9);
  });
  Pult.on('answer', ({ player, value }) => {
    if (game.phase !== 'vote' || game.ready.has(player.id)) return;
    ballots.set(player.id, value); game.ready.add(player.id); stage.event({ type: 'ready', id: player.id }); voted();
  });
  Pult.on('leave', ({ player }) => {
    const seat = seats.find(s => s.id === player.id); if (!seat || seat.gone) return;
    seat.gone = true; S.remove(world, player.id); game.ready.delete(player.id);
    if (player.id === mole && !result) return end('fled');
    if (Pult.players.length < 4) return end(result ?? 'few');
    if (result) return; // всё уже решено, развязку досмотрят остальные
    stage.event({ type: 'gone', id: player.id }); fewer();
    if (game.phase === 'role' || game.phase === 'talk') { if (everyone()) hurry(.9); }
    if (game.phase === 'vote') revote(player.id);
    // Ушёл тот, кого сейчас проверяют: прожектор не потрачен
    if ((game.phase === 'count' || game.phase === 'drum') && [game.verdict?.who, game.ballot?.who].includes(player.id)) { game.verdict = null; if (game.shift < SHIFTS.length - 1) next(); else vote(true, game.ballot?.left ?? 1); }
  });
  // Голос за ушедшего пропал: спрашиваем этого человека ещё раз. У остальных просто стало на один вариант меньше.
  function revote(id) {
    ballots.delete(id); if (suspects().length < 2) return judge(suspects()[0].id, true);
    for (const [who, value] of ballots) if (value === id) { ballots.delete(who); game.ready.delete(who); again.set(who, (again.get(who) ?? 0) + 1); }
    for (const p of Pult.players) ask(p); voted();
  }
  // Рук стало меньше: план на оставшееся время тоже
  function fewer() {
    const n = Pult.players.length, was = crew(n + 1).plan, now = crew(n).plan, done = game.phase === 'shift' ? (game.now - game.since) / SHIFTS[game.shift].time : ['warm', 'role', 'brief'].includes(game.phase) ? 0 : 1;
    const left = 1 - (game.shift + done) / SHIFTS.length, plan = Math.max(world.crystals + 1, Math.round(game.plan - (was - now) * Math.max(0, left)));
    game.charges = game.charges.map(c => game.best >= c ? c : Math.max(game.best + 1, Math.min(plan - 1, Math.round(c * plan / game.plan)))); game.plan = plan;
  }

  /* ---------- время ---------- */
  Pult.loop((dt, time) => {
    game.now = time;
    if (dt) {
      if (['warm', 'brief', 'shift'].includes(game.phase)) S.step(world, dt, id => Pult.players.find(p => p.id === id), rnd);
      if (game.phase === 'warm') learn(dt); else if (game.phase === 'shift') work(dt);
      for (const e of world.events.splice(0)) { feel(e); stage.event(e); }
      if (turn && game.now >= game.until) { const then = turn; turn = null; then(); }
    }
    stage.draw(game, dt);
  });
  // Вибрация только от того, что видно всем: у всех, кто держит эту лебёдку, она одинаковая
  function feel(e) {
    const buzz = (ids, pattern) => { for (const p of Pult.players) if (ids.includes(p.id)) p.vibrate(pattern); };
    if (e.type === 'grab') buzz([e.id], 18); else if (e.type === 'load') buzz(e.ids, [35, 45, 35]); else if (e.type === 'snap') buzz(e.ids, 260);
  }

  Pult.on('start', warm); Pult.pad(WORKING); // виден уже в правилах, можно попробовать
  return game;
}
