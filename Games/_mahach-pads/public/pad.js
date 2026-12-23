// Пульт на телефоне: две половины, ни одной кнопки. Что показать, присылает телевизор, что делают пальцы, понимает gestures.js.
// Где именно лежит палец, неважно: половина вся рабочая, до самого края.
import { Slider, Strokes, TUNE, shape } from './gestures.js';
import { MARKS, big, step } from './marks.js';

const $ = id => document.getElementById(id), stage = $('stage'), left = $('left'), right = $('right'), knob = $('slider'), said = $('said'), ink = $('ink'), c = ink.getContext('2d');
const tune = { ...TUNE }, slider = new Slider(tune), fingers = new Map(); // палец → { side, strokes, path, x, y }
let d = null, W = 0, H = 0, turned = false, walker = null, color = '#ff9a3d';

const sequence = () => `<span class="seq">${d.seq.map((dir, i) => `<span class="${i < d.at ? 'done' : i === d.at ? 'now' : ''}">${step(dir)}</span>`).join('')}</span>`;
const picture = mark => mark === 'seq' ? sequence() : MARKS[mark](mark === 'swipe' ? d.right?.dim : undefined);
const WORDS = { up: 'Апперкот', down: 'Нога', left: 'Хук', right: 'Прямой' };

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
  if (d) say({ hi: [W, H] });
}
const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];
const say = m => Phone.send(m), once = (el, key, make) => { if (el.dataset.key !== key) { el.dataset.key = key; make(); } };
function card(el, { mark, title = '', text = '', state = '' } = {}) {
  if (!text && title && d.kind === 'fight' && (d.left?.text || d.right?.text)) text = '\u00a0'; // пояснение есть у соседней половины: слова должны стоять на одной линии
  el.className = `card ${state} ${el.classList.contains('said') ? 'said' : ''}`; if (fingersOn(el)) el.classList.add('on'); if (el === right && d.block === 'hold' && [...fingers.values()].some(f => f.strokes?.held)) el.classList.add('guard');
  once(el, JSON.stringify([mark, d.seq, d.at, d.right?.dim, title, text]), () => { el.children[0].innerHTML = mark ? picture(mark) : ''; el.children[0].hidden = !mark; el.children[1].textContent = title; el.children[1].hidden = !title; el.children[2].textContent = text; el.children[2].hidden = !text; });
}
const fingersOn = el => [...fingers.values()].some(f => (f.side === 'left' ? left : right) === el);
Phone.on('data', next => {
  if (!next) return;
  const fresh = !d; if (d?.kind !== next.kind) drop();
  d = next; color = d.color ?? color; Object.assign(tune, d.tune); stage.classList.toggle('whole', d.kind !== 'fight');
  if (fresh) layout(); stage.style.setProperty('--c', color);
  card(left, d.left); card(right, d.right); header();
});
addEventListener('resize', () => { drop(); layout(); if (d) header(); });

