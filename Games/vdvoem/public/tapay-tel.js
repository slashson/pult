// Телефон погибшего: весь экран одна кнопка, а на нём то же слово «ТАПАЙ!», что и на телевизоре. Касание зажигает букву под слоем искр, замешкался: буквы осыпаются.
// Сколько собрано, знает pad.js (own по правилам fate.js), здесь только рисуем: word.tap(x, y) сразу от пальца, word.draw(own, dt) каждый кадр, пока погиб.
import { CAP, GLYPH, N, WIDE, WORD, inside, shape } from './tapay-bukvy.js';
import { FATE } from './fate.js';

const { abs, ceil, cos, exp, floor, hypot, max, min, random, sin, sqrt, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k;
const TOP = CAP + 2.4, DEEP = 1.25, PAD = 2.2, GRAINS = 150; // высота с краткой у «Й», толщина буквы вниз, поля вокруг, крупинок в букве
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), ink = ([r, g, b], a = 1) => `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${a})`, toward = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), WHITE = [255, 255, 255], DARK = [10, 12, 18];
// Чья очередь: низ буквы собирается первым и осыпается последним, край рваный, как на телевизоре
const jag = (x, n) => .10 * sin(x * 1.3 + n * 5.1) + .055 * sin(x * 3.7 + n * 1.7) + .035 * sin(x * 8.9 + n * 8.3) + .022 * sin(x * 21.7 + n * 2.9), LETTERS = WORD.map(([k, left], n) => {
  const loops = shape(GLYPH[k]), xs = loops.flat().map(q => q.x), x0 = min(...xs), x1 = max(...xs), y1 = max(...loops.flat().map(q => q.y)), tall = y1 / CAP + .14, grains = []; for (let i = 0; grains.length < GRAINS && i < 6000; i++) { const x = mix(x0, x1, random()), y = random() * y1; if (loops.reduce((s, l) => s !== inside(l, x, y), false)) grains.push({ x, y, q: clamp(y / CAP + jag(x, n), .02, tall - .02) }); }
  return { n, loops, x0, x1, tall, left, mid: (x0 + x1) / 2, at: left + (x0 + x1) / 2 - WIDE / 2, grains: grains.sort((a, b) => a.q - b.q) };
});

