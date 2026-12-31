// Вода под размер дедов. Тому, кто ростом с рюмку, вода не брызги: капля это тугой шар по колено, а лужица толстая лепёшка с круглым краем. Шары катятся, если пнуть, дрожат, как студень, и сливаются, едва коснутся.
// Запись в soft: { kind: 'drops', at: [x, z], pool, from: 'nosok' | [x, y, z] }. pool: сколько воды в лужице, from: с чего в неё капает (вещь с большой верёвки или точка).
// Вода никуда не девается: от удара вниз лужица разлетается, шары полежат и сползут обратно. Экрана здесь нет, оси картинки: z НАРУЖУ. Дедов вода не держит и не толкает.

const { min, max, abs, sqrt, cbrt, hypot, sin, cos, exp, PI, atan2, floor, round } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k;
export const BALL = {
  step: 1 / 240, near: 30, most: 56,
  high: .30,            // выше вода не стоит: расплывается лепёшкой
  drop: .0085,          // одна капля с носка: шар радиусом .13
  g: 22, bounce: .40,   // падает и подскакивает
  slip: 1.5, hold: 1.8, // катится легко, а лежащую слабый ветерок не сдвинет
  home: 1.5, wait: 1.3, // пол чуть покат к лужице: шар полежит и сползает обратно
  tight: .11, damp: .10, // как туго натянута и как скоро перестаёт дрожать
  wind: .008,           // чих гонит шары по полу
  far: 9,               // укатилась дальше: высохнет, а носок накапает новую
};
const H = BALL.step;

// Высота и радиус по объёму. Маленькая почти шар, большая лепёшка: круг радиусом c, обкатанный шаром в полвысоты
export function shape(V) { const d = 2 * cbrt(3 * V / (4 * PI)), h = d / cbrt(1 + (d / BALL.high) ** 3), r = h / 2, b = PI * PI * r * r, c = max(0, (sqrt(max(0, b * b + 8 * PI * r * (V - 4 / 3 * PI * r ** 3))) - b) / (4 * PI * r)); return { a: c + r, h, R: d / 2 }; }

