// Свет и воздух трасс: настоящие тени от солнца (считаются один раз на заезд), кромка света на вещах, дымка к солнцу, ветер в листьях, рисунок на дороге,
// мелочь в воздухе вокруг камеры и последний проход по кадру (свечение, цвет, тёмные углы). Ручки у темы: look, drift, road.skin.
//   look: { shade: .4       сколько солнца остаётся в тени, 0…1
//           rim: ['#fff', .3]  кромка: цвет и сила
//           haze: ['#ffe9b0', .6]  дымка в сторону солнца: цвет и сила
//           wind: 1         насколько качается то, у чего Shape.sway > 0
//           air: `c*=…;`    GLSL на всём мире. Есть vec3 c (цвет), at (место), N (нормаль), V (к камере), float time; n2(vec2) шум 0…1
//           glow: { cut: .8, power: .5 }  что ярче cut, светится; grade: { sat: 1.06, tone: [r, g, b], deep: .1, edge: .2 }  насыщенность, оттенок, контраст, углы }
//   drift: { n: 260, box: 46, size: [.05, .12], colors: [...], speed: [x, y, z], sway: 1, shape: 'dot' | 'flake' | 'petal' | 'rain', add: true (светится), power: .8 }
//   road.skin: GLSL на полотне: всё то же и vec2 way (метры от середины и вдоль круга), float side (метры до кромки асфальта, минус: обочина). vec3 lit: свет без краски, своя краска: c=lit*цвет
import * as T from './lib/three.js';
import { C } from './world-kit.js';
import { random as rnd } from './track.js';
import { ENV, FINE, SKY, LIT_, thing, tarmac } from './polish.js';
import { GRAB, SMEAR } from './trail.js';

export const NOISE = `float h2(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
  float n2(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}`;
const VIEWPORT = new T.Vector4(), srgb = c => { const o = C(c).getRGB({}, T.SRGBColorSpace); return new T.Vector3(o.r, o.g, o.b); };
const LIT = T.ShaderChunk.lights_fragment_begin.replace(/\? getShadow\( directionalShadowMap(.*?)vDirectionalShadowCoord\[ i \] \) : 1\.0/, '? mix(shade_,1.,getShadow( directionalShadowMap$1vDirectionalShadowCoord[ i ] )) : 1.0');

