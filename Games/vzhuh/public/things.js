// Вещи на дороге: банки варенья с предметом внутри, лужи киселя, летящие хот-доги, пчёлы, тучи с дождём, магнит с лучом. Всё копиями: один вид вещи один вызов.
import * as THREE from './lib/three.js';
import { PI, clamp, mix, ball, tube, box, donut, vase, hose, hull, put, join, toy } from './drivers.js';
import { blob } from './kart.js';
import { hotdogShape } from './snacks.js';
import { PUDDLE } from './numbers.js';

const INK = '#1b1626', WHITE = '#fffdf6', p = put;
const eyes = (x, y, z, r, tilt = 0) => [-1, 1].flatMap(s => [p(ball(12, 8), { at: [s * x, y, z], size: [r, r * 1.2, r * .6], paint: WHITE }), p(ball(8, 6), { at: [s * x * .9, y, z - r * .45], size: [r * .55, r * .65, r * .3], paint: INK }),
  tilt && p(box(r * 1.9, r * .5, r * .5), { at: [s * x, y + r * 1.05, z - r * .25], turn: [0, 0, s * tilt], paint: INK })]);

/* ---------- фигуры ---------- */
// Банка варенья: светится, сверху салфетка с бантом, внутри звезда. Копии красим в цвет варенья, белое остаётся белым через shade
function jarShape() {
  const star = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2 + PI / 2, r = i % 2 ? .12 : .27; star[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
  const stars = [0, PI].map(turn => p(new THREE.ExtrudeGeometry(star, { depth: .05, bevelEnabled: true, bevelSize: .025, bevelThickness: .03, bevelSegments: 1 }), { turn: [0, turn, 0], at: [0, -.12, turn ? -.44 : .44], paint: '#fffbe0' }));
  const cloth = tube(.46, .2, 24, .37), q = cloth.attributes.position; for (let i = 0; i < q.count; i++) if (q.getY(i) < 0) { const a = Math.atan2(q.getX(i), q.getZ(i)), k = 1.08 + .1 * Math.cos(a * 8); q.setXYZ(i, q.getX(i) * k, q.getY(i) - .04 * Math.cos(a * 8), q.getZ(i) * k); } cloth.computeVertexNormals();
  const jam = [p(vase([[0, -.62], [.4, -.6], [.5, -.48], [.52, -.1], [.5, .22], [.36, .38], [.35, .46]], 24, 16), { paint: (x, y) => new THREE.Color(1, 1, 1).multiplyScalar(mix(.72, 1.12, clamp(y + .6))) }), p(donut(.5, .035, 24, 6), { at: [0, -.42, 0], turn: [PI / 2, 0, 0] })],
    rest = [stars, p(cloth, { at: [0, .56, 0], paint: '#fff8ea' }), p(vase([[.37, 0], [.3, .07], [0, .1]], 20, 5), { at: [0, .66, 0], paint: '#ffffff' }), p(donut(.385, .045, 24, 6), { at: [0, .5, 0], turn: [PI / 2, 0, 0], paint: '#ffd23e' }),
      [-1, 1].map(s => p(donut(.11, .04, 12, 6), { at: [s * .13, .52, .43], turn: [0, 0, s * .4], size: [1.25, .8, 1], paint: '#ffd23e' })), p(ball(8, 6), { at: [0, .51, .45], size: .06, paint: '#ffb01e' })];
  const g = join([jam, rest]), n = g.attributes.position.count, tint = new Float32Array(n), own = jam.reduce((v, j) => v + j.attributes.position.count, 0); tint.fill(1, 0, own); g.setAttribute('tint', new THREE.BufferAttribute(tint, 1)); return g;
}
// Цвет копии действует только на варенье; свечение сильнее в тени
const jarSkin = () => {
  const m = toy({}, null, 2), was = m.onBeforeCompile; m.onBeforeCompile = s => {
    was(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float tint;').replace('#include <color_vertex>', 'vColor=color*mix(vec3(1.),instanceColor,tint);');
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight+=diffuseColor.rgb*.38;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'vzhuh-jar'; return m;
};
// Лужа киселя: малиновая, с дрожащим краем, пузырями и косточками
function kiselShape() {
  const n = 40, rings = [[0, .17], [.35, .18], [.62, .16], [.8, .13], [.93, .07], [1, 0]], pos = [], col = [], idx = [], c = new THREE.Color(), { edge } = PUDDLE;
  rings.forEach(([r, y], j) => { for (let i = 0; i < n; i++) { const a = i / n * PI * 2; pos.push(Math.cos(a) * r * edge(a), y, Math.sin(a) * r * edge(a)); c.set(j < 3 ? '#e8265f' : j < 5 ? '#f5487c' : '#b3123f'); col.push(c.r, c.g, c.b); if (j) { const k = (i + 1) % n, A = (j - 1) * n; idx.push(A + i, A + k, j * n + i, A + k, j * n + k, j * n + i); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return join([g, [[.5, .3, .17], [-.6, .1, .22], [-.1, -.7, .15], [.2, .85, .13], [.85, -.35, .12]].map(([x, z, r]) => p(ball(12, 8), { at: [x, .14, z], size: [r, r * .8, r], paint: '#ff86ab' })),
    [[-.35, .55], [.1, -.2], [.62, -.05], [-.75, -.4]].map(([x, z]) => p(ball(10, 6), { at: [x, .16, z], size: [.13, .08, .13], paint: '#8d0f38' })), [[2.0, .3, .13], [-1.75, .8, .16], [-1.1, -1.45, .11]].map(([x, z, r]) => p(ball(10, 6), { at: [x, .01, z], size: [r, r * .5, r], paint: '#f5487c' }))]);
}
// Кисель в полёте: дрожащий ком с хвостом позади и косточками
function globShape() {
  return join([p(vase([[0, -.62], [.42, -.5], [.6, -.12], [.5, .28], [.26, .72], [0, 1.15]], 20, 14).rotateX(PI / 2), { paint: (x, y) => new THREE.Color('#c9184f').lerp(new THREE.Color('#ff5f8d'), clamp(y + .55)) }), [[.42, .3, .1, .16], [-.46, .2, .2, .13], [.1, -.5, -.05, .14]].map(([x, y, z, r]) => p(ball(10, 7), { at: [x, y, z], size: r, paint: '#ff86ab' })),
    p(ball(10, 7), { at: [-.18, .5, -.12], size: [.13, .08, .13], paint: '#8d0f38' }), p(ball(10, 7), { at: [.3, .1, .44], size: [.08, .13, .13], paint: '#8d0f38' })]);
}
function beeShape() {
  const stripe = (x, y, z) => Math.abs((z + 5.16) % .32) < .15 ? '#33253a' : '#ffc51f', legs = [-1, 1].flatMap(s => [-.12, .08, .26].map(z => p(hose([[s * .15, -.28, z], [s * .22, -.42, z + .03], [s * .16, -.5, z + .08]], .025, 4, 4), { paint: INK })));
  const wings = [-1, 1].map(s => p(ball(14, 8), { at: [s * .5, .42, .06], turn: [0, s * .3, s * .3], size: [.44, .035, .24], paint: '#e9fbff' })), body = [p(ball(24, 22), { at: [0, 0, .1], size: [.4, .38, .52], paint: stripe }), p(ball(16, 12), { at: [0, .06, -.42], size: [.31, .3, .26], paint: '#ffc51f' }), p(new THREE.ConeGeometry(.08, .28, 8), { at: [0, 0, .74], turn: [PI / 2, 0, 0], paint: INK }),
    eyes(.14, .12, -.62, .13, .3), legs, [-1, 1].map(s => [p(hose([[s * .1, .3, -.48], [s * .15, .48, -.56], [s * .24, .55, -.66]], .022, 5, 5), { paint: INK }), p(ball(8, 6), { at: [s * .24, .55, -.66], size: .055, paint: INK })]), p(donut(.07, .02, 8, 5, 2.4), { at: [0, -.05, -.665], turn: [0, 0, -PI / 2 - 1.2], paint: INK })];
  const g = join([wings, body]), flap = new Float32Array(g.attributes.position.count), n = wings[0].attributes.position.count; flap.fill(-1, 0, n); flap.fill(1, n, n * 2); g.setAttribute('flap', new THREE.BufferAttribute(flap, 1)); return g;
}
// Туча смотрит назад, на того, кого поливает: его камера там
function cloudShape() {
  const dark = '#5d6390', lite = '#8089bb', lumps = [[0, 0, 0, .74], [-.72, -.08, .05, .52], [.74, -.06, 0, .55], [-.32, .36, -.08, .52], [.36, .4, 0, .56], [-1.15, -.18, 0, .3], [1.18, -.16, 0, .33], [0, -.05, -.48, .5]];
  return join([lumps.map(([x, y, z, r]) => p(ball(18, 12), { at: [x, y, z], size: [r, r * .86, r * .9], paint: (a, b) => new THREE.Color(dark).lerp(new THREE.Color(lite), clamp(b * 1.1 + .35)) })), eyes(.25, .08, -.62, .16, -.38).filter(Boolean).map(g => g.rotateY(PI)),
    p(donut(.15, .035, 12, 6, 2.2), { at: [0, -.36, .63], turn: [0, 0, PI / 2 - 1.1], paint: INK })]);
}
function magnetShape() {
  const arc = donut(.3, .11, 20, 10, PI); return join([p(arc, { paint: '#f0363c' }), [-1, 1].map(s => [p(tube(.11, .26, 12), { at: [s * .3, -.13, 0], paint: '#f0363c' }), p(tube(.112, .16, 12), { at: [s * .3, -.32, 0], paint: '#eef2fb' })])]).rotateX(-PI / 2);
}
// Струи: у каждой свой сдвиг, падают по кругу. Высоту копии задаёт размер
function rainShape(n = 46) {
  const pos = [], uv = [], idx = [], off = []; for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt((i + .5) / n) * 1.25, x = Math.cos(a) * r, z = Math.sin(a) * r * .8; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x, 0, z); uv.push(u, v); off.push(Math.abs(Math.sin(i * 127.1) * 4375.8) % 1); } const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('off', new THREE.Float32BufferAttribute(off, 1)); g.setIndex(idx); return g;
}
const JAM = ['#ff3d6e', '#ff9a1f', '#8f5bff', '#39c46a'].map(c => new THREE.Color(c)), GLOW = ['#ff7f9f', '#ffc04d', '#b994ff', '#7dee9a'].map(c => new THREE.Color(c));
const M = new THREE.Matrix4(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const POP = .1, MAX = { thing: 40, wet: 8 }, back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2; // вылетает с перехлёстом

// На какой высоте рисовать Пчелу. Брошенная в полёте сперва взмывает над крылом, иначе её закрывает своя же машина, потом снижается к цели. Правила ведут её по прямой. За 11 м до цели разницы уже нет: у той сзади камера, и пчела проходит под ней
export function beeUp(o, race) {
  if (!o.wing || o.age > .95) return o.up || 0; const to = race.karts[o.target], far = to ? clamp((to.s - o.s - 11) / 12) : 1, t = clamp((o.age - .25) / .7);
  return o.up + (o.from + 1.3 + 4.5 * Math.sin(clamp(o.age / .3) * Math.PI / 2) - o.up) * (1 - t * t * (3 - 2 * t)) * far;
}

export class Things {
  constructor(scene, track, { calm = false } = {}) {
    this.track = track; this.calm = calm; this.group = new THREE.Group(); scene.add(this.group); this.now = { value: 0 }; const now = this.now, n = track.boxes.length, skin = toy();
    const wings = toy(), was = wings.onBeforeCompile; wings.onBeforeCompile = s => { was(s); s.uniforms.now = now; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float flap; uniform float now;').replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.y+=abs(flap)*(abs(position.x)-.1)*sin(now*70.)*.75;'); }; wings.customProgramCacheKey = () => 'vzhuh-bee';
    const jelly = toy({}, null, 3), old = jelly.onBeforeCompile; jelly.onBeforeCompile = s => { old(s); s.uniforms.now = now; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float now;').replace('#include <begin_vertex>', 'vec3 transformed=position*vec3(1.,1.+.25*sin(now*4.+position.x*3.+position.z*2.),1.);'); }; jelly.customProgramCacheKey = () => 'vzhuh-jelly';
    const make = (g, m, count, order = 0) => { const mesh = new THREE.InstancedMesh(g, m, count); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.count = 0; mesh.visible = false; this.group.add(mesh); return mesh; };
    this.jars = make(jarShape(), jarSkin(), n); this.kisel = make(kiselShape(), jelly, MAX.thing); this.globs = make(globShape(), jelly, MAX.wet); this.landed = new Map(); this.lies = new Set(); this.pops = []; this.hotdogs = make(hotdogShape(), toy({ side: THREE.DoubleSide, emissive: '#3a1c08' }), MAX.thing); this.bees = make(beeShape(), wings, MAX.thing); this.clouds = make(cloudShape(), skin, 16); this.magnets = make(magnetShape(), skin, MAX.wet);
    const flat = new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2); this.shadows = make(flat, new THREE.MeshBasicMaterial({ map: blob(), color: '#14122a', transparent: true, opacity: .42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), n + MAX.thing * 2, 1);
    // Сияние вокруг банки: плоскость лицом к камере, лучи медленно крутятся
    this.halos = make(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { now }, vertexShader: `varying vec2 v; varying vec3 tone;
      void main(){v=uv*2.-1.; tone=instanceColor; vec4 q=viewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); q.xy+=position.xy*s; q.z-=.55; tone*=smoothstep(130.,50.,-q.z)*smoothstep(1.5,4.5,-q.z); gl_Position=projectionMatrix*q;}`,
      fragmentShader: `varying vec2 v; varying vec3 tone; uniform float now; void main(){float r=length(v),a=atan(v.y,v.x); float ray=.5+.5*sin(a*8.+now*.9),k=pow(max(0.,1.-r),1.6)*(.42+.4*ray*smoothstep(.2,.6,r)); gl_FragColor=vec4(tone*k,1.);}` }), n, 3);
    this.halos.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.rain = make(rainShape(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { now }, vertexShader: `attribute float off; uniform float now; varying float k;
      void main(){float high=length(instanceMatrix[1].xyz),f=fract(off-now*2.1); vec4 b=instanceMatrix*vec4(position.x,f,position.z,1.); vec4 q=viewMatrix*b; q.x+=uv.x*.028; q.y+=uv.y*.42; k=uv.y*min(1.,(1.-f)*6.); gl_Position=projectionMatrix*q;}`,
      fragmentShader: 'varying float k; void main(){gl_FragColor=vec4(.62,.83,1.,.2+.6*k);}' }), MAX.wet, 5);
    // Луч магнита: лента от карта к карту, по ней к хозяину бегут красные и синие дуги
    const ray = new THREE.InstancedBufferGeometry(), strip = new THREE.PlaneGeometry(1, 1, 16, 1); ray.index = strip.index; ray.setAttribute('position', strip.attributes.position); ray.setAttribute('uv', strip.attributes.uv);
    this.from = new THREE.InstancedBufferAttribute(new Float32Array(MAX.wet * 4), 4); this.to = new THREE.InstancedBufferAttribute(new Float32Array(MAX.wet * 4), 4); ray.setAttribute('a', this.from); ray.setAttribute('b', this.to); ray.instanceCount = 0;
    this.rays = new THREE.Mesh(ray, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { now }, vertexShader: `attribute vec4 a,b; uniform float now; varying vec2 v; varying float len;
      void main(){float t=uv.x; vec3 d=b.xyz-a.xyz,at=mix(a.xyz,b.xyz,t); len=length(d); at.y+=sin(t*3.14159)*min(1.2,len*.05); vec3 side=normalize(cross(d,cameraPosition-at)); at+=side*(uv.y-.5)*mix(.7,2.1,t); v=vec2(t,uv.y*2.-1.); gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}`,
      fragmentShader: `uniform float now; varying vec2 v; varying float len; void main(){float x=v.x*len/1.5+v.y*v.y*.9+now*3.2,f=fract(x),band=smoothstep(.0,.12,f)*smoothstep(.62,.5,f),e=smoothstep(1.,.7,abs(v.y)); vec3 c=mod(floor(x),2.)<1.?vec3(1.,.27,.3):vec3(.3,.56,1.);
        float a=band*e*.85+(1.-abs(v.y))*.16; gl_FragColor=vec4(mix(c,vec3(1.),.22*band),a*smoothstep(0.,.04,v.x)*smoothstep(1.,.94,v.x));}` }));
    this.rays.frustumCulled = false; this.rays.renderOrder = 5; this.group.add(this.rays);
    // Дождь и луч магнита не рисуются поверх своего карта: его точки помечены в трафарете
    this.veiled = [this.rain.material, this.rays.material]; for (const m of this.veiled) Object.assign(m, { stencilWrite: true, stencilRef: 255, stencilFunc: THREE.NotEqualStencilFunc });
    // Лужи лежат низко: пусть не спорят с дорогой
    for (const m of [jelly]) { m.polygonOffset = true; m.polygonOffsetFactor = -2; }
    this.shown = new Float32Array(n).fill(1); this.shade = 0; this.p = {}; this.q = {}; this.wet = new Float32Array(16);
    track.boxes.forEach((_, i) => { this.jars.setColorAt(i, JAM[i % 4]); this.halos.setColorAt(i, GLOW[i % 4]); });
    this.all = [this.jars, this.kisel, this.globs, this.hotdogs, this.bees, this.clouds, this.magnets, this.shadows, this.halos, this.rain];
  }
  own(i) { for (const m of this.veiled) m.stencilRef = i < 0 ? 255 : i + 1; }
  // Тень на полотне: только если под вещью есть дорога
  #dark(at, size) { if (at.solid && this.shadows.count < this.shadows.instanceMatrix.count) this.#set(this.shadows, this.shadows.count++, at, .03 + at.ramp, Math.atan(at.slope), 0, 0, size, 1, size); }
  // Место вещи: точка полотна и его наклон. ramp: насколько здесь поднят трамплин, up: высота вещи над полотном
  #at(s, d, up, out, lane = 0) { const t = this.track; t.place(s, d, 0, out, lane); out.ramp = t.ramp(s, lane); out.up = Math.max(up, 0); out.solid = lane || !(t.deep?.(s) > .3); return out; }
  // Поставить копию на высоте up по нормали полотна. Повороты в осях дороги: x вперёд, y вокруг нормали, z вбок
  #set(mesh, i, at, up, rx, ry, rz, sx, sy = sx, sz = sx) {
    const r = at.roll || 0, k = Math.sin(r) * up; P.set(at.x - Math.cos(at.a) * k, at.y + Math.cos(r) * up, at.z - Math.sin(at.a) * k); QA.setFromAxisAngle(Y, -at.a); if (r) QA.multiply(QB.setFromAxisAngle(Z, r));
    if (rx || ry || rz) QA.multiply(QB.setFromEuler(E.set(rx, ry, rz, 'YXZ'))); mesh.setMatrixAt(i, M.compose(P, QA, S.set(sx, sy, sz))); mesh.instanceMatrix.needsUpdate = true;
  }

  update(race, dt, time) {
    this.now.value = time; const { p, q } = this; for (const m of this.all) m.count = 0;
    race.boxes.forEach((b, i) => {
      const k = this.shown[i] = clamp(this.shown[i] + (b.ready ? dt / .45 : -dt / .08)), at = this.#at(b.s, b.d, 0, p, b.lane || 0), s = k <= 0 ? .001 : b.ready ? Math.max(.05, back(k)) : k, bob = this.calm ? 0 : Math.sin(time * 2.4 + i * 1.3) * .1;
      this.#set(this.jars, i, at, at.ramp + .98 + bob, .1 * Math.sin(time * 1.7 + i), time * 1.5 + i, .1, s); this.#set(this.halos, i, at, at.ramp + .98 + bob, 0, 0, 0, s * 2.4, s, s); if (k > 0) this.#dark(at, 1.5 * k);
    });
    this.jars.count = this.halos.count = race.boxes.length;
    if (!race.things.length) this.landed.clear();
    // Лужи больше нет: хлопает за десятую долю секунды, и дорога чистая
    for (const o of this.lies) if (!race.things.includes(o)) { this.lies.delete(o); this.pops.push({ o, from: time }); }
    if (this.pops.length) this.pops = this.pops.filter(({ o, from }) => {
      const k = (time - from) / POP; if (k >= 1 || this.kisel.count >= MAX.thing) return false; const at = this.#at(o.s, o.d, 0, p, o.lane || 0), wide = 1 + .3 * k; this.#set(this.kisel, this.kisel.count++, at, at.ramp + .01, Math.atan(at.slope), PUDDLE.turn(o.id), 0, wide, 1 - .9 * k, wide); return true;
    });
    for (const o of race.things) {
      const at = this.#at(o.s, o.d, o.up || 0, p, o.lane || 0), grow = clamp((o.age ?? 1) / .25), k = .2 + .8 * back(grow);
      if (o.kind === 'kisel') { // брошенный вперёд летит комом, а упав, растекается с перехлёстом
        const up = at.up - at.ramp, was = this.landed.get(o.id);
        if (up > .2) { this.landed.set(o.id, { time, up }); if (this.globs.count < MAX.wet) { const tip = was && dt ? clamp((up - was.up) * .9 / dt / 14, -.8, .8) : 0, q = this.calm ? 0 : Math.sin(time * 22) * .09; this.#set(this.globs, this.globs.count++, at, at.up + .5, tip, 0, 0, 1 + q, 1 - q, 1.05); this.#dark(at, 1.7 / (1 + up * .2)); } }
        else if (this.kisel.count < MAX.thing) { this.lies.add(o); const n = was ? .15 + .85 * back(clamp((time - was.time) / .3)) : k; this.#set(this.kisel, this.kisel.count++, at, at.ramp + .01, Math.atan(at.slope), PUDDLE.turn(o.id), 0, n, .4 + .6 * n, n); }
      }
      // Хот-дог вертится плашмя, как бумеранг, и покачивается: видно и булку, и гору морковки
      if (o.kind === 'tomato' && this.hotdogs.count < MAX.thing) { const t = o.age ?? time; this.#set(this.hotdogs, this.hotdogs.count++, at, Math.max(at.up, at.ramp) + .8, .3, t * (this.calm ? 3 : 7) * (o.id % 2 ? 1 : -1), 0, k * 1.3); this.#dark(at, 2.4); }
      if (o.kind === 'bee' && this.bees.count < MAX.thing) { const y = Math.max(beeUp(o, race), at.ramp + 1.05) + Math.sin(time * 9 + o.id) * .12; this.#set(this.bees, this.bees.count++, at, y, -.12, 0, Math.sin(time * 6 + o.id) * .18, k * 1.1); this.#dark(at, 1.1); }
      if (o.kind === 'cloud' && !(race.karts[o.target]?.wet > 0) && this.clouds.count < 16) { this.#set(this.clouds, this.clouds.count++, at, Math.max(at.up, at.ramp + 3.1), -.15, 0, Math.sin(time * 5) * .06, k); this.#dark(at, 2); }
    }
    let beams = 0;
    race.karts.forEach((c, i) => {
      // Туча висит над тем, кого мочит, а потом тает
      const w = this.wet[i] = clamp(this.wet[i] + (c.wet > 0 ? dt * 5 : -dt * 3)); if (w > 0 && this.clouds.count < 16 && this.rain.count < MAX.wet) {
        const at = this.#at(c.s, c.d, c.up || 0, p, c.lane || 0), y = at.up + (c.fly ? 4 : 3.3) + Math.sin(time * 3 + i) * .07; this.#set(this.clouds, this.clouds.count++, at, y, .1, 0, Math.sin(time * 4) * .05, w * (c.shake?.why === 'rain' ? 1 - .5 * c.shake.done / c.shake.need.length : 1)); // стучат по ней: тает с каждым ударом
        if (c.wet > 0) this.#set(this.rain, this.rain.count++, at, at.up, 0, 0, 0, 1, 2.9, 1);
      }
      const prey = race.karts[c.magnetTo]; if (!(c.magnet > 0) || !prey || beams >= MAX.wet) return;
      const t = this.track, a = t.place(c.s, c.d, (c.up || 0) + .75, p, c.lane || 0), b = t.place(prey.s, prey.d, (prey.up || 0) + .7, q, prey.lane || 0), yaw = Math.atan2(b.x - a.x, -(b.z - a.z)), x = a.x + Math.sin(yaw) * 1.5, z = a.z - Math.cos(yaw) * 1.5, far = Math.hypot(b.x - x, b.z - z), pull = this.calm ? 1.25 : 1.25 + Math.sin(time * 14) * .08;
      this.magnets.setMatrixAt(this.magnets.count++, M.compose(P.set(x, a.y, z), QA.setFromEuler(E.set(.15, -yaw, a.roll || 0, 'YXZ')), S.setScalar(pull))); this.magnets.instanceMatrix.needsUpdate = true; if (far < 1.5) return;
      this.from.setXYZW(beams, x + Math.sin(yaw) * .4, a.y, z - Math.cos(yaw) * .4, 0); this.to.setXYZW(beams++, b.x - Math.sin(yaw) * .8, b.y, b.z + Math.cos(yaw) * .8, 0);
    });
    this.rays.geometry.instanceCount = beams; this.rays.visible = beams > 0; if (beams) this.from.needsUpdate = this.to.needsUpdate = true;
    for (const m of this.all) m.visible = m.count > 0;
  }
  dispose() { this.group.removeFromParent(); for (const m of [...this.all, this.rays]) { m.geometry.dispose(); m.material.dispose(); m.dispose?.(); } }
}