/* ---------- ответ пальцу ---------- */
let quiet = null;
const flash = el => el.animate([{ backgroundColor: color }, {}], { duration: 260, easing: 'ease-out' });
function answer(mark, word, el = right) {
  const r = { x: el.offsetLeft + el.offsetWidth / 2, y: el.offsetTop + el.offsetHeight / 2 };
  said.style.left = `${r.x}px`; said.style.top = `${r.y}px`; said.children[0].innerHTML = mark; said.children[1].textContent = word;
  el.classList.add('said'); clearTimeout(quiet); quiet = setTimeout(() => el.classList.remove('said'), 520); // подпись ждёт, пока ответ погаснет
  said.getAnimations().forEach(a => a.cancel()); said.animate([{ opacity: 1, scale: .8 }, { opacity: 1, scale: 1, offset: .25 }, { opacity: 1, offset: .6 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' });
}

/* ---------- пальцы ---------- */
const now = () => performance.now(); // у событий на старых iPhone своё время, ему нельзя верить
let leftUp = -1e9, rightUp = -1e9; // когда каждый палец смахнул вверх
function both(t) { if (d.super !== 'both' || Math.abs(leftUp - rightUp) > 320) return; leftUp = rightUp = -1e9; say({ u: 1 }); answer(big.up(), 'Супер!'); Phone.vibrate([30, 40, 90]); }
function boxed(f) { f.boxed = true; if (d.super !== 'box') return; say({ b: 1 }); answer(big.square(), 'Супер!'); Phone.vibrate([30, 40, 90]); }
function heard(m, f) {
  if (m.t === 'swipe') {
    if (m.back) { if (d.seq) say({ s: m.dir, back: 1 }); return; } // палец вернулся: это не удар. Но в комбинации могла быть нужна именно эта стрелка, решит экран
    const dull = d.right?.dim?.includes(m.dir), drawing = d.super === 'box';
    say({ s: m.dir, a: Math.round(m.angle * 100) / 100, ms: m.ms }); Phone.vibrate(dull ? [12, 40, 12] : 16); if (!dull && !(drawing && m.n > 1)) flash(right);
    if (!drawing) answer(d.slash ? big.line(m.angle) : big.arrow(m.dir), d.kind !== 'fight' || d.slash || d.seq ? '' : dull ? 'Слабо' : WORDS[m.dir]);
    f.lit = now(); if (m.dir === 'up') { rightUp = performance.now(); both(); }
  }
  if (m.t === 'tap') {
    say({ t: 1 });
    if (d.jab) { answer(big.tap(), 'Быстрый'); flash(right); Phone.vibrate(12); } else if (d.block === 'tap' || d.kind !== 'fight') { flash(right); Phone.vibrate(16); }
  }
  if (m.t === 'hold') { say({ h: m.on ? 1 : 0 }); if (d.block === 'hold') { right.classList.toggle('guard', m.on); if (m.on) Phone.vibrate(16); } }
  if (m.t === 'box' && !f.boxed) boxed(f);
}
// Ведёт тот палец левой половины, который двигается. Ладонь или край руки, что легли рядом, ходьбу не сбивают
function lead(id, x, y) { const old = fingers.get(walker); if (old) old.from = [old.x, old.y]; walker = id; slider.down(x, y, now()); Phone.vibrate(8); }
stage.addEventListener('pointerdown', e => {
  if (!d || e.button > 0 || d.kind === 'wait') return;
  const [x, y] = at(e), side = d.kind === 'fight' && x < W / 2 ? 'left' : 'right', f = { side, x, y, from: [x, y], path: [[x, y, now()]] };
  try { stage.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ }
  fingers.set(e.pointerId, f); (side === 'left' ? left : right).classList.add('on');
  if (side === 'left') { if (walker === null) lead(e.pointerId, x, y); }
  else if (d.kind === 'draw') f.sent = 0;
  else { f.whole = [[x, y]]; f.strokes = new Strokes({ ...tune, tap: d.kind === 'menu' ? 700 : tune.tap }, m => heard(m, f)); f.strokes.down(x, y, now()); }
  tell();
});
stage.addEventListener('pointermove', e => {
  const f = fingers.get(e.pointerId); if (!f) return;
  const list = e.getCoalescedEvents?.() ?? []; // быстрый палец: браузер склеил несколько точек в одно событие
  for (const p of list.length ? list : [e]) {
    const [x, y] = at(p), t = now(); f.x = x; f.y = y; f.path.push([x, y, t]);
    if (f.strokes) { f.strokes.move(x, y, t); if (d.super === 'box' && f.whole.length < 600) f.whole.push([x, y]); }
    else if (f.side === 'left' && e.pointerId !== walker) { if (Math.hypot(x - f.from[0], y - f.from[1]) > 10) { lead(e.pointerId, ...f.from); slider.move(x, y, t); } }
    else if (e.pointerId === walker) {
      const was = slider.v; slider.move(x, y, t);
      if (was && slider.v && Math.sign(was) !== Math.sign(slider.v) || Math.abs(slider.v) === 1 && Math.abs(was) < 1) Phone.vibrate(8); // прошёл середину или упёрся в край
      const o = f.path.findLast(q => t - q[2] > 200) ?? f.path[0]; // тем же пальцем вверх: половина жеста «оба вверх»
      if (o[1] - y > 44 && o[1] - y > 1.4 * Math.abs(x - o[0]) && performance.now() - leftUp > 400) { leftUp = performance.now(); both(); }
    }
  }
  if (d.kind !== 'draw') while (f.path.length > 2 && now() - f.path[0][2] > 420) f.path.shift();
  tell();
});
function lift(e) {
  const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId);
  const [x, y] = e.type === 'pointerup' ? at(e) : [f.x, f.y];
  if (f.strokes) { if (e.type === 'pointerup') { f.strokes.up(x, y, now()); if (d.super === 'box' && !f.boxed && shape(f.whole) === 'square') boxed(f); } else f.strokes.cancel(); } // кривой квадрат узнаём по всему росчерку
  else if (e.pointerId === walker) { walker = null; const dash = slider.up(x, y, now()); if (dash && e.type === 'pointerup' && d.dash) { say({ d: dash }); flash(left); Phone.vibrate(24); } const rest = [...fingers].findLast(([, q]) => q.side === 'left'); if (rest) lead(rest[0], rest[1].x, rest[1].y); }
  else if (d.kind === 'draw') { draw(f, true); f.gone = performance.now(); ghosts.push(f); }
  if (f.side === 'right' && d.kind !== 'draw') { f.gone = performance.now(); ghosts.push(f); }
  const el = f.side === 'left' ? left : right; if (!fingersOn(el)) el.classList.remove('on', 'guard');
  tell(true);
}
for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, lift);
function drop() { for (const id of [...fingers.keys()]) lift({ pointerId: id, type: 'pointercancel' }); }
document.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // иначе iPhone включает лупу, двойной тап и «назад» у края
// Палец, про который браузер забыл сказать «поднят»: на экране пусто, а он ещё числится
for (const name of ['touchend', 'touchcancel']) document.addEventListener(name, e => { if (!e.touches.length) setTimeout(() => { if (!touching) drop(); }, 60); }, { passive: true });
let touching = 0; for (const name of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(name, e => { touching = e.touches.length; }, { passive: true, capture: true });
for (const name of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(name, e => e.preventDefault());

/* ---------- что уходит на телевизор ---------- */
// Ползунок и места пальцев: последнее важнее всего, поэтому не чаще 30 раз в секунду. Удары уходят сразу, отдельно.
let toldAt = -1e9, told = '', later = null;
const share = f => [Math.round(f.x / W * 1000), Math.round(f.y / H * 1000)];
function tell(now) {
  clearTimeout(later); later = null; const live = walker !== null || fingers.size;
  const wait = toldAt + 32 - performance.now(); if (!now && wait > 0) { later = setTimeout(tell, wait); return; }
  const l = walker === null ? 0 : fingers.get(walker), r = [...fingers.values()].findLast(f => f.side === 'right') ?? 0;
  if (r && d.kind === 'draw') draw(r);
  const m = { v: Math.round(slider.v * 100) / 100, l: l ? [...share(l), Math.round(slider.c / W * 1000)] : 0, r: r ? share(r) : 0 }, json = JSON.stringify(m);
  if (live) later = setTimeout(() => { told = ''; tell(); }, 300); // палец лежит и молчит: экран должен знать, что телефон жив
  if (json === told) return; told = json; toldAt = performance.now(); say(m);
}
// Рисунок уходит кусками, в долях высоты экрана: так он не растянется
function draw(f, end) { const part = f.path.slice(f.sent); if (!part.length && !end) return; say({ g: part.map(([x, y]) => [Math.round(x / H * 1000), Math.round(y / H * 1000)]), start: !f.sent, ...(end && { end: 1, is: shape(f.path) }) }); f.sent = f.path.length; }

/* ---------- кадр ---------- */
const ghosts = []; // следы поднятых пальцев гаснут
// След удара сужается к началу. Одна заливка, а не цепочка отрезков: иначе полупрозрачный след рвётся на бусины
function tail(path, now, width) {
  const p = path.filter(q => now - q[2] < 380), a = [], b = []; if (p.length < 2) return;
  p.forEach(([x, y, t], i) => { const [x0, y0] = p[Math.max(0, i - 1)], [x1, y1] = p[Math.min(p.length - 1, i + 1)], d = Math.hypot(x1 - x0, y1 - y0) || 1, w = width / 2 * (1 - (now - t) / 380); a.push([x - (y1 - y0) / d * w, y + (x1 - x0) / d * w]); b.unshift([x + (y1 - y0) / d * w, y - (x1 - x0) / d * w]); });
  const [x, y, t] = p.at(-1); c.beginPath(); [...a, ...b].forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); c.closePath(); c.fill(); c.beginPath(); c.arc(x, y, width / 2 * (1 - (now - t) / 380), 0, 7); c.fill();
}
function stroke(path, width) { c.lineCap = c.lineJoin = 'round'; c.lineWidth = width; c.beginPath(); path.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.stroke(); }
function frame(now) {
  requestAnimationFrame(frame); if (!d) return;
  for (const f of fingers.values()) f.strokes?.tick(now);
  const walk = walker === null ? null : fingers.get(walker); knob.classList.toggle('on', !!walk);
  if (walk) {
    // Капсула над кончиком пальца. У верхнего края экрана выше некуда, поэтому она прижимается к нему
    const x = Math.max(100, Math.min(W - 100, slider.c)), y = Math.max(36, slider.y - 78), way = slider.knob * 56;
    knob.style.transform = `translate(${x}px, ${y}px)`; knob.firstElementChild.style.transform = `translateX(${way}px)`; knob.classList.toggle('go', !!slider.v);
  }
  c.clearRect(0, 0, W, H);
  const light = right.classList.contains('ready') ? '#07080b' : '#f4f1ea';
  for (const f of [...fingers.values(), ...ghosts]) {
    const off = f.gone ? 1 - (now - f.gone) / (d.kind === 'draw' ? 700 : 260) : 1; if (off <= 0) { ghosts.splice(ghosts.indexOf(f), 1); continue; }
    if (f.side === 'left') { const g = c.createRadialGradient(f.x, f.y, 8, f.x, f.y, 62); g.addColorStop(0, color); g.addColorStop(1, 'transparent'); c.globalAlpha = .5; c.fillStyle = g; c.fillRect(f.x - 62, f.y - 62, 124, 124); continue; }
    const answered = d.super !== 'box' && now - (f.lit ?? -1e9) < 480; // ответ на экране: след бледнеет и не спорит с ним
    c.globalAlpha = off * (answered ? .25 : 1); c.strokeStyle = c.fillStyle = d.kind === 'draw' || answered ? color : light;
    if (d.kind === 'draw') stroke(f.path, 18); else if (d.super === 'box' && f.whole) stroke(f.whole, 14); else tail(f.path, now, 26);
    if (!f.gone && !answered) { c.globalAlpha = .9; c.strokeStyle = d.kind === 'draw' ? color : light; c.lineWidth = 4; c.beginPath(); c.arc(f.x, f.y, 34, 0, 7); c.stroke(); }
  }
  c.globalAlpha = 1;
}
requestAnimationFrame(frame);

/* ---------- только для стенда: листать упражнения прямо с телефона ---------- */
// Стрелки встают в шапку «Пульта», чтобы на самом пульте ничего лишнего не было
function header() {
  try {
    const doc = parent.document, bar = doc.getElementById('header'); let nav = doc.getElementById('pads-nav');
    if (!nav) {
      nav = doc.createElement('nav'); nav.id = 'pads-nav'; nav.style.cssText = 'flex:none;margin-left:auto;display:flex;align-items:center;font-weight:700;font-size:17px';
      nav.innerHTML = '<button type="button" data-n="-1" aria-label="Прошлое" style="width:52px;height:44px;font-size:30px;line-height:1">‹</button><span style="text-align:center;white-space:nowrap"></span><button type="button" data-n="1" aria-label="Следующее" style="width:52px;height:44px;font-size:30px;line-height:1">›</button>';
      bar.insertBefore(nav, doc.getElementById('open'));
    }
    nav.onclick = e => { const n = Number(e.target.closest?.('button')?.dataset.n); if (n) say({ n }); };
    const wide = bar.clientWidth > 520; nav.children[1].textContent = wide ? `${d.n}. ${d.name}` : d.n; nav.children[1].style.minWidth = wide ? '116px' : '24px'; addEventListener('pagehide', () => nav.remove(), { once: true });
  } catch { /* открыли отдельно от «Пульта» */ }
}
