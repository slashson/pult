// Предметы, нарисованные вручную: толстый контур, чистые цвета, холст 100×100. Ключи те же, что в ITEMS.
const INK = '#2a1445', eye = (x, y, r = 5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}" stroke="none"/><circle cx="${x + r * .3}" cy="${y - r * .35}" r="${r * .35}" fill="#fff" stroke="none"/>`;
const shine = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="5" opacity=".8"/>`;
const ART = {
  pepper: `<path d="M24 52C6 50 1 36 3 20c5 5 10 7 15 8-3-5-4-9-4-14 10 9 18 18 19 30ZM76 52c18-2 23-16 21-32-5 5-10 7-15 8 3-5 4-9 4-14-10 9-18 18-19 30Z" fill="#fff"/>
    <path d="M34 9h32l7 11v62l-7 10H34l-7-10V20Z" fill="#dfe6f0"/><path d="M27 20h23v31l-23 5ZM50 51l23-5v36H50Z" fill="#2450b8" stroke="none"/><circle cx="50" cy="51" r="13" fill="#ffc81e" stroke="none"/>
    <path d="M47 53c-4-7-12-8-16-3l1 12 4-5 6 1 1 5ZM53 53c4-7 12-8 16-3l-1 12-4-5-6 1-1 5Z" fill="#e0182f" stroke="none"/><path d="M34 9h32l7 11v62l-7 10H34l-7-10V20Z"/><path d="M29 20h42" stroke-width="4"/>${shine('M34 28v12')}`,
  kisel: `<path d="M20 52C4 54 4 76 22 77c2 12 24 15 33 7 14 6 30 0 29-11 14-2 15-20 1-22 0-14-20-20-31-12-13-9-33-3-34 13Z" fill="#ff4f9d"/>
    <path d="M32 55c10-8 32-9 42-1" fill="none" stroke="#ffb3d6" stroke-width="7"/><circle cx="37" cy="69" r="5" fill="#ffb3d6" stroke="none"/><circle cx="60" cy="71" r="4" fill="#ffb3d6" stroke="none"/>
    <path d="M44 32c-9-6-3-15 1-22 6 7 11 17-1 22Z" fill="#ff4f9d"/><circle cx="70" cy="25" r="7" fill="#ff4f9d"/>`,
  tomato: `<g transform="rotate(-24 50 52)"><path d="M10 40c0-14 80-14 80 0v10H10Z" fill="#e9a955"/><rect x="0" y="39" width="100" height="22" rx="11" fill="#d1482c"/>
    <path d="M9 42 22 27l9 9 7-13 10 11 9-13 9 14 9-10 14 17-7 12H16Z" fill="#ff8a1c"/><path d="M20 44c6-10 12-10 17-3M37 46c5-12 12-13 18-5M57 45c5-10 11-11 17-3" fill="none" stroke="#ffc873" stroke-width="3.5"/>
    <path d="M8 55h84c1 17-10 25-24 25H32C18 80 7 72 8 55Z" fill="#f0b765"/><path d="M27 52v13M46 52v9M64 52v15" stroke="#ff8a1c" stroke-width="6"/><path d="m33 72 5-7M51 73l5-7M70 71l4-6" stroke="#8a4a1c" stroke-width="4"/></g>`,
  bee: `<ellipse cx="42" cy="27" rx="13" ry="20" transform="rotate(-24 42 27)" fill="#d8f4ff"/><ellipse cx="64" cy="26" rx="12" ry="19" transform="rotate(16 64 26)" fill="#d8f4ff"/>
    <path d="m14 60-11 5 11 6Z" fill="${INK}"/><ellipse cx="52" cy="64" rx="40" ry="26" fill="#ffc928"/><path d="M32 43c-6 13-6 29 0 42M50 39c-6 16-6 34 0 50" fill="none" stroke-width="10"/>
    ${eye(74, 60, 6)}<path d="m66 48 14 4M72 76c5 1 9-1 11-4" fill="none"/>`,
  lid: `<path d="M41 29c-6-16 24-16 18 0Z" fill="#ff5a4e"/><path d="M12 66c0-50 76-50 76 0Z" fill="#8fd0f5"/>${shine('M25 56c3-11 9-17 18-20')}<rect x="5" y="64" width="90" height="17" rx="8.5" fill="#d6f0ff"/>`,
  cloud: `<path d="m30 74-6 17M50 76l-6 17M70 74l-6 17" stroke-width="13" fill="none"/><path d="m30 74-6 17M50 76l-6 17M70 74l-6 17" stroke="#45b8ff" stroke-width="6" fill="none"/>
    <path d="M25 73C3 73 1 45 22 43 21 18 52 9 62 29c18-6 28 8 23 19 17 5 13 25-5 25Z" fill="#8c9cc9"/><path d="m32 44 11 5M66 44l-11 5" fill="none"/>${eye(39, 54)}${eye(59, 54)}<path d="M44 66c3-4 8-4 11 0" fill="none"/>`,
  magnet: `<g transform="rotate(38 50 50)"><path d="M14 14h23v38c0 18 26 18 26 0V14h23v39c0 48-72 48-72 0Z" fill="#ff3d5a"/><path d="M14 14h23v18H14ZM63 14h23v18H63Z" fill="#f4f7ff"/>${shine('M24 44v10c0 9 4 15 9 19')}</g>`,
  jam: `<path d="M20 34h60c9 4 11 14 11 26 0 22-10 33-41 33S9 82 9 60c0-12 2-22 11-26Z" fill="#e0206a"/>${shine('M20 72c-3-9-2-18 2-25')}<rect x="16" y="14" width="68" height="20" rx="7" fill="#ffd047"/>
    <path d="M30 18v11M43 18v11M57 18v11M70 18v11" stroke="#c98a1f" stroke-width="4"/><path d="M30 50h40v25H30Z" fill="#fff6e0"/><path d="M50 70c-13-8-9-17 0-13 9-4 13 5 0 13Z" fill="#ff3d5a" stroke-width="3.5"/>`,
  broom: `<g transform="rotate(36 50 50)"><path d="M43 4h14v36H43Z" fill="#c98645"/><path d="M39 38h22c4 18 17 34 20 53-20 8-42 8-62 0 3-19 16-35 20-53Z" fill="#ffd047"/>
    <path d="M44 58 34 90M50 58v36M56 58l10 32" fill="none" stroke="#c98a1f" stroke-width="4.5"/><path d="M36 36h28l3 14H33Z" fill="#ff5a4e"/></g>`,
};
const svg = (inner, name = 'icon', box = '0 0 100 100', more = `stroke="${INK}" stroke-width="5.5"`) => {
  const el = document.createElement('template');
  el.innerHTML = `<svg class="${name}" viewBox="${box}" fill="none" ${more} stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${inner}</svg>`;
  return el.content.firstChild;
};
export const itemIcon = id => svg(ART[id] ?? '');

// Значки подсказок: одним цветом, цвет берут из color
const SIGN = {
  arrow: '<path d="M50 9 88 49H65v42H35V49H12Z" fill="currentColor" stroke="currentColor" stroke-width="7"/>',
  sides: '<path d="M4 50 32 22v17h36V22l28 28-28 28V61H32v17Z" fill="currentColor" stroke="currentColor" stroke-width="6"/>',
  // Срезка: дорога прямо и поворот вправо, для левой значок отражён
  fork: '<path d="M38 94V12" stroke="currentColor" stroke-width="17" opacity=".3"/><path d="M38 94V74C38 50 71 58 71 34" stroke="currentColor" stroke-width="17"/><path d="M71 6 95 38H47Z" fill="currentColor" stroke="currentColor" stroke-width="6"/>',
  check: '<path d="m16 54 23 23 45-51" stroke="currentColor" stroke-width="17"/>',
  hold: '<circle cx="50" cy="50" r="18" fill="currentColor"/><circle cx="50" cy="50" r="38" stroke="currentColor" stroke-width="9"/>',
  space: '<path d="M12 38v28h76V38" stroke="currentColor" stroke-width="15"/>',
  wind: '<path d="M8 36h52c18 0 18-24 2-24-8 0-12 5-12 11M8 54h70c18 0 18 26 1 26-8 0-12-5-12-11M8 72h36" stroke="currentColor" stroke-width="10"/>',
  star: '<path d="m50 8 12 29 31 3-23 21 7 31-27-17-27 17 7-31L7 40l31-3Z" fill="currentColor" stroke="currentColor" stroke-width="6"/>',
  four: '<path d="M50 3 67 24H33ZM50 97 33 76h34ZM3 50l21-17v34ZM97 50 76 67V33Z" fill="currentColor" stroke="currentColor" stroke-width="5"/>',
};
export const signIcon = (id, turn = 'up') => svg(SIGN[id], `sign ${turn}`, '0 0 100 100', '');

// Кубки: одна чаша, разные картинки на ней
const BADGE = {
  home: '<path d="M50 26 74 46v22H26V46Z" fill="#fff6e0"/><path d="m20 48 30-26 30 26" stroke-width="7"/><path d="M43 68V54h14v14" fill="#ff5f8f"/>',
  far: '<path d="M22 68 42 34l12 18 8-11 16 27Z" fill="#8f7bff"/><path d="m34 48 8-14 8 13-8-3Z" fill="#fff"/><circle cx="70" cy="30" r="6" fill="#fff6e0"/>',
  any: '<rect x="28" y="25" width="44" height="44" rx="10" fill="#fff" transform="rotate(-10 50 47)"/><g fill="#2a1445" stroke="none"><circle cx="38" cy="38" r="5"/><circle cx="50" cy="47" r="5"/><circle cx="62" cy="56" r="5"/><circle cx="59" cy="35" r="5"/><circle cx="41" cy="60" r="5"/></g>',
  one: '<path d="M30 62c-8-14 2-30 16-28s10 14 20 10 12 20 0 24-26 8-36-6Z" fill="none" stroke-width="13"/><path d="M30 62c-8-14 2-30 16-28s10 14 20 10 12 20 0 24-26 8-36-6Z" fill="none" stroke="#fff6e0" stroke-width="6"/>',
};
export const cupIcon = (id, color) => svg(`<path d="M18 24H4c0 26 10 38 24 40M82 24h14c0 26-10 38-24 40" stroke-width="14"/><path d="M18 24H4c0 26 10 38 24 40M82 24h14c0 26-10 38-24 40" stroke="${color}" stroke-width="5"/>
  <path d="M42 84h16v18H42Z" fill="${color}"/><path d="M27 100h46l5 15H22Z" fill="#7a4fd0"/><path d="M12 10h76c2 48-10 78-38 78S10 58 12 10Z" fill="${color}"/><path d="M22 22c0 22 3 38 12 48" stroke="#fff" stroke-width="5" opacity=".7"/>
  <g transform="translate(12 6) scale(.76)">${BADGE[id] ?? BADGE.any}</g>`, 'trophy', '-6 0 112 120', `stroke="${INK}" stroke-width="5"`);

/* ---------- во всё окно ---------- */
const dice = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647;
// Варенье на стекле: три слоя, каждый сползает отдельно. Рисуется один раз в картинку, дальше только сдвиг. Поля у картинки по SPILL окна с каждой стороны: пока шлепок растёт, видно и то, что было за краем
// Густо по бокам и сверху, а гонщик и дорога прямо перед ним чистые: CLEAN, овал в долях окна
const SPLAT = [[[.11, .36, .165], [.8, .1, .1], [.73, .47, .055]], [[.89, .4, .165], [.2, .08, .1], [.27, .49, .055]], [[.09, .84, .12], [.91, .85, .12], [.5, .05, .1]]], CLEAN = [.5, .62, .2, .34], SPILL = .15;
export function jamLayers(wide, high) { // размер окна в долях экрана
  const W = 960 * wide, H = 540 * high, M = Math.min(W * 1.15, H * 1.5), rnd = dice(77), free = (x, y, r) => Math.hypot((x - CLEAN[0] * W) / (CLEAN[2] * W + r), (y - CLEAN[1] * H) / (CLEAN[3] * H + r)) > 1;
  return SPLAT.map(list => {
    let body = ''; const glow = [], dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 1 ${2 * r} 0a${r} ${r} 0 1 1 ${-2 * r} 0`;
    // Лужица: неровный круг, сбоку ещё две поменьше, вниз тонкие потёки, вокруг капли
    const blot = (x, y, r) => {
      const n = 12, p = Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, q = r * (.86 + rnd() * .28); return [x + Math.cos(a) * q * 1.12, y + Math.sin(a) * q * .84]; });
      const mid = i => [(p[i % n][0] + p[(i + 1) % n][0]) / 2, (p[i % n][1] + p[(i + 1) % n][1]) / 2].map(v => v.toFixed(1)).join(' ');
      body += `M${mid(0)}`; for (let i = 1; i <= n; i++) body += `Q${p[i % n].map(v => v.toFixed(1)).join(' ')} ${mid(i)}`; body += 'Z';
    };
    for (const [fx, fy, fr] of list) {
      const x = fx * W, y = fy * H, r = fr * M; blot(x, y, r); for (const [side, up, size] of [[1, .7, .5], [-1, .2, .42]]) { const u = x + side * r * (.75 + rnd() * .2), v = y + r * (rnd() - up) * .8; if (free(u, v, r * size * 1.2)) blot(u, v, r * size); }
      for (const k of [-.82, -.3, .28, .8]) { const w = r * (.055 + rnd() * .05), top = y + r * .84 * Math.sqrt(1 - k * k) * .7, long = r * (.35 + rnd() * .6); body += `M${x + k * r + w * 1.8} ${top}q${-w * .8} ${long * .2} ${-w * .8} ${long * .4}v${long * .6}a${w} ${w * 1.25} 0 0 1 ${-2 * w} 0v${-long * .6}q0 ${-long * .2} ${-w * .8} ${-long * .4}Z`; }
      for (let i = 0; i < 6; i++) { const a = rnd() * 6.3, q = r * (1.45 + rnd() * .5); const u = x + Math.cos(a) * q * 1.15, v = y + Math.sin(a) * q * .8, w = r * (.04 + rnd() * .08); if (free(u, v, w)) body += dot(u, v, w); }
      glow.push(['#ffb0cf', r * .1, `M${x - r * .72} ${y - r * .12}q${r * .1} ${-r * .42} ${r * .58} ${-r * .47}M${x + r * .1} ${y - r * .6}h.1`]);
      for (let i = 0; i < 12; i++) { const a = rnd() * 6.3, q = r * (.15 + rnd() * .6), w = r * .028; glow.push(['#ffd98a', w * 1.6, `M${x + Math.cos(a) * q * 1.1} ${y + Math.sin(a) * q * .8}l${w} ${w * 1.6}`]); }
    }
    const e = document.createElement('canvas'), c = e.getContext('2d'), K = 2.5, all = new Path2D(body); e.className = 'splat'; e.width = W * (1 + SPILL * 2) * K; e.height = H * (1 + SPILL * 2) * K; c.scale(K, K); c.translate(W * SPILL, H * SPILL); c.lineJoin = c.lineCap = 'round';
    c.fillStyle = c.strokeStyle = '#7c0a3d'; c.lineWidth = M * .016; c.fill(all); c.stroke(all); c.fillStyle = '#e0206a'; c.fill(all);
    for (const [color, wide, d] of glow) { c.strokeStyle = color; c.lineWidth = wide; c.stroke(new Path2D(d)); } return e;
  });
}
// Полосы скорости: короткие клинья у самых краёв, к гонщику не подходят. Рисуются один раз в картинку, дальше она только растёт: svg браузер при каждом росте чертил бы заново
export function speedLines(seed) {
  const rnd = dice(seed), e = document.createElement('canvas'), c = e.getContext('2d'), K = 4 / 3; e.className = 'lines'; e.width = 960 * K; e.height = 540 * K; c.scale(K, K); c.fillStyle = '#fff';
  for (let i = 0; i < 46; i++) { const a = (i + rnd() * .8) / 46 * Math.PI * 2, w = .014 + rnd() * .026, r = 430 + rnd() * 130, far = 900, p = (t, q) => [480 + Math.cos(t) * q, 270 + Math.sin(t) * q * .62]; c.moveTo(...p(a, r)); c.lineTo(...p(a - w, far)); c.lineTo(...p(a + w, far)); c.closePath(); }
  c.fill(); return e;
}
