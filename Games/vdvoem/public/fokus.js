// Лёгкое размытие вдали, как в макросъёмке: дед с рюмку ростом, и мир за ним мягкий. Чётко всё, докуда можно добежать и допрыгнуть, дальше мягче понемногу.
// Глубину кадра прочитать нельзя, не меняя renderer, поэтому делаем так: снимок кадра, потом поверх него листы на разном расстоянии. Видеокарта сама рисует лист только там, где вещи дальше него: край ближнего остаётся резким.
// Ближнее из размытия вырезано: иначе вокруг деда светился бы его же ореол. Игра сама не ускоряется, это только вид. Подробно: /mnt/project-files/vdvoem/daleko/README.md
import * as T from './lib/three.js';
import { sheer } from './dal.js';

export const FOKUS = { on: true, from: 14, to: 50, soft: 2, sheets: 6, places: new Set(['zal', 'chas', 'pogreb']) }; // from: за сколько клеток за дедом начинается, to: где уже в полную силу, soft: насколько мягко (2: пятно около 1/100 высоты экрана), places: в каких местах игры
const VERT = 'varying vec2 at; uniform float deep; void main() { at = position.xy * .5 + .5; gl_Position = vec4(position.xy, deep, 1.); }';

export function makeFokus(renderer) {
  const scene = new T.Scene(), flat = new T.Camera(), zero = new T.Vector2(), v4 = new T.Vector4(), sheet = new T.BufferGeometry(); sheet.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const mat = (frag, uniforms, more = {}) => new T.ShaderMaterial({ uniforms: { deep: { value: 0 }, ...uniforms }, vertexShader: VERT, fragmentShader: `varying vec2 at; ${frag}`, depthWrite: false, depthTest: false, toneMapped: false, ...more });
  const shot = { value: null }, cut = { value: null }, a = { value: null }, b = { value: null }, dot = { value: new T.Vector2() }, half = { value: new T.Vector2() };
  const black = mat('void main() { gl_FragColor = vec4(0., 0., 0., 1.); }', {}, { depthTest: true, depthFunc: T.GreaterDepth });
  // Вчетверо меньше по каждой стороне: из вырезанного снимка берём только дальнее, в прозрачность кладём, сколько его тут
  const down = mat('uniform sampler2D cut; uniform vec2 dot_; void main() { vec4 s = vec4(0.); for (int i = 0; i < 4; i++) for (int j = 0; j < 4; j++) { vec3 c = texture2D(cut, at + (vec2(float(i), float(j)) - 1.5) * dot_).rgb; float w = step(.012, max(c.r, max(c.g, c.b))); s += vec4(c * w, w); } gl_FragColor = s / 16.; }', { cut, dot_: dot });
  const soft = mat('uniform sampler2D a; uniform vec2 dot_; void main() { vec4 s = texture2D(a, at) * .2; for (int i = 0; i < 8; i++) { float k = float(i) * .7854, r = i / 2 * 2 == i ? 1.3 : 2.1; s += texture2D(a, at + vec2(cos(k), sin(k)) * r * dot_) * .1; } gl_FragColor = s; }', { a, dot_: half });
  const back = mat('uniform sampler2D shot; void main() { gl_FragColor = vec4(texture2D(shot, at).rgb, 1.); }', { shot });
  const list = Array.from({ length: FOKUS.sheets }, (_, i) => mat('uniform sampler2D b; uniform float k; void main() { vec4 c = texture2D(b, at); gl_FragColor = vec4(c.rgb / max(c.a, .001), k * smoothstep(.04, .5, c.a)); }', { b, k: { value: 0 } }, { depthTest: true, depthFunc: T.LessDepth, transparent: true }));
  const quad = (m, order) => { const q = new T.Mesh(sheet, m); q.frustumCulled = false; q.renderOrder = order; q.visible = false; scene.add(q); return q; }, B = quad(black, 0), D = quad(down, 0), S = quad(soft, 0), R = quad(back, 0), L = list.map((m, i) => quad(m, 1 + i)), all = [B, D, S, R, ...L];
  const show = (...q) => { for (const m of all) m.visible = q.includes(m); renderer.render(scene, flat); }, snap = (u, w, h) => { if (u.value?.image.width !== w || u.value.image.height !== h) { u.value?.dispose(); u.value = new T.FramebufferTexture(w, h); u.value.minFilter = u.value.magFilter = T.LinearFilter; } }, small = (u, w, h) => { u.rt ??= new T.WebGLRenderTarget(w, h, { depthBuffer: false }); if (u.rt.width !== w || u.rt.height !== h) u.rt.setSize(w, h); u.value = u.rt.texture; };
  // Стекло глубины не пишет, и ближняя бутылка размылась бы вместе с тем, что за ней. Поэтому перед снимком дописываем её глубину, без цвета
  const clear = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide }), glassy = new T.Group(), twins = new Map(), seen = m => { for (let q = m; q; q = q.parent) if (!q.visible) return false; return true; }; scene.add(glassy); glassy.visible = false;
  const glasses = () => { for (const m of sheer) if (!twins.has(m)) { const q = new T.Mesh(m.geometry, clear); q.matrixAutoUpdate = false; q.onBeforeRender = () => m.geometry.setDrawRange(0, Infinity); glassy.add(q); twins.set(m, q); } return twins; };
  let warm = 6, total = 60; // первые кадры рисуем всегда, и обязательно вместе со стеклом: видеокарта всё готовит до игры
  // camera: чем сняли. far: сколько от камеры до деда. own: у каждой половины своё, power: 0…1, сила сейчас. want: нужна ли она. Рисует туда же, где стоит картинка
  return function draw(camera, far, own, want, dt) {
    own.power = (own.power ?? 0) + ((want && FOKUS.on ? 1 : 0) - (own.power ?? 0)) * (1 - Math.exp(-dt * (want ? 3 : 22))); if (own.power < .02 && !want) own.power = 0; const forced = warm > 0 && total > 0; if (!own.power && !forced) return false; if (forced) { total--; if (!sheer.length || sheer.some(seen)) warm--; }
    renderer.getCurrentViewport(v4); const w = v4.z, h = v4.w, x = v4.x, qw = Math.max(1, Math.round(w / 4)), qh = Math.max(1, Math.round(h / 4)), P = camera.projectionMatrix.elements, deep = d => (P[10] * -d + P[14]) / d; snap(shot, w, h); snap(cut, w, h); small(a, qw, qh); small(b, qw, qh); dot.value.set(1 / w, 1 / h); half.value.set(FOKUS.soft * .0021 * h / w, FOKUS.soft * .0021);
    const clean = renderer.autoClear, shadow = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; zero.set(x, v4.y);
    renderer.copyFramebufferToTexture(zero, shot.value); if (sheer.length) { glassy.visible = true; for (const m of all) m.visible = false; for (const [real, q] of glasses()) { q.visible = seen(real); if (q.visible) q.matrix.copy(real.matrixWorld); } renderer.render(scene, camera); glassy.visible = false; } black.uniforms.deep.value = deep(far + FOKUS.from * .8); show(B); renderer.copyFramebufferToTexture(zero, cut.value);
    renderer.setRenderTarget(a.rt); show(D); renderer.setRenderTarget(b.rt); show(S); renderer.setRenderTarget(null);
    // Листы складываются: каждый следующий добавляет столько, чтобы вместе вышла нужная доля
    let sum = 0; const n = list.length; list.forEach((m, i) => { const t = i / (n - 1), d = far + FOKUS.from + (FOKUS.to - FOKUS.from) * t, goal = own.power * (.16 + .8 * t); m.uniforms.deep.value = deep(d); m.uniforms.k.value = 1 - (1 - goal) / (1 - sum); sum = goal; });
    show(R, ...L); renderer.autoClear = clean; renderer.shadowMap.autoUpdate = shadow; return true;
  };
}
