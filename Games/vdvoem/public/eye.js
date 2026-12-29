// Камера одна на всех. Поворачивает её только палец: никто не трогает, и она смотрит туда же. Следит за людьми, бот её не дёргает.
// Сквозь стены не смотрит: заслонило деда, она подъезжает к нему ближе. В низкой трубе едет за ним внутри, по середине трубы.
export const VIEW = { far: 11, most: 95, spread: 1, pitch: .6, low: .3, top: 1.15, above: .8, lead: .16, roofed: 6.5, tube: 2.7, fov: 46, tubeFov: 60 };
const GAP = .1, OFF = .25, P0 = .1, P1 = 1.4, STEPS = 18, { min, max, abs, sin, cos, hypot, sign, atan2 } = Math; // GAP: зазор у стен, OFF: насколько камера не доезжает до стены
const ease = (dt, k) => 1 - Math.exp(-dt * k), wrap = a => a - Math.round(a / 6.283185) * 6.283185, mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k), clamp = (v, a, b) => max(a, min(b, v));
// Плавно и без рывка в начале: v копит скорость, time примерно столько занимает дорога
function glide(from, to, v, time, dt) { if (!dt) return [from, v]; const w = 2 / time, x = w * dt, e = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = from - to, q = (v + w * d) * dt; return [to + (d + q) * e, (v - w * q) * e]; }
const within = (s, x, y, z, g) => x > s.x0 - g && x < s.x1 + g && y > s.y0 - g && y < s.y1 + g && z > s.z0 - g && z < s.z1 + g;

// Сколько клеток от точки по лучу свободно, не дальше len
export function free(solids, x, y, z, dx, dy, dz, len, gap = GAP) {
  let best = len;
  for (const s of solids) {
    let g = gap; if (within(s, x, y, z, g)) { g = 0; if (within(s, x, y, z, 0)) continue; }
    let from = 0, to = best;
    if (abs(dx) < 1e-9) { if (x <= s.x0 - g || x >= s.x1 + g) continue; } else { const a = (s.x0 - g - x) / dx, b = (s.x1 + g - x) / dx; from = max(from, min(a, b)); to = min(to, max(a, b)); }
    if (abs(dy) < 1e-9) { if (y <= s.y0 - g || y >= s.y1 + g) continue; } else { const a = (s.y0 - g - y) / dy, b = (s.y1 + g - y) / dy; from = max(from, min(a, b)); to = min(to, max(a, b)); }
    if (abs(dz) < 1e-9) { if (z <= s.z0 - g || z >= s.z1 + g) continue; } else { const a = (s.z0 - g - z) / dz, b = (s.z1 + g - z) / dz; from = max(from, min(a, b)); to = min(to, max(a, b)); }
    if (from < to) best = from;
  }
  return best;
}

/* ---------- труба ---------- */
// Середина трубы это ломаная с частыми точками. at(s): точка на расстоянии s от входа, за концами продолжается прямо
export function makeRail(points, { half, high, y = 0 }) {
  const line = [points[0]], R = min(.75, half); // углы скругляем: камера проходит их плавно
  for (let i = 1; i < points.length - 1; i++) { const [a, b, c] = points.slice(i - 1, i + 2), u = [sign(b[0] - a[0]), sign(b[1] - a[1])], v = [sign(c[0] - b[0]), sign(c[1] - b[1])]; for (let k = 0; k <= 8; k++) { const q = k / 8 * Math.PI / 2; line.push([b[0] - u[0] * R + u[0] * R * sin(q) + v[0] * R * (1 - cos(q)), b[1] - u[1] * R + u[1] * R * sin(q) + v[1] * R * (1 - cos(q))]); } }
  line.push(points.at(-1)); const sum = [0]; for (let i = 1; i < line.length; i++) sum.push(sum[i - 1] + hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); const len = sum.at(-1);
  const at = s => { let i = 1; while (i < line.length - 1 && sum[i] < s) i++; const a = line[i - 1], b = line[i], d = sum[i] - sum[i - 1], k = (s - sum[i - 1]) / d; return { x: mix(a[0], b[0], k), z: mix(a[1], b[1], k), tx: (b[0] - a[0]) / d, tz: (b[1] - a[1]) / d }; };
  const find = (x, z) => { let best = null; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], d = sum[i] - sum[i - 1], tx = (b[0] - a[0]) / d, tz = (b[1] - a[1]) / d, first = i === 1, last = i === line.length - 1, k = clamp((x - a[0]) * tx + (z - a[1]) * tz, first ? -9 : 0, last ? d + 9 : d), px = a[0] + tx * k, pz = a[1] + tz * k, off = hypot(x - px, z - pz); if (!best || off < best.off) best = { s: sum[i - 1] + k, off, side: (x - px) * tz - (z - pz) * tx }; } return best; };
  return { at, find, len, half, high, y };
}
// В трубе ли дед. slack: насколько ещё считаем за ней
export function inTube(level, o, slack = 0) { for (const r of level.rails ?? []) { if (o.y < r.y - .1 || o.y > r.y + r.high) continue; const q = r.find(o.x, o.z); if (q.s > -slack && q.s < r.len + slack && q.off < r.half + (q.s < 0 || q.s > r.len ? .3 : .6)) return { r, ...q }; } return null; }

