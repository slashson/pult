// Движения больших пальцев. Ни страницы, ни экрана здесь нет, только координаты и время, поэтому всё проверяет tools/fingers.mjs.
// Ползунок и разбор свайпов выросли из «Махача» и «Потеряшек»: руки к ним уже привыкли.
// Размеры в px CSS: на телефоне 10 px это примерно 1,6 мм. Время в мс.

export const TUNE = {
  travel: 36,  // ход ползунка от середины до края
  dead: 9,     // середина, где герой стоит: лежащий палец сам съезжает на 6–9 px
  swipe: 24,   // с какого пути движение уже свайп: палец поднимать не нужно
  sure: 17,    // быстро и точно по стрелке: хватает и этого, прыжок уходит на кадр раньше
  short: 15,   // смахнул коротко и поднял: тоже свайп. Меньше этого палец просто перекатился, это касание
  tap: 190,    // касание не дольше. Подольше полежал, значит парил или был клубком, и удар тут ни к чему
};
export const HOLD = 105;  // лёг и лежит: через кадр после этого r станет 2, выходит 0,11–0,12 с
export const AFTER = 60;  // остался на экране после свайпа: парить пора сразу
export const DIRS = ['right', 'down', 'left', 'up']; // по часовой стрелке: соседние стороны различаются на единицу

const SLOW = 280;    // дольше этого палец просто ползёт
const PAUSE = 80;    // встал: следующий свайп может быть и в ту же сторону
const RETURN = 320;  // обратно в это время палец ещё только возвращается
const NEXT = 38;     // второй свайп без отрыва требует больше пути: конец первого часто загибается крючком
const TURN = 42;     // и настоящего поворота
const PAST = 34;     // вернулся и ушёл дальше начала на столько: это уже не возврат, а «плюх» сразу после прыжка
// Границы сторон, градусы от горизонтали. Большой палец поворачивается вокруг основания в углу телефона, поэтому «вверх» выходит косо,
// а сорванный прыжок обиднее лишнего удара: вверху половина диагонали и ещё пять градусов отданы прыжку.
// Внизу наоборот: боковой свайп по дуге сползает вниз, а «плюх» бьют прицельно, ровно вниз.
const UP = 40, DOWN = 54;
const DOUBT = 7;     // так близко к границе ждём ещё немного пути
const CLEAR = 18;    // а так далеко от неё сомнений нет
const EDGE = 24;     // у самого правого края лежит ладонь, а не палец: пока не смахнула, её не слушаем

const BACK = 14;     // столько прошёл обратно: это возврат, даже если он короткий
const HOME = 42;     // и возвращается палец косо
const far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y), opposite = (a, b) => b >= 0 && (a - b + 4) % 4 === 2;
const turn = (a, b) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); }; // на сколько градусов одна сторона отличается от другой
const along = (p, dir) => [p.x, p.y, -p.x, -p.y][dir];
function side(a, p) {
  const dx = p.x - a.x, dy = p.y - a.y, tilt = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI, edge = dy < 0 ? UP : DOWN;
  return { dir: tilt < edge ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3, clear: Math.abs(tilt - edge), angle: Math.atan2(dy, dx) * 180 / Math.PI };
}

/* ---------- левый палец: бег ---------- */
// Середина там, куда лёг палец. Ушёл дальше края: ползунок едет за ним, поэтому обратно разворачиваются сразу.
export class Slider {
  v = 0; knob = 0; c = 0; y = 0;
  down(x, y) { this.v = this.knob = 0; this.c = x; this.y = y; }
  move(x, y) {
    const { travel } = TUNE, dead = TUNE.dead / travel, way = Math.sign(x - this.c); this.y = y;
    if (Math.abs(x - this.c) > travel) this.c = x - way * travel;
    this.knob = (x - this.c) / travel;
    const k = (Math.abs(this.knob) - dead) / (1 - dead); this.v = k > 0 ? way * (.3 + .7 * k) : 0; // первый же шаг виден на экране
  }
  up() { this.v = this.knob = 0; }
}

