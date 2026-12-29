// Дневник на настоящем теле: нарочно падаем по-разному и смотрим, что он об этом написал. node Games/kubarem/tools/diary.test.mjs [--otchet]
import { FEEL, box, makeHero, makeWorld, press, step } from '../public/sim.js';
import { Diary, HELP, trail } from '../public/diary.js'; import { report } from './dnevnik.mjs'; import { race } from './chelovek.mjs';

const DT = 1 / 60; let bad = 0, r0 = false, r1 = false; const is = (ok, text) => { if (!ok) bad++; console.log(`${ok ? 'Верно ' : 'НЕ ТАК'}  ${text}`); };
const storage = (mem = {}) => ({ mem, sets: 0, get(k, d = null) { return k in mem ? structuredClone(mem[k]) : d; }, set(k, v) { this.sets++; mem[k] = JSON.parse(JSON.stringify(v)); } });
// Площадка, яма gap метров, площадка. act(o, t): где палец и когда жать
function one(gap, act, { more = [], secs = 4, x = 0, wide = 6.5 } = {}) {
  const course = { bodies: [box(0, 0, -5, wide * 2, 30), box(0, 0, 10 + gap + 15, wide * 2, 30), ...more], marks: [{ z: 0, y: 0, x0: -4, x1: 4, place: 0 }, { z: 10 + gap + 2, y: 0, x0: -4, x1: 4, place: 0 }] };
  const gate = Object.assign(box(0, 3, -30, 13, .3, { h: 3 }), { role: 'gate', gone: true }); course.bodies.push(gate);
  const s = storage(), d = new Diary(s), w = makeWorld(course, (e, o, v) => d.say(e, o, v)), o = makeHero(x, 0, 3, { seat: 0, man: true }), k = { x: 0, up: 0 }; let t = 0;
  d.step(DT, w, [o], [k]);
  while (t < secs) { act(o, t, k, () => { press(o); d.say('press', o); }); o.ix = k.x; o.iz = k.up; step(w, [o], DT); d.step(DT, w, [o], [k]); t += DT; }
  d.close({}); return { man: s.mem.dnevnik1.men[0], ev: s.mem.dnevnik1.men[0].ev, o, mem: s.mem };
}
const at = (z, then) => { let done = false; return (o, t, k, tap) => { k.up = 1; if (!done && o.z >= z) { done = true; tap(); } then?.(o, t, k, tap); }; }, near = (a, b, e = .05) => Math.abs(a - b) <= e, show = e => JSON.stringify(e);
const first = (r, kind) => r.ev.find(e => e[0] === kind) ?? [];

