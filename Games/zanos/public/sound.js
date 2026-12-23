// Звук целиком из синтеза. Музыку сводим один раз при загрузке, моторы и визг резины живут всё время, остальное по событиям.
import { DRIFT } from './numbers.js';
import { clamp } from './rules.js';
import { random } from './track.js';

const hz = n => 440 * 2 ** ((n - 69) / 12); // номер ноты в частоту
// Во сколько раз поднять каждый звук, чтобы его было слышно поверх музыки. Подобрано по замерам громкости.
const LOUD = { press: 1.8, lamp: 1.4, go: 1.4, launch: 3, slide: 4.5, swap: 5.6, raise: 1.9, bank: 1.5, burst: 1.8, scrape: 2.9, bump: 1.3, off: 2.2,
  back: 1.4, push: 4, jump: 2, stunt: 1.4, cone: 2.1, finish: 1.9, phase: 1.8 };
// Три ночные мелодии. chords: аккорд на такт, tune: мелодия второй половины, [четверть, нота, сколько четвертей]
const SONGS = [
  { bpm: 112, chords: [[57, 60, 64], [53, 57, 60], [48, 55, 64], [55, 59, 62]],
    tune: [[0, 76, 1.5], [1.5, 74, .5], [2, 72, 2], [4, 72, 1], [5, 74, 1], [6, 69, 2], [8, 67, 1.5], [9.5, 69, .5], [10, 72, 2], [12, 74, 1.5], [13.5, 72, .5], [14, 71, 2]] },
  { bpm: 118, chords: [[50, 57, 65], [46, 58, 65], [55, 58, 62], [57, 61, 64]],
    tune: [[0, 74, .75], [.75, 77, .75], [1.5, 74, .5], [2, 69, 2], [4, 70, .75], [4.75, 74, .75], [5.5, 77, 2.5], [8, 79, 1], [9, 77, 1], [10, 74, 2], [12, 73, 1], [13, 76, 1], [14, 69, 2]] },
  { bpm: 126, chords: [[52, 59, 67], [48, 55, 64], [50, 57, 66], [47, 54, 62]],
    tune: [[0, 83, 1], [1, 79, .5], [1.5, 81, .5], [2, 79, 2], [4, 76, 1], [5, 79, .5], [5.5, 76, 2.5], [8, 78, 1], [9, 81, .5], [9.5, 78, .5], [10, 74, 2], [12, 78, 1.5], [13.5, 76, .5], [14, 74, 2]] },
];
function noise(context, seconds, seed) {
  const rnd = random(seed), b = context.createBuffer(1, Math.ceil(context.sampleRate * seconds), context.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; return b;
}

// Ноты кусками: каждый кусок сводится отдельно. Все сразу в одном сведении ждали бы своей очереди и тормозили остальных, вшестеро дольше.
// Дорожек три, по одной в канале: 0 бас и аккорды, 1 то, что идёт с эхом, 2 барабаны.
async function piece(seconds, rate, write) {
  const c = new OfflineAudioContext(3, Math.ceil(seconds * rate), rate), hiss = noise(c, 1, 3), merge = c.createChannelMerger(3); merge.connect(c.destination);
  const note = (type, f, t, long, volume, track, { cut, sweep, detune = 0, attack = .005, q = 1 } = {}) => {
    const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = detune;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + attack);
    g.gain.setTargetAtTime(0, t + long * .72, long * .14);
    if (cut) {
      const l = c.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = q; l.frequency.setValueAtTime(sweep ?? cut, t);
      l.frequency.exponentialRampToValueAtTime(cut, t + long * .6); o.connect(l).connect(g);
    } else o.connect(g);
    g.connect(merge, 0, track); o.start(t); o.stop(t + long * 1.6 + .05);
  };
  const burst = (t, long, volume, type, f, q = 1) => {
    const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; l.type = type;
    l.frequency.value = f; l.Q.value = q; g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + long);
    s.connect(l).connect(g).connect(merge, 0, 2); s.start(t, t % .5); s.stop(t + long);
  };
  const kick = t => {
    const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(165, t); o.frequency.exponentialRampToValueAtTime(44, t + .13);
    g.gain.setValueAtTime(.85, t); g.gain.exponentialRampToValueAtTime(.001, t + .3); o.connect(g).connect(merge, 0, 2); o.start(t); o.stop(t + .32);
  };
  write({ note, burst, kick }); return c.startRendering();
}

