// Что видно на телевизоре. Правила сюда не лезут: картинка читает состояние партии и слушает события.
import { N } from './numbers.js';
import { clamp, lerp, ease, smooth, near, T, MOODS } from './stage.js';
import { split, livePaper, inkMesh } from './ink.js';
import { FOE, GOLD } from './cast.js';
import { h, say, css, who, badge, fit, snug } from './hud.js';
import { SCENES } from './scenes.js';
import { quoted } from './game.js';
import { DOODLES } from './doodles.js';
import { READY } from './words.js';

const WIDE = 17.28,
  DEEP = 17.13; // сколько сцены видно между полями на глубине нуль и как далеко камера
const LIGHT = { card: 0.34, play: 0.3, score: 0.62 }; // насколько горит место действия: в игре оно не спорит с героями
const pick = list => list[Math.floor(Math.random() * list.length)];

export function createView({ stage, cast, hud, sound, Pult }) {
  const v = { clock: { value: 0 }, stage, cast, hud, sound, Pult, game: null, heroes: new Map(), pops: [], lines: [], t: 0 };
  let queue = [],
    act = null;
  v.event = (name, data) => {
    queue.push([name, data]);
  };

  /* ---------- общее для всех сцен ---------- */
  const alive = () => v.game.seats.filter(s => !s.gone);
  const mood = () => MOODS[v.game.recipe.mood];
  v.room = () => Math.min(3.4, WIDE / v.game.seats.length);
  // Место игрока в ряду. Стоит ровно над своей табличкой, на какой бы глубине ни стоял
  v.col = (s, z = 0) => ((v.game.seats.indexOf(s) - (v.game.seats.length - 1) / 2) * v.room() * (DEEP - z)) / DEEP;
  v.word = s => v.game.recipe.people[s.index].hero;
  v.face = s => cast.art(v.word(s), true, s.art);
  v.hero = (s, w = Math.min(2.7, v.room() * 0.94), high = 2.5) => {
    let a = v.heroes.get(s);
    const art = v.face(s);
    if (!a || a.dead) {
      a = cast.add(art, s.player.color, { w, h: high, power: 1.3 });
      v.heroes.set(s, a);
    } else a.wear(art, w, high);
    a.u.color.value.set(s.player.color);
    a.tilt = a.turn = a.spin = 0;
    a.face = a.size = a.fade = 1;
    a.goal = null;
    return a;
  };
  v.row = (z = 0.6, w, high) => {
    for (const s of v.game.seats)
      if (s.gone) {
        const a = v.heroes.get(s);
        if (a) a.fade = 0;
      } else v.hero(s, w, high).go(v.col(s, z), 0, z, 6);
  };
  // Враг залит красным сплошь, этим он и отличается от героев: у них светится только контур
  v.foe = ({ big, ...o }) => {
    const art = cast.art(v.game.recipe.foe.word);
    return cast.add(big ? cast.big(art) : art, FOE, { hot: 0.8, fill: 0.62, ...o });
  };
  v.crown = (w = 1.1) => cast.add(cast.lines('корона', DOODLES.корона), GOLD, { w, h: w, flat: true, hot: 0.5, fill: 0.3, power: 1.3 });
  v.model = r => cast.big(cast.lines(`model ${r.index} ${r.model.word}`, r.model.lines));
  // only: у этого хозяина видно одно слово, новое сменяет старое
  v.pop = (text, x, y, z, color, cls = 'pop', only = null) => {
    if (only) v.pops = v.pops.filter(p => p.only !== only);
    v.pops.push({ text, x, y, z, color, cls, only, t: 0, id: (v.popId = (v.popId ?? 0) + 1) });
  };
  v.tag = (key, text, x, y, z, o) => {
    const [a, b] = stage.project(x, y, z);
    return hud.tag(key, text, a, b, o);
  };
  // Подпись под героем: кто это и кто его сочинил
  v.caption = (s, x, z) => {
    const n = v.game.seats.length,
      few = n < 5,
      { hero, short } = v.game.recipe.people[s.index],
      word = few && hero.length < 15 ? hero : short;
    fit(v.tag('cap' + s.id, word, x, -0.4, z, { color: s.player.color, cls: n > 6 ? 'cap tight' : 'cap' }), word, n > 7 ? 10.6 : few || n > 6 ? 11.4 : 9);
    v.tag('own' + s.id, v.game.recipe.people[s.index].self ? 'в роли себя' : `${few ? 'Автор: ' : ''}${s.player.name}`, x, -0.84, z, { cls: 'own' });
  };
  // Микрофон ведёт каждую игру: стоит у края и живо на всё отзывается. Без размера уходит со сцены
  v.host = (x = 10.3, z = -4.6, size = 0.56, y = 0) => {
    Object.assign(stage.mic.pos, { x, y, z, size });
  };
  v.noHost = () => v.host(0, -9, 0.01, -4);
  // Светящаяся полоса на полу. wave: на сколько она вьётся
  v.strip = (x, z, w, d, color, power = 1, wave = 0) => {
    const uniforms = {
      color: { value: new T.Color(color) },
      size: { value: new T.Vector2(w, d) },
      power: { value: power },
      fade: { value: 1 },
      wave: { value: wave },
      time: v.clock,
    };
    const m = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms, vertexShader: FLAT, fragmentShader: STRIP })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.02, z);
    m.scale.set(w, d, 1);
    m.renderOrder = -5;
    stage.scene.add(m);
    v.lines.push(m);
    return m;
  };
  // Темнота под текстом слева. Она на сцене, а не в вёрстке: кольца гасит, а слова и рисунки летят поверх неё яркими
  const dusk = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 } }, vertexShader: FLAT, fragmentShader: DUSK })
  );
  dusk.renderOrder = -6;
  dusk.visible = false;
  stage.scene.add(dusk);
  let shady = false;
  v.shade = on => {
    shady = on;
  };
  const shading = dt => {
    const u = dusk.material.uniforms.k;
    u.value = near(u.value, shady ? 1 : 0, 5, dt);
    dusk.visible = u.value > 0.01;
    if (!dusk.visible) return;
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 10,
      at = (x, y) => stage.lift((x * rem) / innerWidth, (y * rem) / innerHeight, -0.9),
      [x0, y0] = at(-26, -6),
      [x1, y1] = at(122, 90);
    dusk.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.9);
    dusk.scale.set(x1 - x0, y0 - y1, 1);
  };
  // Кольца. Есть место действия, значит кольца уступают ему свет
  v.ringsWant = (k, wave = 0.05) =>
    stage.rings.forEach(r => {
      r.want = k;
      r.wave = wave;
    });
  v.glow = k => v.ringsWant(v.places?.kind ? Math.min(0.035, k * 0.1) : k);
  v.beat = (k = 1) =>
    stage.rings.forEach((r, i) => {
      r.extra = Math.max(r.extra, k * (1 - i * 0.08));
    });
  v.ring = (s, k) => {
    const n = v.game.seats.length,
      i = v.game.seats.indexOf(s);
    stage.rings.forEach((r, j) => {
      if (j % n === i) r.extra = Math.max(r.extra, k);
    });
  };
  // Работа впрок: картинки печём по одной за кадр, пока люди читают и рисуют
  const jobs = [];
  v.later = f => {
    jobs.push(f);
  };
  const wipe = () => {
    for (const m of v.lines) {
      stage.scene.remove(m);
      m.geometry.dispose();
      m.material.dispose();
    }
    v.lines = [];
  };
  v.wipeScene = () => {
    wipe();
    v.unsign();
    v.pops = [];
    cast.clear();
    v.heroes.clear();
  };
  v.place = kind => {
    v.places?.show(kind);
  };

  // Название игры неоновой вывеской в одну или две строки. Загорается буква за буквой
  v.sign = (text, y = 4.9) => {
    v.unsign();
    const rows = split(text, 15);
    v.board = cast.add(cast.sign(text, { rows }), mood().rings[0], { w: 15.4, h: rows.length > 1 ? 3.5 : 2.4, reveal: 0, flat: true, body: 1 });
    v.board.at(0, y, -0.6);
    hud.move(1.5, k => {
      if (v.board && !v.board.dead) v.board.u.reveal.value = k;
    });
  };
  v.above = text => {
    if (v.board) v.tag('above', text, 0, v.board.y + v.board.high / 2 + 0.34, -0.6, { cls: 'above' });
  };
  v.unsign = () => {
    if (v.board) cast.remove(v.board);
    v.board = null;
  };

  // Светящийся столбик под героем. Он же рамка листа
  v.pillar = (x, w, color) => {
    const uniforms = { color: { value: new T.Color(color) }, size: { value: new T.Vector2(w, 1) }, fill: { value: 0.24 }, dark: { value: 0.86 } };
    const m = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        uniforms,
        vertexShader: FLAT,
        fragmentShader: PILLAR,
      })
    );
    stage.scene.add(m);
    return {
      set(high, z = -0.05) {
        uniforms.size.value.set(w, high);
        m.scale.set(w + 0.6, high + 0.6, 1);
        m.position.set(x, high / 2 + 0.03, z);
      },
      frame(x, y, side, k) {
        uniforms.size.value.set(side, side);
        m.scale.set(side + 0.6, side + 0.6, 1);
        m.position.set(x, y, -0.05);
        uniforms.color.value.set(color).multiplyScalar(k);
        uniforms.fill.value = 0.03;
        uniforms.dark.value = 0.94;
      },
      free() {
        stage.scene.remove(m);
        m.geometry.dispose();
        m.material.dispose();
      },
    };
  };

  /* ---------- листы, на которых рисуют ---------- */
  v.papers = (box, seats, lines, title, on) => {
    const n = seats.length,
      rows = n > 4 ? 2 : 1,
      per = Math.ceil(n / rows),
      gap = rows > 1 ? 1.1 : 0.7,
      side = rows > 1 ? 3.05 : Math.min(4.3, (WIDE - gap * (per - 1)) / per);
    seats.forEach((s, i) => {
      let p = box.papers.get(s);
      if (!p) {
        const live = livePaper(rows > 1 ? 288 : 384),
          mesh = inkMesh(live.map, s.player.color, { power: 1.2, boil: 0.006, body: 0 });
        stage.scene.add(mesh);
        p = { live, mesh, frame: v.pillar(0, side, s.player.color) };
        box.papers.set(s, p);
      }
      const row = Math.floor(i / per),
        inRow = Math.min(per, n - row * per),
        k = i - row * per,
        seen = on(s),
        u = p.mesh.material.uniforms;
      p.x = (k - (inRow - 1) / 2) * (side + gap);
      p.y = rows > 1 ? 6.8 - row * 4.15 : 4.9;
      p.side = side;
      p.live.sync(lines(s));
      p.frame.frame(p.x, p.y, side, seen ? 1 : 0.25);
      p.mesh.position.set(p.x, p.y, 0.02);
      p.mesh.scale.set(side * 0.94, side * 0.94, 1);
      p.mesh.visible = seen > 0;
      u.flash.value *= 0.9;
      const big = rows > 1 ? '' : ' big';
      const what = title(s);
      fit(v.tag('sheet' + s.id, what, p.x, p.y - side / 2 - (big ? 0.42 : 0.3), 0, { cls: 'sheet' + big }), what, 15);
      v.tag('name' + s.id, `${s.bot ? 'М' : s.player.number}. ${s.player.name}`, p.x, p.y + side / 2 + (big ? 0.36 : 0.26), 0, {
        color: s.player.color,
        cls: 'by' + big,
        hold: true,
      });
    });
  };
  v.dropPapers = box => {
    for (const p of box.papers?.values() ?? []) {
      stage.scene.remove(p.mesh);
      p.mesh.material.dispose();
      p.live.dispose();
      p.frame.free();
    }
    box.papers = new Map();
  };

  /* ---------- экраны по порядку ---------- */
  const examples = READY.filter(x => x.length < 74);
  const slide = (list, from = { x: -5, y: 0 }, gap = 0.1, wait = 0) => [...list].forEach((el, i) => hud.enter(el, wait + gap * i, from));
  const voted = list => list.map(badge);

  const again = {
    enter() {
      stage.look();
      v.shade(true);
      v.ringsWant(0.85);
      stage.ringsAt(4.4, 4.1);
      v.host(4.6, -2.4, 1);
      const title = v.game.last?.title;
      this.opts = ['same', 'new'].map(id => {
        const dots = h('span', 'dots');
        return { id, dots, el: h('div', 'choice', h('b', '', id === 'same' ? 'Тот же рассказ, другая игра' : 'Новый рассказ'), dots) };
      });
      slide(
        hud.open('again', h('h1', '', 'Ещё раз?'), title ? h('p', 'lead', `Прошлая игра называлась ${quoted(title)}`) : null, ...this.opts.map(o => o.el))
          .children
      );
    },
    update() {
      hud.clock(v.game.left, N.again);
      for (const o of this.opts) o.dots.replaceChildren(...voted(alive().filter(s => s.pick === o.id)));
      hud.chips(true, s => (s.pick ? { text: 'готово', ready: true } : 'выбирает'));
    },
  };

  const tell = {
    enter() {
      stage.mood('fun');
      stage.look();
      v.shade(true);
      stage.ringsAt(4.5, 4.15);
      v.host(4.7, -2.4, 1);
      this.next = 0;
      this.i = Math.floor(Math.random() * examples.length);
      this.hint = h('p', 'hint');
      slide(
        hud.open('tell', h('h1', '', 'Сочините историю'), h('p', 'lead', 'Напишите на телефоне: кто там, что делает и где'), this.hint).children,
        { x: -4, y: 0 },
        0.12
      );
      sound.tune('lobby');
    },
    update(dt) {
      this.next -= dt;
      if (this.next <= 0) {
        this.next = 7;
        say(this.hint, `Например: «${examples[this.i++ % examples.length]}»`);
        hud.enter(this.hint, 0, { x: 0, y: 1.5 });
      }
      hud.clock(v.game.left, v.game.solo ? N.tellSolo : N.tell);
      // У каждого своё кольцо: светится его цветом и дрожит, пока он пишет
      const { seats } = v.game;
      stage.rings.forEach((r, i) => {
        const s = seats[i % seats.length],
          on = !s.gone;
        if (s.bot) {
          r.want = 0.5;
          return;
        }
        r.goal.set(on ? s.player.color : '#30222a');
        r.want = on ? (s.sent ? 0.82 : 0.4 + Math.min(0.6, s.energy * 0.45)) : 0.12;
        r.wave = 0.03 + Math.min(0.03, s.energy * 0.024);
      });
      hud.chips(true, s =>
        s.bot
          ? { text: 'уже придумал', ready: true }
          : s.sent
            ? { text: s.sheet ? 'рисует' : 'готово', ready: true }
            : s.caught?.count
              ? `слов: ${s.caught.count}`
              : s.typed
                ? 'пишет'
                : 'думает'
      );
    },
    event(name, d) {
      const s = d.seat,
        m = stage.mic,
        to = [m.x, 5.8, m.z + 0.6];
      if (name === 'typing') sound.sfx('type', { n: s.index });
      if (name === 'pen' && d.start) sound.sfx('pen', { n: s.index });
      if (name === 'caught') {
        m.voice = 0.5;
        v.ring(s, 0.7);
        sound.sfx('catch', { n: d.count });
      }
      if (name === 'knock') {
        m.hop = 0.35;
        m.voice = 0.5;
        v.ring(s, 0.6);
        sound.sfx('knock', { n: s.index });
      }
      if (name === 'sent') {
        m.voice = 1;
        m.hop = 0.6;
        v.ring(s, 1.4);
        sound.sfx('sent', { n: s.index });
        stage.burst(...to, s.player.color, 30);
      }
      // Рисунок летит от автора к Микрофону
      if (name === 'drawn' && d.lines.length) {
        const a = cast.add(cast.lines(`${s.id} ${d.sheet.word}`, d.lines), s.player.color, { w: 2.6, h: 2.6, flat: true });
        v.fly(a, [v.col(s), 0.6, 0.6], to, 1.3, () => {
          m.voice = 1;
          m.hop = 0.5;
          stage.burst(...to, s.player.color, 24);
          sound.sfx('catch', { n: s.index + 3 });
        });
        sound.sfx('lift', { n: s.index });
      }
    },
  };
  // Полёт по дуге к цели. По пути уменьшается
  const flights = new Set();
  v.fly = (a, from, to, sec, done) => {
    a.at(...from);
    flights.add({ a, from, to, sec, done, t: 0 });
  }; // понизу, чтобы не закрыть текст, и вверх у самой цели
  const flying = dt => {
    for (const f of flights) {
      f.t += dt;
      const k = Math.min(1, f.t / f.sec),
        e = smooth(k);
      if (f.a.dead) {
        flights.delete(f);
        continue;
      }
      f.a.at(lerp(f.from[0], f.to[0], e), lerp(f.from[1], f.to[1], e ** 3), lerp(f.from[2], f.to[2], e));
      f.a.size = lerp(1, 0.2, e ** 2);
      f.a.tilt = Math.sin(k * 9) * 0.2 * (1 - e);
      if (k >= 1) {
        flights.delete(f);
        cast.remove(f.a);
        f.done?.();
      }
    }
  };

  const build = {
    enter() {
      stage.mood(v.game.recipe.mood);
      stage.look();
      v.shade(true);
      v.ringsWant(0.7);
      stage.ringsAt(1.9, 4.3, 0.86);
      v.host(1.9, -2.2, 0.9);
      hud.clock(null);
      hud.chips(false);
      this.words = [];
    },
    update(dt) {
      const b = v.game.build;
      if (!b || !this.slots) return;
      for (let n = 0; n < 4; n++) {
        const land = N.land[n] * b.each;
        if (!this.sent[n] && b.at > land - 1.05) {
          this.sent[n] = true;
          this.launch(n, land - b.at);
        }
      }
      for (const f of this.words) this.wing(f, dt);
      this.words = this.words.filter(f => !f.done);
    },
    // Слово: из рассказа в Микрофон, оттуда на телефон
    wing(f, dt) {
      f.t += dt;
      const k = f.t / f.sec,
        a = f.a,
        m = stage.mic;
      if (k >= 1) {
        cast.remove(a);
        f.done = true;
        return;
      }
      if (k < 0.5) {
        const e = smooth(k * 2);
        a.at(lerp(f.x0, m.x, e), lerp(f.y0, 6.2, e) + Math.sin(e * Math.PI) * 1.1, lerp(0, m.z + 0.6, e));
        a.size = lerp(1, 0.22, e ** 2);
        a.tilt = (1 - e) * 0.2 * Math.sin(k * 20);
        if (k > 0.44 && !f.gulp) {
          f.gulp = true;
          m.voice = 1;
          m.hop = 0.4;
          v.beat(0.8);
          stage.burst(m.x, 6, m.z + 0.8, f.color, 14, { speed: 4 });
        }
      } else {
        const e = ease((k - 0.5) * 2);
        a.at(lerp(m.x, f.x1, e), lerp(5.6, f.y1, e) + Math.sin(e * Math.PI) * 1.4, lerp(m.z + 1, 0, e));
        a.size = lerp(0.3, f.s1, e);
        a.tilt = (1 - e) * -0.3;
      }
      if (Math.random() < dt * 40 && !stage.calm) stage.bit(a.x, a.y, a.z, 0, -0.4, 0, f.color, 0.09, 0.5, { fall: 1 });
    },
    launch(n, sec) {
      const mark = this.marks.get(n),
        W = innerWidth,
        H = innerHeight,
        box = mark?.getBoundingClientRect(),
        slot = this.slots[n].getBoundingClientRect(),
        { color } = this.seat.player;
      const at = r => stage.lift((r.left + r.width / 2) / W, (r.top + r.height / 2) / H),
        [x0, y0] = box ? at(box) : [stage.mic.x, 5.8],
        [x1, y1] = at(slot);
      const a = cast.add(cast.sign(this.person.words[n]), color, { w: 7, h: 1.6, flat: true, hot: 0.7 });
      a.at(x0, y0, 0);
      this.words.push({ a, t: 0, sec, x0, y0, x1, y1, s1: Math.min(0.8, ((slot.width / W) * 19.2) / a.wide), color });
      if (mark) {
        mark.classList.add('gone');
        sound.sfx('lift', { n });
      }
    },
    drop() {
      for (const f of this.words ?? []) cast.remove(f.a);
      this.words = [];
    },
    // Рассказ виден весь и сразу. Слова из него улетают, но место в строке не пропадает: теперь они цвета автора
    story({ person: p, seat: s, i }) {
      const { each } = v.game.build;
      this.drop();
      this.seat = s;
      this.person = p;
      this.sent = [false, false, false, false];
      this.marks = new Map();
      const quote = h('p', 'quote'),
        text = p.quote,
        n = [...text].length;
      let from = 0;
      for (const [a, b, w] of p.marks) {
        if (a > from) quote.append(text.slice(from, a));
        const el = h('mark', '', text.slice(a, b));
        if (w >= 0) this.marks.set(w, el);
        quote.append(el);
        from = b;
      }
      quote.append(text.slice(from));
      quote.style.fontSize = `${n < 40 ? 6.4 : n < 80 ? 5.4 : n < 125 ? 4.6 : 4}rem`;
      const does = s.bot ? 'тоже сочинил' : s.story.trim() ? 'рассказывает' : 'отдаёт слово Микрофону',
        tail = p.tail ? h('p', 'tail', h('b', '', 'Микрофон добавил: '), p.tail) : null;
      const phone = hud.phone('four', p.words, s.player.color),
        left = h('div', 'story', h('div', 'by', who(s), h('span', '', does)), quote, tail);
      this.slots = [...phone.children];
      left.style.setProperty('--c', s.player.color);
      hud.open('build', left, phone);
      hud.enter(left, 0, { x: -5, y: 0, sec: 0.35 });
      hud.enter(phone, 0.08, { x: 6, y: 0, sec: 0.4 });
      if (tail) hud.enter(tail, each * 0.2, { y: 2 });
      sound.sfx('page', { n: i });
      if (i) return;
      const r = v.game.recipe;
      sound.tune(r.mood, 1);
      for (const x of r.rounds) v.later(() => v.places?.bake(x.place?.kind));
      for (const x of r.people) for (const w of x.words) v.later(() => cast.sign(w));
    },
    event(name, d) {
      if (name === 'story') this.story(d);
      if (name === 'landed') {
        const el = this.slots[d.n],
          r = el.getBoundingClientRect(),
          [x, y] = stage.lift((r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight);
        el.classList.add('on');
        hud.move(0.35, k => {
          el.style.transform = k >= 1 ? '' : `scale(${(1 + 0.22 * (1 - ease(k))).toFixed(3)})`;
        });
        stage.mic.voice = 1;
        v.ring(d.seat, 0.9);
        sound.sing(d.word, { n: d.n, voice: d.seat.index });
        stage.burst(x, y, 0, d.seat.player.color, 12, { speed: 3.5, size: 0.08 });
      }
      if (name === 'toy') {
        stage.mic.voice = 1;
        stage.mic.hop = 0.25;
        sound.sing(d.word, { n: d.n, voice: d.seat.index, quiet: true });
      }
    },
    leave() {
      this.drop();
      v.shade(false);
    },
  };

  const draw = {
    enter() {
      stage.look({ y: 5.2, look: 5.2 });
      stage.ringsAt(0, 5.2, 1.5);
      v.ringsWant(0.14, 0.03);
      v.noHost();
      hud.open('draw', h('h2', '', 'Нарисуйте на телефоне'));
      this.papers = new Map();
      hud.chips(false);
      sound.tune(v.game.recipe.mood, 0.6);
    },
    update() {
      v.papers(
        this,
        v.game.seats,
        s => s.lines ?? [],
        s => (s.sheet ? s.sheet.word : s.gone ? 'нет в игре' : 'готово'),
        s => (s.gone ? 0 : 1)
      );
      hud.clock(v.game.left, N.draw);
    },
    event(name, d) {
      if (name === 'pen' && d.start) sound.sfx('pen', { n: d.seat.index });
      if (name === 'wipe') sound.sfx('wipe');
      if (name !== 'drawn') return;
      const p = this.papers.get(d.seat);
      if (p) {
        stage.burst(p.x, p.y, 0.3, d.seat.player.color, 22, { speed: 4 });
        p.mesh.material.uniforms.flash.value = 0.28;
      }
      sound.sfx('sent', { n: d.seat.index });
    },
    leave() {
      v.dropPapers(this);
      const r = v.game.recipe;
      for (const s of alive()) v.later(() => s.gone || v.face(s));
      v.later(() => cast.big(cast.art(r.foe.word)));
      for (const t of r.things) v.later(() => cast.art(t.word, false));
    },
  };

  // Выход героев: рисунки падают с неба под рабочее название, у каждого подпись
  const title = {
    enter() {
      v.wipeScene();
      hud.clock(null);
      hud.chips(false);
      stage.look({ y: 3.1, look: 3.1 });
      stage.ringsAt(0, 4.8, 1.12);
      v.ringsWant(0.5, 0.06);
      v.host(0, -4.6, 0.56);
      this.out = [];
      hud.close();
      v.sign(v.game.recipe.title, 5.5);
      v.beat(2.2);
      sound.sfx('title');
      sound.sing(v.game.recipe.title, { slow: true });
      stage.mic.voice = 1;
      sound.tune(v.game.recipe.mood, 1);
    },
    update() {
      v.above('Рабочее название');
      const list = alive(),
        next = list[this.out.length];
      if (next && v.game.t > 1.2 + this.out.length * N.titleEach) this.come(next);
      for (const o of this.out) {
        if (o.s.gone) continue;
        v.caption(o.s, o.a.x, 0.6);
        if (!o.down && o.a.air <= 0) {
          o.down = true;
          stage.burst(o.a.x, 0.1, 0.6, o.s.player.color, 26, { speed: 4.5 });
          v.ring(o.s, 1);
          sound.sfx('land', { n: o.s.index });
          sound.sing(v.word(o.s), { n: o.s.index, voice: o.s.index });
        }
      }
    },
    come(s) {
      const a = v.hero(s, Math.min(2.6, v.room() * 0.92), 2.3);
      a.at(v.col(s, 0.6), 0, 0.6);
      a.air = 7;
      this.out.push({ s, a, down: false });
    },
    event(name, d) {
      if (name !== 'toy') return;
      const a = v.heroes.get(d.seat);
      if (!a) return;
      if (a.air <= 0) a.jump(5.5);
      stage.mic.voice = 1;
      sound.sing(d.word, { n: d.n, voice: d.seat.index, quiet: true });
      v.pop(d.word, a.x, 2.5, 0.6, d.seat.player.color, 'pop word', d.seat);
    },
  };

  const card = {
    enter() {
      const r = v.game.round,
        { spec } = r,
        tpl = v.game.tpl,
        author = spec.by >= 0 ? v.game.people?.[spec.by] : null,
        model = author && r.seats.includes(author) ? author : r.seats[0],
        foe = r.recipe.foe.word;
      v.wipeScene();
      stage.mood(spec.mood ?? v.game.recipe.mood);
      v.place(spec.place?.kind);
      stage.look();
      v.ringsWant(v.places.kind ? 0.26 : 0.55, 0.045);
      v.places.dim(LIGHT.card);
      stage.ringsAt(5.6, 4.4, 0.72);
      v.noHost();
      // Кто подкинул эту игру и каким словом
      const quote = h('p', 'why');
      if (author && spec.quote) {
        const [a, b] = spec.mark ?? [0, 0];
        quote.append('«', spec.quote.slice(0, a), b > a ? h('mark', '', spec.quote.slice(a, b)) : '', spec.quote.slice(b), '»');
        quote.style.setProperty('--c', author.player.color);
      }
      // Телефон на карточке такой же, как в руках: те же плитки на тех же местах
      const words = r.of(model).words,
        keys =
          {
            race: words,
            boss: words,
            grab: ['Хватай!'],
            jump: ['Прыг!'],
            karaoke: ['Пой!'],
            greedy: [r.of(model).word ?? 'Держи'],
            fake: v.face(model).lines ?? DOODLES.кот,
            quiz: ['', '', '', ''],
            vote: ['', '', '', ''],
          }[spec.game] ?? [];
      const kind = { race: 'pair', boss: 'four', catch: 'stick', fake: 'draw', quiz: 'list', vote: 'list' }[spec.game] ?? 'keys';
      this.phone = hud.phone(kind, keys, model.player.color);
      this.game = spec.game;
      this.t = 0;
      const danger = { catch: 'Не ловите:', race: 'Догоняет:', boss: 'Злодей:' }[spec.game],
        left = h(
          'div',
          'left',
          h(
            'p',
            'round',
            r.final ? 'Последняя игра' : `Игра ${r.index + 1} из ${v.game.recipe.rounds.length}`,
            r.final ? h('b', 'twice', 'Очки ×2') : null,
            spec.place?.word ? h('span', 'where', `Место: ${spec.place.word}`) : null
          ),
          h('h1', '', tpl.name),
          h('p', 'how', tpl.how),
          danger ? h('div', 'danger', hud.sketch(cast.art(foe)), h('span', '', danger), h('b', '', foe)) : null,
          author && spec.quote ? h('div', 'from', who(author), quote) : h('p', 'why own', 'Эту игру подкинул сам Микрофон')
        );
      hud.open('card', left, this.phone);
      slide(left.children, undefined, 0.09);
      hud.enter(this.phone, 0.25, { x: 8, y: 0 });
      sound.sfx('card');
      sound.tune(spec.mood ?? v.game.recipe.mood, 0.75);
      if (spec.game === 'fake') v.later(() => v.model(r));
    },
    update(dt) {
      this.t += dt;
      hud.clock(null);
      hud.chips(true, s => String(s.score));
      demo(this.phone, this.game, this.t);
    },
    event(name) {
      if (name !== 'steady') return;
      const { round } = v.game,
        { game } = round.spec;
      hud.close();
      SCENES[game].enter(v, round);
      hud.shout(game === 'fake' ? 'Смотрите внимательно' : 'Внимание', '#f4f1ea', 1.1);
      sound.sfx('steady');
    },
  };

  // Здесь посередине сразу появляются слова и рисунки, поэтому «Поехали!» поверх них не кричим
  const CENTRE = ['fake', 'quiz', 'vote', 'karaoke'];
  const play = {
    enter() {
      const r = v.game.round;
      v.places?.dim(LIGHT.play);
      this.scene = SCENES[r.spec.game];
      this.scene.go?.(v, r);
      if (r.spec.game !== 'fake') sound.sfx('go');
      if (!CENTRE.includes(r.spec.game)) hud.shout('Поехали!', '#f4f1ea', 0.8);
      sound.tune(r.spec.mood ?? v.game.recipe.mood, 1.1);
      v.beat(1.4);
    },
    update(dt) {
      const r = v.game.round;
      if (!r) return;
      const { scene } = this;
      scene.update(v, r, dt);
      const left = v.game.left ?? scene.clock?.(r) ?? null,
        total = typeof scene.total === 'function' ? scene.total(r) : (scene.total ?? 30);
      hud.clock(left, total, scene.side);
      if (left === null || left > 5 || left <= 0) {
        this.tick = null;
        return;
      }
      const n = Math.ceil(left);
      if (n !== this.tick) {
        this.tick = n;
        sound.sfx('tick');
      }
    },
    event(name, d) {
      this.scene.event?.(v, v.game.round, name, d);
    },
    leave() {
      this.scene.leave?.(v, v.game.round);
      hud.close();
      hud.top();
      hud.clock(null);
    },
  };

  // Две разные вещи, две строки: кто лучше в этой игре и кто впереди по сумме
  const score = {
    enter() {
      v.wipeScene();
      v.places?.dim(LIGHT.score);
      stage.look({ y: 3.4, look: 3.4 });
      v.glow(0.5);
      v.noHost();
      stage.ringsAt(0, 5, 1.1);
      this.t = 0;
      this.best = Math.max(12, ...v.game.seats.map(s => s.score));
      this.bars = new Map();
      const { table } = v.game,
        best = alive().filter(s => s.place === 1 && s.gain),
        top = table.filter(s => s.rank === 1 && s.score > 0),
        list = (l, none) => (l.length && l.length < 4 ? l.map(who) : [h('span', 'all', l.length ? 'сразу несколько' : none)]);
      this.line = h('div', 'line ahead', h('span', '', top.length > 1 ? 'Впереди поровну' : 'Впереди по очкам'), ...list(top, 'пока никто'));
      const l = hud.open('score', h('div', 'line', h('span', '', `${v.game.tpl.name}. Лучше всех`), ...list(best, 'никто')), this.line);
      hud.enter(l.firstChild, 0, { y: -3 });
      hud.enter(this.line, 2, { y: 3 });
      for (const s of alive()) {
        this.bars.set(s, v.pillar(v.col(s), Math.min(2, v.room() * 0.7), s.player.color));
        v.hero(s, Math.min(2.2, v.room() * 0.86), 1.9).at(v.col(s), 0, 0);
      }
      this.crowns = top.length < 4 ? top.map(s => ({ s, a: v.crown(Math.min(1.1, v.room() * 0.5)) })) : [];
      for (const c of this.crowns) c.a.fade = 0;
      sound.sfx('score');
      sound.tune(v.game.recipe.mood, 0.8);
      if (v.game.round.final) for (const s of top) v.later(() => cast.big(v.face(s)));
    },
    update(dt) {
      this.t += dt;
      const k = smooth((this.t - 0.7) / 1.3),
        shown = clamp((this.t - 2.1) * 3);
      for (const [s, bar] of this.bars) {
        const high = 0.35 + (2.7 * lerp(s.was, s.score, k)) / this.best,
          a = v.heroes.get(s);
        bar.set(high);
        if (!a) continue;
        a.y = high + 0.05;
        if (this.t > 2.1 && s.place === 1 && s.gain && a.air <= 0) a.jump(3.6);
        const crown = this.crowns.find(c => c.s === s);
        if (crown) {
          crown.a.fade = shown;
          crown.a.at(a.x, a.y + a.air + a.high + 0.28 + (1 - shown) * 1.2, 0.05);
          crown.a.tilt = Math.sin(v.t * 2.4) * 0.08;
        }
        if (k > 0.02 && s.gain)
          v.tag('gain' + s.id, `+${s.gain}`, a.x, a.y + a.air + a.high + (crown ? lerp(0.34, 0.98, shown) : 0.34), 0, { color: s.player.color, cls: 'gain' });
      }
      hud.chips(true, s => String(Math.round(lerp(s.was, s.score, k))));
      if (k <= 0 || k >= 1) return;
      const n = Math.floor(this.t * 14);
      if (n !== this.n) {
        this.n = n;
        sound.sfx('count', { n: n % 12 });
      }
    },
    leave() {
      for (const b of this.bars.values()) b.free();
    },
  };

  // Победитель крупно, остальные по бокам, внизу награды
  const win = {
    enter() {
      v.wipeScene();
      v.place(null);
      stage.mood(v.game.recipe.mood);
      stage.look({ y: 3.3, look: 3.3 });
      stage.ringsAt(0, 4.3, 1.02);
      v.ringsWant(0.8, 0.06);
      v.beat(3);
      this.t = 0;
      this.bars = [];
      if (v.game.seats.length > 6) v.noHost();
      else v.host();
      const { best, prizes, table } = v.game,
        one = best.length === 1,
        head = h('div', 'head', h('h1', '', one ? 'Победа!' : 'Ничья!'), ...(best.length < 4 ? best.map(who) : [h('span', '', `Победителей: ${best.length}`)])),
        row = prizes.map(p => h('div', 'prize', h('span', '', p.title), who(p.seat), h('b', '', p.text)));
      hud.open('win', head, h('div', 'prizes', ...row));
      for (const el of row) snug(el.querySelector('.name'));
      hud.enter(head, 0.1, { y: -3 });
      slide(row, { y: 4 }, 0.55, 2.2);
      fit(head, best.length < 4 ? best.map(s => s.player.name).join('') : '', 24);
      // Победителей может быть сколько угодно: чем их больше, тем теснее стоят все, но с экрана не уходит никто
      const rest = table.filter(s => !best.includes(s) && !s.gone),
        k = one ? 1 : Math.min(1, 16.6 / (best.length * 3.8 + rest.length * 1.7)),
        step = 3.8 * k,
        edge = one ? 3.9 : (best.length * step) / 2 + 0.9 * k;
      this.small = one ? 1 : k * 0.84;
      this.best = best.map((s, i, l) => {
        const w = one ? 4.6 : 3.4 * k,
          high = one ? 3.6 : 2.9 * k,
          x = (i - (l.length - 1) / 2) * step,
          bar = v.pillar(x, one ? 3.4 : 3 * k, s.player.color);
        bar.set(1, -0.4);
        this.bars.push(bar);
        const a = v.hero(s, w, high).wear(cast.big(v.face(s)), w, high);
        a.at(x, 1.02, 0.2);
        a.air = 6;
        return { s, a, crown: v.crown(one ? 1.7 : 1.2 * k) };
      });
      rest.forEach((s, i) => {
        const side = i % 2 ? 1 : -1,
          n = Math.floor(i / 2),
          a = v.hero(s, 1.8 * k, 1.7 * k);
        a.at(side * (edge + n * 1.55 * k), 0, -1.2 - n * 0.5);
      });
      this.rest = rest;
      stage.flash(0.45, GOLD);
      sound.sfx('title');
      sound.sfx('cheer');
      sound.tune(v.game.recipe.mood, 1.2);
      stage.mic.voice = 1;
    },
    update(dt) {
      this.t += dt;
      const c = [GOLD, ...mood().rings];
      hud.chips(!v.game.prizes.length, s => String(s.score));
      for (const { a, s, crown } of this.best) {
        if (a.air <= 0 && this.t > 1 && !s.gone) {
          a.jump(5.5);
          stage.mic.voice = 1;
        }
        crown.at(a.x, a.y + a.air + a.high + 0.42, 0.3);
        crown.tilt = Math.sin(v.t * 3) * 0.1;
        crown.fade = s.gone ? 0 : clamp((this.t - 0.7) * 4);
        v.tag('sum' + s.id, this.small < 0.7 ? s.score : `${s.score} ${v.Pult.plural(s.score, ['очко', 'очка', 'очков'])}`, a.x, 0.53, -0.4, {
          color: s.player.color,
          cls: 'sum',
          size: Math.max(0.72, this.small),
        });
      }
      for (const s of this.rest) {
        const a = v.heroes.get(s);
        if (!a || s.gone) continue;
        if (a.air <= 0 && Math.random() < dt * 1.6) a.jump(3 + Math.random() * 2);
        v.tag('num' + s.id, s.bot ? 'М' : s.player.number, a.x, a.y + a.air + a.high + 0.2, a.z, { color: s.player.color, cls: 'num' });
      }
      // Салют: снопы высоко по бокам, в такт примерно дважды в секунду
      this.next = (this.next ?? 0.3) - dt;
      if (this.next <= 0) {
        this.next = stage.calm ? 1.4 : 0.42;
        const x = (Math.random() < 0.5 ? -1 : 1) * (3 + Math.random() * 6);
        stage.burst(x, 4.6 + Math.random() * 3, -2.4, pick(c), 34, { speed: 6, life: 1.1 });
        if (Math.random() < 0.5) sound.sfx('drop');
      }
    },
    leave() {
      for (const b of this.bars) b.free();
      this.next = undefined;
    },
  };

  const name = {
    enter() {
      v.wipeScene();
      stage.mood(v.game.recipe.mood);
      v.place(null);
      stage.look();
      v.ringsWant(0.6);
      stage.ringsAt(0, 4.6, 1.1);
      v.noHost();
      this.rows = v.game.titles.map(t => {
        const dots = h('span', 'dots');
        return { t, dots, el: h('div', 'choice', fit(h('b', '', t.text), t.text, 24), dots) };
      });
      const l = hud.open('naming', h('h1', '', 'Как назовём игру?'), h('div', 'rows', ...this.rows.map(r => r.el)));
      hud.enter(l.firstChild);
      slide(
        this.rows.map(r => r.el),
        undefined,
        0.08,
        0.1
      );
      sound.sfx('card');
      sound.tune(v.game.recipe.mood, 0.8);
    },
    update() {
      hud.clock(v.game.left, N.name);
      for (const r of this.rows) r.dots.replaceChildren(...voted(r.t.votes));
      hud.chips(true, s => (s.bot ? 'ему всё нравится' : s.pick === null ? 'выбирает' : { text: 'готово', ready: true }));
    },
    event(name, d) {
      if (name === 'picked') {
        v.ring(d.seat, 0.8);
        sound.sfx('sent', { n: d.seat.index });
      }
    },
  };

  const poster = {
    enter() {
      const r = v.game.recipe;
      hud.clock(null);
      hud.chips(false);
      v.wipeScene();
      stage.look({ y: 3.1, look: 3.1 });
      stage.ringsAt(0, 5, 1.12);
      v.place(r.place?.kind);
      v.places?.dim(LIGHT.score);
      v.glow(0.42);
      v.noHost();
      v.beat(2);
      hud.close();
      v.sign(v.game.title, 5.5);
      this.t = 0;
      for (const s of alive()) {
        const a = v.hero(s, Math.min(2.6, v.room() * 0.92), 2.3);
        a.at(v.col(s, 0.6), 0, 0.6);
        a.jump(6 + Math.random() * 2);
      }
      this.foe = v.foe({ w: 7, h: 3.4, power: 0.5, big: true });
      this.foe.at(0, 1.9, -5.4);
      sound.sfx('title');
      sound.sfx('cheer');
      sound.sing(v.game.title, { slow: true });
      sound.tune(r.mood, 1.15);
      stage.flash(0.4, mood().rings[1]);
    },
    update(dt) {
      this.t += dt;
      v.above('Премьера сезона');
      const f = this.foe;
      f.tilt = Math.sin(this.t * 2.2) * 0.06;
      if (this.t > 0.8)
        v.tag('foe', f.art.word ? 'Злодей' : `Злодей: ${v.game.recipe.foe.word}`, f.x + f.wide / 2 + 0.3, f.y + f.high * 0.6, f.z, { cls: 'foe', from: '0' });
      for (const s of alive()) {
        const a = v.heroes.get(s);
        if (!a) continue;
        if (a.air <= 0 && Math.random() < dt * 1.2) a.jump(3 + Math.random() * 2);
        v.caption(s, a.x, 0.6);
      }
      if (!stage.calm && Math.random() < dt * 2.4) stage.burst((Math.random() - 0.5) * 15, 5 + Math.random() * 4, -2, pick(mood().rings), 26, { speed: 5 });
    },
  };
  const PHASES = { again, tell, build, draw, title, card, play, score, win, name, poster };

  // Маленький телефон на карточке показывает, что делать руками
  function demo(el, game, t) {
    const keys = [...el.querySelectorAll('.key')],
      on = (i, yes) => keys[i]?.classList.toggle('press', yes),
      beat = Math.floor(t * 1.6),
      slow = Math.floor(t / 1.4);
    if (game === 'race') {
      const k = Math.floor(t * 5) % 2;
      on(0, k === 0);
      on(1, k === 1);
    } else if (game === 'greedy') on(0, t % 2.2 < 1.5);
    else if (game === 'boss') keys.forEach((_, i) => on(i, i === (beat * 3) % 4 && (t * 1.6) % 1 < 0.6));
    else if (game === 'quiz' || game === 'vote') keys.forEach((_, i) => on(i, i === (slow * 2) % keys.length && t % 1.4 > 0.5));
    else if (keys.length) on(0, t % 1.1 < 0.28);
    const knob = el.querySelector('.knob'),
      sheet = el.querySelector('.sketch');
    if (knob) knob.style.transform = `translate(${(Math.sin(t * 2.6) * 7).toFixed(2)}rem,0)`;
    if (sheet) sheet.draw(Math.min(1, (t * 0.5) % 1.6));
  }

  /* ---------- каждый кадр ---------- */
  const gone = s => {
    const a = v.heroes.get(s);
    if (a) {
      stage.burst(a.x, 1, a.z, s.player.color, 30);
      a.fade = 0;
    }
    sound.sfx('left');
  };
  v.update = (dt, t, real) => {
    v.t = t;
    v.clock.value = t;
    const list = queue;
    queue = [];
    for (const [name, data] of list)
      if (name === 'phase') {
        act?.leave?.();
        act = PHASES[data.phase] ?? null;
        act?.enter();
      } else {
        act?.event?.(name, data);
        if (name === 'left') gone(data.seat);
      }
    act?.update?.(dt);
    shading(dt);
    flying(dt);
    jobs.shift()?.();
    cast.update(dt);
    for (const p of v.pops) {
      p.t += dt;
      const k = p.t / 1.15;
      if (k < 1) v.tag('pop' + p.id, p.text, p.x, p.y + ease(k) * 0.9, p.z, { color: p.color, cls: p.cls, hold: true }).style.opacity = clamp((1 - k) * 3);
    }
    v.pops = v.pops.filter(p => p.t < 1.15);
    hud.step(dt);
    hud.sweep();
    v.places?.update(dt, t);
    sound.update?.(dt, v.game);
    stage.update(dt, t, real);
  };
  return v;
}

