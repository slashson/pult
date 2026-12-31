import { FATE, falls } from './fate.js';
// Короткие звуки без файлов: каждый в один-два тона
const SOUND = { jump: [[300, 520, .09, 'triangle', .2]], second: [[420, 760, .1, 'triangle', .2]], slam: [[500, 120, .12, 'sawtooth', .08]], thud: [[130, 45, .18, 'square', .18]], land: [[140, 90, .05, 'triangle', .12]], bounce: [[180, 420, .16, 'sine', .3]] };
// Стук предметов: [высота, во сколько раз падает, секунды, тон, громкость]
const KNOCK = { glass: false, mylo: false, /* стекло и кусок мыла звучат в zvuk.js */ domino: [1150, .6, .035, 'triangle', .2], card: [210, .5, .07, 'triangle', .16], crate: [260, .45, .08, 'triangle', .28], iron: [150, .6, .22, 'square', .1], brick: [430, .5, .05, 'triangle', .16], wood: [230, .5, .09, 'triangle', .26], barrel: [320, .7, .16, 'square', .06], pin: [820, .6, .06, 'triangle', .22], bowl: [170, .6, .1, 'triangle', .26], football: [240, .5, .07, 'sine', .3], beach: [330, .6, .07, 'sine', .2], giant: [110, .6, .16, 'sine', .34], plank: [190, .5, .1, 'triangle', .26], plate: [520, 1.6, .22, 'sine', .22] };
// Экран пополам: звук деда слышнее с его половины, другая колонка тише в два с половиной раза. side: -1 левая половина, 1 правая, 0 весь экран, поровну
const halves = {}; function half(side = 0) {
  const { context, sounds } = Pult.audio, k = Math.round(side * 4) / 4; if (!k) return sounds; if (halves[k]) return halves[k];
  const into = halves[k] = new GainNode(context, { channelCount: 2, channelCountMode: 'explicit' }), apart = new ChannelSplitterNode(context, { numberOfOutputs: 2 }), back = new ChannelMergerNode(context, { numberOfInputs: 2 }); into.connect(apart); back.connect(sounds);
  for (const c of [0, 1]) { const g = new GainNode(context, { gain: 1 - .59 * Math.max(0, c ? -k : k) }); apart.connect(g, c).connect(back, 0, c); } return into;
}
function shot(buffer, volume, rate, side, wait = 0) { const { context } = Pult.audio, source = new AudioBufferSourceNode(context, { buffer, playbackRate: rate }), g = new GainNode(context, { gain: volume }); source.connect(g).connect(half(side)); source.start(context.currentTime + wait); return { stop(fade = .05) { g.gain.setTargetAtTime(0, context.currentTime, fade / 3); source.stop(context.currentTime + fade); } }; }
function tone(from, to, time, type, volume, side) { const { context } = Pult.audio, t = context.currentTime, o = new OscillatorNode(context, { type, frequency: from }), g = new GainNode(context, { gain: volume }); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.001, t + time); o.connect(g).connect(half(side)); o.start(t); o.stop(t + time); }
// Три звука от vova: рассыпался, касание и возродился. Картинка в soul.js идёт по первому и последнему, секунда в секунду
const CRY = { die: ['death.wav', FATE.skip], tap: ['tap.wav', 0], rise: ['revive.wav', 0] }, cries = {}; // с какой секунды играть
export const loadCries = () => Promise.all(Object.entries(CRY).map(async ([name, [file, skip]]) => { cries[name] = await Pult.audio.load(file).then(b => cut(b, skip)).catch(e => { console.error('нет звука:', e); return null; }); })).then(() => { if (cries.tap) cries.untap = backwards(cries.tap); });
// Звук без первых skip секунд. Начало за шесть тысячных набирает громкость, иначе щёлкнет
function cut(b, skip) { if (!skip) return b; const from = Math.round(skip * b.sampleRate), soft = Math.round(.006 * b.sampleRate), out = new AudioBuffer({ length: b.length - from, sampleRate: b.sampleRate, numberOfChannels: b.numberOfChannels }); for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c).slice(from); for (let i = 0; i < soft; i++) d[i] *= i / soft; out.copyToChannel(d, c); } return out; }
// Тот же звук задом наперёд, без тишины в конце файла
function backwards(b) { const all = Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)); let n = b.length; while (n > 1 && all.every(d => Math.abs(d[n - 1]) < .002)) n--; const out = new AudioBuffer({ length: n, sampleRate: b.sampleRate, numberOfChannels: all.length }); all.forEach((d, c) => out.copyToChannel(d.slice(0, n).reverse(), c)); return out; }
// at: когда начался. Часы звука точнее кадров: по ним картинка догоняет, если кадр завис
// Погибли оба в один миг: второй вскрик на сотую позже, иначе одинаковые звуки складываются в хрип
let cried = -1;
export function cry(name, volume, side) { if (!cries[name]) return null; const { context } = Pult.audio, t = context.currentTime, wait = Math.abs(t - cried) < .01 ? .017 : 0, { stop } = shot(cries[name], volume, 1, side, wait); cried = t; return { at: t + wait - CRY[name][1], stop, get time() { return context.state === 'running' ? context.currentTime - this.at : 0; } }; }
// Насколько колонки отстают от экрана. У наушников по Bluetooth это много, больше восьмой секунды картинку не держим
export const lag = () => Math.max(0, Math.min(.12, (Pult.audio.context.outputLatency || 0) - .012));
// Касание, пока собирается. n: сколько букв горит. Первая звучит как в файле, каждая следующая на целый тон выше (в октаве шесть тонов). Буквы осыпались: и звук снова ниже
const pitch = n => 2 ** ((Math.min(FATE.taps, Math.max(1, n)) - 1) / 6);
export const tick = (n, side) => { if (cries.tap) shot(cries.tap, .6, pitch(n), side); };
// Замешкался: собранное сыплется. На каждую букву её же касание задом наперёд, лесенкой вниз, а под ним шорох песка. Раз в кадр. men: чем заняты погибшие игроки (o.dead или null), sides: чья какая половина экрана
const undo = []; export function crumble(men, sides = []) {
  men.forEach((d, i) => { const n = falls(d) ? Math.ceil(d.taps) : 0, was = undo[i]; if (n === (was?.n ?? 0)) return; if (!n && d?.taps !== 0) was.stop(); undo[i] = n ? { n, stop: untap(n, (d.taps - n + 1) / FATE.slide, sides[i]) } : null; }); // снова тапнул: обрывается. Осыпалось всё: последняя доиграет сама
  for (const side of new Set([0, ...sides, ...dust.keys()])) sand(men.some((d, i) => falls(d) && (sides[i] ?? 0) === side) ? 1 : 0, side);
}
// left: через сколько секунд буква исчезнет. Громкий конец попадает ровно в этот миг
function untap(n, left, side) {
  if (!cries.untap || left * FATE.slide < .6) return () => {}; // буква горела не вся: хватит и шороха
  const { context } = Pult.audio, rate = pitch(n), early = left - cries.untap.duration / rate, s = new AudioBufferSourceNode(context, { buffer: cries.untap, playbackRate: rate }), g = new GainNode(context, { gain: .6 }); s.connect(g).connect(half(side)); s.start(context.currentTime + Math.max(0, early), Math.max(0, -early) * rate);
  return () => { g.gain.setTargetAtTime(0, context.currentTime, .006); s.stop(context.currentTime + .03); };
}
let hiss = null; const dust = new Map(); // шум один, а громкость у каждой половины своя
function sand(loud, side) {
  const { context } = Pult.audio; if (!hiss) { if (!loud) return; const n = context.sampleRate, buffer = new AudioBuffer({ length: n, sampleRate: n }), d = buffer.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (Math.random() < .3 ? 1 : .25); const source = new AudioBufferSourceNode(context, { buffer, loop: true }), filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 4200, Q: .7 }); source.connect(filter); source.start(); hiss = filter; }
  if (!dust.has(side)) { if (!loud) return; const gain = new GainNode(context, { gain: 0 }); hiss.connect(gain).connect(half(side)); dust.set(side, { gain, was: 0 }); }
  const on = dust.get(side); if (loud === on.was) return; on.was = loud; on.gain.gain.setTargetAtTime(loud * .2, context.currentTime, loud ? .03 : .06);
}
export const play = (name, side) => { for (const s of SOUND[name] ?? []) tone(...s, side); };

