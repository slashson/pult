'use strict';
/* ---------- настройки ---------- */
const FLOORS = 20, NEED = 8;
const $ = id => document.getElementById(id);
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const people = n => n % 10 === 1 && n % 100 !== 11 ? `${n} человек` : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? `${n} человека` : `${n} человек`;

/* ---------- признаки монстров: уровень сложности и объяснение ---------- */
const TELLS = {
  redEyes:   [1, 'у него горели красные глаза'],
  grin:      [1, 'слишком широкая улыбка, полная зубов'],
  claws:     [1, 'вместо пальцев у него были когти'],
  faceless:  [1, 'у него не было лица'],
  arms:      [2, 'руки свисали почти до пола'],
  neck:      [2, 'слишком длинная шея'],
  thirdEye:  [2, 'на лбу был третий глаз'],
  flipped:   [2, 'лицо было перевёрнуто'],
  floating:  [2, 'ноги не касались пола'],
  blackEyes: [3, 'глаза были полностью чёрные, без белков'],
  twitch:    [3, 'голова дёргалась, как у сломанной куклы'],
  speech:    [3, 'его выдали слова'],
  saw:       [0, 'это маньяк с бензопилой'],
  clone:     [3, 'это двойник пассажира, который уже ехал с тобой'],
};
const HUMAN_LINES = [
  'Слава богу, лифт! Подвинетесь немного?', 'Лестница завалена. Можно с вами?', 'Скорее, пожалуйста! За мной кто-то шёл.',
  'Мне бы только до первого этажа…', 'Свет погас час назад. Что вообще происходит?', 'Вы точно человек? Ну слава богу.',
  'Не светите в глаза, пожалуйста!', 'Телефон не ловит. Вы вниз едете?', 'Там в коридоре что-то ходит. Поехали отсюда!',
  'Я живу здесь, на {f}-м. Больше ни ногой.', 'Хорошо, что лифт ещё ездит!', 'Руки трясутся… Можно войти?',
];
const MONSTER_LINES = [
  'Я живу здесь, на {w}-м этаже. Впустите.', 'Я че-ло-век. Ты че-ло-век. Впусти че-ло-ве-ка.', 'Как вкусно у вас в лифте пахнет…',
  'Открой дверь. Открой дверь. Открой дверь.', 'Эта кожа мне почти по размеру. Можно войти?', 'Я уже давно не дышу. Можно к вам?',
  'Сколько вас там внутри? Мягкие?', 'Мы один человек. Мы хотим вниз.',
];

/* ---------- звук ---------- */
const Sound = {
  ctx: null, on: true, master: null, hum: null,
  init() {
    if (this.ctx) return this.ctx.resume();
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.ctx = new C(); this.master = c.createGain(); this.master.gain.value = this.on ? .7 : 0; this.master.connect(c.destination);
    const len = c.sampleRate * 2, b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.buf = b;
    this.hum = c.createGain(); this.hum.gain.value = .02; this.hum.connect(this.master);
    for (const [f, t, g] of [[48, 'sawtooth', .5], [72.5, 'triangle', .6], [97, 'sine', .4]]) {
      const o = c.createOscillator(), v = c.createGain(); o.type = t; o.frequency.value = f; v.gain.value = g; o.connect(v); v.connect(this.hum); o.start();
    }
  },
  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.on ? .7 : 0; },
  humTo(v) { if (this.hum) this.hum.gain.setTargetAtTime(v, this.ctx.currentTime, .3); },
  tone(f, dur, type = 'square', vol = .1, to = f, delay = 0) {
    if (this.ctx?.state !== 'running') return; const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur);
  },
  noise(dur, freq, vol = .2, type = 'lowpass', delay = 0) {
    if (this.ctx?.state !== 'running') return; const c = this.ctx, t = c.currentTime + delay, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.buf; s.loop = true; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, rnd(1)); s.stop(t + dur);
  },
  saw(v) { // мотор бензопилы, v — громкость 0..1
    if (!this.ctx || (!v && !this.sawG)) return; const c = this.ctx;
    if (!this.sawG) {
      this.sawG = c.createGain(); this.sawG.gain.value = 0; this.sawG.connect(this.master);
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 2200; f.connect(this.sawG);
      this.sawO = [1, 1.51, 2.02].map(k => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sawtooth'; g.gain.value = .3; o.connect(g); g.connect(f); o.start(); return [o, k]; });
      const n = c.createBufferSource(), g = c.createGain(); n.buffer = this.buf; n.loop = true; g.gain.value = .25; n.connect(g); g.connect(f); n.start();
    }
    this.sawG.gain.setTargetAtTime(v * .32, c.currentTime, .05);
    for (const [o, k] of this.sawO) o.frequency.setTargetAtTime((70 + v * 60 + Math.sin(c.currentTime * 13) * 9) * k, c.currentTime, .04);
  },
  ding() { this.tone(988, .5, 'triangle', .22); this.tone(784, .9, 'triangle', .22, 784, .22); },
  door() { this.noise(.9, 500, .25); this.tone(70, .9, 'sawtooth', .05, 95); },
  step() { this.noise(.07, 300, .16); },
  bang() { this.noise(.4, 180, 1); this.tone(70, .4, 'sine', .7, 30); },
  good() { [523, 659, 784].forEach((f, i) => this.tone(f, .16, 'square', .05, f, i * .09)); },
  heart() { this.tone(58, .16, 'sine', .55, 35); this.tone(52, .18, 'sine', .4, 32, .2); },
  scream() { this.noise(1.3, 1500, .5, 'bandpass'); for (const f of [310, 437, 620]) this.tone(f, 1.3, 'sawtooth', .13, f * .35); this.bang(); },
};

/* ---------- сцена ---------- */
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x030504);
scene.fog = new THREE.Fog(0x030504, 6, 15);
const camera = new THREE.PerspectiveCamera(62, 1, .05, 40);
const CAM = new THREE.Vector3(0, 1.6, 2.95);
let baseFov = 62;
function resize() {
  const w = innerWidth, h = innerHeight, s = Math.min(1, 400 / h);
  renderer.setPixelRatio(1); renderer.setSize(Math.round(w * s), Math.round(h * s), false);
  camera.aspect = w / h; baseFov = 2 * Math.atan(Math.max(.58, .4 / camera.aspect)) * 180 / Math.PI;
}
addEventListener('resize', resize);

function tex(w, h, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  draw(g, (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); });
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t;
}
const speckle = (g, w, h, n, a = .1) => { for (let i = 0; i < n; i++) { g.fillStyle = Math.random() < .6 ? `rgba(0,0,0,${rnd(a)})` : `rgba(255,255,255,${rnd(a * .6)})`; g.fillRect(rnd(w) | 0, rnd(h) | 0, 1, 1); } };
const mat = o => new THREE.MeshPhongMaterial(Object.assign({ shininess: 0, specular: 0 }, o));
const flat = {}; const col = c => flat[c] || (flat[c] = mat({ color: c }));
const unit = new THREE.BoxGeometry(1, 1, 1);
function box(parent, w, h, d, x, y, z, m, cast = false) {
  const b = new THREE.Mesh(unit, typeof m === 'object' ? m : col(m)); b.scale.set(w, h, d); b.position.set(x, y, z);
  b.castShadow = cast; b.receiveShadow = true; parent.add(b); return b;
}

