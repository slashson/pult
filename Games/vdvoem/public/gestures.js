// Движения больших пальцев. Ни страницы, ни экрана здесь нет, только координаты и время, поэтому всё проверяет tools/fingers.mjs.
// Слева стик. Справа всё различается стороной, а не силой: вбок это камера, резко вверх и вниз это прыжок и присед, касание это рывок.
// Размеры в px CSS: на телефоне 10 px это примерно 1,6 мм. Время в мс.
export const TUNE = {
  travel: 40, dead: 7,   // стик: ход от середины до края и середина, где кубик стоит
  start: 10,             // с какого пути палец уже ведут, а не просто положили
  flick: 15,             // столько вверх или вниз, и это прыжок или присед: палец поднимать не нужно
  slow: .12,             // px за мс. Медленнее вверх и вниз: это наклон камеры, а не прыжок
  tap: 230, still: 11,   // касание не дольше и не дальше
};
const UP = .75, DOWN = 1.15; // большой палец ходит по дуге, «вверх» у него косое: прыжку отдано 53 градуса в каждую сторону, приседу 41
const EDGE = 24;             // у самого правого края лежит ладонь: её касания не слушаем
const far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/* ---------- левый палец: бег ---------- */
// Стик там, куда лёг палец. Ушёл дальше края: стик едет за ним, поэтому обратно разворачиваются сразу.
export class Stick {
  x = 0; y = 0; kx = 0; ky = 0; cx = 0; cy = 0; // x, y: бег, вниз плюс. k: где кружок, c: где середина
  down(x, y) { this.up(); this.cx = x; this.cy = y; }
  move(x, y) {
    const { travel } = TUNE, dead = TUNE.dead / travel, way = Math.hypot(x - this.cx, y - this.cy);
    if (way > travel) { this.cx = x - (x - this.cx) * travel / way; this.cy = y - (y - this.cy) * travel / way; }
    this.kx = (x - this.cx) / travel; this.ky = (y - this.cy) / travel;
    const r = Math.min(1, Math.hypot(this.kx, this.ky)), k = (r - dead) / (.92 - dead), v = k > 0 ? Math.min(1, .25 + .75 * k) / r : 0; this.x = this.kx * v; this.y = this.ky * v; // первый же шаг виден на экране
  }
  up() { this.x = this.y = this.kx = this.ky = 0; }
}

/* ---------- правый палец ---------- */
// say({ t: 'do', e: 'up' | 'down' | 'dash' }) и say({ t: 'look', dx, dy, speed })
export class Thumb {
  on = false; x = 0; y = 0;
  #mode = null; #start = null; #from = null; #trail = []; #last = null; // mode: null ещё непонятно, 'look' ведёт камеру, 'act' смахнул и держит
  constructor(say) { this.say = say; }

