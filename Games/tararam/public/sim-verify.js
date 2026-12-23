// Проверка собранного уровня. Вернёт список понятных ошибок: что, где (клетка), что рядом.
import { T } from './numbers.js';
import { inside, boxOf } from './sim-ground.js';

const at = (x, y) => `клетка ${(x / T).toFixed(1)}, высота ${(-y / T).toFixed(1)}`;
const STANDS = new Set(['checkpoint', 'gong', 'foe', 'sign']), HUNG = new Set(['mol']);

// Настоящее пересечение отрезков, касание не считается
function crossing(a, b, c, d) {
  const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx; if (Math.abs(k) < 1e-6) return null;
  const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, v = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / k, e = 2 / Math.hypot(rx, ry), f = 2 / Math.hypot(sx, sy);
  return t > e && t < 1 - e && v > f && v < 1 - f ? [a[0] + rx * t, a[1] + ry * t] : null;
}

function shapes(level, say) {
  const list = level.solids.map(s => ({ ...s, box: boxOf(s.pts) }));
  list.forEach((s, n) => {
    const { pts } = s, name = `земля №${n + 1} (${at(s.box.x0, s.box.y0)})`; if (pts.length < 3) { say(`${name}: меньше трёх точек`); return; }
    for (let i = 0; i < pts.length; i++) for (let j = i + 2; j < pts.length; j++) {
      if (i === 0 && j === pts.length - 1) continue;
      const p = crossing(pts[i], pts[(i + 1) % pts.length], pts[j], pts[(j + 1) % pts.length]);
      if (p) { say(`${name}: сама себя пересекает, ${at(...p)}`); return; }
    }
    for (const q of list.slice(n + 1)) {
      if (s.join || q.join || q.box.x0 > s.box.x1 - 2 || q.box.x1 < s.box.x0 + 2 || q.box.y0 > s.box.y1 - 2 || q.box.y1 < s.box.y0 + 2) continue; let p = null;
      for (let i = 0; i < pts.length && !p; i++) for (let j = 0; j < q.pts.length && !p; j++) p = crossing(pts[i], pts[(i + 1) % pts.length], q.pts[j], q.pts[(j + 1) % q.pts.length]);
      const mid = r => [(r.box.x0 + r.box.x1) / 2, (r.box.y0 + r.box.y1) / 2];
      if (!p && (inside(s.pts, ...mid(q)) && inside(q.pts, ...mid(q)) || inside(q.pts, ...mid(s)) && inside(s.pts, ...mid(s)))) p = mid(q);
      if (p) say(`два куска земли пересекаются: ${at(...p)}. Раздвиньте или, если так задумано, добавьте { join: true }`);
    }
  });
  for (const l of level.ledges) l.pts.forEach((p, i) => {
    if (i && p[0] <= l.pts[i - 1][0]) say(`полка «${l.id}»: точки идут врозь, нужно слева направо, ${at(...p)}`);
  });
}

// Цыц: на его долях и на вторых попытках ничего другого нажимать нельзя
function boss({ boss: b, run, accents }, say) {
  if (b.hits.length !== 3) say(`Цыц: подлётов должно быть ровно три, а их ${b.hits.length}`);
  if (!Number.isFinite(b.final)) say('Цыц: нет последнего ТАРАРАМА, b.finale(доля)');
  if (b.final + 8 > run.beats) say(`Цыц: после последнего ТАРАРАМА на ${b.final} нужно ещё 8 долей песни, а beats ${run.beats}`);
  for (const n of b.hits.flatMap(h => [h, h + 8])) for (const a of accents) if (!['boss', 'tararam'].includes(a.kind) && Math.abs(a.beat - n) < 1.4) say(`Цыц на доле ${n}: рядом ${a.kind} на ${a.beat}, а место должно быть пустым (b.rest)`);
}

