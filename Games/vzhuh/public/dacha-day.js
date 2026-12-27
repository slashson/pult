// День на «Даче»: пока едут три круга, проходит целый день. Первый круг полдень, второй золотой вечер, третий начинается закатом прямо по курсу старта и кончается ночью с фонарями и салютом.
// Время суток считает первый из людей (а без людей лидер): p = 0 старт … 1 финиш. Правил это не меняет, только вид.
// Как устроено: один ключ на время суток в KEYS, между ключами плавно. Свет, небо, туман, блеск и цвет кадра берут числа отсюда, мир темнеет через look.air (кусок AIR ниже), а гонщики нет: их видно всегда.
import { T, PI, TAU, C, clamp, mix, smooth, Shape, Land, ball } from './world-kit.js';
import * as POLISH from './polish.js';
import { NOISE } from './light.js';

const V3 = (...a) => new T.Vector3(...a), srgb = c => { const o = C(c).getRGB({}, T.SRGBColorSpace); return V3(o.r, o.g, o.b); };
// top, mid, low: небо; sun: [цвет, сила] солнца, а после p > .72 луны; hemi: [сверху, снизу, сила]; fog; haze: [цвет, сила]; rim: [цвет, сила]; dusk: во сколько раз темнее мир; tone, sat, glow: цвет кадра и свечение; lit, dim: облака на свету и в тени
const KEYS = [
  { p: 0, top: '#2b86e0', mid: '#79c6f4', low: '#d9f1ee', sun: ['#ffe9bd', 3], hemi: ['#dcecff', '#9dbb62', 1.6], fog: '#d9f1ee', haze: ['#fff0b8', .7], rim: ['#fff3c8', .3], dusk: [1, 1, 1], tone: [1.02, 1, .97], sat: 1.08, glow: [.96, .22], lit: '#ffffff', dim: '#b9d6ee' },
  { p: .3, top: '#2f7fda', mid: '#86c6ee', low: '#f6ecc8', sun: ['#ffdf9e', 3.1], hemi: ['#d6e6ff', '#a9b25a', 1.5], fog: '#efead0', haze: ['#ffe09a', .8], rim: ['#ffe9a8', .34], dusk: [1, .99, .96], tone: [1.03, 1, .95], sat: 1.09, glow: [.93, .28], lit: '#fffbe8', dim: '#b4cbe6' },
  { p: .5, top: '#3b6fcb', mid: '#e8b7a0', low: '#ffd488', sun: ['#ffb95e', 3.3], hemi: ['#cfcff4', '#a88a4c', 1.35], fog: '#fcd79c', haze: ['#ffb44a', .95], rim: ['#ffc56a', .5], dusk: [1, .95, .9], tone: [1.05, 1, .92], sat: 1.12, glow: [.84, .44], lit: '#fff0c4', dim: '#c08aa0' },
  { p: .64, top: '#3a489f', mid: '#ee8670', low: '#ffae52', sun: ['#ff9440', 3.1], hemi: ['#bdb4dc', '#8c6a48', 1.3], fog: '#f5a262', haze: ['#ff8a36', 1], rim: ['#ff9a4a', .6], dusk: [.95, .84, .86], tone: [1.05, .99, .95], sat: 1.14, glow: [.8, .5], lit: '#ffc890', dim: '#a4527c' },
  { p: .725, top: '#232c74', mid: '#8a549c', low: '#ff8a5c', sun: ['#ff6a3a', .5], hemi: ['#a0a4e6', '#5a5060', 1.3], fog: '#9a6484', haze: ['#ff8258', .7], rim: ['#ff9a7a', .35], dusk: [.66, .65, .8], tone: [1, .99, 1.02], sat: 1.06, glow: [.76, .54], lit: '#ff9a8a', dim: '#5a3a86' },
  { p: .8, top: '#0c1344', mid: '#2a327e', low: '#7a4c94', sun: ['#b9ccff', .8], hemi: ['#96a8ff', '#3e4260', 1.2], fog: '#3c3a7a', haze: ['#8a86d8', .4], rim: ['#8fa8ff', .3], dusk: [.44, .48, .74], tone: [.98, .99, 1.05], sat: 1.12, glow: [.74, .56], lit: '#7a78c0', dim: '#262a64' },
  { p: .88, top: '#070b2e', mid: '#18225e', low: '#3d468c', sun: ['#c6d6ff', 1.15], hemi: ['#96a8ff', '#363c5a', 1.15], fog: '#252e66', haze: ['#8fa4e8', .35], rim: ['#9ab4ff', .32], dusk: [.38, .45, .72], tone: [.97, .99, 1.06], sat: 1.12, glow: [.74, .56], lit: '#5f6cb0', dim: '#1a2150' },
].map(k => ({ ...k, top: srgb(k.top), mid: srgb(k.mid), low: srgb(k.low), sun: [srgb(k.sun[0]), k.sun[1]], hemi: [srgb(k.hemi[0]), srgb(k.hemi[1]), k.hemi[2]], fog: srgb(k.fog), haze: [srgb(k.haze[0]), k.haze[1]], rim: [srgb(k.rim[0]), k.rim[1]], dusk: V3(...k.dusk), tone: V3(...k.tone), glow: V3(...k.glow, 0), lit: srgb(k.lit), dim: srgb(k.dim) }));
const SET = .725; // солнце зашло, дальше светит луна
const MOON = V3(-.84, .36, .42).normalize(), MOONLIGHT = V3(-.55, .72, .42).normalize();
// Где солнце: угол от севера (прямо по курсу старта) к западу и высота, градусы
const PATH = [[0, 118, 50], [.25, 92, 37], [.42, 62, 24], [.55, 36, 19], [.64, 15, 13], [.667, 9.6, 10.2], [.695, 6.5, 6], [.727, 4, -2], [1, 0, -20]];
const path = p => { let i = 0; while (i < PATH.length - 2 && PATH[i + 1][0] < p) i++; const a = PATH[i], b = PATH[i + 1], t = clamp((p - a[0]) / (b[0] - a[0])); return [mix(a[1], b[1], t) * PI / 180, mix(a[2], b[2], t) * PI / 180]; };
const aim = (az, el, out) => out.set(-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));

