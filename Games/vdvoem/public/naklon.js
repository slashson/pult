// Наклон телефона для полоски чиха: на сколько правый край ниже левого. Считается от силы тяжести, поэтому не уплывает.
// Телефон можно держать хоть лёжа, хоть стоя, любой стороной вбок: за ноль берётся то, как его держали, когда палец лёг.
// Разрешение на датчик спрашивает сам «Пульт» ("needs": ["tilt"] в game.json). Не дали или датчика нет: on === false, метку ведёт палец.
//   const tilt = makeNaklon({ turned: () => turned });   turned: страница стоит, а пульт повёрнут сам (pad.js)
//   tilt.center()   палец лёг        tilt.read()   −1..1, вправо плюс, звать каждый кадр        tilt.on   датчик есть
export const FULL = 17; // градусов до полного хода
const { sin, cos, asin, exp, max, min, PI } = Math, RAD = PI / 180;

// Крен в градусах из углов браузера, плюс: правый край опущен. angle: как повёрнута страница
export function roll({ beta, gamma }, angle = 0, turned = false) {
  const b = beta * RAD, g = gamma * RAD, s = angle * RAD, up = [-cos(b) * sin(g), sin(b)], right = turned ? [-sin(s), -cos(s)] : [cos(s), -sin(s)]; // где для телефона верх и где у пульта право
  return -asin(max(-1, min(1, up[0] * right[0] + up[1] * right[1]))) / RAD;
}

export function makeNaklon({ turned = () => false, from = null, now = () => performance.now() } = {}) {
  let pose = null, zero = 0, out = 0, last = 0; const angle = () => globalThis.screen?.orientation?.angle ?? globalThis.orientation ?? 0, raw = () => pose ? roll(pose, angle(), turned()) : 0;
  if (!from) { try { from = parent.document ? parent : window; } catch { from = window; } } // разрешение получила страница пульта, а игра стоит внутри неё
  // Chrome молчит, пока телефон не сдвинулся хотя бы на 0,1°: тишина значит «держат ровно», а не «датчик пропал»
  from.addEventListener('deviceorientation', e => { if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return; const first = !pose; pose = { beta: e.beta, gamma: e.gamma }; if (first) zero = raw(); });
  return {
    get on() { return !!pose; }, center() { zero = raw(); out = 0; last = now(); },
    read() { const t = now(), dt = min(.1, max(0, t - last) / 1000); last = t; out += (max(-1, min(1, (raw() - zero) / FULL)) - out) * (1 - exp(-dt * 40)); return Math.round(out * 100) / 100; }, // сглаживаем по времени, а не по событиям
  };
}
