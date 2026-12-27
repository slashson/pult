// Большие места «Большой кухни»: кастрюля борща под полётом, плита с конфорками, холодильник, шоколадный фонтан, торт со свечами, нож. Всё в метрах макета.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, ball, cyl, cube, slab, block, ring, lathe, pipe, cut, leaf } from './world-kit.js';
import { jets, flow, NOISE } from './light.js';
import { STEEL, steel, bottle, jar, carton, cheese, egg, strawberry, lemon, glass, coin } from './kitchen-food.js';

export const STOVE = -5;                                       // уровень плиты под полётом
export const POT = { x: 267, z: -121, r: 40, soup: 8.6 };      // кастрюля: полёт идёт над её дальней половиной
export const COILS = [[316, -74, 40], [300, -196, 34], [212, -196, 28]]; // раскалённые конфорки: x, z, радиус. По первой проезжает дорога
export const FRIDGE = { x: 268, z: 99, a: 0, long: 56, half: 35, high: 38 }; // коробка холодильника, угол считает build
const f = v => Number(v).toFixed(2);

/* ---------- куски GLSL, общие для дороги, стола и воздуха ---------- */
// Плита: от края стола до стены. st: 0 стол … 1 стекло
export const STOVE_ = 'float st=smoothstep(222.,224.5,at.x)*smoothstep(-35.,-38.,at.z);';
// Жар конфорок в точке at: hot
export const HOT_ = `vec3 hot=vec3(0.);{${COILS.map(([x, z, r]) => `{float r=length(at.xz-vec2(${f(x)},${f(z)})),w=fwidth(r)/3.4,q=abs(fract(r/3.4)-.5),in_=smoothstep(${f(r)},${f(r - 1)},r)*smoothstep(4.,5.,r),k=(.62+.2*sin(time*1.4-r*.3)+.35*beat_+.45*last_);
  hot+=in_*k*(vec3(1.,.20,.03)*smoothstep(.36+w,.30-w,q)+vec3(1.,.55,.16)*smoothstep(.16,.02,q)*.75)+vec3(.55,.06,.01)*k*smoothstep(${f(r + 14)},${f(r - 6)},r)*.35;}`).join('')}
  float b_=length(at.xz-vec2(${f(POT.x)},${f(POT.z)}));hot+=vec3(.05,.24,1.)*(.9+.2*sin(time*7.+at.x))*exp(-abs(b_-${f(POT.r + 1)})*.16)*step(at.y,3.);}`;
// Стекло плиты: чёрное, с отблеском окна и искрой. На входе c, V, N, at
export const GLASS_ = `{float w=pow(1.-max(V.y,0.),3.);vec3 k=vec3(.022,.024,.036)+mix(vec3(.10,.09,.12),vec3(1.,.72,.42),clamp(-V.x*.7-V.z*.8,0.,1.))*w*.42;k+=vec3(.5,.55,.7)*step(.985,h2(floor(at.xz*2.6)))*.10;
  k+=hot;float tr=smoothstep(222.,223.,at.x)*smoothstep(226.,225.,at.x)+smoothstep(-35.,-36.,at.z)*smoothstep(-39.,-38.,at.z);k=mix(k,vec3(.62,.66,.74)*(.6+.8*w),clamp(tr,0.,1.));c=mix(c,k,st);}`;
// Холодильник: ice_ внутри коробки
export const COLD_ = () => `float ice_=0.;{vec2 q=at.xz-vec2(${f(FRIDGE.x)},${f(FRIDGE.z)});float u=q.x*${f(Math.sin(FRIDGE.a))}-q.y*${f(Math.cos(FRIDGE.a))},v=q.x*${f(Math.cos(FRIDGE.a))}+q.y*${f(Math.sin(FRIDGE.a))};ice_=smoothstep(${f(FRIDGE.long / 2 + 9)},${f(FRIDGE.long / 2 - 5)},abs(u))*smoothstep(${f(FRIDGE.half + 1)},${f(FRIDGE.half - 1)},abs(v))*step(at.y,54.);}`;

