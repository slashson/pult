// Точки взаимодействия на экране: светящаяся точка у ручки, люлька на канатах, рельсы и дрезина. Правил здесь нет, они в tochki.js, lyulka.js и drezina.js.
import * as T from './lib/three.js';
import { MIX } from './air.js';
import { placeOf } from './places.js';
import { CART } from './drezina.js';
import { LIFT } from './lyulka.js';
import { plated, realKit, realRope } from './naryad.js';

const { min, max, abs, sin, cos, PI, hypot, atan2, exp } = Math;
const WOOD = ['#b98a55', '#a97b48', '#c1945f', '#b08350'], DARK = '#6d4a2b', STEEL = '#9aa7b3', IRON = '#3d454f', RED = '#d8483a', GRIP = '#f1c24b';

/* ---------- детали ---------- */
// Много простых деталей одной сеткой. add(форма, цвет, где, поворот, размер)
function plain() {
  const P = [], N = [], C = [], tint = new T.Color(), e = new T.Euler(), q = new T.Quaternion(), m = new T.Matrix4(), v = new T.Vector3();
  const add = (g, color, at, turn = [0, 0, 0], size = [1, 1, 1], base = null) => { const flat = g.index ? g.toNonIndexed() : g, p = flat.attributes.position, n = flat.attributes.normal, r = new T.Matrix3(); m.compose(v.set(...at).clone(), q.setFromEuler(e.set(...turn, 'YXZ')).clone(), new T.Vector3(...size)); if (base) m.premultiply(base); r.getNormalMatrix(m); tint.set(color); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(r).normalize(); N.push(v.x, v.y, v.z); C.push(tint.r, tint.g, tint.b); } };
  const done = material => { const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); const mesh = new T.Mesh(g, material); mesh.castShadow = mesh.receiveShadow = true; return mesh; };
  return { add, done };
}
let real = false; const kit = () => real ? realKit(box) : plain(); // real: место из настоящих материалов
const box = new T.BoxGeometry(1, 1, 1), rod = new T.CylinderGeometry(1, 1, 1, 14), disc = new T.CylinderGeometry(1, 1, 1, 24), SIDE = [0, 0, PI / 2]; // SIDE: лёг вдоль x

/* ---------- светящаяся точка ---------- */
const DOT = {
  vertexShader: `uniform float size; varying vec2 at; void main() { at = position.xy * 2.; vec4 p = modelViewMatrix * vec4(0., 0., 0., 1.); float far = length(p.xyz); p.xyz *= 1. - min(.5, .55 / far); p.xy += position.xy * 2. * max(size, far * .018) * (1. - min(.5, .55 / far)); gl_Position = projectionMatrix * p; }`, // чуть ближе к камере, чтобы ручка её не закрыла, и издалека не меньше точки на экране
  fragmentShader: `uniform float time, near, flash, on; uniform vec3 tint; varying vec2 at;
  float ring(float r, float d, float w) { return smoothstep(w, 0., abs(r - d)); }
  void main() { float r = length(at), a = atan(at.y, at.x), beat = .5 + .5 * sin(time * 4.2); vec3 gold = vec3(1., .74, .26), c = vec3(0.); float k = 0.;
    float core = smoothstep(.17 + .03 * beat, .11, r); c += mix(vec3(1., .97, .86), tint, near * .35) * core; k += core;
    c += gold * exp(-r * r * 11.) * (.75 + .35 * beat + near * .5);
    float w = fract(time * .62), wave = ring(r, .16 + w * .74, .05 + .03 * near) * (1. - w) * (1. - w); c += mix(gold, tint, near) * wave * (.9 + near);
    float arc = ring(r, .46 + .03 * sin(time * 4.2), .045) * smoothstep(-.1, .35, sin(a * 3. + time * 2.6)); c += mix(gold, tint, near * .7) * arc * near * 1.5; k += arc * near * .5;
    c += (vec3(1., .95, .8) * exp(-r * r * 3.2) * 1.9 + tint * ring(r, 1. - flash * .8, .12) * 1.6) * flash;
    float edge = smoothstep(1., .72, r) * on; gl_FragColor = vec4(c * edge, k * .8 * edge); }`,
};
function makeDots(scene, devices) {
  const sheet = new T.PlaneGeometry(1, 1), all = devices.flatMap(d => d.spots.map((_, i) => { const material = new T.ShaderMaterial({ ...DOT, ...MIX, uniforms: { size: { value: .5 }, time: { value: 0 }, near: { value: 0 }, flash: { value: 0 }, on: { value: 1 }, tint: { value: new T.Color('#ffd25c') } } }), mesh = new T.Mesh(sheet, material); mesh.frustumCulled = false; mesh.renderOrder = 4; scene.add(mesh); return { d, i, mesh, u: material.uniforms, taken: false }; })); let time = 0;
  // near: [{ d, i, color }], у каких точек сейчас стоят люди
  return (here, points, near, dt) => { time += dt; for (const q of all) { const { d, i, mesh, u } = q, taken = points.taken(d, i), close = near.find(n => n.d === d && n.i === i), k = 1 - exp(-dt * 14), p = d.bar(i); if (taken && !q.taken) u.flash.value = 1; q.taken = taken; u.flash.value = max(0, u.flash.value - dt * 3.4); u.on.value += ((taken && u.flash.value < .02 || d.shut ? 0 : taken ? u.flash.value : 1) - u.on.value) * (dt ? k : 1); u.near.value += ((close ? 1 : 0) - u.near.value) * k; if (close) u.tint.value.set(close.color); u.time.value = time; u.size.value = .5 + .3 * u.near.value + .5 * u.flash.value; mesh.position.set(p.x, p.y + .1, -p.z); mesh.visible = d.place === here && u.on.value > .01; } };
}

