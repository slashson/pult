// Голос приручённого пылесоса (pylesos-ezda.js). Мелодии и стук считаются при загрузке, мотор это его же обычный гул из zvuki, только он поднимается вместе со скоростью.
// svoy: нажали кнопку, он твой. ushel: кнопка выскочила. pip: пустой, скоро уедет сам. bip: ударил по кнопке ещё раз. bum: стукнулся в стену, podsadil: подцепил деда на крышу. Громкости в LOUD
export const LOUD = { svoy: .38, ushel: .3, pip: .2, bip: .35, bum: .6, podsadil: .5, motor: .42 };
const { sin, cos, exp, min, max, abs, floor, hypot, random, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v));

// Маленький динамик: нота с парой нечётных призвуков, без низа. at и last в секундах
function note(d, rate, hz, at, last, loud = 1, glide = 0) {
  const from = floor(at * rate), n = min(d.length - from, floor((last * 4 + .02) * rate)); let a = 0;
  for (let i = 0; i < n; i++) { const t = i / rate; a += 2 * PI * hz * (1 + glide * t) / rate; d[from + i] += loud * min(1, t / .004) * exp(-t / last) * min(1, (n - i) / (rate * .01)) * (sin(a) + .34 * sin(3 * a + .4) + .13 * sin(5 * a + 1)); }
}
// Щелчок кнопки и глухой пластик: короткий шум и быстро гаснущий низкий тон
function knock(d, rate, at, { hz = 170, last = .03, hiss = .012, soft = .4, loud = 1 }) {
  const from = floor(at * rate), n = min(d.length - from, floor(max(last, hiss) * 6 * rate)); let v = 0, w = 0;
  for (let i = 0; i < n; i++) { const t = i / rate; v += ((random() * 2 - 1) - v) * soft; w += (v - w) * .06; d[from + i] += loud * min(1, t / .001) * ((v - w) * 1.5 * exp(-t / hiss) + sin(2 * PI * hz * t * (1 - t * 2.2)) * exp(-t / last)); }
}
const level = d => { let top = 0; for (const v of d) top = max(top, abs(v)); for (let i = 0; i < d.length; i++) d[i] /= top || 1; return d; };

export function voices(rate) {
  const make = (secs, f) => { const d = new Float32Array(floor(secs * rate)); f(d); return level(d); };
  return {
    svoy: make(.95, d => { knock(d, rate, 0, { loud: .8 }); note(d, rate, 784, .05, .07, .8); note(d, rate, 988, .14, .07, .85); note(d, rate, 1319, .23, .17, 1); }),
    ushel: make(.6, d => { knock(d, rate, 0, { hz: 240, loud: .7 }); note(d, rate, 988, .04, .07, .9); note(d, rate, 659, .15, .11, 1, -.12); }),
    pip: make(.16, d => note(d, rate, 1175, 0, .035)),
    bip: make(.42, d => { for (const [at, last] of [[0, .05], [.13, .07]]) for (const hz of [466, 587]) note(d, rate, hz, at, last); }),
    bum: make(.3, d => { knock(d, rate, 0, { hz: 128, last: .055, hiss: .018, soft: .3 }); knock(d, rate, .032, { hz: 210, last: .02, hiss: .01, soft: .5, loud: .45 }); knock(d, rate, .071, { hz: 260, last: .014, hiss: .008, soft: .6, loud: .22 }); }),
    // Подцепил: короткий вдох вверх и мягкий толчок
    podsadil: make(.3, d => { let lo = 0, hi = 0; for (let i = 0; i < d.length; i++) { const t = i / rate, k = clamp(t / .17), f = .03 + .2 * k; lo += ((random() * 2 - 1) - lo) * f; hi += (lo - hi) * f * .4; d[i] += (lo - hi) * 3 * sin(PI * clamp(t / .26)) ** 1.5; } knock(d, rate, .015, { hz: 190, last: .045, hiss: .004, loud: .8 }); }),
  };
}

