import { inlineIcons, seat } from '../lib/dom.js';
import { Host } from './host.js';
import { listenComputer, Repeater } from './input.js';
import { Match } from './match.js';
import { Phones } from './phones.js';
import * as S from './screens.js';
import { Shell } from './shell.js';
import { play as sound, setVolume, soundLocked, unlockSound } from './sound.js';

const query = new URLSearchParams(location.search), { body } = document;
let opened = { force: query.has('force'), launch: query.has('launch') }; // только на первый раз: после обрыва связи окно никого не вытесняет
const socket = io({ path: '/io', autoConnect: false, reconnectionDelayMax: 2000, auth: send => send({ role: 'tv', id: sessionStorage.screen ??= crypto.getRandomValues(new Uint32Array(2)).join(''), playing: match.running, asks: shell.has('taken') || shell.has('busy'), ...opened }) });
socket.on('connect', () => { opened = null; });
const phones = new Phones(socket), shell = new Shell(phones), host = new Host(document.getElementById('game')), match = new Match(shell, host, phones, socket);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- настройки ---------- */
function applySettings() {
  const { sounds, hints } = shell.settings;
  body.classList.toggle('calm', !!shell.settings.calm || calm.matches);
  body.classList.toggle('nohints', !hints);
  setVolume(sounds / 10);
}
calm.addEventListener('change', applySettings);
function change(next) {
  shell.settings = { ...shell.settings, ...next };
  socket.emit('settings', shell.settings); applySettings();
  host.post('settings', { settings: { ...shell.settings, calm: body.classList.contains('calm') } });
  shell.refresh();
}
const layer = make => { const l = shell.open(make(() => shell.close(l))); return l; };
const openHelp = () => layer(back => S.help(shell, { back }));
const askPower = () => layer(back => S.ask(shell, { name: 'power', title: 'Выключить «Пульт»?', text: 'Телефоны отключатся. Настройки и рекорды сохранятся.', no: 'Остаться', yes: 'Выключить', back, act: shutdown }));
function openSettings({ back = () => shell.closeTo(shell.has('empty') ? 'empty' : 'home'), phone, inGame } = {}) {
  if (shell.has('settings')) return;
  shell.open(S.settings(shell, {
    change, phone, inGame, back, preview: key => key === 'sounds' && sound('ok'), help: inGame ? null : openHelp,
    about: () => layer(close => S.about(shell, { back: close, phone })), power: shell.local && !inGame ? askPower : null,
  }));
}
match.settings = openSettings;

let off = false, first = true;
function shutdown() { socket.emit('shutdown'); goodbye(); setTimeout(() => window.close(), 700); }
// На этом компьютере новый запуск откроет своё окно, старое ему не мешает. Телевизор со своим браузером ждёт и вернётся сам.
function goodbye() {
  if (off) return;
  off = true; match.close(); if (!shell.top) shell.open(home); shell.closeTo('home');
  shell.open(S.message(shell, { name: 'off', iconName: 'power', title: 'Пульт выключен', text: shell.local ? 'Окно можно закрыть.' : 'Экран вернётся сам, когда его включат снова.', scrim: 'plain' }));
  if (shell.local) setTimeout(() => socket.disconnect(), 300);
}

/* ---------- главный экран ---------- */
const home = S.home(shell, { play: game => match.play(game), settings: () => openSettings(), power: askPower, add: () => layer(back => S.join(shell, { back, help: openHelp, asked: true })) });
match.help = openHelp;

// Сервер помнит, кто есть и у кого какой номер, а жив ли телефон, точнее знает сам экран
let known = [], epoch = 0;
function setPlayers(list, quiet = false) {
  known = list;
  const before = shell.players;
  shell.players = list.map(p => ({ ...p, online: phones.alive(p.id) ?? p.online }));
  for (const p of before) if (!shell.player(p.id)) phones.forget(p.id);
  if (!quiet) for (const p of shell.players) {
    const old = before.find(b => b.id === p.id);
    if (!old) { sound('join'); if (!['lobby', 'game', 'countdown'].includes(shell.top?.name)) shell.toast({ key: p.id, player: p, title: `${p.name} в игре`, text: seat(p.number) }); }
    else if (old.online && !p.online && !match.running && !shell.has('taken')) sound('lost');
  }
  shell.updateLead();
  match.sync(before);
  shell.refresh();
  if (shell.online.some(p => !before.some(b => b.id === p.id && b.online))) { shell.wake(); match.joined(); }
}
phones.onlink = id => { hold.clear(id); setPlayers(known); }; // палец с пропавшего телефона стрелку больше не держит

