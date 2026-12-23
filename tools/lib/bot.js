// Игрок-автомат. Функция уезжает в страницу телефона целиком, поэтому снаружи ничего не использует.
// on: играет. think: сколько мс самое большее думает над новым пультом. shot: виды пультов, которые уже сняты, их можно нажимать.
export function bot(seed, shot = []) {
  if (window.bot) return; window.bot = { on: true, think: 0, shot, did: 0 };
  let r = seed * 7919 + 13; const rnd = (a = 1, b) => { r = (r * 16807) % 2147483647; const v = r / 2147483647; return b === undefined ? v * a : a + v * (b - a); };
  const sleep = ms => new Promise(f => setTimeout(f, ms)), $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)], pick = list => list[Math.floor(rnd(list.length))];
  const fire = (type, el, x, y, pointerId = 7) => el.dispatchEvent(new PointerEvent(type, { pointerId, clientX: x, clientY: y, bubbles: true, cancelable: true, button: type === 'pointermove' ? -1 : 0, pointerType: 'touch' }));
  const mid = el => { const b = el.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const hold = async (el, ms, id) => { fire('pointerdown', el, ...mid(el), id); await sleep(ms); fire('pointerup', el, ...mid(el), id); };
  const buttons = async () => { const b = pick(all('.grid button:not(.off)')); if (b) await hold(b, rnd(30, 120), 9); };
  // Провести пальцем: от середины поля в случайную сторону
  const drag = async (steps, ms) => {
    const el = $('.area'); if (!el) return; const [x, y] = mid(el), a = rnd(Math.PI * 2);
    fire('pointerdown', el, x, y); for (let i = 1; i <= steps; i++) { fire('pointermove', el, x + Math.cos(a) * i * 22, y + Math.sin(a) * i * 22); await sleep(ms); }
    fire('pointerup', el, x + Math.cos(a) * steps * 22, y + Math.sin(a) * steps * 22);
  };
  const steer = async () => { await Promise.all([drag(5, 60), buttons()]); };
  const type = async (field, text) => { field.value = text; field.dispatchEvent(new Event('input', { bubbles: true })); await sleep(30); };
  const act = {
    buttons, stick: steer, tilt: steer,
    touch: async () => { if (rnd() < .3) { const el = $('.area'); if (el) await hold(el, 40); } else await drag(5, 8); if (rnd() < .4) await buttons(); },
    choice: async () => { pick(all('.option:not(:disabled)'))?.click(); await sleep(60); $('.ask > .btn:not(:disabled)')?.click(); },
    text: async () => { const f = $('.field input, .field textarea'); if (f) { await type(f, pick(['Заря', 'Кот в сапогах', 'Щётка', 'Ёжик 42', 'Очень длинный ответ на вопрос']).slice(0, f.maxLength)); $('.ask > .btn:not(:disabled)')?.click(); } },
    draw: async () => {
      const el = $('canvas'); if (!el) return; const [x, y] = mid(el), R = el.getBoundingClientRect().width * rnd(.2, .42);
      fire('pointerdown', el, x + R, y); for (let i = 1; i <= 18; i++) { fire('pointermove', el, x + R * Math.cos(i / 18 * 6.28), y + R * Math.sin(i / 18 * 6.28)); await sleep(8); } fire('pointerup', el, x + R, y);
      await sleep(40); $('.ask > .btn:not(:disabled):not([hidden])')?.click(); await sleep(200);
    },
    voice: async () => { const el = $('.area'); if (el) await hold(el, 700); await sleep(500); },
    secret: async () => { const el = $('.area'); if (el) await hold(el, 150); await buttons(); await sleep(200); },
    notice: async () => { await buttons(); await sleep(150); },
    page: async () => { // свой экран игры: жмём всё, что похоже на кнопку, и пишем во все поля
      const d = $('.page iframe')?.contentDocument; if (!d) return;
      const f = pick([...d.querySelectorAll('input, textarea')]); if (f) await type(f, 'Проба');
      const b = pick([...d.querySelectorAll('button, a, [role=button], [onclick]')].filter(e => !e.disabled && e.getClientRects().length)); if (b) { const at = mid(b); for (const t of ['pointerdown', 'pointerup']) fire(t, b, ...at); b.click(); }
      await sleep(80 + rnd(window.bot.think)); // номер пульта у своей страницы не меняется, поэтому думает над каждым ходом
    },
  };
  (async () => {
    for (let last = null; ;) {
      const v = window.phone.view, me = window.bot;
      if (me.on && v?.k === 'pad' && v.live && v.pad.enabled && !v.done) {
        if (v.v !== last) { // новый пульт: ждём, пока его снимут для отчёта, но не дольше полутора секунд
          last = v.v; for (let i = 0; i < 30 && !me.shot.includes(v.pad.type); i++) await sleep(50);
          if (!me.shot.includes(v.pad.type)) me.shot.push(v.pad.type); await sleep(rnd(me.think)); continue;
        }
        me.did++; try { await act[v.pad.type]?.(); } catch (e) { console.error(e); }
      }
      await sleep(rnd(20, 90));
    }
  })();
}

