// «Большая кухня»: завтрак на столе, доска с ножом, полёт над кастрюлей борща, раскалённая плита, соломинка с газировкой, холодильник, арбузный жёлоб и пекарня.
// Дорога в track.js. Посуда и еда в kitchen-food.js, большие места в kitchen-places.js, здесь тема и расстановка. По метрам макета: стол до 224 вправо, дальше к окну плита.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, Shape, picture, ball, cyl, cube, slab, block, brick, ring, lathe, pipe, cut, leaf } from './world-kit.js';
import { CORE as TUBE } from './track.js';
import { soft } from './world-parking.js';
import { jets, beam, lens } from './light.js';
import * as food from './kitchen-food.js';
import { STOVE, POT, COILS, FRIDGE, STOVE_, HOT_, GLASS_, COLD_, pot, hood, fridge, fountain, tower, chopper, citrus, melon, peel, bagel } from './kitchen-places.js';
const { STEEL, steel, mug, teapot, plates, cup, books, cookies, donut, fork, spoon, jar, shaker, carton, cheese, lemon, strawberry, candy, cake, mill, egg, toast, steam, cupcake, glass, cereal, bottle, donutGate, pinGate, sausages, boardGate, coin, slice, ginger, apple } = food;

const X0 = -76, X1 = 404, Z0 = -240, Z1 = 224, FLOOR = -74, WALL = { x0: -176, x1: 508, z0: -330, z1: 318, top: 214 };
const tone = new T.Color(); Object.assign(FRIDGE, { x: 270, z: 104, a: -1.839 });

