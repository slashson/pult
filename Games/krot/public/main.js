// Соединяет партию (game.js), сцену, надписи и звук
import { play } from './game.js';
import { stage } from './scene.js';
import { hud } from './hud.js';
import { sounds } from './sound.js';

let scene, words, noise;
export const game = play(Pult, { // export: проверкам, чтобы видели то же, что экран
  event(e) { scene?.event(e); words?.event(e); noise?.event(e); },
  draw(game, dt) { scene?.draw(dt); words?.draw(); noise?.draw(dt); },
});
await Promise.all(['800 40px Unbounded', '700 40px "Golos Text"'].map(f => document.fonts.load(f, 'Крот 1'))); // таблички с номерами рисуются на картинках, им шрифт нужен сразу
scene = stage(document.getElementById('world'), game, Pult.settings.calm); words = hud(game); noise = sounds(game);
Pult.ready();
