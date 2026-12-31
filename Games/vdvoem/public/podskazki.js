// Крупная подсказка жеста в середине экрана: сверху что сделать пальцем, в кружке сам палец, снизу что получится. Появляется сразу, как дед вошёл в зону. Двое: у каждого своя, в середине своей половины.
// Зоны берём из lessons уровня (stol.js), те же коробки, по которым подсказывает телефон (uroki.js). Показываем жесты из TIPS, если у коробки нет when. big: false выключает, big: true включает и с when, air: true показывает и в воздухе.
// Сделал движение: подсказка вспыхнула и ушла. Остался в зоне: появится снова через AGAIN секунд.
export const TIPS = { jump: ['Свайп вверх', 'Прыжок'], double: ['Два свайпа вверх', 'Двойной прыжок'], crawl: ['Свайп вниз и держи', 'Присесть'], slam: ['Прыгни и свайп вниз', 'Удар вниз'], zub: ['Держи палец справа', 'Золотой зуб'], chih: ['Держи палец справа', 'Чих под ноги'], strelka: ['Держи палец справа', 'Зуб в стрелку'], kacheli: ['Держи палец справа', 'Чихни ему в спину'] };
// Зуб и чих: коробка с kind видна только этому деду, и только пока человек не сделал так ENOUGH раз. В zone подсказка живёт и пока он целится: сначала куда навести, потом «Отпусти»
const NEXT = { double: 'Ещё раз вверх', crawl: 'Держи', slam: 'Свайп вниз', zub: ['Наведи на крюк', 'Отпусти'], chih: ['Целься себе под ноги', 'Отпусти'], strelka: ['Наведи на стрелку', 'Отпусти'], kacheli: ['Целься ему в спину', 'Отпусти, когда он внизу'] }, SKILL = { zub: o => o.tooth, chih: o => o.chih, strelka: o => o.tooth, kacheli: o => o.chih }, ZUBOM = { zub: true, strelka: true }, ENOUGH = 2; // первая половина жеста уже получилась
const AGAIN = .8, LEAVE = .3, OUT = .32, HOLD = .45, SPARE = 1; // LEAVE: сколько вне зоны, пока не считаем, что ушёл, SPARE: на сколько клеток шире зона для того, кто уже в ней. Иначе на краю подсказка мигала бы
const { min, max, sin, cos, PI, exp } = Math, clamp = v => max(0, min(1, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); };
const inside = (q, o, s) => o.x >= q.x0 - s && o.x <= q.x1 + s && o.z >= q.z0 - s && o.z <= q.z1 + s && o.y >= (q.y0 ?? -1e9) - s * .2 && o.y <= (q.y1 ?? 1e9) + s * 3;
const shown = (q, o) => TIPS[q.e] && (q.big ?? !q.when) && (!q.when || q.when(o));

export function makeTips() {
  const men = new Map(), wise = new Map(); // человек: { q коробка, o дед, tip }. wise: сколько раз он уже бросил зуб и чихнул под ноги, где угодно
  // Бросил или чихнул: смотрим каждый кадр, есть подсказка или нет
  function learn(id, o) { let w = wise.get(id); if (!w) wise.set(id, w = { zub: 0, chih: 0, was: null }); const now = o.tooth ? o.tooth.state === 'out' || o.tooth.state === 'aim' ? 'held' : 'zub' : o.chih ? o.chih.phase === 'tickle' ? 'held' : o.chih.phase === 'inhale' && o.chih.under ? 'chih' : null : null, did = w.was === 'held' && (now === 'zub' || now === 'chih') ? now : null; if (did) w[did]++; w.was = now; return did; }
  // Один шаг для одного человека. Отдаёт, что рисовать, или null: { e, age, part, held, done }. part: 1, если первая половина жеста сделана, held: сколько продержал присед, 0..1, done: сколько секунд назад получилось или ушёл, иначе -1, good: получилось
  return function step(id, { lessons }, o, dt) {
    let m = men.get(id); if (m && m.o !== o) { men.delete(id); m = null; } // поменялись дедами
    const did = learn(id, o), skill = SKILL[m?.q.e], busy = o.dead || o.falls || o.seat || !skill && (o.hang || o.tooth || o.chih), mine = q => q.kind == null || q.kind === o.kind && (!(wise.get(id)[q.e] >= ENOUGH) || q === m?.q && m.tip), box = busy ? null : lessons?.find(q => shown(q, o) && mine(q) && (q === m?.q ? inside(q, o, SPARE) : inside(q, o, 0)));
    if (busy) { men.delete(id); return null; }
    if (box && box !== m?.q) men.set(id, m = { q: box, o, away: 0, rest: 0, tip: null });
    if (!m) return null;
    if (box) m.away = 0; else if ((m.away += dt) > LEAVE && !(m.tip?.done >= 0)) { if (!m.tip) { men.delete(id); return null; } m.tip.done = 0; }
    let t = m.tip; if (!t) { m.rest = o.ground && !o.low || box?.air ? m.rest - dt : Math.max(m.rest, .1); if (m.rest > 0 || !box) return null; t = m.tip = { e: box.e, next: box.next, age: 0, part: 0, held: 0, done: -1, good: false }; return t; }
    t.age += dt; if (t.done >= 0) { if ((t.done += dt) > OUT) { m.tip = null; m.rest = AGAIN; if (!box) men.delete(id); return null; } return t; }
    const up = !o.ground, win = () => { t.done = 0; t.good = true; };
    if (t.e === 'jump') { if (up && o.vy > 0) win(); }
    else if (t.e === 'double') { if (up && o.air) win(); else t.part = up ? 1 : 0; }
    else if (t.e === 'slam') { if (o.slam) win(); else t.part = up ? 1 : 0; }
    else if (skill) { const c = skill(o), aims = c && (ZUBOM[t.e] ? c.state === 'out' || c.state === 'aim' : c.phase === 'tickle'); t.part = !aims ? 0 : (ZUBOM[t.e] ? (c.cross?.target?.kind === 'hook' || c.cross?.target?.t?.long) : c.itch && (t.e === 'kacheli' || c.feet < .05)) ? 2 : 1; t.held = aims ? min(1, t.held + dt / HOLD) : 0; if (did === (t.e === 'strelka' ? 'zub' : t.e) || t.e === 'kacheli' && c?.phase === 'inhale') win(); else if (c && !aims) t.done = 0; }
    else { t.part = o.low ? 1 : 0; t.held = o.low ? min(1, t.held + dt / HOLD) : 0; if (t.held >= 1) win(); }
    return t;
  };
}