export function verify(level) {
  const out = [], say = text => { if (!out.includes(text)) out.push(text); }, { bounds: b, things } = level, byId = new Map(), deep = (x, y) => level.solids.findIndex(s => inside(s.pts, x, y));
  shapes(level, say);
  const name = t => `${t.type}${t.kind ? ` ${t.kind}` : ''} «${t.id}» (${at(t.x, t.y)})`;
  const under = (x, y) => level.solids.some(s => inside(s.pts, x, y + 8)) || level.ledges.some(l => l.pts.some((p, i) => i && x >= l.pts[i - 1][0] && x <= p[0] && Math.abs(l.pts[i - 1][1] + (p[1] - l.pts[i - 1][1]) * (x - l.pts[i - 1][0]) / (p[0] - l.pts[i - 1][0]) - y) < 12)) || things.some(t => ['mover', 'bloom', 'crumble', 'eq', 'wall'].includes(t.type) && Math.abs(t.x - x) < (t.w ?? 0) / 2 + 10);
  for (const t of things) {
    if (byId.has(t.id)) say(`${name(t)}: такой id уже есть`); byId.set(t.id, t);
    for (const k of ['x', 'y', 'w', 'h', 'power', 'beats']) if (t[k] !== undefined && !Number.isFinite(t[k])) say(`${name(t)}: поле ${k} не число`);
    if (t.x < b.x0 - 1 || t.x > b.x1 + 1) say(`${name(t)}: за краем уровня`);
    if (t.y > b.y1 && t.type !== 'eq') say(`${name(t)}: ниже дна уровня, там пропасть`);
    const line = t.pts ?? (t.type === 'mover' || t.type === 'pipe' ? t.path : null), tests = t.type === 'note' ? [[t.x, t.y]] : t.type === 'pipe' ? [t.path[0], t.path.at(-1)] : line ? line.map(([x, y]) => [x, y - 30]) : t.type === 'disc' || t.type === 'wind' || t.type === 'seesaw' ? [] : t.type === 'gate' || t.type === 'wall' ? [[t.x, t.y - t.h / 2]] : [[t.x, t.y - 14], [t.x, t.y - 60]];
    for (const [x, y] of tests) {
      const n = deep(x, y); if (n >= 0) { say(`${name(t)}: ${t.type === 'note' ? 'нота в твёрдом' : 'внутри земли'}, ${at(x, y)}, кусок №${n + 1}`); break; }
    }
    if (t.pts) t.pts.forEach((p, i) => { if (i && p[0] <= t.pts[i - 1][0]) say(`${name(t)}: точки идут врозь, нужно слева направо, ${at(...p)}`); });
    if (t.path && t.type !== 'foe') t.path.forEach((p, i) => {
      if (i && Math.hypot(p[0] - t.path[i - 1][0], p[1] - t.path[i - 1][1]) < 1) say(`${name(t)}: две точки пути в одном месте`);
    });
    if (STANDS.has(t.type) && !HUNG.has(t.kind) && !under(t.x, t.y)) say(`${name(t)}: висит в воздухе`);
    if (t.type === 'cannon') for (let far = 1; far < (t.power ?? 14) * .6; far += .25) if (deep(t.x + Math.sin(t.dir ?? 0) * far * T, t.y - 65 - Math.cos(t.dir ?? 0) * far * T) >= 0) {
      say(`${name(t)}: стреляет в землю через ${far} клеток. Поверните ствол или отодвиньте`); break;
    }
    if (t.type === 'foe' && !['tsyk', 'mol', 'ezh', 'pod'].includes(t.kind)) say(`${name(t)}: нет такого врага`);
    if (t.type === 'sign' && !['jump', 'glide', 'bac', 'plukh', 'ball', 'boing', 'shot', 'five', 'run'].includes(t.say)) say(`${name(t)}: нет такой подсказки «${t.say}»`);
  }
  const all = type => things.filter(t => t.type === type), bells = all('bell'), gates = all('gate'), blooms = all('bloom');
  for (const g of gates) if (!bells.some(q => q.gate === g.id)) say(`${name(g)}: ворота без колокола. Нужен b.put('bell', …, { gate: '${g.id}' })`);
  for (const q of bells) if (!gates.some(g => g.id === q.gate) && !blooms.some(f => f.bell === q.gate || f.bell === q.id)) say(`${name(q)}: колокол открывает «${q.gate}», а такого нет`);
  for (const q of bells) if (q.duo && bells.filter(p => p.duo && p.gate === q.gate).length !== 2) say(`${name(q)}: парных колоколов у «${q.gate}» должно быть ровно два`);
  for (const q of bells) for (const p of bells) if (q.duo && p.duo && q.gate === p.gate && q.id < p.id && Math.hypot(q.x - p.x, q.y - p.y) < 14 * T) say(`парные колокола «${q.id}» и «${p.id}» ближе 14 клеток: один герой успеет ударить оба. Разнесите`);
  for (const f of blooms) if (!f.beats && !bells.some(q => f.bell === q.id || f.bell === q.gate)) say(`${name(f)}: цветку нужны beats или bell с настоящим колоколом`);
  const voices = all('cage').map(t => t.voice);
  voices.forEach((v, i) => {
    if (!(v >= 0 && v <= 4)) say(`${name(all('cage')[i])}: voice от 0 до 4`); if (voices.indexOf(v) !== i) say(`${name(all('cage')[i])}: звучик ${v} уже есть`);
  });
  const { start } = level; if (deep(start.x, start.y - 50) >= 0) say(`старт внутри земли: ${at(start.x, start.y)}`);
  if (!under(start.x, start.y)) say(`старт висит в воздухе: ${at(start.x, start.y)}`);
  if (level.boss) boss(level, say); else if (!all('gong').length) say('нет гонга: уровень не закончить. b.gong(клетка)');
  return out;
}
