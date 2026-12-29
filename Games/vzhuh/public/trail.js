// Шлейфы за картами: лента по следу кузова размазывает воздух за собой, расслаивает его на цвета и светится по краям.
// Видны на рывке, в заносе, в трюке, в толчке и на крыле. Лента рисуется после мира и картов: сквозь неё видна копия готового кадра (Finish.grab), поэтому карты и дома её перекрывают.
// Точки берём с самого кузова (flip): в трюке лента закручивается вместе с ним.
// Толчок боком это взмах: сбоку от карта проносится серп размазанного воздуха со светлым краем.
// Летящие предметы тянут такой же след (Comets): посередине размазанный воздух, вокруг него две светлые нити.
import * as T from './lib/three.js';
import { KART } from './numbers.js';
import { beeUp } from './things.js';

const N = 30, GAP = 1 / 100, LIFE = .34, KARTS = 8, STRIPS = 3, ROW = STRIPS * 2; // отметок в ленте, как часто их ставить, сколько секунд лента живёт
// Поперечные края каждой ленты в осях карта [x, y, z]: левая, правая и широкая между ними. На крыле ленты срываются с его концов
const ROAD = [[-1.28, .52, .95], [-.62, .5, 1.15], [.62, .5, 1.15], [1.28, .52, .95], [-1.0, .5, 1.3], [1.0, .5, 1.3]], WING = [[-2.75, 2.2, .7], [-2.1, 2.3, .8], [2.1, 2.3, .8], [2.75, 2.2, .7], [-1.0, .5, 1.3], [1.0, .5, 1.3]];
const tone = hex => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) / 255, (v >> 8 & 255) / 255, (v & 255) / 255]; }, LEVEL = ['#ffffff', '#35c8ff', '#ff9a1f', '#ff3f8f'].map(tone), HOT = tone('#ffb52e');
// Предмет в полёте: цвет, высота над полотном, радиус завитка нитей и сколько радиан он делает за секунду
const SHOTS = 10, MARKS = 30, TAIL = .46, SHOT = { tomato: { ink: tone('#ff7a24'), up: .8, r: .8, spin: 30 }, bee: { ink: tone('#ffc51f'), up: 0, r: .55, spin: 24 }, cloud: { ink: tone('#8fd4ff'), up: .4, r: 1.2, spin: 9 }, kisel: { ink: tone('#ff3f74'), up: .5, r: .7, spin: 16 } };
const CUT = { time: .15, life: .3, from: -1.25, to: 1.05, out: 3.3, wide: 1.55 }; // взмах: за сколько пронёсся, сколько тает, от какого угла сзади до какого спереди, где внешний край и ширина посередине
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, P = new T.Vector3(), Q = {};

// Общий кусок для всего, что преломляет кадр: grab — его копия, rect — своё окно в ней, дальше края не берём.
// Копия на весь кадр одна: её снимает последний проход (Finish в light.js), а шлейфы и марево рисуются уже после него. Каждая копия стоит видеокарте до двух миллисекунд, вторую брать нельзя.
// В копии цвет ещё сырой, поэтому каждый доводит его сам: graded(c) делает с ним то же, что последний проход. near_, far_, rays: свечение; grade_: его сила, насыщенность, контраст, углы; tint_: оттенок
export const GRAB = { grab: { value: null }, rect: { value: new T.Vector4(0, 0, 1, 1) }, screen: { value: new T.Vector2(1, 1) }, bend: { value: 1 }, near_: { value: null }, far_: { value: null }, rays: { value: null }, grade_: { value: new T.Vector4(0, 1, 0, 0) }, tint_: { value: new T.Vector3(1, 1, 1) } };
export const TONE = `uniform sampler2D near_,far_,rays;uniform vec4 grade_;uniform vec3 tint_;
  vec3 tone(vec3 c,vec2 v,vec2 q){vec3 g=(texture2D(near_,v).rgb*.5+texture2D(far_,v).rgb*.8)*grade_.x+texture2D(rays,v).rgb;c=1.-(1.-c)*(1.-min(g,vec3(.9)));
    float l=dot(c,vec3(.3,.59,.11)),big=max(c.r,max(c.g,c.b)),own=(big-min(c.r,min(c.g,c.b)))/max(big,.01);c=mix(vec3(l),c,grade_.y+.14*(1.-own))*tint_;c=mix(c,c*c*(3.-2.*c),grade_.z+.17);
    c+=(1.-l)*(1.-l)*vec3(-.004,.0,.016)+l*l*vec3(.012,.005,-.008);return c*(1.-grade_.w*smoothstep(.55,1.9,dot(q,q)));}`;