const theme = {
  quiet: .3,
  look: { shade: .13, rim: ['#ffe2b0', .34], haze: ['#ffdf9c', .6], glow: { cut: .84, power: .46 }, grade: { sat: 1.14, tone: [1.01, 1, .99], deep: .2, edge: .24 },
    // Холодильник светит холодом, от конфорок и борща тёплые и синие отсветы, на последнем круге за окном вечер, и плита горит ярче
    get air() { return `{${COLD_()}c*=mix(vec3(1.),vec3(.62,.90,1.2),ice_);c+=vec3(.0,.02,.05)*ice_;
      {float w=length(at.xz-vec2(316.,-74.));c+=diffuseColor.rgb*vec3(1.,.22,.04)*(.30+.25*last_)*smoothstep(78.,30.,w)*(1.-.6*max(N.y,0.));float q=length(at.xz-vec2(267.,-121.));c+=diffuseColor.rgb*vec3(.08,.26,1.)*.5*smoothstep(66.,40.,q)*step(at.y,14.);}
      c*=mix(vec3(1.),vec3(.68,.52,.80),last_*(1.-.7*ice_));}`; } },
  drift: { n: 260, box: 54, size: [.04, .12], colors: ['#fff2c8', '#ffe2a0'], speed: [.25, .08, .2], sway: .9, add: true, power: .55 }, // пылинки в луче из окна
  ice: ['#8ccbee', '#ffffff'], // иней в холодильнике
  belt: ['#ff5a1e', '#ffd27a'], // раскалённая полоса плиты
  cut: { low: '#6a4a3a', high: '#7a5846', side: '#a5856a',
    draw(c, { half, edge, tile, rnd }) { // орех вдоль хода, желобок для сока, следы ножа
      c.fillStyle = '#a08068'; c.fillRect(-edge, 0, edge * 2, tile); const n = 6, w = half * 2 / n; for (let i = 0; i < n; i++) { c.fillStyle = ['#6b4c3c', '#75543f', '#664838', '#705040', '#7a5946', '#694a3a'][i]; c.fillRect(-half + i * w, 0, w + .02, tile); c.fillStyle = 'rgba(40,22,16,.35)'; c.fillRect(-half + i * w - .03, 0, .06, tile); }
      for (let i = 0; i < 40; i++) { const x = (rnd() * 2 - 1) * (half - .9), y = rnd() * tile, a = (rnd() - .5) * 1.6, l = .7 + rnd() * 1.6; c.strokeStyle = 'rgba(214,176,146,.28)'; c.lineWidth = .05; for (const o of [-tile, 0, tile]) { c.beginPath(); c.moveTo(x - l, y + o - a * .5); c.lineTo(x + l, y + o + a * .5); c.stroke(); } }
      for (const k of [-1, 1]) { c.fillStyle = 'rgba(34,18,12,.5)'; c.fillRect(k * (half - 1) - .16, 0, .32, tile); c.fillStyle = '#ffd84a'; c.fillRect(k * (half - .3) - .2, 0, .4, tile); }
      c.globalAlpha = .45; c.fillStyle = '#ffd84a'; for (const q of [1.6, 8.1]) { c.beginPath(); for (const [x, y] of [[-1.5, 0], [0, 1.6], [1.5, 0], [1.5, 1.1], [0, 2.7], [-1.5, 1.1]]) c.lineTo(x, y + q); c.fill(); } c.globalAlpha = 1; },
    get curb() { const cu = soft(slice(1.02, .55, '#3f7a3c', '#d4e4ac', '#e8f0cc'), .15), ca = soft(slice(.92, .6, '#d07a34', '#eda45c', '#f6c07e'), .25); return { step: 1.9, wide: .7, pieces: [cu, cu, ca] }; }, // кружки огурца и моркови
    get nose() { return new Shape().add(ball(1.15, 14, 9), ['#b8262a', '#ff6a50'], { at: [0, 1.02, 0], size: [1, .9, 1] }).add(cyl(.09, .07, .7, 5), '#4f8a34', { at: [0, 1.95, 0] }).shape((() => { const o = new Shape(); for (let i = 0; i < 5; i++) o.add(leaf(.8, t => .2 * (1.05 - t), t => .16 * Math.sin(t * 3), { rows: 2 }), '#5aa03c', { turn: [0, i / 5 * TAU, 0] }); return o; })(), { at: [0, 2, 0] }); },
    gate: p => { const o = new Shape(), wood = ['#c98a4a', '#f0c48a']; for (const k of [-1, 1]) o.add(cyl(.5, .42, 12, 9), wood, { at: [k * p, -.4, 0] }).add(ball(1.7, 14, 9), wood, { at: [k * p, 12.6, 0], size: [1, 1.35, .45] }).add(ball(1.2, 12, 7), '#a8703c', { at: [k * p, 12.7, .42], size: [1, 1.3, .4] }); return o.add(cube(p * 2, 3.3, .4), '#0c6a3c', { at: [0, 8.3, 0] }); }, // деревянные ложки
  },
  // Соломинка с газировкой: полосы закручены и бегут, вдоль стенок летят пузырьки, по дну спокойно
  tube: { low: '#ff9aa6', high: '#ffd9d2', ring: '#fff6f0', line: '#ffc4c4', ink: '#ffffff', glass: '#fff0f0', out: ['#ff4f74', '#fff4ee'], rib: '#ffffff', windows: false,
    skin: `float tw=p.x*1.5+p.y/24.-time_*.22,sw=abs(fract(tw)-.5)*2.,wd=fwidth(p.y)/12.+.03,sm=smoothstep(.5-wd,.5+wd,sw);vec3 A=vec3(.74,.03,.10),B=vec3(.90,.56,.50);c=mix(A,B,sm);
      float calm_=smoothstep(.46,.2,u);c=mix(c,vec3(.56,.13,.17)+.05*sm,calm_*.86);c*=.82+.3*u;
      for(int i=0;i<2;i++){float l=float(i);vec2 q=vec2(p.x*(9.+6.*l),p.y*(.34-.1*l)+time_*(5.+3.*l)),b=floor(q),e=fract(q)-.5;float h=h2(b+l*17.),R=.1+.24*h2(b+3.);vec2 o=(vec2(h2(b+5.),h2(b+8.))-.5)*.3;float d=length(e-o);c+=(vec3(1.,.8,.72)*smoothstep(.05,.0,abs(d-R))*.5+vec3(1.)*smoothstep(.09,.0,length(e-o+R*.4))*.6)*step(.5,h)*smoothstep(.16,.4,u);}
      c+=vec3(1.,.62,.45)*pow(max(0.,1.-abs(fract(p.y/46.-time_*.55)-.5)*2.),14.)*.5*smoothstep(.1,.5,u);`,
    get arch() { return citrus(17.6); }, gate: peel,
    get legs() { const o = new Shape().add(ring(TUBE + .9, .45, 6, 14, PI * .74), '#f6f8ff', { at: [0, TUBE, 0], turn: [0, 0, -PI / 2 - PI * .37] }); for (const k of [-1, 1]) for (let i = 0; i < 3; i++) o.add(block(2.8, 2.5, 2.8, .4), ['#9fd4ee', '#f2fbff'], { at: [k * (5.6 + i % 2 * .3), -6.8 + i * 2.4, 0], turn: [0, i * .4, 0] }); return o; } }, // кубики льда
  // Арбузный жёлоб: мякоть, у краёв косточки и корка
  bowl: { low: '#d8505a', high: '#ff6a70', line: '#fff0ea', out: ['#1f6e38', '#7fc94f'], lip: '#b8ec7a', lamp: '#ffe08a', gate: melon,
    draw(c, { wide, half, tile, rnd }) { const n = 48; for (let i = 0; i < n; i++) { const x = -wide + i * wide * 2 / n, m = Math.abs(x + wide / n) / wide; c.fillStyle = '#' + (m > .93 ? blend('#3f9a44', '#a6df6a', (m - .93) / .07) : m > .85 ? blend('#fff2e0', '#cdf0a0', (m - .85) / .08) : blend('#c9545c', '#ff5f68', smooth(m, .2, .75))).getHexString(); c.fillRect(x, 0, wide * 2 / n + .03, tile); }
      for (let i = 0; i < 420; i++) { const x = (rnd() * 2 - 1) * wide * .84, y = rnd() * tile, r = .1 + rnd() * .5; c.fillStyle = `rgba(255,${190 + rnd() * 50 | 0},190,${.05 + rnd() * .1})`; c.beginPath(); c.ellipse(x, y, r, r * 2.2, 0, 0, TAU); c.fill(); }
      for (const k of [-1, 1]) for (let i = 0; i < 26; i++) { const x = k * wide * (.44 + .36 * rnd()), y = rnd() * tile; for (const o of [-tile, 0, tile]) { c.fillStyle = 'rgba(120,16,30,.35)'; c.beginPath(); c.ellipse(x, y + o, .5, .82, .2 * k, 0, TAU); c.fill(); c.fillStyle = '#2a1519'; c.beginPath(); c.ellipse(x, y + o, .34, .62, .2 * k, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.ellipse(x - .1, y + o + .22, .08, .16, 0, 0, TAU); c.fill(); } }
      for (const k of [-1, 1]) { c.globalAlpha = .55; c.fillStyle = '#fff0ea'; c.fillRect(k * half - .1, 0, .2, tile); c.globalAlpha = 1; } },
    skin: 'vec3 R=reflect(-V,N);c+=vec3(1.,.85,.75)*pow(max(dot(R,normalize(vec3(-.45,.55,-.55))),0.),24.)*.5;c+=lit*vec3(.5,.05,.06)*pow(1.-max(dot(N,V),0.),3.);' },
  gorge: { floor: null, deep: 16, wall: ['#7a4524', '#e0a868'] },
  get ring() { return { a: '#ffb347', b: '#ffe2a8', shape: bagel(), trail: '#ffd98a' }; },
  landing: { low: '#3a3846', high: '#ff9a3c' },
  sky: { top: '#f0c48c', mid: '#ffdca6', low: '#ffd9a4', sun: [-.42, .34, -.86], glow: '#ffe0a0' },
  fog: ['#f8d3a0', 260, 1050], light: { hemi: ['#e6e4ff', '#a8705f', 1.42], sun: ['#ffcd86', 3.35, [-.5, .6, -.56]] }, shade: '#2b2350',
  ground: { x0: X0, x1: X1, z0: Z0, z1: Z1, cell: 4, tile: 12, base: (x, z) => .3 + 1.6 * noise(x * .03 + 7, z * .03) + .5 * Math.sin(x * .09 + z * .05),
    paint(x, z, d, h, k) { const n = noise(x * .05, z * .05); return tone.set('#ffffff').lerp(C('#dfe6ff'), n * .6).multiplyScalar(.9 + .1 * smooth(d, 12, 30)); },
    map: () => picture(512, 512, (c, W, H) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, W, H); c.fillStyle = 'rgba(64,132,222,.52)'; c.fillRect(0, 0, W / 2, H); c.fillRect(0, 0, W, H / 2); c.fillStyle = 'rgba(255,255,255,.13)'; for (let i = 0; i < W; i += 8) { c.fillRect(i, 0, 3, H); c.fillRect(0, i, W, 3); } }, true) },
  road: { ink: '#fff8e6', dark: '#5b3524', soft: .55,
    // Доски сменяются вафлей с сиропом, потом плиткой шоколада. У ворот-пончиков просыпана посыпка, у яблока варенье
    skin: `float s=way.y,b=smoothstep(296.,297.,s)*smoothstep(371.,370.,s),d=smoothstep(984.,985.,s)*smoothstep(1168.,1167.,s),m=max(smoothstep(24.,10.,abs(s-150.)),smoothstep(24.,10.,abs(s-985.))),j=smoothstep(26.,8.,abs(s-122.)),st=smoothstep(478.,479.,s)*smoothstep(690.,689.,s),ic=smoothstep(824.,826.,s)*smoothstep(886.,884.,s);
      if(b>0.&&side>.8){vec2 q=way/2.25,f=abs(fract(q)-.5),w=fwidth(q);float far=smoothstep(.5,.12,w.y),g=smoothstep(.30-w.x,.36+w.x,max(f.x,f.y)),y=n2(way*vec2(.22,.09)+5.);vec3 k=lit*mix(vec3(.60,.33,.11),vec3(.86,.56,.25),mix(.6,g,far));k*=1.-.22*far*smoothstep(.1,.32,f.y)*(1.-g);
        float t=smoothstep(.60,.64,y);vec3 R=reflect(-V,N);k=mix(k,lit*vec3(.52,.19,.035)+pow(max(R.y,0.),18.)*.12,t*.8);c=mix(c,k,b*smoothstep(.8,1.,side));}
      if(d>0.&&side>.8){vec2 q=way/vec2(4.5,4.),f=abs(fract(q)-.5),w=fwidth(q);float far=smoothstep(.5,.1,w.y),e=max(f.x,f.y),g=smoothstep(.40,.47,e);vec3 k=lit*mix(vec3(.34,.165,.085),vec3(.21,.09,.045),g*far);k*=1.+.35*far*smoothstep(.34,.40,e)*(1.-g);c=mix(c,k,d*smoothstep(.8,1.,side)*.94);}
      if(m>0.){vec2 q=way*.95,id=floor(q),f=fract(q)-.5;float r=h2(id),a=r*40.;vec2 o=(vec2(h2(id+3.),h2(id+9.))-.5)*.5,v=f-o;v=mat2(cos(a),sin(a),-sin(a),cos(a))*v;vec3 t=r<.72?vec3(1.,.30,.45):r<.8?vec3(1.,.72,.12):r<.9?vec3(.15,.62,.82):vec3(1.);c=mix(c,lit*t,step(.62,r)*m*smoothstep(.1,.06,abs(v.y))*smoothstep(.28,.24,abs(v.x))*step(.2,side));}
      if(j>0.&&side>0.){float y=smoothstep(.60,.63,n2(way*vec2(.3,.18)+11.)*j);vec3 R=reflect(-V,N);c=mix(c,lit*vec3(.50,.02,.06)+pow(max(dot(R,normalize(vec3(-.5,.6,-.56))),0.),30.)*.6,y*.82);}
      if(st>0.){${HOT_}float in_=smoothstep(.0,.5,side),w=pow(1.-max(V.y,0.),3.);vec3 k=mix(vec3(.17,.18,.21)*(.6+.5*lit),vec3(.034,.036,.052),in_)+mix(vec3(.10,.09,.12),vec3(1.,.70,.40),clamp(-V.x*.7-V.z*.8,0.,1.))*w*.34;
        k+=hot*mix(.45,1.,in_)*mix(.42,1.,smoothstep(2.,8.,abs(way.x)));float ln=smoothstep(.34,.16,abs(side-.9));k=mix(k,vec3(1.,.42,.10)*(1.1+.5*beat_),ln*.9);k+=vec3(.55,.5,.5)*smoothstep(.22,.1,abs(way.x))*step(.5,fract(s/6.5));c=mix(c,k,st);}
      if(ic>0.){vec2 q=way/vec2(4.5,4.5),f=abs(fract(q)-.5),w=fwidth(q);float g=smoothstep(.47-w.x,.49,max(f.x,f.y));c=mix(c,lit*mix(vec3(.62,.80,.93),vec3(.9,.97,1.),n2(way*.5)*.6)*(1.-.25*g),ic*.92);}`,
    draw(c, { edge, half, tile, rnd }) {
      c.fillStyle = '#6fa59c'; c.fillRect(-edge, 0, edge * 2, tile); for (const k of [-1, 1]) { c.fillStyle = '#f6f2e2'; for (const [d, w] of [[half + 1.3, .32], [half + 1.95, .16], [edge - 1.7, .16], [edge - 1.2, .32]]) c.fillRect(k * d - w / 2, 0, w, tile); c.fillStyle = 'rgba(255,255,255,.1)'; for (let y = 0; y < tile - .01; y += tile / 80) c.fillRect(k > 0 ? half : -edge, y, edge - half, tile / 170); }
      const n = 8, w = half * 2 / n, tones = ['#dcb588', '#e3bf94', '#d4ab7c', '#dfb98c', '#d9b081', '#e6c49a', '#d6ae7e', '#deb789']; // доски вдоль хода, стыки вразбежку
      for (let i = 0; i < n; i++) { const x = -half + i * w, cutAt = (i * 3 % n) / n * tile; for (let q = 0; q < 2; q++) { c.fillStyle = tones[(i * 2 + q * 3) % 8]; const a = cutAt + q * tile / 2; for (const o of [-tile, 0]) c.fillRect(x, a + o, w, tile / 2); }
        c.save(); c.beginPath(); c.rect(x, 0, w, tile); c.clip(); for (let j = 0; j < 9; j++) { const px = x + rnd() * w, a = .1 + rnd() * .2; c.strokeStyle = `rgba(150,88,38,${.08 + rnd() * .12})`; c.lineWidth = .04 + rnd() * .06; c.beginPath(); for (let y = 0; y <= 40; y++) c.lineTo(px + Math.sin(y / 40 * TAU * (1 + j % 3) + j) * a, y / 40 * tile); c.stroke(); } c.restore();
        c.fillStyle = 'rgba(112,62,26,.6)'; c.fillRect(x - .035, 0, .07, tile); for (const q of [0, .5]) { const y = (cutAt + q * tile) % tile; c.fillRect(x, y - .04, w, .08); } }
      for (const k of [-1, 1]) { c.fillStyle = 'rgba(92,48,20,.5)'; c.fillRect(k > 0 ? half - .75 : -half, 0, .75, tile); c.fillStyle = '#fff8e6'; c.fillRect(k * (half - .55) - .17, 0, .34, tile); c.fillStyle = '#ff7d9c'; const m = 26; for (let i = 0; i < m; i++) { c.beginPath(); c.ellipse(k * (half - .55), (i + .5) / m * tile, .13, .13, 0, 0, TAU); c.fill(); } }
      c.fillStyle = '#fff8e6'; for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(-.21, (i + .25) * tile / 4, .42, tile / 8, .21); c.fill(); }
    } },
  curb: { step: 2.1, wide: 1, get pieces() { return [['#e9e4ee', '#ffffff'], ['#f28fb0', '#ffc2d4']].map(([a, b]) => new Shape().add(brick(1, 1.15, 1.98, .16), (x, y, z) => blend(a, b, smooth(y, 0, 1)))); } },
  spring: { base: '#ff4f86', cap: '#ff4f86', ink: '#ffe3ec', round: true },
  pad: { low: '#e5326b', high: '#ffe27a', rim: '#fff8e6' }, ramp: { low: '#7a4327', high: '#ffe9c4' },
  sign: { post: '#c98a4a', rim: '#fff8e6', back: '#1f9c90', ink: '#ffffff' },
  arch: { back: '#1f9c90', edge: '#0d5049', ink: '#fff8e6', check: ['#fff8e6', '#7a4327'],
    post: () => new Shape().shape(fork(), { at: [0, 9, 0], turn: [PI / 2, 0, 0], size: [.62, .8, .55] }).add(block(2.6, 1.8, 2.6, .5), ['#ffe27a', '#fff3c0'], { at: [0, -.2, 0] }),
    beam: p => new Shape().add(cyl(.55, .55, p * 2 + 2, 10).translate(0, -p - 1, 0), ['#c98a4a', '#e8b878'], { at: [0, 14.2, 0], turn: [0, 0, PI / 2] }).add(cyl(.45, .45, p * 2, 8).translate(0, -p, 0), '#d9a05c', { at: [0, 9.8, 0], turn: [0, 0, PI / 2] }).add(cube(p * 1.72, 3.6, .5), '#14766c', { at: [0, 11.9, 0] }) },
  mover: (w, m) => roller(m.kind),
  build,
};
export default theme;

