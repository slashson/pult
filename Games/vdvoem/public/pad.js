// Пульт из двух половин: слева ходьба в любую сторону, справа свайпы, как во «Вжухе» и «Махаче». Справа палец лёг и лежит: способность деда, чих или зуб.
// Что делают пальцы, понимает gestures.js. Чих: палец лежит и целится, метку держит наклон телефона (naklon.js).
import { Crank, FEEL, Feel, Hand, Pump, Walk } from './gestures.js';
import { poke, slip } from './fate.js';
import { makeTapayTel } from './tapay-tel.js';

let lean = null; import('./naklon.js').then(m => { lean = m.makeNaklon({ turned: () => turned }); }).catch(e => console.warn('наклон не загрузился, метку держать не нужно:', e));

const $ = id => document.getElementById(id), stage = $('stage'), left = $('left'), right = $('right'), knob = $('slider'), said = $('said'), hints = $('hints'), swap = $('swap'), cam = $('cam'), camset = $('camset'), walkWord = left.querySelector('h2');
const now = () => performance.now(); // у событий на старых iPhone своё время, ему нельзя верить
let d = null, W = 0, H = 0, turned = false, size = '', edges = [0, 0, 0];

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
  const w = innerWidth, h = innerHeight, [r, b, l] = insets(); edges = h > w ? [b, l, 0] : [r, b, l]; size = [w, h].join(); turned = h > w; [W, H] = turned ? [h, w] : [w, h];
  const [T, R, B, L] = turned ? [r, b, l, 0] : [0, r, b, l], edge = v => `${Math.max(12, v)}px`;
  stage.classList.toggle('low', H < 300); stage.classList.toggle('narrow', W < 660); // низкий экран: сверху строка браузера, кнопка «Сменить деда» иначе ложится на первую подсказку
  stage.style.cssText = `width:${W}px;height:${H}px;transform:${turned ? `translateX(${w}px) rotate(90deg)` : 'none'};--t:${edge(T)};--r:${edge(R)};--b:${edge(B)};--l:${edge(L)};--c:${d.color}`;
}
const at = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

