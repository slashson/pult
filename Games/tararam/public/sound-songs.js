// Песни «Тарарама». Тема «Та-ра-рам»: пятая ступень, первая октавой выше и шестая (ре минор: ля ре | си-бемоль), потом то же на ступень выше и ещё выше.
//
// Песня: bpm, scale (лад, чтобы подбирать вторые голоса и ноты за сбор), swing [единица, доля первой ноты], band, parts, form (порядок частей), loop (с какой части повтор).
// band: on инструмент · as как читать строку · layer с какого слоя звучит ([0, 2] только на этих) · db громкость · pan · wet эхо · low нижняя нота · n сколько звуков в аккорде.
// Такты разделяет |, % повторяет прошлый такт, короткая строка идёт по кругу. Способы чтения:
//   hit   шаги ударных: X громко, x обычно, o тихо, запятая еле слышно, r дробь, точка молчит
//   stab  те же шаги, но всем аккордом; минус держит
//   arp   цифра это номер звука аккорда снизу
//   bass  1 тоника, 3 5 7 звуки аккорда, 8 октава, v квинта снизу, b и a подход к следующему аккорду снизу и сверху, x глухой удар
//   tune  ноты: a4/2 это ля первой октавы, две шестнадцатых. ' коротко, ! громко, запятая тихо, ^ подъезд, ~ съезд. @lead-2 вторит мелодии на две ступени ниже
import { bor } from './sound-song-bor.js';
import { gory } from './sound-song-gory.js';
import { disko } from './sound-song-disko.js';
import { chas } from './sound-song-chas.js';
import { map } from './sound-song-map.js';
import { borRun } from './sound-run-bor.js';
import { goryRun } from './sound-run-gory.js';
import { diskoRun } from './sound-run-disko.js';
import { final } from './sound-run-final.js';
export const SONGS = { map, bor, gory, disko, chas, borRun, goryRun, diskoRun, final };
export const BPM = Object.fromEntries(Object.entries(SONGS).map(([id, s]) => [id, s.bpm]));
