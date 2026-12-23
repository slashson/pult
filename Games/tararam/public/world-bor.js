// «Дудкин бор»: лес, где трубы растут как деревья, а грибы это барабаны
import { rgb } from './gl.js';
const c = (h, a) => a === undefined ? rgb(h) : [...rgb(h), a];

export default {
  id: 'bor', atlas: ['bor'],
  look: {
    sleep: [c('#0b1030'), c('#2f3f86'), c('#a9bdf0')], edge: c('#ffe9a0'), wind: 1,
    sky: { top: c('#2f9fc4'), mid: c('#9fe0cf'), low: c('#fff0b8'), sunColor: c('#ffe2a0'), sun: [.7, .74, .07, .85], cloud: c('#fff6df'), topS: c('#0a0e2c'), midS: c('#1c2a66'), lowS: c('#4a5fa8'), cloudS: c('#93a8e6'), moon: [.74, .76, .075, .9], clouds: 1, stars: 1 },
    back: { tone: [.82, .92, .95], fog: c('#7fd0c0', .16), fogS: c('#33458f', .2) },
    front: { tone: [1, 1, 1] },
    air: { mist: c('#fff2c0', .1), mistS: c('#5f77c8', .14), rays: c('#ffe6a0', .16), low: -.12 },
    grade: { bloom: .2, sat: 1.1, vignette: .5, threshold: .85 },
  },
  terrain: { main: { fill: 'fill', deep: c('#1a0f2c'), tone: [1.1, 1.05, 1.1], top: ['top', 102], side: ['side', 76], under: ['under', 104], ledge: ['top', 102, .5] } },
  build(w) {
    const { span, rnd, pick } = w;
    for (const f of w.floors) {
      for (let d = 30; d < f.len - 30; d += span(60, 190)) { const p = f.at(d); w.back.put(pick(['fernA', 'bushA', 'grassA', 'fernA']), p.x, p.y + 12, { s: span(.7, 1.15), flip: rnd() < .5, sway: 16, pop: .8 }); }
      for (let d = 20; d < f.len - 20; d += span(150, 420)) { const p = f.at(d); w.mid.put(pick(['horn', 'capsA', 'horn', 'grassA']), p.x, p.y + 8, { s: span(.55, .95), flip: rnd() < .5, sway: 12, pop: 1 }); }
      for (let d = 0; d < f.len; d += span(90, 240)) { const p = f.at(d); w.front.put('grassA', p.x, p.y + 34, { s: span(.4, .65), flip: rnd() < .5, sway: 14, pop: .7 }); }
    }
  },
};
