// Неон: рисунки игроков и слова запекаются в картинки, а шейдер зажигает их цветом.
// Каналы картинки: красный сердцевина линии, зелёный ореол, синий очередь (чтобы рисунок загорался линия за линией),
// прозрачность это тело: тёмная заливка внутри контура, без неё рисунок терялся бы на фоне колец.
import * as T from './lib/three.js';
import { syllables } from './grammar.js';

export const DISPLAY = '"Unbounded"',
  TEXT = '"Golos Text"';
const LONG = 448,
  PAD = 44;

const vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const fragmentShader = `varying vec2 v;uniform sampler2D map;uniform vec3 color;uniform float power,reveal,time,boil,wobble,flash,body,fade,hot,glow,fill;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){
  vec2 uv=v;
  if(boil*wobble>0.){float k=mod(floor(time*7.),64.);uv+=boil*(vec2(n(v*7.+k*3.1),n(v*7.+17.+k*1.7))-.5);}
  vec4 t=texture2D(map,uv);
  float on=reveal>=1.?1.:smoothstep(t.b-.015,t.b+.015,reveal*1.03),tip=reveal>=1.?0.:exp(-abs(reveal*1.03-t.b)*30.)*step(.001,reveal);
  float core=t.r*on,halo=t.g*on,cover=t.a*smoothstep(0.,.35,on);
  // Линия ещё не зажглась, а свет соседних уже есть: берём его вокруг, иначе на её месте тёмное пятно
  if(on<1.){float g=0.,b=0.;for(int i=0;i<12;i++){float a=float(i)*2.4,r=.03+.006*float(i);vec4 q=texture2D(map,uv+r*vec2(cos(a),sin(a)));float k=smoothstep(q.b-.015,q.b+.015,reveal*1.03)*(1.-q.r);g+=q.g*k;b+=q.a*k;}halo=max(halo,g/12.);cover=max(cover,t.a*b/12.);}
  vec3 c=color*(halo*halo*.42+halo*.26)*glow+mix(color,vec3(1.),hot)*core*.98+vec3(1.)*tip*t.r*3.;
  float a=max(cover*body,core*.9);
  c+=color*cover*(body*.045+fill);
  c=mix(c,vec3(1.5)*max(core,t.a*.8*min(1.,body)),flash);
  gl_FragColor=vec4(c*power,a)*fade;
}`;
const geometry = new T.PlaneGeometry(1, 1),
  clock = { value: 0 },
  wobble = { value: 1 };
// Часы дрожания общие для всех линий. В спокойном режиме линии не дрожат
export const inkTime = t => {
    clock.value = t;
  },
  stillInk = on => {
    wobble.value = on ? 0 : 1;
  };
export function inkMaterial(map, color = '#fff', o = {}) {
  return new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
    side: T.DoubleSide,
    uniforms: {
      map: { value: map },
      color: { value: new T.Color(color) },
      power: { value: o.power ?? 1.25 },
      reveal: { value: o.reveal ?? 1 },
      time: clock,
      wobble,
      boil: { value: o.boil ?? 0.011 },
      flash: { value: 0 },
      body: { value: o.body ?? 0.82 },
      fade: { value: 1 },
      hot: { value: o.hot ?? 0.6 },
      glow: { value: o.glow ?? 1 },
      fill: { value: o.fill ?? 0 },
    },
  });
}
export const inkMesh = (map, color, o) => new T.Mesh(geometry, inkMaterial(map, color, o));

const canvas = document.createElement('canvas'),
  c = canvas.getContext('2d', { willReadFrequently: true });
function sheet(w, h) {
  canvas.width = Math.ceil(w);
  canvas.height = Math.ceil(h);
  c.fillStyle = '#000';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = 'lighten';
  c.lineCap = c.lineJoin = 'round';
}
// Ореол: тень от линии, нарисованной далеко за краем. Размытому подробности не нужны, поэтому он печётся на уменьшенном
// листе и потом растягивается: выходит то же самое, но в несколько раз быстрее
const misty = document.createElement('canvas'),
  m = misty.getContext('2d', { willReadFrequently: true });
