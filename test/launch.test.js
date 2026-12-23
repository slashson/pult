// Настоящий npm start отдельным процессом: второй запуск, выключение, падение посреди игры
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { ROOT } from '../server/app.js';
import { findChrome } from '../server/browser.js';
import { launch } from '../tools/lib/chrome.js';
import { wait } from './helpers.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-unit-')), running = new Set();
test.after(() => { for (const p of running) p.kill('SIGKILL'); fs.rmSync(temp, { recursive: true, force: true }); });
function start(data, port, ...args) {
  const p = spawn(process.execPath, ['server/index.js', '--no-open', '--port', String(port), ...args], { cwd: ROOT, env: { ...process.env, PULT_DATA: path.join(temp, data) } }); let out = ''; running.add(p);
  const s = { p, get out() { return out; }, gone: new Promise(r => p.on('exit', code => { running.delete(p); r(code); })), async on() { for (let i = 0; i < 100 && !/Выключить/.test(out); i++) await wait(100); const at = /localhost:(\d+)/.exec(out)?.[1]; assert.ok(at, out); return Number(at); } };
  for (const stream of [p.stdout, p.stderr]) stream.on('data', d => { out += d; });
  return s;
}

test('второй запуск находит первый, Ctrl+C выключает и убирает за собой', { timeout: 40e3 }, async () => {
  const one = start('a', 47310), port = await one.on(), two = start('a', port);
  assert.equal(await two.gone, 0); assert.match(two.out, /уже включён/);
  assert.equal((await (await fetch(`http://localhost:${port}/api/ping`)).json()).pult, true);
  one.p.kill('SIGINT'); assert.equal(await one.gone, 0); assert.match(one.out, /выключен/); assert.equal(fs.existsSync(path.join(temp, 'a/run.json')), false);
});

test('сервер упал посреди игры: партия и телефоны возвращаются сами', { skip: !findChrome() && 'нужен Google Chrome', timeout: 80e3 }, async () => {
  const one = start('b', 47330, '--dev'), port = await one.on(), base = `http://localhost:${port}`, chrome = await launch();
  try {
    const [a, b] = await Promise.all([1, 2].map(n => chrome.page(`${base}/p?dev=${n}`, { width: 390, height: 664, mobile: true }))), tv = await chrome.page(`${base}/tv?play=_template&phones=2&quick`);
    await tv.until(() => window.tv.match.phase === 'playing', 'партия', 15e3); const round = () => tv.game(() => document.getElementById('round').textContent);
    one.p.kill('SIGKILL'); await one.gone; await wait(1500); start('b', port, '--dev');
    for (const p of [a, b]) await p.until(() => window.phone.link.joined && window.phone.view, 'телефон вернулся', 20e3);
    await tv.until(() => window.tv.shell.online.length === 2 && window.tv.match.game, 'партия на месте', 20e3); assert.match(await round(), /^Раунд/);
    if (await tv.eval(() => window.tv.match.phase) === 'paused') await tv.eval(() => window.tv.shell.command('back'));
    await tv.until(() => window.tv.match.phase === 'playing', 'игра пошла дальше', 20e3);
    for (const p of [a, b]) await p.until(() => window.phone.view?.k === 'pad', 'пульт на телефоне', 9000);
  } finally { await chrome.close(); }
});
