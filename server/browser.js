import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PLACES = {
  darwin: ['Google Chrome', 'Google Chrome Canary', 'Microsoft Edge', 'Brave Browser', 'Chromium'].flatMap(n =>
    ['/Applications', path.join(os.homedir(), 'Applications')].map(d => `${d}/${n}.app/Contents/MacOS/${n}`)),
  linux: ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'],
  win32: ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'],
};
// Звук без щелчка мышью, своё окно вместо вкладки, и никаких вопросов браузера поверх игры.
// Последний ключ: Chrome не метёт память по часам. Через 100 секунд после прошлой большой уборки он начинал следующую, даже посреди игры, и картинка замирала на 30–40 мс. Обычные уборки остались, они в 5–10 раз короче
export const FLAGS = ['--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check', '--disable-hang-monitor',
  '--disable-backgrounding-occluded-windows', '--disable-features=TranslateTrigger', '--hide-crash-restore-bubble', '--js-flags=--no-memory-reducer'];

export const findChrome = () => [process.env.PULT_BROWSER, ...(PLACES[process.platform] ?? [])].find(p => p && fs.existsSync(p)) ?? null;

// На Mac Chrome и во весь экран оставляет полоску сверху. Она убирается только настройкой профиля.
function hideStrip(profile) {
  const file = path.join(profile, 'Default', 'Preferences');
  try {
    const prefs = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
    if (prefs.browser?.show_fullscreen_toolbar === false) return;
    prefs.browser = { ...prefs.browser, show_fullscreen_toolbar: false };
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(prefs));
  } catch { /* полоска останется, на игру она не влияет */ }
}

/**
 * Открывает экран отдельным окном Chrome со своим профилем, вкладки пользователя не трогает.
 * Возвращает процесс окна или null, если открыли обычный браузер.
 */
export function openScreen(url, { profile, full = true }) {
  const chrome = findChrome();
  if (chrome) {
    if (full && process.platform === 'darwin') hideStrip(profile);
    return spawn(chrome, [`--app=${url}`, `--user-data-dir=${profile}`, ...FLAGS, full ? '--start-fullscreen' : '--window-size=1480,900'], { stdio: 'ignore' });
  }
  const [cmd, ...args] = { darwin: ['open', url], win32: ['cmd', '/c', 'start', '', url] }[process.platform] ?? ['xdg-open', url];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  return null;
}