function halo(blur, level, paint) {
  const q = Math.min(4, blur / 7),
    w = Math.ceil(canvas.width / q),
    h = Math.ceil(canvas.height / q);
  misty.width = w;
  misty.height = h;
  m.lineCap = m.lineJoin = 'round';
  m.shadowColor = `rgb(0,${level},0)`;
  m.shadowBlur = blur / q;
  m.shadowOffsetX = w * 2;
  m.strokeStyle = m.fillStyle = '#000';
  m.setTransform(1 / q, 0, 0, 1 / q, -w * 2, 0);
  paint(m);
  c.drawImage(misty, 0, 0, w * q, h * q);
}
// body: маленький холст с телом рисунка, он растягивается на весь лист. off: на сколько его клеток лист сдвинут внутрь
const cover = document.createElement('canvas'),
  over = cover.getContext('2d', { willReadFrequently: true });
const pixels = (ctx, w, h) => new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
function texture(body, k, off = 0) {
  const w = canvas.width,
    h = canvas.height;
  cover.width = w;
  cover.height = h;
  over.drawImage(body, -off * k, -off * k, body.width * k, body.height * k);
  const from = pixels(c, w, h),
    mask = pixels(over, w, h),
    out = new Uint32Array(w * h);
  // Цвет из рисунка, прозрачность из тела. Для видеокарты строки идут снизу вверх
  for (let y = 0; y < h; y++) for (let a = (h - 1 - y) * w, b = y * w, end = a + w; a < end; a++, b++) out[b] = (from[a] & 0xffffff) | (mask[a] & 0xff000000);
  const t = new T.DataTexture(new Uint8Array(out.buffer), w, h, T.RGBAFormat);
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// Что внутри контура: заливаем лист снаружи, а куда заливка не дошла, то и есть тело
function inside(w, h, paint) {
  const k = 4,
    W = Math.ceil(w / k) + 2,
    H = Math.ceil(h / k) + 2,
    small = document.createElement('canvas');
  small.width = W;
  small.height = H;
  const s = small.getContext('2d', { willReadFrequently: true });
  s.lineCap = s.lineJoin = 'round';
  s.setTransform(1 / k, 0, 0, 1 / k, 1, 1);
  paint(s);
  const d = s.getImageData(0, 0, W, H).data,
    out = new Uint8Array(W * H),
    stack = [0];
  while (stack.length) {
    const i = stack.pop();
    if (out[i] || d[i * 4 + 3] > 90) continue;
    out[i] = 1;
    const x = i % W,
      y = (i / W) | 0;
    if (x) stack.push(i - 1);
    if (x < W - 1) stack.push(i + 1);
    if (y) stack.push(i - W);
    if (y < H - 1) stack.push(i + W);
  }
  const body = s.createImageData(W, H);
  for (let i = 0; i < out.length; i++) body.data[i * 4 + 3] = out[i] || out[i - 1] || out[i + 1] || out[i - W] || out[i + W] ? d[i * 4 + 3] : 255; // край не ступеньками, а как у самой линии
  s.putImageData(body, 0, 0);
  return [small, k, 1];
}

// Гладкая линия по точкам с телефона
export function trace(ctx, l, X, Y) {
  ctx.beginPath();
  ctx.moveTo(X(l[0][0]), Y(l[0][1]));
  if (l.length < 3) {
    const b = l[1] ?? l[0];
    ctx.lineTo(X(b[0]) + 0.01, Y(b[1]));
  } else {
    for (let i = 1; i < l.length - 1; i++) ctx.quadraticCurveTo(X(l[i][0]), Y(l[i][1]), X((l[i][0] + l[i + 1][0]) / 2), Y((l[i][1] + l[i + 1][1]) / 2));
    const z = l.at(-1);
    ctx.lineTo(X(z[0]), Y(z[1]));
  }
  ctx.stroke();
}

// Рисунок. Возвращает картинку и размеры: high = 1 у самой длинной стороны вместе с полями
// zoom: во сколько раз картинка подробнее обычной. С ним растут и линия, и ореол, и поля
export function bakeLines(source, { width = 11, zoom = 1, long = LONG * zoom } = {}) {
  const pad = PAD * zoom;
  width *= zoom;
  const lines = source.filter(l => l?.length);
  let x0 = 9,
    y0 = 9,
    x1 = -9,
    y1 = -9;
  for (const l of lines)
    for (const [x, y] of l) {
      x0 = Math.min(x0, x);
      y0 = Math.min(y0, y);
      x1 = Math.max(x1, x);
      y1 = Math.max(y1, y);
    }
  if (!lines.length) {
    x0 = y0 = -0.5;
    x1 = y1 = 0.5;
  }
  const span = Math.max(x1 - x0, y1 - y0, 0.25),
    k = (long - 2 * pad) / span,
    W = Math.max(150 * zoom, (x1 - x0) * k + 2 * pad),
    H = Math.max(110 * zoom, (y1 - y0) * k + 2 * pad),
    X = x => (x - (x0 + x1) / 2) * k + W / 2,
    Y = y => H - pad - (y1 - y) * k;
  sheet(W, H);
  const all = ctx => {
    for (const l of lines) trace(ctx, l, X, Y);
  };
  const light = ctx => {
    ctx.lineWidth = width * 1.3;
    all(ctx);
  };
  halo(42 * zoom, 210, light);
  halo(15 * zoom, 255, light);
  c.lineWidth = width;
  c.strokeStyle = '#f00';
  all(c);
  // Очередь: каждая линия делится на куски, у каждого свой номер
  const total = lines.reduce((n, l) => n + l.length + 4, 0) || 1;
  let at = 0;
  c.lineWidth = width * 5;
  for (const l of lines) {
    const step = Math.max(1, Math.ceil(l.length / 24));
    for (let i = 0; i < l.length; i += step) {
      c.strokeStyle = `rgb(0,0,${Math.round((250 * (at + i)) / total)})`;
      trace(c, l.slice(i, i + step + 1), X, Y);
    }
    at += l.length + 4;
  }
  const mask = inside(canvas.width, canvas.height, s => {
    s.strokeStyle = '#fff';
    s.lineWidth = width * 1.9;
    all(s);
  });
  return { map: texture(...mask), w: canvas.width / long, h: canvas.height / long, foot: pad / long, lines };
}

/* ---------- слова ---------- */
// Длинное слово в две строки: по пробелу, дефису или слогам
export function split(text, room = 9) {
  const s = [...text];
  if (s.length <= room) return [text];
  const mid = text.length / 2;
  let best = null;
  for (let i = 1; i < text.length - 1; i++)
    if (text[i] === ' ' || text[i] === '-') {
      if (best === null || Math.abs(i - mid) < Math.abs(best - mid)) best = i;
    }
  if (best !== null) return [text.slice(0, best + (text[best] === '-' ? 1 : 0)), text.slice(best + 1)];
  const parts = syllables(text);
  if (parts.length < 2) return [text];
  let a = '';
  while (parts.length > 1 && a.length + parts[0].length <= mid + 1) a += parts.shift();
  return a ? [a + '-', parts.join('')] : [text];
}
const FONT = 92;
// tube: только контур букв, как у вывески из трубок. face: слово с глазами и ногами, герой того, кто не рисовал
export function bakeWord(text, { tube = false, face = false, rows = [text], font = DISPLAY, weight = 800, align = 'center' } = {}) {
  const type = `${weight} ${FONT}px ${font}`;
  c.font = type;
  const wide = Math.max(...rows.map(r => c.measureText(r).width), face ? 150 : 40),
    line = FONT * 1.12,
    up = face ? 104 : 0,
    down = face ? 78 : 0;
  const k = Math.min(1, 1900 / (wide + 2 * PAD));
  sheet((wide + 2 * PAD) * k, (rows.length * line + 2 * PAD + up + down) * k);
  const cx = wide / 2 + PAD,
    x = align === 'center' ? cx : PAD,
    y = i => PAD + up + line * (i + 0.52),
    base = PAD + up + rows.length * line;
  const style = ctx => {
      ctx.font = type;
      ctx.textAlign = align;
      ctx.textBaseline = 'middle';
    },
    fill = ctx => rows.forEach((r, i) => ctx.fillText(r, x, y(i))),
    stroke = ctx => rows.forEach((r, i) => ctx.strokeText(r, x, y(i)));
  const body = ctx => {
    if (!face) return;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 34, base - 8);
      ctx.lineTo(cx + s * 34, base + down - 14);
      ctx.lineTo(cx + s * 62, base + down - 14);
      ctx.stroke(); // нога
      ctx.beginPath();
      ctx.arc(cx + s * 38, PAD + 50, 31, 0, 7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + s * 38 + 9, PAD + 56, 13, 0, 7);
      ctx.fill(); // глаз
      ctx.beginPath();
      ctx.moveTo(cx + s * 30, PAD + 82);
      ctx.lineTo(cx + s * 24, PAD + 112);
      ctx.stroke(); // стебелёк
    }
  };
  const light = ctx => {
    ctx.scale(k, k);
    style(ctx);
    ctx.lineWidth = tube ? 7 : 12;
    stroke(ctx);
    if (!tube) fill(ctx);
    ctx.lineWidth = 12;
    body(ctx);
  };
  halo(40, tube ? 110 : 200, light);
  halo(tube ? 9 : 14, tube ? 190 : 255, light);
  c.save();
  c.scale(k, k);
  style(c);
  // Внутри букв вывески темно, светится только трубка по контуру
  if (tube) {
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgb(0,26,0)';
    fill(c);
    c.globalCompositeOperation = 'lighten';
  }
  c.strokeStyle = '#f00';
  c.fillStyle = tube ? 'rgb(16,0,0)' : '#f00';
  fill(c);
  if (tube) {
    c.lineWidth = 6.5;
    stroke(c);
  }
  c.fillStyle = '#f00';
  c.lineWidth = 10;
  body(c);
  c.restore();
  const g = c.createLinearGradient(0, 0, canvas.width, canvas.height * 0.12);
  g.addColorStop(0, 'rgb(0,0,0)');
  g.addColorStop(1, 'rgb(0,0,250)');
  c.fillStyle = g;
  c.fillRect(0, 0, canvas.width, canvas.height);
  const q = 4,
    soft = document.createElement('canvas');
  soft.width = Math.ceil(canvas.width / q);
  soft.height = Math.ceil(canvas.height / q);
  const s = soft.getContext('2d', { willReadFrequently: true });
  s.scale(k / q, k / q);
  style(s);
  s.lineJoin = 'round';
  s.fillStyle = s.strokeStyle = '#fff';
  s.shadowColor = '#fff';
  s.shadowBlur = 4;
  s.lineWidth = 26;
  stroke(s);
  fill(s);
  if (face)
    for (const z of [-1, 1]) {
      s.beginPath();
      s.arc(cx + z * 38, PAD + 50, 34, 0, 7);
      s.fill();
    }
  return { map: texture(soft, q), w: canvas.width / LONG, h: canvas.height / LONG, foot: ((face ? PAD + 10 : PAD) * k) / LONG, em: (FONT * k) / LONG };
}

