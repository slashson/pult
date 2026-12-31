// Смерть и возрождение: только правила и время. Как это выглядит, решает soul.js, звуки в noise.js.
// Дед ступил на опасный пол (level.deadly) и рассыпался. Каждое касание телефона собирает его дальше, а перестал тапать, и собранное сыплется обратно. Встаёт он рядом, на безопасном месте.
// Время считаем от начала звука: у смерти своё, у возрождения своё.
import { brim, placeOf, schooled } from './places.js';
import { over } from './povorot.js';
export const FATE = {
  abyss: -12, // ниже этого пола уже нигде нет
  touch: .32, // от середины деда до края зоны: носок уже на ней, и дед погиб сразу, а не когда зашёл весь
  skip: .08,  // первые сотые звука смерти это тишина перед ударом: начинаем прямо с удара, и картинка тоже
  taps: 6,    // сколько раз коснуться
  wait: .5,   // столько можно не касаться, потом собранное сыплется
  slide: 4,   // и сколько касаний теряется в секунду: держать надо примерно два касания в секунду
  gone: 1.7,  // раньше этого не встать: привидение ещё летит
  back: .1,   // дед появляется на этой секунде звука возрождения
  calm: .35,  // лишние касания сразу после возрождения это ещё не прыжок
  gap: 1.3,   // так далеко от края зоны он встаёт. И от края стола тоже
  floor: .25, // упал со стола: столько лежит на полу
  drop: 2.5,  // и падает обратно на стол с такой высоты
};
const { min, max, hypot, abs } = Math, soft = k => k * k * (3 - 2 * k);

// Насколько собран: taps дробное, 0..FATE.taps, since: секунд с последнего касания, count: сколько было касаний. Телефон считает у себя по этим же правилам, чтобы не ждать телевизора
export const whole = d => d.taps >= FATE.taps; // собрал всё: больше не сыплется
export function poke(d) { if (whole(d)) return false; d.taps = d.taps + 1.5 > FATE.taps ? FATE.taps : d.taps + 1; d.since = 0; d.count++; return true; } // чуть не хватило: прощаем
export function slip(d, dt) { d.since += dt; const late = min(dt, d.since - FATE.wait); if (whole(d) || !d.taps || late <= 0) return false; const was = Math.ceil(d.taps); d.taps = max(0, d.taps - FATE.slide * late); return Math.ceil(d.taps) < was; } // true: потерял ещё одно касание
export const falls = d => d && d.rise < 0 && !whole(d) && d.taps > 0 && d.since > FATE.wait ? 1 : 0; // прямо сейчас сыплется

// Сколько от точки до ближайшей опасной зоны: 0 внутри
export const peril = (level, x, z) => (level.deadly ?? []).reduce((best, q) => min(best, hypot(max(q.x0 - x, 0, x - q.x1), max(q.z0 - z, 0, z - q.z1))), Infinity);

