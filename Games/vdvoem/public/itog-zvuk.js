// Звуки итога комнаты (itog-vid.js), общие для двери «Зала» и банки «Погреба». svet: разгорается свет, itog: колокол и бубенцы, shtamp: печать «новый рекорд», dalshe: свет погас.
// Здесь же то, из чего такие звуки собирают (thud, clang, bell, level, hump, bubble, noise), и makeGolos: посчитать заранее, сыграть с нужной стороны, заглушить на паузе. Записей нет, всё считается до открытия игры
import { take } from './zapas.js';
export const LOUD = { svet: .34, itog: .5, shtamp: .6, dalshe: .3 };
const { sin, cos, exp, min, max, abs, floor, hypot, random, PI } = Math; export const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), about = k => 1 + (random() * 2 - 1) * k, hump = (u, a, b) => clamp(u / a) * clamp((1 - u) / b);

export function thud(d, rate, at, { hz, last, loud }) { const from = floor(at * rate), n = min(d.length - from, floor(last * 6 * rate)); let v = 0; for (let i = 0; i < n; i++) { const t = i / rate; v += ((random() * 2 - 1) - v) * .22; d[from + i] += loud * min(1, t / .001) * (sin(2 * PI * hz * t * (1 - min(.3, t * 1.6))) * exp(-t / last) + v * 1.6 * exp(-t / .008)); } }
export function clang(d, rate, at, loud, tones) { const from = floor(at * rate), n = d.length - from; for (const [hz, fade, q] of tones) { const w = 2 * PI * hz / rate, e = exp(-1 / (fade * rate)); let g = loud * q; const p = random() * .4; for (let i = 0; i < n; i++) { d[from + i] += g * sin(p + w * i) * min(1, i / 30); g *= e; } } }
// Колокол: гудит нижним тоном, верхние гаснут раньше
export const bell = (d, rate, at, hz, loud, long = 1) => clang(d, rate, at, loud, [[.5, 2.4, .5], [1, 1.7, 1], [1.19, 1.1, .55], [1.5, .8, .32], [2, .75, .5], [2.52, .4, .26], [2.98, .32, .2], [4.1, .18, .16], [5.4, .1, .1]].map(([k, fade, q]) => [hz * k, fade * long, q]));
// Пузырь лопнул: короткая нота ползёт вверх. Не влез в конец: продолжается с начала, поэтому запись можно крутить по кругу
export function bubble(d, rate, at, { hz, last, loud }) { const from = floor(at * rate), n = floor(last * 5 * rate); let a = 0; for (let i = 0; i < n; i++) { const t = i / rate; a += 2 * PI * hz * (1 + 1.1 * t / last) / rate; d[(from + i) % d.length] += loud * sin(a) * min(1, t / .002) * exp(-t / last); } }
// Полоса шума: hz и loud меняются по ходу, band: чем меньше, тем уже
export function noise(d, rate, { from = 0, last, hz, loud, band = .8 }) { const at = floor(from * rate), n = min(d.length - at, floor(last * rate)); let lo = 0, mid = 0; for (let i = 0; i < n; i++) { const u = i / n, f = min(1, 2 * sin(PI * min(.2, hz(u) / rate))); lo += f * mid; mid += f * (random() * 2 - 1 - lo - band * mid); d[at + i] += mid * loud(u); } }
export const level = (d, loop = false) => { let top = 0; for (const v of d) top = max(top, abs(v)); const n = floor(d.length * .03); for (let i = 0; i < d.length; i++) d[i] *= (loop ? 1 : min(1, (d.length - i) / n)) / (top || 1); return d; };
export const made = (rate, secs, f, loop) => { const d = new Float32Array(floor(secs * rate)); f(d); return level(d, loop); };

