// Приёмка: придуманные люди (chelovek.mjs) играют в настоящую игру, а здесь лист: что должно быть, чтобы vova не сказал «неудобно».
//   node Games/kubarem/tools/priemka.mjs           быстрый лист, около минуты
//   node Games/kubarem/tools/priemka.mjs --long    ещё и по телевизорам, привычкам пальца, частоте кадров, минут пять
import os from 'node:os'; import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Fingers, ODD, PEOPLE, dice, race } from './chelovek.mjs'; import { FEEL, box, makeHero, makeWorld, step } from '../public/sim.js'; import { Camera } from '../public/camera.js';
if (os.getPriority() < 15) os.setPriority(15); // на этом же компьютере могут играть
if (!isMainThread) { for (const job of workerData) parentPort.postMessage({ job, res: await one(job) }); process.exit(0); }

async function one(job) { const { log, over, ...r } = await race(job); return r; }
// Забеги считаем в два ядра: компьютер общий
function play(jobs) {
  const n = Math.min(jobs.length, 2), parts = Array.from({ length: n }, (_, i) => jobs.filter((_, k) => k % n === i)), out = [];
  return Promise.all(parts.map(p => new Promise((ok, no) => { const w = new Worker(import.meta.filename, { workerData: p }); w.on('message', m => out.push(m)); w.on('error', no); w.on('exit', ok); }))).then(() => out.sort((a, b) => a.job.seed - b.job.seed));
}
const q = (l, p) => { const s = [...l].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : NaN; }, mean = l => l.reduce((s, v) => s + v, 0) / (l.length || 1), n1 = v => Number.isFinite(v) ? v.toFixed(1).replace('.', ',') : '–', n2 = v => Number.isFinite(v) ? v.toFixed(2).replace('.', ',') : '–', pc = v => `${n1(v * 100)}%`;
const D = Math.PI / 180, bend = a => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- лист ---------- */
const list = [], bad = []; let no = 0;
function item(what, ok, got, want, fix = '') { no++; list.push(`${ok ? ' да ' : ' НЕТ'} ${String(no).padStart(2)}. ${what}: ${got} (надо ${want})`); if (!ok) bad.push(`${what}: ${got}, надо ${want}${fix ? `. ${fix}` : ''}`); }

