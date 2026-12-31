// Вид самой карты «Черновик»: линейка, страницы, карандаши под ними, большой лист внизу и картонные рисунки вдали. Материал и сборщик в chernovik-look.js, идеи рисуют себя сами.
import * as T from './lib/three.js';
import { AT, COLORED, PITCH, SIDE, clouds } from './chernovik-pravila.js';
import { real } from './inoe.js';
import { BACK, KIND, U, decal, heap, loadPictures, pen, stand, stickers } from './chernovik-look.js';
import { makeInoeView } from './inoe-vid.js';
import { inoeOf } from './inoe.js';
import { makeSparks, shine } from './chernovik-iskry.js';

const DESK = -9, LIGHT = { sun: '#fff1d8', sunny: 2.3, sky: '#eef1ff', ground: '#c9b594', soft: 1.75 };
export function makeView(group, m, { scene, level, sun, sky }) {
  stand(group); loadPictures(); const place = level.places.find(p => p.name === m.place), H = heap(), S = stickers();
  // Карандаш стоймя: гранёный, снизу заточен, сверху держит страницу
  const pencil = ({ x, z, y0, y1, color: c, zone, r = .42 }) => { H.set(c, zone).post(x, y0 + 1.5, y1, z, r, 6, KIND.plain, { turn: x * 1.3 + z }); H.set('#e8c794', zone).post(x, y0 + .35, y0 + 1.5, z, r * .28, 6, KIND.wood, { r1: r, turn: x * 1.3 + z }); H.set('#3a3d48', zone).post(x, y0, y0 + .35, z, .02, 6, KIND.dark, { r1: r * .28, turn: x * 1.3 + z }); };
  for (const strip of place.strips) { for (const q of strip.art) { H.set(q.color, q.zone); if (q.t === 'box') H.box(q.x0, q.x1, q.y0, q.y1, q.z0, q.z1, KIND[q.kind] ?? 0, { top: KIND[q.top] ?? KIND[q.kind] ?? 0, off: '' }); else if (q.t === 'post') H.post(q.x, q.y0, q.y1, q.z, q.r, q.n ?? 6, KIND[q.kind] ?? 0, q); else if (q.t === 'pencil') pencil(q); } for (const p of strip.pics) S.put(p.pic, p); }
  // Линейка: деления и числа, одна клетка это сантиметр
  const { x: rx, z0, z1 } = m.road; H.set('#3a3d48', 0); for (let z = z0 + 1; z < z1 - 3; z++) { const n = z - z0, long = n % 10 === 0 ? 1.5 : n % 5 === 0 ? 1 : .55; for (const s of [-1, 1]) H.box(s > 0 ? rx - long : -rx, s > 0 ? rx : -rx + long, 0, .012, z - .035, z + .035, KIND.dark); if (n % 10 === 0) for (const s of [-1, 1]) [...String(n)].forEach((d, i, all) => S.put(`d${d}`, { at: [s * (rx - 2.05) + (i - (all.length - 1) / 2) * .5, .012, z], w: .62, tint: '#4a4a55' })); }
  // У начала каждой страницы её название, под ним одна фраза. Надпись лежит на листе и читается с линейки на бегу
  for (const { T: t, key, side, sheet } of m.ideas) { if (sheet) continue; const x = t.X - AT, z = t.Z; S.put(`n-${key}`, { at: [x, .015, z + 2.9], w: 7.6, zone: t.zone, own: 1 }); S.put(`h-${key}`, { at: [x, .015, z + 1], w: 8.2, zone: t.zone, own: .4 }); S.put(side < 0 ? 'arrow-l' : 'arrow-r', { at: [side * 2.2, .02, z + 4.7], w: 1.7, zone: 0, tint: t.color, own: 1 }); }
  group.add(H.mesh(pen())); if (!S.empty) group.add(S.mesh());
  // Большой лист в клетку под всем: на него ложатся тени, а вдали он тает
  const D = heap(); D.set('#efe6d2', 0).box(-150, 150, DESK - 1, DESK, -110, m.road.z1 + 130, KIND.desk); const desk = D.mesh(pen(), { cast: false }); group.add(desk);
  const doodles = stickers(); let n = 0; for (let z = -4; z < m.road.z1 + 30; z += 23) for (const s of [-1, 1]) { const name = `x${n++ % 8}`; doodles.put(name, { at: [s * (31 + n * 7 % 9), DESK + .02, z + (s > 0 ? 9 : 0)], w: 13, turn: (n * 37 % 60 - 30) / 130, own: 0 }); } if (!doodles.empty) group.add(doodles.mesh());

  const sky_ = stickers(); for (const q of clouds(m.road.z1)) sky_.put(q.pic, { at: [q.x, q.y, q.z], w: q.w, up: true, melt: true }); if (!sky_.empty) group.add(sky_.mesh());
  const sparks = makeSparks(); group.add(sparks.mesh);
  const inoe = makeInoeView((o, look) => {
    for (const { m: idea } of m.ideas) { const v = idea.view?.(o, look); if (v) return v; }
    const p = inoeOf(o), floor = p ? p.to.y : 0, empty = () => !place.solids.some(s => s.y1 > floor - 12 && s.y1 < o.y + .35 && o.x > s.x0 - .3 && o.x < s.x1 + .3 && o.z > s.z0 - .3 && o.z < s.z1 + .3); // под ним ничего
    return !o.ground && !o.held && !o.dead && (o.slam || o.y < floor - .3) && empty() ? { fall: true, floor, up: 5.4, to: Math.max(-7, o.y - floor + .4), back: 7.4 } : null; // падает мимо страницы: камера остаётся наверху и провожает взглядом (fall: см. inoe-vid.js)
  }, place.solids), home = { sun: sun.color.clone(), sunny: sun.intensity, sky: sky.color.clone(), ground: sky.groundColor.clone(), soft: sky.intensity, back: scene.background.clone() }, own = { sun: new T.Color(LIGHT.sun), sky: new T.Color(LIGHT.sky), ground: new T.Color(LIGHT.ground), back: new T.Color(BACK) }; let on = false;
  const dress = q => { sun.color.copy(q.sun); sun.intensity = q.sunny ?? LIGHT.sunny; sky.color.copy(q.sky); sky.groundColor.copy(q.ground); sky.intensity = q.soft ?? LIGHT.soft; scene.background.copy(q.back); };
  (level.lively ??= []).push(here => { if (on && here !== place) { on = false; dress(home); inoe.leave(); } }); // ушли с карты: свет и деды прежние
  function draw(dt, people) {
    U.time.value += dt; people.slice(0, 2).forEach((p, i) => { const r = real(p.hero), v = U.men.value[i]; v.set(r.x, r.y + .5, -r.z, 0); }); for (const { m: idea, T: t } of m.ideas) { const list = U.painted.value, to = idea.paint?.() ?? (idea.done ? 1 : 0); list[t.zone] += Math.max(-dt * .4, Math.min(dt * .55, to - list[t.zone])); } U.painted.value[COLORED] = 1; inoe.frame(dt, people); sparks.step(dt);
  }
  return Object.assign(draw, { half(hero, camera) { on = true; dress(own); shine(0); inoe.half(hero, camera); } });
}
