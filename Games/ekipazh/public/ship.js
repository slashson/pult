// Корабль с обложки: хром, красный нос и крылья, окна с экипажем. Получает пробоины, теряет куски, лечится чем попало и взрывается.
// Модель стоит носом вверх (ось Y). fi: угол вокруг корпуса, ноль смотрит на зрителя.
import { T, PI, clamp, smooth, lerp, pop, chase, rnd, paint, lit, add, group, mesh, box, ball, tube, hoop, pill, rod, glow, canvas, texture, NOISE } from './kit.js';
import { seeded } from './luck.js';
import { LOSS } from './rules.js';

const TAIL = -2.55, NOSE = 3.32, RED = [[-1.35, -.85], [2.1, 9]], WINDOW = -.6;
const PROFILE = new T.SplineCurve([[-2.55, .74], [-2.5, .87], [-2.36, .985], [-2, 1.07], [-1.35, 1.14], [-.4, 1.2], [.6, 1.2], [1.4, 1.125], [2.1, .955], [2.6, .745], [3, .495], [3.22, .275], [3.32, .001]].map(([y, r]) => new T.Vector2(y, r))).getPoints(260);
export function radius(y) { let i = PROFILE.findIndex(p => p.x >= y); if (i < 0) i = PROFILE.length - 1; if (!i) return PROFILE[0].y; const a = PROFILE[i - 1], b = PROFILE[i]; return lerp(a.y, b.y, (y - a.x) / Math.max(1e-6, b.x - a.x)); }
const slope = y => (radius(y + .02) - radius(y - .02)) / .04, UP = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1);

