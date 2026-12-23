// Придумывает лабиринты: node Games/kruti/tools/generate.js, около минуты. Пишет public/levels.js.
// Каждый проверен той же физикой, что в игре: проходится при медленном и быстром повороте, и дверями правда надо управлять.
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { ball, build, move } from '../public/ball.js';

let seed = 77 + (workerData ?? 0) * 7919; const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const int = (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick = l => l.splice(int(0, l.length - 1), 1)[0];
const PER = 4, GRAB = 12, SECONDS = 45, WORKERS = 6;
export const TIERS = [ // поворотов, клеток, двери ('R' наоборот), кристаллы, сколько лишних стенок убрать
  { steps: [2, 3], n: 4, doors: 'rr', gems: 0 },
  { steps: [3, 4], n: 4, doors: 'rrr', gems: 0 },
  { steps: [4, 5], n: 5, doors: 'rrrr', gems: 1 },
  { steps: [3, 6], n: 5, doors: 'rrrbbb', gems: 0 },
  { steps: [4, 7], n: 5, doors: 'rrrbbb', gems: 1 },
  { steps: [4, 7], n: 5, doors: 'rrRbbb', gems: 1 },
  { steps: [4, 7], n: 5, doors: 'rrrbbbyy', gems: 1 },
  { steps: [5, 8], n: 5, doors: 'rrRbbbyy', gems: 1 },
];

function maze(t) {
  const { n } = t, right = Array.from({ length: n }, () => Array(n).fill('#')), down = Array.from({ length: n }, () => Array(n).fill('#')), seen = new Set([0]), stack = [[0, 0]], open = [];
  const cut = (x, y, dx, dy) => dx ? [right, y, Math.min(x, x + dx)] : [down, Math.min(y, y + dy), x];
  while (stack.length) {
    const [x, y] = stack.at(-1), next = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < n && y + dy < n && !seen.has((y + dy) * n + x + dx));
    if (!next.length) { stack.pop(); continue; }
    const [dx, dy] = next[int(0, next.length - 1)], [w, r, c] = cut(x, y, dx, dy); w[r][c] = '.'; open.push([w, r, c]); seen.add((y + dy) * n + x + dx); stack.push([x + dx, y + dy]);
  }
  const shut = []; for (let a = 0; a < n; a++) for (let b = 0; b < n - 1; b++) { if (right[a][b] === '#') shut.push([right, a, b]); if (down[b][a] === '#') shut.push([down, b, a]); }
  for (let i = Math.round(shut.length * (.25 + rnd() * .25)); i--;) { const s = pick(shut); s[0][s[1]][s[2]] = '.'; open.push(s); }
  for (const c of t.doors) { const [w, r, i] = pick(open); w[r][i] = c; }
  const cells = Array.from({ length: n * n }, (_, i) => [i % n, Math.floor(i / n)]);
  return { n, right: right.map(r => r.join('')), down: down.map(r => r.join('')), start: pick(cells), exit: pick(cells), gems: Array.from({ length: t.gems }, () => pick(cells)) };
}

// Обход настоящей физикой: из каждого места, где шарик лёг, пробуем все повороты и все кнопки из masks, не глубже limit шагов.
// at: для каждой клетки, через сколько шагов шарик со всеми кристаллами в ней побывал.
const copy = b => ({ ...b, shut: [...b.shut] }), NOWHERE = [-9, -9];
function explore(map, masks, { limit = 99, cap = 1500 } = {}) {
  const first = ball(map), all = (1 << map.gems.length) - 1, n = map.n, at = new Map(); move(map, first, 0, 0, masks[0]);
  const key = (b, q, m) => `${Math.round(b.x * 4)},${Math.round(b.y * 4)},${q & 3},${b.gems},${m}`;
  const nodes = [{ b: first, q: 0, m: masks[0], way: [] }], known = new Set([key(first, 0, masks[0])]);
  for (const from of nodes) {
    if (from.way.length >= limit) break;
    for (const m of masks) for (const d of [0, 1, -1, 2]) {
      if (!d && m === from.m) continue;
      const b = copy(from.b), way = [...from.way, [d, m]];
      const see = p => { if (p.gems !== all) return; const x = Math.floor(p.x), y = Math.floor(p.y), c = y * n + x; if (!at.has(c) && Math.hypot(p.x - x - .5, p.y - y - .5) < .3) at.set(c, way); };
      if (move(map, b, from.q, d, m, 1, see)) continue;
      const k = key(b, from.q + d, m); if (!known.has(k)) { if (nodes.length >= cap) return { at }; known.add(k); nodes.push({ b, q: from.q + d, m, way }); }
    }
  }
  return { at };
}
export function replay(map, way, speed, see) { const b = ball(map); let q = 0; move(map, b, 0, 0, 0); for (const [d, m] of way) { if (move(map, b, q, d, m, speed, see)) return true; q += d; } return false; }

