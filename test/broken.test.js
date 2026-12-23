import assert from 'node:assert/strict';
import { press, scenario, wait } from './helpers.js';

scenario('сломанная и зависшая игра: выход есть всегда', async t => {
  const phone = await t.phone(1); await t.open(); await t.online(1);
  const go = async id => { await t.tv.eval(id => { window.tv.match.load(window.tv.shell.games.find(g => g.id === id), window.tv.shell.online.map(p => p.id), { quick: true }); }, id); };
  await go('crash'); await t.layer('failed'); await wait(1100); await press(phone, 'back'); await t.layer('home');
  await go('broken'); await t.layer('trouble'); await wait(1100); await press(phone, 'back'); await t.layer('home');
  await go('hang'); await t.tv.until(() => window.tv.shell.top.name === 'trouble', 'не отвечает', 15e3); await wait(1100); await press(phone, 'back'); await t.layer('home');
  await go('solo'); await t.phase('playing'); await phone.tap('.grid button'); await wait(200); assert.match(await t.tv.game(() => document.getElementById('t').textContent), /^1 /);
});

scenario('игра с клавиатуры: проснувшийся телефон её остановит, а после неё партии снова обычные', async t => {
  await t.play('solo', 0); const a = await t.phone(1); await t.online(1); await a.until(() => window.phone.view?.title === 'Игра уже идёт', 'ждёт своей партии');
  await a.tap('#open'); await t.phase('paused'); await a.until(() => window.phone.view?.k === 'dpad', 'стрелки'); await wait(450); await press(a, 'ok'); await t.phase('playing'); assert.equal(await t.tv.game(() => Pult.players[0].computer), true);
  await t.tv.eval(() => { window.tv.match.exit(); }); // ушёл последний телефон: партия закрывается
  await t.tv.eval(() => { const g = window.tv.shell.games.find(g => g.id === 'solo'); window.tv.match.play({ ...g, needs: ['tilt'], players: { min: 1, max: 1 } }); }); await t.phase('prepare');
  await a.eval(() => { window.phone.link.emit('leave'); }); await t.layer('home'); assert.equal(await t.tv.eval(() => window.tv.match.game), null);
});

scenario('готовая игра: пауза её собственной клавишей, нажатия телефона доходят', async t => {
  const a = await t.phone(1); await t.play('ready', 1); const own = () => t.tv.game(() => ({ ...window.own })), later = async () => { const from = await own(); await wait(300); return (await own()).time - from.time; };
  assert.ok(await later() > 5); await a.tap('.grid button'); await wait(200); assert.equal((await own()).jumps, 1);
  await a.tap('#open'); await t.phase('paused'); await wait(200); assert.equal(await later(), 0); await wait(250); await press(a, 'ok'); await t.phase('playing'); await wait(200); assert.ok(await later() > 5); // пошла, и второй паузы нет
  assert.equal(await t.tv.eval(() => window.tv.match.phase), 'playing');
});