const own = (w, uniforms, vertexShader, fragmentShader, more = {}) => new T.ShaderMaterial({ uniforms: { time_: w.air.u.time_, last_: w.air.u.last_ ?? { value: 0 }, beat_: w.air.u.beat_ ?? { value: 0 }, ...uniforms }, vertexShader, fragmentShader: `uniform float time_,last_,beat_;${NOISE}\n${fragmentShader}`, ...more });
const FLAT = 'varying vec2 p;varying vec3 v;void main(){p=position.xy;vec4 g=modelMatrix*vec4(position,1.);v=cameraPosition-g.xyz;gl_Position=projectionMatrix*viewMatrix*g;}';

/* ---------- борщ ---------- */
export function pot(w) {
  const { x, z, r } = POT, y = STOVE, o = new Shape(), H = 17, white = C('#fffaf0'), blue = C('#2766c8');
  // Эмаль: синяя кастрюля в белый горох, белый край, ручки
  o.add(lathe([[0, 3], [r - 3, 3], [r - .6, 4.4], [r, 7], [r + .5, H - 1.4], [r + 1.9, H - .4], [r + 1.5, H + .5], [r - .2, H + .2], [r - .8, H - 2], [r - 1, 6]], 72), (a, b, c) => { if (b > H - 1.6 || Math.hypot(a, c) < r - .3) return white; const n = 26, t = Math.atan2(c, a) / TAU * n, row = Math.floor((b - 4) / 4.4); return blend('#0b2a78', '#1c5fd0', clamp((b - 3) / 13)); });
  for (let j = 0; j < 2; j++) for (let i = 0; i < 40; i++) { const q = (i + j / 2) / 40 * TAU; o.add(new T.CircleGeometry(1.25, 12), white, { at: [Math.sin(q) * (r + .34 + j * .12), 7.6 + j * 4.4, Math.cos(q) * (r + .34 + j * .12)], turn: [0, q, 0] }); }
  for (const s of [-1, 1]) o.add(pipe([[s * r, H - 4, -9], [s * (r + 8), H - 3, -7.5], [s * (r + 8), H - 3, 7.5], [s * r, H - 4, 9]], 1.7, 20, 9), ['#0b2a78', '#1c5fd0'], { turn: [0, .55, 0] });
  for (let i = 0; i < 10; i++) { const q = i / 10 * TAU; o.add(cube(3, 3, 22), '#24222e', { at: [Math.sin(q) * (r - 6), 1.5, Math.cos(q) * (r - 6)], turn: [0, q, 0] }); } // решётка
  const body = w.own(new T.Mesh(o.geometry(), w.solid)); body.name = 'thing'; body.position.set(x, y, z);

  // Сам борщ: крутится, сверху золотые кружки жира, сметана завитком, у края кипит
  const soup = new T.Mesh(new T.CircleGeometry(r - .8, 72), own(w, {}, FLAT, `varying vec2 p;varying vec3 v;
    float cell(vec2 q,out float id){vec2 i=floor(q),f=fract(q);float d=9.;id=0.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 o=vec2(float(a),float(b));float h=h2(i+o);vec2 e=o+vec2(h,h2(i+o+7.))-f;float l=length(e)-.34*h2(i+o+3.);if(l<d){d=l;id=h;}}return d;}
    void main(){float r=length(p)/${f(r)},a=time_*.16*(1.3-r);vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p;float w1=n2(q*.13),w2=n2(q*.34+w1*3.);
      vec3 c=mix(vec3(.17,.008,.016),vec3(.58,.032,.042),smoothstep(.2,.85,w1*.6+w2*.5));
      float id,d=cell(q*.24+w1*.4,id);c=mix(c,vec3(1.,.36,.05),smoothstep(.10,.0,d)*.62);c+=vec3(1.,.62,.2)*smoothstep(.045,.0,abs(d-.02))*.55; // жир
      vec2 m=p-vec2(4.,-15.);float l=length(m),an=atan(m.y,m.x),s=fract(an/6.2832+l*.085-time_*.05);float cream=smoothstep(.34,.22,abs(s-.5)+n2(m*.7)*.12)*smoothstep(15.,10.,l)+smoothstep(5.2,4.,l+n2(m)*1.4);c=mix(c,vec3(1.,.90,.84)*(.82+.2*n2(m*.8+time_*.1)),clamp(cream,0.,1.)); // сметана
      for(int i=0;i<2;i++){vec2 g=p*(.17+.08*float(i))+float(i)*9.,b=floor(g),e=fract(g)-.5;float h=h2(b),t=fract(time_*(.35+.3*h)+h),R=.38*sqrt(t);float ring_=smoothstep(.05,.0,abs(length(e)-R))*(1.-t);float k=smoothstep(.45,.95,r+h*.35-.1);c+=vec3(1.,.42,.26)*ring_*k*.9;c*=1.-.35*smoothstep(R,R-.12,length(e))*(1.-t)*k;} // пузыри
      vec3 V=normalize(v),N=normalize(vec3((n2(q*.5+time_*.3)-.5)*.35,1.,(n2(q*.5+9.-time_*.3)-.5)*.35)),R=reflect(-V,N);c+=vec3(1.,.78,.5)*(pow(max(dot(R,normalize(vec3(-.45,.55,-.55))),0.),60.)*1.6+.16*pow(1.-max(dot(N,V),0.),3.));
      c*=mix(1.,.72,last_*.6)*(1.-.45*smoothstep(.93,1.,r));gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`));
  soup.rotation.x = -PI / 2; soup.position.set(x, POT.soup, z); soup.name = 'soup'; w.own(soup);

  // Плавает: картошка, морковь, свёкла, половинка яйца, укроп
  const bits = new Shape(), potato = new Shape().add(ball(3, 14, 10), (a, b) => blend('#d9a441', '#ffe39a', b / 6 + .5), { size: [1.3, .8, 1] }), beet = new Shape().add(block(3.4, 3.4, 3.4, .7), ['#5a0a2c', '#a81a4a'], { at: [0, -1.6, 0] }), half = new Shape().add(ball(3.6, 18, 8), '#ffffff', { size: [1.25, .5, 1] }).add(ball(1.9, 14, 7), ['#ff9d1c', '#ffc93e'], { at: [.3, .95, 0], size: [1, .6, 1] }), carrot = coin(2.6, 1.3, '#d9702a', '#ff9a3c', '#ffc47a');
  const dill = new Shape(); for (let i = 0; i < 9; i++) dill.add(cube(.16, .16, 3.4), '#3f9a3a', { at: [0, .2, -i * .55], turn: [0, i % 2 ? .9 : -.9, 0] }); dill.add(cube(.24, .2, 8), '#2f7a30', { at: [0, .15, -2] });
  const list = []; for (let i = 0; i < 46; i++) { const a = i * 2.4, d = 7 + Math.sqrt(i / 46) * (r - 13); list.push([Math.sin(a) * d, Math.cos(a) * d, i]); }
  for (const [a, c, i] of list) { const k = i % 6; if (k === 0) bits.shape(potato, { at: [a, .2, c], turn: [0, i, 0] }); else if (k === 1 || k === 4) bits.shape(carrot, { at: [a, .1, c], turn: [0, i, PI / 2 + .12 * Math.sin(i)] }); else if (k === 2) bits.shape(beet, { at: [a, .3, c], turn: [.3, i, .4] }); else if (k === 3) bits.shape(dill, { at: [a, .1, c], turn: [0, i * 1.7, 0], size: 1.5 }); else if (i === 5 || i === 29) bits.shape(half, { at: [a, .2, c], turn: [0, i, 0], size: 1.5 }); }
  const float = w.own(new T.Mesh(bits.geometry(), w.solid), t => { float.rotation.y = -t * (w.calm ? .02 : .075); float.position.y = POT.soup + Math.sin(t * 1.3) * .22; }); float.position.set(x, POT.soup, z); float.name = 'thing';

  // Половник стоит в кастрюле и помешивает
  const spoon_ = new Shape().add(lathe([[0, -5], [5, -4.4], [8, -1.6], [8.8, 2], [8.3, 2], [7.4, -1.2], [4.6, -3.6], [0, -4.2]], 26), steel).add(pipe([[8.4, 1.4, 0], [11, 8, 0], [13, 30, 0], [15.4, 62, 0], [13, 70, 0], [9.4, 69, 0], [9.6, 64, 0]], 1.35, 36, 9), steel);
  const stir = w.own(new T.Mesh(spoon_.geometry(), w.solid), t => { const a = t * (w.calm ? .1 : .55); stir.position.set(x + 4 + Math.cos(a) * 6, POT.soup + .4, z + 24 + Math.sin(a) * 4); stir.rotation.set(.12 * Math.sin(a), -1.2 + .1 * Math.cos(a), -.16); }); stir.name = 'thing'; stir.userData.still = false;

  // Синее пламя под дном и пар
  w.own(jets(Array.from({ length: 34 }, (_, i) => { const a = i / 34 * TAU; return { at: [x + Math.sin(a) * (r - 4), y + 1, z + Math.cos(a) * (r - 4)], dir: [Math.sin(a) * 13, 4.5, Math.cos(a) * 13], spread: 1.4, n: 12 }; }), w.air, { fall: -14, life: .55, size: [4.2, .8], colors: ['#2f7cff', '#c4ecff'], add: true, power: .85, soft: true, far: 420 }));
  w.own(jets([[-14, 10], [12, 16], [2, 2], [-22, 22], [24, 6]].map(([a, b]) => ({ at: [x + a, POT.soup + 1, z + b], dir: [1.5, 7, 3], spread: 3, n: 13, wide: 8 })), w.air, { fall: -1.2, life: 5, size: [5, 17], colors: ['#ffe9dc', '#ffffff'], power: .15, soft: true, far: 420 }));
  w.light(x, y + 5, z + r + 3, 60, '#163a96'); w.light(x - r, y + 5, z + 10, 46, '#163a96');
}

