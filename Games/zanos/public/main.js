// «Занос»: телефон вместо руля. Здесь связываются пульты, правила, картинка и звук. Числа игры: numbers.js, правила: rules.js.
import { RACES, RIVALS } from './numbers.js';
import { Game } from './rules.js';
import { Driver, ROBOTS, LEVELS, next } from './bot.js';
import { Wheel, shape } from './wheel.js';
import { random } from './track.js';
import { Stage } from './stage.js';
import { Hud } from './hud.js';
import { Sound } from './sound.js';

// места раздаём один раз: кто-то уйдёт, а остальные останутся, где были
const seats = [...Pult.players], solo = seats.length === 1, { settings } = Pult;
const keys = !!seats[0]?.computer, seed = Math.floor(Math.random() * 1e9), rnd = random(seed);

/* ---------- кто едет: люди, а с одиночкой ещё и компьютеры ---------- */
// соперники подстраиваются под того, кто играет один
const COLORS = ['#ff9a3d', '#4fd8e8', '#8273ff', '#f8495d', '#adec97'],
  from = Math.max(0, Math.min(LEVELS.length - 1, Math.round(Pult.storage.get('level', 0)) || 0)); let level = from;
const robots = solo ? ROBOTS.slice(0, RIVALS).map((r, i) => ({ ...r, driver: new Driver({ skill: LEVELS[level][i], greed: r.greed }, rnd) })) : [];
const game = new Game([...seats.map(player => ({ player })), ...robots.map(r => ({ bot: r.driver }))], { seed, solo });
// tilt: датчик у телефона есть, палец на поле руля ничего не значит. quick: коснулись кнопки и сразу отпустили
const wheels = seats.map(() => new Wheel()), tilt = seats.map(() => false), quick = new Set();
// Номер, имя и цвет берём каждый раз заново: человек мог переименоваться или вернуться под другим номером
const who = i => {
  const p = seats[i]; if (p) return { number: p.number, name: p.name, color: p.color, away: game.cars[i].gone || !p.online };
  const free = [1, 2, 3, 4, 5].filter(n => n !== seats[0].number);
  return { number: free[i - 1], name: robots[i - 1].name, color: COLORS[free[i - 1] - 1] };
};

/* ---------- пульт: руль и «Занос», во время игры на телефоне ничего не меняется ---------- */
// Кнопка одна и та же под обоими большими пальцами: телефон держат двумя руками, жать можно любой. Клавиатуре хватает одной.
const BUTTONS = [{ id: 'drift', label: 'Занос' }, { id: 'left', label: 'Занос' }];
// Пульт один на всю партию: новый не заметил бы палец, который уже лежит на поле, и руль молчал бы, пока его не поднимут.
// Слова не задаём: телефон сам напишет «Держи как руль», а если наклона в нём нет, «Води пальцем».
function pads() { for (const p of seats) p.pad({ type: 'tilt', mode: 'wheel', buttons: p.computer ? BUTTONS.slice(0, 1) : BUTTONS }); }
Pult.on('press', ({ player }) => {
  const i = seats.indexOf(player); if (i < 0) return; quick.add(i); sound.event({ type: 'press', car: game.cars[i] }, stage); player.vibrate(18);
});
function steer(dt) {
  seats.forEach((p, i) => {
    const car = game.cars[i]; if (car.gone) return; if (p.x && !p.touching && !p.computer) tilt[i] = true;
    const finger = p.computer || p.touching && !tilt[i]; if (finger) wheels[i].reset();
    car.input.x = finger ? shape(p.x) : wheels[i].read(p.x, dt); car.input.hold = BUTTONS.some(b => p.isDown(b.id)) || quick.has(i);
  });
}
Pult.on('pause', () => { for (const w of wheels) w.reset(); }); // за паузу телефон могли повернуть как угодно

const BUZZ = { slide: 25, raise: 40, bank: [30, 40, 60], bump: 70, scrape: 45, off: [40, 40, 140], splash: 240, launch: 120,
  stunt: [40, 30, 40, 30, 90], flop: 180, land: 60, cone: 25, push: [60, 40, 60], burst: [120, 60, 120], finish: [80, 60, 80, 60, 160] };
let buzzAt = seats.map(() => ({}));
function buzz(e) {
  if (e.type === 'lamp' || e.type === 'go') { for (const p of Pult.players) p.vibrate(e.type === 'go' ? 160 : 40); return; }
  if (!BUZZ[e.type] || e.type === 'scrape' && e.speed < 2 || e.type === 'bump' && e.power < .4) return; // слабых касаний много, от них рука немеет
  for (const car of e.type === 'bump' ? [e.car, e.other] : [e.car]) {
    const p = seats[car?.seat], last = buzzAt[car?.seat]; if (!p || car.gone || game.time - (last[e.type] ?? -9) < .3) continue;
    last[e.type] = game.time; p.vibrate(BUZZ[e.type]);
  }
}