/* ---------- пальцы ---------- */
const born = Date.now() % 1e9; // страница началась заново: телевизор не спутает номера нажатий
const fingers = new Map(), WORD = { up: 'Прыжок', tap: 'Прыжок', down: 'Вниз', drop: 'Забрал зуб', haul: 'Тяну' }; // палец: { side, walk, strokes, x, y, from }
const YAW = .0095, SIGHT = [.0085, .0075]; // радиан на px: YAW, пока зуб за что-то держится, SIGHT, когда целится, вбок и вверх-вниз. Обычную камеру ведёт feel (gestures.js)
const feel = new Feel(); let fed = 0, way = [0, 0]; // way: сколько палец прошёл с прошлого раза, fed: когда это было. По ним видно скорость
let yaw = 0, tilt = 0, spun = 0, clicks = 0, count = 0, walker = null, brink = false; // walker: какой палец ведёт деда
// Рука, которая держит способность: лежащий палец важнее того, что только коснулся
const hand = () => { let best = null; for (const { strokes: q, palm } of fingers.values()) if (q?.use && !palm && (!best || q.use > best.use)) best = q; return best; };
const hauls = () => [...fingers.values()].some(f => f.strokes?.pull && !f.palm), able = () => { const h = hand(), on = h?.use === 2; return { u: h?.use ?? 0, d: hauls() ? 1 : 0, a: on && nosed() && lean?.on ? lean.read() || 0 : 0, g: lean?.on ? 1 : 0 }; };
const nosed = () => d.who === 1; // бородатый: палец справа это чих, у седого зуб
const hits = (el, x, y, more = 6) => x > el.offsetLeft - more && x < el.offsetLeft + el.offsetWidth + more && y > el.offsetTop - more && y < el.offsetTop + el.offsetHeight + more;
// Что можно прямо сейчас. На телевизор смотрят, а сюда заглядывают один раз
const HINTS = { bar: ['Наклоняй телефон', 'Веди палец: целься', 'Отпусти: чих!'], aim: ['Веди палец: целься', 'Отпусти: бросок'] }, SKILL = ['● Держи палец: зуб', '● Держи палец: чих'];
// Зуб за что-то держится: что теперь делает этот же палец. Видно и под пальцем, а когда всё уже получалось, тише
const GRIP = { pull: ['Забрать зуб', 'Тянуть к себе'], hang: ['Отпустить', 'Подтянуться'] }, /* bare: висит на стрелке часов, подтягиваться некуда */ ARROW = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"><path d="M24 42V8M8 23 24 7l16 16"/></svg>', grip = () => GRIP[d?.busy] ? d.busy : null;
// Застрял у преграды (uroki.js): вместо общего списка один крупный жест, кружок это палец. [какая половина, что получится, что сделать]
const LESSON = { walk: ['left', 'Иди', 'Веди палец куда нужно'], push: ['left', 'Толкай', 'Упрись и иди дальше'], both: ['left', 'Вдвоём', 'Упритесь рядом и толкайте'], look: ['right', 'Оглядись', 'Веди палец вбок'], jump: ['right', 'Прыжок', 'Смахни вверх'], double: ['right', 'Ещё выше', 'В прыжке вверх ещё раз'], crawl: ['right', 'Пролезь', 'Смахни вниз и держи'], slam: ['right', 'Удар вниз', 'Прыгни и смахни вниз'], lie: ['right', '', 'Положи палец и держи'] };
function teach() {
  const e = !grip() && !HINTS[d.busy] && !d.seat && LESSON[d.lesson] ? d.lesson : null, [side, title, text] = LESSON[e] ?? [];
  for (const [name, card] of [['left', left], ['right', right]]) { const on = side === name, tip = card.querySelector('.tip'); card.classList.toggle('lesson', on); tip.innerHTML = on ? `<div class="show ${e}">${{ walk: '', lie: '', look: ARROW.replace(/ d="[^"]*"/, ' d="M6 24h36M15 14 5 24l10 10M33 14l10 10-10 10"') }[e] ?? ARROW}<b></b></div><h2>${title || ['Золотой зуб', 'Чих'][d.who]}</h2><p>${text}</p>` : ''; }
}
// Держится за вещь (tochki.js): посередине крупно, что делает палец, ниже как отпустить. Видно и под пальцем
const SEAT = { vorot: ['Крути по кругу', 'Отойти', 'Веди палец'], kachalka: ['Качай вниз', 'Оглядеться', 'Веди палец вбок'] }, RING = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M40 14a19 19 0 1 0 3 12M42 4v11H31"/></svg>', walkText = left.querySelector('p');
function hold() {
  const s = SEAT[d.seat]; stage.classList.toggle('seat', !!s); walkText.textContent = s?.[2] ?? 'Палец куда угодно и веди'; if (!s) return false;
  walkWord.textContent = s[1]; right.classList.remove('nose', 'grip'); hints.classList.remove('quiet'); hints.innerHTML = `<div class="show ${d.seat}">${d.seat === 'vorot' ? RING : ARROW}<b></b></div><h2>${s[0]}</h2><p class="hop">↑ Спрыгнуть</p>`; return true;
}
// Слова механик карты длиннее обычных. Заехали под кнопки сверху или не влезли: эта половина пишет мельче и ниже кнопок
function fit() {
  for (const [card, el, b] of [[left, left.querySelector('i'), cam], [right, hints, swap]]) {
    card.classList.remove('tight'); if (!d?.say || d.seat || grip() || !el.offsetHeight) continue;
    if (el.offsetTop < b.offsetTop + b.offsetHeight + 4 || el === hints && (stage.scrollHeight > stage.clientHeight || [...el.children].some(p => p.offsetHeight > 2.5 * parseFloat(getComputedStyle(p).fontSize)))) card.classList.add('tight');
  }
}
document.fonts?.ready.then(fit);
function hint() {
  if (hold()) return; stage.classList.toggle('spot', !!d.spot);
  right.classList.toggle('grip', !!grip()); hints.classList.toggle('quiet', !!grip() && d.known > 1); if (grip()) { right.classList.remove('nose'); walkWord.textContent = d.busy === 'hang' ? 'Качаться' : 'Ходить'; const [tap, haul] = GRIP[d.busy]; hints.innerHTML = `<p class="hop">↑ Отпустить и прыгнуть</p><p class="way tap"><b></b>${tap}</p>${d.bare ? '' : `<p class="way down">${haul}${ARROW}</p>`}`; return; }
  const list = HINTS[d.busy]?.slice(d.busy === 'bar' && !lean?.on ? 1 : 0) ?? ['↑ Прыжок', '↔ Камера', '↓ Присесть', SKILL[d.who]].filter(Boolean); if (d.say?.right && !HINTS[d.busy]) list.splice(0, 9, ...d.spot ? [''] : [], ...[d.say.right].flat()); /* слова механики карты (mehaniki.js) вместо обычных */ if (d.spot && !HINTS[d.busy]) list[0] = `● ${d.say?.tap ?? 'Тапни: взяться'}`; hints.replaceChildren(...list.map(text => Object.assign(document.createElement('p'), { textContent: text, className: 'top' }))); right.classList.toggle('nose', !!HINTS[d.busy]); walkWord.textContent = d.say?.left ?? 'Ходить';
}
const over = side => [...fingers.values()].some(f => f.side === side && !f.palm), go = () => fingers.get(walker)?.walk.run ?? [0, 0];
function act(e) {
  Phone.send({ ...state(), e, n: ++count }); told = JSON.stringify(state()); toldAt = now(); Phone.vibrate(16); // свайп уходит сразу
  said.textContent = d.seat ? e === 'up' ? 'Спрыгнул' : '' : e === 'tap' && d.spot ? d.say?.tap ?? 'Взялся' : d.busy === 'hang' && { drop: 'Отпустил', haul: 'Выше' }[e] || WORD[e]; said.getAnimations().forEach(a => a.cancel()); said.animate([{ opacity: 1 }, { opacity: 1, offset: .6 }, { opacity: 0 }], 420).onfinish = () => right.classList.remove('said'); right.classList.add('said');
}
function heard(m, f) {
  if (f.palm) return; if (m.t === 'act') { act(m.e); return; }
  if (m.t === 'turn') { feel.start(); fed = now(); Phone.vibrate(6); right.classList.add('turn'); return; } if (m.t === 'use') { lean?.center(); Phone.vibrate(14); show(); tell(true); return; }
  if (m.t === 'quit') { Phone.send({ ...state(), e: 'quit', n: ++count }); told = ''; toldAt = now(); show(); return; } // палец просто отдыхал: способность убираем молча
  if (m.t === 'spin') { spun += m.d; if (Math.trunc(spun / .785) !== clicks) { clicks = Math.trunc(spun / .785); Phone.vibrate(5); } return; }
  if (m.t !== 'look') return;
  if (m.sight || grip()) { yaw += m.dx * (m.sight ? SIGHT[0] : YAW); if (m.sight) tilt -= m.dy * SIGHT[1]; } else { way[0] += m.dx; way[1] += m.dy; } // шлём всю сумму поворотов: пропадёт одно сообщение, следующее всё исправит
}
// Несколько точек одного события это один шаг пальца
function sweep() { if (!way[0] && !way[1]) return; const t = now(), [a, b] = feel.move(...way, t - fed); fed = t; way = [0, 0]; yaw += a; tilt -= b; }
function lead(id) { const old = fingers.get(walker); if (old) old.from = [old.x, old.y]; walker = id; brink = false; Phone.vibrate(8); }
// fresh: палец лёг сейчас. Лежал ещё с отсчёта или паузы: ходить и крутить камеру можно, а способность пусть подождёт нового касания
function grab(e, fresh = true) {
  const [x, y] = at(e), lying = fingers.get(walker), side = camset.classList.contains('open') || fresh && hits(cam, x, y) ? 'cam' : fresh && !tel && hits(swap, x, y) ? 'swap' : x < W / 2 && !(lying && x > W * .42 && x - lying.x > 80) ? 'left' : 'right', f = { side, x, y, from: [x, y], palm: false, t0: now(), moved: false }; // левый лежит далеко, а этот лёг чуть левее середины: всё равно правый
  try { stage.setPointerCapture(e.pointerId); } catch { /* палец уже ушёл */ } fingers.set(e.pointerId, f); if (tel && !camset.classList.contains('open') && (tel.full || side === 'right')) { f.side = 'own'; mech('down', e.pointerId, ...spot(x, y)); return f; } if (side === 'swap' || side === 'cam') return f; if (side === 'right') feel.stop();
  if (side === 'left') { f.walk = new Walk(x, y); if (walker === null) lead(e.pointerId); return f; }
  for (const q of fingers.values()) if (q !== f && q.side === 'right' && !q.palm && Math.max(q.x, f.x) >= W - 70) { const p = q.x > f.x ? q : f; if (p.strokes?.use !== 2) p.palm = true; } // два пальца справа, и один у самого края: это ладонь. Кроме того, который уже держит способность
  if (SEAT[d.seat]) { f.strokes = seated(f); f.strokes.down(x, y, now()); return f; }
  f.strokes = new Hand(m => heard(m, f), { holds: () => !!grip(), free: fresh && x < W - Math.max(40, edges[0] + 14) }); f.strokes.down(x, y, now()); return f; // у самого края лежит ладонь, а не палец
}
const seated = f => new { vorot: Crank, kachalka: Pump }[d.seat](m => heard(m, f));
// Взялся за вещь или отпустил, а палец справа ещё лежит. Взялся: он сразу крутит или качает. Отпустил: до подъёма ничего не значит, иначе конец свайпа стал бы вторым прыжком
function reseat() { for (const f of fingers.values()) if (f.strokes) { f.strokes.cancel(); if (SEAT[d.seat]) { f.strokes = seated(f); f.strokes.down(f.x, f.y, now()); } else f.palm = true; } }
// Свой жест механики карты (mehaniki.js): она назвала файл, и касания справа, а с full и слева, уходят в него. Ошибся: выключаем, пульт снова обычный
const words = s => s && [s.right, s.left, s.tap].join('|'); let tel = null, asked = null; const files = new Map(), broken = new Set(), outbox = [], box = $('own'), spot = (x, y) => [x - box.offsetLeft, y - box.offsetTop]; // tel: { name, full, me }, asked: какой файл нужен сейчас, outbox: что он просил отправить, уходит раз в кадр
function mech(what, ...args) { const { me, name } = tel ?? {}; if (!me?.[what]) return; try { me[what](...args); } catch (e) { console.error(`жест «${name}» выключен:`, e); broken.add(name); shut(); } }
// Палец уже лежал. Справа: сразу рисует. Слева, а теперь занят весь экран: до подъёма ничего не значит. Закрылось: то же
function shut() { if (!tel) return; const { me } = tel; tel = null; try { me.close?.(); } catch { /* он и так уходит */ } box.replaceChildren(); outbox.length = 0; stage.classList.remove('own', 'full'); for (const f of fingers.values()) if (f.side === 'own') { f.side = 'idle'; f.strokes = null; } show(); }
function open(name, full, mod) {
  shut(); stage.classList.add('own'); stage.classList.toggle('full', full); camset.classList.remove('open');
  try { tel = { name, full, me: mod.makeTel(box, { send: x => { if (tel?.name === name) outbox.push(x); }, buzz: ms => Phone.vibrate(ms) }) ?? {} }; } catch (e) { console.error(`жест «${name}» не открылся:`, e); broken.add(name); stage.classList.remove('own', 'full'); box.replaceChildren(); return; }
  mech('size', box.clientWidth, box.clientHeight); mech('data', d.say?.own ?? null, d.color); Phone.vibrate(16);
  for (const [id, f] of fingers) { if (f.side === 'left' && full) { if (id === walker) walker = null; f.side = 'idle'; } else if (f.side === 'right') { f.strokes?.cancel(); f.strokes = null; f.side = f.palm ? 'idle' : 'own'; if (f.side === 'own') mech('down', id, ...spot(f.x, f.y)); } } show(); tell(true);
}
function follow(old) {
  const s = d.say, name = !dead() && !d.seat && /^[\w-]+$/.test(s?.pad ?? '') && !broken.has(s.pad) ? s.pad : null, full = !!s?.full; asked = name; if (!name) { shut(); return; }
  if (tel?.name === name && tel.full === full) { if (JSON.stringify(old?.say?.own) !== JSON.stringify(s.own) || old?.color !== d.color) mech('data', s.own ?? null, d.color); return; }
  if (!files.has(name)) files.set(name, import(`./${name}.js`)); files.get(name).then(mod => { if (asked === name && !(tel?.name === name && tel.full === !!d.say?.full)) open(name, !!d.say?.full, mod); }, e => { console.error(`жест «${name}» не загрузился:`, e); broken.add(name); shut(); });
}
function show() {
  left.classList.toggle('on', over('left')); right.classList.toggle('on', over('right')); right.classList.toggle('turn', [...fingers.values()].some(f => f.strokes?.turning)); right.classList.toggle('held', hand()?.use === 2 || hauls()); swap.classList.toggle('down', over('swap')); cam.classList.toggle('down', over('cam') && !camset.classList.contains('open'));
  const f = fingers.get(walker); knob.classList.toggle('on', !!f); if (!f) return; const k = f.walk, full = Math.hypot(k.kx, k.ky) >= 1;
  if (full && !brink) Phone.vibrate(8); brink = full; knob.style.transform = `translate(${k.x}px, ${k.y}px)`; knob.firstElementChild.style.transform = `translate(${k.kx * 52}px, ${k.ky * 52}px)`; knob.classList.toggle('go', !!(k.run[0] || k.run[1]));
}
// Камера у каждого своя: [сама, стоит, крутит]. Помнит телевизор, по имени
const CAM = [['Поворачивает', ['Сама', 'Чуть-чуть', 'Только палец'], [2, 1, 0]], ['Стоит', ['Ближе', 'Обычно', 'Дальше'], [0, 1, 2]], ['Под пальцем', ['Медленно', 'Обычно', 'Быстро'], [0, 1, 2]]], mine = () => Array.isArray(d?.cam) ? d.cam : [2, 1, 1]; let picked = -1e9; // когда выбрал сам
function options() { const now_ = mine(); feel.speed = FEEL.speeds[now_[2]] ?? 1; camset.innerHTML = CAM.map(([title, words, set], i) => `<div><h3>${title}</h3>${words.map((w, k) => `<b data-i="${i}" data-k="${set[k]}"${set[k] === now_[i] ? ' class="on"' : ''}>${w}</b>`).join('')}</div>`).join('') + '<p>Коснись мимо, чтобы закрыть</p>'; }
function choose(x, y) {
  const open = camset.classList.contains('open'); if (!open) { if (hits(cam, x, y, 20)) { options(); camset.classList.add('open'); Phone.vibrate(16); } return; }
  const b = [...camset.querySelectorAll('b')].find(b => { let l = x, t = y; for (let e = b; e && e !== stage; e = e.offsetParent) { l -= e.offsetLeft; t -= e.offsetTop; } return l > -5 && l < b.offsetWidth + 5 && t > -5 && t < b.offsetHeight + 5; }); if (!b) { camset.classList.remove('open'); return; }
  const next = [...mine()]; next[+b.dataset.i] = +b.dataset.k; d.cam = next; picked = now(); options(); Phone.vibrate(16); Phone.send({ ...state(), cam: next, n: ++count }); told = ''; toldAt = now();
}
// Погиб: весь экран одна кнопка. Каждый новый палец это касание, водить не нужно. Сколько собрано, телефон считает сам по правилам fate.js: ответа телевизора палец не ждёт
const dead = () => d?.taps != null, word = makeTapayTel($('soul')); // слово «ТАПАЙ!»: tapay-tel.js
let own = { taps: 0, since: 0, count: 0 }; function thump(e) { poke(own); Phone.send({ ...state(), e: 'tap', n: ++count }); told = JSON.stringify(state()); toldAt = now(); Phone.vibrate(18); word.tap(...at(e), own); }
stage.addEventListener('pointerdown', e => { if (!d || e.button > 0) return; if (dead()) { thump(e); return; } grab(e); show(); tell(true); });
stage.addEventListener('pointermove', e => {
  if (!d || dead()) return; const id = e.pointerId, f = fingers.get(id) ?? (e.buttons & 1 ? grab(e, false) : null); if (!f) return; if (f.side === 'swap' || f.side === 'cam' || f.side === 'idle') { [f.x, f.y] = at(e); return; } // палец лежал ещё с отсчёта или паузы
  const list = e.getCoalescedEvents?.() ?? []; // быстрый палец: браузер склеил несколько точек в одно событие
  for (const p of list.length ? list : [e]) {
    const [x, y] = at(p), gone = Math.hypot(x - f.from[0], y - f.from[1]); f.x = x; f.y = y; if (gone > 9) f.moved = true; if (f.side === 'own') { mech('move', id, ...spot(x, y)); continue; } if (f.strokes) { f.strokes.move(x, y, now()); continue; }
    if (f.from[0] < 40 && !f.awake && gone < 24) continue; // ладонь у края перекатилась: это ещё не шаг
    f.awake = true; f.walk.move(x, y); const w = fingers.get(walker);
    if (id !== walker && (!w || gone > 20 && Math.hypot(w.x - w.from[0], w.y - w.from[1]) <= 10)) lead(id); // ведёт тот, который двигается
  }
  sweep(); show(); tell();
});
function lift(e) {
  const id = e.pointerId, f = fingers.get(id); if (!f) return; const real = e.type === 'pointerup', [x, y] = real ? at(e) : [f.x, f.y];
  if (f.strokes) { const led = f.strokes.turning && !f.palm && !grip(), still = now() - fed; if (real) f.strokes.up(x, y, now()); else f.strokes.cancel(); sweep(); if (led && real) feel.lift(still); }
  if (f.side === 'left' && real && d.spot && now() - f.t0 < 260 && !f.moved) act('tap'); // рядом точка: взяться можно касанием в любом месте экрана
  if (f.side === 'own') mech('up', id, ...spot(x, y)); if (f.side === 'cam' && real) choose(x, y);
  if (f.side === 'swap' && real && hits(swap, x, y, 20)) { Phone.send({ ...state(), e: 'swap', n: ++count }); told = ''; toldAt = now(); Phone.vibrate(24); }
  fingers.delete(id); if (id === walker) { walker = null; const rest = [...fingers].find(([, q]) => q.side === 'left'); if (rest) lead(rest[0]); }
  show(); tell(true);
}
let drawn = now(); (function frame() { requestAnimationFrame(frame); const t = now(), dt = Math.min(.1, (t - drawn) / 1000); drawn = t; if (dead()) { if (slip(own, dt)) Phone.vibrate(10); word.draw(own, dt); } for (const f of fingers.values()) f.strokes?.tick(now()); if (tel) { mech('frame', dt); if (outbox.length && tel) { Phone.send({ ...state(), m: outbox.splice(0) }); told = JSON.stringify(state()); toldAt = t; } } if (feel.rolling) { yaw += feel.roll(dt * 1000); tell(); } if (d && lean?.on && nosed() && hand()?.use === 2) tell(); })();
for (const name of ['pointerup', 'pointercancel']) stage.addEventListener(name, lift);
function drop() { for (const id of [...fingers.keys()]) lift({ pointerId: id }); feel.stop(); }
addEventListener('resize', () => { if (!d || [innerWidth, innerHeight].join() === size) return; drop(); layout(); fit(); show(); if (tel) mech('size', box.clientWidth, box.clientHeight); });
document.addEventListener('touchstart', e => e.preventDefault(), { passive: false }); // иначе iPhone включает лупу, двойной тап и «назад» у края
// Палец, про который браузер забыл сказать «поднят»: на экране пусто, а он ещё числится
let touching = 0; for (const name of ['touchstart', 'touchend', 'touchcancel']) document.addEventListener(name, e => { touching = e.touches.length; if (!touching) setTimeout(() => { if (!touching) drop(); }, 60); }, { passive: true, capture: true });
for (const name of ['gesturestart', 'dblclick', 'selectstart']) document.addEventListener(name, e => e.preventDefault());

