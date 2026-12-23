// «Диско-глубина»: затопленная пещера-дискотека. Во сне погасшая и холодная, наяву в ней зажигают свет
import { rgb } from './gl.js';
const c = (h, a) => a === undefined ? rgb(h) : [...rgb(h), a];
// Цвета ламп: бирюза, маджента, золото, лайм, сирень
const CY = [.36, 1, .96], MG = [1, .34, .74], GD = [1, .74, .32], LM = [.7, 1, .36], VI = [.6, .46, 1], HUES = [CY, MG, GD, MG, CY, LM], COLD = [CY, MG, VI, CY, MG]; // в дымке золото и лайм становятся болотными, там только холодные
const DOWN = Math.PI;

export default {
  id: 'disko', atlas: ['disko'],
  look: {
    sleep: [c('#040a1e'), c('#17355f'), c('#7fa6c8')], edge: c('#8ffcff'), wind: 1.15,
    // Неба нет: толща воды, сверху сочится свет. Солнце и луна спрятаны за верхним краем, от них только сияние и лучи
    sky: { top: c('#1f6cc0'), mid: c('#2b2496'), low: c('#5c1c8c'), sunColor: c('#58d0f0'), sun: [.56, 1.16, .0001, .5], cloud: c('#2f86c8'), topS: c('#1d4470'), midS: c('#0c1c40'), lowS: c('#071028'), cloudS: c('#3f6f9c'), moon: [.6, 1.16, .0001, .55], clouds: .3, stars: 0 },
    back: { tone: [.8, .8, .94], fog: c('#2c2a9c', .12), fogS: c('#0d2148', .25) },
    air: { mist: c('#c83ab8', .1), mistS: c('#1d4a78', .12), rays: c('#8fe8ff', .12), low: -.2 },
    grade: { bloom: .24, sat: 1.12, vignette: .55, threshold: .8, lift: [.012, .006, .04] },
  },
  follow: false, // дали сами идут за рельефом, см. land ниже
  terrain: {
    main: { fill: 'fill', deep: c('#120a34'), tone: [1.15, 1.05, 1.25], top: ['top', 102], side: ['side', 87], under: ['under', 112], corner: 'corner', cornerU: 'cornerU', ledge: ['ledge', 66, 1, 'ledgeCap'] },
    alt: { wrap: false, fill: 'fillAlt', deep: c('#120a34'), tone: [1.1, 1.05, 1.2], top: ['altTop', 100], side: ['altSide', 74], under: ['altUnder', 84], corner: 'altCorner', cornerU: 'altCornerU', cornerS: .98, ledge: ['altLedge', 46, 1, 'altLedgeEnd'] },
  },
  build(w) {
    const { span, rnd, pick, bounds, ref } = w, flip = () => rnd() < .5, each = (f, step, fn) => { for (let x = w.left(f) + span(0, step[0]); x < w.right(f); x += span(...step)) fn(x); };
    const top = fy => (bounds.y0 - ref) * fy - 620, low = fy => (bounds.y1 - ref) * fy + 620;
    // Высота пола вдоль пути: от старта в обе стороны держимся того пола, что ближе к прежнему. Дали идут за рельефом, иначе большая вещь прячется за холмом
    const STEP = 128, x0 = Math.floor(bounds.x0 / STEP) - 16, count = Math.ceil(bounds.x1 / STEP) + 16 - x0, from = w.level.start, first = Math.max(0, Math.min(count - 1, Math.round(from.x / STEP) - x0)), path = [];
    const under = (x, was) => { let best = null; for (const { pts } of w.floors) for (let i = 0; i + 1 < pts.length; i++) { const [p, q] = [pts[i], pts[i + 1]]; if (x < p[0] || x > q[0] || q[0] === p[0]) continue; const y = p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); if (best === null || Math.abs(y - was) < Math.abs(best - was)) best = y; } return best ?? was; };
    path[first] = under(from.x, from.y); for (let i = first + 1; i < count; i++) path[i] = under((x0 + i) * STEP, path[i - 1]); for (let i = first - 1; i >= 0; i--) path[i] = under((x0 + i) * STEP, path[i + 1]);
    const even = path.map((_, i) => { let sum = 0; for (let k = -4; k <= 4; k++) sum += path[Math.max(0, Math.min(count - 1, i + k))]; return sum / 9 - from.y; });
    const land = (f, fy, x) => { const u = Math.max(0, Math.min(count - 1.001, x / f / STEP - x0)), i = Math.floor(u); return (even[i] + (even[i + 1] - even[i]) * (u - i)) * fy; };
    // Сияние: во сне его нет вовсе (pop 2 сжимает в точку), просыпается вспышкой
    const glow = (l, x, y, hue, r, a = .6, o = {}) => l.put('halo', x, y, { s: r / 126, tint: hue, add: 1, alpha: a, glow: 1, pop: 2, ...o });
    const beam = (l, x, y, hue, lean, s, a) => l.put('beam', x, y, { rot: DOWN + lean, s, sx: span(.7, 1.1), tint: hue, add: 1, alpha: a, glow: 1, pop: 2, sway: 130, rows: 6 });
    // Полосу ведём по целым точкам и с масштабом, кратным 1/16: на дробных Batch.strip может зациклиться
    const reef = (l, f, fy, y, s, start) => { const pts = []; for (let x = Math.floor(w.left(f) / 128) * 128 - 640; x < w.right(f) + 640; x += 128) pts.push([x, y + land(f, fy, x)]); l.strip('reef', pts, 210, { s, start }); };
    const pillar = (l, x, fy, s, start) => { const X = Math.round(x), pts = []; for (let y = Math.ceil(low(fy) / 128) * 128; y > top(fy) - 128; y -= 128) pts.push([X, y]); l.strip('pillar', pts, 230, { s, start }); };
    const soft = h => h.map(v => .2 + v * .8);
    const jelly = (l, x, y, s, hue, a = .92, g = .8) => { glow(l, x, y - 30 * s, hue, 330 * s, .36); l.put('jelly', x, y, { s, tint: soft(hue), alpha: a, flip: flip(), sway: 10, glow: g }); glow(l, x, y + 4 * s, hue, 110 * s, .26); };

    const drop = (l, x, y, s, o = {}) => { const z = flip(), sy = o.sy ?? 1; l.put('drop', x, y, { s, flip: z, ...o }); glow(l, x, y + 392 * s * sy, CY, 130 * s, .5); glow(l, x + (z ? 72 : -72) * s, y + 212 * s * sy, MG, 90 * s, .4); };

    /* ---------- даль: от города огней до ближнего рифа ---------- */
    const a = w.layer('city', { f: .06, fy: .04, wide: 1300, fog: c('#4052d0', .66), fogS: c('#1b3d6c', .74), fogLow: .2, air: { mist: c('#6a34c0', .42), mistS: c('#1c4470', .5), rays: c('#8fe8ff', .1), low: .02 } });
    each(.06, [1000, 1500], x => { glow(a, x + span(-300, 300), 40, pick([MG, CY, VI]), 900, .42); const s = span(.8, 1), z = flip(); a.put('city', x, 390, { s, flip: z }); for (const [q, h, hue] of [[-640, 716, GD], [-430, 436, CY], [40, 816, GD], [250, 486, MG], [640, 656, CY], [-60, 160, CY], [560, 150, GD]]) glow(a, x + (z ? -q : q) * s, 390 - h * s, hue, 130 * s, .5); });
    each(.06, [420, 800], x => beam(a, x, -620, pick(HUES), span(-.45, .45), span(.9, 1.25), .5));
    const b = w.layer('arches', { f: .15, fy: .1, wide: 1500, fog: c('#26298e', .72), fogS: c('#102848', .7), fogLow: .2, air: { mist: c('#6428b0', .36), mistS: c('#183c68', .4), rays: c('#8fe8ff', .16), low: -.04 } });
    each(.15, [2300, 3300], x => { b.put('arch', x, 560, { s: span(.86, 1.05), flip: flip(), tint: [.5, .56, .95] }); jelly(b, x + span(-160, 160), span(-60, 120), span(.5, .8), pick(COLD)); });
    each(.15, [300, 700], x => jelly(b, x, span(top(.1), 160), span(.22, .42), pick(COLD)));
    const d = w.layer('towers', { f: .32, fy: .26, wide: 1500, fog: c('#26268c', .56), fogS: c('#0f264c', .56), fogLow: .3, tone: [.86, .84, 1], air: { mist: c('#5422a0', .28), mistS: c('#153660', .3), rays: c('#a0e8ff', .15), low: -.1 } });
    each(.32, [1000, 1900], x => { const s = span(.72, .98), hue = pick(HUES); glow(d, x, 200 + land(.32, .26, x), hue, 560, .3); d.put('tower', x, 640 + land(.32, .26, x), { s, flip: flip() }); }); reef(d, .32, .26, 500, .8125, 0);
    each(.32, [380, 900], x => drop(d, x, top(.26) + span(-60, 180), span(1.1, 1.8), { sy: 1.25, tint: [.6, .62, 1] })); each(.32, [420, 900], x => jelly(d, x, span(top(.26) + 200, 260), span(.4, .75), pick(COLD)));
    each(.32, [900, 1500], x => { const h = pick([CY, MG, GD, VI]), q = span(-.4, .4); beam(d, x, top(.26) * .4 - 340, h, q, span(1.1, 1.4), .62); });
    each(.32, [1500, 2600], x => d.put('dots', x, span(-260, 40), { s: span(.75, 1), add: 1, glow: 1, alpha: .6, pop: 2, sway: 40 }));
    each(.32, [700, 1300], x => { const y = span(-260, 220), dir = flip(); for (let i = 0; i < 3; i++) d.put('micfish', x + i * 84 + span(-20, 20), y + span(-50, 50), { s: span(.34, .5), flip: dir }); });
    const e = w.layer('pillars', { f: .55, fy: .48, wide: 1500, fog: c('#1b1a6a', .42), fogS: c('#0a1a38', .46), fogLow: .5, tone: [.74, .7, .92], air: { mist: c('#461c8c', .22), mistS: c('#122c50', .22), low: -.16 } });
    each(.55, [1300, 2300], x => { pillar(e, x, .48, pick([.8125, .9375, 1.0625]), Math.floor(span(0, 900))); const y = land(.55, .48, x); e.put('coralBox', x + span(-60, 60), y + 590, { s: 1.3, flip: flip() }).put('fan', x + pick([-230, 230]), y + 580, { s: 1.2, flip: flip(), sway: 16 }); });
    each(.55, [500, 1100], x => e.put(pick(['tapeA', 'tubes', 'crystal', 'fan', 'discs']), x, 580 + land(.55, .48, x), { s: span(1.1, 1.6), flip: flip(), sway: 14 })); reef(e, .55, .48, 590, 1.0625, 300);
    each(.55, [420, 900], x => { const y = top(.48) + span(-40, 280), s = span(1.1, 1.6); if (rnd() < .35) drop(e, x, y, s); else e.put('strands', x, y, { s, flip: flip() }); }); each(.55, [700, 1500], x => jelly(e, x, span(top(.48) + 300, 200), span(.6, .95), pick(COLD)));
    // Большие вещи: раковина, стена колонок, утёс-проигрыватель, люстра. По очереди, раз в экран-два
    const g = w.layer('big', { f: .76, fy: .72, wide: 1500, fog: c('#1a1866', .2), fogS: c('#0a1a38', .28), fogLow: .8, tone: [.8, .76, .92], air: { mist: c('#3c1a84', .14), mistS: c('#10284a', .16), low: -.22 } });
    let turn = Math.floor(rnd() * 4); each(.76, [1250, 1700], x => {
      const k = turn++ % 4, y = 330 + land(.76, .72, x);
      if (k === 0) { glow(g, x, y - 260, CY, 620, .34); g.put('pearl', x, y - 80, { s: 1.02 }).put('dots', x, y - 460, { s: 1.5, add: 1, glow: 1, alpha: .75, pop: 2, sway: 40 }); glow(g, x - 50, y - 400, [.9, 1, 1], 230, .55); for (const [q, h] of [[-.85, CY], [-.3, MG], [.35, GD], [.9, LM]]) g.put('beam', x, y - 304, { rot: q, s: .72, tint: h, add: 1, alpha: .55, glow: 1, pop: 2, sway: 60, rows: 6 }); }
      if (k === 1) { glow(g, x, y - 300, MG, 760, .26); g.put('wall', x, y + 40, { s: .96, flip: flip() }); g.put('fan', x + pick([-520, 520]), y + 20, { s: 1.15, flip: flip(), sway: 14 }); }
      if (k === 2) { const Y = y - span(560, 660); glow(g, x, Y, GD, 760, .3); g.put('jellyBig', x, Y, { s: .92, sway: 12, glow: .3 }); glow(g, x, Y + 20, GD, 300, .26); beam(g, x, Y + 20, GD, 0, .8, .5); g.put('tapeA', x - 280, y + 20, { s: 1.1, sway: 20 }).put('tubes', x + 260, y + 40, { s: 1.05 }); }
      if (k === 3) { glow(g, x, y - 340, VI, 760, .3); g.put('deck', x, y + 60, { s: .95, flip: flip() }); g.put('tapeB', x - 470, y + 20, { s: 1.4, sway: 18 }); }
    });
    reef(g, .76, .72, 400, 1.125, 700); each(.76, [260, 620], x => g.put(pick(['urchin', 'tapeB', 'anem', 'tubes', 'fan']), x, 400 + land(.76, .72, x), { s: span(.8, 1.15), flip: flip(), sway: 12 }));
    each(.76, [500, 1200], x => g.put('bubbles', x, span(200, 520), { s: span(.8, 1.3), rise: 640, alpha: .7 }));

    /* ---------- поляна ---------- */
    let hue = Math.floor(rnd() * 6);
    for (const f of w.floors) {
      const alt = f.mat === 'alt', B = (n, q, s, o = {}) => { if (q < 30 || q > f.len - 30) return; const p = f.at(q); w.back.put(n, p.x, p.y + 16, { s, flip: flip(), sway: 14, pop: .7, ...o }); return p; };
      // Лампа: сама вещь, её сияние и свет на всём вокруг
      const lamp = (q, kind) => { if (q < 30 || q > f.len - 30) return; const h = HUES[hue++ % 6], p = f.at(q); if (kind === 'lava') { B('lava', q, .85, { sway: 0, glow: .4 }); glow(w.back, p.x, p.y - 130, MG, 230, .36); w.light(p.x, p.y - 150, 520, MG, .5); } else if (kind === 'lily') { const z = flip(); w.back.put('lily', p.x, p.y + 14, { s: .95, flip: z, sway: 14, pop: .7 }); const X = p.x + (z ? -95 : 95); glow(w.back, X, p.y - 225, GD, 260, .34); w.light(X, p.y - 210, 540, GD, .5); } else { const y = p.y - span(330, 430); jelly(w.back, p.x, y, span(.5, .68), h, .95, .35); w.light(p.x, y + 60, 600, h, .55); } };
      const RECIPES = [
        q => { B('tapeB', q - 110, span(.8, 1)); B('coralBox', q, span(.72, .86), { sway: 0 }); B('anem', q + 170, span(.5, .62)); },
        q => { B('fan', q, span(.75, .95)); B('tubes', q + 130, span(.5, .62), { sway: 0 }); lamp(q - 190, 'lily'); },
        q => { B('tapeA', q, span(.62, .8), { sway: 22 }); B('crystal', q + 150, span(.55, .7), { sway: 0 }); lamp(q + 10); },
        q => { B('tapeB', q + 60, span(.7, .9)); B('caps', q - 60, span(.62, .78), { sway: 6 }); B('anem', q + 190, span(.55, .68)); },
        q => { B('phones', q, span(.6, .72), { sway: 0 }); B('tapeB', q + 170, span(.6, .8)); lamp(q - 210, 'lava'); },
        q => { B('records', q, span(.68, .85), { sway: 0 }); B('fan', q - 150, span(.55, .7)); lamp(q + 230); },
        q => { B('tubes', q - 40, span(.72, .85), { sway: 0 }); B('pearlS', q + 150, span(.62, .75), { sway: 0 }); const p = f.at(Math.min(f.len, q + 150)); glow(w.back, p.x, p.y - 50, CY, 150, .4); },
        q => { B('fan', q + 120, span(.6, .75)); B('crystal', q - 20, span(.7, .85), { sway: 0 }); lamp(q - 180, 'lava'); },
      ];
      let r = Math.floor(rnd() * 8); if (!alt) for (let q = span(60, 200); q < f.len - 40; q += span(360, 620)) RECIPES[(r += 1 + Math.floor(rnd() * 2) * 2) % 8](q); else for (let q = span(80, 160); q < f.len - 40; q += span(330, 520)) { lamp(q, pick(['lava', 'lily'])); B('records', q + 180, .6, { sway: 0 }); }
      if (!alt) { for (let q = 60; q < f.len - 60; q += span(420, 900)) { const p = f.at(q); w.mid.put(pick(['tuftA', 'tuftB']), p.x, p.y + 4, { s: span(.42, .6), flip: flip(), sway: 8, pop: 1 }); } for (let q = 10; q < f.len; q += span(170, 420)) { const p = f.at(q); w.front.put(pick(['tuftA', 'tuftB', 'tuftB']), p.x, p.y + 42, { s: span(.42, .6), flip: flip(), sway: 10, pop: .6 }); } }
      for (let q = 200; q < f.len; q += span(700, 1300)) { const p = f.at(q); w.back.put('bubbles', p.x, p.y + 20, { s: span(.8, 1.15), rise: 520, alpha: .8 }); }
    }
    for (const f of w.roofs) for (let q = 50; q < f.len - 30; q += span(150, 380)) { const p = f.at(q); const s = span(.45, .75); if (rnd() < .35) drop(w.back, p.x, p.y - 26, s); else w.back.put('strands', p.x, p.y - 26, { s, flip: flip() }); }
    for (const l of w.ledges) if (l.len > 260) { const p = l.at(l.len / 2); w.back.put('garland', p.x, p.y + 30, { s: Math.min(1.1, l.len / 560) }); glow(w.back, p.x, p.y + 120, VI, 240, .3); w.light(p.x, p.y + 130, 420, [.8, .6, 1], .4); }

    /* ---------- у самых глаз ---------- */
    const n = w.layer('near', { f: 1.35, fy: .5, wide: 900, fog: c('#0a0630', .5), fogS: c('#040a1c', .6), tone: [.6, .55, .8] });
    each(1.35, [1500, 2900], x => { const k = rnd() < .5; n.put(k ? 'nearTape' : 'nearCoral', x, k ? span(1060, 1160) : span(780, 860), { s: span(.95, 1.2), flip: flip(), sway: 24 }); }); each(1.35, [2100, 3800], x => n.put('nearHang', x, span(-1080, -980), { s: span(.9, 1.1), flip: flip() }));
  },
};
