// Экраны меню. Каждая функция возвращает слой для Shell. Тексты и размеры из Figma: «Пульт Patterns».
import { count, h, icon, more, names, needMore, place, plural, together, upper, waitMore } from '../lib/dom.js';
import { Focus, focusable } from './focus.js';
import { Avatar, Button, Chip, fit, Header, HintBar, LevelBar, Loader, MenuRow, PhoneIcon, ProgressBar, QRCard, RuleCard, Toggle } from './parts.js';

const OK = ['ОК', 'Выбрать'];
const TITLES = [12.4, 10.4, 8.8, 7.2, 6];
const rem = n => parseFloat(getComputedStyle(document.documentElement).fontSize) * n;
const page = (...children) => h('div', h('div.page', ...children));
// «Название. Текст», но без точки после «Кто крот?»
const phrases = (...list) => list.filter(Boolean).reduce((a, b) => `${a}${/[.!?…]$/.test(a) ? '' : '.'} ${b}`);
const swap = (el, ...children) => el.replaceChildren(...children.flat(9).filter(Boolean));

// Сколько человек не хватает. Пока телефонов нет совсем, ничего не запираем: сначала покажем QR-код.
const lacking = (shell, game) => shell.online.length ? Math.max(0, game.players.min - shell.online.length) : 0;

/* ---------- лаунчер ---------- */
const TILE = 272 + 24, GROWN = 384 - 272, WIDTH = 1728, SHELF = 1314; // SHELF: сколько места выбранной игре, пока справа стоит код: дальше полка растворяется

