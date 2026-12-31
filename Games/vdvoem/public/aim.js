// Куда целится чих. Пока палец лежит, дед смотрит туда, куда ведёт палец, и чихнёт ровно туда (chih.js).
// Камера у каждого своя: встаёт за плечо, и прицел это середина его экрана или его половины (eye.js). В лазе камера обычная, а прицел стоит в той точке, куда смотрит дед.
import { free, inTube, VIEW } from './eye.js';

const { atan2, cos, hypot, max, min, sin, sqrt } = Math, S = VIEW.sight, FAR = 24, SHOW = 7, MOUTH = [.95, .35]; // SHOW: дальше этого прицел в лазе не ставим
const FEET = [.8, .66]; // прицел в полу у самых ног: включается с такого наклона, выключается с такого. Между ними дрожь пальца
const KEEP = .4;        // чихнул: камера ещё за плечом, видно, куда попал
const ASIDE = .7;       // камера сбоку, и стена вплотную под прицелом лежит сбоку от деда: дальше этого угла чих вбок не отводим

// Щекочет, вдохнул или только что чихнул. Палец снова лежит: сейчас начнёт опять, камеру не дёргаем
const aims = ({ hero: o, stick }) => { const c = o.chih; return !!c && !o.dead && !o.hang && (c.phase === 'tickle' || c.phase === 'inhale' || c.time < KEEP || !c.fly && stick.u === 2); };

// Седой целится зубом: палец ведёт прицел и вверх-вниз (rise), цель выбирает zub.js
const HIGH = 1.3, whirls = ({ hero: { tooth: z } }) => z?.state === 'out' || z?.state === 'aim', flies = ({ hero: { tooth: z } }) => z?.state === 'fly' || z?.state === 'back';

export function makeAim(level) {
  // Что под прицелом: стена, пол, предмет или напарник. Отдаёт, сколько до него, и самого напарника, если это он
  function reach(p, f, me, heroes) {
    let who = null, d = free(level.solids, p.x, p.y, p.z, ...f, FAR, 0); if (level.things) d = min(d, level.things.clear(p.x, p.y, p.z, ...f, d));
    for (const q of heroes) { if (q === me || q.dead) continue; const v = [q.x - p.x, q.y + (q.low ? .35 : .6) - p.y, q.z - p.z], t = v[0] * f[0] + v[1] * f[1] + v[2] * f[2], off = v[0] ** 2 + v[1] ** 2 + v[2] ** 2 - t * t; if (t > 0 && off < .3 && t - sqrt(.3 - off) < d) { d = max(0, t - sqrt(.3 - off)); who = q; } } return [d, who];
  }
  // Ото рта к точке под прицелом. Напарник: прямо в него, даже вплотную. Остальное: не дальше ASIDE от взгляда камеры f, иначе у самой стены чих уходил бы вбок и скакал
  function toward(m, q, f, exact) {
    const v = [q.x - m.x, q.y - m.y, q.z - m.z], l = hypot(...v) || 1, u = v.map(n => n / l), k = u[0] * f[0] + u[1] * f[1] + u[2] * f[2]; if (exact || k > cos(ASIDE)) return u;
    const s = sqrt(max(1e-9, 1 - k * k)); return f.map((n, i) => n * cos(ASIDE) + (u[i] - n * k) / s * sin(ASIDE));
  }
  return {
    // Раз в кадр до chih.step. seats: [{ hero, stick, aim, eye }], man: за дедом человек
    step(seats, man) {
      const heroes = seats.map(s => s.hero); for (const s of seats) {
        const o = s.hero, was = s.aim, a = s.aim = man(s) && aims(s) ? was ?? { yaw: atan2(o.fx, o.fz), down: S.start, feet: false } : null; if (!a || o.chih.fly) continue; // взлетел на чихе: прицел разлетается там, где был, а камера уже ушла за дедом
        const { ray, yaw } = s.eye, tube = !!inTube(level, o, .3); a.yaw = yaw; a.down = tube ? 0 : ray?.down ?? a.down; a.feet = !tube && !o.low && a.down > FEET[a.feet ? 1 : 0];
        const f = ray?.dir ?? [sin(a.yaw) * cos(a.down), -sin(a.down), cos(a.yaw) * cos(a.down)], mouth = { x: o.x + sin(a.yaw) * .3, y: o.y + MOUTH[o.low ? 1 : 0], z: o.z + cos(a.yaw) * .3 }, p = ray?.from ?? mouth, [d, who] = reach(p, f, o, heroes), to = q => ({ x: p.x + f[0] * q, y: p.y + f[1] * q, z: p.z + f[2] * q });
        const hit = to(d), [x, y, z] = ray ? toward(mouth, who ? { x: who.x, y: who.y + (who.hang ? .85 : who.low ? .3 : .62), z: who.z } : hit, f, !!who) : f; a.look = { x, y, z }; a.cross = { ...ray ? hit : to(max(.6, min(d - .1, SHOW))), mid: !tube };
      }
    },
    // Палец повёл прицел: его ведёт камера. Зуб ещё и поднимается выше, чем смотрит она
    turn(s, yaw, pitch) { if (whirls(s)) { s.rise = max(-HIGH, min(HIGH, (s.rise ?? 0) + pitch)); s.eye.turn(yaw, 0, !!pitch); } else s.eye.turn(yaw, pitch); },
    // Зуб: насколько палец увёл прицел вверх или вниз, камера наклоняется следом (nod). Бросил: смотрит, пока зуб летит, и возвращается сама
    rise(s, dt) {
      const held = whirls(s); if (!held && !flies(s)) s.rise = 0; const to = s.rise ?? 0; let nod = s.eye.nod ?? 0; nod += (to - nod) * (1 - Math.exp(-dt * (held ? 26 : 7))); if (!to && Math.abs(nod) < .002) nod = 0; return s.eye.nod = nod;
    },
    who: s => s.aim && !s.hero.chih?.fly ? s.hero : null, // встала ли камера ему за плечо
  };
}
