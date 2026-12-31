// Чих бородатого деда: зажал палец, перо щекочет нос, телефоном держишь каплю на прицеле, отпустил, и он чихает туда, где прицел. Картинка в chih-vid.js, наклон телефона в naklon.js.
// Здесь нет ни экрана, ни телефона: всё проверяет tools/chih.mjs. Поля и события описаны в DOGOVOR-chih.md.
import { free } from './eye.js';
import { peril } from './fate.js';
import { floorUnder } from './sim.js';

const { abs, acos, asin, atan2, cos, exp, hypot, max, min, sin, sqrt } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k);
export const CHIH = {
  first: .45, full: 2.2,          // сколько надо продержать каплю, чтобы чихнуть и чтобы сила была полная
  zone: [.42, .17], hard: 8,      // половина ворот в начале и через hard секунд
  calm: .4,                       // столько капля сидит смирно: успеть увидеть прицел
  away: [1.1, 2.8], wind: [.22, .5], // как быстро каплю уносит от середины и как сильно её дёргает
  hand: 2.1, heavy: .07,          // скорость капли при полном наклоне, за сколько секунд она слушается
  slip: .35,                      // столько вне ворот: сорвалось
  grace: [.12, .25],              // капля только что вышла, а он уже отпустил: засчитываем, рука и связь запаздывают. Второе при полной силе
  over: 2,                        // без датчика капля сидит сама. Столько можно передержать после полной силы
  inhale: .13, sneeze: .75, flop: .6,
  again: .3,                      // столько после чиха или срыва не начинает снова: пусть струя долетит
  pace: 1.6 / 7, stride: .3,      // щекочет: еле идёт. Палец часто ложится случайно на бегу, поэтому первые stride секунд бежит как бежал
  high: [3, 8], rise: 45,         // насколько подлетает, клеток
  reach: [1.4, 2.5],              // струе нужно во что упереться: до первого полная сила, дальше второго один пшик
  far: [4, 8], cone: [.64, .9], blow: 13, // дальность струи, косинусы края и середины, прибавка скорости в упор
  smash: 1.6,                     // предметам достаётся во столько раз больше: кирпичная стенка от полного чиха разлетается
  back: [3, 7],                   // отдача
  loose: .5,                      // столько секунд воздух не тормозит того, кого сдуло
  lift: .9,                       // бот целится в повисшего не круче этого угла
  near: .25, heavyest: 320,       // прицел рядом с повисшим ложится на него сам. Тяжелее heavyest чих не сдвинет: на таком прицел не отзывается
};
const MOUTH = [.95, .35], THINGS = 0xffff << 16 | 14; // высота рта стоя и в приседе. 14: любые предметы, но не стены и не деды (группы в things.js)

