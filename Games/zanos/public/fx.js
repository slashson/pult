// Эффекты: неоновые следы, дым, искры, брызги, конусы, пламя рывка. Частицы считает видеокарта по времени рождения, поэтому на паузе они стоят сами.
import { T, PI, clamp, mix, tube, put, join, many, color } from './model.js';
import { NO_MIRROR } from './post.js';

// Много быстрых частиц: место в кольце занимает новая, старая исчезает
class Swarm {
  constructor(size, geometry, material, layer = 0) {
    this.size = size; this.at = 0; const g = new T.InstancedBufferGeometry(); g.index = geometry.index;
    for (const k of ['position', 'uv']) if (geometry.attributes[k]) g.setAttribute(k, geometry.attributes[k]);
    this.data = ['a0', 'a1', 'a2', 'a3'].map(name => {
      const a = new T.InstancedBufferAttribute(new Float32Array(size * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a;
    });
    for (let i = 0; i < size; i++) this.data[0].array[i * 4 + 3] = -1e3; g.instanceCount = size;
    this.mesh = new T.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.layers.set(layer); this.fresh = false;
  }
  add(a, b, c, d) {
    const o = this.at * 4; this.at = (this.at + 1) % this.size; [a, b, c, d].forEach((v, i) => this.data[i].array.set(v, o)); this.fresh = true;
  }
  flush() { if (this.fresh) { for (const a of this.data) a.needsUpdate = true; this.fresh = false; } }
  clear() { for (let i = 0; i < this.size; i++) this.data[0].array[i * 4 + 3] = -1e3; this.fresh = true; }
}
const HEAD = 'attribute vec4 a0,a1,a2,a3;uniform float now;varying vec2 v;varying vec4 tone;';
const additive = { transparent: true, depthWrite: false, blending: T.AdditiveBlending };

// Искра: летит по дуге и вытянута по скорости. a3: притяжение, сопротивление, длина, яркость в конце
const spark = now => new T.ShaderMaterial({ ...additive, uniforms: { now }, vertexShader: `
  ${HEAD}void main(){float t=now-a0.w,k=t/a1.w;v=uv*2.-1.;if(t<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);tone=vec4(0.);return;}
  float slow=(1.-exp(-t*a3.y))/max(a3.y,.001);vec3 p=a0.xyz+a1.xyz*slow+vec3(0.,-.5*a3.x*t*t,0.),dir=a1.xyz*exp(-t*a3.y)+vec3(0.,-a3.x*t,0.);
  if(p.y<.04&&a0.y>=0.){p.y=.04;dir.y=abs(dir.y)*.2;}
  vec3 eye=normalize(cameraPosition-p),along=normalize(dir+vec3(0.,.0001,0.)),side=normalize(cross(along,eye)); float far=distance(cameraPosition,p);
  float size=a2.w*(1.-k*.6)*max(1., far/26.);p+=side*position.x*size+along*position.y*max(size, length(dir)*a3.z);tone=vec4(a2.rgb*mix(1.,a3.w,k),
    1.-k*k);gl_Position=projectionMatrix*viewMatrix*vec4(p, 1.);}`,
fragmentShader: 'varying vec2 v;varying vec4 tone;void main(){float r=1.-dot(v,v);if(r<0.)discard;gl_FragColor=vec4(tone.rgb*r*tone.a,1.);}' });
// Клуб дыма или водяной пыли. a3: рост, подъём, плотность, поворот
const puff = now => new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { now }, vertexShader: `
  ${HEAD}void main(){float t=now-a0.w,k=t/a1.w;v=uv*2.-1.;if(t<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);tone=vec4(0.);return;}
  vec3 p=a0.xyz+a1.xyz*(1.-exp(-t*2.6))/2.6+vec3(0.,a3.y*t,0.); float size=a2.w+a3.x*sqrt(k),c=cos(a3.w+t*.7),s=sin(a3.w+t*.7);
  v=vec2(v.x*c-v.y*s,v.x*s+v.y*c); vec4 q=viewMatrix*vec4(p,1.);
  float close=smoothstep(3., 8., -q.z);q.xy+=position.xy*size;q.z+=size*.35;tone=vec4(a2.rgb,
    a3.z*smoothstep(0.,.08,k)*pow(1.-k,1.5)*close);gl_Position=projectionMatrix*q;}`,
fragmentShader: `
  varying vec2 v; varying vec4 tone; float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
  float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
  void main(){
    float r=length(v); if(r>1.)discard; float a=(1.-smoothstep(.15,1.,r))*(.55+.75*n(v*2.3+tone.r*7.));
    gl_FragColor=vec4(tone.rgb*(.75+.5*v.y),a*tone.a);
  }` });
