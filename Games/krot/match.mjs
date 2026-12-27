// Проверка правил без браузера: настоящая game.js, подставной Pult и модели игроков. node Games/krot/match.mjs [сколько случайных партий] [зерно]
import assert from 'node:assert/strict';
import { CREW, SHIFTS } from './public/numbers.js';
import { play, ROLE } from './public/game.js';
import { NOBODY, tally } from './public/votes.js';
import { drive, hands, random, vote, witness } from './people.mjs';

const NAMES = ['Константинов', 'Аня', 'Борис', 'Вика', 'Гоша', 'Даша', 'Егор', 'Женя'], long = s => [...String(s ?? '')].length;

/* ---------- подставной Pult ---------- */
export function table(n, { rnd = random(1), wins, watch } = {}) {
  const on = {}, saved = new Map(wins ? [['wins', wins]] : []), log = []; let loop = null, time = 0, finished = null;
  const emit = (name, data) => { for (const f of on[name] ?? []) f(data); };
  class Player {
    x = 0; y = 0; touching = false; draft = null; online = true; current = null; answered = false; v = 0;
    constructor(i) { Object.assign(this, { id: `p${i}`, number: i + 1, name: NAMES[i], color: '#ffffff' }); }
    vibrate(v) { log.push([time, this.id, 'vibrate', v]); }
    pad(pad) {
      check(pad); if (!players.includes(this)) return;
      const next = { enabled: true, ...pad }, json = JSON.stringify({ ...next, options: next.options?.map(o => o.id) }); if (json === this.json) return;
      const fresh = this.current?.type !== next.type || this.current.key !== next.key; this.json = json; this.current = next;
      if (fresh) { this.v++; this.answered = false; this.draft = null; this.x = this.y = 0; this.touching = false; }
      log.push([time, this.id, 'pad', json]);
    }
    get button() { return this.current?.buttons?.find(b => b.enabled !== false); }
    press() { if (this.button) emit('press', { player: this, button: this.button.id }); }
    answer(value) { if (this.current.type !== 'choice' || this.answered || !players.includes(this)) return; assert(this.current.options.some(o => o.id === value), `такого варианта нет: ${value}`); this.answered = true; emit('answer', { player: this, value }); }
  }
  function check(p) {
    assert(['stick', 'secret', 'choice', 'notice'].includes(p.type)); assert(long(p.title) <= 40 && long(p.text) <= 90 && long(p.confirm) <= 14);
    for (const b of p.buttons ?? []) assert(long(b.label) <= 12);
    if (p.type === 'choice') { assert(p.key); assert(p.options.length >= 1 && p.options.length <= 8, `вариантов ${p.options.length}`); assert.equal(new Set(p.options.map(o => o.id)).size, p.options.length); }
  }
  const players = Array.from({ length: n }, (_, i) => new Player(i)), all = [...players];
  const Pult = {
    players, settings: {}, plural: (n, [one, few, many]) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; },
    on(name, f) { (on[name] ??= []).push(f); }, loop(f) { loop = f; }, pad(p) { check(p); for (const o of players) o.pad(p); },
    storage: { get: (k, d) => structuredClone(saved.get(k) ?? d), set: (k, v) => saved.set(k, structuredClone(v)) },
    finish(r) {
      assert(!finished, 'finish дважды'); assert(long(r.title) <= 40, r.title); assert(long(r.text) <= 90, r.text); assert(r.scores.length <= 8 && r.scores.every(s => all.includes(s.player)));
      if (r.winners) assert(r.winners.length && r.winners.every(p => all.includes(p))); else assert.equal(r.win, false); finished = r;
    },
  };
  const events = [], stage = { event: e => { events.push({ ...e, at: time }); watch?.(e); }, draw() {} }, game = play(Pult, stage, rnd);
  return {
    game, players, all, log, events, saved, get finished() { return finished; }, get time() { return time; },
    start: () => emit('start'), send: (player, value) => emit('answer', { player, value }),
    tick(dt) { if (!finished) { time += dt; loop(dt, time); } },
    still: () => loop(0, time),
    leave(p) { players.splice(players.indexOf(p), 1); p.online = false; emit('leave', { player: p }); },
    get mole() { return all.find(p => p.current?.type === 'secret' && p.current.text === ROLE.mole)?.id ?? null; },
  };
}

