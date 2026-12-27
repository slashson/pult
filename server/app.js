import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import QRCode from 'qrcode';
import { Server } from 'socket.io';
import { certificate } from './cert.js';
import { Games, withAdapter } from './games.js';
import { isGameHost, isLoopback, lanAddress, plainAddress, realCandidate, sameOrigin } from './net.js';
import { Room } from './room.js';
import { Speech } from './speech.js';
import { Store } from './store.js';

export const ROOT = path.resolve(import.meta.dirname, '..');
export const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;
// Вечер не должен зависеть от интернета, поэтому игра грузит файлы только из своей папки
const OWN_FILES = "default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:";
// По этому числу открытая страница узнаёт, что «Пульт» обновили, и перезагружается
const BUILD = Math.max(...['console', 'sdk'].flatMap(dir => fs.readdirSync(path.join(ROOT, dir), { recursive: true }).map(f => fs.statSync(path.join(ROOT, dir, f)).mtimeMs)));

// Первый свободный порт начиная с нужного
function listen(server, port, host, tries = 30) {
  return new Promise((resolve, reject) => {
    const fail = e => {
      server.off('listening', done);
      if (e.code === 'EADDRINUSE' && port && tries > 0) resolve(listen(server, port + 1, host, tries - 1)); else reject(e);
    };
    const done = () => { server.off('error', fail); resolve(server.address().port); };
    server.once('error', fail).once('listening', done).listen(port, host);
  });
}

// Порт бывает занят программой, которая слушает только этот компьютер: тогда по адресу localhost ответит она, а не мы
async function answers(port, run) {
  const ping = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(2000) }).then(r => r.json()).catch(() => null);
  const other = await new Promise(done => { const s = net.connect(port, '::1', () => { s.destroy(); done(true); }).on('error', () => done(false)); });
  return ping?.run === run && !other;
}

// Клеток 25×25: чем они крупнее, тем с большего расстояния их видит камера. Запас прочности берём какой поместится.
function qrCode(text) {
  const make = errorCorrectionLevel => QRCode.create(text, { errorCorrectionLevel }), { size, data } = (make('Q').version > make('M').version ? make('M') : make('Q')).modules;
  let d = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    if (!data[y * size + x]) continue;
    const from = x; while (x + 1 < size && data[y * size + x + 1]) x++;
    d += `M${from} ${y}h${x - from + 1}v1H${from}z`;
  }
  return { size, d };
}

/**
 * Собирает и запускает сервер. onshutdown вызывается, когда «Пульт» выключили с экрана.
 * Возвращает { port, httpsPort, join, hasScreen, close }.
 */
