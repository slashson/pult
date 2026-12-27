// Десять заготовок. Здесь только правила: ни картинки, ни звука, ни лаунчера, поэтому их можно гонять без браузера.
//
// Заготовка это объект: name название игры, how как играть одной фразой, pad(r, seat) пульт, start(r) начало,
// step(r, dt) каждый кадр, press / release / answer / line действия игрока, over(r) пора ли кончать, raw(r, seat) сырой счёт.
// r это раунд: { seats, recipe, spec, rnd, t, emit, solo }. Место в раунде лежит в r.of(seat).
import { N } from './numbers.js';
import { syllables, norm, cap } from './grammar.js';
import { rude } from './clean.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
  lerp = (a, b, k) => a + (b - a) * k;
const gone = s => s.away > 4; // телефон давно не на связи: ответа от него не ждём
const say = w => w.replace(/^\p{Lu}(?=\p{Ll})/u, c => c.toLowerCase());

/* ---------- Погоня ---------- */
const race = {
  name: 'Погоня',
  how: 'Две кнопки по очереди. Чем быстрее, тем дальше',
  pad: (r, s) => ({ mode: 'race', words: r.of(s).words }),
  tap(r, s, i) {
    if (i < 2) race.press(r, s, 'ab'[i]);
  },
  feat: { title: 'Любимчик врага', of: o => o.kicks, from: 2, say: n => `пинков: ${n}` },
  start(r) {
    r.foe = { x: N.race.foeStart, v: 0, cool: 3 };
    r.done = 0;
    for (const s of r.seats) {
      const words = r.words(s);
      Object.assign(r.of(s), { words: [words[0], words[1]], x: 0, v: 0, last: null, trip: 0, steps: 0, place: 0, kicks: 0 });
    }
  },
  press(r, s, b) {
    const o = r.of(s);
    if (o.place || (b !== 'a' && b !== 'b')) return;
    if (o.last === b) {
      o.trip = N.race.trip;
      o.v *= 0.45;
      r.emit('trip', { seat: s });
      return;
    }
    o.last = b;
    o.steps++;
    o.v += N.race.push * (o.trip > 0 ? 0.4 : 1) * N.race.step;
    r.emit('step', { seat: s, word: o.words[b === 'a' ? 0 : 1], n: o.steps });
  },
  step(r, dt) {
    const c = N.race,
      f = r.foe;
    let last = null;
    for (const s of r.seats) {
      const o = r.of(s);
      o.trip = Math.max(0, o.trip - dt);
      if (o.place) continue;
      o.v *= Math.exp(-c.drag * dt);
      o.x += o.v * dt;
      if (o.x >= c.length) {
        o.x = c.length;
        o.place = ++r.done;
        o.time = r.t;
        r.emit('finish', { seat: s, place: o.place });
      } else if (!last || o.x < r.of(last).x) last = s;
    }
    // Враг бежит за последним. Догнал: даёт пинка, и тот летит вперёд. Так никто не отстаёт безнадёжно
    f.cool -= dt;
    const goal = last ? r.of(last).x : c.length;
    f.v = lerp(f.v, clamp((goal - f.x) * 0.9, 1.2, c.foe * 3), 1 - Math.exp(-3 * dt));
    if (r.t > 1.5) f.x += f.v * dt;
    if (last && f.x > goal - 1.6 && f.cool <= 0) {
      const o = r.of(last);
      o.v += c.kick * c.drag;
      o.kicks++;
      f.cool = c.kickEvery;
      f.v = -3;
      r.emit('kick', { seat: last });
    }
  },
  // Остался один бегущий: ему ещё пара секунд, и всё. Считаем только тех, кто ещё играет
  over(r) {
    const home = r.seats.filter(s => r.of(s).place).length;
    return r.t >= N.race.time || home === r.seats.length || (home > 0 && home >= r.seats.length - 1 && r.t > 6 && r.wait(1.6));
  },
  raw: (r, s) => {
    const o = r.of(s);
    return o.place ? 1000 - o.place : o.steps ? o.x : 0;
  },
  note: (r, s) => {
    const o = r.of(s);
    return o.place ? `${o.place} место` : `${Math.round(o.x)} м`;
  },
  bot(r, s, dt, k) {
    const o = r.of(s);
    o.next = (o.next ?? 0.4) - dt;
    if (o.next <= 0) {
      o.next = r.rnd.range(0.8, 1.25) / lerp(3, 8.6, k);
      race.press(r, s, r.rnd.chance(0.03 + 0.06 * (1 - k)) ? (o.last ?? 'a') : o.last === 'a' ? 'b' : 'a');
    }
  },
};

/* ---------- Воришки ---------- */
// Обманка: одна буква другая. Гласную меняем на гласную, чтобы слово читалось. Первую букву трогаем, только если больше нечего
const KINDS = ['аеиоуыя', 'бвгдзклмнпрстфхш', 'aeiou', 'bdgklmnprst'],
  kindOf = c => (KINDS.findIndex(k => k.includes(c)) >= 0 ? KINDS.findIndex(k => k.includes(c)) : 'ёэю'.includes(c) ? 0 : /[а-я]/.test(c) ? 1 : 3);
