// Проверка правил без экрана: тысячи партий со случайными людьми, которые жмут что попало и уходят когда попало.  node Games/shpion/match.mjs [сколько]
import { play } from './public/rules.js';
import { table } from './public/bots.js';
import { IDS } from './public/places.js';
import { PLACES_IN_ROUND, ROUNDS } from './public/numbers.js';

const GAMES = +(process.argv[2] ?? 1000), fails = new Map(), tally = { won: {}, bots: {}, how: {}, place: Array(PLACES_IN_ROUND).fill(0), spy: Array(8).fill(0), longest: 0, short: 0, ends: 0 };
const bad = (what, more) => { if (!fails.has(what)) fails.set(what, more); };
function match(seed) {
  let s = seed * 7919 % 2147483647 || 1; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, m = seed % 3 ? 3 + Math.floor(rnd() * 6) : 1 + seed % 2, leaving = rnd() < .3, lazy = rnd() < .15, on = {}, store = {}, events = []; let loop, done = null;
  const people = Array.from({ length: m }, (_, i) => ({ id: `p${i}`, number: i + 1, name: `Игрок ${i + 1}`, color: '#fff', online: true, pad(p) { this.now = p.data; } }));
  const Real = { players: people, storage: { get: (k, d) => store[k] ?? d, set: (k, v) => { JSON.stringify(v); store[k] = v; } }, plural: (k, f) => f[k === 1 ? 0 : k < 5 ? 1 : 2], on: (k, f) => { on[k] = f; }, loop: f => { loop = f; }, finish: r => { if (done) bad('finish дважды', seed); done = r; } };
  const Pult = table(Real, () => '#fff', rnd), { players } = Pult, n = players.length, bots = n - m; if (bots !== (m < 3 ? 4 - m : 0)) bad('ботов не столько', m); for (const p of players) if (p.bot) { const { pad } = p; p.pad = v => { p.now = v.data; pad(v); }; }
  const game = play(Pult, { event: e => events.push(e) }, rnd), open = new Set(); let time = 0, tick = 0, seen = 0, gone = new Set(); on.start();
  const say = (p, data) => { if (!done && !gone.has(p.id)) on.message({ player: p, data }); };
  while (!done && time < 900) {
    const dt = .1; time += dt; tick++; loop(dt, time); if (done) break; const { phase, reveal } = game, live = players.filter(p => !gone.has(p.id));
    // тайна не видна раньше времени
    if (!reveal && phase !== 'shown' && tick % 40 === 0) { if (/"spy":|"place":/.test(JSON.stringify({ ...game, plan: 0, history: 0, seats: 0, hands: [...game.hands], votes: 0 }))) bad('тайна в состоянии партии', phase); }
    for (; seen < events.length; seen++) { const e = events[seen]; if (e.type === 'flip' && !['drum', 'shown', 'unmask', 'split', 'give'].includes(phase) && !['unmask', 'shown'].includes(game.phase)) bad('карта вскрыта рано', phase); if (e.type !== 'flip' && ('spy' in e || 'place' in e || 'face' in e)) bad('тайна в событии', e.type); }
    const spies = live.filter(p => p.now?.card === 'spy').length; if (spies > 1) bad('шпионов больше одного', phase); const places = new Set(live.map(p => p.now?.card).filter(c => c && c !== 'spy')); if (places.size > 1) bad('места разные', [...places]);
    for (const p of live) { const d = p.now; if (d.card && d.card !== 'spy' && !d.list.includes(d.card)) bad('места нет в списке', d.card); const shape = Object.keys(d).join(); if (['look', 'talk', 'vote', 'give'].includes(phase)) { p.shape = shape; if (live.some(o => o.shape && o.now.phase === d.phase && Object.keys(o.now).join() !== shape)) bad('телефоны отличаются', shape); } }
    if (phase === 'talk' && !tally.seen?.has(`${seed}/${game.round}`)) { (tally.seen ??= new Set()).add(`${seed}/${game.round}`); const a = live.find(p => p.now.card && p.now.card !== 'spy'), b = live.findIndex(p => p.now.card === 'spy'); if (a) tally.place[a.now.list.indexOf(a.now.card)]++; if (n === 8 && live.length === 8 && b >= 0) tally.spy[b]++; }
    if (!lazy) for (const p of live) { if (p.bot) continue; if (rnd() > .08) continue; const r = rnd(), d = p.now, any = () => Math.floor(rnd() * 14) - 1, whom = () => players[Math.floor(rnd() * n)].id;
      say(p, r < .3 ? { k: 'open', r: d.r, v: rnd() < .5 } : r < .4 ? { k: 'call', r: d.r, v: rnd() < .7 } : r < .75 ? { k: 'vote', r: d.r, v: whom() } : r < .9 ? { k: 'give', r: d.r } : r < .93 ? { k: 'mix' } : r < .96 ? { k: 'aim', r: d.r, v: any() } : r < .965 ? { k: 'name', r: d.r, v: any() } : [null, 7, 'x', [], { k: 'vote' }, { k: 'name', r: d.r, v: '3' }, { k: 'open', r: d.r - 1, v: true }, { k: 'vote', r: d.r, v: {} }][Math.floor(rnd() * 8)]); }
    const men = live.filter(p => !p.bot); if (leaving && men.length && rnd() < .0016) { const p = men[Math.floor(rnd() * men.length)]; gone.add(p.id); on.leave({ player: p }); if ((live.length - 1 < 3 || men.length === 1 && bots) && !done) bad('мало людей, а партия идёт', phase); }
    for (const id of game.votes.values()) if (gone.has(id)) bad('голос за ушедшего', phase);
  }
  if (!done) return bad('партия не кончилась', `${seed} ${game.phase}`); tally.longest = Math.max(tally.longest, time); tally.ends++;
  if (!gone.size && game.history.length !== ROUNDS(n)) bad('не все раунды', seed); for (const h of game.history) { const t = bots ? tally.bots : tally.won; t[h.won] = (t[h.won] ?? 0) + 1; if (!IDS.includes(h.place)) bad('нет такого места', h.place); }
  if (new Set(game.history.map(h => h.place)).size !== game.history.length) bad('место повторилось', seed); if (done.scores.some(x => !Number.isFinite(x.score)) || done.scores.length !== m - gone.size || bots && done.stats.length !== (gone.size === m ? 2 : bots)) bad('счёт', seed); for (const x of done.scores) if (gone.has(x.player.id)) bad('ушедший в счёте', seed);
}
for (let i = 1; i <= GAMES; i++) match(i);
console.log(`партий ${tally.ends} из ${GAMES}, самая длинная ${Math.round(tally.longest)} с. Победы:`, tally.won, 'с ботами:', tally.bots, '\nместо в списке (поровну):', tally.place.join(' '), '\nшпион по номерам при восьми (поровну):', tally.spy.join(' '));
if (tally.longest > 615) bad('партия длиннее десяти минут', tally.longest); if (fails.size) { console.log('ПЛОХО:', Object.fromEntries(fails)); process.exit(1); } console.log('всё в порядке');
