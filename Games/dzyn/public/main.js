// Соединяет правила (game.js), 3D-стол, надписи и звук
import { play } from './game.js';
import { stage } from './scene.js';
import { hud } from './hud.js';
import { sounds } from './sound.js';

let scene, words, noise;
const game = play(Pult, e => { scene?.event(e); words?.event(e); noise?.event(e); });
scene = stage(document.getElementById('world'), game, Pult.settings.calm); words = hud(game, scene); noise = sounds(game);
Pult.loop(dt => { game.tick(dt); scene.draw(dt); words.draw(dt); noise.draw(dt); });
Pult.ready();
