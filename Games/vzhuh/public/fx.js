// Эффекты. Все частицы в одной сетке: искры, пыль, брызги, звёзды, осколки, конфетти, кольца; движет их видеокарта по времени рождения.
// Размер в метрах, поэтому одинаков в окнах любой высоты. Вызовов три: частицы, следы, огонь.
// Всё считается в осях карта: вправо, назад и вверх от полотна. Поэтому в трубе искры падают на стенку, а не вниз. Свой карт частицы не закрывают: own().
import * as THREE from './lib/three.js';
import { PI, clamp, mix, put, join } from './drivers.js';
import { SLIP, EXHAUST, WHEELS, slip } from './kart.js';
import { KART, ITEMS } from './numbers.js';
import { beeUp } from './things.js';
import { CARROT as STRIPS, SAUCE } from './snacks.js';

const POOL = 3000, MARKS = 1000, NONE = -1e6, R = Math.random, wide = () => Math.random() - .5;
const SOFT = 0, PUFF = 1, STAR = 2, LEAF = 3, RING = 4, STREAK = 5; // пятно света, игрушечный клуб, звезда, листок, кольцо на земле, искра
// Цвета сразу в sRGB: шейдер пишет их на экран как есть
const tone = hex => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; };
const WHITE = tone('#ffffff'), DUST = tone('#e9d9bd'), SMOKE = tone('#f4f1f7'), GRASS = [tone('#5fae3c'), tone('#8ed14f'), tone('#8a6238')], VERGE = Object.fromEntries(Object.entries({ bugry: ['#e9d2a6', '#cbb468', '#b98f5e'], elka: ['#ffffff', '#d5e2ff', '#b9c8f5'], kitchen: ['#fff3dc', '#e8c48a', '#c98f55'], parking: ['#8b90a3', '#c4c8d4', '#565b70'], aqua: ['#ffe9ad', '#8fe3f5', '#f2cf82'], roofs: ['#8d87a8', '#c0b9d6', '#5c5678'], volcano: ['#4a3b42', '#ff8a2e', '#7a5a56'], orbit: ['#cfd3ff', '#8f7bff', '#7de8ff'], dimos: ['#fff4e4', '#ffd76e', '#e8a83a'] }).map(([id, list]) => [id, list.map(tone)])), DROP = tone('#9fd6ff'), GOLD = tone('#ffd83d'),
  LEVEL = [tone('#ffffff'), tone('#35c8ff'), tone('#ff9a1f'), tone('#ff3f8f')], HOT = [tone('#fff3b0'), tone('#ffb52e'), tone('#ff6a1f')],
  KISEL = [tone('#f5487c'), tone('#c9184f'), tone('#ff86ab')], HOTDOG = [...SAUCE, '#f0b765'].map(tone), CARROT = STRIPS.map(tone), FIZZ = ['#ffffff', '#8fc4ff', '#2f63e0', '#ffd23e'].map(tone), BEE = [tone('#ffc51f'), tone('#33253a'), tone('#fff1a8')], JAR = [tone('#ff5f87'), tone('#ffb03a'), tone('#a679ff'), tone('#ffffff'), tone('#d8f4ff')],
  PARTY = ['#ff4d6d', '#ffd23e', '#3ecbff', '#5fdc6a', '#b06bff', '#ff9a3d', '#ffffff'].map(tone), GLASS = [tone('#c9f2ff'), tone('#ffffff'), tone('#7fd8ff')],
  AIR = tone('#b4c4cf'), DRAFT = [tone('#6fc4e8'), tone('#a8b8c4')], ICE = [tone('#ffffff'), tone('#bfeaff'), tone('#86d2ff')], BELT = tone('#59c7d9'), JAM = [tone('#ff3d6e'), tone('#c9184f'), tone('#ff9a1f'), tone('#8f5bff')], FREE = [tone('#ffffff'), tone('#fff1a8'), tone('#8ef0c4')];

const particles = now => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { now }, vertexShader: `
  attribute vec4 p0,p1,p2,p3,p4; attribute vec3 p5; uniform float now; varying vec2 v; varying vec4 tone; varying vec2 kind; varying float lump;
  void main(){
    lump=p3.z>0.?1.+fract(p0.w*37.+p0.x)*6.:0.; float t=now-p0.w,k=t/p1.w; v=uv*2.-1.; kind=vec2(p4.x,k); if(t<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);tone=vec4(0.);return;}
    float g=max(p3.y,.01),slow=(1.-exp(-t*g))/g,shape=p4.x; vec3 p=p0.xyz+p1.xyz*slow-p5*(.5*p3.x*t*t),dir=p1.xyz*exp(-t*p3.y)-p5*(p3.x*t);
    if(shape==3.){float d=1.+t*1.6*p3.w/9.; p=p0.xyz+p1.xyz*slow+vec3(sin(t*2.3+p0.w*7.)*.25,-.5*p3.x*t*t/d,cos(t*1.9+p0.w*9.)*.25);}
    p+=p5*max(0.,p4.w-dot(p,p5)); float size=max(0.,p2.w+p3.z*sqrt(k)); if(shape!=4.&&shape!=0.) size*=1.-pow(k,shape==1.?2.2:4.);
    float glow=p4.y,fade=shape==0.?1.-k:shape==4.?(1.-k)*(1.-k):shape==1.?1.-k*k*.7:1.; float a=p3.w*t+p0.w*13.;
    if(shape==4.){
      // Обруч поперёк дороги гаснет, не долетев до камеры: иначе он на миг засветит всё окно
      if(abs(dot(p5,vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z)))>.6) fade*=smoothstep(2.5,5.,-(viewMatrix*vec4(p,1.)).z);
      tone=vec4(p2.rgb,fade);kind.y=p4.z;vec3 x=normalize(cross(p5,abs(p5.y)>.7?vec3(0.,0.,1.):vec3(0.,1.,0.))),y=cross(x,p5);vec4 q=viewMatrix*vec4(p+(x*position.x+y*position.y)*size*2.,1.);q.xyz*=.93;gl_Position=projectionMatrix*q;kind.x=4.+glow*.5;return;}
    if(shape==3.){size*=smoothstep(1.,3.5,distance(cameraPosition,p)); float b=a*.7+1.; vec3 x=vec3(cos(a),0.,sin(a)),y=vec3(sin(a)*sin(b),cos(b),-cos(a)*sin(b)); tone=vec4(p2.rgb*(.72+.36*abs(sin(b))),1.); gl_Position=projectionMatrix*viewMatrix*vec4(p+(x*position.x+y*position.y*p4.z)*size*2.,1.); kind.x=3.; return;}
    vec4 q=viewMatrix*vec4(p,1.); vec2 o=position.xy*size*2.;
    if(shape==5.){vec2 s=(viewMatrix*vec4(dir,0.)).xy; float l=length(s); s=l>.01?s/l:vec2(0.,1.); o=vec2(s.y,-s.x)*position.x*size*2.+s*position.y*(size*2.+l*p4.z);}
    else {float c=cos(a),s=sin(a); if(shape==2.) o=vec2(o.x*c-o.y*s,o.x*s+o.y*c);}
    // Чуть ближе к камере по лучу: дорога не режет пятно пополам, а на экране всё там же
    float near=1.-min(.4,size*1.1/max(.1,-q.z)); fade*=smoothstep(shape<2.?2.2:1.4,shape<2.?5.2:3.8,-q.z)*(shape==1.&&lump>0.?.85:1.); q.xyz*=near; q.xy+=o*near; fade*=smoothstep(150.,90.,-q.z); tone=vec4(p2.rgb,fade); kind.x=shape+glow*.5; gl_Position=projectionMatrix*q;
  }`, fragmentShader: `
  varying vec2 v; varying vec4 tone; varying vec2 kind; varying float lump;
  void main(){
    float shape=floor(kind.x+.01),glow=clamp((kind.x-shape)*2.,0.,1.),r=length(v),a; vec3 c=tone.rgb;
    if(shape<.5) a=pow(max(0.,1.-r),1.8);
    else if(shape<1.5){float b=lump>0.?.78+.13*abs(cos(atan(v.y,v.x)*2.5+lump))+.09*cos(atan(v.y,v.x)*2.+lump*2.7):1.; a=smoothstep(b,b-.09,r); c*=.86+.16*smoothstep(-.7,.6,v.y-v.x*.4);}
    else if(shape<2.5){float g=mod(atan(v.x,v.y)+.62832,1.25664)-.62832; vec2 q=r*vec2(cos(g),abs(sin(g))); float e=(q.y*.575+(q.x-1.)*.309)/.653; a=smoothstep(0.,-.05,e); c=mix(c*.86,mix(c,vec3(1.),.45*smoothstep(-.1,-.4,e)),smoothstep(-.05,-.1,e));}
    else if(shape<3.5) a=1.;
    else if(shape<4.5){a=1.-smoothstep(0.,kind.y,abs(r-1.+kind.y));}
    else {a=pow(max(0.,1.-abs(v.x)),.8)*smoothstep(1.,.5,abs(v.y)); c=mix(c,vec3(1.),smoothstep(.4,0.,abs(v.x))*.6);}
    a*=tone.a; if(a<.004) discard; gl_FragColor=vec4(c*a,a*(1.-glow*.92));
  }` });
