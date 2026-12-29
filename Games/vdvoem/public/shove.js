// Как дед толкает руками. Подошёл к предмету (grab в stuff.js) и ведёт палец на него: руки сами ложатся, и предмет едет перед ним, как тележка.
// Палец повернул: поворачивают вместе, тяжёлое медленнее. Отпустил, отвернулся или прыгнул: руки убрал. Вдвоём сила складывается.
// Шагом движка владеет things.js, здесь только силы и куда при этом идёт дед.
const TAU = Math.PI * 2, G = 30, { min, max, hypot, abs, atan2, sin, cos, exp, sqrt } = Math, clamp = (v, lo, hi) => max(lo, min(hi, v)), wrap = a => a - Math.round(a / TAU) * TAU;
export const HANDS = {
  force: 6000,             // сила одного деда: ящик в 360 кг ещё сдвинет
  hold: [.44, .55],        // от середины тела до предмета, стоя и ползком
  start: .35, ready: .3,   // с какой доли силы начинает и за сколько секунд упирается во всю
  cone: .82, away: 1.4,    // берётся, если подошёл почти прямо, и бросает, когда палец ушёл на столько радиан
  turn: 6, pull: 10,       // поворот с пустой коробкой, рад/с, и как быстро встаёт к предмету по середине
  shift: .42,              // вдвоём стоят плечом к плечу
};
const MAN = 80, FLOOR = .6, HIGH = .8; // выше этого большой шар нависает над головой

