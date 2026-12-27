// Карта. Одна и та же на телевизоре и на телефоне: гнётся, блестит золотом, а рисунок на лице лежит внутри неё на разной глубине.
import * as T from './lib/three.js';
import { FIELD, PAINTS, layers, word } from './places.js';

export { T };
export const W = 1, H = 1.4, THICK = .013;                      // ширина, высота, толщина
const ROUND = .075;                                              // скругление углов
const WIN = { x: -.445, y: -.445, w: .89, h: .89 * FIELD.h / FIELD.w }; // окно с рисунком: левый нижний угол и размер
const DEEP = [.21, .125, .055, .012];                             // глубина слоёв, от дальнего к ближнему

/* ---------- форма: сетка, чтобы карту можно было согнуть ---------- */
let shape = null;
export function geometry() {
  if (shape) return shape;
  const rows = [], half = H / 2, turn = 7, cols = 8;
  for (let i = 0; i <= turn; i++) rows.push(-half + ROUND * (1 - Math.cos(i / turn * Math.PI / 2)));
  for (let i = 1; i < 20; i++) rows.push(-half + ROUND + (H - 2 * ROUND) * i / 20);
  for (let i = turn; i >= 0; i--) rows.push(half - ROUND * (1 - Math.cos(i / turn * Math.PI / 2)));
  const wide = y => { const d = Math.max(0, Math.abs(y) - (half - ROUND)); return W / 2 - ROUND + Math.sqrt(Math.max(0, ROUND * ROUND - d * d)); };
  const at = [], normal = [], side = [], index = [], put = (x, y, z, nx, ny, nz, s) => { at.push(x, y, z); normal.push(nx, ny, nz); side.push(s); return side.length - 1; };
  for (const s of [1, -1]) {
    const from = side.length; for (const y of rows) for (let c = 0; c <= cols; c++) put(wide(y) * (c / cols * 2 - 1), y, s * THICK / 2, 0, 0, s, s);
    for (let r = 0; r < rows.length - 1; r++) for (let c = 0; c < cols; c++) { const a = from + r * (cols + 1) + c, b = a + cols + 1; if (s > 0) index.push(a, a + 1, b + 1, a, b + 1, b); else index.push(a, b + 1, a + 1, a, b, b + 1); }
  }
  const loop = [...rows.map(y => [wide(y), y]), ...[...rows].reverse().map(y => [-wide(y), y])]; // торец
  loop.forEach(([x, y], i) => {
    const [px, py] = loop.at(i - 1), [qx, qy] = loop[(i + 1) % loop.length], l = Math.hypot(qx - px, qy - py) || 1, a = put(x, y, THICK / 2, (qy - py) / l, (px - qx) / l, 0, 0); put(x, y, -THICK / 2, (qy - py) / l, (px - qx) / l, 0, 0);
    const b = a - 2 * i + 2 * ((i + 1) % loop.length); index.push(a, a + 1, b + 1, a, b + 1, b);
  });
  shape = new T.BufferGeometry(); shape.setAttribute('position', new T.Float32BufferAttribute(at, 3)); shape.setAttribute('normal', new T.Float32BufferAttribute(normal, 3)); shape.setAttribute('side', new T.Float32BufferAttribute(side, 1));
  shape.setIndex(index); shape.boundingSphere = new T.Sphere(new T.Vector3(), 1.1); return shape;
}

