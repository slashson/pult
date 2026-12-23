// Тара (0) и Рам (1): часть кадра. Физику только читаем, вся пластика своя.
import { Doll } from './heroes-doll.js';
import { rgb } from './gl.js';

const { sin, cos, PI, hypot, min, max, atan2 } = Math, mix = (a, b, t) => a + (b - a) * t, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const FALLBACK = ['#ff9a3d', '#4fd8e8'], WARM = [1, .82, .42], NIGHT = [.05, .04, .14];

export function createHeroes(scene, { calm = false } = {}) {
  const dolls = [0, 1].map(i => Object.assign(new Doll(i, { calm }), { dim: [.66, .56, .78], colDim: [1, 1, 1], col: [1, 1, 1], pure: [1, 1, 1], hex: '' }));
  const paint = (d, hex) => { if (d.hex === hex) return; d.hex = hex; d.pure = rgb(hex); d.col = d.pure.map(v => Math.min(1, v * .96 + .04)); d.kant = d.pure.map(v => mix(v, 1, .72)); d.colDim = d.col.map((v, i) => v * [.8, .7, .86][i]); };
  let heroes = [], time = 0, lead = 1, way1 = 1;

  const near = p => p, soft = { tint: null, add: 0, alpha: 1, glow: 1, sleep: 0, s: 1, sx: 1, sy: 1, rot: 0 };
  const glow = (b, name, x, y, o) => b.put(name, x, y, Object.assign(soft, { tint: null, add: 0, alpha: 1, glow: 1, s: 1, sx: 1, sy: 1, rot: 0 }, o));
  const centre = h => h.y - (h.pose === 'ball' || h.pose === 'shot' ? 40 : 58);

  // Цветной след: лента по недавнему пути, поверх неё светлая сердцевина
  const way = [];
  function comet(b, d) {
    if (d.heat < .04) return; let last = null; way.length = 0; for (const q of d.path) if (!last || hypot(q[0] - last[0], q[1] - last[1]) > 9) way.push(last = q); if (way.length < 3) return; const p = way, w = d.i ? 92 : 78, k = d.heat; let far = 0; for (let i = 1; i < p.length; i++) far += hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (far < 30) return;
    b.ribbon('h.trail', p, u => w * (1 - u * .55) * min(1, .35 + u * 5), { tint: d.pure, add: .55, alpha: .8 * k, glow: 1, sleep: 0 }); b.ribbon('h.trail', p, u => w * .5 * (1 - u * .7) * min(1, .35 + u * 5), { tint: d.power > .3 ? WARM : [1, 1, 1], add: .8, alpha: .5 * k, glow: 1, sleep: 0 });
  }
  // Кураж: языки пламени вокруг, их сдувает назад
  function blaze(b, d, h) {
    if (d.power < .03 || d.hidden) return; const y = centre(h), lean = cl(-h.vx / 900, -1, 1), n = 9;
    for (let i = 0; i < n; i++) { const a = i / n * PI * 2 + .4, f = .5 + .5 * sin(time * (9 + i % 3 * 2.3) + i * 2.1), s = d.power * (.75 + .5 * f), x = h.x + cos(a) * (d.i ? 40 : 28) + lean * 12, q = min(h.y - 10, y + 6 + sin(a) * 34); glow(b, 'h.flame', x, q, { s, sy: 1.1 + .35 * f, rot: lean * .9 + cos(a) * .35, tint: i % 2 ? WARM : d.pure, add: .75, alpha: .44 * d.power, glow: .9 }); }
  }

  // Лампы рядом (ноты, взрывы, фонари) в шейдере умножают краску. Героя они отмыли бы добела, поэтому гасим их почти целиком
  const tones = [[1, 1, 1], [1, 1, 1]], sum = [0, 0, 0];
  function tone(i, h, y) {
    sum[0] = sum[1] = sum[2] = 0; for (const l of scene.lights ?? []) { const r = hypot(l.x - h.x, l.y - y) / l.r; if (r < 1) { const k = (1 - r) ** 2 * l.power * .75; for (let q = 0; q < 3; q++) sum[q] += l.color[q] * k; } }
    const t = tones[i], base = (i ? .93 : .97) * (1 - .24 * dolls[i].under); for (let q = 0; q < 3; q++) t[q] = base * (1 + min(.12, .2 * sum[q])) / (1 + 1.5 * sum[q]); return t;
  }
  // Кто впереди, тот и сверху. Второй стоит чуть глубже: темнее и на ладонь выше
  function order(dt) {
    const [a, b] = heroes; if (!b) return; const v = a.vx + b.vx; if (Math.abs(v) > 160) way1 = v > 0 ? 1 : -1; const ahead = (b.x - a.x) * way1; if (ahead > 22) lead = 1; else if (ahead < -22) lead = 0;
    const seen = dolls[0].n && dolls[1].n && !dolls[0].hidden && !dolls[1].hidden, close = seen ? cl((150 - Math.abs(a.x - b.x)) / 70) * cl((130 - Math.abs(a.y - b.y)) / 60) : 0;
    dolls.forEach((d, i) => { const back = i !== lead ? close : 0; d.under += (back - d.under) * min(1, dt * 12); d.lift += ((a.ground && b.ground ? 11 * back : 0) - d.lift) * min(1, dt * 12); });
  }

  return {
    dolls,
    level() { heroes = []; for (const d of dolls) d.reset(); },
    event(e) {
      const d = dolls[e.hero], pal = dolls[e.by]; if (e.type === 'boing') { if (d) { d.flip = 1; d.kick(7); } if (pal && pal !== d) pal.kick(-6); return; }
      if (e.type === 'head') { if (d) d.kick(5); if (pal && pal !== d) pal.kick(-7); return; } // друг под ногами смешно сплющится
      if (e.type === 'five') { for (const q of dolls) q.five = [e.x, e.y]; return; }
      if (e.type === 'respawn') { d?.reset(); return; }
      if (!d) return;
      if (e.type === 'jump') d.kick(6); else if (e.type === 'walljump') { d.kick(5); d.flip = 1; } else if (e.type === 'spring' || e.type === 'drum') { d.kick(9); d.flip = 1; } else if (e.type === 'slap') d.kick(-6); else if (e.type === 'ball') d.kick(e.on ? -7 : 8); else if (e.type === 'pop') d.kick(9); else if (e.type === 'step' && d.run > .7) d.cyc = Math.round(d.cyc * 2) / 2;
    },
    update(dt, ctx) {
      time += dt; heroes = ctx.sim.heroes; order(dt); heroes.forEach((h, i) => { const d = dolls[i]; if (!d) return; paint(d, ctx.colors?.[i] ?? FALLBACK[i]); d.update(dt, h, ctx, heroes[1 - i]); });
    },
    actors(b) {
      const turn = lead ? [0, 1] : [1, 0];
      for (const i of turn) { const h = heroes[i], d = dolls[i]; if (!h || d.hidden || !d.n) continue; const y = centre(h);
        glow(b, 'h.halo', h.x, y, { s: 2.1, sy: 1.1, tint: NIGHT, alpha: .55, glow: 1 }); glow(b, 'h.halo', h.x, y, { s: 2.2, tint: d.pure, add: .35, alpha: .3 + .3 * d.power }); if (h.ground) glow(b, 'h.shadow', h.x, h.y + 2, { rot: h.slope || 0, s: i ? .95 : .78, alpha: .62, glow: 0 }); comet(b, d); blaze(b, d, h); }
      // Хвост Тары рисуем раньше обоих, иначе он закрывает Рама: -1 это хвост
      for (const i of [-1, ...turn]) { const tail = i < 0, h = heroes[max(0, i)], d = dolls[max(0, i)]; if (!h || d.hidden || !d.n) continue; const safe = h.safe > 0 && !h.power && h.pose !== 'bubble' ? .5 + .5 * sin(time * 17) : 0; d.draw(b, { alpha: 1 - .38 * safe, tone: tone(max(0, i), h, centre(h)), from: tail ? 0 : d.tailN, to: tail ? d.tailN : d.n, kant: d.power > .3 ? WARM : d.kant, blaze: d.power }); }
      heroes.forEach((h, i) => { const d = dolls[i]; if (d.bub < .03) return; const k = d.bub, w = calm ? 0 : .035, a = sin(time * 3.1 + i) * w, s = (.72 + .28 * k + .12 * sin(k * PI)) * 1.08; glow(b, 'h.bubble', h.x, h.y - 52, { sx: s * (1 + a), sy: s * (1 - a), rot: sin(time * .7 + i) * .12, alpha: min(1, k * 1.6), glow: .7 }); });
    },
    light(add) { heroes.forEach((h, i) => { const d = dolls[i]; if (d.hidden) return; const k = d.power; add(h.x, h.y - 6, mix(210, 440, k), k > .3 ? d.pure.map((v, n) => mix(v, WARM[n], .4)) : d.pure, mix(.16, .24, k)); }); },
  };
}
