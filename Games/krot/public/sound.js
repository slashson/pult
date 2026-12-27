// Звук шахты. Весь придуман здесь же, файлов нет. Слышно только то, что и так видно на экране: о кроте звук не знает.
import { GRAVITY, HIGH, LOW } from './winch.js';
import { LAVA } from './cave.js';

let hiss;
function noise(c) { if (hiss) return hiss; hiss = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return hiss; }
// Все звуки идут через общий ограничитель: обрыв, кристаллы и шаги разом не хрипят, а тихое остаётся слышным
let desk = null;
function mix() {
  const { context: c, sounds } = Pult.audio; if (desk?.context === c) return desk;
  desk = c.createGain(); const top = c.createDynamicsCompressor(); desk.gain.value = 1.35; top.threshold.value = -15; top.knee.value = 10; top.ratio.value = 7; top.attack.value = .002; top.release.value = .16; desk.connect(top).connect(sounds); return desk;
}
// Нота: частота едет от freq к end. rise: сколько секунд нарастает
function tone(freq, length = .18, type = 'sine', end = freq, volume = .15, delay = 0, rise = .006) {
  const { context: c } = Pult.audio, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, end), t + length);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(volume, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + length); o.connect(g).connect(mix()); o.start(t); o.stop(t + length); return o;
}
// Шум через фильтр: дым, лава, шаги, дробь
function puff(from, to, length, volume, { type = 'bandpass', q = 1, delay = 0, rise = .02 } = {}) {
  const { context: c } = Pult.audio, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(volume, t + length * rise); g.gain.exponentialRampToValueAtTime(.0001, t + length); s.connect(f).connect(g).connect(mix()); s.start(t, Math.random()); s.stop(t + length);
}
const hz = note => 440 * 2 ** ((note - 69) / 12), tune = (notes, step, length, type, volume, delay = 0) => notes.forEach((n, i) => { if (n) tone(hz(n), length, type, hz(n), volume, delay + i * step); });

