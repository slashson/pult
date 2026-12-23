// Все числа игры в одном месте. Время в секундах, расстояния в долях сцены.
export const N = {
  // Порядок партии
  again: 10,                  // «тот же рассказ или новый?» перед повторной партией
  tell: 75, tellHurry: 22,    // на рассказ. Когда половина уже отправила, остаётся не больше tellHurry
  tellSolo: 60,
  buildStory: 5.6, buildMany: 4.2, buildTitle: 5.5,   // на один рассказ: когда игроков мало и когда их пять и больше
  draw: 42, drawMore: 14,     // на рисунок героя. Когда все герои готовы, ещё drawMore на врага и вещи
  card: 5, count: 1.2, scores: 4.6, scoresLast: 5.4,  // карточка раунда, «внимание», очки после раунда
  name: 11, poster: 7.5,
  rounds: 5,                  // коротких игр в партии
  many: 5,                    // с этого числа рассказов сборка идёт быстрее

  // Очки за место: первый получает top, дальше меньше. Последний раунд вдвое
  top: 10, curve: 1.15, lastTimes: 2,

  // Погоня: две кнопки по очереди
  race: { time: 25, length: 100, step: 1.02, drag: 2.3, push: 3.5, trip: .55, foe: 2.55, foeStart: -13, kick: 7.5, kickEvery: 2.6 },
  // Воришки: хватай нужное слово
  grab: { signs: 13, first: 1.75, last: 1.05, gap: .42, points: [3, 2, 1], wrong: 1, stun: 1.3, targets: .42 },
  // Скакалка: волны от Микрофона
  jump: { waves: 15, travel: 2.3, fast: 1.45, gapFirst: 2.25, gapLast: 1.15, air: .6, early: .04, combo: 3 },
  // Звездопад: беги и лови
  catch: { time: 29, speed: .62, accel: 7, fall: 2.9, fallFast: 1.95, every: .62, foe: .24, gold: .1, hand: .058, stun: 1.1, bump: .052 },
  // Подделка: рисунок по памяти
  fake: { show: 4.8, draw: 25, reveal: 7 },
  // Караоке: слоги в ритм
  karaoke: { beat: .46, lead: 1.1, early: .16, late: .24, tail: .9 },
  // Память и Сговор
  quiz: { ask: 9, reveal: 2.9, right: 10, speed: 5 },
  vote: { ask: 9, reveal: 3.4 },
  // Жадность: держи, пока не лопнуло
  greedy: { goes: 4, ready: 1.4, burstFrom: 1.7, burstTo: 7.4, show: 2.1, grow: 1.35 },
  // Битва: свои слова против общего врага
  boss: { time: 34, hp: 15, freezeEvery: 8.2, freeze: 1.9, warn: .75, stun: 1.2, wrong: .55, finish: .16 },

  // Микрофон-соперник в одиночной игре: 0 спит, 1 безупречен
  rival: .58, rivalStep: .05,
};
