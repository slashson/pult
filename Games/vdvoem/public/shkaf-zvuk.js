// Голос шкафа «Зала» (shkaf.js). Всё считается до открытия игры (bake), записей нет.
// klyunul: зуб звякнул о ручку, edet: ящик едет по полозьям, stuk: выехал до упора, внутри всё подпрыгнуло, shchelk: приоткрылся следующий, nazad: задвигается, hlop: закрылся. Громкости в LOUD
import { take } from './zapas.js';
export const LOUD = { klyunul: .4, edet: .56, stuk: .62, shchelk: .3, nazad: .36, hlop: .42 };
const { sin, exp, min, max, abs, floor, hypot, random, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), about = k => 1 + (random() * 2 - 1) * k;

// Сухое дерево скрипит щелчками: зацепилось, сорвалось. Чем быстрее едет, тем чаще щелчки и тем выше скрип
const WOOD = [[340, .018, 1], [720, .012, .75], [1210, .008, .5], [2050, .005, .32], [3100, .003, .16]], KNOB = [[1480, .05, 1], [2390, .036, .7], [3870, .02, .45], [760, .04, .35]];
function creak(d, rate, { from = 0, last, hz, loud = () => 1, size = 1 }) {
  let t = from; while (t < from + last) { const u = (t - from) / last, f = hz(u) * about(.12), a = loud(u) * (.55 + .45 * random()), at = floor(t * rate), n = min(d.length - at, floor(.06 * rate)), k = size * about(.025); for (const [w, fade, q] of WOOD) { const s = 2 * PI * w * k / rate, e = exp(-1 / (fade * rate)); let g = a * q; for (let i = 0; i < n; i++) { d[at + i] += g * sin(s * i); g *= e; } } t += 1 / f; }
}
// Полоса шума: дерево шуршит по дереву
function rub(d, rate, { from = 0, last, hz, loud, band = .9 }) { const at = floor(from * rate), n = min(d.length - at, floor(last * rate)); let lo = 0, mid = 0; for (let i = 0; i < n; i++) { const u = i / n, f = 2 * sin(PI * min(.16, hz(u) / rate)); lo += f * mid; mid += f * (random() * 2 - 1 - lo - band * mid); d[at + i] += mid * loud(u); } }
function thud(d, rate, at, { hz, last, loud }) { const from = floor(at * rate), n = min(d.length - from, floor(last * 6 * rate)); let v = 0; for (let i = 0; i < n; i++) { const t = i / rate; v += ((random() * 2 - 1) - v) * .22; d[from + i] += loud * min(1, t / .001) * (sin(2 * PI * hz * t * (1 - min(.3, t * 1.6))) * exp(-t / last) + v * 1.6 * exp(-t / .008)); } }
function clang(d, rate, at, loud, tones) { const from = floor(at * rate), n = d.length - from; for (const [hz, fade, q] of tones) { const w = 2 * PI * hz / rate, e = exp(-1 / (fade * rate)); let g = loud * q; const p = random() * .4; for (let i = 0; i < n; i++) { d[from + i] += g * sin(p + w * i) * min(1, i / 20); g *= e; } } }
const level = d => { let top = 0; for (const v of d) top = max(top, abs(v)); const n = floor(d.length * .04); for (let i = 0; i < d.length; i++) d[i] *= min(1, (d.length - i) / n) / (top || 1); return d; };

