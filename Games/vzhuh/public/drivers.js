// Кирпичики игрушечных фигурок и восемь гонщиков, за которых едут компьютеры. Бойцы «Махача» для людей в heroes.js. Гонщик собран в координатах карта: сидит на сиденье, лицом в −Z.
// У каждой вершины своя роль (rig, lift), поэтому глаза моргают, руки крутят руль и голова поворачивается прямо в видеокарте: это один вызов.
import * as THREE from './lib/three.js';
import { ENV, SKY, LACQUER } from './polish.js';
import { HERO } from './heroes.js';

export const PI = Math.PI, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const SEAT = [0, .5, .14], WHEEL_AT = [0, .735, -.44], WHEEL_TILT = .62; // вокруг чего клонится гонщик; середина руля и его наклон
export const PEDAL = { y: .33, z: -.17, r: .125 }; // у велосипеда: где ось педалей и длина шатуна

/* ---------- геометрия ---------- */
export const ball = (w = 14, h = 9) => new THREE.SphereGeometry(1, w, h);
export const tube = (r, h, n = 14, top = r) => new THREE.CylinderGeometry(top, r, h, n);
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const donut = (r, t, n = 24, m = 8, arc = PI * 2) => new THREE.TorusGeometry(r, t, m, n, arc);
export const lathe = (points, n = 24) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), n); // снизу вверх
// То же, но по плавной кривой через точки: без граней
export const vase = (points, n = 24, rows = 18) => new THREE.LatheGeometry(new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(rows).map(p => p.setX(Math.max(0, p.x))), n);
export const hose = (points, r, n = 10, m = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n, r, m);

// Гладкая оболочка вокруг точек, как если обкатать их шаром. Точки зеркалим по x
const seeds = new Map();
export function hull(points, r, { mirror = true, detail = 4 } = {}) {
  if (!seeds.has(detail)) seeds.set(detail, new THREE.IcosahedronGeometry(1, detail).attributes.position);
  const all = mirror ? points.flatMap(([x, y, z]) => x ? [[x, y, z], [-x, y, z]] : [[x, y, z]]) : points, src = seeds.get(detail),
    out = new Float32Array(src.count * 3), normal = new Float32Array(src.count * 3);
  for (let i = 0; i < src.count; i++) {
    const x = src.getX(i), y = src.getY(i), z = src.getZ(i); let best = -1e9, at = all[0];
    for (const p of all) { const far = p[0] * x + p[1] * y + p[2] * z; if (far > best + 1e-6) { best = far; at = p; } }
    out.set([at[0] + x * r, at[1] + y * r, at[2] + z * r], i * 3); normal.set([x, y, z], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); return g;
}

// Деталь: сдвинуть, повернуть, растянуть, покрасить.
// paint: цвет, { coat: яркость } (цвет игрока) или (x, y, z, номер вершины) → цвет. eye: высота глаза, pupil: на сколько ходит зрачок, steer: крутится с рулём (меньше 1: слабее, как вилка велосипеда), look: поворачивается с гонщиком
export function put(geometry, { at = [0, 0, 0], turn = [0, 0, 0], size = 1, paint = '#ffffff', eye = 0, pupil = 0, steer = 0, look = 1 } = {}) {
  const g = geometry.clone(), s = Array.isArray(size) ? size : [size, size, size];
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...s)));
  const p = g.attributes.position, n = p.count, color = new Float32Array(n * 3), coat = new Float32Array(n), rig = new Float32Array(n * 4), c = new THREE.Color();
  if (paint.coat) coat.fill(paint.coat); else if (typeof paint !== 'function') c.set(paint);
  for (let i = 0; i < n; i++) {
    if (typeof paint === 'function') c.set(paint(p.getX(i), p.getY(i), p.getZ(i), i));
    color.set([c.r, c.g, c.b], i * 3); rig.set([eye, pupil, steer, look], i * 4);
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.setAttribute('coat', new THREE.BufferAttribute(coat, 1));
  g.setAttribute('rig', new THREE.BufferAttribute(rig, 4)); g.setAttribute('lift', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); return g;
}
// Склеить детали в одну сетку: один вызов
export function join(list, names = ['position', 'normal', 'color']) {
  const parts = list.flat(9).filter(Boolean), out = new THREE.BufferGeometry(), index = []; let base = 0;
  for (const g of parts) {
    const n = g.attributes.position.count; if (g.index) for (const i of g.index.array) index.push(i + base); else for (let i = 0; i < n; i++) index.push(i + base);
    base += n;
  }
  for (const name of names) {
    const size = parts[0].attributes[name].itemSize, data = new Float32Array(base * size); let at = 0;
    for (const g of parts) { data.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(data, size));
  }
  out.setIndex(index); return out;
}
export const FULL = ['position', 'normal', 'color', 'coat', 'rig', 'lift'];