/* кабина */
const cabin = new THREE.Group(); scene.add(cabin);
const wood = mat({ map: tex(64, 64, (g, p) => { p(0, 0, 64, 64, '#7d5836'); for (let i = 0; i < 90; i++) p(rnd(64) | 0, rnd(64) | 0, 1, 6 + rnd(18) | 0, pick(['#6d4a2c', '#8b6540', '#74502f'])); p(0, 0, 1, 64, '#3b2716'); p(63, 0, 1, 64, '#a57b4f'); p(0, 40, 64, 2, '#3b2716'); speckle(g, 64, 64, 200); }, 3, 1) });
const steel = mat({ map: tex(32, 64, (g, p) => { p(0, 0, 32, 64, '#8d938b'); for (let y = 0; y < 64; y++) if (Math.random() < .5) p(0, y, 32, 1, pick(['#868c84', '#959b92'])); p(0, 0, 1, 64, '#4c524c'); p(31, 0, 1, 64, '#b4bab1'); for (let i = 0; i < 7; i++) p(rnd(28) | 0, rnd(60) | 0, 1, 2 + rnd(6) | 0, '#626860'); }) });
const lino = mat({ map: tex(32, 32, (g, p) => { for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) p(x * 16, y * 16, 16, 16, (x + y) % 2 ? '#4d3c34' : '#2e2723'); speckle(g, 32, 32, 160, .25); }, 3, 3) });
box(cabin, 3.2, .1, 3.3, 0, -.05, 1.6, lino);
box(cabin, 3.2, .1, 3.3, 0, 2.75, 1.6, 0x9c9a86);
box(cabin, .1, 2.8, 3.3, -1.65, 1.35, 1.6, wood); box(cabin, .1, 2.8, 3.3, 1.65, 1.35, 1.6, wood);
box(cabin, .7, 2.8, .12, -1.25, 1.35, 0, steel); box(cabin, .7, 2.8, .12, 1.25, 1.35, 0, steel);
box(cabin, 1.8, .5, .12, 0, 2.5, 0, steel);
box(cabin, .05, .06, 2.6, -1.56, 1, 1.7, 0xb9b7a6); box(cabin, .05, .06, 2.6, 1.56, 1, 1.7, 0xb9b7a6);
const lampMat = new THREE.MeshBasicMaterial({ color: 0xffeebb }); box(cabin, 1.1, .05, .7, 0, 2.69, 1.4, lampMat);
/* кнопки у двери */
box(cabin, .3, .95, .04, 1.22, 1.35, .08, 0x5d635c);
const liftButtons = []; for (let i = 0; i < 20; i++) liftButtons.push(box(cabin, .07, .055, .03, 1.16 + (i % 2) * .12, 1.76 - Math.floor(i / 2) * .085, .11, mat({ color: 0xd8d0b4 })));
/* табло */
const signCanvas = document.createElement('canvas'); signCanvas.width = 64; signCanvas.height = 24;
const signTex = new THREE.CanvasTexture(signCanvas); signTex.magFilter = signTex.minFilter = THREE.NearestFilter; signTex.generateMipmaps = false;
box(cabin, .86, .36, .06, 0, 2.48, .07, 0x1a1512);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(.78, .29), new THREE.MeshBasicMaterial({ map: signTex })); sign.position.set(0, 2.48, .105); cabin.add(sign);
const DIG = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
function setSign(n, arrow = false) {
  const g = signCanvas.getContext('2d'); g.fillStyle = '#170504'; g.fillRect(0, 0, 64, 24); g.fillStyle = '#ff4a30';
  const s = String(n); let x = arrow ? 28 : 32 - s.length * 7 + 1;
  for (const ch of s) { [...DIG[+ch]].forEach((b, i) => +b && g.fillRect(x + (i % 3) * 4, 2 + Math.floor(i / 3) * 4, 4, 4)); x += 15; }
  if (arrow) for (let i = 0; i < 5; i++) g.fillRect(8 + i, 8 + i * 2, 10 - i * 2, 2);
  signTex.needsUpdate = true;
  liftButtons.forEach((b, i) => b.material.emissive.setHex(i === 20 - n ? 0xc03010 : 0));
}
/* двери */
const doorL = box(cabin, .91, 2.26, .06, -.455, 1.13, -.1, steel, true), doorR = box(cabin, .91, 2.26, .06, .455, 1.13, -.1, steel, true);
let doorOpen = 0;
function setDoor(v) { doorOpen = v; doorL.position.x = -.455 - v * .9; doorR.position.x = .455 + v * .9; }

/* свет */
scene.add(new THREE.AmbientLight(0x9fb3a6, .22));
const cabLight = new THREE.PointLight(0xffdf9f, .85, 6, 1.5); cabLight.position.set(0, 2.45, 1.4); scene.add(cabLight);
const hallA = new THREE.PointLight(0xffe2b0, 0, 8, 1.3), hallB = hallA.clone(); hallA.position.set(0, 2.4, -2.6); hallB.position.set(0, 2.4, -7.6); scene.add(hallA, hallB);
const torch = new THREE.SpotLight(0xfff4d8, 1.05, 16, .3, .45, .8); torch.position.set(.25, 1.35, 2.8); torch.castShadow = true;
torch.shadow.mapSize.set(512, 512); torch.shadow.camera.near = .5; torch.shadow.camera.far = 16; torch.shadow.bias = -.004; scene.add(torch, torch.target);
let power = 1, danger = 0;