export function twist(word, rnd) {
  for (let i = 0; i < 12; i++) {
    const t = once(word, rnd);
    if (!rude(t)) return t;
  } // «Монета» не должна превратиться во что попало
  return word + 'к';
}
function once(word, rnd) {
  const a = [...word],
    at = a.map((_, i) => i).filter(i => /\p{L}/u.test(a[i])),
    late = at.filter(i => i > 0),
    i = late.length ? rnd.pick(late) : (at[0] ?? 0),
    old = a[i] ?? 'а',
    c = old.toLowerCase(),
    to = rnd.pick([...KINDS[kindOf(c)]].filter(x => x !== c && !(c === 'ё' && x === 'е') && !(c === 'й' && x === 'и')));
  a[i] = old === c ? to : to.toUpperCase();
  return a.join('');
}
const grab = {
  name: 'Воришки',
  how: 'Жмите, только когда загорится нужное слово',
  pad: () => ({ type: 'buttons', buttons: [{ id: 'go', label: 'Хватай!' }] }),
  feat: { title: 'Чемпион обманок', of: o => o.wrong, from: 2, say: n => `обманок: ${n}` },
  start(r) {
    const c = N.grab,
      all = [...new Set([...r.recipe.things.map(t => t.word), ...r.recipe.people.flatMap(p => p.words.slice(0, 2)), r.recipe.foe.word])],
      short = all.filter(w => [...w].length > 2 && [...w].length < 13),
      own = r.spec.by >= 0 ? r.recipe.things.find(t => t.by === r.spec.by)?.word : null;
    r.target = own ?? r.rnd.pick(short.length ? short : all);
    const n = c.signs,
      hits = Math.max(4, Math.round(n * c.targets)),
      slots = r.rnd.shuffle([...Array(n - 2).keys()].map(i => i + 2)).slice(0, hits),
      others = r.rnd.shuffle(short.filter(w => norm(w) !== norm(r.target)));
    let at = 1.2,
      k = 0;
    r.signs = Array.from({ length: n }, (_, i) => {
      const yes = slots.includes(i),
        len = lerp(c.first, c.last, i / (n - 1));
      let word = r.target;
      if (!yes) {
        word = r.rnd.chance(0.55) || !others.length ? twist(r.target, r.rnd) : others[k++ % others.length];
        if (norm(word) === norm(r.target)) word = twist(r.target + 'а', r.rnd);
      }
      const sign = { word, yes, from: at, to: at + len, took: [] };
      at += len + c.gap;
      return sign;
    });
    r.end = at + 0.4;
    r.now = null;
    for (const s of r.seats) Object.assign(r.of(s), { points: 0, stun: 0, hits: 0, wrong: 0, busy: false });
  },
  press(r, s, b) {
    const o = r.of(s);
    if (b !== 'go' || o.stun > 0) return;
    const c = N.grab,
      sign = r.now;
    r.emit('reach', { seat: s });
    if (!sign || sign.took.includes(s.id)) return;
    if (sign.yes) {
      const got = c.points[Math.min(sign.took.length, c.points.length - 1)];
      sign.took.push(s.id);
      o.points += got;
      o.hits++;
      r.emit('took', { seat: s, got, first: sign.took.length === 1 });
    } else {
      o.points -= c.wrong;
      o.stun = c.stun; // счёт уходит и в минус: иначе выгодно хватать всё подряд
      o.wrong++;
      r.emit('caught', { seat: s, word: sign.word });
    }
  },
  step(r, dt) {
    for (const s of r.seats) {
      const o = r.of(s);
      o.stun = Math.max(0, o.stun - dt);
    }
    const sign = r.signs.find(x => r.t >= x.from && r.t < x.to) ?? null;
    if (sign !== r.now) {
      r.now = sign;
      if (sign) r.emit('sign', { word: sign.word, yes: sign.yes });
    }
  },
  over: r => r.t >= r.end,
  raw: (r, s) => r.of(s).points,
  note: (r, s) => {
    const { points } = r.of(s);
    return points > 0 ? `+${points}` : `${points}`.replace('-', '−');
  },
  bot(r, s, dt, k) {
    const o = r.of(s);
    if (r.now !== o.saw) {
      o.saw = r.now;
      o.think = r.now && (r.now.yes ? r.rnd.chance(0.5 + 0.5 * k) : r.rnd.chance(0.16 * (1 - k))) ? r.rnd.range(0.45, 1.05) * (1.35 - 0.5 * k) : 9;
    }
    o.think -= dt;
    if (o.think <= 0) {
      o.think = 9;
      grab.press(r, s, 'go');
    }
  },
};

