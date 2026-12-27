// Десять сцен, по одной на заготовку. enter ставит всех по местам ещё до «Поехали!», update читает правила раунда r и двигает актёров.
import { N } from './numbers.js';
import { clamp, lerp, ease, smooth, near, MOODS, T } from './stage.js';
import { FOE, GOLD } from './cast.js';
import { h, say, show, css, badge, fit } from './hud.js';

const alive = r => r.seats.filter(s => !s.gone),
  COLD = '#9ad8ff',
  ICE = '#3a97ff',
  BAD = '#ff8a7a',
  PALE = '#c9f2ff',
  WHITE = '#f4f1ea';
const rand = (a, b) => a + Math.random() * (b - a),
  sign = s => (s.bot ? 'М' : s.player.number);
const chips = (v, r, text) => v.hud.chips(true, s => (r.seats.includes(s) ? text(s) : ''));
// Кого-то оглушило: герой тускнеет и трясётся, а в спокойном режиме просто клонится
const daze = (v, a, on, calm = 0) => {
  a.tilt = on ? (v.stage.calm ? 0.16 : Math.sin(v.t * 42) * 0.13) : calm;
  a.u.power.value = on ? 0.55 : 1.3;
};

/* ---------- Погоня ---------- */
const race = {
  total: N.race.time,
  clock: r => Math.max(0, N.race.time - r.t),
  px(x) {
    return lerp(this.x[0], this.x[1], x / N.race.length);
  },
  enter(v, r) {
    const n = r.seats.length,
      st = v.stage,
      tint = MOODS[st.moodName].rings[0],
      gap = Math.min(1.9, 8.8 / n),
      mid = n > 6 ? -1.7 : -0.9,
      size = (this.size = Math.min(2.1, gap * 1.18));
    st.look(n > 4 ? { y: 9.4, look: 0.9, z: 14.6 } : { y: 7.4, look: 1.3, z: 15 });
    st.ringsAt(0, 6.4, 1.15);
    v.glow(0.4);
    v.host(-9.4, -5, 0.5);
    this.x = [-5.5, 6.9];
    this.z = new Map();
    this.mid = mid;
    r.seats.forEach((s, i) => {
      const z = (i - (n - 1) / 2) * gap + mid;
      this.z.set(s, z);
      v.hero(s, size, size).at(this.x[0], 0, z);
      v.strip(0.6, z, 13.4, 0.1, s.player.color, 0.5);
    });
    v.strip(this.x[0] - 0.55, mid, 0.16, n * gap + 1, WHITE, 0.5);
    v.strip(this.x[1] + 0.5, mid, 0.3, n * gap + 1.2, tint, 1.6);
    v.cast.add(v.cast.sign('Финиш'), tint, { w: 3.6, h: 1.5, boil: 0.003 }).at(this.x[1] + 0.3, n > 6 ? 0.9 : 0.1, Math.max(-5.2, mid - (n / 2) * gap - 0.7));
    this.foe = v.foe({ w: size * 1.35, h: size * 1.25 });
    this.foe.at(this.x[0] - 3.4, 0, mid);
  },
  update(v, r, dt) {
    let last = null;
    const names = clamp(3.6 - r.t),
      few = r.seats.length < 5; // ввосьмером у финиша тесно: место вылетает и гаснет, а потом его видно внизу у имени
    for (const s of r.seats) {
      const o = r.of(s),
        a = v.heroes.get(s);
      if (!a) continue;
      const z = this.z.get(s),
        run = clamp(o.v / 22),
        t = v.t * (7 + run * 11) + s.index,
        { color } = s.player;
      a.x = near(a.x, this.px(o.x), 14, dt);
      a.z = z;
      if (a.air <= 0) {
        a.y = Math.abs(Math.sin(t)) * 0.28 * run;
        a.tilt = o.trip > 0 ? Math.sin(o.trip * 30) * 0.3 : -run * 0.16 + Math.sin(t) * 0.09 * run;
      }
      if (!o.place && (!last || o.x < r.of(last).x)) last = s;
      v.tag('num' + s.id, few && o.place ? `${o.place} место` : sign(s), a.x, a.y + a.air + a.high + 0.16, z, { color, cls: few && o.place ? 'place' : 'num', hold: true });
      if (names > 0) v.tag('lane' + s.id, s.player.name, a.x + a.wide / 2 + 0.12, 0.3, z, { color, cls: 'lane', from: '0' }).style.opacity = names;
    }
    const f = this.foe;
    f.x = near(f.x, Math.min(this.px(r.foe.x), this.x[1] + 0.4) - 0.7, 8, dt);
    f.z = near(f.z, last ? this.z.get(last) : this.mid, 3, dt) + 0.02;
    f.y = Math.abs(Math.sin(v.t * 9)) * 0.3;
    f.tilt = -0.14 + Math.sin(v.t * 9) * 0.08;
    v.tag('foe', r.recipe.foe.word, f.x, f.y + f.high + 0.2, f.z, { cls: 'foe', hold: true });
    chips(v, r, s => (r.of(s).place ? { text: `${r.of(s).place} место`, ready: true } : `${Math.round(r.of(s).x)}%`));
  },
  event(v, r, name, d) {
    const a = d.seat && v.heroes.get(d.seat);
    if (!a) return;
    const { color } = d.seat.player,
      st = v.stage;
    if (name === 'step') {
      v.sound.sfx('step', { n: d.n, voice: d.seat.index });
      if (d.n % 3 === 0) st.bit(a.x - 0.4, 0.1, a.z, -1.5, 1.2, 0, color, 0.09, 0.45);
    }
    if (name === 'trip') {
      v.sound.sfx('trip');
      a.squash = 0.35;
      st.burst(a.x, 0.3, a.z, color, 6, { speed: 2 });
    }
    if (name === 'kick') {
      v.sound.sfx('kick');
      st.shake(0.45);
      st.mic.voice = 1;
      a.jump(7);
      a.u.flash.value = 1;
      st.burst(a.x - 0.6, 0.6, a.z, FOE, 24);
      v.pop('Пинок!', a.x, 2, a.z, BAD);
    }
    if (name === 'finish') {
      v.sound.sfx('finish', { n: d.place });
      st.burst(a.x, 1.3, a.z, color, d.place === 1 ? 60 : 24, { speed: 6 });
      a.jump(8);
      if (r.seats.length > 4) v.pop(`${d.place} место`, a.x, a.high + 0.7, a.z, color);
      if (d.place === 1) {
        v.beat(1.4);
        st.mic.voice = 1;
      }
    }
  },
};

