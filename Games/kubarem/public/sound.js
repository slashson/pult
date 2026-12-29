// Все звуки синтезом, файлов нет. Главный из них прыжок: свой тон у каждого человека, и слышно его поверх любой свалки.
// Замеры: tools/zvuk.mjs
const hz = n => 440 * 2 ** ((n - 69) / 12), clamp = (v, a, b) => v < a ? a : v > b ? b : v, some = (a, b) => a + (b - a) * Math.random();
const TONE = [79, 84, 76, 81];         // прыжки людей: соль, до, ми, ля. Вместе это аккорд, и музыка в той же тональности
const VOICES = 56, BOTS = 14;          // сколько голосов сразу всего и сколько из них может занять толпа
const GAP = { bump: .05, land: .04, card: .06, wall: .1, step: .02 }; // одинаковые звуки не чаще, секунд
const STEP = 1.15;                     // метров между шагами
const BPM = 122, MUSIC = { warm: .45, race: .62, win: .28 }; // громкость на разминке, в забеге и под фанфару

export class Sound {
  constructor(audio, { music = true } = {}) {
    const c = this.c = audio.context; this.voices = this.bots = 0; this.last = {}; this.way = []; this.foot = [];
    // Люди идут мимо сжатия, поэтому свалка их не давит. Мягкий потолок общий: вместе не хрипит
    const soft = new WaveShaperNode(c, { curve: Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) * .92) }); soft.connect(audio.sounds);
    this.men = new GainNode(c, { gain: .62 }); this.men.connect(soft);
    this.rest = new GainNode(c, { gain: .62 }); this.rest.connect(new DynamicsCompressorNode(c, { threshold: -16, ratio: 6, attack: .002, release: .12 })).connect(new GainNode(c, { gain: .8 })).connect(this.room = new GainNode(c, { gain: 1 })).connect(soft);
    this.crowd = new GainNode(c, { gain: 1 }); this.crowd.connect(new BiquadFilterNode(c, { type: 'lowpass', frequency: 1500 })).connect(this.rest); // толпа глуше и отступает, когда прыгает человек
    const d = (this.hiss = c.createBuffer(1, c.sampleRate, c.sampleRate)).getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.band = new GainNode(c, { gain: 1 }); this.band.connect(audio.music); this.cooked = music ? this.#cook() : null;
  }

  /* ---------- голоса ---------- */
  #free() { return this.voices < VOICES && (this.man || this.bots < BOTS); }
  #voice(source, chain, t, long, volume, { attack = .003, hold = 0, pan = this.pan }) {
    const { c, man } = this, g = new GainNode(c, { gain: 0 }), p = new StereoPannerNode(c, { pan: clamp(pan, -1, 1) * .7 }), all = [source, ...chain, g, p]; let end = source;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + attack); if (hold) g.gain.setValueAtTime(volume, t + attack + hold); g.gain.exponentialRampToValueAtTime(.0006, t + long);
    for (const n of all.slice(1)) end = end.connect(n); end.connect(this.bus); this.voices++; if (!man) this.bots++;
    source.onended = () => { this.voices--; if (!man) this.bots--; for (const n of all) n.disconnect(); }; source.start(t); source.stop(t + long + .01);
  }
  // bend: за какую долю звука высота доедет до to. wob: [раз в секунду, центов], дрожь к концу утихает
  #tone(type, from, to, long, volume, o = {}) {
    if (!this.#free()) return; const { c } = this, t = c.currentTime + (o.at ?? 0), s = new OscillatorNode(c, { type, frequency: from }), chain = o.cut ? [new BiquadFilterNode(c, { type: 'lowpass', frequency: o.cut })] : [];
    s.frequency.setValueAtTime(from, t); if (to !== from) s.frequency.exponentialRampToValueAtTime(to, t + long * (o.bend ?? 1));
    if (o.wob) { const w = new OscillatorNode(c, { frequency: o.wob[0] }), deep = new GainNode(c, { gain: o.wob[1] }); deep.gain.setValueAtTime(o.wob[1], t); deep.gain.linearRampToValueAtTime(0, t + long); w.connect(deep).connect(s.detune); w.start(t); w.stop(t + long); }
    this.#voice(s, chain, t, long, volume, o);
  }
  #rush(type, from, to, long, volume, o = {}) {
    if (!this.#free()) return; const { c } = this, t = c.currentTime + (o.at ?? 0), s = new AudioBufferSourceNode(c, { buffer: this.hiss, loop: true, loopStart: Math.random() * .5 }), f = new BiquadFilterNode(c, { type, frequency: from, Q: o.q ?? 1 });
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long); this.#voice(s, [f], t, long, volume, o);
  }
  #loud(v) { this.level = v; this.song?.gain.setTargetAtTime(v, this.c.currentTime, .3); }
  // Кость стукнула по столу: два коротких деревянных призвука
  #clack(volume, { f = some(900, 1250), at = 0 } = {}) { this.#tone('sine', f, f * .97, .05, volume, { at }); this.#tone('sine', f * 1.62, f * 1.55, .03, volume * .6, { at }); this.#rush('highpass', 2500, 2500, .012, volume * .5, { at }); }
  #bell(n, at, long, volume) { this.#tone('triangle', hz(n), hz(n), long, volume, { at }); this.#tone('sine', hz(n) * 2, hz(n) * 2, long * .5, volume * .35, { at }); }
  #horn(n, at, long, volume) { for (const d of [.996, 1.004]) this.#tone('sawtooth', hz(n) * d, hz(n) * d, long, volume * .6, { at, cut: 2400, hold: long * .55, attack: .012 }); }

  /* ---------- имена ---------- */
  // k: сила 0…1, pan: где на экране, man: человек ли, who: какой по счёту человек 0…3
  play(name, { k = 1, pan = 0, man = true, who = 0 } = {}) {
    const make = SOUNDS[name], t = this.c.currentTime, key = man ? `${name}${who}` : name; if (!make || t - (this.last[key] ?? -9) < (GAP[name] ?? .03)) return; this.last[key] = t;
    this.man = man; this.pan = pan; this.bus = man ? name === 'jump' || name === 'lift' ? this.men : this.rest : this.crowd;
    make(this.#kit, clamp(k, 0, 1), man ? 1 : .34, man ? hz(TONE[who & 3]) * some(.99, 1.01) : some(330, 470));
    if (name === 'gate') this.#loud(MUSIC.race); if (name === 'win') this.#loud(MUSIC.win);
    if (this.bus === this.men) for (const g of [this.crowd.gain, this.band.gain, this.room.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(.4, t, .006); g.setTargetAtTime(1, t + .13, .08); } // всё остальное на миг расступается
  }
  #kit = { tone: (...a) => this.#tone(...a), rush: (...a) => this.#rush(...a), clack: (...a) => this.#clack(...a), bell: (...a) => this.#bell(...a), horn: (...a) => this.#horn(...a) };

  /* ---------- шаги ---------- */
  frame(dt, heroes) {
    if (!dt) return; if (this.tune && !this.song) this.#begin();
    heroes.forEach((o, i) => {
      if (!o.on || o.held || o.out > 0 || o.roll > 0) return; const v = Math.hypot(o.vx, o.vz); if (v < 1) { this.way[i] = STEP * .7; return; }
      if ((this.way[i] = (this.way[i] ?? 0) + v * dt) < STEP) return; this.way[i] %= STEP; this.foot[i] = !this.foot[i]; if (this.voices > 30) return;
      this.man = o.man; this.pan = clamp(o.x / 9, -1, 1); this.bus = o.man ? this.rest : this.crowd; const f = (this.foot[i] ? 640 : 520) * (1 + (i % 4) * .05) * some(.95, 1.05); this.#tone('sine', f, f * .6, .035, o.man ? .1 : .05);
    });
  }

  /* ---------- музыка: бас, барабаны и маримба, восемь тактов по кругу. Сводится в фоне, не вышло: играем без неё ---------- */
  async #cook() {
    try { const beat = 60 / BPM, long = beat * 32, off = new OfflineAudioContext(2, Math.ceil(32000 * long * 2), 32000); song(off, beat); song(off, beat, long); this.tune = await off.startRendering(); } catch (e) { console.warn(`Музыка не свелась: ${e.message}`); }
  }
  #begin() { // с первым кадром игры, а не под правилами. Играет второй круг: в нём уже звучат хвосты первого
    const { c, tune } = this, long = tune.duration / 2, s = new AudioBufferSourceNode(c, { buffer: tune, loop: true, loopStart: long, loopEnd: long * 2 }); this.song = new GainNode(c, { gain: 0 }); s.connect(this.song).connect(this.band); s.start(0, long); this.from = c.currentTime; this.#loud(this.level ?? MUSIC.warm);
  }
}

