// Пульт из двух половин: слева ходьба в любую сторону, справа свайпы, как во «Вжухе» и «Махаче». Что делают пальцы, понимает gestures.js.
import { Hand, Walk } from './gestures.js';

const $ = id => document.getElementById(id), stage = $('stage'), left = $('left'), right = $('right'), knob = $('slider'), said = $('said');
const now = () => performance.now(); // у событий на старых iPhone своё время, ему нельзя верить
let d = null, W = 0, H = 0, turned = false, size = '';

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
  const w = innerWidth, h = innerHeight, [r, b, l] = insets(); size = [w, h].join(); turned = h > w; [W, H] = turned ? [h, w] : [w, h];
  const [T, R, B, L] = turned ? [r, b, l, 0] : [0, r, b, l], edge = v => `${Math.max(12, v)}px`;
  stage.style.cssText = `width:${W}px;height:${H}px;transform:${turned ? `translateX(${w}px) rotate(90deg)` : 'none'};--t:${edge(T)};--r:${edge(R)};--b:${edge(B)};--l:${edge(L)};--c:${d.color}`;
}
const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

/* ---------- пальцы ---------- */
const born = Date.now() % 1e9; // страница началась заново: телевизор не спутает номера нажатий
const fingers = new Map(), WORD = { up: 'Прыжок', down: 'Вниз' }; // палец: { side, walk, strokes, x, y, from }
const YAW = .0095, PITCH = .004; // радиан на px: четверть оборота это 165 px, около 2,6 см
let yaw = 0, tilt = 0, count = 0, walker = null, brink = false; // walker: какой палец ведёт деда
const over = side => [...fingers.values()].some(f => f.side === side && !f.palm), go = () => fingers.get(walker)?.walk.run ?? [0, 0];
function act(e) {
  Phone.send({ ...state(), e, n: ++count }); told = JSON.stringify(state()); toldAt = now(); Phone.vibrate(16); // свайп уходит сразу
  said.textContent = WORD[e]; said.getAnimations().forEach(a => a.cancel()); said.animate([{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], 420).onfinish = () => right.classList.remove('said'); right.classList.add('said');
}
function heard(m, f) {
  if (f.palm) return; if (m.t === 'act') { act(m.e); return; }
  if (m.t === 'turn') { Phone.vibrate(6); right.classList.add('turn'); return; }
  yaw += m.dx * YAW; tilt -= m.dy * PITCH; // шлём всю сумму поворотов: пропадёт одно сообщение, следующее всё исправит
}
function lead(id) { const old = fingers.get(walker); if (old) old.from = [old.x, old.y]; walker = id; brink = false; Phone.vibrate(8); }
function grab(e) {
  const [x, y] = at(e), lying = fingers.get(walker), side = x < W / 2 && !(lying && x > W * .42 && x - lying.x > 80) ? 'left' : 'right', f = { side, x, y, from: [x, y], palm: false }; // левый лежит далеко, а этот лёг чуть левее середины: всё равно правый
  try { stage.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ } fingers.set(e.pointerId, f);
  if (side === 'left') { f.walk = new Walk(x, y); if (walker === null) lead(e.pointerId); return f; }
  for (const q of fingers.values()) if (q !== f && q.side === 'right' && !q.palm && Math.max(q.x, f.x) >= W - 70) (q.x > f.x ? q : f).palm = true; // два пальца справа, и один у самого края: это ладонь
  f.strokes = new Hand(m => heard(m, f)); f.strokes.down(x, y, now()); return f;
}
function show() {
  left.classList.toggle('on', over('left')); right.classList.toggle('on', over('right')); right.classList.toggle('turn', [...fingers.values()].some(f => f.strokes?.turning));
  const f = fingers.get(walker); knob.classList.toggle('on', !!f); if (!f) return; const k = f.walk, full = Math.hypot(k.kx, k.ky) >= 1;
  if (full && !brink) Phone.vibrate(8); brink = full; knob.style.transform = `translate(${k.x}px, ${k.y}px)`; knob.firstElementChild.style.transform = `translate(${k.kx * 52}px, ${k.ky * 52}px)`; knob.classList.toggle('go', !!(k.run[0] || k.run[1]));
}
stage.addEventListener('pointerdown', e => { if (!d || e.button > 0) return; grab(e); show(); tell(true); });
stage.addEventListener('pointermove', e => {
  if (!d) return; const id = e.pointerId, f = fingers.get(id) ?? (e.buttons & 1 ? grab(e) : null); if (!f) return; // палец лежал ещё с отсчёта или паузы
  const list = e.getCoalescedEvents?.() ?? []; // быстрый палец: браузер склеил несколько точек в одно событие
  for (const p of list.length ? list : [e]) {
    const [x, y] = at(p), gone = Math.hypot(x - f.from[0], y - f.from[1]); f.x = x; f.y = y; if (f.strokes) { f.strokes.move(x, y, now()); continue; }
    if (f.from[0] < 40 && !f.awake && gone < 24) continue; // ладонь у края перекатилась: это ещё не шаг
    f.awake = true; f.walk.move(x, y); const w = fingers.get(walker);
    if (id !== walker && (!w || gone > 20 && Math.hypot(w.x - w.from[0], w.y - w.from[1]) <= 10)) lead(id); // ведёт тот, который двигается
  }
  show(); tell();
});
function lift(e) {
  const id = e.pointerId, f = fingers.get(id); if (!f) return; const real = e.type === 'pointerup', [x, y] = real ? at(e) : [f.x, f.y];
  if (f.strokes) { if (real) f.strokes.up(x, y, now()); else f.strokes.cancel(); }
  fingers.delete(id); if (id === walker) { walker = null; const rest = [...fingers].find(([, q]) => q.side === 'left'); if (rest) lead(rest[0]); }
  show(); tell(true);
}
(function frame() { requestAnimationFrame(frame); for (const f of fingers.values()) f.strokes?.tick(now()); })();
for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, lift);
function drop() { for (const id of [...fingers.keys()]) lift({ pointerId: id }); }
addEventListener('resize', () => { if (!d || [innerWidth, innerHeight].join() === size) return; drop(); layout(); show(); });
document.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // иначе iPhone включает лупу, двойной тап и «назад» у края
// Палец, про который браузер забыл сказать «поднят»: на экране пусто, а он ещё числится
let touching = 0; for (const name of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(name, e => { touching = e.touches.length; if (!touching) setTimeout(() => { if (!touching) drop(); }, 60); }, { passive: true, capture: true });
for (const name of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(name, e => e.preventDefault());

/* ---------- что уходит на телевизор ---------- */
// v: бег [вправо, вниз], c: держит присед. Это состояние: пропадёт одно сообщение, следующее всё исправит. Не чаще 60 раз в секунду, нажатия (e, n) сразу
let toldAt = -1e9, told = '', later = null;
const state = () => ({ v: go(), c: [...fingers.values()].some(f => f.strokes?.low) ? 1 : 0, r: [yaw, tilt].map(q => Math.round(q * 1e4) / 1e4), b: born });
function tell(hurry) {
  clearTimeout(later); later = null; const wait = toldAt + 15 - now(); if (hurry !== true && wait > 0) { later = setTimeout(tell, wait); return; }
  if (fingers.size) later = setTimeout(() => { told = ''; tell(true); }, 300); // палец лежит и молчит: телевизор должен знать, что телефон жив
  const s = state(), json = JSON.stringify(s); if (json === told) return; told = json; toldAt = now(); Phone.send(s);
}
Phone.on('data', next => { if (!next) return; const old = d; d = next; if (!old) layout(); else stage.style.setProperty('--c', d.color); });
