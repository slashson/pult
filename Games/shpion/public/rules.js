// Партия «Шпиона». Кто шпион и какое место загадано, знает только этот файл: экран и звук узнают это в ту секунду, когда карта переворачивается.
import { IDS } from './places.js';
import { PLACES_IN_ROUND, POINTS, ROUNDS, TIME, majority } from './numbers.js';

const PAINTS = 6, NEED = 3; // сколько наборов красок; меньше трёх играть нельзя
export function play(Pult, view, rnd = Math.random) {
  const pick = list => list[Math.floor(rnd() * list.length)], shuffled = list => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const seats = Pult.players.map(player => ({ id: player.id, player, gone: false })), rounds = ROUNDS(seats.length);
  let spy = null, place = null; // тайна раунда
  let agreed = Infinity; // когда начать голосование раньше времени: until не трогаем, иначе диктор успеет крикнуть, что время кончается

  /* ---------- что загадано на всю партию ---------- */
  // Места, которые уже были сегодня, стараемся не повторять. Краски у каждого раунда свои.
  const recent = [Pult.storage.get('recent', [])].flat().filter(id => IDS.includes(id)), fresh = shuffled(IDS.filter(id => !recent.includes(id))), targets = [...fresh, ...recent].slice(0, rounds), paints = shuffled(Array.from({ length: PAINTS }, (_, i) => i));
  const plan = targets.map((id, i) => ({ list: shuffled([id, ...shuffled(IDS.filter(other => other !== id)).slice(0, PLACES_IN_ROUND - 1)]), paint: paints[i % PAINTS] }));

  const game = {
    phase: 'lobby', round: 0, rounds, now: 0, since: 0, until: Infinity, seats, plan, list: plan[0].list, paint: plan[0].paint,
    hands: new Map(), calls: new Set(), votes: new Map(), first: null, points: new Map(seats.map(s => [s.id, 0])), gains: new Map(),
    aim: null, reveal: null, shown: null, accused: null, history: [], wins: { spies: 0, agents: 0, ...Pult.storage.get('wins', {}) },
    get alive() { return seats.filter(s => !s.gone); }, get need() { return majority(this.alive.length); }, get left() { return Math.max(0, this.until - this.now); },
  };
  const tell = (type, more) => view.event?.({ type, ...more }), seat = id => seats.find(s => s.id === id), hand = id => game.hands.get(id);
  const to = (phase, time) => { Object.assign(game, { phase, since: game.now, until: game.now + time }); tell('phase', { phase }); };

  /* ---------- раунд ---------- */
  function newRound() {
    const { list, paint } = plan[game.round]; place = targets[game.round]; spy = null;
    Object.assign(game, { round: game.round + 1, list, paint, first: null, aim: null, reveal: null, shown: null, accused: null }); game.hands.clear(); game.calls.clear(); game.votes.clear(); game.gains.clear();
    to('mix', game.round === 1 ? TIME.opening : TIME.mix);
  }
  function deal() {
    spy = pick(game.alive).id; Pult.storage.set('recent', [...recent.filter(id => id !== place), place].slice(-Math.floor(IDS.length / 2))); recent.push(place);
    game.alive.forEach((s, i) => game.hands.set(s.id, { throwAt: game.now + TIME.dealStart + i * TIME.dealStep, thrown: false, dealt: false, open: false, seen: false, given: false }));
    to('deal', Math.max(game.round === 1 ? TIME.dealFirst : 0, TIME.dealStart + game.alive.length * TIME.dealStep + TIME.fly + TIME.dealEnd));
  }
  function talk() { agreed = Infinity; game.first = pick(game.alive).id; to('talk', TIME.talk(game.alive.length)); }
  function vote() { for (const h of game.hands.values()) h.open = false; to('vote', TIME.vote); }
  // Карты уезжают из телефонов обратно на стол: каждый смахивает свою, а кто не успел, у того она уезжает сама
  function give(how) { for (const h of game.hands.values()) h.open = false; game.how = how; to('give', TIME.give); }
  function back(id) { const h = hand(id); if (!h || h.given) return; h.given = true; h.open = false; tell('given', { id }); if (game.alive.every(s => hand(s.id)?.given ?? true)) game.until = game.now + TIME.land; }

  function judge() {
    if (game.how === 'named') return unmask();
    const count = new Map(); for (const id of game.votes.values()) count.set(id, (count.get(id) ?? 0) + 1);
    const top = Math.max(0, ...count.values()), first = [...count].filter(([, k]) => k === top).map(([id]) => id);
    if (first.length !== 1) { game.how = 'split'; return to('split', TIME.split); }
    game.accused = first[0]; to('drum', TIME.drum);
  }
  const show = id => tell('flip', { id, face: id === spy ? 'spy' : place });
  function accuse() {
    const caught = game.accused === spy; game.how = caught ? 'caught' : 'wrong'; if (caught) game.reveal = { spy }; show(game.accused); game.shown = { id: game.accused, spy: caught }; to('shown', TIME.shown);
  }
  function unmask() { game.reveal = { ...game.reveal, spy }; to('unmask', TIME.unmask); show(spy); }
  function verdict() {
    const named = game.how === 'caught' || game.how === 'named', guess = named && game.aim !== null ? game.list[game.aim] : null, right = guess === place, won = game.how === 'fled' ? 'agents' : right || ['wrong', 'split'].includes(game.how) ? 'spies' : 'agents';
    const add = (id, n) => { if (n && !seat(id).gone) { game.gains.set(id, (game.gains.get(id) ?? 0) + n); game.points.set(id, game.points.get(id) + n); } };
    if (won === 'spies') add(spy, game.how === 'caught' ? POINTS.lucky : POINTS.hidden);
    for (const s of seats) if (s.id !== spy) add(s.id, (won === 'agents' ? POINTS.caught : 0) + (game.votes.get(s.id) === spy ? POINTS.sharp : 0));
    game.wins[won]++; Pult.storage.set('wins', { spies: game.wins.spies, agents: game.wins.agents }); // сразу: выйти могут и посреди развязки
    game.reveal = { spy, place, guess, right, won, how: game.how }; game.history.push({ spy, place, won }); to('verdict', TIME.verdict);
  }
  function finish() {
    const n = game.history.length, k = game.history.filter(h => h.won === 'spies').length;
    Pult.finish({ text: n ? k ? `Шпион ушёл ${k} ${Pult.plural(k, ['раз', 'раза', 'раз'])} из ${n}` : 'Шпион не ушёл ни разу' : 'Не доиграли ни одного раунда', scores: seats.filter(s => !s.gone).map(s => ({ player: s.player, score: game.points.get(s.id) })), unit: ['очко', 'очка', 'очков'] });
  }
  // Время части вышло
  const next = {
    mix: deal, deal: () => to('look', TIME.look), look: talk, talk: vote, vote: () => give('vote'), drum: accuse, split: unmask,
    give() { const late = [...game.hands].filter(([, h]) => !h.given); if (!late.length) return judge(); for (const [id] of late) back(id); game.until = game.now + TIME.land; },
    shown() { if (game.shown.spy) { game.aim = null; to('guess', TIME.guess); } else unmask(); },
    unmask: verdict, guess: verdict,
    verdict() { if (game.round < rounds) newRound(); else to('finale', TIME.finale); },
    finale: finish,
  };

  /* ---------- с телефонов ---------- */
  Pult.on('message', ({ player, data }) => {
    const s = seat(player.id), h = hand(player.id), { phase } = game; if (!s || s.gone || !data || typeof data !== 'object') return;
    if (data.k === 'mix' && ['mix', 'deal'].includes(phase)) return tell('mix', { id: s.id });
    if (data.r !== game.round || !h?.dealt) return; // нажали ещё в прошлом раунде
    const at = Number.isInteger(data.v) && data.v >= 0 && data.v < game.list.length ? data.v : null, own = s.id === spy;
    if (data.k === 'open' && ['deal', 'look', 'talk'].includes(phase)) { h.open = data.v === true; if (h.open) h.seen = true; tell('open', { id: s.id, open: h.open }); }
    if (data.k === 'call' && phase === 'talk') { const on = data.v === true; if (on === game.calls.has(s.id)) return; if (on) game.calls.add(s.id); else game.calls.delete(s.id); tell('call', { id: s.id, on }); }
    if (data.k === 'vote' && phase === 'vote' && data.v !== s.id && seats.some(o => o.id === data.v && !o.gone)) { const had = game.votes.has(s.id); game.votes.set(s.id, data.v); if (!had) tell('voted', { id: s.id }); }
    if (data.k === 'give' && phase === 'give') back(s.id);
    if (data.k === 'aim' && phase === 'guess' && own && at !== null && at !== game.aim) { game.aim = at; tell('aim', { at }); }
    if (data.k === 'name' && own && at !== null) {
      if (phase === 'guess') { game.aim = at; verdict(); }
      else if (['look', 'talk'].includes(phase)) { game.aim = at; tell('named', { id: s.id }); give('named'); }
    }
  });
  Pult.on('leave', ({ player }) => {
    const s = seat(player.id); if (!s || s.gone) return; s.gone = true; game.calls.delete(s.id); game.votes.delete(s.id);
    for (const [who, whom] of [...game.votes]) if (whom === s.id) game.votes.delete(who);
    const { phase } = game; tell('gone', { id: s.id });
    if (game.alive.length < NEED) return finish();
    if (phase === 'vote') game.until = Math.max(game.until, game.now + 8); // кто голосовал за ушедшего, выбирает ещё раз
    if (s.id === spy && !['verdict', 'finale'].includes(phase)) { game.how = 'fled'; return verdict(); }
    if (phase === 'give') { game.hands.delete(s.id); if (game.alive.every(o => hand(o.id)?.given ?? true)) game.until = Math.min(game.until, game.now + TIME.land); }
    if (game.first === s.id && phase === 'talk') game.first = pick(game.alive).id;
  });

  /* ---------- время ---------- */
  function step() {
    const { phase, now } = game, all = game.alive;
    if (phase === 'deal') for (const [id, h] of game.hands) { if (!h.thrown && now >= h.throwAt) { h.thrown = true; tell('throw', { id }); } if (!h.dealt && now >= h.throwAt + TIME.fly) { h.dealt = true; tell('dealt', { id }); } }
    if (phase === 'look' && all.every(s => hand(s.id)?.seen && !hand(s.id).open)) game.until = Math.min(game.until, now + .5);
    if (phase === 'talk' && game.calls.size >= game.need) agreed = Math.min(agreed, now + .4);
    if (phase === 'vote' && all.every(s => game.votes.has(s.id))) game.until = Math.min(game.until, now + TIME.sure);
    if (now >= game.until || phase === 'talk' && now >= agreed) next[phase]?.();
  }

  /* ---------- телефоны ---------- */
  // Всем одно и то же, кроме слова на карте. Поэтому по виду телефона шпиона не отличить.
  function pads() {
    const who = game.alive.map(s => ({ id: s.id, n: s.player.number, name: s.player.name, color: s.player.color })), { phase } = game;
    for (const s of game.alive) {
      const h = hand(s.id), mine = h?.dealt && !h.given, last = phase === 'guess' && s.id === spy, result = game.reveal?.won;
      s.player.pad({ type: 'page', data: {
        me: s.id, color: s.player.color, r: game.round, phase, paint: game.paint, list: game.list, card: mine ? s.id === spy ? 'spy' : place : null,
        ...(phase === 'talk' && { calls: [game.calls.size, game.need], called: game.calls.has(s.id) }), ...(phase === 'vote' && { who, vote: game.votes.get(s.id) ?? null }), ...(last && { last, aim: game.aim }),
        ...(phase === 'verdict' && { won: result, spy: s.id === game.reveal.spy, gain: game.gains.get(s.id) ?? 0 }),
      } });
    }
  }
  Pult.on('start', () => { newRound(); pads(); });
  Pult.loop((dt, time) => { game.now = time; if (dt) step(); pads(); view.draw?.(dt); });
  pads();
  return game;
}
