// Дневник партии: что делали пальцы и чем это кончилось. Читает его tools/dnevnik.mjs, и числа потом подкручивают по фактам.
// Только про людей и без имён. Партия не больше LIMIT байт, лежат последние KEEP партий.
import { FEEL } from './sim.js';

const KEEP = 8, LIMIT = 20000, SAVE = 3, STEP = .2, MANY = 90; // партий; байт; сохраняем раз в столько секунд; шаг следа; событий на человека
export const HELP = { late: 1, early: 2, climb: 4, magnet: 8, lift: 16, grace: 32 }; // чем игра помогла: сошёл с края, рано коснулся, край, магнит, второе касание, задело и простили
const A = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter(c => c !== '\\'); // знаки, которым в JSON не нужна косая черта
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, deg = (x, up) => Math.atan2(x, up) * 180 / Math.PI;

// Опора, на которую с высоты y можно встать или запрыгнуть
function ground(w, x, z, y, up = 1, down = .6) {
  for (const b of w.bodies) {
    if (b.hit || b.gone || b.thin) continue; const dx = x - b.x, dz = z - b.z; let top = b.y;
    if (b.r) { if (dx * dx + dz * dz > b.r * b.r) continue; } else { const c = Math.cos(b.a), s = Math.sin(b.a), lx = dx * c + dz * s, lz = dz * c - dx * s; if (Math.abs(lx) > b.hx || Math.abs(lz) > b.hz) continue; top += (b.k || 0) * lz; }
    if (top <= y + up && top >= y - down) return b;
  }
  return null;
}
// Впереди яма: через сколько метров под ним кончится опора и какой длины яма, если бежать, как бежит. Дальше прыжка: null
function pit(w, o) {
  const v = Math.hypot(o.vx, o.vz), ux = v > 1 ? o.vx / v : 0, uz = v > 1 ? o.vz / v : 1; let edge = null;
  const here = s => ground(w, o.x + ux * s, o.z + uz * s, o.level); let from = 0; while (from > -1.7 && !here(from)) from -= .1; if (from <= -1.7) from = 0; // уже за краем: ищем край позади
  for (let s = from; s < (edge === null ? 5.5 : 14); s += .1) if (edge === null) { if (!here(s)) edge = s; } else if (here(s)) return { edge: edge + FEEL.foot, gap: s - edge, v };
  return edge === null ? null : { edge: edge + FEEL.foot, gap: 9, v };
}
// Пролетел мимо: куда и на сколько метров. short: не долетел, far: перелетел, side: вбок. deep: на сколько ниже может быть площадка, на которую летел
function miss(w, o, deep = 1.5) {
  let best = 9, how = '';
  for (const b of w.bodies) {
    if (b.hit || b.gone || b.thin || b.y > o.level + 1.5 || b.y < o.level - deep) continue; const dx = o.x - b.x, dz = o.z - b.z; let nx, nz, d;
    if (b.r) { const q = Math.hypot(dx, dz) || 1; d = q - b.r; nx = dx / q; nz = dz / q; }
    else { const c = Math.cos(b.a), s = Math.sin(b.a), lx = dx * c + dz * s, lz = dz * c - dx * s, qx = Math.max(0, Math.abs(lx) - b.hx) * Math.sign(lx), qz = Math.max(0, Math.abs(lz) - b.hz) * Math.sign(lz); d = Math.hypot(qx, qz); nx = (qx * c - qz * s) / (d || 1); nz = (qx * s + qz * c) / (d || 1); }
    if (d < best) { best = d; how = Math.abs(nx) > Math.abs(nz) ? 'side' : nz < 0 ? 'short' : 'far'; }
  }
  return [how, best];
}

const FLY = { p: null, lead: null, help: 0, late: null, pull: 0, miss: null }; // полёт: яма впереди, за сколько секунд до края прыгнул, чем помогли, на сколько опоздал нажать, сколько метров протащил магнит, куда промахнулся

