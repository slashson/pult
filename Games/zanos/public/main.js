// «Занос»: телефон вместо руля. Здесь связываются пульты, правила, картинка и звук. Числа игры: numbers.js, правила: rules.js.
import { RACES, RIVALS } from './numbers.js';
import { Game } from './rules.js';
import { Driver, ROBOTS, LEVELS } from './bot.js';
import { Wheel, shape } from './wheel.js';
import { random } from './track.js';
import { Stage } from './stage.js';
import { Hud } from './hud.js';
import { Sound } from './sound.js';

// места раздаём один раз: кто-то уйдёт, а остальные останутся, где были
const seats = [...Pult.players], solo = seats.length === 1, { calm } = Pult.settings;
const keys = !!seats[0]?.computer, seed = Math.floor(Math.random() * 1e9), rnd = random(seed);

/* ---------- кто едет: люди, а с одиночкой ещё и компьютеры ---------- */
// соперники подстраиваются под того, кто играет один
const COLORS = ['#ff9a3d', '#4fd8e8', '#8273ff', '#f8495d', '#adec97'], saved = Pult.storage.get('level', 0),
  level = Number.isInteger(saved) ? Math.max(0, Math.min(LEVELS.length - 1, saved)) : 0;
const robots = solo ? ROBOTS.slice(0, RIVALS).map((r, i) => ({ ...r, driver: new Driver({ skill: LEVELS[level][i], greed: r.greed }, rnd) })) : [];
const game = new Game([...seats.map(player => ({ player })), ...robots.map(r => ({ bot: r.driver }))], { seed, solo });
const wheels = seats.map(() => new Wheel()), quick = new Set(); // quick: коснулись кнопки и сразу отпустили
// Номер, имя и цвет берём каждый раз заново: человек мог переименоваться или вернуться под другим номером
const who = i => {
  const p = seats[i]; if (p) return { number: p.number, name: p.name, color: p.color, away: game.cars[i].gone || !p.online };
  const free = [1, 2, 3, 4, 5].filter(n => n !== seats[0].number);
  return { number: free[i - 1], name: robots[i - 1].name, color: COLORS[free[i - 1] - 1] };
};

/* ---------- пульт: руль и одна кнопка, во время игры на телефоне ничего не меняется ---------- */
let pad = -1;
// новый key на каждый заезд: руль снова считает ровным то, как телефон держат сейчас
function pads(n) {
  if (n === pad) return; pad = n;
  for (const p of Pult.players) p.pad({ type: 'tilt', mode: 'wheel', key: `race-${n}`, title: p.computer ? 'Руль' : 'Держи как руль', icon: 'tilt',
    buttons: [{ id: 'drift', label: 'Занос' }] });
}
Pult.on('press', ({ player }) => {
  const i = seats.indexOf(player); if (i < 0) return; quick.add(i); sound.event({ type: 'press', car: game.cars[i] }, stage); player.vibrate(18);
});
function steer(dt) {
  seats.forEach((p, i) => {
    const car = game.cars[i]; if (car.gone) return; const finger = p.touching || p.computer; if (finger) wheels[i].reset();
    car.input.x = finger ? shape(p.x) : wheels[i].read(p.x, dt); car.input.hold = p.isDown('drift') || quick.has(i);
  });
  quick.clear();
}

const BUZZ = { slide: 25, raise: 40, bank: [30, 40, 60], bump: 70, scrape: 45, off: [40, 40, 140], splash: 240, launch: 120,
  stunt: [40, 30, 40, 30, 90], flop: 180, land: 60, cone: 25, push: [60, 40, 60], burst: [120, 60, 120], finish: [80, 60, 80, 60, 160] };
let buzzAt = seats.map(() => ({}));
function buzz(e) {
  if (e.type === 'lamp' || e.type === 'go') { for (const p of Pult.players) p.vibrate(e.type === 'go' ? 160 : 40); return; }
  if (!BUZZ[e.type] || e.type === 'scrape' && e.speed < 2) return;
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
let over = false; const oldBest = Pult.storage.get('best', 0); // рекорд до этой партии
const place = car => 1 + game.cars.filter(c => c.score > car.score).length,
  number = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0'), count = n => `${number(n)} ${Pult.plural(n, ['очко', 'очка', 'очков'])}`;
function record() { // рекорд пишем сразу после каждого заезда: выйти могут в любую секунду
  const best = Pult.storage.get('best', 0), top = Math.max(...seats.map((p, i) => game.cars[i].gone ? 0 : Math.max(0, game.cars[i].best)));
  if (top > best) Pult.storage.set('best', top);
}
function finish() {
  if (over) return; over = true; record(); sound.quiet();
  const here = seats.map((p, i) => ({ name: p.name, best: game.cars[i].gone ? 0 : game.cars[i].best })).sort((a, b) => b.best - a.best)[0],
    text = here.best < 100 ? '' : here.best > oldBest ? `Новый рекорд заноса${solo ? '' : `, ${here.name}`}: ${count(here.best)}`
      : `Лучший занос${solo ? '' : `, ${here.name}`}: ${count(here.best)}. Рекорд: ${number(oldBest)}`;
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
function react(e) {
  stage.react(e, game); hud.event(e); sound.event(e, stage); buzz(e);
  if (e.type !== 'phase') return;
  if (e.phase === 'intro') { pads(game.race); sound.music(game.race - 1, game.race === RACES); }
  if (e.phase === 'results') record();
  if (e.phase === 'final' && solo) {
    const [me, ...others] = game.cars, n = place(me),
      step = n === 4 ? -1 : n > 1 ? 0 : me.score > 1.25 * Math.max(...others.map(c => c.score)) ? 2 : 1;
    Pult.storage.set('level', Math.max(0, Math.min(LEVELS.length - 1, level + step)));
  }
  if (e.phase === 'end') finish();
}

/* ---------- запуск ---------- */
const stage = new Stage(document.getElementById('view'), game,
  { calm, solo, tones: game.cars.map((_, i) => who(i).color), level: Math.min(3, Pult.storage.get('quality', 3) + 1) });
const hud = new Hud(game, who, { solo, calm, keys, points: n => Pult.plural(n, ['очко', 'очка', 'очков']) }), sound = new Sound({ solo, calm });
let drawn = false, quality = stage.level;
Pult.loop(dt => {
  game.cars.forEach((_, i) => { const p = who(i); stage.dress(i, p.color, p.number); });
  if (dt && !over) { steer(dt); game.step(dt); for (const e of game.events.splice(0)) react(e); }
  stage.step(game, dt); hud.step(stage, dt); sound.step(game, stage);
  if (stage.level !== quality) Pult.storage.set('quality', quality = stage.level);
  // в проверке на один кадр экрана приходится много шагов, рисуем один раз
  if (!drawn) { drawn = true; queueMicrotask(() => { drawn = false; stage.draw(); }); }
});
Pult.on('start', () => game.start());
sound.load(game.cars.length);
await Promise.all([document.fonts.load('800 64px Unbounded', 'СТАРТ 1234'), document.fonts.ready]);
stage.warm(game); pads(0); Pult.ready();
