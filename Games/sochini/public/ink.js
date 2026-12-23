// Неон: рисунки игроков и слова запекаются в картинки, а шейдер зажигает их цветом.
// Каналы картинки: красный сердцевина линии, зелёный ореол, синий очередь (чтобы рисунок загорался линия за линией),
// прозрачность это тело: тёмная заливка внутри контура, без неё рисунок терялся бы на фоне колец.
import * as T from './lib/three.js';
import { syllables } from './grammar.js';

export const DISPLAY = '"Unbounded"', TEXT = '"Golos Text"';
const LONG = 448, PAD = 44;

const vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragmentShader = `varying vec2 v;uniform sampler2D map;uniform vec3 color;uniform float power,reveal,time,boil,flash,body,fade,hot;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){
  vec2 uv=v;
  if(boil>0.){float k=mod(floor(time*7.),64.);uv+=boil*(vec2(n(v*7.+k*3.1),n(v*7.+17.+k*1.7))-.5);}
  vec4 t=texture2D(map,uv);
  float on=reveal>=1.?1.:smoothstep(t.b-.015,t.b+.015,reveal*1.03),tip=reveal>=1.?0.:exp(-abs(reveal*1.03-t.b)*30.)*step(.001,reveal);
  float core=t.r*on,halo=t.g*on;
  vec3 c=color*(halo*halo*.5+halo*.32)+mix(color,vec3(1.),hot)*core*1.35+vec3(1.)*tip*t.r*3.;
  float a=max(t.a*body*smoothstep(0.,.35,on),core*.9);
  c+=color*t.a*body*.045*on;
  c=mix(c,vec3(1.5)*max(core,t.a*.8),flash);
  gl_FragColor=vec4(c*power,a)*fade;
}`;
const geometry = new T.PlaneGeometry(1, 1), clock = { value: 0 }, wobble = { value: 1 };
// Часы дрожания общие для всех линий. В спокойном режиме линии не дрожат
export const inkTime = t => { clock.value = t; }, stillInk = () => { wobble.value = 0; };
export function inkMaterial(map, color = '#fff', o = {}) {
  return new T.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, side: T.DoubleSide,
    uniforms: { map: { value: map }, color: { value: new T.Color(color) }, power: { value: o.power ?? 1.25 }, reveal: { value: o.reveal ?? 1 }, time: clock, boil: { value: (o.boil ?? .011) * wobble.value }, flash: { value: 0 }, body: { value: o.body ?? .82 }, fade: { value: 1 }, hot: { value: o.hot ?? .66 } } });
}
export const inkMesh = (map, color, o) => new T.Mesh(geometry, inkMaterial(map, color, o));

const canvas = document.createElement('canvas'), c = canvas.getContext('2d', { willReadFrequently: true });
function sheet(w, h) { canvas.width = Math.ceil(w); canvas.height = Math.ceil(h); c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height); c.globalCompositeOperation = 'lighten'; c.lineCap = c.lineJoin = 'round'; }
// Ореол: тень от линии, нарисованной далеко за краем
function halo(paint, blur, level = 255) { c.save(); c.shadowColor = `rgb(0,${level},0)`; c.shadowBlur = blur; c.shadowOffsetX = canvas.width * 2; c.translate(-canvas.width * 2, 0); c.strokeStyle = c.fillStyle = '#000'; paint(); c.restore(); }
function texture(mask) {
  const w = canvas.width, h = canvas.height, data = c.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const from = ((h - 1 - y) * w + x) * 4, to = (y * w + x) * 4; out[to] = data[from]; out[to + 1] = data[from + 1]; out[to + 2] = data[from + 2]; out[to + 3] = mask ? mask(x, h - 1 - y) : 0; }
  const t = new T.DataTexture(out, w, h, T.RGBAFormat); t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Что внутри контура: заливаем лист снаружи, а куда заливка не дошла, то и есть тело
function inside(w, h, paint) {
  const k = 4, W = Math.ceil(w / k) + 2, H = Math.ceil(h / k) + 2, small = document.createElement('canvas'); small.width = W; small.height = H; const s = small.getContext('2d', { willReadFrequently: true }); s.lineCap = s.lineJoin = 'round'; s.setTransform(1 / k, 0, 0, 1 / k, 1, 1); paint(s); const d = s.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H), stack = [0];
  while (stack.length) { const i = stack.pop(); if (out[i] || d[i * 4 + 3] > 90) continue; out[i] = 1; const x = i % W, y = (i / W) | 0; if (x) stack.push(i - 1); if (x < W - 1) stack.push(i + 1); if (y) stack.push(i - W); if (y < H - 1) stack.push(i + W); }
  const at = (x, y) => out[Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x))] ? 0 : 255;
  return (px, py) => { const x = px / k + .5, y = py / k + .5, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
}

