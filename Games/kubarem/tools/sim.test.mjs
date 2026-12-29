// Проверка тела: node Games/kubarem/tools/sim.test.mjs   Печатает, что верно и что нет. Меньше минуты
import { FEEL, R, ball, box, disc, hold, makeHero, makeWorld, press, put, step } from '../public/sim.js';
import { makeCourse } from '../public/course.js';

let bad = 0; const ok = (name, yes, more = '') => { if (!yes) bad++; console.log(`${yes ? 'верно' : 'НЕТ  '}  ${name}${more ? `: ${more}` : ''}`); };
const dice = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const HOME = [{ z: -9, y: 0, x0: -2, x1: 2 }], road = (z0, z1, y = 0, w = 6) => box(0, y, (z0 + z1) / 2, w, z1 - z0);
// Один герой, сколько-то секунд. plan(o, w, t) двигает палец. Возвращает события по порядку
function play(bodies, plan, { secs = 3, fps = 60, from = [0, 0, -9], marks = HOME, more } = {}) {
  const log = [], w = makeWorld({ bodies, marks }, (what, o, v) => log.push({ what, v, t: w.t, x: o.x, y: o.y, z: o.z })), o = makeHero(...from, more); let top = -9;
  for (let i = 0; i < secs * fps; i++) { plan(o, w, i / fps, log); step(w, [o], 1 / fps); top = Math.max(top, o.y); } return { o, w, log, top, has: what => log.filter(e => e.what === what) };
}
const go = o => { o.iz = 1; }, at = z => o => { o.iz = 1; if (o.z >= z && !o.was) { o.was = true; press(o); } };

/* ---------- прыжок ---------- */
{ const all = [20, 30, 60, 120, 144].map(fps => { const q = play([road(-20, 60)], at(0), { fps }), a = q.has('jump')[0], b = q.has('land')[0]; return { fps, top: q.top, len: b.z - a.z }; }), near = k => { const v = all.map(q => q[k]); return Math.max(...v) / Math.min(...v) - 1; };
  ok('прыжок одинаков при 20, 30, 60, 120 и 144 кадрах', near('top') < .02 && near('len') < .02, all.map(q => `${q.fps}: ${q.top.toFixed(2)} и ${q.len.toFixed(2)} м`).join(', ')); }
{ const far = [1.6, 1.8, 2.4, 3, 3.5, 4].map(gap => play([road(-14, 0), road(gap, gap + 14)], go).has('fall').length); ok('кто не прыгал, падает в яму от 1,6 м', far.every(n => n > 0), far.join(' ')); }
{ const win = [1.8, 2.4, 3, 3.5, 4].map(gap => { const yes = []; for (let z = -4; z < 2.6; z += .05) if (!play([road(-14, 0), road(gap, gap + 14)], at(z), { secs: 2.6 }).has('fall').length) yes.push(z); return { gap, ms: (yes.at(-1) - yes[0]) / FEEL.run * 1000, late: yes.at(-1) / FEEL.run * 1000 }; });
  ok('окно для касания у ямы 3 м шире полусекунды', win[2].ms > 500, win.map(q => `${q.gap} м ${q.ms.toFixed(0)} мс, из них после края ${q.late.toFixed(0)}`).join('; ')); }
{ const q = play([road(-14, 0), road(0, 14, .8)], go), q2 = play([road(-14, 0), road(0, 14, 1.2)], go), q3 = play([road(-14, 0), road(0, 14, 1.2)], at(-1)); ok('на ступень 0,8 м залезает с земли, на 1,2 м только с прыжка', q.o.z > 3 && q2.o.z < 0 && q3.o.z > 3); }