// Живое, есть в любом куске GLSL темы: lap_ 0…2 круг первого из людей, last_ 0…1 последний круг, beat_ 0…1 толчок в такт, karts_[8] место карта в метрах макета и скорость 0…1
export const LIVE = code => `uniform float lap_,last_,beat_;${code.includes('karts_') ? 'uniform vec4 karts_[8];' : ''}`;
// Общие числа мира: одни на все материалы трассы
export function air(theme, calm, scale = 1, id = '') {
  const look = theme.look ?? {}, rim = look.rim ?? ['#ffffff', .22], haze = look.haze ?? [theme.fog[0], 0], sun = new T.Vector3(...theme.light.sun[2]).normalize();
  return { look, calm, scale, fine: FINE[id]?.own ? null : FINE[id] ?? {}, u: { ...ENV, lap_: { value: 0 }, last_: { value: 0 }, beat_: { value: 0 }, karts_: { value: Array.from({ length: 8 }, () => new T.Vector4(0, -999, 0, 0)) }, time_: { value: 0 }, shade_: { value: look.shade ?? .4 }, rim_: { value: C(rim[0]).clone().multiplyScalar(rim[1]) }, haze_: { value: new T.Vector4(...srgb(haze[0]).toArray(), haze[1]) }, sun_: { value: new T.Vector3(...(theme.sky.sun ?? theme.light.sun[2])).normalize() }, wind_: { value: (look.wind ?? 1) * (calm ? .3 : 1) } }, sun };
}
// Материал мира. kind: 'road' для полотна
export function dress(material, a, { skin = '', edge = 14, half = 9, tile = 1, key = '', road = false } = {}) {
  const near = t => t.replaceAll('cameraPosition', `(cameraPosition/${a.scale.toFixed(3)})`), extra = near(a.look.air ?? ''); skin = near(skin); // at в метрах макета, и камера для темы тоже
  const { fine } = a, lay = near(fine ? LIT_ + (road ? tarmac(fine.road) : thing(fine.things ?? .7)) : '');
  material.customProgramCacheKey = () => `${key}|${lay.length}|${lay.slice(-90)}|${skin.length}|${extra}|${edge}${half}${tile}`;
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, a.u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sway;uniform float time_,wind_;varying vec3 vAt;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        if(sway>0.){float q=position.x*.23+position.z*.19;transformed.xz+=vec2(sin(time_*1.7+q)+.5*sin(time_*3.1+q*2.7),cos(time_*1.3+q*1.3))*sway*wind_;}
        #ifdef USE_INSTANCING
          vAt=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
        #else
          vAt=(modelMatrix*vec4(transformed,1.)).xyz;
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float time_,shade_;uniform vec3 rim_,sun_;uniform vec4 haze_;varying vec3 vAt;\n${LIVE(skin + extra)}${NOISE}${fine ? SKY : ''}`)
      .replace('#include <lights_fragment_begin>', LIT)
      .replace('#include <opaque_fragment>', `{vec3 c=outgoingLight,at=vAt/${a.scale.toFixed(3)},V=normalize(cameraPosition-vAt),N=inverseTransformDirection(normal,viewMatrix);float time=time_;vec3 was_=c;
        ${skin ? `vec2 way=vec2((vMapUv.x*2.-1.)*${edge.toFixed(3)},vMapUv.y*${tile.toFixed(5)});float side=${half.toFixed(2)}-abs(way.x);vec3 lit=c/max(diffuseColor.rgb,vec3(.02));\n${skin}` : `float f_=1.-clamp(dot(N,V),0.,1.);c+=rim_*(.35+diffuseColor.rgb)*f_*f_*f_*(.4+.6*max(N.y,0.));`}
        ${lay}
        ${extra}
        outgoingLight=c;}
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `#ifdef USE_FOG
        {float k=smoothstep(fogNear,fogFar,vFogDepth),q=max(0.,dot(normalize(vAt-cameraPosition),sun_));gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,haze_.rgb,haze_.w*(.25*q+.75*pow(q,5.))),k);}
        #endif`);
  };
  return material;
}
// Солнце с тенями на весь мир. box: углы мира
export function sunlight(theme, box, scale = 1) {
  const { sun } = theme.light, lamp = new T.DirectionalLight(sun[0], sun[1]), dir = new T.Vector3(...sun[2]).normalize(), mid = box.getCenter(new T.Vector3()), far = 420; lamp.position.copy(mid).addScaledVector(dir, far); lamp.target.position.copy(mid);
  lamp.castShadow = true; const c = lamp.shadow.camera, view = new T.Matrix4().lookAt(lamp.position, mid, new T.Vector3(0, 1, 0)).setPosition(lamp.position).invert(), p = new T.Vector3(); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let i = 0; i < 8; i++) { p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(view); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  Object.assign(c, { left: x0 * scale, right: x1 * scale, bottom: y0 * scale, top: y1 * scale, near: Math.max(1, -z1 - 60) * scale, far: (-z0 + 60) * scale }); c.updateProjectionMatrix(); lamp.shadow.mapSize.set(4096, 4096); lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .12 * scale; lamp.shadow.radius = 1.6; return lamp;
}

