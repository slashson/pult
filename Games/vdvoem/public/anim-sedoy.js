// Движения седого деда. Что приходит в step, написано в body.js, кости в dedy.js.
// Собрано по ключевым позам. Бег: касание, просадка, толчок, полёт. Прыжок: толчок, взмах, зависание, поиск пола, удар, выпрямился. Между позами считает сплайн.
// Новое движение не включается щелчком: разница со старой позой гаснет как пружина, таз первым, за ним грудь, голова, руки, кисти. Отсюда запаздывание и перелёт.
// Подошва и ладонь на опоре стоят в точке мира, ногу и руку к ним тянет обратная кинематика, поэтому они не едут.
import * as T from './lib/three.js';

const TAU = Math.PI * 2, { sin, cos, abs, min, max, exp, sqrt, PI, hypot, atan2 } = Math, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), UP = V(0, 1, 0);
const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => max(a, min(b, x)), soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, frac = x => x - Math.floor(x), wrap = a => a - TAU * Math.round(a / TAU);
const near = (dt, k) => 1 - exp(-dt * k); // доля пути к цели за кадр, одинаковая при любой частоте

/* ---------- поза ---------- */
// Повороты в радианах, сдвиги в единицах модели. На конце 0 сторона x < 0, 1 сторона x > 0.
// Таз: x y z, наклон hp, набок hr, поворот hw. Поясница sp sr, грудь cp cr cw, шея np, голова ep er ew, вперёд ez, вверх ey. st рост всего тела, jaw рот, lid веки, gy взгляд вверх
// Рука: sw вперёд от отвеса, out в сторону, tw локтем внутрь, el локоть, wr кисть, sh и sf плечо вверх и вперёд, fist кулак, hk держится за опору
// Нога: lx lz где стоит, ly щиколотка, lp носок вниз, lw носок наружу, lt пальцы, kn колено наружу. brow брови
const MID = ['x', 'y', 'z', 'hp', 'hr', 'hw', 'sp', 'sr', 'cp', 'cr', 'cw', 'np', 'ep', 'er', 'ew', 'ez', 'ey', 'st', 'jaw', 'lid', 'gy'], TWO = ['sw', 'out', 'tw', 'el', 'wr', 'sh', 'sf', 'fist', 'hk', 'lx', 'ly', 'lz', 'lp', 'lw', 'lt', 'kn', 'brow'];
const KEYS = [...MID, ...TWO.flatMap(k => [k + 0, k + 1])], ODD = new Set(['x', 'hr', 'hw', 'sr', 'cr', 'cw', 'er', 'ew']);
const ZERO = { x: 0, y: -.06, z: 0, hp: .04, hr: 0, hw: 0, sp: .07, sr: 0, cp: .06, cr: 0, cw: 0, np: .12, ep: -.24, er: 0, ew: 0, ez: .1, ey: 0, st: 1, jaw: 0, lid: 0, gy: 0, sw: 0, out: -.06, tw: .1, el: .3, wr: .02, sh: 0, sf: 0, fist: .3, hk: 0, lx: .9, ly: .45, lz: 0, lp: 0, lw: .22, lt: 0, kn: .25, brow: 0 };
const pose = (o, base = ZERO) => { const p = {}; for (const k of KEYS) p[k] = o[k] ?? o[k.slice(0, -1)] ?? base[k] ?? base[k.slice(0, -1)]; return p; };
const mirror = p => { const q = {}; for (const k of KEYS) { const c = k.at(-1), m = k.slice(0, -1); q[k] = c === '0' ? p[m + 1] : c === '1' ? p[m + 0] : ODD.has(k) ? -p[k] : p[k]; } return q; };
const copy = (p, q) => { for (const k of KEYS) p[k] = q[k]; return p; }, over = (p, q, w) => { if (w > 0) for (const k of KEYS) p[k] += (q[k] - p[k]) * w; return p; };

/* ---------- ключи шага ---------- */
// Нога 0: касание, середина опоры, толчок, полёт. Вторая половина круга то же зеркально
const cycle = (base, ...four) => { const a = four.map(o => pose({ ...base, ...o })); return [...a, ...a.map(mirror)]; };
const RUN = cycle({ np: .1, fist: .85, st: 1, ez: .22, jaw: .1, brow: -.06, wr: -.1 },
  { x: -.03, z: -.12, hp: .12, hr: .03, hw: .30, sp: .12, sr: -.01, cp: .10, cr: 0, cw: -.62, ep: -.4, ew: .24, sw0: -1.2, sw1: .74, el0: 1.4, el1: 1.36, out0: .3, out1: .06, tw0: .05, tw1: .3, sf0: -.1, sf1: .15, sh0: .12, sh1: .02 },
  { x: -.16, z: -.16, hp: .15, hr: -.10, hw: .16, sp: .19, sr: .06, cp: .17, cr: .05, cw: -.36, ep: -.5, ew: .14, sw0: -.88, sw1: .58, el0: 1.2, el1: 1.3, out0: .2, out1: .06, tw0: .1, tw1: .26, sf0: -.05, sf1: .1, sh0: .0, sh1: -.03 },
  { x: -.10, z: .02, hp: .22, hr: -.06, hw: -.13, sp: .08, sr: .04, cp: .05, cr: .04, cw: .24, ep: -.42, ew: -.09, sw0: .02, sw1: -.3, el0: 1.25, el1: 1.2, out0: .06, out1: .12, tw0: .22, tw1: .14, sf0: .05, sf1: -.02, sh0: .05, sh1: .08 },
  { x: .02, z: .0, hp: .17, hr: .0, hw: -.29, sp: .06, sr: .01, cp: .04, cr: 0, cw: .60, ep: -.36, ew: -.23, sw0: .66, sw1: -1.1, el0: 1.38, el1: 1.4, out0: .05, out1: .27, tw0: .3, tw1: .05, sf0: .15, sf1: -.1, sh0: .1, sh1: .14 });
const WALK = cycle({ np: .13, fist: .4, ez: .16, tw: .2 },
  { x: -.06, z: -.05, hp: .06, hr: .04, hw: .22, sp: .08, sr: -.02, cp: .06, cr: -.02, cw: -.44, ep: -.26, ew: .16, sw0: -.66, sw1: .56, el0: .45, el1: 1.0, out0: .06, out1: -.02 },
  { x: -.24, z: -.10, hp: .08, hr: -.12, hw: .12, sp: .13, sr: .07, cp: .10, cr: .06, cw: -.26, ep: -.33, ew: .1, sw0: -.46, sw1: .42, el0: .4, el1: .9, out0: .03, out1: 0, sh0: -.04 },
  { x: -.14, z: .02, hp: .10, hr: -.08, hw: -.10, sp: .07, sr: .05, cp: .05, cr: .04, cw: .18, ep: -.24, ew: -.06, sw0: .08, sw1: -.12, el0: .62, el1: .55, out0: 0, out1: .02 },
  { x: .0, z: .02, hp: .07, hr: -.01, hw: -.2, sp: .06, sr: .0, cp: .04, cr: 0, cw: .40, ep: -.2, ew: -.15, sw0: .5, sw1: -.58, el0: .95, el1: .42, out0: -.02, out1: .05 });
// Крадётся: на цыпочках, согнувшись, кисти висят перед грудью
const SNEAK = cycle({ y: -.62, z: -.5, np: .1, ez: .3, sh: .32, sf: .1, fist: .1, wr: 1.0, tw: .35, brow: .12, st: .97, kn: .5 },
  { x: -.05, hp: .40, hr: .05, hw: .24, sp: .30, sr: -.03, cp: .22, cr: -.02, cw: -.40, ep: -.82, ew: .15, er: .05, sw0: .12, sw1: .74, el0: 1.7, el1: 1.5, out: .06 },
  { x: -.28, hp: .42, hr: -.14, hw: .12, sp: .36, sr: .08, cp: .26, cr: .08, cw: -.24, ep: -.92, ew: .1, er: -.06, sw0: .22, sw1: .64, el0: 1.8, el1: 1.62, out: .08 },
  { x: -.18, hp: .44, hr: -.1, hw: -.10, sp: .30, sr: .06, cp: .20, cr: .06, cw: .16, ep: -.82, ew: -.06, er: -.06, sw0: .44, sw1: .4, el0: 1.75, el1: 1.75, out: .06 },
  { x: .0, hp: .41, hr: 0, hw: -.22, sp: .27, sr: .0, cp: .18, cr: 0, cw: .36, ep: -.74, ew: -.14, er: -.02, sw0: .68, sw1: .18, el0: 1.56, el1: 1.75, out: .06 });
// Ползёт под низким потолком: ладони и носки на полу, спина ходит змейкой, как у ящерицы. Спина лежит, поэтому змейка это hr sr cr
const LIE = { y: -.86, z: -2.2, hp: 1.25, sp: .42, cp: .22, np: -.62, ep: -1.24, ez: .1, ey: -.3, st: .93, sw: 1.6, out: .5, el: .8, fist: -.15, hk: 1, lx: 1.3, lz: -1.95, lp: .8, lw: .6, kn: 1.1 };
const CRAWL = cycle(LIE,
  { x: -.05, hr: -.30, sr: .26, cr: .34, ew: .27, hw: .1, cw: -.12, sh: .1 },
  { x: -.16, hr: -.17, sr: .16, cr: .2, ew: .17, hw: .14, cw: -.05, y: -.93 },
  { x: -.08, hr: .10, sr: -.1, cr: -.12, ew: -.1, hw: 0, cw: .06 },
  { x: .04, hr: .28, sr: -.24, cr: -.32, ew: -.25, hw: -.09, cw: .11, y: -.8 });

