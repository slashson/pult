// Дверь на экране: стена с проёмом, рамка, сама дверь с ручкой, свет из коридора (лучи, пятно на полу, пылинки, тени обоих дедов в луче) и итог комнаты. Где что, решает dver.js, здесь только рисуем.
// Пока закрыта, всё как у остальной комнаты: те же ящики по одному цвету. Свет это четыре своих шейдера, их нарисовали до начала игры, а когда дверь закрыта, они не стоят ничего.
import * as T from './lib/three.js';
import { calm as still, makeItog, many } from './itog-vid.js';
const { sin, cos, min, max, abs, exp, random } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const LAMP = { x: 30, y: 78, z: 40 }; // откуда светит в коридоре: сколько за стеной, на какой высоте, где поперёк (клетки комнаты)
const SCREEN = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneMinusDstColorFactor, blendDst: T.OneFactor }; // свет ложится, как второй проектор на тот же экран: светлее белого не бывает, и цвет не уходит в жёлтый
const COLOR = { ray: '#ffc983', far: '#ffab5e', core: '#fff3d6' };

// Свет через проём: в какой точке плоскости двери луч от лампы прошёл в p. lo..hi: насколько открыто, края мягче с расстоянием. man: деды, они стоят в луче и дают тень
const GAP = `uniform vec3 src; uniform float wall, lo, hi, top, glow, time; uniform vec4 man[2];
  float gap(vec3 p, out vec2 at) { float t = (wall - src.x) / (p.x - src.x); at = src.yz + (p.yz - src.yz) * t; at.y = -at.y; float far = wall - p.x, s = .22 + far * .035; return max(0., smoothstep(lo - s, lo + s, at.y) - smoothstep(hi - s, hi + s, at.y)) * (1. - smoothstep(top - s, top + s, at.x)); }
  float shade(vec3 p) { float k = 1.; for (int i = 0; i < 2; i++) { vec3 d = normalize(p - src), h = man[i].xyz - src; float l = dot(h, d), near = length((h - d * l) * vec3(1., .62, 1.)); k *= 1. - man[i].w * step(l, distance(p, src)) * (1. - smoothstep(.34, .62 + max(0., distance(p, src) - l) * .006, near)); } return k; }`;

