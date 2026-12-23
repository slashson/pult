// Правила и физика без экрана: их же гоняет tools/solve.mjs. Состояние целиком в s, шаг всегда 1/60 секунды.
export const T = 60, W = 52, H = 70, LEN = 320, DT = 1 / 60;
const RUN = 370, JUMP = Math.sqrt(2 * 2400 * 190), TOP = 1700, GRAB = 78;
const CLOTH = H * .55; // на какой высоте к носку пришита нитка
export const ORBIT = 240, SPIN = 4.2, CRATE = 104, SAW = 150, TOASTER = 180; // радиус раскрутки, самая быстрая раскрутка (рад/с), кубик, половина качелей, тостер
const FLY = 1500; // тяготение в полёте с вертушки или из тостера: летят дольше и плавнее, чем прыгают
export const CRUMBLE = .7, BAKE = 3; // печенье держит столько секунд, а через столько снова целое
const TILT = .4; // дальше качели не наклоняются

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);
const wave = (t, period, phase = 0) => { const p = ((t / period + phase) % 1 + 1) % 1; return p < .5 ? p * 2 : 2 - p * 2; }; // 0 → 1 → 0 ровным ходом
const soft = k => k * k * (3 - 2 * k);

export const moverAt = (h, t) => { const k = h.period ? soft(wave(t, h.period, h.phase)) : 0; return [h.x + (h.dx ?? 0) * k, h.y + (h.dy ?? 0) * k]; };
export const hookAt = (level, s, i, t = s.t) => { const h = level.hooks[i]; if (!h.ride) return moverAt(h, t); const { k } = s.rides[i]; return [h.x + h.dx * k, h.y + h.dy * k]; }; // канатка едет не по часам, а когда за неё схватились
export const robotAt = (r, t) => { const long = 2 * (r.x2 - r.x1) / r.speed, p = ((t / long + (r.phase ?? 0)) % 1 + 1) % 1; return { x: r.x1 + (r.x2 - r.x1) * wave(t, long, r.phase), y: r.y, w: 150, h: 48, dir: p < .5 ? 1 : -1 }; };
export const gustAt = (level, t) => { if (!level.gust) return 1; const [on, off] = level.gust, p = t % (on + off); return clamp(Math.min(p / .35, (on - p) / .35), 0, 1); };
export const sawAt = (level, s, i, x) => level.saws[i].y + Math.tan(s.saws[i].a) * (x - level.saws[i].x); // высота доски в точке x

export function createSim(level) {
  const s = { t: 0, socks: [], cp: -1, seen: level.spools.map(() => 0), taken: level.buttons.map(() => false), open: [0, 0, 0], down: level.plates.map(() => false), dead: 0, falls: 0, won: false, ready: 0, hoover: null, chasing: false, flood: null, taut: 0, turn: level.hooks.map(() => 0) };
  place(level, s); return s;
}
const fresh = (x, y) => ({ x, y, vx: 0, vy: 0, on: 'floor', coyote: 0, wish: 0, was: false, hook: -1, grip: false, rest: 0, yank: 0, face: 1, px: x, py: y, walk: 0, orb: false, ang: 0, om: 0, r: 0, fly: false });
function place(level, s) {
  const p = s.cp < 0 ? level.start : level.spools[s.cp];
  s.socks = [fresh(p.x - 32, p.y), fresh(p.x + 32, p.y)];
  s.rides = level.hooks.map(() => ({ k: 0, v: 0, free: 0 })); s.toast = level.toasters.map(() => 0); s.saws = level.saws.map(() => ({ a: 0, w: 0 })); s.cookies = level.cookies.map(() => 0);
  s.crates = level.crates.map(c => ({ x: c.x, y: c.y, vy: 0, px: c.x, py: c.y, wet: false }));
  if (level.chase) { s.hoover = p.x - (s.cp < 0 ? 1100 : 640); s.chasing = s.cp >= 0; }
  if (level.flood) s.flood = s.cp < 0 ? null : p.y + 600;
}
const copy = list => list.map(v => ({ ...v }));
export const clone = s => ({ ...s, socks: copy(s.socks), seen: [...s.seen], taken: [...s.taken], open: [...s.open], down: [...s.down], turn: [...s.turn], rides: copy(s.rides), toast: [...s.toast], saws: copy(s.saws), cookies: [...s.cookies], crates: copy(s.crates) });
export const held = a => a.hook >= 0 || a.grip; // держится и с места не сдвинется
export const stands = a => a.on !== null; // on бывает номером полки, и у первой он 0: проверять просто a.on нельзя
export const hand = a => [a.x, a.y - CLOTH];

