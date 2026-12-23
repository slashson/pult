// «Экипаж»: слово видит один, кнопка у другого. Правила в game.js, числа и тексты в rules.js, слова в words.js.
import { Game } from './game.js';
import { ROUTE, planet } from './rules.js';
import { hud } from './hud.js';
import { scene } from './scene.js';
import { sound } from './sound.js';

const HOURS = 4, clock = () => +new Date();             // после такого перерыва это уже другой вечер: рейсы начинаются заново
const saved = Pult.storage.get('evening', null), evening = saved && clock() - saved.at < HOURS * 3600e3 ? saved : { rank: 0, turn: 0 };
const legs = ROUTE.map((leg, i) => Array.isArray(leg) ? leg[[[0, 0], [1, 1], [0, 1], [1, 0]][evening.turn % 4][i - 1]] : leg); // «Ещё раз» даёт другие отрезки
const people = new Map(Pult.players.map(p => [p.id, p])); // и те, кто уже ушёл: их имена нужны в «Разборе»
const game = new Game({ ids: Pult.players.map(p => p.id), rank: evening.rank, legs });
const world = { game, people, planet: planet(evening.rank), next: planet(evening.rank + 1), rank: evening.rank, get calm() { return Pult.settings.calm; }, clock: 0, cue: sound.cue }; // «Меньше движения» включают и посреди партии

/* ---------- телефоны ---------- */
// Развязка вся на телевизоре. От notice лаунчер ничего не ждёт, поэтому погасший телефон её не остановит
const ENDING = { won: 'Долетели!', lost: 'Ой!' };
const pads = () => { for (const p of Pult.players) { const data = game.view(p.id); if (data) p.pad({ type: 'page', data }); else if (ENDING[game.phase]) p.pad({ type: 'notice', title: ENDING[game.phase], text: 'Смотри на телевизор' }); } };
Pult.on('message', ({ player, data }) => {
  if (!data || typeof data !== 'object') return;
  if (typeof data.d === 'string') game.press(player.id, data.d, data.n); else if (typeof data.u === 'string') game.release(player.id, data.u);
  tell(); pads();
});
const lift = () => { for (const p of Pult.players) game.releaseAll(p.id); };
Pult.on('pause', () => { lift(); hud.show(false); });
Pult.on('resume', () => { hud.show(true); woke = true; game.resync(); pads(); }); // часы на телефонах шли и на паузе: сверяем
Pult.on('join', ({ player }) => { people.set(player.id, player); game.join(player.id); tell(); pads(); });
Pult.on('leave', ({ player }) => {
  game.leave(player.id); tell();
  if (Pult.players.length < 2) finish(); else pads();
});

/* ---------- кадр ---------- */
const away = new Set(), parts = { view: null, sound };
let frame = null, lag = 0, woke = false;
Pult.loop(dt => {
  const now = document.timeline.currentTime;
  if (dt > 0) {
    if (woke) { woke = false; lift(); }                 // нажатие, которое застряло в начале паузы, засчитано, но палец давно поднят
    // Длинный кадр SDK режет до 0,05 с, а часы на телефоне идут по-настоящему. Разошлись, значит сверяем
    lag = frame === null ? 0 : Math.max(0, lag + (now - frame) / 1000 - dt); if (lag > .3) { lag = 0; game.resync(); }
    game.step(dt); world.clock += dt;
    for (const p of Pult.players) if (!p.online) away.add(p.id); else if (away.delete(p.id)) game.resync();
    tell(); pads(); safe('view', 'step', dt, world); safe('sound', 'step', dt, world);
  }
  hud.step(dt, world);
  // Проверка гоняет время быстрее, и за один кадр экрана приходит несколько шагов. Рисуем только один
  if (dt === 0 || now !== frame) { frame = now; safe('view', 'draw', world); }
  if (game.done) finish();
});
function tell() { for (const e of game.events.splice(0)) { note(e); hud.react(e, world); safe('view', 'react', e, world); safe('sound', 'react', e, world); } }
// Картинка или звук сломались посреди партии: играем дальше без них, слова и кнопки на месте
function safe(part, what, ...args) { try { parts[part]?.[what](...args); } catch (e) { parts[part] = null; console.error(e); if (part === 'view') document.getElementById('space').hidden = true; } }

/* ---------- память и итоги ---------- */
const record = Pult.storage.get('best', null);          // { rank, hull }: самый трудный пройденный рейс и корпус в нём
Object.assign(world, { record, fresh: false });
function note(e) {
  if (e.type === 'miss') { if (game.phase === 'shock') for (const p of Pult.players) p.vibrate([140, 60, 240]); else for (const id of [e.by, e.owner]) people.get(id)?.vibrate([90, 60, 90]); }
  if (e.type === 'lost' || e.type === 'won') for (const p of Pult.players) p.vibrate(e.type === 'lost' ? [300, 100, 500] : [80, 60, 80, 60, 200]);
  if (e.type !== 'won') return;                         // рекорд сразу: выйти могут в любую секунду
  const now = { rank: evening.rank, hull: Math.ceil(game.hull) };
  world.fresh = !record || now.rank > record.rank || now.rank === record.rank && now.hull > record.hull;
  if (world.fresh) Pult.storage.set('best', now);
  Pult.storage.set('evening', { at: clock(), rank: evening.rank + 1, turn: evening.turn + 1 });
}
function finish() {
  const { fixed, best, missed } = game, won = game.phase === 'won', few = !won && game.phase !== 'lost' && Pult.players.length < 2, name = world.planet.name, left = Math.max(1, Math.round((1 - game.total) * 100));
  hud.show(false);
  Pult.finish({
    win: won, title: won ? 'Долетели!' : few ? 'Экипаж разбежался' : 'Не долетели!',
    text: won ? `Рейс ${evening.rank + 1}. Планета ${name}, корпус ${Math.ceil(game.hull)} %. Дальше планета ${world.next.name}!` : `Рейс ${evening.rank + 1}. До планеты ${name} оставалось ${left} % пути`,
    stats: [{ label: 'Починили', value: fixed }, { label: 'Проспали', value: missed }, ...hud.awards(world).map(a => ({ label: a.label, value: a.player.name }))].slice(0, 8 - Math.max(1, Pult.players.length)),
  });
}

Pult.on('start', () => { hud.show(true); Pult.storage.set('evening', { at: clock(), rank: evening.rank, turn: evening.turn + 1 }); safe('sound', 'start', world); pads(); });
// Нет WebGL или он сломан: играть можно и без картинки, табло и звук остаются
[parts.view] = await Promise.all([scene.prepare(world).then(() => scene, e => { console.warn('Корабль не нарисовать, играем по табло', e); return null; }), sound.prepare()]);
hud.show(false); pads();
Pult.ready();
