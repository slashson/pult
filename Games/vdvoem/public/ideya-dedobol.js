// Идея «Дедобол», друг против друга. Оба встали на кружки, обоих раздуло, и теперь они два мяча на тарелке, а тарелка стоит на острие карандаша и клонится туда, где тяжелее.
// Разогнался и врезался: друг отлетает, ты встал. Прыгнул и плюхнулся: тарелка подбрасывает того, кто на другом краю. Свалился: отскочил от стола и вернулся, но очко уже не твоё. До трёх.
import { clamp, free, homeward, mix, near, news, soft, wait, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
import { middle } from './ideya-sharik.js';
const { abs, max, min, sin, cos, hypot, exp, atan2, PI } = Math;
// DISH: тарелка, середина, высота, радиус. SPOTS: кружки. GOAL: до скольки. BODY: радиус надутого, меряется между дедами. DESK: стол внизу, от него отскакивают
export const DISH = { w: 20.4, y: 1.3, r: 6.6 }, SPOTS = [{ u: -2.9, w: DISH.w }, { u: 2.9, w: DISH.w }], GOAL = 3, BODY = .95, DESK = -9;
// Мяч: тяга стика, трение, прыжок, удар вниз. Тарелка: пружина K, успокоение C, вес деда LOAD, предел наклона MOST, удар о тарелку KICK
const G = 27, ACC = 17, DRAG = 2.1, HOP = 11.5, SLAM = 30, ROLL = .7, K = 30, C = 4.4, LOAD = 7.6, MOST = .46, KICK = { hop: .045, slam: .085 }, BACK = 1.5; export const FLYBACK = BACK;
export function makeDedobol(T) {
  const { X, Z } = T, CZ = Z + DISH.w, R = DISH.r; T.tabs = [[3, 6.4]]; T.road = 19; T.page(-6, 6, 0, 10.6);
  // Пока не играют, тарелка ровная и по ней ходят: круг из полосок. Когда играют, мячи считает сама идея
  for (let i = 0; i < 13; i++) { const d = (i - 6) * R / 6.5, a = Math.sqrt(max(0, R * R - (abs(d) - .1) ** 2)) * .985; T.solid(-a, a, DISH.w + d - R / 13, DISH.w + d + R / 13, DISH.y - .35, DISH.y); }
  let seed = 41; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const S = { mode: 'wait', t: 0, wait: 0, armed: true, at: [null, null], tilt: { x: 0, z: 0, vx: 0, vz: 0 }, men: [], score: [0, 0], best: 0, won: -1, games: 0, lost: 0 }, yaws = new WeakMap(), spots = SPOTS.map(s => ({ x: X + s.u, z: Z + s.w })); let empty = 0, role = null;
  const say = (e, q, more) => m.news.push({ e, x: q.x, y: q.y, z: q.z, ...more }), page = o => T.on(o, -3, 34, 13) && !inoeOf(o), dish = o => hypot(o.x - X, o.z - CZ) < R + .4 && abs(o.y - DISH.y) < 3, plane = (x, z) => DISH.y + S.tilt.x * (x - X) + S.tilt.z * (z - CZ);
  const put = b => { const o = b.o; Object.assign(o, { x: b.x, y: b.y - middle(b.k), z: b.z, vx: b.vx, vy: 0, vz: b.vz, ground: b.ground && !b.out, on: null, slam: false, falls: 0 }); };
  function drop(b) { const o = b.o; if (o.held?.by !== m) return; const r = hypot(b.x - X, b.z - CZ), k = r > R - .8 || b.out ? (R - 1.4) / (r || 1) : 1; o.held = null; Object.assign(o, { x: X + (b.x - X) * k, y: DISH.y + .02, z: CZ + (b.z - CZ) * k, vx: 0, vy: 0, vz: 0, on: null, ground: true, low: false, slam: false, loose: 0, safe: [{ x: X + (o.kind ? 1.6 : -1.6), y: 0, z: Z + 7 }] }); }
  function stop() { for (const b of S.men) drop(b); S.men = []; S.mode = 'wait'; S.t = S.wait = 0; S.armed = false; }
  function start(level, heroes) {
    S.men = heroes.map(o => { const i = S.at.indexOf(o); level.chih?.drop(o); level.tooth?.drop(o); o.held = { by: m, free: true }; o.asked.length = 0; return { o, i, x: o.x, y: DISH.y + middle(0), z: o.z, vx: 0, vy: 0, vz: 0, k: 0, ground: true, slam: false, out: 0, t: 0, hurt: 9, mind: { t: 0, x: 0, z: 0 } }; });
    m.done = false; Object.assign(S, { mode: 'blow', t: 0, score: [0, 0], won: -1 }); say('naduv', { x: X, y: DISH.y, z: CZ }); for (const o of heroes) o.news.push('buzz:60');
  }
  const m = {
    name: T.name, T, S, unnamed: true, done: false, news: news(), spots: spots.map(s => [s.x, s.z, DISH.y]), r: 1, paint: () => m.done ? 1 : clamp(S.best / 5, 0, .85), middle,
    step(level, heroes, dt, inputs) {
      m.men = heroes; const inside = heroes.map(page); empty = inside.some(Boolean) || S.men.length ? 0 : empty + dt; if (empty > 4 && (m.done || S.best)) { m.done = false; S.best = 0; S.score = [0, 0]; }
      if (S.men.length && S.men.some(b => b.o.held?.by !== m || b.o.dead || !heroes.includes(b.o))) stop(); // обмен, погиб, другая карта
      if (S.mode === 'wait') { spin(dt, []); const ok = o => free(o) && o.ground && abs(o.y - DISH.y) < .4 && page(o); S.at = spots.map(s => heroes.find(o => ok(o) && near(o, s.x, s.z, .95)) ?? null); const both = S.at[0] && S.at[1]; if (!both) S.armed = true; S.wait = both && S.armed ? S.wait + dt : 0; if (S.wait > .3) start(level, heroes); return; }
      S.t += dt; for (const { o } of S.men) { if (o.chih) { level.chih?.drop(o); o.chih = null; } if (o.tooth) level.tooth?.drop(o); } // в матче только толкаются
      if (S.mode === 'blow') { for (const b of S.men) { b.k = soft(clamp(S.t / .5)); b.y = plane(b.x, b.z) + middle(b.k); put(b); b.o.asked.length = 0; } if (S.t > .75) { S.mode = 'play'; S.t = 0; say('svistok', { x: X, y: DISH.y + 2, z: CZ }); } return; }
      if (S.mode === 'down') { const k = 1 - soft(clamp(S.t / .5)); spin(dt, []); for (const b of S.men) { b.k = k; b.vx = b.vz = 0; b.y = plane(b.x, b.z) + middle(k); put(b); b.o.asked.length = 0; } if (S.t > .55) stop(); return; }
      play(level, heroes, dt, inputs);
      if (S.mode === 'end' && S.t > 3 && S.men.every(b => !b.out && b.ground)) { S.mode = 'down'; S.t = 0; say('sduv', { x: X, y: DISH.y + 1, z: CZ }); }
    },
    phone(o) {
      if (inoeOf(o)) return null; const i = S.men.findIndex(b => b.o === o); if (i >= 0) { const [a, b] = [S.score[i], S.score[1 - i]]; return S.mode === 'end' || S.mode === 'down' ? { right: [S.won === i ? 'Победа твоя!' : 'Победил друг', `${a} : ${b}`] } : { left: '↔ Толкай друга', right: [`Ты ${a} : ${b} друг`, '↑ Прыжок', '↓ Плюхнуться'] }; }
      if (!T.on(o, -.5, 28, 8)) return null; return { right: S.at.includes(o) ? ['Теперь друг', 'на второй кружок'] : m.done ? ['Ещё раз? Оба', 'на кружки'] : ['Встаньте оба', 'на кружки'] };
    },
    // Куда повернул пальцем, там камера и стоит, сама не едет: общая заходила бы за спину, а он носится кругами
    look(o, hand) { const q = yaws.get(o); if (!q) return null; q.hand = !!hand; return hand ? null : { yaw: q.yaw, pitch: q.pitch, speed: 5 }; },
    view(o, look) {
      const on = !inoeOf(o) && !o.dead && (S.men.some(b => b.o === o) || dish(o) && o.ground); let q = yaws.get(o); if (!on) { if (q) yaws.delete(o); return null; } const yaw = atan2(look?.x ?? 0, look?.z ?? 1), pitch = -Math.asin(clamp(look?.y ?? -.4, -1, 1)); if (!q) yaws.set(o, q = { yaw, pitch: .44, hand: false, was: yaw, tip: pitch });
      if (q.hand) { q.yaw += atan2(sin(yaw - q.was), cos(yaw - q.was)); q.pitch = clamp(q.pitch + pitch - q.tip, .12, .95); } q.was = yaw; q.tip = pitch; const x = sin(q.yaw), z = cos(q.yaw); // под пальцем берём только сам поворот, поэтому без скачков
      return { at: [X - x * .8, DISH.y - .2, CZ - z * .8], from: [-x, .28 + q.pitch * .95, -z], fit: R * 2 + 2.4, least: 15.8, quick: .6, slow: .8 };
    },
    // Бот играет всерьёз, но с задержкой и чуть мимо
    bot(me, friend, dt) {
      const b = S.men.find(b => b.o === me); if (b) return S.mode === 'play' ? brain(b, S.men.find(q => q !== b), dt) : wait; const level = m.level, gone = !page(friend); if (gone || !T.on(me, -3, 34, 13)) role = null; const away = gone || role === null && T.w(friend) < DISH.w - R - 1;
      // Друг ушёл с тарелки: сперва прыгает обратно на листок, а оттуда догоняет, как везде. Напрямик к другу он каждый раз падал мимо листка
      if (away) return me.y < -2 || !T.on(me, -3, 34, 13) ? null : T.on(me, 9.9, 34, 13) ? walk(level, me, X + clamp((me.x - X) * .4, -3, 3), Z + 8.4, { close: .3 }) : gone ? homeward(level, me, T) : null; if (!T.on(me, -3, 34, 13)) return null;
      const i = spots.findIndex(s => near(friend, s.x, s.z, 1.3)); if (i >= 0) role = 1 - i; else role ??= near(friend, spots[0].x, spots[0].z, 3.4) ? 1 : 0; const s = spots[role]; return walk(level, me, s.x, s.z, { close: .25 });
    },
    forget(o) { yaws.delete(o); if (S.men.some(b => b.o === o)) stop(); S.at = S.at.map(q => q === o ? null : q); },
    sounds: {
      naduv: (v, e, { tone, rustle }) => { rustle(500, 2600, .5, .45 * v); tone([140, 420], .5, 'sine', .14 * v); }, svistok: (v, e, { tone }) => { tone([2100, 2180], .16, 'square', .05 * v); tone([2100, 2180], .3, 'square', .05 * v, .2); },
      pryg: (v, e, { tone }) => tone([210, 430], .13, 'sine', .15 * v), boing: (v, e, { tone, rustle }) => { const k = min(1, e.k / 12); tone([150 + 60 * k, 90], .1, 'triangle', (.2 + .25 * k) * v); tone([330, 560, 300, 470], .34, 'sine', (.07 + .12 * k) * v, .02); rustle(900, 300, .08, .3 * k * v); },
      plyuh: (v, e, { tone, rustle }) => { tone([120, 46], .24, 'sine', .5 * v); rustle(700, 160, .22, .5 * v); tone([1350, 1300], .5, 'sine', .035 * v, .02); }, shlep: (v, e, { tone }) => tone([170, 80], .1, 'triangle', .2 * v),
      upal: (v, e, { tone }) => tone([980, 240], .8, 'sine', .1 * v), bomm: (v, e, { tone, rustle }) => { tone([90, 40], .3, 'sine', .55 * v); tone([240, 700], .4, 'sine', .12 * v, .04); rustle(500, 120, .25, .4 * v); }, ochko: (v, e, { tone }) => { tone([784, 784], .14, 'triangle', .16 * v); tone([1046, 1046], .3, 'triangle', .16 * v, .12); },
      final: (v, e, { tone }) => { for (const [f, w] of [[523, 0], [523, .12], [523, .24], [698, .36], [880, .52], [1046, .68]]) tone([f, f], w > .5 ? .7 : .2, 'triangle', .16 * v, w); }, sduv: (v, e, { tone, rustle }) => { rustle(2600, 500, .5, .35 * v); tone([420, 140], .5, 'sine', .1 * v); },
    },
    vid: () => import('./ideya-dedobol-vid.js'),
  };
  /* ---------- тарелка на острие ---------- */
  function spin(dt, men) { const q = S.tilt; let fx = 0, fz = 0; for (const b of men) if (b.ground && !b.out) { fx -= (b.x - X) / R * LOAD; fz -= (b.z - CZ) / R * LOAD; } q.vx += (fx - K * q.x - C * q.vx) * dt; q.vz += (fz - K * q.z - C * q.vz) * dt; q.x += q.vx * dt; q.z += q.vz * dt; const l = hypot(q.x, q.z); if (l > MOST) { const nx = q.x / l, nz = q.z / l, v = q.vx * nx + q.vz * nz; q.x = nx * MOST; q.z = nz * MOST; if (v > 0) { q.vx -= nx * v * 1.3; q.vz -= nz * v * 1.3; } } if (!men.length && abs(q.x) + abs(q.z) + abs(q.vx) + abs(q.vz) < .002) q.x = q.z = q.vx = q.vz = 0; }
  /* ---------- два мяча ---------- */
  function play(level, heroes, dt, inputs) {
    spin(dt, S.men); const q = S.tilt, over = S.mode === 'end';
    for (const [i, b] of S.men.entries()) {
      const o = b.o; b.t += dt; b.hurt += dt; if (b.out === 2) { back(b); put(b); o.asked.length = 0; continue; }
      let a = b.out ? wait : inputs?.[heroes.indexOf(o)] ?? wait; if (over) { a = S.won === i ? { x: clamp((X - b.x) * .5, -1, 1), z: clamp((CZ - b.z) * .5, -1, 1) } : wait; o.asked.length = 0; if (S.won === i && b.ground && !b.out && b.t > .5 && S.t < 2.3) o.asked.push('up'); }
      const l = max(1, hypot(a.x ?? 0, a.z ?? 0)), ax = (a.x ?? 0) / l, az = (a.z ?? 0) / l, foot = plane(b.x, b.z) + middle(b.k), low = b.y - foot < .32 && !b.out;
      for (let n = o.asked.length; n--;) { const w = o.asked[n]; o.asked.splice(n, 1); if (w === 'up' && low && b.t > .16) { b.vy = max(0, q.vx * (b.x - X) + q.vz * (b.z - CZ)) + HOP; b.y = max(b.y, foot + .01); b.ground = false; b.slam = false; b.t = 0; say('pryg', b); o.news.push('buzz:15'); } else if (w === 'down' && !low && !b.slam && !b.out) { b.slam = true; b.vy = min(b.vy, -12); } }
      const on = b.ground && !b.out; b.vx += ((ax * ACC) * (on ? 1 : .45) - (on ? G * ROLL * q.x : 0) - DRAG * (on ? 1 : .35) * b.vx) * dt; b.vz += ((az * ACC) * (on ? 1 : .45) - (on ? G * ROLL * q.z : 0) - DRAG * (on ? 1 : .35) * b.vz) * dt;
      b.vy = max(-SLAM, b.vy - (b.slam ? 95 : G) * dt); b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      const dx = b.x - X, dz = b.z - CZ, r = hypot(dx, dz), floor = plane(b.x, b.z) + middle(b.k), vp = q.vx * dx + q.vz * dz + q.x * b.vx + q.z * b.vz;
      if (!b.out && r < R + .12 && b.y <= floor && b.y > floor - 1.3) { const hit = vp - b.vy, was = b.ground; b.y = floor; if (!was && hit > 3) { const w = b.slam ? KICK.slam : KICK.hop; q.vx -= dx / R * hit * w; q.vz -= dz / R * hit * w; b.vy = vp + hit * (b.slam ? .1 : .27); say(b.slam ? 'plyuh' : 'shlep', { x: b.x, y: floor - middle(b.k), z: b.z }, { k: hit, i }); if (b.slam) wave(b, i); b.slam = false; } else b.vy = vp; b.ground = true; } else if (b.y > floor + .06 || r >= R + .12) b.ground = false;
      if (!b.out && r >= R + .12 && b.y < floor - .55) { b.out = 1; b.t = 0; b.slam = false; say('upal', b, { i }); o.news.push('buzz:120'); if (S.mode === 'play') { const w = 1 - i; S.score[w]++; S.best = max(S.best, S.score[0] + S.score[1]); say('ochko', { x: X, y: DISH.y + 2, z: CZ }, { i: w }); S.men[w].o.news.push('buzz:30'); if (S.score[w] >= GOAL) { S.mode = 'end'; S.t = 0; S.won = w; S.games++; if (!S.men[1 - w].o.bot) S.lost++; else S.lost = 0; m.done = true; say('final', { x: X, y: DISH.y + 3, z: CZ }, { i: w }); } } }
      if (b.out === 1 && b.y < DESK + BODY) { b.out = 2; b.t = 0; b.y = DESK + BODY; say('bomm', b); const f = S.men[1 - i], fx = f.x - X, fz = f.z - CZ, fl = hypot(fx, fz), side = fl > .8 && !f.out ? [-fx / fl, -fz / fl] : [b.i ? 1 : -1, 0], w = hypot(dx, dz) || 1; b.from = { x: b.x, z: b.z }; b.by = { x: X + dx / w * (R + 1.9), z: CZ + dz / w * (R + 1.9) }; b.to = { x: X + side[0] * 3, z: CZ + side[1] * 3 }; }
      const go = hypot(ax, az); if (go > .15) { const w = atan2(ax, az), was = atan2(o.fx, o.fz), d = atan2(sin(w - was), cos(w - was)), k = was + d * (1 - exp(-dt * 9)); o.fx = sin(k); o.fz = cos(k); } put(b);
    }
    const [a, b] = S.men; if (a.out || b.out) return; const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = hypot(dx, dy, dz) || .01; if (d >= BODY * 2) return;
    // Столкнулись: кто быстрее шёл, тот отдаёт ход другому. Плюс пружина: оба ведь мячи
    const n = [dx / d, dy / d, dz / d], v = (a.vx - b.vx) * n[0] + (a.vy - b.vy) * n[1] + (a.vz - b.vz) * n[2], half = (BODY * 2 - d) / 2; for (const [c, s] of [[a, -1], [b, 1]]) { c.x += n[0] * half * s; c.y += max(0, n[1] * half * s); c.z += n[2] * half * s; } if (v <= 0) return;
    const j = v * .95 + min(3.4, v * .42), pa = max(0, a.vx * n[0] + a.vz * n[2]), pb = max(0, -b.vx * n[0] - b.vz * n[2]), sum = pa + pb || 1; // pa, pb: кто насколько сам бежал навстречу
    a.vx -= n[0] * j * (.55 + .9 * pb / sum); a.vz -= n[2] * j * (.55 + .9 * pb / sum); b.vx += n[0] * j * (.55 + .9 * pa / sum); b.vz += n[2] * j * (.55 + .9 * pa / sum); a.vy -= n[1] * j; b.vy += n[1] * j;
    if (v > 2.4) { for (const [c, p] of [[a, pb], [b, pa]]) if (c.ground) { c.vy = max(c.vy, 1.4 + p * .42); c.ground = false; } a.hurt = b.hurt = 0; say('boing', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }, { k: v }); for (const c of [a, b]) c.o.news.push(v > 7 ? 'buzz:50' : 'buzz:20'); } put(a); put(b);
  }
  // Плюхнулся рядом: другого сносит от него
  function wave(b, i) { const c = S.men[1 - i]; b.o.news.push('buzz:60'); if (c.out || !c.ground) return; const dx = c.x - b.x, dz = c.z - b.z, d = hypot(dx, dz) || 1; if (d > 5) return; const k = 7.5 * (1 - d / 6.4); c.vx += dx / d * k; c.vz += dz / d * k; c.vy = max(c.vy, 3.5 * (1 - d / 6)); c.ground = false; c.hurt = 0; }
  // Отскочил от стола: летит снаружи мимо края и садится подальше от друга
  function back(b) { const t = b.t, to = plane(b.to.x, b.to.z) + middle(b.k), y0 = DESK + BODY, g = 40, v = (to - y0 + g / 2 * BACK * BACK) / BACK, k = clamp(t / BACK), rise = soft(clamp(k / .34)), over = soft(clamp((k - .34) / .66)), was = { x: b.x, y: b.y, z: b.z }; b.y = y0 + v * t - g / 2 * t * t; b.x = mix(mix(b.from.x, b.by.x, rise), b.to.x, over); b.z = mix(mix(b.from.z, b.by.z, rise), b.to.z, over); b.vx = (b.x - was.x) * 100; b.vz = (b.z - was.z) * 100; b.vy = v - g * t; if (k >= 1) Object.assign(b, { out: 0, t: 1, ground: false, slam: false, x: b.to.x, z: b.to.z, y: to + .05, vx: 0, vz: 0, vy: max(-14, b.vy) }); }
  /* ---------- бот ---------- */
  function brain(b, q, dt) {
    const B = b.mind; B.t -= dt; if (B.t > 0) return { x: B.x, z: B.z, low: false }; const easy = clamp(S.lost * .12, 0, .3); B.t = .15 + rnd() * .16 + easy * .3; const bx = b.x - X, bz = b.z - CZ, br = hypot(bx, bz) || 1, qx = q.x - X, qz = q.z - CZ, qr = hypot(qx, qz) || 1; let x, z;
    if (q.out || q.k < .9) { const l = max(1.4, br); x = -bx / l; z = -bz / l; }
    else {
      const px = q.x + q.vx * .2 - b.x, pz = q.z + q.vz * .2 - b.z, d = hypot(px, pz) || 1, push = (px * qx + pz * qz) / d / qr, v = ((b.vx - q.vx) * px + (b.vz - q.vz) * pz) / d; // push: полетит ли он от меня к краю
      if (br > R - 1.8 && qr < br) { x = -bx / br; z = -bz / br; } else if (push > .1 || qr < 1.5) { x = px / d; z = pz / d; } else { const gx = qx * .3 - bx, gz = qz * .3 - bz, l = hypot(gx, gz) || 1; x = gx / l; z = gz / l; } // сам у края: к середине. Толкать не туда: сперва встать между ним и серединой
      if (d < 3.3 && -((q.vx * px + q.vz * pz) / d) > 4 && rnd() < .3) b.o.asked.push('up'); if (!b.ground && b.y > q.y + 1 && d < 2.8 && rnd() < .7) b.o.asked.push('down'); else if (b.ground && d > 2.2 && d < 4.4 && v > 3 && rnd() < .09) b.o.asked.push('up');
      const turn = (rnd() - .5) * (.7 + easy * 2), c = cos(turn), s = sin(turn); [x, z] = [x * c - z * s, x * s + z * c];
    }
    B.x = x * (.88 - easy * .6); B.z = z * (.88 - easy * .6); return { x: B.x, z: B.z, low: false };
  }
  T.sign(T.name, 4.2, 3.2, 7); return m;
}
