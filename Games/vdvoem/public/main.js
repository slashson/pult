// Набросок: проверяем управление. Кубики, платформы и надписи, без анимаций и звука.
import { along, makeHero, place, stepHero, stepWorld } from './sim.js';
import { HOW, makeLevel } from './level.js';
import { SCHEMES } from './gestures.js';
import { makeBot } from './bot.js';
import { Eye } from './eye.js';
import { makeView } from './view.js';

const LIMIT = 9 * 60, AWAY = 22, BOT = '#a9adb8', level = makeLevel(), draw = makeView(document.getElementById('view'), document.getElementById('words'), level);
const seats = [0, 1].map(i => ({ hero: makeHero(i * 2 - 1, 0, 0), id: Pult.players[i]?.id ?? null, eye: null, scheme: 0, stick: { x: 0, up: 0 }, held: false, heard: 0, last: null, turned: null, away: 0, think: makeBot() }));
for (const [i, s] of seats.entries()) { s.eye = new Eye(s.hero); const k = Pult.storage.get(`scheme${i}`, 0); s.scheme = SCHEMES[k] ? k : 0; } // выбранное управление помним
const owner = s => Pult.players.find(p => p.id === s.id) ?? null; // человек ушёл: место ведёт бот
let now = 0, over = false;

/* ---------- телефон ---------- */
const DOES = ['up', 'down', 'dash'], part = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0, stop = s => { s.stick.x = s.stick.up = 0; s.held = false; };
Pult.on('message', ({ player, data }) => {
  const s = seats.find(q => q.id === player.id); if (!s || !data || typeof data !== 'object') return;
  if (SCHEMES[data.scheme]) { s.scheme = data.scheme; Pult.storage.set(`scheme${seats.indexOf(s)}`, s.scheme); stop(s); pads(); return; }
  s.stick.x = part(data.v?.[0]); s.stick.up = -part(data.v?.[1]) || 0; s.held = data.r > 0; s.heard = now;
  // Телефон шлёт, сколько повернул всего. Страница на нём началась заново: считаем от нового начала
  const [yaw, pitch] = [data.c?.[0], data.c?.[1]].map(v => Number.isFinite(v) ? v / 1000 : 0), t = s.turned?.born === data.b ? s.turned : { yaw: 0, pitch: 0 };
  if (yaw !== t.yaw || pitch !== t.pitch) s.eye.turn(yaw - t.yaw, pitch - t.pitch); s.turned = { yaw, pitch, born: data.b };
  const id = `${data.b} ${data.n}`; if (DOES.includes(data.e) && id !== s.last) { s.last = id; s.hero.asked.push(data.e); }
});
Pult.on('pause', () => seats.forEach(stop)); Pult.on('resume', () => seats.forEach(stop));
Pult.on('leave', () => { if (!Pult.players.length) finish(false); });
const pads = () => { for (const p of Pult.players) p.pad({ type: 'page', early: true, data: { color: p.color, scheme: seats.find(s => s.id === p.id)?.scheme ?? 0 } }); };

/* ---------- партия ---------- */
const clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function finish(win) {
  if (over) return; over = true; const falls = seats.reduce((n, s) => n + (owner(s) ? s.hero.falls : 0), 0);
  Pult.finish({ win, title: win ? 'Дошли!' : 'Не дошли', text: win ? `За ${clock(now)}` : 'Время вышло', stats: [{ label: 'Падений', value: falls }] });
}
function play(dt) {
  const heroes = seats.map(s => s.hero);
  seats.forEach((s, i) => {
    const other = seats[1 - i].hero, man = owner(s);
    if (man && (!man.online || now - s.heard > 1)) stop(s); // телефон замолчал: палец не залипает
    if (man) { stepHero(level, s.hero, { ...s.eye.world(s.stick.x, s.stick.up), held: s.held }, dt); return; }
    stepHero(level, s.hero, s.think(level, s.hero, other, dt), dt);
    // Бот отстал: переносим к напарнику
    s.away = along(level, other) - along(level, s.hero) > AWAY ? s.away + dt : 0; if (s.away > 2) { place(level, s.hero, other.spot); s.away = 0; }
  });
  const falls = heroes.map(o => o.falls); stepWorld(level, heroes);
  seats.forEach((s, i) => { if (s.hero.falls !== falls[i]) s.eye.reset(s.hero); s.eye.step(level, s.hero, s.stick, dt); }); // вернулся к отметке: камера снова за спиной
  if (heroes.every(o => o.ground && o.y > 5 && along(level, o) > level.end)) finish(true); else if (now > LIMIT) finish(false);
}
Pult.loop((dt, time) => {
  now = time; if (dt && !over) play(dt);
  const men = seats.map((s, me) => ({ eye: s.eye, me, how: HOW[SCHEMES[s.scheme].id] })).filter(({ me }) => owner(seats[me]));
  draw(seats.map(s => { const man = owner(s); return { hero: s.hero, color: man?.color ?? BOT, label: man ? `${man.number}. ${man.name}` : 'Бот' }; }), men.length ? men : [{ eye: seats[0].eye, me: 0, how: HOW.buttons }]);
});
Pult.on('start', pads); pads(); Pult.ready();
