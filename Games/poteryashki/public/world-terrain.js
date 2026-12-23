// Твёрдое, полки, губки и вода. Тема даёт материалы, здесь силуэты, кромки, тени и куски
import { alpha, box, dice, hash, lin, mix, sheet, TAU, ball } from './world-kit.js';

const T = 60, PAD = 5, R = 17, W = 1200;

export function createTerrain(level, look, { calm }) {
  const { cols, rows } = level;
  const at = (c, r) => r < 0 ? ' ' : level.at(c, r);
  const hard = (c, r) => c >= -PAD && c < cols + PAD && r >= 0 && r < rows + PAD && (at(c, r) === '#' || at(c, r) === 'w');
  const outline = trace(hard, cols, rows), depth = depthMap(at, cols, rows, look.deep);
  const things = findThings(at, cols, rows), tops = [], bottoms = [], shelves = [], sponges = [], pools = [];

  for (let r = 0; r < rows + 1; r++) for (let c = -PAD; c < cols + PAD; c++) {
    if (top(c, r) && !top(c - 1, r)) { let e = c; while (top(e + 1, r)) e++; tops.push({ x: c * T, y: r * T, w: (e - c + 1) * T, left: !hard(c - 1, r), right: !hard(e + 1, r), seed: c * 131 + r }); }
    if (under(c, r) && !under(c - 1, r)) { let e = c; while (under(e + 1, r)) e++; bottoms.push({ x: c * T, y: (r + 1) * T, w: (e - c + 1) * T, seed: c * 137 + r }); }
  }
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const s = at(c, r), first = c === 0 || at(c - 1, r) !== s;
    if (s === '=' && first) { let e = c; while (e + 1 < cols && at(e + 1, r) === '=') e++; shelves.push({ x: c * T, y: r * T, w: (e - c + 1) * T, left: at(c - 1, r) === '#', right: at(e + 1, r) === '#', seed: c * 53 + r }); }
    if (s === 'w' && first) { let e = c; while (e + 1 < cols && at(e + 1, r) === 'w') e++; sponges.push({ x: c * T, y: r * T, w: (e - c + 1) * T, sunk: at(c - 1, r) === '#' && at(e + 1, r) === '#', seed: c * 59 + r }); }
  }
  // Вода: столбцы от поверхности до дна, соседние одной глубины вместе
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (at(c, r) !== '~' || at(c, r - 1) === '~') continue;
    const deep = col => { let d = r; while (d < rows + 2 && at(col, d) === '~') d++; return d; };
    const open = !hard(c, r - 1), d = deep(c); let e = c;
    if (c > 0 && at(c - 1, r) === '~' && at(c - 1, r - 1) !== '~' && deep(c - 1) === d && !hard(c - 1, r - 1) === open) continue;
    while (e + 1 < cols && at(e + 1, r) === '~' && at(e + 1, r - 1) !== '~' && deep(e + 1) === d && !hard(e + 1, r - 1) === open) e++;
    const wall = col => hard(col, r) ? 14 : 0;
    pools.push({ x: c * T - wall(c - 1), w: (e - c + 1) * T + wall(c - 1) + wall(e + 1), y: r * T + (open ? 14 : 0), b: d * T + 14, open });
  }
  function top(c, r) { return c >= -PAD && c < cols + PAD && at(c, r) === '#' && hard(c, r) && !hard(c, r - 1) && at(c, r - 1) !== '~'; }
  function under(c, r) { return c >= 0 && c < cols && r < rows && at(c, r) === '#' && !hard(c, r + 1) && at(c, r + 1) !== '~'; }

  const stands = [...things.filter(o => !o.float), ...sponges.filter(o => !o.sunk && hard(o.x / T, o.y / T + 1)).map(o => ({ ...o, h: T }))];
  const parts = new Map(), pads = new Map();
  function build(i, k) {
    const x0 = i * W, x1 = x0 + W, px = Math.round(x0 * k), c = sheet(Math.round(x1 * k) - px, (rows * T + 120) * k), g = c.getContext('2d');
    const near = (o, m = 60) => o.x + (o.w ?? 0) > x0 - m && o.x < x1 + m;
    g.setTransform(k, 0, 0, k, -px, 0);
    // мягкая тень всего массива на фон
    g.save(); g.shadowColor = alpha(look.shadow, .75); g.shadowBlur = 34 * k; g.shadowOffsetY = 16 * k; g.fillStyle = look.deep; g.fill(outline); g.restore();
    g.save(); g.clip(outline);
    g.fillStyle = look.base; g.fillRect(x0, 0, W, rows * T + 200);
    look.mass(g, x0, x1, rows * T + PAD * T);
    g.imageSmoothingQuality = 'high';
    g.drawImage(depth, -PAD * T, 0, depth.width * T, depth.height * T);
    if (look.frame) { g.strokeStyle = look.frame; g.lineWidth = look.frameWidth * 2; g.stroke(outline); g.strokeStyle = alpha(look.shadow, .35); g.lineWidth = 3; }
    for (const o of stands) if (near(o)) { // под стоящей вещью пол продолжается, но в тени
      const y = o.y + o.h, h = look.capHeight; g.fillStyle = lin(g, 0, y, 0, y + h, look.cap, look.capLow); g.fillRect(o.x - 9, y, o.w + 18, h); g.fillStyle = lin(g, 0, y, 0, y + h, alpha(look.shadow, .5), alpha(look.shadow, .08)); g.fillRect(o.x, y, o.w, h);
      g.fillStyle = lin(g, 0, y + h, 0, y + h + 22, alpha(look.shadow, .5), alpha(look.shadow, 0)); g.fillRect(o.x, y + h, o.w, 22);
    }
    for (const o of things) if (near(o)) { g.save(); box(g, o.x, o.y, o.w, o.h, [R, R, o.float ? R : 5, o.float ? R : 5]); g.fillStyle = look.base; g.fill(); g.clip(); look.thing(g, o, dice(o.seed)); shadeBox(g, o, look); g.restore(); }
    // слабый свет по бокам, тень снизу
    g.strokeStyle = alpha(look.light, .2); g.lineWidth = 5; g.stroke(outline);
    for (const o of bottoms) if (near(o)) { g.fillStyle = lin(g, 0, o.y - 34, 0, o.y, alpha(look.shadow, 0), alpha(look.shadow, .5)); g.fillRect(o.x, o.y - 34, o.w, 34); }
    for (const o of tops) if (near(o)) cap(g, o, look, inThing(o));
    g.restore();
    for (const o of tops) if (near(o) && look.trim) look.trim(g, o, dice(o.seed, 5), inThing(o));
    for (const o of shelves) if (near(o, 120)) {
      g.save(); g.shadowColor = alpha(look.shadow, .7); g.shadowBlur = 16 * k; g.shadowOffsetY = 12 * k; box(g, o.x + 1, o.y, o.w - 2, 20, 8, look.deep); g.restore();
      look.shelf(g, o, dice(o.seed, 3));
    }
    parts.set(i, { c, k }); return parts.get(i);
  }
  const inThing = o => things.find(q => q.x === o.x && q.y === o.y && q.w === o.w);

  function pad(w, k) {
    const key = `${w}:${k}`; let c = pads.get(key);
    if (!c) { c = sheet((w + 20) * k, 90 * k); const g = c.getContext('2d'); g.scale(k, k); g.translate(10, 14); sponge(g, w); pads.set(key, c); }
    return c;
  }

  return {
    things, tops, pools,
    draw(ctx, cam, t, scale, job) {
      const k = Math.min(scale, 2), m = ctx.getTransform(), from = Math.floor((cam.x - 20) / W), to = Math.floor((cam.x + cam.w + 20) / W);
      const seen = o => o.x + o.w > cam.x - 40 && o.x < cam.x + cam.w + 40 && o.y < cam.y + cam.h + 40;
      for (const o of pools) if (seen(o)) { water(ctx, o, cam, t, look.water, calm); look.pool?.(ctx, o, cam, t, calm); }
      const base = Math.round(m.e), y = Math.round(m.f), h = Math.round((rows * T + 120) * m.d);
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = from; i <= to; i++) {
        let part = parts.get(i); if (!part || part.k !== k) part = build(i, k);
        const x = base + Math.round(i * W * m.a); ctx.drawImage(part.c, x, y, base + Math.round((i + 1) * W * m.a) - x, h);
      }
      ctx.restore();
      for (const o of sponges) if (seen(o)) { // губка дышит: сразу видно, что она мягкая
        const s = calm ? 0 : Math.sin(t * 2.6 + o.x) * .022, img = pad(o.w, k);
        ctx.save(); ctx.translate(o.x + o.w / 2, o.y + T); ctx.scale(1 - s * .5, 1 + s); ctx.drawImage(img, -o.w / 2 - 10, -T - 14, img.width / k, img.height / k); ctx.restore();
      }
      if (job.free) for (const i of [to + 1, from - 1]) if (parts.get(i)?.k !== k && i >= -1 && i * W < cols * T + 300) { job.free = false; build(i, k); break; }
      for (const i of parts.keys()) if (i < from - 2 || i > to + 2) parts.delete(i);
    },
  };
}

