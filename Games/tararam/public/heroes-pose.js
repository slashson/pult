// Позы Тары и Рама: чистые функции (o, d) → поля куклы. d: { h, t, beat, run, cyc, clock, pal, hash }. Вперёд и вверх плюс, углы: плюс наклон вперёд.
// x u: таз от места покоя, br наклон тела, sq растяжение, rot кувырок целиком; hx hu hr голова, yaw byaw поворот головы и тела (градусы, 42 обычные три четверти)
// ax au ar, bx bu bw: ближняя и дальняя кисть от плеча; fx fu fr, gx gu gr: ближняя и дальняя ступня от земли; e1 e2 ec уши; ta tc coil tl хвост; puff шерсть; lx ly взгляд; bh ba брови
const { sin, cos, abs, max, min, PI, exp } = Math, TAU = PI * 2;
const cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { const t = cl((v - a) / (b - a)); return t * t * (3 - 2 * t); }, out = t => 1 - (1 - cl(t)) ** 3, back = t => { t = cl(t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
export const NUM = ['x', 'u', 'br', 'sq', 'rot', 'hx', 'hu', 'hr', 'yaw', 'byaw', 'ax', 'au', 'ar', 'bx', 'bu', 'bw', 'fx', 'fu', 'fr', 'gx', 'gu', 'gr', 'e1', 'e2', 'ec', 'ta', 'tc', 'coil', 'tl', 'puff', 'lx', 'ly', 'bh', 'ba', 'tk', 'ek'];
const REST = [
  { x: 0, u: 0, br: 0, sq: 0, rot: 0, hx: 0, hu: 0, hr: 0, yaw: 42, byaw: 42, ax: 3, au: -25, ar: 0, bx: 4, bu: -24, bw: 0, fx: -9, fu: 0, fr: 0, gx: 9, gu: 0, gr: 0, e1: .5, e2: -.05, ec: .7, ta: .35, tc: 2.6, coil: 0, tl: 1, puff: 0, lx: .3, ly: 0, bh: 0, ba: 0, tk: 1, ek: 1, ha: 'Flat', hb: 'Flat', mouth: '', eyes: '' },
  { x: 0, u: 0, br: 0, sq: 0, rot: 0, hx: 0, hu: 0, hr: 0, yaw: 42, byaw: 42, ax: 2, au: -22, ar: 0, bx: 4, bu: -21, bw: 0, fx: -15, fu: 0, fr: 0, gx: 13, gu: 0, gr: 0, e1: 0, e2: 0, ec: 0, ta: 0, tc: 0, coil: 0, tl: 1, puff: 0, lx: .3, ly: 0, bh: 0, ba: .25, tk: 1, ek: 1, ha: 'Fist', hb: 'Fist', mouth: '', eyes: '' },
];
export const reset = (o, i) => Object.assign(o, REST[i]);

/* ---------- бег ---------- */
// Ступня: опора едет ровно со скоростью земли, потом захлёст назад и вынос вперёд
function step(o, a, b, c, q, S, D, lift, kick) {
  q = ((q % 1) + 1) % 1; if (q < D) { const k = q / D; o[a] = S - 2 * S * k; o[b] = 0; o[c] = k < .25 ? -.35 * (1 - k * 4) : k > .6 ? .5 * (k - .6) / .4 : 0; return; }
  const k = (q - D) / (1 - D), e = k * k * (3 - 2 * k); o[a] = -S + 2 * S * e - sin(k * PI) * 6 + S * .35 * sin(k * PI) * k; o[b] = sin(min(1, k * 1.08) * PI) ** .8 * lift * (1 - .25 * k); o[c] = mix(.5 + kick * sin(min(1, k * 1.7) * PI), -.45, ss(.45, .95, k));
}
export const CYCLE = [r => mix(116, 192, ss(.2, .9, r)), r => mix(92, 156, ss(.2, .9, r))]; // сколько земли проходит за полный цикл
const wheel = d => ss(.86, .99, d.run) * (d.h.power ? 1 : .9);

const TARA = {
  idle(o, d) {
    const { t, beat, clock } = d, p = beat * PI, dip = (1 + cos(p * 2)) / 2, sway = sin(p);
    o.u = -4.5 * dip; o.x = sway * 3; o.br = sway * .07; o.hx = sway * 1.5; o.hr = -.04 + .09 * dip; o.fr = -.38 * max(0, -cos(p * 2)) * (sway > 0 ? 1 : 0); o.gr = -.38 * max(0, -cos(p * 2)) * (sway > 0 ? 0 : 1);
    o.ax = 6 + 5 * sway; o.au = -20 + 5 * dip; o.bx = 9 + 5 * sway; o.bu = -17 + 5 * dip; o.ar = -.4; o.bw = -.5; o.ta = .5 + sway * .18; o.tc = 2.7 + dip * .5; o.e1 = .42 + .12 * dip; o.e2 = -.12 - .1 * dip; o.ec = .6 + .25 * sway; o.bh = 1.5 * dip;
    look(o, d); const g = goof(d, 5.5, 13, 6.2); if (!g) return;
    if (g.n % 2 === 0) { // сидит на хвосте, как на пружине, болтает ногами
      const k = ss(0, .5, g.t) * (1 - ss(5.7, 6.2, g.t)), b = abs(sin(p)); o.u = mix(o.u, 4 + 17 * b, k); o.br = mix(o.br, -.16, k); o.coil = k * 1; o.ta = mix(o.ta, -1.6, k); o.tc = mix(o.tc, 0, k); o.fx = mix(o.fx, 17 + sin(p * 2) * 5, k); o.gx = mix(o.gx, 25 - sin(p * 2) * 5, k); o.fu = mix(o.fu, 14 + 14 * b + sin(p * 2) * 6, k); o.gu = mix(o.gu, 14 + 14 * b - sin(p * 2) * 6, k); o.fr = o.gr = -.5 * k; o.ax = mix(o.ax, -8, k); o.au = mix(o.au, -20, k); o.eyes = k > .5 && g.t % 3 > 1.6 ? 'Joy' : ''; o.mouth = k > .5 ? 'Grin' : ''; o.yaw = mix(o.yaw, 0, k * ss(1.6, 2, g.t % 3)); o.tk = 3;
    } else { // уши спорят друг с другом, а она на них косится
      const k = ss(0, .4, g.t) * (1 - ss(5.7, 6.2, g.t)), s = sin(p * 2); o.e1 = mix(o.e1, .1 + .9 * max(0, s), k); o.e2 = mix(o.e2, -.1 - .9 * max(0, -s), k); o.ec = mix(o.ec, -1.6 * s, k); o.yaw = mix(o.yaw, 0, k); o.lx = mix(o.lx, s > 0 ? -1 : 1, k); o.ly = mix(o.ly, 1, k); o.bh = mix(o.bh, 3, k); o.ba = -.2 * k; o.mouth = k > .5 ? g.t % 2 > 1 ? 'O' : 'Grit' : ''; o.ax = mix(o.ax, 14, k); o.au = mix(o.au, -9, k); o.bx = mix(o.bx, 15, k); o.bu = mix(o.bu, -9, k); o.ha = o.hb = k > .5 ? 'Palm' : 'Flat';
    }
  },
  run(o, d) {
    const { run: r, cyc: c } = d, w = wheel(d), S = mix(12, 30, ss(.1, .8, r)), D = 2 * S / CYCLE[0](r); step(o, 'fx', 'fu', 'fr', c, S, D, mix(9, 30, r), .9); step(o, 'gx', 'gu', 'gr', c + .5, S, D, mix(9, 30, r), .9); circle(o, c, w, 27, 21);
    const b = cos((c - D / 2) * TAU * 2); o.u = mix(-2, -7, r) - b * mix(2, 5, r); o.br = mix(.06, .42, r); o.sq = -b * .04 * r; o.hx = 5 * r; o.hr = mix(0, -.16, r) + .05 * b; o.byaw = 42; o.yaw = 42 + 8 * r;
    const a = sin((c + .1) * TAU); o.ax = mix(4 + a * 12, -25, w); o.au = mix(-20 + abs(a) * 5, 2 + 4 * sin(c * TAU * 2), w); o.bx = mix(4 - a * 12, -22, w); o.bu = mix(-20 + abs(a) * 5, 9 + 4 * cos(c * TAU * 2), w); o.ar = -.5 - a * .4; o.bw = -.5 + a * .4; // на полной скорости руки остались позади
    o.e1 = mix(.6, 1.5, r); o.e2 = mix(.3, 1.35, r); o.ec = mix(.6, .15, r); o.ta = mix(.5, .16, r) + .1 * b; o.tc = mix(2.4, -.5, r) + sin(c * TAU) * .5 * r; o.tl = 1 + .12 * r; o.mouth = r > .8 ? 'Grin' : ''; o.lx = .8; o.bh = 1 + r; o.ek = mix(1, .7, r); o.tk = mix(1, .6, r);
  },
  skid(o, d) { const j = sin(d.clock * 60) * 1.2; Object.assign(o, { x: 6 + j, u: -11, br: .34, sq: -.05, hr: -.25, fx: -24 + j, fr: -.3, gx: -8 + j, gr: -.25, ax: 30, au: 8 + 7 * sin(d.clock * 34), bx: -29, bu: 10 - 7 * sin(d.clock * 34), ar: -1, bw: 1, ha: 'Palm', hb: 'Palm', e1: -.5, e2: -.7, ec: -.6, ta: .7, tc: 1.8, tl: 1, mouth: 'Grit', eyes: 'Wide', ba: -.3, bh: 3, lx: 1 }); },
  jump(o, d) { // струной вверх, потом коленка и вальсок рук
    const { h, t } = d, k = cl(-h.vy / 1100), a = 1 - k; Object.assign(o, { u: 8, br: .12 * k, sq: .2 * k, hr: -.22 * k, hx: 2, ax: mix(27, 30, k), au: mix(10, 27, k), bx: mix(-27, -29, k), bu: mix(8, 24, k), ar: .4, bw: -.4, ha: 'Palm', hb: 'Palm', fx: mix(-16, -15, k), fu: mix(12, -4, k), fr: mix(.6, 1.15, k), gx: mix(13, -4, k), gu: mix(30, 3, k), gr: mix(-.1, 1., k), e1: 1.2 * k + .5, e2: 1 * k + .1, ec: .5, ta: mix(.1, -1.1, k), tc: mix(1.6, .4, k), tl: 1.08, mouth: 'Open', bh: 3, ly: .7 * k, lx: .6, ek: .6 }); if (t > .22 && k < .5) o.mouth = 'Grin';
  },
  fall(o, d) { const { h, clock } = d, k = cl(h.vy / 1100), f = sin(clock * 26) * k; Object.assign(o, { u: 6, br: -.1, sq: .1 * k, hr: .22, ax: 29, au: 17 + 8 * f, bx: -29, bu: 19 - 8 * f, ar: .5, bw: -.5, ha: 'Palm', hb: 'Palm', fx: -13 - 4 * f, fu: 8 + 5 * f, fr: .45, gx: 13 + 4 * f, gu: 15 - 5 * f, gr: -.35, e1: -.05, e2: -.35, ec: .1, ta: 1.25, tc: 1.3, tl: 1, mouth: k > .75 ? 'O' : '', eyes: k > .75 ? 'Wide' : '', ly: -.9, lx: .5, bh: 2 + 2 * k, ba: -.15 * k, ek: .5 }); },
  glide(o, d) { // хвост винтом над головой, сама болтается под ним
    const { h, clock } = d, s = sin(clock * 5.2), lean = cl(h.vx / 700, -1, 1) * h.face; Object.assign(o, { u: 4 + s * 2, br: .22 * lean + .05 * s, hr: -.1, ax: 9 + 3 * s, au: -19, bx: -11 + 3 * s, bu: -17, ar: .3, bw: -.3, ha: 'Palm', hb: 'Palm', fx: -8 - 7 * s, fu: 4 + 4 * s, fr: .55, gx: 7 + 7 * s, gu: 6 - 4 * s, gr: .25, e1: 1.05 + .1 * s, e2: .85 - .1 * s, ec: 1, ta: 1.75, tc: -.3, tl: 1.05, mouth: 'Grin', eyes: (clock % 2.6) < .9 ? 'Joy' : '', bh: 2, lx: .5, ly: .3, tk: 3 });
  },
  bac(o, d) { // подпрыгнула, развернулась и хлестнула хвостом вперёд
    const k = ss(0, .08, d.t); Object.assign(o, { u: 4 + 9 * sin(k * PI), x: 8 * k, br: mix(-.3, .5, k), sq: mix(.16, -.08, k), hr: mix(.12, -.36, k), yaw: 42, byaw: 42, ax: mix(8, -30, k), au: mix(20, 13, k), bx: mix(20, -27, k), bu: mix(16, 2, k), ar: -.5, bw: -.5, ha: 'Fist', hb: 'Fist', fx: -27, fu: 9, fr: .9, gx: 19, gu: 3, gr: -.2, e1: 1.35, e2: 1.1, ec: .3, ta: PI, tc: 0, tl: 1.02, mouth: 'Open', ba: .5, lx: 1, tk: 9 });
  },
  plukh(o, d) { // хвост под себя пружиной, верхом на нём
    const { t } = d, k = ss(0, .09, t); Object.assign(o, t < .1 ? { u: 16 + 8 * k, br: .2, sq: -.1, rot: -.35 * k, ax: 24, au: 20, bx: -26, bu: 20, fx: 6, fu: 34, gx: 16, gu: 38, fr: .3, gr: .3, ta: -1.57, tc: 0, coil: 1, mouth: 'Grit', eyes: 'Half', ba: .6, e1: .4, e2: 0, tk: 6 } : { u: 26, br: 0, sq: .14, ax: 27, au: 27, bx: -28, bu: 27, ar: .3, bw: -.3, ha: 'Palm', hb: 'Palm', fx: 17, fu: 38, fr: -.7, gx: 25, gu: 42, gr: -.8, e1: .12, e2: -.12, ec: 0, ta: -1.57, tc: 0, coil: 1, mouth: 'Open', eyes: '', ba: .4, ly: -1, tk: 9 }); },
  splat(o, d) { const k = exp(-d.t * 16); Object.assign(o, { u: 12 - 32 * k, sq: -.2 * k, br: 0, hr: .12, ax: 29, au: 2, bx: -29, bu: 2, ar: 1.2, bw: -1.2, ha: 'Palm', hb: 'Palm', fx: -25, gx: 27, fu: 14 * (1 - k), gu: 16 * (1 - k), fr: .3, gr: -.5, e1: -.6 * k, e2: -.8 * k, ec: -.4, ta: -1.57, tc: 0, coil: 1, mouth: 'Grit', eyes: 'Ouch', tk: 7 }); },
  land(o, d) { const k = exp(-d.t * 14); Object.assign(o, { u: -13 * k, br: .12 * k, hr: .15 * k, ax: 25, au: -3, bx: -24, bu: -2, ar: .7, bw: -.6, ha: 'Palm', hb: 'Palm', fx: -13, gx: 13, e1: .3, e2: -.3, ta: .4 + .5 * k, tc: 2.2, bh: 2 }); },
  grind(o, d) { // едет боком, как на доске, хвост держит равновесие
    const s = sin(d.clock * 7), q = sin(d.clock * 23) * .8; Object.assign(o, { u: -14 + q, br: .1 + .06 * s, hr: -.12, byaw: 20, yaw: 46, ax: -18, au: 9 + 6 * s, bx: 21, bu: 10 - 6 * s, ar: -.9, bw: .9, ha: 'Palm', hb: 'Palm', fx: -19, gx: 17, fr: 0, gr: -.12, e1: 1.35, e2: 1.15, ec: .3, ta: .75 + .2 * s, tc: .9, tl: 1.05, mouth: d.t % 2.4 < 1.5 ? 'Open' : 'Grin', bh: 2.5, lx: .8, ek: .7 });
  },
  wall(o, d) { const j = sin(d.clock * 50) * .7; Object.assign(o, { x: -9, u: -6 + j, br: -.12, hr: .16, yaw: 42, byaw: 30, ax: -21, au: 24, ar: 0, bx: 20, bu: -4, bw: -.6, ha: 'Palm', hb: 'Flat', fx: -25, fu: 14 + j, fr: -1.35, gx: -24, gu: 34, gr: -1.45, e1: -.1, e2: -.4, ec: .2, ta: 1.3, tc: 1.4, tl: .9, mouth: 'Grit', ly: -.7, lx: .9, bh: 2, ba: -.2 }); },
  shove(o, d) { Object.assign(o, { u: 8, br: -.75, hr: .55, ax: 31, au: 13, bx: 27, bu: -3, ar: -.4, bw: -.4, ha: 'Palm', hb: 'Palm', fx: 24, fu: 20, fr: -.9, gx: 30, gu: 32, gr: -.9, e1: -.9, e2: -1.2, ec: -.6, ta: -.6, tc: 1.2, tl: 1, mouth: 'O', eyes: 'Wide', bh: 4, ba: -.4 }); },
  hurt(o, d) { const { t, clock } = d, f = sin(clock * 40); Object.assign(o, { u: 14, br: -.3, rot: -t * 11, hr: -.3, ax: 30, au: 14 + 7 * f, bx: -30, bu: 12 - 7 * f, ha: 'Palm', hb: 'Palm', fx: -18, fu: 16 + 5 * f, fr: .7, gx: 20, gu: 18 - 5 * f, gr: -.7, e1: -.6 + .5 * f, e2: .6 + .5 * f, ec: .8 * f, ta: .4, tc: 3, tl: .9, mouth: 'Open', eyes: 'Ouch', ba: -.5 }); },
  bubble(o, d) { // то гребёт, то лицом к стеклу
    const { t, clock } = d, glass = ss(2.2, 2.45, t % 5) * (1 - ss(4.4, 4.7, t % 5)), s = sin(clock * 6), q = 1 - glass; Object.assign(o, { u: 8, rot: .3 * sin(clock * 1.3) * q, br: mix(.15 * s, 0, glass), hr: 0, yaw: mix(42, 0, glass), byaw: mix(42, 0, glass), ax: mix(27 + 6 * s, 31, glass), au: mix(6 + 10 * cos(clock * 6), 19, glass), bx: mix(-20 - 6 * s, -31, glass), bu: mix(-2 - 10 * cos(clock * 6), 19, glass), ha: 'Palm', hb: 'Palm', fx: -12 + 6 * s, fu: 12 + 4 * s, fr: .4, gx: 12 - 6 * s, gu: 14 - 4 * s, gr: -.2, e1: 1.7, e2: mix(1.2, -1.7, glass), ec: mix(1, .8, glass), ta: -.9, tc: 4.6, tl: .62, mouth: glass > .5 ? 'O' : t < 1 ? 'O' : 'Grit', eyes: glass > .5 ? 'Wide' : '', bh: 3, ba: -.35, lx: glass > .5 ? 0 : .5 * s });
  },
  pop(o, d) { const k = back(d.t / .16); Object.assign(o, { u: 14, sq: .1 * (1 - cl(d.t * 5)), yaw: 0, byaw: 0, ax: -32 * k, au: 21 * k, bx: 32 * k, bu: 21 * k, ar: -.4, bw: .4, ha: 'Palm', hb: 'Palm', fx: -25 * k, fu: 11, fr: .5, gx: 25 * k, gu: 11, gr: -.5, e1: -.55, e2: .55, ec: 0, ta: 1.2, tc: 1.6, mouth: 'Open', eyes: 'Joy', bh: 3 }); },
  five(o, d) { const k = out((d.t - .05) / .09); Object.assign(o, { u: 3, br: mix(-.25, .04, k), hr: -.1, ax: mix(-20, 34, k), au: mix(18, 14, k), bx: -24, bu: 4, ar: 0, ha: 'Palm', hb: 'Fist', fx: -20, gx: 15, fr: .3 * k, e1: mix(.2, .95, k), e2: mix(0, .5, k), ec: .5, ta: 1.1, tc: 1.8, mouth: 'Open', eyes: k > .6 ? 'Joy' : '', bh: 3 }); },
  win(o, d) {
    const { h, beat, t } = d, p = beat * PI, s = sin(p), up = abs(cos(p)), side = floor2(beat) ? 1 : -1; if (!h.ground) { TARA.pop(o, { ...d, t: 1 }); o.rot = 0; o.yaw = side * 20; o.fx = -12; o.gx = 18; o.gu = 26; return; }
    Object.assign(o, { x: s * 7, u: -7 * up, br: s * .22, hr: -.08 + .1 * up, hx: s * 3, yaw: 16 + s * 27, byaw: 8 + s * 20, bx: 30 + 4 * s, bu: mix(-2, 30, (s + 1) / 2), ax: -30 + 4 * s, au: mix(30, -2, (s + 1) / 2), ar: -.5, bw: .5, ha: 'Palm', hb: 'Palm', fx: -14, gx: 14, fu: 9 * max(0, s) * up, gu: 9 * max(0, -s) * up, e1: .3 + .5 * s, e2: -.3 + .5 * s, ec: .5 * s, ta: .9 + .5 * s, tc: 2.3, tl: 1, mouth: 'Open', eyes: up > .5 ? 'Joy' : '', bh: 3, lx: 0 });
  },
};

const RAM = {
  idle(o, d) {
    const { beat, clock } = d, p = beat * PI, dip = (1 + cos(p * 2)) / 2, sway = sin(p), st = max(0, cos(p)); // притопывает одной ногой и кивает
    o.u = -3.5 * dip; o.sq = -.03 * dip; o.br = .03 + sway * .035; o.hr = .13 * dip - .03; o.hu = -2 * dip; o.gr = -.5 * (1 - ss(0, .5, abs(((beat % 1) + 1) % 1 - .5) * 2 < .5 ? 0 : 1)) * 0 - .42 * (1 - dip); o.ax = 6 + 3 * sway; o.au = -15 + 3 * dip; o.bx = 12 + 3 * sway; o.bu = -12 + 3 * dip; o.ar = -.7; o.bw = -.8; o.puff = .05 * dip; o.bh = -dip;
    look(o, d); const g = goof(d, 6.5, 14.5, 6.5); if (!g) return;
    if (g.n % 2 === 0) { // плюхнулся и клюёт носом, потом спохватился
      const k = ss(0, .22, g.t) * (1 - ss(5.9, 6.1, g.t)), nod = max(0, sin(g.t * 1.6)); o.u = mix(o.u, -13, k); o.br = mix(o.br, -.12, k); o.fx = mix(o.fx, 10, k); o.gx = mix(o.gx, 27, k); o.fu = o.gu = 3 * k; o.fr = o.gr = -.9 * k; o.ax = mix(o.ax, 6, k); o.au = mix(o.au, -18, k); o.hr = mix(o.hr, .08 + .34 * nod, k); o.hu = mix(o.hu, -3 - 4 * nod, k); o.eyes = k > .5 ? g.t > 5.2 ? 'Wide' : g.t < 1 ? 'Half' : 'Shut' : ''; o.mouth = k > .5 ? g.t > 5.2 ? 'O' : nod > .5 ? '' : 'O' : ''; o.bh = g.t > 5.2 ? 4 : -1; if (g.t > 5.2) { o.hr = -.2; o.hu = 3; } o.puff = .1 * nod; o.ba = mix(o.ba, 0, k);
    } else { // дует в собственный рог: раздулся, выдохнул
      const k = ss(0, .3, g.t) * (1 - ss(6, 6.5, g.t)), b = (beat / 2 % 1 + 1) % 1, blow = ss(.5, .56, b) * (1 - ss(.9, 1, b)), full = ss(0, .45, b) * (1 - ss(.5, .7, b)); o.hr = mix(o.hr, -.3 + .22 * full, k); o.puff = k * (.42 * full); o.mouth = k > .5 ? blow > .4 ? 'O' : 'Puff' : ''; o.eyes = k > .5 ? blow > .4 ? 'Ouch' : 'Wide' : ''; o.ax = mix(o.ax, 4, k); o.au = mix(o.au, 15, k); o.bx = mix(o.bx, 20, k); o.bu = mix(o.bu, 13, k); o.ha = 'Flat'; o.sq = mix(o.sq, .1 * blow - .04 * full, k); o.bh = 3 * k; o.ba = 0;
    }
  },
  run(o, d) { // паровоз: лоб вперёд, кулаки поршнями
    const { run: r, cyc: c } = d, w = wheel(d), S = mix(10, 23, ss(.1, .8, r)), D = 2 * S / CYCLE[1](r); step(o, 'fx', 'fu', 'fr', c, S, D, mix(7, 19, r), .7); step(o, 'gx', 'gu', 'gr', c + .5, S, D, mix(7, 19, r), .7); circle(o, c, w, 21, 15);
    const b = cos((c - D / 2) * TAU * 2), a = sin((c + .1) * TAU); o.u = mix(0, 3, r) - b * mix(2, 5, r); o.br = mix(.05, .26, r); o.sq = -b * .06 * r; o.hx = 7 * r; o.hu = -5 * r - b * 1.5; o.hr = mix(.02, .2, r) + .05 * b; o.yaw = 42 + 10 * r; o.ax = 6 + a * mix(10, 23, r); o.au = -14 + abs(a) * 9 * r; o.bx = 8 - a * mix(10, 23, r); o.bu = -12 + abs(a) * 9 * r; o.ar = -1.1 - .3 * a; o.bw = -1.1 + .3 * a; o.puff = .04 * b * r; o.mouth = r > .8 ? 'Grit' : ''; o.ba = .25 + .3 * r; o.lx = .9;
  },
  skid(o, d) { const j = sin(d.clock * 60) * 1.4; Object.assign(o, { x: 4 + j, u: -7, br: .2, sq: -.1, hr: -.1, fx: -25 + j, fr: -.35, gx: -3 + j, gr: -.3, ax: 34, au: 9 + 9 * sin(d.clock * 40), bx: -29, bu: 9 - 9 * sin(d.clock * 40), ar: -1, bw: 1, ha: 'Palm', hb: 'Palm', mouth: 'Grit', eyes: 'Wide', ba: -.1, bh: 4, lx: 1, puff: .1 }); },
  jump(o, d) { // пушечное ядро с кулаком вверх
    const { h, t } = d, k = cl(-h.vy / 1100); Object.assign(o, { u: 4, br: mix(-.04, .1, k), sq: .16 * k, hr: -.18 * k, hu: 2, ax: mix(33, 24, k), au: mix(8, 37, k), ar: .2, bx: mix(-29, -20, k), bu: mix(8, -14, k), bw: -.4, ha: 'Fist', hb: 'Fist', fx: mix(-16, -14, k), fu: mix(9, -2, k), fr: mix(.4, 1, k), gx: mix(17, 5, k), gu: mix(15, 8, k), gr: mix(-.3, .5, k), mouth: t < .2 || k > .5 ? 'Open' : 'Grin', bh: 2, ba: .1, ly: .7 * k, lx: .7, puff: .12 * (1 - k) });
  },
  fall(o, d) { const { h, clock } = d, k = cl(h.vy / 1100), f = sin(clock * 34) * k; Object.assign(o, { u: 5, br: -.08, sq: .06 * k, hr: .16, ax: 34, au: 12 + 12 * f, bx: -32, bu: 12 + 12 * f, ar: .6, bw: -.6, ha: 'Palm', hb: 'Palm', fx: -18, fu: 7 + 4 * f, fr: .5, gx: 19, gu: 9 - 4 * f, gr: -.5, mouth: k > .7 ? 'Open' : 'O', eyes: k > .6 ? 'Wide' : '', ly: -.9, lx: .5, bh: 3 + k, ba: -.2, puff: .12 + .1 * k }); },
  glide(o, d) { // надулся шаром: ручки и ножки торчат, щёки лопаются
    const { h, clock } = d, s = sin(clock * 4.4), lean = cl(h.vx / 700, -1, 1) * h.face, p = back(d.t / .22), q = sin(clock * 15); Object.assign(o, { u: 14 + s * 3, br: .16 * lean + .07 * s, hx: 5, hu: 8, hr: -.06 + .05 * s, yaw: 30, ax: -26, au: 3 - 9 * q, bx: 30, bu: 1 + 9 * q, ar: -.5, bw: .5, ha: 'Palm', hb: 'Palm', fx: -21, fu: 7 + 5 * q, fr: .6, gx: 21, gu: 8 - 5 * q, gr: -.4, puff: .62 * p + .04 * s, mouth: 'Puff', eyes: (clock % 3) < .7 ? 'Ouch' : 'Wide', bh: 4, ba: -.15, ly: -.6, lx: .3 });
  },
  bac(o, d) { // весь стал лбом
    const k = out(d.t / .05); Object.assign(o, { x: 12 * k, u: 4, br: mix(-.2, .5, k), sq: -.17 * k, hx: 12 * k, hu: -4 * k, hr: mix(-.3, .34, k), yaw: 50, ax: -38, au: 4, bx: -34, bu: 16, ar: 0, bw: 0, ha: 'Fist', hb: 'Fist', fx: -44, fu: 17, fr: 1.35, gx: -40, gu: 29, gr: 1.3, puff: -.04, mouth: 'Grit', eyes: k > .5 ? 'Half' : '', ba: .7, bh: -2, lx: 1 });
  },
  plukh(o, d) { // замер, оглянулся на зрителя, и пузом вниз
    const { t } = d, k = ss(0, .08, t); Object.assign(o, t < .1 ? { u: 14 + 6 * k, br: .15, sq: -.12, yaw: 0, byaw: 0, ax: 32, au: 18, bx: -32, bu: 18, fx: -14, fu: 26, gx: 14, gu: 26, mouth: 'Puff', eyes: 'Wide', bh: 4, puff: .3 * k } : { u: 14, br: 0, sq: .1, hu: 3, hr: .18, ax: 35, au: 27, bx: -35, bu: 27, ar: .4, bw: -.4, ha: 'Palm', hb: 'Palm', fx: -23, fu: 34, fr: .9, gx: 25, gu: 34, gr: -.9, puff: .2, mouth: 'Open', eyes: '', ba: .5, ly: -1 }); },
  splat(o, d) { const k = exp(-d.t * 13); Object.assign(o, { u: -15 * k, sq: -.44 * k, hr: .1, hu: -4 * k, ax: 33, au: -5, bx: -33, bu: -5, ar: 1.4, bw: -1.4, ha: 'Palm', hb: 'Palm', fx: -30, gx: 30, fr: .1, gr: -.1, puff: .3 * k, mouth: 'Grit', eyes: 'Ouch', ba: .3 }); },
  land(o, d) { const k = exp(-d.t * 13); Object.assign(o, { u: -8 * k, sq: -.12 * k, br: .06 * k, hr: .16 * k, ax: 32, au: -4, bx: -29, bu: -4, ar: .9, bw: -.9, fx: -19, gx: 18, puff: .14 * k, mouth: 'Grin' }); },
  grind(o, d) { // едет и машет руками: сейчас упаду
    const s = sin(d.clock * 9), q = sin(d.clock * 23); Object.assign(o, { u: -6 + q, br: -.1 + .13 * s, hr: .05 - .1 * s, byaw: 20, yaw: 40, ax: -30 + 9 * cos(d.clock * 13), au: 8 + 24 * sin(d.clock * 13), bx: 32 + 9 * cos(d.clock * 13 + .6), bu: 8 - 24 * sin(d.clock * 13 + .6), ha: 'Palm', hb: 'Palm', fx: -20, gx: 21, gr: -.15 - .15 * s, mouth: d.t % 2.6 < 1.7 ? 'Open' : 'Grit', eyes: 'Wide', bh: 4, ba: -.15, puff: .06, lx: .7, ly: -.3 });
  },
  wall(o, d) { const j = sin(d.clock * 50) * .9; Object.assign(o, { x: 3, u: 2 + j, br: -.06, hr: .1, ax: -25, au: 22, bx: 28, bu: 0, ar: 0, bw: -.7, ha: 'Palm', hb: 'Fist', fx: -17, fu: 8 + j, fr: -1.3, gx: 6, gu: 5, gr: .3, puff: .06, mouth: 'Grit', ly: -.8, lx: .8, ba: .1, bh: 1 }); },
  shove(o, d) { Object.assign(o, { u: 7, br: -.6, hr: .5, ax: 38, au: 14, bx: 33, bu: -6, ha: 'Palm', hb: 'Palm', fx: 24, fu: 17, fr: -.9, gx: 33, gu: 26, gr: -.9, mouth: 'O', eyes: 'Wide', bh: 5, ba: -.3, puff: .15 }); },
  hurt(o, d) { const { t, clock } = d, f = sin(clock * 40); Object.assign(o, { u: 10, br: -.2, rot: -t * 11, ax: 34, au: 14 + 7 * f, bx: -34, bu: 14 - 7 * f, ha: 'Palm', hb: 'Palm', fx: -23, fu: 15 + 5 * f, fr: .7, gx: 25, gu: 16 - 5 * f, gr: -.7, puff: .22, mouth: 'Open', eyes: 'Ouch', ba: -.4, bh: 2 }); },
  bubble(o, d) { const { t, clock } = d, glass = ss(2.8, 3.05, t % 5.6) * (1 - ss(5, 5.3, t % 5.6)), s = sin(clock * 5), q = 1 - glass; Object.assign(o, { u: 4, rot: .34 * sin(clock * 1.1 + 1) * q, yaw: mix(42, 0, glass), byaw: mix(42, 0, glass), hu: 4 * glass, ax: mix(32 + 5 * s, 34, glass), au: mix(4 + 12 * cos(clock * 5), 20, glass), bx: mix(-26 - 5 * s, -34, glass), bu: mix(-2 - 10 * cos(clock * 5), 20, glass), ha: glass > .5 ? 'Palm' : 'Fist', hb: glass > .5 ? 'Palm' : 'Fist', fx: -17 + 5 * s, fu: 7, fr: .4, gx: 17 - 5 * s, gu: 8, gr: -.3, puff: .05, mouth: glass > .5 ? 'Puff' : t < 1 ? 'O' : 'Grit', eyes: glass > .5 ? 'Half' : '', ba: glass > .5 ? 0 : .5, bh: 1, lx: 0 }); },
  pop(o, d) { const k = back(d.t / .16); Object.assign(o, { u: 11, yaw: 0, byaw: 0, sq: .1 * (1 - cl(d.t * 5)), ax: -36 * k, au: 24 * k, bx: 36 * k, bu: 24 * k, ar: -.4, bw: .4, ha: 'Fist', hb: 'Fist', fx: -25 * k, fu: 11, fr: .5, gx: 25 * k, gu: 11, gr: -.5, puff: .25 * (1 - cl(d.t * 3)), mouth: 'Open', eyes: 'Joy', bh: 3, ba: 0 }); },
  five(o, d) { const k = out((d.t - .05) / .09); Object.assign(o, { u: 1, br: mix(-.2, 0, k), hr: -.1, ax: mix(-22, 36, k), au: mix(20, 16, k), bx: -27, bu: 0, ha: 'Palm', hb: 'Fist', fx: -23, gx: 18, fr: .25 * k, puff: .1 * k, mouth: 'Open', eyes: k > .6 ? 'Joy' : '', bh: 3, ba: 0 }); },
  win(o, d) { // кулаки в потолок и машет рогами
    const { h, beat } = d, p = beat * PI, s = sin(p), up = abs(cos(p)), n = floor2(beat / 4); if (!h.ground) { RAM.pop(o, { ...d, t: 1 }); return; }
    Object.assign(o, { x: s * 4, u: -5 * up, sq: -.07 * up, br: s * .12, hr: n ? -.25 + .55 * up : .05, hu: n ? -3 * up : 0, yaw: n ? 42 : 14 + s * 27, byaw: 6 + s * 14, bx: 34, bu: n ? 26 - 12 * up : mix(0, 34, (s + 1) / 2), ax: -34, au: n ? 26 - 12 * up : mix(34, 0, (s + 1) / 2), ar: -.3, bw: .3, ha: 'Fist', hb: 'Fist', fx: -19, gx: 19, fu: 8 * max(0, s) * up, gu: 8 * max(0, -s) * up, puff: .08 * up, mouth: 'Open', eyes: up > .6 ? 'Joy' : '', bh: 2, ba: 0, lx: 0 });
  },
};
// В этих позах кисти меняются местами: ближняя назад, дальняя вперёд, иначе ладонь закрывает лицо
const crossed = f => (o, d) => { f(o, d); [o.ax, o.bx] = [o.bx, o.ax]; [o.au, o.bu] = [o.bu, o.au]; [o.ar, o.bw] = [o.bw, o.ar]; [o.ha, o.hb] = [o.hb, o.ha]; };
for (const set of [TARA, RAM]) for (const p of ['skid', 'jump', 'fall', 'plukh', 'splat', 'land', 'hurt', 'shove', 'bubble']) set[p] = crossed(set[p]);
export const POSES = [TARA, RAM];
// Насколько быстро перетекает в позу, секунд
export const EASE = { idle: .16, run: .1, skid: .06, jump: .05, fall: .16, glide: .12, bac: .03, plukh: .05, splat: .03, land: .05, ball: .04, shot: .02, grind: .1, wall: .08, hurt: .05, bubble: .18, pop: .05, shove: .04, five: .05, win: .16 };

/* ---------- помощники ---------- */
const floor2 = b => ((Math.floor(b) % 2) + 2) % 2;
// Ноги колесом: чем быстрее, тем ближе путь ступни к кругу
function circle(o, c, w, rx, ry) { if (w <= 0) return; for (const [a, b, r, q] of [['fx', 'fu', 'fr', c], ['gx', 'gu', 'gr', c + .5]]) { const f = (q - .1) * TAU; o[a] = mix(o[a], cos(f) * rx, w); o[b] = mix(o[b], max(0, ry - sin(f) * ry), w); o[r] = mix(o[r], (((q - .1) % 1 + 1) % 1) * TAU > PI ? .9 - .9 * cos(f) * -1 * .6 : .1, w); } }
// Оглядывается, переглядывается с другом: окна по общим часам, поэтому оба смотрят разом
function look(o, d) {
  const { clock, hash, pal, h } = d, W = 2.6, n = Math.floor(clock / W), k = ss(0, .22, clock % W) * (1 - ss(W - .3, W, clock % W)), r = hash(n); if (r < .3) return;
  if (r < .62 && pal && abs(pal.x - h.x) < 700 && pal.pose !== 'pipe') { const to = Math.sign(pal.x - h.x) * h.face; o.yaw = mix(o.yaw, to > 0 ? 50 : -46, k); o.lx = mix(o.lx, to, k); o.ly = mix(o.ly, cl((h.y - pal.y) / 200, -1, 1), k); o.bh += 2 * k; o.mouth = k > .5 ? 'Grin' : o.mouth; if (hash(n + 7) < .4 && k > .5) o.eyes = 'Joy'; return; }
  const yaw = [0, -40, 62, 10][Math.floor(hash(n + 3) * 4)]; o.yaw = mix(o.yaw, yaw, k); o.lx = mix(o.lx, yaw < 0 ? -1 : yaw > 30 ? 1 : 0, k); o.ly = mix(o.ly, hash(n + 5) * 1.4 - .6, k); o.bh += k;
}
// Долго стоит: дурачится. from: через сколько секунд первый раз, every: как часто, long: сколько длится
function goof({ t }, from, every, long) { if (t < from) return null; const n = Math.floor((t - from) / every), q = (t - from) - n * every; return q < long ? { n, t: q } : null; }