/* ---------- сервер ---------- */
let build = 0, serverBuild = 0;
socket.on('hello', m => {
  if (build && m.build !== build) { if (!match.game) return location.reload(); } else build = m.build; // «Пульт» обновили, а окно открыто с прошлого раза. Идёт партия: перезагрузимся, когда выйдут в меню
  serverBuild = m.build;
  Object.assign(shell, { version: m.version, dev: m.dev, local: m.local, games: m.games, problems: m.problems, settings: m.settings, join: m.join });
  applySettings(); clearTimeout(lostTimer); shell.wake(); off = false;
  for (const name of ['off', 'offline', 'taken', 'busy']) { const l = shell.find(name); if (l) shell.close(l); }
  if (first) {
    first = false; if (!shell.top) shell.open(home); setPlayers(m.players, true);
    const cut = sessionStorage.playing; delete sessionStorage.playing;
    if (cut) shell.toast({ key: 'cut', iconName: 'restart', title: 'Игра прервалась', text: `${cut}: экран обновили` });
    if (m.dev) develop();
  } else {
    // Сервер перезапустился и никого не помнит: держим места, телефоны вернутся сами за пару секунд
    const lost = m.epoch !== epoch ? known.filter(p => !m.players.some(q => q.id === p.id || q.number === p.number)).map(p => ({ ...p, online: false })) : [];
    phones.again(); setPlayers([...m.players, ...lost].sort((a, b) => a.number - b.number)); waiting = lost;
    if (match.game) match.tell();
  }
  epoch = m.epoch; emptyMenu();
});
let waiting = [];
match.free = id => { waiting = waiting.filter(p => p.id !== id); socket.emit('kick', id); setPlayers(known.filter(p => p.id !== id)); };
socket.on('players', list => {
  waiting = waiting.filter(p => !list.some(q => q.id === p.id || q.number === p.number));
  setPlayers([...list, ...waiting].sort((a, b) => a.number - b.number));
});
// На место пропавшего сел другой телефон. Говорим всем: вместе с местом он видит и тайну игрока
socket.on('moved', id => { const p = shell.player(id); if (p) shell.toast({ key: id, player: p, title: `${p.name}: другой телефон`, text: 'Номер, имя и счёт прежние' }); });
socket.on('games', (games, problems) => { Object.assign(shell, { games, problems }); emptyMenu(); shell.refresh(); });
socket.on('join', join => { shell.join = join; shell.refresh(); });
socket.on('unsaved', () => shell.toast({ key: 'unsaved', iconName: 'warning', title: 'Не сохраняется', text: 'На диске нет места или папка .data закрыта для записи' }));

// Показываем только поверх меню: посреди партии и на других экранах подождёт
function emptyMenu() {
  const l = shell.find('empty');
  if (shell.games.length) { if (l) shell.close(l); } else if (!l && !first && shell.top?.name === 'home') shell.open(S.empty(shell, { settings: () => openSettings(), power: askPower }));
}

let lostTimer = null;
socket.on('disconnect', () => {
  if (off) return;
  clearTimeout(lostTimer);
  lostTimer = setTimeout(() => {
    match.pause(null);
    if (!shell.has('offline')) shell.open(S.message(shell, { name: 'offline', iconName: 'warning', title: 'Пульт не отвечает', text: 'Похоже, его выключили на компьютере. Запустите снова, и экран вернётся сам.', scrim: 'plain' }));
  }, 1500);
});
socket.on('off', goodbye);

