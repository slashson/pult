// Вид «Погреба»: собирает всё вместе и оживляет. Формы в pogreb-detali.js, сироп в pogreb-banki.js, свет в pogreb-svet.js, видимые лучи в pogreb-vozduh.js.
import * as T from './lib/three.js';
import { POLE, OKNO, ROOF, SCREEN, CRACKS, GEM, SUN, VENT } from './pogreb.js';
import { KIND, PUFFS, MELTS, COMMON, sunWay, loadLight, makeLook, motes } from './pogreb-svet.js';
import { drift, flakes } from './pogreb-okno.js';
import { makeAir } from './pogreb-vozduh.js';
import { jars, shell, cover, tumbler } from './pogreb-banki.js';
import * as Z from './pogreb-detali.js';
import { makeBrew } from './pogreb-rassol.js';
import { makeSound, inShot } from './pogreb-zvuk.js';
import { sheer } from './dal.js';

const { PI, sin, cos, min, max, exp } = Math, vec = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => min(b, max(a, x)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let wait = null; export const ready = () => wait;

function builder(root, look) {
  const heaps = new Map(), v = vec(), nm = new T.Matrix3(), mat = new T.Matrix4(), c = new T.Color();
  const add = (group, g, color, kind, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) => { if (!heaps.has(group)) heaps.set(group, { P: [], N: [], U: [], C: [], I: [] }); const b = heaps.get(group), start = b.P.length / 3; mat.makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).scale(v.set(s, s, s)).setPosition(x, y, z); nm.getNormalMatrix(mat); c.set(color); if (!g.attributes.normal) g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mat); b.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyNormalMatrix(nm); b.N.push(v.x, v.y, v.z); b.U.push(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0); b.C.push(c.r, c.g, c.b, KIND[kind]); } for (let i = 0; i < (g.index?.count ?? p.count); i++) b.I.push(start + (g.index?.getX(i) ?? i)); };
  const finish = () => { let n = 0; for (const [name, b] of heaps) { const g = new T.BufferGeometry(); for (const [k, a, n] of [['position', b.P, 3], ['normal', b.N, 3], ['uv', b.U, 2], ['tint', b.C, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(a, n)); g.setIndex(b.I); n += b.I.length / 3; const m = new T.Mesh(g, { glass: look.glass, holed: look.holed }[name] ?? look.matte); m.renderOrder = { glass: 3, things: -3, holed: -1, sky: 1 }[name] ?? 0; /* сперва ближнее: заслонённое тогда не красится */ if (name === 'holed') m.frustumCulled = false; /* у неё свой шейдер, пусть соберётся при открытии */ root.add(m); if (name === 'glass') sheer.push(m); } // sheer: стекло глубины не пишет, размытие вдали (fokus.js) узнаёт о нём отсюда
 return n; };
  return { add, finish };
}

function build(place, look, add, rnd) {
  const W = POLE.x1 - POLE.x0, L = POLE.z1 - POLE.z0, frame = '#c9b79f';
  // Полка, стены, окна
  add('room', new T.PlaneGeometry(W + 6, L + 8, 1, 1).rotateX(-PI / 2), '#ffffff', 'pole', (POLE.x0 + POLE.x1) / 2, 0, 0); add('room', new T.PlaneGeometry(96, 56).rotateY(PI / 2), '#cdc2b2', 'wall', OKNO.wall, 26, 0); add('room', new T.PlaneGeometry(44, 56), '#cdc2b2', 'wall', 0, 26, -OKNO.back);
  add('sky', new T.PlaneGeometry(94, 36).rotateY(-PI / 2), '#fff', 'sky', OKNO.x, 17, 0); for (const [x0, x1, y0, y1] of [[-18, VENT.x0, -1, 35], [VENT.x1, 18, -1, 35], [VENT.x0, VENT.x1, -1, VENT.y0], [VENT.x0, VENT.x1, VENT.y1, 35]]) add('sky', new T.PlaneGeometry(x1 - x0, y1 - y0), '#fff', 'sky', (x0 + x1) / 2, (y0 + y1) / 2, -OKNO.z); /* в проёме форточки дыра: там створка (pogreb-rassol.js), а за ней двор */ for (const [w, h, rx, ry, x, y, z] of [[150, 110, 0, 0, 8, 28, 26], [26, 110, 0, PI / 2, -67, 28, 13], [26, 110, 0, PI / 2, 83, 28, 13], [150, 26, PI / 2, 0, 8, 83, 13], [150, 26, PI / 2, 0, 8, -27, 13]]) add('sky', new T.PlaneGeometry(w, h), '#fff', 'yard', x, y, -OKNO.z - z, ry, rx); /* двор со всех сторон: из форточки смотрят и вбок, и вверх */
  for (let a = -51; a <= 51; a += 17) { if (a > OKNO.back && a < OKNO.z) add('room', Z.slab(.9, 36, 1.1, .16), frame, 'post', OKNO.x - .3, 17, -(a + .55)); if (a >= OKNO.wall && a < OKNO.x) add('room', Z.slab(1.1, 36, .9, .16), frame, 'post', a + .55, 17, -OKNO.z + .3); }
  add('room', Z.slab(1.3, 36, 1.3, .2), frame, 'post', OKNO.x - .2, 17, -OKNO.z + .2); // угол, где сходятся два окна
  add('room', Z.slab(.8, 1.1, 92, .16), frame, 'wood', OKNO.x - .3, 21, 0); add('room', Z.slab(33, 1.1, .8, .16), frame, 'rail', 0, 21, -OKNO.z + .3); add('room', Z.slab(.8, 1.1, 92, .16), frame, 'wood', OKNO.x - .3, .5, 0); /* справа полка подходит к самой раме: широкий подоконник закрывал дедов от камеры */ add('room', Z.slab(33, 1, 3, .2), frame, 'rail', 0, .5, -OKNO.z + 1.2);
  // Над окном: верхний брус, стена и потолок. Видно, только когда смотришь от окна вверх
  add('room', Z.slab(33, 1.5, .8, .16), frame, 'rail', 0, 34.35, -OKNO.z + .3); add('room', Z.slab(.8, 1.5, 92, .16), frame, 'wood', OKNO.x - .3, 34.35, 0); add('room', new T.PlaneGeometry(40, 20), '#cdc2b2', 'wall', 0, 44.9, -OKNO.z + .05); add('room', new T.PlaneGeometry(96, 20).rotateY(-PI / 2), '#cdc2b2', 'wall', OKNO.x - .05, 44.9, 0); add('room', new T.PlaneGeometry(40, 100).rotateX(PI / 2), '#a99c88', 'plain', 0, 52, 0);
  // Верхняя полка из досок. В щелях, где сверху что-то стоит, темно
  const edges = [ROOF.x0, -11.4, ...[...CRACKS].reverse().flatMap(c => [c.x - c.w / 2, c.x + c.w / 2]), 7.6, ROOF.x1].sort((a, b) => a - b), len = ROOF.z1 - ROOF.z0, mid = -(ROOF.z0 + ROOF.z1) / 2; for (let i = 0; i < edges.length - 1; i++) { const a = edges[i], b = edges[i + 1]; if (CRACKS.some(c => Math.abs((a + b) / 2 - c.x) < .01)) continue; add('room', Z.slab(b - a - .03, ROOF.y1 - ROOF.y0, len, .12), ['#97734c', '#8c6a46', '#9f7b54'][i % 3], 'plank', (a + b) / 2, (ROOF.y0 + ROOF.y1) / 2 + .03 * (i % 2), mid); }
  for (const c of CRACKS) { let z = ROOF.z0; for (const [a, b] of [...c.open, [ROOF.z1, ROOF.z1]]) { if (a > z) add('room', new T.BoxGeometry(c.w + .8, .5, a - z), '#4a3a2c', 'plank', c.x, ROOF.y1 + .2, -(a + z) / 2); z = b; } }
  // Боковина ящика: пять досок, в них дырки от сучков
  for (let i = 0; i < 5; i++) { const h = (SCREEN.y1 - SCREEN.y0) / 5; add('holed', Z.slab(SCREEN.x1 - SCREEN.x0, h - .03, SCREEN.z1 - SCREEN.z0, .07), ['#a98558', '#9c7a50', '#b08c60'][i % 3], 'screen', (SCREEN.x0 + SCREEN.x1) / 2, h * (i + .5), -(SCREEN.z0 + SCREEN.z1) / 2); }
  for (const [y, z, r] of SCREEN.holes) add('room', new T.CylinderGeometry(r * 1.02, r * 1.02, SCREEN.x1 - SCREEN.x0 - .02, 22, 1, true).rotateZ(PI / 2), '#7a5a3a', 'plank', (SCREEN.x0 + SCREEN.x1) / 2, y, -z);
  add('room', Z.slab(1, SCREEN.y1, 1, .12), '#a07c50', 'plank', SCREEN.x0 - .4, SCREEN.y1 / 2, -SCREEN.z1 + .55);
  add('things', drift(), '#f2f4fa', 'snow', -.5, 0, -OKNO.z + 3.1);

  // Вещи. Крышки разные: золотистые, белые, у двух банок сверху ткань под бечёвкой
  const tins = ['#d2ad58', '#e6dfd0', '#d2ad58', '#c25442', '#dcd3bf'], cloths = { cherry3: ['#b8443c', 1], plum3: ['#46618e', 2] }, words = Object.fromEntries(Z.WORDS.map((k, i) => [k, i])); let lid = 0;
  for (const q of place.models) {
    const { type, x, y, r, h, color } = q, z = -q.z, a = q.a ?? 0, put = (kind, ry = a) => (g, k = 0) => add('things', g, color, kind, x, y, z, ry);
    if (q.brew) continue; // забытую банку рисует pogreb-rassol.js
    if (q.shot) { tumbler(q).forEach((g, i) => add('glass', g, i ? '#ffffff' : '#000000', 'gem', x, y, z, q.turn)); continue; }
    if (type === 'jar') {
      const turn = lid * 1.7; add('glass', Z.smooth(shell(q)), '#fff', 'plain', x, y, z, turn); const cloth = cloths[q.juice + q.litres]; if (cloth) { add('things', Z.cap(q, cloth[1]), cloth[0], 'gingham', x, y, z, turn); add('things', Z.ring(q.lid + .15, .09), '#c8a36a', 'twine', x, y + q.h - .92, z); } else add('things', Z.smooth(cover(q)), tins[lid % 5], 'tin', x, y, z, turn); lid++;
      if (q.juice !== 'empty' && q.litres >= 1) Z.tag(q, 0, (g, kind) => add('things', kind === 'print' ? Z.crop(g, words[q.juice]) : g, '#c8a36a', kind, x, y, z, x > 0 ? -PI / 2 + .42 : PI / 2 - .5)); // бирка смотрит на дорогу, чуть навстречу
    }
    if (type === 'garlic') put('garlic')(Z.garlic(r, h)); if (type === 'onion') put('onion')(Z.onion(r, h)); if (type === 'potato') put('potato')(Z.potato(r, h, x)); if (type === 'candle') { put('wax')(Z.candle(r, h)); add('things', Z.tail([[0, h * .92, 0], [.03, h + .2, 0], [.16, h + .46, .05]], .06), '#2a211b', 'plain', x, y, z); }
    if (type === 'toy') { const tip = .32 * sin(a * 3); add('things', new T.SphereGeometry(r, 56, 40), color, 'toy', x, y + r, z, a, tip, .42); const up = vec(0, 1, 0).applyEuler(new T.Euler(tip, a, .42, 'YXZ')), k = r * 1.0, at = [x + up.x * k, y + r + up.y * k, z + up.z * k]; add('things', Z.lathe([[.001, .34], [r * .10, .34], [r * .17, .28], [r * .18, 0], [r * .20, -.12], [.001, -.12]], 24), '#d8c07a', 'tin', ...at, a, tip, .42); add('things', new T.TorusGeometry(r * .11, .045, 6, 20).translate(0, .46, 0), '#d8c07a', 'tin', ...at, a, tip, .42); }
    if (type === 'sack') { put('cloth')(Z.sack(r, h)); for (const k of [0, 1]) add('things', Z.ring(r * (.29 + k * .012), .13), '#c8a36a', 'twine', x + .13, h * (.842 + k * .03), z); add('things', Z.tail([[r * .26, h * .85, .3], [r * .5, h * .80, 1], [r * .62, h * .70, 1.5], [r * .80, h * .60, 1.4]], .1), '#c8a36a', 'twine', x, y, z); }
    if (type === 'twine') { Z.ball(r, h, rnd, (g, core) => add('things', g, color, core ? 'wound' : 'twine', x, y, z, a)); add('things', Z.tail([[r * .5, .5, r * .8], [r * 1.1, .12, r * 1.1], [r * 1.9, .1, r * .7], [r * 2.4, .1, r * 1.5], [r * 3.1, .1, r * 1.3]], .105), color, 'twine', x, y, z); }
    if (type === 'lids') for (let i = 0; i < q.n; i++) add('things', Z.tin(r), tins[(i * 2 + 1) % 5], 'tin', x + .12 * sin(i * 2.1), y + i * .525, z + .12 * cos(i * 2.7), i * 1.3);
    if (type === 'matchbox') { const { w, d } = q; add('things', Z.slab(w, h, d, .05), color, 'paper', x, y + h / 2, z, a); add('things', new T.BoxGeometry(w + .04, h * .72, d * .9), '#d9c7a4', 'paper', x, y + h / 2, z, a); for (const s of [-1, 1]) add('things', new T.PlaneGeometry(w * .94, h * .66).rotateY(s > 0 ? 0 : PI).translate(0, 0, s * (d / 2 + .012)), '#5b3429', 'paper', x, y + h / 2, z, a); add('things', Z.crop(new T.PlaneGeometry(w * .98, d * .98).rotateX(-PI / 2), q.y > 1 ? 10 : 8, 2), '#fff', 'print', x, y + h + .012, z, a); }
    if (type === 'ruler' || type === 'slat') { add('things', Z.slab(q.w, h, q.d, .06), color, type === 'slat' ? 'plank' : 'wood', x, y + h / 2, z, a); if (type === 'ruler') add('things', Z.crop(new T.PlaneGeometry(q.w * .995, q.d * .96).rotateX(-PI / 2), 12, 4), '#fff', 'print', x, y + h + .012, z, a); }
    if (type === 'spoon') Z.spoon(q.w, put('rail')); if (type === 'chilli') Z.chilli(q.w, (g, stem) => add('things', g, stem ? '#94a352' : color, stem ? 'plain' : 'chilli', x, y, z, a)); if (type === 'leaf') add('things', Z.leaf(q.l), color, 'leaf', x, y, z, a);
  }
  // Нитка с хрусталиком
  add('things', Z.tail([[GEM.x, GEM.y + GEM.r * 1.12, -GEM.z], [GEM.x + .01, 12.5, -GEM.z], [GEM.x, ROOF.y0 + .1, -GEM.z]], .035), '#e8dcc4', 'twine'); add('things', new T.TorusGeometry(.17, .045, 6, 18), '#d8b45a', 'tin', GEM.x, GEM.y + GEM.r * 1.02, -GEM.z);
}

export function makeView(scene, level, sun, sky, lamps) {
  const place = level.places?.find(p => p.name === 'pogreb'); if (!place) return null; let seed = 77; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const root = new T.Group(); root.position.set(place.X, 0, -place.Z); root.visible = false; scene.add(root); let look = null, map = null, gem = null, brew = null, spin = .22, dawn = -90, near = 0, quiet = 12; const sound = makeSound(place);
  wait = loadLight().then(m => {
    look = makeLook(place, sun, m); const { add, finish } = builder(root, look); build(place, look, add, rnd); finish(); root.add(new T.Mesh(Z.laceStrip(), look.lace)); const slots = jars(root, look, place.models.filter(q => q.type === 'jar')); if (place.brew) brew = makeBrew(root, look, place, builder, slots.get(place.models.find(q => q.brew))); motes(root, look, rnd); flakes(root, look, rnd, COMMON); makeAir(scene, root, look);
    const g = Z.gem(GEM.r), n = g.attributes.position.count; g.setAttribute('tint', new T.Float32BufferAttribute(Array.from({ length: n }, () => [1, 1, 1, KIND.gem]).flat(), 4)); gem = new T.Mesh(g, look.matte); gem.position.set(GEM.x, GEM.y, -GEM.z); root.add(gem); map = m; sound.load();
  });
  // Пыль вокруг дедов: бежит, приземлился, ударил вниз. Удар ещё и качает сироп в банках: пятна на полке дрожат
  // Там же звук: удар звенит банками, на крышке звякает своя, у хрусталика тихий перезвон, в стопке плеск и круги по наливке
  // Дед подышал на стекло: изморозь перед ним тает, остаётся глазок во двор, потом снова зарастает
  const breath = (p, o, dt) => { const M = look.uniforms.melts.value, X = o.x - place.X, Z_ = o.z - place.Z, gx = OKNO.x - X, gz = OKNO.z - Z_, side = gx < gz ? 1 : 0, a = side ? Z_ : X, y = o.y + 1.15; if (o.dead || min(gx, gz) > 4) return; let m = null; for (const q of M) if (q.w === side && q.z > 0 && Math.hypot(q.x - a, q.y - y) < .7) m = q; if (!m) { m = M.reduce((a, b) => b.z < a.z ? b : a); m.set(a, y, 0, side); } m.z = min(1, m.z + dt * .62); };
  const puffs = []; (level.lively ??= []).push((here, people, balls, dt) => {
    if (here !== place || !look) return; for (const m of look.uniforms.melts.value) m.z = max(0, m.z - dt * .045); const U = look.uniforms, P = U.puffs.value, K = U.puffK.value, drop = U.plunk.value; drop.y += dt; near = 0; let close = 99; people.slice(0, 2).forEach((p, i) => { const o = p.hero ?? p, v = Math.hypot(o.vx ?? 0, o.vz ?? 0), was = K[i], X = o.x - place.X, Z_ = o.z - place.Z, wet = inShot(X, o.y, Z_); breath(p, o, dt); near = max(near, clamp(1 - min(OKNO.x - X, OKNO.z - Z_) / 22)); close = min(close, Math.hypot(X - GEM.x, Z_ - GEM.z)); if (wet && o.ground && v > 1.5 && drop.y > .4) drop.set(.35, 0); P[i].set(o.x - place.X, o.y + .45, -(o.z - place.Z), 1.5); K[i] = was + ((o.dead ? 0 : min(1, v / 7) * .55) - was) * (1 - exp(-dt * 5));
      for (const n of p.events ?? []) { if (wet && n === 'jump') { drop.set(.6, 0); sound.splash(.45); } if (n !== 'thud' && n !== 'land') continue; const hard = n === 'thud'; if (hard) sound.hit(X, Z_); else sound.step(X, o.y, Z_, .7); if (wet) { drop.set(hard ? 1.7 : 1, 0); sound.splash(hard ? 1 : .7); if (!hard) continue; } puffs.push({ x: o.x - place.X, y: o.y + .2, z: -(o.z - place.Z), k: hard ? 2.6 : .7, age: 0 }); if (puffs.length > PUFFS - 2) puffs.shift(); if (hard) { U.quake.value.set(o.x - place.X, -(o.z - place.Z), 0, 1); const d = Math.hypot(o.x - place.X - GEM.x, o.z - place.Z - GEM.z); spin += 7 * exp(-d / 14); if (d < 16) sound.chime(exp(-d / 9)); } } }); if ((quiet -= dt) < 0) { quiet = 16 + 20 * Math.random(); if (close < 13) sound.chime(.4); }
    for (let i = puffs.length; i--;) if ((puffs[i].age += dt) > 4) puffs.splice(i, 1); for (let i = 2; i < PUFFS; i++) { const q = puffs[i - 2]; if (!q) { K[i] = 0; continue; } const r = 1.1 + 3.4 * (1 - exp(-q.age * 2.4)); P[i].set(q.x, q.y + q.age * .5, q.z, r); K[i] = q.k * min(1, q.age * 14) * exp(-q.age * 1.3); }
  });
  // Сколько света в точке: восемь соседних клеток объёма, плавно
  const half = T.DataUtils.fromHalfFloat, at = (t, b, g) => { const d = t.image.data, q = [(g[0] - b.x0) / b.step - .5, g[1] / b.step - .5, (g[2] - b.z0) / b.step - .5], n = [b.nx, b.ny, b.nz], i = q.map(Math.floor), f = q.map((x, k) => x - i[k]), out = [0, 0, 0]; for (let c = 0; c < 8; c++) { const e = [c & 1, c >> 1 & 1, c >> 2], w = e.reduce((s, x, k) => s * (x ? f[k] : 1 - f[k]), 1), [x, y, z] = e.map((x, k) => clamp(i[k] + x, 0, n[k] - 1)), o = (z * n[1] * n[0] + y * n[0] + x) * 4; for (let k = 0; k < 3; k++) out[k] += half(d[o + k]) * w; } return out; };
  const film = c => clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14)), A0 = .42, hemi = sky.color.clone(), earth = sky.groundColor.clone(), power = sky.intensity, mine = new T.Color(); let was = -1;
  return {
    done: wait, direction: here => here === place ? sunWay : null,
    step(here, dt) {
      const on = here === place; if (on && !root.visible) dawn = globalThis.Pult?.settings?.calm ? -90 : 34; root.visible = on; sound.wind(on, dt, near); if (!on || !look) return; const U = look.uniforms, t = U.time.value += dt; dawn = max(-90, dawn - dt * 21); U.dawn.value = dawn; U.quake.value.z = min(9, U.quake.value.z + dt);
      U.cloud.value = 1 - .16 * step(.35, 1, sin(t * .11 + 1) * .6 + sin(t * .047) * .5); brew?.step(dt); U.cloud.value *= 1 + .22 * U.vent.value; spin += (.22 - spin) * (1 - exp(-dt * .5)); U.gemTurn.value += spin * dt; if (gem) gem.rotation.y = -U.gemTurn.value;
    },
    light(here) {
      if (here !== place) { if (was >= 0 && sky.intensity === was && sky.color.equals(mine)) { sky.color.copy(hemi); sky.groundColor.copy(earth); sky.intensity = power; } was = -1; return; } if (!map) return; // ушли отсюда: возвращаем рассеянный свет, если другой уровень ещё не поставил свой
      // Дед окрашен тем светом, в котором стоит. Там, где темно, глаза привыкают
      const p = sun.target.position, g = [p.x - place.X, max(.7, p.y + .1), -p.z - place.Z], U = look.uniforms, w = g[2] + (OKNO.x - g[0]) * SUN[2] / SUN[0], woke = U.cloud.value * step(dawn - 9, dawn + 9, w), s = at(map.direct, map.D, g).map((x, k) => x * woke * [4.1, 2.95, 1.7][k]), dim = at(map.amb, map.A, g), a = dim.map((x, k) => x * 2.1 * ([.66, .86, 1.3][k] * (1 - woke) + woke) * (max(dim[0] * .3 + dim[1] * .5 + dim[2] * .2, .004) / .12) ** -.36);
      const S = max(...s, .001), M = max(...a, .001), gain = U.gain.value = .47 + .48 * step(.80, .10, M / 2.1 + S * .05), F = x => film(x * gain * A0) * PI / A0, under = F(M); sky.color.setRGB(a[0] / M, a[1] / M, a[2] / M); sky.groundColor.setRGB(a[0] / M * .8, a[1] / M * .66, a[2] / M * .5); was = sky.intensity = under * 1.1 + .1; mine.copy(sky.color); sun.color.setRGB(s[0] / S, s[1] / S, s[2] / S); sun.intensity = max(0, F(M + S) - under) * 1.15;
      const W = U.white.value; if (W > 0) { was = sky.intensity *= 1 + 90 * W ** 4; sun.intensity *= 1 + 30 * W ** 4; } // белый свет заливает и дедов
    }
  };
}
