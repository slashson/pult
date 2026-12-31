// Голос гнутой ёлки (elka.js). Скрип ствола, шорох хвои, пружина, ветер полёта и лязг ручки считаются при загрузке. Звон шаров и свист ветки: записи из zvuki.
// skrip: гнётся, skripnul: коротко, пока держат, hvoya: ветки шуршат, pruzhina: отпустили, veter: летят, lyazg: прилетели на ручку, shar: шары звенят, svist: макушка пошла назад. Громкости в LOUD
import { take } from './zapas.js';
export const LOUD = { skrip: .5, skripnul: .3, hvoya: .34, pruzhina: .62, veter: .5, lyazg: .62, shar: .2, svist: .5 };
const { sin, cos, exp, min, max, abs, floor, hypot, random, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), about = k => 1 + (random() * 2 - 1) * k;

// Дерево скрипит щелчками: волокна цепляются и срываются. Каждый щелчок отзывается в стволе, и чем чаще они идут, тем выше скрип
const WOOD = [[290, .02, 1], [610, .014, .8], [1040, .009, .55], [1730, .006, .4], [2650, .004, .2]];
function creak(d, rate, { from = 0, last, hz, loud = t => 1, size = 1 }) {
  let t = from; while (t < from + last) {
    const u = (t - from) / last, f = hz(u) * about(.14), a = loud(u) * (.55 + .45 * random()), at = floor(t * rate), n = min(d.length - at, floor(.07 * rate)), k = size * about(.03);
    for (const [w, fade, q] of WOOD) { const s = 2 * PI * w * k / rate, e = exp(-1 / (fade * rate)); let g = a * q; for (let i = 0; i < n; i++) { d[at + i] += g * sin(s * i); g *= e; } } t += 1 / f;
  }
}
// Полоса шума: hz и loud меняются по ходу, band: ширина (меньше уже и свистит)
function wind(d, rate, { from = 0, last, hz, loud, band = .8, grain = 0 }) {
  const at = floor(from * rate), n = min(d.length - at, floor(last * rate)); let lo = 0, mid = 0, g = 1, to = 1;
  for (let i = 0; i < n; i++) { const u = i / n; if (grain && random() < grain / rate) to = random() ** 2 * 2.2; g += (to - g) * (to > g ? .01 : .002); const f = 2 * sin(PI * min(.16, hz(u) / rate)); lo += f * mid; mid += f * (random() * 2 - 1 - lo - band * mid); d[at + i] += mid * loud(u) * (grain ? g : 1); }
}
// Железо: несколько тонов, верхние гаснут раньше
function clang(d, rate, at, loud, size = 1) { const from = floor(at * rate), n = d.length - from; for (const [hz, fade, q] of [[318, .34, .8], [533, .42, 1], [871, .27, .62], [1364, .2, .5], [2105, .13, .4], [3290, .07, .28]]) { const w = 2 * PI * hz * size / rate, e = exp(-1 / (fade * rate)); let g = loud * q, p = random() * .4; for (let i = 0; i < n; i++) { d[from + i] += g * sin(p + w * i) * min(1, i / 40); g *= e; } } }
function thud(d, rate, at, { hz, last, loud }) { const from = floor(at * rate), n = min(d.length - from, floor(last * 6 * rate)); let v = 0; for (let i = 0; i < n; i++) { const t = i / rate; v += ((random() * 2 - 1) - v) * .22; d[from + i] += loud * min(1, t / .001) * (sin(2 * PI * hz * t * (1 - min(.3, t * 1.6))) * exp(-t / last) + v * 1.6 * exp(-t / .008)); } }
const bell = (u, a = .12, b = .4) => clamp(u / a) * clamp((1 - u) / b) ** 1.4;
const level = d => { let top = 0; for (const v of d) top = max(top, abs(v)); const n = floor(d.length * .02); for (let i = 0; i < d.length; i++) d[i] *= min(1, (d.length - i) / n) / (top || 1); return d; };

export function voices(rate) {
  const make = (secs, f) => { const d = new Float32Array(floor(secs * rate)); f(d); return level(d); };
  return {
    skrip: make(.95, d => { creak(d, rate, { last: .55, hz: u => 38 + 95 * u, loud: u => .35 + .65 * u * (1 - u * .4) }); creak(d, rate, { from: .56, last: .3, hz: u => 92 - 58 * u, loud: u => .6 * (1 - u), size: .86 }); }),
    skripnul: make(.42, d => creak(d, rate, { last: .36, hz: u => 34 + 40 * sin(PI * u), loud: u => sin(PI * u) ** .7 })),
    skripnul2: make(.5, d => creak(d, rate, { last: .44, hz: u => 58 - 34 * u, loud: u => sin(PI * u) ** .7, size: .8 })),
    hvoya: make(1.1, d => { wind(d, rate, { last: 1.1, hz: u => 5200 - 1500 * u, loud: u => bell(u, .1, .8), band: 1.1, grain: 95 }); wind(d, rate, { last: .9, hz: () => 2300, loud: u => .5 * bell(u, .08, .8), band: 1, grain: 60 }); }),
    // Отпустили: ствол гудит, как линейка на краю парты
    pruzhina: make(1.25, d => { thud(d, rate, 0, { hz: 130, last: .06, loud: .9 }); let a = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, f = 74 * (1 + .9 * exp(-t / .07)) * (1 + .05 * sin(2 * PI * 9 * t) * exp(-t / .4)); a += 2 * PI * f / rate; let v = 0; for (let k = 1; k < 8; k++) v += sin(k * a + k * .7) / k ** (1 + t * 2.4); d[i] += .62 * v * exp(-t / .27) * min(1, t / .004) * (1 + .5 * sin(2 * PI * 15 * t + 1)); } }),
    // Дуга за 2.25 с: у вершины почти тихо, к ручке свистит
    veter: make(2.35, d => { const fast = u => .25 + .75 * abs(1 - 2 * clamp(u * 1.04 - .02)) ** .8; wind(d, rate, { last: 2.35, hz: u => 240 + 620 * fast(u), loud: u => fast(u) ** 1.5 * bell(u, .05, .06), band: .55 }); wind(d, rate, { last: 2.35, hz: u => 900 + 1500 * fast(u), loud: u => .22 * fast(u) ** 2 * bell(u, .05, .06), band: .35 }); }),
    // Ручка: железо под весом и дребезг двери в коробке
    lyazg: make(1.5, d => { thud(d, rate, 0, { hz: 92, last: .09, loud: 1.5 }); clang(d, rate, .002, .42); clang(d, rate, .075, .16, 1.04); for (const [at, loud] of [[.11, .5], [.17, .34], [.222, .24], [.268, .15], [.31, .09]]) thud(d, rate, at, { hz: 150 + 240 * random(), last: .025, loud }); }),
  };
}

