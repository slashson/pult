// 3D-студия в духе закрытого казино: бархат, чёрный лак и золото. Доска из плиток, карточка вопроса, шкатулка с модификатором, колесо «Лудки», фишки игроков и золотая фольга.
// Камера стоит так, что на плоскости z = 0 одна единица мира равна одному rem: надписи HTML ложатся точно на фигуры.
import * as T from './lib/three.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { CARD, FAR, MAN, boardCells, cardTop, finalCells, manX } from './layout.js';
import { money } from './rules.js';
import { pipeline } from './post.js';
import { roulette } from './roulette.js';

const TAU = Math.PI * 2, ease = (dt, t) => 1 - Math.exp(-dt / t), LOOK = [0x0c7a52, 0x2247c4, 0xa80f30, 0xa8701c], GOLD = 0xd9a441, FOIL = [[2.2, 1.45, .5], [1.5, .95, .32], [2.4, 2, 1.3], [.9, .55, .16]], SPARKS = { red: [[2.2, .22, .3], ...FOIL], black: FOIL, zero: [[.2, 2, 1], [.5, 2.4, 1.4], ...FOIL] }; // цвет студии по волнам и в финале
const ON_CARD = ['buzz', 'answer', 'reveal', 'bet', 'write', 'verdict', 'result', 'truth'], ON_WHEEL = ['wheel', 'spin', 'reveal'];

