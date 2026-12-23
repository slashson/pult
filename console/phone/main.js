// Телефон: вход, пульт для меню, экран игры, связь. Что показать, решает экран (console/tv), а телефон рисует и докладывает о нажатиях.
import { h, icon, inlineIcons } from '../lib/dom.js';
import { keepAwake } from './awake.js';
import { Link } from './link.js';
import { Area, finger, makePad, more, releaseAll } from './pads.js';
import { Tilt } from './tilt.js';

const $ = id => document.getElementById(id), main = $('main'), header = $('header'), open = $('open'), banner = $('banner');
const query = new URLSearchParams(location.search), dev = Number(query.get('dev')) || 0; // телефон на стенде /dev: свой номер и ничего не помнит
const PEOPLE = ['', 'Лера', 'Александрина', 'Соня', 'Тимур', 'Аня', 'Паша', 'Катя', 'Егор']; // одно имя в 12 букв: на нём видно, где не хватает места

/* ---------- память телефона ---------- */
const memory = new Map();
const recall = key => { if (dev) return memory.get(key) ?? null; try { return localStorage.getItem(`pult.${key}`); } catch { return memory.get(key) ?? null; } };
const remember = (key, value) => { memory.set(key, String(value)); if (!dev) try { localStorage.setItem(`pult.${key}`, value); } catch { /* приватный режим */ } };
// Ключ, по которому «Пульт» узнаёт этот телефон. На защищённую страницу он переезжает в адресе после решётки.
const moved = /^#t=([0-9a-f]{32})$/.exec(location.hash)?.[1];
if (location.hash) history.replaceState(null, '', location.pathname + location.search);
const token = dev ? `dev-phone-${dev}` : moved ?? recall('token') ?? [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
remember('token', token);
if (dev) { remember('name', query.get('name') ?? PEOPLE[dev] ?? `Игрок ${dev}`); remember('number', dev); }

const link = new Link(), tilt = new Tilt();
let me = null, view = null, tvOn = true, secure = null; // кто я, что показать, открыт ли экран, адрес защищённой страницы
let ended = null;      // почему телефон отключён: kicked, left, elsewhere, full, off
let menu = null;       // открыто меню телефона: main, name, leave
let login = null;      // { missing, name, error, fresh, form }: ждём имя. fresh: сел на чужое место по ошибке, нужно своё. form: поле уже на экране
let guest = false;     // сижу на месте, которое занял не этот телефон
let claim = {};        // { here: true }: на «Пульт открыт не здесь» ответили «Играть здесь»
let lost = null, lostLong = false, micOn = false, turn = 0, build = 0;

/* ---------- отклик: вибрация и щелчок ---------- */
const canBuzz = 'vibrate' in navigator, pref = { buzz: recall('buzz') !== '0', sound: recall('sound') === '1' };
let audio = null;
function click(freq = 1500, volume = .12, length = .018) {
  audio ??= new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' });
  if (audio.state !== 'running') audio.resume().catch(() => {});
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
  o.type = 'triangle'; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq / 3, t + length);
  g.gain.setValueAtTime(volume, t); g.gain.exponentialRampToValueAtTime(.0001, t + length * 1.6);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length * 1.7);
}
const buzz = pattern => { if (navigator.userActivation?.hasBeenActive ?? true) navigator.vibrate(pattern); }; // до первого касания браузер не разрешает
const feel = () => { if (pref.buzz && canBuzz) buzz(8); if (pref.sound) click(); };
// Вибрацию заказала игра. На iPhone её нет, поэтому там глухой стук, если звук в телефоне включён.
const vibrate = pattern => {
  const list = (Array.isArray(pattern) ? pattern : [pattern]).slice(0, 20).map(n => Math.min(2000, Math.max(0, Number(n) || 0)));
  if (canBuzz) { if (pref.buzz) buzz(list); } else if (pref.sound) click(150, .5, Math.min(.25, .05 + list[0] / 1000));
};
// «Script error.» без подробностей: упал скрипт, который вставил сам браузер или его расширение. Свои ошибки мы видим целиком.
const said = new Set();
const log = text => { const line = String(text).slice(0, 800); if (line === 'Script error.' || said.has(line) || said.size > 40 || !link.joined) return; said.add(line); link.emit('up', { t: 'log', text: line }); };
addEventListener('error', e => log(e.error?.stack ?? e.message));
addEventListener('unhandledrejection', e => log(e.reason?.stack ?? e.reason));
const act = (t, m) => link.act(t, m);
// Начатый ответ переживает перезагрузку страницы: телефон, которому не хватает памяти, выгружает её сам. v: номер пульта, у каждого вопроса свой.
const begun = {
  save(v, value) { try { sessionStorage.setItem(`pult.begun${dev || ''}`, JSON.stringify({ v, value })); } catch { /* память закрыта или кончилась */ } },
  load(v) { try { const last = JSON.parse(sessionStorage.getItem(`pult.begun${dev || ''}`)); return last?.v === v ? last.value : null; } catch { return null; } },
};
const ctx = { link, tilt, feel, vibrate, log, begun };