/* ---------- что должно быть верно в любую секунду ---------- */
function sane(t) {
  const { game } = t, w = game.world;
  assert(game.until >= game.since && game.now <= game.until + .2, `${game.phase}: часть партии не кончается`);
  assert(w.crystals >= 0 && game.best >= w.crystals || game.phase === 'warm'); assert(game.plan > 0 && game.charges.every((c, i) => c > 0 && (!i || c >= game.charges[i - 1])));
  assert.equal(w.miners.length, t.players.length);
  for (const m of w.miners) { assert(Number.isFinite(m.x) && Math.abs(m.x) < 9.5); if (m.winch !== null) assert.equal(w.winches[m.winch].slots[m.slot], m.id); }
  for (const l of w.winches) for (const id of l.slots) if (id !== null) assert(w.miners.some(m => m.id === id), 'на лебёдке тот, кого нет');
  if (game.phase !== 'finale') assert.equal(game.reveal, null, 'крота назвали раньше времени');
  if (game.phase === 'vote') assert(!game.ballot.votes, 'голоса видны до подсчёта');
  if (game.phase === 'drum') assert.equal(game.verdict.guilty, null, 'ответ виден до конца дроби');
  assert(game.checks >= 0, 'проверок меньше нуля');
}

// Всё, что видят экран и звук
const open = g => ({ now: g.now, json: JSON.stringify([g.phase, g.since, g.until, g.shift, g.plan, g.charges, g.best, g.spent, g.checks, [...g.ready], [...g.clean], g.verdict, g.ballot && { ...g.ballot, votes: g.ballot.votes && [...g.ballot.votes] }, g.world.crystals, g.world.dark, g.world.snaps.map(({ gone, ...s }) => s),
  g.world.miners.map(m => [m.id, m.x, m.face, m.winch, m.slot, m.work, m.turned, m.soot, m.loads]), g.world.winches.map(l => l.cart && [l.cart.n, l.cart.gold, l.cart.dir, l.cart.h, l.cart.v, l.cart.hands, l.cart.crack?.left])]) });

/* ---------- партия с моделями игроков ---------- */
export function match(n, wits, sly, seed, { dt = 1 / 30, idle = false, slow = 1, quit = () => null, dice } = {}) {
  const rnd = dice ?? random(seed), wit = random(seed + 9), t = table(n, { rnd }), { game } = t, bots = new Map(), saw = []; let mole = null, left = 0;
  for (const p of t.players) bots.set(p.id, Object.assign(hands(p.id, random(seed * 31 + p.number), wits, null, slow), { clean: game.clean, wait: 0 }));
  t.still(); t.start(); let seen = 0, phase = '';
  while (!t.finished) {
    if (game.phase !== phase) { phase = game.phase; for (const b of bots.values()) { b.wait = 1 + wit() * (phase === 'vote' ? 30 : 5); b.goal = null; b.aim = game.plan; } if (phase === 'role') { mole = t.mole; assert(mole); if (sly !== undefined) bots.get(mole).sly = sly; } }
    if (!idle) for (const p of [...t.players]) {
      const b = bots.get(p.id), type = p.current.type;
      if (type === 'stick') Object.assign(p, drive(game.world, b, dt)); else if (type === 'secret') { if (p.button && (b.wait -= dt) < 0) p.press(); }
      else if (type === 'choice' && !p.answered && (b.wait -= dt) < 0) { const v = vote(b, { people: t.players.map(p => p.id), clean: game.clean, snaps: game.world.snaps, saw, last: game.ballot.last }); if (v === null) b.wait = 99; else p.answer(v); }
    }
    t.tick(dt); assert(t.time < 610, 'партия длиннее десяти минут');
    for (; seen < t.events.length; seen++) if (game.phase === 'shift' && t.events[seen].type === 'snap') witness(saw, [...bots.values()].filter(b => t.players.some(p => p.id === b.id)), game.world.snaps.at(-1), wit);
    if (t.finished) break; sane(t);
    const who = quit(t, wit); if (who && t.players.includes(who)) { left++; t.leave(who); if (!t.finished) sane(t); }
  }
  return { ...t, finished: t.finished, time: t.time, mole, left, how: game.reveal?.how ?? (t.finished.title.startsWith('Крот сбежал') ? 'fled' : 'few') };
}

