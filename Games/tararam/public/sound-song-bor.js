// «Дудкин бор»: джунгли-фанк и балканский духовой оркестр. Ре минор с острой до-диез.
const A = {
  chords: 'Dm | Dm | Gm | Dm | Gm | A7 | Dm | A7 Dm',
  kick: 'X..x..x...x.x...|X..x..x...x...xo', slap: '....x.......x..,|....x.......x.,.', congaHi: 'o.,o..o.,o..o.,o', congaLo: '..............oo|..........o...oo', shaker: 'xoXoxoXoxoXoxoXo',
  tupan: 'X...............|X.........x.....', switch: '..o...o...o...o.', logs: '0..2.1..0..2.1.3|0..2.1..3.2.1.0.',
  tuba: '1-.1-.5.1-.15.b.|1-.1-.5.1-.8.5b.|1-.1-.5.1-.15.b.|1-.1-.5.8.5.1.b.',
  tza: '..x...x...x...x.|..x...x...x..xx.', mar: '0.2.10.2.0.2.3.1|0.2.10.2.3.2.1.0', squeeze: 'o-------o-------',
  lead: `d5/3 e5/1 f5/2 e5 d5 c#5 d5/4 | a4/3 d5/1 f5/2 a5 g#5 a5 f5/4 | g5/3 a5/1 bb5/2 a5 g5 f5 e5 d5 | f5/2 e5 d5 a4 d5/4 r/2 a4/1 d5
    | bb4/6! a4/2 d5 bb4 a4 d5 | e5/6! r/2 c#5 e5 a4 d5 | f5/2! e5 d5 bb4 a4/4 f4/2 a4 | c#5/2 e5 a5 g5 f5 e5 d5/4'`,
  low: '@lead-7', kal: '0213021302130213', box: 'a4/4, d5 f5/8 | a4/4, d5 a5/8 | bb4/4, d5 g5/8 | f5/4, d5 a4/8 | g4/4, bb4 d5/8 | e5/4, c#5 a4/8 | f5/4, d5 a4/8 | c#5/4, e5 d5/8', pad: 'x---------------',
  tamb: '..x...x...x...x.', crash: 'x...............|................|................|................|................|................|................|................',
};
const A2 = { ...A,
  lead: `d6/2' a5/1 f5 d5/2 e5 f5 g5 a5/4 | a5/1 g#5 a5 f5 d5/2 f5 a5 g#5 a5/4 | bb5/3 a5/1 g5/2 bb5 d6/4! bb5/2 g5 | a5/2 f5 d5 f5 a5/4 a4/2 d5
    | bb4/6! a4/2 d5 g5 a4 d5 | e5/6! c#5/2 e5 a5 a4 d5 | f5/2! e5 d5 bb4 a4 d5 f5 a5 | g5/2 e5 c#5 e5 d5/4' r/4`,
  ctr: 'r/16 | r/16 | r/8 d4/2 g4 bb4 d5 | d5/4^ a4 r/8 | r/16 | r/8 a4/2 c#5 e5 g5 | f5/4^ d5 r/8 | r/8 d5/4! a4/2 d5!', hey: '................|................|................|............X...',
  kick: 'X..x..x...x.x...|X..x..x...x...xo|X..x..x...x.x...|X..x..x.x.x.x.xx', bright: '@lead-2',
};
const B = { ...A,
  chords: 'Gm | A7 | Dm | Dm | Bb | C | F | A7',
  lead: undefined, low: undefined, bright: '@horns+2',
  horns: `bb4/8!^ r/4 a4/2 d5 | e5/8!^ r/4 a4/2 d5 | f5/2! e5 d5 bb4 d5/8! | r/4 a5/2! g5/1 f5 e5/2 d5 a4 d5 | bb4/8!^ r/4 c5/2 f5 | g5/8!^ r/4 c5/2 f5 | a5/2! g5 f5 d5 f5/8! | e5/4! g5 a5/4~ a4/2 d5`,
  ctr: 'r/8 d5/1 g5 bb5 g5 d6/2 bb5 | r/8 c#5/1 e5 a5 e5 g5/2 e5 | r/8 d5/1 f5 a5 f5 d6/2 a5 | r/16 | r/8 d5/1 f5 bb5 f5 d6/2 bb5 | r/8 e5/1 g5 c6 g5 e6/2 c6 | r/8 f5/1 a5 c6 a5 f6/2 c6 | a5/1 g5 e5 c#5 a5 g5 e5 c#5 e5 g5 a5 c#6 a5/4\'',
  tuba: '1-.1-.5.1-.15.b.|1-.1-.5.1-.8.5b.|1-.1-.5.1-.15.v.|1-..5.8.5.1.5.b.', tupan: 'X.....x...x.....', kal: undefined, logs: '0..2.1..3..2.1.2',
  hey: '................|................|................|................|................|................|........X.......|................', march: '..,...,...,...,.|..,...,...,...,.|..,...,...,...,.|..,...,...,.oxxX',
  box: 'bb4/8, g4 | c#5/8, e5 | f5/4, e5 d5/8 | a4/8, d5 | bb4/8, f4 | c5/8, e5 | a5/4, g5 f5/8 | e5/8, c#5',
};
const C = { ...A, // соло барабанов, флейта дразнится, народ отвечает
  chords: 'Dm7 | Dm7 | Dm7 | Dm7 | Eb | Eb | A7 | A7',
  kick: 'X.....x...x.....|X..x..x...x.x...', slap: '....x..x....x.x.|....x.,x.x..x.xx', congaHi: 'x.oxx.ox.oxx.ox.|x.oxx.ox.o......', congaLo: '..x...x.x...x..x|..x...x.x.x.xxxx', logs: '0.31.2.30.31.2.4|0.31.2.33.2.1.0.', tupan: 'X.........X.....',
  tuba: '1-............5.|1-..........5.8.|1-............5.|1-....8.5.3.1.b.|1-....1...5.....|1-....8...5...a.|1-....1...5.....|1..1..3..5..7.8.', tza: '................|................|................|................|..x..x..x.......|..x..x..x...x.x.|..x..x..x.......|x..x..x..x..x.x.',
  mar: '0..1..2..3..2.1.|3..2..1..0..1.2.', squeeze: undefined, low: undefined, kal: '0123210301232103',
  lead: `r/16 | r/8 a5/1 g#5 a5 f5 d5/4' | r/16 | r/8 d6/1 c6 a5 f5 d5/4' | eb5/2 g5 bb5/4 g5/2 eb5 g5/4 | bb5/1 a5 g5 f5 eb5/4 g5/8 | a5/8 g5/4 e5 | a5/1 bb5 a5 g5 e5 g5 e5 c#5 a4/4 a4/2 d5`,
  hey: '................|............X...|................|............X...|................|............X...|................|........x...X...', march: '................|................|................|................|................|................|................|,,,,ooooxxxxXXXX',
  box: 'a4/8, d5 | c5/8, a4 | a4/8, d5 | f5/8, d5 | eb5/8, g5 | bb4/8, eb5 | c#5/8, e5 | g5/8, a4',
};
const D = { ...A, // вразвалочку, кларнет хулиганит
  chords: 'Bb7 | Bb7 | A7 | A7 | Dm7 | G7 | Bb7 | A7',
  kick: 'X.....x.x.......|X.....x.x....x..', slap: '....x.......x...|....x.......x..o', tuba: '1--.....1.5.8.7.|1--...5.8.7.5.b.|1--.....1.5.8.7.|1--...5.8.7.3.b.', tza: '......x-......x.|......x-..x.x...', logs: '0...2..1....2.3.', mar: '..2.1...2.1.3...|..2.1...3.2.1.0.', squeeze: 'o---------------',
  lead: `r/2 d5/1 f5 ab5/3 f5/1 d5/2 f5 bb4/4 | r/2 d5/1 f5 ab5/2 bb5 ab5/1 f5 d5/2 f5/4 | r/2 c#5/1 e5 g5/3 e5/1 c#5/2 e5 a4/4 | r/2 c#5/1 e5 g5/2 a5 bb5/1 a5 g5/2 e5/4
    | f5/4 a5/2 c6/6! a5/2 f5 | f5/4 b5/2 d6/6! b5/2 g5 | ab5/4! f5/2 d5/6 f5/2 ab5 | g5/2 e5 c#5 a4 c#5 e5 a4 d5`,
  low: undefined, hey: undefined, kal: '.2.3.2.1.2.3.2.1', crash: A.crash,
  box: 'd5/8, f5 | ab5/8, f5 | c#5/8, e5 | g5/8, e5 | f5/8, a5 | f5/8, b4 | d5/8, f5 | e5/8, c#5',
};
export const bor = {
  bpm: 112, scale: [2, 4, 5, 7, 9, 10, 1], home: 2, minor: true, swing: [.25, .57], note: 'kalimba', gain: 1,
  band: {
    box: { on: 'box', as: 'tune', layer: [0, 2], db: -10, wet: .5 }, pad: { on: 'pad', as: 'stab', layer: [0, 3], low: 50, n: 4, db: -14, wet: .3 },
    kick: { on: 'kickWood', as: 'hit', layer: 1, db: -6.5 }, tupan: { on: 'tupan', as: 'hit', layer: 1, db: -11, wet: .1 }, switch: { on: 'switch', as: 'hit', layer: 1, db: -11, pan: .3 }, slap: { on: 'slap', as: 'hit', layer: 1, db: -5, pan: -.1, wet: .12 },
    congaHi: { on: 'congaHi', as: 'hit', layer: 1, db: -9.5, pan: -.35, wet: .1 }, congaLo: { on: 'congaLo', as: 'hit', layer: 1, db: -9, pan: -.25, wet: .1 }, shaker: { on: 'shaker', as: 'hit', layer: 1, db: -21, pan: .45 }, logs: { on: 'log', as: 'arp', layer: 1, low: 50, db: -11, pan: .35, wet: .15 },
    tuba: { on: 'tuba', as: 'bass', layer: 2, low: 33, db: -6 },
    tza: { on: 'horn', as: 'stab', layer: 3, low: 55, n: 3, short: .55, db: -3, pan: -.3, wet: .15 }, mar: { on: 'marimba', as: 'arp', layer: 3, low: 57, db: -9, pan: .25, wet: .15 }, squeeze: { on: 'accordion', as: 'stab', layer: 3, low: 53, n: 3, db: -13, pan: -.15, wet: .15 },
    lead: { on: 'flute', as: 'tune', layer: 4, db: -5, pan: .08, wet: .22 }, low: { on: 'clarinet', as: 'tune', layer: 4, db: -12.5, pan: -.12, wet: .15 }, horns: { on: 'horn', as: 'tune', layer: 4, db: -4.5, pan: -.08, wet: .22 },
    ctr: { on: 'clarinet', as: 'tune', layer: 5, db: -9.5, pan: -.4, wet: .2 }, kal: { on: 'kalimba', as: 'arp', layer: 5, low: 69, db: -17, pan: .5, wet: .25 }, march: { on: 'march', as: 'hit', layer: 5, db: -4.5, pan: .1, wet: .1 }, hey: { on: 'hey', as: 'hit', layer: 5, db: -6, wet: .25 }, crash: { on: 'crash', as: 'hit', layer: 3, db: -13, wet: .1 },
    tamb: { on: 'tamb', as: 'hit', layer: 6, db: -17.5, pan: -.5 }, bright: { on: 'trumpet', as: 'tune', layer: 6, db: -10, pan: .3, wet: .2 },
  },
  parts: { A, A2, B, C, D, B2: { ...B, hey: '............X...|............X...|................|................' } }, form: ['A', 'A2', 'B', 'C', 'A', 'B2', 'D', 'B'],
};
