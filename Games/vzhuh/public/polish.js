// Блеск на всю игру: небо и солнце, что отражаются в машинах, дороге и вещах, выделка полотна, облака, лучи и цвет кадра.
// Всё своё у каждой трассы лежит в FINE, темы world-*.js про это не знают. «Квартира DiMos» светит себе сама (dimos-light.js): там только блеск машин и последний проход.
//   road: { gloss: 0…1 глянец полотна, grain: 0…1 зерно вблизи }
//   things: сколько неба в вещах, 0…1; clouds: [сколько, цвет, цвет тени] перистые облака на куполе; rays: сила лучей от солнца в кадре
//   room: [верх, середина, низ, пол] вместо неба темы: что видно в лаке машин
import * as T from './lib/three.js';

const C = v => new T.Color(v);
export const FINE = {
  dacha: { road: { gloss: .26, grain: .9 }, things: .8, clouds: [.75, '#ffffff', '#b9d6ee'], rays: .55 },
  bugry: { road: { gloss: .1, grain: .9 }, things: .45, clouds: [.9, '#fff1d6', '#c4a9b4'], rays: .85 },
  kitchen: { road: { gloss: .6, grain: .35 }, things: 1, rays: .5 },
  elka: { road: { gloss: .85, grain: .3 }, things: .8, rays: .35 },
  parking: { road: { gloss: .4, grain: .6 }, things: .9, clouds: [.5, '#b06fc0', '#3a2f86'], rays: .3 },
  aqua: { road: { gloss: .5, grain: .4 }, things: 1, clouds: [.7, '#ffffff', '#bfe4fa'], rays: .5 },
  roofs: { road: { gloss: .55, grain: .5 }, things: .9, clouds: [.95, '#ffb98a', '#7a4a9c'], rays: .7 },
  volcano: { road: { gloss: .45, grain: .7 }, things: .7, clouds: [.9, '#ff9a5a', '#54264e'], rays: .6 },
  orbit: { road: { gloss: .95, grain: .1 }, things: 1, rays: .45 },
  dimos: { own: true, room: ['#ffffff', '#dfe6f2', '#fff3e2', '#6b5f5a'], rays: 0 },
};
// Одни числа на все материалы: мир на экране всегда один
export const ENV = { eTop: { value: C('#fff') }, eMid: { value: C('#fff') }, eLow: { value: C('#fff') }, eGnd: { value: C('#fff') }, eSun: { value: C('#fff') }, eDir: { value: new T.Vector3(-.4, .75, -.5).normalize() }, eCool: { value: C('#fff') } };
const put = (top, mid, low, ground, sun, power, dir) => { ENV.eTop.value.set(top); ENV.eMid.value.set(mid); ENV.eLow.value.set(low); ENV.eGnd.value.set(ground); ENV.eSun.value.set(sun).multiplyScalar(power); ENV.eDir.value.set(...dir).normalize();
  const c = C(top), m = Math.max(.02, (c.r + c.g + c.b) / 3); ENV.eCool.value.setRGB(1, 1, 1).lerp(c.multiplyScalar(1 / m), .13); };
// Свет трассы: зовёт buildWorld
export function shine(theme, id) {
  const { room } = FINE[id] ?? {}, { sky, light } = theme; if (room) put(...room, '#fff6e6', .9, [-.35, .85, .3]);
  else { put(sky.top, sky.mid, sky.low, C(light.hemi[1]).multiplyScalar(.42), light.sun[0], light.sun[1] / 3, light.sun[2]); ENV.eLow.value.lerp(C('#ffffff'), .12); }
}
// Студия для портретов в меню: светлый потолок, тёмный пол. Вернёт то, чем вернуть как было
export function studio() { const old = Object.entries(ENV).map(([k, v]) => [k, v.value.clone()]); put('#f4f8ff', '#8fa6c8', '#ffffff', '#3a3350', '#fff6e4', 1.1, [-.5, .75, -.55]); return () => { for (const [k, v] of old) ENV[k].value.copy(v); }; }

export const SKY = `uniform vec3 eTop,eMid,eLow,eGnd,eSun,eDir,eCool;
  vec3 env_(vec3 r){vec3 c=mix(eLow,eMid,smoothstep(.0,.3,r.y));c=mix(c,eTop,smoothstep(.2,.85,r.y));return mix(eGnd*(1.+r.y*.5),c,smoothstep(-.07,.05,r.y));}`;

/* ---------- лак на картах: куски для toy() в drivers.js ---------- */
// vCoat: краска кузова (coat больше нуля) блестит как лак, остальное едва
export const LACQUER = `{
  vec3 e=normalize(vViewPosition),W=inverseTransformDirection(normal,viewMatrix),r=reflect(-inverseTransformDirection(e,viewMatrix),W);
  float f=1.-clamp(dot(e,normal),0.,1.),f4=f*f*f*f,p_=smoothstep(.1,.3,vCoat),s=max(dot(r,eDir),0.);
  outgoingLight*=mix(.9,1.,smoothstep(-.9,.2,W.y));
  outgoingLight=mix(outgoingLight,env_(r),(mix(.018,.24,p_)+mix(.16,.75,p_)*f4)*SHINE);
  outgoingLight+=diffuseColor.rgb*f*f*f*.3+eSun*(pow(s,220.)*mix(.25,2.2,p_)+pow(s,28.)*mix(.07,.3,p_))*SHINE;}`;

