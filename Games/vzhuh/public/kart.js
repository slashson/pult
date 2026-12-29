// Карт с гонщиком. Вызовы: кузов вместе с гонщиком, колёса, живая деталь гонщика, номер, тень, у бойцов надписи, а ещё крышка, веник или крыло. Больше восьми не бывает, только на секунду от редбула прибавляются банка и крылышки, от хот-дога морковка на голове.
// Сверх того в окне хозяина: пятно под картом и маска (слой MASK), по которой stage.js рисует обводку.
import * as THREE from './lib/three.js';
import { PI, SEAT, WHEEL_TILT, FULL, clamp, mix, ball, tube, box, donut, lathe, hose, hull, put, join, toy, HUE, driver, place } from './drivers.js';
import { letters, sew } from './heroes-kit.js';
import { carModel, rudder } from './cars.js';
import * as NUM from './numbers.js';
import { TUBE } from './track.js';
import { canShape, featherShape, mopShape } from './snacks.js';
import { coarse, sunk, studio } from './polish.js';

const { HIT, KART, DRIVERS, CARS, ITEMS } = NUM, TRICK_TIME = NUM.TRICK?.time ?? .45;

export const SLIP = NUM.KART.slip;                             // на сколько кузов развёрнут в заносе, радианы
export const EXHAUST = { side: .33, up: .5, back: 1.16 };      // откуда бьёт огонь
export const WHEELS = [[-.6, -.6, .27], [.6, -.6, .27], [-.63, .62, .33], [.63, .62, .33]]; // вправо, назад, радиус
const wheelsOf = car => car?.axles ?? WHEELS.map(([x, z, r], i) => [x, z, car?.radius?.[i >> 1] ?? r]);
export const MASK = 1;                                         // слой, в котором лежит силуэт карта
export const slip = (now, kart, dt) => now + ((kart.drift || 0) * SLIP - now) * (1 - Math.exp(-dt * 10)); // кузов встаёт боком не сразу; то же считает fx.js

const CREAM = '#fff3d9', DARK = '#2a2c3d', STEEL = '#aeb7cc', still = { look: 0 };
const p = (g, o) => put(g, { ...still, ...o });
// kit: отделка бойца. trim: светлые полосы, pipe: трубы, ring: ободок кабины, stripe: полоса на боку, parts: свои детали
function chassis(kit) {
  const trim = kit?.trim ?? CREAM, pipe = kit?.pipe ?? STEEL;
  return [p(hull([[.34, .36, -.82], [.28, .46, -.8], [.46, .34, .1], [.44, .5, .5], [.4, .34, .8]], .17), { paint: { coat: 1 } }),
    p(ball(18, 12), { at: [0, .43, -.8], size: [.42, .27, .36], paint: { coat: 1.1 } }), p(ball(8, 14), { at: [0, .437, -.805], size: [.13, .274, .37], paint: trim }),
    [-1, 1].flatMap(s => [p(ball(16, 9), { at: [s * .57, .4, .02], size: [.23, .24, .44], paint: { coat: .92 } }), kit?.stripe === false ? [] : p(ball(16, 4), { at: [s * .585, .4, .02], size: [.23, .07, .45], paint: trim }),
      // фары, трубы, стойки крыла, щитки над задними колёсами
      p(ball(12, 6), { at: [s * .27, .52, -1.06], size: [.12, .12, .08], paint: DARK }), p(ball(10, 6), { at: [s * .27, .525, -1.1], size: [.09, .09, .07], paint: '#fff2a8' }),
      p(hose([[s * .2, .42, .74], [s * .3, .4, .94], [s * EXHAUST.side, EXHAUST.up, EXHAUST.back]], .085, 8, 10), { paint: pipe }),
      p(donut(.085, .03, 14, 6), { at: [s * EXHAUST.side, EXHAUST.up, EXHAUST.back], turn: [-.75, s * .15, 0], paint: '#7d869f' }), p(tube(.08, .03, 12), { at: [s * EXHAUST.side, EXHAUST.up, EXHAUST.back], turn: [.82, 0, 0], paint: '#17141f' }),
      p(hull([[s * .46, .5, .84], [s * .46, .76, .98]], .04, { mirror: false, detail: 2 }), { paint: DARK }), p(hull([[s * .7, .7, .9], [s * .7, .97, .94], [s * .7, .99, 1.14], [s * .7, .73, 1.08]], .045, { mirror: false, detail: 2 }), { paint: { coat: .78 } })]),
    p(hull([[.62, .77, .97], [.62, .94, .99]], .05, { detail: 2 }), { paint: { coat: 1.08 } }), p(hull([[.22, .73, 1.0], [.22, .98, 1.02]], .052, { detail: 2 }), { paint: trim }),
    p(hull([[.42, .25, -1.06], [.5, .25, -.9]], .075, { detail: 2 }), { paint: DARK }), p(hull([[.4, .24, .98]], .075, { detail: 2 }), { paint: DARK }),
    p(hull([[.2, .36, .84], [.2, .5, .8]], .11, { detail: 2 }), { paint: '#565d78' }), [-.12, 0, .12].map(x => p(box(.035, .2, .06), { at: [x, .45, .94], paint: STEEL })),
    // сиденье и ободок кабины
    p(donut(.47, .075, 22, 6), { at: [0, .6, .12], turn: [PI / 2, 0, 0], size: [1, 1.02, 1], paint: kit?.ring ?? DARK }), p(hull([[.26, .55, .56], [.22, .78, .62]], .1, { detail: 2 }), { paint: DARK }),
    rudder(), kit?.parts ?? []].flat(3);
}
// Колесо: ось вдоль x, радиус 1, спицы видно с обеих сторон
function wheelShape() {
  const out = [put(lathe([[.5, -.44], [.86, -.44], [.98, -.32], [1, 0], [.98, .32], [.86, .44], [.5, .44]], 18), { turn: [0, 0, PI / 2], paint: '#25232f' })];
  for (let i = 0; i < 11; i++) { const a = i / 11 * PI * 2; out.push(put(box(.8, .1, .16), { at: [0, Math.cos(a) * .95, Math.sin(a) * .95], turn: [a, 0, 0], paint: '#3b394a' })); }
  for (const s of [-1, 1]) {
    out.push(put(tube(.62, .06, 16), { at: [s * .43, 0, 0], turn: [0, 0, PI / 2], paint: CREAM }), put(ball(6, 4), { at: [s * .46, 0, 0], size: [.13, .2, .2], paint: '#ffc93c' }));
    for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; out.push(put(tube(.12, .05, 6), { at: [s * .455, Math.cos(a) * .4, Math.sin(a) * .4], turn: [0, 0, PI / 2], paint: '#6b6f88' })); }
  }
  return join(out);
}
// Крышка от кастрюли: стеклянный купол, стальной ободок, ручка. Четвёртое число цвета: плотность
function lidShape() {
  const paints = [], add = (g, paint, alpha) => { const q = put(g, { paint }); paints.push([q, alpha]); return q; };
  const g = join([add(new THREE.SphereGeometry(1, 28, 12, 0, PI * 2, 0, PI * .5), '#bfefff', y => mix(.42, .14, clamp(y / .7))), add(donut(1, .045, 36, 8).rotateX(PI / 2), '#e8f3ff', () => .9),
    add(tube(.07, .12, 10).translate(0, 1.04, 0), '#dfe8f6', () => .9), add(ball(14, 10).scale(.17, .1, .17).translate(0, 1.13, 0), '#ff5a4a', () => .95)]);
  const n = g.attributes.position.count, rgba = new Float32Array(n * 4); let i = 0;
  for (const [q, alpha] of paints) for (let j = 0; j < q.attributes.position.count; j++, i++) rgba.set([q.attributes.color.getX(j), q.attributes.color.getY(j), q.attributes.color.getZ(j), alpha(q.attributes.position.getY(j))], i * 4);
  g.setAttribute('color', new THREE.BufferAttribute(rgba, 4)); return g;
}
// Веник: ручка смотрит вперёд, прутья веером назад, туда и смотрит камера
function broomShape() {
  const out = [put(hose([[0, .32, -1.75], [0, .34, -1.1], [0, .34, -.2]], .13, 8, 10), { paint: '#d9a441' }), put(ball(12, 8), { at: [0, .32, -1.75], size: .15, paint: '#b9802c' })], straw = ['#f3c65a', '#e2ad3f', '#ffda7d', '#cf9530'];
  for (let layer = 0; layer < 3; layer++) for (let i = 0; i < 17; i++) {
    const k = (i / 16 - .5) * 2, wide = 1.42 - layer * .12, end = 2.15 - k * k * .5 + (i * 7 % 5) * .05;
    const tip = [k * wide, .1 + layer * .15 + (i % 2) * .03, end], g = hose([[k * .1, .3 + layer * .06, -.3], [k * .5, .3 + layer * .07, .5], tip], .068, 5, 5), q = g.attributes.position, u = g.attributes.uv;
    for (let j = 0; j < q.count; j++) if (u.getX(j) > .99) q.setXYZ(j, tip[0] * 1.03, tip[1], tip[2] + .12);
    out.push(put(g, { paint: straw[(i * 3 + layer) % 4] }));
  }
  for (const [z, r] of [[-.25, .2], [-.02, .3], [.22, .4]]) out.push(put(donut(1, .16, 20, 6), { at: [0, .37, z], size: [r * 1.05, .2, .22], paint: '#ef4f4a' }));
  return join(out);
}

