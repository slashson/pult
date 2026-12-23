// Всё, что написано поверх картинки. Каждый кадр выводится из состояния игры, поэтому пауза и перерисовка ничего не сбивают.
import { RACES, TIME, DRIFT, POINTS } from './numbers.js';
import { clamp } from './rules.js';

const $ = (q, el = document) => el.querySelector(q), mix = (a, b, t) => a + (b - a) * t, out = t => 1 - (1 - clamp(t)) ** 3;
const make = (tag, name, ...kids) => { const el = document.createElement(tag); if (name) el.className = name; el.append(...kids); return el; };
const number = n => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '\u2009'); // 12 340
// Пишем в документ только то, что изменилось
const text = (el, v) => { if (el.v !== v) el.textContent = el.v = v; }, show = (el, on) => {
  on = !!on; if (el.on !== on) { el.on = on; el.hidden = !on; }
}, style = (el, name, v) => {
  const k = `_${name}`; if (el[k] !== v) { el[k] = v; if (name.startsWith('--')) el.style.setProperty(name, v); else el.style[name] = v; }
};
const crown = () => {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use');
  u.setAttribute('href', '/sdk/icons.svg#crown'); s.append(u); return s;
};
const WORDS = { swap: 'Перекладка', edge: 'По краю', near: 'Впритирку', tandem: 'Тандем' };
const HOT = [[255, 255, 255], [255, 214, 92], [255, 110, 52], [255, 60, 60]];
const heat = t => {
  const f = clamp(t) * (HOT.length - 1), i = Math.min(HOT.length - 2, Math.floor(f));
  return `rgb(${HOT[i].map((v, k) => Math.round(mix(v, HOT[i + 1][k], f - i))).join(' ')})`;
};

export class Hud {
  // who(i): { number, name, color, away } прямо сейчас. Имя и номер могут смениться посреди партии.
  constructor(game, who, { solo, calm, keys, points }) {
    Object.assign(this, { game, who, solo, calm, keys, points }); this.time = 0; this.lamp = {}; this.roof = 0;
    this.taught = { time: 0, drift: new Set(), fall: new Set(), falling: 0, flip: false }; // кто чему уже научился
    this.cards = game.cars.map(() => {
      const el = make('div', 'card', make('b', 'num'), make('span', 'name'), make('b', 'score', make('span'), crown()));
      $('#cards').append(el);
      return { el, num: $('.num', el), name: $('.name', el), score: $('.score span', el), shown: 0, kick: 0 };
    });
    this.tags = game.cars.map(() => {
      const el = make('div', 'tag', make('span', 'word'), make('b', 'pot', make('span'), make('i')), make('em'));
      $('#tags').append(el);
      return { el, word: $('.word', el), pot: $('.pot', el), sum: $('.pot span', el), mult: $('.pot i', el), num: $('em', el), said: '', saidAt: -9,
        tone: '', pop: 0, lift: 0, shift: 0, at: {} };
    });
    this.flies = Array.from({ length: 6 }, () => { const el = make('b', 'fly'); $('#flies').append(el); return { el, t: 9 }; }); this.nextFly = 0;
    this.rows = game.cars.map(() => {
      const el = make('div', 'row line', make('b', 'rank'), make('b', 'num'), make('span', 'name'), make('span'), make('span'), make('span'),
        make('span', 'sum'));
      return { el, rank: el.children[0], num: el.children[1], name: el.children[2], drift: el.children[3], place: el.children[4],
        extra: el.children[5], sum: el.children[6] };
    });
    $('#table div').append(make('div', 'row head', make('span'), make('span'), make('span'), make('span', '', 'Занос'),
      make('span', '', 'Место'), make('span', '', 'Трюки'), make('span', '', 'Всего')), ...this.rows.map(r => r.el));
    $('.head').children[2].style.textAlign = 'left';
  }
  say(i, words, tone = '#fff', seconds = 1.1) { Object.assign(this.tags[i], { said: words, saidAt: this.time, tone, saidFor: seconds }); }
  // Очки летят от машины к своей карточке
  fly(i, points) {
    const f = this.flies[this.nextFly++ % this.flies.length], { px = innerWidth / 2, py = innerHeight / 2 } = this.tags[i].at,
      rem = Math.min(innerWidth / 192, innerHeight / 108);
    Object.assign(f, { t: 0, i, from: [clamp(px, innerWidth * .08, innerWidth * .84), clamp(py - 15 * rem, innerHeight * .2, innerHeight * .8)] });
    text(f.el, `+${number(points)}`);
  }

