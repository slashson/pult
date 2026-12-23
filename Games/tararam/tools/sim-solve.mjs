// Сама ищет прохождение: node Games/tararam/tools/sim-solve.mjs <id уровня | номер в levels-test | all> [секунд поиска, 90] [--save] [--from отметка] [--seed 1] [--quiet]
// Играет как человек: решения не чаще чем раз в 0,08 с, свайпы не чаще 5 в секунду, палец «лежит» через 0,12 с. Ведёт первый, второй идёт следом, а где нужны двое,
// сворачивается клубком, бьёт свой колокол или скачет как попало. --save кладёт вход по шагам в tools/runs/<id>.json, его проигрывает tools/pages/sim.html?run=<id>. Не прошла: в <id>-stuck.json, видно, где встала
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createSim, DT } from '../public/sim.js'; import { T } from '../public/numbers.js'; import { caught } from '../public/sim-hero.js';
import { random } from './sim-lab.mjs'; import { solveRun } from './sim-solve-run.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), TICK = Math.round(.08 / DT);
export const cell = h => `клетка ${(h.x / T).toFixed(1)}, высота ${(-h.y / T).toFixed(1)}`;

export async function loadLevels() {
  const list = (await import('../public/levels-test.js')).LEVELS.map(f => f()); // остальные каждый в своём файле, недописанный чужой не мешает
  for (const file of fs.readdirSync(path.join(here, '../public')).filter(f => /^levels-(?!test).+\.js$/.test(f)).reverse()) {
    try { list.unshift((await import(`../public/${file}`)).default); } catch (e) { list.unshift({ id: file.slice(7, -3), error: e.message }); }
  }
  return list;
}

/* ---------- руки ---------- */
// Человек: x и палец держатся, свайп один раз. Возвращает вход одного шага
const man = () => ({ x: 0, down: false, held: 0, rest: 0, go: null });
const copyMan = m => ({ ...m });
function hand(m) {
  if (m.rest > 0) m.rest -= DT; m.held = m.down ? m.held + DT : 0; const out = [m.x, m.down ? m.held > .12 ? 2 : 1 : 0];
  if (m.go) { out.push(m.go === 'up' ? 1 : 0, m.go === 'right' ? 1 : m.go === 'left' ? -1 : 0, m.go === 'down' ? 1 : 0); m.go = null; }
  return out;
}
const swipe = (m, what, keep) => { if (m.rest > 0) return false; m.rest = .2; m.go = what; m.down = keep; m.held = 0; return true; };
export const asInput = a => ({ x: a[0], hold: a[1], up: a[2] ?? 0, side: a[3] ?? 0, down: a[4] ?? 0 });

// Парный колокол, ещё не звонивший: way 1 ближний к герою, -1 дальний
const twin = (sim, h, way) => sim.things.filter(t => t.type === 'bell' && t.duo && t.on < 1).sort((a, b) => (Math.abs(a.x - h.x) - Math.abs(b.x - h.x)) * way || a.x - b.x)[0];

/* ---------- второй ---------- */
function helper(sim, m, mode, rnd, tick) { // решает раз в 0,08 с
  const h = sim.heroes[1], lead = sim.heroes[0]; if (caught(h)) { m.x = 0; m.down = false; return; }
  if (mode === 'ball') { m.x = 0; m.down = h.ground; return; }
  if (mode === 'wild') {
    if (rnd() < .2) m.x = rnd() < .5 ? 1 : rnd() < .5 ? 0 : -1;
    if (rnd() < .18) swipe(m, ['up', 'up', 'down', 'right', 'left'][Math.floor(rnd() * 5)], rnd() < .4); else if (rnd() < .15) m.down = !m.down;
    return;
  }
  let to = lead.x - lead.face * 80; const bell = mode === 'bell' && twin(sim, lead, -1);
  if (bell) to = bell.x - 70; const d = to - h.x; m.x = Math.abs(d) < 40 ? 0 : Math.sign(d) * (Math.abs(d) < 140 ? .5 : 1);
  if (bell && Math.abs(bell.x - h.x) < 130 && tick % 6 === 0) { swipe(m, bell.x > h.x ? 'right' : 'left', false); return; }
  if (h.ground && m.x && (Math.abs(h.vx) < 40 && h.t > .1 || pitAhead(sim, h, Math.sign(m.x)))) { swipe(m, 'up', true); return; }
  if (h.ground) m.down = false; else if (h.vy < 0 && h.y > lead.y + 200 && h.side) swipe(m, 'up', true);
}
function pitAhead(sim, h, way) {
  const x = h.x + way * 70;
  return !sim.ground.floors[Math.floor(x / 128) - sim.ground.from]?.some(s => x >= s.x0 && x <= s.x1 && s.y1 > h.y - 60 && s.y0 < h.y + 200) && !sim.plates.some(p => x > p.x0 && x < p.x1);
}