/* ---------- толкает предмет ---------- */
// Ключи через равные доли шага: встал на ногу 0, сжался на ней, толкнулся, вытянулся. Лёгкое катит бегом, среднее толкает внаклон, как бобслеист сани, тяжёлое давит всем телом и щекой
const EVEN = [0, .125, .25, .375, .5, .625, .75, .875], HANDS = { hk: 1, sw: 1.4, tw: .1, el: .6, wr: -.75, fist: -.12, sf: .3 };
const HAUL = [
  cycle({ ...HANDS, np: .06, ep: -.3, out: .15, sh: .06, jaw: .1, brow: .06, kn: .2 },
    { x: -.04, y: -.12, z: -.02, hp: .14, hr: .03, hw: .2, sp: .1, sr: -.01, cp: .08, cr: -.02, cw: -.2 },
    { x: -.14, y: -.2, z: -.06, hp: .17, hr: -.08, hw: .1, sp: .15, sr: .05, cp: .12, cr: .04, cw: -.12 },
    { x: -.08, y: -.06, z: .04, hp: .19, hr: -.05, hw: -.1, sp: .08, sr: .03, cp: .05, cr: .03, cw: .08 },
    { x: .02, y: .0, z: .04, hp: .16, hr: 0, hw: -.2, sp: .07, sr: 0, cp: .04, cr: 0, cw: .18 }),
  cycle({ ...HANDS, np: -.14, ep: -.56, out: .3, sh: .16, sf: .38, jaw: .08, lid: .15, brow: -.08, kn: .35 },
    { x: -.05, y: -.42, z: -.85, hp: .56, hr: .05, hw: .24, sp: .15, sr: -.02, cp: .1, cr: -.02, cw: -.24 },
    { x: -.22, y: -.58, z: -.75, hp: .5, hr: -.11, hw: .12, sp: .29, sr: .07, cp: .22, cr: .05, cw: -.15, ep: -.62 },
    { x: -.12, y: -.4, z: -.95, hp: .6, hr: -.07, hw: -.12, sp: .14, sr: .04, cp: .08, cr: .04, cw: .11 },
    { x: .02, y: -.3, z: -1.1, hp: .64, hr: 0, hw: -.24, sp: .06, sr: 0, cp: .02, cr: 0, cw: .22 }),
  // тяжёлое: вытянулся в струну от носка до ладоней, осел на переднюю ногу, сжался, пошёл в толчок
  cycle({ ...HANDS, np: -.25, ep: -.82, out: .5, sh: .3, sf: .42, brow: -.16, kn: .5 },
    { x: .0, y: -.5, z: -1.75, hp: .74, hr: 0, hw: .24, sp: .08, sr: 0, cp: .04, cr: 0, cw: -.24, st: 1.04, lid: .4, jaw: .2, brow: -.02, ep: -.9 },
    { x: -.2, y: -.72, z: -1.35, hp: .6, hr: -.1, hw: .14, sp: .28, sr: .06, cp: .2, cr: .05, cw: -.15, st: .99, lid: .9, jaw: .08 },
    { x: -.28, y: -.88, z: -1.05, hp: .48, hr: -.12, hw: -.02, sp: .42, sr: .08, cp: .34, cr: .06, cw: .02, st: .95, lid: 1, jaw: 0, sh: .38 },
    { x: -.14, y: -.64, z: -1.45, hp: .64, hr: -.06, hw: -.16, sp: .2, sr: .04, cp: .14, cr: .03, cw: .16, st: 1.01, lid: 1, jaw: .05 })];
// Повернулся спиной: зад на предмете, руки на коленях, пятки упираются, лицо к камере
const REAR = cycle({ hk: 1, sw: .7, out: .5, tw: -.1, el: .9, wr: -.2, fist: 0, sf: 0, sh: .25, np: -.08, ep: -.62, kn: .7, lx: 1.0 },
  { x: 0, y: -.62, z: -2.95, hp: .44, hr: 0, hw: -.14, sp: .12, sr: 0, cp: .08, cr: 0, cw: .1, st: 1.03, lid: .3, jaw: .22, brow: .08, ep: -.68 },
  { x: -.2, y: -.86, z: -2.85, hp: .36, hr: -.1, hw: -.08, sp: .24, sr: .06, cp: .18, cr: .05, cw: .06, st: .98, lid: .85, jaw: .1, brow: -.1 },
  { x: -.28, y: -1.02, z: -2.75, hp: .3, hr: -.13, hw: 0, sp: .32, sr: .08, cp: .24, cr: .07, cw: 0, st: .95, lid: 1, jaw: 0, brow: -.2, sh: .34 },
  { x: -.14, y: -.78, z: -2.9, hp: .42, hr: -.07, hw: .1, sp: .18, sr: .05, cp: .12, cr: .04, cw: -.08, st: 1.0, lid: 1, jaw: .06, brow: -.16 });
// Усилие, путь стопы под телом, где касается, ширина, секунд в воздухе, наклон при касании, где поднимается пятка, вечный наклон на носок
const TREAD = [[0, 4.4, 1.2, .66, .23, -.05, .5, 0], [.17, 4.3, 1.0, .7, .21, 0, .2, .05], [.4, 3.8, .15, .8, .19, .1, -.7, .12], [.75, 3.1, -.6, .95, .2, .12, -1.5, .12], [1, 2.9, -.7, 1.02, .22, .12, -1.6, .12]];
const SWING = [[[.16, 1.3, .13, 1.4], [.36, 1.55, .36, 1.5], [.6, 1.3, .75, .6], [.84, 1.0, 1.05, -.15]], [[.16, .82, .06, 1.15], [.36, .98, .34, .95], [.6, .9, .74, .45], [.84, .68, 1.0, .15]]]; // лёгкое и тяжёлое: доля, щиколотка вверх, доля пути вперёд, носок вниз
const REARED = [0, 2.4, 3.1, 1.05, .19, -.1, 9, 0]; // пятится
// Добавки к позе: сжался перед толчком, вытянулся в толчке
const extra = o => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => TWO.includes(k) ? [[k + 0, v], [k + 1, v]] : [[k, v]])), add = (p, q, w) => { for (const k in q) p[k] += q[k] * w; };
const PRESS = extra({ y: -.28, z: .3, hp: -.04, sp: .16, cp: .14, sh: .12, lid: .5, brow: -.1, ey: -.12, st: -.03 }), HEFT = extra({ y: .16, z: -.32, hp: .08, sp: -.12, cp: -.12, ep: -.14, jaw: .1, st: .03 });
const table = (rows, x) => { let i = 1; while (i < rows.length - 1 && rows[i][0] < x) i++; const a = rows[i - 1], b = rows[i], t = clamp((x - a[0]) / (b[0] - a[0])); return a.map((v, k) => mix(v, b[k], t)); };

/* ---------- отдельные позы ---------- */
const S = {
  stand: { x: .2, y: -.07, hr: .07, sr: -.07, cr: -.06, er: .05, hw: .06, cw: -.1, sw0: .1, sw1: -.06, out1: -.02, el0: .4, el1: .26, lx0: .98, lz0: .3, lw0: .34, lx1: .86, lz1: -.12, lw1: .2 },
  brake: { y: -.6, z: -.55, hp: .1, sp: .28, cp: .22, np: -.02, ep: -.42, sw0: .62, sw1: .3, out0: .95, out1: 1.1, el0: .55, el1: .7, wr: -.6, fist: -.2, sh: .12, brow: .15, jaw: .16, st: .94, kn: .35, lx: .95, lz0: 1.3, lz1: -.95, lw: .2 },
  skid: { y: -.5, z: -.1, hp: .3, hw: .1, sp: .2, cp: .14, cw: -.3, np: .02, ep: -.5, ew: .12, sw0: -.7, sw1: .75, out0: .7, out1: .45, el0: .9, el1: 1.2, fist: .1, sh: .1, lx: .95, ly0: .95, lz0: 1.35, lp0: -.2, ly1: 1.0, lz1: -1.75, lp1: .95, lw: .12, st: .96, jaw: .12, brow: .1 },
  land: { y: -1.0, z: -.3, hp: .34, sp: .3, cp: .26, np: .05, ep: -.5, sw: -.55, out: .75, el: .6, wr: -.7, fist: -.1, sh: .18, st: .84, lid: .75, brow: -.1, kn: .7, lx: 1.1, lw: .4 },
  hop: { y: .2, hp: -.02, sp: -.1, cp: -.12, np: -.05, ep: -.2, sw0: 2.95, sw1: 2.65, out: .5, el0: .35, el1: .6, wr: -.2, fist: .2, sh: .35, lx: .72, ly: .15, lz0: -.15, lz1: -.45, lp: 1.05, lt: -.2, st: 1.1, jaw: .2, brow: .2 },
  hang: { y: .05, hp: .22, sp: .16, cp: .08, np: .02, ep: -.34, sw0: 2.35, sw1: 2.0, out: .9, el: .6, wr: -.2, fist: -.1, sh: .25, lx: 1.05, ly0: 2.0, ly1: 1.6, lz0: .95, lz1: .25, lp0: .3, lp1: .9, kn: .8, st: .98, jaw: .16, brow: .15 },
  fall: { y: 0, hp: .05, sp: .13, cp: .1, np: .12, ep: -.04, ez: .34, ey: .06, gy: -.42, sw: 2.6, out: .85, el: .6, fist: -.25, sh: .3, lx: .95, ly0: .5, ly1: .65, lz0: .55, lz1: -.35, lp0: -.2, lp1: .4, st: 1.05, jaw: .24, brow: .26 },
  // на бегу, как прыгун в длину: толчок ногой 1, широкий шаг, ноги меняются в воздухе, нога 1 тянется к полу
  leap: { y: .15, z: .05, hp: .26, hw: .24, sp: .05, cp: 0, cw: -.6, ep: -.46, ew: .3, sw0: -1.15, sw1: 1.68, out0: .4, out1: .38, el0: 1.0, el1: .5, fist: .7, sh: .2, lx: .72, ly0: 1.6, lz0: 1.35, lp0: .2, ly1: .4, lz1: -2.1, lp1: 1.4, lt1: .1, st: 1.09, jaw: .2, brow: .16 },
  fly: { y: .05, z: -.05, hp: .2, hw: .26, sp: .06, cp: .03, cw: -.5, ep: -.4, ew: .24, sw0: -.85, sw1: 1.5, out0: .95, out1: .75, el0: .5, el1: .32, fist: -.1, sh: .2, lx: .75, ly0: 1.45, lz0: 2.2, lp0: -.3, ly1: 1.5, lz1: -2.0, lp1: 1.5, st: 1.01, jaw: .16, brow: .1 },
  swap: { y: .02, z: 0, hp: .14, hw: 0, sp: .1, cp: .08, cw: 0, np: .06, ep: -.22, sw0: 1.0, sw1: .85, out0: 1.25, out1: 1.3, el0: .6, el1: .5, fist: -.2, sh: .25, lx: .78, ly0: .8, lz0: -.1, lp0: .6, ly1: 1.85, lz1: .35, lp1: .9, kn: .4, st: 1, jaw: .18, brow: .16 },
  dive: { y: 0, z: 0, hp: .07, hw: -.14, sp: .13, cp: .1, cw: .28, np: .12, ep: -.06, ez: .34, ey: .06, ew: -.1, gy: -.42, sw0: 2.35, sw1: 1.7, out0: .8, out1: 1.0, el: .75, fist: -.2, sh: .28, lx: .86, ly0: 1.1, lz0: -1.35, lp0: 1.0, ly1: .62, lz1: 1.45, lp1: -.3, st: 1.05, jaw: .22, brow: .22 },
  tuck: { y: 0, hp: .35, sp: .5, cp: .42, np: .3, ep: .35, sw: 1.5, out: .1, el: 1.6, hk: 1, lx: .78, ly: 2.35, lz: 1.5, lp: .4, kn: .35, st: .97, lid: .9, fist: .6 },
  bomb: { y: .1, hp: -.3, sp: .22, cp: .15, np: -.05, ep: -.05, sw: 2.8, out: .75, el: .6, wr: -.2, fist: -.2, sh: .35, lx: 1.0, ly: 1.75, lz: 1.75, lp: -.6, kn: .5, st: 1.12, jaw: .3, brow: .3 },
  splat: { y: -1.2, z: -.35, hp: -.28, sp: .36, cp: .32, np: .28, ep: .2, ey: -.25, sw: 1.0, out: 1.1, el: .7, wr: -.4, fist: -.2, sh: .3, lx: 1.4, ly: .62, lz: 1.75, lp: -1.15, lw: .35, st: .78, lid: 1, jaw: .12, brow: -.2, kn: .6 },
  sit: { y: -1.18, z: -.35, hp: -.22, sp: .16, cp: .14, np: .12, ep: -.1, sw: .3, out: .2, el: .6, wr: -.2, lx: 1.3, ly: .62, lz: 1.72, lp: -1.05, lw: .4, st: 1.03, kn: .5, jaw: .08, brow: .12 },
  reach: { z: -.12, hp: .08, sp: .04, cp: -.02, np: .04, ep: -.22, sw: 1.45, out: .32, tw: .1, el: .42, wr: -.75, sf: .35, sh: .16, fist: -.25, brow: .16, jaw: .12 }, // руки вперёд за миг до касания
  puff: { y: -.5, z: -.55, hp: .5, sp: .34, cp: .24, np: -.05, ep: -.55, hk: 1, sh: .25, lx: 1.1, lz0: .25, lz1: -.2, lw: .35, kn: .5, jaw: .22, brow: .12, sw: .8, el: .6 }, // упёрся в колени, дышит
  wipe: { x: .15, y: -.1, z: .05, hr: .06, sr: -.06, cr: -.05, hp: -.02, sp: -.02, cp: -.05, np: .04, ep: -.16, er: -.26, ew: .3, hk1: 1, sh1: .42, sw0: -.05, out0: .05, el0: .3, lid: .8, jaw: .16, brow: .16, lx0: .98, lz0: .3, lw0: .34, lx1: .86, lz1: -.12, lw1: .2 }, // вытер щёку и висок
  rise: { y: -.75, z: .05, hp: .5, sp: .34, cp: .24, np: 0, ep: -.65, sw: 1.15, out: .3, el: .8, st: .97, lx: 1.0, lz: .1, kn: .5 },
  squat: { y: -1.22, z: -.45, hp: .42, sp: .38, cp: .3, np: -.12, ep: -.82, ez: .28, sh: .3, sw: .5, out: -.05, tw: .2, el: .35, wr: .2, fist: 0, kn: 1.1, lx: 1.15, lz: -.1, lp: .3, lw: .65, st: .96, brow: .1 },
  lie: LIE,
  back: { x: .24, y: -.1, z: .06, hr: .08, sr: -.09, cr: -.05, er: .04, hw: .08, cw: -.12, sp: .1, cp: .1, np: .14, ep: -.26, sf0: -.2, sh0: .05, hk0: 1, sw1: -.04, out1: -.02, el1: .28, lx0: .98, lz0: .3, lw0: .34, lx1: .86, lz1: -.12, lw1: .2 },
  bend: { x: 0, y: -.16, z: -.2, hp: .2, sp: .16, cp: .12, np: .1, ep: -.2, hk: 1, sf: -.1, lx0: .98, lz0: .3, lw0: .34, lx1: .86, lz1: -.12, lw1: .2 },
  stretch: { x: 0, y: .02, z: .42, hp: -.14, sp: -.17, cp: -.15, np: -.05, ep: -.26, hk: 1, sf: -.3, sh: .16, lid: 1, jaw: .2, brow: .14, lx0: .98, lz0: .3, lw0: .34, lx1: .86, lz1: -.12, lw1: .2 },
  scratch: { x: -.2, y: -.08, hr: -.07, sr: .08, cr: .04, hw: -.05, cw: .1, er: .16, ep: -.12, hk1: 1, sh1: .3, sw0: 0, el0: .3, gy: .2, brow0: .12, brow1: -.05, lx0: .98, lz0: .3, lw0: .34, lx1: .86, lz1: -.12, lw1: .2 },
};
for (const k in S) S[k] = pose(S[k]); const OTHER = {}; for (const k in S) OTHER[k] = mirror(S[k]);
// Стоит без дела: поза и сколько секунд
const IDLE = [['stand', 1.2], ['back', 4.4], ['bend', .4], ['stretch', 1.5], ['stand', 2.6, 1], ['back', 3.8, 1], ['stand', 1.4], ['scratch', 2.2], ['stand', 2, 1]];
// Насколько резко входит в позу
const PACE = { run: 1, sneak: 1, crawl: 1.1, lie: 1.05, squat: 1.05, air: 1.25, flip: 1.5, skid: 1.25, bomb: 2.2, splat: 2.6, sit: 1, rise: 1.1, land: 1.9, brake: 1.35, haul: 1.15, puff: .7, wipe: .75, stand: .62, back: .4, bend: .45, stretch: .3, scratch: .5 };
// Чем дальше от таза, тем мягче пружина: рад/с и доля затухания
const TIE = { hips: [26, .74], trunk: [19, .62], head: [15, .52], arm: [15, .5], fore: [12.5, .44], quick: [26, .98], leg: [30, .9] };
const PART = {}; for (const k of KEYS) { const m = k.slice(0, -1); PART[k] = ['x', 'y', 'z', 'hp', 'hr', 'hw', 'st'].includes(k) ? 'hips' : ['sp', 'sr', 'cp', 'cr', 'cw'].includes(k) ? 'trunk' : ['np', 'ep', 'er', 'ew', 'ez', 'ey'].includes(k) ? 'head' : ['sw', 'out', 'tw', 'sh', 'sf'].includes(m) ? 'arm' : ['el', 'wr'].includes(m) ? 'fore' : ['lx', 'ly', 'lz', 'lp', 'lw', 'lt', 'kn'].includes(m) ? 'leg' : 'quick'; }

