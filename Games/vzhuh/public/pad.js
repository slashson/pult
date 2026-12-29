// Пульт на телефоне: две половины, ни одной кнопки, всё как в «Махаче». Что показать, присылает телевизор, что делают пальцы, понимает gestures.js.
// Где именно лежит палец, неважно: половина вся рабочая, до самого края. При выборе кубка и гонщика рабочий весь телефон.
import { Slider, Strokes, TUNE } from './gestures.js';
import { MARKS, big } from './marks.js';

const $ = id => document.getElementById(id), stage = $('stage'), left = $('left'), right = $('right'), knob = $('slider'), said = $('said'), ink = $('ink'), c = ink.getContext('2d');
const fingers = new Map(), sides = new Map(); // палец → { side, strokes, slider, path, x, y }; sides: на какой половине лежал палец, который отменили, не подняв
let slider = new Slider(TUNE); // ползунок того пальца, который рулит: у каждого левого он свой
let d = null, W = 0, H = 0, turned = false, color = '#ff9a3d', walker = null; // walker: какой палец рулит
const ghosts = []; // следы поднятых пальцев гаснут
const now = () => performance.now(); // у событий на старых iPhone своё время, ему нельзя верить
const begin = (f, x, y) => Object.assign(f, { x, y, from: [x, y], path: [[x, y, now()]] });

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
  const w = innerWidth, h = innerHeight, [r, b, l] = insets(); turned = h > w; [W, H] = turned ? [h, w] : [w, h];
  const [T, R, B, L] = turned ? [r, b, l, 0] : [0, r, b, l], edge = v => `${Math.max(12, v)}px`;
  stage.style.cssText = `width:${W}px;height:${H}px;transform:${turned ? `translateX(${w}px) rotate(90deg)` : 'none'};--t:${edge(T)};--r:${edge(R)};--b:${edge(B)};--l:${edge(L)};--c:${color}`;
  const k = devicePixelRatio || 1; ink.width = W * k; ink.height = H * k; c.setTransform(k, 0, 0, k, 0, 0);
}
const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
const over = side => [...fingers.values()].filter(f => f.side === side);
const center = el => [el.offsetLeft + el.offsetWidth / 2, el.offsetTop];
function card(el, { mark, title = '', text = '' }, state = '') {
  el.className = `card ${state}${el.classList.contains('said') ? ' said' : ''}${over(el.id).length ? ' on' : ''}`;
  const key = JSON.stringify([mark, title, text]); if (el.dataset.key === key) return; el.dataset.key = key;
  const [icon, h, p] = el.children; icon.innerHTML = MARKS[mark](); h.textContent = title; p.textContent = text; p.hidden = !text;
}
// Чем сбить дебафф: need это шаг, который ждут сейчас, why что повисло
// Варенью и туче хватает одной иконки, она дёргается
const RID = { rain: ['', ''], jam: ['', ''], magnet: ['Стукни дважды!', 'И сразу смахни вверх'] }, mash = () => d.need === 'tap' || d.need === 'rub';
function look() {
  const play = d.kind === 'race', need = !play ? null : d.need === 'rub' ? 'move' : MARKS[d.need] ? d.need : null, [title, text] = d.why === 'magnet' && need === 'up' ? ['Рви вверх!', 'Смахни вверх'] : RID[d.why] ?? ['Стряхни!', 'Смахивай по стрелкам'];
  stage.classList.toggle('whole', !play); stage.style.setProperty('--c', color);
  if (play) card(left, d.fly ? { mark: 'all', title: 'Лети!', text: 'Куда палец, туда и летишь. Отпусти: зависнет' } : { mark: 'move', title: 'Руль', text: 'Веди пальцем вбок. Газ сам' });
  card(right, !play ? d : need ? { mark: need, title, text } : { mark: 'tap', title: 'Предмет', text: 'Коснись: вперёд. Смахни вниз: назад, вбок: толчок' }, need ? `ready${mash() ? ` ${d.need}` : ''}${title ? '' : ' lone'}` : '');
}
Phone.on('data', next => {
  if (!next) return;
  const old = d; d = next; color = d.color ?? color;
  if (old && old.kind !== d.kind) { drop(); hush(); }
  if (d.fly && !old?.fly) for (const f of over('left')) f.slider.level(H); // fly: 1 скоро взлёт, 2 летит
  if (!old) layout(); look();
  if (old && old.go !== d.go) { told = ''; tell(true); } // отсчёт кончился, а палец уже лежит: сразу говорим, где он
});
// Полоска браузера выехала: экран чуть другой, а палец где лежал, там и рулит. Отменяем, только если телефон повернули
addEventListener('resize', () => { const was = turned; layout(); if (d && was !== turned) drop(); if (d) look(); });

