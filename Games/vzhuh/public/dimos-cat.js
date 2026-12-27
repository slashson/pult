// Кот на второй кровати: лежит сбоку от дороги, мордой к машинкам. Глаза светятся в темноте и следят за тем, кто ближе, лапа метёт поперёк дороги (это бегун 'paw').
// Каждый заезд кот другой. Всё в метрах квартиры, кот собран носом к +z, начало под грудью.
import { T, PI, TAU, C, blend, mix, smooth, clamp, cyl } from './world-kit.js';
import { M, X0, Y0, FLOOR, BED, CLOTH, GLOSS, MATT, METAL, toy, mesh as sew } from './dimos-kit.js';

const COATS = [
  { low: '#a8541a', high: '#f0a04c', line: '#9a4512', pale: '#fff1dc', eye: '#9dff4a', nose: '#f09a8a' }, // рыжий
  { low: '#131217', high: '#34323c', line: '#0c0b10', pale: '#f6f3ee', eye: '#ffd52e', nose: '#4a3a42' }, // чёрный в белой манишке
  { low: '#5a606c', high: '#a4aab6', line: '#363a44', pale: '#eceef2', eye: '#6dffd0', nose: '#d89a9a' }, // серый в полоску
  { low: '#cfc6bb', high: '#fffaf2', line: '#d9853a', pale: '#ffffff', eye: '#55c8ff', nose: '#f5a8a8' }, // белый с рыжими пятнами
  { low: '#8a7460', high: '#e6d5bd', line: '#3c2c26', pale: '#f4e9da', eye: '#4fa8ff', nose: '#4a342e' }, // сиамский
];
export const LAIR = [7.24, 10.72, -PI / 2]; // где лежит и куда грудью
const SIZE = 1.14, SHOULDER = [-.075, .14, .03], NECK = [.02, .232, .075];
const wave = (x, y, z) => Math.sin(x * 1.7 + y * .9) * .5 + Math.sin(z * 2.3 - x * .6) * .5;
const HOME = [-X0 * M, FLOOR, -Y0 * M], rgb = c => { const q = C(c).getRGB({}, T.SRGBColorSpace); return new T.Vector3(q.r, q.g, q.b); };
const V = (...v) => new T.Vector3(...v), UP = V(0, 1, 0), dir = V();
// Поставить палку между двумя точками: она собрана вдоль y длиной в метр макета
const aim = (o, a, b) => { dir.copy(b).sub(a); const l = dir.length(); o.position.copy(a); o.quaternion.setFromUnitVectors(UP, dir.divideScalar(l || 1)); o.scale.set(1, l, 1); };

const EYES = `varying vec2 v;uniform vec2 look;uniform vec3 tone,fur;uniform float slit,lid,power;void main(){vec2 p=v*2.-1.;float r=length(p);if(r>1.)discard;vec2 q=p-look*.42;
  vec3 c=mix(tone*1.25,tone*vec3(.30,.42,.25),smoothstep(.25,1.,r));c+=tone*.35*(.5+.5*sin(atan(q.y,q.x)*26.))*smoothstep(.95,.3,r);
  c*=smoothstep(.86,1.12,length(q/vec2(mix(.15,.66,slit),mix(.86,.72,slit))));c+=vec3(1.)*smoothstep(.2,.12,length(p-vec2(-.34,.4)))+vec3(.5)*smoothstep(.12,.06,length(p-vec2(.3,-.34)));c*=smoothstep(1.,.9,r)*power;
  float shut=max(smoothstep(-.05,.05,p.y+.25*p.x*p.x-(1.05-1.75*lid)),smoothstep(-.05,.05,-p.y-(1.05-.62*lid)));gl_FragColor=vec4(mix(c,fur*.5,shut),1.);}`;