// bot: пылесос, news: что случилось, список чистит этот файл
export function makeGolos(bot, news) {
  let bank = null, motor = null, asked = false, wild = null; const audio = () => globalThis.Pult?.audio, live = () => audio()?.context?.state === 'running';
  // Гул без шва: последняя пятая секунды перетекает в начало
  const loop = b => { const { context } = audio(), r = b.sampleRate, from = floor(.25 * r), n = floor(min(1.6, b.duration - .6) * r), x = floor(.2 * r), out = new AudioBuffer({ length: n, sampleRate: r }), a = b.getChannelData(0), d = out.getChannelData(0); for (let i = 0; i < n; i++) { const k = i < x ? i / x : 1; d[i] = a[from + i] * Math.sqrt(k) + (k < 1 ? a[from + n + i] * Math.sqrt(1 - k) : 0); } return context && out; };
  function load() { if (asked || !audio()?.context) return; asked = true; const { context } = audio(); bank = Object.fromEntries(Object.entries(voices(context.sampleRate)).map(([k, d]) => { const b = new AudioBuffer({ length: d.length, sampleRate: context.sampleRate }); b.getChannelData(0).set(d); return [k, b]; })); audio().load(new URL('./zvuki/robot-gul.mp3', import.meta.url).href).then(b => { wild = loop(b); }).catch(() => {}); }
  // Где он от того, кто слышит ближе всех. yaw: куда смотрит камера, null: экран пополам, стороны не различить
  function spot(men, yaw) { let far = Infinity, side = 0; for (const m of men) { const x = bot.x - m.x, z = bot.z - m.z, d = hypot(x, z) / (bot.k || 1); if (d < far) { far = d; side = yaw === null ? 0 : clamp((x * cos(yaw) - z * sin(yaw)) / 14, -.6, .6); } } return { near: men.length ? 1 / (1 + max(0, far - 3) / 9) : 0, side }; }
  function one(name, v, gain = 1, rate = 1) { if (!bank?.[name]) return; const { context, sounds } = audio(), s = new AudioBufferSourceNode(context, { buffer: bank[name], playbackRate: rate }), g = new GainNode(context, { gain: LOUD[name] * gain * v.near }), p = new StereoPannerNode(context, { pan: v.side }); s.connect(g).connect(p).connect(sounds); s.onended = () => p.disconnect(); s.start(); }
  const about = k => 1 + (random() * 2 - 1) * k;
  const SAY = { svoy: v => one('svoy', v), ushel: v => one('ushel', v), pip: (v, n) => one('pip', v, 1, 1 + .06 * (n.nth ?? 0)), bip: v => one('bip', v, 1, about(.03)), bum: (v, n) => { const k = clamp((n.power - 6) / 20); one('bum', v, .45 + .65 * k, (1.15 - .25 * k) * about(.05)); }, podsadil: v => one('podsadil', v, 1, about(.06)) };
  function quiet() { if (motor && audio()) { const { context } = audio(); motor.g.gain.setTargetAtTime(0, context.currentTime, .05); motor.s.stop(context.currentTime + .3); } motor = null; }
  function hear(men, dt, yaw = null) {
    load(); const list = news.splice(0); if (!live()) return; const v = spot(men, yaw); for (const n of list) SAY[n.e]?.(v, n);
    if (!bot.mine || !wild) { quiet(); return; } const { context, sounds } = audio(), t = context.currentTime; if (!motor) { const s = new AudioBufferSourceNode(context, { buffer: wild, loop: true }), g = new GainNode(context, { gain: 0 }), p = new StereoPannerNode(context, { pan: v.side }); s.connect(g).connect(p).connect(sounds); s.onended = () => p.disconnect(); s.start(t, random()); motor = { s, g, p }; }
    const go = clamp(bot.v / (bot.k || 1) / 22); motor.g.gain.setTargetAtTime(LOUD.motor * v.near * (.35 + .65 * go), t, .07); motor.s.playbackRate.setTargetAtTime(.8 + .62 * go + (bot.climb ?? 0) * .16, t, .09); motor.p.pan.setTargetAtTime(v.side, t, .1); // лезет на вещь: мотор натужнее
  }
  return { hear, quiet, load };
}
