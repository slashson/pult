// Надписи поверх сцены: обычная вёрстка, чтобы её размеры и края проверял лаунчер. Движение считаем сами от времени партии:
// на паузе всё стоит.
import { clamp, ease } from './stage.js';

export const h = (tag, cls = '', ...kids) => { const el = document.createElement(tag); if (cls) el.className = cls; el.append(...kids.filter(k => k !== null && k !== undefined && k !== false)); return el; };
export const say = (el, text) => { text = String(text ?? ''); if (el.textContent !== text) el.textContent = text; return el; };
export const show = (el, on) => { if (el.hidden === !!on) el.hidden = !on; return el; };
const css = (el, name, v) => { if (el.vars?.[name] !== v) { (el.vars ??= {})[name] = v; el.style.setProperty(name, v); } };
export { css };
export const badge = s => { const b = h('b', 'badge', s.bot ? 'М' : String(s.player.number)); b.style.setProperty('--c', s.player.color); return b; };
export const who = s => { const w = h('span', 'who', badge(s), h('span', 'name', s.player.name)); w.style.setProperty('--c', s.player.color); return w; };

export function createHud(root, game) {
  const layer = cls => { const el = h('section', 'layer ' + cls); el.hidden = true; root.append(el); return el; };
  const hud = { root, layers: {}, tweens: new Set() };
  // Показать один слой. Прошлый гаснет, новый въезжает
  hud.open = (name, ...kids) => { for (const [k, l] of Object.entries(hud.layers)) if (k !== name) { l.remove(); delete hud.layers[k]; } let l = hud.layers[name]; if (!l) l = hud.layers[name] = layer(name); l.replaceChildren(...kids); show(l, true); return l; };
  hud.close = () => { for (const [k, l] of Object.entries(hud.layers)) { l.remove(); delete hud.layers[k]; } };
  // Плавное движение: f получает 0…1
  hud.move = (sec, f, wait = 0, then) => { const tw = { t: -wait, sec, f, then }; hud.tweens.add(tw); f(0); return tw; };
  hud.enter = (el, wait = 0, { x = 0, y = 4, sec = .5 } = {}) => hud.move(sec, k => { const e = ease(k); el.style.opacity = clamp(k * 1.6); el.style.transform = k >= 1 ? '' : `translate(${(x * (1 - e)).toFixed(2)}rem,${(y * (1 - e)).toFixed(2)}rem)`; }, wait);
  hud.step = dt => { for (const tw of hud.tweens) { tw.t += dt; if (tw.t < 0) continue; const k = Math.min(1, tw.t / tw.sec); tw.f(k); if (k >= 1) { hud.tweens.delete(tw); tw.then?.(); } } };

  /* ---------- игроки внизу экрана ---------- */
  const chips = h('div', 'chips'), list = new Map(); chips.hidden = true; root.append(chips);
  for (const s of game.seats) { const value = h('span', 'value'), el = h('div', 'chip', who(s), value); chips.append(el); list.set(s, { el, value }); }
  hud.chips = (on, text) => { show(chips, on); if (!on) return; const n = game.seats.length; css(chips, '--n', String(n)); for (const [s, c] of list) { const p = s.player, name = c.el.querySelector('.name'), num = c.el.querySelector('.badge'); say(name, p.name); say(num, s.bot ? 'М' : p.number); css(c.el, '--c', p.color); const state = text(s) ?? ''; say(c.value, state.text ?? state); c.el.classList.toggle('ready', !!state.ready); c.el.classList.toggle('bad', !!state.bad); c.el.classList.toggle('off', s.gone || !s.bot && !p.online); } };
  hud.chip = s => list.get(s)?.el;

  /* ---------- метки у героев ---------- */
  const tags = h('div', 'tags'), pool = new Map(); root.append(tags); let used = new Set();
  hud.tag = (key, text, u, v, { color = '#f4f1ea', cls = '' } = {}) => { let el = pool.get(key); if (!el) { el = h('span', 'tag'); tags.append(el); pool.set(key, el); } used.add(key); say(el, text); if (el.cls !== cls) { el.cls = cls; el.className = 'tag ' + cls; } css(el, '--c', color); el.style.transform = `translate(${(u * 100).toFixed(3)}vw,${(v * 100).toFixed(3)}vh) translate(-50%,-50%)`; return el; };
  hud.sweep = () => { for (const [k, el] of pool) if (!used.has(k)) { el.remove(); pool.delete(k); } used = new Set(); };

  /* ---------- время и заголовок раунда ---------- */
  const clock = h('div', 'clock'), top = h('div', 'top'); clock.hidden = top.hidden = true; root.append(clock, top);
  hud.clock = (left, total) => { show(clock, left !== null && left !== undefined); if (left === null || left === undefined) return; say(clock, Math.ceil(left)); css(clock, '--k', (total ? clamp(left / total) : 1).toFixed(3)); clock.classList.toggle('hurry', left <= 5); };
  hud.top = (...kids) => { show(top, kids.length); top.replaceChildren(...kids); };

  /* ---------- большое слово поперёк экрана ---------- */
  const shout = h('div', 'shout'); shout.hidden = true; root.append(shout); let cry = null;
  hud.shout = (text, color = '#f4f1ea', sec = 1.3) => { say(shout, text); css(shout, '--c', color); show(shout, true); if (cry) hud.tweens.delete(cry); cry = hud.move(sec, k => { const inn = ease(clamp(k * sec / .22)), out = clamp((1 - k) * sec / .3); shout.style.opacity = Math.min(inn * 1.4, out); shout.style.transform = `translate(-50%,-50%) scale(${(1.5 - .5 * inn + .06 * k).toFixed(3)})`; }, 0, () => show(shout, false)); };

  /* ---------- маленький телефон: каким будет пульт ---------- */
  hud.phone = (kind, words = [], color = '#f4f1ea') => { const box = h('div', 'phone ' + kind); box.style.setProperty('--c', color); if (kind === 'stick') box.append(h('i', 'pit', h('i', 'knob'))); else if (kind === 'draw') box.append(h('i', 'sheet')); else for (const w of words) { const b = h('span', 'key', w); fit(b, w, kind === 'four' ? 11 : 24); box.append(b); } return box; };
  return hud;
}
// Длинное слово на маленькой кнопке: уменьшаем шрифт по числу букв, room это сколько знаков помещается в полный размер
export const fit = (el, text, room) => { const n = [...String(text)].length; el.style.setProperty('--fit', n > room ? Math.max(.55, room / n).toFixed(2) : '1'); return el; };