export function home(shell, act) {
  let at = -1, tiles = [], shown = '';
  const people = h('div.names'), title = h('h1.title-game'), text = h('p.body'), who = h('span.meta'), whoRow = h('div.who', PhoneIcon(), who);
  const rail = h('div.rail'), counter = h('span.meta.count'), hero = h('div.hero');
  const game = () => shell.games[at];
  // Код для входа всегда на виду: навёл камеру и вошёл. «ОК» на нём открывает крупный код с адресом.
  const card = h('span'), hint = h('span.idle'), hot = h('span.hot');
  const code = focusable(h('button.entry', { type: 'button', tabIndex: -1 }, card, hint, hot), { ok: act.add, left: () => tiles[at], up: () => play.classList.contains('off') ? false : play, right: () => false, down: () => false });
  const toCode = () => code.hidden ? false : code;
  const play = Button('Играть', { ok: () => act.play(game()), up: () => false, right: toCode, down: () => tiles[at], left: () => false }, { kind: 'primary.l' });
  hero.append(title, text, h('div.do', play, whoRow));
  const el = h('div', h('div.home', h('div.top', h('div.logo', 'Пульт'), h('div.pill', people, h('time'))), hero, h('div.row', counter, h('div.shelf', rail)), code));
  const focus = new Focus(el);
  let url = null;

  function Tile(g, i) {
    const need = g.soon ? 0 : lacking(shell, g);
    const tile = h('button.tile', { type: 'button', tabIndex: -1 }, g.thumb && h('img', { alt: '', src: g.thumb }), h('span.shade'), h('span.label', g.tile),
      need ? h('span.reason', icon('players'), upper(more(need))) : g.soon && h('span.badge', 'Скоро'));
    tile.classList.toggle('locked', !!need);
    return focusable(tile, {
      focus: () => select(i), ok: () => act.play(g), stuck: g.soon,
      left: () => tiles[i - 1] ?? false, right: () => tiles[i + 1] ?? toCode(), up: () => play.classList.contains('off') ? false : play, down: () => false,
    });
  }

  function select(i) {
    at = i;
    const g = game(), n = shell.games.length;
    tiles.forEach((t, j) => t.classList.toggle('big', j === i));
    // Соседняя игра слева остаётся на виду: иначе мышью к ней не вернуться
    rail.style.translate = `${-Math.min(Math.max(0, i - 1) * TILE, Math.max(0, n * TILE - 24 + GROWN - (code.hidden ? WIDTH : SHELF))) / 10}rem`;
    counter.textContent = n > 5 ? `${i + 1} из ${n}` : '';
    if (!g) return;
    const need = g.soon ? 0 : lacking(shell, g);
    title.textContent = g.title; text.textContent = g.description;
    fit(title, TITLES, () => rem(120));
    who.textContent = need ? `${g.playersText}, ${needMore(need)}` : g.playersText;
    play.lastElementChild.textContent = g.soon ? 'Скоро' : need ? 'Позвать ещё' : g.button;
    play.classList.toggle('off', g.soon);
    if (shell.top?.name === 'home' || !shell.top) shell.art(g);
  }

  return {
    name: 'home', el, focus, scrim: 'launcher', menu: act.settings,
    get game() { return game(); },
    choose(id) { const i = shell.games.findIndex(g => g.id === id); if (i >= 0) { select(i); focus.set(tiles[i]); } },
    corner: () => [['settings', 'Настройки', act.settings], act.power && shell.local && ['power', 'Выключить', act.power]].filter(Boolean),
    phone(p, chooser) {
      const g = game(), need = g && !g.soon ? lacking(shell, g) : 0;
      if (!need) return null;
      return { k: 'notice', icon: 'players', title: upper(needMore(need)), text: `В игру «${g.title}» играют ${together(g.players.min)}${g.players.max > g.players.min ? ' и больше' : ''}. Зови друзей к телевизору.` };
    },
    refresh() {
      const small = shell.players.length > 4;
      swap(people, shell.players.map(p => small ? Object.assign(Avatar(p, 's'), { title: p.name, className: `avatar s${p.online ? '' : ' away'}` }) : Chip(p)));
      people.classList.toggle('numbers', small);
      const { join } = shell, full = shell.online.length >= 8;
      if (url !== (join?.url ?? '')) {
        url = join?.url ?? ''; swap(card, QRCard(join?.qr));
        hint.textContent = join ? 'Наведите камеру' : 'Нет сети'; hot.textContent = join ? 'Показать крупно' : 'Что делать?';
      }
      if (code.hidden !== full) { // мест нет: код уходит, полка с играми занимает всю ширину
        code.hidden = full; el.firstElementChild.classList.toggle('full', full);
        if (tiles.length) { select(at); if (full && focus.current === code) focus.set(tiles[at]); }
      }
      const key = JSON.stringify([shell.games, shell.games.map(g => lacking(shell, g))]);
      if (key === shown) return;
      const id = game()?.id, onTile = !focus.current || tiles.includes(focus.current);
      shown = key; tiles = shell.games.map(Tile); swap(rail, tiles);
      at = shell.games.findIndex(g => g.id === id);
      if (at < 0) at = Math.max(0, shell.games.findIndex(g => !g.soon)); // открываемся на первой игре, в которую уже можно играть
      if (tiles.length) { select(at); if (onTile) focus.set(tiles[at]); }
      hero.hidden = !tiles.length;
    },
    shown() { shell.art(game()); },
  };
}

export function empty(shell, act) {
  const why = h('p.note.dim'), el = page(h('div.message.stack', icon('info', 'l'), h('h1.title', 'Игр пока нет'), h('p.body-join.dim', 'Положите игру в папку Games, и она появится здесь сама. Как сделать новую, написано в docs/GAME-SPEC.md.'), why,
    h('div.actions', Button('Настройки', act.settings, { kind: 'primary' }), shell.local && Button('Выключить', act.power))), HintBar([OK]));
  return {
    name: 'empty', el, focus: new Focus(el), scrim: 'plain', menu: act.settings, phone: () => ({ k: 'notice', icon: 'info', title: 'Игр пока нет', text: 'Их добавляют на компьютере.' }),
    refresh() { why.hidden = !shell.problems.length; why.textContent = `Нужно поправить: ${shell.problems.join('. ')}`; },
  };
}

