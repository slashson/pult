// ГОЛОС «ШПИОНА». Вставьте между кавычками ссылку на голос вида https://fish.audio/m/… Пусто: говорит общий голос «Пульта».
export const VOICE = 'https://fish.audio/m/0a690dbeb3984a9f88cd39353880775f';

// Звук стола. Файлов нет, всё сочинено здесь: контрабас на цыпочках, вибрафон, щётки и шорох карт.
// О шпионе звук узнаёт вместе с экраном, когда карта уже перевернулась. Телефоны открывают карты с одинаковым шорохом.
const hz = note => 440 * 2 ** ((note - 69) / 12), sin = (f, t) => Math.sin(6.28318 * f * t);

/* ---------- кирпичики ---------- */
let hiss = null, desk = null;
const noise = c => { if (hiss) return hiss; hiss = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return hiss; };
function mix() { // общий ограничитель: тасовка и удар разом не хрипят
  const { context: c, sounds } = Pult.audio; if (desk) return desk; desk = c.createGain(); desk.gain.value = 1.25; const top = c.createDynamicsCompressor(); top.threshold.value = -15; top.ratio.value = 7; top.attack.value = .002; top.release.value = .16; desk.connect(top).connect(sounds); return desk;
}
function tone(freq, length, { type = 'sine', end = freq, volume = .15, delay = 0, rise = .006 } = {}) {
  const { context: c } = Pult.audio, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, end), t + length);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(volume, t + rise); g.gain.exponentialRampToValueAtTime(.0001, t + length); o.connect(g).connect(mix()); o.start(t); o.stop(t + length);
}
function puff(from, to, length, volume, { type = 'bandpass', q = 1, delay = 0, rise = .02 } = {}) {
  const { context: c } = Pult.audio, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise(c); s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(volume, t + length * rise); g.gain.exponentialRampToValueAtTime(.0001, t + length); s.connect(f).connect(g).connect(mix()); s.start(t, Math.random()); s.stop(t + length);
}
const flick = (delay = 0, volume = .3, pitch = 1) => { puff(3400 * pitch, 1500 * pitch, .045, volume, { q: .9, delay }); puff(900 * pitch, 400, .05, volume * .5, { delay }); }; // щелчок картона
const vibe = (note, volume = .14, delay = 0, length = 1.1) => { tone(hz(note), length, { volume, delay }); tone(hz(note) * 4, length * .28, { volume: volume * .32, delay }); };
const twang = (note, volume = .15, delay = 0, length = 1.6) => { tone(hz(note), length, { type: 'sawtooth', end: hz(note) * .996, volume: volume * .55, delay }); tone(hz(note) * 1.004, length, { type: 'triangle', volume, delay }); };

/* ---------- музыка: восемь тактов по кругу ---------- */
function record(c, bpm, bars, write) {
  const rate = c.sampleRate, beat = 60 / bpm, size = Math.round(beat * 4 * bars * rate), out = c.createBuffer(1, size, rate), d = out.getChannelData(0), at = (bar, step) => (bar * 4 + Math.floor(step / 2) + (step % 2 ? .64 : 0)) * beat; // восьмые с раскачкой
  write((bar, step, length, wave) => { const from = Math.round(at(bar, step) * rate), n = Math.round(length * rate); for (let i = 0; i < n; i++) d[(from + i) % size] += wave(i / rate) * Math.min(1, i / 70, (n - i) / (rate * .012)); }); return out; // хвост заворачиваем в начало: стык не щёлкает
}
const bass = (n, v = .34) => { const f = hz(n); return t => Math.tanh(1.5 * (sin(f, t) + .45 * sin(2 * f, t) * Math.exp(-t * 8) + .16 * sin(3 * f, t) * Math.exp(-t * 14))) * Math.exp(-t * 4.6) * v; };
const mallet = (n, v = .12) => { const f = hz(n); return t => (sin(f, t) * (1 + .22 * sin(5.4, t)) * Math.exp(-t * 2.6) + .3 * sin(f * 4, t) * Math.exp(-t * 17)) * v; };
const reed = (n, v = .1) => { const f = hz(n); return t => Math.tanh(2.2 * (sin(f, t + .0006 * sin(5.6, t)) + .5 * sin(2 * f, t) + .3 * sin(3 * f, t))) * Math.min(1, t * 26) * Math.exp(-t * 2.1) * v; };
const brush = v => t => (Math.random() * 2 - 1) * Math.exp(-t * 26) * v, tick = v => t => (Math.random() * 2 - 1) * Math.exp(-t * 110) * v, snap = v => t => (sin(1900, t) + .6 * (Math.random() * 2 - 1)) * Math.exp(-t * 60) * v;
const read = line => line.match(/\d\d|\./g).map(x => x === '.' ? 0 : Number(x));
const BASS = ['40.47.39.46.', '38.45.37.44.', '40.47.43.42.', '45.40.46.47.', '40.47.39.46.', '38.45.37.44.', '36.43.42.41.', '40.35.38.39.'];
const TUNE = ['.67 . 71 78 . 76 .', '. . 74 . 73 . . 69', '. 67 . 71 79 . 78 76', '. . 75 . 71 . . .', '. 83 . 82 . 79 . 76', '. . 78 . 73 . 74 .', '72 . 71 . 67 . 66 .', '64 . . . . 71 75 .'];
const walk = (c, loud) => record(c, 112, 8, put => { for (let bar = 0; bar < 8; bar++) {
  read(BASS[bar]).forEach((n, s) => { if (n) put(bar, s, .8, bass(n, loud ? .34 : .28)); });
  if (loud) read(TUNE[bar]).forEach((n, s) => { if (n) put(bar, s, 1.1, (bar < 4 ? mallet : reed)(n, bar < 4 ? .12 : .055)); }); else if (bar % 4 === 1) [[0, 71], [3, 78]].forEach(([s, n]) => put(bar, s, 1.6, mallet(n, .05))); else if (bar % 4 === 3) put(bar, 2, 1.6, mallet(75, .045));
  for (let s = 0; s < 8; s++) if (s % 2 === 0 || s % 4 === 3) put(bar, s, .12, s % 4 === 2 ? brush(.09) : tick(.055)); if (loud) for (const s of [2, 6]) put(bar, s, .12, snap(.13));
} });