// Игрушечный пластик: обычный Lambert, к нему мягкий блик и светлая кромка. С rig гонщик ещё и шевелится.
// glow: { value } поворот цветового круга, от 0 до 1. С ним светятся вершины, где coat = −1 − тон. Остальным картам этот код не достаётся
export const HUE = 'vec3 hue(float t){vec3 c=.5+.5*cos(6.28318*(t+vec3(0.,.33,.67)));return c*c*1.1+.02;}';
export function toy(options = {}, rig = null, shine = 1, glow = null) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...options });
  m.onBeforeCompile = s => {
    // Лак: в нём небо, земля и солнце трассы (polish.js). Краска кузова, coat больше нуля, блестит сильнее
    Object.assign(s.uniforms, ENV); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float coat; varying float vCoat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat=coat;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vCoat;\n${SKY}`).replace('#include <opaque_fragment>', `${LACQUER.replaceAll('SHINE', `float(${shine})`)}\n#include <opaque_fragment>`);
    if (glow) {
      s.uniforms.glow = glow; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float glow; varying vec4 lamp; ${HUE}`)
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nlamp=coat<-.5?vec4(hue(-1.-coat-glow),1.):vec4(0.);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 lamp;').replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,lamp.rgb+pow(max(dot(normalize(vViewPosition),normal),0.),3.)*.2,lamp.a);\n#include <opaque_fragment>');
    }
    if (!rig) return;
    Object.assign(s.uniforms, rig);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 rig; attribute vec3 lift; uniform vec4 turnBy, face; uniform float helm;
      vec3 rx(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
      vec3 ry(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
      vec3 rz(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
      vec3 spinBy(vec3 p){return rx(rz(rx(p,helm),turnBy.x*rig.z),-helm);}
      // Педали, угол в face.w. rig.x: −5 шатун, −1−вес левая нога, −3−вес правая: на весь круг идёт ступня, к бедру всё слабее
      vec3 pedal(vec3 p){if(rig.x>=0.)return p; const vec3 C=vec3(0.,${PEDAL.y},${PEDAL.z}); if(rig.x<-4.5)return rx(p-C,-face.w)+C;
        float right=step(rig.x,-2.5),a=face.w+right*${PI},w=-rig.x-1.-2.*right; return p+vec3(0.,cos(a),-sin(a))*w*${PEDAL.r};}
      vec3 leanBy(vec3 p){return rz(rx(ry(p,turnBy.y*rig.w),turnBy.w*rig.w),turnBy.z*rig.w);}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nif(rig.x<-4.5)objectNormal=rx(objectNormal,-face.w); objectNormal=leanBy(spinBy(objectNormal));')
      .replace('#include <begin_vertex>', `vec3 transformed=pedal(position)+lift*face.z; if(rig.x>0.)transformed.y=mix(transformed.y,rig.x,face.x);
      transformed.x+=rig.y*face.y; const vec3 W=vec3(${WHEEL_AT.map(v => v.toFixed(3))}),S=vec3(${SEAT.map(v => v.toFixed(3))});
      transformed=leanBy(spinBy(transformed-W)+W-S)+S;`);
  };
  m.customProgramCacheKey = () => `vzhuh-toy-${!!rig}-${shine}-${!!glow}`; return m;
}

/* ---------- лица ---------- */
const WHITE = '#fffdf6', INK = '#1b1626', PINK = '#ff8f8a';
function eye(x, y, z, r, { white = WHITE, ink = INK, tall = 1.2, side = 0, pupil = .56 } = {}) {
  const k = { eye: y }, move = { eye: y, pupil: r * .3 };
  return [put(ball(14, 8), { at: [x, y, z], size: [r, r * tall, r * .6], paint: white, ...k }),
    put(ball(10, 6), { at: [x + side * r, y, z - r * .42], size: [r * pupil, r * pupil * tall, r * .3], paint: ink, ...move }),
    put(ball(6, 4), { at: [x + side * r - r * .18, y + r * .27, z - r * .68], size: r * .17, paint: WHITE, ...move })];
}
const eyes = (x, y, z, r, o = {}) => [eye(-x, y, z, r, { ...o, side: o.side ?? .12 }), eye(x, y, z, r * (o.odd ?? 1), { ...o, side: -(o.side ?? .12) })];
const brows = (x, y, z, w, tilt, paint = INK) => [-1, 1].map(s => put(hull([[w, 0, 0]], w * .34, { detail: 2 }), { at: [s * x, y, z], turn: [0, 0, s * tilt], paint }));
// Улыбка: дуга в плоскости лица. Меньше нуля: грустная
const smile = (y, z, r, { x = 0, t = .022, paint = INK, wide = 2, tip = 0 } = {}) => put(donut(r, t, 12, 6, wide), { at: [x, y + r * .6, z], turn: [tip, 0, -PI / 2 - wide / 2], paint });
const cheeks = (x, y, z, r, paint = PINK) => [-1, 1].map(s => put(ball(8, 5), { at: [s * x, y, z], size: [r, r * .7, r * .4], paint }));

// Руки: от плеча к рулю. Плечо едет с телом, кисть с рулём, а lift поднимает их вверх от радости
function arms(shoulder, r, paint, hand, { fist = r * 1.5 } = {}) {
  return [-1, 1].flatMap(s => {
    const [x, y, z] = shoulder, grip = [s * .21, WHEEL_AT[1] + .03, WHEEL_AT[2] + .02], top = [s * (x + .3), y + .62, z - .1],
      down = hose([[s * x * .8, y, z], [s * (x + .16), y - .1, z - .16], [s * (x + .02), y - .06, z - .36], grip], r, 8, 7),
      up = hose([[s * x * .8, y, z], [s * (x + .14), y + .08, z - .03], [s * (x + .25), y + .32, z - .07], top], r, 8, 7),
      a = put(down, { paint }), f = put(ball(12, 8), { at: grip, size: fist, paint: hand, steer: 1, look: 0 }), uv = down.attributes.uv, d = up.attributes.position, p = down.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = uv.getX(i); a.attributes.rig.setXYZW(i, 0, 0, t * t, 1 - t);
      a.attributes.lift.setXYZ(i, d.getX(i) - p.getX(i), d.getY(i) - p.getY(i), d.getZ(i) - p.getZ(i));
    }
    for (let i = 0; i < f.attributes.lift.count; i++) f.attributes.lift.setXYZ(i, top[0] - grip[0], top[1] - grip[1], top[2] - grip[2]);
    return [a, f];
  });
}
// Рёбра по кругу: гофр у кактуса и резинка у носка
function ribs(g, n, deep) {
  const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + deep * Math.cos(Math.atan2(p.getX(i), p.getZ(i)) * n); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}
const petals = (n, r, size, paint, z = 0) => Array.from({ length: n }, (_, i) => put(ball(8, 5), { at: [Math.cos(i / n * PI * 2) * r, Math.sin(i / n * PI * 2) * r, z], size, paint }));
const shift = (list, at, turn = [0, 0, 0]) => {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(1, 1, 1)); return list.flat(9).map(g => g.applyMatrix4(m));
};

/* ---------- гонщики ---------- */
// body: тело, arms: руки, extra: живая деталь { shape, count, move(set, state) }: до шести копий одним вызовом.
// state: { time, side: качается вбок, bob: подпрыгивает, steer, blink }. set(i, x, y, z, наклон x, y, z, размер x, y, z)
const MAKE = {
  pelmen() {
    const dough = '#f6dfb8', edge = '#ffedcf';
    // Защип: волнистый гребень по верху и бокам, как у пирожка
    const crimp = donut(.52, .15, 84, 8, PI + 1.3), q = crimp.attributes.position, uv = crimp.attributes.uv;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), a = Math.atan2(y, x), out = Math.hypot(x, y), wave = Math.cos(uv.getX(i) * PI * 2 * 11), far = clamp((out - .45) / .2);
      const r = out + far * wave * .028, end = Math.min(1, Math.min(uv.getX(i), 1 - uv.getX(i)) * 9 + .35); q.setXYZ(i, Math.cos(a) * mix(.5, r, end), Math.sin(a) * mix(.5, r, end) * .92, q.getZ(i) * .42 * (1.15 - far * .35) + far * wave * .035);
    }
    crimp.computeVertexNormals();
    return { body: [put(ball(22, 14), { at: [0, .93, .12], size: [.57, .47, .44], paint: dough }), put(crimp, { at: [0, .98, .13], turn: [0, 0, -.65], paint: edge }),
      eyes(.17, 1.05, -.27, .115), brows(.18, 1.24, -.27, .05, -.25, '#a8743f'), cheeks(.34, .92, -.22, .09), smile(.84, -.31, .1),
      [[.2, 1.0, .53], [-.24, .86, .5], [.05, .72, .5], [-.12, 1.16, .5], [.3, .78, .46]].map(at => put(ball(6, 5), { at, size: .026, paint: '#4a3426' }))],
    arms: arms([.44, .84, .02], .085, dough, edge),
    extra: { count: 1, shape: [put(lathe([[0, -.02], [.24, -.03], [.33, .02], [.3, .09], [.17, .13], [.12, .2], [.05, .25], [0, .25]], 18), { paint: '#ffffff' }),
      [[.24, .02, .22], [-.2, .02, .26], [.02, -.03, .33], [-.3, -.02, .02]].map(([x, y, z]) => put(ball(8, 6), { at: [x, y - .05, z], size: [.08, .12, .06], paint: '#ffffff' })),
      [[.1, .13, .12, .5], [-.14, .12, .1, 2], [.02, .13, -.14, 1.2], [.2, .09, -.04, 2.6], [-.05, .1, .23, .2]].map(([x, y, z, a]) => put(box(.1, .022, .025), { at: [x, y, z], turn: [.3, a, .2], paint: '#3f9c3a' }))],
    move: (set, s) => set(0, 0, 1.365 + s.bob * .5, .13, 0, 0, s.side * .6, 1, 1 + s.bob, 1) } };
  },
  cactus() {
    const green = '#3fae55', light = '#59c969', R = .33, branch = (s, y, high) => [put(hose([[s * .2, y, .14], [s * .5, y, .14], [s * .6, y + .1, .14], [s * .6, y + high, .14]], .12, 9, 9), { paint: light }),
      put(ball(12, 8), { at: [s * .6, y + high, .14], size: .12, paint: light })];
    const needles = []; for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) {
      const a = (i + row % 2 * .5) / 9 * PI * 2, y = .84 + row * .17, r = R * 1.06 * (row === 4 ? .86 : 1); if (Math.cos(a) < -.55) continue;
      needles.push(put(new THREE.ConeGeometry(.012, .1, 3), { at: [Math.sin(a) * r, y, .14 + Math.cos(a) * r], turn: [PI / 2, 0, -a, 'YXZ'], paint: '#fff6cf' }));
    }
    return { body: [put(ribs(lathe([[R * .9, 0], [R, .2], [R * 1.05, .5], [R, .75], [R * .8, .93], [R * .45, 1.03], [0, 1.06]], 45), 9, .07), { at: [0, .62, .14], paint: (x, y, z) => Math.cos(Math.atan2(x, z - .14) * 9) > 0 ? light : green }),
      branch(-1, .98, .32), branch(1, 1.14, .3), needles,
      put(lathe([[0, 0], [.3, 0], [.4, .24], [.45, .24], [.46, .35], [.38, .35], [.36, .3], [0, .3]], 20), { at: [0, .42, .14], paint: '#d9683c' }), put(donut(.455, .022, 28, 6), { at: [0, .72, .14], turn: [PI / 2, 0, 0], paint: '#ffd9a0' }),
      eyes(.14, 1.3, -.19, .105, { odd: .82 }), brows(.15, 1.47, -.17, .05, .32, '#1f6b35'), put(ball(10, 8), { at: [0, 1.17, -.25], size: [.055, .05, .06], paint: '#2f8f45' }), smile(1.06, -.215, .07, { x: .03, wide: 1.6 })],
    arms: arms([.3, .88, 0], .07, green, light),
    extra: { count: 1, shape: [petals(6, .13, [.1, .1, .045], '#ff5f9e').map(g => g.rotateX(PI / 2)), petals(5, .07, [.07, .07, .05], '#ff9cc4', 0).map(g => g.rotateX(PI / 2).translate(0, .05, 0)), put(ball(10, 8), { at: [0, .08, 0], size: .065, paint: '#ffd23e' })],
    move: (set, s) => set(0, .04, 1.7, .14, .2, s.time * .3, s.side * .9 - .15, 1.15 + s.bob, 1.15 + s.bob, 1.15 + s.bob) } };
  },
  toaster() {
    const steel = '#c3cfe2', dark = '#39405a', W = .4;
    const slice = r => { const p = [[-.21, -.24], [.21, -.24], [.21, .06], [.26, .13], [.24, .22], [.14, .26], [-.14, .26], [-.24, .22], [-.26, .13], [-.21, .06]], s = new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x * r, y * r))); return s; };
    const bread = (r, d, z, paint) => put(new THREE.ExtrudeGeometry(slice(r), { depth: d, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1, curveSegments: 1 }), { at: [0, 0, z], paint });
    return { body: [put(hull([[W, .62, -.1], [W, .62, .38], [W * .95, 1.12, -.08], [W * .95, 1.12, .36]], .14), { paint: steel }), put(hull([[W + .02, .53, -.1], [W + .02, .53, .38]], .13), { paint: dark }),
      [.03, .25].map(z => put(box(.62, .02, .11), { at: [0, 1.256, z], paint: '#171a28' })),
      put(box(.05, .3, .07), { at: [.545, .92, .14], paint: dark }), put(hull([[0, 0, .04]], .06, { mirror: false }), { at: [.6, 1.03, .1], size: [1, 1, 1.2], paint: '#ff5a4a' }),
      // сзади полосы и вилка на проводе
      [.72, .84, .96].map((y, i) => put(hull([[.3 - i * .02, 0, 0]], .026, { detail: 3 }), { at: [0, y, .515], paint: ['#ff5a4a', '#ffb23e', '#fff3d6'][i] })),
      put(hose([[-.3, .62, .5], [-.5, .66, .66], [-.62, .9, .6], [-.6, 1.12, .62]], .028, 14, 6), { paint: '#2a2f45' }), put(hull([[-.6, 1.13, .62], [-.59, 1.2, .62]], .055, { mirror: false }), { paint: '#2a2f45' }),
      [-1, 1].map(s => put(tube(.012, .12, 6), { at: [-.59 + s * .03, 1.29, .62], paint: '#ffe7a8' })),
      eyes(.19, .98, -.225, .125, { side: .05 }), brows(.2, 1.18, -.225, .055, -.18, dark), smile(.72, -.25, .12, { wide: 1.9, t: .026 }), cheeks(.36, .82, -.21, .07)],
    arms: arms([.5, .82, .02], .065, '#7f8cab', '#ff5a4a', { fist: .1 }),
    extra: { count: 2, shape: [bread(1, .05, -.025, '#b9702f'), bread(.8, .075, -.0375, '#f6cf8c')],
    // тосты выскакивают по очереди, на кочках вылетают выше
    move: (set, s) => { for (let i = 0; i < 2; i++) {
      const t = (s.time * .55 + i * .5) % 1, hop = t < .3 ? Math.sin(t / .3 * PI) * .24 : 0; set(i, 0, 1.36 + hop + Math.max(0, s.bob) * 1.6, .03 + i * .22, 0, 0, s.side * .5 + hop * (i ? .7 : -.7), 1, 1, 1);
    } } } };
  },
  frog() {
    const skin = '#7ccb35', dark = '#4f9d27', belly = '#e9f3a4';
    return { body: [put(ball(24, 16), { at: [0, .78, .16], size: [.5, .38, .4], paint: skin }), put(ball(18, 12), { at: [0, .74, -.02], size: [.38, .3, .3], paint: belly }),
      put(ball(26, 16), { at: [0, 1.17, .08], size: [.61, .32, .43], paint: (x, y, z) => y < 1.1 && z < .1 ? belly : skin }),
      [[.2, 1.4, .3, .1], [-.22, 1.36, .34, .12], [0, 1.24, .49, .1], [.34, 1.18, .39, .09], [-.38, 1.14, .37, .07], [.16, .92, .52, .09], [-.18, .88, .52, .11]].map(([x, y, z, r]) => put(ball(10, 6), { at: [x, y, z], size: [r, r * .8, r * .6], paint: dark })),
      put(hose(Array.from({ length: 11 }, (_, i) => { const x = (i / 5 - 1) * .47, y = 1.09 + .13 * (x / .47) ** 2; return [x, y, .075 - .43 * Math.sqrt(1 - (x / .61) ** 2 - ((y - 1.17) / .32) ** 2)]; }), .021, 20, 6), { paint: '#2c5c18' }),
      [-1, 1].map(s => put(ball(6, 5), { at: [s * .07, 1.24, -.345], size: .022, paint: '#2c5c18' })), cheeks(.42, 1.12, -.23, .085, '#ff9f7a')],
    arms: arms([.42, .84, .02], .08, skin, '#a6e35a', { fist: .13 }),
    extra: { count: 2, shape: [put(ball(14, 10), { at: [0, 0, .02], size: [.19, .19, .18], paint: skin }), put(ball(14, 8), { at: [0, .01, -.05], size: [.155, .155, .15], paint: '#ffe45c' }),
      put(ball(10, 5), { at: [0, .01, -.17], size: [.1, .065, .045], paint: INK }), put(ball(6, 5), { at: [-.035, .045, -.205], size: .022, paint: WHITE })],
    move: (set, s) => { for (let i = 0; i < 2; i++) set(i, i ? .32 : -.32, 1.45 + s.bob * .5, .04, 0, (i ? -.12 : .12) - s.steer * .3, s.side * .4, 1, (1 + s.bob * .8) * (1 - s.blink * .8), 1); } } };
  },
  samovar() {
    const gold = '#eaa92c', deep = '#c17d18', pale = '#ffd66b', cup = '#fff8ea', red = '#e2413c';
    return { body: [put(vase([[0, 0], [.34, 0], [.36, .06], [.24, .12], [.2, .2], [.36, .32], [.46, .5], [.47, .66], [.4, .8], [.3, .86], [.31, .92], [.2, .95], [0, .95]], 22, 22), { at: [0, .42, .14], paint: (x, y) => y < .56 || y > 1.27 ? deep : gold }),
      [.8, 1.18].map((y, i) => put(donut(i ? .425 : .425, .024, 30, 6), { at: [0, y, .14], turn: [PI / 2, 0, 0], paint: pale })),
      [-1, 1].map(s => [put(donut(.15, .042, 18, 8), { at: [s * .56, 1.08, .14], size: [.85, 1.1, 1], paint: deep }), put(hull([[0, .06, 0]], .06, { mirror: false }), { at: [s * .68, 1.02, .14], paint: '#8a3d22' })]),
      // чайник на макушке
      put(vase([[0, 0], [.14, 0], [.23, .1], [.22, .2], [.12, .28], [0, .29]], 18, 12), { at: [0, 1.38, .14], paint: cup }), put(lathe([[.13, 0], [.1, .05], [0, .07]], 16), { at: [0, 1.65, .14], paint: red }), put(ball(10, 8), { at: [0, 1.75, .14], size: .042, paint: red }),
      put(hose([[.18, 1.45, .14], [.3, 1.48, .14], [.36, 1.64, .14]], .04, 8, 8), { paint: cup }), put(donut(.09, .025, 14, 6), { at: [-.26, 1.52, .14], paint: red }),
      [0, 1, 2, 3, 4, 5].map(i => put(ball(8, 6), { at: [Math.sin(i * PI / 3) * .225, 1.52, .14 + Math.cos(i * PI / 3) * .225], size: .042, paint: red })),
      // цветок на спине, кран вместо носа
      shift([petals(6, .1, [.075, .075, .03], red), put(ball(10, 8), { size: [.06, .06, .05], paint: '#fff0c0' }), [-1, 1].map(s => put(ball(8, 6), { at: [s * .2, -.06, -.02], turn: [0, 0, s * .5], size: [.1, .045, .025], paint: '#3f8f46' }))], [0, .99, .61], [.05, 0, 0]),
      eyes(.17, 1.06, -.29, .12), brows(.18, 1.25, -.25, .06, -.2, '#7a4310'), put(hose([[0, .93, -.3], [0, .94, -.46], [0, .86, -.5]], .045, 8, 8), { paint: pale }), put(tube(.02, .1, 8), { at: [0, 1.0, -.43], paint: deep }), put(hull([[.05, 0, 0]], .028, { detail: 3 }), { at: [0, 1.05, -.43], paint: red }),
      smile(.75, -.27, .1, { tip: .3, paint: '#6d3a0c' }), cheeks(.32, .92, -.22, .075, '#ff8a4a')],
    arms: arms([.4, .82, 0], .06, deep, pale, { fist: .1 }),
    extra: { count: 4, shape: [put(ball(10, 8), { size: .13, paint: '#ffffff' }), put(ball(8, 6), { at: [.1, .03, .02], size: .09, paint: '#ffffff' }), put(ball(8, 6), { at: [-.09, -.02, .03], size: .085, paint: '#ffffff' })],
    move: (set, s) => { for (let i = 0; i < 4; i++) { const t = (s.time * .7 + i / 4) % 1, k = Math.sin(Math.min(1, t * 1.15) * PI) * (.45 + t * .7); set(i, .36 + t * .12 + s.side * t, 1.68 + t * .55, .14 + t * .5, 0, i + t * 2, 0, k, k, k); } } } };
  },
  penguin() {
    const coat = '#2f3f6b', white = '#fdfbf4', beak = '#ff9d2e', wool = '#f2483f';
    return { body: [put(vase([[0, 0], [.36, .02], [.47, .2], [.47, .42], [.4, .66], [.36, .82], [.3, .98], [.16, 1.08], [0, 1.1]], 26), { at: [0, .44, .14], paint: coat }),
      put(ball(20, 14), { at: [0, .8, -.06], size: [.35, .38, .35], paint: white }), [-1, 1].map(s => put(ball(16, 12), { at: [s * .13, 1.24, -.05], size: [.18, .2, .19], paint: white })),
      eyes(.13, 1.27, -.215, .082, { white: '#ffffff' }), put(new THREE.ConeGeometry(.1, .24, 12), { at: [0, 1.14, -.33], turn: [-PI / 2 - .12, 0, 0], size: [1.15, 1, .75], paint: beak }), cheeks(.24, 1.13, -.17, .06),
      put(donut(.36, .085, 26, 10), { at: [0, 1.0, .12], turn: [PI / 2 + .06, 0, 0], paint: '#ffc93c' }),
      // шапка с помпоном
      put(lathe([[.36, 0], [.365, .1], [.36, .13], [.36, .131], [.345, .19], [.31, .25], [.309, .251], [.25, .31], [.15, .365], [0, .39]], 22), { at: [0, 1.36, .15], turn: [.12, 0, 0], paint: wool }), put(donut(.335, .045, 24, 6), { at: [0, 1.53, .165], turn: [PI / 2 + .12, 0, 0], size: [1, 1, .9], paint: white }), put(donut(.345, .062, 24, 8), { at: [0, 1.38, .15], turn: [PI / 2 + .12, 0, 0], paint: white }),
      put(new THREE.IcosahedronGeometry(.125, 1), { at: [0, 1.82, .2], paint: white }), put(hull([[.1, .5, .56]], .1, { detail: 3 }), { paint: coat })],
    arms: arms([.44, .9, .06], .085, coat, coat, { fist: [.1, .13, .1] }),
    extra: { count: 6, shape: [put(hull([[.05, 0, 0], [.055, 0, .13]], .035, { detail: 2 }), { paint: (x, y, z) => z > .07 ? '#ff8b2e' : '#ffc93c' })],
    move: (set, s) => { for (let i = 0; i < 6; i++) { const k = i % 3, l = i < 3 ? 0 : 1, w = Math.sin(s.time * 9 - k * 1.2 + l * 2) * .045 * (k + .6); set(i, (l ? .2 : .06) + s.side * k * .16 + w, 1.0 + (l ? .04 : 0) - k * .035 + s.bob * k * .3 + w, .5 + k * .15, .15, (l ? .2 : -.1) + w * 3, 0, 1, 1, 1.1); } } } };
  },
  melon() {
    const cut = -.24, shell = ball(48, 20), p = shell.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) * .55 + .12 < cut) p.setZ(i, (cut - .12) / .55);
    shell.computeVertexNormals();
    const stripe = (x, y, z) => { const a = Math.atan2(x, z - .12); return Math.sin(a * 8 + Math.sin(y * 19) * .75) > .15 ? '#17673a' : '#6cc653'; };
    return { body: [put(shell, { at: [0, .97, .12], size: [.57, .53, .55], paint: stripe }), put(tube(.432, .02, 32), { at: [0, .97, cut - .008], turn: [PI / 2, 0, 0], size: [1.0, 1, .93], paint: '#eaf5c4' }), put(tube(.385, .02, 32, .37), { at: [0, .97, cut - .02], turn: [-PI / 2, 0, 0], size: [1, 1, .93], paint: '#ff4d57' }),
      eyes(.15, 1.05, cut - .05, .115, { side: .2 }), [[-.29, .86], [.3, .88], [-.2, .72], [.17, .7], [.02, 1.26], [-.24, 1.21], [.25, 1.2]].map(([x, y]) => put(ball(8, 6), { at: [x, y, cut - .03], turn: [0, 0, x], size: [.018, .034, .012], paint: '#2b1420' })),
      // рот до ушей с одним зубом
      put(new THREE.CircleGeometry(.14, 16, PI, PI), { at: [0, .88, cut - .036], turn: [0, PI, 0], paint: '#6b1326' }), put(box(.055, .05, .02), { at: [.035, .855, cut - .045], paint: WHITE })],
    arms: arms([.46, .84, 0], .075, '#2f8f4a', '#a9dd6b'),
    extra: { count: 1, shape: [put(hose([[0, -.04, 0], [0, .1, .01], [.07, .2, .02], [.17, .2, .02], [.17, .1, .02], [.1, .1, .02]], .032, 18, 7), { paint: '#8a9a3a' }), put(ball(12, 8), { at: [-.17, .1, 0], turn: [0, 0, -.4], size: [.17, .03, .1], paint: '#4fbf4a' }), put(ball(10, 8), { size: [.1, .04, .1], paint: '#8a9a3a' })],
    move: (set, s) => set(0, 0, 1.5, .12, .1, 0, s.side * 1.1, 1.2, 1.2 + s.bob, 1.2) } };
  },
  sock() {
    const red = '#ef5b50', cream = '#fff1d6', blue = '#2fa7a0', y0 = .44, stripe = (x, y) => y < .68 ? cream : Math.floor((y - .68) / .115) % 2 ? cream : red;
    const rows = Array.from({ length: 33 }, (_, i) => { const t = i / 32, y = t * .98; return [t > .82 ? .35 * Math.sqrt(Math.max(0, 1 - ((t - .82) / .18) ** 2 * .55)) : t < .22 ? .4 : .35 + .02 * Math.sin(t * 9), y]; });
    // Мысок: гнётся вбок от макушки, у него своя пружина
    const toe = hose([[0, -.12, 0], [.02, .06, 0], [-.1, .24, 0], [-.32, .3, 0], [-.5, .2, 0]], .245, 18, 12), q = toe.attributes.position, u = toe.attributes.uv;
    return { body: [put(lathe(rows, 22), { at: [0, y0, .14], paint: stripe }), put(ribs(lathe([[.38, 0], [.42, .02], [.42, .22], [.38, .25]], 45), 15, .035), { at: [0, y0, .14], paint: cream }),
      // пятка и заплатка сзади
      put(ball(16, 12), { at: [0, .98, .36], size: [.25, .25, .19], paint: blue }), [-1, 1].flatMap(s => [-1, 0, 1].map(i => put(box(.075, .016, .016), { at: [s * .235, .98 + i * .11, .47 - Math.abs(i) * .025], turn: [0, s * .8, i * .3 * s], paint: cream }))),
      eye(-.14, 1.12, -.2, .14, { side: .1 }), eye(.16, 1.14, -.185, .1, { side: -.1 }), brows(.16, 1.33, -.17, .05, -.3, '#8d2430'),
      put(ball(16, 10), { at: [0, .9, -.2], size: [.15, .075, .06], paint: '#8d2430' }), put(ball(10, 8), { at: [.02, .87, -.245], size: [.075, .04, .03], paint: '#ff9aa0' })],
    arms: arms([.33, .84, .04], .075, red, blue, { fist: .115 }),
    extra: { count: 1, shape: [put(toe, { paint: '#fff' })].map(g => { const c = new THREE.Color(); for (let i = 0; i < q.count; i++) { const t = u.getX(i); c.set(t > .74 ? blue : Math.floor(t * 9) % 2 ? cream : red); g.attributes.color.setXYZ(i, c.r, c.g, c.b); } return g; })
      .concat(put(ball(14, 10), { at: [-.5, .2, 0], turn: [0, 0, .5], size: [.25, .245, .245], paint: blue })),
    move: (set, s) => set(0, 0, 1.34, .14, 0, 0, s.side * 1.1 + Math.sin(s.time * 3) * .04, 1, 1 + s.bob * .9, 1) } };
  },
};
const made = new Map();
// Готовые сетки гонщика, каждая один раз на всю игру. У бойцов ещё decals (надписи, сетка с uv) и kit (чем отличается карт). Склеить тело с картом: join([...parts], FULL)
export function driver(id) {
  if (!MAKE[id] && !HERO[id]) id = 'pelmen';
  if (!made.has(id)) {
    const m = HERO[id]?.() ?? MAKE[id]();
    made.set(id, { id, hero: false, decals: null, kit: null, ...m, parts: (m.parts ?? m.body).flat(9), arms: m.arms.flat(9), extra: { ...m.extra, shape: join(m.extra.shape) } });
  }
  return made.get(id);
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
// Место одной копии в InstancedMesh, без выделения памяти
export function place(mesh, i, x, y, z, rx, ry, rz, sx, sy, sz, order = 'YXZ') {
  mesh.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, order)), S.set(sx, sy, sz))); mesh.instanceMatrix.needsUpdate = true;
}