// Вытяжка над плитой: свет, лампы, край в отблесках
export function hood(w, x, y, z) {
  const o = new Shape().add(new T.CylinderGeometry(34, 92, 40, 4, 1, true).rotateY(PI / 4), (a, b, c) => steel(a * .05, b, c * .1), { at: [0, 26, 0], size: [1.15, 1, .8] }).add(slab(152, 9, 106), STEEL, { at: [0, -2, 0] }).add(slab(58, 90, 40), STEEL, { at: [0, 44, 0] }), m = w.own(new T.Mesh(o.geometry(), w.solid)); m.position.set(x, y, z); m.name = 'hood';
  const lamp = new Shape(); for (const a of [-46, 0, 46]) lamp.add(cyl(9, 9, 1, 24), '#fff3cf', { at: [a, -3, 0] }); lamp.add(slab(153, 1.2, 107), '#ffb060', { at: [0, -1, 0] }); w.glow.put(lamp, { x, y, z }); for (const a of [-46, 0, 46]) w.light(x + a, y - 5, z, 42, '#7a5a2a');
}

/* ---------- холодильник: въезд насквозь ---------- */
export function fridge(w) {
  const { x, z, a, long: L, half: W, high: H } = FRIDGE, y = w.track.at(850).y - 1.2, o = new Shape(), lit = new Shape(), ICE = ['#a9d2f0', '#e4f5ff'], SKIN = ['#d8433c', '#ff7a62'], box = (sx, sy, sz, c, at, turn) => o.add(cube(sx, sy, sz), c, { at, turn: turn ?? [0, 0, 0] });
  // −z по ходу. Стены: внутри белый пластик с рёбрами, снаружи красная эмаль
  for (const s of [-1, 1]) {
    box(2, H + 6, L, ICE, [s * (W + 1), H / 2 - 3, 0]); o.add(block(5, H + 14, L + 6, 2.2), SKIN, { at: [s * (W + 4.4), -9, 0] });
    for (let i = 0; i < 7; i++) box(.8, H, 1.2, '#e9f4fd', [s * (W - .4), H / 2, -L / 2 + (i + .5) * L / 7]);
    for (const h of [13, 25]) { box(11, .7, L - 4, '#bfe2f5', [s * (W - 5.5), h, 0]); lit.add(cube(.5, .9, L - 4), '#dff6ff', { at: [s * (W - 11), h, 0] }); }
  }
  box(W * 2 + 4, 2, L, ICE, [0, H + 1, 0]); o.add(block(W * 2 + 14, 6, L + 6, 2.4), SKIN, { at: [0, H + 2, 0] });
  for (const k of [-1, 1]) { const e = k * (L / 2 + 1.4); for (const s of [-1, 1]) box(4, H + 4, 2.6, '#f4f7fb', [s * (W + 2), H / 2 - 1, e]); box(W * 2 + 8, 4, 2.6, '#f4f7fb', [0, H + 2, e]); } // уплотнитель
  for (const q of [-1, 0, 1]) lit.add(cube(34, .6, 4.4), '#ffffff', { at: [0, H - .2, q * 17] }); lit.add(cube(W * 2, .7, .7), '#aeeaff', { at: [0, H - .6, L / 2 - .6] }).add(cube(W * 2, .7, .7), '#aeeaff', { at: [0, H - .6, -L / 2 + .6] });
  // Сосульки и иней по краю входа
  for (let i = 0; i < 26; i++) { const u = (i + .5) / 26 * 2 - 1, l = 2.4 + 4.6 * noise(i * 3.1, 2); o.add(new T.ConeGeometry(.8, l, 6), ['#8fd0f2', '#ffffff'], { at: [u * (W - 1), H + .4 - l / 2, L / 2 - 1.6 - i % 3 * .7], turn: [PI, 0, 0] }); }
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) o.add(ball(2.6, 10, 6), ['#cfe6f7', '#ffffff'], { at: [s * (W - 1.5), 1 + noise(i, 4) * 2, -L / 2 + (i + .5) * L / 9], size: [1.1, .8, 1.5] });
  // Полки: бутылки, банки, молоко, сыр, яйца
  const goods = [[bottle('#2f9a4a', '#ffd23f'), .62], [jar('#8f1430', '#e8344f', '#ffd23f'), .58], [carton(), .34], [egg(), .72], [bottle('#e2382f', '#fff8e6'), .62], [cheese(), .5], [jar('#d98a0f', '#ffc94a', '#5b8de0'), .58], [glass('#ff9a2e', '#ffc05a'), .64], [bottle('#3f8fe0', '#ffffff'), .62], [lemon(), .85], [strawberry(), 1.2]];
  for (const s of [-1, 1]) for (const [n, h] of [13.4, 25.4].entries()) for (let i = 0; i < 8; i++) { const [g, k] = goods[(i * 3 + n * 5 + (s > 0 ? 4 : 0)) % goods.length]; o.shape(g, { at: [s * (W - 5.2), h, -L / 2 + 5 + i * 6.7], turn: [0, -s * PI / 2 + (i % 3 - 1) * .3, 0], size: Math.min(k * .9, .6) }); }
  // Дверца распахнута наружу, на ней тоже полки и магниты
  const door = new Shape().add(block(W * 2 + 10, H + 14, 6, 2.6), SKIN).add(slab(W * 2, H + 2, 1), ICE, { at: [0, 5, 3.4] }); for (const h of [8, 21, 34]) { door.add(slab(W * 2 - 6, 1, 8), '#bfe2f5', { at: [0, h, 7] }).add(slab(W * 2 - 6, 4, .5), '#d6effb', { at: [0, h, 11] }); for (let i = 0; i < 7; i++) { const [g, k] = goods[(i * 2 + h) % goods.length]; door.shape(g, { at: [-W + 9 + i * 8.6, h + 1, 7], turn: [0, i, 0], size: Math.min(.54, k * .9) }); } }
  door.add(pipe([[W - 1, 22, -3], [W - 1, 24, -7], [W - 1, 40, -7], [W - 1, 42, -3]], 1.1, 16, 8), STEEL); for (const [u, h, c] of [[-12, 34, '#ffd23f'], [-2, 40, '#4fbfae'], [10, 30, '#fff8ea'], [-18, 46, '#5b8de0']]) door.add(cyl(3, 3, 1, 5), c, { at: [u, h, -3.4], turn: [PI / 2, 0, u] });
  o.shape(door, { at: [-(W + 7) - Math.cos(.5) * (W + 5), -9, L / 2 + 3 + Math.sin(.5) * (W + 5)], turn: [0, .5 + PI, 0] });
  const m = w.own(new T.Mesh(o.geometry(), w.solid)), g = w.own(new T.Mesh(lit.geometry(), new T.MeshBasicMaterial({ vertexColors: true }))); for (const q of [m, g]) { q.position.set(x, y, z); q.rotation.y = -a; } m.name = 'fridge'; g.name = 'fridgelit';
  const at = (u, v, h) => [x + Math.cos(a) * u + Math.sin(a) * v, y + h, z + Math.sin(a) * u - Math.cos(a) * v]; // u вправо, v по ходу
  for (const q of [-1, 0, 1]) { const p = at(0, q * 17, H - 3); w.light(...p, 30, '#4a7fa8'); }
  // Холодный туман стекает наружу у входа и выхода
  w.own(jets([-1, 1].flatMap(k => [-1, 1].map(s => ({ at: at(s * 25, k * (L / 2 + 1), 5), dir: [Math.sin(a) * k * 5 - Math.cos(a) * s * 1.2, -.6, -Math.cos(a) * k * 5 - Math.sin(a) * s * 1.2], spread: 1.6, n: 16, wide: 4 }))), w.air, { fall: .4, life: 3.4, size: [4, 11], colors: ['#dff4ff', '#ffffff'], power: .2, soft: true }));
  w.own(jets([[0, 0]].flatMap(() => [-18, -6, 6, 18].map(v => ({ at: at(0, v, H - 4), dir: [0, -4.2, 0], spread: 2.2, n: 34, wide: 21 }))), w.air, { fall: .6, life: 7, size: [.42, .3], colors: ['#ffffff', '#d6f1ff'], power: .9 })); // иней сыплется
}