const DOOR = { a: 0, b: 1, c: 2 }, BRIDGE = { A: 0, B: 1, C: 2 };
const solid = (level, s, c, r) => { const ch = level.at(c, r); return ch === '#' || ch === 'w' || ch in DOOR && s.open[DOOR[ch]] < .5; };
const shelf = (level, s, c, r) => { const ch = level.at(c, r); return ch === '=' || ch in BRIDGE && s.open[BRIDGE[ch]] > .5; };
const hits = (level, s, x, y, w = W, h = H) => {
  const c1 = Math.floor((x - w / 2 + .01) / T), c2 = Math.floor((x + w / 2 - .01) / T), r1 = Math.floor((y - h + .01) / T), r2 = Math.floor((y - .01) / T);
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) if (solid(level, s, c, r)) return true;
  return false;
};

// Сдвиг вбок. Чуть не дотянул до края: ставим на край
function slide(level, s, a, dx) {
  if (!dx) return;
  if (!hits(level, s, a.x + dx, a.y)) { a.x += dx; return; }
  if (a.vy >= -200) { const top = Math.floor((a.y - .01) / T) * T; if (a.y - top <= 20 && !hits(level, s, a.x + dx, top)) { a.y = top; a.x += dx; return; } }
  const step = Math.sign(dx); for (let n = Math.abs(dx); n > 0; n--) { if (hits(level, s, a.x + step, a.y)) break; a.x += step; }
  a.vx = 0;
}
// Кубики: упёрся сбоку и толкаешь. Один двигает медленно, вдвоём вдвое быстрее
function push(level, s, a, say) {
  for (const c of s.crates) {
    const gap = W / 2 + CRATE / 2, d = c.x - a.x; if (Math.abs(d) >= gap || a.y <= c.y - CRATE + 16 || a.y - H >= c.y - 6) continue;
    const way = Math.sign(d) || 1, need = gap - Math.abs(d), can = held(a) || a.orb ? 0 : Math.min(need, (c.wet ? 230 : 165) * DT);
    const free = n => !hits(level, s, c.x + way * n, c.y, CRATE, CRATE) && !s.crates.some(q => q !== c && Math.abs(q.x - c.x - way * n) < CRATE && Math.abs(q.y - c.y) < CRATE - 4);
    if (can > .2 && a.vx * way > 20 && free(can)) { c.x += way * can; if (!c.moved) say('push', { x: c.x, y: c.y }); c.moved = .25; }
    const x = c.x - way * gap; if (!hits(level, s, x, a.y)) a.x = x; a.vx = clamp(a.vx, way > 0 ? -TOP : -165, way > 0 ? 165 : TOP);
  }
}
function crates(level, s, events) {
  s.crates.forEach((c, i) => {
    c.px = c.x; c.py = c.y; c.moved = Math.max(0, (c.moved ?? 0) - DT);
    const ch = [-.4, .4].map(k => Math.floor((c.x + CRATE * k) / T)), r = Math.floor((c.y - 2) / T), pool = ch.some(q => level.at(q, r) === '~') ? (() => { let top = r; while (level.at(ch.find(q => level.at(q, r) === '~'), top - 1) === '~') top--; return top * T + 16; })() : Infinity, line = Math.min(pool, s.flood ?? Infinity), deep = c.y - line;
    const wet = deep > 0; if (wet && !c.wet && c.vy > 200) events.push({ name: 'splash', x: c.x, y: line }); c.wet = wet;
    c.vy += 2400 * (level.g ?? 1) * DT; if (wet) c.vy = (c.vy - Math.min(deep, CRATE) / (CRATE * .5) * 2400 * (level.g ?? 1) * DT) * (1 - 3.2 * DT);
    c.vy = clamp(c.vy, -500, 1100); const dy = c.vy * DT;
    if (!hits(level, s, c.x, c.y + dy, CRATE, CRATE)) c.y += dy; else { if (dy > 0) c.y = Math.floor((c.y + dy - .01) / T) * T; c.vy = 0; if (hits(level, s, c.x, c.y, CRATE, CRATE)) c.y = c.py; }
    if (c.y > level.rows * T + 400) Object.assign(c, { x: level.crates[i].x, y: level.crates[i].y, px: level.crates[i].x, py: level.crates[i].y, vy: 0, wet: false }); // уронили в пропасть: появляется на своём месте
  });
}

