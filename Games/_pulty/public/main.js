const $ = id => document.getElementById(id), lines = [];
const PADS = [
  { type: 'buttons', buttons: [{ id: 'a', label: 'Питание', icon: 'power' }, { id: 'b', label: 'Шлюз', icon: 'lock' }, { id: 'c', label: 'Тревога', icon: 'warning' }, { id: 'd', label: 'Перезапуск', icon: 'restart' }] },
  { type: 'touch', title: 'Бей свайпом', text: 'Резче свайп, сильнее удар' },
  { type: 'stick', title: 'Едем', buttons: [{ id: 'gas', label: 'Газ' }, { id: 'stop', label: 'Стоп' }] },
  { type: 'tilt', mode: 'wheel', buttons: [{ id: 'gas', label: 'Газ' }, { id: 'stop', label: 'Стоп' }] },
  { type: 'tilt', mode: 'aim' },
  { type: 'choice', key: 1, title: 'Кто крот?', confirm: 'Голосовать', options: 'players' },
  { type: 'choice', key: 2, title: 'Чай или кофе?', confirm: false, options: [{ id: 'tea', label: 'Чай' }, { id: 'coffee', label: 'Кофе' }] },
  { type: 'text', key: 1, title: 'Придумай имя кораблю', placeholder: 'Например, Заря', max: 20 },
  { type: 'text', key: 2, title: 'О чём игра?', max: 300 },
  { type: 'draw', key: 1, title: 'Обведи круг', confirm: 'Готово' },
  { type: 'draw', key: 2, title: 'Нарисуй кота', buttons: [{ id: 'clear', label: 'Стереть' }, { id: 'skip', label: 'Пропустить' }] },
  { type: 'voice', title: 'Держи и говори' },
  { type: 'secret', title: 'Твоя роль', text: 'Ты крот', icon: 'crown' },
  { type: 'notice', icon: 'timer', title: 'Жди хода', text: 'Сейчас ходит Лера' },
  { type: 'page', data: { word: 'привет' } },
];
let at = 0;
const got = window.got = []; // для автоматической проверки
const say = (name, m = {}) => { const { player, ...rest } = m; got.push({ name, player: player?.id, ...rest }); lines.unshift(`${Pult ? $('title').dataset.t : ''} ${name} ${player?.name ?? ''} ${JSON.stringify(rest).slice(0, 110)}`); lines.length = Math.min(lines.length, 14); $('log').textContent = lines.join('\n'); };
function show(i) {
  at = (i + PADS.length) % PADS.length; const pad = PADS[at];
  $('title').textContent = `${at + 1}. ${pad.type}${pad.mode ? ` ${pad.mode}` : ''}`;
  Pult.pad(pad.options === 'players' ? { ...pad, options: Pult.players.map(p => ({ id: p.id, player: p })) } : pad);
}
window.show = show;
for (const name of ['start', 'pause', 'resume', 'press', 'release', 'swipe', 'tap', 'draw', 'answer', 'voice', 'message', 'join', 'leave']) Pult.on(name, m => say(name, m?.blob ? { player: m.player, size: m.blob.size, seconds: m.seconds } : m));
Pult.loop((dt, time) => {
  $('title').dataset.t = time.toFixed(1);
  $('people').replaceChildren(...Pult.players.map(p => { const el = document.createElement('div'); el.style.setProperty('--c', p.color); el.textContent = `${p.number} ${p.name} ${p.online ? '' : 'нет связи'} x ${p.x.toFixed(2)} y ${p.y.toFixed(2)} ${p.touching ? 'палец' : ''} ${p.draft ?? ''}`; return el; }));
});
addEventListener('keydown', e => { if (e.key === ']') show(at + 1); if (e.key === '[') show(at - 1); if (e.key === 'f') Pult.finish({ scores: Pult.players.map(p => ({ player: p, score: p.number * 10 })) }); });
show(0);
Pult.ready();
