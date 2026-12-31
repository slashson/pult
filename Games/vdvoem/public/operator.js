// Оператор: как камера подстраивается сама. Палец главнее: пока он крутит и чуть после, оператор молчит.
import { free } from './eye.js';
import { take } from './zapas.js';
const { min, max, abs, sin, cos, hypot, sign, atan2, exp, PI, ceil } = Math, wrap = a => a - Math.round(a / 6.283185) * 6.283185, clamp = (v, a, b) => max(a, min(b, v)), soft = k => (k = clamp(k, 0, 1), k * k * (3 - 2 * k));
// pause: столько секунд после пальца молчит. calm: как быстро ведёт без дороги, рад/с на полном бегу, most: быстрее этого никогда. rest: на дороге трогается, только когда разошлась с ней на первое число, рад, и доводит до второго: по мелочам не ёрзает. retreat: на столько клеток он должен уйти назад, чтобы она поняла, что он идёт обратно. late: отстала от дороги сильно (палец отвернул, а дорога ушла вбок): догоняет до 2,5 раза быстрее, от .6 рад и дальше. mouth: за сколько клеток до лаза встаёт вдоль него, как быстро, рад/с, как жёстко, насколько прямо он туда бежит и насколько быстрее, если смотрит ему в лицо: не успеет, и картинка перевернётся за кадр. hall: перед проходом в полный рост поворачивает не быстрее этого, а лицом к нему заезжает туда спиной вперёд
// berth: в тесноте на дороге стоит не дальше, чем там есть места, но сама ближе первого числа не подходит, второе: как быстро меняет расстояние
// ride: едет верхом (пылесос) прямо на камеру: терпит столько секунд, а потом заходит за спину с такой скоростью, рад/с. Пешком не заходит вовсе: там это рывок на пустом месте, а здесь он вслепую пролетает полкомнаты
export const HELP = { ride: [.4, 1.8, .3], pause: .8, ramp: 1, aside: [.4, .7, 1.4], gentle: [1.6, .5], will: [.35, .2, .012], calm: .45, most: 1.9, eager: 1.7, rest: [.2, .03], stiff: 3, wide: [5, 8], retreat: 6, late: [1.5, .6, .8], mouth: [5, 3, 5, .8, 4], hall: 1.6, air: .7, back: [1.75, 2.2], smooth: 8, lean: .55, keep: 14, mine: [.2, 2.6, 1.6], berth: [5.5, 1.5], step: PI / 12, soon: [0, .4, .85], weigh: [.3, .4, .3], arm: 7.5, front: 9, every: .05, sharp: .1, w: { arm: 1.1, front: .5, turn: 1.5, stay: .12 }, snug: [6.5, 4], fov: 12, up: .07, ahead: .06, over: [2.6, 1.5, .28], steep: .35 };
export const PLAN = { ds: .75, n: 90, see: 6, tilt: .42, fast: .6, lead: 2.5, free: [.5, 1.3], wide: 8, w: { arm: 3, front: .35, turn: 1.2, see: .35, tight: 5, lazy: 16, spin: 60, start: 3 } }; // fast: быстрее этого по дороге не ведёт, рад/с на полном бегу. lead: на сколько клеток вперёд смотрит. free: бежит настолько вбок от взгляда, и это ещё удобно, а настолько уже нет. lazy: сколько стоит повернуть вообще, spin: сколько стоит крутить быстро. Больше lazy: камера реже поворачивает и сильнее срезает углы
export const ROUND = { fast: 1.9, lead: 4, free: [.6, 1.9], wide: 5, w: { arm: 4, tight: 4, lazy: 4, spin: 8 } }; // дорога вьётся вокруг башни (points.round = true): камера идёт вокруг неё вместе с дедом, иначе башня его закрывает. Столу эти числа не годятся: там она от них крутилась бы слишком сильно
// Дорога уровня: ломаная, по которой идут. at(s) точка, find(x, z) ближайшее место, yaw(s, way) откуда там лучше смотреть
export function makeRoad(points, solids = [], rails = [], first = null, plan = points.round ? { ...PLAN, ...ROUND, w: { ...PLAN.w, ...ROUND.w } } : PLAN, name = null) { // first: куда камера смотрит в начале уровня. name: дорога уровня из level.js, её считаем один раз и кладём в запас (zapas.js), пока не поменялся код уровней
  const sum = [0]; for (let i = 1; i < points.length; i++) sum.push(sum[i - 1] + hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])); const len = sum.at(-1);
  const at = s => { s = clamp(s, 0, len); let i = 1; while (i < points.length - 1 && sum[i] < s) i++; const a = points[i - 1], b = points[i], k = (s - sum[i - 1]) / (sum[i] - sum[i - 1] || 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; };
  const find = (x, z, near = null, y = null) => { let best = null; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], d = sum[i] - sum[i - 1] || 1, tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d, k = clamp((x - a[0]) * tx + (z - a[1]) * tz, 0, d), off = hypot(x - a[0] - tx * k, z - a[1] - tz * k), s = sum[i - 1] + k, dy = y === null ? 0 : abs(y - a[2] - (b[2] - a[2]) * k / d), c = off + (near === null ? 0 : min(4, abs(s - near) * .15)) + max(0, dy - 5.5); if (!best || c < best.c) best = { s, off, c, dy }; } return best; }; // дорога вокруг башни проходит сама над собой: ближняя та, что на его высоте
  const road = { at, find, len, fast: plan.fast, lead: plan.lead, round: !!points.round, y0: min(...points.map(p => p[2])), y1: max(...points.map(p => p[2])) }, best = {};
  road.dir = (s, way) => { const a = at(s + way * 1.5), b = at(s - way * 1.5); return atan2(a[0] - b[0], a[1] - b[1]); };
  for (const way of [1, -1]) { const count = () => { const list = track(road, way, solids, rails, way > 0 ? first : null, plan); return { list: [...list], room: list.room ?? null }; }, { list, room } = name ? take(`дорога ${name} ${way}`, 'level.js', count) : count(); best[way] = [...list]; if (room) best[way].room = room; } // сразу, а не на первом шаге деда: иначе в игре был бы рывок
  const read = (list, s) => { const q = clamp(s / plan.ds, 0, list.length - 1.001), i = q | 0; return list[i] + (list[i + 1] - list[i]) * (q - i); }; road.yaw = (s, way) => read(best[way], s); road.room = (s, way) => best[way].room ? read(best[way].room, s) : FAR; return road;
}
const SIDE = 1.2, FAR = 11, GATE = 4.5; // за столько клеток до лаза дорожка камеры уже смотрит вдоль него
// Лучшая дорожка камеры вдоль всей дороги сразу: откуда видно, куда идти, и не упираешься в стену, а поворачивать приходится как можно меньше и медленно. Считаем один раз. За угол она начинает смотреть заранее
function track(road, way, solids, rails, first, plan) {
  const { ds, n, see, tilt, free: [ok, worst], wide, w: W } = plan, da = PI * 2 / n, m = ceil(road.len / ds) + 1, up = sin(tilt), out = cos(tilt), cost = [], back = [];
  const tube = Array.from({ length: m }, (_, i) => { const [x, z, y] = road.at(i * ds); return rails.some(r => y > r.y - .5 && y < r.y + r.high && (p => p.s > -1 && p.s < r.len + 1 && p.off < r.half)(r.find(x, z))) ? road.dir(i * ds, way) : null; }), mouth = i => { for (let d = 1; d * ds <= GATE; d++) { const a = tube[i + way * d]; if (a != null) return [a, 1 - d * ds / (GATE + 1)]; } return null; };
  for (let i = 0; i < m; i++) { // lanes: никто не бежит ровно по середине, поэтому место для камеры меряем и по краям дорожки (SIDE)
    const s = i * ds, [x, z, y] = road.at(s), q = road.at(s + way * see), b = road.at(s - way), to = atan2(q[0] - b[0], q[1] - b[1]), near = solids.filter(v => v.x0 < x + 14 && v.x1 > x - 14 && v.z0 < z + 14 && v.z1 > z - 14 && v.y1 > y), row = [], dir = road.dir(s, way), lanes = [-SIDE, SIDE].map(k => [x + cos(dir) * k, z - sin(dir) * k]).filter(([a, b]) => !near.some(v => a > v.x0 - .3 && a < v.x1 + .3 && b > v.z0 - .3 && b < v.z1 + .3 && v.y0 < y + 1)), close = t => W.arm * (1 - min(1, t / 7.5)) ** 1.5 + W.tight * max(0, 1 - t / 3);
    back.push(a => min(...[[x, z], ...lanes].map(([x, z]) => free(near, x, y + .8, z, -sin(a) * out, up, -cos(a) * out, FAR))));
    const inside = tube[i], gate = inside === null && mouth(i); // в лазе камера едет сзади сама, а перед входом заранее смотрит вдоль него
    for (let k = 0; k < n; k += 2) { const a = k * da; if (inside !== null) { row[k] = (1 - cos(a - inside)) * 99; continue; }
      const arm = free(near, x, y + .8, z, -sin(a) * out, up, -cos(a) * out, 11), l = max(.5, arm - .3), e = [x - sin(a) * out * l, y + .8 + up * l, z - cos(a) * out * l], v = [q[0] - e[0], q[2] + .7 - e[1], q[1] - e[2]], d = hypot(...v);
      const seen = abs(wrap(atan2(v[0], v[2]) - a)) < .5 && free(near, ...e, v[0] / d, v[1] / d, v[2] / d, d) > d - .6; row[k] = lanes.reduce((c, [x, z]) => c + close(free(near, x, y + .8, z, -sin(a) * out, up, -cos(a) * out, 11)), close(arm)) / (lanes.length + 1) + W.front * (1 - free(near, x, y + .9, z, sin(a), 0, cos(a), 9) / 9) + W.turn * soft((abs(wrap(a - to)) - ok) / (worst - ok)) + (seen ? 0 : W.see) + (gate ? (1 - cos(a - gate[0])) * 12 * gate[1] : 0); }
    for (let k = 1; k < n; k += 2) row[k] = (row[k - 1] + row[(k + 1) % n]) / 2; cost.push(row); // лучи через один угол: ответ тот же, а считать вдвое меньше
  }
  if (way < 0) cost.reverse(); const from = []; let sum = cost[0].map((c, k) => c + (first === null ? 0 : W.start * abs(wrap(k * da - first)))); const pay = [1, 2].map(d => W.lazy * d * da + W.spin * (d * da) ** 2);
  for (let i = 1; i < m; i++) { const r = [], f = []; for (let k = 0; k < n; k++) { let least = sum[k], j = k; for (const d of [1, 2]) for (const q of [(k + n - d) % n, (k + d) % n]) if (sum[q] + pay[d - 1] < least) { least = sum[q] + pay[d - 1]; j = q; } r.push(least + cost[i][k]); f.push(j); } sum = r; from.push(f); }
  let k = sum.indexOf(min(...sum)); const path = [k]; for (let i = m - 2; i >= 0; i--) path.unshift(k = from[i][k]); let yaw = path[0] * da; const list = path.map(k => yaw += wrap(k * da - yaw)); // без скачков через полный круг
  const smooth = list.map((_, i) => { let s = 0, c = 0; for (let d = -wide; d <= wide; d++) { const g = exp(-d * d * 3 / wide / wide); s += list[clamp(i + d, 0, m - 1)] * g; c += g; } return s / c; }); if (way < 0) smooth.reverse(); if (road.round) return smooth;
  // room: сколько места у камеры за спиной на этом куске дороги и рядом. Дальше она и не отъезжает (eye.js, #berth): иначе между вещами качалась бы ближе и дальше каждые три секунды. У лазов не вмешиваемся
  const own = smooth.map((a, i) => tube[i] === null ? back[i](a) : FAR), low = own.map((_, i) => min(...own.slice(max(0, i - 3), i + 4))), door = i => { let d = 9; for (let j = max(0, i - 11); j < min(m, i + 12); j++) if (tube[j] !== null) d = min(d, abs(i - j) * ds); return soft((d - 5) / 3); };
  smooth.room = low.map((_, i) => { let s = 0, c = 0; for (let d = -4; d <= 4; d++) { const g = exp(-d * d / 8); s += low[clamp(i + d, 0, m - 1)] * g; c += g; } return FAR + (s / c - FAR) * door(i); }); return smooth;
}

