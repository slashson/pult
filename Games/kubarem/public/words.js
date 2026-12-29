// Все слова игры. Телевизор говорит со всеми на «вы», телефон с одним на «ты». Имена не склоняем, пол не угадываем
export const BOTS = ['Дубль', 'Шашка', 'Фишка', 'Юла', 'Пешка', 'Дамка', 'Лото', 'Домино']; // по одному на кубик: человек ушёл, и у кубика уже есть имя
const HARD = '\u00a0', WIDE = '\u2003'; // не рвётся на две строки; широкий пробел после места
export const time = t => { const c = Math.round(t * 100); return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')},${String(c % 100).padStart(2, '0')}`; };
export const secs = t => t.toFixed(2).replace('.', ',');
export const nth = n => `${n}-е место`, bot = i => `бот${HARD}${BOTS[i]}`;

export const TV = {
  warm: 'Разминка', gate: 'К воротам!', go: 'Вперёд!', over: 'Время вышло!',
  run: keys => keys ? 'Стрелки: бег' : 'Левый палец: бег', jump: keys => keys ? 'Пробел: прыжок' : 'Правый палец: прыжок',
  state: { none: 'Коснитесь телефона', keys: 'Нажмите стрелку', run: 'Бегите', jump: 'Прыгайте', ready: 'Есть!', gate: 'К воротам!', here: 'Вы здесь', tired: 'Выдохся' },
  finish: (who, n, alone) => n === 1 ? alone ? `Победа! ${nth(n)}` : `Победа: ${who}!` : alone ? `Финиш! ${nth(n)}` : `${who}: ${nth(n)}`, came: who => `${who} в игре`, tail: n => `Осталось ${n}${HARD}с`, win: who => `Победа: ${who}`,
};
export const PHONE = {
  run: 'Бег', jump: 'Прыжок',
  warm: 'Разминка', ready: 'Готово! Беги к воротам', gate: 'Беги к воротам!', race: nth, cup: 'Догоняем своих', sleep: 'Коснись, и побежим',
  finish: n => `Финиш! ${nth(n)}`, watch: 'Забег кончается. В следующем бежишь и ты',
};

// Итоги. rows: по местам, { name, man: это человек, time: null, если не дошёл, left: сколько метров оставалось, sleep }. record: лучшее время людей до этого забега, fresh: теперь оно лучше
export function results(rows, { record = null, fresh = false } = {}) {
  const who = r => r.man ? r.name : `бот${HARD}${r.name}`, men = rows.filter(r => r.man), first = rows[0], best = men[0], at = rows.indexOf(best) + 1, alone = men.length === 1, win = at === 1 && best.time !== null;
  const less = !best || win ? '' : best.time !== null ? `не хватило ${secs(best.time - first.time)}${HARD}с` : `оставалось ${Math.ceil(best.left)}${HARD}м`;
  const mine = !less ? win && rows[1]?.time ? `Отрыв ${secs(rows[1].time - first.time)}${HARD}с.` : '' : alone ? `Вам ${less}.` : best.time !== null ? `${best.name}: ${nth(at)}, ${less}.` : `Ближе всех ${best.name}: ${less}.`;
  return {
    win, title: alone && !win ? `${nth(at)} из ${rows.length}` : TV.win(who(first)),
    text: [alone && !win ? `${TV.win(who(first))}.` : '', mine, fresh ? 'Ваш новый рекорд!' : record ? `Ваш рекорд${HARD}${time(record)}.` : ''].filter(Boolean).join(' '),
    stats: rows.map((r, i) => ({ label: `${i + 1}${WIDE}${who(r)}`, value: r.time !== null ? time(r.time) : r.sleep ? 'спит' : 'в пути' })),
  };
}