export function makeChih(level, { rnd = Math.random, can = o => o.kind === 1 } = {}) {
  const C = CHIH, gusts = [];
  const say = (o, ...e) => o.news.push(...e);

  function start(o) {
    const side = rnd() < .5 ? -1 : 1;
    o.chih = { phase: 'tickle', time: 0, held: 0, ready: 0, mark: 0, shake: 0, pitch: 0, down: 0, lift: 0, fly: false, x: o.x, z: o.z, aim: null, target: null, zone: C.zone[0], speed: 0, lean: 0, out: 0, turns: [rnd() * 6.28, rnd() * 6.28], side, itch: false, full: false, under: false, feet: 9, quiet: 0, bare: 9 }; // feet: сколько секунд назад прицел был под ногами, quiet: сколько ещё молчит lock, bare: сколько прицел был пустой
    say(o, 'feather');
  }
  const next = (c, phase) => { c.phase = phase; c.time = 0; };

  /* ---------- целое стекло: видно насквозь, а для струи стена ---------- */
  // Ящик, какой понимает free: p середина, e половины сторон, q как повёрнут, axes куда смотрят стороны, thin которая из них тонкая (у листа)
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], turn = (q, [x, y, z]) => { const a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x); return [x + q.w * a + q.y * c - q.z * b, y + q.w * b + q.z * a - q.x * c, z + q.w * c + q.x * b - q.y * a]; }, X = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  function boxed(t, p, r, e) { const far = hypot(...e), q = !r || abs(r.w) > .9999 ? null : r, w = q ? [far, far, far] : e, k = e.indexOf(min(...e)); return { t, e, far, q, p, thin: e.every((v, i) => i === k || v > e[k] * 3) ? k : -1, axes: q ? X.map(v => turn(q, v)) : X, x0: p.x - w[0], x1: p.x + w[0], y0: p.y - w[1], y1: p.y + w[1], z0: p.z - w[2], z1: p.z + w[2] }; }
  const sheets = new Map(), sheet = t => sheets.get(t) ?? sheets.set(t, boxed(t, t.home, t.rest, t.shape === 'box' ? t.size.map(v => v / 2) : [t.r, (t.h ?? t.r * 2) / 2, t.r])).get(t), near = (s, x, y, z, far) => hypot(s.p.x - x, s.p.y - y, s.p.z - z) < far + s.far; // лист не двигается, считаем его один раз
  function panes(x, y, z, far) { const out = []; for (const t of level.things?.list ?? []) if (t.still && t.body) { const s = sheet(t); if (near(s, x, y, z, far)) out.push(s); } return out; }
  // Стены и тяжёлые ящики, до которых достаёт струя: в них она упирается так же
  function walls(x, y, z, far) { const out = []; for (const s of level.solids) if (x > s.x0 - far && x < s.x1 + far && y > s.y0 - far && y < s.y1 + far && z > s.z0 - far && z < s.z1 + far) out.push(s.q ? boxed(null, s.p, s.q, s.e) : boxed(null, { x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2, z: (s.z0 + s.z1) / 2 }, null, [(s.x1 - s.x0) / 2, (s.y1 - s.y0) / 2, (s.z1 - s.z0) / 2])); for (const t of level.things?.list ?? []) if (t.body && !t.still && !t.kin && t.shape === 'box' && (t.fixed || t.mass >= 100) && hypot(t.p.x - x, t.p.y - y, t.p.z - z) < far + t.reach) out.push(boxed(t, t.p, t.q, t.size.map(v => v / 2))); return out; }
  // Во что упёрлась струя: x, y, z середина, d сколько до неё лететь, n куда смотрит поверхность (к деду), wide докуда забрызгало, glass стекло ли это, list листы в этой же плоскости, на которые попало. Для картинки и звука. null: ни во что
  function splash(list, x, y, z, dir, range, down, glass) {
    const hits = []; for (const s of list) {
      if (s.t && s.t.shape !== 'box') continue; const { e, p, axes: a } = s, m = [x - p.x, y - p.y, z - p.z], side = a.map(v => dot(m, v) < 0 ? -1 : 1), off = a.map((v, i) => abs(dot(m, v)) - e[i]), go = a.map((v, i) => -dot(dir, v) * side[i]), when = off.map((v, i) => v < 0 || go[i] < 1e-3 ? -1 : v / go[i]), k = s.thin >= 0 && glass ? s.thin : when.indexOf(max(...when)), d = when[k]; if (d < 0 || go[k] < .15 || d > range) continue; // за спиной, вскользь или не долетает
      const wide = down ? 1.1 : clamp(d * .55, .75, 1.9), [i, j] = [0, 1, 2].filter(q => q !== k), at = dir.map((v, q) => m[q] + v * d), edge = glass ? .15 : 0, u = clamp(dot(at, a[i]), edge - e[i], e[i] - edge), v = clamp(dot(at, a[j]), edge - e[j], e[j] - edge), to = m.map((w, q) => a[k][q] * side[k] * e[k] + a[i][q] * u + a[j][q] * v - w), l = hypot(...to); if (hypot(...at.map((w, q) => w - m[q] - to[q])) > (glass ? wide : .01)) continue; // мимо
      const [tx, ty, tz] = to.map(v => v / l); if (glass && (free(level.solids, x, y, z, tx, ty, tz, l, 0) < l - .3 || free(list, x, y, z, tx, ty, tz, l, 0) < l - .1)) continue; hits.push({ s, d, x: x + dir[0] * d, y: y + dir[1] * d, z: z + dir[2] * d, n: a[k].map(v => v * side[k]), wide, glass }); // l: до ближнего к середине места на листе. Он за стеной или за другим стеклом: не попало
    }
    if (!hits.length) return null; const { s, ...best } = hits.reduce((a, b) => b.d < a.d ? b : a); return { ...best, list: hits.filter(h => abs(h.d - best.d) < .06 && dot(h.n, best.n) > .99).map(h => h.s) };
  }
  const flop = o => { next(o.chih, 'flop'); o.chih.target = null; o.wantsNose = o.nose; say(o, 'flop'); }; // палец всё ещё лежит: чуть погодя начнёт снова сам
  const quit = o => { o.chih = null; say(o, 'sniff'); }; // убрал перо, без наказания

  // Капля: чем дальше от середины, тем сильнее уносит, и чем дольше терпит, тем труднее
  function hold(o, c, input, dt) { c.lean = input.tilt === false ? 0 : clamp(input.aim ?? 0, -1, 1); const n = max(1, Math.ceil(dt * 119)); for (let i = n; i-- && c.phase === 'tickle';) drift(o, c, input, dt / n, c.held - dt * i / n); } // мелкими шагами: при 30 и 120 кадрах одинаково
  function drift(o, c, input, dt, t) {
    const still = input.tilt === false, k = clamp((t - C.calm) / C.hard), born = clamp((t - C.calm) / .5); c.zone = mix(...C.zone, sqrt(k)); const lost = abs(c.mark) > c.zone;
    if (still) { // датчика нет, палец занят прицелом: капля сидит сама, только дрожит. Передержал: срывается
      const over = max(0, t - C.full) / C.over, to = over < 1 ? sin(t * 2.3 + c.turns[0]) * c.zone * (.22 + .4 * over) : c.side * 1.4; c.mark += (to - c.mark) * (1 - exp(-dt * (over < 1 ? 6 : 9))); c.speed = 0;
    } else {
      const wind = mix(...C.wind, k) * (sin(t * 2.3 + c.turns[0]) * .6 + sin(t * 5.1 + c.turns[1]) * .4 + c.side * .45 * exp(-(t - C.calm) * 1.2)) * born, go = clamp(input.aim ?? 0, -1, 1) * C.hand * mix(.35, 1, born) + c.mark * mix(...C.away, k) * (lost ? 1.4 : 1) * born + wind;
      c.speed += (go - c.speed) * (1 - exp(-dt / C.heavy)); c.mark = clamp(c.mark + c.speed * dt, -1, 1);
    }
    c.out = lost ? c.out + dt : 0; if (!lost) c.ready = min(1, c.ready + dt / C.full);
    if (!c.itch && !lost && t >= C.first) { c.itch = true; say(o, 'itch'); } if (!c.full && c.ready > .9999) { c.ready = 1; c.full = true; say(o, 'full'); }
    const near = clamp((abs(c.mark) / c.zone - .55) / .9); c.shake += (max(near, k * .35, still ? clamp((t - C.full) / C.over) : 0) - c.shake) * (1 - exp(-dt * 10));
    if (c.out > C.slip || abs(c.mark) >= 1) flop(o);
  }

  /* ---------- куда целится ---------- */
  const mouth = o => [o.x, o.y + MOUTH[o.low ? 1 : 0], o.z], chest = q => q.y + (q.hang ? .85 : q.low ? .3 : .62);
  // Бот целится сам: в напарника, который повис перед ним. Отдаёт направление от рта или null
  function mate(o, heroes) {
    let best = null; for (const q of heroes) { if (q === o || !q.hang || q.dead) continue; const x = q.x - o.x, y = chest(q) - mouth(o)[1], z = q.z - o.z, flat = hypot(x, z), d = hypot(flat, y); if (d > C.far[1] || flat < .3 || (x * o.fx + z * o.fz) / flat < .7 || best && d > best.d) continue; best = { d, x: x / d, y: y / d, z: z / d, up: asin(y / d) }; }
    if (!best || best.up < -.3) return null; if (best.up > C.lift) { const k = cos(C.lift) / (hypot(best.x, best.z) || 1); best = { ...best, x: best.x * k, z: best.z * k, y: sin(C.lift) }; } return best;
  }
  // Человек целится прицелом: look от рта к точке под ним. Рядом с повисшим ложится на него сам: тот качается, попасть точно трудно
  function toward(o, look, heroes) {
    if (!look) return mate(o, heroes); const l = hypot(look.x, look.y, look.z); if (!(l > .01)) return null; const v = { x: look.x / l, y: look.y / l, z: look.z / l }, [mx, my, mz] = mouth(o); let best = v, least = C.near;
    for (const q of heroes) { if (q === o || !q.hang || q.dead) continue; const x = q.x - mx, y = chest(q) - my, z = q.z - mz, d = hypot(x, y, z); if (d < .3 || d > C.far[1] + 1) continue; const off = acos(clamp((x * v.x + y * v.y + z * v.z) / d, -1, 1)); if (off < least) { least = off; best = { x: x / d, y: y / d, z: z / d }; } }
    return best;
  }
  // На чём прицел: напарник, предмет, который чих сдвинет, или пол под ногами. Для картинки, взгляда и щелчка
  function spot(o, c, heroes, dt) {
    c.quiet = max(0, c.quiet - dt); let best = null, to = null; const [mx, my, mz] = mouth(o), v = c.aim ?? { x: o.fx, y: 0, z: o.fz };
    if (c.down > .5) best = { kind: 'up', x: o.x, y: o.y, z: o.z, d: 0 };
    else {
      const reach = C.far[1], glass = panes(mx, my, mz, reach), look = (kind, what, x, y, z, r) => { const dx = x - mx, dy = y - my, dz = z - mz, d = hypot(dx, dy, dz) || .01; if (d - r > reach || best && best.d < d) return; const off = acos(clamp((dx * v.x + dy * v.y + dz * v.z) / d, -1, 1)); if (off > atan2(r, d) + .05 || free(level.solids, mx, my, mz, dx / d, dy / d, dz / d, d, 0) < d - r - .3 || glass.length && free(glass, mx, my, mz, dx / d, dy / d, dz / d, d, 0) < d - .1) return; best = { kind, x, y, z, d }; to = what; };
      for (const q of heroes) if (q !== o && !q.dead && (q.hang || !hidden({ x: mx, y: my, z: mz }, q))) look('mate', q, q.x, chest(q), q.z, .6);
      for (const t of level.things?.list ?? []) if (t.body && !t.fixed && !t.still && t.mass <= C.heavyest) look('thing', t, t.p.x, t.p.y, t.p.z, t.shape === 'box' ? max(...t.size) * .55 : t.r);
    }
    const was = c.target; if (!best) { c.bare += dt; c.target = null; return; }
    const same = was && was.kind === best.kind && (best.kind !== 'mate' || c.on === to), fresh = !same && !(best.kind === 'thing' && c.kind === 'thing' && c.bare < .2); c.target = { kind: best.kind, x: best.x, y: best.y, z: best.z }; c.on = to; c.kind = best.kind; c.bare = 0; // по стенке из коробок прицел едет, а не щёлкает на каждой
    if (fresh && !c.quiet) { c.quiet = .25; say(o, 'lock'); }
  }

  /* ---------- сам чих ---------- */
  // Струя упёрлась в пол впереди: чуть подбрасывает и отдаёт назад. Чем круче вниз, тем сильнее. Опасный пол это пустота
  function bounce(o, x, y, z, d) {
    if (d.y > -.25 || o.low) return 0; const flat = y / -d.y, wall = min(free(level.solids, x, y, z, d.x, d.y, d.z, C.reach[1], 0), heavy(x, y, z, d.x, d.y, d.z, C.reach[1])), t = min(flat > 0 ? flat : 99, wall); if (t >= C.reach[1] || t === flat && peril(level, x + d.x * t, z + d.z * t) <= 0) return 0;
    return (1 - clamp((t - C.reach[0]) / (C.reach[1] - C.reach[0]))) * (-d.y) ** 1.5;
  }
  // Порыв. at: сколько скорости он прибавит тому, кто стоит в этой точке. За стеной и за целым стеклом не дует. hit: во что упёрся (splash) или null
  function gust(o, c) {
    const power = c.ready, down = c.under, d = down ? { x: 0, y: -1, z: 0 } : c.aim ?? { x: o.fx, y: 0, z: o.fz }, dx = d.x, dy = d.y, dz = d.z, x = o.x + dx * .3, y = down ? o.y + .1 : o.y + MOUTH[o.low ? 1 : 0] + dy * .15, z = o.z + dz * .3, under = !down ? 0 : peril(level, o.x, o.z) > 0 ? floorUnder(level, o) : level.things?.floor(o) ?? -Infinity, /* опасный пол это пустота: от него не оттолкнуться */ push = down ? 1 - clamp((o.y - under - C.reach[0]) / (C.reach[1] - C.reach[0])) : 1, range = down ? 2 + 1.6 * power : mix(...C.far, power), most = C.blow * mix(.45, 1, power), glass = panes(x, y, z, range);
    const far = range + .05, round = level.solids.filter(s => x > s.x0 - far && x < s.x1 + far && y > s.y0 - far && y < s.y1 + far && z > s.z0 - far && z < s.z1 + far); // до остальных стен струя не достаёт. Точек в порыве бывает несколько сотен: крошки на столе
    const at = (px, py, pz) => {
      let vx = px - x, vy = py - y, vz = pz - z; const d = hypot(vx, vy, vz) || .001; vx /= d; vy /= d; vz /= d; if (d > range) return { x: 0, y: 0, z: 0, k: 0 };
      const cone = down ? 1 : d < .6 ? 1 : clamp((vx * dx + vy * dy + vz * dz - C.cone[0]) / (C.cone[1] - C.cone[0])); if (!cone || free(round, x, y, z, vx, vy, vz, d, 0) < d - .45 || glass.length && free(glass, x, y, z, vx, vy, vz, d, 0) < d - .1) return { x: 0, y: 0, z: 0, k: 0 };
      const k = soft(cone) * (1 - (d / range) ** 2), v = most * k; // дует вперёд, а к краям чуть врозь; лёгкое поднимает
      return down ? { x: vx * v * .8, y: v * .55 * push, z: vz * v * .8, k } : { x: mix(dx, vx, .5) * v, y: (mix(dy, vy, .5) + .16) * v, z: mix(dz, vz, .5) * v, k };
    };
    const g = { by: o, down, power, push, floor: under, x, y, z, dx, dy, dz, range, at }, dir = [dx, dy, dz], pane = glass.length ? splash(glass, x, y, z, dir, down ? .6 : range, down, true) : null, wall = down ? null : splash(walls(x, y, z, range), x, y, z, dir, range, false, false); g.hit = wall && wall.d < (pane?.d ?? 99) - .15 ? wall : pane; gusts.push(g); return g;
  }
  // Сколько по лучу до тяжёлого предмета: для струи он та же стена. Лёгкое не в счёт, его само сдует
  function heavy(x, y, z, vx, vy, vz, len) { const T = level.things; let least = len; T?.world.intersectionsWithRay({ origin: { x, y, z }, dir: { x: vx, y: vy, z: vz } }, len, true, hit => { const h = hit.collider.handle, t = T.list.find(t => t.id === h || t.extra.includes(h)); if (t && (t.fixed || t.still || t.mass >= 100)) least = min(least, hit.timeOfImpact); return true; }, undefined, THINGS); return least; }
  // Спрятался за тяжёлым: порыв его не достаёт. Лучи идут от рта к груди и к голове, как и сам порыв, поэтому ящик или дрезина у него под ногами не мешают
  function hidden(g, q) { return (q.low ? [.3, .5] : [.6, 1.05]).every(h => { const x = q.x - g.x, y = q.y + h - g.y, z = q.z - g.z, d = hypot(x, y, z) || 1; return heavy(g.x, g.y, g.z, x / d, y / d, z / d, d) < d - .05; }); }
  // Тяжёлое поддаётся хуже: пустая коробка улетает, 150 кг сдвигаются, 600 только вздрагивают
  function things(g, under) {
    for (const t of level.things?.list ?? []) { const b = t.body; if (!b || t.fixed || t.fly || t === under) continue; const p = b.translation(), v = g.at(p.x, p.y, p.z); if (v.k < .02) continue; const m = t.mass * mix(1, C.smash, g.power) / (1 + t.mass / 60), up = t.shape === 'box' ? t.size[1] * .22 : 0;
      b.applyImpulseAtPoint({ x: v.x * m, y: v.y * m, z: v.z * m }, { x: p.x, y: p.y + up, z: p.z }, true); }
  }
  function sneeze(o, heroes) {
    const c = o.chih, g = gust(o, c), p = c.ready, on = o.on?.thing, most = sqrt(2 * C.rise * mix(...C.high, p)), rise = up => { level.things?.kick?.(o, up); Object.assign(o, { vy: up, ground: false, coyote: 0, air: false, slam: false, on: null }); c.fly = true; }; next(c, 'sneeze'); o.sneezed = true;
    if (g.down && g.push < .1) o.vy = max(o.vy, -2); // слишком высоко: чуть притормозил, и всё
    else if (g.down) {
      const up = most * sqrt(g.push); rise(up);
      for (const q of heroes) if (q !== o && !q.hang && !q.dead && !q.seat && abs(q.y - o.y) < .8 && hypot(q.x - o.x, q.z - o.z) < 1.5) { Object.assign(q, { vy: up * .94, ground: false, coyote: 0, air: false, slam: false, on: null, low: false }); say(q, 'blown'); }
    } else {
      const hop = most * bounce(o, g.x, g.y, g.z, { x: g.dx, y: g.dy, z: g.dz }), k = mix(...C.back, p) * (o.low ? .5 : 1); o.vx -= g.dx * k; o.vz -= g.dz * k; if (hop > 2 && hop > o.vy) rise(hop); if (!o.ground) o.loose = max(o.loose ?? 0, .22);
      for (const q of heroes) { if (q === o || q.hang || q.dead) continue; const v = g.at(q.x, q.y + (q.low ? .3 : .6), q.z); if (v.k < .05 || hidden(g, q)) continue; if (q.seat) { say(q, 'blown'); continue; } /* держится за ручку: обдало, но с места не сорвало */ const m = q.low ? .45 : 1; q.vx += v.x * m; q.vz += v.z * m; if (v.k > .25 && !q.low) { q.vy = max(q.vy, 3 + 4.5 * v.k); q.ground = false; q.coyote = 0; q.on = null; q.loose = max(q.loose ?? 0, C.loose * v.k); } say(q, 'blown'); }
    }
    things(g, g.down ? on : null); say(o, g.down ? 'sneezeDown' : 'sneeze');
  }

  // Раз в кадр до stepAll. inputs: { use, aim, tilt, look, down } рядом с x, z и low. use: палец лежит, aim: наклон, tilt: есть ли датчик, look: куда смотрит прицел, down: он в полу у самых ног
  function step(heroes, inputs, dt) {
    if (!dt) return; gusts.length = 0;
    heroes.forEach((o, i) => {
      o.pace = 1; if (!can(o)) return; if (o.dead) { o.chih = null; o.nose = o.wantsNose = false; return; } const q = inputs[i] ?? {}, use = !!q.use; if (use && !o.nose) { o.wantsNose = true; o.noseT = 0; } if (!use) o.wantsNose = false; o.nose = use; o.noseT += dt;
      if (o.ground && !(o.vy > 0)) o.sneezed = false; let c = o.chih; if (c) c.time += dt;
      if (o.seat) { o.wantsNose = false; if (c?.phase === 'tickle') quit(o); o.chih = null; return; } // взялся за ворот или дрезину: палец теперь крутит и качает, а не чешет нос. Слез, а палец ещё лежит: ждём нового касания
      if (c?.fly && o.ground) c.fly = false;
      if (c && !c.fly && (c.phase === 'sneeze' && c.time > C.sneeze || c.phase === 'flop' && c.time > C.flop)) c = o.chih = null;
      if (o.wantsNose && !o.sneezed && !o.slam && !o.hang && !o.grip && (!c || !c.fly && (c.phase === 'sneeze' || c.phase === 'flop') && c.time > C.again && o.noseT < c.time)) { o.wantsNose = false; start(o); c = o.chih; }
      if (!c) return; if (hypot(o.x - c.x, o.z - c.z) > 4) { o.chih = null; return; } c.x = o.x; c.z = o.z; // деда переставили: всё забыл
      if (c.phase === 'tickle') {
        o.wantsNose = false; if (o.asked.includes('up') || o.slam || o.hang) { quit(o); return; }
        if (use) { c.aim = toward(o, q.look, heroes); c.feet = q.down && !o.low ? 0 : c.feet + dt; c.held += dt; hold(o, c, q, dt); if (c.phase === 'tickle') spot(o, c, heroes, dt); }
        else if (!c.itch) { quit(o); return; } // отпустил рано: просто убрал перо
        else if (c.out <= C.grace[c.full ? 1 : 0]) { c.under = c.feet < .12 && !o.low; next(c, 'inhale'); say(o, 'inhale'); } else flop(o);
      } else { c.shake *= exp(-dt * 6); if (c.phase === 'inhale' && c.time >= C.inhale) { if (o.low) c.under = false; sneeze(o, heroes); } }
      const live = c.phase === 'tickle' || c.phase === 'inhale', down = c.phase === 'inhale' ? c.under : live && c.feet < .05; if (live) c.pitch = down ? -1.2 : asin(clamp(c.aim?.y ?? 0, -1, 1)); c.down += ((down ? 1 : 0) - c.down) * (1 - exp(-dt * (live ? 14 : 7))); c.lift = live ? c.lift + (max(0, c.pitch) - c.lift) * (1 - exp(-dt * 10)) : c.lift * exp(-dt * 5);
      if (live && c.held > C.stride) o.hands = false;
      o.pace = !o.ground ? 1 : live ? mix(1, C.pace, soft(clamp((c.held - C.stride) / .3))) : c.phase === 'sneeze' && c.time < .25 ? .3 : c.phase === 'flop' ? .55 : 1;
    });
  }

  // Бот за бородатого: напарник повис рядом, и он сам подходит, щекочет и чихает в такт раскачке. Отдаёт ввод или null, если делать нечего.
  // wish(friend) из zub.js: { x, z, now } куда толкнуть и пора ли
  function helper(wish = q => level.tooth?.wish?.(q) ?? null) {
    let press = false, late = 0, rest = 0; const deep = (o, x, z) => o.y - floorUnder(level, { ...o, x: o.x + x, z: o.z + z }) > .5 || peril(level, o.x + x, o.z + z) < .6; // дальше обрыв или опасный пол
    return function think(me, friend, dt) {
      const w = friend.hang && !friend.dead ? wish(friend) : null, c = me.chih, busy = c?.phase === 'tickle'; rest = max(0, rest - dt); if (!w && !busy) { press = false; return null; }
      const dx = friend.x - me.x, dz = friend.z - me.z, d = hypot(dx, dz) || 1, x = dx / d, z = dz / d, go = { x: 0, z: 0, low: false, use: false, aim: 0, tilt: true, down: false };
      if (!busy) {
        late = 0; press = false; const near = d < 2, step = d > 3.4 ? min(1, (d - 3) * .8) : near ? -.8 : 0; if (step && !deep(me, x * Math.sign(step), z * Math.sign(step))) { go.x = x * step; go.z = z * step; return go; }
        if (d > C.far[1]) return null; if (me.fx * x + me.fz * z < .97) { go.x = x * .2; go.z = z * .2; return go; } if (rest || !me.ground || c) return go; press = true;
      }
      if (!deep(me, x * .5, z * .5)) { go.x = x * .16; go.z = z * .16; } go.use = press; if (!busy) return go;
      go.aim = clamp(-c.mark * 2.6 - c.speed * .25, -1, 1); late += dt; const along = w ? w.x * x + w.z * z : 0, now = w && (w.now && along > .5 || late > 4); if (!w || c.itch && c.ready > .55 && abs(c.mark) < c.zone * .8 && now) { go.use = press = false; rest = .9; }
      return go;
    };
  }
  // Пауза, телефон пропал, деда вернули на место: щекотка прекращается без чиха
  const drop = o => { if (['tickle', 'inhale'].includes(o.chih?.phase)) o.chih = null; o.wantsNose = false; };
  return { step, gusts, helper, drop };
}