/* ---------- шаги ---------- */
// f кругов в секунду, long путь опорной стопы под телом, front где касается (щиколотка), wide насколько в стороны, touch наклон стопы при касании, roll с какого места поднимается пятка, base вечный наклон на носок
// swing: перенос ноги, [доля, щиколотка вверх, вперёд, носок вниз]
const GAIT = {
  walk: { f: 2.3, long: 4.25, front: 1.5, wide: .78, touch: -.3, roll: .1, base: 0, swing: [[.16, .98, -2.0, 1.2], [.36, 1.15, -1.0, 1.05], [.6, 1.0, .5, .4], [.84, .82, 1.6, -.3]] },
  run: { f: 2.95, long: 4.5, front: 1.72, wide: .62, touch: -.1, roll: .6, base: 0, swing: [[.16, 1.42, -2.1, 1.5], [.36, 1.68, -1.15, 1.62], [.6, 1.4, .6, .65], [.84, 1.15, 2.05, -.32]] },
  sneak: { f: 2.9, long: 3.9, front: 1.35, wide: .85, touch: .5, roll: .6, base: .45, swing: [[.16, 1.15, -2.0, 1.3], [.36, 1.45, -1.0, 1.15], [.6, 1.6, .55, .8], [.84, 1.15, 1.45, .6]] },
  haul: { swing: [] },
  crawl: { f: 3.2, long: 3.7, front: -.35, wide: 1.35, touch: .75, roll: -1.6, base: .8, swing: [[.16, 1.1, -3.3, 1.2], [.36, 1.3, -2.6, 1.15], [.6, 1.2, -1.2, .95], [.84, 1.0, -.3, .8]] },
};
// Доли соседних ключей в момент t. at: времена ключей на круге, первый 0
const around = (at, t) => { t = frac(t); const n = at.length; let j = n - 1; while (at[j] > t) j--; const a = j ? at[j - 1] : at[n - 1] - 1, b = at[j], c = j + 1 < n ? at[j + 1] : 1, d = j + 2 < n ? at[j + 2] : 1 + at[j + 2 - n], h = c - b, u = (t - b) / h, u2 = u * u, u3 = u2 * u, g1 = (u3 - 2 * u2 + u) * h / (c - a), g2 = (u3 - u2) * h / (d - b); return [(j + n - 1) % n, j, (j + 1) % n, (j + 2) % n, -g1, 2 * u3 - 3 * u2 + 1 - g2, 3 * u2 - 2 * u3 + g1, g2]; };
const pick = (keys, k, w) => keys[w[0]][k] * w[4] + keys[w[1]][k] * w[5] + keys[w[2]][k] * w[6] + keys[w[3]][k] * w[7];
// Плавная кривая через точки [t, ...], столбец k
const through = (pts, k, t) => { let j = 0; while (j < pts.length - 2 && pts[j + 1][0] < t) j++; const p = pts[j], q = pts[j + 1], o = pts[j - 1] ?? p, r = pts[j + 2] ?? q, h = q[0] - p[0], u = clamp((t - p[0]) / h), u2 = u * u, u3 = u2 * u, m1 = (q[k] - o[k]) / (q[0] - o[0]) * h, m2 = (r[k] - p[k]) / (r[0] - p[0]) * h; return (2 * u3 - 3 * u2 + 1) * p[k] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * q[k] + (u3 - u2) * m2; };

// Пружина: w рад/с, z доля затухания. Решение точное, от частоты кадров не зависит
class Spring { x = 0; v = 0; constructor(w, z) { this.w = w; this.z = z; } step(dt, to = 0) { const { w, z, v } = this, x = this.x - to, d = w * sqrt(1 - z * z), e = exp(-z * w * dt), c = cos(d * dt), s = sin(d * dt) / d; this.x = to + e * (x * (c + z * w * s) + v * s); this.v = e * (v * (c - z * w * s) - x * w * w * s); return this.x; } }

/* ---------- рука или нога из двух костей ---------- */
const E = new T.Euler(), A = V(), B = V(), C = V(), D = V(), F = V(), N = V(), m1 = new T.Matrix4(), m2 = new T.Matrix4(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), q3 = new T.Quaternion();
const basis = (m, v, d, e) => { B.copy(v).normalize(); C.copy(e).multiplyScalar(B.dot(d)).addScaledVector(d, -B.dot(e)); A.crossVectors(B, C).normalize(); C.crossVectors(A, B); return m.makeBasis(A, B, C); };
class Limb {
  constructor(a, b, c, pole) { // pole: куда в покое смотрит сустав
    Object.assign(this, { one: a, two: b, end: c, u: b.userData.home, w: c.userData.home, pull: 1, turn: new T.Quaternion(), first: new T.Quaternion() }); this.a = this.u.length(); this.b = this.w.length();
    const d = this.u.clone().add(this.w).normalize(), e = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(); this.ra = basis(new T.Matrix4(), this.u, d, e).invert(); this.rb = basis(new T.Matrix4(), this.w, d, e).invert();
  }
  // at и pole в осях корня, up матрица родителя. Ответ: first и turn, повороты первой и второй кости в осях родителя, pull растяжение
  solve(up, back, at, pole, most) {
    const d = D.copy(at).applyMatrix4(back).sub(this.one.position), L = max(d.length(), .01), k = this.pull = clamp(L / (this.a + this.b) / .995, 1, most), a = this.a * k, b = this.b * k, c = clamp(L, abs(a - b) + .1, a + b - .002); d.multiplyScalar(1 / L);
    const e = F.copy(pole).transformDirection(back); e.addScaledVector(d, -e.dot(d)); if (e.lengthSq() < 1e-6) e.set(0, d.z, -d.y); e.normalize();
    const t = (a * a - b * b + c * c) / (2 * c), h = sqrt(max(0, a * a - t * t)); N.copy(d).multiplyScalar(t).addScaledVector(e, h); this.first.setFromRotationMatrix(basis(m1, N, d, e).multiply(this.ra));
    N.multiplyScalar(-1).addScaledVector(d, c); this.turn.setFromRotationMatrix(basis(m1, N, d, e).multiply(this.rb)); return this;
  }
}

