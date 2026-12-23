// Пульт на телефоне: две половины, ни одной кнопки. Что показать, присылает телевизор, что делают пальцы, понимает gestures.js.
// Мир на экране спит, а палец его будит: под ним распускается цвет. Рисунки лежат в marks.js, здесь только жизнь.
import { Hands } from './gestures.js';
import { HEROES, PICS, blot, face as faceOf, hash, paintWorld, portrait, sparks, stroke } from './marks.js';

const $ = id => document.getElementById(id), stage = $('stage'), world = $('world'), ink = $('ink'), said = $('said'), hero = $('hero'), face = hero.querySelector('.face'), c = ink.getContext('2d');
const awake = document.createElement('canvas'), wet = document.createElement('canvas'), m = wet.getContext('2d'); // мир в цвете и место, где его вырезают по кляксам
const now = () => performance.now(); // у событий на старых iPhone своё время, ему нельзя верить
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
let d = null, W = 0, H = 0, K = 1, turned = false, color = '#ff9a3d', painted = '', size = '', tints = [];
const blots = [0, 1, 2].map(blot);
for (const el of stage.querySelectorAll('[data-arrow]')) el.innerHTML = stroke(el.dataset.arrow, el.closest('.pick') ? 84 : el.closest('.run') ? 72 : 44);
for (const el of stage.querySelectorAll('[data-pic]')) el.innerHTML = PICS[el.dataset.pic]();

/* ---------- экран ---------- */
// Вырез камеры и полоса «домой»: рамка своих отступов не знает, спрашиваем у страницы пульта
function insets() {
  try {
    const doc = parent.document, el = doc.createElement('div');
    el.style.cssText = 'position:fixed;visibility:hidden;padding:0 env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)'; doc.body.append(el);
    const s = parent.getComputedStyle(el), v = [s.paddingRight, s.paddingBottom, s.paddingLeft].map(parseFloat); el.remove(); return v;
  } catch { return [0, 0, 0]; }
}
// Поворот экрана на телефоне бывает выключен: тогда страница стоит, а пульт поворачиваем сами
function layout() {
  const w = innerWidth, h = innerHeight, [r, b, l] = insets(); size = [w, h].join(); turned = h > w; [W, H] = turned ? [h, w] : [w, h]; hands.w = W;
  const [T, R, B, L] = turned ? [r, b, l, 0] : [0, r, b, l], edge = v => `${Math.max(12, v)}px`, tall = Math.round(Math.max(92, Math.min(150, H * .37)));
  stage.style.cssText = `width:${W}px;height:${H}px;transform:${turned ? `translateX(${w}px) rotate(90deg)` : 'none'};--t:${edge(T)};--r:${edge(R)};--b:${edge(B)};--l:${edge(L)};--c:${color};--hero:${tall}px;--rise:${Math.round(H * .6 - tall * .5)}px`;
  stage.classList.toggle('slim', W < 720 || H < 330); stage.classList.toggle('low', H < 250);
  paint();
}
function paint() {
  const key = [W, H, color, devicePixelRatio].join(); if (key === painted || !W || !H) return; painted = key;
  K = Math.min(2, devicePixelRatio || 1); // мельче на старом телефоне не видно, а рисовать дольше
  for (const el of [world, ink, awake, wet]) { el.width = Math.round(W * K); el.height = Math.round(H * K); }
  for (const g of [c, m]) g.setTransform(K, 0, 0, K, 0, 0);
  for (const [el, lit] of [[world, false], [awake, true]]) { const g = el.getContext('2d'); g.setTransform(K, 0, 0, K, 0, 0); paintWorld(g, W, H, color, lit); }
  tints = sparks(color); wake();
}
const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
const text = (el, v = '') => { if (el.textContent !== v) el.textContent = v; el.hidden = !v; };

