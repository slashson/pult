import fs from 'node:fs';
import path from 'node:path';

export const GAME_ID = /^_?[a-z0-9][a-z0-9-]{0,31}$/;
export const ADAPTER = 'pult-adapter.js';
export const ICONS = ['phone', 'phone-off', 'players', 'crown', 'check', 'close', 'plus', 'back', 'left', 'right', 'up', 'down', 'dpad', 'settings',
  'sound', 'sound-off', 'mic', 'wifi-off', 'pause', 'play', 'restart', 'exit', 'home', 'menu', 'info', 'warning', 'lock', 'timer', 'language',
  'draw', 'power', 'trophy', 'qr', 'swipe', 'vibration', 'star', 'tilt'];
const KNOWN = ['title', 'description', 'players', 'status', 'order', 'tile', 'playersText', 'button', 'rules', 'needs', 'computer', 'lateJoin', 'onLost'];

const many = (n, [one, few, lots]) => n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : lots;
const playersText = ({ min, max }) => `${min === max ? max : `${min}-${max}`} ${many(max, ['игрок', 'игрока', 'игроков'])}`;

// Читает паспорт игры. Возвращает { game, errors, warnings }: с ошибками игру в меню не показываем.
export function readGame(dir) {
  try { return read(dir); } catch (e) { const id = path.basename(dir); return { game: { id, title: id }, errors: [`game.json не разобран: ${e.message}`], warnings: [] }; } // чужая ошибка не должна ронять «Пульт»
}
function read(dir) {
  const id = path.basename(dir), errors = [], warnings = [], pub = path.join(dir, 'public');
  const has = file => fs.existsSync(path.join(pub, file));
  let m;
  try { m = JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8')); } catch (e) { return { game: { id, title: id }, errors: [`game.json не читается: ${e.message}`], warnings }; }
  if (!m || typeof m !== 'object' || Array.isArray(m)) return { game: { id, title: id }, errors: ['game.json должен быть объектом'], warnings };

  const text = (key, max, required) => {
    const v = m[key];
    if (v === undefined) { if (required) errors.push(`Нет поля ${key}`); return; }
    if (typeof v !== 'string' || !v.trim()) errors.push(`${key}: нужна непустая строка`);
    else if ([...v].length > max) warnings.push(`${key}: ${[...v].length} знаков, помещается ${max}`);
  };
  const oneOf = (key, list) => { if (m[key] !== undefined && !list.includes(m[key])) errors.push(`${key}: можно только ${list.join(', ')}`); };

  if (!GAME_ID.test(id)) errors.push(`Имя папки «${id}»: строчные латинские буквы, цифры и дефис, до 32 знаков`);
  text('title', 16, true); text('description', 100, true); text('tile', 16); text('playersText', 20); text('button', 18);
  const { min, max } = m.players ?? {};
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max > 8 || min > max) errors.push('players: нужны целые min и max от 1 до 8, min не больше max');
  oneOf('status', ['soon', 'ready']); oneOf('onLost', ['pause', 'continue']); oneOf('computer', [true, false]); oneOf('lateJoin', [true, false]);
  if (m.computer === true && min > 1) errors.push('computer: играть без телефонов можно, только если players.min равно 1');
  if (m.order !== undefined && !Number.isFinite(m.order)) errors.push('order: нужно число');
  if (m.needs !== undefined && !(Array.isArray(m.needs) && m.needs.every(n => ['tilt', 'mic'].includes(n)))) errors.push('needs: массив из "tilt" и "mic"');
  if (m.rules !== undefined) {
    if (!Array.isArray(m.rules) || m.rules.length > 3) errors.push('rules: массив, не больше трёх карточек');
    else m.rules.forEach((r, i) => {
      if (![r?.title, r?.text].every(v => typeof v === 'string' && v.trim())) errors.push(`rules[${i}]: нужны title и text, обе строки непустые`);
      else {
        if ([...r.title].length > 16) warnings.push(`rules[${i}].title: ${[...r.title].length} знаков, помещается 16`);
        if ([...r.text].length > 70) warnings.push(`rules[${i}].text: ${[...r.text].length} знаков, помещается 70`);
      }
      if (r?.icon !== undefined && !ICONS.includes(r.icon)) errors.push(`rules[${i}].icon: нет иконки «${r.icon}». Есть: ${ICONS.join(', ')}`);
    });
  }
  for (const key of Object.keys(m)) if (!KNOWN.includes(key)) warnings.push(`Поля ${key} в паспорте нет, лаунчер его не прочитает`);
  if (m.status !== 'soon' && !has('index.html')) errors.push('Нет public/index.html');
  if (!has('art.jpg')) warnings.push('Нет public/art.jpg: вместо арта будет ровный фон');
  if (!has('thumb.jpg')) warnings.push('Нет public/thumb.jpg: на карточке будет art.jpg или только название');

  const url = file => has(file) ? `/games/${id}/${file}?v=${Math.round(fs.statSync(path.join(pub, file)).mtimeMs)}` : null;
  const game = errors.length ? { id, title: typeof m.title === 'string' ? m.title : id } : {
    id, title: m.title, tile: m.tile ?? m.title, description: m.description, players: { min, max }, playersText: m.playersText ?? playersText({ min, max }),
    button: m.button ?? 'Играть', soon: m.status === 'soon', order: m.order ?? 100, rules: m.rules ?? [], needs: m.needs ?? [],
    computer: !!m.computer, lateJoin: !!m.lateJoin, onLost: m.onLost ?? 'pause', adapter: has(ADAPTER), art: url('art.jpg'), thumb: url('thumb.jpg') ?? url('art.jpg'),
  };
  return { game, errors, warnings };
}