/* ---------- вход ---------- */
export function join(shell, { back, help, asked }) {
  const code = h('div'), title = h('h1.title-join'), text = h('p.body-join'), note = h('p.note.dim.address-note');
  const button = Button('Назад в меню', back, { kind: 'primary' }), stuck = Button('Не подключается?', help);
  const el = h('div.cover', h('div.join', code, h('div.stack', title, text, h('div.actions', button, stuck))), note), focus = new Focus(el);
  let url = null;
  // Кто-то уже навёл камеру: лишнего на экране нет. Помощь появляется, если за это время никто не вошёл. Пришли от кода в меню: она тут сразу.
  let ready = !!asked; const show = () => { stuck.hidden = note.hidden = !ready || !shell.join; if (stuck.hidden && focus.current === stuck) focus.set(button); };
  const late = setTimeout(() => { ready = true; show(); }, 15e3);
  return {
    name: 'join', el, focus, over: true, back, closed: () => clearTimeout(late),
    refresh() {
      const j = shell.join; show();
      if (url === (j?.url ?? '')) return;
      url = j?.url ?? '';
      swap(code, QRCard(j?.qr));
      title.textContent = j ? 'Берите телефоны' : 'Нет домашней сети';
      text.textContent = j ? 'Наведите камеру на код, и телефон станет пультом. Скачивать ничего не нужно.' : 'Подключите этот компьютер к Wi-Fi: телефоны найдут его в той же сети. Код появится сам.';
      swap(note, j && ['Не читается код? Наберите в браузере телефона ', h('b', j.label)]);
    },
  };
}

export function help(shell, { back }) {
  const { label = 'нет сети' } = shell.join ?? {}, card = (iconName, title, text) => RuleCard({ icon: iconName, title, text });
  const el = page(h('div.stack', { style: { gap: '4rem' } }, Header('Телефон не подключается', `Адрес для браузера телефона: ${label}`), h('div.rules.six',
    card('wifi-off', 'Одна сеть Wi-Fi', 'Телефон и компьютер в одной сети, не в гостевой. VPN на обоих выключите.'),
    card('qr', 'Обычная камера', 'Открывайте код камерой, а не сканером из шторки. Или наберите адрес сами, начиная с http://'),
    card('lock', 'iPhone не пускает', 'Настройки → Приложения → Safari: выключите предупреждение о незащищённых сайтах.'),
    card('phone', 'Android не пускает', 'Настройки → Приложения → Chrome → Разрешения: разрешите «Устройства поблизости».'),
    card('warning', 'Вопрос на компьютере', 'Если он спросил о входящих подключениях для node, нажмите «Разрешить».'),
    card('restart', 'Ничего не помогло', 'Раздайте Wi-Fi с одного телефона и подключите к нему компьютер и остальных.')),
    Button('Назад', back, { kind: 'primary' })), HintBar([OK, ['back', 'Назад', back]]));
  return { name: 'help', el, focus: new Focus(el), scrim: 'menu', low: true, back };
}

/* ---------- кто играет ---------- */
/**
 * Лобби перед игрой и «Игроки» в паузе. seats(): Set с теми, кто играет; toggle(id) меняет.
 * start: undefined, если партия уже идёт.
 */