// Кусок для look.air: темнота, лужицы света от фонарей (lamps_, снимок сверху), нора. Без объявлений DAY_ молчит
export const AIR = `
  #ifdef DAY_
    c*=mix(1.,mix(.8,1.03,smoothstep(.34,.6,n2(at.xz*.012+vec2(time*.03,time*.011)))),day_.z);
    {vec3 own_=max(diffuseColor.rgb,vec3(.03)),lamp_=texture2D(lamps_,(at.xz-area_.xy)*area_.zw).rgb;lamp_*=lamp_;lamp_/=1.+.85*lamp_;float low_=smoothstep(26.,13.,at.y),in_=0.;
      vec2 e_=at.xz-cave_.xy;float r_=abs(length(e_)-cave_.z);
      if(r_<cave_.w+1.2&&e_.x>0.){float a_=atan(e_.y,e_.x),k_=smoothstep(cave_.w+1.2,cave_.w-.4,r_)*smoothstep(mouth_.x-.01,mouth_.x+.09,a_)*smoothstep(mouth_.y+.01,mouth_.y-.09,a_);in_=k_*smoothstep(9.6,8.4,at.y);low_*=1.-step(.01,k_);}
      vec3 night_=c*dusk_+own_*lamp_*day_.y*low_*(.55+.45*max(N.y,0.))*1.9;
      {vec3 q_=at-paw_.xyz;q_.y*=.55;night_+=own_*vec3(.72,.56,.35)*exp(-dot(q_,q_)*.0075)*day_.y*paw_.w;}
      c=mix(night_,own_*(vec3(.105,.082,.07)+lamp_*1.5)+c*dusk_*.06,in_);}
  #endif`;
const HEAD = 'uniform sampler2D lamps_;uniform vec4 area_,cave_,day_,paw_;uniform vec2 mouth_;uniform vec3 dusk_;uniform vec4 cars_[8];\n';

