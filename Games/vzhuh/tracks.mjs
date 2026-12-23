// Проверка дорог без браузера: node Games/vzhuh/tracks.mjs [картинка.svg]. Не задевает ли дорога сама себя, проходимы ли повороты и срезки, не стоит ли что-нибудь где нельзя.
import fs from 'node:fs';
import { TRACKS, TUBE, buildTrack } from './public/track.js';
let bad = 0; const say = (id, what) => { bad++; console.log(`  БЕДА ${id}: ${what}`); }, art = [];
TRACKS.forEach((plan, nth) => {
  const t = buildTrack(plan), L = t.length, f = s => (t.wrap(s) / L).toFixed(3), { lanes, edge } = t; let sharp = 0, steep = 0, close = 1e9;
  for (let i = 0; i < t.count; i++) {
    sharp = Math.max(sharp, Math.abs(t.k[i])); steep = Math.max(steep, Math.abs(t.at(i * t.gap).slope));
    for (let j = i + Math.ceil(60 / t.gap); j < t.count - Math.ceil(60 / t.gap) + i && j < t.count; j++) close = Math.min(close, Math.hypot(t.x[i] - t.x[j], t.z[i] - t.z[j]));
  }
  if (1 / sharp < 21) say(plan.id, `крутой поворот, радиус ${(1 / sharp).toFixed(1)}`); if (close < edge * 2 + 4) say(plan.id, `дорога рядом с собой: ${close.toFixed(1)}`); if (steep > .2) say(plan.id, `круто вверх: ${steep.toFixed(2)}`);
  const info = lanes.slice(1).map(b => {
    const r = 1 / Math.max(...b.k.map(Math.abs)), grade = Math.max(...Array.from({ length: b.count }, (_, i) => Math.abs(b.y[i + 1] - b.y[i]) / b.gap)); if (r < 20) say(plan.id, `срезка ${b.i}: радиус ${r.toFixed(1)}`); if (grade > .24) say(plan.id, `срезка ${b.i}: уклон ${grade.toFixed(2)}`);
    for (let i = b.nose[0]; i <= b.nose[1]; i++) for (let j = 0; j < t.count; j++) { const away = Math.hypot(b.x[i] - t.x[j], b.z[i] - t.z[j]), g = t.apart(j * t.gap, b.s); if ((g < -8 || g > b.len + 8) && away < edge + b.edge + 2) { say(plan.id, `срезка ${b.i} задевает чужую дорогу у ${f(j * t.gap)}`); i = j = 1e9; } }
    for (const c of lanes.slice(b.i + 1)) for (let i = 0; i <= b.count; i += 2) for (let j = 0; j <= c.count; j += 2) if (Math.hypot(b.x[i] - c.x[j], b.z[i] - c.z[j]) < b.edge + c.edge + 1) { say(plan.id, `срезки ${b.i} и ${c.i} пересеклись`); i = j = 1e9; }
    const j = t.join(b.s + (b.nose[0] / b.count * .5) * b.len, 0, b.i); if (!j) say(plan.id, `срезка ${b.i}: с развилки не попасть на главную`); else { const back = t.join(j.s, j.d, 0), p = t.place(j.s, j.d), q = t.place(b.s + (b.nose[0] / b.count * .5) * b.len, 0, 0, {}, b.i); if (!back || Math.hypot(p.x - q.x, p.z - q.z) > .05) say(plan.id, `срезка ${b.i}: переход сдвигает на ${Math.hypot(p.x - q.x, p.z - q.z).toFixed(2)}`); }
    return `  срезка ${b.i}: ${f(b.s)}–${f(b.s + b.len)}, развилка до ${f(b.fork[1])}, слияние с ${f(b.merge[0])}, короче на ${Math.round(b.len - b.own)} м, радиус ${Math.round(r)}, уклон ${grade.toFixed(2)}`;
  });
  // Занятое: развилки, слияния, труба, полёт. Ничему лишнему там не место
  const busy = [...lanes.slice(1).flatMap(b => [['развилка', b.fork], ['слияние', b.merge]]), ...t.tubes.map(q => ['труба', [q.s, q.s + q.len]]), ...t.skies.map(q => ['полёт', [q.s - 13, q.s + q.len]])];
  const hits = (a, b, [x, y]) => t.apart(a, y) < 0 && t.apart(b, x) > 0, check = (what, a, b, skip = []) => { for (const [name, span] of busy) if (!skip.includes(name) && hits(a, b, span)) say(plan.id, `${what} ${f(a)}: здесь ${name} ${f(span[0])}–${f(span[1])}`); };
  t.ramps.forEach(r => { if (!r.fly) check('трамплин', r.s, r.s + r.len + 38); }); t.pads.forEach(p => check('площадка', p.s, p.s + p.len, ['труба'])); t.movers.forEach(m => check('бегун', m.s - 3, m.s + 3, m.round ? ['труба'] : [])); t.boxes.forEach(b => { if (!b.lane) check('коробка', b.s - 2, b.s + 2, ['труба']); });
  t.zones.forEach(z => { if (['ice', 'belt'].includes(z.kind)) check(z.kind, z.s, z.s + z.len); }); for (let i = 0; i < busy.length; i++) for (let j = i + 1; j < busy.length; j++) if (hits(...busy[i][1], busy[j][1])) say(plan.id, `${busy[i][0]} и ${busy[j][0]} ${f(busy[j][1][0])}`);
  for (const m of t.movers) for (const r of t.ramps) if (Math.abs(t.apart(m.s, r.s + 25)) < 27) say(plan.id, `бегун ${f(m.s)} у трамплина`);
  for (const q of t.tubes) { const s = q.s + q.len / 2, a = t.place(s, Math.PI * TUBE), b = t.place(s, -Math.PI * TUBE); if (Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) > .01) say(plan.id, 'труба не сошлась'); }
  console.log(`${plan.id.padEnd(8)} ${Math.round(L)} м, радиус ${(1 / sharp).toFixed(0)}, уклон ${steep.toFixed(2)}, до себя ${close.toFixed(0)}`); info.forEach(x => console.log(x));
  const X = (nth % 4) * 420 + 210, Y = Math.floor(nth / 4) * 460 + 230, x0 = (Math.min(...t.x) + Math.max(...t.x)) / 2, z0 = (Math.min(...t.z) + Math.max(...t.z)) / 2, P = (s, l = 0) => { const p = t.at(s, {}, l); return `${(p.x - x0 + X).toFixed(1)},${(p.z - z0 + Y).toFixed(1)}`; }, line = (a, b, color, wide, l = 0) => { const p = []; for (let s = a; s <= b; s += 3) p.push(P(s, l)); art.push(`<polyline points="${p.join(' ')}" fill="none" stroke="${color}" stroke-width="${wide}"/>`); };
  line(0, L + 3, '#889', 28); line(0, L + 3, '#445', 18); lanes.slice(1).forEach(b => { line(b.s, b.s + b.len, '#e93', 9, b.i); line(b.fork[0], b.fork[0] + t.wrap(b.fork[1] - b.fork[0]), '#f33', 2); line(b.merge[0], b.merge[0] + t.wrap(b.merge[1] - b.merge[0]), '#f33', 2); });
  t.zones.forEach(z => line(z.s, z.s + z.len, { tube: '#4cf', fly: '#fff', ice: '#adf', belt: '#fd4' }[z.kind], 8)); t.ramps.forEach(r => line(r.s, r.s + r.len, '#f0f', 16)); art.push(`<text x="${X - 40}" y="${Y - 205}" fill="#fff" font-size="18">${plan.name}</text>`);
});
if (process.argv[2]) fs.writeFileSync(process.argv[2], `<svg xmlns="http://www.w3.org/2000/svg" width="1680" height="920"><rect width="1680" height="920" fill="#223"/>${art.join('')}</svg>`);
console.log(bad ? `Бед: ${bad}` : 'Дороги в порядке'); process.exitCode = bad ? 1 : 0;
