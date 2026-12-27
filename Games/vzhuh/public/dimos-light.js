// Свет «Квартиры DiMos»: лампы по комнатам, глянец, металл, ткань и плитка (AIR, кусок для look.air), огоньки гирлянд с отражением в полу, телевизор, ночь за окном, тюль, лучи ламп.
// Материалы мира различаются через defines: FLOOR плитка, MIRROR то, что видно в плитке, GLASS стекло, SATIN чёрная столешница, ART картинка. Обычные вещи читают четвёртое число цвета (dimos-kit.js: MATT, CLOTH, GLOSS, METAL).
import { T, C } from './world-kit.js';
import { NOISE } from './light.js';
import { M, X0, Y0, FLOOR } from './dimos-kit.js';

const f = v => Number(v).toFixed(4), v3 = (c, k = 1) => { const q = C(c); return `vec3(${f(q.r * k)},${f(q.g * k)},${f(q.b * k)})`; };
export const BEAT = 166 / 60; // ударов в секунду в песне dimos (songs.js)
export const S = [3.28, 5.33], L = [6.02, 8.16], B = [5.16, 7.55]; // двери: студия и гостиная в стене x 4.2, вторая спальня в стене z 8.5
export const ARCH = { x: 5.9, y: .84, r: 1.5 }; // арка на кухню в стене z 3.23
export const TREE = [2.92, 5.77], TV = [.203, .885, 10.77], SONY = [.47, .56, 9.86];
// base: свет комнаты [цвет, сила]; lamps: [x, y, z, цвет, сила, насколько быстро гаснет]
const LAMPS = [
  { base: ['#eef2fb', .82], lamps: [[2.1, 2.4, 2.9, '#f6f9ff', .66, .16], [1.85, 1.08, .95, '#58a8ff', .6, 2.2], [2.3, .62, 5.15, '#ffb860', .7, 2.6]] }, // студия: круглая холодная лампа, монитор, ночник
  { base: ['#b4b9c0', .37], lamps: [[TREE[0], 1.05, 6.2, '#ffdc84', 2.6, 1.35], [2.75, 1.7, 11.05, '#fff0b0', 1.7, .7], [.5, .92, 10.77, '#ffffff', 1.7, .85], [.7, .6, 9.86, '#ffffff', .7, 3.2], [4.3, 1.5, 7.1, '#fff0d8', .8, 1.1]] }, // гостиная: ёлка, окно, телевизор, колонка, свет из коридора
  { base: ['#f4f6ff', .74], lamps: [[5.3, 2.45, 1.3, '#fffaf0', .42, .3], [6.9, 2.45, 1.3, '#fffaf0', .42, .3], [5.7, 1.4, .1, '#fff6e6', .2, 1.2], [5.0, .68, 2.5, '#ff8a2c', 1.5, 2.2], [4.8, .72, .9, '#ff4a22', .5, 5]] }, // кухня: потолок, окно, духовка, конфорки
  { base: ['#fbf8f5', .78], lamps: [[5.7, 2.45, 4.2, '#fff6e8', .42, .3], [5.7, 2.45, 6.0, '#fff6e8', .42, .3], [5.7, 2.45, 7.8, '#fff6e8', .42, .3]] },
  { base: ['#efe9e6', .58], lamps: [[6.0, 2.3, 10.9, '#fff0da', .62, .22], [7.1, 2.3, 10.9, '#fff0da', .62, .22], [6.1, 2.0, 8.4, '#fff4e6', .4, .8]] },
], N = 5;
const flat = LAMPS.map(r => [...r.lamps, ...Array(N - r.lamps.length).fill([0, 0, 0, '#000000', 0, 1])]);
// Чем светит телевизор: сцены меняются раз в семь секунд, плавно
const TVK = 'float w_=mod(time_/7.,2.),tk_=smoothstep(.93,1.,fract(w_));tk_=w_<1.?tk_:1.-tk_;vec3 tv_=mix(vec3(.42,.62,1.25),vec3(.95,.62,1.1),tk_)*(.92+.08*sin(time_*2.1)*sin(time_*.7));';
const hue = 'vec3(.5+.5*cos(time_*.35),.45+.4*cos(time_*.35+2.1),.75+.25*cos(time_*.35+4.2))';
export const AIR = `
  vec3 h_=vec3(at.x*${f(1 / M)}+${f(X0)},(at.y-(${f(FLOOR)}))*${f(1 / M)},at.z*${f(1 / M)}+${f(Y0)});
  #ifdef MIRROR
    h_.y=-h_.y;N.y=-N.y;V.y=-V.y;
  #endif
  int a_=h_.x<4.2?(h_.z<5.4?0:1):(h_.z<3.23?2:(h_.z<8.5?3:4)),b_=a_;float t_=0.;
  if(h_.y<2.06){float x_=abs(h_.x-4.2),z_=abs(h_.z-8.5),y_=abs(h_.z-3.23); // в дверях свет соседних комнат перетекает
    if(x_<.5&&((h_.z>${f(S[0])}&&h_.z<${f(S[1])})||(h_.z>${f(L[0])}&&h_.z<${f(L[1])}))){b_=h_.x<4.2?3:(h_.z<5.4?0:1);t_=.5*smoothstep(.5,0.,x_);}
    else if(z_<.5&&h_.x>${f(B[0])}&&h_.x<${f(B[1])}){b_=h_.z<8.5?4:3;t_=.5*smoothstep(.5,0.,z_);}
    else if(y_<.5&&length(vec2(h_.x-${f(ARCH.x)},max(0.,h_.y-${f(ARCH.y)})))<${f(ARCH.r + .004)}){b_=h_.z<3.23?3:2;t_=.5*smoothstep(.5,0.,y_);}}
  const vec3 B_[5]=vec3[5](${LAMPS.map(r => v3(...r.base)).join(',')});
  const vec4 P_[${N * 5}]=vec4[${N * 5}](${flat.flat().map(p => `vec4(${f(p[0])},${f(p[1])},${f(p[2])},${f(p[5])})`).join(',')});
  const vec3 Q_[${N * 5}]=vec3[${N * 5}](${flat.flat().map(p => v3(p[3], p[4])).join(',')});
  ${TVK}vec3 l_=vec3(0.),s_=vec3(0.),r_=reflect(-V,N);float beat_=.72+.28*exp(-3.*fract(time_*${f(BEAT)}));
  for(int j=0;j<2;j++){float k_=j==0?1.-t_:t_;if(k_<.002)continue;int o_=j==0?a_:b_;l_+=B_[o_]*k_*(.93+.07*N.y);
    for(int i=0;i<${N};i++){vec4 p_=P_[o_*${N}+i];if(p_.y==0.)break;vec3 d_=p_.xyz-h_;float n_=length(d_)+.001;d_/=n_;vec3 q_=Q_[o_*${N}+i]*(k_/(1.+n_*n_*p_.w*2.));
      if(o_==1&&i==0)q_*=.62+.76*n2(vec2(h_.x+h_.z*.9,h_.y*.8+h_.x*.3)*5.2+.2*sin(time_*.4)); // огни ёлки пятнами по стене
      if(o_==1&&i==2)q_*=tv_*smoothstep(-.35,.3,h_.x-p_.x+.1);if(o_==1&&i==3)q_*=${hue}*beat_;
      l_+=q_*max(0.,dot(N,d_)*.72+.28);
      #if defined(USE_COLOR_ALPHA)||defined(SATIN)||defined(GLASS)||defined(FLOOR)||defined(ROAD)
        s_+=q_*pow(max(dot(r_,d_),0.),90.)*1.5;
      #endif
    }}
  if(a_==1&&h_.y<.53){float u_=smoothstep(-.05,.45,h_.x-2.)*smoothstep(-.1,.3,4.3-h_.x)*smoothstep(-.05,.4,h_.z-8.3)*smoothstep(-.05,.35,11.5-h_.z);l_*=1.-.34*u_;} // под диваном сумрак
  l_*=1.+.24*smoothstep(-.7,-.98,N.y)*smoothstep(2.4,2.55,h_.y); // потолок белый, лампы его не темнят
  float e_=1.-max(dot(N,V),0.);
  #ifdef FLOOR
    vec2 u_=(a_==2||a_==3)?h_.zx:h_.xz;float g_=floor(u_.y/.3),x_=(u_.x+mod(g_,2.)*.3)/.6,v_=h2(vec2(floor(x_),g_)),m_=n2(h_.xz*9.)*.6+n2(h_.xz*31.)*.4;
    vec2 q_=abs(fract(vec2(x_,u_.y/.3))-.5);float j_=smoothstep(.4985,.4935,q_.x)*smoothstep(.497,.487,q_.y);
    c*=l_*(1.36+.09*v_+.07*m_);c+=s_*.5*j_;diffuseColor.a=1.-min(.5,(.12+.40*e_*e_*e_)*(.82+.36*v_)*j_);
  #elif defined(GLASS)
    c=mix(c*l_*.5,l_*vec3(1.02,1.06,1.12),.25+.6*e_*e_)+s_*2.4;diffuseColor.a=min(1.,.05+.72*pow(e_,2.6)+dot(s_,vec3(.6)));
  #elif defined(SATIN)
    float m_=n2(h_.xz*vec2(24.,160.));c*=l_*(.8+.4*m_);c+=s_*.9+l_*(.02+.3*e_*e_*e_*e_);
  #elif defined(ROAD)
    c*=l_;c+=s_*.55+l_*(.012+.28*e_*e_*e_*e_); // деревянный трек под лаком
  #elif defined(PLUSH)
    c*=l_*(.84+.3*n2(at.xz*3.7));c+=c*e_*e_*.7;
  #elif defined(USE_COLOR_ALPHA)
    float g_=vColor.a;
    if(g_>.9)c*=l_;
    else if(g_>.6){c*=l_*(.92+.16*n2((abs(N.y)>.55?at.xz:vec2(at.x+at.z,at.y*1.3))*5.1));c+=c*e_*e_*.55;} // ткань: ворс ловит свет по краю
    else{vec3 y_=mix(l_*.3,l_*1.15,smoothstep(-.25,.75,r_.y))*(.72+.56*n2(vec2(r_.x*3.+r_.z*2.,r_.y*6.+3.)));
      if(g_>.35)c=c*l_+y_*(.024+.55*e_*e_*e_*e_)+s_*1.7; // глянец
      else if(g_>.17)c=diffuseColor.rgb*(y_*1.75+s_*5.+l_*.12); // металл
      else c=diffuseColor.rgb*(l_*.5+vec3(1.12,.92,.60)*(.36+.85*n2(h_.xz*23.+h_.y*17.)));} // иней на ёлке: светится изнутри от огоньков
  #else
    c*=mix(l_,vec3(1.),.4); // стрелки, щиты и пружины видно всегда
  #endif
  #ifdef MIRROR
    c*=1.-.45*smoothstep(0.,1.5,h_.y);
  #endif
`;