// c: слой слов, уже сдвинутый на половину этого человека. w, h: её размер, rem: одна сотая с лишним высоты экрана, back: цвет обводки
const LIGHT = '#f4f1ea', PLACE = .925; // PLACE: где нижняя строка, в долях высоты. Подсказка стоит под дедом: ни его самого, ни преграду не закрывает, и в прыжке он на неё не налетает
export function drawTip(c, { e, age, part, held, done, good, next: own }, { w, h, rem, color, back, calm = false }) {
  const gone = done < 0 ? 0 : clamp(done / OUT), born = calm ? 1 : clamp(age / .14), grow = (1 + .35 * (1 - born) ** 2 * (born > 0 ? 1 : 0)) * (good && !calm ? 1 + .22 * sin(min(1, gone * 1.6) * PI) : 1), down1 = e === 'crawl' || e === 'slam' || e === 'chih', X = w / 2, Y = h * PLACE - (down1 ? 15.4 : 12) * rem, [ask, name] = TIPS[e], next = own ?? NEXT[e], top = part && (Array.isArray(next) ? next[part - 1] : next) || ask;
  c.save(); c.globalAlpha = clamp(.25 + born) * (1 - soft(good ? (gone - .35) / .65 : gone)); c.translate(X, Y); c.scale(grow * rem, grow * rem); c.lineCap = c.lineJoin = 'round'; c.textAlign = 'center';
  // Дальше всё в rem от середины кружка
  const say = (text, y, size, fill) => { c.font = `800 ${size}px Unbounded`; const fit = min(1, w / rem * .9 / c.measureText(text).width); c.save(); c.translate(0, y); c.scale(fit, fit); c.strokeStyle = back; c.lineWidth = size * .24; c.strokeText(text, 0, 0); c.fillStyle = fill; c.fillText(text, 0, 0); c.restore(); };
  const line = (draw, width, ink) => { for (const [s, l] of [[back, width + 1.3], [ink, width]]) { c.strokeStyle = s; c.lineWidth = l; c.beginPath(); draw(); c.stroke(); } };
  if (SKILL[e]) { // палец лёг, подержал, поднялся: из кружка вышла волна
    const at = calm ? .5 : age % 1.9 / 1.9, press = part || good ? 1 : at < .12 ? soft(at / .12) : at > .8 ? 1 - soft((at - .8) / .12) : 1, off = good ? 0 : part === 2 ? calm ? .3 : age % .7 / .7 : part ? 0 : clamp((at - .8) / .2), base = down1 ? 15.4 : 12, a0 = c.globalAlpha;
    const finger = (x, y, R, fill, wide) => { // кружок с пальцем: заполняется, пока держат
      c.fillStyle = 'rgb(7 8 11 / .5)'; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill(); line(() => c.arc(x, y, R, 0, 7), wide, LIGHT); if (fill > 0) { c.strokeStyle = color; c.lineWidth = wide * 1.5; c.beginPath(); c.arc(x, y, R, -PI / 2, -PI / 2 + fill * 2 * PI); c.stroke(); }
      if (off > 0) { c.globalAlpha = a0 * (1 - off); c.strokeStyle = color; c.lineWidth = (1.2 - off * .8) * wide; c.beginPath(); c.arc(x, y, R + off * R * .8, 0, 7); c.stroke(); }
      c.globalAlpha = a0 * (.3 + .7 * press) * (part === 2 && !calm ? 1 - off * .6 : 1); c.fillStyle = LIGHT; c.beginPath(); c.arc(x, y, R * .31 * (1.7 - .7 * press) * (part === 2 && !calm ? 1 + off * .5 : 1), 0, 7); c.fill(); c.globalAlpha = a0;
    };
    if (good) say(name, base, 6.4, color); // получилось: вспыхнуло одно название
    else if (part) { c.font = '800 4.4px Unbounded'; const l = c.measureText(top).width, fit = min(1, w / rem * .9 / (l + 7)); c.save(); c.translate(0, base); c.scale(fit, fit); c.translate(3.5, 0); say(top, 0, 4.4, LIGHT); finger(-l / 2 - 5, -1.6, 2.5, held, .6); c.restore(); } // уже целится: одна строка внизу, деда и прицел не закрывает
    else { finger(0, 0, 5.6, clamp((at - .12) / .62), 1); if (e === 'chih') { const y = 8.2 + (calm ? 0 : max(0, sin(age * 5)) * .6); line(() => { c.moveTo(-2.1, y - 1.1); c.lineTo(0, y + .9); c.lineTo(2.1, y - 1.1); }, 1.15, LIGHT); } say(top, -8.2, 3.3, LIGHT); say(name, base, 6.4, LIGHT); }
    c.restore(); return;
  }
  const R = 5.6, down = e === 'crawl' || e === 'slam' && (part || age % 1.5 > .62), way = down ? 1 : -1;
  // Кружок: внутри темнее, чтобы палец было видно на любой вещи. Держит присед: кружок заполняется по кругу
  c.fillStyle = 'rgb(7 8 11 / .5)'; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); if (good) { c.fillStyle = color; c.globalAlpha *= .85; c.beginPath(); c.arc(0, 0, R, 0, 7); c.fill(); c.globalAlpha /= .85; }
  line(() => c.arc(0, 0, R, 0, 7), 1, e === 'crawl' && !good ? LIGHT : color); if (e === 'crawl' && held > 0 && !good) { c.strokeStyle = color; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, R, -PI / 2, -PI / 2 + held * 2 * PI); c.stroke(); }
  // Палец ведёт по кружку и тянет хвост. t: где он в жесте, 0..1. Присед: довёл и держит
  const beat = e === 'double' ? .62 : e === 'slam' ? part ? .62 : .75 : e === 'crawl' ? 1.7 : 1, at = calm ? .8 : (e === 'slam' && !part ? (age % 1.5 > .62 ? (age % 1.5 - .62) / .88 : age % 1.5 / .62) : age % beat / beat), k = e === 'crawl' && held ? 1 : e === 'crawl' ? soft(at / .3) : soft(at / .6), from = -way * 3, y = good ? way * 3 : from + way * 6 * k, tail = good ? from : from + way * 6 * soft((e === 'crawl' ? at / .3 : at / .6) - .45), fade = good || held || calm || e === 'crawl' && at < .9 ? 1 : 1 - soft((at - .7) / .25);
  c.globalAlpha *= fade; if (Math.abs(y - tail) > .1) { const g = c.createLinearGradient(0, tail, 0, y); g.addColorStop(0, 'rgb(244 241 234 / 0)'); g.addColorStop(1, 'rgb(244 241 234 / .75)'); c.strokeStyle = g; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, tail); c.lineTo(0, y); c.stroke(); }
  c.fillStyle = LIGHT; c.beginPath(); c.arc(0, y, e === 'crawl' && (held || at > .3) ? 1.75 : 1.55, 0, 7); c.fill(); if (fade) c.globalAlpha /= fade; else c.globalAlpha = clamp(.25 + born);
  // Галочки: куда вести. Двойной прыжок: их две, первая загорается после первого прыжка
  const tick = (y, ink) => line(() => { c.moveTo(-2.1, y - way * 1.1); c.lineTo(0, y + way * .9); c.lineTo(2.1, y - way * 1.1); }, 1.15, ink), bob = calm || good ? 0 : max(0, sin(age * 2 * PI / beat)) * .6;
  tick(way * (R + 2.6 + bob), e === 'double' ? part || good ? color : LIGHT : color); if (e === 'double') tick(way * (R + 5.1 + bob), good ? color : LIGHT);
  say(top, -R - (down1 ? 2.6 : e === 'double' ? 9 : 6.4), 3.3, LIGHT); say(name, down1 ? 15.4 : 12, 6.4, good ? color : LIGHT); c.restore();
}
// До начала игры каждая подсказка один раз рисуется: буквы и кружок готовы заранее. Потом слой чистится, её никто не видит
export function warmTips(c, view) { for (const e in TIPS) for (const part of [0, 1, 2]) for (const good of [false, true]) drawTip(c, { e, age: .2, part, held: part / 2, done: good ? OUT * .5 : -1, good }, view); c.clearRect(0, 0, view.w, view.h); }