/* ---------- бегуны ---------- */
function roller(kind) {
  if (kind === 'apple') return apple(); const g = new T.Group(), o = new Shape(), red = kind === 'cherry', lime = kind === 'lime';
  if (lime) o.add(ball(1.55, 22, 14), (x, y, z) => blend('#4f9a24', '#b8e84a', clamp(.5 + .3 * Math.sin(Math.atan2(z, x) * 9) + y * .1)), { size: [1.12, 1, 1] }); else o.add(ball(1.55, 22, 14), (x, y) => blend('#b8101f', '#ff5a3c', clamp(.5 + y * .3)), { size: [1, .92, 1] });
  if (red) o.add(pipe([[0, 1.3, 0], [.3, 2.2, 0], [1, 2.9, .2]], .09, 6, 5), '#5a7a2a'); if (kind === 'tomato') for (let i = 0; i < 6; i++) o.add(leaf(1, t => .24 * (1.1 - t), t => .12 * Math.sin(t * 3), { rows: 2 }), '#3f9a35', { at: [0, 1.4, 0], turn: [.35, i / 6 * TAU, 0] });
  for (const k of [-.45, .45]) o.add(ball(.32, 9, 7), '#ffffff', { at: [k, .35, 1.36], size: [1, 1.2, .5] }).add(ball(.16, 7, 5), '#231a20', { at: [k * .92, .32, 1.53] }); o.add(ring(.32, .07, 4, 8, PI), '#4a1018', { at: [0, -.05, 1.52], turn: [0, 0, PI] });
  const m = new T.Mesh(o.geometry(), new T.MeshLambertMaterial({ vertexColors: true })); m.position.y = 1.15; m.scale.setScalar(.74); m.rotation.order = 'ZYX'; g.add(m); return { group: g, pose(d) { m.rotation.z = -d / 1.15; } };
}
function pan() { // сковорода с яичницей
  const o = new Shape().add(lathe([[0, 0], [24, 0], [27, 2], [30, 8], [29, 8.4], [26, 3], [0, 2]], 44), (x, y, z) => y > 7.6 ? C('#8a8fa0') : blend('#1c1c26', '#44465a', y / 9)).add(block(9, 3.4, 44, 1.6), ['#3a2018', '#7a4630'], { at: [0, 5, 48], turn: [-.12, 0, 0] });
  for (const [x, z, k] of [[-9, -6, 1], [9, 5, 1.1], [-5, 13, .8]]) { const g = new T.CircleGeometry(9.5 * k, 34), p = g.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), q = 1 + .13 * Math.sin(a * 3 + x) + .07 * Math.sin(a * 7); p.setXY(i, p.getX(i) * q, p.getY(i) * q); } o.add(g, '#fffdf4', { at: [x, 3, z], turn: [-PI / 2, 0, 0] }).add(ball(3.6 * k, 18, 9), ['#ff9d1c', '#ffcf4a'], { at: [x + 1, 3, z], size: [1, .62, 1] }); }
  return o;
}
const garlic = () => new Shape().add(ball(5, 18, 12), (x, y, z) => blend('#e8d8e4', '#ffffff', .5 + .5 * Math.sin(Math.atan2(z, x) * 8)), { at: [0, 4.2, 0], size: [1, .84, 1] }).add(lathe([[0, 0], [1.9, 0], [.9, 3], [.8, 6], [0, 6.2]], 10), ['#f4e6d0', '#d9c49a'], { at: [0, 7.6, 0] }).floor(1.4, .65);
const matchbox = () => { const o = new Shape().add(slab(22, 6, 13), '#f2c230').add(slab(22.1, 6.1, 9), '#c8392e', { at: [0, 0, 0] }).add(slab(22.2, 4, 13.2), '#7a4a38', { at: [0, 1, 0] }).add(slab(8, 4.6, 12), ['#e8c9a0', '#fff0d0'], { at: [13, .6, 0] }); for (let i = 0; i < 5; i++) o.add(cube(15, .8, .8), '#f0d09a', { at: [16 + i, 6.2 + i * .3, -4 + i * 2] }).add(ball(1, 8, 6), '#c8202c', { at: [24 + i, 6.2 + i * .3, -4 + i * 2] }); return o.floor(1.4, .65); };

