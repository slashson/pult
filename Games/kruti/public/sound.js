// Все звуки синтезируем: файлов нет
const { context: ac, sounds } = Pult.audio;
const noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
{ const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }

function tone(freq, { to = freq, len = .2, vol = .2, type = 'sine', wait = 0 } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + wait;
  o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(sounds); o.start(t); o.stop(t + len + .02);
}
function hiss(from, to, len, vol, wait = 0) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + wait;
  s.buffer = noise; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(f).connect(g).connect(sounds); s.start(t, Math.random() * .5, len + .02);
}

export const sound = {
  hit: v => tone(170 + v * 12, { to: 70, len: .1, vol: Math.min(.45, .06 + v * .05) }),
  door: open => { hiss(open ? 500 : 1500, open ? 1800 : 400, .12, .2); tone(open ? 330 : 280, { to: open ? 500 : 180, len: .12, vol: .13, type: 'triangle' }); },
  gem: () => { tone(880, { len: .15, vol: .2 }); tone(1320, { len: .3, vol: .2, wait: .08 }); },
  reset: () => tone(500, { to: 250, len: .25, vol: .18, type: 'triangle' }),
  help: () => { tone(660, { len: .15, vol: .12 }); tone(880, { len: .25, vol: .12, wait: .12 }); },
  tick: () => tone(1000, { len: .06, vol: .12 }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { len: .35, vol: .2, wait: i * .1, type: 'triangle' })),
  lost: () => [392, 330, 262].forEach((f, i) => tone(f, { len: .4, vol: .2, wait: i * .2, type: 'triangle' })),
};
