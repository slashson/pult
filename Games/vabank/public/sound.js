// Все звуки синтезируем сами, через микшер «Пульта»
import { TIME } from './rules.js';
import { DROP, LAND, ball } from './wheel.js';
let hiss, loop, song, grit;
function tone(freq, time = .2, { type = 'sine', to = freq, volume = .18, at = 0 } = {}) {
  const { context: c, sounds } = Pult.audio, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, to), t + time);
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(volume, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + time); o.connect(g).connect(sounds); o.start(t); o.stop(t + time);
}
function noise(from, to, time, volume, at = 0) {
  const { context: c, sounds } = Pult.audio; if (!hiss) { hiss = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = c.currentTime + at, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = hiss; s.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.0001, t + time); s.connect(f).connect(g).connect(sounds); s.start(t); s.stop(t + time);
}
const chord = (list, step = .09, more) => list.forEach((f, i) => tone(f, .5, { type: 'triangle', volume: .16, at: i * step, ...more }));

// Тихая петля под доску: бас, щелчки и аккорд
function track(c) {
  const rate = c.sampleRate, beat = 60 / 96, n = Math.round(beat * 16 * rate), out = c.createBuffer(1, n, rate), d = out.getChannelData(0), put = (at, len, fn) => { const from = Math.round(at * beat * rate), m = Math.round(len * rate); for (let i = 0; i < m; i++) d[(from + i) % n] += fn(i / rate) * Math.min(1, (m - i) / (rate * .01), i / (rate * .004)); };
  const roots = [110, 87.31, 130.81, 98], minor = [1, 0, 0, 0];
  roots.forEach((f, bar) => { for (const at of [0, 1.5, 2.5]) put(bar * 4 + at, .5, t => Math.sin(TAU * f / 2 * t) * Math.exp(-t * 5) * .4); for (let s = 0; s < 8; s++) put(bar * 4 + s / 2, .04, () => (Math.random() * 2 - 1) * (s % 2 ? .05 : .02)); for (const k of [1, minor[bar] ? 1.189 : 1.26, 1.498]) put(bar * 4, beat * 4, t => Math.sin(TAU * f * 2 * k * t) * .035 * Math.exp(-t * .6)); });
  return out;
}
const TAU = Math.PI * 2;
// Шарик катится по лаку: секунда шороха без шва. Скоростью и громкостью управляет сам бросок
function rustle(c) {
  const n = c.sampleRate, out = c.createBuffer(1, n, n), d = out.getChannelData(0), raw = Float32Array.from({ length: n }, () => Math.random() * 2 - 1); let low = 0, mid = 0, deep = 0;
  for (let i = -n; i < n; i++) { low += (raw[(i + n) % n] - low) * .3; mid += (low - mid) * .3; deep += (mid - deep) * .05; if (i >= 0) d[i] = (mid - deep) * 1.35 * (1 + .3 * Math.sin(TAU * 31 * i / n) + .2 * Math.sin(TAU * 47 * i / n)); }
  return out;
}

