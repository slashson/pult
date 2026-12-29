// Слушаются ли пальцы. node Games/kubarem/tools/fingers.mjs   Полминуты, без браузера.
// Настоящего пальца тут нет, есть выдуманный со всеми изъянами живого: дрожит, сползает, отпружинивает, срывается, а правый толкает телефон.
// Рука смотрит на экран с опозданием и толкает ещё раз, если герой бежит не туда. Насколько это похоже на живую руку, покажет только телефон.
// Размеры в px CSS (10 px это 1,6 мм), время в мс, углы в градусах: 0 от зрителя, 90 вправо.
import { Hands, TUNE } from '../public/gestures.js';
const rand = seed => {
  let s = seed % 2147483647 || 1; const u = () => (s = s * 16807 % 2147483647) / 2147483647, n = (m = 0, sd = 1) => m + sd * Math.sqrt(-2 * Math.log(u())) * Math.cos(6.283185 * u());
  return { u, n, in: (a, b) => a + (b - a) * u(), ln: (median, k) => median * Math.exp(n(0, k)), is: p => u() < p, pick: l => l[Math.floor(u() * l.length)] };
};
const R = Math.PI / 180, vec = (deg, l) => [Math.sin(deg * R) * l, -Math.cos(deg * R) * l], len = v => Math.hypot(...v), bend = d => ((d + 180) % 360 + 360) % 360 - 180, angle = (x, up) => Math.atan2(x, up) / R;

