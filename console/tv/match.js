// Партия: от «Играть» до итогов. Здесь собраны все способы войти в игру, остановить её и выйти.
import { h, names, together } from '../lib/dom.js';
import * as S from './screens.js';
import { play as sound } from './sound.js';

const PADS = 40;          // пульт на телефоне меняем не чаще, мс
const SOON_BACK = 15e3;   // телефон вернулся быстрее: игра продолжится сама
const FEW = 1200;         // столько ждём, что игра сама подведёт итог, когда людей не хватает
const WARM = new Set(['buttons', 'touch', 'stick', 'tilt']); // их можно пробовать, пока читают правила
const BY_BUTTON = new Set(['buttons', 'notice', 'secret']);  // с такого пульта игра ждёт только кнопку, если она горит

export class Match {
  game = null; who = new Set();
  phase = null; // null, 'prepare', 'loading', 'rules', 'countdown', 'playing', 'paused', 'results'
  settings = () => {}; help = () => {}; free = () => {}; // подставляет main.js: эти экраны одни и для меню, и для паузы
  speed = 1;
  #shell; #host; #phones; #socket; #colors; #turn = 0;
  #pads = new Map(); #shown = new Map(); #flush = new Map(); #able = new Map(); #seen = new Map();
  #rested = new Set(); #bench = new Set(); // кто смотрел прошлую партию; кого смотреть посадили руками
  #cast = new Map(); #solo = false; #started = false; #stopped = false; #counting = false; #quick = false; #lobbied = false; #lostAt = 0; #why = ''; #keys = null; #plan = null; #failTimer = null; #fewTimer = null;