/* ---------- вещи и полотно: куски для dress() в light.js ---------- */
// Есть c, at, V, N, diffuseColor, reflectedLight. lit_: сколько солнца попало, 0…1
export const LIT_ = 'vec3 R_=reflect(-V,N);float lit_=clamp(dot(reflectedLight.directDiffuse,vec3(1.))*3.1416/max(.02,dot(diffuseColor.rgb*eSun,vec3(1.))*3.),0.,1.),e_=1.-clamp(dot(N,V),0.,1.);c*=mix(eCool*.93,mix(vec3(1.),eSun/max(eSun.r,.01),.35)*1.07,lit_);';
export const thing = (k, u = 1) => `{float s_=max(dot(R_,eDir),0.),e5=e_*e_*e_*e_*e_;c*=mix(.84,1.,smoothstep(-1.,.25,N.y));
  float leaf_=smoothstep(1.12,1.5,diffuseColor.g/max(max(diffuseColor.r,diffuseColor.b),.01));
  if(leaf_>.01){vec2 l_=vec2(at.x+at.y*.6,at.z-at.y*.8);float d_=n2(l_*1.4)*.6+n2(l_*3.7)*.4;c*=1.+(d_-.5)*.62*leaf_*smoothstep(150.,30.,length(cameraPosition-vAt)/1.6);} // листва: пятна света и тени
  c+=diffuseColor.rgb*eSun*leaf_*pow(max(dot(-V,eDir),0.),2.)*.3;
  #ifdef USE_MAP
    c-=diffuseColor.rgb*eSun*leaf_*pow(max(dot(-V,eDir),0.),2.)*.2;c+=eSun*lit_*pow(s_,14.)*.03;
  #else
    c=mix(c,env_(R_),(.05+.45*e5)*${(k * u).toFixed(3)});c+=(eSun*.6+eMid*.4)*diffuseColor.rgb*e_*e_*e_*(.25+.75*lit_)*.55*(1.-leaf_);c+=eSun*lit_*(pow(s_,60.)*.5+pow(s_,12.)*.1)*(1.-leaf_*.6)*${(k * u).toFixed(3)};
  #endif
  }`;
// Полотно: зерно рядом с камерой, чуть неровный глянец, дорожка солнца. Дальше и под картами спокойно
// own_: где покрытие трассы светится само (лава, неон в лужах, следы света), там глянец отступает
export const tarmac = ({ gloss = .4, grain = .5 } = {}) => `{float own_=smoothstep(.015,.16,max(max(c.r-was_.r,c.g-was_.g),c.b-was_.b));float q_=length(cameraPosition-vAt),n_=smoothstep(46.,5.,q_);vec2 g_=vAt.xz;
  float a_=n2(g_*2.3)*.4+n2(g_*7.1)*.3+n2(g_*19.)*.3,l_=n2(g_*.13)*.6+n2(g_*.41+5.)*.4;c*=1.+(a_-.5)*${(.46 * grain).toFixed(3)}*n_+(l_-.5)*${(.3 * grain).toFixed(3)};
  vec3 M_=normalize(N+vec3(n2(g_*3.1)-.5,0.,n2(g_*3.1+17.)-.5)*mix(.03,.12,n_)),r_=reflect(-V,M_);float s_=max(dot(r_,eDir),0.),w_=1.-max(dot(M_,V),0.);
  float wet_=mix(.55,1.35,smoothstep(.4,.62,l_))*(1.-own_); // накатанные места блестят сильнее, отсюда переливы по ходу
  c=mix(c,env_(vec3(r_.x,abs(r_.y),r_.z)),min(.62,${gloss.toFixed(3)}*wet_*(.05+.85*w_*w_*w_*w_)));c+=eSun*(.15+.85*lit_)*wet_*(pow(s_,90.)*.9+pow(s_,14.)*.2)*${gloss.toFixed(3)};}`;

/* ---------- облака на куполе: кусок для dome() ---------- */
export const CLOUDS = `if(d.y>.015){vec2 u=d.xz/(d.y+.16)*vec2(.55,.9)+vec2(time*.004,0.);float w=n(u*1.1+7.),a=0.,k_=.5;vec2 z=u*1.7+w*1.3;for(int i=0;i<5;i++){a+=k_*n(z);z=z*2.03+vec2(3.1,1.7);k_*=.5;}
  float m=smoothstep(.46,.78,a+.12*w)*smoothstep(.015,.16,d.y)*smoothstep(1.,.45,d.y)*cloudK,b=n(z*.06+u*3.4-sun.xz*.35);vec3 t=mix(cloudB,cloudA,smoothstep(.15,.75,b*.6+a*.6));t+=glow*.55*pow(k,8.);c=mix(c,t,m*.8);}
  c=mix(c,mix(low,vec3(1.),.35)+glow*.35*pow(k,3.),.42*exp(-abs(d.y)*13.));`;