/* ---------- ступня ---------- */
const BENT = .56, ANKLE = .45, HEEL = V(0, -.42, -.55), LIMIT = 1.32; // насколько локоть согнут в самой модели, высота щиколотки, пятка, насколько тянется нога
class Foot {
  constructor(b, i) { const leg = b['leg' + i], shin = b['shin' + i], foot = b['foot' + i]; Object.assign(this, { i, s: i ? 1 : -1, limb: new Limb(leg, shin, foot, V(0, 0, 1)), toe: b['toe' + i], ball: b['toe' + i].userData.home, at: V((i ? 1 : -1) * .9, ANKLE, 0), pitch: 0, yaw: 0, bend: 0, flat: V(), spin: 0, down: false, p: 1, time: .2, rise: .4, from: V(), fromPitch: 0, fromYaw: 0, gap: V(), gapV: V(), quat: new T.Quaternion() }); }
  // Подошва лежала бы в (x, z). Носок или пятка на месте, остальное поднято на pitch. Возвращает щиколотку
  rest(out, x, z, pitch = this.pitch, yaw = this.yaw) { const p = pitch > 0 ? this.ball : HEEL; A.copy(p).applyEuler(E.set(pitch, 0, 0)); B.copy(p).sub(A).applyAxisAngle(UP, yaw); return out.set(x + B.x, ANKLE + B.y, z + B.z); }
  // Ниже этого щиколотка не может: подошва ушла бы в пол
  low(pitch) { return pitch > 0 ? .16 - this.ball.y * cos(pitch) + this.ball.z * sin(pitch) : .03 + .42 * cos(pitch) + .55 * sin(-pitch); }
  lift() { this.down = false; this.p = 0; this.from.copy(this.at); this.fromPitch = this.pitch; this.fromYaw = this.yaw; }
  solve(hips, back, kn) { // колено гнётся туда, куда ему положено: вперёд от линии нога-таз, и наружу
    A.copy(this.at).applyMatrix4(back).sub(this.limb.one.position).transformDirection(hips); const pole = C.set(this.s * kn, A.z + .02, -A.y).clone(), l = this.limb.solve(hips, back, this.at, pole, LIMIT);
    l.one.quaternion.copy(l.first); l.two.quaternion.copy(q1.copy(l.first).invert()).multiply(l.turn); l.two.position.copy(l.u).multiplyScalar(l.pull); l.end.position.copy(l.w).multiplyScalar(l.pull);
    q1.setFromRotationMatrix(hips).multiply(l.turn).invert(); l.end.quaternion.copy(q1).multiply(this.quat.setFromEuler(E.set(this.pitch, this.yaw, 0, 'YXZ'))); this.toe.rotation.x = this.bend;
  }
}
/* ---------- ладонь ---------- */
class Hand {
  constructor(b, i, palm) { const s = i ? 1 : -1; Object.assign(this, { i, s, limb: new Limb(b['arm' + i], b['fore' + i], b['hand' + i], V(s, 0, -.35)), hand: b['hand' + i], grip: b['grip' + i], tips: b['tips' + i], palm, own: new T.Matrix4().makeBasis(palm.side, palm.f, palm.n).invert(), at: V(), flat: V(), down: false, p: 1, from: V(), f: V(), n: V(), pole: V(), quat: new T.Quaternion(), gap: V(), show: V(), showQuat: new T.Quaternion(), fromQuat: new T.Quaternion(), fade: 0, kept: null }); }
  // Сменила опору: разница со старым местом гаснет, кисть перелетает, а не прыгает
  glide(dt, anew) { if (this.kept !== this.kind || anew) { if (this.kept) { this.gap.copy(this.show).sub(this.at); this.fromQuat.copy(this.showQuat); this.fade = 1; } this.kept = this.kind; } else this.fade *= exp(-dt * 11); if (this.fade > .01) { const k = this.fade, e = k * k * (3 - 2 * k); this.at.addScaledVector(this.gap, e); this.at.x += this.s * .5 * sin(PI * e) * min(1, this.gap.length() / 3); this.quat.slerp(this.fromQuat, e); } this.show.copy(this.at); this.showQuat.copy(this.quat); }
  // Пальцы вдоль f, ладонь смотрит в n
  face(f, n) { this.f.copy(f).normalize(); this.n.copy(n).addScaledVector(this.f, -n.dot(this.f)).normalize(); A.crossVectors(this.f, this.n); return this.quat.setFromRotationMatrix(m1.makeBasis(A, this.f, this.n).multiply(this.own)); }
}

