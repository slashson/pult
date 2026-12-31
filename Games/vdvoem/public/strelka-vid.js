// Картинка стрелки «Золотого часа» (strelka.js), своя её часть: тело того, кто крутится на стрелке, белый свет и итог. Сами часы, свет суток, звёзды и салют рисует карта (chas-*.js).
// Кости деда ставит anim-sedoy.js, как у любого крюка: он висит прямо под зубом. А всё тело мы поворачиваем вокруг его кулаков, вместе с ниткой у рта и в руке. Отпустил вниз головой: докручивается и приземляется на ноги
import * as T from './lib/three.js';
import { calm as still, makeItog, many } from './itog-vid.js';
const { min, max, sin, cos, abs, exp, round, ceil, floor, hypot, sign, PI } = Math, TAU = 2 * PI, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); }, FIST = .85, WAIST = .5; // от ступней до кулаков и до пояса

// Сколько до настоящего Нового года
export function left(now = new Date()) {
  const y = now.getFullYear(), t = (new Date(y + 1, 0, 1) - now) / 6e4, h = floor(t / 60), d = floor(h / 24); if (now.getMonth() === 0 && now.getDate() < 14) return 'Настоящий уже был, а они встретили ещё раз';
  const n = t < 60 ? max(1, floor(t)) : h < 48 ? h : d; return `Раньше всех, до настоящего ещё ${n} ${t < 60 ? many(n, 'минута', 'минуты', 'минут') : h < 48 ? many(n, 'час', 'часа', 'часов') : many(n, 'день', 'дня', 'дней')}`;
}

