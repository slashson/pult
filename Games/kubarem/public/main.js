// «Кубарем»: живые кубики наперегонки через ожившую коробку игр. Забег считает race.js, здесь он встречается с «Пультом»: картинка, звук, слова, дневник.
import { Race } from './race.js';
import { awake, clock, people, place, ready, table } from './match.js';
import { PHONE, TV, bot, results } from './words.js';
import { View } from './view.js';
import { Hud } from './hud.js';
import { Sound } from './sound.js';
import { Diary } from './diary.js';

const calm = Pult.settings.calm, race = new Race(Pult.players.map(p => p.id), { say: happened, aspect: innerWidth / innerHeight }), { m, heroes, course, cam, cups } = race;
const view = new View(document.getElementById('view'), course, { calm }), hud = new Hud(document.getElementById('hud')), sound = new Sound(Pult.audio, { calm }), diary = new Diary(Pult.storage);
const faces = heroes.map(() => ''), slots = heroes.map(() => null), names = new Map(); // slots: какой по счёту среди людей, 0…3. names: кто дошёл и вышел, остаётся в итогах
const owner = s => Pult.players.find(p => p.id === s.id) ?? null, side = o => Math.max(-1, Math.min(1, cam.at(o.x, o.y, o.z).x * 2 - 1));
const was = Pult.storage.get('best', null), came = heroes.map(() => -99); // was: лучшее время людей до этого забега. came: когда вошёл тот, кто вошёл посреди забега
let best = was, over = false, news = null, note = null; // последние новости { text, till }: news крупно, note мелко

Pult.on('message', ({ player, data }) => race.hear(player.id, data));
Pult.on('press', ({ player, button }) => { if (button === 'jump') race.press(player.id); });
Pult.on('pause', () => race.drop());
Pult.on('join', ({ player }) => { const s = race.join(player.id); if (s) { came[s.i] = m.now; note = { text: TV.came(player.name), till: m.now + 3 }; } });
Pult.on('leave', ({ player }) => { const s = race.leave(player.id); if (s) slots[s.i] = null; if (!Pult.players.length) finish(); });

/* ---------- что случилось ---------- */
const tell = (text, sec) => { news = { text, till: m.now + sec }; };
const RULES = {
  tick: left => sound.play('tick', { k: 1 - left / 6 }),
  pass: ({ seat }) => sound.play('pass', { who: slots[seat] ?? 0, pan: side(heroes[seat]) }), // обогнал кого-то: тихий звон
  gate() { sound.play('gate'); sound.play('go'); tell(TV.go, 1.2); },
  show(seat) { const s = m.seats[seat]; if (news?.till > m.now) news.till += 9; else tell(people(m).some(q => q.time === null && awake(m, q)) ? TV.over : s.time === null ? '' : TV.win(owner(s)?.name ?? bot(seat)), 9); }, // своё место важнее, чем кто победил: это скажут итоги
  end: () => finish(),
};
function happened(what, o, v) {
  if (!o) return RULES[what]?.(v);
  if (o.man) diary.say(what, o, v); if (what === 'press') return; view.say(what, o, v); if (what === 'off') return;
  const how = { pan: side(o), man: o.man, who: slots[o.seat] ?? 0, k: what === 'land' ? Math.min(1, v / 12) : what === 'spring' && v !== 'strong' ? .6 : 1 };
  if (what !== 'finish' || !o.man) return sound.play(what, how);
  sound.play(v === 1 ? 'win' : 'finish', how); const s = m.seats[o.seat], text = TV.finish(owner(s)?.name ?? '', v, people(m).length === 1); if (news?.till > m.now) note = { text, till: m.now + 3.6 }; else tell(text, 2.5); // двое дошли почти вместе: победитель остаётся крупно, второй под ним
  if (best === null || s.time < best) { best = s.time; Pult.storage.set('best', best); }
}
function finish() {
  if (over) return; over = true; diary.close({ time: clock(m), places: people(m).map(s => place(m, s)) });
  Pult.finish(results(table(m, race.runs, course.finish.z, id => names.get(id) ?? null), { record: was, fresh: was !== null && best < was }));
}

