// Воздух: всё, что размазывает и преломляет готовую картинку. Один снимок кадра на всех, и снимается он, только если есть что размазать.
// Сетки кладут в air.scene, в материал подмешивают air.uniforms (grab, screen), а в кадр, когда эффект идёт, ставят air.want = true.
import * as T from './lib/three.js';

export const MIX = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor }; // цвет уже умножен на прозрачность: ноль в прозрачности значит чистый свет
export const SMEAR = `
uniform sampler2D grab; uniform vec2 screen; float dust(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 pick(vec2 at) { return texture2D(grab, clamp(at, 1. / screen, 1. - 1. / screen)).rgb; }
// Размазать вдоль way (в долях экрана): красное тянется дальше, синее отстаёт
vec3 smear(vec2 at, vec2 way, float split) { vec3 c = vec3(0.); float j = dust(gl_FragCoord.xy); for (int i = 0; i < 9; i++) { float t = (float(i) + j) / 9. - .5; c += vec3(pick(at + way * (t + split * .5)).r, pick(at + way * t).g, pick(at + way * (t - split * .5)).b); } return c / 9.; }`;

// twin: воздух другой половины экрана. Половины рисуются по очереди, поэтому снимок у них один на двоих
export function makeAir(renderer, twin = null) {
  const scene = new T.Scene(), size = new T.Vector2(), zero = new T.Vector2(), uniforms = twin?.uniforms ?? { grab: { value: null }, screen: { value: new T.Vector2(1, 1) } };
  return { scene, uniforms, want: false,
    // w, h: сколько точек занимает картинка, если она не во весь холст. Стоит она в его левом нижнем углу
    draw(camera, w = 0, h = 0) {
      if (!this.want) return; this.want = false; if (w) size.set(w, h); else renderer.getDrawingBufferSize(size); let copy = uniforms.grab.value; if (!copy || copy.image.width !== size.x || copy.image.height !== size.y) { copy?.dispose(); uniforms.grab.value = copy = snap(size.x, size.y); uniforms.screen.value.copy(size); }
      renderer.copyFramebufferToTexture(zero, copy); renderer.autoClear = false; renderer.render(scene, camera); renderer.autoClear = true;
    } };
}
function snap(w, h) { const t = new T.FramebufferTexture(w, h); t.minFilter = t.magFilter = T.LinearFilter; return t; }

// Вторую половину экрана с эффектами рисуем в том же левом углу, что и первую: эффекты считают точки от него. Готовую переносим направо
export function makeCarry(renderer) {
  const scene = new T.Scene(), camera = new T.Camera(), zero = new T.Vector2(), map = { value: null }, sheet = new T.BufferGeometry(); sheet.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mesh = new T.Mesh(sheet, new T.ShaderMaterial({ uniforms: { map }, vertexShader: 'varying vec2 at; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D map; varying vec2 at; void main() { gl_FragColor = texture2D(map, at); }', depthTest: false, depthWrite: false, toneMapped: false })); mesh.frustumCulled = false; scene.add(mesh);
  return (w, h, aim) => { if (map.value?.image.width !== w || map.value.image.height !== h) { map.value?.dispose(); map.value = snap(w, h); } renderer.copyFramebufferToTexture(zero, map.value); aim(); renderer.autoClear = false; renderer.render(scene, camera); renderer.autoClear = true; };
}