// Гладкая линия по точкам с телефона
export function trace(ctx, l, X, Y) { ctx.beginPath(); ctx.moveTo(X(l[0][0]), Y(l[0][1])); if (l.length < 3) { const b = l[1] ?? l[0]; ctx.lineTo(X(b[0]) + .01, Y(b[1])); } else { for (let i = 1; i < l.length - 1; i++) ctx.quadraticCurveTo(X(l[i][0]), Y(l[i][1]), X((l[i][0] + l[i + 1][0]) / 2), Y((l[i][1] + l[i + 1][1]) / 2)); const z = l.at(-1); ctx.lineTo(X(z[0]), Y(z[1])); } ctx.stroke(); }

// Рисунок. Возвращает картинку и размеры: high = 1 у самой длинной стороны вместе с полями
export function bakeLines(source, { width = 11, long = LONG } = {}) {
  const lines = source.filter(l => l?.length); let x0 = 9, y0 = 9, x1 = -9, y1 = -9; for (const l of lines) for (const [x, y] of l) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } if (!lines.length) { x0 = y0 = -.5; x1 = y1 = .5; }
  const span = Math.max(x1 - x0, y1 - y0, .25), k = (long - 2 * PAD) / span, W = Math.max(150, (x1 - x0) * k + 2 * PAD), H = Math.max(110, (y1 - y0) * k + 2 * PAD), X = x => (x - (x0 + x1) / 2) * k + W / 2, Y = y => H - PAD - (y1 - y) * k; sheet(W, H);
  const all = ctx => { for (const l of lines) trace(ctx, l, X, Y); }; c.lineWidth = width * 1.3; halo(() => all(c), 42, 210); halo(() => all(c), 15, 255);
  c.lineWidth = width; c.strokeStyle = '#f00'; all(c);
  // Очередь: каждая линия делится на куски, у каждого свой номер
  const total = lines.reduce((n, l) => n + l.length + 4, 0) || 1; let at = 0; c.lineWidth = width * 5; for (const l of lines) { const step = Math.max(1, Math.ceil(l.length / 24)); for (let i = 0; i < l.length; i += step) { c.strokeStyle = `rgb(0,0,${Math.round(250 * (at + i) / total)})`; trace(c, l.slice(i, i + step + 1), X, Y); } at += l.length + 4; }
  const mask = inside(canvas.width, canvas.height, s => { s.strokeStyle = '#fff'; s.lineWidth = width * 1.9; all(s); }); return { map: texture(mask), w: canvas.width / long, h: canvas.height / long, foot: PAD / long, lines };
}