/* ---------- шоколадный фонтан ---------- */
export function fountain(w, x, z, k = 1) {
  const y = w.ground.height(x, z) - .4, o = new Shape(), tiers = [[13, 0, 5], [8.6, 13, 3.4], [5.2, 22, 2.4]];
  for (const [r, h, d] of tiers) o.add(lathe([[0, h + .4], [r * .55, h + .6], [r * .95, h + d * .7], [r + .9, h + d], [r + .4, h + d + .5], [r - .5, h + d - .1], [0, h + d - .1]], 34), steel); o.add(cyl(2.2, 1.5, 27, 14), STEEL).add(cyl(9, 7, 1.2, 24), STEEL);
  const m = w.own(new T.Mesh(o.geometry(), w.solid)); m.position.set(x, y, z); m.scale.setScalar(k); m.name = 'thing';
  const pour = (r0, h0, r1, h1) => { const p = []; for (let i = 0; i <= 10; i++) { const t = i / 10; p.push([mix(r1, r0, Math.sqrt(t)), mix(h1, h0, 1 - (1 - t) ** 2)]); } const g = lathe(p, 40); return g; }, look = { low: '#3a1609', high: '#8a4722', foam: '#c98450', speed: 7, scale: [40, 11], edge: 0, foamy: .78, body: 'c+=vec3(.9,.62,.4)*pow(abs(nn.z*.6-nn.x*.6),10.)*.7;' };
  for (const [a, b, c, d] of [[5.9, 24.5, 7.6, 16], [9.4, 16.6, 11.4, 4.6]]) { const g = w.own(flow(pour(a, b, c, d), w.air, look)); g.position.set(x, y, z); g.scale.setScalar(k); }
  const pool = new Shape(); for (const [r, h] of [[12.6, 4.7], [8.4, 16.1], [5, 24.1]]) pool.add(cyl(r, r * .97, .3, 34), ['#5a2611', '#7a3a1c'], { at: [0, h, 0] }); pool.add(lathe([[0, 31.5], [1.6, 30.8], [2.6, 28.4], [3.6, 25], [4.6, 24.2]].reverse(), 24), ['#6a3016', '#a8623a']); const q = w.own(new T.Mesh(pool.geometry(), w.solid)); q.position.set(x, y, z); q.scale.setScalar(k); q.name = 'thing';
  w.taken.push({ x, z, r: 14 * k }); w.spot({ x, z, r: 18 * k });
}

