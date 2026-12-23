// «Тихий час»: город-спальня в вечной ночи над облаками. Во сне всё ледяное и пустое, наяву праздник: окна, гирлянды, салют
import { rgb } from './gl.js';
const c = (h, a) => a === undefined ? rgb(h) : [...rgb(h), a];
const DARK = [0, 0, 0, 1], OFF = [0, 0, 0, 0];                          // огни лежат сиянием, туман сна гасит их в ноль: во сне окна тёмные
const FIRE = ['#ff6a5a', '#ffd25a', '#6af0d0', '#ff8ad8', '#8ab4ff', '#ffb46a'].map(h => rgb(h));

export default {
  id: 'chas', atlas: ['chas'],
  look: {
    sleep: [c('#0c1424'), c('#45587a'), c('#d4e4f0')], edge: c('#ffc27a'), wind: .8,
    sky: { top: c('#1a1250'), mid: c('#6e2c8c'), low: c('#ff9468'), sunColor: c('#ffd890'), sun: [.72, .72, .001, .46], cloud: c('#e0609a'), topS: c('#0a1024'), midS: c('#1e2b4c'), lowS: c('#566a92'), cloudS: c('#8b9cc0'), moon: [.72, .72, .001, .55], clouds: .8, stars: 1 },
    back: { tone: [.92, .88, .94], fog: c('#b0407a', .05), fogS: c('#2a3a62', .24) },
    air: { mist: c('#ff9a80', .06), mistS: c('#7c8fb8', .13), rays: c('#ffd08a', .05), low: -.14 },
    grade: { bloom: .2, sat: 1.1, vignette: .55, threshold: .86, lift: [.014, .008, .03] },
  },
  terrain: {
    main: { fill: 'fill', deep: c('#24123e'), tone: [.8, .66, .86], top: ['top', 57], side: ['side', 60], under: ['under', 86], corner: 'corner', cornerU: 'cornerU', cornerS: .92, ledge: ['roll', 48, 1, 'rollCap'] },
    alt: { fill: 'afill', deep: c('#2a1230'), tone: [.72, .62, .72], top: ['atop', 50], side: ['aside', 66], under: ['aunder', 84], corner: 'acorner', cornerU: 'acornerU', ledge: ['shelf', 40, 1, 'shelfEnd'] },
  },
  build(w) {
    const { span, rnd, pick } = w, flip = () => rnd() < .5, ref = w.ref;
    const each = (f, step, fn) => { let i = 0; for (let x = w.left(f) + span(0, step[0] * .5); x < w.right(f); x += span(...step)) fn(x, i++); };
    // Слой и его огни: вторая картинка ложится сиянием ровно на первую
    const pair = (id, o, warm = 1) => { const a = w.layer(id, o), b = w.layer(`${id}Lit`, { f: o.f, fy: o.fy, wide: o.wide, fog: [...rgb('#000000'), 1 - warm], fogS: DARK }); return { put(name, x, y, q) { a.put(name, x, y, q); if (w.art.has(`${name}Lit`)) b.put(`${name}Lit`, x, y, { ...q, add: 1, alpha: name === 'lamp' ? .5 : 1 }); }, halo(x, y, s, tint, alpha) { b.put('halo', x, y, { s, tint, alpha, add: 1 }); }, only: a }; };

    const moon = w.layer('moon', { f: 0, fy: 0, wide: 600, fog: c('#ffcf9a', .06), fogS: c('#8fa4c8', .16) }); moon.put('moon', 422, -238, { s: .8, rot: -.12 });
    const eyes = w.layer('eyes', { f: 0, fy: 0, wide: 600, fog: OFF, fogS: c('#b5c6d6', 1) }); eyes.put('moonEyes', 422, -238, { s: .8, rot: -.12 });
    const sky = w.layer('salut', { f: .03, fy: .02, wide: 700, fog: OFF, fogS: DARK }); each(.03, [230, 420], x => { const t = FIRE[Math.floor(rnd() * 6)], y = span(-460, -120), s = span(.35, .95), o = { s, rot: span(-.4, .4), tint: t, add: 1, rise: 26 }; sky.put('halo', x, y, { s: s * 3, tint: t, alpha: .3, add: 1, rise: 26 }); sky.put('salut', x, y, o).put('salut', x, y, { ...o, alpha: .7 }); });

    // Город вдали, море облаков
    const a = pair('farA', { f: .07, fy: .05, wide: 1000, fog: c('#8a3f98', .46), fogS: c('#5b7098', .66), fogLow: .4 }); each(.07, [1180, 1420], x => a.put('city', x, 400, { s: span(.86, 1.05), flip: flip() }));
    const cloud = (id, f, fy, y, step, s, o) => { const l = w.layer(id, { f, fy, wide: 1000, ...o }); each(f, step, x => l.put('cloud', x, y + span(-20, 30), { s: span(...s), flip: flip() })); return l; };
    cloud('cloA', .09, .07, 440, [420, 700], [.8, 1.2], { fog: c('#ff9a90', .4), fogS: c('#6b80aa', .5), air: { mist: c('#ff9e80', .3), mistS: c('#6a7fa8', .34), low: -.05 } });

    const b = pair('farB', { f: .17, fy: .12, wide: 1000, fog: c('#4c2488', .46), fogS: c('#42547e', .54), fogLow: .3 }); const big = ['tower', 'castle', 'tower', 'budil', 'stairs'];
    each(.17, [560, 760], (x, i) => { const n = big[i % 5]; b.put(n, x, n === 'budil' ? 430 : 520, { s: { tower: span(.56, .7), castle: .62, budil: 1.1, stairs: .7 }[n], flip: n !== 'budil' && flip() }); });
    cloud('cloB', .2, .15, 560, [460, 760], [.9, 1.4], { fog: c('#b0559a', .4), fogS: c('#53678f', .42), air: { mist: c('#b0508e', .2), mistS: c('#5a6e98', .3), rays: c('#ffd08a', .07), low: -.05 } });

    const d = pair('farC', { f: .36, fy: .28, wide: 1100, fog: c('#38186e', .3), fogS: c('#304069', .4), fogLow: .5 }); const mid = ['castle', 'tower', 'stairs', 'tower', 'budil'];
    each(.36, [820, 1150], (x, i) => { const n = mid[i % 5]; d.put(n, x, n === 'budil' ? 560 : 660, { s: { tower: span(.92, 1.08), castle: .95, budil: 1.5, stairs: 1.05 }[n], flip: n !== 'budil' && flip() }); });
    each(.36, [760, 1200], x => d.put('hill', x, 660, { s: span(.75, 1), flip: flip() }));
    cloud('cloC', .4, .32, 700, [620, 1000], [1, 1.5], { fog: c('#7a3a90', .4), fogS: c('#3d4f78', .4), air: { mist: c('#7a3a8e', .18), mistS: c('#4c5f8a', .28), low: -.1 } });

    // Большое и близкое: часы-великаны, балдахины, колыбели
    const e = pair('farD', { f: .62, fy: .55, wide: 1200, fog: c('#5a2468', .2), fogS: c('#1f2c50', .3), fogLow: .7, tone: [.78, .72, .84] });
    each(.62, [1900, 2900], x => { const s = span(.95, 1.08); e.put('tall', x, 940, { s }); e.only.put('pendulum', x, 940 - 978 * s, { s: s * .86, rot: Math.PI, sway: 22 }); });
    each(.62, [900, 1500], x => e.put('hill', x, 760, { s: span(.8, 1.05), flip: flip() }));
    each(.62, [1500, 2300], (x, i) => e.put(['cradle', 'mobile', 'net', 'mobile'][i % 4], x, -560, { s: i % 4 ? span(1.05, 1.3) : .95, rot: Math.PI, flip: flip(), sway: 26 }));
    const v = w.layer('drapes', { f: .7, fy: .62, wide: 1200, fog: c('#5a2468', .12), fogS: c('#1f2c50', .24), tone: [.8, .74, .86] }); each(.7, [2500, 3900], x => { const n = 1 + Math.floor(rnd() * 2), y = span(-640, -570); for (let k = 0; k < n; k++) for (let t = 0; t < 6; t++) v.put('drape', x + k * 1130 + (t % 2) * 6, y - t * 184, { s: 1.02 }); });
    w.layer('mistD', { f: .64, fy: .55, air: { mist: c('#6a3088', .14), mistS: c('#4a5c86', .22), low: -.16 } });

    // Фонари-ночники вдоль дорожки и гирлянды между ними
    const street = pair('street', { f: 1, fy: 1, wide: 700, tone: [.95, .92, .98], fog: c('#c8507a', .04), fogS: c('#2a3a62', .12) }), floors = w.floors.filter(f => f.mat !== 'soft');
    for (const f of floors) {
      let last = null; for (let q = span(120, 260); q < f.len - 90; q += span(760, 1040)) { const p = f.at(q), s = span(.92, 1.08), top = [p.x, p.y - 432 * s - ref]; street.put('lamp', p.x, p.y + 12 - ref, { s, flip: flip() }); street.halo(p.x, p.y - 330 * s - ref, 2.8, [1, .55, .22], .26); w.light(p.x, p.y - 250 * s, 480, [1, .58, .26], .26);
        if (last) { const dx = top[0] - last[0], dy = top[1] - last[1], k = Math.hypot(dx, dy) / 780, r = Math.atan2(dy, dx); street.put('garland', (top[0] + last[0]) / 2, (top[1] + last[1]) / 2, { m: [Math.cos(r) * k, Math.sin(r) * k, -Math.sin(r), Math.cos(r), (top[0] + last[0]) / 2, (top[1] + last[1]) / 2] }); } last = top; }
    }
    // Сама дорожка
    for (const f of floors) {
      const soft = f.mat === 'main', far = soft ? ['cottonA', 'feathA', 'cottonB', 'pile', 'cottonA', 'feathA'] : ['pile', 'cottonB'], mids = soft ? ['night', 'spools', 'yarn', 'buttons', 'pins', 'box', 'feathB', 'budil'] : ['night', 'buttons', 'spools', 'box'];
      for (let q = 40; q < f.len - 30; q += span(150, 360)) { const p = f.at(q), n = pick(far); w.back.put(n, p.x, p.y + 14, { s: span(.62, .95), flip: flip(), sway: /cott|feath/.test(n) ? 16 : 0, pop: .6 }); }
      let i = Math.floor(rnd() * 8); for (let q = 130; q < f.len - 110; q += span(360, 680)) { const p = f.at(q), n = mids[i++ % mids.length]; w.mid.put(n, p.x, p.y + 5, { s: n === 'budil' ? .42 : span(.5, .72), flip: n !== 'budil' && flip(), rot: p.slope * .7, pop: .8 }); }
      if (soft) for (let q = 20; q < f.len; q += span(260, 560)) { const p = f.at(q); w.front.put('feathB', p.x, p.y + 40, { s: span(.45, .62), tint: [.95, .9, .96], flip: flip(), sway: 12, pop: .6 }); }
    }
    for (const f of w.roofs) for (let q = 80, i = Math.floor(rnd() * 3); q < f.len - 60; q += span(260, 520)) { const p = f.at(q); w.back.put(['net', 'mobile', 'net'][i++ % 3], p.x, p.y - 16, { s: span(.6, .85), rot: Math.PI, flip: flip(), sway: 20 }); }
    // У самых глаз
    const g = w.layer('near', { f: 1.35, fy: 1.25, wide: 900, fog: c('#2a0f34', .5), fogS: c('#080d1e', .6), tone: [.6, .5, .7] }); each(1.35, [1700, 3000], x => { g.put(pick(['nearA', 'nearB']), x, 750, { s: span(.75, 1.05), flip: flip(), sway: 12 }); });
  },
};