/* ---------- мелочь в воздухе: одно облако точек, оно всегда вокруг камеры ---------- */
export function drift(o, a) {
  const { n = 240, box = 46, size = [.05, .12], colors = ['#ffffff'], speed = [.3, .1, .2], sway = 1, shape = 'dot', add = false, power = .8 } = o, r = rnd(77), at = [], tint = [], own = [];
  for (let i = 0; i < n; i++) { at.push(r() * box, r() * box, r() * box); const c = srgb(colors[i % colors.length]); tint.push(c.x, c.y, c.z); own.push(size[0] + (size[1] - size[0]) * r(), r()); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('tint', new T.Float32BufferAttribute(tint, 3)); g.setAttribute('own', new T.Float32BufferAttribute(own, 2));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, defines: { [shape.toUpperCase()]: 1 }, uniforms: { time_: a.u.time_, speed: { value: new T.Vector3(...speed).multiplyScalar(a.calm ? .3 : 1) }, sway: { value: sway * (a.calm ? .3 : 1) }, box: { value: box }, power: { value: power }, tall: { value: 1080 } },
    vertexShader: `attribute vec3 tint;attribute vec2 own;uniform float time_,sway,box,tall;uniform vec3 speed;varying vec4 c;varying float spin;
      void main(){float t=time_+own.y*40.;vec3 p=position+speed*t*(.6+.8*own.y)+sway*vec3(sin(t*.9+own.y*30.),.5*sin(t*.7+own.y*50.),cos(t*.8+own.y*70.));
        vec3 q=mod(p-cameraPosition,box)-box*.5;q.y=mod(p.y-cameraPosition.y,box*.5)-box*.16;vec4 v=viewMatrix*vec4(cameraPosition+q,1.);float d=length(q);gl_Position=projectionMatrix*v;gl_PointSize=min(26.,own.x*projectionMatrix[1][1]*tall/max(.1,-v.z));
        float px=gl_PointSize;gl_PointSize=max(px,1.6);c=vec4(tint,smoothstep(5.,10.,d)*smoothstep(box*.5,box*.3,d)*min(1.,px/1.6));spin=t*(1.+own.y*2.);}`,
    fragmentShader: `varying vec4 c;varying float spin;uniform float power;void main(){vec2 v=gl_PointCoord*2.-1.;float r=length(v),k;
      #ifdef PETAL
        float s=sin(spin),q=cos(spin);v=mat2(q,-s,s,q)*v;v.y/=.35+.3*abs(sin(spin*1.7));k=smoothstep(1.,.75,length(v));
      #elif defined(RAIN)
        k=smoothstep(.12,.0,abs(v.x))*smoothstep(1.,.3,abs(v.y));
      #elif defined(FLAKE)
        k=smoothstep(1.,.35,r);
      #else
        k=pow(max(0.,1.-r),1.6);
      #endif
      if(k<.01)discard;gl_FragColor=vec4(c.rgb,k*c.a*power);}` });
  const mesh = new T.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'drift'; mesh.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(VIEWPORT).w * .5; m.uniformsNeedUpdate = true; }; return mesh;
}

// Струи: брызги, пар, искры, лава. Каждая точка летит по дуге и начинает заново, всё считает видеокарта, вызов один на весь список
// list: [{ at: [x, y, z], dir: [x, y, z] скорость, spread: разброс, n }]; fall: тяжесть (меньше нуля: тянет вверх), life: секунд, size: [в начале, в конце] метров, colors: [в начале, в конце], spin: оборотов струи в секунду, add: светится, power
export function jets(list, a, { fall = 9.8, life = 1.6, size = [.3, .1], colors = ['#ffffff', '#9fdcff'], spin = 0, add = false, power = .9, soft = false, far = 260 } = {}) {
  const r = rnd(list.length * 13 + 5), at = [], v = [], own = [], ball = () => { let x, y, z; do { x = r() * 2 - 1; y = r() * 2 - 1; z = r() * 2 - 1; } while (x * x + y * y + z * z > 1); return [x, y, z]; };
  for (const { at: p, dir, spread = 1, n = 60, wide = 0 } of list) for (let i = 0; i < n; i++) { const s = ball(), w = ball(); at.push(p[0] + w[0] * wide, p[1], p[2] + w[2] * wide); v.push(dir[0] + s[0] * spread, dir[1] + s[1] * spread * .5, dir[2] + s[2] * spread); own.push((i + r() * .8) / n, r()); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(at, 3)); g.setAttribute('v', new T.Float32BufferAttribute(v, 3)); g.setAttribute('own', new T.Float32BufferAttribute(own, 2)); const c0 = srgb(colors[0]), c1 = srgb(colors[1] ?? colors[0]);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { time_: a.u.time_, a: { value: c0 }, b: { value: c1 }, k: { value: new T.Vector4(fall, life, spin * 6.283, far) }, size: { value: new T.Vector2(...size) }, power: { value: power }, tall: { value: 1080 } },
    vertexShader: `attribute vec3 v;attribute vec2 own;uniform float time_,tall;uniform vec4 k;uniform vec2 size;uniform vec3 a,b;varying vec4 c;
      void main(){float u=time_/k.y+own.x,q=fract(u),t=q*k.y,w=(time_-t)*k.z;mat2 m=mat2(cos(w),sin(w),-sin(w),cos(w));vec3 s=v;s.xz=m*s.xz;vec3 p=position+s*t;p.y-=.5*k.x*t*t;float big=length(modelMatrix[0].xyz);vec4 e=viewMatrix*modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;e.z/=big;
        float px=mix(size.x,size.y,q)*(.6+.8*own.y)*projectionMatrix[1][1]*tall/max(.1,-e.z);gl_PointSize=clamp(px,1.5,240.);c=vec4(mix(a,b,q),smoothstep(0.,.06,q)*smoothstep(1.,.55,q)*min(1.,px/1.5)*smoothstep(k.w,k.w*.6,-e.z)*smoothstep(2.,6.,-e.z));}`,
    fragmentShader: `varying vec4 c;uniform float power;void main(){float r=length(gl_PointCoord*2.-1.),k=${soft ? 'pow(max(0.,1.-r),1.5)' : 'smoothstep(1.,.6,r)'};if(k*c.a<.01)discard;gl_FragColor=vec4(c.rgb,k*c.a*power);}` });
  const mesh = new T.Points(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = 'jets'; mesh.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(VIEWPORT).w * .5; m.uniformsNeedUpdate = true; }; return mesh;
}

