// Камера и стаканчик: сперва простые случаи без случайности, потом настоящие забеги придуманных людей разными составами. Меньше минуты, два ядра.
//   node Games/kubarem/tools/camera.test.mjs [забегов на состав]
import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Camera, VIEW } from '../public/camera.js'; import { Cups } from '../public/cups.js'; import { Race } from '../public/race.js';
os.setPriority(15); // на этом же компьютере могут играть
const TEAMS = { 'один впервые': 'first', 'один обычный': 'usual', 'один освоился': 'used', 'двое обычных': 'usual,usual', 'двое впервые': 'first,first', 'сильный и слабый': 'used,first', 'обычный и слабый': 'usual,first', 'сильный и двое слабых': 'used,first,first', 'четверо разных': 'used,usual,usual,first' };
if (!isMainThread) { const { race } = await import('./chelovek.mjs'); for (const job of workerData) parentPort.postMessage({ job, res: await one(race, job) }); process.exit(0); }

const at = performance.now(), N = Number(process.argv[2] ?? 14), bad = []; const n = (v, k = 1) => Number.isFinite(v) ? v.toFixed(k).replace('.', ',') : 'нет', q = (l, k) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * k))] : NaN; };
const item = (ok, what, got) => { console.log(`${ok ? 'Верно ' : 'НЕ ТАК'} ${what}: ${got}`); if (!ok) bad.push(what); };

/* ---------- простые случаи ---------- */
// Гоняет одного человека по пути path(t) и смотрит, что делал кадр. Два темпа кадров, берёт худший
function film(path, T) {
  const w = { way: 0, late: 0, back: 0, hard: 0, turns: 0, end: 0 }; for (const dt of [1 / 60, 1 / 30]) {
    const cam = new Camera({ from: 0, to: 300 }); cam.jump([path(0)]); let v = 0, dir = 0, back = 0, turns = 0, hard = 0, far = 0, late = 0; const z0 = cam.z, x0 = cam.x;
    for (let t = dt; t < T; t += dt) { cam.step(dt, [path(t)]); hard = Math.max(hard, Math.abs(cam.vz - v) / dt); v = cam.vz; if (v < 0) back -= v * dt; if (Math.abs(v) > .15) { if (dir && Math.sign(v) !== dir) turns++; dir = Math.sign(v); } far = Math.max(far, Math.abs(cam.z - z0), Math.abs(cam.x - x0)); if (t > T / 2) late += Math.abs(v) * dt; }
    for (const [k, x] of Object.entries({ way: far, late, back, hard, turns, end: Math.abs(v) })) w[k] = Math.max(w[k], x);
  } return w;
}
const p = (z, floor = 0, x = 0) => ({ x, z, floor }), mm = v => `${n(v * 1000, 0)} мм`; let f;
f = film(() => p(20), 3); item(f.way < .001, 'Стоит на месте: картинка неподвижна', `сдвиг ${mm(f.way)}`);
f = film(t => p(20 + .5 * Math.sin(t * 6)), 10); item(f.late < .3 && f.back < .001 && !f.turns, 'Топчется на полметра: кадр не качается', `за 10 с сам отполз вперёд на ${n(f.way)} м и встал, назад ${mm(f.back)}`);
f = film(t => p(20 + 7 * Math.min(t, 3)), 6); item(f.back < .02 && !f.turns && f.hard <= VIEW.hard + .1, 'Побежал и встал: кадр не откатывается', `назад ${mm(f.back)}, рывок до ${n(f.hard, 0)} м/с²`);
f = film(t => p(20 + 7 * t, t > 1.5 ? 1 : 0), 5); item(f.back < .02 && f.hard <= VIEW.hard + .1, 'Вбежал на ступеньку: кадр не пятится', `назад ${mm(f.back)}`);
f = film(t => p(t < 2 ? 20 + 7 * t : 28), 6); item(f.hard <= VIEW.hard + .1 && f.back < 6 && f.end < .05, 'Упал и вернулся на 6 м назад: отъезд плавный', `назад ${n(f.back)} м, рывок до ${n(f.hard, 0)} м/с², разворотов ${f.turns}`);
{ // Самое дальнее падение на трассе: улетел мимо финишной площадки. По записи забега он падает 0,62 с, и ещё полсекунды у отметки можно не видеть себя
  const c = new Camera({}), row = () => c.at(0, 0, 31).row; c.jump([p(60)]); let t = 0; do { c.step(1 / 60, [p(31)]); t += 1 / 60; } while (t < 4 && !(row() > .05 && row() < 1)); item(t < 1.12, 'Вернулся на 29 м назад: кадр успевает за ним', `видно себя через ${n(t, 2)} с после падения (надо до 1,12)`);
}
{ // Прыжок на настоящей физике: кубик прыгает на месте, кадр стоит
  const r = new Race(['a'], { random: () => .5 }), run = s => { for (let i = 0; i < s * 60; i++) { r.hear('a', { v: [0, 0], n: Math.floor(i / 40), b: 1, t: 1 }); r.step(1 / 60); top = Math.max(top, r.heroes[0].y); } }; let top = 0; run(2); const was = [...r.cam.eye]; run(4); const go = Math.max(...r.cam.eye.map((v, i) => Math.abs(v - was[i]))); item(go < .001 && top > 1, 'Прыгает на месте: картинка неподвижна', `прыжок ${n(top)} м, сдвиг ${mm(go)}`);
}
{ // Растянулись во весь кадр: первый наверху, последний внизу
  const c = new Camera({}), team = [p(20 + c.view.far[2] * (c.ground(VIEW.high) - c.ground(VIEW.low))), p(20)]; c.jump(team); const tall = z => { const l = [-.45, .45].flatMap(a => [-.45, .45].flatMap(b => [0, 1].map(h => c.at(a, h, z + b).row))); return (Math.max(...l) - Math.min(...l)) * 1080; }, [a, b] = team.map(o => c.at(0, 0, o.z).row);
  item(tall(team[0].z) >= 80 && a > .15 && b < 1, 'Двое на разных краях кадра: оба видны и крупны', `кадр держит ${n(team[0].z - 20)} м, первый на строке ${n(a, 2)} и ${n(tall(team[0].z), 0)} px, последний на ${n(b, 2)} и ${n(tall(20), 0)} px (надо от 80 на 1080)`);
}