/* ---------- Воришки ---------- */
const grab = {
  total: 26,
  clock: r => Math.max(0, r.end - r.t),
  enter(v, r) {
    v.stage.look({ y: 3.1, look: 3.1 });
    v.stage.ringsAt(0, 5.2, 0.8);
    v.glow(0.5);
    v.host();
    v.row(0.7, Math.min(2.6, v.room() * 0.92), 2.2);
    this.sign = null;
    v.hud.top(h('span', '', 'Хватайте слово'), h('b', '', r.target));
  },
  update(v, r, dt) {
    for (const s of alive(r)) {
      const a = v.heroes.get(s);
      if (a) daze(v, a, r.of(s).stun > 0, Math.sin(v.t * 2 + s.index) * 0.04);
    }
    const f = this.sign;
    if (f?.fly) {
      const a = v.heroes.get(f.fly);
      f.way = Math.min(1, f.way + dt / 0.45);
      const e = ease(f.way);
      if (a) f.at(lerp(0, a.x, e), lerp(f.home, 1.4, e) + Math.sin(e * Math.PI), lerp(-1.4, a.z, e));
      f.size = lerp(1, 0.25, e);
      f.fade = 1 - clamp(e * 1.3 - 0.5);
    } else if (f) {
      f.y = f.home + Math.sin(v.t * 3) * 0.06;
      if (!r.now) f.fade = near(f.fade, 0, 9, dt);
    }
    chips(v, r, s => `${r.of(s).points}`.replace('-', '−'));
  },
  event(v, r, name, d) {
    if (name === 'sign') {
      v.cast.remove(this.sign);
      const s = (this.sign = v.cast.add(v.cast.sign(d.word), GOLD, { w: 11, h: 2.7, flat: true, power: 1.1 }));
      Object.assign(s, { home: 4.9, pop: 0.4, way: 0 });
      s.at(0, s.home, -1.4);
      v.sound.sfx('sign');
      v.stage.mic.voice = 0.8;
      return;
    }
    const a = d.seat && v.heroes.get(d.seat);
    if (!a) return;
    const { color } = d.seat.player;
    if (name === 'reach' && a.air <= 0) a.jump(6.5);
    if (name === 'took') {
      v.sound.sfx('took', { n: d.first ? 2 : 0 });
      v.pop(`+${d.got}`, a.x, 3.1, a.z, color);
      v.stage.burst(a.x, 2.6, a.z, color, d.first ? 34 : 14);
      a.u.flash.value = 0.7;
      if (d.first && this.sign) {
        this.sign.fly = d.seat;
        v.beat(0.9);
      }
    }
    if (name === 'caught') {
      v.sound.sfx('wrong');
      v.pop('Не то!', a.x, 3.1, a.z, BAD); // коротко: ошибиться могут все восемь разом
      v.stage.burst(a.x, 1.4, a.z, FOE, 16);
      v.stage.shake(0.2);
    }
  },
};

