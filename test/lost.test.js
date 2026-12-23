import assert from 'node:assert/strict';
import { press, scenario, wait } from './helpers.js';

scenario('пропал телефон: ждём, продолжаем сами, играем без него', async t => {
  const a = await t.phone(1), c = await t.phone(3); let b = await t.phone(2); await t.play('team', 3);
  await b.close(); await t.layer('lost'); b = await t.phone(2); await t.phase('playing'); // вернулся быстро: игра пошла сама
  assert.equal(await b.eval(() => window.phone.me.number), 2);
  await b.close(); await t.layer('lost'); await wait(1100); await press(a, 'right'); assert.equal(await t.focus(), 'Играть вдвоём');
  await press(a, 'ok'); await t.phase('playing'); assert.equal(await t.tv.eval(() => window.tv.match.who.size), 2);
  await a.close(); await t.layer('lost'); await wait(1100); await c.until(() => window.phone.view.k === 'dpad', 'меню перешло тому, кто остался');
  assert.ok(!(await t.tv.eval(() => document.querySelector('.lost').textContent)).includes('Играть дальше')); // одному в эту игру нельзя
});

scenario('экран или сервер перезапустили: места на месте', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2);
  await a.reload(); await a.until(() => window.phone?.view?.k === 'pad', 'пульт после обновления телефона'); await t.phase('playing');
  await t.open(); await t.online(2); assert.match(await t.tv.eval(() => document.getElementById('toasts').textContent), /Игра прервалась/);
  await t.restart(); await t.tv.goto(`${t.base}/tv`); await t.tv.until(() => window.tv?.shell.online.length === 2, 'телефоны вернулись сами', 12e3);
  assert.deepEqual(await t.tv.eval(() => window.tv.shell.players.map(p => [p.number, p.name])), [[1, 'Лера'], [2, 'Александрина']]);
});
