// Звук целиком из синтеза. Музыка сводится в фоне и только та, что нужна этому кубку, моторы людей живут всё время, остальное по событиям.
import { BOOST, KART, LAPS, ROULETTE } from './numbers.js';
import { compose, SONGS } from './songs.js';
import { random } from './track.js';
import { VIEWS } from './views.js';

const SONG = Object.fromEntries(SONGS.map(s => [s.id, s])), FAST = 1.12, MUSIC = .59; // песни по имени: menu, results и по одной на трассу; во сколько раз быстрее последний круг; громкость музыки
const GAP = .06, VOICES = 40;                                    // одинаковые звуки не чаще, секунд; сколько голосов сразу
const hz = n => 440 * 2 ** ((n - 69) / 12), clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
// Во сколько раз поднять каждый звук, чтобы его было слышно поверх музыки. Подобрано по замерам.
const GEARS = [0, .2, .42, .66, .9, 9];                          // передачи: доля полной скорости, на которой включается следующая
const LOUD = { launch: 1.7, jump: .62, spring: 1, 'boost drift': 1.9, 'boost pad': 2, 'boost magnet': 1.4, item: 1.25, 'use pepper': 1.3, 'use kisel': 1.35, 'use tomato': 1.2, 'use cloud': 1.6,
  'use broom': 1.4, trick: 1.5, step: 1.3, shake: 2.6, shaken: 1.3, shove: 1.5, shoved: 1.3, draft: 1.3, jam: 1.3, 'use jam': 1.3, 'boost trick': 1.4, go: 1.25, box: .9, bump: 1.4, rain: .7, end: 1.3, place: 2, glide: 1.5, touchdown: 1.15, ring: 1.35, fork: 1.6, wipe: .7 };