// Текущее: водопад, лава, молоко, мёд. Геометрия с uv, scale: сколько метров в uv [поперёк, вдоль], течёт к v = 0
export function flow(geometry, a, { low = '#2f8fd0', high = '#9fe4ff', foam = '#ffffff', speed = 6, scale = [6, 12], grain = 1, alpha = 1, edge = .12, foamy = .62, add = false, body = '' } = {}) {
  const m = new T.ShaderMaterial({ transparent: alpha < 1 || edge > 0, depthWrite: alpha >= 1, side: T.DoubleSide, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: { time_: a.u.time_, lap_: a.u.lap_, last_: a.u.last_, beat_: a.u.beat_, karts_: a.u.karts_, low: { value: srgb(low) }, high: { value: srgb(high) }, foam: { value: srgb(foam) }, k: { value: new T.Vector4(speed, grain, alpha, edge) }, size: { value: new T.Vector2(...scale) }, foamy: { value: foamy } },
    vertexShader: 'varying vec2 p;varying vec3 at;varying vec3 nn;void main(){p=uv;nn=normalize(mat3(modelMatrix)*normal);vec4 g=modelMatrix*vec4(position,1.);at=g.xyz/length(modelMatrix[0].xyz);gl_Position=projectionMatrix*viewMatrix*g;}',
    fragmentShader: `#define cameraPosition (cameraPosition/${a.scale.toFixed(3)})
varying vec2 p;varying vec3 at,nn;uniform vec3 low,high,foam;uniform vec4 k;uniform vec2 size;uniform float time_,foamy;${LIVE(body)}${NOISE}
      void main(){vec2 q=p*size*k.y;float y=q.y+time_*k.x*k.y,f=n2(vec2(q.x*1.3,y*.28)),g=n2(vec2(q.x*2.7+9.,y*.55+3.)),h=n2(vec2(q.x*.7+4.,y*.16));vec3 c=mix(low,high,smoothstep(.2,.85,f*.6+h*.5));c=mix(c,foam,smoothstep(foamy,foamy+.14,g*.7+f*.3));
        float time=time_,e=k.w>0.?smoothstep(0.,k.w,min(p.x,1.-p.x)+(g-.5)*k.w):1.;c*=.86+.14*abs(nn.y)+.1*nn.z;${body}
        if(e<.02)discard;gl_FragColor=vec4(c,e*k.z);}` });
  const mesh = new T.Mesh(geometry, m); mesh.name = 'flow'; return mesh;
}
// Марево, портал, вода стеной: всё, что за сеткой, дрожит и расходится на цвета. Геометрия с uv. Ставить через w.own: рисуется после мира, поверх копии кадра
// power: на какую долю высоты окна сдвигает, chroma: расслоение цвета, scale: частота волн в метрах макета, speed, tint: подкрасить, glow: свечение, edge: где по краям uv сходит на нет
export function lens(geometry, a, { power = .02, chroma = .4, scale = 3, speed = 1, tint = '#ffffff', glow = 0, edge = .2 } = {}) {
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...GRAB, time_: a.u.time_, k: { value: new T.Vector4(power, chroma, 1 / scale, a.calm ? 0 : speed) }, tint: { value: srgb(tint) }, o: { value: new T.Vector2(glow, Math.max(.001, edge)) } },
    vertexShader: 'varying vec2 p;varying vec3 at;varying float far;void main(){p=uv;at=position;vec4 e=modelViewMatrix*vec4(position,1.);far=-e.z;gl_Position=projectionMatrix*e;}',
    fragmentShader: `varying vec2 p;varying vec3 at;varying float far;uniform vec4 k;uniform vec3 tint;uniform vec2 o;uniform float time_;${NOISE}${SMEAR}
      void main(){vec2 q=min(p,1.-p);float a=smoothstep(0.,o.y,min(q.x,q.y))*smoothstep(1.5,5.,far);if(a<.01)discard;float t=time_*k.w;vec2 s=vec2(at.x+at.z,at.y)*k.z;
        vec2 w=vec2(n2(s*2.+vec2(0.,-t*1.6)),n2(s*2.+vec2(7.3,-t*1.3)))+.5*vec2(n2(s*4.7+vec2(3.,-t*2.9)),n2(s*4.7+vec2(11.,-t*2.4)))-.75;
        vec3 c=smear(w*k.x*screen.y*(rect.w-rect.y)*a,k.y);c=mix(c,c*tint,a);c+=tint*o.x*a*(.6+.4*w.x);gl_FragColor=vec4(c,a);}` });
  const mesh = new T.Mesh(geometry, m); mesh.name = 'lens'; mesh.userData.lens = true; mesh.renderOrder = 2; return mesh;
}
// Луч: солнце из окна, фары, прожектор. Конус от точки from к точке to, r: радиусы в начале и в конце
export function beam(from, to, r, color, power = .25) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to), len = a.distanceTo(b), g = new T.CylinderGeometry(r[0], r[1], len, 28, 1, true).translate(0, -len / 2, 0), c = srgb(color);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { tint: { value: c }, power: { value: power } },
    vertexShader: 'varying vec2 p;varying vec3 n,v;void main(){p=uv;n=normalize(normalMatrix*normal);vec4 e=modelViewMatrix*vec4(position,1.);v=-e.xyz;gl_Position=projectionMatrix*e;}',
    fragmentShader: 'varying vec2 p;varying vec3 n,v;uniform vec3 tint;uniform float power;void main(){float f=abs(dot(normalize(n),normalize(v))),d=length(v);gl_FragColor=vec4(tint,power*.5*f*f*pow(p.y,1.4)*smoothstep(4.,40.,d));}' });
  const mesh = new T.Mesh(g, m); mesh.position.copy(a); mesh.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), b.sub(a).normalize()); mesh.renderOrder = 5; mesh.name = 'beam'; return mesh;
}