/* ---------- поиск ---------- */
const lead = sim => sim.heroes[0].pose === 'bubble' && !caught(sim.heroes[1]) ? sim.heroes[1] : sim.heroes[0];
function progress(sim) { // дальше по отметкам, потом ближе к следующей
  const h = lead(sim), { way } = sim.kit, next = way.find(p => p.n > sim.checkpoint) ?? way.at(-1) ?? { x: 1e6, y: 0 };
  return sim.checkpoint * 1e6 - Math.hypot(h.x - next.x, (h.y - next.y) * 1.2);
}
function keyOf(sim, mode) {
  const h = lead(sim), pal = sim.heroes[h.i ? 0 : 1], state = sim.kit.live.reduce((n, i) => {
    const t = sim.things[i];
    return t.type === 'wall' || t.type === 'cage' ? n * 3 + (t.gone ? 1 : 0) | 0 : t.type === 'gate' ? n * 3 + (t.want ? 1 : 0) | 0 : t.type === 'bell' ? n * 5 + Math.round(t.on * 2) | 0 : n;
  }, 7);
  const beaten = sim.kit.plates.some(i => sim.things[i].beats && Math.abs(sim.things[i].x - h.x) < 900) ? Math.floor(sim.beat * 2) % 16 : 0;
  return `${Math.floor(h.x / 80)},${Math.floor(h.y / 80)},${h.ground ? 'g' : h.held >= 0 ? `h${Math.floor(sim.things[h.held].left ?? 0)}` : h.vy < 0 ? 'u' : 'd'}${h.dash ? 1 : 0}${h.pose === 'ball' ? 'b' : ''}|${sim.checkpoint}|${state}|${beaten}|${mode !== 'follow' ? `${mode}${Math.floor(pal.x / 160)},${Math.floor(pal.y / 160)}${pal.pose === 'ball' ? 'b' : ''}` : ''}`;
}

export function solve(level, { seconds = 90, seed = 1, from = 0, quiet = false } = {}) {
  const rnd = random(seed * 7919 + 13), start = createSim(level); if (from) { start.checkpoint = from; start.respawn(); } start.events.length = 0;
  const root = { sim: start, men: [man(), man()], mode: 'follow', up: null, acts: [], frame: 0, n: 0, good: 0, bad: 0, p: progress(start) };
  let pool = [root], best = root, seen = new Set([keyOf(start, 'follow')]), tries = 0, stale = 0;
  const end = Date.now() + seconds * 1000, deaths = new Map(), began = Date.now();
  while (Date.now() < end) {
    // берём из самых дальних, но не упираемся в одно место
    let node = null, high = -Infinity; const width = Math.min(pool.length, 60 + Math.floor(stale / 4));
    for (let i = 0; i < 7; i++) {
      const q = pool[pool.length - 1 - Math.floor(rnd() ** 1.6 * width)], v = q.p - q.n * 70 - rnd() * 200; if (v > high) { high = v; node = q; }
    }
    node.n++; tries++; stale++; const next = expand(level, node, rnd, stale > 400, deaths);
    if (stale % 3000 === 0) seen.clear(); // пробовали всё, что знали: разрешить те же места ещё раз
    if (!next) {
      node.bad++; if (node.bad > 25 && !node.good && pool.length > 1) pool.splice(pool.indexOf(node), 1); continue;
    } // обречён: уже падает в пропасть
    node.good++;
    if (next.won) {
      const out = trail(next); return { ok: true, time: next.frame * DT, tries, spent: (Date.now() - began) / 1000, inputs: out, sim: next.sim };
    }
    const key = keyOf(next.sim, next.mode); if (seen.has(key)) continue; seen.add(key);
    let at = pool.length; while (at && pool[at - 1].p > next.p) at--; pool.splice(at, 0, next);
    if (next.p > best.p + 20) {
      if (next.sim.checkpoint > best.sim.checkpoint) {
        pool = pool.slice(-300);
        if (!quiet) console.log(`  отметка ${next.sim.checkpoint}: ${(next.frame * DT).toFixed(0)} с игры, ${((Date.now() - began) / 1000).toFixed(0)} с поиска, проб ${tries}`);
      }
      best = next; stale = 0;
    }
    if (pool.length > 4000) pool.splice(0, 1500);
  }
  return { ok: false, tries, best, deaths, inputs: trail(best), sim: best.sim, time: best.frame * DT, spent: seconds };
}

