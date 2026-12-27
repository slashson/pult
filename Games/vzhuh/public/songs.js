// Двенадцать своих мелодий и их сведение. Ноты записаны словами, инструменты синтезируются здесь же, файлов нет.
// Мелодия: такты через «|», в такте восемь восьмых. «g5*2» нота на две восьмые, «-» пауза. Гармония: аккорд на такт или два через пробел.
import { random } from './track.js';

export const RATE = 32000;
const TAU = Math.PI * 2, hz = n => 440 * 2 ** ((n - 69) / 12), KEYS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const key = s => KEYS[s[0].toLowerCase()] + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0);

// minor: лад для фанфары последнего круга. form: по восемь тактов. lead: кто ведёт мелодию, second: кто подпевает терцией ниже, более полный состав: full
// mix: громкость баса, аккордов, мелодии и ударных. gain: общая, подобрана по замерам, чтобы все песни были вровень
// drums: шестнадцать долей такта, цифра это сила удара
export const SONGS = [
  { id: 'menu', bpm: 108, swing: .1, back: 'strum', root: 60, gain: 1.35, mix: [.68, 1.05, 1.15, .8],
    a: ['C|Am|F|G|C|E7|F G|C',
      'e5*2 g5 a5 - g5 e5*2|c5 e5 a5*3 g5*3|a5*2 c6 a5 - f5 a5*2|g5 a5 b5 g5 d5*4|e5*2 g5 c6 - b5 g5*2|g#5 b5 e6*3 d6*3|c6 a5 f5 a5 b5 g5 d5 f5|e5*2 c5*2 -*4'],
    b: ['Am|Em|F|C|Dm|Fm|C|G7',
      'c6*3 b5 a5*4|b5*3 a5 g5*4|a5 g5 f5 a5 c6*4|g5*2 e5*2 g5*4|f5 a5 d6*2 c6 a5 f5*2|ab5*3 f5 c6*4|g5 c6 e6*2 d6 c6 g5*2|b5*2 a5*2 g5*2 -*2'],
    form: [{ part: 'a', lead: 'whistle' }, { part: 'b', lead: 'bell', second: 'uke', full: true }],
    drums: { soft: '6.......5.......', brush: '..3.6..3..3.6.3.', wood: '......3.......2.' } },
  { id: 'dacha', bpm: 170, swing: 0, back: 'polka', root: 67, gain: 1.44, mix: [.6, 1.35, 1.35, .45],
    a: ['G|G|C|D7|G|B7 Em|C D7|G',
      'd6*2 b5 d6 g5*2 b5 a5|g5 d5 e5 g5 a5*2 b5*2|e6*2 c6 e6 g5*2 c6 b5|a5 f#5 d5 f#5 a5*2 -*2|d6*2 b5 d6 g5*2 b5 d6|d#6 f#5 b5 d#6 e6*2 b5*2|e6 c6 g5 c6 d6 c6 a5 f#5|g5*2 g5 b5 g5*2 -*2'],
    b: ['Em|B7|Em|G|Am|Em|A7|D7',
      'b5*3 a5 g5*2 e5*2|f#5*3 g5 a5*2 f#5*2|g5*2 b5*2 e6*3 d6|d6*2 b5*2 g5*4|c6*3 b5 a5*2 e5*2|b5*3 a5 g5*2 e5*2|c#6 b5 a5 g5 e5*2 a5*2|a5 b5 c6 a5 f#5 d5 e5 f#5'],
    form: [{ part: 'a', lead: 'balalaika' }, { part: 'a', lead: 'accordion', second: 'balalaika', full: true }, { part: 'b', lead: 'accordion' }, { part: 'b', lead: 'balalaika', second: 'accordion', full: true }],
    drums: { kick: '8...7...8...7...', snare: '..4...5...4...56', wood: '5.23..2.5.2.3.2.', tamb: '..4...4...4...4.', clap: '....4.......4...' } },
  // Памп-трек летом: свист, укулеле, хлопки и велосипедный звонок
  { id: 'bugry', bpm: 168, swing: .12, back: 'strum', root: 65, gain: .97, mix: [.72, 1.15, 1.2, .62],
    a: ['F|Dm|Bb|C|F|Dm|Bb C|F',
      'c5 f5 a5*2 g5 f5 a5*2|d6*2 a5 f5 a5*2 -*2|bb5*2 a5 bb5 d6*2 bb5*2|c6*2 g5 e5 g5*4|c5 f5 a5*2 c6 a5 f5*2|d6 d6 c6 a5 f5*2 a5*2|bb5 d6 bb5 g5 c6 bb5 g5 e5|f5*2 a5 c6 f5*2 -*2'],
    b: ['Bb|C|Am|Dm|Gm|C|F|C7',
      'd6*3 c6 bb5*2 f5*2|e6*3 d6 c6*2 g5*2|c6 e6 c6 a5 e5*4|d6 f6 d6 a5 f5*4|g5 bb5 d6*2 g6*2 f6 d6|e6*2 c6 e6 g6*2 e6*2|f6*3 c6 a5*2 f5*2|bb5 g5 e5 g5 c6*4'],
    form: [{ part: 'a', lead: 'whistle' }, { part: 'a', lead: 'surf', second: 'whistle', full: true }, { part: 'b', lead: 'whistle', second: 'uke' }, { part: 'b', lead: 'brass', second: 'whistle', full: true }],
    drums: { kick: '8...5.6.8...5...', clap: '....7.......7...', brush: '..4...4...4...4.', wood: '5..3..4.5..3..4.', tamb: '..5...5...5...5.', clink: '..........5.5...' } },
  { id: 'kitchen', bpm: 164, swing: .24, back: 'walk', root: 62, minor: true, gain: 1, mix: [.56, 2, 1.25, .8],
    a: ['Dm|Dm|Gm|A7|Dm|Bb7|Gm A7|Dm',
      'a5 - f5 d5 - g#5 a5*2|- a5 d6 a5 g#5*2 d5*2|bb5 - g5 d5 - a5 bb5*2|- c#6 e6 c#6 bb5*2 a5*2|d6 - a5 f5 - c#6 d6*2|- d6 f6 d6 ab5*2 bb5*2|g5 bb5 d6 bb5 c#6 a5 g5 e5|d5*2 - g#5 a5 - -*2'],
    b: ['F|D7|Gm|C7|F7|Bb|G7|A7',
      'c6*3 a5 f5*2 a5*2|c6*3 a5 f#5*4|bb5*3 g5 d5*2 g5*2|bb5 a5 g5 e5 c5*4|a5 c6 f6 c6 eb6*2 c6*2|d6*3 bb5 f5*2 bb5*2|b5 d6 f6 d6 b5*2 g5*2|- a5 bb5 b5 c#6*2 e6*2'],
    form: [{ part: 'a', lead: 'clarinet' }, { part: 'a', lead: 'glass', second: 'clarinet', full: true }, { part: 'b', lead: 'brass' }, { part: 'b', lead: 'clarinet', second: 'brass', full: true }],
    drums: { soft: '8...4...8...4...', hat: '5...6.4.5...6.4.', snare: '....6.......6..3', clink: '......5.....3...', pot: '..............4.' } },
  { id: 'elka', bpm: 180, swing: 0, back: 'drive', root: 69, minor: true, gain: 1.05, mix: [.72, 1.2, 1.15, .52],
    a: ['Am|F|C|G|Am|F|Dm E|Am',
      'e6 a5 c6 e6 d6*2 c6 b5|c6 a5 f5 a5 c6*2 a5*2|g5 c6 e6 g6 e6*2 d6 c6|d6 b5 g5 b5 d6*4|e6 a5 c6 e6 a6*2 g6 e6|f6 e6 c6 a5 f6*2 e6*2|d6 f6 d6 a5 b5 e6 g#5 b5|a5*2 e5 a5 c6*2 -*2'],
    b: ['F|G|Em|Am|F|G|C|E7',
      'a5*3 c6 f6*4|g6*3 f6 d6*4|e6*3 g6 b5*4|c6*2 d6*2 e6*4|a5*3 c6 f6*3 g6|a6*2 g6*2 d6*4|e6*2 g6*2 c6*4|b5 d6 e6 g#6 b6*2 g#6*2'],
    form: [{ part: 'a', lead: 'bell' }, { part: 'a', lead: 'bell', second: 'synth', full: true }, { part: 'b', lead: 'synth' }, { part: 'b', lead: 'synth', second: 'bell', full: true }],
    drums: { kick: '8...8...8...8...', snare: '....7.......7...', sleigh: '5.3.4.3.5.3.4.3.', hat: '..4...4...4...4.' } },
  // Ночной драйв: фанковый бас, щипки в слабую долю
  { id: 'parking', bpm: 150, swing: .08, back: 'funk', root: 64, minor: true, gain: 1.2, mix: [.9, 1.4, 1.15, .58],
    a: ['Em7|A7|Em7|A7|C|D|Em7|B7',
      'e5 - g5 a5 - b5 a5 g5|a5*3 g5 e5*2 c#5*2|e5 - g5 a5 - b5 d6 b5|c#6*3 b5 a5*2 g5 a5|g5*2 e5 g5 c6*2 b5 a5|a5*2 f#5 a5 d6*2 c6 a5|b5 - b5 a5 g5 - e5 d5|d#5 f#5 a5 f#5 b5*2 -*2'],
    b: ['Am7|D7|G|C|Am7|B7|Em7|Em D',
      'c6*3 b5 a5 - e5 g5|f#5*3 a5 c6*2 a5*2|b5*3 a5 g5 - d5 g5|e5*3 g5 c6*2 g5*2|a5 c6 e6*2 d6 c6 a5*2|b5 d#6 f#6*2 e6 d#6 b5*2|e6 - b5 g5 - b5 d6 b5|e6*2 d6 b5 a5 f#5 d5*2'],
    form: [{ part: 'a', lead: 'clav' }, { part: 'a', lead: 'brass', second: 'clav', full: true }, { part: 'b', lead: 'synth' }, { part: 'b', lead: 'brass', second: 'synth', full: true }],
    drums: { kick: '8..5..6.8.4..5..', snare: '....8..2.2..8..3', hat: '5.3.5.3.5.3.5.35', clap: '....4.......4...', wood: '..3..2....3..2..' } },
  // Лето: ска со щипком на каждую слабую долю, гитара частым боем
  { id: 'aqua', bpm: 176, swing: 0, back: 'ska', root: 62, gain: .95, mix: [.6, 1.4, 1.45, .6],
    a: ['D|G|A|D|Bm|G|Em A|D',
      'd5 f#5 a5*2 f#5 a5 d6*2|b5*3 a5 g5*2 b5*2|c#6*2 b5 a5 e5*2 a5*2|f#5*2 a5 f#5 d5*2 -*2|b5 d6 f#6*2 e6 d6 b5*2|d6*3 b5 g5*2 b5*2|e5 g5 b5 g5 a5 c#6 e6*2|d6*2 a5 f#5 d5*2 -*2'],
    b: ['G|A|F#m|Bm|G|A|D|A7',
      'b5 - b5 d6 - b5 g5*2|c#6 - c#6 e6 - c#6 a5*2|f#6*2 c#6 a5 f#5*2 a5*2|b5*2 d6 b5 f#5*4|g5 b5 d6 g6 f#6 d6 b5*2|e6 c#6 a5 c#6 e6*2 g6*2|f#6*3 e6 d6*2 a5*2|g5 a5 c#6 e6 a5*4'],
    form: [{ part: 'a', lead: 'surf' }, { part: 'a', lead: 'brass', second: 'surf', full: true }, { part: 'b', lead: 'brass', second: 'brass' }, { part: 'b', lead: 'surf', second: 'brass', full: true }],
    drums: { kick: '8...6...8...6...', snare: '....7.......7..3', hat: '..6...6...6...6.', tamb: '4.3.4.3.4.3.4.3.', clink: '..........4...3.' } },
  // Неон: пульсирующий бас, широкие аккорды, большой хлопок на вторую и четвёртую
  { id: 'roofs', bpm: 156, swing: 0, back: 'wave', root: 66, minor: true, gain: 1.2, mix: [.95, 1.45, 1.15, .52],
    a: ['F#m|F#m|D|E|Bm|D|E|C#7',
      'c#6*3 a5 f#5*2 a5*2|b5 a5 - f#5 a5*4|d6*3 a5 f#5*2 d6*2|b5*2 g#5 b5 e6*4|d6 c#6 b5*2 f#5*2 b5*2|a5*3 f#5 d6*2 c#6 a5|b5 c#6 d6 b5 g#5*2 e5*2|f5*2 g#5*2 b5*2 c#6*2'],
    b: ['D|E|C#m|F#m|D|E|A|C#7',
      'f#6*3 e6 d6*2 a5*2|e6*3 d6 b5*2 g#5*2|e6*2 c#6*2 g#5*2 c#6*2|a5 c#6 f#6*2 c#6*4|f#6 e6 d6 a5 f#6*2 a6*2|g#6*3 e6 b5*4|a5 c#6 e6 a6 e6*2 c#6*2|b5*2 g#5*2 f5*2 c#6*2'],
    form: [{ part: 'a', lead: 'neon' }, { part: 'a', lead: 'neon', second: 'bell', full: true }, { part: 'b', lead: 'synth' }, { part: 'b', lead: 'neon', second: 'synth', full: true }],
    drums: { kick: '8...8...8...8...', snare: '....8.......8...', clap: '....6.......6.3.', hat: '3.6.3.6.3.6.3.64' } },
  // Бой: басы галопом, большие барабаны
  { id: 'volcano', bpm: 188, swing: 0, back: 'battle', root: 62, minor: true, gain: .92, mix: [.95, 1.7, 1.5, .42],
    a: ['Dm|Dm|Bb|A7|Dm|Gm|A7|Dm',
      'd5 d5 f5 a5 d6*2 a5*2|c6 - bb5 a5 - f5 d5*2|bb5 bb5 d6 f6 d6*2 bb5*2|c#6*3 a5 e5*2 g5*2|d6 d6 f6 d6 a5*2 f5*2|g5 bb5 d6 f6 g6*2 d6*2|e6*2 c#6 a5 g5 a5 c#6 e6|d6*2 - a5 d5*2 -*2'],
    b: ['Gm|Dm|Eb|Bb|Gm|Dm|E7|A7',
      'd6*4 bb5*2 g5*2|f6*3 e6 d6*2 a5*2|g6*3 f6 eb6*2 bb5*2|d6*2 f6 d6 bb5*4|bb5 a5 g5 bb5 d6*2 g6*2|f6 e6 d6 f6 a6*4|g#6*2 e6 d6 b5*2 e6*2|c#6 e6 a5 c#6 g6 e6 c#6 a5'],
    form: [{ part: 'a', lead: 'brass' }, { part: 'a', lead: 'synth', second: 'brass', full: true }, { part: 'b', lead: 'brass', second: 'brass' }, { part: 'b', lead: 'neon', second: 'brass', full: true }],
    drums: { kick: '8..68..68..68.6.', snare: '....7..2....7.34', drum: '7..4..5.7..4.5.6', hat: '5.3.5.3.5.3.5.3.' } },
  // Космос: игровой автомат, быстрые переборы, светлый лад
  { id: 'orbit', bpm: 172, swing: 0, back: 'arcade', root: 67, gain: 1.05, mix: [.68, 1.1, 1.15, .6],
    a: ['C|D|Bm|Em|C|D|G|G',
      'g5 c6 e6 c6 g6*2 e6*2|f#6*3 e6 d6*2 a5*2|d6 b5 f#5 b5 d6*2 f#6*2|e6*3 b5 g5*4|e6 - e6 d6 c6 - g5 c6|d6 - d6 e6 f#6 - a6 f#6|g6*2 d6 b5 g5 b5 d6*2|g6*2 - d6 b5*2 -*2'],
    b: ['Eb|F|Dm|Gm|Eb|F|G|D7',
      'bb5*3 g5 eb6*4|c6*3 a5 f6*4|a5 d6 f6 d6 a6*2 f6*2|g6*2 d6*2 bb5*4|g6 f6 eb6 bb5 g6*2 eb6*2|a6 g6 f6 c6 a6*2 f6*2|b6*2 g6*2 d6*4|c6 d6 f#6 a6 c7*2 a6*2'],
    form: [{ part: 'a', lead: 'chip' }, { part: 'a', lead: 'chip', second: 'bell', full: true }, { part: 'b', lead: 'synth' }, { part: 'b', lead: 'chip', second: 'synth', full: true }],
    drums: { kick: '8...7...8...7..4', snare: '....7.......7...', hat: '..5...5...5...53', clink: '4.....3...4.....', clap: '....3.......3...' } },
  // Домашняя вечеринка: прямая бочка, а в припеве поздравляют Birthday Princess, на четыре четверти
  { id: 'dimos', bpm: 166, swing: 0, back: 'drive', root: 60, gain: 1.16, mix: [.75, 1.2, 1.15, .56],
    a: ['C|Am|F|G|C|Am|Dm G|C',
      'c6*2 g5 c6 - e6 d6 c6|a5*2 e5 a5 c6*2 b5 a5|f5 a5 c6*2 a5 c6 f6*2|d6*3 b5 g5*2 b5*2|c6*2 g5 c6 - e6 g6 e6|c6 b5 a5*2 e6*2 c6*2|d6 f6 d6 a5 b5 d6 f6 b5|c6*2 e6 c6 g5*2 -*2'],
    b: ['C|G|G7|C|C|F|C G|C',
      'g5 g5 a5*2 g5*2 c6*2|b5*4 d6 b5 g5*2|g5 g5 a5*2 g5*2 d6*2|c6*4 e6 c6 g5*2|g5 g5 g6*2 e6*2 c6*2|b5*2 a5*4 -*2|f6 f6 e6*2 c6*2 d6*2|c6*2 g5 a5 b5*2 -*2'],
    form: [{ part: 'a', lead: 'neon' }, { part: 'a', lead: 'synth', second: 'neon', full: true }, { part: 'b', lead: 'bell' }, { part: 'b', lead: 'brass', second: 'bell', full: true }],
    drums: { kick: '8...8...8...8...', clap: '....7.......7.3.', hat: '..6...6...6...6.', tamb: '4.3.4.3.4.3.4.35', clink: '......4.......5.' } },
  { id: 'results', bpm: 138, swing: .12, back: 'march', root: 70, gain: 1.22, mix: [.65, 1.7, 1.1, .65],
    a: ['Bb|Eb|F7|Bb|Gm|Eb|Cm F7|Bb',
      'f5 f5 bb5*2 d6*2 bb5*2|eb6*3 d6 bb5*2 g5*2|c6 c6 eb6*2 a5*2 c6*2|d6*3 c6 bb5*2 -*2|bb5 d6 g6*2 f6*2 d6*2|eb6*3 f6 g6*2 eb6*2|c6 eb6 g6 eb6 c6 a5 f5 a5|bb5*2 bb5 bb5 bb5*2 -*2'],
    b: ['Eb|Bb|F|Gm|Eb|Bb|C7|F7',
      'g5*2 bb5 eb6 - d6 bb5*2|f5*2 bb5 d6 - c6 bb5*2|a5*2 c6 f6 - e6 c6*2|d6*3 bb5 g5*4|g5*2 bb5 eb6 - f6 g6*2|f6*2 d6*2 bb5*4|e6*2 g6 e6 bb5*2 c6*2|a5 c6 eb6 f6 a5*4'],
    form: [{ part: 'a', lead: 'brass', second: 'brass', full: true }, { part: 'b', lead: 'bell', second: 'clarinet' }],
    drums: { kick: '8.......8..5....', snare: '....7..3....7.34', tamb: '4.3.4.3.4.3.4.3.', clap: '....4.......4...' } },
];

