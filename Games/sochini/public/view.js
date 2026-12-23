// Что видно на телевизоре. Правила сюда не лезут: картинка читает состояние партии и слушает события.
import { N } from './numbers.js';
import { clamp, lerp, ease, smooth, back, near, T, MOODS } from './stage.js';
import { split, livePaper, inkMesh } from './ink.js';
import { FOE, GOLD } from './cast.js';
import { h, say, show, css, who, badge, fit } from './hud.js';
import { SCENES } from './scenes.js';
import { READY } from './words.js';

const WIDE = 17.28, DEEP = 17.13;
export function createView({ stage, cast, hud, sound, Pult }) {
  const v = { stage, cast, hud, sound, Pult, game: null, heroes: new Map(), pops: [], lines: [], t: 0 }; let queue = [], phase = null, act = null;
  v.event = (name, data) => { queue.push([name, data]); };

  /* ---------- общее для всех сцен ---------- */
  v.room = () => Math.min(3.4, WIDE / v.game.seats.length);
  // Место игрока в ряду. Стоит ровно над своей табличкой, на какой бы глубине ни стоял
  v.col = (s, z = 0) => (v.game.seats.indexOf(s) - (v.game.seats.length - 1) / 2) * v.room() * (DEEP - z) / DEEP;
  v.word = s => v.game.recipe.people[s.index].hero;
  v.hero = (s, w = Math.min(2.7, v.room() * .94), height = 2.5) => { let a = v.heroes.get(s); const art = cast.art(v.word(s)); if (!a || a.dead) { a = cast.add(art, s.player.color, { w, h: height, power: 1.3 }); v.heroes.set(s, a); } else a.wear(art, w, height); a.u.color.value.set(s.player.color); a.tilt = a.turn = a.spin = 0; a.face = 1; a.size = 1; a.goal = null; return a; };
  v.row = (z = .6, w, height) => { for (const s of v.game.seats) { if (s.gone) { const a = v.heroes.get(s); if (a) a.fade = 0; continue; } const a = v.hero(s, w, height); a.fade = 1; a.go(v.col(s, z), 0, z, 6); } };
  v.hide = () => { for (const a of v.heroes.values()) a.fade = 0; };
  v.pop = (text, x, y, z, color, cls = 'pop') => { v.pops.push({ text, x, y, z, color, cls, t: 0, id: v.popId = (v.popId ?? 0) + 1 }); };
  v.over = (s, up = .35) => { const a = v.heroes.get(s); return a ? [a.x, a.y + a.air + a.high + up, a.z] : [0, 3, 0]; };
  v.tag = (key, text, x, y, z, o) => { const [a, b] = stage.project(x, y, z); return hud.tag(key, text, a, b, o); };
  // Светящаяся полоса на полу
  v.strip = (x, z, w, d, color, power = 1) => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), transparent: true, blending: T.AdditiveBlending, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .015, z); m.scale.set(w, d, 1); m.renderOrder = -5; stage.scene.add(m); v.lines.push(m); return m; };
  v.tint = () => stage.rings[1].goal;
  v.ringsWant = (k, wave = .05) => stage.rings.forEach((r, i) => { r.want = typeof k === 'function' ? k(i) : k; r.wave = wave; });
  v.beat = (k = 1) => stage.rings.forEach((r, i) => { r.extra = Math.max(r.extra, k * (1 - i * .08)); });
  const wipe = () => { for (const m of v.lines) { stage.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } v.lines = []; };
  const alive = () => v.game.seats.filter(s => !s.gone);

  /* ---------- фазы ---------- */
  const examples = READY.filter(x => x.length < 74);
  const PHASES = {
    again: {
      enter() { stage.look(); v.ringsWant(.85); stage.ringsAt(4.4, 4.1); Object.assign(stage.mic.pos, { x: 4.6, z: -2.4, y: 0, size: 1 }); const last = v.game.last?.title; this.opts = ['same', 'new'].map(id => { const dots = h('span', 'dots'); return { id, dots, el: h('div', 'choice', h('b', '', id === 'same' ? 'Тот же рассказ, другая игра' : 'Новый рассказ'), dots) }; }); const l = hud.open('again', h('h1', '', 'Ещё раз?'), last ? h('p', 'lead', `Прошлая игра называлась «${last}»`) : null, ...this.opts.map(o => o.el)); [...l.children].forEach((el, i) => hud.enter(el, .1 * i, { x: -4, y: 0 })); },
      update() { hud.clock(v.game.left, N.again); for (const o of this.opts) o.dots.replaceChildren(...alive().filter(s => s.pick === o.id).map(badge)); hud.chips(true, s => s.pick ? { text: 'выбор есть', ready: true } : 'выбирает'); },
    },
    tell: {
      enter() { stage.look(); stage.ringsAt(4.5, 4.15); Object.assign(stage.mic.pos, { x: 4.7, z: -2.4, y: 0, size: 1 }); this.next = 0; this.i = Math.floor(Math.random() * examples.length); this.hint = h('p', 'hint'); const l = hud.open('tell', h('h1', '', 'Во что сыграем?'), h('p', 'lead', 'Расскажите телефону: кто там, что делает и где'), this.hint); [...l.children].forEach((el, i) => hud.enter(el, .12 * i, { x: -4, y: 0 })); sound.tune('lobby'); },
      update(dt) {
        this.next -= dt; if (this.next <= 0) { this.next = 7; say(this.hint, `Например: «${examples[this.i++ % examples.length]}»`); hud.enter(this.hint, 0, { x: 0, y: 1.5 }); } hud.clock(v.game.left, N.tell);
        // У каждого своё кольцо: светится его цветом и дрожит, пока он пишет
        const seats = v.game.seats; stage.rings.forEach((r, i) => { const s = seats[i % seats.length], on = !s.gone; r.goal.set(on ? s.player.color : '#30222a'); r.want = on ? (s.sent ? 1.15 : .42 + Math.min(.8, s.energy * .55)) : .12; r.wave = .032 + s.energy * .045; });
        hud.chips(true, s => s.bot ? { text: 'уже придумал', ready: true } : s.sent ? { text: 'готово', ready: true } : s.caught?.count ? `поймано ${s.caught.count}` : s.typed ? 'пишет' : 'думает');
      },
      event(name, d) { if (name === 'typing') sound.sfx('type', { n: d.seat.index }); if (name === 'caught') { stage.mic.voice = .5; ring(d.seat, .7); sound.sfx('catch', { n: d.count }); } if (name === 'sent') { stage.mic.voice = 1; stage.mic.hop = .6; ring(d.seat, 1.4); sound.sfx('sent', { n: d.seat.index }); stage.burst(stage.mic.x, 5.8, stage.mic.z, d.seat.player.color, 30); } if (name === 'knock') { stage.mic.hop = .35; stage.mic.voice = .5; ring(d.seat, .6); sound.sfx('knock', { n: d.seat.index }); } },
    },
    build: {
      enter() { stage.mood(v.game.recipe.mood); stage.look(); v.ringsWant(.7); stage.ringsAt(1.9, 4.3, .86); Object.assign(stage.mic.pos, { x: 1.9, z: -2.2, y: 0, size: .9 }); hud.clock(null); hud.chips(false); this.fly = []; },
      update(dt) {
        const b = v.game.build; if (!b || b.title || !this.slots) return;
        const at = b.at; this.marks.forEach(m => { const on = clamp((at - m.from) / .3); m.el.style.opacity = on; }); for (let n = 0; n < 4; n++) { const land = N.land[n] * b.each; if (!this.sent[n] && at > land - 1.05) { this.sent[n] = true; this.launch(n, land - at); } }
        for (const f of this.fly) { f.t += dt; const k = f.t / f.sec, a = f.a; if (k >= 1) { cast.remove(a); f.done = true; continue; } if (k < .5) { const e = smooth(k * 2); a.at(lerp(f.x0, stage.mic.x, e), lerp(f.y0, 6.2, e) + Math.sin(e * Math.PI) * 1.1, lerp(0, stage.mic.z + .6, e)); a.size = lerp(1, .22, e ** 2); a.tilt = (1 - e) * .2 * Math.sin(k * 20); if (k > .44 && !f.gulp) { f.gulp = true; stage.mic.voice = 1; stage.mic.hop = .4; v.beat(.8); stage.burst(stage.mic.x, 6, stage.mic.z + .8, f.color, 14, { speed: 4 }); } } else { const e = ease((k - .5) * 2); a.at(lerp(stage.mic.x, f.x1, e), lerp(5.6, f.y1, e) + Math.sin(e * Math.PI) * 1.4, lerp(stage.mic.z + 1, 0, e)); a.size = lerp(.3, f.s1, e); a.tilt = (1 - e) * -.3; } if (Math.random() < dt * 40 && !stage.calm) stage.bit(a.x, a.y, a.z, 0, -.4, 0, f.color, .09, .5, { fall: 1 }); }
        this.fly = this.fly.filter(f => !f.done);
      },
      launch(n, sec) {
        const m = this.marks.find(x => x.w === n), box = (m?.el ?? this.quote).getBoundingClientRect(), W = innerWidth, H = innerHeight, slot = this.slots[n].getBoundingClientRect(), s = this.seat, word = this.person.words[n], color = s.player.color, [x0, y0] = m ? stage.lift((box.left + box.width / 2) / W, (box.top + box.height / 2) / H) : [stage.mic.x, 5.8], [x1, y1] = stage.lift((slot.left + slot.width / 2) / W, (slot.top + slot.height / 2) / H);
        const a = cast.add(cast.sign(word), color, { w: 5.4, h: 1.15, flat: true }); a.at(x0, y0, 0); this.fly.push({ a, t: 0, sec, x0, y0, x1, y1, s1: Math.min(.8, slot.width / W * 19.2 / a.wide), color }); if (m) { m.el.classList.add('gone'); sound.sfx('lift', { n }); }
      },
      event(name, d) {
        if (name === 'story') {
          const p = d.person, s = d.seat, b = v.game.build, own = !!s.story.trim(); this.seat = s; this.person = p; this.sent = [false, false, false, false]; for (const f of this.fly) cast.remove(f.a); this.fly = []; this.quote = h('p', 'quote'); this.marks = [];
          const span = b.each * .3, put = (text, w = null) => { for (const piece of w === null ? text.split(/(?<=\s)/) : [text]) { const el = h(w === null ? 'span' : 'mark', '', piece); el.style.opacity = 0; if (w !== null) el.dataset.w = w; this.quote.append(el); this.marks.push({ el, w }); } }; let i = 0; for (const [from, to, w] of p.marks) { if (from > i) put(p.quote.slice(i, from)); put(p.quote.slice(from, to), w); i = to; } if (i < p.quote.length) put(p.quote.slice(i)); this.marks.forEach((m, k) => { m.from = .25 + span * k / this.marks.length; });
          const tail = p.tail ? h('p', 'tail', h('b', '', 'Микрофон добавил: '), p.tail) : null, phone = hud.phone('four', p.words, s.player.color); this.slots = [...phone.children]; const l = hud.open('build', h('div', 'story', h('div', 'by', who(s), h('span', '', own ? 'придумал' : 'молчит')), this.quote, tail), phone); say(l.querySelector('.by > span:last-child'), s.bot ? 'тоже сочинил' : own ? 'рассказывает' : 'доверил рассказ Микрофону'); fitQuote(this.quote, p.quote); hud.enter(l.firstChild, 0, { x: -6, y: 0 }); hud.enter(phone, .1, { x: 6, y: 0 }); if (tail) hud.enter(tail, b.each * .3, { y: 2 }); sound.sfx('page', { n: d.i }); if (!d.i) sound.tune(v.game.recipe.mood, 1);
        }
        if (name === 'landed') { const el = this.slots[d.n]; el.classList.add('on'); hud.move(.35, k => { el.style.transform = k >= 1 ? '' : `scale(${(1 + .22 * (1 - ease(k))).toFixed(3)})`; }); stage.mic.voice = 1; ring(d.seat, .9); sound.sing(d.word, { n: d.n, voice: d.seat.index }); const r = el.getBoundingClientRect(), [x, y] = stage.lift((r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight); stage.burst(x, y, 0, d.seat.player.color, 12, { speed: 3.5, size: .08 }); }
        if (name === 'toy') { stage.mic.voice = 1; stage.mic.hop = .25; sound.sing(d.word, { n: d.n, voice: d.seat.index, quiet: true }); if (v.game.build.title) { const x = v.col(d.seat, 0); stage.burst(x, .3, .6, d.seat.player.color, 10); v.pop(d.word, x, 1.4 + Math.random(), .6, d.seat.player.color, 'pop word'); } }
        if (name === 'title') { for (const f of this.fly) cast.remove(f.a); this.fly = []; const l = hud.open('title', h('p', 'lead', 'Из ваших рассказов получилась игра')); hud.enter(l.firstChild, .2); v.sign(d.title); stage.ringsAt(0, 4.6, 1.05); Object.assign(stage.mic.pos, { x: 0, z: -4.4, y: 0, size: .62 }); v.ringsWant(1.05, .07); v.beat(2); stage.flash(.35, MOODS[v.game.recipe.mood]?.rings[1]); sound.sfx('title'); sound.sing(d.title, { slow: true }); stage.mic.voice = 1; for (let i = 0; i < 5; i++) stage.burst((i - 2) * 3, 5, -1, MOODS[v.game.recipe.mood].rings[i % 4], 26, { speed: 7 }); }
      },
      leave() { for (const f of this.fly ?? []) cast.remove(f.a); this.fly = []; v.unsign(); },
    },
    draw: {
      enter() { stage.look(); stage.ringsAt(0, 5.2, 1.5); v.ringsWant(.2, .03); Object.assign(stage.mic.pos, { x: 0, z: -7, y: -3, size: .01 }); hud.open('draw', h('h2', '', 'Нарисуйте на телефоне')); this.papers = new Map(); hud.chips(false); sound.tune(v.game.recipe.mood, .6); },
      update() { v.papers(this, v.game.seats, s => s.lines ?? [], s => s.sheet ? s.sheet.word : s.gone ? 'ушёл' : 'готово', s => s.gone ? 0 : 1); hud.clock(v.game.left, N.draw); },
      event(name, d) { if (name === 'pen' && d.start) sound.sfx('pen', { n: d.seat.index }); if (name === 'drawn') { const p = this.papers.get(d.seat); if (p) { stage.burst(p.x, p.y, .3, d.seat.player.color, 22, { speed: 4 }); p.mesh.material.uniforms.flash.value = .6; } sound.sfx('sent', { n: d.seat.index }); } if (name === 'wipe') sound.sfx('wipe'); },
      leave() { v.dropPapers(this); },
    },
    card: {
      enter() {
        const r = v.game.round, spec = r.spec, tpl = v.game.tpl, author = spec.by >= 0 ? v.game.people?.[spec.by] : null; v.wipeScene(); stage.mood(spec.mood ?? v.game.recipe.mood); v.place(spec.place); stage.look(); v.ringsWant(.55, .045); stage.ringsAt(5.6, 4.4, .72); Object.assign(stage.mic.pos, { x: 0, z: -7, y: -3, size: .01 });
        const quote = h('p', 'why'); if (author && spec.quote) { const [a, b] = spec.mark ?? [0, 0]; quote.append('«', spec.quote.slice(0, a), b > a ? h('mark', '', spec.quote.slice(a, b)) : '', spec.quote.slice(b), '»'); quote.style.setProperty('--c', author.player.color); }
        const words = tpl.name === 'Битва' || tpl.name === 'Погоня' ? r.of(r.seats[0]).words : null, kind = { catch: 'stick', fake: 'draw', boss: 'four' }[spec.game] ?? (spec.game === 'quiz' || spec.game === 'vote' ? 'list' : 'keys'); this.demo = { game: spec.game, keys: { race: words, boss: words, grab: ['Хватай!'], jump: ['Прыг!'], karaoke: ['Пой!'], greedy: [r.of(r.seats[0]).word ?? 'Держи'], quiz: ['А', 'Б', 'В', 'Г'], vote: ['А', 'Б', 'В'] }[spec.game] ?? [] }; this.phone = hud.phone(kind, this.demo.keys, '#f4f1ea'); this.t = 0;
        const l = hud.open('card', h('div', 'left', h('p', 'round', r.final ? 'Последняя игра, очки вдвое' : `Игра ${r.index + 1} из ${v.game.recipe.rounds.length}`), h('h1', '', tpl.name), h('p', 'how', tpl.how), author && spec.quote ? h('div', 'from', who(author), quote) : h('p', 'why own', 'Эту игру подкинул сам Микрофон')), this.phone); [...l.firstChild.children].forEach((el, i) => hud.enter(el, .09 * i, { x: -5, y: 0 })); hud.enter(this.phone, .25, { x: 8, y: 0 }); sound.sfx('card'); sound.tune(spec.mood ?? v.game.recipe.mood, .75); hud.chips(true, s => String(s.score));
      },
      update(dt) { this.t += dt; hud.clock(null); hud.chips(true, s => String(s.score)); demo(this.phone, this.demo, this.t); },
      event(name) { if (name === 'steady') { hud.close(); SCENES[v.game.round.spec.game].enter(v, v.game.round); this.ready = true; hud.shout(v.game.tpl.name === 'Подделка' ? 'Смотрите внимательно' : 'Внимание', '#f4f1ea', 1.1); sound.sfx('steady'); } },
    },
    play: {
      enter() { this.scene = SCENES[v.game.round.spec.game]; this.scene.go?.(v, v.game.round); if (v.game.tpl.name !== 'Подделка') { hud.shout('Поехали!', '#f4f1ea', .8); sound.sfx('go'); } sound.tune(v.game.round.spec.mood ?? v.game.recipe.mood, 1.1); v.beat(1.4); },
      update(dt) { const r = v.game.round; if (!r) return; this.scene.update(v, r, dt); const left = v.game.left ?? (this.scene.clock ? this.scene.clock(r) : null); hud.clock(left, this.scene.total ?? 30); if (left !== null && left <= 5 && left > 0) { const n = Math.ceil(left); if (n !== this.tick) { this.tick = n; sound.sfx('tick'); } } else this.tick = null; },
      event(name, d) { this.scene.event?.(v, v.game.round, name, d); },
      leave() { this.scene.leave?.(v, v.game.round); hud.top(); hud.clock(null); },
    },
    score: {
      enter() {
        v.wipeScene(); stage.look({ y: 3.2, look: 3.2 }); v.ringsWant(.5); stage.ringsAt(0, 5, 1.1); this.t = 0; this.best = Math.max(12, ...v.game.seats.map(s => s.score)); this.bars = new Map(); const first = [...alive()].filter(s => s.place === 1 && s.gain); hud.open('score', h('h2', '', first.length === 1 ? 'Лучше всех справляется' : first.length ? 'Ничья за первое место' : 'Никто не набрал ни очка'), h('div', 'winners', ...(first.length > 3 ? [] : first.map(who))));
        for (const s of alive()) { const bar = v.pillar(v.col(s), Math.min(2, v.room() * .7), s.player.color); this.bars.set(s, bar); const a = v.hero(s, Math.min(2.4, v.room() * .9), 2.1); a.fade = 1; a.at(v.col(s), 0, 0); } sound.sfx('score'); sound.tune(v.game.recipe.mood, .8);
      },
      update(dt) { this.t += dt; const k = smooth((this.t - .7) / 1.4); for (const [s, bar] of this.bars) { const total = lerp(s.was ?? 0, s.score, k), high = .35 + 4.1 * total / this.best, a = v.heroes.get(s); bar.set(high); if (a) { a.y = high + .05; if (this.t > 2.2 && s.place === 1 && s.gain && a.air <= 0) a.jump(4.5); v.tag('gain' + s.id, k > .02 && s.gain ? `+${s.gain}` : '', a.x, a.y + a.air + a.high + .3, 0, { color: s.player.color, cls: 'gain' }); } } hud.chips(true, s => String(Math.round(lerp(s.was ?? 0, s.score, k)))); if (k > 0 && k < 1 && Math.floor(this.t * 14) !== this.n) { this.n = Math.floor(this.t * 14); sound.sfx('count', { n: this.n % 12 }); } },
      leave() { for (const b of this.bars.values()) b.free(); },
    },
    name: {
      enter() { v.wipeScene(); v.hide(); stage.mood(v.game.recipe.mood); v.place(null); stage.look(); v.ringsWant(.6); stage.ringsAt(0, 4.6, 1.1); Object.assign(stage.mic.pos, { x: 0, z: -7, y: -3, size: .01 }); this.rows = v.game.titles.map(t => { const dots = h('span', 'dots'), b = h('b', '', t.text); fit(b, t.text, 24); return { t, dots, el: h('div', 'choice', b, dots) }; }); const l = hud.open('name', h('h1', '', 'Как назовём игру?'), h('div', 'rows', ...this.rows.map(r => r.el))); hud.enter(l.firstChild); this.rows.forEach((r, i) => hud.enter(r.el, .1 + .08 * i, { x: -5, y: 0 })); sound.sfx('card'); },
      update() { hud.clock(v.game.left, N.name); for (const r of this.rows) r.dots.replaceChildren(...r.t.votes.map(badge)); hud.chips(true, s => s.bot ? 'ему всё нравится' : s.pick === null ? 'выбирает' : { text: 'голос принят', ready: true }); },
      event(name, d) { if (name === 'picked') { ring(d.seat, .8); sound.sfx('sent', { n: d.seat.index }); } },
    },
    poster: {
      enter() {
        hud.clock(null); hud.chips(false); v.wipeScene(); stage.look({ y: 3.1, look: 3.1 }); stage.ringsAt(0, 5, 1.12); v.ringsWant(1.1, .07); v.beat(2); v.sign(v.game.title, 6.35); v.place(v.game.recipe.place?.kind); const list = [...alive()].sort((a, b) => b.score - a.score), l = hud.open('poster', h('p', 'lead', 'Премьера сезона'), h('p', 'cast', h('span', '', 'В главных ролях: '), ...list.slice(0, 8).flatMap((s, i) => [i ? ', ' : '', h('b', '', v.word(s))])), h('p', 'by', `Сочинили ${list.map(s => s.player.name).join(', ')}`)); [...l.children].forEach((el, i) => hud.enter(el, .6 + i * .35)); for (const s of list) { const a = v.hero(s, Math.min(2.6, v.room() * .94), 2.4); a.fade = 1; a.at(v.col(s, .6), 0, .6); a.jump(6 + Math.random() * 2); } this.foe = cast.add(cast.art(v.game.recipe.foe.word), FOE, { w: 4.4, h: 3.6, hot: .35 }); this.foe.at(0, 0, -3.4); this.t = 0; sound.sfx('title'); sound.sing(v.game.title, { slow: true }); sound.tune(v.game.recipe.mood, 1.15); stage.flash(.4, MOODS[v.game.recipe.mood].rings[1]); css(l, '--n', String(list.length));
      },
      update(dt) { this.t += dt; for (const s of alive()) { const a = v.heroes.get(s); if (a && a.air <= 0 && Math.random() < dt * 1.3) a.jump(4 + Math.random() * 3); } if (!stage.calm && Math.random() < dt * 2.4) stage.burst((Math.random() - .5) * 15, 5 + Math.random() * 4, -2, MOODS[v.game.recipe.mood].rings[Math.floor(Math.random() * 4)], 26, { speed: 5 }); this.foe.tilt = Math.sin(this.t * 2.2) * .06; },
    },
  };
  const ring = (s, k) => { const n = v.game.seats.length, i = v.game.seats.indexOf(s); stage.rings.forEach((r, j) => { if (j % n === i) r.extra = Math.max(r.extra, k); }); };
  v.ring = ring;
  // Текст рассказа разной длины занимает одно и то же место
  const fitQuote = (el, text) => { const n = text.length; el.style.fontSize = `${(n < 40 ? 6.4 : n < 80 ? 5.4 : n < 125 ? 4.6 : 4).toFixed(1)}rem`; };

  // Название игры неоновой вывеской в одну или две строки
  v.sign = (text, y = 5.2) => { v.unsign(); const rows = split(text, 15), art = cast.sign(text, { tube: true, rows }), tint = MOODS[v.game.recipe.mood].rings; v.board = cast.add(art, tint[0], { w: 15.4, h: rows.length > 1 ? 4.6 : 3, power: 1.5, reveal: 0, flat: true, boil: .004 }); v.board.at(0, y, -.6); hud.move(1.5, k => { if (v.board && !v.board.dead) v.board.u.reveal.value = k; }); };
  v.unsign = () => { if (v.board) cast.remove(v.board); v.board = null; };
  // Светящийся столбик под героем
  v.pillar = (x, w, color) => { const m = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, uniforms: { color: { value: new T.Color(color) }, size: { value: new T.Vector2(w, 1) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform vec3 color;uniform vec2 size;void main(){vec2 p=(v-.5)*(size+.6),q=abs(p)-size*.5+.16;float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.16,e=abs(d);vec3 c=color*(exp(-e*9.)*.55)+mix(color,vec3(1.),.6)*smoothstep(.05,.018,e)*1.3;float a=smoothstep(.02,-.02,d);c+=color*a*(.1+.16*v.y);gl_FragColor=vec4(c,a*.8);}' })); stage.scene.add(m); return { set(high) { m.material.uniforms.size.value.set(w, high); m.scale.set(w + .6, high + .6, 1); m.position.set(x, high / 2 + .03, -.05); }, free() { stage.scene.remove(m); m.geometry.dispose(); m.material.dispose(); } }; };
  v.place = kind => { v.places?.show(kind); };
  v.wipeScene = () => { for (const a of v.heroes.values()) a.fade = 0; wipe(); v.unsign(); v.pops = []; cast.clear(); v.heroes.clear(); };

  /* ---------- листы, на которых рисуют ---------- */
  v.papers = (box, seats, lines, title, on) => {
    const n = seats.length, rows = n > 4 ? 2 : 1, per = Math.ceil(n / rows), side = rows > 1 ? 2.95 : Math.min(4.4, 16.6 / per); seats.forEach((s, i) => {
      let p = box.papers.get(s); if (!p) { const live = livePaper(rows > 1 ? 288 : 384), mesh = inkMesh(live.map, s.player.color, { power: 1.25, boil: .006, body: .72 }); stage.scene.add(mesh); p = { live, mesh, frame: v.pillar(0, side, s.player.color) }; box.papers.set(s, p); } const row = Math.floor(i / per), inRow = Math.min(per, n - row * per), k = i - row * per; p.x = (k - (inRow - 1) / 2) * (side + (rows > 1 ? 1.1 : .8)); p.y = rows > 1 ? (row ? .35 : 4.35) + side / 2 - .85 : 3.35; const seen = on(s); p.live.sync(lines(s)); p.mesh.position.set(p.x, p.y, .02); p.mesh.scale.set(side, side, 1); p.mesh.visible = seen > 0; const u = p.mesh.material.uniforms; u.flash.value *= .9; u.color.value.set(s.player.color); p.frame.at(p.x, p.y, side, side, seen ? 1 : .25);
      v.tag('sheet' + s.id, title(s), p.x, p.y - side / 2 - .3, 0, { color: s.player.color, cls: 'sheet' }); v.tag('name' + s.id, `${s.bot ? 'М' : s.player.number}. ${s.player.name}`, p.x, p.y + side / 2 + .26, 0, { color: s.player.color, cls: 'by' });
    });
  };
  v.dropPapers = box => { for (const p of box.papers?.values() ?? []) { stage.scene.remove(p.mesh); p.mesh.material.dispose(); p.live.dispose(); p.frame.free(); } box.papers = new Map(); };

  // Маленький телефон на карточке показывает, что делать руками
  function demo(el, d, t) { const keys = [...el.querySelectorAll('.key')], on = (i, yes) => keys[i]?.classList.toggle('press', yes); if (d.game === 'race') { const k = Math.floor(t * 5) % 2; on(0, k === 0); on(1, k === 1); } else if (d.game === 'greedy') on(0, t % 2.2 < 1.5); else if (d.game === 'boss') { const k = Math.floor(t * 1.6) * 3 % 4; keys.forEach((_, i) => on(i, i === k && t * 1.6 % 1 < .6)); } else if (d.game === 'quiz' || d.game === 'vote') { const k = Math.floor(t / 1.4) * 2 % keys.length; keys.forEach((_, i) => on(i, i === k && t % 1.4 > .5)); } else if (keys.length) on(0, t % 1.1 < .28); const knob = el.querySelector('.knob'); if (knob) knob.style.transform = `translate(${(Math.sin(t * 2.6) * 7).toFixed(2)}rem,0)`; const sheet = el.querySelector('.sheet'); if (sheet) css(sheet, '--at', (t * .45 % 1).toFixed(3)); }

  /* ---------- каждый кадр ---------- */
  v.update = (dt, t) => {
    v.t = t; const list = queue; queue = []; for (const [name, data] of list) { if (name === 'phase') { act?.leave?.(); phase = data.phase; act = PHASES[phase] ?? null; act?.enter(); } else { act?.event?.(name, data); if (name === 'left') { const a = v.heroes.get(data.seat); if (a) { stage.burst(a.x, 1, a.z, data.seat.player.color, 30); a.fade = 0; } sound.sfx('left'); } } }
    act?.update?.(dt); cast.update(dt); for (const p of v.pops) { p.t += dt; const k = p.t / 1.15; if (k < 1) { const el = v.tag('pop' + p.id, p.text, p.x, p.y + ease(k) * .9, p.z, { color: p.color, cls: p.cls }); el.style.opacity = clamp((1 - k) * 3); } } v.pops = v.pops.filter(p => p.t < 1.15); hud.step(dt); hud.sweep(); v.places?.update(dt, t); sound.update?.(dt, v.game); stage.update(dt, t);
  };
  return v;
}