export function makeBalls(level, { air, rnd, news, placeOf, wet, big }) {
  const spec = (level.soft ?? []).find(s => s.kind === 'drops'); if (!spec) return null;
  const home = { x: spec.at[0], z: -spec.at[1] }, place = placeOf(level, { x: spec.at[0] }), list = [], full = spec.pool, told = {}; let left = H / 2, time = 0;
  const posts = level.solids.filter(s => s.y1 > .08 && s.y0 < .3 && s.x1 > home.x - 12 && s.x0 < home.x + 12 && -s.z0 > home.z - 12 && -s.z1 < home.z + 12).map(s => ({ x0: s.x0, x1: s.x1, z0: -s.z1, z1: -s.z0 }));
  const say = (look, power, x, y, z, rest = .07) => { if ((told[look] ?? -9) > time - rest) return; told[look] = time; news.push({ look, power, x, y, z: -z }); };
  const size = b => { const s = shape(b.V); b.a = s.a; b.h = s.h; b.R = s.R; b.om = min(42, sqrt(8 * BALL.tight / b.a ** 3 + 2 * BALL.g * b.h / (b.a * b.a))); };
  // ec, es: вытянута вдоль какой оси; s: приплюснута; bx, bz, bw: выступ на краю, где в неё только что влилась другая; rx, rz, rt, rp: круг по глади
  function put(x, y, z, V, vx = 0, vy = 0, vz = 0, free = .35) { const b = { x, y, z, vx, vy, vz, V, a: 0, h: 0, R: 0, om: 1, ec: 0, es: 0, wc: 0, ws: 0, s: 0, vs: 0, bx: 0, bz: 0, bw: .4, rx: 0, rz: 0, rt: 9, rp: 0, rest: 0, free, W: null, seed: rnd(), main: false }; size(b); list.push(b); return b; }
  const main = put(home.x, 0, home.z, full); main.main = true; const hang = { V: 0, x: home.x, y: 2, z: home.z, wait: 0, on: false };
  const long = (b, x, z, k) => { const l = x * x + z * z; if (l < 1e-9) return; b.ec += (x * x - z * z) / l * k; b.es += 2 * x * z / l * k; }, ring = (b, x, z, p) => { b.rx = x - b.x; b.rz = z - b.z; b.rt = 0; b.rp = p; };

  // От лужицы отрывается шар: сначала она тянется в ту сторону, потом перемычка рвётся
  function shed(x, z, V, go, up = 0, wide = .9) {
    V = min(V, main.V - full * .12); if (V < .0014 || list.length >= BALL.most) return null; const l = hypot(x, z) || 1, t = (rnd() - .5) * wide, nx = (x * cos(t) - z * sin(t)) / l, nz = (x * sin(t) + z * cos(t)) / l, s = shape(V), d = main.a + s.a * .8;
    main.V -= V; size(main); const b = put(main.x + nx * d, 0, main.z + nz * d, V, nx * go, up, nz * go); if (up) b.y = .01; long(b, nx, nz, .34); const k = min(.5, s.a / main.a * .9); if (k > hypot(main.bx, main.bz)) { main.bx = nx * k; main.bz = nz * k; main.bw = clamp(s.a / main.a * 1.3, .16, .9); } return b;
  }
  // Удар вниз прямо в неё: почти вся разлетается шарами
  const was = { x: 0, z: 0, a: 0, t: -9 }; function burst(x, z, p) { // was: где вода стояла до удара. Пол под ней не трескается, хотя её самой там уже нет
    if (time - was.t > .1) Object.assign(was, { x: main.x, z: main.z, a: main.a, t: time }); const n = min(BALL.most - list.length, round(5 + 17 * p)), w = Array.from({ length: max(0, n) }, () => .18 + rnd() ** 2), sum = w.reduce((a, b) => a + b, 0), all = max(0, min(main.V * (.16 + .62 * p), main.V - full * .1)); for (const k of w) { const V = all * k / sum, a = rnd() * 2 * PI, r = sqrt(rnd()) * main.a, bx = main.x + cos(a) * r, bz = main.z + sin(a) * r, dx = bx - x, dz = bz - z, d = hypot(dx, dz) || .1, go = (1.2 + 3 * rnd()) * p; main.V -= V; const b = put(bx, main.h * .5, bz, V, dx / d * go, (3 + 5.4 * rnd()) * (.35 + .65 * p), dz / d * go, .5); b.s = .3; b.vs = (rnd() - .5) * 20; }
    size(main); main.vs -= 11 * p; long(main, rnd() - .5, rnd() - .5, .25 * p); ring(main, x, z, p); if (p > .5) say('burst', 9, x, 0, z);
  }
  // Две коснулись: стали одной. Маленькая у большой какое-то время торчит бугром, две похожие тянутся гантелей и качаются
  function join(A, B) {
    if (B.V > A.V && !A.main || B.main) [A, B] = [B, A]; const k = B.V / (A.V + B.V), dx = B.x - A.x, dz = B.z - A.z, d = hypot(dx, dz) || 1e-3, reach = (A.a + B.a + d) / 2, out = d + B.a; A.V += B.V; const small = B.a; for (const c of ['vx', 'vy', 'vz']) A[c] = mix(A[c], B[c], k); A.x += dx * k; A.z += dz * k; size(A);
    if (k > .16) long(A, dx, dz, clamp(reach / A.a - 1, 0, .55)); else { const h = clamp(out / A.a - 1 - k, 0, .55); if (h > hypot(A.bx, A.bz)) { A.bx = dx / d * h; A.bz = dz / d * h; A.bw = clamp(small / A.a * 1.25, .14, 1); } } ring(A, B.x, B.z, clamp(small * 3)); A.vs += min(6, 30 * k); A.rest = B.rest = 0; A.free = min(A.free, .05); B.V = 0; if (B.fell) say('plop', 3, B.x, 0, B.z); else say('merge', 1 + 8 * clamp(small * 3), B.x, 0, B.z);
  }

  /* ---------- раз в кадр: ветер, удар вниз, носок ---------- */
  function wind(b, gale) { const y = b.y + b.h * .6, W = air.at(b.x, y, b.z, gale), x = W.x - b.vx, z = W.z - b.vz, k = hypot(x, z) * BALL.wind * 2 * b.a * b.h / b.V, q = b.y > 0 ? .25 : 1; b.W = [x * k * q, z * k * q, hypot(W.x, W.z)]; }
  function shake(dt) {
    for (const q of air.quakes) for (const b of [...list]) {
      const dx = b.x - q.x, dz = b.z - q.z, l = hypot(dx, dz) || .01, when = l / 18; if (q.age < when || q.age - dt >= when || l > 6.5 || b.free > .1 && !b.main) continue; const f = (1 - l / 6.5) * q.s / 170, nx = dx / l, nz = dz / l; if (b.main) { b.vs -= 5 * f; ring(b, b.x - nx * b.a, b.z - nz * b.a, f); long(b, dx, dz, .12 * f); if (l > b.a) for (let i = 0; i < 4 * f; i++) shed(nx, nz, mix(.003, .014, rnd() ** 2), 1 + 2.4 * f * rnd(), 1.5 + 2.5 * f * rnd(), 2.2); continue; }
      const go = (.8 + 4.4 * rnd()) * f; b.vx += nx * go; b.vz += nz * go; b.vy = max(b.vy, (2.2 + 3.6 * rnd()) * f); b.y = max(b.y, .002); b.vs -= 9 * f; b.rest = 0;
    }
  }
  function toe(dt) {
    let x = hang.x, y = hang.y, z = hang.z, shook = 0; if (Array.isArray(spec.from)) [x, y, z] = [spec.from[0], spec.from[1], -spec.from[2]]; else for (const S of big?.lines ?? []) for (const t of S.things) if (t.look === spec.from) { let low = 99, w = 0; x = z = 0; for (let i = t.first; i < t.last; i++) low = min(low, S.v[i * 3 + 1]); for (let i = t.first; i < t.last; i++) { const k = exp((low - S.v[i * 3 + 1]) * 16); w += k; x += S.v[i * 3] * k; z += S.v[i * 3 + 2] * k; } x /= w; z /= w; y = low - t.thick / 2; shook = t.push; }
    const vx = clamp((x - hang.x) / dt, -9, 9), vz = clamp((z - hang.z) / dt, -9, 9), jump = !hang.on; hang.x = x; hang.y = y; hang.z = z; hang.on = true; if (jump) return; if (shook > 2.6 && rnd() < dt * shook * 9) wet?.drop(x + (rnd() - .5) * .6, y + rnd() * .7, z + (rnd() - .5) * .3, vx * .9 + (rnd() - .5) * 2, rnd() * 1.5, vz * .9 + (rnd() - .5) * 2, .035 + .035 * rnd()); // мокрый носок качнули: с него летит
    let all = hang.V; for (const b of list) all += b.V; if (all > full) { main.V -= min(.02, all - full) * dt; size(main); } if ((hang.wait -= dt) > 0 || list.length >= BALL.most) return; hang.V += dt * BALL.drop / (all < full * .97 ? .75 : 1.9); if (hang.V < BALL.drop) return; const b = put(x, y - hang.V ** (1 / 3) * 2.05, z, hang.V, vx * .6, -.3, vz * .6, 0); b.fell = true; b.s = .35; hang.V = 0; hang.wait = all < full * .97 ? .1 : 1.4 + rnd();
  }

  // Домино, коробки, подушки рядом: вода от них отскакивает, а упавшая вещь её расталкивает. Раз в кадр запоминаем, где они и как повёрнуты
  const boxes = []; function gather(here) {
    boxes.length = 0; for (const t of level.stuff?.list ?? level.things?.list ?? []) {
      if (!t.p || t.gone || t.place && t.place !== here || hypot(t.p.x - home.x, -t.p.z - home.z) > 9 + t.reach || t.p.y - t.reach > .5) continue; const q = t.q ?? t.rest, w = t.shape === 'ball' ? null : t.size ?? [t.r * 1.7, t.h, t.r * 1.7]; if (w && !q) continue;
      const m = w ? [1 - 2 * (q.y * q.y + q.z * q.z), 2 * (q.x * q.y - q.z * q.w), 2 * (q.x * q.z + q.y * q.w), 2 * (q.x * q.y + q.z * q.w), 1 - 2 * (q.x * q.x + q.z * q.z), 2 * (q.y * q.z - q.x * q.w), 2 * (q.x * q.z - q.y * q.w), 2 * (q.y * q.z + q.x * q.w), 1 - 2 * (q.x * q.x + q.y * q.y)] : null; boxes.push({ x: t.p.x, y: t.p.y, z: t.p.z, r: t.reach, w: w && w.map(v => v / 2), m });
    }
  }
  function bump(b, t) {
    const R = b.y > 0 ? b.R : min(b.a, b.h * .5 + (b.a - b.h * .5) * .9), dx = b.x - t.x, dy = b.y + b.h / 2 - t.y, dz = -b.z - t.z; if (dx * dx + dy * dy + dz * dz > (R + t.r) ** 2) return; let nx, nz, gap;
    if (t.w) { const { m, w } = t, u = [m[0] * dx + m[3] * dy + m[6] * dz, m[1] * dx + m[4] * dy + m[7] * dz, m[2] * dx + m[5] * dy + m[8] * dz], c = u.map((v, i) => clamp(v, -w[i], w[i])), e = u.map((v, i) => v - c[i]), l = hypot(...e); if (l >= R) return; if (l < 1e-5) { nx = dx; nz = dz; gap = R; } else { nx = m[0] * e[0] + m[1] * e[1] + m[2] * e[2]; nz = m[6] * e[0] + m[7] * e[1] + m[8] * e[2]; gap = R - l; } }
    else { const l = hypot(dx, dy, dz); if (l >= R + t.r) return; nx = dx; nz = dz; gap = R + t.r - l; }
    const l = hypot(nx, nz); if (l < 1e-4) return; nx /= l; nz = -nz / l; const go = min(gap, .05), vn = b.vx * nx + b.vz * nz, out = min(3, gap * 18); b.x += nx * go; b.z += nz * go; if (vn < out) { const k = max(out, -vn * .5) - vn; b.vx += nx * k; b.vz += nz * k; if (vn < -.5) long(b, nx, nz, max(-.3, vn * .06)); b.rest = min(b.rest, .2); }
  }

  /* ---------- один шаг ---------- */
  function legs(b, balls, at, dt) {
    for (const q of balls) {
      if (!q.r || q.y - q.r > b.y + b.h || q.y + q.r < b.y) continue; const x = mix(q.px, q.x, at), z = mix(q.pz, q.z, at), dx = b.x - x, dz = b.z - z, d = hypot(dx, dz) || 1e-4, vx = (q.x - q.px) / dt, vz = (q.z - q.pz) / dt, v = hypot(vx, vz);
      if (b.a > .44) { if (d > b.a + q.r * .4) continue; b.rest = 0; if (v < 1.4) continue; b.churn = (b.churn ?? 0) + v * H; b.vx += vx * H * .5; b.vz += vz * H * .5; if (b.churn < .5) continue; b.churn = 0; ring(b, x, z, clamp(v / 9)); long(b, vx, vz, .05); if (b.main) shed(vx, vz, mix(.003, .017, rnd() ** 2), .36 * v + rnd() * 1.4, rnd() < .4 ? 1.6 * rnd() : 0, 1.5); continue; }
      const R = b.a + q.r * .8; if (d > R) continue; const nx = dx / d, nz = dz / d, vn = (vx - b.vx) * nx + (vz - b.vz) * nz; b.x = x + nx * R; b.z = z + nz * R; b.rest = 0; if (vn <= 0) continue; const k = min(vn, 9); b.vx += nx * k * 1.1; b.vz += nz * k * 1.1; if (k > 2.6 && b.y < .02) { b.vy = k * (.16 + .22 * rnd()); b.y = .002; } long(b, nx, nz, -min(.34, k * .06)); b.vs += k * 1.2; if (k > 1) say('kick', clamp(k, 1, 9), b.x, 0, b.z, .1);
    }
  }
  function one(b) {
    b.free -= H; b.rt += H; const W = b.W, fly = b.y > 0 && !b.main; if (b.main) { b.y = b.vy = 0;  b.vx += ((home.x - b.x) * 9 - b.vx * 3 + (W ? clamp(W[0], -9, 9) : 0)) * H; b.vz += ((home.z - b.z) * 9 - b.vz * 3 + (W ? clamp(W[1], -9, 9) : 0)) * H; if (W?.[2] > 9) { b.churn = (b.churn ?? 0) + (W[2] - 9) * H * 1.6; if (b.churn > .5) { b.churn = 0; ring(b, b.x - W[0], b.z - W[1], .5); shed(W[0], W[1], mix(.003, .02, rnd() ** 2), W[2] * .12 + rnd(), rnd() * 1.5, 2); } } } // чих срывает с подветренного края
    else {
      const go = hypot(b.vx, b.vz), pull = W && hypot(W[0], W[1]) > BALL.hold; if (fly) b.vy -= BALL.g * H; const dx = home.x - b.x, dz = home.z - b.z, d = hypot(dx, dz) || 1; b.rest = go > .5 && b.rest < BALL.wait || fly ? min(b.rest, .2) : b.rest + H; const crawl = !fly && b.rest > BALL.wait * (.7 + b.seed);
      if (pull) { b.vx += W[0] * H; b.vz += W[1] * H; b.rest = 0; } if (crawl) { const k = BALL.home * min(1, (b.rest - BALL.wait * (.7 + b.seed)) * .8) * H; b.vx += dx / d * k; b.vz += dz / d * k; } const s = exp(-H * (fly ? .3 : BALL.slip)); b.vx *= s; b.vz *= s; if (!fly && !pull && !crawl && go < .07) b.vx = b.vz = 0; if (d > BALL.far) b.V -= H * .004;
    }
    b.x += b.vx * H; b.z += b.vz * H; b.y += b.vy * H; if (b.y <= 0 && (fly || b.vy < 0)) { const hit = -b.vy; b.y = 0; if (hit > 1.7) { b.vy = hit * BALL.bounce; b.y = 1e-4; b.vs -= hit * 2.2; if (b.fell) say('plop', 3, b.x, 0, b.z); } else b.vy = 0; b.fell = false; }
    if (!b.main) for (const p of posts) { const x = clamp(b.x, p.x0, p.x1), z = clamp(b.z, p.z0, p.z1), dx = b.x - x, dz = b.z - z, d = hypot(dx, dz); if (d >= b.a) continue; if (d < 1e-4) { b.V = 0; break; } const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x = x + nx * b.a; b.z = z + nz * b.a; if (vn < 0) { b.vx -= nx * vn * 1.5; b.vz -= nz * vn * 1.5; long(b, nx, nz, max(-.3, vn * .06)); } }
    // Дрожит: вытянулась, сжалась, и так всё тише. На ходу чуть вытянута по ходу
    const v2 = b.vx * b.vx + b.vz * b.vz, lean = b.main || v2 < .01 ? 0 : min(.14, sqrt(v2) * .022) / v2, k = b.om * b.om * H, c = exp(-2 * BALL.damp * b.om * H); b.wc = (b.wc - (b.ec - (b.vx * b.vx - b.vz * b.vz) * lean) * k) * c; b.ws = (b.ws - (b.es - 2 * b.vx * b.vz * lean) * k) * c; b.ec = clamp(b.ec + b.wc * H, -.6, .6); b.es = clamp(b.es + b.ws * H, -.6, .6); b.vs = (b.vs - b.s * k * 1.7) * c; b.s = clamp(b.s + b.vs * H, -.45, .6); const m = exp(-H * 7.5); b.bx *= m; b.bz *= m;
  }
  function meet() { for (let i = 0; i < list.length; i++) { const A = list[i]; if (!A.V || A.y > .06) continue; for (let j = i + 1; j < list.length; j++) { const B = list[j]; if (!B.V || !A.V) continue; const over = A.main && B.fell || B.y < .06; if (!over || A.free > 0 || B.free > 0 || B.y > A.h) continue; if (hypot(A.x - B.x, A.z - B.z) < (A.a + B.a) * .93) join(A, B); } } for (let i = list.length; i--;) if (list[i].V < 7e-4 && !list[i].main) { if (list[i].V > 0) wet?.blot(list[i].x, 0, list[i].z, .14, null, 0, 1); list.splice(i, 1); } }

  function step(here, people, balls, dt) {
    me.live = place === here && min(...people.map(({ hero: o }) => hypot(o.x - home.x, -o.z - home.z))) < BALL.near; if (!me.live) return; time += dt; toe(dt); shake(dt); gather(here); const gale = air.near(home.x, .3, home.z, 10), low = balls.filter(b => b.r > 0 && b.y - b.r < .5 && hypot(b.x - home.x, b.z - home.z) < 11); for (const b of list) if (gale.length) wind(b, gale); else b.W = null;
    const was = left, m = min(14, floor((left += dt) / H)); left = min(left - m * H, H); for (let k = 1; k <= m; k++) { const at = min(1, (k * H - was) / dt); if (low.length) for (const b of [...list]) legs(b, low, at, dt); for (const b of list) one(b); if (boxes.length && k & 1) for (const b of list) if (!b.main) for (const t of boxes) bump(b, t); if (k & 1) meet(); }
  }
  // Для всего мокрого (zhivoe-voda.js) это такая же лужа: в ней мочат ноги, в неё падают брызги, от удара вниз над ней встаёт корона
  const pool = { place, mid: { x: home.x, z: home.z, reach: 1.4 }, get live() { return me.live; }, at: (x, z) => { const d = hypot(x - main.x, z - main.z) / main.a; return d < 1 ? min(1, (1 - d * d) * 2) : -1; }, had: (x, z) => time - was.t < .1 && hypot(x - was.x, z - was.z) < was.a, dent: (x, z, r, a, power = 0) => { if (abs(power) > .25) ring(main, x, z, min(.8, abs(power))); }, boom: burst };
  const me = { list, main, hang, pool, home, place, posts, live: false, step, burst, put, get left() { return left; } }; return me;
}