/* ---------- куски экрана ---------- */
const button = (label, onclick, kind = '') => h(`button.btn${kind}`, { type: 'button', onclick: () => { feel(); onclick(); } }, label);
const notice = (iconName, title, text, ...buttons) => h('div.view.notice', h('div', icon(iconName, 'l'), h('h1', title), text && h('p', text)), buttons);
const still = el => ({ el });

// Поле имени: вход и «Поменять имя»
const WHY = { empty: 'Напиши имя', long: 'Не больше 12 букв', taken: 'Такое имя уже есть, добавь букву' };
function nameForm({ value, error, label, send, extra }) {
  const input = h('input', { type: 'text', maxLength: 12, value, autocomplete: 'off', autocapitalize: 'words', spellcheck: 'false', enterkeyhint: 'go', 'aria-label': 'Имя' });
  const hint = h('span'), left = h('span'), field = h('label.field', 'Имя', input, h('div.hint', hint, left));
  const say = why => { hint.textContent = WHY[why] ?? 'Имя увидят все на телевизоре'; field.classList.toggle('bad', !!WHY[why]); left.textContent = `${input.value.length}/12`; };
  const go = async () => { if (!input.value.trim()) { say('empty'); return input.focus(); } input.blur(); const why = await send(input.value); if (why) { say(why); input.focus(); } };
  input.addEventListener('input', () => say()); input.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
  say(error);
  return [field, button(label, go, '.primary'), extra];
}

const screens = {
  wait: () => still(notice('phone', 'Подключаемся', 'Это пара секунд.')),
  login: () => {
    const { missing, name, error, fresh } = login;
    if (!missing.length || error) {
      login.form = true;
      return still(h('div.view.login', h('h1', 'Как тебя зовут?'), nameForm({ value: name ?? '', error, label: 'Войти в игру', send: value => enter({ name: value, fresh }), extra: me && button('Назад', back) })));
    }
    // Телефон незнакомый, а кто-то как раз пропал: может, это он же с другого браузера
    const own = missing.some(p => p.name === name) ? '' : name, list = h('div.options', missing.map(p => h('button.option', { type: 'button', onclick: () => { feel(); enter({ as: p.id }); } }, h('b', { style: { '--c': `var(--player-${p.number})` } }, p.number), h('span', p.name))));
    more(list);
    return still(h('div.view.ask', h('div.ask-head', h('h1', 'Узнаёшь себя?'), h('p.small', 'Вернёшься на своё место, счёт сохранится.')), list,
      button(own ? `Нет, я ${own}` : 'Я новый игрок', () => { if (own) return enter({ name: own }); login = { missing: [], error: login.twin && 'taken', fresh: login.fresh }; screen.key = ''; render(); }, '.primary')));
  },
  ended: () => {
    const [name, title, text, label] = {
      left: ['phone-off', 'Телефон отключён', 'Вернуться можно в любой момент.', 'Вернуться'], kicked: ['phone-off', 'Телефон отключён', 'Место освободили на телевизоре.', 'Вернуться'],
      elsewhere: ['phone', 'Пульт открыт не здесь', 'Он работает в другой вкладке или на другом телефоне.', 'Играть здесь'],
      full: ['players', 'Все места заняты', 'Играть могут восемь человек. Подожди, пока кто-то выйдет.', 'Попробовать ещё раз'], off: ['power', 'Пульт выключен', 'Телефон подключится сам, когда его включат снова.'],
    }[ended];
    const again = () => { claim = { here: ended === 'elsewhere' }; ended = null; if (link.connected) enter(); else link.reconnect(); render(); };
    return still(notice(name, title, text, label && button(label, again, '.primary'), ended === 'elsewhere' && guest && button('Я другой игрок', stranger)));
  },
  lost: () => still(notice('wifi-off', 'Потеряли телевизор', 'Проверь, что телефон в домашнем Wi-Fi. Место и счёт за тобой.', button('Подключиться', () => link.reconnect(), '.primary'))),
  closed: () => still(notice('phone', 'Экран закрыт', 'Открой «Пульт» на компьютере, и всё вернётся само.')),
  menu: () => {
    const row = (label, onclick, control) => h('button.line', { type: 'button', onclick: () => { feel(); onclick(); } }, h('span', label), control ?? icon('right'));
    const toggle = (label, key) => { const el = row(label, () => { pref[key] = !pref[key]; remember(key, pref[key] ? 1 : 0); el.setAttribute('aria-checked', pref[key]); feel(); }, h('i')); el.setAttribute('role', 'switch'); el.setAttribute('aria-checked', pref[key]); return el; };
    return still(h('div.view.menu', canBuzz && toggle('Вибрация', 'buzz'), toggle('Звук в телефоне', 'sound'), guest && row('Я другой игрок', stranger), row('Поменять имя', () => openMenu('name')),
      view?.give && row('Отдать меню другому', () => { act('act', { id: 'give', s: view.s }); openMenu(null); }), row('Отключиться', () => openMenu('leave')), button('К пульту', () => openMenu(null), '.primary')));
  },
  name: () => still(h('div.view.login', nameForm({
    value: me.name, label: 'Сохранить', extra: button('Назад', () => openMenu('main')),
    send: async value => { try { const r = await link.ask('rename', value); if (r.error) return r.error; me.name = r.name; if (!guest) remember('name', r.name); openMenu(null); } catch { /* связь пропала: экран скажет об этом сам */ } return ''; },
  }))),
  leave: () => still(notice('phone-off', 'Отключить телефон?', 'Номер и цвет достанутся следующему, кто войдёт.', button('Остаться', () => openMenu(null), '.primary'), button('Отключиться', () => link.emit('leave')))),
  notice: v => still(notice(v.icon, v.title, v.text, v.act && button(v.act.label, () => act('act', { id: v.act.id, s: v.s })))),
  dpad: () => dpad(),
  need: () => need(),
  pad: v => makePad(ctx, v),
};