export function lobby(shell, { game, watching, seats, toggle, start, back, late, phone }) {
  const card = h('div'), hint = h('div.stack', { style: { gap: '1.6rem' } }), title = h('h1.title', start ? 'Кто играет' : 'Игроки'), text = h('p.body.dim');
  const slots = h('div.slots'), go = Button('', start, { kind: 'primary' });
  const actions = h('div.actions', { style: { gap: '2.4rem' } }, start ? [go, Button('Другая игра', back)] : Button('Назад к паузе', back, { kind: 'primary' }));
  const el = page(h('div.columns', h('div.stack', { style: { gap: '3.2rem' } }, card, hint), h('div.stack', { style: { gap: '4rem' } }, h('div.stack', { style: { gap: '1.6rem' } }, title, text), slots, actions)),
    HintBar([OK, ['back', start ? 'К играм' : 'К паузе', back]]));
  const focus = new Focus(el), { min, max } = game.players;
  const playing = () => shell.online.filter(p => seats().has(p.id)).length;
  const asleep = () => playing() < max ? shell.players.filter(p => !p.online && !watching?.has(p.id)) : []; // место для них есть, а телефон погас
  let url = null, drawn = '';

  function Slot(number) {
    const p = shell.players.find(q => q.number === number);
    if (!p) return h('div.slot.free', h('span.note', { style: { flex: 1 } }, 'Свободно'), icon('plus'));
    const plays = seats().has(p.id), status = !p.online ? 'Нет связи' : plays ? 'На месте' : 'Смотрит';
    const slot = h(`button.slot${p.online ? '' : '.away'}`, { type: 'button', tabIndex: -1 }, Avatar(p), h('div', h('div.menu-text', p.name), h('div.note.dim', status)),
      p.id === shell.holder && icon('dpad'), icon(!p.online ? 'phone-off' : plays ? 'check' : 'info'));
    slot.dataset.id = p.id;
    return start ? focusable(slot, { ok: () => toggle(p.id) }) : slot;
  }

  const ONLY = ['', 'одного', 'двух', 'трёх', 'четырёх', 'пяти', 'шести', 'семи', 'восьми'];
  const advice = n => !start ? late ? 'Новый игрок войдёт прямо в партию.' : 'Новые игроки войдут в следующую партию.'
    : shell.online.length > max ? `Играет не больше ${ONLY[max]}. «ОК» на имени: играет или смотрит.`
    : n >= max ? 'Все места заняты, можно начинать.'
    : asleep().length ? `Нет связи: ${names(asleep())}. Разблокируйте телефон, и место займётся само.`
    : !shell.join ? 'Подключите этот компьютер к Wi-Fi, и телефоны смогут войти.'
    : n < min ? `Наведите камеру на код. Начать можно ${min > 1 ? together(min) : 'и одному'}.` : 'Наведите камеру на код или начинайте так.';

  return {
    name: 'lobby', el, focus, scrim: 'menu', low: true, back, awake: () => true,
    shown() { if (!focus.current) focus.set(start ? go : actions.firstElementChild); },
    refresh() {
      if (url !== (shell.join?.url ?? '')) {
        url = shell.join?.url ?? '';
        swap(card, QRCard(shell.join?.qr));
        swap(hint, shell.join && [h('p.note.dim', 'Камера не читает код? Наберите адрес в браузере телефона'), h('p.address', shell.join.label)]);
      }
      const n = playing();
      text.textContent = advice(n);
      go.lastElementChild.textContent = n < min ? upper(needMore(min - n)) : !asleep().length ? 'Все тут, начинаем' : n > 1 ? `Начать ${together(n)}` : 'Начать без остальных';
      go.act.stuck = n < min;
      const json = JSON.stringify([shell.players, [...seats()], shell.holder]);
      if (json === drawn) return;
      const on = focus.current?.dataset?.id;
      drawn = json; swap(slots, Array.from({ length: 8 }, (_, i) => Slot(i + 1)));
      if (on) focus.set([...slots.children].find(s => s.dataset.id === on && s.act) ?? go);
    },
    phone: phone ?? ((p, chooser) => {
      const n = playing();
      if (!seats().has(p.id)) return { k: 'notice', icon: 'players', title: 'Пока смотришь', text: seats().size >= max ? 'Мест в этой игре меньше, чем вас. Поменяйтесь на экране или в следующей партии.' : 'Захочешь играть: на экране «ОК» на твоём имени.' };
      return { k: 'notice', icon: 'check', title: 'Ты в игре', text: n < min ? `${upper(waitMore(min - n))}. Зови друзей к телевизору.` : chooser ? `Начинает ${chooser}.` : 'Начать можно с компьютера.' };
    }),
  };
}