export const SMEAR = `uniform sampler2D grab;uniform vec4 rect;uniform vec2 screen;uniform float bend;${TONE}
  vec3 graded(vec3 c){vec2 v=gl_FragCoord.xy/screen;return tone(c,v,(v-rect.xy)/(rect.zw-rect.xy)*2.-1.);}
  float jit(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5);}
  vec3 pick(vec2 o){vec2 px=1./screen;return texture2D(grab,clamp(gl_FragCoord.xy*px+o*px,rect.xy+px,rect.zw-px)).rgb;}
  // Размазать вдоль way (в точках экрана): красное тянется дальше, синее отстаёт
  vec3 smear(vec2 way,float split){vec3 c=vec3(0.);float j=jit(gl_FragCoord.xy);for(int i=0;i<6;i++){float t=(float(i)+j)/6.;c+=vec3(pick(way*(t+split*.55)).r,pick(way*t).g,pick(way*(t-split*.55)).b);}return c/6.;}`;

// Одна краска на все ленты. d: поперёк −1…1, возраст 0…1, сила, широкая ли лента
const inkOf = ({ uniforms, vertexShader, calm, dye = 0 }) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { ...GRAB, ...uniforms, glow: { value: calm ? .35 : 1 }, dye: { value: dye } }, vertexShader,
  fragmentShader: `varying vec4 d;varying vec3 c;uniform float glow,dye;${SMEAR}
    void main(){float u=abs(d.x),old=clamp(d.y,0.,1.),fade=(1.-old)*(d.w>1.5?1.:1.-old)*smoothstep(-.02,d.w>.5&&d.w<1.5?.2:.07,old),p=d.z*fade;if(p<.004)discard;
      vec2 g=vec2(dFdx(d.y),dFdy(d.y));float l=length(g);vec2 way=l>1e-6?g/l:vec2(0.,-1.);
      float cut=step(1.5,d.w),body=mix(smoothstep(1.,.55,u),smoothstep(-1.,-.1,d.x)*smoothstep(1.,.93,d.x),cut),k=screen.y/1080.;
      float wave=sin(d.x*9.+old*26.)*.35;vec2 side=vec2(-way.y,way.x);
      vec3 air=bend>.5?smear((way*(d.w>1.5?120.:d.w>.5?46.:62.)+side*wave*14.)*k*min(1.,p*1.5),d.w>1.5?1.15:d.w>.5?.7:1.):vec3(0.);
      float line=cut>.5?(pow(smoothstep(-.6,.86,d.x),5.)*1.25+.12*body)*smoothstep(1.,.9,d.x):d.w>.5?smoothstep(.8,.97,u)*smoothstep(1.,.97,u)*.35:pow(max(0.,1.-u),1.4)*.85+smoothstep(.35,0.,u)*.45;
      vec3 light=mix(c,vec3(1.),(cut>.5?smoothstep(.6,.9,d.x)*.85:smoothstep(.45,0.,u)*(1.-d.w)*.75)*(1.-old))*line*glow*p;
      float a=bend>.5?body*min(1.,p*2.4):0.;
      // dye: лента ещё и окрашена, её видно и на светлом
      if(dye>0.){float k=dye*(d.w>.5?.3*(1.-u):body)*(1.-old*.6);air=mix(air,c,a>0.?k:1.);a=max(a,k*min(1.,p*2.4));}
      // Свет поверх того, что за лентой: светлое не выгорает
      vec3 base=mix(vec3(0.),air,a),sum=base+light*(1.-base*.55);if(bend>.5){vec3 back=pick(vec2(0.));sum=max(graded(sum+light*.12+back*(1.-a))-graded(back)*(1.-a),0.);}gl_FragColor=vec4(sum,a);}`,
  blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, stencilWrite: true, stencilRef: 255, stencilFunc: T.NotEqualStencilFunc });

