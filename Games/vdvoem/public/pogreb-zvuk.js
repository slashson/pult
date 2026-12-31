// Звуки «Погреба»: тихий ветер за окном, звон банок от удара, хрусталик, плеск в стопке. Звон считается сам, плеск берём из общих файлов.
// Всё это фон, громче шагов быть не должно. LOUD: громкости, крутить здесь.
import { SHOT } from './pogreb.js';
import { VOLUME } from './zvuk.js';
export const LOUD = { wind: .30, whistle: .11, jar: .22, gem: .045, splash: 1.1 };
const { sin, cos, exp, hypot, min, max, random, PI } = Math, SPLASH = ['bultyh-1', 'bultyh-2', 'plyuh-1', 'plyuh-2'];
// Стекло звенит несколькими нотами сразу, и каждая чуть двоится. tone: нижняя нота, last: сколько секунд гаснет, мутная банка с сиропом глухая и короткая
export function bell(rate, { tone, last, parts, tap = 0 }) {
  // Синус на каждый отсчёт дорогой, поэтому волна поворачивается умножением: три звона готовы за несколько миллисекунд
  const n = Math.floor(rate * min(2.4, last * 5)), d = new Float32Array(n); parts.forEach(([k, a, q], i) => { const w = 2 * PI * tone * k / rate, w2 = w * (1.0021 + .0007 * i), fade = exp(-1 / (rate * last * q)), C = cos(w), S = sin(w), C2 = cos(w2), S2 = sin(w2); let e = a, y = sin(i), x = cos(i), y2 = sin(i * 2.3), x2 = cos(i * 2.3); for (let t = 0; t < n; t++) { d[t] += e * (.62 * y + .38 * y2); e *= fade; [y, x, y2, x2] = [y * C + x * S, x * C - y * S, y2 * C2 + x2 * S2, x2 * C2 - y2 * S2]; } });
  let v = 0; for (let t = 0; t < min(n, rate * .006); t++) { v += ((random() * 2 - 1) - v) * .55; d[t] += v * tap * (1 - t / (rate * .006)); } let top = 0; for (let t = 0; t < n; t++) { d[t] *= min(1, t / (rate * .0012)) * min(1, (n - t) / (rate * .03)); top = max(top, Math.abs(d[t])); } for (let t = 0; t < n; t++) d[t] /= top; return d;
}
export const BELLS = { full: { tone: 540, last: .15, parts: [[1, 1, 1], [2.31, .5, .7], [3.94, .22, .45], [6.2, .1, .3]], tap: .5 }, empty: { tone: 1480, last: .42, parts: [[1, .8, 1], [2.42, .55, .75], [4.35, .28, .5], [6.7, .12, .3]], tap: .35 }, gem: { tone: 3150, last: .5, parts: [[1, .7, 1], [1.47, .6, .8], [2.09, .35, .6], [2.76, .15, .4]] } };