export function makeHands({ turned, look, walls, runs }) {
  // Где у предмета поверхность, если смотреть вдоль h: далеко ли от середины и насколько повёрнута грань
  function side(t, q, a) {
    if (t.shape === 'ball') return { deep: t.r > HIGH ? sqrt(t.r ** 2 - (t.r - HIGH) ** 2) : t.r, skew: 0, free: true };
    const list = t.shape === 'box' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map((v, i) => [turned(q, ...v), t.size[i] / 2]) : [[turned(q, 0, 1, 0), t.h / 2]];
    if (t.shape === 'can') { const [ax, ay, az] = list[0][0]; if (abs(ay) > .7) return { deep: t.r, skew: 0, free: true }; let k = wrap(a - atan2(ax, az)); k -= Math.round((k - Math.PI / 2) / Math.PI) * Math.PI; k -= Math.PI / 2; return { deep: t.r / max(.6, cos(k)), skew: k, free: false, lies: true }; }
    let best = null; for (const [[x, , z], half] of list) { if (hypot(x, z) < .7) continue; let k = wrap(a - atan2(x, z)); k -= Math.round(k / Math.PI) * Math.PI; if (!best || abs(k) < abs(best.skew)) best = { deep: half / max(.7, cos(k)), skew: k, free: false }; }
    return best;
  }
  // Какую часть силы съедает трение: 5 кг ничего, 300 кг три четверти
  const need = (t, mass, s) => t.shape === 'ball' || s.lies ? mass / 1400 : (t.rub + FLOOR) / 2 * mass * G / HANDS.force;

  const let_go = o => { o.grip = null; o.load = 0; o.news.push('release'); };

  // Взялся ли: луч по направлению пальца, три высоты и чуть по сторонам
  function reach(o, s, a) {
    const hold = HANDS.hold[+o.low], dx = sin(a), dz = cos(a), far = hold + .05 + hypot(o.vx, o.vz) * .012; let best = null;
    for (const y of o.low ? [.3] : [.35, .65, 1]) for (const k of [0, .26, -.26]) { const hit = look(o.x + dz * k, o.y + y, o.z - dx * k, dx, dz, far); if (hit?.t.grab && hit.t.body && hit.t !== o.on?.thing && (!best || hit.d < best.d - .002)) best = { ...hit, k }; }
    if (!best) return; const { t } = best, p = t.body.translation(), cx = p.x - o.x, cz = p.z - o.z, d = hypot(cx, cz) || 1, straight = (cx * dx + cz * dz) / d, face = -(best.n.x * dx + best.n.z * dz) / (hypot(best.n.x, best.n.z) || 1);
    if (t.shape === 'box' ? straight < .9 && (face < HANDS.cone || best.k && straight < .85) : straight < HANDS.cone) return; // идёт мимо, вскользь или задел угол
    const g = o.grip = { t, a, time: 0, power: HANDS.start, idle: 0, gone: 0, extra: 0, use: 0, was: null, slot: 0, moved: false, hung: 0, effort: 0, stuck: 0, speed: 0, both: false, y: p.y - o.y, vx: o.vx, vz: o.vz, to: 0, s, top: 0, need: 0, roll: 0 }; o.news.push('brace');
    // С разбега предмет сразу подаётся
    const v = t.body.linvel(), m = t.body.mass(), mine = o.vx * dx + o.vz * dz, his = v.x * dx + v.z * dz; if (mine > his) { const j = MAN * .8 * m / (MAN * .8 + m) * (mine - his); t.body.applyImpulse({ x: dx * j, y: 0, z: dz * j }, true); }
  }

  // До шага движка: силы на предметы и скорость деда
  function push(heroes, h) {
    for (const o of heroes) {
      const s = o.push, a = s > .05 ? atan2(o.ix, o.iz) : o.grip?.a ?? 0, g = o.grip;
      if (!g) { if (s > .3 && o.ground && !o.slam && o.hands !== false) reach(o, s, a); continue; }
      g.time += h; const { t } = g; g.air = o.ground ? 0 : (g.air ?? 0) + h; if (!t.body || g.air > .07 || o.vy > 6 || o.slam || o.on?.thing === t || o.hands === false) { let_go(o); continue; }
      g.idle = s < .15 ? g.idle + h : 0; const d = s < .15 ? 0 : wrap(a - g.a); g.gone = abs(d) > HANDS.away ? g.gone + h : 0; if (g.idle > .1 || g.gone > .05 || abs(d) > 2) { let_go(o); continue; }
      // Предмет прижат к стене, а палец смотрит в неё наискосок: едет вдоль стены
      let to = a; if (s >= .15) for (const n of walls(t, sin(g.a), cos(g.a))) { const x = sin(to), z = cos(to), k = x * n.x + z * n.z; if (k < -.01 && k > -.87) to = atan2(x - k * n.x, z - k * n.z); }
      g.to = s < .15 ? 0 : wrap(to - g.a); g.s = s < .15 ? 0 : s; g.power = min(1, g.power + h * (1 - HANDS.start) / HANDS.ready);
    }
    const by = new Map(); for (const o of heroes) if (o.grip) by.set(o.grip.t, [...(by.get(o.grip.t) ?? []), o]); // предмет: кто его держит
    for (const [t, men] of by) {
      const b = t.body, p = b.translation(), q = b.rotation(), v = b.linvel(), w = b.angvel(), m = b.mass(), pair = men.length > 1 && cos(men[0].grip.a - men[1].grip.a) > .5; let twist = 0, spin = 0;
      for (const team of pair ? [men] : men.map(o => [o])) { // толкают в одну сторону: одна тележка на двоих
        const n = team.length, lead = team[0].grip, limit = HANDS.turn / (1 + m / 45 / n), f0 = side(t, q, lead.a); if (!f0) { for (const o of team) o.grip.lost = true; continue; }
        // Грань упёрлась в стену и не поворачивается: дальше не выворачиваем
        const s = team.reduce((k, o) => k + o.grip.s / n, 0), want = team.reduce((k, o) => k + (o.grip.s ? clamp(o.grip.to * 9, -limit, limit) / n : 0), 0), turn = f0.free || abs(f0.skew) < .45 || want * f0.skew < 0 ? want : 0, a = wrap(lead.a + turn * h), hx = sin(a), hz = cos(a), f = side(t, q, a) ?? f0, vl = v.x * hx + v.z * hz, vs = v.x * hz - v.z * hx, share = MAN * n / (MAN * n + m), full = HANDS.force * n * h, room = HANDS.force * h * team.reduce((k, o) => k + (o.grip.s ? o.grip.power : 0), 0);
        // Сколько скорости съели пол и соседи с прошлого шага: столько добавляем, пока хватает силы. Отсюда и усилие
        if (lead.was !== null) { const lost = lead.was - vl; lead.extra = clamp(lead.extra + (lost - lead.extra) * (lost > lead.extra ? .3 : .8), 0, full / m); } else lead.extra = 0;
        const own = need(t, m, f) / n, use = max(min(1, own), lead.use += (min(1, lead.extra * m / full) - lead.use) * (1 - exp(-h * 9))), top = own >= 1 ? 0 : runs[+team[0].low] * s * max(.03, (1 - use) ** 1.5), jl = s && top ? clamp(m * (top + lead.extra - vl), -room * .5, room) : 0; lead.was = s && top ? vl + jl / m : null;
        let slide = 0; for (const o of team) {
          const g = o.grip, far = f.deep + HANDS.hold[+o.low], cx = p.x - o.x, cz = p.z - o.z, mine = -(cx * hz - cz * hx), mate = pair && team.find(k => k !== o); g.along = cx * hx + cz * hz - far;
          if (!mate) g.slot = 0; else if (!g.slot) g.slot = mate.grip.slot ? -mate.grip.slot : mine >= -((p.x - mate.x) * hz - (p.z - mate.z) * hx) ? 1 : -1; // кто левее, тот левее и остаётся
          g.off = -mine + g.slot * min(HANDS.shift, f.deep * .7); g.slide = clamp(-HANDS.pull * g.off, -4, 4) + turn * far; slide += g.slide / n;
          if (g.along > .45 || g.along < -.35 && g.time > .3 || abs(g.off) > 1.1 || abs(p.y - o.y - g.y) > .75) g.lost = true;
        }
        const js = f.free || s ? clamp(m * (slide * share - vs) * .5, -room, room) : 0; b.applyImpulse({ x: hx * jl + hz * js, y: 0, z: hz * jl - hx * js }, true); if (!f.free) { twist += clamp(f.skew * 9, -limit * 1.3, limit * 1.3) + turn; spin++; }
        // Дед держится за предмет: идёт с его скоростью и подстраивается сам
        for (const o of team) { const g = o.grip, mv = clamp(vl + HANDS.pull * g.along, -3, runs[0] * 1.1), ms = clamp(vs - g.slide, -5, 5); g.vx = hx * mv + hz * ms; g.vz = hz * mv - hx * ms; o.fx = hx; o.fz = hz; Object.assign(g, { a, speed: vl, need: use, top, both: pair }); }
      }
      if (spin) { const goal = twist / spin; t.lag = clamp((t.lag ?? 0) + ((t.told ?? w.y) - w.y - (t.lag ?? 0)) * .3, -.4, .4); t.told = goal + t.lag; b.setAngvel({ x: w.x, y: t.told, z: w.z }, true); } else t.told = undefined;
    }
    for (const o of heroes) if (o.grip?.lost) let_go(o);
  }

  // Раз в кадр: что видят анимации, звук и телефон
  function feel(heroes, dt) {
    for (const o of heroes) { const g = o.grip; if (!g) continue;
      const still = g.s && g.power > .8 && g.speed < max(.12, g.top * .15); g.hung = still ? g.hung + dt : 0; const near = 1 - exp(-dt * 9), hung = g.hung > .06;
      if (!g.moved && g.speed > max(.3, g.top * .3) && g.power > .5) { g.moved = true; if (g.t.mass >= 100) o.news.push('budge'); } if (g.moved && hung) { g.moved = false; o.news.push('stall'); }
      g.stuck += ((hung || g.top < .05 && g.s ? 1 : 0) - g.stuck) * near; g.effort += ((hung ? 1 : g.need * (g.s ? 1 : 0)) - g.effort) * near; o.load = g.effort;
      if (g.t.roll && g.t.body) { const w = g.t.body.angvel(); g.roll = (w.x * cos(g.a) - w.z * sin(g.a)) * g.t.r; } else g.roll = 0; }
  }
  return { push, feel, drop: (heroes, t) => { for (const o of heroes) if (o.grip?.t === t) let_go(o); } };
}