/* ---------- прыжок у ямы ---------- */
{ const r = one(3, at(9.3)), e = first(r, 'j'); is(near(e[4], .13) && near(e[5], 3, .15) && e[6] === 1 && !e[7], `прыгнул за 0,13 с до края ямы 3 м и перелетел сам: ${show(e)}`); is(r.man.taps === 1 && r.man.jumps === 1 && r.man.falls === 0 && !Object.values(r.man.lost).some(Boolean), '  одно касание, один прыжок, ничего впустую'); }
{ const r = one(3, at(10.9)), e = first(r, 'j'); is(e[4] < -.02 && e[6] === 1 && e[7] & HELP.late, `сошёл с края и сразу нажал: спас запас ${FEEL.late} с: ${show(e)}`); }
{ const r = one(3, at(11.8)), e = first(r, 'j'); is(e[4] < -FEEL.late && e[7] & HELP.lift, `нажал ещё позже: спасло второе касание, и видно, что поздно: ${show(e)}`); }
{ const r = one(5, (o, t, k, tap) => { k.up = 1; if (o.y < -2 && !r0) { r0 = true; tap(); } }), e = first(r, 'x'); is(e[4] === 'late' && e[5] > .3, `нажал уже в яме: «поздно», ${show(e)}`); }
{ const r = one(3, (o, t, k) => { k.up = 1; }), e = first(r, 'x'); is(e[4] === 'none', `пробежал прямо в яму, не нажав: ${show(e)}`); }
{ const r = one(3, at(5.6)), e = first(r, 'x'), j = first(r, 'j'); is(j[6] === 3 && e[4] === 'soon' && e[5] > .6, `прыгнул за 4,4 м до края, сел на самом краю и сбежал в яму: ${show(j)} ${show(e)}`); }
{ const r = one(5, at(7.4), { secs: 2 }), e = first(r, 'x'); is(e[4] === 'short' && e[5] > 0 && e[6] > .3, `прыгнул рано через яму 5 м: не долетел, ${show(e)}`); }
{ const r = one(3, (o, t, k, tap) => { k.x = 1; k.up = 0; if (o.x > 2.4 && !r1) { r1 = true; tap(); } }, { wide: 3, secs: 2 }), e = first(r, 'x'); is(e[4] === 'side', `спрыгнул вбок с площадки: ${show(e)}`); }
{ let n = 0; const r = one(30, (o, t, k, tap) => { k.up = .6; if (n === 0 && t > .2) { n = 1; tap(); } if (n === 1 && o.leapt && !o.spare && o.vy < 0 && o.eta < .1) { n = 2; tap(); } if (n === 1 && t > .5 && o.spare) tap(); }, { secs: 1.6 }); is(r.man.jumps === 2 && r.man.lifts === 1, `прыжок, второе касание в воздухе и раннее касание перед землёй: прыжков ${r.man.jumps}, вторых ${r.man.lifts}`); }
{ let n = 0; const r = one(30, (o, t, k, tap) => { k.up = .5; if (n < 5 && t > .2 + n * .04) { n++; tap(); } }, { secs: 1.5 }); is(r.man.taps === 5 && r.man.lost.air >= 2, `пять касаний подряд: лишние записаны впустую: ${show(r.man.lost)}`); }
/* ---------- сбили, упёрся, стоял ---------- */
{ const arm = Object.assign(box(-6, .65, 7, 1, 1.2, { h: .6, hit: true, move: (t, p) => { p.x = -6 + t * 7; } }), { role: 'arm', place: 3 }); const r = one(3, (o, t, k) => { k.up = t < .57 ? 1 : 0; }, { more: [arm], secs: 3 }), e = first(r, 'k'); is(r.man.hits === 1 && e[4] === 'arm' && e[5] === 3, `сбила стрелка: ${show(e)}`); }
{ const wall = box(0, 3, 6, 13, 1, { h: 3 }), r = one(3, (o, t, k) => { k.up = t < 2 ? 1 : 0; }, { more: [wall], secs: 3 }), e = first(r, 's'); is(e[4] > 1 && e[5] === 'wall', `давил в стену: ${show(e)}`); is(near(r.man.stand, 1, .2), `  и секунду стоял без пальца: ${r.man.stand}`); }
{ const r = one(3, (o, t, k) => { k.up = .5; k.x = o.z > 9.8 ? .87 : 0; if (o.z > 9.8) k.up = .3; }, { secs: 1.7 }); is(!r.man.falls && !r.ev.length, 'пробежал вдоль края наискось: не упал, писать не о чем'); }
/* ---------- придуманные люди в настоящем забеге: сходится ли счёт, объём, память ---------- */
{
  const mem = {}, big = [], odd = []; let last, fell = 0;
  for (let n = 1; n <= 10; n++) {
    const who = n === 3 ? ['first', 'first', 'first', 'first'] : ['first', 'usual', 'used'].slice(0, n % 3 + 1), d = new Diary(storage(mem)), fell0 = []; let on = false; // fell0: сколько раз упал до финиша, дальше дневник молчит
    const res = await race({ who, seed: n, watch(t, g) { if (!on) { on = true; const say = g.say; g.world.say = g.say = (e, o, v) => { if (e === 'finish') fell0[o.seat] = o.falls; if (o?.man) d.say(e, o, v); say(e, o, v); }; } d.step(DT, g.world, g.heroes, g.sticks); } });
    if (n === 3) { const w = makeWorld({ bodies: [], marks: [] }); for (const f of d.all) f.done = null; for (let t = d.t; t < 170; t += DT) d.step(DT, w, [0, 1, 2, 3].map(i => makeHero(i, 0, t, { seat: i, man: true })), [0, 1, 2, 3].map(() => ({ x: .6, up: .7 }))); } // самая длинная партия: доводим до предела
    d.close({ time: res.time, places: res.men.map(q => q.place) }); last = mem[`dnevnik${n % 8}`]; big.push(JSON.stringify(last).length);
    res.men.forEach((q, i) => { const f = last.men[i], falls = fell0[f.seat] ?? q.falls; fell += falls; if (falls !== f.falls || Math.abs(q.presses - f.taps) > 3) odd.push(`партия ${n}, человек ${i + 1}: падений ${falls} и ${f.falls}, касаний ${q.presses} и ${f.taps}`); });
  }
  is(!odd.length, `падения и касания сошлись с тем, что было на самом деле, падений ${fell}${odd.map(q => `. ${q}`).join('')}`);
  const keys = Object.keys(mem).filter(k => /^dnevnik\d/.test(k)); is(Math.max(...big) <= 20000, `самая большая запись ${Math.max(...big)} байт (четверо, 170 секунд), обычная ${big.at(-1)}, все вместе ${JSON.stringify(mem).length}`);
  is(keys.length === 8 && mem.dnevnik === 10, `после десяти партий лежат последние ${keys.length}: ${keys.map(k => mem[k].n).sort((a, b) => a - b).join(', ')}`);
  is(!/name|Лера/.test(JSON.stringify(mem)), 'имён в записи нет'); const way = trail(last.men[0].way, last.step); is(way.length > 50 && way.every(p => p.x >= -9.1 && p.x <= 9.1 && p.z > -30 && p.state >= 0 && p.state < 6), `след читается обратно: ${way.length} точек, последняя z ${way.at(-1).z.toFixed(1)}`);
  const text = report(mem); is(text.length > 30 && !/undefined|NaN|null|\?/.test(text.join(' ')), `разбор написан, строк ${text.length}`); if (process.argv[2] === '--otchet') console.log(text.join('\n'));
}
{ const s = storage(), d = new Diary(s), w = makeWorld({ bodies: [box(0, 0, 0, 20, 90)], marks: [{ z: 0, y: 0, x0: 0, x1: 0 }] }), o = makeHero(0, 0, 0, { man: true }); for (let i = 0; i < 600; i++) d.step(DT, w, [o], [{ x: 0, up: 0 }]); d.close(); is(!s.sets, 'никто ничего не трогал: старые партии не затираем'); for (let i = 0; i < 240; i++) { d.step(DT, w, [o], [{ x: 0, up: 1 }]); } is(s.sets > 0, 'побежал: через три секунды запись уже на диске, хотя партия не кончилась'); }
console.log(bad ? `\nНЕ ТАК: ${bad}` : '\nВсё верно'); process.exitCode = bad ? 1 : 0;