/* ---------- коридоры ---------- */
const THEMES = [
  { name: 'Жилые этажи', top: '#c9c6ac', low: '#2f6a58', line: '#1c3f35', a: '#8f8a78', b: '#6f6a5c', door: 0x6a3d24, light: 0xffe0a8, k: .75 },
  { name: 'Гостиница', top: '#a88a5c', low: '#6d2622', line: '#d0a95a', a: '#7b211f', b: '#5d1718', door: 0x47291a, light: 0xffc988, k: .75 },
  { name: 'Больница', top: '#c6d3cc', low: '#7fa8a0', line: '#4c746d', a: '#b9c0b6', b: '#99a39a', door: 0xb8bfae, light: 0xd8fff0, k: .6 },
  { name: 'Конторы', top: '#8f9691', low: '#565f61', line: '#363c3e', a: '#3c444a', b: '#343b41', door: 0x9a7b4a, light: 0xe4efff, k: .5 },
  { name: 'Подвал', top: '#6f6a60', low: '#4c473f', line: '#8a2c20', a: '#4d4942', b: '#443f39', door: 0x5b3a2c, light: 0xffa860, k: .45 },
];
const hall = new THREE.Group(); scene.add(hall);
let theme = THEMES[0], hallLamps = [], flicker = 1, badLamp = false;
function themeMats(t) {
  if (t.m) return t.m;
  const wall = tex(64, 64, (g, p) => {
    p(0, 0, 64, 64, t.top); p(0, 34, 64, 30, t.low); p(0, 33, 64, 2, t.line); p(0, 60, 64, 4, t.line); speckle(g, 64, 64, 700, .16);
    for (let i = 0; i < 5; i++) { const x = rnd(56) | 0, y = rnd(54) | 0; p(x, y, 2 + rnd(6) | 0, 1 + rnd(3) | 0, 'rgba(20,14,8,.28)'); p(x + 1, y + 2, 1, 3 + rnd(8) | 0, 'rgba(20,14,8,.22)'); }
  }, 5, 1);
  const end = wall.clone(); end.repeat.set(1.3, 1); end.needsUpdate = true;
  const floor = tex(32, 32, (g, p) => { for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++) p(x * 16, y * 16, 16, 16, (x + y) % 2 ? t.a : t.b); speckle(g, 32, 32, 300, .25); }, 3, 12);
  return t.m = { wall: mat({ map: wall }), end: mat({ map: end }), floor: mat({ map: floor }) };
}
function buildHall(t) {
  theme = t; hall.clear(); hallLamps = []; const m = themeMats(t);
  box(hall, 3.6, .1, 14, 0, -.05, -7.1, m.floor); box(hall, 3.6, .1, 14, 0, 2.8, -7.1, 0x77776a);
  box(hall, .1, 2.8, 14, -1.8, 1.4, -7.1, m.wall); box(hall, .1, 2.8, 14, 1.8, 1.4, -7.1, m.wall); box(hall, 3.6, 2.8, .1, 0, 1.4, -14, m.end);
  for (const s of [-1, 1]) for (let z = -2.6; z > -13; z -= 2.9) {
    const zz = z - (s > 0 ? 1.2 : 0);
    box(hall, .06, 2.14, 1.08, s * 1.74, 1.07, zz, 0x2a221b); box(hall, .08, 2.02, .92, s * 1.72, 1.01, zz, t.door);
    box(hall, .06, .06, .1, s * 1.66, 1, zz + .34, 0xc9b06a); box(hall, .03, .12, .2, s * 1.68, 1.62, zz, 0xd8d0b4);
  }
  for (const z of [-2.6, -7.6, -12]) { const l = new THREE.MeshBasicMaterial({ color: t.light }); box(hall, .9, .05, .25, 0, 2.72, z, l); hallLamps.push(l); }
  // вещи в коридоре
  const things = shuffle([
    (x, z) => { box(hall, .34, .36, .34, x, .18, z, 0x8a4b2c, true); box(hall, .08, .4, .08, x, .55, z, 0x4b3520, true); for (let i = 0; i < 6; i++) box(hall, .24, .1, .24, x + rnd(-.16, .16), .75 + i * .1, z + rnd(-.16, .16), 0x3c6b35, true); },
    (x, z) => { box(hall, .5, .42, .5, x, .21, z, 0x9b7648, true); box(hall, .4, .34, .4, x + .03, .6, z, 0xaa8453, true); box(hall, .08, .345, .41, x + .03, .6, z, 0xd2bd8a); },
    (x, z) => { box(hall, .42, .4, .4, x, .2, z, 0x1d1f22, true); box(hall, .18, .12, .16, x, .45, z, 0x1d1f22, true); },
    (x, z) => { box(hall, .42, .06, .42, x, .46, z, 0x7c5632, true); box(hall, .42, .5, .05, x, .75, z - .2, 0x7c5632, true); for (const a of [-.17, .17]) for (const b of [-.17, .17]) box(hall, .05, .45, .05, x + a, .22, z + b, 0x5d3f24, true); },
    (x, z) => { box(hall, .3, .55, .3, x, .27, z, 0xb12e22, true); box(hall, .12, .12, .12, x, .6, z, 0x222222, true); },
  ]);
  [[-1.35, -3.9], [1.35, -5.6], [-1.35, -8.6]].forEach(([x, z], i) => things[i](x, z));
  hallA.color.setHex(t.light); hallB.color.setHex(t.light); badLamp = Math.random() < .5;
}

