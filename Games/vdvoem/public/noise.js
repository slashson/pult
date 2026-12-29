// Короткие звуки без файлов: каждый в один-два тона
const SOUND = { jump: [[300, 520, .09, 'triangle', .2]], second: [[420, 760, .1, 'triangle', .2]], slam: [[500, 120, .12, 'sawtooth', .08]], thud: [[130, 45, .18, 'square', .18]], land: [[140, 90, .05, 'triangle', .12]], bounce: [[180, 420, .16, 'sine', .3]] };
// Стук предметов: [высота, во сколько раз падает, секунды, тон, громкость]
const KNOCK = { domino: [1150, .6, .035, 'triangle', .2], card: [210, .5, .07, 'triangle', .16], crate: [260, .45, .08, 'triangle', .28], iron: [150, .6, .22, 'square', .1], brick: [430, .5, .05, 'triangle', .16], wood: [230, .5, .09, 'triangle', .26], barrel: [320, .7, .16, 'square', .06], pin: [820, .6, .06, 'triangle', .22], bowl: [170, .6, .1, 'triangle', .26], football: [240, .5, .07, 'sine', .3], beach: [330, .6, .07, 'sine', .2], giant: [110, .6, .16, 'sine', .34], plank: [190, .5, .1, 'triangle', .26], plate: [520, 1.6, .22, 'sine', .22] };
function tone(from, to, time, type, volume) { const { context, sounds } = Pult.audio, t = context.currentTime, o = new OscillatorNode(context, { type, frequency: from }), g = new GainNode(context, { gain: volume }); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + time); o.connect(g).connect(sounds); o.start(t); o.stop(t + time); }
export const play = name => { for (const s of SOUND[name] ?? []) tone(...s); };

// Не чаще двадцати раз в секунду, самые сильные и близкие. Большое стучит ниже
let last = 0;
export function knock(list, men, now) {
  if (!list.length || now - last < .05) return; const near = k => Math.min(...men.map(o => Math.hypot(k.x - o.x, k.z - o.z))), loud = list.map(k => [k, Math.min(1, k.power / 9) / (1 + near(k) / 9)]).sort((a, b) => b[1] - a[1]).slice(0, 2);
  for (const [k, v] of loud) { const s = KNOCK[k.look]; if (!s || v < .05) continue; last = now; const deep = k.look === 'domino' ? Math.max(.12, (20 / k.mass) ** .55) : 1, pitch = s[0] * deep * (.92 + Math.random() * .16); tone(pitch, pitch * s[1], s[2] / Math.sqrt(deep), s[3], s[4] * v * (deep < 1 ? 1.6 : 1)); }
}

// Ящик скребёт по полу: один тихий шорох на всех. Тяжёлое ниже и громче
let scrape = null;
export function drag(heroes, men) {
  let loud = 0, deep = 0; for (const o of heroes) { const g = o.grip; if (!g || g.t.shape !== 'box' || g.speed < .2) continue; const v = Math.min(1, .6 + g.speed / 8) * Math.min(1.6, .15 + g.t.mass / 190) / (1 + Math.min(...men.map(m => Math.hypot(m.x - o.x, m.z - o.z))) / 9); if (v > loud) { loud = v; deep = Math.min(1, g.t.mass / 400); } }
  if (!scrape) { if (!loud) return; const { context, sounds } = Pult.audio, n = context.sampleRate * 2, buffer = new AudioBuffer({ length: n, sampleRate: context.sampleRate }), d = buffer.getChannelData(0); let slow = 0; for (let i = 0; i < n; i++) { slow += (Math.random() * 2 - 1 - slow) * .35; d[i] = slow * (.6 + .4 * Math.sin(i / n * 6.2832 * 23)); } for (let i = 0; i < 2000; i++) d[i] = d[i] * i / 2000 + d[n - 2000 + i] * (1 - i / 2000); const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopEnd: (n - 2000) / context.sampleRate }), filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 300, Q: .7 }), gain = new GainNode(context, { gain: 0 }); source.connect(filter).connect(gain).connect(sounds); source.start(); scrape = { context, filter, gain, was: 0 }; }
  if (!loud && !scrape.was) return; scrape.was = loud; const t = scrape.context.currentTime; scrape.gain.gain.setTargetAtTime(loud * .22, t, .05); if (loud) scrape.filter.frequency.setTargetAtTime(520 - 270 * deep, t, .08);
}
