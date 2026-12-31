// Забытая банка у окна: вздутая крышка, пузырьки, пена, струя рассола, форточка и белый свет за ней.
// Что происходит, решает banka.js и пишет в place.brew, здесь только картинка. Пузырьки внутри рассола рисует pogreb-banki.js, белый свет и луч из форточки pogreb-svet.js и pogreb-vozduh.js.
import * as T from './lib/three.js';
import { BREW, VENT, SIZE, OKNO, bulge, shoulders, noise } from './pogreb.js';
import { COMMON, AIR, KIND, f } from './pogreb-svet.js';
import { shell } from './pogreb-banki.js';
import * as Z from './pogreb-detali.js';

const { PI, sin, cos, exp, min, max, hypot, random } = Math, S = SIZE[3], clamp = (x, a = 0, b = 1) => min(b, max(a, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const WALL = shoulders(S), DROPS = 700, TILT = 1.95; // TILT: насколько распахивается форточка, радианы
// Стекло банки изнутри на высоте y
const INNER = `float inner(float y) { ${WALL.slice(1).map((p, i) => `if (y < ${f(p[1])}) return mix(${f(WALL[i][0])}, ${f(p[0])}, clamp((y - ${f(WALL[i][1])}) / ${f(p[1] - WALL[i][1])}, 0., 1.));`).join(' ')} return ${f(WALL[4][0])}; }`;
// Из чего рассол и пена и как на них падает свет. d: взгляд. Живых теней тут нет нарочно: от летящей крышки на струе были бы полоски
const WET = `const vec3 BRINE = vec3(.86, .80, .22), FOAM = vec3(1.16, 1.05, .70);
vec3 glow(vec3 p, vec3 N, vec3 d) { float back = pow(max(0., dot(d, sun)), 3.); return beam(p + sun * .4) * SUNLIGHT * (.34 + .50 * max(0., dot(N, sun)) + .55 * back) + around(p) * 2.; }
vec4 cells(vec2 p, float seed) { vec2 id = floor(p), u = fract(p), w = vec2(0.); float a = 9., b = 9.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)), q = mod(id + o, 128.), r = vec2(textureLod(grain, (q + .5) / 128., 0.).x, textureLod(grain, (q.yx + vec2(41.5, 17.5) + seed) / 128., 0.).x) * .8 + .1; float l = length(o + r - u); if (l < a) { b = a; a = l; w = u - o - r; } else b = min(b, l); } return vec4(a, b - a, w); } // до середины ближайшего пузырька, до границы с соседом, где мы в нём`;

// Крышка: по кругу 96 точек, сверху кольца почаще, чтобы гнулась плавно. Начало координат в середине её верха
function lidShape() {
  const { lid, h } = S, pts = [[lid * .95, -1.02], [lid * 1.03, -.98], [lid * 1.03, -.82], [lid, -.76], [lid, -.60], [lid, -.44], [lid, -.28], [lid, -.14], [lid * .97, -.04], [lid * .92, 0], [lid * .87, -.05], [1.86, -.06], [1.7, -.05], [1.62, .0], [1.54, .0], [1.46, -.05], [1.25, -.05], [1.05, -.05], [.97, .0], [.89, .0], [.81, -.05], [.6, -.05], [.4, -.05], [.2, -.05], [.001, -.05]], g = Z.lathe(pts, 96), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i), l = hypot(x, z); if (l > lid * .985 && y < -.1 && y > -.8) { const k = 1 + .012 * cos(Math.atan2(z, x) * 36); p.setXYZ(i, x * k, y, z * k); } } return Z.smooth(g);
}

