// Мелочи часового мастера. Низ у всех на y=0. Вертеть и переставлять можно весь предмет.
import * as T from './lib/three.js';

const TAU = Math.PI * 2, { cos, sin } = Math;
function seed(s) { return () => (s = s * 16807 % 2147483647) / 2147483647; }

// Фаски с жёсткими краями. Нижнюю грань плоских деталей на столе никто не видит.
function facets() {
  const pos = [];
  function face(a, b, c, d) { pos.push(...a, ...b, ...c); if (d) pos.push(...a, ...c, ...d); }
  function geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    return g;
  }
  return { face, geometry };
}

export function gear(b, radius, teeth, color = '#d49842') {
  const r = radius, n = Math.max(8, Math.round(teeth)), h = Math.min(.15, r * .19);
  const gold = facets(), rim = facets(), dark = facets();
  const polar = (a, d, y) => [r * d * cos(a), y * h, -r * d * sin(a)];
  const depth = Math.min(.138, 2.7 / n), bore = 1 - depth - .128;
  // Эвольвенту здесь заменяет трапеция. Маленький уступ на каждом зубе ловит свет.
  const contour = (i, inset, y) => [-.36, -.20, .20, .36].map((t, j) =>
    polar((i + t) * TAU / n, 1 - inset - (j === 0 || j === 3 ? depth : 0), y));
  for (let i = 0; i < n; i++) {
    const a = i * TAU / n, c = (i + 1) * TAU / n;
    const strip = (d, y) => [...contour(i, d, y), polar((i + .64) * TAU / n, 1 - depth - d, y)];
    const base = strip(0, 0), top = strip(0, .85), edge = strip(.012, 1);
    const p = polar(a, bore, 1), q = polar(c, bore, 1);
    for (let j = 0; j < 4; j++) {
      gold.face(base[j], base[j + 1], top[j + 1], top[j]);
      rim.face(top[j], top[j + 1], edge[j + 1], edge[j]);
      gold.face(edge[j], edge[j + 1], p);
    }
    gold.face(edge[4], q, p);
    dark.face(p, q, polar(c, bore, 0), polar(a, bore, 0));
  }
  const arms = n < 16 ? 4 : n % 2 ? 5 : 6;
  for (let i = 0; i < arms; i++) {
    const a = i * TAU / arms;
    const at = (u, v, y) => [r * (u * cos(a) - v * sin(a)), y * h, -r * (u * sin(a) + v * cos(a))];
    const sides = [[.14, -.10], [.31, -.054], [bore - .1, -.043], [bore + .02, -.10]];
    const outline = [...sides, ...sides.map(([u, v]) => [u, -v]).reverse()];
    for (let j = 0; j < outline.length; j++) {
      const x = outline[j], y = outline[(j + 1) % outline.length];
      gold.face(at(...x, 0), at(...y, 0), at(...y, .83), at(...x, .83));
    }
    for (let j = 0; j < 3; j++) gold.face(...[j, j + 1, 6 - j, 7 - j].map(k => at(...outline[k], .83)));
    if (r > .78) {
      // Стальной потайной винт со шлицем.
      const [x, y, z] = polar(a, .34, .84);
      b.add(new T.CylinderGeometry(.044 * r, .051 * r, .09 * h, 7, 1, true), '#88693a', 'brass', x, y + .045 * h, z);
      b.add(new T.CircleGeometry(.044 * r, 7, -Math.PI / 2), '#d7bc85', 'brass', x, y + .09 * h, z, -Math.PI / 2);
      b.add(new T.BoxGeometry(.074 * r, .005, .012 * r), '#43372b', 'plain', x, y + .09 * h, z, 0, a + .51 * i);
    }
  }
  b.add(gold.geometry(), color, 'brass', 0, 0, 0);
  b.add(rim.geometry(), '#f4c778', 'brass', 0, 0, 0);
  b.add(dark.geometry(), '#81502b', 'brass', 0, 0, 0);
  const hub = [[.265, 0], [.265, .92], [.234, 1.06], [.159, 1.06], [.144, 1.34], [.087, 1.34], [.077, 0]];
  b.add(new T.LatheGeometry(hub.map(([d, y]) => new T.Vector2(d * r, y * h)), 14), color, 'brass', 0, 0, 0);
}