/* ---------- телефоны разрешают наклон или микрофон ---------- */
const STATUS = { ready: ['Готово', 'check'], without: ['Играет без датчика', 'swipe'], away: ['Настраивает телефон', 'timer'], wait: ['Смотрит в телефон', 'phone'] };
export function prepare(shell, { game, people, status, start, back, phone }) {
  const list = h('div.stack', { style: { gap: '1.6rem', width: '100%' } }), tilt = game.needs.includes('tilt');
  const el = page(h('div.columns', h('div.stack', { style: { gap: '4rem' } }, Header(tilt ? 'Включите наклон' : 'Включите микрофон', phrases(game.title, 'Каждый нажимает кнопку на своём телефоне, это нужно один раз.')),
    h('p.note.dim', 'Телефон может предупредить о сертификате. Это ваш «Пульт»: нажмите «Подробнее», потом «Перейти на сайт».'), Button('Начать, не дожидаясь', start)), list), HintBar([OK, ['back', 'Отменить', back]]));
  return {
    name: 'prepare', el, focus: new Focus(el), scrim: 'menu', low: true, back, phone, awake: () => true,
    refresh() { swap(list, people().map(p => { const [text, iconName] = STATUS[status(p)]; return h('div.slot', { style: { height: '9.6rem', width: '100%' } }, Avatar(p), h('div', h('div.menu-text', p.name)), h('span.note.dim', text), icon(iconName)); })); },
  };
}

/* ---------- загрузка, правила, отсчёт ---------- */
export function loading(shell, { game, back }) {
  const title = h('h1.title-game', game.title), hints = HintBar([['back', 'Отменить', back]]);
  hints.classList.add('beside'); // внизу слева занято полосой загрузки
  const el = h('div', hints, h('div.loading', h('div.stack', title, h('p.body', 'Загружаем игру'), ProgressBar()), Loader()));
  let long = false; hints.hidden = true;
  const late = setTimeout(() => { long = true; hints.hidden = false; shell.showPhones(); }, 3000);
  return {
    name: 'loading', el, focus: null, scrim: 'launcher', low: true, back, awake: () => true, closed: () => clearTimeout(late),
    shown() { shell.art(game, 0); fit(title, TITLES, () => rem(150)); },
    phone: p => ({ k: 'notice', icon: 'phone', title: 'Смотри на телевизор', text: 'Игра загружается. Пульт появится здесь сам.', act: long && p.id === shell.holder ? { id: 'back', label: 'Отменить' } : undefined }),
  };
}

export function rules(shell, { game, phone, done, back, keys, label = 'Понятно, играем', backLabel = 'К играм', warm }) {
  const el = page(h('div.stack', { style: { gap: '4.8rem' } }, Header('Как играть', warm ? phrases(game.title, 'Остальные могут пока попробовать пульт на телефоне.') : game.title), game.rules.length > 0 && h('div.rules', game.rules.map(RuleCard)),
    keys?.length > 0 && h('div.legend', keys.map(([key, what]) => h('span', h('b', key), what))), Button(label, done, { kind: 'primary' })), HintBar([OK, ['back', backLabel, back]]));
  return { name: 'rules', el, focus: new Focus(el), scrim: 'menu', low: true, back, phone, awake: () => true };
}

export function countdown(shell, { from = 3, text, tick, done, phone, back, pause }) {
  const number = h('b'), el = h('div.countdown', number, text && h('p.body-join', text));
  let n = from, timer = null;
  const step = () => {
    if (!n) return done();
    number.textContent = n--; number.classList.remove('tick'); number.offsetWidth; number.classList.add('tick');
    tick(); timer = setTimeout(step, 800);
  };
  return { name: 'countdown', el, focus: null, scrim: 'count', low: true, quiet: true, pause, awake: pause, back, menu: back, phone, corner: () => [['pause', 'Пауза', () => back(null)]], shown() { if (!timer) step(); }, closed: () => clearTimeout(timer) };
}

