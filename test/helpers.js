// Общее для проверок в браузере: свой сервер на свободном порту, невидимый Chrome, экран и телефоны
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPult, ROOT } from '../server/app.js';
import { findChrome } from '../server/browser.js';
import { launch } from '../tools/lib/chrome.js';

export const GAMES = path.join(import.meta.dirname, 'games');
export const wait = ms => new Promise(r => setTimeout(r, ms));

export function scenario(name, run, { dev = true, ...options } = {}) {
  test(name, { skip: !findChrome() && 'нужен Google Chrome', timeout: 80e3 }, async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-test-'));
    let off = 0;
    const start = port => createPult({ port, httpsPort: port && port + 1, dataDir, gamesDir: GAMES, dev, onshutdown: () => { off++; }, ...options });
    let pult = await start(0); const { port } = pult, base = `http://localhost:${port}`, chrome = await launch();
    try {
      const tv = await chrome.page('about:blank');
      const t = {
        tv, base, dataDir, get off() { return off; }, page: (address, options) => chrome.page(base + address, options),
        phone: n => chrome.page(`${base}/p?dev=${n}`, { width: 390, height: 664, mobile: true }),
        async open(query = '') { await tv.goto(`${base}/tv${query}`); await tv.until(() => window.tv?.shell.top, 'меню'); },
        online: n => tv.until(n => window.tv.shell.online.length === n, `телефонов: ${n}`, 9000, n),
        phase: name => tv.until(name => window.tv.match.phase === name, `партия: ${name}`, 15e3, name),
        layer: name => tv.until(name => window.tv.shell.top.name === name, `экран: ${name}`, 9000, name),
        focus: () => tv.eval(() => window.tv.shell.top.focus?.current?.textContent),
        // Партия сразу, без лобби и правил
        async play(id, phones) { await this.open(`?play=${id}&phones=${phones}&quick`); await this.phase('playing'); },
        async restart() { await pult.close(); pult = await start(port); },
      };
      try { await run(t); } catch (error) { // каким экран был в этот миг
        const shot = path.join(ROOT, '.data/check', `test-${name.replace(/[^а-яёa-z0-9]+/gi, '-').slice(0, 40)}.png`);
        await tv.shot(shot).then(() => { error.message += `\n  снимок: ${shot}`; }, () => {}); throw error;
      }
    } finally { await chrome.close(); await pult.close(); fs.rmSync(dataDir, { recursive: true, force: true }); }
  });
}

// Пульт для меню на телефоне: стрелки это свайпы по полю, «ОК» касание
const FIELD = '.view.dpad .area', KEY = { ok: FIELD, back: '.keys .key:nth-child(1)', menu: '.keys .key:nth-child(2)' }, WAY = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
// hold: сколько миллисекунд палец лежит после свайпа
export async function swipe(phone, dir, { length = 90, hold = 0 } = {}) {
  const [x, y] = await phone.eval(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, FIELD), [dx, dy] = WAY[dir];
  await phone.touch('touchStart', [[x, y]]);
  for (let i = 1; i <= 5; i++) { await phone.touch('touchMove', [[x + dx * length * i / 5, y + dy * length * i / 5]]); await wait(12); }
  await wait(hold); await phone.touch('touchEnd', []);
}
export const press = async (phone, ...keys) => { for (const k of keys) { if (WAY[k]) await swipe(phone, k); else await phone.tap(KEY[k]); await wait(140); } };
