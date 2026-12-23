// Общее для экранов: время без часов браузера, картинки в rem, движение, счётчики цифрами, строки рисованных букв. Единица: точка макета 1920×1080.
import { sheet, clamp, hash, mix } from './hud-relief.js';
import * as art from './hud-art.js';
import * as props from './hud-props.js';

export { clamp, hash, mix };
export const lerp = (a, b, t) => a + (b - a) * t, smooth = t => (t = clamp(t), t * t * (3 - 2 * t)), out3 = t => 1 - (1 - clamp(t)) ** 3, in3 = t => clamp(t) ** 3;
export const back = (t, k = 1.9) => { t = clamp(t) - 1; return 1 + (k + 1) * t * t * t + k * t * t; }; // чуть перелетает и садится
export const plural = (n, [one, few, many]) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? many : b === 1 ? one : b > 1 && b < 5 ? few : many; };
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export class Spring { // тянется к цели и пружинит
  constructor(v = 0, stiff = 170, damp = 16) { this.v = this.to = v; this.s = 0; this.stiff = stiff; this.damp = damp; }
  tick(dt) { for (let n = Math.ceil(dt / .008), h = dt / (n || 1); n > 0; n--) { this.s += ((this.to - this.v) * this.stiff - this.s * this.damp) * h; this.v += this.s * h; } return this.v; }
  kick(s) { this.s += s; }
}

