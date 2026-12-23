// «Дудкин бор»: лес, где трубы растут как деревья, а грибы это барабаны
import { rgb } from './gl.js';
const c = (h, a) => a === undefined ? rgb(h) : [...rgb(h), a];

export default {
  id: 'bor', atlas: ['bor'],
  look: {
    sleep: [c('#0a0f2e'), c('#2c3c84'), c('#a4b8f0')], edge: c('#ffe79a'), wind: 1,
    sky: { top: c('#2a8fc0'), mid: c('#7fcfca'), low: c('#ffe9b0'), sunColor: c('#ffd98a'), sun: [.68, .74, .05, .9], cloud: c('#fff3d8'), topS: c('#080c28'), midS: c('#1a2660'), lowS: c('#4056a0'), cloudS: c('#8ba0e0'), moon: [.76, .78, .06, .8], clouds: .9, stars: 1 },
    back: { tone: [.74, .84, .92], fog: c('#5fb8b0', .1), fogS: c('#26367c', .22) },
    air: { mist: c('#fff0b8', .1), mistS: c('#5f77c8', .12), rays: c('#ffe29a', .13), low: -.12 },
    grade: { bloom: .17, sat: 1.12, vignette: .55, threshold: .9 },
  },
  terrain: { main: { fill: 'fill', deep: c('#1c1030'), tone: [1.5, 1.35, 1.5], top: ['top', 102], side: ['side', 76], under: ['under', 104], corner: 'corner', cornerU: 'cornerU', ledge: ['log', 52, 1, 'logCap'] },
    alt: { wrap: false, fill: 'altFill', deep: c('#2a1430'), tone: [1.2, 1.15, 1.2], top: ['altTop', 46], side: ['altSide', 40], under: ['altUnder', 44], corner: 'altCorner', ledge: ['log', 52, 1, 'logCap'] } },
  build(w) {
    const { span, rnd, pick } = w, flip = () => rnd() < .5;
    const each = (f, step, fn) => { for (let x = w.left(f); x < w.right(f); x += span(...step)) fn(x); };
    // Даль: лес труб в утренней дымке
    const a = w.layer('farA', { f: .08, fy: .05, wide: 1000, fog: c('#a8dccb', .72), fogS: c('#33479a', .72), fogLow: .3, air: { mist: c('#fff2cc', .55), mistS: c('#4a60b4', .5), low: .02 } }); each(.08, [900, 1300], x => a.put('farA', x, 330, { s: span(.75, .95), flip: flip() }));
    const b = w.layer('farB', { f: .18, fy: .12, wide: 1300, fog: c('#7cc7bd', .5), fogS: c('#2b3d8c', .55), fogLow: .4, air: { mist: c('#e8f4c8', .4), mistS: c('#4057a8', .42), rays: c('#ffe6a0', .14), low: -.02 } }); each(.18, [640, 1000], x => { b.put('farA', x, 520, { s: span(1.15, 1.4), flip: flip() }); }); each(.18, [700, 1200], x => b.put(pick(['crownA', 'crownB']), x, 520, { s: span(.7, 1), flip: flip() }));
    const d = w.layer('farC', { f: .36, fy: .28, wide: 1500, fog: c('#4fa3a4', .3), fogS: c('#1f2f78', .4), fogLow: .5, air: { mist: c('#d8f0c0', .26), mistS: c('#3a51a0', .34), rays: c('#ffe6a0', .16), low: -.1 } });
    each(.36, [620, 1050], x => d.put('tubatree', x, 640, { s: span(.8, 1.02), flip: flip() })); each(.36, [420, 700], x => d.put(pick(['crownA', 'crownB', 'crownB']), x, 700, { s: span(.7, .95), flip: flip() }));
    const e = w.layer('farD', { f: .62, fy: .55, wide: 1500, fog: c('#2f7a86', .16), fogS: c('#18256a', .26), fogLow: .8, tone: [.7, .8, .9], air: { mist: c('#bfe8c0', .16), mistS: c('#33489a', .24), low: -.16 } });
    // Уровень лезет вверх: ствол надстраиваем, пока верх не уйдёт за край самого высокого кадра. Стык прячет крона
    const top = Math.min(0, w.bounds.y0 - w.ref) * .55 - 700, tall = w.art.get('trunk').H;
    each(.62, [900, 1700], x => { const s = span(1, 1.2), pile = []; for (let y = 760; ; y -= tall * s - 90) { pile.push(y); if (y - tall * s < top) break; } pile.reverse().forEach((y, i) => { e.put('trunk', x, y, { s, flip: (i + pile.length) % 2 > 0 }); if (i) e.put(pick(['crownA', 'crownB']), x + span(-60, 60), y - tall * s + 190, { s: span(.95, 1.15), flip: flip(), pop: .4 }); }); }); each(.62, [700, 1500], x => e.put(pick(['organ', 'gramo', 'drumcap', 'organ']), x, 600, { s: span(.95, 1.25), flip: flip() })); each(.62, [800, 1300], x => e.put(pick(['crownA', 'crownB']), x, span(-640, -560), { s: span(.95, 1.3), flip: flip(), rot: Math.PI, sway: 0 })); each(.62, [300, 560], x => e.put(pick(['bushA', 'bushB', 'bushA', 'fernA', 'rock']), x, 640, { s: span(1, 1.4), flip: flip(), sway: 14 })); each(.62, [260, 620], x => e.put(pick(['vineA', 'vineB']), x, span(-620, -480), { s: span(.8, 1.3), flip: flip(), sway: 0 }));
    // Сама поляна
    for (const f of w.floors) {
      // Приметное: раз в экран-другой, там, где не мешает предметам
      for (let q = span(120, 500); q < f.len - 160; q += span(620, 1300)) { const p = f.at(q); if (Math.abs(p.slope) > .35) continue; const n = pick(['gramo', 'organ', 'rock', 'gramo', 'rock']); w.back.put(n, p.x, p.y + 14, { s: span(.7, .95), flip: flip(), sway: n === 'gramo' ? 16 : 0, pop: n === 'gramo' ? .8 : 0 }); }
      for (let q = span(80, 420); q < f.len - 60; q += span(520, 1100)) { const p = f.at(q), k = flip(), s = span(.75, 1); w.back.put('lantern', p.x, p.y + 8, { s, flip: k, sway: 14, pop: 1 }); w.light(p.x + (k ? -34 : 34) * s, p.y - 168 * s, 330, [1, .78, .36], .5); }
      for (let q = 20; q < f.len - 20; q += span(110, 300)) { const p = f.at(q); w.back.put(pick(['bushA', 'fernA', 'bushB', 'croton', 'fernA', 'palm']), p.x, p.y + 16, { s: span(.55, .95), flip: flip(), sway: 18, pop: .7 }); }
      for (let q = 30; q < f.len - 30; q += span(170, 460)) { const p = f.at(q); w.mid.put(pick(['horn', 'capsA', 'horn', 'grassA', 'grassB']), p.x, p.y + 8, { s: span(.55, .9), flip: flip(), rot: p.slope * .8, sway: 12, pop: 1 }); }
      for (let q = 0; q < f.len; q += span(130, 330)) { const p = f.at(q); w.front.put(pick(['grassA', 'grassB', 'grassB']), p.x, p.y + 40, { s: span(.4, .62), flip: flip(), sway: 14, pop: .6 }); }
    }
    for (const f of w.roofs) for (let q = 60; q < f.len - 40; q += span(140, 420)) { const p = f.at(q); w.back.put(pick(['vineA', 'vineB', 'vineB']), p.x, p.y - 20, { s: span(.7, 1.1), flip: flip() }); }
    // У самых глаз: тёмные листья, размытые
    const g = w.layer('near', { f: 1.35, fy: 1.25, wide: 900, fog: c('#0d2430', .5), fogS: c('#070b22', .6), tone: [.55, .65, .75] }); each(1.35, [1500, 2900], x => { g.put(pick(['palmF', 'bushF']), x, 860, { s: span(1.2, 1.7), flip: flip(), sway: 22 }); });
  },
};