/* ---------- Скакалка ---------- */
const jump = {
  name: 'Скакалка',
  how: 'Перепрыгивайте волны, когда они у самых ног',
  pad: () => ({ type: 'buttons', buttons: [{ id: 'go', label: 'Прыг!' }] }),
  feat: { title: 'Не ноги, а пружины', of: o => o.best, from: 5, say: n => `${n} подряд` },
  start(r) {
    const c = N.jump,
      words = r.rnd.shuffle([...new Set([...r.recipe.things.map(t => t.word), ...r.recipe.people.flatMap(p => p.words), r.recipe.foe.word])]);
    let at = 1.4 + c.travel;
    r.waves = [];
    for (let i = 0; i < c.waves; i++) {
      const k = i / (c.waves - 1),
        travel = lerp(c.travel, c.fast, k);
      r.waves.push({ word: words[i % words.length], at, travel, passed: false });
      at += lerp(c.gapFirst, c.gapLast, k) * r.rnd.range(0.82, 1.2);
      if (k > 0.45 && r.rnd.chance(0.25) && r.waves.length < c.waves - 1) {
        r.waves.push({ word: words[(i + 7) % words.length], at: r.waves.at(-1).at + 0.78, travel, passed: false, twin: true });
        at += 0.5;
      }
    }
    r.end = r.waves.at(-1).at + 1.5;
    for (const s of r.seats) Object.assign(r.of(s), { air: 0, rest: 0, since: 9, points: 0, combo: 0, best: 0, down: 0, tries: 0 });
  },
  press(r, s, b) {
    const o = r.of(s);
    if (b !== 'go' || o.air > 0 || o.rest > 0 || (o.down > 0 && !jump.late(r, s))) return;
    if (o.air > 0) return;
    o.air = N.jump.air;
    o.since = 0;
    o.tries++;
    r.emit('jump', { seat: s });
  },
  step(r, dt) {
    const c = N.jump;
    for (const s of r.seats) {
      const o = r.of(s);
      o.since += dt;
      o.rest = Math.max(0, o.rest - dt);
      if (o.air > 0) {
        o.air -= dt;
        if (o.air <= 0) {
          o.air = 0;
          o.rest = c.rest;
          r.emit('land', { seat: s });
        }
      }
      o.down = Math.max(0, o.down - dt);
    }
    for (const w of r.waves)
      if (!w.passed && r.t >= w.at) {
        w.passed = true;
        const over = [];
        for (const s of r.seats) {
          const o = r.of(s);
          if (o.air > 0) {
            o.combo++;
            o.best = Math.max(o.best, o.combo);
            o.points += 10 + Math.min(5, Math.floor(o.combo / c.combo)) + Math.round(3 * (1 - Math.abs(o.since - c.air / 2) / (c.air / 2)));
            over.push(s);
          } else {
            o.combo = 0;
            o.down = 0.5;
            r.emit('trip', { seat: s, word: w.word });
          }
        }
        r.emit('wave', { word: w.word, over: over.length });
      }
  },
  // Опоздал чуть-чуть: нажатие шло до телевизора, прощаем
  late(r, s) {
    const c = N.jump,
      o = r.of(s),
      w = r.waves.findLast(w => w.passed);
    if (w && r.t - w.at < c.early + 0.1 && o.down > 0.3) {
      o.down = 0;
      o.combo = 1;
      o.points += 10;
      o.air = N.jump.air;
      o.since = 0;
      r.emit('jump', { seat: s, saved: true });
      return true;
    }
    return false;
  },
  over: r => r.t >= r.end,
  raw: (r, s) => (r.of(s).tries ? r.of(s).points : 0),
  note: (r, s) => `${r.of(s).points}`,
  bot(r, s, dt, k) {
    const o = r.of(s),
      w = r.waves.find(w => !w.passed);
    if (w !== o.saw) {
      o.saw = w;
      o.lead = r.rnd.chance(0.62 + 0.36 * k) ? r.rnd.range(0.12, 0.48) : r.rnd.range(-0.3, -0.1);
    }
    if (w && r.t >= w.at - o.lead && !o.done?.has(w)) {
      (o.done ??= new Set()).add(w);
      jump.press(r, s, 'go');
    }
  },
};

