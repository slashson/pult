// Оркестр: ведёт песню по доле из игры, вводит слои с такта, бьёт вместе с препятствиями и всегда знает аккорд.
import { above, compile, rung } from './sound-score.js';
import { SONGS } from './sound-songs.js';
import { clamp } from './sound-dsp.js';

const AHEAD = .17;     // на столько секунд вперёд расставлены ноты
const LAG = .006;      // компрессор задерживает звук на 6 мс, ноты ставим раньше на столько же
const VOICES = 80;     // столько голосов музыки сразу, лишние тихие не берём
const BLANKET = [620, 1900, 3600, 7000, 13000, 20000, 20000]; // мир просыпается: чем больше слоёв, тем меньше одеяло
// Как кончается нота, секунд. Кого здесь нет, звенит до конца сам
const REL = { tuba: .04, horn: .06, trumpet: .05, flute: .06, clarinet: .05, whistle: .07, accordion: .045, fiddle: .07, strings: .1, choir: .12, ooh: .2, upright: .08, sbass: .025, acid: .025, clav: .04, organ: .035, saw: .06, synth: .08, pad: .35, epiano: .14, piano: .1, nylon: .3, steel: .13, uke: .12, vibes: .3 };
const HOLD = new Set(['tuba', 'horn', 'trumpet', 'flute', 'clarinet', 'whistle', 'accordion', 'fiddle', 'strings', 'choir', 'ooh', 'organ', 'saw', 'pad', 'sbass']); // тянутся: после перемотки входят с середины
const RIP = { horn: 5, trumpet: 4, tuba: 4, fiddle: 2, whistle: 2, strings: 2, saw: 7, clarinet: 3 }; // откуда подъезжает нота с ^
const EXTRA = ['tomHi', 'tomMid', 'tomLo', 'crash', 'hey', 'hoo', 'swell', 'blockHi', 'glock'];
const STAB = { brass: ['horn', 'trumpet', 'timp', 'crash', 'kickBig'], guitar: ['steel', 'palms', 'stomp', 'crash', 'fiddle'], rave: ['organ', 'saw', 'kickHouse', 'crash', 'boom'], grand: ['horn', 'trumpet', 'choir', 'timp', 'crash', 'kickBig'] };
const HARD = /wall|break|gong|gate|big|tararam|cage|cannon|boss|stone|shot|plukh/, LIGHT = /jump|gap|note|thorn|glide|bloom|pit/; // сила общего удара по виду препятствия

const scores = {}, score = id => scores[id] ??= compile(SONGS[id]);
export const needs = id => { const s = SONGS[id]; return [...new Set([...Object.values(s.band).map(b => b.on), ...EXTRA, s.note, ...(STAB[s.stab] ?? [])])]; };
export const forms = id => score(id).marks;

