// Идея «Дед-ядро». Один встал в круг, другой взялся за верёвку. Держишь стик, и друг летает вокруг тебя, а крутишь стик по кругу, ещё быстрее. Отпустился вовремя: летит вдоль дорожки и сносит кегли.
// Отпустить может любой из двоих, касанием. Помощь меряет ошибку временем: отпустил на десятую секунды раньше или позже, всё равно полетит к кеглям, ошибся на пол-оборота, улетит за край бумаги. С бота, чиха, удара и просто с разбегу кегли тоже падают.
import { floorUnder } from './sim.js';
import { clamp, free, mix, near, news, wait, walk } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
const { abs, max, min, sin, cos, hypot, exp, atan2, sign, PI } = Math, wrap = a => a - 2 * PI * Math.round(a / 2 / PI);
// Круг, где крутят, конец верёвки, кегля, дорожка. SPIN: сколько рад/с с простым стиком и с круговым, от чего до чего ладони друга от середины круга. MID: от ступней до середины деда, BODY: от ладоней до середины. STOP: дальше камера за летящим не едет
export const RING = { w: 9, r: 1.2 }, GRIP = { u: 2.2, w: 7.7, r: .95 }, PIN = { r: .46, h: 2.3 }, LANE = { u: 4.4, w0: 13, w1: 41 }, SPIN = { calm: 5.8, fast: 8, near: 1.15, far: 2.75 }, MID = .6, BODY = 1.05, FALL = 19, STOP = 28, SLIP = { near: .15, far: .26, turn: .16 }; // SLIP: ошибся во времени на near секунд, и летит мимо всего на turn радиан, на far и больше: летит куда отпустили
export function makeYadro(T) {
  const { X, Z } = T; T.page(-6, 6, 0, 42); const cx = X, cz = Z + RING.w; let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const pins = []; for (let k = 0; k < 4; k++) for (let j = 0; j <= k; j++) pins.push({ i: pins.length, x0: X + (j - k / 2) * 1.9, z0: Z + 29.6 + k * 1.85, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, dx: 0, dz: 1, a: 0, sa: 0, roll: 0, wob: 0, t: 0, state: 'stand', told: false, s: T.solid(0, 0, 0, 0, -400, -399, { keglya: true }) });
  const board = { u: 5, w0: 38.4, w1: 38.8, y0: 4, y1: 6.6 }; T.solid(-board.u - .4, board.u + .4, board.w0, board.w1, board.y0, board.y1 + .3); for (const s of [-1, 1]) T.solid(s > 0 ? board.u : -board.u - .4, s > 0 ? board.u + .4 : -board.u, board.w0, board.w1, 0, board.y0); // щит с лампочками над кеглями, под ним пролетают
  const S = { by: null, fly: null, mode: 'wait', ang: 0, om: 0, r: SPIN.near, t: 0, was: null, wind: 0, way: 1, throws: 0, last: 0, best: 0, rest: 0, luck: 0, pocket: .4, yaw: 0, roll: 0, c: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, lift: 0 }, eyes = new WeakMap(), sneezed = new WeakSet(), slams = [false, false]; let empty = 0, calm = 0, role = null, clock = 0;
  const firm = p => Object.assign(p.s, { x0: p.x - .38, x1: p.x + .38, z0: p.z - .38, z1: p.z + .38, y0: 0, y1: PIN.h }), soft = p => { p.s.y0 = -400; p.s.y1 = -399; }, stand = p => { Object.assign(p, { x: p.x0, y: PIN.h / 2, z: p.z0, vx: 0, vy: 0, vz: 0, a: 0, sa: 0, roll: 0, wob: 0, state: 'stand', told: false }); firm(p); }; pins.forEach(stand);
  const say = (e, q, more) => m.news.push({ e, x: q.x, y: q.y, z: q.z, ...more }), speed = p => hypot(p.vx, p.vz), standing = () => pins.filter(p => p.state === 'stand').length;
  // Удар по кегле: летит в сторону d. Сильный выбивает низ, и она крутится макушкой назад, слабый просто роняет
  function hit(p, dx, dz, v) { const l = hypot(dx, dz) || 1, hard = v > 7; dx /= l; dz /= l; soft(p); const side = (rnd() - .5) * (hard ? 1.1 : .6), ux = dx + dz * side, uz = dz - dx * side; Object.assign(p, { state: 'fly', t: 0, dx: hard ? -ux : ux, dz: hard ? -uz : uz, a: max(p.a, .06), sa: 1.6 + v * (hard ? .55 : .3) * (.6 + rnd() * .8), vx: ux * v * (.5 + rnd() * .4), vz: uz * v * (.5 + rnd() * .4), vy: hard ? 2 + v * .28 * (.5 + rnd()) : 1 }); say('keglya', p, { v, i: p.i }); }
  function drop(o, more) { if (o?.held?.by === m) { o.held = null; Object.assign(o, { on: null, low: false, slam: false, loose: 0, asked: o.asked }, more); } }
  function off(flying = {}) { const a = S.by, b = S.fly; S.by = S.fly = null; S.mode = 'wait'; S.om = 0; S.rest = .9; drop(a, { vx: 0, vz: 0 }); drop(b, flying); } // верёвку бросили, никто никуда не летит
  // Куда тянет помощь: пока стоят все, чуть мимо первой кегли, так валится больше всего. Дальше к той, что ближе к его направлению
  function target(is) { const up = pins.filter(p => p.state === 'stand'), way = (x, z) => atan2(x - S.c.x, z - S.c.z); if (!up.length || up.length === 10) return way(X + S.pocket, Z + 30); return up.map(p => way(p.x, p.z)).sort((a, b) => abs(wrap(is - a)) - abs(wrap(is - b)))[0]; }
  const course = () => { const s = sign(S.om) || 1; return atan2(s * cos(S.ang), -s * sin(S.ang)); }; // куда он полетит, если отпустится сейчас
  // Отпустился. Летит по касательной, а помощь тянет к кеглям: малую ошибку почти прощает, большую оставляет как есть
  function letGo(level) {
    const s = sign(S.om) || 1, a = S.by, o = S.fly, v = abs(S.om) * (S.r + BODY); if (v < 6) { off({ vx: s * cos(S.ang) * v, vz: -s * sin(S.ang) * v, vy: 5, ground: false }); return; }
    const is = course(), to = target(is), e = wrap(is - to), late = abs(e) / abs(S.om), yaw = late < SLIP.far ? to + sign(e) * mix(SLIP.turn * (late / SLIP.near) ** 2, abs(e), clamp((late - SLIP.near) / (SLIP.far - SLIP.near), 0, 1) ** 2) : is, fast = clamp(v, 12, 26); S.yaw = yaw; Object.assign(S.v, { x: sin(yaw) * fast, y: 5.2 + 2.4 * fast / 26, z: cos(yaw) * fast }); S.mode = 'air'; S.t = 0; S.roll = 0; S.throws++; S.good = late < SLIP.far;
    S.by = null; S.thrower = a; drop(a, { vx: -sin(yaw) * 3, vz: -cos(yaw) * 3 }); a?.news.push('buzz:60'); o.news.push('buzz:80'); say('otpustil', S.c, { v: fast });
  }
  const m = {
    name: T.name, T, S, pins, board, done: false, news: news(), spots: [[cx, cz, 0], [X + GRIP.u, Z + GRIP.w, 0]], r: 1.3, paint: () => m.done ? 1 : max(S.best, S.fly || S.mode === 'count' ? 10 - standing() : 0) / 11, // кегли падают, и страница раскрашивается сразу
    step(level, heroes, dt, inputs) {
      m.men = heroes; clock += dt; S.rest = max(0, S.rest - dt); const inside = heroes.map(o => T.on(o, -1, 43, 7.5) && !inoeOf(o)); empty = inside.some(Boolean) || S.fly ? 0 : empty + dt;
      if (empty > 4 && (m.done || S.throws || standing() < 10)) { m.done = false; S.throws = S.best = 0; pins.forEach(stand); }
      // Кто в круге и кто у верёвки
      if (S.fly && (S.fly.held?.by !== m || S.mode === 'spin' && S.by?.held?.by !== m)) off(); // обмен, погиб, другая карта
      if (!S.fly) { const ok = o => inside[heroes.indexOf(o)] && free(o) && o.ground && o.y < .4; if (S.by && !(ok(S.by) && near(S.by, cx, cz, RING.r + .2))) S.by = null; S.by ??= heroes.filter(o => ok(o) && near(o, cx, cz, RING.r)).sort((a, b) => !!a.bot - !!b.bot)[0] ?? null;
        const o = S.by && !(S.rest > 0) && S.mode === 'wait' && heroes.find(o => o !== S.by && ok(o) && near(o, X + GRIP.u, Z + GRIP.w, GRIP.r)); if (o) { for (const q of [o, S.by]) { level.chih?.drop(q); level.tooth?.drop(q); q.held = { by: m, free: true }; q.asked.length = 0; q.news.push('buzz:40'); } Object.assign(S, { fly: o, mode: 'spin', t: 0, om: 0, wind: 0, was: null, lift: 0, ang: atan2(o.x - cx, o.z - cz), r: clamp(hypot(o.x - cx, o.z - cz) - BODY, .7, SPIN.near), luck: (rnd() - .5) * .5, pocket: (rnd() < .5 ? -1 : 1) * .45 }); Object.assign(S.c, { x: o.x, y: o.y + MID, z: o.z }); say('vzyal', S.c); } }
      if (S.mode === 'spin') spin(level, heroes, dt, inputs); else if (S.fly) fly(level, heroes, dt, inputs); else if (S.mode === 'count' || S.mode === 'show') count(dt);
      knock(level, heroes, dt); for (const p of pins) move(p, dt); look(heroes, dt);
    },
    phone(o) { const w = o.z - Z; if (S.fly === o) return S.mode === 'spin' ? { tap: 'Отпустись!', right: ['Целься в кегли', '↑ Отпустись', '↔ Камера'] } : { left: '↔ Подруливай', right: ['Летишь!'] }; if (S.by === o && S.fly) return { left: 'Крути по кругу', right: ['Раскручивай друга', '↑ Отпустить', '↔ Камера'] }; if (!T.on(o, -.5, 24, 7) || inoeOf(o)) return null; return { right: S.by === o ? ['Друг берёт верёвку', '↔ Камера'] : near(o, X + GRIP.u, Z + GRIP.w, 1.6) ? ['Друг встаёт в круг', '↔ Камера'] : ['Один в круг', 'Другой к верёвке', '↔ Камера'] }; },
    look: o => (S.fly === o || S.by === o && S.fly) && S.mode !== 'count' ? { yaw: 0, pitch: .3, speed: 2.4 } : null,
    view(o) { const e = eyes.get(o); return e?.on && !inoeOf(o) ? { on: e.at, floor: e.at.y, up: e.up, to: e.to, back: e.back, wide: 0, mid: e.at.x, quick: .6, slow: .8, live: true, clear: true } : null; },
    // Бот: ты в круге, он берётся за верёвку и отпускается сам, когда разогнали. Ты у верёвки, он идёт в круг и крутит
    bot(me, friend, dt) {
      const level = m.level; if (S.by === me && S.fly) return S.t < .25 ? wait : { x: sin(clock * 8), z: cos(clock * 8) }; if (S.fly === me) { if (S.mode === 'spin' && S.t > 2.2 && abs(S.om) > SPIN.calm * .9) { const is = course(), e = wrap(is - target(is)); if (abs(e - S.luck) < .12 && abs(is) < 1) me.asked.push('up'); } return wait; }
      if (!T.on(friend, -1, 42.5, 8) || inoeOf(friend) || !T.on(me, -1.5, 43, 12)) { role = null; return null; } if (S.fly === friend) return wait; const a = near(friend, cx, cz, 1.7), b = near(friend, X + GRIP.u, Z + GRIP.w, 1.5); if (a && !b || S.by === friend) role = 'letit'; else if (b) role = 'krutit'; role ??= 'letit';
      const [x, z] = role === 'letit' ? [X + GRIP.u + (S.by === friend ? 0 : .9), Z + GRIP.w - (S.by === friend ? 0 : .5)] : [cx, cz]; return walk(level, me, x, z, { hop: false, close: .3 });
    },
    forget(o) { eyes.delete(o); /* вернётся на карту: камера сразу у него */ if (S.by === o || S.fly === o) { const other = S.by === o ? S.fly : S.by; if (other?.held?.by === m) other.held = null; S.by = S.fly = null; S.mode = 'wait'; S.om = 0; S.rest = .9; } },
    sounds: {
      vzyal: (v, e, { tone, rustle }) => { rustle(1500, 800, .14, .3 * v); tone([150, 220], .1, 'triangle', .16 * v); }, vzhuh: (v, e, { rustle }) => rustle(260 + 700 * e.k, 700 + 1900 * e.k, .3 - .12 * e.k, (.12 + .4 * e.k) * v, 0, 1.6),
      otpustil: (v, e, { tone, rustle }) => { rustle(600, 4200, .55, .5 * v); tone([240, 980, 700], .6, 'sine', .15 * v); }, shlep: (v, e, { tone, rustle }) => { tone([150, 62], .16, 'triangle', .4 * v); rustle(900, 300, .22, .4 * v); },
      keglya: (v, e, { tone, rustle }) => { const f = 620 + (e.i * 97) % 340, k = clamp(e.v / 16, .25, 1); tone([f * 1.5, f], .045, 'square', .1 * v * k); tone([f, f * .62], .11, 'triangle', .34 * v * k); rustle(3200, 1500, .04, .3 * v * k); }, stuk: (v, e, { tone }) => tone([360 + (e.i * 71) % 160, 240], .06, 'triangle', .12 * v * clamp(e.v / 8, .2, 1)),
      schet: (v, e, { tone }) => { if (e.all) return; for (let i = 0; i < max(1, e.n); i++) tone(e.n ? [430 + i * 46, 470 + i * 46] : [240, 150], e.n ? .09 : .4, 'triangle', .13 * v, i * .055); }, strayk: (v, e, { tone }) => { for (const [f, w] of [[523, 0], [659, .09], [784, .18], [1046, .29], [1318, .29]]) tone([f, f], .7, 'sine', .15 * v, w); tone([90, 60], .4, 'triangle', .4 * v); },
      vstali: (v, e, { tone }) => tone([420 + e.i * 48, 700 + e.i * 48], .06, 'triangle', .14 * v), vstal: (v, e, { tone }) => tone([260, 430], .1, 'sine', .12 * v), bum: (v, e, { tone, rustle }) => { tone([120, 50], .22, 'triangle', .5 * v); rustle(1800, 300, .3, .5 * v); },
    },
    vid: () => import('./ideya-yadro-vid.js'),
  };
  /* ---------- крутит ---------- */
  function spin(level, heroes, dt, inputs) {
    const a = S.by, o = S.fly, p = inputs?.[heroes.indexOf(a)] ?? wait, j = min(1, hypot(p.x, p.z)); S.t += dt;
    if (a.asked.includes('up') || o.asked.includes('up') && S.t > .3) { letGo(level); if (S.fly) place(o); return; }
    if (j > .35) { const q = atan2(p.x, p.z), d = S.was === null ? 0 : wrap(q - S.was); S.wind += (d / dt - S.wind) * (1 - exp(-dt * 5)); S.was = q; } else { S.was = null; S.wind *= exp(-dt * 6); } // wind: как быстро сам стик ходит по кругу
    const side = abs(S.wind) > 2 ? sign(S.wind) : sign(p.x * cos(S.ang) - p.z * sin(S.ang)) || 1; if (abs(S.om) < .4 && j > .35) S.way = side; const s = abs(S.om) < .4 ? S.way : sign(S.om), fast = S.wind * s > 2.5, against = S.wind * s < -4, top = j < .35 ? 0 : fast ? SPIN.fast : SPIN.calm;
    let v = S.om * s; v += against ? -9 * dt : v < top ? (fast ? 7 : 4.8) * j * dt : -min(v - top, (top ? 1.2 : 1.5) * dt); S.om = v * s; const k = clamp(abs(S.om) / SPIN.fast); S.r += (mix(SPIN.near, SPIN.far, k) - S.r) * (1 - exp(-dt * 5)); S.lift += (clamp((abs(S.om) - 1.8) / 2.6) - S.lift) * (1 - exp(-dt * 8));
    const before = wrap(S.ang + S.way * 0 + s * PI / 2); S.ang = wrap(S.ang + S.om * dt); const now = wrap(S.ang + s * PI / 2); if (before * s < 0 && now * s >= 0 && abs(now) < 1 && k > .12) { say('vzhuh', S.c, { k }); if (k > .5) for (const q of [a, o]) q.news.push('buzz:18'); } // пролетел там, где пора отпускать: свист и толчок в руке, ритм слышно
    const R = S.r + BODY; Object.assign(S.c, { x: cx + sin(S.ang) * R, z: cz + cos(S.ang) * R, y: MID + S.lift * (.75 + .25 * k) }); place(o); Object.assign(a, { x: a.x + (cx - a.x) * (1 - exp(-dt * 12)), z: a.z + (cz - a.z) * (1 - exp(-dt * 12)), vx: 0, vz: 0, vy: 0, fx: sin(S.ang), fz: cos(S.ang), ground: true, low: false, slam: false });
  }
  const place = o => { const s = sign(S.om) || 1, k = S.lift > .5 || S.mode !== 'spin'; Object.assign(o, { x: S.c.x, z: S.c.z, y: max(-20, S.c.y - MID), vx: 0, vy: 0, vz: 0, ground: S.mode === 'spin' && S.lift < .2, low: false, slam: false, air: false, fx: S.mode === 'spin' ? (k ? -sin(S.ang) : s * cos(S.ang)) : sin(S.yaw), fz: S.mode === 'spin' ? (k ? -cos(S.ang) : -s * sin(S.ang)) : cos(S.yaw) }); };
  /* ---------- летит, потом едет на животе ---------- */
  function fly(level, heroes, dt, inputs) {
    const o = S.fly, c = S.c, v = S.v, p = inputs?.[heroes.indexOf(o)] ?? wait; S.t += dt; const side = clamp(p.x * cos(S.yaw) - p.z * sin(S.yaw), -1, 1), fast = hypot(v.x, v.z); if (S.good) { v.x += cos(S.yaw) * side * 11 * dt; v.z -= sin(S.yaw) * side * 11 * dt; } // подруливает самую малость
    const low = floorUnder(level, { ...o, x: c.x, y: c.y + .2, z: c.z }); if (S.mode === 'air') v.y -= FALL * dt; c.x += v.x * dt; c.y += v.y * dt; c.z += v.z * dt;
    if (S.mode === 'air' && c.y < low + .3 && v.y < 0 && low > -1) { c.y = low + .3; if (v.y < -5) { v.y *= -.26; } else v.y = 0; if (!S.landed) say('shlep', c); S.landed = true; if (!v.y) S.mode = 'slide'; o.news.push('buzz:50'); }
    if (S.mode === 'slide') { if (low < c.y - 1) S.mode = 'air'; const k = max(0, 1 - 6.5 * dt / (fast || 1)); v.x *= k; v.z *= k; }
    for (const q of pins) { const dx = q.x - c.x, dz = q.z - c.z, d = hypot(dx, dz); if (q.state === 'stand' && d < PIN.r + .62 && c.y < PIN.h + .3) { hit(q, dx / d * .6 + v.x / (fast || 1), dz / d * .6 + v.z / (fast || 1), max(5, fast)); v.x = v.x * .95 - dx / d * .5; v.z *= .95; o.news.push('buzz:30'); if (!S.struck) { S.struck = true; say('udar', c, { v: fast }); } } else if ((q.state === 'lie' || q.state === 'fly') && d < .8 && c.y < 1 && speed(q) < fast * .5) { q.vx += v.x * .5; q.vz += v.z * .5; q.vy += 2; q.state = 'fly'; } }
    const wall = S.t > .1 && level.solids.find(s => !s.bed && !s.keglya && c.x > s.x0 - .4 && c.x < s.x1 + .4 && c.z > s.z0 - .4 && c.z < s.z1 + .4 && c.y + .1 > s.y0 && c.y - .22 < s.y1 - .1 && s.y1 > low + .4); place(o); const end = why => { S.fly = null; S.mode = 'count'; S.t = 0; S.landed = S.struck = false; drop(o, why); };
    if (wall) { say('bum', c); o.news.push('bounce', 'buzz:90'); end({ x: c.x - v.x * .04, z: c.z - v.z * .04, vx: -v.x * .22, vz: -v.z * .22, vy: 6, ground: false }); } else if (c.y < -1.5) end({ y: c.y, vx: v.x * .6, vz: v.z * .6, vy: v.y, ground: false, loose: .4 }); else if (S.mode === 'slide' && hypot(v.x, v.z) < 1.4 || S.t > 5) { say('vstal', c); end({ y: max(low, c.y - .3), vx: v.x, vz: v.z, vy: 6, ground: false }); }
  }
  /* ---------- сколько упало ---------- */
  function count(dt) {
    S.t += dt; if (S.mode === 'count') { if (S.t < .5 || S.t < 2.6 && pins.some(p => p.state === 'fly' && speed(p) > .7 && p.y > -1)) return; const n = pins.filter(p => p.state !== 'stand' && !p.told).length, all = standing() === 0; for (const p of pins) if (p.state !== 'stand') p.told = true; S.last = n; S.best = max(S.best, 10 - standing()); S.mode = 'show'; S.t = 0; say('schet', { x: X, y: 4, z: Z + 32 }, { n, all, first: S.throws === 1 }); if (all) { m.done = true; say('strayk', { x: X, y: 4, z: Z + 32 }); say('gotovo', { x: X, y: 4, z: Z + 32 }); for (const o of m.men) o.news.push('buzz:90'); } return; }
    if (S.t < 1.3) return; for (const p of pins) if (p.state === 'lie' || p.state === 'fly') { p.state = 'gone'; soft(p); say('sterli', p); } if (!standing() && S.t < 2.6) return; if (!standing()) { S.throws = 0; rise(); } S.mode = 'wait'; S.thrower = null;
  }
  const rise = () => pins.forEach((p, i) => { if (p.state === 'stand') return; Object.assign(p, { x: p.x0, y: PIN.h / 2, z: p.z0, vx: 0, vy: 0, vz: 0, a: 0, sa: 0, state: 'rise', t: -i * .07, told: false }); });
  /* ---------- кегли ---------- */
  // Встаёт, а на её месте дед: поднимает его на макушке, а не вырастает сквозь него
  const lift = (p, h) => { for (const o of m.men ?? []) if (!o.dead && !o.held && !inoeOf(o) && abs(o.x - p.x) < .8 && abs(o.z - p.z) < .8 && o.y > -.5 && o.y < h) Object.assign(o, { y: h, vy: max(o.vy, PIN.h / .4), ground: false, slam: false }); };
  function move(p, dt) {
    p.wob = max(0, p.wob - dt * 1.6); if (p.state === 'rise') { const was = p.t; p.t += dt; if (was < 0 && p.t >= 0) say('vstali', p, { i: p.i }); if (p.t > 0) lift(p, PIN.h * min(1, p.t / .4)); if (p.t > .4) stand(p); return; } if (p.state !== 'fly') return; p.t += dt;
    const on = abs(p.x - X) < 6.1 && p.z > Z - .1 && p.z < Z + 42.1 || p.y < -.5, e = abs(cos(p.a)) * PIN.h / 2 + abs(sin(p.a)) * PIN.r; p.vy -= 32 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.sa * dt;
    if (on && p.y > -.5 && p.y < e) { p.y = e; if (p.vy < -3) { say('stuk', p, { v: -p.vy, i: p.i }); p.vy *= -.34; p.sa *= .7; } else p.vy = 0; const k = exp(-dt * 2.6); p.vx *= k; p.vz *= k; const to = PI * (Math.round(p.a / PI - .5) + .5); /* лежит на боку */ p.sa += ((to - p.a) * 70 - p.sa * 9) * dt; p.roll += speed(p) * dt / PIN.r; if (speed(p) < .25 && abs(p.sa) < .3 && abs(to - p.a) < .1 && !p.vy) { p.state = 'lie'; p.vx = p.vz = p.sa = 0; p.a = to; } }
    if (p.y < -16) { p.state = 'lie'; p.vx = p.vz = 0; return; } const v = speed(p); if (v > 1.4) for (const q of pins) { if (q.state !== 'stand') continue; const dx = q.x - p.x, dz = q.z - p.z, d = hypot(dx, dz); if (d < PIN.r * 2 + .42 * abs(sin(p.a)) && p.y - e < PIN.h - .1) { hit(q, dx / d * .8 + p.vx / v * .5, dz / d * .8 + p.vz / v * .5, max(3.4, v * .8)); p.vx *= .62; p.vz *= .62; } }
  }
  // Кегли валит всё: разбег, чих и удар вниз
  let idle = 0; function knock(level, heroes, dt) {
    heroes.forEach((o, i) => { const land = slams[i] && !o.slam && o.ground; slams[i] = o.slam; if (o.dead || o.held || inoeOf(o)) return; const v = hypot(o.vx, o.vz); for (const p of pins) { if (p.state !== 'stand') continue; const dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz) || .1; if (land && d < 3.4 && o.y < 3) hit(p, dx, dz, 9 - d * 2); else if (o.y < 2 && d < PIN.r + .62 && v > 4.5 && (o.vx * dx + o.vz * dz) / d > 3.6) hit(p, o.vx + dx / d * 3, o.vz + dz / d * 3, v * .95); } });
    for (const g of level.chih?.gusts ?? []) { if (sneezed.has(g)) continue; sneezed.add(g); for (const p of pins) { const dx = p.x - g.x, dz = p.z - g.z, d = hypot(dx, dz) || .1, l = hypot(g.dx, g.dz) || 1; if (p.state === 'stand' && !g.down && d < 8 && (dx * g.dx + dz * g.dz) / d / l > .72) hit(p, g.dx + dx / d * .4, g.dz + dz / d * .4, (13 - d) * (.4 + .6 * g.power)); } }
    if (S.mode !== 'wait' || S.fly) { idle = 0; return; } const loose = pins.some(p => (p.state === 'lie' || p.state === 'fly') && !p.told); idle = loose ? idle + dt : 0; if (idle > 3) { idle = 0; S.throws = 0; rise(); } // сбили просто так: встают снова
  }
  /* ---------- глаза ---------- */
  // Пока крутят, оба смотрят на круг сзади. Потом летящего провожает камера, которая чуть отстаёт, а тот, кто крутил, видит и круг, и кегли
  function look(heroes, dt) {
    for (const o of heroes) { const busy = S.fly === o ? S.mode === 'spin' ? 'krug' : 'pogonya' : S.fly && S.by === o ? 'krug' : S.thrower === o && S.mode !== 'wait' && near(o, cx, cz, 2.6) && !o.dead ? 'vsled' : null; let e = eyes.get(o); if (!busy && !e) continue; if (!e) eyes.set(o, e = { at: { x: o.x, y: 0, z: o.z }, up: 4, to: 1.4, back: 9, on: false, left: 0 }); if (busy && !e.on && e.left <= 0) Object.assign(e.at, { x: o.x, y: 0, z: o.z }); e.left = busy ? (S.mode === 'spin' ? .2 : .7) : e.left - dt; e.on = e.left > 0;
      if (!busy && !e.end && e.was && hypot(o.x - e.was.x, o.z - e.was.z) > 6) Object.assign(e.at, { x: o.x, y: 0, z: o.z }); e.was = { x: o.x, z: o.z }; // пролетел мимо, упал, и его вернули к кругу: камера сразу у него
      if (busy === 'pogonya') e.end = S.c.z > Z + STOP - 2 && abs(S.c.x - X) < 6.5; else if (busy || S.mode === 'spin' || S.mode === 'wait' || S.t > .8) e.end = false; if (e.end) e.left = max(e.left, .9), e.on = true; // долетел до кеглей: камера останавливается перед ними, смотрит, как они валятся, и только потом отъезжает к кругу
      const c = busy === 'krug' ? { x: cx, y: 0, z: cz + 1 } : busy === 'vsled' ? { x: X, y: 0, z: min(cz + 5.6, mix(cz + 1, max(cz, S.c.z), .42)) } /* дальше не едет: иначе он сам остаётся за спиной у камеры, а он уже свободен и бежит */ : e.end ? { x: mix(X, clamp(S.c.x, X - 4, X + 4), .4), y: 0, z: Z + STOP } : busy ? { x: S.c.x, y: max(-1, S.c.y - .9) * .7, z: S.c.z } : { x: o.x, y: max(-1, o.y) * .7, z: o.z }, k = 1 - exp(-dt * (busy === 'krug' ? 5 : busy === 'vsled' ? 3 : busy || e.end ? 6.5 : 4.5)), [up, to, back] = busy === 'krug' ? [5.4, 1.2, 10.4] : busy === 'vsled' ? [6.4, 1, 12.5] : [3.6, 1.3, 7.8]; for (const n of ['x', 'y', 'z']) e.at[n] += (c[n] - e.at[n]) * (n === 'x' && busy === 'pogonya' ? 1 - exp(-dt * (6.5 + abs(S.v.x) * .25)) /* вбок летит через экран, а не вглубь: отставать нельзя */ : k); const q = 1 - exp(-dt * 3.2); e.up += (up - e.up) * q; e.to += (to - e.to) * q; e.back += (back - e.back) * q; }
  }
  // Свист верёвки и шорох живота по бумаге
  let next = 0; m.sing = ({ rustle, loud }) => { const now = performance.now() / 1e3; if (now < next || S.mode !== 'slide') return; next = now + .12; const v = loud(S.c); if (v > .05) rustle(900 + hypot(S.v.x, S.v.z) * 60, 700, .16, .16 * v * clamp(hypot(S.v.x, S.v.z) / 14)); };
  T.sign(T.name, 4.4, 4.4, 2); return m;
}
