// Звук «Потеряшек»: createSound() → play, music, update. Волны готовит sound-bake.js, ноты sound-tunes.js
import { bake, hz } from './sound-bake.js';
import { TUNES, barNotes } from './sound-tunes.js';

const AHEAD = .55;      // на столько секунд вперёд расписаны ноты: провал кадров до полусекунды не слышен
const VOICES = 24;      // столько голосов музыки сразу
const CROWD = 18;       // и столько звуков
const DRUM = new Set(['shaker', 'sweep', 'brush', 'ride', 'kick', 'wood', 'snare', 'air', 'spoons', 'lid', 'crash', 'pan']);
const RISE = { pad: .28, glow: .8, bow: .045 }; // как медленно вступают протяжные голоса, остальные за .025

// Не чаще чем раз в столько секунд: шаги двоих и ускоренная проверка не превращаются в треск
const GAP = { step: .07, land: .05, jump: .04, taut: .3, robot: .35, swoosh: .12, tick: .04, creak: .06, boost: .1, ready: .35, crack: .06, crumble: .08, saw: .15, push: .2, splash: .12 };
const LOOSE = { jump: .09, land: .1, step: .16, bounce: .06, headstep: .08, grip: .06, creak: .05, pop: .04, release: .06, plateDown: .03, plateUp: .03, boost: .07, crack: .1, crumble: .08, saw: .05, push: .1, splash: .07, launch: .03 }; // разброс высоты
const DUCK = { win: 2.3, dawn: 4.6, exitBoth: .9, spool: .6 }; // музыка уступает место