/* ---------- Скакалка ---------- */
// Микрофон выкрикивает слово, и оно катится на героев вместе с волной: перепрыгивают через само слово
const jump = {
  total: 32,
  side: true,
  clock: r => Math.max(0, r.end - r.t),
  enter(v) {
    v.stage.look({ y: 5.4, look: 2.1, z: 16 });
    v.stage.ringsAt(0, 5.4, 0.74);
    v.glow(0.75);
    v.host(0, -4.9, 0.95);
    this.zone = 1.2;
    v.row(this.zone, Math.min(2.4, v.room() * 0.9), 2);
    v.strip(0, this.zone, 17.4, 0.12, WHITE, 0.32);
    this.ropes = [];
    this.next = 0;
  },
  wave(v, w) {
    const n = this.next++,
      tint = MOODS[v.stage.moodName].rings[n % 4],
      line = v.strip(0, -5, 26, 0.9, tint, 1.7, 0.1),
      word = v.cast.add(v.cast.sign(w.word), tint, { w: 4.6, h: 0.95, hot: 0.7 });
    word.fade = 0;
    this.ropes.push({ w, line, word, x: [0, -5.2, 5.2][n % 3], k: 0 });
    v.stage.mic.voice = 1;
    v.stage.mic.hop = 0.4;
    v.beat(0.5);
    v.sound.sing(w.word, { n, quiet: true });
  },
  update(v, r, dt) {
    while (this.next < r.waves.length && r.t >= r.waves[this.next].at - r.waves[this.next].travel) this.wave(v, r.waves[this.next]);
    for (const p of this.ropes) {
      const k = (p.k = (r.t - p.w.at + p.w.travel) / p.w.travel),
        z = lerp(-4.6, this.zone, k);
      p.line.position.z = z;
      p.line.material.uniforms.fade.value = clamp(k * 5) * clamp((1.75 - k) * 2.4);
      if (!p.word) continue;
      p.word.at(p.x * lerp(0.3, 1, clamp(k * 1.4)), 0.06, z);
      p.word.size = lerp(0.45, 1, clamp(k * 1.6));
      p.word.fade = clamp(k * 6) * clamp((1.16 - k) * 8);
      if (k > 1.16) {
        v.cast.remove(p.word);
        p.word = null;
      }
    }
    this.ropes = this.ropes.filter(p => p.k < 1.8 || (p.line.visible = false));
    for (const s of alive(r)) {
      const o = r.of(s),
        a = v.heroes.get(s);
      if (!a) continue;
      const k = o.air > 0 ? 1 - o.air / N.jump.air : 0;
      a.y = near(a.y, Math.sin(k * Math.PI) * 1.75, 40, dt);
      if (a.goal) a.goal.y = a.y;
      a.tilt = o.down > 0 ? Math.sin(o.down * 20) * 0.45 : 0;
      a.u.power.value = o.down > 0 ? 0.7 : 1.3;
    }
    chips(v, r, s => (r.of(s).combo > 2 ? { text: `${r.of(s).combo} подряд`, ready: true } : `${r.of(s).points}`));
  },
  event(v, r, name, d) {
    if (name === 'wave' && d.over) v.sound.sfx('wave', { n: d.over });
    const a = d.seat && v.heroes.get(d.seat);
    if (!a) return;
    if (name === 'jump') {
      v.sound.sfx('jump', { n: d.seat.index });
      a.squash = -0.25;
    }
    if (name === 'land') {
      a.squash = 0.28;
      v.stage.burst(a.x, 0.1, a.z, d.seat.player.color, 5, { speed: 1.8, size: 0.07 });
    }
    if (name === 'trip') {
      v.sound.sfx('trip');
      a.squash = 0.4;
      a.u.flash.value = 0.8;
      v.stage.burst(a.x, 0.3, a.z, FOE, 14, { speed: 4 });
      v.pop('Ой!', a.x, 2.3, a.z, BAD);
    }
  },
};

/* ---------- Звездопад ---------- */
const catching = {
  total: N.catch.time,
  clock: r => Math.max(0, N.catch.time - r.t),
  px: x => (x - 0.5) * 17.8,
  enter(v, r) {
    v.stage.look({ y: 3.5, look: 3.5 });
    v.stage.ringsAt(0, 6.4, 1.1);
    v.glow(0.4);
    v.host();
    this.items = new Map();
    const size = r.seats.length > 4 ? 1.35 : 1.75;
    for (const s of alive(r)) v.hero(s, size, size).at(this.px(r.of(s).x), 0, 0);
    v.strip(0, 0.1, 18, 0.1, WHITE, 0.25);
    v.hud.top(h('span', '', 'Не ловите'), h('div', 'row', v.hud.sketch(v.cast.art(r.recipe.foe.word)), v.hud.enemy(r.recipe.foe.word)));
  },
  item(v, d) {
    const foe = d.kind === 'foe',
      gold = d.kind === 'gold';
    if (foe) {
      const a = v.foe({ w: 2.2, h: 1.6, flat: true });
      return a;
    }
    const art = v.cast.art(d.word, false);
    return v.cast.add(art, gold ? GOLD : PALE, { w: art.word ? 2.9 : 1.45, h: 1.35, flat: true, power: gold ? 1.7 : 1.35 });
  },
  update(v, r, dt) {
    for (const s of alive(r)) {
      const o = r.of(s),
        a = v.heroes.get(s);
      if (!a) continue;
      const run = clamp(Math.abs(o.v) / N.catch.speed),
        down = o.stun > 0;
      a.x = this.px(o.x);
      a.z = 0.02 * s.index;
      if (!a.art.word) a.face = o.face;
      a.tilt = down ? (Math.PI / 2) * clamp(o.stun * 6) : -Math.sign(o.v) * run * 0.14 + Math.sin(v.t * 16) * 0.08 * run;
      a.y = down ? 0.35 : Math.abs(Math.sin(v.t * 13 + s.index)) * 0.22 * run;
      a.u.power.value = down ? 0.7 : 1.3;
      v.tag('num' + s.id, sign(s), a.x, a.y + a.high + 0.16, 0, { color: s.player.color, cls: 'num' });
    }
    const live = new Set();
    for (const d of r.drops) {
      live.add(d.id);
      let a = this.items.get(d.id);
      if (!a) this.items.set(d.id, (a = this.item(v, d)));
      a.at(this.px(d.x), lerp(10.6, 0.35, d.y), -0.1);
      a.tilt = Math.sin(v.t * 2.2 + d.id) * (a.art.word ? 0.1 : 0.3) * d.spin;
      if (d.kind === 'foe' && !a.art.word) v.tag('foe' + d.id, d.word, a.x, a.y + a.high / 2 + 0.16, 0, { cls: 'foe', hold: true });
      if (d.kind === 'gold' && !v.stage.calm && Math.random() < dt * 20) v.stage.bit(a.x, a.y, 0, 0, 0.6, 0, GOLD, 0.08, 0.5, { fall: 0 });
    }
    for (const [id, a] of this.items)
      if (!live.has(id)) {
        v.cast.remove(a);
        this.items.delete(id);
      }
    chips(v, r, s => `${r.of(s).points}`);
  },
  event(v, r, name, d) {
    const a = d.seat && v.heroes.get(d.seat),
      st = v.stage;
    if (name === 'bump') v.sound.sfx('bump');
    if (name === 'splash') {
      st.burst(this.px(d.x), 0.05, 0, d.kind === 'foe' ? FOE : PALE, 7, { speed: 2.4, size: 0.07 });
      v.sound.sfx('drop');
    }
    if (!a) return;
    if (name === 'got') {
      const gold = d.got > 1,
        color = gold ? GOLD : d.seat.player.color;
      v.sound.sfx(gold ? 'gold' : 'got', { n: d.seat.index });
      v.pop(`+${d.got}`, a.x, 2.4, 0, color);
      st.burst(this.px(d.x), 1.4, 0, color, gold ? 26 : 10, { speed: 3.5 });
      a.squash = 0.25;
      if (gold) st.mic.voice = 1;
    }
    if (name === 'hurt') {
      v.sound.sfx('kick');
      st.shake(0.35);
      st.burst(a.x, 1, 0, FOE, 26);
      v.pop('Ой!', a.x, 2.6, 0, BAD);
      a.u.flash.value = 1;
      st.mic.voice = 1;
    }
  },
};

