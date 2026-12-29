// Свет «Квартиры DiMos»: лампы по комнатам, глянец, металл, ткань и плитка (AIR, кусок для look.air), огоньки гирлянд с отражением в полу, телевизор, ночь за окном, тюль, лучи ламп.
// Материалы мира различаются через defines: FLOOR плитка, MIRROR то, что видно в плитке, GLASS стекло, TOP то, на чём стоят и что постелено. Обычные вещи читают четвёртое число цвета (dimos-kit.js: MATT, CLOTH, GLOSS, METAL).
import { T, C } from './world-kit.js';
import { NOISE } from './light.js';
import { M, X0, Y0, FLOOR, NORTH } from './dimos-kit.js';

const f = v => Number(v).toFixed(4), v3 = (c, k = 1) => { const q = C(c); return `vec3(${f(q.r * k)},${f(q.g * k)},${f(q.b * k)})`; };
export const BEAT = 166 / 60; // ударов в секунду в песне dimos (songs.js)
export const S = [3.28, 5.33], L = [5.97, 8.16], B = [5.16, 7.55]; // двери: студия и гостиная в стене x 4.2, вторая спальня в стене z 8.5
export const ARCH = { x: 5.9, y: .84, r: 1.5 }; // арка на кухню в стене z 3.23
export const TREE = [2.92, 5.72], TV = [.203, .885, 10.77], SONY = [.47, .56, 9.86];
export const PIANO = { x0: 5.92, x1: 6.84, z0: 6.4, z1: 7.618 }, MAT = [.45, .93, 3.2, 2.228]; // клавиши на полу коридора: 14 белых поперёк дороги, первая у z1; игровой коврик на рабочем столе [x0, z0, x1, z1]
export const BALLS = [[2.75, 2.2, 3.9], [2.1, 2.16, 8.6], [5.9, 2.26, 1.1], [5.9, 2.26, 6.05], [6.35, 2.2, 10.4]]; // диско-шары по комнатам: студия, гостиная, кухня, коридор, вторая спальня
/* ---------- шоу: три круга, три света ---------- */
// Первый круг вечер: горят лампы. Второй вечеринка: лампы притушены, крутится диско-шар. На третьем свет гасят: луна и салют из окон, фары, неон.
// Числа одни на весь мир, крутит их show() в dimos-show.js. on_ люстры и точки, party_ диско, night_ темнота, lamp_ во сколько раз темнее общий свет сцены (его читают и машинки),
// bang_ цвет вспышки салюта, shot_ [номер залпа, сколько ему секунд], cars_ где машинки (метры макета) и горят ли фары, nose_ куда смотрят, neon_ свет под днищем
export const SHOW = { on_: { value: 1 }, party_: { value: 0 }, night_: { value: 0 }, lamp_: { value: 1 }, bang_: { value: new T.Vector3() }, shot_: { value: new T.Vector2(0, 9) }, cars_: { value: Array.from({ length: 8 }, () => new T.Vector4(0, -999, 0, 0)) }, nose_: { value: Array.from({ length: 8 }, () => new T.Vector4(0, -1, 0, 0)) }, neon_: { value: Array.from({ length: 8 }, () => new T.Vector3()) }, spin_: { value: new T.Vector2(1, 0) } };
Object.defineProperties(SHOW, { tone: { value: [] }, paint: { value: [] } }); // чей цвет уже разобран, это не для шейдера
const lamp = (...names) => Object.fromEntries(names.map(k => [k, SHOW[k]]));
// base: свет комнаты [цвет, сила]; lamps: [x, y, z, цвет, сила, насколько быстро гаснет, когда горит: 0 пока не погасили свет, 1 всегда, 2 только в темноте]
const LAMPS = [
  { base: ['#e9eefb', .44], lamps: [[2.1, 2.4, 2.9, '#f6f9ff', .5, .16, 0], [2.15, 1.08, .95, '#58a8ff', .8, 2.2, 1], [2.3, .62, 5.15, '#ffb860', .9, 2.4, 1]] }, // студия: круглая холодная лампа, монитор, ночник
  { base: ['#b8b4bc', .3], lamps: [[TREE[0], 1.05, 6.2, '#ffdc84', 2.6, 1.35, 1], [2.75, 1.7, 11.05, '#fff0b0', 1.7, .7, 1], [.5, .92, 10.77, '#ffffff', 1.9, .85, 1], [.7, .6, 9.86, '#ffffff', .8, 3.0, 1], [4.3, 1.5, 7.1, '#ffe9c8', .8, 1.1, 0]] }, // гостиная: ёлка, окно, телевизор, колонка, свет из коридора
  { base: ['#f6f1ee', .36], lamps: [[5.3, 2.45, 1.3, '#fffaf0', .26, .3, 0], [6.9, 2.45, 1.3, '#fffaf0', .26, .3, 0], [6.67, 1.75, .1, '#fff0d8', .55, 2.4, 1], [5.0, .68, 2.5, '#ff8a2c', 1.9, 1.9, 1], [4.8, .74, .95, '#ff4a22', .9, 4, 1]] }, // кухня: потолок, лампа над плакатом, духовка, конфорки
  { base: ['#fbf1e4', .33], lamps: [[5.7, 2.45, 4.2, '#ffeccb', .26, .3, 0], [5.7, 2.45, 7.8, '#ffeccb', .26, .3, 0], [7.1, .62, 4.55, '#ff5ab4', 1.5, 2.2, 2], [4.5, .75, 5.65, '#ffb04a', .7, 2.4, 1], [6.9, .5, 6.6, '#4f7dff', .7, 1.6, 2]] }, // коридор: точки, неон старта, свеча на столике
  { base: ['#f2e6dc', .31], lamps: [[6.0, 2.3, 10.9, '#ffe6c4', .4, .22, 0], [7.1, 2.3, 10.9, '#ffe6c4', .4, .22, 0], [6.1, 2.0, 8.4, '#fff4e6', .3, .8, 0], [5.5, .8, 12.9, '#ffb04a', .9, 1.6, 1], [8.2, .95, 11.1, '#b45aff', .9, 1.4, 2]] }, // вторая спальня: чёрные споты, свеча на подоконнике, неон за изголовьем
  { base: ['#000000', 0], lamps: [[5.68, 1.35, -.45, '#fff0d8', 2.3, .75, 0], [1.9, 1.35, 0, '#cfe2ff', 1.9, .6, 0], [5.7, 1.2, -4.3, '#ffae52', 2.6, .5, 1], [2.6, .85, -4.3, '#ffb457', 1.3, 1.0, 1], [1.33, 1.0, -2.1, '#ffb860', 1.8, 1.2, 1]] }, // крыша: свет из окон кухни и студии, цифры года, фонарь, салютные фонтаны у взлёта
  { base: ['#000000', 0], lamps: [[1.05, 1.2, 11.5, '#ffe0a8', 2.0, .75, 1], [2.9, 1.4, 11.55, '#ffd58c', 2.2, .7, 1], [6.25, 1.4, 13.1, '#ffe6c4', 2.0, .7, 0], [.7, 1.2, 14.9, '#ffcf86', 2.0, .6, 1], [2.95, .75, 13.45, '#ff8a34', 2.6, .8, 1]] }, // терраса: огоньки гостиной, окно спальни, ёлка, костёр
], N = 5, ROOMS = LAMPS.length;
const flat = LAMPS.map(r => [...r.lamps, ...Array(N - r.lamps.length).fill([0, 0, 0, '#000000', 0, 1, 0])]), list4 = (name, v) => `const vec4 ${name}[${v.length}]=vec4[${v.length}](${v.map(q => `vec4(${q.map(f).join(',')})`).join(',')});`;
export const HUE = 'vec3 hue_(float x){return .5+.5*cos(6.2832*x+vec3(0.,2.1,4.2));}vec3 pure_(float x){vec3 c=hue_(x);return c*c*(1.6-.6*c);}'; // pure_ сочнее
const SX = .32; // косой свет из окна уходит вбок
/* ---------- как считается свет ---------- */
// Дорого стоило то, что каждая точка экрана перебирала все лампы двух комнат. Теперь ровный свет ламп считается в вершинах (GLOW, varying vL): вещи мелкие, а у крупных
// грани нарезаны (split в dimos-kit.js), поэтому на глаз разницы нет. В точках (AIR) остаётся только то, у чего есть край или блик:
// круги под точками в потолке, лунный прямоугольник, зайчики, фары, отблески ламп на глянце, стекле и плитке. Шум и зайчики лежат в картинках GRAIN и SPOTS.
const ARR = `${list4('P_', flat.flat().map(p => [p[0], p[1], p[2], p[5]]))}
  ${list4('Q_', flat.flat().map(p => { const q = C(p[3]); return [q.r * p[4], q.g * p[4], q.b * p[4], p[6]]; }))}
  ${list4('G_', [[2.1, 2.9, 1, 1], [0, 0, 1, 1], [4.98, .15, .96, 1.175], [4.74, 4.05, 2.24, 1.3], [7.1, 11.05, 1, 1], [0, 0, 1, 1], [0, 0, 1, 1]])}
  ${list4('H_', [[0, 0, .9, .62], [0, 0, 1, 0], [2, 2, 5.0, .86], [1, 3, 4.6, 1.05], [0, 0, 1.5, .8], [0, 0, 1, 0], [0, 0, 1, 0]])}
  // Лампы в потолке: круг света под каждой, на стенах от него дуги. G_ первая лампа и шаг, H_ сколько ещё рядов, узость, сила
  float pool_(int o,vec3 h,vec3 N){vec4 g=G_[o],q=H_[o];if(q.w<.01)return 0.;vec2 d=h.xz-g.xy-clamp(floor((h.xz-g.xy)/g.zw+.5),vec2(0.),q.xy)*g.zw;float y=max(.05,2.6-h.y);return q.w*exp(-dot(d,d)/(y*y)*q.z)*(.6+.4*abs(N.y));}
  int room_(vec3 h,float o){return o>.5?(h.z<6.?5:6):(h.x<4.2?(h.z<5.4?0:1):(h.z<3.23?2:(h.z<8.5?3:4)));}`;