/* ---------- рука: пол без края, один палец ---------- */
function hand(who, wheel, plan, n = 60) {
  const out = []; for (let i = 0; i < n; i++) {
    const r = dice(9000 + i * 17), w = makeWorld({ bodies: [box(0, 0, 0, 900, 900)], marks: [{ z: 0, y: 0, x0: -5, x1: 5 }] }), o = makeHero(0, 0, 0), f = new Fingers(r, PEOPLE[who], wheel), mail = [], got = {}; let heard = 0; const st = { t: 0, o, f, r, got };
    for (let k = 0; k < 240; k++) { st.t = k / 60; plan(st); for (const m of f.move(st.t, 1 / 60)) { heard = Math.max(heard, m.t + r.in(.015, .04)); mail.push({ at: heard, v: m.data.v }); } while (mail[0]?.at <= st.t + 1 / 60) [o.ix, o.iz] = mail.shift().v; step(w, [o], 1 / 60); st.v = Math.hypot(o.vx, o.vz); st.a = st.v > .5 ? Math.atan2(o.vx, o.vz) : null; plan.after?.(st); }
    out.push(got);
  } return out;
}
const go = Object.assign(s => { if (!s.k) { s.k = 1; s.f.aim(0, .2); } }, { after(s) { if (s.f.on) s.got.at ??= s.t; if (s.v > FEEL.run * .9) s.got.full ??= s.t + 1 / 60; } });
const back = Object.assign(s => { if (!s.k) { s.k = 1; s.f.aim(0, .1); } if (s.k === 1 && s.t > 1.5) { s.k = 2; s.at = s.t; s.f.aim(180 * D, s.t, 0); } }, { after(s) { if (s.k === 2 && s.v > 4.5 && Math.abs(bend(s.a - 180 * D)) < 35 * D) s.got.ms ??= s.t + 1 / 60 - s.at; } });
const knock = Object.assign(s => { if (!s.k) { s.k = 1; s.f.aim(0, .1); } if (s.k === 1 && s.t > 1.5) { s.k = 2; s.was = s.a; s.f.tap(s.t); } }, { after(s) { if (s.k === 2 && s.t < 1.85) s.got.off = Math.max(s.got.off ?? 0, Math.abs(bend(s.a - s.was)) / D); } });
const kinds = Object.keys(PEOPLE), three = l => l.map(k => n1(k)).join(', '), said = t => t < 900 ? `${n1(t)} с` : 'не дошёл';
async function hands() {
  // Прыжок: от сообщения до отрыва. Телефон здесь не трогаем, сообщение кладём сами
  let sent = null, frames = null; await race({ who: ['none'], seed: 3, limit: 3, watch(t, g, [h]) { if (t > 1.5 && sent === null) { sent = t; h.mail.push({ at: t, data: { v: [0, 0], n: 1, b: 1, t: 1 } }); } else if (sent !== null && frames === null && !h.o.on) frames = Math.round((t - sent) * 60); } });
  const f = new Fingers(dice(5), PEOPLE.usual), was = f.hands.n; f.tap(.5); const told = f.move(.495, 1 / 60); item('Коснулся справа, кубик оторвался', f.hands.n === was + 1 && told.some(m => m.data.n === was + 1) && frames <= 1, `сообщение ушло сразу, прыжок через ${frames} кадр`, 'сразу и не больше 1 кадра');
  const late = kinds.flatMap(k => hand(k, false, go)).map(g => g.full ? g.full - g.at : 9); item('Палец лёг и повёл, бежит в полную силу', q(late, .5) <= .2 && q(late, .95) <= .3, `обычно ${n2(q(late, .5))} с, у медленных ${n2(q(late, .95))}`, 'до 0,20 и 0,30');
  const m = [false, true].flatMap(w => kinds.flatMap(k => hand(k, w, back).map(g => g.ms ?? 9))), hit = m.filter(v => v < 1).length / m.length; item('Развернул палец, бежит обратно', q(m, .5) <= .3 && hit >= .85, `обычно ${n2(q(m, .5))} с, с первого раза ${pc(hit)}`, 'до 0,30 с и от 85%');
  const off = kinds.flatMap(k => hand(k, false, knock).map(g => g.off ?? 0)); item('Правый палец стукнул, левый курс цел', q(off, .5) <= 10 && q(off, .95) <= 20, `сбило на ${n1(q(off, .5))}°, в худших 5% на ${n1(q(off, .95))}°`, 'до 10° и 20°');
}

/* ---------- камера ---------- */
// Насколько «вперёд» на экране наклонено там, где стоит сам герой
function eye() {
  const lean = x => { const c = new Camera({ from: -20, to: 400 }), p = [{ x, z: 10, floor: 0 }]; c.jump(p, 16 / 9); for (let i = 0; i < 180; i++) { p[0].z += FEEL.run / 60; c.step(1 / 60, p, 16 / 9); } const a = c.at(x, 0, p[0].z), b = c.at(x, 0, p[0].z + 1); return Math.abs(Math.atan2((b.x - a.x) * c.aspect, a.row - b.row)) / D; };
  item('«Вперёд» на экране всегда вверх', lean(0) < 1 && Math.max(lean(-6), lean(6)) <= 14, `посередине ${n1(lean(0))}°, у края дороги ${n1(Math.max(lean(-6), lean(6)))}°`, 'до 1° и 14°');
}