/* ---------- лист, на котором рисуют прямо сейчас ---------- */
export function livePaper(side = 320) {
  const el = document.createElement('canvas');
  el.width = el.height = side;
  const x = el.getContext('2d'),
    map = new T.CanvasTexture(el);
  map.colorSpace = T.NoColorSpace;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const P = v => (v * 0.47 + 0.5) * side;
  let done = [],
    ref = null;
  const clear = () => {
    x.globalCompositeOperation = 'source-over';
    x.fillStyle = '#000';
    x.fillRect(0, 0, side, side);
    x.globalCompositeOperation = 'lighten';
    x.lineCap = x.lineJoin = 'round';
    done = [];
    map.needsUpdate = true;
  };
  clear();
  return {
    map,
    clear,
    sync(lines) {
      if (lines !== ref || lines.length < done.length) {
        clear();
        ref = lines;
      }
      let fresh = false;
      lines.forEach((l, i) => {
        const from = done[i] ?? 0;
        if (l.length <= from) return;
        fresh = true;
        const part = l.slice(Math.max(0, from - 1));
        for (const [w, color] of [
          [26, 'rgb(0,42,0)'],
          [17, 'rgb(0,95,0)'],
          [10, 'rgb(0,190,0)'],
          [5.5, 'rgb(255,120,0)'],
        ]) {
          x.lineWidth = (w * side) / 320;
          x.strokeStyle = color;
          x.beginPath();
          x.moveTo(P(part[0][0]), P(part[0][1]));
          for (const p of part) x.lineTo(P(p[0]) + 0.01, P(p[1]));
          x.stroke();
        }
        done[i] = l.length;
      });
      if (fresh) map.needsUpdate = true;
      return fresh;
    },
    dispose: () => map.dispose(),
  };
}