const PLACE = `vec3 h_=vec3(at.x*${f(1 / M)}+${f(X0)},(at.y-(${f(FLOOR)}))*${f(1 / M)},at.z*${f(1 / M)}+${f(Y0)});`;
// Чем светит телевизор: сцены меняются раз в семь секунд, плавно
const TVK = 'float w_=mod(time_/7.,2.),tk_=smoothstep(.93,1.,fract(w_));tk_=w_<1.?tk_:1.-tk_;vec3 tv_=mix(vec3(.42,.62,1.25),vec3(.95,.62,1.1),tk_)*(.92+.08*sin(time_*2.1)*sin(time_*.7));';
const hue = 'vec3(.5+.5*cos(time_*.35),.45+.4*cos(time_*.35+2.1),.75+.25*cos(time_*.35+4.2))', THUD = `float thud_=.72+.28*exp(-3.*fract(time_*${f(BEAT)}));`;
const FORCE = '(e_.w<.5?on_:(e_.w<1.5?1.-.22*night_:night_+.5*party_))'; // сила лампы сейчас. e_.w: 0 пока не погасили свет, 1 всегда, 2 только в темноте
export const HEADV = `uniform float on_,party_,night_;uniform vec3 bang_;varying vec4 vL;varying float vO;
  const vec3 B_[${ROOMS}]=vec3[${ROOMS}](${LAMPS.map(r => v3(...r.base)).join(',')});${ARR}`;
// vL: свет в этом месте, в четвёртом числе насколько близко дверь в соседнюю комнату (0…0.5); vO: 1 на улице. scale: во сколько раз мир крупнее макета
export const GLOW = scale => `{vec3 at=vAt/${f(scale)},N=inverseTransformDirection(transformedNormal,viewMatrix);${PLACE}
  #ifdef MIRROR
    h_.y=-h_.y;N.y=-N.y;
  #endif
  float o_=h_.x<-.02||h_.x>8.6||h_.y>2.75||h_.z<(h_.x<4.2?-.03:${f(NORTH - .03)})||h_.z>(h_.x<4.2?11.63:13.18)?1.:0.;int a_=room_(h_,o_),b_=a_;float t_=0.;
  if(h_.y<2.04&&o_<.5){float x_=abs(h_.x-4.2),z_=abs(h_.z-8.5),y_=abs(h_.z-3.23); // в дверях свет соседних комнат перетекает, а на стене вокруг двери нет
    if(x_<.5&&((h_.z>${f(S[0] + .01)}&&h_.z<${f(S[1] - .01)})||(h_.z>${f(L[0] + .01)}&&h_.z<${f(L[1] - .01)}))){b_=h_.x<4.2?3:(h_.z<5.4?0:1);t_=.5*smoothstep(.5,0.,x_);}
    else if(z_<.5&&h_.x>${f(B[0] + .01)}&&h_.x<${f(B[1] - .01)}){b_=h_.z<8.5?4:3;t_=.5*smoothstep(.5,0.,z_);}
    else if(y_<.5&&length(vec2(h_.x-${f(ARCH.x)},max(0.,h_.y-${f(ARCH.y)})))<${f(ARCH.r + .004)}-.02*abs(N.z)){b_=h_.z<3.23?3:2;t_=.5*smoothstep(.5,0.,y_);}}
  ${TVK}tv_=mix(tv_,vec3(1.2,.86,.42)+bang_*2.,night_);${THUD}vec3 l_=vec3(0.);
  for(int j=0;j<2;j++){float k_=j==0?1.-t_:t_;if(k_<.002)continue;int o=j==0?a_:b_;l_+=k_*(B_[o]*(.93+.07*N.y)*on_+(o>4?vec3(0.):vec3(.15,.07,.25)*(party_*(.8+.4*thud_))+vec3(.045,.062,.17)*night_));
    #if defined(FLOOR)||defined(TOP)||defined(MIRROR)
      l_+=vec3(1.,.95,.86)*(pool_(o,h_,N)*on_*k_);
    #endif
    for(int i=0;i<${N};i++){vec4 p_=P_[o*${N}+i];if(p_.y==0.)break;vec3 d_=p_.xyz-h_;float n_=length(d_)+.001;vec4 e_=Q_[o*${N}+i];vec3 q_=e_.rgb*(k_*${FORCE}/(1.+n_*n_*p_.w*2.));
      if(o==1&&i==2)q_*=tv_*smoothstep(-.35,.3,h_.x-p_.x+.1);if(o==1&&i==3)q_*=${hue}*thud_;l_+=q_*max(0.,dot(N,d_)/n_*.72+.28);}}
  if(a_>4){float sk_=.5+.5*N.y;l_+=vec3(.13,.20,.47)*(.3+.7*sk_)+vec3(.40,.53,.95)*(.62*max(0.,dot(N,vec3(-.72,.62,-.31))))+bang_*(.3+.7*sk_)*1.2;} // ночь на улице: небо, луна, салют
  if(a_==1&&h_.y<.53){float u_=smoothstep(-.05,.45,h_.x-2.)*smoothstep(-.1,.3,4.3-h_.x)*smoothstep(-.05,.4,h_.z-8.3)*smoothstep(-.05,.35,11.5-h_.z);l_*=1.-(.58+.2*night_)*u_;} // под диваном сумрак
  l_*=1.+.24*smoothstep(-.7,-.98,N.y)*smoothstep(2.4,2.55,h_.y)*on_; // потолок белый, лампы его не темнят
  vL=vec4(l_,t_);vO=o_;}`;