/* ---------- полёт ---------- */
const flight = (q, to, time, g) => [(to[0] - q.x) / time, (to[1] - q.y) / time - g * (time + DT) / 2];
// Время полёта. На полку выше себя надо прийти сверху, иначе ноги её не заденут; к прищепке (to[2]) можно и снизу
const airtime = (from, to, g) => { const rise = from[1] - to[1], base = clamp(Math.hypot(to[0] - from[0], rise) / 800, .8, 1.5); return to[2] || rise < -200 ? base : Math.max(base, (450 + Math.sqrt(450 ** 2 + 2 * g * Math.max(0, rise))) / g); };
export const pull = level => FLY * Math.sqrt(level.g ?? 1);
// Куда полетят оба, если отпустить сейчас. ready: почти туда, куда надо, и рука подправит бросок сама. late: уже отпустили, тут прощаем больше, чем показываем
export function shot(level, s, late = false) {
  const i = s.socks.findIndex(a => a.orb); if (i < 0) return null;
  const m = s.socks[i], a = s.socks[1 - i], h = level.hooks[a.hook]; if (!h) return null;
  const v = [-Math.sin(m.ang) * m.om * m.r, Math.cos(m.ang) * m.om * m.r], g = pull(level), fast = Math.abs(m.om) / SPIN, out = { who: i, fast, ready: false, g, v: [v, v], from: [(a.x + m.x) / 2, (a.y + m.y) / 2 - H / 2] };
  if (h.aim && fast > .55) {
    const time = airtime([a.x, a.y], h.aim, g), good = [0, 1].map(k => flight(s.socks[k], [h.aim[0] + (k ? 26 : -26), h.aim[1]], time, g)), mean = [(good[0][0] + good[1][0]) / 2, (good[0][1] + good[1][1]) / 2];
    if ((mean[0] * v[0] + mean[1] * v[1]) / (Math.hypot(...mean) * Math.hypot(...v) || 1) > (late ? .17 : .57)) Object.assign(out, { ready: true, v: good, time });
  }
  out.mean = [(out.v[0][0] + out.v[1][0]) / 2, (out.v[0][1] + out.v[1][1]) / 2]; return out;
}
const fling = (a, v) => Object.assign(a, { vx: v[0], vy: v[1], on: null, hook: -1, grip: false, orb: false, fly: true, coyote: 0, wish: 0, yank: 0 });