/* ---------- Звездопад ---------- */
const catching = {
  name: 'Звездопад',
  how: 'Ловите всё подряд, но от врага уворачивайтесь',
  // Пока на экране правила, пульт подсказывает. Началась игра, и слова больше не нужны: все смотрят на экран
  pad: r => (r.on ? { type: 'stick' } : { type: 'stick', title: 'Беги и лови', text: `Берегись: ${r.recipe.foe.word}` }),
  feat: { title: 'Ловец золота', of: o => o.gold, from: 1, say: n => `золотых: ${n}` },
  // Места вперемешку: в середине ловить удобнее, и это не должно доставаться всегда одному
  start(r) {
    r.drops = [];
    r.next = 0.5;
    r.id = 0;
    const n = r.seats.length,
      spots = r.rnd.shuffle(r.seats.map((_, i) => i));
    r.seats.forEach((s, k) => {
      const i = spots[k];
      Object.assign(r.of(s), { x: (i + 1) / (n + 1), v: 0, points: 0, stun: 0, face: i < n / 2 ? 1 : -1, hits: 0, gold: 0, moved: false, hit: 0, spot: i });
    });
  },
  step(r, dt) {
    const c = N.catch,
      late = clamp(r.t / c.time, 0, 1),
      n = r.seats.length;
    r.next -= dt;
    if (r.next <= 0 && r.t < c.time - 2) {
      r.next = (c.every / (0.62 + n * 0.19)) * r.rnd.range(0.7, 1.3) * lerp(1.15, 0.72, late);
      const roll = r.rnd.next(),
        kind = roll < c.foe ? 'foe' : roll < c.foe + c.gold ? 'gold' : 'good',
        thing = kind === 'foe' ? null : r.rnd.pick(r.recipe.things);
      r.drops.push({
        id: r.id++,
        kind,
        word: thing?.word ?? r.recipe.foe.word,
        x: r.rnd.range(0.06, 0.94),
        drift: r.rnd.range(-0.03, 0.03),
        y: 0,
        time: lerp(c.fall, c.fallFast, late) * r.rnd.range(0.88, 1.15) * (kind === 'gold' ? 0.8 : 1),
        spin: r.rnd.range(-1, 1),
      });
    }
    for (const s of r.seats) {
      const o = r.of(s),
        want = o.stun > 0 ? 0 : clamp(s.input?.x ?? 0, -1, 1);
      if (Math.abs(want) > 0.15) o.moved = true;
      o.stun = Math.max(0, o.stun - dt);
      o.v = lerp(o.v, want * c.speed, 1 - Math.exp(-c.accel * dt));
      o.x = clamp(o.x + o.v * dt, 0.04, 0.96);
      if (Math.abs(o.v) > 0.05) o.face = Math.sign(o.v);
    }
    // С разбега сталкиваются и отлетают, а потом проходят насквозь: иначе крайние заперты у края
    const wide = c.bump * (n > 4 ? 1 : 1.35);
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const a = r.of(r.seats[i]),
          b = r.of(r.seats[j]),
          d = b.x - a.x,
          side = Math.sign(d) || Math.sign(b.spot - a.spot);
        if (Math.abs(d) > wide) continue;
        if (Math.abs(d) < wide * 0.7) {
          a.x = clamp(a.x - side * c.shy * dt, 0.04, 0.96);
          b.x = clamp(b.x + side * c.shy * dt, 0.04, 0.96);
        } // стоящие рядом понемногу расходятся
        if (a.hit > r.t || b.hit > r.t || (a.v - b.v) * side < 0.5) continue;
        const v = a.v;
        a.v = b.v * 0.9;
        b.v = v * 0.9;
        a.hit = b.hit = r.t + c.pass;
        r.emit('bump', { seat: r.seats[i], other: r.seats[j] });
      }
    // Кто ещё не тронул джойстик, ничего не ловит и ни во что не врезается
    for (const d of r.drops) {
      d.y += dt / d.time;
      d.x = clamp(d.x + d.drift * dt, 0.04, 0.96);
      if (d.y >= 0.9 && d.y < 1.02 && !d.gone) {
        let best = null;
        for (const s of r.seats) {
          const o = r.of(s),
            far = Math.abs(o.x - d.x);
          if (!o.moved || o.stun > 0 || far > c.hand + (d.kind === 'foe' ? -0.018 : 0)) continue;
          const luck = far + r.rnd.range(0, 0.02);
          if (!best || luck < best.luck) best = { s, o, luck };
        } // стоят почти на одном месте: решает случай, а не номер
        if (best) {
          d.gone = true;
          if (d.kind === 'foe') {
            best.o.stun = c.stun;
            best.o.points = Math.max(0, best.o.points - 2);
            r.emit('hurt', { seat: best.s, word: d.word, x: d.x });
          } else {
            const got = d.kind === 'gold' ? 3 : 1;
            best.o.points += got;
            best.o.hits++;
            if (got > 1) best.o.gold++;
            r.emit('got', { seat: best.s, got, word: d.word, x: d.x, id: d.id });
          }
        }
      }
      if (d.y >= 1.02 && !d.gone) {
        d.gone = true;
        r.emit('splash', { x: d.x, kind: d.kind });
      }
    }
    r.drops = r.drops.filter(d => !d.gone);
  },
  over: r => r.t >= N.catch.time,
  raw: (r, s) => r.of(s).points,
  note: (r, s) => `${r.of(s).points}`,
  bot(r, s, dt, k) {
    const o = r.of(s),
      c = N.catch;
    o.think = (o.think ?? 0) - dt;
    if (o.think <= 0) {
      // Решает несколько раз в секунду, слабый реже и поздно замечает. К чужой добыче почти не бежит
      o.think = lerp(0.5, 0.12, k) * r.rnd.range(0.7, 1.3);
      let best = null;
      o.run = 0;
      for (const d of r.drops) {
        if (d.y < lerp(0.45, 0.05, k)) continue;
        const left = (0.92 - d.y) * d.time,
          at = d.x + d.drift * left,
          dx = at - o.x;
        if (d.kind === 'foe') {
          if (Math.abs(dx) < 0.085 && left < lerp(0.3, 1, k)) o.run = dx >= 0 ? -1 : 1;
        } else if (Math.abs(dx) / c.speed < left + 0.1) {
          const other = r.seats.some(z => z !== s && Math.abs(r.of(z).x - at) < Math.abs(dx) - 0.02),
            v = ((d.kind === 'gold' ? 3 : 1) * (other ? lerp(0.9, 0.3, k) : 1)) / (left + 0.5) - Math.abs(dx);
          if (!best || v > best.v) best = { v, at };
        }
      }
      o.goal = best?.at ?? null;
    }
    const dx = o.goal === null || o.goal === undefined ? 0 : o.goal - o.x;
    s.input = { x: o.run || (Math.abs(dx) < 0.012 ? 0 : Math.sign(dx) * clamp(Math.abs(dx) * 9, 0.25, 1)) * lerp(0.7, 1, k) };
  },
};

