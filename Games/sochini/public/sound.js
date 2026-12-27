// Весь звук считаем сами: музыка по настроению рассказа, эффекты и поющий Микрофон.
import { syllables } from './grammar.js';

const A = 220,
  hz = n => A * 2 ** (n / 12),
  pick = l => l[Math.floor(Math.random() * l.length)];
// Лад и ход аккордов каждого настроения. Буквы рисунка: удар на шестнадцатых
const TUNES = {
  lobby: {
    bpm: 94,
    scale: [0, 3, 5, 7, 10],
    chords: [
      [0, 3, 7],
      [-4, 0, 3],
      [-2, 2, 5],
      [-5, -2, 2],
    ],
    kick: 'x.......x.......',
    hat: '....x.......x...',
    bass: 'x.....x...x.....',
    arp: 'x..x..x..x..x.x.',
    wave: 'triangle',
    soft: 1,
  },
  fun: {
    bpm: 118,
    scale: [0, 2, 4, 7, 9],
    chords: [
      [0, 4, 7],
      [-3, 0, 4],
      [5, 9, 12],
      [-5, -1, 2],
    ],
    kick: 'x...x...x...x...',
    hat: '..x...x...x...x.',
    bass: 'x..x..x.x..x..x.',
    arp: 'x.xx.xx.x.xx.x.x',
    wave: 'square',
  },
  scary: {
    bpm: 90,
    scale: [0, 1, 3, 6, 7],
    chords: [
      [0, 3, 6],
      [1, 4, 7],
      [0, 3, 6],
      [-1, 2, 5],
    ],
    kick: 'x..x............',
    hat: '............x...',
    bass: 'x.......x.x.....',
    arp: 'x.....x.....x...',
    wave: 'sawtooth',
    soft: 1,
  },
  tender: {
    bpm: 86,
    scale: [0, 2, 4, 7, 11],
    chords: [
      [0, 4, 11],
      [5, 9, 16],
      [-3, 0, 7],
      [-5, -1, 5],
    ],
    kick: 'x.......x.......',
    hat: '....x.......x...',
    bass: 'x.......x.......',
    arp: 'x.x.x.x.x.x.x.x.',
    wave: 'triangle',
    soft: 1,
  },
  mad: {
    bpm: 140,
    scale: [0, 2, 3, 6, 7, 9, 11],
    chords: [
      [0, 4, 7],
      [1, 5, 8],
      [6, 10, 13],
      [-1, 3, 6],
    ],
    kick: 'x..x..x.x..x..x.',
    hat: 'x.x.x.x.x.x.x.xx',
    bass: 'x.xx..x.x.xx..x.',
    arp: 'xx.x.xx.x.xx.xx.',
    wave: 'square',
  },
  epic: {
    bpm: 106,
    scale: [0, 2, 3, 7, 8],
    chords: [
      [0, 3, 7],
      [-4, 0, 3],
      [3, 7, 10],
      [-2, 2, 5],
    ],
    kick: 'x..x..x.x..x..xx',
    hat: '....x.......x...',
    bass: 'x.x.x.x.x.x.x.x.',
    arp: 'x...x...x...x.x.',
    wave: 'sawtooth',
  },
  mystery: {
    bpm: 88,
    scale: [0, 2, 3, 5, 9],
    chords: [
      [0, 3, 7],
      [5, 9, 12],
      [0, 3, 10],
      [-2, 2, 5],
    ],
    kick: 'x.........x.....',
    hat: '......x.......x.',
    bass: 'x.....x.........',
    arp: 'x..x..x...x..x..',
    wave: 'triangle',
    soft: 1,
  },
};
const VOWELS = {
    а: [730, 1090, 2440],
    я: [690, 1300, 2440],
    о: [500, 850, 2400],
    ё: [480, 1100, 2400],
    у: [310, 760, 2250],
    ю: [310, 1100, 2250],
    э: [530, 1700, 2480],
    е: [480, 1900, 2500],
    и: [290, 2250, 2950],
    ы: [340, 1500, 2400],
  },
  NOISE = { с: 6500, з: 5500, ц: 6000, ш: 2800, щ: 3400, ж: 2400, ч: 3600, ф: 4800, в: 1200, х: 1500, т: 4500, д: 3000, к: 2000, г: 1400, п: 900, б: 600 };