/* ---------- персонажи ---------- */
const SKIN = ['#f0c8a0', '#e2b184', '#c98f62', '#a06a43', '#6f452c', '#f3d5b8'], HAIR = ['#2a1c14', '#5a351d', '#a8743a', '#d9b45c', '#8e2f1a', '#b9b5ac', '#15151a'];
const TOPS = ['#a33b32', '#2f5f8a', '#c79a3a', '#3f7a4c', '#6a4a7a', '#d9d3c0', '#3a3f48', '#c9703a', '#4f8f92'], PANTS = ['#2b3444', '#4a3b2c', '#33363a', '#5d6470', '#22242a'];
const CUTS = ['short', 'long', 'bald', 'bun', 'cap', 'beanie', 'hood', 'bob'], WEAR = ['plain', 'suit', 'jacket', 'stripes', 'overall', 'robe'], EXTRA = ['none', 'none', 'glasses', 'beard', 'mask', 'scarf', 'bag'];
let used = new Set();
function makeSpec() {
  let s, k, n = 0;
  do { s = { skin: pick(SKIN), hair: pick(HAIR), top: pick(TOPS), pants: pick(PANTS), cut: pick(CUTS), wear: pick(WEAR), extra: pick(EXTRA), hat: pick(TOPS), h: rnd(.92, 1.05) }; k = s.top + s.cut; } while (used.has(k) && ++n < 200);
  used.add(k); if (s.extra === 'beard' && ['long', 'bun', 'bob'].includes(s.cut)) s.extra = 'none'; return s;
}
const dim = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
function faceTex(s, tell, mode) {
  return tex(16, 16, (g, p) => {
    const dk = dim(s.skin, .72); p(0, 0, 16, 16, s.skin); p(0, 0, 1, 16, dim(s.skin, .88)); p(15, 0, 1, 16, dim(s.skin, .88));
    if (mode === 'rage') {
      p(0, 0, 16, 16, dim(s.skin, .6)); p(2, 3, 4, 4, '#100'); p(10, 3, 4, 4, '#100'); p(3, 4, 2, 2, '#ff2a10'); p(11, 4, 2, 2, '#ff2a10');
      p(2, 8, 12, 8, '#1a0303'); for (let x = 2; x < 14; x += 2) { p(x, 8, 1, 3, '#efe6c8'); p(x + 1, 13, 1, 3, '#efe6c8'); } return;
    }
    if (tell === 'saw') { // мешок с прорезями
      p(0, 0, 16, 16, '#b09a6c'); for (let i = 0; i < 16; i += 2) p(0, i, 16, 1, '#a48e61');
      p(2, 5, 4, 4, '#0c0705'); p(10, 5, 4, 4, '#0c0705'); p(4, 7, 1, 1, '#fff2c0'); p(11, 7, 1, 1, '#fff2c0');
      p(2, 12, 12, 1, '#2a1a10'); for (let x = 3; x < 14; x += 2) p(x, 11, 1, 3, '#2a1a10'); p(12, 0, 2, 5, '#7d1a12'); p(13, 5, 1, 5, '#7d1a12'); return;
    }
    if (tell !== 'faceless') {
      g.save(); if (tell === 'flipped') { g.translate(0, 16); g.scale(1, -1); }
      const brow = s.cut === 'bald' ? dk : dim(s.hair, .8);
      p(3, 5, 3, 1, brow); p(10, 5, 3, 1, brow);
      for (const x of [3, 10]) {
        if (mode === 'blink') { p(x, 7, 3, 2, s.skin); p(x, 8, 3, 1, dk); }
        else if (tell === 'blackEyes') p(x, 7, 3, 2, '#050505');
        else if (tell === 'redEyes') { p(x, 7, 3, 2, '#3a0500'); p(x + 1, 7, 1, 2, '#ff2a10'); }
        else { p(x, 7, 3, 2, '#fbf8ee'); p(x + 1, 7, 1, 2, '#2a2018'); }
      }
      p(7, 9, 2, 2, dk);
      if (s.extra === 'beard') { p(1, 10, 14, 6, s.hair); p(7, 10, 2, 1, dk); }
      if (tell === 'grin') { p(1, 11, 14, 4, '#1a0505'); for (let x = 2; x < 14; x += 2) { p(x, 11, 1, 2, '#f4ecd0'); p(x, 13, 1, 1, '#f4ecd0'); } p(1, 10, 1, 2, '#1a0505'); p(14, 10, 1, 2, '#1a0505'); }
      else p(6, 13, 4, 1, '#8a3b32');
      if (s.extra === 'glasses') for (const x of [2, 9]) { p(x, 6, 5, 1, '#1b1b1f'); p(x, 9, 5, 1, '#1b1b1f'); p(x, 6, 1, 4, '#1b1b1f'); p(x + 4, 6, 1, 4, '#1b1b1f'); p(7, 7, 2, 1, '#1b1b1f'); }
      if (s.extra === 'mask') { p(1, 10, 14, 6, '#9cc6cf'); p(1, 12, 14, 1, '#83adb7'); p(0, 10, 1, 1, '#dfeff2'); p(15, 10, 1, 1, '#dfeff2'); }
      g.restore();
      if (tell === 'thirdEye') { p(6, 2, 4, 3, '#fbf8ee'); p(7, 2, 2, 3, '#2a2018'); }
    }
    if (s.cut !== 'bald') { const n = tell === 'thirdEye' ? 1 : 3; p(0, 0, 16, n, s.hair); if (n > 1) { p(0, 3, 2, 3, s.hair); p(14, 3, 2, 3, s.hair); p(5, 3, 3, 1, s.hair); } }
  });
}
function torsoTex(s) {
  return tex(16, 16, (g, p) => {
    p(0, 0, 16, 16, s.top); const d = dim(s.top, .7);
    if (s.wear === 'stripes') for (let y = 2; y < 16; y += 4) p(0, y, 16, 2, '#e8e2cf');
    if (s.wear === 'suit') { p(5, 0, 6, 9, '#ece7d8'); p(7, 0, 2, 9, '#7d1f1c'); p(4, 0, 1, 10, d); p(11, 0, 1, 10, d); p(8, 10, 1, 6, d); p(9, 12, 1, 1, '#d9c27a'); }
    if (s.wear === 'jacket') { p(7, 0, 2, 16, '#c9c6b8'); p(2, 9, 4, 1, d); p(10, 9, 4, 1, d); }
    if (s.wear === 'overall') { p(3, 5, 10, 11, '#3d5577'); p(3, 0, 2, 5, '#3d5577'); p(11, 0, 2, 5, '#3d5577'); p(6, 8, 4, 3, '#2f4460'); }
    if (s.wear === 'robe') { for (let i = 0; i < 8; i++) p(4 + i, i, 2, 1, '#e8e2cf'); p(0, 11, 16, 2, d); }
    if (s.wear === 'plain') { p(6, 0, 4, 1, s.skin); p(0, 15, 16, 1, d); }
    speckle(g, 16, 16, 40, .15);
  });
}
const blobMat = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .45, depthWrite: false });
class Person {
  constructor(spec, tell = null) {
    if (tell && tell !== 'clone') { // признак всегда должно быть видно
      spec.extra = 'none'; if (['thirdEye', 'faceless'].includes(tell) && spec.cut !== 'bald') spec.cut = 'short'; if (tell === 'flipped') spec.cut = 'bald';
      if (tell === 'arms' || tell === 'claws') spec.wear = 'plain';
    }
    this.spec = spec; this.tell = this.why = tell; this.t = rnd(9); this.x = this.z = 0; this.speed = 1; this.face = 0; this.walk = 0; this.nextBlink = rnd(1, 3); this.nextTwitch = 1; this.twitch = 0;
    const s = spec, g = this.g = new THREE.Group(), b = this.body = new THREE.Group(); g.add(b); b.scale.setScalar(s.h);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(.7, .5), blobMat); blob.rotation.x = -Math.PI / 2; blob.position.y = .012; g.add(blob);
    const limb = (x, y) => { const j = new THREE.Group(); j.position.set(x, y, 0); b.add(j); return j; };
    this.legs = [-.13, .13].map(x => { const j = limb(x, .76); box(j, .21, .66, .23, 0, -.33, 0, s.pants, true); box(j, .22, .11, .32, 0, -.7, .04, '#1d1916', true); return j; });
    const tm = mat({ map: torsoTex(s) }), side = col(s.top);
    box(b, .54, .62, .29, 0, 1.06, 0, [side, side, side, side, tm, side], true);
    if (s.wear === 'robe' || s.wear === 'suit') box(b, .55, .18, .3, 0, .7, 0, side, true);
    const long = tell === 'arms' ? 1.72 : 1;
    this.arms = [-.355, .355].map(x => {
      const j = limb(x, 1.34); const L = .58 * long; box(j, .17, L, .2, 0, -L / 2 + .04, 0, s.wear === 'plain' ? s.skin : side, true); if (s.wear === 'plain') box(j, .18, .22, .21, 0, -.06, 0, side, true);
      box(j, .15, .13, .17, 0, -L - .02, 0, s.skin, true);
      if (tell === 'claws') for (const a of [-.055, 0, .055]) { box(j, .035, .3, .045, a, -L - .2, .05, '#0c0a0a', true); }
      return j;
    });
    const nk = tell === 'neck' ? .42 : .05; box(b, .17, nk + .06, .17, 0, 1.37 + nk / 2, 0, s.skin, true);
    const hd = this.head = new THREE.Group(); hd.position.set(0, 1.37 + nk, 0); b.add(hd);
    this.fm = mat({ map: faceTex(s, tell) }); this.open = this.fm.map; this.shut = ['faceless', 'blackEyes', 'saw'].includes(tell) ? this.open : faceTex(s, tell, 'blink');
    const sk = col(s.skin), hr = s.cut === 'bald' ? sk : col(s.hair);
    box(hd, .43, .43, .4, 0, .215, 0, [sk, sk, hr, sk, this.fm, hr], true);
    box(hd, .04, .1, .08, -.235, .2, 0, sk); box(hd, .04, .1, .08, .235, .2, 0, sk);
    const hat = col(s.hat);
    if (!['bald', 'cap', 'beanie', 'hood'].includes(s.cut)) { box(hd, .47, .1, .44, 0, .44, -.01, hr, true); box(hd, .47, .3, .13, 0, .3, -.17, hr, true); }
    if (s.cut === 'long') { box(hd, .5, .62, .12, 0, .1, -.2, hr, true); box(hd, .06, .5, .2, -.24, .15, -.07, hr, true); box(hd, .06, .5, .2, .24, .15, -.07, hr, true); }
    if (s.cut === 'bob') { box(hd, .07, .34, .32, -.24, .25, -.04, hr, true); box(hd, .07, .34, .32, .24, .25, -.04, hr, true); }
    if (s.cut === 'bun') box(hd, .2, .18, .2, 0, .55, -.1, hr, true);
    if (s.cut === 'cap') { box(hd, .47, .13, .45, 0, .43, 0, hat, true); box(hd, .4, .04, .18, 0, .385, .28, hat, true); }
    if (s.cut === 'beanie') { box(hd, .48, .17, .46, 0, .42, 0, hat, true); box(hd, .13, .1, .13, 0, .55, 0, '#e8e2cf', true); }
    if (s.cut === 'hood') { box(hd, .52, .08, .48, 0, .46, -.02, side, true); box(hd, .52, .5, .08, 0, .22, -.24, side, true); box(hd, .05, .46, .42, -.255, .22, -.05, side, true); box(hd, .05, .46, .42, .255, .22, -.05, side, true); }
    if (s.extra === 'scarf') { box(b, .4, .12, .36, 0, 1.4, 0, hat, true); box(b, .12, .34, .05, .12, 1.22, .17, hat, true); }
    if (s.extra === 'bag') { box(b, .3, .28, .14, .42, .72, .1, '#6b4526', true); box(b, .05, .75, .32, .2, 1.08, 0, '#4b2f19').rotation.z = .55; }
    if (tell === 'redEyes') this.glow(.028, .09);
    if (tell === 'saw') {
      b.scale.setScalar(1.14); box(b, .4, .7, .02, 0, .92, .16, 0x8c7a5a, true); box(b, .16, .2, .02, -.08, .95, .172, 0x7d1a12); box(b, .08, .3, .02, .11, .8, .172, 0x7d1a12);
      const w = this.saw = new THREE.Group(); w.position.set(0, 1.06, .52); b.add(w);
      box(w, .26, .24, .36, 0, 0, 0, 0xd8581c, true); box(w, .3, .06, .06, 0, .17, .08, 0x1c1c1c, true); box(w, .1, .1, .37, .09, -.06, 0, 0x2a2a2a);
      box(w, .05, .13, .8, 0, 0, .56, 0xb9bdb8, true); for (let i = 0; i < 8; i++) for (const y of [-.08, .08]) box(w, .04, .04, .05, 0, y, .22 + i * .1, 0x2a2a2a);
    }
    scene.add(g);
  }
  glow(s, x, y = .215) { const m = new THREE.MeshBasicMaterial({ color: 0xff2a10 }); for (const k of [-1, 1]) box(this.head, s, s * 1.8, .01, k * x, y, .206, m); }
  put(x, z, face = 0) { this.x = x; this.z = z; this.g.position.set(x, 0, z); this.g.rotation.y = this.face = face; return this; }
  go(x, z, speed, face) { this.x = x; this.z = z; this.speed = speed; if (face !== undefined) this.face = face; }
  get there() { return Math.hypot(this.x - this.g.position.x, this.z - this.g.position.z) < .02; }
  rage() { this.raging = true; this.fm.map = this.open = this.shut = faceTex(this.spec, null, 'rage'); }
  update(dt) {
    this.t += dt; const p = this.g.position, dx = this.x - p.x, dz = this.z - p.z, d = Math.hypot(dx, dz); let want = this.face, sw = 0;
    if (d > .015) {
      const m = Math.min(d, this.speed * dt); p.x += dx / d * m; p.z += dz / d * m; if (d > .15 && !this.saw) want = Math.atan2(dx, dz);
      const was = Math.sin(this.walk); this.walk += dt * (3 + Math.min(this.speed, 3) * 4); sw = Math.sin(this.walk) * .55; if (was * sw < 0 && this.tell !== 'floating') Sound.step();
    }
    let da = want - this.g.rotation.y; da = Math.atan2(Math.sin(da), Math.cos(da)); this.g.rotation.y += da * Math.min(1, dt * 8);
    if (this.tell === 'floating') { this.body.position.y = .3 + Math.sin(this.t * 1.6) * .03; sw = 0; }
    const k = Math.min(1, dt * 12), j = (o, v) => o.rotation.x += (v - o.rotation.x) * k;
    j(this.legs[0], sw); j(this.legs[1], -sw);
    if (this.saw) { j(this.arms[0], -1.05); j(this.arms[1], -1.05); this.saw.position.y = 1.06 + rnd(-.012, .012); this.saw.rotation.x = Math.sin(this.t * 9) * .07 - .06; this.head.rotation.z = Math.sin(this.t * 7) * .1; }
    else if (this.raging) { j(this.arms[0], -1.7); j(this.arms[1], -1.7); this.head.rotation.z = Math.sin(this.t * 31) * .08; }
    else { j(this.arms[0], -sw * .8); j(this.arms[1], sw * .8); this.head.rotation.y = Math.sin(this.t * .7) * .12; this.head.rotation.x = Math.sin(this.t * 1.1) * .03; }
    if (this.tell === 'twitch' && !this.raging) {
      if ((this.nextTwitch -= dt) < 0) { this.twitch = .22; this.dir = pick([-1, 1]); this.nextTwitch = rnd(.7, 1.6); }
      this.twitch -= dt; this.head.rotation.z = this.twitch > 0 ? this.dir * .75 : 0;
    }
    if ((this.nextBlink -= dt) < 0) { this.fm.map = this.shut; if (this.nextBlink < -.13) { this.fm.map = this.open; this.nextBlink = rnd(1.5, 4.5); } }
  }
  remove() { scene.remove(this.g); this.g.traverse(o => { for (const m of [].concat(o.material || [])) if (m.map && m !== steel) { m.map.dispose(); } }); this.open.dispose(); this.shut.dispose(); }
}