export class Operator {
  room = FAR; spin = 0; lean = 0; will = 1; level = 2; aim = null; to = null; need = 0; #road = null; #s = null; #way = 1; #far = 0; #going = false; #led = false; #floor = 0; #quiet = 9; #lifted = true; #look = 9; #run = null; #mine = 0; #his = 0; #argued = false; #aside = 0; #left = 0; #face = 0;
  // room: сколько места за спиной впереди по дороге, если он смотрит примерно вдоль неё. lean: на сколько смотрит в сторону от дороги, потому что так повернул человек. aside: отвернул далеко, значит, хочет там что-то рассмотреть: ждём дольше. left: куда вела дорога, когда он поднял палец: свернула, и ждать уже незачем. will: насколько он помощи доверяет, level: 2 сама, 1 чуть помогает, 0 только палец. mine и his: сколько недавно повернул оператор и сколько после этого палец
  constructor(map) { this.map = map; }
  get swings() { return this.#face > HELP.ride[0]; } // заходит за спину тому, кто едет верхом на камеру
  get led() { return this.#led; } // ведёт его по дороге уровня: тогда и всё остальное в eye.js двигается спокойнее
  reset() { this.room = FAR; this.spin = this.lean = this.need = 0; this.#led = this.#going = false; this.#s = this.#road = this.to = this.#run = null; this.#quiet = 9; this.#mine = this.#his = this.#face = 0; }
  // Палец повёл камеру на yaw или просто лежит на ней (0): оператор замолкает
  touch(yaw = 0) {
    if (this.#lifted) { this.#his = 0; this.#argued = false; } this.#quiet = 0; this.spin = 0; this.#lifted = false; this.#his += yaw;
    if (!this.#argued && abs(this.#mine) > .25 && abs(this.#his) > .3 && sign(this.#his) !== sign(this.#mine)) { this.#argued = true; this.will = max(HELP.will[0], this.will - HELP.will[1]); } // вернул то, что только что повернула камера: ей пора быть скромнее
  }
  // Дорога рядом: { r, s, off } или null. #far: докуда он по ней дошёл. Отбежал назад за разбегом или обходит вещь: камера за ним туда-сюда не крутится. Ушёл назад совсем: дорога идёт в другую сторону. Дорога вокруг башни начинается с первой площадки: кто бежит или прыгает мимо по земле (#floor: на чём стоял в последний раз), того она не касается
  #along(o, run) {
    const H = HELP, roads = this.map.roads ?? []; let best = null; for (const r of roads) { if (o.y > r.y1 + 6 || (r.round ? this.#floor < r.y0 + .7 : o.y < r.y0 - 3)) continue; const q = r.find(o.x, o.z, this.#road === r ? this.#s : null, o.y); if (q.off < H.wide[1] && (!best || q.c < best.c)) best = { r, ...q }; }
    if (!best) { this.#road = null; return null; } if (this.#road !== best.r) { this.#road = best.r; this.#way = cos(wrap(run - best.r.dir(best.s, 1))) > -.5 ? 1 : -1; this.#far = best.s; } this.#s = best.s;
    const gone = (best.s - this.#far) * this.#way; if (gone > 0) this.#far = best.s; else if (gone < -H.retreat) { this.#way *= -1; this.#far = best.s; } return best;
  }
  // Лезет в лаз: куда он идёт. Повернуть надо до входа: внутри камера всё равно встаёт сзади, и картинка перевернулась бы за кадр
  #mouth(o, speed) {
    for (const r of this.map.rails ?? []) { if (o.y < r.y - .1 || o.y > r.y + r.high) continue; const q = r.find(o.x, o.z), way = q.s < .2 ? 1 : q.s > r.len - .2 ? -1 : 0, away = way > 0 ? -q.s : q.s - r.len; if (!way || away > HELP.mouth[0] || q.off > r.half + away * .5) continue; const p = r.at(way > 0 ? .5 : r.len - .5); if ((o.vx * p.tx + o.vz * p.tz) * way > speed * HELP.mouth[3]) return { to: atan2(p.tx * way, p.tz * way), tall: !!r.holds }; } return null;
  }
  // Раз в кадр. ray(x, y, z, поворот, вперёд ли, сколько) → сколько свободно. Отдаёт, на сколько повернуть камеру
  step(o, yaw, dt, still, ray) {
    const H = HELP, speed = hypot(o.vx, o.vz), shy = 1 - this.will + (this.level > 1 ? 0 : 1); this.#quiet += dt; if (o.ground) this.#floor = o.y; if (!dt) return 0; let want = 0; this.#mine *= exp(-dt / 1.2);
    if (!still && speed > 1.2) {
      const now = atan2(o.vx, o.vz); this.#run = this.#run === null ? now : this.#run + wrap(now - this.#run) * (1 - exp(-dt * 9)); const run = this.#run, p = this.#along(o, run); let aim = run, trust = 0;
      if (p) { trust = soft((H.wide[1] - p.off) / (H.wide[1] - H.wide[0])) * soft((9 - p.dy) / 3); aim = run + wrap(p.r.yaw(this.#far + this.#way * p.r.lead * min(1, speed / 7), this.#way) - run) * trust; }
      this.#led = trust > .5; this.room = p ? FAR + (p.r.room(p.s, this.#way) - FAR) * trust * soft((1.3 - abs(wrap(aim - yaw))) / .6) : FAR; this.aim = aim; if (!this.#lifted && this.#quiet > .12) { this.#lifted = true; if (abs(this.#his) > .06) { const off = wrap(yaw - aim); this.lean = clamp(off, -H.lean, H.lean); this.#left = aim; this.#aside = soft((abs(off) - H.aside[0]) / H.aside[1]) * H.aside[2] * (1 - min(1, this.need * 2)); } } this.lean *= exp(-dt * speed / 7 / H.keep); this.will = min(1, this.will + dt * H.will[2]);
      if ((this.#look += dt) > H.every || this.to === null) { this.#look = 0; if (trust > .5) { this.to = wrap(aim + this.lean); this.need = 0; } else this.#plan(o, yaw, wrap(aim + this.lean), speed, ray); }
      const blind = abs(wrap(aim - yaw)); this.#face = (o.on ?? o.carry)?.thing?.ride && (blind > H.back[0] || this.#face > H.ride[0] && blind > .5) ? this.#face + dt : 0; const swing = soft((this.#face - H.ride[0]) / H.ride[2]);
      let e = wrap(this.to - yaw); if (swing && abs(e) > 2.2 && e * this.spin < 0 && abs(this.spin) > .2) e += sign(this.spin) * PI * 2; // почти точно сзади: с какой стороны начала заходить, с той и доходит
      const far = max(swing, 1 - soft((blind - H.back[0]) / (H.back[1] - H.back[0]))), lim = swing ? max(H.ride[1] * swing, H.calm * speed / 7) : trust > .5 ? p.r.fast * speed / 7 * (1 + H.late[0] * soft((abs(e) - H.late[1]) / H.late[2])) : min(H.most, H.calm * speed / 7 + this.need * H.eager);
      if (trust <= .5 || p.r.round || abs(e) > H.rest[0]) this.#going = true; else if (abs(e) < H.rest[1]) this.#going = false;
      want = !this.level || !this.#going ? 0 : clamp(e * H.stiff, -lim, lim) * far * soft((this.#quiet - (H.pause + this.#aside + shy * H.gentle[0]) * (1 - .7 * soft((abs(wrap(aim - this.#left)) - .4) / .5))) / H.ramp) * (o.ground ? 1 : H.air * trust) * (1 - min(.75, shy * H.gentle[1] * (1 - min(1, this.need * 2))));
      const m = this.#quiet > .25 ? this.#mouth(o, speed) : null; if (m) { let e = wrap(m.to - yaw); if (m.tall && abs(e) > 1.9) e = wrap(e + PI); const top = m.tall ? H.hall : H.mouth[1] + H.mouth[4] * soft(abs(e) - 1); if (abs(e) > abs(want) / H.stiff) want = clamp(e * H.mouth[2], -top, top); }
    } else this.#run = null;
    this.spin += (want - this.spin) * (1 - exp(-dt * H.smooth)); if (abs(this.spin) < 1e-4) this.spin = 0; this.#mine += this.spin * dt; return this.spin * dt;
  }
  // Дороги нет. Откуда лучше видно: сейчас и там, где дед будет через миг. Смотрим по кругу, но недалеко от того, куда он бежит
  #plan(o, yaw, aim, speed, ray) {
    const H = HELP, W = H.w, spots = H.soon.map(t => { const d = speed * t; if (!t) return [o.x, o.y, o.z]; const l = max(0, min(d, ray(o.x, o.y, o.z, atan2(o.vx, o.vz), true, d + .5) - .5)); return [o.x + o.vx / speed * l, o.y, o.z + o.vz / speed * l]; });
    const cost = a => { let c = W.turn * (1 - cos(a - aim)) / 2 + W.stay * (1 - cos(a - yaw)) / 2; spots.forEach(([x, y, z], i) => { c += H.weigh[i] * (W.arm * (1 - min(1, ray(x, y, z, a, false, H.arm) / H.arm)) ** 1.5 + W.front * (1 - min(1, ray(x, y, z, a, true, H.front) / H.front))); }); return c; };
    const list = []; for (let i = -7; i <= 7; i++) { const a = aim + i * H.step; list.push([a, cost(a)]); } const least = min(...list.map(q => q[1])); let s = 0, c = 0; for (const [a, v] of list) { const k = exp(-(v - least) / H.sharp); s += sin(a) * k; c += cos(a) * k; }
    this.to = atan2(s, c); this.need = max(0, cost(yaw) - least);
    // Угол выбрал человек: держим его, пока камере там есть где стоять, даже если рядом чуть просторнее
    const own = min(1, abs(this.lean) / H.mine[0]) * soft((min(...spots.slice(0, 2).map(([x, y, z]) => ray(x, y, z, aim, false, H.arm))) - H.mine[1]) / H.mine[2]); if (own) { this.to += wrap(aim - this.to) * own; this.need *= 1 - own; }
  }
}
