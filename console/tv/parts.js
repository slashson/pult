// Компоненты телевизора. Имена те же, что в Figma: «Пульт Components».
import { h, icon, svg } from '../lib/dom.js';
import { focusable } from './focus.js';

export const color = p => ({ '--c': `var(--player-${p.number})` });

export const Avatar = (p, size = '', number = true) => h(`span.avatar${size ? `.${size}` : ''}`, { style: color(p) }, number ? p.number : '');

export const Chip = p => h(`div.chip${p.online ? '' : '.away'}`, { style: color(p) }, h('i'), p.name, !p.online && icon('phone-off', 's'));

// act: функция для «ОК» или объект из focus.js
export function Button(label, act, { kind = '', iconName } = {}) {
  const el = h(`button.btn${kind ? `.${kind}` : ''}`, { type: 'button', tabIndex: -1 }, iconName && icon(iconName, 's'), h('span', label));
  return focusable(el, typeof act === 'function' ? { ok: act } : act);
}

export function MenuRow({ label, iconName, control, off = false, ...act }) {
  const el = h('button.menu-row', { type: 'button', tabIndex: -1 }, iconName && icon(iconName), h('span.menu-text', label), control);
  if (off) el.classList.add('off');
  return focusable(el, act);
}

export const LevelBar = value => h('span.level', Array.from({ length: 10 }, (_, i) => h(`i${i < value ? '.on' : ''}`)));
export const Toggle = on => h(`span.toggle${on ? '.on' : ''}`, h('i'));

// keys: [['ОК', 'Выбрать'], ['back', 'К играм', действие]]. С клавиатуры вместо кнопок пульта видны её клавиши.
const ON_KEYS = { 'ОК': 'Enter', back: 'Esc', dpad: '← →' };
export const HintBar = keys => h('div.hints', keys.map(([key, label, onclick]) =>
  h(onclick ? 'button' : 'span', onclick && { type: 'button', tabIndex: -1, onclick }, h('b.by-phone', key === 'ОК' ? key : icon(key, 's')), h('b.by-keys', ON_KEYS[key] ?? key), label)));

export function QRCard(qr) {
  const card = h('div.qr');
  if (qr) card.append(svg(`0 0 ${qr.size} ${qr.size}`, { d: qr.d })); else { card.classList.add('none'); card.append(icon('wifi-off', 'l')); }
  return card;
}

export const PhoneIcon = () => svg('0 0 26 42', { d: 'M7 2h12a5 5 0 0 1 5 5v28a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zM10 34H16', fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' });

export const Loader = () => h('div.loader', Array.from({ length: 5 }, () => h('i')));
export const ProgressBar = () => h('div.progress', h('i'));

export const RuleCard = rule => h('div.rule', icon(rule.icon ?? 'info', 'l'), h('div', h('div.menu-text', rule.title), h('div.note.dim', rule.text)));

export const Header = (title, text) => h('div.stack', { style: { gap: '1.6rem' } }, h('h1.title', title), text && h('p.body.dim', text));

// Уменьшает строку, пока она не поместится в свою ширину
export function fit(el, sizes, width) {
  for (const size of sizes) { el.style.fontSize = `${size}rem`; if (el.scrollWidth <= width() + 1) return; }
}