export function sounds(game) {
  const { S } = game; let second = -1, roll, walls = 0, before = 0, quiet = false;
  const click = (volume, pitch = 1) => { tone(2300 * pitch, .045, { type: 'triangle', to: 1500 * pitch, volume }); noise(4200 * pitch, 2200, .03, volume * 1.6); };
  // Колесо «Лудки»: шорох следит за скоростью шарика, а щелчки попадают в те же перегородки, что и на экране
  function wheel() {
    const t = S.phase === 'spin' ? S.total - S.left : -1, c = Pult.audio.context, hush = t >= 0 || S.phase === 'reveal' && !!S.q?.shot?.endsWith('.mp4'); if (quiet !== hush) { quiet = hush; song.volume.setTargetAtTime(quiet ? .14 : .32, c.currentTime, .25); } // пока крутится колесо или идёт видео, музыка тише
    if (t < 0) { roll?.stop(.1); roll = null; return; }
    const b = ball(t), at = c.currentTime; if (!roll) { roll = Pult.audio.play(grit ??= rustle(c), { volume: 0, loop: true }); noise(700, 2600, .3, .2); before = 0; }
    roll.volume.setTargetAtTime((1 - b.fall) * Math.min(1, t / .2) * (.06 + b.speed * .011) * (1 + .4 * Math.cos(b.rel)), at, .025); roll.source.playbackRate.setTargetAtTime(.55 + b.speed * .06, at, .04);
    const past = x => before < x && t >= x; if (past(DROP + .1)) click(.16, .8); if (t > DROP + .45 && b.walls < walls) click(.22, 1 + b.walls * .06); if (past(LAND + .22)) click(.07, .9); if (past(LAND + .5)) click(.035, .85); walls = b.walls; before = t;
  }
  return {
    event(e) {
      const seat = S.seats.findIndex(p => p.id === e.id);
      switch (e.type) {
        case 'host': chord([392, 523, 659]); break;
        case 'board': chord([262, 330, 392, 523, 659], .11); noise(400, 3000, .9, .1); break;
        case 'move': tone(620, .06, { type: 'triangle', to: 720, volume: .12 }); break; case 'edge': tone(170, .08, { type: 'triangle', volume: .12 }); break; case 'edited': tone(880, .07, { volume: .1 }); break;
        case 'open': noise(500, 3200, .45, .25); tone(240, .4, { to: 760, volume: .12 }); if (e.mod) { for (let i = 0; i < 8; i++) tone(180 + i * 14, .07, { type: 'square', volume: .04, at: .35 + i * .11 }); chord([523, 659, 784, 1047, 1319], .06); } break;
        case 'effect': chord([659, 880, 1109], .07); break;
        case 'buzz': tone(330 * 2 ** (seat * 2 / 12), .35, { type: 'sawtooth', volume: .13 }); tone(660 * 2 ** (seat * 2 / 12), .35, { type: 'square', volume: .05 }); break; // у каждого своя нота
        case 'right': chord([523, 659, 784, 1047], .08); noise(900, 1500, 1.1, .12, .1); break;
        case 'wrong': tone(196, .3, { type: 'sawtooth', to: 150, volume: .13 }); tone(147, .5, { type: 'sawtooth', to: 98, volume: .13, at: .22 }); break;
        case 'nobody': tone(330, .3, { type: 'triangle', to: 262 }); break; case 'bet': tone(988, .09); tone(1319, .25, { at: .07 }); break;
        case 'turn': noise(600, 2800, .45, .2); break;
        case 'bang': noise(2400, 90, 1, 1.3); noise(300, 60, .5, 1.2); tone(130, .7, { to: 30, volume: .5 }); for (let i = 0; i < 9; i++) noise(5600 - i * 400, 1900, .05, .22, .16 + i * .075 + Math.random() * .04); break; // удар, а за ним сыплются осколки
        case 'removed': noise(1600, 200, .5, .25); tone(300, .5, { to: 60, volume: .2 }); break; case 'theme': case 'show': chord([440, 554, 659], .1); break;
        case 'luck': if (e.won.length) { chord(e.side === 'zero' ? [523, 659, 784, 1047, 1319, 1568, 2093] : [523, 659, 784, 1047], .08); noise(900, 1500, e.side === 'zero' ? 2.2 : 1.1, .13, .1); } else { tone(330, .3, { type: 'triangle', to: 247 }); tone(247, .5, { type: 'triangle', to: 165, at: .24 }); } break;
        case 'win': chord([392, 523, 659, 784, 1047, 1319], .13, {}); noise(700, 1400, 2.5, .15, .3); break;
      }
    },
    draw(dt) {
      if (!dt) return; song ??= Pult.audio.play(loop ??= track(Pult.audio.context), { volume: .32, loop: true, music: true });
      const timed = ['buzz', 'answer', 'wheel', 'bet', 'write'].includes(S.phase) && !S.edit && !S.q?.full, left = Math.ceil(S.phase === 'answer' ? S.left - TIME.judge : S.left); if (timed && left !== second && left > 0 && left <= 5) tone(left === 1 ? 1200 : 900, .06, { type: 'square', volume: .05 }); second = left; wheel();
    },
  };
}