  constructor(shell, host, phones, socket) {
    this.#shell = shell; this.#host = host; this.#phones = phones; this.#socket = socket;
    const css = getComputedStyle(document.documentElement);
    this.#colors = Array.from({ length: 9 }, (_, i) => css.getPropertyValue(`--player-${i}`).trim());
    shell.inMatch = () => this.running && this.phase !== 'prepare'; // включая наклон, ведущий уходит на другую страницу и сразу возвращается
    shell.padOf = id => this.running ? this.#pads.get(id)?.v : undefined;
    phones.oninput = (id, state, ev) => { if (this.who.has(id) && host.open) host.post('input', { id, ...state, ev }); };
    const tell = m => { socket.emit('log', `${this.game?.id}: ${m.text}`); return String(m.text).split('\n')[0]; };
    host.on = {
      ready: () => this.#go(),
      finish: m => this.#finish(m.result ?? {}),
      pause: () => this.pause(null),
      countdown: () => { this.#counting = true; if (this.phase === 'playing') this.#countdown(); },
      pad: m => { this.#pads.set(m.to, m); if (m.keys) this.#keys = m.keys; this.#padChanged(m.to); },
      fx: m => { if (this.who.has(m.to)) phones.fx(m.to, m.fx); },
      say: m => this.#say(m),
      store: m => { if (this.game) socket.emit('store', this.game.id, m.key, m.value); },
      warn: tell,
      error: m => { const line = tell(m); this.#why ||= line; if (this.phase === 'loading') { clearTimeout(this.#failTimer); this.#failTimer = setTimeout(() => this.#failed(), 4000); } },
      fail: () => this.#failed(),
      broken: () => this.#trouble('Игра сломалась', 'В ней ошибка, дальше она не пойдёт.', [['Начать заново', () => this.#again()], ['В меню', () => this.exit()]]),
      hung: () => this.#trouble('Игра не отвечает', 'Иногда она оживает сама. Если ждать надоело, выйдите в меню.', [['Подождать', () => { host.wait(15e3); this.#pauseMenu(null); }], ['В меню', () => this.exit()]]),
      alive: () => { if (shell.has('trouble')) this.#pauseMenu(null); },
      key: m => { shell.used('keys'); shell.command(m.key === 'ContextMenu' ? 'menu' : 'esc'); },
      mouse: () => shell.moved(null),
    };
  }

  canPause = id => this.#solo || this.who.has(id); // с клавиатуры играет один, и остановить партию может любой телефон
  get running() { return !!this.phase && this.phase !== 'results'; }
  #player = p => ({ id: p.id, number: p.number, name: p.name, color: this.#colors[p.number], online: p.online });
  #offline() { return this.#shell.players.filter(p => this.who.has(p.id) && !p.online); }
  #present() { return this.who.size - this.#offline().length; }

  /* ---------- перед игрой ---------- */
  play(game) { if (!game || game.soon) this.#shell.edge(); else this.#gather(game); }
  #gather(game) {
    const shell = this.#shell, { online } = shell;
    this.#lobbied = false; this.#bench.clear();
    if (!online.length) return game.computer ? this.load(game, []) : this.#invite(game);
    if (online.length === game.players.max) return this.#prepare(game, online.map(p => p.id));
    this.#lobby(game);
  }

  // Телефонов ещё нет: показываем код и продолжаем сами, как только кто-то вошёл
  #invite(game) {
    this.#plan = game;
    const shell = this.#shell, layer = shell.open(S.join(shell, { help: () => this.help(), back: () => { this.#plan = null; shell.close(layer); } }));
  }
  joined() {
    const game = this.#plan;
    if (!game || !this.#shell.has('join')) return;
    this.#plan = null; this.#shell.closeTo('home'); this.play(game);
  }

  #lobby(game, before = null) {
    const shell = this.#shell, { max } = game.players;
    // Кто в прошлый раз смотрел, садится первым
    const line = () => [...shell.online].sort((a, b) => this.#rested.has(b.id) - this.#rested.has(a.id) || a.number - b.number).map(p => p.id);
    const seats = new Set(), watching = new Set(before ? this.#bench : []); // watching: кого смотреть посадили руками
    // Места занимаются сами, пока они есть: и новыми, и теми, кто вернулся
    const fill = ids => { for (const id of ids) if (seats.size < max && shell.player(id)?.online && !watching.has(id)) seats.add(id); };
    fill(before ?? []);
    shell.hushToasts(); // кто вошёл, видно по местам
    const layer = shell.open(S.lobby(shell, {
      game, watching, back: () => shell.close(layer), start: () => { this.#lobbied = true; this.#bench = new Set(watching); this.#prepare(game, shell.online.filter(p => seats.has(p.id)).map(p => p.id)); },
      seats: () => {
        for (const set of [seats, watching]) for (const id of set) if (!shell.player(id)) set.delete(id);
        fill(line()); return seats;
      },
      toggle: id => {
        const { name, online } = shell.player(id);
        if (!online) { // пропавшего можно убрать, чтобы освободить место
          const q = shell.open({ ...S.ask(shell, { name: 'free', title: 'Освободить место?', text: `${name} без связи. Номер и цвет достанутся следующему, кто войдёт.`, no: 'Оставить', yes: 'Освободить', back: () => shell.close(q), act: () => { shell.close(q); this.free(id); } }), refresh: () => { if (shell.player(id)?.online !== false) shell.close(shell.find('free')); } });
          return;
        }
        if (seats.has(id)) { seats.delete(id); watching.add(id); }
        else { if (seats.size >= max) seats.delete([...seats].find(s => !shell.player(s)?.online) ?? [...seats].at(-1)); watching.delete(id); seats.add(id); } // место уступает пропавший, а если все здесь, то последний
        shell.refresh();
      },
    }));
  }

  /* ---------- наклон и микрофон: телефоны включают их до загрузки ---------- */
  #ableOf(id) { const a = this.#able.get(id), s = this.#phones.session(id); return a?.s === s ? a : {}; }
  answered(id, { what, ok }) {
    this.#able.set(id, { ...this.#ableOf(id), s: this.#phones.session(id), [what]: !!ok });
    if (this.phase === 'prepare') { this.#shell.refresh(); this.#prepared(); }
  }
  #needOf(id) { return this.game.needs.find(n => this.#ableOf(id)[n] === undefined); }

  #prepare(game, ids, options) {
    const shell = this.#shell, wait = game.needs.length && ids.some(id => game.needs.some(n => this.#ableOf(id)[n] === undefined));
    if (!wait) return this.load(game, ids, options);
    this.#reset(game, ids, 'prepare'); this.#next = options; shell.closeTo('home');
    shell.open(S.prepare(shell, {
      game, back: () => this.back(), start: () => this.load(game, [...this.who], options), people: () => shell.players.filter(p => this.who.has(p.id)),
      status: p => { const need = this.#needOf(p.id), a = this.#ableOf(p.id); return need ? p.online ? 'wait' : 'away' : game.needs.every(n => a[n]) ? 'ready' : 'without'; },
      phone: p => this.who.has(p.id) && this.#needOf(p.id) ? { k: 'need', what: this.#needOf(p.id), game: game.title, back: p.id === shell.holder } : { k: 'notice', icon: 'check', title: this.who.has(p.id) ? 'Готово' : 'Пока смотришь', text: 'Остальные ещё настраивают телефоны.' },
    }));
  }
  #next = null;
  #prepared() {
    if ([...this.who].some(id => this.#needOf(id))) return;
    const turn = this.#turn;
    setTimeout(() => { if (this.#turn === turn && this.phase === 'prepare') this.load(this.game, [...this.who], this.#next ?? {}); }, 500);
  }

  /* ---------- загрузка ---------- */
  #reset(game, ids, phase) { this.close(); Object.assign(this, { game, who: new Set(ids), phase }); this.tell(); }
  tell() { this.#socket.emit('playing', [...this.who], !!this.game); } // серверу: кому беречь места и можно ли сменить окно без вопроса

  async load(game, ids, { quick = false } = {}) {
    const shell = this.#shell;
    this.#reset(game, ids, 'loading'); this.#quick = quick; shell.closeTo('home');
    shell.open(S.loading(shell, { game, back: () => this.back() }));
    const turn = this.#turn, storage = await this.#socket.timeout(3000).emitWithAck('load', game.id).catch(() => ({}));
    if (turn !== this.#turn) return;
    sessionStorage.playing = game.title;
    const players = shell.players.filter(p => this.who.has(p.id)).map(this.#player);
    this.#solo = !players.length; // без телефонов: один игрок, им управляют мышь и клавиши
    if (this.#solo) { shell.used('keys'); players.push({ id: 'computer', number: 1, name: 'Игрок', color: this.#colors[1], online: true, computer: true }); }
    this.#cast = new Map(players.map(p => [p.id, p]));
    const now = () => this.#solo ? players : shell.players.filter(p => this.who.has(p.id)).map(this.#player);
    this.#host.load(game, () => ({ game: game.id, players: now(), settings: { ...shell.settings, calm: document.body.classList.contains('calm') }, storage, v0: Date.now() % 1e9, computer: game.computer && players.length === 1 && !game.adapter, speed: this.speed, icons: [...document.querySelectorAll('symbol')].map(s => s.id) }));
  }

  #go() {
    if (this.phase !== 'loading') return;
    clearTimeout(this.#failTimer);
    const shell = this.#shell, { game } = this, ids = this.who.size ? [...this.who] : ['computer'];
    shell.closeTo('home'); shell.hushToasts(); this.#host.show(true);
    shell.open({ name: 'game', el: h('div.through'), focus: null, scrim: 'none', low: true, quiet: true, pause: p => this.canPause(p.id), awake: p => this.who.has(p.id), menu: from => this.pause(from), back: from => this.pause(from),
      corner: () => [['pause', 'Пауза', () => this.pause(null)]], phone: p => this.#padView(p) });
    const seen = this.#seen.get(game.id) ?? new Set(), fresh = ids.some(id => !seen.has(id)), read = () => this.#seen.set(game.id, new Set([...seen, ...ids]));
    this.#latecomers();
    if ((game.rules.length || this.#keys) && shell.settings.hints && fresh && !this.#quick) {
      this.phase = 'rules';
      const warm = [...this.who].some(id => id !== shell.holder && WARM.has(this.#pads.get(id)?.pad.type)); // у ведущего на телефоне стрелки
      shell.open(S.rules(shell, { game, warm, keys: this.#keys, done: () => { read(); this.#countdown(); }, back: () => this.back(), backLabel: this.#lobbied ? 'К игрокам' : 'К играм', phone: p => this.#padView(p, 'warm') }));
    } else this.#countdown();
  }

  // Отмена до начала: туда, откуда пришли
  back() {
    const { game, who } = this, again = this.#lobbied;
    this.exit();
    if (again && game && this.#shell.online.length) this.#lobby(game, [...who]);
  }

  #failed() {
    const { game } = this, ids = [...this.who], why = this.#why, shell = this.#shell;
    if (!game || this.phase !== 'loading') return;
    this.exit(); sound('error');
    shell.open(S.message(shell, { name: 'failed', iconName: 'warning', title: 'Не запустилось', text: shell.dev && why ? `${game.title}: ${why}` : `Игра «${game.title}» не загрузилась. Попробуйте ещё раз или выберите другую.`,
      buttons: [['Ещё раз', () => this.#same(game, ids)], ['К играм', () => shell.closeTo('home')]], back: () => shell.closeTo('home'), phone: this.#notice('warning', 'Не запустилось') }));
  }
  #notice = (icon, title, text = '') => (p, name) => ({ k: 'notice', icon, title, text: `${text} ${name ? `Что дальше, выбирает ${name}.` : 'Смотри на телевизор.'}`.trim() });

  // Диктор: звук делает сервер, играет его сама игра. Нет звука, отвечаем и об этом: игра могла его ждать.
  async #say({ n, text, voice, soon }) {
    const turn = this.#turn, sound = await this.#socket.timeout(20e3).emitWithAck('say', { text, voice, soon }).catch(() => null);
    if (turn === this.#turn) this.#host.post('said', { n, sound });
  }

  /* ---------- игра идёт ---------- */
  #countdown() {
    const shell = this.#shell;
    if (this.#blocked()) { this.#stop(); return this.#lost(); }
    this.phase = 'countdown'; shell.steer = null; shell.closeTo('game');
    shell.open(S.countdown(shell, { text: this.who.size > 1 ? 'Телефоны в руки!' : '', tick: () => sound('tick'), back: from => this.pause(from), pause: p => this.canPause(p.id), phone: p => this.#padView(p, 'off'),
      done: () => { sound('go'); this.phase = 'playing'; shell.closeTo('game'); this.#run(); } }));
  }

  #run() {
    if (!this.#started) { this.#started = true; this.#host.post('start'); } else if (this.#stopped) this.#host.post('resume');
    this.#stopped = false;
    if (this.#counting) { this.#counting = false; this.#host.post('counted'); }
    this.#host.focus(true);
  }

  #stop() {
    if (this.#started && !this.#stopped) { this.#host.post('pause'); this.#stopped = true; }
    this.phase = 'paused'; this.#host.focus(false);
  }

  // from: чей телефон поставил паузу, он и листает её меню. null, если с компьютера.
  pause(from) {
    if (!['playing', 'countdown'].includes(this.phase)) return;
    this.#stop(); sound('open'); this.#pauseMenu(from);
  }
  #pauseMenu(from) {
    const shell = this.#shell, { game } = this, back = () => shell.closeTo('pause');
    const phone = (p, name) => ({ k: 'notice', icon: 'pause', title: 'Пауза', text: name ? `Меню листает ${name}. Телефон можно отложить.` : 'Телефон можно отложить.' });
    shell.steer = from; shell.closeTo('game');
    shell.open(S.pause(shell, {
      game, phone, keys: this.#keys, resume: () => { sound('close'); this.#countdown(); }, exit: () => this.#askExit(phone),
      showRules: () => shell.open(S.rules(shell, { game, keys: this.#keys, label: 'Назад к паузе', backLabel: 'К паузе', done: back, back, phone })),
      showPlayers: () => shell.open(S.lobby(shell, { game, seats: () => this.who, back, late: game.lateJoin && !this.#solo && this.who.size < game.players.max, phone })),
      showSettings: () => this.settings({ back, phone, inGame: true }),
    }));
  }

  #askExit(phone) {
    const shell = this.#shell, layer = shell.open(S.ask(shell, { name: 'exit', title: 'Выйти из игры?', text: 'Партия не сохранится, все вернутся в меню.', no: 'Остаться', yes: 'Выйти', act: () => this.exit(), back: () => { shell.close(layer); if (shell.has('lost')) this.#found(); }, phone }));
  }

  exit() { this.close(); this.#shell.closeTo('home'); }

  // Игра сломалась или зависла: лаунчер от неё не зависит, поэтому выход есть всегда
  #trouble(title, text, buttons) {
    const shell = this.#shell;
    if (!this.game || shell.has('trouble') || this.phase === 'results') return;
    if (this.phase !== 'loading') { this.#stop(); shell.closeTo('game'); } // отсчёт под сообщением идти не должен
    sound('error'); shell.steer = null;
    shell.open(S.message(shell, { name: 'trouble', iconName: 'warning', title, text: shell.dev && this.#why ? this.#why : text, buttons, back: () => this.exit(), hints: [['ОК', 'Выбрать'], ['back', 'В меню', () => this.exit()]], phone: this.#notice('warning', title) }));
  }

  /* ---------- телефоны во время партии ---------- */
  // Ждёт ли игра чего-то от этого человека прямо сейчас
  #expects(id) { const m = this.#pads.get(id); return !!m && m.pad.enabled && !m.done && (!BY_BUTTON.has(m.pad.type) || !!m.pad.buttons?.some(b => b.enabled)); }
  // Играть нельзя: пропали все или тот, чей ход
  #blocked() { const gone = this.#offline(); return gone.length > 0 && (gone.length === this.who.size || this.game.onLost === 'pause' && gone.some(p => this.#expects(p.id))); }
  #checkLost() { if (['playing', 'countdown'].includes(this.phase) && this.#blocked()) { this.#stop(); this.#lost(); } }

  // Список игроков изменился: сообщаем игре и решаем, останавливаться ли
  sync(before) {
    if (!this.running) return;
    const shell = this.#shell, was = new Map(before.map(p => [p.id, p])), early = ['prepare', 'loading'].includes(this.phase);
    for (const id of [...this.who]) {
      const p = shell.player(id), old = was.get(id);
      if (!p) { this.#leave(id); shell.toast({ key: id, player: old, title: `${old?.name ?? 'Игрок'} больше не играет` }); continue; }
      if (old && old.name !== p.name) this.#host.post('rename', { id, name: p.name });
      if (old?.online && !p.online) { this.#host.post('lost', { id }); if (!early && !this.#blocked()) shell.toast({ key: id, player: p, title: `Нет связи: ${p.name}`, text: 'Место сохранено' }); }
      if (old && !old.online && p.online) { this.#host.post('back', { id }); shell.dismiss(id); }
    }
    if (!early) this.#latecomers();
    if (!this.#enough()) return;
    if (this.phase === 'prepare') this.#prepared();
    this.#checkLost();
    if (shell.has('lost') && !shell.has('exit')) this.#found(); // пока спрашиваем «Выйти из игры?», сама она не пойдёт
  }
  #found() { if (this.#blocked()) return; if (performance.now() - this.#lostAt < SOON_BACK) this.#countdown(); else this.#pauseMenu(null); }
  #leave(id) { this.who.delete(id); this.#pads.delete(id); this.#host.post('leave', { id }); this.tell(); }

  // Новые люди входят прямо в партию, если игра это умеет. С клавиатуры играет один, и к нему не подсаживаются.
  #latecomers() {
    const { game, who } = this;
    if (!game.lateJoin || this.#solo) return;
    for (const p of this.#shell.online) if (!who.has(p.id) && !this.#bench.has(p.id) && who.size < game.players.max) { who.add(p.id); this.#cast.set(p.id, p); this.#host.post('join', { player: this.#player(p) }); this.tell(); }
  }

  // Людей осталось меньше, чем нужно игре. false, если партии больше нет.
  #enough() {
    const shell = this.#shell, { game, who } = this, { min } = game.players;
    if (!who.size) {
      if (this.#solo) return true;
      this.exit(); shell.toast({ key: 'left', iconName: 'players', title: 'Все вышли из игры' }); return false;
    }
    if (who.size >= min) { clearTimeout(this.#fewTimer); this.#fewTimer = null; if (shell.has('few')) this.#countdown(); return true; }
    if (['prepare', 'loading', 'rules'].includes(this.phase)) { this.#lobbied = true; this.back(); return false; }
    this.#fewTimer ??= setTimeout(() => {
      if (this.phase === 'results' || !this.game) return;
      this.#stop(); shell.steer = null; shell.closeTo('game'); sound('lost');
      shell.open(S.message(shell, { name: 'few', iconName: 'players', title: 'Игроков не хватает', text: `В игру «${game.title}» играют ${together(min)}${game.players.max > min ? ' и больше' : ''}. Соберитесь и начните заново.`, buttons: [['В меню', () => this.exit()]], back: () => this.exit(), phone: this.#notice('players', 'Игроков не хватает') }));
    }, FEW);
    return true;
  }

  #lost() {
    const shell = this.#shell, { game } = this;
    if (shell.has('lost')) return shell.refresh();
    this.phase = 'paused'; this.#lostAt = performance.now(); shell.steer = null; shell.closeTo('game'); sound('lost');
    const phone = (p, name) => ({ k: 'notice', icon: 'phone-off', title: `Нет связи: ${names(this.#offline())}`, text: name ? `Игра на паузе. Что дальше, выбирает ${name}.` : 'Игра на паузе.' });
    shell.open(S.lost(shell, {
      gone: () => this.#offline(), remaining: () => this.#present(), enough: () => this.#present() >= game.players.min, phone,
      wait: () => this.#pauseMenu(null), exit: () => this.#askExit(phone),
      without: () => { for (const p of this.#offline()) this.#leave(p.id); this.#countdown(); },
    }));
  }

  /* ---------- итоги ---------- */
  #finish(result) {
    const shell = this.#shell, { game, who } = this;
    if (!game || !this.#started || this.phase === 'results') return;
    const rows = result.rows ?? [], players = [...this.#cast.values()].filter(p => who.has(p.id) || p.computer || rows.some(r => r.id === p.id)).map(p => shell.player(p.id) ?? p);
    const make = r => S.results(shell, { game, players, result: r, again: () => this.#again(), other: () => this.exit() });
    let layer; try { layer = make({ ...result, rows }); } catch (e) { this.#socket.emit('log', `${game.id}: Pult.finish: ${e.message}`); layer = make({ rows: [] }); } // что бы игра ни прислала, выход с экрана есть
    this.phase = 'results'; this.#lobbied = false; this.#host.focus(false); delete sessionStorage.playing; clearTimeout(this.#fewTimer);
    this.#rested = new Set(shell.online.filter(p => !who.has(p.id)).map(p => p.id));
    shell.steer = null; shell.closeTo('game'); sound(result.win === false ? 'close' : 'win');
    shell.open(layer);
  }

  #again() { this.#same(this.game, [...this.who], { quick: true }); }
  // Ещё раз теми же людьми. Уснувший телефон тоже в составе: экран «Нет связи» назовёт, кого ждём, и никто не выпадет молча.
  // Кто вошёл посреди партии, садится, если есть место.
  #same(game, ids, options) {
    const shell = this.#shell, { min, max } = game.players;
    const list = shell.players.filter(p => ids.includes(p.id) || p.online && !this.#bench.has(p.id)).map(p => p.id);
    if (list.length >= min && list.length <= max) return this.#prepare(game, list, options);
    this.exit(); if (shell.online.length) this.#lobby(game, []); else this.#gather(game); // лобби помнит, кого посадили смотреть
  }

  /* ---------- пульты ---------- */
  #padView(p, mode = 'live') {
    const own = this.#pads.get(p.id);
    if (!this.who.has(p.id)) return { k: 'notice', icon: 'players', title: 'Игра уже идёт', text: this.#bench.has(p.id) ? 'Тебя посадили смотреть. Чтобы играть, выберите «Другая игра» и начните заново.' : 'Смотри на телевизор. В следующей партии тебе найдётся место.' };
    if (!own) return { k: 'notice', icon: 'phone', title: 'Смотри на телевизор', text: 'Когда нужно будет что-то нажать, пульт появится здесь сам.' };
    const warm = mode === 'warm' && WARM.has(own.pad.type);
    return { k: 'pad', v: own.v, pad: own.pad, done: own.done || undefined, live: mode === 'live' || warm, warm: warm || undefined, soon: mode === 'off' || undefined, game: this.game.id };
  }
  // Игра может менять пульт хоть каждый кадр: первую смену показываем сразу, частые собираем
  #padChanged(id) {
    const now = performance.now(), wait = (this.#shown.get(id) ?? -1e9) + PADS - now;
    if (this.#flush.has(id) || this.phase === 'loading') return;
    const send = () => { this.#flush.delete(id); this.#shown.set(id, performance.now()); this.#checkLost(); this.#shell.showPhones(); };
    if (wait <= 0) send(); else this.#flush.set(id, setTimeout(send, wait));
  }

  close() {
    this.#turn++; this.#host.close(); this.#shell.steer = null;
    clearTimeout(this.#failTimer); clearTimeout(this.#fewTimer); this.#fewTimer = null;
    for (const t of this.#flush.values()) clearTimeout(t);
    this.#flush.clear(); this.#pads.clear(); this.#shown.clear();
    const had = this.game;
    this.game = null; this.phase = null; this.who = new Set(); if (had) this.tell(); this.#why = ''; this.#keys = null;
    this.#started = this.#stopped = this.#counting = this.#solo = false;
    delete sessionStorage.playing;
  }
}
