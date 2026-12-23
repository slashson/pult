// Кирпичики синтеза. Обычные массивы, без Web Audio: считается и в рабочем потоке, и в Node.
export const TAU = Math.PI * 2;
export const hz = m => 440 * 2 ** ((m - 69) / 12);
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const STEP = 32; // раз в столько отсчётов пересчитываются высота, громкость и фильтры

export function dice(seed) { // своя случайность: волны одинаковы при каждом запуске
  let s = (seed * 7919 + 13) | 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const make = (sr, seconds) => new Float32Array(Math.ceil(sr * seconds));

// Огибающая по точкам [секунда, значение]. sharp > 1: спад круче в начале, как у живого звука
export function env(points, sharp = 1) {
  return t => {
    if (t <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) if (t < points[i][0]) {
      const [a, va] = points[i - 1], [b, vb] = points[i], p = (t - a) / (b - a);
      return vb < va && sharp !== 1 ? vb + (va - vb) * (1 - p) ** sharp : va + (vb - va) * p;
    }
    return points[points.length - 1][1];
  };
}
export const fall = (tau, rise = .001) => t => Math.min(1, t / rise) * Math.exp(-t / tau);
const fn = v => typeof v === 'function' ? v : () => v;

/* ---------- колебания ---------- */

// Один период из гармоник amp(n, частота), выше порога слышимости ничего: пила не свистит
export function table(sr, f, amp, top = 15000) {
  const N = 2048, out = new Float32Array(N + 1), max = Math.max(1, Math.floor(Math.min(top, sr * .42) / f));
  for (let n = 1; n <= max; n++) {
    const a = amp(n, n * f); if (!a) continue;
    const w = TAU * n / N, k = 2 * Math.cos(w), ph = n > 1 ? n * n * .37 : 0; let p = Math.sin(ph - w), q = Math.sin(ph - 2 * w); // разные фазы: без острых пиков
    for (let i = 0; i <= N; i++) { const s = k * p - q; q = p; p = s; out[i] += a * s; }
  }
  return out;
}

// Проиграть период: pitch(t) в герцах, level(t)
export function osc(out, sr, wave, { f, level = 1, at = 0, dur = Infinity, phase = 0 }) {
  const from = Math.round(at * sr), n = Math.min(out.length - from, Math.round(dur * sr)), pitch = fn(f), amp = fn(level), N = wave.length - 1;
  let p = phase, a = amp(0), da = 0, step = pitch(0) / sr;
  for (let i = 0; i < n; i++) {
    if (i % STEP === 0) { const t = i / sr; step = pitch(t) / sr; da = (amp(t + STEP / sr) - a) / STEP; }
    a += da; p += step; if (p >= 1) p -= Math.floor(p);
    const x = p * N, j = x | 0; out[from + i] += (wave[j] + (wave[j + 1] - wave[j]) * (x - j)) * a;
  }
  return out;
}
export const SINE = Float32Array.from({ length: 2049 }, (_, i) => Math.sin(TAU * i / 2048));

// Затухающий призвук: колокола, маримба, мембраны
export function ring(out, sr, f, amp, tau, { at = 0, rise = .0008, phase = 0 } = {}) {
  if (f > sr * .44) return out;
  const from = Math.round(at * sr), w = TAU * f / sr, k = 2 * Math.cos(w), down = Math.exp(-1 / (tau * sr)), up = Math.max(1, rise * sr);
  let a = Math.sin(phase - w), b = Math.sin(phase - 2 * w), e = amp;
  for (let i = from, n = 0; i < out.length; i++, n++) {
    const s = k * a - b; b = a; a = s; out[i] += s * e * (n < up ? n / up : 1); e *= down;
    if (e < 1e-5 && e > -1e-5) break;
  }
  return out;
}

/* ---------- фильтры ---------- */

// Фильтр с переменным состоянием. type: lp, bp, hp. cut(t) может ехать
export function filter(x, sr, type, cut, q = .7, from = 0, to = x.length) {
  const c = fn(cut), moving = typeof cut === 'function', R = 1 / q; let s1 = 0, s2 = 0, g = 0, a1 = 0, a2 = 0, a3 = 0;
  for (let i = from; i < to; i++) {
    if (i === from || moving && (i - from) % STEP === 0) { g = Math.tan(Math.PI * clamp(c((i - from) / sr), 10, sr * .45) / sr); a1 = 1 / (1 + g * (g + R)); a2 = g * a1; a3 = g * a2; }
    const v0 = x[i], v3 = v0 - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3; s1 = 2 * v1 - s1; s2 = 2 * v2 - s2;
    x[i] = type === 'lp' ? v2 : type === 'bp' ? v1 * R : v0 - R * v1 - v2;
  }
  return x;
}
// Горб или яма на частоте f: тело гитары, раструб, корпус скрипки
export function bump(x, sr, f, q, db) {
  const A = 10 ** (db / 40), w = TAU * f / sr, al = Math.sin(w) / 2 / q, a0 = 1 + al / A, b0 = (1 + al * A) / a0, b1 = -2 * Math.cos(w) / a0, b2 = (1 - al * A) / a0, a2 = (1 - al / A) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - b1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}
export function drive(x, k) { const n = Math.tanh(k); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k) / n; return x; }
export function shape(x, sr, level, from = 0) { // умножить на огибающую
  let a = level(0), d = 0; for (let i = from; i < x.length; i++) { const n = i - from; if (n % STEP === 0) d = (level((n + STEP) / sr) - a) / STEP; a += d; x[i] *= a; } return x;
}
export function mix(out, x, sr, gain = 1, at = 0) { const from = Math.round(at * sr), n = Math.min(x.length, out.length - from); for (let i = 0; i < n; i++) out[from + i] += x[i] * gain; return out; }

