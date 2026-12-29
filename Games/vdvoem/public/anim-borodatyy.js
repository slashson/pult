// Движения бородатого деда. Что приходит в step, написано в body.js, кости в dedy.js. Правил игры здесь нет, только позы.
// Он тяжёлый: идёт вразвалку, пузом вперёд, вес целиком переносит с ноги на ногу. Как устроено:
//   поза: у каждого состояния своя (POSE). Тело не прыгает из позы в позу, его тянут пружины: таз быстрее, руки и голова позже;
//   шаг: ключевые позы (касание, осадка, пронос, подъём) кривыми по ключам. Ступня на опоре стоит в точке мира;
//   мясо: пузо, борода, голова и руки получают толчки от настоящих ускорений тела;
//   опора: кулаки в полу, ладони на коленях, ремне и бороде доводит обратная кинематика (hold).
import * as T from './lib/three.js';

const { sin, cos, max, min, abs, exp, sqrt, tanh, hypot, atan2, acos, PI } = Math, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), Q = () => new T.Quaternion();
const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, frac = x => x - Math.floor(x), near = (dt, k) => 1 - exp(-dt * k), wrap = a => a - Math.round(a / TAU) * TAU, two = fn => [0, 1].map(i => fn(i, i ? 1 : -1));

/* ---------- числа ---------- */
const GAIT = { beat: 5.3, wind: 13, reach: [3.5, 4.4], stay: .6, bounce: .75, wide: 1.08 }; // шагов в секунду на бегу; на какой скорости темп набирается; сколько стопа едет под дедом; дольше этой доли цикла не стоит; подскок; ноги врозь
const ANKLE = .45, STRETCH = 1.28, SPIN = .46, G = 600, SHUT = .7; // высота щиколотки, насколько тянется нога, секунд на оборот второго прыжка, тяжесть при падении, поворот века, когда глаз закрыт

/* ---------- кривая по ключам [время, значение]: в крайних точках мягко встаёт, лишних выбросов не даёт. loop: по кругу с периодом 1 ---------- */
function curve(list, loop = false) {
  const n = list.length, at = i => { const k = Math.floor(i / n), [x, y] = list[i - k * n]; return [x + k, y]; }, slope = i => { if (!loop && (i <= 0 || i >= n - 1)) return 0; const [a, b, c] = [at(i - 1), at(i), at(i + 1)], h = b[0] - a[0], k = c[0] - b[0], d = (b[1] - a[1]) / h, e = (c[1] - b[1]) / k; return d * e <= 0 ? 0 : 3 * (h + k) / ((2 * k + h) / d + (k + 2 * h) / e); }, m = list.map((_, i) => slope(i));
  return t => {
    let i = 0; if (loop) { t = frac(t); i = -1; while (i < n - 1 && list[i + 1][0] <= t) i++; } else { if (t <= list[0][0]) return list[0][1]; if (t >= list[n - 1][0]) return list[n - 1][1]; while (list[i + 1][0] <= t) i++; }
    const [x, y] = at(i), [p, q] = at(i + 1), h = p - x, u = (t - x) / h, a = m[(i + n) % n], b = m[(i + 1) % n]; return y * (1 + 2 * u) * (1 - u) ** 2 + a * h * u * (1 - u) ** 2 + q * u * u * (3 - 2 * u) + b * h * u * u * (u - 1);
  };
}
const linger = (x, k = 1.7) => tanh(k * x) / tanh(k); // волна, которая задерживается в крайних точках: вес постоял на ноге

/* ---------- шаг по ключам. 0 касание, 1 касание другой ногой ---------- */
const STEP = {
  drop: curve([[0, .02], [.13, -.27], [.25, -.27], [.52, .04], [.75, .16]], true), // таз: касание, осадка, пронос, подъём
  way: [curve([[0, 0], [.08, -.025], [.5, .52], [.9, 1.03], [1, 1]]), curve([[0, 0], [.14, -.08], [.4, .42], [.84, 1.08], [1, 1]]), curve([[0, 0], [.45, .6], [.8, 1.07], [1, 1]])], // стопа по воздуху вперёд: шагом, бегом, крадучись
  lift: [curve([[0, 0], [.4, .42], [.8, .2], [1, 0]]), curve([[0, 0], [.2, .8], [.42, .4], [.75, .36], [1, 0]]), curve([[0, 0], [.35, .55], [.7, .5], [1, 0]])],
  heel: [curve([[0, .5], [.12, .68], [.5, .05], [.88, -.3], [1, -.26]]), curve([[0, .85], [.18, 1.2], [.5, .55], [.88, -.3], [1, -.26]]), curve([[0, .9], [.25, 1.05], [.6, .5], [1, .5]])], // наклон стопы: носок вниз, потом носок на себя
  roll: [curve([[0, -.26], [.24, 0], [.55, 0], [1, .5]]), curve([[0, -.26], [.2, 0], [.42, .06], [1, .85]]), curve([[0, .5], [.3, .16], [.6, .2], [1, .9]])], // перекат на опоре
};

/* ---------- живые жесты, пока стоит: время в секундах ---------- */
const ACTS = {
  belt: { last: 1.6, y: curve([[0, 0], [.34, -.32], [.62, .1], [.8, -.06], [1.02, .14], [1.5, 0]]), tilt: curve([[0, 0], [.4, 0], [.66, .11], [1.02, -.11], [1.4, 0]]), nod: curve([[0, 0], [.3, .42], [1.05, .3], [1.5, 0]]), hands: [.22, 1.2] }, // подтянул штаны
  look: { last: 2.5, look: curve([[0, 0], [.35, -.75], [1.05, -.8], [1.5, .7], [2.1, .74], [2.5, 0]]), nod: curve([[0, 0], [.6, -.06], [1.3, .1], [1.9, -.04], [2.5, 0]]) }, // огляделся
  beard: { last: 2.5, nod: curve([[0, 0], [.5, -.16], [2, -.12], [2.5, 0]]), cock: curve([[0, 0], [.5, .07], [2, .06], [2.5, 0]]), look: curve([[0, 0], [.5, .18], [2, .14], [2.5, 0]]), brow: curve([[0, 0], [.4, .7], [2, .5], [2.4, 0]]), lid: curve([[0, 0], [.6, .34], [1.9, .34], [2.3, 0]]), hands: [.1, 2.05] }, // погладил бороду
  pat: { last: 1.7, bow: curve([[0, 0], [.4, -.07], [1.2, -.07], [1.7, 0]]), nod: curve([[0, 0], [.35, .3], [1.2, .26], [1.6, 0]]), hands: [.1, 1.25] }, // похлопал по пузу
};
const stroke = curve([[.3, 0], [.85, 1], [1.05, .1], [1.75, 1]]), patting = curve([[.35, 0], [.45, 1], [.6, .1], [.72, 1], [.86, .1], [.98, 1], [1.2, .3]]);

// Упёрся, а оно не идёт: присел и собрался, навалился, дрожит, сорвалась нога, выдохнул. Время в долях захода
const HEAVE = { last: 1.7, force: curve([[0, 0], [.1, -.45], [.27, .7], [.45, 1], [.6, .92], [.68, -.1], [.8, -.3]], true), slip: [.6, .7], drop: curve([[0, 0], [.6, 0], [.67, 1], [.78, .55], [.95, 0]], true) };

