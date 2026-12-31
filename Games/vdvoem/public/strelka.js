// «Золотой час»: цель для двоих. Будильник застрял на 10:09. Седой впивается зубом в минутную стрелку и повисает на ней, бородатый чихает в него, как раскачивают качели, и тот крутит солнышко.
// Время летит вместе со стрелкой: закат, синий вечер, ночь. Качнулся назад: и солнце пошло назад. Дважды через верх, и на часах полночь: обоих подбрасывает на колокола, под ними звон глохнет, а за окном салют. Потом белый свет, итог, и снова 10:09, оба в начале.
// Один так не может: пальцем он раскачается не выше трети. Отпустил на лету: улетит, а стрелка останется, где была, и время вместе с ней.
// Как устроено. Считаем в плоскости циферблата: u вправо, v вверх от оси, w к играющим. Стрелка это рычаг с весом, дед это точка на короткой нитке у её конца, считаем их вместе (swing). Поэтому у верха он честно зависает, а нитка то провисает, то дёргает.
// mode: day играют, ring полночь, card итог, back свет гаснет. С ring до card обоих держат часы (o.held)
// time: договор с картой, рисует она. at { x, y, z, a } ось стрелок, min угол минутной по часовой от двенадцати, без сброса на круге, k 0..1 сколько времени прошло, ring 0..1 будильник звенит, fire [{ x, y, t, hue, r }] залпы за окном (клетки от середины карты, секунд назад, оттенок, размер), jolt 0..1 толчок стола
// Здесь только правила. Тело деда на стрелке, белый свет и итог рисует strelka-vid.js, звучит strelka-zvuk.js, проверяет tools/strelka.mjs
import { free } from './eye.js';
import { makeHero } from './sim.js';
import { placeOf } from './places.js';
import { makeZvuk } from './strelka-zvuk.js';

const { min, max, abs, hypot, sin, cos, atan2, exp, round, floor, sign, sqrt, random, PI } = Math, TAU = 2 * PI, FIST = .85; // FIST: от ступней до кулаков на нитке, как у зуба
const clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (dt, k) => 1 - exp(-dt * k), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); }, wrap = a => a - round(a / TAU) * TAU;
export const STRELKA = { // клетки, секунды, радианы
  rest: .942, end: 4 * PI,   // 10:09 и полночь. Часовая стрелка идёт следом сама
  r: 2.05, out: 1.22, low: 1.2, // куда впивается зуб: сколько от оси и сколько перед ней, и насколько выше ног это бывает (обычному крюку нужно две клетки)
  rope: .62, plane: 1.78,    // длина нитки вдоль циферблата, и как далеко от оси он висит
  g: 22, hand: .2,           // тяжесть и вес стрелки в долях деда: один взмах туда и обратно длится две с половиной секунды
  drag: .04, rust: 2.4, loosen: 2.2, // сколько скорости теряет за секунду. Первый раз стрелка идёт туго, со скрипом, и расхаживается за loosen радиан
  stay: [1.4, 5],            // без деда: трение, и она сама останавливается
  gust: 1.1, pump: 8, alone: 38, // чих, палец, и докуда он раскачает сам, градусы. До полуночи выходит два, три, четыре хороших чиха, слабых не хватит никогда
  meek: 2,                   // как быстро дед перестаёт болтаться вокруг зуба и идёт вместе со стрелкой
  strike: .82,               // прошёл через двенадцать: бой часов забирает часть скорости
  zip: 15, cling: .3,        // как быстро подтягивается к стрелке, и столько она ещё держится, прежде чем поехать
  boot: .85,                 // ближе этого от ног висящего напарнику достаётся ботинком
  eye: 10, side: 1.15, tilt: .06, // камера того, кто висит: как далеко, насколько палец повернёт её вбок, и насколько сверху
  tick: 27,                  // пока кто-то ближе, стрелка раз в секунду дёргается на месте: хочет идти, а не может. Каждый пятый раз сильно, и часы вздрагивают: это видно и слышно с другого конца стола
  arc: [.95, 1.25], hush: [.42, 0], // полночь: за сколько седой и бородатый долетают до своих колоколов, и сколько звона остаётся после первого и после второго
  fire: 1.7, white: [7.4, 8.3], // первый залп, и когда экран начинает белеть и когда бел совсем
  rise: .9,                  // за сколько камера поднимается к колоколам. Медленнее нельзя: дед взлетает выше края экрана
  hurry: 2.4,                // с этой секунды касание торопит
  card: 13, soon: 1.3, back: .8, // сколько висит итог, раньше чего касание его не убирает, за сколько гаснет свет
  reach: 30,                 // кого подбрасывает в полночь
  near: 8.5, wait: .7,       // напарник-бот: когда бородатый так близко столько секунд, седой сам цепляется за стрелку
};
export const makeTime = (X, Z) => ({ at: { x: X + 2.7, y: 3.72, z: Z + 14.5, a: -.13 }, min: STRELKA.rest, k: 0, ring: 0, fire: [], jolt: 0 });