// Не чаще двадцати раз в секунду, самые сильные и близкие. Большое стучит ниже. split: экран пополам, men слева направо, и стучит с той половины, чей дед ближе. Рядом с обоими: посередине
let last = 0;
export function knock(list, men, now, split) {
  if (!list.length || now - last < .05) return; const near = k => Math.min(...men.map(o => Math.hypot(k.x - o.x, k.z - o.z))), loud = list.map(k => [k, Math.min(1, k.power / 9) / (1 + near(k) / 9)]).sort((a, b) => b[1] - a[1]).slice(0, 2);
  for (const [k, v] of loud) { const s = KNOCK[k.look] ?? KNOCK.crate; if (!s || v < .05) continue; last = now; const deep = k.look === 'domino' ? Math.max(.12, (20 / k.mass) ** .55) : 1, pitch = s[0] * deep * (.92 + Math.random() * .16); tone(pitch, pitch * s[1], s[2] / Math.sqrt(deep), s[3], s[4] * v * (deep < 1 ? 1.6 : 1), split ? lean(k, men) : 0); }
}

const lean = (k, men) => { const [a, b] = men.map(o => Math.hypot(k.x - o.x, k.z - o.z)); return Math.max(-1, Math.min(1, 1.5 * (a - b) / (a + b + .5))); };

