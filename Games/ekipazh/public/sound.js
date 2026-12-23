// Что и когда звучит. Сами звуки нарисованы в synth.js. В вакууме всё глохнет: остаются сердце и дыхание.
import { TIME } from './rules.js';
import { record } from './synth.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), pick = list => list[Math.floor(Math.random() * list.length)];
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19], SPEED = { start: 1, echo: 1.03, count: 1.03, signs: 1.06, stuff: 1.06, vacuum: 1.06, landing: 1.12 }; // чем дальше, тем музыка быстрее и выше
const MUSIC = .5, OPEN = 18000, heard = new Map(), clock = {}, dial = new Map();
let tapes = null, bus, muffle, song = null, motor = null, voices = 0, tune = 1;

// Ручка: плавно ведём значение и не трогаем его, пока цель та же
function turn(name, param, value, soft = .15) { if (dial.get(name) === value) return; dial.set(name, value); param.setTargetAtTime(value, Pult.audio.context.currentTime, soft); }
// inside: слышно в шлеме, даже когда воздуха снаружи нет
function hit(name, { volume = 1, rate = 1, pan = 0, delay = 0, inside = false } = {}) {
  const cut = tapes?.cuts[name]; if (!cut) return; const { context: c } = Pult.audio, now = c.currentTime;
  if (!now || voices > 20 || now + delay - (heard.get(name) ?? -1) < .045) return; heard.set(name, now + delay); voices++; // одинаковое разом не играем: выйдет только громче. now 0: браузер ещё не разрешил звук, копить нечего
  const src = new AudioBufferSourceNode(c, { buffer: cut.buffer, playbackRate: rate }), g = new GainNode(c, { gain: volume * cut.volume }), p = new StereoPannerNode(c, { pan });
  src.connect(g).connect(p).connect(inside ? Pult.audio.sounds : bus); src.onended = () => { voices--; }; src.start(now + delay);
}
// Раз в сколько-то секунд игры
function every(name, seconds, dt, play) { clock[name] = (clock[name] ?? seconds) + dt; if (clock[name] >= seconds) { clock[name] = 0; play(); } }
const side = ({ game }, id) => { const list = game.list().sort((a, b) => a.window - b.window), i = list.findIndex(s => s.id === id); return i < 0 || list.length < 2 ? 0 : (i / (list.length - 1) - .5) * .9; }; // где на табло, оттуда и звук
const note = n => 2 ** (n / 12);

function start() {
  const { context: c, music } = Pult.audio, now = c.currentTime + .05, filter = new BiquadFilterNode(c, { frequency: 420, Q: .7 }), all = new GainNode(c, { gain: MUSIC }); filter.connect(all).connect(music);
  const layer = (buffer, gain) => { const src = new AudioBufferSourceNode(c, { buffer, loop: true }), g = new GainNode(c, { gain }); src.connect(g).connect(filter); src.start(now); return { src, gain: g.gain }; };
  song = { filter: filter.frequency, gain: all.gain, base: layer(tapes.base, 1), hot: layer(tapes.hot, 0) };
  const m = new AudioBufferSourceNode(c, { buffer: tapes.hum, loop: true }), low = new BiquadFilterNode(c, { frequency: 180, Q: .8 }), g = new GainNode(c, { gain: 0 }); m.connect(low).connect(g).connect(bus); m.start(); motor = { gain: g.gain, tone: low.frequency, rate: m.playbackRate };
}

const DEEDS = {
  order: (e, w) => hit('order', { rate: note([0, 2, 4, 7][(w.people.get(e.by)?.number ?? 1) % 4]), pan: side(w, e.by) }), // у каждого свой позывной
  fix(e, w) { hit(e.double ? 'both' : 'fix', { rate: note(SCALE[Math.min(SCALE.length - 1, e.series - 1)]) * tune, pan: side(w, e.owner) }); if (e.close) hit('phew', { delay: .16 }); },
  miss(e, w) { if (w.game.phase === 'shock') { hit('crash', { rate: .85 }); return hit('rip', { delay: .12 }); } hit(pick(['boom', 'crash']), { rate: .92 + Math.random() * .16 }); hit('honk', { delay: .22, pan: side(w, e.by) }); if (w.game.hull < 45) hit('groan', { delay: .35, volume: .7, rate: .9 + Math.random() * .2 }); },
  short: (e, w) => hit('zap', { pan: side(w, e.who), rate: 1 - e.level * .08 }),
  half: (e, w) => hit('half', { rate: tune, pan: side(w, e.who) }), unhalf: () => hit('unhalf'),
  rock() { hit('title', { volume: .7, rate: 1.19 }); hit('fly', { volume: 1 }); },
  beat: e => e.left ? hit('count') : hit('now'),
  shot: (e, w) => hit('laser', { rate: (e.hit ? 1 : .7) * note([0, 3, -2, 5][(w.people.get(e.who)?.number ?? 1) % 4]), pan: side(w, e.who) }),
  blast(e, { game }) { if (e.late.length) { hit('crash', { rate: .8 }); hit('groan', { delay: .3 }); } else { hit('shatter'); hit('yes', { delay: .3, rate: tune }); } if (game.event?.waves[game.event.wave] !== undefined) hit('near', { delay: .15 }); },
  whale() { hit('whale'); clock.snore = 2.4; },
  asleep: () => hit('yes', { delay: .5, rate: tune }), woke: () => hit('roar'),
  go(e, { game }) { if (game.silent) return hit('hiss'); hit('whoosh'); if (e.leg === 0) hit('ignite', { volume: .6, rate: 1.3 }); },
  break(e, { game }) { if (game.legs[e.leg - 1] === 'vacuum') hit('air', { delay: .1 }); hit('yes', { rate: tune }); },
  landing() { hit('fall'); hit('fly', { volume: .5, rate: .62 }); },
  tap: () => hit('puff', { rate: .85 + Math.random() * .4, pan: Math.random() * .6 - .3 }),
  won(e) { hit('thud', { volume: .6 + .4 * (1 - e.soft), rate: .85 + e.soft * .25 }); if (e.soft < .5) hit('groan', { delay: .3 }); Pult.audio.play(tapes.win, { volume: .62, music: true }); },
  lost() { hit('groan', { rate: .8 }); hit('wah', { delay: 3.4 }); hit('sos', { delay: 7.1 }); },
  joined: () => hit('hello'), left: () => hit('bye'), redeal: () => hit('deal', { delay: .3 }),
};

