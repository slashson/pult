// Сборка игры: сцена, актёры, надписи, звук и ход партии. Правила лежат в game.js и rounds.js, числа в numbers.js,
// шаг «рассказ → рецепт партии» в cook.js. Его и заменит настоящая модель, если её подключат.
import { createStage } from './stage.js';
import { createCast } from './cast.js';
import { createHud } from './hud.js';
import { createSound } from './sound.js';
import { createView } from './view.js';
import { createPlaces } from './places.js';
import { createGame } from './game.js';
import { peek } from './cook.js';

const stage = createStage(document.getElementById('stage'));
let view = null,
  going = false;
const game = createGame(Pult, { event: (name, data) => view.event(name, data) });
const hud = createHud(document.getElementById('hud'), game),
  cast = createCast(stage, game),
  sound = createSound(Pult);
view = createView({ stage, cast, hud, sound, Pult });
view.game = game;
view.places = createPlaces(stage);

Pult.on('start', () => {
  going = true;
  game.start();
});
let clock = 0;
Pult.loop((dt, time) => {
  stage.calm = Pult.settings.calm;
  if (going && dt > 0) game.step(dt);
  const now = Pult.audio.context.currentTime,
    real = now - clock;
  clock = now;
  view.update(dt, time, real);
  stage.render();
});

Pult.pad({ type: 'notice', icon: 'mic', title: 'Придумывай рассказ', text: 'Кто там, что делает и где. Сейчас его и спросят' });
await Promise.all([
  document.fonts.load('800 60px "Unbounded"', 'Сочини Ёж wq'),
  document.fonts.load('700 40px "Golos Text"', 'Сочини Ёж wq'),
  document.fonts.load('500 40px "Golos Text"', 'Сочини Ёж wq'),
]).catch(() => {});
peek('кот ворует сыр'); // словарь разбирается один раз, лучше сейчас
stage.warm();
Pult.ready();