/* ---------- Подделка ---------- */
const fake = {
  total: r => (r.stage === 'show' ? N.fake.show : N.fake.draw),
  clock: r => (r.stage === 'show' ? Math.max(0, N.fake.show - r.t) : null),
  enter(v, r) {
    v.stage.look({ y: 5.2, look: 5.2 });
    v.stage.ringsAt(0, 5, 1.5);
    v.ringsWant(0.03);
    v.noHost();
    v.hud.chips(false);
    this.papers = new Map();
    this.list = [...r.seats];
    this.copies = null;
    this.k = 0;
    this.cheer = false;
    this.art = v.cast.lines(`model ${r.index} ${r.model.word}`, r.model.lines);
    this.model = v.cast.add(v.model(r), r.model.by?.player.color ?? GOLD, { w: 8.4, h: 6, flat: true, reveal: 0, power: 1.4, body: 0.6 });
    this.model.at(0, 4.7, 0);
    this.top(v, 'Запоминайте', r.model.word);
  },
  // Пока запоминают, за рисунком темно: ничто не мешает
  go(v) {
    v.places?.dim(0.03);
  },
  top(v, a, b) {
    v.hud.top(h('span', '', a), h('b', '', b));
  },
  // Кто ушёл, того лист гаснет, а остальные остаются на своих местах
  sheets(v, r, text) {
    v.papers(
      this,
      this.list,
      () => [],
      s => (s.gone ? '' : text(s)),
      s => (s.gone ? 0 : 1)
    );
  },
  update(v, r, dt) {
    v.hud.chips(false);
    this.k += dt;
    this.model.u.reveal.value = clamp(this.k / 1.2);
    if (r.stage === 'show') return;
    this.model.fade = near(this.model.fade, 0, 7, dt);
    if (r.stage === 'draw') {
      this.sheets(v, r, s => (r.of(s).done ? 'готово' : 'рисует'));
      for (const s of alive(r)) this.trail(v, s, r.of(s));
    } else {
      if (!this.copies) this.reveal(v, r);
      this.compare(v, r, dt);
    }
  },
  // Чужие линии до проверки не видно, только след пера: подглядывать нечего, а кто рисует, понятно
  trail(v, s, o) {
    const p = this.papers.get(s),
      z = o.lines.at(-1)?.at(-1),
      n = o.lines.reduce((a, l) => a + l.length, 0),
      k = p.mesh.scale.x * 0.47;
    if (!z || n === o.inked) return;
    o.inked = n;
    v.stage.bit(p.x + z[0] * k, p.y - z[1] * k, 0.1, 0, 0, 0, s.player.color, 0.2, 0.55, { fall: 0, drag: 0 });
  },
  reveal(v, r) {
    this.copies = new Map();
    this.at = v.t;
    this.top(v, 'Кто нарисовал похоже', r.model.word);
    this.sheets(v, r, () => '');
    v.sound.sfx('count', { n: 0 });
    for (const s of alive(r)) {
      const p = this.papers.get(s),
        { lines } = r.of(s),
        side = p.mesh.scale.x * 0.96,
        put = (art, color, o, z) => {
          const a = v.cast.add(art, color, { w: side, h: side, flat: true, body: 0, ...o });
          a.at(p.x, p.y, z);
          return a;
        };
      put(this.art, WHITE, { power: 0.32 }, 0.04);
      this.copies.set(s, lines.length ? put(v.cast.lines(`copy ${r.index} ${s.id}`, lines), s.player.color, { reveal: 0, power: 1.45 }, 0.06) : null);
    }
  },
  compare(v, r, dt) {
    const t = v.t - this.at,
      k = smooth((t - 1.2) / 1.6),
      best = Math.max(...r.seats.map(s => r.of(s).percent));
    this.sheets(v, r, s => `${Math.round(r.of(s).percent * k)}%`);
    for (const [s, a] of this.copies) {
      if (a) {
        a.u.reveal.value = clamp(t / 1.4);
        a.fade = s.gone ? 0 : 1;
      }
      if (k < 1 || best <= 0 || s.gone || r.of(s).percent !== best) continue;
      const p = this.papers.get(s);
      p.mesh.material.uniforms.flash.value = 0.12 + 0.1 * Math.sin(t * 9);
      v.tag('best' + s.id, 'Лучше всех', p.x, p.y + p.side / 2 - 0.45, 0.1, { cls: 'best' });
      if (!this.cheer) {
        this.cheer = true;
        v.sound.sfx('finish', { n: 1 });
        v.sound.sfx('cheer');
      }
      if (Math.random() < dt * 3) v.stage.burst(p.x + rand(-1, 1), p.y + 1, 0.3, s.player.color, 12, { speed: 3 });
    }
    if (k > 0 && k < 1 && Math.floor(t * 12) !== this.n) {
      this.n = Math.floor(t * 12);
      v.sound.sfx('count', { n: this.n % 12 });
    }
  },
  event(v, r, name, d) {
    if (name === 'pen') v.sound.sfx('pen', { n: d.seat.index });
    if (name === 'ready') v.sound.sfx('sent', { n: d.seat.index });
    if (name === 'wipe') v.sound.sfx('wipe');
    if (name === 'hide') {
      v.places?.dim(0.12);
      this.top(v, 'Рисуйте по памяти', r.model.word);
      v.sound.sfx('go');
      v.stage.burst(0, 4.6, 0, GOLD, 60, { speed: 8 });
    }
  },
  leave(v) {
    v.dropPapers(this);
  },
};