function shadeBox(g, o, look) {
  g.fillStyle = lin(g, 0, o.y, 0, o.y + o.h, [0, alpha(look.shadow, 0)], [.45, alpha(look.shadow, .06)], [1, alpha(look.shadow, .5)]); g.fillRect(o.x, o.y, o.w, o.h);
  g.fillStyle = lin(g, o.x, 0, o.x + o.w, 0, [0, alpha(look.light, .12)], [Math.min(.4, 40 / o.w), alpha(look.light, 0)], [1 - Math.min(.4, 50 / o.w), alpha(look.shadow, 0)], [1, alpha(look.shadow, .35)]); g.fillRect(o.x, o.y, o.w, o.h);
}

// Светлая верхняя кромка: лежит вдоль верха и заворачивает на скруглённые углы
function cap(g, o, look, thing) {
  const { x, y, w } = o, h = thing ? 8 : look.capHeight;
  if (!thing) {
    g.fillStyle = lin(g, 0, y, 0, y + h, look.cap, look.capLow); g.fillRect(x, y, w, h);
    g.fillStyle = lin(g, 0, y + h, 0, y + h + 22, alpha(look.shadow, .5), alpha(look.shadow, 0)); g.fillRect(x, y + h, w, 22);
  }
  g.beginPath();
  if (o.left) { g.moveTo(x, y + R + 6); g.arcTo(x, y, x + R, y, R); } else g.moveTo(x, y);
  if (o.right) { g.lineTo(x + w - R, y); g.arcTo(x + w, y, x + w, y + R, R); g.lineTo(x + w, y + R + 6); } else g.lineTo(x + w, y);
  g.strokeStyle = lin(g, 0, y, 0, y + R + 6, [0, look.edge], [.35, look.edge], [1, alpha(look.edge, 0)]); g.lineWidth = 11; g.lineCap = 'butt'; g.stroke();
}