/* ---------- слова ---------- */
const soon = () => m.gate !== null && m.gate - m.now <= 3, late = o => clock(m) > 3.5 && o.z < course.gate.z; // пошёл отсчёт у ворот; ворота давно упали, а он всё ещё за ними
function pads() {
  for (const p of Pult.players) {
    const s = race.seat(p.id); if (!s) { p.pad({ type: 'notice', title: PHONE.watch }); continue; }
    if (p.computer) { p.pad({ type: 'stick', title: PHONE.run, icon: 'dpad', buttons: [{ id: 'jump', label: PHONE.jump }] }); continue; }
    const o = heroes[s.i], line = o.done !== null ? PHONE.finish(place(m, s)) : o.held ? cups.at(s.i, cam)?.asleep ? PHONE.sleep : PHONE.cup : m.phase === 'warm' ? ready(s) ? PHONE.ready : soon() ? PHONE.gate : PHONE.warm : PHONE.race(place(m, s));
    p.pad({ type: 'page', early: true, data: { color: p.color, number: p.number, line, ran: s.ran > 4, jumped: s.jumps > 0 } });
  }
}
function words(men) {
  const keys = men.length > 0 && men.every(s => owner(s)?.computer), how = `${TV.run(keys)}. ${TV.jump(keys)}`;
  if (m.phase === 'warm') return soon() ? [`${Math.max(1, Math.ceil(m.gate - m.now))}`, TV.gate] : [TV.warm, how];
  const big = news?.till > m.now ? news.text : '', going = m.phase === 'race', tail = going && m.tail !== null ? TV.tail(Math.max(1, Math.ceil(m.tail - clock(m)))) : '', small = [note?.till > m.now ? note.text : '', tail].filter(Boolean).join('. ');
  return [big, small || (going && men.length && men.every(s => late(heroes[s.i])) ? how : '')]; // все люди ещё за воротами: напоминаем, чем бежать
}
// Имя под кубиком закрывает тех, кто бежит сзади, поэтому только когда себя легко потерять: на старте, после падения и на финише
const named = (o, n) => !o.held && o.out <= 0 && (m.phase === 'warm' || n > 1 && (clock(m) < 4 || m.now - came[o.seat] < 6 || o.safe > 0 || o.done !== null));
// Облачко над кубиком. На разминке учит, на отсчёте зовёт к воротам, а в забеге будит того, кто не бежит: сам он не поймёт, почему стоит
function tip(s) {
  const o = heroes[s.i], { state } = TV, touch = state[owner(s)?.computer ? 'keys' : 'none'], ditch = o.level < -.3; // ditch: в канавке перед воротами, из неё только прыжком
  if (o.held || o.out > 0 || o.done !== null || m.phase === 'show') return null;
  if (m.phase === 'warm') return !Number.isFinite(s.touched) ? touch : s.ran < 4 ? state.run : s.jumps < 2 || ditch ? state.jump : soon() && o.z < course.gate.z - 3 ? state.gate : state.ready;
  return m.now - came[s.i] < 4 ? state.here : s.online && !awake(m, s) ? touch : late(o) ? ditch ? state.jump : state.run : o.tired ? state.tired : null;
}

/* ---------- кадр ---------- */
Pult.loop((dt, time) => {
  if (dt && !over) {
    for (const p of Pult.players) { const s = race.seat(p.id); if (!s) continue; s.online = p.online; if (p.computer) race.keys(p.id, p.x, -p.y, p.touching); }
    race.step(dt, innerWidth / innerHeight); sound.frame(dt, heroes); diary.step(dt, race.world, heroes, race.sticks);
  }
  const men = people(m), way = o => Math.max(0, Math.min(1, o.z / course.finish.z));
  m.seats.forEach((s, i) => { // номер, цвет и хозяин меняются посреди забега
    const p = owner(s); if (p) { names.set(p.id, p.name); slots[i] ??= [0, 1, 2, 3].find(k => !slots.includes(k)) ?? 3; }
    const face = p ? `${slots[i]} ${p.number} ${p.color}` : 'bot'; if (face !== faces[i]) { faces[i] = face; view.seat(i, p ? { man: slots[i], number: p.number, color: p.color } : { man: null }); }
  });
  view.draw({ dt, time, w: race.world, heroes, cam, cups: men.map(s => ({ seat: s.i, ...cups.at(s.i, cam) })).filter(c => c.x !== undefined) });
  const [big, small] = words(men);
  hud.draw({
    men: men.map(s => {
      const o = heroes[s.i], p = owner(s), q = cam.at(o.x, o.on ? o.y : o.eta < 9 ? o.ly : o.level, o.z);
      return { seat: s.i, name: p?.name ?? '', number: p?.number ?? 1, color: p?.color ?? '#fff', place: m.phase === 'warm' ? 0 : place(m, s), part: way(o), x: q.x, y: q.row, feet: cam.at(o.x, o.y, o.z).row, size: q.size, show: named(o, men.length), tip: tip(s) };
    }),
    bots: m.seats.filter(s => s.id === null).map(s => way(heroes[s.i])), big, small, t: time,
  });
  pads();
});
pads(); Pult.ready();