/* ---------- Караоке ---------- */
const TRACK = 142; // сколько rem занимает строчка. Правее стоит Микрофон
const karaoke = {
  enter(v) {
    v.stage.look({ y: 3.1, look: 3.1 });
    v.stage.ringsAt(7.4, 4.6, 0.74);
    v.glow(0.42);
    v.host(8.5, -3.4, 0.8);
    v.row(0.8, Math.min(2.2, v.room() * 0.88), 1.9);
    this.line = null;
    this.cap = h('p', 'turn');
    this.track = h('div', 'track');
    this.ball = h('i', 'ball');
    v.hud.open('karaoke', this.cap, this.track);
  },
  set(v, l) {
    this.line = l;
    const place = t => ((t + 0.2) / (l.len + 0.2)) * TRACK,
      tight = Math.min(...l.notes.map((x, i) => (place(l.notes[i + 1]?.t ?? x.t + 0.5) - place(x.t)) / Math.max(1, x.text.length + (x.end ? 0 : 0.6))));
    this.items = l.notes.map(note => {
      const dots = h('i', 'dots'),
        el = h('span', note.end ? 'syl' : 'syl more', note.text, dots);
      el.style.left = `${place(note.t).toFixed(2)}rem`;
      return { el, dots, n: 0 };
    });
    this.track.replaceChildren(...this.items.map(x => x.el), this.ball);
    this.track.style.fontSize = `${clamp(tight * 1.5, 2.9, 6.4).toFixed(2)}rem`;
    v.hud.enter(this.track, 0, { y: 3 });
  },
  update(v, r) {
    const l = r.now;
    if (l && l !== this.line) this.set(v, l);
    if (l) this.follow(r, l);
    for (const s of alive(r)) {
      const a = v.heroes.get(s);
      if (a) a.tilt = Math.sin(v.t * 3.4 + s.index * 0.8) * 0.07;
    }
    chips(v, r, s => {
      const o = r.of(s);
      return o.combo > 3 ? { text: `${o.combo} подряд`, ready: true } : `${o.hits} из ${r.max}`;
    });
  },
  // Шарик прыгает со слога на слог
  follow(r, l) {
    const t = r.turn === 'sing' ? r.t - l.sing : r.turn === 'back' ? r.t - l.back : -1,
      from = l.notes.findLastIndex(n => n.t <= t),
      a = l.notes[from]?.t ?? -0.3,
      b = l.notes[from + 1]?.t ?? l.len,
      k = clamp((t - a) / Math.max(0.1, b - a)),
      x = clamp((t + 0.2) / (l.len + 0.2), 0, 1.02);
    say(this.cap, { sing: 'Поёт Микрофон', wait: 'Приготовьтесь…', back: 'Теперь вы, на каждый слог!' }[r.turn] ?? 'Новая строчка');
    this.cap.classList.toggle('you', r.turn === 'back');
    this.ball.style.transform = `translate(${(x * TRACK - 1.6).toFixed(2)}rem,${(-Math.sin(k * Math.PI) * 4.4).toFixed(2)}rem)`;
    show(this.ball, t >= -0.3);
    this.items.forEach((it, i) => {
      it.el.classList.toggle('on', i === from && t >= 0);
      it.el.classList.toggle('past', i < from);
    });
  },
  event(v, r, name, d) {
    const a = d.seat && v.heroes.get(d.seat),
      m = v.stage.mic;
    if (name === 'turn' && d.turn === 'back') v.sound.sfx('go');
    if (name === 'note') {
      if (d.sing) {
        m.voice = 1;
        m.hop = 0.25;
        v.beat(0.45);
        v.sound.sing(d.note.text, { n: d.i, note: true, end: d.note.end });
      } else {
        v.sound.sfx('beat', { n: d.i });
        v.beat(0.3);
      }
    }
    if (name === 'hum' && a) {
      a.squash = 0.15;
      v.sound.sfx('hum', { n: d.seat.index });
    }
    if (name !== 'hit' || !a) return;
    const { color } = d.seat.player,
      it = this.items?.[d.i];
    a.jump(4.6);
    v.sound.sing(this.line?.notes[d.i]?.text ?? 'ла', { n: d.i, voice: d.seat.index, note: true, quiet: true });
    v.stage.burst(a.x, 2.1, a.z, color, d.clean ? 12 : 5, { speed: 3 });
    if (it && it.n++ < 8) {
      const dot = h('b');
      dot.style.setProperty('--c', color);
      it.dots.append(dot);
    }
    if (d.combo === 6 || d.combo === 12) v.pop('Чисто!', a.x, 2.9, a.z, color);
  },
};

