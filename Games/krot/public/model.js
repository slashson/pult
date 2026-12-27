// Лепим мир из простых форм. Части одной детали склеиваются в одну сетку, а цвет, блеск и свечение лежат прямо в вершинах: вся шахта рисуется одним материалом.
import * as T from './lib/three.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';

export { T };
export const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); }, mix = (a, b, k) => a + (b - a) * k;
export const ease = (dt, time) => 1 - Math.exp(-dt / time);                                  // доля пути за кадр при плавном догоне
export const spring = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.cos(u * Math.PI * 1.5) * Math.exp(-u * 3.6); // выскочить чуть дальше и вернуться
// Повторяемая случайность для картинки: мир у всех партий один и тот же
export const dice = seed => () => { seed = seed + 0x6d2b79f5 | 0; let x = Math.imul(seed ^ seed >>> 15, 1 | seed); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };

export const mood = { calm: false }; // просили меньше движения. Настройку могут переключить посреди партии, поэтому её читают каждый кадр

/* ---------- шум ---------- */
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = smooth(x - i), v = smooth(y - j), w = smooth(z - k), at = (a, b, c) => hash(i + a, j + b, k + c);
  return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w);
}
export const layers = (x, y, z, n = 4) => { let sum = 0, power = .5; for (let i = 0; i < n; i++) { sum += noise(x, y, z) * power; x = x * 2.03 + 17; y = y * 2.03 + 5; z = z * 2.03 + 9; power *= .5; } return sum; };

/* ---------- формы ---------- */
const forms = new Map(), form = (key, make) => { if (!forms.has(key)) forms.set(key, make()); return forms.get(key); };
const shapes = {
  ball: (n = 22) => form(`b${n}`, () => new T.SphereGeometry(1, n, Math.round(n * .7))),
  dome: (n = 28) => form(`d${n}`, () => new T.SphereGeometry(1, n, 12, 0, TAU, 0, Math.PI / 2)),
  box: r => r ? form(`x${r}`, () => new RoundedBoxGeometry(1, 1, 1, 2, r)) : form('x', () => new T.BoxGeometry()),
  slab: (w, h, d, r) => form(['s', w, h, d, r].join(), () => new RoundedBoxGeometry(w, h, d, 3, r)),
  tube: (top, base, n = 18, open = false) => form(['t', top, base, n, open].join(), () => new T.CylinderGeometry(top, base, 1, n, 1, open)),
  hoop: (thick, n = 32, arc = TAU) => form(['h', thick, n, arc].join(), () => new T.TorusGeometry(1, thick, 9, n, arc)),
  pill: (r, h) => form(['p', r, h].join(), () => new T.CapsuleGeometry(r, h, 5, 14)),
  lathe: (points, n = 26) => form(`l${n}${points}`, () => new T.LatheGeometry(points.map(([x, y]) => new T.Vector2(x, y)), n)),
};

const M = new T.Matrix4(), N = new T.Matrix3(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), V = new T.Vector3(), UP = new T.Vector3(0, 1, 0), C = new T.Color();

// Одна склеенная деталь. at: [x, y, z], size: число или [x, y, z], turn: [x, y, z] в радианах, look: { shine: шероховатость, metal, glow: сколько светится сама }
export class Part {
  pos = []; nor = []; col = []; surf = []; idx = [];
  add(geometry, color, at = [0, 0, 0], size = 1, turn, { shine = .62, metal = 0, glow = 0 } = {}, matrix) {
    const p = geometry.attributes.position, n = geometry.attributes.normal, from = this.pos.length / 3;
    if (!matrix) { P.set(...at); if (Array.isArray(size)) S.set(...size); else S.setScalar(size); Q.setFromEuler(turn ? E.set(...turn) : E.set(0, 0, 0)); matrix = M.compose(P, Q, S); }
    N.getNormalMatrix(matrix); const flip = matrix.determinant() < 0; C.set(color);
    for (let i = 0; i < p.count; i++) {
      V.fromBufferAttribute(p, i).applyMatrix4(matrix); this.pos.push(V.x, V.y, V.z); V.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); this.nor.push(V.x, V.y, V.z);
      this.col.push(C.r, C.g, C.b); this.surf.push(shine, metal, glow);
    }
    const index = geometry.index ? geometry.index.array : Array.from({ length: p.count }, (_, i) => i);
    for (let i = 0; i < index.length; i += 3) this.idx.push(from + index[i], from + index[i + (flip ? 2 : 1)], from + index[i + (flip ? 1 : 2)]);
    return this;
  }
  box(color, at, size, r = 0, turn, look) { return r ? this.add(shapes.slab(...size, r), color, at, 1, turn, look) : this.add(shapes.box(), color, at, size, turn, look); }
  ball(color, at, size, turn, look, n) { return this.add(shapes.ball(n), color, at, size, turn, look); }
  dome(color, at, size, turn, look) { return this.add(shapes.dome(), color, at, size, turn, look); }
  tube(color, at, top, base, h, turn, look, n) { return this.add(shapes.tube(top, base, n), color, at, [1, h, 1], turn, look); }
  hoop(color, at, r, thick, turn, look, arc) { return this.add(shapes.hoop(thick / r, 32, arc), color, at, r, turn, look); }
  pill(color, at, r, h, turn, look) { return this.add(shapes.pill(r, h), color, at, 1, turn, look); }
  // Палка от точки до точки
  rod(color, a, b, r, look, n = 10) {
    V.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = V.length(); Q.setFromUnitVectors(UP, V.normalize());
    return this.add(shapes.tube(1, 1, n), color, 0, 0, 0, look, new T.Matrix4().compose(P.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q, S.set(r, len, r)));
  }
  geometry() {
    const g = new T.BufferGeometry(), set = (name, list, n) => g.setAttribute(name, new T.Float32BufferAttribute(list, n));
    set('position', this.pos, 3); set('normal', this.nor, 3); set('color', this.col, 3); set('surf', this.surf, 3); g.setIndex(this.idx); return g;
  }
  mesh(material = clay, cast = true) { const m = new T.Mesh(this.geometry(), material); m.castShadow = cast; m.receiveShadow = true; return m; }
}
export const part = (build, material, cast) => { const p = new Part(); build(p); return p.mesh(material, cast); };

