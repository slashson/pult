// Погоня с Цыцом. Он стучит «цыц-цыц» на одной ноте, тема Тарарама пробивается сквозь него и в конце звучит в до мажоре в полный рост. 56 тактов.
const GAL = 'X.xxX.xxX.xxX.xx', CC = 'x.x.....x.x.....';
const A = { // его тема
  chords: 'Cm | Cm | Ab | G7 | Cm | Db | G7 | G7', kick: 'X...X...X...X...', march: '..o,x.oo..o,x.oo|..o,x.oo..o,xxxx', timp: '1.1.....1.1.....', bass: '1.1.1.1.1.1.1.1.|1.1.1.1.8.8.5.b.', strings: 'x,o,x,o,x,o,x,o,', tsyts: 'X.......X.......',
  low: `c4/2'! c4'! r/4 c4/2'! c4'! r/4 | c4/2'! c4'! r/4 db4/2'! db4'! c4/4 | ab3/2'! ab3'! r/4 ab3/2'! ab3'! r/4 | g3/2'! g3'! r/4 b3/2'! b3'! g3/4 | c4/2'! c4'! r/4 c4/2'! c4'! r/4 | db4/2'! db4'! r/4 db4/2'! db4'! r/4 | g3/2'! g3'! r/4 g3/2'! g3'! r/4 | b3/2'! b3'! r/4 g3/2'! g3'! r/4`,
  lead: `c5/2'! c5'! r/4 eb5/4 d5/2 c5 | g4/2'! g4'! r/4 c5/8 | ab4/2'! ab4'! r/4 c5/4 eb5 | d5/4 b4 g4/8 | c5/2'! c5'! r/4 g5/4 f5/2 eb5 | f5/2'! f5'! r/4 ab5/4 f5 | g5/2'! g5'! r/4 f5/4 d5 | b4/4 d5 r/4 g4/2 c5`,
  crash: 'x...............|................|................|................|x...............|................|................|................',
};
const START = {
  chords: 'Cm | Cm | Db | G7', kick: CC + '|' + CC + '|' + CC + '|X...X...X.X.XXXX', timp: '1.1.....1.1.....|1.1.....1.1.....|1.1.....1.1.....|1...1...11111111', tsyts: 'X.......X.......|X.......X.......|X...X...X...X...|................', march: '................|................|,,,,,,,,oooooooo|ooooooooxxxxXXXX',
  low: `c4/2'! c4'! r/4 c4/2'! c4'! r/4 | c4/2'! c4'! r/4 c4/2'! c4'! r/4 | db4/2'! db4'! r/4 db4/2'! db4'! r/4 | g3/2'! g3'! b3'! b3'! d4'! d4'! g3'! g3'!`, strings: '................|,,,,,,,,,,,,,,,,|oooooooooooooooo|xxxxxxxxxxxxxxxx', lead: 'r/16 | r/16 | r/16 | r/8 d5/2! g5! g4! c5!', swell: '................|................|................|....x...........', crash: 'x...............|................|................|................',
};
const B = { ...A, // тема в миноре прорывается
  chords: 'Fm | G7 | Cm | Cm | Ab | Bb | Eb | G7', kick: GAL, tsyts: undefined, low: undefined, timp: '1-......5-......', bass: '1.1.5.5.1.1.5.b.', tza: '..x...x...x...x.', choir: 'x-------x-------',
  lead: undefined, horns: `ab4/6!^ c5/2 f5/4! g4/2 c5 | d5/6!^ f5/2 g5/4! g4/2 c5 | eb5/2! d5 c5 ab4 c5/8! | g5/2'! g5'! eb5 g5 c6/4! bb4/2 eb5 | c5/6!^ eb5/2 ab5/4! bb4/2 eb5 | f5/6!^ bb5/2 f5/4! bb4/2 eb5 | g5/2! f5 eb5 c5 eb5/8! | d5/2! g5 b5 d6 b5/4'! g4/2 c5`,
  ctr: 'r/8 f5/1 ab5 c6 ab5 f6/2 c6 | r/8 g5/1 b5 d6 b5 g6/2 d6 | r/16 | r/16 | r/8 ab5/1 c6 eb6 c6 ab6/2 eb6 | r/8 bb5/1 d6 f6 d6 bb6/2 f6 | r/16 | r/16',
};
const A2 = { ...A, kick: GAL, tsyts: 'X...X...X...X...', choir: 'x.x.....x.x.....', bright: '@lead+2', anvil: 'x.......x.......' };
const C = { // перекличка: «цыц!» и «хэй!»
  dyn: .72, chords: 'Cm | Cm | Db | G7', tsyts: 'X...X...........', hey: '........X...X...', kick: 'X...X...X.xxX.xx', timp: '1...1...........|1...1...........|1...1...........|1...1...11111111', low: `c4/4'! c4'! r/8 | c4/4'! c4'! r/8 | db4/4'! db4'! r/8 | g3/4'! g3'! r/8`, horns: `r/8 g4/2! c5! eb5/4! | r/8 g4/2! c5! g5/4! | r/8 ab4/2! db5! f5/4! | r/8 g4/2! b4! d5! g5!`, march: '................|........oooooooo|................|oooooooooxxxXXXX', bass: '1...1...1.1.1.1.', crash: 'x...............|................|................|................',
};
const UP = {
  chords: 'Ab | Bb | G7 | G7', kick: 'X...X...X...X...|X...X...X...X...|X.X.X.X.X.X.X.X.|XXXXXXXXXXXXX...', timp: '1...1...1...1...|1...1...1...1...|1.1.1.1.1.1.1.1.|1111111111111...', march: 'oooooooooooooooo|oooooooooooooooo|xxxxxxxxxxxxxxxx|xxxxxxxxxxxXX...', bass: '1.1.1.1.1.1.1.1.|1.1.1.1.1.1.1.1.|1.1.1.1.1.1.1.1.|8.8.8.8.8.8.8...', strings: 'xxxxxxxxxxxxxxxx', choir: 'x---------------|x---------------|x-------x-------|x-----------x...',
  horns: `c5/2 eb5 ab5 c6 eb6/4! c6/2 eb6 | d5/2 f5 bb5 d6 f6/4! d6/2 f6 | g5/2 b5 d6 g6 f6 d6 b5 d6 | g6/2! g6 f6 d6 g6/4'! g5/2! c6!`, riser: '................|................|x...............|................', swell: '................|................|................|....x...........', tsyts: '................|................|X...X...X...X...|................',
};
const D = { ...B, // победа: до мажор
  scale: [0, 2, 4, 5, 7, 9, 11], minor: false, dyn: 1.12, chords: 'F | G | C | Am | F | G | C Am | F G', choir: 'x---------------', hey: '............X...|............X...|................|................', strings: 'xxxxxxxxxxxxxxxx', tza: '..x...x...x...x.', tamb: 'x.x.x.x.x.x.x.x.', bells: '0.2.1.3.0.2.1.3.',
  horns: `a5/6!^ c6/2 a5/4! g5/2 c6 | d6/6!^ b5/2 g5/4! g5/2 c6 | e6/2! d6 c6 a5 c6/8! | e5/2! a5 c6 e6 c6/4! g5/2 c6 | a5/6!^ f5/2 c6/4! g5/2 c6 | d6/6!^ g5/2 b5/4! g5/2 c6 | e6/2! d6 c6 a5 c6! a5 e5 a5 | a5/4! c6 b5 g5/2 c6`, deep: '@horns-7', bright: '@horns-2', ctr: undefined,
};
const D2 = { ...D, up: 2, dyn: 1.14, hey: '............X...', timp: '1...5...1...5...', kick: GAL };
const END = {
  scale: [0, 2, 4, 5, 7, 9, 11], minor: false, up: 2, chords: 'F | G | C | C', kick: 'X...X...X...X...|X...X...X...X...|X...X...X.......|X...X...X.......', timp: '1...5...1...5...|1.1.1.1.1.1.1.1.|1...1...1-......|1...1...1-......', march: 'oooooooooooooooo|xxxxxxxxxxxxxxxx|X.xxX...X.......|X.xxX...X.......', bass: '1.1.1.1.1.1.1.1.|1.1.1.1.1.1.b.b.|1...1...1-------|1...1...1-------', strings: 'xxxxxxxxxxxxxxxx|xxxxxxxxxxxxxxxx|x...x...x-------|x...x...x-------', choir: 'x---------------|x---------------|x...x...x-------|x...x...x-------',
  horns: `a5/4! f5/2 a5 c6/4! f6 | d6/4! b5/2 d6 g5/4! g5/2 c6 | r/4 g5/4'! c6/8! | g5/4'! c6/4'! c6/8!`, bright: '@horns-2', deep: '@horns-7', hey: '................|................|X...X...X.......|X...X...X.......', crash: 'x...............|................|........x.......|........X.......',
};
export const final = {
  bpm: 156, scale: [0, 2, 3, 5, 7, 8, 10], home: 0, minor: true, swing: [.25, .5], note: 'glock', run: true, stab: 'grand', gain: 1,
  band: {
    kick: { on: 'kickBig', as: 'hit', db: -12.5, short: .5 }, march: { on: 'march', as: 'hit', db: -11, pan: .1, wet: .12 }, timp: { on: 'timp', as: 'bass', low: 36, db: -11.5, wet: .15 }, anvil: { on: 'ting', as: 'hit', db: -17, pan: .3, wet: .2 }, tamb: { on: 'tamb', as: 'hit', db: -22, pan: -.45 },
    bass: { on: 'tuba', as: 'bass', low: 33, db: -7.5 }, strings: { on: 'strings', as: 'stab', low: 60, n: 3, short: .7, db: -1, pan: -.2, wet: .15 }, low: { on: 'horn', as: 'tune', db: -3.5, pan: -.15, wet: .15 }, tza: { on: 'horn', as: 'stab', low: 57, n: 3, short: .5, db: -1.5, pan: -.3, wet: .1 },
    lead: { on: 'trumpet', as: 'tune', db: -3.5, pan: .1, wet: .18 }, horns: { on: 'trumpet', as: 'tune', db: -5.5, wet: .2 }, deep: { on: 'horn', as: 'tune', db: -8.5, pan: -.2, wet: .18 }, bright: { on: 'trumpet', as: 'tune', db: -10.5, pan: .35, wet: .18 }, ctr: { on: 'flute', as: 'tune', db: -8.5, pan: .35, wet: .2 }, bells: { on: 'glock', as: 'arp', low: 79, db: -20.5, pan: .4, wet: .25 },
    choir: { on: 'choir', as: 'stab', low: 60, n: 4, db: -8.5, wet: .3 }, tsyts: { on: 'tsyts', as: 'hit', db: -5, wet: .25 }, hey: { on: 'hey', as: 'hit', db: -7, wet: .2 }, crash: { on: 'crash', as: 'hit', db: -13.5, wet: .1 }, swell: { on: 'swell', as: 'hit', db: -10 }, riser: { on: 'riser', as: 'hit', db: -10 },
  },
  parts: { START, A, B, A2, C, UP, D, D2, END }, form: ['START', 'A', 'B', 'A2', 'C', 'UP', 'D', 'D2', 'END'], loop: 1,
};