  event(e) {
    const i = e.car?.seat, tag = this.tags[i];
    const { taught } = this, human = e.car && !e.car.bot;
    if (human && e.type === 'bank') taught.drift.add(i);
    if (human && e.type === 'stunt') taught.flip = true;
    if (human && e.type === 'off' && e.lost && !taught.fall.has(i)) { taught.fall.add(i); taught.falling = 4; }
    if (human && e.type === 'splash') taught.falling = 0;
    if (e.type === 'bank') this.fly(i, e.points);
    if (e.type === 'raise') { this.say(i, WORDS[e.why], '#fff', .9); tag.pop = 1; }
    if (e.type === 'burst') this.say(i, 'Перегрев!', '#ff7a4a', 1.2);
    if (e.type === 'off') this.say(i, 'Улёт!', '#ff7a8a', 1.3);
    if (e.type === 'splash') { this.say(i, `Судьи: ${String(e.mark.toFixed(1)).replace('.', ',')}`, '#8fe9ff', 1.9); if (e.points) this.fly(i, e.points); }
    if (e.type === 'push') { this.say(i, 'Вытолкнули!', '#ffd25d', 1.3); this.fly(i, e.points); }
    if (e.type === 'stunt') { this.say(i, e.rolls > 1 ? `Сальто ×${e.rolls}` : 'Сальто!', '#8fe9ff', 1.3); this.fly(i, e.points); }
    if (e.type === 'flop') this.say(i, 'Мимо колёс', '#ff9a8a', 1.1);
    if (e.type === 'launch') this.say(i, 'Старт!', '#9dffb0', 1);
    if (e.type === 'early') this.say(i, 'Рано!', '#ff9a8a', 1);
    if (e.type === 'cone' && e.strike) {
      this.say(i, 'Страйк!', '#ffd25d', 1.2); this.fly(i, POINTS.strike * this.game.factor + POINTS.cone * 6 * this.game.factor);
    }
    if (e.type === 'finish') this.say(i, `${e.place} место +${number(e.points)}`, '#ffd25d', 2.6);
  }

  step(stage, dt) {
    const { game } = this, { phase, clock } = game, W = innerWidth, H = innerHeight, rem = Math.min(W / 192, H / 108);
    this.time += dt; const racing = phase === 'race' || phase === 'finish', people = game.cars.map((c, i) => this.who(i));
    const tip = this.#lesson(dt), plate = $('#tip'); this.roof = tip && racing ? 27.5 : 18.5; // выше метки не поднимаются
    show(plate, tip); if (tip) text(plate, tip);
    const gate = stage.world.start.at; // на старте подсказка под огнями, чтобы их не закрыть
    style(plate, 'top', `${(racing ? 18.6 : Math.max(34, stage.spot(gate.x, 4.8, gate.z, this.lamp).y * H / rem + 2.4)).toFixed(1)}rem`);
    this.#cards(people, dt, rem); this.#tags(stage, people, dt, W, H, rem, racing || phase === 'lights'); this.#flies(dt, rem, people);
    // Дорога до финиша
    show($('#road'), racing); const lead = Math.max(...game.cars.map(c => c.s));
    style($('#road b'), 'transform', `scaleX(${clamp(lead / game.track.finish).toFixed(3)})`);
    this.#shout(people); this.#table(people);
  }