// Мокрая дорога: лужи и огни, что тянутся в них к зрителю. Кусок для road.skin. lights: [{ x, y, z, c: цвет, k: сила }], damp: сколько мокрого без луж, sky: цвет неба в луже
export function wet(lights, { damp = .28, sky = '#5a4ab0', grain = [.3, .13], cover = .5, power = 1 } = {}) {
  const f = v => Number(v).toFixed(3), S = srgb(sky), lin = C(sky), n = lights.length;
  return `if(side>-1.){float pud=smoothstep(${f(cover)},${f(cover + .1)},n2(way*vec2(${f(grain[0])},${f(grain[1])})+17.)*.75+n2(way*vec2(1.1,.5))*.25),w=mix(${f(damp)},1.,pud);vec2 rip=(vec2(n2(at.xz*1.7+time*.5),n2(at.xz*1.7+9.-time*.4))-.5)*mix(.16,.05,pud);
    vec3 R=reflect(-V,normalize(vec3(rip.x,1.,rip.y)));float hr=max(length(R.xz),.02),up=R.y/hr;vec2 dir=R.xz/hr;vec3 sum=vec3(0.);const vec3 P[${n}]=vec3[${n}](${lights.map(o => `vec3(${f(o.x)},${f(o.y)},${f(o.z)})`)});const vec3 Q[${n}]=vec3[${n}](${lights.map(o => { const c = C(o.c); return `vec3(${f(c.r * (o.k ?? 1))},${f(c.g * (o.k ?? 1))},${f(c.b * (o.k ?? 1))})`; })});
    for(int i=0;i<${n};i++){vec3 d=P[i]-at;float l=length(d.xz);if(l>150.)continue;float h=dot(dir,d.xz/l);if(h<.9)continue;float v=up-d.y/l;sum+=Q[i]*exp(-(1.-h)*mix(500.,1100.,pud))*exp(-v*v*mix(5.,16.,pud))*smoothstep(150.,60.,l);}
    float F=.05+.6*pow(1.-max(V.y,0.),4.);c*=1.-.3*w;c=mix(c,vec3(${f(lin.r)},${f(lin.g)},${f(lin.b)}),F*pud*.75);c+=sum*w*${f(power)}*smoothstep(-1.,.5,side);}`;
}

