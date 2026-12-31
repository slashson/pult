// Прицел зуба: челюсти. Цели нет: раскрыты и ищут там, куда полетит зуб, ближе к середине экрана. Подхват поймал цель: прыгают на неё, смыкаются и золотеют. Зуб долетел: захлопнулись.
// Куда целится, решает zub.js (o.tooth.cross), здесь только картинка. На спину деду не садится: цели нет, стоит у него над головой, цель за ним, и челюсти видно из-за него. Общее с прицелом чиха (pricel.js): размер на экране, тёмный кант, вздрагивает и пускает кольцо, когда поймал, а золото значит «отпускай».
import * as T from './lib/three.js';
import { MIX } from './air.js';
import { ZUB } from './zub.js';

const { abs, cos, exp, hypot, max, min, sin, sqrt, tan, PI } = Math, clamp = (v, a = 0, b = 1) => max(a, min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = (dt, k) => 1 - exp(-dt * k);
const HALF = 1.75, RIM = .008, HIGH = .46; // половина квадрата в радиусах челюстей, толщина канта и докуда вверх от середины экрана поднимается прицел без цели, в половинах высоты экрана
const SKULL = .27, VEIL = .8; // голова деда, в клетках, и насколько она закрывает прицел, который стоит за ней: чуть-чуть видно всегда
const R = { none: .165, hook: .15, mate: .15, thing: [.13, .22] }; // радиус, в половинах высоты экрана

const JAWS = `
varying vec2 p; uniform float time, open, show, gold, snap, wave, rim, pip, hard; uniform vec2 rush; uniform vec4 who, trunk; const vec3 INK = vec3(.059, .039, .051);
void over(inout vec4 c, vec3 rgb, float a) { a = clamp(a, 0., 1.); c = vec4(rgb * a + c.rgb * (1. - a), a + c.a * (1. - a)); }
float box(vec2 q, vec2 b, float r) { vec2 d = abs(q) - b + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
float rod(vec2 q, vec2 a, vec2 b, float r0, float r1) { vec2 d = b - a; float k = clamp(dot(q - a, d) / dot(d, d), 0., 1.); return length(q - a - d * k) - mix(r0, r1, k); }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.) / k; return min(a, b) - h * h * k * .25; }
vec3 metal(vec2 n) { float h = n.y * .5 + .5; vec3 c = mix(vec3(.62, .29, .03), vec3(1., .74, .20), smoothstep(.05, .55, h)); return mix(c, vec3(1., .95, .70), smoothstep(.62, .95, h) * .85); }
vec4 jaws(vec2 at, float px) {
  vec4 c = vec4(0.); float gum = 9., bite = 9., mine = 0., arc = 0.; vec2 on = vec2(0.);
  for (int s = 0; s < 2; s++) {
    float g = s == 0 ? 1. : -1.; vec2 q = vec2(at.x, at.y * g - open * .36); float r = length(q), a = atan(q.x, q.y), st = .405, id = clamp(floor(a / st) + .5, -2.5, 2.5), far = max(abs(a) - 1.33, 0.) * r;
    float mid = abs(r - .915 - .012 * cos(a / st * 6.2832)), d = length(vec2(far, max(mid - .045, 0.))) - .062; if (d < gum) { gum = d; arc = (r - .915) / .10; }
    float k = abs(id), dog = step(1., k) * step(k, 2.), len = .30 + .055 * dog - .075 * step(2., k), t = clamp((.86 - r) / len, 0., 1.), w = .150 * (1. - (.10 + .66 * dog) * t * t); vec2 l = vec2((a - id * st) * min(r, .86), .86 - r - len * .5); d = box(vec2(l.x * .150 / w, l.y), vec2(.137, len * .5 + .04), .062); if (r < .4) d = max(d, .46 - r); if (d < bite) { bite = d; mine = s == 0 && id == 1.5 ? 1. : 0.; on = vec2(l.x / w, t); }
  }
  vec2 e = vec2(abs(at.x) - 1.04 - .06 * open + .10 * gold, at.y); float tick = length(vec2(max(abs(e.x) - .075, 0.), e.y)) - .030, all = min(min(gum, bite), tick); over(c, INK, .34 * exp(-max(all, 0.) * 11.)); c.rgb += mix(vec3(1., .62, .14), vec3(1., .16, .08), hard) * exp(-max(all, 0.) * 7.) * .42 * gold; over(c, INK, 1. - smoothstep(rim - px, rim + px, all));
  vec3 bone = mix(vec3(1., .99, .95), vec3(.80, .73, .62), smoothstep(-.1, 1.1, on.x * .75 + .25 * on.y)) * mix(.80, 1., smoothstep(0., .35, on.y)); bone += .22 * smoothstep(.20, .05, abs(on.x + .42)) * smoothstep(.1, .3, on.y) * smoothstep(.95, .7, on.y); vec3 own = metal(vec2(0., .75 - on.x * 1.1 - .3 * on.y)) + smoothstep(.16, 0., abs(on.x * .6 + on.y - fract(time * .45) * 5. + 1.)) * .6;
  over(c, mix(bone, own, mine), 1. - smoothstep(-px, px, bite)); vec3 pink = mix(vec3(.80, .20, .25), vec3(1., .50, .47), smoothstep(-.7, .35, arc)) + .28 * smoothstep(.22, .0, abs(arc - .38)); over(c, INK, (1. - smoothstep(rim * .5 - px, rim * .5 + px, gum)) * .9);
  over(c, mix(vec3(1., .97, .90), metal(vec2(0., e.y * 16. + .3)), gold), 1. - smoothstep(-px, px, tick)); over(c, mix(pink, mix(metal(vec2(0., arc)), vec3(.95, .20, .12), hard * .6), gold), 1. - smoothstep(-px, px, gum)); c.rgb = mix(c.rgb, vec3(1., .97, .84) * c.a, snap * snap * .75); return c;
}
// Посередине золотой зуб: он сюда и прилетит
void tooth(inout vec4 c, vec2 q, float px) {
  float a = .30 * sin(time * 4.3), s = sin(a), k = cos(a); q = mat2(k, -s, s, k) * q / pip; px /= pip; float crown = box(q - vec2(0., .055), vec2(.125, .088), .060) + .020 * smoothstep(.07, 0., abs(q.x)) * step(.08, q.y), d = melt(crown, min(rod(q, vec2(-.062, .0), vec2(-.082, -.155), .052, .020), rod(q, vec2(.062, .0), vec2(.082, -.155), .052, .020)), .05), r = rim / pip;
  over(c, INK, .4 * exp(-max(d, 0.) * 14.)); over(c, INK, 1. - smoothstep(r - px, r + px, d)); over(c, metal(vec2(0., q.y * 5. - q.x * 3. + .15)) + smoothstep(.05, .0, length(q - vec2(-.055, .085))) * .5, 1. - smoothstep(-px, px, d));
}
void main() {
  float px = fwidth(p.y); vec2 split = rush + p / max(length(p), .05) * snap * .085; vec4 c;
  if (dot(split, split) > 2e-5) { vec4 r = jaws(p - split, px), g = jaws(p, px), b = jaws(p + split, px); c = vec4(r.r, g.g, b.b, (r.a + g.a + b.a) / 3.); } else c = jaws(p, px);
  if (pip > .04) tooth(c, p, px);
  if (wave < 1.) { float r = length(p), at = mix(.98, 1.66, 1. - (1. - wave) * (1. - wave)), w = mix(.035, .012, wave), k = pow(1. - wave, 1.3); vec3 q = (r - at - vec3(.05, 0., -.05) * (1. - wave)) / w; vec3 l = exp(-q * q); over(c, INK, k * .3 * exp(-abs(r - at) * 16.)); c = vec4(c.rgb + l * vec3(1., .95, .80) * k, max(c.a, k * .5 * l.g)); }
  if (who.w > 0.) c *= 1. - who.w * (1. - smoothstep(-.03, .05, min(length(p - who.xy) - who.z, rod(p, trunk.xy, trunk.zw, who.z * .78, who.z * .72))));
  gl_FragColor = c * show;
}`;

export function makeJaws(camera, level) {
  const u = Object.fromEntries(['time', 'open', 'show', 'gold', 'snap', 'wave', 'rim', 'pip', 'hard'].map(k => [k, { value: 0 }])); Object.assign(u, { rush: { value: new T.Vector2() }, spot: { value: new T.Vector3() }, wide: { value: 1 }, who: { value: new T.Vector4() }, trunk: { value: new T.Vector4() } });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: `varying vec2 p; uniform vec3 spot; uniform float wide; void main() { p = position.xy * ${HALF}; gl_Position = vec4(spot.x / wide + p.x * spot.z / wide, spot.y + p.y * spot.z, 0., 1.); }`, fragmentShader: JAWS, toneMapped: false, depthTest: false, ...MIX })); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 12;
  const V = () => new T.Vector3(), at = V(), from = V(), from2 = V(), goal = V(), eye = V(), a = V(), b = V(), me = { x: 0, y: 0, r: 0, w: 1 }, s = { state: null, on: null, k: 1, show: 0, r: R.none, r0: R.none, r1: R.none, open: 0, v: 0, gold: 0, snap: 0, wave: 1, kick: 0, pip: 0, q: 1, l: 0, pass: 1, got: false, done: false, x: 0, y: 0, fresh: true }, calm = () => !!globalThis.Pult?.settings?.calm;
  // Точка на экране: x и y в половинах высоты, w: половина высоты экрана в клетках на такой глубине
  const seen = p => { eye.copy(p).applyMatrix4(camera.matrixWorldInverse); const w = max(.2, -eye.z) * tan(camera.fov * PI / 360), back = -eye.z < .2; return { x: eye.x / w, y: back ? -9 : eye.y / w, w, back }; };
  // Цели нет: на пути зуба, но не выше HIGH, чтобы прицел не прятался у верхнего края, и не на голове деда. Луч сошёл с угла стены: дальность доезжает, а не прыгает
  // Палец увёл вверх: прицелу можно выше. Увёл вниз: стоит в полу, даже у самых ног, и дед закрывает его собой
  function free(o, end, out, dt) {
    const lift = o.tooth?.lift ?? 0, high = HIGH + .24 * clamp(lift / .7), over = clamp((lift + .25) / .2);
    a.set(o.x, o.y + 1.05, -o.z); b.set(end.x, end.y, -end.z); const l = a.distanceTo(b) || 1; s.l = s.fresh ? l : dt ? s.l + (l - s.l) * ease(dt, 20) : s.l; b.sub(a).multiplyScalar(s.l / l).add(a);
    let q = 1; for (; q > .3; q -= .05) { const e = seen(out.lerpVectors(a, b, q)); if (!e.back && e.y < high && abs(e.x) < camera.aspect * .7) break; }
    // Прижался спиной к стене и целится в небо: камера висит над ним, и конец пути у неё за спиной. Прицел тогда ближе к деду, а не у нижнего края
    while (q > .06 && seen(out.lerpVectors(a, b, q)).back) q -= .03; s.q = s.fresh || !dt || seen(out.lerpVectors(a, b, s.q)).back ? q : s.q + (q - s.q) * ease(dt, 12); s.pass = min(1, s.q * s.l / l); out.lerpVectors(a, b, s.q);
    const e = seen(out), far = R.none * 1.1 + me.r, dx = e.x - me.x, up = abs(dx) < far ? min(me.y + sqrt(far * far - dx * dx), high + .12) - e.y : 0; return up > 0 ? out.addScaledVector(b.setFromMatrixColumn(camera.matrixWorld, 1), up * e.w * over) : out;
  }
  const place = (T0, out) => { const p = level.tooth.where(T0); return out.set(p.x, p.y + (T0.kind === 'hook' ? .31 : 0), -p.z); }, size = (T0, p) => !T0 ? R.none : T0.kind === 'thing' ? T0.t.ring ? R.thing[0] : clamp((T0.t.reach ?? .6) * .95 / seen(p).w, ...R.thing) : R[T0.kind];
  const land = power => { s.snap = calm() ? 0 : power; s.wave = power > .5 ? 0 : 1; s.kick = power; s.v = -15 * power; };

  // Отдаёт, где прицел в клетках сцены и какого он там размера: туда тянется пунктир. null: прицела нет
  // skull: середина головы деда на сцене
  // hide: деда забрал себе сосед по экрану. Прицел гаснет сразу и в следующий раз начинает с чистого листа
  return { mesh, at, hide() { mesh.visible = false; Object.assign(s, { state: null, on: null, show: 0, snap: 0, fresh: true, got: false, done: false }); return null; }, draw(o, bot, dt, skull) {
    const z = o.tooth, state = z?.state ?? null, aims = state === 'out' || state === 'aim', fly = state === 'fly', was = s.state, c = aims ? z.cross : null, T0 = aims ? c?.target : z?.target ?? null, live = aims ? !!c && !(bot && !T0) : fly && s.show > 0 && !s.done; s.state = state; u.time.value = (u.time.value + dt) % 1000;
    if (!live && s.show <= 0) { mesh.visible = false; s.fresh = true; s.on = null; s.got = s.done = false; return null; }
    if (aims) s.done = false; const x0 = s.x, y0 = s.y; let caught = false; { const { x, y, w } = seen(skull); Object.assign(me, { x, y, w, r: SKULL / w }); }
    if (live) {
      if (T0) place(T0, goal); else free(o, aims ? c.end : z.way.end, goal, aims ? dt : 0);
      if (aims) {
        const key = T0 ? T0.hook ?? T0.t ?? T0.o : null; if (s.fresh) { if (T0) { a.set(o.x, o.y + 1.05, -o.z); from.lerpVectors(a, goal, .45); s.r0 = R.none; } else from.copy(goal); at.copy(from); s.r = s.r0 = R.none; s.k = 0; s.open = .1; s.v = 0; s.gold = s.pip = 0; s.got = false; } else if (key !== s.on) { from.copy(at); s.r0 = s.r; s.k = 0; }
        s.on = key; s.fresh = false; const k = min(1, c.time / (T0 ? ZUB.leap : .16)), got = !!T0 && c.rang; caught = got && !s.got; s.got = got; s.k = k; const e = T0 ? k * k * (3 - 2 * k) : 1 - (1 - k) ** 3; at.lerpVectors(from, goal, e); s.r1 = size(T0, goal) * (bot ? .72 : 1); s.r = mix(s.r0, s.r1, e); if (caught) land(1);
      } else at.copy(goal);
    } else if (z?.target && s.done) place(z.target, at);
    // Зуб долетел: захлопнулись. Мимо: клацнули впустую, когда он пролетел сквозь прицел
    if (!s.done && (fly ? !T0 && z.time / z.full >= s.pass : was === 'fly')) { s.done = true; land(T0 && !fly ? 1 : .45); s.open = min(s.open, .25); s.v = -20; }
    const rest = s.done ? -.05 : fly ? 1 : !live ? .9 : T0 && s.got ? .17 + .11 * abs(sin(u.time.value * 5.2)) ** 3 : T0 ? .85 : state === 'out' ? .2 + .5 * clamp(z.time / z.full) ** 2 + .05 * sin(u.time.value * 70) : .72 + .05 * sin(u.time.value * 3.1); if (was === 'out' && state === 'aim' && !T0) s.v += 7;
    for (let n = max(1, Math.ceil(dt * 240)), h = dt / n; n > 0; n--) { s.v += ((rest - s.open) * 1500 - s.v * 38) * h; s.open += s.v * h; } s.open = max(s.open, -.10);
    const gone = !live && !(s.done && s.snap > .45); s.show = live ? min(1, s.show + dt / .12) : gone ? max(0, s.show - dt / .15) : s.show; s.gold += ((T0 && (s.got || !aims) ? 1 : 0) - s.gold) * ease(dt, 26); s.snap *= exp(-dt * 11); s.wave = min(1, s.wave + dt / .25); s.kick = max(0, s.kick - dt / .15); s.pip += ((live && !T0 && state !== 'out' ? 1 : 0) - s.pip) * ease(dt, 18);
    let e = seen(at); if (e.back) { from2.set(o.x, o.y + .9, -o.z); for (let k = .9; k > 0 && e.back; k -= .1) e = seen(a.lerpVectors(from2, at, k)); } const r = s.r * (1 + .5 * (live && aims ? (1 - s.show) ** 2 : 0)) * (1 + .18 * s.kick) * (s.done ? mix(1, .74, 1 - s.snap) : 1), edge = r * 1.2; s.x = clamp(e.x, edge - camera.aspect, camera.aspect - edge); s.y = clamp(e.y, edge - 1, 1 - edge);
    const quick = dt && s.k < 1 && s.show > .3 && !calm() ? .010 / dt / r : 0; u.rush.value.set(clamp((s.x - x0) * quick, -.08, .08), clamp((s.y - y0) * quick, -.08, .08)); u.spot.value.set(s.x, s.y, r); u.wide.value = camera.aspect; u.rim.value = RIM / r; for (const k of ['open', 'gold', 'snap', 'wave', 'pip']) u[k].value = s[k]; u.hard.value = 0; u.show.value = s.show * (bot ? .7 : T0 ? 1 : .92); mesh.visible = true;
    { const n = seen(a.set(o.x, o.y + .55, -o.z)), f = seen(b.set(o.x, o.y + .16, -o.z)), deep = (e.w - me.w) / tan(camera.fov * PI / 360); u.who.value.set((me.x - s.x) / r, (me.y - s.y) / r, me.r / r, VEIL * clamp((deep - .1) * 3)); u.trunk.value.set((n.x - s.x) / r, (n.y - s.y) / r, (f.x - s.x) / r, (f.y - s.y) / r); }
    return live ? { at, wide: s.r * e.w } : null;
  } };
}
