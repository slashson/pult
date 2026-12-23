// Две проверки уровней: можно ли пройти, ни разу не нажав «Держусь», и нет ли мест, откуда не выбраться
import { LEVELS } from '../public/levels.js'; import { createSim, step, clone, T } from '../public/sim.js'; import { solve } from './solve.mjs';
const i = +process.argv[2] - 1, level = LEVELS[i](), log = [];
const lazy = { ...level, hooks: [] }; const r = solve(lazy, createSim(lazy), { seconds: 15 });
log.push(`${i + 1} ${level.title}: без прищепок ${r.ok ? `ПРОХОДИТСЯ за ${r.time.toFixed(0)}` : `нет, cp ${r.best.cp}, x ${(r.best.socks[0].x / T).toFixed(0)}`}`);
const full = solve(level, createSim(level), { seconds: 15 }), list = full.list; let bad = 0, n = 0;
for (let k = 0; k < 45; k++) {
  const s = clone(list[Math.floor(list.length * (k + .5) / 45)].s), cp = s.cp, falls = s.falls; if (s.dead) continue; n++;
  const got = solve(level, s, { seconds: 2, fall: true, goal: z => z.won || z.cp > cp });
  if (!got.ok) { const again = solve(level, s, { seconds: 6, fall: true, goal: z => z.won || z.cp > cp }); if (!again.ok) { bad++; log.push(`  застряли? cp ${cp}: ${s.socks.map(a => `${(a.x / T).toFixed(1)},${(a.y / T).toFixed(1)}`).join(' ')} t ${s.t.toFixed(1)}`); } }
}
console.log(log.join('\n') + `\n  мест проверено ${n}, без выхода ${bad}`);
