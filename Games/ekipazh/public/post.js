// Последняя обработка кадра: свечение, удар по экрану, цвет.
import { T } from './kit.js';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
const shader = (fragmentShader, uniforms, extra) => new T.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
const HEAD = 'varying vec2 v;uniform sampler2D map;uniform vec2 px;', links = () => ({ map: { value: null }, px: { value: new T.Vector2() } });

const bright = shader(`${HEAD}
  vec3 tap(vec2 o){vec3 c=min(texture2D(map,v+o*px).rgb,vec3(9.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(1.,2.2,l);}
  void main(){gl_FragColor=vec4((tap(vec2(-1.,-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.,1.)))*.25,1.);}`, links());
const down = shader(`${HEAD}
  void main(){vec3 c=texture2D(map,v).rgb*4.;
  c+=texture2D(map,v+px*vec2(-1.5,-1.5)).rgb+texture2D(map,v+px*vec2(1.5,-1.5)).rgb+texture2D(map,v+px*vec2(-1.5,1.5)).rgb+texture2D(map,v+px*vec2(1.5,1.5)).rgb;
  gl_FragColor=vec4(c/8.,1.);}`, links());
const up = shader(`${HEAD}
  void main(){vec3 c=texture2D(map,v).rgb*4.;
  c+=2.*(texture2D(map,v+px*vec2(-1.,0.)).rgb+texture2D(map,v+px*vec2(1.,0.)).rgb+texture2D(map,v+px*vec2(0.,1.)).rgb+texture2D(map,v+px*vec2(0.,-1.)).rgb);
  c+=texture2D(map,v+px*vec2(-1.,-1.)).rgb+texture2D(map,v+px*vec2(1.,-1.)).rgb+texture2D(map,v+px*vec2(-1.,1.)).rgb+texture2D(map,v+px).rgb;
  gl_FragColor=vec4(c/16.,1.);}`, links(), { blending: T.AdditiveBlending, transparent: true });
// blur: смаз от удара, split: цвета расходятся, wash: кадр заливает цветом (вспышка, вход в атмосферу)
const final = shader(`varying vec2 v;uniform sampler2D map,glow;uniform float blur,split,glare,wash,seed,cold;uniform vec2 at;uniform vec3 shade,tint,flood;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  vec3 curve(vec3 x){const float a=.6;vec3 k=(x-a)/(1.-a);return mix(x,a+(1.-a)*tanh(k),step(a,x));}
  void main(){
    vec2 d=v-at;vec3 c;
    if(blur>.002){c=vec3(0.);float j=hash(gl_FragCoord.xy);for(int i=0;i<10;i++){float k=1.-blur*(float(i)+j)/10.;c+=texture2D(map,at+d*k).rgb;}c/=10.;}
    else c=texture2D(map,v).rgb;
    if(split>.0004){c.r=mix(c.r,texture2D(map,v+d*split).r,.85);c.b=mix(c.b,texture2D(map,v-d*split).b,.85);}
    c+=texture2D(glow,v).rgb*glare;
    c*=mix(1.,.55,smoothstep(.42,.92,length((v-.5)*vec2(1.12,1.))));
    float l=dot(c,vec3(.2126,.7152,.0722));
    c=mix(vec3(l),c,1.12-cold);
    c=mix(c*shade,c*tint,smoothstep(.0,.6,l));
    c=mix(c,flood,wash);
    c=curve(max(c,0.));
    c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
    c=mix(c,c*c*(3.-2.*c),.18)+(hash(gl_FragCoord.xy+.5)-.5)*.014;
    gl_FragColor=vec4(c,1.);
  }`, { map: { value: null }, glow: { value: null }, blur: { value: 0 }, split: { value: 0 }, glare: { value: .5 }, wash: { value: 0 }, seed: { value: 0 }, cold: { value: 0 }, at: { value: new T.Vector2(.5, .5) }, shade: { value: new T.Vector3(1, 1, 1) }, tint: { value: new T.Vector3(1, 1, 1) }, flood: { value: new T.Vector3(1, 1, 1) } });

export const lens = final.uniforms;
export function pipeline(renderer) {
  const float = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
  let main = null, chain = [];
  const pass = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(quad, flat); };
  const link = (material, from) => { material.uniforms.map.value = from.texture; material.uniforms.px.value.set(1 / from.width, 1 / from.height); };
  return {
    // Любой размер рисуется одинаково: другое сглаживание или рисование мимо обработки собрало бы все шейдеры заново, а это секунды посреди партии
    resize(w, h) {
      main?.dispose(); chain.forEach(t => t.dispose()); main = null; chain = []; if (!float) return;
      main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 });
      for (let i = 1; i <= 6; i++) chain.push(new T.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { type: T.HalfFloatType, depthBuffer: false }));
    },
    render(scene, camera) {
      if (!main) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      const auto = renderer.autoClear; link(bright, main); pass(bright, chain[0]);
      for (let i = 1; i < chain.length; i++) { link(down, chain[i - 1]); pass(down, chain[i]); }
      renderer.autoClear = false;
      for (let i = chain.length - 1; i > 0; i--) { link(up, chain[i]); pass(up, chain[i - 1]); }
      lens.map.value = main.texture; lens.glow.value = chain[0].texture; lens.seed.value = (lens.seed.value + .37) % 17;
      pass(final, null); renderer.autoClear = auto;
    },
  };
}
