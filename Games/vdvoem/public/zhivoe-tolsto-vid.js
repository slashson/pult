// Картинка толстой ткани (zhivoe-tolsto.js). Точек у неё мало, гладкой её делает видеокарта: берёт из маленькой картинки net опорные точки сплайна и сама ставит каждую вершину, находит наклон и изгиб.
// Поэтому складка ровная, сколько ни подходи, а процессору это почти ничего не стоит. Вещь настоящей толщины: лицо, изнанка и круглый край между ними.
// Плетение рисует шейдер прямо на ткани: вафля с крестиком и вязка. Издали оно плавно пропадает, иначе рябит. Блеска нет нигде.
import * as T from './lib/three.js';
import * as Dal from './zhivoe-vdali.js';
import { BEHIND } from './zhivoe-ten.js';

const { PI, sin, cos, abs, min, max, hypot, round, floor } = Math, A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3(), Q = new T.Quaternion(), M = new T.Matrix4(), ONE = new T.Vector3(1, 1, 1);

/* ---------- поверхность ---------- */
const SHAPE = `uniform sampler2D net; uniform vec2 size; attribute vec2 rim; attribute vec3 fat; vec3 bigP, bigN, bigU, bigV; float bigDip;
  vec4 wB(float f) { float g = 1. - f; return vec4(g * g * g, 3. * f * f * f - 6. * f * f + 4., -3. * f * f * f + 3. * f * f + 3. * f + 1., f * f * f) / 6.; }
  vec4 wD(float f) { float g = 1. - f; return vec4(-g * g, 3. * f * f - 4. * f, -3. * f * f + 2. * f + 1., f * f) * .5; }
  vec4 wE(float f) { return vec4(1. - f, 3. * f - 2., 1. - 3. * f, f); }
  void bigShape() { // position: место на вещи в клетках сетки и угол на краю: четверть круга вперёд лицо, назад изнанка
    vec2 cell = min(floor(position.xy), size - 1.), f = position.xy - cell; ivec2 c = ivec2(cell); vec4 bu = wB(f.x), du = wD(f.x), eu = wE(f.x), bv = wB(f.y), dv = wD(f.y), ev = wE(f.y); vec3 P = vec3(0.), U = P, V = P, UU = P, VV = P;
    for (int j = 0; j < 4; j++) { vec3 r = vec3(0.), d = r, e = r; for (int i = 0; i < 4; i++) { vec3 q = texelFetch(net, c + ivec2(i, j), 0).xyz; r += q * bu[i]; d += q * du[i]; e += q * eu[i]; } P += r * bv[j]; U += d * bv[j]; UU += e * bv[j]; V += r * dv[j]; VV += r * ev[j]; }
    vec3 N = normalize(cross(V, U)); float s = sin(position.z), k = cos(position.z); vec3 E = k > .01 ? normalize(rim.x * U + rim.y * V) : vec3(0.);
    bigP = P + (N * s + E * k) * fat.x; bigN = normalize(N * s + E * k - abs(s) * (U * fat.y / dot(U, U) + V * fat.z / dot(V, V))); bigU = U; bigV = V; bigDip = dot(UU / dot(U, U) + VV / dot(V, V), N) * s;
  }`;