/* ---------- отражение в плитке ---------- */
// Крупное из вещей и стен ещё раз, вниз головой под полом. Плитка полупрозрачная и поверх
export function mirror(list) {
  const p = [], n = [], c = [], id = [];
  for (const o of list) { const map = new Map(), s = o.s; for (const [a, b] of o.big) for (let q = a; q < b; q += 3) for (const v of [s.i[q], s.i[q + 2], s.i[q + 1]]) { let k = map.get(v); if (k === undefined) { k = p.length / 3; map.set(v, k); p.push(s.p[v * 3], -s.p[v * 3 + 1], s.p[v * 3 + 2]); n.push(s.n[v * 3], -s.n[v * 3 + 1], s.n[v * 3 + 2]); c.push(s.c[v * 3], s.c[v * 3 + 1], s.c[v * 3 + 2], o.kinds[v]); } id.push(k); } }
  const g = new T.BufferGeometry(); for (const [k, q, m] of [['position', p, 3], ['normal', n, 3], ['color', c, 4]]) g.setAttribute(k, new T.Float32BufferAttribute(q, m)); g.setIndex(id); return g;
}
// Куда смотрит отражение: у каждой плитки свой крошечный наклон, поэтому огни в ней ломаются. y0 высота пола в мире
const BROKEN = `vec2 tilt(vec3 eye,vec3 p,float big){float h=max(p.y,0.),t=eye.y/max(.001,eye.y+h);vec2 a=mix(eye.xz,p.xz,t),u=(a.x>4.2&&a.y<8.5)?a.yx:a;float g=floor(u.y/.3);vec2 q=vec2(floor((u.x+mod(g,2.)*.3)/.6),g);return (vec2(h2(q),h2(q+7.7))-.5)*h*big;}`;