export function makeView(group, m, { level }) {
  const itog = makeItog({ key: 'chas', title: 'С Новым годом!', best: 'Раньше встречали за', foot: () => left(), list: s => [['chih', s.chih, many(s.chih, 'чих', 'чиха', 'чихов')], ['nazad', s.back, many(s.back, 'минуту отмотали назад', 'минуты отмотали назад', 'минут отмотали назад')], ['zub', s.zub, many(s.zub, 'бросок зубом', 'броска зубом', 'бросков зубом')]] });
  const { a } = m.clock.at, AXIS = new T.Vector3(-sin(a), 0, -cos(a)), P = new T.Vector3(), Q = new T.Quaternion(), BACK = new T.Quaternion(), V = new T.Vector3(), GLOW = new T.Vector3(m.x - 18, 15, -(m.z + 34)); // AXIS: ось стрелок, смотрит от играющих в часы, поэтому плюс это по часовой
  const pose = new WeakMap(), skins = new WeakMap(), bent = new Set(); let spots = [], was = 'day', names = '';

  /* ---------- висит прямо под зубом, как бы ни крутился ---------- */
  const tooth = level.tooth, sense = tooth?.sense; // нитка в осях тела всегда почти вверх, и ветер чиха тоже поворачиваем в эти оси
  if (sense) tooth.sense = (o, turn) => { const s = sense(o, turn); if (!s || !m.rides(o)) return s; const long = s.to ? hypot(s.to.x, s.to.y - FIST * 10, s.to.z) : 6, c = cos(m.turn), n = sin(m.turn), { y, z } = s.wind; s.to = { x: 0, y: FIST * 10 + cos(m.lag) * long, z: -sin(m.lag) * long }; s.wind = { x: s.wind.x, y: y * c - z * n, z: y * n + z * c }; return s; };

  /* ---------- поворот тела ---------- */
  // Угол тела по часовой: пока висит, его ведёт нитка, а отпустил, докручивает сам до ближайшего «на ногах», туда же, куда вертелся
  function angle(o, dt) {
    let s = pose.get(o); if (m.rides(o)) { if (!s) pose.set(o, s = {}); Object.assign(s, { a: m.turn, v: m.spin, h: FIST, to: null, arc: null }); return s; } if (!s) return null;
    if (o.dead || o.held && o.held.by !== m || hypot(o.x - m.x, o.z - m.z) > 16) { pose.delete(o); return null; }
    const arc = o.held?.by === m ? o.held.arc : null; if (arc && !s.arc) s.arc = { from: s.a, to: TAU * ceil((s.a + 1.2) / TAU) }; s.h += (WAIST - s.h) * (1 - exp(-dt * 9));
    if (s.arc) { if (!arc) { pose.delete(o); return null; } s.a = s.arc.from + (s.arc.to - s.arc.from) * soft(arc.t / arc.long / .86); return s; } // полночь: кувырок ровно на один бросок, на колокол встаёт ногами
    s.to ??= TAU * (abs(s.v) > 3.5 ? s.v > 0 ? ceil(s.a / TAU) : floor(s.a / TAU) : round(s.a / TAU)); const k = o.ground ? 500 : 60; for (let i = 0; i < 4; i++) { s.v += (k * (s.to - s.a) - 2 * k ** .5 * .85 * s.v) * dt / 4; s.a += s.v * dt / 4; } if (abs(s.to - s.a) < .015 && abs(s.v) < .2) { pose.delete(o); return null; } return s;
  }
  function tilt({ hero: o, ded, body }, dt) {
    const s = angle(o, dt); if (!s) return; P.set(o.x, o.y + s.h, -o.z); Q.setFromAxisAngle(AXIS, s.a); body.position.sub(P).applyQuaternion(Q).add(P); body.quaternion.premultiply(Q); bent.add(body);
    const own = ded?.userData.tooth; if (!own || !dt) return; const seen = new Set(); for (const n of ['hand', 'fist', 'mouth', 'lip', 'tied']) { const p = own[n]; if (p?.isVector3 && !seen.has(p)) { seen.add(p); p.sub(P).applyQuaternion(Q).add(P); } } // на паузе кости стоят, и точки уже повёрнуты
    if (own.skin && !skins.has(own.skin)) { const f = own.skin, at = P.clone(), q = Q.clone(), back = q.clone().invert(), turn = (p, k) => { V.set(p.x, p.y, p.z).sub(at).applyQuaternion(k).add(at); p.x = V.x; p.y = V.y; p.z = V.z; }, wrap = p => { turn(p, back); f(p); turn(p, q); }; skins.set(wrap, true); own.skin = wrap; }
  }

  const draw = (dt, people) => {
    spots = []; const own = people.filter(p => !p.bot); names = own.map(p => p.label).join(' и '); m.duo = own.length > 1; for (const p of people) tilt(p, dt);
    if (m.mode !== was) { if (m.mode === 'card') { const { had, fresh } = itog.settle(m.card, names); m.fresh = !!(had && fresh); } was = m.mode; }
  };
  draw.half = (hero, camera) => { V.copy(GLOW).project(camera); spots.unshift(V.z < 1 ? { x: clamp((V.x + 1) / 2), y: clamp((1 - V.y) / 2) } : { x: .5, y: .3 }); }; // где на этой половине окно с салютом: оттуда и заливает. Правая половина рисуется первой
  draw.words = (c, { w, h, rem, two }) => {
    for (const b of bent) { b.rotation.x = b.rotation.z = 0; } bent.clear(); // дальше тело снова ставит view.js, а он крутит его только вокруг себя
    const k = m.white; if (k <= .001) return; const tone = still() ? '240 226 204' : '255 246 228'; c.save();
    if (m.mode === 'ring') { const n = two ? 2 : 1, wide = w / n; for (let i = 0; i < n; i++) { const s = spots[i] ?? { x: .5, y: .3 }, cx = (i + s.x) * wide, cy = s.y * h, g = c.createRadialGradient(cx, cy, 0, cx, cy, hypot(max(s.x, 1 - s.x) * wide, max(s.y, 1 - s.y) * h)); for (let j = 0; j <= 12; j++) g.addColorStop(j / 12, `rgb(${tone} / ${soft(k * 1.7 - .7 * soft(j / 12)).toFixed(4)})`); c.save(); c.beginPath(); c.rect(i * wide, 0, wide, h); c.clip(); c.fillStyle = g; c.fillRect(i * wide, 0, wide, h); c.restore(); } c.restore(); return; }
    c.globalAlpha = k; c.fillStyle = `rgb(${tone})`; c.fillRect(0, 0, w, h); itog.draw(c, { w, h, rem }, m.mode === 'card' ? m.time : 99, m.mode === 'back' ? clamp(1 - m.time / .28) : 1); c.restore();
  };
  return draw;
}