// Рисунок вещи отдаёт цвет и наклон ниток (slope, вдоль u и v)
const LOOKS = {
  vafli: { art: true, code: `
    const float P = .2; float threads; float waf(vec2 q) { vec2 c = abs(fract(q / P) - .5) * 2.; float m = max(c.x, c.y), o = min(c.x, c.y); return m * m * (3. - 2. * m) + threads * (.10 * cos(m * 18.85) * (1. - m) + .07 * cos(o * 18.85) * smoothstep(.72, .95, m)); }
    float cross_(vec2 q) { vec2 c = fract(q / P) - .5; float a = abs(c.x - c.y), b = abs(c.x + c.y), in_ = smoothstep(.5, .44, max(abs(c.x), abs(c.y))); return in_ * max(smoothstep(.29, .16, a) * (.86 + .14 * threads * cos((c.x + c.y) * 31.)), smoothstep(.29, .16, b) * (.80 + .14 * threads * cos((c.x - c.y) * 31.))); }
    float under(vec2 q) { vec2 c = fract(q / P) - .5; return smoothstep(.37, .24, min(abs(c.x - c.y), abs(c.x + c.y))); }
    vec3 weave(inout vec2 slope) {
      vec2 q = vWeave, px = fwidth(q) / P; float fine = 1. - smoothstep(.16, .55, max(px.x, px.y)), e = .012; threads = 1. - smoothstep(.05, .13, max(px.x, px.y)); vec4 stitch = texture2D(art, (q / P + .0) / artSize); vec2 cellAt = q / P; bool in_ = all(greaterThan(cellAt, vec2(0.))) && all(lessThan(cellAt, artSize)); if (!in_) stitch.a = 0.;
      float h = waf(q), yarn = 0., dark = 0.; vec2 to = vec2(waf(q + vec2(e, 0.)), waf(q + vec2(0., e))) - h; if (stitch.a > .02 && fine > .01) { yarn = cross_(q); dark = under(q) * stitch.a; to = mix(to, (vec2(cross_(q + vec2(e, 0.)), cross_(q + vec2(0., e))) - yarn) * .5, stitch.a * smoothstep(.12, .5, yarn)); }
      slope = clamp(to / e * .034, -.9, .9) * fine; vec3 cloth = vec3(.80, .765, .69); cloth *= mix(.90, mix(.66, 1.06, clamp(h, 0., 1.)) * (1. - .42 * dark), fine); cloth = mix(cloth, stitch.rgb * mix(.92, mix(.62, 1.12, yarn), fine), stitch.a * mix(.66, smoothstep(.12, .5, yarn), fine));
      vec2 edge = min(q, wide - q); float d = min(edge.x, edge.y), hem = smoothstep(.30, .285, d), dash = smoothstep(.022, .012, abs(d - .25)) * step(.38, fract((edge.x < edge.y ? q.y : q.x) * 4.6)); cloth *= 1. - .10 * smoothstep(.05, .0, abs(d - .30)) * fine; cloth = mix(cloth, vec3(.42, .10, .09), dash * mix(.35, 1., fine)); slope *= mix(1., .55, hem); return cloth;
    }` },
  nosok: { code: `
    float loop_(vec2 q) { float s = abs(fract(q.x) - .5), a = (s - .25) / .25, f = fract(q.y - s * 1.25) - .5; return sqrt(max(0., 1. - a * a)) * (.62 + .38 * cos(f * 6.2832)); }
    float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    vec3 weave(inout vec2 slope) {
      vec2 q = vWeave, px = fwidth(q); float fine = 1. - smoothstep(.22, .75, max(px.x, px.y)), e = .05, rib = smoothstep(9., 7.5, q.y), up = cos(floor(q.x) * 3.1416); float h = loop_(q), hx = loop_(q + vec2(e, 0.)), hy = loop_(q + vec2(0., e)); slope = vec2(hx - h, hy - h) / e * vec2(.42, .30) * fine; float w = cos(q.x * 3.1416 - 1.5708); slope.x += -sin(q.x * 3.1416 - 1.5708) * .5 * rib * (1. - smoothstep(.5, 1.5, px.x));
      float row = floor(q.y - abs(fract(q.x) - .5) * 1.25), v = vPart.y, u = vPart.x; vec3 grey = vec3(.300, .295, .305) * (.86 + .30 * dice(vec2(floor(q.x * 2.), row))), red = vec3(.46, .055, .055), milk = vec3(.70, .655, .57), wool = grey; if (row < 9.) wool = mod(row, 4.) < 2. ? red : milk; else if (row < 14.) wool = row < 12. ? red : milk;
      float heel = smoothstep(.02, -.02, abs(v - .60) - .115 * smoothstep(.78, .15, u)); wool = mix(wool, red, heel); if (row > 44.) wool = red; if (row == 42. || row == 43.) wool = milk; wool *= mix(.94, mix(.52, 1.10, h), fine) * mix(1., mix(.62, 1.05, w * .5 + .5), rib);
      if (vPart.z > .5) { // заплатка на голени и дырка на пальце, с лица
        vec2 p = abs(q - vec2(5.2, 20.5) - .12 * sin(q.yx * 1.7)) - vec2(2.5, 3.6); float d = max(p.x, p.y), sew = step(.5, fract((p.x > p.y ? q.y : q.x) * 1.1)) * smoothstep(.42, .30, abs(d + .15)); if (d < 0.) { vec2 k = fract(q * vec2(.55, .5)); vec3 plaid = mix(vec3(.055, .16, .20), vec3(.55, .42, .16), .75 * step(.82, k.x) + .75 * step(.84, k.y) - .5 * step(.82, k.x) * step(.84, k.y)); wool = plaid * (.92 + .12 * cos(q.x * 38.) * cos(q.y * 38.) * fine); slope = vec2(0.); } wool *= 1. - .45 * smoothstep(.45, .0, abs(d)) * step(0., d); wool = mix(wool, vec3(.78, .72, .60), sew);
        vec2 o = (q - vec2(4.6, 43.2)) / vec2(1.75, 2.1); float r = length(o) + .07 * sin(atan(o.y, o.x) * 5.) + .05 * sin(atan(o.y, o.x) * 11. + 1.); if (r < 1.) { wool = mix(vec3(.030, .026, .028), vec3(.10, .085, .08), smoothstep(.2, 1., r)); slope = vec2(0.); } wool = mix(wool, wool * 1.45 + .03, smoothstep(.20, .06, abs(r - 1.08)));
      }
      wool *= mix(vec3(1.), vec3(.60, .52, .54), smoothstep(.80, .885, v + .022 * sin(q.x * 1.1) + .012 * sin(q.x * 2.9 + 1.))); // носок мокрый: с пальца капает
      float open_ = smoothstep(.02, .004, v) * smoothstep(.86, .60, abs(vPart.z)); return wool * (1. - .88 * open_);
    }` },
};
function cloth(t, net, shade) {
  const look = LOOKS[t.look], own = { net: { value: net }, size: { value: new T.Vector2(t.nx, t.ny) }, dolls: shade.dolls, dollAt: shade.dollAt, wide: { value: new T.Vector2(t.w, t.h) } }; if (look.art) { const { map, w, h } = rooster(t.w, t.h); own.art = { value: map }; own.artSize = { value: new T.Vector2(w, h) }; }
  const mat = new T.MeshLambertMaterial({ shadowSide: T.FrontSide }); mat.customProgramCacheKey = () => `tolsto-${t.look}`; mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, own); s.vertexShader = `${SHAPE}\nattribute vec2 weft; varying vec2 vWeave; varying vec3 vPart, vTu, vTv, vAt; varying float vDip;\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', 'bigShape(); vec3 objectNormal = bigN; vWeave = weft; vPart = vec3(position.xy / size, sin(position.z)); vDip = bigDip; vTu = normalize(normalMatrix * bigU); vTv = normalize(normalMatrix * bigV); vAt = bigP;').replace('#include <begin_vertex>', 'vec3 transformed = bigP;');
    s.fragmentShader = `${BEHIND}\nuniform sampler2D art; uniform vec2 artSize, wide; varying vec2 vWeave; varying vec3 vPart, vTu, vTv, vAt; varying float vDip; vec2 slope = vec2(0.); ${look.code}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', `diffuseColor.rgb = weave(slope); diffuseColor.rgb *= 1. - .34 * smoothstep(.05, 1.7, vDip) + .08 * smoothstep(.05, 1.7, -vDip); diffuseColor.rgb *= mix(vec3(1.), vec3(.10, .095, .14), behind(vAt));`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal - vTu * slope.x - vTv * slope.y); { float side = 1. - abs(dot(normal, normalize(vViewPosition))); diffuseColor.rgb *= 1. + .30 * side * side * side; }'); // ворс: край на просвет чуть светлее
  };
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }); depth.onBeforeCompile = s => { s.uniforms.net = own.net; s.uniforms.size = own.size; s.vertexShader = `${SHAPE}\n${s.vertexShader}`.replace('#include <begin_vertex>', 'bigShape(); vec3 transformed = bigP;'); }; return { mat, depth };
}
// Толщина в точке (доли u, v): полотенце плоское с подшитым краем, носок пустой внутри и пузатый
const FAT = {
  vafli: (t, u, v) => { const d = min(u * t.w, (1 - u) * t.w, v * t.h, (1 - v) * t.h); return t.thick / 2 + (d < .2 ? .022 : 0); },
  nosok: (t, u, v) => { const k = 2 * u - 1, belly = 1 - k * k * k * k; return .065 + (t.thick / 2 - .065) * belly * min(1, (1 - v) * 9 + .15) * (v < .08 ? .55 + v * 5.6 : 1); },
};
function slab(t) {
  const { nx, ny } = t, su = t.fine?.[0] ?? 4, sv = t.fine?.[1] ?? 4, us = Array.from({ length: nx * su + 1 }, (_, i) => i / su), vs = Array.from({ length: ny * sv + 1 }, (_, i) => i / sv), P = [], E = [], F = [], W = [], fat = FAT[t.look], e = .01, STEPS = [[1, 0], [2, .012], [4, .036]], lists = STEPS.map(() => []);
  const long = [0]; for (let j = 1; j <= ny; j++) { const q = (i, c) => t.flat[(j * (nx + 1) + i) * 2 + c] - t.flat[((j - 1) * (nx + 1) + i) * 2 + c], m = nx >> 1; long.push(long[j - 1] + hypot(q(m, 0), q(m, 1))); } // длина по середине вещи: по ней идут ряды вязки
  const weft = (u, v) => { if (t.look === 'vafli') return [u / nx * t.w, v / ny * t.h]; const j = min(ny - 1, floor(v)); return [u / nx * t.wales, (long[j] + (long[j + 1] - long[j]) * (v - j)) / long[ny] * t.rows]; };
  const put = (u, v, a, ex, ey) => { const h = (i, j) => fat(t, max(0, min(1, i / nx)), max(0, min(1, j / ny))), f = h(u, v); P.push(u, v, a); E.push(ex, ey); F.push(f, (h(u + e, v) - h(u - e, v)) / 2 / e, (h(u, v + e) - h(u, v - e)) / 2 / e); const w = weft(u, v), arc = f * (PI / 2 - abs(a)) / (t.look === 'vafli' ? 1 : t.w / t.wales); W.push(w[0] + ex * arc, w[1] + ey * arc); return P.length / 3 - 1; };
  for (const side of [1, -1]) { const first = P.length / 3, w = us.length; for (const v of vs) for (const u of us) put(u, v, side * PI / 2, 0, 0); STEPS.forEach(([s], k) => Dal.grid(Dal.every(w - 1, s), Dal.every(vs.length - 1, s), (i, j) => first + j * w + i, side > 0, lists[k])); }
  const ring = [], stay = [], turn = (u, v, a, b) => { stay.push(ring.length, ring.length + 1); ring.push([u, v, ...a], [u, v, (a[0] + b[0]) * .7071, (a[1] + b[1]) * .7071]); }; for (const u of us) ring.push([u, 0, 0, -1]); turn(nx, 0, [0, -1], [1, 0]); for (const v of vs) ring.push([nx, v, 1, 0]); turn(nx, ny, [1, 0], [0, 1]); for (const u of [...us].reverse()) ring.push([u, ny, 0, 1]); turn(0, ny, [0, 1], [-1, 0]); for (const v of [...vs].reverse()) ring.push([0, v, -1, 0]); turn(0, 0, [-1, 0], [0, -1]); ring.push(ring[0]);
  const K = 5, first = P.length / 3; for (const [u, v, x, y] of ring) for (let k = 0; k <= K; k++) put(u, v, PI / 2 - k / K * PI, x, y); STEPS.forEach(([s], q) => { const hold = ring.map((r, i) => i).filter(i => stay.includes(i) || i === 0 || i === ring.length - 1 || (ring[i][2] ? ring[i][1] * sv : ring[i][0] * su) % s < 1e-6 || stay.includes(i + 1) || stay.includes(i - 1)), arc = s > 1 ? [0, 2, 3, 5] : [0, 1, 2, 3, 4, 5]; for (let i = 0; i < hold.length - 1; i++) for (let k = 0; k < arc.length - 1; k++) { const a = first + hold[i] * (K + 1), b = first + hold[i + 1] * (K + 1), c = arc[k], d = arc[k + 1]; lists[q].push(a + c, b + c, b + d, a + c, b + d, a + d); } });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('rim', new T.Float32BufferAttribute(E, 2)); g.setAttribute('fat', new T.Float32BufferAttribute(F, 3)); g.setAttribute('weft', new T.Float32BufferAttribute(W, 2)); return { g, parts: Dal.thin(g, STEPS.map(([, err], k) => [lists[k], err])) };
}