export async function createPult({ port = 7777, httpsPort = port && port + 1, dataDir = path.join(ROOT, '.data'), gamesDir = path.join(ROOT, 'Games'),
  dev = false, address = lanAddress, onshutdown = () => {}, log = () => {}, speechFile = path.join(dataDir, 'speech.json'), speechApi } = {}) {
  const store = new Store(dataDir, e => { log(`Не сохраняется в папку ${dataDir}: ${e.message}`); tv?.emit('unsaved'); });
  const room = new Room(), games = new Games(gamesDir).watch(), speech = new Speech(speechFile, { log, api: speechApi, games: gamesDir }), epoch = Date.now(), run = randomUUID();
  // В чужую страницу экран и пульт не вставить: иначе она отбирала бы экран посреди игры
  const app = express().disable('x-powered-by'), page = file => (_, res) => res.set('Content-Security-Policy', "frame-ancestors 'self'").sendFile(path.join(ROOT, 'console', file), { cacheControl: false });
  const files = dir => express.static(dir, { cacheControl: false, index: false, redirect: false });

  app.use((req, res, next) => {
    if (!sameOrigin(req)) return res.status(403).end();
    if (isGameHost(req) && !/^\/(games|sdk|socket\.io|api\/ping)\b/.test(req.path)) return res.status(403).end(); // под адресом игры меню не открыть
    res.set({ 'Cache-Control': 'no-cache', 'Origin-Agent-Cluster': '?1', 'X-Content-Type-Options': 'nosniff' });
    next();
  });
  app.get('/api/ping', (_, res) => res.json({ pult: true, version: VERSION, dev, run }));
  app.get('/', (req, res) => res.redirect(isLoopback(req.socket.remoteAddress) && !/Android|iPhone|iPod|iPad|Mobile/i.test(req.get('user-agent')) ? '/tv' : '/p'));
  app.get('/tv', page('tv/index.html'));
  app.get('/p', page('phone/index.html'));
  app.get('/dev', (req, res, next) => isLoopback(req.socket.remoteAddress) ? next() : res.status(403).end(), page('dev/index.html'));
  app.use('/console', files(path.join(ROOT, 'console')));
  app.use('/sdk', files(path.join(ROOT, 'sdk')));
  app.get('/socket.io/socket.io.js', (_, res) => res.type('js').send('')); // у готовой игры со своим сервером: внутри «Пульта» связь ей не нужна
  app.use('/games/:id', (req, res, next) => {
    const dir = games.dir(req.params.id), adapter = games.get(req.params.id)?.adapter;
    if (!dir) return res.status(404).end();
    if (!adapter) res.set('Content-Security-Policy', OWN_FILES);
    if (req.path !== '/' && req.path !== '/index.html') return files(dir)(req, res, next);
    if (!req.originalUrl.split('?')[0].match(/\/(index\.html)?$/)) return res.redirect(`/games/${req.params.id}/`);
    fs.readFile(path.join(dir, 'index.html'), 'utf8', (e, html) => e ? res.status(404).end() : res.type('html').send(adapter ? withAdapter(html) : html));
  });

  let ip = address(), secureServer = null, realHttps = 0, join = null;
  const server = http.createServer(app);
  let realPort = await listen(server, port, '0.0.0.0');
  for (let i = 0; port && i < 10 && !await answers(realPort, run); i++) {
    await new Promise(done => { server.close(done); server.closeAllConnections(); });
    realPort = await listen(server, realPort + 1, '0.0.0.0');
  }
  const io = new Server({ path: '/io', pingInterval: 2000, pingTimeout: 3000, maxHttpBufferSize: 8e6, allowRequest: (req, done) => done(null, sameOrigin(req) && !isGameHost(req)) });
  const engines = [], attach = to => { io.attach(to); engines.push(io.engine); }; // сам io помнит только последний порт
  attach(server);
  // Сертификат выдан на адрес в сети. Wi-Fi мог появиться и после запуска, поэтому зовём и при смене сети.
  async function secureFor() {
    const pair = certificate(dataDir, ip);
    if (!pair) return;
    if (secureServer) return secureServer.setSecureContext(pair);
    secureServer = https.createServer(pair, app); attach(secureServer);
    realHttps = await listen(secureServer, httpsPort || 0, '0.0.0.0');
  }
  await secureFor();

  const makeJoin = () => ip ? { url: `http://${ip}:${realPort}`, label: `${ip}:${realPort}`, secure: realHttps ? `https://${ip}:${realHttps}/p` : null, qr: qrCode(`http://${ip}:${realPort}`) } : null;
  join = makeJoin();
  const watchNet = setInterval(async () => { // ноутбук перешёл в другую сеть: новый адрес, QR и сертификат
    const next = address();
    if (next === ip) return;
    ip = next;
    await secureFor().catch(e => log(`HTTPS не включился, наклона и микрофона не будет: ${e.message}`));
    join = makeJoin(); tv?.emit('join', join);
  }, 5000);

  /* ---------- экран ---------- */
  let tv = null, tvGone = null;
  const phones = new Map(), views = new Map(), sessions = new Map(); // id игрока → сокет, последний вид пульта, номер открытой страницы
  let lastSession = 0, inGame = false;
  const toPhones = (...m) => { for (const s of phones.values()) s.emit(...m); };
  const players = () => tv?.emit('players', room.list());
  const addressOf = socket => isLoopback(socket.handshake.address) ? ip : plainAddress(socket.handshake.address);
  // Кривое сообщение с чужого устройства не должно ронять вечер
  const hear = socket => (name, fn) => socket.on(name, (...a) => { try { fn(...a); } catch (e) { log(`Сообщение «${name}» не разобрано: ${e.message}`); } });
  const signal = (from, send) => (...a) => { const m = a.pop(), copy = realCandidate(m, addressOf(from)); send(...a, m); if (copy) send(...a, copy); };

  function takeScreen(socket) {
    if (tv === socket) return;
    const old = tv; tv = socket; room.playing.clear(); inGame = false; // прежнее окно свою партию закрывает
    old?.emit('taken');
    clearTimeout(tvGone);
    socket.emit('hello', { version: VERSION, build: BUILD, dev, epoch, local: isLoopback(socket.handshake.address), players: room.list(), games: games.list(), problems: games.problems(), settings: store.settings, join });
    toPhones('tv', true);
  }

  function screen(socket) {
    const on = hear(socket), mine = fn => (...a) => { if (tv === socket) fn(...a); };
    const phone = id => phones.get(id);
    on('take', () => takeScreen(socket));
    // Сервер мог перезапуститься, и телефон ещё не вернулся. Вид храним: экран одинаковый второй раз не пришлёт.
    on('view', mine((to, view) => { if (views.size > 64 && !views.has(to)) views.clear(); views.set(to, view); phone(to)?.emit('view', view); }));
    on('ack', mine((to, n) => phone(to)?.emit('ack', n)));
    on('fx', mine((to, fx) => phone(to)?.emit('fx', fx)));
    on('rtc', mine(signal(socket, (to, m) => phone(to)?.emit('rtc', m))));
    on('settings', mine(next => { if (next && typeof next === 'object') store.settings = next; }));
    on('playing', mine((ids, on) => { room.playing = new Set(Array.isArray(ids) ? ids : []); inGame = !!on; }));
    on('game', mine((id, ack) => { if (typeof ack === 'function') ack({ game: games.get(id), problem: games.problems().find(p => p.startsWith(`Games/${id}:`)) }); }));
    on('load', mine((id, ack) => { if (typeof ack === 'function') ack(games.get(id) ? store.game(id) : {}); }));
    on('store', mine((id, key, value) => {
      if (!games.get(id) || typeof key !== 'string') return;
      if (!store.setGame(id, key, value)) log(`${id}: память игры больше 256 КБ, «${key}» не сохранено`);
    }));
    on('say', mine((m, ack) => { if (typeof ack === 'function') speech.say(m?.text, { voice: m?.voice, soon: !!m?.soon }).then(ack); })); // просит только текущий экран. Его может забрать и другое устройство в сети, поэтому у расхода есть предел в server/speech.js
    on('kick', mine(id => remove(id, 'kicked')));
    on('log', mine(line => log(String(line).slice(0, 2000))));
    on('shutdown', mine(() => { if (isLoopback(socket.handshake.address)) onshutdown(); }));
    on('disconnect', () => {
      if (tv !== socket) return;
      tv = null; room.playing.clear(); inGame = false;
      tvGone = setTimeout(() => toPhones('tv', false), 1200); // обновление страницы не должно пугать телефоны
    });
    // Экран занят другим окном: спрашиваем. Окно от нового запуска сменяет прежнее на этом же компьютере само, но игру не обрывает.
    // Сервер упал и поднялся посреди игры: экран отдаём окну, где она идёт, даже если новое успело раньше.
    const { id: screenId, force, launch, playing, asks } = socket.handshake.auth, here = s => isLoopback(s.handshake.address);
    // asks: это окно само уступило экран или ещё спрашивает. Без спроса оно его не берёт, даже если у копии вкладки тот же номер.
    const free = !asks && (!tv?.connected || tv.handshake.auth.id === screenId) || (force && dev) || (!inGame && tv && here(tv) && here(socket) && (launch || playing));
    if (free) return takeScreen(socket);
    socket.emit('busy');
    if (!tv) setTimeout(() => { if (!tv && socket.connected) takeScreen(socket); }, 5000).unref(); // после перезапуска прежнее окно так и не вернулось: спрашивать уже некого
  }

  /* ---------- телефоны ---------- */
  function remove(id, why) {
    if (!room.leave(id)) return;
    phones.get(id)?.emit('bye', why);
    phones.delete(id); views.delete(id); sessions.delete(id); players();
  }

  function phone(socket) {
    let id = null;
    const on = hear(socket), mine = fn => (...a) => { if (id && phones.get(id) === socket) fn(...a); };
    on('peek', (token, ack) => { if (typeof ack === 'function') ack(room.peek(token)); });
    on('join', (m, ack) => {
      if (typeof ack !== 'function') return;
      const r = room.join(m ?? {});
      if (r.error) return ack(r);
      if (id !== r.player.id && phones.get(id) === socket) { phones.delete(id); room.online(id, false); } // сел на чужое место по ошибке и вошёл заново
      id = r.player.id;
      const old = phones.get(id);
      phones.set(id, socket); // сначала новый: прощание прежнего уже ничего не решает
      if (old && old !== socket) { old.emit('bye', 'elsewhere'); old.disconnect(); } // то же место открыли в другой вкладке или на другом телефоне
      for (const known of phones.keys()) if (!room.players.has(known)) { phones.get(known)?.emit('bye', 'full'); phones.delete(known); views.delete(known); }
      // Та же страница вернулась после обрыва или открыли новую: по номеру экран отличает старые нажатия от новых
      if (!m.s || sessions.get(id) !== m.s) sessions.set(id, lastSession = Math.max(Date.now(), lastSession + 1));
      const { number, name } = r.player;
      ack({ me: { id, number, name }, guest: r.guest, s: sessions.get(id), view: views.get(id) ?? null, tv: !!tv, secure: join?.secure ?? null, build: BUILD });
      players(); if (m.as && r.guest) tv?.emit('moved', id);
    });
    on('rename', mine((name, ack) => {
      const r = room.rename(id, name);
      if (typeof ack === 'function') ack(r.error ? { error: r.error } : { name: r.player.name });
      if (!r.error) players();
    }));
    on('away', mine(away => { if (room.online(id, !away)) players(); }));
    on('up', mine(m => tv?.emit('up', id, m)));
    on('in', mine(m => tv?.emit('in', id, m)));             // с нажатиями: доставить обязательно
    on('mv', mine(m => tv?.volatile.emit('in', id, m)));    // только движение: опоздавшее не нужно
    on('voice', mine((m, ack) => { tv?.emit('voice', id, m); if (tv && typeof ack === 'function') ack(true); }));
    on('rtc', mine(signal(socket, m => tv?.emit('rtc', id, m))));
    on('leave', mine(() => remove(id, 'left')));
    on('disconnect', mine(() => { phones.delete(id); if (room.online(id, false)) players(); }));
  }

  io.on('connection', socket => {
    const { role } = socket.handshake.auth ?? {};
    if (role === 'tv') screen(socket); else if (role === 'phone') phone(socket); else socket.disconnect();
  });
  games.onchange = () => tv?.emit('games', games.list(), games.problems());
  const sweep = setInterval(() => { if (room.sweep().length) players(); }, 60e3);

  return {
    port: realPort, games, room,
    get httpsPort() { return realHttps; },
    get join() { return join; },
    get hasScreen() { return !!tv; },
    async close() {
      clearInterval(watchNet); clearInterval(sweep); clearTimeout(tvGone);
      toPhones('bye', 'off'); tv?.emit('off');
      await new Promise(r => setTimeout(r, 150)); // чтобы прощание дошло
      games.close(); store.flush();
      for (const engine of engines) engine.close(); // иначе телефоны не заметят, что связи больше нет
      await io.close();
      secureServer?.close(); secureServer?.closeAllConnections();
      server.close(); server.closeAllConnections();
    },
  };
}