function sponge(g, w) {
  const h = 60, r = 16;
  // тело с талией: как сжатая пружина
  g.beginPath(); g.moveTo(r, -4); g.quadraticCurveTo(w / 2, -11, w - r, -4); g.quadraticCurveTo(w + 3, -2, w + 1, 14); g.quadraticCurveTo(w - 6, 26, w - 1, 38); g.lineTo(w, h - 8); g.quadraticCurveTo(w, h, w - 9, h);
  g.lineTo(9, h); g.quadraticCurveTo(0, h, 0, h - 8); g.lineTo(1, 38); g.quadraticCurveTo(6, 26, -1, 14); g.quadraticCurveTo(-3, -2, r, -4); g.closePath();
  g.fillStyle = lin(g, 0, -8, 0, h, '#fff08a', '#ffcf3f', '#f09a2b'); g.fill();
  g.save(); g.clip();
  g.fillStyle = lin(g, 0, 41, 0, h, '#3fc08a', '#1f7f68'); g.fillRect(-4, 42, w + 8, 20);
  g.fillStyle = 'rgba(120,50,10,.3)'; g.fillRect(-4, 39, w + 8, 4);
  for (let i = 0; i < w / 60 * 11; i++) {
    const x = hash(i, w) * w, y = 6 + hash(i, w, 2) * 30, s = 2 + hash(i, w, 3) * 4.5;
    ball(g, x, y, s * 1.25, s, 'rgba(196,104,14,.62)'); ball(g, x, y + s * .55, s, s * .4, 'rgba(255,240,150,.55)');
  }
  for (let x = 14; x < w; x += 22) { g.fillStyle = 'rgba(220,255,230,.5)'; g.fillRect(x, 49, 11, 3); }
  g.restore();
  g.beginPath(); g.moveTo(4, 2); g.quadraticCurveTo(r * .6, -3.5, r, -3); g.quadraticCurveTo(w / 2, -10, w - r, -3); g.quadraticCurveTo(w - r * .6, -3.5, w - 4, 2);
  g.strokeStyle = '#fffbd6'; g.lineWidth = 5; g.lineCap = 'round'; g.stroke();
}