if (import.meta.filename === process.argv[1]) {
  const [games = 200, seed = 1] = process.argv.slice(2).map(Number), sizes = [4, 5, 6, 7, 8]; let done = 0;
  const test = (name, f) => { const r = f(); done++; console.log(`✓ ${name}${r ? `: ${r}` : ''}`); };

  test('подсчёт голосов', () => {
    const c = ['a', 'b', 'c'], t = (list, last) => tally(new Map(list), c, last, () => .99);
    assert.deepEqual(t([], false).how, 'silent'); assert.deepEqual(t([], true), { how: 'silent', who: null, tied: [] });
    assert.equal(t([[1, 'a'], [2, 'a'], [3, 'b']]).who, 'a'); assert.equal(t([[1, 'a'], [2, 'b']]).how, 'tie'); assert.equal(t([[1, 'a'], [2, 'b']]).who, null);
    assert.equal(t([[1, 'a'], [2, 'b'], [3, 'c']], true).who, 'c'); assert.equal(t([[1, NOBODY], [2, NOBODY], [3, 'c']]).how, 'wait'); assert.equal(t([[1, NOBODY], [2, 'c']]).who, null); assert.deepEqual(t([[1, NOBODY], [2, 'c']]).tied, [NOBODY, 'c']);
    assert.equal(t([[1, 'ушедший'], [2, 'c']]).who, 'c');
  });

  test('никто ничего не нажимает', () => sizes.map(n => { const r = match(n, 1, undefined, seed + n, { idle: true }); assert.equal(r.how, 'escaped'); return `${n}: ${Math.round(r.time)} с`; }).join(', '));

  test(`${games} случайных партий`, () => {
    const how = {}, sum = {}, part = {}; let longest = 0, total = 0;
    for (let i = 0; i < games; i++) { const n = sizes[i % 5], r = match(n, i % 3, [0, 1, 2, -1][i % 4], seed * 1000 + i, { dt: [1 / 60, 1 / 30, .05][i % 3] }); how[r.how] = (how[r.how] ?? 0) + 1; (sum[n] ??= []).push(r.how === 'escaped' ? 1 : 0); longest = Math.max(longest, r.time); total += r.time; for (const e of r.events) if (e.type === 'phase') part[e.phase] = (part[e.phase] ?? 0) + 1; assert.equal(r.saved.get('wins')[r.how === 'escaped' ? 'mole' : 'crew'], 1); }
    return `${JSON.stringify(how)}, в среднем ${Math.round(total / games)} с, самая длинная ${Math.round(longest)} с, крот победил: ${Object.entries(sum).map(([n, l]) => `${n}: ${Math.round(100 * l.reduce((a, b) => a + b) / l.length)}%`).join(', ')}. На партию: голосований ${(part.vote / games).toFixed(1)}, проверок ${(part.drum / games).toFixed(1)}, летучек ${((part.talk ?? 0) / games).toFixed(1)}`;
  });

  test('уходит кто угодно и когда угодно', () => {
    const how = {}; for (let i = 0; i < games; i++) {
      const n = sizes[i % 5], many = i % 7 === 0, chance = many ? .004 : .0007, r = match(n, 1, 2, seed * 5000 + i, { quit: (t, rnd) => rnd() < chance ? t.players[Math.floor(rnd() * t.players.length)] : null });
      how[r.how] = (how[r.how] ?? 0) + 1; const here = r.players.length, fled = !r.players.some(p => p.id === r.mole);
      if (r.how === 'few') { assert(here < 4); assert(!r.finished.winners, 'бригада распалась: не победил никто'); assert.equal(r.saved.get('wins'), undefined); } else assert.equal(r.saved.get('wins')[r.how === 'escaped' ? 'mole' : 'crew'], 1); if (r.how === 'fled') { assert(fled); assert.equal(r.finished.winners.length, here); } if (fled && r.mole) assert(['fled', 'few', 'escaped', 'caught', 'plan'].includes(r.how));
    } return JSON.stringify(how);
  });

  test('крот уходит в каждой части партии', () => {
    const parts = ['role', 'brief', 'shift', 'talk', 'vote', 'count', 'drum', 'verdict'], seen = new Set(); for (let i = 0; i < 400 && (i < 80 || seen.size < parts.length); i++) {
      const at = parts[i % 8]; let mole = null, gone = false; const r = match(8, 1, 0, seed * 77 + i, { quit: t => { mole ??= t.mole; if (gone || t.game.phase !== at || !mole) return null; gone = true; return t.all.find(p => p.id === mole); } });
      if (gone) { assert.equal(r.how, 'fled'); assert.equal(r.finished.winners.length, 7); seen.add(at); }
    } assert.equal(seen.size, parts.length, `не дошли: ${parts.filter(p => !seen.has(p))}`); return [...seen].join(', ');
  });

  // Доводим партию до голосования и дальше голосуем по сценарию. checks: сколько проверок у бригады
  const scene = (n, { last = false, checks = 1 } = {}) => {
    const t = table(n, { rnd: random(seed + n) }), { game } = t; t.still(); t.start(); let mole = null;
    const run = (stop, limit = 400) => { const from = t.time; while (!t.finished && !stop()) { if (game.phase === 'role') mole ??= t.mole; if (game.phase === 'role' || game.phase === 'talk') for (const p of t.players) p.press(); t.tick(.05); if (!t.finished) sane(t); assert(t.time - from < limit); } };
    game.charges = Array.from({ length: checks - 1 }, (_, i) => i + 1); run(() => game.phase === 'shift'); game.best = 9; if (last) run(() => game.shift === 2 && game.phase === 'shift');
    run(() => game.phase === 'vote' || game.phase === 'finale'); return { t, game, run, get mole() { return mole; }, honest: () => t.players.filter(p => p.id !== mole), him: () => t.players.find(p => p.id === mole) };
  };
  const all = (s, value) => { for (const p of [...s.t.players]) { const v = value(p); if (v) p.answer(v); } }, wins = s => s.t.saved.get('wins');
  test('голосование: все случаи', () => {
    { const s = scene(5), [a] = s.honest(); all(s, p => p === a ? s.mole : a.id); s.run(() => s.game.phase === 'verdict'); assert.equal(s.game.verdict.who, a.id); assert(s.game.clean.has(a.id)); s.run(() => s.game.phase === 'shift'); assert.equal(s.game.checks, 0); assert.equal(s.game.shift, 1); s.run(() => s.game.phase === 'talk'); }
    { const s = scene(5); all(s, p => p.id === s.mole ? s.honest()[0].id : s.mole); s.run(() => s.game.phase === 'finale'); assert.deepEqual(wins(s), { crew: 1, mole: 0 }, 'победа записана сразу, а не после развязки'); s.run(() => s.t.finished); assert.equal(s.game.reveal.how, 'caught'); assert.equal(s.t.finished.winners.length, 4); assert.deepEqual(wins(s), { crew: 1, mole: 0 }); }
    { const s = scene(6), h = s.honest(); all(s, p => p === h[0] || p === h[1] || p === h[2] ? h[3].id : h[0].id); s.run(() => s.game.phase === 'count'); assert.equal(s.game.ballot.how, 'tie'); s.run(() => s.game.phase === 'shift'); assert.equal(s.game.checks, 1, 'ничья не тратит проверку'); }
    { const s = scene(4); all(s, () => NOBODY); s.run(() => s.game.phase === 'count'); assert.equal(s.game.ballot.how, 'wait'); s.run(() => s.game.phase === 'shift'); assert.equal(s.game.checks, 1); }
    { const s = scene(4); s.run(() => s.game.phase === 'count'); assert.equal(s.game.ballot.how, 'silent'); s.run(() => s.game.phase === 'shift'); assert.equal(s.game.checks, 1); }
    { const s = scene(4), [a] = s.honest(); for (const p of s.t.players) if (p !== a) p.draft = a.id; s.run(() => s.game.phase === 'drum'); assert.equal(s.game.verdict.who, a.id, 'выбрали, но не нажали: считаем'); }
    { const s = scene(6, { last: true }), ids = s.t.players.map(p => p.id); all(s, p => ids[(ids.indexOf(p.id) + 1) % ids.length]); s.run(() => s.game.phase === 'count'); assert.equal(s.game.ballot.how, 'tie'); assert.equal(s.game.ballot.tied.length, 6); assert(ids.includes(s.game.ballot.who), 'в последний раз ничью решает жребий'); }
    { const s = scene(6, { last: true, checks: 2 }); assert.equal(s.game.ballot.left, 2); assert(!s.t.players[0].current.options.some(o => o.id === NOBODY)); s.run(() => s.t.finished); assert.equal(s.game.reveal.how, 'escaped'); }
    { const s = scene(6, { last: true, checks: 2 }), h = s.honest(); all(s, p => p === h[0] ? h[1].id : h[0].id); s.run(() => s.game.phase === 'vote' && s.game.ballot.left === 1); all(s, p => p === h[1] ? h[2].id : h[1].id); s.run(() => s.t.finished); assert.equal(s.game.reveal.how, 'escaped'); assert.deepEqual(s.t.finished.winners.map(p => p.id), [s.mole]); assert.deepEqual(wins(s), { crew: 0, mole: 1 }); }
    { const s = scene(4, { checks: 4 }), h = s.honest(); for (const [i, a] of h.entries()) { all(s, p => p === a ? s.mole : a.id); s.run(() => s.game.phase === 'verdict'); if (i < 2) s.run(() => s.game.phase === 'vote'); } s.run(() => s.t.finished); assert.equal(s.game.reveal.how, 'caught', 'остался один непроверенный: голосовать не о чем'); }
    { const s = scene(5), [a] = s.honest(); all(s, p => p === a ? s.mole : a.id); s.run(() => s.game.phase === 'talk'); s.run(() => s.game.phase === 'finale' || s.t.finished); assert.equal(s.game.reveal.how, 'escaped', 'проверок не осталось, план сорван'); }
  });

  test('ушёл посреди голосования', () => {
    { const s = scene(6), [a, b, c] = s.honest(); b.answer(a.id); c.answer(NOBODY); s.run(() => s.game.until - s.game.now < 3); s.t.leave(a); assert(!s.game.ready.has(b.id) && !b.answered, 'голос за ушедшего: спросили ещё раз'); assert(s.game.ready.has(c.id), 'остальных не переспрашиваем'); assert(s.game.until - s.game.now > 10, 'и дали время ответить'); assert(!b.current.options.some(o => o.id === a.id)); all(s, () => NOBODY); s.run(() => s.game.phase === 'shift'); assert.equal(s.game.world.miners.length, 5); }
    { const s = scene(6), [a, b] = s.honest(), was = b.current; s.t.leave(a); assert.equal(b.current.key, was.key); b.answered = true; s.t.send(b, a.id); assert(!s.game.ready.has(b.id)); assert.notEqual(b.current.key, was.key, 'ответ разминулся с уходом: спросили ещё раз'); b.answer(NOBODY); assert(s.game.ready.has(b.id)); }
    { const s = scene(5), [a] = s.honest(); all(s, p => p === a ? s.mole : a.id); s.run(() => s.game.phase === 'drum'); s.t.leave(a); assert.equal(s.game.phase, 'brief'); assert.equal(s.game.checks, 1, 'проверяемый ушёл: проверка цела'); }
    { const s = scene(6, { last: true }), [a] = s.honest(); all(s, p => p === a ? s.mole : a.id); s.run(() => s.game.phase === 'drum'); s.t.leave(a); assert.equal(s.game.phase, 'vote'); all(s, p => p.id === s.mole ? null : s.mole); s.run(() => s.t.finished); assert.equal(s.game.reveal.how, 'caught'); }
    { const s = scene(8, { last: true, checks: 2 }), [a, b] = s.honest(); all(s, p => p === a ? b.id : a.id); s.run(() => s.game.phase === 'verdict'); s.run(() => s.game.phase === 'vote'); all(s, p => p === b ? s.mole : b.id); s.run(() => s.game.phase === 'count'); s.t.leave(a); assert.equal(s.game.phase, 'count', 'ушёл тот, кого проверили раньше: новая проверка идёт дальше'); s.run(() => s.game.phase === 'verdict'); assert.equal(s.game.verdict.who, b.id); }
    { const s = scene(4); const [a] = s.honest(); s.t.leave(a); assert.equal(s.t.finished.title, 'Бригада распалась'); assert.equal(s.t.finished.win, false); assert.equal(s.t.finished.winners, undefined); assert.equal(wins(s), undefined); }
    { const s = scene(5); all(s, p => p.id === s.mole ? null : s.mole); s.run(() => s.game.phase === 'finale'); s.t.leave(s.him()); assert.equal(s.t.finished, null, 'крота поймали, и он вышел: развязку показываем до конца'); s.run(() => s.t.finished); assert.equal(s.t.finished.title, 'Крот пойман! Бригада победила'); assert.equal(s.t.finished.scores.length, 5); }
  });

  test('план выполнен: бригада побеждает сразу', () => { const s = scene(4); all(s, () => NOBODY); s.run(() => s.game.phase === 'shift'); s.game.world.crystals = s.game.plan; s.run(() => s.t.finished); assert.equal(s.game.reveal.how, 'plan'); assert.equal(s.t.finished.winners.length, 3); });

  // Двойники: одно зерно и одни и те же пальцы, а крот другой. Всё, что приходит на телефоны и достаётся экрану и звуку, должно совпасть до самого ответа прожектора. Разная только строчка под пальцем.
  // Играют растяпы: они сами рвут цепи, поэтому видно, что проделка крота и чужая ошибка для экрана одно и то же
  test('крота ничего не выдаёт', () => {
    let pads = 0, frames = 0, torn = 0, heard = 0; for (let i = 0; i < 50; i++) {
      const n = sizes[i % 5]; let picked = null;
      const run = change => {
        const base = random(seed * 91 + i), seen = []; let calls = 0, mole = null, over = false; const dice = () => { const v = base(); return ++calls === change ? (v + (1 + i % (n - 1)) / n) % 1 : v; };
        const r = match(n, 0, undefined, seed * 91 + i, { dice, quit: t => { if (t.game.phase === 'role') { picked ??= calls; mole = t.mole; } over ||= ['verdict', 'finale'].includes(t.game.phase); if (!over) seen.push(open(t.game)); return null; } });
        return { mole, seen, broken: r.game.world.broken.length, events: r.events, log: r.log.map(([at, id, what, v]) => ({ at, line: [at, id, what, typeof v === 'string' ? v.replace(ROLE.mole, 'РОЛЬ').replace(ROLE.crew, 'РОЛЬ') : v].join('|') })) };
      };
      const a = run(null), b = run(picked); assert.notEqual(a.mole, b.mole, 'крот должен быть другим'); const till = Math.min(a.seen.length, b.seen.length) - 1, end = a.seen[till].now, before = list => list.filter(x => x.at < end); assert(till > 100);
      assert.deepEqual(a.seen.slice(0, till).map(x => x.json), b.seen.slice(0, till).map(x => x.json)); assert.deepEqual(before(a.log).map(x => x.line), before(b.log).map(x => x.line)); assert.deepEqual(before(a.events), before(b.events));
      pads += before(a.log).length; heard += before(a.events).length; frames += till; torn += a.broken;
    } assert(torn > 50, 'почти никто ничего не порвал: проверка пустая'); return `50 пар партий, ${frames} кадров, ${heard} событий и ${pads} сообщений на телефоны совпали, порванных цепей ${torn}`;
  });
  console.log(`\nВсё сошлось: ${done}`);
}
