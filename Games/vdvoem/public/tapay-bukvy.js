// Буквы слова «ТАПАЙ!» контурами: из них собирают слово и телевизор (tapay.js), и телефон (tapay-tel.js). Шрифт грузить не нужно, и на обоих экранах буквы одни и те же
const { abs, atan2, cos, hypot, min, sin, tan } = Math;

// Контуры Unbounded 800, сто единиц шрифта это одна наша. at: где стоит левый край, пары букв подвинуты на глаз
export const GLYPH = { Т: 'M531 543H809V750H20V543H298V0H531Z', А: 'M978 0L642 750H334L-1 0H247L304 135H673L729 0ZM595 321H382L488 574Z', П: 'M878 0V750H65V0H298V544H645V0Z', Й: 'M65 750V0H360L700 529V0H930V750H626L295 235V750ZM408 983H226Q250 883 322 839Q395 795 497 795Q599 795 671 839Q743 883 767 983H586Q573 953 551 938Q529 922 497 922Q465 922 442 938Q420 953 408 983Z', '!': 'M250 278L289 750H49L88 278ZM79 21Q113 -11 169 -11Q225 -11 259 21Q293 53 293 104Q293 156 259 188Q225 220 169 220Q113 220 79 188Q45 156 45 104Q45 53 79 21Z' };
export const WORD = [['Т', 0], ['А', 7.35], ['П', 16.9], ['А', 26.05], ['Й', 35.7], ['!', 45.55]], WIDE = 48.7, CAP = 7.5, N = WORD.length;
const ROUND = .42; // насколько скруглены острые углы

// Строка контура → замкнутые ломаные [{ x, y, nx, ny }] с нормалью наружу. Острые углы скруглены
function outline(text) {
  const loops = []; let at = [0, 0], now = null; for (const [, k, tail] of text.matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) { const v = tail.trim().split(/\s+/).filter(Boolean).map(s => s / 100);
    if (k === 'Z') continue; if (k === 'M') loops.push(now = []); if (k === 'Q') { for (let i = 1; i <= 5; i++) { const t = i / 5, s = 1 - t; now.push([s * s * at[0] + 2 * s * t * v[0] + t * t * v[2], s * s * at[1] + 2 * s * t * v[1] + t * t * v[3]]); } at = [v[2], v[3]]; continue; }
    at = k === 'H' ? [v[0], at[1]] : k === 'V' ? [at[0], v[0]] : [v[0], v[1]]; now.push(at); }
  return loops.map(raw => {
    const p = raw.filter((q, i) => { const o = raw[(i + 1) % raw.length]; return hypot(q[0] - o[0], q[1] - o[1]) > 1e-3; }), n = p.length, out = [], way = i => { const a = p[i % n], b = p[(i + 1) % n], l = hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l, l]; };
    for (let i = 0; i < n; i++) { const a = way((i + n - 1) % n), b = way(i), q = p[i], turn = atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]), cut = min(ROUND * tan(abs(turn) / 2), a[2] * .45, b[2] * .45), steps = abs(turn) < .5 ? 0 : 5; // по кривой идём как есть, на углах кладём дугу
      if (!steps) { const x = a[0] + b[0], y = a[1] + b[1], l = hypot(x, y); out.push({ x: q[0], y: q[1], nx: y / l, ny: -x / l }); continue; }
      for (let j = 0; j <= steps; j++) { const t = j / steps, s = 1 - t, k = atan2(a[1], a[0]) + turn * t; out.push({ x: q[0] + (b[0] * t * t - a[0] * s * s) * cut, y: q[1] + (b[1] * t * t - a[1] * s * s) * cut, nx: sin(k), ny: -cos(k) }); } }
    return out;
  });
}
// В шрифте внешний контур идёт по часовой стрелке или против: приводим к одному, чтобы нормали смотрели наружу
const area = l => l.reduce((s, a, i) => { const b = l[(i + 1) % l.length]; return s + a.x * b.y - b.x * a.y; }, 0) / 2;
export const inside = (l, x, y) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i].y > y !== l[j].y > y && x < (l[j].x - l[i].x) * (y - l[i].y) / (l[j].y - l[i].y) + l[i].x) on = !on; return on; };
export function shape(text) { return outline(text).map((l, i, all) => { const hole = all.some((o, j) => j !== i && inside(o, l[0].x, l[0].y)), good = area(l) > 0 !== hole; if (!good) { l.reverse(); for (const q of l) { q.nx = -q.nx; q.ny = -q.ny; } } return Object.assign(l, { hole }); }); }