function expand(level, node, rnd, wide, deaths) {
  const sim = node.sim.clone(), men = node.men.map(copyMan), acts = []; let { frame, mode } = node;
  const [m] = men, duo = needsTwo(sim), gong = sim.kit.byId.size && sim.things.some(t => t.type === 'gong' && Math.abs(t.x - sim.heroes[0].x) < 300);
  if (rnd() < (duo ? .25 : wide ? .1 : .02)) mode = rnd() < .45 ? 'ball' : duo === 'bell' ? 'bell' : rnd() < .4 ? 'wild' : 'follow'; else if (mode !== 'follow' && rnd() < (duo ? .06 : .25)) mode = 'follow';
  const ring = duo === 'bell' && rnd() < .35; if (ring) mode = 'bell'; // оба идут каждый к своему колоколу и бьют
  const first = lead(sim).i, me = sim.heroes[0], moves = (ring ? 5 : 2) + Math.floor(rnd() * 5);
  for (let k = 0; k < moves; k++) {
    // что сделать: чаще бежать вперёд, прыгать, парить
    const r = rnd(), next = sim.kit.way.find(p => p.n > sim.checkpoint), ahead = next ? Math.sign(next.x - me.x) || 1 : 1;
    if (rnd() < .55) m.x = rnd() < .72 ? ahead : rnd() < .5 ? 0 : rnd() < .5 ? -ahead : ahead * .5;
    const bell = ring && twin(sim, me, 1);
    if (bell) {
      const d = bell.x - me.x; m.x = Math.abs(d) < 60 ? 0 : Math.sign(d);
      if (Math.abs(d) < 130 && r < .6) swipe(m, d > 0 ? 'right' : 'left', false); else if (r > .85) swipe(m, 'up', false);
    }
    else if (r < .3) swipe(m, 'up', rnd() < .45); else if (r < .3 + (gong ? .35 : .14)) swipe(m, rnd() < .85 === m.x >= 0 ? 'right' : 'left', false); else if (r < .52) swipe(m, 'down', false); else if (r < .7) m.down = !m.down;
    const ticks = 1 + Math.floor(rnd() * rnd() * 7);
    for (let t = 0; t < ticks; t++) {
      if (first === 1) { m.x = 0; m.down = false; } helper(sim, men[1], mode, rnd, Math.floor(frame / TICK));
      for (let i = 0; i < TICK; i++) {
        const input = [hand(m), hand(men[1])], old = acts.at(-1), plain = input.every(a => a.length < 3);
        if (old && plain && old[3] && same(old, input)) old[0]++; else acts.push([1, ...input, plain]);
        frame++; sim.step(DT, input.map(asInput), frame * DT * level.bpm / 60);
      }
      const hit = sim.events.find(e => e.type === 'hurt' && e.hero === 0) ?? sim.events.find(e => e.type === 'wipe'); sim.events.length = 0;
      if (hit || sim.wiped) { const why = `${hit?.why ?? 'оба'} ${Math.round(me.x / 60)}`; deaths.set(why, (deaths.get(why) ?? 0) + 1); return null; }
      const rung = sim.things.some(q => q.type === 'gong' && q.on >= .5);
      if (rung || sim.phase === 'win') return { won: true, sim, men, mode, up: node, acts, frame, n: 0, p: 1e9 };
    }
  }
  return { sim, men, mode, up: node, acts, frame, n: 0, good: 0, bad: 0, p: progress(sim) };
}
const same = (old, input) => old[1][0] === input[0][0] && old[1][1] === input[0][1] && old[2][0] === input[1][0] && old[2][1] === input[1][1];
const PAIR = { boing: 'boing', shot: 'shot', five: 'five' };
function needsTwo(sim) { // рядом место для двоих
  const h = sim.heroes[0];
  for (const i of [...sim.kit.signs, ...sim.kit.hits, ...sim.kit.plates]) {
    const t = sim.things[i]; if (t.gone || Math.abs(t.x - h.x) > 1000 || Math.abs(t.y - h.y) > 1000) continue;
    if (t.type === 'sign' && PAIR[t.say]) return t.say; if (t.type === 'wall' && t.hard) return 'shot';
    if (t.type === 'bell' && t.duo && t.on < 1) return 'bell'; if (t.type === 'seesaw' || t.type === 'cannon') return 'wild';
  }
  return '';
}
const trail = n => { const list = []; for (; n; n = n.up) list.unshift(...n.acts.map(([k, a, b]) => [k, a, b])); return list; };