const ready = new Map(); export function voices(rate) { // считаются один раз на всю игру
  if (!ready.has(rate)) { const make = (secs, f) => made(rate, secs, f); ready.set(rate, {
    // Свет: мажор поднимается из тишины, в нём воздух
    svet: make(5.4, d => { const n = d.length, notes = [[146.8, .9], [220, .8], [293.7, .7], [370, .55], [440, .5], [587.3, .34], [659.3, .26], [880, .16]]; for (const [j, [hz, q]] of notes.entries()) for (const s of [-1, 1]) { const w = 2 * PI * hz * (1 + s * .0016 * (1 + j * .3)) / rate, late = j * .16, p = random() * 6; for (let i = 0; i < n; i++) { const t = i / rate, u = clamp((t - late) / 2.6); d[i] += q * u * u * (3 - 2 * u) * exp(-max(0, t - 3.3) / .8) * (sin(p + w * i) + .22 * sin(p + 2 * w * i)) * (.86 + .14 * sin(t * (2 + j * .7) + j)); } } let lo = 0, mid = 0; for (let i = 0; i < n; i++) { const t = i / rate, u = clamp(t / 3), f = min(1, 2 * sin(PI * (1800 + 2600 * u) / rate)); lo += f * mid; mid += f * (random() * 2 - 1 - lo - .7 * mid); d[i] += mid * .5 * u * u * exp(-max(0, t - 3.2) / .5); } }),
    itog: make(4.2, d => { bell(d, rate, 0, 146.8, 1); bell(d, rate, .02, 73.4, .5, 1.2); for (const [i, hz] of [587.3, 740, 880, 1174.7].entries()) bell(d, rate, .36 + i * .13, hz, .24, .5); }),
    shtamp: make(.5, d => { thud(d, rate, 0, { hz: 105, last: .05, loud: 1.2 }); thud(d, rate, .012, { hz: 260, last: .018, loud: .6 }); }),
    dalshe: make(.8, d => { let lo = 0, mid = 0; for (let i = 0; i < d.length; i++) { const u = i / d.length, f = min(1, 2 * sin(PI * (2600 * (1 - u) ** 2 + 260) / rate)); lo += f * mid; mid += f * (random() * 2 - 1 - lo - .8 * mid); d[i] += mid * hump(u, .12, .8); } }),
  }); } return ready.get(rate);
}

// build(rate): свои голоса, loud: громкости, mid: откуда звучит
export function makeGolos(loud, build, mid, { full = 8, per = 14 } = {}) {
  let bank = null; const RATE = 24000, all = { ...LOUD, ...loud }, playing = new Set(), loops = new Map(), HERE = { near: 1, side: 0 }, audio = () => globalThis.Pult?.audio, live = () => audio()?.context?.state === 'running';
  function bake() { if (bank || typeof AudioBuffer === 'undefined') return; bank = Object.fromEntries(Object.entries({ ...take('общие', 'itog-zvuk.js', () => voices(RATE)), ...build(RATE) }).map(([k, d]) => { const b = new AudioBuffer({ length: d.length, sampleRate: RATE }); b.getChannelData(0).set(d); return [k, b]; })); }
  // Где это от того, кто слышит ближе всех. yaw: куда смотрит камера, null: экран пополам, стороны не различить
  function spot(men, yaw) { let far = Infinity, side = 0; for (const m of men) { const x = mid.x - m.x, z = mid.z - m.z, d = hypot(x, mid.y - m.y, z); if (d < far) { far = d; side = yaw === null ? 0 : clamp((x * cos(yaw) - z * sin(yaw)) / 16, -.6, .6); } } return { near: men.length ? 1 / (1 + max(0, far - full) / per) : 0, side }; }
  function start(name, v, gain, rate, loop) { const { context, sounds } = audio(), s = new AudioBufferSourceNode(context, { buffer: bank[name], playbackRate: rate, loop }), g = new GainNode(context, { gain }), p = new StereoPannerNode(context, { pan: v.side }), q = { s, g, p }; s.connect(g).connect(p).connect(sounds); s.onended = () => { p.disconnect(); playing.delete(q); }; playing.add(q); s.start(0, loop ? random() * bank[name].duration : 0); return q; }
  const one = (name, v = HERE, gain = 1, rate = 1) => { if (bank?.[name] && v.near >= .03) start(name, v, all[name] * gain * v.near, rate, false); };
  // Звучит, пока зовут с gain больше нуля. fast: за сколько секунд доходит до новой громкости
  function loop(name, v, gain, rate = 1, fast = .12) { let q = loops.get(name); const want = gain * v.near * all[name]; if (!q) { if (want < .002 || !bank?.[name]) return; loops.set(name, q = start(name, v, 0, rate, true)); q.low = 0; } const t = audio().context.currentTime; q.g.gain.setTargetAtTime(want, t, fast); q.s.playbackRate.setTargetAtTime(rate, t, .15); q.p.pan.setTargetAtTime(v.side, t, .1); q.low = want < .002 ? q.low + 1 : 0; if (q.low > 90) { q.s.stop(); loops.delete(name); } }
  function quiet() { if (!audio()) return; const { context } = audio(); for (const { s, g } of playing) { g.gain.cancelScheduledValues(0); g.gain.setTargetAtTime(0, context.currentTime, .05); s.stop(context.currentTime + .3); } playing.clear(); loops.clear(); }
  return { bake, one, loop, spot, quiet, live, get ready() { return !!bank; } };
}