// Экран один: второе окно просит разрешения, а не отбирает телефоны молча
const elsewhere = (name, title, text, label) => {
  clearTimeout(lostTimer); off = false; match.close(); // связь есть, просто экран не здесь
  if (!shell.top) shell.open(home); shell.closeTo('home');
  shell.open(S.message(shell, { name, iconName: 'info', title, text, buttons: [[label, () => socket.emit('take')]], scrim: 'plain' }));
};
socket.on('busy', () => elsewhere('busy', 'Экран уже открыт', 'Меню и игра идут в другом окне. Можно показывать их здесь.', 'Показывать здесь'));
socket.on('taken', () => elsewhere('taken', 'Экран в другом окне', 'Меню и телефоны теперь там.', 'Вернуть сюда'));

/* ---------- нажатия ---------- */
const used = shell.used = what => { body.classList.toggle('by-keys', what === 'keys'); body.classList.add('idle'); }; // курсор мыши прячем сразу
const computer = listenComputer({ command: cmd => { unlockSound(); shell.command(cmd); }, moved: e => shell.moved(e.target), used });
addEventListener('pointerdown', unlockSound);

const hold = new Repeater((cmd, id) => shell.command(cmd, id));
shell.onscreen = () => {
  hold.clear(); computer.release();
  if (match.game) return;
  if (serverBuild !== build) location.reload(); else if (!shell.games.length) setTimeout(emptyMenu);
};
phones.onkey = (id, cmd, down, screen) => {
  if (!['up', 'down', 'left', 'right', 'ok', 'back', 'menu'].includes(cmd)) return;
  if (!down) return hold.up(id, cmd);
  if (id !== shell.holder || screen !== shell.screen) return; // нажали на прошлом экране
  used('phone'); hold.down(id, cmd);
};
phones.onask = (id, m) => {
  if (m.t === 'pause') { if (match.canPause(id)) { used('phone'); match.pause(id); } }
  else if (m.t === 'act' && m.s === shell.screen) { if (m.id === 'take') shell.take(id); else if (m.id === 'give' && id === shell.holder) shell.give(); else if (m.id === 'back') shell.command('back', id); }
  else if (m.t === 'need') match.answered(id, m);
  else if (m.t === 'log') socket.emit('log', `телефон ${shell.player(id)?.number}: ${m.text}`);
};

/* ---------- экран не гаснет, спрятанная вкладка ставит паузу ---------- */
const awake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); };
document.addEventListener('visibilitychange', () => { if (document.hidden) match.pause(null); else awake(); });
addEventListener('focus', () => { if (match.phase === 'playing') host.focus(true); });
awake();

// Обычный браузер не даёт звук, пока по странице не щёлкнули. Окно, которое открывает npm start, даёт сразу.
setTimeout(() => {
  if (!soundLocked() || !shell.settings.sounds) return;
  shell.toast({ key: 'sound', iconName: 'sound-off', title: 'Звук пока выключен', text: 'Щёлкните мышью или нажмите любую клавишу', ms: 0 });
  const t = setInterval(() => { if (!soundLocked()) { clearInterval(t); shell.dismiss('sound'); } }, 500);
}, 2500);

/* ---------- режим разработчика: /tv?play=zanos&phones=2&quick ---------- */
function develop() {
  window.tv = { shell, match, host, phones, socket };
  match.speed = Number(query.get('speed')) || 1;
  const id = query.get('play'), need = Number(query.get('phones') ?? 0);
  if (!id) return;
  setTimeout(() => { if (shell.online.length < need && shell.top?.name === 'home') layer(back => S.join(shell, { back, help: openHelp })); }, 1200); // ждём живые телефоны: показываем, как войти
  const t = setInterval(async () => {
    if (shell.online.length < need) return;
    clearInterval(t);
    const { game, problem } = await socket.emitWithAck('game', id);
    if (!game) return shell.toast({ iconName: 'warning', title: `Игра «${id}» не открылась`, text: problem ?? 'Такой папки нет в Games', ms: 0 });
    home.choose(id); match.load(game, shell.online.slice(0, game.players.max).map(p => p.id), { quick: query.has('quick') });
  }, 200);
}

await Promise.all([inlineIcons(), document.fonts.load('800 20px Unbounded', 'Пульт'), document.fonts.load('700 20px "Golos Text"', 'Пульт')]).catch(() => {});
socket.connect();
