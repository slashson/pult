// Поездка на пылесосе. Ударил сверху по крыше: кнопка утонула, и он твой. Куда ведёшь палец, туда и едет. Пешком с крыши не сойти, только прыжком: на ходу двойным, один вернёт на крышу. Двое на крыше складывают силы: вместе быстрее, врозь стоит.
// Пока на крыше есть человек, пол безопасен для всех. Крыша опустела: пищит, и через EZDA.leave секунд кнопка выскакивает, он снова сам по себе.
// Через низкое переваливает, в высокое стукается. Кого задел на полу или на книжке, того подсаживает к себе на крышу. Чих с крыши толкает его в другую сторону.
// Здесь только правила, их каждый шаг зовёт pylesos.js. Рисует pylesos-vid.js, звучит pylesos-golos.js. Проверка: tools/ezda.mjs
// mech: то же для крючка механик (mehaniki.js): что делает рядом напарник-бот, слова на телефоне, звук. Ещё не катались: подбросило с крыши, и под дедом подсказка «свайп вниз» (lesson).
import { into } from './povorot.js';
import { floorUnder, HALF, TALL } from './sim.js';
import { placeOf } from './places.js';
import { makeGolos } from './pylesos-golos.js';

export const EZDA = { // в клетках комнаты и секундах
  top: 2.9, deck: 4.4,      // высота крыши и докуда от середины она держит
  walk: 3,                  // дальше от середины на ходу не отойти
  pace: .3,                 // на крыше он топчется, а не бегает: ведёт пылесос, а не себя
  solo: 16, each: 10,       // один ведёт с такой скоростью, двое складывают свои
  grip: 4, most: 60,        // как быстро слушается, и быстрее этого не разгоняется: иначе деды съезжают
  hop: .95, keep: 4, drift: .15, slow: 5, // подпрыгнул на ходу: столько секунд пылесос держит ход, а деда почти не сносит, и он приземлится обратно. keep: за столько секунд скорость падает втрое. Медленнее slow прыжок обычный: перескочить на вещь рядом
  brake: .3,                // второй прыжок в воздухе: летит куда ведёшь, а пылесос тормозит и не догоняет его
  coast: .8,                // слезли: докатывается, за столько секунд скорость падает втрое
  jet: 22, blow: 1.1, fast: 40, // чих с крыши: сколько скорости прибавит и сколько держится. Быстрее fast не едет
  rise: 16, sink: 15,       // залезает на вещь и съезжает с неё
  back: .35, bang: 6,       // отскакивает от стены, и с какой скорости это удар, а не касание
  leave: 1.6, beep: .4,     // сколько ждёт пустой и как часто пищит
  catch: 1.15, dive: 45,    // бьют вниз не дальше стольких его радиусов от середины: подъезжает кнопкой под удар
  scoop: 4,                 // наехал на деда быстрее этого: подсаживает
  apart: 1.3,               // ближе друг к другу на крыше не стоят
  spring: 23, soft: .38,    // подвеска: приземлились на крышу, и она просела. Как быстро качается и как скоро стихает
  mate: .3,                 // напарник-бот запрыгивает следом через столько секунд
};
const { min, max, abs, hypot, atan2, exp, round, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), ease = (dt, k) => 1 - exp(-dt * k), turned = a => a - round(a / (2 * PI)) * 2 * PI;
const STAND = 256, NONE = 0x8000; // группы из things.js: крыша держит ступни, а боком ни за кого не цепляется

// Сколько от точки до ящика, если смотреть сверху, и куда от него отходить. Точка внутри: расстояние меньше нуля
function gap(s, x, z) {
  const f = s.turn ? s.flat : s, [u, w] = s.turn ? into(s, x, z) : [x, z]; let du = u - clamp(u, f.x0, f.x1), dw = w - clamp(w, f.z0, f.z1), d = hypot(du, dw);
  if (d < 1e-6) { [d, du, dw] = [[f.x0 - u, -1, 0], [u - f.x1, 1, 0], [f.z0 - w, 0, -1], [w - f.z1, 0, 1]].reduce((a, b) => b[0] > a[0] ? b : a); } else { du /= d; dw /= d; }
  return s.turn ? { d, x: du * s.turn.c + dw * s.turn.n, z: dw * s.turn.c - du * s.turn.n } : { d, x: du, z: dw };
}

