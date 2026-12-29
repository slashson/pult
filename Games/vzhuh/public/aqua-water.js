// Вода «Аквапарка»: море, аквариум и свет в его глубине, водоворот, брызги на «объективе» и закат последнего круга. Всё в метрах макета.
import { T, PI, TAU, mix, smooth, clamp } from './world-kit.js';
import { NOISE, LIVE } from './light.js';
import { GRAB, SMEAR } from './trail.js';
import { ENV } from './polish.js';

export const SEA = -.4, AQ = { x0: -152, x1: -36, y0: -9, y1: 25, z0: -53, z1: 48 }, EYE = { x: -176.5, z: 70, r: 29.5 }; // уровень моря, коробка аквариума, водоворот
const f = v => Number(v).toFixed(3), v3 = (...a) => `vec3(${a.map(f).join()})`, LOW = v3(AQ.x0, AQ.y0, AQ.z0), TOP = v3(AQ.x1, AQ.y1, AQ.z1);
const DEEP = y => `mix(vec3(.002,.045,.15),vec3(.03,.33,.54),smoothstep(-10.,26.,${y}))`;
// Дыры в стенах аквариума: здесь сквозь них идёт труба. [x, y оси]
const holes = track => { const t = track.tubes.find(q => q.fold === 1), out = []; for (let s = t.s + 20; s < t.s + t.len - 20; s += .5) { const p = track.at(s), q = track.at(s + .5); if ((p.z - AQ.z1) * (q.z - AQ.z1) <= 0) out.push([p.x, p.y + 6.4]); } return out; };

// Кусок для look.air: вода аквариума красит всё, что за ней, по длине пути луча. Внутри ещё и сетка света на вещах, снаружи тени облаков. Закат на последнем круге
export const AIR = `{vec3 e_=cameraPosition,d_=at-e_+1e-4,a_=(${LOW}-e_)/d_,b_=(${TOP}-e_)/d_,m_=min(a_,b_),x_=max(a_,b_);float w_=max(0.,min(min(x_.x,x_.y),min(x_.z,1.))-max(max(m_.x,m_.y),max(m_.z,0.)))*length(d_);
  if(all(greaterThan(at,${LOW}))&&all(lessThan(at,${TOP}))){float q_=n2(at.xz*.36+vec2(time*.5,at.y*.3)),r_=n2(at.xz*.4+vec2(9.-time*.42,time*.3-at.y*.2));c=mix(c,diffuseColor.rgb*vec3(.95,1.08,1.08),.5)*(1.-.22*last_);c+=vec3(.36,.80,.72)*pow(1.-abs(q_-r_),9.)*(.25+.75*max(N.y,0.))*smoothstep(-16.,22.,at.y)*(1.-.5*last_);}
  else{c*=mix(.86,1.03,smoothstep(.32,.6,n2(at.xz*.011+vec2(time*.035,time*.012))));c*=mix(vec3(1.),vec3(1.06,.80,.80),last_);}
  if(w_>0.)c=mix(c*exp(-w_*vec3(.024,.007,.004)),${DEEP('at.y')}*mix(vec3(1.),vec3(.62,.34,.62),last_),1.-exp(-w_*.0125));}`;

