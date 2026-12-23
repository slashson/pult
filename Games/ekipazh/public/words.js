// Что написано на кнопках. Слова до 12 букв: длиннее на кнопку не влезут.
import { KEYS, MIX } from './rules.js';

// Первый отрезок: понятные слова, на слух не похожи друг на друга
export const PLAIN = ['Шлюз', 'Питание', 'Тревога', 'Перезапуск', 'Насос', 'Радар', 'Якорь', 'Щит', 'Антенна', 'Двигатель', 'Фонарь', 'Магнит', 'Кислород', 'Вентиль', 'Рычаг', 'Топливо', 'Компас', 'Лебёдка', 'Экран', 'Обогрев',
  'Генератор', 'Домкрат', 'Лазер', 'Аптечка', 'Зажигание', 'Холодильник', 'Кофеварка', 'Пылесос', 'Телескоп', 'Батарея', 'Багажник', 'Дворники', 'Поворотник', 'Будильник', 'Уборка', 'Ёлочка'];

// Эхо: внутри восьмёрки всё похоже. Вдвоём играют одной восьмёркой, вчетвером двумя
export const ECHO = [
  ['Люк', 'Лук', 'Жук', 'Звук', 'Стук', 'Крюк', 'Трюк', 'Паук'],
  ['Вектор', 'Сектор', 'Лектор', 'Ректор', 'Детектор', 'Проектор', 'Прожектор', 'Инспектор'],
  ['Шлюз', 'Шлюпка', 'Шланг', 'Шлем', 'Шлейф', 'Шляпа', 'Шлёпки', 'Шлагбаум'],
  ['Бак', 'Гамак', 'Мак', 'Маяк', 'Кулак', 'Колпак', 'Башмак', 'Рюкзак'],
  ['Капкан', 'Клапан', 'Карман', 'Капитан', 'Кафтан', 'Кабан', 'Каштан', 'Канкан'],
  ['Турбина', 'Кабина', 'Машина', 'Пружина', 'Корзина', 'Картина', 'Малина', 'Резина'],
  ['Кот', 'Крот', 'Рот', 'Флот', 'Пилот', 'Компот', 'Живот', 'Бегемот'],
  ['Парус', 'Парад', 'Паром', 'Пароль', 'Парик', 'Паркет', 'Парашют', 'Парафин'],
];

// Числа парами, которые путают в шуме: 56 и 65, 15 и 50
export const COUNT = [[56, 65], [57, 75], [67, 76], [58, 85], [68, 86], [78, 87], [15, 50], [16, 60], [17, 70], [18, 80], [19, 90], [12, 20], [13, 30]];

export const STUFF = ['Штука', 'Штучка', 'Штуковина', 'Крутилка', 'Фигулька', 'Загогулина', 'Закорючка', 'Фитюлька', 'Финтифлюшка', 'Прибамбас', 'Примочка', 'Пищалка', 'Бандура', 'Пимпочка', 'Железяка', 'Шпунтик', 'Винтик', 'Тарахтелка', 'Крякозябра', 'Каракуля', 'Ерундовина'];

// Картинка это предмет и то, что к нему приделали: «рыба с усами», «чайник на колёсах»
export const THINGS = { fish: 'рыба', pot: 'чайник', shroom: 'гриб', heart: 'сердце', cactus: 'кактус', boot: 'сапог' };
export const EXTRAS = { horns: 'с рогами', beard: 'с усами', wings: 'с крыльями', wheels: 'на колёсах', crown: 'в короне', legs: 'на ножках' };

// Рожи: каждую можно показать лицом и одной рукой, в другой телефон
export const FACES = { tongue: 'язык', wink: 'подмигнуть', puff: 'надуть щёки', kiss: 'поцелуй', hush: 'тсс', pig: 'пятачок', mustache: 'усы', listen: 'не слышу', phone: 'алло', sleep: 'спать', palm: 'рука-лицо', scream: 'ужас', unicorn: 'единорог', spy: 'подзорная труба', cross: 'косые глаза', yawn: 'зевок', cry: 'плач', rage: 'злость', salute: 'честь', stink: 'зажать нос' };

export const pick = (list, random) => list[Math.floor(random() * list.length)];
export function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

const text = (kind, words) => words.map(word => ({ kind, text: String(word) }));
const art = (kind, names) => names.map(name => ({ kind, art: name }));

const DECK = {
  // Слова с одинаковым началом или в рифму вместе не раздаём, пока хватает других: путаница начнётся со второго отрезка
  plain(count, random) {
    const seen = new Set(), rest = [], out = [];
    for (const word of shuffle(PLAIN, random)) { const parts = [word.slice(0, 2), `-${word.slice(-3)}`]; if (parts.some(p => seen.has(p))) rest.push(word); else { for (const p of parts) seen.add(p); out.push(word); } }
    return text('plain', [...out, ...rest].slice(0, count));
  },
  echo: (count, random) => text('echo', shuffle(ECHO, random).flatMap(set => shuffle(set, random)).filter((w, i, all) => all.indexOf(w) === i).slice(0, count)),
  count: (count, random) => text('count', shuffle(COUNT, random).flat().slice(0, count)),
  stuff: (count, random) => text('stuff', shuffle(STUFF, random).slice(0, count)),
  // Каждый предмет и каждая приделка встречаются хотя бы дважды: иначе хватило бы одного слова «рыба»
  sign(count, random) {
    const things = shuffle(Object.keys(THINGS), random), extras = shuffle(Object.keys(EXTRAS), random), out = [], size = count > 12 ? 5 : 4;
    for (let shift = 0; out.length < count; shift++) for (let i = 0; i < size && out.length < count; i++) out.push(`${things[i]}.${extras[(i + shift) % size]}`);
    return art('sign', out);
  },
  face: (count, random) => art('face', shuffle(Object.keys(FACES), random).slice(0, count)),
};

// Кнопки на весь экипаж: массив пультов по четыре
export function deal(kind, crew, random) {
  const all = crew * KEYS;
  if (kind !== 'mix') { const deck = shuffle(DECK[kind](all, random), random); return Array.from({ length: crew }, (_, i) => deck.slice(i * KEYS, (i + 1) * KEYS)); }
  // Посадка: у каждого четыре разных вида кнопок
  const decks = Object.fromEntries(MIX.map(k => [k, DECK[k](Math.max(8, all), random)]));
  return Array.from({ length: crew }, (_, i) => shuffle(shuffle(MIX, random).slice(0, KEYS), random).map(k => decks[k].splice(k === 'echo' || k === 'count' ? 0 : i % 3, 1)[0]));
}

// Как назвать кнопку словами: для «Разбора» на телевизоре и для проверки
export const nameOf = key => key.text ?? (key.kind === 'face' ? FACES[key.art] : key.art.split('.').map((part, i) => (i ? EXTRAS : THINGS)[part]).join(' '));