/* ---------- Подделка ---------- */
// Похожи ли два рисунка: растягиваем оба до одного размера и меряем, как далеко линии одного от линий другого, в обе стороны
const cloud = lines => {
  const pts = [];
  let x0 = 9,
    y0 = 9,
    x1 = -9,
    y1 = -9;
  for (const l of lines)
    for (const [x, y] of l) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  const size = Math.max(x1 - x0, y1 - y0, 0.08),
    cx = (x0 + x1) / 2,
    cy = (y0 + y1) / 2,
    put = (x, y) => pts.push([(x - cx) / size, (y - cy) / size]);
  let len = 0;
  for (const l of lines) for (let i = 1; i < l.length; i++) len += Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]);
  const gap = Math.max(0.012, len / 220);
  for (const l of lines) {
    put(...l[0]);
    let rest = gap;
    for (let i = 1; i < l.length; i++) {
      const [ax, ay] = l[i - 1],
        [bx, by] = l[i],
        d = Math.hypot(bx - ax, by - ay);
      let at = rest;
      while (at <= d) {
        put(ax + ((bx - ax) * at) / d, ay + ((by - ay) * at) / d);
        at += gap;
      }
      rest = at - d;
    }
  }
  return { pts, size, len: len / size, box: [(x1 - x0) / size, (y1 - y0) / size] };
};
// Какая доля точек A лежит рядом с линиями B. Рядом это до 2 сотых листа, дальше 10 сотых уже мимо
const near = (A, B) => {
  let sum = 0;
  for (const [x, y] of A) {
    let best = 9;
    for (const [u, v] of B) {
      const d = (x - u) ** 2 + (y - v) ** 2;
      if (d < best) best = d;
    }
    sum += clamp(1 - (Math.sqrt(best) - 0.02) / 0.085, 0, 1);
  }
  return sum / A.length;
};
export function alike(a, b) {
  const A = (a ?? []).filter(l => l.length),
    B = (b ?? []).filter(l => l.length);
  if (!A.length || !B.length) return 0;
  const p = cloud(A),
    q = cloud(B),
    found = near(p.pts, q.pts),
    fits = near(q.pts, p.pts),
    both = (2 * found * fits) / (found + fits || 1);
  const ink = Math.min(p.len, q.len) / Math.max(p.len, q.len, 0.01),
    form = 1 - 0.5 * (Math.abs(p.box[0] - q.box[0]) + Math.abs(p.box[1] - q.box[1]));
  return Math.round(100 * clamp(clamp((both - 0.34) / 0.6, 0, 1) * (0.5 + 0.5 * Math.min(1, ink * 1.3)) * form, 0, 1));
}
const fake = {
  name: 'Подделка',
  how: 'Запомните рисунок и повторите его по памяти',
  pad: (r, s) =>
    r.stage === 'draw'
      ? { type: 'draw', key: `fake-${r.of(s).sheet}`, title: 'По памяти', confirm: 'Готово', buttons: [{ id: 'wipe', label: 'Стереть' }] }
      : { type: 'notice', icon: r.stage === 'show' ? 'draw' : 'star', title: r.stage === 'show' ? 'Запоминай рисунок' : 'Смотри на экран' },
  feat: { title: 'Лучшая подделка', of: o => o.percent, from: 40, say: n => `${n}%` },
  start(r) {
    r.stage = 'show';
    r.model = r.pickModel();
    for (const s of r.seats) Object.assign(r.of(s), { lines: [], sheet: 0, done: false, percent: 0 });
  },
  press(r, s, b) {
    const o = r.of(s);
    if (b === 'wipe' && r.stage === 'draw' && !o.done) {
      o.lines = [];
      o.sheet++;
      r.emit('wipe', { seat: s });
      r.repad();
    }
  },
  line(r, s, e) {
    const o = r.of(s);
    if (r.stage !== 'draw' || o.done) return;
    pen(o.lines, e);
    if (e.start) r.emit('pen', { seat: s });
  },
  answer(r, s, v) {
    const o = r.of(s);
    if (r.stage !== 'draw' || o.done) return;
    const lines = trim(v);
    if (lines.length) o.lines = lines;
    o.done = true;
    r.emit('ready', { seat: s });
  },
  step(r) {
    const c = N.fake;
    if (r.stage === 'show' && r.t >= c.show) {
      r.stage = 'draw';
      r.mark = r.t;
      r.emit('hide', {});
      r.repad();
    }
    if (r.stage === 'draw' && (r.t >= r.mark + c.draw || r.seats.every(s => r.of(s).done || gone(s)))) {
      r.stage = 'reveal';
      r.mark = r.t;
      for (const s of r.seats) {
        const o = r.of(s);
        o.done = true;
        o.percent = alike(r.model.lines, o.lines);
      }
      r.emit('compare', {});
      r.repad();
    }
  },
  left: r => (r.stage === 'draw' ? Math.max(0, r.mark + N.fake.draw - r.t) : null),
  over: r => r.stage === 'reveal' && r.t >= r.mark + N.fake.reveal,
  raw: (r, s) => r.of(s).percent,
  note: (r, s) => `${r.of(s).percent}%`,
  bot(r, s, dt, k) {
    const o = r.of(s);
    if (r.stage === 'draw' && !o.done) {
      o.plan ??= smudge(r.model.lines, r.rnd, lerp(0.2, 0.06, k));
      o.at = (o.at ?? 0) + dt / (N.fake.draw * 0.55);
      const n = Math.ceil(o.plan.length * Math.min(1, o.at));
      o.lines = o.plan.slice(0, n);
      if (o.at >= 1) {
        o.done = true;
        r.emit('ready', { seat: s });
      }
    }
  },
};
// Кусок линии от телефона дописываем к рисунку. Точек не больше, чем нужно картинке
export function pen(lines, { points, start }) {
  if (!Array.isArray(points) || !points.length) return;
  if (start || !lines.length) {
    if (lines.length < 220) lines.push([]);
    else return;
  }
  const l = lines.at(-1);
  for (const p of points)
    if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) {
      const x = clamp(p[0], -1, 1),
        y = clamp(p[1], -1, 1),
        z = l.at(-1);
      if (!z || Math.hypot(x - z[0], y - z[1]) > 0.008) l.push([x, y]);
    }
  if (!l.length) lines.pop();
}
export const trim = v => {
  const out = [];
  for (const l of Array.isArray(v) ? v.slice(0, 220) : []) if (Array.isArray(l)) pen(out, { points: l, start: true });
  return out;
};
const smudge = (lines, rnd, how) => {
  const a = rnd.range(-0.25, 0.25) * how * 3,
    sx = 1 + rnd.range(-1, 1) * how,
    sy = 1 + rnd.range(-1, 1) * how;
  return lines.map(l => {
    const dx = rnd.range(-how, how) * 0.5,
      dy = rnd.range(-how, how) * 0.5;
    return l.map(([x, y]) => [
      clamp((x * Math.cos(a) - y * Math.sin(a)) * sx + dx + rnd.range(-how, how) * 0.12, -1, 1),
      clamp((x * Math.sin(a) + y * Math.cos(a)) * sy + dy + rnd.range(-how, how) * 0.12, -1, 1),
    ]);
  });
};