// Следы летящих предметов. Лента всегда лицом к камере: в каждом окне она своей ширины
class Comets {
  constructor(calm) {
    this.calm = calm; const count = SHOTS * STRIPS * MARKS * 2, g = this.geometry = new T.BufferGeometry(), attr = (name, size) => { const a = new T.BufferAttribute(new Float32Array(count * size), size); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a.array; };
    this.at = attr('position', 3); this.way = attr('way', 3); this.data = attr('data', 4); this.ink = attr('ink', 3); this.on = false;
    const index = []; for (let k = 0; k < SHOTS * STRIPS; k++) for (let i = 0; i < MARKS - 1; i++) { const a = (k * MARKS + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(index); g.setDrawRange(0, 0);
    this.material = inkOf({ calm, dye: .85, uniforms: {}, vertexShader: `attribute vec4 data;attribute vec3 ink,way;varying vec4 d;varying vec3 c;
      void main(){vec3 s=cross(way,cameraPosition-position);s/=max(length(s),.001);vec4 q=viewMatrix*vec4(position+s*data.x*(data.w>.5?1.25*(1.-.5*data.y):.3*(1.-.55*data.y)),1.);
        d=vec4(data.xy,data.z*smoothstep(1.6,4.6,-q.z)*smoothstep(150.,90.,-q.z),data.w);c=ink;gl_Position=projectionMatrix*q;}` });
    this.mesh = new T.Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4;
    this.shots = Array.from({ length: SHOTS }, () => ({ id: null, head: 0, n: 0, wait: 0, live: -99, ink: LEVEL[0], points: new Float32Array(MARKS * STRIPS * 3), born: new Float32Array(MARKS) }));
  }
  update(race, dt, time) {
    const { track } = race; for (const o of race.things) {
      const how = SHOT[o.kind]; if (!how || o.kind === 'kisel' && !o.v || o.kind === 'cloud' && race.karts[o.target]?.wet > 0) continue;
      let me = this.shots.find(q => q.id === o.id); if (!me) { me = this.shots.find(q => time - q.live > TAIL); if (!me) continue; me.id = o.id; me.n = 0; me.ink = how.ink; }
      me.live = time; me.wait -= dt; if (me.n < 2 || me.wait <= 0) { me.head = (me.head + 1) % MARKS; me.n = Math.min(MARKS, me.n + 1); me.wait = TAIL / (MARKS - 2); }
      const lane = o.lane || 0, a = (o.age || 0) * how.spin, r = this.calm ? how.r * .5 : how.r, x = Math.cos(a) * r, y = Math.sin(a) * r, up = Math.max(o.kind === 'bee' ? beeUp(o, race) : o.up || 0, track.ramp(o.s, lane)) + how.up; track.place(o.s, o.d, up, Q, lane);
      const cos = Math.cos(Q.a), sin = Math.sin(Q.a), h = me.head * STRIPS * 3; for (let s = 0; s < STRIPS; s++) { const k = s === 2 ? 0 : s ? -1 : 1; me.points[h + s * 3] = Q.x + cos * x * k; me.points[h + s * 3 + 1] = Q.y + y * k; me.points[h + s * 3 + 2] = Q.z + sin * x * k; } me.born[me.head] = time;
    }
    let strip = 0; const { at, way, data, ink } = this; for (const me of this.shots) {
      if (me.n < 2 || time - me.live > TAIL) { if (time - me.live > TAIL) me.id = null; continue; }
      for (let s = 0; s < STRIPS; s++, strip++) for (let j = 0; j < MARKS; j++) {
        const m = (me.head - Math.min(j, me.n - 1) + MARKS) % MARKS, next = (me.head - Math.min(Math.max(j, 1), me.n - 1) + MARKS) % MARKS, was = (next + 1) % MARKS, o = (m * STRIPS + s) * 3, from = (next * STRIPS + s) * 3, to = (was * STRIPS + s) * 3, v = (strip * MARKS + j) * 2;
        for (let e = 0; e < 2; e++) { const w = v + e; for (let i = 0; i < 3; i++) { at[w * 3 + i] = me.points[o + i]; way[w * 3 + i] = me.points[to + i] - me.points[from + i]; ink[w * 3 + i] = me.ink[i]; } data[w * 4] = e ? 1 : -1; data[w * 4 + 1] = (time - me.born[m]) / TAIL; data[w * 4 + 2] = this.calm ? .5 : 1; data[w * 4 + 3] = s === 2 ? 1 : 0; }
      }
    }
    this.on = strip > 0; this.geometry.setDrawRange(0, strip * (MARKS - 1) * 6); if (!this.on) return;
    for (const [name, size] of [['position', 3], ['way', 3], ['data', 4], ['ink', 3]]) { const a = this.geometry.attributes[name]; a.clearUpdateRanges?.(); a.addUpdateRange?.(0, strip * MARKS * 2 * size); a.needsUpdate = true; }
  }
  dispose() { this.geometry.dispose(); this.material.dispose(); }
}

export class Trails {
  constructor({ calm = false } = {}) {
    this.calm = calm; const count = KARTS * (STRIPS + 1) * N * 2, g = this.geometry = new T.BufferGeometry(), attr = (name, size) => { const a = new T.BufferAttribute(new Float32Array(count * size), size); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a.array; };
    this.at = attr('position', 3); this.data = attr('data', 4); this.ink = attr('ink', 3); // data: поперёк −1…1, возраст 0…1, сила, номер карта (у широкой ленты ещё +16, у взмаха +32)
    const index = []; for (let k = 0; k < KARTS * (STRIPS + 1); k++) for (let i = 0; i < N - 1; i++) { const a = (k * N + i) * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } g.setIndex(index); g.setDrawRange(0, 0);
    this.shown = { value: new Float32Array(KARTS).fill(1) };
    this.material = inkOf({ calm, uniforms: { shown: this.shown }, vertexShader: `attribute vec4 data;attribute vec3 ink;uniform float shown[${KARTS}];varying vec4 d;varying vec3 c;
      void main(){float wide=floor((data.w+.5)/16.);int i=int(data.w-wide*16.+.5);vec4 q=modelViewMatrix*vec4(position,1.);d=vec4(data.xy,data.z*shown[i]*smoothstep(1.6,4.6,-q.z)*smoothstep(130.,80.,-q.z),wide);c=ink;gl_Position=projectionMatrix*q;}` });
    const mesh = new T.Mesh(g, this.material); mesh.frustumCulled = false; mesh.renderOrder = 3; this.on = false; this.comets = new Comets(calm); this.mesh = new T.Group(); this.mesh.add(mesh, this.comets.mesh);
    this.karts = Array.from({ length: KARTS }, () => ({ power: 0, cut: -9, way: 0, ink: [1, 1, 1], head: 0, n: 0, wait: 0, live: 0, points: new Float32Array(N * ROW * 3), force: new Float32Array(N), born: new Float32Array(N).fill(-99), tint: new Float32Array(N * 3) })); this.colors = [];
  }
  color(i, hex) { this.colors[i] = /^#[0-9a-f]{6}$/i.test(hex) ? tone(hex) : [1, 1, 1]; }
  // Чьё окно: на своём карте лент нет. karts: виды, чтобы не тянуть ленту за тем, кто здесь спрятан
  own(i, karts) { this.material.stencilRef = this.comets.material.stencilRef = i < 0 ? 255 : i + 1; karts.forEach((k, j) => { if (j < KARTS) this.shown.value[j] = k.group.visible ? 1 : 0; }); }
  update(race, views, dt, time) {
    if (!dt) return; this.comets.on = false; if (race) this.comets.update(race, dt, time); else this.comets.geometry.setDrawRange(0, 0); let strip = 0; const { at, data, ink } = this;
    race?.karts.forEach((k, i) => {
      const me = this.karts[i], view = views[i]; if (!me || !view) return;
      const drift = k.drift && !k.air ? .28 + .2 * (k.level || 0) : 0, want = k.spin > 0 ? 0 : Math.max(k.boost > 0 || k.broom > 0 ? 1 : 0, k.trick > 0 ? 1 : 0, k.shoveDir ? .9 : 0, drift, k.fly ? .4 : 0, (k.draft || 0) * .35, k.leap && k.air ? .4 : 0) * clamp(k.v / KART.top * 1.4);
      me.power += (want - me.power) * (1 - Math.exp(-dt * (want > me.power ? 26 : 7))); const mine = this.colors[i] ?? LEVEL[0], to = drift && !(k.boost > 0) && k.level ? LEVEL[k.level] : k.boost > 0 ? HOT : mine; for (let j = 0; j < 3; j++) me.ink[j] += ((to === HOT ? to[j] * .45 + mine[j] * .55 : to[j]) - me.ink[j]) * Math.min(1, dt * 14);
      strip = this.#cut(k, i, me, view, strip, time, mine);
      if (me.power > .02) me.live = time; if (time - me.live > LIFE) { me.n = 0; return; }
      // Новая отметка раз в GAP, первая всегда едет вместе с картом
      me.wait -= dt; if (me.n < 2 || me.wait <= 0) { me.head = (me.head + 1) % N; me.n = Math.min(N, me.n + 1); me.wait = GAP; }
      const h = me.head, set = k.fly ? WING : ROAD; view.flip.updateWorldMatrix(true, false); for (let q = 0; q < ROW; q++) { P.set(...set[q]).applyMatrix4(view.flip.matrixWorld).toArray(me.points, (h * ROW + q) * 3); }
      me.force[h] = me.power; me.born[h] = time; me.tint.set(me.ink, h * 3);
      if (me.n < 2) return;
      for (let s = 0; s < STRIPS; s++, strip++) for (let j = 0; j < N; j++) {
        const m = (h - Math.min(j, me.n - 1) + N) % N, old = (time - me.born[m]) / LIFE, v = (strip * N + j) * 2; for (let e = 0; e < 2; e++) {
          const o = (m * ROW + s * 2 + e) * 3, w = v + e; at[w * 3] = me.points[o]; at[w * 3 + 1] = me.points[o + 1]; at[w * 3 + 2] = me.points[o + 2]; data[w * 4] = e ? 1 : -1; data[w * 4 + 1] = old; data[w * 4 + 2] = me.force[m] * (this.calm ? .5 : 1); data[w * 4 + 3] = i + (s === 2 ? 16 : 0); ink[w * 3] = me.tint[m * 3]; ink[w * 3 + 1] = me.tint[m * 3 + 1]; ink[w * 3 + 2] = me.tint[m * 3 + 2];
        }
      }
    });
    this.on = strip > 0 || this.comets.on; this.geometry.setDrawRange(0, strip * (N - 1) * 6); if (!strip) return;
    for (const [name, size] of [['position', 3], ['data', 4], ['ink', 3]]) { const a = this.geometry.attributes[name]; a.clearUpdateRanges?.(); a.addUpdateRange?.(0, strip * N * 2 * size); a.needsUpdate = true; }
  }
  // Взмах: серп вокруг борта. Края его точек считаются в осях карта, поэтому едет он вместе с ним, а старые точки чуть отстают
  #cut(k, i, me, view, strip, time, mine) {
    const dir = k.shoving > 0 ? k.shoveDir : 0; if (dir && dir !== me.way) me.cut = time; me.way = dir || 0; if (dir) me.side = dir; const t = time - me.cut; if (t > CUT.time + CUT.life || t < 0) return strip;
    const { at, data, ink } = this, reach = clamp(t / CUT.time) ** .7; view.flip.updateWorldMatrix(true, false);
    for (let j = 0; j < N; j++) { const u = reach * (1 - j / (N - 1)), old = clamp((t - u ** 1.43 * CUT.time) / CUT.life), a = CUT.from + (CUT.to - CUT.from) * u, thick = CUT.wide * Math.sin(Math.PI * clamp(.06 + u * .92)) ** .8; for (let e = 0; e < 2; e++) {
      const r = CUT.out - (e ? 0 : thick), w = (strip * N + j) * 2 + e; P.set(me.side * Math.cos(a) * r, .35 + (r - 1.4) * .3, -Math.sin(a) * r * 1.1 + old * 1.3).applyMatrix4(view.flip.matrixWorld).toArray(at, w * 3);
      data[w * 4] = e ? 1 : -1; data[w * 4 + 1] = old; data[w * 4 + 2] = this.calm ? .5 : 1; data[w * 4 + 3] = i + 32; for (let q = 0; q < 3; q++) ink[w * 3 + q] = mine[q] * .7 + .3; } }
    return strip + 1;
  }
  dispose() { this.comets.dispose(); this.geometry.dispose(); this.material.dispose(); this.mesh.removeFromParent(); }
}