export function makeSound(place) {
  const jars = place.models.filter(m => m.type === 'jar').map(m => ({ x: m.x, z: m.z, y0: m.y, y1: m.y + m.h, r: m.r, kind: m.juice === 'empty' || m.shot ? 'empty' : 'full', rate: m.shot ? 1.9 : (3.85 / m.r) ** .8 * (1 + .05 * sin(m.x * 5 + m.z * 3)) * (m.juice === 'empty' ? .62 : 1) })), wet = {}; let bells = null, hush = null, air = null, asked = false, time = random() * 99, rang = -9;
  const audio = () => globalThis.Pult?.audio, live = () => audio()?.context?.state === 'running';
  const start = (buffer, volume, rate = 1, wait = 0) => { const { context, sounds } = audio(), s = new AudioBufferSourceNode(context, { buffer, playbackRate: rate }), g = new GainNode(context, { gain: volume }); s.connect(g).connect(sounds); s.onended = () => g.disconnect(); s.start(context.currentTime + wait); };
  // Зовут при загрузке игры, а не при входе на уровень: иначе вход дёрнет кадр
  function load() { if (asked || !audio()?.context) return; asked = true; const { context } = audio(), r = context.sampleRate, put = d => { const b = new AudioBuffer({ length: d.length, sampleRate: r }); b.getChannelData(0).set(d); return b; }; bells = Object.fromEntries(Object.entries(BELLS).map(([k, q]) => [k, put(bell(r, q))])); const n = new Float32Array(r * 5); for (let i = 0; i < n.length; i++) n[i] = random() * 2 - 1; hush = put(n); for (const k of SPLASH) audio().load(new URL(`./zvuki/${k}.mp3`, import.meta.url).href).then(b => { wet[k] = b; }).catch(() => {}); }
  // Ветер: гул в раме и тонкий свист в щели. Дышит сам, у окна слышнее
  function wind(on, dt, near) {
    if (!on && !air || !audio()) return; if (on) load(); if (!live()) return; const { context, sounds } = audio(), t = context.currentTime; time += dt;
    // dull: за стеклом ветер глухой, без этого фильтра слышно шипение
    if (!air) { const out = new GainNode(context, { gain: 0 }), band = (f, Q, dull) => { const s = new AudioBufferSourceNode(context, { buffer: hush, loop: true }), q = new BiquadFilterNode(context, { type: 'bandpass', frequency: f, Q }), soft = new BiquadFilterNode(context, { type: 'lowpass', frequency: dull, Q: .5 }), g = new GainNode(context, { gain: 0 }); s.connect(q).connect(soft).connect(g).connect(out); s.start(t, random() * 4); return { s, q, g }; }; out.connect(sounds); air = { out, low: band(210, .75, 480), thin: band(760, 9, 1600), off: 0 }; }
    const gust = max(0, .5 + .32 * sin(time * .31) + .24 * sin(time * .73 + 1) + .14 * sin(time * 1.9 + 2)), thin = max(0, sin(time * .23 + 2) * .6 + sin(time * .57) * .5) ** 2; air.out.gain.setTargetAtTime(on && dt ? .55 + .45 * near : 0, t, on && dt ? .6 : .12);
    air.low.g.gain.setTargetAtTime(LOUD.wind * (.45 + .75 * gust), t, .4); air.low.q.frequency.setTargetAtTime(185 + 90 * gust, t, .5); air.thin.g.gain.setTargetAtTime(LOUD.whistle * thin, t, .5); air.thin.q.frequency.setTargetAtTime(690 + 190 * gust + 60 * sin(time * .9), t, .4);
    if (on) air.off = 0; else if ((air.off += dt || 1 / 60) > 1.5) { air.low.s.stop(); air.thin.s.stop(); air.out.disconnect(); air = null; }
  }
  // Удар: звон бежит от банки к банке вместе с рябью света (15 клеток в секунду)
  function hit(x, z, k = 1) { if (!bells || !live()) return; const t = audio().context.currentTime; if (t - rang < .12) return; rang = t; for (const j of jars) { const d = max(0, hypot(j.x - x, j.z - z) - j.r), v = LOUD.jar * k * exp(-d / 8.5) * (.8 + .4 * random()); if (v > .004) start(bells[j.kind], v * (j.kind === 'empty' ? .55 : 1), j.rate * (1 + (random() - .5) * .02), d / 15); } }
  // Встал на крышку: звякнула одна эта банка
  function step(x, y, z, k) { if (!bells || !live()) return; const j = jars.find(j => hypot(j.x - x, j.z - z) < j.r && y > j.y0 + 1 && y < j.y1 + .8); if (j) start(bells[j.kind], LOUD.jar * .45 * k * (j.kind === 'empty' ? .6 : 1), j.rate * (1 + (random() - .5) * .03)); }
  const chime = k => { if (bells && live()) for (let i = 0; i < 3; i++) start(bells.gem, LOUD.gem * k * (1 - i * .25), 1 + [0, .19, -.11][i] + random() * .03, i * (.07 + random() * .05)); };
  function splash(k) { const names = SPLASH.filter(n => wet[n]), n = names[Math.floor(random() * names.length)]; if (n && live()) start(wet[n], (VOLUME[n] ?? .35) * LOUD.splash * k, 1.02 + random() * .12); }
  return { load, wind, hit, step, chime, splash, jars };
}
export const inShot = (x, y, z) => hypot(x - SHOT.x, z - SHOT.z) < SHOT.r - .1 && y < SHOT.h && y > SHOT.floor - .4;