async function compose({ bpm, chords, tune }, rate) {
  const beat = 60 / bpm, bars = 8, length = bars * 4 * beat, tail = 1.6;
  const parts = chords.map(chord => piece(beat * 6.6, rate, ({ note, burst, kick }) => {
    const root = 33 + (chord[0] - 33) % 12;
    for (let i = 0; i < 8; i++) note('sawtooth', hz(root + (i % 4 === 3 ? 12 : 0)), i * beat / 2, beat * .42, .3, 0, { cut: 260, sweep: 1300, q: 5 });
    for (const n of chord) for (const d of [-9, 8]) note('sawtooth', hz(n), 0, beat * 4, .045, 0, { cut: 700, sweep: 1500, detune: d, attack: .18 });
    for (let i = 0; i < 16; i++) {
      const n = chord[[0, 1, 2, 1][i % 4]] + (i % 8 > 3 ? 24 : 12); note('square', hz(n), i * beat / 4, beat * .2, .035, 1, { cut: 1600, sweep: 3400 });
    }
    for (let i = 0; i < 4; i++) {
      const t = i * beat; kick(t); if (i % 2) { burst(t, .24, .42, 'bandpass', 1900, .7); note('triangle', 185, t, .1, .3, 2); }
      for (const [k, v] of [[0, .07], [.25, .05], [.5, .13], [.75, .05]]) burst(t + k * beat, .05, v, 'highpass', 8200);
    }
  }));
  parts.push(piece(beat * 16 + tail, rate, ({ note }) => {
    for (const [at, n, long] of tune) for (const d of [-6, 6]) note('sawtooth', hz(n), at * beat, long * beat, .07, 1,
      { cut: 2300, sweep: 4200, detune: d, attack: .02 });
  }));
  const loops = await Promise.all(parts), melody = loops.pop();
  // Сведение: бас и аккорды приседают под бочку, у арпеджио и мелодии эхо
  const c = new OfflineAudioContext(2, Math.ceil((length + tail) * rate), rate), master = c.createDynamicsCompressor();
  master.threshold.value = -14; master.ratio.value = 5; master.connect(c.destination); const pump = c.createGain(); pump.connect(master);
  for (let b = 0; b < bars * 4; b++) { const t = b * beat; pump.gain.setValueAtTime(.35, t); pump.gain.linearRampToValueAtTime(1, t + beat * .55); }
  const echo = c.createDelay(1), back = c.createGain(), wet = c.createGain(); echo.delayTime.value = beat * .75;
  back.gain.value = .36; wet.gain.value = .3; echo.connect(back).connect(echo); echo.connect(wet).connect(master);
  const lay = (buffer, t, bright) => {
    const s = c.createBufferSource(), split = c.createChannelSplitter(3), g = c.createGain(); s.buffer = buffer; g.gain.value = bright;
    s.connect(split); split.connect(pump, 0); split.connect(g, 1); g.connect(master); g.connect(echo); split.connect(master, 2); s.start(t);
  };
  for (let bar = 0; bar < bars; bar++) lay(loops[bar % 4], bar * 4 * beat, bar < 4 ? 1 : .8);
  lay(melody, 16 * beat, 1);
  // Хвост эха из конца кладём в начало: петля не щёлкает
  const buffer = await c.startRendering(), n = Math.round(length * rate),
    loop = new AudioBuffer({ numberOfChannels: 2, length: n, sampleRate: rate });
  for (let ch = 0; ch < 2; ch++) {
    const from = buffer.getChannelData(ch), to = loop.getChannelData(ch); to.set(from.subarray(0, n));
    for (let i = n; i < from.length; i++) to[i - n] += from[i];
  }
  return loop;
}