// Ящик скребёт по полу: один тихий шорох на всех, а на двоих у каждой половины экрана свой. Тяжёлое ниже и громче
const scrapes = new Map();
export function drag(heroes, men, sides = []) { for (const side of new Set([0, ...sides, ...scrapes.keys()])) scrape(heroes.filter((o, i) => (sides[i] ?? 0) === side), men, side); }
function scrape(heroes, men, side) {
  let loud = 0, deep = 0; for (const o of heroes) { const g = o.grip; if (!g || g.t.shape !== 'box' || g.speed < .2) continue; const v = Math.min(1, .6 + g.speed / 8) * Math.min(1.6, .15 + g.t.mass / 190) / (1 + Math.min(...men.map(m => Math.hypot(m.x - o.x, m.z - o.z))) / 9); if (v > loud) { loud = v; deep = Math.min(1, g.t.mass / 400); } }
  let on = scrapes.get(side); if (!on) { if (!loud) return; const { context } = Pult.audio, n = context.sampleRate * 2, buffer = new AudioBuffer({ length: n, sampleRate: context.sampleRate }), d = buffer.getChannelData(0); let slow = 0; for (let i = 0; i < n; i++) { slow += (Math.random() * 2 - 1 - slow) * .35; d[i] = slow * (.6 + .4 * Math.sin(i / n * 6.2832 * 23)); } for (let i = 0; i < 2000; i++) d[i] = d[i] * i / 2000 + d[n - 2000 + i] * (1 - i / 2000); const source = new AudioBufferSourceNode(context, { buffer, loop: true, loopEnd: (n - 2000) / context.sampleRate }), filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: 300, Q: .7 }), gain = new GainNode(context, { gain: 0 }); source.connect(filter).connect(gain).connect(half(side)); source.start(); scrapes.set(side, on = { context, filter, gain, was: 0 }); }
  if (!loud && !on.was) return; on.was = loud; const t = on.context.currentTime; on.gain.gain.setTargetAtTime(loud * .22, t, .05); if (loud) on.filter.frequency.setTargetAtTime(520 - 270 * deep, t, .08);
}
