// Материалы мастерской и свет в воздухе. Везде обычные координаты Three от центра стола.
// Стол и пыль читают ту же карту глубины солнца, в которую попадают жалюзи, вещи и оба деда.
import * as T from './lib/three.js';
import { SKY } from './chas-vremya.js';

export const KIND = { plain: 0, wood: 1, brass: 2, paint: 3, leather: 4, paper: 5, bulb: 6, leaf: 7, sky: 8, cloth: 10, wall: 11, lume: 12 };
export const sunWay = new T.Vector3(-.74, .57, -1).normalize();

const shadow = `
uniform vec3 origin, lamp, sun;
uniform float time;
#ifdef SUN_MAP
uniform highp sampler2DShadow depthSun;
uniform mat4 toSun;
vec3 projectSun(vec3 p) { return (toSun * vec4(p + origin, 1.)).xyz; }
float lightAt(vec3 q) {
  float edge = max(abs(q.x - .5), abs(q.y - .5));
  return texture(depthSun, q) * (1. - smoothstep(.47, .5, edge));
}
#else
vec3 projectSun(vec3 p) { return p; }
float lightAt(vec3 q) { return .65; }
#endif
float bulb(vec3 p) {
  vec3 d = lamp - p;
  return (1. - smoothstep(1.7, 9.5, length(d.xz))) * smoothstep(-.4, 1.5, d.y);
}`;

const vertex = `
attribute vec4 tint;
varying vec4 ink;
varying vec3 pos, norm;
varying vec2 coord;
uniform vec3 origin;
void main(){
  ink = tint; coord = uv;
  vec4 p = modelMatrix * vec4(position, 1.);
  pos = p.xyz - origin;
  norm = mat3(modelMatrix) * normal;
  gl_Position = projectionMatrix * viewMatrix * p;
}`;

