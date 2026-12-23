// Запись песен: аккорды и ноты строками → готовый список нот по долям. Как писать, см. sound-songs.js
const PC = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 9: [0, 4, 7, 10, 14], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14], '7sus': [0, 5, 7, 10], sus: [0, 5, 7], dim: [0, 3, 6], m7b5: [0, 3, 6, 10], 5: [0, 7] };
const VEL = { X: 1, x: .78, o: .52, ',': .3 };
const mod = n => ((n % 12) + 12) % 12;
export const pitch = s => { const [, l, sign, o] = /^([a-g])([#b]?)(\d)$/.exec(s); return PC[l] + (sign === '#') - (sign === 'b') + 12 * (+o + 1); };
const hash = n => { let x = Math.imul(n ^ n >>> 15, 0x2c1b3c6d); x = Math.imul(x ^ x >>> 12, 0x297a2d39); return ((x ^ x >>> 15) >>> 0) / 4294967296; };

export function chord(name, up = 0) {
  const [, l, sign, kind] = /^([A-G])([#b]?)(.*)$/.exec(name), root = mod(PC[l.toLowerCase()] + (sign === '#') - (sign === 'b') + up);
  if (!KIND[kind]) throw new Error(`Аккорд ${name}`);
  const steps = KIND[kind], tones = steps.map(s => mod(root + s)); // open: чем играть аккорд рукой, без соседних полутонов: в maj7 тонику берёт бас, в m9 нона у мелодии
  return { name, root, steps, tones, minor: steps[1] === 3, open: tones.filter((_, i) => !(steps[i] === 0 && steps.includes(11)) && !(steps[i] === 14 && steps[1] === 3)) };
}
// i-й снизу звук аккорда, начиная с ноты low и вверх сколько угодно
export function rung(ch, low, i) { const list = []; for (let m = low; list.length <= i; m++) if (ch.open.includes(mod(m))) list.push(m); return list[i]; }
export const above = (pc, low) => low + mod(pc - low); // ближайшая такая нота не ниже low
// Сдвиг по ступеням лада: вторые голоса в терцию
function walk(scale, m, steps) { let n = m; const dir = Math.sign(steps); for (let k = Math.abs(steps); k > 0;) { n += dir; if (scale.includes(mod(n))) k--; } return n; }

const bars = text => { const out = []; for (const b of text.split('|').map(s => s.trim())) out.push(b === '%' ? out[out.length - 1] : b); return out; };

// Свинг: вторая половинка каждой пары приходит позже
function sway(b, [unit, r]) { const w = unit * 2, n = Math.floor(b / w + 1e-9), p = b / w - n; return (n + (p < .5 ? p * 2 * r : r + (p - .5) * 2 * (1 - r))) * w; }

export function compile(song) {
  const notes = [], chords = [], marks = [], tracks = Object.keys(song.band); let at = 0, loop = 0; const problems = [];
  for (const [index, name] of song.form.entries()) {
    const part = song.parts[name], { up = 0, dyn = 1, swing = song.swing ?? [.25, .5] } = part, names = bars(part.chords), n = names.length, plan = names.map(b => { const list = b.split(/\s+/); return list.map((c, i) => ({ b: i * 4 / list.length, d: 4 / list.length, ch: chord(c, up) })); });
    if (index === (song.loop ?? 0)) loop = at; marks.push({ beat: at, name, bars: n });
    plan.forEach((bar, i) => bar.forEach(c => chords.push({ b: at + i * 4 + c.b, d: c.d, ...c.ch, home: mod(song.home + up), sad: part.minor ?? song.minor })));
    const chordAt = b => { const bar = plan[Math.min(n - 1, Math.floor(b / 4 + 1e-6))]; return bar.findLast(c => c.b <= b % 4 + 1e-6).ch; };
    const nextRoot = b => { const now = chordAt(b); for (let q = Math.floor(b) + 1; q < n * 4; q++) if (chordAt(q).root !== now.root) return chordAt(q).root; return chord(bars(song.parts[song.form[(index + 1) % song.form.length]].chords)[0].split(/\s+/)[0], song.parts[song.form[(index + 1) % song.form.length]].up ?? 0).root; };
    const tune = (text, who) => { // ноты: имя с октавой, /длина в шестнадцатых (держится до следующей), знаки ' коротко, ! громко, , тихо, ^ подъезд, ~ съезд
      const out = []; bars(text).forEach((bar, i, all) => { let b = 0, d = 4; for (const word of bar.split(/\s+/).filter(Boolean)) { const m = /^(r|[a-g][#b]?\d)(?:\/([\d.]+))?(['!,^~]*)$/.exec(word); if (!m) throw new Error(`${name} ${who}: ${word}`); if (m[2]) d = +m[2]; if (m[1] !== 'r') for (let k = i; k < n; k += all.length) out.push({ b: k * 4 + b / 4, d: d / 4, m: pitch(m[1]) + up, s: m[3] }); b += d; } if (Math.abs(b - 16) > .02) problems.push(`${name} ${who} такт ${i + 1}: ${b}`); });
      return out.sort((p, q) => p.b - q.b);
    };
    tracks.forEach((track, t) => {
      let text = part[track]; const strip = song.band[track]; if (text === undefined) return;
      const { as, low = 48, n: size = 3, short = .9, vel = 1 } = strip, put = (b, d, v, m, s = '') => {
        const seed = (t * 977 + Math.round((at + b) * 48)) | 0, h = hash(seed), weight = as === 'hit' ? 1 : b % 4 < .01 ? 1.04 : b % 1 < .01 ? .98 : b % .5 < .01 ? .9 : .82;
        const start = at + sway(b, swing), end = at + sway(b + d, swing); // сильные доли ровно по сетке, остальные чуть живее
        notes.push({ b: start + (b % 1 < .01 ? 0 : (hash(seed + 7) - .5) * .02), d: Math.max(.05, end - start), g: b, v: v * vel * weight * (part[`${track}Vol`] ?? 1) * dyn * (.93 + .14 * h), m, t, s, h });
      };
      const copy = /^@(\w+)([+-]\d+)$/.exec(text);
      if (copy) { // второй голос: та же мелодия на столько ступеней в стороне, длинные ноты только из аккорда
        const scale = (part.scale ?? song.scale).map(p => mod(p + up)), steps = +copy[2]; for (const q of tune(part[copy[1]], copy[1])) { const ch = chordAt(q.b), aim = walk(scale, scale.includes(mod(q.m)) ? q.m : q.m + Math.sign(steps), steps); let m = aim;
          if (q.d >= .5 || q.b % 1 < .01) for (const k of [0, 1, -1, 2, -2, 3, -3, 4, -4]) if (ch.tones.includes(mod(aim + k)) && Math.abs(aim + k - q.m) > 2) { m = aim + k; break; }
          put(q.b, q.d, q.s.includes('!') ? 1 : .8, m, q.s); }
        return;
      }
      if (as === 'tune') { for (const q of tune(text, track)) put(q.b, q.d * (q.s.includes('\'') ? .5 : strip.short ?? .96), q.s.includes('!') ? 1.12 : q.s.includes(',') ? .55 : .85, q.m, q.s); return; }
      const list = bars(text);
      for (let i = 0; i < n; i++) {
        const cells = [...list[i % list.length].replace(/\s/g, '')], step = 4 / cells.length; if (!Number.isInteger(48 / cells.length)) problems.push(`${name} ${track} такт ${i + 1}: шагов ${cells.length}`);
        cells.forEach((c, k) => {
          if (c === '.' || c === '-') return; const b = i * 4 + k * step, ch = chordAt(b); let hold = 1; while (cells[k + hold] === '-') hold++; const d = (hold - 1 + short) * step;
          if (as === 'hit') { if (c === 'r') for (let j = 0; j < 4; j++) put(b + j * step / 4, step / 4, .3 + .12 * j, -1); else put(b, d, VEL[c], -1); }
          if (as === 'stab') for (let from = b, end = b + d; from < end - .01;) { // аккорд сменился посреди такта: берём новый
            const now = chordAt(from), turn = plan[i].find(p => i * 4 + p.b > from + .01 && i * 4 + p.b < end - .3), to = turn ? i * 4 + turn.b : end;
            for (let j = 0; j < size; j++) put(from + j * (strip.roll ?? 0) * (k * step % 1 === .5 ? .5 : 1), to - from, VEL[c] / Math.sqrt(size), rung(now, low + up, j)); from = to;
          }
          if (as === 'arp') put(b, d, .85, rung(ch, low + up, parseInt(c, 16)));
          if (as === 'bass') {
            const root = above(ch.root, low), next = above(nextRoot(b), low), near = Math.abs(next - 12 - root) < Math.abs(next - root) && next - 12 >= low - 5 ? next - 12 : next;
            const m = { 1: root, 2: root + 2, 3: root + (ch.steps[1] ?? 7), 4: root + 5, 5: root + (ch.steps[2] ?? 7), 6: root + 9, 7: root + (ch.steps[3] < 12 ? ch.steps[3] : 10), 8: root + 12, v: root - 5, b: near - 1, a: near + 1, x: root }[c]; if (m === undefined) throw new Error(`${name} ${track}: ${c}`); put(b, c === 'x' ? .1 : d, c === 'x' ? .4 : .9, m);
          }
        });
      }
    });
    at += n * 4;
  }
  notes.sort((p, q) => p.b - q.b); return { notes, chords, marks, tracks, beats: at, loop, problems };
}