export function stage(canvas, game, calm) {
  const { S } = game, renderer = new T.WebGLRenderer({ canvas, powerPreference: 'high-performance' }), post = pipeline(renderer), scene = new T.Scene(), camera = new T.PerspectiveCamera(35, 16 / 9, 10, 600); renderer.toneMapping = T.NoToneMapping;
  let H = 108, W = 192, size = '', time = 0, quality = 1, slow = 0;

  /* ---------- свет: тёмная комната с тёплыми софтбоксами, она же отражается в лаке и золоте ---------- */
  const room = new T.Scene(), panel = (c, power, x, y, z, a, b, d) => { const m = new T.Mesh(new T.BoxGeometry(a, b, d), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(power), side: T.DoubleSide })); m.position.set(x, y, z); room.add(m); };
  room.background = new T.Color(0x05050a); panel(0xffe2b0, 7, 0, 9, 4, 14, .1, 3); panel(0xffd9a0, 3.2, -10, 2, 5, .1, 9, 2); panel(0xcfdcff, 2.4, 10, 3, 4, .1, 8, 1.6); panel(0xffc070, 1.6, 0, -7, 6, 16, .1, 1.2); panel(0xffffff, 1.3, -4, 4, 11, 7, 1, .1); panel(0xffffff, .7, 5, -2, 11, 4, .5, .1);
  const maker = new T.PMREMGenerator(renderer); scene.environment = maker.fromScene(room, .025).texture; maker.dispose();
  const sun = new T.DirectionalLight(0xffe8c8, 1.5); sun.position.set(-50, 90, 90); scene.add(sun);
  const gold = new T.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: .24, emissive: 0x3a2408 }), lacquer = new T.MeshStandardMaterial({ color: 0x07070b, metalness: .1, roughness: .2 });

  /* ---------- задник: бархатный занавес и чёрный полированный пол ---------- */
  const tint = new T.Color(LOOK[0]), wall = new T.Mesh(new T.PlaneGeometry(1, 1), new T.ShaderMaterial({ depthWrite: false, uniforms: { t: { value: 0 }, c: { value: tint }, a: { value: 1.78 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 v;uniform float t,a;uniform vec3 c;
      vec3 drape(vec2 p,float blur){float x=p.x+sin(p.y*2.1+p.x*3.)*.006+sin(t*.22+p.x*5.)*.0025*(1.2-p.y);
        float w=x*46.+sin(x*9.)*2.4+sin(x*23.)*.8,f=.5+.5*sin(w),g=.5+.5*sin(w*2.3+1.);float fold=mix(pow(f,1.7)*.86+g*.14,.42,blur);
        float pool=0.;for(int i=0;i<4;i++){float k=(float(i)-1.5)*.5+sin(t*.09+float(i)*2.)*.03;vec2 d=(p-vec2(k,.98))*vec2(2.6,1.05);pool+=exp(-dot(d,d)*2.6);}
        float sheen=pow(f,9.)*(1.-blur);return c*(.035+fold*(.05+pool*.46))+(c*.7+vec3(.07,.05,.02))*sheen*pool*.13;}
      void main(){vec2 p=vec2((v.x-.5)*a,v.y);const float h=.215;vec3 col;
        if(v.y>h){col=drape(p,0.)*mix(.35,1.,smoothstep(h,h+.2,v.y));}
        else{float d=(h-v.y)/h;col=drape(vec2(p.x,h+(h-v.y)*2.6),.55+d*.45)*(.3-.24*d)+vec3(.0015,.0015,.002);}
        col+=vec3(1.,.66,.24)*exp(-abs(v.y-h)*900.)*.55*(1.-smoothstep(.55,1.,abs(p.x)/a*2.));gl_FragColor=vec4(col,1.);}` })); wall.position.z = -90; wall.renderOrder = -1; scene.add(wall);
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.2, 'rgba(255,255,255,.5)'); g.addColorStop(.45, 'rgba(255,255,255,.14)'); g.addColorStop(.7, 'rgba(255,255,255,.03)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const dust = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ map: soft, color: 0xffcf80, size: 1.5, transparent: true, opacity: .32, depthWrite: false, blending: T.AdditiveBlending })), specks = new Float32Array(90 * 3); for (let i = 0; i < 90; i++) specks.set([(Math.random() - .5) * 260, (Math.random() - .5) * 130, -70 + Math.random() * 60], i * 3); dust.geometry.setAttribute('position', new T.BufferAttribute(specks, 3)); scene.add(dust);

  /* ---------- плитки ---------- */
  const geos = new Map(), slab = (w, h, d, r) => { const k = [w, h, d, r].map(x => x.toFixed(2)).join(); if (!geos.has(k)) geos.set(k, new RoundedBoxGeometry(w, h, d, 3, r)); return geos.get(k); }, plane = new T.PlaneGeometry(1, 1), prints = new Map();
  function print(text, w, h, big) {
    const key = [text, w.toFixed(1), h.toFixed(1), big].join('|'); if (prints.has(key)) return prints.get(key);
    const k = 22, c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; 
    let px = (big ? Math.min(4.6, h * .56) : Math.min(3.8, h * .46)) * k; const font = () => { x.font = big ? `500 ${px}px Unbounded` : `600 ${px}px "Golos Text"`; }; font(); while (x.measureText(text).width > c.width * .9 && px > 2.8 * k) { px *= .95; font(); }
    const gloss = x.createLinearGradient(0, 0, 0, c.height); gloss.addColorStop(0, 'rgba(255,236,200,.04)'); gloss.addColorStop(.5, 'rgba(255,236,200,.006)'); gloss.addColorStop(1, 'rgba(255,236,200,0)'); x.fillStyle = gloss; x.beginPath(); x.roundRect(k * .6, k * .6, c.width - k * 1.2, c.height - k * 1.2, k * .7); x.fill(); const ink = x.createLinearGradient(0, c.height * .5 - px * .42, 0, c.height * .5 + px * .42); for (const [at, col] of big ? [[0, '#fff3cf'], [.45, '#f0c668'], [.55, '#d79c38'], [1, '#f6d98f']] : [[0, '#fffaf0'], [1, '#e6dcc6']]) ink.addColorStop(at, col); x.fillStyle = ink; x.fillText(text, c.width / 2, c.height * .53, c.width * .94); const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; prints.set(key, map); return map;
  }
  const board = new T.Group(), tiles = []; scene.add(board); let built = '';
  function tile(at, text, big, extra) {
    const mat = new T.MeshStandardMaterial({ roughness: .22, metalness: .1 }), edge = new T.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: .26 }), body = new T.Mesh(slab(at.w - .5, at.h - .5, 3, .9), mat), rimmed = new T.Mesh(slab(at.w, at.h, 2.4, 1.1), edge), ink = new T.Mesh(plane, new T.MeshBasicMaterial({ map: print(text, at.w, at.h, big), transparent: true, depthWrite: false })); ink.scale.set(at.w, at.h, 1); ink.position.z = 1.56; rimmed.position.z = -.1;
    const g = new T.Group(); g.add(rimmed, body, ink); g.position.set(at.x, H / 2 - at.y, -2); board.add(g); const t = { g, mat, edge, rimmed, ink, at, k: 0, hot: 0, off: 0, vy: 0, fall: 0, ...extra }; tiles.push(t); return t;
  }
  function build() {
    const key = S.final ? `f${H.toFixed(1)}` : `${S.wave}|${H.toFixed(1)}|${S.themes.map(t => t.name).join()}`; if (key === built) return; built = key;
    for (const t of tiles) { t.mat.dispose(); t.edge.dispose(); t.ink.material.dispose(); } tiles.length = 0; board.clear(); for (const p of prints.values()) p.dispose(); prints.clear(); for (const g of geos.values()) g.dispose(); geos.clear();
    if (S.final) { const cells = finalCells(S.final.themes.length, H); S.final.themes.forEach((t, i) => tile(cells(i), t.name, true, { final: i, order: i })); }
    else if (S.themes.length) { const cells = boardCells(S.themes.length, Math.max(...S.themes.map(t => t.cells.length)), H); S.themes.forEach((t, r) => { tile(cells.name(r), t.name, !!t.luck, { name: true, order: r, luck: t.luck }); t.cells.forEach((c, i) => tile(cells.cell(r, i), money(c.price), true, { r, c: i, order: r + i * .7, luck: t.luck })); }); }
    intro = 0;
  }
  let intro = 9; const hot = new T.Color(), cold = new T.Color();

  /* ---------- карточка вопроса ---------- */
  const card = new T.Group(), rimMat = new T.MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: .22 }), face = new T.Mesh(new RoundedBoxGeometry(CARD.w, CARD.h, 4, 4, 1.6), new T.MeshStandardMaterial({ color: 0x08080d, roughness: .34, metalness: .1 })), rim = new T.Mesh(new RoundedBoxGeometry(CARD.w + 1.1, CARD.h + 1.1, 3, 4, 1.4), rimMat); rim.position.z = -.6; card.add(face, rim); card.visible = false; scene.add(card);
  for (const [w, h, x, y] of [[CARD.w - 6, .14, 0, CARD.h / 2 - 2.2], [CARD.w - 6, .14, 0, 2.2 - CARD.h / 2], [.14, CARD.h - 6, CARD.w / 2 - 2.2, 0], [.14, CARD.h - 6, 2.2 - CARD.w / 2, 0]]) { const m = new T.Mesh(new T.BoxGeometry(w, h, .1), gold); m.position.set(x, y, 2.02); card.add(m); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) { const m = new T.Mesh(new T.OctahedronGeometry(.75), gold); m.position.set(x * (CARD.w / 2 - 2.2), y * (CARD.h / 2 - 2.2), 2.1); card.add(m); }
  let flown = 0; const from = new T.Vector3();

  /* ---------- шкатулка: лак с золотыми гранями, внутри свет, наружу выходит золотая медаль со знаком модификатора ---------- */
  const box = new T.Group(), lid = new T.Group(), add = (g, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); g.add(m); return m; }, frame = (g, w, h, d, r) => { for (const a of [-1, 1]) for (const b of [-1, 1]) { add(g, new T.CylinderGeometry(r, r, w, 10), gold, 0, a * h / 2, b * d / 2).rotation.z = Math.PI / 2; add(g, new T.CylinderGeometry(r, r, h, 10), gold, a * w / 2, 0, b * d / 2); add(g, new T.CylinderGeometry(r, r, d, 10), gold, a * w / 2, b * h / 2, 0).rotation.x = Math.PI / 2; } for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) add(g, new T.SphereGeometry(r * 1.5, 12, 10), gold, a * w / 2, b * h / 2, c * d / 2); };
  add(box, new RoundedBoxGeometry(24, 9, 15, 3, .4), lacquer); frame(box, 24, 9, 15, .34); add(lid, new RoundedBoxGeometry(24, 4, 15, 3, .4), lacquer, 0, 2, 7.5); const lidFrame = new T.Group(); lidFrame.position.set(0, 2, 7.5); frame(lidFrame, 24, 4, 15, .34); lid.add(lidFrame); lid.position.set(0, 4.7, -7.5); box.add(lid);
  const lock = add(box, new T.CylinderGeometry(1.7, 1.7, .9, 32), gold, 0, 2.6, 7.8); lock.rotation.x = Math.PI / 2; add(box, new T.OctahedronGeometry(.8), new T.MeshStandardMaterial({ color: 0xffffff, metalness: .2, roughness: .05, emissive: 0x554422 }), 0, 2.6, 8.5);
  const shineMat = new T.MeshBasicMaterial({ color: new T.Color(2.6, 1.7, .7), transparent: true, opacity: 0 }), shine = add(box, new T.PlaneGeometry(22.6, 13.6), shineMat, 0, 4.62, 0); shine.rotation.x = -Math.PI / 2; const halo = new T.Sprite(new T.SpriteMaterial({ map: soft, color: new T.Color(.7, .4, .13), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); halo.scale.set(64, 46, 1); scene.add(halo); box.visible = halo.visible = false; scene.add(box);
  const SIGN = { gift: 'дар', flip: '±', double: '×2', swap: '⇄', safe: '0', duel: '1:1', thief: '−', robin: '20%', spin: '?', rain: '+' }, faceMat = new T.MeshStandardMaterial({ metalness: .55, roughness: .3, color: 0xffffff, emissive: 0x9a9a9a }), medal = new T.Group(), coin = new T.Mesh(new T.CylinderGeometry(7.2, 7.2, 1.3, 72), [gold, faceMat, faceMat]); coin.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'XYZ'); add(medal, new T.TorusGeometry(7.1, .55, 14, 72), gold); medal.add(coin); medal.visible = false; scene.add(medal); let stamped = '';
  function stamp(mod) { // чеканка: знак тёмным по золоту
    if (stamped === mod) return; stamped = mod; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#e9b953'; x.fillRect(0, 0, 512, 512); x.translate(256, 256); x.strokeStyle = '#7a5214'; x.lineWidth = 5; for (let i = 0; i < 72; i++) { x.rotate(TAU / 72); x.beginPath(); x.moveTo(0, 212); x.lineTo(0, 228); x.stroke(); } x.beginPath(); x.arc(0, 0, 196, 0, TAU); x.stroke();
    x.fillStyle = x.strokeStyle = '#2c1a04'; if (mod === 'swap') { x.lineWidth = 26; x.lineCap = x.lineJoin = 'round'; for (const s of [1, -1]) { x.save(); x.scale(s, s); x.beginPath(); x.moveTo(-105, -42); x.lineTo(105, -42); x.moveTo(55, -92); x.lineTo(105, -42); x.lineTo(55, 8); x.stroke(); x.restore(); } } else { x.textAlign = 'center'; x.textBaseline = 'middle'; let px = 210; do { px -= 6; x.font = `600 ${px}px Unbounded`; } while (x.measureText(SIGN[mod]).width > 300); x.fillText(SIGN[mod], 0, px * .04); }
    faceMat.map?.dispose(); faceMat.map = new T.CanvasTexture(c); faceMat.map.colorSpace = T.SRGBColorSpace; faceMat.map.anisotropy = 8; faceMat.emissiveMap = faceMat.map; faceMat.needsUpdate = true;
  }

  /* ---------- колесо «Лудки» ---------- */
  const wheel = roulette(gold, lacquer, soft, calm); wheel.group.visible = wheel.back.visible = false; scene.add(wheel.back, wheel.group);

  /* ---------- фишки игроков ---------- */
  const heads = new Map(), R = 5.3, disc = new T.CylinderGeometry(R, R, 1.5, 72), hoop = new T.TorusGeometry(R, .2, 12, 72), inner = new T.TorusGeometry(R * .6, .11, 10, 64);
  function paint(h, color, number) {
    const key = color + number; if (h.key === key) return; h.key = key; const c = document.createElement('canvas'); c.width = c.height = 384; const x = c.getContext('2d'), ivory = '#f3ead6'; x.translate(192, 192); x.fillStyle = color; x.fillRect(-192, -192, 384, 384);
    x.fillStyle = ivory; for (let i = 0; i < 8; i++) { x.save(); x.rotate(i * TAU / 8 + TAU / 16); x.beginPath(); x.arc(0, 0, 192, -.17, .17); x.arc(0, 0, 146, .17, -.17, true); x.fill(); x.restore(); } x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 3; x.beginPath(); x.arc(0, 0, 144, 0, TAU); x.stroke();
    x.fillStyle = ivory; for (let i = 0; i < 32; i++) { const a = i * TAU / 32; x.beginPath(); x.arc(Math.cos(a) * 130, Math.sin(a) * 130, 3.4, 0, TAU); x.fill(); } x.fillStyle = '#0b0b10'; x.beginPath(); x.arc(0, 0, 116, 0, TAU); x.fill(); x.fillStyle = ivory; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 128px Unbounded'; x.fillText(number, 0, 6);
    const s = document.createElement('canvas'); s.width = 512; s.height = 8; const y = s.getContext('2d'); y.fillStyle = color; y.fillRect(0, 0, 512, 8); y.fillStyle = ivory; for (let i = 0; i < 8; i++) y.fillRect(i * 64 + 18, 0, 28, 8);
    for (const [m, canvas] of [[h.front, c], [h.side, s]]) { m.map?.dispose(); m.map = new T.CanvasTexture(canvas); m.map.colorSpace = T.SRGBColorSpace; m.map.anisotropy = 8; m.emissiveMap = m.map; m.needsUpdate = true; }
  }
  function head() {
    const g = new T.Group(), body = new T.Group(), front = new T.MeshStandardMaterial({ roughness: .3, emissive: 0x6a6a6a }), side = new T.MeshStandardMaterial({ roughness: .35, emissive: 0x505050 }), chip = new T.Mesh(disc, [side, front, front]); chip.rotation.set(Math.PI / 2, Math.PI / 2, 0, 'XYZ'); body.add(chip); for (const z of [-.75, .75]) { add(body, hoop, gold, 0, 0, z); add(body, inner, gold, 0, 0, z); }
    g.add(body); scene.add(g); return { g, body, front, side, x: null, jump: 0, vy: 0, shake: 0, spin: 0, over: 0, big: 1, seed: Math.random() * 9 };
  }

  /* ---------- золотая фольга ---------- */
  const N = calm ? 60 : 260, bits = new T.InstancedMesh(new T.PlaneGeometry(1.5, .9), new T.MeshBasicMaterial({ side: T.DoubleSide }), N), flakes = Array.from({ length: N }, () => ({ life: 0 })), dummy = new T.Object3D(); let next = 0; bits.frustumCulled = false; for (let i = 0; i < N; i++) bits.setColorAt(i, new T.Color(0xffffff)); scene.add(bits);
  function burst(x, y, z, n, colors, power = 1) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (18 + Math.random() * 38) * power, f = flakes[next]; Object.assign(f, { x, y, z, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .8 + 34 * power, vz: 10 + Math.random() * 20, life: 1.6 + Math.random() * 1.4, r: Math.random() * 9 }); bits.setColorAt(next, hot.setRGB(...colors[i % colors.length])); next = (next + 1) % N; } bits.instanceColor.needsUpdate = true; }

  function event(e) {
    const h = heads.get(e.id);
    if (e.type === 'open') { const t = tiles.find(t => t.r === e.at[0] && t.c === e.at[1]); if (t) from.copy(t.g.position); }
    if (e.type === 'theme') { const t = tiles.find(t => t.final === S.final.at) ?? tiles.find(t => !S.final.themes[t.final]?.out); if (t) from.copy(t.g.position); }
    if (e.type === 'buzz' && h) { h.vy = 46; h.spin = 1; burst(h.g.position.x, h.g.position.y + 4, 8, 14, FOIL, .6); }
    if (e.type === 'right' && h) { h.vy = 40; h.spin = 1; burst(h.g.position.x, h.g.position.y + 4, 10, 70, FOIL); }
    if (e.type === 'wrong' && h) h.shake = 1;
    if (e.type === 'bet' && h) h.vy = 26;
    if (e.type === 'luck') { const p = wheel.spot(); if (e.won.length) burst(p.x, p.y, p.z + 6, e.side === 'zero' ? 150 : 50, SPARKS[e.side], e.side === 'zero' ? 1.5 : .9); for (const id of e.won) { const w = heads.get(id); if (w) { w.vy = 40; w.spin = 1; burst(w.g.position.x, w.g.position.y + 4, 10, 24, FOIL, .8); } } for (const id of e.lost) { const w = heads.get(id); if (w) w.shake = 1; } }
    if (e.type === 'score' && h) h.big = e.d > 0 ? 1.25 : .8;
    if (e.type === 'effect') burst(0, H / 2 - 30, 12, 60, FOIL); if (e.type === 'bang') burst(-CARD.w / 2 + 14, H / 2 - cardTop(H) - CARD.h / 2, 10, 90, FOIL, 1.5);
    if (e.type === 'win') for (const x of [-60, 0, 60]) burst(x, -10, 10, 80, FOIL, 1.4);
    if (e.type === 'removed') { const t = tiles.find(t => t.final === e.i); if (t) { t.fall = .001; t.vy = 22; } }
  }

  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), rem = Math.min(w / 192, h / 108), k = Math.min(devicePixelRatio, [1280, 1920, 2560][quality] / w), key = [w, h, k].join(); if (key === size) return; size = key;
    H = h / rem; W = w / rem; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * k), Math.round(h * k), false); post.resize(Math.round(w * k), Math.round(h * k), quality); camera.aspect = w / h; camera.fov = 2 * Math.atan(H / 2 / FAR) * 180 / Math.PI; camera.position.set(0, 0, FAR); camera.updateProjectionMatrix();
    const back = (FAR + 90) / FAR; wall.scale.set(W * back * 1.1, H * back * 1.1, 1); wall.material.uniforms.a.value = w / h; document.documentElement.style.setProperty('--card-top', `${cardTop(H)}rem`);
  }

  function draw(dt) {
    resize(); build(); time += dt; intro += dt; const { phase } = S, k = ease(dt, .11), color = id => game.find(id)?.color ?? S.seats.find(p => p.id === id)?.color ?? '#ffffff';
    // Видеокарта не тянет: рисуем мельче
    if (dt >= .05 && quality) { slow++; if (slow > 60) { quality--; slow = 0; } } else slow = Math.max(0, slow - 2 * !!dt);
    tint.lerp(cold.set(LOOK[S.wave] ?? LOOK[0]), dt ? ease(dt, .5) : 1); wall.material.uniforms.t.value = calm ? 3 : time; if (!calm) dust.position.x = Math.sin(time * .05) * 12;

    /* доска */
    const shown = ['pick', 'strike'].includes(phase) || phase === 'intro' && intro > 1.6; board.visible = tiles.length > 0; const sunk = shown ? 0 : 1; board.position.z += ((sunk ? -60 : 0) - board.position.z) * (dt ? ease(dt, .16) : 1); const still = !dt && !time;
    let pointed = null; board.visible &&= phase !== 'host' && phase !== 'length' && phase !== 'win' && (shown || board.position.z > -58);
    for (const t of tiles) {
      const off = t.final !== undefined ? S.final?.themes[t.final]?.out : !t.name && S.themes[t.r]?.cells[t.c]?.done, on = !off && (phase === 'pick' ? t.name ? false : t.r === S.at[0] && t.c === S.at[1] : phase === 'strike' && t.final === S.final.at), line = phase === 'pick' && t.name && t.order === S.at[0];
      if (on) pointed = t; const born = calm ? 1 : Math.max(0, Math.min(1, (intro - 1.6 - t.order * .09) * 2.2)), pop = born >= 1 ? 1 : 1 - (1 - born) ** 3;
      t.hot += ((on ? 1 : line ? .45 : 0) - t.hot) * (dt ? k : 1); t.off += ((off ? 1 : 0) - t.off) * (dt ? ease(dt, .2) : 1);
      if (t.fall) { t.vy -= 130 * dt; t.fall += dt; t.g.position.y += t.vy * dt; t.g.position.z += 26 * dt; t.g.rotation.z += dt * (t.final % 2 ? -1.6 : 1.6); t.g.rotation.x += dt * 2; t.g.visible = t.g.position.y > -H; continue; }
      const near = calm || phase !== 'pick' ? 0 : Math.sin(time * 1.6 + t.at.x * .05 + t.at.y * .08) * .35;
      t.g.visible = !(t.final !== undefined && off); t.g.position.z = -2 + t.hot * (t.final !== undefined ? 4 : 9) - t.off * 9 + near; t.g.rotation.y = (1 - pop) * Math.PI + (on && !calm ? Math.sin(time * 3) * (t.final !== undefined ? .02 : .07) : 0); t.g.rotation.x = on && !calm ? Math.cos(time * 2.3) * .06 : 0; t.g.scale.setScalar(Math.max(.001, (.3 + .7 * pop) * (1 + (on ? t.final !== undefined ? .02 : .1 : 0) * t.hot - t.off * .1)));
      hot.set(S.turn ? color(S.turn) : '#ffffff'); cold.set(t.name ? 0x0d0d14 : 0x08080d); if (t.luck) cold.set(t.name || t.c % 2 ? 0x0a0a0f : 0x86102a).multiplyScalar(1 - t.off * .85); else cold.lerp(tint, t.name ? .05 : .1); t.mat.color.copy(cold).lerp(cold.set(t.name ? 0x3a2c12 : 0xe2b04c), t.hot); t.mat.metalness = .1 + .4 * t.hot; t.mat.emissive.setRGB(.55, .33, .09).multiplyScalar(t.name ? t.hot * .16 : t.hot); t.mat.roughness = .22 + .1 * t.hot; // выбранная плитка целиком золотая, а грань светится цветом игрока
      t.edge.color.set(GOLD).lerp(hot, t.name ? 0 : t.hot).multiplyScalar(1 - t.off * .93); t.edge.emissive.copy(hot).multiplyScalar(t.name ? 0 : t.hot * 1.5); t.edge.emissive.r += .2 * (1 - t.off); t.edge.emissive.g += .12 * (1 - t.off); t.edge.emissive.b += .035 * (1 - t.off); t.rimmed.scale.set(1 + (on ? .9 / t.at.w * t.hot : 0), 1 + (on ? .9 / t.at.h * t.hot : 0), 1);
      t.ink.material.opacity = 1 - t.off; t.ink.material.color.setScalar(t.name ? 1 : 1 - t.hot * .97); t.ink.visible = pop > .5 && t.off < .97;
    }

    /* карточка: плитка вылетает из доски и переворачивается вопросом */
    const luck = !!S.q?.luck && ON_WHEEL.includes(phase), wants = !luck && ON_CARD.includes(phase); flown = wants ? Math.min(1, flown + dt / (calm ? .01 : .6)) : Math.max(0, flown - dt / .25); card.visible = flown > .001; const f = 1 - (1 - flown) ** 3, cy = H / 2 - cardTop(H) - CARD.h / 2;
    card.position.set(from.x * (1 - f), from.y + (cy - from.y) * f, -2.5 + Math.sin(f * Math.PI) * 24); card.scale.setScalar(.1 + .9 * f); card.rotation.y = wants && !calm ? (1 - f) * TAU : 0; card.rotation.x = calm || f < 1 ? 0 : Math.sin(time * .8) * .006;
    const lit = S.answerer ? color(S.answerer) : phase === 'reveal' && S.winner ? '#4fe08a' : null; rimMat.color.lerp(hot.set(lit ?? GOLD), dt ? k : 1); rimMat.emissive.lerp(hot.set(lit ?? '#4a2f0c').multiplyScalar(lit ? 1.3 : 1), dt ? k : 1);

    wheel.draw(dt, S, luck, from, -43.5, cy + 4.6, time);

    /* шкатулка */
    const gift = ['mod', 'effect', 'target'].includes(phase); box.visible = halo.visible = medal.visible = gift; if (gift) {
      stamp(S.mod); const p = phase === 'mod' ? S.total - S.left : 9, wide = 1 - (1 - Math.min(1, p / .5)) ** 3, open = Math.max(0, Math.min(1, (p - .9) / .6)), rise = 1 - (1 - Math.max(0, Math.min(1, (p - 1.1) / .8))) ** 3, by = H / 2 - 38;
      box.position.set(0, by, -6); box.scale.setScalar((.6 + .4 * wide) * .95); box.rotation.set(.34, calm ? -.3 : -.3 + Math.sin(time * .5) * .12, 0); lid.rotation.x = -open * 1.9; shineMat.opacity = open; halo.material.opacity = open * .5; halo.position.set(0, by + 9, -14);
      medal.position.set(0, by + 3 + rise * 14, -2 + rise * 8); medal.scale.setScalar(.25 + .75 * rise); medal.rotation.y = calm ? 0 : (1 - rise) * TAU * 1.5 + Math.sin(time * 1.1) * .35 * rise; medal.visible = rise > .01;
    }

    /* фишки */
    const n = S.seats.length, ids = new Set(S.seats.map(p => p.id)); for (const [id, h] of heads) if (!ids.has(id)) { scene.remove(h.g); h.front.dispose(); h.side.dispose(); heads.delete(id); }
    S.seats.forEach((p, i) => {
      if (!heads.has(p.id)) heads.set(p.id, head()); const h = heads.get(p.id), who = game.find(p.id), x = manX(i, n), y = -H / 2 + MAN.bottom + MAN.h + 4.6, busy = S.answerer === p.id, mine = S.turn === p.id && ['pick', 'strike', 'target'].includes(phase), champ = phase === 'win' && S.champion === p.id, out = phase === 'buzz' && !game.can(p.id), sleepy = !who?.online || out;
      h.x = h.x === null ? x : h.x + (x - h.x) * k; h.vy -= 150 * dt; h.jump += h.vy * dt; if (h.jump <= 0) { h.jump = 0; h.vy = (champ || mine) && !calm && dt ? champ ? 34 : 9 : 0; }
      h.shake = Math.max(0, h.shake - dt * 1.4); h.spin = Math.max(0, h.spin - dt * 1.3); h.big += ((busy || champ ? 1.3 : 1) - h.big) * (dt ? ease(dt, .18) : 1); const low = game.score(p.id) < 0 ? 1 : 0; h.over += (low - h.over) * (dt ? ease(dt, .3) : 1); // ушёл в минус: фишка заваливается набок и тускнеет, но номер читается
      h.g.position.set(h.x + (calm ? 0 : Math.sin(h.shake * 40) * h.shake * 1.6), y + h.jump + (busy ? 2 : 0) + (calm ? 0 : Math.sin(time * 2 + h.seed) * .3), 2); h.g.scale.setScalar(h.big); h.body.rotation.set(-.06, h.spin * h.spin * TAU * 2 + (calm ? 0 : Math.sin(time * .9 + h.seed) * .22), h.over * .6);
      paint(h, p.color, p.number); h.front.color.setScalar(!who?.online ? .25 : out ? .4 : 1 - h.over * .45); h.side.color.copy(h.front.color); h.front.emissive.copy(h.front.color).multiplyScalar(.3); h.side.emissive.copy(h.front.color).multiplyScalar(.2);
    });

    /* фольга */
    for (let i = 0; i < N; i++) { const b = flakes[i]; if (b.life > 0) { b.life -= dt; b.vy -= 62 * dt; const air = Math.exp(-dt * 1.3); b.vx *= air; b.vy *= air; b.vz *= air; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.r += dt * 7; dummy.position.set(b.x, b.y, b.z); dummy.rotation.set(b.r, b.r * .7, b.r * .4); dummy.scale.setScalar(Math.min(1, Math.max(0, b.life) * 2)); } else dummy.scale.setScalar(0); dummy.updateMatrix(); bits.setMatrixAt(i, dummy.matrix); } bits.instanceMatrix.needsUpdate = true;
    post.render(scene, camera);
  }
  resize(); box.visible = card.visible = medal.visible = wheel.group.visible = wheel.back.visible = true; stamp('flip'); const probe = head(); paint(probe, '#ffffff', 1); post.warm(scene, camera); scene.remove(probe.g); box.visible = card.visible = medal.visible = wheel.group.visible = wheel.back.visible = false; // шейдеры собираем до начала партии
  return { event, draw };
}
