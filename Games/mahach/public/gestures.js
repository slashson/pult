// Движения больших пальцев. Здесь нет ни страницы, ни экрана: только координаты и время, поэтому всё проверяет match.mjs.
// Размеры в px CSS: на телефоне 10 px это примерно 1,6 мм. Время в мс.

export const TUNE = {
  travel: 36,  // ход ползунка от середины до края
  dead: 9,     // середина ползунка, где боец стоит. Меньше нельзя: лежащий палец сам съезжает на 6–9 px
  swipe: 24,   // с какого пути движение уже удар. Вслепую ведут коротко: в среднем 66 px, а каждый десятый раз меньше 40
  sink: 30,    // с какого пути левый палец ушёл вниз: половина жеста «оба вниз»
  tap: 260,    // касание не дольше
};
export const DIRS = ['right', 'down', 'left', 'up']; // по часовой стрелке: соседние стороны различаются на единицу
const far = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

/* ---------- ползунок ---------- */
// Середина там, куда лёг палец. Ушёл дальше края: ползунок едет за ним, поэтому обратно разворачиваются сразу, без лишнего пути.
export class Slider {
  on = false; v = 0; knob = 0; c = 0; x = 0; y = 0; #from = null; #trail = []; #path = [];
  constructor(tune) { this.tune = tune; }
  down(x, y, t) { this.on = true; this.v = this.knob = 0; this.c = this.x = x; this.y = y; this.#from = { x, y, t }; this.#trail = [this.#from]; this.#path = [this.#from]; }
  move(x, y, t) {
    const { travel } = this.tune, dead = this.tune.dead / travel, way = Math.sign(x - this.c), last = this.#trail.at(-1);
    this.x = x; this.y = y;
    if (t - last.t > 40) { this.#trail = []; this.#keep({ ...last, t: t - 16 }); } // палец стоял, и браузер молчал: взмах начался только сейчас
    this.#keep({ x, y, t });
    if (Math.abs(x - this.c) > travel) this.c = x - way * travel;
    this.knob = (x - this.c) / travel;
    const k = (Math.abs(this.knob) - dead) / (1 - dead); this.v = k > 0 ? way * (.3 + .7 * k) : 0; // первый же шаг должен быть виден на экране
  }
  #keep(p) {
    this.#trail.push(p); while (this.#trail.length > 2 && p.t - this.#trail[1].t > 70) this.#trail.shift();
    this.#path.push(p); while (p.t - this.#path[0].t > 400) this.#path.shift();
  }
  // Возвращает рывок: палец смахнули и оторвали на ходу. Когда просто идут, перед отрывом палец стоит, поэтому одно с другим не путается.
  up(x, y, t) {
    const long = t - this.#from.t >= 320, a = long ? this.#path.find(q => t - q.t < 180) ?? this.#trail[0] : this.#from; // палец уже лежал на ползунке: смотрим только на последний взмах
    const dx = x - a.x, o = this.#trail[0], speed = (x - o.x) / Math.max(1, t - o.t), way = Math.sign(dx);
    this.on = false; this.v = this.knob = 0;
    return Math.abs(dx) > (long ? 40 : 26) && Math.abs(dx) > 1.4 * Math.abs(y - a.y) && speed * way > (long ? .35 : .22) ? way : 0;
  }
}

/* ---------- удары ---------- */
// Смотрим на последние swipe пикселей пути. Прошёл их прямо и быстро: это удар, и ждать, пока палец поднимут, не нужно.
// Повернул, не отрываясь: это уже следующий удар. Вернулся туда, откуда начал: это просто возврат, он помечен back.
const SLOW = 280;    // дольше этого на один удар: палец просто ползёт
const PAUSE = 80;    // встал: следующий удар может быть и в ту же сторону
const RETURN = 400;  // но обратно в это время палец ещё только возвращается
export const HOLD = 140; // лежит на месте: блок
const FLAT = 52;     // до какого наклона движение считаем боковым. Вверх и вниз палец ходит ровно, а вбок по дуге, поэтому не 45
const DOUBT = 8;     // так близко к границе ждём ещё немного пути
const NEXT = 1.6;    // второй удар без отрыва требует больше пути: конец свайпа часто загибается крючком
const TURN = 42;     // и настоящего поворота: палец ходит по дуге, и длинный свайп сам понемногу меняет наклон

export class Strokes {
  on = false; held = false; x = 0; y = 0;
  #trail = []; #start = null; #still = null; #dir = -1; #hits = -1; #hitAt = -1e9; #angle = 0; #n = 0; #seen = 0; // dir: куда идёт сейчас, hits: куда был последний удар
  constructor(tune, say) { this.tune = tune; this.say = say; }