function water(ctx, o, cam, t, look, calm) {
  const x0 = Math.max(o.x, cam.x - 40), x1 = Math.min(o.x + o.w, cam.x + cam.w + 40), amp = calm ? 1.5 : 4;
  const wave = x => o.open ? Math.sin(x * .021 + t * 1.7) * amp + Math.sin(x * .047 - t * 2.3) * amp * .5 : 0;
  ctx.save(); ctx.beginPath(); ctx.moveTo(x0, o.y + wave(x0));
  for (let x = x0 + 12; x < x1; x += 12) ctx.lineTo(x, o.y + wave(x));
  ctx.lineTo(x1, o.y + wave(x1)); ctx.lineTo(x1, o.b); ctx.lineTo(x0, o.b); ctx.closePath();
  ctx.fillStyle = lin(ctx, 0, o.y, 0, Math.max(o.b, o.y + 180), look.top, look.mid, look.low); ctx.fill();
  if (o.open) {
    ctx.clip();
    ctx.lineCap = 'round';
    for (let i = Math.floor(x0 / 90); i <= x1 / 90; i++) { // блики под поверхностью
      const r = hash(i, o.y), x = i * 90 + r * 60 + Math.sin(t * .8 + i) * 12, y = o.y + 22 + r * 26, len = 16 + r * 30;
      ctx.strokeStyle = alpha(look.shine, .16 + .16 * Math.sin(t * 1.3 + i * 2.1)); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + len, y); ctx.stroke();
    }
    ctx.beginPath(); for (let x = x0; x <= x1 + 12; x += 12) ctx.lineTo(x, o.y + wave(x) + 2);
    ctx.strokeStyle = alpha(look.shine, .35); ctx.lineWidth = 16; ctx.stroke(); ctx.strokeStyle = look.shine; ctx.lineWidth = 5; ctx.stroke();
    if (look.foam) for (let i = Math.floor(x0 / 46); i <= x1 / 46; i++) {
      const r = hash(i, 9), x = i * 46 + r * 40 + Math.sin(t * .5 + i) * 6; if (r < .35) continue;
      ctx.beginPath(); ctx.arc(x, o.y + wave(x) + 5, 5 + r * 8, 0, TAU); ctx.fillStyle = alpha(look.foam, .8); ctx.fill();
    }
  }
  ctx.restore();
}

// Обход границы: твёрдое справа по ходу. Наружные углы скруглены щедро, внутренние чуть
function trace(hard, cols, rows) {
  const next = new Map(), key = (x, y) => x * 4096 + y, add = (x, y, dx, dy) => { const k = key(x + 64, y); (next.get(k) ?? next.set(k, []).get(k)).push({ x, y, dx, dy }); };
  for (let r = 0; r < rows + PAD; r++) for (let c = -PAD; c < cols + PAD; c++) {
    if (!hard(c, r)) continue;
    if (!hard(c, r - 1)) add(c, r, 1, 0); if (!hard(c + 1, r)) add(c + 1, r, 0, 1); if (!hard(c, r + 1)) add(c + 1, r + 1, -1, 0); if (!hard(c - 1, r)) add(c, r + 1, 0, -1);
  }
  const path = new Path2D();
  for (const list of next.values()) while (list.length) {
    let e = list.pop(); const pts = [], start = e;
    do {
      const to = next.get(key(e.x + e.dx + 64, e.y + e.dy));
      let j = to.findIndex(n => n.dx === -e.dy && n.dy === e.dx); if (j < 0) j = 0; // на стыке углов держимся своей клетки
      const n = to.length ? to.splice(j, 1)[0] : start;
      if (n.dx !== e.dx || n.dy !== e.dy) pts.push({ x: (e.x + e.dx) * T, y: (e.y + e.dy) * T, out: n.dx === -e.dy && n.dy === e.dx });
      e = n;
    } while (e !== start);
    const n = pts.length, a = pts[n - 1], b = pts[0]; path.moveTo((a.x + b.x) / 2, (a.y + b.y) / 2);
    for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; path.arcTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2, p.out ? R : 7); }
    path.closePath();
  }
  return path;
}

