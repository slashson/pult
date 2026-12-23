// Последняя обработка кадра: свечение ярких мест, цвет, виньетка. Слабой видеокарте достаётся то же самое, но мельче и без свечения.
// Путь кадра всегда один: стоит рисовать то через неё, то мимо, и все шейдеры придётся собирать заново, а это секунды.
import { T } from './model.js';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const shader = (fragmentShader, uniforms, extra) => new T.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, ...extra });
const source = () => ({ map: { value: null }, px: { value: new T.Vector2() } });
const bright = shader(`uniform sampler2D map;uniform vec2 px;vec3 tap(vec2 o){vec3 c=clamp(texture2D(map,v+o*px).rgb,vec3(0.),vec3(6.));float l=dot(c,vec3(.5,.42,.08));return c*smoothstep(.92,2.2,l);}
  void main(){gl_FragColor=vec4((tap(vec2(-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.)))*.25,1.);}`, source());
const down = shader(`uniform sampler2D map;uniform vec2 px;void main(){vec3 c=texture2D(map,v).rgb*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.5:1.5,i==0||i==2?-1.5:1.5);c+=texture2D(map,v+px*o).rgb;}gl_FragColor=vec4(c/8.,1.);}`, source());
const up = shader(`uniform sampler2D map;uniform vec2 px;void main(){vec3 c=texture2D(map,v).rgb*4.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)if(i!=0||j!=0)c+=texture2D(map,v+px*vec2(i,j)).rgb*(i==0||j==0?2.:1.);gl_FragColor=vec4(c/16.,1.);}`, source(), { blending: T.AdditiveBlending, transparent: true });
const final = shader(`uniform sampler2D map,bloom;uniform float glare,gray,dim,seed;uniform vec2 at;uniform float ring;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  vec3 curve(vec3 x){const float a=.56;vec3 k=(x-a)/(1.-a);return mix(x,a+(1.-a)*tanh(k),step(a,x));}
  void main(){
    vec3 c=texture2D(map,v).rgb+texture2D(bloom,v).rgb*glare;vec2 d=(v-.5)*vec2(1.1,1.);c*=mix(1.06,.42,smoothstep(.3,.84,length(d)));
    if(dim>0.){vec2 q=(v-at)*vec2(1.78,1.);c*=1.-dim*smoothstep(ring*.55,ring*1.5,length(q));}
    float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.08);if(gray>0.)c=mix(c,vec3(l)*vec3(1.08,.98,.86)*(.93+.07*sin(v.y*900.)),gray);
    c=curve(max(c,0.));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=mix(c,c*c*(3.-2.*c),.22)+(hash(gl_FragCoord.xy)-.5)*.014;gl_FragColor=vec4(c,1.);
  }`, { map: { value: null }, bloom: { value: null }, glare: { value: .42 }, gray: { value: 0 }, dim: { value: 0 }, ring: { value: .4 }, seed: { value: 0 }, at: { value: new T.Vector2(.5, .5) } });

export const lens = final.uniforms; // gray: повтор как со старой плёнки. dim: темнота вокруг точки at
export function pipeline(renderer) {
  const float = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'), type = float ? T.HalfFloatType : T.UnsignedByteType; let main = null, chain = [];
  const pass = (material, from, target) => { quad.material = material; if (from) { material.uniforms.map.value = from.texture; material.uniforms.px.value.set(1 / from.width, 1 / from.height); } renderer.setRenderTarget(target); renderer.render(quad, flat); };
  const label = (top, camera) => { const auto = renderer.autoClear; renderer.autoClear = false; renderer.render(top, camera); renderer.autoClear = auto; };
  return {
    // Собрать все шейдеры до начала партии, даже для того, чего ещё не видно
    warm(scene, top, camera) { renderer.setRenderTarget(main); renderer.compile(scene, camera); renderer.setRenderTarget(null); renderer.compile(top, camera); },
    resize(w, h, quality) {
      main?.dispose(); for (const t of chain) t.dispose(); main = new T.WebGLRenderTarget(w, h, { type, samples: [0, 2, 4][quality] }); chain = []; if (!float || !quality) return;
      for (let i = 1; i <= 4 + quality; i++) chain.push(new T.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { type, depthBuffer: false }));
    },
    // top: таблички поверх готового кадра. Свечение их не засвечивает, и цвет игрока остаётся точным
    render(scene, top, camera) {
      renderer.setRenderTarget(main); renderer.render(scene, camera); const auto = renderer.autoClear; if (chain.length) pass(bright, main, chain[0]); for (let i = 1; i < chain.length; i++) pass(down, chain[i - 1], chain[i]);
      renderer.autoClear = false; for (let i = chain.length - 1; i > 0; i--) pass(up, chain[i], chain[i - 1]); final.uniforms.map.value = main.texture; final.uniforms.bloom.value = chain[0]?.texture ?? null; lens.glare.value = chain.length ? .42 : 0; lens.seed.value = (lens.seed.value + .37) % 17; pass(final, null, null); renderer.autoClear = auto; label(top, camera);
    },
  };
}
