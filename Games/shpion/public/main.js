// Соединяет партию (rules.js), сцену, надписи и звук
import { play } from './rules.js';
import { table } from './bots.js';
import { hud } from './hud.js';
import { stage } from './scene.js';
import { sounds } from './sound.js';

let scene, words, sound; const css = getComputedStyle(document.documentElement);
const seated = table(Pult, n => css.getPropertyValue(`--player-${n}`).trim()); // один или два телефона: остальные места займут боты
export const game = play(seated, {
  event(e) { sound?.event(e); scene?.event(e); },
  draw(dt) { words?.draw(); sound?.draw(dt); scene?.draw(dt); },
});
await Promise.all(['800 40px Unbounded', '700 40px "Golos Text"'].map(f => document.fonts.load(f, 'Шпион 1'))); // слова на картах и номера на фишках рисуются на картинках: шрифт нужен сразу
words = hud(game, Pult.players.length === 1); words.draw(); sound = sounds(game); scene = await stage(document.getElementById('world'), game, words, sound);
window.shpion = { game, scene }; Pult.ready();
