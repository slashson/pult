// Обработка кадра: отражение в мокром асфальте, свечение, цвет. Четыре ступени качества, скорость игры от них не зависит.
import { T, clamp } from './model.js';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const pass = (fragmentShader, uniforms,
  extra) => new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
const image = () => ({ value: null }), pair = () => ({ value: new T.Vector2() });

// Что светится: только яркое, мягким порогом
const bright = pass(`varying vec2 v;uniform sampler2D map;uniform vec2 px;
  vec3 tap(vec2 o){vec3 c=min(texture2D(map,v+o*px).rgb,vec3(9.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(.95,2.4,l);}
  void main(){gl_FragColor=vec4((tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.25,1.);}`, { map: image(), px: pair() });
const down = pass(`
  varying vec2 v;uniform sampler2D map;uniform vec2 px;void main(){vec3 c=texture2D(map,v).rgb*4.;
  c+=texture2D(map, v+px*vec2(-1.5,-1.5)).rgb+texture2D(map, v+px*vec2(1.5,-1.5)).rgb+texture2D(map, v+px*vec2(-1.5,1.5)).rgb+texture2D(map,
    v+px*vec2(1.5,1.5)).rgb;gl_FragColor=vec4(c/8., 1.);}`, { map: image(), px: pair() });
const up = pass(`
  varying vec2 v;uniform sampler2D map;uniform vec2 px;void main(){vec3 c=texture2D(map,v).rgb*4.;
  c+=2.*(texture2D(map, v+px*vec2(-1.,0.)).rgb+texture2D(map, v+px*vec2(1.,0.)).rgb+texture2D(map, v+px*vec2(0.,1.)).rgb+texture2D(map,
    v+px*vec2(0.,-1.)).rgb);
  c+=texture2D(map, v+px*vec2(-1.,-1.)).rgb+texture2D(map, v+px*vec2(1.,-1.)).rgb+texture2D(map, v+px*vec2(-1.,1.)).rgb+texture2D(map,
    v+px).rgb;gl_FragColor=vec4(c/16., 1.);}`, { map: image(), px: pair() }, { blending: T.AdditiveBlending, transparent: true });
const final = pass(`varying vec2 v;uniform sampler2D map,glow;uniform float blur,glare,seed,dark;uniform vec2 at;uniform vec3 shade,tint;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  vec3 curve(vec3 x){const float a=.55;vec3 k=(x-a)/(1.-a);return mix(x,a+(1.-a)*tanh(k),step(a,x));}
  void main(){
    vec2 d=v-at;vec3 c;
    // скорость смазывает только бока, середина с машинами всегда резкая
    float run=blur*smoothstep(.2,.52,abs(d.x));
    if(run>.002){c=vec3(0.);float j=hash(gl_FragCoord.xy);for(int i=0;i<8;i++){float k=1.-run*(float(i)+j)/8.;c+=texture2D(map,at+d*k).rgb;}c/=8.;}
    else c=texture2D(map,v).rgb;
    c+=texture2D(glow,v).rgb*glare;
    float r=length((v-vec2(.5,.46))*vec2(1.15,1.));c*=mix(1.,.42,smoothstep(.34,.88,r))*(1.-dark);
    float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.14);c=mix(c*shade,c*tint,smoothstep(0.,.65,l));
    c=curve(max(c,0.));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
    c=mix(c,c*c*(3.-2.*c),.18)+(hash(gl_FragCoord.xy+.5)-.5)*.022;gl_FragColor=vec4(c,1.);
  }`, {
  map: image(), glow: image(), blur: { value: 0 }, glare: { value: .7 }, seed: { value: 0 }, dark: { value: 0 },
  at: { value: new T.Vector2(.5, .5) }, shade: { value: new T.Vector3(1, 1, 1) }, tint: { value: new T.Vector3(1, 1, 1) },
});
export const lens = final.uniforms;

// Отражение: снимок сцены глазами камеры из-под дороги. Дорога и вода читают его через эти общие поля.
export const mirror = { wetMap: { value: null }, wetMatrix: { value: new T.Matrix4() }, wetPower: { value: 0 } };
export const NO_MIRROR = 1; // слой вещей, которых в отражении нет: сама дорога, вода, дым