// Картинки для шейдера. Зайчики диско-шара: вся сфера вокруг него, развёрнутая в квадрат, низ посередине. rgb цвет клетки, a сколько до её края. Крутит её spin_
let spots = null, grain = null; const SPOT = .165, SIZE = 256, picture = (px, format) => { const t = new T.DataTexture(px, SIZE, SIZE, format); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = t.minFilter = T.LinearFilter; t.needsUpdate = true; return t; };
export const SPOTS = () => {
  if (spots) return spots; const n = SIZE, px = new Uint8Array(n * n * 4), dice = (x, y) => { const v = Math.sin(x * 41.3 + y * 289.1) * 43758.5; return v - Math.floor(v); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let x = (i + .5) / n * 2 - 1, z = (j + .5) / n * 2 - 1; const y = Math.abs(x) + Math.abs(z) - 1; if (y > 0) [x, z] = [(1 - Math.abs(z)) * (x < 0 ? -1 : 1), (1 - Math.abs(x)) * (z < 0 ? -1 : 1)];
    const v = Math.asin(y / Math.hypot(x, y, z)) / SPOT, r = Math.floor(v), u = Math.atan2(z, x) / SPOT * Math.max(.2, Math.cos((r + .5) * SPOT)), q = Math.floor(u), s = dice(q + .5, r + .5), k = (j * n + i) * 4; if (s < .6) continue; // горят две клетки из пяти
    for (let c = 0; c < 3; c++) px[k + c] = 255 * (.5 + .5 * Math.cos(s * 23.248 + [0, 2.1, 4.2][c])); px[k + 3] = 255 * Math.max(0, 1 - 2 * Math.hypot(u - q - .5, v - r - .5));
  }
  spots = picture(px, T.RGBAFormat); spots.addEventListener('dispose', () => { spots = null; }); return spots;
};
// Случайные числа для шума g2: одна выборка вместо четырёх синусов
export const GRAIN = () => { if (grain) return grain; const px = new Uint8Array(SIZE * SIZE); let v = 7; for (let i = 0; i < px.length; i++) { v = Math.imul(v ^ v >>> 15, 2246822519) + 1013904223 | 0; px[i] = v >>> 24; } grain = picture(px, T.RedFormat); grain.addEventListener('dispose', () => { grain = null; }); return grain; };
export const HEAD = `uniform float on_,party_,night_,lamp_,top_;uniform vec2 spin_;uniform vec3 bang_,neon_[8];uniform vec4 cars_[8],nose_[8];uniform sampler2D spots_,grain_;varying vec4 vL;varying float vO;${HUE}
  ${ARR}
  float g2(vec2 q){vec2 i=floor(q),k=q-i;return texture2D(grain_,(i+k*k*(3.-2.*k)+.5)*${f(1 / SIZE)}).r;}
  ${list4('W_', [[0, .5, 3.2, .52], [11.6, 1.7, 3.95, .42], [NORTH, 5.15, 6.2, .8], [0, 0, 0, 0], [13.15, 5.3, 7.2, .66], [0, 0, 0, 0], [0, 0, 0, 0]])}
  float out_=0.; // 1 на улице
  const vec3 D_[${ROOMS}]=vec3[${ROOMS}](${[...BALLS, [1.7, 1.75, .9], [2.0, 1.7, 10.6]].map(b => `vec3(${b.map(f).join(',')})`).join(',')});
  // Луна и салют через окно: косой прямоугольник с перекладиной на всём, что перед ним. W_ плоскость стекла, от, до, наклон
  vec3 pane_(int o,vec3 h,vec3 N,vec3 b){vec4 w=W_[o];if(w.w==0.)return vec3(0.);float g=w.x-h.z,t=abs(g),y=h.y+t*w.w,x=h.x+t*${f(SX)},e=.03+.045*t;if(o==0)e+=.16;
    float k=smoothstep(w.y-e,w.y+e,x)*smoothstep(w.z+e,w.z-e,x)*smoothstep(.7-e,.7+e,y)*smoothstep(2.24+e,2.24-e,y)*(1.-.75*smoothstep(.03+e*.8,.0,abs(x-(w.y+w.z)*.5)));
    return (vec3(.30,.46,1.05)+b*3.2)*k*max(0.,dot(N,normalize(vec3(${f(SX)},w.w,sign(g)))))+b*.34*exp(-t*.5)*(.5+.5*dot(N,vec3(0.,.3,sign(g)))*.95);}
  // Диско-шар: цветные зайчики по всей комнате. D_ где висит, spin_ на сколько повёрнут
  vec3 disco_(int o,vec3 h,vec3 N){vec3 d=h-D_[o];float l=length(d);d/=l;float k=max(.12,-dot(N,d));d.xz=mat2(spin_.x,spin_.y,-spin_.y,spin_.x)*d.xz;d/=abs(d.x)+abs(d.y)+abs(d.z);
    vec2 u=d.y>0.?(1.-abs(d.zx))*vec2(d.x<0.?-1.:1.,d.z<0.?-1.:1.):d.xz;vec4 q=texture2D(spots_,u*.5+.5);float z=.5-.5*q.a;return q.rgb*((smoothstep(.31,.2,z)+.35*smoothstep(.5,.2,z))*k*2.6/(1.+l*l*.12));}
  // Фары двумя лучами вперёд и неон под днищем
  vec3 lamps_(vec3 at,vec3 N){vec3 s=vec3(0.);for(int i=0;i<8;i++){vec3 d=at-cars_[i].xyz;float q=dot(d,d);if(q>2100.)continue;vec4 n=nose_[i];float z=dot(d.xz,n.xy),x=abs(dot(d.xz,vec2(-n.y,n.x)));if(q<70.)s+=neon_[i]*(exp(-q*.085)*(.35+.65*max(N.y,0.)));
      if(z>0.){float w=.95+z*.2,b=x-.75-z*.05,h=d.y/(1.5+z*.13);s+=vec3(1.,.93,.78)*(cars_[i].w*exp(-b*b/(w*w)*1.7-h*h-z*.05)*smoothstep(.4,3.,z)*(.3+.7*max(0.,dot(N,normalize(vec3(-n.x,.55,-n.y)))))*.4);}}return 1.-exp(-s);}
  // Отблески ламп своей комнаты: r куда отражается взгляд, k в дверях сходит на нет, чтобы на пороге не было шва
  // Ни continue, ни break: с ними этот цикл один стоил на Mac до 2,4 мс из семи (замерено). Дешевле посчитать все пять ламп, пустые светят нулём
  vec3 shine_(int o,vec3 h,vec3 r,float k){vec3 s=vec3(0.);for(int i=0;i<${N};i++){vec4 p_=P_[o*${N}+i],e_=Q_[o*${N}+i];vec3 d_=p_.xyz-h;float n_=dot(d_,d_)+.001,c=max(dot(r,d_),1e-4);s+=e_.rgb*(${FORCE}*pow(c*c/n_,45.)/(1.+n_*p_.w*2.));}return s*(k*1.5);}
`;
// Тень от верхнего света: на полу и на том, по чему едем, мягкая вблизи (16 выборок), на вещах и вдалеке хватает четырёх
export const TAP = `
  #if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0
    float tap_(sampler2D m,vec2 size,float bias,float radius,vec4 p){
      #if defined(FLOOR)||defined(TOP)
        if(vFogDepth<70.)return getShadow(m,size,bias,radius,p);
      #endif
      p.xyz/=p.w;p.z+=bias;if(p.x<0.||p.x>1.||p.y<0.||p.y>1.||p.z>1.)return 1.;vec2 u=p.xy*size-.5,k=fract(u),e=1./size;u=(u-k+.5)*e;
      return mix(mix(texture2DCompare(m,u,p.z),texture2DCompare(m,u+vec2(e.x,0.),p.z),k.x),mix(texture2DCompare(m,u+vec2(0.,e.y),p.z),texture2DCompare(m,u+e,p.z),k.x),k.y);}
  #endif
`;
export const FADE = 'if(fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671106,.0058372))))>smoothstep(4.6,7.6,vFogDepth))discard;'; // тает перед камерой: своя машинка видна всегда
export const AIR = `
  #if defined(NEAR)&&defined(USE_FOG)
    ${FADE}
  #endif
  ${PLACE}out_=vO;vec3 l_=vL.rgb;
  #ifdef MIRROR
    h_.y=-h_.y;c*=l_*((1.-.45*smoothstep(0.,1.5,h_.y))/lamp_); // то, что видно в плитке: без бликов и ворса, плитка сверху всё равно их смажет
  #else
  int a_=room_(h_,vO);
  #if !defined(FLOOR)&&!defined(TOP)
    if(on_>.01&&a_!=1&&a_<5)l_+=vec3(1.,.95,.86)*(pool_(a_,h_,N)*on_);
  #endif
  if(night_>.01)l_+=pane_(a_,h_,N,bang_)*(night_*(1.-vL.a));
  if(party_>.01)l_+=disco_(a_,h_,N)*(party_*(1.-2.*vL.a));
  #ifndef GLASS
    if(night_>.01&&h_.y<1.3)l_+=lamps_(at,N)*night_; // фары светят низко, стены наверху их не считают
  #endif
  if(vO>.5)l_*=1.08/(1.+.5*dot(l_,vec3(.3,.45,.25))); // на улице темно, глаз привык: у ламп снег не слепит
  l_/=lamp_;float e_=1.-max(dot(N,V),0.);
  #ifdef FLOOR
    vec3 s_=shine_(a_,h_,reflect(-V,N),1.-2.*vL.a);
    if(h_.y>.0015&&a_==3){
    // большое пианино поперёк коридора: клавиша горит под машинкой и гаснет за ней (ярко только рядом с машинкой: целиком она мигала бы на пол-окна), волна света бежит к финишу
    ${THUD}float k_=(${f(PIANO.z1)}-h_.z)*${f(14 / (PIANO.z1 - PIANO.z0))},w_k=floor(k_),x_=(h_.x-${f(PIANO.x0)})*${f(1 / (PIANO.x1 - PIANO.x0))},b_k=floor(k_+.5),m_=mod(b_k-1.,7.),in_=step(0.,x_)*step(x_,1.)*step(0.,k_)*step(k_,14.);
    float black=step(abs(k_-b_k),.29)*step(.4,x_)*step(.5,abs(m_-2.))*step(.5,abs(m_-6.))*step(.5,b_k)*step(b_k,13.5); // между ми и фа, си и до чёрной нет
    float under=smoothstep(23.,8.,vFogDepth);black*=1.-.88*under; // под колёсами клавиши почти ровные: чёрные мелькали бы по шесть в секунду
    float seam=smoothstep(.0,.035,abs(k_-b_k))*smoothstep(.0,.006,min(x_,1.-x_));vec3 g_=vec3(0.);
    for(int i=0;i<8;i++){vec3 d=cars_[i].xyz;if(d.y>1.4)continue;float X=d.x*${f(1 / M)}+${f(X0)},Z=(${f(PIANO.z1)}-d.z*${f(1 / M)}-${f(Y0)})*${f(14 / (PIANO.z1 - PIANO.z0))};if(abs(X-${f((PIANO.x0 + PIANO.x1) / 2)})>${f((PIANO.x1 - PIANO.x0) / 2 + .025)}||Z<-1.||Z>20.)continue;float a=w_k-floor(Z),x=h_.x-X;g_=max(g_,neon_[i]*(step(-.5,a)*step(a,.5)*.95+step(a,-.5)*exp((k_-Z)*.42)*.55)*(.12+.88*exp(-x*x*150.)));}g_*=1.-.55*smoothstep(11.,6.,vFogDepth);
    float v_=pow(max(.5+.5*cos(k_*.449-time_*2.6),0.),6.);vec3 i_=mix(vec3(1.,.72,.3)*v_*.22,pure_(w_k*.0714-time_*.12)*(.16+.34*v_+.2*thud_),party_);i_=mix(i_,mix(vec3(.06,.18,.8),vec3(1.,.66,.22),v_)*(.1+.5*v_),night_);float dim_=1.-.62*max(party_,night_);
    vec3 o_=mix(mix(vec3(.015),vec3(.80,.79,.76)*(.86+.14*smoothstep(0.,.5,x_))*dim_,seam*in_),vec3(.012,.012,.016),black*in_);o_*=1.-.22*under*in_;float on_k=min(1.,dot(g_,vec3(.8)));g_*=g_;c=o_*l_*(1.-.8*on_k*(1.-black))+s_*(.45+.3*black)+l_*(.012+.13*e_*e_*e_*e_)*in_;
    c+=max(g_,i_)*(in_*seam*mix(1.,.05,black))/lamp_;diffuseColor.a=1.;
    }else{
    vec2 u_=(a_==2||a_==3)?h_.zx:h_.xz;float g_=floor(u_.y/.3),x_=(u_.x+mod(g_,2.)*.3)/.6,v_=texture2D(grain_,(vec2(floor(x_),g_)+.5)*${f(1 / SIZE)}).r;
    vec2 q_=abs(fract(vec2(x_,u_.y/.3))-.5);float j_=smoothstep(.4985,.4935,q_.x)*smoothstep(.497,.487,q_.y);
    c*=l_*(1.1+.09*v_+.07*g2(h_.xz*13.));c+=s_*.5*j_;diffuseColor.a=1.-min(.55,(.14+.42*e_*e_*e_)*(.82+.36*v_)*j_);}
  #elif defined(GLASS)
    vec3 s_=shine_(a_,h_,reflect(-V,N),1.-2.*vL.a);c=mix(c*l_*.5,l_*vec3(1.02,1.06,1.12),.25+.6*e_*e_)+s_*2.4;diffuseColor.a=min(1.,.05+.72*pow(max(e_,0.),2.6)+dot(s_,vec3(.6)));
  #elif defined(TOP) // top_: 0 камень и дерево, 1 ткань, 2 игровой коврик, 3 снег. Одна программа на всё, что постелено и на чём стоят
    if(top_<.5){c*=l_*(.8+.4*g2(h_.xz*vec2(24.,160.)));c+=shine_(a_,h_,reflect(-V,N),1.)*.9+l_*(.02+.3*e_*e_*e_*e_);}
    else{c*=l_*(.84+.3*g2(at.xz*3.7));c+=c*e_*e_*.7;
    if(top_>2.5){ // снег: синева в глубине, редкие искры вблизи, розовый и голубой от неона под машинками уже в l_
      c*=.80;c+=diffuseColor.rgb*vec3(.03,.05,.12)*(1.-e_);
      if(vFogDepth<46.){vec2 q_=at.xz*5.5,i_=floor(q_);float r=h2(i_);if(r>.55)c+=l_*(pow(max(0.,sin(r*61.+dot(V,vec3(9.,5.,11.))+time_*.5)),24.)*smoothstep(.2,.05,length(fract(q_)-.5-(vec2(fract(r*7.),fract(r*13.))-.5)*.5))*smoothstep(46.,12.,vFogDepth)*1.7);}}
    else if(top_>1.5) // игровой коврик: светится кайма, под колёсами расходятся круги цвета
      {vec3 g_=vec3(0.);for(int i=0;i<8;i++){vec3 d=at-cars_[i].xyz;float r=length(d.xz)*${f(1 / M)};if(abs(d.y)>1.6||r>.6)continue;float q=fract(time_*.7+float(i)*.137);g_+=neon_[i]*(smoothstep(.03,.0,abs(r-.06-q*.5))*(1.-q)*(1.-q)*1.3+exp(-r*24.)*.5);}
      vec2 m_=vec2(${f((MAT[0] + MAT[2]) / 2)},${f((MAT[1] + MAT[3]) / 2)}),n_=abs(h_.xz-m_)-vec2(${f((MAT[2] - MAT[0]) / 2)},${f((MAT[3] - MAT[1]) / 2)});float q_=max(n_.x,n_.y);g_+=hue_(atan(h_.z-m_.y,h_.x-m_.x)*.1592+time_*.07)*(smoothstep(-.017,-.009,q_)*1.5+exp(min(q_,0.)*26.)*.3);
      c+=g_*(.42+.4*party_+.5*night_)/lamp_;}}
  #elif defined(USE_COLOR_ALPHA)
    float g_=vColor.a;
    if(g_>.9)c*=l_;
    else if(g_>.6){c*=l_*(.92+.16*g2((abs(N.y)>.55?at.xz:vec2(at.x+at.z,at.y*1.3))*5.1));c+=c*e_*e_*.55;} // ткань: ворс ловит свет по краю
    else{vec3 r_=reflect(-V,N),y_=mix(l_*.3,l_*1.15,smoothstep(-.25,.75,r_.y))*(.72+.56*g2(vec2(r_.x*3.+r_.z*2.,r_.y*6.+3.)));
      if(g_>.35)c=c*l_+y_*(.024+.55*e_*e_*e_*e_)+shine_(a_,h_,r_,1.)*1.7; // глянец
      else if(g_>.17)c=diffuseColor.rgb*(y_*1.75+shine_(a_,h_,r_,1.)*5.+l_*.12); // металл
      else c=diffuseColor.rgb*(l_*.5+vec3(1.12,.92,.60)*(.36+.85*g2(h_.xz*23.+h_.y*17.)));} // иней на ёлке: светится изнутри от огоньков
  #else
    c*=mix(l_,vec3(1.+1.6*night_),.4); // стрелки, щиты и пружины видно всегда, в темноте они светятся
  #endif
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
// list: [x, y, z, размер ореола, цвет, где вдоль дороги или 0, 'main' гаснет вместе с люстрами, цвет в темноте]. Одно облако точек: сам огонёк, ореол и отражение в плитке. flip: какие отражать
export function bulbs(list, a, flip = () => true) {
  const at = [], tint = [], dusk = [], own = [], srgb = v => new T.Color(v).getRGB({}, T.SRGBColorSpace), put = (o, i, low) => { const c = srgb(o[4]), q = srgb(o[7] ?? o[4]); at.push(o[0] * M, o[1] * M, o[2] * M); tint.push(c.r, c.g, c.b); dusk.push(q.r, q.g, q.b); own.push(o[3] * M, (i * .618) % 1 + (o[6] === 'main' ? 2 : 0), o[5] ?? 0, low); };
  list.forEach((o, i) => { if (flip(o)) put(o, i, 1); }); list.forEach((o, i) => put(o, i, 0));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('tint', new T.Float32BufferAttribute(tint, 3)); g.setAttribute('dusk', new T.Float32BufferAttribute(dusk, 3)); g.setAttribute('own', new T.Float32BufferAttribute(own, 4));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, defines: a.calm ? { CALM: 1 } : {}, uniforms: { time_: a.u.time_, tall: { value: 540 }, ...lamp('on_', 'party_', 'night_') },
    vertexShader: `attribute vec3 tint,dusk;attribute vec4 own;uniform float time_,tall,on_,party_,night_;varying vec3 c;varying float px;${NOISE}${BROKEN}${HUE}
      void main(){vec3 p=position,w=mix(tint,dusk,night_);float k=1.,y=fract(own.y);bool road=own.z>0.;if(own.y>1.5)k*=on_*on_;
        #ifdef CALM
          if(road)w=mix(w,hue_(own.z*.0045),party_);
        #else
          k*=.8+.2*sin(time_*(1.1+y*1.9)+y*44.);if(road){w=mix(w,hue_(own.z*.0045-time_*.3)*1.15,party_);k*=.62+.95*pow(max(.5+.5*cos((own.z*.045-time_*.55)*6.2832),0.),10.);}
        #endif
        if(road)k*=1.+.25*night_;
        if(own.w>.5){vec3 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/${f(M)};p.xz+=tilt(eye,p/${f(M)},.09)*${f(M)};p.y=-p.y;vec3 d=normalize(p/${f(M)}-eye);float q=1.-abs(d.y);k*=mix(.3,.95,q*q);}
        float big=length(modelMatrix[0].xyz);vec4 e=viewMatrix*modelMatrix*vec4(p,1.);float far=-e.z/big;gl_Position=projectionMatrix*e;px=own.x*(road?1.+.2*night_:1.)*projectionMatrix[1][1]*tall/max(.2,far);
        float s=clamp(px,2.,150.);gl_PointSize=s;c=w*k*min(1.,px/2.)*smoothstep(.3,1.6,far);px=s;if(k<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec3 c;varying float px;void main(){float r=length(gl_PointCoord*2.-1.),q=max(0.,1.-r),k=.34*q*q*q+smoothstep(.2,.09,r)*1.1+.16*q;if(k<.006)discard;gl_FragColor=vec4(min(c*k+vec3(smoothstep(.14,.04,r))*.6*c,vec3(1.)),1.);}` });
  const o = new T.Points(g, m); o.name = 'bulbs'; o.frustumCulled = false; o.renderOrder = 4; const v = new T.Vector4(); o.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(v).w * .5; m.uniformsNeedUpdate = true; }; return o;
}

/* ---------- салют ---------- */
export const SHOT = 1.4; // залп раз в столько секунд: и в окнах, и вспышкой по комнате (show), и в телевизоре
// p от середины залпа в его радиусах, n номер, t секунд с хлопка
const SPARK = `vec3 spark_(vec2 p,float n,float t){if(t<0.||t>2.6)return vec3(0.);float g=1.-exp(-3.*t);p.y+=.13*t*t;float a=atan(p.y,p.x)/6.2832,r=length(p);vec3 w=hue_(n*.37+.08),c=vec3(1.,.96,.85)*exp(-r*r*60.)*exp(-t*9.)*2.;if(r>1.35)return c;
    for(int i=0;i<2;i++){float m=i==0?26.:15.,q=a*m+float(i)*.4+n*.7,e=h2(vec2(floor(q+m)-step(m-.5,floor(q+m)-floor(n*.7+float(i)*.4))*0.,n+float(i)*9.)),R=g*(i==0?1.:.6)*(.7+.4*e),x=(fract(q)-.5)*6.2832/m*r,y=r-R;float k=exp(-x*x*2600.)*(exp(-y*y*900.)*1.6+smoothstep(-.42*g,0.,y)*step(y,0.)*.55);c+=mix(w,vec3(1.),.25+.4*exp(-t*4.))*k*(.65+.35*sin(t*31.+e*40.));}
    return c*exp(-t*1.35)*smoothstep(2.6,1.7,t);}`;

/* ---------- телевизор: свой новогодний мультик ---------- */
const FILM = `${HUE}${SPARK}uniform float night_,tick_;uniform sampler2D glyph;float ball_(vec2 p,vec2 c,float r){return smoothstep(r,r-.012,length(p-c));}
  float hills(float x,float s){return n2(vec2(x*s,s))*.6+n2(vec2(x*s*2.7,s+4.))*.3;}
  vec3 snowy(vec2 u,float t){vec2 p=vec2(u.x*1.75,u.y);vec3 c=mix(vec3(.32,.72,1.),vec3(.05,.25,.78),u.y);float x=p.x+t*.05;c=mix(c,vec3(.62,.8,1.),smoothstep(.0,.02,.52+.3*hills(x,2.3)-.1-p.y)*.9);c=mix(c,vec3(.9,.96,1.),smoothstep(.0,.02,.28+.26*hills(x*1.6+3.,2.9)-p.y));
    float g=x*3.;vec2 h=vec2(fract(g)-.5,p.y-.2-.05*h2(vec2(floor(g),1.)));float roof=step(abs(h.x),.34-max(0.,h.y-.05)*2.4)*step(0.,h.y)*step(h.y,.19);c=mix(c,mix(vec3(.85,.3,.25),vec3(1.),step(.06,h.y)),roof);c=mix(c,vec3(1.,.85,.35),step(abs(h.x),.08)*step(.0,h.y)*step(h.y,.045));
    vec2 q=vec2(.95+.22*sin(t*.5),.58+.06*sin(t*1.1));c=mix(c,vec3(1.,.5,.12),ball_(p,q,.21));c=mix(c,vec3(1.,.75,.2),ball_(p,q,.21)*step(.5,fract((p.x-q.x)*7.)));c=mix(c,vec3(1.),max(ball_(p,q-vec2(0.,.19),.07),max(ball_(p,q-vec2(.08,.17),.055),ball_(p,q-vec2(-.08,.17),.055))));c=mix(c,vec3(.55,.25,.12),step(abs(p.x-q.x),.05)*step(q.y-.33,p.y)*step(p.y,q.y-.26));
    for(int i=0;i<3;i++){float s=9.+float(i)*6.;vec2 w=vec2(p.x+t*.06+.03*sin(t+p.y*6.),p.y+t*(.12+.05*float(i)))*s,d=fract(w)-.5;float r=h2(floor(w)+float(i)*9.);c=mix(c,vec3(1.),smoothstep(.13,.05,length(d-(r-.5)*.5))*step(.45,r));}return c;}
  vec3 room(vec2 u,float t){vec2 p=vec2(u.x*1.75,u.y);vec3 c=mix(vec3(.42,.16,.62),vec3(.88,.3,.6),u.y);c=mix(c,vec3(.24,.1,.42),step(p.y,.2));float s=floor(p.x*5.);vec2 h=vec2(fract(p.x*5.)-.5,p.y-.66);c=mix(c,vec3(.99,.78,.3),step(abs(p.y-.62),.016));c=mix(c,.5+.5*cos(s*1.7+vec3(0.,2.,4.)),step(abs(h.x),.3)*step(0.,h.y-.0)*step(h.y,.1+.12*h2(vec2(s,3.))));
    for(int i=0;i<3;i++){float k=float(i);vec2 q=vec2(.42+k*.46+.05*sin(t*.8+k),.24+.2*abs(sin(t*1.5+k*1.3)));vec3 w=i==0?vec3(.2,.85,.8):i==1?vec3(1.,.8,.2):vec3(1.,.4,.35);c=mix(c,w,ball_(p,q,.12));c=mix(c,vec3(1.),max(ball_(p,q+vec2(-.035,.03),.032),ball_(p,q+vec2(.045,.03),.032)));c=mix(c,vec3(.1,.05,.2),max(ball_(p,q+vec2(-.028,.03),.015),ball_(p,q+vec2(.052,.03),.015)));}return c;}
  vec3 film(vec2 u,float time_){${TVK}vec3 c=mix(snowy(u,time_),room(u,time_),tk_);float b=smoothstep(.11,.12,u.y)*smoothstep(.11,.12,1.-u.y);return c*c*mix(.02,1.05,b);}
  // последний круг: отсчёт до полуночи под салют, цифры с листа glyph
  vec3 count(vec2 u,float time_){vec2 p=vec2(u.x*1.75,u.y);vec3 c=mix(vec3(.10,.05,.24),vec3(.01,.015,.07),u.y);for(int i=0;i<3;i++){float n=floor(time_/.9)-float(i),t=time_-n*.9;c+=spark_((p-vec2(.25+1.25*h2(vec2(n,3.)),.5+.36*h2(vec2(n,5.))))/.42,n,t);}
    float k=0.,q=tick_;if(q<.5)k=texture2D(glyph,vec2(clamp((u.x-.03)/.94,0.,1.),clamp((u.y-.3)/.4,0.,1.)*.5)).r*step(abs(u.y-.5),.2);else{float two=step(9.5,q),x=(u.x-(two>.5?.27:.385))/.23,i=floor(x);if(i>=0.&&i<=two){float d=two>.5&&i<.5?floor(q*.1):mod(q,10.);k=texture2D(glyph,vec2((d+clamp(fract(x),.02,.98))*.1,.5+clamp((u.y-.16)/.68,0.,1.)*.5)).r*step(abs(u.y-.5),.34);}}
    return mix(c,vec3(1.,.86,.36)*1.25,k);}`;
// Цифры и поздравление для отсчёта: верхняя половина листа 0…9, нижняя строка целиком
let glyphs = null; const sheet = () => { if (glyphs) return glyphs; const e = document.createElement('canvas'); e.width = 1024; e.height = 256; const c = e.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 1024, 256); c.fillStyle = '#f00'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '900 124px "Arial Black", Arial, sans-serif'; for (let i = 0; i < 10; i++) c.fillText(i, (i + .5) * 102.4, 68, 98); c.font = '900 92px "Arial Black", Arial, sans-serif'; c.fillText('С НОВЫМ ГОДОМ!', 512, 194, 1000); const t = new T.CanvasTexture(e); t.addEventListener('dispose', () => { glyphs = null; }); return glyphs = t; };
export const TICK = { value: 60 }; // сколько секунд до полуночи
export function film(geometry, a, flip = false) { // flip: отражение в полу
  const m = new T.ShaderMaterial({ transparent: flip, depthWrite: !flip, blending: flip ? T.AdditiveBlending : T.NoBlending, side: flip ? T.DoubleSide : T.FrontSide, uniforms: { time_: a.calm ? { value: 2.5 } : a.u.time_, ...lamp('night_'), tick_: TICK, glyph: { value: sheet() } },
    vertexShader: `varying vec2 v;varying vec3 p,eye;void main(){v=uv;p=position/${f(M)};eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/${f(M)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: flip ? `varying vec2 v;varying vec3 p,eye;uniform float time_;${NOISE}${BROKEN}${FILM}void main(){vec3 q=vec3(p.x,-p.y,p.z);vec2 d=tilt(eye,q,.11);vec2 u=v+vec2(d.y,0.)*.8;if(abs(u.x-.5)>.5)discard;float e=1.-abs(normalize(p-eye).y);vec3 c=mix(film(u,time_),count(u,time_),night_);gl_FragColor=vec4(c*(.2+.55*e*e),1.);\n#include <colorspace_fragment>\n}`
      : `varying vec2 v;uniform float time_;${NOISE}${FILM}void main(){gl_FragColor=vec4(mix(film(v,time_),count(v,time_),night_),1.);\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(geometry, m); o.name = 'film'; if (flip) o.renderOrder = 3; return o;
}
// Монитор студии: дорожки программы для музыки, бегунок идёт в такт
export function daw(geometry, a) {
  const m = new T.ShaderMaterial({ uniforms: { time_: a.calm ? { value: 1 } : a.u.time_, ...lamp('party_', 'night_') }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float time_,party_,night_;${NOISE}${HUE}
      vec3 bars(vec2 v){float x=v.x*40.,i=floor(x),b=fract(time_*${f(BEAT)}),h=(.14+.8*pow(n2(vec2(i*.8,floor(time_*${f(BEAT * 2)})*1.7)),1.3))*(.68+.32*exp(-3.*b))*(1.-.5*abs(v.x-.5));vec3 w=hue_(i/40.*.8+time_*.06);float y=v.y-.05;return w*(step(.16,fract(x))*step(0.,y)*step(y,h*.9)*step(.2,fract(v.y*28.))*(.35+1.1*v.y)+.045+.5*exp(-abs(length((v-vec2(.5,.62))*vec2(1.8,1.))-.16-.05*exp(-4.*b))*60.));}
      void main(){float t=time_*${f(BEAT / 32)};vec2 p=vec2(v.x*16.,(1.-v.y)*10.);vec3 c=vec3(.012,.016,.035);float r=floor(p.y);if(r>=1.&&r<9.&&v.x>.13){float x=(v.x-.13)/.87*8.+floor(t)*8.*.0,b=floor(x),on=step(.28,h2(vec2(b+floor(t)*8.,r)));vec3 w=.5+.5*cos(r*1.1+vec3(0.,2.1,4.2));float in_=step(.06,fract(x))*step(.12,fract(p.y))*step(fract(p.y),.88),wave=step(abs(fract(p.y)-.5),.38*n2(vec2(x*22.,r*7.)));c=mix(vec3(.02,.025,.05),w*(.18+.75*wave),on*in_);}
      else if(v.x<=.13&&r>=1.&&r<9.){c=vec3(.05,.055,.09)*step(.1,fract(p.y));c+=vec3(.1,.9,.5)*step(v.x,.02+.09*(.35+.65*n2(vec2(time_*5.,r*3.))))*step(.35,fract(p.y))*step(fract(p.y),.55);}
      else c=vec3(.03,.035,.06)+vec3(.1,.5,.9)*step(.9,fract(p.x*.5))*step(.3,fract(p.y))*step(fract(p.y),.7);
      float q=.13+.87*fract(t);c+=vec3(.9)*smoothstep(.004,.001,abs(v.x-q));c=mix(c,bars(v),max(party_,night_));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(geometry, m); o.name = 'film'; return o;
}

/* ---------- ночь за окном ---------- */
// panes: [{ way: 'n' | 's' | 'w', at, a, b, y0, y1, tree }] стёкла. За ними глубина: дом напротив, снег в три слоя. tree: в стекле отражается ёлка
// Город на Новый год: 16 домов по кругу в 28 метрах, луна, звёзды, салют. p откуда смотрим, d куда (метры квартиры). Один и тот же и за стеклом, и над крышей
const CITY = `${NOISE}${HUE}${SPARK}
  vec3 city_(vec3 p,vec3 d,float time,float fest,vec2 shot,vec3 bang){vec2 o=p.xz-vec2(4.,6.);float A=max(dot(d.xz,d.xz),1e-4),B=dot(o,d.xz),t=(sqrt(max(0.,B*B-A*(dot(o,o)-784.62)))-B)/A,y=p.y+d.y*t,u=(atan(p.z+d.z*t-6.,p.x+d.x*t-4.)+3.14159265)*28.0112,up=max(d.y,0.),mo=dot(d,vec3(-.880,.352,-.319));
    vec3 c=mix(vec3(.105,.062,.135),vec3(.020,.032,.115),smoothstep(-.02,.26,d.y));c=mix(c,vec3(.004,.009,.042),smoothstep(.2,.85,d.y));
    vec2 g=vec2(atan(d.z,d.x)*44.,d.y*58.),i=floor(g);float r=h2(i),w=.7+.3*sin(time*(.6+r*2.)+r*40.);c+=vec3(.75,.85,1.)*step(.84,r)*smoothstep(.13,.02,length(fract(g)-.5-(vec2(fract(r*9.),fract(r*23.))-.5)*.6))*(.15+.85*fract(r*57.))*w*smoothstep(.08,.3,d.y);
    float cl=n2(vec2(u*.075+time*.012,y*.17))*.62+n2(vec2(u*.21-time*.01,y*.42+3.))*.38;c+=vec3(.055,.065,.13)*smoothstep(.5,.95,cl)*smoothstep(6.,13.,y)*smoothstep(46.,22.,y)*(.5+3.*pow(max(mo,0.),9.));
    c+=vec3(1.05,1.05,1.)*smoothstep(.99895,.99925,mo)*(.80+.28*n2(d.zy*70.))+vec3(.16,.21,.40)*pow(max(mo,0.),60.)+vec3(.05,.07,.15)*pow(max(mo,0.),9.);
    if(fest>.01){c+=bang*(.06+.10*smoothstep(.6,.0,up))*fest;for(int k=0;k<6;k++){float n=shot.x-float(k/2),q=float(k-(k/2)*2),R=4.4+3.*h2(vec2(n,1.+q)),x=mod(u-(h2(vec2(n,3.+q*4.))*.5+q*.5)*176.+88.,176.)-88.;c+=spark_(vec2(x,y-13.-9.*h2(vec2(n,7.+q)))/R,n+q*.5,shot.y+float(k/2)*${f(SHOT)})*fest*1.25;}}
    float f=floor(u/7.),far=5.5+7.*h2(vec2(mod(f,25.),9.));if(y<far)c=mix(vec3(.030,.030,.075),vec3(.075,.050,.095),smoothstep(6.,-2.,y));
    float b=floor(u/11.),top=2.5+7.*h2(vec2(b,2.)),v=u/11.-b;if(y<top){c=mix(vec3(.008,.010,.027),vec3(.018,.019,.045),h2(vec2(b,5.)))*(.8+.5*v);vec2 q=vec2(v*6.,y*.42),j=floor(q),z=fract(q);float on=h2(j+vec2(b*7.,3.));if(on>.55&&abs(z.x-.5)<.27&&abs(z.y-.5)<.3)c=mix(vec3(1.,.60,.21),vec3(.55,.7,1.),step(.92,on))*(.30+.42*h2(j+b))*(.6+.4*z.y);if(y>top-2.38&&y<top-2.3+.12*sin(v*19.))c+=vec3(.9,.5,.2)*step(.6,fract(v*24.))*.5;c+=vec3(.22,.11,.035)*smoothstep(-1.,-13.,y);}
    else if(y<top+.42)c=mix(vec3(.10,.13,.25),vec3(.22,.28,.48),(y-top)/.42);
    return c;}`;
const FEST = 'night_+.5*party_+.2*(1.-min(1.,night_+party_))'; // на первом круге хлопают вдалеке, на последнем вовсю
// Небо и город вокруг дома: вместо купола мира. Рисуется после комнат, поэтому стоит дёшево: видно его только с улицы и через открытые окна
export function heaven(a, scale) {
  return new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { time_: a.u.time_, ...lamp('party_', 'night_', 'shot_', 'bang_') }, vertexShader: 'varying vec3 d;void main(){d=mat3(modelMatrix)*position;gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(d,1.)).xyww;}',
    fragmentShader: `varying vec3 d;uniform float time_,party_,night_;uniform vec2 shot_;uniform vec3 bang_;${CITY}void main(){gl_FragColor=vec4(city_(cameraPosition*${f(1 / scale / M)}+vec3(${f(X0)},${f(-FLOOR / M)},${f(Y0)}),normalize(d),time_,${FEST},shot_,bang_),1.);\n#include <colorspace_fragment>\n}` });
}
// Закрытое стекло: город, отражение ёлки, снежинки
export function night(panes, a) {
  const p = [], n = [], k = [], id = []; for (const { way, at, a: u0, b: u1, y0, y1, tree = 0 } of panes) { const base = p.length / 3, w = { n: [0, 0, -1], s: [0, 0, 1], w: [-1, 0, 0] }[way], q = way === 'w' ? [[at, y0, u1], [at, y0, u0], [at, y1, u0], [at, y1, u1]] : way === 'n' ? [[u0, y0, at], [u1, y0, at], [u1, y1, at], [u0, y1, at]] : [[u1, y0, at], [u0, y0, at], [u0, y1, at], [u1, y1, at]]; for (const v of q) { p.push(...v.map(c => c * M)); n.push(...w); k.push(tree); } id.push(base, base + 1, base + 2, base, base + 2, base + 3); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('way', new T.Float32BufferAttribute(n, 3)); g.setAttribute('tree', new T.Float32BufferAttribute(k, 1)); g.setIndex(id);
  const m = new T.ShaderMaterial({ uniforms: { time_: a.u.time_, ...lamp('party_', 'night_', 'shot_', 'bang_') }, vertexShader: `attribute vec3 way;attribute float tree;varying vec3 p,eye,w;varying float k;void main(){w=way;k=tree;p=position/${f(M)};eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz/${f(M)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 p,eye,w;varying float k;uniform float time_,party_,night_;uniform vec2 shot_;uniform vec3 bang_;${CITY}
      void main(){vec3 d=normalize(p-eye);float o=max(.02,dot(d,w));vec3 c=city_(eye,d,time_,${FEST},shot_,bang_);
        for(int i=0;i<3;i++){float f=float(i);vec3 e=p+d*((.6+f*2.4)/o);vec2 s=vec2((abs(w.x)>.5?e.z:e.x)+.1*sin(time_*.6+e.y*2.+f),e.y+time_*(.36-.05*f))*(6.5-f*1.6),j=floor(s);float r=h2(j+f*13.);c+=vec3(.40,.45,.58)*smoothstep(.02+.075*fract(r*7.),.0,length(fract(s)-.5-(vec2(r,fract(r*17.))-.5)*.7))*step(.4,r)*(1.-.22*f);}
        if(k>.5){vec3 r=vec3(w.x!=0.?-d.x:d.x,d.y,w.z!=0.?-d.z:d.z);vec2 to=vec2(${f(TREE[0])},${f(TREE[1])})-p.xz;float l=length(r.xz),t=dot(to,r.xz)/(l*l);if(t>0.){float y=p.y+r.y*t,x=(to.x*r.z-to.y*r.x)/l,R=.38*(1.-y/2.1);if(y>.1&&y<2.25&&abs(x)<R){float g=n2(vec2(x*46.,y*46.));c+=vec3(1.,.72,.34)*(.05+.65*smoothstep(.72,.86,g))*.75;}}}
        gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(g, m); o.name = 'wall'; return o;
}

/* ---------- тюль ---------- */
// Белый занавес складками, лицом к +z, верх на нуле. Дышит у пола сильнее, чем у карниза; на складках плотнее, между ними видно окно
export function tulle(w, h, a, wind = 0) { // wind: окно открыто, занавес надувает в комнату
  const g = new T.PlaneGeometry(w * M, h * M, 190, 8).translate(0, -h / 2 * M, 0), m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { time_: a.calm ? { value: 1 } : a.u.time_, ...lamp('on_', 'party_', 'night_', 'bang_') },
    vertexShader: `varying vec2 v;varying vec3 e,s;uniform float time_;float z_(vec2 p){float t=clamp(-p.y/${f(h * M)},0.,1.),x=p.x/${f(M)};return ${f(M)}*((.012+.012*t)*sin(x*46.+1.3*sin(x*7.)+.5*sin(time_*.7+x*3.)*t)+t*t*(.018*sin(time_*.9+x*2.1)+.012*sin(time_*1.7-x*3.7))${wind ? `+t*sqrt(t)*${f(wind)}*(.72+.2*sin(time_*1.25+x*1.7)+.12*sin(time_*2.3-x*4.))` : ''});}
      void main(){vec3 p=position;p.z=z_(p.xy);float d=.35;s=normalize(normalMatrix*normalize(vec3((z_(p.xy-vec2(d,0.))-z_(p.xy+vec2(d,0.)))/(2.*d),0.,1.)));v=vec2(p.x,-p.y)/${f(M)};vec4 q=modelViewMatrix*vec4(p,1.);e=-q.xyz;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec2 v;varying vec3 e,s;uniform float time_,on_,party_,night_;uniform vec3 bang_;${NOISE}${HUE}void main(){vec3 n=normalize(s);float k=abs(dot(n,normalize(e))),l=.5+.5*n.x*.8,t=n2(vec2(v.x*90.,v.y*3.))*.5+n2(vec2(v.x*23.,v.y*1.3+4.))*.5;vec3 c=mix(vec3(.66,.69,.76),vec3(1.,1.,1.02),l)*(.82+.24*t)*(1.-.12*v.y/${f(h)});c=c*(.10+.78*on_)+(.35+.65*t)*l*(hue_(v.x*.16+time_*.05)*.30*party_+(vec3(.10,.17,.40)+bang_*.8)*night_*(1.-.2*v.y));c+=vec3(.02,.05,.13)*(1.+2.*(1.-on_))*exp(-3.*length(vec2(v.x+.14,v.y-1.72)));float a=mix(.98,.76,k*k)+.12*(t-.5);a=max(a,smoothstep(.05,.0,v.y));gl_FragColor=vec4(c*c,clamp(a,0.,1.));\n#include <colorspace_fragment>\n}` });
  const o = new T.Mesh(g, m); o.name = 'glass'; o.renderOrder = 1; return o;
}

/* ---------- свет гирлянды на том, по чему едем ---------- */
// geometry: лента вдоль дороги, uv: [метры от середины, метры вдоль круга]. Под каждой лампочкой тёплое пятно, по пятнам бежит та же волна, что и по лампочкам
const NEON = ['vec3(.07,.72,1.)', 'vec3(1.,.16,.62)']; // в темноте левый край голубой, правый розовый
export const SIDES = ['#1fd0ff', '#ff3fa6', '#b4ff3a']; // то же для лампочек, третий цвет у срезок
export const STEP = 4.5; // через сколько метров дороги висит лампочка гирлянды
export function pools(geometry, a, edge) {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide, defines: a.calm ? { CALM: 1 } : {}, uniforms: { time_: a.u.time_, ...lamp('party_', 'night_') },
    vertexShader: 'varying vec2 v;varying float far;void main(){v=uv;vec4 e=modelViewMatrix*vec4(position,1.);far=-e.z;gl_Position=projectionMatrix*e;}',
    fragmentShader: `varying vec2 v;varying float far;uniform float time_,party_,night_;${HUE}void main(){float q=abs(abs(v.x)-${f(edge)}),u=abs(fract((v.y-1.)*${f(1 / STEP)}+.5)-.5)*${f(STEP)},k=.8;
      #ifndef CALM
        k=.55+1.15*pow(max(.5+.5*cos((v.y*.045-time_*.55)*6.2832),0.),10.);
      #endif
      float g=exp(-sqrt(q*q+u*u)*1.15)*.42+exp(-q*.62)*.11;g*=k*smoothstep(330.,120.,far);if(g<.004)discard;vec3 w=mix(vec3(1.,.70,.32),hue_(v.y*.0045-time_*.3)*1.2,party_);w=mix(w,v.x<0.?${NEON[0]}:${NEON[1]},night_);gl_FragColor=vec4(w*g*(1.+.5*night_),1.);}` });
  const o = new T.Mesh(geometry, m); o.name = 'pools'; o.renderOrder = 1; return o;
}

/* ---------- лучи ламп и телевизора с пылью внутри ---------- */
// list: [[откуда], [куда], [радиус в начале, в конце], цвет, сила, true: горит всегда]. Одна сетка на всю квартиру. На вечеринке лучи люстр цветные и качаются, в темноте их нет
export function rays(list, a) {
  const p = [], n = [], uv = [], tint = [], own = [], id = [], A = new T.Vector3(), B = new T.Vector3(), q = new T.Quaternion(), up = new T.Vector3(0, -1, 0), v = new T.Vector3(); const N = 22;
  list.forEach(([from, to, r, c, k, always], nth) => { A.set(...from); B.set(...to).sub(A); const len = B.length(); q.setFromUnitVectors(up, B.normalize()); const base = p.length / 3, w = C(c).getRGB({}, T.SRGBColorSpace); for (let i = 0; i <= N; i++) for (const t of [0, 1]) { const e = i / N * Math.PI * 2; v.set(Math.cos(e) * r[t], -t * len, Math.sin(e) * r[t]).applyQuaternion(q).add(A); p.push(v.x * M, v.y * M, v.z * M); v.set(Math.cos(e), (r[1] - r[0]) / len, Math.sin(e)).applyQuaternion(q).normalize(); n.push(v.x, v.y, v.z); uv.push(i / N, t); tint.push(w.r * k, w.g * k, w.b * k); own.push(always ? -1 : nth); if (i && t) { const x = base + i * 2; id.push(x - 2, x - 1, x, x, x - 1, x + 1); } } });
  const g = new T.BufferGeometry(); for (const [k, q_, m] of [['position', p, 3], ['normal', n, 3], ['uv', uv, 2], ['tint', tint, 3], ['own', own, 1]]) g.setAttribute(k, new T.Float32BufferAttribute(q_, m)); g.setIndex(id);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { time_: a.calm ? { value: 1 } : a.u.time_, ...lamp('on_', 'party_') },
    vertexShader: `attribute vec3 tint;attribute float own;uniform float time_,on_,party_;varying vec3 c,n,e,at;varying vec2 v;${HUE}void main(){c=tint;v=uv;at=position;vec3 p=position;if(own>=0.){c=tint*on_+hue_(own*.23+time_*.05)*party_*.2;p.xz+=uv.y*party_*${f(M * .5)}*vec2(sin(time_*.9+own*2.1),cos(time_*.7+own*1.3));}n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(p,1.);e=-q.xyz;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec3 c,n,e,at;varying vec2 v;uniform float time_;${NOISE}void main(){float f=abs(dot(normalize(n),normalize(e))),d=length(e),s=.75+.5*n2(vec2(at.x+at.z*.7,at.y-time_*.8)*.22);float k=f*f*f*pow(max(1.-v.y,0.),1.3)*smoothstep(0.,.3,v.y)*2.*s*smoothstep(3.,38.,d);if(k<.003)discard;gl_FragColor=vec4(c*k,1.);}` });
  const o = new T.Mesh(g, m); o.name = 'rays'; o.renderOrder = 5; return o;
}
