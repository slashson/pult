// Пульт на телефоне: две половины, ни одной кнопки. Что показать, присылает телевизор, что делают пальцы, понимает gestures.js.
// Где именно лежит палец, неважно: половина вся рабочая, до самого края. До боя и в фаталити рабочий весь телефон.
import { HOLD, Slider, Strokes, TUNE, guess } from './gestures.js';
import { MARKS, big, step } from './marks.js';

const $ = id => document.getElementById(id), stage = $('stage'), left = $('left'), right = $('right'), knob = $('slider'), said = $('said'), ink = $('ink'), c = ink.getContext('2d');
for (const el of [left, right]) el.children[3].innerHTML = step('down') + '<span>Мини</span>';
const slider = new Slider(TUNE), fingers = new Map(); // палец → { side, strokes, path, x, y }
let d = null, W = 0, H = 0, turned = false, color = '#ff9a3d', asked = null; // asked — какой отказ в супере телефон уже показал
let walker = null, pen = null; // какой палец ведёт бойца и какой рисует
const begin = (f, x, y) => Object.assign(f, { x, y, from: [x, y], path: [[x, y, now()]], box: [x, y, x, y], size: 0, sent: 0, late: 0 });

// Из каких добиваний выбирать: фигура и название под ней
const choices = () => `<span class="picks">${d.picks.map(p => `<span>${MARKS[p.mark]()}<b>${p.name}</b></span>`).join('')}</span>`;
const picture = mark => mark === 'picks' ? choices() : MARKS[mark](d.right?.dim);
// К сопернику прямой, от него хук. Второй игрок стоит справа, поэтому у него слова наоборот
const word = dir => ({ up: 'Апперкот', down: 'Нога' })[dir] ?? ((dir === 'right') === (d.face !== -1) ? 'Прямой' : 'Хук');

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
  const w = innerWidth, h = innerHeight, [r, b, l] = insets(); turned = h > w; [W, H] = turned ? [h, w] : [w, h]; stage.classList.toggle('slim', W < 720);
  const [T, R, B, L] = turned ? [r, b, l, 0] : [0, r, b, l], edge = v => `${Math.max(12, v)}px`;
  stage.style.cssText = `width:${W}px;height:${H}px;transform:${turned ? `translateX(${w}px) rotate(90deg)` : 'none'};--t:${edge(T)};--r:${edge(R)};--b:${edge(B)};--l:${edge(L)};--c:${color}`;
  const k = devicePixelRatio || 1; ink.width = W * k; ink.height = H * k; c.setTransform(k, 0, 0, k, 0, 0);
}
const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
const say = m => Phone.send(m), once = (el, key, make) => { if (el.dataset.key !== key) { el.dataset.key = key; make(); } };
const over = el => [...fingers.values()].filter(f => (f.side === 'left' ? left : right) === el);
function card(el, { mark, title = '', text = '', state = '' } = {}) {
  if (!text && title && d.kind === 'fight') text = '\u00a0'; // пояснение есть у соседней половины: слова должны стоять на одной линии
  const lying = over(el);
  el.className = `card ${state}${el.classList.contains('said') ? ' said' : ''}${el.classList.contains('mini') ? ' mini' : ''}${lying.length ? ' on' : ''}${el === right && d.shield && lying.length ? ' guard' : ''}`;
  once(el, JSON.stringify([mark, d.picks, d.right?.dim, title, text]), () => { el.children[0].innerHTML = mark ? picture(mark) : ''; el.children[0].hidden = !mark; el.children[1].textContent = title; el.children[1].hidden = !title; el.children[2].textContent = text; el.children[2].hidden = !text; });
}
Phone.on('data', next => {
  if (!next) return;
  const fresh = !d; if (d && d.kind !== next.kind) drop();
  else if (d && d.go !== next.go) { pen = null; for (const f of fingers.values()) begin(f, f.x, f.y); } // была пауза: нарисованное в отсчёт 3-2-1 не считается, линия начинается заново
  d = next; color = d.color ?? color; stage.classList.toggle('whole', d.kind !== 'fight');
  if (fresh) layout(); stage.style.setProperty('--c', color);
  if (d.barred && !fresh && d.no !== asked) answer(big.no(), 'Подожди'); // телевизор отказал: соперник уже бьёт умением
  asked = d.no;
  card(left, d.left); card(right, d.right);
  // Секция силы полна: на обеих половинах горит знак «вниз». Его видно и под пальцем. Пока соперник бьёт умением, знака нет.
  const small = d.kind === 'fight' && d.mini && !d.super && !d.barred;
  for (const el of [left, right]) { const tag = el.children[3].lastChild, word = d.mid ? 'Средний' : 'Мини', grew = tag.textContent !== word; tag.textContent = word; if (small && (grew || !el.classList.contains('mini'))) el.children[3].animate([{ scale: .6 }, { scale: 1.25, offset: .5 }, { scale: 1 }], { duration: 420, easing: 'ease-out' }); el.classList.toggle('mini', small); }
});
addEventListener('resize', () => { if (d) drop(); layout(); });