/* ---------- пауза ---------- */
export function pause(shell, { game, keys, resume, showRules, showPlayers, showSettings, exit, phone }) {
  const owner = h('div'), rows = h('div.rows',
    MenuRow({ label: 'Продолжить', iconName: 'play', ok: resume, sound: 'close' }),
    (game.rules.length > 0 || keys?.length > 0) && MenuRow({ label: 'Как играть', iconName: 'info', control: icon('right', 'n'), ok: showRules }),
    MenuRow({ label: 'Игроки', iconName: 'players', control: icon('right', 'n'), ok: showPlayers }),
    MenuRow({ label: 'Настройки', iconName: 'settings', control: icon('right', 'n'), ok: showSettings }),
    MenuRow({ label: 'Выйти в меню', iconName: 'exit', ok: exit }));
  const el = page(h('div.stack', { style: { width: '56rem', gap: '4rem' } }, h('div.stack', { style: { gap: '1.6rem' } }, h('h1.title', 'Пауза'), owner), rows), HintBar([OK, ['back', 'Играть дальше', resume]]));
  return {
    name: 'pause', el, focus: new Focus(el, { wrap: true }), scrim: 'pause', low: true, quiet: true, back: resume, menu: resume, phone, hold: 400, // паузу в азарте жмут дважды
    corner: () => [['play', 'Играть дальше', resume]],
    refresh() { const p = shell.player(shell.holder); swap(owner, p ? h('div.who-line', Avatar(p, 's'), h('span.body.dim', `Меню листает ${p.name}`)) : h('p.body.dim', game.title)); },
  };
}

/* ---------- вопрос ---------- */
export function ask(shell, { name, title, text, yes, no, act, back, phone, scrim = 'menu' }) {
  const el = h('div', h('div.dialog', h('h2.title-dialog', title), h('p.body.dim', text), h('div.actions', Button(no, back, { kind: 'primary' }), Button(yes, act))), HintBar([OK, ['back', no, back]]));
  return { name, el, focus: new Focus(el), scrim, low: true, back, phone };
}

/* ---------- сообщение на весь экран ---------- */
export function message(shell, { name, iconName, title, text, buttons = [], back, scrim = 'menu', phone, hints }) {
  const el = page(h('div.message.stack', icon(iconName, 'l'), h('h1.title', title), h('p.body-join.dim', text), buttons.length > 0 && h('div.actions', buttons.map(([label, act], i) => Button(label, act, { kind: i ? '' : 'primary' })))), hints && HintBar(hints));
  return { name, el, focus: buttons.length ? new Focus(el) : null, scrim, low: true, back, phone, hold: 1000 };
}

/* ---------- пропал телефон ---------- */
export function lost(shell, { gone, enough, remaining, wait, without, exit, phone }) {
  const who = h('div'), title = h('h1.title'), actions = h('div.actions'), code = h('div');
  const el = h('div', h('div.lost', code, h('div.stack', { style: { gap: '3.2rem' } }, who, title, h('p.body-join.dim', 'Игра на паузе, место и счёт сохранены. Разблокируйте телефон или наведите камеру на код.'), actions)), HintBar([OK, ['back', 'К паузе', wait]]));
  const focus = new Focus(el); let drawn = '';
  return {
    name: 'lost', el, focus, scrim: 'menu', low: true, back: wait, phone, hold: 1000,
    refresh() {
      const list = gone(), key = JSON.stringify([list.map(p => p.id), enough(), remaining(), shell.join?.url]);
      if (key === drawn || !list.length) return;
      drawn = key;
      swap(code, QRCard(shell.join?.qr));
      swap(who, h('div.who-line', list.map(p => Avatar(p, list.length > 4 ? '' : 'l'))));
      title.textContent = `Нет связи: ${names(list)}`;
      const hold = Button('Подождать', { ok: () => { hold.lastElementChild.textContent = 'Ждём'; setTimeout(() => { hold.lastElementChild.textContent = 'Подождать'; }, 2000); } }, { kind: 'primary' });
      swap(actions, hold, enough() && Button(remaining() > 1 ? `Играть ${together(remaining())}` : 'Играть дальше', without), Button('В меню', exit));
      focus.current = null; focus.set(hold);
    },
  };
}