// След на дороге: отрезок от a0.xz до a1.xz. a3: ширина в начале и в конце
const mark = now => new T.ShaderMaterial({ ...additive, uniforms: { now }, vertexShader: `
  ${HEAD}void main(){float t=now-a0.w,k=t/a1.w;v=uv*2.-1.;if(t<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);tone=vec4(0.);return;}
  vec2 d=a1.xz-a0.xz; float len=max(length(d),.001); d/=len; vec2 side=vec2(-d.y,d.x); float e=position.y+.5;
  vec2 p=mix(a0.xz,a1.xz,e)+side*position.x*2.*mix(a3.x,a3.y,e);
  tone=vec4(a2.rgb*a2.w,pow(clamp(1.-k,0.,1.),1.35)*(1.+.9*exp(-t*6.)));gl_Position=projectionMatrix*viewMatrix*vec4(p.x,.035,p.y,1.);}`,
fragmentShader: `
  varying vec2 v; varying vec4 tone;
  void main(){
    float x=abs(v.x),core=1.-smoothstep(.12,.34,x),soft=pow(1.-x,2.);gl_FragColor=vec4((tone.rgb*(soft*.4+core*.75)+vec3(core*.05))*tone.a,1.);
  }` });
// Круг по воде или по дороге. a3: до какого размера растёт, толщина
const ring = now => new T.ShaderMaterial({ ...additive, uniforms: { now }, vertexShader: `
  ${HEAD}varying float thin;void main(){
  float t=now-a0.w,k=t/a1.w;v=uv*2.-1.;if(t<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);tone=vec4(0.);thin=.1;return;}
  float size=mix(a2.w, a3.x, 1.-pow(1.-k,2.4));thin=a3.y*(1.-k*.7);tone=vec4(a2.rgb,
    (1.-k)*(1.-k));gl_Position=projectionMatrix*viewMatrix*vec4(a0.x+position.x*size*2., a0.y, a0.z+position.y*size*2., 1.);}`,
fragmentShader: `
  varying vec2 v; varying vec4 tone; varying float thin;
  void main(){float r=length(v);float a=1.-smoothstep(0.,thin,abs(r-(1.-thin)));gl_FragColor=vec4(tone.rgb*a*tone.a,1.);}` });