export function createSound() {
  const { context, sounds, music } = Pult.audio, waves = bake(context);
  const node = (type, props, to) => { const n = new type(context, props); if (to) n.connect(to); return n; };
  // Контекст ещё спит: звук не копим, иначе при пробуждении всё грянет разом
  const awake = () => context.state === 'running' || 'startRendering' in context;

  // Мягкий потолок: до 70 % высоты ничего не трогает, дальше плавно прижимает и выше ceiling не пускает
  const lid = ceiling => {
    const curve = new Float32Array(4097), knee = ceiling * .7;
    for (let i = 0; i < 4097; i++) { const x = i / 2048 - 1, a = Math.abs(x); curve[i] = Math.sign(x) * (a < knee ? a : knee + (ceiling - knee) * Math.tanh((a - knee) / (ceiling - knee))); }
    return { curve };
  };
  const fxOut = node(WaveShaperNode, lid(.46), sounds), fx = node(GainNode, {}, fxOut), nook = node(ConvolverNode, { buffer: waves.nook }, node(GainNode, { gain: .16 }, fxOut)); fx.connect(nook);
  const songOut = node(WaveShaperNode, lid(.235), music), song = node(GainNode, {}, songOut), hall = node(ConvolverNode, { buffer: waves.hall }, node(GainNode, { gain: .5 }, song));

  /* ---------- звуки ---------- */
  const live = new Set(), last = {};
  let count = 0;

  function play(name, { pan = 0, power = 1, rate = 1 } = {}) {
    const wave = waves.sounds[name], now = context.currentTime;
    if (!wave || !awake() || now - (last[name] ?? -9) < (GAP[name] ?? .025)) return;
    last[name] = now; count++;
    if (live.size >= CROWD) { const [old] = live; live.delete(old); old.volume.gain.setTargetAtTime(0, now, .01); old.source.stop(now + .06); }
    const k = Math.max(0, Math.min(1, +power || 0)), wobble = (LOOSE[name] ?? 0) * (((count * .618034) % 1) * 2 - 1);
    let key = 0; if (wave.tonal && deck) key = (deck.tune.key + 17) % 12 - 5; // звоночки в тональности музыки
    const source = node(AudioBufferSourceNode, { buffer: wave.buffer, playbackRate: rate * (1 + wobble) * 2 ** (key / 12) * (name === 'land' ? 1.12 - .2 * k : 1) });
    const volume = node(GainNode, { gain: .3 + .7 * k }), side = node(StereoPannerNode, { pan: Math.max(-1, Math.min(1, +pan || 0)) * .7 }, fx), voice = { source, volume };
    source.connect(volume).connect(side); source.start(); live.add(voice);
    source.onended = () => { live.delete(voice); source.disconnect(); volume.disconnect(); side.disconnect(); };
    if (DUCK[name]) { const g = song.gain; g.cancelScheduledValues(now); g.setTargetAtTime(.32, now, .06); g.setTargetAtTime(1, now + DUCK[name], .35); }
  }

  /* ---------- музыка ---------- */
  let deck = null, fading = [], wanted = null, voices = []; // voices: когда какой голос звучит
  const memory = {}; // тема → где её прервали: вернувшись, продолжаем со следующей части, а не с начала

  function makeDeck(name, delay, rise) {
    const tune = TUNES[name], now = context.currentTime, saved = memory[name] ?? { bar: 0, pass: 0 };
    const out = node(GainNode, { gain: 0 }, song), strips = {}, all = [out];
    out.gain.setValueAtTime(0, now); out.gain.linearRampToValueAtTime(tune.gain, now + rise);
    const wet = node(GainNode, { gain: 0 }, hall); wet.gain.setValueAtTime(0, now); wet.gain.linearRampToValueAtTime(tune.gain, now + rise); all.push(wet);
    for (const [voice, [wave, level, pan, echo, fall]] of Object.entries(tune.mix)) {
      const input = node(GainNode, { gain: level }), side = node(StereoPannerNode, { pan }, out), more = node(GainNode, { gain: echo }, wet);
      input.connect(side).connect(more); strips[voice] = { input, wave, fall }; all.push(input, side, more);
    }
    return { name, tune, out, wet, strips, all, bar: saved.bar, pass: saved.pass, start: now + delay, queue: [], end: Infinity };
  }

  function sing(d, n, at) {
    const { input, wave, fall = .1 } = d.strips[n.voice], drum = waves.drums[wave];
    voices = voices.filter(v => v > at - .02);
    if (voices.length >= (n.extra ? VOICES - 3 : VOICES)) return;
    let source, end; const volume = node(GainNode, { gain: n.vel }, input), g = volume.gain;
    if (drum) {
      const rate = DRUM.has(wave) ? 1 : hz(n.midi) / hz(84); // капли поют ноту
      source = node(AudioBufferSourceNode, { buffer: drum, playbackRate: rate }, volume); end = at + drum.duration / rate; source.start(at);
    } else {
      const zone = waves.instruments[wave].reduce((a, b) => Math.abs(b.midi - n.midi) < Math.abs(a.midi - n.midi) ? b : a), rate = hz(n.midi) / zone.f;
      const off = at + n.dur * 60 / d.tune.bpm;
      source = node(AudioBufferSourceNode, { buffer: zone.buffer, playbackRate: rate, loop: zone.loop }, volume); source.start(at);
      if (zone.loop) { const rise = RISE[wave] ?? .025; g.setValueAtTime(0, at); g.linearRampToValueAtTime(n.vel, Math.min(off, at + rise)); }
      g.setTargetAtTime(0, off, fall); end = off + fall * 7; if (!zone.loop) end = Math.min(end, at + zone.buffer.duration / rate); source.stop(end);
    }
    voices.push(end);
    source.onended = () => { source.disconnect(); volume.disconnect(); };
  }

  function drive(d, now) {
    const { tune } = d, beat = 60 / tune.bpm;
    for (let guard = 0; guard < 400; guard++) {
      if (!d.queue.length) {
        if (d.start > now + AHEAD) return;
        const swing = b => { const whole = Math.floor(b), f = b - whole; return whole + (f < .5 ? f * 2 * tune.swing : tune.swing + (f - .5) * 2 * (1 - tune.swing)); };
        d.queue = barNotes(tune, d.bar, d.pass).map(n => ({ n, at: d.start + swing(n.beat) * beat + n.late })).sort((a, b) => a.at - b.at);
        d.start += tune.meter * beat; if (++d.bar === tune.bars.length) { d.bar = 0; d.pass++; }
      }
      const late = now + .02 - d.queue[0].at; // нас долго не звали: сдвигаем всё целиком, пропущенное не догоняем
      if (late > .02) { d.start += late; for (const q of d.queue) q.at += late; }
      while (d.queue.length && d.queue[0].at < now + AHEAD) { const { n, at } = d.queue.shift(); if (at < d.end) sing(d, n, Math.max(at, now)); }
      if (d.queue.length) return;
    }
  }

  function change(now) {
    const chase = !!TUNES[wanted]?.rush, long = chase ? .4 : wanted ? 1.6 : 1.1;
    if (deck) {
      const next = deck.tune.starts.find(b => b > deck.bar); memory[deck.name] = next === undefined ? { bar: 0, pass: deck.pass + 1 } : { bar: next, pass: deck.pass };
      for (const { gain } of [deck.out, deck.wet]) { gain.cancelScheduledValues(now); gain.setTargetAtTime(0, now, long / 4); }
      deck.end = now + long; fading.push(deck);
    }
    deck = wanted ? makeDeck(wanted, chase ? .1 : deck ? .5 : .08, chase ? .1 : deck ? .9 : .3) : null;
  }

  /* ---------- нитка, пылесос, раскрутка, ролик ---------- */
  const share = v => Math.max(0, Math.min(1, +v || 0));
  const loops = {};
  let tick = -1, strain = 0, stretch = 0;
  function sustain(name, wave, level, rate, now) {
    let l = loops[name];
    if (!l) {
      if (level < .001) return;
      const volume = node(GainNode, { gain: 0 }, fx), source = node(AudioBufferSourceNode, { buffer: wave, loop: true, playbackRate: rate }, volume);
      source.start(); l = loops[name] = { source, volume, quiet: now };
    }
    if (level >= .001) l.quiet = now;
    if (now - l.quiet > 1.5) { l.source.stop(); l.source.disconnect(); l.volume.disconnect(); delete loops[name]; return; }
    const g = l.volume.gain; g.cancelScheduledValues(now); g.setTargetAtTime(level, now, .07);
    g.setTargetAtTime(0, now + .5, .15); // игра перестала звать update (отсчёт, итоги): стихает сам
    l.source.playbackRate.setTargetAtTime(rate, now, .1);
  }

  return {
    play,
    music(theme) { wanted = TUNES[theme] ? theme : null; },
    update(dt, { danger = 0, taut = 0, spin = 0, ride = 0 } = {}) {
      if (!awake()) return;
      const now = context.currentTime;
      if (wanted !== (deck?.name ?? null)) change(now);
      if (deck) drive(deck, now);
      fading = fading.filter(d => { if (now < d.end) { drive(d, now); return true; } if (now < d.end + 2) return true; for (const n of d.all) n.disconnect(); return false; });
      if (now - tick < .03) return; // проверка гонит кадры в двадцать раз чаще, чем идёт звук
      tick = now;
      sustain('hoover', waves.hum, danger > .01 ? .02 + .2 * danger ** 1.4 : 0, .78 + .42 * danger, now);
      const whirl = share(spin), roll = share(ride);
      // Тон растёт вместе с громкостью. На раскрутке нитка натянута всегда, её писк уступает свисту
      sustain('whirl', waves.whirl, .19 * whirl ** 1.2, .72 + .7 * whirl, now);
      sustain('rope', waves.rope, .13 * roll ** .8, .7 + .75 * roll, now);
      const pull = Math.max(0, (taut - .6) / .4);
      sustain('thread', waves.whine.buffer, pull > .02 ? .022 * pull ** 1.5 * (1 - .7 * whirl) : 0, .95 + .3 * pull, now);
      if (taut > strain) stretch += (taut - strain) * (.3 + pull); strain = taut; // скрипит, пока тянется, а не когда просто висит
      if (stretch > .06 && pull > 0) { stretch = 0; play('creak', { power: .2 + .8 * pull, rate: .85 + .5 * pull }); }
    },
    get voices() { const now = context.currentTime; return { music: voices.filter(v => v > now).length, sounds: live.size, decks: fading.length + !!deck, loops: Object.keys(loops).length }; }, // для пробной страницы
  };
}