/* ---------- Караоке ---------- */
const karaoke = {
  name: 'Караоке',
  how: 'Послушайте Микрофон и повторите ритм кнопкой',
  pad: () => ({ type: 'buttons', buttons: [{ id: 'go', label: 'Пой!' }] }),
  feat: { title: 'Голос сезона', of: o => o.hits, from: 5, say: (n, r) => `${n} из ${r.max}` },
  start(r) {
    const c = N.karaoke;
    let at = 0.8;
    r.lines = r.recipe.lines.map((l, i) => {
      // Каждый слог это доля. Между словами чуть длиннее, на знаке ещё длиннее
      const notes = [];
      let t = 0;
      const beat = c.beat * (1 - 0.07 * i);
      for (const word of l.text.split(/\s+/).filter(Boolean)) {
        const parts = syllables(word);
        parts.forEach((p, k) => {
          notes.push({ text: p, t, end: k === parts.length - 1 });
          t += beat;
        });
        if (/[.,!?…:;]$/.test(word)) t += beat;
        else if (parts.length > 1 || r.rnd.chance(0.3)) t += beat * (parts.length % 2 ? 0.5 : 0);
      }
      const len = t,
        sing = at,
        back = at + len + c.lead;
      at = back + len + c.tail;
      return { text: l.text, by: l.by, notes, len, sing, back, end: at - 0.2 };
    });
    r.end = at;
    r.max = r.lines.reduce((n, l) => n + l.notes.length, 0);
    for (const s of r.seats) Object.assign(r.of(s), { hits: 0, points: 0, combo: 0, got: new Map(), mood: 0, pressed: 0 });
    r.said = -1;
    r.now = null;
    r.turn = null;
  },
  press(r, s, b) {
    const c = N.karaoke,
      o = r.of(s);
    if (b !== 'go') return;
    o.pressed++;
    const l = r.now;
    if (!l || r.turn !== 'back') {
      r.emit('hum', { seat: s, early: true });
      return;
    }
    const at = r.t - l.back;
    let best = null;
    l.notes.forEach((n, i) => {
      const d = at - n.t;
      if (d >= -c.early && d <= c.late && !o.got.get(l)?.has(i) && (!best || Math.abs(d - 0.04) < Math.abs(best.d - 0.04))) best = { i, d };
    });
    if (!best) {
      o.combo = 0;
      o.points = Math.max(0, o.points - 1);
      r.emit('hum', { seat: s });
      return;
    } // мимо ноты: минус очко, поэтому долбить без разбора невыгодно
    if (!o.got.has(l)) o.got.set(l, new Set());
    o.got.get(l).add(best.i);
    o.hits++;
    o.combo++;
    const clean = Math.abs(best.d - 0.04) < 0.09;
    o.points += clean ? 3 : 2;
    r.emit('hit', { seat: s, i: best.i, clean, combo: o.combo });
  },
  step(r) {
    const l = r.lines.find(l => r.t < l.end) ?? null,
      turn = !l || r.t < l.sing ? null : r.t < l.sing + l.len ? 'sing' : r.t >= l.back - 0.5 ? 'back' : 'wait';
    if (l !== r.now) {
      r.now = l;
      r.said = -1;
      if (l) r.emit('line', { line: l });
    }
    if (turn !== r.turn) {
      r.turn = turn;
      r.emit('turn', { turn });
      r.said = -1;
    }
    if (l && (turn === 'sing' || turn === 'back')) {
      const at = r.t - (turn === 'sing' ? l.sing : l.back);
      let i = -1;
      l.notes.forEach((n, k) => {
        if (at >= n.t) i = k;
      });
      if (i > r.said) {
        r.said = i;
        r.emit('note', { i, note: l.notes[i], sing: turn === 'sing', line: l });
      }
    }
  },
  over: r => r.t >= r.end,
  raw: (r, s) => r.of(s).points,
  note: (r, s) => `${r.of(s).hits} из ${r.max}`,
  bot(r, s, dt, k) {
    const o = r.of(s),
      l = r.now;
    if (!l || r.turn !== 'back') return;
    if (o.line !== l) {
      o.line = l;
      o.plan = l.notes.filter(() => r.rnd.chance(0.6 + 0.38 * k)).map(n => n.t + r.rnd.range(-0.08, 0.2) * (1.4 - k));
    }
    if (o.plan.length && r.t - l.back >= o.plan[0]) {
      o.plan.shift();
      karaoke.press(r, s, 'go');
    }
  },
};

