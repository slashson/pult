// Что сервер отдаёт и чего не отдаёт
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createPult } from '../server/app.js';
import { GAMES, wait } from './helpers.js';

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-unit-')), gamesDir = path.join(temp, 'games'), log = [];
fs.cpSync(path.join(GAMES, 'solo'), path.join(gamesDir, 'solo'), { recursive: true }); fs.cpSync(path.join(GAMES, 'solo'), path.join(gamesDir, 'ready'), { recursive: true });
fs.writeFileSync(path.join(gamesDir, 'ready/public/pult-adapter.js'), ''); fs.writeFileSync(path.join(gamesDir, 'solo/notes.txt'), 'секрет');
const pult = await createPult({ port: 0, dataDir: path.join(temp, 'data'), gamesDir, log: line => log.push(line) }), local = `localhost:${pult.port}`;
test.after(async () => { await pult.close(); fs.rmSync(temp, { recursive: true, force: true }); });
const get = (address, headers = {}) => new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port: pult.port, path: address, headers: { host: local, ...headers } }, r => { let body = ''; r.on('data', d => { body += d; }).on('end', () => resolve({ code: r.statusCode, headers: r.headers, body })); }).on('error', reject));

test('чужой сайт и адрес игры не откроют ни меню, ни пульт', async () => {
  for (const [address, headers, code] of [['/tv', {}, 200], ['/p', {}, 200], ['/tv', { host: `evil.example:${pult.port}` }, 403], ['/tv', { origin: 'https://evil.example' }, 403], ['/tv', { host: `solo.${local}` }, 403], ['/p', { host: `solo.${local}` }, 403], ['/games/solo/', { host: `solo.${local}` }, 200]]) assert.equal((await get(address, headers)).code, code, `${address} ${JSON.stringify(headers)}`);
  assert.match((await get('/tv')).headers['content-security-policy'], /frame-ancestors 'self'/);
  assert.equal((await get('/io/?EIO=4&transport=polling', { origin: 'https://evil.example' })).code, 403);
});

test('игре интернет закрыт, готовой игре с адаптером открыт, наружу видно только public', async () => {
  const own = await get('/games/solo/'), ready = await get('/games/ready/');
  assert.match(own.headers['content-security-policy'], /default-src 'self'/); assert.ok(!own.body.includes('pult-adapter.js'));
  assert.equal(ready.headers['content-security-policy'], undefined); assert.match(ready.body, /pult-adapter\.js/);
  for (const address of ['/games/solo/../notes.txt', '/games/solo/%2e%2e/notes.txt', '/games/solo/..%2fnotes.txt', '/games/solo/game.json', '/games/%2e%2e/data/settings.json', '/games/net/']) assert.ok((await get(address)).code >= 400, address);
});

test('новая, исправленная и убранная игра видны в меню без перезапуска', async () => {
  const names = () => pult.games.list().map(g => g.id).sort().join(), until = async want => { for (let i = 0; i < 60 && names() !== want; i++) await wait(100); assert.equal(names(), want); };
  await until('ready,solo'); const dir = path.join(gamesDir, 'novaya'); fs.mkdirSync(dir); fs.writeFileSync(path.join(dir, 'game.json'), JSON.stringify({ title: 'Новая', description: 'Текст', players: { min: 1, max: 2 }, rules: [{ title: 1, text: 2 }] })); await wait(600);
  assert.equal(names(), 'ready,solo'); assert.match(pult.games.problems().join(), /novaya.*rules/); // паспорт с ошибкой сервер не роняет
  fs.writeFileSync(path.join(dir, 'game.json'), JSON.stringify({ title: 'Новая', description: 'Текст', players: { min: 1, max: 2 } })); fs.cpSync(path.join(GAMES, 'solo/public'), path.join(dir, 'public'), { recursive: true }); await until('novaya,ready,solo');
  fs.renameSync(path.join(dir, 'public'), path.join(dir, 'old')); await until('ready,solo');
});