// Следы шин: отрезок от m0 к m1 на своей высоте
const marks = now => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -10, uniforms: { now }, vertexShader: `
  attribute vec4 m0,m1,m2; attribute vec3 m3; uniform float now; varying vec2 v; varying vec4 tone;
  void main(){float t=now-m0.w,k=t/m1.w; v=uv*2.-1.; if(t<0.||k>=1.){gl_Position=vec4(2.,2.,2.,1.);tone=vec4(0.);return;}
  vec3 d=m1.xyz-m0.xyz,side=cross(m3,d); side/=max(length(side),.001); vec3 p=mix(m0.xyz,m1.xyz,position.y+.5)+side*position.x*m2.w; tone=vec4(m2.rgb,min(1.,(1.-k)*2.)); gl_Position=projectionMatrix*viewMatrix*vec4(p+m3*.045,1.);}`,
fragmentShader: 'varying vec2 v; varying vec4 tone; void main(){gl_FragColor=vec4(tone.rgb,tone.a*.5*smoothstep(1.,.6,abs(v.x)));}' });
// Язык огня: широкий у трубы, тонкий сзади. Слои рисуются по порядку: рыжий, жёлтый, белый
const flameShape = () => { const one = (r, l, paint) => put(new THREE.LatheGeometry([[.55, 0], [1, .16], [.86, .42], [.45, .75], [0, 1]].map(([x, y]) => new THREE.Vector2(x * r, y * l)), 10), { turn: [PI / 2, 0, 0], paint }); return join([one(.175, 1, '#ff7a14'), one(.13, .74, '#ffc02e'), one(.08, .5, '#fffbe0')]); };

const M = new THREE.Matrix4();

