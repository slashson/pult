// «Неоновый час»: молния на двоих. Вошли, и выбивает свет: вывеска «ЧАСЫ» гаснет, остаётся голубое кольцо часов. На столе батарейка. Один касается плюса, другой минуса, и между ними встаёт молния.
// Она тянется за ними, куда бы они ни бежали, и зажигает то, через что прошла: встали по разные стороны лампы, лампа разгорелась, на вывеске вспыхнула буква. Четыре вещи, четыре буквы, и на часах 00:00.
// Разбежались слишком далеко: порвалась, но пока оба искрят, сойдутся, и она встанет снова. Слишком близко: обоих отбрасывает. Наступил заряженный в лужу: всё ушло в воду, назад к батарейке.
// Один так не может: у него только один конец. Заряженный бегает быстрее, волосы дыбом. Деды ходят сами, механика их не держит.
// tok: договор с картинкой, её рисуют комнаты (tok-molniya.js), поля в makeTok. Числа в TOK. Самих дедов под током рисует tok-vid.js, звучит tok-zvuk.js, проверяет tools/tok.mjs
import { BATTERY } from './komnaty.js';
import { makeZvuk } from './tok-zvuk.js';

const { min, max, abs, hypot, sin, cos, atan2, floor, exp, sign, PI } = Math, TAU = 2 * PI, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); }, ease = (dt, k) => 1 - exp(-dt * k);
export const TOK = { // клетки, секунды
  things: [[-4.6, -7.4, 1.5, 4.8, 'valve'], [-13, 14, 1.6, 5.2, 'valve'], [9.2, 9.4, 1.8, 3.4, 'cap'], [12.8, 1.4, 1.5, 2.6, 'cap']], // что зажигают, от середины комнаты: место, радиус, высота. Стоят в komnaty.js, буквы Ч А С Ы по порядку
  touch: .85,                          // ближе к её концу бьёт током
  far: 9, back: 7.9,                   // длиннее молния рвётся, ближе встаёт снова, пока оба искрят
  keep: 4,                             // столько секунд искрят, когда молнии нет
  near: 1.05, fling: 8, rest: .9,      // ближе их отбрасывает, с какой скоростью, и не чаще
  heat: 1.1, cool: .22, wide: .35,     // за сколько секунд разгорается вещь, сколько теряет за секунду без молнии, с каким запасом молния за неё цепляется
  pace: 1.18,                          // во столько раз заряженный быстрее
  puddle: [1.2, -2.2, 5.1, 2.95],      // лужа на столе: середина и половины
  dark: [.9, 14],                      // через сколько секунд после входа выбивает свет, и как близко к середине
  fly: .75,                            // столько летит огонёк от лампы к своей букве
  over: 3,                             // вывеска горит, а молния держится столько: перегрузили, и свет выбьет снова
};
const E = TOK, DIE = [.5, .86, .3, .7], SIGN = [-1.75, 2.5, 6.2, 9.85].map(u => [u, 8.5, 16.2]); // когда гаснет каждая буква и где она висит, от середины комнаты
export const VIEW = { cam: [1.5, 9.6, -9.5], look: [3.2, 6, 16] }; // вся вывеска и вся комната под ней: сюда камера взлетает, когда зажгли последнюю

export function makeTok(X, Z) {
  const x = X + 52, z = Z - 20, { x: bx, z: bz, a, len, r } = BATTERY; // середина «Неонового часа»
  // on 0..1 свет комнаты, letters и line вывеска, digits и text цифры в лампах (null: идут сами), items что зажигают: k насколько горит, hit молния сейчас через неё, battery: plus и minus конец светится
  // arc: молния { a, b, via, k, seed } или null, flash: вспышки { x, y, z, k, r, t }, wave 0..1 волна света, когда зажгли всё. Яркости уже с миганием
  return { at: { x, z }, on: 1, letters: [1, 1, 1, 1], line: 1, digits: 1, text: null, items: E.things.map(([u, w, r, h, kind]) => ({ x: x + u, z: z + w, r, h, kind, k: 1, hit: 0 })), battery: { x: x + bx, z: z + bz, a, len, r, plus: 0, minus: 0 }, arc: null, flash: [], wave: 1 };
}

