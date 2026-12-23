// Бег «Диско-глубина»: рейв. Брейк на 80-й доле, дроп на 128-й. 56 тактов.
const FOUR = 'X...X...X...X...';
const A = {
  chords: 'Gm | Gm | Eb | F | Gm | Gm | Eb | D', kick: FOUR, clap: '....X.......X...', open: '..x...x...x...x.', hat: 'o.,oo.,oo.,oo.,o', bass: '..11..11..11..18|..11..11..18..58', acid: '0.10.2.10.1.3.21', stab: 'x..x..x...x..x..',
  lead: `g5/3! g5! bb5/2 a5 g5 d5/4 | g5/3! g5! d6/2 c6 bb5 g5/4 | eb5/3! g5! bb5/2 g5 eb5 g5/4 | f5/3! a5! c6/2 a5 f5 c5/4 | g5/3! g5! bb5/2 a5 g5 d5/4 | d6/3! d6! c6/2 bb5 a5 g5/4 | bb5/3! g5! eb5/2 g5 bb5 eb6/4 | d6/3! a5! f#5/2 d5 a5 d5 g5`,
  crash: 'x...............|................|................|................|x...............|................|................|................', zap: '................|................|................|..........x.x...',
};
const START = {
  chords: 'Gm | Gm | D7 | D7', kick: FOUR + '|' + FOUR + '|X...X...X...X...|X...X...X.X.XXXX', hat: 'o.o.o.o.o.o.o.o.|o.,oo.,oo.,oo.,o', acid: '0.0.1.0.0.0.1.2.|0.10.2.10.1.3.21|0.10.2.10.1.3.21|0123012301230123', clap: '................|............X...|....X.......X...|....X.X.X.X.xxxx', lead: 'd5/2! g5! d6/12! | d5/2! g5! bb5/12! | r/16 | r/8 a5/2 c6 d5 g5', riser: '................|................|x...............|................', bass: '................|................|1.1.1.1.1.1.1.1.|1.1.1.1.8.8.8.8.', crash: 'x...............|................|................|................',
};
const B = { ...A, // тема широкой пилой
  chords: 'Eb | F | Gm | Gm | Eb | F | Bb | D', lead: undefined, stab: undefined, keys: 'x..x..x...x..x..',
  saws: `eb5/6!^ g5/2 bb5/4! d5/2 g5 | a5/6!^ f5/2 c6/4! d5/2 g5 | bb5/2! a5 g5 eb5 g5/4! bb5 | d6/2! c6 bb5 a5 g5/4! d5/2 g5 | eb5/6!^ g5/2 bb5/4! f5/2 bb5 | c6/6!^ a5/2 f5/4! f5/2 bb5 | d6/2! c6 bb5 g5 bb5/8! | a5/2! f#5 a5 d6/6! d5/2 g5`,
};
const BREAK = { // бочка молчит: рояль и струнные вспоминают тему медленно
  dyn: .66, chords: 'Eb6 | F | Gm | Bb | Eb6 | F | Gm | D7', kick: 'X...............|................|................|................|X...............|................|................|................', clap: '................|............x...', keys: 'x-----x-----x---|x-----x-----x.x.', pads: 'x---------------', bass: '1---------------',
  strings: 'eb5/12! d5/2 g5 | a5/12! d5/2 g5 | bb5/6! a5/2 g5/8 | f5/12 d5/2 g5 | eb5/12! g5/2 bb5 | c6/12! a5/2 c6 | d6/8! bb5 | a5/8! f#5/4 d5/2 g5', bubble: '0213021302130213', hat: '................|................|................|................|,.,.,.,.,.,.,.,.|,.,.,.,.,.,.,.,.|o.o.o.o.o.o.o.o.|o.o.o.o.oooooooo', hoo: '................|................|................|x...............',
};
const UP = {
  chords: 'Eb | F | D | D', kick: 'X...X...X...X...|X...X...X...X...|X.X.X.X.X.X.X.X.|XXXXXXXXXXXX....', clap: 'x...x...x...x...|x...x...x...x...|x.x.x.x.x.x.x.x.|xxxxxxxxxxxx....', riser: '................|................|x...............|................', acid: '0.0.0.0.0.0.0.0.|1.1.1.1.1.1.1.1.|0120120120120120|012301230123....', keys: 'x..x..x...x..x..|x..x..x...x..x..|x.x.x.x.x.x.x.x.|xxxxxxxxxxxx....',
  saws: 'eb5/2 g5 bb5 g5 eb5 g5 bb5 eb6 | f5/2 a5 c6 a5 f5 a5 c6 f6 | d5/2 f#5 a5 d6 f#5 a5 d6 f#6 | a5/1 d6 f#6 d6 a5 d6 f#6 a6 d6/4\'! d5/2! g5!', hey: '................|................|................|............X...', swell: '................|................|................|....x...........',
};
const DROP = { ...B, dyn: 1.12, stab: 'x..x..x...x..x..', bright: '@saws+2', hey: '............X...|................', tom: '................|............1.8.', zap: '................|..........x.x...', crash: 'x...............|................|................|................' };
const DROP2 = { ...A, dyn: 1.1, saws: A.lead, lead: undefined, acid: '0123021301230321', bright: '@saws-2', sky: `d6/16! | bb5/16! | g5/16! | a5/16! | d6/16! | g6/16! | eb6/16! | d6/8! f#6`, hey: '................|............X...', cow: '..o...o...o..oo.' };
const A3 = { ...A, chords: 'Gm | Gm | Eb | D', scratch: '............x..x|........x..x....', lead: `d5/1' d5' g5' d5' bb5' g5' d5' g5' d5/4 g5 | g5/1' g5' bb5' g5' d6' bb5' g5' bb5' g5/4 bb5 | eb5/1' g5' bb5' g5' eb6' bb5' g5' bb5' eb5/4 g5 | d5/2 f#5 a5 d6 f#6/4! d5/2 g5` };
const END = {
  chords: 'Eb | F | Gm | Gm', kick: FOUR + '|' + FOUR + '|X...X...X.......|X...X...X.......', clap: '....X.......X...|....X...X.X.X.X.|X...X...X.......|X...X...X.......', bass: '..11..11..11..18|..11..11..18..58|1...1...1-------|1...1...1-------', keys: 'x..x..x...x..x..|x..x..x...x..x..|x...x...x-------|x...x...x-------', open: '..x...x...x...x.|..x...x...x...x.|................|................', acid: '0.10.2.10.1.3.21|0123012301230123|................|................',
  saws: 'eb5/6! g5/2 bb5/4! eb6 | f6/4! c6/2 a5 f5/4! d5/2 g5 | r/4 d5/4\'! g5/8! | d5/4\'! g5/4\'! g5/8!', bright: '@saws+2', hey: '................|................|X...X...X.......|X...X...X.......', crash: 'x...............|................|........x.......|........X.......',
};
export const diskoRun = {
  bpm: 140, scale: [7, 9, 10, 0, 2, 3, 5], home: 7, minor: true, swing: [.25, .5], note: 'synth', run: true, stab: 'rave', gain: 1,
  band: {
    kick: { on: 'kickHouse', as: 'hit', db: -9 }, clap: { on: 'clap', as: 'hit', db: -9, wet: .12 }, hat: { on: 'hat', as: 'hit', db: -13, pan: .2 }, open: { on: 'hatOpen', as: 'hit', db: -14.5, pan: .1 }, cow: { on: 'cow', as: 'hit', db: -10.5, pan: .35 }, tom: { on: 'timp', as: 'bass', low: 43, db: -8.5, wet: .1 },
    bass: { on: 'sbass', as: 'bass', low: 31, db: -5, short: .85 }, acid: { on: 'acid', as: 'arp', low: 43, db: -10.5, pan: -.15, wet: .08 }, stab: { on: 'organ', as: 'stab', low: 60, n: 4, short: .8, db: -5, pan: .25, wet: .2 }, keys: { on: 'piano', as: 'stab', low: 60, n: 4, short: .9, db: -6, pan: -.2, wet: .18 }, pads: { on: 'pad', as: 'stab', low: 55, n: 4, db: -7.5, wet: .3 },
    lead: { on: 'synth', as: 'tune', db: -3.5, pan: .05, wet: .2 }, saws: { on: 'saw', as: 'tune', db: -4, wet: .2 }, bright: { on: 'saw', as: 'tune', db: -10, pan: .35, wet: .2 }, strings: { on: 'strings', as: 'tune', db: -4.5, wet: .3 }, sky: { on: 'strings', as: 'tune', db: -13.5, pan: -.3, wet: .3 }, bubble: { on: 'synth', as: 'arp', low: 67, db: -17, pan: .4, wet: .35 },
    zap: { on: 'zap', as: 'hit', db: -9, pan: .4, wet: .25 }, scratch: { on: 'scratch', as: 'hit', db: -9.5, pan: -.3 }, hoo: { on: 'hoo', as: 'hit', db: -7, wet: .3 }, hey: { on: 'hey', as: 'hit', db: -7, wet: .2 }, crash: { on: 'crash', as: 'hit', db: -13.5, wet: .1 }, swell: { on: 'swell', as: 'hit', db: -9 }, riser: { on: 'riser', as: 'hit', db: -10.5 },
  },
  parts: { START, A, B, BREAK, UP, DROP, DROP2, A3, END }, form: ['START', 'A', 'B', 'BREAK', 'UP', 'DROP', 'DROP2', 'A3', 'END'], loop: 1,
};