/* ---------- позы ---------- */
// Таз: x y z сдвиг, lean наклон вперёд, tilt крен, turn поворот. Спина: bow, bend. Грудь: puff, twist, rock. Голова: nod look cock от мира, а не от груди.
// arm: куда смотрят плечо и предплечье [в сторону, вверх, вперёд], если корпус прямой: руки висят от плеч отвесно, как бы он ни наклонился. p ладонью назад, h кисть к ладони, f кулак (меньше нуля пальцы врозь)
// Лицо: lid 0 смотрит спокойно, 1 глаза закрыты, -1 вытаращены, brow брови вверх
const BODY = ['x', 'y', 'z', 'lean', 'tilt', 'turn', 'bow', 'bend', 'puff', 'twist', 'rock', 'nod', 'look', 'cock', 'lid', 'brow'], ARM = ['a', 'b', 'w', 'e', 'p', 'h', 'f'], KEYS = [...BODY, ...ARM.flatMap(k => [k + 0, k + 1])];
const POSES = {
  stand: { y: -.05, lean: -.03, bow: -.05, puff: -.02, nod: .04, arm: [[.72, -.7, -.06], [.02, -.9, .42]], p: .35, f: .12, lid: .04 },
  walk: { y: -.14, lean: -.03, bow: -.07, puff: .02, nod: .04, p: .4, f: .25, lid: .04 },
  run: { y: -.42, lean: .17, bow: .03, puff: .07, nod: .02, f: .9, brow: -.3 },
  low: { y: -1.2, z: -1.42, lean: .42, bow: .24, puff: .2, nod: .1, arm: [[.55, -.78, .3], [-.3, -.62, .72]], p: .6, h: .45, f: .2, brow: .3 },
  sneak: { y: -.86, z: -.85, lean: .4, bow: .3, puff: .27, nod: .06, brow: .5, lid: -.15 },
  roof: { y: -.88, z: -1.7, lean: .66, bow: .46, puff: .44, nod: 1.1, arm: [[.7, -.6, .4], [.1, -.75, .65]], p: 1, f: -.1, lid: -.4, brow: .7 },
  up: { y: .22, lean: .02, bow: -.14, puff: -.2, nod: -.2, arm: [[.85, .45, .28], [.5, .84, .2]], p: .2, h: -.2, f: -.3, lid: -.3, brow: .8 },
  top: { y: .12, lean: .1, bow: .06, puff: .03, nod: .1, arm: [[.9, -.34, .26], [.8, -.2, .56]], p: .8, h: -.25, f: -.6, lid: -.4, brow: .7 },
  down: { y: .02, lean: .1, bow: 0, puff: -.02, nod: .26, arm: [[.88, .45, .12], [.45, .88, .15]], p: .9, h: -.3, f: -.7, lid: -.9, brow: 1 },
  land: { y: -1.05, z: -.6, lean: .42, bow: .26, puff: .2, nod: .26, arm: [[.74, -.62, -.26], [.3, -.85, .42]], p: .6, h: -.3, f: -.3, lid: .95, brow: -.6 },
  smash: { y: .1, z: .1, lean: -.16, bow: -.26, puff: -.3, nod: .15, arm: [[.78, .62, -.1], [.3, .92, -.25]], f: 1, lid: -.6, brow: -1 },
  hit: { y: -1.36, z: -1.2, lean: .55, bow: .36, puff: .3, nod: .5, arm: [[.74, -.62, .3], [.1, -.95, .3]], f: 1, lid: 1, brow: -1 },
  rise: { y: -.7, z: -.65, lean: .4, bow: .3, puff: .2, nod: .12, arm: [[.86, -.48, .16], [-.52, -.62, .58]], p: .7, f: .1, lid: .4, brow: .3 },
  hug: { y: .16, lean: .04, bow: .02, puff: -.04, nod: .02, arm: [[.45, -.45, .77], [-.75, .2, .63]], p: .3, h: .3, f: .6, lid: .9, brow: .4 },
  skid: { y: -.55, z: -.25, lean: -.12, bow: .1, puff: .12, nod: .1, arm: [[.85, -.2, .45], [.5, .25, .85]], p: .8, h: -.4, f: -.6, lid: -.5, brow: .6 },
  // толкает: cart лёгкое, почти прямыми руками; haul тяжёлое, налёг; side совсем тяжёлое, плечо вперёд, щекой к предмету (здесь вперёд идёт x > 0, другое плечо получается отражением). Голова у него шире плеч, поэтому повёрнута: прямо она воткнулась бы носом
  cart: { y: -.34, lean: .24, bow: .06, puff: .04, nod: -.08, look: .6, cock: .07, arm: [[.55, -.35, .76], [.05, .2, .98]], p: 1, f: -1, lid: .08, brow: -.35 },
  haul: { y: -.62, lean: .46, bow: .14, puff: .08, nod: -.2, look: .85, cock: .05, arm: [[.8, -.45, .4], [-.05, .3, .95]], p: 1, f: -1, lid: .34, brow: -.85 },
  side: { y: -.78, lean: .54, tilt: -.05, turn: -.2, bow: .17, puff: .08, twist: -.17, nod: -.24, look: -.95, cock: -.04, arm: [[.8, -.5, .3], [.1, .6, .8]], p: 1, f: -1, lid: .5, brow: -1 },
  duck: { y: -1.05, lean: .66, bow: .24, puff: .16, nod: -.16, look: .75, cock: .05, arm: [[.7, -.3, .6], [.05, .2, .97]], p: 1, f: -1, lid: .2, brow: -.6 }, // то же пригнувшись
  // размах рук: вперёд и назад
  walkF: { arm: [[.66, -.7, .2], [-.1, -.64, .76]], p: .3, h: .12, f: .3 }, walkB: { arm: [[.66, -.64, -.42], [.12, -.97, -.2]], p: .55, h: -.12, f: .2 },
  runF: { arm: [[.72, -.55, .42], [-.46, .3, .84]], p: .1, f: .95 }, runB: { arm: [[.8, -.16, -.6], [.05, -.74, .67]], p: .25, h: .1, f: .9 },
  sneakF: { arm: [[.62, -.5, .55], [-.35, .42, .84]], p: 1, h: .95, f: .35 }, sneakB: { arm: [[.7, -.62, .16], [-.28, .05, .96]], p: 1, h: .7, f: .3 },
};
// Как быстро кость идёт за позой (рад/с) и насколько гасится качание: таз ведёт, руки и голова догоняют
const PULL = { x: [26, .9], y: [34, .72], z: [30, .9], lean: [27, .8], tilt: [24, .8], turn: [24, .8], bow: [25, .7], bend: [22, .7], puff: [22, .66], twist: [20, .7], rock: [20, .7], nod: [18, .62], look: [15, .8], cock: [15, .6], lid: [38, 1], brow: [24, .7], a: [21, .6], b: [19, .6], w: [18, .7], e: [17, .55], p: [15, .7], h: [14, .4], f: [24, .8] };

class Spring { // толчок и возврат
  x = 0; v = 0; constructor(w, damp, lim = 9) { this.w = w; this.c = 2 * damp * w; this.lim = lim; }
  step(dt, to = 0) { for (let n = Math.ceil(dt * 200), h = dt / n, i = 0; i < n; i++) { this.v += ((to - this.x) * this.w * this.w - this.v * this.c) * h; this.x += this.v * h; } if (abs(this.x) > this.lim) { this.x = clamp(this.x, -this.lim, this.lim); this.v *= .5; } return this.x; }
}

// Чем голова упирается первой, от её кости: нос, брови, лоб, темя, щёки, виски, борода
const SKULL = [[0, 1.6, 3.4], [1.4, 2.9, 2.75], [-1.4, 2.9, 2.75], [0, 3.6, 2.7], [0, 4.8, 1.2], [2.05, .9, 2.1], [-2.05, .9, 2.1], [2.15, 2.8, 1.95], [-2.15, 2.8, 1.95], [0, -.4, 2.8], [1.4, -.3, 2.35], [-1.4, -.3, 2.35], [0, 5.6, .1], [1.5, 5, .5], [-1.5, 5, .5]].map(v => V(...v));

/* ---------- две кости до цели ---------- */
const m4 = new T.Matrix4(), S1 = V(), D1 = V(), F1 = V(), U = V(), N = V(), P = V(), J = V(), qa = Q(), qb = Q(), qc = Q(), E = new T.Euler();
const frame = (q, dir, hinge) => { D1.copy(dir).normalize(); S1.copy(hinge).addScaledVector(D1, -hinge.dot(D1)).normalize(); return q.setFromRotationMatrix(m4.makeBasis(S1, D1, F1.crossVectors(S1, D1))); }, turnQ = (q, x, y, z) => q.setFromEuler(E.set(x, y, z, 'YXZ'));
class Limb { // hinge: ось сустава. Нога и рука сгибаются вокруг неё в свою сторону
  constructor(upper, lower, end, hinge, stretch) { const u = lower.userData.home, l = end.userData.home; Object.assign(this, { upper, lower, end, u, l, stretch, a: upper.userData.home, q1: Q(), q2: Q(), p1: Q(), p2: Q() }); this.uq = frame(Q(), u, hinge).invert(); this.lq = frame(Q(), l, hinge).invert(); }
  solve(to, hinge) { // to в осях родителя. Ответ: повороты q1 и q2 от родителя и растяжение k
    U.copy(to).sub(this.a); const d = max(.05, U.length()), A = this.u.length(), B = this.l.length(), k = clamp(d / (A + B) / .99, 1, this.stretch), a = A * k, b = B * k, r = clamp(d, abs(a - b) + .1, (a + b) * .9995); U.divideScalar(d);
    N.copy(hinge).addScaledVector(U, -hinge.dot(U)).normalize(); P.crossVectors(N, U); const x = (a * a - b * b + r * r) / (2 * r), h = sqrt(max(0, a * a - x * x)); J.copy(U).multiplyScalar(x).addScaledVector(P, h);
    frame(qa, J, N); this.q1.copy(qa).multiply(this.uq); U.multiplyScalar(r).sub(J); frame(qa, U, N); this.q2.copy(qa).multiply(this.lq); this.k = k; return this;
  }
}

