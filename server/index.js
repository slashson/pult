import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { createPult, ROOT } from './app.js';
import { openScreen } from './browser.js';

const { values, positionals: [game] } = parseArgs({ allowPositionals: true, options: {
  dev: { type: 'boolean' }, 'no-open': { type: 'boolean' }, port: { type: 'string' }, phones: { type: 'string' },
} });
const dev = !!values.dev, open = !values['no-open'], wanted = Number(values.port ?? process.env.PORT) || (dev ? 7800 : 7777);
const data = path.resolve(process.env.PULT_DATA ?? path.join(ROOT, '.data')), note = path.join(data, dev ? 'run-dev.json' : 'run.json'), profile = port => path.join(data, dev ? `dev/window-${port}` : 'window');

// Второй раз «Пульт» не запускаем, а только открываем его экран
async function running() {
  let saved; try { saved = JSON.parse(fs.readFileSync(note, 'utf8')).port; } catch { /* ещё не запускали */ }
  for (const port of new Set([wanted, saved].filter(Boolean))) {
    const answer = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(700) }).then(r => r.json()).catch(() => null);
    if (answer?.pult && !answer.dev) return port;
  }
}
const already = !dev && await running();
if (already) {
  console.log('«Пульт» уже включён, открываю его экран.');
  if (open) openScreen(`http://localhost:${already}/tv?launch`, { profile: profile() })?.unref();
  process.exit();
}

const time = () => new Date().toLocaleTimeString('ru');
let closing = false, screen = null;
async function stop() {
  if (closing) return; closing = true;
  console.log('\n  «Пульт» выключен.\n');
  await pult.close();
  try { fs.rmSync(note, { force: true }); } catch { /* папку закрыли для записи */ }
  screen?.kill();
  process.exit();
}
const crashed = fs.existsSync(note); // прошлый раз не попрощался: его окно может быть ещё открыто, и там идёт игра
const pult = await createPult({ port: wanted, dev, dataDir: dev ? path.join(data, 'dev') : data, speechFile: path.join(data, 'speech.json'), onshutdown: stop, log: line => console.log(`  ${time()}  ${line}`) });
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, stop);
try { fs.mkdirSync(data, { recursive: true }); fs.writeFileSync(note, JSON.stringify({ port: pult.port, pid: process.pid })); } catch { /* второй запуск найдёт нас и так, по порту */ }

const wish = dev && game && pult.games.get(game), url = dev
  ? `http://localhost:${pult.port}/dev?${new URLSearchParams({ ...(game && { game }), phones: values.phones ?? wish?.players?.max ?? 4 })}`
  : `http://localhost:${pult.port}/tv`;
console.log(`
  «Пульт» включён${dev ? ' в режиме разработки' : ''}

  Экран      ${url}
  Телефон    ${pult.join ? `${pult.join.label}  (или QR-код на экране)` : 'нет Wi-Fi, телефоны не подключатся'}
  Выключить  Ctrl+C${dev ? '' : ' здесь или «Настройки → Выключить» на экране'}
`);
for (const line of pult.games.problems()) console.log(`  Не показываю: ${line}`);
if (dev && game && !wish) console.log(`  Игры «${game}» нет в папке Games или в её паспорте ошибка.\n`);

if (open) {
  if (crashed && !dev) for (let i = 0; i < 25 && !pult.hasScreen; i++) await new Promise(r => setTimeout(r, 100));
  const kept = pult.hasScreen; // прежнее окно вернулось само, второе не нужно
  if (!kept) screen = openScreen(dev ? url : `${url}?launch`, { profile: profile(pult.port), full: !dev });
  screen?.on('error', () => { screen = null; console.log(`  Окно не открылось, откройте адрес сами: ${url}`); });
  // Окно закрыли, и другого экрана нет полминуты: вечер закончен. Если компьютер спал, считаем заново.
  let empty = 0, last = Date.now();
  if (screen || kept) setInterval(() => {
    const now = Date.now(), slept = now - last > 8000; last = now;
    empty = pult.hasScreen || slept ? 0 : empty + 1;
    if (empty >= 10) stop();
  }, 3000);
}
