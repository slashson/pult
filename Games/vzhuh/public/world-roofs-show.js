// «Крыши», зрелище: стены домов с комнатами за окнами, небо от заката до ночи, голограмма-кит, живые экраны, шоу дронов, салют, шлейфы такси, башни с проёмом.
// Всё считает видеокарта. night: одно число на трассу, 0 закат … 1 ночь, его ведёт clock() по кругу первого из людей.
import { T, PI, TAU, C, clamp, mix, smooth, picture } from './world-kit.js';
import { NOISE } from './light.js';

const FOG = { vert: ['#include <fog_pars_vertex>', '#include <fog_vertex>'], frag: '#include <fog_pars_fragment>' };
const vec = c => { const k = C(c); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; }, rgb = c => { const o = C(c).getRGB({}, T.SRGBColorSpace); return new T.Vector3(o.r, o.g, o.b); };
// Свет поверх, но сначала чуть гасит то, что сзади: иначе на светлом небе не видно
const GLASS = { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor };
const seeded = seed => () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = (list, r) => list[Math.floor(r * list.length) % list.length];

/* ---------- время суток: круг первый закат, последний ночь ---------- */
// add(f): f(night, last) каждый кадр. live приходит из world.js, без него ночь наступает сама минуты за полторы
export function clock(w, { env, dusk }) {
  const night = { value: 0 }, last = { value: 0 }, day = Object.fromEntries(Object.entries(env).map(([k, v]) => [k, v.value.clone()])), dark = Object.fromEntries(Object.entries(dusk.env).map(([k, c]) => [k, C(c)]));
  let lamps = null, was = null, begun = null;
  const tick = (t, live) => {
    begun ??= t > 0 ? t : null; const lap = live && 'lap' in live ? live.lap : live?.karts ? Math.max(0, ...live.karts.filter(k => k.human).map(k => k.lap - 1)) : clamp((t - (begun ?? t)) / 95) * 2, want = clamp(lap / 2), step = was === null ? 1 : clamp((t - was) / 5);
    was = t; night.value += (want - night.value) * (want < night.value ? 1 : step); last.value = smooth(night.value, .7, 1); const n = night.value;
    for (const k in dark) env[k].value.copy(day[k]).lerp(dark[k], n);
    lamps ??= w.group.children.filter(o => o.isLight).map(o => ({ o, color: o.color.clone(), ground: o.groundColor?.clone(), power: o.intensity }));
    for (const l of lamps) { const d = l.o.isDirectionalLight ? dusk.sun : dusk.hemi; l.o.color.copy(l.color).lerp(C(d[0]), n); if (l.ground) l.o.groundColor.copy(l.ground).lerp(C(d[1]), n); l.o.intensity = l.power * mix(1, d.at(-1), n); }
  };
  return { night, last, tick, fog(scene, day, dark) { if (scene.fog) scene.fog.color.copy(C(day)).lerp(C(dark), night.value); } };
}