/* ---------- тени картов: те же сетки, прижатые к полотну вдоль солнца ---------- */
// plane: точка и нормаль полотна под картом. Метка 128 в трафарете: одна точка темнеет один раз, как бы детали ни перекрывались
export const SUNK = { way: { value: new T.Vector3(-.4, .75, -.5) }, dark: { value: C('#14122a') } };
export function sunk(make, floor) {
  const m = make({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -40, side: T.DoubleSide, forceSinglePass: true, stencilWrite: true, stencilRef: 128, stencilFuncMask: 128, stencilWriteMask: 128, stencilFunc: T.NotEqualStencilFunc, stencilZPass: T.ReplaceStencilOp }), was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = s => { was(s); Object.assign(s.uniforms, SUNK, floor); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 way,spot,face_;varying float far_;')
    .replace('#include <project_vertex>', `vec4 g_=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        g_=instanceMatrix*g_;
      #endif
      g_=modelMatrix*g_;float h_=dot(g_.xyz-spot,face_);g_.xyz-=way*(max(h_,0.)/max(.25,dot(way,face_)));g_.xyz+=face_*(.07-min(h_,0.));far_=max(h_,0.);vec4 mvPosition=viewMatrix*g_;gl_Position=projectionMatrix*mvPosition;`);
    s.fragmentShader = `uniform vec3 dark;uniform float deep_;varying float far_;void main(){float a=deep_*smoothstep(7.,.5,far_);if(a<.01)discard;gl_FragColor=vec4(dark,a);\n#include <colorspace_fragment>\n}`; };
  m.customProgramCacheKey = () => `sunk|${key}`; return m;
}
// Тает перед самой камерой, мелкими точками: от to метров до from. like: с какой краски копия
export function melting(m, like = m, from = 3.2, to = 5.8) {
  const was = like.onBeforeCompile, key = like.customProgramCacheKey();
  m.onBeforeCompile = function (s, r) { was.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('void main() {', `void main() {\n\tif(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671106,.0058372))))>smoothstep(${from.toFixed(1)},${to.toFixed(1)},1./gl_FragCoord.w))discard;`); };
  m.customProgramCacheKey = () => `${key}|тает${from}`; return m;
}
// Рисунок на дороге под колёсами спокойнее, чем впереди: шевроны летят под камеру по пять в секунду, и вблизи это уже мигание. keep: сколько рисунка остаётся
export function steady(m, keep = .3) {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = function (s, r) { was.call(this, s, r); s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#ifdef USE_MAP
    {vec4 one_=texture2D(map,vMapUv);one_.rgb=mix(textureLod(map,vMapUv,12.).rgb,one_.rgb,mix(${keep.toFixed(2)},1.,smoothstep(7.,28.,1./gl_FragCoord.w)));diffuseColor*=one_;}
    #endif`); };
  m.customProgramCacheKey = () => `${key}|ровно${keep}`; return m;
}
// Сетка погрубее для тени: точки из одной клетки сливаются, выродившиеся и повторные треугольники уходят. Точки общие с исходной сеткой, свой только список.
// rig: часть тела, у которой свои повороты, поэтому точки разных частей не сливаются
const SAVED = new WeakMap(); // карты в новом заезде те же, и точки кузова у них общие: список уже готов
export function coarse(g, cell = .075) {
  const low = new T.BufferGeometry(), done = SAVED.get(g.attributes.position); for (const k in g.attributes) low.setAttribute(k, g.attributes[k]); if (done) { low.setIndex(new T.BufferAttribute(done, 1)); return low; }
  const p = g.attributes.position, { rig } = g.attributes, from = g.index?.array, n = from?.length ?? p.count, first = new Map(), to = new Uint32Array(p.count), index = [], seen = new Set();
  for (let i = 0; i < p.count; i++) {
    const key = `${Math.round(p.getX(i) / cell)},${Math.round(p.getY(i) / cell)},${Math.round(p.getZ(i) / cell)}${rig ? `,${rig.getX(i).toFixed(1)},${rig.getY(i).toFixed(1)},${rig.getZ(i).toFixed(1)},${rig.getW(i).toFixed(1)}` : ''}`;
    if (!first.has(key)) first.set(key, i); to[i] = first.get(key);
  }
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [0, 1, 2].map(j => to[from ? from[i + j] : i + j]); if (a === b || b === c || a === c) continue;
    const key = [a, b, c].sort((x, y) => x - y).join(); if (!seen.has(key)) { seen.add(key); index.push(a, b, c); }
  }
  low.setIndex(index); SAVED.set(p, low.index.array); return low;
}