export function makeBrew(root, look, place, builder, liquid) {
  const { brew } = place, U = look.uniforms, jar = new T.Group(), lid = new T.Group(), sash = new T.Group(); root.add(jar, lid, sash); const X = q => q.x - place.X, Zt = q => -(q.z - place.Z);
  // Стекло, пластырь с надписью, бирка
  { const { add, finish } = builder(jar, look), at = [BREW.x, 0, -BREW.z], m = { ...S }; add('glass', Z.smooth(shell(m)), '#fff', 'plain', ...at, .8); Z.tag(m, 0, (g, kind) => add('things', kind === 'print' ? Z.crop(g, 7) : g, '#c8a36a', kind, ...at, -1.78)); add('things', Z.plaster(S.r + .05, 6.9, 5.6, 1.45), '#fff', 'print', ...at, -.62); finish(); }
  // Крышка: старая жесть, по краю ржавчина
  const skin = lidShape(), P = skin.attributes.position, N = skin.attributes.normal, base = P.array.slice(), norm = N.array.slice(); { const c = new Float32Array(P.count * 4), clean = new T.Color('#c99c4c'), rust = new T.Color('#84502c'), k = new T.Color(); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), l = hypot(x, z), a = Math.atan2(z, x), u = Math.abs(a / PI), spot = l > 1.9 ? noise(u * .17 + .1, y * .055 + .3) * .62 + noise(u * .43 + .4, y * .13 + .7) * .38 : noise(x * .021 + .2, z * .021 + .6) * .6 + noise(x * .055 + .5, z * .055 + .1) * .4, low = l > 2 ? ease(-.35, -.95, y) * .24 : 0; /* ржавеет пятнами, снизу по краю сильнее */ k.copy(clean).multiplyScalar(.92 + .14 * spot).lerp(rust, ease(.62, .80, spot + low) * .48); c.set([k.r, k.g, k.b, KIND.lid], i * 4); } skin.setAttribute('tint', new T.BufferAttribute(c, 4)); }
  P.setUsage(T.DynamicDrawUsage); N.setUsage(T.DynamicDrawUsage); const tin = new T.Mesh(skin, look.matte); tin.frustumCulled = false; lid.add(tin);
  let bent = 9; // гнём крышку только когда есть зачем
  const bend = (press, hit, t) => {
    const dent = hit && t < 1.4 ? .17 * exp(-t * 4.2) * (.45 + .55 * cos(t * 30)) : 0, sign = press * 7 + dent * 13 + (dent ? hit.x + hit.z : 0); if (Math.abs(sign - bent) < 1e-4) return; bent = sign; const hx = hit ? hit.x - brew.at.x : 0, hz = hit ? -(hit.z - brew.at.z) : 0;
    const up = (x, z) => { const l = hypot(x, z); if (l > 1.97) return 0; const r = (x - hx) ** 2 + (z - hz) ** 2; return bulge(l, press) - dent * exp(-r / .55) * (1 - (l / 1.97) ** 2); };
    for (let i = 0; i < P.count; i++) { const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2]; if (y < -.08 || hypot(x, z) > 1.99) continue; const h = up(x, z), nx = norm[i * 3] - (up(x + .02, z) - h) * 50, nz = norm[i * 3 + 2] - (up(x, z + .02) - h) * 50, ny = norm[i * 3 + 1], l = hypot(nx, ny, nz); P.array[i * 3 + 1] = y + h; N.array[i * 3] = nx / l; N.array[i * 3 + 1] = ny / l; N.array[i * 3 + 2] = nz / l; }
    P.needsUpdate = N.needsUpdate = true;
  };

  // Форточка: рама со стеклом на петлях справа, распахивается наружу. В закрытой то же стекло и тот же иней, что у соседей
  { const { add, finish } = builder(sash, look), w = VENT.x1 - VENT.x0, h = VENT.y1 - VENT.y0, y = (VENT.y0 + VENT.y1) / 2, c = '#c9b79f'; for (const s of [-1, 1]) { add('room', Z.slab(.95, h, .7, .13), c, 'post', -w / 2 + s * (w / 2 - .475), y, 0); add('room', Z.slab(w - 1.7, .95, .7, .13), c, 'rail', -w / 2, y + s * (h / 2 - .475), 0); }
    const g = new T.PlaneGeometry(w - 1.7, h - 1.7), u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) + (VENT.x0 + VENT.x1) / 2, p.getY(i) + y); add('room', g, '#fff', 'sash', -w / 2, y, 0);
    add('room', Z.slab(.34, 1.9, .16, .06), '#b9a36a', 'tin', -w + .48, y - .4, .43); add('room', Z.slab(.26, .26, 1.0, .08), '#c9b27a', 'tin', -w + .48, y - .1, .86); add('room', Z.slab(.26, 1.35, .26, .1), '#c9b27a', 'tin', -w + .48, y - .66, 1.28); finish(); sash.position.set(VENT.x1, 0, -OKNO.z + .22); }

  // Пена под крышкой: чем сильнее бурлит, тем выше, до самого горла
  const own = { level: { value: S.level }, foam: { value: 0 }, jet: { value: new T.Vector4(BREW.x, -BREW.z, 0, S.neck) } }, wrap = (cols, rows) => { const g = new T.PlaneGeometry(1, 1, cols, rows); g.translate(.5, .5, 0); return g; };
  const foam = new T.Mesh(wrap(72, 26), look.make(`varying vec3 pos, norm; varying vec2 at; uniform float foam; ${COMMON}${AIR}${WET}
    void main() { vec3 V = normalize(cameraPosition - origin - pos), N = normalize(norm); vec2 o = pos.xz - vec2(${f(BREW.x)}, ${f(-BREW.z)}); float r0 = length(o); vec2 q = at.y < 1. ? vec2(atan(o.y, o.x) * 3., pos.y + (${f(S.r)} - r0) * .95) : pos.xz; float px = max(fwidth(q.x), fwidth(q.y)); vec4 a = cells(q * 4.1, 0.), b = cells(q * 8.3 + 11., 7.); float ragged = at.y < 1. ? smoothstep(-.1, .34, at.y - .32 * n2(q * vec2(.05, .02)) - .10 * a.x) : 1.; if (ragged < .02) discard;
      float big = step(.5, n2(q * .021) + .25 * (n2(q * .11) - .5)), fine = smoothstep(.12, .03, px); vec4 k = mix(b, a, big); /* каждый пузырёк круглый: свой верх светлый, низ в тени, на боку блик */ vec3 side = at.y < 1. ? normalize(vec3(-N.z, 0., N.x)) : vec3(1., 0., 0.), up = at.y < 1. ? vec3(0., 1., 0.) : vec3(0., 0., 1.); float R = .60, z = sqrt(max(.05, 1. - k.x * k.x / (R * R))); vec3 n = normalize(N * z + (side * k.z + up * k.w) / R * 1.1); float lump = .5 + .5 * dot(n, normalize(sun * .6 + vec3(0., 1., 0.))), gap = smoothstep(.0, .20, k.y), dot1 = smoothstep(.13, .04, length(k.zw - vec2(-.14, .19))); vec3 light = glow(pos + N * .2, N, -V); vec3 c = FOAM * light * mix(1.02, mix(.80, .66 + .62 * lump, gap), fine) + light * (.9 * dot1 * fine); c = mix(c * vec3(.95, .88, .42), c, smoothstep(-.1, .7, at.y));
      gl_FragColor = vec4(film(air(c)), ragged);
      #include <colorspace_fragment>
    }`, { set: { transparent: true, side: T.DoubleSide }, uniforms: own, vertexShader: `varying vec3 pos, norm; varying vec2 at; varying vec4 seen; uniform float level, foam; ${COMMON}${INNER}
    void main() { float a = position.x * 6.28319, v = position.y * 1.6; at = vec2(position.x, v); vec2 d = vec2(cos(a), sin(a)); float low = level - .25 - .5 * foam, high = min(level + .12 + 1.75 * foam, ${f(S.neck - .1)}), y = mix(low, high, min(v, 1.)), r = inner(y) - .06; if (v > 1.) r *= 1. - (v - 1.) / .6;
      float bump = n2(d * r * .045 + time * .006) - .5; y += (v > .6 ? bump * (.20 + .35 * foam) * smoothstep(.6, 1., v) : 0.); y = min(y, ${f(S.neck - .06)}); vec3 p = vec3(${f(BREW.x)} + d.x * r, y, ${f(-BREW.z)} + d.y * r); pos = p; norm = v < 1. ? vec3(d.x, .3, d.y) : normalize(vec3(d.x * .2, 1., d.y * .2)); gl_Position = seen = projectionMatrix * viewMatrix * vec4(p + origin, 1.); }` }));
  foam.frustumCulled = false; foam.renderOrder = 1; root.add(foam);

  // Струя: столб из горла, под крышкой расплёскивается зонтом. x вокруг, y вдоль пути: до .5 столб, дальше зонт
  // Рисуем в два приёма: сперва дальняя стенка, потом ближняя, иначе на высоте глаз видны полоски
  const tube = wrap(96, 72), jets = [T.FrontSide, T.BackSide].map(side => new T.Mesh(tube, look.make(`varying vec3 pos, norm; varying vec3 way; ${COMMON}${AIR}${WET}
    void main() { vec3 V = normalize(cameraPosition - origin - pos), N = normalize(norm); if (dot(N, V) < 0.) N = -N; float a = abs(way.x * 2. - 1.), s = way.y, l = way.z, fly = max(0., (s - .5) * 2.); // a: зеркально, чтобы не было шва
      float n = n2(vec2(a * .085, l * .0060 - time * .085)), mid = n2(vec2(a * .235 + .3, l * .0125 - time * .175)), fine = n2(vec2(a * .62 + .6, l * .021 - time * .30)), thread = n * .40 + mid * .36 + fine * .24; // струи тянутся вдоль пути и бегут по нему
      float hole = smoothstep(fly * .92 - .26, fly * .92 + .06, thread * 1.25 - .10), froth = smoothstep(.42, .66, thread + .14 * fly), edge = pow(1. - abs(dot(V, N)), 2.); float alpha = hole * mix(mix(.62, .50, fly), .94, froth) * smoothstep(1., .80, s); if (alpha < .02) discard;
      vec3 light = glow(pos, N, -V), body = BRINE * light * (.26 + .34 * mid) + outdoors(normalize(-V + N * .30), 5.) * vec3(.62, .60, .16); vec3 color = mix(body, FOAM * light * (.44 + .40 * fine), froth) + light * (edge * .14 + .35 * smoothstep(.70, .86, mid * .5 + fine * .5));
      gl_FragColor = vec4(film(air(color)), alpha);
      #include <colorspace_fragment>
    }`, { set: { transparent: true, depthWrite: false, side }, uniforms: own, vertexShader: `varying vec3 pos, norm, way; varying vec4 seen; uniform vec4 jet; ${COMMON}
    vec3 path(float a, float s, out float l) { vec2 d = vec2(cos(a), sin(a)); float top = jet.w - 1.1, k = min(s * 2., 1.), y, r, big = n2(d * .0165 + vec2(.2, s * .035 - time * .11)) - .5, small = n2(d * .034 + vec2(.6, s * .08 - time * .23)) - .5, wild = big + .35 * small;
      if (s <= .5) { y = mix(${f(S.neck - 1.1)}, top, k); r = mix(1.86, 1.12 + .35 * jet.z, smoothstep(.10, .34, k)) * (1. + .34 * wild) + .80 * k * k * k * k * k * k; l = y; }
      else { float t = (s - .5) * 2.; r = (1.12 + .35 * jet.z) * (1. + .34 * wild) + .80 + t * (3.6 + 3.0 * wild) * (.50 + .6 * jet.z); y = top - (5.6 + 2.6 * wild) * t * t; l = top + t * 6.; }
      return vec3(jet.x + d.x * r, y, jet.y + d.y * r); }
    void main() { float a = position.x * 6.28319, s = position.y, l, m; vec3 p = path(a, s, l), u = path(a + .06, s, m) - p, v = path(a, min(1., s + .012), m) - path(a, max(0., s - .004), m); pos = p; way = vec3(position.x, s, l); norm = cross(v, u); if (dot(norm, norm) < 1e-8) norm = vec3(0., 1., 0.); float on = step(.002, jet.z); gl_Position = seen = projectionMatrix * viewMatrix * vec4(mix(vec3(0., -60., 0.), p, on) + origin, 1.); }` })));
  jets.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 4 + i * .2; root.add(m); });

  // Капли: летят по-настоящему, каждая вытянута туда, куда летит
  const g = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(2, 2); g.index = quad.index; g.attributes.position = quad.attributes.position; g.instanceCount = 0; const spot = new T.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4), way = new T.InstancedBufferAttribute(new Float32Array(DROPS * 4), 4); for (const a of [spot, way]) a.setUsage(T.DynamicDrawUsage); g.setAttribute('spot', spot); g.setAttribute('way', way);
  const drops = new T.Mesh(g, look.make(`varying vec2 at; varying vec3 lit, back; varying float froth; ${COMMON}${AIR}${WET}
    void main() { float r = dot(at, at); if (r > 1.) discard; vec3 c = mix(back * vec3(.90, .88, .46) * (.80 + .55 * smoothstep(.5, -.8, at.y)) + lit * BRINE * .14, FOAM * lit * .62, froth) + lit * (1.3 * smoothstep(.32, .06, length(at - vec2(-.28, .40))) + .22 * smoothstep(.5, 1., r)); gl_FragColor = vec4(film(air(c)), smoothstep(1., .62, r) * mix(.50, .92, max(froth, smoothstep(.45, .9, r) * .7)));
      #include <colorspace_fragment>
    }`, { set: { transparent: true, depthWrite: false }, vertexShader: `attribute vec4 spot, way; varying vec2 at; varying vec3 lit, back; varying float froth; varying vec4 seen; ${COMMON}${WET}
    void main() { at = position.xy; froth = way.w; vec3 e = cameraPosition - origin - spot.xyz, V = normalize(e), g = way.xyz; float v = length(g); g = v > .01 ? g / v : vec3(0., 1., 0.); vec3 s = normalize(cross(g, V) + 1e-4), u = normalize(cross(V, s)); float along = 1. + min(1.6, v * .075) * length(g - V * dot(g, V)); vec3 p = spot.xyz + (s * position.x * mix(1., .78, min(1., v * .06)) + u * position.y * along) * spot.w; lit = glow(spot.xyz, vec3(0., 1., 0.), -V); back = outdoors(normalize(-V + vec3(0., .2, 0.)), 5.) * .75 + around(spot.xyz) * .5; gl_Position = seen = projectionMatrix * viewMatrix * vec4(p + origin, 1.); }` }));
  drops.frustumCulled = false; drops.renderOrder = 4.5; root.add(drops);
  const list = [], drop = (x, y, z, vx, vy, vz, r, froth) => { if (list.length < DROPS) list.push({ x, y, z, vx, vy, vz, r, froth }); };
  const ring = (n, y, r, out, up, size) => { for (let i = 0; i < n; i++) { const a = random() * PI * 2, k = .55 + .9 * random(); drop(brewX() + cos(a) * r, y, brewZ() + sin(a) * r, cos(a) * out * k, up * (.4 + 1.1 * random()), sin(a) * out * k, size * (.45 + .9 * random()) * (random() < .1 ? 1.8 : 1), random() < .45 ? .85 : 0); } }, brewX = () => brew.lid ? X(brew.lid) : BREW.x, brewZ = () => brew.lid ? Zt(brew.lid) : -BREW.z;

  let seenT = 9, phase = 0, level = S.level, boil = 0, turn = 0, spin = 0, owed = 0, warm = 0, shake = 0; const slot = liquid;
  return { step(dt) {
    const t = brew.hit ? brew.hit.t : 9, on = clamp(brew.jet), flying = !!brew.lid; boil += (clamp(brew.boil) - boil) * (1 - exp(-dt * 6)); phase += dt * (.55 + 3.4 * boil + 5 * on); warm++;
    // Банку трясёт от удара и мелко колотит, когда бурлит
    shake = .075 * exp(-t * 7) * sin(t * 62) + .016 * boil * boil * sin(phase * 31) + .03 * on * sin(phase * 47); jar.position.set(shake, 0, shake * .6);
    // Рассол опускается, пока бьёт струя, а когда всё началось заново, банка снова полная
    level = on > .02 ? max(4.6, level - dt * 1.9 * on) : flying || brew.open > .5 ? level : S.level; own.level.value = level; own.foam.value = clamp(boil * 1.05 - .4 * max(0, brew.press), 0, 1); slot?.set({ x: BREW.x + shake, z: -BREW.z + shake * .6, level, mist: 1 + 1.1 * boil }); U.boil.value = boil; U.fizz.value = phase;
    if (flying) { const q = brew.lid; lid.position.set(X(q), q.y, Zt(q)); lid.rotation.set(q.rx ?? 0, q.ry ?? 0, q.rz ?? 0, 'XZY'); } else { lid.position.set(BREW.x + shake, S.h, -BREW.z + shake * .6); lid.rotation.set(0, 0, 0, 'XZY'); } tin.castShadow = flying || warm < 6; bend(clamp(brew.press, -.6, 1.2), brew.hit, t);
    own.jet.value.set(brewX(), brewZ(), on, max(S.neck + 1.4, brew.top || 0)); if (!flying && on) own.jet.value.set(BREW.x, -BREW.z, on, max(S.neck + 1.4, brew.top || 0));
    // Форточка на пружине: распахнулась, стукнулась и дрожит
    spin += ((brew.open * TILT - turn) * 130 - spin * 9) * min(dt, .03); turn = max(0, turn + spin * min(dt, .03)); if (!brew.open && turn < .004) turn = spin = 0; sash.rotation.y = -turn; U.vent.value = clamp(turn / TILT); U.white.value = clamp(brew.white); U.spray.value.set(brewX(), max(S.neck, brew.top || 0), brewZ(), on);
    // Брызги: из-под крышки от удара, из струи и из-под зонта
    if (t < seenT - .001 && t < .2) ring(8 + Math.round(26 * clamp(brew.boil)), S.h - .95, S.lid * 1.02, 4.4, 3.2, .062); seenT = t; if (on > .02) { owed += dt * 460 * on; for (; owed > 1; owed--) { if (random() < .72) ring(1, max(S.neck, brew.top - .9), 1.9, 5.2, 2.6, .056); else ring(1, S.neck + .4 + random() * max(0, brew.top - S.neck - 2), 1.15, 2.6, 9, .052); } }
    for (let i = list.length; i--;) { const d = list[i]; d.vy -= 24 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; if (d.y < .03) { list[i] = list[list.length - 1]; list.pop(); } }
    list.forEach((d, i) => { spot.array.set([d.x, d.y, d.z, d.r], i * 4); way.array.set([d.vx, d.vy, d.vz, d.froth], i * 4); }); if (warm < 6 && !list.length) { spot.array.set([0, -60, 0, .1], 0); g.instanceCount = 1; } else g.instanceCount = list.length; if (g.instanceCount) spot.needsUpdate = way.needsUpdate = true;
  } };
}
