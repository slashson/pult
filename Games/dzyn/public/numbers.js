// Все числа игры в одном месте. Длина: радиус стола 10, время в секундах.
export const TABLE = 10, MUG = 1.15, HANDS = 12.7, FLOOR = -11;
export const PUSH = 8.5, PUSH_MORE = 12, PUSH_COOL = .34;        // толчок: самый слабый, прибавка за полный замах, перезарядка
export const CHARGE = 1.1, FLICK = .42;                          // за сколько секунд копится полный замах; сколько силы даёт просто резкий свайп
export const EDGE = .62;                                         // кружка держится, пока её середина не зашла за край на столько: можно успеть отскочить
export const BRACE = .55, BRACE_COOL = 1.3, BRACE_MASS = 5;      // упор: сколько держит, перезарядка, во сколько раз тяжелее
export const GRIP = 1.9, GRIP_WET = .95, TOP_SPEED = 24;        // трение о стол
export const CREDIT = 3, BACK = 1.5;                                        // столько секунд после касания падение засчитывают задевшему; через BACK ставят запасную кружку
export const START = 6.4;                                        // на таком круге кружки стоят в начале раунда
export const BOTTLE_FROM = .4, BOTTLE_UP = .09, BOTTLE_TOP = 3, BOTTLE_KICK = 1.4; // бутылка: скорость в начале, прибавка за секунду, предел, как сильно отбрасывает
export const SWAY_FROM = 2, SWAY_UP = .2, SWAY_TOP = 6.5;          // качка: как сильно тянет под уклон
export const NUT_SPEED = 23, NUT_HIT = 7, NUT_COOL = 1;
export const RING = 1.6, SHRINK_FROM = 14, SHRINK_EVERY = 6.5, SHRINK_WARN = 1.7, LAST_CALL = 42; // стол теряет кольца, а в LAST_CALL падает целиком
export const RINGS = [10, 8.4, 6.8, 5.2, 3.6];
export const FUSE = 6.5, INTRO = 3.2, OVER = 5.2;
export const PAW_WARN = 1.15, PAW_AIM = .65, PAW_HIT = .26, PAW_BACK = .5, PAW_REACH = 15, PAW_WIDE = 1.75, PAW_FAR = 6; // PAW_AIM: столько секунд полоса ещё ползёт за жертвой; WIDE половина ширины полосы, FAR докуда достаёт
export const WIN = 3, KILL = 1, KILL_CROWN = 2;
export const ROUNDS = {
  warm: { title: 'Разминка', text: 'Столкните всех со стола' },
  wet: { title: 'Разлили пиво', text: 'Стол скользкий. Тормозите заранее', wet: true },
  cat: { title: 'Незваный гость', text: 'Полоса покраснела: туда сейчас ударят', cat: true },
  bottle: { title: 'Бутылочка', text: 'Она крутится всё быстрее', bottle: 4.6 },
  sway: { title: 'Качка', text: 'Стол кренится. Держитесь повыше', sway: true },
  bomb: { title: 'Горячая кружка', text: 'Фитиль горит. Заденьте другого, чтобы передать', bomb: true },
  final: { title: 'Последний заказ', text: 'Бутылка, гость и очки вдвойне', bottle: 3.8, cat: true, double: true },
};

// Локации. shape: round или square (скруглённый квадрат), hole: дыра посередине, grip: трение, sway: качает всегда, walls: бортики [угол, половина дуги], пока цело внешнее кольцо
export const SQUARE = .9, CORNER = 3;
export const ARENAS = {
  bar: { title: 'Бар', text: 'Круглый стол, всё честно', shape: 'round' },
  raft: { title: 'Плот', text: 'Квадратный, и его качает на волнах', shape: 'square', sway: 1.5 },
  rink: { title: 'Каток', text: 'Скользко, зато есть бортики', shape: 'round', grip: 1.25, walls: [[Math.PI / 2, .5], [Math.PI * 7 / 6, .5], [Math.PI * 11 / 6, .5]] },
  roof: { title: 'Крыша', text: 'Посередине дыра', shape: 'round', hole: 2.1 },
};
export const CHOOSE = 15;

// Бонусы падают сверху, подбирает тот, кто коснулся. time: сколько действует
export const ITEM_FIRST = 3.5, ITEM_EVERY = 4.2, ITEM_MOST = 3, ITEM_LIFE = 9, ITEM_R = .95;
export const ITEMS = {
  big: { title: 'Великан', time: 8 },        // крупнее и вдвое тяжелее
  pepper: { title: 'Перец', time: 7 },       // толчки сильнее и чаще
  shield: { title: 'Спасатель', time: 0 },   // один раз вернёт на стол
  boom: { title: 'Хлопушка', time: 0 },      // сразу разбрасывает всех вокруг
  ice: { title: 'Гололёд', time: 5 },        // соперники скользят
  swirl: { title: 'Путаница', time: 4 },     // у соперников всё наоборот
  spare: { title: 'Запасная', time: 0 },     // ещё одна кружка
};
export const BIG = 1.6, BIG_MASS = 2.2, PEPPER = 1.3;

// Насколько точка зашла за край стола (меньше нуля: стоит на столе) и куда там падать
export function edge(arena, radius, hole, x, y) {
  let d, nx, ny; const len = Math.hypot(x, y);
  if (arena.shape === 'square') {
    const half = radius * SQUARE, c = Math.min(CORNER, half), qx = Math.abs(x) - half + c, qy = Math.abs(y) - half + c, sx = Math.sign(x) || 1, sy = Math.sign(y) || 1;
    if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy); d = l - c; nx = qx / l * sx; ny = qy / l * sy; } else if (qx > qy) { d = qx - c; nx = sx; ny = 0; } else { d = qy - c; nx = 0; ny = sy; }
  } else { d = len - radius; nx = len ? x / len : 1; ny = len ? y / len : 0; }
  if (hole && radius && hole - len > d) { d = hole - len; nx = len ? -x / len : 1; ny = len ? -y / len : 0; }
  return { d, nx, ny };
}
