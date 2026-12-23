// Пульты игры на телефоне. Каждый: { el, update(view), close(), v, keep }. view: { v, pad, live, warm, soon, done, game }.
// keep: на пульте может быть начатый ответ, поэтому на чужой паузе его прячут, а не закрывают.
import { h, icon } from '../lib/dom.js';

const round = v => +v.toFixed(3), clamp = v => Math.max(-1, Math.min(1, v));
const WAIT = 'Ждём остальных. Смотри на телевизор.';
// Имена для чтения с экрана: у кнопки может быть только иконка
const NAMES = { left: 'Влево', right: 'Вправо', up: 'Вверх', down: 'Вниз', check: 'Да', close: 'Нет', plus: 'Добавить', back: 'Назад', play: 'Начать', pause: 'Пауза', restart: 'Заново', exit: 'Выход', home: 'Домой', menu: 'Меню',
  info: 'Подсказка', warning: 'Внимание', lock: 'Закрыть', timer: 'Время', draw: 'Рисовать', power: 'Питание', trophy: 'Победа', star: 'Звезда', mic: 'Микрофон', sound: 'Звук', 'sound-off': 'Без звука', swipe: 'Свайп', tilt: 'Наклон', players: 'Игроки' };

// Список не помещается: край тает, пока не долистали
export function more(list) {
  const look = () => list.classList.toggle('more', list.scrollHeight - list.scrollTop - list.clientHeight > 8);
  list.addEventListener('scroll', look, { passive: true }); new ResizeObserver(look).observe(list);
  return look;
}

/* ---------- пальцы ---------- */
const held = new Set();
export const releaseAll = () => { for (const end of [...held]) end(); };
for (const [target, name] of [[window, 'blur'], [window, 'pagehide'], [document, 'visibilitychange']]) target.addEventListener(name, releaseAll);

// Один палец на элемент. Отпускаем при любом исходе: палец ушёл, позвонили, страницу спрятали.
export function finger(el, { down, move, up }) {
  let id = null;
  const end = e => { if (id === null || (e && e.pointerId !== id)) return; id = null; held.delete(end); up?.(e); };
  el.addEventListener('pointerdown', e => {
    if (id !== null || e.button > 0) return;
    id = e.pointerId; held.add(end); try { el.setPointerCapture(id); } catch { /* палец уже ушёл */ }
    down?.(e);
  });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) move?.(e); });
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(name, end);
}