export function parseChord(s) {
  const root = key(s), kind = s.slice(1).replace(/^[#b]/, '');
  return { root, tones: { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10] }[kind].map(n => (root + n) % 12) };
}
export function parsePart([chords, tune]) {
  const bars = chords.split('|').map(b => b.split(' ').map(parseChord)), notes = [];
  tune.split('|').forEach((bar, b) => {
    let at = 0;
    for (const word of bar.split(' ')) {
      const [name, long = 1] = word.split('*'), n = +long;
      if (name !== '-') notes.push({ at: b * 8 + at, long: n, n: key(name) + 12 * (+name.at(-1) + 1), chord: bars[b][at >= 4 && bars[b][1] ? 1 : 0] });
      at += n;
    }
    if (at !== 8) throw new Error(`Такт ${b + 1}: «${bar}», восьмых ${at}`);
  });
  return { bars, notes };
}

/* ---------- инструменты: короткие образцы, высоту даёт скорость ---------- */
let kitReady = null;
const pause = () => new Promise(r => setTimeout(r));
export const kit = () => kitReady ??= makeKit();
async function makeKit() {
  const rnd = random(11), white = () => rnd() * 2 - 1, out = {};
  const put = (name, seconds, f, fill) => {
    const buffer = new AudioBuffer({ length: Math.ceil(seconds * RATE), sampleRate: RATE }), d = buffer.getChannelData(0); fill(d);
    let top = 0; for (const v of d) top = Math.max(top, Math.abs(v));
    const n = d.length, fade = Math.min(400, n >> 2); for (let i = 0; i < n; i++) d[i] *= Math.min(1, (n - i) / fade) / (top || 1);
    out[name] = { buffer, f };
  };
  // Щипок: струна из шума, который бегает по кругу и глохнет
  const string = (d, f, soft, keep) => {
    const size = RATE / f - .5, n = Math.floor(size), part = size - n, line = new Float32Array(n + 1); let low = 0;
    for (let i = 0; i <= n; i++) line[i] = low += (white() - low) * soft;
    for (let i = 0, p = 0, last = 0; i < d.length; i++) {
      const v = line[p], q = line[(p + 1) % (n + 1)], x = v * part + q * (1 - part); d[i] += v; line[p] = keep * (x + last) / 2; last = x; p = (p + 1) % (n + 1);
    }
  };
  const ring = (d, f, list) => { for (const [ratio, volume, time] of list) for (let i = 0; i < d.length; i++) d[i] += Math.sin(TAU * f * ratio * i / RATE) * volume * Math.exp(-i / RATE / time); };
  // Шум через простую обрезку низа: high от 0 (всё) до 1 (только верх)
  const hiss = (d, volume, time, high, from = 0) => { let low = 0; for (let i = from; i < d.length; i++) { const w = white(); low += (w - low) * high; d[i] += (w - low) * volume * Math.exp(-(i - from) / RATE / time); } };
  for (const f of [220, 440, 880]) {
    put(`balalaika${f}`, .7, f, d => { string(d, f, .85, .994); string(d, f * 1.004, .85, .994); });
    put(`uke${f}`, .8, f, d => string(d, f, .35, .991)); await pause();
  }
  put('bell', 1.5, 880, d => ring(d, 880, [[1, 1, .42], [2.76, .5, .2], [5.4, .22, .08], [2, .2, .3]]));
  put('glass', .9, 880, d => ring(d, 880, [[1, 1, .22], [2.32, .5, .16], [4.25, .35, .09], [6.63, .2, .04]])); await pause();
  put('pizz', .7, 110, d => { ring(d, 110, [[1, 1, .26], [2, .6, .15], [3, .35, .09], [4, .18, .05]]); hiss(d, .3, .006, .05); });
  put('kick', .32, 0, d => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE; p += TAU * (46 + 130 * Math.exp(-t / .028)) / RATE; d[i] = Math.sin(p) * Math.exp(-t / .1); } });
  put('soft', .3, 0, d => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE; p += TAU * (58 + 60 * Math.exp(-t / .02)) / RATE; d[i] = Math.sin(p) * Math.exp(-t / .08); } });
  put('drum', .5, 0, d => { let p = 0; for (let i = 0; i < d.length; i++) { const t = i / RATE; p += TAU * (74 + 90 * Math.exp(-t / .03)) / RATE; d[i] = Math.sin(p) * Math.exp(-t / .16); } hiss(d, .35, .012, .1); }); // большой барабан
  put('snare', .22, 0, d => { ring(d, 190, [[1, .7, .04], [1.7, .35, .03]]); hiss(d, .7, .055, .25); });
  put('brush', .16, 0, d => { hiss(d, 1, .045, .4); for (let i = 0; i < 500; i++) d[i] *= i / 500; });
  put('hat', .06, 0, d => hiss(d, 1, .014, .8));
  put('crash', 1.2, 0, d => { hiss(d, 1, .32, .75); ring(d, 3100, [[1, .12, .3], [1.43, .1, .3], [1.87, .08, .2]]); }); await pause();
  put('wood', .09, 0, d => ring(d, 900, [[1, 1, .014], [1.62, .6, .01], [2.9, .3, .005]]));
  put('tamb', .14, 0, d => { hiss(d, .7, .03, .85); ring(d, 6100, [[1, .3, .04], [1.21, .3, .035], [1.47, .2, .03]]); });
  put('sleigh', .2, 0, d => { for (const at of [0, .018, .041, .07]) hiss(d, .5, .02, .85, Math.floor(at * RATE)); ring(d, 4700, [[1, .28, .06], [1.18, .24, .05], [1.53, .2, .04]]); });
  put('clap', .16, 0, d => { for (const at of [0, .011, .023]) hiss(d, .6, .02, .3, Math.floor(at * RATE)); });
  put('clink', .35, 0, d => ring(d, 2350, [[1, 1, .09], [1.51, .7, .06], [2.62, .5, .04]]));
  put('pot', .4, 0, d => { ring(d, 430, [[1, .8, .09], [1.48, .7, .12], [2.31, .6, .08], [3.67, .4, .05]]); hiss(d, .3, .008, .3); });
  return out;
}