export const SAY = { place: '[excited] Так, бля, [shouting] вы в одном из этих мест!', spy: '[whispering] И один из вас... [break] [shouting] крыса, сука!', deal: '[calm] Ну, раздаю, бля... [break] [calm] Проститутки, нахуй.', look: '[serious] Глянул и спрятал, бля! [shouting] Не светим!', talk: '[annoyed] Ну чё сидим, бля? [shouting] Вопросы давай!', late: '[panicked] Время, сука, время!', vote: '[suspicious] Ну и кто, бля... [break] [shouting] крыса?', give: '[shouting] Карты сюда! Быстро, нахуй!', caught: '[shouting] Да это он, сука! [laughing] Ха-ха-ха! Попался!', wrong: '[disappointed] Это не он, бля... [angry] Вы чё, слепые?', guess: '[whispering] Последний шанс, крыса... [break] [shouting] Рожай!', agents: '[excited] [shouting] Агенты затащили, нахуй!', spies: '[laughing] Ха-ха-ха! [shouting] Шпион вас всех наебал!' };

export function sounds(game) {
  const { context: c, music } = Pult.audio, tracks = { walk: walk(c, true), hush: walk(c, false) }; let song = null, name = '', level = -1, second = -1, warned = false;
  const voice = VOICE.trim() || undefined; Pult.audio.prepare(Object.values(SAY), { voice }); const say = key => Pult.audio.say(SAY[key], { voice });
  function tune(next, volume) {
    if (name !== next) { const old = song; if (old) { old.g.gain.setTargetAtTime(0, c.currentTime, .22); old.s.stop(c.currentTime + 1.4); } name = next; level = -1; song = null; if (next) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = tracks[next]; s.loop = true; g.gain.value = 0; s.connect(g).connect(music); s.start(); song = { s, g }; } }
    if (song && level !== volume) { level = volume; song.g.gain.setTargetAtTime(volume, c.currentTime, .3); }
  }
  const sting = (v = 1) => { for (const [n, d] of [[40, 0], [52, 0], [55, .02], [59, .04], [63, .06], [66, .08]]) twang(n, .13 * v, d, 2.2); }; // тот самый «шпионский» аккорд: минор с большой септимой и ноной
  const roll = length => { for (let t = 0, gap = .06; t < length - .05; t += gap) { const k = t / length; puff(1900, 1300, .06, .04 + .2 * k ** 1.6, { q: .7, delay: t }); } tone(62, length, { end: 88, volume: .17, rise: length * .85 }); };
  const cymbal = (v = .3) => { puff(7200, 3000, 1.5, v, { q: .35 }); puff(320, 60, .5, v * 1.3, { type: 'lowpass' }); tone(120, .5, { type: 'triangle', end: 40, volume: .4 }); };
  const kit = {
    chip() { puff(5200, 3400, .035, .34, { q: 2 }); tone(2100, .07, { type: 'triangle', end: 1500, volume: .1 }); tone(1480, .06, { type: 'triangle', volume: .08, delay: .035 }); },
    thud() { tone(112, .4, { type: 'triangle', end: 40, volume: .5 }); puff(1100, 160, .16, .5, { type: 'lowpass' }); flick(.02, .3, .7); },
    riffle() { for (let i = 0; i < 34; i++) flick(.2 + i * .0125, .1 + .1 * (i / 34), .8 + i * .018); puff(1200, 3600, .26, .2, { q: .6, delay: .66, rise: .3 }); tone(90, .16, { type: 'triangle', end: 60, volume: .22, delay: .92 }); },
    whoosh() { puff(320, 2100, .9, .34, { q: .7, rise: .45 }); for (let i = 0; i < 18; i++) flick(i * .034, .11, .7 + Math.random() * .7); },
    suck() { puff(2600, 260, .95, .32, { q: .6, rise: .7 }); for (let i = 0; i < 22; i++) flick(.1 + i * .034, .1, 1.3 - i * .025); },
    spread() { [64, 67, 71, 74, 78, 79, 83, 86, 88, 90, 91, 95].forEach((n, i) => { flick(i * .062, .16, .9 + i * .03); vibe(n, .05, i * .062 + .02, .6); }); },
    spy() { sting(); tone(55, 1.4, { volume: .2, rise: .02 }); },
    drum(length = 2) { roll(length); },
    caught() { cymbal(.36); sting(1.25); },
    clean() { cymbal(.16); [[67, 0], [66, .2], [65, .4], [59, .6]].forEach(([n, d], i) => twang(n - 12, .16, d, i === 3 ? 1.1 : .24)); },
    win() { [[64, 0], [67, .13], [71, .26], [76, .39], [71, .6], [76, .73], [79, .86]].forEach(([n, d]) => { twang(n, .12, d, .4); twang(n - 12, .1, d, .4); }); for (const n of [64, 68, 71, 76, 80]) twang(n, .09, 1.12, 1.8); cymbal(.2); },
    lose() { [[52, 0], [0, 0], [55, .22], [58, .36], [57, .58], [54, .8], [52, 1.02]].forEach(([n, d]) => { if (n) twang(n, .17, d, .34); }); for (const n of [40, 52, 55, 59, 63]) twang(n, .11, 1.36, 2); cymbal(.18); },
    deal(i = 0) { puff(700, 3000, .3, .32, { q: .8, rise: .35 }); flick(.02, .3); vibe([64, 67, 71, 74, 76, 79, 83, 86][i % 8], .13, .06, .9); },
    tap(i = 0) { flick(0, .26, 1.1); vibe([76, 79, 83, 86, 88, 91, 95, 98][i % 8], .07, .01, .35); },
    aim() { flick(0, .22); vibe(71, .1, .02, .5); vibe(75, .08, .1, .6); },
  };
  return {
    play(what, more) { kit[what]?.(more); },
    event(e) {
      if (e.type === 'open') { flick(0, .16, .8); flick(.07, .1, 1.1); } if (e.type === 'dealt') { tone(520, .1, { type: 'triangle', end: 760, volume: .16 }); } if (e.type === 'call' && e.on) { vibe(76, .13); vibe(83, .11, .09); }
      if (e.type === 'voted') { tone(330, .1, { type: 'triangle', end: 220, volume: .24 }); flick(.01, .2); } if (e.type === 'gone') tone(330, .45, { type: 'triangle', end: 110, volume: .2 }); if (e.type === 'named') sting(.9);
      if (e.type !== 'phase') return; second = -1; warned = false; const { phase } = e;
      if (['deal', 'talk', 'vote', 'give', 'guess'].includes(phase) && (phase !== 'deal' && phase !== 'give' || game.round === 1)) say(phase); if (phase === 'look' && game.round === 1) say('look'); if (phase === 'shown') Pult.after(.75, () => say(game.shown.spy ? 'caught' : 'wrong')); if (phase === 'verdict') Pult.after(1.2, () => say(game.reveal.won));
      if (phase === 'mix' && game.round === 1) { Pult.after(2.3, () => say('place')); Pult.after(5.4, () => say('spy')); }
    },
    draw(dt) {
      const { phase, left } = game, t = game.now - game.since; if (!dt || phase === 'lobby') return;
      if (['mix', 'deal', 'look', 'finale'].includes(phase)) tune('walk', phase === 'mix' && t > 4.9 && t < 7 && game.round === 1 ? .1 : .42); else if (phase === 'talk') tune('hush', left < 15 ? .5 : .24); else if (['vote', 'guess'].includes(phase)) tune('hush', .5); else if (phase === 'give') tune('hush', .3); else if (phase === 'verdict' && t > 3.4) tune('walk', .34); else tune('', 0);
      if (phase === 'talk' && left < 15 && !warned) { warned = true; say('late'); }
      const s = Math.ceil(left); if (s !== second) { second = s; if (['look', 'talk', 'vote', 'guess'].includes(phase) && s <= (phase === 'look' ? 3 : 10) && s > 0) { tone(s % 2 ? 1180 : 940, .05, { type: 'square', volume: s <= 3 ? .1 : .06 }); if (s <= 3) tone(620, .12, { type: 'triangle', volume: .13 }); } }
    },
  };
}