/* ---------- итоги ---------- */
const POINTS = ['очко', 'очка', 'очков'], number = n => n.toLocaleString('ru', { maximumFractionDigits: 2 }).replace('-', '−');
// Места и победители. score: null значит «не дошёл до конца», такие идут последними без места.
export function standings(result, players) {
  const scored = result.rows.length > 0, find = id => players.find(p => p.id === id);
  const rows = (scored ? result.rows : result.winners ? players.map(p => ({ id: p.id })) : []).map(r => ({ ...r, player: find(r.id) })).filter(r => r.player)
    .sort((a, b) => (a.score === null) - (b.score === null) || (result.lowWins ? a.score - b.score : b.score - a.score) || a.player.number - b.player.number);
  for (const r of rows) r.place = scored && r.score !== null ? rows.findIndex(q => q.score === r.score) + 1 : 0;
  const top = rows.filter(r => r.place === 1), tie = !result.winners && rows.length > 1 && top.length === rows.length;
  const winners = result.winners ? result.winners.map(find).filter(Boolean) : tie || rows.length < 2 || result.win !== undefined ? [] : top.map(r => r.player);
  for (const r of rows) r.won = winners.includes(r.player);
  const title = result.title ?? (result.win === true ? 'Победа!' : result.win === false ? 'Не вышло' : tie ? 'Ничья' : winners.length ? `Победа: ${names(winners)}` : 'Готово');
  return { rows, winners, tie, title, scored };
}

export function results(shell, { game, result, players, again, other }) {
  const { rows, winners, tie, title, scored } = standings(result, players), unit = Array.isArray(result.unit) && result.unit.length === 3 ? result.unit : POINTS;
  const value = r => r.label ?? (typeof r.score === 'number' ? number(r.score) : '');
  const table = rows.map(r => h(`div.result${r.won ? '.win' : ''}`, scored && rows.length > 1 && h('b', r.place || '—'), Avatar(r.player, '', false), h('span.menu-text', r.player.name), r.won && icon('trophy'), h('em', value(r) || (r.score === null ? 'без результата' : ''))));
  const stats = (Array.isArray(result.stats) ? result.stats : []).slice(0, 8 - rows.length).map(s => h('div.result', h('span.menu-text', String(s.label)), h('em', typeof s.value === 'number' ? number(s.value) : String(s.value))));
  const el = page(h('div.columns',
    h('div.stack', { style: { gap: '4rem' } }, winners.length === 1 && h('div', { style: { 'margin-bottom': '-.8rem' } }, Avatar(winners[0], 'l', false)), Header(title, phrases(game.title, result.text)),
      h('div.stack.same', { style: { gap: '2.4rem' } }, Button('Ещё раз', again, { kind: 'primary' }), Button('Другая игра', other))),
    h(`div.results${table.length + stats.length > 6 ? '.tight' : ''}`, table, stats)), HintBar([OK, ['back', 'К играм', other]]));
  return {
    name: 'results', el, focus: new Focus(el), scrim: 'menu', low: true, back: other, hold: 1200, awake: () => true,
    shown() { // заголовок и текст придумывает игра: мельчим, пока столбец не поместится над подсказками
      const head = el.querySelector('h1'), body = head.nextElementSibling, column = el.querySelector('.columns').firstElementChild;
      for (const [big, small] of [[5.6, 3.4], [4.8, 3.4], [4.2, 3], [3.6, 2.8]]) { head.style.fontSize = `${big}rem`; if (body) body.style.fontSize = `${small}rem`; if (head.offsetWidth <= column.clientWidth + 1 && column.offsetHeight <= rem(83)) return; }
    },
    phone(p, chooser) {
      const mine = rows.find(r => r.id === p.id), next = chooser ? `Что дальше, выбирает ${chooser}.` : '';
      const points = !mine || typeof mine.score !== 'number' ? '' : mine.label ? `${mine.label}.` : `${number(mine.score)} ${plural(mine.score, unit)}.`;
      const together = result.win !== undefined && players.some(q => q.id === p.id); // все вместе: итог один на всех, даже без очков
      const [icon, head] = together ? [result.win ? 'trophy' : 'info', title] : !mine ? ['players', 'Партия окончена'] : mine.won ? ['trophy', 'Победа!'] : tie ? ['star', 'Ничья'] : mine.place > 1 ? ['star', place(mine.place)] : ['star', rows.length > 1 ? 'Партия окончена' : title];
      return { k: 'notice', icon, title: head, text: `${points} ${next}`.trim() };
    },
  };
}