/* ---------- пульт для меню: поле для свайпов, «Назад» и «Меню» ---------- */
// Свайп это одно нажатие стрелки, касание это «ОК». Длина свайпа не важна: один взмах, один шаг.
// Палец после свайпа остался лежать: стрелка зажата, список бежит. Свайпы можно делать подряд, не отрывая палец.
const SWIPE = 32, FLICK = 20, TURN = 48, STILL = 10, HOLD = 450; // px: свайп, короткий при отрыве, следующий без отрыва, палец лежит; мс до бега
function dpad() {
  let s = 0, from = null, last = null, dir = null, run = null, timer = null, far = 0;
  const arrows = Object.fromEntries(['up', 'left', 'right', 'down'].map(k => [k, icon(k, 'm')])), area = new Area();
  area.set({ icon: 'swipe', title: 'Листай свайпом', text: 'Коснись, это «ОК»' });
  for (const [k, el] of Object.entries(arrows)) { el.classList.add('way', k); area.el.append(el); }
  const send = (k, d, at = s) => act('key', { k, d: d ? 1 : 0, s: at }), tap = k => { feel(); send(k, true); send(k, false); };
  const stop = () => { clearTimeout(timer); if (run) { send(run.k, false, run.s); arrows[run.k].classList.remove('on'); run = null; } };
  const flash = el => { for (const a of el.getAnimations()) a.cancel(); el.animate([{ opacity: 1, scale: 1.25 }, { opacity: .35, scale: 1 }], { duration: 320, easing: 'ease-out' }); };
  const rest = p => { clearTimeout(timer); last = p; timer = setTimeout(() => { run = { k: dir, s }; arrows[dir].classList.add('on'); send(dir, true); }, HOLD); };
  const point = e => ({ x: e.clientX, y: e.clientY }), gap = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
  const way = (a, b) => { const dx = b.x - a.x, dy = b.y - a.y; return Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'left' : 'right' : dy < 0 ? 'up' : 'down'; };
  const along = p => ({ left: -p.x, right: p.x, up: -p.y, down: p.y })[dir];
  const swipe = p => { stop(); dir = way(from, p); from = p; tap(dir); flash(arrows[dir]); rest(p); };
  finger(area.el, {
    down: e => { from = point(e); dir = null; far = 0; area.el.classList.add('active'); },
    move: e => {
      const p = point(e); far = Math.max(far, gap(from, p));
      if (!dir) { if (gap(from, p) >= SWIPE) swipe(p); return; }
      if (along(p) > along(from)) from = { ...p }; // палец летит дальше туда же: это всё ещё один свайп
      if (gap(from, p) >= TURN) return swipe(p);
      if (gap(last, p) > STILL && !run) rest(p);
    },
    up: e => {
      stop(); area.el.classList.remove('active');
      if (e?.type !== 'pointerup' || dir) return; // звонок или спрятанная страница: это не касание
      const p = point(e);
      if (gap(from, p) >= FLICK) { dir = way(from, p); tap(dir); flash(arrows[dir]); } else if (far < FLICK) tap('ok');
    },
  });
  const key = (name, label) => {
    const el = h('button.key', { type: 'button' }, h('b', icon(name)), label);
    finger(el, { down: () => { el.classList.add('down-now'); feel(); send(name, true); }, up: () => { el.classList.remove('down-now'); send(name, false); } });
    return el;
  };
  return {
    el: h('div.view.dpad', area.el, h('div.keys', key('back', 'Назад'), key('menu', 'Меню'))),
    update(v) { if (v.s !== s) stop(); s = v.s; }, // экран сменился: бежать больше некуда
    close() { releaseAll(); stop(); },
  };
}

