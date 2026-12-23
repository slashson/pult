// Баланс: сколько партий выигрывает крот. Модели игроков из people.mjs играют через настоящие правила.
// node Games/krot/balance.mjs [партий на клетку] [зерно] [только столько игроков, 0 все] [во сколько раз люди медленнее обычного]
import { CREW, SHIFTS } from './public/numbers.js';
import * as S from './public/shift.js';
import { tally } from './public/votes.js';
import { drive, hands, random, vote, witness } from './people.mjs';

const TICK = 1 / 20, plus = (map, id) => map.set(id, (map.get(id) ?? 0) + 1);
export function match(n, wits, sly, seed, { crew = CREW[n], slow = 1 } = {}) {
  const rnd = random(seed), ids = Array.from({ length: n }, (_, i) => `p${i}`), mole = ids[Math.floor(rnd() * n)], w = S.bridge(ids);
  const bots = ids.map(id => hands(id, rnd, wits, id === mole ? sly : null, slow)), byId = new Map(bots.map(b => [b.id, b])), clean = new Set(), loads = new Map();
  const out = { mole: true, how: 'ушёл', checks: 0, best: 0, snaps: 0, tricks: 0, slips: 0, loads: 0 }; let spent = 0;
  const check = last => { // одно голосование. true: крот пойман, false: проверили честного, null: прожектор не включали
    const votes = new Map(); for (const b of bots) { const v = vote(b, { people: ids, clean, snaps: w.snaps, loads, last, bots }); if (v !== null) votes.set(b.id, v); }
    const { who } = tally(votes, ids.filter(p => !clean.has(p)), last, rnd); if (!who) return null;
    out.checks++; if (who !== mole) { clean.add(who); return false; }
    out.mole = false; out.how = 'пойман'; return true;
  };
  for (const b of bots) b.clean = clean;
  for (let k = 0; k < SHIFTS.length; k++) {
    S.open(w, SHIFTS[k], crew.rot[k], rnd); for (const b of bots) b.goal = null;
    while (w.left > 0 && w.crystals < crew.plan) {
      S.step(w, TICK, id => drive(w, byId.get(id), TICK), rnd); out.best = Math.max(out.best, w.crystals);
      for (const e of w.events) if (e.type === 'load') for (const id of e.ids) plus(loads, id); else if (e.type === 'snap') witness(bots, w.snaps.at(-1), rnd);
      w.events.length = 0;
    }
    S.close(w); Object.assign(out, { snaps: w.snaps.length, tricks: w.broken.filter(b => b.by === mole).length, slips: w.broken.filter(b => b.by !== mole).length, loads: w.loads });
    if (w.crystals >= crew.plan) { out.mole = false; out.how = 'план'; return out; }
    const have = crew.charges.filter(c => out.best >= c).length;
    if (k < SHIFTS.length - 1) { if (have > spent) { const r = check(false); if (r !== null) spent++; if (r) return out; } }
    else for (let i = have - spent + 1; i > 0; i--) if (check(true)) return out;
  }
  return out;
}

export const CREWS = ['растяпы', 'обычные', 'внимательные'], MOLES = [['тихоня', -1], ['наугад', 0], ['осторожный', 1], ['хитрый', 2]];
if (import.meta.filename === process.argv[1]) {
  const [games = 300, seed = 1, only = 0, slow = 1] = process.argv.slice(2).map(Number);
  console.log(`Доля побед крота, %. Партий на клетку: ${games}, зерно ${seed}${slow === 1 ? '' : `, люди медленнее в ${slow} раза`}\n(п план, % партий · з проверок · к кристаллов · о обрывов, из них крота и по ошибке)`);
  for (const n of Object.keys(CREW).map(Number)) {
    if (only && n !== only) continue;
    for (let wits = 0; wits < 3; wits++) console.log(`${n} ${CREWS[wits].padEnd(13)}` + MOLES.map(([name, sly]) => {
      const r = Array.from({ length: games }, (_, i) => match(n, wits, sly, seed * 1e6 + n * 1e5 + wits * 3e4 + (sly + 1) * 7e3 + i, { slow })), mean = f => r.reduce((s, x) => s + f(x), 0) / games;
      return `${name} ${String(Math.round(mean(x => x.mole) * 100)).padStart(3)} (п${Math.round(mean(x => x.how === 'план') * 100)} з${mean(x => x.checks).toFixed(1)} к${mean(x => x.best).toFixed(0)} о${mean(x => x.snaps).toFixed(0)}/${mean(x => x.tricks).toFixed(1)}/${mean(x => x.slips).toFixed(1)})`.padEnd(44);
    }).join(''));
  }
}