/* ---------- правый палец: прыжок, бац, плюх, лежит ---------- */
// Прошёл немного пути прямо и быстро: это свайп, и говорим о нём сразу. Повернул не отрываясь: следующий.
// Вернулся туда, откуда начал: это не действие, о нём молчим.
export class Strokes {
  on = false; held = false; x = 0; y = 0; n = 0; // n: сколько раз смахнул, не поднимая
  #trail = []; #start = null; #still = null; #seen = 0;
  #dir = -1; #angle = 0; #hits = []; #hitAt = 0; #last = -1; #from = null; // dir: куда идёт сейчас, hits: свежие свайпы, last: куда был последний, from: откуда началась серия
  #back = false; #peak = null; // peak: докуда дошёл в эту сторону
  constructor(say, tap = TUNE.tap) { this.say = say; this.tap = tap; }
  get r() { return this.on ? this.held ? 2 : 1 : 0; }

  down(x, y, t) {
    const p = { x, y, t };
    Object.assign(this, { on: true, held: false, x, y, n: 0 }); this.#trail = [p]; this.#start = this.#still = p; this.#seen = t;
    this.#dir = this.#last = -1; this.#hits = []; this.#back = false; this.#from = p;
  }
  move(x, y, t) {
    if (!this.on) return;
    this.#stall(t);
    const p = { x, y, t }, last = this.#trail.at(-1);
    this.x = x; this.y = y;
    // Пока палец стоит, событий нет: про остановку узнаём по следующему движению
    if (t - last.t > PAUSE) this.#rest({ ...last, t: t - 16 }); else if (t - last.t > 40) this.#trail.push({ ...last, t: t - 16 });
    this.#trail.push(p); while (this.#trail.length > 2 && t - this.#trail[1].t > SLOW * 1.5) this.#trail.shift();
    if (far(this.#still, p) > 10) this.#still = p;
    else if (t - this.#still.t > PAUSE) this.#rest(p);
    this.#look(p);
  }
  up(x, y, t) {
    if (!this.on) return;
    this.move(x, y, t);
    const p = { x, y, t }, a = this.held || this.n ? this.#trail[0] : this.#start, d = far(a, p);
    if (!this.n && far(this.#start, p) < TUNE.short && t - this.#start.t < this.tap) this.say({ t: 'tap' });
    // Короткий смах: до порога не дотянул, но намерение ясное
    else if (this.#dir < 0 && d >= (this.n || this.held ? 18 : TUNE.short) && t - a.t < (this.n ? 200 : 400) && !opposite(side(a, p).dir, this.#last)) this.#hit(a, p, side(a, p));
    this.on = this.held = false;
  }
  cancel() { this.on = this.held = false; }
  // Зовут каждый кадр: пока палец лежит неподвижно, браузер молчит
  tick(t) {
    if (!this.on) return; this.#stall(t);
    const lying = t - this.#still.t;
    if (lying > PAUSE) this.#rest({ x: this.x, y: this.y, t });
    if (!this.held && lying > (this.n ? AFTER : HOLD)) { this.held = true; this.say({ t: 'hold' }); }
  }

  // Кадры идут всегда, даже когда палец стоит. Долго не было ни кадра, ни движения: это подвис телефон, а не остановился палец.
  // Такое время вычитаем, иначе один свайп посчитается за два.
  #stall(t) {
    const lost = t - this.#seen - 16; this.#seen = Math.max(this.#seen, t); if (lost < 35) return;
    for (const p of new Set([...this.#trail, this.#start, this.#still])) p.t += lost;
    this.#hitAt += lost;
  }
  #rest(p) { this.#trail = [p]; this.#dir = -1; this.#back = false; if (p.t - this.#hitAt > RETURN) this.#hits = []; }
  // Точка на len пикселей раньше по пути. Пройдено меньше: самое начало
  #ago(len) {
    const list = this.#trail; let left = len;
    for (let i = list.length - 1; i; i--) {
      const q = list[i], o = list[i - 1], d = far(q, o);
      if (d >= left) { const k = left / d; return { x: q.x + (o.x - q.x) * k, y: q.y + (o.y - q.y) * k, t: q.t + (o.t - q.t) * k, way: len }; }
      left -= d;
    }
    return { ...list[0], way: len - left };
  }
  #look(p) {
    const { swipe, sure } = TUNE;
    if (this.#dir >= 0) { // уже смахнул и ведёт дальше: ждём поворота
      if (this.#back && along(p, this.#dir) - along(this.#from, this.#dir) >= PAST) { this.#hits = []; this.#hit(this.#from, p, { dir: this.#dir, angle: this.#angle }); return; }
      if (along(p, this.#dir) > along(this.#peak, this.#dir)) this.#peak = p;
      const lost = along(this.#peak, this.#dir) - along(p, this.#dir);
      if (!this.#back && lost >= BACK && lost > .8 * far(this.#peak, p)) { this.#hit(this.#peak, p, { dir: (this.#dir + 2) % 4, angle: side(this.#peak, p).angle }); return; }
      const need = this.#back ? swipe : NEXT, a = this.#ago(need); if (a.way < need || p.t - a.t > SLOW || far(a, p) < need * .82) return;
      const s = side(a, p);
      if (this.#back && !this.#hits.some(h => h.dir === s.dir) && this.#ago(NEXT).way < NEXT) return; // вернулся и снова туда же: это видно сразу. В новую сторону мог загнуться и сам возврат
      if (s.dir !== this.#dir && turn(s.angle, this.#angle) >= TURN && !(s.clear < DOUBT && this.#ago(NEXT * 1.5).way < NEXT * 1.5)) this.#hit(a, p, s);
      return;
    }
    const all = this.#ago(swipe * 1.7), short = this.#ago(sure);
    if (all.way < sure) return;
    const a = all.way < swipe * 1.7 ? all : this.#ago(swipe), s = side(a, p), straight = far(a, p) / a.way, near = this.#ago(swipe);
    if (straight < .82 || p.t - near.t > SLOW) return; // как раз поворачивает или ползёт
    if (all.way < swipe && (s.clear < CLEAR || straight < .9 || far(short, p) / Math.max(8, p.t - short.t) < .4)) return;
    if (s.clear < DOUBT && all.way < swipe * 1.7) return;
    // Постоял и пошёл назад: медленно и коротко палец просто возвращается на место, действие это только резкое
    if (opposite(s.dir, this.#last) && !this.#hits.length) { const q = this.#ago(NEXT); if (q.way < NEXT || p.t - q.t > 110) return; }
    this.#hit(a, p, s);
  }
  #hit(a, p, { dir, angle }) {
    this.#back = this.#hits.some(h => opposite(dir, h.dir) || turn(angle, h.angle + 180) < HOME); this.#dir = dir; this.#peak = p; this.#angle = angle; this.#still = p; this.#hitAt = p.t;
    if (this.#back) return;
    if (!this.#hits.length) this.#from = a;
    this.#hits.push({ dir, angle }); this.#last = dir; this.n++; this.held = false; this.say({ t: 'swipe', dir: DIRS[dir] });
  }
}

/* ---------- обе руки ---------- */
// Чей это палец, решает место, куда он лёг. Слева ведёт тот, который двигается, справа слушаем всех, кроме ладони.
export class Hands {
  w = 800; play = true; // play: две половины. Иначе весь телефон работает как правая
  slider = new Slider(); fingers = new Map(); walker = null; // walker: какой палец ведёт героя
  #was = 0; #brink = false; // в какую сторону шёл и упёрся ли в край
  constructor(say) { this.say = say; }
  get v() { return Math.round(this.slider.v * 100) / 100; }
  get r() { let r = 0; for (const f of this.fingers.values()) if (f.strokes && !f.palm && !f.rim) r = Math.max(r, f.strokes.r); return r; }
  over(side) { for (const f of this.fingers.values()) if (f.side === side && !f.palm) return true; return false; }

  down(id, x, y, t) {
    const lying = this.fingers.get(this.walker); // левый лежит далеко, а этот лёг чуть левее середины: всё равно правый
    const side = this.play && x < this.w / 2 && !(lying && x > this.w * .42 && x - lying.x > 80) ? 'left' : 'right';
    const f = { id, side, x, y, from: [x, y], awake: false, palm: false, rim: false, strokes: null }; this.fingers.set(id, f);
    if (side === 'left') { if (this.walker === null) this.#lead(f); return f; }
    f.rim = this.play && x > this.w - EDGE;
    // Два пальца справа, и один у края: это ладонь. Слушаем другой
    for (const q of this.fingers.values()) if (q !== f && q.strokes && !q.palm && Math.max(q.x, f.x) >= this.w - 70) { const palm = q.x > f.x ? q : f; palm.palm = true; palm.strokes?.cancel(); }
    f.strokes = new Strokes(m => { if (f.palm || f.rim && m.t !== 'swipe') return; f.rim = false; this.say(m, f); }, this.play ? TUNE.tap : 400);
    f.strokes.down(x, y, t); return f;
  }
  move(id, x, y, t) {
    const f = this.fingers.get(id); if (!f) return;
    const gone = Math.hypot(x - f.from[0], y - f.from[1]); f.x = x; f.y = y;
    if (f.strokes) { f.strokes.move(x, y, t); return; }
    if (id === this.walker) {
      if (f.from[0] < 40 && !f.awake && gone < 24) return; // ладонь у края перекатилась: это ещё не шаг
      f.awake = true; this.#walk(x, y); return;
    }
    // Лишний палец слева просто лежит. Но если он двигается, а ведущий нет, ведёт он: тот был ладонью
    const lead = this.fingers.get(this.walker), idle = !lead || Math.hypot(lead.x - lead.from[0], lead.y - lead.from[1]) <= 10;
    if (gone > 10 && (x > (lead?.x ?? 0) || f.from[0] > 40 && gone > 20 && idle)) { if (lead) lead.from = [lead.x, lead.y]; const at = [x, y]; [f.x, f.y] = f.from; this.#lead(f); [f.x, f.y] = at; f.awake = true; this.#walk(x, y); }
  }
  up(id, x, y, t) { const f = this.fingers.get(id); if (!f) return; f.x = x; f.y = y; this.fingers.delete(id); f.strokes?.up(x, y, t); this.#gone(f); return f; }
  cancel(id) { const f = this.fingers.get(id); if (!f) return; this.fingers.delete(id); f.strokes?.cancel(); this.#gone(f); return f; }
  tick(t) { for (const f of this.fingers.values()) f.strokes?.tick(t); }

  #lead(f) { this.walker = f.id; this.#was = 0; this.#brink = false; this.slider.down(f.x, f.y); this.say({ t: 'lead' }, f); }
  #walk(x, y) {
    this.slider.move(x, y);
    const way = Math.sign(this.slider.v), full = Math.abs(this.slider.v);
    if (way && this.#was && way !== this.#was || full === 1 && !this.#brink) this.say({ t: 'edge' });
    if (way) this.#was = way; if (full === 1) this.#brink = true; else if (full < .8) this.#brink = false;
  }
  #gone(f) {
    if (f.id !== this.walker) return; this.walker = null; this.slider.up();
    const next = [...this.fingers.values()].filter(q => q.side === 'left').sort((a, b) => b.x - a.x)[0];
    if (next) { next.from = [next.x, next.y]; next.awake = false; this.#lead(next); }
  }
}