const fragment = `
varying vec4 ink;
varying vec3 pos, norm;
varying vec2 coord;
uniform sampler2D grain, contact, picture;
uniform vec2 glassA, glassB;
${shadow}
float n(vec2 p){return texture2D(grain, p).x;}
${SKY}
float square(float x){return x*x;}
vec3 timber(vec2 p){
  // Годовые кольца огибают сучки. На соседних досках рисунок начинается в другом месте.
  float plank = floor((p.y+.2)/3.);
  p.x += plank * 3.92;
  float water = n(p * vec2(.004,.012));
  float wave = p.y + .075*sin(p.x*1.14 + plank*23.) + .42*water;
  float fibre = n(vec2(p.x*.018,wave*.93));
  float lines = sin(wave*46. + 2.8*sin(wave*8.) + fibre*4.);
  float pores = n(vec2(p.x*.11,wave*3.));
  float value = .63 + .46*water + .56*(fibre-.5) + .36*(pores-.5) + .1*lines;
  float seam = abs(fract((p.y+.2)/3.)-.5);
  value *= 1. - .68*smoothstep(.494,.5,seam);
  return vec3(1.,.92,.8)*value*mix(.83,1.14,fract(plank*.618));
}
float shadowSurface(vec3 p, vec3 N){
  vec3 q = projectSun(p + N*lift);
  q.z -= .00023;
  vec2 e = vec2(.00054,.00018);
  return (lightAt(q+vec3(e,0.)) + lightAt(q-vec3(e,0.)) +
          lightAt(q+vec3(-e.y,e.x,0.)) + lightAt(q-vec3(-e.y,e.x,0.))) * .25;
}
// Свет через толстую подошву собирается двумя дугами на столешнице.
float caustic(vec2 at) {
  vec2 q = pos.xz-at, dir = normalize(-sun.xz);
  float x = dot(q,dir), y = abs(dot(q,vec2(dir.y,-dir.x)));
  if (x<.3 || x>4.5 || y>1.3) return 0.;
  float t = x-.7;
  float band = y-.69+.58*t-.092*t*t;
  float focus = exp(-14.*abs(band))+.27*exp(-17.*abs(band+.16));
  float spot = exp(-2.7*square(x-2.28)-17.*y*y);
  float crescent = exp(-24.*abs(length(q)-.91))*(1.-smoothstep(.25,.87,y));
  return .55*crescent + (.84*focus+1.17*spot)*smoothstep(.55,1.3,x)*(1.-smoothstep(2.3,4.,x));
}

// Для узких просветов между планками считаем пересечение с лучом взгляда.
// Луч обрывается у видимой поверхности. Проверяем, не заслонён ли он от окна.
float shaft(vec3 eye, vec3 ray, float dist, vec2 foot, float spread){
  vec3 delta = eye-vec3(foot.x,0.,foot.y);
  vec3 u = delta-sun*dot(sun,delta), v = ray-sun*dot(sun,ray);
  float nearT = -dot(u,v)/max(dot(v,v),.001);
  float t = clamp(nearT,0.,dist);
  vec3 p = eye+ray*t;
  vec3 d = (u+v*t)/spread;
  float r = dot(d,d);
  float core = exp(-r*.76)+.19*exp(-r*.083);
  vec3 axis = p - d*spread;
  float shadow = lightAt(projectSun(axis));
  return core * (.43+.57*shadow) * smoothstep(.0,2.4,p.y) * smoothstep(0.,2.,dist-t+spread*.47);
}
vec3 air(vec3 color, vec3 view, float dist) {
  // Рассеяние от глаза до видимой поверхности. Смещение убирает полосы, не мерцает на паузе.
  float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711, .005837))));
  float reach = min(45., dist);
  vec3 eye = cameraPosition - origin;
  vec3 a = projectSun(eye), d = (projectSun(eye - view*reach) - a) / 14.;
  float lit = 0.;
  for(int i=0;i<14;i++) lit += lightAt(a+d*(float(i)+jitter));
  float scatter = .16 + 1.28 * pow(max(0.,dot(-view, sun)),4.);
  float strength = lit/14.;
  float shine = (.08+strength*.73)*strength*reach*.018;
  shine += .58*shaft(eye,-view,dist,vec2(3.25,2.3),.86);
  shine += .41*shaft(eye,-view,dist,vec2(.45,2.25),.33);
  shine += .39*shaft(eye,-view,dist,vec2(7.5,-4.75),1.1);
  shine += .32*shaft(eye,-view,dist,vec2(1.7,8.35),.49);
  shine *= scatter * (.99 + .04*sin(time*.45));
  vec3 toBulb = lamp-eye;
  vec3 radius = toBulb + view*clamp(-dot(toBulb,view),0.,dist);
  float glow = (1.5*exp(-dot(radius,radius)*.5) + .21*exp(-dot(radius,radius)*.045))
    *smoothstep(-2.,1.,lamp.y-eye.y);
  float mist = 1. - exp(-dist*.009);
  return mix(color, haze, mist) + rays*shine + vec3(1.,.41,.055)*glow*glowPower;
}
void main() {
  vec3 N = normalize(norm) * (gl_FrontFacing ? 1. : -1.);
  vec3 V = cameraPosition - origin - pos;
  float dist = length(V); V /= max(.001,dist);
  vec3 base = ink.rgb;
  int k = int(ink.a+.5);
  vec2 p = vec2(pos.x + pos.y*.41, pos.z+pos.y*.91);
  float tooth = n(p*3.)-.5;
  float edge = pow(max(0.,1. - abs(dot(V,N))), 3.);
  float direct = max(0.,dot(N,sun)), shade = shadowSurface(pos,N);
  vec3 bounce = mix(low,high,N.y*.5+.5);
  // Насколько главный свет ушёл от полуденного: при dusk = 0 ровно единица
  vec3 turn = dusk > 0. ? warm/vec3(1.,.49,.145)*power/6.2 : vec3(1.);
  float gleam = dusk > 0. ? min(1.4,power/6.2) : 1.;
  float pool = bulb(pos);
  vec3 L = normalize(lamp-pos);
  vec3 illum = bounce*.63 + warm*shade*direct*power + vec3(1.,.56,.21)*pool*(.28+1.9*max(0.,dot(N,L)))*lampPower;
  for (int i=0;i<2;i++) if (boom[i].w > 0.) illum += boomTint[i]*max(0.,dot(N,boom[i].xyz))*slats(pos,boom[i].xyz);
  float occlusion = texture2D(contact, pos.xz/48.+.5).r;
  float ao = mix(occlusion*occlusion, 1., smoothstep(.03,1.2,pos.y));
  if (N.y < .8) ao = mix(.31,1.,smoothstep(.0,.65,pos.y));
  if (k==1) {
    base *= timber(p);
    if (pos.y < .01) {
      if (dusk < .6) illum += vec3(3.3,2.52,1.36)*(caustic(glassA)+caustic(glassB))*turn*(.33+.67*shade)*(1.-smoothstep(.14,.46,dusk));
      // Воск на затёртых местах. Узкие потёртости поперёк волокон.
      vec2 scuff = vec2(p.x*.91+p.y*.41,p.y*.91-p.x*.41);
      float wear = n(scuff*.024);
      float scratches = smoothstep(.69,.86,n(scuff*vec2(.01,2.)));
      base *= 1.+.47*wear*scratches+.28*(wear-.5);
      illum += vec3(.32,.23,.17)*turn*shade*wear*pow(max(0.,1.-N.y*V.y),3.);
    }
  }
  if (k==4) base *= .98 + .84*tooth + .49*(n(p*.6)-.5);
  if (k==5 && abs(N.y)<.8) base *= .8 + .44*n(vec2(pos.y*5.,p.x*.05));
  if (k==7) {
    vec2 u = coord*2.-1.;
    float rib = abs(u.x);
    base *= .82 + .25*sin((u.y-rib*.4)*35.) + .42*(1.-smoothstep(.01,.05,rib));
    illum += vec3(1.7,1.3,.28) * turn * shade * max(.26,-dot(N,sun));
  }
  if (k==10) base *= .86+.17*sin(pos.y*132.)+tooth*.38;
  if (k==11) base *= .85+.15*sin(p.x*1.7)+.12*sin(p.x*3.4);
#ifdef PRINT
  base = texture2D(picture,coord).rgb;
#endif
  // Тёплая кромка в сторону окна и голубой рассеянный свет на теневой стороне.
  vec3 color = base*illum*(1.+tooth*.135);
  // Ночной свет сильнее цвета самой вещи: иначе луна на рыжем дереве серая, а зелёный залп бурый
  if(dusk > .6) color += warm*(.4+ao)*shade*direct*power*.05*smoothstep(.6,.8,dusk);
  if(k==4 || k==10 || k==7) color += edge*vec3(.28,.15,.035)*dim*(.4+shade);
  if(k==5) color *= .7+.3*smoothstep(.03,.52,pos.y);
  if(k==2 || k==3) {
    vec3 R = reflect(-V,N);
    float pane = smoothstep(.35,.91,dot(R,sun));
    float stripe = 1.-smoothstep(.02,.27,abs(R.y-.31));
    vec3 glint = warm*gleam*pane*(.4+stripe*1.3)+cool*square(max(0.,R.y));
    glint += vec3(1.,.49,.145)*pow(max(0.,dot(R,L)),18.) * pool * 1.9;
    if (k==2) color = color*.48 + base*(glint*1.73+.13*dim+edge*.73*dim)*(1.+tooth*.4);
    if (k==3) color += glint*.10 + edge*.115*dim;
  }
  if (k==6) color = base * 3.;
  // Светомасса: стрелки и циферблат набрали света за день и тлеют зелёным
  if (k==12) color += base*base*vec3(.2,.54,.32)*lume;
  if (k==8) {
    vec2 q = pos.xy - vec2(-19.,8.);
    float g = n(pos.xy*.0024 + vec2(time*.00008,0.));
    g += .4*(n(pos.xy*.006)-.5);
    float white = exp(-.011*dot(q,q));
    color = mix(vec3(.22,.47,.36),vec3(3.2,1.82,.59), smoothstep(.18,.79,g)) + vec3(3.6,1.7,.6)*white;
    if (dusk > 0.) color = evening(cameraPosition-origin,-V,color);
  }
  color *= ao;
  if (k!=8) color = air(color,V,dist);
  // Плавное плечо на светлой стороне и насыщенные полутона.
  color = max(vec3(0.),color - .011);
  color = mix(color, color*vec3(.74,1.,1.12)+vec3(.003,.005,.012),1.-smoothstep(.0,.21,color.r));
  color = color*(1.16+.26*color)/(1.+.62*color+.095*color*color);
  gl_FragColor = vec4(color,1.);
  #include <colorspace_fragment>
}`;