export function voices(rate) {
  const make = (secs, f) => { const d = new Float32Array(floor(secs * rate)); f(d); return level(d); }, tones = k => KNOB.map(([hz, fade, q]) => [hz * k, fade, q]);
  return {
    klyunul: make(.34, d => { clang(d, rate, 0, .5, tones(1)); clang(d, rate, .06, .26, tones(1.06)); thud(d, rate, .004, { hz: 210, last: .025, loud: .7 }); creak(d, rate, { from: .02, last: .12, hz: u => 60 + 60 * u, loud: u => .3 * (1 - u) }); }),
    // Едет .42 с (SHKAF.slide): рывок, разгон и к концу тише, дальше стук
    edet: make(.52, d => { thud(d, rate, 0, { hz: 120, last: .03, loud: .5 }); rub(d, rate, { last: .46, hz: u => 520 + 900 * sin(PI * clamp(u * 1.1)), loud: u => 1.5 * clamp(u / .06) * clamp((1 - u) / .3) }); creak(d, rate, { from: .01, last: .4, hz: u => 70 + 170 * sin(PI * clamp(u * 1.1)), loud: u => .55 * (1 - u * .6), size: .9 }); }),
    // Упёрся. За ним подпрыгнуло то, что внутри, и качнулась ручка
    stuk: make(.75, d => { thud(d, rate, 0, { hz: 88, last: .075, loud: 1.4 }); thud(d, rate, .012, { hz: 190, last: .03, loud: .6 }); for (const [at, loud] of [[.09, .42], [.15, .26], [.2, .16], [.235, .1]]) thud(d, rate, at, { hz: 170 + 160 * random(), last: .022, loud }); clang(d, rate, .05, .12, tones(.94)); clang(d, rate, .13, .06, tones(.97)); }),
    shchelk: make(.26, d => { thud(d, rate, 0, { hz: 310, last: .014, loud: 1 }); thud(d, rate, .045, { hz: 240, last: .018, loud: .6 }); creak(d, rate, { from: .03, last: .13, hz: u => 95 - 40 * u, loud: u => .5 * (1 - u), size: 1.15 }); }),
    nazad: make(.66, d => { rub(d, rate, { last: .6, hz: u => 460 + 420 * sin(PI * u), loud: u => 1.2 * sin(PI * clamp(u)) ** .8 }); creak(d, rate, { from: .06, last: .46, hz: u => 40 + 90 * sin(PI * u), loud: u => .4 * sin(PI * u), size: .84 }); }),
    hlop: make(.42, d => { thud(d, rate, 0, { hz: 104, last: .055, loud: 1.2 }); thud(d, rate, .01, { hz: 260, last: .02, loud: .5 }); clang(d, rate, .03, .1, tones(1)); }),
  };
}

// shkaf: шкаф, news: что случилось, список чистит этот файл
export function makeZvuk(shkaf, news) {
  let bank = null; const playing = new Set(), audio = () => globalThis.Pult?.audio, live = () => audio()?.context?.state === 'running', RATE = 24000;
  function bake() { if (bank || typeof AudioBuffer === 'undefined') return; bank = Object.fromEntries(Object.entries(take('голос', 'shkaf-zvuk.js', () => voices(RATE))).map(([k, d]) => { const b = new AudioBuffer({ length: d.length, sampleRate: RATE }); b.getChannelData(0).set(d); return [k, b]; })); }
  // Где ящик от того, кто слышит ближе всех. yaw: куда смотрит камера, null: экран пополам, стороны не различить
  function spot(men, yaw, p) { let far = Infinity, side = 0; for (const m of men) { const x = p.x - m.x, z = shkaf.z - m.z, d = hypot(x, p.y - m.y, z); if (d < far) { far = d; side = yaw === null ? 0 : clamp((x * Math.cos(yaw) - z * sin(yaw)) / 16, -.6, .6); } } return { near: men.length ? 1 / (1 + max(0, far - 9) / 16) : 0, side }; }
  function one(name, v, gain = 1, rate = 1) { const buffer = bank?.[name]; if (!buffer || v.near < .03) return; const { context, sounds } = audio(), s = new AudioBufferSourceNode(context, { buffer, playbackRate: rate }), g = new GainNode(context, { gain: LOUD[name] * gain * v.near }), p = new StereoPannerNode(context, { pan: v.side }), all = { s, g }; s.connect(g).connect(p).connect(sounds); playing.add(all); s.onended = () => { p.disconnect(); playing.delete(all); }; s.start(); }
  function quiet() { if (!audio()) return; const { context } = audio(); for (const { s, g } of playing) { g.gain.setTargetAtTime(0, context.currentTime, .04); s.stop(context.currentTime + .25); } playing.clear(); }
  // Все шесть разом: один голос погромче, а не шесть вместе. Чем выше ящик, тем выше голос
  function hear(men, dt, yaw = null) { bake(); const list = news.splice(0); if (!live() || !bank) return; const same = new Map(); for (const n of list) { const q = same.get(n.e); if (q) q.n++; else same.set(n.e, { n: 1, first: n }); } for (const [e, { n, first }] of same) if (bank[e]) one(e, spot(men, yaw, first), min(1.5, .85 + .15 * n), (n > 1 ? .94 : .92 + .03 * first.i) * about(.025)); }
  return { hear, quiet, bake };
}