/* ---------- рельсы ---------- */
function makeRails(track, material) {
  const { add, done } = kit(), P = [], N = [], C = [], steel = new T.Color(STEEL), hot = new T.Color('#ff6a3c'), tint = new T.Color(), half = CART.gauge, dir = p => atan2(p.tx, -p.tz); // поворот в картинке: там z наружу
  // Рельс это брусок, протянутый вдоль пути. Перед разрывом и после него он рыжий
  const step = .5, n = Math.round(track.len / step), at = i => { const s = i * track.len / n, p = track.at(s); return { s, p, up: 1 / hypot(1, p.ty) }; }, corner = ({ p }, side, x, y) => [p.x + p.tz * (side * half + x), p.y + y, -(p.z - p.tx * (side * half + x))];
  const quad = (a, b, c, d, color) => { const u = [0, 1, 2].map(k => b[k] - a[k]), v = [0, 1, 2].map(k => d[k] - a[k]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = hypot(...m) || 1; for (const q of [a, b, c, a, c, d]) { P.push(...q); N.push(...m.map(w => w / l)); C.push(color.r, color.g, color.b); } };
  for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); if (track.gap && a.s + .01 < track.gap[1] && a.s + track.len / n > track.gap[0] + .01) continue; const near = track.gap ? min(...track.gap.map(g => abs(a.s - g))) : 99; tint.copy(steel).lerp(hot, max(0, 1 - near / 3.2)); for (const side of [-1, 1]) { const q = [[-.06, 0], [.06, 0], [.06, -.13], [-.06, -.13]].map(([x, y]) => [corner(a, side, x, y), corner(b, side, x, y)]); for (let k = 0; k < 4; k++) { const [a0, b0] = q[k], [a1, b1] = q[(k + 1) % 4]; quad(a0, b0, b1, a1, tint); } } }
  const g = new T.BufferGeometry(); for (const [name, list] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(name, new T.Float32BufferAttribute(list, 3)); const rails = real ? plated(g, 'steel') : new T.Mesh(g, material); rails.castShadow = rails.receiveShadow = true;
  // Шпалы, а где высоко, ещё и опоры с раскосами
  let k = 0; for (let s = .4; s < track.len; s += .86, k++) { if (track.inGap(s) || track.gap && s > track.gap[0] - .25 && s < track.gap[1] + .25) continue; const p = track.at(s), tilt = -Math.atan(p.ty); add(box, WOOD[k % 4], [p.x, p.y - .19, -p.z], [-tilt, PI - dir(p), 0], [1.86, .12, .34]); }
  for (let s = 1; s < track.len; s += 2.6) { const near = track.gap && [track.gap[0] - .5, track.gap[1] + .5].find(g => abs(g - s) < 1.3), at = near ?? s; if (track.inGap(at)) continue; const p = track.at(at), h = p.y - .25; if (h < .3) continue; const yaw = PI - dir(p), x = p.tz * .74, z = p.tx * .74; for (const side of [-1, 1]) add(box, DARK, [p.x + side * x, h / 2, -(p.z - side * z)], [0, yaw, 0], [.2, h, .2]); add(box, DARK, [p.x, h - .06, -p.z], [0, yaw, 0], [1.9, .16, .22]); if (h > 1.2) { const l = hypot(1.48, h - .3), a = atan2(h - .3, 1.48); for (const side of [-1, 1]) add(box, '#7f5834', [p.x, h / 2, -p.z], [0, yaw, side * a], [l, .1, .08]); } }
  const wood = done(material); wood.add(rails); return wood;
}