/* ---------- сведение ---------- */
// Кусками по четыре такта: всё разом в одном сведении тянуло бы все узлы сразу и шло в разы дольше.
// Дорожек четыре, по одной в канале: 0 бас, 1 аккорды, 2 мелодия, 3 ударные.
async function piece(song, part, form, half, section, samples) {
  const beat = 60 / song.bpm, tail = 1.2, c = new OfflineAudioContext(4, Math.ceil((16 * beat + tail) * RATE), RATE), merge = c.createChannelMerger(4); merge.connect(c.destination);
  const lanes = [0, 1, 2, 3].map(i => { const g = c.createGain(); g.connect(merge, 0, i); return g; });
  const wave = list => c.createPeriodicWave(new Float32Array(list.length + 1), Float32Array.from([0, ...list]));
  const waves = { accordion: wave([1, .75, .55, .5, .3, .28, .2, .16, .1, .08]), clarinet: wave([1, .06, .6, .05, .34, .04, .2, .03, .08]), tuba: wave([1, .6, .35, .15, .08]) };
  const sway = c.createOscillator(), depth = c.createGain(); sway.frequency.value = 5.6; depth.gain.value = 11; sway.connect(depth); sway.start();
  const swung = e => (Math.floor(e / 2) * 2 + (e % 2 >= 1 ? 1 + song.swing + (e % 1) * (1 - song.swing) : (e % 2) * (1 + song.swing))) * beat / 2; // восьмые в секунды, слабая запаздывает
  const hit = (name, t, volume, lane, rate = 1, long = 0) => {
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = samples[name].buffer; s.playbackRate.value = rate; g.gain.setValueAtTime(volume, t);
    if (long) g.gain.setTargetAtTime(0, t + long, .05); s.connect(g).connect(lanes[lane]); s.start(t); if (long) s.stop(t + long + .35);
  };
  const pluck = (name, n, t, volume, lane, long) => { const f = hz(n), base = [220, 440, 880].find(b => f < b * 1.45) ?? 880; hit(name + base, t, volume, lane, f / base, long); };
  const osc = (type, n, t, long, volume, lane, { cut = 0, sweep = cut, attack = .012, detune = 0, sway: on = false, scoop = 0 } = {}) => {
    const o = c.createOscillator(), g = c.createGain(), f = hz(n); if (waves[type]) o.setPeriodicWave(waves[type]); else o.type = type;
    o.frequency.setValueAtTime(scoop ? f * (1 - scoop) : f, t); if (scoop) o.frequency.exponentialRampToValueAtTime(f, t + .05); o.detune.value = detune; if (on) depth.connect(o.detune);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.setTargetAtTime(volume * .75, t + attack, .12); g.gain.setTargetAtTime(0, t + Math.max(attack, long - .04), .025);
    if (cut) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(sweep, t); l.frequency.setTargetAtTime(cut, t + attack, .07); o.connect(l).connect(g); } else o.connect(g);
    g.connect(lanes[lane]); o.start(t); o.stop(t + long + .2);
  };
  // Свист, кларнет, медь и синтезатор звучат октавой ниже записанного: так мягче
  const play = {
    whistle: (n, t, long, v) => { osc('sine', n, t, long, .27 * v, 2, { attack: .03, sway: true, scoop: .06 }); osc('triangle', n - 12, t, long, .08 * v, 2, { attack: .03, sway: true }); },
    accordion: (n, t, long, v) => { for (const d of [-8, 7]) osc('accordion', n, t, long * .94, .13 * v, 2, { attack: .025, detune: d, cut: 3600 }); osc('accordion', n - 12, t, long * .94, .05 * v, 2, { attack: .03, cut: 1800 }); },
    clarinet: (n, t, long, v) => osc('clarinet', n - 12, t, long * .86, .3 * v, 2, { attack: .02, sway: long > .4, scoop: .04, cut: 3400 }),
    brass: (n, t, long, v) => { for (const d of [-7, 6]) osc('sawtooth', n - 12, t, long * .85, .21 * v, 2, { attack: .02, detune: d, cut: 1500, sweep: 3600 }); },
    synth: (n, t, long, v) => { for (const d of [-9, 8]) osc('sawtooth', n - 12, t, long * .92, .2 * v, 2, { attack: .015, detune: d, cut: 2300, sweep: 4600, sway: long > .5 }); osc('square', n, t, long * .9, .03 * v, 2, { cut: 1400 }); },
    neon: (n, t, long, v) => { for (const d of [-13, 0, 12]) osc('sawtooth', n - 12, t, long * .96, .14 * v, 2, { attack: .02, detune: d, cut: 3000, sweep: 6000, sway: long > .3, scoop: .03 }); osc('square', n - 24, t, long * .9, .05 * v, 2, { cut: 1200 }); },
    clav: (n, t, long, v) => { osc('square', n - 12, t, Math.min(long * .8, .3), .17 * v, 2, { attack: .004, cut: 1100, sweep: 5200 }); osc('sawtooth', n - 12, t, Math.min(long * .8, .3), .15 * v, 2, { attack: .004, detune: 6, cut: 1400, sweep: 6000 }); },
    chip: (n, t, long, v) => { osc('square', n - 12, t, long * .82, .17 * v, 2, { attack: .004, cut: 5200, sway: long > .3 }); osc('square', n, t, Math.min(.07, long * .4), .09 * v, 2, { attack: .003, cut: 7000 }); },
    surf: (n, t, long, v) => { const step = beat / 4, times = long > step * 3 ? Math.round(long / step) : 1; for (let i = 0; i < times; i++) pluck('balalaika', n - 12, t + i * step, (i ? i % 2 ? .4 : .52 : .74) * v, 2, times > 1 ? step * 1.5 : long); osc('triangle', n - 12, t, long * .9, .13 * v, 2, { sway: true }); },
    bell: (n, t, long, v) => { hit('bell', t, .34 * v, 2, hz(n) / 880); hit('bell', t, .08 * v, 2, hz(n + 12) / 880); },
    glass: (n, t, long, v) => { hit('glass', t, .4 * v, 2, hz(n) / 880); if (long > .35) hit('glass', t + beat / 2 * (1 + song.swing), .16 * v, 2, hz(n + 12) / 880); },
    uke: (n, t, long, v) => pluck('uke', n, t, .5 * v, 2, long),
    balalaika: (n, t, long, v) => { // длинную ноту балалайка держит частым боем
      const step = beat / 4, times = long > step * 3 ? Math.round(long / step) : 1; for (let i = 0; i < times; i++) pluck('balalaika', n, t + i * step, (i ? i % 2 ? .44 : .56 : .8) * v, 2, times > 1 ? step * 1.3 : long);
    },
  };
  // Мелодия
  const inside = part.notes.filter(n => Math.floor(n.at / 32) === half);
  for (const { at, long, n, chord } of inside) {
    const from = swung(at - half * 32), to = swung(at - half * 32 + long), strong = at % 4 === 0 ? 1.06 : at % 2 ? .88 : 1; play[form.lead](n, from, to - from, strong);
    if (!form.second) continue;
    let under = n - 3; while (!chord.tones.includes(under % 12)) under--; play[form.second](under, from, to - from, .5 * strong);
  }
  for (let bar = 0; bar < 4; bar++) {
    await pause(); // узлов много, раздаём их по такту, чтобы кадры не дёргались
    const b = half * 4 + bar, chords = part.bars[b], at = bar * 8, chordAt = e => chords[e >= 4 && chords[1] ? 1 : 0], bass = p => 33 + (p + 3) % 12; // ля большой октавы и выше
    const next = part.bars[(b + 1) % 8][0], voicing = (ch, low) => ch.tones.map(p => low + (p - low % 12 + 12) % 12);
    const low = (n, e, long, v = 1) => osc('tuba', n, swung(at + e), long * beat / 2, .33 * v, 0, { attack: .012, cut: 1100 });
    if (song.back === 'strum') {
      for (const e of [0, 4]) { const ch = chordAt(e); hit('pizz', swung(at + e), .62, 0, hz(bass(e && !chords[1] ? ch.root + 7 : ch.root)) / 110); }
      for (const [e, v, up] of [[0, 1], [2, .8], [3, .55, 1], [5, .6, 1], [6, .85], [7, .5, 1]]) {
        const list = voicing(chordAt(e), 60); if (up) list.reverse(); list.forEach((n, i) => pluck('uke', n, swung(at + e) + i * .012, .2 * v, 1, .28));
      }
      if (form.full) for (const n of voicing(chords[0], 55)) osc('triangle', n, swung(at), beat * (chords[1] ? 1.9 : 3.9), .035, 1, { attack: .2 });
    }
    if (song.back === 'polka') for (let e = 0; e < 8; e++) {
      const ch = chordAt(e); if (e % 2 === 0) { low(bass(ch.root + (e % 4 && !chords[1] ? 7 : 0)), e, 1.1, 1); continue; }
      for (const n of voicing(ch, 57)) osc('accordion', n, swung(at + e), beat * .3, .075, 1, { attack: .01, cut: 2400 }); if (form.full) for (const n of voicing(ch, 62)) pluck('balalaika', n, swung(at + e), .12, 1, .1);
    }
    if (song.back === 'walk') {
      const ch = chords[0], root = bass(ch.root), up = i => ch.tones[i] - ch.root + (ch.tones[i] < ch.root ? 12 : 0), to = bass(next.root);
      const line = chords[1] ? [root, root + up(2), bass(chords[1].root), to + (to > 38 ? -1 : 1)] : [root, root + up(1), root + up(2), b % 2 ? to - 1 : root + (ch.tones[3] === undefined ? 9 : 10)];
      line.forEach((n, i) => hit('pizz', swung(at + i * 2), .78, 0, hz(n) / 110)); if (form.full) hit('pizz', swung(at + 7), .34, 0, hz(line[3]) / 110);
      for (const [e, v] of b % 2 ? [[1, .8], [4, .6], [7, 1]] : [[3, 1], [6, .7]]) for (const n of voicing(chordAt(e), 58)) { osc('clarinet', n, swung(at + e), beat * .22, .06 * v, 1, { cut: 2000 }); hit('glass', swung(at + e), .05 * v, 1, hz(n + 12) / 880); }
    }
    if (song.back === 'drive') {
      for (let e = 0; e < 8; e++) { const ch = chordAt(e); for (const d of [-6, 6]) osc('sawtooth', bass(ch.root) + (e % 2 ? 12 : 0), swung(at + e), beat * .4, .17, 0, { detune: d, cut: 420, sweep: 1500 }); }
      for (let i = 0; i < 16; i++) { const ch = chordAt(i / 2), list = voicing(ch, form.part === 'b' ? 72 : 60), n = list[[0, 1, 2, 1, 2, 0, 1, 2][i % 8] % list.length] + (i % 8 > 4 ? 12 : 0); hit('bell', swung(at) + i * beat / 4, i % 4 ? .07 : .1, 1, hz(n) / 880, .12); }
      for (const [i, ch] of chords.entries()) for (const n of voicing(ch, 57)) for (const d of [-10, 9]) osc('sawtooth', n, swung(at + i * 4), beat * (chords[1] ? 1.95 : 3.95), .022, 1, { attack: .08, detune: d, cut: form.full ? 2100 : 1200 });
    }
    if (song.back === 'march') for (let e = 0; e < 8; e += 2) {
      const ch = chordAt(e); low(bass(ch.root + (e % 4 && !chords[1] ? 7 : 0)), e, 1.6, 1);
      for (const n of voicing(ch, 58)) osc('sawtooth', n, swung(at + e + 1), beat * .3, .06, 1, { cut: 1300, sweep: 2600 });
    }
    if (song.back === 'funk') { // шестнадцатые: основной тон, октава щелчком, квинта и седьмая
      for (const [i, step, v, long] of [[0, 0, 1, 1.6], [3, 12, .7, .7], [4, 0, .85, .8], [6, 12, .9, .7], [8, 0, .95, 1.4], [10, 7, .75, .8], [11, 12, .8, .7], [13, 10, .7, .8], [14, 12, .85, .8]]) {
        const ch = chordAt(i / 2), n = bass(ch.root) + (step === 10 && !ch.tones[3] ? 7 : step), t = swung(at + i / 2); for (const [type, d, g] of [['sawtooth', 0, .24], ['square', 5, .13]]) osc(type, n, t, long * beat / 4, g * v, 0, { attack: .004, detune: d, cut: 380, sweep: step === 12 ? 3400 : 1700 });
      }
      for (const [i, v] of [[2, .9], [5, .5], [6, .7], [10, 1], [13, .55], [15, .4]]) for (const n of voicing(chordAt(i / 2), 60)) pluck('balalaika', n, swung(at + i / 2), .17 * v, 1, .06);
      for (const [i, ch] of chords.entries()) for (const n of voicing(ch, 57)) osc('sawtooth', n, swung(at + i * 4), beat * (chords[1] ? 1.9 : 3.8), form.full ? .034 : .022, 1, { attack: .12, cut: form.full ? 1700 : 1000 });
    }
    if (song.back === 'ska') {
      const line = chords[1] ? [0, 7].map(q => bass(chords[0].root + q)).concat([0, 7].map(q => bass(chords[1].root + q))) : [0, chords[0].tones[1] - chords[0].tones[0], 7, 9].map(q => bass(chords[0].root + (q + 12) % 12));
      line.forEach((n, i) => { hit('pizz', swung(at + i * 2), .6, 0, hz(n) / 110); low(n, i * 2, 1.5, .7); });
      for (let e = 1; e < 8; e += 2) { const list = voicing(chordAt(e), 60); for (const n of list) { pluck('uke', n, swung(at + e), .24, 1, .07); osc('accordion', n, swung(at + e), beat * .16, form.full ? .05 : .035, 1, { attack: .006, cut: 2800 }); } }
    }
    if (song.back === 'wave') {
      for (let i = 0; i < 16; i++) { if (i % 4 === 0) continue; const ch = chordAt(i / 2); osc('sawtooth', bass(ch.root) + (i % 4 === 2 && i > 8 ? 12 : 0), swung(at) + i * beat / 4, beat * .2, .25, 0, { attack: .005, cut: 460, sweep: 1900 }); } // на сильную долю место бочке
      for (let i = 0; i < 16; i++) { const list = voicing(chordAt(i / 2), 66), n = list[[0, 2, 1, 2][i % 4] % list.length] + (i % 8 > 5 ? 12 : 0); osc('square', n, swung(at) + i * beat / 4, beat * .14, .03, 1, { attack: .004, cut: 2600 }); }
      for (const [i, ch] of chords.entries()) for (const n of voicing(ch, 54)) for (const d of [-14, 13]) osc('sawtooth', n, swung(at + i * 4), beat * 3.9, .032, 1, { attack: .1, detune: d, cut: form.full ? 2600 : 1500 });
    }
    if (song.back === 'battle') {
      for (let q = 0; q < 4; q++) for (const [i, v] of [[0, 1], [2, .7], [3, .75]]) { const ch = chordAt(q * 2); for (const d of [-7, 7]) osc('sawtooth', bass(ch.root) + (q === 3 && i ? 12 : 0), swung(at + q * 2) + i * beat / 4, beat * (i ? .2 : .4), .19 * v, 0, { attack: .005, detune: d, cut: 520, sweep: 2000 }); }
      for (const [e, long, v] of b % 2 ? [[0, 1.4, 1], [3, .6, .7], [6, 1.2, .9]] : [[0, 2.6, 1], [5, .6, .6], [6, .7, .8]]) { const ch = chordAt(e); for (const n of [bass(ch.root) + 12, bass(ch.root) + 19, bass(ch.root) + 24]) for (const d of [-9, 9]) osc('sawtooth', n, swung(at + e), long * beat / 2, .06 * v, 1, { attack: .008, detune: d, cut: 1500, sweep: 3800 }); }
      if (form.full) for (let i = 0; i < 16; i++) { const list = voicing(chordAt(i / 2), 72); osc('triangle', list[i % list.length], swung(at) + i * beat / 4, beat * .2, .05, 1, { attack: .004 }); }
    }
    if (song.back === 'arcade') {
      for (let e = 0; e < 8; e++) { const n = bass(chordAt(e).root) + (e % 2 ? 12 : 0); osc('square', n, swung(at + e), beat * .3, .15, 0, { attack: .004, cut: 900, sweep: 1800 }); osc('triangle', n, swung(at + e), beat * .4, .22, 0, { attack: .004 }); }
      for (let i = 0; i < 16; i++) { const list = voicing(chordAt(i / 2), 72), n = list[i % 3] + (i % 6 > 2 ? 12 : 0); hit('glass', swung(at) + i * beat / 4, i % 4 ? .07 : .1, 1, hz(n) / 880, .09); if (form.full) osc('square', n - 12, swung(at) + i * beat / 4, beat * .12, .025, 1, { attack: .003, cut: 3000 }); }
      for (const [i, ch] of chords.entries()) for (const n of voicing(ch, 57)) osc('triangle', n, swung(at + i * 4), beat * (chords[1] ? 1.9 : 3.8), .06, 1, { attack: .1 });
    }
    // Ударные: в конце части сбивка, в начале тарелка
    const last = b === 7;
    for (const [name, steps] of Object.entries(song.drums)) for (let i = 0; i < 16; i++) {
      const power = +steps[i] || 0; if (!power || last && i > 11 && name === 'snare') continue;
      hit(name, swung(at + i / 2), power / 8 * { kick: .8, soft: .8, drum: .6, snare: .5, brush: .34, hat: .24, wood: .4, tamb: .26, sleigh: .34, clap: .4, clink: .3, pot: .36 }[name], 3, name === 'clink' ? [1, 1.19, .89, 1.33][(b * 2 + i) % 4] : name === 'wood' ? 1 + i % 3 * .12 : 1);
    }
    if (last) for (let i = 12; i < 16; i++) hit(song.back === 'walk' ? i % 2 ? 'clink' : 'pot' : song.back === 'strum' ? 'wood' : 'snare', swung(at + i / 2), .16 + (i - 12) * .07, 3, 1 + (i - 12) * .08);
  }
  if (!half && section) hit('crash', 0, .17, 3);
  return c.startRendering();
}

