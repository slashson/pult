// Звуки меню. Файлов нет: короткие тоны собираются на месте.
let ctx = null, out = null, volume = .8, lastFocus = 0;

export function soundContext() {
  if (!ctx) { ctx = new AudioContext({ latencyHint: 'interactive' }); out = new GainNode(ctx, { gain: volume * .5 }); out.connect(ctx.destination); }
  return ctx;
}
export const soundLocked = () => soundContext().state !== 'running';
export const unlockSound = () => soundContext().resume().catch(() => {});
export function setVolume(v) { volume = v; if (out) out.gain.setTargetAtTime(v * .5, ctx.currentTime, .02); }

function tone(freq, at, len, gain, { type = 'sine', to = freq } = {}) {
  const t = ctx.currentTime + at, osc = new OscillatorNode(ctx, { type, frequency: freq }), g = new GainNode(ctx, { gain: 0 });
  osc.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  osc.connect(g).connect(out); osc.start(t); osc.stop(t + len + .02);
}

const SOUNDS = {
  focus: () => tone(620, 0, .05, .16, { type: 'triangle' }),
  ok: () => { tone(520, 0, .09, .3, { type: 'triangle' }); tone(780, .05, .14, .28, { type: 'triangle' }); },
  back: () => { tone(560, 0, .09, .24, { type: 'triangle' }); tone(390, .05, .14, .22, { type: 'triangle' }); },
  open: () => tone(300, 0, .22, .2, { to: 560 }),
  close: () => tone(520, 0, .18, .18, { to: 280 }),
  edge: () => tone(120, 0, .11, .5, { to: 82 }),
  error: () => { tone(220, 0, .16, .3, { type: 'square', to: 200 }); tone(175, .14, .24, .26, { type: 'square', to: 160 }); },
  join: () => [523, 659, 784].forEach((f, i) => tone(f, i * .07, .22, .26, { type: 'triangle' })),
  lost: () => [440, 330].forEach((f, i) => tone(f, i * .12, .3, .26, { type: 'triangle' })),
  tick: () => tone(660, 0, .12, .34, { type: 'triangle' }),
  go: () => tone(990, 0, .4, .34, { type: 'triangle' }),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .36, .26, { type: 'triangle' })),
};
export function play(name) {
  if (!volume || soundContext().state !== 'running') return;
  if (name === 'focus') { if (ctx.currentTime - lastFocus < .05) return; lastFocus = ctx.currentTime; }
  SOUNDS[name]?.();
}