/* ---------- игровое время: ожидания живут в общем цикле ---------- */
let jobs = [];
const job = fn => new Promise(res => jobs.push({ fn, res }));
const tween = (d, f) => { let t = 0; return job(dt => { t += dt; f(clamp(t / d, 0, 1)); return t >= d; }); };
const wait = d => tween(d, () => {});
const until = c => job(c);
const ease = t => t * t * (3 - 2 * t);

/* ---------- состояние ---------- */
const G = { phase: 'menu', floor: FLOORS, saved: 0, inside: [], group: [], time: 0, max: 1, paused: false, shake: 0, stats: {} };
const SEATS = [[-1.2, .62], [1.2, .62], [-1.24, 1.2], [1.24, 1.2], [-1.26, 1.75], [1.26, 1.75], [-1.26, 2.3], [1.26, 2.3], [-1.26, 2.8], [1.26, 2.8], [-.5, 3.1]];
$('slots').innerHTML = '<i></i>'.repeat(NEED);

function makePlan() {
  const H = n => ({ kind: 'human', n }), M = n => ({ kind: 'monster', n }), E = () => ({ kind: 'empty', n: 0 }),
    D = () => ({ kind: 'duel', n: 2 }), S = () => ({ kind: 'saw', n: 0 }); // выбор одного из двух; маньяк с бензопилой
  let rest, ok, sum, full; // восьмой человек встречается не раньше 15-й остановки
  do {
    rest = shuffle([1, 1, 1, 1, 2, 2].map(H).concat([1, 1, 1, 2, 3].map(M), [D(), D(), D(), S(), S(), E(), E()]));
    sum = 1; full = rest.findIndex(r => (sum += r.kind === 'human' ? r.n : r.kind === 'duel' ? 1 : 0) >= NEED);
    ok = full >= 12 && !['monster', 'saw'].includes(rest[0].kind) && rest[1].kind !== 'saw' && rest.every((r, i) => !(i && ['empty', 'saw', 'duel'].includes(r.kind) && rest[i - 1].kind === r.kind) && !(i > 2 && [0, 1, 2, 3].every(k => rest[i - k].kind === r.kind)));
  } while (!ok);
  const plan = [H(1), M(1), ...rest], bag = {}; let saws = 0;
  plan.forEach((p, i) => { // чем ниже, тем незаметнее монстры
    if (p.kind === 'saw') p.run = saws++ ? 2.3 : 2.9; // секунд до двери
    if (p.kind !== 'monster' && p.kind !== 'duel') return; const lvl = i < 5 ? 1 : i < 10 ? 2 : Math.random() < .75 ? 3 : 2;
    if (!bag[lvl] || !bag[lvl].length) bag[lvl] = shuffle(Object.keys(TELLS).filter(k => TELLS[k][0] === lvl)); p.tell = bag[lvl].pop();
  });
  return plan;
}
function makeGroup(p) {
  const who = Array(p.n).fill(null); let tell = p.tell;
  if (tell === 'clone' && (!G.inside.length || camera.aspect < 1.2)) tell = 'blackEyes';
  if (tell) who[Math.floor(rnd(p.n))] = tell;
  const xs = [[], [0], p.kind === 'duel' ? [-.55, .55] : [-.42, .42], [-.8, 0, .8]][p.n], lines = shuffle(HUMAN_LINES.slice());
  return who.map((t, i) => {
    // двойник копирует того, кого хорошо видно
    const spec = t === 'clone' ? Object.assign({}, pick(G.inside.slice(0, 4)).spec) : makeSpec();
    const m = new Person(spec, t).put(xs[i], -9.5 - rnd(.8)); m.homeX = xs[i];
    let w; do w = Math.floor(rnd(2, FLOORS + 1)); while (Math.abs(w - G.floor) < 2);
    m.line = (t === 'speech' ? pick(MONSTER_LINES) : lines.pop()).replace('{f}', G.floor).replace('{w}', w); return m;
  });
}