export function makeView(group, m, { lamps, sun, sky }) {
  const { x, hinge, edge } = m.at, E = m.E, H = E.hand, room = m.room, zero = hinge - E.z[0]; // zero: где в мире z комнаты равно нулю
  /* ---------- ящики: стена, рамка, дверь, ручка ---------- */
  const white = new T.DataTexture(new Uint8Array([226, 226, 226, 255]), 1, 1) /* эту точку клетчатой картинки берут все одноцветные ящики комнаты (stage.js, grid): тон тот же */, tint = new T.Color(); white.colorSpace = T.SRGBColorSpace; white.needsUpdate = true;
  const paint = new T.MeshLambertMaterial({ map: white, vertexColors: true, shadowSide: T.FrontSide }), rim = new T.LineBasicMaterial({ color: '#f4f1ea', transparent: true, opacity: .3 });
  const SIDES = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  // Ящики в клетках: [x0, x1, y0, y1, z0, z1, цвет], ось z игры. rims: у кого видны рёбра
  function boxes(list, rims = list, ink = rim) {
    const P = [], N = [], K = [], I = [], L = []; for (const [x0, x1, y0, y1, z0, z1, color] of list) { tint.set(color); const lo = [x0, y0, -z1], hi = [x1, y1, -z0]; for (const n of SIDES) { const a = n.findIndex(Boolean), u = (a + 1) % 3, v = (a + 2) % 3, at = (i, j) => { const p = []; p[a] = (n[a] > 0 ? hi : lo)[a]; p[u] = i ? hi[u] : lo[u]; p[v] = j ? hi[v] : lo[v]; return p; }, base = P.length / 3; for (const p of [at(0, 0), at(1, 0), at(1, 1), at(0, 1)]) { P.push(...p); N.push(...n); K.push(tint.r, tint.g, tint.b); } I.push(...(n[a] > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map(i => base + i)); } }
    for (const [x0, x1, y0, y1, z0, z1] of rims) { const c = i => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, -(i & 4 ? z1 : z0)]; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) L.push(...c(i), ...c(i | b)); }
    const g = new T.BufferGeometry(), f = (a, n) => new T.Float32BufferAttribute(a, n); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('uv', f(new Array(P.length / 3 * 2).fill(0), 2)); g.setAttribute('color', f(K, 3)); g.setIndex(I); const mesh = new T.Mesh(g, paint), lines = new T.BufferGeometry(); lines.setAttribute('position', f(L, 3)); mesh.add(new T.LineSegments(lines, ink)); mesh.receiveShadow = true; return mesh;
  }
  const { wall, frame, leaf, handle } = m.boxes, box = (s, color = s.color) => [s.x0, s.x1, s.y0, s.y1, s.z0, s.z1, color], T0 = E.top, deep = x + 1.25;
  group.add(boxes([[wall.x0, wall.x1, 0, wall.y1, wall.z0, hinge - 1, wall.color], [wall.x0, wall.x1, 0, wall.y1, edge + 1, wall.z1, wall.color], [wall.x0, wall.x1, T0 + 1, wall.y1, hinge - 1, edge + 1, wall.color]], [box(wall)])); // стена: швов над дверью не видно, а края проёма спрятаны в рамке
  group.add(boxes([[frame.x0, deep, 0, frame.y1, frame.z0, hinge, frame.color], [frame.x0, deep, 0, frame.y1, edge, frame.z1, frame.color], [frame.x0, deep, T0, frame.y1, hinge, edge, frame.color]], [box(frame)]));
  const door = new T.Group(), lever = new T.Group(), edges = rim.clone(); // рёбра двери на ярком свету рябят: пока она открыта, их нет
  door.position.set(x, 0, -hinge); door.add(boxes([[leaf.x0 - x, -.02, .05, T0 - .05, .04, edge - hinge - .04, leaf.color]], undefined, edges)); const arm = m.at.pivot - hinge; lever.position.set(0, H.y - H.thick / 2, -arm); lever.add(boxes([[handle.x0 - x, leaf.x0 - x + .1, -H.thick / 2, H.thick / 2, handle.z0 - hinge - arm, handle.z1 - hinge - arm, handle.color]], undefined, edges)); lever.children[0].castShadow = true; door.add(lever); group.add(door);

  /* ---------- свет ---------- */
  const U = { src: { value: new T.Vector3(x + LAMP.x, LAMP.y, -(zero + LAMP.z)) }, wall: { value: x }, lo: { value: edge }, hi: { value: edge }, top: { value: T0 }, glow: { value: 0 }, time: { value: 0 }, man: { value: [new T.Vector4(), new T.Vector4()] } }, light = new T.Group(); light.visible = false; group.add(light);
  const add = (o, order) => { o.frustumCulled = false; o.renderOrder = order; light.add(o); return o; }, quad = new T.PlaneGeometry(1, 1), VERT = 'attribute float part; varying vec3 vW; varying float vPart; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vPart = part; gl_Position = projectionMatrix * viewMatrix * w; }';
  // Коридор: видно только свет. Внизу угадывается пол, дальше всё тонет в сиянии
  const box3 = new T.BoxGeometry(80, 104, 130); box3.setAttribute('part', new T.BufferAttribute(new Float32Array(24), 1)); box3.setIndex([...box3.index.array].filter((_, i) => i < 6 || i > 11)); /* без стороны у самой двери: из коридора видно комнату */ const hall = add(new T.Mesh(box3, new T.ShaderMaterial({ side: T.BackSide, uniforms: { ...U, core: { value: new T.Color(COLOR.core) }, rim: { value: new T.Color(COLOR.far) } }, vertexShader: VERT, fragmentShader: `uniform vec3 core, rim; ${GAP} varying vec3 vW; varying float vPart;
    void main() { vec3 d = normalize(vW - cameraPosition), c = normalize(vec3(wall + 62., 42., src.z + 23.) - cameraPosition), u = normalize(cross(c, vec3(0., 1., 0.))), v = cross(u, c); float a = max(0., dot(d, c)), w = atan(dot(d, v), dot(d, u)), s = sin(w * 5. + time * .23) * sin(w * 9. - time * .31) + .5 * sin(w * 17. + time * .17), g = pow(a, 9.) * .42 + pow(a, 60.) * .4 + pow(a, 500.) * .3 + s * .032 * pow(a, 6.) * (1. - pow(a, 80.)); vec3 col = mix(rim * vec3(.86, .62, .42), rim, smoothstep(.0, .2, g)); col = mix(col, core, smoothstep(.06, .8, g)); float floor_ = step(vW.y, .3), far = clamp((vW.x - wall) / 60., 0., 1.); col = mix(col, col * vec3(.78, .6, .42) * (.94 + .06 * step(.06, fract((-vW.z) / 8.))), floor_ * (1. - far)); gl_FragColor = vec4(col * (.45 + .55 * min(1., glow)) + vPart * 0. + time * 0., 1.);
      #include <colorspace_fragment>
    }` })), 0); hall.position.set(x + 1.2 + 40, 52, -(zero + 22));
  // Лучи: полотна поперёк комнаты одно за другим, вместе это воздух в луче. И пятно на полу тем же шейдером
  const SHEETS = [1.2, 3.4, 6.4, 10.2, 15, 21, 28, 36, 46], P = [], N = [], I = [], sheet = (a, b, c, d, part) => { const at = P.length / 3; P.push(...a, ...b, ...c, ...d); N.push(part, part, part, part); I.push(at, at + 1, at + 2, at, at + 2, at + 3); };
  for (const [i, d] of SHEETS.entries()) { const z0 = -(zero + 22 + 30 + d), z1 = -(zero + 22 - 30 - d), X = x - d; sheet([X, .4, z0], [X, .4, z1], [X, 99, z1], [X, 99, z0], .017 + .002 * i); } sheet([x - .9, .37, -(room.z0)], [room.x0 + 60, .37, -(room.z0)], [room.x0 + 60, .37, -(room.z1)], [x - .9, .37, -(room.z1)], -1);
  const rays = new T.BufferGeometry(); rays.setAttribute('position', new T.Float32BufferAttribute(P, 3)); rays.setAttribute('part', new T.Float32BufferAttribute(N, 1)); rays.setIndex(I);
  const beam = add(new T.Mesh(rays, new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, ...SCREEN, uniforms: { ...U, ray: { value: new T.Color(COLOR.ray) }, rim: { value: new T.Color(COLOR.far) } }, vertexShader: VERT, fragmentShader: `uniform vec3 ray, rim; ${GAP} varying vec3 vW; varying float vPart;
    void main() { vec2 at; float k = gap(vW, at); k *= smoothstep(6., 26., distance(vW, cameraPosition)); if (k * glow < .003) discard; float far = wall - vW.x; k *= shade(vW); vec3 col = mix(ray, rim, clamp(far / 75., 0., 1.));
      if (vPart < 0.) k *= .62 / (1. + far * far * .0004); else { float s = .5 + .5 * sin(at.y * 1.15 + time * .21 + sin(at.x * .13)), q = .5 + .5 * sin(at.y * 2.9 - time * .33 + at.x * .21); k *= vPart * (.45 + .75 * s * s + .4 * q * s) / (1. + far * .012); }
      gl_FragColor = vec4(col * k * glow, 1.);
      #include <colorspace_fragment>
    }` })), 5);
  // Пылинки: каждая сама знает, где плывёт, и горит, только пока она в луче
  const MOTES = 190, seed = new Float32Array(MOTES * 16), corner = new Float32Array(MOTES * 8), motI = []; for (let i = 0; i < MOTES; i++) { const s = [random(), random(), random(), random()]; for (let j = 0; j < 4; j++) { seed.set(s, (i * 4 + j) * 4); corner.set([[-1, -1], [1, -1], [1, 1], [-1, 1]][j], (i * 4 + j) * 2); } motI.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
  const dots = new T.BufferGeometry(); dots.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(MOTES * 12), 3)); dots.setAttribute('seed', new T.BufferAttribute(seed, 4)); dots.setAttribute('corner', new T.BufferAttribute(corner, 2)); dots.setIndex(motI);
  const motes = add(new T.Mesh(dots, new T.ShaderMaterial({ transparent: true, depthWrite: false, ...SCREEN, uniforms: { ...U, core: { value: new T.Color(COLOR.core) } }, vertexShader: `attribute vec4 seed; attribute vec2 corner; ${GAP} varying vec2 vC; varying float vK;
    void main() { float t = time * (.35 + .5 * seed.w); vec3 p = vec3(wall - mod(seed.x * 62. + t * 2.1, 62.), 3. + mod(seed.y * 74. + t * .8, 74.), 0.); p.z = -(${(zero + 22).toFixed(2)} + (seed.z - .5) * (34. + (wall - p.x)) + sin(t * 1.3 + seed.x * 40.) * 1.4); vec2 at; vK = gap(p, at) * shade(p) * glow * (.35 + .65 * abs(sin(t * 1.9 + seed.y * 30.))); vC = corner; vec4 v = viewMatrix * vec4(p, 1.); vK *= smoothstep(5., 14., -v.z); float s = (.07 + .13 * seed.w * seed.w); v.xy += corner * s; gl_Position = projectionMatrix * v; }`, fragmentShader: `uniform vec3 core; varying vec2 vC; varying float vK; void main() { float r = length(vC); if (r > 1. || vK < .01) discard; gl_FragColor = vec4(core * vK * (1. - r * r), 1.);
      #include <colorspace_fragment>
    }` })), 6);
  // Настоящий свет на мебели и дедах: лампа уровня, взятая взаймы. Вернуть надо сразу, как кадр начал рисоваться: соседним уровням она нужна прежней
  let lent = null; const back = new T.Mesh(quad, new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); back.scale.setScalar(.001); back.position.set(x - 3, 20, -(zero + 22)); back.onAfterRender = () => { if (!lent) return; const l = lamps[0]; l.position.copy(lent.p); l.color.copy(lent.c); Object.assign(l, { intensity: lent.i, distance: lent.d, decay: lent.k }); sun.intensity = lent.sun; sky.intensity = lent.sky; lent = null; }; add(back, -5);

  // Щель под закрытой дверью: в коридоре горит свет, и на полу от него полоска. Через всю комнату видно, где выход. Один нажал на ручку: щель вспыхнула ярче
  const slit = (() => {
    const P = [], K = [], I = [], far = [0, .5, 1.3, 2.6, 4.6, 7.6, 12], N = 12, glow = new T.Color(COLOR.ray), X0 = leaf.x0 - .03, row = (X, Y, k, wide) => { for (let i = 0; i <= N; i++) { const u = i / N, e = soft(u * 5) * soft((1 - u) * 5); P.push(X, Y, -(hinge + .25 - wide + (edge - hinge - .5 + wide * 2) * u)); K.push(glow.r * k * e, glow.g * k * e, glow.b * k * e); } };
    row(X0, .9, 0, 0); row(X0, .42, 2.2, 0); row(X0, .02, 2.4, 0); for (const d of far) row(X0 - d, .37, 1.15 * exp(-d / 4.2) * (1 - d / 12), d * .22); for (const [a, n] of [[0, 2], [3, far.length - 1]]) for (let j = a; j < a + n; j++) for (let i = 0; i < N; i++) { const o = j * (N + 1) + i; I.push(o, o + 1, o + N + 2, o, o + N + 2, o + N + 1); }
    { const o = P.length / 3; for (const [y, k] of [[.4, 1], [30, .55], [T0 - 1, .4]]) for (const [z, e] of [[edge - .34, 0], [edge - .16, 1], [edge - .02, 1]]) { P.push(X0, y, -z); K.push(glow.r * k * e, glow.g * k * e, glow.b * k * e); } for (const j of [0, 1]) for (const i of [0, 1]) { const q = o + j * 3 + i; I.push(q, q + 1, q + 4, q, q + 4, q + 3); } } /* и вдоль края, где ручка */
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); g.setIndex(I); const q = new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, ...SCREEN })); q.renderOrder = 4; q.frustumCulled = false; group.add(q); return q;
  })();

  /* ---------- кадр ---------- */
  const itog = makeItog({ key: 'zal', title: 'Вышли из зала', foot: 'Дальше коридор. Он ещё строится', list: s => [['chih', s.chih, many(s.chih, 'чих', 'чиха', 'чихов')], ['zub', s.zub, many(s.zub, 'бросок зубом', 'броска зубом', 'бросков зубом')], ['robot', s.eaten, `${many(s.eaten, 'раз', 'раза', 'раз')} съел пылесос`]] });
  let time = 0, spots = [], seen = 24, was = 'shut', names = ''; const V = new T.Vector3(), SUN = new T.Vector3(x + 62, 42, -(zero + 17));
  function draw(dt, people) {
    time += dt; spots = []; names = people.filter(p => !p.bot).map(p => p.label).join(' и '); m.duo = people.filter(p => !p.bot).length > 1; const tremble = m.jolt * .012 * sin(time * 90);
    door.rotation.y = -m.open + tremble * (m.mode === 'open' ? 1 : .25); edges.opacity = .3 * clamp(1 - m.open / .12); lever.rotation.x = m.dip; { const k = clamp(1 - m.open / .06) * (.80 + .06 * sin(time * .9) + .03 * sin(time * 2.3) + min(.5, abs(m.dip) * 3.2)); slit.material.color.setScalar(k); slit.visible = k > .01; } if (dt && seen > 0) seen = 0; const ajar = m.mode === 'open' ? clamp(m.open / .5) : 0, on = m.open > .001 && m.mode === 'open' || seen > 0; light.visible = on; if (!dt && seen > 0) seen--; // seen: до начала игры свет нарисован пару раз с нулевой силой, чтобы видеокарта его уже знала
    if (on) {
      const s = sin(m.open), tip = [x + s * m.at.long, hinge + cos(m.open) * m.at.long], sx = x + LAMP.x, sz = zero + LAMP.z, t = (x - sx) / (tip[0] - sx); U.lo.value = tip[0] < sx - 1 ? clamp(sz + (tip[1] - sz) * t, hinge, edge) : hinge; U.hi.value = edge; U.glow.value = m.mode === 'open' ? soft(m.open / .1) * (.7 + .3 * ajar) : 0; U.time.value = time;
      people.slice(0, 2).forEach((p, i) => U.man.value[i].set(p.hero.x, p.hero.y + .62, -p.hero.z, p.hero.dead ? 0 : 1));
    }
    // Кто на ручке: ноги на ней, а не там, где она была. Кольцо и тень под ногами прячем: ручка наклонная
    for (const p of people) { const o = p.hero, drop = m.sway(o); if (drop) { p.body.position.y += drop; p.shade.position.y += drop; } else if (o.held?.by === m && (m.mode === 'press' || m.mode === 'open')) { p.body.position.y = o.y; p.shade.position.y = -60; } }
    if (m.mode !== was) { if (m.mode === 'card') { const { had, fresh } = itog.settle(m.card, names); m.fresh = !!(had && fresh); } was = m.mode; }
  }
  // Перед каждой половиной: где на экране само сияние, оттуда и слепит. И лампа: сперва она у проёма и светит в щель, потом уходит вглубь коридора, и деды против света тёмные
  draw.half = (hero, camera) => {
    V.copy(SUN).project(camera); spots.unshift(V.z < 1 ? { x: clamp((V.x + 1) / 2), y: clamp((1 - V.y) / 2) } : { x: .5, y: .5 }); if (!light.visible || m.mode !== 'open') return;
    const l = lamps[0], g = clamp(U.glow.value), late = soft((m.time - 1.5) / 1.3); lent ??= { p: l.position.clone(), c: l.color.clone(), i: l.intensity, d: l.distance, k: l.decay, sun: sun.intensity, sky: sky.intensity };
    l.position.set(x + 20 + 40 * late, 60 - 14 * late, -(zero + 32 - 9 * late)); l.color.set(COLOR.ray); Object.assign(l, { intensity: 10 * g * clamp(m.open / 1.1), distance: 170, decay: .75 }); const front = soft((camera.position.x - x - 18) / 10); /* смотрим дедам в лицо: свет на них, а не из-за них */ l.intensity *= 1 + 1.6 * front; l.position.x -= 14 * front; sun.intensity = lent.sun * (1 - .6 * g - .3 * late * g); sky.intensity = lent.sky * (1 - .5 * g - .24 * (1 - front) * late * g); // глаза привыкли к свету: комната темнеет, и видно, какой он яркий
  };

  /* ---------- итог ---------- */
  draw.words = (c, { w, h, rem, two }) => {
    if (m.white <= .001) return; const k = m.white, tone = still() ? '236 220 188' : '255 241 212'; c.save();
    // Слепит от самого сияния к краям, деды тают последними, но тёмными
    if (m.mode === 'open') { const n = two ? 2 : 1, wide = w / n; for (let i = 0; i < n; i++) { const s = spots[i] ?? { x: .5, y: .5 }, cx = (i + s.x) * wide, cy = s.y * h, g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(max(s.x, 1 - s.x) * wide, max(s.y, 1 - s.y) * h)); for (let j = 0; j <= 12; j++) g.addColorStop(j / 12, `rgb(${tone} / ${soft(k * 1.7 - .7 * soft(j / 12)).toFixed(4)})`); c.save(); c.beginPath(); c.rect(i * wide, 0, wide, h); c.clip(); c.fillStyle = g; c.fillRect(i * wide, 0, wide, h); c.restore(); } c.restore(); return; }
    c.globalAlpha = k; c.fillStyle = `rgb(${tone})`; c.fillRect(0, 0, w, h); itog.draw(c, { w, h, rem }, m.mode === 'card' ? m.time : 99, m.mode === 'back' ? clamp(1 - m.time / .28) : 1); c.restore();
  };
  return draw;
}