  down(x, y, t) {
    const p = { x, y, t };
    Object.assign(this, { on: true, held: false, x, y }); this.#trail = [p]; this.#start = this.#still = p; this.#dir = this.#hits = -1; this.#n = 0; this.#seen = t;
  }
  move(x, y, t) {
    if (!this.on) return;
    this.#stall(t);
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
    const p = { x, y, t };
    if (!this.#n) {
      const a = this.held ? this.#trail[0] : this.#start; // из блока бьют с того места, где палец лежал
      if (far(this.#start, p) < 14 && t - this.#start.t < this.tune.tap) this.say({ t: 'tap', x, y });
      else if (far(a, p) > 16 && t - a.t < 400) this.#hit(a, p); // короткий смах: до порога не дотянул, но намерение ясное
    }
    this.#release();
  }
  cancel() { this.on = false; this.#release(); }
  // Зовут каждый кадр: пока палец лежит неподвижно, браузер молчит
  tick(t) { if (this.on) this.#stall(t); if (this.on && !this.held && t - this.#still.t > HOLD) { this.held = true; this.#rest({ x: this.x, y: this.y, t }); this.say({ t: 'hold', on: true }); } }

  // Кадры идут всегда, даже когда палец стоит. Долго не было ни кадра, ни движения: это подвис телефон, а не остановился палец.
  // Такое время вычитаем, иначе один свайп посчитается за два.
  #stall(t) {
    const lost = t - this.#seen - 16; this.#seen = Math.max(this.#seen, t); if (lost < 35) return;
    for (const p of new Set([...this.#trail, this.#start, this.#still])) p.t += lost;
    this.#hitAt += lost;
  }
  #rest(p) { this.#trail = [p]; this.#dir = -1; if (p.t - this.#hitAt > RETURN) this.#hits = -1; }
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
    const back = this.#hits >= 0 && (dir - this.#hits + 4) % 4 === 2; this.#release(); this.#dir = dir; this.#still = p; this.#hitAt = p.t;
    if (!back) this.#hits = dir;
    this.#n++; this.say({ t: 'swipe', dir: DIRS[dir], back });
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
const SMALL = 44; // мельче: такую вслепую не разобрать
const step = (points, i) => i ? Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]) : 0;
const length = points => points.reduce((s, _, i) => s + step(points, i), 0);
function resample(list, n) {
  const size = length(list) / (n - 1), out = [list[0]];
  let [px, py] = list[0], left = size;
  for (let i = 1; i < list.length && out.length < n; i++) {
    const [x, y] = list[i]; let d = Math.hypot(x - px, y - py);
    while (d >= left && out.length < n) { const k = left / d; px += (x - px) * k; py += (y - py) * k; out.push([px, py]); d = Math.hypot(x - px, y - py); left = size; }
    left -= d; px = x; py = y;
  }
  while (out.length < n) out.push(list.at(-1));
  return out;
}
// Возвращает имя фигуры, '' если не похоже ни на одну, 'small' если слишком мелко, null если экран просто задели
export function shape(all) {
  const points = all.slice(0, 1); for (const q of all) if (Math.hypot(q[0] - points.at(-1)[0], q[1] - points.at(-1)[1]) >= 8) points.push(q); // палец полежал: дрожь на месте не рисунок
  const size = k => Math.max(...points.map(p => p[k])) - Math.min(...points.map(p => p[k])), long = length(points);
  if (points.length < 3 || Math.max(size(0), size(1)) < SMALL) return long > 24 ? 'small' : null;
  const p = resample(points, Math.max(5, Math.min(12, Math.round(long / 10) + 1))), turns = []; let left = 0, right = 0; // шаг не короче 10 px: на коротком дрожь пальца выглядит поворотом
  for (let i = 1; i < p.length - 1; i++) {
    const [ax, ay] = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]], [bx, by] = [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]], turn = Math.atan2(ax * by - ay * bx, ax * bx + ay * by) * 180 / Math.PI;
    turns.push(turn); if (Math.abs(turn) < 12) continue; if (turn > 0) right += turn; else left -= turn; // мелкая дрожь не поворот
  }
  const net = Math.abs(right - left), area = Math.abs(points.reduce((s, q, i) => { const o = points.at(i - 1); return s + o[0] * q[1] - o[1] * q[0]; }, 0)) / 2;
  if (left >= 70 && right >= 70 && net < 120) return 'bolt';
  if (net >= 200) return area > .03 * long * long ? 'square' : ''; // туда и обратно по одной линии: поворотов столько же, а внутри пусто
  if (net > 145) {
    // Три стороны квадрата поворачивают почти столько же, сколько острая галочка. Но у галочки угол один, и линия не выгибается наружу из треугольника.
    const way = Math.sign(right - left), corner = Math.max(...turns.map((v, i) => way * (v + (turns[i + 1] ?? 0))));
    const open = Math.hypot(p.at(-1)[0] - p[0][0], p.at(-1)[1] - p[0][1]) / long, bulge = area / long ** 2 - open / 4 * Math.sqrt(1 - Math.min(1, open) ** 2);
    if (bulge > 0 || net - corner > 50) return '';
  }
  return Math.max(left, right) >= 64 ? 'check' : '';
}
// Начал рисовать раньше, чем разрешили: late — сколько точек [x, y, время] пришло до разрешения, marks — из чего выбираем.
// Рисунок начинается там, где палец в последний раз стоял. Не вышло: пробуем только разрешённую часть, потом всю линию.
export function guess(path, late, marks) {
  let from = late;
  for (; from > 0; from--) {
    const [x, y, t] = path[from], near = path.findLastIndex((q, i) => i < from && (Math.hypot(q[0] - x, q[1] - y) > 10));
    if (t - path[near + 1][2] > 120 || t - path[from - 1][2] > 120) break;
  }
  return [path.slice(from), path.slice(late), path].map(shape).find(q => marks.includes(q)) ?? shape(path);
}