/* ---------- вышивка ---------- */
// Крестиком по вафле: одна клетка вафли один крестик. r красный, k тёмный, y жёлтый
const BIRD = `
......r.r.............
.....rrrrr............
.....rrrrr......kk....
....kkkkk......kkkk...
...kkykkk.....kkrrkk..
.yykkkkkk....kkr..rkk.
yyykkkkkkk...kr.kk.rkk
..rrkkkkkk..kkr.kkk.rk
..rrrkkrkkk.kr.kk.kk.k
...rkkrkrkkkkr.k...k.k
....kkkrkrkkkrkk...k..
....kkrkrkrkkkkr......
....kkkrrrrrkkkr......
....kkrryyyrrkkk......
....kkkryyyyrkk.......
.....kkkrrrrkkk.......
......kkkkkkkk........
.......kkkkkk.........
.........y..y.........
.........y..y.........
........yyyyyy........`.trim().split('\n'), RHOMB = ['rrrrrr', '..k...', '.krk..', 'krrrk.', '.krk..', '..k...', 'rrrrrr'], WAVE = ['r...r.', '.r.r..', '..r...'];
function rooster(wide, high) {
  const w = round(wide / .2), h = round(high / .2), px = new Uint8Array(w * h * 4), INK = { r: [168, 30, 34], k: [38, 44, 66], y: [206, 140, 36] }; for (let i = 0; i < w * h; i++) px.set([168, 30, 34, 0], i * 4);
  const set = (x, y, c) => { if (INK[c] && x >= 0 && y >= 0 && x < w && y < h) px.set([...INK[c], 255], (y * w + x) * 4); }, stamp = (rows, x, y) => rows.forEach((r, j) => [...r].forEach((c, i) => set(x + i, y + j, c))), band = (rows, y) => { for (let x = 2; x < w - 2; x++) rows.forEach((r, j) => set(x, y + j, r[(x - 2) % r.length])); };
  band(WAVE, 2); stamp(BIRD, floor((w - 22) / 2), h - 33); band(RHOMB, h - 10); const map = new T.DataTexture(px, w, h, T.RGBAFormat); map.colorSpace = T.SRGBColorSpace; map.magFilter = T.NearestFilter; map.minFilter = T.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true; return { map, w, h };
}