export function makeAnim(ded) {
  const B = ded.userData.bones; if (!B) return null; const home = k => B[k].userData.home, palms = ded.userData.palms ?? two((i, s) => ({ f: V(s * .05, -.97, .24), n: V(-s, 0, .1), side: V(-.1, -s * .25, -s * .96) }));
  /* ---------- плечо и локоть: углы из направлений ---------- */
  const u0 = two(i => home('fore' + i).clone().normalize()), l0 = two(i => home('hand' + i).clone().normalize()), elbow = two(i => u0[i].clone().cross(l0[i]).normalize()), flex0 = acos(u0[1].dot(l0[1]));
  const armQ = (q, i, a, b, w) => { const s = i ? 1 : -1; return q.setFromEuler(E.set(-a, 0, s * b, 'XYZ')).multiply(qc.setFromAxisAngle(u0[i], s * w)); };
  const aim = ([u, l]) => { const A = V(...u).normalize(), L = V(...l).normalize(), [O, M] = [u0[1], l0[1]], b = atan2(-O.y, O.x) - acos(clamp(A.x / hypot(O.x, O.y), -1, 1)), y = sin(b) * O.x + cos(b) * O.y; let a = wrap(atan2(O.z, y) - atan2(A.z, A.y)); if (a < -1.7) a += TAU;
    L.applyQuaternion(armQ(qa, 1, a, b, 0).clone().invert()); const n = M.clone().addScaledVector(O, -O.dot(M)), k = L.clone().addScaledVector(O, -O.dot(L)); return { a, b, w: atan2(O.dot(n.clone().cross(k)), n.dot(k)), e: acos(clamp(O.dot(L), -1, 1)) - flex0 }; };
  const POSE = Object.fromEntries(Object.entries(POSES).map(([name, o]) => { const p = {}; for (const k of BODY) p[k] = o[k] ?? 0; const r = o.arm ? aim(o.arm) : { a: 0, b: 0, w: 0, e: 0 }; for (const i of [0, 1]) for (const k of ARM) p[k + i] = r[k] ?? o[k] ?? 0; return [name, p]; }));
  for (const n of ['walk', 'run', 'sneak']) for (const i of [0, 1]) for (const k of ['a', 'b', 'w', 'e']) POSE[n][k + i] = (POSE[n + 'F'][k + i] + POSE[n + 'B'][k + i]) / 2;
  const flip = o => { const p = { ...o }; for (const k of ['x', 'tilt', 'turn', 'bend', 'twist', 'rock', 'look', 'cock']) p[k] = -p[k]; for (const k of ARM) { p[k + 0] = o[k + 1]; p[k + 1] = o[k + 0]; } return p; }, SIDE = [flip(POSE.side), POSE.side];
  const over = (p, q, w) => { if (w > .0005) for (const k of KEYS) p[k] += (q[k] - p[k]) * w; return p; };

  const legs = two(i => new Limb(B['leg' + i], B['shin' + i], B['foot' + i], V(-1, 0, 0), STRETCH)), arms = two(i => new Limb(B['arm' + i], B['fore' + i], B['hand' + i], elbow[i].clone().negate(), 1.08));
  const feet = two((i, s) => ({ s, i, x: s * GAIT.wide, z: 0, up: 0, pitch: 0, yaw: s * .1, stand: false, p: 1, wx: 0, wz: 0, wyaw: 0, wy: 0, from: {}, at: V(s * GAIT.wide, ANKLE, 0), v: V(), tip: 0, ball: V(s * .15, -ANKLE, .82), heel: V(-s * .07, -ANKLE, -.42), off: V(), offp: 0, grip: 0, goal: 0, quick: .17, cut: 0, hz: 0 }));
  const hold = two(() => ({ kind: '', w: 0, m: 1, time: .1, x: 0, z: 0, at: V(), q: Q(), from: V(), fromQ: Q(), seen: V(), seenQ: Q(), bend: V(), was: V(), a: Q(), b: Q(), c: Q(), long: 0 }));
  const basis = (q, f, n) => { S1.copy(n).addScaledVector(f, -n.dot(f)).normalize(); return q.setFromRotationMatrix(m4.makeBasis(D1.crossVectors(f, S1), f, S1)); }, rest = palms.map(o => basis(Q(), o.f.clone().normalize(), o.n).invert()), handTo = (q, i, f, n) => basis(q, f.normalize(), n).multiply(rest[i]); // кисть: куда пальцы и куда ладонь
  const FROM = { floor: 'hit', knee: 'rise', crawl: 'roof', belt: 'rise', beard: 'hug', pat: 'hug', push: 'haul' }, plane = Object.fromEntries(Object.entries(FROM).map(([kind, n]) => { const o = POSE[n]; return [kind, two(i => elbow[i].clone().applyQuaternion(armQ(qa, i, o['a' + i] + o.lean + o.bow + o.puff, o['b' + i], o['w' + i])))]; })); // куда смотрит локоть, пока кисть держится
  const take = (h, kind, time) => { if (h.kind === kind) return; h.kind = kind; h.time = time; h.m = 0; h.w = 1; h.from.copy(h.seen); h.fromQ.copy(h.seenQ); h.bend.copy(h.was); };
  const p = { ...POSE.stand }, vel = Object.fromEntries(KEYS.map(k => [k, 0])), was = { ...p }, pace = { ...vel }; // поза и скорости; прошлый кадр целиком, вместе с шагом
  const M = { belly: new Spring(23, .2, .5), slosh: new Spring(17, .22, .45), beard: new Spring(12, .28, 1.1), wag: new Spring(11, .28, .7), tip: new Spring(10.5, .42, .5), nod: new Spring(15, .42, .55), arm: new Spring(13, .34, 1.2), flop: new Spring(16, .3, .9), hang: new Spring(17, .5, 2), bank: new Spring(12, .75, .3), squash: new Spring(27, .36, .17), give: new Spring(13, .42, .9) };
  const inv = new T.Matrix4(), W1 = V(), A = V(), C = V(), qh = Q(), qi = Q(), qw = Q(), spot = {}, rot = {}; for (const k of ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'arm0', 'arm1', 'fore0', 'fore1', 'knee0', 'knee1']) { spot[k] = V(); rot[k] = Q(); }
  const fk = (k, up) => { spot[k].copy(B[k].position).applyQuaternion(rot[up]).add(spot[up]); rot[k].copy(rot[up]).multiply(B[k].quaternion); };
  let ph = 0, still = 0, moving = false, ground = true, first = true, lead = 0, air = 0, spin = -1, spun = 0, thud = 9, landed = 9, depth = 0, gait = 0, stopT = 9, dir = [0, 1], drive = 0, rush = 0, pastSpeed = 0, blink = 2, gaze = 0, gazeT = 1, act = null, wait = 3.5, turnNo = 0, crawl = 0, brace = 0, rise = 0;
  // толкание: heavy насколько тяжело, jam не идёт, press сколько толкает, shoulder повернулся плечом side, grind сколько упирается впустую, way куда отвернул голову, ride подался к предмету (room сколько пускает голова), seat где таз, paddle руки по шару, loom шар нависает
  let heavy = 0, jam = 0, press = 0, shoulder = 0, side = 1, way = -1, swap = 0, grind = 0, ride = 0, rideV = 0, away = 0, room = 9, loom = 0, reachY = 5, seat = 0, paddle = 0, tired = 0, lungs = 0, boot = 0, bootI = 0, surf = null; const aux = { ...POSE.haul }, grabs = two(() => ({ at: V(), q: Q() })), flat = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: -1 }, plain = (x, y) => { flat.x = x; flat.y = y; return flat; }; const old = { vx: 0, vz: 0, vy: 0, y: 0 }, shrug = V();

  const bodyYaw = () => { ded.getWorldQuaternion(qw); return E.setFromQuaternion(qw, 'YXZ').y; };
  const plant = (f, yaw) => { f.stand = true; f.p = 1; W1.set(f.x, 0, f.z).applyMatrix4(ded.matrixWorld); f.wx = W1.x; f.wz = W1.z; f.wyaw = yaw + f.yaw; }, lift = f => { f.stand = false; f.p = 0; f.from = { x: f.x, z: f.z, pitch: f.pitch, yaw: f.yaw, up: f.up }; };
  const ankle = f => { const v = f.pitch > 0 ? f.ball : f.heel; A.copy(v).applyEuler(E.set(0, f.yaw, 0, 'YXZ')); C.copy(v).applyEuler(E.set(f.pitch, f.yaw, 0, 'YXZ')); return f.at.set(f.x + A.x - C.x, ANKLE + A.y - C.y + f.up - f.cut, f.z + A.z - C.z); };
  const carry = () => { gait = 0; for (const k of KEYS) { p[k] = was[k]; vel[k] = clamp(pace[k], -16, 16); } }; // шаг кончился: тело летит дальше с того места и с той скоростью, где было

  return function step(s, dt) {
    if (first) { ded.updateWorldMatrix(true, false); const yaw = bodyYaw(); for (const f of feet) plant(f, yaw); first = false; } if (!(dt > 0)) return; dt = min(dt, .05);
    ded.updateWorldMatrix(true, false); inv.copy(ded.matrixWorld).invert(); const yaw = bodyYaw(), t = s.t, speed = s.speed, has = k => s.events.includes(k), run = soft(17, 48, speed), low = s.low ? 1 : 0;

    /* ---------- новости ---------- */
    if (!s.ground && ground) carry();
    if (has('jump')) { lead = feet[0].z < feet[1].z ? 1 : 0; for (const f of feet) if (f.stand) { f.grip = .07; f.wy = s.y; } M.squash.v += 2.6; M.belly.v -= 7; M.nod.v += 1.5; p.y -= .75; vel.y = 14; vel.a0 += 9; vel.a1 += 9; }
    if (has('second')) { spin = 0; lead = 1 - lead; M.squash.v += 2.2; M.belly.v -= 6; }
    if (has('slam')) { spin = -1; spun = wrap(spun); M.squash.v += 2; }
    if (has('land')) { landed = 0; const k = depth = clamp(s.hit / 270); M.squash.v -= 1.2 + 2.6 * k; M.belly.v -= 4 + 8 * k; M.nod.v += 1.5 + 4 * k; vel.y -= 20 * k; vel.lean += 2.5 * k; vel.bow += 2 * k; }
    if (has('thud')) { thud = 0; landed = 9; M.squash.v -= 5.2; M.belly.v -= 13; M.nod.v += 6; M.beard.v += 10; }
    if (has('stand')) { M.belly.v -= 3; M.squash.v += 1; vel.y += 5; } if (has('low') && s.ground) { M.belly.v -= 3; M.nod.v += 1.5; }
    if (has('brace')) { M.belly.v -= 3; M.nod.v += 1; } if (has('budge')) { M.belly.v -= 4; M.tip.v += .8; vel.y += 3; vel.brow += 26; } if (has('stall')) { M.belly.v -= 7; M.nod.v += 2.5; M.beard.v += 5; }
    if (has('kick')) { boot = .22; bootI = feet[0].stand === feet[1].stand ? feet[0].z > feet[1].z ? 0 : 1 : feet[0].stand ? 1 : 0; M.nod.v += 1; }

    /* ---------- толкает: что перед ним и насколько оно тяжёлое ---------- */
    const sh = s.shove ?? null, gap = s.wall - 4.2, rushing = s.vz > 20 && abs(s.vx) < .35 * s.vz, atWall = !sh && s.ground && !s.low && s.push > .15 && (gap < 1.2 && speed < 14 || rushing && gap / s.vz < .11), soon = !sh && s.ground && s.push > .15 && rushing && (s.ahead ?? Infinity) - 4.4 < .135 * s.vz, on = !!sh || atWall || soon; // упёрся или вот-вот упрётся
    if (sh) surf = sh.face; else { flat.z = min(40, s.wall, s.ahead ?? Infinity); surf = plain; } brace += (on - brace) * near(dt, on ? 26 : 12); press = on ? press + dt : 0;
    { const e = sh ? sh.effort : atWall && speed < 14 ? 1 : 0; heavy += (e - heavy) * near(dt, e > heavy ? 10 : 5); const j = sh ? sh.stuck : atWall && gap < .8 && speed < 5 ? 1 : 0; jam += (j - jam) * near(dt, 12); }
    swap -= dt; const strong = soft(.03, .36, heavy), round = !!sh && (sh.shape === 'ball' || abs(sh.roll) > 2), sideways = on && !s.low && !round && (!sh || sh.top > 8.5) && heavy > (shoulder > 0 ? .5 : .6) && press > (sh ? .42 : 1.2) && swap < 0;
    if (on && brace < .05) way = feet[0].z > feet[1].z ? 1 : -1; if (sideways && shoulder <= 0) { side = swap > -9 && press > 2.5 ? 1 - side : way > 0 ? 0 : 1; way = side ? -1 : 1; } shoulder = clamp(shoulder + (sideways ? dt / .36 : -dt / .26)); if (!on) swap = -10;
    const sideIn = soft(0, 1, shoulder) * soft(0, .6, brace), round0 = grind; grind = on && jam > .5 ? grind + (swap > -9 && swap > -.3 ? 0 : dt / HEAVE.last) : 0; if (sideways && Math.floor(grind) > Math.floor(round0) && Math.floor(grind) % 2 === 0) swap = .3; const since = swap > -9 ? .3 - swap : 9, other = soft(0, .24, since) * soft(.74, .42, since); // два захода плечом не помогли: выдохнул, глянул на предмет, перехватил руки и упёрся другим
    const push = grind > 0 ? HEAVE.force(grind) * soft(.4, .8, jam) : 0, drop = grind > 0 ? HEAVE.drop(grind) * soft(.4, .8, jam) : 0; tired = clamp(tired + dt * (heavy > .3 && on ? .32 * heavy : -.22)); if (sh) paddle += dt * clamp(sh.roll / 4.2, -2.9, 2.9);
    const dvz = clamp(s.vz - old.vz, -90, 90), dvx = clamp(s.vx - old.vx, -90, 90); old.vz = s.vz; old.vx = s.vx;
    if (s.ground && ground) { M.tip.v -= dvz * (dvz < 0 ? .088 * (1 - .8 * brace) : .01); M.slosh.v -= dvz * .07; M.beard.v -= dvz * .05; M.arm.v -= dvz * (dvz < 0 ? .08 : .05); M.nod.v -= dvz * .03; M.wag.v -= dvx * .05; M.give.v += dvz * .15 * brace; }
    thud += dt; landed += dt; air = s.ground ? 0 : air + dt;

    /* ---------- темп: из настоящей скорости ---------- */
    const went = moving, braking = went && s.ground && ground && speed < 60 && (pastSpeed - speed) / dt > 600; moving = s.ground && !braking && (moving ? speed > 3 : speed > (stopT < .15 ? 6 + pastSpeed : 6)); pastSpeed = speed; rush = max(speed / 70, rush - dt * 6); drive = max(drive * exp(-dt * 5), s.ground && ground ? clamp(dvz / dt / 700) : 0); stopT += dt;
    if (went && !moving && s.ground) { // встал: свободная нога упирается впереди, вторая подходит следом
      stopT = 0; carry(); const [a, b] = feet, n = a.stand === b.stand ? (a.stand ? a.z > b.z : a.p > b.p) ? 0 : 1 : a.stand ? 1 : 0, k = clamp(rush); vel.y -= 9 * k; for (const f of feet) { f.goal = f.i === n ? .15 + .6 * k : -.25 * k - .05; f.quick = f.i === n ? .08 : .15; if (!f.stand || f.i === n) lift(f); }
    }
    const beat = mix(GAIT.beat * (1 - exp(-speed / GAIT.wind)), 7 * (1 - exp(-speed / 9)), low) * (1 + .16 * brace * strong) + .01, reach = mix(mix(...GAIT.reach, run), 3.8, low), load = brace * strong, duty = min(GAIT.stay, reach * beat / (2 * max(speed, .1))), len = min(reach, 2 * GAIT.stay * speed / beat); // len: сколько стопа едет под дедом на самом деле
    if (moving) { const k = near(dt, 22); dir = [mix(dir[0], s.vx / speed, k), mix(dir[1], s.vz / speed, k)]; if (!went) { const f = feet[0].x * dir[0] + feet[0].z * dir[1] < feet[1].x * dir[0] + feet[1].z * dir[1] ? 0 : 1; if (ground) ph = frac(duty * .15 - (1 - f) / 2); } ph = frac(ph + beat / 2 * dt); }
    gait += ((moving ? soft(2, 14, speed) : 0) - gait) * near(dt, 16); still = speed < 1 && s.ground && !s.low && thud > .9 && landed > .5 && brace < .02 ? still + dt : 0;
    const fell = s.ground && !ground; if (fell && moving) ph = lead ? .5 : 0;

    /* ---------- ступни ---------- */
    const front = way > 0 ? 0 : 1, wide = mix(mix(GAIT.wide, .92, run), 1.4, low), base = mix(mix(0, -.15, low), seat - .35 * strong, brace), hipTurn = (side ? -1 : 1) * .3 * sideIn, sliding = grind > 0 && frac(grind) > HEAVE.slip[0] && frac(grind) < HEAVE.slip[1], skid = s.ground ? soft(6, 40, -s.vz) : 0, spinning = soft(9, 24, abs(s.turn)); // развернулся рывком: ступни проворачиваются вместе с телом
    feet.forEach((f, i) => {
      const c = frac(ph + i / 2), tx = f.s * wide + dir[0] * len * .4, tz = base + dir[1] * len * .4, out = f.s * mix(mix(.14, .02, run), .3, low) + hipTurn * (i === side ? .35 : .95), toe = i === front ? 0 : .55 * brace * mix(.6, 1, strong);
      if (!s.ground) { f.stand = false; return; }
      if (fell) { f.x = f.at.x; f.z = f.at.z; f.up = max(0, f.at.y - ANKLE); f.pitch = 0; f.yaw = out; if (moving && i !== lead) { f.stand = false; f.p = .5; f.from = { x: f.x, z: f.z, pitch: .8, yaw: out, up: 0 }; f.off.copy(f.at); f.fell = true; } else { f.up = 0; plant(f, yaw); } }
      const x0 = f.x, z0 = f.z, y0 = f.up, p0 = f.pitch, yaw0 = f.yaw;
      if (f.stand) { W1.set(f.wx, 0, f.wz).applyMatrix4(inv); f.x = W1.x; f.z = W1.z; f.yaw = clamp(wrap(f.wyaw - yaw), -1.2, 1.2); if (spinning) { f.x = mix(f.x, x0 - s.vx * dt, spinning); f.z = mix(f.z, z0 - s.vz * dt, spinning); f.yaw = mix(f.yaw, yaw0, spinning); plant(f, yaw); } }
      if (moving && skid < .3) {
        if (c < duty) { if (!f.stand) { A.set(tx - dir[0] * len * c / duty - x0, 0, tz - dir[1] * len * c / duty - z0).clampLength(0, .45 + speed * dt); f.x = x0 + A.x; f.z = z0 + A.z; f.yaw = out; f.up = 0; f.off.y = min(1, y0); plant(f, yaw); } const r = c / duty; f.pitch = low ? STEP.roll[2](r) : mix(STEP.roll[0](r), STEP.roll[1](r), run); if (load > .001) f.pitch = mix(f.pitch, STEP.roll[2](r), load); f.up = 0; f.p = 1; }
        else { if (f.stand) lift(f); const q = f.p = (c - duty) / (1 - duty), go = n => low ? STEP[n][2](q) : mix(STEP[n][0](q), STEP[n][1](q), run), k = go('way'); f.x = mix(f.from.x, tx, k) + f.s * mix(mix(.22, .14, run), .3, low) * sin(PI * q); f.z = mix(f.from.z, tz, k); f.up = go('lift'); f.pitch = go('heel'); if (load > .001) { f.pitch = mix(f.pitch, STEP.heel[2](q), load); f.up *= 1 - .3 * load; } if (q < .12) f.pitch = mix(f.from.pitch, f.pitch, q / .12); f.yaw = mix(f.from.yaw, out, k); }
      } else { // стоит или переступает на месте. После остановки нога какое-то время остаётся впереди
        const hx = f.s * mix(wide, 1.25, skid), hz = base + mix(f.goal * mix(1, .5, low), i === front ? .65 : -1.45, brace) + speed * speed / 1900 - skid * (i === lead ? 1.3 : .2), hy = f.s * mix(.2, .34, low) + hipTurn * (i === side ? .35 : .95), far = hypot(f.x - hx, f.z - hz) + abs(wrap(f.yaw - hy)) * .45;
        if (skid > .3 && f.stand) { const k = near(dt, 30); f.x = mix(f.x, hx, k); f.z = mix(f.z, hz, k); f.pitch *= 1 - k; plant(f, yaw); }
        else if (f.stand && sliding && i !== front) { f.z -= 10 * dt; f.pitch += (.75 - f.pitch) * near(dt, 20); plant(f, yaw); } // буксует
        else if (f.stand && (far > .34 || abs(f.pitch - toe) > .3) && feet[1 - i].stand) { lift(f); if (stopT > .4) f.quick = .17; }
        if (!f.stand) { if (brace > .01 && abs(hz - f.hz) > .3) { lift(f); f.quick = .17; } f.p = min(1, f.p + dt / f.quick); const k = soft(0, 1, f.p); f.x = mix(f.from.x, hx, k); f.z = mix(f.from.z, hz, k); f.yaw = mix(f.from.yaw, hy, k); f.pitch = mix(f.from.pitch, toe, soft(0, .8, f.p)) + .25 * sin(PI * f.p); f.up = mix(f.from.up, 0, soft(0, .7, f.p)) + .34 * sin(PI * f.p); if (f.p >= 1) { f.up = 0; f.pitch = toe; plant(f, yaw); } } else f.pitch += (toe - f.pitch) * near(dt, 16); f.hz = hz;
      }
      // сбился с ноги: стопа не прыгает на новое место, а быстро доезжает
      const lim = .35 + 40 * dt; if (!f.stand && !fell && hypot(f.x - x0, f.z - z0) > lim) { f.off.x += x0 - f.x; f.off.z += z0 - f.z; } if (!f.stand && !fell && abs(f.up - y0) > .3 + 14 * dt) f.off.y += y0 - f.up; if (fell) f.offp = f.tip - f.pitch; else if (abs(f.pitch - p0) > .3 + 16 * dt) f.offp += p0 - f.pitch;
    });

    /* ---------- поза, к которой тянется тело ---------- */
    lungs += dt * (2.2 + 4.4 * tired); const breath = sin(lungs) * (1 + 1.8 * tired), want = { ...POSE.stand }; over(want, POSE.walk, soft(2, 12, speed) * (s.ground ? 1 : 0)); over(want, POSE.run, run);
    if (low) { const dip = clamp((9.93 - (s.roof ?? 99)) * .32); // чем ниже потолок, тем ниже голова, запас от макушки около .1
      over(want, POSE.low, 1); over(want, POSE.sneak, soft(4, 16, speed) * (1 - dip)); over(want, POSE.roof, dip); crawl = dip; } else crawl = 0; const butt = soft(.1, .4, crawl) * brace; // под низким потолком руки заняты полом: толкает макушкой
    const vy = s.vy, peak = s.high + (vy > 0 ? vy * vy / 900 : 0), ttl = vy > 0 ? vy / 450 + sqrt(2 * peak / G) : (vy + sqrt(vy * vy + 2 * G * s.high)) / G; // через сколько коснётся пола
    if (!s.ground) {
      const u = soft(30, 120, vy), d = soft(-20, -150, vy), far = 1 - lead; over(want, POSE.top, 1); over(want, POSE.up, u); over(want, POSE.down, d); { const k = (1 - u) * (1 - .6 * d), z = lead ? 1 : -1; want.tilt -= .09 * z * k; want.rock -= .1 * z * k; want.twist += .12 * z * k; want['a' + far] += .5 * k; } if (u > 0) { want['a' + lead] -= 1.5 * u; want.twist += (lead ? 1 : -1) * .22 * u; want['a' + far] += .1 * u; }
      const fly = soft(.45, .8, air) * d; if (fly) for (const i of [0, 1]) { want['a' + i] += .9 * fly * sin(t * 17 + i * 2.4); want['b' + i] += .3 * fly * cos(t * 17 + i * 2.4); } // долго падает: машет руками
      if (spin >= 0) over(want, POSE.hug, soft(.1, .3, spin) * soft(.85, .62, spin));
      if (s.slam) { const strike = soft(.055, .015, s.high / 360); over(want, POSE.smash, 1); over(want, POSE.hit, strike); want.y = mix(want.y, .1, strike); }
    }
    if (s.ground && landed < .5) over(want, POSE.land, curve([[0, 1], [.05, 1], [mix(.3, .16, run), 0]])(landed) * mix(.35, 1, depth) * mix(1, .6, run) * (low ? .3 : 1));
    if (s.ground && thud < 1.2) { const q = thud * (speed > 6 ? 2.6 : 1); over(want, POSE.rise, soft(.62, .4, q)); over(want, POSE.hit, soft(.3, .14, q)); if (has('thud')) for (const k of KEYS) { p[k] = mix(p[k], POSE.hit[k], .8); vel[k] *= .3; } }
    if (still <= 0) { act = null; wait = max(wait, 3); } else if (!act && (wait -= dt) < 0) { const kind = ['belt', 'look', 'beard', 'pat'][turnNo++ % 4]; act = { kind, t: 0, ...ACTS[kind] }; }
    if (act) {
      const past = act.t; act.t += dt; for (const k of BODY) if (act[k]) want[k] += act[k](act.t); const hit = x => past < x && act.t >= x; if (act.kind === 'belt' && (hit(.6) || hit(1))) { M.belly.v -= 5; M.wag.v += act.t < .8 ? 2 : -2; } if (act.kind === 'pat' && (hit(.45) || hit(.72) || hit(.98))) M.slosh.v -= 5; if (act.t > act.last) { act = null; wait = 3.5 + 5 * frac(sin(t * 12.9) * 43758.5); }
    }
    if (brace > .001) { // толкает
      const shake = max(0, push - .55) * sin(t * 70); Object.assign(aux, POSE.cart); over(aux, POSE.haul, strong); aux.look *= way; aux.cock *= way; over(aux, SIDE[side], sideIn); if (low) { over(aux, POSE.duck, 1); aux.look *= way; aux.cock *= way; } aux.nod -= .42 * loom; aux.look *= 1 - .45 * loom; aux.lean += .06 * loom; // под большим шаром запрокинул голову, руки вверх
      const sit = clamp(-push / .45), go = max(0, push), s1 = side ? 1 : -1; // присел и отвёл таз, потом распрямляется в упор: таз вперёд и вверх, голова назад
      aux.lean += .13 * sit - .07 * go + .1 * drop + .018 * shake; aux.bow += .04 * sit - .06 * go; aux.y += -.3 * sit + .17 * go - .3 * drop; aux.nod += .02 * sit - .26 * go + .1 * drop + .03 * shake; aux.x += s1 * (.14 * go + .3 * sit + .45 * drop); aux.tilt += s1 * (.05 * go - .04 * sit); aux.look += .1 * go * sin(t * 8.5); aux.cock += .06 * go * sin(t * 6.1);
      aux.lid = mix(mix(aux.lid, 1, max(soft(.3, .95, push), .7 * drop)), .05, other); aux.brow += -.3 * go + .5 * drop + 1.1 * other; aux.y += .28 * other; aux.lean -= .2 * other; aux.bow -= .06 * other; aux.nod -= .1 * other; over(want, aux, brace - butt);
      if (butt) { want.nod += (.1 + .08 * strong + .12 * go - .1 * sit + .03 * shake) * butt; want.y -= (.1 * strong + .12 * sit + .16 * drop) * butt; want.lean += (.05 * strong + .08 * go) * butt; want.cock += .05 * go * sin(t * 6.1) * butt; want.lid = mix(want.lid, .5 + .5 * go, strong * butt); want.brow -= (.8 * strong + .3 * go) * butt; }
    }
    over(want, POSE.skid, skid); { const k = drive * (1 - skid) * (s.ground ? 1 : 0); want.lean += .26 * k; want.bow += .1 * k; want.y -= .2 * k; want.nod += .05 * k; } // разгон: налёг всем весом
    for (const k of KEYS) { const [w, z] = PULL[k] ?? PULL[k.slice(0, -1)], fast = s.slam || thud < .1 ? 1.9 : !s.ground && air < .12 || crawl > .3 ? 1.35 : 1, o = w * fast; for (let n = Math.ceil(dt * 150), h = dt / n, i = 0; i < n; i++) { vel[k] += ((want[k] - p[k]) * o * o - 2 * z * o * vel[k]) * h; p[k] += vel[k] * h; } }

    /* ---------- шаг: добавка к позе ---------- */
    const g = gait, r = run * (1 - low), q = { ...p }, half = frac(ph * 2), c = TAU * ph, crouch = clamp(-(p.y + .3) / .9);
    if (g > .001) {
      const contact = clamp(2 * duty, .05, .95), fly = GAIT.bounce * min(1, (1 - contact) / .667) ** 2, hop = half < contact ? -4 * fly * contact / (PI * (1 - contact)) * sin(PI * half / contact) : 4 * fly * (half - contact) / (1 - contact) * (1 - half) / (1 - contact); // чем короче полёт, тем ниже подскок
      const mid = PI * duty, sway = linger(cos(c - mix(mid, mid + .25, r)), mix(1.6, .6, r)), fore = cos(c - .15), late = cos(c - .5), nodding = cos(2 * (c - mid) - .9), k = g * (1 - .55 * crouch);
      const free = 1 - brace, heft = cos(2 * (c - mid) - .5) * load; q.y += g * mix(STEP.drop(half), hop, r) * mix(1, .3, crouch) * (1 - .6 * crawl) * (1 - .55 * brace) - .15 * heft * g; q.x -= sway * mix(.4, .2, r) * g; q.tilt += sway * mix(.12, .09, r) * k; q.turn += fore * mix(.2, .3, r) * k; q.bend += sway * mix(.03, .02, r) * k; q.rock += sway * mix(.07, .04, r) * k; q.twist -= (late * mix(.34, .62, r) * free + fore * mix(.2, .3, r) * .8 * brace) * k; q.lean += .05 * heft * g; q.cock += sway * mix(.045, .03, r) * k; q.look += late * .05 * k; q.nod += nodding * mix(.025, .06, r) * k; q.bow += cos(2 * (c - mid) - .5) * mix(.02, .05, r) * k;
      const lag = { a: .3, b: .3, w: .6, e: .85, p: .9, h: 1.3, f: .5 };
      two((i, d) => { for (const n of ARM) { const wave = d * cos(c - lag[n]) * (i ? 1.05 : .95), sw = n === 'h' ? -.25 * d * cos(c - 1.7) : 0, by = (F, K) => mix(POSE[K][n + i], POSE[F][n + i], .5 + .5 * wave); q[n + i] += (mix(mix(by('walkF', 'walkB'), by('runF', 'runB'), r), by('sneakF', 'sneakB'), low) + sw - q[n + i]) * g * free; } });
    }
    if (still > 0) { const k = soft(.2, 1.4, still), sh = linger(sin(t * .55 + .8), 2.2) * k; q.y -= .02 * breath * k + .05 * abs(sh); q.x += .2 * sh; q.tilt += .055 * sh; q.bend -= .04 * sh; q.rock -= .03 * sh; q.cock += .03 * sh; q.puff -= .03 * breath * k; q.b0 += .02 * breath * k; q.b1 += .02 * breath * k; q.nod += .02 * sin(t * 2.2 - .6) * k; }
    for (const f of feet) if (!moving && !f.stand && s.ground) q.x -= f.s * .22 * sin(PI * f.p); // переступает: вес на другой ноге
    for (const k of KEYS) { pace[k] = mix(pace[k], (q[k] - was[k]) / dt, .6); was[k] = q[k]; }

    /* ---------- мясо ---------- */
    const bodyV = s.vy + (q.y - old.y) / dt, jolt = clamp(bodyV - old.vy, -130, 130), quiet = has('land') || has('thud') || has('jump'); old.vy = bodyV; old.y = q.y; if (!quiet) { M.belly.v -= jolt * .2; M.nod.v -= clamp(jolt * .02, -1.2, 1.2); M.flop.v -= clamp(jolt * .06, -4, 4); }
    const belly = M.belly.step(dt), slosh = M.slosh.step(dt), beard = M.beard.step(dt, clamp(-s.vy * .0042, -.5, 1) + speed * .003), wag = M.wag.step(dt, -s.turn * .04 - q.tilt), tip = M.tip.step(dt), nod = M.nod.step(dt), swing = M.arm.step(dt), flop = M.flop.step(dt), bank = M.bank.step(dt, clamp(-s.turn * speed * .0008, -.24, .24) * (s.ground ? 1 : .3)), sq = M.squash.step(dt), give = M.give.step(dt);

    /* ---------- оборот второго прыжка ---------- */
    if (spin >= 0) { spin += dt / SPIN; const k = clamp(spin), way = lead ? 1 : -1; spun = way * TAU * k * k * k * (10 - 15 * k + 6 * k * k); if (spin >= 1) { spin = -1; spun = 0; } } else spun *= exp(-dt * 30);

    /* ---------- кости: корпус ---------- */
    const lean = q.lean + tip * .55, bow = q.bow + tip * .25, puff = q.puff + tip * .2, all = lean + bow + puff, tall = 1 + clamp(sq * .35, -.05, .06), hang = M.hang.step(dt, all); B.root.rotation.y = spun; B.root.scale.set(1 - sq * .45, 1 + sq, 1 - sq * .45);
    const H = spot.hips.copy(home('hips')); H.x += q.x; H.y = max(1.12, H.y + q.y); H.z += q.z + tip * .9;
    turnQ(qh, lean, q.turn, q.tilt + bank); rot.hips.copy(qh); turnQ(B.spine.quaternion, bow, q.twist * .4, q.bend + bank * .3); turnQ(B.chest.quaternion, puff, q.twist * .6, q.rock); for (const k of ['chest', 'neck']) B[k].position.copy(home(k)).multiplyScalar(tall);
    const np = clamp(q.nod + nod - all * .86, -1.25, .9), ny = clamp(q.look - (q.turn + q.twist) * .85 + clamp(s.turn * .035, -.45, .45), -1.1, 1.1), nr = q.cock - (q.tilt + q.bend + q.rock) * .8 - bank * .7; const share = mix(.42, .1, soft(-.15, -.6, np)); turnQ(B.neck.quaternion, np * share, ny * .4, nr * .5); turnQ(B.head.quaternion, np * (1 - share), ny * .6, nr * .5); { const jut = soft(-.25, -.8, np) * (1 - brace); B.head.position.copy(home('head')); B.head.position.y += .25 * jut; B.head.position.z += .3 * jut; } // согнулся, а смотрит вперёд: вытягивает шею, иначе затылок вдавливает ворот в спину
    if (brace > .001) { // толкает: голову держит от мира, иначе на согнутой спине она валится набок и лезет в предмет. Шея ушла в плечи, а плечи подались вперёд
      fk('spine', 'hips'); fk('chest', 'spine'); const tuck = (brace - .8 * butt) * mix(.55, 1, strong); qa.copy(rot.chest).invert(); turnQ(qb, clamp(q.nod + nod * .5, -.75, .5), clamp(q.look + clamp(s.turn * .035, -.45, .45), -1.15, 1.15), q.cock).premultiply(qa); qb.copy(qc.copy(B.neck.quaternion).multiply(B.head.quaternion).slerp(qb, brace - butt));
      B.neck.quaternion.slerp(qa.identity().slerp(qb, .4), brace - butt); B.head.quaternion.copy(B.neck.quaternion).invert().multiply(qb); B.head.position.z -= .34 * tuck; B.head.position.y -= .12 * tuck; shrug.set(0, .06, .36).multiplyScalar(brace - butt);
    } else shrug.set(0, 0, 0);
    if (brace > .001 || crawl > .1 && flat.z < 9) { // ладони лежат на предмете, а тело подаётся к нему настолько, чтобы руки были нужной длины. Плечом: само плечо на поверхности
      fk('spine', 'hips'); fk('chest', 'spine'); fk('neck', 'chest'); fk('head', 'neck'); const top = sh ? sh.top : 20, far = surf(0, 5).z, over2 = low ? 0 : clamp(far - surf(0, 8).z - .3, 0, 2.4), high = reachY += (clamp(min(low ? 3.9 : mix(5.3, 4.9, strong), top - (low ? 2.2 : 1.1)), 2.2, 6) + over2 - reachY) * (brace < .3 ? 1 : near(dt, 11)), rolls = sh ? soft(1, 7, abs(sh.roll)) : 0, R = min(3.24, mix(3, 2.92, strong) + give + .24 * push - .22 * drop + .2 * other); let go = -9; room = 9; loom += (over2 / 2.4 - loom) * near(dt, 12);
      two((i, d) => {
        const own = i === side, u = frac(paddle + i / 2), back = u < .6 ? 0 : (u - .6) / .4, x = d * mix(round ? 2.5 : mix(2.9, 3.2, strong), own ? 3 : 2.9, sideIn), y = high + (own ? -.3 : .15) * sideIn + rolls * (u < .6 ? mix(-1.1, 1.3, u / .6) : mix(1.3, -1.1, soft(0, 1, back))), f = surf(x, y), g = grabs[i], off = .3 + rolls * .7 * sin(PI * back) + .5 * sin(PI * clamp((since - .06 - .2 * i) / .27));
        W1.set(f.nx, f.ny, f.nz); g.at.set(f.x, f.y, f.z).addScaledVector(W1, off); A.set(d * mix(.2, own ? .5 : -.1, sideIn), 1, 0); A.addScaledVector(W1, .1 - A.dot(W1)); handTo(g.q, i, A, C.copy(W1).negate());
        A.copy(home('arm' + i)).add(shrug).applyQuaternion(rot.chest).add(spot.chest); go = max(go, g.at.z - sqrt(max(.4, R * R - (g.at.x - A.x) ** 2 - (g.at.y - A.y) ** 2)) - A.z);
      });
      for (const v of SKULL) { A.copy(v).applyQuaternion(rot.head).add(spot.head); room = min(room, surf(A.x, A.y).z - A.z); } room -= butt ? .02 : .1; // подъезжает быстро: заранее отклоняется назад, гасит удар руками и только потом наваливается
      { const closing = on ? max(0, s.vz - (sh ? sh.speed : 0)) : 0, aim = clamp(min(butt > .5 * brace ? 9 : go, room - .045 * closing), -2.4, sh ? 3 : .3), o = on ? 24 : 9; for (let n = Math.ceil(dt * 150), h = dt / n, j = 0; j < n; j++) { rideV += ((aim - ride) * o * o - 2 * o * rideV) * h; ride += rideV * h; } if (on && ride > room) { ride = room; rideV = min(0, rideV); } } // голова шире плеч: ближе, чем пускают нос и щёки, не прижимается
    } else { ride = rideV = 0; room = 9; loom = 0; }
    { const to = max(-2.6, min(ride * brace, room)), lim = mix(24, 85, soft(.3, .9, brace)) * dt; away += on ? clamp(to - away, -lim, lim) : (to - away) * near(dt, 22); H.z += away; } seat += (H.z - home('hips').z - seat) * near(dt, 16);
    if (s.ground) { // таз не садится на собственную стопу, а стопа на лету не задирается выше таза
      let up = 0; feet.forEach((f, i) => { f.cut = 0; if (f.fell) return; A.copy(home('leg' + i)).applyQuaternion(turnQ(qh, lean, q.turn, q.tilt + bank)).add(H); const w = hypot(f.x + f.off.x - A.x, f.z + f.off.z - A.z), y = ANKLE + max(0, f.up) + f.off.y + .5 * abs(sin(f.pitch)) + (w < .85 ? sqrt(.85 * .85 - w * w) : 0) - A.y; if (f.stand) up = max(up, y); else f.cut = clamp(y - .2, 0, max(0, f.up - .06)); }); rise += (up - rise) * near(dt, 30); H.y += rise;
    } else rise = 0;
    B.hips.position.copy(H); B.hips.quaternion.copy(qh); qi.copy(qh).invert();
    fk('spine', 'hips'); fk('chest', 'spine'); fk('neck', 'chest'); fk('head', 'neck');
    if (B.belly) { B.belly.position.copy(home('belly')); B.belly.position.y += belly * .85; B.belly.position.z += slosh * .5 + .06 * breath * (1 - g); B.belly.position.x += wag * .22; B.belly.rotation.set(-belly * .55, 0, wag * .18); } if (B.beard) B.beard.rotation.set(-beard * .62 + .5 * crawl, wag * .25, wag * .4);

    /* ---------- ноги ---------- */
    feet.forEach((f, i) => {
      const L = legs[i]; let splay = .16 + .5 * crouch;
      if (s.ground) { const o = exp(-dt * 22); ankle(f); f.off.multiplyScalar(o); f.offp *= o; if (f.fell) { f.off.sub(f.at); f.fell = false; } if (f.stand) f.off.x = f.off.z = 0; f.at.add(f.off); f.tip = f.pitch + f.offp; if (boot > 0 && i === bootI) { const k = sin(PI * (1 - boot / .22)); f.at.z += 1.1 * k; f.at.y += .45 * k; f.tip -= .5 * k; boot -= dt; } f.v.set(0, 0, 0); }
      else {
        const ahead = i === lead, u = soft(30, 120, vy), d = soft(-20, -150, vy), n = 1 - u - d, rr = soft(15, 55, speed), mixed = (a, b, c) => a * u + b * n + c * d, down = soft(.16, .05, ttl);
        let x = f.s * mixed(.85, 1.2, 1.1), y = ahead ? mixed(1.55, 1.8, .95) : mixed(.55, 1.15, .75), z = ahead ? mixed(1.15, 1.05, .5) + .4 * rr : mixed(-.7, -.85, .1) - .6 * rr * (1 - d), k = ahead ? mixed(.25, .05, -.1) : mixed(1.05, 1.1, .1);
        { const w = n * sin(air * 8 + (ahead ? 0 : PI)); z += .22 * w; y += .14 * w; k += .15 * w; } // ноги в полёте живут
        if (spin >= 0) { const w = soft(0, .2, spin) * soft(1, .7, spin); x = mix(x, f.s * (ahead ? 1.5 : .35), w); y = mix(y, ahead ? 1.75 : .1, w); z = mix(z, ahead ? .55 : -.05, w); k = mix(k, ahead ? .8 : 1.15, w); splay = mix(splay, ahead ? 1.1 : .1, w); }
        if (s.slam) { const w = soft(.05, .012, s.high / 360); x = f.s * 1.25; y = mix(1.55, ANKLE, w); z = mix(-.5, .1, w); k = .7 * (1 - w); splay = .7; } else { y = mix(y, ANKLE - .1, down); z = mix(z, ahead ? .55 + .5 * rr : .05, down); k = mix(k, ahead ? -.22 : .1, down); x = mix(x, f.s * 1.12, down); splay = mix(splay, .2, down); }
        if (f.grip > 0) { f.grip -= dt; W1.set(f.wx, 0, f.wz).applyMatrix4(inv); A.set(W1.x, ANKLE + f.wy - s.y + .35, W1.z - .3); C.copy(home('leg' + i)).applyQuaternion(qh).add(H); A.sub(C); const far = (L.u.length() + L.l.length()) * STRETCH; if (A.length() > far) A.setLength(far); A.add(C); f.v.copy(A).sub(f.at).divideScalar(dt).clampLength(0, 60); f.at.copy(A); f.tip += (1.15 - f.tip) * near(dt, 40); f.yaw *= .8; } // толчок: носок ещё на полу
        else { const o = s.slam ? 55 : 27; for (let m = Math.ceil(dt * 200), h = dt / m, j = 0; j < m; j++) { f.v.x += ((x - f.at.x) * o * o - 1.7 * o * f.v.x) * h; f.v.y += ((y - f.at.y) * o * o - 1.7 * o * f.v.y) * h; f.v.z += ((z - f.at.z) * o * o - 1.7 * o * f.v.z) * h; f.at.addScaledVector(f.v, h); } f.tip += (k - f.tip) * near(dt, 24); f.yaw += (f.s * .18 - f.yaw) * near(dt, 15); }
        f.off.set(0, 0, 0); f.offp = 0;
      }
      A.copy(home('leg' + i)).applyQuaternion(qh).add(H); const top = A.y - .5; W1.copy(f.at); if (!f.stand && W1.y > top) W1.y = top + .3 * tanh((W1.y - top) / .3); // выше бедра стопа не взлетает, иначе ногу выворачивает
      splay += .35 * soft(1, 1.7, W1.y); A.copy(W1).sub(H).applyQuaternion(qi); L.solve(A, C.set(-1, 0, f.s * splay).applyQuaternion(qi)); if (!(s.ground && f.stand)) { L.q1.copy(L.p1.rotateTowards(L.q1, 60 * dt)); L.q2.copy(L.p2.rotateTowards(L.q2, 60 * dt)); } L.p1.copy(L.q1); L.p2.copy(L.q2); L.upper.quaternion.copy(L.q1); L.lower.quaternion.copy(qa.copy(L.q1).invert()).multiply(L.q2); L.lower.position.copy(L.u).multiplyScalar(L.k); L.end.position.copy(L.l).multiplyScalar(L.k); spot['knee' + i].copy(L.u).multiplyScalar(L.k).applyQuaternion(L.q1).add(L.a).applyQuaternion(qh).add(H);
      qa.copy(qh).multiply(L.q2).invert(); turnQ(qb, f.tip, f.yaw + q.turn * .25, 0); L.end.quaternion.copy(qa).multiply(qb); if (B['toe' + i]) { let bend = s.ground ? f.stand ? -max(0, f.tip) * .9 : -(f.p < .15 ? f.tip * .9 * (1 - f.p / .15) : 0) : .25 * soft(.4, 1, f.tip); if (brace > .01 && s.ground && !f.stand) bend = min(bend, -max(0, f.tip - max(0, f.up) * 1.2)); B['toe' + i].rotation.x = bend; } // упирается носками: носок не уходит в пол
    });

    /* ---------- руки ---------- */
    two((i, d) => {
      const a = q['a' + i] + hang + swing * (i ? 1 : .88), b = q['b' + i] + abs(swing) * .1 + max(0, -belly) * .2, e = max(-flex0 + .12, q['e' + i] + max(0, swing) * .3 + flop * .12), up = B['arm' + i], lo = B['fore' + i], ha = B['hand' + i], palm = palms[i], tw = -d * q['p' + i];
      armQ(up.quaternion, i, a, b, q['w' + i]); lo.quaternion.setFromAxisAngle(elbow[i], e).multiply(qc.setFromAxisAngle(l0[i], tw * -.4)); ha.quaternion.setFromAxisAngle(l0[i], tw * -.6).multiply(qc.setFromAxisAngle(palm.side, q['h' + i] - swing * .3 + flop * .4));
      up.position.copy(home('arm' + i)); A.copy(u0[i]).applyQuaternion(up.quaternion); up.position.y += .16 * soft(0, .8, A.y); lo.position.copy(home('fore' + i)); ha.position.copy(home('hand' + i));
      // опора: кисть доводится точно до места, а отпускает плавно
      const h = hold[i]; if (on && brace > .25 && thud > .5 && crawl < .4) take(h, 'push', speed > 20 ? .1 : .16); else if (s.ground && crawl > .4) take(h, 'crawl', .12); else if (s.ground && thud < (speed > 6 ? .05 : .34)) take(h, 'floor', .035); else if (s.ground && thud < .6 && speed < 6) take(h, 'knee', .16); else if (act?.hands && act.t > act.hands[0] && act.t < act.hands[1] && (i || act.kind === 'belt')) take(h, act.kind, .22); else h.kind = '';
      if (h.kind) {
        h.m = min(1, h.m + dt / h.time);
        if (h.kind === 'floor') { if (has('thud')) { h.x = d * 2.95; h.z = 1.3; } h.at.set(h.x, .82, h.z); handTo(h.q, i, A.set(-d * .1, -1, .15), C.set(-d * .75, 0, -.65)); }
        else if (h.kind === 'crawl') { const c1 = frac(ph + (1 - i) / 2), dt1 = .5, sw = (c1 - dt1) / (1 - dt1), fwd = moving ? c1 < dt1 ? .5 - c1 / dt1 : -.5 + soft(0, 1, sw) : 0, L1 = min(2.4, speed / max(beat, .1) * 2 * dt1); h.at.set(d * 2.45 + dir[0] * L1 * fwd, .3 + (moving && sw > 0 ? .55 * sin(PI * sw) : 0), 1.75 + dir[1] * L1 * fwd + min(0, away) * .8); handTo(h.q, i, A.set(d * .15, -.12, 1), C.set(0, -1, 0)); }
        else if (h.kind === 'knee') { h.at.copy(spot['knee' + i]); h.at.x += d * .38; h.at.y += .58; h.at.z -= .12; handTo(h.q, i, A.set(-d * .25, -.55, .8), C.set(-d * .2, -.8, -.5)); }
        else if (h.kind === 'push') { h.at.copy(grabs[i].at); h.q.copy(grabs[i].q); }
        else if (h.kind === 'belt') { h.at.set(d * 2.2, .8 + .24 * clamp(act.y(act.t) * 6), .6).applyQuaternion(rot.hips).add(spot.hips); handTo(h.q, i, A.set(-d * .15, -.85, .45), C.set(-d, 0, -.1)); }
        else if (h.kind === 'beard') { const k = stroke(act.t); h.at.set(.95 - .1 * k, -.95 - .75 * k, 3.02 + .1 * k).applyQuaternion(rot.head).add(spot.head); handTo(h.q, i, A.set(-.78, .62 - .3 * k, .05), C.set(-.1, -.1, -1)); }
        else if (h.kind === 'pat') { h.at.set(1.25, -.78, 2.72 - .4 * patting(act.t)).applyQuaternion(rot.chest).add(spot.chest); handTo(h.q, i, A.set(-.85, -.5, .1), C.set(-.15, .1, -1)); }
        const m = soft(0, 1, h.m); W1.copy(h.from).lerp(h.at, m); qw.copy(h.fromQ).slerp(h.q, m); h.at.copy(W1); h.q.copy(qw);
      } else h.w = max(0, h.w - dt / .16);
      const bend = C.copy(elbow[i]).applyQuaternion(up.quaternion); h.long += ((h.kind === 'push' ? 1 : 0) - h.long) * near(dt, h.kind === 'push' ? 40 : 14); if (h.long > .001) up.position.addScaledVector(shrug, h.long);
      if (h.kind === 'push') { const own = i === side ? sideIn : 0; qi.copy(rot.chest).invert(); W1.copy(up.position).applyQuaternion(rot.chest).add(spot.chest); U.copy(h.at).sub(W1).applyQuaternion(qi).normalize(); W1.set(d * mix(.8, 1, own), mix(-.62, -.5, own), -.12).applyQuaternion(qi).cross(U).normalize(); bend.copy(h.bend.lerp(W1, near(dt, 18)).normalize()); } // локти в стороны и вниз
      else if (h.kind) bend.copy(h.bend.lerp(plane[h.kind][i], near(dt, h.kind === 'floor' ? 60 : 16)).normalize()); else if (h.w > .001) bend.lerp(h.bend, soft(0, 1, h.w)).normalize(); h.was.copy(bend);
      if (h.w > .001) {
        const w = soft(0, 1, h.w), L = arms[i]; qi.copy(rot.chest).invert(); qw.copy(rot.chest).multiply(up.quaternion).multiply(lo.quaternion).multiply(ha.quaternion);
        W1.copy(ha.position).applyQuaternion(lo.quaternion).add(lo.position).applyQuaternion(up.quaternion).add(up.position); A.copy(h.at).sub(spot.chest).applyQuaternion(qi); W1.lerp(A, w); if (h.long > .001) W1.addScaledVector(A.copy(L.a).sub(up.position), h.long); L.solve(W1, bend.negate()); if (h.long > .001) { const k = mix(1, L.k, h.long * w); lo.position.copy(L.u).multiplyScalar(k); ha.position.copy(L.l).multiplyScalar(k); }
        up.quaternion.copy(L.q1); lo.quaternion.copy(L.q1).invert().multiply(L.q2).multiply(qc.setFromAxisAngle(l0[i], tw * -.4)); qb.copy(rot.chest).multiply(up.quaternion).multiply(lo.quaternion).invert().multiply(qw.slerp(h.q, w)); ha.quaternion.copy(qb);
      }
      { const lim = (thud < .1 ? 100 : 48) * dt; for (const [k, b] of [['a', up], ['b', lo], ['c', ha]]) { b.quaternion.copy(h[k].rotateTowards(b.quaternion, lim)); } } // рука не выворачивается за один кадр
      fk('arm' + i, 'chest'); fk('fore' + i, 'arm' + i); h.seen.copy(ha.position).applyQuaternion(rot['fore' + i]).add(spot['fore' + i]); h.seenQ.copy(rot['fore' + i]).multiply(ha.quaternion);
      for (const [k, f1, f0] of [['grip', 1.1, .25], ['tips', 1.3, .35]]) if (B[k + i]) { const f = q['f' + i]; B[k + i].quaternion.setFromAxisAngle(palm.side, f > 0 ? f1 * f : f0 * f); }
    });

    /* ---------- лицо ---------- */
    blink -= dt; if (!s.ground) blink = max(blink, .4); if (blink < 0) blink = 1.6 + 3.2 * frac(sin(t * 91.7) * 4375.5); const shut = blink < .16 ? soft(.16, .11, blink) * soft(0, .06, blink) : 0, lid = max(q.lid, shut);
    if ((gazeT -= dt) < 0) { gazeT = .8 + 2 * frac(sin(t * 7.7) * 971.3); gaze = still > .5 ? .26 * (Math.round(3 * frac(sin(t * 3.3) * 517.7)) - 1.5) / 1.5 : 0; } const down = act?.nod ? act.nod(act.t) : 0, eyeY = B.eye0 ? B.eye0.rotation.x + (clamp(s.ground ? .7 * down - .45 * (all + np - down) : s.slam ? .3 : -.1 - .35 * clamp(vy / 150, -1.2, 1), -.3, .3) - B.eye0.rotation.x) * near(dt, 26) : 0, eye = B.eye0 ? B.eye0.rotation.y + (clamp(gaze + s.turn * .05 + (act?.look ? .5 * (act.look(act.t + .12) - q.look) : 0), -.4, .4) - B.eye0.rotation.y) * near(dt, 45) : 0; // глаза опережают голову
    for (const i of [0, 1]) { if (B['lid' + i]) B['lid' + i].rotation.x = clamp((lid > 0 ? SHUT : .2) * lid + (1 - clamp(lid)) * eyeY * .5, -.24, SHUT); if (B['brow' + i]) B['brow' + i].position.y = home('brow' + i).y + .25 * clamp(q.brow, -1, 1); if (B['eye' + i]) { B['eye' + i].rotation.y = eye; B['eye' + i].rotation.x = eyeY; } }
    ground = s.ground;
  };
}