export class Diary {
  constructor(storage) {
    this.storage = storage; this.n = storage.get('dnevnik', 0) + 1; this.t = 0; this.wait = SAVE; this.gate = null; this.end = null; this.w = null; this.now = null;
    this.frames = [0, 0, 0, 0]; this.worst = 0; this.men = []; this.all = []; // кадры: до 18 мс, до 34, до 60 и дольше
  }
  #man(o) {
    if (this.all.length >= 8) return null;
    const f = { seat: o.seat, keys: 0, from: r1(this.t), run: null, leap: null, done: null, place: null, taps: 0, jumps: 0, lifts: 0, lost: { air: 0, roll: 0, out: 0, other: 0 }, falls: 0, hits: 0, cups: 0, cards: 0, walls: 0, climbs: 0,
      go: 0, stand: 0, len: [0, 0, 0], dir: Array(12).fill(0), turn: 0, flips: 0, ups: 0, ev: [], way: [], fly: null, tap: null, was: null, old: [], stuck: 0, rim: false, soon: { t: -9 }, held: false, next: 0 };
    this.all.push(f); return f;
  }
  #note(f, ...e) { if (f.ev.length >= MANY) { const i = f.ev.findIndex(q => q[0] === 'j' && q[6] === 1); if (e[0] === 'j' || i < 0) return; f.ev.splice(i, 1); } f.ev.push(e); } // места нет: удачные прыжки забываем первыми

  say(what, o, v) {
    if (!o?.man || o.done !== null && what !== 'finish') return; const f = this.men[o.seat] ??= this.#man(o), t = this.t, w = this.w; if (!f || !w) return; // дошёл и скачет от радости: это уже не про управление
    if (what === 'press') {
      f.taps++; f.leap ??= r1(t); if (f.tap) this.#lost(f); f.tap = { t, how: o.held || o.out > 0 ? 'out' : o.roll > 0 ? 'roll' : o.on ? 'other' : 'air' };
      if (f.fly?.how === 'off') f.fly.late ??= t - f.fly.t; return;
    }
    if (what === 'jump') {
      const p = pit(w, o); f.jumps++; f.tap = null;
      f.fly = { ...FLY, how: 'jump', t, x: o.x, z: o.z, y: o.level, p, lead: v > 0 ? -v : p && p.v > 2 && this.gate !== null ? Math.max(0, p.edge / p.v) : null, help: (v > 0 ? HELP.late : 0) | (v < -.03 ? HELP.early : 0) | (o.hurt > 0 ? HELP.grace : 0) }; return;
    }
    if (what === 'lift') { f.lifts++; f.tap = null; if (f.fly) f.fly.help |= HELP.lift; return; }
    if (what === 'off' || what === 'spring') { if (v === 'strong') f.tap = null; f.fly = { ...FLY, how: what, t, x: o.x, z: o.z, y: o.level, p: pit(w, o), side: Math.abs(o.vx) > Math.abs(o.vz), slip: !(Math.hypot(o.ix, o.iz) > .05) }; return; }
    if (what === 'land') { if (f.fly) this.#over(f, o, 1); return; }
    if (what === 'climb') { f.climbs++; if (f.fly) { f.fly.help |= HELP.climb; this.#over(f, o, 2); } return; }
    if (what === 'knock') { f.hits++; if (f.fly?.how === 'jump') this.#over(f, o, 4); this.#note(f, 'k', r1(t), r1(o.z), r1(o.x), v?.role ?? '', v?.place ?? null); f.fly = { ...FLY, how: 'hit', t, x: o.x, z: o.z, y: o.level, by: v?.role ?? '' }; return; }
    if (what === 'card') f.cards++; if (what === 'wall') f.walls++;
    if (what === 'fall') { f.falls++; this.#fell(f, o); }
    if (what === 'finish') { f.done = r1(t); f.place = v; }
  }
  // Полёт кончился. end: 1 встал, 2 вскарабкался, 0 упал, 4 сбили в полёте. Про прыжок не у ямы хватит счёта
  #over(f, o, end) {
    const y = f.fly; f.fly = null; if (y.how === 'off' && y.late !== null) y.lead = -y.late; if (y.lead === null) return; if (y.pull > .15) y.help |= HELP.magnet;
    if (end === 1 && y.p && Math.hypot(o.x - y.x, o.z - y.z) < y.p.edge + Math.min(1, y.p.gap / 2)) { end = 3; f.soon = { t: this.t, lead: y.lead }; } // сел до ямы: прыгал не через неё или рано
    this.#note(f, 'j', r1(y.t), r1(y.z), r1(y.x), r2(y.lead), r1(y.p?.gap ?? 0), end, y.help);
  }
  // Почему упал: слово и главное число к нему
  #fell(f, o) {
    const y = f.fly ?? { ...FLY, how: '', t: this.t, x: o.x, z: o.z }, [way, far] = y.how === 'spring' ? miss(this.w, o, 6) : y.miss ?? ['', 0], m = this.w.marks[Math.max(0, o.mark)]; let why = 'odd', n = 0;
    if (y.how === 'hit') { why = 'hit'; n = y.by; } else if (y.how === 'off') { const soon = y.t - f.soon.t < .5; why = soon ? 'soon' : y.late !== null ? 'late' : y.slip ? 'slip' : y.side ? 'edge' : 'none'; n = r2(soon ? f.soon.lead : y.late ?? 0); } // soon: прыгнул рано, сел у самого края и туда же и сбежал
    else if (y.how === 'jump' || y.how === 'spring') { why = way || 'odd'; n = r1(far); }
    this.#note(f, 'x', r1(y.t), r1(y.z), r1(y.x), why, n, y.how === 'jump' && y.lead !== null ? r2(y.lead) : null, r1(y.p?.gap ?? 0), m?.place ?? null); if (y.how === 'jump') this.#over(f, o, 0); f.fly = null; f.tap = null;
  }
  #lost(f) { f.lost[f.tap.how]++; f.tap = null; }

  step(dt, w, heroes, sticks) {
    if (!(dt > 0)) return; this.w = w; this.t += dt; const real = performance.now(), ms = this.now === null ? 16 : real - this.now; this.now = real;
    if (ms < 1000) { this.frames[ms < 18 ? 0 : ms < 34 ? 1 : ms < 60 ? 2 : 3]++; this.worst = Math.max(this.worst, ms); } // дольше секунды: это была пауза
    if (this.gate === null && w.bodies.find(b => b.role === 'gate')?.gone) this.gate = r1(this.t);
    for (const o of heroes) {
      if (!o.man) { this.men[o.seat] = null; continue; } const f = this.men[o.seat] ??= this.#man(o); if (f) this.#watch(f, o, sticks[o.seat] ?? { x: 0, up: 0 }, dt);
    }
    if ((this.wait -= dt) <= 0) { this.wait = SAVE; this.save(); }
  }
  #watch(f, o, k, dt) {
    const t = this.t, w = this.w, len = Math.hypot(k.x, k.up), live = len > .05, here = !o.held && !(o.out > 0) && !(o.roll > 0), v = Math.hypot(o.vx, o.vz), race = this.gate !== null && o.done === null;
    if (f.tap && t - f.tap.t > .35) this.#lost(f); // касание так ничего и не дало
    if (o.held && !f.held) { f.cups++; this.#note(f, 'c', r1(t), r1(o.z), r1(o.x)); f.fly = null; } f.held = o.held;
    if (live) {
      if (f.run === null) { f.run = r1(t); f.keys = k.b === null ? 1 : 0; } const a = deg(k.x, k.up);
      if (o.done === null) { f.go += dt; f.len[len < .5 ? 0 : len < .95 ? 1 : 2] += dt; f.dir[Math.round((a + 360) / 30) % 12] += dt; if (f.was !== null) f.turn += Math.abs((a - f.was + 540) % 360 - 180); }
      f.was = a; f.old.push([t, a]); while (t - f.old[0][0] > .3) f.old.shift(); if (Math.abs((a - f.old[0][1] + 540) % 360 - 180) > 110) { f.flips++; f.old.length = 0; f.old.push([t, a]); }
    } else { if (f.was !== null && race) f.ups++; f.was = null; f.old.length = 0; if (race && here && o.on) f.stand += dt; }
    if (race && live && len > .5 && here && o.on && v < 1.5) f.stuck += dt; else { if (f.stuck > .5) this.#note(f, 's', r1(t - f.stuck), r1(o.z), r1(o.x), r1(f.stuck), f.rim ? 'rim' : 'wall'); f.stuck = 0; } // ведёт, а кубик стоит: держит край или упёрся в стену
    if (f.stuck > .3) f.rim = !ground(w, o.x + k.x / len * .6, o.z + k.up / len * .6, o.level);
    const y = f.fly; if (o.done !== null) f.fly = f.tap = null; else if (y && !o.on && here) { y.pull += Math.hypot(o.mx || 0, o.mz || 0) * dt; if (!y.miss && o.vy < 0 && o.y < y.y - .3) y.miss = miss(w, o); }
    if (t < f.next) return; f.next = t + STEP; const state = o.done !== null ? 5 : o.held ? 4 : o.out > 0 ? 3 : o.roll > 0 ? 2 : o.on ? 0 : 1, z = Math.max(0, Math.min(8099, Math.round((o.z + 30) / .05)));
    f.way.push(A[Math.floor(z / 90)] + A[z % 90] + A[Math.max(0, Math.min(89, Math.round(o.x / .2) + 45))] + A[live ? Math.round((deg(k.x, k.up) + 180) / 5) % 72 : 80] + A[state * 3 + (len < .5 ? 0 : len < .95 ? 1 : 2)]);
  }

  // every: берём каждую такую точку следа. Не влезло: след вдвое реже
  #pack(every) {
    const men = this.all.map(({ fly, tap, was, old, stuck, rim, soon, held, next, way, dir, len, go, stand, turn, ...f }) => ({ ...f, go: r1(go), stand: r1(stand), turn: Math.round(turn / Math.max(1, go)), len: len.map(r1), dir: dir.map(r1), way: way.filter((_, i) => i % every === 0).join('') }));
    return { v: 1, n: this.n, at: Date.now(), t: r1(this.t), gate: this.gate, end: this.end, frames: this.frames, worst: Math.round(this.worst), step: STEP * every, feel: { ...FEEL }, men };
  }
  save() {
    if (!this.all.some(f => f.run !== null || f.leap !== null)) return; let one; for (let k = 1; k < 64; k *= 2) { one = this.#pack(k); if (JSON.stringify(one).length <= LIMIT) break; }
    this.storage.set(`dnevnik${this.n % KEEP}`, one); if (this.storage.get('dnevnik', 0) !== this.n) this.storage.set('dnevnik', this.n);
  }
  close(end = null) { this.end = end; this.save(); }
}
// Обратно из следа: [{ t, x, z, stick: градусы от «вперёд» или null, state }]
export function trail(way, step) {
  const at = i => A.indexOf(way[i]), out = [];
  for (let i = 0; i + 4 < way.length; i += 5) out.push({ t: i / 5 * step, z: (at(i) * 90 + at(i + 1)) * .05 - 30, x: (at(i + 2) - 45) * .2, stick: at(i + 3) === 80 ? null : at(i + 3) * 5 - 180, state: Math.floor(at(i + 4) / 3), len: at(i + 4) % 3 });
  return out;
}