/* ---------- кнопки: PadButton ---------- */
class Grid {
  el = h('div.grid'); #buttons = new Map(); #fingers = new Map(); #ids = ''; #view = null;
  #dead = new Set(); // кнопку погасила игра, а палец с неё не убрали: чтобы нажать, его надо поднять
  constructor(ctx) {
    this.ctx = ctx;
    const at = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('button'); return b && this.el.contains(b) ? b.dataset.id : null; };
    // Палец может переехать с кнопки на кнопку, не отрываясь
    this.el.addEventListener('pointerdown', e => { if (e.button > 0) return; try { this.el.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ } this.#move(e.pointerId, at(e)); });
    this.el.addEventListener('pointermove', e => { if (this.#fingers.has(e.pointerId)) this.#move(e.pointerId, at(e)); });
    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) this.el.addEventListener(name, e => this.#move(e.pointerId, undefined));
    this.end = () => { for (const id of [...this.#fingers.keys()]) this.#move(id, undefined); };
    held.add(this.end);
  }
  // id: кнопка под пальцем, null — мимо кнопок, undefined — палец убрали
  #move(finger, id) {
    const old = this.#fingers.get(finger);
    if (id === undefined) this.#fingers.delete(finger); else this.#fingers.set(finger, id);
    if (old === id) return;
    const free = b => b && ![...this.#fingers.values()].includes(b);
    if (free(old)) { this.#buttons.get(old)?.classList.remove('down-now'); this.ctx.link.event(this.#view.v, 'release', old); }
    if (id && [...this.#fingers.values()].filter(b => b === id).length === 1) {
      const b = this.#buttons.get(id); if (!b) return;
      if (this.#lit(id)) this.#dead.delete(id); else this.#dead.add(id);
      this.ctx.link.event(this.#view.v, 'press', id);
      if (this.#view.live && !b.classList.contains('off')) { b.classList.add('down-now'); this.ctx.feel(); }
    }
  }
  #lit(id) { const { pad } = this.#view; return pad.enabled && !!pad.buttons?.some(b => b.id === id && b.enabled); }
  update(view) {
    this.#view = view;
    const list = view.pad.buttons ?? [], ids = JSON.stringify(list.map(b => [b.id, b.icon]));
    if (ids !== this.#ids) {
      this.#ids = ids; this.#buttons.clear();
      this.el.replaceChildren(...list.map(b => { const el = h('button', { type: 'button', 'data-id': b.id }, b.icon && icon(b.icon, 'n'), h('span', b.label)); this.#buttons.set(b.id, el); return el; }));
      this.el.className = `grid n${list.length}`;
    }
    for (const id of this.#fingers.values()) if (id && !this.#lit(id)) this.#dead.add(id);
    for (const b of list) {
      const el = this.#buttons.get(b.id), text = el.lastElementChild; if (text.textContent !== b.label) text.textContent = b.label; text.hidden = !b.label; el.setAttribute('aria-label', b.label || NAMES[b.icon] || b.id);
      const touched = [...this.#fingers.values()].includes(b.id); if (touched && !this.#lit(b.id)) this.#dead.add(b.id);
      const off = !this.#lit(b.id) || !view.live; el.classList.toggle('off', off); el.classList.toggle('down-now', touched && !off && !this.#dead.has(b.id)); // палец мог лечь ещё во время 3-2-1
    }
    this.el.hidden = !list.length;
  }
  close() { this.end(); held.delete(this.end); }
}

/* ---------- поле: Pad ---------- */
export class Area {
  #icon = ''; #title = h('h2'); #text = h('p'); #mark = h('span');
  el = h('div.area', this.#mark, this.#title, this.#text);
  set({ icon: name, title, text, off }) {
    if (name !== this.#icon) { this.#icon = name; this.#mark.replaceChildren(name ? icon(name, 'l') : ''); }
    this.#title.textContent = title ?? ''; this.#title.hidden = !title; this.el.classList.toggle('long', String(title ?? '').length > 40 || /\S{12}/.test(title ?? ''));
    this.#text.textContent = text ?? ''; this.#text.hidden = !text;
    this.el.classList.toggle('off', !!off);
  }
  get box() { return this.el.getBoundingClientRect(); }
  at(e) { const r = this.box; return [clamp((e.clientX - r.left) / r.width * 2 - 1), clamp((e.clientY - r.top) / r.height * 2 - 1)]; }
}

const DEFAULTS = {
  touch: ['swipe', 'Води пальцем', 'Смотри на телевизор'], stick: ['dpad', 'Веди пальцем', 'Куда ведёшь, туда и едешь'],
  wheel: ['tilt', 'Держи как руль', 'Наклоняй влево и вправо'], aim: ['tilt', 'Целься телефоном', 'Куда наклонил, туда и луч'],
};
const caption = (view, kind) => {
  const { pad } = view, [mark, title, text] = DEFAULTS[kind] ?? [];
  return { icon: pad.icon ?? mark, title: pad.title ?? title, text: view.warm ? 'Это разминка, она не считается' : pad.text ?? (pad.title ? '' : text), off: !pad.enabled || (!view.live) };
};

// Поле и кнопки под ним: touch, stick, tilt, notice, secret и просто кнопки
class Field {
  area = new Area(); view = null; pose = [0, 0]; finger = false; started = false; #title = h('h2'); #text = h('p'); #head = h('div.pad-head', this.#title, this.#text);
  constructor(ctx, view) {
    this.ctx = ctx; this.grid = new Grid(ctx); this.kind = view.pad.type === 'tilt' ? view.pad.mode : view.pad.type;
    this.el = h(`div.view.pad${this.kind === 'wheel' ? '.steer' : ''}`, this.kind === 'buttons' ? this.#head : this.area.el, this.grid.el);
    if (this.kind === 'buttons') this.el.classList.add('only');
    this[this.kind]?.();
  }
  feel() { if (this.view.live && this.view.pad.enabled) this.ctx.feel(); } // погашенное поле на палец не отзывается
  send(x, y, d) { this.pose = [x, y]; this.ctx.link.state(this.view.v, x, y, d); }
  on(e) { this.area.el.classList.toggle('active', !!e); }

  // Свайп засчитываем, не дожидаясь, пока палец оторвут: в драке это лишние 100 мс. Меряем по последней четверти секунды,
  // поэтому бить можно и пальцем, который уже лежит на поле, и несколько раз подряд, не отрывая его.
  touch() {
    let start = null, trail = [], gone = null, swiped = false; // gone: куда ушёл прошлый свайп, пока палец летит дальше туда же
    const point = e => ({ x: e.clientX, y: e.clientY, t: e.timeStamp }), far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
    const swipe = (a, b) => {
      const d = far(a, b), dx = (b.x - a.x) / d, dy = (b.y - a.y) / d, dir = Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'left' : 'right' : dy < 0 ? 'up' : 'down';
      swiped = true; gone = { x: dx, y: dy }; trail = [b]; this.feel();
      this.ctx.link.event(this.view.v, 'swipe', dir, round(dx), round(dy), round(Math.min(1, d / Math.max(8, b.t - a.t) / 2)));
    };
    // Откуда меряем: первое движение после касания может быть и медленным
    const origin = p => !swiped && p.t - start.t < 700 ? start : trail[0];
    finger(this.area.el, {
      down: e => { start = point(e); trail = [start]; gone = null; swiped = false; this.on(true); this.send(...this.area.at(e), true); },
      move: e => {
        const p = point(e); this.send(...this.area.at(e), true);
        trail.push(p); while (trail.length > 2 && p.t - trail[0].t > 250) trail.shift();
        if (gone) {
          const q = trail.findLast(a => p.t - a.t >= 70); // где палец был только что
          if (!q || (p.x - q.x) * gone.x + (p.y - q.y) * gone.y > 12) return;
          gone = null; trail = trail.slice(trail.indexOf(q));
        }
        if (far(origin(p), p) > 56) swipe(origin(p), p);
      },
      up: e => {
        this.on(false); this.send(...this.pose, false);
        if (!e || e.type !== 'pointerup' || gone) return;
        const p = point(e), d = far(origin(p), p);
        if (d > (!swiped && p.t - start.t < 700 ? 24 : 56)) swipe(origin(p), p); else if (!swiped && far(start, p) < 14 && p.t - start.t < 350) { this.ctx.link.event(this.view.v, 'tap', ...this.area.at(e).map(round)); this.feel(); }
      },
    });
  }

  stick() {
    const R = 60, knob = h('i'), stick = h('div.stick', { hidden: true }, knob); let cx = 0, cy = 0;
    this.area.el.append(stick);
    const put = e => {
      let dx = e.clientX - cx, dy = e.clientY - cy; const far = Math.hypot(dx, dy);
      if (far > R * 1.7) { const k = 1 - R * 1.7 / far; cx += dx * k; cy += dy * k; dx = e.clientX - cx; dy = e.clientY - cy; } // палец уехал далеко: круг едет за ним
      const len = Math.max(1, Math.hypot(dx, dy) / R), x = dx / R / len, y = dy / R / len, r = this.area.box;
      stick.style.left = `${cx - r.left}px`; stick.style.top = `${cy - r.top}px`; knob.style.translate = `${x * R}px ${y * R}px`;
      const dead = Math.hypot(x, y) < .12; this.send(dead ? 0 : x, dead ? 0 : y, true);
    };
    finger(this.area.el, { down: e => { cx = e.clientX; cy = e.clientY; stick.hidden = false; this.on(true); put(e); this.feel(); }, move: put, up: () => { stick.hidden = true; this.on(false); this.send(0, 0, false); } });
  }

  // Наклон. Без датчика или без разрешения ведёт палец.
  wheel() {
    const { tilt } = this.ctx; let from = 0;
    finger(this.area.el, {
      down: e => { this.finger = true; this.on(true); from = e.clientX; if (tilt.state === 'on') this.send(...this.pose, true); else this.send(0, 0, true); },
      move: e => { if (tilt.state !== 'on') this.send(clamp((e.clientX - from) / (this.area.box.width * .35)), 0, true); },
      up: () => { this.finger = false; this.on(false); if (tilt.state === 'on') this.send(...this.pose, false); else this.send(0, 0, false); },
    });
    tilt.onturn = a => { this.el.classList.toggle('turned', Math.abs(a) === 90); this.el.style.rotate = a ? `${a}deg` : ''; };
    this.#tilt('wheel');
  }
  aim() {
    const { tilt } = this.ctx, put = e => tilt.state === 'on' ? this.send(...this.pose, true) : this.send(...this.area.at(e), true);
    finger(this.area.el, { down: e => { this.finger = true; this.on(true); put(e); }, move: put, up: () => { this.finger = false; this.on(false); this.send(...this.pose, false); } });
    this.#tilt('aim');
  }
  #tilt(mode) {
    const { tilt } = this.ctx;
    if (tilt.state === 'idle') tilt.ask(true); // на Android разрешения не нужно
    tilt.start(mode, (x, y) => this.send(x, y, this.finger));
    tilt.onchange = () => this.view && this.update(this.view);
    this.stop = () => { tilt.stop(); tilt.onturn = tilt.onchange = () => {}; };
  }

  secret() {
    const look = on => { this.open = on; this.on(on); this.update(this.view); };
    finger(this.area.el, { down: () => look(true), up: () => look(false) });
  }

  update(view) {
    const fresh = view.live && !this.view?.live; this.view = view;
    if (fresh && this.kind === 'aim') this.ctx.tilt.center(); // после паузы и отсчёта луч снова по центру
    this.grid.update(view);
    const text = caption(view, this.kind), { pad } = view;
    if (this.kind === 'secret') this.area.set(this.open ? { icon: pad.icon, title: pad.text, text: pad.title } : { icon: 'lock', title: pad.title ?? 'Секрет', text: 'Держи палец, чтобы посмотреть' });
    else if (this.kind === 'notice') this.area.set({ ...text, off: false });
    else if (['wheel', 'aim'].includes(this.kind) && this.ctx.tilt.state !== 'on') this.area.set({ ...text, icon: 'swipe', title: pad.title ?? 'Води пальцем', text: view.warm ? text.text : pad.title ? 'Води пальцем: наклон выключен' : 'Наклон в этом телефоне выключен' }); // слова игры о наклоне здесь только запутают
    else this.area.set(text);
    this.#title.textContent = pad.title ?? ''; this.#title.hidden = !pad.title; this.#text.textContent = pad.text ?? ''; this.#text.hidden = !pad.text; this.#head.hidden = !pad.title && !pad.text;
    if (this.kind !== 'secret') this.el.classList.toggle('off', !view.live);
    if (!this.started) { this.started = true; this.ctx.link.state(view.v, 0, 0, false); }
  }
  close() { this.stop?.(); this.grid.close(); }
}

/* ---------- один вопрос, один ответ ---------- */
class Ask {
  keep = true;
  constructor(ctx, view) {
    this.ctx = ctx; this.title = h('h1'); this.text = h('p.small'); this.main = h('button.btn.primary', { type: 'button', onclick: () => this.send() });
    this.body = h('div.ask-body'); this.sent = false;
    this.head = h('div.ask-head', this.title, this.text); this.scrolls = more(this.head); this.el = h('div.view.ask', this.head, this.body, this.main);
  }
  value() { return null; }
  send() {
    const value = this.value();
    if (value === null || this.sent || !this.view.live || !this.view.pad.enabled) return;
    this.sent = true; document.activeElement?.blur(); this.ctx.feel(); this.ctx.link.event(this.view.v, 'answer', value); this.ctx.begun.save(this.view.v, null); this.update(this.view); this.onsent?.();
  }
  draft(value) { this.ctx.link.event(this.view.v, 'draft', value); }
  update(view) {
    this.view = view; const { pad } = view;
    if (view.done || this.sent) { if (!this.el.classList.contains('notice')) { this.el.className = 'view notice'; this.el.replaceChildren(h('div', icon('check', 'l'), h('h1', 'Принято'), h('p', WAIT))); } return; }
    this.title.textContent = pad.title ?? ''; this.title.hidden = !pad.title; this.text.textContent = pad.text ?? ''; this.text.hidden = !pad.text;
    this.main.textContent = pad.confirm || 'Ответить'; this.ready(); this.scrolls();
  }
  ready() { this.main.disabled = this.value() === null || !this.view.live || !this.view.pad.enabled; }
  close() {}
}

class Choice extends Ask {
  #chosen; #list = ''; #more = more(this.body);
  constructor(ctx, view) { super(ctx, view); this.#chosen = ctx.begun.load(view.v); }
  value() { return this.#chosen; }
  update(view) {
    super.update(view); if (view.done || this.sent) return;
    const { options, confirm, enabled } = view.pad, list = JSON.stringify(options), open = view.live && enabled;
    this.main.hidden = confirm === false;
    if (list !== this.#list) {
      this.#list = list; this.body.className = `options${options.length > 4 ? ' many' : ''}`;
      if (!options.some(o => o.id === this.#chosen && o.enabled)) this.#chosen = null;
      this.body.replaceChildren(...options.map(o => h('button.option', { type: 'button', role: 'radio', onclick: () => this.#pick(o.id) }, o.number && h('b', { style: { '--c': `var(--player-${o.number})` } }, o.number), h('span', o.label), icon('check'))));
    }
    options.forEach((o, i) => { const el = this.body.children[i]; el.disabled = !o.enabled || !open; el.setAttribute('aria-checked', o.id === this.#chosen); });
    this.ready(); this.#more();
  }
  #pick(id) { this.#chosen = id; this.ctx.feel(); if (this.view.pad.confirm === false) return this.send(); this.draft(id); this.ctx.begun.save(this.view.v, id); this.update(this.view); }
}

class Text extends Ask {
  #field; #left = h('span'); #timer = null;
  constructor(ctx, view) {
    super(ctx, view); const long = view.pad.max > 60;
    this.#field = h(long ? 'textarea' : 'input', { maxLength: view.pad.max, placeholder: view.pad.placeholder ?? '', autocomplete: 'off', enterkeyhint: long ? 'enter' : 'send', ...(long ? { rows: 3 } : { type: 'text' }) });
    this.#field.value = ctx.begun.load(view.v) ?? '';
    this.#field.addEventListener('input', () => { this.#count(); this.ready(); ctx.begun.save(view.v, this.#field.value); clearTimeout(this.#timer); this.#timer = setTimeout(() => this.draft(this.#field.value), 150); });
    if (!long) this.#field.addEventListener('keydown', e => { if (e.key === 'Enter') this.send(); });
    this.body.className = 'field'; this.body.append(this.#field, h('div.hint', h('span', long ? 'Удобнее надиктовать: микрофон есть на клавиатуре' : ''), this.#left));
  }
  #count() { this.#left.textContent = `${this.#field.value.length}/${this.#field.maxLength}`; }
  value() { return this.#field.value.trim() || null; }
  update(view) { super.update(view); if (view.done || this.sent) return; this.#field.disabled = !view.pad.enabled; if (!view.pad.confirm) this.main.textContent = 'Отправить'; this.#field.setAttribute('aria-label', view.pad.title || 'Ответ'); this.#count(); }
  send() { super.send(); if (this.sent) clearTimeout(this.#timer); }
  close() { clearTimeout(this.#timer); }
}

// Рисунок: квадратный лист, на экран линия уходит по мере рисования
const POINTS = 20e3; // на один лист: около трёх минут без остановки
class Draw extends Ask {
  #canvas = h('canvas'); #pen; #lines; #piece = null; #count = 0; #grid;
  constructor(ctx, view) {
    super(ctx, view); this.body.className = 'sheet'; this.body.append(this.#canvas); this.#grid = new Grid(ctx); this.main.before(this.#grid.el);
    const size = this.#canvas.width = this.#canvas.height = Math.round(Math.min(900, 480 * devicePixelRatio)); this.#pen = this.#canvas.getContext('2d');
    Object.assign(this.#pen, { lineWidth: size / 56, lineCap: 'round', lineJoin: 'round', strokeStyle: `rgb(${getComputedStyle(document.documentElement).getPropertyValue('--ink-line') || '244 241 234'})` });
    const at = e => { const r = this.#canvas.getBoundingClientRect(); return [round(clamp((e.clientX - r.left) / r.width * 2 - 1)), round(clamp((e.clientY - r.top) / r.height * 2 - 1))]; };
    const begin = p => { this.#lines.push([p]); this.#piece = { points: [p], start: true, at: performance.now() }; this.#line(p, p); this.#count++; this.#hold(true); };
    this.#lines = ctx.begun.load(view.v) ?? []; for (const line of this.#lines) { this.#count += line.length; line.forEach((p, i) => this.#line(line[i - 1] ?? p, p)); }
    finger(this.#canvas, {
      down: e => { if (this.#open() && this.#count <= POINTS) begin(at(e)); },
      move: e => {
        if (this.#count > POINTS) return;
        if (!this.#piece) { if (!this.#open()) return; begin(at(e)); } // палец лёг ещё во время 3-2-1
        const line = this.#lines.at(-1), all = e.getCoalescedEvents?.() ?? [];
        for (const c of all.length ? all : [e]) { const p = at(c), q = line.at(-1); if (Math.hypot(p[0] - q[0], p[1] - q[1]) < .012) continue; this.#line(q, p); line.push(p); this.#piece.points.push(p); this.#count++; }
        if (performance.now() - this.#piece.at > 45) this.#flush(false);
        if (this.#count > POINTS) this.#full();
      },
      up: () => this.#stop(),
    });
  }
  #open() { return this.view.live && this.view.pad.enabled && !this.sent && !this.view.done; }
  #stop() { if (!this.#piece) return; this.#flush(true); this.#piece = null; this.#hold(false); this.ready(); this.ctx.begun.save(this.view.v, this.#lines); }
  #line(a, b) {
    const s = this.#canvas.width / 2, c = this.#pen, [ax, ay, bx, by] = [...a, ...b].map(v => (v + 1) * s); c.beginPath();
    if (a === b) { c.fillStyle = c.strokeStyle; c.arc(ax, ay, c.lineWidth / 2, 0, 7); c.fill(); } else { c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); } // одно касание это точка
  }
  // Пока рисуют, лист стоит на месте, даже если игра сменила заголовок или кнопки: иначе линия сломалась бы под пальцем
  #hold(on) { for (const [el, tall] of [this.head, this.body].map(el => [el, el.getBoundingClientRect().height])) { el.style.height = on ? `${tall}px` : ''; el.style.flex = on ? 'none' : ''; } }
  #full() { this.text.textContent = 'На листе больше нет места'; this.text.hidden = false; }
  #flush(end) { const p = this.#piece; if (!end && p.points.length < 2) return; this.ctx.link.event(this.view.v, 'draw', p.points, p.start, end); this.#piece = { points: [p.points.at(-1)], start: false, at: performance.now() }; }
  value() { return this.#lines.length ? this.#lines : null; }
  update(view) { super.update(view); if (view.done || this.sent) return; if (!this.#open()) this.#stop(); this.#grid.update(view); this.main.hidden = !view.pad.confirm; this.body.classList.toggle('off', !this.#open()); if (this.#count > POINTS) this.#full(); }
  close() { this.#piece = null; this.#grid.close(); }
}

/* ---------- голос: держи и говори ---------- */
class Voice {
  keep = true; area = new Area(); #stream = null; #rec = null; #timer = null; #down = false; #note = ''; #text = null;
  constructor(ctx) {
    this.ctx = ctx; this.grid = new Grid(ctx); this.el = h('div.view.pad', this.area.el, this.grid.el);
    finger(this.area.el, { down: () => { this.#down = true; this.#start(); }, up: () => { this.#down = false; this.#rec?.state === 'recording' ? this.#rec.stop() : this.area.el.classList.remove('active'); } });
  }
  async #start() {
    if (!this.view.live || !this.view.pad.enabled || this.#rec?.state === 'recording') return;
    this.#note = '';
    if (!this.#mic) return this.#write();
    try { this.#stream ??= await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { this.ctx.mic = false; return this.#write(); }
    if (!this.#down) { this.#note = 'Микрофон включён. Теперь держи и говори.'; return this.update(this.view); }
    const rec = this.#rec = new MediaRecorder(this.#stream), parts = [], from = performance.now(), { v } = this.view;
    rec.ondataavailable = e => parts.push(e.data);
    rec.onstop = async () => {
      clearInterval(this.#timer); this.area.el.classList.remove('active');
      const seconds = (performance.now() - from) / 1000;
      if (seconds < .4) { this.#note = 'Слишком коротко. Держи палец, пока говоришь.'; return this.update(this.view); }
      if (!this.view.pad.enabled) { this.#note = 'Не дошло: время вышло'; return this.update(this.view); }
      this.#note = 'Отправляем'; this.update(this.view);
      const ok = await this.ctx.link.voice(v, rec.mimeType, round(seconds), await new Blob(parts).arrayBuffer());
      this.#note = ok ? 'Дошло. Можно сказать ещё.' : 'Не дошло. Скажи ещё раз.'; this.update(this.view);
    };
    rec.start(); this.ctx.feel(); this.area.el.classList.add('active');
    const tick = () => { const s = Math.floor((performance.now() - from) / 1000); this.area.set({ icon: 'mic', title: 'Слушаю', text: `0:${String(s).padStart(2, '0')}` }); if (s >= 59) rec.stop(); };
    tick(); this.#timer = setInterval(tick, 250);
  }
  // Микрофона нет или его запретили: то же самое можно написать
  get #mic() { return this.ctx.mic !== false && !!navigator.mediaDevices?.getUserMedia; }
  #write() { this.#text = new Text(this.ctx, { v: this.view.v, pad: { type: 'text', max: 300 } }); this.#text.onsent = () => this.update(this.view); this.el.replaceChildren(...this.#text.el.children, this.grid.el); this.el.className = 'view ask'; this.update(this.view); }
  update(view) {
    this.view = view; this.grid.update(view);
    if (!this.#text && !this.#mic && !this.#note) return this.#write();
    if (this.#text) { this.#text.update({ ...view, done: false, pad: { ...view.pad, text: 'Микрофон недоступен, поэтому напиши' } }); if (this.#text.sent) { this.#text = null; this.el.className = 'view pad'; this.el.replaceChildren(this.area.el, this.grid.el); this.#note = 'Дошло'; this.update(view); } return; }
    if (this.#rec?.state !== 'recording') this.area.set({ icon: this.#mic ? view.pad.icon ?? 'mic' : 'draw', title: this.#mic ? view.pad.title ?? 'Держи и говори' : 'Написать ещё', text: this.#note || view.pad.text, off: !view.live || !view.pad.enabled });
  }
  close() { clearInterval(this.#timer); this.#down = false; if (this.#rec?.state === 'recording') { this.#rec.onstop = null; this.#rec.stop(); } for (const t of this.#stream?.getTracks() ?? []) t.stop(); this.grid.close(); this.#text?.close(); }
}

/* ---------- свой экран игры: public/phone.html ---------- */
class Page {
  keep = true; #frame; #ready = false; #listen; #on = false; #fingers = 0; #lifted = null;
  constructor(ctx, view) {
    this.ctx = ctx; this.#frame = h('iframe', { src: `/games/${view.game}/phone.html`, allow: 'autoplay; accelerometer; gyroscope; microphone' }); this.#frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms');
    this.el = h('div.view.page', this.#frame);
    this.#listen = e => {
      if (e.source !== this.#frame.contentWindow || e.data?.phone !== 1) return;
      const { t, data } = e.data;
      if (t === 'ready') { this.#ready = true; this.#sent = null; this.#post(); this.#feel(); }
      if (t === 'send' && this.#live) this.ctx.link.event(this.view.v, 'message', data);
      if (t === 'vibrate' && !this.view.soon) this.ctx.vibrate(data); // в отсчёт 3-2-1 игра касаний не слышит, и телефон не делает вид, что слышит
      if (t === 'error') this.ctx.log(data);
    };
    addEventListener('message', this.#listen); this.#frame.addEventListener('load', () => this.#feel());
  }
  // Убрать рамку, пока на ней лежит палец, нельзя: Chrome после этого до перезагрузки не присылает со всей страницы ни одного pointerdown. Прячем сразу, убираем, когда пальцы подняли.
  #count = e => { this.#fingers = e.touches.length; if (!this.#fingers && this.#lifted) setTimeout(this.#lifted, 50); };
  // Касания в рамке до самой страницы не доходят, а по ним она не даёт телефону погаснуть и сторожит «назад» на Android. Повторяем для неё отрыв пальца.
  #lift = () => dispatchEvent(new PointerEvent('pointerup'));
  #feel() {
    for (const name of ['touchstart', 'touchend', 'touchcancel']) this.#frame.contentWindow?.addEventListener(name, this.#count, { capture: true, passive: true });
    this.#frame.contentWindow?.addEventListener('pointerup', this.#lift, { capture: true });
  }
  remove() { this.still(); this.el.hidden = true; const end = () => this.el.remove(); if (this.#fingers) this.#lifted = end; else end(); }
  get #live() { return !this.el.hidden && this.view.live && this.view.pad.enabled; }
  #sent = null;
  #post() { const { data } = this.view.pad, json = JSON.stringify(data); if (!this.#ready || json === this.#sent) return; this.#sent = json; this.#frame.contentWindow.postMessage({ phone: 1, t: 'data', data }, location.origin); } // только новое
  still() { this.#on = false; this.#frame.contentWindow?.postMessage({ phone: 1, t: 'still' }, location.origin); } // страница погасла или спряталась: начатое касание отменить
  update(view) { this.view = view; const on = this.#live; this.el.classList.toggle('off', !on); this.el.classList.toggle('early', !on && !!(view.soon && view.pad.early && view.pad.enabled)); if (this.#on && !on) this.still(); this.#on = on; this.#post(); }
  close() { removeEventListener('message', this.#listen); }
}

const KINDS = { choice: Choice, text: Text, draw: Draw, voice: Voice, page: Page };
export const makePad = (ctx, view) => Object.assign(new (KINDS[view.pad.type] ?? Field)(ctx, view), { v: view.v });