/* ---------- настоящие забеги ---------- */
async function one(race, { who, seed }) {
  const men = who.map(() => ({ t: 0, cup: 0, run: 0, cups: 0, hid: 0, long: 0, now: 0, px: [] })), out = { men, hard: 0, far: 0, slow: [], ahead: [], over: 0, gift: 0, marks: 0, warm: 0, back: 0 }, mark = Cups.prototype.mark; let v = null, k = 0, z0 = null, run = 0;
  Cups.prototype.mark = function (...a) { out.marks++; return mark.apply(this, a); };
  const res = await race({ who, seed, watch(t, g, list) {
    if (g.m.phase !== 'race') { v = null; if (g.m.phase === 'warm' && list.some(h => h.o.held)) out.warm++; return; } if (z0 !== null) { run = g.cam.z < z0 - .002 ? run + z0 - g.cam.z : 0; out.back = Math.max(out.back, run); } z0 = g.cam.z; const c = g.cam, dt = 1 / 60, end = g.course.finish.z; if (v !== null) { const a = Math.abs(c.vz - v) * 60, way = c.rush > 1 ? 'far' : 'hard'; out[way] = Math.max(out[way], a); } v = c.vz; k++;
    const free = list.filter(h => !h.o.held && h.o.done === null), lead = free.reduce((a, h) => !a || h.o.z > a.z ? h.o : a, null);
    list.forEach((h, i) => { const o = h.o, m = men[i]; if (o.done !== null) return; m.t += dt;
      if (o.held) { m.cup += dt; if (!m.in) m.cups++; m.in = true; return; }
      if (m.in) { m.in = false; if (o.z >= end) out.over++; const rest = free.filter(q => q !== h); const z = Math.max(...rest.map(q => q.o.z)); if (rest.length && z > end - 30 && o.z > z + 3) out.gift++; }
      const falls = o.out > 0 || !o.on && o.y < o.level - 1.2 && o.vy < 0; if (falls) return; if (o.roll <= 0) m.run += dt; const s = c.at(o.x, o.level, o.z), seen = s.row > .05 && s.row - s.size * .75 < .98 && s.x > 0 && s.x < 1;
      if (seen) m.now = 0; else { m.hid += dt; m.now += dt; m.long = Math.max(m.long, m.now); } if (k % 6 === 0) m.px.push(Math.round(s.size * 1080 * 1.34)); });
    if (lead && k % 6 === 0) { out.ahead.push(+(c.z + c.d * c.ground(.05) - lead.z).toFixed(1)); if (lead.vz > 6) out.slow.push(+c.vz.toFixed(2)); }
  } });
  Cups.prototype.mark = mark; res.men.forEach((r, i) => { men[i].time = r.time; men[i].falls = r.falls; men[i].first = res.men.every((o, j) => j === i || o.place > r.place); }); return out;
}
{ // Вышел из игры, пока летел в стаканчике; уснул в нём и коснулся стекла. И трое честных против того, кто стоит и ждёт, пока его подвезут
  const { race } = await import('./chelovek.mjs'); let left = null, free = null, slept = null, touch = null, woke = null;
  await race({ who: ['used', 'usual'], seed: 41, limit: 60, watch(t, g, [, h]) { if (g.m.phase !== 'race') return; h.mail = []; h.press = null; if (left === null && h.o.held) { left = t; g.leave('p1'); } if (left !== null && free === null && !h.o.held) free = t; } });
  item(left !== null && free !== null && free - left < .2, 'Вышел, пока летел в стаканчике: дальше бежит бот', left === null ? 'стаканчик не забрал' : free === null ? 'пропал до конца забега' : `через ${n(free - left, 2)} с`);
  await race({ who: ['used', 'usual'], seed: 41, limit: 60, watch(t, g, [, h]) { if (g.m.phase !== 'race') return; h.mail = []; h.press = null; const k = g.sticks[h.seat]; g.hear('p1', { v: [0, 0], n: k.n, b: k.b, t: touch !== null && t - touch < .4 ? 1 : 0 }); if (g.cups.of(h.seat).cup?.asleep) slept ??= t; if (slept !== null && t > slept + 1) touch ??= t; if (touch !== null && !h.o.held) woke ??= t; } });
  item(woke !== null && woke - touch < .6, 'Уснул в стаканчике и коснулся стекла: высыпает', slept === null ? 'не уснул' : woke === null ? 'не проснулся' : `через ${n(woke - touch, 2)} с`);
  let won = 0; const M = 6; for (let i = 0; i < M; i++) { const r = await race({ who: ['usual', 'usual', 'usual', 'usual'], seed: 500 + i, watch(t, g, l) { const h = l[3], lead = Math.max(...l.slice(0, 3).filter(k => k.o.done === null).map(k => k.o.z), -99); if (g.m.phase === 'race' && lead - h.o.z > 1 && h.o.z < 270) { const s = g.sticks[h.seat]; h.mail = []; h.press = null; s.x = s.up = 0; s.heard = g.m.now; s.touch = true; if (t % 1.5 < .02) s.led = g.m.now; } } }); if (r.men.every((m, k) => k === 3 || m.place > r.men[3].place)) won++; }
  item(won <= 1, 'Стоять и ждать, пока подвезёт, не выгодно', `первый из людей в ${won} забегах из ${M}`);
}
const names = Object.keys(TEAMS), jobs = names.flatMap(name => Array.from({ length: name === 'сильный и слабый' ? N * 2 : N }, (_, i) => ({ name, who: TEAMS[name].split(','), seed: 700 + i }))).map((j, id) => ({ ...j, id })), got = Object.fromEntries(names.map(k => [k, []]));
await Promise.all([0, 1].map(i => new Promise((ok, no) => { const w = new Worker(import.meta.filename, { workerData: jobs.filter(j => j.id % 2 === i) }); w.on('message', m => got[m.job.name].push(m.res)); w.on('error', no); w.on('exit', ok); })));
const table = {}, wide = (l, w) => l.join(' ').padEnd(w); console.log(`\n${'состав'.padEnd(22)} | ${'подборов/мин'.padEnd(16)} | ${'в стакане %'.padEnd(12)} | ${'сам бежит %'.padEnd(12)} | ${'не видно %, до с'.padEnd(20)} | ${'падает/мин'.padEnd(16)} | ${'кубик px, 5%'.padEnd(16)} | вперёд м, 5% и 50% | ${'первый %'.padEnd(12)} | финиш с`);
for (const name of names) {
  const l = got[name], men = l[0].men.map((_, i) => { const m = l.map(r => r.men[i]), T = m.reduce((s, o) => s + o.t, 0), sum = k => m.reduce((s, o) => s + o[k], 0); return { cups: sum('cups') / T * 60, cup: sum('cup') / T * 100, run: sum('run') / T * 100, hid: sum('hid') / T * 100, long: Math.max(...m.map(o => o.long)), falls: sum('falls') / T * 60, px: q(m.flatMap(o => o.px), .05), first: m.filter(o => o.first).length / m.length * 100, time: q(m.map(o => o.time ?? 999), .5) }; });
  const ahead = l.flatMap(r => r.ahead); table[name] = { men, hard: Math.max(...l.map(r => r.hard)), slow: q(l.flatMap(r => r.slow), .05) };
  console.log(`${name.padEnd(22)} | ${wide(men.map(m => n(m.cups)), 16)} | ${wide(men.map(m => n(m.cup, 0)), 12)} | ${wide(men.map(m => n(m.run, 0)), 12)} | ${wide([...men.map(m => n(m.hid)), 'до', n(Math.max(...men.map(m => m.long)))], 20)} | ${wide(men.map(m => n(m.falls)), 16)} | ${wide(men.map(m => n(m.px, 0)), 16)} | ${wide([n(q(ahead, .05), 0), 'и', n(q(ahead, .5), 0)], 18)} | ${wide(men.map(m => n(m.first, 0)), 12)} | ${men.map(m => n(m.time, 0)).join(' ')}`);
}
console.log(''); const all = Object.values(got).flat(), weak = table['сильный и слабый'].men[1], solo = names.slice(0, 3).map(k => table[k].men[0]);
item(weak.cup <= 10, 'Сильный и слабый: слабый в стаканчике не больше 10% времени', `${n(weak.cup)}%`);
item(weak.cups <= 3, 'Сильный и слабый: не больше 3 подборов в минуту', n(weak.cups));
item(weak.run >= 80, 'Слабый бежит сам', `${n(weak.run, 0)}% времени`);
item(solo.every(m => m.cups === 0 && m.hid <= 1 && m.long <= .6), 'Один: стаканчика нет, себя видно', `не видно ${solo.map(m => n(m.hid)).join(', ')}% времени, подряд до ${n(Math.max(...solo.map(m => m.long)))} с`);
item(all.every(r => r.hard <= VIEW.hard + .5 && r.far <= VIEW.hard * VIEW.rush + .5), 'Кадр не дёргается ни от стаканчика, ни от падения', `рывок до ${n(Math.max(...all.map(r => r.hard)), 0)} м/с², в возврате дальше ${VIEW.long} м до ${n(Math.max(...all.map(r => r.far)), 0)}`);
item(Object.values(table).every(t => t.slow > 0), 'Пока первый бежит, кадр не пятится', `в худших 5% идёт вперёд ${n(Math.min(...Object.values(table).map(t => t.slow)))} м/с`);
item(all.every(r => !r.over && !r.gift), 'Стаканчик не дарит место на финише', `за чертой высыпал ${all.reduce((s, r) => s + r.over, 0)} раз, у финиша дальше 3 м впереди бегущего ${all.reduce((s, r) => s + r.gift, 0)}`);
item(all.every(r => !r.warm), 'На разминке стаканчика нет', `забирал в ${all.filter(r => r.warm).length} забегах`);
{ const l = names.slice(3).flatMap(k => got[k]).map(r => r.back); item(Math.max(...l) <= 8, 'Вдвоём и больше: кадр не улетает назад', `самый длинный откат ${n(Math.max(...l))} м (надо до 8), обычный худший за забег ${n(q(l, .5))} м`); }
item(all.some(r => r.marks), 'Упавший отставший возвращается ближе к первому', all.some(r => r.marks) ? 'race.js зовёт cups.mark' : 'race.js не зовёт cups.mark, строка для Race.look() в stol/pochta.md');
console.log(`\nЗабегов ${jobs.length}, ${n((performance.now() - at) / 1000, 0)} с. ${bad.length ? `Не так: ${bad.length}` : 'Всё верно'}`); process.exitCode = bad.length ? 1 : 0;