/* ---------- округа ---------- */
function build(w) {
  const { land, glow, ground, rnd, track } = w, puff = steam(w), h = ground.height, L = track.length;
  const onStove = (x, z) => x > 223 && z < -36, big = (shape, x, z, { r, turn = 0, far = 8, shade = r * 1.25, size = 1 }) => { const [a, b, q] = w.best(x, z, far); const k = Math.min(size, q / r); if (k < .5) return null; return { ...w.set(shape, a, b, { r: r * k, turn, size: k, shade: shade * k, force: true, sink: .3 }), k }; };
  const claim = (x, z, r) => w.taken.push({ x, z, r });

  /* ---------- стол: скатерть, стекло плиты, мука у пекарни ---------- */
  const cloth = w.lam({ map: theme.ground.map(), vertexColors: true }, { key: 'kitchen-table', skin: `${STOVE_}${COLD_()}
    float fl=smoothstep(150.,90.,at.x)*smoothstep(62.,88.,at.z)*smoothstep(.42,.72,n2(at.xz*.045)*.7+n2(at.xz*.21)*.3);c=mix(c,lit*vec3(.95,.90,.83),fl*.85);
    c=mix(c,lit*vec3(.80,.92,1.)*(.86+.14*step(.06,min(abs(fract(at.x/6.)-.5),abs(fract(at.z/6.)-.5)))),ice_);
    if(st>0.){${HOT_}${GLASS_}}` });
  const flight = track.skies[0], line = [], paved_ = []; for (let s = flight.s + 5; s < flight.s + flight.len - 13; s += 3) { const p = track.at(s); line.push([p.x, p.z]); } for (const [a, b] of [[flight.s - 60, flight.s], [flight.s + flight.len - 8, 700]]) for (let s = a; s < b; s += 3) { const p = track.at(s); paved_.push([p.x, p.z]); }
  const far2 = (list, x, z) => { let d = 1e9; for (const [a, b] of list) d = Math.min(d, (a - x) ** 2 + (b - z) ** 2); return Math.sqrt(d); }, floor = (x, z, y) => x < 214 || z > -30 ? y : mix(y, STOVE, smooth(far2(paved_, x, z), track.edge + 3, track.edge + 24) * smooth(x, 214, 232) * smooth(-z, 30, 50)); // плита ниже стола, дорога к ней спускается
  const done = new Set(); w.group.traverse(o => { if (!o.isMesh || (o.name !== 'ground' && o.name !== 'verge')) return; o.material = cloth; if (o.name === 'verge') return; const p = o.geometry.attributes.position; if (done.has(p)) return; done.add(p);
    const n = o.geometry.attributes.normal, X = p.array; for (let i = 0; i < p.count; i++) if (onStove(X[i * 3] + 12, X[i * 3 + 2] - 8)) X[i * 3 + 1] = floor(X[i * 3], X[i * 3 + 2], X[i * 3 + 1]); const q = new T.BufferGeometry(), idx = [], nx = Math.round((ground.x1 - ground.x0) / 4) + 1; q.setAttribute('position', p); for (let i = 0; i + nx + 1 < p.count; i++) if ((i + 1) % nx) idx.push(i, i + nx, i + 1, i + 1, i + nx, i + nx + 1); q.setIndex(idx); q.computeVertexNormals(); for (let i = 0; i < p.count; i++) if (X[i * 3] > 210 && X[i * 3 + 2] < -28) n.setXYZ(i, q.attributes.normal.getX(i), q.attributes.normal.getY(i), q.attributes.normal.getZ(i)); q.dispose(); });
  const low = (shape, x, z, o = {}) => { land.put(shape, { x, y: floor(x, z, h(x, z)) - .1, z, ...o }); claim(x, z, 8); };

  /* ---------- большие места ---------- */
  pot(w); hood(w, 292, 104, -128); fridge(w); fountain(w, ...w.best(48, 118, 8).slice(0, 2), clamp(w.best(48, 118, 8)[2] / 14, .7, 1.15)); tower(w, 196, 26, 1.25); chopper(w, 168, -116, .75, 1.02);
  for (const [x, z, r] of [[POT.x, POT.z, 52], [FRIDGE.x, FRIDGE.z, 46], [FRIDGE.x + 24, FRIDGE.z + 22, 40], [330, 150, 40], [COILS[0][0], COILS[0][1], 26]]) claim(x, z, r);
  // На плите: сковорода с яичницей, чайник свистит, соль, спички, чеснок
  low(pan(), COILS[1][0], COILS[1][1], { turn: 2.5 }); w.own(jets([{ at: [COILS[1][0], STOVE + 5, COILS[1][1]], dir: [0, 6, 0], spread: 3, n: 40, wide: 18 }], w.air, { fall: 9, life: .8, size: [.6, .3], colors: ['#fff0c0', '#ffd27a'], power: .8 }));
  low(teapot(), COILS[2][0] + 14, COILS[2][1], { turn: .4, size: 1.7 }); { const x = COILS[2][0] + 14 + Math.cos(.4) * 32, z = COILS[2][1] - Math.sin(.4) * 32; w.own(jets([{ at: [x, STOVE + 27, z], dir: [7, 6, -2], spread: 1.6, n: 26, wide: .6 }], w.air, { fall: -2, life: 1.9, size: [1.8, 9], colors: ['#ffffff', '#fff2e4'], power: .3, soft: true })); }
  low(shaker(STEEL, ['#f6f8ff', '#ffffff']), 372, -112, { size: 1.9 }); low(shaker(STEEL, ['#6b4a3a', '#a87a5c']), 384, -90, { size: 1.9 }); low(mill(), 376, -52, { size: 1.3 }); low(matchbox(), 246, -62, { turn: .5, size: 1.1 }); low(garlic(), 268, -56, { size: 1.5 }); low(garlic(), 282, -48, { size: 1.1, turn: 1 }); low(shaker(STEEL, ['#d9363a', '#ff7a62']), 296, -44, { size: 1.4 }); low(bottle('#d9a01c', '#7a4a28'), 362, -160, { size: 2.6 }); low(garlic(), 350, -148, { size: 1.6 }); low(books(), 392, -30, { turn: 1.3 });

  // Марево над конфоркой у посадки и занавес холодного воздуха у входа в холодильник
  { const q = track.at(702), m = lens(new T.PlaneGeometry(track.half * 2.6, 13), w.air, { power: .022, chroma: .5, scale: 4, tint: '#ffd9b0', glow: .05, edge: .3 }); m.position.set(q.x, q.y + 6, q.z); m.rotation.y = -q.a; m.name = 'heat'; w.own(m); }
  { const q = track.at(829), m = lens(new T.PlaneGeometry(FRIDGE.half * 2, 30), w.air, { power: .03, chroma: .9, scale: 5, speed: .6, tint: '#d6f2ff', glow: .1, edge: .16 }); m.position.set(q.x, q.y + 14, q.z); m.rotation.y = -FRIDGE.a; m.name = 'cold'; w.own(m); }
  // Пролетели низко над борщом, он плеснул следом
  { const N = 26, hits = [], drop = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshLambertMaterial({ color: '#c81c30', emissive: '#4a0610' }), N * 4), M = new T.Matrix4(), v = new T.Vector3(), one = new T.Quaternion(), size = new T.Vector3(); drop.frustumCulled = false; drop.name = 'splash';
    const seeds = Array.from({ length: N }, () => [rnd() * TAU, 2 + rnd() * 5, 9 + rnd() * 9, .3 + rnd() * .75]); let next = 0, live = true;
    for (const f of [.34, .48, .62]) { const s = flight.s + flight.len * f, q = track.at(s); if (Math.hypot(q.x - POT.x, q.z - POT.z) < POT.r - 6) w.pass(s, (i, time, d) => { hits[next++ % 4] = [time, q.x + Math.cos(q.a) * d, q.z + Math.sin(q.a) * d]; }); }
    w.own(drop, time => { let any = false; for (let k = 0; k < 4; k++) { const e = hits[k], t = e ? time - e[0] - .12 : 9; for (let i = 0; i < N; i++) { const [a, out, up, r] = seeds[i], y = up * t - 11 * t * t; const on = t > 0 && y > -1; any ||= on; M.compose(v.set(on ? e[1] + Math.sin(a) * out * t : POT.x, STOVE + POT.soup + (on ? y : -3), on ? e[2] + Math.cos(a) * out * t : POT.z), one, size.setScalar(on ? r : .001)); if (any || live) drop.setMatrixAt(k * N + i, M); } } if (any || live) drop.instanceMatrix.needsUpdate = true; live = any; drop.visible = any; }); }

  // Стол: места выбраны по карте трассы
  let p = big(teapot(), 36, -68, { r: 18, turn: -.5, size: 1.3 }); if (p) puff(p.x + Math.cos(.5) * 20.5 * p.k, p.y + 17 * p.k, p.z + Math.sin(.5) * 20.5 * p.k, .9);
  big(cheese(), 38, -22, { r: 11.5, turn: 2.2, size: 1.3 }); big(cake(), 42, 14, { r: 15, turn: 1.9, far: 4 }); big(jar('#8f1430', '#e8344f', '#ffd23f'), 40, 44, { r: 9, size: 1.5 }); big(plates(), 74, 24, { r: 14, size: 1.2 });
  p = big(mug('#ff9a3c', '#e5587c', '#7a4327', true), 112, 34, { r: 15, turn: .9, size: 1.35 }); if (p) puff(p.x, p.y + 15 * p.k, p.z, 1.2); big(jar('#d98a0f', '#ffc94a', '#5b8de0'), 78, 60, { r: 9, size: 1.3 }); big(cookies(4), 146, 48, { r: 9, size: 1.4 }); big(books(), 150, 14, { r: 18, turn: .4, size: 1.1 });
  big(plates(), 252, 52, { r: 14, size: 1.3 }); big(mug('#5b8de0', '#fff8ea', '#7a4327', true), 268, 14, { r: 14, turn: 3.4, size: 1.3 }); big(glass('#ff9a2e', '#ffc05a'), 276, -14, { r: 5, size: 2.4 }); big(jar('#4a8f2c', '#a8d84a', '#e5587c'), 236, 24, { r: 9, size: 1.3 }); big(teapot(), 194, -28, { r: 18, turn: 2.2, size: 1.2 }); big(carton(), 226, -8, { r: 12, turn: -.5, size: 1.2 });
  big(books(), -46, -48, { r: 19, turn: PI / 2 - .25, far: 0, size: 1.2 }); big(carton(), -36, 4, { r: 12, turn: PI / 2 - .3, far: 0, size: 1.15 }); big(mug('#3aa7a0', '#ffd23f', '#a8602c'), -42, -108, { r: 14, turn: 2, far: 0, size: 1.2 }); toaster(-38, 58); big(plates(), -40, 100, { r: 14, far: 0 }); big(cake(), -44, 148, { r: 15, turn: .4, far: 0, size: 1.2 });
  big(mill(), 30, -178, { r: 7, far: 0, size: 1.2 }); big(cereal('#ff7a3c', '#e5326b'), 62, -182, { r: 7, far: 0, size: 1.7 }); big(carton(), 104, -176, { r: 12, turn: .3, far: 0, size: 1.3 }); big(jar('#d98a0f', '#ffc94a', '#5b8de0'), 134, -170, { r: 9, far: 0, size: 1.5 }); big(plates(), 160, -196, { r: 14, far: 0, size: 1.3 });
  big(mug('#e5587c', '#fff8ea', '#c98a4a'), 96, 184, { r: 14, turn: 1, far: 0, size: 1.3 }); big(carton(), 138, 158, { r: 12, turn: PI - .4, far: 0, size: 1.3 }); big(books(), 182, 146, { r: 18, turn: .5, far: 0, size: 1.2 }); big(jar('#8f1430', '#e8344f', '#ffd23f'), 222, 150, { r: 9, far: 0, size: 1.5 }); big(mill(), 56, 196, { r: 7, far: 0, size: 1.2 }); big(teapot(), 14, 196, { r: 18, turn: 2.6, far: 0 }); big(glass('#e8415a', '#ff8a9a'), 352, 32, { r: 5, size: 3 }); big(glass('#8fce3f', '#d8f08a'), 346, 70, { r: 5, size: 2.6 }); big(mug('#ff9a3c', '#e5587c', '#7a4327', true), 372, 0, { r: 14, turn: 1, far: 0, size: 1.3 });
  mixer(...w.best(130, 118, 8)); ants();
  // Миксер взбивает крем: венчик крутится
  function mixer(x, z, q) {
    const k = clamp(q / 16, .6, 1.2), y = h(x, z) - .2, turn = -.7, red = ['#d9363a', '#ff7a66'], o = new Shape().add(block(17, 3, 34, 1.4), red, { at: [0, 0, -2] }).add(block(9, 24, 9, 2.4), red, { at: [0, 2, -13] }).add(ball(6.6, 20, 12), red, { at: [0, 27, -1], size: [1, .9, 2.5] }).add(cyl(6.05, 6.05, 1.5, 22), STEEL, { at: [0, 27, 5], turn: [PI / 2, 0, 0] }).add(ball(1.5, 12, 8), '#ffd23f', { at: [5.4, 27, -8] }).add(cyl(2.8, 2.4, 3, 16), STEEL, { at: [0, 20, 7] });
    o.add(lathe([[0, 3], [4, 3], [4.6, 4], [8.4, 8], [9.6, 14], [9.8, 15.6], [9.2, 15.6], [8.8, 13], [0, 13]], 28), (a, b, c) => b > 12.6 && b < 13.5 ? C('#fff3dc') : steel(a, b, c), { at: [0, 0, 7] }); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 2.6 + i * .48; o.add(ball(1.9, 10, 7), ['#ffdfe8', '#ffffff'], { at: [Math.sin(a) * r, 13, 7 + Math.cos(a) * r], size: [1, .7, 1] }); }
    if (!w.set(o, x, z, { r: 16 * k, size: k, turn, shade: 19 * k, force: true })) return; const s = new Shape(); for (let i = 0; i < 4; i++) s.add(pipe([[0, 0, 0], [2, -2, 0], [3.4, -6, 0], [2.4, -9.4, 0], [0, -10.4, 0], [-2.4, -9.4, 0], [-3.4, -6, 0], [-2, -2, 0], [0, 0, 0]], .2, 28, 5), STEEL, { turn: [0, i * PI / 4, 0] }); s.add(cyl(.9, .9, 3, 10), STEEL, { at: [0, -1, 0] });
    const m = w.own(new T.Mesh(s.geometry(), w.solid), t => { m.rotation.y = t * (w.calm ? 1.5 : 7); const a = t * (w.calm ? .4 : 1.6), u = Math.sin(a) * 3.2, v = 7 + Math.cos(a) * 3.2; m.position.set(x + (Math.cos(turn) * u + Math.sin(turn) * v) * k, y + 21 * k, z + (-Math.sin(turn) * u + Math.cos(turn) * v) * k); }); m.scale.setScalar(k); m.name = 'whisk';
  }
  // Тостер: раз в несколько секунд выстреливает хлебом
  function toaster(x, z) {
    const y = h(x, z), turn = PI / 2, o = new Shape().add(block(26, 17, 15, 3), (a, b, c) => blend('#e8a92a', '#ffe07a', clamp(b / 17 + Math.sin(c * .4) * .1)), { at: [0, 1.4, 0] }).add(block(27, 2.4, 16, 1), ['#4a4658', '#6f6a82']).add(cube(27.2, 1, 15.4), '#ffffff', { at: [0, 6, 0] }); for (const c of [-3.4, 3.4]) o.add(cube(19, .3, 3.2), '#3a3040', { at: [0, 18.45, c] }); o.add(cube(1.4, 6, 2.2), '#4a4658', { at: [13.8, 11, 0] }).add(cube(2, 1.4, 3.6), '#ff5a4a', { at: [14.6, 12.5, 0] }).add(cyl(1.7, 1.5, 1, 16), '#ffffff', { at: [6, 4.8, 7.6], turn: [PI / 2, 0, 0] });
    for (const a of [-4.4, 1]) o.add(ball(1.5, 12, 8), '#ffffff', { at: [a - 2, 11, 7.4], size: [1, 1.2, .4] }).add(ball(.75, 9, 7), '#231a20', { at: [a - 1.8, 11, 7.9], size: [1, 1.2, .4] }); o.add(ring(2, .32, 6, 12, PI), '#8a3a20', { at: [-3.7, 8.4, 7.6], turn: [0, 0, PI] }); if (!w.set(o, x, z, { r: 13, turn, shade: 17, force: true })) return;
    const bread = toast().geometry(); let hit = -9; w.pass(track.length * .955, (i, time) => { if (time - hit > 3) hit = time; }); // тосты выскакивают, когда мимо проехали
    [-3.4, 3.4].forEach((c, i) => { const m = w.own(new T.Mesh(bread, w.solid), t => { const p = clamp(t - hit - i * .16, 0, 5), a = p < 1.5 ? 4 * (p / 1.5) * (1 - p / 1.5) : 0, back = p < 1.5 ? 1 : p < 3.4 ? 1 : 1 - smooth(p, 3.4, 4) * .75; m.position.set(x + Math.sin(turn) * c, y + 10 + 4 * back + a * 15, z + Math.cos(turn) * c); m.rotation.set(0, turn, a * (i ? -.5 : .5)); }); m.name = 'toast'; });
  }
  // Муравьи тащат сахар вокруг торта
  function ants() {
    const bug = new Shape(), b = ['#5a2a2a', '#a8564a']; for (const [X, r] of [[-1.15, .72], [0, .5], [1, .62]]) bug.add(ball(r, 9, 7), b, { at: [0, .85, X], size: [1, .92, 1.1] }); for (const s of [-1, 1]) { for (const l of [-.6, 0, .6]) bug.add(pipe([[0, .8, l * .5], [s * .9, 1.15, l], [s * 1.35, 0, l * 1.5]], .07, 5, 4), b); bug.add(ball(.17, 6, 5), '#ffffff', { at: [s * .3, 1.12, 1.45] }).add(pipe([[s * .2, 1.3, 1.3], [s * .5, 2, 1.8]], .05, 3, 4), b); } bug.add(block(1.5, 1.4, 1.5, .18), ['#e3deec', '#ffffff'], { at: [0, 1.55, -.3] });
    const g = bug.geometry(), n = 26, all = w.own(new T.InstancedMesh(g, w.solid, n), t => { for (let i = 0; i < n; i++) { const a = (i / n + t * (w.calm ? .004 : .012)) * TAU, r = 1 + .1 * Math.sin(a * 3), X = 40 + Math.sin(a) * 17 * r, Z = -20 + Math.cos(a) * 19 * r; o.position.set(X, h(X, Z) + Math.abs(Math.sin(t * 9 + i)) * .12, Z); o.rotation.set(0, a + PI / 2, 0); o.scale.setScalar(1.15); o.updateMatrix(); all.setMatrixAt(i, o.matrix); } all.instanceMatrix.needsUpdate = true; }), o = new T.Object3D(); all.name = 'ants'; all.frustumCulled = false;
  }
  // Солнце из окна косыми лучами
  for (const [X, r] of [[8, 24], [66, 24]]) w.own(beam([X, 128, -322], [X + 74, -10, 6], [r, r * 1.9], '#ffd488', .34));

  /* ---------- срезки: слева нарезка, справа пряники ---------- */
  const [chop, bake] = track.lanes.slice(1), on = (b, t, d = 0, up = 0) => track.place(b.s + b.len * t, d, up, {}, b.i), over = (o, b, t, d) => { const p = on(b, t); land.put(o, { x: p.x, y: p.y, z: p.z, turn: -p.a }); for (const k of [-1, 1]) { const q = on(b, t, k * d); claim(q.x, q.z, 3); w.spot({ ...q, r: 5 }); } };
  over(pinGate(9.7), chop, .52, 11); over(sausages(9.4), bake, .52, 11.6);
  { const cuts = [[2.7, 1.5, '#f07818', '#ffa040', '#ffc47a'], [2.5, 1.2, '#3f9a2c', '#d8f08a', '#eef6cc'], [2.1, 1.1, '#d23a5c', '#fff4f2', '#ffffff']].map(a => new Shape().shape(coin(...a), { at: [0, a[0], 0] })), m = Math.round(chop.own / 7);
    for (let i = 0; i < m; i++) for (const k of [-1, 1]) { const o = cuts[(i + (k > 0 ? 1 : 0)) % 3], p = on(chop, (i + .5) / m, k * (chop.edge + 5.2)), lie = i % 3 === 1; w.set(o, p.x, p.z, { r: 2.6, turn: -p.a + (lie ? .7 : PI / 2 - .25 * k), size: 1.05, shade: 3.2 }); if (i % 2) { const q = on(chop, (i + .5) / m, k * (chop.edge + 11)); w.set(o, q.x, q.z, { r: 3, turn: i, size: 1.25, shade: 3.6 }); } } }
  { const men = [ginger(), ginger('#7fd0e8'), ginger('#ffd23f')], star = new Shape().add(cut(Array.from({ length: 10 }, (_, i) => [Math.sin(i / 10 * TAU) * (i % 2 ? 2 : 4), Math.cos(i / 10 * TAU) * (i % 2 ? 2 : 4)]), 1.3, .15), ['#a8653a', '#d99a60'], { at: [0, 3.2, 0], turn: [-.25, 0, 0] }).add(ball(.8, 8, 5), '#ff8fb8', { at: [0, 3.4, .9] }), flour = new Shape().add(ball(4, 14, 6), ['#ded6cc', '#ffffff'], { size: [1, .55, .9] }).add(ball(2.4, 12, 6), ['#e6ded4', '#ffffff'], { at: [3.2, 0, 1.4], size: [1, .5, 1] });
    const row = (b, m, at) => { for (let i = 0; i < m; i++) for (const k of [-1, 1]) { const q = (i + (k > 0 ? 0 : 1)) % 3, p = at((i + .5) / m, k), face = -p.a - k * PI / 2; if (q < 2) w.set(q ? star : men[(i >> 1) % 3], p.x, p.z, { r: 3.6, high: 11, turn: face + k * .5, size: q ? 1 : 1.05, shade: 4 }); else w.set(flour, p.x, p.z, { r: 4.2, turn: i, shade: 0, sink: .3 }); } };
    row(bake, Math.round(bake.own / 10), (t, k) => on(bake, t, k * (bake.edge + 6))); row(null, 17, (t, k) => track.place(1010 + 160 * t, k * (track.edge + 6.5))); }

  /* ---------- ворота ---------- */
  const p0 = track.edge + 2.8, crumbs = ['#ffffff', '#ffd23f', '#5bd0e8'];
  w.across(pinGate(p0 + .6), L * .032, { post: p0 + 2, r: 4 }); w.across(donutGate(p0, '#ff6f9e', crumbs), L * .125, { post: p0 + 2.2, r: 3 }); w.across(sausages(p0 + 1.4), L * .259, { post: p0 + 3.6, r: 3.6 }); w.across(boardGate(p0), L * .37, { post: p0 + 2, r: 4 }); w.across(donutGate(p0, '#6b3626', ['#ff8fb8', '#ffffff', '#ffd23f']), L * .79, { post: p0 + 2.2, r: 3 }); w.across(donutGate(p0, '#8fe0d0', ['#ffffff', '#ff6f9e', '#ffd23f']), L * .987, { post: p0 + 2.2, r: 3 });

  // Напитки вокруг соломинки: стаканы и лёд
  const ice = new Shape().add(block(5, 5, 5, .9), ['#8fcbea', '#f2fbff']).floor(1.4, .75); for (let i = 0; i < 12; i++) for (const k of [-1, 1]) { const s = 706 + i * 9, q = track.place(s, k * (track.edge + 6 + i * 5 % 4)); w.set(i % 3 === 0 ? glass(...[['#ff9a2e', '#ffc05a'], ['#e8415a', '#ff8a9a'], ['#8fce3f', '#d8f08a'], ['#5bb8f0', '#bfeaff']][(i / 3 + (k > 0 ? 1 : 0)) % 4]) : i % 3 === 1 ? ice : lemon(), q.x, q.z, { r: 4.4, turn: i * 1.3 + k, size: i % 3 === 2 ? .9 : 1.1, shade: 5, high: i % 3 ? 5 : 15 }); }

  // Крупное вплотную к бортику
  const row = [{ shape: cupcake('#e5587c', '#ffb3cc'), r: 4.6, high: 13 }, { shape: glass('#ff9a2e', '#ffc05a'), r: 4.6, high: 17 }, { shape: cookies(4), r: 7, high: 9 }, { shape: cereal('#ff7a3c', '#e5326b'), r: 6.6, high: 20 }, { shape: donut(['#ff6f9e', '#ff9abf'], crumbs), r: 6.4, high: 5 }, { shape: bottle('#e2382f', '#fff8e6'), r: 3.9, high: 18 }, { shape: cupcake('#3aa7a0', '#fff0c4'), r: 4.6, high: 13 }, { shape: toast(), r: 6.6, high: 14 }, { shape: egg(), r: 4.6, high: 15 }, { shape: glass('#e8415a', '#ff8a9a'), r: 4.6, high: 17 }, { shape: cereal('#3f8fe0', '#ffb52e'), r: 6.6, high: 20 }, { shape: bottle('#f2b630', '#2f9a4a'), r: 3.9, high: 18 }];
  for (const o of row) soft(o.shape, .28); const hot = w.taken.length; for (let s = flight.s + 4; s < 694; s += 9) for (const k of [-1, 1]) { const q = track.place(s, k * (track.edge + 9)); claim(q.x, q.z, 8); } w.line(row.map(o => ({ ...o, size: 1.1 })), { step: 40, from: 22, gap: 2 });

  // Приборы лежат вдоль дороги, еда россыпью
  const tools = [fork(), spoon()], eats = [[cookies(3), 8.5, 6], [cookies(1), 8.5, 5], [donut(['#ff6f9e', '#ff9abf'], crumbs), 6.6, 4.6], [donut(['#5a2f20', '#8a4f34'], ['#ff8fb8', '#ffffff', '#ffd23f']), 6.6, 4.6], [lemon(), 5.4, 5], [candy('#ff5a7a', '#fff4e6'), 5.4, 5], [candy('#3aa7e0', '#fff4e6'), 5.4, 5], [candy('#8fce3f', '#fff4e6'), 5.4, 5], [strawberry(), 3.6, 7.5], [egg(), 5, 15], [toast(), 7, 14]];
  for (let i = 0; i < 32; i++) { const s = (i + .5) / 32 * L, side = i % 2 ? 1 : -1, q = track.place(s, side * (track.edge + 5.6 + rnd() * 5)); if (onStove(q.x + 14, q.z - 14) || !w.free(q.x, q.z, 3.8, 2)) continue; let ok = true; for (const o of [-16, 16]) { const a = track.place(s + o, side * (track.edge + 5.6)); if (w.near(q.x + Math.sin(q.a) * o, q.z - Math.cos(q.a) * o) < track.edge + 5 || !w.inside(a.x, a.z, 4)) ok = false; } if (!ok) continue;
    const X = q.x + Math.sin(q.a) * 16, Z = q.z - Math.cos(q.a) * 16, x = q.x - Math.sin(q.a) * 20, z = q.z + Math.cos(q.a) * 20, up = h(X, Z), dn = h(x, z); land.put(tools[(i >> 1) % 2], { x: q.x, y: Math.max((up + dn) / 2, h(q.x, q.z)) + .1, z: q.z, turn: [Math.atan2(up - dn, 36), -q.a, 0], size: .9 }); for (const o of [-14, -7, 0, 7, 14]) claim(q.x + Math.sin(q.a) * o, q.z - Math.cos(q.a) * o, 3.6); w.spot({ x: q.x, z: q.z, r: 4, long: 21, turn: -q.a, power: .3 }); }
  const dry = f => (x, z, a) => { if (!onStove(x + 8, z - 8)) f(x, z, a); };
  w.scatter(120, { r: 7.4, high: 7, from: .6, to: 40, tries: 12 }, dry((x, z, a) => { const [o, r, high] = eats[rnd() * eats.length | 0]; w.set(o, x, z, { r, high, turn: a + (o === eats[10][0] ? 0 : rnd() * TAU), size: .85 + rnd() * .35, shade: r * 1.1, sink: .15 }); }));
  const crumb = new Shape().add(new T.IcosahedronGeometry(.6, 0), ['#b8733a', '#f0c07a'], { at: [0, .3, 0] }), cubeS = new Shape().add(block(2.4, 2.4, 2.4, .28), ['#e3deec', '#ffffff']).floor(1, .7), berry = new Shape().add(ball(1.3, 10, 7), ['#3f4fb0', '#8f9ff0'], { at: [0, 1.15, 0] }).add(ball(.4, 5, 3), '#2a3580', { at: [0, 2.35, 0], size: [1, .4, 1] }).floor(.8, .6);
  w.scatter(230, { r: .8, from: .1, to: 20, tries: 3 }, dry((x, z) => land.put(crumb, { x, y: h(x, z), z, turn: rnd() * TAU, size: .5 + rnd() * 1.1 })));
  w.scatter(80, { r: 2.1, from: .2, to: 24 }, dry((x, z) => w.set(rnd() < .55 ? cubeS : berry, x, z, { r: 2, turn: rnd() * TAU, shade: 2.6 })));

  {
  // Скатерть свисает со стола
  const hem = new Shape(), side = (n, at, nx, nz) => { const base = hem.p.length / 3; for (let i = 0; i <= n; i++) { const [x, z] = at(i / n), y = h(x, z), wave = Math.sin(i * .9) * 1.6; for (const [k, dy] of [[0, 0], [1, -1.2], [1, -26 - (i % 4 < 2 ? 3 : 0)]]) { const o = k * 1.2 + (dy < -2 ? wave : 0), c = blend('#8fb6ee', '#ffffff', dy < -2 ? (i % 4 < 2 ? .1 : .9) : (i % 4 < 2 ? .3 : 1)); hem.p.push(x + nx * o, y + dy, z + nz * o); hem.n.push(nx, dy ? .1 : 1, nz); hem.c.push(c.r, c.g, c.b); } if (i) for (let j = 0; j < 2; j++) { const a = base + i * 3 + j, b = a - 3; hem.i.push(b, b + 1, a, a, b + 1, a + 1); } } };
  const { x0, x1, z0, z1 } = ground; side(66, t => [mix(x0, x1, t), z1], 0, 1); side(42, t => [mix(222, x0, t), z0], 0, -1); side(36, t => [x1, mix(z1, -36, t)], 1, 0); side(66, t => [x0, mix(z0, z1, t)], -1, 0); land.put(hem, { by: [x0, z0] });
  land.put(new Shape().add(cube(x1 - 222, 40, 2), STEEL, { at: [(222 + x1) / 2, STOVE - 20, z0 - 1] }).add(cube(2, 40, -36 - z0), STEEL, { at: [x1 + 1, STOVE - 20, (z0 - 36) / 2] }), { by: [x1, z0] });

  // Комната: пол, стены, окно, шкафы, плита, холодильник, часы, лампа над столом
  const room = new Shape(), { x0: a, x1: b, z0: c, z1: d, top } = WALL, W = b - a, D = d - c, mx = (a + b) / 2, mz = (c + d) / 2, wall = y => blend('#c9775c', '#ffd49a', smooth(y, FLOOR, 90));
  const plane = (ww, hh, sx = 8, sy = 6) => new T.PlaneGeometry(ww, hh, sx, sy); room.add(plane(W, D, 14, 14), (x, y) => (Math.round(x / W * 14) + Math.round(y / D * 14)) % 2 ? C('#d9955c') : C('#e8ad74'), { at: [mx, FLOOR, mz], turn: [-PI / 2, 0, 0] });
  const walls = new Shape(); for (const [l, x, z, t] of [[W, mx, c, 0], [W, mx, d, PI], [D, a, mz, PI / 2], [D, b, mz, -PI / 2]]) walls.add(plane(l, top - FLOOR, Math.round(l / 13), 5), (X, Y) => tone.copy(wall(Y + (top + FLOOR) / 2)).multiplyScalar(Math.round((X + l / 2) / (l / Math.round(l / 13))) % 4 < 2 ? 1 : .93), { at: [x, (top + FLOOR) / 2, z], turn: [0, t, 0] });
  // Стены и вид за окном: к последнему кругу солнце садится
  const dim = (shape, at, day, eve, name) => { const m = new T.Mesh(shape.geometry(), new T.MeshBasicMaterial({ vertexColors: true })), A = C(day), B = C(eve); m.position.set(...at); m.name = name; w.own(m, (t, live) => m.material.color.copy(A).lerp(B, live?.last ?? 0)); };
  dim(walls, [0, 0, 0], '#ffffff', '#c08ab4', 'walls'); { const A = C(theme.fog[0]), B = C('#b87896'); w.tick((t, live) => w.group.parent?.fog?.color.copy(A).lerp(B, live.last)); }
  const tiles = (l, x, z, t) => { const n = Math.round(l / 15), g = new Shape(); for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) g.add(plane(14.2, 14.2, 1, 1), ['#8fdccb', '#a9e8d9', '#7fd0c0', '#fff4dc'][(i * 5 + j * 3) % 4], { at: [-l / 2 + (i + .5) * 15, 7.5 + j * 15, .5] }); room.shape(g, { at: [x, 12, z], turn: [0, t, 0] }); };
  tiles(W, mx, c, 0); tiles(D, b, mz, -PI / 2);
  // Тумбы вдоль дальней и правой стены: лицо к +z
  const units = (l, x, z, t) => { const g = new Shape(), n = Math.round(l / 58), u = l / n; for (let i = 0; i < n; i++) { const X = -l / 2 + (i + .5) * u; g.add(slab(u - 1, 72, 34), ['#2f7f86', '#4aa9a8'], { at: [X, 0, 17] }).add(slab(u - 9, 44, 1.4), ['#3a939a', '#6cc7c0'], { at: [X, 6, 34.4] }).add(slab(u - 9, 13, 1.4), '#6cc7c0', { at: [X, 55, 34.4] }).add(cube(u * .3, 2, 3), '#ffd88a', { at: [X, 61.5, 36.5] }).add(cube(2, 13, 3), '#ffd88a', { at: [X + u * .32, 38, 36.5] });
    } g.add(slab(l, 6, 40), ['#e8c9a0', '#fff3dc'], { at: [0, 72, 19] }); room.shape(g, { at: [x, FLOOR + 1, z], turn: [0, t, 0] }); }; units(W, mx, c, 0); units(D, b, mz, -PI / 2);
  const upper = (l, x, z, t) => { const g = new Shape(), n = Math.round(l / 46), u = l / n; for (let i = 0; i < n; i++) { const X = -l / 2 + (i + .5) * u; g.add(slab(u - .8, 62, 24), ['#e88a5a', '#ffb27d'], { at: [X, 0, 12] }).add(slab(u - 9, 52, 1.2), ['#f39c6a', '#ffc79a'], { at: [X, 5, 24.4] }).add(ball(1.8, 8, 6), '#fff3dc', { at: [X + u * .33, 14, 26.5] }); } room.shape(g, { at: [x, 82, z], turn: [0, t, 0] }); };
  upper(120, a + 62, c, 0); upper(150, 190, c, 0); upper(120, b - 62, c, 0); upper(250, b, mz + 64, -PI / 2);
  // Окно прямо по ходу со старта: небо, крыши, занавески
  const win = new Shape(), wx = 30, wy = 104; win.add(plane(120, 92, 6, 8), (x, y) => blend('#fff3c8', '#9fdcf5', smooth(y, -30, 40)), { at: [0, 0, 1] }); for (const [x, y, s, k] of [[-34, -34, 26, '#8fcf7a'], [4, -38, 34, '#7cc26c'], [40, -35, 28, '#9ad884']]) win.add(new T.CircleGeometry(s, 24), [k, '#d8f0b0'], { at: [x, y, 1.4], size: [1, .62, 1] }); win.add(new T.CircleGeometry(11, 28), '#fffbe2', { at: [30, 24, 1.6] });
  dim(win, [wx, wy, c + 1], '#ffffff', '#ff8a5c', 'window'); const frame = new Shape(); for (const [x, y, ww, hh] of [[0, 48, 134, 8], [0, -48, 134, 8], [-63, 0, 8, 96], [63, 0, 8, 96], [0, 0, 5, 92], [0, 14, 120, 4]]) frame.add(cube(ww, hh, 5), '#fffaf0', { at: [x, y, 3] }); frame.add(cube(150, 5, 18), '#fffaf0', { at: [0, -54, 9] });
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) frame.add(cyl(5.4, 4.2, 104, 7, true), i % 2 ? ['#ff8f7a', '#ffb09a'] : ['#fff0dc', '#fffaf0'], { at: [k * (50 + i * 7.4), -50, 9 + (i % 2) * 2] }); frame.add(cyl(1.6, 1.6, 164, 8).translate(0, -82, 0), '#c98a4a', { at: [0, 55, 11], turn: [0, 0, PI / 2] });
  for (const [x, s] of [[-40, 1], [38, .85]]) { frame.add(cyl(7 * s, 9 * s, 15 * s, 14), ['#c4623a', '#e88a5a'], { at: [x, -51.5, 11] }); for (let i = 0; i < 7; i++) frame.add(ball(6 * s, 8, 6), ['#3f9a45', '#8fd45a'], { at: [x + Math.sin(i * 2.4) * 7 * s, -30 + i % 3 * 5, 11 + Math.cos(i * 2.4) * 4] }); } room.shape(frame, { at: [wx, wy, c + 1] });
  // Плита у стены и второй холодильник
  const cooker = new Shape().add(slab(74, 80, 46), ['#d9dfe8', '#ffffff']).add(slab(56, 34, 1.6), ['#3b3a4a', '#6b6a80'], { at: [0, 14, 46] }).add(cube(58, 3, 4), STEEL, { at: [0, 53, 49] }).add(slab(74, 16, 5), '#ffffff', { at: [0, 80, 2] }); for (let i = 0; i < 4; i++) cooker.add(cyl(3.4, 3.4, 4, 12), '#ff7a5a', { at: [-24 + i * 16, 66, 46], turn: [PI / 2, 0, 0] });
  cooker.add(lathe([[0, 0], [15, 0], [16, 2], [16, 19], [15, 20], [0, 22]], 22), ['#d9363a', '#ff6a55'], { at: [-17, 81, 24] }).add(ball(2.4, 8, 6), '#ffd23f', { at: [-17, 105, 24] }); room.shape(cooker, { at: [b - 210, FLOOR + 1, c + 3] });
  const icebox = new Shape().add(block(76, 190, 58, 6), ['#7fc9d9', '#c4eef2']).add(cube(77, 1.6, 59), '#5aa3b5', { at: [0, 126, 0] }).add(cube(3, 40, 4), '#ffffff', { at: [-28, 98, 31] }).add(cube(3, 26, 4), '#ffffff', { at: [-28, 148, 31] }); for (const [x, y, q] of [[8, 100, '#ff7a5a'], [20, 92, '#ffd23f'], [2, 84, '#8fce3f']]) icebox.add(cube(9, 9, 1), q, { at: [x, y, 29.8], turn: [0, 0, x * .02] }); room.shape(icebox, { at: [a + 34, FLOOR + 1, c + 60], turn: [0, PI / 2, 0] });
  // Полка с банками на левой и ближней стене, часы
  const shelf = l => { const g = new Shape().add(slab(l, 4, 26), ['#b8733a', '#dea05c'], { at: [0, 0, 13] }), jars = [jar('#8f1430', '#e8344f', '#ffd23f'), jar('#d98a0f', '#ffc94a', '#5b8de0'), jar('#4a8f2c', '#a8d84a', '#e5587c'), cup(), plates()]; for (let i = 0; i < l / 34 - 1; i++) g.shape(jars[i * 2 % 5], { at: [-l / 2 + 22 + i * 34, 4, 13], size: [1.5, 1.5, 1.5, 2.2, 1][i * 2 % 5] }); return g; };
  room.shape(shelf(300), { at: [a, 78, mz + 20], turn: [0, PI / 2, 0] }).shape(shelf(250), { at: [a, 128, mz + 30], turn: [0, PI / 2, 0] }).shape(shelf(340), { at: [mx, 84, d], turn: [0, PI, 0] });
  // Под полками висят сковородки и половники
  const pan = c => new Shape().add(cyl(9.5, 11, 3, 22), [c, blend(c, '#ffffff', .35)], { at: [0, -30, 1.5], turn: [PI / 2, 0, 0] }).add(cyl(8.6, 8.6, .4, 22), blend(c, '#2b2350', .35), { at: [0, -30, 4.6], turn: [PI / 2, 0, 0] }).add(cube(2.4, 19, 1.6), '#8a4f2c', { at: [0, -11, 3] }), ladle = new Shape().add(cube(1.5, 26, 1), STEEL, { at: [0, -14, 3] }).add(ball(4.6, 12, 7), STEEL, { at: [0, -30, 4], size: [1, .8, .8] });
  const kit = [pan('#d9434a'), ladle, pan('#3a8fc4'), ladle, pan('#f0a82e'), pan('#3aa77a')], hung = l => { const g = new Shape().add(cube(l, 1.6, 1.6), '#c98a4a', { at: [0, 1, 3] }); for (let i = 0; i < l / 27 - 1; i++) g.shape(kit[i % 6], { at: [-l / 2 + 20 + i * 27, 0, 0] }); return g; };
  room.shape(hung(290), { at: [a, 68, mz + 20], turn: [0, PI / 2, 0] }).shape(hung(330), { at: [mx, 74, d], turn: [0, PI, 0] });
  const clock = new Shape().add(cyl(26, 26, 4, 32), '#d9363a', { turn: [PI / 2, 0, 0] }).add(cyl(22, 22, 1, 32), '#fffaf0', { at: [0, 0, 4], turn: [PI / 2, 0, 0] }).add(cube(2.4, 15, 1), '#3b3340', { at: [4.5, 5, 6], turn: [0, 0, -.75] }).add(cube(1.8, 19, 1), '#3b3340', { at: [-3, 8, 6], turn: [0, 0, .35] }).add(ball(2, 8, 6), '#ffd23f', { at: [0, 0, 6] }); for (let i = 0; i < 12; i++) clock.add(cube(1.6, 4, 1), '#3b3340', { at: [Math.sin(i / 12 * TAU) * 18.5, Math.cos(i / 12 * TAU) * 18.5, 5.4], turn: [0, 0, -i / 12 * TAU] }); room.shape(clock, { at: [mx + 10, 146, d - 3], turn: [0, PI, 0] }).shape(clock, { at: [118, 122, c + 3] });
  land.put(room, { by: [mx, mz] });
  const lamp = new Shape().add(cyl(.8, .8, 80, 6), '#7a4327', { at: [0, 28, 0] }).add(cyl(34, 9, 26, 28, true), ['#ffb52e', '#ff7a4a']).add(cyl(9, 3, 5, 16), '#7a4327', { at: [0, 25, 0] }); const under = new Shape(), g = cyl(33.4, 8.6, 25.6, 28, true); for (let i = 0, q = g.index.array; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; under.add(g, ['#fff0b8', '#ffd98a']).add(ball(8, 14, 10), '#fffbe0', { at: [0, 7, 0] });
  for (const [x, z] of [[110, -20], [150, 130]]) { glow.put(lamp, { x, y: 84, z }); glow.put(under, { x, y: 84, z }); w.light(x, 90, z, 58, '#6b4a1c'); w.own(beam([x, 88, z], [x, 6, z], [26, 62], '#ffd58a', .22)); }
  }
}
