import assert from 'node:assert/strict';
import { press, scenario, wait } from './helpers.js';

const time = t => t.tv.game(() => Number(document.getElementById('t').textContent.split(' ')[1]));

scenario('партия: пауза с любого телефона, выход, итоги, ещё раз', async t => {
  const a = await t.phone(1), b = await t.phone(2); await t.play('team', 2); await wait(300);
  await b.tap('#open'); await t.phase('paused'); assert.equal(await t.tv.eval(() => window.tv.shell.player(window.tv.shell.holder).number), 2); // меню у того, кто нажал
  const from = await time(t); await wait(500); assert.equal(await time(t), from, 'на паузе время стоит');
  await press(b, 'ok'); await t.phase('playing'); await wait(200);
  await a.tap('.grid button'); await b.tap('.grid button'); await a.tap('.grid button'); await t.phase('results'); await wait(1300);
  assert.match(await t.tv.eval(() => document.querySelector('.layer:not(.off) h1').textContent), /Победа: Лера/);
  await press(a, 'ok'); await t.phase('playing'); await wait(300);
  await a.tap('#open'); await t.layer('pause'); await wait(450); await press(a, 'up', 'ok'); await t.layer('exit'); await wait(450); await press(a, 'right', 'ok'); await t.layer('home');
});
