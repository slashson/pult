// Последняя обработка кадра: свечение неона, виньетка, цвет. И отражение в мокром полу.
import * as T from './lib/three.js';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)),
  flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
quad.frustumCulled = false;
const vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
  V2 = () => ({ value: new T.Vector2() });
const shader = (fragmentShader, uniforms, extra) =>
  new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
const bright = shader(
  `varying vec2 v;uniform sampler2D map;uniform vec2 px;
vec3 tap(vec2 o){vec3 c=min(texture2D(map,v+o*px).rgb,vec3(5.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(.5,1.3,l);}
void main(){gl_FragColor=vec4((tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.25,1.);}`,
  { map: { value: null }, px: V2() }
);
const down = shader(
  `varying vec2 v;uniform sampler2D map;uniform vec2 px;
void main(){vec3 c=texture2D(map,v).rgb*4.;c+=texture2D(map,v+px*vec2(-1.5,-1.5)).rgb+texture2D(map,v+px*vec2(1.5,-1.5)).rgb+texture2D(map,v+px*vec2(-1.5,1.5)).rgb+texture2D(map,v+px*vec2(1.5,1.5)).rgb;gl_FragColor=vec4(c/8.,1.);}`,
  { map: { value: null }, px: V2() }
);
const up = shader(
  `varying vec2 v;uniform sampler2D map;uniform vec2 px;
void main(){vec3 c=texture2D(map,v).rgb*4.;c+=2.*(texture2D(map,v+px*vec2(-1.,0.)).rgb+texture2D(map,v+px*vec2(1.,0.)).rgb+texture2D(map,v+px*vec2(0.,1.)).rgb+texture2D(map,v+px*vec2(0.,-1.)).rgb);
c+=texture2D(map,v+px*vec2(-1.,-1.)).rgb+texture2D(map,v+px*vec2(1.,-1.)).rgb+texture2D(map,v+px*vec2(-1.,1.)).rgb+texture2D(map,v+px).rgb;gl_FragColor=vec4(c/16.,1.);}`,
  { map: { value: null }, px: V2() },
  { blending: T.AdditiveBlending, transparent: true }
);
const final = shader(
  `varying vec2 v;uniform sampler2D map,glow;uniform float glare,dim,seed,flash;uniform vec3 tint;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
vec3 curve(vec3 x){const float a=.62;return mix(x,a+(1.-a)*tanh((x-a)/(1.-a)),step(a,x));}
void main(){
  vec3 c=texture2D(map,v).rgb+texture2D(glow,v).rgb*glare;
  float r=length((v-.5)*vec2(1.1,1.));c*=mix(1.,.55,smoothstep(.38,.88,r))*(1.-dim);c+=tint*flash;
  c=curve(max(c,0.));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
  c+=(hash(gl_FragCoord.xy+.5)-.5)*.014;gl_FragColor=vec4(c,1.);
}`,
  {
    map: { value: null },
    glow: { value: null },
    glare: { value: 0.4 },
    dim: { value: 0 },
    seed: { value: 0 },
    flash: { value: 0 },
    tint: { value: new T.Color('#fff') },
  }
);
export const lens = final.uniforms;

export function pipeline(renderer) {
  const float = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  let main = null,
    chain = [];
  const pass = (m, target) => {
      quad.material = m;
      renderer.setRenderTarget(target);
      renderer.render(quad, flat);
    },
    link = (m, from) => {
      m.uniforms.map.value = from.texture;
      m.uniforms.px.value.set(1 / from.width, 1 / from.height);
    };
  return {
    resize(w, h, level) {
      main?.dispose();
      chain.forEach(t => t.dispose());
      chain = [];
      const type = float ? T.HalfFloatType : T.UnsignedByteType;
      main = new T.WebGLRenderTarget(w, h, { type, samples: level > 1 ? 4 : level ? 2 : 0 });
      for (let i = 1; i <= (level > 1 ? 6 : 5); i++)
        chain.push(new T.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { type, depthBuffer: false }));
    },
    render(scene, camera) {
      renderer.setRenderTarget(main);
      renderer.render(scene, camera);
      const auto = renderer.autoClear;
      link(bright, main);
      pass(bright, chain[0]);
      for (let i = 1; i < chain.length; i++) {
        link(down, chain[i - 1]);
        pass(down, chain[i]);
      }
      renderer.autoClear = false;
      for (let i = chain.length - 1; i > 0; i--) {
        link(up, chain[i]);
        pass(up, chain[i - 1]);
      }
      final.uniforms.map.value = main.texture;
      final.uniforms.glow.value = chain[0].texture;
      final.uniforms.seed.value = (final.uniforms.seed.value + 0.37) % 17;
      pass(final, null);
      renderer.autoClear = auto;
    },
  };
}