/* ---------- последний проход: свечение и цвет. Кадр уже нарисован, берём его копию ---------- */
const pass = (fragmentShader, uniforms, defines = {}) => new T.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, defines, vertexShader: 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader });
const CELL = 'vec2 lo=floor(v*grid)/grid+px*.5,hi=(floor(v*grid)+1.)/grid-px*.5;'; // свет не перетекает в соседнее окно
export class Finish {
  constructor(renderer) {
    this.gl = renderer; this.scene = new T.Scene(); this.camera = new T.Camera(); this.quad = new T.Mesh(new T.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad); this.zero = new T.Vector2();
    const t = () => new T.WebGLRenderTarget(4, 4, { depthBuffer: false }); this.a = t(); this.b = t(); this.c = t(); this.d = t(); this.e = t(); const four = () => Array.from({ length: 4 }, () => new T.Vector4()); this.suns = { value: four() }; this.rush = { value: four() }; this.w = 0; const grid = this.grid = { value: new T.Vector2(1, 1) }, val = v => ({ value: v });
    this.pick = pass(`varying vec2 v;uniform sampler2D map;uniform vec2 px;uniform float cut;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i==0||i==2?-1.:1.);vec3 q=texture2D(map,v+o*px).rgb;float l=max(q.r,max(q.g,q.b));c+=q*q*smoothstep(cut,cut+.22,l);}gl_FragColor=vec4(c*.25,1.);}`, { map: val(null), px: val(new T.Vector2()), cut: val(.85) });
    this.blur = pass(`varying vec2 v;uniform sampler2D map;uniform vec2 px,dir,grid;void main(){${CELL}vec3 c=texture2D(map,v).rgb*.227;for(int i=0;i<2;i++){float o=i==0?1.385:3.231,k=i==0?.316:.0703;c+=(texture2D(map,clamp(v+dir*px*o,lo,hi)).rgb+texture2D(map,clamp(v-dir*px*o,lo,hi)).rgb)*k;}gl_FragColor=vec4(c,1.);}`, { map: val(null), px: val(new T.Vector2()), dir: val(new T.Vector2()), grid });
    // Лучи от солнца: яркое вокруг него тянется к зрителю, дома и деревья их перекрывают. suns: у каждого окна место солнца на экране, сила и вытянутость окна
    this.shaft = pass(`varying vec2 v;uniform sampler2D map;uniform vec2 px,grid;uniform vec4 suns[4];float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*43758.5);}
      void main(){${CELL}vec2 id=floor(v*grid);vec4 s=suns[int(id.x+id.y*2.)];if(s.z<.01){gl_FragColor=vec4(0.);return;}vec3 c=vec3(0.);float j=h(gl_FragCoord.xy),k=1.;
        for(int i=0;i<18;i++){vec2 p=clamp(mix(v,s.xy,(float(i)+j)/18.*.9),lo,hi),q=(p-s.xy)*grid*vec2(s.w,1.);c+=texture2D(map,p).rgb*smoothstep(.85,.0,length(q))*k;k*=.96;}gl_FragColor=vec4(c*s.z/12.,1.);}`, { map: val(null), px: val(new T.Vector2()), grid, suns: this.suns });
    // rush: рывок окна 0…1, вытянутость, докуда дошла волна 0…1 и её сила. Размывается только у краёв, карт и дорога перед ним остаются чёткими
    this.last = pass(`varying vec2 v;uniform sampler2D map,near_,far_,rays;uniform vec2 grid,px;uniform vec4 rush[4];uniform float power,sat,deep,edge;uniform vec3 tone;float h(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5);}
      void main(){${CELL}vec2 id=floor(v*grid),w=fract(v*grid),q=w*2.-1.;vec4 r=rush[int(id.x+id.y*2.)];vec3 c=texture2D(map,v).rgb;
        vec3 soft=(texture2D(map,clamp(v+vec2(px.x,0.),lo,hi)).rgb+texture2D(map,clamp(v-vec2(px.x,0.),lo,hi)).rgb+texture2D(map,clamp(v+vec2(0.,px.y),lo,hi)).rgb+texture2D(map,clamp(v-vec2(0.,px.y),lo,hi)).rgb)*.25;c+=clamp((c-soft)*.4,-.05,.05);
        vec2 d=w-vec2(.5,.4),wide=vec2(max(1.,r.y),1.);float len=length(d*wide),m=smoothstep(.36,1.05,len)*r.x;
        // Волна от рывка: кольцо воздуха расходится от карта, сдвигает картинку и расслаивает её на цвета. Начинается за картом, сам он всегда чёткий
        vec2 at=v;if(r.w>.01){float ring=(len-.2-r.z*1.15)/.085,p=exp(-ring*ring)*r.w*smoothstep(.18,.32,len);vec2 u=d/max(len,.05)/grid*p;at=clamp(v-u*.03,lo,hi);if(p>.01)c=vec3(texture2D(map,clamp(at-u*.012,lo,hi)).r,texture2D(map,at).g,texture2D(map,clamp(at+u*.012,lo,hi)).b)*(1.+.12*p);}
        // Рывок: к краям всё тянется от карта, красное дальше синего
        if(m>.01){vec2 o=-d/grid*m*.13;float j=h(gl_FragCoord.xy);vec3 b=vec3(0.);for(int i=0;i<9;i++){float t=(float(i)+j)/9.;b+=vec3(texture2D(map,clamp(at+o*(t*1.25-.18),lo,hi)).r,texture2D(map,clamp(at+o*t,lo,hi)).g,texture2D(map,clamp(at+o*(t*.75+.18),lo,hi)).b);}c=mix(c,b/9.,min(1.,m*3.));}
        vec3 g=(texture2D(near_,v).rgb*.5+texture2D(far_,v).rgb*.8)*power+texture2D(rays,v).rgb;c=1.-(1.-c)*(1.-min(g,vec3(.9)));
        float l=dot(c,vec3(.3,.59,.11)),big=max(c.r,max(c.g,c.b)),own=(big-min(c.r,min(c.g,c.b)))/max(big,.01);c=mix(vec3(l),c,sat+.14*(1.-own))*tone;c=mix(c,c*c*(3.-2.*c),deep+.17);
        c+=(1.-l)*(1.-l)*vec3(-.004,.0,.016)+l*l*vec3(.012,.005,-.008);
        c*=1.-edge*smoothstep(.55,1.9,dot(q,q));gl_FragColor=vec4(c+(h(gl_FragCoord.xy+l)-.5)/170.,1.);}`,
      { map: val(null), near_: val(null), far_: val(null), rays: val(null), px: val(new T.Vector2()), rush: this.rush, grid, power: val(.5), sat: val(1), deep: val(0), edge: val(0), tone: val(new T.Vector3(1, 1, 1)) });
  }
  #size(w, h) {
    if (w === this.w && h === this.h) return; this.w = w; this.h = h; this.copy?.dispose(); this.copy = new T.FramebufferTexture(w, h, T.RGBAFormat); this.copy.minFilter = this.copy.magFilter = T.LinearFilter;
    for (const [t, k] of [[this.a, 4], [this.b, 4], [this.c, 12], [this.d, 12], [this.e, 4]]) t.setSize(Math.max(2, w / k | 0), Math.max(2, h / k | 0));
  }
  #run(m, to) { this.quad.material = m; this.gl.setRenderTarget(to); this.gl.render(this.scene, this.camera); }
  // Копия готового кадра для шлейфов и марева: они рисуются поверх него и видят, что за ними
  grab() { const { width: w, height: h } = this.gl.domElement; this.#size(w, h); this.gl.copyFramebufferToTexture(this.zero, this.copy); return this.copy; }
  // views: сколько окон. shots: у каждого { sun: место солнца в окне 0…1, light: видно ли его 0…1, rush: рывок 0…1, wide: ширина к высоте }
  draw(look, views, shots = []) {
    const gl = this.gl, { width: w, height: h } = gl.domElement, glow = look.glow ?? {}, grade = look.grade ?? {}; this.#size(w, h); this.grid.value.set(views > 1 ? 2 : 1, views > 2 ? 2 : 1);
    gl.copyFramebufferToTexture(this.zero, this.copy); const auto = gl.autoClear; gl.autoClear = false; const { pick, blur, last } = this, power = glow.power ?? .35;
    pick.uniforms.map.value = this.copy; pick.uniforms.px.value.set(1 / w, 1 / h); pick.uniforms.cut.value = glow.cut ?? .86; this.#run(pick, this.a);
    const go = (from, to, x, y) => { const u = blur.uniforms; u.map.value = from.texture; u.px.value.set(1 / to.width, 1 / to.height); u.dir.value.set(x, y); this.#run(blur, to); };
    go(this.a, this.b, 1, 0); go(this.b, this.a, 0, 1); go(this.a, this.c, 1, 0); go(this.c, this.d, 0, 1); go(this.d, this.c, 1.8, 0); go(this.c, this.d, 0, 1.8);
    const gx = this.grid.value.x, gy = this.grid.value.y; let lit = 0; for (const o of this.suns.value) o.set(0, 0, 0, 1); for (const o of this.rush.value) o.set(0, 1, 0, 0);
    shots.forEach((o, i) => { const x = views > 1 ? i % 2 : 0, y = views > 2 ? 1 - (i >> 1) : 0, k = x + y * 2, z = o.light * (look.rays ?? .4); lit = Math.max(lit, z); this.suns.value[k].set((x + o.sun.x) / gx, (y + o.sun.y) / gy, z, o.wide); this.rush.value[k].set(o.rush, o.wide, o.wave ?? 0, o.punch ?? 0); });
    { const u = this.shaft.uniforms; u.map.value = this.a.texture; u.px.value.set(1 / this.a.width, 1 / this.a.height); if (lit > .01 || this.wet) this.#run(this.shaft, this.e); this.wet = lit > .01; }
    const u = last.uniforms; u.map.value = this.copy; u.near_.value = this.a.texture; u.far_.value = this.d.texture; u.rays.value = this.e.texture; u.px.value.set(1 / w, 1 / h); u.power.value = power; u.sat.value = grade.sat ?? 1.05; u.deep.value = grade.deep ?? .12; u.edge.value = grade.edge ?? .16; u.tone.value.set(...(grade.tone ?? [1, 1, 1])); this.#run(last, null); gl.autoClear = auto;
  }
  dispose() { this.copy?.dispose(); for (const t of [this.a, this.b, this.c, this.d, this.e]) t.dispose(); }
}
