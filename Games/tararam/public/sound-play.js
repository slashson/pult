// События игры → звуки. Всё, у чего есть высота, берёт ноты из аккорда, который сейчас играет оркестр.
import { above, rung } from './sound-score.js';
import { clamp } from './sound-dsp.js';

const CROWD = 48; // столько звуков сразу
const GAP = { step: .055, note: .028, land: .05, jump: .04, foe: .03, bloom: .11, crack: .06, bac: .05, slap: .05, spring: .04, drum: .04, crumble: .1, skid: .2, glide: .12, shield: .09, move: .04, grind: .08, boing: .06, gate: .12, tararam: .5, five: .3 }; // одинаковые не чаще, секунд
// Место звука в общей громкости, дБ: частое тише, главное громче. Подобрано замером tools/pages/sound.html?play
const LOUD = { step: -1.2, skid: -5, jump: 0.3, walljump: 0.1, land: -7.8, glide: -6.1, bac: -1.6, slap: -0.2, plukh: -2, splat: -2.2, ball: -2.2, boing: -2.5, head: 0.2, shot: 0, shotwall: 0.7, shove: -1.1, note: -6.9, foe: -4.1, shield: -0.9, break: -3.2, crack: 1.4, cage: -1.6, drum: -2.9, grind: -5.7, pipein: -2.1, pipeout: -1.2, bell: -2.2, gate: -3.5, bloom: -1.4, spring: -1.7, crumble: 0.2, checkpoint: -1.1, gong: -4.2, win: -1, ready: -2.1, five: 3.3, tararam: 4.4, powerend: -3.4, hurt: -2, bubble: -2.8, pop: -2, wipe: 0.2, respawn: -2.6, rewind: -4.8, boss: -3.4, move: -3.3, choose: -2.6, card: -3.6, count: -4.9, star: -4.9, end: -4, chase: -6.4 };
const STEP = { bor: 'stepWood', gory: 'stepRock', disko: 'stepRubber', chas: 'stepPillow', map: 'stepSoft' };
const PING = { bor: 'kalimba', gory: 'cimb', disko: 'synth', chas: 'box', map: 'glock', final: 'glock' };
const LICK = [1, 1, -1, 2, 1, -2, 1, 1, 2, -1, -1, 2, 1, -3, 2, 1]; // шаги по ладу, из которых складывается мелодия нот
const RELEASE = { tuba: .05, horn: .09, trumpet: .08, flute: .08, whistle: .09, strings: .2, choir: .25, steel: .2, uke: .2, organ: .05, saw: .1, piano: .15, cimb: .25, vibes: .5 };
export const FIVE = .35; // от ладоней до волны, секунд: в эту паузу влезает «та-ра», а «рам» попадает на волну
export const PLAY_KIT = [['fwip', 'thud', 'swoosh', 'smack', 'bonk', 'whip', 'dive', 'slam', 'twang', 'pop', 'cannon', 'suck', 'blast', 'stepWood', 'stepRock', 'stepRubber', 'stepPillow', 'stepSoft', 'marimba', 'glock', 'tara.hap', 'ram.hap', 'tara.ye', 'ram.ye', 'tara.oy', 'ram.oy', 'tara.yell', 'ram.yell', 'timp', 'horn', 'trumpet', 'crash', 'hey', 'boom', 'gong'],
  ['roll', 'squeak', 'bricks', 'puff', 'rip', 'crack', 'slurp', 'sag', 'blub', 'tape', 'paper', 'wings', 'bristle', 'creak', 'zip', 'flutter', 'rumble', 'ting', 'tick', 'tock', 'kalimba', 'cimb', 'synth', 'box', 'pizz', 'tuba', 'bell', 'log', 'vibes', 'choir', 'whistle', 'uke', 'tara.op', 'ram.op', 'tara.wow', 'ram.wow', 'tara.laugh', 'ram.laugh', 'tara.aah', 'ram.mee', 'tsyk.tsyts', 'tsyk.shh', 'tsyk.oy', 'tsyk.aah', 'boss.tsyts', 'boss.oy', 'boss.laugh', 'boss.aah', 'hoo', 'hush', 'tsyts', 'blockHi', 'blockLo', 'congaHi', 'congaLo', 'snap', 'tomHi', 'tomMid', 'tomLo', 'march', 'bloop', 'palm', 'clarinet', 'strings', 'kickWood']];

