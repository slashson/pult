// Баланс: сколько партий выигрывает крот. Модели игроков из people.mjs играют через настоящие правила.
// node Games/krot/balance.mjs [партий на клетку] [зерно] [только столько игроков, 0 все] [во сколько раз люди медленнее обычного]
import { CREW, SHIFTS } from './public/numbers.js';
import * as S from './public/shift.js';
import { tally } from './public/votes.js';
import { drive, hands, random, vote, witness } from './people.mjs';

const TICK = 1 / 20;
// Одна партия рук: три смены до конца. План и проверки примеряем потом, поэтому числа из CREW подбираются быстро
export function shifts(n, wits, sly, seed, { crew = CREW[n], slow = 1 } = {}) {
  const rnd = random(seed), ids = Array.from({ length: n }, (_, i) => `p${i}`), mole = ids[Math.floor(rnd() * n)], w = S.bridge(ids), saw = [], best = []; let top = 0;
  const bots = ids.map(id => hands(id, rnd, wits, id === mole ? sly : null, slow, crew.plan)), byId = new Map(bots.map(b => [b.id, b]));
  for (const shift of SHIFTS) {
    S.line(w); S.open(w, shift, crew, rnd); for (const b of bots) b.goal = null;
    while (w.left > 0) {
      S.step(w, TICK, id => drive(w, byId.get(id), TICK), rnd); top = Math.max(top, w.crystals);
      for (const e of w.events.splice(0)) if (e.type === 'snap') witness(saw, bots, w.snaps.at(-1), rnd);
    }
    S.close(w); best.push(top);
  }
  return { ids, mole, seed, bots, best, saw, snaps: w.snaps, broken: w.broken, help: w.help };
}
// Та же партия с планом, проверками и голосованиями
export function match(g, { plan, charges }) {
  const rnd = random(g.seed ^ 0x5bd1e995), clean = new Set(), out = { mole: true, how: 'ушёл', votes: 0, checks: 0 };
  for (let k = 0; k < SHIFTS.length; k++) {
    if (g.best[k] >= plan) return Object.assign(out, { mole: false, how: 'план' });
    const last = k === SHIFTS.length - 1, seen = list => list.filter(x => x.round <= k + 1), left = () => 1 + charges.filter(c => g.best[k] >= c).length - out.checks;
    while (left() > 0) {
      const votes = new Map(); out.votes++; for (const b of g.bots) { const v = vote(b, { people: g.ids, clean, snaps: seen(g.snaps), saw: seen(g.saw), last }); if (v !== null) votes.set(b.id, v); }
      const { who } = tally(votes, g.ids.filter(p => !clean.has(p)), last, rnd); if (!who) break;
      out.checks++; if (who === g.mole) return Object.assign(out, { mole: false, how: 'пойман' }); clean.add(who); if (!last) break;
    }
  }
  return out;
}

export const CREWS = ['растяпы', 'обычные', 'внимательные'], MOLES = [['тихоня', -1], ['наугад', 0], ['осторожный', 1], ['хитрый', 2]];
export const seedOf = (seed, n, wits, sly, i) => seed * 1e6 + n * 1e5 + wits * 3e4 + (sly + 1) * 7e3 + i;
if (import.meta.filename === process.argv[1]) {
  const [games = 300, seed = 1, only = 0, slow = 1] = process.argv.slice(2).map(Number);
  console.log(`Доля побед крота, %. Партий на клетку: ${games}, зерно ${seed}${slow === 1 ? '' : `, люди медленнее в ${slow} раза`}\n(п план, % партий · г голосований · з проверок · к кристаллов · о обрывов, из них крота и по ошибке)`);
  for (const n of Object.keys(CREW).map(Number)) {
    if (only && n !== only) continue;
    for (let wits = 0; wits < 3; wits++) console.log(`${n} ${CREWS[wits].padEnd(13)}` + MOLES.map(([name, sly]) => {
      const games_ = Array.from({ length: games }, (_, i) => shifts(n, wits, sly, seedOf(seed, n, wits, sly, i), { slow })), r = games_.map(g => match(g, CREW[n])), mean = (list, f) => list.reduce((s, x) => s + f(x), 0) / games, did = (g, his) => g.snaps.filter(s => s.torn && (g.broken.find(b => b.cart === s.cart && b.round === s.round).by === g.mole) === his).length;
      return `${name} ${String(Math.round(mean(r, x => x.mole) * 100)).padStart(3)} (п${Math.round(mean(r, x => x.how === 'план') * 100)} г${mean(r, x => x.votes).toFixed(1)} з${mean(r, x => x.checks).toFixed(1)} к${mean(games_, g => g.best[2]).toFixed(0)} о${mean(games_, g => g.snaps.length).toFixed(0)}/${mean(games_, g => did(g, true)).toFixed(1)}/${mean(games_, g => did(g, false)).toFixed(1)})`.padEnd(47);
    }).join(''));
  }
}
