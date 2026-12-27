// Дорога: лента из прямых и дуг. Здесь только расчёт, без картинки, поэтому работает и в проверке без браузера.
// s: сколько проехали вдоль дороги, d: насколько вправо от середины. Направление a: ноль смотрит вглубь экрана, вправо плюс.
export const STEP = 2, FROM = -100, AFTER = 340; // метров между точками, сколько дороги до старта и после финиша
const RAD = Math.PI / 180, LIMIT = 78;           // дальше стольких градусов от главного направления дорога не уходит, поэтому сама себя не пересечёт

export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = a + 0x6d2b79f5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x;
    return ((x ^ x >>> 14) >>> 0) / 4294967296;
  };
}

// Трассы партии по порядку. plan: из чего собрана дорога, порядок в каждой партии новый, только первый поворот всегда первый.
// Знак «!» значит, что снаружи поворота нет отбойника и можно улететь.
// look: цвета для картинки. Набережная повторяет обложку, остальные две из того же ночного города.
export const THEMES = [
  { id: 'quay', name: 'Набережная', width: 16.5, tight: 1.12,
    plan: ['bend', 'cones', 'bend', 'snake', 'jump', 'bend!', 'cones', 'snake!', 'hook', 'bend', 'hook!'],
    look: { top: '#1a0f2b', mid: '#532263', low: '#a23fae', lamp: '#ffc36a', asphalt: '#2a1b30', water: '#0c0716', wall: '#1a1024', city: '#14111d',
      lit: ['#ffd27a', '#6fe3f0'], shade: [.98, .92, 1.08], tint: [1.05, 1, .97] } },
  { id: 'port', name: 'Ночной порт', width: 15.5, tight: 1,
    plan: ['bend', 'cones', 'snake!', 'bend!', 'jump', 'hook', 'snake!', 'cones', 'bend!', 'snake', 'bend', 'hook!'],
    look: { top: '#070b22', mid: '#22306f', low: '#c9623f', lamp: '#ff9d48', asphalt: '#1d2136', water: '#050a18', wall: '#12152a', city: '#0e101f',
      lit: ['#ffb765', '#8fd0ff'], shade: [.92, .97, 1.1], tint: [1.06, 1, .93] } },
  { id: 'storm', name: 'Ливень', width: 15.5, tight: .93,
    plan: ['bend!', 'snake!', 'cones', 'hook!', 'jump', 'snake!', 'bend!', 'jump', 'hook!', 'snake', 'cones', 'bend!'],
    look: { top: '#070716', mid: '#241a56', low: '#8a2f86', lamp: '#cfeaff', shine: .42, asphalt: '#1b1b30', water: '#060614', wall: '#131228',
      city: '#0f0e1e', lit: ['#ff86c8', '#6ff0ff'], shade: [.95, .94, 1.1], tint: [1.02, .99, 1.02] } },
];

// Конусы и трамплин подряд не ставим: это длинные прямые, а едут сюда ради поворотов
function order([first, ...rest], rnd) {
  const flat = step => step === 'cones' || step === 'jump';
  for (;;) {
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    if (!rest.some((step, i) => flat(step) && (flat(rest[i + 1] ?? 'jump')))) return [first, ...rest]; // и в самом конце тоже
  }
}

