// «Струнные горы»: дорога на закате. Перебор, хлопки, скрипка, под конец разгон. Ми минор с дорийским до-диезом.
const A = {
  chords: 'Em | Em | G | D | Am | Em | C | B7',
  stomp: 'X.......X.x.....|X.......X.....x.', palms: '....X.......X...', palm: '..o..o....o..o..|..o..o....o.oo..', train: 'o,xoo,xoo,xoo,xo', bass: '1--.5-..1--.5.b.|1--.5-..1-5.8.b.',
  gtr: '0.3.2.3.1.3.2.3.|0.3.2.3.1.3.4.3.', pizz: '..1...2...1...2.|..1...2...3.2.1.',
  lead: `g5/6! f#5/2 e5/4 b4 | e5/6 f#5/2 g5/4 a5/2 g5 | b5/6! a5/2 g5/4 d5 | f#5/8 a5/4 f#5 | e5/6! d5/2 c5/4 a4 | b4/6 e5/2 g5/4 b5 | c6/6! b5/2 g5/4 e5 | f#5/8 d#5/4 b4/2 e5`,
  strings: 'x---------------', cimb: '0213021302130213', box: 'g5/8, e5 | b4/8, e5 | d5/8, b4 | a4/8, d5 | c5/8, e5 | b4/8, g4 | e5/8, g5 | f#5/8, d#5', pad: 'x---------------', tamb: '..x...x...x...x.', crash: 'x...............|................|................|................|................|................|................|................',
};
const A2 = { ...A, fiddle: A.lead, lead: undefined, under: '@fiddle-2',
  gtr: '0.3.2.3.1.3.2.3.|0.3.2.313.2.4.3.', kick: 'X.....x.X.x.....|X.....x.X.x...x.',
  hook: 'r/16 | r/8 b4/2 e5 g5 b5 | r/16 | r/8 d5/2 f#5 a5 d6 | r/16 | r/8 e5/2 g5 b5 e6 | r/16 | b5/2 a5 f#5 d#5 r/8', palm: '..o..o....o..o..|..o..o.oo.o.oo.o',
};
const B = { ...A,
  chords: 'Am | D | Em C | G D | C | D | G | B7',
  lead: undefined, fiddle: `c5/8!^ r/4 b4/2 e5 | f#5/8!^ r/4 b4/2 e5 | g5/2! f#5 e5 c5 e5/8! | r/4 b5/2 a5 g5 f#5 d5 g5 | e5/8!^ r/4 d5/2 g5 | a5/8!^ r/4 d5/2 g5 | b5/2! a5 g5 e5 g5/8! | f#5/4! a5 b5 b4/2 e5`,
  under: '@fiddle-2', gtr: '0.323.2313.323.1', kick: 'X.....x.X.x.....|X.....x.X.x...x.', bass: '1--.5-..1--.5.b.|1--.5-..1-5.8.b.', pizz: '..1...2...1...2.',
  hook: 'r/6 a5/2 e5/1 a5 c6 a5 e5/2 c5 | r/6 a5/2 f#5/1 a5 d6 a5 f#5/2 d5 | r/16 | r/16 | r/6 g5/2 e5/1 g5 c6 g5 e5/2 c5 | r/6 a5/2 f#5/1 a5 d6 a5 f#5/2 d5 | r/16 | r/16',
  box: 'c5/8, b4/4 e5 | f#5/8, b4/4 e5 | g5/8, e5 | d5/8, a4 | e5/8, d5/4 g5 | a5/8, d5/4 g5 | b5/8, g5 | f#5/8, d#5', hey: '................|................|................|................|................|................|........X.......|................',
};
const C = { ...A, // ветер на перевале
  chords: 'Cmaj7 | D | Em | Em | Cmaj7 | D | B7sus | B7',
  stomp: 'X...............', palms: '................|............X...', palm: '................|................|..o..o....o..o..|..o..o....o..o..', train: '................|................|................|................|,.,.,.,.,.,.,.,.|,.,.,.,.o.o.o.o.|o,o,o,o,o,o,o,o,|xoxoxoxoxxxxXXXX',
  bass: '1------.........|1------.....5...|1------.........|1------.....5.b.|1------.........|1------.....5...|1---5---8---5---|8.8.8.8.5.5.3.b.', gtr: '0-1-2-3-4-3-2-1-', pizz: '................|................|................|..3.2.1.0.......', lead: undefined,
  fiddle: `b5/12^ g5/4 | a5/12^ f#5/4 | g5/8 b5 | e5/14 r/2 | e6/12^ b5/4 | d6/8^ a5 | b5/16! | a5/8 f#5/4 b4/2 e5`, cimb: undefined, crash: undefined,
  box: 'g5/8, e5 | f#5/8, a5 | g5/8, b4 | e5/8, g5 | g5/8, e5 | f#5/8, d5 | e5/8, f#5 | d#5/8, b4',
};
const D = { ...A, // разгон
  chords: 'Em | G | D | A | Em | G | D | B7',
  stomp: 'X...X...X...X...', kick: 'X..x..x.X..x..x.', palms: '..X...X...X...X.', palm: 'o..o..o.o..o..o.', train: 'xoXoxoXoxoXoxoXo', bass: '1.5.8.5.1.5.8.b.', gtr: '0323132303231323', pizz: undefined, lead: undefined,
  fiddle: `e5/1 b5 g5 b5 e5 b5 g5 b5 f#5/2 g5 e5/4! | d5/1 b5 g5 b5 d5 b5 g5 b5 a5/2 g5 b5/4! | f#5/1 a5 d6 a5 f#5 a5 d6 a5 e5/2 f#5 d5/4! | e5/1 a5 c#6 a5 e5 a5 c#6 a5 b5/2 a5 c#6/4!
    | b5/1 g5 e5 g5 b5 e6 b5 g5 e5/2 g5 b5/4! | d6/1 b5 g5 b5 d6 g5 b5 d6 b5/2 a5 g5/4! | a5/1 f#5 d5 f#5 a5 d6 a5 f#5 d5/2 f#5 a5/4! | b5/1 a5 f#5 d#5 b4 d#5 f#5 a5 b5/2'! b5/2'! b4/2 e5/2`,
  hey: '................|............X...', cimb: '0123012301230123', tamb: 'xoXoxoXoxoXoxoXo',
  box: 'e5/8, g5 | d5/8, b4 | f#5/8, a5 | e5/8, c#5 | b4/8, e5 | d5/8, g5 | a5/8, f#5 | d#5/8, b4',
};
export const gory = {
  bpm: 126, scale: [4, 6, 7, 9, 11, 1, 2], home: 4, minor: true, swing: [.25, .53], note: 'cimb', gain: 1,
  band: {
    box: { on: 'box', as: 'tune', layer: [0, 2], db: -9, wet: .55 }, pad: { on: 'pad', as: 'stab', layer: [0, 3], low: 52, n: 4, db: -14, wet: .35 },
    stomp: { on: 'stomp', as: 'hit', layer: 1, db: -6, wet: .1 }, palms: { on: 'palms', as: 'hit', layer: 1, db: -6, pan: .15, wet: .25 }, palm: { on: 'palm', as: 'hit', layer: 1, db: -5.5, pan: -.4, wet: .2 }, train: { on: 'brush', as: 'hit', layer: 1, db: -15, pan: .2 }, kick: { on: 'kickRoom', as: 'hit', layer: 5, db: -7.5 },
    bass: { on: 'upright', as: 'bass', layer: 2, low: 28, db: -3 },
    gtr: { on: 'nylon', as: 'arp', layer: 3, low: 52, db: -10.5, pan: -.3, wet: .15 }, pizz: { on: 'pizz', as: 'arp', layer: 3, low: 64, db: -6, pan: .4, wet: .2 },
    lead: { on: 'steel', as: 'tune', layer: 4, db: -2.5, pan: .05, wet: .25 }, fiddle: { on: 'fiddle', as: 'tune', layer: 4, db: -7.5, pan: .1, wet: .28 },
    hook: { on: 'whistle', as: 'tune', layer: 5, db: -9, pan: .35, wet: .35 }, strings: { on: 'strings', as: 'stab', layer: 5, low: 59, n: 3, db: -9.5, pan: -.1, wet: .3 }, cimb: { on: 'cimb', as: 'arp', layer: 5, low: 64, db: -17, pan: .5, wet: .2 }, hey: { on: 'hey', as: 'hit', layer: 5, db: -6.5, wet: .3 }, crash: { on: 'crash', as: 'hit', layer: 4, db: -13.5, wet: .1 },
    under: { on: 'fiddle', as: 'tune', layer: 6, db: -13.5, pan: -.35, wet: .25 }, tamb: { on: 'tamb', as: 'hit', layer: 6, db: -19.5, pan: -.5 },
  },
  parts: { A, A2, B, C, D, B2: { ...B, hook: undefined, kick: 'X..x..x.X..x..x.', gtr: '0323132303231323', train: 'xoXoxoXoxoXoxoXo' } }, form: ['A', 'A2', 'B', 'C', 'D', 'B2', 'A2', 'D'],
};