export async function compose(song) {
  const samples = await kit(), beat = 60 / song.bpm, bars = song.form.length * 8, length = bars * 4 * beat, tail = 1.6, parts = { a: parsePart(song.a), b: parsePart(song.b) }, all = [];
  // По два куска сразу: игра в это время уже рисует, забирать все ядра нельзя
  for (const [i, form] of song.form.entries()) all.push(...await Promise.all([0, 1].map(half => piece(song, parts[form.part], form, half, i, samples))));
  const c = new OfflineAudioContext(2, Math.ceil((length + tail) * RATE), RATE), master = c.createDynamicsCompressor(), out = c.createGain();
  master.threshold.value = -13; master.ratio.value = 4; master.attack.value = .004; master.release.value = .16; out.gain.value = song.gain; master.connect(out);
  const soft = c.createWaveShaper(); soft.curve = Float32Array.from({ length: 2049 }, (_, i) => 1.25 * Math.tanh((i / 1024 - 1) * 3 / 1.25)); // редкие пики мягко прижимаем
  const less = c.createGain(); less.gain.value = 1 / 3; out.connect(less).connect(soft).connect(c.destination);
  const lane = (volume, pan) => { const g = c.createGain(), p = c.createStereoPanner(); g.gain.value = volume; p.pan.value = pan; g.connect(p).connect(master); return g; };
  const lanes = song.mix.map((volume, i) => lane(volume, [0, -.28, .1, 0][i]));
  // Эхо мелодии уходит влево и вправо
  let from = lanes[2]; for (const [i, pan] of [-.6, .6, -.4].entries()) { const d = c.createDelay(1), g = c.createGain(), p = c.createStereoPanner(); d.delayTime.value = beat * .75; g.gain.value = i ? .5 : .2; p.pan.value = pan; from.connect(d).connect(g); g.connect(p).connect(master); from = g; }
  all.forEach((buffer, i) => { const s = c.createBufferSource(), split = c.createChannelSplitter(4); s.buffer = buffer; s.connect(split); lanes.forEach((l, n) => split.connect(l, n)); s.start(i * 16 * beat); });
  // Хвост из конца кладём в начало: петля не щёлкает
  const buffer = await c.startRendering(), n = Math.round(length * RATE), loop = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: RATE });
  for (let ch = 0; ch < 2; ch++) {
    const whole = buffer.getChannelData(ch), to = loop.getChannelData(ch); to.set(whole.subarray(0, n)); for (let i = n; i < whole.length; i++) to[i - n] += whole[i];
  }
  return loop;
}