/* ---------- забеги ---------- */
const jobs = (who, n, more = {}) => Array.from({ length: n }, (_, i) => ({ who, seed: 1 + i, ...more })), long = process.argv.includes('--long');
const N = long ? 60 : 20, t0 = performance.now(), solo = {}, odd = Object.keys(ODD), four = ['used', 'usual', 'first', 'usual'];
await hands(); eye();
const runs = await play([...kinds.flatMap(k => jobs([k], N)), ...odd.flatMap(k => jobs([k], ({ none: 1, blind: 12 })[k] ?? 4)), ...jobs(['usual'], N, { wheel: true }), ...jobs(four, long ? 24 : 8)]);
for (const k of [...kinds, ...odd]) solo[k] = runs.filter(r => r.job.who.length === 1 && r.job.who[0] === k && r.job.wheel === undefined).map(r => r.res.men[0]);
const team = runs.filter(r => r.job.who.length === 4).map(r => r.res), pads = runs.filter(r => r.job.wheel).map(r => r.res.men[0]), human = kinds.flatMap(k => solo[k]), time = k => q(solo[k].map(o => o.time ?? 999), .5), fails = k => mean(solo[k].map(o => o.falls)), share = (l, f) => l.filter(f).length / (l.length || 1);
{
  const wrong = l => { const w = l.flatMap(o => o.went); return [share(w.filter(p => p.big), p => p.off > 35), share(w.filter(p => !p.big), p => p.off > 35)]; }, push = wrong(solo.usual.filter(o => !o.wheel)), pad = wrong(pads), ok = ([a, b]) => a <= .25 && b <= .1;
  item('Толкнул палец, бежит туда, куда хотел', ok(push) && ok(pad), `мимо больше чем на 35°: повороты ${pc(push[0])}, поправки ${pc(push[1])}; с привычкой к геймпаду ${pc(pad[0])} и ${pc(pad[1])}`, 'до 25% и 10%', 'gestures.js, разбор разворота');
  const b = human.flatMap(o => o.bend); item('Бежит туда, куда показывает палец', q(b, .5) <= 8 && q(b, .95) <= 25, `мимо на ${n1(q(b, .5))}°, в худших 5% на ${n1(q(b, .95))}°`, 'до 8° и 25°');
  const sum = f => human.reduce((s, o) => s + o[f], 0); item('Прыжок не съеден', sum('eaten') <= sum('asked') * .01 && sum('airLost') <= sum('asked') * .05, `с земли пропало ${sum('eaten')} из ${sum('asked')}, поторопился в воздухе и не прыгнул ${sum('airLost')} раз из ${sum('air')}`, 'до 1% и 5% от всех');
  const small = Math.min(...human.map(o => o.small)), dark = human.flatMap(o => o.blind), worst = Math.max(0, ...dark); item('Своего кубика видно', sum('seen') / sum('all') >= .99 && small >= .05 && worst <= .5, `${pc(sum('seen') / sum('all'))} времени, не мельче ${pc(small)} высоты экрана, но подряд пропадает до ${n2(worst)} с, дольше полсекунды ${dark.filter(v => v > .5).length} раз на ${sum('falls')} падений`, 'от 99%, 5%, не дольше 0,5 с', 'camera.js: после падения не успевает назад к метке. Помогало back: 25, hard: 100');
  const ahead = human.flatMap(o => o.ahead); item('Вперёд видно', q(ahead, .05) >= 1.8, `на ${n1(q(ahead, .5))} с бега, в худших 5% на ${n1(q(ahead, .05))}`, 'от 1,8 с');
  const done = share(solo.first, o => o.time !== null); item('Новичок доходит', done >= .95 && time('first') <= 95, `${pc(done)}, обычно за ${n1(time('first'))} с`, 'от 95%, до 95 с');
  item('Освоившийся быстрее', time('used') >= 40 && time('used') <= 70 && time('used') <= time('first') * .85, `впервые, обычный, освоился: ${three(kinds.map(time))} с`, '40–70 с и на 15% быстрее новичка');
  const loops = share(solo.first, o => o.fell.some((f, i) => i > 1 && [1, 2].every(k => Math.abs(o.fell[i - k].z - f.z) < 4 && f.t - o.fell[i - 2].t < 20))); item('Падений за забег', fails('first') <= 6 && fails('usual') <= 3 && fails('used') <= 1.5 && loops <= .05, `${three(kinds.map(fails))}; третий раз подряд в одну яму: у новичка в ${pc(loops)} забегов`, 'до 6, 3 и 1,5; до 5%');
  const cost = how => human.flatMap(o => o.cost.filter(c => c[0] === how).map(c => c[1])); item('Упал или сбили: снова бежит', q(cost('fall'), .5) <= 1.5 && q(cost('knock'), .5) <= 1.5, `упал ${n2(q(cost('fall'), .5))} с, сбили ${n2(q(cost('knock'), .5))} с`, 'до 1,5 с');
  const stuck = human.filter(o => o.stuckAt.length), where = [...new Set(stuck.flatMap(o => o.stuckAt.map(s => s.place)))].join(', '); item('Нигде не застревает на 6 с', stuck.length <= Math.max(3, human.length * .03), /* 60 забегов мало, чтобы отличить 3% от 5% */ `${stuck.length} из ${human.length} забегов${where ? `: ${where}` : ''}`, 'до 3%, в быстром листе до 3 забегов');
  const lazy = solo.hold.filter(o => o.time !== null).length, mash = time('mash'); item('Само не играет', !lazy && !solo.none.some(o => o.time !== null) && Math.min(mash, time('blind')) >= time('usual') * 1.15, `держит «вперёд» без прыжков: дошли ${lazy} из ${solo.hold.length}; обычный ${n1(time('usual'))} с, долбит прыжок ${said(mash)}, прыгает раз в 0,8 с не глядя ${said(time('blind'))} и первый в ${solo.blind.filter(o => o.place === 1).length} из ${solo.blind.length}`, 'ни одного; оба на 15% медленнее обычного', 'sim.js: усталость прыжка. Помогало rest: .25, tire: .65');
  const place = k => q(solo[k].map(o => o.place), .5), alone = share(human.flatMap(o => o.near), v => v < 2); item('Соперники', place('first') >= 3 && place('first') <= 7 && place('used') <= 3 && alone <= .35, `место: впервые ${place('first')}, обычный ${place('usual')}, освоился ${place('used')}; почти один в кадре ${pc(alone)} времени`, 'новичок 3–7, освоившийся 1–3, до 35%');
  const all = team.flatMap(r => r.men), late = team.map(r => r.men[2]), hold = Math.max(...all.map(o => o.longest)), end = share(late, o => o.time !== null), lead = q(team.map(r => r.men[0].time ?? 999), .5); item('Вчетвером', end >= .95 && hold <= 3 && lead <= time('used') * 1.12, `новичок дошёл в ${pc(end)}, стаканчик держит до ${n1(hold)} с за раз, освоившийся за ${n1(lead)} с вместо ${n1(time('used'))}`, 'от 95%, до 3 с, не хуже чем на 12%');
  list.push(`     Вчетвером за забег: ${four.map((w, i) => `${PEOPLE[w].name} в стаканчике ${n1(mean(team.map(r => r.men[i].cups)))} раз, ${n1(mean(team.map(r => r.men[i].cup)))} с, место ${n1(mean(team.map(r => r.men[i].place)))}`).join(' | ')}`);
}
console.log(list.join('\n')); const per = (f, k) => { const m = {}; for (const o of solo[k]) for (const x of f(o)) m[x] = (m[x] ?? 0) + 1; return Object.entries(m).sort((a, b) => b[1] - a[1]).map(([p, v]) => `${p} ${n1(v / solo[k].length)}`).join(', ') || 'нигде'; };
console.log(`\nГде падают за забег. Впервые: ${per(o => o.fell.map(f => f.place), 'first')}\n                     Обычный: ${per(o => o.fell.map(f => f.place), 'usual')}\nГде сбивают. Впервые: ${per(o => o.hurt.map(f => f.place), 'first')}`);