export class Fx {
  constructor(scene, { calm = false } = {}) {
    this.calm = calm; this.now = { value: 0 }; this.group = new THREE.Group(); scene.add(this.group); const plane = new THREE.PlaneGeometry(1, 1), strips = (size, names, material) => {
      const g = new THREE.InstancedBufferGeometry(); g.index = plane.index; g.setAttribute('position', plane.attributes.position); g.setAttribute('uv', plane.attributes.uv); g.instanceCount = size;
      const data = names.map((n, k) => { const w = k === names.length - 1 ? 3 : 4, a = new THREE.InstancedBufferAttribute(new Float32Array(size * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }); for (let i = 0; i < size; i++) data[0].array[i * 4 + 3] = -1e4; // не родилась. Последним всегда «вверх», оно из трёх чисел
      const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false; this.group.add(mesh); return { mesh, data, size, at: 0, fresh: 0 };
    };
    this.bits = strips(POOL, ['p0', 'p1', 'p2', 'p3', 'p4', 'p5'], particles(this.now)); this.bits.mesh.renderOrder = 6; this.trace = strips(MARKS, ['m0', 'm1', 'm2', 'm3'], marks(this.now)); this.trace.mesh.renderOrder = 1.1;
    this.flames = new THREE.InstancedMesh(flameShape(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .94, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }), 32); this.flames.frustumCulled = false; this.flames.renderOrder = 5; this.flames.count = 0; this.flames.visible = false; this.group.add(this.flames);
    // Чей огонь: у карта, спрятанного в этом окне, спрятан и огонь
    this.whose = new THREE.InstancedBufferAttribute(new Float32Array(32), 1); this.flames.geometry.setAttribute('whose', this.whose); this.shown = { value: new Float32Array(16).fill(1) };
    this.flames.material.onBeforeCompile = s => { s.uniforms.shown = this.shown; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float whose; uniform float shown[16];').replace('#include <begin_vertex>', 'vec3 transformed=position*shown[int(whose+.5)];along=clamp(position.z,0.,1.);').replace('attribute float whose;', 'varying float along; attribute float whose;');
      // Язык огня горячий у трубы, к концу рыжеет, синеет и тает
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float along;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat q_=smoothstep(.15,1.,along);diffuseColor.rgb=mix(diffuseColor.rgb*1.25+vec3(.12,.1,.06)*(1.-along),vec3(1.,.16,.05),q_*.75);diffuseColor.a*=1.-q_*q_;'); }; this.flames.material.customProgramCacheKey = () => 'vzhuh-flame2';
    // Где в этом окне стоит свой карт, там частиц нет: метку в трафарет ставит kart.js
    this.veiled = [this.bits.mesh.material, this.flames.material]; for (const m of this.veiled) Object.assign(m, { stencilWrite: true, stencilRef: 255, stencilFunc: THREE.NotEqualStencilFunc });
    this.cars = Array.from({ length: 16 }, () => ({ slip: 0, tread: 1, fire: 0, stars: 0, fizz: 0, flash: -9, on: false, x: new Float32Array(2), y: new Float32Array(2), z: new Float32Array(2) })); this.colors = []; this.p = {}; this.q = {}; this.floor = NONE; this.wait = 0; this.late = []; this.flying = new Map();
    this.F = [0, 0, -1]; this.R = [1, 0, 0]; this.N = [0, 1, 0]; this.V = [0, 0, 0]; // оси карта, у которого стоим, и его скорость
  }
  // Чьё окно рисуем: номер карта или −1. karts: виды картов, чтобы знать, кто в этом окне спрятан
  own(i, karts) { karts?.forEach((k, j) => { this.shown.value[j] = k.group.visible ? 1 : 0; }); for (const m of this.veiled) m.stencilRef = i < 0 ? 255 : i + 1; }
  tread(i, k) { this.cars[i].tread = k; } // во сколько раз колея этого карта уже обычной
  color(i, hex) { this.colors[i] = /^#[0-9a-f]{6}$/i.test(hex) ? tone(hex) : WHITE; }
  // Одна частица в мире, родится через this.wait секунд. fall: притяжение к полотну (против this.N), drag: сопротивление, grow: на сколько вырастет, turn: вращение, long: вытянутость, floor: ниже не падает
  add(shape, x, y, z, vx, vy, vz, life, size, c, glow = 0, fall = 0, drag = 0, grow = 0, turn = 0, long = 0, floor = NONE) {
    const { data } = this.bits, o = this.bits.at * 4, w = this.bits.at * 3, { N } = this; this.bits.at = (this.bits.at + 1) % POOL; this.bits.fresh++; let a = data[0].array;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = this.now.value + this.wait; a = data[1].array; a[o] = vx; a[o + 1] = vy; a[o + 2] = vz; a[o + 3] = life; a = data[2].array; a[o] = c[0]; a[o + 1] = c[1]; a[o + 2] = c[2]; a[o + 3] = size;
    a = data[3].array; a[o] = fall; a[o + 1] = drag; a[o + 2] = grow; a[o + 3] = turn; a = data[4].array; a[o] = shape; a[o + 1] = glow; a[o + 2] = long; a[o + 3] = floor; a = data[5].array; a[w] = N[0]; a[w + 1] = N[1]; a[w + 2] = N[2];
  }
  // То же в осях карта: место right, back, up и скорость right, back, up сверх его собственной, взятой в доле carry
  bit(shape, r, b, u, vr, vb, vu, carry, life, size, c, glow = 0, fall = 0, drag = 0, grow = 0, turn = 0, long = 0, floor = this.floor) {
    const { p, F, R: X, N, V } = this;
    this.add(shape, p.x + X[0] * r - F[0] * b + N[0] * u, p.y + X[1] * r - F[1] * b + N[1] * u, p.z + X[2] * r - F[2] * b + N[2] * u, V[0] * carry + X[0] * vr - F[0] * vb + N[0] * vu, V[1] * carry + X[1] * vr - F[1] * vb + N[1] * vu, V[2] * carry + X[2] * vr - F[2] * vb + N[2] * vu, life, size, c, glow, fall, drag, grow, turn, long, floor);
  }
  // Встать к карту: оси, скорость и высота дороги под ним. side: на сколько кузов довёрнут в заносе
  #stand(k, track, side = 0) {
    const lane = k.lane || 0, up = k.up || 0, p = track.place(k.s, k.d, up, this.p, lane), roll = p.roll || 0, sa = Math.sin(p.a), ca = Math.cos(p.a), sr = Math.sin(roll), cr = Math.cos(roll), l = 1 / Math.hypot(1, p.slope), { F, R: X, N, V } = this, v = k.v || 0, vy = k.air || k.fly ? k.vy || 0 : 0;
    N[0] = -ca * sr; N[1] = cr; N[2] = -sa * sr; const x0 = ca * cr, x1 = sr, x2 = sa * cr, f0 = sa * l, f1 = p.slope * l, f2 = -ca * l; let c = Math.cos(k.h || 0), s = Math.sin(k.h || 0);
    V[0] = (f0 * c + x0 * s) * v + N[0] * vy; V[1] = (f1 * c + x1 * s) * v + N[1] * vy; V[2] = (f2 * c + x2 * s) * v + N[2] * vy; c = Math.cos((k.h || 0) + side); s = Math.sin((k.h || 0) + side);
    F[0] = f0 * c + x0 * s; F[1] = f1 * c + x1 * s; F[2] = f2 * c + x2 * s; X[0] = x0 * c - f0 * s; X[1] = x1 * c - f1 * s; X[2] = x2 * c - f2 * s;
    this.high = up - track.ramp(k.s, lane); this.floor = !lane && track.deep?.(k.s) > .1 ? NONE : p.x * N[0] + p.y * N[1] + p.z * N[2] - this.high + .03; return p;
  }
  // Встать в точке мира, без карта: вверх это вверх полотна, если дана наклонённая точка
  #rest(p) { const r = p.roll || 0, { F, R: X, N, V } = this, a = p.a || 0; F[0] = Math.sin(a); F[1] = 0; F[2] = -Math.cos(a); X[0] = Math.cos(a) * Math.cos(r); X[1] = Math.sin(r); X[2] = Math.sin(a) * Math.cos(r); N[0] = -Math.cos(a) * Math.sin(r); N[1] = Math.cos(r); N[2] = -Math.sin(a) * Math.sin(r); V.fill(0); this.high = 0; this.floor = p.x * N[0] + p.y * N[1] + p.z * N[2] + .03; if (p !== this.p) Object.assign(this.p, p); }
  #flame(i, s, wide, long, turn) { // язык огня у трубы, смотрит назад
    const { p, F, R: X, N } = this, c = Math.cos(turn), q = Math.sin(turn), b = EXHAUST.back, u = EXHAUST.up - .06, x = [], z = []; for (let j = 0; j < 3; j++) { x[j] = X[j] * c + F[j] * q; z[j] = -F[j] * c + X[j] * q - N[j] * .1; }
    M.set(x[0] * wide, N[0] * wide, z[0] * long, p.x + X[0] * s - F[0] * b + N[0] * u, x[1] * wide, N[1] * wide, z[1] * long, p.y + X[1] * s - F[1] * b + N[1] * u, x[2] * wide, N[2] * wide, z[2] * long, p.z + X[2] * s - F[2] * b + N[2] * u, 0, 0, 0, 1); this.flames.setMatrixAt(i, M); this.flames.instanceMatrix.needsUpdate = true;
  }

  // race: null, когда ехать уже некому (пьедестал): тогда только долетает то, что летит
  update(race, track, dt, time) {
    this.now.value += dt; const now = this.now.value, many = rate => { const n = rate * dt * (this.calm ? .55 : 1); return Math.floor(n) + (R() < n % 1 ? 1 : 0); }, soil = VERGE[track.id] ?? GRASS; let fire = 0;
    race?.karts.forEach((c, i) => {
      const me = this.cars[i]; if (!me) return; me.slip = slip(me.slip, c, dt); const p = this.#stand(c, track, me.slip), fast = clamp(c.v / KART.top), ground = !c.air && !c.fly, lane = c.lane || 0, out = .72 * me.tread; // out: где колея, у велосипеда она одна
      // Огонь из труб: короткий, низкий, вытягивается сразу, гаснет плавно. Клубы мельче и ложатся на дорогу
      me.fire += ((c.boost > 0 ? 1 : 0) - me.fire) * (1 - Math.exp(-dt * (c.boost > 0 ? 22 : 9)));
      if (me.fire > .03) for (const s of [-1, 1]) {
        const flick = this.calm ? 1 : 1 + .16 * Math.sin(time * 71 + s * 2 + i) + .1 * Math.sin(time * 113 + i * 3), k = me.fire * (1 + .25 * clamp(c.boost)); this.whose.array[fire] = i; if (fire < 32) this.#flame(fire++, s * EXHAUST.side, .65 + .3 * k, .9 * k * flick, s * .14);
        for (let n = many(16); n > 0; n--) this.bit(PUFF, s * (EXHAUST.side + .04), EXHAUST.back + .7, .3, s * R() * 1.2 + wide(), 0, -.3 + R() * .5, .55, .2 + R() * .14, .09, HOT[1 + (R() * 2 | 0)], .85, 0, 2, .08);
        for (let n = many(6); n > 0; n--) this.bit(SOFT, s * EXHAUST.side, EXHAUST.back + .4, .3, 0, 0, 0, .92, .14, .32, HOT[1], .9, 0, 0, .1);
      }
      // Редбул: пока несут крылышки, за картом пузырьки и пёрышки
      if (me.fizz > 0) { me.fizz -= dt; for (let n = many(30); n > 0; n--) this.bit(PUFF, wide() * 2.4, 1 + R() * .4, .7 + R() * 1.1, wide(), 0, .8 + R() * 1.4, .7, .4 + R() * .25, .035 + R() * .05, FIZZ[R() * 2 | 0], .35, -2, 1);
        for (let n = many(9); n > 0; n--) this.bit(LEAF, (R() < .5 ? -1 : 1) * (1 + R() * .7), .9, 1.4 + R() * .6, wide() * 2, 0, .6 + R(), .8, .7, .05, WHITE, 0, 3, 1, 0, 5, 2.2); }
      // Искры заноса из-под задних колёс: чем выше уровень, тем гуще и дальше. Летят наружу и низко
      const level = c.drift ? c.level || 0 : 0, tint = LEVEL[level];
      if (c.drift && ground && c.v > 3) for (const s of [-1, 1]) {
        const b = WHEELS[2][1] + .3;
        if (level) {
          for (let n = many(26 + level * 16); n > 0; n--) this.bit(STREAK, s * out, b, .07, s * (1.2 + R() * 3.6) - c.drift * 1.2, .8, 1 + R() * (1.3 + level * .5), .5 + R() * .3, .22 + R() * .2, .045 + level * .008, tint, .45, 13, 1, 0, 0, .03 + level * .005);
          for (let n = many(18); n > 0; n--) this.bit(SOFT, s * out, b, .12, 0, 0, 0, .97, .1, .24 + level * .04, tint, .6, 0, 0, .08);
          if (level > 1) for (let n = many(level * 4); n > 0; n--) this.bit(STAR, s * (out + .03), b, .07, s * (1 + R() * 2.5), 1, 1.5 + R() * 1.4, .55, .4, .09 + level * .015, tint, .3, 9, 1, 0, 6);
        }
        for (let n = many(level ? 5 : 11); n > 0; n--) this.bit(PUFF, s * out + wide() * .2, b, .1, s * R() * 1.6, .4, .3 + R() * .5, .3, .32 + R() * .2, .08, SMOKE, 0, 0, 2.5, .16);
      }
      // Обочина: трава и земля из-под колёс
      if (c.rough && ground && c.v > 3) for (const s of [-1, 1]) {
        for (let n = many(8 * fast + 2); n > 0; n--) this.bit(PUFF, s * out, .95, .1, s * R() * 2, .3, .4 + R() * .6, .3, .42 + R() * .25, .1, DUST, 0, 0, 2.2, .2);
        for (let n = many(20 * fast); n > 0; n--) this.bit(LEAF, s * out, .95, .06, s * (.3 + R() * 2.2), .4, 1.4 + R() * 2, .5, .4 + R() * .2, .045, soil[R() * 3 | 0], 0, 14, 1, 0, 9, 2.2);
      }
      // Мокрый роняет капли, веник поднимает пыль, под вареньем капает
      if (c.wet > 0) for (let n = many(18); n > 0; n--) this.bit(PUFF, wide() * 1.7, wide() * 1.6, .06, wide() * 3, 0, 1 + R() * 1.4, .8, .28, .04, DROP, .2, 12);
      if (c.broom > 0) for (let n = many(32); n > 0; n--) { const s = wide() * 2.6; this.bit(R() < .4 ? LEAF : PUFF, s, 2.1, .1, s * 1.8, 0, .6 + R() * 1.2, .4, .45, R() < .4 ? .07 : .1, DUST, 0, 2, 2, .13, 7, 2.5); }
      if (c.jam > 0) for (let n = many(12); n > 0; n--) this.bit(PUFF, wide() * 1.5, .5 + R() * .6, .5 + R() * .6, wide() * 2, 0, .6 + R(), .85, .42, .06, JAM[R() * 4 | 0], 0, 14);
      const zone = ground && c.v > 6 ? track.zone?.(c.s, lane) : null;
      if (zone === 'ice') for (const s of [-1, 1]) for (let n = many(12 * fast + (c.drift ? 20 : 0)); n > 0; n--) this.bit(R() < .6 ? LEAF : PUFF, s * out, .9, .06, s * R() * 2.6, 0, 1 + R() * 1.8, .55, .35 + R() * .2, .05, ICE[R() * 3 | 0], .15, 11, 1, 0, 9, 1.4);
      // Труба: из-под колёс светлые штрихи по стенке, видно, что едешь по кругу
      if (zone === 'tube' && c.human) for (const s of [-1, 1]) for (let n = many(16 * fast); n > 0; n--) this.bit(STREAK, s * .74, .9, .08, s * R(), 0, .3 + R() * .5, .45, .22, .035, this.colors[i] ?? WHITE, .6, 2, 0, 0, 0, .05);
      // Летит с трамплина: два белых шлейфа по бокам, в трюке звёзды вокруг. На крыле ленточки с его концов
      if (c.leap && c.air && !c.fly) for (const s of [-1, 1]) for (let n = many(18); n > 0; n--) this.bit(PUFF, s * out, .9, .2, s * .6, 0, 0, .3, .28, .08, SMOKE, 0, 0, 1, .1);
      if (c.fly) for (const s of [-1, 1]) for (let n = many(44); n > 0; n--) this.bit(STREAK, s * 2.3, .8, 2.35 - s * (c.steer || 0) * .8, 0, 0, 0, .12, .42, .05, n % 2 ? WHITE : this.colors[i] ?? WHITE, .55, 0, 0, 0, 0, .1, NONE);
      if (c.trick > 0) for (let n = many(26); n > 0; n--) { const a = R() * PI * 2; this.bit(STAR, Math.cos(a) * 1.5, wide(), .9 + Math.sin(a) * 1.3, Math.cos(a) * 2, 0, Math.sin(a) * 2, .75, .4, .12, PARTY[R() * 6 | 0], .25, 2, 1, 0, 7); }
      if (c.human && !c.gone && c.finished === null) this.#wind(race, track, c, fast, zone, many);
      // Закрутило: над головой хоровод звёзд
      if (c.spin > 0) { me.stars += dt; const step = .05; while (me.stars > step) { me.stars -= step; for (let q = 0; q < 3; q++) { const a = now * 6.5 + q * PI * 2 / 3; this.bit(STAR, Math.cos(a) * .78, Math.sin(a) * .78, 2.2 + Math.sin(a * 2) * .07, 0, 0, 0, 1, .15, .16, GOLD, .15, 0, 0, 0, 2, 0, NONE); } } } else me.stars = 0;
      this.#trace(me, c, track, ground, now);
    });
    if (race) this.#juice(race, track, many);
    for (let i = this.late.length - 1; i >= 0; i--) if (now >= this.late[i].at) { const [o] = this.late.splice(i, 1), c = race?.karts[o.i]; if (!c) continue; this.#stand(c, track); this.#burst(22, PUFF, JAM, { up: 1, speed: 6, rise: 4, carry: .97, size: .15, life: .6, fall: 15 }); this.#ring(JAM[0], .4, 2.6, .35, .28, .3, .3, 1); }
    this.flames.count = fire; if (fire) this.whose.needsUpdate = true; this.flames.visible = fire > 0;
    for (const s of [this.bits, this.trace]) if (s.fresh) { // на видеокарту уходит только новое
      const n = Math.min(s.fresh, s.size), from = s.at - n; for (const a of s.data) { const w = a.itemSize; a.needsUpdate = true; if (n === s.size) continue; a.addUpdateRange(Math.max(0, from) * w, (s.at - Math.max(0, from)) * w); if (from < 0) a.addUpdateRange((s.size + from) * w, -from * w); }
      s.fresh = 0;
    }
  }
  // Ветер у карта человека: полосы стоят в воздухе по сторонам, а карт несётся сквозь них. В потоке за передним картом закручены к нему, в полёте со всех сторон
  #wind(race, track, c, fast, zone, many) {
    const fly = !!c.fly, tube = zone === 'tube', none = NONE;
    for (let n = many(Math.max(0, fast - .55) * 18 + (c.boost > 0 ? 24 : 0) + (fly ? 34 : 0)); n > 0; n--) {
      const s = R() < .5 ? -1 : 1, ahead = 10 + R() * 22, a = R() * PI * 2, k = tube ? 3 + R() * 2 : 5 + R() * 4; // в трубе и в полёте кольцом вокруг пути
      const r = fly || tube ? Math.cos(a) * k : s * (3.4 + R() * 6), u = tube ? 6 + Math.sin(a) * k : fly ? 1 + Math.sin(a) * k * .8 : .4 + R() * 3.4; if (tube && u < 3 && Math.abs(r) < 2.6) continue;
      this.bit(STREAK, r, -ahead, u, 0, -3, 0, 0, .4 + R() * .25, .032, AIR, 1, 0, 0, 0, 0, .8 + R() * .7, none);
    }
    if (zone === 'belt') for (let n = many(22); n > 0; n--) this.bit(STREAK, wide() * 11, -5 - R() * 16, .12, 0, 0, 0, 1.25, .35, .05, BELT, .9, 0, 0, 0, 0, .06, none);
    if (!(c.draft > .04) || fly) return; const lane = c.lane || 0; let front = null, near = 26; for (const o of race.karts) { const gap = o.s - c.s; if (o !== c && (o.lane || 0) === lane && gap > 1 && gap < near && Math.abs(o.d - c.d) < 4.5) { near = gap; front = o; } }
    if (front) for (let n = many(34 + 70 * c.draft); n > 0; n--) { // начинаются впереди карта, поэтому его не закрывают
      const a = R() * PI * 2, k = R(), r = 1.25 - .25 * k, ahead = mix(2, near - 1, k); this.bit(STREAK, Math.cos(a) * r + (front.d - c.d) * ahead / near, -ahead, .95 + Math.sin(a) * r * .8, -Math.sin(a) * 2, 0, Math.cos(a) * 2, .62, .24, .045, DRAFT[R() * 2 | 0], .8, 0, 0, 0, 0, .06 + .05 * c.draft, none); }
  }
  // То, что летит: с киселя капает, упал и шлёпнулся; за хот-догом полоски морковки, за пчелой пыльца
  #juice(race, track, many) {
    if (!race.things.length) { this.flying.clear(); return; }
    for (const o of race.things) {
      const lane = o.lane || 0, ramp = track.ramp(o.s, lane), up = (o.up || 0) - ramp, was = this.flying.get(o.id); if (o.kind === 'kisel' && up <= .2 && was) { this.flying.delete(o.id); this.#rest(track.place(o.s, o.d, ramp, this.p, lane)); this.#splat(); }
      const tint = o.kind === 'kisel' ? up > .2 && KISEL : { tomato: CARROT, bee: BEE }[o.kind]; if (!tint) continue; if (o.kind === 'kisel') this.flying.set(o.id, true);
      const n = many(o.kind === 'bee' ? 10 : 18); if (n) { this.#rest(track.place(o.s, o.d, o.kind === 'bee' ? beeUp(o, race) : o.up || 0, this.p, lane)); this.floor -= up; for (let i = 0; i < n; i++) if (o.kind === 'tomato') this.bit(LEAF, wide(), wide(), .6 + wide() * .4, wide() * 4, wide() * 4, 1.4 + R() * 2, 0, .55, .026, tint[R() * 4 | 0], 0, 12, 1, 0, 9, 8); else this.bit(PUFF, wide() * .6, wide() * .6, .4 + wide() * .5, wide() * 3, wide() * 3, 1 + R() * 1.6, 0, .45, .07, tint[R() * 2 | 0], 0, 12); }
    }
  }
  #splat() {
    this.#burst(26, PUFF, KISEL, { up: .3, speed: 7, rise: 5, size: .15, life: .65, fall: 16 }); this.#ring(KISEL[0], .6, 3.4, .35, .25, .1, .1);
    for (let i = 0; i < 6; i++) { const a = i * 2.4, k = 1.7 + R() * 1.1; this.bit(RING, Math.cos(a) * k, Math.sin(a) * k, .03, 0, 0, 0, 0, .9, .15 + R() * .2, KISEL[i % 2], 0, 0, 0, .1, 0, 1); }
  }
  // Следы двух задних колёс, пока занос, обочина или закрутило, а за рывком человека горящие
  #trace(me, c, track, ground, now) {
    const on = ground && c.v > 4 && (c.drift || c.rough || c.spin > 0 || c.boost > 0 && c.human), hot = c.boost > 0 && !c.drift && !c.rough; if (!on) { me.on = false; return; }
    const { p, F, R: X, N } = this, u = .03 - this.high;
    for (let j = 0; j < 2; j++) {
      const r = (j ? .63 : -.63) * me.tread, b = .62, x = p.x + X[0] * r - F[0] * b + N[0] * u, y = p.y + X[1] * r - F[1] * b + N[1] * u, z = p.z + X[2] * r - F[2] * b + N[2] * u; // колесо сзади, на подъёме ниже
      if (!me.on) { me.x[j] = x; me.y[j] = y; me.z[j] = z; continue; }
      const far = Math.hypot(x - me.x[j], y - me.y[j], z - me.z[j]); if (far < (hot ? 1.3 : .6)) continue;
      if (far < 6) {
        const { data } = this.trace, o = this.trace.at * 4, w = this.trace.at * 3, ink = c.rough ? (VERGE[track.id] ?? GRASS)[2] : null, l = hot ? HOT[2] : LEVEL[c.level || 0], k = hot ? .9 : c.level && !ink ? .4 : 0; this.trace.at = (this.trace.at + 1) % MARKS; this.trace.fresh++;
        let a = data[0].array; a[o] = me.x[j]; a[o + 1] = me.y[j]; a[o + 2] = me.z[j]; a[o + 3] = now; a = data[1].array; a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = hot ? .7 : 2.4; a = data[2].array;
        for (let q = 0; q < 3; q++) a[o + q] = ink ? ink[q] * .8 : mix(.13, l[q], k); a[o + 3] = .28; a = data[3].array; a[w] = N[0]; a[w + 1] = N[1]; a[w + 2] = N[2];
      }
      me.x[j] = x; me.y[j] = y; me.z[j] = z;
    }
    me.on = true;
  }