export function buildTrack(theme, seed) {
  const rnd = random(seed), range = (a, b) => a + (b - a) * rnd(), pieces = [], turns = [], ramps = [], cones = [];
  let head = 0, last = rnd() < .5 ? 1 : -1, s = 0;
  const straight = len => { pieces.push({ len, k: 0 }); s += len; };
  const arc = (deg, radius, rail) => {
    const fits = sign => Math.abs(head + sign * deg) <= LIMIT;
    let sign = rnd() < .8 ? -last : last; if (!fits(sign)) sign = -sign;
    const room = Math.max(24, LIMIT - sign * head); deg = Math.min(deg, room); // в одну сторону уже не помещается: дуга короче
    const len = deg * RAD * radius * theme.tight; head += sign * deg; last = sign; turns.push({ s, len });
    pieces.push({ len, k: sign * deg * RAD / len, rail, bend: true }); s += len;
  };
  // Горка конусов стоит как кегли: 1, 2, 3. Первый: head
  const pins = (at, d) => {
    const group = cones.reduce((n, c) => Math.max(n, c.group + 1), 0);
    for (let row = 0; row < 3; row++) for (let i = 0; i <= row; i++) cones.push({ s: at + row * 1.5, d: d + (i - row / 2) * 1.5, group, head: !row });
  };
  const figure = {
    bend: rail => { arc(range(70, 105), range(74, 96), rail); straight(range(26, 44)); },
    hook: rail => { arc(range(115, 145), range(56, 64), rail); straight(range(30, 46)); },
    snake: rail => { const n = rnd() < .5 ? 2 : 3; for (let i = 0; i < n; i++) arc(range(52, 74), range(60, 74), rail); straight(range(26, 40)); },
    cones: () => {
      const side = rnd() < .5 ? -1 : 1, lane = theme.width * .28; straight(22); pins(s, side * lane); straight(28);
      pins(s, rnd() < .5 ? 0 : -side * lane); straight(28); if (rnd() < .6) pins(s, side * lane * .6); straight(24);
    },
    jump: () => { straight(40); ramps.push({ s, len: 10, high: 1.7 }); straight(92); },
  };
  straight(88);
  for (const step of order(theme.plan, rnd)) figure[step.replace('!', '')](!step.endsWith('!'));
  straight(76);
  const finish = Math.round(s), count = Math.ceil((finish + AFTER - FROM) / STEP) + 1;

  // Кривизна: сначала ступеньками, потом сглаживаем, чтобы поворот начинался плавно
  let k = new Float32Array(count); const left = new Uint8Array(count), right = new Uint8Array(count);
  const index = v => Math.max(0, Math.min(count - 1, Math.round((v - FROM) / STEP)));
  let at = 0;
  for (const p of pieces) {
    for (let i = index(at); i < index(at + p.len); i++) k[i] = p.k;
    // отбойник стоит снаружи поворота
    if (p.rail) for (let i = index(at - 14), side = p.k > 0 ? left : right; i < index(at + p.len + 14); i++) side[i] = 1;
    at += p.len;
  }
  for (let pass = 0; pass < 2; pass++) k = k.map((_, i) => {
    let sum = 0; for (let j = -3; j <= 3; j++) sum += k[Math.max(0, Math.min(count - 1, i + j))]; return sum / 7;
  });
  const x = new Float32Array(count), z = new Float32Array(count), a = new Float32Array(count);
  for (let i = 1; i < count; i++) {
    a[i] = a[i - 1] + (k[i - 1] + k[i]) / 2 * STEP; const m = (a[i] + a[i - 1]) / 2; x[i] = x[i - 1] + Math.sin(m) * STEP;
    z[i] = z[i - 1] - Math.cos(m) * STEP;
  }

  const point = { x: 0, z: 0, a: 0, k: 0 };
  const track = {
    theme, seed, finish, count, k, x, z, a, left, right, turns, ramps, cones, width: theme.width, half: theme.width / 2,
    end: FROM + (count - 1) * STEP, index,
    at(v, out = point) {
      const f = Math.max(0, Math.min(count - 1.001, (v - FROM) / STEP)), i = Math.floor(f), t = f - i, u = 1 - t;
      out.x = x[i] * u + x[i + 1] * t; out.z = z[i] * u + z[i + 1] * t; out.a = a[i] * u + a[i + 1] * t; out.k = k[i] * u + k[i + 1] * t; return out;
    },
    curve: v => { const f = Math.max(0, Math.min(count - 1.001, (v - FROM) / STEP)), i = Math.floor(f); return k[i] + (k[i + 1] - k[i]) * (f - i); },
    rail: (v, side) => (side > 0 ? right : left)[index(v)] === 1,
    // Высота трамплина под колёсами
    height(v) { for (const r of ramps) if (v >= r.s && v < r.s + r.len) return r.high * (v - r.s) / r.len; return 0; },
  };
  return track;
}
