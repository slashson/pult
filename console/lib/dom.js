// Мелочи для вёрстки и русских слов

// h('button.btn.primary', { onclick }, 'Играть', иконка)
export function h(spec, props, ...children) {
  const [tag, ...classes] = spec.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  if (props && (props instanceof Node || typeof props !== 'object' || Array.isArray(props))) { children.unshift(props); props = null; }
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'style') for (const [n, x] of Object.entries(v)) el.style.setProperty(n, x);
    else if (k in el && typeof v !== 'string') el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...children.flat(9).filter(c => c !== null && c !== undefined && c !== false));
  return el;
}

const SVG = 'http://www.w3.org/2000/svg';
// Вшивает иконки в страницу: на телефоне они должны рисоваться и без связи с сервером
export async function inlineIcons() {
  const box = document.createElement('div');
  box.hidden = true; box.innerHTML = await (await fetch('/sdk/icons.svg')).text();
  document.body.prepend(box);
}
export function icon(name, size = '') {
  const svg = document.createElementNS(SVG, 'svg'), use = document.createElementNS(SVG, 'use');
  svg.setAttribute('class', `icon ${size}`); svg.setAttribute('aria-hidden', 'true');
  use.setAttribute('href', `#${name}`); svg.append(use);
  return svg;
}

export function svg(viewBox, ...paths) {
  const el = document.createElementNS(SVG, 'svg'); el.setAttribute('viewBox', viewBox);
  for (const attrs of paths) { const p = document.createElementNS(SVG, 'path'); for (const [k, v] of Object.entries(attrs)) p.setAttribute(k, v); el.append(p); }
  return el;
}

export const plural = (n, [one, few, many]) => {
  const a = Math.abs(n) % 100, b = a % 10;
  return !Number.isInteger(n) ? few : b === 1 && a !== 11 ? one : b >= 2 && b <= 4 && (a < 12 || a > 14) ? few : many;
};
export const count = (n, words) => `${n} ${plural(n, words)}`;
const COLLECTIVE = ['', 'один', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро', 'семеро', 'восьмеро'];
const TOGETHER = ['', '', 'вдвоём', 'втроём', 'вчетвером', 'впятером', 'вшестером', 'всемером', 'ввосьмером'];
const PLACES = ['', 'Первое', 'Второе', 'Третье', 'Четвёртое', 'Пятое', 'Шестое', 'Седьмое', 'Восьмое'];
const COLORS = ['', 'оранжевый', 'бирюзовый', 'фиолетовый', 'коралловый', 'салатовый', 'жёлтый', 'розовый', 'синий'];
const ORDINAL = ['', 'Первый', 'Второй', 'Третий', 'Четвёртый', 'Пятый', 'Шестой', 'Седьмой', 'Восьмой'];
const WAITING = ['', 'одного', 'двоих', 'троих', 'четверых', 'пятерых', 'шестерых', 'семерых'];
export const more = n => `ещё ${COLLECTIVE[n]}`;          // «ещё двое»
export const needMore = n => `${n === 1 ? 'нужен' : 'нужно'} ${more(n)}`; // «нужен ещё один», «нужно ещё двое»
export const waitMore = n => `ждём ещё ${WAITING[n]}`;    // «ждём ещё двоих»
export const together = n => TOGETHER[n];                 // «вчетвером»
export const place = n => `${PLACES[n]} место`;           // «Второе место»
export const seat = n => `${ORDINAL[n]} пульт, ${COLORS[n]}`; // «Второй пульт, бирюзовый»
export const names = list => list.map(p => p.name).join(', ');
export const upper = s => s.charAt(0).toUpperCase() + s.slice(1);