export function makeStrelka({ X, Z, time }) {
  const E = STRELKA, { at } = time, ca = cos(at.a), sa = sin(at.a), FRONT = -at.a, R = E.r + E.rope, still = { x: 0, z: 0, low: false };
  const world = (u, v, w) => ({ x: at.x + u * ca + w * sa, y: at.y + v, z: at.z + u * sa - w * ca }), local = (x, y, z) => ({ u: (x - at.x) * ca + (z - at.z) * sa, v: y - at.y, w: (x - at.x) * sa - (z - at.z) * ca });
  const BELL = [-1.95, 1.95].map(u => ({ x: at.x + u, y: 8.05, z: at.z })), hook = { ...world(E.r * sin(E.rest), E.r * cos(E.rest), E.out), low: E.low, short: true };
  const said = [], me = { name: 'стрелка', unnamed: true, x: at.x, z: at.z, r: 6, spots: [[at.x - 1.4, at.z - 6, 0]], mode: 'day', time: 0, E, clock: time, hook, white: 0, card: null, news: [], duo: false, turn: 0, spin: 0, lag: 0, hot: 0, fast: 0 }; // turn: насколько повёрнуто тело того, кто висит, по часовой, spin: как быстро, lag: на сколько отстаёт от нитки
  const tell = (e, more) => { const n = { e, ...more }; said.push(n); if (said.length > 40) said.shift(); me.news.push(n); if (me.news.length > 40) me.news.shift(); };
  let level = null, men = [], by = null, zip = false, since = 0, m = E.rest, om = 0, rust = 1, struck = false, haste = 0, shots = [], alone = 0, joy = 0; const q = { u: 0, v: 0, w: 0, pu: 0, pv: 0, pw: 0 }, yaws = new WeakMap(), own = o => o.held?.by === me && !o.held.gone, seen = new WeakSet(), kicked = new Map();

  /* ---------- счёт ---------- */
  const fresh = () => ({ time: 0, moved: false, chih: 0, zub: 0, back: 0 }), was = new WeakMap(), moved = new Set(), placed = new Set(); let score = fresh(); // moved: кого переставили не мы, placed: кого сейчас ставим в начало сами
  const start = o => placeOf(level, o).start[o.kind], home = o => { const [a, b, c] = start(o); return hypot(o.x - a, o.y - b, o.z - c) < .4; };
  function count(h) {
    if (moved.size && men.every(o => moved.has(o))) { moved.clear(); if (men.every(home)) score = fresh(); } // обоих поставили на начало: пришли сюда заново
    score.moved ||= men.some(o => !home(o)); if (score.moved) score.time += h; for (const o of men) { const fly = o.tooth?.state === 'fly'; if (fly && !was.get(o)) score.zub++; was.set(o, fly); }
  }

  /* ---------- стрелка и тот, кто на ней ---------- */
  const bite = o => o.hang && o.tooth?.target?.hook === hook;
  function take(o) {
    by = o; zip = true; since = 0; om *= .3; Object.assign(q, local(o.x, o.y + FIST, o.z), { pu: 0, pv: 0, pw: 0 }); me.turn = me.spin = me.lag = 0; o.held = { by: me, free: true };
    Object.assign(o, { ground: false, on: null, grip: null, low: false, slam: false, air: false, coyote: 0, jumpT: 0, dx: null, dz: null, loose: 0 }); tell('povis');
  }
  // Отпустил сам, погиб, переставили. Летит дальше с той же скоростью
  function leave(o) { if (own(o)) o.held = null; by = null; zip = false; tell('otpustil', { fast: hypot(q.pu, q.pv) }); }
  // Чих толкает деда вместе со стрелкой, как одно целое. Иначе лёгкий дед на короткой нитке только кувыркался бы вокруг зуба, а стрелка стояла
  function push(x, y) { const r = max(.5, hypot(q.u, q.v)), w = (x * q.v - y * q.u) / r * E.gust * R / (R * R * (1 + E.hand)); om += w; q.pu += w * q.v; q.pv -= w * q.u; }
  // Дед болтается вокруг зуба всё меньше. Сколько вращения теряет он, столько получает стрелка, поэтому сам собой никто не разгоняется
  function calm(f) { const r = q.u * q.u + q.v * q.v; if (r < .5) return; const J = E.hand * R * R, w = (q.pu * q.v - q.pv * q.u) / r, both = (J * om + r * w) / (J + r), a = (both - w) * f, out = (q.pu * q.u + q.pv * q.v) / r * f; om += (both - om) * f; q.pu += a * q.v - out * q.u; q.pv += -a * q.u - out * q.v; }
  // Один короткий шаг: стрелка (угол m, скорость om) и дед (точка u, v), связанные ниткой. push: куда ведёт палец, -1 влево, 1 вправо
  function swing(d, push) {
    const heavy = since < E.cling ? 0 : 1 / (E.hand * R * R), keep = exp(-d * (E.drag + E.rust * rust)), e = (q.pu * q.pu + q.pv * q.pv) / 2 * (1 + E.hand) + E.g * (q.v + R), most = E.g * R * (1 - cos(E.alone * PI / 180)), can = push * q.pu < 0 ? 1 : clamp((most - e) / (most * .15)); om *= keep; q.pu *= keep; q.pv *= keep; q.pv -= E.g * d; if (q.v < 0) q.pu += push * E.pump * can * d; if (heavy) calm(ease(d, E.meek));
    let m1 = heavy ? m + om * d : m, u = q.u + q.pu * d, v = q.v + q.pv * d; for (let i = 0; i < 4; i++) { const x = u - E.r * sin(m1), y = v - E.r * cos(m1), l = hypot(x, y); if (l <= E.rope) break; const nx = x / l, ny = y / l, J = E.r * (cos(m1) * nx - sin(m1) * ny), f = (l - E.rope) / (1 + J * J * heavy); u -= nx * f; v -= ny * f; m1 += J * heavy * f; }
    if (m1 < E.rest) { if (om < -1.2) { tell('upor', { fast: -om }); time.jolt = max(time.jolt, .3); } m1 = E.rest; om = -om * .15; } else om = clamp((m1 - m) / d, -9.5, 9.5);
    q.pu = clamp((u - q.u) / d, -26, 26); q.pv = clamp((v - q.v) / d, -26, 26); q.u = u; q.v = v; move(m1);
  }
  // Стрелка сдвинулась
  function move(to) { const d = to - m; if (d < 0) score.back -= d; m = to; rust = max(0, rust - abs(d) / E.loosen); if (m < TAU - 1.5) struck = false; if (!struck && m >= TAU && m < E.end) { struck = true; om *= E.strike; q.pu *= E.strike; q.pv *= E.strike; time.jolt = max(time.jolt, .7); tell('boy'); for (const o of men) o.news.push('buzz:80'); } }
  function hang(o, h, input) {
    const z = o.tooth, last = [q.u, q.v, q.w]; since += h; z.len = 99; // длинная нитка: отпускает без подкрутки из zub.js, со своей настоящей скоростью
    for (const g of level.chih?.gusts ?? []) if (!seen.has(g)) { seen.add(g); const c = g.at(o.x, o.y + FIST, o.z); if (c && c.k > .02) { push(c.x * ca + c.z * sa, c.y); me.hot = 1; tell('sdulo', { k: clamp(c.k), power: g.power }); } }
    if (zip) { // подтягивается под конец стрелки
      const x = E.r * sin(m) - q.u, y = E.r * cos(m) - E.rope - q.v, w = E.plane - q.w, l = hypot(x, y, w), s = min(l, min(E.zip, 3 + l * 9) * h) / (l || 1); q.u += x * s; q.v += y * s; q.w += w * s; if (l < .04 || since > 1.3) { zip = false; since = 0; q.pu = q.pv = 0; Object.assign(z, { state: 'hang', time: 0, full: Infinity }); }
    } else { const cling = since - h < E.cling; q.w += (E.plane - q.w) * ease(h, 9); for (let i = 0; i < 3; i++) swing(h / 3, clamp((input?.x ?? 0) * ca + (input?.z ?? 0) * sa, -1, 1)); if (cling && since >= E.cling) { tell('skrip', { rust }); time.jolt = max(time.jolt, .15); } }
    // Тело идёт за ниткой: натянута, значит, точно по ней, провисла, доворачивается само
    const x = E.r * sin(m) - q.u, y = E.r * cos(m) - q.v, taut = hypot(x, y) > E.rope * .96, a = zip ? 0 : atan2(x, y), off = wrap(a - me.turn), go = taut ? clamp(wrap(a - (me.a ?? a)) / h, -14, 14) : 0, k = taut ? 520 : 26; me.a = a; me.spin += (k * off + 2 * sqrt(k) * .9 * (go - me.spin)) * h; me.turn += me.spin * h; me.lag = clamp(off, -.6, .6); me.taut = taut; me.fast = zip ? 0 : hypot(q.pu, q.pv);
    const p = world(q.u, q.v, q.w), pw = (q.w - last[2]) / h, pu = zip ? (q.u - last[0]) / h : q.pu, pv = zip ? (q.v - last[1]) / h : q.pv; Object.assign(o, { x: p.x, y: p.y - FIST, z: p.z, vx: pu * ca + pw * sa, vy: pv, vz: pu * sa - pw * ca, ground: false, on: null, dx: null, dz: null, coyote: 0, jumpT: 0, load: 0, push: min(1, hypot(input?.x ?? 0, input?.z ?? 0)) });
    if (!zip) { const f = ease(h, 9), l = hypot(o.fx += (-ca - o.fx) * f, o.fz += (-sa - o.fz) * f) || 1; o.fx /= l; o.fz /= l; if (abs(o.fx * -ca + o.fz * -sa) < .1) { o.fx += sa * .2; o.fz -= ca * .2; } boot(o); } // боком к играющим, лицом туда, куда полетит
  }
  // Напарник стоит на пути: получает ботинком
  function boot(o) {
    const s = sin(me.turn), c = cos(me.turn), fast = hypot(q.pu, q.pv); if (fast < 3) return; for (const o2 of men) if (o2 !== o && !o2.dead && !o2.held && !o2.seat && (kicked.get(o2) ?? 0) < me.time) for (const d of [.35, .85, 1.2]) { const p = world(q.u - s * d, q.v - c * d, q.w); if (hypot(p.x - o2.x, p.y - o2.y - .55, p.z - o2.z) < E.boot) { kicked.set(o2, me.time + .8); const v = sign(q.pu || 1) * 8; Object.assign(o2, { vx: v * ca + sa * 3, vz: v * sa - ca * 3, vy: 8, ground: false, on: null, loose: .45, slam: false }); o2.news.push('bump', 'buzz:60'); level.chih?.drop(o2); tell('botinok', { x: o2.x, z: o2.z }); break; } }
  }

  /* ---------- ход ---------- */
  function go(mode) { me.mode = mode; me.time = 0; }
  // Снова 10:09
  function rewind() { m = E.rest; om = 0; rust = 1; struck = false; haste = joy = 0; shots = []; kicked.clear(); Object.assign(time, { min: m, k: 0, ring: 0, jolt: 0 }); time.fire.length = 0; me.white = 0; }
  function reset() { for (const o of men) if (own(o)) { if (me.mode === 'ring' && !o.dead) Object.assign(o, { vx: 0, vy: 0, vz: 0, ground: false, low: false, loose: 0 }); o.held = null; } by = null; zip = false; go('day'); me.card = null; placed.clear(); rewind(); }
  // Полночь. Кто висел, улетает на правый колокол, его туда и несло, второй на левый
  function midnight() {
    const up = men.filter(o => !o.dead && !o.seat && (!o.held || own(o)) && hypot(o.x - at.x, o.z - at.z) < E.reach), hung = by; m = E.end; om = 0; go('ring'); time.jolt = 1; tell('polnoch'); by = null; zip = false; haste = joy = 0;
    const free_ = [1, 0]; for (const o of [...up].sort((a, b) => (b === hung) - (a === hung) || a.kind - b.kind)) { const i = free_.shift() ?? 0, to = BELL[i], long = E.arc[1 - i]; level.chih?.drop(o); level.tooth?.drop(o); const top = max(to.y, o.y) + 2.2 + (1 - i) * 1.3; o.held = { by: me, arc: { t: 0, long, flip: o === hung, from: { x: o.x, y: o.y, z: o.z }, to, top } }; Object.assign(o, { ground: false, on: null, grip: null, low: false, slam: false, air: true, coyote: 0, jumpT: 0, dx: null, dz: null, loose: 0, carry: null }); o.asked.length = 0; o.news.push('buzz:150'); }
    shots = []; for (let t = E.fire, i = 0; t < E.white[1] - .2; i++) { shots.push({ t, x: -36 + 38 * ((i * .382 + .12 + random() * .12) % 1), y: 13 + 20 * ((i * .618 + .3 + random() * .1) % 1), hue: (i * .29 + random() * .08) % 1, r: i % 4 === 3 ? 1 : .55 + random() * .3 }); t += t < 3.2 ? .62 : t < 5.4 ? .45 : .35; } // к концу залпы чаще. Разом картинка умеет восемь, каждый гаснет за 2,7 с
  }
  // Дуга через вершину top: честный бросок, а не полёт по линейке
  function arc(o, h) {
    const a = o.held.arc; a.t = min(a.long, a.t + h); const up = a.top - a.from.y, down = a.top - a.to.y, k = sqrt(up) + sqrt(down), g = (k / a.long) ** 2 * 2, v0 = sqrt(2 * g * up), u = a.t / a.long, y = a.from.y + v0 * a.t - g * a.t * a.t / 2; Object.assign(o, { x: a.from.x + (a.to.x - a.from.x) * u, y, z: a.from.z + (a.to.z - a.from.z) * u, vx: (a.to.x - a.from.x) / a.long, vz: (a.to.z - a.from.z) / a.long, vy: v0 - g * a.t, ground: false }); const l = hypot(o.vx, o.vz); if (l > 1 && !a.flip) { o.fx = o.vx / l; o.fz = o.vz / l; }
    if (u < 1) return; const n = men.filter(q => own(q) && q.held.top !== undefined).length; o.held = { by: me, top: a.to.y, hop: 0 }; Object.assign(o, { ...a.to, vx: 0, vy: 0, vz: 0, ground: true }); o.news.push('land', 'buzz:90'); time.jolt = max(time.jolt, .6); tell('sel', { n: n + 1 }); // сел на колокол, и звон глохнет
  }
  const turnTo = (o, to, h, k = 6) => { const a = atan2(o.fx, o.fz), b = a + wrap(to - a) * ease(h, k); o.fx = sin(b); o.fz = cos(b); };
  // Стоят на колоколах, смотрят в окно и подпрыгивают от радости
  function cheer(h) {
    joy += h; men.forEach((o, i) => { const s = o.held; if (!own(o) || s.top === undefined) return; turnTo(o, -.62 + (o.kind ? .16 : 0), h); if (!s.hop && me.time > E.fire + .25 && joy > .55 + (i ? .2 : 0)) { s.hop = .001; s.high = .5 + random() * .5; joy = 0; o.news.push('jump'); } if (!s.hop) return; const v0 = sqrt(2 * 38 * s.high), y = v0 * s.hop - 19 * s.hop ** 2; s.hop += h; if (y < 0) { s.hop = 0; Object.assign(o, { y: s.top, vy: 0, ground: true }); o.news.push('land'); } else Object.assign(o, { y: s.top + y, vy: v0 - 38 * s.hop, ground: false }); });
  }
  // Свет залил весь экран: пока ничего не видно, ставим обоих в начало, а часы на 10:09
  function finish() { me.card = { ...score, back: floor(score.back * 60 / TAU) }; go('card'); rewind(); me.white = 1; tell('itog'); for (const o of men) { const { chih, tooth, news } = o; Object.assign(o, makeHero(o.kind, ...start(o)), { chih, tooth, news, safe: [], held: { by: me } }); news.push('table'); placed.add(o); } }
  function hide() { if (me.mode !== 'card') return; for (const o of men) if (own(o)) o.held = null; score = fresh(); moved.clear(); placed.clear(); go('back'); tell('dalshe'); }
  // Деда переставили. Мы сами: это часть хода. Ушли оба: на часах снова 10:09. Один ожил посреди салюта, а друг на колоколе: праздник идёт дальше
  function forget(o) { was.set(o, false); eyes.delete(o); if (placed.delete(o)) return; moved.add(o); if (by === o) leave(o); if (me.mode !== 'day') { if (!men.some(q => q !== o && own(q))) reset(); } else if (men.every(q => moved.has(q))) rewind(); }

  function step(L, heroes, h, inputs) {
    level = L; men = heroes; me.time += h; me.fast = 0; time.jolt *= exp(-h * 4.5); me.hot *= exp(-h * 3); for (const f of time.fire) f.t += h; if (time.fire[0]?.t > 2.7) time.fire.shift(); heroes.forEach((o, i) => { if (Number.isFinite(inputs?.[i]?.yaw)) yaws.set(o, inputs[i].yaw); });
    if (me.mode === 'day') {
      count(h); for (const g of L.chih?.gusts ?? []) if (!me.puffs.has(g)) { me.puffs.add(g); score.chih++; } if (by && (!bite(by) || by.dead || !own(by))) leave(by); if (!by) { const o = heroes.find(o => bite(o) && !o.dead && !o.held); if (o) take(o); }
      if (by) { const o = by; if (!zip && o.asked.includes('up')) { o.tooth.len = 99; leave(o); } else hang(o, h, inputs?.[heroes.indexOf(o)]); } // прыгнул с неё: дальше его ведёт zub.js, он же возвращает зуб
      else if (om) { const [a, b] = E.stay, v = max(0, abs(om) * exp(-h * a) - b * h) * sign(om); if (m + om * h < E.rest) om = 0; else { const to = m + om * h; om = v; move(to); me.fast = abs(om) * E.r; } }
      if (m >= E.end) midnight(); else { const near = heroes.some(o => !o.dead && hypot(o.x - at.x, o.z - at.z) < E.tick), u = me.time % 1, stuck = near && !by && !om, big = floor(me.time) % 5 === 4, twitch = stuck ? (big ? .1 : .04) * soft(u / .05) * exp(-u * (big ? 5 : 7)) : 0; if (stuck && u < h) { tell('tik', { big }); if (big) time.jolt = max(time.jolt, .22); } time.min = m + twitch; time.k = clamp((m - E.rest) / (E.end - E.rest)); time.ring = 0; }
    }
    if (me.mode === 'ring') {
      const t = me.time, up = men.filter(own), on = up.filter(o => o.held.top !== undefined).length; time.k = 1; time.ring += ((on ? on >= up.length ? 0 : E.hush[0] : 1) * (t < 3 ? 1 : 0) - time.ring) * ease(h, on ? 26 : 40); time.min = m + time.ring * .012 * sin(t * 140); time.jolt = max(time.jolt, time.ring * .35);
      for (const o of up) if (o.held.arc) arc(o, h); cheer(h); while (shots.length && shots[0].t <= t) { const { x, y, hue, r } = shots.shift(); time.fire.push({ x, y, t: 0, hue, r }); time.jolt = max(time.jolt, r * .3); tell('zalp', { x, y, hue, r }); if (r > .9) for (const o of men) o.news.push('buzz:40'); }
      me.white = soft((t - E.white[0] + haste) / (E.white[1] - E.white[0])); if (me.white >= 1) { finish(); return; }
    }
    if (me.mode === 'card') { for (const o of men) if (!o.held && !o.dead) o.held = { by: me }; if (me.time > E.card) hide(); }
    if (me.mode === 'back') { me.white = 1 - soft(me.time / E.back); if (me.time >= E.back) reset(); }
  }
  me.puffs = new WeakSet(); me.rides = o => by === o && !zip; // висит и крутится, а не летит к ней
  // Безопасные места, куда возвращает fate.js, пока держим, не меняются
  function after(L, heroes) { for (const o of heroes) { const s = o.held; if (own(o) && me.mode !== 'card') { if (s.safe) o.safe = s.safe.slice(); else s.safe = (o.safe ?? []).slice(); } } }

  /* ---------- камера ---------- */
  // Висит: камера стоит перед часами и вместе с ним не крутится, а палец её водит. Полночь: поднимается над столом, и видно обоих на колоколах и окно за ними. Кого в полночь здесь не было (гулял по комнатам, только что ожил), тот ходит со своей камерой, пока не зальёт светом
  const eyes = new WeakMap(), MID = world(0, .2, .9), END = { cam: [at.x + 4.2, 9.2, at.z - 9.4], look: [at.x - 3.6, 10.5, at.z + 7.5], near: [at.x + 3.3, 9.35, at.z - 7.9] }; // оба колокола в кадре и на целом экране, и на половине, а за ними окно. За время салюта камера чуть подъезжает: near
  function peek(o, dt) {
    const on = by === o && !(zip && since < .1), night = me.mode === 'ring' && own(o); let e = eyes.get(o); if (!e) { if (!on && !night) return null; eyes.set(o, e = { k: 0, yaw: FRONT, n: 0, cam: null, look: null }); }
    if (!on && !night && (me.mode !== 'day' || (e.k -= dt / .5) <= 0)) { eyes.delete(o); return null; } if (on || night) e.k = min(1, e.k + dt / (night ? .7 : .55)); e.n = night ? min(1, e.n + dt / E.rise) : 0;
    const want = clamp(wrap((yaws.get(o) ?? FRONT) - FRONT), -E.side, E.side); e.yaw += (FRONT + (night ? 0 : want) - e.yaw) * ease(dt, night ? 3 : 9); const p = E.tilt, dir = [sin(e.yaw) * cos(p), -sin(p), cos(e.yaw) * cos(p)], c = [MID.x + (on ? (q.u * ca) * .1 : 0), MID.y + (on ? q.v * .08 : 0), MID.z], far = level ? max(4, free(level.solids, MID.x, MID.y, MID.z, -dir[0], -dir[1], -dir[2], E.eye, .3)) : E.eye; e.far = (e.far ?? far) + (far - (e.far ?? far)) * ease(dt, 8);
    const s = soft(e.n), t = me.time * 60, shake = time.jolt * .1, cam = c.map((v, i) => v - dir[i] * e.far), mix = (a, b) => a.map((v, i) => v + (b[i] - v) * s); e.cam = mix(cam, END.cam.map((v, i) => v + (END.near[i] - v) * soft(me.time / E.white[1]))); e.cam[0] += sin(t) * shake; e.cam[1] += sin(t * 1.27) * shake; e.look = mix(c, END.look); return { k: soft(e.k), cam: e.cam, look: e.look };
  }
  const look = o => { if (me.mode === 'card' && level) { const { yaw = 0, tilt = .5 } = placeOf(level, o); return { yaw, pitch: tilt, speed: 30 }; } return by === o && since < (zip ? 9 : .8) ? { yaw: FRONT, pitch: .3, speed: 3 } : null; }; // экран залит светом: камера незаметно встаёт как в начале уровня. Повис: обычная камера встаёт лицом к часам, а дальше её ведёт палец

  /* ---------- телефон и подсказки ---------- */
  const phone = () => me.mode === 'card' ? me.time > E.soon ? { tap: 'Дальше', right: ' ' } : { right: ' ' } : me.mode === 'ring' ? { right: ' ' } : null;
  const tap = o => { if (me.mode === 'day' || me.mode === 'back') return false; if (me.mode === 'card' && me.time > E.soon) { o.news.push('buzz:25'); hide(); } if (me.mode === 'ring' && me.time > E.hurry && !haste) haste = max(0, E.white[0] - me.time); return true; };
  const box = (x0, x1, z0, z1, more) => ({ x0: at.x + x0, x1: at.x + x1, z0: at.z + z0, z1: at.z + z1, y0: -.5, y1: 5, big: true, wait: 5, phone: 'lie', ...more });
  const lessons = [ // седому перед часами: зуб в стрелку, пока не попробовал. Бородатому рядом: чихни в седого, пока тот висит и время ещё не полетело
    box(-7, 6, -9.5, -1.4, { e: 'strelka', kind: 0, when: () => me.mode === 'day' && !by && m < TAU }), box(-9, 9, -9.5, 2, { e: 'kacheli', kind: 1, when: () => me.mode === 'day' && !!by && !zip && score.chih < 4 }) ];

  /* ---------- напарник-бот ---------- */
  // Куда толкать и пора ли: он внизу и летит влево, по часовой
  const wish = () => { if (!by || zip) return null; const a = atan2(-q.u, -q.v), v = q.pu * -cos(a) + q.pv * sin(a), soon = a + v / R * .16; return { x: -ca, z: -sa, now: v > -.6 && soon > -.12 && soon < 1 }; }; // a: насколько он ушёл от низа по часовой. Чих ещё и приподнимает, поэтому лучше чуть позже, чем раньше
  const STAND = world(3.9, 0, E.plane), PASS = world(4.2, 0, 5), THROW = world(-.4, 0, 5.4), to = (o, p, slow = .3) => { const x = p.x - o.x, z = p.z - o.z, d = hypot(x, z); return d < slow ? null : { x: x / d * min(1, d * 1.5 + .15), z: z / d * min(1, d * 1.5 + .15), low: false }; };
  const ghost = { hang: true, dead: false, x: 0, y: 0, z: 0 }; let puff = null, late = 0, close = 0, rest = 0, far = 0;
  function bot(o, friend, dt) {
    if (me.mode !== 'day') return own(o) ? still : null; rest = max(0, rest - dt);
    if (o.kind === 1) { // за бородатого: встаёт справа от часов и чихает в такт
      if (by !== friend) { late = 0; return null; } if (o.dead || o.held) return null; const p = local(o.x, o.y, o.z), there = hypot(o.x - STAND.x, o.z - STAND.z) < .5; if (there) late = 0; else if (!o.chih && (late += dt) > 4 && o.ground) { late = 0; Object.assign(o, { x: STAND.x, y: .05, z: STAND.z, vx: 0, vy: 0, vz: 0 }); return still; }
      if (!there && !o.chih) return to(o, p.u < 2.6 || p.w < 1 ? PASS : STAND) ?? to(o, STAND) ?? still; const b = world(.65, -R, E.plane); Object.assign(ghost, { x: b.x, y: b.y - FIST, z: b.z }); puff ??= level.chih?.helper?.(wish); const go = puff?.(o, ghost, dt); return go ? { ...go, ...(o.chih ? { x: 0, z: 0 } : {}) } : still; // пока щекочет нос, стоит на месте: иначе подойдёт под ботинки
    }
    // За седого: бородатый подошёл к часам, и он сам впивается в стрелку. Висит и качается, чтобы было видно, когда чихать. Напарник ушёл: отпускает
    const d = hypot(friend.x - at.x, friend.z - at.z); if (by === o) { far = d > 15 ? far + dt : 0; if (far > 3) { far = 0; close = -6; o.asked.push('drop'); } const w = sign(q.pu || 1); return { ...still, x: w * ca, z: w * sa }; }
    const z = o.tooth; close = friend.dead || friend.y > 3 || local(friend.x, 0, friend.z).w < .5 || d > E.near + 3 ? min(close, 0) : close < 0 || d < E.near ? close + dt : close; if (close < E.wait || o.dead || o.held) return z && close > 0 ? still : null;
    if (z && z.state !== 'out' && z.state !== 'aim') return still; if (!z) { const p = to(o, THROW, .6); if (p && (late += dt) < 6) return p; const x = hook.x - o.x, y = hook.z - o.z, l = hypot(x, y) || 1; if (o.fx * x / l + o.fz * y / l < .95) return { ...still, x: x / l * .2, z: y / l * .2 }; late = 0; return { ...still, use: !rest }; }
    if (z.state === 'aim' && z.aim?.hook === hook) { rest = .8; return { ...still, use: false }; } return { ...still, use: true, down: z.state === 'aim' && z.time > 1.2 };
  }

  const { hear, quiet, bake } = makeZvuk(me, said, { x: at.x, y: at.y, z: at.z });
  // Крюк едет вместе со стрелкой. Ставим его и в шаге, и сразу: зуб целится до первого шага
  const place = () => Object.assign(hook, world(E.r * sin(m), E.r * cos(m), E.out)); place();
  return Object.assign(me, { step: (...a) => { step(...a); place(); }, after, look, peek, phone, tap, bot, hear, quiet, forget, lessons, wish, STAND, world, local, state: () => ({ m, om, rust, by, zip, since, q: { ...q }, score }), set: v => { m = v; om = 0; place(); }, vid: () => { bake(); return import('./strelka-vid.js'); } });
}
