// Последняя обработка кадра: свечение, цвет, виньетка, вспышка. Слабой видеокарте то же самое, но мельче и без свечения.
import * as T from './lib/three.js';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
const shader = (fragmentShader, uniforms, extra) => new T.ShaderMaterial({ vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 v;${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, ...extra });
const source = () => ({ map: { value: null }, px: { value: new T.Vector2() } });
const bright = shader(`uniform sampler2D map;uniform vec2 px;vec3 tap(vec2 o){vec3 c=min(texture2D(map,v+o*px).rgb,vec3(6.));float l=max(c.r,max(c.g,c.b));return c*smoothstep(1.25,2.8,l);}
  void main(){gl_FragColor=vec4((tap(vec2(-1.))+tap(vec2(1.,-1.))+tap(vec2(-1.,1.))+tap(vec2(1.)))*.25,1.);}`, source());
const down = shader('uniform sampler2D map;uniform vec2 px;void main(){vec3 c=texture2D(map,v).rgb*4.;for(int i=0;i<4;i++)c+=texture2D(map,v+px*vec2(i<2?-1.5:1.5,i==0||i==2?-1.5:1.5)).rgb;gl_FragColor=vec4(c/8.,1.);}', source());
const up = shader('uniform sampler2D map;uniform vec2 px;void main(){vec3 c=texture2D(map,v).rgb*4.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)if(i!=0||j!=0)c+=texture2D(map,v+px*vec2(i,j)).rgb*(i==0||j==0?2.:1.);gl_FragColor=vec4(c/16.,1.);}', source(), { blending: T.AdditiveBlending, transparent: true });
const final = shader(`uniform sampler2D map,bloom;uniform float glare,seed,flash,dark;uniform vec3 flare;
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
  vec3 curve(vec3 x){const float a=.62;vec3 k=(x-a)/(1.-a);return mix(x,a+(1.-a)*tanh(k),step(a,x));}
  void main(){
    vec2 d=(v-.5)*vec2(1.12,1.);float r=length(d);vec3 c=texture2D(map,v).rgb+texture2D(bloom,v).rgb*glare;c*=mix(1.05,.34,smoothstep(.3,.86,r))*(1.-dark*smoothstep(.16,.62,r));c+=flare*flash*(.25+.75*smoothstep(.8,.1,r));
    float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.1);c=curve(max(c,0.));c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c=mix(c,c*c*(3.-2.*c),.18)+(hash(gl_FragCoord.xy)-.5)*.013;gl_FragColor=vec4(c,1.);
  }`, { map: { value: null }, bloom: { value: null }, glare: { value: .5 }, seed: { value: 0 }, flash: { value: 0 }, dark: { value: 0 }, flare: { value: new T.Color(1, .9, .7) } });

export const lens = final.uniforms; // flash: вспышка цвета flare. dark: темнота по краям
export function pipeline(renderer) {
  const float = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float'), type = float ? T.HalfFloatType : T.UnsignedByteType; let main = null, chain = [];
  const pass = (material, from, target) => { quad.material = material; if (from) { material.uniforms.map.value = from.texture; material.uniforms.px.value.set(1 / from.width, 1 / from.height); } renderer.setRenderTarget(target); renderer.render(quad, flat); };
  return {
    warm(scene, camera) { renderer.setRenderTarget(main); renderer.compile(scene, camera); renderer.setRenderTarget(null); },
    resize(w, h, quality) {
      main?.dispose(); for (const t of chain) t.dispose(); main = new T.WebGLRenderTarget(w, h, { type, samples: [0, 2, 4][quality] }); chain = []; if (!float || !quality) return;
      for (let i = 1; i <= 4 + quality; i++) chain.push(new T.WebGLRenderTarget(Math.max(2, w >> i), Math.max(2, h >> i), { type, depthBuffer: false }));
    },
    render(scene, camera) {
      renderer.setRenderTarget(main); renderer.render(scene, camera); const auto = renderer.autoClear; if (chain.length) pass(bright, main, chain[0]); for (let i = 1; i < chain.length; i++) pass(down, chain[i - 1], chain[i]);
      renderer.autoClear = false; for (let i = chain.length - 1; i > 0; i--) pass(up, chain[i], chain[i - 1]); lens.map.value = main.texture; lens.bloom.value = chain[0]?.texture ?? null; lens.glare.value = chain.length ? .5 : 0; lens.seed.value = (lens.seed.value + .37) % 17; pass(final, null, null); renderer.autoClear = auto;
    },
  };
}
