// «Тихий час»: шкатулка укачивает, а музыканты за дверью никак не улягутся. Ми-бемоль мажор.
const SWING = [.5, .655];
const A = { // колыбельная, ровно, под часы
  chords: 'Eb | Cm | Ab | Bb7 | Ab | Bb7 | Eb Cm | Eb',
  tick: 'x.......x.......', tock: '....o.......o...', brush: '................|............,...', bass: '1-------5-------|1-------5---b---', vibes: 'x-------o-------', pad: 'x---------------',
  box: 'g5/6 bb5/2 eb5/8 | g5/6 f5/2 eb5/8 | c5/4 eb5 ab5 g5 | f5/12 bb4/2 eb5 | c5/8 r/4 bb4/2 eb5 | f5/8 r/4 bb4/2 eb5 | g5/4 f5 eb5 c5 | eb5/12 r/4',
  lead: 'bb4/16, | c5/16, | ab4/8, c5 | d5/16, | eb5/16, | d5/16, | eb5/8, g4 | g4/12, r/4', pizz: '0.2.1.2.0.2.1.2.', choir: 'o---------------',
};
const A2 = { ...A, // в колыбельную уже лезет синкопа
  tick: 'x.......x.......|x.......x...x...', brush: '....o.......o...|....o.......o.,o', bass: '1-------5-------|1---5---8-5.b...|1-------5-------|1---3---5-7.b...', sneak: 'r/16 | r/10 g4/2 bb4 c5 | r/16 | r/8 d5/2\' f5\' ab5/4^ | r/16 | r/8 bb4/2 d5 f5/4^ | r/16 | r/16', swing: SWING, hush: '................|................|................|................|................|................|................|....x...........',
};
const B = { ...A, // сорвались!
  swing: SWING, dyn: 1.05, chords: 'Eb6 | C7 | Fm7 | Bb7 | Eb6 | C7 | Fm7 Bb7 | Eb6',
  tick: undefined, tock: undefined, ride: 'x...x.o.x...x.o.|x...x.o.x...x.o.|x...x.o.x...x.o.|x...x.o.x...x.o.|x...x.o.x...x.o.|x...x.o.x...x.o.|x...x.o.x...x.o.|x...............', brush: '....x.......x...|....x...o...x.o.|....x.......x...|....x.o.....x.oo|....x.......x...|....x...o...x.o.|....x.......x...|x...............', kick: 'x.......o.......|x.......o.....x.|x.......o.......|x.......o.....x.|x.......o.......|x.......o.....x.|x.......o.......|x...............',
  bass: '1---3---5---6---|1---3---5---b---|1---3---5---8---|1---7---5---b---|1---3---5---6---|1---3---5---b---|1---3---1---b---|1.5.1...........', vibes: '......x.......x.|..x-......x-....|......x.......x.|..x-......x-....|......x.......x.|..x-......x-....|......x.......x.|x.x.............',
  box: undefined, pizz: undefined, choir: undefined, pad: undefined,
  lead: `bb4/2 eb5 g5 bb5 c6/4! bb5/2 g5 | e5/4! g5/2 bb5/6! r/4 | ab4/2 c5 f5 ab5 g5/4! f5/2 eb5 | d5/4! f5/2 ab5/6! r/4 | g5/2 g5 bb5 g5 c6/4! bb5/2 g5 | e5/2 g5 bb5 c6 bb5/4! g5 | ab5/2 f5 c5 eb5 d5 f5 ab5/4! | g5/2' eb5'! r/12`,
  brassy: `r/16 | r/10 e4/2' g4' bb4' | r/16 | r/10 d4/2' f4' ab4' | r/16 | r/10 e4/2' g4' bb4' | r/16 | g4/2'! eb4'! r/12`, hush: '................|................|................|................|................|................|................|........X.......',
  dream: 'g5/8, eb5 | e5/8, g5 | f5/8, c5 | d5/8, f5 | g5/8, eb5 | e5/8, bb4 | c5/8, d5 | eb5/12, r/4',
};
const C = { ...A, // страшный сон Цыца: тема в до миноре
  chords: 'Cm | Ab | Fm | G7 | Ab | G7 | Cm Ab | Bb7',
  box: 'c5/4 eb5 g5/8 | ab5/4 g5 eb5/8 | f5/4 ab5 c6/8 | b5/4 g5 d5 g4/2 c5 | ab4/8 r/4 g4/2 c5 | d5/8 r/4 g4/2 c5 | eb5/4 d5/2 c5 ab4/4 c5 | bb4/8 d5/4 f5',
  lead: 'eb5/16, | c5/16, | ab4/16, | b4/16, | eb5/16, | d5/16, | g4/8, ab4 | f4/16,', pizz: '0...1...2...1...', choir: 'x---------------', tsyk: '................|................|................|..........x.....|................|..........x.....|................|................', timp: 'x...............|................',
};
const D = { ...B, // тема в полный свинг
  dyn: 1.08, chords: 'Ab | Bb7 | Eb | C7 | Fm7 | Bb7 | Eb C7 | Fm7 Bb7', ride: 'x...x.o.x...x.o.', kick: 'x.......x.......|x.......x.....x.', brush: '....x.......x...|....x...o...x.oo', snap: '....x.......x...',
  bass: '1---3---5---b---|1---3---5---b---|1---3---5---b---|1---3---5---b---|1---3---5---b---|1---7---5---b---|1---b---1---b---|1---b---1---b---', vibes: '......x.......x.|..x-......x-....',
  lead: undefined, brassy: `c5/6!^ r/2 eb5 c5 bb4 eb5 | f5/6!^ r/2 ab5 f5 bb4 eb5 | g5/2! f5 eb5 c5 eb5/4 g5/2 bb5 | bb5/4! g5/2 e5/6! c5/2 e5 | f5/6!^ r/2 ab5 g5 f5 eb5 | d5/6!^ r/2 f5 ab5 bb5 ab5 | g5/2! bb5 g5 eb5 e5 g5 bb5 g5 | ab5/2 f5 c5 ab5 f5/4' bb4/2 eb5`,
  reply: `r/6 ab5/2 c6 ab5 r/4 | r/6 d6/2 bb5 ab5 r/4 | r/8 bb5/2 g5 eb5 g5 | r/8 bb5/2 e6 c6 bb5 | r/6 c6/2 ab5 f5 r/4 | r/6 bb5/2 f5 ab5 r/4 | r/16 | r/8 bb5/2 ab5 f5 d5`, hush: undefined, choir: 'o---------------',
  dream: 'c5/8, bb4/4 eb5 | f5/8, bb4/4 eb5 | g5/8, eb5 | e5/8, g5 | f5/8, ab5 | d5/8, f5 | g5/8, e5 | f5/8, d5',
};
export const chas = {
  bpm: 100, scale: [3, 5, 7, 8, 10, 0, 2], home: 3, minor: false, swing: [.25, .5], note: 'box', gain: .8,
  band: {
    box: { on: 'box', as: 'tune', layer: 0, db: -6, wet: .5, short: 1.2 }, dream: { on: 'box', as: 'tune', layer: [0, 3], db: -8.5, wet: .5 }, pad: { on: 'pad', as: 'stab', layer: 0, low: 51, n: 3, db: -14, wet: .35 },
    tick: { on: 'tick', as: 'hit', layer: 1, db: -11, pan: -.25, wet: .3 }, tock: { on: 'tock', as: 'hit', layer: 1, db: -8.5, pan: .25, wet: .3 }, brush: { on: 'brush', as: 'hit', layer: 1, db: -8, wet: .12 }, ride: { on: 'ride', as: 'hit', layer: 1, db: -15.5, pan: .3, wet: .1 }, kick: { on: 'kickRoom', as: 'hit', layer: 1, db: -5 }, timp: { on: 'tupan', as: 'hit', layer: 1, db: -9, wet: .3 },
    bass: { on: 'upright', as: 'bass', layer: 2, low: 31, db: -2 },
    vibes: { on: 'vibes', as: 'stab', layer: 3, low: 58, n: 3, db: -6.5, pan: -.3, wet: .25 }, pizz: { on: 'pizz', as: 'arp', layer: 3, low: 63, db: -8, pan: .4, wet: .25 },
    lead: { on: 'clarinet', as: 'tune', layer: 4, db: -4, pan: .08, wet: .25 }, brassy: { on: 'horn', as: 'tune', layer: 4, db: -4, pan: -.1, wet: .2 }, sneak: { on: 'horn', as: 'tune', layer: 4, db: -6.5, pan: -.35, wet: .25 },
    choir: { on: 'ooh', as: 'stab', layer: 5, low: 58, n: 3, db: -6, wet: .4 }, reply: { on: 'clarinet', as: 'tune', layer: 5, db: -9, pan: .35, wet: .2 }, hush: { on: 'hush', as: 'hit', layer: 1, db: -13, wet: .2 }, tsyk: { on: 'tsyts', as: 'hit', layer: 5, db: -8, wet: .5 }, snap: { on: 'snap', as: 'hit', layer: 5, db: -5, pan: -.2, wet: .15 },
    bright: { on: 'trumpet', as: 'tune', layer: 6, db: -10.5, pan: .25, wet: .25 },
  },
  parts: { A, A2, B, C, D, D2: { ...D, bright: '@brassy+2' }, B2: { ...B, bright: '@lead-2', snap: '....x.......x...|....x.......x...|....x.......x...|....x.......x...|....x.......x...|....x.......x...|....x.......x...|................' } }, form: ['A', 'B', 'A2', 'C', 'D', 'A2', 'B2', 'D2'],
};