/* ---------- небо ---------- */
// sun: куда закат, moon: где взойдёт луна. tones: закат низ, середина, верх; сторона напротив низ, середина, верх; облако светлое и тёмное; ночь низ, середина, верх
export function heavens(sun, moon, tones, night, fog) {
  const names = ['a0', 'a1', 'a2', 'b0', 'b1', 'b2', 'c0', 'c1', 'd0', 'd1', 'd2'], m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false,
    uniforms: { sun: { value: new T.Vector3(...sun).normalize() }, moon: { value: new T.Vector3(...moon).normalize() }, time: { value: 0 }, night, ...Object.fromEntries(names.map((k, i) => [k, { value: C(tones[i]) }])) },
    vertexShader: 'varying vec3 dir;void main(){dir=position;gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;}',
    fragmentShader: `varying vec3 dir;uniform vec3 sun,moon,${names.join(',')};uniform float time,night;${NOISE}
      float fbm(vec2 p){return n2(p)*.55+n2(p*2.1+7.)*.28+n2(p*4.3+3.)*.17;}
      void main(){vec3 d=normalize(dir),S=normalize(vec3(sun.x,sun.y-night*.32,sun.z));float y=max(d.y,0.),w=smoothstep(-.4,.95,dot(normalize(d.xz+1e-4),normalize(sun.xz)));
        vec3 c=mix(mix(b0,b1,smoothstep(0.,.28,y)),b2,smoothstep(.22,.75,y)),e=mix(mix(a0,a1,smoothstep(0.,.2,y)),a2,smoothstep(.16,.62,y));c=mix(c,e,w);
        vec3 q=mix(mix(d0,d1,smoothstep(0.,.25,y)),d2,smoothstep(.2,.8,y));q=mix(q,a1*.55,w*smoothstep(.16,.0,y)*.6);float k=max(dot(d,S),0.);
        float drop=smoothstep(.0,1.,night);c=mix(c,q,drop);
        vec2 u=d.xz/(y+.3)*40.,id=floor(u),f=fract(u)-.5;float r=h2(id),far=length(f-vec2(h2(id+3.),h2(id+7.))*.5+.25);c+=vec3(.9,.92,1.)*step(.9-.12*night,r)*smoothstep(.13,.02,far)*smoothstep(.08,.4,y)*(1.-w*.85*(1.-night))*(.55+.45*sin(time*2.+r*90.));
        // Солнце: диск уходит за дома, вокруг зарево
        c=mix(c,vec3(1.,.86,.5),smoothstep(.9915,.9925,k)*(1.-smoothstep(.55,.9,night)));c+=vec3(1.,.42,.16)*(.42*pow(k,36.)+.16*pow(k,5.))*(1.-night*.75);
        // Луна с морями
        float l=dot(d,moon);if(l>.96){vec3 X=normalize(cross(moon,vec3(0.,1.,0.))),Y=cross(X,moon);vec2 p=vec2(dot(d,X),dot(d,Y))/.115;float R=length(p),disc=smoothstep(1.,.97,R)*smoothstep(.12,.55,night);float sea=smoothstep(.45,.7,n2(p*2.2+5.)*.7+n2(p*6.)*.3);c=mix(c,mix(vec3(1.,.94,.82),vec3(.52,.46,.66),sea)*(.42+.34*sqrt(max(0.,1.-R*R))),disc);}
        c+=vec3(.55,.60,1.)*night*(.20*pow(max(l,0.),60.)+.08*pow(max(l,0.),8.));
        // Облака: два слоя, край к солнцу горит
        vec2 g=d.xz/(y+.14);vec2 to=normalize(S.xz)*.22;float n=fbm(g*vec2(1.,1.35)+vec2(time*.012,0.)),n1=fbm((g+to)*vec2(1.,1.35)+vec2(time*.012,0.)),cl=smoothstep(.47,.72,n)*smoothstep(.015,.1,y)*smoothstep(.72,.26,y),lit=clamp((n-n1)*3.4+.35,0.,1.);
        vec3 cloud=mix(mix(c1,c0,w),mix(d1*1.5,d1*2.6,lit),night*.85);cloud=mix(cloud*.62,cloud*1.12+vec3(1.,.5,.2)*pow(k,6.)*.4*(1.-night),lit);c=mix(c,cloud,cl*.82);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }), s = new T.Mesh(new T.SphereGeometry(1, 40, 24), m); s.renderOrder = -9; s.frustumCulled = false; s.name = 'sky2'; s.onBeforeRender = (gl, scene) => fog(scene); return [s, t => { m.uniforms.time.value = t; }];
}

/* ---------- стены: рисунок окон, маска (r горит, g тёмное стекло, b своё число окна) и комнаты за стеклом ---------- */
// Плитка TILE метров, W: { wall, dark, nx, ny, w, h, lit, glow }
export function facade(W, n, TILE, a, night, mist) {
  const { wall, dark, nx, ny, w, h, lit, glow } = W, mask = document.createElement('canvas'); mask.width = 512; mask.height = 1024; const k = mask.getContext('2d'); k.fillStyle = '#000'; k.fillRect(0, 0, 512, 1024);
  const map = picture(512, 1024, (c, X, Y) => {
    const r = seeded(n * 71 + 9), u = X / nx, v = Y / ny; c.fillStyle = wall; c.fillRect(0, 0, X, Y); c.fillStyle = 'rgba(255,255,255,.1)'; if (n === 1) for (let i = 0; i < nx; i++) c.fillRect(i * u - 3, 0, 6, Y); else for (let j = 0; j < ny; j++) c.fillRect(0, j * v, X, v * .1);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { // карниз снизу, тень сверху: окно утоплено
      const x = (i + .5 - w / 2) * u, y = (j + .5 - h / 2) * v, on = r() < lit, q = r(); c.fillStyle = 'rgba(20,10,50,.4)'; c.fillRect(x - 3, y - 4, w * u + 6, h * v + 5); c.fillStyle = 'rgba(255,240,255,.28)'; c.fillRect(x - 4, y + h * v, w * u + 8, 3);
      c.fillStyle = on ? pick(glow, q) : dark; c.fillRect(x, y, w * u, h * v); k.fillStyle = `rgb(${on ? 255 : 0},${on ? 0 : 255},${Math.round(q * 255)})`; k.fillRect(x, y, w * u, h * v);
      if (n !== 1) { c.fillStyle = wall; c.fillRect(x + w * u / 2 - 1.5, y, 3, h * v); k.fillStyle = '#000'; k.fillRect(x + w * u / 2 - 1.5, y, 3, h * v); }
    }
  }, true), side = new T.CanvasTexture(mask); side.wrapS = side.wrapT = T.RepeatWrapping; side.anisotropy = 4;
  const S = a.scale.toFixed(3), m = new T.ShaderMaterial({ fog: true, vertexColors: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), map: { value: map }, mask: { value: side }, night, mist: { value: C(mist[0]) }, mist1: { value: C(mist[1]) }, ...a.u },
    vertexShader: `varying vec2 p;varying vec3 at,N,tint;\n${FOG.vert[0]}\nvoid main(){p=uv;tint=color;N=normalize(mat3(modelMatrix)*normal);vec4 g=modelMatrix*vec4(position,1.);at=g.xyz;vec4 mvPosition=viewMatrix*g;gl_Position=projectionMatrix*mvPosition;\n${FOG.vert[1]}\n}`,
    fragmentShader: `varying vec2 p;varying vec3 at,N,tint;uniform sampler2D map,mask;uniform float night,time_;uniform vec3 mist,mist1,eTop,eMid,eLow,eGnd,eSun,eDir,sun_;uniform vec4 haze_;${NOISE}\n${FOG.frag}
      void main(){vec3 e=cameraPosition-at,V=normalize(e),L=normalize(vec3(sun_.x,.18,sun_.z));float far=length(e)/${S},near=smoothstep(150.,60.,far);vec4 k=texture2D(mask,p);vec3 c=texture2D(map,p).rgb*tint;
        float face=max(dot(N,L),0.),up=at.y/${S};vec3 day=mix(vec3(.66,.62,.92),vec3(1.32,1.02,.86),face),dusk=mix(vec3(.34,.36,.66),vec3(.46,.44,.72),face);vec3 wall=c*mix(day,dusk,night);
        // Стекло отражает небо своей трассы
        vec3 R=reflect(-V,N);float f=pow(1.-max(dot(V,N),0.),4.),s=max(dot(R,normalize(sun_)),0.);vec3 sky=mix(mix(eLow,eMid,smoothstep(0.,.3,R.y)),eTop,smoothstep(.2,.8,R.y));sky=mix(eGnd,sky,smoothstep(-.12,.06,R.y));
        vec3 glass=mix(wall*.8,sky,.32+.6*f)+eSun*(pow(s,40.)*1.4+pow(s,6.)*.22)*(1.-night*.8);
        vec3 lamp=c*mix(1.02,1.22,night);
        // Рядом за горящим окном настоящая комната: луч доходит до стены, потолка или пола
        if(near>.01&&k.r>.3){vec2 cell=vec2(${(TILE[0] / nx).toFixed(3)},${(TILE[1] / ny).toFixed(3)}),id=p*vec2(${nx}.,${ny}.),q=(fract(id)-.5)*cell,H=cell*.5;id=floor(id);vec3 X=normalize(vec3(N.z,0.,-N.x)),r=vec3(-dot(V,X),-V.y,max(dot(V,N),.02));float D=cell.x*.8+1.;
          vec3 w=vec3((sign(r.x)*H.x-q.x)/(r.x+sign(r.x)*1e-4),(sign(r.y)*H.y-q.y)/(r.y+sign(r.y)*1e-4),D/r.z);float t=min(w.x,min(w.y,w.z));vec3 o=vec3(q,0.)+r*t;float h=h2(id+17.),z=o.z/D;
          vec3 room=lamp*(t==w.z?1.:t==w.y?(r.y>0.?1.18:.5):.74)*mix(1.12,.62,z*.7);
          if(t==w.z){float sofa=step(o.y,-H.y*.35)*step(abs(o.x-(h-.5)*H.x),H.x*.45),pic=step(abs(o.y-H.y*.2),H.y*.22)*step(abs(o.x+(h-.4)*H.x),H.x*.24);room=mix(room,lamp*vec3(.42,.28,.55),sofa*step(.35,h));room=mix(room,lamp*vec3(.75,.45,.6),pic*step(.55,h));}
          vec2 k1=q-vec2((h-.93)*6.*H.x,-cell.y*${(h / 2).toFixed(3)});k1.x=abs(k1.x);float cat=step(.88,h)*max(max(step(length(k1*vec2(1.,.75)-vec2(0.,.2)),.34),step(length(k1-vec2(0.,.78)),.25)),step(k1.y,1.18-abs(k1.x-.15)*3.)*step(.85,k1.y)); // кот на подоконнике
          lamp=mix(lamp,mix(room,vec3(.05,.03,.12),cat),near*.92);}
        lamp+=sky*f*.35;c=mix(wall,glass,k.g);c=mix(c,lamp,k.r);
        // Внизу между домами светится вечерняя дымка улиц
        float low=smoothstep(4.,-52.,up);c=mix(c,mix(mist,mist1,night)*(.75+.35*n2(vec2(at.x+at.z,at.y*.5)*.02+time_*.05)),low*.72);gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        {float q=smoothstep(fogNear,fogFar,vFogDepth),g=max(0.,dot(-V,sun_));gl_FragColor.rgb=mix(gl_FragColor.rgb,mix(fogColor,haze_.rgb,haze_.w*(.25*g+.75*pow(g,5.))),q);}
      }` }); m.addEventListener('dispose', () => side.dispose()); return m;
}

/* ---------- живые экраны: одна сетка на все, kind выбирает передачу ---------- */
export const SHOWS = 5;
export class Screens {
  p = []; u = []; k = []; i = [];
  quad(q, W, H, kind) { const o = this.p.length / 3; for (const v of q) this.p.push(...v); this.u.push(-W / 2, -H / 2, W / 2, -H / 2, W / 2, H / 2, -W / 2, H / 2); for (let i = 0; i < 4; i++) this.k.push(kind, W / 2, H / 2); this.i.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  mesh(a, night) {
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2)); g.setAttribute('kind', new T.Float32BufferAttribute(this.k, 3)); g.setIndex(this.i); g.computeVertexNormals();
    const m = new T.ShaderMaterial({ uniforms: { time_: a.u.time_, night }, vertexShader: 'attribute vec3 kind;varying vec2 p;varying vec3 k,e,N;void main(){p=uv;k=kind;N=normal;vec4 g=modelMatrix*vec4(position,1.);e=cameraPosition-g.xyz;gl_Position=projectionMatrix*viewMatrix*g;}',
      fragmentShader: `varying vec2 p;varying vec3 k,e,N;uniform float time_,night;${NOISE}
        float seg(vec2 q,vec2 a,vec2 b){vec2 u=q-a,v=b-a;return length(u-v*clamp(dot(u,v)/dot(v,v),0.,1.));}
        vec3 show(vec2 q,vec2 H,float kind){float t=time_;vec2 z=q/H.y;float wide=H.x/H.y;
          if(kind<.5){float n=floor(z.x*5.),h=.25+.75*n2(vec2(n*1.7,t*2.2)),y=z.y*.5+.5,b=step(y,h)*smoothstep(.45,.36,abs(fract(z.x*5.)-.5));vec3 c=mix(vec3(0.,.85,1.),vec3(1.,.08,.55),y);return vec3(.03,.01,.10)+c*b*(step(.12,fract(y*14.))*.9+.1)+c*smoothstep(.05,.0,abs(y-h-.03));}
          if(kind<1.5){float v=fract(z.x*.9-abs(z.y)*.6-t*.8),b=smoothstep(.0,.03,v)*smoothstep(.5,.45,v);return mix(vec3(.10,.0,.22),mix(vec3(1.,.72,.05),vec3(1.,.2,.45),z.y*.5+.5),b);}
          if(kind<2.5){vec3 V=normalize(e),X=normalize(vec3(N.z,0.,-N.x));vec2 look=vec2(dot(V,X),V.y)*vec2(1.1,.8),w=z;float blink=smoothstep(.0,.09,abs(fract(t*.21)-.5)*2.-.03),lid=(1.-w.x*w.x/(wide*wide*.8))*.92*blink,in_=smoothstep(lid,lid-.05,abs(w.y));w-=look*.55;float r=length(w);vec3 c=vec3(1.,.97,.93);
            c=mix(c,mix(vec3(0.,.75,.95),vec3(.35,.05,.75),smoothstep(.2,.5,r))*(.8+.4*n2(vec2(atan(w.y,w.x)*7.,r*3.))),smoothstep(.52,.49,r));c=mix(c,vec3(.02,.0,.06),smoothstep(.25,.22,r));c=mix(c,vec3(1.),smoothstep(.1,.07,length(w-vec2(-.14,.16))));return mix(vec3(.95,.12,.42),c,in_);}
          if(kind<3.5){float a=n2(z*1.6+t*.25),b=n2(z*2.3-t*.2+a*2.);vec3 c=mix(vec3(.06,.02,.35),vec3(1.,.15,.5),smoothstep(.3,.7,a));c=mix(c,vec3(.1,.95,1.),smoothstep(.55,.62,b)*smoothstep(.72,.62,b));return c+vec3(1.,.7,.2)*pow(b,6.)*1.6;}
          vec2 o=(z+vec2(.12*sin(t*2.),0.))*.72/(1.+.07*sin(t*5.));o.y+=.52;o.x=abs(o.x);vec2 g1=o-vec2(0.,1.),g2=o-.5*max(o.x+o.y,0.);float h=o.y+o.x>1.?length(o-vec2(.25,.75))-.3536:sqrt(min(dot(g1,g1),dot(g2,g2)))*sign(o.x-o.y);
          vec3 c=mix(vec3(.16,.0,.30),vec3(.40,.02,.42),.5+.5*sin(h*22.-t*6.));return mix(c,vec3(1.,.16,.36),smoothstep(.02,-.02,h));}
        void main(){vec2 H=k.yz;float px=.17,far=length(e),near=smoothstep(60.,18.,far);vec2 q=(floor(p/px)+.5)*px;vec3 c=show(near>.0?q:p,H,floor(k.x+.5));vec2 f=abs(fract(p/px)-.5);c*=mix(1.,smoothstep(.5,.34,max(f.x,f.y))*1.3,near*.8);
          vec2 b=H-abs(p);float r=min(b.x,b.y);c=mix(vec3(.05,.03,.12),c,step(.14,r));c*=.86+.14*sin(p.y*9.+time_*7.);gl_FragColor=vec4(min(c*1.08,vec3(1.)),1.);}` }), o = new T.Mesh(g, m); o.name = 'screens'; o.matrixAutoUpdate = false; return o;
  }
}

/* ---------- кит-голограмма: три копии, красная, зелёная и синяя, чуть расходятся ---------- */
export function whale(a, night) {
  const p = [], n = [], idx = [], part = [], add = (rows, cols, f, kind) => { const o = p.length / 3; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { p.push(...f(i / rows, j / cols)); part.push(kind); } for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const q = o + i * (cols + 1) + j; idx.push(q, q + 1, q + cols + 1, q + 1, q + cols + 2, q + cols + 1); } };
  const size = v => v < .55 ? Math.sin(clamp(v / .55) * PI / 2) ** .62 : mix(1, .07, smooth(v, .5, 1)); // v: 0 нос … 1 хвост
  add(44, 26, (v, j) => { const q = j * TAU, r = size(v), low = Math.cos(q) < 0; return [Math.sin(q) * r * 4, Math.cos(q) * r * (low ? 3.5 : 3) + (v - .5) * 1.4, 12 - v * 26]; }, 0);
  for (const k of [-1, 1]) { add(8, 4, (v, j) => [k * (3 + v * 8), -1.6 - v * 2.6, 4.4 - v * 5 + (j - .5) * 3.4 * (1 - v * .85)], 1); add(8, 4, (v, j) => [k * v * 6.4, 1.1 + v * .5, -13.6 - v * 2.4 + v * v * 1.2 + (j - .5) * 3 * (1 - v * .9)], 2); }
  add(5, 3, (v, j) => [0, 2.4 + v * 1.9, -4 - v * 2.2 + (j - .5) * 2.6 * (1 - v * .9)], 1);
  const g = new T.InstancedBufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('part', new T.Float32BufferAttribute(part, 1)); g.setAttribute('ch', new T.InstancedBufferAttribute(new Float32Array([-1, 0, 1]), 1)); g.instanceCount = 3;
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...GLASS, uniforms: { time_: a.u.time_, night },
    vertexShader: `attribute float ch,part;uniform float time_;varying vec3 q,n,e,c;varying float s;void main(){vec3 p=position;float t=time_-ch*.05,b=smoothstep(9.,-15.,p.z);p.y+=sin(t*1.5+p.z*.16)*(.4+b*b*3.6);if(part>.5&&part<1.5)p.y+=sin(t*1.5+1.)*abs(p.x)*.16*step(3.,abs(p.x));p.x+=sin(t*.7+p.z*.1)*b*1.2+ch*(.16+.34*pow(.5+.5*sin(time_*.9),12.));
      c=vec3(ch<-.5,abs(ch)<.5,ch>.5);s=part;q=position;vec4 g=modelMatrix*vec4(p,1.);n=mat3(modelMatrix)*normal;e=cameraPosition-g.xyz;gl_Position=projectionMatrix*viewMatrix*g;}`,
    fragmentShader: `uniform float time_,night;varying vec3 q,n,e,c;varying float s;${NOISE}void main(){float f=1.-abs(dot(normalize(n),normalize(e))),line=.62+.38*smoothstep(.25,.5,abs(fract(q.y*1.4-time_*.6)-.5)*2.);
      float belly=smoothstep(-.6,-1.6,q.y)*smoothstep(11.,8.,q.z)*smoothstep(-3.,1.,q.z)*(s<.5?1.:0.),groove=belly*smoothstep(.3,.5,abs(fract(q.x*1.6)-.5));
      float star=0.;{vec2 u=vec2(q.z,q.y+q.x*.6)*1.1,id=floor(u);float r=h2(id);star=step(.72,r)*smoothstep(.22,.05,length(fract(u)-.5))*(.5+.5*sin(time_*3.+r*40.));}
      float eye=s<.5?smoothstep(.55,.4,length(vec2(q.z-7.6,q.y+1.)))*step(1.5,abs(q.x)):0.,shine=smoothstep(.2,.1,length(vec2(q.z-7.8,q.y+.8)));
      vec3 hue=mix(vec3(.12,.62,1.),vec3(1.,.22,.72),clamp(.5+q.z*.045+q.y*.09+.25*sin(time_*.4),0.,1.));float k=(mix(.30,.24,night)+1.25*pow(f,1.8)+.35*groove+.9*star*(1.-belly))*line;vec3 col=hue*k+vec3(.9,.95,1.)*(pow(f,5.)*.6)+eye*mix(vec3(-.3),vec3(1.4),shine);
      gl_FragColor=vec4(max(col,0.)*c*mix(1.1,1.05,night),mix(.17,.08,night)*smoothstep(0.,.5,f+.25));}` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 5; o.name = 'hologram'; return o;
}

/* ---------- экран из света поперёк прыжка: пролетаем насквозь, буквы рассыпаются там, где камера ---------- */
export function gate(a, words, W, H, night) {
  const text = picture(1024, 512, (c, X, Y) => { c.fillStyle = '#000'; c.fillRect(0, 0, X, Y); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = '900 260px Unbounded, "Arial Black", sans-serif'; c.fillText(words, X / 2, Y * .42, X * .86); c.lineWidth = 26; c.lineJoin = 'miter'; c.strokeStyle = '#fff'; for (let i = 0; i < 5; i++) { c.beginPath(); const x = X / 2 + (i - 2) * 150; c.moveTo(x - 40, Y * .92); c.lineTo(x, Y * .78); c.lineTo(x + 40, Y * .92); c.stroke(); } });
  document.fonts?.load?.('900 100px Unbounded', words).then(() => text.redraw()).catch(() => {});
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { map: { value: text }, time_: a.u.time_, night, hit_: { value: new T.Vector2(-99, 0) } }, vertexShader: 'varying vec2 p;varying vec3 e,v;void main(){p=uv;vec4 g=modelMatrix*vec4(position,1.);e=cameraPosition-g.xyz;v=(viewMatrix*g).xyz;gl_Position=projectionMatrix*viewMatrix*g;}',
    fragmentShader: `varying vec2 p;varying vec3 e,v;uniform sampler2D map;uniform float time_,night;uniform vec2 hit_;${NOISE}void main(){float far=length(e)/${a.scale.toFixed(3)},g=pow(.5+.5*sin(time_*1.7),20.),row=floor(p.y*46.);vec2 q=p;q.x+=(h2(vec2(row,floor(time_*9.)))-.5)*.05*g;float s=.007+.02*g;float since=time_-hit_.x;vec2 to=(p-vec2(hit_.y,.35))*vec2(${(W / H).toFixed(2)},1.);float ring=exp(-pow((length(to)-since*1.5)/.09,2.))*exp(-since*2.2)*step(0.,since);q-=normalize(to+1e-4)*ring*.06;s+=ring*.03;
      vec3 c=vec3(texture2D(map,q-vec2(s,0.)).r,texture2D(map,q).r,texture2D(map,q+vec2(s,0.)).r);vec3 tone=mix(vec3(1.,.25,.65),vec3(.25,.95,1.),p.y);vec3 col=c*tone*1.15;
      vec2 b=min(p,1.-p)*vec2(${(W / H).toFixed(2)},1.);float r=min(b.x,b.y);col+=tone*(smoothstep(.035,.0,r)*1.2+.07)+tone*.10*step(.5,fract(p.y*23.-time_*.7));
      col+=(tone+.35)*ring*1.3;float wave=fract(time_*.35);col+=tone*.35*smoothstep(.05,.0,abs(p.y-wave));
      float hole=length(v.xy)/${a.scale.toFixed(3)}+n2(p*vec2(26.,13.)+time_)*4.,open=smoothstep(34.,12.,far),k=mix(1.,smoothstep(6.,15.,hole),open)*smoothstep(4.,12.,far)*smoothstep(260.,170.,far);col+=tone*open*smoothstep(3.,.0,abs(hole-9.))*.5*smoothstep(8.,16.,far);gl_FragColor=vec4(col*k*mix(.8,1.,night),1.);}` });
  const o = new T.Mesh(new T.PlaneGeometry(W, H).translate(0, H / 2, 0), m); o.name = 'gate'; o.renderOrder = 6; o.hit = (t, d) => m.uniforms.hit_.value.set(t, .5 + d / W); return o;
}

/* ---------- шоу дронов: рой складывается в слова и картинки ---------- */
const shapeOf = (draw, n, W, H, seed) => { const X = 256, Y = 96, k = document.createElement('canvas'); k.width = X; k.height = Y; const c = k.getContext('2d', { willReadFrequently: true }); c.fillStyle = c.strokeStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; draw(c, X, Y); const d = c.getImageData(0, 0, X, Y).data, on = []; for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) if (d[(y * X + x) * 4 + 3] > 130) on.push([x, y]);
  const r = seeded(seed), out = []; for (let i = 0; i < n; i++) { const [x, y] = on.length ? on[Math.floor((i + r() * .7) / n * on.length) % on.length] : [X / 2, Y / 2]; out.push((x / X - .5 + (r() - .5) / X) * W, (.5 - y / Y) * H, (r() - .5) * 5); } return out; };
export function swarm(a, night, n = 1800, W = 170) {
  const H = W * 96 / 256, say = s => (c, X, Y) => { c.font = '900 74px Unbounded, "Arial Black", sans-serif'; c.fillText(s, X / 2, Y / 2, X * .96); }, kart = (c, X, Y) => { c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); c.moveTo(70, 66); c.lineTo(76, 46); c.lineTo(108, 42); c.lineTo(116, 26); c.lineTo(134, 26); c.lineTo(138, 44); c.lineTo(186, 50); c.lineTo(192, 66); c.closePath(); c.stroke(); for (const x of [96, 166]) { c.beginPath(); c.arc(x, 70, 13, 0, 7); c.fill(); } c.beginPath(); c.arc(124, 15, 9, 0, 7); c.fill(); for (const y of [40, 54, 68]) c.fillRect(18, y, 38, 5); };
  const list = [say('ВЖУХ'), say('КРУГ 2'), say('ФИНАЛ!'), kart].map((f, i) => shapeOf(f, n, W, H, 31 + i * 7)), g = new T.BufferGeometry(), r = seeded(77), own = new Float32Array(n * 2); for (let i = 0; i < n; i++) own.set([r(), i / n], i * 2);
  g.setAttribute('position', new T.Float32BufferAttribute(list[0], 3)); g.setAttribute('b', new T.Float32BufferAttribute(list[1], 3)); g.setAttribute('c', new T.Float32BufferAttribute(list[2], 3)); g.setAttribute('d', new T.Float32BufferAttribute(list[3], 3)); g.setAttribute('own', new T.BufferAttribute(own, 2));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, ...GLASS, uniforms: { time_: a.u.time_, night, k: { value: new T.Vector4(1, 0, 0, 0) }, tall: { value: 1080 } },
    vertexShader: `attribute vec3 b,c,d;attribute vec2 own;uniform vec4 k;uniform float time_,tall,night;varying vec4 q;void main(){float s=max(.001,k.x+k.y+k.z+k.w),far=1.-max(max(k.x,k.y),max(k.z,k.w))/s;vec3 p=(position*k.x+b*k.y+c*k.z+d*k.w)/s;float r=own.x*6.283;p+=vec3(sin(r*7.+time_*.8),cos(r*5.+time_*.6),sin(r*3.+time_*.5))*(.28+far*26.);
      vec4 e=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;gl_PointSize=clamp(mix(3.4,2.3,night)*projectionMatrix[1][1]*tall*length(modelMatrix[0].xyz)/max(1.,-e.z),2.5,18.);float h=p.x*.012+time_*.12;q=vec4(.55+.45*cos(6.283*(h+vec3(0.,.33,.67))),.75+.25*sin(time_*3.+r*9.));q.rgb=mix(q.rgb,vec3(1.,.98,.9),mix(.8,.25,night));}`,
    fragmentShader: 'varying vec4 q;uniform float night;void main(){float r=length(gl_PointCoord*2.-1.),k=smoothstep(1.,.0,r),d=smoothstep(.5,.3,r);gl_FragColor=vec4(q.rgb*(k*k*.8*night+d)*q.a,d);}' });
  const o = new T.Points(g, m), size = new T.Vector4(); o.frustumCulled = false; o.renderOrder = 5; o.name = 'swarm'; o.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(size).w * .5; m.uniformsNeedUpdate = true; };
  document.fonts?.load?.('900 74px Unbounded', 'ВЖУХ').then(() => ['position', 'b', 'c'].forEach((k, i) => { g.attributes[k].array.set(shapeOf(say(['ВЖУХ', 'КРУГ 2', 'ФИНАЛ!'][i]), n, W, H, 31 + i * 7)); g.attributes[k].needsUpdate = true; })).catch(() => {});
  // Слово круга, иногда вместо него карт
  return [o, (t, lap) => { const v = m.uniforms.k.value, on = Math.round(lap), car = (t % 24) > 17; [0, 1, 2, 3].forEach(i => { const want = car ? i === 3 : i === on, now = v.getComponent(i); v.setComponent(i, now + ((want ? 1 : 0) - now) * .035); }); }];
}

/* ---------- салют последнего круга ---------- */
export function salute(a, list, power, colors) {
  const N = 130, p = [], v = [], tint = [], own = [], r = seeded(5); list.forEach(([x, y, z], b) => { const c = rgb(colors[b % colors.length]), d = rgb(colors[(b + 2) % colors.length]); for (let i = 0; i < N; i++) { const q = r() * TAU, h = r() * 2 - 1, w = Math.sqrt(1 - h * h), s = i % 3 ? .92 + r() * .12 : .45 + r() * .2; p.push(x, y, z); v.push(Math.cos(q) * w * s, h * s, Math.sin(q) * w * s); const k = i % 3 ? c : d; tint.push(k.x, k.y, k.z); own.push(b / list.length + r() * .012, r()); } });
  const g = new T.BufferGeometry(); for (const [k, q, s] of [['position', p, 3], ['v', v, 3], ['tint', tint, 3], ['own', own, 2]]) g.setAttribute(k, new T.Float32BufferAttribute(q, s));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time_: a.u.time_, power, tall: { value: 1080 } },
    vertexShader: 'attribute vec3 v,tint;attribute vec2 own;uniform float time_,power,tall;varying vec4 c;void main(){float u=fract(time_/3.4+own.x),t=u*3.4,e=1.-exp(-t*2.1);vec3 p=position+v*e*46.;p.y-=t*t*1.5;vec4 q=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*q;float big=3.4*(1.-u*.5)*projectionMatrix[1][1]*tall*length(modelMatrix[0].xyz)/max(1.,-q.z);gl_PointSize=power<.01?0.:clamp(big,2.,20.);c=vec4(mix(vec3(1.),tint,smoothstep(0.,.12,u)),power*smoothstep(1.,.35,u)*(.6+.4*sin(t*22.+own.y*40.)*smoothstep(.3,.7,u)));if(power<.01)gl_Position=vec4(2.,2.,2.,1.);}',
    fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord*2.-1.),k=smoothstep(1.,.0,r);gl_FragColor=vec4(c.rgb*k*k*1.7*c.a,1.);}' });
  const o = new T.Points(g, m), size = new T.Vector4(); o.frustumCulled = false; o.renderOrder = 5; o.name = 'salute'; o.onBeforeRender = gl => { m.uniforms.tall.value = gl.getCurrentViewport(size).w * .5; m.uniformsNeedUpdate = true; }; return o;
}

/* ---------- бегущий огонь по трубкам: геометрия с uv.x вдоль ---------- */
// tubes: трубки одной сеткой, средние бегут навстречу
export function chase(tubes, a, [c0, c1], { n = 6, speed = .8, base = .35 } = {}) {
  const p = [], u = [], idx = [], geometry = new T.BufferGeometry(); tubes.forEach((g, i) => { const o = p.length / 3; p.push(...g.attributes.position.array); const q = g.attributes.uv; for (let j = 0; j < q.count; j++) u.push(i % 2 ? 1 - q.getX(j) : q.getX(j), q.getY(j)); for (const j of g.index.array) idx.push(o + j); g.dispose(); });
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geometry.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); geometry.setIndex(idx);
  const m = new T.ShaderMaterial({ uniforms: { time_: a.u.time_ }, vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 p;uniform float time_;void main(){float k=fract(p.x*${n.toFixed(1)}-time_*${speed.toFixed(2)}),r=pow(k,3.);vec3 c=mix(${vec(c0)},${vec(c1)},.5+.5*sin(p.x*6.283+time_*.7));gl_FragColor=vec4(c*(${base.toFixed(2)}+r*.9)+vec3(1.)*pow(k,14.)*.8,1.);\n#include <colorspace_fragment>\n}` }), o = new T.Mesh(geometry, m); o.name = 'chase'; return o;
}