/* ---------- огоньки ---------- */
// list: [x, y, z, размер ореола, цвет, где вдоль дороги или 0]. Одно облако точек: сам огонёк, ореол и отражение в плитке. flip: какие отражать
export function bulbs(list, a, flip = () => true) {
  const at = [], tint = [], own = [], put = (o, i, low) => { const c = new T.Color(o[4]).getRGB({}, T.SRGBColorSpace); at.push(o[0] * M, o[1] * M, o[2] * M); tint.push(c.r, c.g, c.b); own.push(o[3] * M, (i * .618) % 1, o[5] ?? 0, low); };
  list.forEach((o, i) => { if (flip(o)) put(o, i, 1); }); list.forEach((o, i) => put(o, i, 0));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('tint', new T.Float32BufferAttribute(tint, 3)); g.setAttribute('own', new T.Float32BufferAttribute(own, 4));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, defines: a.calm ? { CALM: 1 } : {}, uniforms: { time_: a.u.time_, tall: { value: 540 } },
    vertexShader: `attribute vec3 tint;attribute vec4 own;uniform float time_,tall;varying vec3 c;varying float px;${NOISE}${BROKEN}
      void main(){vec3 p=position;float k=1.;
        #ifndef CALM
          k=.8+.2*sin(time_*(1.1+own.y*1.9)+own.y*44.);if(own.z>0.)k*=.62+.95*pow(.5+.5*cos((own.z*.045-time_*.55)*6.2832),10.);
        #endif
        if(own.w>.5){vec3 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/${f(M)};p.xz+=tilt(eye,p/${f(M)},.09)*${f(M)};p.y=-p.y;vec3 d=normalize(p/${f(M)}-eye);float q=1.-abs(d.y);k*=mix(.3,.95,q*q);}
        float big=length(modelMatrix[0].xyz);vec4 e=viewMatrix*modelMatrix*vec4(p,1.);float far=-e.z/big;gl_Position=projectionMatrix*e;px=own.x*projectionMatrix[1][1]*tall/max(.2,far);
        float s=clamp(px,2.,150.);gl_PointSize=s;c=tint*k*min(1.,px/2.)*smoothstep(.3,1.6,far);px=s;}`,
    fragmentShader: `varying vec3 c;varying float px;void main(){float r=length(gl_PointCoord*2.-1.),q=max(0.,1.-r),k=.34*q*q*q+smoothstep(.2,.09,r)*1.1+.16*q;if(k<.006)discard;gl_FragColor=vec4(min(c*k+vec3(smoothstep(.14,.04,r))*.6*c,vec3(1.)),1.);}` });
  const o = new T.Points(g, m); o.name = 'bulbs'; o.frustumCulled = false; o.renderOrder = 4; const v = new T.Vector4(); o.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(v).w * .5; m.uniformsNeedUpdate = true; }; return o;
}