export class Sound {
  constructor({ seats = 1, calm = false } = {}) {
    this.seats = clamp(seats, 1, 4); this.calm = calm; this.karts = []; this.last = {}; this.voices = 0; this.songs = {}; this.plan = ['menu', 'results']; this.want = null; this.rate = 1; this.turn = 0; this.at = -1;
  }
  async load() {
    const { context: c, sounds } = Pult.audio; this.c = c; this.hiss = this.#noise(2, 8);
    // Компрессор и мягкий потолок: четыре мотора, гром и финиш разом не хрипят
    const soft = new WaveShaperNode(c, { curve: Float32Array.from({ length: 513 }, (_, i) => Math.tanh((i / 256 - 1) * 2) * .62) });
    this.bus = new GainNode(c, { gain: 3.2 });
    this.bus.connect(new DynamicsCompressorNode(c, { threshold: -14, ratio: 8 })).connect(new GainNode(c, { gain: .5 })).connect(soft).connect(sounds);
    this.low = new GainNode(c, { gain: 0 }); this.low.connect(this.bus);
    this.space = new ConvolverNode(c, { buffer: this.#room() }); this.space.connect(new GainNode(c, { gain: .5 })).connect(this.bus);
    // Труба: короткое гулкое эхо, общее на всех, каждый мотор уходит в него, пока внутри
    this.pipe = new DelayNode(c, { delayTime: .047, maxDelayTime: .2 }); const boom = new BiquadFilterNode(c, { type: 'peaking', frequency: 170, Q: 1.1, gain: 8 }), dull = new BiquadFilterNode(c, { type: 'lowpass', frequency: 1100 }), again = new GainNode(c, { gain: .46 });
    this.pipe.connect(dull).connect(again).connect(this.pipe); dull.connect(boom).connect(this.low);
    const putt = this.#putt(), gravel = this.#gravel();
    for (let i = 0; i < this.seats; i++) this.karts.push(this.#kart(i, putt, gravel));
    setTimeout(() => this.#cook()); // музыку не ждём
  }

  /* ---------- заготовки ---------- */
  #noise(seconds, seed) {
    const { c } = this, rnd = random(seed), b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; return b;
  }
  #room() {
    const { c } = this, b = c.createBuffer(2, c.sampleRate * .9, c.sampleRate), rnd = random(4);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * (1 - i / d.length) ** 3.4; } return b;
  }
  // Тарахтение: восемь хлопков по кругу, каждый чуть другой, один с осечкой. Скорость даёт высоту
  #putt() {
    const { c } = this, rate = c.sampleRate, step = Math.round(rate / 15), n = step * 8, b = c.createBuffer(1, n, rate), d = b.getChannelData(0), rnd = random(21), power = [1, .72, .9, .66, 1, .78, .42, .84];
    power.forEach((p, k) => {
      const f = 118 + rnd() * 14; let low = 0;
      for (let i = 0; i < step * 3; i++) {
        const t = i / rate; low += (rnd() * 2 - 1 - low) * .2; const open = Math.min(1, t / .0012);
        d[(k * step + i) % n] += p * open * (Math.sin(Math.PI * 2 * f * t) * Math.exp(-t / .021) + .5 * Math.sin(Math.PI * 2 * f * 3.1 * t) * Math.exp(-t / .009) + low * .8 * Math.exp(-t / .008));
      }
    });
    return b;
  }
  #gravel() { // отдельные камешки
    const { c } = this, b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0), rnd = random(33);
    for (let k = 0; k < 130; k++) { const at = Math.floor(rnd() * d.length), p = .3 + rnd() * .7, long = 60 + rnd() * 260; for (let i = 0; i < long * 4; i++) d[(at + i) % d.length] += (rnd() * 2 - 1) * p * Math.exp(-i / long); }
    return b;
  }
  #kart(i, putt, gravel) {
    const { c } = this, [x, , w] = VIEWS[this.seats][i], pan = new StereoPannerNode(c, { pan: ((x + w / 2) * 2 - 1) * 1.3 }), k = { pan }; pan.connect(this.low); k.echo = new GainNode(c, { gain: 0 }); pan.connect(k.echo).connect(this.pipe);
    const loop = (buffer, rate, node, gain) => { const s = new AudioBufferSourceNode(c, { buffer, loop: true, playbackRate: rate }); s.connect(node).connect(gain).connect(pan); s.start(0, i * .13); return s; };
    k.gain = new GainNode(c, { gain: 0 }); k.tone = new BiquadFilterNode(c, { type: 'lowpass', frequency: 700, Q: 1.5 }); k.motor = loop(putt, 1, k.tone, k.gain);
    // Звонкий голос мотора поверх хлопков: две чуть расстроенные пилы
    k.sing = new GainNode(c, { gain: 0 }); k.edge = new BiquadFilterNode(c, { type: 'bandpass', frequency: 900, Q: .8 }); k.edge.connect(k.sing).connect(pan);
    k.whine = [0, 14].map((detune, j) => { const o = new OscillatorNode(c, { type: 'sawtooth', frequency: 200, detune: detune + i * 9 }); o.connect(new GainNode(c, { gain: j ? .5 : 1 })).connect(k.edge); o.start(); return o; });
    k.wind = new GainNode(c, { gain: 0 }); k.air = new BiquadFilterNode(c, { type: 'bandpass', frequency: 600, Q: .7 }); loop(this.hiss, .7 + i * .05, k.air, k.wind); // ветер
    k.skid = new GainNode(c, { gain: 0 }); k.band = new BiquadFilterNode(c, { type: 'bandpass', frequency: 1700, Q: 1.2 }); loop(this.hiss, .9 + i * .06, k.band, k.skid);
    k.ring = new GainNode(c, { gain: 0 }); k.bells = [1, 1.5].map(r => { const o = new OscillatorNode(c, { frequency: 880 * r }); o.connect(k.ring); o.start(); return o; });
    const shake = new OscillatorNode(c, { frequency: 13 + i }), deep = new GainNode(c, { gain: .5 }), cut = new GainNode(c, { gain: .5 }); shake.connect(deep).connect(cut.gain); shake.start(); k.ring.connect(cut).connect(pan);
    k.dirt = new GainNode(c, { gain: 0 }); k.stones = loop(gravel, 1, new BiquadFilterNode(c, { type: 'lowpass', frequency: 2600 }), k.dirt);
    k.revs = 1; k.gear = 0; k.shift = 0; k.tick = 0; return k;
  }

  /* ---------- музыка ---------- */
  // Что понадобится: названия трасс по порядку. Остальное, что было сведено, отпускаем. Не позвали: трасса сведётся в race
  prepare(ids, menu = true) { this.plan = [...menu ? ['menu'] : [], ...ids.filter(id => SONG[id]), 'results']; this.#drop(); this.#cook(); }
  #drop() { for (const id of Object.keys(this.songs)) if (id !== this.want && !this.plan.includes(id)) delete this.songs[id]; }
  // Сводим по одной. Первой ту, что нужна прямо сейчас. Не вышло: играем без музыки
  async #cook() {
    if (this.cooking || !this.c) return; this.cooking = true; this.failed ??= new Set();
    for (;;) {
      const free = id => id && !this.songs[id] && !this.failed.has(id), id = free(this.want) ? this.want : this.plan.find(free); if (!id) break; const from = performance.now();
      try { const song = await compose(SONG[id]); if (id === this.want || this.plan.includes(id)) this.songs[id] = song; } catch (e) { this.failed.add(id); console.warn(`Музыка «${id}» не свелась: ${e.message}`); }
      this.cooked = { ...this.cooked, [id]: Math.round(performance.now() - from) }; if (this.want === id) this.#start();
    }
    this.cooking = false;
  }
  #start(delay = 0) {
    const { c } = this, buffer = this.songs[this.want]; if (!buffer || this.song) return;
    const s = new AudioBufferSourceNode(c, { buffer, loop: true, playbackRate: this.rate }), g = new GainNode(c, { gain: MUSIC }); s.connect(g).connect(Pult.audio.music); s.start(c.currentTime + delay);
    s.onended = () => { s.disconnect(); g.disconnect(); }; this.song = { s, g, from: c.currentTime + delay, pace: SONG[this.want].bpm * this.rate / 120 };
  }
  // Толчок в такт музыке, через долю: 0…1, резко вверх и мягко вниз. Музыки нет: 0
  beat() { const { song, c } = this; if (!song || c.currentTime < song.from) return 0; const q = (c.currentTime - song.from) * song.pace % 1; return Math.min(1, q * 14) * (1 - q) ** 2.2; }
  #hush(fade = .5) {
    const { song, c } = this; this.song = null; if (!song) return; const t = c.currentTime; song.g.gain.setTargetAtTime(0, t, fade / 4); song.s.stop(t + fade);
  }
  #music(id) { this.#hush(); this.want = id; this.rate = 1; this.#drop(); this.#start(); this.#cook(); }
  menu() { this.#quiet(); if (this.want !== 'menu') this.#music('menu'); }
  // id трассы. Меню больше не понадобится, прошлые трассы тоже: память свободна
  race(id) { this.#quiet(); this.last = {}; if (!SONG[id]) id = 'dacha'; const at = this.plan.indexOf(id); this.plan = at < 0 ? this.plan.filter(p => p !== 'menu') : this.plan.slice(at); this.#music(id); }
  results() { this.#quiet(); if (this.want !== 'results') this.#music('results'); }
  stop() { this.#quiet(); this.#hush(); this.want = null; this.plan = []; }
  final() {
    const song = SONG[this.want]; if (!song || this.want === 'menu' || this.want === 'results' || this.rate !== 1) return;
    this.rate = FAST; this.#hush(.2); const step = 60 / song.bpm / FAST / 2, root = song.root + 2; // песня станет выше на тон, фанфара сразу в новой тональности
    const minor = song.minor ? 3 : 4;
    for (const [at, n, long] of [[0, 0, .8], [1, 0, .8], [2, minor, .8], [3, 7, 2], [5, 5 + minor, .9], [6, 12, 2.6]]) this.#horn(root + n - (root > 66 ? 12 : 0), at * step, long * step, .13);
    this.#rush('highpass', 2500, 7000, 8 * step, .1, { attack: 6 * step, big: true }); this.#start(8 * step);
  }
  #quiet() { this.low?.gain.setTargetAtTime(0, this.c.currentTime, .12); this.live = false; }

  /* ---------- моторы и шорохи ---------- */
  update(race, dt) {
    const { c } = this, t = c.currentTime; if (!this.karts.length || dt <= 0) return;
    const mine = race.karts.filter(k => k.human).slice(0, this.karts.length), count = mine.filter(k => !k.gone).length; this.#roulette(mine, dt);
    if (t - this.at < .04) return; this.at = t;
    const live = race.phase !== 'done', set = (p, v, time = .05) => p.setTargetAtTime(v, t, time); if (live !== this.live) { this.live = live; set(this.low.gain, live ? 1 : 0, .15); }
    const share = [1, 1, .74, .62, .54][count] * .125;
    this.karts.forEach((s, i) => {
      const k = mine[i]; if (!k || k.gone) { for (const p of [s.gain, s.sing, s.wind, s.skid, s.ring, s.dirt, s.echo]) set(p.gain, 0); return; }
      const v = Math.abs(k.v), fast = clamp(v / KART.top, 0, BOOST.speed / KART.top), boost = k.boost > 0 ? 1 : 0, air = k.air ? 1 : 0, calm = k.finished === null || k.finished === undefined ? 1 : .45;
      const wing = k.fly ? 1 : 0, ease = wing ? .55 : 1, inTube = !k.lane && race.track?.tube ? race.track.tube(k.s) : 0; set(s.echo.gain, .52 * inTube, .1); // на крыле мотор тише ветра, в трубе глуше и с эхом
      // На огнях мотор нетерпеливо подпрыгивает
      const idle = race.phase === 'lights' ? .3 * Math.max(0, Math.sin(t * 6.3 + i * 1.7)) : 0;
      // Передачи: обороты растут, щелчок, падают и снова растут. Вниз переключается чуть позже, чем вверх, поэтому на границе не дёргается
      const part = v / KART.top, was = s.gear; while (s.gear < 4 && part > GEARS[s.gear + 1]) s.gear++; while (s.gear && part < GEARS[s.gear] - .06) s.gear--;
      if (s.gear > was && !air) { s.shift = t; if (this.#often('shift' + i, .15)) { this.#tone('square', 210, 90, .05, share * calm * .55, { pan: s.pan.pan.value }); this.#rush('bandpass', 1800, 700, .07, share * calm * .9, { pan: s.pan.pan.value }); } }
      const inside = clamp((part - GEARS[s.gear]) / (Math.min(1.05, GEARS[s.gear + 1]) - GEARS[s.gear])), pull = t - s.shift < .09 ? .7 : 1;
      const want = (1.05 + s.gear * .42 + inside * (1.1 - s.gear * .1) + boost * .8 + air * .55 + idle) * (1 + i * .06) * (k.spin > 0 ? .8 + .25 * Math.sin(t * 22) : 1);
      s.revs += (want - s.revs) * .45; set(s.motor.playbackRate, s.revs); set(s.tone.frequency, (760 + 1300 * fast + boost * 1600) * (1 - .4 * inTube)); set(s.gain.gain, share * calm * pull * ease * (1.05 + boost * .3 - .25 * fast));
      for (const o of s.whine) set(o.frequency, 74 * s.revs); set(s.edge.frequency, 700 + 420 * s.revs); set(s.sing.gain, share * calm * pull * ease * (.12 + .12 * fast + boost * .14));
      const flow = clamp((part - .45) / .6), fly = wing || k.leap && air ? 1 : 0, dive = wing * clamp(-(k.pitch || 0), -1, 1); set(s.wind.gain, share * calm * (.6 * flow * flow + boost * .35 + fly * .5 + wing * (.15 * dive - .08) + (k.draft || 0) * .45), .12); set(s.air.frequency, 450 + 700 * flow + boost * 700 + fly * (500 + 60 * clamp((k.vy || 0) + 8, 0, 16)) + dive * 220 - wing * 380, .1);
      const slide = k.drift && !air && !wing ? 1 : 0, level = slide ? k.level : 0; set(s.skid.gain, share * calm * slide * (.75 + .1 * level)); set(s.band.frequency, 1500 + 500 * level + 250 * Math.abs(k.steer || 0));
      set(s.ring.gain, share * calm * [0, .16, .24, .32][level]); s.bells.forEach((o, j) => set(o.frequency, [784, 784, 1047, 1397][level] * (j ? 1.5 : 1), .03));
      set(s.dirt.gain, share * calm * (k.rough && !air && !wing ? 2.4 * clamp(v / 12) : 0)); set(s.stones.playbackRate, .5 + v / 26);
    });
  }
  // Рулетка: чем ближе к предмету, тем реже щелчки
  #roulette(mine, dt) {
    mine.forEach((k, i) => {
      const s = this.karts[i]; if (!(k.roulette > 0) || k.gone) { s.tick = 0; return; } if ((s.tick -= dt) > 0) return;
      const done = 1 - clamp(k.roulette / ROULETTE); s.tick = .07 + .11 * done * done; if (!this.#often('tick')) return;
      const n = 76 + SCALE[this.turn++ * 3 % 7]; this.#tone('square', hz(n), hz(n), .05, .1, { pan: s.pan.pan.value }); this.#tone('sine', 1900, 1300, .025, .12, { pan: s.pan.pan.value });
    });
  }

  /* ---------- голоса ---------- */
  // Узлы снимаем сразу, как доиграли
  #voice(source, chain, t, long, { pan = 0, space = 0, big = false }, extra = []) {
    const { c } = this, p = new StereoPannerNode(c, { pan }), all = [source, ...chain, p, ...extra]; let end = source; for (const n of [...chain, p]) end = end.connect(n); p.connect(this.bus);
    if (space) { const send = new GainNode(c, { gain: space }); p.connect(send).connect(this.space); all.push(send); }
    this.voices++; source.onended = () => { this.voices--; for (const n of all) n.disconnect(); };
    source.stop(t + long + .02); for (const n of extra) if (n.stop) n.stop(t + long + .02);
  }
  #shape(g, t, volume, attack, long, hold) {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + attack); if (hold) g.gain.setValueAtTime(volume, t + Math.max(attack, long * hold)); g.gain.exponentialRampToValueAtTime(.0008, t + long);
  }
  // wob: [раз в секунду, на сколько центов], cut: срез верха, hold: какую долю держать громкость
  #tone(type, from, to, long, volume, o = {}) {
    if (this.voices >= VOICES * (o.big ? 1.5 : 1)) return; const { c } = this, t = c.currentTime + (o.at ?? 0), s = new OscillatorNode(c, { type, frequency: from }), g = new GainNode(c, { gain: 0 }), chain = [], extra = [];
    if (to !== from) { s.frequency.setValueAtTime(from, t); s.frequency.exponentialRampToValueAtTime(to, t + long); } this.#shape(g, t, volume, o.attack ?? .004, long, o.hold);
    if (o.cut) chain.push(new BiquadFilterNode(c, { type: 'lowpass', frequency: o.cut })); chain.push(g);
    if (o.wob) { const w = new OscillatorNode(c, { frequency: o.wob[0] }), d = new GainNode(c, { gain: o.wob[1] }); w.connect(d).connect(s.detune); w.start(t); extra.push(w, d); }
    s.start(t); this.#voice(s, chain, t, long, o, extra);
  }
  #rush(type, from, to, long, volume, o = {}) {
    if (this.voices >= VOICES * (o.big ? 1.5 : 1)) return; const { c } = this, t = c.currentTime + (o.at ?? 0), s = new AudioBufferSourceNode(c, { buffer: this.hiss, loop: true }), f = new BiquadFilterNode(c, { type, frequency: from, Q: o.q ?? 1 }), g = new GainNode(c, { gain: 0 });
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + long); this.#shape(g, t, volume, o.attack ?? .004, long, o.hold); s.start(t, Math.random()); this.#voice(s, [f, g], t, long, o);
  }
  #horn(n, at, long, volume, o = {}) { for (const d of [.996, 1.004]) this.#tone('sawtooth', hz(n) * d, hz(n) * d, long, volume * .6, { at, cut: 2600, hold: .6, attack: .015, space: .3, big: true, ...o }); }
  #bell(n, at, long, volume, o = {}) { this.#tone('sine', hz(n), hz(n), long, volume, { at, space: .4, ...o }); this.#tone('sine', hz(n) * 2.76, hz(n) * 2.76, long * .4, volume * .4, { at, ...o }); }
  #clang(f, long, volume, o = {}) { for (const [r, v] of [[1, .8], [1.48, .7], [2.31, .6], [3.67, .4]]) this.#tone('sine', f * r, f * r * .995, long / r ** .4, volume * v, o); this.#rush('highpass', 3000, 5000, .04, volume, o); }
  #often(name, gap = GAP) { const t = this.c.currentTime; if (t - (this.last[name] ?? -9) < gap) return false; this.last[name] = t; return true; }

  // Экран выбора: щелчок, когда двигают рамку, а pick(true) — выбор сделан
  pick(done = false) { if (!this.c || !this.#often('pick')) return; if (done === true) { for (const [j, n] of [67, 72, 76].entries()) this.#bell(n + 12, j * .05, .4, .13); return this.#tone('triangle', 330, 660, .14, .14); } const n = 72 + SCALE[this.turn++ % 5]; this.#tone('triangle', hz(n), hz(n), .16, .22, { space: .2 }); this.#tone('square', 1500, 700, .025, .08); }

  // Шторка между трассами: вжух туда и вжух обратно
  // Звуки из мира трассы: w.cue(имя, { i: номер карта, note, power }) в world-*.js
  cue(name, { i = 0, note = 0, power = 1 } = {}) {
    if (!this.c || !this.#often('cue' + name + (name === 'key' ? note : ''), name === 'key' ? .05 : .3)) return; const pan = this.karts[i]?.pan.pan.value ?? 0, v = .11 * power;
    if (name === 'key') this.#bell(60 + SCALE[note % 5] + 12 * Math.floor(note / 5 % 3), 0, .5, v, { pan }); // клавиша под колесом
    if (name === 'bell') this.#bell(84 + SCALE[note % 5], 0, .9, v, { pan }); // колокольчик
    if (name === 'boom') { this.#tone('sine', 90, 34, .7, v * 2.7, { space: .5 }); this.#rush('lowpass', 900, 200, .9, v * 1.5, { space: .6, at: .02 }); } // салют вдали
    if (name === 'click') { this.#tone('square', 1400, 500, .03, v * 2.7, { pan }); this.#tone('sawtooth', 220, 40, .8, v * 1.5, { pan, cut: 900 }); } // погас свет
    if (name === 'meow') this.#tone('sawtooth', 620, 380, .5, v * 1.5, { pan, cut: 1500, attack: .08, hold: .4, wob: [6, 60] }); // кот
  }
  swipe(open = false) { if (!this.c) return; if (open) { this.#rush('bandpass', 700, 5200, .5, .34, { attack: .12, q: .8, space: .3, big: true }); this.#tone('sine', 150, 420, .42, .16, { attack: .08, big: true }); } else { this.#rush('bandpass', 4200, 500, .46, .4, { attack: .05, q: .8, space: .25, big: true }); this.#tone('sine', 260, 60, .5, .3, { at: .12, attack: .03, big: true }); } }

  /* ---------- события ---------- */
  on(e, race) {
    if (!this.c) return; const human = i => i !== undefined && i !== null && !!race.karts[i]?.human && !race.karts[i].gone, common = e.type === 'light' || e.type === 'go' || e.type === 'end';
    const own = human(e.i), other = ['hit', 'block', 'shoved', 'jam'].includes(e.type) ? e.by : e.type === 'bump' ? e.j : null; if (!common && !own && !human(other)) return;
    const seat = common ? -1 : race.karts.filter(k => k.human).indexOf(race.karts[own ? e.i : other]), pan = this.karts[seat]?.pan.pan.value ?? 0, name = [e.type, e.why ?? e.item ?? ''].join(' ').trim();
    if ({ wall: (e.power ?? 0) < .06, bump: (e.power ?? .5) < .05, boost: ['start', 'pepper', 'draft', 'shaken', 'ring'].includes(e.why) }[e.type]) return; // у этих рывков звучит своё событие
    if (!this.#often(name, { wall: .14, bump: .1, place: .3, step: .03, shake: .3 }[e.type] ?? GAP)) return;
    this.#sound(e, (own || common ? 1 : .6) * (LOUD[name] ?? LOUD[e.type] ?? 1), pan, Math.max(0, seat) * 2);
  }
  #sound(e, k, pan, up) {
    const tone = (type, from, to, long, v, o) => this.#tone(type, from, to, long, v * k, { pan, ...o }), rush = (type, from, to, long, v, o) => this.#rush(type, from, to, long, v * k, { pan, ...o }),
      bell = (n, at, long, v, o) => this.#bell(n, at, long, v * k, { pan, ...o }), clang = (f, long, v, o) => this.#clang(f, long, v * k, { pan, ...o }), horn = (n, at, long, v, o) => this.#horn(n, at, long, v * k, { pan, ...o });
    const splat = at => { rush('lowpass', 2600, 260, .3, .5, { at }); tone('sine', 420, 90, .16, .34, { at }); tone('sine', 160, 520, .09, .2, { at: at + .11 }); };
    const dizzy = at => tone('triangle', 1250, 260, .75, .15, { at, wob: [9, 170], hold: .5, space: .3 }); // закружилась голова
    const play = {
      light: () => { tone('square', 330, 330, .2, .1, { cut: 2000, space: .3, big: true }); tone('sine', 165, 165, .26, .24, { big: true }); tone('triangle', 990, 990, .06, .14, { big: true }); },
      go: () => { for (const n of [67, 72, 76, 79]) horn(n, 0, .6, .07); tone('sine', 262, 262, .5, .2, { big: true }); rush('bandpass', 500, 3800, .5, .24, { big: true }); horn(84, .16, .4, .06); },
      launch: () => { tone('sawtooth', 90, 620, .5, .13, { cut: 2400, wob: [24, 90] }); rush('bandpass', 400, 3600, .55, .4); tone('sine', 300, 1500, .4, .12, { at: .05 }); },
      spring: () => { tone('sine', 150, 620, .34, .3, { wob: [15, 90], space: .3 }); tone('triangle', 300, 1240, .3, .12, { wob: [15, 160] }); },
      jump: () => tone('sine', 320, 1500, .5, .18, { hold: .6, wob: [7, 40], space: .3 }),
      land: () => { const p = .5 + .5 * clamp(e.power ?? .5); tone('sine', 130, 46, .2, .5 * p); tone('triangle', 190, 330, .28, .18 * p, { wob: [17, 260] }); rush('lowpass', 1400, 300, .13, .24 * p); },
      // Крыло: хлопок ткани и подъём ветра. Сел: мягкий удар и звоночек. Кольца подряд звенят всё выше
      glide: () => { rush('lowpass', 700, 2400, .13, .5, { attack: .02 }); tone('sine', 150, 260, .12, .25); rush('bandpass', 380, 1700, .85, .34, { attack: .2, at: .06 }); tone('triangle', 330, 660, .55, .1, { at: .06, attack: .08, space: .4 }); },
      touchdown: () => { tone('sine', 145, 50, .22, .42); rush('bandpass', 1700, 420, .32, .32, { attack: .01 }); bell(79, .07, .35, .09); },
      ring: () => { const n = 74 + SCALE[Math.min(SCALE.length - 1, Math.max(0, (e.n || 1) - 1))]; bell(n, 0, .45, .15); bell(n + 7, .06, .5, .12); rush('bandpass', 900, 3200, .26, .2, { attack: .03 }); },
      tube: () => { if (e.on) { rush('bandpass', 1300, 260, .55, .3, { attack: .08, space: .6 }); tone('sine', 98, 147, .55, .18, { attack: .06, space: .5 }); } else { rush('bandpass', 320, 1900, .34, .62, { attack: .05 }); tone('sine', 147, 220, .22, .22); } },
      fork: () => { rush('bandpass', 600, 2800, .24, .3, { attack: .03 }); for (const [j, n] of [74, 79, 83].entries()) tone('triangle', hz(n), hz(n), .13, .15, { at: j * .055, space: .2 }); },
      spark: () => { const n = 74 + e.level * 4 + up; for (let j = 0; j <= e.level; j++) bell(n + [0, 4, 7, 12][j], j * .045, .22 + e.level * .06, .09 + e.level * .022); if (e.level > 2) rush('highpass', 4000, 8000, .35, .1); },
      boost: () => {
        const l = e.level ?? 2;
        if (e.why === 'magnet') return tone('triangle', 240, 760, .28, .18, { wob: [30, 200] });
        if (e.why === 'pad') { tone('square', 330, 990, .16, .08, { cut: 3000 }); tone('square', 494, 1480, .2, .08, { at: .1, cut: 3400 }); return rush('bandpass', 800, 3000, .4, .32); }
        rush('bandpass', 500, 1800 + l * 700, .28 + l * .1, .3 + l * .05); tone('sawtooth', 130, 260 + l * 130, .22 + l * .08, .1, { cut: 2200 }); tone('sine', 500, 800 + l * 300, .2 + l * .06, .08);
      },
      // Трюки: каждый следующий в полёте выше прежнего
      trick: () => { const n = 72 + SCALE[Math.min(8, (e.n || 1) * 2 - 2)]; rush('bandpass', 700, 3600, .22, .26, { q: 1.4 }); for (const [j, q] of [0, 4, 7, 12].entries()) tone('square', hz(n + q), hz(n + q), .1, .07, { at: j * .04, cut: 4200 }); bell(n + 12, .16, .4, .13); },
      // Дебафф: повис, стрелка засчитана, сбит
      shake: () => { for (const at of [0, .11]) tone('square', 392, 311, .09, .07, { at, cut: 1800 }); },
      step: () => { const n = 74 + SCALE[Math.min(8, (e.n || 1) * 2 - 2)]; tone('triangle', hz(n), hz(n), .12, .26); tone('square', hz(n + 12), hz(n + 12), .05, .06, { cut: 5000 }); rush('highpass', 3500, 6000, .03, .12); },
      shaken: () => { rush('bandpass', 500, 4200, .3, .34); [67, 74, 79, 86].forEach((n, j) => tone('square', hz(n), hz(n), .12, .07, { at: j * .045, cut: 4000 })); bell(91, .18, .5, .13); tone('sine', 220, 660, .2, .16); },
      // Толчок: взмах, а кого толкнули, тому бок и писк шин
      shove: () => { rush('bandpass', 600, 2400, .16, .4, { attack: .02, q: 1.2 }); tone('sine', 210, 95, .13, .28); },
      shoved: () => { tone('sine', 190, 62, .2, .5); tone('triangle', 420, 700, .12, .2, { at: .03, wob: [28, 160] }); rush('bandpass', 2200, 1100, .22, .28, { q: 2, at: .02 }); },
      draft: () => { rush('bandpass', 400, 3200, .6, .4, { attack: .12 }); tone('sine', 330, 990, .45, .13, { wob: [6, 60] }); tone('triangle', 660, 1320, .3, .08, { at: .14, space: .3 }); },
      jam: () => { for (const [j, f] of [340, 270, 210].entries()) { tone('sine', f, f * .35, .15, .28, { at: .3 + j * .07 }); rush('lowpass', 2200, 300, .16, .32, { at: .3 + j * .07 }); } tone('sine', 900, 380, .28, .1); }, // летит, потом три шлепка
      box: () => { rush('highpass', 1800, 5200, .16, .3); tone('square', 700, 180, .06, .1); for (let j = 0; j < 4; j++) tone('sine', 1500 + Math.random() * 2200, 1400, .1, .08, { at: .03 + j * .035, space: .3 }); },
      item: () => { bell(79 + up, 0, .2, .14); bell(86 + up, .08, .4, .17); },
      // Банка: щёлкнул язычок, зашипело, глоток, и захлопали крылышки
      'use pepper': () => { tone('square', 2100, 900, .03, .16); tone('sine', 420, 180, .05, .3); rush('highpass', 7000, 3200, .4, .34, { at: .03, attack: .01 }); for (const at of [.17, .27]) tone('sine', 210, 430, .08, .26, { at }); rush('bandpass', 900, 4200, .75, .36, { at: .14, attack: .05 }); tone('triangle', 330, 1320, .5, .13, { at: .16, wob: [15, 90] }); for (let j = 0; j < 4; j++) rush('lowpass', 1500, 380, .09, .38, { at: .36 + j * .15, attack: .02 }); },
      'use kisel': () => { for (const [j, f] of [240, 180, 300].entries()) tone('sine', f, f * 2.3, .13, .26, { at: j * .1 }); rush('lowpass', 1300, 300, .32, .34); },
      'use jam': () => { tone('sine', 150, 420, .14, .3); rush('lowpass', 1800, 500, .25, .34); for (let j = 0; j < 4; j++) tone('sine', 520 + j * 130, 980 + j * 160, .09, .12, { at: .07 + j * .05 }); },
      'use tomato': () => { rush('bandpass', 700, 2800, .2, .42, { q: 2 }); tone('triangle', 520, 1150, .13, .24); tone('sine', 180, 70, .14, .3); },
      'use bee': () => { tone('sawtooth', 210, 330, .85, .15, { cut: 2100, wob: [27, 90], hold: .6, attack: .05 }); tone('square', 424, 640, .8, .05, { wob: [21, 110], cut: 2600, hold: .6, attack: .05 }); },
      'use lid': () => { clang(520, .7, .13, { space: .3 }); tone('sine', 300, 900, .25, .12); },
      'use cloud': () => { rush('lowpass', 900, 260, .7, .5, { attack: .12 }); for (let j = 0; j < 4; j++) tone('triangle', hz(79 - j * 3), hz(78 - j * 3), .2, .13, { at: j * .1, space: .5 }); },
      'use magnet': () => { tone('sawtooth', 150, 300, .85, .13, { cut: 1500, wob: [8, 700], hold: .7 }); tone('sine', 600, 1100, .8, .1, { wob: [8, 500], hold: .6 }); },
      'use broom': () => { for (let j = 0; j < 6; j++) rush('bandpass', j % 2 ? 3000 : 1700, j % 2 ? 1500 : 3400, .15, .4, { at: j * .13, attack: .05, q: .8 }); for (const [j, n] of [67, 71, 74, 79].entries()) tone('square', hz(n), hz(n), .12, .06, { at: j * .09, cut: 2500 }); },
      'hit kisel': () => { splat(0); splat(.12); dizzy(.15); },
      wipe: () => splat(0), // стёр лужу и поехал дальше
      'hit tomato': () => { splat(0); rush('bandpass', 1500, 500, .2, .45); for (let j = 0; j < 6; j++) { rush('bandpass', 3600 - j * 260, 2200, .035, .5, { at: .05 + j * .045, q: 2 }); tone('square', 1500 - j * 90, 700, .02, .07, { at: .05 + j * .045 }); } dizzy(.1); }, // шлепок соуса и хруст морковки
      'hit bee': () => { tone('sawtooth', 520, 190, .35, .16, { cut: 2600, wob: [32, 200] }); tone('square', 900, 1700, .1, .1, { at: .05 }); tone('sine', 150, 60, .2, .4); dizzy(.15); },
      'hit mover': () => { tone('triangle', 660, 290, .13, .34); tone('sine', 170, 60, .22, .5); rush('bandpass', 900, 400, .12, .35); tone('triangle', 440, 200, .12, .2, { at: .13 }); dizzy(.18); },
      'hit broom': () => { rush('bandpass', 3200, 900, .25, .5); tone('sine', 190, 60, .2, .45); tone('triangle', 500, 240, .12, .25); dizzy(.12); },
      block: () => { clang(740, .9, .16, { space: .5 }); clang(990, .5, .09, { at: .09 }); },
      rain: () => { rush('lowpass', 900, 70, 1.3, 1.1, { attack: .02, space: .5 }); rush('bandpass', 2400, 300, .16, .5); tone('sine', 85, 34, .9, .5); for (let j = 0; j < 5; j++) tone('sine', 1300 + Math.random() * 900, 2300, .04, .09, { at: .4 + j * .09 }); },
      lap: () => { const list = e.lap === LAPS ? [76, 79, 83, 88] : [76, 83]; list.forEach((n, j) => bell(n, j * .1, .5, .16, { big: true })); },
      finish: () => {
        const p = e.place; if (p === 1) { [60, 64, 67, 72, 76, 79, 84].forEach((n, j) => horn(n + 2, j * .07, j > 5 ? 1 : .3, .13)); rush('highpass', 3000, 7000, 1.4, .14, { at: .3, space: .4, big: true }); return; }
        if (p < 5) { [62, 66, 69, 74].forEach((n, j) => horn(n, j * .1, j > 2 ? .7 : .25, .2)); return; }
        [[62, .22], [61, .22], [60, .22], [59, .8]].forEach(([n, long], j) => tone('sawtooth', hz(n), hz(n - .4), long, .21, { at: j * .2, cut: 1100, hold: .6, wob: [6, j > 2 ? 60 : 10], big: true })); // грустный тромбон
      },
      place: () => { const better = e.place < e.was, n = 74 + up; tone('triangle', hz(better ? n : n + 5), hz(better ? n : n + 5), .09, .07); tone('triangle', hz(better ? n + 5 : n), hz(better ? n + 5 : n), .12, .07, { at: .07 }); },
      wall: () => { const p = .35 + .65 * clamp(e.power); tone('sine', 150, 48, .22, .55 * p); rush('bandpass', 1300, 400, .16, .5 * p); tone('triangle', 300, 170, .16, .2 * p, { wob: [22, 200] }); },
      bump: () => { const p = .4 + .6 * clamp(e.power ?? .5); tone('sine', 230, 90, .14, .4 * p); tone('triangle', 520, 830, .11, .2 * p, { at: .02, wob: [30, 150] }); }, // резиновый писк
      end: () => { for (const at of [0, .2]) tone('square', 2050, 2100, at ? .5 : .13, .06, { at, wob: [38, 160], hold: .7, big: true }); }, // свисток
    };
    (play[e.type] ?? play[`${e.type} ${e.why ?? e.item}`])?.();
  }
}