/* ---------- рубашка: красный канал это светлые лучи, зелёный золото, синий бумага ---------- */
let shirt = null;
export function back() {
  if (shirt) return shirt;
  const k = 640, w = k, h = Math.round(k * H), cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = w; cv.height = h; c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'lighter'; c.lineCap = c.lineJoin = 'round';
  const box = (d, r) => { c.beginPath(); c.roundRect(d * k, d * k, w - 2 * d * k, h - 2 * d * k, r * k); }, X = w / 2, Y = h / 2, RED = '#f00', GOLD = '#0f0', PAPER = '#00f';
  c.save(); box(.052, .04); c.clip();
  for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2, b = a + Math.PI / 40; c.fillStyle = 'rgb(150,0,0)'; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 2 * h * Math.cos(a), Y + 2 * h * Math.sin(a)); c.lineTo(X + 2 * h * Math.cos(b), Y + 2 * h * Math.sin(b)); c.fill(); }
  c.strokeStyle = 'rgba(0,255,0,.62)'; c.lineWidth = k * .0032; // гильош, как на деньгах
  for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2; c.beginPath(); c.ellipse(X + Math.cos(a) * k * .33, Y + Math.sin(a) * k * .47, k * .2, k * .2, 0, 0, Math.PI * 2); c.stroke(); }
  c.restore();
  c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.beginPath(); c.arc(X, Y, k * .315, 0, 7); c.fill(); c.globalCompositeOperation = 'lighter';
  c.strokeStyle = GOLD; c.lineWidth = k * .016; c.beginPath(); c.arc(X, Y, k * .305, 0, 7); c.stroke(); c.lineWidth = k * .005; c.beginPath(); c.arc(X, Y, k * .277, 0, 7); c.stroke();
  c.save(); c.translate(X, Y + k * .012); c.scale(k / 100, k / 100); c.fillStyle = GOLD; // шляпа и очки
  for (const d of ['M-24-1.500Q-13-5.500 0-5.500T24-1.500Q25 1 22 1.300Q11-1.800 0-1.800T-22 1.300Q-25 1-24-1.500Z', 'M-12.500-9.500Q-11.500-18.500-6-19.500Q-2.500-20 0-17.500Q2.500-20 6-19.500Q11.500-18.500 12.500-9.500Q0-12.500-12.500-9.500Z', 'M-12.700-8Q0-11 12.700-8L13.200-5.300Q0-8-13.200-5.300Z', 'M-14.500 5H-1.800V7.500Q-3 15-8.500 15Q-14 14.500-14.500 7.500ZM1.800 5H14.500V7.500Q14 14.500 8.500 15Q3 15 1.800 7.500ZM-3 5.200H3V7.200H-3Z']) c.fill(new Path2D(d));
  c.restore(); c.strokeStyle = GOLD; c.lineWidth = k * .009; box(.066, .032); c.stroke(); c.strokeStyle = PAPER; c.lineWidth = k * .104; box(0, .05); c.stroke();
  c.fillStyle = GOLD; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const a = X + x * k * .375, b = Y + y * k * .575, r = k * .042; c.beginPath(); c.moveTo(a, b - r); c.quadraticCurveTo(a, b, a + r, b); c.quadraticCurveTo(a, b, a, b + r); c.quadraticCurveTo(a, b, a - r, b); c.quadraticCurveTo(a, b, a, b - r); c.fill(); }
  shirt = new T.CanvasTexture(cv); shirt.colorSpace = T.NoColorSpace; shirt.anisotropy = 8; return shirt;
}