export function createBand(context, kit, out) {
  const node = (type, props, to) => { const n = new type(context, props); if (to) n.connect(to); return n; };
  const duckGain = node(GainNode, {}, out), blanket = node(BiquadFilterNode, { type: 'lowpass', frequency: 20000, Q: .5 }, duckGain), hall = node(ConvolverNode, {}, node(GainNode, { gain: .85 }, blanket));
  let deck = null, fading = [], voices = [], level = 6, wanted = null, beat = 0, solo = null, peakVoices = 0, rest = null;
  kit.when(['hall']).then(() => { hall.buffer = kit.get('hall'); });

  function strip(db, pan, wet, song) { // дорожка инструмента: громкость, место, эхо
    const input = node(GainNode, { gain: 10 ** (db / 20) }), side = node(StereoPannerNode, { pan }, song.dry), send = wet ? node(GainNode, { gain: wet }, song.wet) : null; input.connect(side); if (send) side.connect(send); return { input, all: [input, side, send].filter(Boolean) };
  }
  function open(id) {
    const song = SONGS[id], notes = score(id), d = { id, song, notes, spb: 60 / song.bpm, t0: null, cursor: 0, shift: 0, from: 0, dry: node(GainNode, { gain: song.gain }, blanket), wet: node(GainNode, { gain: song.gain }, hall), level: song.run ? 6 : level, turn: null, accents: [], hit: 0, spark: 0, count: 0, still: 0, off: 0, slips: 0, drift: 0, lat: 0, late: 0, jump: false };
    d.strips = notes.tracks.map(t => { const b = song.band[t]; return { on: b.on, as: b.as, name: t, lo: [b.layer ?? 0].flat()[0], hi: [b.layer ?? 0].flat()[1] ?? 9, ...strip(b.db, b.pan ?? 0, b.wet ?? 0, d) }; });
    d.guest = strip(-9, 0, .3, d); d.tutti = strip(-4.5, 0, .2, d); kit.want(needs(id), true); return d;
  }

  /* ---------- одна нота ---------- */
  function sing(d, on, to, { at, dur = .3, v = 1, m = -1, s = '', h = 0, skip = 0, rel = REL[on], b = null }) {
    const zones = kit.get(on); if (!zones) return; const now = context.currentTime;
    voices = voices.filter(x => x.end > now); if (voices.length >= VOICES && v < .8) return;
    let zone, rate = 1; if (m < 0) { zone = zones[Math.floor(h * 97) % zones.length]; rate = 1 + (h - .5) * .03; } else { zone = zones[0]; for (const z of zones) if (Math.abs(z.midi - m) < Math.abs(zone.midi - m)) zone = z; rate = 2 ** ((m - zone.midi) / 12); }
    const source = node(AudioBufferSourceNode, { buffer: zone.buffer, playbackRate: rate }), gain = node(GainNode, { gain: v }, to.input), whole = zone.buffer.duration / rate, offset = skip * rate; if (skip >= whole - .05) return; source.connect(gain);
    let end = at + whole - skip; if (skip) { gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(v, at + .03); }
    if (s.includes('^') && !skip) { const r = source.playbackRate, k = 2 ** (-(RIP[on] ?? 2) / 12); r.setValueAtTime(rate * k, at); r.exponentialRampToValueAtTime(rate, at + .085); }
    if (rel && m >= 0) { const stop = at + Math.max(.04, dur); if (stop < end) { gain.gain.setTargetAtTime(0, stop, rel); if (s.includes('~')) { source.playbackRate.setValueAtTime(rate, stop - .06); source.playbackRate.exponentialRampToValueAtTime(rate * .75, stop + .14); } end = Math.min(end, stop + rel * 7); } }
    source.start(at, offset); source.stop(end + .01); const voice = { source, gain, at, end, d, b }; voices.push(voice); peakVoices = Math.max(peakVoices, voices.length); source.onended = () => { source.disconnect(); gain.disconnect(); };
  }

  /* ---------- место в песне ---------- */
  const timeOf = (d, b) => d.t0 + b * d.spb, beatAt = (d, t) => (t - d.t0) / d.spb;
  const place = (d, b) => { const { beats, loop } = d.notes; return b < beats ? b : loop + (b - beats) % (beats - loop); };
  function chordAt(d, b) { const list = d.notes.chords, p = place(d, Math.max(0, b)); let lo = 0, hi = list.length - 1; while (lo < hi) { const mid = lo + hi + 1 >> 1; if (list[mid].b <= p + .02) lo = mid; else hi = mid - 1; } return list[lo]; }
  function aim(d, b) { // курсор на первую ноту не раньше доли b
    const { notes } = d.notes, p = place(d, b); d.shift = b - p; let lo = 0, hi = notes.length; while (lo < hi) { const mid = lo + hi >> 1; if (notes[mid].b < p - .001) lo = mid + 1; else hi = mid; } d.cursor = lo; d.hit = d.accents.findIndex(a => a.beat >= b - .001); if (d.hit < 0) d.hit = d.accents.length; d.spark = Math.ceil(b * 4) / 4; d.count = b < 0 ? Math.ceil(b - .01) : 0;
  }
  function hush(d, now, all) { // all: погасить всё, иначе только то, что ещё не началось. Вернёт долю первой снятой ноты
    let first = Infinity; voices = voices.filter(v => { if (v.d !== d || !all && v.at <= now + .004) return true; if (v.at > now + .004 && v.b !== null) first = Math.min(first, v.b); v.gain.gain.cancelScheduledValues(now); if (v.at > now + .004) v.source.stop(0); else { v.gain.gain.setTargetAtTime(0, now, .012); v.source.stop(now + .09); } return false; }); return first;
  }
  function land(d, b, now, jump) { // встать на долю b: дальний прыжок гасит всё и подхватывает тянущиеся ноты, близкий только сдвигает
    const cut = hush(d, now, jump), from = jump ? b : Math.max(b, Number.isFinite(cut) ? cut : d.sung + .001); d.t0 = now + d.lat - b * d.spb; d.drift = 0; aim(d, from); d.sung = from; if (!jump) return;
    const p = place(d, b), { notes } = d.notes; for (let i = d.cursor - 1; i >= 0 && notes[i].b > p - 8; i--) { const n = notes[i], st = d.strips[n.t]; if (HOLD.has(st.on) && n.b + n.d > p + .5 && allowed(d, st, b)) sing(d, st.on, st, { at: now + .01, dur: (n.b + n.d - p) * d.spb, v: n.v, m: n.m, h: n.h, skip: (p - n.b) * d.spb }); }
  }

  /* ---------- слои ---------- */
  const levelAt = (d, b) => d.turn && b >= d.turn.beat - .03 ? d.turn.to : d.level;
  const allowed = (d, st, b) => { if (solo && solo !== st.name) return false; if (d.song.run) return true; const l = levelAt(d, b); return l >= st.lo && l <= st.hi; };
  const cover = (d, to, at, tau) => { const f = blanket.frequency; f.cancelScheduledValues(at); f.setTargetAtTime(d.song.run ? 20000 : BLANKET[clamp(Math.round(to), 0, 6)], at, tau); };
  function layers(n) {
    level = clamp(Math.round(n), 0, 6); const d = deck; if (!d || d.song.run || (d.turn?.to ?? d.level) === level) return;
    if (d.t0 === null || d.still > .1) { d.level = level; d.turn = null; cover(d, level, context.currentTime, .05); return; }
    const now = beatAt(d, context.currentTime + d.lat), from = levelAt(d, now), bar = (Math.floor((now + .45) / 4) + 1) * 4; d.level = from; d.turn = { beat: bar, to: level, from }; cover(d, level, Math.max(context.currentTime, timeOf(d, bar) - LAG), level > from ? .12 : .3);
    if (level > from && !solo) greet(d, from, level, bar, bar - now);
  }
  function greet(d, from, to, bar, room) { // приветствие слоя: в последнюю долю перед тактом
    const at = b => Math.max(context.currentTime + .005, timeOf(d, bar + b) - LAG), next = chordAt(d, bar), lead = d.strips.find(s => s.name === 'lead') ?? d.strips.find(s => s.name === 'horns'), bass = d.strips.find(s => s.as === 'bass'), say = (on, b, o) => { if (-b < room - .02) sing(d, on, d.guest, { at: at(b), ...o }); };
    const five = above(next.home + 7, 67);
    if (from < 1) { ['tomHi', 'tomHi', 'tomMid', 'tomMid', 'tomLo', 'tomLo'].forEach((n, i) => say(n, i * .25 - 1.5, { v: .35 + i * .11, h: i / 7 })); say('crash', 0, { v: .5 }); }
    if (from < 2 && to >= 2 && bass) { const root = above(next.root, 31) - (above(next.root, 31) > 38 ? 12 : 0) + (bass.on === 'upright' ? 0 : 12); [-5, -3, -2, -1].forEach((n, i) => say(bass.on, i * .25 - 1, { m: root + n, dur: .1, v: .6 + i * .12 })); }
    if (from < 3 && to >= 3) for (let i = 0; i < 9; i++) say(d.song.note, i * .11 - 1, { m: rung(next, 62, i), v: .2 + i * .045, dur: .2 });
    if (from < 4 && to >= 4 && lead) { say(lead.on, -1, { m: five, dur: d.spb * .45, v: .7 }); say(lead.on, -.5, { m: five + 5, dur: d.spb * .5, v: .85 }); }
    if (from < 5 && to >= 5) { for (const j of [0, 1, 2]) say('horn', -.5, { m: rung(next, 55, j), dur: d.spb * .9, v: .4, s: '^' }); say('hey', 0, { v: .7, h: .3 }); say('crash', 0, { v: .8 }); }
    if (from < 6 && to >= 6) { say('hoo', -1.5, { v: .55 }); for (let i = 0; i < 12; i++) say('glock', i * .125 - 1.5, { m: rung(next, 77, i), v: .12 + i * .02 }); }
  }

  /* ---------- удары вместе с препятствием, искры куража ---------- */
  function tutti(d, a, at) {
    const c = chordAt(d, a.beat), kind = String(a.kind ?? ''), hard = HARD.test(kind), power = hard ? 1 : LIGHT.test(kind) ? .5 : .75, long = d.spb * (hard ? .8 : .42), put = (on, m, v, o) => sing(d, on, d.tutti, { at, m, v: v * power, dur: long, h: a.beat * .13 % 1, ...o }), list = { brass: [['horn', 55, 3, .5], ['trumpet', 65, 3, .42]], guitar: [['steel', 52, 5, .5], ['fiddle', 67, 2, .4]], rave: [['organ', 58, 4, .45], ['saw', 67, 3, .4]], grand: [['horn', 55, 3, .45], ['trumpet', 66, 3, .42], ['choir', 60, 3, .4]] }[d.song.stab] ?? [];
    for (const [on, low, n, v] of list) for (let j = 0; j < n; j++) put(on, rung(c, low, j), v, { at: at + (on === 'steel' ? j * .006 : 0), s: hard && on !== 'steel' ? '^' : '' });
    if (d.song.stab === 'guitar') { put('palms', -1, .9); put('stomp', -1, 1); } else if (d.song.stab === 'rave') put('kickHouse', -1, .8); else { put('timp', above(c.root, 38), .9); if (hard) put('kickBig', -1, .8); }
    if (hard) put('crash', -1, .55);
  }

  function schedule(d, now, power) {
    const { notes, beats, loop } = d.notes, edge = now + AHEAD, limit = d.off ? -1 : edge, first = now + .002;
    for (let guard = 0; guard < 600; guard++) {
      if (d.cursor >= notes.length) { d.shift += beats - loop; d.cursor = 0; while (notes[d.cursor].b < loop - .02) d.cursor++; }
      const n = notes[d.cursor], b = n.b + d.shift, at = timeOf(d, b) - LAG; if (at >= limit) break; d.cursor++; d.sung = Math.max(d.sung ?? b, b); const st = d.strips[n.t]; if (!allowed(d, st, b)) continue;
      const late = first - at; if (late > .07 && !HOLD.has(st.on) || late > n.d * d.spb) continue; // нас долго не звали: пропущенное не догоняем
      sing(d, st.on, st, { at: Math.max(first, at), dur: n.d * d.spb - Math.max(0, late), v: n.v, m: n.m, s: n.s, h: n.h, b, rel: st.as === 'stab' && st.on === 'steel' ? .05 : REL[st.on] });
    }
    for (; d.song.run && d.count < 0 && timeOf(d, d.count) - LAG < limit; d.count++) if (d.count >= -4) sing(d, 'blockHi', d.guest, { at: Math.max(first, timeOf(d, d.count) - LAG), v: 1.5 }); // палочки: раз, два, три, четыре
    for (; d.hit < d.accents.length; d.hit++) { const a = d.accents[d.hit], at = timeOf(d, a.beat) - LAG; if (at >= limit) break; if (at > first - .05 && !solo) tutti(d, a, Math.max(first, at)); }
    if (power > .02 && !solo) for (; timeOf(d, d.spark) - LAG < limit; d.spark += .25) { const i = Math.round(d.spark * 4), at = timeOf(d, d.spark) - LAG; if (at > first) sing(d, 'glock', d.guest, { at, m: rung(chordAt(d, d.spark), 77, [0, 2, 1, 3, 2, 4, 3, 5][i & 7]), v: (i & 3 ? .11 : .18) * power }); } else d.spark = Math.ceil(beatAt(d, edge) * 4) / 4;
    if (d.turn && beatAt(d, now) > d.turn.beat) { d.level = d.turn.to; d.turn = null; }
  }
  function drop(d, now, fade) { for (const g of [d.dry, d.wet]) { g.gain.cancelScheduledValues(now); g.gain.setValueAtTime(g.gain.value, now); g.gain.setTargetAtTime(0, now, fade / 4); } d.off = now + fade; fading.push(d); }

  const where = (id, song, b, chord) => ({ id, song, beat: b, chord, spb: 60 / song.bpm, home: chord.home, minor: chord.sad });

  return {
    // Песня меняется сразу: старая гаснет, новая встаёт на ту долю, которую назовёт update
    song(id, { accents } = {}) {
      id = SONGS[id] ? id : null; const now = context.currentTime, hits = accents ? [...accents].filter(a => Number.isFinite(a?.beat)).sort((a, b) => a.beat - b.beat) : [];
      if (id !== wanted) { if (deck) drop(deck, now, id ? .5 : .9); wanted = id; rest = null; deck = id ? open(id) : null; if (deck) cover(deck, level, now, .05); }
      if (deck && (accents || !deck.accents.length)) { deck.accents = hits; if (deck.t0 !== null) aim(deck, Math.max(deck.sung ?? 0, 0) + .001); }
    },
    get name() { return wanted; },
    layers,
    seek(b) { beat = b; if (deck) deck.jump = true; },
    update(dt, b, power, latency) {
      const now = context.currentTime, d = deck; fading = fading.filter(f => { if (now < f.off + .3) return true; hush(f, now, true); for (const st of [...f.strips, f.guest, f.tutti]) for (const n of st.all) n.disconnect(); f.dry.disconnect(); f.wet.disconnect(); return false; });
      if (!d) { beat = b; return; }
      d.lat = latency; const moved = Math.abs(b - beat) > 1e-6; beat = b; d.still = moved ? 0 : d.still + dt;
      if (!moved && (d.still > .1 || dt === 0) && d.t0 !== null) { if (d.still > .1) d.jump = d.jump || beatAt(d, now + latency) - b > .4; return; } // доля стоит: ждём, ничего не копим
      if (d.t0 === null || d.jump) { d.jump = false; land(d, b, now, true); }
      const err = (b - beatAt(d, now + latency)) * d.spb; d.late = err; // секунд: плюс, игра впереди музыки
      if (Math.abs(err) > .09) { if (++d.slips > 2 || Math.abs(err) > .3) { land(d, b, now, Math.abs(err) > .45); d.slips = 0; } } else { d.slips = 0; d.drift += (err - d.drift) * (1 - Math.exp(-dt / .35)); const max = (.008 + .5 * Math.abs(d.drift)) * dt, slew = clamp(d.drift * dt * 2.5, -max, max); if (Math.abs(d.drift) > .0015) { d.t0 -= slew; d.drift -= slew; } }
      schedule(d, now, power);
    },
    stop(fade = .4, chord = null) { const h = this.here(); if (deck) drop(deck, context.currentTime, fade); deck = null; wanted = null; rest = chord ? { ...h, chord, minor: chord.minor } : h; }, // тональность после концовки остаётся прежней
    // Песня ждёт за дверью, пока звучит концовка: до until её не слышно
    hold(until) { const now = context.currentTime; if (!deck || until < now + .1) return; for (const g of [deck.dry, deck.wet]) { g.gain.setValueAtTime(0, now); g.gain.setValueAtTime(0, until); g.gain.linearRampToValueAtTime(deck.song.gain, until + .5); } },
    duck(depth, seconds, back = .35) { const g = duckGain.gain, now = context.currentTime; g.cancelScheduledValues(now); g.setValueAtTime(g.value, now); g.setTargetAtTime(depth, now, .03); g.setTargetAtTime(1, now + seconds, back); },
    // Где мы сейчас: песня, доля, аккорд, тоника и лад. Нет песни: фа мажор, как на карте
    here(at = 0) { const d = deck; if (!d && rest) return rest; if (!d || d.t0 === null) { const s = SONGS[wanted] ?? SONGS.map; return where(wanted, s, beat, score(wanted ?? 'map').chords[0]); } const b = beatAt(d, context.currentTime + d.lat) + at / d.spb; return where(d.id, d.song, b, chordAt(d, b)); },
    solo(name) { solo = name; },
    get stats() { return { voices: voices.length, most: peakVoices, decks: fading.length + !!deck, late: deck?.late ?? 0, level: deck?.level }; },
  };
}