const HEAD = K => `#define cam (cameraPosition/${K.toFixed(3)})\n${NOISE}${LIVE('')}uniform float time_;uniform vec3 sun_;varying vec3 at;
  #include <fog_pars_fragment>
  float soak(vec3 e,vec3 p){vec3 d=p-e+1e-4,a=(${LOW}-e)/d,b=(${TOP}-e)/d,m=min(a,b),n=max(a,b);return max(0.,min(min(n.x,n.y),min(n.z,1.))-max(max(m.x,m.y),max(m.z,0.)))*length(d);}
  vec3 drown(vec3 c,vec3 p){float w=soak(cam,p);return mix(c*exp(-w*vec3(.024,.007,.004)),${DEEP('p.y')}*mix(vec3(1.),vec3(.62,.34,.62),last_),1.-exp(-w*.0125));}
  vec3 skies(vec3 r){vec3 day=mix(vec3(.62,.90,1.),vec3(.03,.28,.80),smoothstep(0.,.75,r.y)),eve=mix(vec3(1.,.42,.22),vec3(.16,.09,.42),smoothstep(0.,.6,r.y));return mix(day,eve,last_);}
  vec3 sunny(){return mix(vec3(1.,.95,.78),vec3(1.,.48,.20),last_);}
`;
const FOOT = '\n#include <colorspace_fragment>\n#include <fog_fragment>\n';
// Своя сетка воды. vary: что ещё передать из вершин, move: сдвинуть вершину (vec3 p)
export function sheet(w, geometry, body, { name = 'water', vary = '', move = '', pars = '', uniforms = {}, ...more } = {}) {
  const K = w.air.scale, m = new T.ShaderMaterial({ fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), time_: w.air.u.time_, sun_: w.air.u.sun_, lap_: w.air.u.lap_, last_: w.air.u.last_, beat_: w.air.u.beat_, ...uniforms }, ...more,
    vertexShader: `uniform float time_,last_;varying vec3 at;${vary.replaceAll('varying', 'varying')}
      #include <fog_pars_vertex>
      void main(){vec3 p=position;${move}vec4 g_=modelMatrix*vec4(p,1.);at=g_.xyz/${K.toFixed(3)};vec4 mvPosition=viewMatrix*g_;gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `${HEAD(K)}${pars}void main(){${body}${FOOT}}` });
  const mesh = new T.Mesh(geometry, m); mesh.name = name; mesh.matrixAutoUpdate = false; return mesh;
}

/* ---------- море ---------- */
export function sea(w, box) {
  const lines = (a, b) => { const out = [-1500, -1000, -700, -500].map(v => a + v + 300).filter(v => v < a - 20), n = Math.round((b - a) / 5); for (let i = 0; i <= n; i++) out.push(mix(a, b, i / n)); return [...out, b + 60, b + 180, b + 420, b + 900, b + 1500]; };
  const X = lines(box.x0, box.x1), Z = lines(box.z0, box.z1), p = [], deep = [], idx = [], W = X.length, inn = (v, a, b) => v >= a && v <= b;
  for (const z of Z) for (const x of X) { p.push(x, SEA, z); deep.push(inn(x, box.x0, box.x1) && inn(z, box.z0, box.z1) ? SEA - w.ground.height(x, z) : 12); }
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + 1, c = a + W, d = c + 1, x = (X[i] + X[i + 1]) / 2, z = (Z[j] + Z[j + 1]) / 2; if (Math.max(deep[a], deep[b], deep[c], deep[d]) < -.6) continue; if (inn(x, AQ.x0 + 4, AQ.x1 - 4) && inn(z, AQ.z0 + 4, AQ.z1 - 4) || Math.hypot(x - EYE.x, z - EYE.z) < EYE.r - 5) continue; idx.push(a, c, b, b, c, d); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('deep', new T.Float32BufferAttribute(deep, 1)); g.setIndex(idx);
  return sheet(w, g, `vec2 p=at.xz;if(p.x>${f(AQ.x0)}&&p.x<${f(AQ.x1)}&&p.y>${f(AQ.z0)}&&p.y<${f(AQ.z1)})discard;float eye=length(p-vec2(${f(EYE.x)},${f(EYE.z)}));if(eye<${f(EYE.r - .3)})discard;
    vec3 V=cam-at;float far=length(V);V/=far;float t=time_,a=n2(p*.13+vec2(t*.25,t*.12)),b=n2(p*.17+vec2(9.-t*.2,t*.22)),e=n2(p*.62+vec2(t*.7,-t*.5)),soft=smoothstep(170.,25.,far);
    float big=.16+.34*smoothstep(420.,60.,far);vec3 N=normalize(vec3((a-.5)*big+(e-.5)*.3*soft,1.,(b-.5)*big+(e-.5)*.24*soft));float dep=max(d_+(a-.5)*.7,0.);
    vec3 c=mix(vec3(.16,.80,.70),vec3(.02,.46,.62),smoothstep(0.,3.4,dep));c=mix(c,vec3(.004,.16,.40),smoothstep(2.6,9.,dep));c=mix(c,c*vec3(.75,.42,.62)+vec3(.05,.01,.04),last_);
    c+=vec3(.55,.8,.7)*pow(1.-abs(a-b),14.)*(.1+.55*smoothstep(3.4,0.,dep))*soft*(1.-.6*last_);
    vec3 R=reflect(-V,N);R.y=abs(R.y);float F=.02+.98*pow(1.-max(dot(N,V),0.),5.);c=mix(c,skies(R),F*.82);float s=max(dot(R,sun_),0.);c+=sunny()*(pow(s,420.)*5.+pow(s,30.)*.22);
    float line=.5+.5*sin(dep*4.-t*1.3+b*5.),foam=smoothstep(.6,.95,line*(.5+.9*e))*smoothstep(1.8,.15,dep)+smoothstep(.3,.02,dep)+smoothstep(.74,.82,a*.6+e*.42)*smoothstep(3.,8.,dep)*soft*.6;foam+=smoothstep(${f(EYE.r + 7)},${f(EYE.r)},eye)*smoothstep(.45,.75,e*.6+b*.4)*.8;
    c=mix(c,mix(vec3(.94,.99,1.),vec3(1.,.80,.72),last_),clamp(foam,0.,1.)*.85);gl_FragColor=vec4(c,1.);`, { name: 'sea', vary: 'varying float d_;attribute float deep;', move: 'd_=deep;', pars: 'varying float d_;' });
}

/* ---------- водоворот: воронка, рукава пены закручены к центру ---------- */
export const funnel = r => SEA - 16 * Math.max(0, 1 - r / EYE.r) ** 2.1;
export function whirl(w, swirl) { // swirl: сколько секунд крутится, к последнему кругу быстрее
  const R = 30, N = 72, p = [], idx = []; for (let i = 0; i <= R; i++) { const r = .9 + (EYE.r - .9) * (i / R) ** 1.25; for (let j = 0; j <= N; j++) { const a = j / N * TAU; p.push(EYE.x + Math.cos(a) * r, funnel(r), EYE.z + Math.sin(a) * r); if (i && j) { const q = i * (N + 1) + j, o = q - N - 1; idx.push(o - 1, o, q - 1, o, q, q - 1); } } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx);
  return sheet(w, g, `vec2 q=at.xz-vec2(${f(EYE.x)},${f(EYE.z)});float r=length(q),l=log(r+.8),t=swirl,k=r/${f(EYE.r)},ph=atan(q.y,q.x)+l*2.9-t*1.15;vec2 u=vec2(cos(ph),sin(ph));
    float a=n2(u*3.2+vec2(l*2.+t*.8,7.)),b=n2(u*8.+vec2(3.,l*5.+t*1.7)),e=n2(at.xz*.7+t);float slope=${f(16 * 2.1 / EYE.r)}*pow(max(0.,1.-k),1.1);vec2 o=q/max(r,.1);
    vec3 N=normalize(vec3(-o.x*slope+(b-.5)*.8,1.,-o.y*slope+(a-.5)*.8)),V=normalize(cam-at);
    vec3 c=mix(vec3(.0,.02,.07),vec3(.01,.20,.42),smoothstep(.02,.34,k));c=mix(c,vec3(.04,.55,.68),smoothstep(.28,.95,k));c=mix(c,c*vec3(.8,.5,.75)+vec3(.02,.0,.05),last_);
    float arms=smoothstep(.50,.78,a*.62+b*.38),thin=smoothstep(.62,.70,b)*.55;float foam=clamp(arms*smoothstep(.03,.22,k)*(.5+.6*k)+thin*smoothstep(.1,.4,k),0.,1.);foam=max(foam,smoothstep(.16,.10,k)*smoothstep(.02,.07,k)*(.4+.6*b));
    vec3 R=reflect(-V,N);float F=.03+.7*pow(1.-max(dot(N,V),0.),4.);c=mix(c,skies(vec3(R.x,abs(R.y),R.z)),F*.6*smoothstep(.1,.5,k));c=mix(c,mix(vec3(.90,.99,1.),vec3(1.,.72,.75),last_*.6),foam*.9);
    c+=vec3(.0,.75,1.)*last_*(arms*.35+thin*.3)*smoothstep(.75,.1,k);c+=sunny()*pow(max(dot(R,sun_),0.),60.)*.7;gl_FragColor=vec4(c,1.);`, { name: 'whirl', side: T.DoubleSide, pars: 'uniform float swirl;', uniforms: { swirl } });
}

/* ---------- аквариум: задние стены, гладь сверху, стекло спереди, лучи ---------- */
export function tank(w) {
  const { x0, x1, y0, y1, z0, z1 } = AQ, ways = holes(w.track), gap = ways.map(([x, y]) => `if(at.z>${f(z1 - 1)}&&length(at.xy-vec2(${f(x)},${f(y)}))<6.95)discard;`).join('');
  const walls = (flip, y = y1) => { const p = [], idx = [], c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]; c.forEach(([x, z], i) => { const [X, Z] = c[(i + 1) % 4], b = p.length / 3; p.push(x, y0, z, X, y0, Z, X, y, Z, x, y, z); flip ? idx.push(b, b + 1, b + 2, b, b + 2, b + 3) : idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g; };
  // Даль внутри: синева и косые лучи сверху
  const back = sheet(w, walls(true), `${gap}float x=at.x+at.z,h=smoothstep(${f(y0)},${f(y1)},at.y);vec3 c=${DEEP('at.y')};
    float r=n2(vec2((x+at.y*.55)*.085+time_*.06,2.))*n2(vec2((x+at.y*.55)*.21-time_*.09,8.));c+=vec3(.12,.55,.58)*smoothstep(.22,.62,r)*h*h*1.1;c*=mix(vec3(1.),vec3(.62,.34,.62),last_);c+=vec3(.10,.16,.42)*last_*smoothstep(.3,.6,r)*(1.-.6*h);gl_FragColor=vec4(c,1.);`, { name: 'tank' });
  // Гладь: снизу светлое окно с сеткой волн, сверху прозрачная вода
  const lid = new T.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-PI / 2).translate((x0 + x1) / 2, y1 - .6, (z0 + z1) / 2);
  const top = sheet(w, lid, `vec2 p=at.xz;float t=time_,a=n2(p*.16+vec2(t*.4,t*.2)),b=n2(p*.2+vec2(9.-t*.35,t*.3)),net=pow(1.-abs(a-b),10.);vec3 V=normalize(cam-at),c;float al;
    if(cam.y<at.y){float up=smoothstep(.05,.75,-V.y);c=mix(vec3(.03,.36,.48),vec3(.55,.95,1.),up*(.35+.65*a));c+=vec3(.7,1.,.95)*net*(.25+up);c=mix(c,c*vec3(.7,.6,1.),last_);c=drown(c,at);al=.96;}
    else{vec3 N=normalize(vec3((a-.5)*.6,1.,(b-.5)*.6)),R=reflect(-V,N);float F=.03+.97*pow(1.-max(dot(N,V),0.),4.);c=mix(vec3(.05,.55,.68),skies(vec3(R.x,abs(R.y),R.z)),F);c+=vec3(.6,.9,.85)*net*.35+sunny()*pow(max(dot(R,sun_),0.),160.)*3.;al=mix(.34,.95,F)+net*.2;}gl_FragColor=vec4(c,min(al,1.));`, { name: 'lid', side: T.DoubleSide, transparent: true, depthWrite: false }); top.renderOrder = 3;
  // Стекло снаружи: отблеск неба, косые блики, пузырьки у шва
  const glass = sheet(w, walls(false, y1 + 1.2), `${gap}vec3 V=normalize(cam-at),N=normalize(cross(dFdx(at),dFdy(at)));if(dot(N,V)<0.)N=-N;float u=at.x+at.z,F=.05+.95*pow(1.-max(dot(N,V),0.),4.);vec3 R=reflect(-V,N);
    float band=smoothstep(.55,.6,fract((u+at.y*.8)/47.))*smoothstep(.78,.73,fract((u+at.y*.8)/47.))+.5*smoothstep(.84,.86,fract((u+at.y*.8)/47.))*smoothstep(.93,.91,fract((u+at.y*.8)/47.));
    vec3 c=skies(vec3(R.x,max(R.y,0.)*.8+.08,R.z));c=mix(c,vec3(1.),band*.4);gl_FragColor=vec4(c,clamp(F*.55+band*.11,0.,.75));`, { name: 'glass', transparent: true, depthWrite: false }); glass.renderOrder = 4;
  return [back, top, glass];
}
// Столбы света в аквариуме: плоскости, что всегда боком к камере
export function shafts(w, list) {
  const p = [], uv = [], idx = [], own = []; list.forEach(([x, z, wide, tall, lean], i) => { const b = p.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(x, 0, z); uv.push(u, v); own.push(wide, tall, lean, i * 1.7); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('own', new T.Float32BufferAttribute(own, 4)); g.setIndex(idx);
  const K = w.air.scale, m = sheet(w, g, `float a=smoothstep(1.,.0,abs(q_.x))*q_.y*q_.y*smoothstep(1.,.93,q_.y),fl=.55+.45*sin(time_*.7+q_.z)*sin(time_*.43+q_.z*2.1);gl_FragColor=vec4(mix(vec3(.35,.95,.95),vec3(.45,.35,1.),last_),a*fl*.20*smoothstep(3.,14.,length(cam-at)));`,
    { name: 'shafts', vary: 'varying vec3 q_;attribute vec4 own;', pars: 'varying vec3 q_;', move: `vec2 e=normalize(cameraPosition.xz/${K.toFixed(3)}-p.xz);p.xz+=vec2(-e.y,e.x)*uv.x*own.x*(1.6-.6*uv.y);p.x+=(1.-uv.y)*own.z;p.y=${f(AQ.y1 - 1)}-(1.-uv.y)*own.y;q_=vec3(uv,own.w);`, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); m.frustumCulled = false; m.renderOrder = 5; return m;
}

/* ---------- брызги на «объективе»: после завесы воды по краям окна ползут капли и преломляют кадр ---------- */
// wet[i]: когда окно i намокло последний раз, секунды мира. Капли только у краёв, середина чистая
export function splash(w, wet, last = 2.6) {
  const m = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { ...GRAB, time_: w.air.u.time_, k: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform float k,time_;${NOISE}${SMEAR}
      vec4 drop(vec2 p,float s,float slide){p.y+=slide*(.4+h2(vec2(floor(p.x*s),3.)));vec2 g=p*s,id=floor(g),q=fract(g)-.5;float r=h2(id+7.),z=h2(id+19.);q-=(vec2(r,h2(id+3.))-.5)*.5;q.y*=.8;float R=mix(.12,.34,z)*min(1.,k*2.2)*step(1.-k*.85,h2(id+41.)),d=length(q);return R<.03||d>R?vec4(0.):vec4(q/R,d/R,1.);}
      void main(){vec2 v=(gl_FragCoord.xy/screen-rect.xy)/(rect.zw-rect.xy),q=v*2.-1.;float asp=(rect.z-rect.x)*screen.x/((rect.w-rect.y)*screen.y),m=smoothstep(.62,1.12,length(q*vec2(1.,.92)));if(m<.02)discard;
        vec2 p=v*vec2(asp,1.);float t=(1.-k)*(1.-k);vec4 a=drop(p,5.,t*.55);if(a.w<.5||a.z>1.)a=drop(p+3.7,9.,t*.3);if(a.w<.5)a=drop(p+8.1,17.,t*.1);if(a.w<.5)discard;
        float h=screen.y*(rect.w-rect.y),lens=a.z*a.z;vec2 o=-a.xy*h*.085*(.35+lens);vec3 c=vec3(pick(o*1.28).r,pick(o).g,pick(o*.74).b);c*=.86+.3*smoothstep(.2,-.9,a.y);c+=vec3(1.)*smoothstep(.36,.18,length(a.xy-vec2(-.38,.44)))*.55;c*=1.-.35*smoothstep(.72,1.,a.z);
        gl_FragColor=vec4(graded(c),smoothstep(1.,.86,a.z)*m*smoothstep(0.,.25,k));}` });
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), m); mesh.name = 'lens'; mesh.userData.lens = true; mesh.frustumCulled = false; mesh.renderOrder = 9; let now = 0;
  mesh.onBeforeRender = () => { const r = GRAB.rect.value, i = (r.x > .01 ? 1 : 0) + (r.y < .01 && r.w < .99 ? 2 : 0); m.uniforms.k.value = clamp(1 - (now - (wet[i] ?? -99)) / last); m.uniformsNeedUpdate = true; };
  w.own(mesh, t => { now = t; mesh.visible = wet.some(q => t - q < last && t >= q); }); mesh.visible = false; return mesh;
}