/* ---------- лицо: рамка со словом и четыре слоя рисунка на одной картинке ---------- */
const picture = async svg => { const i = new Image(); i.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`; await i.decode(); return i; };
export async function face(id, paint, size = 448) {
  await document.fonts.load('800 40px Unbounded', 'Шпион').catch(() => {});
  const P = PAINTS[paint], { bleed, w: fw, h: fh } = FIELD, a = size, b = Math.round(size * fh / fw), box = [-fw * bleed, -fh * bleed, fw * (1 + 2 * bleed), fh * (1 + 2 * bleed)].join(' ');
  const parts = await Promise.all(layers(id, paint).map(art => picture(`<svg xmlns="http://www.w3.org/2000/svg" width="${a}" height="${b}" viewBox="${box}" preserveAspectRatio="none">${art}</svg>`)));
  const sheet = document.createElement('canvas'), s = sheet.getContext('2d'); sheet.width = a * 2; sheet.height = b * 2; parts.forEach((p, i) => { s.save(); s.beginPath(); s.rect(i % 2 * a, (i >> 1) * b, a, b); s.clip(); s.drawImage(p, i % 2 * a, (i >> 1) * b, a, b); s.restore(); });
  const k = Math.round(size * 1.15), cv = document.createElement('canvas'), c = cv.getContext('2d'), px = v => v * k; cv.width = k; cv.height = Math.round(k * H);
  c.fillStyle = P.c; c.fillRect(0, 0, k, cv.height); const x = px(.5 + WIN.x), y = px(H / 2 - WIN.y - WIN.h);
  c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.roundRect(x, y, px(WIN.w), px(WIN.h), px(.045)); c.fill(); c.globalCompositeOperation = 'source-over';
  const lines = word(id).toUpperCase().split(' '), room = px(.83), mid = px(H / 2 - WIN.y) + (cv.height - px(H / 2 - WIN.y)) * .48; let font = px(lines.length > 1 ? .09 : .135); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillStyle = P.k;
  const set = () => { c.font = `800 ${font}px Unbounded, sans-serif`; }; set(); font *= Math.min(1, room / Math.max(...lines.map(l => c.measureText(l).width))); set();
  lines.forEach((l, i) => c.fillText(l, k / 2, mid + font * (.36 + (i - (lines.length - 1) / 2) * 1.16)));
  const wide = Math.max(...lines.map(l => c.measureText(l).width)) / 2 + px(.05); if (wide < px(.36)) for (const d of [-1, 1]) { c.fillStyle = P.y; const q = k / 2 + d * (wide + px(.03)), r = px(.028); c.beginPath(); c.moveTo(q, mid - r); c.lineTo(q + r, mid); c.lineTo(q, mid + r); c.lineTo(q - r, mid); c.fill(); }
  const texture = canvas => { const t = new T.CanvasTexture(canvas); t.colorSpace = T.NoColorSpace; t.premultiplyAlpha = true; t.anisotropy = 8; return t; }, out = { id, paint, frame: texture(cv), art: texture(sheet), dispose() { out.frame.dispose(); out.art.dispose(); } }; return out;
}

/* ---------- материал ---------- */
const color = hex => { const c = new T.Color(); c.setStyle(hex, T.LinearSRGBColorSpace); return c; }; // краски мешаем как есть, без перевода: так же их мешает браузер
const BEND = `attribute float side;uniform float uBend,uTwist;
  void turnCard(inout vec3 p,inout vec3 n,out float a){float t=uTwist*p.y/${(H / 2).toFixed(3)},c=cos(t),s=sin(t);p.xz=vec2(p.x*c+p.z*s,-p.x*s+p.z*c);n.xz=vec2(n.x*c+n.z*s,-n.x*s+n.z*c);
    float k=uBend/${(H / 2).toFixed(3)};a=k*p.y;if(abs(k)>.0005){float R=1./k;p=vec3(p.x,(R-p.z)*sin(a),R-(R-p.z)*cos(a));c=cos(a);s=sin(a);n=vec3(n.x,n.y*c-n.z*s,n.y*s+n.z*c);}}\n`;
const vec = (...v) => `vec${v.length}(${v.map(x => x.toFixed(4)).join(',')})`;
const LOOK = `
  varying vec2 vCard;varying vec3 vSee;varying float vSide;uniform sampler2D uFrame,uArt,uShirt;uniform vec3 uTint,uDeep,uPaper,uHalo;uniform float uGlow,uSweep,uTime,uSheen;
  vec4 slice(int i,vec2 p){vec2 t=((p-${vec(WIN.x, WIN.y)})/${vec(WIN.w, WIN.h)}+${FIELD.bleed.toFixed(2)})/${(1 + 2 * FIELD.bleed).toFixed(2)};return vec4(clamp(t,.004,.996)*.5+vec2(i%2==1?.5:0.,i<2?.5:0.),0.,0.);}
  vec3 rainbow(float t){return .5+.5*cos(6.2832*(t+vec3(0.,.33,.67)));}
  vec3 linear(vec3 c){return pow(max(c,0.),vec3(2.2));}
  float window(vec2 p){vec2 q=abs(p-${vec(WIN.x + WIN.w / 2, WIN.y + WIN.h / 2)})-${vec(WIN.w / 2 - .045, WIN.h / 2 - .045)};return length(max(q,0.))+min(max(q.x,q.y),0.)-.045;}
  float rimOf(vec2 p){vec2 q=abs(p)-${vec(W / 2 - ROUND, H / 2 - ROUND)};return length(max(q,0.))+min(max(q.x,q.y),0.)-${ROUND.toFixed(3)};}
  float gFoil,gGloss;vec3 gLight;
  vec3 dress(){
    vec3 see=normalize(vSee);vec2 lean=see.xy/max(see.z,.3);lean*=min(1.,.62/max(length(lean),.001));gFoil=0.;gGloss=.5;gLight=vec3(0.);vec3 c;
    float shine=dot(see.xy,vec2(1.3,.9))+dot(vCard,vec2(.55,.8));
    if(vSide>.5){
      float d=window(vCard);vec4 f=texture2D(uFrame,vec2(vCard.x+.5,vCard.y/${H.toFixed(2)}+.5));vec3 art=vec3(0.);
      ${DEEP.map((v, i) => `{vec2 p=vCard-lean*${v.toFixed(3)},q=slice(${i},p).xy;${i ? `float s=texture2DLodEXT(uArt,q+vec2(-.007,.010),3.6).a;art*=1.-.5*s*s;` : ''}vec4 l=texture2D(uArt,q);art=art*(1.-l.a)+l.rgb;}`).join('')}
      float in1=window(vCard-lean*.05+vec2(-.012,.016));art*=mix(.42,1.,smoothstep(.012,-.07,in1));           // рамка бросает тень внутрь
      float grain=fract(sin(dot(floor(vCard*420.),vec2(12.99,78.23)))*43758.5);art*=.975+.05*grain;
      c=art*(1.-f.a)+f.rgb;gGloss=mix(.2,.6,f.a);
      float line=smoothstep(.0085,.0045,abs(d-.0135));line=max(line,smoothstep(.0055,.0025,abs(rimOf(vCard)+.017)));
      gFoil=line;float band=exp(-pow((fract(shine*.42+uSweep)-.5)*7.,2.));gLight+=rainbow(shine*.9)*band*.055*(1.-f.a)*uSheen;gLight+=linear(c)*uGlow;
    }else if(vSide<-.5){
      vec2 b=vec2(-vCard.x,vCard.y);lean.x=-lean.x;vec3 m=texture2D(uShirt,vec2(b.x+.5,b.y/${H.toFixed(2)}+.5)).rgb;float far=texture2D(uShirt,vec2(b.x-lean.x*.07+.5,(b.y-lean.y*.07)/${H.toFixed(2)}+.5)).r;
      float ring=.5+.5*sin(length(b)*46.-uTime*1.6);c=mix(uDeep,uTint,clamp(far*1.35*(.7+.3*ring),0.,1.)*(1.-m.b));c=mix(c,uPaper,m.b);gFoil=m.g;gGloss=.5;gLight+=linear(c)*uGlow*.7;
    }else{c=vec3(.93,.74,.42);gFoil=.85;gGloss=.4;}
    if(gFoil>.001){vec3 gold=mix(vec3(1.,.8,.46),rainbow(shine*.8+.1)*.55+.55,.28);c=mix(c,gold,gFoil);gLight+=gold*gFoil*.07;gLight+=gold*gFoil*exp(-pow((fract(shine*.5+uSweep)-.5)*9.,2.))*.4*uSheen;}
    float rim=rimOf(vCard);gLight+=uHalo*(.10+1.3*smoothstep(-.09,0.,rim)+(vSide==0.?1.5:0.));
    return linear(c)*.9;
  }\n`;

let blank = null;
const none = () => blank ??= Object.assign(new T.DataTexture(new Uint8Array([90, 90, 90, 255]), 1, 1), { needsUpdate: true });
export class Card {
  constructor({ shadow = true } = {}) {
    const u = this.u = { uBend: { value: 0 }, uTwist: { value: 0 }, uFrame: { value: none() }, uArt: { value: none() }, uShirt: { value: back() }, uTint: { value: new T.Color() }, uDeep: { value: new T.Color() }, uPaper: { value: new T.Color() }, uHalo: { value: new T.Color(0, 0, 0) }, uGlow: { value: 0 }, uSweep: { value: 0 }, uSheen: { value: 1 }, uTime: { value: 0 } };
    const m = new T.MeshStandardMaterial({ roughness: 1, metalness: 1, envMapIntensity: 1 });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = `${BEND}varying vec2 vCard;varying vec3 vSee;varying float vSide;\n${s.vertexShader}`.replace('#include <beginnormal_vertex>', `vec3 cardAt=position,objectNormal=normal;float cardA;turnCard(cardAt,objectNormal,cardA);
        vCard=position.xy;vSide=side;vec3 eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-cardAt;float ca=cos(cardA),sa=sin(cardA);vSee=vec3(eye.x,eye.y*ca+eye.z*sa,(eye.z*ca-eye.y*sa)*(side<0.?-1.:1.));`).replace('#include <begin_vertex>', 'vec3 transformed=cardAt;');
      s.fragmentShader = LOOK + s.fragmentShader.replace('#include <map_fragment>', 'diffuseColor.rgb=dress();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(gGloss,.24,gFoil);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gFoil*.8;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=gLight;').replace('#include <opaque_fragment>', 'vec3 calm=outgoingLight-gLight;outgoingLight=gLight+calm/(1.+.45*max(0.,max(calm.r,max(calm.g,calm.b))-.55));\n#include <opaque_fragment>'); // блик не должен выжигать рисунок
    };
    m.customProgramCacheKey = () => 'card';
    this.mesh = new T.Mesh(geometry(), m); this.mesh.frustumCulled = false;
    if (shadow) {
      const d = this.mesh.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking });
      d.onBeforeCompile = s => { Object.assign(s.uniforms, { uBend: u.uBend, uTwist: u.uTwist }); s.vertexShader = (BEND + s.vertexShader).replace('#include <begin_vertex>', 'vec3 transformed=position,cardN=vec3(0.);float cardA;turnCard(transformed,cardN,cardA);'); };
      d.customProgramCacheKey = () => 'card-shadow'; this.mesh.castShadow = this.mesh.receiveShadow = true;
    }
  }
  paint(i) { const P = PAINTS[i]; this.u.uTint.value.copy(color(P.a)); this.u.uDeep.value.copy(color(P.b)).multiplyScalar(.62); this.u.uPaper.value.copy(color(P.c)); return this; }
  wear(face) { this.face = face; this.u.uFrame.value = face?.frame ?? none(); this.u.uArt.value = face?.art ?? none(); return this; }
}

/* ---------- комната из светящихся панелей: её видно в золоте и в лаке ---------- */
export function studio(renderer, tint = '#ff9a5a') {
  const room = new T.Scene(), warm = new T.Color(tint), panel = (c, power, x, y, z, a, b, d) => { const m = new T.Mesh(new T.BoxGeometry(a, b, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(power), side: T.DoubleSide })); m.position.set(x, y, z); room.add(m); };
  room.background = new T.Color(0x0b0a10); panel(0xfff4e2, 7, 0, 7, 2, 6, .1, 1.6); panel(0xfff0dc, 4, -6, 3.5, 4, .1, 4, 1.4); panel(0xdfe8ff, 3.4, 6.5, 2.5, 3, .1, 5, 1); panel(warm, 3, 0, .5, -8, 13, 2.4, .1); panel(0xffffff, 2.6, 1.5, 3.5, 8, 5, .7, .1); panel(warm, 1, 0, -5, 0, 12, .1, 12);
  const maker = new T.PMREMGenerator(renderer), out = maker.fromScene(room, .025).texture; maker.dispose(); return out;
}
