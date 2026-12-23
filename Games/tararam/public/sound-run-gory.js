// Бег «Струнные горы»: бешеная гитара, хлопки, скрипка и «хэй!». 56 тактов.
const STR = 'X.xxX.xxX.xxX.xx';
const A = {
  chords: 'Em | D | C | B7 | Em | D | C | B7', stomp: 'X...X...X...X...', palms: '..x...x...x...x.', palm: 'o..o..o.o..o..o.', train: 'xoXoxoXoxoXoxoXo', bass: '1.1.5.5.8.8.5.b.', gtr: STR, tamb: '....x.......x...',
  lead: `e5/2 g5 b5 g5 e5/1 f#5 g5/2 b5/4! | a5/2 f#5 d5 f#5 a5/4! f#5/2 d5 | g5/2 e5 c5 e5 g5/1 a5 g5/2 e5/4! | f#5/2 d#5 b4 d#5 f#5/4! a5 | b5/2 b5 g5 b5 e6/4! b5/2 g5 | a5/2 a5 f#5 a5 d6/4! a5/2 f#5 | g5/2 g5 e5 g5 c6/4! g5/2 e5 | f#5/2 a5 b5 a5 f#5 d#5 b4 e5`,
  hey: '................|............X...|................|............X...', crash: 'x...............|................|................|................|x...............|................|................|................',
};
const START = { // хлопки разгоняются, гитара дрожит
  chords: 'Em | Em | B7 | B7', stomp: 'X...............|X.......X.......|X...X...X...X...|X.X.X.X.X.X.X.X.', palms: 'x.......x.......|x...x...x...x...|x.x.x.x.x.x.x.x.|xxxxxxxxxxxxxxxx', gtr: 'X---------------|X-------X.xxX.xx|X.xxX.xxX.xxX.xx|xxxxxxxxxxxxX...', bass: '1-------1-------|1-------1---5---|1...1...1...1...|1.1.1.1.1.1.b.b.',
  lead: 'b4/2! e5! b5/12! | b4/2! e5! g5/8! b5/4! | f#5/2 a5 b5/4! f#5/2 a5 b5/4! | d#5/2 f#5 a5 b5 a5/2 f#5 b4 e5', hey: '............X...|............X...|....X.......X...|X...X...X...X...', swell: '................|................|................|....x...........', crash: 'x...............|................|x...............|................',
};
const A2 = { ...A, fiddle: A.lead, lead: undefined, under: '@fiddle-2', kick: 'X..x..x.X..x..x.', cimb: '0123012301230123' };
const B = { ...A,
  chords: 'Am | D | Em | Em D | C | D | G | B7', kick: 'X..x..x.X..x..x.', lead: undefined, cimb: '0123012301230123', strings: 'x-------x-------', under: '@fiddle-2',
  fiddle: `c5/6!^ e5/2 a5/4! b4/2 e5 | f#5/6!^ a5/2 d6/4! b4/2 e5 | g5/2! f#5 e5 c5 e5/4! g5 | b5/2! b5 b5 a5 g5 f#5 d5 g5 | e5/6!^ g5/2 c6/4! d5/2 g5 | a5/6!^ d6/2 a5/4! d5/2 g5 | b5/2! a5 g5 e5 g5/4! b5 | a5/2 f#5 d#5 f#5 b5/4'! b5/4'!`,
  hey: '................|................|................|................|................|................|................|........X...X...',
};
const C = { // брейк: ладони и каблуки
  chords: 'Em | Em | C | B7', stomp: 'X..X..X...X.X...', palms: '..x..x..x.x..x.x', palm: 'xoxxoxxoxoxxoxxo', bass: '1..1..1...1.5...|1..1..1...1.8.5.', hey: '........X...X...|................|........X...X...|................', gtr: 'X..x..x.........|X..x..x...x.x...', lead: 'r/16 | r/8 b4/1 d5 e5 g5 a5 g5 e5 d5 | r/16 | r/8 b4/1 d#5 f#5 a5 b5 a5 f#5 d#5', crash: 'x...............|................|................|................',
};
const UP = {
  chords: 'Am | B7 | C#7 | C#7', stomp: 'X...X...X...X...|X...X...X...X...|X.X.X.X.X.X.X.X.|XXXXXXXXXXXXX...', palms: 'x...x...x...x...|x...x...x...x...|x.x.x.x.x.x.x.x.|xxxxxxxxxxxxx...', gtr: 'xxxxxxxxxxxxxxxx|xxxxxxxxxxxxxxxx|XxxxXxxxXxxxXxxx|XxXxXxXxXxXxX...', bass: '1.1.1.1.1.1.1.1.|1.1.1.1.1.1.1.1.|1.1.1.1.1.1.1.1.|8.8.8.8.8.8.8...',
  fiddle: 'a4/2 c5 e5 a5 c6/4! a5/2 c6 | b4/2 d#5 f#5 b5 d#6/4! b5/2 d#6 | c#5/2 f5 g#5 c#6 f6 c#6 g#5 c#6 | f6/2! f6 g#6 g#6 b6/4\'! c#5/2! f#5!', swell: '................|................|................|....x...........', riser: '................|............x...|................|................', hey: '................|................|X...X...X...X...|X.X.X.X.X.X.....',
};
const TOP = { ...B, up: 2, dyn: 1.05, gtr: 'XxxxXxxxXxxxXxxx', tamb: 'xoXoxoXoxoXoxoXo', whoop: '@fiddle+2', hey: '............X...|............X...|................|................|............X...|............X...|................|........X...X...' };
const REEL = { ...A2, up: 2, dyn: 1.05, chords: 'Em | G | D | A | Em | G | D | B7', tamb: 'xoXoxoXoxoXoxoXo', strings: 'x-------x-------', gtr: 'XxxxXxxxXxxxXxxx', under: undefined,
  fiddle: `e5/1 b5 g5 b5 e5 b5 g5 b5 f#5/2 g5 e5/4! | d5/1 b5 g5 b5 d5 b5 g5 b5 a5/2 g5 b5/4! | f#5/1 a5 d6 a5 f#5 a5 d6 a5 e5/2 f#5 d5/4! | e5/1 a5 c#6 a5 e5 a5 c#6 a5 b5/2 a5 c#6/4!
    | b5/1 g5 e5 g5 b5 e6 b5 g5 e5/2 g5 b5/4! | d6/1 b5 g5 b5 d6 g5 b5 d6 b5/2 a5 g5/4! | a5/1 f#5 d5 f#5 a5 d6 a5 f#5 d5/2 f#5 a5/4! | b5/1 a5 f#5 d#5 b4 d#5 f#5 a5 b5/4'! b5/4'!`, lead: 'e4/8! g4 | d4/8! b4 | d4/8! f#4 | e4/8! c#4 | e4/8! g4 | d4/8! b4 | f#4/8! a4 | b4/8! r/8', hey: '............X...' };