// bot: сам пылесос (pylesos.js). over: через что переваливает. rugs: ковры, по ним едет чуть выше
export function makeEzda(bot, { solids, k = 1, over, rugs = [], zone }) {
  const E = EZDA, { R, high: HIGH, floor: FLOOR } = bot, TOP = E.top * k, OVER = over, EDGE = R - .1 * k, HEAD = k, V = { x: 0, z: 0 }, T = { x: 0, z: 0 }, J = { x: 0, z: 0 };
  const tall = solids.filter(s => s.y1 > FLOOR && s.y0 < OVER + HIGH + 3 * k), low = new Set(tall.filter(s => s.y1 <= OVER)); // low: на это залезает, если сверху хватает места
  const said = [], mech = { name: 'езда на пылесосе', get x() { return bot.x; }, get z() { return bot.z; }, r: R }, tell = (e, more) => said.push({ e, ...more }); // said: новости для звука
  // Подсказка едет вместе с ним: видна, когда подбросило с крыши, и только пока никто не катался
  const lesson = { e: 'slam', big: true, air: true, when: () => !bot.known && !bot.mine }, follow = () => { const r = 5.5 * k; Object.assign(lesson, { x0: bot.x - r, x1: bot.x + r, z0: bot.z - r, z1: bot.z + r, y0: bot.y + HIGH - .4 * k, y1: bot.y + 14 * k }); }; follow();
  const deck = { zone, look: 'pylesos', kin: true, thin: true, ride: true, shape: 'can', r: E.deck * k, h: .6 * k, at: [bot.x, -60, bot.z], turn: 0, mass: 900, rub: 1, bounce: 0, grab: false }, goal = deck.goal = { p: { x: bot.x, y: -60, z: bot.z }, q: { x: 0, y: 0, z: 0, w: 1 } };
  const been = new WeakMap(), stood = new WeakMap(), blown = new WeakSet(); let n = 0, pulse = .01, empty = 0, beeps = 0, jet = 0, bang = 0, dipV = 0, near = [], nearX = 1e9, nearZ = 1e9, ready = false; const ago = o => (n - (been.get(o) ?? -1e9)) * pulse; // been: на каком шаге он последний раз стоял на крыше

  const place = () => { Object.assign(goal.p, { x: bot.x, y: bot.mine ? bot.y + TOP - bot.dip - deck.h / 2 : -60, z: bot.z }); };
  // Вещи вокруг: список обновляем, когда отъехал на пару клеток
  const around = (x, z) => { if (hypot(x - nearX, z - nearZ) > 2 * k) { const r = R + 9 * k; near = tall.filter(s => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r); nearX = x; nearZ = z; } return near; };
  // Над вещью, на которую он собрался залезть, висит что-то: не пролезет, и вещь для него стена
  const capped = (s, x, z, head) => near.some(c => c !== s && !low.has(c) && c.y0 > s.y1 - .1 * k && c.y0 < s.y1 + HIGH + head + .2 * k && gap(c, x, z).d < EDGE);
  // Выталкивает из стен. Отдаёт новое место и самый сильный удар. hit(x, z, soft): куда от стены отходить, soft: уступ, на который он ещё не поднялся
  function free(x, z, y, head, hit) {
    for (let i = 0; i < 5; i++) {
      let best = null; for (const s of around(x, z)) { if (s.y1 <= y + .45 * k || s.y0 >= y + HIGH + head) continue; const g = gap(s, x, z), by = EDGE - g.d; if (by > 1e-4 && (!best || by > best.by)) best = { ...g, by, soft: low.has(s) && !capped(s, x, z, head) }; }
      if (!best) break; const by = min(best.by, .3 * k); x += best.x * by; z += best.z * by; hit?.(best.x, best.z, best.soft); if (by < best.by) break; // глубоко в стену попадает, только если его там приручили: выезжает не рывком
    } return [x, z];
  }

  /* ---------- перелёт на крышу и с крыши ---------- */
  // to: место на крыше от её середины, а если away, то место в мире
  function toss(level, o, to, away = false) {
    level.chih?.drop(o); level.tooth?.drop(o); const far = hypot((away ? 0 : bot.x) + to.x - o.x, (away ? 0 : bot.z) + to.z - o.z) / k;
    o.held = { by: mech, t: 0, all: clamp(.3 + far * .028, .3, .8), from: { x: o.x, y: o.y, z: o.z }, to, away, high: (1.3 + far * .13) * k }; Object.assign(o, { ground: false, on: null, grip: null, low: false, slam: false, air: true, jumpT: 0, coyote: 0, carry: null, down: 0 }); o.asked.length = 0; o.news.push('jump');
  }
  function fly(o, h) {
    const q = o.held, { from, to } = q; if (q.gone) return; if (!to) { o.held = null; return; } q.t = min(q.all, q.t + h); const u = q.t / q.all, x = q.away ? to.x : bot.x + to.x, y = q.away ? to.y : bot.y + TOP - bot.dip, z = q.away ? to.z : bot.z + to.z, was = [o.x, o.y, o.z]; o.x = from.x + (x - from.x) * u; o.z = from.z + (z - from.z) * u; o.y = from.y + (y - from.y) * u + q.high * 4 * u * (1 - u) + .003 * k;
    o.vx = (o.x - was[0]) / h; o.vy = (o.y - was[1]) / h; o.vz = (o.z - was[2]) / h; const v = hypot(o.vx, o.vz); if (v > 2 && u < .5) { o.fx = o.vx / v; o.fz = o.vz / v; }
    if (u >= 1) { o.held = null; Object.assign(o, { vx: q.away ? 0 : V.x, vy: -1, vz: q.away ? 0 : V.z, carry: q.away ? null : { vx: V.x, vz: V.z } }); }
  }

  /* ---------- чей он ---------- */
  function tame(o, here) {
    Object.assign(bot, { mine: true, mode: 'ride', prey: null, press: 1, squash: 0, v: 0, dip: 0, wait: 0 }); dipV = 12 * k; V.x = V.z = J.x = J.z = 0; empty = beeps = jet = 0; for (const q of here) q.down = 0; bot.known = true; o.news.push('buzz:90'); tell('svoy'); place();
  }
  // Крыша пустая: кнопка выскочила, дальше живёт сам. Уровень сменили (quiet): то же самое молча
  function letgo(here, quiet) {
    if (!bot.mine) return; Object.assign(bot, { mine: false, mode: 'calm', press: 0, v: 0, lean: null, ouch: 0, dip: 0, wait: 0, climb: 0 }); V.x = V.z = 0; if (!quiet) { tell('ushel'); bot.squash = 1; } place(); for (const o of here) { o.down = 0; if (o.on?.thing === deck) Object.assign(o, { on: null, ground: false, vy: 9 }); }
  }
  // Кто-то бьёт вниз прямо над ним: подъезжает кнопкой под удар
  function lure(here, h) {
    if (here.some(o => o.held && !o.held.by)) return false; const o = here.find(o => o.slam && !o.ground && !o.bot && !o.dead && o.y > bot.y + TOP - .4 * k && hypot(o.x - bot.x, o.z - bot.z) < R * E.catch); if (!o) return false;
    const dx = o.x - bot.x, dz = o.z - bot.z, d = hypot(dx, dz), go = min(d, E.dive * k * h) / (d || 1); [bot.x, bot.z] = free(bot.x + dx * go, bot.z + dz * go, bot.y, 0); bot.v = 0;
    if (o.y + o.vy * h <= bot.y + TOP + .02 * k && hypot(o.x - bot.x, o.z - bot.z) < E.deck * k) tame(o, here); return true;
  }

  // Шаг. true: он сейчас чей-то (или вот-вот станет), сам никуда не едет
  function step(level, here, h) {
    if (!ready && deck.body) { ready = true; level.things.world.getCollider(deck.id).setCollisionGroups(STAND << 16 | NONE); } n++; pulse = h; for (const o of here) if (o.held?.by === mech) { if (o.dead) o.held = null; else fly(o, h); } follow();
    if (!bot.mine) return lure(here, h);
    const crew = here.filter(o => o.on?.thing === deck && o.ground && !o.dead && !o.held), men = crew.filter(o => !o.bot);
    // Прыгнул с крыши: в воздухе остаётся её скорость, поэтому подскочил на ходу и приземлился на неё же. Бьёт вниз: тоже не отстаёт
    for (const o of here) { o.down = 0; if (crew.includes(o)) { been.set(o, n); o.carry = null; continue; } if (o.dead || o.hang || o.seat || o.held || o.ground) { o.carry = null; continue; } if (been.get(o) === n - 1) o.carry = { vx: V.x, vz: V.z }; else if (o.carry) { const q = exp(-h / (ago(o) < E.hop ? E.keep : E.coast)); o.carry.vx *= q; o.carry.vz *= q; if (!o.air && ago(o) < E.hop && hypot(o.carry.vx, o.carry.vz) > E.slow * k) o.pace = min(o.pace ?? 1, E.drift); } if (o.slam && o.carry) { o.vx = o.carry.vx; o.vz = o.carry.vz; } }
    if (men.length || here.some(o => !o.bot && o.carry && !o.air && ago(o) < E.hop)) { empty = beeps = 0; } else { empty += h; if (empty > (beeps + 1) * E.beep && empty < E.leave - .1) { beeps++; tell('pip', { nth: beeps }); } if (empty > E.leave) { letgo(here, false); return false; } }
    for (const o of crew) if (been.get(o) === n && (stood.get(o) ?? 0) < n - 1) { dipV += clamp((o.hit ?? 0) * .22, 1.5, 11) * k; if (o.news.includes('thud') && !said.some(q => q.e === 'svoy')) tell('bip'); } // приземлился: крыша просела. Ударил ещё раз: бибикнул
    for (const o of crew) stood.set(o, n); bot.wait = empty / E.leave;

    /* руль */
    T.x = T.z = 0; const each = (men.length > 1 ? E.each : E.solo) * k; for (const o of men) { T.x += (o.ix ?? 0) * each; T.z += (o.iz ?? 0) * each; }
    for (const g of level.chih?.gusts ?? []) if (!blown.has(g)) { blown.add(g); if (!g.down && crew.includes(g.by)) { const f = E.jet * (.45 + .55 * g.power) * k; J.x -= g.dx * f; J.z -= g.dz * f; jet = 1; } }
    jet = max(0, jet - h / E.blow); const was = [V.x, V.z]; if (men.length) { const q = ease(h, E.grip * (1 - .88 * jet)); let ax = (T.x - V.x) * q, az = (T.z - V.z) * q; const l = hypot(ax, az), m = E.most * k * h; if (l > m) { ax *= m / l; az *= m / l; } V.x += ax; V.z += az; } else { const up = here.filter(o => o.carry && !o.bot && ago(o) < E.hop), q = exp(-h / (!up.length ? E.coast : up.some(o => !o.air) ? E.keep : E.brake)); V.x *= q; V.z *= q; }
    { const q = ease(h, 16); V.x += J.x * q; V.z += J.z * q; J.x *= 1 - q; J.z *= 1 - q; const v = hypot(V.x, V.z), m = E.fast * k; if (v > m) { V.x *= m / v; V.z *= m / v; } }

    /* едет, стукается, залезает */
    const head = crew.length ? HEAD : .1 * k; bang = max(0, bang - h); const hit = (x, z, soft) => { const v = -(V.x * x + V.z * z); if (v <= 0) return; const hard = !soft && v > E.bang * k; V.x += x * v * (hard ? 1 + E.back : 1); V.z += z * v * (hard ? 1 + E.back : 1); if (hard && !bang) { bang = .3; bot.bump = v / k; bot.ouch = .4; bot.hit = { x: -x, z: -z }; dipV += min(5, v / k * .3) * k; tell('bum', { power: v / k }); for (const o of crew) o.news.push('buzz:45'); } };
    // Высота: ковёр или вещь под ним, или та, на которую он сейчас наедет. Залезать начинает заранее, чтобы успеть
    let need = rugs.reduce((y, s) => bot.x > s.x0 && bot.x < s.x1 && bot.z > s.z0 && bot.z < s.z1 ? max(y, s.y1) : y, 0);
    for (const s of around(bot.x, bot.z)) if (low.has(s)) { const g = gap(s, bot.x, bot.z), top = s.y1 + .12 * k, wait = max(0, top - bot.y) / (E.rise * k), come = max(0, -(V.x * g.x + V.z * g.z)), press = -(T.x * g.x + T.z * g.z) > 2 * k; if (top > need && g.d < (press || come > .5 * k ? EDGE + come * wait + (press ? .5 * k : 0) : EDGE - .2 * k) && !capped(s, bot.x, bot.z, head)) need = top; }
    // Под креслом, а на полу тапок: приподняться некуда, иначе деды упрутся головой и крыша пройдёт сквозь них
    for (const s of near) { const room = s.y0 - HIGH - head; if (room >= bot.y - .01 * k && room < need && gap(s, bot.x, bot.z).d < EDGE) need = max(bot.y, room); }
    bot.climb = (bot.climb ?? 0) + ((need > bot.y + .1 * k ? 1 : 0) - (bot.climb ?? 0)) * ease(h, 9);
    bot.y += need > bot.y ? min(need - bot.y, E.rise * k * h, max(.02 * k, (need - bot.y) * ease(h, 26))) : -min(bot.y - need, E.sink * k * h, max(.01 * k, (bot.y - need) * ease(h, 14)));
    dipV += (-E.spring * E.spring * bot.dip - 2 * E.soft * E.spring * dipV) * h; bot.dip = clamp(bot.dip + dipV * h, -.2 * k, .7 * k);
    [bot.x, bot.z] = free(bot.x + V.x * h, bot.z + V.z * h, bot.y, head, hit); const v = bot.v = hypot(V.x, V.z);
    if (v > 1.5 * k) { const d = turned(atan2(V.x, V.z) - bot.yaw), q = 7 * h * min(1, v / (8 * k)); bot.yaw = turned(bot.yaw + clamp(d * ease(h, 9), -q, q)); }
    { const L = bot.lean ??= { x: 0, z: 0 }, q = ease(h, 9), s = .0011 / k / h; L.x += (clamp((V.x - was[0]) * s, -.05, .05) - L.x) * q; L.z += (clamp((V.z - was[1]) * s, -.05, .05) - L.z) * q; }
    for (const [key, rate] of [['roar', 5], ['heat', 5], ['gape', 8]]) bot[key] -= bot[key] * ease(h, rate); bot.spin += (4 + v / k * 1.2) * h; bot.ouch = max(0, (bot.ouch ?? 0) - h); bot.press += (1 - .6 * bot.wait - bot.press) * ease(h, 14);

    /* кто на крыше */
    for (const o of crew) {
      const x = o.x - bot.x, z = o.z - bot.z, d = hypot(x, z) || 1, nx = x / d, nz = z / d, out = (o.ix ?? 0) * nx + (o.iz ?? 0) * nz, edge = d > (E.walk - .06) * k; o.pace = min(o.pace ?? 1, edge && out > .2 ? E.pace * abs((o.ix ?? 0) * nz - (o.iz ?? 0) * nx) : E.pace); // дошёл до края и жмёт дальше: стоит, а не бежит на месте
      if (d > E.walk * k) { const q = min(d - E.walk * k, 9 * k * h), rel = (o.vx - V.x) * nx + (o.vz - V.z) * nz; o.x -= nx * q; o.z -= nz * q; if (rel > 0) { o.vx -= nx * rel; o.vz -= nz * rel; } }
    }
    if (crew.length > 1) { const [a, b] = crew, x = b.x - a.x, z = b.z - a.z, d = hypot(x, z), q = min(E.apart * k - d, 5 * k * h) / 2; if (q > 0) { const nx = d > .01 ? x / d : a.fz, nz = d > .01 ? z / d : -a.fx; a.x -= nx * q; a.z -= nz * q; b.x += nx * q; b.z += nz * q; } }
    /* кто рядом: внутрь пылесоса не зайти, а наехал на ходу, так подсадил */
    for (const o of here) {
      if (crew.includes(o) || o.dead || o.seat || o.hang || o.held || o.falls) continue; const up = o.y - bot.y, x = o.x - bot.x, z = o.z - bot.z, d = hypot(x, z) || 1, wide = R + .35 * k; if (up > TOP - .36 * k || up < -1.2 * k || d > wide) continue;
      const nx = x / d, nz = z / d, come = (V.x - o.vx) * nx + (V.z - o.vz) * nz, inward = -((o.ix ?? 0) * nx + (o.iz ?? 0) * nz); if (v > E.scoop * k && come > E.scoop * k || d < wide - k) { tell('podsadil'); o.news.push('buzz:40'); toss(level, o, { x: nx * 1.9 * k, z: nz * 1.9 * k }); continue; }
      if (!o.ground && !o.slam && up > TOP - 1.1 * k && inward > .3) { o.vy = max(o.vy, Math.sqrt(90 * (TOP - up + .15 * k))); continue; } // чуть не допрыгнул до крыши: подтянулся, как на ящик
      const want = V.x * nx + V.z * nz + min(12 * k, (wide - d) / h * .3), has = o.vx * nx + o.vz * nz; if (has < want) { o.vx += nx * (want - has); o.vz += nz * (want - has); }
    }
    place(); return true;
  }
  // Едет ли он на крыше. Подскочил: ещё едет
  const rides = o => !!bot.mine && ago(o) < E.hop, up = o => o.on?.thing === deck;

  /* ---------- напарник-бот ---------- */
  // Ты поехал: запрыгивает следом, встаёт с другой стороны крыши и не рулит. Слез ты, слезает и он. anew: старые следы ему больше не нужны
  let level = null, hitch = 0, alone = 0; const clearAt = (x, y, z) => abs(floorUnder(level, { x, y: y + .3, z }) - y) < .35 && !level.solids.some(s => { if (s.y1 <= y + .4 || s.y0 >= y + TALL) return false; return gap(s, x, z).d < HALF; });
  function mate(me, friend, dt) {
    if (!bot.mine || !level || placeOf(level, me).robot !== bot || me.held || me.dead) { hitch = alone = 0; return null; } const rest = { x: 0, z: 0, low: false, anew: true };
    if (up(me)) {
      hitch = 0; if (up(friend) || rides(friend) && !friend.ground) { alone = 0; const fx = friend.x - bot.x, fz = friend.z - bot.z, l = hypot(fx, fz), a = l > .5 * k ? atan2(-fx, -fz) : bot.yaw + PI, x = bot.x + Math.sin(a) * 2 * k - me.x, z = bot.z + Math.cos(a) * 2 * k - me.z, d = hypot(x, z); return d < .6 * k ? rest : { ...rest, x: x / d, z: z / d }; }
      if (!friend.ground || friend.dead || (alone += dt) < .25) return rest; alone = 0; const face = atan2(me.x - friend.x, me.z - friend.z); // спрыгнул ты: перелетает к тебе
      for (const turn of [0, .8, -.8, 1.6, -1.6, 2.4, -2.4, 3.1]) { const x = friend.x + Math.sin(face + turn) * 1.4, z = friend.z + Math.cos(face + turn) * 1.4; if (clearAt(x, friend.y, z)) { toss(level, me, { x, y: friend.y, z }, true); return rest; } } toss(level, me, { x: friend.x, y: friend.y, z: friend.z }, true); return rest;
    }
    if (!up(friend) || me.seat) { hitch = 0; return null; } if ((hitch += dt) < E.mate) return rest; hitch = -E.mate; me.safe = (friend.safe ?? []).map(p => ({ ...p })); /* с учебного стола: иначе его вернуло бы обратно на стол (fate.js) */ const x = me.x - bot.x, z = me.z - bot.z, l = hypot(x, z) || 1; // запрыгивает дугой, а издалека падает сверху
    if (l > 18 * k) Object.assign(me, { x: bot.x + x / l * 6 * k, y: bot.y + 9 * k, z: bot.z + z / l * 6 * k }); toss(level, me, { x: x / l * 1.9 * k, z: z / l * 1.9 * k }); return rest;
  }
  const { hear, quiet, load } = makeGolos(bot, said);
  Object.assign(mech, { bot: mate, hear, quiet, phone: o => bot.mine && up(o) ? { left: 'Рулить' } : null, forget: o => { o.carry = null; been.delete(o); } });
  Object.assign(bot, { mine: false, known: false, press: 0, ouch: 0, lean: null, bump: 0, dip: 0, wait: 0, climb: 0, go: V, hit: null, deck, mech, lesson, rides, load }); return { step: (L, here, h) => step(level = L, here, h), drop: here => letgo(here, true) };
}