/* ---------- закат: небо, дымка и свет меняются к последнему кругу ---------- */
export function sunset(w, theme) {
  const col = v => new T.Color(v), day = { top: col(theme.sky.top), mid: col(theme.sky.mid), low: col(theme.sky.low), glow: col(theme.sky.glow), fog: col(theme.fog[0]) }, eve = { top: col('#3a2f8c'), mid: col('#e0608c'), low: col('#ffc27a'), glow: col('#ffb060'), fog: col('#f0a08c') };
  let sky, sun, hemi, base, old = -1;
  w.tick((t, live) => {
    sky ??= w.group.children.find(o => o.name === 'sky'); sun ??= w.group.children.find(o => o.isDirectionalLight); hemi ??= w.group.children.find(o => o.isHemisphereLight); if (!sky || !sun || !hemi) return; const k = smooth(live.last); if (k === old) return; old = k;
    base ??= { sun: sun.color.clone(), power: sun.intensity, hemi: hemi.color.clone(), glow: hemi.intensity, env: Object.fromEntries(['eTop', 'eMid', 'eLow', 'eSun'].map(n => [n, ENV[n].value.clone()])) };
    for (const n of ['top', 'mid', 'low', 'glow']) sky.material.uniforms[n].value = day[n].clone().lerp(eve[n], k);
    sun.color.copy(base.sun).lerp(col('#ff9a5a'), k * .75); sun.intensity = base.power * (1 - .12 * k); hemi.color.copy(base.hemi).lerp(col('#c79ad8'), k * .7); hemi.intensity = base.glow * (1 - .08 * k);
    const fog = w.group.parent?.fog; if (fog) fog.color.copy(day.fog).lerp(eve.fog, k);
    ENV.eTop.value.copy(base.env.eTop).lerp(eve.top, k); ENV.eMid.value.copy(base.env.eMid).lerp(eve.mid, k); ENV.eLow.value.copy(base.env.eLow).lerp(eve.low, k); ENV.eSun.value.copy(base.env.eSun).lerp(col('#ff9a5a'), k * .6);
  });
}
