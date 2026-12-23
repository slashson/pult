// Общие мелочи трёхмерной сцены: краски, фигуры, ореолы и шум для шейдеров.
import * as T from './lib/three.js';
export { T };

export const PI = Math.PI, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
export const smooth = x => { const u = clamp(x); return u * u * (3 - 2 * u); }, out = x => 1 - (1 - clamp(x)) ** 3;
export const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
// Всплывает, чуть перелетает и встаёт на место
export const pop = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.cos(u * PI * 1.5) * Math.exp(-u * 3.6);
// Плавно тянет к цели и не зависит от частоты кадров
export const chase = (from, to, speed, dt) => to + (from - to) * Math.exp(-speed * dt);

const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
export const paint = (color, rough = .5, metal = .05, more) => typeof color === 'object' ? color : once(`p${[color, rough, metal]}${more ? JSON.stringify(more) : ''}`, () => new T.MeshStandardMaterial({ color, roughness: rough, metalness: metal, ...more }));
export const lit = (color, power = 1.6) => once(`l${color}/${power}`, () => new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power) }));

export function add(root, item, x = 0, y = 0, z = 0) { item.position.set(x, y, z); root.add(item); return item; }
export const group = (root, ...p) => add(root, new T.Group(), ...p);
export const mesh = (root, geometry, color, ...p) => add(root, new T.Mesh(geometry, paint(color)), ...p);
export function box(root, color, x, y, z, w, h, d) { const m = mesh(root, once('box', () => new T.BoxGeometry()), color, x, y, z); m.scale.set(w, h, d); return m; }
export function ball(root, color, x, y, z, w, h = w, d = w) { const m = mesh(root, once('ball', () => new T.SphereGeometry(1, 28, 20)), color, x, y, z); m.scale.set(w, h, d); return m; }
export const tube = (root, color, x, y, z, r, h, base = r, n = 28) => mesh(root, once(`t${[r, h, base, n]}`, () => new T.CylinderGeometry(r, base, h, n)), color, x, y, z);
export const hoop = (root, color, x, y, z, r, thick, arc = PI * 2) => mesh(root, once(`h${[r, thick, arc]}`, () => new T.TorusGeometry(r, thick, 10, 44, arc)), color, x, y, z);
export const pill = (root, color, x, y, z, r, h) => mesh(root, once(`c${[r, h]}`, () => new T.CapsuleGeometry(r, h, 8, 24)), color, x, y, z);
export function rod(root, color, a, b, r) {
  const from = new T.Vector3(...a), to = new T.Vector3(...b), d = to.clone().sub(from), m = tube(root, color, 0, 0, 0, r, 1, r, 10);
  m.position.copy(from).addScaledVector(d, .5); m.scale.y = d.length(); m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); return m;
}

export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d', { willReadFrequently: false }), w, h); return c; }
export function texture(w, h, draw, srgb = true) { const t = new T.CanvasTexture(canvas(w, h, draw)); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; }
const halo = () => once('halo', () => texture(128, 128, (c, w) => { const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); for (const [at, a] of [[0, 1], [.12, .62], [.3, .24], [.6, .06], [1, 0]]) g.addColorStop(at, `rgb(255 255 255 / ${a})`); c.fillStyle = g; c.fillRect(0, 0, w, w); }));
export function glow(root, color, x, y, z, size, power = 1) {
  const s = add(root, new T.Sprite(new T.SpriteMaterial({ map: halo(), color: new T.Color(color).multiplyScalar(power), transparent: true, depthWrite: false, blending: T.AdditiveBlending })), x, y, z);
  s.scale.setScalar(size); s.tint = new T.Color(color); return s;
}

export const NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float noise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
const mat3 TURN=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
float fbm(vec3 p,int n){float s=0.,a=.5;for(int i=0;i<8;i++){if(i>=n)break;s+=a*noise(p);p=TURN*p*2.03+1.7;a*=.5;}return s;}
`;