// width: сколько точек по ширине самое большее, smoothing: сглаживание краёв, wet: доля размера отражения, glow: сколько ступеней свечения
export const LEVELS = [{ width: 960, smoothing: 0, wet: 0, glow: 0 }, { width: 1280, smoothing: 0, wet: .25, glow: 4 },
  { width: 1600, smoothing: 2, wet: .34, glow: 5 }, { width: 1920, smoothing: 4, wet: .5, glow: 6 }];

export function pipeline(renderer) {
  const float = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  const eye = new T.PerspectiveCamera(), plane = new T.Plane(), clip = new T.Vector4(), q = new T.Vector4(), up3 = new T.Vector3(0, 1, 0),
    spot = new T.Vector3(0, .02, 0), bx = new T.Vector3(), by = new T.Vector3(), bz = new T.Vector3();
  let main = null, wet = null, chain = [], level = 3;
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(quad, flat); };
  const type = float ? T.HalfFloatType : T.UnsignedByteType,
    target = (w, h, extra) => new T.WebGLRenderTarget(Math.max(2, Math.round(w)), Math.max(2, Math.round(h)), { type, ...extra });
  eye.layers.set(0);

  function reflect(scene, camera) {
    if (!wet) return;
    // Зеркалим оси камеры относительно дороги. Вертикаль снимка переворачивается, это учтено в wetMatrix.
    camera.matrixWorld.extractBasis(bx, by, bz); bx.y = -bx.y; by.set(-by.x, by.y, -by.z); bz.y = -bz.y;
    eye.matrixAutoUpdate = false;
    eye.matrix.makeBasis(bx, by, bz).setPosition(camera.position.x, -camera.position.y, camera.position.z);
    eye.matrixWorld.copy(eye.matrix); eye.matrixWorldInverse.copy(eye.matrixWorld).invert(); eye.matrixWorldAutoUpdate = false;
    eye.projectionMatrix.copy(camera.projectionMatrix);
    mirror.wetMatrix.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
    // Всё, что ниже дороги, срезаем ближней плоскостью
    plane.setFromNormalAndCoplanarPoint(up3, spot).applyMatrix4(eye.matrixWorldInverse);
    clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
    const e = eye.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    renderer.setRenderTarget(wet); renderer.render(scene, eye);
  }
  return {
    get level() { return level; },
    resize(w, h, next) {
      main?.dispose(); wet?.dispose(); chain.forEach(t => t.dispose()); main = wet = null; chain = []; level = next;
      const { smoothing, wet: part, glow } = LEVELS[level];
      main = target(w, h, { samples: smoothing });
      if (part) { wet = target(w * part, h * part, { samples: level > 2 ? 2 : 0 }); mirror.wetMap.value = wet.texture; }
      mirror.wetPower.value = part ? 1 : 0;
      for (let i = 1; i <= glow; i++) chain.push(target(w / 2 ** i, h / 2 ** i, { depthBuffer: false }));
    },
    render(scene, camera) {
      camera.updateMatrixWorld(); camera.layers.enable(NO_MIRROR); reflect(scene, camera);
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      const auto = renderer.autoClear;
      if (chain.length) {
        bright.uniforms.map.value = main.texture; bright.uniforms.px.value.set(1 / main.width, 1 / main.height); draw(bright, chain[0]);
        for (let i = 1; i < chain.length; i++) {
          down.uniforms.map.value = chain[i - 1].texture;
          down.uniforms.px.value.set(1 / chain[i - 1].width, 1 / chain[i - 1].height); draw(down, chain[i]);
        }
        renderer.autoClear = false;
        for (let i = chain.length - 1; i > 0; i--) {
          up.uniforms.map.value = chain[i].texture; up.uniforms.px.value.set(1 / chain[i].width, 1 / chain[i].height); draw(up, chain[i - 1]);
        }
      }
      lens.map.value = main.texture; lens.glow.value = chain[0]?.texture ?? null; lens.glare.value = chain.length ? .7 : 0;
      lens.seed.value = (lens.seed.value + .37) % 17; lens.blur.value = clamp(lens.blur.value, 0, .3);
      draw(final, null); renderer.autoClear = auto;
    },
  };
}