/* ---------- Память и Сговор ---------- */
const asking = vote => ({
  total: vote ? N.vote.ask : N.quiz.ask,
  enter(v) {
    v.stage.look({ y: 3.2, look: 3.2 });
    v.stage.ringsAt(0, 6, 1.25);
    v.glow(0.32);
    v.noHost();
    v.row(0.8, Math.min(2.1, v.room() * 0.86), 1.75);
    this.q = null;
  },
  draw(v, r) {
    this.q = r.q;
    this.done = false;
    const box = h('div', 'options'),
      l = v.hud.open(
        'ask',
        h('p', 'round', `${vote ? 'Сговор' : 'Память'}, вопрос ${r.n + 1} из ${r.list.length}`),
        (this.head = fit(h('h2', '', r.q.ask), r.q.ask, 46)),
        box
      );
    this.rows = r.q.options.map(text => {
      const dots = h('span', 'dots'),
        el = h('div', 'option', fit(h('b', '', text), text, 17), dots);
      box.append(el);
      return { el, dots };
    });
    v.hud.enter(l.children[1], 0, { y: 2 });
    this.rows.forEach((x, i) => v.hud.enter(x.el, 0.08 + i * 0.06, { y: 3 }));
  },
  verdict(v, r) {
    this.done = true;
    const good = vote ? r.tops : [r.q.right],
      list = alive(r);
    if (!good.length) say(this.head, list.some(s => r.of(s).pick !== null) ? 'Все выбрали разное!' : 'Никто не выбрал');
    this.rows.forEach((x, i) => {
      x.el.classList.add(good.includes(i) ? 'right' : 'wrong');
      x.dots.replaceChildren(...list.filter(s => r.of(s).pick === i).map(badge));
    });
    for (const s of list) {
      const a = v.heroes.get(s);
      if (!a) continue;
      if (r.of(s).last > 0) {
        a.jump(7);
        v.stage.burst(a.x, 1.6, a.z, s.player.color, 18);
      } else a.squash = 0.5;
    }
    v.sound.sfx(list.some(s => r.of(s).last > 0) ? 'right' : 'wrong');
  },
  update(v, r) {
    if (r.q !== this.q) this.draw(v, r);
    if (r.stage === 'reveal' && !this.done) this.verdict(v, r);
    chips(v, r, s => {
      const o = r.of(s);
      return r.stage === 'ask'
        ? o.pick === null
          ? 'думает'
          : { text: 'готово', ready: true }
        : o.last > 0
          ? { text: `+${o.last}`, ready: true }
          : { text: o.pick === null ? 'молчит' : 'мимо', bad: true };
    });
  },
  event(v, r, name, d) {
    if (name === 'ready') {
      v.ring(d.seat, 0.8);
      v.sound.sfx('sent', { n: d.seat.index });
      v.heroes.get(d.seat)?.jump(3.5);
    }
    if (name === 'ask') v.sound.sfx('page');
  },
});