// Дельтаплан: киль вдоль z в нуле, половины отражены. Полотно цвета игрока, кромка и лата светлые. Складывается прямо в видеокарте вокруг киля
const SAIL = { nose: -1.25, span: 2.35, tip: .55, tail: .8 };
function wingShape() {
  const { nose, span, tip, tail } = SAIL, n = 9, m = 6, pos = [], col = [], coat = [], idx = [], c = new THREE.Color();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const u = i / n, v = j / m, front = mix(nose, tip, u ** 1.15), back = mix(tail, tip + .42, u) - Math.sin(u * PI * 3) ** 2 * .1, x = u * span, z = mix(front, back, v), y = Math.sin(v * PI) * .17 * (1 - u * .6) + u * .2;
    const white = v < .12 || u > .93, stripe = Math.floor(u * 5.2 + v * .9) % 2; pos.push(x, y, z); if (white) c.set('#fffdf4'); else c.set('#ffffff'); col.push(c.r, c.g, c.b); coat.push(white ? 0 : stripe ? 1.12 : .8);
    if (i < n && j < m) { const a = i * (m + 1) + j; idx.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
  }
  const sail = new THREE.BufferGeometry(); sail.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sail.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); sail.setAttribute('coat', new THREE.Float32BufferAttribute(coat, 1)); sail.setIndex(idx); sail.computeVertexNormals();
  // Трубки: передняя кромка, киль, стойки к карту
  const half = [sail, put(hose([[0, .02, nose - .04], [span * .5, .1, mix(nose, tip, .44)], [span, .2, tip]], .045, 10, 6), { paint: '#fff6dc' }), put(tube(.045, tail - nose + .1, 8), { at: [0, 0, (nose + tail) / 2], turn: [PI / 2, 0, 0], paint: '#fff6dc' }),
    put(hose([[.03, 0, -.25], [.5, -1.25, .55]], .032, 3, 6), { paint: STEEL }), put(hose([[.03, 0, -.15], [.42, -1.2, -.35]], .032, 3, 6), { paint: STEEL })];
  const other = half.map(g => { const q = g.clone(), p = q.attributes.position, m = q.attributes.normal, i = q.index.array; for (let k = 0; k < p.count; k++) { p.setX(k, -p.getX(k)); m.setX(k, -m.getX(k)); } for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; return q; });
  return join([half, other], ['position', 'normal', 'color', 'coat']);
}
// fold: { x: на сколько половины подняты у киля, y: на сколько отведены назад }
function wingSkin(fold, options = {}) {
  const m = toy({ side: THREE.DoubleSide, ...options }, null, .22), was = m.onBeforeCompile; m.onBeforeCompile = s => {
    was(s); s.uniforms.fold = { value: fold }; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform vec2 fold; vec3 bend(vec3 p,float w){float a=fold.x*w,b=-fold.y*w,c=cos(b),s=sin(b); p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x); c=cos(a);s=sin(a); return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nfloat way=sign(position.x); objectNormal=bend(objectNormal,way);').replace('#include <begin_vertex>', 'vec3 transformed=bend(position,way);');
  };
  m.customProgramCacheKey = () => 'vzhuh-wing'; return m;
}

let shared = null;
const shapes = new Map();
function common() {
  if (shared) return shared;
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  // Номер сзади на крыле и маленький спереди на носу
  const flat = new THREE.PlaneGeometry(1, 1, 10, 1).rotateX(-PI / 2);
  return shared = { wheel: wheelShape(), lid: lidShape(), broom: broomShape(), wing: wingShape(), can: canShape(), feathers: featherShape(), mop: mopShape(), flat, blob: new THREE.CanvasTexture(c) };
}
export const blob = () => common().blob; // мягкое пятно пригодится и вещам
// Без машины (car не задан) гонщик сидит в обычном карте со своей отделкой
const kept = (key, make) => { if (!shapes.has(key)) shapes.set(key, make()); return shapes.get(key); };
const shapeOf = (d, id, car) => kept(`${d.id}|${id}`, () => join([car ? [car.parts, rudder(car), car.legs?.(d.id)] : chassis(d.kit), d.parts, d.arms], FULL));
// Таблички с номером: сзади и маленькая на носу
const PLATE = { back: { at: [0, .855, 1.074], tilt: -.07, size: [.55, .4] }, nose: { at: [0, .685, -1.02], tilt: .95, size: [.3, .25] } };
const plateOf = (id, car) => kept(`plate|${id}`, () => { const { back, nose } = { ...PLATE, ...car?.plate }, one = (o, front) => { const g = new THREE.PlaneGeometry(...o.size); if (front) g.rotateY(PI); return g.rotateX(o.tilt).translate(...o.at); };
  return join([back && one(back), nose && one(nose, true)], ['position', 'normal', 'uv']); });
