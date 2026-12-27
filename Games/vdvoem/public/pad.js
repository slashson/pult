// Пульт: две половины, кнопок нет. Что делают пальцы, понимает gestures.js.
import { Hands, SCHEMES } from './gestures.js';

const $ = id => document.getElementById(id), stage = $('stage'), track = $('track'), said = $('said');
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
  const w = innerWidth, h = innerHeight, [r, b, l] = insets(); size = [w, h].join(); turned = h > w; [W, H] = turned ? [h, w] : [w, h]; hands.w = W;
  const [T, R, B, L] = turned ? [r, b, l, 0] : [0, r, b, l], edge = v => `${Math.max(12, v)}px`;
  stage.style.cssText = `width:${W}px;height:${H}px;transform:${turned ? `translateX(${w}px) rotate(90deg)` : 'none'};--t:${edge(T)};--r:${edge(R)};--b:${edge(B)};--l:${edge(L)};--c:${d.color}`;
  for (const el of keys) { const b = el.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2; [el.cx, el.cy] = turned ? [y, innerWidth - x] : [x, y]; el.r = el.offsetWidth / 2; }
}
// Кнопку ищут не глядя: берём ближайшую, с запасом вокруг
const keys = [...document.querySelectorAll('.key')], zone = (x, y) => { const [el, gap] = keys.map(k => [k, Math.hypot(x - k.cx, y - k.cy) - k.r]).sort((a, b) => a[1] - b[1])[0]; return gap < 16 ? el.dataset.do : null; };
const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

/* ---------- выбор управления ---------- */
const pick = $('pick'), inPick = (x, y) => { const b = pick.getBoundingClientRect(), [px, py] = turned ? [innerWidth - y, x] : [x, y]; return px > b.x - 6 && px < b.right + 6 && py > b.y - 6 && py < b.bottom + 6; };
function choose() {
  hands.scheme = SCHEMES[d.scheme] ?? SCHEMES[0]; stage.dataset.scheme = hands.scheme.id; pick.textContent = `${hands.scheme.name} ›`; layout();
}

/* ---------- пальцы ---------- */
const WORDS = { up: 'Прыжок', down: 'Вниз', dash: 'Рывок' }, TURN = .009, TILT = .005; // поворот камеры, радиан на px. Быстрым движением до двух раз больше
const born = Date.now() % 1e9; // страница началась заново: телевизор считает поворот с нуля
let quiet = null, count = 0, yaw = 0, pitch = 0;
const hands = new Hands(g => {
  if (g.t === 'look') { const k = g.back ? 1 : 1 + Math.min(1, g.speed / 1.4); yaw += g.dx * TURN * k; pitch += g.dy * TILT * (g.back ? -1 : 1); return; }
  Phone.send({ ...state(), e: g.e, n: ++count }); told = JSON.stringify(state()); toldAt = now(); // сразу, не дожидаясь подъёма пальца
  Phone.vibrate(16); if (!hands.scheme.does) return; said.textContent = WORDS[g.e]; $('right').classList.add('said'); clearTimeout(quiet); quiet = setTimeout(() => { said.textContent = ''; $('right').classList.remove('said'); }, 450);
});
hands.zone = zone;
function show() {
  for (const el of keys) el.classList.toggle('on', [...hands.fingers.values()].some(f => f.thumb?.on && f.thumb.zone === el.dataset.do));
  $('left').classList.toggle('on', hands.over('left')); $('right').classList.toggle('on', hands.over('right'));
  const on = hands.walker !== null, s = hands.stick; track.classList.toggle('on', on); if (!on) return;
  track.style.transform = `translate(${s.cx}px, ${s.cy}px)`; track.firstElementChild.style.transform = `translate(${s.kx * 60}px, ${s.ky * 60}px)`;
}
const grab = e => { try { stage.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ } hands.down(e.pointerId, ...at(e), now()); };
stage.addEventListener('pointerdown', e => { if (!d || e.button > 0) return; if (inPick(...at(e))) { skip.add(e.pointerId); return; } grab(e); show(); tell(true); });
stage.addEventListener('pointermove', e => {
  if (!d || skip.has(e.pointerId)) return;
  if (!hands.fingers.has(e.pointerId)) { if (!(e.buttons & 1)) return; grab(e); } // палец лежал ещё с отсчёта или паузы
  const list = e.getCoalescedEvents?.() ?? []; for (const p of list.length ? list : [e]) hands.move(e.pointerId, ...at(p), now());
  show(); tell();
});
const skip = new Set(); // пальцы, которые легли на выбор управления
function lift(e) { if (skip.delete(e.pointerId)) { if (e.type === 'pointerup' && inPick(...at(e))) { drop(); Phone.vibrate(16); Phone.send({ scheme: (SCHEMES.indexOf(hands.scheme) + 1) % SCHEMES.length }); } return; } const f = e.type === 'pointerup' ? hands.up(e.pointerId, ...at(e), now()) : hands.cancel(e.pointerId); if (!f) return; show(); tell(true); }
for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, lift);
function drop() { for (const id of [...hands.fingers.keys()]) lift({ pointerId: id, type: 'pointercancel' }); }
addEventListener('resize', () => { if (!d || [innerWidth, innerHeight].join() === size) return; drop(); layout(); });
document.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // иначе iPhone включает лупу, двойной тап и «назад» у края
// Палец, про который браузер забыл сказать «поднят»: на экране пусто, а он ещё числится
let touching = 0; for (const name of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(name, e => { touching = e.touches.length; if (!touching) setTimeout(() => { if (!touching) drop(); }, 60); }, { passive: true, capture: true });
for (const name of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(name, e => e.preventDefault());

/* ---------- что уходит на телевизор ---------- */
// v: бег [вправо, вниз], r: правый палец лежит, c: сколько всего повернули камеру, в тысячных радиана. Это состояние: пропадёт одно сообщение, следующее всё исправит.
// Не чаще 60 раз в секунду, свайпы сразу
let toldAt = -1e9, told = '', later = null;
const state = () => ({ v: hands.run, r: hands.held ? 1 : 0, c: [Math.round(yaw * 1000), Math.round(pitch * 1000)], b: born });
function tell(hurry) {
  clearTimeout(later); later = null; const wait = toldAt + 15 - now(); if (hurry !== true && wait > 0) { later = setTimeout(tell, wait); return; }
  if (hands.fingers.size) later = setTimeout(() => { told = ''; tell(true); }, 300); // палец лежит и молчит: телевизор должен знать, что телефон жив
  const s = state(), json = JSON.stringify(s); if (json === told) return; told = json; toldAt = now(); Phone.send(s);
}
Phone.on('data', next => { if (!next) return; const old = d; d = next; if (!old || old.scheme !== d.scheme) { drop(); choose(); } else stage.style.setProperty('--c', d.color); });