/* ---------- торт со свечами: виден отовсюду ---------- */
export function tower(w, x, z, k = 1) {
  const y = w.ground.height(x, z) - .4, o = new Shape(), glow = [], cream = ['#ffe3ea', '#ffffff'];
  o.add(lathe([[0, 0], [9, 0], [10, 2], [6, 5], [6, 9], [26, 11], [27, 12.4], [0, 12.4]], 40), ['#b8d8e0', '#ffffff']);
  for (const [r, h, d, c, e] of [[23, 12, 13, '#ff8fae', '#e5587c'], [16.5, 25, 12, '#fff0d8', '#f2b56a'], [10.5, 37, 11, '#8fe0d0', '#3aa7a0']]) {
    o.add(cyl(r, r, d, 48), [blend(c, e, .35), c], { at: [0, h, 0] }); const n = Math.round(r * 1.25); for (let i = 0; i < n; i++) { const q = i / n * TAU, l = 2 + 2.2 * noise(i * 2.3, h); o.add(ball(1.5, 9, 7), cream, { at: [Math.sin(q) * r, h + d - l * .6, Math.cos(q) * r], size: [1, l * .8, .7], turn: [0, q, 0] }).add(ball(1.55, 9, 6), cream, { at: [Math.sin(q) * (r - .2), h + .7, Math.cos(q) * (r - .2)], size: [1, .8, 1] }); }
    o.add(cyl(r + .5, r, 1.5, 48), cream, { at: [0, h + d - .2, 0] }); const m = Math.round(r * .62); for (let i = 0; i < m; i++) { const q = (i + .5) / m * TAU; o.shape(strawberry(), { at: [Math.sin(q) * (r - 2.6), h + d + 5.6, Math.cos(q) * (r - 2.6)], turn: [PI, 0, 0], size: .8 }); }
  }
  for (let i = 0; i < 7; i++) { const q = i / 6 * TAU, R = i < 6 ? 6 : 0, c = ['#ff5a7a', '#5bd0e8', '#ffd23f'][i % 3]; for (let j = 0; j < 5; j++) o.add(cyl(.7, .7, 2, 10), j % 2 ? '#ffffff' : c, { at: [Math.sin(q) * R, 49 + j * 2, Math.cos(q) * R] }); glow.push([Math.sin(q) * R, 60.6, Math.cos(q) * R]); }
  const m = w.own(new T.Mesh(o.geometry(), w.solid)); m.position.set(x, y, z); m.scale.setScalar(k); m.name = 'thing';
  const flame = lathe([[0, -1.2], [.7, -.6], [.85, .2], [.5, 1.4], [0, 2.8]], 10), fire = new T.InstancedMesh(flame, new T.MeshBasicMaterial({ color: '#ffe08a' }), glow.length), d = new T.Object3D(); fire.name = 'glow'; fire.frustumCulled = false;
  w.own(fire, t => { glow.forEach(([a, b, c], i) => { const s = 1 + (w.calm ? 0 : .16 * Math.sin(t * 9 + i * 2) + .1 * Math.sin(t * 23 + i)); d.position.set(x + a * k, y + b * k, z + c * k); d.scale.set(k * 1.2, k * 1.3 * s, k * 1.2); d.rotation.set(0, 0, w.calm ? 0 : .12 * Math.sin(t * 5 + i)); d.updateMatrix(); fire.setMatrixAt(i, d.matrix); }); fire.instanceMatrix.needsUpdate = true; });
  for (const [a, b, c] of glow) w.light(x + a * k, y + b * k, z + c * k, 9 * k, '#ff9a3c'); w.light(x, y + 60 * k, z, 44 * k, '#6a3410');
  w.taken.push({ x, z, r: 27 * k }); w.spot({ x, z, r: 32 * k });
}