/* ---------- верёвка и прищепки ---------- */
const lamb = (color, more) => new T.MeshLambertMaterial({ color, ...more });
function glue(list) { const P = [], N = [], K = [], c = new T.Color(); for (let [g, color] of list) { g = g.index ? g.toNonIndexed() : g; P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); c.set(color); for (let i = 0; i < g.attributes.position.count; i++) K.push(c.r, c.g, c.b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(K, 3)); return g; }
// Бельевая прищепка ростом с деда: две дощечки с выемкой под верёвку и пружина между ними. Верёвка проходит через (0, 0)
function pegShape() {
  const side = new T.Shape(); side.moveTo(.02, -.52); side.lineTo(.02, -.10); side.quadraticCurveTo(.085, -.09, .085, 0); side.quadraticCurveTo(.085, .09, .03, .10); side.lineTo(.03, .24); side.quadraticCurveTo(.10, .27, .035, .36); side.lineTo(.15, 1.12); side.quadraticCurveTo(.17, 1.20, .24, 1.19); side.lineTo(.265, 1.10); side.lineTo(.21, .30); side.lineTo(.185, -.20); side.quadraticCurveTo(.16, -.46, .075, -.53); side.closePath();
  const plank = new T.ExtrudeGeometry(side, { depth: .27, bevelEnabled: true, bevelThickness: .022, bevelSize: .018, bevelSegments: 2, curveSegments: 5, steps: 1 }); plank.translate(0, 0, -.135); plank.rotateY(-PI / 2); const back = plank.clone(); back.rotateY(PI); const list = [[plank, '#c98f4e'], [back, '#bd8242']]; // вдоль верёвки ось x, дощечки спереди и сзади
  for (const x of [-.075, -.025, .025, .075]) { const ring = new T.TorusGeometry(.115, .021, 7, 18); ring.rotateY(PI / 2); ring.translate(x, .30, 0); list.push([ring, '#8b9096']); } for (const s of [1, -1]) { const arm = new T.CylinderGeometry(.020, .020, .30, 6); arm.rotateZ(PI / 2); arm.translate(s * .06, .42, s * .185); list.push([arm, '#8b9096']); }
  // Издалека: дощечки без фасок, а пружина одним бочонком
  const flat = new T.ExtrudeGeometry(side, { depth: .31, bevelEnabled: false, curveSegments: 2, steps: 1 }); flat.translate(0, 0, -.155); flat.rotateY(-PI / 2); const rear = flat.clone(); rear.rotateY(PI); const coil = new T.CylinderGeometry(.13, .13, .19, 10); coil.rotateZ(PI / 2); coil.translate(0, .30, 0);
  return Dal.stack([[glue(list), 0], [glue([[flat, '#c98f4e'], [rear, '#bd8242'], [coil, '#7c8187']]), .022]]);
}
function cord(scene, lines) {
  const list = lines.flatMap(S => Array.from({ length: S.rope.count - 1 }, (_, i) => [S, S.rope.first + i, S.rope.marks[i], S.rope.marks[i + 1]])), g = new T.CylinderGeometry(.06, .06, 1, 10, 1, true); g.setAttribute('run', new T.InstancedBufferAttribute(Float32Array.from(list.flatMap(([, , a, b]) => [a, b])), 2));
  const m = lamb('#c0a678'); m.onBeforeCompile = s => { s.vertexShader = `attribute vec2 run; varying vec2 vRun;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = vec2(atan(position.z, position.x), mix(run.x, run.y, position.y + .5));'); s.fragmentShader = `varying vec2 vRun;\n${s.fragmentShader}`.replace('#include <color_fragment>', 'float strand = vRun.x * 3. / 6.2832 + vRun.y * 5.5, f = abs(fract(strand) - .5) * 2., far = clamp(fwidth(vRun.y * 5.5) * 1.6, 0., 1.); diffuseColor.rgb *= mix(mix(1.06, .55, smoothstep(.45, 1., f)) * (.94 + .06 * sin(strand * 44.)), .86, far);'); }; // свита из трёх прядей
  const mesh = new T.InstancedMesh(g, m, list.length); mesh.castShadow = mesh.receiveShadow = true; scene.add(Dal.fence(mesh, Dal.orb())); return () => { list.forEach(([S, id], i) => { const a = id * 3, b = a + 3, v = S.v; A.set(v[a], v[a + 1], v[a + 2]); B.set(v[b], v[b + 1], v[b + 2]); C.subVectors(B, A); const l = C.length() || 1e-3; Q.setFromUnitVectors(Y.set(0, 1, 0), C.multiplyScalar(1 / l)); mesh.setMatrixAt(i, M.compose(A.add(B).multiplyScalar(.5), Q, C.set(1, l * 1.03, 1))); }); mesh.instanceMatrix.needsUpdate = true; Dal.hug(mesh, 1); return mesh; };
}

export function makeBigView(scene, live, shade) {
  const { lines } = live.big ?? {}; if (!lines) return () => {}; const group = new T.Group(); scene.add(group);
  const all = lines.flatMap(S => S.things.map(t => { const net = new T.DataTexture(t.c, t.nx + 3, t.ny + 3, T.RGBAFormat, T.FloatType); net.needsUpdate = true; const { mat, depth } = cloth(t, net, shade), { g, parts } = slab(t), mesh = Dal.levels(Dal.fence(new T.Mesh(g, mat), Dal.orb()), parts); mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh); return { S, t, net, mesh, own: S.v.subarray(t.first * 3, t.last * 3) }; }));
  const rope = cord(group, lines), pins = lines.flatMap(S => S.things.flatMap(t => t.pins.map(q => ({ S, t, q })))), clamp_ = pegShape(), peg = Dal.levels(Dal.fence(new T.InstancedMesh(clamp_.g, lamb('#ffffff', { vertexColors: true }), pins.length), Dal.orb()), clamp_.parts); peg.castShadow = peg.receiveShadow = true; group.add(peg);
  // Прищепка держит край и клонится вслед за тканью
  function clip() { pins.forEach(({ S, t, q }, i) => { const v = S.v, a = q.dot * 3, b = a + (t.nx + 1) * 3, n = q.node * 3; X.set(S.rope.ux, 0, S.rope.uz); Y.set(v[a] - v[b], v[a + 1] - v[b + 1], v[a + 2] - v[b + 2]).normalize().multiplyScalar(.5); Y.y += .5; Y.addScaledVector(X, -Y.dot(X)).normalize(); Z.crossVectors(X, Y); M.makeBasis(X, Y, Z).setPosition(v[n], v[n + 1], v[n + 2]); peg.setMatrixAt(i, M); }); peg.instanceMatrix.needsUpdate = true; Dal.hug(peg, 1.4); }
  return (here, dt, first) => { const on = lines[0].place === here; group.visible = on; if (!on && !first) return; for (const { S, t, net, mesh, own } of all) if (S.live || first) { net.needsUpdate = true; Dal.fit(mesh.geometry.boundingSphere, own, t.thick + .3); } rope(); clip(); };
}