export function makeMolniya({ tok, solids = [] }) {
  const S = tok, B = S.battery, { x: CX, z: CZ } = S.at, news = [], said = [], me = { name: 'молния', E, tok, news: said, mode: 'day', time: 0, since: 0, done: 0, arc: 0 };
  const tell = (e, more) => { const n = { e, ...more }; for (const list of [news, said]) { list.push(n); if (list.length > 40) list.shift(); } };
  const inside = (o, r = 17.4) => abs(o.x - CX) < r && abs(o.z - CZ) < r, ends = [1, -1].map(s => ({ s, x: B.x + cos(B.a) * s * (B.len / 2 + .35), z: B.z + sin(B.a) * s * (B.len / 2 + .35) })); // плюс и минус
  // Что у деда: s какой конец он держит (1 плюс, -1 минус, 0 пустой), q сколько ещё искрит, x скелет просвечивает, t давно ли отбросило
  const own = new WeakMap(), of = o => { let q = own.get(o); if (!q) own.set(o, q = { s: 0, q: 0, x: 0, t: 9 }); return q; }, live = o => !!o && !o.dead && inside(o);
  let men = [], heat = [0, 0, 0, 0], lit = [0, 0, 0, 0], through = -1, idle = 0, over = 0, blown = false, left = false, beat = 0, seed = 1, start = 0;
  const dice = n => { const v = sin(n * 12.9898 + 4.1) * 43758.5453; return v - floor(v); }, flick = (v, low, n = 0) => dice(beat * 3 + n) > .36 ? v : v * low, boom = (x, y, z, k, r) => { S.flash.push({ x, y, z, k, r, t: 0 }); if (S.flash.length > 6) S.flash.shift(); };
  const drain = o => { const q = of(o); q.s = q.q = 0; };

  /* ---------- свет в комнате ---------- */
  const neon = t => t <= 0 ? 0 : t < .7 ? (dice(beat * 5 + floor(t * 9)) > .45 ? 1.5 : .08) : 1 + .5 * exp(-(t - .7) * 5); // буква занимается: моргает, вспыхивает и горит ровно
  const jumble = () => [0, 1, 2, 3].map(i => floor(dice(beat * 7 + i) * 10)).join('');
  function blackout() { me.mode = 'blackout'; me.since = over = 0; blown = true; heat = [0, 0, 0, 0]; lit = [0, 0, 0, 0]; S.wave = 1; me.arc = 0; S.arc = null; through = -1; for (const o of men) drain(o); start = 0; tell('vybilo'); boom(CX + 4 + 5, 8.4, CZ + 16.3, 1, 3); }
  function light(h) {
    me.since += h; const t = me.since; if (me.mode === 'blackout') {
      const k = 1 - soft(t / 1); S.on = t < 1 ? flick(k, .3) : 0; S.line = S.on; S.letters = DIE.map((d, i) => t < d ? flick(1, .12, i) : 0); S.digits = t < .62 ? flick(1.2, .4, 9) : 0; S.text = t < .62 ? jumble() : S.text; S.items.forEach(q => { q.k = max(0, 1 - t / 1.6) ** 1.5; q.hit = 0; }); if (t > 1.6) { me.mode = 'dark'; me.since = 0; tell('temno'); }
    } else if (me.mode === 'dark') { S.on = S.line = 0; S.letters = lit.map(v => neon(v - E.fly)); }
    else if (me.mode === 'win') { const up = 1 + .6 * exp(-t * 2.2); S.wave = min(1, t / 1.2); S.on = soft(t / .9); S.letters = lit.map(v => max(neon(v - E.fly), up)); S.line = t < .3 ? 0 : t < .8 ? flick(1.4, .1, 5) : up; S.digits = t < .25 ? flick(1, .2, 9) : up; S.text = t < .55 ? jumble() : '0000'; if (t > 3.2) { me.mode = 'day'; me.since = 0; } }
    else { const k = over / E.over, hot = v => 1 + .7 * k * v; S.on = S.line = 1; S.letters = [0, 1, 2, 3].map(i => k ? hot(dice(beat * 3 + i)) : 1); S.digits = k ? hot(dice(beat)) : 1; S.text = k > .3 ? jumble() : me.done ? '0000' : null; for (const q of S.items) { q.k = 1; q.hit = 0; } }
  }
  function win() { me.mode = 'win'; me.since = 0; me.done++; me.took = me.time - start; S.wave = 0; through = -1; S.arc = null; me.arc = 0; tell('gorit', { time: me.took }); boom(CX + 4, 8.6, CZ + 16.2, 1.6, 6); for (const o of men) if (live(o)) { drain(o); of(o).x = .3; if (!o.held && !o.hang) Object.assign(o, { vy: 14, ground: false, air: false, on: null, loose: .2 }); o.news.push('buzz:150', 'beat'); } }

  /* ---------- заряд и молния ---------- */
  const wet = o => { const [x, z, a, b] = E.puddle; return o.ground && o.y < .25 && ((o.x - CX - x) / a) ** 2 + ((o.z - CZ - z) / b) ** 2 < .86; }, at = o => ({ x: o.x, y: o.y + (o.low ? .42 : .62), z: o.z });
  const push = (o, x, z, v, up) => { if (o.held || o.hang || o.seat) return; Object.assign(o, { vx: x * v, vz: z * v, vy: up, ground: false, air: false, on: null, loose: .35 }); o.news.push('bump'); };
  function charge(h) {
    B.plus = max(0, B.plus - 5 * h); B.minus = max(0, B.minus - 5 * h); for (const o of men) {
      const q = of(o); q.x = max(0, q.x - h); q.t += h; if (!live(o)) { drain(o); continue; } if (!me.arc && q.s && (q.q -= h / E.keep) <= 0) { q.s = q.q = 0; tell('ostyl'); }
      if (me.mode !== 'blackout' && me.mode !== 'win') for (const e of ends) if (hypot(o.x - e.x, o.z - e.z) < E.touch && o.y < B.r * 2 + .5) { if (q.s !== e.s) { tell('tknul', { x: e.x, z: e.z, s: e.s }); boom(e.x, B.r, e.z, .5, 1.2); o.news.push('buzz:30'); q.x = max(q.x, .16); } q.s = e.s; q.q = 1; B[e.s > 0 ? 'plus' : 'minus'] = 1; }
      if (q.s && wet(o)) { const [x, z] = E.puddle, dx = o.x - CX - x, dz = o.z - CZ - z, l = hypot(dx, dz) || 1; tell('luzha', { x: o.x, z: o.z }); boom(o.x, .1, o.z, 1.4, 4); q.x = .5; if (me.arc) for (const m of men) drain(m); else drain(o); me.arc = 0; push(o, dx / l, dz / l, 6, 12.5); o.news.push('buzz:120'); }
    }
  }
  function strike(h) {
    const [a, b] = men, p = a && of(a), q = b && of(b), can = live(a) && live(b) && p.s * q.s < 0; if (!can) { if (me.arc) { me.arc = 0; tell('ischezla'); } S.arc = null; me.long = 0; return; }
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = hypot(dx, dy, dz); me.long = l; if (!me.arc) { S.arc = null; if (l > E.back) return; me.arc = .001; if (!start) start = me.time; tell('molniya', { n: me.strikes = (me.strikes ?? 0) + 1 }); for (const o of men) { of(o).x = .4; o.news.push('buzz:60'); boom(o.x, o.y + .6, o.z, .9, 1.6); } }
    me.arc += h; p.q = q.q = 1; if (l > E.far) { me.arc = 0; S.arc = null; tell('porvalas', { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }); boom((a.x + b.x) / 2, (a.y + b.y) / 2 + .7, (a.z + b.z) / 2, .8, 2); for (const [o, s] of [[a, -1], [b, 1]]) { o.news.push('buzz:40'); if (o.ground && !o.held) { o.vx += dx / l * 3 * s; o.vz += dz / l * 3 * s; } } return; }
    if (l < E.near && min(p.t, q.t) > E.rest) { p.t = q.t = 0; const f = hypot(dx, dz), x = f > .05 ? dx / f : 1, z = f > .05 ? dz / f : 0; tell('bac', { x: a.x, z: a.z }); boom((a.x + b.x) / 2, a.y + .6, (a.z + b.z) / 2, 1, 2); p.x = q.x = .35; push(a, -x, -z, E.fling, 7.5); push(b, x, z, E.fling, 7.5); for (const o of men) o.news.push('buzz:70'); }
    // Через что проходит: ближняя к молнии вещь из тех, что ещё не горят
    const A = at(a), C = at(b), flat = dx * dx + dz * dz || 1; let best = -1, least = 99; if (me.mode === 'dark') S.items.forEach((q, i) => { if (lit[i]) return; const s = ((q.x - a.x) * dx + (q.z - a.z) * dz) / flat; if (s < .06 || s > .94) return; const d = hypot(a.x + dx * s - q.x, a.z + dz * s - q.z) - q.r - E.wide - (i === through ? .15 : 0); if (d < 0 && d < least && A.y + (C.y - A.y) * s < q.h + .9) { least = d; best = i; } });
    if (best !== through && best >= 0) tell('zacepila', { i: best }); through = best; const f = best >= 0 && S.items[best]; S.arc = { a: A, b: C, via: f ? { x: f.x, y: f.h * (f.kind === 'cap' ? 1.02 : .55), z: f.z } : null, k: (.78 + .22 * dice(beat * 11)) * min(1, me.arc / .05), seed };
    if (me.mode === 'day' && blown) { over += h; if (over > E.over) blackout(); }
  }
  function warm(h) {
    if (!me.arc) over = max(0, over - h); if (me.mode !== 'dark') return; if (!me.arc) through = -1; const [a, b] = men; S.items.forEach((q, i) => {
      if (lit[i]) { const was = lit[i]; lit[i] += h; if (was < E.fly && lit[i] >= E.fly) { const [u, v, w] = SIGN[i]; tell('bukva', { i, n: lit.filter(v => v >= E.fly).length }); boom(CX + u, v, CZ + w, .7, 2.6); } q.k = 1; q.hit += (0 - q.hit) * ease(h, 12); return; } const on = i === through; q.hit += (on - q.hit) * ease(h, 22); heat[i] = clamp(heat[i] + (on ? h / E.heat : -E.cool * h)); let near = 0; if (me.arc) near = max(...[a, b].map(o => soft(1 - (hypot(o.x - q.x, o.z - q.z) - q.r) / 4.5))); q.k = max(heat[i], .16 * near * flick(1, .2, i)); // молния рядом: нитка уже дрожит, вещь её чует
      if (heat[i] >= 1) { lit[i] = .001; q.k = 1; through = -1; tell('zazhglas', { i, n: lit.filter(Boolean).length, x: q.x, z: q.z }); boom(q.x, q.h * .7, q.z, .8, 2.2); for (const o of men) o.news.push('buzz:80'); }
    }); const nix = me.arc && across(CX + 6.4, CZ - 9.4) < 3.2; S.digits = nix ? flick(.9, .3, 9) : 0; if (nix) S.text = jumble(); if (lit.every(v => v > E.fly + .12)) win(); // над цифрами молния крутит их как попало
  }
  // Огонёк от лампы i к её букве: где он, когда пролетел долю u
  const comet = (i, u) => { const q = S.items[i], [a, b, c] = SIGN[i], y = q.h * .8; return { x: q.x + (CX + a - q.x) * u, y: y + (b - y) * u + 2.6 * sin(PI * u), z: q.z + (CZ + c - q.z) * u }; };
  const across = (x, z) => { const [a, b] = men, dx = b.x - a.x, dz = b.z - a.z, s = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)); return hypot(a.x + dx * s - x, a.z + dz * s - z); };

  function step(L, heroes, h, inputs) {
    men = heroes; if (left) { left = false; if (!heroes.some(o => inside(o, 30))) reset(); } news.length = 0; const here = heroes.some(o => inside(o, 18)); if (!here && me.mode === 'day' && !S.flash.length) { idle = 0; return; }
    me.time += h; beat = floor(me.time * 21); if (floor(me.time * 20) !== floor((me.time - h) * 20)) seed = seed * 16807 % 2147483647; for (let i = S.flash.length - 1; i >= 0; i--) if ((S.flash[i].t += h) > .8) S.flash.splice(i, 1);
    if (me.mode === 'day' && !blown) { idle = heroes.some(o => !o.dead && inside(o, 16) && hypot(o.x - CX, o.z - CZ) < E.dark[1]) ? idle + h : 0; if (idle > E.dark[0]) blackout(); }
    light(h); charge(h); strike(h); warm(h); for (const o of heroes) if (of(o).s && (o.pace ?? 1) >= .99) o.pace = E.pace;
  }
  function reset() { me.mode = 'day'; me.since = me.arc = over = idle = 0; me.done = 0; blown = false; heat = [0, 0, 0, 0]; lit = [0, 0, 0, 0]; through = -1; S.flash.length = 0; Object.assign(S, { on: 1, letters: [1, 1, 1, 1], line: 1, digits: 1, text: null, arc: null, wave: 1 }); for (const q of S.items) { q.k = 1; q.hit = 0; } B.plus = B.minus = 0; start = 0; for (const o of men) { drain(o); of(o).x = 0; } }
  const forget = o => { eyes.delete(o); drain(o); of(o).x = 0; left = true; me.arc = me.long = 0; S.arc = null; }; // погиб, обменялись или ушёл стрелкой: заряд пропал. Вернулись, когда в комнате никого не было: всё с начала

  // Зажгли последнюю: камера взлетает за огоньком, и видно всю вывеску, волну света и обоих под ней. Потом возвращается за спину
  const eyes = new WeakMap();
  function peek(o, dt) {
    const show = live(o) && (me.mode === 'win' ? me.since < 2.5 : me.mode === 'dark' && lit.every(Boolean)), k = clamp((eyes.get(o) ?? 0) + (show ? dt / .8 : -dt / .6)); if (!k || !inside(o, 30)) { eyes.delete(o); return null; } eyes.set(o, k);
    return { k: soft(k), cam: VIEW.cam.map((v, i) => v + [CX, 0, CZ][i]), look: VIEW.look.map((v, i) => v + [CX, 0, CZ][i]) };
  }

  /* ---------- телефон ---------- */
  function phone(o) {
    if (!live(o) || me.mode === 'blackout' || me.mode === 'win') return null; if (me.arc) return me.mode === 'dark' ? { right: ['Проведите молнию', 'через лампу'] } : null; if (me.mode !== 'dark') return null;
    return of(o).s ? { right: ['Теперь второй,', 'к другому концу'] } : hypot(o.x - B.x, o.z - B.z) < 7 ? { right: ['Один к плюсу,', 'другой к минусу'] } : null;
  }

  /* ---------- напарник-бот ---------- */
  // Дорога по клеткам в полклетки: wall твёрдое, step микросхемы (на них запрыгивают), pool лужа (заряженному нельзя). road: сколько идти до цели из каждой клетки
  const N = 68, C = .5, X0 = CX - 17, Z0 = CZ - 17, wall = new Uint8Array(N * N), ledge = new Uint8Array(N * N), pool = new Uint8Array(N * N), road = new Float32Array(N * N), line = new Int32Array(N * N * 4); let made = false;
  const cell = (x, z) => clamp(floor((x - X0) / C), 0, N - 1) + N * clamp(floor((z - Z0) / C), 0, N - 1), mid = i => [X0 + (i % N + .5) * C, Z0 + (floor(i / N) + .5) * C];
  function map() {
    made = true; const list = solids.filter(s => !s.floor && s.y1 > .45 && s.y0 < .9 && s.x1 > X0 - 1 && s.x0 < X0 + 35 && s.z1 > Z0 - 1 && s.z0 < Z0 + 35).map(s => { const b = s.flat ?? s, a = s.turn?.a ?? 0; return { x: s.p?.x ?? (b.x0 + b.x1) / 2, z: s.p?.z ?? (b.z0 + b.z1) / 2, w: (b.x1 - b.x0) / 2, d: (b.z1 - b.z0) / 2, c: cos(a), n: sin(a), low: s.y1 < 1.62 }; });
    for (let i = 0; i < N * N; i++) { const [x, z] = mid(i), [px, pz, a, b] = E.puddle; const hit = low => list.some(s => { if (s.low !== low) return false; const dx = x - s.x, dz = z - s.z, u = dx * s.c - dz * s.n, v = dx * s.n + dz * s.c; return hypot(max(0, abs(u) - s.w), max(0, abs(v) - s.d)) < .55; }); wall[i] = +(abs(x - CX) > 16.4 || abs(z - CZ) > 16.4 || hit(false)); ledge[i] = +(!wall[i] && hit(true)); pool[i] = +(((x - CX - px) / (a + .5)) ** 2 + ((z - CZ - pz) / (b + .5)) ** 2 < 1); }
    plan(cell(ends[0].x + .3, ends[0].z), false); for (let i = 0; i < N * N; i++) if (road[i] > 1e8) wall[i] = 1; // карманы между вещами, куда пешком не попасть: туда не ходит
  }
  const shut = (i, hot) => wall[i] || hot && pool[i];
  function free(x, z, hot) { let i = cell(x, z); if (!shut(i, hot)) return i; for (let r = 1; r < 9; r++) for (let k = 0; k < r * 8; k++) { const a = k / (r * 8) * TAU, j = cell(x + sin(a) * r * C, z + cos(a) * r * C); if (!shut(j, hot)) return j; } return i; }
  function plan(to, hot) { road.fill(1e9); road[to] = 0; let a = 0, b = 0; line[b++] = to; while (a !== b) { const i = line[a]; a = (a + 1) % line.length; const x = i % N, z = floor(i / N); for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz || x + dx < 0 || z + dz < 0 || x + dx >= N || z + dz >= N) continue; const j = i + dx + dz * N, cost = road[i] + (dx && dz ? 1.414 : 1) * C + (ledge[i] !== ledge[j] ? 1.2 : 0); if (shut(j, hot) || dx && dz && (shut(i + dx, hot) || shut(i + dz * N, hot)) || cost >= road[j] - 1e-4) continue; road[j] = cost; line[b] = j; b = (b + 1) % line.length; } } }
  const sees = (o, x, z, hot, high) => { const l = hypot(x - o.x, z - o.z), n = max(1, Math.ceil(l / .3)); for (let k = 1; k <= n; k++) { const i = cell(o.x + (x - o.x) * k / n, o.z + (z - o.z) * k / n); if (shut(i, hot) || ledge[i] && !high) return false; } return true; };
  const trip = { to: -1, hot: false, t: 0 };
  function walk(o, x, z, hot) {
    if (!made) map(); const to = free(x, z, hot); if (to !== cell(x, z)) [x, z] = mid(to); const far = hypot(x - o.x, z - o.z); if (far < .3) return { x: 0, z: 0, far: 0 }; let u = x - o.x, w = z - o.z; const high = o.y > .6 || !!ledge[cell(o.x, o.z)]; if (!sees(o, x, z, hot, high)) {
      if (trip.to !== to || trip.hot !== hot) { plan(to, hot); trip.to = to; trip.hot = hot; } let i = free(o.x, o.z, hot), p = i; for (let k = 0; k < 9; k++) { const cx = p % N, cz = floor(p / N); let best = p; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const j = p + dx + dz * N; if (cx + dx >= 0 && cz + dz >= 0 && cx + dx < N && cz + dz < N && road[j] < road[best]) best = j; } if (best === p) break; const [mx, mz] = mid(best); if (k && !sees(o, mx, mz, hot, high || ledge[best])) break; p = best; } const [mx, mz] = mid(p); u = mx - o.x; w = mz - o.z; } // видит цель: прямо, нет: по дороге, срезая углы
    const l = hypot(u, w) || 1, k = min(1, max(.4, far * 1.1)); if (o.ground && o.y < .6 && ledge[cell(o.x + u / l * .8, o.z + w / l * .8)]) o.asked?.push('up'); return { x: u / l * k, z: w / l * k, far }; // впереди микросхема: запрыгивает
  }
  const calm = { still: 0, keep: 0 }, stay = (b, x, z) => ({ x: 0, z: 0, face: atan2(x - b.x, z - b.z) });
  function bot(b, o, dt) {
    if (!inside(o) || !inside(b) || o.dead || b.dead || me.mode === 'blackout' || me.mode === 'win') return null; const q = of(o), p = of(b); calm.still = hypot(o.ix ?? 0, o.iz ?? 0) < .15 ? calm.still + dt : 0;
    if (!me.arc) { // к другому концу батарейки: человек уже у неё или искрит. А стоит и думает: бот показывает
      const near = ends.map(e => hypot(o.x - e.x, o.z - e.z)), want = q.s ? -q.s : min(...near) < 4.5 ? (near[0] < near[1] ? -1 : 1) : 0; if (!want && !(me.mode === 'dark' && calm.still > 2.5)) return null; if (me.mode === 'day' && !q.s) return null; const s = want || (p.s || (near[0] > near[1] ? 1 : -1)), e = ends[s > 0 ? 0 : 1];
      if (p.s === s && q.s && hypot(o.x - e.x, o.z - e.z) > E.back - .5) { const go = walk(b, o.x, o.z, true); return go.far ? go : stay(b, o.x, o.z); } const go = walk(b, e.x + cos(B.a) * s * .15, e.z + sin(B.a) * s * .15, false); return go.far > .35 ? go : stay(b, o.x, o.z); // оба искрят, а далеко: бежит навстречу
    }
    const d = hypot(b.x - o.x, b.z - o.z) || 1; let best = null, least = 7; if (me.mode === 'dark') S.items.forEach((t, i) => { const l = hypot(o.x - t.x, o.z - t.z) - t.r - (i === calm.item ? .8 : 0); if (!lit[i] && l < least) { least = l; best = i; } }); calm.item = best ?? -1;
    if (best !== null && least < 4.2) { // человек у вещи: встать напротив, чтобы молния прошла сквозь неё
      const t = S.items[best], a = atan2(t.x - o.x, t.z - o.z); let spot = null; for (const turn of [0, .25, -.25, .5, -.5, .8, -.8, 1.1, -1.1]) { const r = t.r + 1.15, x = t.x + sin(a + turn) * r, z = t.z + cos(a + turn) * r, i = cell(x, z); if (shut(i, true)) continue; const ux = x - o.x, uz = z - o.z, s = ((t.x - o.x) * ux + (t.z - o.z) * uz) / (ux * ux + uz * uz); if (hypot(o.x + ux * s - t.x, o.z + uz * s - t.z) < t.r + .1 && hypot(ux, uz) < E.far - .6) { spot = [x, z]; break; } }
      if (spot) { if (made || (map(), true)) { const go = walk(b, spot[0], spot[1], true); if (hypot(b.x - o.x, b.z - o.z) < E.far - .5 || (b.x - o.x) * go.x + (b.z - o.z) * go.z < 0) return go.far ? go : stay(b, t.x, t.z); } }
    }
    const goal = d > 6 ? 4.4 : d < 2.3 ? 3.6 : 0; if (goal) calm.keep = goal; if (calm.keep) { const x = o.x + (b.x - o.x) / d * calm.keep, z = o.z + (b.z - o.z) / d * calm.keep; if (abs(d - calm.keep) < .5) calm.keep = 0; else { const go = walk(b, x, z, true); if (go.far) return go; } } // держится в четырёх клетках: и не порвать, и не стукнуться
    const v = hypot(o.vx, o.vz); if (v > 1.5 && d > 3.4) { const go = walk(b, b.x + o.vx * .5, b.z + o.vz * .5, true); if (go.far) return go; } return stay(b, o.x, o.z);
  }

  const { hear, quiet } = makeZvuk(me, said, S.at);
  for (const [k, get] of Object.entries({ men: () => men, lit: () => lit, heat: () => heat, through: () => through })) Object.defineProperty(me, k, { get }); // смотрят картинка, звук и проверки
  return Object.assign(me, { step, peek, phone, bot, comet, forget, hear, quiet, reset, blackout, ends, bolt: of, wet, inside, walk, grid: { wall, step: ledge, pool, N }, vid: () => import('./tok-vid.js') });
}