/* ---------- интерфейс ---------- */
let msgTimer;
function say(t, sec = 3) { clearTimeout(msgTimer); $('msg').textContent = t; $('msg').classList.add('on'); msgTimer = setTimeout(() => $('msg').classList.remove('on'), sec * 1000); }
function hud() {
  $('floor').textContent = G.floor; [...$('slots').children].forEach((e, i) => e.classList.toggle('on', i < G.saved)); $('slots').setAttribute('aria-label', `Спасено ${G.saved} из ${NEED}`);
  const d = G.phase === 'decide' && !G.paused; const duel = G.kind === 'duel';
  $('close').disabled = !d; for (const b of ['ask', 'enter', 'left', 'right']) $(b).disabled = !d || !G.group.length || G.kind === 'saw';
  $('enter').hidden = duel; $('left').hidden = $('right').hidden = !duel; $('hud').classList.toggle('duel', duel); $('timer').classList.toggle('on', G.phase === 'decide');
}
let talk = null;
function ask(p) {
  if (G.phase !== 'decide' || G.paused || !G.group.length || G.kind === 'saw') return;
  p = p || G.group[G.asked++ % G.group.length]; talk = { p, n: 0, t: 0, hold: 3.2 }; $('bubble').textContent = ''; $('bubble').hidden = false;
}
const v3 = new THREE.Vector3();
function updateTalk(dt) {
  if (!talk) return; const b = $('bubble'), s = talk.p.line; talk.t += dt;
  const n = Math.min(s.length, Math.floor(talk.t * 34));
  if (n > talk.n) { talk.n = n; b.textContent = s.slice(0, n); if (n % 2) Sound.tone((talk.p.tell === 'speech' ? 95 : 190 + talk.p.spec.h * 60) + rnd(30), .05, 'square', .04); }
  if (n === s.length && (talk.hold -= dt) < 0) return hush();
  talk.p.head.getWorldPosition(v3); v3.y += .75; v3.project(camera);
  const w = b.offsetWidth, h = b.offsetHeight;
  b.style.transform = `translate(${clamp((v3.x + 1) / 2 * innerWidth - w / 2, 10, innerWidth - w - 10)}px,${clamp((1 - v3.y) / 2 * innerHeight - h, 74, innerHeight - h - 160)}px)`;
}
function hush() { talk = null; $('bubble').hidden = true; }

function decide(v) { if (G.phase === 'decide' && !G.paused && (v !== 'enter' || G.group.length) && G.answer) { const a = G.answer; G.answer = null; a(v); } }
const press = id => { if (!$(id).disabled && !$(id).hidden) decide(id); };

/* ---------- ход игры ---------- */
async function doors(open) { Sound.door(); const a = doorOpen; await tween(open ? 1.1 : .75, t => setDoor(a + (open - a) * ease(t))); if (!open) Sound.noise(.12, 200, .5); }
function clearGroup() { G.group.forEach(p => p.remove()); G.group = []; }

