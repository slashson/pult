// Бег «Дудкин бор»: разудалый галоп меди и барабанов. 56 тактов, доля всегда на препятствии.
const GAL = 'X.xxX.xxX.xxX.xx', DUM = 'X...X...X...X...', TSA = '..x...x...x...x.';
const A = {
  chords: 'Dm | Dm | Gm | Gm | Bb | F | Gm A7 | Dm', kick: DUM, march: '..o,x.oo..o,x.oo|..o,x.oo..o,x.,,|..o,x.oo..o,x.oo|..o,x.oo..o,xxxx', switch: TSA, tupan: 'X.......X.......', shaker: 'xoXoxoXoxoXoxoXo',
  tuba: '1-..5-..1-..5-..|1-..5-..1-..5.b.', tza: '..x...x...x...x.|..x...x...x.x.x.', low: '@lead-7', acc: 'o-------o-------',
  lead: `d5/2 d5/1 e5 f5/2 d5 a5/4! f5/2 e5 | d5/2 d5/1 e5 f5/2 e5 d5/4! a4 | g5/2 g5/1 a5 bb5/2 g5 d6/4! bb5/2 a5 | g5/2 g5/1 a5 bb5/2 a5 g5/4! d5
    | f5/2 d5/1 f5 bb5/2 f5 d6/4! bb5/2 f5 | a5/2 f5/1 a5 c6/2 a5 f5/4! c5 | bb5/2 a5 g5 bb5 a5 g5 e5 c#5 | d5/4'! a4/2 d5 d5/4'! a4/2 d5`,
  crash: 'x...............|................|................|................|x...............|................|................|................',
};
const START = { // «Та-ра-рам!», барабаны заводятся
  chords: 'Dm | Gm | A7 | A7', kick: 'X...............|X...............|X...X...X...X...|X...X...X.X.XXXX', timp: '1-......1-......|1-......1-......|1...1...1...1...|1.1.1.1.11111111', march: ',,,,,,,,oooooooo|,,,,,,,,oooooooo|oooooooooooooooo|oooooooooxxxxXXX',
  lead: 'a4/2! d5! a5/12! | bb4/2! d5! g5/12! | a4/2! c#5! e5/4! c#5/2! e5! g5/4! | a5/2 g5 e5 g5 a5/4\'! a4/2 d5', tza: '....x-......x-..|....x-......x-..|....x...x...x...|x...x...x.x.x...', hey: '................|............X...|................|............X...', swell: '................|................|................|....x...........', crash: 'x...............|x...............|................|................',
};
const B = { ...A, // тема
  chords: 'Gm | A7 | Dm | Dm | Gm | A7 | Bb C | Dm', low: undefined,
  horns: 'bb4/8!^ r/4 a4/2 d5 | e5/8!^ r/4 a4/2 d5 | f5/2! e5 d5 bb4 d5/8! | r/4 a5/2! g5/1 f5 e5/2 d5 a4 d5 | bb4/4!^ d5/2 g5 bb5/4! a4/2 d5 | e5/4!^ a5/2 g5 e5/4! a4/2 d5 | f5/2! bb5 d6 bb5 e5! g5 c6 g5 | a5/4! f5 d5/4\'! r/4',
  lead: undefined, ctr: 'r/8 g5/1 bb5 d6 bb5 g6/2 d6 | r/8 e5/1 g5 c#6 g5 e6/2 c#6 | r/8 a5/1 d6 f6 d6 a5/2 f5 | r/16 | r/8 g5/1 bb5 d6 bb5 g6/2 d6 | r/8 e5/1 g5 c#6 g5 e6/2 c#6 | r/16 | r/8 a5/1 f5 d5 f5 a5 d6 f6 a6', hey: '................|................|................|................|................|................|................|........X...X...',
};
const C = { // брейк: барабаны, туба и народ
  chords: 'Dm | Dm | Eb | A7', kick: 'X..x..x.X..x..x.', tupan: 'X.....X...X.....', slap: '..x.x..x..x.x.xx', congaLo: 'o..x..o.o..x.xx.', march: '................|............xxxx|................|oooooooooxxxxXXX', tuba: '1..1..1.........|1..1..1.8.5.3.1.|1..1..1.........|1.1.3.3.5.5.8.8.',
  hey: '........X...X...|................|........X...X...|................', lead: 'r/16 | r/16 | r/16 | r/8 a4/2! c#5 e5 g5', switch: TSA, crash: 'x...............|................|................|................',
};
const A2 = { ...A, kick: GAL, bright: '@lead+2', hey: '............X...|................', ctr: 'd5/16, | f5/16, | g5/16, | bb5/16, | d6/8 bb5 | c6/8 a5 | bb5/8 c#6 | d6/8 r/8' };
const UP = { // нарастание на доминанте следующей тональности
  chords: 'Gm | A7 | B7 | B7', kick: 'X...X...X...X...|X...X...X...X...|X.X.X.X.X.X.X.X.|XXXXXXXXXXXXX...', march: 'oooooooooooooooo|oooooooooooooooo|xxxxxxxxxxxxxxxx|xxxxxxxxxxxXX...', timp: '1...1...1...1...|1...1...1...1...|1.1.1.1.1.1.1.1.|1111111111111...', tuba: '1...1...1...1...|1...1...1...1...|1.1.1.1.1.1.1.1.|8.8.8.8.8.8.8...',
  lead: 'g4/2 bb4 d5 g5 bb5/4! g5/2 bb5 | a4/2 c#5 e5 a5 c#6/4! a5/2 c#6 | b4/2 d#5 f#5 b5 d#6 b5 f#5 b5 | d#6/2! d#6 f#6 f#6 a6/4\'! b4/2! e5!', riser: '................|..............x.|................|................', swell: '................|................|................|....x...........', hey: '................|................|X...X...X...X...|X.X.X.X.X.X.....',
};
const TOP = { ...B, up: 2, dyn: 1.06, kick: GAL, bright: '@horns+2', strings: 'xxxxxxxxxxxxxxxx', hey: '............X...|............X...|................|................|............X...|............X...|................|........X...X...', timp: '1-......5-......', crash: 'x...............|................|................|................|x...............|................|................|................' };
const RUN = { ...A2, up: 2, dyn: 1.06, strings: 'xxxxxxxxxxxxxxxx', timp: '1-......5-......', tamb: 'x.x.x.x.x.x.x.x.' };
const END = {
  up: 2, chords: 'Gm | A7 | Dm | Dm', kick: 'X...X...X...X...|X...X...X...X...|X...X...X.......|X...X...X.......', march: 'oooooooooooooooo|xxxxxxxxxxxxxxxx|X.xxX...X.......|X.xxX...X.......', timp: '1-......1-......|1...1...1...1...|1...1...1-......|1...1...1-......', tuba: '1...5...1...5...|1...5...1...b...|1...1...1-......|1...1...1-......',
  horns: 'bb4/4! d5/2 g5 bb5/4! d6 | c#6/4! a5/2 e5 a4/4! a4/2 d5 | r/4 a4/4\'! d5/8! | a4/4\'! d5/4\'! d5/8!', bright: '@horns+2', tza: TSA, hey: '................|................|X...X...X.......|X...X...X.......', crash: 'x...............|................|........x.......|........X.......', strings: 'xxxxxxxxxxxxxxxx|xxxxxxxxxxxxxxxx|x...x...x-------|x...x...x-------',
};
export const borRun = {
  bpm: 150, scale: [2, 4, 5, 7, 9, 10, 1], home: 2, minor: true, swing: [.25, .5], note: 'marimba', run: true, stab: 'brass', gain: 1,
  band: {
    kick: { on: 'kickWood', as: 'hit', db: -10.5 }, tupan: { on: 'tupan', as: 'hit', db: -12 }, march: { on: 'march', as: 'hit', db: -10.5, pan: .1, wet: .08 }, switch: { on: 'switch', as: 'hit', db: -15, pan: .3 }, slap: { on: 'slap', as: 'hit', db: -8, pan: -.2 }, congaLo: { on: 'congaLo', as: 'hit', db: -11.5, pan: -.3 }, shaker: { on: 'shaker', as: 'hit', db: -22.5, pan: .45 }, tamb: { on: 'tamb', as: 'hit', db: -21.5, pan: -.45 },
    timp: { on: 'timp', as: 'bass', low: 38, db: -12, wet: .15 }, tuba: { on: 'tuba', as: 'bass', low: 33, db: -5.5 }, tza: { on: 'horn', as: 'stab', low: 57, n: 3, short: .5, db: -2, pan: -.3, wet: .1 }, acc: { on: 'accordion', as: 'stab', low: 60, n: 3, db: -12, pan: .3, wet: .1 },
    lead: { on: 'trumpet', as: 'tune', db: -5, pan: .1, wet: .15 }, low: { on: 'clarinet', as: 'tune', db: -13, pan: -.15, wet: .1 }, horns: { on: 'horn', as: 'tune', db: -5, pan: -.05, wet: .18 }, ctr: { on: 'clarinet', as: 'tune', db: -9.5, pan: -.4, wet: .15 }, bright: { on: 'trumpet', as: 'tune', db: -10.5, pan: .35, wet: .15 }, strings: { on: 'strings', as: 'stab', low: 62, n: 3, short: .5, db: -6, pan: .2, wet: .15 },
    hey: { on: 'hey', as: 'hit', db: -7, wet: .2 }, crash: { on: 'crash', as: 'hit', db: -13.5, wet: .1 }, swell: { on: 'swell', as: 'hit', db: -9 }, riser: { on: 'riser', as: 'hit', db: -20 },
  },
  parts: { START, A, B, C, A2, UP, TOP, RUN, END }, form: ['START', 'A', 'B', 'C', 'A2', 'UP', 'TOP', 'RUN', 'END'], loop: 1,
};