/* ---------- шлейфы летающих такси: два красных следа, места те же, что у самих такси ---------- */
export function tails(taxis, a, night) {
  const p = [], u = [], idx = [], quad = q => { const o = p.length / 3; q.forEach((v, i) => { p.push(...v); u.push(i % 3 ? 1 : 0, i < 2 ? 0 : 1); }); idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }; for (const x of [-1.6, 1.6]) { quad([[x - .55, 1.7, -4.6], [x + .55, 1.7, -4.6], [x + .2, 1.7, -30], [x - .2, 1.7, -30]]); quad([[x, 1.15, -4.6], [x, 2.25, -4.6], [x, 1.9, -30], [x, 1.5, -30]]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(u, 2)); g.setIndex(idx);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { night }, vertexShader: 'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 p;uniform float night;void main(){float k=1.-p.y,e=1.-abs(p.x*2.-1.);gl_FragColor=vec4((vec3(1.,.12,.3)*e+vec3(1.,.7,.6)*pow(e,4.))*k*k*mix(.7,1.,night),1.);}' });
  const o = new T.InstancedMesh(g, m, taxis.count); o.instanceMatrix = taxis.instanceMatrix; o.frustumCulled = false; o.renderOrder = 4; o.name = 'tails'; return o;
}

/* ---------- голуби: сидят у бортов, взлетают стаей в стороны и вверх, через полминуты садятся обратно ---------- */
// flocks: [[{ x, y, z, dx, dz, wait }]]: место, куда улетать, задержка. Одна сетка на всех
export function pigeons(flocks, night) {
  const all = flocks.flatMap((f, n) => f.map(b => ({ ...b, n }))), p = [], c = [], idx = [], tri = (q, k, flap) => { const o = p.length / 3; q.forEach((v, i) => { p.push(...v); c.push(k, flap[i]); }); for (let i = 1; i < q.length - 1; i++) idx.push(o, o + i, o + i + 1); };
  // Тело: вытянутый ромб, нос вперёд (-z), хвост; крылья отдельно, y качает шейдер
  const N = [0, .42, -.62], S = [0, .3, .75], U = [0, .62, -.05], D = [0, .06, .05], A = [-.24, .32, 0], B = [.24, .32, 0], o = [0, 0, 0]; for (const [x, k] of [[A, .82], [B, .96]]) { tri([N, U, x], k, o); tri([U, S, x], k * .92, o); tri([N, D, x], k * .7, o); tri([D, S, x], k * .62, o); }
  tri([[-.1, .32, .6], [.1, .32, .6], [.24, .34, 1.1], [-.24, .34, 1.1]], .55, [0, 0, 0, 0]); for (const k of [-1, 1]) tri([[k * .16, .46, -.3], [k * .95, .46, -.12], [k * 1.15, .46, .3], [k * .16, .46, .42]], .74, [0, k, k * 1.25, 0]);
  const g = new T.InstancedBufferGeometry(), put = (k, n, f) => g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(all.flatMap(f)), n)); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('kind', new T.Float32BufferAttribute(c, 2)); g.setIndex(idx); g.instanceCount = all.length;
  put('seat', 3, b => [b.x, b.y, b.z]); put('way', 4, b => [b.dx, b.dz, b.wait, b.n]);
  const hits = flocks.map(() => -99), m = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { time: { value: 0 }, night, hits: { value: hits } }, vertexShader: `attribute vec2 kind;attribute vec3 seat;attribute vec4 way;uniform float time,hits[${flocks.length}];varying float k;
    void main(){float t=time-hits[int(way.w+.5)]-way.z*.45,back=step(12.,t),f=back>.5?max(0.,9.-(t-12.)*1.6):clamp(t,0.,9.),air=smoothstep(0.,.25,f),r=way.z*6.283;vec2 to=normalize(way.xy+.45*vec2(cos(r*3.),sin(r*3.)));
      float turn=mix(r*5.,atan(to.x,-to.y)+back*3.1416,air);vec3 q=position;q.y+=abs(kind.y)*(air>.0?sin(time*24.+r*4.)*.55*air:-.16);q.x*=mix(kind.y==0.?1.:.3,1.,air);q.yz+=vec2(0.,(1.-air)*max(0.,sin(time*3.+r*9.)-.8)*-.4);
      q*=.95;float a=turn;q.xz=vec2(q.x*cos(a)-q.z*sin(a),q.x*sin(a)+q.z*cos(a));vec3 w=seat+q;w.xz+=to*(f*5.+f*f*1.1);w.y+=f*7.5+sin(f*2.+r)*.8*air;k=kind.x+way.z*.12;gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.);}`,
    fragmentShader: 'varying float k;uniform float night;void main(){gl_FragColor=vec4(mix(vec3(.80,.62,.72),vec3(.42,.44,.74),night)*k,1.);\n#include <colorspace_fragment>\n}' });
  const o1 = new T.Mesh(g, m); o1.name = 'pigeons'; o1.frustumCulled = false; o1.tick = t => { m.uniforms.time.value = t; }; o1.scare = (n, t) => { if (t - hits[n] > 20) hits[n] = t; }; return o1;
}