/* ---------- ответ пальцу ---------- */
let quiet = null;
const flash = el => el.animate([{ backgroundColor: color }, {}], { duration: 260, easing: 'ease-out' });
function answer(mark, word = '') {
  const [x, y] = center(right); said.style.left = `${x}px`; said.style.top = `${y + right.offsetHeight / 2}px`; said.children[0].innerHTML = mark; said.children[1].textContent = word;
  right.classList.add('said'); clearTimeout(quiet); quiet = setTimeout(() => right.classList.remove('said'), 420); // подпись ждёт, пока ответ погаснет
  said.getAnimations().forEach(a => a.cancel()); said.animate([{ opacity: 1, scale: .8 }, { opacity: 1, scale: 1, offset: .25 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 420, easing: 'ease-out' });
}

// Стучат и трут часто: вся половина на каждый удар не мигает, подпрыгивает только значок
function thump() { const icon = right.children[0]; icon.getAnimations().forEach(a => a.id === 'thump' && a.cancel()); icon.animate([{ scale: .72 }, { scale: 1 }], { id: 'thump', duration: 150, easing: 'ease-out' }); Phone.vibrate(16); }
function hush() { clearTimeout(quiet); right.classList.remove('said'); for (const el of [said, left, right]) el.getAnimations().forEach(a => a.cancel()); ghosts.length = 0; } // экран сменился, прошлый ответ уже не к месту

/* ---------- пальцы ---------- */
function heard(m, f) {
  if (d.kind === 'pick') {
    if (m.t === 'swipe' && !m.back) { Phone.send({ s: m.dir }); f.lit = now(); flash(right); answer(big.arrow(m.dir)); Phone.vibrate(16); }
    if (m.t === 'tap') { Phone.send({ t: 1 }); flash(right); answer(big.tap()); Phone.vibrate(16); }
  }
  if (d.kind !== 'race') return;
  if (m.t === 'swipe') { Phone.send({ ...state(), s: m.dir, ...m.back && { b: 1 } }); if (d.need === 'rub') { if (m.dir === 'left' || m.dir === 'right') thump(); } else if (!m.back || d.need === m.dir) { f.lit = now(); flash(right); answer(big.arrow(m.dir)); Phone.vibrate(16); } } // b: палец возвращался, телевизор примет это только за нужную стрелку
  // Нажатие: коснулся и отпустил или просто держит. Одно касание — один раз
  if ((m.t === 'tap' || m.t === 'hold' && m.on) && !f.used) { f.used = true; if (!d.need) { Phone.send({ ...state(), t: 1 }); f.lit = now(); flash(right); answer(big.tap()); Phone.vibrate(16); } }
  tell(true);
}
// Ведёт тот палец левой половины, который двигается. В полёте палец тянется вверх, и рядом ложится ладонь или основание пальца, с любой стороны.
// Руль они не отбирают: у того, кто уже рулил (sure), его берут, только когда он замер, а другой прошёл много. И вернуть его он может сразу, своим ползунком.
const ran = (f, ms = 300) => { const t = now() - ms; return f.path.reduce((far, p) => p[2] < t ? far : Math.max(far, Math.hypot(f.x - p[0], f.y - p[1])), 0); };
function takes(f, gone) {
  const w = fingers.get(walker); if (!w) return true; const still = ran(w) <= 6;
  return w.sure ? still && ran(f) > (f.sure ? 12 : 40) : gone > (f.x > w.x ? 10 : 20) && (f.x > w.x || still);
}
let was = 0, brink = false; // в какую сторону шёл и упёрся ли в край: телефон вздрагивает один раз
function lead(id) { const old = fingers.get(walker); if (old && !old.sure) old.from = [old.x, old.y]; walker = id; was = 0; brink = false; slider = fingers.get(id).slider; Phone.vibrate(8); }
function walk() {
  const way = Math.sign(slider.v), full = Math.abs(slider.v);
  if (way && was && way !== was || full === 1 && !brink) Phone.vibrate(8);
  if (way) was = way; if (full === 1) brink = true; else if (full < .8) brink = false;
}
function press(e, known) {
  const [x, y] = at(e), lying = fingers.get(walker); // левый лежит далеко, а этот лёг чуть левее середины: всё равно правый
  const side = d.kind !== 'race' ? 'right' : known ?? (x < W / 2 && !(lying && x > W * .42 && x - lying.x > 80) ? 'left' : 'right'), f = begin({ side }, x, y);
  try { stage.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ }
  fingers.set(e.pointerId, f); sides.delete(e.pointerId);
  if (side === 'left') { f.slider = new Slider(TUNE); f.slider.down(x, y, now()); if (d.fly) f.slider.level(H); if (walker === null) lead(e.pointerId); }
  else {
    // Два пальца справа, и один у самого края: это ладонь. Слушаем другой
    for (const q of over('right')) if (q !== f && !q.palm && Math.max(q.x, f.x) >= W - 70) (q.x > f.x ? q : f).palm = true;
    f.strokes = new Strokes({ ...TUNE, tap: d.kind === 'pick' ? 400 : TUNE.tap }, m => { if (!f.palm) heard(m, f); }); f.strokes.down(x, y, now()); if (d.kind === 'race') { Phone.send({ ...state(), d: 1 }); if (d.need) f.used = true; if (d.need === 'tap') thump(); } // d: палец только что лёг: на старте это рывок, под тучей и магнитом удар. Лёг под дебаффом: предмет он уже не бросит, даже если дебафф кончился раньше, чем палец поднялся
  }
  look(); return f;
}
stage.addEventListener('pointerdown', e => { if (!d || e.button > 0 || d.kind === 'wait') return; press(e); tell(true); });
stage.addEventListener('pointermove', e => {
  if (!d || d.kind === 'wait') return;
  // Палец лежал, пока экран сменился или шёл отсчёт: подхватываем его там, где он сейчас, заново прикладывать не нужно
  const id = e.pointerId, f = fingers.get(id) ?? (e.buttons & 1 || sides.has(id) ? press(e, sides.get(id)) : null); if (!f) return; // отменённый палец остаётся на своей половине, даже если уже перешёл середину
  const list = e.getCoalescedEvents?.() ?? []; // быстрый палец: браузер склеил несколько точек в одно событие
  for (const p of list.length ? list : [e]) {
    const [x, y] = at(p), t = now(), gone = Math.hypot(x - f.from[0], y - f.from[1]); f.x = x; f.y = y; f.path.push([x, y, t]);
    if (f.strokes) f.strokes.move(x, y, t);
    else {
      if (f.from[0] < 40 && !f.awake && gone < 24) continue; // ладонь у края перекатилась: это ещё не руль
      f.awake = true; f.slider.move(x, y, t); if (id !== walker) { if (!takes(f, gone)) continue; lead(id); }
      f.sure ||= gone > 40; walk();
    }
  }
  while (f.path.length > 2 && now() - f.path[0][2] > 420) f.path.shift();
  tell();
});
function lift(e) {
  const id = e.pointerId, f = fingers.get(id); sides.delete(id); if (!f) return; fingers.delete(id);
  const real = e.type === 'pointerup', [x, y] = real ? at(e) : [f.x, f.y]; if (!real) sides.set(id, f.side);
  if (f.strokes) { if (real) f.strokes.up(x, y, now()); else f.strokes.cancel(); f.gone = now(); ghosts.push(f); }
  else if (id === walker) {
    walker = null; slider = new Slider(TUNE);
    const rest = [...fingers].filter(([, q]) => q.side === 'left').sort((a, b) => !!b[1].sure - !!a[1].sure || b[1].x - a[1].x)[0]; if (rest) { const [i, q] = rest; if (!q.sure) { begin(q, q.x, q.y); q.awake = false; q.slider.down(q.x, q.y, now()); if (d?.fly) q.slider.level(H); } lead(i); }
  }
  if (d) look(); tell(true);
}
for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, lift);
function drop() { for (const id of [...fingers.keys()]) lift({ pointerId: id, type: 'pointercancel' }); }
document.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // иначе iPhone включает лупу, двойной тап и «назад» у края
// Палец, про который браузер забыл сказать «поднят»: на экране пусто, а он ещё числится
let touching = 0; for (const name of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(name, e => { touching = e.touches.length;
  if (name === 'touchstart' && touching < fingers.size) { const real = [...e.touches].map(at); for (const [id, f] of [...fingers]) if (!real.some(([x, y]) => Math.hypot(x - f.x, y - f.y) < 90)) lift({ pointerId: id, type: 'pointercancel' }); } // числится, а на стекле его нет: руль он не держит
  if (!touching) setTimeout(() => { if (!touching) { drop(); sides.clear(); } }, 60); }, { passive: true, capture: true });
for (const name of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(name, e => e.preventDefault());

/* ---------- что уходит на телевизор ---------- */
// v: руль, w: высота в полёте. Это состояние: пропадёт одно сообщение, следующее всё исправит. Не чаще 30 раз в секунду.
// Свайп s, касание t и «палец лёг» d уходят сразу и отдельно, они события.
let toldAt = -1e9, told = '', later = null;
function state() {
  return { v: Math.round(slider.v * 100) / 100, ...d.fly && { w: Math.round(slider.w * 20) / 20 } };
}
function tell(hurry) {
  if (d?.kind !== 'race') return;
  clearTimeout(later); later = null; if (now() - toldAt > 300) told = ''; // палец дрожит у края: события идут, а сказать вроде нечего
  const wait = toldAt + 32 - now(); if (hurry !== true && wait > 0) { later = setTimeout(tell, wait); return; }
  const m = state(), json = JSON.stringify(m);
  if (fingers.size) later = setTimeout(() => { told = ''; tell(); }, 300); // палец лежит и молчит: телевизор должен знать, что телефон жив
  if (json === told) return; told = json; toldAt = now(); Phone.send(m);
}

/* ---------- кадр ---------- */

// След свайпа сужается к началу. Одна заливка, а не цепочка отрезков: иначе полупрозрачный след рвётся на бусины
function tail(path, now, width) {
  const p = path.filter(q => now - q[2] < 380), a = [], b = []; if (p.length < 2) return;
  p.forEach(([x, y, t], i) => { const [x0, y0] = p[Math.max(0, i - 1)], [x1, y1] = p[Math.min(p.length - 1, i + 1)], d = Math.hypot(x1 - x0, y1 - y0) || 1, w = width / 2 * (1 - (now - t) / 380); a.push([x - (y1 - y0) / d * w, y + (x1 - x0) / d * w]); b.unshift([x + (y1 - y0) / d * w, y - (x1 - x0) / d * w]); });
  const [x, y, t] = p.at(-1); c.beginPath(); [...a, ...b].forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); c.closePath(); c.fill(); c.beginPath(); c.arc(x, y, width / 2 * (1 - (now - t) / 380), 0, 7); c.fill();
}
function frame(now) {
  requestAnimationFrame(frame); if (!d) return;
  for (const f of fingers.values()) f.strokes?.tick(now);
  const thumb = fingers.get(walker); knob.classList.toggle('on', !!thumb); knob.classList.toggle('fly', !!d.fly);
  if (thumb) { // капсула над кончиком пальца. У верхнего края экрана выше некуда, поэтому она прижимается к нему
    const x = Math.max(100, Math.min(W - 100, slider.c)), y = d.fly ? Math.max(76, slider.y - 118) : Math.max(36, slider.y - 78), tall = d.fly ? -slider.lean * 44 : 0;
    knob.style.transform = `translate(${x}px, ${y}px)`; knob.firstElementChild.style.transform = `translate(${slider.knob * (d.fly ? 44 : 56)}px, ${tall}px)`; knob.classList.toggle('go', !!slider.v || !!d.fly && !!slider.w);
  }
  c.clearRect(0, 0, W, H);
  const light = right.classList.contains('ready') ? '#2a1020' : '#f4f1ea';
  for (const f of [...fingers.values(), ...ghosts]) {
    const off = f.gone ? 1 - (now - f.gone) / 260 : 1; if (off <= 0) { ghosts.splice(ghosts.indexOf(f), 1); continue; } if (f.palm) continue;
    if (f.side === 'left') { const g = c.createRadialGradient(f.x, f.y, 8, f.x, f.y, 62); g.addColorStop(0, color); g.addColorStop(1, 'transparent'); c.globalAlpha = .5; c.fillStyle = g; c.fillRect(f.x - 62, f.y - 62, 124, 124); continue; }
    const answered = now - (f.lit ?? -1e9) < 420; // ответ на экране: след бледнеет и не спорит с ним
    c.globalAlpha = Math.min(1, off) * (answered ? .35 : 1); c.strokeStyle = c.fillStyle = answered ? color : light; tail(f.path, now, 26);
    if (!f.gone && !answered) { c.globalAlpha = .9; c.lineWidth = 4; c.strokeStyle = light; c.beginPath(); c.arc(f.x, f.y, 40, 0, 7); c.stroke(); }
  }
  c.globalAlpha = 1;
}
requestAnimationFrame(frame);
