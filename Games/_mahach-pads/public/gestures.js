// Движения больших пальцев. Здесь нет ни страницы, ни экрана: только координаты и время, поэтому всё проверяет test.mjs.
// Размеры в px CSS: на телефоне 10 px это примерно 1,6 мм. Время в мс.

export const TUNE = {
  travel: 48,  // ход ползунка от середины до края
  dead: .16,   // середина ползунка, где боец стоит: доля хода
  swipe: 32,   // с какого пути движение уже удар. Вслепую ведут коротко, в среднем 66 px, а каждый десятый раз меньше 40
  tap: 260,    // касание не дольше
};
export const DIRS = ['right', 'down', 'left', 'up']; // по часовой стрелке: соседние стороны различаются на единицу
const far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/* ---------- ползунок ---------- */
// Середина там, куда лёг палец. Ушёл дальше края: ползунок едет за ним, поэтому обратно разворачиваются сразу, без лишнего пути.
export class Slider {
  on = false; v = 0; knob = 0; c = 0; x = 0; y = 0; #from = null; #trail = [];
  constructor(tune) { this.tune = tune; }
  down(x, y, t) { this.on = true; this.v = this.knob = 0; this.c = this.x = x; this.y = y; this.#from = { x, y, t }; this.#trail = [this.#from]; }
  move(x, y, t) {
    const { travel, dead } = this.tune, way = Math.sign(x - this.c);
    this.x = x; this.y = y; this.#trail.push({ x, y, t }); while (this.#trail.length > 2 && t - this.#trail[1].t > 70) this.#trail.shift();
    if (Math.abs(x - this.c) > travel) this.c = x - way * travel;
    this.knob = (x - this.c) / travel;
    const k = (Math.abs(this.knob) - dead) / (1 - dead); this.v = k > 0 ? way * (.3 + .7 * k) : 0; // первый же шаг должен быть виден на экране
  }
  // Возвращает рывок: палец смахнули и оторвали на ходу. Когда просто идут, перед отрывом палец стоит, поэтому одно с другим не путается.
  up(x, y, t) {
    const { x: x0, y: y0, t: t0 } = this.#from, dx = x - x0, o = this.#trail[0], speed = (x - o.x) / Math.max(1, t - o.t);
    this.on = false; this.v = this.knob = 0;
    return t - t0 < 320 && Math.abs(dx) > 26 && Math.abs(dx) > 1.4 * Math.abs(y - y0) && speed * Math.sign(dx) > .22 ? Math.sign(dx) : 0;
  }
}

/* ---------- удары ---------- */
// Смотрим на последние swipe пикселей пути. Прошёл их прямо и быстро: это удар, и ждать, пока палец поднимут, не нужно.
// Повернул, не отрываясь: это уже следующий удар. Вернулся туда, откуда начал: это просто возврат, он помечен back. Четыре стороны по кругу: квадрат.
const SLOW = 280;    // дольше этого на один удар: палец просто ползёт
const PAUSE = 80;    // встал: следующий удар может быть и в ту же сторону
const HOLD = 140;    // лежит на месте: блок
const FLAT = 52;     // до какого наклона движение считаем боковым. Вверх и вниз палец ходит ровно, а вбок по дуге, поэтому не 45
const DOUBT = 8;     // так близко к границе ждём ещё немного пути
const NEXT = 1.4;    // второй удар без отрыва требует больше пути: конец свайпа часто загибается крючком
const TURN = 60;     // и настоящего поворота: палец ходит по дуге, и длинный свайп сам понемногу меняет наклон
const BOX = 3200;    // квадрат рисуют не дольше

export class Strokes {
  on = false; held = false; x = 0; y = 0;
  #trail = []; #start = null; #still = null; #dir = -1; #hits = -1; #angle = 0; #sides = []; #n = 0; // dir: куда идёт сейчас, hits: куда был последний удар
  constructor(tune, say) { this.tune = tune; this.say = say; }

