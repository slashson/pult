// Бутылка колы у края стола. Один её качает, и она скатывается обратно. Двое докатывают до угла, она переваливается через край, летит на пол, шлёпается и разливается.
// Здесь только правила. Как выглядит: kola-vid.js, как звучит: news ниже, руки: shove.js, шагом движка владеет things.js.
// Пока стоит на столе, её место это одно число d: на сколько клеток укатилась к краю. За краем это обычный предмет движка, но дедов он не задевает и держать никого не может: на полу не должно быть островка без выхода.
const { min, max, hypot, abs, sin, cos, exp, atan2 } = Math, clamp = (v, a, b) => max(a, min(b, v)), G = 30;
export const KOLA = {
  one: .42, wrong: -.1,     // на столько её подаёт один, и если толкает не к краю, а от края
  speed: 2.5, ready: 3.2,   // как быстро катится вдвоём и как скоро разгоняется
  back: 15, calm: 2.6, home: 2.2, // отпустили: сила, с которой тянет назад, затухание и предел скорости
  shove: 6,                 // с такой скоростью уходит за край: падает не под самый стол, а туда, где её видно сверху
  hold: 99,                 // дед, который всё ещё толкает, стоит у края, пока палец не отпустят или не прыгнет: в азарте держат долго
  show: 2.0,                // столько секунд после касания пола камера ещё смотрит на неё сверху
  gulps: [.55, .95, 1.4, 1.9, 2.5, 3.2, 4.1], // когда булькает после того, как коснулась пола
  full: .30, left: .05,     // какая часть бутылки налита сначала и сколько остаётся
};