/* ---------- обшивка ---------- */
function skins() {
  const W = 2048, H = 1024, random = seeded(7), rings = [-2.55, -2.22, -1.35, -.85, -.18, .56, 1.3, 2.1, 2.64, 3.4], Y = y => H - (y - TAIL) / (NOSE - TAIL) * H, red = y => RED.some(([a, b]) => y > a && y < b), panels = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const a = rings[i], b = rings[i + 1], n = [9, 11, 8, 12, 9, 12, 10, 9, 6][i], shift = random();
    for (let k = 0; k < n; k++) { const x = (k + shift) / n * W, w = W / n; if (random() < .4) { const m = a + (b - a) * (.35 + random() * .3); panels.push([x, a, w, m], [x, m, w, b]); } else panels.push([x, a, w, b]); }
  }
  const each = f => panels.forEach(([x, a, w, b], i) => { const r = seeded(i * 31 + 5); for (const dx of [0, -W]) f(x + dx, Y(b), w, Y(a) - Y(b), r, red((a + b) / 2), i); }), noise = seeded(99);
  const color = canvas(W, H, c => {
    c.fillStyle = '#c3c8d1'; c.fillRect(0, 0, W, H);
    each((x, y, w, h, r, isRed) => { const l = r() * 26 - 13; c.fillStyle = isRed ? `rgb(${212 + l} ${38 + l * .5} ${20 + l * .4})` : `rgb(${190 + l} ${195 + l} ${205 + l})`; c.fillRect(x, y, w + 1, h + 1); });
    each((x, y, w, h) => { c.strokeStyle = 'rgb(16 18 24 / .75)'; c.lineWidth = 3; c.strokeRect(x, y, w, h); });
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgb(${noise() < .5 ? '255 255 255' : '20 22 30'} / ${noise() * .16})`; c.fillRect(noise() * W, noise() * H, 2 + noise() * 26, 1 + noise() * 1.5); }
    for (let i = 0; i < 130; i++) { const y = noise() * H; c.fillStyle = `rgb(24 20 22 / ${.04 + noise() * .1})`; c.fillRect(noise() * W, y, 3 + noise() * 8, 30 + noise() * 90); } // подтёки
  });
  const relief = canvas(W, H, c => {
    c.fillStyle = '#808080'; c.fillRect(0, 0, W, H);
    each((x, y, w, h, r) => { const l = Math.round(118 + r() * 26); c.fillStyle = `rgb(${l} ${l} ${l})`; c.fillRect(x, y, w + 1, h + 1); });
    each((x, y, w, h) => { c.strokeStyle = '#1c1c1c'; c.lineWidth = 5; c.strokeRect(x, y, w, h); c.strokeStyle = '#a8a8a8'; c.lineWidth = 2; c.strokeRect(x + 5, y + 5, w - 10, h - 10); });
    each((x, y, w, h, r, isRed, i) => {
      for (let q = x + 15; q < x + w - 8; q += 27) for (const p of [y + 13, y + h - 13]) { c.fillStyle = '#c8c8c8'; c.beginPath(); c.arc(q, p, 3.4, 0, 7); c.fill(); }
      if (i % 7 === 3 && h > 70) { c.fillStyle = '#4a4a4a'; for (let k = 0; k < 5; k++) c.fillRect(x + w * .25, y + h * .3 + k * 9, w * .5, 4); }
      if (i % 9 === 5 && h > 80) { c.strokeStyle = '#d8d8d8'; c.lineWidth = 7; c.strokeRect(x + w * .3, y + h * .32, w * .4, h * .36); }
    });
  });
  const src = relief.getContext('2d').getImageData(0, 0, W, H).data, bump = canvas(W, H, c => {
    const img = c.createImageData(W, H), d = img.data, h = (x, y) => src[(Math.min(H - 1, Math.max(0, y)) * W + (x + W) % W) * 4];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const nx = (h(x - 1, y) - h(x + 1, y)) / 88, ny = (h(x, y + 1) - h(x, y - 1)) / 88, l = Math.hypot(nx, ny, 1), i = (y * W + x) * 4; d[i] = (nx / l * .5 + .5) * 255; d[i + 1] = (ny / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255; }
    c.putImageData(img, 0, 0);
  });
  const orm = canvas(W / 2, H / 2, c => { c.scale(.5, .5); each((x, y, w, h, r, isRed) => { c.fillStyle = `rgb(0 ${isRed ? 92 + r() * 22 : 58 + r() * 46} ${isRed ? 70 : 255})`; c.fillRect(x, y, w + 1, h + 1); }); });
  const wrap = (source, srgb) => { const t = new T.CanvasTexture(source); t.wrapS = T.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = T.SRGBColorSpace; return t; };
  const rough = wrap(orm); return new T.MeshStandardMaterial({ map: wrap(color, true), normalMap: wrap(bump), normalScale: new T.Vector2(.85, .85), roughnessMap: rough, metalnessMap: rough, roughness: 1, metalness: 1, envMapIntensity: 1.15 });
}
function shellPart(root, skin, inner, from, to) {
  const rows = Math.max(6, Math.round((to - from) * 14)), pts = Array.from({ length: rows + 1 }, (_, i) => { const y = lerp(from, to, i / rows); return new T.Vector2(Math.max(.0005, radius(y)), y); });
  const geo = new T.LatheGeometry(pts, 96), uv = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uv.count; i++) uv.setY(i, (p.getY(i) - TAIL) / (NOSE - TAIL));
  const m = mesh(root, geo, skin, 0, 0, 0); m.castShadow = m.receiveShadow = true;
  mesh(root, new T.LatheGeometry(pts.map(q => new T.Vector2(Math.max(.0005, q.x - .05), q.y)), 48), inner, 0, 0, 0); return m;
}
// Лоскут, который ложится точно по корпусу: копоть, дыра, заплатка
function decal(root, material, y0, fi0, w, h, lift, turn = 0, n = 10) {
  const pos = [], uv = [], index = [], r0 = radius(y0), c = Math.cos(turn), s = Math.sin(turn);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
    const a = (i / n * 2 - 1) * w / 2, b = (j / n * 2 - 1) * h / 2, y = clamp(y0 + a * s + b * c, TAIL + .02, NOSE - .02), fi = fi0 + (a * c - b * s) / r0, r = radius(y) + lift;
    pos.push(Math.sin(fi) * r, y, Math.cos(fi) * r); uv.push(i / n, j / n); if (i < n && j < n) { const k = j * (n + 1) + i; index.push(k, k + 1, k + n + 2, k, k + n + 2, k + n + 1); }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); geo.setIndex(index); geo.computeVertexNormals(); return mesh(root, geo, material, 0, 0, 0);
}
// Сажает предмет на обшивку лицом наружу
function mount(item, y, fi, lift = 0) { const r = radius(y) + lift; item.position.set(Math.sin(fi) * r, y, Math.cos(fi) * r); item.quaternion.setFromUnitVectors(Z, new T.Vector3(Math.sin(fi), -slope(y), Math.cos(fi)).normalize()); return item; }

/* ---------- пламя ---------- */
export function flame(root, wide, color, x = 0, y = 0, z = 0) {
  const geo = new T.CylinderGeometry(1, 1, 1, 28, 18, true); geo.translate(0, -.5, 0);
  const u = { len: { value: 1 }, wide: { value: wide }, clock: { value: 0 }, power: { value: 1 }, tone: { value: new T.Color(color) }, seed: { value: rnd(50) } };
  const m = add(root, new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
    vertexShader: 'uniform float len,wide,clock,seed;varying float t;varying vec3 n,e,o;void main(){t=-position.y;float r=wide*(.86+.55*sin(min(1.,t*2.1)*1.57)*(1.-t))*pow(max(0.,1.-t),.62);r*=1.+(.05+.12*t)*sin(clock*37.+t*17.+seed)+.05*sin(clock*61.-t*29.);vec3 p=vec3(position.x*r,-t*len,position.z*r);o=vec3(position.x,t*len,position.z);n=normalMatrix*vec3(position.x,.18,position.z);vec4 w=modelViewMatrix*vec4(p,1.);e=-w.xyz;gl_Position=projectionMatrix*w;}',
    fragmentShader: `${NOISE}uniform float clock,power,seed;uniform vec3 tone;varying float t;varying vec3 n,e,o;void main(){float f=abs(dot(normalize(n),normalize(e))),w=noise(vec3(o.x*2.2,o.y*2.6+clock*13.,o.z*2.2+seed));float k=clamp(1.-t,0.,1.),body=pow(f,1.7)*(1.-smoothstep(.35,1.,t))*(.45+.9*w),core=pow(f,5.)*pow(k,2.4);gl_FragColor=vec4((tone*body*.95+mix(tone,vec3(1.),.7)*core*1.15)*power,1.);}` })), x, y, z);
  m.frustumCulled = false; m.renderOrder = 3; return { mesh: m, u, set(len, power, clock) { u.len.value = Math.max(.01, len); u.power.value = power; u.clock.value = clock; m.visible = power > .01; } };
}

/* ---------- картинки для пробоин и заплаток ---------- */
const art = {
  soot: () => texture(256, 256, (c, w) => { const r = seeded(3); for (let i = 0; i < 90; i++) { const a = r() * 7, d = r() ** 1.6 * 92, s = 16 + r() * 34, x = w / 2 + Math.cos(a) * d, y = w / 2 + Math.sin(a) * d, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, `rgb(10 7 8 / ${.34 * (1 - d / 110)})`); g.addColorStop(1, 'rgb(10 7 8 / 0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); } }),
  hole: seed => texture(256, 256, (c, w) => { c.translate(w / 2, w / 2); const shape = k => { const r = seeded(seed); c.beginPath(); for (let i = 0; i < 17; i++) { const a = i / 17 * 2 * PI, d = (62 + r() * 52) * k; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.fill(); }; c.fillStyle = '#2a2326'; shape(1.09); c.fillStyle = '#050304'; shape(1); }),
  heat: seed => texture(256, 256, (c, w) => { c.translate(w / 2, w / 2); const r = seeded(seed); c.beginPath(); for (let i = 0; i < 17; i++) { const a = i / 17 * 2 * PI, d = 62 + r() * 52; c.lineTo(Math.cos(a) * d, Math.sin(a) * d); } c.closePath(); c.shadowColor = '#fff'; c.shadowBlur = 22; c.strokeStyle = '#fff'; c.lineWidth = 9; c.stroke(); c.stroke(); }),
  plate: () => texture(256, 256, (c, w) => { c.fillStyle = '#8c939e'; c.fillRect(8, 8, w - 16, w - 16); const r = seeded(12); for (let i = 0; i < 160; i++) { c.fillStyle = `rgb(${r() < .5 ? '255 255 255' : '30 34 44'} / .09)`; c.fillRect(r() * w, r() * w, 60 * r(), 2); } c.strokeStyle = '#3a3f49'; c.lineWidth = 7; c.strokeRect(11, 11, w - 22, w - 22); for (const x of [32, 96, 160, 224]) for (const y of [32, 224]) for (const [p, q] of [[x, y], [y, x]]) { c.fillStyle = '#2b2f37'; c.beginPath(); c.arc(p, q, 11, 0, 7); c.fill(); c.fillStyle = '#dfe5ee'; c.beginPath(); c.arc(p - 2, q - 2, 7, 0, 7); c.fill(); } }),
  aid: () => texture(384, 128, (c, w, h) => { c.fillStyle = '#eab184'; c.beginPath(); c.roundRect(2, 6, w - 4, h - 12, 56); c.fill(); c.fillStyle = '#f7d9b8'; c.beginPath(); c.roundRect(w / 2 - 54, 12, 108, h - 24, 12); c.fill(); c.fillStyle = '#b87c50'; for (let x = 0; x < 6; x++) for (let y = 0; y < 5; y++) for (const s of [38, w - 110]) { c.beginPath(); c.arc(s + x * 14 - (x > 4 ? 0 : 0), 28 + y * 18, 3.4, 0, 7); c.fill(); } }),
  wood: () => texture(384, 96, (c, w, h) => { c.fillStyle = '#b57f45'; c.fillRect(0, 0, w, h); const r = seeded(4); for (let i = 0; i < 26; i++) { c.strokeStyle = `rgb(84 50 22 / ${.2 + r() * .4})`; c.lineWidth = 1 + r() * 3; c.beginPath(); const y = r() * h; c.moveTo(0, y); c.bezierCurveTo(w * .3, y + r() * 14 - 7, w * .6, y + r() * 14 - 7, w, y); c.stroke(); } c.strokeStyle = '#5b3716'; c.lineWidth = 5; c.strokeRect(0, 0, w, h); for (const x of [26, w - 26]) for (const y of [26, h - 26]) { c.fillStyle = '#33363e'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); } }),
};

// Где рвётся обшивка: [место вдоль корпуса, угол]. Окна не трогаем, экипажу и так тяжело
const WOUNDS = [[.2, .34], [-1.55, -.35], [1.42, .1], [-.55, .62], [2.35, -.25], [-1.95, .55], [.95, .78], [-1.05, -.95], [.6, -1.32], [1.95, .62]];

export function ship(root) {
  const body = group(root), skin = skins(), inner = new T.MeshStandardMaterial({ color: 0x1b1411, roughness: .9, side: T.BackSide, emissive: 0xff5a12, emissiveIntensity: .05 }), red = paint(0xd22a16, .36, .25), chrome = paint(0xc9ced8, .2, 1), dark = paint(0x14171f, .5, .7);
  const chunk = () => { const g = group(body); g.v = new T.Vector3(); g.w = new T.Vector3(); return g; };
  const tail = chunk(), mid = chunk(), nose = chunk(), tip = chunk(), wings = [0, 1, 2, 3].map(chunk), chunks = [tail, mid, nose, tip, ...wings];
  shellPart(tail, skin, inner, TAIL, -.85); shellPart(mid, skin, inner, -.85, 1.3); shellPart(nose, skin, inner, 1.3, 2.64); shellPart(tip, skin, inner, 2.64, NOSE);
  for (const [y, g] of [[-2.22, tail], [-1.35, tail], [-.85, tail], [1.3, mid], [2.1, nose]]) { const h = hoop(g, chrome, 0, y, 0, radius(y) + .004, .021); h.rotation.x = PI / 2; h.castShadow = true; }

  /* ---------- сопла и крылья ---------- */
  const ring = mesh(tail, new T.LatheGeometry([[.6, -2.42], [.8, -2.5], [.85, -2.62], [.86, -3.06], [.76, -3.08], [.7, -2.8], [.62, -2.62], [.001, -2.6]].map(p => new T.Vector2(...p)), 56), new T.MeshStandardMaterial({ color: 0x1b2030, roughness: .42, metalness: .8, side: T.DoubleSide }), 0, 0, 0); ring.castShadow = true;
  const hot = new T.MeshBasicMaterial({ color: 0x6cc4ff }), core = mesh(tail, new T.CircleGeometry(.66, 40), hot, 0, -2.66, 0); core.rotation.x = PI / 2;
  const main = flame(tail, .7, 0x3aa8ff, 0, -2.72, 0), halo = glow(tail, 0x3aa8ff, 0, -3.1, 0, 4.4, .8);
  const fin = new T.Shape([[.9, -.95], [2.14, -1.72], [2.42, -2.02], [2.42, -2.95], [2.2, -3.02], [.9, -2.32]].map(p => new T.Vector2(...p))), finGeo = new T.ExtrudeGeometry(fin, { depth: .07, bevelEnabled: true, bevelThickness: .025, bevelSize: .03, bevelSegments: 2 }); finGeo.translate(0, 0, -.035); finGeo.rotateY(-PI / 2);
  const jets = wings.map((g, i) => {
    g.rotation.y = i * PI / 2; g.turn = g.rotation.y; const f = mesh(g, finGeo, red, 0, 0, 0); f.castShadow = f.receiveShadow = true;
    const n = pill(g, chrome, 0, -2.12, 2.44, .2, 1.72); n.castShadow = n.receiveShadow = true; pill(g, red, 0, -1.72, 2.6, .075, .55); const h = hoop(g, dark, 0, -3, 2.44, .19, .035); h.rotation.x = PI / 2;
    const bulb = ball(g, new T.MeshBasicMaterial({ color: 0xffffff }), 0, -3.12, 2.44, .155), light = glow(g, 0x4fc8ff, 0, -3.18, 2.44, 1.5, .9);
    return { bulb, light, fire: flame(g, .15, 0x4fc8ff, 0, -3.16, 2.44) };
  });

  /* ---------- окна и экипаж ---------- */
  const rim = new T.MeshStandardMaterial({ color: 0xd8931a, roughness: .28, metalness: .85, emissive: 0xff9a14, emissiveIntensity: .32 }), pane = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .04, metalness: 0, transparent: true, opacity: .1, depthWrite: false, envMapIntensity: 2 }), dome = new T.SphereGeometry(.285, 28, 12, 0, 2 * PI, 0, PI / 2.05); dome.rotateX(PI / 2);
  // За лицом стекло тёмно-синее, светится только ободок: так экипаж видно с дивана. Пустые места заняты кактусом и уточкой
  const STAY = [g => { const c = paint(0x4cbf68, .8), pot = tube(g, paint(0xe08a45, .8), 0, -.15, 0, .1, .11, .075); pot.castShadow = false; pill(g, c, 0, .02, 0, .06, .17); rod(g, c, [.04, -.01, 0], [.12, 0, 0], .028); rod(g, c, [.12, 0, 0], [.12, .1, 0], .028); rod(g, c, [-.04, .03, 0], [-.12, .04, 0], .028); rod(g, c, [-.12, .04, 0], [-.12, .13, 0], .028); }, null, null, g => { const c = paint(0xffd23c, .35); ball(g, c, 0, -.09, 0, .16, .1, .12); ball(g, c, .06, .06, .02, .095); ball(g, paint(0xff8a2b, .4), .165, .045, .03, .05, .022, .035); for (const x of [.03, .11]) ball(g, paint(0x111111, .3), x, .09, .1, .016); }];
  const windows = [-.45, .27, .97, 1.66].map((y, i) => {
    const g = mount(group(i < 3 ? mid : nose), y, WINDOW, -.02), glass = new T.MeshBasicMaterial({ color: 0xffc24a });
    mesh(g, new T.CircleGeometry(.265, 32), glass, 0, 0, .03); const r = hoop(g, rim, 0, 0, .05, .285, .06); r.castShadow = true; const bubble = mesh(g, dome, pane, 0, 0, .06); bubble.renderOrder = 2;
    const light = glow(g, 0xffa521, 0, 0, .02, 1.5, .5), stay = group(g, 0, 0, .12), seat = group(g), head = group(seat, 0, -.02, .12), coat = new T.MeshStandardMaterial({ roughness: .45, metalness: 0 }), ink = paint(0x120d16, .4), white = new T.MeshBasicMaterial({ color: 0xffffff });
    ball(head, coat, 0, 0, 0, .205, .2, .16); const eyes = [-.068, .068].map(x => { const e = ball(head, white, x * 1.15, .05, .13, .064, .072, .045), p = ball(head, ink, x * 1.1, .05, .168, .03, .035, .016); return [e, p]; });
    const mouth = ball(head, paint(0x2a0a12, .6), 0, -.075, .145, .06, .02, .03);
    // Искры, когда человек замкнул пульт
    const arcs = add(g, new T.LineSegments(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(3 * 36), 3)), new T.LineBasicMaterial({ color: new T.Color(0x7fe6ff).multiplyScalar(3), transparent: true, blending: T.AdditiveBlending, depthWrite: false })), 0, 0, .3); arcs.frustumCulled = false; arcs.visible = false;
    STAY[i]?.(stay); head.visible = false; return { g, seat, stay, glass, light, head, coat, eyes, mouth, arcs, shout: 0, look: 0, hop: 0, zap: 0, seen: 0 };
  });

  /* ---------- пробоины и чем их лечат ---------- */
  const soot = new T.MeshBasicMaterial({ map: art.soot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }), sheet = make => new T.MeshStandardMaterial({ map: make(), roughness: .55, metalness: .1, transparent: true, alphaTest: .4, side: T.DoubleSide }), plate = sheet(art.plate), aid = sheet(art.aid), wood = sheet(art.wood); plate.metalness = .75; plate.roughness = .38;
  const shard = new T.MeshStandardMaterial({ color: 0x9aa0ab, roughness: .3, metalness: .95, side: T.DoubleSide });
  const wounds = WOUNDS.map(([y, fi], i) => {
    const host = y < -.85 ? tail : y < 1.3 ? mid : nose, turn = i * 1.9, r = seeded(i + 40), size = .72 + r() * .16, blast = group(host), mend = group(host), heat = new T.MeshBasicMaterial({ map: art.heat(i + 1), transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    const smut = decal(host, soot, y, fi, 1.75, 1.75, .006, turn); smut.renderOrder = 1; decal(blast, new T.MeshBasicMaterial({ map: art.hole(i + 1), transparent: true, depthWrite: false }), y, fi, size, size, .012, turn).renderOrder = 1.1; decal(blast, heat, y, fi, size, size, .016, turn).renderOrder = 1.2;
    // Рваные лепестки по краю
    const p = [], at = (d, a, lift) => { const yy = y + Math.sin(a) * d, f = fi + Math.cos(a) * d / radius(y), q = radius(yy) + lift; return [Math.sin(f) * q, yy, Math.cos(f) * q]; };
    for (let k = 0; k < 9; k++) { const a = k / 9 * 2 * PI + r() * .4, d = size * (.3 + r() * .1); p.push(...at(d, a - .3, .005), ...at(d, a + .3, .005), ...at(d + .1 + r() * .12, a + r() * .3 - .15, .1 + r() * .14)); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(p, 3)); geo.computeVertexNormals(); mesh(blast, geo, shard, 0, 0, 0).castShadow = true;
    if (i % 3 === 0) decal(mend, plate, y, fi, .92, .86, .035, turn * .3 - .3); else if (i % 3 === 1) { decal(mend, aid, y, fi, 1.25, .42, .03, turn + .4); decal(mend, aid, y, fi, 1.25, .42, .042, turn + 1.9); } else { decal(mend, wood, y, fi, 1.3, .34, .035, .45); decal(mend, wood, y, fi, 1.3, .34, .055, -.5); }
    const spot = mount(group(host), y, fi, .08); smut.visible = blast.visible = mend.visible = false; return { smut, blast, mend, heat, spot, open: false, fixed: 0, hot: 0, fire: 0, y, fi };
  });
  // Вместо потерянного носа дорожный конус, вместо крыльев доска с вентилятором и веник
  const cone = group(nose, 0, 2.62, 0); tube(cone, paint(0xff7a1c, .6), 0, .5, 0, .08, 1, .5); for (const [y, h] of [[.36, .16], [.7, .13]]) tube(cone, paint(0xffffff, .6), 0, y, 0, lerp(.505, .085, y + h / 2), h, lerp(.505, .085, y - h / 2)); box(cone, paint(0xe5620e, .7), 0, .02, 0, 1.25, .07, 1.25);
  const fan = group(tail); fan.rotation.y = -PI / 2; const plank = box(fan, wood, 0, -1.9, 1.75, .1, .42, 1.5); plank.castShadow = true; const wheel = group(fan, 0, -2.05, 2.5); hoop(wheel, chrome, 0, 0, 0, .46, .03); hoop(wheel, chrome, 0, 0, 0, .3, .018); ball(wheel, red, 0, 0, .05, .1); const blades = group(wheel); for (let i = 0; i < 4; i++) { const b = box(blades, paint(0x7fd8ff, .4), 0, 0, 0, .14, .38, .03); b.position.set(Math.cos(i * PI / 2) * .22, Math.sin(i * PI / 2) * .22, 0); b.rotation.z = i * PI / 2 + PI / 2; b.rotation.y = .5; } wheel.rotation.x = PI / 2;
  const broom = group(tail); broom.rotation.y = PI / 2; rod(broom, wood, [0, -1.5, .9], [0, -2.1, 2.25], .06); const brush = tube(broom, paint(0xe0b13c, .95), 0, -2.45, 2.52, .12, .95, .36, 14); brush.rotation.x = -.42; const tie = hoop(broom, red, 0, -2.13, 2.37, .15, .035); tie.rotation.x = PI / 2 - .42;
  const spares = [{ lost: tip, own: cone }, { lost: wings[3], own: fan }, { lost: wings[1], own: broom }].map((s, i) => { s.own.visible = false; return { ...s, side: [0, 1, -1][i], state: 'ok', grow: 0 }; }); // порядок тот же, что у LOSS. side: сверху крыло или снизу

  let boom = 0, throttle = 1; const V = new T.Vector3();
  const it = {
    body, windows, wounds, spares, chunks, tail, throttle: 1, dead: false, upright: false,
    // Новая пробоина. Возвращает её место, чтобы там же рвануло
    hurt() { const free = wounds.filter(w => !w.open && !w.fixed), w = free[0] ?? wounds.filter(w => w.fixed)[0] ?? wounds[Math.floor(rnd(wounds.length))]; Object.assign(w, { open: true, fixed: 0, hot: 1, fire: 1 }); return w; },
    at(w, to = V) { return w.spot.getWorldPosition(to); },
    face(i, to = V) { return windows[i].arcs.getWorldPosition(to); },
    // count: сколько кусков уже потеряно по правилам
    lose(count) { return spares.slice(0, count).filter(s => s.state === 'ok').map(s => { s.state = 'lost'; return s; }); },
    // Ремонт: заплатки ложатся по одной, u идёт от 0 до 1
    mend(u) { const open = wounds.filter(w => w.open || w.fixed === 2), done = []; open.forEach((w, i) => { if (w.open && u > (i + .5) / (open.length + 1)) { w.open = false; w.fixed = 2; w.pop = 0; done.push(w); } }); for (const s of spares) if (s.state === 'lost' && u > .55) { s.state = 'mended'; done.push(s); } return done; },
    settle() { for (const w of wounds) if (w.fixed) w.fixed = 1; },
    explode() { it.dead = true; boom = 0; chunks.forEach((c, i) => { const y = [-1.7, .2, 1.9, 3][i] ?? -2, side = i > 3 ? c.turn : rnd(6); c.v.set(Math.sin(side) * rnd(.8, 2.4), y * rnd(.7, 1.2), Math.cos(side) * rnd(.8, 2.6)); c.w.set(rnd(-1.6, 1.6), rnd(-1, 1), rnd(-1.6, 1.6)); }); },
    step(dt, { clock, hull, crew, power = 1, silent, calm }) {
      const low = hull < LOSS.at(-1).below + 2 ? .5 + .5 * Math.sin(clock * 7) : 0, dim = it.dead ? 0 : 1; throttle = chase(throttle, it.throttle, 6, dt);
      if (it.dead) { boom += dt; for (const c of chunks) { c.position.addScaledVector(c.v, dt); c.v.multiplyScalar(Math.exp(-dt * .28)); c.rotation.x += c.w.x * dt; c.rotation.y += c.w.y * dt; c.rotation.z += c.w.z * dt; } inner.emissiveIntensity = .55 * Math.exp(-boom * .6); }
      const flicker = 1 + .06 * Math.sin(clock * 53) + .05 * Math.sin(clock * 91), fire = power * throttle * dim;
      main.set(.4 + 2.3 * fire * flicker, clamp(fire * 1.15) * flicker, clock); hot.color.setRGB(.4, 1, 1.8).multiplyScalar(.12 + .8 * fire); halo.material.color.copy(halo.tint).multiplyScalar(.42 * fire * flicker); halo.scale.setScalar(3.2 + 1.5 * fire);
      jets.forEach((j, i) => { const f = fire * (wings[i].visible ? 1 : 0); j.fire.set(.2 + 1.05 * f * flicker, clamp(f), clock); j.bulb.material.color.setRGB(.7, 1.7, 2.4).multiplyScalar(.06 + .8 * fire); j.light.material.color.copy(j.light.tint).multiplyScalar(.6 * f * flicker); });
      windows.forEach((w, i) => {
        const c = crew[i]; w.head.visible = !!c; w.zap = Math.max(0, w.zap - dt); w.hop = Math.max(0, w.hop - dt * 2.2); w.seen = chase(w.seen, c ? 1 : 0, 6, dt);
        const jam = w.zap > 0 && Math.sin(clock * 17 + i) > .2, on = (jam ? .3 : 1) * (it.dead ? .08 : 1); w.glass.color.setRGB(lerp(.012, .85, low), lerp(.035, .03, low), lerp(.1, .02, low)).multiplyScalar(it.dead ? .1 : 1); w.light.material.color.copy(w.light.tint).multiplyScalar((c ? .3 : .2) * on * (1 - low)); w.stay.visible = !c && !it.dead; w.stay.rotation.z = it.upright ? 0 : PI / 2; w.arcs.visible = w.zap > 0;
        if (w.zap > 0 && dt > 0) { const p = w.arcs.geometry.attributes.position; for (let k = 0; k < 6; k++) { let x = 0, y = 0; const a = rnd(2 * PI); for (let q = 0; q < 3; q++) { const nx = x + Math.cos(a) * .17 + rnd(-.08, .08), ny = y + Math.sin(a) * .17 + rnd(-.08, .08); p.setXYZ(k * 6 + q * 2, x, y, 0); p.setXYZ(k * 6 + q * 2 + 1, nx, ny, 0); x = nx; y = ny; } } p.needsUpdate = true; }
        if (!c) return; w.coat.color.set(c.color); w.coat.emissive.set(c.color); w.coat.emissiveIntensity = .3; w.seat.rotation.z = it.upright ? 0 : PI / 2; w.shout = chase(w.shout, c.shout ? 1 : 0, 14, dt); w.look = chase(w.look, c.look ?? 0, 5, dt);
        const yell = w.shout * (.6 + .4 * Math.sin(clock * 17 + i * 2)) * (silent ? .25 : 1), bob = Math.sin(clock * 2.1 + i * 1.7) * .012; w.head.position.set(w.look * .05, -.02 + bob + w.hop * w.hop * .09 + yell * .03, .12); w.head.rotation.set(w.zap > 0 && !calm ? Math.sin(clock * 70) * .2 : -.1 * yell, w.look * .5, silent && c.shout ? Math.sin(clock * 6 + i) * .4 : w.look * -.12); w.head.scale.setScalar((c.online ? .92 : .74) * w.seen);
        w.mouth.scale.set(.05 + .025 * yell, .016 + .07 * yell, .03); const blink = Math.sin(clock * .9 + i * 5) > .985 || !c.online ? .15 : 1; for (const [e, p] of w.eyes) { e.scale.y = .072 * blink; p.scale.y = .035 * blink; p.position.y = .05 + (w.zap > 0 ? .02 : 0); }
      });
      for (const w of wounds) { w.hot = chase(w.hot, w.open ? .16 : 0, .9, dt); w.fire = Math.max(0, w.fire - dt / 9); w.pop = Math.min(1, (w.pop ?? 1) + dt * 2.4); w.smut.visible = w.open || w.fixed > 0; w.blast.visible = w.open; w.mend.visible = w.fixed > 0; w.mend.scale.setScalar(w.fixed ? lerp(1.35, 1, pop(w.pop)) : 1); w.heat.color.setRGB(3.4 * w.hot + .4, 1.05 * w.hot ** 1.3 + .05, .22 * w.hot ** 2).multiplyScalar(.85 + .15 * Math.sin(clock * 13 + w.y * 9)); }
      for (const s of spares) { s.grow = Math.min(1, s.grow + (s.state === 'mended' ? dt * 1.8 : 0)); s.lost.visible = it.dead ? s.state === 'ok' : s.state === 'ok'; s.own.visible = s.state === 'mended' && !it.dead; s.own.scale.setScalar(Math.max(.001, pop(s.grow))); }
      blades.rotation.z += dt * 14 * dim;
    },
  };
  return it;
}

// Копия крыла или носа, которая улетает сама. v: куда её вырвало
export function debris(root, part, v) {
  part.updateWorldMatrix(true, true); const clone = part.clone(true); clone.traverse(o => { if (o.isSprite || o.material?.isShaderMaterial) o.visible = false; });
  // Кружится вокруг своей середины, а не вокруг середины корабля
  const box = new T.Box3().setFromObject(part), it = group(root), mid = box.getCenter(new T.Vector3()); it.position.copy(mid); part.matrixWorld.decompose(clone.position, clone.quaternion, clone.scale); clone.position.sub(mid); it.add(clone);
  return { it, v: new T.Vector3(...v), w: new T.Vector3(rnd(-2, 2), rnd(-2, 2), rnd(2, 4) * (rnd() < .5 ? -1 : 1)), age: 0, step(dt) { this.age += dt; this.v.x -= dt * 7; it.position.addScaledVector(this.v, dt); it.rotation.x += this.w.x * dt; it.rotation.y += this.w.y * dt; it.rotation.z += this.w.z * dt; if (this.age > 4) { it.removeFromParent(); return false; } return true; } };
}