/* ---------- нож рубит морковь ---------- */
export function chopper(w, x, z, turn, k = 1) {
  const y = w.ground.height(x, z) - .3, o = new Shape().add(block(48, 3, 26, 1.2), ['#a8693a', '#dda56a']).add(block(4, 2.4, 14, 1), '#7a4a28', { at: [-21, .9, 0] }), carrot = new Shape().add(new T.CylinderGeometry(3.6, 1, 26, 18).rotateZ(-PI / 2), (a, b, c) => blend('#e0701c', '#ff9c3e', clamp(.5 + b * .14)), { at: [10, 6.4, 0] });
  for (let i = 0; i < 5; i++) carrot.add(leaf(8, t => 1.1 * (1.05 - t), t => 3 * Math.sin(t * 2), { rows: 3 }), ['#3f8a34', '#8fd05a'], { at: [22, 6.4, 0], turn: [0, PI / 2 + (i - 2) * .35, 0] }); o.shape(carrot, { at: [-1, 0, 0] });
  for (let i = 0; i < 9; i++) o.shape(coin(3.4 - i * .12, 1.3, '#d9702a', '#ff9a3c', '#ffc47a'), { at: [-7 - i * 2.1, 6 - i * .22, Math.sin(i) * .6], turn: [0, 0, .25 + i * .05] });
  const m = w.own(new T.Mesh(o.geometry(), w.solid)); m.position.set(x, y, z); m.rotation.y = turn; m.scale.setScalar(k); m.name = 'thing';
  const b = new Shape().add(cut([[-16, 0], [12, 0], [14, 1.4], [14, 8.6], [-6, 8.6], [-13, 5.4]], .5, .16), (a, c) => blend('#8a9bb0', '#ffffff', clamp(.3 + c * .07 + .2 * Math.sin(a * .3)))).add(block(17, 3.4, 2.6, .9), ['#34211c', '#6a4434'], { at: [22.4, 5, 0] }); for (const a of [17, 22, 27]) b.add(cyl(.55, .55, 3, 8).translate(0, -1.5, 0), '#f0cf7a', { at: [a, 6.8, 0], turn: [PI / 2, 0, 0] });
  const knife = w.own(new T.Mesh(b.geometry(), w.solid), t => { const q = w.calm ? .3 : t * 2.6 % 2, up = q < 1 ? smooth(q) * 9 : (1 - (q - 1) ** 3) * 9 * (q < 1.6 ? 1 - smooth(q, 1.2, 1.5) : 0), c = Math.cos(turn), s = Math.sin(turn); knife.position.set(x + -4.6 * c * k, y + (3.2 + up) * k, z + 4.6 * s * k); knife.rotation.set(0, turn + PI / 2, up * .012); }); knife.scale.setScalar(k); knife.name = 'thing'; knife.userData.still = false;
  w.taken.push({ x, z, r: 24 * k }); w.spot({ x, z, r: 26 * k });
}

