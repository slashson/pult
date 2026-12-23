// Проверка нот без звука: node Games/tararam/tools/sound-notes.mjs [песня] [все]
// Такты сходятся по длине, длинные и сильные ноты мелодий из аккорда, малых секунд и нон между голосами почти нет.
import { compile } from '../public/sound-score.js';
import { SONGS } from '../public/sound-songs.js';
const [only, full] = process.argv.slice(2), NAMES = 'до до# ре ре# ми фа фа# соль соль# ля ля# си'.split(' '), note = m => `${NAMES[m % 12]}${Math.floor(m / 12) - 1}`;
const RINGS = { box: .6, glock: .6, kalimba: .35, cimb: .4, nylon: .5, steel: .5, vibes: .5 }; // ударные и щипковые звучат и после конца ноты, долей
let bad = 0;
for (const [id, song] of Object.entries(SONGS)) if (!only || only === id) {
  const c = compile(song), where = b => { const p = c.marks.findLast(m => m.beat <= b + 1e-6); return `${p.name}${Math.floor((b - p.beat) / 4) + 1}:${((b - p.beat) % 4 + 1).toFixed(2)}`; }, chordAt = b => c.chords.findLast(h => h.b <= b + 1e-6), seen = new Set(), say = s => { if (!seen.has(s)) { seen.add(s); if (full) console.log('  ', s); } };
  const strips = c.tracks.map(t => song.band[t]), tonal = c.notes.filter(n => n.m >= 0 && strips[n.t].on !== 'zap');
  let strong = 0, off = 0; const wrong = [];
  for (const n of tonal) if (strips[n.t].as === 'tune') { const beat = Math.round(n.b * 4) / 4; if (beat % 1 && n.d < .7) continue; strong++; if (!chordAt(beat).tones.includes(n.m % 12)) { off++; const s = `${where(beat)} ${c.tracks[n.t]} ${note(n.m)} (${n.d.toFixed(1)}) против ${chordAt(beat).name}`; if (n.d > .7) wrong.push(s); say(s); } }
  let dirty = 0; const pairs = new Map(), live = [];
  for (const n of tonal) {
    const end = n.b + n.d + (RINGS[strips[n.t].on] ?? 0) * .5; for (let i = live.length - 1; i >= 0; i--) if (live[i].end <= n.b) live.splice(i, 1);
    for (const o of live) { const gap = Math.abs(o.n.m - n.m), over = Math.min(o.end, end) - n.b; if ((gap === 1 || gap === 13) && over > .3 && o.n.v * n.v > .06) { const [lo1, hi1] = [].concat(strips[o.n.t].layer ?? 0), [lo2, hi2] = [].concat(strips[n.t].layer ?? 0); if ((hi1 ?? 9) < (lo2 ?? 0) || (hi2 ?? 9) < (lo1 ?? 0)) continue; dirty += over * 60 / song.bpm; const k = `${where(n.b)} ${c.tracks[o.n.t]} ${note(o.n.m)} × ${c.tracks[n.t]} ${note(n.m)}`; pairs.set(k, (pairs.get(k) ?? 0) + over); } }
    live.push({ n, end });
  }
  bad += c.problems.length; const long = c.beats * 60 / song.bpm, range = c.tracks.map((t, i) => { const l = c.notes.filter(n => n.t === i && n.m >= 0).map(n => n.m); return l.length ? `${t} ${note(Math.min(...l))}…${note(Math.max(...l))}` : ''; }).filter(Boolean);
  console.log(`${id.padEnd(9)} ${c.beats} долей ${long.toFixed(0)} с, нот ${c.notes.length}; сильные ноты мелодий в аккорде ${Math.round(100 - off / strong * 100)}% (${off} из ${strong} мимо, долгих ${wrong.length}); грязных секунд ${dirty.toFixed(1)} (${(dirty / long * 100).toFixed(1)}%) ${c.problems.join('; ')}`);
  if (full) { for (const [k, v] of [...pairs].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log('   грязно', k, v.toFixed(2)); console.log('  ', range.join(' · ')); }
}
process.exit(bad ? 1 : 0);