// Шум: полоса cut(t), громкость level(t)
export function noise(out, sr, { at = 0, dur = .1, level = 1, type = 'bp', cut = 2000, q = .8, seed = 1, gain = 1, soft = 0 }) {
  const n = Math.max(1, Math.min(Math.round(dur * sr), out.length - Math.round(at * sr))), x = new Float32Array(n), rnd = dice(seed); for (let i = 0; i < n; i++) x[i] = rnd() * 2 - 1;
  filter(x, sr, type, cut, q); if (soft) filter(x, sr, 'lp', soft, .7);
  const l = fn(level), edge = Math.min(n >> 1, sr * .002 | 0); shape(x, sr, l); for (let i = 0; i < edge; i++) x[n - 1 - i] *= i / edge;
  return mix(out, x, sr, gain, at);
}

/* ---------- струна ---------- */
// Карплус и Стронг: щипок бегает по кольцу и глохнет. bright 0..1 звонкость, hold секунды звучания, spot где щипнули, soft мягкость пальца
export function pluck(sr, f, dur, { bright = .5, hold = 1, spot = .2, soft = 3000, seed = 5 }) {
  const out = make(sr, dur), period = sr / f, damp = .5 - .5 * bright, delay = period - damp - .5, size = Math.floor(delay), frac = delay - size + .5; // задержка фильтра входит в длину
  const ap = (1 - frac) / (1 + frac), line = new Float32Array(size), kick = new Float32Array(size), rnd = dice(seed);
  for (let i = 0; i < size; i++) kick[i] = rnd() * 2 - 1;
  let mean = 0; const k = 1 - Math.exp(-TAU * soft / sr); for (let pass = 0; pass < 2; pass++) { let z = 0; for (let i = 0; i < size; i++) z += k * (kick[i] - z); for (let i = 0; i < size; i++) { z += k * (kick[i] - z); kick[i] = z; } } // по кругу: на стыке щипка нет ступеньки
  const notch = Math.max(1, Math.round(size * spot)); for (let i = 0; i < size; i++) line[i] = kick[i] - kick[(i + size - notch) % size]; for (const v of line) mean += v / size;
  let top = 1e-6; for (let i = 0; i < size; i++) { line[i] -= mean; top = Math.max(top, Math.abs(line[i])); } for (let i = 0; i < size; i++) line[i] /= top;
  const keep = Math.exp(-6.9 / (hold * f)); let last = line[size - 1], x1 = (1 - damp) * last + damp * line[size - 2], y1 = x1;
  for (let i = 0, j = 0; i < out.length; i++) {
    const v = line[j]; out[i] = v; let y = ((1 - damp) * v + damp * last) * keep; last = v;
    const a = ap * y + x1 - ap * y1; x1 = y; y1 = a; y = a; // дробная часть длины: струна строит
    line[j] = y; if (++j === size) j = 0;
  }
  return out;
}