// Рассказать, где застряла
export function stuck(level, r) {
  const h = lead(r.sim), near = r.sim.things.filter(t => t.type !== 'note' && !t.gone && Math.abs(t.x - h.x) < 12 * T && Math.abs(t.y - h.y) < 12 * T).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x)).slice(0, 6).map(t => `${t.type}${t.kind ? ` ${t.kind}` : ''} «${t.id}» на ${(t.x / T).toFixed(1)}, ${(-t.y / T).toFixed(1)}`), next = r.sim.kit.way.find(p => p.n > r.sim.checkpoint);
  const deaths = [...r.deaths].filter(([k]) => Math.abs(+k.split(' ')[1] - h.x / T) < 25).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} клетка ×${n}`);
  return `дальше всего: ${cell(h)} (отметка ${r.sim.checkpoint}${next ? `, следующая на ${(next.x / T).toFixed(1)}, ${(-next.y / T).toFixed(1)}` : ''}). Рядом: ${near.join('; ') || 'ничего'}. Гибли: ${deaths.join(', ') || 'нет'}`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), flag = name => {
    const i = args.indexOf(name); return i < 0 ? null : args[i + 1];
  }, id = args[0] ?? 'poligon', seconds = +args[1] || 90, all = await loadLevels(), list = id === 'all' ? all : [/^\d+$/.test(id) ? all.slice(-2)[+id] : all.find(l => l.id === id)];
  let bad = 0;
  for (const level of list) {
    if (!level) { console.log(`Нет такого уровня: ${id}. Есть: ${all.map(l => l.id).join(', ')}`); process.exit(1); }
    if (level.error) { bad++; console.log(`${level.id}: не собирается\n${level.error}`); continue; } console.log(`${level.id} «${level.name}»`);
    const r = level.run ? solveRun(level, { silent: args.includes('--quiet') }) : solve(level, { seconds, seed: +(flag('--seed') ?? 1), from: +(flag('--from') ?? 0), quiet: args.includes('--quiet') });
    if (r.ok) console.log(`  ПРОЙДЕН за ${r.time.toFixed(0)} с игры, искала ${r.spent.toFixed(0)} с, проб ${r.tries}, нот ${r.sim.notes} из ${level.total.notes}`); else {
      bad++; console.log(`  НЕТ. ${r.text ?? stuck(level, r)}`);
    }
    if (args.includes('--save') && r.inputs) {
      const file = path.join(here, 'runs', `${level.id}${r.ok ? '' : '-stuck'}.json`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, JSON.stringify({ level: level.id, ok: r.ok, seconds: +r.time.toFixed(2), from: +(flag('--from') ?? 0), beat0: 0, inputs: [...r.inputs, ...(r.ok && !level.run ? [[Math.round(1.5 / DT), [0, 0], [0, 0]]] : [])] }));
      console.log(`  запись: ${file}`);
    }
  }
  process.exitCode = bad ? 1 : 0;
}
