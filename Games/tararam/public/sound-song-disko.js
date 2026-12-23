// «Диско-глубина»: болото из винила и колонок. Соль минор, прямая бочка, жирный бас, струнные «пиу».
const A = {
  chords: 'Gm7 | C9 | Gm7 | C9 | Ebmaj7 | D7 | Gm7 | F',
  kick: 'X...X...X...X...', clap: '....X.......X...', hat: 'o.,oo.,oo.,oo.,o', open: '..x...x...x...x.', shaker: 'xoXoxoXoxoXoxoXo',
  bass: '1..81.8.1..8157.|1..81.8.1..58.b.|1..81.8.1..8157.|1..81.8.1.35b.b.',
  chop: '..x,..x,.x..x,x,|..x,..x,.xx.x,x,', keys: 'x-----..x---....|x-----..x---..x.',
  lead: `r/2 g4/1 bb4 d5/2 c5/1 bb4 g4/3! f4/1 g4/4 | r/2 g4/1 bb4 d5/2 e5/1 d5 c5/3! bb4/1 c5/4 | r/2 d5/1 f5 g5/2 f5/1 d5 f5/3! d5/1 bb4/4 | e5/2 d5/1 c5 bb4/2 c5 d5/2 c5 r/4
    | g5/3! f5/1 eb5/2 d5 bb4/4 r/4 | f#5/3! eb5/1 d5/2 c5 a4/4 r/4 | bb4/2 d5 g5 f5 d5 f5 d5/4 | c5/2 a4 c5 f5 a4/4 d5/2 g5`,
  sky: 'r/16 | r/12 g5/1 a5 bb5 c6 | d6/8, r/8 | r/16 | r/8 bb5/8, | a5/8, r/8 | r/16 | r/16', zap: '................|..........x.x...|................|......x...x.x...', bloop: '......x.....x...|...x......x.....',
  clav: 'g4/1 r g4 bb4 r c5 r d5 r/2 d5/1 c5 bb4 g4 f4 g4 | c5/1 r c5 d5 r e5 r g5 r/2 g5/1 e5 d5 c5 bb4 c5 | g4/1 r g4 bb4 r c5 r d5 r/2 d5/1 c5 bb4 g4 f4 g4 | c5/1 r c5 d5 r e5 r g5 r/2 g5/1 e5 d5 c5 bb4 c5 | r/16 | r/16 | g4/1 r g4 bb4 r c5 r d5 r/8 | r/16',
  box: 'd5/8, bb4 | e5/8, c5 | f5/8, d5 | e5/8, g4 | g5/8, eb5 | f#5/8, a4 | bb4/8, d5 | a4/8, c5', pad: 'x---------------', cow: '..o...o...o..oo.', crash: 'x...............|................|................|................|................|................|................|................', scratch: '................|................|................|............x..x',
};
const A2 = { ...A,
  lead: `d6/2'! d6/1 bb5 g5/2 bb5 d6/1 c6 bb5 a5 g5/4 | e6/2'! e6/1 d6 c6/2 bb5 g5/1 bb5 c6 d6 c6/4 | g5/2 bb5/1 d6 f6/2 d6 bb5/1 d6 bb5 g5 f5/4 | g5/2 e5 c5 e5 g5/1 a5 bb5 g5 c6/4
    | bb5/3! g5/1 eb5/2 g5 d6/4 bb5 | a5/3! f#5/1 d5/2 f#5 c6/4 a5 | bb5/2 d6 g5 bb5 d5 f5 g5/4 | a5/2 f5 c5 f5 a5/4 d5/2 g5`,
  kick: 'X...X...X...X...|X...X...X...X...|X...X...X...X...|X...X...X...X.xx',
};
const B = { ...A, // тема у струнных
  chords: 'Eb6 | F | Gm7 | Gm7 | Cm7 | D7 | Gm7 | D7',
  lead: undefined, clav: undefined,
  strings: `eb5/8!^ r/4 d5/2 g5 | a5/8!^ r/4 d5/2 g5 | bb5/2! a5 g5 eb5 g5/8! | r/4 d6/2! c6 bb5 a5 d5 g5 | eb5/8!^ r/4 d5/2 g5 | a5/8!^ r/4 d5/2 a5 | bb5/2! d6 c6 bb5 g5/8! | f#5/4! a5 d6/4~ d5/2 g5`,
  bass: '1..81.8.1..81.b.|1..81.8.1..81.b.|1..81.8.1..8157.|1..81.8.1..8157.', keys: 'x-----..x---....', bright: '@strings-2',
  sky: undefined, hits: 'r/8 bb4/1 eb5 g5 r r/4 | r/8 a4/1 c5 f5 r r/4 | r/16 | bb4/2\'! bb4\'! r/12 | r/8 c5/1 eb5 g5 r r/4 | r/8 a4/1 d5 f#5 r r/4 | r/16 | a4/2\'! a4\'! r/2 a4\'! r/8',
  box: 'eb5/8, d5/4 g5 | a5/8, d5/4 g5 | bb5/8, g5 | d5/8, g5 | eb5/8, d5/4 g5 | a5/8, d5/4 a5 | bb5/8, g5 | f#5/8, d5',
};
const C = { ...A, // всплытие: воздух и клавиши
  chords: 'Cm9 | F9 | Bbmaj7 | Ebmaj7 | Am7b5 | D7 | Gm9 | D7',
  kick: 'X...............|X...............|X...............|X...............|X.......X.......|X.......X.......|X...X...X...X...|X.X.X.X.XXXXXXXX', clap: '................|............x...|................|............x...|................|............x...|....x.......x...|....x...x.x.xxxx', hat: ',.,.,.,.,.,.,.,.', open: '................',
  bass: '1------.....5.8.|1------.....5.b.', chop: '................|..........x,x...', keys: 'x-------x---x---', clav: undefined, zap: undefined, bloop: 'x.....x......x..|....x......x..x.', scratch: undefined, crash: undefined, cow: undefined, sky: undefined,
  lead: `g5/6 eb5/2 d5/4 c5 | a5/6 f5/2 eb5/4 c5 | f5/6 d5/2 c5/4 bb4 | g5/8 d5 | eb5/6 c5/2 a4/4 c5 | f#5/6 d5/2 c5/4 a4 | bb4/6 d5/2 a5/8! | a5/2'! f#5' d5' c5' a4/4 d5/2 g5`, bubble: '0132013201320132',
  box: 'eb5/8, g5 | a4/8, c5 | d5/8, f5 | g5/8, d5 | c5/8, eb5 | f#5/8, a4 | bb4/8, d5 | f#5/8, a5',
};
const D = { ...A, // болотный джем: клавинет, пластинки и пузыри
  chords: 'Gm7 | C9 | Gm7 | C9 | Gm7 | C9 | Eb F | D7', lead: undefined,
  jam: `g4/1 r g4 bb4 r c5 r d5 r/2 d5/1 c5 bb4 g4 f4 g4 | c5/1 r c5 d5 r e5 r g5 r/2 g5/1 e5 d5 c5 bb4 c5 | d5/1 r d5 f5 r g5 r bb5 r/2 bb5/1 g5 f5 d5 c5 d5 | e5/1 r e5 g5 r bb5 r c6 r/2 c6/1 bb5 g5 e5 d5 c5
    | g5/1 r g5 r bb5 r g5 r f5 d5 f5 g5 r/4 | g5/1 r g5 r c6 r bb5 r g5 e5 g5 bb5 r/4 | bb5/2 g5 eb5 g5 a5 f5 c5 f5 | f#5/2! a5 d6/4! r/4 d5/2 g5`,
  chop: '..x,..x,.x..x,x,', scratch: '............x.x.|........x..x..x.', bloop: 'x..x....x..x..x.', bass: '1..81.8.1..8157.|1..81.8.1..58.b.', clav: undefined, zap: '................|................|................|..x.x.x.........', sky: undefined,
};
export const disko = {
  bpm: 120, scale: [7, 9, 10, 0, 2, 3, 5], home: 7, minor: true, swing: [.25, .555], note: 'synth', gain: 1,
  band: {
    box: { on: 'box', as: 'tune', layer: [0, 2], db: -8.5, wet: .5 }, pad: { on: 'pad', as: 'stab', layer: [0, 3], low: 50, n: 4, db: -14, wet: .3 },
    kick: { on: 'kickHouse', as: 'hit', layer: 1, db: -8 }, clap: { on: 'clap', as: 'hit', layer: 1, db: -8, wet: .15 }, hat: { on: 'hat', as: 'hit', layer: 1, db: -12, pan: .2 }, open: { on: 'hatOpen', as: 'hit', layer: 1, db: -13.5, pan: .15 }, shaker: { on: 'shaker', as: 'hit', layer: 4, db: -21.5, pan: -.4 },
    bass: { on: 'sbass', as: 'bass', layer: 2, low: 31, db: -5, short: .8 },
    chop: { on: 'chop', as: 'stab', layer: 3, low: 62, n: 3, short: .7, roll: .006, db: -1, pan: .4, wet: .08 }, keys: { on: 'epiano', as: 'stab', layer: 3, low: 55, n: 4, db: -7, pan: -.25, wet: .15 },
    lead: { on: 'synth', as: 'tune', layer: 4, db: -3, pan: .05, wet: .2 }, strings: { on: 'strings', as: 'tune', layer: 4, db: -4, wet: .25 }, jam: { on: 'clav', as: 'tune', layer: 4, db: -3.5, pan: .05, wet: .12 }, bubble: { on: 'synth', as: 'arp', layer: 4, low: 67, db: -16.5, pan: .3, wet: .35 },
    clav: { on: 'clav', as: 'tune', layer: 5, db: -13, pan: -.45, wet: .1 }, sky: { on: 'strings', as: 'tune', layer: 5, db: -6, pan: .2, wet: .35 }, zap: { on: 'zap', as: 'hit', layer: 5, db: -8.5, pan: .4, wet: .3 }, bloop: { on: 'bloop', as: 'hit', layer: 5, db: -7.5, pan: -.35, wet: .3 }, scratch: { on: 'scratch', as: 'hit', layer: 5, db: -9.5, pan: .3, wet: .05 }, crash: { on: 'crash', as: 'hit', layer: 3, db: -12.5, wet: .1 },
    hits: { on: 'trumpet', as: 'tune', layer: 5, db: -6.5, pan: -.3, wet: .2 }, bright: { on: 'strings', as: 'tune', layer: 6, db: -8, pan: -.3, wet: .25 }, cow: { on: 'cow', as: 'hit', layer: 6, db: -10, pan: .35 },
  },
  parts: { A, A2, B, C, D }, form: ['A', 'A2', 'B', 'C', 'A2', 'B', 'D', 'B'],
};
