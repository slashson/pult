// «Крути-держи»: один телефоном поворачивает лабиринт, другой держит двери. Физика в ball.js, лабиринты в levels.js, картинка в draw.js.
import { R, STEP, TURN, ball, build, step } from './ball.js';
import { TIERS } from './levels.js';
import * as D from './draw.js';
import { sound } from './sound.js';

const TOTAL = 510, HELP = 60, INTRO = 2.6; // секунд на партию, через сколько показать след, сколько стоит табличка с ролями
const Q = Math.PI / 2, WORDS = ['Красные', 'Синие', 'Жёлтые'];
const TIPS = [
  'Поверните лабиринт, и шарик покатится. Красную дверь откроет напарник',
  'Закрытая дверь тоже нужна: на ней шарик лежит, как на полке',
  'Сначала кристалл. Пока он не взят, нора закрыта',
  'Теперь двери двух цветов. Говорите вслух, какую держать',
  'Кристалл и два цвета. Решите, что открыть первым',
  'Полосатая дверь в белом кольце работает наоборот: кнопка её закрывает',
  'Три цвета. Можно держать сразу две кнопки',
  'Последний лабиринт, самый хитрый',
];
const seats = [...Pult.players]; // места раздаём один раз. Чётный лабиринт крутит первый, нечётный второй
const games = Pult.storage.get('games', 0), record = Pult.storage.get('best', null); // { solved, left } лучшей прошлой партии

// phase: intro → play ⇄ back → solved → intro … → over
const state = { phase: 'intro', level: 0, map: null, ball: null, angle: 0, mask: 0, left: TOTAL, since: 0, wait: 0, solved: 0, stats: { gems: 0, doors: 0 } };
globalThis.kruti = state; // сюда смотрит tools/play.js, который проходит игру сам
let rest = 0, doors = [], bits = [], tick = 0, blow = 0, helped = false;
const pilot = () => seats[state.level % 2], keeper = () => seats[1 - state.level % 2];
const colors = map => [0, 1, 2].filter(i => map.doors.some(s => s.color === i));

/* ---------- лабиринт ---------- */
function open(i) {
  const tier = TIERS[i], map = build(tier[games % tier.length]);
  Object.assign(state, { phase: 'intro', level: i, map, ball: ball(map), angle: 0, mask: 0, since: 0, wait: INTRO }); rest = 0; helped = false;
  doors = map.segs.map((s, k) => state.ball.shut[k] ? 0 : 1); pads();
}
function pads() {
  pilot().pad({ type: 'tilt', mode: 'wheel', key: state.level, title: 'Крути лабиринт', text: 'Держи телефон как руль. Ровно: лабиринт стоит', buttons: [{ id: 'reset', label: 'Заново', icon: 'restart' }] });
  keeper().pad({ type: 'buttons', key: state.level, title: 'Держи двери', text: state.map.doors.some(s => s.back) ? 'Держишь: двери открыты. Полосатые наоборот' : 'Пока держишь, двери этого цвета открыты', buttons: colors(state.map).map(c => ({ id: `d${c}`, label: WORDS[c] })) });
}
function win() {
  Object.assign(state, { phase: 'solved', solved: state.solved + 1, wait: 2.2 }); sound.win(); for (const p of seats) p.vibrate([60, 60, 60, 60, 160]);
  chips(...state.map.exit.map(v => v + .5), 30);
  const old = Pult.storage.get('best', null), left = Math.round(state.left);
  if (!old || state.solved > old.solved || state.solved === old.solved && left > old.left) Pult.storage.set('best', { solved: state.solved, left });
}

const clock = s => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
function finish(won, gone) {
  const n = state.solved, all = TIERS.length, left = Math.round(state.left), beaten = record && n && (n > record.solved || n === record.solved && left > record.left);
  Pult.finish({
    win: won, title: won ? 'Все лабиринты пройдены!' : gone ? 'Партия прервана' : 'Время вышло',
    text: [won ? `В запасе ${clock(left)}` : `Пройдено: ${n} из ${all}`, beaten ? 'Новый рекорд!' : record && `Рекорд: ${record.solved} из ${all}${record.solved === all ? `, запас ${clock(record.left)}` : ''}`].filter(Boolean).join('. '),
    stats: [{ label: 'Лабиринтов', value: n }, { label: 'Кристаллов', value: state.stats.gems }, { label: 'Открытий дверей', value: state.stats.doors }],
  });
}