/* ---------- телевизор: свой новогодний мультик ---------- */
const FILM = `float ball_(vec2 p,vec2 c,float r){return smoothstep(r,r-.012,length(p-c));}
  float hills(float x,float s){return n2(vec2(x*s,s))*.6+n2(vec2(x*s*2.7,s+4.))*.3;}
  vec3 snowy(vec2 u,float t){vec2 p=vec2(u.x*1.75,u.y);vec3 c=mix(vec3(.32,.72,1.),vec3(.05,.25,.78),u.y);float x=p.x+t*.05;c=mix(c,vec3(.62,.8,1.),smoothstep(.0,.02,.52+.3*hills(x,2.3)-.1-p.y)*.9);c=mix(c,vec3(.9,.96,1.),smoothstep(.0,.02,.28+.26*hills(x*1.6+3.,2.9)-p.y));
    float g=x*3.;vec2 h=vec2(fract(g)-.5,p.y-.2-.05*h2(vec2(floor(g),1.)));float roof=step(abs(h.x),.34-max(0.,h.y-.05)*2.4)*step(0.,h.y)*step(h.y,.19);c=mix(c,mix(vec3(.85,.3,.25),vec3(1.),step(.06,h.y)),roof);c=mix(c,vec3(1.,.85,.35),step(abs(h.x),.08)*step(.0,h.y)*step(h.y,.045));
    vec2 q=vec2(.95+.22*sin(t*.5),.58+.06*sin(t*1.1));c=mix(c,vec3(1.,.5,.12),ball_(p,q,.21));c=mix(c,vec3(1.,.75,.2),ball_(p,q,.21)*step(.5,fract((p.x-q.x)*7.)));c=mix(c,vec3(1.),max(ball_(p,q-vec2(0.,.19),.07),max(ball_(p,q-vec2(.08,.17),.055),ball_(p,q-vec2(-.08,.17),.055))));c=mix(c,vec3(.55,.25,.12),step(abs(p.x-q.x),.05)*step(q.y-.33,p.y)*step(p.y,q.y-.26));
    for(int i=0;i<3;i++){float s=9.+float(i)*6.;vec2 w=vec2(p.x+t*.06+.03*sin(t+p.y*6.),p.y+t*(.12+.05*float(i)))*s,d=fract(w)-.5;float r=h2(floor(w)+float(i)*9.);c=mix(c,vec3(1.),smoothstep(.13,.05,length(d-(r-.5)*.5))*step(.45,r));}return c;}
  vec3 room(vec2 u,float t){vec2 p=vec2(u.x*1.75,u.y);vec3 c=mix(vec3(.42,.16,.62),vec3(.88,.3,.6),u.y);c=mix(c,vec3(.24,.1,.42),step(p.y,.2));float s=floor(p.x*5.);vec2 h=vec2(fract(p.x*5.)-.5,p.y-.66);c=mix(c,vec3(.99,.78,.3),step(abs(p.y-.62),.016));c=mix(c,.5+.5*cos(s*1.7+vec3(0.,2.,4.)),step(abs(h.x),.3)*step(0.,h.y-.0)*step(h.y,.1+.12*h2(vec2(s,3.))));
    for(int i=0;i<3;i++){float k=float(i);vec2 q=vec2(.42+k*.46+.05*sin(t*.8+k),.24+.2*abs(sin(t*1.5+k*1.3)));vec3 w=i==0?vec3(.2,.85,.8):i==1?vec3(1.,.8,.2):vec3(1.,.4,.35);c=mix(c,w,ball_(p,q,.12));c=mix(c,vec3(1.),max(ball_(p,q+vec2(-.035,.03),.032),ball_(p,q+vec2(.045,.03),.032)));c=mix(c,vec3(.1,.05,.2),max(ball_(p,q+vec2(-.028,.03),.015),ball_(p,q+vec2(.052,.03),.015)));}return c;}
  vec3 film(vec2 u,float time_){${TVK}vec3 c=mix(snowy(u,time_),room(u,time_),tk_);float b=smoothstep(.11,.12,u.y)*smoothstep(.11,.12,1.-u.y);return c*c*mix(.02,1.05,b);}`;