export class Eye {
  yaw = 0; pitch = VIEW.pitch; arm = VIEW.far; far = VIEW.far; #yaw = 0; #pitch = VIEW.pitch; #aim = VIEW.pitch; // с решёткой: чего хочет палец, без неё: где камера сейчас. aim: наклон, с которого деда видно
  #k = 0; #rail = null; #way = 1; #touched = 9; #calm = 0; #slide = 0; #bend = 0; #zoom = 0; #tilting = 0; #from = null; #gap = VIEW.tube; #base = 0; #turned = 0; #cam = [0, 0, 0]; #look = [0, 0, 0]; // k: насколько камера в трубе, way: в какую сторону по ней смотрит, base: куда идёт труба
  constructor(level) { this.level = level; }
  turn(yaw, pitch) { this.#yaw += yaw; this.#turned += yaw; this.#pitch = clamp(this.#pitch - pitch, VIEW.low, VIEW.top); if (yaw || pitch) this.#touched = 0; }
  world(x, z) { const s = sin(this.yaw), c = cos(this.yaw); return [x * c + z * s, z * c - x * s]; }
  get tube() { return this.#k > .5; }
  get place() { return this.#cam; }
  get target() { return this.#look; }
  get fov() { return mix(VIEW.fov, VIEW.tubeFov, soft(this.#k)); }

  #goal(heroes) { const n = heroes.length, mid = k => heroes.reduce((s, o) => s + o[k], 0) / n, x = mid('x'), y = mid('y'), z = mid('z'), apart = max(...heroes.map(o => hypot(o.x - x, (o.y - y) * 1.4, o.z - z))) * 2; return { x: x + mid('vx') * VIEW.lead, y, z: z + mid('vz') * VIEW.lead, far: min(VIEW.most, VIEW.far + max(0, apart - 4) * VIEW.spread) }; }
  reset(heroes) { const g = this.#goal(heroes); Object.assign(this, g); this.arm = g.far; this.#k = this.#slide = this.#bend = this.#zoom = this.#tilting = 0; this.#rail = null; this.yaw = this.#yaw; this.pitch = this.#pitch; this.step(heroes, 0); for (let i = 0; i < 20; i++) this.step(heroes, .05); }

  step(heroes, dt) {
    this.#touched += dt; const g = this.#goal(heroes), tube = heroes.map(o => inTube(this.level, o, this.#rail ? VIEW.tube + .2 : 0)), one = tube[0]?.r, all = !!one && tube.every(t => t?.r === one) && max(...tube.map(t => t.s)) - min(...tube.map(t => t.s)) < 6;
    if (all) this.#ride(heroes, tube, g, dt); else { if (this.#rail) this.#leave(g); this.#walk(heroes, g, dt); }
  }

  /* ---------- на просторе ---------- */
  // По высоте спешить некуда: прыжок не должен качать картинку, поэтому пока все в воздухе, камера почти стоит
  #walk(heroes, g, dt) {
    this.x += (g.x - this.x) * ease(dt, 6); this.z += (g.z - this.z) * ease(dt, 6); this.y += (g.y - this.y) * ease(dt, heroes.some(o => o.ground) ? 5 : 1.2); this.far += (g.far - this.far) * ease(dt, 2.5);
    const alone = heroes.length === 1, o = heroes[0], reach = this.far + 4, solids = this.level.solids.concat(this.level.things?.bulky ?? []).filter(s => s.y1 > .01 && s.x0 < this.x + reach && s.x1 > this.x - reach && s.z0 < this.z + reach && s.z1 > this.z - reach);
    const back = (yaw, p) => [-sin(yaw) * cos(p), sin(p), -cos(yaw) * cos(p)], ray = (h, d, len) => { const t = free(solids, h.x, h.y, h.z, ...d, len); return t < len ? max(t - OFF, t * .6) : len; };
    const heads = heroes.map(q => ({ x: q.x, y: q.y + (q.low ? .45 : VIEW.above), z: q.z })), h = heads[0], fast = alone ? hypot(o.vx, o.vz) : 0;
    // Вокруг чего крутится камера: отстаёт от деда, но в стену не заходит
    const f = { x: this.x, y: this.y + VIEW.above, z: this.z }; if (alone) { const v = [f.x - h.x, f.y - h.y, f.z - h.z], l = hypot(...v); if (l > .01) { const t = free(solids, h.x, h.y, h.z, v[0] / l, v[1] / l, v[2] / l, l) / l; f.x = h.x + v[0] * t; f.y = h.y + v[1] * t; f.z = h.z + v[2] * t; } }
    // Смотрим чуть вперёд по бегу: к стене камера подъезжает заранее, а тонкий столб, мимо которого пробегают, не замечает
    const ahead = t => { if (fast < .5) return h; const ux = o.vx / fast, uz = o.vz / fast, d = max(0, min(fast * t, free(solids, h.x, h.y, h.z, ux, 0, uz, fast * t + .5) - .1)); return { x: h.x + ux * d, y: h.y, z: h.z + uz * d }; }, soon = ahead(.25), later = ahead(.6);
    const roof = q => free(solids, q.x, q.y, q.z, 0, 1, 0, 6, 0) < 6, want = alone && roof(soon) ? min(this.far, VIEW.roofed) : this.far;
    const open = (yaw, p) => { const d = back(yaw, p); if (alone) { const a = min(ray(h, d, want), ray(soon, d, want)), t = a < want && ray(later, d, want) < want ? a : want; return min(t, ray(f, d, want)); }
      const cam = [f.x + d[0] * want, f.y + d[1] * want, f.z + d[2] * want]; let seen = 0; for (const q of heads) { const v = [cam[0] - q.x, cam[1] - q.y, cam[2] - q.z], l = hypot(...v); if (free(solids, q.x, q.y, q.z, v[0] / l, v[1] / l, v[2] / l, l, .05) > l - .01) seen++; } return want * (.4 + .6 * seen / heads.length); };
    const angle = i => P0 + (P1 - P0) * i / STEPS, cost = (t, p) => .6 * (1 - t / want) ** 2 + max(0, 3.2 - t) * .5 + abs(p - this.#pitch) * .35 + max(0, p - VIEW.top) * 1.5;
    // Наклон меняем только туда, куда можно доехать, не проходя сквозь стену
    const list = []; for (let i = 0; i <= STEPS; i++) list.push(open(this.yaw, angle(i))); const now = clamp(Math.round((this.pitch - P0) / (P1 - P0) * STEPS), 0, STEPS), lost = list[now] < 1.6, can = i => lost || list[i] > min(3, this.arm * .6); let best = now; for (const way of [-1, 1]) for (let i = now + way; i >= 0 && i <= STEPS && can(i); i += way) if (cost(list[i], angle(i)) < cost(list[best], angle(best)) - .015) best = i;
    // Зажало совсем, и ни один наклон не помогает: чуть обходим деда сбоку
    if (alone && list[best] < 2.6) { let least = cost(list[best], angle(best)) - .25, slide = 0; for (let k = 1; k <= 5; k++) for (const side of [-1, 1]) for (const p of [.25, .5, .8, 1.1]) { const t = open(this.#yaw + side * k * .3, p), c = cost(t, p) + k * .12; if (c < least) { least = c; slide = side * k * .3; } } this.#slide = slide || this.#slide; } else if (abs(this.#slide) > .01 && ray(f, back(this.#yaw, this.pitch), want) > 3.4 && ray(h, back(this.#yaw, this.pitch), want) > 3.4) this.#slide = 0;
    this.#bend += (this.#slide - this.#bend) * ease(dt, 5); this.yaw += (this.#yaw + this.#bend - this.yaw) * ease(dt, 28);
    const plain = open(this.yaw, this.#pitch) >= want - .01 && abs(angle(best) - this.#pitch) < .12; this.#calm = plain ? this.#calm + dt : 0; this.#aim = plain ? this.#pitch : angle(best);
    if (plain && this.#calm > .4 && this.#touched < .3) { this.pitch += (this.#aim - this.pitch) * ease(dt, 28); this.#tilting = 0; } else [this.pitch, this.#tilting] = glide(this.pitch, this.#aim, this.#tilting, .26, dt);
    const room = open(this.yaw, this.pitch), d = back(this.yaw, this.pitch); [this.arm, this.#zoom] = glide(this.arm, room, this.#zoom, room < this.arm ? .16 : this.arm < 3 ? .3 : .7, dt); this.arm = max(this.arm, .3);
    const inWall = a => solids.some(s => within(s, f.x + d[0] * a, f.y + d[1] * a, f.z + d[2] * a, GAP - .02)); let arm = this.arm; if (inWall(arm)) { arm = ray(f, d, arm); if (alone) { this.arm = arm; this.#zoom = 0; } } // внутрь стены камера не попадает никогда
    const [lx, lz] = this.world(0, .6 * min(1, arm / VIEW.far)); this.#cam = [f.x + d[0] * arm, f.y + d[1] * arm, f.z + d[2] * arm]; this.#look = [f.x + lx, f.y, f.z + lz];
  }

  /* ---------- в трубе ---------- */
  // Камера едет сзади по середине трубы и сама поворачивает на углах. Палец даёт осмотреться, а повёл далеко: камера смотрит назад
  #ride(heroes, tube, g, dt) {
    const r = tube[0].r, fresh = this.#rail !== r, lead = heroes[0], q = tube[0], here = r.at(q.s), yawOf = p => atan2(p.tx * this.#way, p.tz * this.#way);
    if (fresh) { const along = lead.vx * here.tx + lead.vz * here.tz; this.#way = abs(along) > .3 ? sign(along) : sign(here.tx * sin(this.yaw) + here.tz * cos(this.yaw)) || 1; this.#rail = r; this.#k = 0; this.#from = [...this.#cam, ...this.#look]; this.#yaw = this.#base = yawOf(here); if (abs(wrap(this.yaw - this.#yaw)) > 1.9) this.#k = 1; } // смотрела ему в лицо: облетать негде, сразу встаёт сзади
    this.#k = min(1, this.#k + dt / .4); let turn = wrap(this.#yaw - this.#base); if (abs(turn) > 1.2) { this.#way *= -1; turn = 0; this.#k = 1; }
    { const s = q.s - this.#way * VIEW.tube; if (!fresh && (q.s < 0 || q.s > r.len) && (s < -.2 || s > r.len + .2)) { this.#leave(g); return this.#walk(heroes, g, dt); } } // дед уже снаружи, и камера за ним оказалась бы снаружи: труба кончилась
    if (this.#touched > .25) turn *= Math.exp(-dt * 3); this.#base = yawOf(here); this.#yaw = this.#base + turn; const view = clamp(turn, -.7, .7);
    const s = this.#way > 0 ? min(...tube.map(t => t.s)) : max(...tube.map(t => t.s)), c = r.at(s - this.#way * this.#near(heroes, r, s, dt)), n = r.at(q.s + this.#way * 1.4), low = r.y + min(r.high - .24, .6), side = clamp(q.side, -r.half + .5, r.half - .5) * .6;
    const cam = [c.x + c.tz * side, low, c.z - c.tx * side], hero = [lead.x, lead.y + .34, lead.z], aim = [mix(hero[0], n.x + n.tz * side, .4), hero[1], mix(hero[2], n.z - n.tx * side, .4)];
    if (view) { const dx = aim[0] - cam[0], dz = aim[2] - cam[2], k = cos(view), m = sin(view); aim[0] = cam[0] + dx * k + dz * m; aim[2] = cam[2] + dz * k - dx * m; }
    const k = soft(this.#k), f = this.#from; this.#cam = cam.map((v, i) => mix(f[i], v, k)); this.#look = aim.map((v, i) => mix(f[i + 3], v, k));
    if (this.#k < 1 && this.level.solids.some(b => within(b, ...this.#cam, .1))) { this.#k = 1; this.#cam = cam; this.#look = aim; } // дорога внутрь закрыта крышей: сразу на место
    this.yaw = atan2(this.#look[0] - this.#cam[0], this.#look[2] - this.#cam[2]); Object.assign(this, { x: g.x, y: g.y, z: g.z });
  }
  // Насколько камера сзади. Между ней и дедом остался предмет: подъезжает перед ним
  #near(heroes, r, s, dt) { const o = heroes[0], c = r.at(s - this.#way * VIEW.tube), v = [c.x - o.x, .12, c.z - o.z], l = hypot(...v) || 1, d = this.level.things ? this.level.things.clear(o.x, o.y + .4, o.z, v[0] / l, v[1] / l, v[2] / l, l) : l, want = d < l - .05 ? max(.95, d - .15) : VIEW.tube; this.#gap += (want - this.#gap) * ease(dt, want < this.#gap ? 14 : 4); return this.#gap; }
  // Вылез: дальше с того же места и туда же лицом
  #leave(g) {
    const [x, y, z] = this.#cam; Object.assign(this, { x: g.x, y: g.y, z: g.z, far: g.far }); const flat = hypot(this.x - x, this.z - z); this.#yaw = this.yaw = atan2(this.x - x, this.z - z); this.pitch = clamp(atan2(y - this.y - VIEW.above, flat), -.5, P1); this.arm = max(1.5, hypot(flat, y - this.y - VIEW.above)); this.#rail = null; this.#k = this.#slide = this.#bend = this.#zoom = this.#tilting = 0;
  }

  /* ---------- куда идти ---------- */
  // Вперёд это туда, куда смотрит камера. Но если она повернула сама, а палец держит то же направление, дед идёт как шёл.
  // m помнит у каждого: a направление пальца, base на сколько повёрнуто «вперёд». В трубе дед сам держится её поворотов
  steer(o, m, { x, z }) {
    const push = hypot(x, z); if (push < .1) { m.a = null; return [0, 0]; } const a = atan2(x, z);
    if (m.a == null || abs(wrap(a - m.a)) > .7) { m.a = a; m.base = this.yaw; } else if (!m.tube) m.base += this.#turned - m.turned; m.turned = this.#turned;
    const wx = sin(a + m.base) * push, wz = cos(a + m.base) * push, t = inTube(this.level, o, .4), p = t?.r.at(t.s), along = t ? wx * p.tx + wz * p.tz : 0; m.tube = !!t && abs(along) > .35 * push; if (!m.tube) return [wx, wz];
    const way = sign(along), wide = t.r.half > 1.1 && this.#k === 1, over = wide ? push * (sin(a + this.yaw) * p.tz - cos(a + this.yaw) * p.tx) : clamp(-t.side * 2.5, -.6, .6), d = way * (wide ? Math.sqrt(max(0, push * push - over * over)) : push); m.base = atan2(p.tx * way, p.tz * way) - a;
    return [p.tx * d + p.tz * over, p.tz * d - p.tx * over];
  }
}