{ const plain = play([road(-20, 90)], go, { secs: 6 }).o.z, mash = play([road(-20, 90)], (o, w, t) => { o.iz = 1; if (Math.round(t * 60) % 13 === 0) press(o); }, { secs: 6 }).o.z; ok('долбить прыжок медленнее, чем бежать, хотя бы на 15%', (mash + 9) / (plain + 9) < .85, `${((1 - (mash + 9) / (plain + 9)) * 100).toFixed(0)}%`); }
{ const far = wait => { let a = 0, end = 0, n = 0; play([road(-20, 90)], (o, w, t) => { o.iz = 1; const i = Math.round(t * 60); if (i === 60) { a = o.z; press(o); } if (wait && i === 60 + wait) press(o); if (i > 64 && o.on && !n++) end = o.z; }, { secs: 3 }); return end - a; }, one = far(0), two = [3, 6, 9, 12, 18, 24, 30].map(far); ok('двойной тап со страху не короче одного', two.every(d => d > one - .05), `один ${one.toFixed(2)} м, второй через 0,05…0,5 с: ${two.map(d => d.toFixed(2)).join(' ')}`);
  const q = play([road(-20, 90)], (o, w, t) => { o.iz = 1; if (Math.round(t * 60) % 15 === 0) press(o); }, { secs: 8 }); ok('второе касание не лечит усталость: кто долбит четыре раза в секунду, хотя бы на 25% медленнее бега', (q.o.z + 9) / 56 < .75, `${((1 - (q.o.z + 9) / 56) * 100).toFixed(0)}%`); }
{ const q = play([road(-20, 90)], (o, w, t) => { o.iz = 1; if (Math.round(t * 60) % 48 === 0) press(o); }, { secs: 8 }), up = q.has('jump'), dn = q.has('land'), len = dn.map((e, i) => e.z - up[i].z), slow = 1 - (q.o.z + 9) / 56; ok('первые три прыжка подряд одинаковы, а кто скачет не глядя, выдыхается, пока не отдохнёт', q.o.tired && Math.max(...len.slice(0, 3)) - Math.min(...len.slice(0, 3)) < .1 && len[5] < len[0] * .85 && slow > .15, `${len.slice(0, 6).map(v => v.toFixed(1)).join(' ')} м, медленнее бега на ${(slow * 100).toFixed(0)}%`); }

/* ---------- край, возвращение ---------- */
{ const side = a => { const q = play([box(0, 0, 0, 5, 60)], o => { o.ix = Math.sin(a); o.iz = Math.cos(a); }, { from: [1.5, 0, -25], secs: 5 }); return q.has('fall').length; }; const D = Math.PI / 180;
  ok('вдоль края бежит и не падает, поперёк края падает', !side(20 * D) && !side(45 * D) && side(80 * D) > 0, `наружу на 20° и 45° держит, на 80° ${side(80 * D)} раз упал`); }
{ const back = [4, 3, 2].map(d => { const q = play([road(-14, 0), road(3, 17)], go, { marks: [{ z: -d, y: 0, x0: -2, x1: 2 }], from: [0, 0, -5], secs: 6 }), f = q.has('back')[0], g = q.has('fall')[1]; return g.t - f.t; }); ok('вернулся, а палец всё жмёт вперёд: не падает, пока не прошла fresh', back.every(t => t > FEEL.fresh), back.map(t => t.toFixed(2)).join(' ')); }
{ const q = play([road(-14, 0), road(3, 90)], go, { marks: [{ z: -5, y: 0, x0: -2, x1: 2 }, { z: 4, y: 0, x0: -2, x1: 2 }], secs: 12 }); ok('третий раз подряд упал с одной отметки: дальше со следующей', q.o.falls === 3 && q.has('back')[1].z === -5 && q.has('back')[2].z === 4 && q.o.mark === 1); }
{ const q = play([road(-14, 14)], (o, w, t) => { const i = Math.round(t * 60); if (i === 30) hold(o); if (i === 60) put(w, o, { x: 1, y: 0, z: 5 }); }, { secs: 1.5 }); ok('стаканчик забрал и высыпал: стоит на ногах', !q.o.held && q.o.on && q.o.z === 5 && q.o.safe > 0); }

{ const early = p => { FEEL.perch = p; const q = play([road(-20, 0), road(3, 17)], (o, w, t, log) => { at(-5.4)(o); const l = log.find(e => e.what === 'land'); if (l && w.t - l.t > .45 && !o.b) { o.b = true; press(o); } }, { from: [0, 0, -12] }); return q.has('fall').length; }, keep = FEEL.perch, off = early(0), on = early(keep); ok('поторопился и сел у самой ямы: край держит, пока не нажмёт ещё раз', on === 0 && off > 0, `через 0,45 с после посадки: с помощью падений ${on}, без неё ${off}`); }
{ const D = Math.PI / 180, fly = (a, man) => play([road(-20, 0), road(3, 60)], o => { o.ix = Math.sin(a * D); o.iz = Math.cos(a * D); if (o.z >= -.4 && !o.was) { o.was = true; press(o); } }, { from: [1.5, 0, -12], secs: 3.6, more: { man } }).has('fall').length, yes = [15, 30, 45].map(a => fly(a, true)), no = [15, 30, 45].map(a => fly(a, false)); ok('прыгнул с угла дороги, а палец лежит криво на 15°, 30° и 45°: летит на дорогу', !yes.some(Boolean) && no[2] > 0, `падений с помощью ${yes.join(' ')}, без неё ${no.join(' ')}`); }
{ const over = x => play([box(0, 0, -10, 14, 20), box(4.7, 0, 5, 2.6, 10), box(0, 0, 20, 14, 20)], go, { from: [x, 0, -9], secs: 3 }), q = over(2.4), far = over(-3); ok('бежал на мостик и промахнулся на метр: край сводит на него', !q.has('fall').length && q.o.z > 9 && far.has('fall').length > 0); }

