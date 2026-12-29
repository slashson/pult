// «Вжух»: гонки на картах. Здесь связываются пульты, правила, картинка и звук. Числа: numbers.js, правила: rules.js, как всё устроено: ../CONTRACT.md
import { FIELD, POINTS, DRIVERS, HEROES, CARS, LAPS } from './numbers.js';
import { TRACKS, CUPS, buildTrack, random } from './track.js';
import { Race } from './rules.js';
import { Stage } from './stage.js';
import { cookIcon } from './kart.js';
import { Hud } from './hud.js';
import { Sound } from './sound.js';
import { Pace, Box } from './pace.js';

const SHOW = { cup: 15, track: 30, pick: 15, car: 18, load: .34, hold: 1.1, intro: 2.6, after: 2.4, table: 4.8, final: 6.5 }; // сколько секунд идёт каждый показ
const LEVELS = [.15, .35, .55, .75, .95];                              // сила соперников, подстраивается под того, кто играет один
const seats = [...Pult.players], n = seats.length, solo = n === 1, keys = !!seats[0]?.computer, { calm } = Pult.settings; // места раздаём один раз
const seed = Math.floor(Math.random() * 1e9), rnd = random(seed);
const saved = Pult.storage.get('level', 1), level = Number.isInteger(saved) ? Math.max(0, Math.min(LEVELS.length - 1, saved)) : 1;
const css = getComputedStyle(document.documentElement), COLORS = [1, 2, 3, 4, 5, 6, 7, 8].map(i => css.getPropertyValue(`--player-${i}`).trim() || '#999');

const names = Object.fromEntries(TRACKS.map(t => [t.id, t.name])), PACKS = [...CUPS, { id: 'one', name: 'Одна трасса', text: 'Любая на выбор' }], was = PACKS.findIndex(c => c.id === Pult.storage.get('cup', null));

const GARAGE = [...CARS, { id: 'random', name: 'Рандом', color: '#ff8fc0' }], ROW = { pick: 4, car: 5 }; // экраны выбора в два ряда: гонщики по четыре, машины по пять, последний «Рандом»
const taste = Object(Pult.storage.get('taste', {})), mine = (list, p, key, other) => { const at = list.findIndex(o => o.id === taste[p.name]?.[key]); return at < 0 ? other : at; }; // кто на ком ездил в прошлый раз: рамка сразу стоит там, и «Ещё раз» не начинают с чужого гонщика
const LANES = TRACKS.length, WIDE = Math.ceil((LANES + 1) / 2);         // выбор одной трассы: все из track.js в два ряда, последняя карточка «Кубки», после заезда «Закончить»
// Одна трасса: cup → track → pick → car → intro → race → after → table → track → intro → …, пока не выберут «Закончить»
// phase: wait → cup → pick → car → intro → race → after → table → … → final → over
const state = { phase: 'wait', left: 0, since: 0, index: 0, cup: Math.max(0, was), track: Math.max(0, TRACKS.findIndex(t => t.id === Pult.storage.get('track', null))), tries: 0, list: [], at: seats.map((p, i) => mine(HEROES, p, 'hero', i % HEROES.length)), gone: seats.map(() => false), chosen: seats.map(() => null), carAt: seats.map((p, i) => mine(GARAGE, p, 'car', i)), rides: seats.map(() => null), drivers: [], cars: [], total: Array(FIELD).fill(0), last: Array(FIELD).fill(0), lapAt: Array(FIELD).fill(0), alive: false, empty: 0 }; // alive: в этом заезде кто-то трогал телефон. empty: сколько заездов подряд никто
const lapKey = t => `lap3-${t.id}${t.edition ?? ''}`, old = Object.fromEntries(TRACKS.map(t => [t.id, Pult.storage.get(lapKey(t), null)])); // рекорды кругов до этой партии. lap3: трассы стали длиннее и быстрее, старые рекорды не в счёт. edition в track.js: одну трассу перестроили, её рекорды начинаются заново
let race, track, best = null, chores = 0, held = 0, busy = false; // best: лучший круг партии { time, i, record }. chores: на каком шаге сборка новой трассы, held: с какой секунды ждём шейдеры, busy: следующий кусок сборки уже заказан

