// Проходит уровни сам: случайные действия двоих из уже достигнутых мест (go-explore). node tools/solve.mjs [номер] [секунд] [--slow] [--save]
// Играет так, как позволяет пульт с жестами: после свайпа палец хватает через 0,2 секунды, на земле через 0,12, а смахивать чаще трёх раз в секунду не выходит.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { LEVELS } from '../public/levels.js'; import { createSim, step, clone, stands, T } from '../public/sim.js';
let seed = 7; const rnd = () => (seed = seed * 1664525 + 1013904223 >>> 0) / 2 ** 32, pick = l => l[Math.floor(rnd() * l.length)];
const thumbs = () => [0, 1].map(() => ({ since: 99, down: 0, jump: false })); // since: шагов после прыжка, down: сколько палец лежит
function gesture(t, me, a) {
  t.since++; const edge = me.jump && !t.jump && t.since >= 20; t.jump = me.jump; if (edge) { t.since = 0; t.down = 0; }
  t.down = me.hold && t.since >= 5 ? t.down + 1 : 0; // пять шагов длится сам свайп
  return { x: me.x, jump: edge, hold: t.down >= 7 || t.down > 0 && t.since > 12 && !stands(a) };
}
export function solve(level, from, { seconds = 60, goal = s => s.won, step: size = 60, fall = false, slow = 0 } = {}) {
  const key = s => s.socks.map(a => `${Math.floor(a.x / size)},${Math.floor(a.y / size)},${a.orb ? `o${Math.floor((a.ang % 6.283 + 6.283) % 6.283 / .8)},${Math.round(a.om * 1.2)}` : a.fly ? 'v' + Math.round(a.vx / 250) : a.hook >= 0 ? 'h' + a.hook : a.grip ? 'g' : a.on !== null ? 'f' : 'a'}`).join('|') + s.cp + s.seen.join('') + s.open.map(Math.round).join('') + s.crates.map(c => `c${Math.floor(c.x / size)},${Math.floor(c.y / size)}`).join('') + s.rides.map(r => Math.floor(r.k * 9)).join('') + s.cookies.map(c => c > .7 ? 1 : 0).join('') + (level.robots.length || level.movers.length || level.gust || level.hooks.some(h => h.period) ? '@' + Math.floor(s.t % 8) : '');
  const nodes = [{ s: clone(from), t: thumbs(), up: null, acts: null, n: 0, d: 0 }], seen = new Map([[key(from), 0]]), end = Date.now() + seconds * 1000; let best = nodes[0], tries = 0;
  const rank = s => (s.cp + 1) * 1e5 + (level.up ? (level.rows * T * 2 - s.socks[0].y - s.socks[1].y) * 1.5 : s.socks[0].x + s.socks[1].x - Math.abs(s.socks[0].x - s.socks[1].x));
  while (Date.now() < end) {
    // чаще берём свежее и дальнее
    let node = null; for (let i = 0; i < 6; i++) { const n = nodes[i < 3 ? nodes.length - 1 - Math.floor(rnd() ** 2 * nodes.length) : Math.floor(rnd() * nodes.length)]; const v = rank(n.s) / 300 - n.n * 2.5; if (!node || v > node.v) node = { n, v }; }
    node = node.n; node.n++; tries++;
    const s = clone(node.s), t = node.t.map(h => ({ ...h })); let acts = [], hold = [rnd() < .5, rnd() < .5], dir = [pick([-1, 0, 1, 1]), pick([-1, 0, 1, 1])];
    for (let k = 0; k < (slow ? 4 : 7); k++) {
      const round = s.socks.some(a => a.orb), input = [0, 1].map(i => { if (round && k) { if (s.socks[i].orb) { dir[i] ||= 1; return { x: dir[i], jump: rnd() < .15, hold: hold[i] }; } hold[i] = rnd() < .85; return { x: dir[i], jump: false, hold: hold[i] }; } if (s.socks[i].fly && rnd() < .8) hold[i] = true; if (rnd() < .4) dir[i] = pick([-1, 0, 1, 1]); if (rnd() < .3) hold[i] = !hold[i]; return { x: dir[i], jump: rnd() < .4, hold: hold[i] }; }), len = slow ? slow + Math.floor(rnd() * 20) : 5 + Math.floor(rnd() * 14);
      for (let f = 0; f < len; f++) { const real = input.map((me, i) => gesture(t[i], me, s.socks[i])), last = acts.at(-1); if (last && JSON.stringify(last[1]) === JSON.stringify(real)) last[0]++; else acts.push([1, real]); step(level, s, real); if (s.dead) break; }
      if (s.dead) { if (fall) return { ok: true, time: 0, tries, nodes: nodes.length }; break; }
      const id = key(s), old = seen.get(id), won = goal(s), next = { s: clone(s), t: t.map(h => ({ ...h })), up: node, acts: acts.map(a => [...a]), n: 0, d: node.d + acts.reduce((n, a) => n + a[0], 0) };
      if (won) return { ok: true, time: next.d / 60, tries, nodes: nodes.length, path: trail(next), node: next, list: nodes };
      if (old === undefined) { seen.set(id, nodes.length); nodes.push(next); if (rank(s) > rank(best.s)) best = next; }
    }
  }
  return { ok: false, tries, nodes: nodes.length, best: best.s, path: trail(best), list: nodes };
}
const trail = n => { const out = []; for (; n.up; n = n.up) out.unshift(...n.acts); return out; };
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const only = process.argv[2] && +process.argv[2], secs = +(process.argv[3] ?? 60);
  LEVELS.forEach((make, i) => {
    if (only && only !== i + 1) return;
    const level = make(), r = solve(level, createSim(level), { seconds: secs, slow: process.argv.includes('--slow') ? 14 : 0 }), b = r.best;
    console.log(`${i + 1} ${level.title}: ${r.ok ? `пройден за ${r.time.toFixed(0)} с игры` : `НЕТ, дошли cp ${b.cp} (${b.socks.map(a => `${(a.x / T).toFixed(1)},${(a.y / T).toFixed(1)}`).join(' ')})`}, попыток ${r.tries}, мест ${r.nodes}`);
    if (r.ok && process.argv.includes('--save')) { const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'runs'); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `${i + 1}.json`), JSON.stringify(r.path)); }
  });
}
