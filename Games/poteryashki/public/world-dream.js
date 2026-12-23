// «Ночник»: ночью проектор пустил по детской звёзды, и стены растаяли. Северное сияние, книжные горы,
// холмы из одеял, на них спят плюшевые великаны, сверху мобиль, внизу черепаха-ночник
import { alpha, ball, clamp, dice, glow, hash, lin, line, mix, painter, TAU } from './world-kit.js';
import { bake, constellation, drawFalling, drawSky, drawStars, fallingStar, halo, moon, planet, PLANETS, star } from './world-dream-sky.js';
import { beams, bear, bookPeak, bookPile, bunny, cloudOf, crib, plane, putCloud, toy, TOYS, turtle, whaleBody, whaleTail, zed } from './world-dream-toys.js';
export { look } from './world-dream-ground.js';

const P = { peaks: .07, bank: .13, hills: .21, toys: .34, crib: .54 }, SKY = .1;
const mod = (v, n) => (v % n + n) % n;
let latest = null; // чтобы lights() без сцены знала, где лампы
export const lights = (cam, t, options) => latest?.lights(cam, t, options) ?? [];

export function createScene({ seed, width, lift, calm }) {
  const len = p => width * p + 2800, up = p => lift * p, morning = d => d ** 3;
  const tone = (a, k, haze = '#4a3cb4', pink = .75) => painter(mix('#cfd0ff', '#ffe2ee', morning(a.dawn) * .8), mix(haze, '#e58fc4', morning(a.dawn) * pink), k);
  const spread = (n, first, step, l, make) => { const r = dice(seed, n), out = []; for (let x = first + r(-90, 90), i = 0; x < l; x += step * r(.88, 1.12), i++) out.push(make(x, i, r)); return out; };
  const hill = x => 838 + 40 * Math.sin(x * .0021 + seed % 7) + 22 * Math.sin(x * .0055 + seed % 5), dense = 1 + Math.min(1.2, lift / 900);

  const bodies = spread(1, 420, 940, len(SKY), (x, i, r) => ({ x, kind: ['moon', 'socks', 'saturn', 'ocean', 'socks', 'plum'][i % 6], y: [210, 250, 250, 200, 200, 280][i % 6] + r(-40, 40) - (i % 3 === 2 ? up(SKY) : 0), i }));
  const peaks = spread(2, 60, 330, len(P.peaks), (x, i, r) => ({ x, w: r(360, 560), h: r(230, 430), n: i, seed: r() * 1e6 | 0 }));
  const giants = spread(3, 520, 1500, len(P.hills), (x, i) => ({ x, kind: (i + (seed & 1)) % 2 ? 'bunny' : 'bear', i })), whales = spread(4, 1270, 2700, len(P.hills), (x, i, r) => ({ x, y: 300 + r(-50, 40) - (i % 2 ? up(P.hills) * .8 : 0), s: r(.62, .78), i }));
  const lamps = spread(5, 1620, 2050, len(P.toys), (x, i, r) => ({ x, n: 4 + (r() * 2 | 0), i, seed: r() * 1e6 | 0 })), mobiles = spread(6, 600, 2050, len(P.toys), (x, i, r) => ({ x, y: 70 + r(-20, 40) - (i % 2 ? up(P.toys) * .75 : 0), i, list: [0, 1, 2, 3, 4, 5].map(k => ({ name: TOYS[(k + i * 2) % 6], a: k / 6 * TAU, L: [150, 235, 120, 265, 180, 215][(k + i) % 6] })) }));
  const cribs = spread(7, 1250, 2700, len(P.crib), (x, i, r) => ({ x, w: r(680, 820), seed: i }));
  const strings = spread(8, 40, 400 / dense, len(P.crib), (x, i, r) => ({ x, y: 40 + r() ** 1.4 * 330 - r() * up(P.crib), s: r(.6, .95), c: i % 3, i })).filter(o => cribs.every(q => Math.abs(q.x - o.x) > q.w * .56 || o.y < 210));
  const drift = (n, tone, lo, hi, s0, s1, speed) => Array.from({ length: Math.round(n * dense) }, (_, i) => ({ k: hash(i, seed, n), y: lo + hash(i, seed, n + 1) * (hi - lo), s: s0 + hash(i, seed, n + 2) * (s1 - s0), v: speed * (.6 + hash(i, seed, n + 3) * .8), n: i, tone, flip: i % 2 ? 1 : -1 }));
  const high = drift(4, 'sky', 330 - up(P.bank), 640, .5, .95, 6);
  const floating = (ctx, v, list, a) => { const W = v.w + 1100; for (const o of list) { const x = v.x0 - 550 + mod(o.k * W + v.t * o.v * (calm ? .4 : 1) - v.x0, W), c = cloudOf(o.tone, o.n); ctx.globalAlpha = a; ctx.save(); ctx.translate(x, o.y + Math.sin(v.t * .3 + o.n * 2) * 7); ctx.scale(o.s * o.flip, o.s); ctx.drawImage(c.img, -c.w / 2, -c.top, c.w, c.h * 2); ctx.restore(); } ctx.globalAlpha = 1; };
  const shown = (v, x, m) => x > v.x0 - m && x < v.x1 + m;

  const BODY = { moon: [560, g => moon(g, 104)], saturn: [620, g => planet(g, 92, PLANETS.saturn, 3)], ocean: [400, g => planet(g, 74, PLANETS.ocean, 5)], plum: [440, g => planet(g, 88, PLANETS.plum, 7)] };
  const breath = (t, i) => 1 + (calm ? .006 : .013) * Math.sin(t * 1.15 + i * 1.7);

  const hoop = side => bake(`hoop${side}`, 470, 110, g => { for (const [c, w] of side ? [['#8468d8', 15], ['#c9b8ff', 5]] : [['#6a50b8', 13], ['#9a86ea', 5]]) { g.beginPath(); g.ellipse(0, 0, 215, 38, 0, side ? 0 : Math.PI, side ? Math.PI : TAU); g.strokeStyle = c; g.lineWidth = w; g.stroke(); } }, 1.4);
  const cord = (ctx, x, y, u, w) => { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(w - y, u - x)); ctx.fillRect(0, -1.4, Math.hypot(u - x, w - y), 2.8); ctx.restore(); };
  function mobile(ctx, o, v) { // обруч на трёх шнурах, игрушки ходят по кругу: дальние сначала
    const turn = v.t * (calm ? .06 : .2) + o.i, R = 215, r2 = 38, y = o.y + Math.sin(v.t * .7 + o.i) * 4, top = Math.min(-60, v.y0 - 40);
    ctx.save(); ctx.translate(o.x, y); ctx.rotate((calm ? .004 : .012) * Math.sin(v.t * .6 + o.i)); ctx.fillStyle = 'rgba(205,214,255,.5)'; cord(ctx, 0, top - y, 0, -120); for (let k = 0; k < 3; k++) { const a = turn + k / 3 * TAU; cord(ctx, 0, -120, Math.cos(a) * R, Math.sin(a) * r2); }
    const rim = side => ctx.drawImage(hoop(side), -235, -55, 470, 110); rim(0);
    const list = o.list.map(q => ({ ...q, z: Math.sin(q.a + turn), u: Math.cos(q.a + turn) })).sort((a, b) => a.z - b.z); let front = false;
    for (const q of list) {
      if (!front && q.z > 0) { front = true; rim(1); }
      const s = .74 + .13 * q.z, x = q.u * R, y0 = q.z * r2, y1 = y0 + q.L; ctx.fillStyle = `rgba(205,214,255,${.4 + .15 * q.z})`; ctx.fillRect(x - 1.1, y0, 2.2, q.L - 40 * s);
      ctx.save(); ctx.translate(x, y1); ctx.rotate(.1 * Math.sin(v.t * .9 + q.a * 3)); ctx.scale(s, s); ctx.globalAlpha = .8 + .2 * q.z; ctx.drawImage(toy(q.name), -105, -105, 210, 210); ctx.restore();
    }
    if (!front) rim(1);
    ctx.drawImage(halo('#ffe6b0'), -34, -154, 68, 68); ctx.translate(0, -120); ctx.rotate(turn * .3); ctx.drawImage(bake('knob', 40, 40, g => star(g, 0, 0, 15, '#ffe9b8'), 1.5), -20, -20, 40, 40); ctx.restore();
  }
  function flyer(ctx, i, v) { // самолётик и пунктир за ним: путь считается от времени, поэтому след всегда точный
    const W = v.w + 900, speed = (58 + i * 17) * (calm ? .4 : 1), base = 190 + hash(i, seed, 71) * 300 - (i % 2 ? up(P.toys) * hash(i, seed, 72) : 0);
    const at = s => { const d = s * speed + hash(i, seed, 70) * W, loop = mod(d, 1500), k = clamp((loop - 520) / 520), a = k * TAU, big = k > 0 && k < 1 ? 78 : 0; return [d - 450 + Math.sin(a) * big, base + Math.sin(d * .006 + i) * 46 - (1 - Math.cos(a)) * big]; };
    const shift = v.x0 + mod(at(v.t)[0] - v.x0 + 450, W) - 450 - at(v.t)[0], [x, y] = at(v.t), [a, b] = at(v.t + .05); if (!shown(v, x + shift, 420)) return;
    ctx.save(); ctx.translate(shift, 0); const crumb = bake('crumb', 10, 10, g => ball(g, 0, 0, 2.6, 2.6, '#d5e2ff'), 2); for (let k = 1; k < 26; k++) { const [u, w] = at(v.t - .45 - k * 16 / speed); ctx.globalAlpha = .55 * (1 - k / 26); ctx.drawImage(crumb, u - 5, w - 5, 10, 10); }
    ctx.globalAlpha = .92; ctx.translate(x, y); ctx.rotate(Math.atan2(b - y, a - x)); ctx.scale(.62, .62); ctx.drawImage(plane(i % 3), -85, -60, 170, 120); ctx.restore();
  }
  const paperStar = (c, s) => bake(`paper${c}`, 120, 120, g => { const a = ['#8df2e6', '#ff9fdc', '#ffdf9a'][c]; glow(g, 0, 0, 60, a, .5); star(g, 0, 0, 25, lin(g, -20, -20, 20, 22, '#ffffff', a, mix(a, '#4a2aa8', .55)), 0); g.lineCap = 'round'; for (let i = 0; i < 5; i++) { const q = -TAU / 4 + i * TAU / 5; line(g, alpha('#ffffff', .6), 2, 0, 0, Math.cos(q) * 23, Math.sin(q) * 23); line(g, alpha('#3a1f98', .3), 2, 0, 0, Math.cos(q + TAU / 10) * 12, Math.sin(q + TAU / 10) * 12); } });
  const mote = i => halo(['#9ffbea', '#ffc0ec', '#ffeab0'][i % 3]);

  const scene = {
    sky(ctx, cam, t, dawn) {
      const high = -(cam.y - lift) * .05; drawSky(ctx, cam, t, dawn, high); drawStars(ctx, cam, t, dawn, seed, high);
      const y0 = -(cam.y - lift) * SKY;
      for (const o of bodies) {
        const x = o.x - cam.x * SKY, y = o.y + y0 + Math.sin(t * .25 + o.i) * 7; if (x < -340 || x > cam.w + 340 || y > 1300 || y < -320) continue;
        if (o.kind === 'socks') { constellation(ctx, x, y, t, 1 - morning(dawn) * .25); continue; }
        const [s, draw] = BODY[o.kind]; ctx.save(); ctx.translate(x, y); ctx.rotate(.03 * Math.sin(t * .2 + o.i)); ctx.drawImage(bake(`body-${o.kind}`, s, s, draw, 1.1), -s / 2, -s / 2, s, s); ctx.restore();
      }
      const f = !calm && fallingStar(cam, t, seed); if (f) drawFalling(ctx, f);
    },
    layers: [
      { p: P.peaks, res: .7, paint(g, a) {
        const c = tone(a, .56, '#4a40c0'); for (const o of [...peaks].sort((p, q) => q.h - p.h)) if (o.x + o.w > a.x0 && o.x - o.w < a.x1) { g.save(); g.translate(o.x, 830); bookPeak(g, c, dice(o.seed), o.w, o.h, o.n); g.restore(); }
        mist(g, a, 640, .95, '#4a40ae', '#d98abf'); quiet(g, a, .2);
      } },
      { p: P.bank, res: .7, paint(g, a) {
        const r = dice(seed, 12); for (const [y, s, step] of [[800, 1, 300], [890, 1.35, 380]]) for (let x = -200; x < a.length; x += r(.7, 1.2) * step) { const i = r() * 4 | 0, k = s * r(.8, 1.15), f = r() > .5 ? 1 : -1, d = r(-34, 26); if (x + 500 > a.x0 && x - 500 < a.x1) putCloud(g, 'far', i, x, y + d, k, f); }
        g.fillStyle = '#2d2a8c'; g.fillRect(a.x0, 900, a.x1 - a.x0, 260); mist(g, a, 700, .7, '#3a329c', '#b870b8'); quiet(g, a, .12);
      }, live(ctx, v) { floating(ctx, v, high, .8); } },
      { p: P.hills, res: .85, paint(g, a) { hills(g, a, tone(a, .24, '#3f35a8')); mist(g, a, 760, .7, '#2a2288', '#8a54a8'); quiet(g, a, .34); },
        live(ctx, v) {
          for (const o of whales) { if (!shown(v, o.x, 700)) continue; const y = o.y + Math.sin(v.t * .5 + o.i) * (calm ? 6 : 16); ctx.save(); ctx.translate(o.x, y); ctx.rotate(.03 * Math.sin(v.t * .5 + o.i + 1)); ctx.scale(o.s, o.s * breath(v.t, o.i)); ctx.drawImage(whaleBody(), -560, -320, 1120, 640); ctx.save(); ctx.translate(404, 6); ctx.rotate((calm ? .04 : .1) * Math.sin(v.t * .9 + o.i)); ctx.drawImage(whaleTail(), -76, -244, 360, 380); ctx.restore(); ctx.restore(); dreams(ctx, v, o.x - 300 * o.s, y - 170 * o.s, o.i + 5); }
          for (const o of giants) {
            if (!shown(v, o.x, 620)) continue; const y = hill(o.x) + 46, b = breath(v.t, o.i); ctx.save(); ctx.translate(o.x, y); ctx.scale(.92 * (2 - b), .92 * b); if (o.kind === 'bear') ctx.drawImage(bear(), -520, -620, 1040, 1240); else ctx.drawImage(bunny(), -320, -660, 640, 1320); ctx.restore();
            if (o.kind === 'bear') dreams(ctx, v, o.x + 40, y - 470, o.i); else { const s = 420 + 30 * Math.sin(v.t * .9); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .34 + .1 * Math.sin(v.t * .9); ctx.drawImage(halo('#ffdf9a'), o.x - s / 2, y - 160 - s / 2, s, s); ctx.restore(); }
          }
        } },
      { p: P.toys, res: .85, paint(g, a) {
        const r = dice(seed, 14), c = tone(a, .42, '#2a2484', .35);
        for (let x = -160; x < a.length; x += r(300, 520)) { const i = r() * 4 | 0, k = r(1, 1.5), f = r() > .5 ? 1 : -1, d = r(-20, 60); if (x + 600 > a.x0 && x - 600 < a.x1) putCloud(g, 'near', i, x, 1060 + d, k, f); }
        for (const o of lamps) if (o.x > a.x0 - 400 && o.x < a.x1 + 400) { g.save(); g.translate(o.x, 990); bookPile(g, c, dice(o.seed), 380, o.n); g.restore(); }
        g.fillStyle = '#1d1666'; g.fillRect(a.x0, 1050, a.x1 - a.x0, 120); for (const o of lamps) if (o.x > a.x0 - 700 && o.x < a.x1 + 700) for (const s of [-1, 1]) putCloud(g, 'near', o.i + s + 1, o.x + s * 235, 1010, .95, s);
        mist(g, a, 800, .8, '#1c1666', '#4c2c84'); quiet(g, a, .16);
      }, live(ctx, v) {
        for (const o of lamps) { if (!shown(v, o.x, 900)) continue; const y = 990 - o.n * 46 + 4; ctx.save(); ctx.translate(o.x, y - 120); ctx.globalCompositeOperation = 'lighter'; for (const i of [0, 1]) { ctx.save(); ctx.rotate((calm ? .06 : .2) * Math.sin(v.t * (.17 + i * .06) + i * 2 + o.i)); ctx.globalAlpha = (.62 - i * .14) * (1 - morning(v.dawn) * .25); ctx.drawImage(beams(i), -850, -1000, 1700, 2000); ctx.restore(); } ctx.restore(); ctx.drawImage(turtle(), o.x - 262, y - 262, 524, 524); ctx.globalAlpha = .16 + .1 * Math.sin(v.t * 1.1 + o.i); ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(halo('#6fe6e0'), o.x - 200, y - 290, 400, 400); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
        for (const o of mobiles) if (shown(v, o.x, 380)) mobile(ctx, o, v);
        for (let i = 0; i < 3; i++) flyer(ctx, i, v);
      } },
      { p: P.crib, res: .85, paint(g, a) {
        const c = tone(a, .34, '#241c7c', .22); for (const o of cribs) if (o.x + o.w > a.x0 - 100 && o.x - o.w < a.x1 + 100) { g.save(); g.translate(o.x, 1130); crib(g, c, o.w); g.restore(); }
        for (const o of strings) if (o.x > a.x0 - 260 && o.x < a.x1 + 260) { g.strokeStyle = lin(g, 0, a.top, 0, o.y, 'rgba(180,190,255,.2)', 'rgba(200,210,255,.5)'); g.lineWidth = 2.4; g.beginPath(); g.moveTo(o.x, a.top); g.lineTo(o.x, o.y); g.stroke(); const q = dice(o.i, 15); for (let y = o.y - q(50, 90); y > a.top; y -= q(70, 190)) { const s = q(3.5, 7); g.fillStyle = c(['#a8f4ea', '#ffb4e2', '#c9c2ff'][q() * 3 | 0]); g.beginPath(); g.arc(o.x, y, s, 0, TAU); g.fill(); } }
        const r = dice(seed, 16); for (let x = -100; x < a.length; x += r(420, 760)) { const i = r() * 4 | 0, k = r(.9, 1.4), d = r(0, 60); if (x + 600 > a.x0 && x - 600 < a.x1) putCloud(g, 'near', i, x, 1090 + d, k); } mist(g, a, 840, .7, '#150e56', '#32206e');
      }, live(ctx, v) {
        for (const o of strings) if (shown(v, o.x, 90)) { const s = 116 * o.s; ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(.16 * Math.sin(v.t * .8 + o.i * 1.9)); ctx.globalAlpha = .74 + .2 * Math.sin(v.t * 1.3 + o.i * 2.3); ctx.drawImage(paperStar(o.c), -s / 2, -s / 2, s, s); ctx.restore(); }
        for (let i = 0; i < 34; i++) { const W = v.w + 160, x = v.x0 - 80 + mod(hash(i, seed, 1) * W + Math.sin(v.t * .3 + i) * 60 + v.t * 6 - v.x0, W), y = v.y0 + 60 + mod(hash(i, seed, 2) * 920 - v.t * (5 + hash(i, 5) * 9) - v.y0, 920), s = 9 + hash(i, seed, 3) ** 2 * 26; ctx.globalAlpha = .2 + .7 * (.5 + .5 * Math.sin(v.t * 1.2 + i * 1.7)) ** 2; ctx.drawImage(mote(i), x - s, y - s, s * 2, s * 2); } ctx.globalAlpha = 1;
      } },
    ],
    near: { p: 1.28, pv: 1.1, res: .3, paint(g, a) { // бумажные звёзды над самым носом, не в фокусе
      const r = dice(seed, 37); g.globalAlpha = .7; for (let x = 700; x < a.length; x += r(1700, 2900)) { const s = r() * 1e5 | 0; if (x < a.x0 - 500 || x > a.x1 + 500) continue; const q = dice(s); for (let i = 0; i < 4; i++) { const u = x + (i - 1.5) * 116 + q(-16, 16), L = 50 + [30, 84, 16, 62][i] * q(.7, 1.1); line(g, '#1d1666', 4, u, a.top - 10, u, a.top + L); star(g, u, a.top + L + 20, q(24, 36), '#1d1666', q(-.4, .4)); } }
    } },
    front(ctx, cam, t) {
      const core = bake('core', 10, 10, g => ball(g, 0, 0, 2.8, 2.8, '#fffef0'), 2);
      for (let i = 0; i < 12; i++) { // светлячки рядом с игрой
        const W = cam.w + 200, x = mod(hash(i, seed, 8) * W + Math.sin(t * .42 + i * 3) * 90 + t * 8 - cam.x * .95, W) - 100, y = mod(150 + hash(i, seed, 9) * 760 + Math.sin(t * .6 + i * 1.7) * 60 - (cam.y - lift) * .95, 1080), a = .5 + .5 * Math.sin(t * 1.5 + i * 2.2); if (a < .06) continue;
        ctx.globalAlpha = a * .75; ctx.drawImage(mote(i), x - 24, y - 24, 48, 48); ctx.globalAlpha = a; ctx.drawImage(core, x - 5, y - 5, 10, 10);
      }
      ctx.globalAlpha = 1;
    },
    // Где на экране горят огни: место в единицах макета, цвет 0..1
    lights(cam, t) {
      const out = [], add = (p, x, y, r, color, power) => { const u = x - cam.x * p, v = y - (cam.y - lift) * p; if (u > -r && u < cam.w + r && v > -r && v < 1080 + r) out.push({ x: u, y: v, r, color, power }); }, time = calm ? t * .4 : t;
      for (const o of lamps) add(P.toys, o.x, 990 - o.n * 46 - 116, 520, [.42, 1, .9], .6 + .08 * Math.sin(time * 1.1 + o.i));
      for (const o of giants) if (o.kind === 'bunny') add(P.hills, o.x, hill(o.x) - 110, 360, [1, .84, .5], .6);
      for (const o of mobiles) add(P.toys, o.x, o.y + 190, 380, [1, .62, .9], .45);
      for (const o of cribs) add(P.crib, o.x, 622, 220, [1, .85, .55], .3);
      for (const o of bodies) if (o.kind === 'moon') add(SKY, o.x, o.y, 460, [1, .9, .7], .55);
      const f = !calm && fallingStar(cam, time, seed); if (f) out.push({ x: f.x, y: f.y, r: 320, color: [.75, .97, 1], power: f.a });
      return out.sort((a, b) => b.power - a.power).slice(0, 12);
    },
  };
  function hills(g, a, c) { // холмы под лоскутным одеялом: ряды идут вдоль склона
    const cloth = ['#6a78f0', '#8a63e4', '#4fa0dc', '#a866d8', '#5f6ae0', '#c86cc8'], X = 150, H = 62, line2 = (x, j) => hill(x + j * 26) + 40 + j * H + Math.sin(x * .011 + j) * 5, from = Math.floor(a.x0 / X) - 1, to = Math.ceil(a.x1 / X) + 1;
    for (let j = 0; j < 6; j++) for (let i = from; i < to; i++) {
      const x = i * X, q = cloth[Math.floor(hash(i, j, 51) * 6)], y = line2(x, j); g.beginPath(); for (let u = 0; u <= 5; u++) g.lineTo(x + u * X / 5, line2(x + u * X / 5, j)); for (let u = 5; u >= 0; u--) g.lineTo(x + u * X / 5 + 26, line2(x + u * X / 5 + 26, j + 1)); g.closePath(); g.fillStyle = lin(g, 0, y - 14, 0, y + H + 20, c(mix(q, '#ffffff', .3)), c(q), c(mix(q, '#1c1070', .45))); g.fill();
      if (hash(i, j, 52) > .55) star(g, x + X * .55, y + H * .56, 12, c('#ffffff', .3), hash(i, j)); g.setLineDash([9, 8]); g.lineWidth = 2.4; g.strokeStyle = c('#ffffff', .32); g.beginPath(); for (let u = 0; u <= 5; u++) g.lineTo(x + u * X / 5, line2(x + u * X / 5, j) + 9); g.moveTo(x + 8, y); g.lineTo(x + 34, line2(x + 26, j + 1)); g.stroke(); g.setLineDash([]);
    }
    g.beginPath(); for (let x = a.x0 - 20; x <= a.x1 + 20; x += 20) g.lineTo(x, line2(x, 0)); g.strokeStyle = c('#e6f4ff', .75); g.lineWidth = 6; g.stroke();
  }
  function dreams(ctx, v, x, y, i) { for (let k = 0; k < 3; k++) { const p = mod(v.t * .22 + k / 3 + i * .37, 1), s = (24 + p * 34); ctx.globalAlpha = Math.sin(p * Math.PI) * .5; ctx.drawImage(zed(), x + p * 70 + Math.sin(p * 7 + k) * 13 - s / 2, y - p * 130 - s / 2, s, s); } ctx.globalAlpha = 1; }
  latest = scene; return scene;
}
// Ночь поверх слоя: всё за игрой темнее и ровнее, чтобы первыми читались полки
function quiet(g, a, k) { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = alpha(mix('#1c1c74', '#35246f', a.dawn ** 3), k); g.fillRect(a.x0 - 2, a.top - 10, a.x1 - a.x0 + 4, a.bottom - a.top + 20); g.restore(); }
// Дымка только поверх нарисованного: слой тает к низу
function mist(g, a, y, max, night, day) { const col = mix(night, day, a.dawn ** 3 * .85); g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, y - 220, 0, 1080, alpha(col, 0), alpha(col, max)); g.fillRect(a.x0 - 2, y - 220, a.x1 - a.x0 + 4, 1500 - y); g.restore(); }