// Долгое: те же люди, но хуже телевизор, другая привычка пальца, реже кадры
if (long) {
  const table = async (title, key, values, name) => { const l = await play(values.flatMap(v => ['usual', 'first'].flatMap(k => jobs([k], 24, { [key]: v })))); console.log(title); for (const v of values) console.log(`  ${name(v)}: ${['usual', 'first'].map(k => { const m = l.filter(r => r.job[key] === v && r.job.who[0] === k).map(r => r.res.men[0]); return `${PEOPLE[k].name} ${n1(q(m.map(o => o.time ?? 999), .5))} с, упал ${n1(mean(m.map(o => o.falls)))}, застрял ${m.filter(o => o.stuckAt.length).length} из ${m.length}`; }).join(' | ')}`); };
  await table('\nОпоздание телевизора', 'tv', [.02, .06, .1, .13, .2], v => `${v * 1000} мс`); await table('Привычка пальца', 'wheel', [false, true], v => v ? 'вокруг середины, как на геймпаде' : 'толкает туда, куда хочет'); await table('Кадров в секунду', 'fps', [60, 30], v => v);
}
console.log(`\n${bad.length ? `НЕЛЬЗЯ показывать, потому что:\n${bad.map(b => `  - ${b}`).join('\n')}` : 'МОЖНО показывать: грубых причин для слова «неудобно» придуманные люди не нашли.'}\nЗабегов ${runs.length}, ${n1((performance.now() - t0) / 1000)} с.`);
process.exit(bad.length ? 1 : 0);