/* ---------- Память и Сговор: вопрос всем сразу ---------- */
const asking = (list, c, judge) => ({
  pad: (r, s) => {
    const q = r.q;
    return r.stage === 'ask' && q
      ? {
          type: 'choice',
          key: `${r.spec.game}-${r.index}-${r.n}`,
          title: q.short,
          confirm: false,
          options: q.options.map((label, i) => ({ id: String(i), label })),
        }
      : { type: 'notice', icon: 'star', title: r.of(s).last === undefined ? 'Смотри на экран' : r.of(s).last > 0 ? 'Есть!' : 'Мимо' };
  },
  start(r) {
    r.list = list(r).map(q => ({ ...q, short: q.ask.length > 40 ? 'Вопрос на экране' : q.ask }));
    r.n = -1;
    r.stage = 'reveal';
    r.mark = -9;
    r.q = null;
    for (const s of r.seats) Object.assign(r.of(s), { points: 0, pick: null, when: 0, last: undefined, right: 0 });
    next(r);
  },
  answer(r, s, v) {
    const o = r.of(s),
      i = Number(v);
    if (r.stage !== 'ask' || o.pick !== null || !r.q.options[i]) return;
    o.pick = i;
    o.when = r.t - r.mark;
    r.emit('ready', { seat: s });
  },
  step(r) {
    if (r.stage === 'ask' && (r.t >= r.mark + c().ask || (r.seats.every(s => r.of(s).pick !== null || gone(s)) && r.t > r.mark + 1.6))) {
      r.stage = 'reveal';
      r.mark = r.t;
      judge(r);
      r.emit('verdict', { good: r.seats.filter(s => r.of(s).last > 0).length });
      r.repad();
    } else if (r.stage === 'reveal' && r.t >= r.mark + c().reveal) {
      if (r.n < r.list.length - 1) next(r);
      else r.finished = true;
    }
  },
  left: r => (r.stage === 'ask' ? Math.max(0, r.mark + c().ask - r.t) : null),
  over: r => !!r.finished,
  raw: (r, s) => r.of(s).points,
  note: (r, s) => `${r.of(s).points}`,
  bot(r, s, dt, k) {
    const o = r.of(s);
    if (r.stage !== 'ask' || o.pick !== null) {
      o.think = null;
      return;
    }
    o.think ??= r.rnd.range(1.8, 5.5);
    o.think -= dt;
    if (o.think <= 0) this.answer(r, s, r.q.right >= 0 && r.rnd.chance(0.35 + 0.6 * k) ? r.q.right : r.rnd.int(r.q.options.length));
  },
});
function next(r) {
  r.n++;
  r.q = r.list[r.n];
  r.stage = 'ask';
  r.mark = r.t;
  for (const s of r.seats) {
    r.of(s).pick = null;
    r.of(s).last = undefined;
  }
  r.emit('ask', { q: r.q });
  r.repad();
}
const quiz = {
  name: 'Память',
  how: 'Вспомните рассказы. Кто быстрее, тому больше',
  feat: { title: 'Память слона', of: o => o.right, from: 2, say: (n, r) => `${n} из ${r.list.length}` },
  ...asking(
    r => r.recipe.quiz,
    () => N.quiz,
    r => {
      const c = N.quiz;
      for (const s of r.seats) {
        const o = r.of(s);
        o.last = o.pick === r.q.right ? c.right + Math.round(c.speed * (1 - o.when / c.ask)) : 0;
        o.points += o.last;
        if (o.last) o.right++;
      }
    }
  ),
};
const vote = {
  name: 'Сговор',
  how: 'Угадайте, что выберет большинство',
  feat: { title: 'Голос народа', of: o => o.right, from: 2, say: (n, r) => `${n} из ${r.list.length}` },
  ...asking(
    r => r.recipe.votes,
    () => N.vote,
    r => {
      const n = r.q.options.map((_, i) => r.seats.filter(s => r.of(s).pick === i).length),
        top = Math.max(...n);
      const agreed = top > 1 || (top > 0 && r.seats.length === 1);
      r.tops = agreed ? n.map((x, i) => (x === top ? i : -1)).filter(i => i >= 0) : [];
      for (const s of r.seats) {
        const o = r.of(s);
        o.last = o.pick !== null && r.tops.includes(o.pick) ? top * 10 + Math.round(3 * (1 - o.when / N.vote.ask)) : 0;
        o.points += o.last;
        if (o.last) o.right++;
      }
    }
  ),
};

/* ---------- Жадность ---------- */
const greedy = {
  name: 'Жадность',
  how: 'Держите кнопку, но отпустите раньше, чем лопнет',
  pad: (r, s) => ({ type: 'buttons', buttons: [{ id: 'hold', label: r.of(s).word, enabled: r.stage !== 'show' && !r.of(s).out }] }),
  feat: { title: 'Рекорд жадности', of: o => o.record, from: 20, say: String },
  start(r) {
    r.go = -1;
    r.stage = 'show';
    r.mark = -9;
    for (const s of r.seats)
      Object.assign(r.of(s), { word: r.itemOf(s), points: 0, size: 0, out: false, burst: false, kept: 0, holding: false, tried: 0, record: 0 });
    greedy.begin(r);
  },
  begin(r) {
    r.go++;
    r.stage = 'hold';
    r.mark = r.t;
    const c = N.greedy;
    r.burst = c.ready + c.burstFrom + (c.burstTo - c.burstFrom) * Math.pow(r.rnd.next(), 1.15);
    for (const s of r.seats) Object.assign(r.of(s), { size: 0, out: false, burst: false, kept: 0, holding: false });
    r.emit('go', { n: r.go + 1 });
    r.repad();
  },
  grow: t => Math.round(10 * Math.pow(Math.max(0, t), N.greedy.grow)),
  press(r, s, b) {
    const o = r.of(s);
    if (b !== 'hold' || r.stage !== 'hold' || o.out || o.holding) return;
    o.holding = true;
    o.from = Math.max(r.t, r.mark + N.greedy.ready);
    o.tried++;
    r.emit('hold', { seat: s });
  },
  release(r, s, b, forced) {
    const o = r.of(s);
    if (b !== 'hold' || !o.holding || r.stage !== 'hold') return;
    o.holding = false;
    if (forced) {
      o.size = 0;
      return;
    }
    if (o.size < 2) {
      o.size = 0;
      return;
    }
    o.out = true;
    o.kept = o.size;
    o.record = Math.max(o.record, o.kept);
    o.points += o.kept;
    r.emit('keep', { seat: s, got: o.kept });
    r.repad();
  },
  step(r) {
    const c = N.greedy,
      at = r.t - r.mark;
    if (r.stage === 'hold') {
      for (const s of r.seats) {
        const o = r.of(s);
        if (o.holding) o.size = greedy.grow(r.t - o.from);
      }
      r.danger = clamp((at - c.ready - c.burstFrom) / (c.burstTo - c.burstFrom), 0, 1);
      const live = r.seats.filter(s => r.of(s).holding);
      if (at >= r.burst || (at > c.ready + 1.2 && r.seats.every(s => r.of(s).out))) {
        const boom = at >= r.burst;
        for (const s of live) {
          const o = r.of(s);
          o.holding = false;
          o.burst = true;
          o.out = true;
          r.emit('pop', { seat: s, lost: o.size });
        }
        r.stage = 'show';
        r.mark = r.t;
        r.limit = greedy.grow(r.burst - N.greedy.ready);
        r.emit('boom', { n: live.length, boom, limit: r.limit });
        r.repad();
      }
    } else if (at >= c.show) {
      if (r.go < c.goes - 1) greedy.begin(r);
      else r.finished = true;
    }
  },
  over: r => !!r.finished,
  raw: (r, s) => r.of(s).points,
  note: (r, s) => `${r.of(s).points}`,
  bot(r, s, dt, k) {
    const o = r.of(s),
      at = r.t - r.mark;
    if (r.stage !== 'hold' || o.out) {
      o.plan = null;
      return;
    }
    o.plan ??= N.greedy.ready + r.rnd.range(1.3, 3.6 + 1.6 * k);
    if (!o.holding && at > 0.5) greedy.press(r, s, 'hold');
    else if (o.holding && at > o.plan) greedy.release(r, s, 'hold', false);
  },
};