export function cat(w, { solid, near, only }) {
  const mesh = (...v) => only(sew(...v)), k = COATS[Math.random() * COATS.length | 0], { calm } = w, L = C(k.low), H = C(k.high), D = C(k.line), P = C(k.pale), c = new T.Color();
  // Шерсть: снизу темнее, поперёк тела полосы, на груди и лапах светлее
  const fur = (r, { stripe = 0, axis = 2, pale = null, n = 3.1 } = {}) => (x, y, z) => { c.copy(L).lerp(H, smooth(y / r / M, -.9, .75)); const t = [x, y, z][axis] / M * TAU * n + wave(x, y, z) * .55; if (stripe) c.lerp(D, stripe * smooth(Math.sin(t), .25, .75) * smooth(y / r / M, -.5, .1)); if (pale) c.lerp(P, pale(x / M, y / M, z / M)); return c; };
  const tuft = (o, x, y, z, turn, long, r, tone) => o.put(cyl(r * M, .001, long * M, 5), tone, x, y, z, turn);
  const body = toy(o => { o.of(CLOTH);
    o.ball(0, .16, -.3, .17, fur(.17, { stripe: .8, n: 5 }), [.92, .92, 1.95], 26).ball(0, .15, -.03, .125, fur(.125, { pale: (x, y, z) => smooth(z, -.02, .07) * smooth(y, .1, -.02) }), [1, 1.05, 1], 20);
    for (const s of [-1, 1]) o.ball(s * .115, .115, -.5, .115, fur(.115, { stripe: .6, n: 6 }), [.72, .98, 1.3], 18).ball(s * .165, .03, -.375, .034, fur(.034, { pale: () => .7 }), [1, .85, 2.1], 12);
    // вторая лапа вытянута вперёд и лежит
    o.ball(-.07, .045, .1, .042, fur(.042, { stripe: .5, n: 9 }), [1, .95, 2.9], 14).ball(-.07, .036, .215, .042, P, [1.1, .85, 1.15], 14); for (let i = 0; i < 4; i++) o.ball(-.07 + (i - 1.5) * .021, .024, .25, .0165, P, [1, .95, 1.2], 9);
    for (let i = 0; i < 30; i++) { const a = (i % 10 / 9 - .5) * 2.3 + (i / 10 | 0) % 2 * .13, j = i / 10 | 0; tuft(o, Math.sin(a) * (.092 + j * .006), .15 - j * .026, .03 + Math.cos(a) * .062, [2.62 + i % 2 * .12, a, 0], .05 + i % 3 * .006, .026, [blend(k.pale, k.high, .12 + j * .08), blend(k.pale, k.high, .28 + j * .08)]); } // манишка: короткая шерсть чешуйками, тише по цвету
    for (let i = 0; i < 26; i++) { const a = -PI / 2 + (i % 13 / 12 - .5) * 2.4, z = -.12 - (i / 26) * .52, r = .152; tuft(o, Math.cos(a + PI) * r * .92, .16 + Math.sin(a + PI) * r * .9, z, [0, 0, 0].map((_, j) => [-1.0, 0, -(a + PI / 2)][j]), .06, .02, [L, i % 5 < 2 ? D : H]); }
  });
  const skull = toy(o => { o.of(CLOTH).ball(0, 0, 0, .118, fur(.118, { stripe: .75, axis: 0, n: 13, pale: (x, y, z) => smooth(z, .05, .09) * smooth(y, .0, -.05) }), [1.18, .98, 1.02], 26);
    for (const s of [-1, 1]) { o.ball(s * .034, -.045, .098, .04, P, [1.08, .82, .9], 14).ball(s * .088, -.03, .045, .05, fur(.05, { pale: () => .25 }), [.95, .95, 1], 12); // щёки
      o.put(cyl(.05 * M, .004 * M, .098 * M, 4), [L, D], s * .078, .066, -.005, [.12, PI / 4 - s * .3, -s * .52], [1.1, 1, .62]).put(cyl(.033 * M, .003 * M, .072 * M, 4), ['#e8a0a0', '#8a4a50'], s * .08, .073, .014, [.2, PI / 4 - s * .3, -s * .52], [1, 1, .4]);
      for (let i = 0; i < 3; i++) tuft(o, s * .112, -.045 + i * .028, .02 - i * .012, [0, 0, -s * (1.75 - i * .28)], .055, .022, [L, H]);
      o.of(MATT); for (let i = 0; i < 3; i++) o.rod([s * .05, -.04 + i * .008, .125], [s * .215, -.075 + i * .042, .1 - i * .012], .0013, '#ffffff', 3); o.of(CLOTH); }
    o.of(GLOSS).ball(0, -.018, .131, .0145, k.nose, [1.25, .8, .8], 10).of(MATT).wire([[-.032, -.062, .122], [-.014, -.069, .133], [0, -.052, .136], [.014, -.069, .133], [.032, -.062, .122]], .0024, '#3a2226', 14, 4); });
  const paw = toy(o => { o.of(CLOTH).ball(0, .05, 0, .062, fur(.062, { pale: () => .85 }), [1.05, .82, 1.2], 18); for (let i = 0; i < 4; i++) o.ball((i - 1.5) * .032, .034, .062 - Math.abs(i - 1.5) * .008, .0245, P, [1, .95, 1.25], 11); o.ball(0, .004, .0, .03, '#e88a96', [1.1, .4, .9], 10); for (let i = 0; i < 4; i++) o.ball((i - 1.5) * .032, .012, .072, .011, '#e88a96', [1, .5, 1], 7).of(METAL).put(cyl(.0045 * M, .0006 * M, .026 * M, 5), '#fffaf0', (i - 1.5) * .032, .026, .086, [PI / 2 + .35, 0, 0]).of(CLOTH); });
  const limb = (r0, r1, pale) => { const g = new T.CylinderGeometry(r1 * M, r0 * M, 1, 18, 12, true).translate(0, .5, 0), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const f = 1 + .1 * Math.sin(q.getY(i) * PI) + .035 * Math.sin(Math.atan2(q.getZ(i), q.getX(i)) * 7 + q.getY(i) * 40); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } g.computeVertexNormals(); return toy(o => o.of(CLOTH).put(g, (x, y, z) => { c.copy(L).lerp(H, .5 + .5 * Math.sin(Math.atan2(z, x))); c.lerp(D, .7 * smooth(Math.sin(y * TAU * 3.2 + wave(x, 0, z) * .4), .3, .8) * smooth(y, .3, .5)); return c.lerp(P, pale * smooth(y + .06 * Math.sin(Math.atan2(z, x) * 5), .5, .22)); })); };
  const base = new T.Group(), group = new T.Group(); base.position.set(...HOME); base.add(group); group.position.set(LAIR[0] * M, (BED - .012) * M, LAIR[1] * M); group.rotation.y = LAIR[2]; group.scale.setScalar(SIZE); const trunk = mesh(body, solid), head = new T.Group(), face = mesh(skull, solid); head.position.set(...NECK.map(v => v * M)); head.add(face); group.add(trunk, head);
  // глаза: два круга, зрачок ходит за машинкой
  const u = { look: { value: new T.Vector2() }, tone: { value: rgb(k.eye) }, fur: { value: rgb(k.low) }, slit: { value: .5 }, lid: { value: 0 }, power: { value: 1 } };
  const eyeG = new T.CircleGeometry(.043 * M, 26), eyeM = new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: EYES });
  for (const s of [-1, 1]) { const e = new T.Mesh(eyeG, eyeM); e.name = 'light'; e.position.set(s * .056 * M, .02 * M, .1165 * M); e.rotation.set(-.1, s * .36, 0, 'YXZ'); const back = new T.Mesh(eyeG, new T.MeshBasicMaterial({ color: '#0a0708' })); back.name = 'light'; back.scale.setScalar(1.12); back.position.copy(e.position).multiplyScalar(.985); back.rotation.copy(e.rotation); head.add(back, e); }
  // хвост: дуга вдоль левого бока, кончик подёргивается
  const tail = [], tailR = i => mix(.052, .03, i / 9) * (i > 8 ? .8 : 1); for (let i = 0; i < 10; i++) { const q = mesh(toy(o => o.of(CLOTH).ball(0, 0, 0, tailR(i), fur(tailR(i), { stripe: i % 2 ? .9 : 0, n: 0, pale: () => i === 9 ? .8 : 0 }), [1.12, 1, 1.12], 12)), solid); tail.push(q); group.add(q); }
  w.own(base);
  // за кем смотрим и куда бьём
  const inv = new T.Matrix4(), spot = {}, eye = { yaw: .9, pitch: -.1, lid: 0, near: 99, wide: .5, nod: 9 }; let before = 0;
  const tick = (time, on) => {
    const dt = clamp(time - before, 0, .1); before = time; const show = w.show ?? { party: 0, night: 0 }; let want = [.95 + .25 * Math.sin(time * .7), -.12], best = 1.15; // по умолчанию глядит, откуда едут
    if (!inv.elements[12]) { base.updateMatrix(); group.updateMatrix(); inv.multiplyMatrices(base.matrix, group.matrix).invert(); }
    const at = w.air.u.karts_?.value; if (at) for (const q of at) { if (q.y < -900) continue; dir.set(q.x, q.y, q.z).applyMatrix4(inv); const d = dir.length() / M * SIZE; if (d < best && dir.y < .35 * M) { best = d; want = [clamp(Math.atan2(dir.x, dir.z + .1 * M), -1.15, 1.25), clamp(Math.atan2(dir.y - NECK[1] * M, Math.hypot(dir.x, dir.z)), -.5, .2)]; } }
    const s = 1 - Math.exp(-dt * (best < 1.1 ? 11 : 3)); eye.yaw += (want[0] - eye.yaw) * s; eye.pitch += (want[1] - eye.pitch) * s; eye.wide += ((best < 1.1 ? 1 : .35) - eye.wide) * Math.min(1, dt * 7); eye.near = best;
    const blink = calm ? 0 : Math.max(0, 1 - Math.abs(time % 3.4 - .11) * 9), bob = calm ? 0 : show.party * .012 * Math.sin(time * 166 / 60 * PI);
    head.rotation.set(-eye.pitch * .6, eye.yaw * .9, calm ? 0 : .06 * Math.sin(time * .9), 'YXZ'); head.position.y = (NECK[1] + bob) * M; trunk.scale.y = calm ? 1 : 1 + .012 * Math.sin(time * 1.6);
    u.look.value.set(clamp(eye.yaw * .28 / .4, -1, 1), clamp(eye.pitch * 1.3, -1, 1)); u.slit.value = eye.wide; u.lid.value = Math.max(blink, .12 * (1 - eye.wide)); u.power.value = 1.25 + .45 * show.night + .15 * show.party;
    tail.forEach((q, i) => { const t = i / 9, a = 1.0 + t * 1.75, flick = calm ? 0 : Math.max(0, Math.sin(time * 1.9)) * Math.sin(time * 7) * smooth(t, .55, 1), r = .3; q.position.set((.06 + Math.sin(a) * r * .75) * M, (tailR(i) + flick * .055 + .0) * M, (-.6 + (Math.cos(1) - Math.cos(a)) * r * .92) * M); });
  };
  w.tick(tick);
  // Лапа: бегун стоит на дороге, плечо у кота. Локоть высоко, под ним можно проехать
  const arm = m => {
    const g = new T.Group(), hand = mesh(paw, near), fore = mesh(limb(.048, .062, .9), near), upper = mesh(limb(.066, .088, 0), near), knee = mesh(toy(o => o.of(CLOTH).ball(0, 0, 0, .069, fur(.069), 1, 16)), near), S = V(), E = V(), W = V(); g.add(hand, fore, upper, knee);
    const p = w.track.place(m.s, 0, 0, {}), a = p.a, sh = V(...SHOULDER.map(v => v * M * SIZE)).applyAxisAngle(UP, LAIR[2]).add(group.position), dx = sh.x - (p.x - HOME[0]), dz = sh.z - (p.z - HOME[2]), side = dx * Math.cos(a) + dz * Math.sin(a), along = dx * Math.sin(a) - dz * Math.cos(a);
    return { group: g, pose(d, way, time) { const lift = calm ? 0 : .42 * Math.abs(way), far = clamp((side - d) / (.7 * M)); W.set(0, .05 * M + lift, 0); S.set(side - d, sh.y - p.y + HOME[1], -along); E.set(mix(.4, 2.6, far), mix(6.0, 5.2, far), -along * .25); hand.position.set(0, lift, 0); hand.rotation.set(calm ? 0 : -.22 * Math.abs(way), -PI / 2 + way * .2, 0); W.y += .4; aim(fore, W, E); knee.position.copy(E); aim(upper, E, S); } };
  };
  return { arm, eye };
}