/* ---------- кто едет ---------- */
// Люди как выбрали (кто молчал, тому тот, на ком стоит рамка). Компьютерам оставшиеся бойцы, но два места всегда остальной компании: иначе Пельменя и других никто бы не увидел
const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
function cast() {
  const mine = seats.map((_, i) => state.chosen[i] ?? HEROES[state.at[i]].id), free = list => mix(list.map(d => d.id).filter(id => !mine.includes(id)));
  state.drivers = [...mine, ...mix([...free(HEROES).slice(0, FIELD - n - 2), ...free(DRIVERS.filter(d => !d.hero))].slice(0, FIELD - n))];
  // «Рандом» и компьютеры берут машины, на которых ещё никто не едет
  const cars = seats.map((_, i) => state.rides[i] ?? GARAGE[state.carAt[i]].id), rest = mix(CARS.map(c => c.id).filter(id => !cars.includes(id)));
  state.cars = [...cars.map(id => id === 'random' ? rest.pop() : id), ...Array(FIELD - n).fill()]; for (let i = n; i < FIELD; i++) state.cars[i] = rest.pop() ?? CARS[Math.floor(rnd() * CARS.length)].id;
}
function recall() { // помним последних двадцать имён
  seats.forEach((p, i) => { if (state.gone[i]) return; delete taste[p.name]; taste[p.name] = { hero: state.drivers[i], car: state.rides[i] ?? GARAGE[state.carAt[i]].id }; });
  Pult.storage.set('taste', Object.fromEntries(Object.entries(taste).slice(-20)));
}
const single = () => PACKS[state.cup].id === 'one';
function plan() { const c = PACKS[state.cup]; state.list = single() ? [TRACKS[state.track] ?? TRACKS[0]] : (c.tracks ?? mix(TRACKS.map(t => t.id)).slice(0, 4)).map(id => TRACKS.find(t => t.id === id)); }
// Имя, номер и цвет берём каждый кадр заново: человек мог переименоваться или вернуться под другим номером. Компьютерам остаются свободные номера
function people() {
  const free = [1, 2, 3, 4, 5, 6, 7, 8].filter(x => !seats.some(p => p.number === x));
  return state.drivers.map((driver, i) => {
    const p = seats[i]; if (p) return { number: p.number, name: p.name, color: p.color, driver, car: state.cars[i], human: true, away: state.gone[i] || !p.online };
    const number = free[i - n]; return { number, name: DRIVERS.find(d => d.id === driver).name, color: COLORS[number - 1], driver, car: state.cars[i], human: false, away: false };
  });
}
const order = () => state.total.map((_, i) => i).sort((a, b) => state.total[b] - state.total[a] || state.last[a] - state.last[b]);