/* ---------- что прислал телевизор ---------- */
let mood = 'free', moodAt = -1e9, moodLater = null, buzzed = -1e9;
const STATES = ['free', 'boost', 'kick', 'five', 'bubble', 'inside'], URGENT = ['five', 'bubble', 'inside'];
// Друг то рядом, то нет: подсказка живёт хотя бы полсекунды, иначе она мельтешит
function feel(next) {
  clearTimeout(moodLater); if (!STATES.includes(next)) next = 'free'; if (next === mood) return;
  const left = moodAt + 500 - now(); if (left > 0 && !URGENT.includes(next) && mood !== 'bubble') { moodLater = setTimeout(() => feel(d?.state), left); return; }
  mood = next; moodAt = now(); stage.dataset.state = next; wake();
  if (['boost', 'kick', 'five'].includes(next) && now() - buzzed > 1200) { buzzed = now(); Phone.vibrate(next === 'five' ? [14, 40, 22] : 14); }
}
function look(old) {
  stage.dataset.kind = d.kind;
  if (d.kind === 'play') { const id = HEROES[d.hero] ? d.hero : 'ram'; if (hero.dataset.id !== id + color) { hero.dataset.id = id + color; if (!face.firstChild) face.innerHTML = portrait(id); /* рисунок, пока едет снимок куклы */ faceOf(id, color).then(el => { if (hero.dataset.id === id + color) face.replaceChildren(el); }, () => { face.innerHTML = portrait(id); }); $('name').textContent = HEROES[id].name; } feel(d.state); return; }
  clearTimeout(moodLater); mood = stage.dataset.state = 'free'; wake(); // свет был у героя, а теперь внизу
  const box = stage.querySelector(`.${d.kind}`); if (!box) return;
  const words = box.querySelector('.words'), flip = words && old?.kind === d.kind && old.title !== d.title; text(box.querySelector('h2'), d.title); text(box.querySelector('p'), d.text);
  if (flip && !calm) words.animate([{ transform: `translateX(${paged * 46}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'ease-out' });
}

/* ---------- пальцы ---------- */
let paged = 1;
const hands = new Hands((g, f) => {
  if (g.t === 'lead' || g.t === 'edge') { if (d.kind === 'play') Phone.vibrate(8); return; }
  if (g.t === 'hold') { if (d.kind === 'play') Phone.vibrate(10); tell(true); return; }
  const e = g.dir ?? 'tap';
  if (d.kind === 'pick') { if (e === 'up' || e === 'down') return; if (e !== 'tap') paged = e === 'left' ? 1 : -1; Phone.send({ p: e }); Phone.vibrate(16); burst(e, f, e === 'tap' ? 'Играем!' : ''); return; }
  if (d.kind !== 'play') return;
  Phone.send({ ...state(), e, n: ++count }); told = JSON.stringify(state()); toldAt = now(); // сразу, не дожидаясь подъёма пальца
  Phone.vibrate(16); burst(e, f, { up: 'Прыжок!', down: 'Плюх!' }[e] ?? 'Бац!'); tell();
});
function down(id, x, y) { const f = hands.down(id, x, y, now()); f.path = [[x, y, now()]]; f.since = now(); f.mark = [x, y]; bloom(x, y, 78, 700); busy(); wake(); return f; }
function busy() { stage.classList.toggle('lefty', hands.over('left')); stage.classList.toggle('righty', hands.over('right')); }
stage.addEventListener('pointerdown', e => { if (!d || e.button > 0) return; try { stage.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ } down(e.pointerId, ...at(e)); tell(true); });
stage.addEventListener('pointermove', e => {
  if (!d) return;
  // Палец лежал, пока шёл отсчёт 3-2-1 или была пауза: подхватываем его там, где он сейчас
  const id = e.pointerId; if (!hands.fingers.has(id)) { if (!(e.buttons & 1)) return; try { stage.setPointerCapture(id); } catch { /* палец уже ушёл */ } down(id, ...at(e)); }
  const f = hands.fingers.get(id), list = e.getCoalescedEvents?.() ?? []; // быстрый палец: браузер склеил несколько точек в одно событие
  for (const p of list.length ? list : [e]) {
    const [x, y] = at(p); hands.move(id, x, y, now()); f.path.push([x, y, now()]);
    if (Math.hypot(x - f.mark[0], y - f.mark[1]) > 30) { f.mark = [x, y]; bloom(x, y, f.side === 'right' ? 74 : 56, 900); if (f.side === 'right') spark(x, y, 1, 60); }
  }
  tell();
});
function lift(e) {
  const id = e.pointerId, real = e.type === 'pointerup', f = real ? hands.up(id, ...at(e), now()) : hands.cancel(id); if (!f) return;
  f.gone = now(); ghosts.push(f); busy(); tell(true); wake();
}
for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, lift);
function drop() { for (const id of [...hands.fingers.keys()]) lift({ pointerId: id, type: 'pointercancel' }); }
addEventListener('resize', () => { if (!d || [innerWidth, innerHeight].join() === size) return; drop(); layout(); }); // адресная строка дёргает resize и без нового размера
document.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // иначе iPhone включает лупу, двойной тап и «назад» у края
// Палец, про который браузер забыл сказать «поднят»: на экране пусто, а он ещё числится
let touching = 0; for (const name of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(name, e => { touching = e.touches.length; if (!touching) setTimeout(() => { if (!touching) drop(); }, 60); }, { passive: true, capture: true });
for (const name of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(name, e => e.preventDefault());

/* ---------- что уходит на телевизор ---------- */
// v: ползунок. r: правый палец, 0 поднят, 1 только что лёг или двигается, 2 лежит. Это состояние: пропадёт одно сообщение, следующее всё исправит.
// Ползунок не чаще 30 раз в секунду, а смена r и свайпы сразу. n растёт и после перезагрузки страницы: начинается от часов, десять единиц в секунду.
let count = Math.floor(Date.now() / 100), toldAt = -1e9, told = '', toldR = 0, later = null;
const state = () => ({ v: hands.v, r: hands.r });
function tell(hurry) {
  if (d?.kind !== 'play') return;
  clearTimeout(later); later = null; if (now() - toldAt > 300) told = ''; // палец дрожит у края: события идут, а сказать вроде нечего
  const s = state(), wait = toldAt + 32 - now(); if (hurry !== true && s.r === toldR && wait > 0) { later = setTimeout(tell, wait); return; }
  const json = JSON.stringify(s); if (hands.fingers.size) later = setTimeout(() => { told = ''; tell(true); }, 300); // палец лежит и молчит: телевизор должен знать, что телефон жив
  if (json === told) return; told = json; toldAt = now(); toldR = s.r; Phone.send(s);
}

/* ---------- ответ пальцу ---------- */
const ghosts = [], blooms = [], bits = [], swings = []; // поднятые пальцы, кляксы, искры, росчерки
let quiet = null, pulse = 0;
const bloom = (x, y, r, life) => { blooms.push({ x, y, r, life, t: now(), k: Math.floor(Math.abs(x * 7 + y * 3)) % 3, turn: (x + y) * .02 }); if (blooms.length > 36) blooms.shift(); };
function spark(x, y, n, speed, dir = -Math.PI / 2, wide = 2.6) {
  if (calm) return;
  for (let i = 0; i < n; i++) { const a = dir + (Math.random() - .5) * wide, v = speed * (.6 + Math.random() * .8); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: now(), life: 480 + Math.random() * 380, s: 24 + Math.random() * 18, turn: (Math.random() - .5) * .8, spin: (Math.random() - .5) * 5, img: tints[Math.floor(Math.random() * tints.length)] }); }
  while (bits.length > 44) bits.shift();
}
const TOSS = {
  up: [{ transform: 'none' }, { transform: 'translateY(5px) scale(1.13, .84)', offset: .14 }, { transform: 'translateY(-34%) scale(.92, 1.12)', offset: .46 }, { transform: 'translateY(0) scale(1.1, .88)', offset: .82 }, { transform: 'none' }],
  down: [{ transform: 'none' }, { transform: 'translateY(-14%) scale(.94, 1.1)', offset: .25 }, { transform: 'translateY(4px) scale(1.26, .66)', offset: .5 }, { transform: 'none' }],
  left: [{ transform: 'none' }, { transform: 'translateX(-24%) rotate(-17deg) scale(1.08, .95)', offset: .3 }, { transform: 'none' }], right: [{ transform: 'none' }, { transform: 'translateX(24%) rotate(17deg) scale(1.08, .95)', offset: .3 }, { transform: 'none' }],
  tap: [{ transform: 'none' }, { transform: 'scale(1.17)', offset: .3 }, { transform: 'none' }],
};
function burst(e, f, word) {
  const { x, y } = f, t = now(); swings.push({ e, x, y, t }); if (swings.length > 4) swings.shift(); f.lit = t; pulse = 1;
  if (e === 'up') { bloom(x, y - 70, 96, 800); spark(x, y - 40, 6, 330, -Math.PI / 2, 1.1); } else if (e === 'down') { bloom(x, y + 20, 128, 800); spark(x, y + 10, 8, 260, -Math.PI / 2, 2.8); }
  else if (e === 'tap') { bloom(x, y, 116, 700); spark(x, y, 6, 240, 0, 6.2); } else { const s = e === 'left' ? -1 : 1; bloom(x + s * 70, y, 100, 800); spark(x + s * 50, y, 7, 300, s < 0 ? Math.PI : 0, 1.5); }
  if (d.kind === 'play' && !calm) { face.getAnimations().forEach(a => a.cancel()); face.animate(TOSS[e], { duration: 380, easing: 'ease-out' }); }
  if (word) {
    if (said.textContent !== word) said.textContent = word;
    const w = 24 + word.length * 14, high = y > 128, px = Math.max(w, Math.min(W - w, high ? x : x - 128)), py = high ? y - 98 : Math.max(44, y); // слово над пальцем, а у верхнего края сбоку от него
    const place = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -50%) rotate(-7deg)`; said.getAnimations().forEach(a => a.cancel());
    said.animate([{ opacity: 1, transform: `${place} scale(.6)` }, { opacity: 1, transform: `${place} scale(1.14)`, offset: .2 }, { opacity: 1, transform: `${place} scale(1)`, offset: .36 }, { opacity: 1, transform: `${place} scale(1)`, offset: .7 }, { opacity: 0, transform: `${place} scale(.96)` }], { duration: 520, easing: 'ease-out' });
  }
  stage.classList.add('said'); clearTimeout(quiet); quiet = setTimeout(() => stage.classList.remove('said'), 460); wake();
}
function hush() { clearTimeout(quiet); stage.classList.remove('said'); for (const el of [said, face]) el.getAnimations().forEach(a => a.cancel()); ghosts.length = swings.length = bits.length = 0; } // прошлый ответ уже не к месту

/* ---------- кадр ---------- */
const out = k => 1 - (1 - k) ** 3, DARK = '#26103a', CREAM = '#fff6e2';
// Кляксы вырезают из мира в цвете своё место. Трогаем только их прямоугольник, а не весь экран
function reveal(list) {
  let x0 = W, y0 = H, x1 = 0, y1 = 0; for (const q of list) { const r = q.r * 1.1; x0 = Math.min(x0, q.x - r); y0 = Math.min(y0, q.y - r); x1 = Math.max(x1, q.x + r); y1 = Math.max(y1, q.y + r); }
  x0 = Math.max(0, Math.floor(x0)); y0 = Math.max(0, Math.floor(y0)); x1 = Math.min(W, Math.ceil(x1)); y1 = Math.min(H, Math.ceil(y1)); const w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return;
  m.globalCompositeOperation = 'source-over'; m.clearRect(x0, y0, w, h);
  for (const q of list) { m.globalAlpha = q.a; m.save(); m.translate(q.x, q.y); m.rotate(q.turn); m.drawImage(blots[q.k], -q.r * 1.1, -q.r * 1.1, q.r * 2.2, q.r * 2.2); m.restore(); }
  m.globalAlpha = 1; m.globalCompositeOperation = 'source-atop'; m.drawImage(awake, x0 * K, y0 * K, w * K, h * K, x0, y0, w, h);
  c.drawImage(wet, x0 * K, y0 * K, w * K, h * K, x0, y0, w, h);
}
// Мазок сужается к началу. Одна заливка, а не цепочка отрезков: иначе полупрозрачный след рвётся на бусины. Поверх волоски кисти
function brush(path, now, width, tint, life = 400) {
  const p = path.filter(q => now - q[2] < life); if (p.length < 2 || width < 3) return;
  let way = 0; const ways = p.map(([x, y], i) => way += i ? Math.hypot(x - p[i - 1][0], y - p[i - 1][1]) : 0), thick = i => width / 2 * (1 - (now - p[i][2]) / life) ** .5 * (.08 + .92 * Math.min(1, ways[i] / Math.max(30, way * .75)));
  const a = [], b = [], hair = [[], [], []];
  p.forEach(([x, y], i) => {
    const [x0, y0] = p[Math.max(0, i - 1)], [x1, y1] = p[Math.min(p.length - 1, i + 1)], l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l, ny = (x1 - x0) / l, w = thick(i);
    a.push([x + nx * w, y + ny * w]); b.unshift([x - nx * w, y - ny * w]); hair.forEach((h, k) => h.push([x + nx * w * (k - 1) * .56, y + ny * w * (k - 1) * .56]));
  });
  const [x, y] = p.at(-1), r = thick(p.length - 1), line = q => { c.beginPath(); q.forEach((v, i) => c[i ? 'lineTo' : 'moveTo'](...v)); };
  c.lineCap = c.lineJoin = 'round'; line(a); c.arc(x, y, r, Math.atan2(a.at(-1)[1] - y, a.at(-1)[0] - x), Math.atan2(b[0][1] - y, b[0][0] - x), true); b.forEach(v => c.lineTo(...v)); c.closePath(); outlined(tint, 9);
  const alpha = c.globalAlpha; hair.forEach((h, k) => { c.globalAlpha = alpha * (k === 1 ? .4 : .55); c.strokeStyle = k === 1 ? DARK : CREAM; c.lineWidth = k === 0 ? 4 : 2; line(h.slice(k === 1 ? Math.floor(h.length / 3) : 0)); c.stroke(); }); c.globalAlpha = alpha;
}
// Тёмный контур: небо под пальцем того же цвета, что и краска, без него росчерк пропадает
function outlined(tint, w = 7) { c.lineJoin = 'round'; c.strokeStyle = DARK; c.lineWidth = w; c.stroke(); c.fillStyle = tint; c.fill(); }
function streak(x0, y0, x1, y1, w, tint) { // капля от острого конца к толстому
  const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l * w / 2, ny = (x1 - x0) / l * w / 2; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + nx, (y0 + y1) / 2 + ny, x1 + nx, y1 + ny); c.arc(x1, y1, w / 2, Math.atan2(ny, nx), Math.atan2(-ny, -nx), true); c.quadraticCurveTo((x0 + x1) / 2 - nx, (y0 + y1) / 2 - ny, x0, y0); c.closePath(); outlined(tint);
}
function star(x, y, r, turn) { c.beginPath(); for (let i = 0; i < 18; i++) { const q = turn + i / 18 * 6.283, l = r * (i % 2 ? .5 : .82 + hash(i + 3) * .36); c.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); } c.closePath(); }
function ring(x, y, rx, ry, w, tint, a = 0, b = 6.3) { if (w < .4) return; c.beginPath(); c.ellipse(x, y, rx, ry, 0, a, b); for (const [q, v] of [[DARK, w + 6 * Math.min(1, w / 4)], [tint, w]]) { c.strokeStyle = q; c.lineWidth = v; c.stroke(); } }
const swing = {
  up(x, y, k, e) { ring(x, y + 14, 26 + 58 * e, 7 + 13 * e, 7 * (1 - k), CREAM); [[0, 26, 1], [-30, 15, .62], [30, 15, .62]].forEach(([dx, w, l], i) => { const top = y - 26 - 104 * e * l; streak(x + dx, top + (30 + 96 * l) * (1 - k * .8), x + dx, top, w * (1 - k * .5), i ? CREAM : color); }); },
  down(x, y, k, e) { // задний край волны за каплей, передний перед ней
    const wave = (a, b) => { ring(x, y + 34, 34 + 112 * e, 9 + 24 * e, 11 * (1 - k), CREAM, a, b); ring(x, y + 34, 16 + 74 * e, 5 + 16 * e, 10 * (1 - k), color, a, b); };
    wave(Math.PI, 2 * Math.PI); streak(x, y - 128 + 70 * e, x, y + 2 + 30 * e, 40 * (1 - k * .6), color); wave(0, Math.PI);
  },
  side(x, y, k, e, s) {
    [[-26, 14, .7], [0, 24, 1], [26, 14, .7]].forEach(([dy, w, l], i) => { const head = x + s * (20 + 76 * e * l); streak(head - s * (26 + 90 * l) * (1 - k * .8), y + dy, head, y + dy, w * (1 - k * .5), i === 1 ? color : CREAM); });
    hit(x + s * (52 + 58 * e), y, k, 46);
  },
  left(x, y, k, e) { swing.side(x, y, k, e, -1); }, right(x, y, k, e) { swing.side(x, y, k, e, 1); }, tap(x, y, k) { hit(x, y, k, 66); },
};
function hit(x, y, k, r) { const s = k < .28 ? out(k / .28) * 1.12 : 1.12 - (k - .28) * .5; c.lineJoin = 'round'; star(x, y, r * s, .2 + k * .5); outlined(color, 10); star(x, y, r * s * .56, .5 - k * .4); c.fillStyle = CREAM; c.fill(); }
// Левый палец ведёт бусину по струне. Струна над пальцем, чтобы он её не закрывал
function string(x, y, knob, v) {
  y = Math.max(34, y - 82); x = Math.max(98, Math.min(W - 98, x)); const bx = x + knob * 56, by = y + 9, pull = () => { c.beginPath(); c.moveTo(x - 86, y); c.quadraticCurveTo((x - 86 + bx) / 2, y + 7, bx, by); c.quadraticCurveTo((x + 86 + bx) / 2, y + 7, x + 86, y); c.stroke(); };
  c.lineCap = 'round'; c.strokeStyle = DARK; c.lineWidth = 11; pull(); c.strokeStyle = CREAM; c.lineWidth = 4; pull(); c.fillStyle = CREAM; for (const s of [-86, 86]) { c.beginPath(); c.arc(x + s, y, 7, 0, 7); c.lineWidth = 4; c.strokeStyle = DARK; c.stroke(); c.fill(); }
  c.beginPath(); c.arc(bx, by, 16, 0, 7); c.fillStyle = v ? color : CREAM; c.fill(); c.lineWidth = 5; c.strokeStyle = DARK; c.stroke(); c.beginPath(); c.arc(bx - 5, by - 6, 4, 0, 7); c.fillStyle = 'rgba(255,255,255,.85)'; c.fill();
}
let running = false, before = 0, lean = 0, leaned = '', heart = null; // heart: где середина света вокруг героя
const wake = () => { if (!running) { running = true; before = now(); requestAnimationFrame(frame); } };
function frame() {
  const t = now(), dt = Math.min(.05, (t - before) / 1000); before = t; hands.tick(t); if (hands.r !== toldR) tell();
  while (blooms.length && t - blooms[0].t > blooms[0].life) blooms.shift();
  c.clearRect(0, 0, W, H);
  // Вокруг героя мир не спит никогда
  const to = mood === 'bubble' ? H * .4 : H * .94, big = d.kind === 'play'; heart = heart === null ? to : heart + (to - heart) * Math.min(1, dt * 9); if (Math.abs(to - heart) < .4) heart = to; pulse = Math.max(0, pulse - dt * 3.2);
  reveal([{ x: W / 2, y: big ? heart : H * 1.08, r: (big ? Math.min(H * .42, W * .19) : H * .36) * (1 + .22 * pulse), a: 1, k: 0, turn: .4 }]);
  // Кляксы: под лежащим пальцем дышит, по следу раскрываются и тают
  const spots = { left: [], right: [] };
  for (const q of blooms) { const k = (t - q.t) / q.life, a = k > .5 ? 1 - (k - .5) * 2 : 1; spots[q.x < W / 2 ? 'left' : 'right'].push({ ...q, r: q.r * (.4 + .6 * out(Math.min(1, k * 2.6))) * (1 + k * .16), a: a * a * (3 - 2 * a) }); }
  for (const f of hands.fingers.values()) if (!f.palm && !f.rim) { const k = out(Math.min(1, (t - f.since) / 260)), held = f.strokes?.held; f.wide = (f.wide ?? 1) + ((held ? 1.35 : 1) - (f.wide ?? 1)) * Math.min(1, dt * 12); spots[f.x < W / 2 ? 'left' : 'right'].push({ x: f.x, y: f.y, r: (96 + Math.sin(t / 260) * 4) * k * f.wide, a: 1, k: 1, turn: t / 4000 }); }
  for (const list of [spots.left, spots.right]) if (list.length) reveal(list);
  while (swings.length && t - swings[0].t > 420) swings.shift();
  for (let i = ghosts.length - 1; i >= 0; i--) if (t - ghosts[i].gone > 300) ghosts.splice(i, 1);
  for (const f of [...ghosts, ...hands.fingers.values()]) {
    if (f.palm) continue; while (f.path.length > 2 && t - f.path[0][2] > 420) f.path.shift();
    if (f.side === 'right') brush(f.path, t, 40 * (f.gone ? 1 - (t - f.gone) / 300 : 1), color); // поднятый палец оставляет мазок, и он сохнет
    if (f.gone) continue;
    if (f.strokes?.held) { // держит: краска ходит вокруг пальца кругом
      c.lineCap = 'round'; for (const [r, w, tint, v] of [[56, 17, DARK, 1], [56, 9, color, 1], [74, 11, DARK, -.7], [74, 5, CREAM, -.7]]) for (let i = 0; i < 2; i++) { const q = t / 210 * v + i * Math.PI; c.strokeStyle = tint; c.lineWidth = w; c.beginPath(); c.arc(f.x, f.y, r, q, q + (r > 60 ? 1 : 2.1)); c.stroke(); }
    } else if (f.strokes && !(t - f.lit < 420)) ring(f.x, f.y, 46, 46, 5, CREAM);
  }
  c.globalAlpha = 1;
  for (const s of swings) { const k = (t - s.t) / 420; c.globalAlpha = k > .55 ? (1 - k) / .45 : 1; swing[s.e](s.x, s.y, k, out(k)); } c.globalAlpha = 1;
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i], k = (t - b.t) / b.life; if (k >= 1) { bits.splice(i, 1); continue; }
    b.vy += 420 * dt; b.vx *= 1 - 1.6 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.turn += b.spin * dt; const r = b.s * (k < .15 ? k / .15 : 1);
    c.globalAlpha = k > .6 ? (1 - k) / .4 : 1; c.save(); c.translate(b.x, b.y); c.rotate(b.turn); c.drawImage(b.img, -r / 2, -r / 2, r, r); c.restore();
  }
  c.globalAlpha = 1; const thumb = hands.fingers.get(hands.walker), { slider } = hands; if (thumb) string(slider.c, slider.y, slider.knob, slider.v);
  // Герой клонится туда, куда бежит
  lean += (slider.v - lean) * Math.min(1, dt * 14); if (Math.abs(slider.v - lean) < .01) lean = slider.v; const pose = (lean * 11).toFixed(1); if (pose !== leaned) { leaned = pose; hero.style.rotate = `${pose}deg`; hero.style.translate = `${pose}px 0`; }
  running = !!(hands.fingers.size || ghosts.length || blooms.length || bits.length || swings.length || pulse || heart !== to || lean !== slider.v); // никто не трогает: телефон отдыхает
  if (running) requestAnimationFrame(frame);
}

Phone.on('data', next => {
  if (!next || typeof next !== 'object') return;
  const old = d, tint = next.color ?? color; d = next; hands.play = d.kind === 'play';
  if (!old || tint !== color) { color = tint; if (old) { stage.style.setProperty('--c', color); paint(); } else layout(); }
  look(old);
  // Экран сменился, а палец лежит: он остаётся в деле, заново прикладывать не нужно
  if (old && old.kind !== d.kind) { const lying = [...hands.fingers.values()]; drop(); hush(); for (const f of lying) down(f.id, f.x, f.y); }
  if (!old || old.kind !== d.kind || old.go !== d.go) { told = ''; tell(true); } // отсчёт кончился: сразу говорим, где палец
});
