// Все числа и тексты «Экипажа» в одном месте. Время в секундах, корпус в процентах.
// Меняете числа: прогоните node people.mjs, он сыграет сотни партий моделью людей и покажет, как часто долетают.

export const KEYS = 4;                                   // кнопок у каждого

// Массивы по составу: [вдвоём, втроём, вчетвером]
export const by = (list, crew) => list[Math.min(list.length - 1, Math.max(0, crew - 2))];

export const HULL = {
  full: 100,
  miss: [13.2, 9.9, 8.6], rank: .05,                     // сколько снимает пропущенное поручение
  low: .4, slope: 1.2,                                   // целый корабль мнётся быстро, а последние проценты держатся долго: множитель от .4 до 1.6
  crowd: .5, crowdFor: 1.4,                              // второй пропуск сразу за первым бьёт вполсилы: иначе четыре подряд хоронят без борьбы
  heal: .4,                                              // верное нажатие чинит
  rest: 8,                                               // ремонт между отрезками
};

// Сколько секунд на поручение: отрезок × что на кнопке × темп экипажа
export const ORDER = {
  time: [[7.6, 6, 5.6, 5.4, 4.9], [7.8, 6.2, 5.8, 5.6, 5.1], [8, 6.4, 6, 5.8, 5.3]], // [состав][отрезок]
  kind: { plain: 1, echo: 1, count: 1, stuff: 1.05, sign: 1.3, face: 1.4 },
  pair: 1.45,                                            // на двойное времени больше
  late: .7,                                              // столько прощаем после нуля
  gap: [.7, 1.7], first: 2.6, afterMiss: .9,             // пауза перед следующим словом; в начале игры слова приходят по одному
  pairFrom: 2, pairOdds: .22, together: 1.2,             // двойные: с третьего отрезка, как часто, насколько могут разойтись нажатия
  ownLoad: 2,                                            // больше стольких чужих слов сразу на одного не вешаем
};

// Темп сам находит грань экипажа: быстрое нажатие чуть ускоряет корабль, пропуск чуть замедляет. Число это множитель времени на слово
export const PACE = { up: [.019, .015, .012], down: [.055, .045, .04], easy: .55, min: .55, max: 1.35, rank: .97, ranks: 6 };  // rank: каждый следующий рейс начинается быстрее и предел у него выше

// Нажали то, чего никто не просил: пульт замыкает. Подряд дольше, поэтому жать всё наугад невыгодно
export const SHORT = { time: [1.1, 2.2, 3.5, 5], memory: 8, doneGrace: 1.2, lateGrace: 2.6, calm: .9 };

export const LEG = { time: 60, boost: .2, orders: [21, 28, 34] }; // длина отрезка; сколько пути дают верные нажатия хорошего экипажа

export const EVENTS = {
  rock: { first: 3.8, beat: .8, next: 2.4, window: .5, reload: .9, after: 1.7, damage: 10, heal: 4 },
  whale: { grace: 1.5, hold: 4.3, after: 2.4, damage: 8, heal: 5, gift: .06 },
};
export const BRAKE = { time: 7.5, taps: 30 };            // посадка: сколько длится и сколько раз каждому нажать для самой мягкой

export const TIME = { intro: 7, briefing: 3.4, title: 4.6, redeal: 3.4, lost: 8.5, won: 8.5 };

/* ---------- отрезки пути ---------- */
// kind: что на кнопках. tip: одна строка на телевизоре. events: на какой доле отрезка что случится
export const LEGS = {
  start: { kind: 'plain', title: 'Взлёт', tip: 'Слово на телефоне? Кричите его! Кнопка у другого.', events: [] },
  echo: { kind: 'echo', title: 'Эхо', tip: 'Все слова похожи. Кричите чётче!', events: [[.45, 'rock']] },
  count: { kind: 'count', title: 'Сбой счётчика', tip: 'Вместо слов числа. Не перепутайте!', events: [[.45, 'rock']] },
  stuff: { kind: 'stuff', title: 'Склероз компьютера', tip: 'Он забыл, что как называется. Кричите что есть!', events: [[.5, 'whale']] },
  signs: { kind: 'sign', title: 'Надписи стёрлись', tip: 'Остались картинки. Описывайте словами!', events: [[.5, 'whale']] },
  vacuum: { kind: 'face', title: 'Вакуум', tip: 'Воздух вышел, звука нет. Молчите и корчите рожи!', events: [] },
  landing: { kind: 'mix', title: 'Посадка', tip: 'Теперь всё сразу и быстрее. Держитесь!', events: [[.3, 'rock'], [.72, 'rocks']] },
};
// Второй и третий отрезки чередуются от партии к партии
export const ROUTE = ['start', ['echo', 'count'], ['signs', 'stuff'], 'vacuum', 'landing'];
export const MIX = ['echo', 'count', 'stuff', 'sign', 'face'];

// Что телефон просит сделать со словом
export const SAY = { plain: 'Кричи!', echo: 'Кричи!', count: 'Кричи!', stuff: 'Кричи!', sign: 'Опиши словами!', face: 'Скорчи рожу!' };
export const SAY_BOTH = 'Нажмите вместе!';           // поручение на двоих: чужая кнопка и своя разом
export const SAY_SILENT = 'Молча покажи!';

// Куда летим. У каждого рейса своя планета, рейс прибавляется, когда долетели
export const PLANETS = [
  { name: 'Пятница', land: '#d98a3d', dry: '#8a4a22', sea: '#0e5568', cloud: '#fff4e8', air: '#59c8ff' },
  { name: 'Отпуск', land: '#e8cf8a', dry: '#4f9a55', sea: '#0a86a8', cloud: '#ffffff', air: '#7df0ff' },
  { name: 'Дача', land: '#5f9e3c', dry: '#3c6b2a', sea: '#2d5f94', cloud: '#f4fbe9', air: '#a5f0a0' },
  { name: 'Борщ', land: '#c43b4d', dry: '#7d1f3b', sea: '#8c1230', cloud: '#fff0ea', air: '#ff9a8a' },
  { name: 'Диван', land: '#8c6cc9', dry: '#533a8f', sea: '#2c2a6b', cloud: '#f3ecff', air: '#c39bff' },
  { name: 'Понедельник', land: '#8d99a6', dry: '#4d5763', sea: '#25303d', cloud: '#e6edf5', air: '#b9d4ee' },
];
export const planet = rank => PLANETS[rank % PLANETS.length];
