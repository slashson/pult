// Что делают два больших пальца. Левый бежит, правый прыгает, других дел у них нет.
// Ни страницы, ни экрана здесь нет, только места, время и касания, поэтому всё проверяет tools/fingers.mjs.
// Размеры в px CSS: на телефоне 10 px это примерно 1,6 мм. Время в мс. x вправо, y вниз, как на экране.
export const TUNE = {
  dead: 11, off: 6,             // с какого пути от середины побежал и ближе какого встал. Палец, пока ложится, сам съезжает на 3–8
  full: 16,                     // отсюда бег полный, а первый же шаг уже в полсилы
  reach: 26, pull: 40,          // дальше середина едет за пальцем. И сама отползает от него на столько px в секунду: лежащий палец сползает к ней, и бег дрожал бы
  back: 10, quick: 100,         // палец за столько мс прошёл назад столько: разворот сразу, а не когда вернётся через середину
  cone: .8,                     // «назад» это не дальше 37° от точного «назад». Шире нельзя: кто привык к геймпаду, сворачивает вбок движением вниз вбок
  hook: .4,                     // после быстрого толчка палец отпружинивает: разворот не меньше такой доли толчка
  shaken: 2, shock: 220,        // правый палец стукнул, и телефон качнулся под левым: столько мс разворот вдвое труднее
  snap: 8,                      // почти прямо от зрителя это прямо, градусов в каждую сторону
};

/* ---------- левый палец ---------- */
// Стик встаёт там, куда лёг палец. Само касание не бежит: у края тронул бы экран и упал
export class Stick {
  x = 0; y = 0; cx = 0; cy = 0; // x, y: бег, длина до 1. cx, cy: где середина
  #trail = []; #going = false; #shaken = -1e9;
  down(x, y, t) { this.cx = x; this.cy = y; this.up(); this.#trail = [[x, y, t]]; }
  move(x, y, t) {
    const trail = this.#trail, was = trail.at(-1)[2]; trail.push([x, y, t]); while (trail.length > 2 && trail[1][2] < t - 300) trail.shift();
    if (this.#going) this.#turn(x, y, t);
    let dx = x - this.cx, dy = y - this.cy, r = Math.hypot(dx, dy), to = r;
    if (this.#going && r > TUNE.off) to = Math.max(r, Math.min(TUNE.reach, r + TUNE.pull * Math.min(50, t - was) / 1000)); if (to > TUNE.reach) to = TUNE.reach;
    if (to !== r) { dx *= to / r; dy *= to / r; r = to; this.cx = x - dx; this.cy = y - dy; }
    this.#going = r > (this.#going ? TUNE.off : TUNE.dead);
    const v = this.#going ? Math.min(1, Math.max(.5, .5 + .5 * (r - TUNE.dead) / (TUNE.full - TUNE.dead))) : 0; this.x = v && dx / r * v; this.y = v && dy / r * v;
  }
  // Палец пошёл назад: середина прыгает за него, и бег уже в новую сторону
  #turn(x, y, t) {
    const v = Math.hypot(this.x, this.y), trail = this.#trail; if (!v) return; const ux = this.x / v, uy = this.y / v, on = q => q[0] * ux + q[1] * uy;
    let best = -Infinity, at = 0; trail.forEach((q, i) => { if (q[2] >= t - TUNE.quick && on(q) >= best) { best = on(q); at = i; } });
    const [tx, ty, tt] = trail[at], dx = x - tx, dy = y - ty, way = Math.hypot(dx, dy); if (way < TUNE.back * (t - this.#shaken < TUNE.shock ? TUNE.shaken : 1) || dx * ux + dy * uy > -TUNE.cone * way) return;
    let low = best; for (let i = 0; i < at; i++) low = Math.min(low, on(trail[i])); if (way < TUNE.hook * (best - low)) return; // после быстрого толчка палец отпружинивает
    this.cx = x - dx / way * TUNE.reach; this.cy = y - dy / way * TUNE.reach; this.#trail = [[tx, ty, tt], [x, y, t]];
  }
  shake(t) { this.#shaken = t; }
  up() { this.x = this.y = 0; this.#going = false; }
}

/* ---------- обе руки ---------- */
// Чей палец, решает место, куда он лёг: заехал на чужую половину, остаётся тем же
export class Hands {
  w = 800; n = 0; stick = new Stick(); fingers = new Map(); walker = null; // n: сколько прыжков. walker: какой палец ведёт
  // again: палец лежал и раньше, просто о нём забыли. Он не прыгает
  down(id, x, y, t, again = false) {
    const lead = this.fingers.get(this.walker), left = x < this.w / 2 && !(lead && x > this.w * .42 && x - lead.x > 80); // левый уже лежит, а этот лёг чуть левее середины: всё равно правый
    const f = { side: left ? 'left' : 'right', x, y, from: [x, y] }; this.fingers.set(id, f);
    if (!left) { if (!again) this.n++; this.stick.shake(t); } else if (!lead) this.#lead(id, t);
    return f;
  }
  move(id, x, y, t) {
    const f = this.fingers.get(id); if (!f || f.x === x && f.y === y) return; f.x = x; f.y = y;
    if (id === this.walker) this.stick.move(x, y, t); if (f.side === 'right' || id === this.walker) return;
    // Лишний палец слева просто лежит, это ладонь. Но если двигается он, а ведущий замер, ладонь тот
    const lead = this.fingers.get(this.walker); if (Math.hypot(x - f.from[0], y - f.from[1]) < 14 || Math.hypot(lead.x - lead.from[0], lead.y - lead.from[1]) > 10) return;
    [f.x, f.y] = f.from; this.#lead(id, t); [f.x, f.y] = [x, y]; this.stick.move(x, y, t);
  }
  up(id, t) {
    const f = this.fingers.get(id); if (!f) return; this.fingers.delete(id); if (id !== this.walker) return;
    this.walker = null; this.stick.up(); for (const [next, q] of this.fingers) if (q.side === 'left') { q.from = [q.x, q.y]; this.#lead(next, t); break; }
  }
  #lead(id, t) { const f = this.fingers.get(id); this.walker = id; this.stick.down(f.x, f.y, t); }
  over(side) { for (const f of this.fingers.values()) if (f.side === side) return true; return false; }
  // Бег для телевизора: [вправо, от зрителя]. Почти прямо это прямо
  get v() {
    const { x, y } = this.stick, v = Math.hypot(x, y); if (!v) return [0, 0]; let a = Math.atan2(x, -y) * 180 / Math.PI; const q = Math.abs(a), { snap } = TUNE;
    if (q < 2 * snap) a = Math.sign(a) * Math.max(0, q - snap) * 2; a *= Math.PI / 180; return [Math.sin(a) * v, Math.cos(a) * v].map(k => Math.trunc(k * 100 + Math.sign(k) * .001) / 100 || 0);
  }
}