/* ---------- дрезина ---------- */
function makeCartView(d, material) {
  const [w, h, l] = CART.size, { deck, gauge } = CART, all = new T.Group(), body = kit(), [seat] = CART.seat, [far, high] = CART.bar, reach = seat - far;
  for (let i = 0; i < 9; i++) body.add(box, WOOD[i % 4], [0, deck - .05, (i - 4) * l / 9], [0, 0, 0], [w, .1, l / 9 - .03]); for (const x of [-1, 1]) body.add(box, RED, [x * (w / 2 - .09), deck - .17, 0], [0, 0, 0], [.14, .16, l + .1]); for (const z of [-1, 1]) { body.add(box, RED, [0, deck - .17, z * (l / 2)], [0, 0, 0], [w, .16, .12]); body.add(rod, IRON, [0, .24, z * 1.05], SIDE, [.05, gauge * 2 + .2, .05]); body.add(box, IRON, [0, deck - .3, z * 1.05], [0, 0, 0], [1.1, .14, .16]); for (const x of [-.45, .45]) body.add(disc, IRON, [x, deck - .17, z * (l / 2 + .12)], [PI / 2, 0, 0], [.13, .14, .13]); }
  // Стойка коромысла: две ноги домиком
  for (const x of [-.2, .2]) for (const z of [-1, 1]) body.add(box, IRON, [x, deck + high / 2, z * .17], [z * -.42, 0, 0], [.08, high * 1.12, .1]); body.add(rod, STEEL, [0, deck + high, 0], SIDE, [.075, .56, .075]); all.add(body.done(material));
  const beam = kit(); beam.add(box, RED, [0, 0, 0], [0, 0, 0], [.13, .16, reach * 2]); beam.add(box, '#ffffff', [0, .085, 0], [0, 0, 0], [.05, .012, reach * 1.7]); for (const z of [-1, 1]) { beam.add(rod, GRIP, [0, 0, z * reach], SIDE, [.05, .64, .05]); for (const x of [-.31, .31]) beam.add(disc, IRON, [x, 0, z * reach], SIDE, [.07, .05, .07]); } const rocker = beam.done(material); rocker.position.y = deck + high; all.add(rocker);
  const wheels = [-1, 1].map(z => { const k = kit(); for (const x of [-1, 1]) { k.add(disc, IRON, [x * gauge, 0, 0], SIDE, [.24, .14, .24]); k.add(disc, STEEL, [x * (gauge - .08), 0, 0], SIDE, [.3, .04, .3]); for (let i = 0; i < 4; i++) k.add(box, GRIP, [x * (gauge + .075), 0, 0], [i * PI / 4, 0, 0], [.02, .05, .4]); } const m = k.done(material); m.position.set(0, .24, z * 1.05); all.add(m); return m; });
  return { all, show() { all.position.set(d.x, d.y, -d.z); all.quaternion.set(-d.q.x, -d.q.y, d.q.z, d.q.w); rocker.rotation.x = Math.asin(CART.bar[2] / reach) * -d.r; for (const m of wheels) m.rotation.x = -d.wheel / .24; } };
}