export class Sound {
  constructor({ solo, calm }) { this.solo = solo; this.calm = calm; this.cars = []; this.at = -1; this.last = {}; }
  load(count) {
    const { context: c, sounds } = Pult.audio; this.c = c; this.hiss = noise(c, 2, 8);
    // Музыку не ждём: пока читают правила, сведётся первая песня, за ней по очереди остальные. Не вышло: играем без музыки.
    let last = Promise.resolve(); this.songs = SONGS.map(s => last = last.then(() => compose(s, 32000)).catch(() => null));
    // Всё идёт через компрессор и мягкий потолок: четыре машины, брызги и финиш разом не должны хрипеть
    const soft = new WaveShaperNode(c, { curve: Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2) * .82) });
    this.bus = new GainNode(c, { gain: 3.2 });
    this.bus.connect(new DynamicsCompressorNode(c, { threshold: -14, ratio: 8 })).connect(new GainNode(c,
      { gain: .5 })).connect(soft).connect(sounds);
    this.low = new GainNode(c, { gain: 0 }); this.low.connect(this.bus);
    this.space = new ConvolverNode(c, { buffer: this.#room() }); this.space.connect(new GainNode(c, { gain: .5 })).connect(this.bus);
    const engine = c.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, .55, .7, .28, .34, .16, .2, .09]));
    for (let i = 0; i < count; i++) {
      const pan = new StereoPannerNode(c), tone = new BiquadFilterNode(c, { type: 'lowpass', frequency: 400, Q: 2 }),
        gain = new GainNode(c, { gain: 0 }), a = new OscillatorNode(c, { frequency: 50 }),
        b = new OscillatorNode(c, { frequency: 25, type: 'sawtooth', detune: 9 }), half = new GainNode(c, { gain: .4 });
      a.setPeriodicWave(engine); a.connect(tone); b.connect(half).connect(tone);
      tone.connect(gain).connect(pan).connect(this.low); a.start(); b.start();
      const skid = new AudioBufferSourceNode(c, { buffer: this.hiss, loop: true, playbackRate: .9 + i * .07 }),
        band = new BiquadFilterNode(c, { type: 'bandpass', frequency: 1500, Q: 1.1 }), wet = new GainNode(c, { gain: 0 }),
        cry = new OscillatorNode(c, { type: 'triangle', frequency: 760 }), cry2 = new OscillatorNode(c, { type: 'triangle', frequency: 1130 }),
        sing = new GainNode(c, { gain: 0 }), wobble = new OscillatorNode(c, { frequency: 6.5 + i }), deep = new GainNode(c, { gain: 26 });
      wobble.connect(deep); deep.connect(cry.frequency); deep.connect(cry2.frequency);
      skid.connect(band).connect(wet).connect(pan); cry.connect(sing); cry2.connect(sing); sing.connect(pan);
      for (const n of [skid, cry, cry2, wobble]) n.start();
      this.cars.push({ pan, tone, gain, a, b, band, wet, cry, cry2, sing, revs: 50 });
    }
    const wind = new AudioBufferSourceNode(c, { buffer: this.hiss, loop: true, playbackRate: .5 });
    this.wind = new BiquadFilterNode(c, { type: 'lowpass', frequency: 500 }); this.air = new GainNode(c, { gain: 0 });
    wind.connect(this.wind).connect(this.air).connect(this.low); wind.start();
  }
  #room() {
    const { c } = this, b = c.createBuffer(2, c.sampleRate * 1.3, c.sampleRate), rnd = random(4);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * (1 - i / d.length) ** 3.2;
    }
    return b;
  }

  music(n, final) {
    if (this.playing === n) return; this.playing = n; this.song?.stop(.6); this.song = null;
    this.songs[n % this.songs.length].then(song => { // свелась уже после конца заезда: не нужна
      if (song && this.playing === n) this.song = Pult.audio.play(song, { volume: .66, rate: final ? 1.03 : 1, loop: true, music: true });
    });
  }
  quiet() { this.playing = null; this.low.gain.setTargetAtTime(0, this.c.currentTime, .25); }

  /* ---------- моторы и шины ---------- */
  step(game, stage) {
    const { c } = this, t = c.currentTime; if (t - this.at < .045) return; this.at = t;
    const { phase } = game, live = phase !== 'wait' && phase !== 'end', set = (p, v, time = .06) => p.setTargetAtTime(v, t, time);
    set(this.low.gain, live ? .3 : 0, .2); set(this.air.gain, live ? (game.theme.id === 'storm' ? .13 : .035) : 0, .4);
    set(this.wind.frequency, game.theme.id === 'storm' ? 2600 : 420, .4);
    game.cars.forEach((car, i) => {
      const s = this.cars[i], v = car.v, gear = v < 9 ? 0 : v < 18 ? 1 : v < 27 ? 2 : 3, from = [0, 9, 18, 27][gear], span = [9, 9, 9, 16][gear],
        idle = phase === 'lights' ? .18 + (car.hold ? .6 : 0) + .05 * Math.sin(t * 9 + i) : 0,
        sliding = car.mode === 'road' && (car.side || car.twirl > 0 || Math.abs(car.whirl) > 1.5),
        power = sliding ? clamp(Math.abs(car.angle) / DRIFT.angle[1], car.side ? 0 : .7, 1) : 0;
      const load = Math.min(1.25, .42 + .55 * clamp((v - from) / span) + power * .22 + (car.boost > 0 ? .2 : 0) + (car.mode === 'air' ? .3 : 0));
      s.revs += ((idle ? 30 + 80 * idle : 34 + 74 * load) * (1 + i * .045) - s.revs) * .45;
      const mine = !this.solo || i === 0, loud = (mine ? this.solo ? .15 : .085 : .035) * (car.mode === 'sunk' ? 0 : 1) * (.7 + .3 * load);
      set(s.a.frequency, s.revs); set(s.b.frequency, s.revs / 2);
      set(s.tone.frequency, 260 + 620 * load + (car.boost > 0 ? 900 : 0)); set(s.gain.gain, loud);
      set(s.pan.pan, clamp((stage.view[i].screen.x * 2 - 1) * .7, -.8, .8));
      const heat = clamp(car.heat / DRIFT.burst); set(s.wet.gain, power * (mine ? .15 : .05), .05);
      set(s.band.frequency, 1300 + 1500 * power + 600 * heat);
      set(s.sing.gain, power > .25 ? (power - .2) * (mine ? .034 : .01) * (1 + heat) : 0, .05);
      set(s.cry.frequency, 690 + 190 * power + 160 * heat); set(s.cry2.frequency, 1040 + 260 * power + 240 * heat);
    });
  }

  /* ---------- отдельные звуки ---------- */
  tone(type, from, to, long, volume, { at = 0, pan = 0, space = 0, attack = .004 } = {}) {
    const { c } = this, t = c.currentTime + at, o = new OscillatorNode(c, { type, frequency: from }), g = new GainNode(c, { gain: 0 }),
      p = new StereoPannerNode(c, { pan });
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + long);
    o.connect(g).connect(p).connect(this.bus); if (space) p.connect(new GainNode(c, { gain: space })).connect(this.space);
    o.start(t); o.stop(t + long + .02);
  }
  rush(type, from, to, long, volume, { at = 0, pan = 0, q = 1, space = 0, attack = .004 } = {}) {
    const { c } = this, t = c.currentTime + at, s = new AudioBufferSourceNode(c, { buffer: this.hiss, loop: true }),
      f = new BiquadFilterNode(c, { type, frequency: from, Q: q }), g = new GainNode(c, { gain: 0 }), p = new StereoPannerNode(c, { pan });
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + attack); g.gain.exponentialRampToValueAtTime(.0008, t + long);
    s.connect(f).connect(g).connect(p).connect(this.bus);
    if (space) p.connect(new GainNode(c, { gain: space })).connect(this.space); s.start(t, Math.random()); s.stop(t + long + .02);
  }
  // Не чаще, чем слышно: в толпе одинаковые звуки сливаются в шум
  #often(name, gap) { const t = this.c.currentTime; if (t - (this.last[name] ?? -9) < gap) return false; this.last[name] = t; return true; }
  event(e, stage) {
    // у каждого свой тон
    const i = e.car?.seat, mine = i === undefined || !this.solo || i === 0, k = (mine ? 1 : .3) * (LOUD[e.type] ?? 1),
      pan = i === undefined ? 0 : clamp((stage.view[i].screen.x * 2 - 1) * .7, -.8, .8), base = i === undefined ? 0 : [0, 3, 5, 7][i % 4];
    const play = {
      lamp: () => { this.tone('square', 392, 392, .22, .09 * k, { space: .4 }); this.tone('sine', 196, 196, .3, .2 * k); },
      go: () => {
        for (const f of [784, 988, 1175]) this.tone('square', f, f, .55, .06 * k, { space: .5 }); this.tone('sine', 392, 392, .5, .2 * k);
      },
      press: () => this.tone('triangle', 210, 330, .07, .16 * k, { pan }),
      launch: () => { this.rush('bandpass', 500, 3200, .5, .4 * k, { pan }); this.tone('sawtooth', 110, 440, .4, .09 * k, { pan }); },
      slide: () => this.rush('bandpass', 2600, 1200, .16, .22 * k, { pan, q: 2 }),
      swap: () => this.rush('bandpass', 1200, 2800, .14, .18 * k, { pan, q: 2 }),
      raise: () => {
        const n = 72 + base + e.mult * 3; this.tone('triangle', hz(n), hz(n), .16, .16 * k, { pan, space: .3 });
        this.tone('triangle', hz(n + 7), hz(n + 7), .22, .13 * k, { at: .06, pan, space: .3 });
      },
      bank: () => {
        const big = clamp(e.points / 900), n = 2 + Math.round(big * 4);
        for (let j = 0; j < n; j++) this.tone('triangle', hz(69 + base + [0, 4, 7, 12, 16, 19][j]), hz(69 + base + [0, 4, 7, 12, 16, 19][j]), .26,
          (.1 + big * .06) * k, { at: j * .05, pan, space: .35 });
        this.rush('bandpass', 700, 2600, .3, .16 * k, { pan });
      },
      burst: () => { this.rush('lowpass', 3000, 200, .55, .6 * k, { pan }); this.tone('sawtooth', 300, 60, .5, .16 * k, { pan }); },
      scrape: () => { if (e.speed > 1.5 && this.#often(`scrape${i}`, .12)) {
        this.rush('bandpass', 4200, 2400, .26, .24 * k, { pan, q: 3 }); this.tone('square', 170, 90, .1, .1 * k, { pan });
      } },
      bump: () => {
        if (!this.#often('bump', .06)) return; const p = .35 + e.power; this.tone('sine', 150, 48, .2, .5 * p * k, { pan });
        this.rush('bandpass', 1100, 380, .16, .4 * p * k, { pan }); this.tone('square', 340, 210, .07, .06 * p * k, { pan });
      },
      off: () => {
        this.tone('sine', 260, 1100, .5, .13 * k, { pan, space: .4 }); this.rush('bandpass', 400, 1700, .8, .2 * k, { pan, attack: .2 });
      },
      splash: () => {
        this.rush('lowpass', 5200, 260, 1.1, .75 * k, { pan, space: .5 }); this.tone('sine', 120, 38, .35, .5 * k, { pan });
        this.rush('highpass', 2400, 5200, .9, .16 * k, { at: .08, pan });
      },
      back: () => {
        for (let j = 0; j < 3; j++) this.tone('sine', hz(76 + base + j * 5), hz(76 + base + j * 5), .2, .1 * k, { at: j * .07, pan, space: .5 });
      },
      push: () => { for (const n of [60, 64, 67]) this.tone('sawtooth', hz(n + base), hz(n + base), .3, .06 * k, { pan, space: .4 }); },
      jump: () => { this.rush('bandpass', 300, 1500, .7, .3 * k, { pan, attack: .15 }); this.tone('sine', 130, 520, .45, .12 * k, { pan }); },
      stunt: () => {
        for (let j = 0; j < 4; j++) this.tone('square', hz(72 + base + j * 4), hz(72 + base + j * 4), .18, .055 * k,
          { at: j * .055, pan, space: .4 });
        this.tone('sine', 110, 50, .2, .4 * k, { pan });
      },
      flop: () => {
        this.tone('sine', 95, 40, .3, .6 * k, { pan }); this.rush('bandpass', 900, 300, .35, .4 * k, { pan });
        this.tone('sawtooth', 220, 140, .3, .06 * k, { pan });
      },
      land: () => { this.tone('sine', 110, 48, .18, .4 * k, { pan }); this.rush('lowpass', 1500, 300, .14, .22 * k, { pan }); },
      cone: () => {
        if (this.#often('cone', .035)) this.tone('triangle', 620 + Math.random() * 260, 240, .11, .2 * k, { pan });
        if (e.strike) for (let j = 0; j < 4; j++) this.tone('square', hz([60, 67, 72, 79][j] + base), hz([60, 67, 72, 79][j] + base), .3, .06 * k,
          { at: j * .06, pan, space: .5 });
      },
      finish: () => {
        const n = e.place === 1 ? [60, 64, 67, 72, 76, 79] : [60, 67];
        n.forEach((m, j) => this.tone('sawtooth', hz(m + 12), hz(m + 12), .5, (e.place === 1 ? .07 : .045) * k, { at: j * .06, pan, space: .5 }));
        if (e.place === 1) this.rush('highpass', 3000, 6000, 1.2, .12 * k, { space: .5 });
      },
      phase: () => {
        if (e.phase === 'results') for (const [j, m] of [60, 63, 67, 72].entries()) this.tone('triangle', hz(m), hz(m), .5, .1 * k,
          { at: j * .08, space: .5 });
        if (e.phase === 'final') for (const [j, m] of [60, 64, 67, 72, 76, 79, 84].entries()) this.tone('sawtooth', hz(m), hz(m), .9, .06 * k,
          { at: j * .09, space: .6 });
        if (e.phase === 'intro') this.rush('bandpass', 200, 1400, 1.6, .16 * k, { attack: .8, space: .4 });
      },
    }[e.type]; play?.();
  }
}