/* ---------- живая рука ---------- */
const FLAWS = {
  stroke: 55, first: 48, spread: .34, // длина толчка вслепую: каждый десятый короче 35
  aim: 8, tilt: 7, arc: [170, 420],   // промах от толчка к толчку, привычка вести вбок, дуга большого пальца
  tremor: .5, sensor: .35,            // дрожь и шум стекла
  land: 3.2, off: 4.5,                // пятно касания съезжает, пока палец ложится и пока поднимается
  hook: .4, hookPart: [.05, .2],      // так часто после толчка отпружинивает и на такую долю пути
  creep: 6, drift: 3,                 // лежащий палец сползает к месту покоя и гуляет сам, px в секунду
  jolt: 3, slips: .25, slip: 3,       // правый палец стукнул и сдвинул телефон, палец сорвался по стеклу: раз в секунду и на сколько
};
const worse = k => { const f = { ...FLAWS }; for (const q of ['aim', 'tremor', 'sensor', 'land', 'off', 'creep', 'drift', 'jolt', 'slip']) f[q] *= k; f.hook = Math.min(.9, f.hook * k); f.hookPart = f.hookPart.map(v => v * k); return f; };
// Минута игры: бежит, разворачивается, сворачивает, встаёт и всё время прыгает правым.
// wheel: привык к геймпаду и ведёт палец вокруг середины: чтобы свернуть из «вперёд» вправо, тянет вниз вправо. Остальные толкают туда, куда хотят
function play(seed, k, wheel, out) {
  const r = rand(seed * 7919 + 13), F = worse(k), h = new Hands(), dt = 1000 / r.pick([60, 120]), feel = r.ln(32, .15), tilt = r.n(-6, F.tilt), home = [130, 170], reach = [95, 78], seen = [], phase = [r.in(0, 6), r.in(0, 6)], beat = r.in(8, 12); h.w = 844;
  let p = [...home], on = false, stroke = null, held = 0, goal = null, since = 0, ok = 0, tries = 0, jolt = null, roll = null, off = null, lift = 0, tap = 600, tapped = 0, wrong = 0, right = 0, born = 0, fresh = false;
  const push = (deg, l, t) => { // дотянется не всюду: упёрся, значит поднимет и поставит заново
    let d = deg; if (wheel && on && !fresh && Math.hypot(h.v[0], h.v[1]) > .4) { const [x, y] = vec(angle(h.v[0], h.v[1]), feel), [a, b] = vec(deg, feel); if (Math.hypot(a - x, b - y) < 6) return true; [d, l] = [angle(a - x, y - b), Math.hypot(a - x, b - y)]; }
    d += tilt * Math.cos(d * R) + r.n(0, F.aim); const to = vec(d, l).map((v, i) => Math.max(home[i] - reach[i], Math.min(home[i] + reach[i], p[i] + v)) - p[i]), L = len(to); if (L < Math.min(.55 * l, 30) || Math.abs(bend(angle(to[0], -to[1]) - d)) > 25) return false;
    stroke = { from: [...p], deg: angle(to[0], -to[1]), L, k: (r.is(.8) ? -1 : 1) / r.in(...F.arc), t, T: (70 + 1.5 * L) * Math.exp(r.n(0, .18)) }; return true;
  };
  const lay = t => { p = [home[0] + r.n(0, 14), home[1] + r.n(0, 12)]; roll = { t, by: vec(r.n(180, 70), Math.min(13, r.ln(F.land, .5))) }; on = fresh = true; h.down(1, ...p, t); if (!push(goal.deg, r.ln(F.first, F.spread), t + r.in(0, 40))) push(goal.deg, 20, t); };
  const leave = (t, by) => { off = { t, T: by ? r.in(25, 60) : 40, by: by ?? [0, 0], again: !by, last: ok ? goal?.from : null, bad: 0 }; };
  for (let t = 0; t < 60e3; t += dt) {
    if (t >= since && !stroke && !off) {
      const old = goal, was = old && !old.stop ? old.deg : null, kind = r.u(), deg = was === null ? r.is(.75) ? 0 : r.pick([90, -90, 180, 45, -45]) : kind < .42 ? bend(was + 180) : kind < .7 ? bend(was + r.pick([90, -90])) : 0;
      if (was !== null && kind < .14) { goal = { stop: true, from: was }; since = t + r.in(250, 900); if (on) leave(t, vec(r.in(0, 360), Math.min(16, r.ln(F.off, .55)))); ok = 0; }
      else if (deg === was) since = t + r.in(800, 2500);
      else { goal = { deg, from: was, turn: was === null ? 'старт' : Math.abs(bend(deg - was)) }; since = t + r.in(900, 3200); born = t; ok = tries = wrong = right = 0; if (!on) lay(t); else if (!push(deg, r.ln(F.stroke, F.spread), t)) leave(t); }
    }
    if (t > tap) { tap = t + r.in(500, 2200); jolt = { t, by: vec(r.in(0, 360), Math.min(14, r.ln(F.jolt, .45))), back: r.in(.3, 1) }; const n = h.n; h.down(2, r.in(430, 830), r.in(5, 330), t); tapped++; if (h.n !== n + 1) out.deaf++; h.up(2, t + 60); }
    if (!on) { if (lift && t > lift) { lift = 0; lay(t); } seen.push([t, 0, 0]); continue; }
    if (stroke) {
      const q = Math.min(1, Math.max(0, (t - stroke.t) / stroke.T)), at = stroke.L * q * q * q * (10 - 15 * q + 6 * q * q), [x, y] = vec(stroke.deg + stroke.k * (at - stroke.L) / 2 / R, at); p = [stroke.from[0] + x, stroke.from[1] + y];
      if (q === 1) { if (r.is(F.hook) && stroke.L > 25 && !stroke.hook) stroke = { from: [...p], deg: stroke.deg + 180 + r.n(0, 25), L: Math.min(22, stroke.L * r.in(...F.hookPart)), k: 0, t, T: r.in(60, 140), hook: true }; else { stroke = null; held = t; } }
    } else {
      const to = [home[0] - p[0], home[1] - p[1]], l = len(to); for (const i of [0, 1]) p[i] += (l > 12 ? to[i] / l * F.creep * dt / 1000 : 0) + r.n(0, F.drift) * Math.sqrt(dt / 1000);
      if (r.is(F.slips * dt / 1000)) { const by = vec(r.in(0, 360), r.ln(F.slip, .4)); p[0] += by[0]; p[1] += by[1]; }
    }
    let [x, y] = p; const add = (by, q) => { x += by[0] * q; y += by[1] * q; };
    if (roll) add(roll.by, 1 - Math.exp(-(t - roll.t) / 30)); if (off) add(off.by, Math.min(1, (t - off.t) / off.T));
    if (jolt) { const q = (t - jolt.t) / 45; add(jolt.by, q < 1 ? q : 1 - jolt.back * Math.min(1, (q - 1) / 2)); if (q > 3) { for (const i of [0, 1]) p[i] += jolt.by[i] * (1 - jolt.back); jolt = null; } }
    x += Math.sin(t / 1000 * 6.283 * beat + phase[0]) * F.tremor + r.n(0, F.sensor); y += Math.sin(t / 1000 * 6.9 * beat + phase[1]) * F.tremor + r.n(0, F.sensor);
    if (!r.is(.01)) h.move(1, Math.round(x * 3) / 3, Math.round(y * 3) / 3, t); // изредка событие пропадает
    const [vx, up] = h.v, v = Math.hypot(vx, up), at = v ? angle(vx, up) : 0; seen.push([t, vx, up]); while (seen.length > 1 && seen[1][0] < t - 330) seen.shift(); if (v > 1.001) out.fast++;
    if (off) { if (off.last !== null && v && Math.abs(bend(at - off.last)) > 90) off.bad += dt; if (t - off.t >= off.T) { h.up(1, t); on = false; if (off.again) lift = t + r.in(90, 160); else out.lifts.push(off.bad); off = stroke = jolt = roll = null; } continue; }
    const miss = v ? Math.abs(bend(at - goal.deg)) : 180; if (fresh && v) { fresh = false; out.firsts.push(miss); }
    if (!ok) { if (miss < 45 && v >= .8) { right ||= t; if (t - right >= 60) { ok = t; out.turns.push({ turn: goal.turn, ms: right - born, tries }); } } else right = 0; if (!ok && t + dt >= since) out.turns.push({ turn: goal.turn, ms: 3000, tries: 9 }); }
    else { out.ms += dt; if (v < .8) out.slow += dt; if (v && miss > 60) wrong ||= t; else if (wrong) { if (t - wrong > 40) out.wrong++; wrong = 0; } }
    if (!stroke && t - held > 160 && t < since) { const [st, sx, sup] = seen[0]; if (st > held - 60 && (Math.hypot(sx, sup) < .4 || Math.abs(bend(angle(sx, sup) - goal.deg)) > 24)) { tries++; held = t; if (!push(goal.deg, r.ln(F.stroke * .85, F.spread), t)) leave(t); } }
  }
  out.taps += tapped;
}
export function measure(k = 1, wheel = false, minutes = 200) {
  const out = { turns: [], firsts: [], lifts: [], ms: 0, slow: 0, wrong: 0, taps: 0, deaf: 0, fast: 0 }; for (let i = 1; i <= minutes; i++) play(i, k, wheel, out);
  const q = (l, p) => [...l].sort((a, b) => a - b)[Math.floor(p * (l.length - 1))], of = turn => { const l = out.turns.filter(a => a.turn === turn), ms = l.map(a => a.ms); return { n: l.length, once: l.filter(a => !a.tries).length / l.length * 100, half: q(ms, .5), most: q(ms, .9) }; };
  return { back: of(180), side: of(90), start: of('старт'), wrong: out.wrong / out.ms * 60e3, slow: out.slow / out.ms * 100, first: out.firsts.filter(a => a > 45).length / out.firsts.length * 100, lift: out.lifts.filter(a => a > 20).length / out.lifts.length * 100, taps: out.taps, deaf: out.deaf, fast: out.fast };
}

