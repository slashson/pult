// Надписи поверх сцены: обычная вёрстка, чтобы её размеры и края проверял лаунчер. Движение считаем сами от времени партии:
// на паузе всё стоит.
import { clamp, ease } from './stage.js';
import { trace } from './ink.js';
import { halves } from './grammar.js';

export const h = (tag, cls = '', ...kids) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.append(...kids.filter(k => k !== null && k !== undefined && k !== false));
  return el;
};
export const say = (el, text) => {
  text = String(text ?? '');
  if (el.textContent !== text) el.textContent = text;
  return el;
};
export const show = (el, on) => {
  if (el.hidden === !!on) el.hidden = !on;
  return el;
};
const css = (el, name, v) => {
  if (el.vars?.[name] !== v) {
    (el.vars ??= {})[name] = v;
    el.style.setProperty(name, v);
  }
};
export { css };
export const badge = s => {
  const b = h('b', 'badge', s.bot ? 'М' : String(s.player.number));
  b.style.setProperty('--c', s.player.color);
  return b;
};
export const who = s => {
  const w = h('span', 'who', badge(s), h('span', 'name', s.player.name));
  w.style.setProperty('--c', s.player.color);
  return w;
};

export function createHud(root, game) {
  const layer = cls => {
    const el = h('section', 'layer ' + cls);
    el.hidden = true;
    root.append(el);
    return el;
  };
  const hud = { root, layers: {}, tweens: new Set() };
  // Показать один слой. Прошлый гаснет, новый въезжает
  hud.open = (name, ...kids) => {
    for (const [k, l] of Object.entries(hud.layers))
      if (k !== name) {
        l.remove();
        delete hud.layers[k];
      }
    let l = hud.layers[name];
    if (!l) l = hud.layers[name] = layer(name);
    l.replaceChildren(...kids);
    show(l, true);
    return l;
  };
  hud.close = () => {
    for (const [k, l] of Object.entries(hud.layers)) {
      l.remove();
      delete hud.layers[k];
    }
  };
  // Плавное движение: f получает 0…1
  hud.move = (sec, f, wait = 0, then) => {
    const tw = { t: -wait, sec, f, then };
    hud.tweens.add(tw);
    f(0);
    return tw;
  };
  hud.enter = (el, wait = 0, { x = 0, y = 4, sec = 0.5 } = {}) =>
    hud.move(
      sec,
      k => {
        const e = ease(k);
        el.style.opacity = clamp(k * 1.6);
        el.style.transform = k >= 1 ? '' : `translate(${(x * (1 - e)).toFixed(2)}rem,${(y * (1 - e)).toFixed(2)}rem)`;
      },
      wait
    );
  hud.step = dt => {
    for (const tw of hud.tweens) {
      tw.t += dt;
      if (tw.t < 0) continue;
      const k = Math.min(1, tw.t / tw.sec);
      tw.f(k);
      if (k >= 1) {
        hud.tweens.delete(tw);
        tw.then?.();
      }
    }
  };

  /* ---------- игроки внизу экрана ---------- */
  const chips = h('div', 'chips'),
    list = new Map();
  chips.hidden = true;
  root.append(chips);
  for (const s of game.seats) {
    const value = h('span', 'value'),
      el = h('div', 'chip', who(s), value);
    chips.append(el);
    list.set(s, { el, value });
  }
  const crowd = game.seats.length;
  chips.classList.add(crowd > 6 ? 'many' : crowd > 4 ? 'some' : 'few');
  css(chips, '--n', String(crowd));
  hud.chips = (on, text) => {
    show(chips, on);
    if (!on) return;
    for (const [s, c] of list) {
      const p = s.player,
        name = c.el.querySelector('.name'),
        num = c.el.querySelector('.badge');
      if (c.name !== p.name + innerWidth) {
        c.name = p.name + innerWidth;
        snug(say(name, p.name));
      }
      say(num, s.bot ? 'М' : p.number);
      css(c.el, '--c', p.color);
      const state = text(s) ?? '';
      say(c.value, state.text ?? state);
      c.el.classList.toggle('ready', !!state.ready);
      c.el.classList.toggle('bad', !!state.bad);
      c.el.classList.toggle('off', s.gone || (!s.bot && !p.online));
    }
  };
  hud.chip = s => list.get(s)?.el;

  /* ---------- метки у героев ---------- */
  const tags = h('div', 'tags'),
    pool = new Map();
  root.append(tags);
  let used = new Set();
  // hold: имя врага не уезжает за край вместе с ним, а ждёт у края экрана
  hud.tag = (key, text, u, v, { color = '#f4f1ea', cls = '', from = '-50%', size = 1, hold = false } = {}) => {
    let el = pool.get(key);
    if (!el) {
      el = h('span', 'tag');
      tags.append(el);
      pool.set(key, el);
    }
    used.add(key);
    say(el, text);
    if (el.cls !== cls) {
      el.cls = cls;
      el.className = 'tag ' + cls;
    }
    css(el, '--c', color);
    if (hold) {
      if (el.said !== text + innerWidth) {
        el.said = text + innerWidth;
        el.half = el.offsetWidth / innerWidth / 2 + 0.01;
      }
      u = clamp(u, el.half, 1 - el.half);
      el.style.visibility = v < 0.03 ? 'hidden' : '';
    }
    el.style.transform = `translate(${(u * 100).toFixed(3)}vw,${(v * 100).toFixed(3)}vh) translate(${from},-50%)${size === 1 ? '' : ` scale(${size.toFixed(3)})`}`;
    return el;
  };
  hud.sweep = () => {
    for (const [k, el] of pool)
      if (!used.has(k)) {
        el.remove();
        pool.delete(k);
      }
    used = new Set();
  };

  /* ---------- время и заголовок раунда ---------- */
  const clock = h('div', 'clock'),
    top = h('div', 'top');
  clock.hidden = top.hidden = true;
  root.append(clock, top);
  // side: в углу, когда посередине стоит Микрофон
  hud.clock = (left, total, side = false) => {
    show(clock, left !== null && left !== undefined);
    if (left === null || left === undefined) return;
    clock.classList.toggle('side', side);
    say(clock, Math.ceil(left));
    css(clock, '--k', (total ? clamp(left / total) : 1).toFixed(3));
    clock.classList.toggle('hurry', left <= 5);
  };
  hud.top = (...kids) => {
    show(top, kids.length);
    top.replaceChildren(...kids);
  };
  hud.enemy = word => fit(h('b', 'enemy', word), word, 13);

  /* ---------- большое слово поперёк экрана ---------- */
  const shout = h('div', 'shout');
  shout.hidden = true;
  root.append(shout);
  let cry = null;
  hud.shout = (text, color = '#f4f1ea', sec = 1.3, top = 40) => {
    say(shout, text);
    css(shout, '--c', color);
    css(shout, '--top', `${top}%`);
    show(shout, true);
    if (cry) hud.tweens.delete(cry);
    cry = hud.move(
      sec,
      k => {
        const inn = ease(clamp((k * sec) / 0.22)),
          out = clamp(((1 - k) * sec) / 0.3);
        shout.style.opacity = Math.min(inn * 1.4, out);
        shout.style.transform = `translate(-50%,-50%) scale(${(1.25 - 0.25 * inn + 0.06 * k).toFixed(3)})`;
      },
      0,
      () => show(shout, false)
    );
  };

  /* ---------- маленький телефон: каким будет пульт ---------- */
  // Виды: four четыре плитки столбиком, pair две рядом, list варианты ответа, keys одна большая кнопка, stick, draw
  hud.phone = (kind, words = [], color = '#f4f1ea') => {
    const box = h('div', 'phone ' + kind);
    box.style.setProperty('--c', color);
    if (kind === 'stick') box.append(h('i', 'pit', h('i', 'knob')));
    else if (kind === 'draw') box.append(hud.sketch({ lines: words }, color, 6));
    else
      for (const w of words) {
        const parts = kind === 'pair' ? halves(w, 5) : [w],
          long = parts.length > 1 ? parts.reduce((a, b) => (a.length >= b.length ? a : b)) + '-' : w;
        box.append(fit(h('span', 'key', parts.join('\u00ad')), long, ROOM[kind] ?? 7));
      }
    return box;
  };

  /* ---------- маленький рисунок в надписи ---------- */
  // Тем же почерком, что на сцене. У слова без рисунка картинки нет
  hud.sketch = (art, color = '#ff3426', pen = 10) => {
    if (!art?.lines?.length) return null;
    const el = h('canvas', 'sketch'),
      x = el.getContext('2d'),
      side = (el.width = el.height = 240),
      all = art.lines.flat(),
      xs = all.map(p => p[0]),
      ys = all.map(p => p[1]);
    el.style.setProperty('--c', color);
    const x0 = Math.min(...xs),
      x1 = Math.max(...xs),
      y0 = Math.min(...ys),
      y1 = Math.max(...ys),
      k = (side * 0.7) / Math.max(x1 - x0, y1 - y0, 0.2),
      at = (v, a, b) => (v - (a + b) / 2) * k + side / 2;
    // part: какая доля линий уже нарисована
    el.draw = part => {
      let left = Math.ceil(all.length * part);
      x.clearRect(0, 0, side, side);
      Object.assign(x, { lineCap: 'round', lineJoin: 'round', lineWidth: pen, strokeStyle: '#fff' });
      for (const l of art.lines) {
        const seen = l.slice(0, left);
        left -= l.length;
        if (seen.length)
          trace(
            x,
            seen,
            v => at(v, x0, x1),
            v => at(v, y0, y1)
          );
        if (left <= 0) break;
      }
    };
    el.draw(1);
    return el;
  };
  return hud;
}
// Имя шире своего места: уменьшаем ровно настолько, чтобы влезло
export const snug = el => {
  el.style.fontSize = '';
  const k = el.clientWidth / Math.max(1, el.scrollWidth);
  if (k > 0 && k < 1) el.style.fontSize = `${Math.max(0.6, k - 0.01).toFixed(3)}em`;
  return el;
};
// Сколько знаков помещается на кнопке маленького телефона
const ROOM = { four: 8, pair: 5.6, keys: 7 };
// Длинное слово на маленькой кнопке: уменьшаем шрифт по числу букв, room это сколько знаков помещается в полный размер
export const fit = (el, text, room) => {
  const n = [...String(text)].length;
  css(el, '--fit', n > room ? Math.max(0.55, room / n).toFixed(2) : '1');
  return el;
};