export function step(level, s, input) {
  const events = [], say = (name, a, more) => events.push({ name, x: a.x, y: a.y, who: s.socks.indexOf(a), ...more });
  const before = s.t, g = 2400 * (level.g ?? 1), fall = 1100 * Math.sqrt(level.g ?? 1); s.t += DT; const t = s.t;
  for (const a of s.socks) { a.px = a.x; a.py = a.y; }
  if (s.won) return events;

  // Пластины, двери, выдвижные полки. Дверь не закрывается на том, кто в проёме
  const press = [false, false, false];
  level.plates.forEach((p, i) => { const down = !s.dead && (s.socks.some(a => Math.abs(a.x - p.x) < 58 && Math.abs(a.y - p.y) < 6 && stands(a)) || s.crates.some(c => Math.abs(c.x - p.x) < 78 && Math.abs(c.y - p.y) < 6)); if (down) press[p.id] = true; if (down !== s.down[i]) { s.down[i] = down; events.push({ name: down ? 'plateDown' : 'plateUp', x: p.x, y: p.y }); } });
  for (let i = 0; i < 3; i++) {
    const inside = !press[i] && s.open[i] > .5 && level.doors.some(d => d.id === i && s.socks.some(a => a.x + W / 2 > d.x && a.x - W / 2 < d.x + d.w && a.y > d.y && a.y - H < d.y + d.h)), was = s.open[i];
    if (!inside) s.open[i] = clamp(was + (press[i] ? DT / .25 : -DT / .45), 0, 1);
    if (was <= .5 && s.open[i] > .5 || was > .5 && s.open[i] <= .5) for (const d of [...level.doors, ...level.bridges]) if (d.id === i) events.push({ name: 'door', x: d.x + d.w / 2, y: d.y });
  }

  if (s.dead > 0) {
    s.dead -= DT; if (s.dead > 0) return events;
    s.dead = 0; place(level, s); for (const a of s.socks) say('respawn', a); return events;
  }

  crates(level, s, events);
  // Канатка катится, пока за неё держатся, и возвращается пустой
  let jump = -1;
  level.hooks.forEach((h, i) => {
    if (!h.ride) return; const q = s.rides[i], long = Math.hypot(h.dx, h.dy);
    if (s.socks.some(a => a.hook === i)) { q.free = 0; if (q.k < 1) { q.v = Math.min(h.ride, q.v + 620 * DT); q.k += q.v * DT / long; if (q.k >= 1) { q.k = 1; q.v = 0; events.push({ name: 'rideStop', x: h.x + h.dx, y: h.y + h.dy }); if (h.aim) jump = i; } } }
    else { q.free += DT; q.v = 0; if (q.free > .5) q.k = Math.max(0, q.k - 460 * DT / long); }
  });
  if (jump >= 0) { // трамплин в конце троса
    const h = level.hooks[jump], time = airtime([h.x + h.dx, h.y + h.dy], h.aim, pull(level)), who = s.socks.findIndex(a => a.hook === jump); say('launch', s.socks[who], { power: 1, ready: true });
    s.socks.forEach((a, k) => { if (a.hook >= 0 && a.hook !== jump) return; fling(a, flight(a, [h.aim[0] + (k ? 26 : -26), h.aim[1]], time, pull(level))); a.rest = .2; });
  }
  const gone = c => c > CRUMBLE, plate = (x, y, w, old = [x, y]) => ({ at: [x, y], old, w });
  const tops = [...level.movers.map(m => ({ at: moverAt(m, t), old: moverAt(m, before), w: m.w })), ...level.robots.map(r => { const n = robotAt(r, t), o = robotAt(r, before); return { at: [n.x, n.y], old: [o.x, o.y], w: 150, robot: n }; }),
    ...level.cookies.map((c, i) => gone(s.cookies[i]) ? plate(c.x, 1e7, c.w) : plate(c.x, c.y, c.w)), ...level.toasters.map(c => plate(c.x - TOASTER / 2, c.y, TOASTER)), ...s.crates.map(c => plate(c.x - CRATE / 2, c.y - CRATE, CRATE, [c.px - CRATE / 2, c.py - CRATE]))];
  const firstCookie = level.movers.length + level.robots.length, firstToaster = firstCookie + level.cookies.length;
  const wind = gustAt(level, t);

  // Печенье и тостер
  level.cookies.forEach((c, i) => {
    const was = s.cookies[i], on = s.socks.some(a => a.on === firstCookie + i); if (!was && !on) return;
    s.cookies[i] = was + DT; if (!was) events.push({ name: 'crack', x: c.x + c.w / 2, y: c.y });
    if (was <= CRUMBLE && s.cookies[i] > CRUMBLE) { events.push({ name: 'crumble', x: c.x + c.w / 2, y: c.y, w: c.w }); for (const a of s.socks) if (a.on === firstCookie + i) a.on = null; }
    if (s.cookies[i] > BAKE) s.cookies[i] = 0;
  });
  level.toasters.forEach((c, i) => {
    const both = s.socks.every(a => a.on === firstToaster + i), was = s.toast[i]; s.toast[i] = clamp(was + (both ? DT / .75 : -DT / .3), 0, 1); if (both && !was) events.push({ name: 'toastDown', x: c.x, y: c.y });
    if (s.toast[i] < 1) return; s.toast[i] = 0; const time = airtime([c.x, c.y], c.aim, pull(level)); events.push({ name: 'toast', x: c.x, y: c.y, i });
    s.socks.forEach((a, k) => fling(a, flight(a, [c.aim[0] + (k ? 26 : -26), c.aim[1]], time, pull(level))));
  });

  // Кто чего хочет
  s.socks.forEach((a, i) => {
    const me = input[i], pal = s.socks[1 - i], x = Math.abs(me.x) < .2 ? 0 : clamp(me.x * 1.25, -1, 1);
    a.rest = Math.max(0, a.rest - DT); a.yank = Math.max(0, a.yank - DT); a.coyote = stands(a) ? .1 : Math.max(0, a.coyote - DT);
    a.wish = me.jump && !a.was ? .14 : Math.max(0, a.wish - DT); a.was = me.jump;
    if (x) a.face = Math.sign(x); if (stands(a) || a.hook >= 0) a.fly = false;
    const ch = level.at(Math.floor(a.x / T), Math.floor((a.y - H / 2) / T)), blow = wind * (ch === '>' ? 1 : ch === '<' ? -1 : 0);

    if (a.hook >= 0) {
      const h = level.hooks[a.hook], [hx, hy] = hookAt(level, s, a.hook, t), swing = pal.orb && shot(level, s, true);
      a.vx = (hx - a.x) * 18; a.vy = (hy + H - 8 - a.y) * 18; a.on = null;
      if (swing && (a.wish || !me.hold)) { // раскрутились и отпустили: летят оба
        const n = a.hook; fling(a, swing.v[i]); fling(pal, swing.v[1 - i]); a.rest = .35; pal.rest = .12; a.last = pal.last = n; say('launch', a, { ready: swing.ready, power: swing.fast }); return;
      }
      const roll = h.ride && s.rides[a.hook].v / Math.hypot(h.dx, h.dy) || 0;
      if (a.wish) { a.wish = 0; a.hook = -1; a.rest = .4; a.vy = -JUMP * .88 + (roll ? Math.min(0, h.dy * roll) : 0); a.vx = roll ? h.dx * roll + x * 90 : x * RUN; a.yank = .3; if (roll) a.fly = true; say('jump', a); }
      else if (!me.hold) { a.hook = -1; a.rest = .25; a.vx = roll ? h.dx * roll : x * 240; a.vy = roll ? h.dy * roll : 0; if (roll) a.fly = true; say('release', a); }
      return;
    }
    // Вцепиться: на земле или в воздухе за прищепку. На голове у напарника держаться не за что
    const grip = me.hold && stands(a) && a.on !== 'head' && !a.wish;
    if (grip && !a.grip) say('grip', a); if (!grip && a.grip) say('release', a); a.grip = grip;
    if (me.hold && !stands(a) && !a.rest) {
      const at = level.hooks.findIndex((h, n) => { const [hx, hy] = hookAt(level, s, n, t); return n !== pal.hook && Math.hypot(hx - a.x, hy - (a.y - H + 8)) < (a.fly ? GRAB * 1.35 : GRAB); });
      if (at >= 0) { a.hook = at; a.coyote = 0; a.wish = 0; a.orb = a.fly = false; say(level.hooks[at].spin ? 'spinHook' : level.hooks[at].ride ? 'rideStart' : 'hook', a); return; }
    }

    // Раскрутка: напарник на вертушке, а я в воздухе на натянутой нитке. Веду в одну сторону и разгоняюсь по кругу
    const wheel = pal.hook >= 0 && level.hooks[pal.hook].spin;
    if (a.orb && !wheel) a.orb = false;
    if (wheel && !stands(a) && !a.orb && !a.yank) {
      const [hx, hy] = hookAt(level, s, pal.hook, t), dx = a.x - hx, dy = a.y - CLOTH - hy, r = Math.hypot(dx, dy);
      if (r > ORBIT * .82) { a.orb = true; a.fly = false; a.r = r; a.ang = Math.atan2(dy, dx); a.om = clamp((a.vy * dx - a.vx * dy) / (r * r), -SPIN, SPIN); }
    }
    if (a.orb) {
      if (a.wish && !a.yank) {
        if (Math.abs(a.om) > 1.1) { a.wish = 0; a.yank = .4; a.om += Math.sign(a.om) * .9; say('boost', a); }
        else { a.wish = 0; a.yank = .7; a.orb = false; a.vy = -Math.sqrt(2 * g * Math.max(60, a.y - pal.y + 105)); a.vx = clamp((pal.x - a.x) * 1.1, -260, 260); say('yank', a); return; }
      }
      a.om += (-x * 560 + 520 * (level.g ?? 1) * Math.cos(a.ang)) / a.r * DT; if (!x) a.om *= 1 - .3 * DT;
      a.om = clamp(a.om, -SPIN, SPIN); a.r += (ORBIT - a.r) * Math.min(1, 5 * DT); return;
    }

    const taut = s.taut > .5, hung = taut && !stands(a) && pal.y < a.y;
    if (a.wish && !a.yank && held(pal) && pal.y < a.y - 60) { // напарник держится выше: он вытягивает
      a.wish = 0; a.yank = .7; a.coyote = 0; a.on = null; a.grip = false; a.fly = false;
      a.vy = -Math.sqrt(2 * g * (a.y - pal.y + 105)); a.vx = clamp((pal.x - a.x) * 1.1, -260, 260); say('yank', a);
    } else if (a.wish && a.coyote > 0) {
      a.wish = 0; a.coyote = 0; const head = a.on === 'head'; a.on = null; a.grip = false; a.vy = -JUMP; say('jump', a); if (head) say('headstep', pal);
    }
    if (a.grip) { a.vx = 0; }
    else if (stands(a)) {
      const dragged = taut && !stands(pal) && pal.y > a.y; // напарник сорвался и тянет за собой
      a.vx = toward(a.vx, x * RUN + blow * 520, (x || blow ? 3400 : dragged ? 700 : 3200) * DT);
      a.walk += Math.abs(a.vx) * DT;
    } else if (a.fly) a.vx += x * 110 * DT; // в полёте почти не порулишь: бросок решает
    else {
      const max = hung ? 640 : RUN;
      if (x && a.vx * x < max) a.vx = clamp(a.vx + x * (hung ? 1500 : 2300) * DT, -Math.max(max, Math.abs(a.vx)), Math.max(max, Math.abs(a.vx)));
      else if (!x && !hung) a.vx = toward(a.vx, 0, 900 * DT);
      if (blow) a.vx = toward(a.vx, blow * 680, 2600 * DT);
    }
    a.vy += (a.fly ? pull(level) : g) * DT; if (ch === 'u' && !a.grip) a.vy = Math.max(-560, a.vy - 6200 * DT);
    a.vy = Math.min(a.vy, a.fly ? 1300 : fall);
  });

  // Нитка: натянулась, и скорость вдоль неё делится на двоих, а тот, кто держится, стоит
  const [a, b] = s.socks, [ax, ay] = hand(a), [bx, by] = hand(b), far = Math.hypot(bx - ax, by - ay) || 1;
  s.taut = a.orb || b.orb ? 1 : clamp((far - LEN * .93) / (LEN * .1), 0, 1);
  if (far > LEN && !a.orb && !b.orb) {
    const nx = (bx - ax) / far, ny = (by - ay) / far, ia = held(a) ? 0 : 1, ib = held(b) ? 0 : 1, away = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny, want = -(far - LEN) * 7;
    if (ia + ib && away > want) { const j = (away - want) / (ia + ib) * .7; a.vx += nx * j * ia; a.vy += ny * j * ia; b.vx -= nx * j * ib; b.vy -= ny * j * ib; }
  }

  // Движение: сначала нижний, верхний может стоять у него на голове
  for (const me of a.y >= b.y ? [a, b] : [b, a]) {
    const pal = me === a ? b : a, was = me.on, fell = me.vy;
    if (me.orb) { // по кругу вокруг вертушки
      const [hx, hy] = hookAt(level, s, pal.hook, t), ang = me.ang + me.om * DT, x = hx + Math.cos(ang) * me.r, y = hy + Math.sin(ang) * me.r + CLOTH;
      if (hits(level, s, x, y)) { if (Math.abs(me.om) < .9) { me.orb = false; me.vx = me.vy = 0; me.yank = .25; } else { say('land', me, { power: .6 }); me.om *= -.45; } }
      else { me.ang = ang; me.x = x; me.y = y; }
      me.vx = -Math.sin(me.ang) * me.om * me.r; me.vy = Math.cos(me.ang) * me.om * me.r; s.turn[pal.hook] += me.om * DT; me.on = null; continue;
    }
    me.vx = clamp(me.vx, -TOP, TOP); me.vy = clamp(me.vy, -TOP, TOP);
    if (typeof was === 'number') { const p = tops[was]; slide(level, s, me, p.at[0] - p.old[0]); if (!hits(level, s, me.x, p.at[1]) && p.at[1] < 1e6) me.y = p.at[1]; }
    const ridden = typeof was === 'string' && was[0] === 's' ? +was.slice(1) : -1;
    if (ridden >= 0 && me.vy >= 0) { const y = sawAt(level, s, ridden, me.x + me.vx * DT); if (!hits(level, s, me.x, y)) me.y = y; }
    if (was === 'head') { slide(level, s, me, pal.x - pal.px); const y = pal.y - H + 8; if (me.vy >= 0 && !hits(level, s, me.x, y)) { me.y = y; me.vy = Math.min(me.vy, Math.max(0, pal.vy)); } }
    slide(level, s, me, me.vx * DT); if (s.crates.length) push(level, s, me, (name, at) => events.push({ name, ...at }));
    const from = me.y, dy = me.vy * DT; let on = null;
    if (dy < 0) {
      if (!hits(level, s, me.x, me.y + dy)) me.y += dy;
      else { // задел угол потолка: обходим
        const side = [-10, 10, -18, 18].find(n => !hits(level, s, me.x + n, me.y + dy));
        if (side) { me.x += side; me.y += dy; } else { me.y = Math.ceil((me.y + dy - H) / T) * T + H; me.vy = 0; }
      }
    } else if (me.hook < 0) {
      let to = me.y + dy;
      if (hits(level, s, me.x, to)) { to = Math.floor((to - .01) / T) * T; on = 'floor'; }
      const c1 = Math.floor((me.x - W / 2 + 8) / T), c2 = Math.floor((me.x + W / 2 - 8) / T), r = Math.floor((from + dy + .001) / T);
      for (let c = c1; c <= c2; c++) if (shelf(level, s, c, r) && from <= r * T + .5 && to >= r * T) { to = r * T; on = 'floor'; }
      tops.forEach((p, i) => { const y = p.at[1]; if (me.x + W / 2 > p.at[0] + 6 && me.x - W / 2 < p.at[0] + p.w - 6 && from <= Math.max(y, p.old[1]) + 3 && to >= y && !hits(level, s, me.x, y)) { to = y; on = i; } });
      level.saws.forEach((q, i) => { if (Math.abs(me.x - q.x) > SAW + 10) return; const y = sawAt(level, s, i, me.x); if (from <= y + 14 && to >= y - (ridden === i ? 14 : 0) && !hits(level, s, me.x, y)) { to = y; on = `s${i}`; } });
      const head = pal.y - H + 8;
      if (on === null && Math.abs(me.x - pal.x) < 40 && pal.hook < 0 && !pal.orb && from <= Math.max(head, pal.py - H + 8) + 5 && to >= head && me.vy >= pal.vy && !hits(level, s, me.x, head)) { to = head; on = 'head'; }
      me.y = to;
      if (on !== null) {
        const sponge = on === 'floor' && [me.x - 14, me.x + 14].some(x => level.at(Math.floor(x / T), Math.floor((me.y + 1) / T)) === 'w');
        if (sponge && !me.grip) { me.vy = -1330; on = null; me.yank = 0; me.coyote = 0; me.fly = false; say('bounce', me); }
        else {
          if (was === null && fell > 260) say(on === 'head' ? 'headstep' : 'land', me, { power: clamp(fell / 1100, 0, 1) }); me.vy = on === 'head' ? Math.max(0, pal.vy) : 0;
          if (typeof on === 'string' && on[0] === 's' && was === null) { // упал на качели: свой край вниз, а кто стоит на другом, взлетает
            const i = +on.slice(1), q = level.saws[i], arm = (me.x - q.x) / SAW; s.saws[i].w += arm * fell * .0045;
            if (fell > 380 && Math.abs(arm) > .3) { events.push({ name: 'saw', x: me.x, y: me.y, power: clamp(fell / 1000, 0, 1) }); if (pal.on === on && (pal.x - q.x) * arm < 0 && !pal.grip) { pal.on = null; pal.coyote = 0; pal.yank = .5; pal.vy = -clamp(fell * 1.65, 1000, 1500) * Math.sqrt(level.g ?? 1); say('launch', pal, { power: .7, saw: true }); } }
          }
        }
      }
    } else me.y += dy;
    me.on = on;
  }
  // Качели: вес тянет свой край вниз, пустые возвращаются ровно
  level.saws.forEach((q, i) => {
    const v = s.saws[i], load = s.socks.reduce((n, a) => n + (a.on === `s${i}` ? (a.x - q.x) / SAW : 0), 0);
    v.w += (load * 9 - v.a * 7) * DT; v.w *= 1 - 2.4 * DT; v.a += v.w * DT; if (Math.abs(v.a) > TILT) { v.a = Math.sign(v.a) * TILT; v.w = 0; }
  });

  // Опасности
  if (level.chase) {
    const first = Math.min(a.x, b.x);
    if (!s.chasing && Math.max(a.x, b.x) > level.chase.from) { s.chasing = true; events.push({ name: 'swoosh', x: s.hoover, y: a.y }); }
    if (s.chasing) s.hoover = Math.max(s.hoover + level.chase.speed * DT, first - 1000);
  }
  if (level.flood) { // молоко побежало, когда залезли выше черты; далеко внизу не отстаёт
    if (s.flood === null && Math.min(a.y, b.y) < level.flood.from) { s.flood = level.rows * T + 60; events.push({ name: 'swoosh', x: a.x, y: s.flood }); }
    if (s.flood !== null) s.flood = Math.min(s.flood - level.flood.speed * DT, Math.max(a.y, b.y) + 820);
  }
  const lost = s.socks.find(me => {
    const l = me.x - W / 2 + 10, r = me.x + W / 2 - 10;
    if (me.y - H > level.rows * T + 60 || level.chase && l < s.hoover || s.flood !== null && me.y - 24 > s.flood) return true;
    for (const x of [l, r]) {
      const c = Math.floor(x / T), row = Math.floor((me.y - 1) / T), ch = level.at(c, row), deep = me.y - row * T;
      if (ch === '~' && deep > 34 || ch === '^' && deep > 30) return true;
    }
    return tops.some((p, i) => p.robot && me.on !== i && r > p.at[0] + 8 && l < p.at[0] + p.w - 8 && me.y > p.at[1] + 18 && me.y - H < p.at[1] + 48);
  });
  if (lost) { s.dead = .75; s.falls++; for (const me of s.socks) { me.hook = -1; me.grip = me.orb = me.fly = false; } say('pop', lost); return events; }

  // Находки, катушки, выход
  level.buttons.forEach((p, i) => { if (!s.taken[i]) for (const me of s.socks) if (!s.taken[i] && Math.abs(me.x - p.x) < 54 && Math.abs(me.y - H / 2 - p.y) < 60) { s.taken[i] = true; say('button', me); } });
  level.spools.forEach((p, i) => s.socks.forEach((me, n) => {
    if (s.seen[i] === 3 || s.seen[i] & 1 << n || Math.abs(me.x - p.x) > 60 || me.y > p.y + 10 || me.y < p.y - 150) return;
    s.seen[i] |= 1 << n; if (s.seen[i] === 3) { s.cp = Math.max(s.cp, i); say('spool', me, { x: p.x, y: p.y }); } else say('spoolHalf', me, { x: p.x, y: p.y });
  }));
  const e = level.exit, ready = s.socks.filter(me => Math.abs(me.x - e.x) < 78 && me.y > e.y - 130 && me.y < e.y + 10).length;
  if (ready > s.ready) events.push({ name: ready === 2 ? 'exitBoth' : 'exitOne', x: e.x, y: e.y }); s.ready = ready;
  if (ready === 2) s.won = true;
  return events;
}