export const sound = {
  async prepare() {
    try { const { context: c, sounds } = Pult.audio; bus = new GainNode(c); muffle = new BiquadFilterNode(c, { frequency: OPEN, Q: .5 }); bus.connect(muffle).connect(sounds); tapes = await record(); }
    catch (e) { console.warn('Звук не собрался, играем молча', e); }
  },
  start(world) { if (!tapes) return; start(); hit('ignite'); hit('title', { delay: .5 }); },
  react(e, world) { if (tapes) DEEDS[e.type]?.(e, world); },
  cue(name, o) { hit(name, o); },                       // то, что начинает сама картинка: заплатки, взрывы, салют
  step(dt, world) {
    if (!song) return; const { game, clock: time } = world, { phase, event: e } = game, leg = game.legs[game.leg], t = game.time - game.since, was = t - dt, airless = game.silent;
    const calm = ['intro', 'break', 'redeal', 'shock'].includes(phase), whale = e?.name === 'whale', over = phase === 'won' || phase === 'lost', cross = at => was < at && t >= at;
    // Музыка
    tune = SPEED[leg] ?? 1; const rate = phase === 'lost' ? .25 : phase === 'shock' ? .55 : tune; for (const k of ['base', 'hot']) turn(`${k}Rate`, song[k].src.playbackRate, rate, phase === 'lost' ? .5 : phase === 'shock' ? .12 : .3);
    const hurry = game.orders.some(o => o.left < o.total * .3), panic = clamp((55 - game.hull) / 30) * .8 + (leg === 'landing' ? .45 : 0) + (hurry ? .25 : 0) + (e?.name === 'rock' ? .5 : 0);
    turn('hot', song.hot.gain, calm || whale ? 0 : Math.round(clamp(panic) * 10) / 10, .3);
    turn('filter', song.filter, airless ? 90 : calm || whale ? 480 : phase === 'lost' ? 300 : OPEN, airless ? .5 : .12); turn('song', song.gain, over || airless && phase !== 'redeal' ? 0 : MUSIC * (whale ? .45 : calm ? .8 : 1), phase === 'lost' ? .45 : phase === 'won' ? .04 : .3);
    // Воздуха нет: звук доходит только через корпус
    turn('muffle', muffle.frequency, airless ? 340 : OPEN, airless ? .55 : .1);
    // Двигатель
    const fire = phase === 'landing' ? .5 + clamp(game.soft) * .5 : over ? 0 : phase === 'intro' ? .34 : .22; turn('motor', motor.gain, airless ? .5 : fire, .35); turn('tone', motor.tone, phase === 'landing' ? 520 : 190 + 40 * game.leg, .4);
    // Часики самого срочного слова
    const last = phase === 'play' ? game.orders.filter(o => o.left > 0 && o.left < o.total * .3).sort((a, b) => a.left - b.left)[0] : null, beat = last ? `${last.id}/${Math.ceil(last.left / .27)}` : null;
    if (beat && beat !== clock.tick) hit('tick', { rate: last.left < last.total * .15 ? 1.25 : 1, inside: true }); clock.tick = beat;
    if (airless) { every('heart', .5 + clamp(game.hull / 100) * .55, dt, () => hit('heart', { inside: true })); every('breath', 3.6, dt, () => { hit('inhale', { inside: true }); hit('exhale', { delay: 1.7, inside: true }); }); }
    else if (phase === 'play' && game.hull < 25) every('klaxon', 3.4, dt, () => hit('klaxon'));
    if (whale && e.end === null) every('snore', 3.9, dt, () => hit('snore'));
    // Большие надписи
    if (phase === 'break') { if (cross(TIME.briefing)) hit('title', { rate: tune }); game.report.slips.forEach((s, i) => { if (cross(.5 + i * .28)) hit('row', { rate: 1 + i * .12 }); }); }
  },
  lab: () => ({ get tapes() { return tapes; }, song, dial, get voices() { return voices; } }),
};