/* ---------- проверки ---------- */
if (process.argv[1] === import.meta.filename) {
  let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); }, hands = () => Object.assign(new Hands(), { w: 844 }), go = h => h.v.join(), drag = (h, id, a, b, t, ms = 80) => { for (let i = 1; i <= 8; i++) h.move(id, a[0] + (b[0] - a[0]) * i / 8, a[1] + (b[1] - a[1]) * i / 8, t + ms * i / 8); };
  // Две привычки спорят: чем легче разворот у одних, тем чаще он выскакивает у других вместо поворота вбок. Поэтому пороги у них разные
  for (const [name, k, wheel, need] of [
    ['Обычная рука, толкает палец туда, куда хочет', 1, false, { back: 92, side: 94, start: 98, ms: 110, wrong: 1, first: 3, lift: 2 }], ['Обычная рука, водит вокруг середины, как на геймпаде', 1, true, { back: 97, side: 88, start: 98, ms: 110, wrong: 1, first: 3, lift: 2 }],
    ['Рука в полтора раза хуже, толкает', 1.5, false, { back: 87, side: 93, start: 97, ms: 125, wrong: 2, first: 10, lift: 6 }], ['Рука в полтора раза хуже, вокруг середины', 1.5, true, { back: 93, side: 82, start: 97, ms: 125, wrong: 2, first: 10, lift: 6 }],
  ]) {
    const m = measure(k, wheel), p = v => v.toFixed(1), row = a => `${p(a.once)}% из ${a.n}, половина за ${a.half.toFixed(0)} мс, девять из десяти за ${a.most.toFixed(0)}`; console.log(`\n${name}, 200 минут игры`);
    check(`разворот с первого движения, не меньше ${need.back}%`, m.back.once >= need.back, row(m.back)); check(`поворот вбок, не меньше ${need.side}%`, m.side.once >= need.side, row(m.side)); check(`старт с касания, девять из десяти за ${need.ms} мс, из них до 40 палец ещё просто лежит`, m.start.once >= need.start && m.start.most <= need.ms, row(m.start));
    check(`побежал не туда сам, не больше ${need.wrong} в минуту`, m.wrong <= need.wrong, m.wrong.toFixed(2)); check(`первый шаг криво, не больше ${need.first}%`, m.first <= need.first, `${p(m.first)}%`); check(`дёрнулся назад, когда палец подняли, не больше ${need.lift}%`, m.lift <= need.lift, `${p(m.lift)}%`); check('бежит в полную силу', m.slow < 3, `${p(100 - m.slow)}% времени`); check('каждое касание справа это один прыжок', !m.deaf, `${m.taps} касаний`); check('стик не длиннее единицы', !m.fast);
  }
  console.log('\nСлучаи');
  { const r = rand(5); let ran = 0; for (let i = 0; i < 4000; i++) { const h = hands(), by = vec(r.in(0, 360), Math.min(13, r.ln(FLAWS.land, .5))); h.down(1, 150, 180, 0); let go = false; for (let t = 16; t < 600; t += 16) { const q = 1 - Math.exp(-t / 30); h.move(1, 150 + by[0] * q + r.n(0, .6), 180 + by[1] * q + r.n(0, .6), t); go ||= h.v[0] || h.v[1]; } if (go) ran++; } check('коснулся слева и лежит: стоит на месте', ran / 4000 < .02, `побежал сам ${(ran / 40).toFixed(1)}% из 4000 касаний`); }
  { let stops = 0, least = 1; for (let i = 1; i <= 60; i++) { const r = rand(i), h = hands(); let y = 200; h.down(1, 150, y, 0); drag(h, 1, [150, 200], [150, 150], 0); y = 150; for (let t = 100; t < 60e3; t += 16.7) { y += .006 * 16.7 * r.in(0, 2); h.move(1, 150 + r.n(0, .7), Math.min(y, 175) + r.n(0, .7), t); const v = h.v[1]; least = Math.min(least, v); if (v < .5) stops++; } } check('минуту держит вперёд, палец сползает: ни разу не встал', !stops, `самый тихий ход ${least}`); }
  for (const [name, dx, dy, want] of [['вперёд', 0, -30, '0,1'], ['вправо', 30, 0, '1,0'], ['назад', 0, 30, '0,-1'], ['влево', -30, 0, '-1,0']]) { const h = hands(); h.down(1, 150, 180, 0); drag(h, 1, [150, 180], [150 + dx, 180 + dy], 0); check(`толкнул ${name}`, go(h) === want, go(h)); }
  { const h = hands(); h.down(1, 150, 180, 0); drag(h, 1, [150, 180], [154, 140], 0); check('почти прямо это прямо', go(h) === '0,1', go(h)); }
  { const h = hands(); h.down(1, 150, 180, 0); drag(h, 1, [150, 180], [150, 140], 0); drag(h, 1, [150, 140], [182, 172], 400); const [x, up] = h.v; check('бежал вперёд, повёл вокруг середины вправо: бежит вправо', x > .9 && Math.abs(up) < .35, go(h)); }
  { const h = hands(); for (const [id, x] of [[1, 20], [2, 150], [3, 300]]) h.down(id, x, 200, id); const n = h.n; h.down(4, 500, 20, 10); h.down(5, 840, 330, 12); check('слева три пальца, справа два касания: два прыжка', n === 0 && h.n === 2); }
  { const h = hands(); h.down(1, 380, 180, 0); drag(h, 1, [380, 180], [520, 180], 0); check('левый заехал направо: бежит дальше, прыжка нет', go(h) === '1,0' && h.n === 0); h.up(1, 90); h.down(2, 500, 180, 100); drag(h, 2, [500, 180], [300, 180], 100); check('правый заехал налево: один прыжок, бега нет', go(h) === '0,0' && h.n === 1); }
  { const h = hands(); h.down(1, 130, 180, 0); h.down(2, 390, 200, 5); check('левый лежит, правый лёг чуть левее середины: прыжок', h.n === 1); h.up(1, 9); h.up(2, 9); h.down(3, 390, 200, 20); check('один палец там же: это бег', h.n === 1 && h.walker === 3); }
  { const h = hands(); h.down(1, 8, 300, 0); h.down(2, 150, 180, 10); drag(h, 2, [150, 180], [150, 140], 10); check('ладонь лежит у края, ведёт тот, кто двигается', go(h) === '0,1', go(h)); h.up(1, 95); check('ладонь подняли: бег не сбился', go(h) === '0,1'); h.up(2, 99); check('подняли всё: стоит', go(h) === '0,0'); }
  { const h = hands(); h.down(1, 150, 180, 0); drag(h, 1, [150, 180], [150, 140], 0); h.down(2, 700, 200, 400); drag(h, 1, [150, 140], [150, 154], 400, 60); check('правый стукнул, телефон качнулся на 14 px: бег прежний', h.v[1] > .9, go(h)); drag(h, 1, [150, 154], [150, 175], 460, 60); check('а настоящий разворот в тот же миг выходит', go(h) === '0,-1', go(h)); }
  { const h = hands(); h.down(9, 700, 200, 0, true); check('палец лежал с паузы: это не прыжок', h.n === 0); }
  console.log(bad ? `\nНе так: ${bad}` : '\nВсё верно'); process.exitCode = bad ? 1 : 0;
}
