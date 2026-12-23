// Карта мира: идёт себе прохожий и насвистывает. Фа мажор, восьмые вразвалочку.
const A = {
  chords: 'F | Dm | Gm | C7 | F | D7 | Gm C7 | F',
  snap: '....x.......x...', shaker: 'x.o.x.o.x.o.x.o.', kick: 'x.........o.....', bass: '1---....5---....|1---....5---b...', uke: 'x...x.o...o.x.o.|x...x.o...o.o.x.',
  lead: `c5/2 f5 a5/6! g5/2 f5 d5 | f5/4 d5/2 a4/6 r/4 | bb4/2 d5 g5/6! f5/2 d5 bb4 | c5/4 e5/2 g5/6 r/4 | c5/2 f5 a5/6! bb5/2 a5 g5 | f#5/4 a5/2 d6/6! c6/4 | bb5/2 a5 g5/4 e5/2 f5 g5/4 | f5/8 r/4 c5/2 f5`,
  pad: 'x---------------', pizz: '....1...2...1...|....1...2...3...', glock: 'r/16 | r/8 a5/2 d6 f6 a6 | r/16 | r/8 g5/2 c6 e6 g6 | r/16 | r/8 a5/2 c6 f#6 a6 | r/16 | r/8 f6/2 c6 a5/4',
  box: 'c5/4, f5 a5/8 | f5/8, a4 | bb4/4, d5 g5/8 | c5/8, e5 | c5/4, f5 a5/8 | f#5/8, a4 | bb4/8, e5 | f5/8, c5',
};
const A2 = { ...A, shy: '@lead-2', ctr: 'r/16 | r/8 d4/2 f4 a4 d5 | bb4/8 g4 | e4/4 g4 bb4 c5 | a4/8 c5 | d5/8 a4 | g4/8 bb4 | a4/8 r/8', bass: '1---..1.5---....|1---..5.8---b...' };
const B = { ...A, // тема: свист, а второй голос у кларнета
  chords: 'Bb | C7 | F Dm | Gm C7 | Bb | Bbm6 | F | C7',
  lead: `d5/6! r/6 c5/2 f5 | g5/6! r/6 c5/2 f5 | a5/4! g5/2 f5 d5/4 f5 | d5/4 bb4/2 c5/6 r/4 | d5/6! r/2 f5 d5 c5 f5 | db5/6! r/2 f5 db5 c5 f5 | a5/4! c6/2 a5 g5/4 f5 | g5/12 c5/2, f5,`,
  ctr: 'r/6 bb4/2 f4 d4 r/4 | r/6 c5/2 bb4 g4 r/4 | c5/8 a4 | bb4/8 e4 | r/6 f4/2 bb4 d5 r/4 | r/6 f4/2 bb4 db5 r/4 | c5/8 a4 | bb4/4 g4 e4 c4', bass: '1---..1.5---....|1---..1.5---b...',
  box: 'd5/8, c5/4 f5 | g5/8, c5/4 f5 | a5/8, d5 | d5/8, c5 | d5/8, f5 | db5/8, f5 | a5/8, c5 | e5/8, g5',
};
const C = { ...A, // а что там за поворотом?
  chords: 'Dm | A7 | Dm | G7 | Bb | F | Gm7 | C7',
  lead: undefined, bass: '1...5...1...5...|1...5...1.3.5.b.', uke: '....x.......x.o.', pizz: '0.2.1.2.0.2.1.2.', kick: 'x.......o.......', tick: 'x...o...x...o...',
  ctr: `d4/2 f4 a4 d5 f5/4! a4 | e5/4! c#5/2 a4/6 r/4 | d4/2 f4 a4 d5 e5/4! f5 | d5/4! b4/2 g4/6 r/4 | bb4/2 d5 f5 bb5 a5/4! f5 | c5/4 a4/2 f4/6 r/4 | g4/2 bb4 d5 f5 d5/4! bb4 | c5/4 e5/2 g5/6! c5/2, f5,`,
  glock: 'r/16 | r/12 a5/2 e6 | r/16 | r/12 b5/2 d6 | r/16 | r/12 c6/2 f6 | r/16 | r/16', box: 'd5/8, a4 | c#5/8, e5 | d5/8, f5 | b4/8, d5 | bb4/8, d5 | a4/8, c5 | g4/8, bb4 | e5/8, g5',
};
export const map = {
  bpm: 104, scale: [5, 7, 9, 10, 0, 2, 4], home: 5, minor: false, swing: [.5, .6], note: 'glock', gain: .85,
  band: {
    box: { on: 'box', as: 'tune', layer: [0, 2], db: -9, wet: .5 }, pad: { on: 'accordion', as: 'stab', layer: 0, low: 53, n: 3, db: -15.5, wet: .3 },
    snap: { on: 'snap', as: 'hit', layer: 1, db: -5.5, pan: .15, wet: .2 }, shaker: { on: 'shaker', as: 'hit', layer: 1, db: -17, pan: -.35 }, kick: { on: 'kickWood', as: 'hit', layer: 1, db: -2.5 }, tick: { on: 'blockLo', as: 'hit', layer: 1, db: -12, pan: .4, wet: .25 },
    bass: { on: 'upright', as: 'bass', layer: 2, low: 29, db: -1.5 },
    uke: { on: 'uke', as: 'stab', layer: 3, low: 60, n: 4, short: 1.6, roll: .018, db: -1, pan: -.25, wet: .12 }, pizz: { on: 'pizz', as: 'arp', layer: 3, low: 65, db: -7, pan: .35, wet: .2 },
    lead: { on: 'whistle', as: 'tune', layer: 4, db: -5.5, pan: .05, wet: .28 }, ctr: { on: 'clarinet', as: 'tune', layer: 4, db: -9.5, pan: -.2, wet: .2 },
    glock: { on: 'glock', as: 'tune', layer: 5, db: -13.5, pan: .45, wet: .35 }, shy: { on: 'whistle', as: 'tune', layer: 6, db: -12.5, pan: -.4, wet: .35 },
  },
  parts: { A, A2, B, C }, form: ['A', 'A2', 'B', 'C', 'B', 'A2'],
};