/* ---------- арки ---------- */
export function citrus(G, a = '#ff8a1e', b = '#ffc65a') { // долька апельсина над дорогой: корка, белое и мякоть зубцами
  const o = new Shape(), n = 9; o.add(ring(G + 5, 1.5, 8, 48, PI), [blend(a, '#7a2a00', .2), a], { size: [1, 1, 1.5] }).add(ring(G + 3.6, .9, 6, 48, PI), '#fff3dc', { size: [1, 1, 2] });
  for (let i = 0; i < n; i++) { const q = (i + .5) / n * PI, w = PI / n * .44, p = (r, t) => [Math.cos(q + t) * r, Math.sin(q + t) * r]; o.add(cut([p(G + 3, -w), p(G + 3.2, 0), p(G + 3, w), p(G + .3, w * .8), p(G, 0), p(G + .3, -w * .8)], 2.2, .25), [a, b]); } return o;
}
export function melon(P) { // арбузная долька над въездом в жёлоб
  const o = new Shape(), R = P; o.add(ring(R + 3.4, 1.3, 8, 50, PI), (x, y) => Math.sin(Math.atan2(y, x) * 26) > .1 ? C('#1f7a3a') : C('#8fd45e'), { size: [1, 1, 1.4] }).add(ring(R + 2, .9, 6, 46, PI), '#f0ffd8', { size: [1, 1, 2] }).add(ring(R + .7, 1, 6, 46, PI), ['#ff4a5c', '#ff7a80'], { size: [1, 1, 1.9] });
  for (let i = 0; i < 15; i++) { const q = (i + .5) / 15 * PI; for (const k of [-1, 1]) o.add(ball(.42, 7, 5), '#2a1a1e', { at: [Math.cos(q) * (R + .8), Math.sin(q) * (R + .8), k * 1.85], size: [.7, 1.3, .5], turn: [0, 0, q - PI / 2] }); } return o;
}
export function peel(R) { // воротник трубы: ломтик лайма, из него торчит соломинка
  const o = new Shape().add(ring(R + 5.4, 1, 8, 48), ['#3f9a2e', '#8fdc4a'], { size: [1, 1, 1.5] }).add(ring(R + 4.2, .7, 6, 44), '#f4ffe0', { size: [1, 1, 1.8] }); const n = 14; for (let i = 0; i < n; i++) { const q = i / n * TAU, w = PI / n * .86, p = (r, t) => [Math.cos(q + t) * r, Math.sin(q + t) * r]; o.add(cut([p(R + 3.6, -w), p(R + 3.8, 0), p(R + 3.6, w), p(R + .5, w * .8), p(R + .5, -w * .8)], 1.6, .2), ['#a8e05a', '#e0ff9a']); } return o;
}
export function bagel() { // сушка с маком: кольцо в полёте
  const o = new Shape().add(ring(3.75, .92, 10, 30), (x, y, z) => blend('#c9742a', '#ffc873', clamp(.5 + z * .5 + noise(x * 2, y * 2) * .3))); for (let i = 0; i < 40; i++) { const q = i * 2.4, t = .5 + (i * 7 % 10) * .2; o.add(ball(.13, 5, 4), '#2a2030', { at: [Math.cos(q) * (3.75 + Math.cos(t) * .92), Math.sin(q) * (3.75 + Math.cos(t) * .92), Math.sin(t) * .92 * (i % 2 ? 1 : -1)] }); } return o;
}
