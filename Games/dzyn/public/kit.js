// Мелочи для 3D: случайность, рисованные текстуры, склейка деталей в одну сетку (меньше вызовов отрисовки)
import * as T from './lib/three.js';

export const TAU = Math.PI * 2;
export const ease = (dt, t) => 1 - Math.exp(-dt / t), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), rand = (a, b) => a + Math.random() * (b - a);
export const std = (color, roughness = .5, more) => new T.MeshStandardMaterial({ color, roughness, ...more });
export const mesh = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m; };
export function paint(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}

// Склад деталей: add(форма, цвет, место, поворот, размер), потом build() отдаёт одну сетку с цветами в вершинах
const dummy = new T.Object3D(), tint = new T.Color();
export function parts() {
  const list = [];
  return {
    add(geo, color, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0], size = 1) {
      dummy.position.set(x, y, z); dummy.rotation.set(rx, ry, rz); if (Array.isArray(size)) dummy.scale.set(...size); else dummy.scale.setScalar(size); dummy.updateMatrix();
      const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(dummy.matrix); list.push([g, tint.set(color).toArray()]); return this;
    },
    build() {
      const n = list.reduce((s, [g]) => s + g.attributes.position.count, 0), out = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2), color: new Float32Array(n * 3) }, geo = new T.BufferGeometry(); let at = 0;
      for (const [g, c] of list) { const k = g.attributes.position.count; for (const name of ['position', 'normal']) out[name].set(g.attributes[name].array, at * 3); out.uv.set(g.attributes.uv.array, at * 2); for (let i = 0; i < k; i++) out.color.set(c, (at + i) * 3); at += k; g.dispose(); }
      for (const [name, a] of Object.entries(out)) geo.setAttribute(name, new T.BufferAttribute(a, name === 'uv' ? 2 : 3)); return geo;
    },
  };
}

// Сочные цвета вместо киношных: оттенок напитка на экране такой же, как на бирке игрока (Khronos PBR Neutral)
T.ShaderChunk.tonemapping_pars_fragment = T.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure; float x = min( color.r, min( color.g, color.b ) ), offset = x < .08 ? x - 6.25 * x * x : .04; color -= offset;
  float peak = max( color.r, max( color.g, color.b ) ); if ( peak < .76 ) return color;
  float d = .24, p = 1. - d * d / ( peak + d - .76 ); color *= p / peak; return mix( color, vec3( p ), 1. - 1. / ( .15 * ( peak - p ) + 1. ) ); }`);

let soft; export const halo = () => soft ??= paint(64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.25, 'rgb(255 255 255 / .45)'); g.addColorStop(1, 'rgb(255 255 255 / 0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); // мягкое пятно для огней, дыма и теней

/* ---------- форма стола на видеокарте: та же edge() из numbers.js. Метки на столе обрезаются по ней и никогда не висят в воздухе ---------- */
export const CUT = { uTab: { value: new T.Matrix4() }, uShape: { value: new T.Vector4(0, 10, 0, 3) } }; // квадрат ли, радиус (у квадрата половина стороны), дыра, скругление
export const RIM = `uniform vec4 uShape;
float rimOut( vec2 p ) { if ( uShape.x < .5 ) return length( p ) - uShape.y; vec2 q = abs( p ) - uShape.y + uShape.w; return length( max( q, 0. ) ) + min( max( q.x, q.y ), 0. ) - uShape.w; }
float rim( vec2 p ) { return uShape.y <= 0. ? 1. : max( rimOut( p ), uShape.z > 0. ? uShape.z - length( p ) : -99. ); }`;
export function cut(mat, key = '', paintMap = '#include <map_fragment>', uniforms = {}, head = '') {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, CUT, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vTab; uniform mat4 uTab;').replace('#include <project_vertex>', '#include <project_vertex>\nvTab = ( uTab * modelMatrix * vec4( transformed, 1. ) ).xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vTab; ${RIM}\n${head}`).replace('#include <map_fragment>', `${paintMap}\nfloat past = rim( vTab ); diffuseColor.a *= clamp( .5 - past / max( fwidth( past ), .0001 ), 0., 1. );`);
  };
  mat.customProgramCacheKey = () => `cut${key}`; return mat;
}