export function pencil(b, length, color = '#bc3426') {
  const L = length / 2, y = .211, tip = L - 1.13, ferrule = -L + 1.08;
  const cylinder = (a, c, r0, r1, ink, kind, n = 20) =>
    b.add(new T.CylinderGeometry(r1, r0, c - a, n), ink, kind, (a + c) / 2, y, 0, 0, 0, -Math.PI / 2);
  cylinder(-L, -L + .055, .15, .188, '#c46551', 'plain');
  cylinder(-L + .055, -L + .49, .188, .20, '#e78d76', 'plain');
  cylinder(-L + .44, ferrule, .206, .208, '#b48f56', 'brass');
  for (const d of [.03, .11, .42, .51, .6]) cylinder(ferrule - d - .028, ferrule - d, .211, .211, '#efcb90', 'brass');
  cylinder(ferrule, tip, .24, .24, color, 'paint', 6);
  cylinder(tip - .025, L - .235, .24, .055, '#ebb977', 'plain', 6);
  cylinder(L - .235, L, .059, .008, '#30262a', 'paint', 6);
  const chips = facets(), rnd = seed(139);
  for (let i = 0; i < 6; i++) {
    const a = TAU * i / 6, d = TAU / 6;
    const point = (x, f = 0) => [x,
      y - .241 * (sin(a) * (1 - f) + sin(a + d) * f),
      .241 * (cos(a) * (1 - f) + cos(a + d) * f)];
    for (let j = 0; j < 9; j++) {
      const p = ferrule + rnd() * (tip - ferrule - .4);
      chips.face(point(p), point(p + .03, rnd() * .095), point(p + .05 + rnd() * .34));
    }
  }
  b.add(chips.geometry(), '#f2c07f', 'plain', 0, 0, 0);
  for (const d of [.18, .24]) cylinder(ferrule + d, ferrule + d + .025, .242, .242, '#ffe49c', 'brass', 6);
  const stamp = new T.BoxGeometry(.115, .002, .115);
  for (let i = 0; i < 3; i++) b.add(stamp, '#ffdc87', 'brass', ferrule + .57 + i * .20, y + .209, 0, 0, Math.PI / 4);
}

