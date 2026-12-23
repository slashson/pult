// Кирпичики бега, часть вторая: площадки, которые движутся в такт, верхние дороги, смелые места и Цыц.
const BEAT = 4;

export const more = {
  /* ---------- в такт ---------- */
  // Мостик, который сыплется за спиной
  bridge(n, beats = 3) {
    this.to(n); const { h, c } = this, k = Math.round(beats * BEAT / 2); this.gap(beats * BEAT);
    for (let i = 0; i < k; i++) this.put('crumble', c + 1 + i * 2, h, { w: 2 });
    for (let b = n; b < n + beats; b += .5) this.note(this.beat(b) + 1, h + .9);
    return this.flat(.8);
  },
  // Площадки над пропастью, прыжок каждые две доли. list: высота каждой против прошлой, end: насколько выше последней земля за пропастью.
  // kind: 'bloom' цветок раскрывается прямо под ногами, 'eq' столбик вырастает, 'ledge' просто полка, 'isle' островок
  steps(n, list, kind = 'bloom', { end = 0, wide = 4.6 } = {}) {
    this.to(n); const h0 = this.h, total = (list.length + 1) * 2 * BEAT, wrap = v => ((v % 1) + 1) % 1; let { h } = this;
    this.flat(1.4).jumpTrail(this.beat(n), h, { drop: list[0] }).accent(n, 'jump');
    list.forEach((dh, i) => {
      const at = n + 2 + i * 2, c = this.beat(at) - .2; h += dh;
      if (kind === 'bloom') this.put('bloom', c, h, { w: wide, beats: 4, phase: wrap(.25 - at / 4) });
      else if (kind === 'eq') this.put('eq', c, h - 11, { w: wide, h: 11, beats: 4, phase: wrap(.5 - at / 4), low: .55 });
      else if (kind === 'ledge') this.ledge(c - wide / 2, h, wide, { bow: .15 }); else this.island(c - wide / 2, h, wide, 1.6, { round: 1 });
      this.accent(at, 'jump').jumpTrail(this.beat(at), h, { drop: list[i + 1] ?? end });
    });
    return this.gap(total - 1.4 - 2.7, h + end - h0).flat(2.9);
  },
  // Тугая струна: прыжок на доле n, на n + 2 прогнулась и выстрелила, сели через beats долей после неё
  spring(n, { beats = 3, dh = 0 } = {}) {
    this.to(n); const { h } = this, hold = .2 * this.run.bpm / 60, power = this.powerFor((beats - hold) * BEAT, dh), from = this.beat(n) + 5.8;
    this.flat(1.6).gap((beats + 2) * BEAT - 1.6 - 2.3, dh).flat(2.7).sling(from, h, 5.4, { power }).jumpTrail(this.beat(n), h);
    return this.trail('drum', this.beat(n + 2 + hold), h, { power, drop: dh, from: 1 }).accent(n, 'jump').accent(n + 2, 'spring');
  },
  // Труба: сама засасывает на доле n и выплёвывает через beats долей на dh выше. path: точки посередине [доли от начала, высота]
  tube(n, { beats = 3, dh = 4, path = [], up = 3 } = {}) {
    this.to(n);
    const { h } = this, a = this.beat(n) + 1.6, z = this.beat(n + beats), pts = [[a, h + .85], [a + 1.6, h + 1.1], ...path.map(([b, q]) => [this.beat(n + b), h + q]), [z, h + dh + 1.6]];
    this.flat(4).gap(beats * BEAT - 4 + 2, dh).flat(5.5).pipe(pts, { speed: 1, vx: this.run.speed, vy: -up * 360 });
    const th = this.things.at(-1); let long = 0;
    for (let i = 1; i < th.path.length; i++) long += Math.hypot(th.path[i][0] - th.path[i - 1][0], th.path[i][1] - th.path[i - 1][1]);
    th.speed = long / ((beats - .4) * 60 / this.run.bpm); return this.accent(n, 'pipe').accent(n + beats, 'pipe');
  },

  /* ---------- две дороги ---------- */
  // Верхняя дорога: полка над землёй до доли n + beats, прыжок на неё на доле n. Курсор не двигает: дальше стройте нижнюю, но без прыжков.
  // Ставьте, когда земля под ней уже есть, или дайте h0. holes: [доля, …] разрывы, где надо прыгнуть ещё раз. rise: на сколько выше земли на доле n
  high(n, beats, { rise = 3.4, holes = [], notes = true, dh = 0, bow = 0, h0 = this.on(this.beat(n)) } = {}) {
    const h = h0 + rise, total = beats * BEAT, up = c => h + dh * (c - this.beat(n)) / total, acts = [{ beat: n, kind: 'jump' }];
    let a = this.beat(n) + 2.8, at = n;
    for (const cut of [...holes, null]) {
      const z = cut === null ? this.beat(n + beats) : this.beat(cut) + 1.4, w = z - a;
      this.ledges.push({ id: this.name('ledge'), mat: 'alt', pts: Array.from({ length: 5 }, (_, i) => [(a + w * i / 4) * 60, -(up(a + w * i / 4) + bow * Math.sin(Math.PI * i / 4)) * 60]) });
      if (notes) for (let b = Math.max(at + 1.5, (a - this.beat(0)) / BEAT); b < (z - this.beat(0)) / BEAT - .3; b += .5) this.note(this.beat(b) + .8, up(this.beat(b) + .8) + .9);
      if (cut !== null) {
        acts.push({ beat: cut, kind: 'jump' }); if (notes) this.jumpTrail(this.beat(cut), up(this.beat(cut)), { last: 3 }); a = this.beat(cut) + 6; at = cut;
      }
    }
    return this.dare(n, n + beats + 1, acts, { min: Math.min(h, h + dh) - .8 });
  },
  // Смелое место: другой способ пройти доли от a до z. min: ниже этой высоты не падать. Песню не меняет, sim-solve проверит его отдельно
  dare(a, z, accents, extra = {}) { this.dares.push({ from: a, to: z, accents, ...extra }); return this; },
  // Звучик на высоте up над землёй (или над высотой h), бац по нему на доле n. accents: что ещё нажать по дороге
  voice(voice, n, { up = 3.6, h, ahead = 2.4, how = 'bac', from = n - .4, to = n + .4, accents = [] } = {}) {
    const c = this.beat(n) + ahead; this.put('cage', c, (h ?? this.on(c)) + up, { voice });
    const old = this.dares.find(d => d.from <= n && d.to >= n && d.voice === undefined && !accents.length), sort = (p, q) => p.beat - q.beat;
    if (old) { old.accents = [...old.accents, { beat: n, kind: how }].sort(sort); old.voice = voice; return this; }
    return this.dare(from, to, [...accents, { beat: n, kind: how }].sort(sort), { voice });
  },

  /* ---------- Цыц ---------- */
  // На доле n подлетает: ровно и пусто. Через 8 долей вторая попытка, там тоже оставьте пустое ровное место: b.rest(n + 8)
  tsyts(n) { this.rest(n); (this.boss ??= { hits: [] }).hits.push(n); return this.accent(n, 'boss'); },
  rest(n) { this.to(Math.max(n - 1, this.now())); return this.to(n + 1.4); },
  // Последний ТАРАРАМ на доле n: ровно до конца песни
  finale(n) { (this.boss ??= { hits: [] }).final = n; return this.to(n + 1).accent(n, 'tararam'); }
};