/* ---------- отделка ---------- */
// Убрать постоянную составляющую и гул ниже low, сгладить конец, поставить громкость: loud считается по самым громким 80 мс, пик не выше top
export function polish(x, sr, { loud = .22, top = .95, tail = .03, low = 25 } = {}) {
  const k = Math.exp(-TAU * low / sr); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const v = x[i]; b = v - a + k * b; a = v; x[i] = b; }
  const n = Math.min(x.length, Math.round(tail * sr)); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n;
  let peak = 1e-9, best = 1e-12, e = 0, z = 0; const W = Math.min(x.length, Math.round(sr * .08)), hp = 1 - Math.exp(-TAU * 150 / sr), sq = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) { const v = x[i]; peak = Math.max(peak, Math.abs(v)); z += hp * (v - z); const w = v - .75 * z; sq[i] = w * w; e += sq[i]; if (i >= W) e -= sq[i - W]; if (e > best) best = e; } // низ ухо слышит слабее
  const g = Math.min(loud / Math.sqrt(best / W), top / peak); for (let i = 0; i < x.length; i++) x[i] *= g; return x;
}

/* ---------- голос: гортань и форманты ---------- */
const VOWEL = { // частоты и громкости четырёх резонансов рта
  a: [780, 1250, 2650, 3600, 1, .6, .32, .16], o: [500, 880, 2500, 3400, 1, .5, .14, .08], u: [330, 720, 2300, 3300, 1, .32, .08, .04], e: [540, 1800, 2600, 3500, 1, .5, .36, .18],
  i: [300, 2300, 3000, 3800, 1, .42, .36, .2], y: [330, 1550, 2450, 3500, 1, .4, .24, .12], ae: [700, 1700, 2600, 3600, 1, .62, .36, .18], m: [260, 1100, 2200, 3300, .8, .07, .04, .02], r: [430, 1250, 1650, 3200, .8, .32, .2, .06],
};
// mouth: [[секунда, гласная], …], рот плавно переезжает между ними. scale: длина рта, у маленьких больше единицы
export function speak(sr, dur, { f, level, mouth, scale = 1, breath = .06, rough = 0, seed = 1, tilt = 1.1, wide = 1, voices = [0] }) {
  const src = make(sr, dur), pitch = fn(f), rnd = dice(seed), wob = [rnd() * 6, rnd() * 6, rnd() * 6], mid = pitch(dur * .4);
  const wave = table(sr, mid, n => 1 / n ** tilt * (n === 1 ? .7 : 1), 9000);
  voices.forEach((cents, v) => { const k = 2 ** (cents / 1200); osc(src, sr, wave, { phase: rnd(), level: 1 / Math.sqrt(voices.length), f: t => k * pitch(t) * (1 + .006 * Math.sin(t * (31 + v * 3) + wob[0]) + .005 * Math.sin(t * (47 - v * 4) + wob[1]) + rough * .05 * Math.sin(t * 190 + wob[2])) }); });
  if (rough) shape(src, sr, t => 1 - rough * .5 * (.5 + .5 * Math.sin(t * TAU * 38 + 2 * Math.sin(t * 23)))); // хрипотца
  shape(src, sr, level);
  const x = new Float32Array(src.length); let bz = 0; const amp = fn(level); for (let i = 0; i < x.length; i++) { const w = rnd() * 2 - 1; bz += .5 * (w - bz); x[i] = src[i] + (breath ? bz * breath * amp(i / sr) : 0); }
  const out = new Float32Array(x.length), at = (t, k) => { let i = 1; while (i < mouth.length && mouth[i][0] < t) i++; const b = mouth[Math.min(i, mouth.length - 1)], a = mouth[i - 1], p = b === a ? 0 : clamp((t - a[0]) / (b[0] - a[0])); const s = p * p * (3 - 2 * p); return VOWEL[a[1]][k] * (1 - s) + VOWEL[b[1]][k] * s; };
  for (let k = 0; k < 4; k++) {
    const y = Float32Array.from(x), q = [5, 8, 11, 12][k] / wide; filter(y, sr, 'bp', t => at(t, k) * scale, q);
    shape(y, sr, t => at(t, k + 4)); mix(out, y, sr, k & 1 ? -1.35 : 1.35);
  }
  return out;
}