/* ---------- Жадность ---------- */
// Вещь сразу ростом с героя, растёт до половины экрана, дрожит и краснеет: по ней видно, что вот-вот лопнет
const greedy = {
  enter(v, r) {
    const n = r.seats.length;
    v.stage.look({ y: 3.5, look: 3.5 });
    v.stage.ringsAt(0, 5.4, 1.05);
    v.glow(0.45);
    v.host();
    v.row(0.7, Math.min(2, v.room() * 0.85), 1.5);
    this.items = new Map();
    this.from = n > 4 ? 0.95 : 1.3;
    this.to = [Math.max(n > 4 ? 0 : 3.2, v.room() * 1.2), n > 4 ? 3.9 : 4.6];
    for (const s of alive(r)) {
      const o = r.of(s),
        a = v.cast.add(v.cast.art(o.word, false), s.player.color, { w: 1, h: 1, power: 1.35 });
      a.at(v.col(s, 0.7), 1.65, 0.7);
      a.size = 0.001;
      a.tint = new T.Color(s.player.color);
      this.items.set(s, a);
    }
    this.top(v, r);
  },
  top(v, r) {
    const best =
      r.stage === 'show' && r.go >= 0
        ? alive(r)
            .filter(s => r.of(s).kept)
            .sort((a, b) => r.of(b).kept - r.of(a).kept)[0]
        : null;
    v.hud.top(
      h('span', '', best ? 'Жаднее всех' : `Заход ${r.go + 1} из ${N.greedy.goes}`),
      h('b', '', best ? `${best.player.name}, ${r.of(best).kept}` : r.stage === 'hold' ? 'Держите!' : 'Лопнуло у всех')
    );
  },
  update(v, r, dt) {
    const red = r.stage === 'hold' ? (r.danger ?? 0) : 0,
      holds = alive(r).some(s => r.of(s).holding);
    v.ringsWant((v.places?.kind ? 0.1 : 0.4) + red * 0.5, 0.045 + red * 0.09);
    if (holds) v.stage.mic.voice = Math.max(v.stage.mic.voice, red * 0.8);
    // Чем ближе беда, тем выше и чаще писк
    this.beep = (this.beep ?? 0) - dt;
    if (holds && red > 0 && this.beep <= 0) {
      this.beep = lerp(0.42, 0.09, red);
      v.sound.sfx('strain', { n: Math.round(red * 24) });
    }
    for (const [s, a] of this.items) if (s.gone) a.fade = 0;
    for (const s of alive(r)) {
      const o = r.of(s),
        a = this.items.get(s),
        me = v.heroes.get(s);
      if (!a || !me) continue;
      const k = Math.pow(clamp(o.size / 112), 0.7),
        kept = o.out && !o.burst && o.kept > 0,
        shake = o.holding ? red * 0.09 + k * 0.02 : 0;
      if (o.holding || kept) {
        a.fit(lerp(this.from, this.to[0], k), lerp(this.from, this.to[1], k));
        a.size = near(a.size, kept ? 0.5 : 1, 9, dt);
        a.fade = kept ? 0.75 : 1;
        a.x = v.col(s, 0.7) + Math.sin(v.t * 47 + s.index) * shake;
        a.y = 1.65 + Math.sin(v.t * 53 + s.index) * shake;
      } else a.size = near(a.size, 0.001, 16, dt);
      a.u.color.value.copy(a.tint).lerp(ALARM, o.holding ? red * (0.62 + 0.3 * Math.sin(v.t * lerp(6, 20, red))) : 0);
      a.u.fill.value = o.holding ? red * 0.3 : 0;
      daze(v, me, false, o.holding ? Math.sin(v.t * 30 + s.index) * red * 0.1 : 0);
      if (o.burst) me.u.power.value = 0.55;
      if (o.size >= 1 && !o.burst && (o.holding || kept))
        v.tag('size' + s.id, o.size, a.x, a.y + a.high + 0.3, 0.7, { color: s.player.color, cls: kept ? 'kept' : 'grow' });
    }
    chips(v, r, s => {
      const o = r.of(s);
      return { text: `${o.points}`, ready: o.out && o.kept > 0, bad: o.burst };
    });
  },
  event(v, r, name, d) {
    const s = d.seat,
      a = s && v.heroes.get(s);
    if (name === 'go') this.top(v, r);
    if (name === 'hold') v.sound.sfx('hold', { n: s.index });
    if (name === 'keep' && a) {
      v.sound.sfx('took', { n: 1 });
      v.pop(`+${d.got}`, a.x, 3.4, 0.7, s.player.color);
      a.jump(5);
    }
    if (name === 'pop' && a) {
      v.stage.burst(a.x, 3, 0.7, s.player.color, 46, { speed: 7 });
      a.squash = 0.6;
      a.u.flash.value = 1;
      this.items.get(s).size = 0.001;
      v.pop('Бах!', a.x, 3.4, 0.7, BAD);
    }
    if (name === 'boom') {
      if (d.boom) {
        v.stage.shake(0.6);
        v.stage.flash(0.25, FOE);
        v.sound.sfx('boom');
      }
      v.hud.shout(d.boom ? `Лопнуло на ${d.limit}` : `Лопнуло бы на ${d.limit}`, d.n ? BAD : '#adec97', 1.9, 25);
      this.top(v, r);
    }
  },
};
const ALARM = new T.Color(FOE);