/* ---------- ответ пальцу ---------- */
let quiet = null;
const flash = el => el.animate([{ backgroundColor: color }, {}], { duration: 260, easing: 'ease-out' });
function answer(mark, word = '') {
  const ms = 520;
  said.style.left = `${right.offsetLeft + right.offsetWidth / 2}px`; said.style.top = `${right.offsetTop + right.offsetHeight / 2}px`; said.children[0].innerHTML = mark; said.children[1].textContent = word;
  right.classList.add('said'); clearTimeout(quiet); quiet = setTimeout(() => right.classList.remove('said'), ms); // подпись ждёт, пока ответ погаснет
  said.getAnimations().forEach(a => a.cancel()); said.animate([{ opacity: 1, scale: .8 }, { opacity: 1, scale: 1, offset: .25 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
}

/* ---------- пальцы ---------- */
const now = () => performance.now(); // у событий на старых iPhone своё время, ему нельзя верить
const BACK = 700; // столько держат палец в меню, чтобы вернуться назад
let leftUp = -1e9, rightUp = -1e9; // когда каждый палец смахнул вверх
// Оба вниз — мини, средний или главный: выходит то, на что хватает силы. Поэтому замах перед «оба вверх» при полной шкале не страшен.
let leftDown = -1e9, rightDown = -1e9, spent = -1e9;
const SYNC = 320, DOWNS = 240; // DOWNS — вниз пальцы идут вместе. Ходьба с ударом ногой так точно не совпадает
function low() {
  if (!d.mini || Math.abs(leftDown - rightDown) > DOWNS || now() - spent < 700) return;
  spent = now(); leftDown = rightDown = leftUp = rightUp = -1e9; say({ u: -1 }); if (d.barred) return; // сейчас нельзя: ответит телевизор
  answer(big.down(), d.super ? 'Супер!' : d.mid ? 'Средний!' : 'Мини!'); Phone.vibrate(d.super ? [30, 40, 90] : [20, 30, 40]);
}
function both() {
  if (!d.super || Math.abs(leftUp - rightUp) > SYNC || now() - spent < 700) return;
  spent = now(); leftUp = rightUp = -1e9; say({ u: 1 }); if (d.barred) return;
  answer(big.up(), 'Супер!'); Phone.vibrate([30, 40, 90]);
}
function heard(m, f) {
  const fight = d.kind === 'fight';
  if (m.t === 'swipe') {
    // Палец вернулся: это не удар. А вверх бывает и половина супера
    if (m.back) { if (m.dir === 'up') { rightUp = now(); both(); } return; }
    const dull = d.right?.dim?.includes(m.dir);
    say({ s: m.dir }); Phone.vibrate(dull ? [12, 40, 12] : 16); if (!dull) flash(right); answer(big.arrow(m.dir), !fight ? '' : dull ? 'Слабо' : word(m.dir));
    f.lit = now(); f.held = 0; if (m.dir === 'up') { rightUp = now(); both(); } else if (m.dir === 'down') { rightDown = now(); low(); }
  }
  if (m.t === 'tap') { say({ t: 1 }); flash(right); Phone.vibrate(fight ? 12 : 16); if (fight) answer(big.tap(), 'Быстрый'); }
  if (m.t === 'hold') { f.held = m.on && d.back ? now() : 0; if (!fight) return; if (m.on) Phone.vibrate(16); tell(true); }
}
// Ведёт тот палец левой половины, который двигается. Ладонь лежит ближе к краю: если телефон засчитал и её, ползунок она у пальца не отберёт
let was = 0, brink = false; // в какую сторону шёл и упёрся ли в край: телефон вздрагивает один раз
function lead(id, x, y) { const old = fingers.get(walker); if (old) old.from = [old.x, old.y]; walker = id; was = 0; brink = false; slider.down(x, y, now()); Phone.vibrate(8); }
function walk(x, y, t) {
  slider.move(x, y, t);
  const way = Math.sign(slider.v), full = Math.abs(slider.v);
  if (way && was && way !== was || full === 1 && !brink) Phone.vibrate(8);
  if (way) was = way; if (full === 1) brink = true; else if (full < .8) brink = false;
}
const idle = f => Math.hypot(f.x - f.from[0], f.y - f.from[1]) <= 10;
const before = new Map(); // палец → его последние полсекунды, пока рисовать ещё рано
function press(e) {
  const [x, y] = at(e), lying = fingers.get(walker); // левый лежит далеко, а этот лёг чуть левее середины: всё равно правый
  const side = d.kind === 'fight' && x < W / 2 && !(lying && x > W * .42 && x - lying.x > 80) ? 'left' : 'right', f = begin({ side, held: 0 }, x, y);
  try { stage.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ }
  // Начал рисовать чуть раньше, чем разрешили: начало линии не теряем
  const q = before.get(e.pointerId); before.delete(e.pointerId); if (q && d.kind === 'draw') { f.path = [...q, ...f.path]; f.late = q.length; }
  fingers.set(e.pointerId, f); (side === 'left' ? left : right).classList.add('on');
  if (side === 'right' && d.kind === 'fight') edge(f);
  if (side === 'left') { if (walker === null) lead(e.pointerId, x, y); }
  else if (d.kind !== 'draw') { f.strokes = new Strokes({ ...TUNE, tap: d.kind === 'fight' ? TUNE.tap : d.back ? 400 : BACK }, m => heard(m, f)); f.strokes.down(x, y, now()); }
  return f;
}
// Два пальца справа, и один у самого края: это ладонь. Щит держит другой, а телевизору говорим, что прежний палец поднят
function edge(f) {
  for (const q of fingers.values()) {
    if (q === f || q.side !== 'right' || q.palm || Math.max(q.x, f.x) < W - 70) continue;
    const palm = q.x > f.x ? q : f; palm.palm = true; if (palm === q) { told = ''; say({ v: Math.round(slider.v * 100) / 100, r: 0 }); }
  }
}
// «Сцепились!»: считается каждый палец, который лёг, в любой половине. Отпускания не ждём, поэтому стучать можно двумя по очереди
const mashed = new Set();
function mash(e) { mashed.add(e.pointerId); say({ t: 1 }); flash(at(e)[0] < W / 2 ? left : right); Phone.vibrate(12); }
stage.addEventListener('pointerdown', e => { if (!d || e.button > 0 || d.kind === 'wait') return; if (d.mash) { mash(e); return; } press(e); tell(); });
stage.addEventListener('pointermove', e => {
  if (!d) return;
  if (mashed.has(e.pointerId)) { if (d.mash) return; mashed.delete(e.pointerId); } // бой пошёл дальше, а палец лежит: дальше он обычный
  if (d.kind === 'wait') { const q = before.get(e.pointerId) ?? []; q.push([...at(e), now()]); while (now() - q[0][2] > 500) q.shift(); before.set(e.pointerId, q); return; }
  // Палец лежал, пока экран сменился: подхватываем его там, где он сейчас, заново прикладывать не нужно
  const id = e.pointerId, f = fingers.get(id) ?? (e.buttons & 1 ? press(e) : null); if (!f) return;
  const list = e.getCoalescedEvents?.() ?? []; // быстрый палец: браузер склеил несколько точек в одно событие
  for (const p of list.length ? list : [e]) {
    const [x, y] = at(p), t = now(), moved = Math.hypot(x - f.from[0], y - f.from[1]) > 10; f.x = x; f.y = y; f.path.push([x, y, t]);
    if (f.strokes) f.strokes.move(x, y, t);
    else if (f.side === 'right') {
      // Рисует палец, который ушёл дальше всех. Второй просто держит телефон: даже если он сполз первым, линию у него заберут
      const b = f.box; f.box = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; f.size = Math.hypot(f.box[2] - f.box[0], f.box[3] - f.box[1]);
      if (id !== pen && f.size > (pen === null ? 10 : fingers.get(pen).size + 20)) { pen = id; f.sent = 0; }
    }
    else if (id === walker) {
      if (f.from[0] < 40 && !f.awake && Math.hypot(x - f.from[0], y - f.from[1]) < 24) continue; // ладонь у края перекатилась: это ещё не шаг
      f.awake = true; walk(x, y, t);
      const o = f.path.findLast(q => t - q[2] > 200) ?? f.path[0]; // тем же пальцем вверх: половина жеста «оба вверх»
      if (o[1] - y > TUNE.swipe && o[1] - y > 1.4 * Math.abs(x - o[0]) && t - leftUp > 400) { leftUp = t; both(); }
      // Вниз. Палец ходит по дуге, поэтому наклон до 36 градусов годится. А вот метания туда-обратно — это ходьба, они мешают вдвое. Возврат после «вверх» не считается
      const since = f.path.slice(f.path.indexOf(o)), slant = Math.abs(x - o[0]), sway = since.reduce((sum, q, i) => sum + (i ? Math.abs(q[0] - since[i - 1][0]) : 0), 0) - slant;
      if (y - o[1] > TUNE.sink && y - o[1] > 1.35 * slant + 2 * sway && t - leftDown > 400 && t - leftUp > 400) { leftDown = t; low(); }
    } else if (moved && (x > (fingers.get(walker)?.x ?? 0) || f.from[0] > 40 && idle(fingers.get(walker)) && Math.hypot(x - f.from[0], y - f.from[1]) > 20)) { lead(id, ...f.from); walk(x, y, t); } // а от края и не ладонь: лишний палец справа просто лежит, ведёт этот
  }
  if (d.kind !== 'draw') while (f.path.length > 2 && now() - f.path[0][2] > 420) f.path.shift();
  tell();
});
function lift(e) {
  const id = e.pointerId, f = fingers.get(id); before.delete(id); mashed.delete(id); if (!f) return; fingers.delete(id);
  const real = e.type === 'pointerup', [x, y] = real ? at(e) : [f.x, f.y];
  if (f.strokes) { if (real) f.strokes.up(x, y, now()); else f.strokes.cancel(); }
  else if (id === walker) {
    walker = null; const dash = slider.up(x, y, now()); if (dash && real) { say({ d: dash }); flash(left); Phone.vibrate(24); }
    const rest = [...fingers].filter(([, q]) => q.side === 'left').sort((a, b) => b[1].x - a[1].x)[0]; if (rest) { begin(rest[1], rest[1].x, rest[1].y); rest[1].awake = false; lead(rest[0], rest[1].x, rest[1].y); }
  } else if (id === pen) { draw(f, true); pen = null; for (const q of fingers.values()) begin(q, q.x, q.y); }
  if (f.side === 'right') { f.gone = now(); ghosts.push(f); }
  const el = f.side === 'left' ? left : right; if (!over(el).length) el.classList.remove('on', 'guard');
  tell(true);
}
for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, lift);
function drop() { for (const id of [...fingers.keys()]) lift({ pointerId: id, type: 'pointercancel' }); }
document.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // иначе iPhone включает лупу, двойной тап и «назад» у края
// Палец, про который браузер забыл сказать «поднят»: на экране пусто, а он ещё числится
let touching = 0; for (const name of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(name, e => { touching = e.touches.length; if (!touching) setTimeout(() => { if (!touching) drop(); }, 60); }, { passive: true, capture: true });
for (const name of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(name, e => e.preventDefault());

/* ---------- что уходит на телевизор ---------- */
// v — ползунок, r — правый палец: 0 поднят, 1 лежит, 2 держит блок. Это состояние, а не событие: пропадёт одно сообщение, следующее всё исправит.
// Не чаще 30 раз в секунду. Удары уходят сразу, отдельно.
let toldAt = -1e9, told = '', later = null;
function tell(hurry) {
  clearTimeout(later); later = null; if (now() - toldAt > 300) told = ''; // палец дрожит у края: события идут, а сказать вроде нечего
  const wait = toldAt + 32 - now(); if (hurry !== true && wait > 0) { later = setTimeout(tell, wait); return; }
  if (pen !== null) draw(fingers.get(pen));
  const r = [...fingers.values()].filter(f => f.side === 'right' && !f.palm), m = { v: Math.round(slider.v * 100) / 100, r: r.length ? r.some(f => f.strokes?.held) ? 2 : 1 : 0 }, json = JSON.stringify(m);
  if (fingers.size) later = setTimeout(() => { told = ''; tell(); }, 300); // палец лежит и молчит: телевизор должен знать, что телефон жив
  if (json === told) return; told = json; toldAt = now(); say(m);
}
// Рисунок уходит кусками, в долях высоты экрана: так он не растянется. Начатое раньше времени судим и с началом, и без: это мог быть и путь к месту, где рисовать
function draw(f, end) { const part = f.path.slice(f.sent); if (!part.length && !end) return; say({ g: part.map(([x, y]) => [Math.round(x / H * 1000), Math.round(y / H * 1000)]), start: !f.sent, ...(end && { end: 1, is: guess(f.path, f.late, d.picks?.map(p => p.mark) ?? []) }) }); f.sent = f.path.length; }

/* ---------- кадр ---------- */
const ghosts = []; // следы поднятых пальцев гаснут
// След удара сужается к началу. Одна заливка, а не цепочка отрезков: иначе полупрозрачный след рвётся на бусины
function tail(path, now, width) {
  const p = path.filter(q => now - q[2] < 380), a = [], b = []; if (p.length < 2) return;
  p.forEach(([x, y, t], i) => { const [x0, y0] = p[Math.max(0, i - 1)], [x1, y1] = p[Math.min(p.length - 1, i + 1)], d = Math.hypot(x1 - x0, y1 - y0) || 1, w = width / 2 * (1 - (now - t) / 380); a.push([x - (y1 - y0) / d * w, y + (x1 - x0) / d * w]); b.unshift([x + (y1 - y0) / d * w, y - (x1 - x0) / d * w]); });
  const [x, y, t] = p.at(-1); c.beginPath(); [...a, ...b].forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); c.closePath(); c.fill(); c.beginPath(); c.arc(x, y, width / 2 * (1 - (now - t) / 380), 0, 7); c.fill();
}
function stroke(path, width) { c.lineCap = c.lineJoin = 'round'; c.lineWidth = width; c.beginPath(); path.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); }
// Держат палец в меню: кольцо наполняется, и открывается прошлый экран. Передумал: поднимите раньше
function leave(f, now) {
  if (!f.held) return; if (!d.back || fingers.size > 1 || Math.hypot(f.x - f.from[0], f.y - f.from[1]) > 24) { f.held = 0; return; }
  const part = (now - f.held + HOLD) / BACK; c.strokeStyle = color; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.arc(f.x, f.y, 62, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, part)); c.stroke();
  if (part >= 1) { f.held = 0; say({ out: 1 }); answer(big.back(), 'Назад'); Phone.vibrate(30); }
}
function frame(now) {
  requestAnimationFrame(frame); if (!d) return;
  for (const f of fingers.values()) f.strokes?.tick(now);
  const thumb = walker === null ? null : fingers.get(walker); knob.classList.toggle('on', !!thumb);
  if (thumb) {
    // Капсула над кончиком пальца. У верхнего края экрана выше некуда, поэтому она прижимается к нему
    const x = Math.max(100, Math.min(W - 100, slider.c)), y = Math.max(36, slider.y - 78), way = slider.knob * 56;
    knob.style.transform = `translate(${x}px, ${y}px)`; knob.firstElementChild.style.transform = `translateX(${way}px)`; knob.classList.toggle('go', !!slider.v);
  }
  c.clearRect(0, 0, W, H);
  const light = right.classList.contains('ready') ? '#07080b' : '#f4f1ea', drawing = d.kind === 'draw';
  for (const f of [...fingers.values(), ...ghosts]) {
    const off = f.gone ? 1 - (now - f.gone) / (drawing ? 700 : 260) : 1; if (off <= 0) { ghosts.splice(ghosts.indexOf(f), 1); continue; }
    if (f.side === 'left') { const g = c.createRadialGradient(f.x, f.y, 8, f.x, f.y, 62); g.addColorStop(0, color); g.addColorStop(1, 'transparent'); c.globalAlpha = .5; c.fillStyle = g; c.fillRect(f.x - 62, f.y - 62, 124, 124); continue; }
    const answered = now - (f.lit ?? -1e9) < 480; // ответ на экране: след бледнеет и не спорит с ним
    c.globalAlpha = off * (answered ? .25 : 1); c.strokeStyle = c.fillStyle = drawing || answered ? color : light;
    if (drawing) stroke(f.path, 18); else tail(f.path, now, 26);
    if (!f.gone && !answered) { c.globalAlpha = .9; c.strokeStyle = drawing ? color : light; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, 34, 0, 7); c.stroke(); leave(f, now); }
  }
  c.globalAlpha = 1;
}
requestAnimationFrame(frame);