export function makeAnim(ded) {
  const b = ded.userData.bones, palms = ded.userData.palms; if (!b || !b.grip0) return null;
  const feet = [0, 1].map(i => new Foot(b, i)), hands = [0, 1].map(i => new Hand(b, i, palms[i])), HOME = {}; for (const k in b) HOME[k] = b[k].userData.home;
  const now = pose(S.stand), aim = pose(S.stand), one = pose({}), off = {}, vel = {}, rate = {}; for (const k of KEYS) off[k] = vel[k] = rate[k] = 0;
  // Отклик на рывки: корпус, крен, руки, голова, просадка, волосы, платок, живот
  const sway = new Spring(12.5, .5), roll = new Spring(13, .62), swing = new Spring(9, .32), nod = new Spring(15, .42), dip = new Spring(19, .42), hairY = new Spring(21, .3), hairZ = new Spring(17, .32), rag = new Spring(13, .3), belly = new Spring(24, .35), look = new Spring(11, .8), turnin = new Spring(9, .7);
  const toBody = new T.Matrix4(), chest = new T.Matrix4(), chestBack = new T.Matrix4(), hipsBack = new T.Matrix4(), world = V(), last = V(), face = new T.Quaternion(), go = V(0, 0, 1), away = V(0, 0, 1);
  let state = 'stand', since = 0, plan = [], idle = 0, side = 0, phase = 0, D0 = .4, lead = 0, running = false, fled = 0, flip = -1, spin = 0, spare = 0, first = true, was = { vx: 0, vz: 0, vy: 0, speed: 0 }, blink = 2, shut = 0, skid = 0, keep = 0, gaze = 0, wait = 2, headV = V(), old = V(), wound = 0;
  // Что под руками: предмет из s.shove или стена, в которую упёрся. use усилие, about насколько повернулся спиной, spell сколько толкает так, cheek каким боком лицо, work сколько наработал
  const turner = new Spring(13, .86), facing = new Spring(9, .8), frame = new T.Matrix4(), RY = new T.Matrix4(), wallLoad = { time: 0, mass: Infinity, shape: 'box', top: 99, effort: 1, speed: 0, stuck: 1, both: false, roll: 0, gap: 4, face: (x, y) => ({ x, y, z: wallLoad.gap, nx: 0, ny: 0, nz: -1 }) };
  let L = null, use = 0, about = 0, rearing = false, way = 1, spell = 0, spells = 0, cheek = 1, peekT = 0, work = 0, hit = 0, H = null, rise = 0, lunge = 0, twist = 0, tip = 0, tipHead = 0, boot = 0, booter = 0, held = 0, stiff = 1, pair = 0, bow = 0; // pair: толкают вдвоём, плечом к плечу // lunge и twist: на сколько подался к предмету и довернул плечи, чтобы достать. tip: насколько предмет нависает у рук и у головы
  const bodyYaw = () => { ded.getWorldQuaternion(face); return E.setFromQuaternion(face, 'YXZ').y; }, inBody = v => world.copy(v).applyMatrix4(toBody), jitter = n => frac(sin(n * 12.9898) * 43758.5453);
  const back0 = () => about > .8 || about < -.8; // спиной к предмету
  const plant = (l, x, z, yaw) => { l.down = true; l.p = 1; l.flat.set(x, 0, z).applyMatrix4(frame); l.spin = yaw + l.yaw; };
  // Поверхность под рукой в осях корпуса: он может стоять к предмету и спиной
  const spotP = V(), spotN = V(), surf = (x, y) => { const c = cos(about), n = sin(about), q = L.face(x * c, y); if (!q) return false; spotP.set(q.x * c - q.z * n, q.y, q.x * n + q.z * c); spotN.set(q.nx * c - q.nz * n, q.ny, q.nx * n + q.nz * c); return true; };
  // Шаг при толкании: в воздухе нога всегда одно и то же время, остальное стоит. Чем медленнее едет, тем дольше держится за пол
  const tread = (e, v) => { const [, long, front, wide, swing, touch, roll, base] = about > 1.5 || about < -1.5 ? REARED : table(TREAD, e), f = v / (long + swing * v), heavy = soft(0, .6, e); return { f, stay: 1 - f * swing, long, front: front + lunge * .7 * (back0() ? 0 : 1), wide, touch, roll, base, swing: SWING[0].map((a, j) => a.map((q, k) => mix(q, SWING[1][j][k], heavy))) }; };

  function step(s, dt) {
    if (!dt && !first) return; dt = min(dt, .05); ded.updateWorldMatrix(true, false); const speed = s.speed, moving = s.ground && speed > 5, t = s.t;
    const at = V().setFromMatrixPosition(ded.matrixWorld), jumped = first || at.distanceTo(last) > 2.5; last.copy(at); // перенесли на другое место

    /* ---------- что в руках ---------- */
    const was_ = L, heldBefore = held, stuckWall = !s.shove && s.ground && !s.low && s.wall < 5.6 && s.push > .3 && speed < 9; L = s.ground && !s.slam ? s.shove ?? (stuckWall ? Object.assign(wallLoad, { gap: s.wall, time: was_ === wallLoad ? wallLoad.time + dt : 0 }) : null) : null;
    const regrip = !!L && !!was_ && L.time < heldBefore; held = L ? L.time : 0; // тут же взялся за другое
    if (L) {
      if (!was_) { hit = clamp(was.speed / 70); use = L.effort; spell = 0; spells = 0; cheek = frac(phase) < .5 ? 1 : -1; peekT = 1.1; }
      use += (L.effort - use) * near(dt, 14); pair += ((L.both ? 1 : 0) - pair) * near(dt, 9); work = min(6, work + dt * max(0, use - .3) * 1.6); spell += dt; peekT -= dt; if (peekT < 0) { peekT = 1.2 + 1.1 * jitter(t); if (use < .55) cheek = -cheek; }
      // Не едет или еле ползёт: разворачивается и толкает спиной, потом снова руками
      const hard = use > .62 && !s.low && s.roof > 12.5 && L.top > 7 && L.shape !== 'ball' && !L.roll && !L.both; if (!hard) { if (rearing) spell = 0; rearing = false; } else if (spell > (rearing ? 4.6 : spells ? 2.6 : L === wallLoad ? 1.9 : mix(2.5, 1.35, L.stuck))) { rearing = !rearing; spell = 0; spells++; if (rearing) way = cheek; else cheek = -cheek; }
    } else { rearing = false; use *= exp(-dt * 6); work = max(0, work - dt * .35); }
    turner.w = L ? 12 : 21; if (dt > 0) turner.step(dt, rearing ? PI * way : 0); about = turner.x; if (!rearing && abs(about) < .004 && abs(turner.v) < .05) about = turner.x = turner.v = 0; const back = abs(about) / PI, reared = back > .5;
    frame.copy(ded.matrixWorld).multiply(RY.makeRotationY(about)); toBody.copy(frame).invert(); const yaw = bodyYaw() + about, ca = cos(about), sa = sin(about), bx = s.vx * ca - s.vz * sa, bz = s.vx * sa + s.vz * ca;
    away.set(-sa, 0, ca); if (L && !s.low) go.set(-sa, 0, ca); else if (moving) { const k = near(dt, running ? 25 : 1e3); go.set(mix(go.x, bx / speed, k), 0, mix(go.z, bz / speed, k)); }

    /* ---------- новости ---------- */
    const dvx = first ? 0 : clamp(bx - was.vx, -60, 60), dvz = first ? 0 : clamp(bz - was.vz, -60, 60), dvy = first ? 0 : s.vy - was.vy, slowing = moving && speed < was.speed - 5 && s.vz > 0; was.vx = bx; was.vz = bz; was.vy = s.vy;
    for (const e of s.events) {
      if (e === 'jump') { flip = -1; running = was.speed > 12 || speed > 12; lead = running ? (frac(phase) < .5 ? 1 : 0) : side; fled = 0; dip.v += 3; }
      if (e === 'second') { flip = 0; fled = 0; dip.v += 2; }
      if (e === 'slam') { if (flip >= 0) { spare = spin > PI ? spin - TAU : spin; flip = -1; } }
      if (e === 'land') { const k = clamp(s.hit / 270); nod.v += 2 + 5 * k; plan = [['land', .07 + .07 * k]]; dip.v -= moving ? 7 + 15 * k : 3 + 6 * k; shut = max(shut, .12); wound = k; }
      if (e === 'thud') { plan = [['splat', .1], ['sit', .42], ['rise', .13]]; dip.v -= 9; nod.v += 5; shut = .3; wound = 1; }
      if (e === 'stand' && !moving) plan = [];
      if (e === 'kick' && moving && !s.low && boot <= 0) { boot = 1; booter = !feet[0].down && (feet[1].down || feet[0].p > feet[1].p) ? 0 : !feet[1].down ? 1 : feet[0].at.z < feet[1].at.z ? 0 : 1; } // поддал мяч ногой
      if (e === 'budge') { sway.v += 1.6; dip.v -= 2.5; }
      if (e === 'stall') { hit = .5; nod.v += 3; }
    }

    /* ---------- что делаем ---------- */
    boot = max(0, boot - dt / .24); since += dt; const flat = s.roof < 9.2; let next; if (moving && !s.low && (s.vz < -12 || abs(s.turn) > 13)) { if (skid <= 0) lead = 1 - lead; skid = .07; } else skid = max(0, s.ground && !s.low ? skid - dt : 0);
    if (!s.ground) next = s.slam ? 'bomb' : flip >= 0 && flip < .66 ? 'flip' : 'air';
    else if (s.low) next = flat ? moving || L ? 'crawl' : 'lie' : L ? 'haul' : moving ? 'sneak' : 'squat';
    else if (L) next = 'haul';
    else if (skid > 0) next = 'skid';
    else if (moving && (state === 'brake' ? speed > was.speed + 1 : !slowing)) next = 'run';
    else {
      if (state === 'run' || state === 'skid' || (state === 'sneak' && was.speed > 20)) plan = [['brake', .15]];
      if (state === 'haul') { plan = work > 1.6 ? [['puff', 1.7], ['wipe', 1.25]] : was.speed > 25 ? [['brake', .15]] : []; work = 0; }
      if (plan.length && plan[0][0] === state && since > plan[0][1]) plan.shift();
      if (plan.length) next = plan[0][0];
      else { if (!(state in PACE) || !IDLE.some(q => q[0] === state)) { idle = 0; since = 0; } else if (since > IDLE[idle][1] * (.85 + .3 * jitter(idle + side * 7 + Math.floor(t)))) { idle = (idle + 1) % IDLE.length; since = 0; } next = IDLE[idle][0]; if (since === 0) side = IDLE[idle][2] ?? 0; }
    }
    if (!s.ground || s.low || next === 'run' || next === 'haul') plan = [];
    const fresh = next !== state || (since === 0 && !first), came = state; if (next !== state) { state = next; if (next !== IDLE[idle][0]) since = 0; }
    if (state === 'air' && ['run', 'sneak', 'crawl', 'skid', 'haul'].includes(came) && !s.events.includes('jump')) { running = true; lead = frac(phase) < .5 ? 1 : 0; }
    const loose = !s.ground || state === 'splat' || state === 'sit' || state === 'skid', hauling = state === 'haul', gait = state === 'run' || state === 'sneak' || state === 'crawl' || hauling;

    /* ---------- шаг: фаза ---------- */
    const fast = clamp((speed - 24) / 46); let G = GAIT[state === 'run' ? 'walk' : state], stride = 1, beat = 1, stay = .4; const R = GAIT.run, r = state === 'run' ? fast : 0, stuck = L ? L.stuck : 0, slip = L ? 1.6 * soft(.5, .75, use) + 4.6 * stuck : 0, walk = speed + slip, of = k => hauling ? H[k] : mix(G[k], R[k], r);
    if (hauling) H = tread(use, max(walk, 1.2)); // слиппер скользит: на месте ноги перебирают, а стопа едет назад
    if (gait) {
      beat = of('f'); if (hauling) stay = H.stay; else { stay = of('long') * beat / max(walk, 1); if (stay > .47) { stride = .47 / stay; stay = .47; } }
      if (hauling && (came !== 'haul' || abs(turner.v) > 5)) { // встаёт в толчок с той ноги, которой ближе
        let best = 1e9; const at0 = phase + (came === 'haul' ? beat * dt : 0); for (let j = 0; j < 24; j++) { const q = frac(at0 + j / 24); let c = came === 'run' || came === 'haul' ? min(j, 24 - j) * .12 : 0; for (const l of feet) { const f = frac(q + l.i / 2), z = f < stay ? H.front - H.long * f / stay : mix(H.front - H.long, H.front, (f - stay) / (1 - stay)); c += abs(l.at.x * go.x + l.at.z * go.z - z) + (f < stay ? 0 : .4); } if (c < best) { best = c; phase = q; } }
      } else if (!['run', 'sneak', 'crawl', 'haul'].includes(came)) { // первым идёт тот, кто дальше сзади; с прыжка первой касается передняя
        if (came === 'air' || came === 'flip' || came === 'bomb') phase = feet[0].at.z > feet[1].at.z ? 0 : .5; else if (came === 'skid') phase = lead ? .36 : .86; else phase = feet[0].at.z < feet[1].at.z ? stay : .5 + stay;
      } else phase = frac(phase + beat * dt);
    }
    D0 = stay; const times = hauling ? EVEN : [0, stay / 2, stay, (stay + .5) / 2, .5, .5 + stay / 2, .5 + stay, .75 + stay / 2];

    /* ---------- поза, к которой идём ---------- */
    const breath = sin(t * 2.1), slow = sin(t * .9);
    rise = 0; if (hauling) {
      const w = around(times, phase), late = around(times, phase - .03), later = around(times, phase - .06), e = use * 2.5, j = e < 1 ? 0 : 1, m = clamp(e - j), b = soft(.2, .8, back);
      for (const k of KEYS) { const g = PART[k], q = g === 'arm' || g === 'head' ? late : g === 'fore' || g === 'quick' ? later : w; aim[k] = mix(pick(HAUL[j], k, q), pick(HAUL[j + 1], k, q), m); if (b > 0) aim[k] = mix(aim[k], pick(REAR, k, q), b); }
      if (stay < .5) { const h = frac(phase * 2), d = stay * 2, air = (1 - d) / (2 * beat), top = min(.7, 450 * air * air / 8 * .8), sink = top * 4 * d / (PI * (1 - d)); rise = h < d ? -sink * sin(PI * h / d) : top * 4 * ((h - d) / (1 - d)) * (1 - (h - d) / (1 - d)); aim.y += rise; }
      const heavy = soft(.3, .75, use), k = 1 - b; // упёрся: сжался, потом вытянулся и держит, пока не сдвинется
      const press = soft(0, .05, L ? L.time : 9) * soft(.32, .1, L ? L.time : 9) * (.35 + .65 * hit), heft = soft(.1, .26, L ? L.time : 9) * soft(.75, .4, L ? L.time : 9) * heavy; add(aim, PRESS, press * k); add(aim, HEFT, heft * k);
      const pull = .5 + .5 * sin(phase * TAU * 2 - .9); add(aim, HEFT, stuck * .5 * pull); aim.lid = clamp(aim.lid + stuck * .4 * pull);
      const shake = max(heft, stuck * pull) * .045; aim.z += shake * sin(t * 71); aim.er += shake * .6 * sin(t * 63 + 1); aim.sw0 += shake * sin(t * 67); aim.sw1 += shake * sin(t * 59 + 2); // дрожит от натуги
      if (dt > 0) facing.step(dt, cheek); aim.ew += facing.x * mix(.82, 1.18, soft(.1, .7, use)) * (1 - soft(.15, .6, back)); aim.er -= facing.x * .1 * k; aim.x += facing.x * .12 * k * (1 - heavy);
      const hangs = y => L ? Math.asin(clamp(-(L.face(0, y)?.ny ?? 0), 0, 1)) : 0, slow = near(dt, 10); tip += (hangs(5.5) - tip) * slow; tipHead += (hangs(9) - tipHead) * slow; aim.np -= tipHead * .3 * k; aim.ep -= tipHead * .75 * k; aim.jaw += tipHead * .18 * k; aim.brow0 += tipHead * .25 * k; aim.brow1 += tipHead * .25 * k; // большой шар нависает: закидывает голову и смотрит, какой он огромный
      if (b > 0) aim.ew += b * .22 * sin(t * 1.7); if (s.low) { aim.y -= .4; aim.hp += .12; }
      const grab = 1 - soft(.04, .22, back) + soft(.78, .94, back); aim.hk0 = aim.hk1 = grab; // пока поворачивается, руки не держат
    } else if (gait) {
      const w = around(times, phase), late = around(times, phase - .035), later = around(times, phase - .07), K = state === 'run' ? WALK : state === 'sneak' ? SNEAK : CRAWL;
      for (const k of KEYS) { const g = PART[k], q = g === 'arm' || g === 'head' ? late : g === 'fore' || g === 'quick' ? later : w; aim[k] = pick(K, k, q); if (r > 0) aim[k] += (pick(RUN, k, q) - aim[k]) * r; }
      bow += ((state === 'crawl' && L ? 1 : 0) - bow) * near(dt, 9); if (state === 'crawl' && bow > .01) { aim.np += .1 * bow; aim.ep += .4 * bow; aim.ey += .42 * bow; aim.gy += .3 * bow; aim.lid += .5 * bow * soft(.1, .7, use); aim.brow0 -= .12 * bow; aim.brow1 -= .12 * bow; aim.jaw += .1 * bow * use; } // бодает лбом
      if (state !== 'crawl') { // тело летит между шагами и проседает на опоре: высота из времени полёта
        const h = frac(phase * 2), d = stay * 2, air = (1 - d) / (2 * beat), top = min(.8, 450 * air * air / 8 * .9), sink = max(.16, top * 4 * d / (PI * (1 - d))); rise = h < d ? -sink * sin(PI * h / d) : top * 4 * ((h - d) / (1 - d)) * (1 - (h - d) / (1 - d)); aim.y += rise; if (state === 'sneak') rise = 0; aim.st += h < d ? -.035 * sin(PI * h / d) : .02;
      }
    } else if (state === 'air') {
      const P = lead ? OTHER : S, u = -s.vy / 164; fled += dt;
      if (running) { copy(aim, P.leap); over(aim, P.fly, soft(-.92, -.4, u)); over(aim, P.swap, soft(-.35, .2, u)); over(aim, P.dive, soft(.05, .7, u)); }
      else { copy(aim, P.hop); over(aim, P.hang, soft(-.82, -.3, u)); over(aim, P.fall, soft(.02, .78, u)); }
      const flap = running ? soft(.6, 1.1, u) : soft(.05, .42, u), a = t * 23; aim.out0 += .26 * flap * sin(a); aim.out1 += .26 * flap * sin(a + .5); aim.sw0 += .3 * flap * cos(a); aim.sw1 += .3 * flap * cos(a + .5); aim.lz0 += .22 * flap * sin(a * .8); aim.lz1 -= .22 * flap * sin(a * .8); aim.ly0 += .1 * flap * cos(a * .8); aim.ly1 -= .1 * flap * cos(a * .8);
    } else if (state === 'flip') copy(aim, S.tuck);
    else {
      copy(aim, (side && S[state] && IDLE.some(q => q[0] === state) ? OTHER : S)[state]);
      if (state === 'land') { copy(one, side ? OTHER.stand : S.stand); over(one, aim, .5 + .5 * wound); for (const k of KEYS) if (PART[k] !== 'leg') aim[k] = one[k]; }
      if ((state === 'brake' || state === 'skid') && lead) copy(aim, OTHER[state]);
      if (state === 'puff') { const k = sin(since * 8.6 - 1.2) * mix(1, .55, soft(.3, 1.7, since)); aim.cp += .13 * k; aim.sp += .08 * k; aim.y -= .1 * k; aim.sh0 -= .26 * k; aim.sh1 -= .26 * k; aim.ep -= .2 * k; aim.jaw += .13 * k; } // дышит всей спиной
      if (['stand', 'back', 'scratch', 'squat', 'lie'].includes(state)) { aim.y -= .025 * breath; aim.cp -= .025 * breath; aim.ep += .02 * breath; aim.sh0 += .045 * breath; aim.sh1 += .045 * breath; aim.x += .05 * slow; aim.cr += .015 * slow; }
      if (state === 'stretch') { const k = soft(.1, 1.1, since); aim.cp -= .06 * k; aim.z += .06 * k; aim.ep -= .05 * k; }
      if (state === 'sit') { const k = soft(.06, .16, since) * soft(.5, .3, since); aim.ew += .42 * k * sin(since * 34); aim.er += .1 * k * cos(since * 34); }
    }

    // Предмет впереди: руки поднимаются до касания
    const ready = state === 'run' && s.ahead < 14 && s.vz > 15 ? soft(13, 5.6, s.ahead) : 0; if (ready > 0) for (const k of KEYS) { const g = PART[k]; if (g === 'arm' || g === 'fore' || g === 'quick') aim[k] = mix(aim[k], S.reach[k], ready); else if (g === 'head' || g === 'trunk') aim[k] = mix(aim[k], S.reach[k], ready * .5); }

    /* ---------- переход: разница гаснет ---------- */
    if (fresh || jumped) for (const k of KEYS) { off[k] = jumped ? 0 : now[k] - aim[k]; vel[k] = jumped ? 0 : clamp(rate[k], -22, 22) * (gait ? .5 : .85); }
    for (const h of hands) if (aim['hk' + h.i] > .5) h.kind = state === 'flip' ? 'shin' : state === 'lie' || state === 'crawl' ? 'floor' : state === 'scratch' ? 'head' : hauling ? reared ? 'knee' : 'load' : state === 'puff' ? 'knee' : state === 'wipe' ? 'brow' : 'back';
    const pace = PACE[state] ?? 1, tie = {}; for (const g in TIE) { const [w0, z] = TIE[g], w = w0 * pace, d = w * sqrt(1 - z * z), e = exp(-z * w * dt), c = cos(d * dt), n = sin(d * dt) / d; tie[g] = [e * (c + z * w * n), e * n, -w * w * e * n, e * (c - z * w * n)]; }
    for (const k of KEYS) { const m = tie[PART[k]], x = off[k], v = vel[k]; off[k] = m[0] * x + m[1] * v; vel[k] = m[2] * x + m[3] * v; const to = aim[k] + off[k]; if (dt > 0) rate[k] = (to - now[k]) / dt; now[k] = to; }
    const p = now;

    /* ---------- ступни ---------- */
    for (const l of feet) {
      const i = l.i, o = feet[1 - i], old = B.copy(l.at).clone(), hadPitch = l.pitch, hadYaw = l.yaw, wasDown = l.down;
      if (jumped) { l.yaw = l.s * p['lw' + i]; l.pitch = 0; plant(l, l.s * p['lx' + i], p['lz' + i], yaw); }
      if (loose) { l.down = false; l.p = 1; l.at.set(l.s * p['lx' + i], p['ly' + i], p['lz' + i]); l.pitch = p['lp' + i]; l.yaw = l.s * p['lw' + i]; l.bend = p['lt' + i]; l.gap.set(0, 0, 0); l.at.y = max(l.at.y, l.low(l.pitch) - s.high); }
      else if (gait) {
        const f = frac(phase + i / 2), front = of('front') * (state === 'crawl' ? 1 : stride), wide = of('wide'), touch = of('touch'), roll0 = of('roll'), base = of('base'), out = l.s * (state === 'crawl' ? .5 : hauling ? mix(.1, .34, use) : mix(.16, .07, r)); let jolt = false;
        if (l.down && slip > 0) { A.set(go.x, 0, go.z).transformDirection(frame); l.flat.addScaledVector(A, -slip * dt * .1); } // тапок проскальзывает
        if (l.down) { const w = inBody(l.flat); if (w.x * l.s < (hauling ? -.1 : -.35) || abs(wrap(l.spin - yaw - out)) > 1 || w.lengthSq() > 34) { l.down = false; jolt = true; } } // тело развернулось, нога осталась: переставить
        if (f < stay) { if (!l.down) { l.yaw = out; const run = hauling ? H.long * f / stay : walk * f / beat; plant(l, l.s * wide + go.x * (front - run), go.z * (front - run), yaw); jolt ||= wasDown || l.p < .9; } }
        else if (l.down) l.lift();
        if (l.down) {
          const w = inBody(l.flat), x = w.x, z = w.z, ball = (x - l.s * wide) * go.x + z * go.z + .88 * go.z, back = roll0 - ball; l.yaw = clamp(wrap(l.spin - yaw), -1.1, 1.1); l.pitch = touch < 0 && base === 0 ? touch * soft(.35, 0, f / stay) : base; l.pitch += clamp(back / 2.5) ** 1.25 * (1.12 - base) * soft(0, .3, f / stay + (back > 0 ? .3 : 0)); if (hauling && go.z < -.3) l.pitch = mix(l.pitch, -.6 * soft(-1.6, .8, z), soft(-.3, -.8, go.z)); l.bend = -max(0, l.pitch) * .9; l.rest(l.at, x, z); l.p = 1;
        } else {
          const q = l.p = (f - stay) / (1 - stay); l.rest(D, l.s * wide + go.x * front, go.z * front, touch, out); const end = D.clone(), pts = [[0, l.from.y, l.from.z * go.z + (l.from.x - l.s * wide) * go.x, l.fromPitch]]; for (let j = 0; j < 4; j++) { if (hauling) { const a = H.swing[j]; pts.push([a[0], a[1], front - H.long + H.long * a[2], a[3] * (go.z < 0 ? .3 : 1)]); continue; } const a = G.swing[j], c = R.swing[j]; pts.push([a[0], mix(a[1], c[1], r), (state === 'crawl' ? a[2] : mix(a[2], c[2], r) * stride), mix(a[3], c[3], r)]); } pts.push([1, end.y, front + (end.z - go.z * front) * go.z, touch]);
          const y = through(pts, 1, q), z = through(pts, 2, q); l.pitch = through(pts, 3, q); l.yaw = mix(l.fromYaw, out, soft(0, .8, q)); l.at.set(mix(l.from.x - go.x * pts[0][2], l.s * wide, soft(0, .9, q)) + go.x * z, y + .5 * max(0, rise), go.z * z); l.bend = mix(-l.fromPitch * .9, l.pitch > .7 ? .12 : 0, soft(0, .25, q)); l.at.y = max(l.at.y, l.low(l.pitch));
        }
        if (!jumped && (jolt || (came !== state && !['run', 'sneak', 'crawl', 'haul'].includes(came)) || (wasDown === false && l.down && old.distanceTo(l.at) > .5 + speed * dt))) { l.gap.copy(old).sub(l.at); }
      } else { // стоит: ступня остаётся, где была, пока не окажется далеко от своего места; тогда шаг
        const wx = l.s * aim['lx' + i], wz = aim['lz' + i], wy = l.s * aim['lw' + i], base = aim['lp' + i], quick = state === 'brake' ? i === lead ? .075 : .12 : state === 'lie' || state === 'squat' ? .1 : state === 'rise' || state === 'land' ? .09 : .2;
        if (came !== state || first) l.quiet = 0; l.quiet = (l.quiet ?? 0) + dt;
        if (!l.down && (came === 'air' || came === 'flip' || came === 'bomb') && fresh) { l.yaw = clamp(l.yaw, -.7, .7); l.pitch = 0; plant(l, l.at.x, clamp(l.at.z, -1.2, 1.4), yaw); l.gap.copy(old).sub(l.at.set(l.at.x, ANKLE, clamp(l.at.z, -1.2, 1.4))); }
        else if (!l.down && (l.p >= 1 || (fresh && ['run', 'sneak', 'crawl', 'haul'].includes(came)))) { l.lift(); l.time = quick; l.rise = .25; }
        else if (l.down && l.limb.pull > 1.27) { l.lift(); l.time = .1; l.rise = .3; } // нога кончилась: переставить
        if (l.down) { const w = inBody(l.flat), x = w.x, z = w.z, miss = hypot(x - wx, z - wz) + abs(wrap(l.spin - yaw - wy)) * .6, both = state === 'lie' || state === 'squat'; if (state !== 'land' && state !== 'brake' && miss > (l.quiet > .5 ? .3 : .55) && (both || (o.down && (l.at.z <= o.at.z || miss > 1.4 || hypot(inBody(o.flat).x - o.s * aim['lx' + o.i], inBody(o.flat).z - aim['lz' + o.i]) < .4)))) { l.lift(); l.time = quick * clamp(miss / 1.2, .8, 1.3); l.rise = min(.6, .22 + miss * .2); } }
        if (l.down) { const w = inBody(l.flat), x = w.x, z = w.z, back = -.35 - (z + .88); l.yaw = clamp(wrap(l.spin - yaw), -1.1, 1.1); l.pitch += (max(base, clamp(back / 2) ** 1.1 * 1.1) - l.pitch) * near(dt, 45); l.bend = -max(0, l.pitch) * .9; l.rest(l.at, x, z); }
        else {
          l.p = min(1, l.p + dt / l.time); const e = soft(0, 1, l.p); l.pitch = mix(l.fromPitch, base, e) + .55 * sin(PI * l.p) * (1 - l.p) - .15 * sin(PI * l.p) * l.p; l.yaw = mix(l.fromYaw, wy, e); l.rest(D, wx, wz, base, wy); l.at.set(mix(l.from.x, D.x, e), mix(l.from.y, D.y, e) + l.rise * sin(PI * l.p), mix(l.from.z, D.z, e)); l.bend = 0; l.at.y = max(l.at.y, l.low(l.pitch));
          if (l.p >= 1) { l.pitch = base; plant(l, wx, wz, yaw); }
        }
      }
      if (boot > 0 && i === booter && state === 'run' && !l.down) { const k = sin(PI * (1 - boot)); l.at.z += 1.5 * k; l.at.y += .9 * k; l.pitch -= (l.pitch + .5) * k; l.bend *= 1 - k; }
      if (l.gap.lengthSq() > 1e-5) { l.gap.multiplyScalar(exp(-dt * 24)); l.at.add(l.gap); l.at.y = max(l.at.y, l.low(l.pitch)); }
      if (dt > 0) { const w = [l.at.x * l.s, l.at.y, l.at.z, l.pitch, l.yaw * l.s, l.bend], h = [old.x * l.s, old.y, old.z, hadPitch, hadYaw * l.s, l.bend]; ['lx', 'ly', 'lz', 'lp', 'lw', 'lt'].forEach((k, j) => { p[k + i] = w[j]; rate[k + i] = (w[j] - h[j]) / dt; }); }
    }

    /* ---------- отклик на рывки ---------- */
    stiff += ((state === 'lie' || state === 'crawl' ? .3 : hauling ? .5 : 1) - stiff) * (first ? 1 : near(dt, 18)); const low = stiff;
    if (dt > 0) {
      sway.v += dvz > 0 ? dvz * .065 : -dvz * .085; roll.v += dvx * .045; swing.v -= dvz * (dvz < 0 ? .045 : .13); nod.v -= dvz * .05; sway.step(dt); roll.step(dt, -clamp(s.turn, -10, 10) * min(speed, 70) * .0007); swing.step(dt); nod.step(dt); dip.step(dt); turnin.step(dt, clamp(s.turn, -9, 9) * .05);
    }
    const lean = sway.x * low, bank = roll.x * low, hang = swing.x * low, drop = clamp(dip.x, -1, .4);

    /* ---------- тело ---------- */
    if (flip >= 0) { flip += dt / .47 * (s.ground ? 3 : 1); if (flip >= 1) flip = -1; } spare *= exp(-dt * 30); const u = flip < 0 ? 0 : flip; spin = flip < 0 ? spare : TAU * mix(u, u * u * (3 - 2 * u), .75);
    const tall = clamp(p.st + drop * .1, .74, 1.16), fat = 1 / sqrt(tall), mid = 4.4; b.root.scale.set(fat, tall, fat); b.root.rotation.set(spin, about, 0); b.root.position.set(0, mid - mid * cos(spin), -mid * sin(spin));
    b.hips.position.set(p.x, max(s.ground ? 1.12 : 0, HOME.hips.y + p.y + drop * .55), p.z); b.hips.rotation.set(p.hp + lean * .16, p.hw, p.hr + bank * .5); b.spine.rotation.set(p.sp + lean * .4, 0, p.sr + bank * .35); b.chest.rotation.set(p.cp + lean * .44, p.cw, p.cr + bank * .3);
    b.neck.rotation.set(p.np + nod.x * .4, p.ew * .4, 0); b.head.rotation.set(p.ep + nod.x * .6 - lean * .35, p.ew * .6 + turnin.x + look.x, p.er - bank * .6); b.head.position.set(HOME.head.x, HOME.head.y + p.ey - drop * .12, HOME.head.z + p.ez);
    { // руки коротки: подаётся к предмету всем телом, а если одна рука не достаёт, доворачивает плечи
      let go0 = 0, turn0 = 0; if (hauling && L && !reared && !s.low) { body(); const [q, w] = hands.map(h => short(h, fat, tall)); go0 = clamp(max(q, w) * .6 + (q + w) * .2, 0, 2.6); turn0 = clamp((q - w) * .3, -.5, .5); }
      const k = near(dt, 13); lunge += (go0 - lunge) * k; twist += (turn0 - twist) * k; const w = 1 - soft(0, .3, back); b.hips.position.x += go.x * lunge * w; b.hips.position.z += go.z * lunge * w; b.chest.rotation.y += twist * w; b.neck.rotation.y -= twist * w * .7;
    }
    const near0 = keep, front = L ? 0 : min(s.wall, s.ahead); keep = 0; if ((L || front < 12) && flip < 0) for (let n = 0; n < 3 && (!n || intrude(front, fat, tall) > .02); n++) keep += lean0(max(0, intrude(front, fat, tall) + .1)); else body(); if (keep < near0) { const k = keep + (near0 - keep) * exp(-dt * 12); lean0(k - keep); keep = k; body(); }
    hipsBack.copy(b.hips.matrix).invert(); chestBack.copy(chest).invert(); q3.setFromRotationMatrix(chest);
    for (const l of feet) { const { x, z } = l.at; l.at.x /= fat; l.at.z /= fat; l.solve(b.hips.matrix, hipsBack, p['kn' + l.i]); l.at.x = x; l.at.z = z; }

    /* ---------- руки ---------- */
    const total = b.hips.rotation.x + b.spine.rotation.x + b.chest.rotation.x;
    for (const h of hands) {
      const i = h.i, d = h.s, l = h.limb, w = clamp(p['hk' + i]), arm = b['arm' + i], fore = b['fore' + i];
      arm.position.set(HOME['arm' + i].x, HOME['arm' + i].y + p['sh' + i], HOME['arm' + i].z + p['sf' + i]); arm.rotation.set(-(p['sw' + i] + hang + total), -d * p['tw' + i], d * (p['out' + i] + abs(hang) * .12 - drop * .25)); fore.rotation.set(BENT - max(.04, p['el' + i] + abs(hang) * .2), 0, 0); h.hand.rotation.set(p['wr' + i] - swing.v * .015, 0, 0); fore.position.copy(l.u); h.hand.position.copy(l.w);
      if (w > .001 && holds(h, s, dt, yaw, fat, tall)) {
        h.glide(dt, regrip);
        if (w < .999) { // между свободным махом и опорой ведём саму кисть, а не углы: рука идёт прямо, а не кругом через затылок
          const e = w * w * (3 - 2 * w), free = m2.compose(arm.position, arm.quaternion, UNIT).premultiply(chest); A.copy(l.u).applyMatrix4(free); B.copy(l.w).applyMatrix4(free.multiply(m1.compose(l.u, fore.quaternion, UNIT))); C.copy(arm.position).applyMatrix4(chest).add(B).multiplyScalar(-.5).add(A).normalize();
          h.at.lerpVectors(B, h.at, e); h.pole.normalize().lerpVectors(C, h.pole, e); h.quat.copy(q2.copy(q3).multiply(arm.quaternion).multiply(fore.quaternion).multiply(h.hand.quaternion).slerp(h.quat, e));
        }
        l.solve(chest, chestBack, h.at, h.pole, 1.14); arm.quaternion.copy(l.first); fore.quaternion.copy(q1.copy(l.first).invert().multiply(l.turn)); h.hand.quaternion.copy(q2.copy(q3).multiply(l.turn).invert().multiply(h.quat)); fore.position.multiplyScalar(l.pull); h.hand.position.multiplyScalar(l.pull);
      } else { h.kept = null; h.fade = 0; if (w <= .001) h.down = false; }
      const f = p['fist' + i]; h.grip.quaternion.setFromAxisAngle(h.palm.side, f * 1.1); h.tips.quaternion.setFromAxisAngle(h.palm.side, f * 1.3);
    }

    /* ---------- лицо, волосы, платок ---------- */
    if (dt > 0) {
      const idleNow = !gait && !loose; wait -= dt; if (idleNow && wait < 0) { wait = 1.2 + 2.6 * jitter(t); gaze = jitter(t + 3) < .35 ? 0 : (jitter(t + 1) - .5) * (state === 'lie' || state === 'squat' ? 1.9 : 1.3); } if (!idleNow) gaze = 0; look.step(dt, gaze * .75);
      blink -= dt; if (blink < 0) { shut = .1; blink = 1.8 + 3 * jitter(t + 5); } shut = max(0, shut - dt);
      const flap = min(1, speed / 60); hairY.v -= clamp(dvy, -200, 200) * .035 + (rate.y - headV.y) * .035; headV.y = rate.y; hairZ.v -= dvz * .06; hairY.step(dt, clamp(-s.vy * .0016, -.2, .4)); hairZ.step(dt, -.22 * flap); belly.v -= (dvy * .02 + dvz * .01); belly.step(dt);
      rag.v += clamp(dvz * .16 + rate.hp * .25, -12, 12); rag.step(dt, clamp(speed * .011 - s.vy * .0055, 0, 1.5) + (flap * .22 + (s.ground ? 0 : .12)) * sin(t * 34) * min(1, speed / 40 + abs(s.vy) / 150) - .25 * p.hp);
    }
    b.hair.position.set(HOME.hair.x, HOME.hair.y + clamp(hairY.x, -.25, .45), HOME.hair.z + clamp(hairZ.x, -.3, .25)); b.rag.rotation.x = clamp(rag.x, -.15, 1.9); b.belly.position.set(HOME.belly.x, HOME.belly.y + clamp(belly.x, -.15, .15), HOME.belly.z);
    const lid = clamp(max(p.lid, shut > 0 ? 1 : 0)), gx = clamp((gaze - look.x) * .9 + turnin.x * .8, -.42, .42); for (const i of [0, 1]) { const q = b['lid' + i].rotation; q.x += (mix(-.06 - p['brow' + i] * .4, 1.15, lid) - q.x) * (first ? 1 : near(dt, 60)); b['eye' + i].rotation.set(-p.gy, gx, 0); b['brow' + i].position.copy(HOME['brow' + i]); b['brow' + i].position.y += p['brow' + i]; }
    b.jaw.rotation.x = p.jaw + (state === 'run' ? .05 * sin(phase * TAU) : 0);
    was.speed = speed; first = false;
  }

  /* ---------- голова и спина не входят в предмет ---------- */
  // Точки головы: нос, лоб, подбородок, уши, щёки, затылок. И лопатки с задом
  const FACE = [V(0, 1.49, 3.55), V(0, 3.2, 2.5), V(0, -.6, 2.2), V(0, 4.6, 1.2), V(-2.35, 1.5, 0), V(2.35, 1.5, 0), V(-1.7, 1.2, 1.7), V(1.7, 1.2, 1.7), V(0, 5.3, 0)], NAPE = [V(0, .9, -2.5), V(0, 2.4, -2.95), V(0, 4.1, -2.6), V(-1.6, 2, -2.3), V(1.6, 2, -2.3)], skull = new T.Matrix4();
  function body() { for (const k of ['hips', 'spine', 'chest', 'neck', 'head']) b[k].updateMatrix(); chest.multiplyMatrices(b.hips.matrix, b.spine.matrix).multiply(b.chest.matrix); skull.copy(chest).multiply(b.neck.matrix).multiply(b.head.matrix); }
  // На сколько самая дальняя точка зашла за поверхность. gap: до стены, если в руках ничего нет
  function intrude(gap, fat, tall) {
    body(); const c = cos(about), n = sin(about); let far = -9; const over = q => { const x = q.x * fat, z = q.z * fat, X = x * c + z * n, Z = z * c - x * n; if (!L) { far = max(far, Z - gap); return; } if (Z < 1.5) return; const y = q.y * tall, f = L.face(X, y); if (f && abs(f.x - X) + abs(f.y - y) < .3) far = max(far, Z - f.z); };
    for (const q of FACE) over(A.copy(q).applyMatrix4(skull)); if (back0()) { for (const q of NAPE) over(A.copy(q).applyMatrix4(skull)); over(A.set(0, .8, -1.5).applyMatrix4(chest)); over(A.set(0, .1, -1.5).applyMatrix4(b.hips.matrix)); over(A.set(0, .5, -1.45).applyMatrix4(b.hips.matrix)); } return far;
  }
  // Отклоняется от предмета на k у головы: половину тазом, половину спиной
  function lean0(k) { k = min(k, 3.5); const g = L ? away.z : 1; if (L) b.hips.position.x -= away.x * k * .5; b.hips.position.z -= g * k * .5; b.hips.rotation.x -= g * k * .5 / 4.6; return k; }

  // Куда ложится ладонь: на высоту груди, на нависающем выше. По шару и бочке руки перебирают: одна держит и едет с поверхностью, другая перехватывает
  function spot(h) {
    const { i, s: d } = h, heavy = soft(.1, .7, use); let y = min(mix(5.3, 4.6, heavy) + tip * 2.6, L.top - 1.1) + (i ? .14 : -.14), off = .3; h.lift = 0;
    if (L.roll > 1) { const f = frac(phase + (i ? 0 : .5)), hold = .6, reach = min(1.2, L.roll * hold / max(H?.f ?? 1, .3) * .5); if (f < hold) y += mix(-reach, reach, f / hold); else { const q = (f - hold) / (1 - hold); y += mix(reach, -reach, soft(0, 1, q)); h.lift = sin(PI * q); off += 1.1 * h.lift; } }
    if (!surf(d * mix(mix(1.8, 2.25, heavy), 1.75, pair), y)) return false; h.at.copy(spotP).addScaledVector(spotN, off); return true;
  }
  // На сколько вперёд надо подвинуть плечо, чтобы рука достала. Та, что перехватывает, подождёт
  function short(h, fat, tall) {
    if (!spot(h)) return 0; const { i } = h, most = (h.limb.a + h.limb.b) * 1.03; A.set(HOME['arm' + i].x, HOME['arm' + i].y + now['sh' + i], HOME['arm' + i].z + now['sf' + i]).applyMatrix4(chest); const x = h.at.x / fat - A.x, y = h.at.y / tall - A.y, z = h.at.z / fat - A.z;
    return clamp(z - sqrt(max(0, most * most - x * x - y * y)), 0, 3) * (1 - h.lift);
  }

  /* ---------- за что держится рука ---------- */
  function holds(h, s, dt, yaw, fat, tall) {
    const { i, kind } = h, d = h.s;
    if (kind === 'shin') { // за голени
      const l = feet[i]; A.setFromMatrixPosition(m1.multiplyMatrices(b.hips.matrix, l.limb.one.matrix.compose(l.limb.one.position, l.limb.one.quaternion, UNIT)).multiply(l.limb.two.matrix.compose(l.limb.two.position, l.limb.two.quaternion, UNIT))); h.at.copy(A).lerp(l.at, .45).add(B.set(d * .35, .35, .75)); h.face(V(-d * .8, -.4, -.3), V(0, -.2, -1)); h.pole.set(d, -.2, -.3); return true;
    }
    if (kind === 'floor') { // на полу
      const f = state === 'crawl' ? frac(phase + (i ? 0 : .5) - .05) : 0, front = 2.75, homeX = d * 2.15, homeZ = 1.6, beat = GAIT.crawl.f;
      if (!h.down && h.p >= 1) { h.p = 0; h.from.copy(h.at.lengthSq() ? h.at : V(homeX, 1.5, homeZ)); }
      if (state === 'crawl') {
        if (f < D0) { if (!h.down) { h.down = true; h.p = 1; h.flat.set(homeX, 0, front - max(s.speed, L ? 6 : 0) * f / beat).applyMatrix4(ded.matrixWorld); } } else { if (h.down) { h.down = false; h.from.copy(inBody(h.flat)).setY(.24); } h.p = (f - D0) / (1 - D0); }
        if (h.down) h.at.copy(inBody(h.flat)).setY(.24); else { const e = soft(0, 1, h.p); h.at.set(mix(h.from.x, homeX, e) + d * .25 * sin(PI * h.p), mix(h.from.y, .24, e) + .95 * sin(PI * h.p), mix(h.from.z, front, e)); }
      } else if (h.down) { const w = inBody(h.flat); if (hypot(w.x - homeX, w.z - homeZ) > 1.1) { h.down = false; h.p = 0; h.from.copy(w).setY(.24); } else h.at.copy(w).setY(.24); }
      if (state !== 'crawl' && !h.down) { h.p = min(1, h.p + dt / .13); const e = soft(0, 1, h.p); h.at.set(mix(h.from.x, homeX, e), mix(h.from.y, .24, e) + .3 * sin(PI * h.p), mix(h.from.z, homeZ, e)); if (h.p >= 1) { h.down = true; h.flat.copy(h.at).setY(0).applyMatrix4(ded.matrixWorld); } }
      const up = h.down ? 0 : sin(PI * h.p); h.face(V(d * .35, -.9 * up, 1), V(0, -1, -.9 * up)); h.pole.set(d * .8, .8, -.45); h.at.x /= fat; h.at.z /= fat; return true;
    }
    if (kind === 'load') { // ладонь на предмете. Ушёл предмет: рука ещё миг там же
      if (!L) { if (!h.held) return false; h.at.copy(inBody(h.flat)); h.at.z = max(h.at.z, 1.4); h.at.x = d * max(d * h.at.x, .5); h.at.x /= fat; h.at.z /= fat; h.at.y /= tall; h.quat.copy(h.last); return true; }
      if (!spot(h)) return false; h.flat.copy(h.at).applyMatrix4(frame); h.held = true; N.copy(spotN).multiplyScalar(-1); const f = V(d * .22, 1, 0); f.addScaledVector(N, -f.dot(N)); h.face(f, N.clone()); h.last ??= new T.Quaternion(); h.last.copy(h.quat);
      h.at.x /= fat; h.at.z /= fat; h.at.y /= tall; h.pole.set(d * mix(1, .25, pair), mix(-.9, mix(-.1, -.9, pair), soft(.1, .7, use)), -.35); return true;
    }
    if (kind === 'knee') { const l = feet[i]; A.setFromMatrixPosition(m1.multiplyMatrices(b.hips.matrix, l.limb.one.matrix.compose(l.limb.one.position, l.limb.one.quaternion, UNIT)).multiply(l.limb.two.matrix.compose(l.limb.two.position, l.limb.two.quaternion, UNIT))); h.at.copy(A).add(B.set(d * .15, .75, .3)); h.face(V(-d * .35, -.8, .6), V(0, -.75, -.75)); h.pole.set(d, .1, -.2); return true; }
    if (kind === 'brow') { // от носа к виску и стряхнул. Лоб не достать: голова велика
      const a = state === 'wipe' ? since : 9, q = soft(.22, .72, a), z = soft(.8, 1.0, a); m1.multiplyMatrices(chest, b.neck.matrix.compose(b.neck.position, b.neck.quaternion, UNIT)).multiply(b.head.matrix.compose(b.head.position, b.head.quaternion, UNIT));
      h.at.set(d * (mix(.95, 2.55, q) + 1.5 * z), mix(.35, 1.75, q) - 1.9 * z, mix(2.95, .35, q) + 1.5 * z).applyMatrix4(m1); h.face(V(-d * mix(.75, .1, q) + d * z, mix(.65, .85, q) - 1.2 * z, mix(0, -.5, q) + .5 * z), V(-d * mix(.25, 1, q), -.1, mix(-1, -.15, q))); h.pole.set(d, .45, -.1); return true;
    }
    if (kind === 'head') { const a = sin(s.t * 27) * min(1, since * 2); m1.multiplyMatrices(chest, b.neck.matrix.compose(b.neck.position, b.neck.quaternion, UNIT)).multiply(b.head.matrix.compose(b.head.position, b.head.quaternion, UNIT)); h.at.set(d * 2.25, 1.35 + .12 * a, -1.0).applyMatrix4(m1); h.face(V(-d * .5, 1, -.15), V(-d, -.4, .3)); h.pole.set(d, .1, .3); return true; }
    // ладонь на пояснице
    h.at.set(d * 1.15, .95, -1.62).applyMatrix4(b.hips.matrix); h.face(V(-d * .75, -.65, -.05), V(-d * .1, .05, 1)); h.pole.set(d, .1, -.7); return true;
  }
  const UNIT = V(1, 1, 1);
  return Object.defineProperty(Object.assign(step, { feet, hands, now }), 'state', { get: () => state });
}