export function sunset(w, cave) {
  const { calm, air, group } = w, { look, u } = air, ground = w.ground, wide = ground.x1 - ground.x0, long = ground.z1 - ground.z0;
  look.grade = { sat: 1.08, tone: [1.02, 1, .97], deep: .14, edge: .18 }; look.glow = { cut: .9, power: .3 }; // тема у всех построек общая, а день у каждой свой
  const now = { p: 0, night: 0 }, U = { // day_: p, ночь 0…1, сила солнца 0…1, звёзды
    lamps_: { value: null }, area_: { value: new T.Vector4(ground.x0, ground.z0, 1 / wide, 1 / long) }, cave_: { value: new T.Vector4(...cave.at) }, mouth_: { value: new T.Vector2(...cave.mouth.map(f => { const p = w.track.at(f * w.track.length); return Math.atan2(p.z - cave.at[1], p.x - cave.at[0]); })) },
    day_: { value: new T.Vector4(0, 0, 1, 0) }, dusk_: { value: V3(1, 1, 1) }, paw_: { value: new T.Vector4(0, -999, 0, 0) }, cars_: { value: Array.from({ length: 8 }, () => new T.Vector4(0, -999, 0, 0)) },
    skyTop: { value: new T.Color() }, skyMid: { value: new T.Color() }, skyLow: { value: new T.Color() }, sunC: { value: new T.Color() }, sunD: { value: V3(0, 1, 0) }, moonD: { value: MOON.clone() }, lit_: { value: new T.Color() }, dim_: { value: new T.Color() }, time_: u.time_,
  };
  const wrap = m => { if (m.userData.day || !m.isMeshLambertMaterial || !m.onBeforeCompile.toString().includes('uniforms')) return; m.userData.day = true; const was = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => `${key.call(m)}|day`;
    m.onBeforeCompile = (s, r) => { was(s, r); if (!s.fragmentShader.includes('DAY_')) return; Object.assign(s.uniforms, U); s.fragmentShader = `#define DAY_\n${HEAD}${s.fragmentShader}`; }; };

  /* ---------- фонари ---------- */
  // Лужицы света рисуются на снимке участка сверху, ночью он проступает на земле и вещах. Огоньки вокруг ламп: одна сетка на всех, зажигаются по очереди вдоль дороги
  const pools = [], sparks = []; let sheet = null;
  const lamp = (x, y, z, { r = 13, tint = '#ffb45a', size = 5, when = 0, power = 1, pool = true } = {}) => { if (pool) pools.push([x, z, r, tint, power]); if (size) sparks.push([x, y, z, size, tint, when, power]); };
  // Глянцевое, а ночью светится само: лампочки, банки, окна, рыбка. Днём обычный свет и блик солнца
  const candy = (gloss = 1) => new T.ShaderMaterial({ fog: true, vertexColors: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), ...U, gloss: { value: gloss } }, vertexShader: `varying vec3 c,n,v;
    #include <fog_pars_vertex>
    void main(){c=color;n=normalize(mat3(modelMatrix)*normal);vec4 g=modelMatrix*vec4(position,1.);v=cameraPosition-g.xyz;vec4 mvPosition=viewMatrix*g;gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`, fragmentShader: `varying vec3 c,n,v;uniform vec3 sunD,sunC,moonD,dusk_,skyMid;uniform vec4 day_;uniform float gloss;
    #include <fog_pars_fragment>
    void main(){vec3 N=normalize(n),V=normalize(v),R=reflect(-V,N);float up=smoothstep(-.06,.08,sunD.y),s=max(dot(N,sunD),0.)*up,r=pow(1.-max(dot(N,V),0.),3.);vec3 sky=skyMid*skyMid,sun=sunC*sunC;
      vec3 k=c*((.5+.35*N.y)*mix(vec3(1.),sky,.4)+sun*s*.8)*dusk_+sun*pow(max(dot(R,sunD),0.),36.)*up*gloss*.8+sky*r*.3*gloss;vec3 q=c*(.8+.5*r)+c*c*.5+pow(max(dot(R,moonD),0.),30.)*.4*gloss;
      gl_FragColor=vec4(mix(k,q,day_.y*.92),1.);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }` }), own = candy();
  const lit = new Land(own, 'lit', 400);

  function finish() {
    const S = 640, c = document.createElement('canvas'); c.width = S; c.height = Math.round(S * long / wide); const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter';
    for (const [x, z, r, tint, power] of pools) { const X = (x - ground.x0) / wide * c.width, Y = (z - ground.z0) / long * c.height, R = r / wide * c.width, k = srgb(tint), css = a => `rgba(${k.x * 255 | 0},${k.y * 255 | 0},${k.z * 255 | 0},${a * power})`, q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, css(.95)); q.addColorStop(.35, css(.55)); q.addColorStop(.7, css(.17)); q.addColorStop(1, css(0)); g.fillStyle = q; g.fillRect(X - R, Y - R, R * 2, R * 2); }
    sheet = new T.CanvasTexture(c); sheet.flipY = false; sheet.colorSpace = T.NoColorSpace; sheet.anisotropy = 4; U.lamps_.value = sheet; lit.build(group);
    if (sparks.length) { const q = new T.InstancedBufferGeometry(), at = new Float32Array(sparks.length * 4), k = new Float32Array(sparks.length * 4); q.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]);
      sparks.forEach(([x, y, z, size, tint, when, power], i) => { const o = srgb(tint); at.set([x, y, z, size], i * 4); k.set([o.x * power, o.y * power, o.z * power, when], i * 4); }); q.setAttribute('at', new T.InstancedBufferAttribute(at, 4)); q.setAttribute('tint', new T.InstancedBufferAttribute(k, 4)); q.instanceCount = sparks.length;
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { day_: U.day_, time_: u.time_ },
        vertexShader: `attribute vec4 at,tint;uniform vec4 day_;uniform float time_;varying vec3 c;varying vec2 v;void main(){v=position.xy;float k=length(modelMatrix[0].xyz),on=smoothstep(tint.w*.07,tint.w*.07+.02,day_.x-.69)*day_.y;vec4 p=viewMatrix*modelMatrix*vec4(at.xyz,1.);float far=-p.z/k;c=tint.rgb*on*exp(-far*.0035)*smoothstep(1.5,9.,far)*(.93+.07*sin(time_*2.+at.x+at.z));if(on<.01){gl_Position=vec4(2.,2.,2.,1.);return;}p.xy+=position.xy*at.w*k;p.z+=.4;gl_Position=projectionMatrix*p;}`,
        fragmentShader: 'varying vec3 c;varying vec2 v;void main(){float k=max(0.,1.-length(v));gl_FragColor=vec4(c*k*k*(.3+k*1.1),1.);}' });
      const mesh = new T.Mesh(q, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'sparks'; w.own(mesh); }
  }

  /* ---------- небо ---------- */
  const heaven = () => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',
    fragmentShader: `varying vec3 dir;uniform vec3 skyTop,skyMid,skyLow,sunC,sunD,moonD,lit_,dim_;uniform vec4 day_;uniform float time_;${NOISE}
      void main(){vec3 d=normalize(dir);float y=max(d.y,0.),k=max(dot(d,sunD),0.),m=max(dot(d,moonD),0.),night=day_.y,sun=smoothstep(-.09,-.01,sunD.y);
        vec3 c=mix(skyLow,skyMid,smoothstep(0.,.24,y));c=mix(c,skyTop,smoothstep(.12,.68,y));
        // Чем ниже солнце, тем шире и ярче зарево вокруг него
        float down=smoothstep(.5,.05,sunD.y),side=max(dot(normalize(d.xz+1e-4),normalize(sunD.xz+1e-4)),0.);c+=(sunC*1.05-c)*pow(side,5.)*exp(-y*mix(9.,5.5,down))*.5*down*sun;
        c+=sunC*(.26*pow(k,34.)+.16*pow(k,6.))*sun;
        // Звёзды и млечный путь
        if(day_.w>.01){vec2 q=d.xz/(y+.34)*52.,id=floor(q),f=fract(q)-.5;float r=h2(id),tw=.72+.28*sin(time_*(.8+r*1.7)+r*40.);
          float band=exp(-pow(dot(d,normalize(vec3(.62,.38,-.68))),2.)*16.),dust=n2(d.xz*5.+d.y*3.)*.6+n2(d.xz*13.+4.)*.4;vec3 s=mix(vec3(.75,.85,1.),vec3(1.,.88,.7),h2(id+5.))*step(.87-band*.09,r)*smoothstep(.17,.02,length(f-(vec2(h2(id+3.),h2(id+7.))-.5)*.6))*(.35+.75*h2(id+11.))*tw*1.35;
          c+=(s+vec3(.20,.22,.38)*band*smoothstep(.3,.85,dust)*.75)*day_.w*smoothstep(.02,.2,y);}
        // Луна с морями
        if(night>.01){float big=.057,e=acos(min(m,1.))/big;vec3 mx=normalize(cross(vec3(0.,1.,0.),moonD)),my=cross(moonD,mx);vec2 o=vec2(dot(d,mx),dot(d,my))/big;float seas=smoothstep(.42,.7,n2(o*1.9+3.)*.65+n2(o*4.3+9.)*.35),disc=smoothstep(1.,.95,e);
          c+=vec3(.55,.66,1.)*(.42*pow(m,46.)+.12*pow(m,7.))*night;c=mix(c,mix(vec3(1.,.985,.93),vec3(.74,.78,.86),seas*.75)*(1.-.16*e*e),disc*night);}
        // Облака: пёрышки по всему небу, у солнца горят с краёв
        if(d.y>.012){vec2 v=d.xz/(d.y+.16)*vec2(.55,.9)+vec2(time_*.004,0.),z=v*1.7+n2(v*1.1+7.)*1.3;float a=0.,q=.5;for(int i=0;i<4;i++){a+=q*n2(z);z=z*2.03+vec2(3.1,1.7);q*=.5;}
          float cov=smoothstep(.45,.76,a)*smoothstep(.012,.15,d.y)*smoothstep(1.,.45,d.y),thick=smoothstep(.5,.85,a);vec3 t=mix(lit_,dim_,thick*.75);t+=sunC*(.7*pow(k,7.)+.25*pow(side,4.)*down*(1.-thick))*sun;t+=vec3(.5,.6,.9)*pow(m,14.)*.6*night;c=mix(c,t,cov*mix(.74,.5,night));}
        c=mix(c,mix(skyLow,vec3(1.),.25*(1.-night))+sunC*.35*pow(k,3.)*sun,.4*exp(-abs(d.y)*13.));
        // Солнце: в полдень маленькое и слепит, к закату огромное, рыжее, с полосами дымки
        {float big=mix(.036,.1,down),e=acos(min(k,1.))/big,up=(d.y-sunD.y)/big;vec3 s=mix(vec3(1.,.98,.88),mix(vec3(1.,.42,.16),vec3(1.,.96,.66),smoothstep(-.9,.55,up)),down);float bars=down*smoothstep(.1,-.95,up)*smoothstep(.35,.5,abs(fract(up*4.2+time_*.02)-.5)*(1.6-.6*smoothstep(-.2,-1.,up)));
          c=mix(c,s,smoothstep(1.,.965,e)*(1.-bars*.55)*sun);c+=sunC*.2*exp(-max(e-1.,0.)*2.2)*sun*down;}
        gl_FragColor=vec4(c,1.);}` });

  /* ---------- светлячки, салют ---------- */
  const flies = { value: 0 };

  /* ---------- часы ---------- */
  const K = { sun: V3(0, 1, 0), way: V3(0, 1, 0), last: V3(), wait: 0, dirty: true, first: null, was: 0, hemi: null, lamp: null, sky: null, box: null, puff: null, soft: [], signs: [] }, at = {}, sc = air.scale, tmp = new T.Matrix4(), v = V3(), key = {};
  const lerp = (a, b, t, out) => out.set(mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t)), O = Object.fromEntries(['top', 'mid', 'low', 'sun', 'up', 'down', 'fog', 'haze', 'rim', 'dusk', 'tone', 'glow', 'lit', 'dim'].map(k => [k, V3()])), paint = (c, q) => c.setRGB(q.x, q.y, q.z, T.SRGBColorSpace);
  // Тень считается заново, когда солнце заметно сдвинулось: углы коробки мира в осях солнца, как в sunlight() из light.js
  const frame = lamp => { const { box } = K, mid = box.getCenter(v).clone(), cam = lamp.shadow.camera; lamp.position.copy(mid).addScaledVector(K.way, 420); lamp.target.position.copy(mid); lamp.updateMatrixWorld(); lamp.target.updateMatrixWorld(); tmp.lookAt(lamp.position, mid, V3(0, 1, 0)).setPosition(lamp.position).invert(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(tmp); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
    Object.assign(cam, { left: x0 * sc, right: x1 * sc, bottom: y0 * sc, top: y1 * sc, near: Math.max(1, -z1 - 60) * sc, far: (-z0 + 60) * sc }); cam.updateProjectionMatrix(); K.dirty = true; };
  function begin() { // всё построено: находим своё и подменяем
    group.traverse(o => { if (o.isHemisphereLight) K.hemi = o; else if (o.isDirectionalLight) K.lamp = o; else if (o.name === 'sky') K.sky = o; for (const m of [].concat(o.material ?? [])) { wrap(m); if (m.isMeshBasicMaterial && ['cloth', 'butterflies', 'glass', 'cloud'].includes(o.name)) K.soft.push(m); if (o.name === 'board') K.signs.push(m); } });
    const box = K.box = new T.Box3(), { track } = w; for (const b of track.lanes) for (let i = 0; i < b.x.length; i += 4) box.expandByPoint(V3(b.x[i], b.y[i], b.z[i])); box.expandByVector(V3(48, 14, 48));
    if (K.sky) { K.sky.material.dispose(); K.sky.material = heaven(); K.sky.onBeforeRender = (gl, scene) => { if (scene.fog) scene.fog.color.copy(key.fog); if (scene.background?.isColor) scene.background.copy(key.low); if (K.dirty) { K.dirty = false; gl.shadowMap.needsUpdate = true; } }; }
    key.fog = new T.Color(); key.low = new T.Color();
  }
  function set(p) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1].p < p) i++; const a = KEYS[i], b = KEYS[i + 1], t = smooth(p, a.p, b.p); // между ключами плавно
    for (const k of ['top', 'mid', 'low', 'fog', 'dusk', 'tone', 'glow', 'lit', 'dim']) lerp(a[k], b[k], t, O[k]); lerp(a.sun[0], b.sun[0], t, O.sun); lerp(a.hemi[0], b.hemi[0], t, O.up); lerp(a.hemi[1], b.hemi[1], t, O.down); lerp(a.haze[0], b.haze[0], t, O.haze); lerp(a.rim[0], b.rim[0], t, O.rim);
    const night = now.night = smooth(p, .7, .8), [az, el] = path(p), moon = p > SET, dark = 1 - Math.max(smooth(p, SET - .012, SET - .035), smooth(p, SET + .012, SET + .06)), power = mix(a.sun[1], b.sun[1], t) * (1 - dark); aim(az, el, U.sunD.value);
    if (moon) K.way.copy(MOONLIGHT); else aim(az, Math.max(el, 12.5 * PI / 180), K.way); // светит не ниже двенадцати градусов: иначе весь участок в тени забора
    for (const [u2, q] of [['skyTop', 'top'], ['skyMid', 'mid'], ['skyLow', 'low'], ['sunC', 'sun'], ['lit_', 'lit'], ['dim_', 'dim']]) U[u2].value.setRGB(O[q].x, O[q].y, O[q].z); // небо пишет сразу в sRGB
    U.day_.value.set(p, night, (1 - smooth(p, .55, .7)), smooth(p, .7, .82)); U.dusk_.value.copy(O.dusk); u.sun_.value.copy(moon ? MOON : U.sunD.value); u.shade_.value = mix(.1, .22, smooth(p, .45, .66)); paint(u.rim_.value, O.rim).multiplyScalar(mix(a.rim[1], b.rim[1], t)); u.haze_.value.set(O.haze.x, O.haze.y, O.haze.z, mix(a.haze[1], b.haze[1], t));
    look.grade.sat = mix(a.sat, b.sat, t); look.grade.tone = [O.tone.x, O.tone.y, O.tone.z]; look.glow.cut = O.glow.x; look.glow.power = O.glow.y; look.grade.edge = mix(.18, .3, night);
    if (key.fog) { paint(key.fog, O.fog); paint(key.low, O.low); }
    if (K.hemi) { paint(K.hemi.color, O.up); paint(K.hemi.groundColor, O.down); K.hemi.intensity = mix(a.hemi[2], b.hemi[2], t); } if (K.lamp) { paint(K.lamp.color, O.sun); K.lamp.intensity = Math.max(.001, power); }
    const E = POLISH.ENV; if (E?.eTop) { paint(E.eTop.value, O.top); paint(E.eMid.value, O.mid); paint(E.eLow.value, O.low); paint(E.eGnd.value, O.down).multiplyScalar(.42); paint(E.eSun.value, O.sun).multiplyScalar(power / 3); E.eDir.value.copy(K.way); const c = E.eTop.value, l = Math.max(.02, (c.r + c.g + c.b) / 3), k = .13 * (1 - night * .6); E.eCool.value.setRGB(mix(1, c.r / l, k), mix(1, c.g / l, k), mix(1, c.b / l, k)); }
    POLISH.SUNK?.way.value.copy(K.way); for (const m of K.soft) m.color.setRGB(O.dusk.x, O.dusk.y, O.dusk.z); for (const m of K.signs) m.color.setScalar(mix(.9, .55, night)); flies.value = night;
  }
  // Сколько проехал первый из людей: 0 старт … 1 финиш. Нет заезда: время идёт само
  const passed = (time, race) => { if (!race?.karts?.length || !race.finish) { K.first ??= time; return clamp((time - K.first - 4) / 105); } let s = 0, any = race.karts.some(k => k.human && !k.gone); for (const k of race.karts) if ((!any || k.human && !k.gone)) s = Math.max(s, k.s); return clamp(s / race.finish); };
  const heads = race => { const K2 = sc; U.cars_.value.forEach((c, i) => { const k = race?.karts?.[i]; if (!k) return c.set(0, -999, 0, 0); w.track.at(k.s / K2, at, k.lane || 0); const d = k.d / K2; c.set(at.x + Math.cos(at.a) * d, at.y + (k.up || 0) / K2, at.z + Math.sin(at.a) * d, at.a + (k.h || 0)); }); };
  w.tick((time, live) => {
    if (!K.box) begin(); const dt = clamp(time - K.was, 0, .2), want = passed(time, live?.race); K.was = time; now.p = Math.abs(want - now.p) > .03 ? want : now.p + (want - now.p) * (1 - Math.exp(-dt * 1.4)); set(now.p); heads(live?.race);
    const turn = K.last.angleTo(K.way); K.wait--; if (K.lamp && (turn > .35 || K.wait <= 0 && turn > .004)) { K.wait = 20; K.last.copy(K.way); frame(K.lamp); } // не чаще чем раз в двадцать кадров: на медленной машине тени не съедят время
  });
  return { U, now, lamp, lit, own, candy, finish };
}

// Фары на полотне: кусок для road.skin и cut.skin. Два пятна света перед каждой машиной, только ночью
export const BEAMS = `
  #ifdef DAY_
    if(day_.y>.02){float h_=0.;for(int i=0;i<8;i++){vec4 k=cars_[i];vec2 q=at.xz-k.xz;if(dot(q,q)>900.||abs(at.y-k.y)>6.)continue;float s=sin(k.w),o=cos(k.w),f=dot(q,vec2(s,-o)),r=dot(q,vec2(o,s));if(f<.2)continue;float e=(abs(r)-.62-f*.1)/(.5+f*.12);h_+=exp(-e*e*1.7)*smoothstep(.3,2.6,f)*exp(-f*.085);}
      c+=max(diffuseColor.rgb,vec3(.04))*vec3(1.,.93,.74)*min(h_,1.1)*day_.y*.88/max(dusk_,vec3(.2));}
  #endif`;