// Глубина: чем дальше клетка от воздуха, тем темнее. Одна точка на клетку, растягивается с размытием
function depthMap(at, cols, rows, color) {
  const w = cols + PAD * 2, h = rows + PAD, d = new Float32Array(w * h).fill(99), get = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 99 : d[y * w + x];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x - PAD, y) !== '#') d[y * w + x] = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d[y * w + x] = Math.min(get(x, y), get(x - 1, y) + 1, get(x, y - 1) + 1, get(x - 1, y - 1) + 1.4, get(x + 1, y - 1) + 1.4);
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) d[y * w + x] = Math.min(get(x, y), get(x + 1, y) + 1, get(x, y + 1) + 1, get(x + 1, y + 1) + 1.4, get(x - 1, y + 1) + 1.4);
  const c = sheet(w, h), g = c.getContext('2d');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = d[y * w + x], a = v <= 0 ? 0 : v < 1.2 ? .1 : v < 1.8 ? .3 : v < 2.3 ? .58 : v < 3.3 ? .8 : .92; if (a) { g.fillStyle = alpha(color, a); g.fillRect(x, y, 1, 1); } }
  return c;
}

// Отдельные вещи: висящие прямоугольники и выступы не выше четырёх клеток
function findThings(at, cols, rows) {
  const out = [], seen = new Set(), S = (c, r) => at(c, r) === '#';
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!S(c, r) || seen.has(r * 1000 + c)) continue;
    const list = [[c, r]]; let a = c, b = c, d = r, edge = false; seen.add(r * 1000 + c);
    for (let i = 0; i < list.length; i++) {
      const [x, y] = list[i]; a = Math.min(a, x); b = Math.max(b, x); d = Math.max(d, y); if (x === 0 || x === cols - 1 || y === rows - 1) edge = true;
      for (const [u, v] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (u >= 0 && v >= 0 && u < cols && v < rows && S(u, v) && !seen.has(v * 1000 + u)) { seen.add(v * 1000 + u); list.push([u, v]); }
    }
    const w = b - a + 1, h = d - r + 1;
    if (!edge && list.length === w * h && h <= 4 && w <= 12) out.push({ x: a * T, y: r * T, w: w * T, h: h * T, float: true, seed: a * 97 + r });
  }
  const has = (c, r) => out.some(o => c * T >= o.x && c * T < o.x + o.w && r * T >= o.y && r * T < o.y + o.h);
  const free = (c, r) => !S(c, r) && at(c, r) !== 'w';
  for (let r = 1; r < rows - 1; r++) for (let c = 1; c < cols - 1; c++) {
    if (!S(c, r) || !free(c, r - 1) || !free(c - 1, r) || has(c, r)) continue;
    let e = c; while (S(e + 1, r) && free(e + 1, r - 1)) e++;
    if (e - c > 6 || !free(e + 1, r)) continue;
    let h = 1; const full = y => { for (let x = c; x <= e; x++) if (!S(x, y)) return false; return true; };
    while (h <= 5 && full(r + h) && free(c - 1, r + h) && free(e + 1, r + h)) h++;
    if (h <= 4 && full(r + h) && r + h < rows) out.push({ x: c * T, y: r * T, w: (e - c + 1) * T, h: h * T, float: false, seed: c * 97 + r });
  }
  return out;
}
export { T, mix };