/* ---------- что уходит на телевизор ---------- */
// v: бег [вправо, вниз], c: держит присед, t: палец на камере, и сама она пока не двигается, u: палец справа 1 коснулся, 2 лежит, d: смахнул вниз, и палец ещё там, a: наклон, пока щекочет нос, g: наклон работает, q: сколько накрутил на вороте, в радианах с начала страницы. Это состояние: пропадёт одно сообщение, следующее всё исправит. Не чаще 60 раз в секунду, нажатия (e, n) сразу
let toldAt = -1e9, told = '', later = null;
const state = () => ({ v: go(), c: [...fingers.values()].some(f => f.strokes?.low) ? 1 : 0, ...[...fingers.values()].some(f => f.strokes?.turning && !f.palm) && { t: 1 }, ...able(), r: [yaw, tilt].map(q => Math.round(q * 1e4) / 1e4), ...d.seat === 'vorot' && { q: Math.round(spun * 1e3) / 1e3 }, b: born });
function tell(hurry) {
  clearTimeout(later); later = null; const t = now(), wait = toldAt + 15 - t; if (hurry !== true && wait > 0) { later = setTimeout(tell, wait); return; }
  if (fingers.size) later = setTimeout(tell, 300); const s = state(), json = JSON.stringify(s); if (json === told && !(fingers.size && t - toldAt > 280)) return; told = json; toldAt = t; Phone.send(s); // палец лежит и молчит: раз в 0,3 с всё равно шлём, телевизор должен знать, что телефон жив
}
Phone.on('data', next => {
  if (!next) return; if (d && now() - picked < 600) next.cam = d.cam; /* выбирает быстро: телевизор ещё отвечает на прошлое касание */ const old = d, was = dead(); d = next; if (!old) layout(); else stage.style.setProperty('--c', d.color); if (old?.color !== d.color) word.ready(d.color); if (!old || String(old.cam) !== String(d.cam)) options(); if (!old || old.who !== d.who || old.busy !== d.busy || old.known !== d.known || old.seat !== d.seat || old.spot !== d.spot || words(old.say) !== words(d.say)) hint(); if (old && old.seat !== d.seat) { reseat(); show(); if (d.seat) Phone.vibrate(24); } if (!old || old.lesson !== d.lesson || old.busy !== d.busy || old.who !== d.who || old.seat !== d.seat) { teach(); if (d.lesson && old && old.lesson !== d.lesson) Phone.vibrate([20, 60, 20]); } fit();
  if (dead() !== was) { camset.classList.remove('open'); own = { taps: 0, since: 0, count: 0 }; word.reset(); drop(); stage.classList.toggle('dead', dead()); show(); } if (dead()) { const gap = d.taps - own.taps; if (gap > .5 || gap < -2) own.taps = d.taps; } follow(old);
});