export function film(geometry, a, flip = false) { // flip: отражение в полу
  const m = new T.ShaderMaterial({ transparent: flip, depthWrite: !flip, blending: flip ? T.AdditiveBlending : T.NoBlending, side: flip ? T.DoubleSide : T.FrontSide, uniforms: { time_: a.calm ? { value: 2.5 } : a.u.time_ },
    vertexShader: `varying vec2 v;varying vec3 p,eye;void main(){v=uv;p=position/${f(M)};eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/${f(M)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: flip ? `varying vec2 v;varying vec3 p,eye;uniform float time_;${NOISE}${BROKEN}${FILM}void main(){vec3 q=vec3(p.x,-p.y,p.z);vec2 d=tilt(eye,q,.11);vec2 u=v+vec2(d.y,0.)*.8;if(abs(u.x-.5)>.5)discard;float e=1.-abs(normalize(p-eye).y);vec3 c=film(u,time_);gl_FragColor=vec4(c*(.2+.55*e*e),1.);\n#include <colorspace_fragment>\n}`
      : `varying vec2 v;uniform float time_;${NOISE}${FILM}void main(){gl_FragColor=vec4(film(v,time_),1.);\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(geometry, m); o.name = 'film'; if (flip) o.renderOrder = 3; return o;
}
// Монитор студии: дорожки программы для музыки, бегунок идёт в такт
export function daw(geometry, a) {
  const m = new T.ShaderMaterial({ uniforms: { time_: a.calm ? { value: 1 } : a.u.time_ }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float time_;${NOISE}void main(){float t=time_*${f(BEAT / 32)};vec2 p=vec2(v.x*16.,(1.-v.y)*10.);vec3 c=vec3(.012,.016,.035);float r=floor(p.y);if(r>=1.&&r<9.&&v.x>.13){float x=(v.x-.13)/.87*8.+floor(t)*8.*.0,b=floor(x),on=step(.28,h2(vec2(b+floor(t)*8.,r)));vec3 w=.5+.5*cos(r*1.1+vec3(0.,2.1,4.2));float in_=step(.06,fract(x))*step(.12,fract(p.y))*step(fract(p.y),.88),wave=step(abs(fract(p.y)-.5),.38*n2(vec2(x*22.,r*7.)));c=mix(vec3(.02,.025,.05),w*(.18+.75*wave),on*in_);}
      else if(v.x<=.13&&r>=1.&&r<9.){c=vec3(.05,.055,.09)*step(.1,fract(p.y));c+=vec3(.1,.9,.5)*step(v.x,.02+.09*(.35+.65*n2(vec2(time_*5.,r*3.))))*step(.35,fract(p.y))*step(fract(p.y),.55);}
      else c=vec3(.03,.035,.06)+vec3(.1,.5,.9)*step(.9,fract(p.x*.5))*step(.3,fract(p.y))*step(fract(p.y),.7);
      float q=.13+.87*fract(t);c+=vec3(.9)*smoothstep(.004,.001,abs(v.x-q));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(geometry, m); o.name = 'film'; return o;
}

/* ---------- ночь за окном ---------- */
// panes: [{ way: 'n' | 's' | 'w', at, a, b, y0, y1, tree }] стёкла. За ними глубина: дом напротив, снег в три слоя. tree: в стекле отражается ёлка
export function night(panes, a) {
  const p = [], n = [], k = [], id = []; for (const { way, at, a: u0, b: u1, y0, y1, tree = 0 } of panes) { const base = p.length / 3, w = { n: [0, 0, -1], s: [0, 0, 1], w: [-1, 0, 0] }[way], q = way === 'w' ? [[at, y0, u1], [at, y0, u0], [at, y1, u0], [at, y1, u1]] : way === 'n' ? [[u0, y0, at], [u1, y0, at], [u1, y1, at], [u0, y1, at]] : [[u1, y0, at], [u0, y0, at], [u0, y1, at], [u1, y1, at]]; for (const v of q) { p.push(...v.map(c => c * M)); n.push(...w); k.push(tree); } id.push(base, base + 1, base + 2, base, base + 2, base + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('way', new T.Float32BufferAttribute(n, 3)); g.setAttribute('tree', new T.Float32BufferAttribute(k, 1)); g.setIndex(id);
  const m = new T.ShaderMaterial({ uniforms: { time_: a.u.time_ }, vertexShader: `attribute vec3 way;attribute float tree;varying vec3 p,eye,w;varying float k;void main(){w=way;k=tree;p=position/${f(M)};eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/${f(M)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 p,eye,w;varying float k;uniform float time_;${NOISE}
      void main(){vec3 d=normalize(p-eye);float o=max(.02,dot(d,w));vec3 h=p+d*(27./o);vec2 q=vec2(abs(w.x)>.5?h.z:h.x,h.y);vec3 c=mix(vec3(.026,.030,.088),vec3(.004,.008,.034),smoothstep(-4.,24.,q.y));float mo=dot(d,vec3(-.880,.352,-.319));c+=vec3(.92,.95,1.)*smoothstep(.9992,.9995,mo)+vec3(.10,.13,.26)*pow(max(mo,0.),70.);
        float b=floor(q.x/11.),top=2.5+7.*h2(vec2(b,2.));if(q.y<top){c=mix(vec3(.006,.007,.018),vec3(.011,.012,.028),h2(vec2(b,5.)));vec2 r=vec2(fract(q.x/11.)*6.,q.y*.42),i=floor(r),z=fract(r);float on=h2(i+vec2(b*7.,3.));if(on>.62&&abs(z.x-.5)<.27&&abs(z.y-.5)<.3)c=mix(vec3(1.,.62,.22),vec3(.55,.7,1.),step(.93,on))*(.22+.3*h2(i+b))*(.6+.4*z.y);}
        else if(q.y<top+.34)c=vec3(.07,.085,.16);
        for(int i=0;i<3;i++){float f=float(i);vec3 e=p+d*((.6+f*2.4)/o);vec2 s=vec2((abs(w.x)>.5?e.z:e.x)+.1*sin(time_*.6+e.y*2.+f),e.y+time_*(.36-.05*f))*(6.5-f*1.6),j=floor(s);float r=h2(j+f*13.);c+=vec3(.40,.45,.58)*smoothstep(.02+.075*fract(r*7.),.0,length(fract(s)-.5-(vec2(r,fract(r*17.))-.5)*.7))*step(.4,r)*(1.-.22*f);}
        if(k>.5){vec3 r=vec3(w.x!=0.?-d.x:d.x,d.y,w.z!=0.?-d.z:d.z);vec2 to=vec2(${f(TREE[0])},${f(TREE[1])})-p.xz;float l=length(r.xz),t=dot(to,r.xz)/(l*l);if(t>0.){float y=p.y+r.y*t,x=(to.x*r.z-to.y*r.x)/l,R=.38*(1.-y/2.1);if(y>.1&&y<2.25&&abs(x)<R){float g=n2(vec2(x*46.,y*46.));c+=vec3(1.,.72,.34)*(.05+.65*smoothstep(.72,.86,g))*.75;}}}
        gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(g, m); o.name = 'wall'; return o;
}

/* ---------- тюль ---------- */
// Белый занавес складками, лицом к +z, верх на нуле. Дышит у пола сильнее, чем у карниза; на складках плотнее, между ними видно окно
export function tulle(w, h, a) {
  const g = new T.PlaneGeometry(w * M, h * M, 190, 8).translate(0, -h / 2 * M, 0), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time_: a.calm ? { value: 1 } : a.u.time_ },
    vertexShader: `varying vec2 v;varying vec3 e,s;uniform float time_;float z_(vec2 p){float t=clamp(-p.y/${f(h * M)},0.,1.),x=p.x/${f(M)};return ${f(M)}*((.012+.012*t)*sin(x*46.+1.3*sin(x*7.)+.5*sin(time_*.7+x*3.)*t)+t*t*(.018*sin(time_*.9+x*2.1)+.012*sin(time_*1.7-x*3.7)));}
      void main(){vec3 p=position;p.z=z_(p.xy);float d=.35;s=normalize(normalMatrix*normalize(vec3((z_(p.xy-vec2(d,0.))-z_(p.xy+vec2(d,0.)))/(2.*d),0.,1.)));v=vec2(p.x,-p.y)/${f(M)};vec4 q=modelViewMatrix*vec4(p,1.);e=-q.xyz;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec2 v;varying vec3 e,s;uniform float time_;${NOISE}void main(){vec3 n=normalize(s);float k=abs(dot(n,normalize(e))),l=.5+.5*n.x*.8,t=n2(vec2(v.x*90.,v.y*3.))*.5+n2(vec2(v.x*23.,v.y*1.3+4.))*.5;vec3 c=mix(vec3(.66,.69,.76),vec3(1.,1.,1.02),l)*(.82+.24*t)*(1.-.12*v.y/${f(h)});c+=vec3(.02,.05,.13)*exp(-3.*length(vec2(v.x+.14,v.y-1.72)));float a=mix(.98,.76,k*k)+.12*(t-.5);a=max(a,smoothstep(.05,.0,v.y));gl_FragColor=vec4(c*c,clamp(a,0.,1.));\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(g, m); o.name = 'glass'; o.renderOrder = 1; return o;
}

/* ---------- свет гирлянды на том, по чему едем ---------- */
// geometry: лента вдоль дороги, uv: [метры от середины, метры вдоль круга]. Под каждой лампочкой тёплое пятно, по пятнам бежит та же волна, что и по лампочкам
export function pools(geometry, a, edge) {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide, defines: a.calm ? { CALM: 1 } : {}, uniforms: { time_: a.u.time_ },
    vertexShader: 'varying vec2 v;varying float far;void main(){v=uv;vec4 e=modelViewMatrix*vec4(position,1.);far=-e.z;gl_Position=projectionMatrix*e;}',
    fragmentShader: `varying vec2 v;varying float far;uniform float time_;void main(){float q=abs(abs(v.x)-${f(edge)}),u=abs(fract((v.y-1.)/3.+.5)-.5)*3.,k=.8;
      #ifndef CALM
        k=.55+1.15*pow(.5+.5*cos((v.y*.045-time_*.55)*6.2832),10.);
      #endif
      float g=exp(-sqrt(q*q+u*u)*1.15)*.42+exp(-q*.62)*.11;g*=k*smoothstep(330.,120.,far);if(g<.004)discard;gl_FragColor=vec4(vec3(1.,.70,.32)*g,1.);}` });
  const o = new T.Mesh(geometry, m); o.name = 'pools'; o.renderOrder = 1; return o;
}

/* ---------- лучи ламп и телевизора с пылью внутри ---------- */
// list: [[откуда], [куда], [радиус в начале, в конце], цвет, сила]. Одна сетка на всю квартиру
export function rays(list, a) {
  const p = [], n = [], uv = [], tint = [], id = [], A = new T.Vector3(), B = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, -1, 0), v = new T.Vector3(); const N = 22;
  for (const [from, to, r, c, k] of list) { A.set(...from); B.set(...to).sub(A); const len = B.length(); q.setFromUnitVectors(up, B.normalize()); const base = p.length / 3, w = C(c).getRGB({}, T.SRGBColorSpace); for (let i = 0; i <= N; i++) for (const t of [0, 1]) { const e = i / N * Math.PI * 2; v.set(Math.cos(e) * r[t], -t * len, Math.sin(e) * r[t]).applyQuaternion(q).add(A); p.push(v.x * M, v.y * M, v.z * M); v.set(Math.cos(e), (r[1] - r[0]) / len, Math.sin(e)).applyQuaternion(q).normalize(); n.push(v.x, v.y, v.z); uv.push(i / N, t); tint.push(w.r * k, w.g * k, w.b * k); if (i && t) { const x = base + i * 2; id.push(x - 2, x - 1, x, x, x - 1, x + 1); } } }
  const g = new T.BufferGeometry(); for (const [k, q_, m] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2], ['tint', tint, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(q_, m)); g.setIndex(id);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time_: a.u.time_ },
    vertexShader: 'attribute vec3 tint;varying vec3 c,n,e,at;varying vec2 v;void main(){c=tint;v=uv;at=position;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);e=-q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: `varying vec3 c,n,e,at;varying vec2 v;uniform float time_;${NOISE}void main(){float f=abs(dot(normalize(n),normalize(e))),d=length(e),s=.75+.5*n2(vec2(at.x+at.z*.7,at.y-time_*.8)*.22);float k=f*f*f*pow(1.-v.y,1.3)*smoothstep(0.,.3,v.y)*2.*s*smoothstep(3.,38.,d);if(k<.003)discard;gl_FragColor=vec4(c*k,1.);}` });
  const o = new T.Mesh(g, m); o.name = 'rays'; o.renderOrder = 5; return o;
}