// Мелкая пыль кружит медленно. В солнечном луче и под лампой видны отдельные волокна.
// Ближние расфокусированы. В обеих камерах видны одни и те же частицы в мире.
export function motes(root, uniforms, defines, rnd) {
  const count = 7900, xyz = [], seed = [];
  for (let i=0; i<count; i++) {
    xyz.push(44*rnd()-22, 12*rnd()**1.35, 44*rnd()-22);
    seed.push(rnd(),rnd(),rnd());
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('seed',new T.Float32BufferAttribute(seed,3));
  const mat = new T.ShaderMaterial({ uniforms, defines, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `${shadow}
    uniform vec3 rays;
    uniform float dusk, dim;
    attribute vec3 seed;
    varying vec3 hue;
    varying float focus;
    void main() {
      float t = time*(.22+.33*seed.y) + seed.x*63.;
      vec3 p = position + vec3(.63*sin(t*.71),.35*sin(t*.69+seed.z*31.),.43*cos(t));
      vec3 v = (modelViewMatrix * vec4(p,1.)).xyz;
      float d = -v.z;
      float bright = lightAt(projectSun(p));
      float size = .41+seed.z*seed.z*1.28;
      float phase = .5+.5*sin(t*3.4);
      focus = smoothstep(1.,6.,d)*(1.-smoothstep(16.,32.,d));
      hue = (.22+.78*phase*phase)*size*smoothstep(.65,3.,d)*(1.-smoothstep(20.,41.,d))*
       (dusk > 0. ? vec3(.13,.185,.24)*dim + rays*vec3(1.,1.3,1.37)*1.17*bright + vec3(1.,.73,.26)*.69*bulb(p) : vec3(.13,.185,.24) + vec3(1.,.73,.26)*(1.17*bright+.69*bulb(p)));
      gl_PointSize = clamp((2.3 + 25./max(d,1.) + (1.-focus)*11.)*size, 1., 28.);
      gl_Position = projectionMatrix * vec4(v,1.);
    }`, fragmentShader: `
    varying vec3 hue;
    varying float focus;
    void main(){
      vec2 q = gl_PointCoord*2.-1.;
      float r = dot(q,q);
      float a = mix(.085*(1.-smoothstep(.52,1.,r)),exp(-r*9.)+.095*exp(-r*2.),focus);
      gl_FragColor = vec4(hue,a);
    }` });
  const points = new T.Points(geo,mat);
  points.renderOrder = 4;
  root.add(points);
}

export function shaders(place, sun, lamp, grain, contact, hours) {
  const glasses = place.models.filter(m => m.type === 'glass').map(m => new T.Vector2(m.x,-m.z));
  const uniforms = {
    ...hours, // время суток: chas-vremya.js
    glassA: { value: glasses[0] }, glassB: { value: glasses[1] },
    grain: { value: grain }, contact: { value: contact }, sun: { value: sunWay },
    origin: { value: new T.Vector3(place.X, 0, -place.Z) }, lamp: { value: lamp },
    depthSun: { value: sun.shadow.map?.depthTexture }, toSun: { value: sun.shadow.matrix }, time: { value: 0 }
  };
  const defines = uniforms.depthSun.value ? { SUN_MAP: 1 } : {};
  function material(texture) {
    return new T.ShaderMaterial({
      uniforms: texture ? { ...uniforms, picture: { value: texture } } : uniforms,
      defines: texture ? { ...defines, PRINT: 1 } : defines,
      vertexShader: vertex, fragmentShader: fragment, side: T.DoubleSide,
      shadowSide: T.FrontSide
    });
  }
  return { material, uniforms, defines };
}
