// Звук «Тарарама». Музыку ведёт sound-band.js, песни в sound-song-*.js и sound-run-*.js, действия в sound-play.js, тембры считают рабочие потоки (sound-kit.js).
import { createBand, forms, needs } from './sound-band.js';
import { clamp } from './sound-dsp.js';
import { lose, win } from './sound-end.js';
import { createKit } from './sound-kit.js';
import { createPlay, PLAY_KIT } from './sound-play.js';
import { BPM, SONGS } from './sound-songs.js';
export { BPM, forms }; // forms('borRun') → [{ beat, name, bars }]: где в песне вступление, брейк, дроп

const share = v => clamp(+v || 0);
export function createSound({ calm = false } = {}) {
  const { context, sounds, music } = Pult.audio, kit = createKit(context), node = (type, props, to) => { const n = new type(context, props); if (to) n.connect(to); return n; };
  // Мягкий потолок: до 70 % высоты не трогает, дальше плавно прижимает. Перед ним компрессор: много звуков сразу не хрипит
  const roof = top => { const curve = new Float32Array(8193), knee = top * .7; for (let i = 0; i < 8193; i++) { const x = (i / 4096 - 1) * 4, a = Math.abs(x); curve[i] = Math.sign(x) * (a < knee ? a : knee + (top - knee) * Math.tanh((a - knee) / (top - knee))); } return curve; };
  const bus = (to, top, gain, squeeze) => { const end = node(WaveShaperNode, { curve: roof(top) }, to), less = node(GainNode, { gain: .25 }, end), comp = node(DynamicsCompressorNode, squeeze, node(GainNode, { gain }, less)); return node(GainNode, {}, comp); };
  const song = bus(music, .84, .67, { threshold: -16, knee: 10, ratio: 3, attack: .008, release: .2 }), effects = bus(sounds, .84, .7, { threshold: -8, knee: 6, ratio: 8, attack: .002, release: .12 });
  const band = createBand(context, kit, song), play = createPlay(context, kit, effects, band, { calm });
  kit.want(['room', ...PLAY_KIT[0]]); kit.want(['hall', ...needs('map')]); kit.want(PLAY_KIT[1]); for (const id of Object.keys(SONGS)) kit.want(needs(id));
  // Контекст спит: не копим, иначе при пробуждении всё грянет разом
  const awake = () => context.state === 'running' || 'startRendering' in context, ear = () => clamp(context.outputLatency || 0, 0, .06);

  /* ---------- долгие звуки: струна под ногами, шарф на ветру, погоня ---------- */
  const loops = {}; let lag = 0, tick = -1, hush = 0; // hush: до этой секунды звучит концовка
  function sustain(name, wave, level, rate, pan) {
    const zones = kit.get(wave), now = context.currentTime; let l = loops[name]; if (!zones || !l && level < .003) return;
    if (!l) { const side = node(StereoPannerNode, { pan }, effects), gain = node(GainNode, { gain: 0 }, side), source = node(AudioBufferSourceNode, { buffer: zones[0].buffer, loop: true, playbackRate: rate }, gain); source.start(); l = loops[name] = { source, gain, side, heard: now }; }
    if (level >= .003) l.heard = now; if (now - l.heard > 1.5) { l.source.stop(); for (const n of [l.source, l.gain, l.side]) n.disconnect(); delete loops[name]; return; }
    const g = l.gain.gain; g.cancelScheduledValues(now); g.setTargetAtTime(level, now, .05); g.setTargetAtTime(0, now + .4, .12); l.source.playbackRate.setTargetAtTime(rate, now, .06); // перестали звать: стихает сам
  }

  return {
    play(type, event, options) { if (awake()) play.play(type, event, options); },
    song(id, options) { if (id !== band.name) { band.song(id, options); band.hold(hush); } else band.song(id, options); },
    layers: band.layers,
    seek: band.seek,
    update(dt, { beat = 0, danger = 0, grind = [], glide = [], power = 0 } = {}) {
      kit.step(); if (!awake()) return; const now = context.currentTime; lag += (ear() - lag) * .02; band.update(dt, beat, share(power), lag);
      if (now - tick < .03) return; tick = now; const { chord } = band.here();
      for (const i of [0, 1]) {
        const g = share(grind[i]), w = share(glide[i]), root = (chord.root + 3) % 12 - 12; // струна поёт тонику аккорда, у второго героя квинту
        sustain(`grind${i}`, 'zip', .26 * g ** .7, 2 ** ((root + (i ? 7 : 0) + (root < -6 ? 12 : 0)) / 12) * (.98 + .06 * g), i ? .3 : -.3); sustain(`glide${i}`, 'flutter', .15 * w ** .8, (i ? .86 : 1.1) * (.8 + .35 * w), i ? .3 : -.3);
      }
      sustain('danger', 'rumble', .34 * Math.max(0, +danger || 0) ** 1.3 * (calm ? .7 : 1), .85 + .4 * share(danger), 0);
    },
    // Короткая концовка поверх, песня затихает. Возвращает, сколько секунд она звучит
    end(kind) { if (!awake()) { band.stop(.5); return 0; } const { long, chord } = play.ending(() => (kind === 'win' ? win : lose)(play, band), kind === 'win' ? 1 : 1.5); band.stop(.5, chord); hush = context.currentTime + long - .4; return long; },
    ready: kit.when(['room', ...PLAY_KIT[0]]), whole: names => kit.when(names ?? [...PLAY_KIT.flat(), ...Object.keys(SONGS).flatMap(needs)]), // готовы главные звуки; готово всё
    here: band.here, solo: band.solo, get stats() { return { ...band.stats, ...play.stats, left: kit.left, spent: kit.spent, bytes: kit.bytes, loops: Object.keys(loops).length }; }, // для пробных страниц
  };
}