/* ---------- музыка: крадущийся бас и маримба, восемь тактов по кругу ---------- */
function record(c, bpm, bars, write) {
  const rate = c.sampleRate, beat = 60 / bpm, size = Math.round(beat * 4 * bars * rate), out = c.createBuffer(1, size, rate), d = out.getChannelData(0);
  const at = (bar, step) => (bar * 4 + Math.floor(step / 2) + (step % 2 ? .64 : 0)) * beat; // восьмые с раскачкой
  write((bar, step, length, wave) => { const from = Math.round(at(bar, step) * rate), n = Math.round(length * rate); for (let i = 0; i < n; i++) d[(from + i) % size] += wave(i / rate) * Math.min(1, i / 60, (n - i) / (rate * .01)); }); return out; // хвост заворачиваем в начало: стык не щёлкает
}
const sin = (f, t) => Math.sin(6.28318 * f * t);
const bass = (n, v = .34) => { const f = hz(n); return t => Math.tanh(1.7 * (sin(f, t) + .5 * sin(2 * f, t) * Math.exp(-t * 9) + .2 * sin(3 * f, t) * Math.exp(-t * 16))) * Math.exp(-t * 5.5) * v; };
const wood = (n, v = .17) => { const f = hz(n); return t => (sin(f, t) * Math.exp(-t * 7) + .4 * sin(f * 3.93, t) * Math.exp(-t * 26) + .12 * sin(f * 9.2, t) * Math.exp(-t * 60)) * v; };
const BASS = ['38..38 45.41.', '38..38 44.41.', '43..43 50.46.', '45.43. 40.37.', '38..38 45.41.', '34..34 41.38.', '43.40. 45.37.', '38... 45.33.'], TUNE = ['.62 65 .68 69 ..', '..69 68 65 .62 .', '.67 70 .73 74 ..', '.73 .69 .67 64 .', '.62 65 .68 69 .74', '..77 74 70 .65 .', '67 .70 69 .67 64 61', '62 ...74 ...'];
const read = line => line.match(/\d\d|\./g).map(x => x === '.' ? 0 : Number(x));
const work = c => record(c, 118, 8, put => { for (let bar = 0; bar < 8; bar++) {
  read(BASS[bar]).forEach((n, s) => n && put(bar, s, .5, bass(n))); read(TUNE[bar]).forEach((n, s) => n && put(bar, s, .5, wood(n)));
  for (let s = 0; s < 8; s++) { put(bar, s, .05, t => (Math.random() * 2 - 1) * Math.exp(-t * 85) * (s % 2 ? .1 : .05)); if (s % 4 === 0) put(bar, s, .2, t => Math.sin(6.283 * (48 * t + 5 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 15) * .42); if (s % 4 === 2) put(bar, s, .14, t => (sin(2093, t) + .7 * sin(3389, t) + .4 * sin(5210, t)) * Math.exp(-t * 34) * .07); }
} });
const think = c => record(c, 76, 4, put => { for (let bar = 0; bar < 4; bar++) {
  put(bar, 0, 1.4, bass([38, 38, 34, 33][bar], .3)); put(bar, 5, .6, bass([38, 41, 34, 37][bar], .16)); [[62, 68], [65, 69], [62, 70], [61, 67]][bar].forEach((n, i) => put(bar, 2 + i * 3, 1.6, t => sin(hz(n), t) * (1 + .25 * sin(5.2, t)) * Math.exp(-t * 2.2) * .07));
  for (let s = 0; s < 8; s += 2) put(bar, s, .05, t => sin(s % 4 ? 950 : 1330, t) * Math.exp(-t * 95) * .16);
} });

export function sounds(game) {
  const { context } = Pult.audio, w = game.world, tracks = { work: work(context), think: think(context) }; let song = null, playing = '', volume = 0;
  // Одна мелодия на всю партию: громкость и ход меняются, а сама она не начинается заново без причины
  function start(buffer) {
    const source = context.createBufferSource(), gain = context.createGain(); source.buffer = buffer; source.loop = true; gain.gain.value = 0; source.connect(gain).connect(Pult.audio.music); source.start();
    return { gain: gain.gain, rate: source.playbackRate, stop() { gain.gain.setTargetAtTime(0, context.currentTime, .15); source.stop(context.currentTime + .9); } };
  }
  function music(name, level, rate = 1) {
    const now = context.currentTime; if (playing !== name) { song?.stop(); playing = name; volume = -1; song = name ? start(tracks[name]) : null; } if (!song) return;
    if (volume !== level) { volume = level; song.gain.setTargetAtTime(level, now, .25); } song.rate.setTargetAtTime(rate, now, .2);
  }

  /* ---------- отдельные звуки ---------- */
  const horn = (low, length) => { for (const [f, v] of [[low, .13], [low * 1.26, .1], [low * 1.5, .07]]) tone(f, length, 'sawtooth', f * .985, v * 1.15, 0, .06); puff(1500, 900, length, .16, { q: .6, rise: .1 }); };
  const snap = h => {
    puff(5200, 900, .1, .5, { q: .7 }); puff(700, 90, .5, .5, { type: 'lowpass' }); tone(140, .5, 'triangle', 34, .42); for (const [f, v] of [[1480, .1], [2217, .07], [3322, .05]]) tone(f, .5, 'triangle', f * .72, v);
    const fall = Math.sqrt(2 * Math.max(.2, LOW + (HIGH - LOW) * h - LAVA + .3) / GRAVITY); puff(380, 90, .7, .5, { type: 'lowpass', delay: fall, rise: .05 }); tone(95, .45, 'sine', 240, .26, fall); puff(5200, 1500, 1.5, .16, { q: .5, delay: fall + .08, rise: .15 }); // вагонетка долетела до лавы
  };
  const crystals = gold => { const notes = gold ? [74, 78, 81, 86, 90, 93] : [74, 81, 86, 90]; notes.forEach((n, i) => { tone(hz(n), .42, 'sine', hz(n), .17, i * .05); tone(hz(n) * 2.76, .16, 'sine', hz(n) * 2.76, .05, i * .05); }); puff(3200, 1400, .3, .12, { q: .8 }); tone(180, .12, 'triangle', 90, .2); };
  const flip = () => { for (const [f, d] of [[520, 0], [780, .09]]) { tone(f, .1, 'square', f * .7, .1, d); puff(3600, 1700, .05, .34, { q: 1.6, delay: d }); } tone(640, .22, 'triangle', 1180, .2, .14); }; // стрелка перевернулась: лязг и «вжик» вверх
  const clang = () => { tone(110, .5, 'triangle', 46, .4); puff(900, 140, .35, .45, { type: 'lowpass' }); for (const [f, v] of [[523, .13], [1247, .1], [1893, .07], [2714, .05]]) tone(f, 1.1, 'triangle', f * .985, v); };
  const roll = length => { for (let t = 0; t < length; t += .052) puff(1900, 1300, .06, .05 + .17 * (t / length) ** 1.6, { q: .7, delay: t }); tone(70, length, 'sine', 95, .16, 0, length * .8); };
  const sad = () => { [[62, .3], [61, .3], [60, .3], [59, .95]].forEach(([n, l], i) => { const f = hz(n - 7), o = tone(f, l, 'sawtooth', f * (i === 3 ? .92 : .99), .24, .15 + i * .32, .04); if (i === 3) for (let k = 0; k < 6; k++) o.frequency.setValueAtTime(f * (k % 2 ? .955 : 1), context.currentTime + 1.11 + k * .13); }); };
  const giggle = delay => { for (let i = 0; i < 7; i++) tone(620 - i * 34 + (i % 2) * 70, .1, 'square', 500 - i * 30, .085, delay + i * .115); };
  const crash = () => { puff(7000, 2400, 1.3, .3, { q: .4 }); puff(300, 60, .6, .4, { type: 'lowpass' }); };
  const fanfare = () => { tune([62, 66, 69, 74, 0, 69, 74], .13, .3, 'sawtooth', .13); tune([50, 54, 57, 62, 0, 57, 62], .13, .32, 'triangle', .24); for (const n of [62, 66, 69, 74]) tone(hz(n), 1.1, 'triangle', hz(n), .13, .95); };
  const villain = () => { tune([50, 0, 50, 56, 0, 55, 53, 50], .15, .28, 'sawtooth', .13); tune([38, 0, 38, 44, 0, 43, 41, 38], .15, .32, 'triangle', .3); giggle(1.35); };

  /* ---------- то, что звучит само: храповик лебёдок, шаги, часы ---------- */
  const wheel = w.winches.map(() => 0), warned = new WeakSet(); let steps = 0, second = -1, act = null, broke = null, shut = false;
  return {
    event(e) {
      if (e.type === 'grab') { puff(2600, 1300, .06, .4, { q: 1.4 }); tone(430, .08, 'triangle', 300, .26); }
      if (e.type === 'hook') { puff(900, 500, .12, .3); tone(196, .16, 'triangle', 262, .28); }
      if (e.type === 'load') crystals(e.gold);
      if (e.type === 'snap') snap(e.h);
      if (e.type === 'flip') flip();
      if (e.type === 'dark') { tone(420, .8, 'sawtooth', 38, .13); puff(1800, 120, .7, .26, { type: 'lowpass' }); }
      if (e.type === 'light') { tone(90, .35, 'sawtooth', 420, .1); tone(880, .3, 'sine', 880, .12, .3); }
      if (e.type === 'learned') tune([76, 81], .08, .24, 'triangle', .18);
      if (e.type === 'ready') { tone(520, .1, 'triangle', 700, .3); puff(2400, 1600, .04, .15); }
      if (e.type === 'gone') tone(330, .45, 'triangle', 110, .24);
      if (e.type !== 'phase') return; const { phase } = e; second = -1; act = null;
      if (phase === 'warm') tune([62, 65, 69], .09, .22, 'triangle', .12);
      if (phase === 'role') { for (const f of [73, 110, 146.8, 207.6]) tone(f, 2.6, 'sine', f * .995, .12); puff(400, 120, 1.8, .16, { type: 'lowpass', rise: .3 }); }
      if (phase === 'brief') { for (const d of [0, .16, .32]) { puff(1500, 700, .07, .2, { delay: d }); tone(150, .1, 'triangle', 80, .16, d); } }
      if (phase === 'shift') horn(196, 1.1); if (phase === 'talk' || phase === 'vote') horn(131, .8);
      if (phase === 'count') [...game.ballot.votes].forEach((_, i) => { const d = .2 + i * .2; tone(120, .09, 'triangle', 60, .3, d); puff(1200, 500, .06, .2, { delay: d }); });
      if (phase === 'drum') roll(game.until - game.now); if (phase === 'verdict') { puff(1500, 500, .12, .3); sad(); }
      if (phase === 'finale' && game.reveal.how !== 'caught') roll(2.05);
    },
    draw(dt) {
      const { phase, world: { dark } } = game, on = ['warm', 'brief', 'shift'].includes(phase), t = game.now - game.since, left = Math.ceil(game.until - game.now), k = game.shift;
      if (phase === 'lobby') return; const paper = ['role', 'talk', 'vote', 'count'].includes(phase);
      if (on) music('work', phase === 'warm' ? .27 : dark ? .15 : .36, phase === 'warm' ? .94 : dark ? .9 : [1, 1, 1.12][k]); else if (paper) music('think', phase === 'role' ? .32 : .42); else music('', 0);
      if (!dt) return;
      if (phase === 'warm' || phase === 'shift') {
        w.winches.forEach((l, i) => { const c = l.cart; if (!c) { wheel[i] = 0; return; } wheel[i] += dt * Math.max(0, c.v) * 78; if (wheel[i] >= 1) { wheel[i] %= 1; const f = 340 + 420 * c.h; puff(3400, 2100, .022, .07, { q: 2 }); tone(f, .03, 'square', f * .8, .022); }
          if (c.crack && c.crack.left < .5 && !warned.has(c.crack)) { warned.add(c.crack); for (const d of [0, .13, .27]) tone(260 + d * 500, .14, 'sawtooth', 175, .13, d); puff(2400, 3400, .45, .24, { q: 5 }); } }); // скрип, пока цепь дрожит и краснеет
        const running = w.miners.filter(m => m.winch === null && Math.abs(m.v) > 2).length; steps += dt * Math.min(3, running) * 3.4; if (steps >= 1) { steps %= 1; puff(420, 190, .045, .075, { type: 'lowpass' }); }
      }
      if (left !== second) { second = left; if (phase === 'shift' && left <= 10 && left > 0 || phase === 'vote' && left <= 9 && left > 0) { tone(left % 2 ? 1180 : 940, .05, 'square', left % 2 ? 1180 : 940, .08); if (left <= 3) tone(620, .12, 'triangle', 620, .14); } }
      if (phase !== 'finale') return;
      const { how, acts } = game.reveal, now = acts.findLast(a => t >= a.at), show = how === 'caught' ? 0 : 2.1;
      if (now?.type === 'unmask' && t >= show && act !== 'mole') { act = 'mole'; crash(); if (how === 'escaped') villain(); else fanfare(); }
      if (now?.type === 'unmask' && how !== 'escaped' && !shut && t >= show + (Pult.settings.calm ? 2.1 : 1.47)) { shut = true; clang(); } // клетка упала
      if (now?.type === 'replay') { if (act !== now) { act = now; for (let at = 0; at < now.time - .2; at += .062) puff(2600, 1900, .03, at < .5 ? .14 : .05, { delay: at }); } if (broke !== now && now.from + (t - now.at) >= now.trick.snap.at) { broke = now; snap(.5); } }
      if (now?.type === 'end' && act !== 'end') { act = 'end'; if (how === 'escaped') villain(); else fanfare(); }
    },
  };
}