async function ride(to, sec) {
  G.phase = 'ride'; hud(); Sound.humTo(.09); G.moving = true; const from = G.floor;
  await tween(sec, t => { const f = Math.round(from + (to - from) * t); if (f !== G.floor || !t) { G.floor = f; hud(); } setSign(G.floor, true); });
  G.floor = to; setSign(to); hud(); G.moving = false; G.shake = .25; Sound.humTo(.02); Sound.ding(); await wait(.35);
}
async function stop(p, i) {
  buildHall(THEMES[Math.min(4, Math.floor(i / 4))]); G.kind = p.kind; G.asked = 0; flicker = 1;
  if (p.kind === 'saw') return sawStop(p);
  G.group = makeGroup(p);
  await doors(1);
  G.max = G.time = p.n ? 15 - i * .2 + (p.n - 1) * 1.5 : 5; G.phase = 'decide'; hud();
  G.group.forEach(m => m.go(m.homeX, -2.5 + Math.abs(m.homeX) * .3, 1.75, 0)); G.near = false;
  if (!p.n) say('Никого…', 2.5);
  if (p.kind === 'duel') say('Войти может только один. Кто из них человек?', 5);
  else if (p.n > 1) say('Они зайдут только вместе.', 3);
  const a = await new Promise(r => G.answer = r); hush(); G.phase = 'act'; hud();
  const bad = G.group.find(m => m.tell);
  if (a === 'close' || !p.n) {
    if (bad) { bad.rage(); bad.glow(.04, .108, .296); bad.go(0, -.55, 7); Sound.noise(.7, 900, .3, 'bandpass'); }
    await doors(0);
    if (bad) {
      await wait(.15); for (let k = 0; k < 3; k++) { Sound.bang(); G.shake = .8; await wait(.33); }
      G.stats.blocked++; G.stats.left += p.n - 1; say(`Это был монстр: ${TELLS[bad.tell][1]}.${p.kind === 'duel' ? ' Но второй был человеком.' : ''}`, 4);
    } else if (p.n) { G.stats.left += p.n; say(p.n === 1 ? 'За дверью остался живой человек.' : `За дверью остались живые люди: ${p.n}.`, 3.5); }
    clearGroup(); return true;
  }
  const chosen = a === 'left' ? [G.group[0]] : a === 'right' ? [G.group[1]] : G.group;
  if (chosen.includes(bad)) { if (p.kind === 'duel' && a === 'enter') say('Время вышло — заходят оба!', 2); await devour(bad); return false; }
  for (const m of chosen) { const [x, z] = SEATS[G.inside.length % SEATS.length]; m.seat = [x, z]; G.inside.push(m); }
  await Promise.all(chosen.map(async (m, k) => { await wait(k * .45); m.go(m.homeX * .5, -.3, 2.4); await until(() => m.there); m.go(m.homeX * .4, m.seat[1], 2.2); await until(() => m.there); m.go(...m.seat, 2, m.seat[0] < 0 ? .75 : -.75); await until(() => m.there); G.saved++; hud(); Sound.good(); }));
  if (bad) { // впустили человека, монстр остался снаружи
    bad.rage(); bad.glow(.04, .108, .296); bad.go(0, -.55, 5); Sound.noise(.7, 900, .3, 'bandpass'); await doors(0);
    for (let k = 0; k < 2; k++) { Sound.bang(); G.shake = .8; await wait(.33); }
    G.stats.blocked++; say(`Верно! Второй был монстром: ${TELLS[bad.tell][1]}.`, 4);
    G.group = G.group.filter(m => m === bad); clearGroup(); return true;
  }
  say(p.n === 1 ? 'Это человек. Он едет с тобой.' : `Это люди. Плюс ${p.n}.`, 2.5); G.group = [];
  await doors(0); return true;
}
async function sawStop(p) {
  await doors(1);
  G.max = G.time = 5; G.near = true; G.phase = 'decide'; hud(); say('Никого…', 2.5);
  const answer = new Promise(r => G.answer = r); let m = null, t = rnd(.9, 2.2);
  const spawn = z => { m = new Person(Object.assign(makeSpec(), { skin: '#b08a64', top: '#33402f', pants: '#23262b', cut: 'bald', wear: 'jacket' }), 'saw').put(0, z); G.group = [m]; };
  job(dt => {
    if (G.phase !== 'decide') return true; if ((t -= dt) > 0) return false;
    spawn(-12.6); m.go(0, -1.3, 11.3 / p.run, 0); G.max = G.time = p.run; say('БЕНЗОПИЛА! Закрывай дверь!', 2); Sound.noise(.5, 1200, .4, 'bandpass'); hud(); return true;
  });
  const a = await answer; G.phase = 'act'; hud();
  if (a === 'close') {
    if (!m) spawn(-7);
    m.go(0, -1, 7, 0); await doors(0); await until(() => m.there);
    for (let k = 0; k < 4; k++) { Sound.bang(); Sound.noise(.3, 3500, .25, 'highpass'); G.shake = .9; m.go(0, k % 2 ? -1 : -1.35, 3, 0); await wait(.36); }
    m.go(0, -4, 4, 0); await wait(.7);
    G.stats.blocked++; say('Успел! Маньяк с бензопилой остался за дверью.', 3.5); clearGroup(); return true;
  }
  m.raging = true; $('hud').hidden = true; m.go(0, 1.25, 6, 0); await until(() => m.there);
  danger = 1; Sound.scream(); G.shake = 2.4; await wait(1.4); await tween(.5, t => $('fade').style.opacity = t); return false;
}
async function devour(m) {
  for (const o of G.group) if (o !== m) o.go(o.homeX, -1.2, 1);
  m.go(0, -.3, 1.6); await until(() => m.there); m.go(0, .9, 1.3, 0); await until(() => m.there);
  await doors(0); await wait(.7); say('', .1);
  Sound.tone(120, .8, 'sawtooth', .1, 30); await tween(.5, t => power = 1 - t); await wait(1);
  $('hud').hidden = true; m.rage(); m.glow(.05, .108, .296); m.put(0, 1.95, 0); m.body.scale.setScalar(1.02); m.tell = null; m.body.position.y = 0; danger = 1; Sound.scream(); G.shake = 2.4;
  await wait(1.5); await tween(.5, t => $('fade').style.opacity = t);
}
async function finale() {
  const win = G.saved >= NEED;
  if (win && G.floor > 1) { say(`${people(G.saved)} в лифте. Едем вниз без остановок!`, 4); await wait(.6); }
  await ride(1, win && G.floor > 1 ? 1.5 + G.floor * .22 : 1.2);
  buildHall({ top: '#d8d2b4', low: '#a9b58c', line: '#7d8a62', a: '#cfc8ae', b: '#b9b296', door: 0x8a6a42, light: 0xfff2cc, k: 1.5 }); badLamp = false;
  await doors(1); say(win ? 'Первый этаж. Выход!' : 'Первый этаж.', 3);
  await Promise.all(G.inside.map(async (m, k) => { await wait(k * .35); m.go(0, .5, 2.4); await until(() => m.there); m.go(rnd(-.8, .8), -12, 2.6); await wait(2.5); }));
  const f = $('fade'); f.style.background = '#f1ead2'; await tween(.9, t => f.style.opacity = t * .999); finish(win, null);
}
async function run() {
  const plan = makePlan();
  for (let i = 0; i < FLOORS; i++) {
    await ride(FLOORS - i, i ? 2.3 : 1.4); G.stats.floors++;
    const ok = await stop(plan[i], i);
    if (!ok) return finish(false, G.group.find(m => m.raging));
    if (G.saved >= NEED) break;
    await wait(plan[i].n ? .8 : .1);
  }
  await finale();
}
function finish(win, killer) {
  G.phase = 'end'; hush(); $('hud').hidden = true; $('end').hidden = false; Sound.humTo(.01);
  $('endTitle').textContent = win ? 'Вы выбрались' : killer && killer.why === 'saw' ? 'Маньяк с бензопилой' : killer ? 'Это был монстр' : 'Слишком мало людей';
  $('endText').textContent = win ? `${people(G.saved)} вышли на улицу живыми. Дальше — рассвет.` : killer && killer.why === 'saw' ? 'Он оказался быстрее. Услышишь мотор — сразу закрывай дверь.' : killer ? `Как можно было понять: ${TELLS[killer.why][1]}${killer.why === 'speech' ? `. «${killer.line}»` : ''}.` : `Лифт доехал, но спасти удалось только ${G.saved} из ${NEED}.`;
  $('stats').replaceChildren(...[['Спасено людей (нужно 8)', G.saved], ['Пройдено этажей', G.stats.floors], ['Монстров не впустил', G.stats.blocked], ['Людей осталось за дверью', G.stats.left]].flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
  if (win) [523, 659, 784, 1047].forEach((f, i) => Sound.tone(f, .5, 'triangle', .15, f, i * .16));
  menuScene(); $('fade').style.opacity = 0; $('again').focus();
}
function wipe() { jobs = []; G.answer = null; clearGroup(); G.inside.forEach(p => p.remove()); G.inside = []; used = new Set(); power = 1; danger = 0; G.moving = false; G.shake = 0; const f = $('fade'); f.style.opacity = 0; f.style.background = '#000'; }
function menuScene() { // за приоткрытой дверью кто-то стоит
  wipe(); buildHall(THEMES[0]); setDoor(.75); setSign(13); const s = makeSpec(); s.cut = 'hood'; s.top = '#3a3f48';
  G.group = [new Person(s, 'grin').put(.12, -1.7, 0)];
}
function start() {
  Sound.init(); wipe(); setDoor(0); Object.assign(G, { floor: FLOORS, saved: 0, paused: false, stats: { floors: 0, blocked: 0, left: 0 } }); $('pause').textContent = 'Пауза';
  $('menu').hidden = $('end').hidden = true; $('hud').hidden = false; $('msg').classList.remove('on'); document.activeElement.blur(); run();
}

/* ---------- управление ---------- */
const ptr = { x: .1, y: 0, zoom: 0, down: false }, look = { x: 0, y: 0 };
const aim = e => { ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; };
addEventListener('pointermove', aim);
canvas.addEventListener('pointerdown', e => { aim(e); ptr.down = true; });
for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => ptr.down = false);
canvas.addEventListener('contextmenu', e => e.preventDefault());
const pause = () => { if ($('hud').hidden) return; G.paused = !G.paused; $('pause').textContent = G.paused ? 'Дальше' : 'Пауза'; if (G.paused) say('Пауза', 1e5); else $('msg').classList.remove('on'); hud(); };
const mute = () => { Sound.toggle(); $('mute').textContent = `Звук: ${Sound.on ? 'вкл' : 'выкл'}`; };
$('start').onclick = $('again').onclick = start;
for (const [id, f] of [...['close', 'enter', 'left', 'right'].map(id => [id, () => press(id)]), ['ask', () => ask()], ['pause', pause], ['mute', mute]]) $(id).onclick = e => { f(); e.currentTarget.blur(); };
addEventListener('keydown', e => {
  if (e.repeat || $('hud').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  const f = { Space: () => press('close'), Enter: () => press('enter'), Digit1: () => press('left'), ArrowLeft: () => press('left'), Digit2: () => press('right'), ArrowRight: () => press('right'), KeyE: () => ask(), KeyP: pause, Escape: pause, KeyM: mute }[e.code]; if (f) { e.preventDefault(); f(); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden && !G.paused && !$('hud').hidden) pause(); });

/* ---------- цикл ---------- */
let last = 0, clock = 0, beat = 0;
function tick(dt) {
  clock += dt;
  const now = jobs; jobs = []; const keep = []; for (const j of now) j.fn(dt) ? j.res() : keep.push(j); jobs = keep.concat(jobs);
  if (G.phase === 'decide') {
    G.time -= dt; const k = clamp(G.time / G.max, 0, 1); $('bar').style.transform = `scaleX(${k})`; $('timer').classList.toggle('low', k < .33);
    if (!G.near && k < .4) { G.near = true; G.group.forEach(m => m.go(m.homeX * .9, -1.15 - Math.abs(m.homeX) * .2, .8, 0)); }
    if (k < .33 && G.group.length && (beat -= dt) < 0) { beat = .8; Sound.heart(); }
    if (G.time <= 0) decide(G.group.length ? 'enter' : 'close');
  }
  for (const m of G.group) m.update(dt); for (const m of G.inside) if (!G.group.includes(m)) m.update(dt);
  updateTalk(dt); G.shake = Math.max(0, G.shake - dt * 1.4);
}
function draw(dt) {
  const k = Math.min(1, dt * 7); ptr.zoom += ((ptr.down ? 1 : 0) - ptr.zoom) * k;
  const th = Math.tan(baseFov * Math.PI / 360), full = Math.atan(th * camera.aspect), z = ptr.zoom;
  look.x += (-ptr.x * (.1 + (full - .1) * z * .8) - look.x) * k; look.y += (ptr.y * (.06 + (Math.atan(th) - .06) * z * .8) - look.y) * k;
  camera.fov = baseFov * (1 - z * .5); camera.updateProjectionMatrix();
  const sh = calm ? 0 : G.shake * .03 + (G.moving ? .004 : 0);
  camera.position.set(CAM.x + rnd(-sh, sh), CAM.y + rnd(-sh, sh) + (G.moving && !calm ? Math.sin(clock * 9) * .004 : 0), CAM.z); camera.rotation.set(look.y, look.x, 0, 'YXZ'); camera.updateMatrixWorld();
  v3.set(ptr.x, ptr.y, .5).unproject(camera).sub(camera.position).normalize(); torch.target.position.copy(camera.position).addScaledVector(v3, 6);
  const wantF = badLamp && Math.sin(clock * 1.7) + Math.sin(clock * 2.9) > 1.25 ? .25 : 1; flicker += (wantF - flicker) * Math.min(1, dt * 14);
  hallA.intensity = theme.k * doorOpen * flicker * .8; hallB.intensity = theme.k * doorOpen * .55; hallLamps.forEach((l, i) => l.color.setHex(theme.light).multiplyScalar(i ? .75 : flicker));
  cabLight.intensity = danger ? .9 : .85 * power * (G.moving ? .88 + .12 * Math.sin(clock * 5) : 1); cabLight.color.setHex(danger ? 0xff3018 : 0xffdf9f); lampMat.color.setHex(danger ? 0xa01808 : 0xffeebb).multiplyScalar(danger ? 1 : power); torch.intensity = danger ? .9 : 1.05 * power;
  renderer.render(scene, camera);
}
function frame(t) {
  const dt = Math.min(.05, (t - last) / 1000 || 0); last = t;
  if (!G.paused) tick(dt);
  const maniac = !G.paused && G.group.find(m => m.saw); Sound.saw(maniac ? clamp(1.1 + maniac.g.position.z / 16, .25, 1) : 0);
  draw(dt); requestAnimationFrame(frame);
}
resize(); menuScene(); requestAnimationFrame(frame);