/* ---------- пульты ---------- */
// Весь пульт одна своя страница phone.html, жесты как в «Махаче»: слева руль, справа предмет и свайпы. Телефон шлёт v: руль, w: высота в полёте,
// s: свайп (b: палец возвращался), t: касание (предмет), d: палец только лёг (рывок со старта, стук по дебаффу). С клавиатуры вместо страницы стик с тремя кнопками, а выбирают стрелками и пробелом.
const hands = seats.map(() => ({ x: 0, y: 0, heard: 0 })), loose = h => Object.assign(h, { x: 0, y: 0 }), shown = seats.map(() => ''), notes = seats.map(() => ({ mark: 'wait', title: 'Смотри на экран' }));
let wake = 0, thaw = false, clock = 0; // wake растёт, когда время пошло снова: телефон сразу говорит, где лежат пальцы
function view(i) {
  if (state.phase === 'cup') return { kind: 'pick', mark: 'side', title: PACKS[state.cup].name, text: 'Смахивай вбок. Коснись, чтобы выбрать' };
  if (state.phase === 'track') return { kind: 'pick', mark: 'side', title: TRACKS[state.track]?.name ?? exit(), text: state.tries && state.list[0] === TRACKS[state.track] ? 'Коснись, чтобы повторить. Смахни: другая' : 'Смахивай в любую сторону. Коснись, чтобы выбрать' };
  if (state.phase === 'pick') return state.chosen[i] ? { kind: 'pick', mark: 'flag', title: DRIVERS.find(d => d.id === state.chosen[i]).name, text: 'Выбор сделан. Смахни, чтобы передумать' } : { kind: 'pick', mark: 'side', title: HEROES[state.at[i]].name, text: 'Смахивай в любую сторону. Коснись, чтобы выбрать' };
  if (state.phase === 'car') return state.rides[i] ? { kind: 'pick', mark: 'flag', title: GARAGE.find(c => c.id === state.rides[i]).name, text: 'Выбор сделан. Смахни, чтобы передумать' } : { kind: 'pick', mark: 'side', title: GARAGE[state.carAt[i]].name, text: 'Смахивай в любую сторону. Коснись, чтобы выбрать' };
  const k = race.karts[i]; if (['wait', 'load', 'intro', 'race'].includes(state.phase) && k.finished === null) return { kind: 'race', need: k.shake ? k.shake.need[k.shake.done] ?? null : null, why: k.shake?.why ?? null, fly: k.fly ? 2 : !k.lane && race.track.skies.some(q => { const g = race.track.apart(q.s, k.s); return g > 0 && g < 112; }) ? 1 : 0 }; // 1: до взлёта пара секунд, телефон уже слушает высоту
  return { kind: 'wait', ...notes[i] };
}
const exit = () => state.tries ? 'Закончить' : 'Кубки';
const note = (i, title, text) => { notes[i] = { mark: 'flag', title, text }; };
function show() {
  seats.forEach((p, i) => {
    if (state.gone[i] || state.phase === 'over') return; const v = view(i);
    const pad = !p.computer ? { type: 'page', key: 'vzhuh', early: true, enabled: !(v.kind === 'wait' && ['race', 'after'].includes(state.phase)), data: { color: p.color, go: wake, ...v } }
      : v.kind === 'pick' ? { type: 'touch', key: state.phase, title: 'Стрелки и пробел', text: 'Листай и выбирай', buttons: [{ id: 'ok', label: 'Выбрать' }] }
      : v.kind === 'race' ? { type: 'stick', key: 'race', title: 'Руль', buttons: [{ id: 'item', label: 'Предмет' }, { id: 'back', label: 'Назад' }, { id: 'trick', label: 'Трюк' }] }
      : { type: 'notice', icon: 'trophy', title: v.title, text: v.text };
    const json = JSON.stringify(pad); if (json !== shown[i]) { shown[i] = json; p.pad(pad); }
  });
}
const MENU = ['cup', 'track', 'pick', 'car'], DIRS = ['up', 'down', 'left', 'right'];
Pult.on('message', ({ player, data: m }) => {
  const i = seats.indexOf(player), h = hands[i]; if (!h || state.gone[i] || !m || typeof m !== 'object') return;
  const dir = DIRS.includes(m.s) ? m.s : null; h.heard = clock; if (dir || m.d === 1 || m.t === 1) state.alive = true; if (Number.isFinite(m.v)) h.x = Math.max(-1, Math.min(1, m.v)); h.y = Number.isFinite(m.w) ? Math.max(-1, Math.min(1, m.w)) : 0; if (thaw) return;
  if (state.phase === 'race' && m.d === 1) { race.launch(i); race.tap(i); } if (state.phase === 'race' && m.t === 1) race.use(i);
  if (state.phase === 'race' && dir) { const { shake } = race.karts[i]; const step = shake?.need[shake.done]; if (!m.b || race.karts[i].leap || step === dir || step === 'rub') race.swipe(i, dir); }
  else if (MENU.includes(state.phase)) choose(i, dir, m.t === 1);
});
Pult.on('press', ({ player, button }) => {
  if (button === 'ok') return pick(player, null, true); // пробел в меню
  const i = seats.indexOf(player); if (i < 0 || state.phase !== 'race' || state.gone[i]) return; state.alive = true;
  if (button === 'trick') return race.swipe(i, 'any'); if (button === 'item') { race.launch(i); race.tap(i); } race.use(i, button === 'back');
});
const pick = (player, dir, tap) => { const i = seats.indexOf(player); if (player.computer && i >= 0 && MENU.includes(state.phase)) choose(i, dir, tap); }; // с клавиатуры
Pult.on('swipe', ({ player, dir }) => pick(player, dir, false)); Pult.on('tap', ({ player }) => pick(player, null, true));
Pult.on('pause', () => { thaw = true; hands.forEach(loose); }); // что телефон успел послать до паузы, приходит после неё: первый кадр это сотрёт
function choose(i, dir, tap) {
  const by = dir === 'left' || dir === 'up' ? -1 : dir ? 1 : 0; if (tap && clock - state.since < .4) return; // касание с прошлого экрана
  const step = (at, size, row) => dir === 'up' || dir === 'down' ? at < row ? Math.min(at + row, size - 1) : at - row : (at + by + size) % size; // вверх и вниз: в другой ряд
  if (state.phase === 'cup') {
    if (by) { state.cup = (state.cup + by + PACKS.length) % PACKS.length; state.left = Math.max(state.left, 6); sound.pick(); }
    if (tap) { sound.pick(true); shiver(i, 40); next(); }
  } else if (state.phase === 'track') {
    if (by) { state.track = step(state.track, LANES + 1, WIDE); state.left = Math.max(state.left, 15); sound.pick(); }
    if (tap) { sound.pick(true); shiver(i, 40); next(); }
  } else if (state.phase === 'car') {
    const at = state.carAt[i], ready = !!state.rides[i];
    if (by) { undo(state.rides, i); state.carAt[i] = step(at, GARAGE.length, ROW.car); sound.pick(); }
    if (tap && !ready) { state.rides[i] = GARAGE[at].id; sound.pick(true); shiver(i, 40); early(); }
  } else {
    const ready = !!state.chosen[i]; if (by) { undo(state.chosen, i); state.at[i] = step(state.at[i], HEROES.length, ROW.pick); sound.pick(); }
    if (tap && !ready) { state.chosen[i] = HEROES[state.at[i]].id; sound.pick(true); shiver(i, 40); early(); }
  }
}
const undo = (list, i) => { if (list[i]) { list[i] = null; state.left = Math.max(state.left, 5); } }; // передумал: выбирает дальше, и время на это есть
const shiver = (i, ms) => { if (!state.gone[i]) seats[i].vibrate(ms); };
const early = () => { const done = { pick: state.chosen, car: state.rides }[state.phase]; if (done && seats.every((_, i) => done[i] || state.gone[i])) state.left = Math.min(state.left, 1); };
const steer = () => {
  const inputs = seats.map((p, i) => {
    if (state.gone[i]) return { x: 0, y: 0 }; if (p.computer) return { x: p.x, y: -p.y };
    const h = hands[i]; if (clock - h.heard > .8) loose(h); return { x: h.x, y: h.y }; // телефон замолчал: руль прямо
  });
  if (inputs.some(v => Math.abs(v.x) > .08 || Math.abs(v.y) > .08)) state.alive = true; return inputs;
};
const BUZZ = { hit: [120, 50, 120], step: 25, shaken: 90, trick: 30, shoved: 80, jam: [60, 40, 60], draft: 40, item: 35, block: 60, box: 30, launch: 120, spring: 60, boost: 50, wall: 45, bump: 35, land: 40, ring: 45, glide: [40, 40, 40], touchdown: 60, fork: 35, rain: [60, 40, 60, 40, 60], spark: 20 }, buzzed = seats.map(() => ({}));
function buzz(e) {
  if (e.type === 'light' || e.type === 'go') { for (const p of Pult.players) p.vibrate(e.type === 'go' ? 160 : 40); return; }
  if (!BUZZ[e.type] || !seats[e.i] || state.gone[e.i] || race.time - (buzzed[e.i][e.type] ?? -99) < .35) return;
  buzzed[e.i][e.type] = race.time; seats[e.i].vibrate(BUZZ[e.type]);
}