/* ---------- настройки ---------- */
export function settings(shell, { change, about, help, power, back, phone, inGame, preview }) {
  const title = h('h2.title-dialog'), text = h('p.body.dim'), rows = h('div.rows'), hints = h('div');
  const el = page(h('div.columns', h('div.stack', { style: { gap: '6.4rem' } }, h('h1.title', 'Настройки'), h('div.stack', { style: { gap: '1.6rem' } }, title, text)), rows), hints);
  const focus = new Focus(el, { wrap: true });
  const explain = (head, body, keys) => () => { title.textContent = head; text.textContent = body; swap(hints, HintBar([keys, ['back', inGame ? 'К паузе' : 'К играм', back]])); };
  const level = (key, label, body) => {
    const set = d => { const v = shell.settings[key], next = Math.min(10, Math.max(0, v + d)); if (next === v) return false; change({ [key]: next }); preview?.(key); };
    const row = MenuRow({ label, control: LevelBar(shell.settings[key]), focus: explain(label, body, ['dpad', 'Громче и тише']), left: () => set(-1), right: () => set(1), ok: () => change({ [key]: shell.settings[key] ? 0 : 7 }) });
    // Мышью: щелчок по делению ставит громкость, а не выключает звук
    row.addEventListener('click', e => { const bar = e.target.closest('.level'); if (!bar) return; e.stopPropagation(); const box = bar.getBoundingClientRect(); change({ [key]: Math.min(10, Math.max(0, Math.round((e.clientX - box.left) / box.width * 10))) }); preview?.(key); });
    row.sync = () => row.lastElementChild.replaceWith(LevelBar(shell.settings[key]));
    return row;
  };
  const toggle = (key, label, body) => {
    const flip = () => change({ [key]: !shell.settings[key] });
    const row = MenuRow({ label, control: Toggle(shell.settings[key]), focus: explain(label, body, ['ОК', 'Включить и выключить']), left: flip, right: flip, ok: flip });
    row.sync = () => row.lastElementChild.replaceWith(Toggle(shell.settings[key]));
    return row;
  };
  const list = [
    level('music', 'Музыка', 'Музыка в играх. Звук идёт только из телевизора.'),
    level('sounds', 'Звуки', 'Звуки в играх и в меню.'),
    toggle('hints', 'Подсказки', 'Кнопки внизу экрана и правила перед новой игрой.'),
    toggle('calm', 'Меньше движения', 'Меню и игры обходятся без тряски и резких сдвигов.'),
    help && MenuRow({ label: 'Телефон не подключается', control: icon('right', 'n'), focus: explain('Телефоны', 'Что проверить, если пульт не открывается.', OK), ok: help }),
    MenuRow({ label: 'О «Пульте»', control: icon('right', 'n'), focus: explain('О «Пульте»', 'Версия, адрес и сколько игр.', OK), ok: about }),
    power && MenuRow({ label: 'Выключить «Пульт»', control: icon('power'), focus: explain('Выключить', 'Закроет этот экран и отпустит телефоны.', OK), ok: power }),
  ].filter(Boolean);
  rows.append(...list);
  return { name: 'settings', el, focus, scrim: 'menu', low: true, back, menu: back, phone, refresh() { for (const r of list) r.sync?.(); } };
}

export function about(shell, { back, phone }) {
  const line = (label, value) => h('div.result', h('span.menu-text', label), h('span.menu-text.dim', { style: { flex: 'none', 'max-width': '70rem' } }, value));
  const el = page(h('div.columns', h('div.stack', { style: { gap: '4rem' } }, Header('О «Пульте»', 'Меню, телефоны, пауза и итоги. Всё остальное делают игры.'), Button('Назад', back, { kind: 'primary' })),
    h('div.results', line('Версия', shell.version), line('Адрес для телефонов', shell.join?.label ?? 'нет сети'), line('Игры', count(shell.games.length, ['игра', 'игры', 'игр'])),
      shell.problems.length > 0 && h('p.note.dim', { style: { 'margin-top': '2.4rem' } }, ['Не показываем, нужно поправить: ', shell.problems.join('. ')]))), HintBar([OK, ['back', 'К настройкам', back]]));
  return { name: 'about', el, focus: new Focus(el), scrim: 'menu', low: true, back, phone };
}