const SOUNDS = {
  // f: свой тон человека. Хлопок в начале, звонкий скачок вверх и воздух: всё за две десятых секунды
  jump(s, k, v, f) { s.tone('sine', f * 2.4, f * .6, .035, .55 * v, { attack: .001 }); s.tone('triangle', f * .55, f, .26, .95 * v, { bend: .4, hold: .06 }); s.tone('square', f * .55, f, .2, .24 * v, { bend: .5, hold: .04, cut: 3600 }); s.rush('bandpass', 1600, 4200, .09, .3 * v); },
  lift(s, k, v, f) { s.tone('triangle', f * .9, f * 1.5, .19, .6 * v, { bend: .5, hold: .03 }); s.rush('bandpass', 2000, 5000, .14, .4 * v, { attack: .02 }); },
  land(s, k, v) { s.tone('sine', 210, 95, .08, (.25 + .5 * k) * v); s.rush('bandpass', 900, 500, .035, (.15 + .35 * k) * v); },
  bump(s, k, v) { s.clack(.5 * v); s.tone('sine', 260, 130, .06, .4 * v); },
  knock(s, k, v) { s.rush('lowpass', 3600, 400, .16, .9 * v); s.tone('sine', 360, 70, .2, .9 * v); s.clack(.7 * v); s.tone('triangle', 420, 1150, .24, .3 * v, { at: .03 }); },
  fall(s, k, v) { s.tone('sine', 1150, 270, .42, .42 * v, { hold: .2, wob: [9, 60] }); s.rush('lowpass', 900, 250, .16, .5 * v, { at: .36 }); },
  back(s, k, v, f) { s.tone('sine', f * .5, f, .07, .5 * v); s.tone('triangle', f * .75, f, .12, .4 * v, { at: .06, bend: .3 }); },
  card(s, k, v) { for (const at of [0, .04, .085]) s.rush('bandpass', 2900, 1700, .035, .55 * v, { at }); s.tone('sine', 260, 130, .07, .4 * v); },
  wall(s, k, v) { s.tone('sine', 190, 85, .14, .9 * v); s.tone('triangle', 520, 430, .07, .4 * v); s.rush('lowpass', 1400, 300, .07, .6 * v); },
  spring(s, k, v) { s.tone('sine', 170, 300 + 330 * k, .24 + .2 * k, .8 * v, { bend: .5, wob: [24, 260], hold: .08 }); s.tone('triangle', 340, 600 + 660 * k, .2 + .12 * k, .25 * v, { bend: .5, wob: [24, 260] }); },
  climb(s, k, v) { for (const [at, f] of [[0, 420], [.08, 560]]) { s.tone('triangle', f, f * 1.35, .06, .4 * v, { at }); s.rush('bandpass', 1700, 2300, .04, .3 * v, { at }); } },
  tick(s, k) { const f = 700 + 500 * k; s.tone('sine', f, f, .09, .8); s.tone('triangle', f * 2, f * 2, .05, .3); s.rush('highpass', 2500, 2500, .01, .3); },
  gate(s) { s.rush('lowpass', 250, 1300, .42, .5, { attack: .3 }); s.tone('sine', 120, 48, .4, .6, { at: .42 }); s.tone('triangle', 330, 140, .22, .9, { at: .42 }); s.rush('bandpass', 1100, 350, .3, 1, { at: .42, q: .6 }); for (const [at, f] of [[.42, 620], [.5, 540], [.56, 480]]) s.clack(.5, { f, at }); },
  go(s) { for (const [n, at, long] of [[67, 0, .12], [72, .12, .5], [76, .12, .5], [79, .12, .5]]) s.horn(n, at, long, .3); },
  pass(s, k, v) { s.bell(79, 0, .09, .28 * v); s.bell(84, .06, .14, .28 * v); },
  finish(s, k, v) { if (v < 1) return s.bell(84, 0, .3, .5 * v); [72, 76, 79, 84].forEach((n, i) => s.bell(n, i * .08, i === 3 ? .6 : .16, .55)); },
  win(s) { for (const [n, at, long] of [[67, 0, .14], [72, .14, .14], [76, .28, .14], [79, .42, .3], [76, .72, .14], [79, .86, .9], [84, .86, .9], [72, .86, .9]]) s.horn(n, at, long, .28); for (let i = 0; i < 8; i++) s.bell(84 + [0, 4, 7, 12][i % 4], .9 + i * .07, .2, .12); },
  grab(s, k, v) { s.rush('bandpass', 500, 2200, .18, .5 * v, { attack: .08 }); s.tone('sine', 240, 160, .12, .8 * v, { at: .14 }); s.rush('bandpass', 340, 300, .09, .9 * v, { at: .14, q: 5 }); },
  pour(s, k, v) { for (let i = 0; i < 5; i++) s.clack(.4 * v, { at: i * .05 + Math.random() * .02 }); s.tone('sine', 280, 820, .08, .6 * v, { at: .27 }); },
  sleep(s) { s.tone('sine', 392, 330, .5, .22, { attack: .15 }); s.tone('sine', 330, 262, .6, .2, { at: .45, attack: .15 }); },
};