  /* ---------- события ---------- */
  #burst(n, shape, tones, { up = 1, back = 0, speed = 5, rise = 5, carry = .6, life = .7, size = .12, glow = 0, fall = 14, drag = 1, grow = 0, turn = 8, long = 1.4, spread = .3 } = {}) {
    if (this.calm) n = Math.ceil(n * .6);
    for (let i = 0; i < n; i++) { const a = R() * PI * 2, k = speed * (.35 + R() * .65); this.bit(shape, Math.cos(a) * spread, back + Math.sin(a) * spread, up, Math.cos(a) * k, Math.sin(a) * k, rise * (.3 + R() * .8), carry, life * (.65 + R() * .5), size * (.65 + R() * .7), tones[i % tones.length], glow, fall, drag, grow, turn * (R() < .5 ? -1 : 1), long); }
  }
  #ring(c, from, to, life, thin, glow = .5, up = .06, carry = .8) { this.bit(RING, 0, 0, up, 0, 0, 0, carry, life, from, c, glow, 0, 0, to - from, 0, thin, NONE); }
  // Обруч поперёк пути: впереди на ahead метров, карт пролетает сквозь него
  #hoop(c, from, to, life, thin, { ahead = 0, up = 1, carry = 1, glow = .6 } = {}) { const { N, F } = this, n = [...N]; const { p } = this; for (let i = 0; i < 3; i++) N[i] = F[i]; this.add(RING, p.x + F[0] * ahead + n[0] * up, p.y + F[1] * ahead + n[1] * up, p.z + F[2] * ahead + n[2] * up, this.V[0] * carry, this.V[1] * carry, this.V[2] * carry, life, from, c, glow, 0, 0, to - from, 0, thin); for (let i = 0; i < 3; i++) N[i] = n[i]; }
  on(e, race, track) {
    const c = race.karts[e.i]; if (!c) return; this.#stand(c, track, this.cars[e.i]?.slip ?? 0); const level = LEVEL[clamp(e.level || 0, 0, 3)], mine = this.colors[e.i] ?? WHITE;
    const side = e.dir === 'left' || e.dir === -1 ? -1 : 1; switch (e.type) {
      case 'hop': this.#burst(7, PUFF, [SMOKE], { up: .1, speed: 2.4, rise: .6, size: .11, grow: .14, fall: 0, life: .35, spread: .7, carry: .5 }); break;
      case 'land': case 'touchdown': { const k = e.type === 'touchdown' ? 1 : clamp(e.power ?? .5, .2, 1); this.#ring(SMOKE, .8, 1.6 + k * 2, .4, .25, 0); this.#burst(8 + 12 * k, PUFF, [SMOKE, DUST], { up: .12, speed: 3 + 4 * k, rise: .8, size: .13, grow: .22, fall: 0, drag: 2.5, life: .45, spread: .9, carry: .5 }); if (e.type === 'touchdown') this.#burst(12, STAR, [mine, WHITE, GOLD], { up: .3, back: .6, speed: 6, rise: 3, size: .15, life: .55, glow: .2, spread: 1 }); break; }
      case 'spark': for (const s of [-1, 1]) for (let i = 0; i < 12; i++) this.bit(STREAK, s * .7, .9, .1, s * R() * 5, wide() * 4, 1 + R() * 2.4, .75, .35, .05, level, .7, 12, 1, 0, 0, .045); this.#ring(level, .4, 1.9, .35, .2, .6, .1, 1); break;
      // Рывок: хлопок из труб, кольцо и огненный сноп назад, всё низко
      case 'launch': case 'boost': {
        const car = this.cars[e.i], big = e.why === 'pad' || e.why === 'magnet' || e.why === 'ring' ? .75 : e.why === 'drift' ? .6 + .2 * (e.level || 1) : 1, t = e.why === 'drift' ? [level, WHITE] : e.why === 'draft' ? [DRAFT[0], WHITE] : e.why === 'trick' || e.why === 'shaken' || e.why === 'ring' ? [GOLD, WHITE] : e.why === 'pepper' ? [FIZZ[1], WHITE, FIZZ[3]] : HOT;
        if (c.fly) break; this.#ring(t[0], .5, 3 * big, .4, .18, .6, .15); this.#burst(22 * big | 0, STREAK, t, { up: .3, back: 1.4, speed: 6, rise: 1.6, carry: .4, life: .4, size: .06, glow: .7, fall: 5, long: .05 }); this.#burst(6 * big | 0, PUFF, [HOT[1], HOT[2], SMOKE], { up: .2, back: 1.6, speed: 4, rise: .7, carry: .3, life: .35, size: .13, grow: .2, fall: 0, glow: .3 });
        if (car && !this.calm && this.now.value - car.flash > .4) { car.flash = this.now.value; this.bit(SOFT, 0, 1.6, .4, 0, 0, 0, .8, .14, 1.1 * big, t[0], .7); } break;
      }
      case 'draft': this.#ring(DRAFT[0], .6, 3.2, .45, .14, .7, .3, 1); this.#burst(14, STREAK, DRAFT, { up: .9, back: -2, speed: 3, rise: 1, carry: 1.15, life: .4, size: .055, glow: .8, fall: 0, long: .05, spread: 1.3 }); break;
      // Трюк: кольцо и звёзды, каждый следующий больше и другого цвета
      case 'trick': { const n = Math.min(e.n || 1, 4), t = PARTY[(n + 1) % 6]; this.#ring(t, .6, 2.4 + n * .5, .4, .2, .5, .7, 1); this.#ring(WHITE, .3, 1.6 + n * .5, .3, .12, .5, .7, 1); this.#burst(8 + n * 4, STAR, [t, GOLD, WHITE], { up: .8, speed: 6.5, rise: 3, carry: .95, size: .17 + n * .02, life: .55, glow: .2, fall: 4, spread: 1 }); break; }
      case 'step': this.#burst(6, STAR, FREE, { up: 1.5, speed: 3.5, rise: 3, carry: .95, size: .13, life: .4, glow: .3, fall: 6, spread: .8 }); break;
      // Сбил дебафф: он разлетается, от карта светлое кольцо
      case 'shaken': { const t = { jam: JAM, rain: [DROP, WHITE], magnet: [LEVEL[1], PARTY[0]] }[e.why] ?? [GOLD, WHITE]; this.#burst(22, e.why === 'jam' || e.why === 'rain' ? PUFF : STAR, t, { up: 1, speed: 8, rise: 4, carry: .95, size: .15, life: .55, fall: 12, spread: .8 }); this.#burst(12, STREAK, FREE, { up: .9, speed: 8, rise: 3, carry: .95, size: .055, life: .35, glow: .8, fall: 0, long: .05, spread: .8 });
        this.#ring(FREE[1], .5, 3.6, .4, .2, .6, .3, 1); break; }
      // Толчок: пыль из-под колёс в другую сторону и дуга ветра
      case 'shove': for (let i = 0; i < 12; i++) this.bit(PUFF, -side * .85, wide() * 1.8, .12 - this.high, -side * (2 + R() * 4), 0, .4 + R() * .8, .6, .35 + R() * .15, .12, i % 2 ? SMOKE : DUST, 0, 0, 2.5, .2);
        for (let i = 0; i < 9; i++) this.bit(STREAK, -side * (.9 + R() * .5), wide() * 2, .3 + R() * 1.1, -side * 6, 0, 0, 1, .22, .05, WHITE, .5, 0, 0, 0, 0, .04); break;
      case 'shoved': { const o = race.karts[e.by], s = o ? Math.sign(o.d - c.d) || 1 : 1; for (let i = 0; i < 12; i++) this.bit(i % 3 ? STAR : PUFF, s * .95, wide(), .7, -s * R() * 6 + wide() * 3, wide() * 3, 2 + R() * 2.4, 1, .45, .16, i % 2 ? GOLD : WHITE, .15, 9, 0, 0, 7); this.#ring(GOLD, .3, 2, .3, .25, .5, .4, .95); break; }
      case 'jam': this.#jam(c, race.karts[e.by], track); break;
      case 'spring': this.#ring(GOLD, 1.2, 4.6, .4, .5, 0); this.#burst(14, STAR, [GOLD, WHITE], { up: .2, back: .4, speed: 5, rise: 5, size: .16, life: .55, glow: .25 }); break;
      case 'jump': this.#burst(9, STAR, [GOLD, WHITE], { up: .2, back: .8, speed: 3, rise: 2, size: .12, life: .45, glow: .2 }); break;
      // Раскрыл крыло: обруч его цвета и лоскутки в стороны
      case 'glide': this.#hoop(WHITE, .6, 3.4, .45, .12, { up: 1.6, carry: .9 }); this.#hoop(mine, .4, 2.6, .5, .2, { up: 1.6, carry: .95, glow: .3 }); this.#burst(20, LEAF, [mine, WHITE, GOLD], { up: 2.1, speed: 7, rise: 3, carry: .85, size: .12, life: .8, fall: 6, spread: 1.6 }); break;
      // Пролетел кольцо: золотой обруч раскрывается вокруг, звёзды от него
      case 'ring': { const n = clamp(e.n || 1, 1, 4); this.#hoop(GOLD, 1.9, 3.7 + n * .25, .42, .13, { carry: .97, glow: .35 }); this.#hoop(WHITE, 1.4, 2.9, .3, .07, { carry: .99, glow: .3 }); for (let i = 0; i < (this.calm ? 12 : 22); i++) { const a = i / 11 * PI, k = 4 + R() * 4; this.bit(i % 3 ? STAR : STREAK, Math.cos(a) * 2.4, 0, 1 + Math.sin(a) * 2.4, Math.cos(a) * k, wide() * 3, Math.sin(a) * k, .55, .5 + R() * .2, i % 3 ? .19 : .06, i % 2 ? GOLD : HOT[0], .4, 3, 1, 0, 7, i % 3 ? 0 : .05, NONE); } break; }
      // Въехал в трубу или выехал: светлый обруч навстречу
      case 'tube': if (!c.human) break; for (let i = 0; i < 2; i++) { this.wait = i * .09; this.#hoop(i ? mine : WHITE, 3.2, 6, .4, .06, { ahead: 9, up: 3.4, carry: .2, glow: .8 }); } this.wait = 0; break;
      // Съехал на срезку: золотые штрихи по бокам
      case 'fork': if (!c.human || !e.lane) break; for (const s of [-1, 1]) for (let i = 0; i < 10; i++) this.bit(STREAK, s * (1.6 + R() * 1.6), -2 - R() * 9, .2 + R() * .8, 0, 0, .4, .35, .4, .055, i % 2 ? GOLD : WHITE, .7, 0, 0, 0, 0, .06); this.#ring(GOLD, .6, 3.2, .4, .16, .5, .1, .9); break;
      case 'box': this.#burst(16, LEAF, JAR, { up: .95, back: -.8, speed: 5.5, rise: 4.5, carry: .75, size: .11, life: .65, long: 1.1 }); this.#burst(8, STAR, [GOLD, WHITE], { up: 1, back: -.8, speed: 5, rise: 3, carry: .85, size: .15, life: .5, glow: .2, fall: 7 }); this.#ring(JAR[1], .4, 1.8, .3, .2, .6, .4, .9); break;
      case 'hit': this.#hit(e.why); break;
      case 'wipe': this.#wipe(e, track); break;
      case 'block': this.#burst(20, LEAF, GLASS, { up: 1, speed: 6, rise: 4, carry: .8, size: .12, life: .7, long: 1.2, spread: 1.2 }); this.#burst(9, STAR, [GLASS[2], WHITE], { up: 1.2, speed: 6, rise: 3, carry: .9, size: .15, glow: .3, fall: 5, life: .5, spread: 1 }); this.#ring(GLASS[2], 1, 3, .45, .16, .5, .4, 1); break;
      case 'wall': { const s = Math.sign(c.d) || 1, k = clamp(e.power ?? .5, .15, 1); for (let i = 0; i < 6 + 14 * k; i++) this.bit(STREAK, s * .9, wide() * 1.4, .4, -s * R() * (3 + 2 * k), wide() * 5, 1 + R() * 3, .6, .35, .045, HOT[i % 2], .7, 14, 1, 0, 0, .04); this.#burst(3 + 6 * k, STAR, [GOLD, WHITE], { up: .6, speed: 3.5, rise: 2.4, carry: .6, size: .14, life: .45, spread: .9 });
        this.bit(SOFT, s, 0, .5, 0, 0, 0, .5, .14, .6 * k + .3, HOT[0], .6); break; }
      case 'bump': { const o = race.karts[e.j], k = clamp(e.power ?? .4, .2, 1); if (o) { const { x, y, z } = this.p, q = track.place(o.s, o.d, o.up || 0, this.q, o.lane || 0); this.p.x = (q.x + x) / 2; this.p.y = (q.y + y) / 2; this.p.z = (q.z + z) / 2; } this.#burst(5 + 7 * k, STAR, [GOLD, WHITE], { up: .7, speed: 3.5, rise: 2.4, carry: .9, size: .15, life: .45, fall: 8, spread: .1 }); break; }
      case 'rain': this.#burst(16, PUFF, [DROP], { up: 1.4, speed: 3.5, rise: 3, carry: .95, size: .06, life: .5, glow: .15 }); break;
      case 'use': if (e.item === 'pepper') { if (this.cars[e.i]) this.cars[e.i].fizz = ITEMS.pepper.boost; this.#burst(24, PUFF, FIZZ, { up: 2.2, speed: 3.4, rise: 5, carry: .95, size: .075, life: .55, glow: .2, fall: 13 }); this.#ring(FIZZ[1], .5, 3, .4, .16, .5, .4, 1); } else if (e.item === 'lid') this.#ring(GLASS[2], .6, 2.2, .4, .2, .5, .3, 1); else if (e.item === 'jam') this.#burst(20, PUFF, JAM, { up: 1.3, speed: 4, rise: 7, carry: .95, size: .14, life: .55 }); else this.#burst(6, PUFF, [SMOKE], { up: .7, back: e.back ? 1 : -1, speed: 2.5, rise: 1.2, carry: .85, size: .13, grow: .16, fall: 0, life: .3 }); break;
      case 'finish': for (const far of c.human ? [10, 28] : [10]) this.confetti(this.p.x + this.F[0] * far, this.p.y, this.p.z + this.F[2] * far, far > 10 ? 80 : c.human ? 110 : 26); break;
    }
  }
  #hit(why) {
    const juice = { kisel: KISEL, tomato: HOTDOG, bee: BEE }[why];
    if (why === 'tomato') this.#burst(34, LEAF, CARROT, { up: 1.1, speed: 7.5, rise: 6.5, carry: .6, size: .024, life: 1.1, fall: 13, turn: 10, long: 9, spread: .6 }); // морковка во все стороны
    if (juice) { this.#burst(why === 'bee' ? 14 : 26, PUFF, juice, { up: .5, speed: 6.5, rise: 4.6, carry: .45, size: .15, life: .75, fall: 15, spread: .7 }); if (why !== 'bee') { for (let i = 0; i < 7; i++) { const a = i * 2.4, r = .5 + i * .22; this.bit(RING, Math.cos(a) * r, Math.sin(a) * r, .05 - this.high, 0, 0, 0, 0, why === 'kisel' ? .45 : 2.2, .3 + R() * .25, juice[i % 2], 0, 0, 0, .1, 0, 1); } this.#ring(juice[0], .5, 3, .4, .3, .1); } }
    else this.#burst(10, PUFF, [SMOKE, DUST], { up: .4, speed: 5, rise: 1.4, size: .16, grow: .2, fall: 0, life: .5, spread: .8 });
    this.#burst(12, STAR, [GOLD, WHITE, BEE[0]], { up: 1, speed: 7, rise: 3.4, carry: .5, size: .2, life: .65, glow: .15, fall: 9, spread: .9 });
  }
  // Лужу стёрли без удара (неуязвимый, крученый, доехавший): брызги там, где она лежала, летят вслед за картом
  #wipe({ s, d, lane }, track) { const { V } = this, v = [...V]; this.#rest(track.place(s, d, track.ramp(s, lane), this.p, lane)); v.forEach((a, i) => { V[i] = a; }); this.#burst(20, PUFF, KISEL, { up: .3, speed: 6, rise: 4.5, carry: .35, size: .15, life: .55, fall: 16 }); this.#ring(KISEL[0], .6, 3, .3, .25, .1, .1, .2); }
  // Варенье: от хозяина к жертве летят капли дугой и там шлёпаются
  #jam(c, from, track) {
    const time = .42, fall = 16, near = from && Math.abs(from.s - c.s) < 90; this.late.push({ i: c.i, at: this.now.value + (near ? time : 0) }); if (!near) return;
    const a = track.place(from.s, from.d, (from.up || 0) + 1.2, {}, from.lane || 0), { p, V } = this, b = { x: p.x + V[0] * time, y: p.y + V[1] * time + .9, z: p.z + V[2] * time }; this.N[0] = this.N[2] = 0; this.N[1] = 1; // летят в мире, вниз это вниз
    for (let i = 0; i < (this.calm ? 8 : 16); i++) { this.wait = i * .006; const x = a.x + wide() * .8, z = a.z + wide() * .8, k = time * (.85 + R() * .2); this.add(PUFF, x, a.y, z, (b.x + wide() * 1.6 - x) / k, (b.y - a.y) / k + fall * k / 2, (b.z + wide() * 1.6 - z) / k, k, .15 + R() * .11, JAM[i % 4], .1, fall); }
    this.wait = 0;
  }
  // Конфетти: столб бумажек над местом. Пригодится и на пьедестале
  confetti(x, y, z, n = 90) {
    if (this.calm) n = Math.ceil(n * .6); this.N[0] = this.N[2] = 0; this.N[1] = 1;
    for (let i = 0; i < n; i++) { const a = R() * PI * 2, r = R() * 6; this.add(LEAF, x + Math.cos(a) * r, y + 1 + R() * 2, z + Math.sin(a) * r, Math.cos(a) * 3, 6 + R() * 8, Math.sin(a) * 3, 3.2 + R() * 1.4, .1 + R() * .06, PARTY[i % 7], 0, 5, 1.3, 0, (4 + R() * 6) * (R() < .5 ? -1 : 1), 1.7, y + .04); }
  }
  // Залп из хлопушки: p место, way: −1 влево, 1 вправо, a: куда смотрит дорога
  volley(p, way, a, n = 60) {
    if (this.calm) n = Math.ceil(n * .5); const cos = Math.cos(a) * way, sin = Math.sin(a) * way; this.N[0] = this.N[2] = 0; this.N[1] = 1;
    for (let i = 0; i < n; i++) { const k = 5 + R() * 9; this.add(i % 9 ? LEAF : STAR, p.x, p.y + .5, p.z, cos * k + wide() * 5, 9 + R() * 9, sin * k + wide() * 5, 2.8 + R() * 1.2, .1 + R() * .07, PARTY[i % 7], 0, 6, 1.4, 0, (4 + R() * 6) * (R() < .5 ? -1 : 1), 1.7, p.y - .35); }
    for (let i = 0; i < 14; i++) this.add(i % 2 ? PUFF : STREAK, p.x, p.y + .5, p.z, cos * (2 + R() * 7) + wide() * 3, 4 + R() * 7, sin * (2 + R() * 7) + wide() * 3, .4, i % 2 ? .22 : .07, i % 2 ? SMOKE : GOLD, i % 2 ? 0 : .6, 0, 3, i % 2 ? .4 : 0, 0, .05);
  }
  dispose() { this.group.removeFromParent(); for (const m of [this.bits.mesh, this.trace.mesh, this.flames]) { m.geometry.dispose(); m.material.dispose(); } this.flames.dispose(); }
}
