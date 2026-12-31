// Прицел чиха: мокрое кольцо в середине экрана. Наверху ворота, по кольцу катается капля, её держат наклоном телефона. Пока капля в воротах, вдох тянет брызги к центру.
// Чихнул: кольцо разлетается. Сорвалось: капли падают вниз. Вода настоящая: гнёт то, что за ней, поэтому рисуется поверх готового кадра (air.js).
// Правила в chih.js, где прицел на экране, решает игра: cross { x, y, z, mid }.
// На светлом (бумага, небо, мука) золото и свет теряются, поэтому прицел сам меряет, насколько светло за ним (day): там цвета гуще, контур толще. На тёмном day = 0.
import * as T from './lib/three.js';
import { SMEAR } from './air.js';

const { abs, cos, exp, max, min, sin, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (dt, k) => 1 - exp(-dt * k);
const HALF = 2.7, RADIUS = .125; // половина квадрата в радиусах кольца, радиус в долях высоты экрана
// Средний свет за прицелом: 160 точек готового кадра, и только в четырёх углах квадрата, а не в каждой точке экрана. С 48 точками кольцо подмигивало, когда мимо ехали полосатые вещи
const LIGHT = `uniform sampler2D grab; varying float day;
float light() { float s = 0.; for (int i = 0; i < 160; i++) { float n = float(i), a = n * 2.399963, r = 1.6 * sqrt((n + .5) / 160.); s += dot(texture2D(grab, clamp((at + size * r / ${HALF.toFixed(1)} * vec2(sin(a), cos(a))) * .5 + .5, .002, .998)).rgb, vec3(.3, .59, .11)); } return smoothstep(.46, .76, s / 160.); }`;

const SIGHT = `${SMEAR}
uniform float wide, unit, time, open, mark, stretch, zone, ready, lost, full, itch, lean, jelly, lock, on, fall, side, burst, up, flash, shake, wave, fade; varying vec2 p; varying float day;
const vec3 DARK = vec3(.059, .039, .051); const float TURN = 1.4, PIE = 6.283185; // на столько по кольцу уезжает капля, когда совсем скатилась
float rand(float n) { return fract(sin(n * 91.3458 + 4.7) * 47453.5453); }
float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
void over(inout vec4 c, vec3 rgb, float a) { a = clamp(a, 0., 1.); c = vec4(rgb * a + c.rgb * (1. - a), a + c.a * (1. - a)); }
vec2 rim(float a) { return vec2(sin(a), cos(a)); }
vec2 spin(vec2 q, float a) { float s = sin(a), k = cos(a); return vec2(q.x * k - q.y * s, q.x * s + q.y * k); }
// Кольцо рассыпалось на капли: упали вниз или разлетелись от чиха
float beads(vec2 q) {
  float d = 9.; for (int i = 0; i < 17; i++) { float n = float(i), h = rand(n), h2 = rand(n + 40.), h3 = rand(n + 71.), a = (n + (burst > 0. ? 1.5 : .6) * (h - .5)) / 17. * PIE; vec2 way = rim(a), at;
    if (fall > 0.) { at = way * (1. + fall * .28 * h2) + vec2(side * fall * .3 * h, .5 * fall * h2 - (2.6 + 1.9 * h) * fall * fall); vec2 m = q - at; d = smin(d, length(m) - (.05 + .06 * h2) * (1. - .6 * fall), .10 * (1. - fall)); }
    else { float go = 1. - (1. - burst) * (1. - burst), len = .03 + (.25 + 1.1 * h3 * h3) * go * (1. - burst), w = (.045 + .10 * h2 * h2) * (1. - .75 * burst); at = way * (1. + (.35 + 1.75 * h) * go); vec2 m = q - at; float k = clamp(-dot(m, way) / len, 0., 1.); d = smin(d, length(m + way * k * len) - w * (1. - .86 * k), .08 * (1. - go)); } } return d; } // хвост острый, голова круглая
float drop(vec2 q, out vec2 m) { float a = mark * TURN; vec2 c = rim(a) * 1.115, go = vec2(cos(a), -sin(a)); if (fall > 0.) c += vec2(side * .55 * fall, .55 * fall - 3.9 * fall * fall); m = q - c; float s = dot(m, go); m -= go * clamp(s, min(0., -stretch), max(0., -stretch)); return length(m) - .165 * mix(1., .7, fall); }
float hoop(vec2 q) { float r = length(q), a = atan(q.x, q.y), g = 1. - smoothstep(0., .09, abs(a) - zone * TURN); float wave = .016 * sin(a * 3. + time * 2.3) + .012 * sin(a * 5. - time * 3.1) + jelly * (.10 * sin(a * 2. + time * 31.) + .07 * sin(a * 3. - time * 37.)); return abs(r - 1. - wave) - mix(.034 + .009 * sin(a * 4. + time * 1.7) + .008 * full, .062, g); }
float water(vec2 q) { vec2 m; if (burst > 0.) return beads(q); float d = drop(q, m); return fall > 0. ? min(beads(q), d) : smin(hoop(q), d, .15); }
// Капли, острым концом к центру: n штук, от from длиной len
float spikes(vec2 q, float n, float from, float len, float w) { float s = PIE / n, b = floor(atan(q.x, q.y) / s + .5) * s; vec2 m = spin(q, b); float k = clamp((m.y - from) / len, 0., 1.); return length(vec2(m.x, m.y - from - k * len)) - w * (.22 + .78 * k); }
void main() {
  float px = fwidth(p.y), life = burst > 0. ? 1. - burst * burst : 1.; vec2 q = p / max(open, .02) + vec2(sin(time * 71.), sin(time * 93. + 1.)) * shake * .022; q = spin(q, -lean); vec4 c = vec4(0.);
  vec3 good = mix(mix(vec3(.30, .93, .72), vec3(.08, .80, .62), day), mix(vec3(1., .76, .16), vec3(1., .61, .02), day), smoothstep(.45, 1., ready)), bad = vec3(1., .25, .19), hot = mix(good, bad, lost); float beat = full * (.5 + .5 * sin(time * 17.)), r = length(p / max(open, .02)), a = atan(q.x, q.y), whole = burst > 0. || fall > 0. ? 0. : 1.;

  /* вдох: брызги тянет к центру, чем больше силы, тем быстрее и гуще */
  if (whole > .5) { float n = 20., t = spin(p, .5 * r).x, s = PIE / n; vec2 w = spin(p, .42 * r); float i = floor(atan(w.x, w.y) / s + .5), h = rand(mod(i + n, n)), f = fract(time * mix(.75, 2.1, ready) * (.75 + .5 * h) + h * 7.3), from = mix(2.25, .52, f * (.35 + .65 * f)); vec2 m = spin(w, i * s); float len = .07 + .26 * f * (.4 + ready), k = clamp((m.y - from) / len, 0., 1.), d = length(vec2(m.x, m.y - from - k * len)) - (.013 + .017 * h + .012 * ready) * (.3 + .7 * (1. - k)), a_ = smoothstep(0., .25, f) * (1. - smoothstep(.86, 1., f)) * step(h, .35 + .65 * ready + .2 * itch) * (.35 + .65 * ready) * (1. - .7 * lost) * (1. - smoothstep(.96, 1., open) * 0.);
    a_ = min(1., a_ * (1. + .5 * day)); over(c, DARK, a_ * .55 * (1. - smoothstep(.016 - px, .016 + px, d))); over(c, mix(mix(vec3(.86, .97, 1.), vec3(.42, .78, .95), day), good, (.55 + .4 * day) * ready), a_ * (1. - smoothstep(-px, px, d))); }

  /* вода */
  { vec2 m, e = vec2(.012, 0.); float d = water(q); vec2 n = whole > .5 ? vec2(water(q + e.xy) - water(q - e.xy), water(q + e.yx) - water(q - e.yx)) / .024 : vec2(dFdx(d), dFdy(d)) / px * open; /* разлёт считаем один раз, а не пять */ drop(q, m); float ball = burst > 0. ? 0. : 1. - smoothstep(.09, .185, length(m)), g = whole * (1. - smoothstep(0., .09, abs(a) - zone * TURN)), k = clamp(-d / .05, 0., 1.), slope = 1. - k; vec2 bend = mix(n * slope, m / .17, ball); float steep = clamp(length(bend), 0., 1.);
    over(c, vec3(1., .50, 0.), day * (.34 * full + .30 * beat) * exp(-max(d, 0.) * 5.) * life * (1. - fall)); float edge = .026 + .010 * day; over(c, DARK, (.42 * exp(-max(d, 0.) * 13.) + .9 * (1. - smoothstep(edge - px, edge + px, d))) * life);
    c.rgb += hot * exp(-max(d, 0.) * 9.) * (.10 + .26 * ready * g + .25 * beat + .3 * flash) * life * (1. - fall) * (1. - .8 * day);
    float in_ = 1. - smoothstep(-px, px, d); vec2 at = gl_FragCoord.xy / screen, way = -bend * steep * unit * vec2(1. / wide, 1.) * mix(.30, .34, ball); vec3 back = vec3(pick(at + way * 1.12).r, pick(at + way).g, pick(at + way * .88).b);
    vec3 tint = mix(mix(mix(vec3(.80, .96, 1.), vec3(.66, .89, .99), day), mix(vec3(1., .86, .42), vec3(1., .69, .08), day), full), hot, max(g, ball)); tint = mix(tint, bad, lost * .75 * (1. - max(g, ball))); if (burst > 0.) tint = mix(vec3(.80, .96, 1.), hot, .7); float thick = burst > 0. ? .82 : mix(.60 + (.2 + .14 * day) * full, mix(.88, .72, ball), max(g, ball)); vec3 col = mix(back * 1.15, tint, thick);
    col *= mix(1., .62, smoothstep(.55, 1., steep)); col += .30 * tint * smoothstep(.2, .9, dot(bend, vec2(.55, -.8))); // свет сверху слева, снизу отсвет
    col += (smoothstep(.52, .95, dot(bend, vec2(-.55, .8))) * .75 + ball * smoothstep(.36, .14, length(m / .165 - vec2(-.36, .42))) * .95) * (1. - .4 * lost);
    over(c, mix(col, vec3(1., .98, .9), max(flash, .35 * beat * (1. - .7 * day))), in_ * life); }

  /* края ворот */
  if (whole > .5) { vec2 m = spin(vec2(abs(q.x), q.y), zone * TURN); float d = length(vec2(m.x, m.y - clamp(m.y, .90, 1.20))) - .021; over(c, DARK, .9 * (1. - smoothstep(.028 - px, .028 + px, d))); over(c, mix(vec3(1.), hot, .25 + .5 * lost), 1. - smoothstep(-px, px, d)); }

  /* середина: куда полетит. Звезда из капель сжимается, на цели смыкается колечко, под ноги: стрелки вверх */
  { float k = smoothstep(0., 1., ready), from = mix(.50, .17, k) * (1. + .5 * lock) + 2.2 * burst, len = mix(.10, .19, k), w = mix(.026, .042, k) * (1. + .5 * lock), star = spikes(spin(p, .39 * (1. - k) + .5 * lock), 8., from, len, w), show = (1. - fall * 2.2) * life * (1. - up) * mix(.45, 1., itch) * open, dot_ = r - .026 - .014 * on, ring = abs(r - mix(.40, .115, 1. - lock)) - .014, see = (1. - fall * 2.) * whole * (1. - up) * open; vec3 tone = mix(mix(vec3(1.), good, .35 + .65 * k), bad, lost * .8);
    over(c, DARK, show * (.3 * exp(-max(star, 0.) * 22.) + .8 * (1. - smoothstep(.022 - px, .022 + px, star)))); over(c, mix(tone, vec3(1., .98, .9), max(flash, .5 * beat)), show * (1. - smoothstep(-px, px, star)));
    over(c, DARK, see * .85 * (1. - smoothstep(.02 - px, .02 + px, min(dot_, ring + 9. * (1. - step(.01, on)))))); over(c, vec3(1.), see * (1. - smoothstep(-px, px, dot_))); over(c, mix(vec3(1.), tone, .5), see * on * (1. - smoothstep(-px, px, ring)));
    if (up > .01 && whole > .5) for (int i = 0; i < 3; i++) { float f = fract(time * 1.5 + float(i) / 3.); vec2 m = vec2(abs(p.x), p.y + .42 - f * .9); float s = dot(m, vec2(.7071, -.7071)), v = length(m - vec2(.7071, -.7071) * clamp(s, 0., .34)) - .05, z = up * smoothstep(0., .25, f) * (1. - smoothstep(.7, 1., f)); over(c, DARK, z * .85 * (1. - smoothstep(.028 - px, .028 + px, v))); over(c, mix(vec3(1.), good, .75), z * (1. - smoothstep(-px, px, v))); } }
  if (wave > 0. && wave < 1. || burst > 0.) { float f = burst > 0. ? burst : wave, R = burst > 0. ? 1. + 1.25 * (1. - (1. - f) * (1. - f)) : mix(.18, 1.02, 1. - (1. - f) * (1. - f)), a_ = (1. - f) * (burst > 0. ? .7 : .85); vec3 k = 1. - smoothstep(vec3(.012), vec3(.034), abs(r - R - vec3(.014, 0., -.014))); float m = max(k.r, max(k.g, k.b)) * a_; c = vec4(k * a_ + c.rgb * (1. - m), m + c.a * (1. - m)); }
  gl_FragColor = c * fade;
}`;

/* ---------- подсказка: телефон, который наклоняют, и несколько слов ---------- */
const PHONE = `
uniform float angle, press, fade; varying vec2 p;
float box(vec2 q, vec2 b, float r) { vec2 d = abs(q) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
void over(inout vec4 c, vec3 rgb, float a) { a = clamp(a, 0., 1.); c = vec4(rgb * a + c.rgb * (1. - a), a + c.a * (1. - a)); }
void main() {
  float s = sin(angle), k = cos(angle); vec2 q = mat2(k, -s, s, k) * p; float px = fwidth(p.y), body = box(q, vec2(.66, .33), .09), glass = box(q, vec2(.60, .27), .045), in_ = 1. - smoothstep(-px, px, glass), off = 1. - press; vec4 c = vec4(0.); vec3 gold = vec3(1., .78, .20);
  over(c, vec3(0.), .5 * exp(-max(body, 0.) * 14.)); over(c, vec3(.95, .96, 1.), 1. - smoothstep(-px, px, body)); over(c, vec3(.07, .085, .14), in_); over(c, gold, in_ * step(0., q.x) * (.16 + .34 * press)); over(c, vec3(1.), in_ * (1. - smoothstep(px * .5, px * 1.4, abs(q.x))) * .3);
  vec2 at = vec2(.31, 0.); over(c, gold, in_ * (1. - smoothstep(px, px * 2.5, abs(length(q - at) - .185) - .018)) * press);
  // Палец из правого нижнего угла. Поднят: дальше от экрана, крупнее и с тенью
  vec2 tip = at + vec2(.09, -.02) * off, dir = normalize(vec2(.50, -.62)), f = q - tip; float w = .11 * (1. + .22 * off), t = clamp(dot(f, dir), 0., 1.2), d = length(f - dir * t) - w - t * .035, ends = 1. - smoothstep(.62, .95, t); vec2 g = q - tip - vec2(.07, -.10) * off; float ts = clamp(dot(g, dir), 0., 1.2), ds = length(g - dir * ts) - w - ts * .035;
  over(c, vec3(0.), .45 * (1. - smoothstep(-.03, .05, ds)) * ends * in_); over(c, vec3(.13, .07, .06), (1. - smoothstep(-px, px, d - .024)) * ends); over(c, mix(vec3(1., .80, .66), vec3(.93, .62, .47), smoothstep(-.1, .02, d) * .8), (1. - smoothstep(-px, px, d)) * ends);
  gl_FragColor = c * fade;
}`;
const WORDS = ['Наклоняй телефон: держи каплю', 'Целься и отпускай', 'Отпускай!', 'Верни каплю!', 'Сорвалось', 'Отпусти: взлетишь'], ROW = 128, KEEP = 0, AIM = 1, GO = 2, BACK = 3, LOST = 4, FLY = 5, COLOR = { [GO]: '#ffc72e', [BACK]: '#ff9d92', [LOST]: '#ff9d92', [FLY]: '#ffe08a' };
function atlas() { // одна картинка на все слова. Шрифт мог ещё не загрузиться: догрузится, перерисуем
  const el = document.createElement('canvas'); el.width = 1024; el.height = ROW * WORDS.length; const c = el.getContext('2d'), t = new T.CanvasTexture(el), long = WORDS.map(() => 1); t.generateMipmaps = true; t.anisotropy = 4;
  const write = () => { c.clearRect(0, 0, el.width, el.height); c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; WORDS.forEach((w, i) => { const font = px => `700 ${px}px "Golos Text", Arial, sans-serif`; c.font = font(60); const size = min(60, 60 * 950 / c.measureText(w).width), y = ROW * (i + .5) + 2; c.font = font(size); long[i] = c.measureText(w).width / 1024; c.strokeStyle = '#10131c'; c.lineWidth = 13; c.shadowColor = 'rgba(8, 10, 18, .85)'; c.shadowBlur = 20; c.strokeText(w, 512, y); c.shadowBlur = 0; c.shadowColor = 'transparent'; c.strokeText(w, 512, y); c.fillStyle = COLOR[i] ?? '#ffffff'; c.fillText(w, 512, y); }); t.needsUpdate = true; };
  write(); document.fonts?.load('700 60px "Golos Text"', WORDS.join('')).then(write, () => {}); return { map: t, long };
}

export function makeSight(air, camera) {
  const flat = new T.BufferGeometry(); flat.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); flat.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); flat.setIndex([0, 1, 2, 0, 2, 3]);
  const own = (list, more) => ({ ...Object.fromEntries(list.map(k => [k, { value: 0 }])), at: { value: new T.Vector2() }, size: { value: new T.Vector2() }, ...more }), PLACE = more => `uniform vec2 at, size; ${more[0]} void main() { ${more[1]} gl_Position = vec4(at + position.xy * size, 0., 1.); }`;
  const add = (uniforms, vertexShader, fragmentShader, order) => { const m = new T.Mesh(flat, new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false, toneMapped: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = order; air.scene.add(m); return m; };
  const u = own(['wide', 'unit', 'time', 'open', 'mark', 'stretch', 'zone', 'ready', 'lost', 'full', 'itch', 'lean', 'jelly', 'lock', 'on', 'fall', 'side', 'burst', 'up', 'flash', 'shake', 'wave', 'fade'], air.uniforms), h = own(['row', 'fade'], { map: { value: null } }), f = own(['angle', 'press', 'fade']);
  const ring = add(u, PLACE([`varying vec2 p; ${LIGHT}`, `p = position.xy * ${HALF.toFixed(1)}; day = light();`]), SIGHT, 40), text = add(h, PLACE(['uniform float row; varying vec2 to;', `to = vec2(uv.x, 1. - (row + 1. - uv.y) / ${WORDS.length}.);`]), 'uniform sampler2D map; uniform float fade; varying vec2 to; void main() { vec4 c = texture2D(map, to); gl_FragColor = vec4(c.rgb * c.a, c.a) * fade; }', 41), phone = add(f, PLACE(['varying vec2 p;', 'p = position.xy;']), PHONE, 41), all = [ring, text, phone];
  const s = { time: 0, key: null, was: null, open: 0, pop: 9, lost: 0, lean: 0, jelly: 0, lock: 9, on: 0, up: 0, burst: 9, full: 9, fall: 9, taught: 0, away: 0, x: 0, y: 0, last: null, side: 1 }, spot = new T.Vector3(), calm = () => !!globalThis.Pult?.settings?.calm; let words = null;

  // Где прицел на экране, −1..1. Игра места не дала: точка перед лицом, но не у самого края
  function place(o, c, cross) {
    if (cross?.mid) { s.x = s.y = 0; return; } const a = c?.aim ?? { x: o.fx, y: 0, z: o.fz }, q = cross ?? { x: o.x + a.x * 6, y: o.y + .95 + a.y * 6, z: o.z + a.z * 6 };
    spot.set(q.x, q.y, -q.z).applyMatrix4(camera.matrixWorldInverse); if (spot.z > -.2) return; spot.applyMatrix4(camera.projectionMatrix); const y = 1 - RADIUS * 2.6, x = 1 - RADIUS * 2.6 / camera.aspect; s.x = clamp(spot.x, -x, x); s.y = clamp(spot.y, -y + .16, y);
    if (cross && o.low) { spot.set(o.x, o.y + .8, -o.z).project(camera); s.y = clamp(max(s.y, spot.y + RADIUS * 2.15), -y, y); } // в лазе камера сразу за дедом: кольцо поднимается над головой
  }
  // hero: бородатый. cross: { x, y, z, mid }, null: прицел не нужен (деда ведёт бот). tilt: каплю держат наклоном. events: события этого кадра. Звать после того, как камера встала
  function draw(o, dt, { cross, tilt, events = [] } = {}) {
    const c = o?.chih ?? null, phase = c?.phase ?? null, tickle = phase === 'tickle', live = tickle || phase === 'inhale', fresh = tickle && cross !== null && s.key !== c; s.time += dt; for (const k of ['pop', 'lock', 'burst', 'full', 'fall']) s[k] += dt;
    if (fresh) { s.key = c; s.taught++; Object.assign(s, { open: .5, pop: 0, lost: 0, jelly: 1, lock: 9, on: 0, up: 0, burst: 9, full: 9, fall: 9, away: 0 }); } if (phase === 'sneeze' && s.was === 'inhale') s.burst = 0; if (phase === 'flop' && s.was !== 'flop') { s.fall = 0; s.side = c.mark < 0 ? -1 : 1; } if (events.includes('lock')) s.lock = 0; if (events.includes('full')) s.full = 0; if (events.includes('itch')) { s.jelly = max(s.jelly, .45); }
    s.was = phase; const show = cross !== null && s.open > 0 && (live || phase === 'sneeze' && s.burst < .3 || phase === 'flop' && s.fall < .6);
    if (!show) { s.open = max(0, s.open - dt / .15); ring.visible = s.open > 0 && s.burst > .3 && s.fall > .6; text.visible = phone.visible = false; h.fade.value = f.fade.value = 0; if (ring.visible) { u.open.value = .8 + .2 * s.open; u.fade.value = s.open; air.want = true; } else s.open = 0; return ring.visible; } // передумал: прицел гаснет, а не пропадает
    place(o, c, cross); const out = tickle && abs(c.mark) > c.zone ? 1 : 0, up = live && c.target?.kind === 'up' ? 1 : 0, still = calm();
    s.open = min(1, s.open + dt / .1); s.jelly *= exp(-dt * 7); s.lost += (out - s.lost) * ease(dt, 20); s.lean += ((tickle ? clamp(c.lean ?? 0, -1, 1) : 0) * .16 - s.lean) * ease(dt, 22); s.on += ((live && c.target && !up ? 1 : 0) - s.on) * ease(dt, 18); s.up += (up - s.up) * ease(dt, 16); if (out) s.away = .3; else s.away -= dt;
    const pop = 1 + .5 * max(0, 1 - s.pop / .12) ** 2 + .18 * (s.lock < .15 ? sin(PI * min(1, s.lock / .15 + .35)) : 0) * (1 - s.lock / .15 > 0 ? 1 : 0), squeeze = phase === 'inhale' ? 1 - .34 * min(1, c.time / .13) ** 2 : 1, size = RADIUS * (cross?.mid === false ? .84 : 1) * (camera.aspect < 1.2 ? .8 : 1) * mix(1.14, .94, c.ready) * (1 + .05 * exp(-s.full * 7));
    ring.visible = true; air.want = true; u.at.value.set(s.x, s.y); u.wide.value = camera.aspect; u.unit.value = size; u.size.value.set(size * HALF * 2 / camera.aspect, size * HALF * 2); u.time.value = s.time % 100; u.open.value = pop * squeeze; u.wave.value = min(1, (s.lock + dt) / .25); u.mark.value = c.mark; u.stretch.value = clamp(c.speed * .07, -.16, .16); u.zone.value = c.zone; u.ready.value = c.ready; u.lost.value = phase === 'flop' ? 1 : s.lost; u.full.value = c.full && phase !== 'flop' ? 1 : 0; u.itch.value = c.itch ? 1 : 0; u.lean.value = s.lean; u.jelly.value = still ? 0 : s.jelly; u.lock.value = exp(-s.lock * 14); u.on.value = s.on; u.fall.value = phase === 'flop' ? clamp(s.fall / .6, .001) : 0; u.side.value = s.side; u.burst.value = phase === 'sneeze' ? clamp(s.burst / .3, .001) : 0; u.up.value = s.up; u.flash.value = phase === 'inhale' ? min(1, c.time / .13) : max(.9 * exp(-s.full * 8), .5 * exp(-s.pop * 14)); u.shake.value = still ? 0 : max(c.shake, c.full ? .45 : 0); u.fade.value = s.open;

    /* слова: первые разы, над кольцом, рядом с каплей: внизу стоит дед с пером. Пока капля не в воротах, «отпускай» соврёт */
    const novice = s.taught <= 3, row = phase === 'flop' ? LOST : s.away > 0 && tickle ? BACK : c.full ? (up ? FLY : GO) : c.itch && (tilt === false || c.held > 1.3) ? (up ? FLY : AIM) : tilt === false ? AIM : KEEP, say = novice && phase !== 'inhale' && phase !== 'sneeze' && c.held > .1 ? 1 : 0; words ??= atlas(); h.map.value = words.map; if (row !== h.row.value) { h.row.value = row; h.fade.value = 0; }
    h.fade.value += (say - h.fade.value) * ease(dt, 12); text.visible = h.fade.value > .02; const tall = .021 * (row === GO ? 1.25 + .05 * sin(s.time * 12) : 1), broad = tall * 1024 / 96, off = (size * 1.42 + .042) * 2, low = s.y + (s.y + off < .955 ? off : -off), icon = row === KEEP ? 1 : 0; f.fade.value += ((icon ? say : 0) - f.fade.value) * ease(dt, 14); phone.visible = f.fade.value > .02;
    /* на двоих прицел бывает у края экрана, а строка со значком видна целиком */
    const part = 2 / camera.aspect, half = broad * words.long[row], left = half + .115 * f.fade.value, wide = 1 / part - .02, x = clamp(s.x / part + .034 * f.fade.value, left - wide, wide - half) * part; h.at.value.set(x, low); h.size.value.set(broad * part, tall * 2 * ROW / 96); f.at.value.set(x - (half + .055) * part, low); f.size.value.set(.056 * 2 / camera.aspect, .056 * 2); f.angle.value = .30 * sin(s.time * 4.4); f.press.value = 1;
    return true;
  }
  return { draw, meshes: all, warm() { words ??= atlas(); h.map.value = words.map; } };
}