export function createPlay(context, kit, out, band, { calm }) {
  const node = (type, props, to) => { const n = new type(context, props); if (to) n.connect(to); return n; }, room = node(ConvolverNode, {}, node(GainNode, { gain: .8 }, out)); kit.when(['room']).then(() => { room.buffer = kit.get('room'); });
  const last = {}, talked = {}, tunes = [null, null]; let live = [], count = 0, most = 0, fiveAt = -9, ping = -9, trim = 1, keep = false;
  const dice = () => (++count * .618034) % 1; // разброс без случайности: подряд не повторяется

  function start(zone, rate, { v, at = 0, pan = 0, wet = .12, dur, rel, slide, from }) {
    const now = context.currentTime, t = now + at; live = live.filter(x => x.end > now); const busy = live.filter(x => x.at <= t && x.end > t); most = Math.max(most, busy.length);
    if (busy.length >= CROWD) { const old = busy.find(x => !x.keep); if (old) { old.gain.gain.cancelScheduledValues(t); old.gain.gain.setTargetAtTime(0, t, .008); old.source.stop(t + .05); old.end = t; } else if (!keep) return; } // тесно: уступает самый старый
    const source = node(AudioBufferSourceNode, { buffer: zone.buffer, playbackRate: rate }), gain = node(GainNode, { gain: v * trim }), side = node(StereoPannerNode, { pan: clamp(pan, -1, 1) * .7 }, out), send = wet ? node(GainNode, { gain: wet }, room) : null; source.connect(gain).connect(side); if (send) side.connect(send);
    let end = t + zone.buffer.duration / Math.min(rate, slide ? rate * slide : rate); if (from) { source.playbackRate.setValueAtTime(rate * from, t); source.playbackRate.exponentialRampToValueAtTime(rate, t + .08); }
    if (slide) { source.playbackRate.setValueAtTime(rate, t + .03); source.playbackRate.exponentialRampToValueAtTime(rate * slide, t + (dur ?? .4)); }
    if (dur && rel) { gain.gain.setTargetAtTime(0, t + dur, rel); end = Math.min(end, t + dur + rel * 7); } source.start(t); source.stop(end); live.push({ source, gain, at: t, end, keep }); source.onended = () => { for (const n of [source, gain, side, send]) n?.disconnect(); };
  }
  const fx = (name, o = {}) => { const zones = kit.get(name); if (!zones) return; const k = dice(); start(zones[Math.floor(k * 89) % zones.length], (o.rate ?? 1) * (1 + (k - .5) * (o.loose ?? .06)), { v: .8, ...o }); };
  const tone = (on, m, o = {}) => { const zones = kit.get(on); if (!zones) return; let zone = zones[0]; for (const z of zones) if (Math.abs(z.midi - m) < Math.abs(zone.midi - m)) zone = z; start(zone, 2 ** ((m - zone.midi) / 12), { v: .5, rel: RELEASE[on], ...o }); };
  const world = () => { const id = band.here().id ?? 'map'; return id.replace('Run', ''); }, bell = () => PING[world()] ?? 'glock';
  // Во сколько раз сдвинуть готовый звук с нотой midi, чтобы он попал в ближайший звук аккорда
  const fit = (midi, chord) => { let best = 9; for (let k = -5; k <= 6; k++) if (chord.tones.includes(((Math.round(midi) + k) % 12 + 12) % 12) && Math.abs(k) < Math.abs(best)) best = k; return 2 ** (best / 12); };
  const run = (on, low, list, gap, o = {}) => { const { chord } = band.here(); list.forEach((i, k) => tone(on, rung(chord, low, i), { ...o, at: (o.at ?? 0) + k * gap, v: (o.v ?? .4) * (.8 + .2 * k / list.length) })); };
  function say(who, word, { v = .75, every = 1, at = 0, rate = 1, gap = .3, pan = 0 } = {}) { // герой подаёт голос, но не тараторит
    const key = `${who}.${word}`, now = context.currentTime, n = talked[`${key}#`] = (talked[`${key}#`] ?? 0) + 1; if (n % every || now + at - (talked[who] ?? -9) < gap) return; talked[who] = now + at; fx(key, { v, at, rate, loose: .1, pan, wet: .16 });
  }
  // Мотив «Та-ра-рам» от пятой ступени: в мажоре и в миноре свой
  const motif = (low = 67) => { const { home, minor } = band.here(), five = above(home + 7, low); return [five, five + 5, five + (minor ? 1 : 2)]; };

  function note(e, o) { // ноты под бег складываются в мелодию, у второго героя голос терцией и октавой ниже
    const h = band.here(), who = e.hero === 1 ? 1 : 0, now = context.currentTime, streak = e.streak ?? e.n ?? 0, low = who ? 67 : 72, scale = h.minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9], ladder = []; for (let m = low; m < low + 27; m++) if (scale.includes(((m - h.home) % 12 + 12) % 12)) ladder.push(m);
    let t = tunes[who]; if (!t || streak <= 1 || now - t.at > 1.6) { t = tunes[who] = { p: 3 + (count % 3), k: count % 5, dir: 1 }; } else { t.p += LICK[t.k++ % LICK.length] * t.dir; if (t.p >= ladder.length - 1) { t.p = ladder.length - 2; t.dir = -1; } if (t.p <= 0) { t.p = 1; t.dir = 1; } }
    let m = ladder[t.p]; const f = h.beat * 2 - Math.round(h.beat * 2), strong = Math.abs(h.beat - Math.round(h.beat)) < .13, other = tunes[1 - who]; if (strong || other && now - other.at < .12 && [1, 2].includes(Math.abs(other.m - m) % 12)) for (const k of [0, -1, 1, -2, 2, -3, 3]) if (h.chord.tones.includes((m + k) % 12)) { m += k; break; }
    const wait = f < 0 && -f / 2 * h.spb < .03 ? -f / 2 * h.spb : 0, close = now - ping < .06 ? .6 : 1; Object.assign(t, { at: now, m }); ping = now; // чуть раньше доли: дождёмся её
    const inst = bell(), v = (strong ? .5 : .36) * close * (inst === 'synth' ? .8 : 1); tone(inst, m, { ...o, at: wait, v, wet: .25, dur: inst === 'synth' ? .3 : undefined }); if (inst !== 'glock') tone('glock', m + 12, { ...o, at: wait, v: v * .28, wet: .3 });
    if (streak && streak % 10 === 0) run('glock', 79, [0, 1, 2, 3, 4], .045, { ...o, at: wait + .06, v: .3 });
    if (e.big) { run(inst, 67, [0, 1, 2, 3, 4, 5], .05, { ...o, v: .4 }); fx('ting', { ...o, v: .3, at: .25 }); }
  }

  const foeVoice = (e, o, v = .55) => { const p = { v, ...o, rate: .9 + dice() * .35 }; if (e.kind === 'mol') { fx('wings', { ...o, v: .5 }); fx('tsyk.oy', { ...p, rate: p.rate * 1.3 }); } else if (e.kind === 'ezh') { fx('bristle', { ...o, v: .6 }); fx('tsyk.oy', p); } else if (e.kind === 'pod') { fx('puff', { ...o, v: .7, rate: 1.2 }); fx('tsyk.aah', p); } else fx(e.how === 'stomp' ? 'tsyk.oy' : 'tsyk.aah', p); };
  const pins = (o, n) => { for (let i = 0; i < n; i++) fx(i % 2 ? 'blockHi' : 'blockLo', { ...o, at: .01 + dice() * .16, v: .4, rate: .8 + dice() * .5 }); };

  const DO = {
    step: (e, o, w) => fx(STEP[world()] ?? 'stepWood', { ...o, v: .34, rate: w === 'ram' ? .86 : 1.12, loose: .16, wet: .05 }),
    skid: (e, o) => { fx('rip', { ...o, v: .28, rate: .75 }); fx('creak', { ...o, v: .2, rate: 2.2 }); },
    jump: (e, o, w) => { const { chord } = band.here(), base = w === 'ram' ? 72 : 79; fx('fwip', { ...o, v: .62, rate: 2 ** ((base - 77) / 12) * fit(base, chord), loose: .01 }); say(w, 'hap', { ...o, every: 3, v: .5 }); },
    walljump: (e, o, w) => { DO.jump(e, o, w); fx('thud', { ...o, v: .5, rate: 1.5 }); say(w, 'op', { ...o, every: 2, v: .5 }); },
    land: (e, o) => { const p = clamp(e.power ?? .4); fx('thud', { ...o, v: .3 + .55 * p, rate: 1.3 - .4 * p }); if (p > .55) fx('puff', { ...o, v: .5 * p, rate: 1.2 }); },
    glide: (e, o) => { if (e.on !== false) fx('paper', { ...o, v: .35, rate: .6 }); },
    bac: (e, o, w) => { const { chord } = band.here(); fx('swoosh', { ...o, v: .8, rate: w === 'ram' ? .86 : 1.12 }); if (w === 'ram') tone('horn', rung(chord, 53, 1), { ...o, v: .32, dur: .09, from: .75 }); else fx('whip', { ...o, v: .5 }); say(w, 'hap', { ...o, every: 2, v: .55, rate: 1.06 }); },
    slap: (e, o, w) => { const { chord } = band.here(); fx('smack', { ...o, v: .95 }); if (w === 'ram') fx('bonk', { ...o, v: .7, rate: fit(62, chord), loose: .01 }); else fx('whip', { ...o, v: .6, rate: 1.1 }); tone('log', rung(chord, 50, 0), { ...o, v: .45 }); },
    plukh: (e, o, w) => { fx('dive', { ...o, v: .5, rate: w === 'ram' ? .85 : 1.1 }); },
    splat: (e, o, w) => { const p = clamp(e.power ?? .7), { chord } = band.here(); fx('slam', { ...o, v: .6 + .4 * p, wet: .22 }); tone('timp', above(chord.root, 36), { ...o, v: .5 + .3 * p }); fx('crash', { ...o, v: .1 + .14 * p, rate: 1.2 }); run('marimba', 60, [2, 1, 0], .05, { ...o, at: .05, v: .25 }); say(w, 'ye', { ...o, every: 3, at: .12, v: .5 }); },
    ball: (e, o) => { if (e.on === false) fx('pop', { ...o, v: .3, rate: .75 }); else fx('roll', { ...o, v: .5 }); },
    boing: (e, o, w) => { const p = clamp((e.power ?? 1) > 1.5 ? (e.power - 4) / 7 : e.power ?? 1), { chord } = band.here(), root = above(chord.root, 40); fx('twang', { ...o, v: .85, rate: 2 ** ((root - 45) / 12), loose: .004, wet: .2 }); fx('fwip', { ...o, v: .45, rate: 2 ** ((rung(chord, 76, 0) - 77) / 12), loose: .01 }); run('marimba', 60, [0, 1, 2, 3, 4, 5, 6].slice(0, 4 + Math.round(p * 3)), .052, { ...o, at: .02, v: .42 }); say(w, p > .6 ? 'wow' : 'ye', { ...o, at: .08, v: .6 }); },
    head: (e, o, w) => { fx('squeak', { ...o, v: .5 }); fx('pop', { ...o, v: .45 }); run('pizz', 60, [0, 2], .06, { ...o, v: .4 }); say(w === 'ram' ? 'tara' : 'ram', 'oy', { ...o, at: .05, v: .5, every: 2 }); },
    shot: (e, o, w) => { fx('cannon', { ...o, v: 1, wet: .25 }); run('horn', 53, [0, 1, 2], .035, { ...o, v: .42, dur: .3, from: .7 }); run('trumpet', 65, [0, 1, 2, 3], .045, { ...o, at: .08, v: .26, dur: .16 }); say(w, 'wow', { ...o, at: .06, v: .75, gap: 0, rate: 1.08 }); },
    shotwall: (e, o) => { const { chord } = band.here(); fx('bricks', { ...o, v: 1, wet: .22 }); fx('smack', { ...o, v: .8, rate: .8 }); tone('timp', above(chord.root, 36), { ...o, v: .7 }); fx('crash', { ...o, v: .3 }); },
    shove: (e, o, w) => { fx('puff', { ...o, v: .5, rate: 1.3 }); fx('squeak', { ...o, v: .25, rate: .7 }); say(w, 'oy', { ...o, at: .04, v: .6 }); },
    note,
    foe: (e, o, w) => {
      const how = e.how ?? 'bac'; if (how === 'stomp') { fx('squeak', { ...o, v: .5, rate: .8 }); fx('thud', { ...o, v: .7, rate: 1.1 }); fx('pop', { ...o, v: .4 }); } else if (how === 'wave') fx('puff', { ...o, v: .5, rate: 1.1 }); else { fx('smack', { ...o, v: .85, rate: how === 'shot' ? .85 : 1.05 }); if (how !== 'bac') pins(o, how === 'shot' ? 6 : 4); }
      foeVoice(e, { ...o, at: .03 }, how === 'wave' ? .3 : .55); run('marimba', 67, [0, 2, 3], .05, { ...o, at: .04, v: .32 }); if (how !== 'wave') say(w, 'ye', { ...o, every: 3, at: .15, v: .5 });
    },
    shield: (e, o) => { fx('puff', { ...o, v: .8, rate: .72 }); fx('twang', { ...o, v: .3, rate: .8 }); fx('tsyk.tsyts', { ...o, at: .08, v: .55 }); },
    break: (e, o) => { const hard = /hard|stone|thick|cage/.test(String(e.kind)) || e.hard; fx('rip', { ...o, v: .7 }); fx('puff', { ...o, v: .8 }); fx(hard ? 'bricks' : 'slam', { ...o, v: hard ? .9 : .5, rate: hard ? 1 : 1.3 }); run(bell(), 64, [0, 1, 2, 3, 4], .045, { ...o, at: .03, v: .32 }); },
    crack: (e, o) => fx('crack', { ...o, v: .5 }),
    cage: (e, o, w) => { // звучик на свободе поёт тему своим голосом
      const n = Number.isFinite(e.voice) ? e.voice : [...String(e.id ?? 0)].reduce((a, c) => a + c.charCodeAt(0), 0) % 5, on = ['kalimba', 'pizz', 'uke', 'whistle', 'trumpet'][clamp(n, 0, 4)], [a, b, c] = motif(n === 1 ? 60 : 72); fx('crack', { ...o, v: .5 }); fx('ting', { ...o, v: .5 }); fx('pop', { ...o, v: .6, rate: 1.2 });
      [[a, .12, .1], [b, .24, .1], [c, .36, .5]].forEach(([m, at, dur], i) => { tone(on, m, { ...o, at, dur, v: .5 + i * .08, wet: .3 }); tone('glock', m + 12, { ...o, at, v: .16 }); }); run('glock', 84, [0, 1, 2, 3, 4, 5], .05, { ...o, at: .5, v: .18 }); fx('hey', { ...o, at: .38, v: .3, rate: 1.25 }); say(w, 'ye', { ...o, at: .55, v: .5 });
    },
    drum: (e, o, w) => { const p = clamp((e.power ?? 6) > 1.5 ? ((e.power ?? 6) - 3) / 8 : e.power), { chord } = band.here(); tone('timp', above(chord.root, 38), { ...o, v: .75 }); fx('congaLo', { ...o, v: .6, rate: 1.1 }); fx('fwip', { ...o, v: .4, rate: 2 ** ((rung(chord, 74, 0) - 77) / 12), loose: .01 }); run('log', 55, [0, 1, 2, 3].slice(0, 2 + Math.round(2 * p)), .05, { ...o, at: .03, v: .5 }); if (p > .8) say(w, 'ye', { ...o, every: 2, at: .1, v: .5 }); },
    spring: (e, o) => { const { chord } = band.here(); tone('log', rung(chord, 50, 0), { ...o, v: .6 }); fx('fwip', { ...o, v: .4, loose: .01, rate: fit(77, chord) }); run('marimba', 62, [0, 1, 2], .045, { ...o, v: .36 }); },
    grind: (e, o) => { const { chord } = band.here(); if (e.on === false) tone('pizz', rung(chord, 55, 0), { ...o, v: .4 }); else { tone('cimb', rung(chord, 52, 0), { ...o, v: .5 }); tone('cimb', rung(chord, 64, 1), { ...o, at: .03, v: .3 }); } },
    pipein: (e, o) => fx('slurp', { ...o, v: .7 }),
    pipeout: (e, o, w) => { const { chord } = band.here(); fx('pop', { ...o, v: .8, rate: .7 }); fx('puff', { ...o, v: .5, rate: 1.4 }); tone('tuba', above(chord.root, 40), { ...o, v: .6, dur: .12, from: .8 }); tone('horn', rung(chord, 60, 1), { ...o, v: .4, dur: .16, from: .75 }); say(w, 'ye', { ...o, every: 2, at: .08, v: .5 }); },
    bell: (e, o) => { const { chord } = band.here(), n = [...String(e.id ?? 0)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3; tone('bell', rung(chord, 65, n), { ...o, v: .7, wet: .35 }); tone('bell', rung(chord, 77, n), { ...o, v: .2, wet: .35 }); fx('smack', { ...o, v: .3, rate: 1.6 }); },
    gate: (e, o) => { const list = [0, 1, 2, 3, 4, 5, 6, 7]; if (e.on === false) list.reverse(); run(bell(), 60, list, .042, { ...o, v: .3, wet: .3 }); fx('creak', { ...o, v: .3 }); if (e.on !== false) fx('puff', { ...o, at: .3, v: .4 }); },
    bloom: (e, o) => run('kalimba', 67, e.on === false ? [1, 0] : [0, 1, 2], .05, { ...o, v: .15, wet: .3 }),
    crumble: (e, o) => { fx('crack', { ...o, v: .55 }); fx('bricks', { ...o, at: .06, v: .3, rate: 1.6 }); },
    checkpoint: (e, o) => { for (const [i, n] of ['tick', 'tock', 'tick'].entries()) fx(n, { ...o, at: i * .13, v: .6 }); const [a, b, c] = motif(72); [[a, .13], [b, .26], [c, .39]].forEach(([m, at]) => { tone('vibes', m, { ...o, at, v: .4, wet: .35, dur: .5 }); tone('glock', m + 12, { ...o, at, v: .16, wet: .35 }); }); },
    gong: (e, o) => { fx('gong', { ...o, v: e.n === 2 ? 1 : .8, rate: e.n === 2 ? 1 : 1.19, loose: 0, wet: .3 }); fx('smack', { ...o, v: .5, rate: .7 }); if (e.n === 2) { fx('crash', { ...o, v: .45 }); tone('timp', above(band.here().chord.root, 36), { ...o, v: .8 }); fx('hey', { ...o, at: .1, v: .6 }); } },
    win: (e, o) => { fx('hey', { ...o, v: .6 }); say('tara', 'ye', { gap: 0, at: .06, pan: -.3 }); say('ram', 'ye', { gap: 0, at: .14, pan: .3 }); },
    ready: (e, o) => { run('glock', 72, [0, 1, 2, 3, 4, 5, 6, 7], .05, { ...o, v: .3, wet: .35 }); run('choir', 60, [0, 1, 2], .02, { ...o, at: .12, v: .22, dur: .5, wet: .4 }); fx('ting', { ...o, at: .4, v: .5 }); },
    five: (e, o) => { fiveAt = context.currentTime; band.duck(.25, FIVE + .9, .5); fx('palm', { ...o, v: 1, wet: .3 }); fx('smack', { ...o, v: .7, rate: 1.2 }); fx('suck', { ...o, v: .55, loose: 0 }); chant(FIVE - .235, o); const [a, b] = motif(60); for (const [m, at] of [[a, FIVE - .235], [b, FIVE - .12]]) { tone('horn', m, { ...o, at, v: .45, dur: .09 }); tone('trumpet', m + 12, { ...o, at, v: .4, dur: .09 }); } },
    tararam: (e, o) => tararam(o),
    powerend: (e, o) => { fx('sag', { ...o, v: .5 }); run('glock', 72, [5, 4, 3, 2, 1, 0], .06, { ...o, v: .18 }); },
    hurt: (e, o, w) => { fx('pop', { ...o, v: .6, rate: .7 }); fx('smack', { ...o, v: .55, rate: .8 }); say(w, 'oy', { ...o, gap: 0, at: .02, v: .85 }); run('pizz', 55, [3, 2, 1, 0], .07, { ...o, at: .08, v: .4 }); fx('tsyk.shh', { ...o, at: .25, v: .25 }); },
    bubble: (e, o) => { fx('blub', { ...o, v: .6 }); run('box', 72, [2, 1], .1, { ...o, at: .1, v: .25 }); },
    pop: (e, o, w) => { fx('pop', { ...o, v: .9 }); run('glock', 76, [0, 1, 2, 3], .045, { ...o, v: .3 }); say(w, 'ye', { ...o, gap: 0, at: .07, v: .7, rate: 1.08 }); },
    wipe: (e, o) => { band.duck(.3, 1, .4); fx('sag', { ...o, v: .7, rate: .8 }); const { chord } = band.here(), r = above(chord.root, 48); [[r + 7, 0], [r + 6, .2], [r + 5, .4]].forEach(([m, at]) => tone('horn', m, { ...o, at, v: .4, dur: at > .3 ? .5 : .13, slide: at > .3 ? .8 : 0 })); fx('boss.laugh', { ...o, at: .55, v: .4 }); },
    respawn: (e, o, w) => { fx('fwip', { ...o, v: .5, rate: .75 }); run('box', 67, [0, 1, 2, 3], .06, { ...o, v: .35 }); say(w, 'op', { ...o, at: .2, v: .5 }); },
    rewind: (e, o) => { band.duck(.15, .55, .2); fx('tape', { ...o, v: .8, loose: 0 }); },
    chase: (e, o) => { // погоня началась или отстала
      const { chord } = band.here(), r = above(chord.root, 36); if (e.on === false) { fx('sag', { ...o, v: .4 }); run('glock', 72, [0, 1, 2, 3, 4], .06, { ...o, at: .15, v: .25 }); return; }
      for (const i of [0, 1, 2]) { fx('tsyk.tsyts', { ...o, at: i * .16, v: .4 + i * .15, rate: .8 + i * .1 }); tone('timp', r, { ...o, at: i * .16, v: .5 + i * .15 }); } tone('horn', r + 24, { ...o, at: .48, v: .5, dur: .5, from: .8 }); tone('horn', r + 30, { ...o, at: .48, v: .4, dur: .5, from: .8 });
    },
    boss: (e, o, w, what) => {
      const { chord } = band.here(), r = above(chord.root, 36); if (/hit/.test(what)) { fx('slam', { ...o, v: .9 }); fx('boss.oy', { ...o, at: .04, v: .9 }); tone('timp', r, { ...o, v: .8 }); run('trumpet', 65, [0, 1, 2], .05, { ...o, at: .08, v: .3, dur: .15 }); }
      else if (/fall/.test(what)) { fx('blast', { ...o, v: .7 }); fx('boss.aah', { ...o, v: 1 }); fx('hey', { ...o, at: .5, v: .8 }); } else if (/laugh|miss/.test(what)) fx('boss.laugh', { ...o, v: .85 }); else { fx('boss.tsyts', { ...o, v: 1, wet: .3 }); tone('timp', r, { ...o, v: .8 }); tone('timp', r, { ...o, at: .2, v: .7 }); fx('hush', { ...o, at: .3, v: .4 }); }
    },
    // Меню
    move: (e, o) => { const t = tunes.menu = ((tunes.menu ?? 0) + ((e.dir ?? e.side ?? 1) < 0 ? 5 : 1)) % 6; fx('blockLo', { ...o, v: .35, rate: 1.2 }); run(bell(), 67, [t], 0, { ...o, v: .4 }); },
    choose: (e, o) => { fx('snap', { ...o, v: .6 }); const [a, b, c] = motif(67); [[a, 0], [b, .09], [c, .18]].forEach(([m, at]) => { tone('marimba', m, { ...o, at, v: .55 }); tone('glock', m + 12, { ...o, at, v: .2 }); }); run('uke', 60, [0, 1, 2, 3], .015, { ...o, at: .18, v: .3 }); },
    card: (e, o) => { fx('paper', { ...o, v: .6 }); run('pizz', 60, [0, 2], .07, { ...o, at: .05, v: .4 }); },
    count: (e, o) => { const n = e.n ?? 3, { chord } = band.here(); if (n > 0) { fx(n > 2 ? 'tomLo' : n > 1 ? 'tomMid' : 'tomHi', { ...o, v: .8 }); run('marimba', 60, [3 - Math.min(3, n)], 0, { ...o, v: .5 }); } else { fx('crash', { ...o, v: .4 }); fx('hey', { ...o, v: .7 }); run('trumpet', 60, [0, 1, 2, 3], .012, { ...o, v: .3, dur: .4 }); tone('timp', above(chord.root, 36), { ...o, v: .7 }); } },
    star: (e, o) => { const n = clamp(e.n ?? 1, 1, 6), { home } = band.here(), m = 72 + home + [0, 0, 4, 7, 12, 16, 19][n]; fx('pop', { ...o, v: .4, rate: 1 + n * .08 }); for (const [k, d] of [0, 7, 12].entries()) tone('glock', m + d, { ...o, at: k * .05, v: .45 - k * .1, wet: .35 }); tone('vibes', m, { ...o, v: .5, dur: .6 }); fx('ting', { ...o, v: .15 + n * .06, at: .08 }); },
  };

  function chant(at, o) { for (const [who, pan] of [['tara', -.35], ['ram', .35]]) { const base = who === 'tara' ? 68.8 : 54.7, k = motif(who === 'tara' ? 64 : 50)[0]; talked[who] = context.currentTime + at + .5; fx(`${who}.yell`, { ...o, pan, at, v: .95, loose: 0, rate: 2 ** ((k - base) / 12), wet: .3 }); } }
  // Огромный, смешной, радостный: удар, медь аккордом, тарелки, гонг, все кричат, а потом медь дразнится той же темой
  function tararam(o) {
    const since = context.currentTime - fiveAt, d = since < FIVE - .15 ? FIVE - since : 0, h = band.here(), c = h.chord, k = calm ? .75 : 1; if (since > FIVE + .25) { band.duck(.25, 1, .5); chant(0, o); }
    const hit = (name, at, v, more) => fx(name, { ...o, wet: .3, at: d + at, v: v * k, ...more }), sing = (on, m, at, v, dur, more) => tone(on, m, { ...o, wet: .3, at: d + at, v, dur, ...more });
    if (d) { fx('blast', { ...o, v: .6 * k }); fx('crash', { ...o, v: .4 * k }); } // в беге волна идёт сразу за ладонями: удар сразу, а «рам!» догоняет
    hit('blast', 0, 1, { loose: 0 }); hit('boom', 0, .7); hit('crash', 0, .7); hit('gong', 0, .4, { rate: 1.3 }); sing('timp', above(c.root, 36), 0, .8); sing('tuba', above(c.root, 33), 0, .6, .9, { from: .8 });
    for (const [on, low, v, dur] of [['horn', 53, .34, 1], ['trumpet', 65, .27, .95], ['choir', 60, .26, 1.1]]) for (let j = 0; j < 4; j++) sing(on, rung(c, low, j), 0, v, dur, { from: .8 });
    hit('hey', .02, .8); hit('hoo', .25, .5); say('tara', 'wow', { gap: 0, at: d + .62, v: .6, pan: -.3 }); say('ram', 'laugh', { gap: 0, at: d + .8, v: .6, pan: .3 });
    for (let i = 0; i < 14; i++) sing('glock', rung(c, 76, 9 - i * .6 | 0), .3 + i * .07, .2 * (1 - i / 20), undefined, { pan: Math.sin(i * 2) * .8 });
    motif(67).forEach((m, i) => { const at = .69 + i * .115, dur = i === 2 ? .4 : .08; sing('trumpet', m, at, .42, dur); sing('trumpet', rung(c, m - 9, 0), at, .26, dur); hit('march', at, .4); });
  }

  return {
    play(type, e = {}, { pan = 0 } = {}) {
      e ??= {}; const now = context.currentTime, boss = /^boss/.test(type), name = boss ? 'boss' : type, act = DO[name]; if (!act) return;
      const key = GAP[name] && e.hero !== undefined && name !== 'tararam' && name !== 'five' ? `${name}${e.hero}` : name; if (now - (last[key] ?? -9) < (GAP[name] ?? .02)) return; last[key] = now;
      trim = 10 ** ((LOUD[name] ?? 0) / 20); keep = name === 'tararam' || name === 'five'; act(e, { pan: Number.isFinite(pan) ? pan : 0 }, e.voice === 'ram' || e.voice === 'tara' ? e.voice : e.hero === 1 ? 'ram' : 'tara', boss ? `${type.slice(4)} ${e.what ?? ''} ${e.how ?? ''} ${e.kind ?? ''}`.toLowerCase() : ''); trim = 1; keep = false;
    },
    ending(f, k = 1) { trim = k * 10 ** ((LOUD.end ?? 0) / 20); keep = true; const r = f(); trim = 1; keep = false; return r; }, // концовке никто не мешает
    fx, tone, say, motif, names: Object.keys(DO), get stats() { return { live: live.length, most }; },
  };
}
