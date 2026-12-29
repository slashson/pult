// Пульт: две половины, кнопок нет. Что делают пальцы, понимает gestures.js.
import { Hands } from './gestures.js';

const $ = id => document.getElementById(id), stage = $('stage'), left = $('left'), right = $('right'), track = $('track');
const now = () => performance.now(), hands = new Hands(), born = Date.now() % 1e9; // страница началась заново: телевизор считает прыжки с нуля
let d = null, turned = false, size = '';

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
  const w = innerWidth, h = innerHeight, [r, b, l] = insets(); size = [w, h].join(); turned = h > w; const [W, H] = turned ? [h, w] : [w, h]; hands.w = W;
  const [T, R, L] = turned ? [r, b, 0] : [0, r, l], edge = v => `${Math.max(12, v)}px`;
  stage.style.cssText = `width:${W}px;height:${H}px;transform:${turned ? `translateX(${w}px) rotate(90deg)` : 'none'};--t:${edge(T)};--r:${edge(R)};--l:${edge(L)};--c:${d?.color ?? '#ff9a3d'}`;
}
const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
function show() {
  left.classList.toggle('on', hands.over('left')); right.classList.toggle('on', hands.over('right'));
  const f = hands.fingers.get(hands.walker), { x, y } = hands.stick; track.className = f ? x || y ? 'on run' : 'on' : ''; if (!f) return;
  track.style.transform = `translate(${f.x}px, ${f.y}px)`; track.firstElementChild.style.transform = `translate(${x * 88}px, ${y * 88}px)`;
}

/* ---------- пальцы ---------- */
const old = new Set(); // эти пальцы ещё лежат, но мы их уже отпустили: звонок, поворот экрана
// В отсчёт 3-2-1 рамка приглушена, а касания уже идут. Стик пусть встаёт заранее, а прыжки не копим: после отсчёта кубик прыгнул бы сам
const dim = () => { try { return frameElement.parentElement.classList.contains('off'); } catch { return false; } };
function drop() { for (const id of [...hands.fingers.keys()]) { hands.up(id, now()); old.add(id); } show(); tell(true); }
// iPhone иногда теряет и «лёг», и «поднят». Поэтому каждый раз сверяемся с полным списком тех, кто на стекле
function feel(e) {
  if (!d) return; const t = now(), n = hands.n, many = hands.fingers.size, list = Array.from(e.touches).filter(p => p.target.ownerDocument === document), here = new Set(list.map(p => p.identifier)); // Array.from: в старом Safari этот список не перебрать
  if (e.type === 'touchstart') for (const p of Array.from(e.changedTouches)) old.delete(p.identifier); for (const id of old) if (!here.has(id)) old.delete(id);
  for (const id of [...hands.fingers.keys()]) if (typeof id === 'number' && !here.has(id)) hands.up(id, t);
  for (const p of list) { const id = p.identifier; if (hands.fingers.has(id)) hands.move(id, ...at(p), t); else { hands.down(id, ...at(p), t, old.has(id) || dim()); old.delete(id); } }
  if (hands.n !== n) Phone.vibrate(16); show(); tell(hands.n !== n || hands.fingers.size !== many);
}
document.addEventListener('touchstart', e => { e.preventDefault(); feel(e); }, { passive: false }); // без preventDefault iPhone включает лупу, двойной тап и «назад» у края
for (const name of ['touchmove', 'touchend', 'touchcancel']) document.addEventListener(name, feel, { passive: true });
// Мышь в dev и придуманные касания в check. Настоящие пальцы уже разобраны выше
const other = e => d && (e.pointerType !== 'touch' || !e.isTrusted || !('ontouchstart' in window)), key = e => `p${e.pointerId}`;
function put(e) { const n = hands.n; hands.down(key(e), ...at(e), now(), dim()); if (hands.n !== n) Phone.vibrate(16); }
stage.addEventListener('pointerdown', e => { if (!other(e) || e.button > 0) return; try { stage.setPointerCapture(e.pointerId); } catch { /* придуманное касание не захватить */ } put(e); show(); tell(true); });
stage.addEventListener('pointermove', e => { if (!other(e)) return; if (hands.fingers.has(key(e))) hands.move(key(e), ...at(e), now()); else if (e.buttons & 1) hands.down(key(e), ...at(e), now(), true); else return; show(); tell(); }); // после паузы кнопка мыши ещё нажата
for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, e => { if (!other(e) || !hands.fingers.has(key(e))) return; hands.up(key(e), now()); show(); tell(true); });
for (const name of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(name, e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) drop(); }); addEventListener('pagehide', drop);
addEventListener('resize', () => { if ([innerWidth, innerHeight].join() === size) return; drop(); layout(); });

/* ---------- что уходит на телевизор ---------- */
// Это состояние: пропадёт одно сообщение, следующее всё исправит. Прыжок сразу, стик не чаще 60 раз в секунду.
// Пока палец лежит, повторяем, даже если ничего не изменилось: по молчанию телевизор решит, что его отпустили.
// В отсчёт и полсекунды после него повторяем часто: сообщений ещё не слышат, а на «Вперёд!» палец, который уже лежит, должен бежать сразу
let toldAt = -1e9, told = '', later = null, unheard = 0;
function tell(hurry) {
  clearTimeout(later); later = null; const t = now(), wait = toldAt + 15 - t, lying = hands.fingers.size > 0; if (hurry !== true && wait > 0) { later = setTimeout(tell, wait); return; }
  if (dim()) unheard = t + 500; const maybe = t < unheard, every = maybe ? 60 : 300;
  const s = { v: hands.v, n: hands.n, b: born, t: lying ? 1 : 0 }, json = JSON.stringify(s); if (json !== told || lying && t - toldAt >= every) { told = maybe ? '' : json; toldAt = t; Phone.send(s); }
  if (lying) later = setTimeout(tell, toldAt + every - t);
}

Phone.on('data', next => {
  if (!next) return; const first = !d; d = next; if (first) layout(); stage.style.setProperty('--c', d.color);
  if ($('line').textContent !== (d.line ?? '')) $('line').textContent = d.line ?? ''; left.classList.toggle('done', !!d.ran); right.classList.toggle('done', !!d.jumped);
});