/* ---------- краски для полос, столбиков и темноты под текстом ---------- */
const FLAT = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const DUSK = 'varying vec2 v;uniform float k;void main(){float d=length((v-.5)*2.);gl_FragColor=vec4(.0015,.001,.002,k*.86*smoothstep(1.,.3,d));}';
const STRIP = `varying vec2 v;uniform vec3 color;uniform vec2 size;uniform float power,fade,wave,time;
void main(){
  vec2 p=(v-.5)*size;float l=min(size.x,size.y)*.5;bool wide=size.x>=size.y;float a=wide?p.y:p.x,b=wide?p.x:p.y;a+=wave*(sin(b*2.1+time*5.)+.6*sin(b*3.7-time*7.));
  float e=abs(a)/l,ends=smoothstep(0.,.6,max(size.x,size.y)*.5-abs(b)),core=wave>0.?smoothstep(.17,.07,e):smoothstep(1.,.5,e),halo=wave>0.?pow(max(0.,1.-e),2.2)*.7:0.;
  gl_FragColor=vec4((mix(color,vec3(1.),.6)*core*1.5+color*halo)*power*fade*ends,1.);
}`;
const PILLAR = `varying vec2 v;uniform vec3 color;uniform vec2 size;uniform float fill,dark;
void main(){
  vec2 p=(v-.5)*(size+.6),q=abs(p)-size*.5+.16;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.16,e=abs(d);
  vec3 c=color*exp(-e*9.)*.5*smoothstep(.3,.08,e)+mix(color,vec3(1.),.5)*smoothstep(.05,.018,e);float a=smoothstep(.02,-.02,d);
  c+=color*a*fill*(.3+.7*v.y);gl_FragColor=vec4(c,a*dark);
}`;