Pult.on('press', ({ player, button }) => {
  if (state.phase !== 'play') return;
  if (button === 'reset' && player.id === pilot().id) { sound.reset(); state.phase = 'back'; state.ball = ball(state.map); state.angle = Math.atan2(Math.sin(state.angle), Math.cos(state.angle)); }
  else if (button !== 'reset' && player.id === keeper().id) state.stats.doors++;
});
Pult.on('leave', () => finish(false, true));
Pult.on('start', () => Pult.storage.set('games', games + 1));

/* ---------- время ---------- */
function chips(x, y, n) {
  if (Pult.settings.calm) n = Math.ceil(n / 4);
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 1 + Math.random() * 3; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, len: .5 + Math.random() * .6, color: ['#6ff0e0', '#ff9a3d', '#adec97', '#fff'][i % 4] }); }
}
function update(dt) {
  const { map } = state;
  for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; } bits = bits.filter(b => b.t < b.len);
  blow = Math.max(0, blow - dt * 4);
  if (state.phase === 'solved' || state.phase === 'over') {
    state.ball.x += (map.exit[0] + .5 - state.ball.x) * Math.min(1, dt * 12) * (state.phase === 'solved'); state.ball.y += (map.exit[1] + .5 - state.ball.y) * Math.min(1, dt * 12) * (state.phase === 'solved');
    state.wait -= dt; if (state.wait > 0) return;
    if (state.phase === 'over') return finish(false); if (state.solved === TIERS.length) return finish(true); return open(state.level + 1);
  }
  if (state.phase === 'intro') { state.wait -= dt; if (state.wait <= 0) state.phase = 'play'; }
  if (state.phase !== 'intro') {
    state.left -= dt; state.since += dt;
    if (state.left <= 0) { Object.assign(state, { phase: 'over', left: 0, wait: 2.5 }); sound.lost(); return; }
    const s = Math.ceil(state.left); if (s <= 10 && s !== tick) { tick = s; sound.tick(); }
    if (!helped && state.since > HELP) { helped = true; sound.help(); }
  }
  if (state.phase === 'back') { const d = TURN * 2 * dt; if (Math.abs(state.angle) <= d) { state.angle = 0; state.phase = 'play'; } else state.angle -= Math.sign(state.angle) * d; }
  if (state.phase === 'play') {
    const x = pilot().x, push = Math.max(0, Math.abs(x) - .08) / .92;
    if (push) state.angle += Math.sign(x) * push * TURN * dt;
    else { const near = Math.round(state.angle / Q) * Q, d = near - state.angle; if (Math.abs(d) < .3) state.angle += Math.sign(d) * Math.min(Math.abs(d), dt * .6); } // телефон ровно: лабиринт сам доезжает до прямого угла
    state.mask = colors(map).reduce((m, i) => m | (keeper().isDown(`d${i}`) ? 1 << i : 0), 0);
  } else state.mask = 0;

  const b = state.ball, gems = b.gems, shut = [...b.shut]; let hit = 0;
  if (state.phase !== 'back') for (rest += dt; rest >= STEP; rest -= STEP) { // пока лабиринт едет обратно, шарик ждёт на старте
    const home = step(map, b, state.angle, state.mask); hit = Math.max(hit, b.hit); if (home && state.phase === 'play') { win(); break; }
  }
  if (hit > 1.6 && !blow) { sound.hit(hit); blow = 1; if (hit > 5) pilot().vibrate(25); }
  if (b.gems !== gems) { state.stats.gems++; sound.gem(); chips(b.x, b.y, 14); for (const p of seats) p.vibrate(50); }
  const moved = shut.findIndex((s, i) => s !== b.shut[i]); if (moved >= 0) sound.door(!b.shut[moved]);
  doors = doors.map((v, i) => v + ((b.shut[i] ? 0 : 1) - v) * Math.min(1, dt * 18));
}