  down(x, y, t) { const p = { x, y, t }; Object.assign(this, { on: true, x, y }); this.#mode = this.#last = null; this.#start = p; this.#from = { ...p }; this.#trail = [p]; }
  move(x, y, t) {
    if (!this.on) return;
    const was = { x: this.x, y: this.y }, p = { x, y, t }; this.x = x; this.y = y;
    // Пока палец стоит, событий нет: движение началось только что
    if (t - this.#trail.at(-1).t > 40) this.#trail.push({ ...was, t: t - 16 });
    this.#trail.push(p); while (this.#trail.length > 2 && this.#trail[1].t < t - 100) this.#trail.shift();
    if (this.#mode === null) this.#guess(p); else if (this.#mode === 'look') this.#look(p, was); else this.#after(p);
  }
  up(x, y, t) {
    if (!this.on) return; if (x !== this.x || y !== this.y) this.move(x, y, t);
    if (this.#mode === null && far(this.#start, this) < TUNE.still && t - this.#start.t < TUNE.tap) this.say({ t: 'do', e: 'dash' });
    this.on = false;
  }
  cancel() { this.on = false; }

  #guess(p) {
    const a = this.#from; if (far(a, p) < 5) { a.t = p.t; return; } // лежит и дрожит
    const dx = Math.abs(p.x - a.x), dy = Math.abs(p.y - a.y), d = Math.hypot(dx, dy), rise = p.y < a.y, edge = rise ? UP : DOWN, time = p.t - a.t; if (d < TUNE.start) return;
    if (time <= 40 || d / time > TUNE.slow) {
      if (dy > dx * edge) { if (d >= TUNE.flick) this.#act(rise ? 'up' : 'down', a, p); return; }
      if (dy > dx * edge * .65 && d < TUNE.flick + 6) return; // у самой границы ждём ещё немного пути
    }
    this.#mode = 'look';
  }
  #act(e, from, p) { const s = e === 'up' ? -1 : 1; this.#mode = 'act'; this.#last = { e, s, from: { ...from }, x: p.x, t: p.t, top: s * p.y, low: s * p.y }; this.say({ t: 'do', e }); }
  // Начало быстрой части пути: последние 100 мс
  get #recent() { return this.#trail[0]; }

  #look(p, was) {
    const q = this.#recent, dx = p.x - q.x, dy = p.y - q.y, l = this.#last;
    // Резко вверх или вниз прямо из поворота камеры: прыгать на бегу можно, не поднимая пальца
    if (Math.abs(dy) >= 36 && Math.abs(dy) > 1.8 * Math.abs(dx)) {
      const e = dy < 0 ? 'up' : 'down', back = l && p.t - l.t < 600 && l.e !== e; // а это палец возвращается после прыжка
      if (!back && !(l && p.t - l.t < 250)) { this.say({ t: 'look', dx: 0, dy: was.y - q.y, back: true }); this.#act(e, q, p); return; }
    }
    const time = Math.max(16, p.t - q.t); this.say({ t: 'look', dx: p.x - was.x, dy: l && p.t - l.t < 600 ? 0 : p.y - was.y, speed: Math.hypot(dx, dy) / time });
  }
  // Смахнул и не поднял: вбок ведёт камеру, обратно возвращается молча, а новый смах это новое действие
  #after(p) {
    const l = this.#last, q = this.#recent, y = l.s * p.y, late = p.t - l.t > (l.e === 'up' ? 700 : 320), quick = Math.abs(p.y - q.y) >= 24;
    const w = this.#trail.find(o => o.t >= p.t - 50) ?? q, side = Math.abs(p.x - w.x);
    if (Math.abs(p.x - l.x) > 14 && side > 6 && side > 1.3 * Math.abs(p.y - w.y)) { this.#mode = 'look'; return; }
    if (y > l.top) { l.top = y; if (!l.back) l.low = y; }
    if (y < l.low) l.low = y;
    if (l.top - l.low > 18) l.back = true;
    if (l.back && y - l.low >= 24 && quick) { this.#act(l.e, q, p); return; }               // вернулся и смахнул туда же
    const past = l.s * l.from.y - y;                                                       // насколько ушёл за начало в другую сторону
    if (past >= 34 || late && l.top - y >= 30 && quick) this.#act(l.e === 'up' ? 'down' : 'up', q, p);
  }
}

/* ---------- правый палец на кнопках ---------- */
// Действие сразу, как палец лёг. Повёл дальше: это камера, и с кнопки тоже
class Press {
  on = false; x = 0; y = 0; #from = null; #free = false; #t = 0;
  constructor(say, zone) { this.say = say; this.zone = zone; }
  down(x, y, t) { this.on = true; this.#from = [x, y]; this.#put(x, y, t); if (this.zone) this.say({ t: 'do', e: this.zone }); }
  move(x, y, t) {
    if (!this.on) return; const dx = x - this.x, dy = y - this.y, time = Math.max(8, t - this.#t);
    if (!this.#free) { if (Math.hypot(x - this.#from[0], y - this.#from[1]) < (this.zone ? 14 : 5)) return; this.#free = true; this.#put(x, y, t); return; } // палец на кнопке перекатывается
    this.say({ t: 'look', dx, dy, speed: Math.hypot(dx, dy) / time }); this.#put(x, y, t);
  }
  up(x, y, t) { this.move(x, y, t); this.on = false; }
  cancel() { this.on = false; }
  #put(x, y, t) { this.x = x; this.y = y; this.#t = t; }
}

/* ---------- обе руки ---------- */
// Три управления. does: что значит смах вверх, вниз и касание. У кнопок жестов нет, где какая кнопка, знает пульт
export const SCHEMES = [
  { id: 'buttons', name: 'Кнопки' },
  { id: 'taps', name: 'Касания', does: { up: 'dash', down: 'down', dash: 'up' } },
  { id: 'swipes', name: 'Свайпы', does: { up: 'up', down: 'down', dash: 'dash' } },
];
// Чей это палец, решает место, куда он лёг. Слева ведёт тот, который двигается, справа слушаем всех, кроме ладони.
export class Hands {
  w = 800; stick = new Stick(); fingers = new Map(); walker = null; // walker: какой палец ведёт кубик
  scheme = SCHEMES[0]; zone = () => null; // zone(x, y): какая кнопка под пальцем
  constructor(say) { this.say = say; }
  get run() { return [this.stick.x, this.stick.y].map(v => Math.round(v * 100) / 100); }
  get held() { for (const f of this.fingers.values()) if (f.thumb?.on && !f.palm && !f.rim && (this.scheme.does || f.thumb.zone === 'down')) return true; return false; }
  over(side) { for (const f of this.fingers.values()) if (f.side === side && !f.palm) return true; return false; }

  down(id, x, y, t) {
    const lying = this.fingers.get(this.walker); // левый лежит далеко, а этот лёг чуть левее середины: всё равно правый
    const side = x < this.w / 2 && !(lying && x > this.w * .42 && x - lying.x > 80) ? 'left' : 'right';
    const f = { id, side, x, y, from: [x, y], awake: false, palm: false, rim: false, thumb: null }; this.fingers.set(id, f);
    if (side === 'left') { if (this.walker === null) this.#lead(f); return f; }
    if (!this.scheme.does) { f.thumb = new Press(m => this.say(m, f), this.zone(x, y)); f.thumb.down(x, y, t); return f; }
    const { does } = this.scheme; f.rim = x > this.w - EDGE;
    // Два пальца справа, и один у края: это ладонь. Слушаем другой
    for (const q of this.fingers.values()) if (q !== f && q.thumb && !q.palm && Math.max(q.x, f.x) >= this.w - 70) { const palm = q.x > f.x ? q : f; palm.palm = true; palm.thumb?.cancel(); }
    f.thumb = new Thumb(m => { if (f.palm || f.rim && m.e === 'dash') return; f.rim = false; this.say(m.t === 'do' ? { ...m, e: does[m.e] } : m, f); });
    f.thumb.down(x, y, t); return f;
  }
  move(id, x, y, t) {
    const f = this.fingers.get(id); if (!f) return;
    const gone = Math.hypot(x - f.from[0], y - f.from[1]); f.x = x; f.y = y;
    if (f.thumb) { f.thumb.move(x, y, t); return; }
    if (id === this.walker) {
      if (f.from[0] < 40 && !f.awake && gone < 24) return; // ладонь у края перекатилась: это ещё не шаг
      f.awake = true; this.stick.move(x, y); return;
    }
    // Лишний палец слева просто лежит. Но если он двигается, а ведущий нет, ведёт он: тот был ладонью
    const lead = this.fingers.get(this.walker), idle = !lead || Math.hypot(lead.x - lead.from[0], lead.y - lead.from[1]) <= 10;
    if (gone > 10 && (x > (lead?.x ?? 0) || f.from[0] > 40 && gone > 20 && idle)) { if (lead) lead.from = [lead.x, lead.y]; const at = [x, y]; [f.x, f.y] = f.from; this.#lead(f); [f.x, f.y] = at; f.awake = true; this.stick.move(x, y); }
  }
  up(id, x, y, t) { const f = this.fingers.get(id); if (!f) return; f.x = x; f.y = y; this.fingers.delete(id); f.thumb?.up(x, y, t); this.#gone(f); return f; }
  cancel(id) { const f = this.fingers.get(id); if (!f) return; this.fingers.delete(id); f.thumb?.cancel(); this.#gone(f); return f; }

  #lead(f) { this.walker = f.id; this.stick.down(f.x, f.y); }
  #gone(f) {
    if (f.id !== this.walker) return; this.walker = null; this.stick.up();
    const next = [...this.fingers.values()].filter(q => q.side === 'left').sort((a, b) => b.x - a.x)[0];
    if (next) { next.from = [next.x, next.y]; next.awake = false; this.#lead(next); }
  }
}