/* ---------- слова ---------- */
// Длинное слово в две строки: по пробелу, дефису или слогам
export function split(text, room = 9) { const s = [...text]; if (s.length <= room) return [text]; const mid = text.length / 2; let best = null; for (let i = 1; i < text.length - 1; i++) if (text[i] === ' ' || text[i] === '-') { if (best === null || Math.abs(i - mid) < Math.abs(best - mid)) best = i; } if (best !== null) return [text.slice(0, best + (text[best] === '-' ? 1 : 0)), text.slice(best + 1)]; const parts = syllables(text); if (parts.length < 2) return [text]; let a = ''; while (parts.length > 1 && a.length + parts[0].length <= mid + 1) a += parts.shift(); return a ? [a + '-', parts.join('')] : [text]; }
const FONT = 92;
// tube: только контур букв, как у вывески из трубок. face: слово с глазами и ногами, герой того, кто не рисовал
export function bakeWord(text, { tube = false, face = false, rows = [text], font = DISPLAY, weight = 800, align = 'center' } = {}) {
  c.font = `${weight} ${FONT}px ${font}`; const wide = Math.max(...rows.map(r => c.measureText(r).width), face ? 150 : 40), line = FONT * 1.12, up = face ? 104 : 0, down = face ? 78 : 0, k = Math.min(1, 1900 / (wide + 2 * PAD)), W = (wide + 2 * PAD) * k, H = (rows.length * line + 2 * PAD + up + down) * k; sheet(W, H); c.font = `${weight} ${FONT}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; const cx = wide / 2 + PAD, x = align === 'center' ? cx : PAD, y = i => PAD + up + line * (i + .52);
  const text_ = how => rows.forEach((r, i) => how(r, x, y(i))), base = PAD + up + rows.length * line, legs = () => { if (!face) return; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(cx + s * 34, base - 8); c.lineTo(cx + s * 34, base + down - 14); c.lineTo(cx + s * 62, base + down - 14); c.stroke(); } }, eyes = r => { if (!face) return; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * 38, PAD + 50, 31, 0, 7); c.stroke(); c.beginPath(); c.arc(cx + s * 38 + 9, PAD + 56, r, 0, 7); c.fill(); c.beginPath(); c.moveTo(cx + s * 30, PAD + 82); c.lineTo(cx + s * 24, PAD + 112); c.stroke(); } };
  const put = f => { c.save(); c.scale(k, k); f(); c.restore(); }; c.lineWidth = tube ? 9 : 5;
  const glow = () => { c.lineWidth = tube ? 10 : 12; text_((r, a, b) => c.strokeText(r, a, b)); if (!tube) text_((r, a, b) => c.fillText(r, a, b)); c.lineWidth = 12; legs(); eyes(13); }; halo(() => { c.scale(k, k); glow(); }, 40, 200); halo(() => { c.scale(k, k); glow(); }, 14, 255);
  put(() => { c.strokeStyle = '#f00'; c.fillStyle = tube ? 'rgb(46,0,0)' : '#f00'; text_((r, a, b) => c.fillText(r, a, b)); if (tube) { c.lineWidth = 6.5; text_((r, a, b) => c.strokeText(r, a, b)); } c.fillStyle = '#f00'; c.lineWidth = 10; legs(); eyes(13); });
  const g = c.createLinearGradient(0, 0, canvas.width, canvas.height * .12); g.addColorStop(0, 'rgb(0,0,0)'); g.addColorStop(1, 'rgb(0,0,250)'); c.fillStyle = g; c.fillRect(0, 0, canvas.width, canvas.height);
  const W2 = canvas.width, H2 = canvas.height, soft = document.createElement('canvas'), q = 4; soft.width = Math.ceil(W2 / q); soft.height = Math.ceil(H2 / q); const s = soft.getContext('2d', { willReadFrequently: true }); s.scale(k / q, k / q); s.font = c.font; s.textAlign = align; s.textBaseline = 'middle'; s.lineJoin = 'round'; s.fillStyle = s.strokeStyle = '#fff'; s.shadowColor = '#fff'; s.shadowBlur = 4; s.lineWidth = 26; rows.forEach((r, i) => { s.strokeText(r, x, y(i)); s.fillText(r, x, y(i)); }); if (face) for (const z of [-1, 1]) { s.beginPath(); s.arc(cx + z * 38, PAD + 50, 34, 0, 7); s.fill(); }
  const d = s.getImageData(0, 0, soft.width, soft.height).data, w = soft.width, h = soft.height; return { map: texture((px, py) => d[(Math.min(h - 1, (py / q) | 0) * w + Math.min(w - 1, (px / q) | 0)) * 4 + 3]), w: canvas.width / LONG, h: canvas.height / LONG, foot: (face ? PAD + 10 : PAD) * k / LONG, em: FONT * k / LONG };
}

/* ---------- лист, на котором рисуют прямо сейчас ---------- */
export function livePaper(side = 320) {
  const el = document.createElement('canvas'); el.width = el.height = side; const x = el.getContext('2d'), map = new T.CanvasTexture(el); map.colorSpace = T.NoColorSpace; map.generateMipmaps = false; map.minFilter = T.LinearFilter; const P = v => (v * .47 + .5) * side; let done = [], ref = null;
  const clear = () => { x.globalCompositeOperation = 'source-over'; x.fillStyle = '#000'; x.fillRect(0, 0, side, side); x.globalCompositeOperation = 'lighten'; x.lineCap = x.lineJoin = 'round'; done = []; map.needsUpdate = true; }; clear();
  return { map, clear, sync(lines) {
    if (lines !== ref || lines.length < done.length) { clear(); ref = lines; } let fresh = false; lines.forEach((l, i) => { const from = done[i] ?? 0; if (l.length <= from) return; fresh = true; const part = l.slice(Math.max(0, from - 1)); for (const [w, color] of [[26, 'rgb(0,42,0)'], [17, 'rgb(0,95,0)'], [10, 'rgb(0,190,0)'], [5.5, 'rgb(255,120,0)']]) { x.lineWidth = w * side / 320; x.strokeStyle = color; x.beginPath(); x.moveTo(P(part[0][0]), P(part[0][1])); for (const p of part) x.lineTo(P(p[0]) + .01, P(p[1])); x.stroke(); } done[i] = l.length; }); if (fresh) map.needsUpdate = true; return fresh;
  }, dispose: () => map.dispose() };
}