// Смотрит на экран игры: мелкий текст с дивана не прочитать, а вылезший за край не видно совсем. Размеры в px макета 1920×1080.
export function look() {
  const out = [], k = Math.min(innerWidth / 1920, innerHeight / 1080), range = document.createRange();
  for (const el of document.querySelectorAll('body *')) {
    const nodes = [...el.childNodes].filter(n => n.nodeType === 3 && n.textContent.trim()), text = nodes.map(n => n.textContent.trim()).join(' ').slice(0, 40);
    if (!text || el.closest('[hidden], script, style, noscript')) continue;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el), svg = el.ownerSVGElement && el.getScreenCTM?.(), size = parseFloat(s.fontSize) * (svg ? Math.hypot(svg.a, svg.b) : 1) / k;
    if (!r.width || !r.height || s.visibility === 'hidden' || Number(s.opacity) === 0) continue;
    if (size < 24) out.push(`Мелкий текст, ${Math.round(size)} px вместо 28 и больше: «${text}»`);
    if (s.hyphens !== 'auto') for (const n of nodes) for (const word of n.textContent.matchAll(/[\p{L}\d]{4,}/gu)) {
      range.setStart(n, word.index); range.setEnd(n, word.index + word[0].length); const lines = range.getClientRects();
      if (lines.length > 1 && lines[lines.length - 1].top - lines[0].top > lines[0].height / 2) out.push(`Слово разорвано на две строки: «${word[0].slice(0, 40)}»`);
    }
    if (r.left < -2 || r.top < -2 || r.right > innerWidth + 2 || r.bottom > innerHeight + 2) out.push(`Не помещается на экран: «${text}»`);
  }
  return [...new Set(out)];
}

// Смотрит на пульт: что из слов игры не поместилось на этом телефоне
export function cut() {
  const out = [], where = `${innerWidth}×${innerHeight}`, sheet = document.querySelector('.sheet canvas')?.getBoundingClientRect(), range = document.createRange();
  if (sheet && sheet.width < 200) out.push(`На телефоне ${where} лист для рисунка всего ${Math.round(sheet.width)} px, нужно от 200: короче title, без text, не больше двух кнопок`);
  const ask = document.querySelector('.ask-head'); if (ask && ask.scrollHeight > ask.clientHeight + 4) out.push(`На телефоне ${where} вопрос не помещается, его придётся прокручивать: «${ask.textContent.trim().slice(0, 40)}»`);
  for (const el of document.querySelectorAll('.grid button span, .option span, .area h2, .area p, :is(.view, .ask-head, .pad-head) > :is(h1, h2, p), .view > .btn, .notice h1, .notice p')) {
    const text = el.textContent.trim(); if (!text || el.closest('[hidden]') || !el.closest('.view')?.getClientRects().length) continue;
    const r = el.getBoundingClientRect(), box = el.closest('.area')?.getBoundingClientRect(), seen = el.getClientRects().length > 0;
    if (!seen) out.push(`На телефоне ${where} не видно: «${text.slice(0, 40)}»`);
    else if (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 4 || (box && (r.top < box.top - 1 || r.bottom > box.bottom + 1)) || (!el.closest('.options') && (r.right > innerWidth + 1 || r.bottom > innerHeight + 1))) out.push(`На телефоне ${where} обрезано: «${text.slice(0, 40)}»`);
    for (const n of el.childNodes) if (n.nodeType === 3) for (const w of n.textContent.matchAll(/[\p{L}\d]{4,}/gu)) {
      range.setStart(n, w.index); range.setEnd(n, w.index + w[0].length); const l = range.getClientRects();
      if (l.length > 1 && l[l.length - 1].top - l[0].top > l[0].height / 2) out.push(`На телефоне ${where} слово разорвано на две строки: «${w[0].slice(0, 40)}»`);
    }
  }
  return out;
}