/* ---------- ноты ---------- */
const CHORDS = [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71], [48, 64, 67, 72], [45, 64, 69, 72], [50, 65, 69, 74], [43, 65, 67, 71]]; // бас и три ноты сверху: C Am F G C Am Dm G7
const BASS = [[0, 0, 1.4], [1.5, 0, .8], [2, 7, .9], [3, 12, .8], [3.5, 7, .8]], PLUCK = [.5, 1.5, 2.25, 3, 3.5];              // доля такта, сколько полутонов вверх, сколько тянется; щипки маримбы мимо сильной доли
function song(c, beat, from = 0) {
  const out = new GainNode(c, { gain: 1 }); out.connect(c.destination);
  const note = (type, f, to, t, long, volume, cut, pan = 0) => { const o = new OscillatorNode(c, { type, frequency: f }), g = new GainNode(c, { gain: 0 }), l = new BiquadFilterNode(c, { type: 'lowpass', frequency: cut }), p = new StereoPannerNode(c, { pan }); if (to !== f) o.frequency.setValueAtTime(f, t).exponentialRampToValueAtTime(to, t + long * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + .004); g.gain.exponentialRampToValueAtTime(.0005, t + long); o.connect(l).connect(g).connect(p).connect(out); o.start(t); o.stop(t + long); };
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const hiss = (type, f, t, long, volume, pan = 0) => { const s = new AudioBufferSourceNode(c, { buffer: b }), g = new GainNode(c, { gain: 0 }), l = new BiquadFilterNode(c, { type, frequency: f }), p = new StereoPannerNode(c, { pan }); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.0005, t + long); s.connect(l).connect(g).connect(p).connect(out); s.start(t, (t * 7.3) % .5, long); };
  CHORDS.forEach(([bass, ...top], bar) => {
    const at = q => from + (bar * 4 + q) * beat;
    for (const q of [0, 2]) note('sine', 130, 46, at(q), .26, .8, 900); if (bar % 4 === 3) note('sine', 130, 46, at(3.5), .22, .6, 900);
    for (const q of [1, 3]) { hiss('bandpass', 1900, at(q), .13, .5); note('triangle', 230, 150, at(q), .09, .3, 2000); }
    for (let q = 0; q < 4; q += .5) hiss('highpass', 7500, at(q), q % 1 ? .06 : .03, q % 1 ? .16 : .08, .25);
    for (const [q, up, long] of BASS) note('triangle', hz(bass + up - (bass + up > 55 ? 12 : 0)), hz(bass + up - (bass + up > 55 ? 12 : 0)), at(q), long * beat, .5, 700);
    PLUCK.forEach((q, i) => { const n = top[(i + bar) % 3] + 12; note('sine', hz(n), hz(n), at(q), .32, .2, 5000, i % 2 ? .35 : -.35); note('sine', hz(n) * 4, hz(n) * 4, at(q), .06, .06, 9000, i % 2 ? .35 : -.35); });
  });
}
