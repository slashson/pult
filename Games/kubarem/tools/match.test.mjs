// Правила, слова и паспорт: краевые случаи поимённо, тысячи случайных партий и несколько настоящих, с телом, трассой и ботами.
// node Games/kubarem/tools/match.test.mjs [сколько случайных партий]
import fs from 'node:fs'; import path from 'node:path';
import { RULES, awake, clock, join, leader, leave, makeMatch, people, place, ready, stepMatch, table } from '../public/match.js';
import { BOTS, PHONE, TV, results, time } from '../public/words.js';
import { readGame } from '../../../server/manifest.js';

const MANY = Number(process.argv[2] ?? 1200), DT = 1 / 60, L = 320, NAMES = ['Константинов', 'Лера', 'Макс', 'Соня', 'Ян', 'Александрина'];
let bad = 0; const flat = v => typeof v === 'string' ? v.replace(/[\u00a0\u2003]/g, ' ') : Array.isArray(v) ? v.map(flat) : v; // широкие пробелы для сравнения простые
const say = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'Верно ' : 'НЕ ТАК'}  ${text}`); };
const is = (name, got, want) => { got = flat(got); const ok = JSON.stringify(got) === JSON.stringify(want); say(ok, `${name}: ${JSON.stringify(got)}${ok ? '' : `, а надо ${JSON.stringify(want)}`}`); };

/* ---------- паспорт и слова ---------- */
{
  const { game, errors, warnings } = readGame(path.join(import.meta.dirname, '..')), left = warnings.filter(w => !/art\.jpg|thumb\.jpg/.test(w));
  say(!errors.length && !left.length, `паспорт читается без ошибок: «${game.title}», ${game.playersText}, без телефона ${game.computer ? 'можно' : 'нельзя'}, войти посреди партии ${game.lateJoin ? 'можно' : 'нельзя'}${[...errors, ...left].map(e => `. ${e}`).join('')}`);
  const all = JSON.stringify([game, BOTS, Object.values(PHONE).map(v => typeof v === 'function' ? v(8) : v), Object.values(TV).map(v => typeof v === 'function' ? [v(true, 2), v(false, 2)] : v)]);
  say(!/[—–]/.test(all) && !/undefined|NaN/.test(all), 'в словах нет длинного тире и дыр');
  const phone = Object.values(PHONE).map(v => typeof v === 'function' ? v(8) : v); say(phone.every(v => [...v].length <= 42), `строки телефона короткие, самая длинная ${Math.max(...phone.map(v => [...v].length))} знаков`);
  is('время пишется верно', [62.43, 59.995, 119.999, .004].map(time), ['1:02,43', '1:00,00', '2:00,00', '0:00,00']);
}

/* ---------- краевые случаи ---------- */
// play(кто играет, что делает каждый кадр) → журнал событий со временем
function play(ids, act, secs = 400) {
  const m = makeMatch(ids), runs = m.seats.map(() => ({ s: 0, v: 0 })), log = [];
  for (let k = 0; k < secs / DT && !m.over; k++) { act(m, runs); for (const r of runs) r.s += r.v * DT; for (const [e, d] of stepMatch(m, DT, runs, L)) log.push([e, +m.now.toFixed(1), d]); }
  return { m, runs, log, at: e => log.find(l => l[0] === e)?.[1] ?? null };
}
const NAME = { a: 'Лера', b: 'Макс' }, bots = (m, runs, v = 5) => { if (m.phase !== 'warm') m.seats.forEach((s, i) => { if (s.id === null) runs[i].v = v - i * .1; }); };
const seat = (m, id) => m.seats.find(s => s.id === id), touch = (m, id) => { const s = seat(m, id); if (s) s.touched = m.now; }, learn = (m, id, at) => { if (m.now >= at) { const s = seat(m, id); if (s) { s.ran = 5; s.jumps = 2; } } };
const end = g => results(table(g.m, g.runs, L, id => NAME[id]));

{ const g = play(['a'], (m, r) => { touch(m, 'a'); learn(m, 'a', 2); bots(m, r); if (m.phase === 'race') r[0].v = 7; }); is('освоился за 2 с: ворота на 6-й', g.at('gate'), 6); is('  3, 2, 1 на воротах', g.log.filter(l => l[0] === 'tick').map(l => [l[1], l[2]]), [[3, 3], [4, 2], [5, 1]]); is('  один дошёл первым: итоги через 3,5 с, ботов не ждём', +(g.at('end') - g.at('finish')).toFixed(1), 3.5); is('  кто победил', end(g).title, 'Победа: Лера'); }
{ const g = play(['a', 'b'], (m, r) => { touch(m, 'a'); touch(m, 'b'); learn(m, 'a', 2); learn(m, 'b', 10); bots(m, r); if (m.phase === 'race') r[0].v = r[1].v = 7; }); is('последний освоился на 10-й: ворота на 13-й', g.at('gate'), 13); }
{ const g = play(['a'], (m, r) => bots(m, r)); is('телефон лежит: ворота на 20-й', g.at('gate'), 20); is('  дошёл первый бот (320 м по 4,9): конец', g.at('show'), +(20 + 320 / 4.9).toFixed(1)); is('  камере смотреть не на кого', leader(g.m, g.runs), null); const t = end(g); is('  итог', [t.win, t.title, t.text], [false, '8-е место из 8', 'Победа: бот Шашка. Вам оставалось 320 м.']); }
{ const g = play(['a', 'b'], (m, r) => { touch(m, 'a'); touch(m, 'b'); learn(m, 'a', 1); learn(m, 'b', 1); bots(m, r, 4); if (m.phase === 'race') { r[0].v = 7; r[1].v = 2; } }); is('Лера дошла, Макс нет: ещё 15 с', +(g.at('show') - g.at('tail')).toFixed(1), 15); is('  Макс не дошёл, место по дороге', [seat(g.m, 'b').time, place(g.m, seat(g.m, 'b'))], [null, 8]); }
{ const g = play(['a', 'b'], (m, r) => { touch(m, 'a'); if (m.now < 20) touch(m, 'b'); learn(m, 'a', 1); learn(m, 'b', 1); bots(m, r, 4); if (m.phase === 'race') { r[0].v = 7; r[1].v = 0; } }); is('Макс давно положил телефон: никого не ждём', +(g.at('show') - g.at('finish')).toFixed(1), 0); }
{ const g = play(['a'], (m, r) => { touch(m, 'a'); learn(m, 'a', 1); if (m.phase === 'race') r[0].v = .5; }); is('никто не дошёл: предел 150 с', +(g.at('show') - g.at('gate')).toFixed(1), 150); is('  последние 15 с на экране счёт', +(g.at('show') - g.at('tail')).toFixed(1), 15); }
{ let who = null; const g = play(['a', 'b'], (m, r) => { touch(m, 'a'); touch(m, 'b'); learn(m, 'a', 1); learn(m, 'b', 1); bots(m, r, 5); if (m.phase === 'race') { r[0].v = 7; if (seat(m, 'b')) r[1].v = 7.5; } if (m.now > 20 && !who) who = leave(m, 'b'); }); is('Макс вышел посреди забега: кубик бежит дальше ботом', [g.m.seats[1].id, g.m.seats[1].was, g.runs[1].s > 100], [null, 'b', true]); is('  и в итогах он бот', end(g).stats.some(s => flat(s.label).includes('бот Шашка')), true); }
{ let out = false; const g = play(['a', 'b'], (m, r) => { touch(m, 'a'); touch(m, 'b'); learn(m, 'a', 1); learn(m, 'b', 1); bots(m, r, 4); if (m.phase === 'race') { r[0].v = 5; r[1].v = 7; } if (!out && m.seats[1].time !== null) { out = true; leave(m, 'b'); } }); is('Макс дошёл и вышел: победа его', end(g).title, 'Победа: Макс'); is('  и его имя первым', end(g).stats[0].label, '1 Макс'); }
{ let step = 0, s1, s2; play(['a', 'b'], (m, r) => { touch(m, 'a'); learn(m, 'a', 1); learn(m, 'b', 1); touch(m, 'b'); bots(m, r, 5); if (m.phase === 'race') r[0].v = 6; if (m.now > 15 && step === 0) { step = 1; s1 = leave(m, 'b').i; } if (m.now > 25 && step === 1) { step = 2; s2 = join(m, 'b', r).i; } }); is('вышел и вернулся: тот же кубик', s2, s1); }
{ let got; const g = play(['a'], (m, r) => { touch(m, 'a'); learn(m, 'a', 1); bots(m, r, 6); if (m.phase === 'race') r[0].v = 5.55; if (m.now > 30 && !got) { got = join(m, 'new', r); is('вошёл посреди: взял бота рядом с первым из людей', Math.abs(r[got.i].s - r[0].s) < 2, true); } }); is('  теперь людей двое', people(g.m).length, 2); }
{ let got; play(['a'], (m, r) => { touch(m, 'a'); learn(m, 'a', 1); bots(m, r, 9); if (m.phase === 'race') r[0].v = 3; if (m.done.length === 7 && got === undefined) got = join(m, 'new', r); }); is('боты уже дошли: вошедший смотрит', got, null); }
{ const g = play(['a', 'b'], (m, r) => { touch(m, 'a'); touch(m, 'b'); learn(m, 'a', 1); learn(m, 'b', 1); if (m.phase === 'race') { r[0].v = 7; r[1].v = 7.0004; } }); const [x, y] = g.m.done.map(i => g.m.seats[i].time); is('пришли в одном кадре: решают сотые', [g.m.done, y > x && y - x < DT], [[1, 0], true]); }
{ let flips = 0, was = 1, k = 0; play(['a', 'b'], (m, r) => { touch(m, 'a'); touch(m, 'b'); learn(m, 'a', 1); learn(m, 'b', 1); if (m.phase !== 'race') return; k++; r[0].v = 6 + (k % 20 < 10 ? 3 : -3); r[1].v = 6; const p = place(m, m.seats[0]); if (p !== was) flips++; was = p; }, 40); is('бегут вровень: места не мигают', flips <= 1, true); }
{ const g = play(['a'], (m, r) => { touch(m, 'a'); learn(m, 'a', 1); bots(m, r, 6); if (m.phase === 'race') r[0].v = clock(m) < 10 ? 4 : 7; }); const p = g.log.filter(l => l[0] === 'pass').map(l => l[2].place); is('отстал и обогнал всех: об обгонах сказано по порядку', [p.every((v, i) => !i || v < p[i - 1]), p.at(-1)], [true, 1]); }
{ const g = play(['a'], (m, r) => { touch(m, 'a'); learn(m, 'a', 1); bots(m, r, 6); if (m.phase === 'race') r[0].v = m.now > 25 && m.now < 26 ? 0 : 6.5; seat(m, 'a').online = !(m.now > 12 && m.now < 18); if (m.now > 14 && m.now < 14.01) is('телефон пропал: камера не держится за него', leader(m, r), null); }); is('  вернулся и доиграл', g.m.seats[0].time !== null, true); }

/* ---------- случайные партии: приходы, уходы, пропажи и лень ---------- */
{
  let seed = 11, wrong = 0; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const v = seed / 2147483647; return b === undefined ? v * a : a + v * (b - a); }, seen = {}, count = k => { seen[k] = (seen[k] ?? 0) + 1; }, longs = [];
  const must = (ok, why, m) => { if (ok) return; if (++wrong < 9) console.log(`  не так: ${why}`, m ? JSON.stringify({ phase: m.phase, now: +m.now.toFixed(2), gate: m.gate, tail: m.tail, done: m.done, order: m.order }) : ''); };
  for (let game = 0; game < MANY; game++) {
    const n = 1 + Math.floor(rnd(4)), ids = Array.from({ length: n }, (_, i) => `p${i}`), m = makeMatch(ids), runs = m.seats.map(() => ({ s: 0, v: 0 })), left = new Set(), names = new Map(ids.map((id, i) => [id, NAMES[i]]));
    const kind = rnd(), lazy = new Set(ids.filter(() => rnd() < (kind < .15 ? 1 : .12))), pace = m.seats.map(() => rnd(4.2, 6.8)), wait = m.seats.map(() => 0), stop = rnd() < .1 ? rnd(200) : Infinity; // stop: люди бросили играть на этой секунде
    const dt = [1 / 60, 1 / 30, .05][Math.floor(rnd(3))]; let ends = 0, shown = 0, gates = 0, tails = 0, late = 0, lastTime = -1;
    for (let k = 0; k < 400 / dt && !m.over; k++) {
      for (const s of m.seats) {
        const r = runs[s.i], man = s.id !== null, plays = man && s.online && !lazy.has(s.id) && m.now < stop;
        if (man) { if (plays && rnd() < dt * 20) s.touched = m.now; if (m.phase === 'warm' && plays && m.now > 1) { s.ran += dt * 6; if (rnd() < dt * 1.5) s.jumps++; } }
        const v = m.phase === 'warm' || man && !plays ? 0 : (wait[s.i] -= dt) > 0 ? 0 : pace[s.i]; if (rnd() < dt * .05) { wait[s.i] = 1.6; r.s = Math.max(0, r.s - rnd(8)); }
        if (s.time === null || r.s < L + 8) r.s += v * dt; r.v = v;
      }
      if (rnd() < dt * .02) { const men = people(m); if (men.length > 1) { const s = men[Math.floor(rnd(men.length))], had = s.time, id = s.id; left.add(id); leave(m, id); must(s.id === null && s.was === id && s.time === had, 'ушёл: кубик остался', m); count('ушёл'); } }
      if (rnd() < dt * .02) { const men = people(m).length; if (men < 4) { const back = rnd() < .5 && left.size, id = back ? [...left][0] : `n${late++}`; names.set(id, names.get(id) ?? NAMES[late % 6]); if (!people(m).some(s => s.id === id)) { const s = join(m, id, runs); if (s) { left.delete(id); count(back ? 'вернулся' : 'вошёл'); must(s.time === null && s.id === id, 'вошёл не туда', m); } else { count('смотрит'); must(m.phase === 'show' || m.seats.every(q => q.id !== null || q.time !== null), 'место было, а не дали', m); } } } }
      for (const s of people(m)) if (rnd() < dt * .02) { s.online = !s.online; count(s.online ? 'связь вернулась' : 'связь пропала'); }
      for (const [what, data] of stepMatch(m, dt, runs, L)) {
        if (what === 'gate') { gates++; must(m.now >= RULES.warm && m.now <= RULES.warmMax + dt, 'ворота вовремя', m); }
        if (what === 'tail') tails++; if (what === 'show') shown++; if (what === 'end') ends++;
        if (what === 'finish') { const s = m.seats[data.seat]; must(s.time >= lastTime - 1e-9, 'финишируют по порядку', m); lastTime = s.time; must(data.place === m.done.indexOf(s.i) + 1, 'место на финише навсегда', m); }
      }
      must(new Set(m.order).size === 8 && m.done.every((i, k) => m.order[k] === i), 'места без дыр и повторов', m);
      const men = people(m); must(new Set(men.map(s => s.id)).size === men.length, 'один человек, один кубик', m);
      const l = leader(m, runs); must(!l || l.time === null && awake(m, l), 'камера смотрит на живого', m);
    }
    must(m.over && ends === 1 && shown === 1 && gates === 1 && tails <= 1, `партия кончилась ровно один раз (${ends}, ${shown}, ${gates}, ${tails})`, m);
    must(m.now <= RULES.warmMax + RULES.limit + RULES.show + .2, `не дольше предела: ${m.now.toFixed(1)}`, m); longs.push(m.now); must(m.done.length > 0, 'хоть кто-то дошёл', m);
    const e = results(table(m, runs, L, id => names.get(id)), { record: rnd() < .5 ? rnd(40, 90) : null, fresh: rnd() < .2 });
    must([...e.title].length <= 40, `заголовок длинный: ${e.title}`); must([...e.text].length <= 90, `текст длинный (${[...e.text].length}): ${e.text}`); must(e.stats.length === 8, 'восемь строк'); must(!/undefined|NaN|null/.test(JSON.stringify(e)), `дыра в словах: ${JSON.stringify(e)}`);
    count(e.win ? 'победил человек' : 'победил бот');
  }
  longs.sort((a, b) => a - b); const q = p => longs[Math.floor((longs.length - 1) * p)].toFixed(0);
  say(!wrong, `${MANY} случайных партий сошлись. От start до итогов: половина ${q(.5)} с, 95% ${q(.95)} с, самая долгая ${q(1)} с. Случилось: ${Object.entries(seen).map(([k, v]) => `${k} ${v}`).join(', ')}`);
}

/* ---------- настоящие партии: тот самый забег, в который играют ---------- */
{
  const { Race } = await import('../public/race.js');
  function real(ids, seed, hand = () => {}) { // hand(забег, секунд от ворот): что делают люди
    const log = [], g = new Race(ids, { random: () => (seed = seed * 16807 % 2147483647) / 2147483647, say: (what, o, v) => log.push({ what, t: clock(g.m), o, v }) });
    while (!g.m.over && g.m.now < 200) { hand(g, clock(g.m)); g.step(DT, 16 / 9); }
    const one = ['gate', 'show', 'end'].every(w => log.filter(e => e.what === w).length === 1), rows = table(g.m, g.runs, g.course.finish.z, id => NAME[id] ?? id);
    return { g, log, fine: g.m.over && one && rows.length === 8 && !/undefined|NaN/.test(JSON.stringify(results(rows))), first: log.find(e => e.what === 'finish')?.t ?? null };
  }
  const run = (g, id, x = 0) => g.hear(id, { v: [x, 1], n: Math.floor(g.m.now / .8), b: 1, t: 1 }), sec = all => all.map(v => v === null ? 'никто' : v.toFixed(0)).join(', ');
  const idle = [1, 2].map(n => real(['a'], n)); say(idle.every(r => r.fine && place(r.g.m, r.g.seat('a')) === 8), `телефон не трогают: партия кончается сама через ${sec(idle.map(r => r.g.m.now))} с, человек последний`);
  const blind = [3, 4, 5].map(n => real(['a'], n, g => run(g, 'a', Math.sin(g.m.now) * .4))); say(blind.every(r => r.fine), `бежит вслепую и прыгает каждые 0,8 с: партия ${sec(blind.map(r => r.g.m.now))} с, место ${blind.map(r => place(r.g.m, r.g.seat('a'))).join(', ')}, первым приходят через ${sec(blind.map(r => r.first))} с`);
  // У второго на 12-й секунде на восемь секунд пропал телефон: первый бежит как бежал, второго подбирает стаканчик, потом он бежит дальше
  let gone = null, back = null; const lost = real(['a', 'b'], 7, (g, t) => {
    const s = g.seat('b'), off = t > 12 && t < 20, o = g.heroes[s.i], far = () => g.heroes[g.seat('a').i].z - (o.held ? o.wasZ ?? o.z : o.z); s.online = !off; run(g, 'a', Math.sin(g.m.now) * .4); if (!off) run(g, 'b', Math.sin(g.m.now + 1) * .4);
    if (t > 19.9 && gone === null) gone = { held: o.held, z: g.heroes[g.seat('a').i].z }; if (t > 23 && back === null) back = { held: o.held, far: Math.abs(far()) };
  });
  say(lost.fine && gone.held && !back.held && back.far < 25 && gone.z > 70, `телефон пропал на восемь секунд: первый за это время убежал на ${gone.z.toFixed(0)}-й метр, второй ждал в стаканчике и через три секунды после возвращения бежит в ${back.far.toFixed(0)} м от него`);
  // Второй ушёл на 15-й секунде, третий вошёл на 25-й
  let left = null, came = null; const swap = real(['a', 'b'], 6, (g, t) => {
    run(g, 'a', Math.sin(g.m.now) * .4); if (!left) run(g, 'b', -Math.sin(g.m.now) * .4);
    if (t > 15 && !left) { const o = g.heroes[g.seat('b').i]; left = { o, z: o.z, t }; g.leave('b'); } if (left && t > 25 && left.then === undefined) left.then = left.o.z;
    if (t > 25 && !came) { const z = g.heroes.map(o => o.z), s = g.join('c'); came = s && { s, gap: Math.abs(z[s.i] - g.heroes[g.seat('a').i].z), jump: Math.abs(g.heroes[s.i].z - z[s.i]), man: g.heroes[s.i].man, near: Math.min(...g.m.seats.filter(q => q.id === null && q.time === null || q === s).map(q => Math.abs(z[q.i] - g.heroes[g.seat('a').i].z))) }; } if (came) run(g, 'c');
  });
  say(swap.fine && !left.o.man && left.then - left.z > 10, `ушёл посреди забега: его кубик бежит дальше, за десять секунд ещё ${(left.then - left.z).toFixed(0)} м`);
  say(came?.man && came.jump === 0 && came.gap <= came.near + .01, `вошёл посреди забега: взял кубик в ${came?.gap.toFixed(1)} м от первого человека, ближе свободного не было, и кубик с места не прыгнул`);
}

console.log(bad ? `\nНЕ ТАК: ${bad}` : '\nВсё верно'); process.exitCode = bad ? 1 : 0;