export function createKit(root, calm) {
  const kit = { calm, t: 0, W: 1920, H: 1080, u: 1, k: 1 }, made = new Map(), jobs = [];
  // Лепка по кусочку за кадр, чтобы экран открывался без рывка. Чего на экране уже нет, то не лепим
  kit.later = (run, el) => jobs.push({ run, el }); kit.work = (ms = 5) => { const from = performance.now(); while (jobs.length) { const j = jobs.shift(); if (j.el && !j.el.isConnected && ms < 1e3) continue; j.run(); if (performance.now() - from > ms) break; } };
  kit.measure = () => { const u = Math.min(innerWidth / 1920, innerHeight / 1080) || 1; kit.u = u; kit.W = innerWidth / u; kit.H = innerHeight / u; };
  kit.measure(); kit.k = clamp(kit.u * (globalThis.devicePixelRatio || 1), .7, 1.25); // 4K лепим на четверть крупнее макета: дальше разницы с дивана не видно, а ждать дольше

  kit.box = (cls, parent = root, text) => { const el = document.createElement('div'); if (cls) el.className = cls; if (text !== undefined) el.textContent = text; parent?.append(el); return el; };
  // Картинка w×h единиц, середина в точке, куда её поставит move
  kit.pic = (el, w, h, parent, cls) => { if (cls) el.className = cls; Object.assign(el.style, { width: `${w / 10}rem`, height: `${h / 10}rem`, margin: `${-h / 20}rem 0 0 ${-w / 20}rem` }); parent?.append(el); return el; };
  kit.copy = el => { const c = sheet(el.width, el.height); c.getContext('2d').drawImage(el, 0, 0); return c; };
  kit.once = (key, make) => { if (!made.has(key)) made.set(key, make()); return made.get(key); };
  kit.move = (el, x, y, s = 1, r = 0, sy = s) => { const u = kit.u, v = `translate(${(x * u).toFixed(1)}px,${(y * u).toFixed(1)}px)${r ? ` rotate(${r.toFixed(2)}deg)` : ''}${s !== 1 || sy !== 1 ? ` scale(${s.toFixed(3)},${sy.toFixed(3)})` : ''}`; if (el.$m !== v) el.style.transform = el.$m = v; };
  kit.fade = (el, a) => { a = clamp(a); const v = a.toFixed(2); if (el.$a !== v) { el.$a = v; el.style.opacity = v; el.style.visibility = a < .01 ? 'hidden' : ''; } };
  kit.text = (el, s) => { if (el.$s !== s) el.textContent = el.$s = s; };

  // Строка рисованных букв вокруг своей середины. Длинная ужимается, а с lines: 2 сначала ломается по пробелу
  kit.title = (text, parent, { size = 100, max = 1500, lines = 1, ...o } = {}) => {
    const full = art.widthOf(text, size); let rows = [text]; if (lines > 1 && full > max) { const w = text.split(' '); let best = null; for (let i = 1; i < w.length; i++) { const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), m = Math.max(art.widthOf(a, size), art.widthOf(b, size)); if (!best || m < best.m) best = { m, rows: [a, b] }; } if (best) rows = best.rows; }
    size = Math.min(size, size * max / Math.max(...rows.map(r => art.widthOf(r, size)))); const list = [];
    rows.forEach((row, j) => { const w = art.word(row, { size, k: size < 60 ? kit.k * 1.4 : kit.k, seed: j * 17 + 3, ...o }); for (const q of w.list) { const c = sheet(1, 1), put = () => { const e = q.bake(); c.width = e.width; c.height = e.height; c.getContext('2d').drawImage(e, 0, 0); }; kit.pic(c, q.w, q.h, parent); if (q.has()) put(); else kit.later(put, c); list.push({ el: c, x: q.x + q.w / 2 - w.w / 2, y: q.y + q.h / 2 + size / 2 + (j - (rows.length - 1) / 2) * size * 1.42, tilt: q.tilt, w: q.w, i: list.length, n: 0 }); } });
    for (const q of list) q.n = list.length; return { list, size, w: Math.max(...rows.map(r => art.widthOf(r, size))), h: size * (1 + (rows.length - 1) * 1.42) };
  };
  // Число рисованными цифрами: при смене меняется только картинка цифры
  kit.counter = (parent, { size = 60, paint = 'sun', align = 0 } = {}) => {
    const REF = 100, z = size / REF, set = kit.once(`цифры ${paint}`, () => [...'0123456789:'].map((ch, i) => { const q = art.letter(ch, { size: REF, k: kit.k, paint, seed: i + 2, wild: .5, deep: .12, rim: .07 }); return { ...q, el: q.bake() }; })), cells = [], gap = size * .06; let shown = null;
    return { w: 0, set(v) { v = String(v); if (v === shown) return false; shown = v; let x = 0; const seats = [...v].map(ch => { const q = set[ch === ':' ? 10 : +ch], at = x; x += q.step * z + gap; return { q, at }; }); this.w = x - gap;
      seats.forEach(({ q, at }, i) => { let c = cells[i]; if (!c) { c = cells[i] = sheet(1, 1); c.className = 'pic'; parent.append(c); } c.width = q.el.width; c.height = q.el.height; c.getContext('2d').drawImage(q.el, 0, 0); c.hidden = false; Object.assign(c.style, { width: `${q.w * z / 10}rem`, height: `${q.h * z / 10}rem`, left: `${(at - q.pad * z - this.w * align) / 10}rem`, top: `${(size / 2 - q.base * z) / 10}rem` }); }); for (let i = seats.length; i < cells.length; i++) cells[i].hidden = true; return true; } };
  };
  // Лента с именем
  kit.ribbon = (text, color, parent, o = {}) => { const q = kit.once(`лента ${text} ${color} ${JSON.stringify(o)}`, () => props.ribbon(text, color, { k: kit.k, ...o })), el = kit.pic(kit.copy(q.el), q.w, q.h, parent); el.$w = q.w; el.$h = q.h; return el; };
  // Струна через весь экран: провисает там, где на неё сели, и дрожит
  kit.string = (parent, { gold = '#ffce5a', wide = 7 } = {}) => {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'string'); const lines = [['#1c0b38', wide + 5, 1], ['#9a4a1c', wide, 0], [gold, wide * .62, -wide * .12], ['#fffbe0', wide * .22, -wide * .3]].map(([c, w, dy]) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('fill', 'none'); p.setAttribute('stroke', c); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('transform', `translate(0 ${dy})`); svg.append(p); return p; }); parent.append(svg);
    const hits = []; return { svg, hit(x, power) { hits.push({ x, power, t: 0 }); if (hits.length > 14) hits.shift(); }, at(x) { let y = 0; for (const h of hits) { const d = Math.abs(x - h.x) / 150; y += h.power * Math.exp(-h.t * 5.5) * Math.cos(h.t * 34) * Math.exp(-d * d); } return y; },
      draw(dt, x0, x1, y, shake = 0) { for (const h of hits) h.t += dt; const n = 44; let d = ''; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), e = Math.sin(i / n * Math.PI); d += `${i ? 'L' : 'M'}${x.toFixed(0)} ${(y + this.at(x) + shake * e * Math.sin(i * 1.3 + kit.t * 40)).toFixed(1)}`; } if (svg.$d !== d) { svg.$d = d; for (const p of lines) p.setAttribute('d', d); } const box = `${-kit.W / 2} ${-kit.H / 2} ${kit.W} ${kit.H}`; if (svg.$b !== box) { svg.$b = box; svg.setAttribute('viewBox', box); } } };
  };
  return kit;
}