const END = {
  up: 2, chords: 'Am | B7 | Em | Em', stomp: 'X...X...X...X...|X...X...X...X...|X...X...X.......|X...X...X.......', palms: 'x.x.x.x.x.x.x.x.|xxxxxxxxxxxxxxxx|x...x...x.......|x...x...x.......', gtr: 'XxxxXxxxXxxxXxxx|XxxxXxxxXxxxXxxx|X...X...X-------|X...X...X-------', bass: '1.1.1.1.5.5.5.5.|1.1.1.1.5.5.b.b.|1...1...1-------|1...1...1-------',
  fiddle: 'c5/4! e5/2 a5 c6/4! e6 | d#6/4! b5/2 f#5 b4/4! b4/2 e5 | r/4 b4/4\'! e5/8! | b4/4\'! e5/4\'! e5/8!', under: '@fiddle-2', hey: '................|................|X...X...X.......|X...X...X.......', crash: 'x...............|................|........x.......|........X.......', kick: 'X...X...X...X...|X...X...X...X...|X...X...X.......|X...X...X.......',
};
export const goryRun = {
  bpm: 160, scale: [4, 6, 7, 9, 11, 1, 2], home: 4, minor: true, swing: [.25, .5], note: 'cimb', run: true, stab: 'guitar', gain: 1,
  band: {
    stomp: { on: 'stomp', as: 'hit', db: -7.5, wet: .05 }, kick: { on: 'kickRoom', as: 'hit', db: -9.5 }, palms: { on: 'palms', as: 'hit', db: -5.5, pan: .15, wet: .15 }, palm: { on: 'palm', as: 'hit', db: -8, pan: -.4, wet: .12 }, train: { on: 'brush', as: 'hit', db: -17.5, pan: .25 }, tamb: { on: 'tamb', as: 'hit', db: -22.5, pan: -.45 },
    bass: { on: 'upright', as: 'bass', low: 28, db: -4 }, gtr: { on: 'steel', as: 'stab', low: 52, n: 4, short: .8, roll: .012, db: -9.5, pan: -.3, wet: .1 },
    lead: { on: 'steel', as: 'tune', db: -4.5, pan: .1, wet: .18 }, fiddle: { on: 'fiddle', as: 'tune', db: -7.5, pan: .1, wet: .18 }, under: { on: 'fiddle', as: 'tune', db: -14, pan: -.35, wet: .15 }, whoop: { on: 'whistle', as: 'tune', db: -15, pan: .35, wet: .25 }, cimb: { on: 'cimb', as: 'arp', low: 64, db: -18.5, pan: .45, wet: .12 }, strings: { on: 'strings', as: 'stab', low: 59, n: 3, db: -10.5, wet: .2 },
    hey: { on: 'hey', as: 'hit', db: -7.5, wet: .2 }, crash: { on: 'crash', as: 'hit', db: -13.5, wet: .1 }, swell: { on: 'swell', as: 'hit', db: -9.5 }, riser: { on: 'riser', as: 'hit', db: -20 },
  },
  parts: { START, A, A2, B, C, UP, TOP, REEL, END }, form: ['START', 'A', 'A2', 'B', 'C', 'UP', 'TOP', 'REEL', 'END'], loop: 1,
};