  down(x, y, t) {
    const p = { x, y, t };
    Object.assign(this, { on: true, held: false, x, y }); this.#trail = [p]; this.#start = this.#still = p; this.#dir = this.#hits = -1; this.#sides = []; this.#n = 0;
  }
  move(x, y, t) {
    if (!this.on) return;
    const p = { x, y, t }, last = this.#trail.at(-1);
    this.x = x; this.y = y;
    // Пока палец стоит, событий нет: про остановку узнаём по следующему движению
    if (t - last.t > PAUSE) this.#rest({ ...last, t });
    this.#trail.push(p); while (this.#trail.length > 2 && t - this.#trail[1].t > SLOW * 1.5) this.#trail.shift();
    if (far(this.#still, p) > 10) this.#still = p;
    else if (t - this.#still.t > PAUSE) this.#rest(p);
    this.#look(p);
  }
  up(x, y, t) {
    if (!this.on) return;
    this.move(x, y, t); this.on = false;
    const p = { x, y, t }, d = far(this.#start, p), ms = t - this.#start.t;
    if (!this.#n) {
      if (d < 14 && ms < this.tune.tap) this.say({ t: 'tap', x, y });
      else if (!this.held && d > 16 && ms < 400) this.#hit(this.#start, p); // короткий смах: до порога не дотянул, но намерение ясное
    }
    this.#release();
  }
  cancel() { this.on = false; this.#release(); }
  // Зовут каждый кадр: пока палец лежит неподвижно, браузер молчит
  tick(t) { if (this.on && !this.held && t - this.#still.t > HOLD) { this.held = true; this.#rest({ x: this.x, y: this.y, t }); this.say({ t: 'hold', on: true }); } }

  #rest(p) { this.#trail = [p]; this.#dir = this.#hits = -1; }
  #release() { if (this.held) { this.held = false; this.say({ t: 'hold', on: false }); } }
  #look(p) {
    const need = this.tune.swipe * (this.#dir < 0 ? 1 : NEXT), list = this.#trail;
    let left = need, a = null, whole = 0;
    for (let i = list.length - 1; i; i--) {
      const q = list[i], o = list[i - 1], d = far(q, o); whole += d;
      if (a || d < left) { left -= a ? 0 : d; continue; }
      const k = left / d; a = { x: q.x + (o.x - q.x) * k, y: q.y + (o.y - q.y) * k, t: q.t + (o.t - q.t) * k };
    }
    if (!a || p.t - a.t > SLOW || far(a, p) < need * .82) return; // мало, медленно или как раз поворачивает
    const { dir, doubt, angle } = side(a, p), bend = Math.abs(angle - this.#angle) % 360;
    if (dir === this.#dir || doubt && whole < need * 1.7 || this.#dir >= 0 && Math.min(bend, 360 - bend) < TURN) return;
    this.#hit(a, p, dir);
  }
  #hit(a, p, dir = side(a, p).dir) {
    this.#angle = side(a, p).angle;
    const back = this.#hits >= 0 && (dir - this.#hits + 4) % 4 === 2; this.#release(); this.#dir = dir; this.#still = p;
    this.say({ t: 'swipe', dir: DIRS[dir], angle: Math.atan2(p.y - a.y, p.x - a.x), n: ++this.#n, ms: Math.round(p.t - (this.#n > 1 ? a.t : this.#start.t)), back });
    if (back) { this.#sides = []; return; }
    this.#hits = dir; const all = this.#sides = [...this.#sides, { dir, t: p.t }].slice(-4), turn = i => (all[i + 1].dir - all[i].dir + 4) % 4;
    if (all.length === 4 && p.t - all[0].t < BOX && [1, 3].includes(turn(0)) && turn(0) === turn(1) && turn(1) === turn(2)) { this.#sides = []; this.say({ t: 'box' }); }
  }
}
function side(a, p) {
  const dx = p.x - a.x, dy = p.y - a.y, tilt = Math.atan2(Math.abs(dy), Math.abs(dx)) * 180 / Math.PI;
  return { dir: tilt < FLAT ? (dx > 0 ? 0 : 2) : dy > 0 ? 1 : 3, doubt: Math.abs(tilt - FLAT) < DOUBT, angle: Math.atan2(dy, dx) * 180 / Math.PI };
}

/* ---------- рисунок вслепую ---------- */
// Смотрим только на повороты линии. Место, размер, начало и направление любые, концы сводить не нужно: вслепую не видно, откуда начал.
// Все в одну сторону почти по кругу: квадрат, круг тоже годится. Сначала в одну, потом в другую: молния. Один угол: галочка.
export const FIGURES = {
  square: { name: 'Квадрат', points: [[12, 12], [88, 12], [88, 88], [12, 88], [12, 12]] },
  check: { name: 'Галочка', points: [[8, 52], [38, 86], [92, 14]] },
  bolt: { name: 'Молния', points: [[66, 4], [24, 54], [76, 46], [34, 96]] },
};
const SMALL = 44; // меньше: просто задели
function resample(list, n) {
  const step = list.reduce((s, p, i) => s + (i ? Math.hypot(p[0] - list[i - 1][0], p[1] - list[i - 1][1]) : 0), 0) / (n - 1), out = [list[0]];
  let [px, py] = list[0], left = step;
  for (let i = 1; i < list.length && out.length < n; i++) {
    const [x, y] = list[i]; let d = Math.hypot(x - px, y - py);
    while (d >= left && out.length < n) { const k = left / d; px += (x - px) * k; py += (y - py) * k; out.push([px, py]); d = Math.hypot(x - px, y - py); left = step; }
    left -= d; px = x; py = y;
  }
  while (out.length < n) out.push(list.at(-1));
  return out;
}
// Возвращает имя фигуры, '' если не похоже ни на одну, null если экран просто задели
export function shape(points) {
  const size = k => Math.max(...points.map(p => p[k])) - Math.min(...points.map(p => p[k]));
  if (points.length < 4 || Math.max(size(0), size(1)) < SMALL) return null;
  const long = points.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - points[i - 1][0], q[1] - points[i - 1][1]) : 0), 0);
  const p = resample(points, Math.max(5, Math.min(12, Math.round(long / 10) + 1))); let left = 0, right = 0; // шаг не короче 10 px: на коротком дрожь пальца выглядит поворотом
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]], [bx, by] = [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]], turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * 180 / Math.PI;
    if (Math.abs(turn) < 12) continue; if (turn > 0) right += turn; else left -= turn; // мелкая дрожь не поворот
  }
  const net = Math.abs(right - left);
  return left >= 70 && right >= 70 && net < 120 ? 'bolt' : net >= 200 ? 'square' : Math.max(left, right) >= 64 ? 'check' : '';
}