/* ---------- карты, стрелка, блошка ---------- */
{ const card = c => box(0, 2.8, 0, 6, .24, { h: 2.8, card: c }), a = play([road(-14, 14), card('loose')], go), b = play([road(-14, 14), card('firm')], (o, w, t, log) => { o.iz = log.some(e => e.what === 'wall') ? 0 : 1; }), c = play([road(-14, 14), card('firm')], (o, w, t) => { o.iz = 1; if (Math.round(t * 60) % 20 === 0) press(o); }, { secs: 9 }), d = play([road(-14, 14), card('firm')], go, { secs: 9 }); const hit = b.has('wall')[0]?.z, far = hit - b.o.z;
  ok('лёгкая карта падает и пропускает', a.has('card').length === 1 && a.o.z > 3 && a.w.bodies[1].gone); ok('тяжёлая отбрасывает на полметра без кувырка', far > .3 && far < 1.1 && !b.has('knock').length, `${far.toFixed(2)} м`); ok('через карту не перелезть, но с четвёртого удара в прыжке она поддаётся', c.has('wall').length >= 4 && c.has('wall').length < 7 && c.has('card').length === 1 && c.log.some(e => e.z > .5) && d.o.z < 0 && !d.has('card').length, `ударов ${c.has('wall').length}, а без прыжка ${d.has('wall').length} и стоит`); }
{ const arm = () => box(0, .65, 0, 11.8, .5, { h: .5, hit: true, role: 'arm', move: (t, p) => { p.a = 1.25 * t; } }), all = []; for (const x of [1.5, 3, 4.5, 5.5]) { let end = null; const q = play([box(0, 0, 0, 40, 40), arm()], (o, w, t, log) => { if (!end && o.roll <= 0 && log.some(e => e.what === 'knock')) end = { x: o.x, z: o.z }; }, { from: [x, 0, 2], secs: 6 }), k = q.has('knock')[0]; all.push(k ? Math.hypot(end.x - k.x, end.z - k.z) : 0); }
  ok('стрелка сбивает и бросает на 1,5–4 м', all.every(v => v > 1.5 && v < 4), all.map(v => v.toFixed(1)).join(' ')); const jump = play([box(0, 0, 0, 40, 40), arm()], (o, w) => { const a = Math.atan2(2, 3), left = ((a - 1.25 * w.t) % Math.PI + Math.PI) % Math.PI / 1.25; if (left < .3 && o.on && o.ago > 1) press(o); }, { from: [3, 0, 2], secs: 9 }); ok('стрелку можно перепрыгнуть', !jump.has('knock').length, `${jump.has('jump').length} прыжка`); }
{ const bar = () => box(0, .65, -9.5, 6, .5, { h: .5, hit: true, move: (t, p) => { p.z = -9.5 + 4 * t; } }), away = play([road(-14, 60), bar()], go, { from: [0, 0, -8.97], more: { vz: 7 } }), still = play([road(-14, 60), bar()], () => {}, { from: [0, 0, -8.6] }); ok('убегает от преграды быстрее неё: не сбивает, стоит: сбивает', !away.has('knock').length && still.has('knock').length > 0); }
{ const high = () => box(0, 1.9, 6, 6, .5, { h: .6, hit: true, move: (t, p) => { p.z = 6 - 3 * t; } }), run = play([road(-14, 60), high()], go), hop = play([road(-14, 60), high()], at(-.8)); ok('под высокой преградой (от 1,3 до 1,9 м) пробегает, а прыгнувшего она сбивает', !run.has('knock').length && hop.has('knock').length > 0); }

