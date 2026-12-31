// Соединяет партию (game.js), 3D-студию, надписи и звук
import { play } from './game.js';
import { stage } from './scene.js';
import { hud } from './hud.js';
import { sounds } from './sound.js';

let scene, words, noise; const tell = e => { scene?.event(e); noise?.event(e); };
const game = play(Pult, { event: tell });
await Promise.all(['500 40px Unbounded', '600 40px Unbounded', '600 40px "Golos Text"'].map(f => document.fonts.load(f, 'Ва-банк 1'))); // цены и темы рисуются на картинках, им шрифт нужен сразу
scene = stage(document.getElementById('world'), game, Pult.settings.calm); words = hud(game, tell); noise = sounds(game);
Pult.loop(dt => { game.tick(dt); scene.draw(dt); words.draw(dt); noise.draw(dt); });
Pult.ready();
