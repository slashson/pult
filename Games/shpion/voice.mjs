// Что записать голосом диктора: npm run voice -- shpion. Звук ложится в папку voice.
// Записывает общий голос «Пульта», поэтому на время записи поставьте в «Голос.command» ту же ссылку, что в VOICE в public/sound.js.
import { SAY } from './public/sound.js';
export default Object.values(SAY);