/* ---------- картинка ---------- */
const canvas = document.getElementById('view'), ctx = canvas.getContext('2d'); D.use(ctx);
function draw(time) {
  const k = devicePixelRatio, w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const rem = Math.min(w / 192, h / 108), vw = w / rem, vh = h / rem, { map, ball: b, phase, angle } = state, calm = Pult.settings.calm;
  ctx.setTransform(rem, 0, 0, rem, 0, 0); D.back(vw, vh, time, calm);

  const r = Math.min(46.5, vh / 2 - 5.4, vw / 2 - 49), s = (r - 2.6) * Math.SQRT2 / map.n, turn = [Math.sin(angle), Math.cos(angle)];
  ctx.save(); ctx.translate(vw / 2, vh / 2); ctx.rotate(angle); D.drum(r, map.n, s); ctx.scale(s, s); ctx.translate(-map.n / 2, -map.n / 2);
  const ready = b.gems === (1 << map.gems.length) - 1; D.hole(map.exit[0] + .5, map.exit[1] + .5, ready, time);
  if (state.since > HELP && phase !== 'solved') D.path(map.trail, Math.floor((state.since - HELP) * 14));
  map.gems.forEach(([x, y], i) => { if (!(b.gems >> i & 1)) D.gem(x + .5, y + .5, -angle, calm ? 0 : time); });
  map.segs.forEach((g, i) => { if (g.color >= 0) D.door(g, doors[i]); }); for (const g of map.segs) if (g.color < 0) D.wall(g);
  const sink = phase === 'solved' ? Math.max(.55, state.wait / 2.2) : 1, v = Math.hypot(b.vx, b.vy), sx = (b.vx * turn[1] - b.vy * turn[0]) / 9, sy = (b.vx * turn[0] + b.vy * turn[1]) / 9;
  D.ball(b.x, b.y, R * sink, -angle, { look: phase === 'play' ? [sx * 1.5, sy * 1.5] : [0, 0], fast: Math.min(1, v / 7), happy: phase === 'solved', blink: time % 4 < .12 });
  for (const p of bits) { ctx.globalAlpha = 1 - p.t / p.len; D.oval(p.x, p.y, .07, .07, p.color); } ctx.globalAlpha = 1; ctx.restore();

  // слева: где мы, время, совет
  const side = vw / 2 - r - 14.6, left = 9.6, right = vw - 9.6 - side;
  const title = `Лабиринт ${state.level + 1} из ${TIERS.length}`; D.text(title, left, 8.5, D.fit(title, side, 3.6, true), { loud: true });
  D.text(clock(state.left), left, 17.5, 8, { loud: true, fill: state.left <= 30 ? '#ff8b95' : '#f4f1ea' });
  D.lines(phase === 'solved' ? 'Есть! Шарик дома' : phase === 'over' ? 'Время вышло' : state.since > HELP ? 'Застряли? Точки показывают, как может пройти шарик' : TIPS[state.level], left, 28.5, 3.2, side - 2, D.DIM);

  // внизу по бокам: кто что делает
  const card = (p, x, role, art) => { const y = vh - 34; ctx.globalAlpha = p.online ? 1 : .4; D.box(x, y, side, 28, 2.4, 'rgb(7 8 11 / .5)'); D.box(x, y, side, 1, .5, p.color); const name = `${p.number}. ${p.name}`; D.text(p.online ? role : 'Нет связи', x + 2.4, y + 5, 3, { fill: D.DIM }); D.text(name, x + 2.4, y + 9.6, D.fit(name, side - 4.8, 3.6), { fill: p.color }); art(x + side / 2, y + 19.5); ctx.globalAlpha = 1; };
  card(pilot(), left, 'Крутит', (x, y) => D.wheel(x, y, 5.4, (phase === 'play' ? pilot().x : 0) * 1.4, pilot().color));
  const list = colors(map); card(keeper(), right, 'Держит двери', (x, y) => list.forEach((i, at) => D.key(x + (at - (list.length - 1) / 2) * 10.6, y, 4.2, i, !!(state.mask >> i & 1))));

  if (phase === 'intro') { // табличка с ролями на весь барабан
    ctx.globalAlpha = Math.min(1, state.wait * 3); D.box(vw / 2 - 40, vh / 2 - 17, 80, 34, 3, 'rgb(7 8 11 / .9)');
    D.text(state.level ? 'Меняемся!' : 'Поехали!', vw / 2, vh / 2 - 9.5, 5.2, { loud: true, align: 'center' });
    [[pilot(), 'крутит'], [keeper(), 'держит двери']].forEach(([p, what], i) => { const str = `${p.number}. ${p.name} ${what}`; D.text(str, vw / 2, vh / 2 + i * 8, D.fit(str, 72, 4.6), { fill: p.color, align: 'center' }); }); ctx.globalAlpha = 1;
  }
}

open(0);
Pult.loop((dt, time) => { if (dt) update(dt); draw(time); });
Pult.ready();