// Надписи бойца и его карта: одна сетка с общим листом букв
const wordsOf = (d, id, car) => kept(`words|${d.id}|${id}`, () => { const g = sew([d.decals, car ? car.decals : d.kit?.decals].flat().filter(Boolean)); if (g) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 2); return g; });
const ink = rig => toy({ map: letters(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }, rig, .4);

const SKY = new THREE.Color('#5f8fd8'), GLOW = new THREE.Color('#bfe6ff'), WARM = new THREE.Color('#ffb347');
// Пятно на полотне: в трубе выгибается по её стенке. bend: насколько выгнуто, в долях ширины пятна
const lying = options => { const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -12, ...options }); m.bend = { value: 0 };
  m.onBeforeCompile = s => { s.uniforms.bend = m.bend; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float bend;').replace('#include <begin_vertex>', 'vec3 transformed=position; transformed.y+=position.x*position.x*bend;'); }; m.customProgramCacheKey = () => 'vzhuh-lying'; return m; };
// Тень светящейся машины: под дном тёмная, а края цветные, теми же тонами, что лампы над ними. Лишнего вызова нет
const shining = glow => { const m = lying({ map: common().blob }), was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); s.uniforms.glow = glow; s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float glow; ${HUE}`)
  .replace('#include <map_fragment>', `vec2 q=(vMapUv-.5)*vec2(2.,-2.); float far=length(q*vec2(1.,.92)),edge=smoothstep(.4,.62,length(max(abs(q)-vec2(.2,.3),0.))+.36); diffuseColor.rgb=mix(vec3(.007,.006,.023),hue(atan(q.x*3.1,q.y*3.7)/6.28318-glow),edge); diffuseColor.a*=smoothstep(1.,.45,far)*mix(1.,1.5,edge);`); };
  m.customProgramCacheKey = () => 'vzhuh-shining'; return m; };
// Кружок толчка: тонкий, вокруг кружка игрока. Толкнул боком: погас и заполняется по кругу от носа по часовой, полный значит можно снова. Тихий нарочно: без свечения, стрелок и вспышек
// load: сколько набралось. lit: можно толкать, чуть светлее
const HOOP = 4.6; // ширина листа с кружком, м
const hoop = u => { const m = lying(), was = m.onBeforeCompile; m.onBeforeCompile = s => { was(s); Object.assign(s.uniforms, u);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 spot;').replace('vec3 transformed=position;', `vec3 transformed=position; spot=position.xz*${HOOP.toFixed(1)};`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 spot; uniform float load,lit;')
    .replace('#include <map_fragment>', `float r=length(spot/vec2(1.41,1.63)),px=fwidth(r),off=abs(r-1.27),thin=max(.019,px*.75);
      float line=1.-smoothstep(thin-px*.5,thin+px*.7,off),edge=1.-smoothstep(thin+px*.5,thin+.03+px*1.5,off);
      float full=lit>.5||fract(atan(spot.x,-spot.y)/6.28318+1.)<load?1.:0.;
      diffuseColor=vec4(mix(vec3(.012,.01,.035),vec3(1.),line*full),max(edge*mix(.22,.34,full),line*full*mix(.48,.64,lit))*opacity);`); };
  m.customProgramCacheKey = () => 'vzhuh-hoop'; return m; };
const paintCoat = (geometry, color) => { const c = new THREE.Color(color), to = geometry.attributes.color, coat = geometry.attributes.coat.array; for (let i = 0; i < coat.length; i++) if (coat[i] > 0) to.setXYZ(i, Math.min(1, c.r * coat[i]), Math.min(1, c.g * coat[i]), Math.min(1, c.b * coat[i])); to.needsUpdate = true; };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), MID = new THREE.Vector3(0, .8, 0), D_ = new THREE.Vector3();

// Табличка: номер на светлом, рамка цвета игрока
function digits(color, number) {
  const cv = document.createElement('canvas'), w = cv.width = 184, h = cv.height = 152, x = cv.getContext('2d');
  x.fillStyle = CREAM; x.strokeStyle = color; x.lineWidth = 11; x.beginPath(); x.roundRect(7, 7, w - 14, h - 14, 36); x.fill(); x.stroke();
  const word = String(number ?? '★'); x.font = `900 ${word.length > 1 ? 96 : 122}px Unbounded, "Arial Black", Arial, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  const m = x.measureText(word); x.fillStyle = '#1d1a2b'; x.fillText(word, w / 2, h / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; return map;
}

export class KartView {
  // calm: без мигания и тряски. index: номер карта, он же метка в трафарете: по ней видно, какие точки экрана заняты этим картом
  constructor({ driver: id = 'pelmen', car: ride = null, color = '#ff5a4a', number = 1, calm = false, index = 0 } = {}) {
    const all = common(), who = driver(id), car = carModel(ride), src = shapeOf(who, ride, car); this.axles = wheelsOf(car); this.bike = !!car?.axles; this.tread = this.bike ? .1 : 1; // tread: во сколько раз колея уже обычной, для следов и искр
    this.calm = calm; this.who = who; this.glow = car?.glow ? { value: 0 } : null; // подсветка: насколько повёрнут цветовой круг
    this.geometry = new THREE.BufferGeometry(); this.geometry.setIndex(src.index);
    for (const k of FULL) if (k !== 'color') this.geometry.setAttribute(k, src.attributes[k]);
    this.base = src.attributes.color.array; this.geometry.setAttribute('color', new THREE.BufferAttribute(this.base.slice(), 3));
    this.turnBy = new THREE.Vector4(); this.face = new THREE.Vector4(); // руль, взгляд, крен, кивок; веки, зрачки, руки вверх, педали
    const rig = { turnBy: { value: this.turnBy }, face: { value: this.face }, helm: { value: car?.helm?.tilt ?? WHEEL_TILT } }, text = wordsOf(who, ride, car); this.skin = toy({}, rig, 1, this.glow); this.plain = toy({}, null, 1, this.glow); this.coats = [this.skin, this.plain];
    // group стоит на месте карта, turn поворачивает, flip крутит в трюке вокруг середины, squash плющит у земли
    this.group = new THREE.Group(); this.turn = new THREE.Group(); this.squash = new THREE.Group(); this.flip = new THREE.Group(); this.group.add(this.turn); this.turn.add(this.flip); this.flip.add(this.squash);
    this.body = new THREE.Mesh(this.geometry, this.skin); this.wheels = new THREE.InstancedMesh(car?.wheel ?? all.wheel, this.plain, this.axles.length); this.seat = new THREE.Group(); this.seat.position.set(...SEAT);
    this.extra = new THREE.InstancedMesh(who.extra.shape, this.plain, who.extra.count); this.extra.position.set(-SEAT[0], -SEAT[1], -SEAT[2]); this.seat.add(this.extra); this.extra.visible = !(car && who.extra.kart); // живая деталь обычного карта, на машине ей не на чем лежать
    this.seat.rotation.order = 'ZXY';
    this.plate = new THREE.Mesh(plateOf(ride, car), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.lid = new THREE.Mesh(all.lid, toy({ transparent: true, depthWrite: false }, null, 2)); this.lid.visible = false; this.lid.renderOrder = 4;
    this.broom = new THREE.Mesh(all.broom, this.plain); this.broom.visible = false;
    this.shadow = new THREE.Mesh(all.flat, this.glow ? shining(this.glow) : lying({ map: all.blob, color: '#14122a' })); this.shadow.renderOrder = 1.3;
    this.hull = new THREE.Group(); this.hull.add(this.body, this.seat, this.plate); if (text) { this.words = new THREE.Mesh(text, ink(rig)); this.words.renderOrder = 2; this.coats.push(this.words.material); this.hull.add(this.words); } this.squash.add(this.hull, this.wheels, this.lid, this.broom); this.group.add(this.shadow);
    // Крыло для полёта. Раскрывается из-за спины
    const wing = new THREE.BufferGeometry(); wing.setIndex(all.wing.index); for (const k of ['position', 'normal', 'coat']) wing.setAttribute(k, all.wing.attributes[k]); wing.setAttribute('color', all.wing.attributes.color.clone());
    this.fold = new THREE.Vector2(); this.sail = wingSkin(this.fold); this.wing = new THREE.Mesh(wing, this.sail); this.wing.visible = false; this.wing.frustumCulled = false; this.hull.add(this.wing);
    // Редбул: банка над головой и крылышки по бокам. Хот-дог: морковка на голове. sip и mess: сколько секунд прошло с глотка и с попадания
    this.flap = new THREE.Vector2(); this.plume = wingSkin(this.flap); this.crumb = toy({ side: THREE.DoubleSide }); this.can = new THREE.Mesh(all.can, this.crumb); this.feathers = new THREE.Mesh(all.feathers, this.plume); this.mop = new THREE.Mesh(all.mop, this.crumb); this.snacks = [this.can, this.feathers, this.mop];
    for (const o of this.snacks) { o.visible = false; o.frustumCulled = false; this.hull.add(o); } this.sip = this.mess = 99;
    // Пятно цвета игрока на дороге, только в его окне
    this.ring = new THREE.Mesh(all.flat, lying()); this.ring.visible = false; this.ring.renderOrder = 1.2; this.group.add(this.ring);
    this.dash = { load: { value: 1 }, lit: { value: 0 } }; this.hoop = new THREE.Mesh(all.flat, hoop(this.dash)); this.hoop.visible = false; this.hoop.renderOrder = 1.25; this.hoop.material.opacity = 0; this.group.add(this.hoop); this.lift = this.shown = 0; this.met = false;
    // Карты рисуются после мира и метят свои точки в трафарете
    for (const m of [this.skin, this.plain, this.sail, this.plume, this.crumb]) Object.assign(m, { stencilWrite: true, stencilRef: index + 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    for (const o of [this.body, this.wheels, this.extra, this.broom, this.wing, ...this.snacks]) o.renderOrder = 3;
    // Силуэт для обводки: те же сетки в другом слое, обычные камеры его не видят
    const flatSkin = toy({ depthTest: false, depthWrite: false, side: THREE.DoubleSide }, rig), flatPlain = toy({ depthTest: false, depthWrite: false, side: THREE.DoubleSide }), flatWing = wingSkin(this.fold, { depthTest: false, depthWrite: false }), flatPlume = wingSkin(this.flap, { depthTest: false, depthWrite: false }); this.masks = [flatSkin, flatPlain, flatWing, flatPlume];
    const twin = (o, m) => { const q = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, m, o.count) : new THREE.Mesh(o.geometry, m); if (o.isInstancedMesh) q.instanceMatrix = o.instanceMatrix; q.layers.set(MASK); q.frustumCulled = false; o.add(q); return q; };
    for (const o of [this.body, this.wheels, this.extra, this.broom, this.wing, ...this.snacks]) twin(o, o === this.body ? flatSkin : o === this.wing ? flatWing : o === this.feathers ? flatPlume : flatPlain);
    // Настоящая тень на дороге: кузов и колёса, прижатые к полотну вдоль солнца. В трубе и жёлобе остаётся мягкое пятно
    this.floor = { spot: { value: new THREE.Vector3() }, face_: { value: new THREE.Vector3(0, 1, 0) }, deep_: { value: 0 } }; this.cast = [[this.body, sunk(o => toy(o, rig), this.floor)], [this.wheels, sunk(o => toy(o), this.floor)]].map(([o, m]) => { const low = coarse(o.geometry), q = o.isInstancedMesh ? new THREE.InstancedMesh(low, m, o.count) : new THREE.Mesh(low, m); if (o.isInstancedMesh) q.instanceMatrix = o.instanceMatrix; q.frustumCulled = false; q.renderOrder = 1.35; o.add(q); return q; });
    // Границы с запасом: карт вне окна не рисуется целиком
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .9, 0), 2); this.wheels.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .4, 0), 1.6); this.extra.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, .1), 1.5);
    this.set = (i, x, y, z, rx, ry, rz, sx, sy, sz) => place(this.extra, i, x, y, z, rx, ry, rz, sx, sy, sz);
    this.mood = { time: 0, side: 0, bob: 0, steer: 0, blink: 0 }; this.at = {}; this.seed = (number || 1) * 1.7 + who.id.length;
    this.slip = 0; this.rolled = 0; this.pedal = this.seed; this.lean = 0; this.steer = 0; this.nose = 0; this.lidOn = 0; this.broomOn = 0; this.wingOn = 0; this.wingV = 0; this.bank = 0; this.deep = 0; this.wet = 0; this.raise = 0;
    this.sy = 1; this.vsy = 0; this.sideV = 0; this.flying = false; this.vy = 0; this.leanV = 0; this.pitch = this.pitchV = 0; this.push = this.pushV = 0; this.gas = 0; this.lastV = null; this.trick = 1; this.trickDir = 'up'; this.trickAt = 0; this.color = this.number = null; this.paint(color, number); this.#wheels(); this.#life(0, 0);
  }
  paint(color, number) {
    if (color === this.color && number === this.number) return;
    if (color !== this.color) {
      paintCoat(this.geometry, color); paintCoat(this.wing.geometry, color); this.#spot(color);
    }
    this.color = color; this.number = number;
    this.plate.material.map?.dispose(); this.plate.material.map = digits(color, number); this.plate.material.needsUpdate = true;
  }

  // Мягкое пятно и кольцо под картом: светлая кромка, внутри цвет игрока
  #spot(color) {
    const n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d'), r = n / 2, c = new THREE.Color(color), rgb = `${Math.round(c.getRGB({}, THREE.SRGBColorSpace).r * 255)},${Math.round(c.getRGB({}, THREE.SRGBColorSpace).g * 255)},${Math.round(c.getRGB({}, THREE.SRGBColorSpace).b * 255)}`;
    const g = x.createRadialGradient(r, r, 0, r, r, r); g.addColorStop(0, `rgba(${rgb},.1)`); g.addColorStop(.45, `rgba(${rgb},.2)`); g.addColorStop(.76, `rgba(${rgb},.62)`); g.addColorStop(1, `rgba(${rgb},0)`); x.fillStyle = g; x.fillRect(0, 0, n, n);
    x.shadowColor = `rgb(${rgb})`; x.shadowBlur = 14; x.strokeStyle = `rgb(${rgb})`; x.lineWidth = 9; x.beginPath(); x.arc(r, r, r * .76, 0, PI * 2); x.stroke(); x.shadowBlur = 0; x.strokeStyle = 'rgba(255,255,255,.95)'; x.lineWidth = 3.5; x.beginPath(); x.arc(r, r, r * .76, 0, PI * 2); x.stroke();
    this.ring.material.map?.dispose(); const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; this.ring.material.map = map; this.ring.material.needsUpdate = true;
  }
  // Сейчас рисуется окно хозяина этого карта или чужое
  own(yes, shade = true) { for (const o of this.cast) o.visible = shade && this.floor.deep_.value > .02; this.ring.visible = yes && this.ring.material.opacity > .02; this.hoop.visible = yes && this.hoop.material.opacity > .02; }
  // Кружок толчка: после pose, только своим картам. can: правила говорят, что толкнуть можно
  arcs(kart, can, dt) {
    const { load, lit } = this.dash, soft = k => 1 - Math.exp(-dt * k), wait = kart.shoveIn || 0;
    load.value = wait ? 1 - wait / NUM.SHOVE.every : can ? 1 : 0;
    lit.value = can ? Math.min(1, lit.value + dt * 12) : wait ? 0 : Math.max(0, lit.value - dt * 8);
    // На дороге лежат вместе с кружком. В полёте кружок остался внизу, а толкаться можно, поэтому этот летит под картом, чуть наклонившись к камере. В прыжке свайп вбок это трюк, до финиша и после него толкать нельзя: его нет
    const { hoop: o, ring } = this, hide = !(this.met ||= can) || kart.leap || kart.finished !== null; this.lift += ((kart.fly ? 1 : 0) - this.lift) * soft(8); const q = this.lift; this.shown += ((hide ? 0 : 1) - this.shown) * soft(12);
    o.quaternion.copy(ring.quaternion); o.position.copy(ring.position).multiplyScalar(1 - q).addScaledVector(D_.set(0, 1, 0).applyQuaternion(ring.quaternion), .1 * (1 - q)); if (q > .01) o.quaternion.multiply(qb.setFromAxisAngle(X, q * .4)); const wide = ring.scale.x / 3.7 * (1 - q) + q; o.scale.set(HOOP * wide, 1, HOOP * wide); o.material.bend.value = ring.material.bend.value * (o.scale.x / ring.scale.x) ** 2 * (1 - q);
    o.material.opacity = this.shown * (ring.material.opacity / .85 * (1 - q) + q);
  }

  pose(kart, track, dt, time) {
    const at = track.place(kart.s, kart.d, kart.up || 0, this.at, kart.lane || 0), ramp = track.ramp(kart.s, kart.lane || 0), fly = !!kart.fly, roll = at.roll || 0, high = Math.max(0, (kart.up || 0) - ramp), h = kart.h || 0, ease = k => 1 - Math.exp(-dt * k);
    const inside = track.wrap(kart.s), on = ramp > 0 ? track.ramps.find(r => track.wrap(inside - r.s) < r.len) : null, slope = on?.ledge ? 0 : Math.atan(at.slope + (on && !kart.air ? on.high / on.len : 0));
    this.group.position.set(at.x, at.y, at.z);
    this.slip = slip(this.slip, kart, dt); this.steer += ((kart.steer || 0) - this.steer) * ease(12); this.nose += ((fly ? .1 + (kart.pitch || 0) * .34 : kart.air ? clamp((kart.vy || 0) * .035, -.3, .25) : 0) - this.nose) * ease(8);
    this.bank += ((fly ? clamp(this.steer * .62 + (kart.h || 0) * .35, -.8, .8) * (this.calm ? .4 : 1) : 0) - this.bank) * ease(5);
    const g = kart.v / KART.top, shove = kart.shoveDir || 0, want = fly ? 0 : this.bike ? clamp(this.steer * g, -1.1, 1.1) * -.3 - (kart.drift || 0) * .16 - shove * .3 : clamp(this.steer * g, -1.1, 1.1) * .11 + (kart.drift || 0) * .1 - shove * .26; // велосипед ложится внутрь поворота
    if (dt > 0) { this.gas += (clamp((kart.v - (this.lastV ?? kart.v)) / dt / 60, -1, 1) - this.gas) * ease(10); this.lastV = kart.v; } const rush = kart.boost > 0;
    if (rush && !this.rush) { this.pitchV += this.calm ? .4 : 1.5; this.vsy -= this.calm ? .5 : 2; } this.rush = rush;
    // Дорога, уклон, потом сам карт. Закрутило: два оборота с замедлением
    const left = clamp((kart.spin || 0) / HIT.spin), round = kart.spin > 0 ? (this.calm ? 1 : 2) * PI * 2 * (1 - left * left) : 0;
    qa.setFromAxisAngle(Y, -at.a).multiply(qb.setFromAxisAngle(Z, roll)); this.turn.quaternion.copy(qa).multiply(qb.setFromAxisAngle(X, slope)); this.shadow.quaternion.copy(this.turn.quaternion); this.ring.quaternion.copy(this.turn.quaternion);
    this.turn.quaternion.multiply(qb.setFromAxisAngle(Y, -(h + this.slip) - round)).multiply(qb.setFromAxisAngle(X, this.nose)).multiply(qb.setFromAxisAngle(Z, -this.bank));
    this.shadow.quaternion.multiply(qb.setFromAxisAngle(Y, -(h + this.slip) - round));
    // Пружина: приземлился или ударили, сплющился; подпрыгнул, вытянулся
    if (this.flying && !kart.air) this.vsy -= clamp(Math.abs(this.vy) * .75, 1.2, 6.5); else if (!this.flying && kart.air) this.vsy += 1.8;
    if (shove && !this.shoved) this.vsy -= 1.2; this.shoved = !!shove; if (kart.spin > 0 && !this.spun) this.vsy -= 4.5; this.spun = kart.spin > 0; this.flying = !!kart.air; this.vy = kart.vy || 0;
    this.wet += ((kart.wet > 0 ? 1 : 0) - this.wet) * ease(7); this.broomOn += ((kart.broom > 0 ? 1 : 0) - this.broomOn) * ease(10); this.lidOn += ((kart.lid > 0 ? 1 : 0) - this.lidOn) * ease(13);
    this.#trick(kart, dt); this.raise += ((kart.spin > 0 || this.trick < 1 || kart.air && high > .7 && !fly ? 1 : fly ? .8 : 0) - this.raise) * ease(this.trick < 1 ? 24 : 12);
    for (let rest = Math.min(dt, .1); rest > 0; rest -= .01) { const q = Math.min(rest, .01); this.vsy += (-(this.sy - 1) * 260 - this.vsy * 15) * q; this.sy = clamp(this.sy + this.vsy * q, .5, 1.35);
      // Крен, приседание и выпад тоже на пружинах: чуть перелетают и успокаиваются
      this.leanV += ((want - this.lean) * 190 - this.leanV * 17) * q; this.lean += this.leanV * q; this.pitchV += (((rush ? .07 : 0) + this.gas * .06 - this.pitch) * 170 - this.pitchV * 15) * q; this.pitch += this.pitchV * q; this.pushV += ((shove * .42 - this.push) * 420 - this.pushV * 30) * q; this.push += this.pushV * q; }
    const rumble = this.calm || kart.air ? 0 : (kart.rough ? .035 : .008) * clamp(g), draft = this.calm || kart.air ? 0 : (kart.draft || 0) * .011, shake = Math.sin(time * 43 + this.seed) * rumble + Math.sin(time * 61 + this.seed) * draft, sy = this.sy * (1 - .24 * this.wet), sx = 1 + (1 - sy) * .5;
    this.squash.scale.set(sx, sy, sx); this.squash.position.set(this.push, this.broomOn * (.3 + Math.sin(time * 9) * .05) + (this.bike ? 0 : Math.abs(this.lean) * .18), 0); this.squash.rotation.z = this.lean * (this.bike ? 1 : .3); // внутренние колёса чуть отрываются, а велосипед кренится весь, вместе с колёсами
    this.hull.position.y = shake + Math.abs(this.pitch) * .3; this.hull.rotation.set(this.pitch + shake * .5, 0, (this.bike ? 0 : this.lean * .75) + shake * .6);
    this.rolled = (this.rolled - (kart.spin > 0 ? 0 : fly ? 6 : kart.v) * dt) % (PI * 200);
    // Педали: на дороге по скорости, в полёте изо всех сил, будто на них и летит. Закрутило: ноги замерли
    if (this.bike && !(kart.spin > 0)) this.pedal = (this.pedal + (fly ? 15 : Math.min(13, kart.v * .3)) * (this.calm ? .5 : 1) * dt) % (PI * 2);
    // Вид: мокрый темнее и синее, неуязвимый мягко светлеет два раза в секунду
    const soft = kart.safe > 0 && !(kart.spin > 0) ? (this.calm ? .1 : .1 - .1 * Math.cos(kart.safe * PI * 4)) : 0;
    for (const m of this.coats) { m.color.setRGB(1, 1, 1).lerp(SKY, this.wet * .6); m.emissive.copy(soft ? GLOW : WARM).multiplyScalar(soft || (kart.boost > 0 ? .035 : 0)); }
    this.lid.visible = this.lidOn > .02; if (this.lid.visible) {
      const fade = kart.lid > 0 && kart.lid < 2 && !this.calm ? .78 + .22 * Math.cos(kart.lid * PI * 4) : 1, k = this.lidOn;
      this.lid.scale.set(1.32 * k, (this.who.hero ? 1.95 : 1.75) * k, 1.42 * k); this.lid.position.y = .12 + (1 - k) * 1.2 + Math.sin(time * 4) * .02; this.lid.rotation.y = time * .5; this.lid.material.opacity = fade * k;
    }
    this.broom.visible = this.broomOn > .02; this.wheels.visible = !this.broom.visible;
    if (this.broom.visible) { const k = this.broomOn; this.broom.scale.set(k, k, k); this.broom.position.y = -.25; this.broom.rotation.set(0, Math.sin(time * 13) * (this.calm ? .05 : .17), 0); }
    this.#wing(fly, dt, time); this.#snack(kart, fly, dt, time);
    // Тень и пятно остаются на дороге, в прыжке меньше и бледнее, над пропастью их нет. «Вниз» — по нормали полотна
    const s = 1 / (1 + high * .28), down = (this.glow ? .03 : .07) + .04 * (kart.lane ? 0 : track.tube?.(kart.s) ?? 0) - high, nx = -Math.cos(at.a) * Math.sin(roll) * down, ny = Math.cos(roll) * down, nz = -Math.sin(at.a) * Math.sin(roll) * down, solid = kart.lane ? 1 : 1 - (track.deep?.(kart.s) ?? 0);
    this.shadow.position.set(nx, ny, nz); this.shadow.scale.set((this.bike ? 1.75 : this.glow ? 3.1 : 2.35) * s, 1, (this.glow ? 3.7 : 2.9) * s); this.shadow.material.opacity = (this.glow ? .62 : .5) * s * solid; this.shadow.visible = solid > .02;
    const round_ = kart.lane ? 0 : track.tube?.(kart.s) ?? 0, sun = clamp(1 - round_ * 8) * solid * clamp(1 - high / 9); this.floor.deep_.value = .5 * sun; this.shadow.material.opacity *= 1 - .45 * sun; this.floor.face_.value.set(0, 1, 0).applyQuaternion(this.shadow.quaternion); this.floor.spot.value.copy(this.group.position).addScaledVector(this.floor.face_.value, -high);
    const wide = 1 + high * .06, curl = (kart.lane ? 0 : track.tube?.(kart.s) ?? 0) / (2 * TUBE); this.shadow.material.bend.value = curl * this.shadow.scale.x ** 2; this.ring.material.bend.value = curl * (3.7 * wide) ** 2; this.ring.position.set(nx, ny, nz); this.ring.scale.set(3.7 * wide, 1, 4.3 * wide); this.ring.material.opacity = .85 * solid / (1 + high * .1);
    const out = clamp(-(kart.steer || 0) - (kart.drift || 0) * .7, -1.3, 1.3); // верхушка отстаёт от тела наружу поворота
    this.#wheels(); this.#life(dt, time, out);
  }
  // Крыло: выпрыгивает из-за спины сложенным и распахивается с перехлёстом, после посадки складывается и прячется. Сгиб у киля
  #wing(fly, dt, time) {
    for (let rest = Math.min(dt, .1); rest > 0; rest -= .01) { const q = Math.min(rest, .01); if (fly) this.wingV += ((1 - this.wingOn) * (this.calm ? 90 : 150) - this.wingV * (this.calm ? 19 : 13)) * q; else this.wingV = -4.2; this.wingOn = Math.max(0, this.wingOn + this.wingV * q); }
    if (!fly && !this.wingOn) this.wingV = 0; const k = this.wingOn; this.wing.visible = k > .02; if (!this.wing.visible) return;
    const open = clamp(k, 0, 1.2), wave = this.calm ? 0 : Math.sin(time * 13 + this.seed) * .025 + Math.sin(time * 7.3) * .02, fold = (1 - open) * 1.35 + .1 + wave, grow = .35 + .65 * Math.min(1, open * 1.6);
    this.fold.set(fold, (1 - open) * .9); this.wing.position.set(0, (this.who.hero ? 2.32 : 2.2) - (1 - Math.min(1, open)) * .9, .1); this.wing.rotation.set(-.2, 0, -this.bank * .15); this.wing.scale.setScalar(grow);
  }
  // Событие правил про этот карт: выпил редбул или получил хот-догом
  on(e) { if (e.type === 'use' && e.item === 'pepper') this.sip = 0; if (e.type === 'hit') this.mess = e.why === 'tomato' ? 0 : 99; }
  // Банка выскакивает над головой, опрокидывается в рот и улетает вбок пустая. Крылышки раскрываются с перехлёстом и машут, пока несёт. Морковка сидит на голове, пока крутит, потом сползает
  #snack(kart, fly, dt, time) {
    const t = this.sip += dt, m = this.mess += dt, top = this.who.hero ? 2.05 : 1.85, back = v => { v = clamp(v); return 1 + 2.7 * (v - 1) ** 3 + 1.7 * (v - 1) ** 2; }; let on = t < .95;
    if (this.can.visible = on) { const toss = Math.max(0, t - .5), k = back(t / .16) * (1 - clamp((toss - .25) / .2)); this.can.scale.setScalar(Math.max(.01, 1.5 * k)); this.can.position.set(toss * 4.2, top + .62 - .1 * clamp((t - .16) / .15) + toss * 3.4 - toss * toss * 9, .05 + toss); this.can.rotation.set(-2.1 * clamp((t - .16) / .14) * (1 - clamp(toss * 5)), 0, -toss * (this.calm ? 3 : 13)); }
    const long = ITEMS.pepper.boost; on = t > .1 && t < long + .2; if (this.feathers.visible = on) {
      const k = back((t - .1) / .24) * (1 - clamp((t - long) / .2)); this.feathers.scale.setScalar(Math.max(.01, k)); this.feathers.position.set(0, fly ? .95 : 1.05, .5); this.feathers.rotation.x = -.12; this.flap.set((1 - clamp(k)) * .9 + (this.calm ? .1 : .12 + .3 * Math.sin(t * 21)), .22);
    }
    const last = HIT.spin + .3; on = m < last; if (this.mop.visible = on) { const gone = clamp((m - last + .3) / .3); this.mop.position.set(gone * .5, top - .18 + (this.calm ? 0 : Math.abs(Math.sin(m * 11)) * .07) - gone * gone * .9, .1 + gone * .3); this.mop.rotation.set(0, 0, -gone * 1.2); this.mop.scale.setScalar(Math.max(.01, back(m / .12) * (1 - gone * .7))); }
  }
  // Трюк в воздухе: вбок бочка, вверх сальто назад, вниз вперёд. Крутим по своим часам: сел раньше, быстро докрутил. calm: только наклон
  #trick(kart, dt) {
    const now = kart.trick || 0; if (now > 0 && (this.trickAt <= 0 || now < this.trickAt)) { this.trick = 0; this.trickDir = kart.trickDir; this.vsy += 1.6; } this.trickAt = now;
    if (this.trick < 1) this.trick = Math.min(1, now > 0 ? Math.max(this.trick, now / TRICK_TIME) : this.trick + dt / TRICK_TIME * (kart.air ? 1 : 3));
    if (this.trick >= 1) { this.flip.quaternion.identity(); this.flip.position.set(0, 0, 0); return; }
    const t = this.trick, wave = Math.sin(t * PI), side = this.trickDir === 'left' ? 1 : this.trickDir === 'right' ? -1 : 0, k = this.calm ? wave * .3 : t * t * (3 - 2 * t) * PI * 2;
    this.flip.quaternion.setFromAxisAngle(side ? Z : X, side ? side * k : this.trickDir === 'down' ? -k : k);
    this.flip.position.copy(MID).applyQuaternion(this.flip.quaternion).negate().add(MID); this.flip.position.y += this.calm ? 0 : wave * .35;
  }
  #wheels() {
    const turn = -clamp(this.steer - (this.bike ? 0 : this.slip * 1.3), -1.2, 1.2) * .46; // в заносе колёса смотрят наружу, а у велосипеда туда же, куда вилка
    this.axles.forEach(([x, z, r], i) => place(this.wheels, i, x, r, z, this.rolled / r, z < 0 ? turn : 0, 0, r * .92, r, r));
  }
  // Гонщик: взгляд в поворот, наклон, веки, качание верхушки
  #life(dt, time, out = 0) {
    const m = this.mood, t = time + this.seed, wink = t % 3.7; if (this.glow) this.glow.value = t / (this.calm ? 24 : 9) % 1; // полный круг цветов за девять секунд, без вспышек
    for (let rest = Math.min(dt, .1); rest > 0; rest -= .01) { const q = Math.min(rest, .01); this.sideV += ((out * .3 - m.side) * 90 - this.sideV * 7) * q; m.side += this.sideV * q; }
    m.time = t; m.bob = clamp(1 - this.sy, -.3, .3) * -.9 + (this.calm ? 0 : Math.sin(time * 11 + this.seed) * .012); m.steer = this.steer; m.blink = this.raise > .5 ? 0 : wink < .16 ? Math.sin(wink / .16 * PI) : 0;
    const look = -clamp(this.steer * .42 + this.slip * .75, -.7, .7), lean = -this.steer * .17 - this.slip * .24 + (this.calm ? 0 : Math.sin(time * 5.5 + this.seed) * .018), nod = this.wet * -.16 - this.nose * .3;
    this.turnBy.set(-this.steer * .75, look, lean, nod); this.face.set(m.blink * .9, clamp(this.steer + this.slip * 1.2, -1, 1), this.raise, this.pedal);
    this.seat.rotation.set(nod, look, lean); this.who.extra.move(this.set, m);
  }
  // Радость на пьедестале: место и поворот группы задаёт сцена
  cheer(time) {
    const t = time * 1.5 + this.seed, k = Math.abs(Math.sin(t * PI)), hop = this.calm ? 0 : k * .32, land = this.calm ? 0 : Math.max(0, 1 - k * 5) * .13, dt = clamp(time - (this.cheered ?? time), 0, .1); this.cheered = time;
    this.turn.quaternion.setFromAxisAngle(Y, Math.sin(t * PI) * .16); this.shadow.quaternion.identity(); this.sy = 1 - land + hop * .15; this.trick = 1; this.flip.quaternion.identity(); this.flip.position.set(0, 0, 0); this.squash.position.x = this.squash.rotation.z = 0; this.squash.scale.set(1 + land * .5, this.sy, 1 + land * .5); this.squash.position.y = hop;
    this.hull.position.y = 0; this.hull.rotation.set(0, 0, Math.cos(t * PI) * .05); this.shadow.position.y = .035; this.shadow.scale.set(this.glow ? 3.1 : 2.35, 1, this.glow ? 3.7 : 2.9); this.shadow.material.opacity = .45; this.floor.deep_.value = 0;
    for (const m of this.coats) { m.color.setRGB(1, 1, 1); m.emissive.setRGB(0, 0, 0); } this.lid.visible = this.broom.visible = this.wing.visible = this.ring.visible = this.hoop.visible = this.can.visible = this.feathers.visible = this.mop.visible = false; this.sip = this.mess = 99; this.wingOn = this.wingV = this.bank = 0; this.wheels.visible = this.shadow.visible = true;
    this.slip = this.nose = this.wet = this.lidOn = this.broomOn = 0; this.raise = this.calm ? 1 : .75 + .25 * Math.sin(t * PI * 2); this.steer = Math.sin(t * 2) * .35; this.#wheels(); this.#life(dt, time, Math.sin(t * PI) * .8);
  }
  dispose() {
    this.group.removeFromParent(); this.geometry.dispose(); this.wing.geometry.dispose(); this.ring.material.map?.dispose(); this.wheels.dispose(); this.extra.dispose(); this.plate.material.map?.dispose();
    for (const o of this.cast) o.geometry.dispose(); for (const m of [...this.coats, ...this.masks, ...this.cast.map(o => o.material), this.sail, this.plume, this.crumb, this.ring.material, this.hoop.material, this.plate.material, this.lid.material, this.shadow.material]) m.dispose();
  }
}

