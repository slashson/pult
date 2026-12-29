// «За Догоном»: пока только управление. Два деда ходят по площадке, второго ведёт бот, пока нет второго телефона.
import { makeHero, stepAll } from './sim.js';
import { makeLevel } from './level.js';
import { makeThings } from './things.js';
import { makeBot } from './bot.js';
import { Eye } from './eye.js';
import { makeView } from './view.js';
import { drag, knock, play } from './noise.js';
import { makePace } from './pace.js';

const LIMIT = 60 * 60, BOT = '#a9adb8', level = makeLevel(); level.things = await makeThings(level).catch(e => { console.error('предметы не загрузились:', e); return null; }); // без них остаётся сама локация
const draw = makeView(document.getElementById('view'), document.getElementById('words'), level);
const seats = [0, 1].map(i => ({ hero: makeHero(i, ...level.start[i]), id: Pult.players[i]?.id ?? null, stick: { x: 0, z: 0, low: false }, heard: 0, last: null, events: [], think: makeBot(level), way: {} })), heroes = seats.map(s => s.hero), eye = new Eye(level);
const owner = s => Pult.players.find(p => p.id === s.id) ?? null; // человек ушёл: место ведёт бот
const watched = () => { const men = seats.filter(owner).map(s => s.hero); return men.length ? men : heroes; };
let now = 0, over = false;

const part = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0, stop = s => Object.assign(s.stick, { x: 0, z: 0, low: false });
Pult.on('message', ({ player, data }) => {
  const s = seats.find(q => q.id === player.id); if (!s || !data || typeof data !== 'object') return;
  s.stick.x = part(data.v?.[0]); s.stick.z = -part(data.v?.[1]) || 0; turn(s, data); s.stick.low = data.c === 1; s.heard = now;
  const id = `${data.b} ${data.n}`; if (['up', 'down'].includes(data.e) && id !== s.last) { s.last = id; s.hero.asked.push(data.e); }
});
// Телефон шлёт сумму поворотов с начала страницы, камере нужна разница
function turn(s, { r, b }) { if (!Array.isArray(r) || !r.every(Number.isFinite)) return; if (s.look && s.look.b === b) eye.turn(r[0] - s.look.r[0], r[1] - s.look.r[1]); s.look = { r, b }; }
Pult.on('pause', () => seats.forEach(stop)); Pult.on('resume', () => seats.forEach(stop));
Pult.on('leave', () => { if (!Pult.players.length) finish(); });
const pads = () => { for (const p of Pult.players) if (seats.some(q => q.id === p.id)) p.pad({ type: 'page', early: true, data: { color: p.color } }); };
function finish() { if (!over) { over = true; Pult.finish({ win: true, title: 'Погуляли', text: 'Можно ещё раз' }); } }

const steer = s => { const [x, z] = eye.steer(s.hero, s.way, s.stick); return { x, z, low: s.stick.low }; }; // вперёд это туда, куда смотрит камера
const BUZZ = { thud: 40, budge: 30, stall: 25 };
// Рядом рухнуло тяжёлое: телефон вздрагивает
let shook = 0; function boom(list) { if (now - shook > .35) for (const s of seats) { const man = owner(s); if (man && list.some(k => k.mass >= 140 && k.power > 5 && Math.hypot(k.x - s.hero.x, k.z - s.hero.z) < 9)) { man.vibrate(35); shook = now; } } }
function run(dt) {
  stepAll(level, heroes, seats.map((s, i) => { const man = owner(s); if (man && (!man.online || now - s.heard > 1)) stop(s); if (man) s.hero.hands = true; return man ? steer(s) : s.think(s.hero, heroes[1 - i], dt); }), dt); // телефон замолчал: палец не залипает
  for (const s of seats) { const man = owner(s); for (const n of s.events = s.hero.news.splice(0)) if (man) { play(n); if (BUZZ[n]) man.vibrate(BUZZ[n]); } }
  if (level.things) { level.things.frame(heroes, dt); knock(level.things.knocks, watched(), now); boom(level.things.knocks); drag(heroes, watched()); }
  eye.step(watched(), dt); if (now > LIMIT) finish();
}
// Кадры меряем только на ходу. Прошлые партии остаются рядом, чтобы было с чем сравнить
const past = Pult.storage.get('plavno', []), from = new Date().toISOString().slice(0, 16), pace = makePace(all => Pult.storage.set('plavno', [...(Array.isArray(past) ? past : []).slice(-7), { from, size: [innerWidth, innerHeight, devicePixelRatio], ...all }]));
Pult.loop((dt, time) => { if (dt && !over) pace(() => { const { x, y, z } = seats[0].hero; return [x, y, z].map(Math.round); }); now = time; if (dt && !over) run(dt); else drag([], []); draw(seats.map(s => { const man = owner(s); return { hero: s.hero, color: man?.color ?? BOT, label: man ? man.name : 'Бот', bot: !man, events: s.events.splice(0) }; }), eye, over ? 0 : dt); });
eye.reset(watched()); Pult.on('start', pads); pads(); Pult.ready();
