/* «Пульт» для игры на телевизоре. Что умеет и как пользоваться: docs/GAME-SPEC.md */
(() => {
  'use strict';
  const init = (() => { try { const v = JSON.parse(window.name); return v?.pult === 1 ? v : null; } catch { return null; } })();
  const alone = window.parent === window || !init;
  const post = (t, m) => { if (!alone) window.parent.postMessage({ pult: 1, t, ...m }, '*'); };

  /* ---------- ошибки: видны в окне сервера и в проверке ---------- */
  const said = new Set(); // одно и то же каждый кадр не повторяем, иначе за этим не видно остального
  const report = (t, text) => { const line = String(text).slice(0, 1500); if (said.has(line) || said.size >= 40) return false; said.add(line); post(t, { text: line }); return true; };
  const fail = e => { console.error(e); report('error', e?.stack?.includes(e.message) ? e.stack : `${e?.message ?? e}\n${e?.stack ?? ''}`); };
  const warn = text => { if (report('warn', text)) console.warn(`Pult: ${text}`); };
  const call = (fn, ...a) => { try { const r = fn(...a); if (r?.catch) r.catch(fail); return true; } catch (e) { fail(e); return false; } };
  addEventListener('error', e => {
    const file = e.target?.src || e.target?.href;
    if (file) return report('error', `Не загрузился файл ${file}`);
    const text = e.error?.stack ?? e.message; report('error', !e.filename || text.includes(e.filename) ? text : `${text} (${e.filename}:${e.lineno})`); // у опечатки в стеке нет места
  }, true);
  addEventListener('unhandledrejection', e => report('error', e.reason?.stack ?? e.reason));

  /* ---------- события ---------- */
  const NAMES = ['start', 'pause', 'resume', 'press', 'release', 'swipe', 'tap', 'draw', 'answer', 'voice', 'message', 'join', 'leave'];
  const handlers = new Map(NAMES.map(n => [n, new Set()]));
  function on(name, fn) {
    if (!handlers.has(name)) throw new Error(`Pult.on: события «${name}» нет. Есть: ${NAMES.join(', ')}`);
    if (typeof fn !== 'function') throw new Error(`Pult.on('${name}'): нужна функция`);
    handlers.get(name).add(fn);
    return () => handlers.get(name).delete(fn);
  }
  const emit = (name, data) => { for (const fn of [...handlers.get(name)]) call(fn, data); };

  /* ---------- время: стоит до start, на паузе, в отсчёт и после finish ---------- */
  let state = 'loading', started = false, counted = null, time = 0, last = performance.now(), frames = 0; // loading → ready → playing ⇄ paused → ended
  const loops = new Map(), timers = new Set(), running = () => state === 'playing' && !counted;
  let speed = Math.max(1, init?.speed ?? 1); // быстрее единицы бывает только в проверке
  const seconds = (s, who) => { if (!Number.isFinite(s) || s < 0) throw new Error(`${who}: нужно время в секундах, а не ${s}`); return s; };
  function draw(dt) {
    for (const [fn, bad] of [...loops]) {
      if (call(fn, dt, time)) { if (bad) loops.set(fn, 0); continue; }
      loops.set(fn, bad + 1);
      if (bad + 1 === 60) post('broken'); // картинка стоит, а сама игра этого не заметит
    }
  }
  function step(dt) {
    time += dt;
    for (const t of [...timers]) for (let i = 0; i < 10 && timers.has(t) && time >= t.at && running(); i++) { if (t.every) t.at += t.every; else timers.delete(t); call(t.fn); }
    if (running()) draw(dt);
  }
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, Math.max(0, now - last) / 1000); last = now;
    for (let i = 0; i < speed && running(); i++) { keys?.step(dt); step(dt); }
    if (running()) frames++;
  }
  requestAnimationFrame(frame);
  // Время стоит, а картинка могла измениться: окно, люди, вернулись на вкладку. Кадр рисуем после обработчиков самой игры.
  const still = () => { if (['ready', 'playing', 'paused'].includes(state) && !running()) draw(0); };
  let asked = false;
  const redraw = () => { if (!asked) { asked = true; requestAnimationFrame(() => { asked = false; still(); }); } };
  addEventListener('resize', redraw); document.addEventListener('visibilitychange', redraw);
  // Шрифты просим сразу: иначе первый кадр на canvas нарисуется чужим
  document.fonts.addEventListener('loadingdone', redraw);
  for (const font of ['800 20px Unbounded', '500 20px "Golos Text"', '700 20px "Golos Text"']) document.fonts.load(font, 'Пульт 1').catch(() => {});
  const timer = (s, fn, every) => { const t = { at: time + s, fn, every }; timers.add(t); return () => timers.delete(t); };

  /* ---------- звук ---------- */
  const settings = { music: 7, sounds: 8, calm: false, ...init?.settings };
  const contexts = new Set(), hushed = new Set(), Native = window.AudioContext;
  // Пауза должна останавливать и звук, который игра создала сама
  if (Native) window.AudioContext = window.webkitAudioContext = class AudioContext extends Native { constructor(options) { super(options); contexts.add(this); } };
  let sound = null;
  const gain = v => (v / 10) ** 1.5;
  function mixer() {
    if (sound) return sound;
    const context = new AudioContext({ latencyHint: 'interactive' }), duck = new GainNode(context), node = (v, to) => { const g = new GainNode(context, { gain: gain(v) }); g.connect(to); return g; };
    duck.connect(context.destination); // под голос диктора музыка сама становится тише
    sound = { context, duck, sounds: node(settings.sounds, context.destination), music: node(settings.music, duck) };
    if (state === 'paused') hush();
    return sound;
  }
  // Игра может говорить и голосом браузера. Его пауза одна на весь браузер, поэтому снимаем её и при загрузке: из прошлой игры могли выйти на полуслове.
  const voice = window.speechSynthesis; voice?.resume();
  const hush = () => { for (const c of contexts) if (c.state === 'running') { hushed.add(c); c.suspend(); } if (voice?.speaking) voice.pause(); };
  const unhush = () => { for (const c of hushed) c.resume().catch(() => {}); hushed.clear(); voice?.resume(); };
  const wake = () => { if (state !== 'paused' && state !== 'ended') for (const c of contexts) if (c.state === 'suspended') c.resume().catch(() => {}); };
  const audio = {
    get context() { return mixer().context; }, get sounds() { return mixer().sounds; }, get music() { return mixer().music; },
    async load(src) {
      const r = await fetch(src);
      if (!r.ok) throw new Error(`Pult.audio.load: нет файла ${src}`);
      return mixer().context.decodeAudioData(await r.arrayBuffer());
    },
    play(buffer, { volume = 1, rate = 1, loop = false, music = false } = {}) {
      const { context } = mixer(), src = new AudioBufferSourceNode(context, { buffer, loop, playbackRate: rate }), g = new GainNode(context, { gain: volume });
      src.connect(g).connect(music ? sound.music : sound.sounds); src.start();
      return { source: src, volume: g.gain, stop(fade = .05) { g.gain.setTargetAtTime(0, context.currentTime, fade / 3); src.stop(context.currentTime + fade); } };
    },
    say, prepare,
  };

  /* ---------- диктор: фразу озвучивает лаунчер через интернет, живьём. Нет ключа, сети или времени: тишина, игра идёт дальше ---------- */
  const phrases = new Map(), asks = new Map(), planned = new Map(); // фраза → { n, soon, made: обещание звука }; номер просьбы → куда его отдать; что приготовить заранее
  let asking = 0, turn = 0, speaking = null, retry = 0, tries = 0;
  // У голосов разная громкость: самое громкое место фразы всегда одинаковое
  function level(buffer) {
    let peak = 0; for (let c = 0; c < buffer.numberOfChannels; c++) for (const v of buffer.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
    return peak ? { buffer, gain: Math.min(6, .9 / peak) } : null;
  }
  function phrase(text, { voice } = {}, soon) {
    const words = none(text) ? '' : String(text).replace(/\s+/g, ' ').trim(), key = `${voice ?? ''} ${words}`;
    if (!words) throw new Error('Pult.audio.say: нужен текст');
    if ([...words].length > 200) { warn(`Pult.audio.say: «${words.slice(0, 40)}…» длиннее 200 знаков, диктор её не прочтёт. Разбейте на части`); return Promise.resolve(null); }
    if (soon) planned.set(key, [words, { voice }]);
    if (alone || !settings.sounds) return Promise.resolve(null);
    let p = phrases.get(key);
    if (!p) {
      phrases.set(key, p = { n: ++asking, soon });
      p.made = new Promise(done => { asks.set(p.n, done); post('say', { n: p.n, text: words, voice, soon }); }).then(async bytes => bytes ? level(await mixer().context.decodeAudioData(bytes)) : null).catch(() => null)
        .then(sound => { p.soon = false; if (!sound) phrases.delete(key); return sound; }); // не вышло: в следующий раз попросим снова
    } else if (p.soon && !soon) { p.soon = false; post('say', { n: p.n, text: words, voice }); } // готовили на потом, а нужна уже сейчас: сервер пропустит её вперёд
    return p.made;
  }
  // Что приготовить не вышло, через полминуты просим ещё: сбой у сайта обычно проходит
  function prepare(texts, options) {
    return Promise.all([texts].flat().map(t => phrase(t, options, true))).then(list => {
      if (list.every(Boolean)) return true;
      if (!retry && tries < 4 && !alone) retry = setTimeout(() => { retry = 0; tries++; refill(); }, 31e3);
      return false;
    });
  }
  function refill() { if (state !== 'ended' && settings.sounds) for (const [text, options] of planned.values()) prepare(text, options); }
  // Говорит один голос: новая фраза обрывает прошлую. Ответ: true, когда договорил, и false, если не вышло, опоздал или перебили.
  async function say(text, { volume = 1, wait = 2, voice } = {}) {
    const mine = ++turn, late = new Promise(done => setTimeout(done, wait * 1000, null)), made = await Promise.race([phrase(text, { voice }), late]); // опоздавшая пригодится в следующий раз
    if (!made || mine !== turn) return false;
    const { context, duck } = mixer(), ready = () => context.state === 'running' || state === 'paused' && hushed.has(context); // на паузе фраза подождёт её конца
    if (!ready() && state !== 'paused' && state !== 'ended') await Promise.race([context.resume().catch(() => {}), new Promise(done => setTimeout(done, 300))]);
    if (!ready() || mine !== turn) return false; // браузер ещё не разрешил звук, или партия давно кончилась
    speaking?.stop();
    const play = speaking = audio.play(made.buffer, { volume: volume * made.gain });
    duck.gain.setTargetAtTime(.35, context.currentTime, .06);
    return new Promise(done => { play.done = done; play.source.onended = () => {
      const whole = speaking === play;
      if (whole) { speaking = null; duck.gain.setTargetAtTime(1, context.currentTime, .15); }
      done(whole);
    }; });
  }

  /* ---------- игроки ---------- */
  const players = [], records = new Map(); // id → { player, v: номер пульта, pad, json, down: нажато для игры, held: палец на кнопке, answered }
  const gone = new Map(); // id → запись того, кто ушёл: вернётся, и для игры это будет тот же объект
  let common = null, waiting = [];

  class Player {
    x = 0; y = 0; touching = false; draft = null;
    constructor({ id, number, name, color, online = true, computer = false }) { Object.assign(this, { id, number, name, color, online, computer }); }
    isDown(button) { return !!records.get(this.id)?.down.has(String(button)); }
    pad(pad) { order(this, pad); }
    vibrate(pattern = 50) { if (records.has(this.id)) post('fx', { to: this.id, fx: { vibrate: pattern } }); }
  }
  function add(p) {
    const { player, v } = gone.get(p.id) ?? { player: new Player(p), v: init?.v0 ?? 0 }; gone.delete(p.id); // номера пультов идут дальше: старые нажатия к новым не подойдут
    Object.assign(player, { number: p.number, name: p.name, color: p.color, online: p.online ?? true, draft: null });
    records.set(p.id, { player, v, pad: null, json: '', down: new Map(), held: new Set(), answered: false });
    players.push(player); players.sort((a, b) => a.number - b.number);
    if (common) order(player, common);
    return player;
  }
  // Палец не поднимали, но кнопка больше не считается нажатой
  function letGo(r, only) {
    for (const [id, button] of [...r.down]) if (!only || only(id)) { r.down.delete(id); emit('release', { player: r.player, button, forced: true }); }
    if (!only) { r.player.x = r.player.y = 0; r.player.touching = false; }
  }

  /* ---------- пульты ---------- */
  const FIELDS = { buttons: [], touch: [], stick: [], tilt: ['mode'], draw: ['confirm'], voice: [], choice: ['options', 'confirm'], text: ['placeholder', 'max', 'confirm'], secret: [], notice: [], page: ['data', 'early'] };
  const TYPES = Object.keys(FIELDS), ASKS = new Set(['choice', 'text', 'draw']);
  const LIMITS = { title: 40, text: 90, confirm: 14, placeholder: 20 };
  const ref = p => typeof p === 'object' && p ? p.id : p;
  const none = v => v === undefined || v === null || v === '';
  const given = new WeakMap(); // пульт → id кнопок, какими их дала игра: телефону они уходят строкой, а в событиях нужны прежние
  const label = (where, v, max) => { const s = String(v ?? ''); if ([...s].length > max) warn(`${where}: «${s}» длиннее ${max} знаков, на телефоне может не поместиться`); return s; };

  const icon = (where, name) => { if (init?.icons && !init.icons.includes(String(name))) warn(`${where}: иконки «${name}» нет. Есть: ${init.icons.join(', ')}`); return String(name); };

  function clean(pad) {
    const type = pad?.type;
    if (!Object.hasOwn(FIELDS, type ?? '')) throw new Error(`pad: ${type === undefined ? 'нужно поле type' : `типа «${type}» нет`}. Есть: ${TYPES.join(', ')}`);
    for (const k of Object.keys(pad)) if (!['type', 'key', 'title', 'text', 'icon', 'enabled', 'buttons', ...FIELDS[type]].includes(k)) warn(`pad: у типа «${type}» нет поля «${k}»`);
    if (ASKS.has(type) && (pad.key === undefined || pad.key === null)) throw new Error(`pad: у типа «${type}» обязателен key. Новый вопрос это новый key, например номер раунда`);
    const out = { type, key: typeof pad.key === 'object' ? pad.key && JSON.stringify(pad.key) : pad.key ?? null, enabled: pad.enabled !== false };
    for (const k of ['title', 'text', 'confirm', 'placeholder']) if (pad[k] !== undefined && typeof pad[k] !== 'boolean') out[k] = label(`pad.${k}`, pad[k], LIMITS[k]);
    if (pad.confirm === false) out.confirm = false; // без кнопки: ответ уходит сразу
    if (pad.icon) out.icon = icon('pad.icon', pad.icon);
    if (type === 'buttons' || pad.buttons && !(Array.isArray(pad.buttons) && !pad.buttons.length)) { // пустой список под полем это просто «без кнопок»
      if (!Array.isArray(pad.buttons) || !pad.buttons.length || pad.buttons.length > 4) throw new Error('pad.buttons: нужен массив, от одной до четырёх кнопок');
      if (['choice', 'text', 'page'].includes(type)) warn(`pad: у типа «${type}» кнопок нет`);
      out.buttons = pad.buttons.map(b => { if (none(b?.id)) throw new Error('pad.buttons: у каждой кнопки нужен id'); if (!b.label && !b.icon) warn(`pad.buttons: у кнопки «${b.id}» нет ни label, ни icon, на телефоне она пустая`); return { id: String(b.id), label: label('pad.buttons', b.label, 12), icon: b.icon ? icon('pad.buttons', b.icon) : undefined, enabled: b.enabled !== false }; });
      if (new Set(out.buttons.map(b => b.id)).size < out.buttons.length) throw new Error('pad.buttons: id кнопок должны различаться');
      given.set(out, new Map(pad.buttons.map(b => [String(b.id), b.id])));
    }
    if (type === 'tilt') { if (![undefined, 'wheel', 'aim'].includes(pad.mode)) warn(`pad.mode: «${pad.mode}» нет, есть 'wheel' и 'aim'. Пока это руль`); out.mode = pad.mode === 'aim' ? 'aim' : 'wheel'; }
    if (type === 'text') { out.max = Math.min(300, Math.max(1, pad.max ?? 60)); }
    if (type === 'page') { out.data = pad.data === undefined ? null : JSON.parse(JSON.stringify(pad.data)); if (pad.early) out.early = true; } // early: пальцы можно класть уже во время 3-2-1
    if (type === 'choice') {
      if (!Array.isArray(pad.options) || !pad.options.length || pad.options.length > 8) throw new Error('pad.options: нужен массив, от одного до восьми вариантов');
      out.options = pad.options.map(o => {
        if (o?.id === undefined || o.id === null) throw new Error('pad.options: у каждого варианта нужен id');
        const who = o instanceof Player ? o : o.player, known = (records.get(ref(who)) ?? gone.get(ref(who)))?.player; // можно передать и сам Pult.players, и того, кто уже ушёл
        if (!known && none(o.label)) warn(`pad.options: у варианта «${o.id}» ${none(who) ? 'нет ни label, ни player' : 'в player не игрок, а label нет'}, на телефоне он пустой`);
        return { id: o.id, label: label('pad.options', o.label ?? known?.name, 40), number: known?.number, enabled: o.enabled !== false };
      });
    }
    return out;
  }

  // Игра может звать pad() хоть каждый кадр и по нескольку раз. На телефон уходит последний заказ и только если он другой.
  const orders = new Map();
  function order(player, pad) {
    const next = clean(pad);
    if (!records.has(player.id)) return; // ушёл из игры
    if (!orders.size) queueMicrotask(deliverPads);
    orders.set(player.id, next);
  }
  function deliverPads() { const list = [...orders]; orders.clear(); for (const [id, pad] of list) if (records.has(id)) show(records.get(id), pad); }
  function show(r, next) {
    const json = JSON.stringify(next);
    if (json === r.json) return;
    const fresh = r.pad?.type !== next.type || r.pad.key !== next.key || r.pad.mode !== next.mode; // тот же пульт, пока не сменились type, key и mode
    r.json = json; r.pad = next;
    if (fresh) { r.v++; r.answered = false; r.player.draft = null; r.held.clear(); letGo(r); }
    else if (!next.enabled) letGo(r);
    else letGo(r, id => !lit(r, id));
    for (const b of [...r.held]) if (!lit(r, b)) r.held.delete(b); // погасшую кнопку нажимают заново: иначе в игре на реакцию выиграл бы палец, который на ней просто лежал
    sendPad(r);
  }
  const lit = (r, id) => !!r.pad?.enabled && !!r.pad.buttons?.some(b => b.id === id && b.enabled);
  const sendPad = r => post('pad', { to: r.player.id, v: r.v, pad: r.pad, done: r.answered, keys: keys?.player === r.player ? keys.legend(r.pad) : undefined });
  function padAll(pad) { clean(pad); common = pad; for (const p of players) order(p, pad); }

  /* ---------- нажатия ---------- */
  const LASTING = new Set(['answer', 'voice', 'message', 'draw']); // ответ не должен пропасть, даже если пришёл в паузу
  function deliver(id, v, type, a) {
    const r = records.get(id);
    if (!r || v !== r.v || state === 'ended') return; // нажали на прошлом пульте
    const { player, pad, down, held } = r, button = String(a[0]);
    if (type === 'press') { if (lit(r, button)) held.add(button); } else if (type === 'release') held.delete(button);
    if (type === 'draft') { player.draft = a[0]; return; }
    if (!running()) { if (LASTING.has(type)) waiting.push([id, v, type, a]); return; }
    if (type === 'press') press(r, button);
    else if (type === 'release') { const was = down.get(button); if (down.delete(button)) emit('release', { player, button: was, forced: false }); }
    else if (!pad.enabled) return;
    else if (type === 'swipe') emit('swipe', { player, dir: a[0], dx: a[1], dy: a[2], speed: a[3] });
    else if (type === 'tap') emit('tap', { player, x: a[0], y: a[1] });
    else if (type === 'draw') { if (!r.answered) emit('draw', { player, points: a[0], start: !!a[1], end: !!a[2] }); }
    else if (type === 'message') emit('message', { player, data: a[0] });
    else if (type === 'voice') emit('voice', { player, blob: new Blob([a[0]], { type: a[1] }), seconds: a[2] });
    else if (type === 'answer') {
      if (ASKS.has(pad.type) && r.answered) return; // на один вопрос один ответ
      if (ASKS.has(pad.type)) { r.answered = true; sendPad(r); }
      player.draft = null; emit('answer', { player, value: a[0] });
    }
  }
  function press(r, button) {
    if (r.down.has(button) || !lit(r, button)) return;
    const id = given.get(r.pad).get(button); r.down.set(button, id); emit('press', { player: r.player, button: id });
  }
  function input({ id, v, x, y, d, ev }) {
    const r = records.get(id);
    if (!r) return;
    for (const [ver, type, ...a] of ev ?? []) deliver(id, ver, type, a);
    if (v === r.v && running() && r.pad?.enabled) Object.assign(r.player, { x, y, touching: !!d });
  }
  // Время пошло: палец, который уже лежит на кнопке, нажимает её, а ответы с паузы доходят
  function go() {
    last = performance.now();
    for (const r of [...records.values()]) for (const b of [...r.held]) press(r, b);
    const list = waiting; waiting = []; for (const m of list) deliver(...m);
  }

  /* ---------- пауза: замирает всё, что лаунчер может остановить сам ---------- */
  // Анимации из CSS останавливает стиль: после pause() из кода они перестают слушаться animation-play-state самой игры
  let frozen = [];
  const ice = document.createElement('style'), media = new Set(), { play } = HTMLMediaElement.prototype;
  ice.textContent = '*, *::before, *::after { animation-play-state: paused !important; }';
  // new Audio() на странице не найти, поэтому запоминаем всё, что хоть раз заиграло
  HTMLMediaElement.prototype.play = function () { if (!media.has(this)) { media.add(this); this.addEventListener('ended', () => media.delete(this), { once: true }); } return play.call(this); };
  function freeze() {
    if (!ice.isConnected) document.head.append(ice);
    frozen = document.getAnimations().filter(a => a.playState === 'running' && !(a instanceof CSSAnimation)).concat([...new Set([...media, ...document.querySelectorAll('video, audio')])].filter(m => !m.paused));
    for (const a of frozen) try { a.pause(); } catch { /* уже закончилась */ }
    hush();
  }
  function melt() {
    ice.remove();
    for (const a of frozen) try { a.play()?.catch?.(() => {}); } catch { /* элемент убрали */ }
    frozen = []; unhush();
  }

  const early = new Map(); // id → кто вошёл до start, или null, если ушёл
  const incoming = {
    start() {
      if (state !== 'ready') return;
      state = 'playing'; started = true; emit('start'); if (running()) go();
      const list = [...early]; early.clear(); for (const [id, player] of list) if (player) incoming.join({ player }); else incoming.leave({ id });
    },
    pause() { if (state !== 'playing') return; for (const r of records.values()) letGo(r); if (state !== 'playing') return; state = 'paused'; keys?.clear(); emit('pause'); freeze(); },
    resume() { if (state !== 'paused') return; state = 'playing'; melt(); emit('resume'); if (running()) go(); },
    counted() { const done = counted; if (!done) return; counted = null; done(); if (running()) go(); },
    input,
    said({ n, sound: bytes }) { asks.get(n)?.(bytes); asks.delete(n); },
    settings({ settings: next }) {
      const quiet = !settings.sounds; Object.assign(settings, next);
      if (quiet) refill(); // звук включили посреди партии
      if (sound) for (const k of ['sounds', 'music']) sound[k].gain.setTargetAtTime(gain(settings[k]), sound.context.currentTime, .03);
    },
    // Кто вошёл или ушёл, пока читали правила, игра узнаёт сразу после start: до него состав не меняется
    join({ player }) {
      const r = records.get(player.id);
      if (!started) {
        if (!r) return void early.set(player.id, player);
        early.delete(player.id); Object.assign(r.player, { name: player.name, online: true }); if (r.pad) sendPad(r); return redraw(); // вышел и вернулся: для игры он никуда не уходил
      }
      if (!r) { emit('join', { player: add(player) }); redraw(); }
    },
    rename({ id, name }) { const p = records.get(id)?.player ?? early.get(id); if (p) { p.name = name; redraw(); } },
    lost({ id }) { const r = records.get(id), q = early.get(id); if (q) q.online = false; if (r?.player.online) { r.held.clear(); letGo(r); r.player.online = false; redraw(); } },
    back({ id }) { const p = records.get(id)?.player ?? early.get(id); if (p) { p.online = true; redraw(); } },
    leave({ id }) {
      const r = records.get(id); if (!r) return void early.delete(id);
      r.held.clear(); letGo(r); r.player.online = false;
      if (!started) { early.set(id, null); return redraw(); }
      records.delete(id); gone.set(id, r); players.splice(players.indexOf(r.player), 1);
      if (state !== 'ended') { emit('leave', { player: r.player }); redraw(); }
    },
    speed({ speed: next }) { speed = Math.max(1, next); },
    ping({ n }) { if (running()) wake(); post('pong', { n, state, frames, time }); },
  };
  addEventListener('message', e => { if (e.source === window.parent && e.data?.pult === 1) incoming[e.data.t]?.(e.data); });

  /* ---------- мышь и клавиатура ---------- */
  // Esc ставит паузу, даже когда щёлкнули по игре. Пока время стоит, клавиши и мышь до игры не доходят, а зажатое отпускается само.
  const pressed = new Map(), BACK = ['Escape', 'BrowserBack', 'GoBack', 'ContextMenu'];
  const stop = e => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
  addEventListener('keydown', e => {
    if (!e.isTrusted) return; // клавишу послал адаптер готовой игры, она для самой игры
    if (BACK.includes(e.key)) { stop(e); if (!e.repeat) post('key', { key: e.key }); return; }
    if (e.metaKey || e.ctrlKey) return;
    wake();
    if (!alone && !running()) return stop(e);
    pressed.set(e.code, { key: e.key, code: e.code }); keys?.key(e, true);
  }, true);
  addEventListener('keyup', e => { pressed.delete(e.code); if (!alone && !running() && e.isTrusted) return stop(e); keys?.key(e, false); }, true);
  for (const type of ['pointerdown', 'mousedown', 'click', 'dblclick', 'touchstart']) addEventListener(type, e => { if (type === 'pointerdown') wake(); if (!alone && !running() && e.isTrusted) stop(e); }, { capture: true, passive: false });
  function dropKeys() {
    for (const k of pressed.values()) (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keyup', { ...k, bubbles: true }));
    pressed.clear(); dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
  }
  on('pause', dropKeys); addEventListener('blur', () => { if (running()) dropKeys(); keys?.clear(); });
  // Курсор поверх игры прячем, как только мышь замерла
  let still_ = null; const cursor = document.createElement('style'); cursor.textContent = '.pult-still, .pult-still * { cursor: none !important; }';
  const hide = () => { clearTimeout(still_); document.documentElement.classList.remove('pult-still'); still_ = setTimeout(() => document.documentElement.classList.add('pult-still'), 2500); };
  if (!alone) addEventListener('DOMContentLoaded', () => { document.head.append(cursor); document.documentElement.classList.add('pult-still'); });
  let moved = 0, at = '';
  addEventListener('pointermove', e => { const now = performance.now(), pos = `${e.screenX},${e.screenY}`; if (e.pointerType === 'mouse' && pos !== at && now - moved > 200) { if (at) { post('mouse'); hide(); } moved = now; at = pos; } }, true);

  // Игрок без телефона: пульт ему заменяют мышь и клавиши. Он же помогает единственному игроку с телефоном.
  class Keys {
    #dirs = new Set(); #start = null; #mouse = [0, 0];
    static DIR = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down' };
    static VEC = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
    constructor(player) {
      this.player = player;
      const pos = e => [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1];
      addEventListener('pointermove', e => { this.#mouse = pos(e); });
      addEventListener('pointerdown', e => { if (!running() || e.button) return; const [x, y] = pos(e); this.#start = { x, y, px: e.clientX, py: e.clientY, t: performance.now() }; if (this.pad?.type !== 'touch') this.#button(0, true); });
      addEventListener('pointerup', e => {
        const s = this.#start; if (!s) return; this.#start = null;
        if (this.pad?.type !== 'touch') return this.#button(0, false);
        const dx = e.clientX - s.px, dy = e.clientY - s.py, far = Math.hypot(dx, dy), ms = performance.now() - s.t;
        if (far < 12 && ms < 400) this.#event('tap', s.x, s.y); else if (far > 40 && ms < 700) this.#swipe(dx / far, dy / far, Math.min(1, far / ms / 2.5));
      });
    }
    get record() { return records.get(this.player.id); }
    get pad() { return this.record?.pad; }
    #event(...e) { const r = this.record; if (r) deliver(this.player.id, r.v, e[0], e.slice(1)); }
    #button(i, down) { const b = this.pad?.buttons?.[i]; if (b) this.#event(down ? 'press' : 'release', b.id); }
    #swipe(dx, dy, speed) { this.#event('swipe', Math.abs(dx) > Math.abs(dy) ? dx < 0 ? 'left' : 'right' : dy < 0 ? 'up' : 'down', dx, dy, speed); }
    key(e, down) {
      if (e.repeat) return;
      const { pad } = this, dir = Keys.DIR[e.code]; if (!pad) return;
      const digit = /^(Digit|Numpad)([1-8])$/.exec(e.code)?.[2];
      if (pad.type === 'choice') { const o = pad.options[digit - 1]; if (down && o?.enabled) this.#event('answer', o.id); return; }
      const i = e.code === 'Space' || e.code === 'Enter' ? 0 : /^(Digit|Numpad)[1-4]$/.test(e.code) ? e.code.at(-1) - 1 : dir ? pad.buttons?.findIndex(b => b.icon === dir) ?? -1 : -1;
      if (i >= 0) { e.preventDefault(); this.#button(i, down); if (dir) return; }
      if (!dir) return;
      e.preventDefault();
      if (pad.type === 'touch') { if (down) this.#swipe(...Keys.VEC[dir], .7); } else if (down) this.#dirs.add(dir); else this.#dirs.delete(dir);
    }
    clear() { this.#dirs.clear(); this.#start = null; }
    step(dt) {
      const { pad, player } = this; if (!pad?.enabled) return;
      if (pad.type === 'touch' || pad.type === 'tilt' && pad.mode === 'aim') { if (this.#used) { [player.x, player.y] = this.#mouse; player.touching = !!this.#start; } return; }
      if (pad.type !== 'stick' && pad.type !== 'tilt') return;
      let x = 0, y = 0; for (const d of this.#dirs) { x += Keys.VEC[d][0]; if (pad.mode !== 'wheel') y += Keys.VEC[d][1]; }
      const len = Math.hypot(x, y) || 1, k = Math.min(1, dt * 12);
      if (!this.#dirs.size && !player.computer && !this.#moving) return; // ведёт телефон
      this.#moving = this.#dirs.size > 0 || Math.hypot(player.x, player.y) > .02;
      player.x += (x / len - player.x) * k; player.y += (y / len - player.y) * k; player.touching = this.#dirs.size > 0;
      if (!this.#moving) player.x = player.y = 0;
    }
    #moving = false;
    // Мышь ведёт луч, только пока ею пользуются: телефон важнее
    get #used() { return this.player.computer || this.#start || performance.now() - moved < 1000; }
    legend(pad) {
      const out = [], at = b => pad.buttons.indexOf(b);
      if (pad.type === 'tilt' && pad.mode === 'wheel') out.push(['← →', pad.title || 'Руль']); else if (pad.type === 'stick') out.push(['← ↑ ↓ →', pad.title || 'Движение']);
      else if (pad.type === 'touch') out.push(['Мышь', pad.title || 'Поле']); else if (pad.type === 'tilt') out.push(['Мышь', pad.title || 'Прицел']);
      else if (pad.type === 'choice') out.push([`1–${pad.options.length}`, pad.title || 'Выбор']);
      for (const b of pad.buttons ?? []) out.push([{ left: '←', right: '→', up: '↑', down: '↓' }[b.icon] && pad.type === 'buttons' ? { left: '←', right: '→', up: '↑', down: '↓' }[b.icon] : at(b) ? String(at(b) + 1) : 'Пробел', b.label]);
      return out;
    }
  }
  let keys = null;

  /* ---------- память ---------- */
  const memory = init?.storage ?? {};
  const storage = {
    get(key, fallback = null) { return Object.hasOwn(memory, key) ? structuredClone(memory[key]) : fallback; },
    set(key, value) {
      const json = JSON.stringify(value);
      if (json === undefined || value === null) delete memory[key]; else memory[key] = JSON.parse(json);
      post('store', { key: String(key), value: memory[key] ?? null });
    },
  };

  /* ---------- конец партии ---------- */
  // Что бы ни передали, партия заканчивается: редкий исход мог не попасться ни на одной проверке
  function finish(result) {
    if (state === 'ended') return;
    if (!started) throw new Error('Pult.finish: партия ещё не началась, дождитесь события start');
    if (result === null || typeof result !== 'object') { if (result !== undefined) warn(`Pult.finish: нужен объект, а не ${result}`); result = {}; }
    const list = k => { const v = result[k]; if (v === undefined || v === null || v === false) return; if (Array.isArray(v)) return v; warn(`Pult.finish: ${k} это список, даже если там одна строка`); return [v]; };
    const known = ['title', 'text', 'scores', 'unit', 'lowWins', 'winners', 'win', 'stats'];
    for (const k of Object.keys(result)) if (!known.includes(k)) warn(`Pult.finish: поля «${k}» нет. Есть: ${known.join(', ')}`);
    const rows = (list('scores') ?? []).filter(r => r && typeof r === 'object').map(({ player, score, label: text }) => {
      const bad = score !== null && !Number.isFinite(score);
      if (bad) warn(`Pult.finish: score должен быть числом, а не ${score}. У того, кто не дошёл, null`);
      if (ref(player) === undefined) warn('Pult.finish: в строке scores нет player');
      return { id: ref(player), score: bad ? null : score, label: text === undefined ? undefined : String(text) };
    });
    const { unit, lowWins, win } = result, winners = list('winners')?.map(ref);
    const [title, text] = [['title', 40], ['text', 90]].map(([k, max]) => { const v = result[k] === undefined || result[k] === null ? undefined : String(result[k]); if ([...v ?? ''].length > max) warn(`Pult.finish: ${k} длиннее ${max} знаков, на экране итогов он станет мелким`); return v; });
    const stats = (list('stats') ?? []).filter(s => s && typeof s === 'object').map(s => ({ label: String(s.label ?? ''), value: typeof s.value === 'number' ? s.value : String(s.value ?? '') })); // null и false пропускаем: рекорда может и не быть
    const listed = rows.length || (winners ? players.length : 0); // победители без очков: лаунчер покажет всех, кто играл
    if (stats.length && listed + stats.length > 8) warn(`Pult.finish: на экране итогов восемь строк, а игроков и stats ${listed + stats.length}. Лишние stats не видны`);
    // Сначала конец, потом кнопки: release после finish() игре уже не нужен и мог бы вызвать его ещё раз
    state = 'ended'; timers.clear(); loops.clear(); waiting = []; keys = null;
    for (const { down, held, player } of records.values()) { down.clear(); held.clear(); player.x = player.y = 0; player.touching = false; }
    if (sound) sound.music.gain.setTargetAtTime(0, sound.context.currentTime, .3);
    setTimeout(() => { freeze(); speaking?.done(false); }, 3000); // победный звук успеет доиграть, а фраза, которую оборвали, ответит игре
    post('finish', { time, result: JSON.parse(JSON.stringify({ title, text, unit, lowWins, win, winners, stats, rows })) });
  }

  window.Pult = {
    players, settings, storage, audio, on, finish, pad: padAll,
    ready() { if (state !== 'loading') return; state = 'ready'; draw(0); deliverPads(); post('ready'); }, // пульт могли дать и в первом кадре, лаунчеру он нужен до правил
    loop(fn) { if (typeof fn !== 'function') throw new Error('Pult.loop: нужна функция'); loops.set(fn, 0); return () => loops.delete(fn); },
    after: (s, fn) => timer(seconds(s, 'Pult.after'), fn, 0),
    every: (s, fn) => timer(Math.max(.01, seconds(s, 'Pult.every')), fn, Math.max(.01, s)),
    countdown() {
      return new Promise(done => {
        if (state === 'ended') return;
        const before = counted; counted = () => { before?.(); done(); };
        for (const r of records.values()) letGo(r);
        if (state === 'ended') return;
        redraw(); post('countdown');
      });
    },
    pause: () => post('pause'),
    plural(n, [one, few, many]) { const a = Math.abs(n) % 100, b = a % 10; return !Number.isInteger(n) ? few : b === 1 && a !== 11 ? one : b >= 2 && b <= 4 && (a < 12 || a > 14) ? few : many; },
  };
  for (const p of init?.players ?? []) add(p);
  if (init?.computer && players.length === 1) keys = new Keys(players[0]);

  if (alone) addEventListener('DOMContentLoaded', () => {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:grid;place-content:center;gap:16px;padding:40px;background:#07080b;color:#f4f1ea;font:500 22px/1.4 system-ui;text-align:center';
    el.innerHTML = '<b style="font-size:32px">Эту игру запускает «Пульт»</b><span>Откройте меню на главной странице или выполните в папке проекта: npm run dev и имя игры</span>';
    document.body.append(el);
  });
  post('hello');
})();