export function makeTapayTel(box) {
  const canvas = document.createElement('canvas'), c = canvas.getContext('2d'), glow = document.createElement('i'); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Тапай!'); box.replaceChildren(glow, canvas); box.dataset.all = N; box.dataset.lit = 0;
  let W = 0, H = 0, k = 1, u = 10, color = '', tint = [255, 90, 70], hot = WHITE, made = '', time = 0, count = 0, last = 0, kick = 0, shine = 0; const bits = [], rings = [], beams = [], state = LETTERS.map(() => ({ lvl: 0, s: 0, v: 0, x: 0, vx: 0, y: 0, vy: 0, a: 0, va: 0, flash: 0, full: null, empty: null }));

  /* ---------- буквы заранее, пока жив ---------- */
  function sprite(l, paint) { const s = document.createElement('canvas'), w = l.x1 - l.x0 + PAD * 2, h = TOP + DEEP + PAD * 2; s.width = ceil(w * u * k); s.height = ceil(h * u * k); const g = s.getContext('2d'), z = u * k; g.setTransform(z, 0, 0, -z, (PAD - l.x0) * z, (TOP + PAD) * z); // дальше рисуем в единицах буквы, вверх это плюс
    const path = l.path = new Path2D(), trace = (p, d = 0) => { for (const q of l.loops) { q.forEach((v, i) => p[i ? 'lineTo' : 'moveTo'](v.x - v.nx * d, v.y - v.ny * d)); p.closePath(); } return p; }; trace(path); paint(g, path, trace); return s; }
  // Скруглённый край: каждый кусочек контура светлый или тёмный, смотря куда повёрнут. Свет сверху слева
  function bevel(g, l, path, up, down, wide) { g.save(); g.clip(path, 'evenodd'); g.lineCap = 'round'; for (const [w, a] of [[1, .22], [.62, .34], [.3, .6]]) { g.lineWidth = wide * 2 * w; for (const q of l.loops) for (let i = 0; i < q.length; i++) { const p = q[i], o = q[(i + 1) % q.length], e = p.nx * -.45 + p.ny * .89; g.strokeStyle = e > 0 ? ink(up, a * e) : ink(down, a * -e); g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(o.x, o.y); g.stroke(); } } g.restore(); }
  const side = (g, path, from, to) => { for (let i = 12; i > 0; i--) { g.save(); g.translate(0, -DEEP * i / 12); g.fillStyle = ink(toward(to, from, i / 12)); g.fill(path, 'evenodd'); g.restore(); } };
  function build() {
    hot = toward(tint, WHITE, .72); for (const l of LETTERS) { const s = state[l.n];
      s.full = sprite(l, (g, path, trace) => { g.save(); g.shadowColor = ink(tint, .9); g.shadowBlur = u * k * 1.5; g.fillStyle = ink(tint); g.fill(path, 'evenodd'); g.restore(); side(g, path, toward(tint, DARK, .66), toward(tint, DARK, .42)); const f = g.createLinearGradient(0, CAP, 0, 0); f.addColorStop(0, ink(toward(tint, WHITE, .42))); f.addColorStop(.45, ink(toward(tint, WHITE, .1))); f.addColorStop(1, ink(toward(tint, DARK, .1))); g.fillStyle = f; g.fill(path, 'evenodd');
        bevel(g, l, path, WHITE, toward(tint, DARK, .55), .62); const p = trace(new Path2D(), .5), v = g.createLinearGradient(0, CAP, 0, CAP * .42); v.addColorStop(0, 'rgba(255, 255, 255, .5)'); v.addColorStop(1, 'rgba(255, 255, 255, 0)'); g.save(); g.clip(p, 'evenodd'); g.fillStyle = v; g.fillRect(l.x0, CAP * .42, l.x1 - l.x0, CAP); g.restore(); });
      s.empty = sprite(l, (g, path) => { side(g, path, [22, 26, 35], [32, 37, 49]); const f = g.createLinearGradient(0, CAP, 0, 0); f.addColorStop(0, '#566073'); f.addColorStop(1, '#3d4657'); g.fillStyle = f; g.fill(path, 'evenodd'); bevel(g, l, path, [214, 230, 250], DARK, .5); }); }
  }
  // Размер и цвет: зовём заранее, чтобы первая смерть не ждала картинок
  function ready(now = color) {
    if (!/^#[\da-f]{6}$/i.test(now)) return; color = now; const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; k = min(2, devicePixelRatio || 1); const key = [w, h, k, color].join(); if (key === made) return; made = key; W = w; H = h; canvas.width = round2(w * k); canvas.height = round2(h * k); u = min((w - 28) / (WIDE + 1), (h - 40) / (TOP + DEEP + 5)); tint = rgb(color); build();
  }
  const round2 = v => max(2, Math.round(v)); if (globalThis.ResizeObserver) new ResizeObserver(() => ready()).observe(box);

  /* ---------- удар ---------- */
  const home = l => [W / 2 + l.at * u, H / 2 + (TOP / 2 - .9) * u - l.at * l.at * .0034 * u]; // низ буквы: слово стоит лёгкой дугой, как на телевизоре
  const spark = (x, y, a, v, life, size, col) => bits.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, t: 0, life, size, col, line: true });
  function strike(i, power = 1) { const s = state[i], [x, y] = home(LETTERS[i]); s.flash = 1; s.s = .34 * power; s.v = 0; s.a = (random() < .5 ? -1 : 1) * .12 * power; state.forEach((o, j) => { if (j === i) return; const w = exp(-(abs(j - i) - 1) * .8) * power; o.vx += (j < i ? -1 : 1) * 24 * w; o.vy += 14 * w; o.va += (j < i ? -1 : 1) * 1.6 * w; }); for (let n = 0; n < 16 * power; n++) { const a = n / 16 * PI * 2 + random() * .3; spark(x + cos(a) * 4 * u, y - CAP / 2 * u + sin(a) * 4 * u, a, (26 + random() * 46) * u, .16 + random() * .22, (.12 + random() * .2) * u, hot); } return [x, y - CAP / 2 * u]; }
  // Касание: круг от пальца и луч к букве, в том же кадре
  function tap(x, y, i) { rings.push({ x, y, t: 0 }); if (rings.length > 6) rings.shift(); for (let n = 0; n < 12; n++) spark(x, y, random() * PI * 2, (14 + random() * 40) * u, .18 + random() * .26, (.1 + random() * .2) * u, hot); kick = 1; if (i >= 0) { const to = strike(i); beams.push({ x, y, to, t: 0, seed: random() * 9 }); shine = 1; } }

  // Край, по которому буква осыпается или растёт, раскалён
  function rim(l, s, i) { c.save(); c.scale(u, -u); c.translate(-l.mid, -CAP / 2); c.clip(l.path, 'evenodd'); c.globalCompositeOperation = 'lighter'; c.lineJoin = 'round'; c.beginPath(); for (let j = 0; j <= 48; j++) { const x = l.x0 + (l.x1 - l.x0) * j / 48; c[j ? 'lineTo' : 'moveTo'](x, (s.lvl - jag(x, i)) * CAP); } for (const [w, a] of [[1.7, .22], [.8, .5], [.3, .95]]) { c.lineWidth = w; c.strokeStyle = ink(hot, a); c.stroke(); } c.restore(); }

  /* ---------- кадр ---------- */
  function draw(own, dt) {
    if (!W || !made) { ready(); if (!made) return; } time += dt; const need = FATE.taps, p = own.taps / need * N, full = own.taps >= need - 1e-6, wait = FATE.wait ?? 9, next = full ? -1 : min(N - 1, floor(p + 1e-6)), left = full ? 0 : clamp((own.since / wait - .35) / .65);
    { const lit = ceil(p - 1e-6); if (+box.dataset.lit !== lit) box.dataset.lit = lit; } kick *= exp(-dt * 11); shine *= exp(-dt * 7); glow.style.opacity = (.10 + .34 * p / N + .25 * shine).toFixed(3);
    c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
    for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i]; r.t += dt; const q = r.t / .42; if (q >= 1) { rings.splice(i, 1); continue; } const e = 1 - (1 - q) ** 3, R = (2 + 15 * e) * u, a = (1 - q) ** 2; const g = c.createRadialGradient(r.x, r.y, R * .2, r.x, r.y, R); g.addColorStop(0, ink(tint, 0)); g.addColorStop(.72, ink(tint, .28 * a)); g.addColorStop(.92, ink(hot, .75 * a)); g.addColorStop(1, ink(hot, 0)); c.fillStyle = g; c.beginPath(); c.arc(r.x, r.y, R, 0, 7); c.fill(); }
    LETTERS.forEach((l, i) => {
      const s = state[i], f = clamp(p - i), tall = l.tall, goal = f * tall, was = s.lvl; s.lvl = goal > s.lvl ? min(goal, s.lvl + (goal - s.lvl) * (1 - exp(-dt * 26)) + dt * 2) : max(goal, s.lvl - 11 * dt); s.flash *= exp(-dt * 11);
      if (s.lvl < was) for (const g of l.grains) if (g.q >= s.lvl && g.q < was) { const [hx, hy] = home(l); bits.push({ x: hx + (g.x - l.mid) * u, y: hy - g.y * u, vx: (random() - .5) * 9 * u, vy: (random() * -7) * u, t: 0, life: .4 + random() * .4, size: (.16 + random() * .3) * u, col: random() < .35 ? hot : tint, line: false }); }
      for (const [q, v, stiff, damp] of [['s', 'v', 560, 21], ['x', 'vx', 300, 18], ['y', 'vy', 300, 16], ['a', 'va', 280, 15]]) { let h = dt; while (h > 1e-6) { const d = min(h, 1 / 240); s[v] += (-s[q] * stiff - s[v] * damp) * d; s[q] += s[v] * d; h -= d; } }
      const beat = i === next ? max(0, sin(time * 7.5)) ** 2 : 0, shake = f > 0 && !full ? left * (p - i <= 1 ? 1 : .35) : 0, sag = f > 0 && f < 1 && goal <= s.lvl ? 1 - f : 0, [hx, hy] = home(l), z = 1 + s.s + beat * .045 + (full ? .03 + .03 * sin(time * 22 + i) : 0);
      c.setTransform(k, 0, 0, k, 0, 0); c.translate(hx + (s.x + sin(time * 61 + i * 2.1) * .2 * shake) * u, hy - CAP / 2 * u + (s.y + sin(time * 74 + i * 4) * .14 * shake + sag * .4 - sin(time * 2.1 - i * .7) * .16) * u); c.rotate(-l.at * .0064 + s.a + sag * .06 * (i & 1 ? 1 : -1)); c.scale(z, z); const ox = -(l.mid - l.x0 + PAD) * u, oy = -(TOP + PAD - CAP / 2) * u, sw = s.full.width / k, sh = s.full.height / k;
      if (s.lvl < tall - .01) c.drawImage(s.empty, ox, oy, sw, sh); if (beat && s.lvl < .3) { c.globalAlpha = beat * .5; c.drawImage(s.full, ox, oy, sw, sh); c.globalAlpha = 1; }
      if (s.lvl > .01) { const whole = s.lvl >= tall - .01; if (!whole) { const teeth = 72, a = l.x0 - PAD, w = l.x1 - l.x0 + PAD * 2; c.save(); c.beginPath(); c.moveTo(ox, 60 * u); for (let j = 0; j <= teeth; j++) { const x = a + w * j / teeth; c.lineTo((x - l.mid) * u, (CAP / 2 - (s.lvl - jag(x, i)) * CAP) * u); } c.lineTo(-ox, 60 * u); c.closePath(); c.clip(); } c.drawImage(s.full, ox, oy, sw, sh); if (!whole) { rim(l, s, i); c.restore(); } }
      const lamp = s.flash * .85 + (full ? .22 + .18 * sin(time * 22 + i) : 0); if (lamp > .02) { c.globalAlpha = min(1, lamp); c.globalCompositeOperation = 'lighter'; c.drawImage(s.full, ox, oy, sw, sh); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; }
    }); c.setTransform(k, 0, 0, k, 0, 0); c.globalCompositeOperation = 'lighter';
    for (let i = beams.length - 1; i >= 0; i--) { const b = beams[i]; b.t += dt; const q = b.t / .16; if (q >= 1) { beams.splice(i, 1); continue; } const [tx, ty] = b.to, dx = tx - b.x, dy = ty - b.y, len = hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len; for (const [w, col, a] of [[1.5, tint, .35], [.5, hot, .9]]) { c.strokeStyle = ink(col, a * (1 - q)); c.lineWidth = w * u * (1 - q * .6); c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(b.x, b.y); for (let j = 1; j < 7; j++) { const t = j / 7, o = sin(j * 2.4 + b.seed) * 1.3 * u * sin(PI * t); c.lineTo(b.x + dx * t + nx * o, b.y + dy * t + ny * o); } c.lineTo(tx, ty); c.stroke(); } }
    c.globalCompositeOperation = 'source-over'; c.lineCap = 'round'; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.t += dt; const q = b.t / b.life; if (q >= 1) { bits[i] = bits.at(-1); bits.pop(); continue; } if (b.line) { const v = exp(-dt * 6); b.vx *= v; b.vy *= v; } else b.vy += 95 * u * dt; b.x += b.vx * dt; b.y += b.vy * dt; c.globalAlpha = 1 - q * q; if (b.line) { c.strokeStyle = ink(b.col); c.lineWidth = b.size * (1 - q * .7); c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * .03, b.y - b.vy * .03); c.stroke(); } else { c.fillStyle = ink(b.col); const z = b.size * (1 - q * .5); c.fillRect(b.x - z / 2, b.y - z / 2, z, z); } } c.globalAlpha = 1;
  }
  // Новая смерть: всё пусто
  function reset() { bits.length = rings.length = beams.length = 0; kick = shine = 0; for (const s of state) { s.lvl = s.s = s.v = s.x = s.vx = s.y = s.vy = s.a = s.va = s.flash = 0; } box.dataset.lit = 0; }
  return { ready, reset, draw, tap(x, y, own) { const p = own.taps / FATE.taps * N; tap(x - box.offsetLeft, y - box.offsetTop, clamp(ceil(p - 1e-6) - 1, 0, N - 1)); } };
}