/* ---------- Битва ---------- */
const boss = {
  total: N.boss.time,
  enter(v, r) {
    v.stage.look({ y: 3.2, look: 3.2 });
    v.stage.ringsAt(0, 5.2, 0.95);
    v.glow(0.6);
    v.host();
    v.row(1, Math.min(2.2, v.room() * 0.86), 1.75);
    this.foe = v.foe({ w: 7, h: 4.6, power: 1.2, big: true });
    this.foe.at(0, 1.9, -3.6);
    this.foe.pop = 0.2;
    this.hit = 0;
    this.lit = 0;
    this.shots = [];
    this.wide = r.seats.length > 4 ? 3.8 : 5;
    this.bar = h('i', 'life');
    v.hud.top(v.hud.enemy(r.recipe.foe.word), h('div', 'hp', this.bar));
  },
  update(v, r, dt) {
    const f = this.foe,
      ice = r.frozen > 0,
      calm = ice || r.warn > 0,
      quake = v.stage.calm ? 0 : this.hit;
    this.hit *= Math.exp(-8 * dt);
    this.lit -= dt;
    css(this.bar, '--k', (r.hp / r.max).toFixed(3));
    f.u.color.value.set(calm ? ICE : FOE);
    if (!r.down) {
      f.x = Math.sin(v.t * 0.9) * 1.1 + Math.sin(v.t * 60) * quake * 0.25;
      f.y = 1.9 + Math.abs(Math.sin(v.t * 2.1)) * 0.25;
      f.size = near(f.size, r.warn > 0 ? 1.18 : ice ? 1.1 : r.angry ? 0.88 : 1, 7, dt);
      f.tilt = Math.sin(v.t * 1.7) * 0.07 - quake * 0.12;
    } else if (r.escaped) {
      f.x += dt * 9;
      f.y += dt * 3;
      f.tilt -= dt * 2;
    } else {
      f.size = near(f.size, 0.02, 1.5, dt);
      f.tilt += dt * 6;
      if (Math.random() < dt * 14) v.stage.burst(f.x + rand(-1.5, 1.5), 2.6 + Math.random() * 3, -3, Math.random() < 0.5 ? FOE : GOLD, 24, { speed: 7 });
    }
    for (const s of alive(r)) {
      const o = r.of(s),
        a = v.heroes.get(s);
      if (!a) continue;
      daze(v, a, o.stun > 0, Math.sin(v.t * 3 + s.index) * 0.04);
      if (!r.down) this.call(v, r, s, o, a, ice, calm);
    }
    for (const p of this.shots) this.shot(v, p, dt);
    this.shots = this.shots.filter(p => !p.done);
    chips(v, r, s => `${Math.round(r.of(s).dmg)}`);
  },
  // Когда героев много, плашки висят в два ряда
  tier: (r, s) => (r.seats.length > 5 && r.seats.indexOf(s) % 2 ? 2.85 : 2.15),
  // Плашка над героем: слово и какая это плитка на телефоне, чтобы не искать её глазами
  call(v, r, s, o, a, ice, calm) {
    const mark = o.call + o.hits * 4;
    if (o.shown !== mark) {
      o.shown = mark;
      o.since = v.t;
    }
    const plain = ice || r.angry,
      el = v.tag('call' + s.id, ice ? 'Замрите!' : r.angry ? 'Бейте!' : o.words[o.call], a.x, this.tier(r, s), a.z, {
        color: ice ? COLD : s.player.color,
        cls: `call${calm ? ' ice' : ''}${plain ? ' plain' : ''}`,
        size: 1.25 - 0.25 * ease(clamp((v.t - o.since) / 0.16)),
      });
    css(el, '--row', String(o.call));
  },
  // Слово летит во врага по дуге: его успевают прочитать
  shot(v, p, dt) {
    p.t += dt;
    const f = this.foe,
      k = p.t / 0.5,
      e = k * k * (1.6 - 0.6 * k);
    p.a.at(lerp(p.x, f.x, e), lerp(2.6, f.y + 2, e) + Math.sin(k * Math.PI) * 1.1, lerp(1, -3.3, e));
    p.a.size = lerp(0.75, 1, Math.min(1, k * 3)) * lerp(1, 0.6, e);
    p.a.tilt = k * 0.5 * p.side;
    if (k < 1) return;
    p.done = true;
    v.cast.remove(p.a);
    this.hit = Math.min(1.4, this.hit + (p.hard ? 1 : 0.55));
    if (!v.stage.calm && this.lit <= 0) {
      this.lit = 0.75; // вспышка не чаще, чем раз в три четверти секунды
      f.u.flash.value = p.hard ? 0.5 : 0.16;
    }
    v.stage.burst(f.x + rand(-0.8, 0.8), f.y + rand(1.2, 3), -3.1, p.color, p.hard ? 30 : 9, { speed: 5 });
    if (p.hard) v.stage.shake(0.3);
  },
  event(v, r, name, d) {
    const s = d.seat,
      a = s && v.heroes.get(s),
      st = v.stage,
      cry = (text, color, sec) => {
        v.hud.shout(text, color, sec, 28);
        st.mic.voice = 1;
        st.mic.hop = 0.4;
      };
    if (name === 'strike' && a) {
      a.jump(3.6);
      v.sound.sfx(d.hard ? 'hard' : 'strike', { n: s.index });
      if (this.shots.length < 26)
        this.shots.push({
          a: v.cast.add(v.cast.sign(d.word), s.player.color, { w: this.wide, h: 1.05, flat: true, hot: 0.7, body: 0.6 }),
          t: 0,
          x: a.x,
          color: s.player.color,
          hard: d.hard,
          side: Math.random() < 0.5 ? 1 : -1,
        });
      if (d.hard) v.pop('Бум!', a.x, this.tier(r, s) + 0.75, 1, s.player.color);
    }
    if (name === 'miss' && a) {
      v.sound.sfx('hum', { n: s.index });
      a.squash = 0.3;
    }
    if (name === 'zap' && a) {
      v.sound.sfx('zap');
      st.burst(a.x, 1.4, 1, COLD, 26, { speed: 6 });
      a.u.flash.value = 1;
      v.pop('Рано!', a.x, this.tier(r, s) + 0.75, 1, COLD);
      st.shake(0.2);
    }
    if (name === 'inhale') {
      v.sound.sfx('inhale');
      v.ringsWant(0.2, 0.03);
    }
    if (name === 'freeze') {
      cry('Замрите!', COLD, N.boss.freeze);
      v.sound.sfx('freeze');
      st.flash(0.2, COLD);
      st.dim = 0.3;
    }
    if (name === 'thaw') {
      st.dim = 0;
      v.glow(0.6);
      cry('Бейте!', WHITE, 0.7);
      v.sound.sfx('go');
    }
    if (name === 'rage') {
      cry('Добивайте! Любой кнопкой', GOLD, 1.6);
      v.sound.sfx('steady');
      v.beat(2);
    }
    if (name === 'slain') {
      st.dim = 0;
      st.shake(1);
      st.flash(0.6, GOLD);
      v.sound.sfx('boom');
      v.sound.sfx('finish', { n: 1 });
      v.sound.sfx('cheer');
      v.beat(2);
      cry('Победа!', GOLD, 2);
      for (const b of v.heroes.values()) b.jump(8);
    }
    if (name === 'escape') {
      st.dim = 0;
      cry('Враг сбежал. Очки пополам', BAD, 2);
      v.sound.sfx('wrong');
    }
  },
  leave(v) {
    v.stage.dim = 0;
  },
};
export const SCENES = { race, grab, jump, catch: catching, fake, karaoke, quiz: asking(false), vote: asking(true), greedy, boss };