/* ---------- наклон и микрофон ---------- */
// Браузер отдаёт их только защищённой странице, а на iPhone ещё и спрашивает разрешение. Не вышло: играем пальцем или пишем.
function need() {
  const el = h('div.view.notice'), cancel = button('Отменить', () => act('act', { id: 'back', s })); let what = '', told = false, s = 0;
  const answer = ok => { told = true; if (what === 'mic') ctx.mic = ok; act('need', { what, ok }); show('check', 'Готово', 'Смотри на телевизор.'); };
  const show = (iconName, title, text, ...buttons) => el.replaceChildren(h('div', icon(iconName, 'l'), h('h1', title), h('p', text)), ...buttons.filter(Boolean), cancel);
  const TEXT = { tilt: { icon: 'tilt', title: 'Включи наклон', why: 'Игра управляется наклоном телефона.', no: 'Играть пальцем' }, mic: { icon: 'mic', title: 'Включи микрофон', why: 'Игра слушает, что ты говоришь.', no: 'Писать вместо голоса' } };
  const without = kind => button(TEXT[what].no, () => answer(false), kind);
  async function ask() {
    const t = TEXT[what];
    const ok = what === 'tilt' ? await tilt.ask() : await navigator.mediaDevices.getUserMedia({ audio: true }).then(s => { for (const track of s.getTracks()) track.stop(); return micOn = true; }, () => false);
    if (ok) return answer(true);
    show(t.icon, 'Не разрешили', what === 'tilt' ? 'Телефон запомнил отказ. Чтобы он спросил снова, закрой вкладку и открой пульт ещё раз.' : 'Разреши микрофон в настройках браузера или играй без него.', without('.primary'), button('Попробовать ещё раз', ask));
  }
  return {
    el,
    update(v) {
      s = v.s; cancel.hidden = !v.back; // отменить запуск может только ведущий
      if (v.what === what) return;
      what = v.what; told = false;
      const t = TEXT[what], blocked = what === 'tilt' ? Tilt.blocked : !navigator.mediaDevices?.getUserMedia;
      if (what === 'tilt' ? tilt.state === 'on' : micOn) return answer(true);
      if (!blocked) { show(t.icon, t.title, `${t.why} Телефон спросит разрешение.`, button('Включить', ask, '.primary'), without()); if (what === 'tilt') tilt.ask(true).then(ok => { if (ok && !told) answer(true); }); return; }
      if (secure && location.protocol !== 'https:') show(t.icon, t.title, `${t.why} Телефон предупредит о сертификате, это нормально: нажми «Подробнее», потом «Перейти на сайт».`, h('a.btn.primary', { href: `${secure}#t=${token}` }, 'Включить'), without());
      else show(t.icon, what === 'tilt' ? 'Без наклона' : 'Без микрофона', 'В этом телефоне его не включить, но играть можно.', without('.primary'));
    },
  };
}