/* ---------- Битва ---------- */
const boss = {
  name: 'Битва',
  how: 'Жмите слово, которое кричит ваш герой. На «Замрите!» не жмите ничего',
  pad: (r, s) => ({ mode: 'boss', words: r.of(s).words }),
  tap: (r, s, i) => boss.press(r, s, 'w' + i),
  feat: { title: 'Гроза злодеев', of: o => o.hits, from: 6, say: n => `ударов: ${n}` },
  life: n => Math.round(N.boss.hp * (n + (n === 1 ? 0.15 : 0)) * (n > 4 ? 0.94 : 1)),
  leave(r) {
    const n = r.seats.length;
    if (!n || r.down) return;
    const max = boss.life(n);
    r.hp *= max / r.max;
    r.max = max;
  }, // ушёл боец, и врагу убавили жизни
  start(r) {
    const c = N.boss;
    r.max = r.hp = boss.life(r.seats.length);
    r.calm = c.freezeEvery;
    r.frozen = 0;
    r.warn = 0;
    r.down = false;
    r.end = null;
    for (const s of r.seats) {
      const o = r.of(s);
      Object.assign(o, { words: r.words(s), call: r.rnd.int(4), hits: 0, dmg: 0, stun: 0, wrong: 0, combo: 0 });
    }
  },
  press(r, s, b) {
    const c = N.boss,
      o = r.of(s),
      i = Number(String(b).slice(1));
    if (!/^w[0-3]$/.test(b) || o.stun > 0 || r.down) return;
    if (r.frozen > 0) {
      o.stun = c.stun;
      o.combo = 0;
      r.emit('zap', { seat: s });
      return;
    }
    const rage = r.hp <= r.max * c.finish;
    if (rage || i === o.call) {
      o.hits++;
      o.combo++;
      const hard = o.combo > 0 && o.combo % 6 === 0,
        dmg = rage ? 0.6 : hard ? 2 : 1;
      o.dmg += dmg;
      r.hp = Math.max(0, r.hp - dmg);
      const word = o.words[i];
      if (!rage) {
        let to = r.rnd.int(3);
        if (to >= o.call) to++;
        o.call = to;
      }
      r.emit('strike', { seat: s, word, hard, rage });
      if (r.hp <= 0) {
        r.down = true;
        r.end = r.t + 2.6;
        r.emit('slain', { seat: s });
      } else if (!r.angry && r.hp <= r.max * c.finish) {
        r.angry = true;
        r.emit('rage', {});
      }
    } else {
      o.wrong++;
      o.combo = 0;
      o.stun = c.wrong;
      r.emit('miss', { seat: s });
    }
  },
  step(r, dt) {
    const c = N.boss;
    for (const s of r.seats) {
      const o = r.of(s);
      o.stun = Math.max(0, o.stun - dt);
    }
    if (r.down) return;
    if (r.warn > 0) {
      r.warn -= dt;
      if (r.warn <= 0) {
        r.warn = 0;
        r.frozen = c.freeze;
        r.emit('freeze', {});
      }
    } else if (r.frozen > 0) {
      r.frozen -= dt;
      if (r.frozen <= 0) {
        r.frozen = 0;
        r.calm = c.freezeEvery * r.rnd.range(0.8, 1.1);
        r.emit('thaw', {});
      }
    } else if (!r.angry && (r.calm -= dt) <= 0) {
      r.warn = c.warn;
      r.emit('inhale', {});
    }
    if (r.t >= c.time && r.end === null) {
      r.end = r.t + 2.2;
      r.escaped = true;
      r.down = true;
      r.emit('escape', {});
    }
  },
  left: r => (r.down ? null : Math.max(0, N.boss.time - r.t)),
  over: r => r.end !== null && r.t >= r.end,
  raw: (r, s) => r.of(s).dmg,
  half: r => !!r.escaped,
  note: (r, s) => `${Math.round(r.of(s).dmg)}`,
  bot(r, s, dt, k) {
    const o = r.of(s);
    o.next = (o.next ?? 0.9) - dt;
    if (r.frozen > 0 || r.warn > 0) {
      if (o.next < 0.3) o.next = r.rnd.chance(0.1 * (1 - k)) ? 0.3 : 0.5;
      if (o.next > 0.3) return;
    }
    if (o.next <= 0 && o.stun <= 0) {
      o.next = r.rnd.range(0.75, 1.25) / lerp(0.55, 1.5, k);
      boss.press(r, s, 'w' + (r.rnd.chance(0.06 + 0.1 * (1 - k)) ? (o.call + 1) % 4 : o.call));
    }
  },
};

export const ROUNDS = { race, grab, jump, catch: catching, fake, karaoke, quiz, greedy, boss, vote };
export { say, cap };