/* ---------- мокрый пол ---------- */
// Сцену рисуем ещё раз глазами камеры из-под пола, а пол показывает этот снимок с рябью
export function wetFloor(renderer) {
  let target = null;
  const eye = new T.PerspectiveCamera(),
    dir = new T.Vector3(),
    plane = new T.Plane(),
    clip = new T.Vector4(),
    q = new T.Vector4(),
    top = new T.Vector3(0, 1, 0);
  const uniforms = {
    map: { value: null },
    matrix: { value: new T.Matrix4() },
    time: { value: 0 },
    power: { value: 1 },
    base: { value: new T.Color('#0b0508') },
    haze: { value: new T.Color('#3a0f1c') },
  };
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 p;uniform sampler2D map;uniform mat4 matrix;uniform float time,power;uniform vec3 base,haze;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){
  vec4 at=matrix*vec4(p,1.);vec2 u=at.xy/at.w;float far=length(p-cameraPosition),k=smoothstep(34.,10.,far);
  vec2 w=vec2(n(vec2(p.x*.55+time*.05,p.z*3.4-time*.22)),n(vec2(p.x*.4+9.,p.z*5.2+time*.17)))-.5,s=vec2(n(vec2(p.x*2.6,p.z*13.+time*.4))-.5,0.);
  u.x+=(w.x*.042+s.x*.012)*mix(.35,1.,k);u.y+=w.y*.022;
  vec3 c=vec3(0.);for(int i=0;i<4;i++){float j=float(i);c+=min(texture2D(map,u+vec2(w.y*.002*j,-j*.0065*mix(.4,1.,k))).rgb,vec3(3.))*(1.-j*.17);}
  float slope=1.-clamp(normalize(cameraPosition-p).y,0.,1.),wave=.75+.5*n(vec2(p.x*.8,p.z*4.+time*.2));
  vec3 g=base+haze*smoothstep(26.,4.,length(p.xz-vec2(0.,-5.)))*.16*wave;
  gl_FragColor=vec4(g+c/2.98*power*(.13+.42*slope*slope)*wave,1.);
}`,
  });
  const floor = new T.Mesh(new T.PlaneGeometry(90, 60), material);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = -8;
  return {
    floor,
    uniforms,
    resize(w, h, on) {
      target?.dispose();
      target = on ? new T.WebGLRenderTarget(w >> 1, h >> 1, { type: T.HalfFloatType, samples: 2 }) : null;
      uniforms.map.value = target?.texture ?? null;
      uniforms.power.value = on ? 1 : 0;
    },
    render(scene, camera) {
      if (!target) return;
      camera.updateMatrixWorld();
      camera.getWorldDirection(dir);
      eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
      eye.up.set(0, 1, 0);
      eye.lookAt(eye.position.x + dir.x, eye.position.y - dir.y, eye.position.z + dir.z);
      eye.projectionMatrix.copy(camera.projectionMatrix);
      eye.updateMatrixWorld();
      eye.matrixWorldInverse.copy(eye.matrixWorld).invert();
      uniforms.matrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
      // Всё, что ниже пола, отрезаем ближней плоскостью
      plane.setFromNormalAndCoplanarPoint(top, dir.set(0, 0.004, 0)).applyMatrix4(eye.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = eye.projectionMatrix.elements;
      q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x;
      e[6] = clip.y;
      e[10] = clip.z + 1;
      e[14] = clip.w;
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
      floor.visible = false;
      renderer.setRenderTarget(target);
      renderer.render(scene, eye);
      renderer.setRenderTarget(null);
      floor.visible = true;
    },
  };
}