/* ---------- люди уходят и возвращаются ---------- */
Pult.on('leave', ({ player }) => { // машину дальше ведёт компьютер, чтобы дорога не опустела, но в итогах её нет
  const i = seats.indexOf(player); if (i < 0) return; game.leave(i, new Driver({ skill: 0, greed: .5 }, rnd)); if (!Pult.players.length) finish();
});

/* ---------- конец партии ---------- */
let over = false, best = Number(Pult.storage.get('best', 0)) || 0; const oldBest = best; // рекорд до этой партии
const place = car => 1 + game.cars.filter(c => c.score > car.score).length,
  number = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0'), count = n => `${number(n)} ${Pult.plural(n, ['очко', 'очка', 'очков'])}`;
function record(e) { // рекорд пишем сразу: выйти могут в любую секунду
  if (e.car.bot || e.points <= best) return; e.record = best >= 300; best = e.points; Pult.storage.set('best', best);
}
function finish() {
  if (over) return; over = true; sound.quiet();
  const here = seats.map((p, i) => ({ name: p.name, best: game.cars[i].gone ? 0 : game.cars[i].best })).sort((a, b) => b.best - a.best)[0],
    text = here.best < 100 ? '' : here.best > oldBest && here.best === best ? `Новый рекорд заноса${solo ? '' : `, ${here.name}`}: ${count(best)}`
      : `Лучший занос${solo ? '' : `, ${here.name}`}: ${count(here.best)}. Рекорд: ${number(best)}`;
  if (solo) {
    const n = place(game.cars[0]);
    return Pult.finish({ win: n === 1, title: n === 1 ? 'Первое место!' : `${n} место из ${game.cars.length}`, text,
      stats: [...game.cars].sort((a, b) => b.score - a.score).map(c => ({ label: `${place(c)}. ${who(c.seat).name}`, value: count(c.score) })) });
  }
  const left = Pult.players.filter(p => seats.includes(p)); // остался один, остальные ушли: сравнивать не с кем, заголовок даём сами
  Pult.finish({ scores: left.map(p => ({ player: p, score: game.cars[seats.indexOf(p)].score })), unit: ['очко', 'очка', 'очков'], text,
    ...(left.length === 1 && { title: `Победа: ${left[0].name}` }) });
}

/* ---------- события правил расходятся по экрану, звуку и телефонам ---------- */
function adapt(last) { // соперники играют то сильнее, то слабее, чтобы одному было с кем бороться
  level = next(level, from, game.cars.map(c => c.score), last); Pult.storage.set('level', level);
  robots.forEach((r, i) => r.driver.train(LEVELS[level][i]));
}
function react(e) {
  if (e.type === 'bank') record(e);
  stage.react(e, game); hud.event(e); sound.event(e, stage); buzz(e);
  if (e.type !== 'phase') return;
  if (e.phase === 'intro') sound.music(game.race - 1, game.race === RACES);
  if (solo && (e.phase === 'results' || e.phase === 'final')) adapt(e.phase === 'final');
  if (e.phase === 'end') finish();
}

/* ---------- запуск ---------- */
const stage = new Stage(document.getElementById('view'), game,
  { settings, solo, tones: game.cars.map((_, i) => who(i).color), memory: Pult.storage.get('quality', null), save: q => Pult.storage.set('quality', q) });
const hud = new Hud(game, who, { settings, solo, keys, points: n => Pult.plural(n, ['очко', 'очка', 'очков']) }), sound = new Sound({ solo });
let drawn = false;
Pult.loop(dt => {
  game.cars.forEach((_, i) => { const p = who(i); stage.dress(i, p.color, p.number); });
  if (over) return; // последний кадр с победителем остаётся на экране, пока поверх не лягут итоги
  if (dt) {
    const before = game.time; steer(dt); game.step(dt); if (game.time !== before) quick.clear(); // на быстром экране бывают кадры без шага правил
    for (const e of game.events.splice(0)) react(e); if (over) return;
  }
  stage.step(game, dt); hud.step(stage, dt); sound.step(game, stage);
  // в проверке на один кадр экрана приходится много шагов, рисуем один раз
  if (!drawn) { drawn = true; queueMicrotask(() => { drawn = false; stage.draw(); }); }
});
Pult.on('start', () => game.start());
sound.load(game.cars.length);
await Promise.all([document.fonts.load('800 64px Unbounded', 'СТАРТ 1234'), document.fonts.ready]);
stage.warm(game); pads(); Pult.ready();