/* ---------- что показать ---------- */
// Пульт с начатым ответом (keep) чужая пауза не стирает: он ждёт спрятанным, пока на экране не попросят другой
let screen = { key: '' }, kept = null;
const drop = s => { s?.close?.(); if (s?.remove) s.remove(); else s?.el?.remove(); }, waited = s => (view?.k === 'pad' ? view.v : view?.wait) === s.v;
function show(key, data) {
  const [name] = key.split(':');
  if (screen.key !== key) {
    if (screen.keep && waited(screen)) { releaseAll(); screen.still?.(); kept = screen; kept.el.hidden = true; } else drop(screen);
    if (kept?.key === key) { screen = kept; kept = null; screen.el.hidden = false; }
    else { screen = screens[name](data); screen.key = key; main.append(screen.el); }
  }
  screen.update?.(data);
}
function back() { login = null; if (!link.joined) { if (link.connected) enter(); else link.reconnect(); } render(); }
function openMenu(name) { menu = name; render(); }
// Сел на чужое место по ошибке
function stranger() { ended = null; menu = null; login = { missing: [], fresh: true }; if (!link.connected) link.reconnect(); render(); }

function render() {
  const inGame = !!me && !ended && !lostLong && tvOn;
  if (view?.pause || !inGame) menu = null;
  if (kept && !waited(kept)) { drop(kept); kept = null; } // партия кончилась или вопрос сменился
  if (ended) show(`ended:${ended}`);
  else if (lostLong) show('lost');
  else if (login) show('login');
  else if (!me) show('wait');
  else if (!tvOn) show('closed');
  else if (menu) show(menu === 'main' ? 'menu' : menu);
  else if (!view) show('wait');
  else if (view.k === 'pad') show(`pad:${view.v}:${view.pad.type}`, view);
  else if (view.k === 'notice') show(`notice:${JSON.stringify([view.icon, view.title, view.text, view.act, view.s])}`, view);
  else show(view.k, view);

  header.hidden = !me || !!ended || !!login;
  if (me) { header.style.setProperty('--c', `var(--player-${me.number})`); $('number').textContent = me.number; $('name').textContent = me.name; }
  // Идёт партия: одно касание ставит паузу. В остальное время здесь меню самого телефона.
  const mark = view?.pause && !menu ? 'pause' : menu ? 'close' : 'down';
  open.hidden = !inGame || !view || !!login; if (open.dataset.icon !== mark) { open.dataset.icon = mark; open.replaceChildren(icon(mark)); open.setAttribute('aria-label', { pause: 'Пауза', close: 'Закрыть меню телефона', down: 'Меню телефона' }[mark]); }
  banner.hidden = !lost || lostLong || !me; if (!banner.childElementCount) banner.append(icon('wifi-off'), 'Связь пропала, подключаемся');
  const color = header.hidden ? '#07080b' : getComputedStyle(document.documentElement).getPropertyValue(`--player-${me.number}`).trim();
  document.querySelector('meta[name=theme-color]').content = color;
  link.active = inGame && view?.k === 'pad' && !!view.live;
  keepAwake(inGame && !!view?.awake);
}
// Пока палец держит кнопку игры, второй палец щелчка не даёт, поэтому слушаем само касание. Щелчок остаётся клавиатуре и чтению с экрана.
let touched = -1e9, paused = -1e9;
const press = () => {
  const now = performance.now(); if (now - paused < 700) return; // в азарте паузу жмут дважды, а на этом месте уже меню телефона
  feel(); if (view?.pause && !menu) { paused = now; releaseAll(); act('pause'); } else openMenu(menu ? null : 'main');
};
open.addEventListener('pointerup', e => { if (e.button > 0 || !open.contains(document.elementFromPoint(e.clientX, e.clientY))) return; touched = performance.now(); press(); });
open.addEventListener('click', () => { if (performance.now() - touched > 700) press(); });