const why = { near: 0, steps: 0, colour: 0, fast: 0 };
function make(t) {
  const level = maze(t), count = new Set(t.doors.toLowerCase()).size, every = [...Array(1 << count).keys()], masks = count > 2 ? [0, 1, 2, 4] : every; // три цвета сразу держать не заставляем
  const base = build({ ...level, exit: NOWHERE }), left = new Set(Array(t.n * t.n).keys());
  for (const m of every) { for (const c of explore(base, [m], { cap: 300 }).at.keys()) left.delete(c); if (!left.size) return why.near++, null; } // туда попадают, просто держа одно и то же
  const seen = explore(base, masks, { limit: t.steps[1], cap: 300 }).at;
  const cells = [...seen].filter(([c, way]) => left.has(c) && way.length >= t.steps[0]); if (!cells.length) return why.steps++, null;
  cells.sort((a, b) => b[1].length - a[1].length);
  for (const [c, way] of cells.slice(0, 4)) {
    const exit = [c % t.n, Math.floor(c / t.n)]; if ([level.start, ...level.gems].some(p => p.join() === exit.join())) continue;
    let used = 0; way.forEach(([, m]) => { used |= m; }); if ([1, 2, 4].filter(b => used & b).length < Math.min(count, 2)) { why.colour++; continue; } // хватило одного цвета
    const map = build({ ...level, exit }); if (![1, .35, .5, .65, .8, .9].every(v => replay(map, way, v))) { why.fast++; continue; } // получается только на одной скорости
    const trail = []; replay(map, way, 1, b => trail.push([+b.x.toFixed(2), +b.y.toFixed(2)]));
    return { ...level, exit, way, trail: trail.filter((p, i) => i % 3 === 0) };
  }
  return null;
}

if (!isMainThread) {
  const found = [], end = performance.now() + SECONDS * 1000; let tries = 0;
  while (found.length < GRAB && performance.now() < end) { tries++; const l = make(TIERS[workerData]); if (l) found.push(l); }
  const swaps = l => l.way.filter(([, m], i) => i && m !== l.way[i - 1][1]).length; found.sort((a, b) => swaps(b) + b.way.length - swaps(a) - a.way.length); // интереснее там, где кнопки меняют чаще
  parentPort.postMessage({ tries, why, count: found.length, levels: found.slice(0, PER) });
} else if (process.argv[1]?.endsWith('generate.js')) {
  const all = [], queue = [...TIERS.keys()].reverse();
  const run = async () => { for (let i; (i = queue.shift()) !== undefined;) { const r = await new Promise((done, fail) => new Worker(new URL(import.meta.url), { workerData: i }).once('message', done).once('error', fail)); all[i] = r.levels; console.log(`ступень ${i + 1}: ${r.count} из ${r.tries}, не подошли: ${JSON.stringify(r.why)}`); } };
  await Promise.all(Array.from({ length: WORKERS }, run));
  if (all.some(l => l.length < PER)) { console.error('Мало лабиринтов, файл не тронут. Ослабьте условия'); process.exit(1); }
  fs.writeFileSync(new URL('../public/levels.js', import.meta.url), `// Сделано tools/generate.js, руками не править. Ступени от простой к сложной, в каждой по ${PER}.\n// way: решение, [четвертей поворота, какие кнопки держать]. trail: след шарика при этом решении\nexport const TIERS = [\n${all.map(t => `  [\n${t.map(l => `    ${JSON.stringify(l)},`).join('\n')}\n  ],`).join('\n')}\n];\n`);
}