/* ---------- полчаса случайного пальца на настоящей трассе ---------- */
const spent = [], report = []; let steps = 0, time = 0;
for (let game = 0; game < 6; game++) {
  const r = dice(100 + game), course = makeCourse(r), events = {}, w = makeWorld(course, (what, o) => { events[what] = (events[what] ?? 0) + 1; }); course.gate.gone = game > 0;
  const heroes = course.start.map((s, i) => makeHero(s.x, s.y, s.z, { seat: i, man: i < 4, wild: r() })), still = heroes.map(o => ({ x: o.x, z: o.z, t: 0, turns: 0 })), nan = [], through = [], stuck = [], done = [];
  for (let i = 0; i < 300 * 60; i++) {
    for (const o of heroes) {
      if (!(o.next > w.t)) { o.next = w.t + .2 + r() * 1.2; const a = (r() - .5) * (r() < .25 ? 6.28 : 1.6), f = r() < .06 ? 0 : .5 + r() * .5; o.ix = Math.sin(a) * f; o.iz = Math.cos(a) * f; if (f) still[o.seat].turns++; }
      if (r() < .02 + .03 * o.wild) press(o); o.was = { x: o.x, y: o.y, z: o.z, out: o.out, on: o.on };
    }
    const t0 = performance.now(); step(w, heroes, 1 / 60); time += performance.now() - t0; steps++;
    for (const o of heroes) {
      if (![o.x, o.y, o.z, o.vx, o.vy, o.vz, o.cx, o.cz, o.mx, o.mz, o.eta, o.lx, o.ly, o.lz, o.level].every(Number.isFinite)) nan.push(o.seat);
      const p = o.was; if (!(p.out > 0) && !(o.out > 0) && o.safe < .95) for (const b of course.bodies) { if (b.hit || b.thin || b.gone || b.k || p.y < b.y - .001 || o.y > b.y - .03) continue; const dx = o.x - b.x, dz = o.z - b.z, c = Math.cos(b.a), s = Math.sin(b.a); if (b.r ? Math.hypot(dx, dz) < b.r - .05 : Math.abs(dx * c + dz * s) < b.hx - .05 && Math.abs(dz * c - dx * s) < b.hz - .05) through.push(`${b.id} z ${o.z.toFixed(1)}`); }
      const q = still[o.seat]; if (Math.hypot(o.x - q.x, o.z - q.z) > .6) Object.assign(q, { x: o.x, z: o.z, t: w.t, turns: 0 }); else if (w.t - q.t > 15 && q.turns > 8) { stuck.push(`${o.on?.id} x ${o.x.toFixed(1)} y ${o.y.toFixed(1)} z ${o.z.toFixed(1)}`); Object.assign(q, { t: w.t, turns: 0 }); }
      if (o.z > course.finish.z && o.on) { done.push(w.t); o.mark = o.same = 0; const s = course.start[o.seat]; put(w, o, { ...s, z: s.z + 18 }); }
    }
  } report.push({ nan, through, stuck, done, events });
}
const sum = k => report.reduce((s, q) => s + q[k].length, 0), list = k => [...new Set(report.flatMap(q => q[k]))].slice(0, 4).join(', ');
ok('полчаса случайного пальца, восемь героев: ни одного NaN', !sum('nan')); ok('никто не провалился сквозь пол', !sum('through'), list('through')); ok('никто не застрял навсегда', !sum('stuck'), list('stuck'));
ok('даже случайный палец доходит до финиша', report.slice(1).every(q => q.done.length > 3), `${report.slice(1).map(q => q.done.length).join(' ')} раз за 5 минут`);
const all = {}; for (const q of report) for (const [k, n] of Object.entries(q.events)) all[k] = (all[k] ?? 0) + n; ok('все события случились', ['jump', 'lift', 'land', 'off', 'climb', 'knock', 'bump', 'fall', 'back', 'card', 'wall', 'spring'].every(k => all[k]), Object.entries(all).map(([k, n]) => `${k} ${n}`).join(', '));
ok('шаг дешевле 0,4 мс', time / steps < .4, `${(time / steps).toFixed(3)} мс на восьмерых и всю трассу`);
console.log(bad ? `\nНе сошлось: ${bad}` : '\nВсё сошлось'); process.exit(bad ? 1 : 0);