// Лист из мастерской. Линии делаем немного неровными, как от тянущего тушь рейсфедера.
function drawing() {
  const page = document.createElement('canvas'), rnd = seed(4901);
  page.width = 1600; page.height = 1120;
  const c = page.getContext('2d');
  c.scale(1.6, 1.6);
  const ink = '#344048', red = '#a3422a', faint = '#76645189';
  const base = c.createRadialGradient(495, 327, 55, 500, 350, 620);
  base.addColorStop(0, '#ffefce'); base.addColorStop(.64, '#efd6aa'); base.addColorStop(1, '#cc995d');
  c.fillStyle = base; c.fillRect(0, 0, 1000, 700);
  for (let i = 0; i < 85; i++) {
    const x = rnd() * 1000, y = rnd() * 700, r = (rnd() ** 3) * 90 + 5;
    const stain = c.createRadialGradient(x, y, 0, x, y, r);
    stain.addColorStop(0, '#97410f12'); stain.addColorStop(1, '#97410f00');
    c.fillStyle = stain; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.fillStyle = '#844c2621';
  for (let i = 0; i < 10500; i++) c.fillRect(rnd() * 1000, rnd() * 700, .25 + 2.8 * rnd(), .36 + .43 * rnd());
  // Давние сгибы, у одного края лист темнее.
  const fold = (x, y, w, h) => {
    const gradient = c.createLinearGradient(x, y, x + (w < h ? w : 0), y + (h < w ? h : 0));
    for (const [t, color] of [[0, '#68473100'], [.45, '#7146262e'], [.5, '#70482445'], [.52, '#fff3d4a0'], [1, '#ffd4a400']]) gradient.addColorStop(t, color);
    c.fillStyle = gradient; c.fillRect(x, y, w, h);
  };
  fold(312, 0, 37, 700); fold(645, 0, 38, 700); fold(0, 330, 1000, 36);
  c.lineCap = c.lineJoin = 'round';
  function stroke(width = 1, color = ink) { c.lineWidth = width; c.strokeStyle = color; c.stroke(); }
  function line(a, b, x, y, width, color) {
    c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo((a + x) / 2 + rnd() - .5, (b + y) / 2 + rnd() - .5, x, y); stroke(width, color);
  }
  function circle(x, y, r, width, color, a = 0, end = TAU) { c.beginPath(); c.arc(x, y, r, a, end); stroke(width, color); }
  function frame(x, y, w, h, width, color) { c.beginPath(); c.rect(x, y, w, h); stroke(width, color); }
  function caption(t, x, y, size, style = 'italic', color = ink) {
    c.font = style + ' ' + size + 'px Georgia, serif'; c.textAlign = 'center'; c.fillStyle = color; c.fillText(t, x, y);
  }
  function dimension(x1, x2, y, text) {
    for (const [x, sign] of [[x1, 1], [x2, -1]]) {
      line(x, y - 10, x, y + 12, .8, red);
      for (const t of [-1, 1]) line(x, y, x + sign * 11, y + t * 2, 1.2, red);
    }
    line(x1, y, x2, y, .9, red);
    caption(text, (x1 + x2) / 2, y - 5, 14, 'italic', red);
  }
  function wheel(x, y, r, n, arms, phase) {
    c.save(); c.translate(x, y);
    const step = TAU / n, d = TAU * r / n, inner = r - .76 * d;
    c.setLineDash([12, 3, 2, 3]);
    line(-r - 19, 0, r + 19, 0, .78, faint);
    line(0, -r - 19, 0, r + 19, .78, faint);
    circle(0, 0, r, .8, faint);
    c.setLineDash([]); c.rotate(phase);
    c.beginPath();
    for (let i = 0; i < n; i++) {
      for (const [t, u] of [[-.36, -.41], [-.16, .36], [.16, .36], [.36, -.41]]) {
        const a = step * (i + t), s = r + d * u; c.lineTo(s * cos(a), s * sin(a));
      }
    }
    c.closePath(); stroke(1.7);
    circle(0, 0, inner + 2, 1.1);
    circle(0, 0, r * .27, 1.1); circle(0, 0, r * .19, 2.2); circle(0, 0, r * .105, 1);
    for (let i = 0; i < arms; i++) {
      const t = TAU / arms;
      c.beginPath(); c.arc(0, 0, inner - 3, .083, t - .083);
      c.arc(0, 0, r * .32, t - .31, .31, true); c.closePath(); stroke(2);
      circle(r * .74, 0, r * .028, 1.1); c.rotate(t);
    }
    c.restore();
  }

  frame(30, 30, 940, 640, 1.8); frame(35, 35, 930, 630, .7);
  for (let i = 0; i < 8; i++) {
    const x = i * 117 + 89;
    for (const y of [20, 688]) caption(String(i + 1), x, y, 11);
    if (i) line(x - 58, 24, x - 58, 40);
  }
  caption('АНКЕРНЫЙ ХОД', 282, 89, 29, 'bold');
  caption('Рис. 1.   Вид со стороны циферблата', 282, 114, 16);
  wheel(264, 340, 158, 72, 6, .16);
  wheel(508, 250, 102, 48, 5, .82);
  wheel(479, 418, 68, 32, 4, .11);
  // Спираль баланса и выносная ось.
  c.beginPath();
  for (let i = 0; i < 700; i++) { const t = i * .058; c.lineTo(701 + (.8 + t * 1.62) * cos(t), 212 + (.8 + t * 1.62) * sin(t)); }
  stroke(1.45); circle(701, 212, 70, 2.5); circle(701, 212, 74, .82);
  circle(701, 212, 8, 2); line(701, 116, 701, 300, .8, faint);
  dimension(631, 771, 104, 'Ø 18,5');
  for (const x of [106, 422]) line(x, 397, x, 540, .8, faint);
  dimension(106, 422, 531, 'Ø 37,2');
  dimension(412, 604, 126, '24');
  // Вид сбоку — две платины с осями, колёса на разной высоте.
  for (const y of [571, 633]) frame(96, y, 452, 8, 1.8);
  for (const [x, y, r] of [[264, 585, 152], [475, 598, 82], [394, 619, 55]]) {
    frame(x - r, y, 2 * r, 5, 1.45); frame(x - 3, 563, 6, 86, 1.3);
    for (const h of [567, 641]) frame(x - 10, h, 20, 4, 1.2);
    for (let t = -r + 3; t < r; t += 8) line(x + t, y + 1, x + t, y + 4, .7);
  }
  caption('Рис. 2', 606, 610, 17);
  c.save(); c.translate(841, 384); c.rotate(-.08);
  caption('Пружина 0,15', 0, 0, 21, 'italic', red);
  caption('8 витков', 0, 25, 17, 'italic', red);
  line(-76, 35, 69, 32, 1, red); line(-55, -29, -106, -113, 1.4, red);
  line(-106, -113, -103, -101, 1.4, red); line(-106, -113, -96, -107, 1.4, red);
  c.restore();
  // Сечение заводной головки.
  for (const s of [-1, 1]) {
    const x = 875, y = 172;
    frame(x - 25, y + s * 45, 50, 16 * s, 1.5);
    for (let d = 0; d < 50; d += 5) line(x - 24 + d, y + s * 46, x - 16 + d, y + s * 60, .75);
    line(x - 13, y, x - 13, y + s * 44, 2); line(x + 13, y, x + 13, y + s * 44, 2);
  }
  line(875, 83, 875, 260, .8, faint); dimension(850, 900, 268, '5,8');
  frame(663, 553, 302, 112, 1.6); line(663, 617, 965, 617); line(850, 617, 850, 665);
  caption('КАЛИБР   №  17', 814, 596, 26, 'bold');
  caption('Масштаб   4 : 1', 758, 647, 16);
  caption('Лист  3', 908, 647, 16);
  c.save(); c.translate(685, 441); c.rotate(-.21); c.globalAlpha = .68;
  circle(0, 0, 63, 2.5, red); circle(0, 0, 59, .8, red); circle(0, 0, 49, 1.6, red);
  caption('ОТК', 0, 3, 30, 'bold', red); caption('№ 08', 0, 24, 16, 'bold', red);
  c.restore();
  const t = new T.CanvasTexture(page);
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function blueprint(b) {
  const w = 32, h = 24, g = new T.PlaneGeometry(10, 7, w, h), p = g.attributes.position, rnd = seed(14);
  // Пожёванный край, слегка приподнятые углы. Не задевают подошвы и не требуют коллизии.
  for (let i = 0; i < p.count; i++) {
    const x = i % (w + 1), y = Math.floor(i / (w + 1));
    const a = Math.min(x, w - x), d = Math.min(y, h - y);
    if (!a) p.setX(i, p.getX(i) + (x ? -1 : 1) * .032 * rnd());
    if (!d) p.setY(i, p.getY(i) + (y ? 1 : -1) * .038 * rnd());
    p.setZ(i, .059 * Math.exp(-.6 * (a + d)) + .019 * rnd() * Math.exp(-Math.min(a, d)));
  }
  g.computeVertexNormals();
  b.print(g, drawing(), 0, .012, 0, -Math.PI / 2);
}