// t: запись вещи с полем drop: { x, z, far, spot: [от, до] }. x, z: куда катится (единичный), far: через сколько клеток переваливается, spot: между какими местами вдоль неё можно стоять, чтобы самому не сойти со стола
export function makeKola(t, { R, turned, times, groups, drop, table }) {
  const way = t.drop, r = t.r, A = atan2(way.x, way.z), queue = [], K = { t, news: [], pools: [], d: 0, v: 0, level: KOLA.full, lean: { x: 0, z: 0 }, crush: 0, crushed: 0, age: 0, down: -1, wet: -1, seen: [], before, after, frame, born, bump, fits, box, neck, get out() { return t.fallen; } };
  const say = (e, power = 1, p = t.p) => queue.push({ e, x: p.x, y: p.y, z: p.z, power: clamp(power, 0, 1) });
  let time = 0, was = null, swing = { x: 0, z: 0 }, last = { x: 0, y: 0, z: 0 }, brake = [], rolled = 0, creak = 0, splash = 0, hits = 0, gulp = 0, count = 0;
  t.fits = fits; function fits(a) { return cos(a - A) > .5; } // толкает ли к краю: только тогда напарнику есть смысл прийти

  // Встала на место: и в начале, и после «Всё на место»
  function born() { Object.assign(K, { d: 0, v: 0, level: KOLA.full, crush: 0, crushed: 0, age: 0, down: -1, wet: -1 }); K.lean.x = K.lean.z = swing.x = swing.z = 0; last = { x: 0, y: 0, z: 0 }; K.pools.length = 0; K.seen = []; brake = []; was = null; hits = gulp = count = rolled = 0; t.fallen = false; t.grab = true; }
  const roll = d => { const a = d / r / 2, w = sin(a); return times({ x: way.z * w, y: 0, z: -way.x * w, w: cos(a) }, t.rest); };
  const pushers = heroes => heroes.filter(o => o.grip?.t === t && o.grip.s > 0 && o.grip.power > .6);

  // До шага движка
  function before(heroes, h) {
    for (const b of brake) { const { o } = b; b.t -= h; if (o.push < .1 || o.vy > 1) b.t = 0; if (b.t > 0 && o.ground && o.y > table.y - .5) stop(o); } brake = brake.filter(b => b.t > 0);
    if (!t.body) return; if (t.fallen) { fall(h); return; }
    const team = pushers(heroes), on = team.filter(o => fits(o.grip.a)), two = on.length > 1; time += h; for (const o of heroes) if (o.grip?.t === t && o.grip.spot != null && fits(o.grip.a)) o.grip.spot = clamp(o.grip.spot, ...way.spot);
    const goal = on.length === 1 && team.length === 1 ? KOLA.one * (.72 + .28 * sin(time * 5.2)) : team.length === 1 ? KOLA.wrong : 0; let a;
    if (two) a = (KOLA.speed - K.v) * KOLA.ready; else a = clamp(goal - K.d, -.8, .8) * KOLA.back - K.v * KOLA.calm;
    K.v = clamp(K.v + a * h, -KOLA.home, KOLA.speed); K.d += K.v * h; if (K.d < -.22) { K.d = -.22; K.v = max(0, K.v); }
    rolled += abs(K.v) * h; if (rolled > .62) { rolled = 0; say('kat', abs(K.v) / KOLA.speed); } creak -= h; if (team.length && creak < 0) { creak = .5 + .35 * abs(sin(time * 3.7)); say('skrip', team.length / 2); }
    t.body.setNextKinematicTranslation({ x: t.home.x + way.x * K.d, y: t.home.y, z: t.home.z + way.z * K.d }); t.body.setNextKinematicRotation(roll(K.d)); if (K.d >= way.far) over(on);
  }
  // Дальше держать нечему: она сама. Кто толкал, тот пробегает полшага и останавливается у края, если не прыгает
  function over(team) {
    const b = t.body, p = { x: t.home.x + way.x * K.d, y: t.home.y, z: t.home.z + way.z * K.d }; brake = team.map(o => ({ o, t: KOLA.hold })); K.seen = team.slice(); drop(t); Object.assign(t, { fallen: true, grab: false }); K.age = 0; for (let i = 0; i < b.numColliders(); i++) b.collider(i).setCollisionGroups(groups);
    b.setBodyType(R.RigidBodyType.Dynamic, true); b.setTranslation(p, true); b.setRotation(roll(K.d), true); const v = max(K.v, 1.6); b.setLinvel({ x: way.x * v, y: 0, z: way.z * v }, true); b.setAngvel({ x: way.z * v / r, y: 0, z: -way.x * v / r }, true); was = null; say('sorval', 1, p);
  }
  function stop(o) { const { x0, x1, z0, z1 } = table, near = .75, k = 7; o.vx = clamp(o.vx, min(0, (x0 + near - o.x) * k), max(0, (x1 - near - o.x) * k)); o.vz = clamp(o.vz, min(0, (z0 + near - o.z) * k), max(0, (z1 - near - o.z) * k)); }
  function fall(h) {
    const b = t.body; K.age += h; if (K.wet >= 0) K.wet += h; if (K.down >= 0) { K.down += h; return; } const p = b.translation(), v = b.linvel(); // ещё лежит на самом краю: доваливается сама
    if (p.y > t.home.y - r) { const s = v.x * way.x + v.z * way.z; if (s < KOLA.shove) b.setLinvel({ x: v.x + way.x * 16 * h, y: v.y, z: v.z + way.z * 16 * h }, true); if (K.age > 4) { b.setTranslation({ x: p.x + way.x * 3 * h, y: p.y, z: p.z + way.z * 3 * h }, true); b.wakeUp(); } }
  }
  // После шага: обо что ударилась
  function after(h) {
    if (!t.body || !t.fallen) return; const b = t.body, v = b.linvel(), p = b.translation(), low = p.y < t.home.y - 12; if (was && low) {
      const hit = hypot(v.x - was.x, v.y - was.y + G * h, v.z - was.z); if (hit > 3 && K.age - (K.hitAt ?? -1) > .12) {
        K.hitAt = K.age; hits++; if (K.down < 0) { K.down = 0; K.crush = 1; say('shlep', 1, p); say('pena', 1, p); K.level *= .8; } else say('otskok', hit / 25, p);
        swing.x += sin(hits * 2.4) * min(hit, 24) * .25; swing.z += cos(hits * 2.4) * min(hit, 24) * .25; } }
    if (K.down >= 0 && K.wet < 0 && lowest(b, p) < .4) { K.wet = 0; pool(p.x, p.z, 4); for (let i = 0; i < 4; i++) { const a = i * 1.7 + 1; pool(p.x + sin(a) * 3.6, p.z + cos(a) * 3.6, 1.2 + .5 * (i % 3), .06 + i * .05); } K.level *= .85; } // лужа там, где коснулась пола, а не там, обо что стукнулась по дороге. Дальше катится и булькает: след тянется за ней
    was = { ...v }; if (K.down > .3 && !b.isSleeping()) { const up = turned(b.rotation(), 0, 1, 0), w = b.angvel(); if (abs(up[1]) > .8 && hypot(v.x, v.y, v.z) < 1) b.setAngvel({ x: w.x + 9 * h * 10, y: w.y, z: w.z }, true); const k = 1 - min(1, 1.8 * h); if (p.y < r + .4) { b.setLinvel({ x: v.x * k, y: v.y, z: v.z * k }, true); b.setAngvel({ x: w.x * k, y: w.y * k, z: w.z * k }, true); } } // встала на дно: ложится. На полу катится недолго: мятая
  }
  // Стоит ли кто-то там, куда она возвращается: по самой бутылке, а не кругом вокруг неё, иначе ждала бы тех, кто стоит рядом
  K.taken = o => { const dx = o.x - t.home.x, dz = o.z - t.home.z, on = dx * way.x + dz * way.z, by = dx * way.z - dz * way.x; return o.y < t.home.y + r && o.y + 1.2 > t.home.y - r && abs(on) < r + .6 && abs(by) < t.h / 2 + .6; };
  const lowest = (b, p) => { const up = abs(turned(b.rotation(), 0, 1, 0)[1]); return p.y - up * t.h / 2 - r * Math.sqrt(max(0, 1 - up * up)); };
  function pool(x, z, size, wait = 0) { if (K.pools.length < 12) K.pools.push({ x, z, r: size, age: -wait }); }
  function neck() { const p = t.p, [x, y, z] = turned(t.q, 0, 1, 0), l = t.h / 2; return { x: p.x + x * l, y: p.y + y * l, z: p.z + z * l, way: { x, y, z } }; }
  // Стенка для камеры. Квадрат внутри круга и не катится: дед стоит под круглым боком, и ящик побольше накрывал бы его самого, и камера утыкалась бы ему в затылок
  function box() { const h = [r * .7, t.h / 2, r * .7], e = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].reduce((s, d, i) => turned(t.rest, ...d.map(v => v * h[i])).map((v, k) => s[k] + abs(v)), [0, 0, 0]); return { x0: t.p.x - e[0], x1: t.p.x + e[0], y0: t.p.y - e[1], y1: t.p.y + e[1], z0: t.p.z - e[2], z1: t.p.z + e[2], p: t.p, q: t.rest, e: h }; }
  // Удар вниз рядом: качнулась
  function bump(o) { if (!t.body || t.fallen) return; const l = hypot(o.x - t.p.x, o.z - t.p.z); if (l < 8) { K.v += .9 * (1 - l / 9); say('plesk', .6); } }

  // Раз в кадр: новости, плеск внутри, бульканье и лужи
  function frame(dt) {
    K.news = queue.splice(0); if (!t.body || !dt) return; const b = t.body; t.p = { ...b.translation() }; t.q = { ...b.rotation() }; t.moved = true;
    const v = t.fallen ? b.linvel() : { x: way.x * K.v, y: 0, z: way.z * K.v }, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; let speed = 0;
    for (const k of ['x', 'z']) { const acc = clamp((v[k] - last[k]) / dt, -40, 40), goal = clamp(acc / G, -.7, .7); for (let i = 0; i < n; i++) { swing[k] += ((goal - K.lean[k]) * 95 - swing[k] * 2.1) * h; K.lean[k] = clamp(K.lean[k] + swing[k] * h, -1.1, 1.1); } speed += swing[k] ** 2; } last = { ...v }; t.v = v;
    splash -= dt; if (speed > 1.1 && splash < 0) { splash = .42; say('plesk', Math.sqrt(speed) / 6); }
    if (K.wet >= 0) { while (gulp < KOLA.gulps.length && K.wet > KOLA.gulps[gulp]) { const q = neck(), k = 1 - gulp / KOLA.gulps.length; say('bulk', .35 + .65 * k, q); pool(q.x + q.way.x * (.8 + gulp * .28) + sin(gulp * 2.1) * .7, q.z + q.way.z * (.8 + gulp * .28) + cos(gulp * 2.1) * .7, 1.3 + 1.2 * k); K.level = max(KOLA.left, K.level - .03); gulp++; } }
    for (const q of K.pools) q.age += dt; K.crushed += (K.crush - K.crushed) * (1 - exp(-dt * 30)); 
  }
  // Взгляд вниз ей вслед для тех, кто скинул: камера перегибается через угол и плавно возвращается. Палец на камере или дед ушёл от угла: сразу назад
  const looks = new Map(); K.glance = (o, hand, dt) => {
    let q = looks.get(o); if (!q) { if (!t.fallen || K.age > .5 || !K.seen.includes(o)) return null; looks.set(o, q = { t: 0, k: 0, cam: [0, 0, 0], look: [t.p.x, t.p.y, t.p.z], off: false }); }
    const cx = way.x > 0 ? table.x1 : table.x0, cz = way.z > 0 ? table.z1 : table.z0; if (hand || !t.fallen || o.dead || o.y < table.y - 1 || hypot(o.x - cx, o.z - cz) > 6 || K.age > 5 || K.wet > KOLA.show) q.off = true;
    q.t = clamp(q.t + (q.off ? -dt / .8 : dt / .45), 0, 1); if (q.off && !q.t) { looks.delete(o); return null; } q.k = q.t * q.t * (3 - 2 * q.t);
    const p = t.p, on = (p.x - cx) * way.x + (p.z - cz) * way.z, by = (p.x - cx) * way.z - (p.z - cz) * way.x, d = max(on, 5), e = 1 - exp(-dt * 7); q.cam = [cx, table.y + 11, cz]; [cx + way.x * d + way.z * by, max(p.y, 2), cz + way.z * d - way.x * by].forEach((v, i) => { q.look[i] += (v - q.look[i]) * e; }); return q; };
  return K;
}