// Над головой низко: здесь дед встал бы в потолок
const tight = (level, o) => level.solids.some(s => s.y1 > o.y + .05 && s.y0 < o.y + 1 && over(s, o.x, o.z, .45));
// Раз в шаг, после движения
export function fate(level, o, dt) {
  const d = o.dead; if (d) { lie(o, d, dt); return; }
  if (o.y < FATE.abyss) { home(level, o); return; } // провалился мимо всего: пустоты в игре нет, сразу назад, где стоял
  o.calm = max(0, (o.calm ?? 0) - dt); const here = placeOf(level, o), bot = here.robot?.on ? here.robot : null, down = !!bot && (!!o.held && !o.held.by || bot.left(o) > 0); if (o.held?.gone) { o.held = null; die(level, o); return; } // пол, где ездит робот-пылесос (pylesos.js): засосал. gone может поставить и своя механика карты (mehaniki.js)
  o.falls = down || (here.top != null ? o.y < here.top - 1.2 : schooled(here, o.safe?.[0]) && o.y < here.school.y - 1.2); o.fell = o.falls && o.ground && !down ? (o.fell ?? 0) + dt : 0; if (o.fell > FATE.floor) { home(level, o); return; }
  if (!o.ground || o.on || o.falls) return; // в прыжке и на ящике зона не страшна
  const far = peril(level, o.x, o.z), was = o.safe ??= []; if (o.y < .25 && far <= FATE.touch) { die(level, o); return; }
  if (far > FATE.gap && brim(here, o) > FATE.gap && !(bot && (o.y <= bot.floor || !firm(level, here, o))) && !(o.low && tight(level, o)) && !(was[0] && hypot(was[0].x - o.x, was[0].z - o.z) < .5 && was[0].y === o.y)) { was.unshift({ x: o.x, y: o.y, z: o.z }); was.length = min(was.length, 8); }
}
// Где пол смертельный, встаёт только на вещь, и не на самом краю. blind: сюда не возвращать, оттуда по вещам не выйти
const firm = (level, here, o) => !here.blind?.some(q => o.x > q.x0 && o.x < q.x1 && o.z > q.z0 && o.z < q.z1 && o.y > q.y0 && o.y < q.y1) && [[-.5, -.5], [-.5, .5], [.5, -.5], [.5, .5]].every(([x, z]) => level.solids.some(s => abs(s.y1 - o.y) < .37 && over(s, o.x + x, o.z + z)));
// Место занято: туда подвинули вещь, или там теперь стена (ёлка разогнулась, кубик поставили). Берём прошлое
export const taken = (level, p) => level.solids.some(s => s.y1 > p.y + .1 && s.y0 < p.y + .85 && over(s, p.x, p.z, .38)) || (level.things?.list ?? []).some(t => !t.fly && abs(t.p.y - p.y - .5) < t.reach + .4 && hypot(t.p.x - p.x, t.p.z - p.z) < t.reach * .8 + .4);
const begin = (level, o) => { const [x, y, z] = placeOf(level, o).start[o.kind]; return { x, y, z }; };
// Упал со стола: снова падает на него, туда, где недавно стоял. Тапать не нужно
function home(level, o) {
  const to = o.safe?.find(p => !taken(level, p)) ?? o.safe?.[0] ?? begin(level, o), roof = level.solids.reduce((best, s) => s.y0 > to.y + .5 && s.y0 < best && over(s, to.x, to.z, .45) ? s.y0 : best, Infinity);
  Object.assign(o, to, { y: max(to.y, min(to.y + FATE.drop, roof - 1)), vx: 0, vy: 0, vz: 0, dx: null, dz: null, ground: false, coyote: 0, jumpT: 0, air: false, low: false, slam: false, load: 0, on: null, grip: null, falls: false, fell: 0 }); o.asked.length = 0; o.news.push('table');
}
function die(level, o) {
  const from = { x: o.x, y: o.y, z: o.z }, to = o.safe?.find(p => !taken(level, p)) ?? o.safe?.[0] ?? begin(level, o);
  o.dead = { t: FATE.skip, taps: 0, since: 0, count: 0, rise: -1, from, to, eye: { ...o, ...from, vx: 0, vy: 0, vz: 0, low: false, ground: true } }; o.asked.length = 0; o.news.push('die');
  Object.assign(o, to, { vx: 0, vy: 0, vz: 0, dx: null, dz: null, ground: true, coyote: 0, jumpT: 0, air: false, low: false, slam: false, hit: 0, bump: 0, push: 0, load: 0, ix: 0, iz: 0, on: null, grip: null, falls: false, fell: 0 }); // сам он уже там, где встанет, но его пока не видно
}
function lie(o, d, dt) {
  d.t += dt; if (slip(d, dt)) o.news.push('loss'); for (const e of o.asked.splice(0)) if (e !== 'down' && d.rise < 0 && poke(d)) o.news.push('tap');
  if (d.rise >= 0) d.rise += dt; else if (whole(d) && d.t >= FATE.gone) { d.rise = 0; o.news.push('rise'); }
  const k = soft(min(1, max(0, (d.t - .9) / .9))); for (const a of ['x', 'y', 'z']) d.eye[a] = d.from[a] + (d.to[a] - d.from[a]) * k; // камера сначала смотрит на привидение, потом едет туда, где он встанет
  if (d.rise >= FATE.back) { o.dead = null; o.calm = FATE.calm; o.news.push('back'); }
}
// Кого видит камера: пока деда нет, она смотрит на это место
export const seen = o => o.dead?.eye ?? o;