// elka: ёлка, news: что случилось, список чистит этот файл
export function makeZvuk(elka, news) {
  let bank = null, asked = false, ring = 0, next = .6; const wild = { shar: [], svist: [] }, playing = new Set(), audio = () => globalThis.Pult?.audio, live = () => audio()?.context?.state === 'running';
  // Считаем до открытия игры, а не на её первом кадре
  function bake() { if (bank || typeof AudioBuffer === 'undefined') return; bank = Object.fromEntries(Object.entries(take('голос', 'elka-zvuk.js', () => voices(44100))).map(([k, d]) => { const b = new AudioBuffer({ length: d.length, sampleRate: 44100 }); b.getChannelData(0).set(d); return [k, b]; })); }
  function load() {
    if (asked || !audio()?.context) return; asked = true; bake();
    for (const [k, list] of [['shar', ['dzyn-3', 'dzyn-4', 'dzyn-5', 'dzyn-9']], ['svist', ['vzmah-2', 'vzmah-3']]]) for (const f of list) audio().load(new URL(`./zvuki/${f}.mp3`, import.meta.url).href).then(b => { if (b) wild[k].push(b); }).catch(() => {});
  }
  const P = { x: 0, y: 0, z: 0 }, pick = list => list[floor(random() * list.length)];
  // Где это от того, кто слышит ближе всех. yaw: куда смотрит камера, null: экран пополам, стороны не различить
  function spot(men, yaw, p) { let far = Infinity, side = 0; for (const m of men) { const x = p.x - m.x, z = p.z - m.z, d = hypot(x, p.y - m.y, z); if (d < far) { far = d; side = yaw === null ? 0 : clamp((x * cos(yaw) - z * sin(yaw)) / 16, -.6, .6); } } return { near: men.length ? 1 / (1 + max(0, far - 5) / 12) : 0, side }; }
  function one(name, v, gain = 1, rate = 1, buffer = bank?.[name]) { if (!buffer || v.near < .03) return; const { context, sounds } = audio(), s = new AudioBufferSourceNode(context, { buffer, playbackRate: rate }), g = new GainNode(context, { gain: (LOUD[name] ?? LOUD.skripnul) * gain * v.near }), p = new StereoPannerNode(context, { pan: v.side }), all = { s, g }; s.connect(g).connect(p).connect(sounds); playing.add(all); s.onended = () => { p.disconnect(); playing.delete(all); }; s.start(); }
  const SAY = {
    gnetsya: v => { one('skrip', v, 1, about(.05)); one('hvoya', v, 1, about(.08)); ring = 1; },
    kachnulas: (v, n) => { const k = clamp(n.power * 2.2, .15); one('hvoya', v, .8 * k, about(.1) * (1.25 - .2 * k)); if (k > .3) one('skripnul', v, k, about(.12)); ring = max(ring, k); },
    derzhit: v => { one('skripnul2', v, 1.2, .85 * about(.05)); ring = max(ring, .5); next = .9; },
    strelyaet: v => { one('pruzhina', v, 1, about(.04)); one('svist', v, 1, about(.06), pick(wild.svist)); one('hvoya', v, 1, 1.25); ring = 1; },
    nazad: v => { one('hvoya', v, .8, .9); one('skrip', v, .5, .8); ring = max(ring, .5); },
    poleteli: () => one('veter', { near: 1, side: 0 }),
    doletel: (v, n, men, yaw) => one('lyazg', spot(men, yaw, n), 1, about(.05)),
  };
  function quiet() { ring = 0; if (!audio()) return; const { context } = audio(); for (const { s, g } of playing) { g.gain.setTargetAtTime(0, context.currentTime, .04); s.stop(context.currentTime + .25); } playing.clear(); }
  function hear(men, dt, yaw = null) {
    load(); const list = news.splice(0); if (!live() || !bank) return; elka.put('crown', 0, 0, 0, P); const v = spot(men, yaw, P); for (const n of list) SAY[n.e]?.(v, n, men, yaw);
    ring = max(ring * exp(-dt * 1.5), elka.jolt * .7); if (ring > .06 && wild.shar.length && random() < dt * 13 * ring) one('shar', v, ring * (.35 + .65 * random()), 1.15 + .8 * random(), pick(wild.shar)); // шары на ветках задевают друг друга
    if (elka.mode === 'hold' && (next -= dt) < 0) { next = .5 + 1.1 * random(); one(random() < .5 ? 'skripnul' : 'skripnul2', v, .35 + .5 * random(), about(.16)); } // ствол держат согнутым: поскрипывает
  }
  return { hear, quiet, load, bake };
}
