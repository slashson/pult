// Звуки «Черновика»: короткие, тихие и без файлов, каждый из пары тонов и шороха бумаги. Что случилось, говорят сами идеи (news в chernovik-pravila.js), громкость по расстоянию до ближайшего игрока.
import { real } from './inoe.js';
const { min, max, hypot, random } = Math;
export function makeSound() {
  let hiss = null, was = 0; const at = () => Pult.audio.context, out = () => Pult.audio.sounds;
  // Тон: частоты по порядку, секунды, вид волны, громкость, через сколько начать
  function tone(list, time, type, volume, wait = 0) { const c = at(), t = c.currentTime + wait, o = new OscillatorNode(c, { type, frequency: list[0] }), g = new GainNode(c, { gain: .0001 }); o.frequency.setValueAtTime(list[0], t); list.slice(1).forEach((f, i) => o.frequency.exponentialRampToValueAtTime(f, t + time * (i + 1) / (list.length - 1))); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(volume, t + min(.012, time * .2)); g.gain.exponentialRampToValueAtTime(.0006, t + time); o.connect(g).connect(out()); o.start(t); o.stop(t + time + .02); }
  // Шорох: полоса частот едет от from к to
  function rustle(from, to, time, volume, wait = 0, q = .9) { const c = at(), t = c.currentTime + wait; if (!hiss) { hiss = new AudioBuffer({ length: c.sampleRate, sampleRate: c.sampleRate }); const d = hiss.getChannelData(0); let low = 0; for (let i = 0; i < d.length; i++) { low += (random() * 2 - 1 - low) * .6; d[i] = low; } } const s = new AudioBufferSourceNode(c, { buffer: hiss, loop: true }), f = new BiquadFilterNode(c, { type: 'bandpass', frequency: from, Q: q }), g = new GainNode(c, { gain: .0001 }); f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + time); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(volume, t + time * .25); g.gain.exponentialRampToValueAtTime(.0006, t + time); s.connect(f).connect(g).connect(out()); s.start(t, random() * .8); s.stop(t + time + .02); }
  const pluck = (f, v, w = 0) => { tone([f, f * .998], .5, 'triangle', v, w); tone([f * 2, f * 2], .22, 'sine', v * .35, w); }, scribble = (v, n = 6, w = 0) => { for (let i = 0; i < n; i++) rustle(i % 2 ? 3200 : 2300, i % 2 ? 2300 : 3400, .085, v, w + i * .075, 1.6); };
  const SAY = {
    knopka: v => { rustle(3600, 1800, .03, .5 * v); tone([210, 120], .09, 'sine', .3 * v, .01); scribble(.13 * v, 4, .08); },
    perevorot: (v, e) => { rustle(e.up ? 1500 : 380, e.up ? 340 : 1700, .55, .34 * v); tone(e.up ? [520, 210] : [210, 540], .34, 'sine', .11 * v); },
    gotovo: v => { scribble(.2 * v, 9); [392, 523, 659, 784].forEach((f, i) => pluck(f, .15 * v, .12 + i * .1)); },
    shchyolk: v => { rustle(5200, 2400, .03, .5 * v); tone([880, 260], .06, 'triangle', .2 * v); tone([150, 230, 150], .2, 'triangle', .13 * v, .03); }, otstegnul: v => { rustle(4200, 1800, .03, .4 * v); tone([420, 160], .09, 'triangle', .18 * v); },
    natyanul: v => { for (let i = 0; i < 5; i++) tone([95 + i * 13, 110 + i * 13], .07, 'sawtooth', .035 * v, i * .06); rustle(700, 1200, .3, .06 * v); },
    vystrel: v => { tone([130, 470, 330], .3, 'triangle', .24 * v); tone([260, 900], .16, 'sine', .08 * v); rustle(500, 2200, .3, .2 * v); },
    povis: v => { tone([300, 90, 190, 120], .5, 'triangle', .2 * v); rustle(900, 300, .3, .14 * v); },
    krug: v => tone([500, 660], .08, 'sine', .1 * v), plyuh: v => { tone([460, 170], .13, 'sine', .26 * v); tone([240, 780], .09, 'sine', .13 * v, .1); }, vyletel: v => { tone([150, 640], .11, 'sine', .3 * v); rustle(600, 2600, .34, .24 * v); },
    zvezda: (v, e) => { const k = [1, 1.122, 1.26][(e.n ?? 1) - 1] ?? 1; for (const [f, w] of [[1318, 0], [1976, .07], [2637, .14]]) tone([f * k, f * k], .55, 'sine', .1 * v, w); scribble(.1 * v, 3); },
    stop: v => { tone([330, 170, 52], .5, 'triangle', .22 * v); rustle(2600, 240, .55, .2 * v); }, pusk: v => { tone([60, 190, 330], .3, 'triangle', .17 * v); rustle(300, 1900, .3, .14 * v); }, tik: (v, e) => { rustle(e.n % 2 ? 4200 : 3300, 2600, .018, .3 * v, 0, 3); tone([e.n % 2 ? 1500 : 1150, 900], .025, 'triangle', .05 * v); },
  };
  return {
    say: SAY, // новые идеи дописывают свои
    step(m, men) {
      const far = (x, z) => min(...men.map(o => { const r = real(o); return hypot(r.x - x, r.z - z); })), loud = e => max(0, 1.1 - far(e.x, e.z) / 26); for (const e of m.news.ears()) { const f = SAY[e.e] ?? m.sounds?.[e.e], v = loud(e); if (f && v > .04) f(v * .8, e, { tone, rustle, pluck, scribble }); }
      m.sing?.({ tone, rustle, pluck, scribble, loud }); // то, что звучит само: тиканье, жужжание
    },
    quiet() {},
  };
}