// Конфетти: листок кувыркается и падает
const paper = now => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { now }, vertexShader: `
  ${HEAD}void main(){float t=now-a0.w,k=t/a1.w;if(t<0.||k>1.){gl_Position=vec4(2.,2.,2.,1.);tone=vec4(0.);return;}
  float d=(1.-exp(-t*1.9))/1.9; vec3 p=a0.xyz+a1.xyz*d+vec3(sin(t*2.3+a3.w)*.5,-a3.x*t*t/(1.+t*.55),cos(t*1.9+a3.w)*.5); p.y=max(p.y,.05);
  float a=t*a3.y+a3.w,b=t*a3.z+a3.w*2.;
  vec3 x=vec3(cos(a),0.,sin(a)),
    y=vec3(sin(a)*sin(b),cos(b),-cos(a)*sin(b));p+=(x*position.x+y*position.y*1.7)*a2.w;tone=vec4(a2.rgb*(.65+.5*abs(sin(b))),1.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
fragmentShader: 'varying vec4 tone;void main(){gl_FragColor=tone;}' });

const coneShape = () => join([put(tube(.27, .78, 14, .045), { at: [0, .43, 0], paint: '#ff5a1c' }),
  put(tube(.205, .15, 14, .16), { at: [0, .44, 0], paint: '#ffffff' }), put(tube(.13, .11, 14, .1), { at: [0, .62, 0], paint: '#ffffff' }),
  put(new T.BoxGeometry(.66, .08, .66), { at: [0, .04, 0], paint: '#ff5a1c' })]);
const flameShape = () => { const g = new T.ConeGeometry(.17, 1, 12, 1, true); g.rotateX(PI / 2); g.translate(0, 0, .5); return g; };
const WHITE = new T.Color('#ffffff');

export class Effects {
  constructor(calm) {
    this.calm = calm; this.now = { value: 0 }; this.group = new T.Group(); const plane = new T.PlaneGeometry(1, 1), now = this.now;
    this.marks = new Swarm(900, plane, mark(now), NO_MIRROR);
    this.smoke = new Swarm(calm ? 90 : 170, plane, puff(now), NO_MIRROR); this.sparks = new Swarm(520, plane, spark(now));
    this.rings = new Swarm(24, plane, ring(now), NO_MIRROR); this.papers = new Swarm(260, plane, paper(now), NO_MIRROR);
    this.marks.mesh.renderOrder = 1; this.rings.mesh.renderOrder = 2; this.smoke.mesh.renderOrder = 6; this.sparks.mesh.renderOrder = 7;
    this.swarms = [this.marks, this.smoke, this.sparks, this.rings, this.papers]; for (const s of this.swarms) this.group.add(s.mesh);
    // Пламя из труб, по два на машину, и столбы света там, где машина возвращается
    this.flames = many(flameShape(), new T.ShaderMaterial({ ...additive, side: T.DoubleSide, vertexShader: `
      varying float k; varying vec3 tone;
      void main(){k=position.z;tone=instanceColor;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`, fragmentShader: `
      varying float k; varying vec3 tone;
      void main(){gl_FragColor=vec4(mix(vec3(1.6,1.9,2.6),tone*2.4,smoothstep(0.,.5,k))*pow(clamp(1.-k,0.,1.),1.3),1.);}` }), Array.from({ length: 8 }, () => ({ at: [0, -9, 0], size: .001, color: '#ffffff' })));
    this.beams = many((() => { const g = new T.CylinderGeometry(1.5, 1.5, 1, 26, 1, true); g.translate(0, .5, 0); return g; })(), new T.ShaderMaterial({ ...additive, side: T.DoubleSide, vertexShader: `
      varying float k; varying vec3 tone;
      void main(){k=position.y;tone=instanceColor;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`, fragmentShader: `
      varying float k;varying vec3 tone;void main(){gl_FragColor=vec4(tone*pow(clamp(1.-k,0.,1.),1.8)*.8,1.);}` }), Array.from({ length: 4 }, () => ({ at: [0, -9, 0], size: .001, color: '#ffffff' })));
    // Лента «тандема» между машинами
    this.link = many(plane, new T.ShaderMaterial({ ...additive, side: T.DoubleSide, uniforms: { now }, vertexShader: `
      varying vec2 v; varying vec3 tone;
      void main(){v=uv*2.-1.;tone=instanceColor;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`, fragmentShader: `
      varying vec2 v; varying vec3 tone; uniform float now;
      void main(){float w=sin(v.x*9.+now*16.)*.28,a=exp(-abs(v.y-w)*7.)+.4*exp(-abs(v.y+w)*7.);gl_FragColor=vec4(tone*a*2.2,1.);}` }), Array.from({ length: 6 }, () => ({ at: [0, -9, 0], size: .001, color: '#ffffff' })));
    for (const m of [this.flames, this.beams, this.link]) { m.instanceMatrix.setUsage(T.DynamicDrawUsage); m.renderOrder = 7; this.group.add(m); }
    this.link.layers.set(NO_MIRROR); this.cones = null; this.pins = []; this.last = []; this.lit = [0, 0, 0, 0];
    this.spot = [[0, 0], [0, 0], [0, 0], [0, 0]]; this.m = new T.Matrix4(); this.q = new T.Quaternion();
    this.e = new T.Euler(0, 0, 0, 'YXZ'); this.v = new T.Vector3(); this.w = new T.Vector3(); this.k = new T.Color();
  }
  // Новая трасса: конусы на места, прошлое погасить
  enter(track) {
    for (const s of this.swarms) s.clear(); this.last = []; if (this.cones) { this.group.remove(this.cones); this.cones.dispose(); }
    this.coneGeometry ??= coneShape();
    this.coneMaterial ??= new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, emissive: '#ff5a1c', emissiveIntensity: .22 });
    this.pins = track.cones.map(c => {
      const p = track.at(c.s, {}); return { at: [p.x + Math.cos(p.a) * c.d, 0, p.z + Math.sin(p.a) * c.d], turn: [0, -p.a, 0], fly: null };
    });
    this.cones = many(this.coneGeometry, this.coneMaterial, this.pins); this.cones.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.group.add(this.cones);
  }
  set(mesh, i, at, turn, size) {
    this.m.compose(this.v.set(...at), this.q.setFromEuler(this.e.set(...turn)), this.w.set(...size)); mesh.setMatrixAt(i, this.m);
    mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- то, что идёт само, пока машина едет ---------- */
  // Следы от задних колёс. c: { x, z, a, y } уже в мире, tone: цвет игрока, power: насколько боком
  trail(id, c, tone, power, heat) {
    const cos = Math.cos(c.a), sin = Math.sin(c.a), wheel = side => [c.x + cos * side * .84 - sin * 1.36, c.z + sin * side * .84 + cos * 1.36],
      now = [wheel(-1), wheel(1)], was = this.last[id];
    if (!power || c.y > .05) { this.last[id] = null; return; }
    if (!was) { this.last[id] = { at: now, w: .1 }; return; }
    const moved = Math.hypot(now[0][0] - was.at[0][0], now[0][1] - was.at[0][1]); if (moved < .55) return;
    if (moved > 6) { this.last[id] = null; return; }
    const w = mix(.13, .3, power), t = this.k.copy(tone).lerp(WHITE, heat * .22), glow = mix(.55, 1.15, power) * (1 + heat * .7);
    now.forEach((p, i) => this.marks.add([was.at[i][0], 0, was.at[i][1], this.now.value], [p[0], 0, p[1], 2.6], [t.r, t.g, t.b, glow],
      [was.w, w, 0, 0]));
    this.last[id] = { at: now, w };
  }
  puff(x, y, z, vx, vy, vz, { life = 1, size = .5, grow = 1.8, tone = WHITE, dense = .4, up = .5 } = {}) {
    this.smoke.add([x, y, z, this.now.value], [vx, vy, vz, life], [tone.r, tone.g, tone.b, size], [grow, up, dense, Math.random() * 6.3]);
  }
  spark(x, y, z, vx, vy, vz, { life = .5, size = .06, tone = WHITE, power = 3, fall = 9, drag = 1.4, long = .03, end = .3 } = {}) {
    this.sparks.add([x, y, z, this.now.value], [vx, vy, vz, life], [tone.r * power, tone.g * power, tone.b * power, size], [fall, drag, long, end]);
  }
  ring(x, y, z, tone, power, from, to, life = .7, thin = .16) {
    this.rings.add([x, y, z, this.now.value], [0, 0, 0, life], [tone.r * power, tone.g * power, tone.b * power, from], [to, thin, 0, 0]);
  }

  // Дым и вода из-под колёс, пламя рывка. dt: сколько прошло, чтобы густота не зависела от частоты кадров
  car(id, c, view, tone, { slide = 0, wet = 0, heat = 0, boost = 0, scrape = 0, pipes }, dt) {
    const cos = Math.cos(c.a), sin = Math.sin(c.a), at = (r, f) => [c.x + cos * r + sin * f, c.z + sin * r - cos * f], count = rate => {
      const n = rate * dt; return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0);
    }, wide = () => Math.random() - .5;
    if (dt && c.y < .3) {
      if (slide) for (let i = count(24 + 26 * slide); i > 0; i--) {
        const side = Math.random() < .5 ? -1 : 1, [x, z] = at(side * .85 + wide() * .3, -1.5 + wide() * .4),
          t = this.k.copy(tone).lerp(WHITE, .72 - heat * .5);
        if (heat > .6) t.lerp(new T.Color('#ff5030'), (heat - .6) * 1.4);
        this.puff(x, .22, z, view.x * .28 + wide() * 2.4, .4 + Math.random(), view.z * .28 + wide() * 2.4,
          { life: mix(.7, 1.25, Math.random()), size: .3, grow: mix(1.1, 2.1, slide), tone: t, dense: .17 + .2 * slide, up: .7 });
      }
      for (let i = count((9 + 20 * wet) * clamp(c.v / 30)); i > 0; i--) {
        const side = Math.random() < .5 ? -1 : 1, [x, z] = at(side * .85, -1.7);
        this.spark(x, .12, z, view.x * .45 + wide() * 1.6 + cos * side * .8, 1.4 + Math.random() * 2.2, view.z * .45 + wide() * 1.6 + sin * side * .8,
          { life: .42, size: .035, tone: new T.Color('#a9b9ff'), power: .55, fall: 9, long: .035 });
      }
      if (slide && heat > .55) for (let i = count(70 * (heat - .4)); i > 0; i--) {
        const [x, z] = at((Math.random() < .5 ? -1 : 1) * .85, -1.4);
        this.spark(x, .08, z, view.x * .5 + wide() * 6, 1 + Math.random() * 4, view.z * .5 + wide() * 6,
          { tone: new T.Color('#ff9a30'), power: 4, life: .45 });
      }
      if (scrape) for (let i = count(120); i > 0; i--) {
        const [x, z] = at(scrape * 1.05, -1 + Math.random() * 2.6);
        this.spark(x, .6 + Math.random() * .3, z, view.x * .75 + wide() * 7, 1 + Math.random() * 4.5, view.z * .75 + wide() * 7,
          { tone: new T.Color('#ffc060'), power: 4.5, life: .5 });
      }
    }
    const on = boost > 0 ? clamp(boost * 3) * (1 + .22 * Math.sin(this.now.value * 90 + id)) : 0;
    pipes.forEach(([r, h, f], i) => {
      const [x, z] = at(r, -f);
      this.set(this.flames, id * 2 + i, on ? [x, c.y + h, z] : [0, -9, 0], [0, -c.a, 0], on ? [1.15, 1.15, 1.5 * on] : [.001, .001, .001]);
    });
    if (pipes.length < 2) this.set(this.flames, id * 2 + 1, [0, -9, 0], [0, 0, 0], [.001, .001, .001]);
    this.flames.setColorAt(id * 2, tone); this.flames.setColorAt(id * 2 + 1, tone); this.flames.instanceColor.needsUpdate = true;
  }

  /* ---------- события ---------- */
  bump(x, y, z, power, view) {
    const n = 8 + Math.round(power * 26);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, k = 2 + Math.random() * 7 * (.5 + power);
      this.spark(x, y, z, view.x * .8 + Math.cos(a) * k, 1 + Math.random() * 5, view.z * .8 + Math.sin(a) * k,
        { tone: new T.Color(i % 3 ? '#ffd080' : '#ffffff'), power: 5, life: .5 });
    }
    this.ring(x, .05, z, WHITE, .5 + power, .3, 2.2 + power * 2, .35);
  }
  splash(x, z, tone, view) {
    const y = -1.1, foam = new T.Color('#cfe0ff'), n = this.calm ? 46 : 95;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.3, k = Math.random() ** .6 * 6.5, up = 4 + (1 - k / 6.5) * 10 * Math.random();
      this.spark(x + Math.cos(a) * .8, y, z + Math.sin(a) * .8, view.x * .35 + Math.cos(a) * k, up, view.z * .35 + Math.sin(a) * k,
        { tone: i % 4 ? foam : tone, power: i % 4 ? .95 : 2, size: mix(.07, .17, Math.random()), life: mix(.8, 1.5, Math.random()), fall: 13, drag: .5, long: .035, end: .5 });
    }
    // Столб посередине: высокий и плотный, его видно с дивана
    for (let i = 0; i < n * .55; i++) {
      const a = Math.random() * 6.3, k = Math.random() * 1.5;
      this.spark(x + Math.cos(a) * .5, y, z + Math.sin(a) * .5, view.x * .3 + Math.cos(a) * k, 7 + 9 * Math.random(), view.z * .3 + Math.sin(a) * k,
        { tone: i % 5 ? foam : tone, power: i % 5 ? 1.1 : 2.2, size: mix(.12, .3, Math.random()), life: mix(1, 1.7, Math.random()), fall: 13, drag: .25, long: .03, end: .5 });
    }
    for (let i = 0; i < 7; i++) this.puff(x + (Math.random() - .5), y + .5 + i * .5, z + (Math.random() - .5), view.x * .3, 5 + i * 1.6, view.z * .3,
      { life: 1.25, size: .8, grow: 2.2, tone: foam, dense: .5, up: -1.5 });
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * 6.3;
      this.puff(x + Math.cos(a), y + .4, z + Math.sin(a), view.x * .3 + Math.cos(a) * 4, 3 + Math.random() * 5, view.z * .3 + Math.sin(a) * 4,
        { life: 1.3, size: .7, grow: 2.6, tone: foam, dense: .4, up: -1.2 });
    }
    this.ring(x, y + .06, z, foam, 1.3, .6, 7, 1.2, .1); this.ring(x, y + .07, z, tone, 1.6, .3, 4.6, .9, .14);
  }
  land(x, z, tone, power = 1) {
    for (let i = 0; i < 10 + 10 * power; i++) {
      const a = Math.random() * 6.3;
      this.puff(x, .2, z, Math.cos(a) * 7 * power, .5, Math.sin(a) * 7 * power,
        { life: .7, size: .4, grow: 1.5, tone: this.k.copy(tone).lerp(WHITE, .7), dense: .32 });
    }
    this.ring(x, .05, z, tone, 2.4, .8, 5 * power + 1, .5, .14);
  }
  bank(x, z, tone, power) {
    this.ring(x, .05, z, tone, 2 + power * 1.6, 1, 4 + power * 3, .55, .12);
    for (let i = 0; i < 6 + power * 22; i++) {
      const a = Math.random() * 6.3;
      this.spark(x, .5, z, Math.cos(a) * 5, 3 + Math.random() * 6, Math.sin(a) * 5, { tone, power: 3.4, life: .6, size: .07 });
    }
  }
  back(id, x, z, tone) { this.lit[id] = 1; this.spot[id] = [x, z]; this.beams.setColorAt(id, tone); this.beams.instanceColor.needsUpdate = true; }
  // Конус улетает от удара
  cone(i, view, push) {
    const pin = this.pins[i]; if (!pin || pin.fly) return;
    pin.fly = { x: pin.at[0], y: .1, z: pin.at[2], vx: view.x * mix(.7, 1.15, Math.random()) + push.x + (Math.random() - .5) * 7,
      vy: 5 + Math.random() * 6, vz: view.z * mix(.7, 1.15, Math.random()) + push.z + (Math.random() - .5) * 7, r: [0, 0, 0],
      w: [(Math.random() - .5) * 26, (Math.random() - .5) * 12, (Math.random() - .5) * 26], t: 0 };
  }
  confetti(x, y, z, tones, n = 60, wide = 8) { for (let i = 0; i < n; i++) {
    const t = tones[i % tones.length], a = Math.random() * 6.3;
    this.papers.add([x + Math.cos(a) * wide * Math.random(), y + Math.random() * 3, z + Math.sin(a) * wide * Math.random(), this.now.value - Math.random() * .2],
      [Math.cos(a) * 3, 2 + Math.random() * 4, Math.sin(a) * 3, 5.5], [t.r, t.g, t.b, mix(.11, .2, Math.random())],
      [mix(.5, .85, Math.random()), mix(3, 8, Math.random()), mix(4, 11, Math.random()), Math.random() * 6.3]);
  } }

  // links: пары в тандеме, [[точка, точка, цвет]]
  step(dt, links) {
    this.now.value += dt;
    this.pins.forEach((p, i) => {
      const f = p.fly; if (!f || f.t > 4) return; f.t += dt; f.vy -= 17 * dt; f.x += f.vx * dt; f.y += f.vy * dt;
      f.z += f.vz * dt;
      if (f.y < .1 && f.vy < 0 && f.t < 3) {
        f.y = .1; f.vy *= -.42; f.vx *= .62; f.vz *= .62; f.w = f.w.map(v => v * .6);
      }
      f.r = f.r.map((v, k) => v + f.w[k] * dt);
      this.set(this.cones, i, [f.x, f.y, f.z], f.r, [1, 1, 1]);
    });
    this.lit.forEach((v, i) => {
      if (v <= 0) return; this.lit[i] = v = Math.max(0, v - dt / 1.1); const [x, z] = this.spot[i];
      this.set(this.beams, i, v ? [x, -.1, z] : [0, -9, 0], [0, 0, 0], v ? [Math.sqrt(v), 15 * v, Math.sqrt(v)] : [.001, .001, .001]);
    });
    for (let i = 0; i < 6; i++) {
      const l = links[i];
      if (!l) {
        this.set(this.link, i, [0, -9, 0], [0, 0, 0], [.001, .001, .001]); continue;
      }
      const [a, b, tone] = l, dx = b.x - a.x, dz = b.z - a.z, far = Math.hypot(dx, dz);
      this.set(this.link, i, [(a.x + b.x) / 2, .75, (a.z + b.z) / 2], [-PI / 2, -Math.atan2(dz, dx), 0], [far, 1.5, 1]);
      this.link.setColorAt(i, tone); this.link.instanceColor.needsUpdate = true;
    }
    for (const s of this.swarms) s.flush();
  }
}
