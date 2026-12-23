// «Струнные горы»: закат в горах, которые сложены из огромных струнных
import { rgb } from './gl.js';
const c = (h, a) => a === undefined ? rgb(h) : [...rgb(h), a];

export default {
  id: 'gory', atlas: ['gory'],
  look: {
    sleep: [c('#0a0c2c'), c('#2a3a86'), c('#a8bcf4')], edge: c('#ffd27a'), wind: 1.5,
    sky: { top: c('#4a2a8c'), mid: c('#e0567a'), low: c('#ffb870'), sunColor: c('#ffc468'), sun: [.7, .55, .13, .85], cloud: c('#ffa888'), topS: c('#070a26'), midS: c('#182462'), lowS: c('#3e529c'), cloudS: c('#8296dc'), moon: [.7, .68, .1, .9], clouds: .8, stars: 1 },
    back: { tone: [.86, .8, .9], fog: c('#8a3a70', .1), fogS: c('#26367c', .22) },
    air: { mist: c('#ffb090', .08), mistS: c('#5f77c8', .12), rays: c('#ffc880', .1), low: -.16 },
    grade: { bloom: .2, sat: 1.08, vignette: .5, threshold: .95 },
  },
  terrain: {
    main: { fill: 'fill', deep: c('#22102e'), tone: [1.55, 1.2, 1.15], top: ['top', 102], side: ['side', 76], under: ['under', 124], corner: 'corner', cornerU: 'cornerU', ledge: ['neck', 47, 1, 'neckCap'] },
    alt: { wrap: false, fill: 'fillAlt', deep: c('#22102e'), tone: [1.4, 1.15, 1.1], top: ['atop', 64], side: ['aside', 52], under: ['aunder', 84], corner: 'acorner', ledge: ['plank', 39, 1, 'plankCap'] },
  },
  build(w) {
    const { span, rnd, pick, chance } = w, flip = () => rnd() < .5;
    const each = (f, step, fn) => { let i = 0; for (let x = w.left(f); x < w.right(f); x += span(...step)) fn(x, i++); };
    const round = (list, from = Math.floor(rnd() * list.length)) => i => list[(i + from) % list.length]; // по кругу: рядом двух одинаковых нет
    const sea = (l, f, step, y, s) => each(f, step, x => l.put(pick(['bank', 'cloudA', 'bank', 'cloudB']), x, y + span(-20, 50), { s: span(...s) }));
    // Гряда на горизонте, перед ней море облаков
    const a = w.layer('ridge', { f: .05, fy: .03, wide: 1200, fog: c('#ffa584', .66), fogS: c('#3a4fa2', .74), air: { mist: c('#ffd0a0', .5), mistS: c('#4a60b4', .4), low: .1 } }); each(.05, [1250, 1500], x => a.put('ridge', x, 330, { s: span(.85, 1) }));
    const b = w.layer('seaA', { f: .08, fy: .05, wide: 1600, fog: c('#ffb48c', .3), fogS: c('#4258ac', .6) }); sea(b, .08, [620, 900], 410, [.9, 1.2]);
    // Горы-скрипки
    const d = w.layer('peaks', { f: .15, fy: .1, wide: 1300, fog: c('#f08088', .52), fogS: c('#2f4294', .6), fogLow: .4, air: { mist: c('#ffc0a0', .5), mistS: c('#4a60b4', .42), low: .0, rays: c('#ffd090', .14) } }), P = round(['peaks', 'spires']); each(.15, [1050, 1350], (x, i) => d.put(P(i), x, 500, { s: span(.72, .9) }));
    const e = w.layer('seaB', { f: .2, fy: .15, wide: 1700, fog: c('#f59a90', .24), fogS: c('#3a4fa2', .56) }); sea(e, .2, [700, 950], 520, [1, 1.35]);
    // Большие вещи: каждая раз в несколько экранов
    const g = w.layer('marks', { f: .32, fy: .24, wide: 1300, fog: c('#c85684', .38), fogS: c('#22327e', .44), fogLow: .5, air: { mist: c('#ffb098', .34), mistS: c('#3f56a8', .36), low: -.06, rays: c('#ffd090', .14) } }), M = round(['cello', 'fall', 'harp', 'mill']);
    each(.32, [900, 1250], (x, i) => { const n = M(i); g.put(n, x, 660, { s: span(.72, .82) }); if (n === 'mill') for (let q = 0; q < 4; q++) g.put('sail', x, 660 - 700 * .77, { s: .82, rot: .35 + q * Math.PI / 2, spin: .32 }); });
    const h = w.layer('seaC', { f: .42, fy: .34, wide: 1700, fog: c('#d8708a', .3), fogS: c('#2c3f92', .5) }); sea(h, .42, [900, 1400], 650, [1, 1.3]);
    // Столбы у самой поляны
    const k = w.layer('pillars', { f: .62, fy: .55, wide: 1300, fog: c('#6a2a6a', .3), fogS: c('#18256a', .34), fogLow: .6, tone: [.78, .72, .86], air: { mist: c('#ff9a90', .16), mistS: c('#33489a', .24), low: -.2 } });
    each(.62, [1500, 2300], x => k.put('pillar', x, 800, { s: span(.95, 1.1) })); each(.62, [1500, 2600], x => k.put(pick(['pineA', 'pineB']), x + 900, 760, { s: span(.8, 1), sway: 16 })); each(.62, [360, 640], x => k.put(pick(['heathR', 'heathG', 'heathR', 'stone']), x, 700, { s: span(1, 1.35), sway: 10 }));
    // Сама поляна
    const used = [], far = (n, x, y, d) => used.every(q => q[0] !== n || Math.hypot(q[1] - x, q[2] - y) > d), free = (x, y, d) => used.every(q => Math.hypot(q[1] - x, q[2] - y) > d);
    const cycle = (list, d) => { let i = Math.floor(rnd() * list.length); return p => { let n = list[i++ % list.length]; for (let k = 0; k < list.length && !far(n, p.x, p.y, d); k++) n = list[i++ % list.length]; used.push([n, p.x, p.y]); return n; }; }; // рядом двух одинаковых вещей нет
    const big = cycle(['pineA', 'relic', 'flags', 'pineB', 'gate', 'nest'], 1900), mid = cycle(['fern', 'pegs', 'bells', 'fork', 'grassA', 'amber', 'stone'], 1300);
    const under = (x, y) => w.ledges.some(l => { const a = l.pts[0], b = l.pts.at(-1); return x > a[0] - 170 && x < b[0] + 90 && a[1] < y && a[1] > y - 460; }) || w.roofs.some(l => l.pts.some(q => Math.abs(q[0] - x) < 200 && q[1] < y && q[1] > y - 460)); // над головой мостик: высокое не ставим
    for (const f of w.floors) {
      const alt = f.mat === 'alt'; if (f.len < 260) { w.back.put('grassA', f.at(f.len / 2).x, f.at(f.len / 2).y + 14, { s: .7, sway: 14, pop: .6 }); continue; }
      for (let q = span(500, 1000); q < f.len - 160; q += span(1500, 2300)) { let p = f.at(q); while (under(p.x, p.y) && q < f.len - 160) p = f.at(q += 60); if (under(p.x, p.y)) break; used.push(['lamp', p.x, p.y]); w.mid.put('lamp', p.x, p.y + 10, { s: .82, sway: 5, pop: .4 }).put('grassB', p.x, p.y + 26, { s: .34, sway: 9, pop: .6 }); w.light(p.x + 76, p.y - 170, 440, [1, .56, .2], .5); }
      for (let q = span(150, 320); q < f.len - 170; q += span(540, 880)) { const p = f.at(q); if (Math.abs(p.slope) > .5) continue; const n = big(p), soft = n.startsWith('pine'); w.back.put(n, p.x, p.y + 14, { s: soft ? span(.72, .92) : span(.8, .95), sway: soft ? 16 : n === 'flags' ? 7 : 0, pop: soft ? .5 : .25 }); if (n === 'gate' || n === 'nest') w.back.put('grassA', p.x + span(-30, 30), p.y + 20, { s: .6, sway: 11, pop: .6 }); }
      if (!alt) for (let q = 130; q < f.len - 120; q += span(140, 320)) { const p = f.at(q), edge = Math.min(q, f.len - q); w.back.put(pick(['heathR', 'heathG', 'heathR', 'grassA']), p.x, p.y + 16, { s: Math.min(span(.5, .82), edge / 270), sway: 16, pop: .7 }); }
      for (let q = span(90, 220); q < f.len - 70; q += span(270, 480)) { const p = f.at(q); if (!free(p.x, p.y, 130)) continue; const n = mid(p), back = n === 'stone' ? w.back : w.mid; back.put(n, p.x, p.y + 10, { s: span(.55, .8), sway: ['fern', 'bells', 'grassA'].includes(n) ? 12 : 0, pop: n === 'stone' ? .2 : 1, rot: ['amber', 'stone', 'pegs'].includes(n) ? p.slope : 0 }); if (n !== 'grassA' && !alt) back.put('grassB', p.x + span(-10, 10), p.y + 26, { s: span(.3, .4), flip: flip(), sway: 9, pop: .6 }); if (n === 'amber') w.light(p.x, p.y - 60, 280, [1, .46, .14], .22); }
      if (!alt) for (let q = 0; q < f.len; q += span(150, 360)) { const p = f.at(q); w.front.put(pick(['grassA', 'grassB', 'grassB']), p.x, p.y + 42, { s: span(.36, .56), flip: flip(), sway: 13, pop: .6 }); }
    }
    for (const f of w.roofs) if (f.mat !== 'alt') for (let q = 60; q < f.len - 40; q += span(130, 340)) { const p = f.at(q); w.back.put(pick(['hangA', 'hangB', 'hangB']), p.x, p.y - 24, { s: span(.6, 1), rot: Math.PI, sway: 14 }); }
    // У самых глаз
    const n = w.layer('near', { f: 1.35, fy: 1.25, wide: 1000, fog: c('#1c0826', .66), fogS: c('#060920', .7), tone: [.6, .5, .66] }), N = round(['nearA', 'nearP', 'nearA']);
    each(1.35, [1400, 2500], (x, i) => { const v = N(i); if (v === 'nearP') n.put(v, x, -730, { s: span(1.1, 1.35), rot: Math.PI, sway: 18 }); else n.put(v, x, 830, { s: span(1.1, 1.35), sway: 14 }); });
  },
};