/* ---------- портреты ---------- */
// Снимаем по одному, своим маленьким рендером. Все разом держали игру на секунды, и «Пульт» решал, что она зависла.
const SHOTS = [...DRIVERS.filter(d => d.hero).map(d => d.id), ...CARS.map(c => `car:${c.id}`), ...DRIVERS.filter(d => !d.hero).map(d => d.id)], faces = new Map(); let booth = null;
// Материалы общие и живут до последнего снимка: шейдер собирается один раз, а не на каждый портрет
function openBooth() {
  const size = 512, gl = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4dc', 2.3);
  gl.setPixelRatio(1); gl.setSize(size, size, false); gl.setClearColor(0, 0); gl.outputColorSpace = THREE.SRGBColorSpace; sun.position.set(-2.2, 4, -4); scene.add(new THREE.HemisphereLight('#eaf4ff', '#b9a184', 2.1), sun);
  return { size, gl, scene, cam: new THREE.PerspectiveCamera(20, 1, .1, 20), skin: toy(), lamp: toy({}, null, 1, { value: .3 }), text: ink(null), plate: new THREE.MeshBasicMaterial({ transparent: true, polygonOffset: true, polygonOffsetFactor: -2 }) };
}
function snap(id) {
  const { size, gl, scene, cam, skin, lamp, text, plate } = booth ??= openBooth(), root = new THREE.Group(), own = [], back = studio(), color = CARS.find(c => `car:${c.id}` === id)?.color;
  try {
    scene.add(root);
    if (color) { // машина: вполоборота спереди, без гонщика
      const car = carModel(id.slice(4)), paint = car.glow ? lamp : skin, geometry = join([car.parts, rudder(car)], FULL), axles = wheelsOf(car), wheels = new THREE.InstancedMesh(car.wheel ?? common().wheel, paint, axles.length); own.push(geometry, wheels); wheels.frustumCulled = false; paintCoat(geometry, color);
      axles.forEach(([x, z, r], i) => place(wheels, i, x, r, z, .3, z < 0 && !car.axles ? .35 : 0, 0, r * .92, r, r)); // колёса чуть повёрнуты, а велосипед без рук стоит прямо
      root.add(new THREE.Mesh(geometry, paint), wheels); const list = [car.decals].flat().filter(Boolean); if (list.length) { const g = sew(list); own.push(g); root.add(new THREE.Mesh(g, text)); }
      plate.map = digits(color, null); own.push(plate.map); root.add(new THREE.Mesh(plateOf(id.slice(4), car), plate)); cam.position.set(-3.7, 2.7, -5.5); cam.lookAt(0, .62, 0);
    } else {
      const who = driver(id), geometry = join(who.hero ? [who.parts, who.arms] : who.parts), extra = new THREE.InstancedMesh(who.extra.shape, skin, who.extra.count); own.push(geometry, extra); extra.frustumCulled = false; extra.visible = !who.extra.kart;
      who.extra.move((i, ...a) => place(extra, i, ...a), { time: .28, side: 0, bob: 0, steer: 0, blink: 0 }); root.add(new THREE.Mesh(geometry, skin), extra); if (who.decals) root.add(new THREE.Mesh(who.decals, text)); root.rotation.y = who.hero ? -.3 : -.16;
      if (who.hero) { cam.position.set(0, 1.5, -3.65); cam.lookAt(0, 1.37, 0); } // боец крупно, по грудь
      else { // остальных вписываем целиком, с маленьким полем
        geometry.computeBoundingBox(); extra.computeBoundingBox(); const b = geometry.boundingBox.clone().union(extra.boundingBox), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), far = Math.max(s.x, s.y) * .56 / Math.tan(10 * PI / 180) + .5;
        cam.position.set(c.x * Math.cos(.16), c.y + far * .07, -far); cam.lookAt(c.x * Math.cos(.16), c.y, 0);
      }
    }
    gl.render(scene, cam); const cv = document.createElement('canvas'); cv.width = cv.height = size; cv.getContext('2d').drawImage(gl.domElement, 0, 0); faces.set(id, cv);
  } finally { scene.remove(root); for (const o of own) o.dispose(); back(); } // сетки гонщиков общие с картами, поэтому освобождаем только свои копии
  if (SHOTS.every(q => faces.has(q))) { for (const m of [skin, lamp, text, plate]) m.dispose(); gl.dispose(); gl.forceContextLoss(); booth = null; }
}
export const iconReady = id => faces.has(id) || !SHOTS.includes(id);
// Снять заранее ещё один портрет, если остались. Звать раз в несколько кадров, пока люди в меню
export function cookIcon() { const id = SHOTS.find(q => !faces.has(q)); if (id) try { snap(id); } catch { faces.set(id, null); } }
// Портрет анфас, фон прозрачный. Каждый раз новый холст (его ставят в разметку), но рисуется он из готового: быстро
export function driverIcon(id, size = 128) {
  if (!SHOTS.includes(id)) id = 'pelmen'; if (!faces.has(id)) snap(id); const c = document.createElement('canvas'); c.width = c.height = Math.round(size); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
  let from = faces.get(id); // уменьшаем вдвое за раз: края остаются гладкими
  while (from.width > size * 2) { const h = document.createElement('canvas'); h.width = h.height = from.width / 2; h.getContext('2d').drawImage(from, 0, 0, h.width, h.width); from = h; }
  x.drawImage(from, 0, 0, c.width, c.height); return c;
}