/* ---------- люлька ---------- */
function makeLiftView(d, material) {
  const [w, h, l] = LIFT.size, [far, high, r] = LIFT.drum, all = new T.Group(), body = kit(), axle = d.spots[0].z + far - d.z, X = w / 2 - .1;
  for (let i = 0; i < 7; i++) body.add(box, WOOD[i % 4], [0, -.05, -(i - 3) * l / 7], [0, 0, 0], [w, .1, l / 7 - .03]); for (const z of [-1, 1]) body.add(box, RED, [0, -h / 2 - .03, z * (l / 2 - .07)], [0, 0, 0], [w + .06, h - .06, .14]); for (const x of [-1, 1]) body.add(box, RED, [x * (w / 2 - .07), -h / 2 - .03, 0], [0, 0, 0], [.14, h - .06, l]);
  // Борта с двух концов держат ось ворота, вход сзади и выход на крышу свободны
  for (const x of [-X, X]) { for (const z of [-1, 1]) body.add(rod, STEEL, [x, .5, z * (l / 2 - .16)], [0, 0, 0], [.045, 1, .045]); body.add(box, STEEL, [x, 1, 0], [0, 0, 0], [.09, .08, l - .24]); body.add(box, STEEL, [x, high, 0], [0, 0, 0], [.07, .07, l - .32]); } all.add(body.done(material));
  // Ось коленчатая: у каждого деда своё колено
  const turn = kit(), A = LIFT.apart, half = .28, bend = x => { for (const s of [-1, 1]) turn.add(box, IRON, [x + s * half, (x < 0 ? 1 : -1) * r / 2, 0], [0, 0, 0], [.07, r + .12, .11]); turn.add(rod, GRIP, [x, (x < 0 ? 1 : -1) * r, 0], SIDE, [.055, half * 2, .055]); }, bar = (a, b) => turn.add(rod, STEEL, [(a + b) / 2, 0, 0], SIDE, [.06, b - a, .06]);
  bar(-X, -A - half); bar(-A + half, A - half); bar(A + half, X); bend(-A); bend(A); for (const x of [-X + .22, X - .22]) { turn.add(disc, DARK, [x, 0, 0], SIDE, [.15, .24, .15]); for (const s of [-1, 1]) turn.add(disc, RED, [x + s * .13, 0, 0], SIDE, [.22, .03, .22]); for (let i = 0; i < 4; i++) turn.add(box, '#d9c08c', [x, sin(i * PI / 2) * .15, cos(i * PI / 2) * .15], [0, 0, 0], [.2, .05, .05]); } turn.add(disc, RED, [0, 0, 0], SIDE, [.2, .1, .2]); for (let i = 0; i < 4; i++) turn.add(box, '#ffffff', [0, cos(i * PI / 2) * .13, sin(i * PI / 2) * .13], [0, 0, 0], [.11, .05, .05]);
  const shaft = turn.done(material); shaft.position.set(0, high, -axle); all.add(shaft); const rope = new T.CylinderGeometry(.03, .03, 1, 6), ropes = [-X + .22, X - .22].map(x => { const m = real ? realRope(rope) : new T.Mesh(rope, new T.MeshLambertMaterial({ color: '#e2cf9f' })); m.castShadow = true; m.position.set(x, 0, -axle - .15); all.add(m); return m; });
  return { all, show() { all.position.set(d.x, d.y, -d.z); shaft.rotation.x = -d.phase; const top = d.y1 + LIFT.gallows - d.y; for (const m of ropes) { m.scale.y = top - high; m.position.y = (top + high) / 2; } } };
}

const VIEW = { vorot: makeLiftView, kachalka: makeCartView };
export function makePointsView(scene, level) {
  const devices = level.points?.list ?? level.devices ?? []; if (!devices.length) return () => {}; real = !!placeOf(level, devices[0].spots[0])?.real; const material = new T.MeshLambertMaterial({ vertexColors: true }), views = devices.map(d => { d.place ??= placeOf(level, d.spots[0]); const v = VIEW[d.kind]?.(d, material); if (!v) return null; scene.add(v.all); const rails = d.track ? makeRails(d.track, material) : null; if (rails) scene.add(rails); return { ...v, d, rails }; }).filter(Boolean), dots = makeDots(scene, devices);
  return (here, near, dt) => { for (const v of views) { const on = v.d.place === here; v.all.visible = on; if (v.rails) v.rails.visible = on; if (on) v.show(); } dots(here, level.points ?? { taken: () => false }, near, dt); };
}
