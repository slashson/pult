// Музыка «Потеряшек». Всё записано в до (погоня в до миноре), тональность задаёт key.
// Главный напев: соль–ми–ре, соль–фа–ми, соль–ля–соль. Два носка прыгают с одного места, привязанные ниткой, каждый раз выше.
// Запись мелодии: нота/длина в долях, «-» пауза, «|» такт. Затакт записан в конце предыдущего такта.

const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], maj9: [0, 4, 11, 14, 7], m9: [0, 3, 10, 14, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], dim7: [0, 3, 6, 9] };
const pitch = (letter, sign) => STEPS[letter] + (sign === '#' ? 1 : sign === 'b' ? -1 : 0);

function chord(text) {
  const [, l, s, kind, , bl, bs] = text.match(/^([A-G])([#b]?)([a-z0-9]*)(\/([A-G])([#b]?))?$/), root = pitch(l, s) % 12;
  return { text, root, bass: bl ? pitch(bl, bs) : root, tones: KINDS[kind].map(i => (root + i + 12) % 12), kind };
}
function tune(text) {
  return text.trim().split('|').map(bar => {
    let beat = 0; const notes = [];
    for (const token of bar.trim().split(/\s+/)) {
      const [name, long] = token.split('/'), dur = +long, m = name.match(/^([A-G])([#b]?)(\d)$/);
      if (m) notes.push({ beat, dur, midi: 12 * (+m[3] + 1) + pitch(m[1], m[2]) });
      beat += dur;
    }
    return { notes, beats: beat };
  });
}
const part = (chords, lead, counter) => ({ chords: chords.split('|').map(b => b.trim().split(/\s+/).map(chord)), lead: tune(lead), counter: counter && tune(counter) });

const hash = (a, b = 0, c = 0) => { let h = Math.imul(a + 17, 374761393) + Math.imul(b + 5, 668265263) + Math.imul(c + 3, 2147483647 / 3 | 0) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// Аккорд поближе к center: голоса соседних аккордов сами идут плавно. Основной тон оставляем басу
function voicing(c, center, count = 3) {
  const list = c.tones.length > count ? c.tones.filter(p => p !== c.root) : c.tones;
  return list.slice(0, count).map(p => { let m = center - 6 + ((p - center + 6) % 12 + 12) % 12; return m; }).sort((a, b) => a - b);
}
const low = (p, floor) => floor + ((p - floor) % 12 + 12) % 12; // этот звук не ниже floor

/* ---------- аккомпанемент. b: { bar, pass, section, chords, next, at(beat), add(голос, доля, нота, длина, сила) } ---------- */

function bathBand(b) {
  const { add, at, bar, pass, section: s } = b;
  for (const beat of [0, 2]) { const c = at(beat); add('bass', beat, low(beat && b.chords.length < 2 ? (c.tones[2] ?? c.root) : c.bass, 33), .9, .8); }
  if (s === 'C') { for (let i = 0; i < 8; i++) { const c = at(i / 2), v = voicing(c, 62, 3); add('marimba', i / 2, [v[0], v[1], v[2], v[1] + 12, v[2], v[1], v[2], v[1]][i], .5, .34 + (i % 4 ? 0 : .08)); } }
  else for (const beat of [1, 3]) voicing(at(beat), 60, 2).forEach((m, i) => add('chop', beat, m, .35, .42 - i * .06));
  if (s === 'B' || s === 'C') for (let i = 0; i < 8; i++) add('shaker', i / 2, 0, 0, i % 2 ? .5 : .24);
  if (s === 'B') { add('wood', 1.5, 0, 0, .35); if (bar % 2) add('wood', 3.5, 0, 0, .28); }
  // Капли падают где придётся, но всегда в аккорд
  for (let i = 0; i < 16; i++) if (hash(bar, i, pass) < (s === 'C' ? .13 : .08)) { const c = at(i / 4), t = c.tones[hash(i, bar, 9) * c.tones.length | 0]; add('drip', i / 4, low(t, 72), 0, .3 + .35 * hash(i, 4, bar)); }
}

function balconyBand(b) {
  const { add, at, bar, pass, section: s } = b, c = at(0), v = voicing(c, 60, 3);
  add('bass', 0, low(c.bass, 33), 2.6, .75); if (bar % 4 === 3) add('bass', 2, low(c.tones[2], 33), .9, .5);
  v.forEach((m, i) => add('pad', 0, m, 2.95, .5 - i * .05));
  const up = voicing(c, 74, 3);
  if (s === 'A' && !(pass % 2)) { add('box', 1, up[0], 1, .3); add('box', 2, up[1], 1, .26); if (bar % 2) add('box', 2.5, up[2], 1, .22); }
  else [0, 1, 2, 1, 2].forEach((k, i) => add('box', .5 + i * .5, up[k] + (i === 4 ? 12 : 0), .8, .28 - .02 * i));
  if (bar % 4 === 0) add('air', 0, 0, 0, .9);
  if (s === 'B') { add('sweep', 1, 0, 0, .3); add('sweep', 2, 0, 0, .22); }
}

function roomBand(b) {
  const { add, at, bar, pass, section: s, next } = b, two = b.chords.length > 1;
  // Шагающий бас: в последнюю долю подходит к следующему аккорду на полтона
  const step = (beat, m, k = .8) => add('bass', beat, m, .92, k);
  const a = at(0), c = at(2), r1 = low(a.bass, 31), r2 = low(c.bass, 31), to = low(next.bass, 31);
  step(0, r1, .9); step(1, two ? r2 + (r2 > r1 ? -1 : 1) : low(a.tones[1], 31), .7); step(2, two ? r2 : low(a.tones[2], 31), .85);
  step(3, hash(bar, pass, 2) < .5 ? to + 1 : to - 1 < 29 ? to + 1 : to - 1, .7);
  // Левая рука отвечает мелодии коротко, каждый раз в новом месте
  const hits = [[0, 1.5], [1.5, 3], [.5, 2.5], [1, 2.5]][hash(bar, pass, 5) * 4 | 0];
  for (const beat of hits) voicing(at(beat), 58, 3).forEach((m, i) => add('comp', beat, m, beat % 1 ? .4 : .9, .4 - i * .03));
  for (let i = 0; i < 4; i++) { add('sweep', i, 0, 0, i % 2 ? .42 : .3); if (i % 2) { add('brush', i, 0, 0, .55); if (s !== 'A') add('ride', i + .5, 0, 0, .3); } if (s !== 'A') add('ride', i, 0, 0, .4); }
  if (bar % 8 === 7) { add('brush', 2.5, 0, 0, .4); add('brush', 3.5, 0, 0, .5); }
}

function chaseBand(b) {
  const { add, at, bar, section: s } = b;
  const stop = s === 'C' && bar % 4 < 2; // замерли, прислушались
  for (let i = 0; i < 4; i++) {
    const c = at(i), v = voicing(c, 60, 3);
    if (stop) { if (i % 2 === 0) { add('tuba', i, low(c.root, 38), .3, .8); add('kick', i, 0, 0, .7); } else add('wood', i + .5, 0, 0, .5); continue; }
    add('tuba', i, low(i % 2 ? c.tones[2] : c.bass, 38), .34, i % 2 ? .62 : .85);
    v.forEach(m => add('chop', i + .5, m, .25, .46));
    if (i % 2 === 0) add('kick', i, 0, 0, .6);
    add('snare', i + .5, 0, 0, i % 2 ? .6 : .4); if (s !== 'A' && i === 3) { add('snare', i + .25, 0, 0, .25); add('snare', i + .75, 0, 0, .3); }
    if (s === 'D') add('wood', i, 0, 0, i % 2 ? .3 : .42);
  }
}

function homeBand(b) {
  const { add, at, bar, section: s } = b;
  for (let i = 0; i < 8; i++) { const c = at(i / 2), v = voicing(c, 60, 3); if (i === 0 || (i === 4 && b.chords.length > 1)) add('bass', i / 2, low(c.bass, 33), b.chords.length > 1 ? 1.9 : 3.8, .7); add('comp', i / 2, [v[0], v[1], v[2], v[1], v[0] + 12, v[2], v[1], v[2]][i], 1.4, i % 4 ? .3 : .4); }
  for (const beat of b.chords.length > 1 ? [0, 2] : [0]) voicing(at(beat), 62, 3).forEach(m => add('pad', beat, m, 4 / b.chords.length - .05, s === 'B' ? .55 : .38));
  if (bar % 8 === 7) voicing(at(2), 86, 3).forEach((m, i) => add('box', 2 + i / 4, m, 1, .2));
}

// Кухня: контрабас шагает, ложки отстукивают, крышка закрывает слабые доли, кастрюли поддакивают
function kitchenBand(b) {
  const { add, at, bar, pass, section: s, next } = b, two = b.chords.length > 1, a = at(0), c = at(2), i8 = bar % 8;
  if (s === 'C') { // напев у контрабаса, посуда отвечает в паузах
    add('pan', 0, 0, 0, .7); add('lid', 1, 0, 0, .5); add('lid', 3, 0, 0, .5);
    if (i8 === 3) { [0, .5, 1, 1.25, 1.5, 1.75].forEach((beat, i) => add('spoons', beat, 0, 0, .3 + .07 * i)); return; } // тут напев молчит две доли: дробь
    if (i8 === 6) { for (let i = 0; i < 4; i++) add('spoons', 2 + i / 2, 0, 0, .3 + .08 * i); return; }
    [2, 2.25, 2.5, 3].forEach((beat, i) => add('spoons', beat, 0, 0, [.6, .3, .45, .6][i])); voicing(c, 72, 2).forEach((m, i) => add('chop', i8 % 2 ? 2.5 : 3, m, .3, .5 - i * .08));
    return;
  }
  const r1 = low(a.bass, 31), r2 = low(c.bass, 31), to = low(next.bass, 31), step = (beat, m, k) => add('bass', beat, m, .8, k);
  if (s === 'D' && i8 > 5) { // «стук-стук-стук, кто там»: все бьют вместе с мелодией
    const hits = i8 === 6 ? [0, 1, 1.5, 2, 3] : [1, 2]; for (const beat of hits) { add('spoons', beat, 0, 0, .6); if (beat % 1 === 0) { add('pan', beat, 0, 0, .7); add('bass', beat, low(beat === 1 && i8 === 7 ? a.root : at(beat).bass, 31), .4, .85); } }
    if (i8 === 7) add('crash', 2, 0, 0, .55); return;
  }
  step(0, r1, .9); step(1, two ? r2 + (r2 > r1 ? -1 : 1) : low(a.tones[1], 31), .7); step(2, two ? r2 : low(a.tones[bar % 2 ? 3 : 2] ?? a.tones[2], 31), .85); step(3, to + (hash(bar, pass, 3) < .5 || to < 32 ? 1 : -1), .72);
  if (hash(bar, pass, 6) < .4) add('bass', 3.5, to + 12, .3, .4);
  add('pan', 0, 0, 0, .55); if (s === 'B') add('pan', 2.5, 0, 0, .35);
  add('lid', 1, 0, 0, .6); add('lid', 3, 0, 0, .6); add('lid', 1.5, 0, 0, .24); add('lid', 3.5, 0, 0, .28);
  for (const beat of [[.5, 2, 2.5], [0, .5, 2.5], [.5, 1.5, 2.5], [.5, 2, 2.25, 2.5]][hash(bar, pass, 7) * 4 | 0]) add('spoons', beat, 0, 0, beat % 1 ? .5 : .36);
  for (const beat of [[1.5], [1.5, 3.5], [.5, 3], [2.5]][hash(bar, pass, 5) * 4 | 0]) voicing(at(beat), 62, 3).forEach((m, i) => add('chop', beat, m, .3, .42 - i * .04));
  if (i8 === 0) add('crash', 0, 0, 0, .35);
}

// Ночник: подушки держат, пульс ровно дышит, вверху загораются звёзды
function dreamBand(b) {
  const { add, at, bar, pass, section: s } = b, c = at(0), v = voicing(c, 62, 3), root = low(c.bass, 36);
  v.forEach((m, i) => add('glow', 0, m, 3.7, .5 - i * .05)); if (s === 'C') add('glow', 0, low(c.root, 48), 3.7, .35);
  for (let i = 0; i < 8; i++) add('pulse', i / 2, i % 4 === 3 ? root + 7 : root, .45, [.8, .3, .46, .34, .62, .3, .46, .36][i], false);
  add('bass', 0, root, 1.8, .5); if (bar % 2) add('bass', 2.5, low((c.root + 7) % 12, 36), 1.2, .32);
  if (s === 'B' || s === 'C') [0, 1, 2, 1].forEach((k, i) => add('stars', i + .5, voicing(c, 77, 3)[k], .5, .3 - i * .03));
  for (let i = 0; i < 8; i++) if (hash(bar, i, pass + 40) < .11) { const t = c.tones[1 + hash(i, bar, 41) * (c.tones.length - 1) | 0]; add('stars', i / 2 + .25, low(t, 84), 1, .16 + .14 * hash(i, 42, bar)); }
  if (bar % 4 === 0) add('air', 0, 0, 0, .8);
}

// Молоко: тарантелла на шесть восьмых. Бас скачет, смычки пилят, пузыри лопаются всё чаще
function floodBand(b) {
  const { add, at, bar, pass, section: s } = b, c = at(0), v = voicing(c, 60, 3), i8 = bar % 8, root = low(c.bass, 38);
  add('bass', 0, root, 1.6, .9); add('bass', 3, s === 'C' ? root : low(c.tones[2], 38), 1.6, .75); add('bass', 5, root, .8, .5);
  if (s === 'B') { add('bow', 0, low(c.root, 50), 5.6, .5 + .3 * (i8 % 2)); v.slice(1).forEach(m => add('bow', 0, m, 5.6, .32 + .2 * (i8 % 2))); }
  else for (const beat of s === 'D' ? [0, 3] : [1, 2, 4, 5]) v.slice(0, 2).forEach((m, i) => add(s === 'D' ? 'bow' : 'chop', beat, m, s === 'D' ? 2.4 : .7, (beat % 3 === 2 ? .36 : .48) - i * .04));
  add('pan', 0, 0, 0, .75); add('pan', 3, 0, 0, .5); if (s !== 'D') add('lid', 3, 0, 0, .5);
  for (let i = 0; i < 6; i++) add('shaker', i, 0, 0, i % 3 ? .3 : .55);
  if (s === 'C' || i8 === 7) for (const beat of [3, 4, 5]) add('spoons', beat, 0, 0, .3 + .1 * (beat - 3)); else add('spoons', 5, 0, 0, .32);
  if (i8 === 0) add('crash', 0, 0, 0, .4);
  for (let i = 0; i < 6; i++) if (hash(bar, i, pass + 60) < (s === 'C' ? .08 + i8 * .06 : .12)) add('glug', i, low(c.tones[hash(i, bar, 61) * c.tones.length | 0], 62 + (s === 'C' ? i8 : 0)), 0, .4 + .4 * hash(i, 62, bar));
}

/* ---------- темы ----------
   mix: голос → [инструмент, громкость, место слева-справа, отзвук, длина затухания]
   lead: кто поёт мелодию в части s на круге pass; можно двоим, третье число это сдвиг в полутонах */
export const TUNES = {
  bath: {
    key: 2, meter: 4, bpm: 108, swing: .54, gain: 0.47, form: 'ABDC', band: bathBand,
    mix: { pizz: ['pizz', .46, -.18, .22, .12], marimba: ['marimba', .5, .25, .25, .1], sneak: ['reed', .2, -.1, .2, .05], flute: ['flute', .25, .05, .4, .1], bass: ['bass', .38, 0, .06, .08], chop: ['pizz', .4, .3, .2, .05], shaker: ['shaker', .26, .35, .1], wood: ['wood', .16, -.4, .25], drip: ['drip', .2, -.45, .7] },
    lead: (s, pass) => s === 'B' ? pass % 2 ? [['marimba', 1, 0]] : [['sneak', .9, -12], ['pizz', .5, 0]] : s === 'C' ? [['flute', 1, 0]] : s === 'D' ? [['pizz', .9, 0], ['marimba', .6, 12]] : pass % 2 ? [['marimba', 1, 0]] : [['pizz', 1, 0]],
    counter: pass => pass % 2 ? 'pizz' : 'marimba',
    parts: {
      A: part('C | G7 | Am | G7 | C | F | Dm7 G7 | C',
        'E5/1 D5/1 -/1.5 G4/.5 | F5/1 E5/1 -/1.5 G4/.5 | A5/1 G5/.5 E5/.5 C5/1 -/1 | D5/2 -/1.5 G4/.5 | E5/1 D5/1 -/1.5 G4/.5 | F5/1 E5/1 -/1.5 G4/.5 | A5/.5 G5/.5 F5/1 D5/1 B4/1 | C5/2 -/2',
        '-/2 E4/.5 G4/.5 C5/.5 -/.5 | -/2 D4/.5 F4/.5 B4/.5 -/.5 | -/3 A4/.5 C5/.5 | -/2 B4/.5 A4/.5 G4/.5 F4/.5 | -/2 G4/.5 E4/.5 C4/.5 -/.5 | -/2 A4/.5 F4/.5 C4/.5 -/.5 | -/4 | -/1 G5/.5 E5/.5 C5/1 -/1'),
      B: part('Am | E7 | Am | D7 | F | C | D7 | G7',
        'A4/.5 -/.5 C5/.5 -/.5 E5/1 C5/.5 A4/.5 | G#4/.5 -/.5 B4/.5 -/.5 E5/1.5 -/.5 | A4/.5 -/.5 C5/.5 -/.5 E5/.5 F5/.5 E5/.5 C5/.5 | D5/1 F#5/1 A5/1.5 -/.5 | A5/.5 G5/.5 F5/1 C5/1 A4/1 | G5/.5 F5/.5 E5/1 C5/1 G4/1 | F#4/.5 A4/.5 C5/.5 D5/.5 F#5/1 E5/.5 D5/.5 | G5/1 D5/.5 B4/.5 G4/1 -/.5 G4/.5'),
      D: part('C | G7 | Am | G7 | C | F | Dm7 G7 | C',
        'E5/1 D5/.5 C5/.5 E5/.5 C5/.5 -/.5 G4/.5 | F5/1 E5/.5 D5/.5 F5/.5 D5/.5 -/.5 G4/.5 | A5/.5 B5/.5 A5/.5 G5/.5 E5/.5 C5/.5 A4/.5 -/.5 | D5/.5 E5/.5 D5/.5 B4/.5 G4/1 -/.5 G4/.5 | E5/1 D5/.5 C5/.5 G5/.5 E5/.5 -/.5 G4/.5 | F5/1 E5/.5 D5/.5 C5/.5 A4/.5 -/.5 G4/.5 | A5/.5 G5/.5 F5/.5 E5/.5 D5/.5 F5/.5 B4/.5 D5/.5 | C5/1 G4/.5 E4/.5 C4/1 -/1'),
      C: part('F | G | Em | Am | Dm7 | G7 | C | G7',
        'A5/3 G5/.5 F5/.5 | G5/2 D5/2 | G5/3 F5/.5 E5/.5 | E5/2 C5/2 | F5/1.5 E5/.5 D5/1 A4/1 | B4/1 D5/1 F5/1 D5/1 | E5/2 G5/2 | D5/.5 -/.5 B4/.5 -/.5 G4/1 -/.5 G4/.5'),
    },
  },
  balcony: {
    key: -2, meter: 3, bpm: 92, swing: .5, gain: 0.44, form: 'AB', band: balconyBand,
    mix: { vibes: ['vibes', .37, -.12, .5, .35], flute: ['flute', .24, .15, .55, .16], box: ['box', .4, .35, .55, .3], pad: ['pad', .2, 0, .5, .3], bass: ['bass', .34, 0, .12, .16], air: ['air', .07, .2, .5], sweep: ['sweep', .13, -.3, .3] },
    lead: (s, pass) => (s === 'A') === !(pass % 2) ? [['vibes', 1, 0]] : [['flute', 1, 0], ['vibes', .35, -12]],
    parts: {
      A: part('Cmaj7 | Am7 | Dm7 | G7 | Fmaj7 | Em7 | Dm7 | G7 | Cmaj7 | C7 | Fmaj7 | Fm6 | Em7 | A7 | Dm7 | G7',
        'E5/2 D5/1 | G4/2 G4/1 | F5/2 E5/1 | G4/2 G4/1 | A5/2 G5/1 | E5/2 B4/1 | D5/1.5 E5/.5 F5/1 | D5/2 G4/1 | E5/2 D5/1 | G4/1 Bb4/1 C5/1 | A5/2 G5/1 | Ab5/2 F5/1 | G5/1.5 F5/.5 E5/1 | C#5/2 E5/1 | F5/1 A4/1 D5/1 | B4/2 -/1'),
      B: part('Am7 | Am7 | Fmaj7 | Fmaj7 | Dm7 | G7 | Cmaj7 | E7 | Am7 | D7 | Dm7 | Fm6 | Cmaj7 | Dm7 | G7 | Cmaj7',
        'C5/1 E5/1 A5/1 | G5/3 | A5/1 G5/1 F5/1 | E5/3 | A4/1 D5/1 F5/1 | F5/1 E5/.5 D5/.5 B4/1 | E5/3 | G#4/1 B4/1 D5/1 | C5/1 E5/1 A5/1 | C6/2 A5/1 | A5/1 F5/1 D5/1 | Ab5/1 F5/1 D5/1 | G5/2 E5/1 | F5/1.5 E5/.5 D5/1 | D5/2 B4/1 | C5/2 G4/1'),
    },
  },
  room: {
    key: -4, meter: 4, bpm: 104, swing: .64, gain: 0.37, form: 'AEBA', band: roomBand,
    mix: { piano: ['piano', .43, -.15, .22, .14], sing: ['reed', .2, .12, .32, .07], vibes: ['vibes', .4, .2, .32, .25], comp: ['piano', .32, -.3, .2, .08], bass: ['bass', .42, .08, .06, .07], sweep: ['sweep', .22, .3, .12], brush: ['brush', .28, .3, .15], ride: ['ride', .14, -.35, .2] },
    lead: (s, pass) => s === 'B' ? pass % 2 ? [['piano', 1, 0]] : [['sing', 1, 0]] : pass % 3 === 1 ? [['vibes', 1, 0]] : pass % 3 === 2 && s === 'A' ? [['sing', .9, 0]] : [['piano', 1, 0]],
    parts: {
      A: part('C6 A7 | Dm7 G7 | Am7 D7 | Dm7 G7 | Cmaj7 C7 | Fmaj7 Fm6 | Dm7 G7 | C6 G7',
        'E5/1.5 D5/.5 -/1.5 G4/.5 | F5/1.5 E5/.5 -/1.5 G4/.5 | A5/1 G5/.5 E5/.5 F#5/1 D5/1 | F5/.5 D5/1 A4/.5 B4/1 -/.5 G4/.5 | E5/1.5 D5/.5 Bb4/.5 C5/1 G4/.5 | A5/1.5 G5/.5 Ab5/1.5 F5/.5 | A5/.5 F5/.5 D5/.5 A4/.5 B4/.5 D5/1 -/.5 | C5/1.5 -/2 G4/.5'),
      E: part('C6 A7 | Dm7 G7 | Am7 D7 | Dm7 G7 | Cmaj7 C7 | Fmaj7 Fm6 | Dm7 G7 | C6 C7',
        'E5/.5 Eb5/.5 D5/1 -/.5 C#5/.5 E5/.5 G4/.5 | F5/.5 E5/.5 D5/1 -/.5 B4/.5 D5/.5 G4/.5 | A5/.5 C6/.5 A5/.5 G5/.5 F#5/.5 A5/.5 D5/1 | F5/1.5 D5/.5 B4/.5 A4/.5 G4/1 | E5/1 G5/.5 E5/.5 C5/.5 Bb4/1 G4/.5 | A5/1 F5/.5 A5/.5 Ab5/1.5 F5/.5 | D5/.5 F5/.5 A5/.5 G5/.5 F5/.5 D5/.5 B4/.5 A4/.5 | C5/2 -/2'),
      B: part('Fmaj7 | Fm6 | Em7 | A7 | Dm7 | D7 | G7 | G7',
        'C5/.5 F5/1 A5/.5 C6/1.5 A5/.5 | Ab5/1.5 F5/.5 D5/2 | B4/.5 E5/1 G5/.5 B5/1.5 G5/.5 | A5/.5 G5/.5 E5/.5 C#5/.5 A4/1.5 -/.5 | A4/.5 D5/1 F5/.5 A5/1 F5/1 | F#5/1.5 E5/.5 D5/1 C5/1 | B4/.5 D5/.5 F5/.5 A5/.5 G5/1.5 F5/.5 | D5/.5 -/.5 B4/.5 -/.5 G4/1 -/.5 G4/.5'),
    },
  },
  chase: {
    key: 2, meter: 4, bpm: 162, swing: .5, gain: .45, form: 'ABDC', band: chaseBand, rush: true, climb: [0, 1, 2, 1], // каждый круг чуть выше: поджимает
    mix: { pizz: ['pizz', .6, -.15, .16, .06], marimba: ['marimba', .5, .22, .16, .06], sing: ['reed', .2, .05, .18, .035], tuba: ['reed', .27, -.05, .08, .03], chop: ['pizz', .32, .3, .14, .04], kick: ['kick', .42, 0, .04], snare: ['snare', .13, .15, .12], wood: ['wood', .2, -.4, .22] },
    lead: (s, pass) => s === 'B' ? [['sing', 1, -12], ['pizz', .4, 0]] : s === 'D' ? [['marimba', .9, 0], ['pizz', .6, 0]] : s === 'C' ? [['pizz', 1, 0], ['sing', .5, -12]] : pass % 2 ? [['sing', .9, 0], ['pizz', .6, 0]] : [['pizz', 1, 0], ['marimba', .5, 0]],
    parts: {
      A: part('Cm | G7 | Cm | G7 | Cm | Fm | G7 | Cm',
        'Eb5/.5 D5/.5 C5/.5 G4/.5 Eb5/.5 D5/.5 C5/.5 G4/.5 | F5/.5 Eb5/.5 D5/.5 G4/.5 F5/.5 Eb5/.5 D5/.5 G4/.5 | G5/.5 F#5/.5 G5/.5 Ab5/.5 G5/.5 Eb5/.5 C5/.5 G4/.5 | D5/.5 Eb5/.5 D5/.5 C5/.5 B4/.5 -/1 G4/.5 | Eb5/.5 D5/.5 C5/.5 G4/.5 Eb5/.5 D5/.5 C5/.5 G4/.5 | Ab5/.5 G5/.5 F5/.5 C5/.5 Ab5/.5 G5/.5 F5/.5 C5/.5 | G5/.5 F5/.5 D5/.5 B4/.5 D5/.5 C5/.5 B4/.5 G4/.5 | C5/.5 -/.5 C5/.5 -/.5 C5/.5 -/1.5'),
      B: part('Ab | Eb | Fm | Cm | Ab | Eb | D7 | G7',
        'C5/1 Eb5/1 Ab5/1.5 G5/.5 | G5/1 Eb5/1 Bb4/2 | Ab4/1 C5/1 F5/1.5 Eb5/.5 | Eb5/1 C5/1 G4/2 | C5/.5 C5/.5 Eb5/1 Ab5/1 C6/1 | Bb5/1 G5/1 Eb5/2 | F#5/.5 G5/.5 F#5/.5 E5/.5 D5/.5 C5/.5 A4/.5 F#4/.5 | G4/.5 -/.5 B4/.5 -/.5 D5/.5 -/1 G4/.5'),
      D: part('Cm | G7 | Cm | G7 | Cm | Fm | G7 | Cm',
        'Eb5/.5 D5/.5 Eb5/.5 D5/.5 C5/.5 D5/.5 Eb5/.5 G4/.5 | F5/.5 E5/.5 F5/.5 E5/.5 D5/.5 Eb5/.5 F5/.5 G4/.5 | G5/.5 Ab5/.5 G5/.5 F#5/.5 G5/.5 Ab5/.5 B5/.5 C6/.5 | D6/.5 C6/.5 B5/.5 Ab5/.5 G5/.5 F5/.5 D5/.5 G4/.5 | Eb5/.5 D5/.5 C5/.5 G4/.5 G5/.5 F5/.5 Eb5/.5 C5/.5 | Ab5/.5 G5/.5 F5/.5 C5/.5 C6/.5 Ab5/.5 F5/.5 C5/.5 | B4/.5 C5/.5 D5/.5 Eb5/.5 F5/.5 F#5/.5 G5/.5 B5/.5 | C6/.5 -/.5 G5/.5 -/.5 C5/.5 -/1.5'),
      C: part('Cm | F#dim7 | G7 | G7 | Cm | F#dim7 | G7 | G7',
        'C5/.5 -/1.5 Eb5/.5 -/1.5 | C5/.5 -/1.5 F#5/.5 -/1.5 | G5/.5 F5/.5 D5/.5 B4/.5 G4/1 -/1 | -/2 B4/.5 C5/.5 C#5/.5 D5/.5 | Eb5/.5 -/1.5 G5/.5 -/1.5 | A5/.5 -/1.5 C6/.5 -/1.5 | B5/.5 Ab5/.5 F5/.5 D5/.5 B4/.5 D5/.5 F5/.5 Ab5/.5 | G5/1 F5/.5 D5/.5 B4/1 -/.5 G4/.5'),
    },
  },
  kitchen: {
    key: -3, meter: 4, bpm: 126, swing: .65, gain: .37, form: 'ADBC', band: kitchenBand,
    mix: { pot: ['pot', .47, -.12, .26, .12], pizz: ['pizz', .38, .15, .2, .08], sing: ['reed', .22, .1, .3, .06], solo: ['bass', .62, 0, .12, .1], bass: ['bass', .44, 0, .06, .07], chop: ['pot', .26, .32, .25, .05], spoons: ['spoons', .42, -.35, .2], lid: ['lid', .42, .4, .12], crash: ['crash', .22, .4, .4], pan: ['pan', .36, -.1, .08] },
    lead: (s, pass) => s === 'C' ? [['solo', 1, -24]] : s === 'B' ? pass % 2 ? [['pizz', 1, 0], ['pot', .5, 0]] : [['sing', 1, -12], ['pot', .35, 0]] : s === 'D' ? [['pot', 1, 0], ['pizz', .8, -12]] : pass % 2 ? [['sing', .9, 0], ['pizz', .6, 0]] : [['pot', 1, 0]],
    parts: {
      A: part('Cm6 | G7 | Cm6 | G7 | Fm6 | Cm6 | D7 G7 | Cm6',
        'Eb5/.5 -/.5 D5/.5 C5/.5 -/1.5 G4/.5 | F5/.5 -/.5 Eb5/.5 D5/.5 -/1.5 G4/.5 | A5/.5 -/.5 G5/.5 Eb5/.5 C5/.5 A4/.5 -/.5 G4/.5 | B4/.5 D5/1 F5/.5 D5/.5 -/1 G4/.5 | Ab5/.5 -/.5 G5/.5 F5/.5 -/.5 D5/.5 C5/.5 G4/.5 | G5/.5 -/.5 F#5/.5 G5/.5 Eb5/1 C5/.5 G4/.5 | F#5/.5 -/.5 A5/.5 F#5/.5 F5/.5 D5/.5 B4/.5 G4/.5 | C5/.5 -/1 C5/.5 -/.5 C5/.5 -/.5 G4/.5'),
      D: part('Cm6 | G7 | Cm6 | C7 | Fm6 | Cm6 | Cm Fm | G7 Cm',
        'Eb5/.5 F5/.5 Eb5/.5 D5/.5 C5/.5 Eb5/.5 -/.5 G4/.5 | F5/.5 G5/.5 F5/.5 Eb5/.5 D5/.5 F5/.5 -/.5 G4/.5 | A5/.5 G5/.5 -/.5 Eb5/.5 G5/.5 C5/.5 -/.5 Eb5/.5 | E5/.5 G5/.5 Bb5/1 G5/.5 E5/.5 C5/1 | Ab5/.5 C6/.5 Ab5/.5 F5/.5 D5/.5 F5/.5 -/.5 C5/.5 | Eb5/.5 G5/.5 Eb5/.5 C5/.5 A4/.5 C5/.5 -/1 | C5/1 G4/.5 G4/.5 Ab4/1 G4/1 | -/1 B4/1 C5/1 -/1'),
      B: part('Ab | Eb | Ab | Eb | Fm6 | Cm6 | D7 | G7',
        'C5/1.5 Bb4/.5 C5/.5 Eb5/1 C5/.5 | Bb4/1.5 Ab4/.5 G4/1.5 -/.5 | C5/.5 Db5/.5 C5/.5 Bb4/.5 Eb5/.5 Ab5/1 G5/.5 | G5/1.5 F5/.5 Eb5/1 Bb4/1 | D5/.5 F5/.5 Ab5/1 C6/.5 Ab5/.5 F5/1 | Eb5/.5 G5/.5 A5/1 G5/.5 Eb5/.5 C5/1 | F#5/1.5 Eb5/.5 D5/.5 C5/.5 A4/.5 F#4/.5 | G4/.5 -/.5 B4/.5 -/.5 D5/.5 -/1 G4/.5'),
      C: part('Cm6 | G7 | Cm6 | G7 | Fm6 | Cm6 | D7 | G7',
        'Eb5/.5 D5/.5 C5/.5 G4/.5 -/1.5 G4/.5 | F5/.5 Eb5/.5 D5/.5 G4/.5 -/1.5 G4/.5 | A5/.5 G5/.5 Eb5/.5 C5/.5 A4/.5 G4/.5 -/1 | -/2 B4/.5 C5/.5 C#5/.5 D5/.5 | Ab5/.5 G5/.5 F5/.5 C5/.5 -/1.5 C5/.5 | G5/.5 F5/.5 Eb5/.5 C5/.5 -/1.5 C5/.5 | F#5/.5 F5/.5 F#5/.5 A5/.5 C6/1 A5/.5 F#5/.5 | G5/.5 -/.5 D5/.5 B4/.5 G4/.5 -/1 G4/.5'),
    },
  },
  dream: {
    key: 3, meter: 4, bpm: 88, swing: .5, gain: .41, form: 'ABDC', band: dreamBand,
    mix: { box: ['box', .45, .08, .6, .22], flute: ['flute', .2, -.1, .6, .14], vibes: ['vibes', .34, -.15, .6, .22], glow: ['glow', .27, 0, .55, .3], pulse: ['pulse', .36, 0, .1, .06], bass: ['bass', .26, 0, .12, .12], stars: ['box', .36, .4, .9, .16], air: ['air', .07, -.2, .5] },
    lead: (s, pass) => s === 'B' ? [['flute', 1, 0], ['box', .35, 12]] : s === 'C' ? [['vibes', 1, 0]] : s === 'A' && pass % 2 ? [['flute', .9, 0], ['box', .5, 0]] : [['box', 1, 0], ['vibes', .3, -12]],
    parts: {
      A: part('Cmaj9 | Dm9 | Fmaj9 | Cmaj9 | Am9 | Dm9 | Fm6 | G7',
        'E5/1 D5/1.5 -/.5 G4/1 | F5/1 E5/1.5 -/.5 G4/1 | A5/1 G5/1.5 -/.5 C5/1 | E5/2 D5/1 G4/1 | C6/1 B5/1.5 -/.5 E5/1 | A5/1 F5/1 E5/1 D5/1 | Ab5/1.5 G5/.5 F5/1 D5/1 | D5/2 -/1 G4/1'),
      B: part('Fmaj9 | Cmaj9 | Dm9 | Am9 | Fmaj9 | Cmaj9 | Dm9 | G7',
        'A5/3 G5/1 | G5/1 E5/1 D5/2 | F5/3 E5/1 | E5/1 C5/1 B4/2 | C5/1 E5/1 A5/1 C6/1 | B5/2 G5/1 E5/1 | A5/1 F5/1 D5/1 F5/1 | G5/1.5 F5/.5 D5/1 G4/1'),
      D: part('Cmaj9 | Dm9 | Fmaj9 | Cmaj9 | Am9 | Dm9 | Fm6 | G7',
        'E5/.5 G5/.5 D5/1 B4/.5 D5/.5 G4/1 | F5/.5 A5/.5 E5/1 C5/.5 E5/.5 A4/1 | A5/.5 C6/.5 G5/1 E5/.5 G5/.5 C5/1 | E5/.5 G5/.5 B5/1 G5/.5 E5/.5 D5/1 | C6/.5 B5/.5 G5/1 E5/.5 G5/.5 B4/1 | A5/.5 F5/.5 E5/1 F5/.5 E5/.5 D5/1 | Ab5/.5 F5/.5 D5/1 C5/.5 D5/.5 F5/1 | D5/.5 F5/.5 B4/1 G4/1 -/.5 G4/.5'),
      C: part('Abmaj7 | Abmaj7 | Cmaj9 | Cmaj9 | Dbmaj7 | Fm6 | Dm9 | G7',
        'G5/2 Eb5/1 C5/1 | G5/2 Ab5/1 G5/1 | E5/2 D5/1 G4/1 | E5/2 G5/2 | F5/2 C6/1 Ab5/1 | Ab5/2 F5/1 D5/1 | E5/2 D5/1 A4/1 | B4/2 -/1 G4/1'),
    },
  },
  flood: { // доля здесь восьмая, в такте их шесть
    key: 0, meter: 6, bpm: 438, swing: .5, gain: .37, form: 'ABCADC', band: floodBand, rush: true, climb: [0, 1, 2, 3, 2, 1],
    mix: { pot: ['pot', .42, .2, .16, .045], pizz: ['pizz', .5, -.15, .14, .045], sing: ['reed', .25, .05, .18, .035], bow: ['bow', .3, .1, .24, .045], bass: ['bass', .4, 0, .06, .045], chop: ['pizz', .28, .3, .14, .025], pan: ['pan', .36, 0, .05], lid: ['lid', .38, .4, .12], crash: ['crash', .22, -.4, .3], shaker: ['shaker', .24, -.3, .08], spoons: ['spoons', .36, -.4, .18], glug: ['drip', .34, .35, .35] },
    lead: (s, pass) => s === 'B' ? [['sing', 1, 0], ['pot', .5, 0]] : s === 'C' ? [['pizz', 1, 0], ['pot', .6, 0]] : s === 'D' ? [['sing', .8, 0], ['bow', .9, -12]] : pass % 2 ? [['sing', .9, 0], ['pizz', .6, 0]] : [['pizz', 1, 0], ['bow', .6, -12]],
    parts: {
      A: part('Cm | G7 | Cm | G7 | Cm | Fm | G7 | Cm',
        'Eb5/2 D5/1 C5/2 G4/1 | F5/2 Eb5/1 D5/2 G4/1 | G5/1 Ab5/1 G5/1 Eb5/2 G4/1 | D5/1 Eb5/1 D5/1 B4/2 G4/1 | Eb5/1 D5/1 C5/1 G5/2 C5/1 | Ab5/1 G5/1 F5/1 C6/2 F5/1 | B5/1 Ab5/1 G5/1 F5/1 D5/1 B4/1 | C5/1 -/2 C5/1 -/1 G4/1'),
      B: part('Fm | Fm | Cm | Cm | D7 | D7 | G7 | G7',
        'C5/3 F5/3 | Ab5/3 G5/1 F5/1 Ab5/1 | G5/3 Eb5/3 | C5/3 Eb5/1 D5/1 C5/1 | D5/3 F#5/3 | A5/3 G5/1 F#5/1 A5/1 | B5/3 G5/3 | D5/1 Eb5/1 F5/1 D5/1 B4/1 G4/1'),
      // Молоко подходит: бас ползёт по полтона вверх от до до соль
      C: part('Cm | C#dim7 | G7/D | Cm/Eb | C7/E | Fm | F#dim7 | G7',
        'C5/1 Eb5/1 C5/1 G4/1 C5/1 Eb5/1 | C#5/1 E5/1 C#5/1 Bb4/1 C#5/1 E5/1 | D5/1 F5/1 D5/1 B4/1 D5/1 F5/1 | Eb5/1 G5/1 Eb5/1 C5/1 Eb5/1 G5/1 | E5/1 G5/1 E5/1 C5/1 E5/1 Bb5/1 | F5/1 Ab5/1 F5/1 C5/1 F5/1 C6/1 | F#5/1 A5/1 F#5/1 Eb5/1 A5/1 C6/1 | G5/1 B5/1 G5/1 D5/1 B4/1 G4/1'),
      D: part('Ab | Eb | Fm | Cm | Ab | Eb | D7 | G7',
        'C5/2 Eb5/1 Ab5/2 G5/1 | G5/2 Eb5/1 Bb4/3 | Ab4/2 C5/1 F5/2 Eb5/1 | Eb5/2 C5/1 G4/3 | C5/1 Eb5/1 Ab5/1 C6/2 Ab5/1 | Bb5/1 Ab5/1 G5/1 Eb5/3 | F#5/1 G5/1 A5/1 C6/2 A5/1 | B5/1 -/1 G5/1 D5/1 B4/1 G4/1'),
    },
  },
  home: {
    key: 0, meter: 4, bpm: 76, swing: .5, gain: .43, form: 'AB', band: homeBand,
    mix: { box: ['box', .5, .1, .5, .4], piano: ['piano', .5, -.1, .35, .25], flute: ['flute', .2, .15, .5, .16], comp: ['piano', .34, -.25, .3, .2], pad: ['pad', .15, 0, .5, .35], bass: ['bass', .33, 0, .1, .2] },
    lead: (s, pass) => s === 'A' ? pass % 2 ? [['flute', 1, 0], ['box', .4, 12]] : [['box', 1, 0]] : pass % 2 ? [['box', .9, 0], ['piano', .5, -12]] : [['piano', 1, 0], ['flute', .6, 0]],
    parts: {
      A: part('C | G7/B | Am | F | C/E | F | Dm7 G7 | C',
        'E5/1.5 D5/.5 C5/1.5 G4/.5 | F5/1.5 E5/.5 D5/1.5 G4/.5 | A5/1.5 G5/.5 E5/2 | C5/1.5 D5/.5 C5/1.5 G4/.5 | E5/1.5 D5/.5 C5/1.5 G4/.5 | F5/1 G5/.5 A5/.5 C6/1.5 A5/.5 | A5/1 F5/1 D5/1 B4/1 | C5/3 -/1'),
      B: part('F | C/E | Dm7 | C | F | Fm6 | C/G G7 | C',
        'A5/1.5 G5/.5 F5/1 C5/1 | G5/1.5 F5/.5 E5/1 C5/1 | F5/1.5 E5/.5 D5/1 A4/1 | E5/2 G4/2 | A5/1.5 G5/.5 F5/1 A5/1 | Ab5/1.5 G5/.5 F5/2 | E5/1.5 D5/.5 D5/1 B4/1 | C5/3 -/.5 G4/.5'),
    },
  },
};

for (const t of Object.values(TUNES)) { // раскладываем форму по тактам
  t.bars = [...t.form].flatMap(s => t.parts[s].chords.map((chords, i) => ({ section: s, index: i, chords, lead: t.parts[s].lead[i], counter: t.parts[s].counter?.[i] })));
  t.starts = t.bars.flatMap((b, i) => b.index ? [] : [i]);
}

// Все ноты одного такта: [{ voice, beat, midi, dur, vel, extra }]. extra можно пропустить, если голосов уже много
export function barNotes(t, bar, pass) {
  const b = t.bars[bar], half = t.meter / b.chords.length, out = [], key = t.key + (t.climb?.[pass % t.climb.length] ?? 0);
  const at = beat => b.chords[Math.min(b.chords.length - 1, Math.floor(beat / half))];
  const add = (voice, beat, midi, dur, vel, extra = true) => { const h = hash(bar * 64 + beat * 8, midi, pass); out.push({ voice, beat, midi: midi && midi + key, dur, vel: vel * (.92 + .16 * h), late: h * .007, extra }); };
  for (const [voice, k, shift] of t.lead(b.section, pass)) for (const n of b.lead.notes) add(voice, n.beat, n.midi + shift, n.dur * .96, k * (n.beat % 2 ? .82 : .95) * (n.midi > 80 ? .92 : 1), shift !== 0);
  if (b.counter) for (const n of b.counter.notes) add(t.counter(pass), n.beat, n.midi, n.dur * .9, .6);
  t.band({ bar, pass, section: b.section, chords: b.chords, next: t.bars[(bar + 1) % t.bars.length].chords[0], at, add });
  return out.sort((x, y) => x.beat - y.beat);
}
