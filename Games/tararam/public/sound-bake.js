// Одна дверь ко всем заготовкам: имя → [{ midi, data }]
import { bakeDrum, DRUM_NAMES } from './sound-drums.js';
import { bakeFx, bakeSpace, FX_NAMES } from './sound-fx.js';
import { bakeTone, TONE_NAMES } from './sound-tones.js';
import { bakeVoice, VOICE_NAMES } from './sound-voices.js';

const BAKERS = [[TONE_NAMES, bakeTone], [DRUM_NAMES, bakeDrum], [FX_NAMES, bakeFx], [VOICE_NAMES, bakeVoice], [['hall', 'room'], bakeSpace]];
export const TONES = new Set(TONE_NAMES);
export { DRUM_NAMES, FX_NAMES, TONE_NAMES, VOICE_NAMES };
export function bake(name, sr) { const found = BAKERS.find(([names]) => names.includes(name)); if (!found) throw new Error(`Нет звука ${name}`); return found[1](name, sr); }