/* ---------- один материал на всё ---------- */
// soot: насколько человек в саже, 0…1. Стёкла очков и фонарь протёрты: по ним видно, куда человек смотрит. dark: общее затемнение (ночь, развязка).
const SOOT = `
  float sh(vec3 p){return fract(sin(dot(p,vec3(41.3,289.1,97.7)))*43758.5);}
  float sn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(sh(i),sh(i+vec3(1,0,0)),f.x),mix(sh(i+vec3(0,1,0)),sh(i+vec3(1,1,0)),f.x),f.y),mix(mix(sh(i+vec3(0,0,1)),sh(i+vec3(1,0,1)),f.x),mix(sh(i+vec3(0,1,1)),sh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
export function clayWith(extra = {}) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, ...extra.base }); m.uniforms = { soot: { value: 0 }, glowing: { value: 1 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, m.uniforms);
    s.vertexShader = `attribute vec3 surf;varying vec3 vSurf;varying vec3 vOwn;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf=surf;vOwn=position;')}`;
    s.fragmentShader = `varying vec3 vSurf;varying vec3 vOwn;uniform float soot,glowing;${SOOT}\n${s.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat dirt=0.;if(soot>.01){dirt=smoothstep(.66-soot*.5,.72-soot*.46,sn(vOwn*6.5+3.)*.72+sn(vOwn*19.)*.28)*min(1.,soot*4.)*(1.-step(.25,vSurf.z));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.01,.012),dirt*.94);}')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(vSurf.x,.95,dirt);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vSurf.y*(1.-dirt);')
      .replace('#include <emissivemap_fragment>', `vec3 side=normalize(normal);float facet=.42+.95*clamp(dot(side,vec3(-.42,.66,.62)),0.,1.)+.5*pow(1.-abs(side.z),3.);totalEmissiveRadiance+=diffuseColor.rgb*vSurf.z*glowing*facet;`)}`; // светится не ровно, а гранями: иначе кристаллы плоские
  };
  return m;
}
export const clay = clayWith();

/* ---------- картинки, которые рисуем сами ---------- */
export function texture(draw, w = 256, h = w, srgb = true) {
  const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; draw(canvas.getContext('2d'), w, h);
  const map = new T.CanvasTexture(canvas); if (srgb) map.colorSpace = T.SRGBColorSpace; map.anisotropy = 4; return map;
}
const halo = soft => form(`halo${soft}`, () => texture((c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [at, a] of soft ? [[0, 1], [.08, .7], [.18, .38], [.32, .16], [.5, .055], [.72, .012], [1, 0]] : [[0, 1], [.55, .75], [1, 0]]) g.addColorStop(at, `rgba(255,255,255,${a})`); c.fillStyle = g; c.fillRect(0, 0, w, w); }, 128));
// Световой ореол и мягкая тень-пятно
export function glow(color, size, opacity = .6, power = 1) {
  const s = new T.Sprite(new T.SpriteMaterial({ map: halo(true), color: new T.Color(color).multiplyScalar(power), transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending })); s.scale.setScalar(size); return s;
}
export function blot(w, d, opacity = .55) {
  const m = new T.Mesh(form('plane', () => new T.PlaneGeometry()), new T.MeshBasicMaterial({ map: halo(false), color: 0x0c0204, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1); return m;
}
export const plane = () => form('plane', () => new T.PlaneGeometry()), put = (parent, child, x = 0, y = 0, z = 0) => { child.position.set(x, y, z); parent.add(child); return child; }, group = (parent, x, y, z) => put(parent, new T.Group(), x, y, z);
