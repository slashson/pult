// Где трудно: сколько случайных попыток уходит от катушки до катушки. node tools/segments.mjs номер
import { LEVELS } from '../public/levels.js'; import { createSim } from '../public/sim.js'; import { solve } from './solve.mjs';
const i = +process.argv[2] - 1, level = LEVELS[i](); let s = createSim(level), out = [];
for (let n = 0; n <= level.spools.length; n++) { const cp = s.cp, r = solve(level, s, { seconds: 25, slow: 14, goal: z => z.won || z.cp > cp }); out.push(r.ok ? `${r.tries}` : `не вышло (${r.tries})`); if (!r.ok || r.node.s.won) break; s = r.node.s; }
console.log(`${i + 1} ${level.title}: ${out.join(' → ')}`);