/* ---------- ход партии ---------- */
const grid = () => state.index ? order().reverse() : [...Array(FIELD).keys()].reverse(); // кто за кем стоит на старте, с первого ряда
function build() { // мир и карты следующего заезда. На старте впереди те, у кого меньше очков, в первом заезде компьютеры
  track = buildTrack(state.list[state.index]); const back = grid();
  const racers = Array.from({ length: FIELD }, (_, i) => i < n ? { human: true, grid: back.indexOf(i) }
    : { human: false, grid: back.indexOf(i), skill: Math.max(0, Math.min(1, LEVELS[solo ? level : 2] + ((i - n) / (FIELD - n - 1 || 1) - .5) * .4)) });
  race = new Race({ track, racers, seed: seed + state.index + state.tries }); state.gone.forEach((g, i) => { if (g) race.leave(i); });
  buzzed.fill(0); seats.forEach((_, i) => { buzzed[i] = {}; }); state.lapAt.fill(0); stage.race(track, people()); stage.mode = 'film';
}
const go = (phase, left = 0) => Object.assign(state, { phase, left, since: clock });
// На следующую трассу. Шторка закрывается, before убирает за ней старый экран, потом chore по кускам собирает мир, и шторка открывается уже на готовый.
// Каждый кусок это письмо самой себе, а не работа в кадре. Письма читаются по очереди, поэтому между кусками игра отвечает «Пульту», что жива.
// А после долгого кадра браузер первым ставит следующий кадр, и вопросы «Пульта» лежали бы до конца сборки
const line = new MessageChannel(); line.port1.onmessage = () => { busy = false; if (chores && chore()) later(); };
function later() { if (!busy) { busy = true; line.port2.postMessage(0); } }
function meet(before) { state.before = before; hud.curtain(true); sound.swipe(); go('load', SHOW.load); }
function shut() {
  const t = state.list[state.index]; state.before(); state.since = clock; const all = people();
  hud.name({ name: t.name, index: state.index + state.tries, count: state.list.length, cup: PACKS[state.cup].name, racers: grid().map(i => all[i]) }); hud.intro(true); chores = 1;
}
function chore() { // скажет true, если следующий кусок можно делать сразу, не дожидаясь кадра
  if (state.phase !== 'load') { chores = 0; return false; } // все вышли, ехать некому
  if (chores === 1) build();
  else if (chores === 2) { stage.warm(); held = clock; }
  else if (chores === 3) { if (!stage.ready && clock - held < 2.4) return false; } // шейдеры собирает видеокарта, полосы и название в это время едут. Ждём её недолго: остальное она соберёт по частям
  else if (chores === 4) { if (!stage.piece()) return true; }
  else if (chores === 5) stage.prime();
  else { if (clock - state.since < SHOW.hold) return false; chores = 0; stage.from = stage.time; stage.draw(); intro(); return false; } // лица успевают показаться и на быстром компьютере
  chores++; return true;
}
function intro() {
  go('intro', SHOW.intro); hud.race({ track, index: state.index + state.tries, people: people() }); hud.curtain(false); sound.swipe(true); sound.race(track.id);
}
function next() { // время показа вышло
  if (state.phase === 'cup') {
    Pult.storage.set('cup', PACKS[state.cup].id); hud.cups(null); if (single()) { state.track %= LANES; return go('track', SHOW.track); }
    plan(); sound.prepare?.(state.list.map(t => t.id)); go('pick', SHOW.pick);
  } else if (state.phase === 'track') chosen();
  else if (state.phase === 'pick') { hud.pick(null); go('car', SHOW.car); }
  else if (state.phase === 'car') meet(() => { cast(); recall(); hud.garage(null); });
  else if (state.phase === 'load') shut();
  else if (state.phase === 'intro') { hud.intro(false); stage.mode = 'race'; go('race'); }
  else if (state.phase === 'after') table();
  else if (state.phase === 'table') { // два заезда подряд никто не притронулся к телефону: кубок кончается раньше, а не едет сам до конца
    state.empty = state.alive ? 0 : state.empty + 1; state.alive = false;
    if (single()) { hud.results(null); state.tries++; go('track', SHOW.track); } else if (++state.index < state.list.length && state.empty < 2) meet(() => hud.results(null)); else { hud.results(null); podium(); }
  }
  else if (state.phase === 'final') finish();
}
// Выбрали трассу. В первый раз дальше гонщик и машина, потом сразу на старт: те же люди, те же машины, очки с нуля
function chosen() {
  const again = state.tries > 0, idle = again && state.left <= 0; // после заезда никто не ответил: заканчиваем, а не едем по кругу сами
  if (idle || state.track === LANES && again) { hud.tracks(null); return finish(); }
  if (state.track === LANES) { hud.tracks(null); state.cup = 0; return go('cup', SHOW.cup); }
  Pult.storage.set('track', TRACKS[state.track].id); plan(); sound.prepare?.(state.list.map(t => t.id), !again); if (!again) { hud.tracks(null); return go('pick', SHOW.pick); }
  meet(() => { hud.tracks(null); state.total.fill(0); state.last.fill(0); });
}
function table(final = false) {
  const now = people(), gain = final ? null : race.karts.map(k => POINTS[k.place - 1]);
  if (!final) { gain.forEach((g, i) => { state.total[i] += g; state.last[i] = race.karts[i].place; }); go('table', SHOW.table); sound.results(); }
  hud.results({ rows: now.map((o, i) => ({ ...o, place: race.karts[i].place, gain: gain?.[i] ?? 0, total: state.total[i] })), title: final ? 'Итоги' : track.name, last: final });
  if (!final) seats.forEach((_, i) => note(i, `${race.karts[i].place}-е место`, `Плюс ${gain[i]}. Всего ${state.total[i]}`));
}
function podium() {
  state.index = state.list.length - 1; go('final', SHOW.final); const list = order(); stage.celebrate(list); table(true);
  if (solo) { const at = list.indexOf(0); Pult.storage.set('level', Math.max(0, Math.min(LEVELS.length - 1, level + (at === 0 ? 1 : at > 3 ? -1 : 0)))); }
  seats.forEach((_, i) => note(i, `${list.indexOf(i) + 1}-е место`, `Это итог кубка. Очков: ${state.total[i]}`));
}
function react(e) {
  stage.on(e, race); hud.on(e, race, people()); sound.on(e, race); buzz(e);
  if (e.type === 'lap' && e.i < n && e.lap > 1 || e.type === 'finish' && e.i < n) lap(e.i);
  if (e.type === 'lap' && e.lap === LAPS && e.i < n && !state.gone[e.i]) sound.final();
  if (e.type === 'finish' && seats[e.i] && !state.gone[e.i]) note(e.i, 'Финиш!', `${e.place}-е место. Жди остальных`);
  if (e.type === 'end') go('after', SHOW.after);
}
function lap(i) { // лучший круг пишем сразу: выйти могут в любую секунду
  const time = race.time - state.lapAt[i]; state.lapAt[i] = race.time; if (state.gone[i] || time < 5) return;
  const id = lapKey(track.plan), now = Pult.storage.get(id, null), record = old[track.id] !== null && time < old[track.id]; if (now === null || time < now) Pult.storage.set(id, Math.round(time * 100) / 100);
  if (!best || record && !best.record || time < best.time && record === best.record) best = { time, i, record, track: track.name };
}
// Обогнал компьютер: на пьедестале он, поэтому в итогах просто «Победа» писать нельзя
function title(left, list) {
  const top = Math.max(...left.map(p => state.total[seats.indexOf(p)])), first = left.filter(p => state.total[seats.indexOf(p)] === top); if (first.length !== 1) return {};
  return { title: `${seats[list[0]] !== first[0] ? 'Среди людей победа' : 'Победа'}: ${first[0].name}` };
}
function finish() {
  if (state.phase === 'over') return; state.phase = 'over'; sound.stop();
  const left = Pult.players.filter(p => seats.includes(p)), list = order(), sec = best && best.time.toFixed(1).replace('.', ','),
    text = best ? `${best.record ? 'Новый рекорд круга' : 'Лучший круг'}${solo ? '' : `, ${seats[best.i].name}`}: ${sec} с, «${best.track}»` : '';
  if (solo && state.drivers.length) {
    const at = list.indexOf(0) + 1, now = people();
    return Pult.finish({ win: at === 1, title: at === 1 ? 'Первое место!' : `${at}-е место из ${FIELD}`, text, stats: list.map((i, k) => ({ label: `${k + 1}. ${now[i].name}`, value: state.total[i] })) });
  }
  Pult.finish({ scores: left.map(p => ({ player: p, score: state.total[seats.indexOf(p)] })), unit: ['очко', 'очка', 'очков'], text, ...title(left, list) });
}
Pult.on('leave', ({ player }) => { // карт дальше ведёт компьютер, чтобы дорога не опустела
  const i = seats.indexOf(player); if (i < 0) return; state.gone[i] = true; race?.leave(i); if (!Pult.players.length) finish(); else early();
});