  // Подсказка появляется там, где приём можно сразу попробовать, и пропадает, как только получилось
  #lesson(dt) {
    const { game, taught, keys } = this, { phase, track } = game, people = game.cars.filter(c => !c.bot);
    if (phase === 'lights') return keys ? 'Нажмите пробел на зелёный' : 'Жмите «Занос» на зелёный';
    if (phase !== 'race') return ''; taught.time += dt; taught.falling -= dt;
    if (taught.falling > 0) return keys ? 'Крутите сальто стрелкой: судьи вернут очки' : 'Крутите сальто: судьи вернут очки';
    const ramp = c => track.ramps.some(r => c.s > r.s - 60 && c.s < r.s + 30);
    if (!taught.flip && people.some(ramp)) return keys ? 'В прыжке стрелка крутит сальто' : 'В прыжке наклон крутит сальто';
    const green = people.filter(c => !taught.drift.has(c.seat)); if (game.race > 1 || taught.time < .8 || taught.time > 24 || !green.length) return '';
    if (green.some(c => c.held > 1.3)) return keys ? 'Отпустите пробел, и очки ваши' : 'Отпустите «Занос», и очки ваши';
    return keys ? 'Держите пробел и стрелку в сторону поворота' : 'Держите «Занос» и наклоняйте телефон в поворот';
  }
  #cards(people, dt, rem) {
    const { game } = this, best = Math.max(...game.cars.map(c => c.score));
    show($('#cards'), game.phase === 'race' || game.phase === 'finish'); // пока горят красные, смотрят на огни
    this.cards.forEach((card, i) => {
      const c = game.cars[i], p = people[i]; style(card.el, '--c', p.color); text(card.num, p.number); text(card.name, p.name);
      card.el.classList.toggle('away', !!p.away); card.el.classList.toggle('first', best > 0 && c.score === best && !p.away);
      const gap = c.score - card.shown;
      card.shown = Math.abs(gap) < 3 || !dt && !card.shown ? c.score : card.shown + gap * (1 - Math.exp(-dt / .13));
      text(card.score, number(Math.round(card.shown / 10) * 10 || 0));
      card.kick *= Math.exp(-dt / .14);
      style(card.el, 'transform', card.kick > .01 && !this.calm ? `scale(${(1 + card.kick * .07).toFixed(3)})` : '');
    });
  }
  #tags(stage, people, dt, W, H, rem, on) {
    const { game } = this, list = [];
    game.cars.forEach((c, i) => {
      const t = this.tags[i], p = people[i], v = stage.view[i],
        at = stage.spot(v.x, Math.max(v.y, -.6) + (stage.cars[i].kind === 3 ? 2.5 : 2.05), v.z, t.at),
        said = this.time - t.saidAt < t.saidFor ? t.said : '', pot = c.mode === 'road' && c.side ? game.pot(c) : 0;
      const under = this.solo && i && c.s < game.cars[0].s - 1.5 && game.phase !== 'lights'; // соперник за спиной: его метка легла бы на машину игрока
      const seen = on && !under && at.near && at.x > -.05 && at.x < 1.05 && at.y > -.1 && at.y < 1.1 && (c.mode !== 'sunk' || said);
      show(t.el, seen); at.px = at.x * W; at.py = at.y * H; if (!seen) return;
      // пока выстроились и после возвращения ещё и имя
      style(t.el, '--c', p.color);
      text(t.num, game.phase === 'lights' || c.mode === 'drop' || c.ghost > 1.2 ? `${p.number}. ${p.name}` : String(p.number));
      show(t.word, said);
      if (said) {
        text(t.word, said); style(t.word, 'color', t.tone);
        style(t.word, 'opacity', String(clamp((t.saidFor - (this.time - t.saidAt)) * 5).toFixed(2)));
      }
      show(t.pot, pot >= 10);
      if (pot >= 10) {
        const hot = clamp((c.heat - 1.5) / (DRIFT.burst - 1.5)); text(t.sum, number(pot)); show(t.mult, c.mult > 1);
        text(t.mult, `×${c.mult}`); style(t.pot, 'color', heat(hot)); t.pop *= Math.exp(-dt / .1);
        const shake = this.calm ? 0 : clamp((hot - .55) * 2) * Math.sin(this.time * 60 + i) * .5;
        style(t.pot, 'transform', `translate(${shake.toFixed(2)}rem,0) scale(${(1 + t.pop * .3 + hot * .12).toFixed(3)})`);
      }
      const wide = Math.max(pot >= 10 ? String(pot).length * 4 + (c.mult > 1 ? 9 : 0) : 0, said ? said.length * 1.9 : 0, t.num.v.length * 1.95 + 5),
        high = 6 + (pot >= 10 ? 6.4 : 0) + (said ? 4.2 : 0);
      list.push({ t, x: clamp(at.px / rem, 10 + wide / 2, W / rem - 10 - wide / 2), y: clamp(at.py / rem, this.roof + high, H / rem - 6), wide, high,
        far: at.y });
    });
    // Метки не ложатся друг на друга: задели краем, расходятся вбок, закрыли совсем, дальняя поднимается над ближней
    list.sort((a, b) => b.far - a.far).forEach((a, i) => {
      a.up = a.side = 0;
      for (let pass = 0; pass < 3; pass++) for (const b of list.slice(0, i)) {
        const gap = a.x + a.side - b.x - b.side, over = (a.wide + b.wide) / 2 + .8 - Math.abs(gap), low = a.y - a.up,
          rise = low - (b.y - b.up - b.high);
        if (over <= 0 || rise <= 0 || low - a.high >= b.y - b.up) continue;
        const x = a.x + a.side + (gap < 0 ? -over : over), fits = x > 10 + a.wide / 2 && x < W / rem - 10 - a.wide / 2;
        if (fits && (over < 7 || low - rise < this.roof + a.high)) a.side = x - a.x; else a.up += rise;
      }
      const t = a.t, k = 1 - Math.exp(-dt / .09); t.lift += (a.up - t.lift) * k; t.shift += (a.side - t.shift) * k;
      style(t.el, 'transform', `translate(${((a.x + t.shift) * rem).toFixed(1)}px,${(Math.max(this.roof + a.high, a.y - t.lift) * rem).toFixed(1)}px)`);
    });
  }
  #flies(dt, rem, people) {
    for (const f of this.flies) {
      const was = f.t; f.t += dt / .62; const on = f.t < 1; show(f.el, on);
      if (was < 1 && f.t >= 1 && f.i !== undefined) this.cards[f.i].kick = 1; if (!on) continue;
      const k = f.t * f.t * (3 - 2 * f.t), to = [(9.6 + 16 + f.i * 37) * rem, 9 * rem]; style(f.el, '--c', people[f.i].color);
      style(f.el, 'opacity', String(clamp(4 - f.t * 4).toFixed(2)));
      const [x, y] = this.calm ? [to[0], 16.4 * rem] : [mix(f.from[0], to[0], k), mix(f.from[1], to[1], k) - Math.sin(k * 3.14) * 4 * rem];
      style(f.el, 'transform', `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${this.calm ? '' : ` scale(${mix(1.15, .7, k).toFixed(3)})`}`);
    }
  }
  #shout(people) {
    const { game } = this, { phase, clock, race } = game, el = $('#shout'), [small, big, sub] = el.children;
    let a = '', b = '', c = '', fade = 1, size = 1;
    if (phase === 'intro') {
      a = race === RACES ? 'Последний заезд, все очки ×2' : `Заезд ${race} из ${RACES}`; b = game.theme.name;
      fade = clamp((clock - .25) * 4) * clamp((TIME.intro - .15 - clock) * 4);
    }
    if (phase === 'race' && game.raced < .9) {
      b = 'Вперёд!'; fade = clamp((.9 - game.raced) * 4); size = this.calm ? 1 : mix(1.35, 1, out(game.raced * 5));
    }
    if (phase === 'final' || phase === 'end') {
      const top = game.winners(), names = top.map(x => people[x.seat].name); a = names.length > 1 ? 'Ничья' : 'Победа';
      b = names.length > 1 ? names.join(' и ') : names[0]; c = `${number(top[0].score)} ${this.points(top[0].score)}`;
      fade = clamp((clock - .4) * 3); size = this.calm ? 1 : mix(1.25, 1, out((clock - .4) * 3));
    }
    // low: без облёта камера сразу на месте, и заголовок лёг бы на стартовые ворота
    show(el, b && fade > .01); if (!b) return; text(small, a); show(small, a); text(big, b); text(sub, c); show(sub, c);
    style(el, 'opacity', fade.toFixed(2)); style(el, 'transform', size === 1 ? '' : `scale(${size.toFixed(3)})`);
    el.classList.toggle('high', phase !== 'race'); el.classList.toggle('low', this.calm && phase === 'intro');
    style(big, 'fontSize', b.length > 14 ? '8.4rem' : '13rem');
  }
  #table(people) {
    const { game } = this, { phase, clock } = game, el = $('#table'), on = phase === 'results' && clock > .9; show(el, on); if (!on) return;
    text($('h2', el), `Заезд ${game.race} из ${RACES}. ${game.theme.name}`);
    const k = out((clock - 1.3) / 1.4), next = game.tracks[game.race]?.theme.name;
    const fun = game.race === 1 ? `. А пока держите ${this.keys ? 'пробел' : '«Занос»'} и крутите пончики` : '';
    text($('p', el), next ? `Дальше: ${next}${game.race + 1 === RACES ? '. Очки ×2' : ''}${fun}` : '');
    game.table.forEach((c, n) => {
      const r = this.rows[n], p = people[c.seat]; style(r.el, '--c', p.color); r.el.classList.toggle('away', !!p.away);
      text(r.rank, n + 1); text(r.num, p.number); text(r.name, p.name); text(r.drift, number(c.parts.drift));
      text(r.place, number(c.parts.place)); text(r.extra, number(c.parts.air + c.parts.extra));
      text(r.sum, number(Math.round((c.score - c.race * (1 - k)) / 10) * 10));
    });
    style(el, 'opacity', clamp((clock - .9) * 5).toFixed(2));
  }
}