/* ---------- связь ---------- */
// extra: { name } новое имя, { as } место пропавшего игрока, { fresh } я не тот, за кого меня приняли. Возвращает, что не так с именем.
async function enter(extra = {}) {
  const mine = ++turn; let why = '';
  try {
    const sat = guest && !extra.fresh ? me : null; // сижу на чужом месте: перезапущенный сервер этого не помнит
    const saved = sat?.name ?? recall('name') ?? me?.name ?? null, seat = await link.ask('peek', token), { name, missing } = seat;
    if (mine !== turn) return '';
    if (seat.busy && !claim.here && !extra.fresh) { ended = 'elsewhere'; ({ guest } = seat); me = view = login = null; render(); return ''; } // на этом месте другой телефон, молча его не выгоняем
    // Сервер этот телефон не знает. Имя с прошлого вечера годится, но если кто-то как раз пропал, сначала спросим, не он ли это.
    if (!name && !extra.name && !extra.as && (!saved || (!me && missing.length))) { login = { missing, name: saved ?? '' }; screen.key = ''; render(); return ''; }
    const own = claim.here && !seat.guest ? saved : ''; // вернулся хозяин места: имя снова его, даже если гость успел его сменить
    await link.join({ token, name: extra.name ?? (own || name || saved), number: sat?.number ?? (Number(recall('number')) || me?.number || undefined), as: extra.as, fresh: extra.fresh, was: name ? undefined : sat?.id }, r => {
      if (mine !== turn) return;
      if (r.error === 'full') { ended = 'full'; login = null; }
      else if (r.twin) { login = { missing: [r.twin], name: '', twin: true, fresh: extra.fresh }; screen.key = ''; } // откажется: форма скажет, что имя занято
      else if (r.error) { const { form } = login ?? {}; login = { missing: [], name: extra.name ?? saved ?? '', error: r.error, fresh: extra.fresh, form }; if (form) { why = r.error; return; } screen.key = ''; }
      else {
        if (build && r.build !== build) return location.reload(); // «Пульт» обновили, а страница открыта с прошлого раза
        ({ me, guest, view, build, tv: tvOn, secure } = r); login = ended = null; claim = {};
        if (!guest) { remember('name', me.name); remember('number', me.number); }
      }
      render();
    });
  } catch { if (mine === turn && link.connected) setTimeout(() => { if (mine === turn) enter(extra); }, 1000); }
  return why;
}
function found() { clearTimeout(lost); lost = null; lostLong = false; }

link.on.connect = () => { found(); if (ended === 'off') ended = null; if (!ended && !login) enter(); render(); };
link.on.disconnect = why => {
  releaseAll();
  if (ended || lost) return;
  // Прямая связь с экраном может жить и без сервера, тогда пульт остаётся рабочим
  const check = () => { lostLong = !link.direct; if (!lostLong) lost = setTimeout(check, 2000); render(); };
  lost = setTimeout(check, 6000); setTimeout(render, 0);
};
link.on.view = v => { view = v; if (me) render(); };
link.on.tv = on => { tvOn = on; render(); };
link.on.fx = fx => { if (fx?.vibrate !== undefined) vibrate(fx.vibrate); };
link.on.bye = why => { ended = why; me = why === 'off' ? me : null; view = null; menu = null; if (why !== 'off') login = null; link.joined = false; link.forget(); releaseAll(); render(); };

/* ---------- страница ведёт себя как приложение ---------- */
document.addEventListener('contextmenu', e => e.preventDefault());
for (const name of ['gesturestart', 'dblclick']) document.addEventListener(name, e => e.preventDefault());
// Не даём странице ездить под пальцем: прокручивать можно только списки, а касаться полей ввода как обычно
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || !e.target.closest?.('.options, .ask-head, .view.login, .view.menu, .view.notice, input, textarea')) e.preventDefault(); }, { passive: false });
document.addEventListener('touchstart', e => { if (e.target.closest?.('.area, .grid, .keys, canvas')) e.preventDefault(); }, { passive: false }); // иначе iPhone включает лупу и двойной тап

// Клавиатура iPhone закрывает низ страницы, поэтому страница ужимается до видимой части
const seen = window.visualViewport;
const squeeze = () => { const small = seen.height < innerHeight - 80; document.body.style.height = small ? `${seen.height}px` : ''; document.body.style.top = small ? `${seen.offsetTop}px` : ''; document.body.style.bottom = small ? 'auto' : ''; document.body.classList.toggle('squeezed', small); };
seen?.addEventListener('resize', squeeze); seen?.addEventListener('scroll', squeeze);

// Жест «назад» на Android легко сделать случайно: в меню он работает как кнопка «Назад», в игре ничего не делает
let guard = false;
if (/Android/.test(navigator.userAgent)) {
  addEventListener('pointerup', () => { if (!guard && me && !ended) { guard = true; history.pushState(null, ''); } });
  addEventListener('popstate', () => { guard = false; if (login) { if (me) back(); } else if (menu) openMenu(menu === 'main' ? null : 'main'); else if (view?.k === 'dpad') { act('key', { k: 'back', d: 1, s: view.s }); act('key', { k: 'back', d: 0, s: view.s }); } });
}

if (dev) window.phone = { get view() { return view; }, get me() { return me; }, get screen() { return screen.key; }, link, tilt }; // для проверки игр
render();
await inlineIcons().catch(() => {});
open.dataset.icon = ''; drop(screen); screen = { key: '' }; render();
link.connect();