/* ---------- запуск ---------- */
const stage = new Stage(document.getElementById('view'), { seats: n, calm, level: Math.min(3, Pult.storage.get('quality', 3) + 1) }); stage.cue = (name, o) => sound.cue(name, o); // звук из мира
const hud = new Hud({ seats: n, calm, keys }), sound = new Sound({ seats: n, calm });
let drawn = false, quality = stage.level, frame = 0; const pace = new Pace(), box = new Box(); let paced = null; // ровный шаг кадров на быстром экране и запись о том, как шёл заезд
Pult.loop((dt, time) => {
  if (state.phase === 'over') return;
  if (dt) {
    clock += dt; if (thaw) { thaw = false; wake++; hands.forEach(loose); }
    if (state.phase === 'race' || state.phase === 'after') { race.step(dt, steer()); for (const e of race.drain()) react(e); }
    if (state.left > 0 && (state.left -= dt) <= 0) next();
  }
  const now = people(); stage.update(race, now, dt, sound.beat()); sound.update(race, dt);
  if (state.phase === 'cup') hud.cups({ cups: PACKS.map(c => ({ id: c.id, name: c.name, text: c.text, tracks: c.tracks?.map(id => names[id]) ?? null })), at: state.cup, left: state.left });
  if (state.phase === 'track') hud.tracks({ tracks: TRACKS, exit: exit(), again: state.tries ? state.list[0].id : null, at: state.track, left: state.left });
  if (state.phase === 'pick') hud.pick({ drivers: HEROES, left: state.left, seats: seats.map((p, i) => ({ name: p.name, number: p.number, color: p.color, at: state.at[i], ready: !!state.chosen[i] || state.gone[i] })) });
  if (state.phase === 'car') hud.garage({ drivers: GARAGE.map(c => ({ ...c, id: `car:${c.id}` })), left: state.left, seats: seats.map((p, i) => ({ name: p.name, number: p.number, color: p.color, at: state.carAt[i], ready: !!state.rides[i] || state.gone[i] })) });
  if (state.phase !== 'wait' && !MENU.includes(state.phase)) hud.update(race, now, dt, time);
  if (stage.level !== quality) Pult.storage.set('quality', quality = stage.level);
  show();
  const ride = box.frame(state.phase === 'race', () => { const k = race.karts[0], L = track.length; return [Math.floor(k.s / L) + 1, (k.s % L + L) % L / L]; }, dt); if (ride) Pult.storage.set('plavno', [...Pult.storage.get('plavno', []).slice(-11), { track: track.id, seats: n, level: stage.level, half: pace.half, ...ride }]);
  if (race !== paced) { paced = race; pace.reset(); } const due = state.phase === 'race' || pace.half ? pace.due(dt, () => stage.level > 2 && !!(stage.level = 2)) : true; // не поспевает за быстрым экраном: рисуем чуть мельче, а потом ровно через раз
  if (drawn || !due) return; drawn = true; // в проверке на кадр экрана много шагов, рисуем один раз
  queueMicrotask(() => {
    drawn = false; if (chores) return later(); stage.draw(); if (MENU.includes(state.phase) && !(++frame % 8)) cookIcon();
  });
});
Pult.on('start', () => { wake++; go('cup', SHOW.cup); sound.menu(); show(); });
plan(); cast(); build(); stage.warm(); // шейдеры собираются, пока грузятся звук и буквы
await Promise.all([sound.load(), document.fonts.load('800 64px Unbounded', 'ВЖУХ 1234'), document.fonts.ready]);
stage.prime(); show(); Pult.ready(); // пульт гонки виден уже в правилах, его можно попробовать