export function createSound(Pult) {
  const audio = Pult.audio,
    ctx = audio.context,
    music = ctx.createGain();
  music.gain.value = 0;
  music.connect(audio.music);
  // Всё идёт через ограничитель: восемь игроков жмут разом, а динамик не хрипит
  const out = ctx.createGain(),
    limit = ctx.createDynamicsCompressor();
  out.gain.value = 2;
  limit.threshold.value = -9;
  limit.ratio.value = 12;
  limit.attack.value = 0.002;
  limit.release.value = 0.12;
  out.connect(limit).connect(audio.sounds);
  const len = ctx.sampleRate,
    noise = ctx.createBuffer(1, len, ctx.sampleRate),
    data = noise.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  // Общее эхо, чтобы зал казался большим
  const echo = ctx.createDelay(1),
    back = ctx.createGain(),
    tone = ctx.createBiquadFilter();
  echo.delayTime.value = 0.23;
  back.gain.value = 0.32;
  tone.type = 'lowpass';
  tone.frequency.value = 2600;
  echo.connect(tone).connect(back).connect(echo);
  const wet = ctx.createGain();
  wet.gain.value = 0.3;
  echo.connect(wet).connect(out);
  const wetMusic = ctx.createGain();
  wetMusic.gain.value = 0.22;
  echo.connect(wetMusic);
  const env = (t, peak, len, attack = 0.004) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    return g;
  };
  function note(freq, t, len, peak, { type = 'triangle', to = out, slide = 0, cut = 0, wet: far = 0 } = {}) {
    const o = ctx.createOscillator(),
      g = env(t, peak, len);
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + len);
    if (cut) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(cut, t);
      f.frequency.exponentialRampToValueAtTime(Math.max(120, cut * 0.3), t + len);
      o.connect(f).connect(g);
    } else o.connect(g);
    g.connect(to);
    if (far) {
      const w = ctx.createGain();
      w.gain.value = far;
      g.connect(w).connect(echo);
    }
    o.start(t);
    o.stop(t + len + 0.03);
  }
  function hiss(t, len, peak, freq, { q = 1, type = 'bandpass', to = out, slide = 1 } = {}) {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = env(t, peak, len, 0.002);
    s.buffer = noise;
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (slide !== 1) f.frequency.exponentialRampToValueAtTime(freq * slide, t + len);
    f.Q.value = q;
    s.connect(f).connect(g).connect(to);
    s.start(t, Math.random() * 0.8, len + 0.03);
  }
  let tune = TUNES.lobby,
    level = 0,
    want = 0,
    step = 0,
    next = 0,
    singing = 0,
    last = new Map();
  const at = n => {
    const s = tune.scale,
      i = ((n % s.length) + s.length) % s.length;
    return s[i] + 12 * Math.floor(n / s.length);
  };

  /* ---------- эффекты ---------- */
  const S = {
    type: (t, n) => note(hz(24 + at(n * 2 + Math.floor(Math.random() * 3))), t, 0.06, 0.06),
    catch: (t, n) => {
      note(hz(12 + at(n)), t, 0.16, 0.1, { far: 0.5 });
      note(hz(24 + at(n)), t + 0.05, 0.2, 0.07);
    },
    sent: (t, n) => [0, 2, 4].forEach((k, i) => note(hz(12 + at(k + n)), t + i * 0.06, 0.22, 0.1, { wet: 0.4 })),
    knock: (t, n) => {
      note(hz(-6 + at(n)), t, 0.12, 0.3, { type: 'sine', slide: 0.6 });
      hiss(t, 0.04, 0.1, 1200 + n * 150);
    },
    page: t => hiss(t, 0.22, 0.3, 1800, { slide: 2.6 }),
    lift: (t, n) => {
      note(hz(at(n + 2)), t, 0.35, 0.13, { slide: 2, wet: 0.4 });
      hiss(t, 0.4, 0.1, 900, { slide: 4 });
    },
    title: t => {
      hiss(t, 1.1, 0.16, 500, { slide: 9 });
      [0, 2, 4, 5, 7].forEach((k, i) => note(hz(at(k)), t + 0.1 + i * 0.09, 1.1, 0.11, { type: 'sawtooth', cut: 2600, wet: 0.5 }));
      note(hz(-24), t, 1, 0.5, { type: 'sine', slide: 0.5 });
    },
    card: t => {
      hiss(t, 0.3, 0.1, 700, { slide: 5 });
      note(hz(at(0)), t + 0.08, 0.5, 0.12, { type: 'sawtooth', cut: 1800, wet: 0.4 });
      note(hz(at(3)), t + 0.16, 0.5, 0.1, { type: 'sawtooth', cut: 1800, wet: 0.4 });
    },
    steady: t => note(hz(at(4)), t, 0.35, 0.2, { type: 'square', cut: 1500 }),
    go: t => {
      note(hz(12 + at(0)), t, 0.45, 0.14, { type: 'square', cut: 2600, wet: 0.4 });
      note(hz(12 + at(2)), t, 0.45, 0.1, { type: 'square', cut: 2600 });
    },
    tick: t => note(hz(24), t, 0.07, 0.2, { type: 'square', cut: 3000 }),
    step: (t, n, v) => {
      note(hz(-12 + at(v) + (n % 2 ? 5 : 0)), t, 0.08, 0.26, { type: 'triangle', slide: 0.7 });
    },
    trip: t => {
      note(180, t, 0.22, 0.26, { type: 'sawtooth', slide: 0.45, cut: 900 });
    },
    kick: t => {
      note(150, t, 0.28, 0.5, { type: 'sine', slide: 0.3 });
      hiss(t, 0.14, 0.2, 900);
    },
    finish: (t, n) => [0, 2, 4, 7].forEach((k, i) => note(hz(12 + at(k) - n), t + i * 0.07, 0.4, 0.11, { type: 'square', cut: 3200, wet: 0.4 })),
    sign: t => note(hz(12 + at(2)), t, 0.12, 0.2, { type: 'square', cut: 2400 }),
    took: (t, n) => {
      note(hz(12 + at(2 + n)), t, 0.12, 0.13);
      note(hz(24 + at(n)), t + 0.06, 0.26, 0.1, { wet: 0.4 });
    },
    wrong: t => {
      note(hz(-8), t, 0.3, 0.16, { type: 'sawtooth', cut: 900 });
      note(hz(-9), t + 0.02, 0.32, 0.14, { type: 'sawtooth', cut: 900 });
    },
    right: t => [0, 2, 4, 5].forEach((k, i) => note(hz(12 + at(k)), t + i * 0.055, 0.3, 0.1, { wet: 0.4 })),
    jump: (t, n) => note(hz(at(n)), t, 0.18, 0.26, { slide: 1.8 }),
    wave: t => hiss(t, 0.3, 0.45, 700, { slide: 0.4 }),
    got: (t, n) => note(hz(24 + at(n)), t, 0.15, 0.24, { wet: 0.3 }),
    gold: t => [0, 2, 4, 6].forEach((k, i) => note(hz(24 + at(k)), t + i * 0.045, 0.3, 0.08, { wet: 0.5 })),
    drop: t => {
      note(900, t, 0.07, 0.12, { type: 'sine', slide: 1.7 });
    },
    bump: t => note(120, t, 0.12, 0.32, { type: 'sine', slide: 0.6 }),
    pen: (t, n) => hiss(t, 0.08, 0.3, 3000 + n * 200, { q: 4 }),
    wipe: t => hiss(t, 0.25, 0.36, 2400, { slide: 0.35 }),
    count: (t, n) => note(hz(12 + at(n)), t, 0.07, 0.15, { type: 'square', cut: 3000 }),
    score: t => {
      hiss(t, 0.5, 0.08, 600, { slide: 4 });
      note(hz(at(0) - 12), t, 0.8, 0.2, { type: 'sawtooth', cut: 700 });
    },
    beat: t => {
      hiss(t, 0.05, 0.3, 7000, { type: 'highpass' });
    },
    hum: (t, n) => note(hz(-12 + at(n)), t, 0.16, 0.2, { type: 'sawtooth', cut: 600 }),
    hold: (t, n) => note(hz(at(n)), t, 0.3, 0.15, { slide: 1.3 }),
    boom: t => {
      note(110, t, 0.7, 0.75, { type: 'sine', slide: 0.22 });
      hiss(t, 0.55, 0.34, 420, { type: 'lowpass' });
      hiss(t, 0.2, 0.2, 2600);
    },
    strike: (t, n) => {
      note(hz(at(n)), t, 0.1, 0.2, { type: 'square', cut: 2200, slide: 1.4 });
      hiss(t + 0.44, 0.08, 0.22, 1300);
    },
    hard: (t, n) => {
      S.strike(t, n);
      note(90, t + 0.44, 0.3, 0.35, { type: 'sine', slide: 0.4 });
    },
    inhale: t => hiss(t, 0.75, 0.8, 260, { slide: 6, q: 2 }),
    freeze: t => [12, 19, 24, 31].forEach((k, i) => note(hz(k), t + i * 0.03, 0.9, 0.06, { wet: 0.6 })),
    zap: t => {
      note(1400, t, 0.22, 0.15, { type: 'sawtooth', slide: 0.12, cut: 5000 });
      hiss(t, 0.18, 0.14, 3600);
    },
    left: t => note(hz(at(4)), t, 0.5, 0.1, { slide: 0.4 }),
    land: (t, n) => {
      note(hz(-12 + at(n)), t, 0.3, 0.4, { type: 'sine', slide: 0.5 });
      hiss(t, 0.1, 0.14, 900);
    },
    strain: (t, n) => note(hz(-5 + n), t, 0.09, 0.13, { type: 'sawtooth', cut: 1500 }),
    cheer: t => {
      for (const [f, p] of [
        [900, 0.16],
        [1700, 0.12],
        [2900, 0.06],
      ])
        hiss(t, 1.7, p, f, { q: 0.7, slide: 1.35 });
      [0, 4, 7, 12].forEach((k, i) => note(hz(12 + k), t + 0.1 + i * 0.1, 0.7, 0.07, { type: 'square', cut: 3000, wet: 0.5 }));
    },
  };
  const QUIET = { type: 0.05, step: 0.028, pen: 0.09, hum: 0.05, strike: 0.04, drop: 0.08, got: 0.03, jump: 0.02, beat: 0.05 };

  const sound = {
    sfx(name, { n = 0, voice = 0 } = {}) {
      const t = ctx.currentTime + 0.005,
        gap = QUIET[name] ?? 0.04;
      if (t - (last.get(name) ?? -1) < gap) return;
      last.set(name, t);
      S[name]?.(t, n, voice);
    },
    // Микрофон поёт слово: у каждого слога свой тон, у гласной свой цвет
    sing(text, { n = 0, voice = null, slow = false, one = false, quiet = false, note: single = false, end = false } = {}) {
      if (singing > 7) return;
      const parts = single
          ? [String(text)]
          : String(text)
              .split(/\s+/)
              .flatMap(w => syllables(w))
              .slice(0, slow ? 12 : 6),
        long = single ? (end ? 0.34 : 0.27) : slow ? 0.24 : 0.17;
      let t = ctx.currentTime + 0.01;
      parts.forEach((p, i) => {
        const low = p.toLowerCase(),
          v = [...low].find(c => VOWELS[c]) ?? 'а',
          first = low[0],
          f0 = hz((voice === null ? -5 : voice % 2 ? 7 : 0) + at(n + (single ? 0 : [0, 2, 1, 4, 3, 5][i % 6]))),
          peak = quiet ? 0.3 : 0.48,
          last_ = i === parts.length - 1,
          dur = long * (last_ && !single ? 1.7 : 1);
        if (NOISE[first]) hiss(t, 0.06, peak * 0.5, NOISE[first], { q: 1.4 });
        const start = t + (NOISE[first] ? 0.035 : 0),
          g = env(start, peak, dur, 0.025),
          o = ctx.createOscillator(),
          o2 = ctx.createOscillator();
        o.type = 'sawtooth';
        o2.type = 'square';
        o.frequency.setValueAtTime(f0 * 0.94, start);
        o.frequency.exponentialRampToValueAtTime(f0, start + 0.05);
        o2.frequency.setValueAtTime(f0 * 1.005, start);
        if (last_) {
          const wob = ctx.createOscillator(),
            depth = ctx.createGain();
          wob.frequency.value = 6.5;
          depth.gain.value = f0 * 0.02;
          wob.connect(depth).connect(o.frequency);
          wob.start(start);
          wob.stop(start + dur);
        }
        const mix = ctx.createGain();
        mix.gain.value = 0.5;
        o.connect(mix);
        o2.connect(mix);
        VOWELS[v].forEach((f, k) => {
          const b = ctx.createBiquadFilter(),
            a = ctx.createGain();
          b.type = 'bandpass';
          b.frequency.value = f;
          b.Q.value = 7 + k * 2;
          a.gain.value = [1.5, 1, 0.5][k];
          mix.connect(b).connect(a).connect(g);
        });
        g.connect(out);
        const far = ctx.createGain();
        far.gain.value = 0.35;
        g.connect(far).connect(echo);
        o.start(start);
        o2.start(start);
        o.stop(start + dur + 0.05);
        o2.stop(start + dur + 0.05);
        singing++;
        o.onended = () => {
          singing--;
        };
        t += long;
      });
    },
    // Сменить музыку. power: насколько она бодрая
    tune(name, power = 0.8) {
      const to = TUNES[name] ?? TUNES.fun;
      if (to !== tune) {
        tune = to;
        step = 0;
      }
      level = power;
      want = 0.95;
    },
    update(dt, game) {
      music.gain.setTargetAtTime(game?.over ? 0 : want, ctx.currentTime, 0.4);
      if (!want) return;
      const now = ctx.currentTime,
        bar = 60 / tune.bpm / 4;
      if (next < now - 0.3) next = now + 0.05;
      while (next < now + 0.14) {
        const i = step % 16,
          chord = tune.chords[Math.floor(step / 16) % tune.chords.length],
          t = next,
          on = k => tune[k][i] === 'x',
          soft = tune.soft ? 0.7 : 1;
        if (level > 0.7 && on('kick')) note(125, t, 0.2, 0.42 * soft, { type: 'sine', slide: 0.34, to: music });
        if (level > 0.55 && on('hat')) hiss(t, 0.045, 0.07 * soft, 8000, { type: 'highpass', to: music });
        if (level > 1 && (i === 4 || i === 12)) hiss(t, 0.13, 0.13 * soft, 1700, { to: music });
        if (on('bass')) note(hz(chord[0] - 24), t, bar * 2.4, 0.2, { type: tune.soft ? 'triangle' : 'sawtooth', cut: 520, to: music });
        if (on('arp'))
          note(hz(12 + chord[((step * 5) >> 1) % chord.length] + (step % 7 === 3 ? 12 : 0)), t, bar * 2, 0.05 * (level > 0.7 ? 1 : 0.75), {
            type: tune.wave,
            cut: 2300,
            to: music,
          });
        if (i === 0) for (const c of chord) note(hz(c), t, bar * 15, 0.035, { type: 'sawtooth', cut: 760, to: music });
        step++;
        next += bar;
      }
    },
  };
  return sound;
}
