import assert from 'node:assert/strict';
import { press, scenario, wait } from './helpers.js';

scenario('лобби открывается само, когда вошёл первый телефон', async t => {
  await t.open(); await t.tv.eval(() => { window.tv.shell.layers[0].choose('team'); }); await wait(500);
  await t.tv.key('Enter'); await t.layer('join');
  const first = await t.phone(1); await t.layer('lobby'); assert.equal(await t.focus(), 'Нужен ещё один');
  await wait(450); await press(first, 'ok'); assert.equal(await t.tv.eval(() => window.tv.shell.top.name), 'lobby'); // одному начать нельзя
  await t.phone(2); await t.online(2); await wait(200); assert.equal(await t.focus(), 'Все тут, начинаем');
  await press(first, 'ok'); await t.phase('playing');
});

scenario('второй экран спрашивает, вторая вкладка телефона забирает пульт', async t => {
  const a = await t.phone(1), other = await t.phone(2); await t.play('team', 2);
  const b = await t.phone(1); await a.until(() => window.phone.screen === 'ended:elsewhere', 'первая вкладка уступила'); await b.until(() => window.phone.view?.k === 'pad', 'пульт во второй');
  assert.equal(await t.tv.eval(() => window.tv.match.phase), 'playing');
  const two = await t.page('/tv'); await two.until(() => document.body.textContent.includes('Экран уже открыт'), 'второй экран спрашивает');
  assert.equal(await t.tv.eval(() => window.tv.match.phase), 'playing');
  await wait(1100); await two.key('Enter'); await t.tv.until(() => window.tv.shell.has('taken'), 'первый экран уступил');
  await two.until(() => window.tv?.shell.layers.map(l => l.name).join() === 'home', 'меню на втором, и оно одно');
  await other.until(() => window.phone.view?.k !== 'pad', 'телефоны ушли к новому экрану');
  // Сервер упал, и уступившее окно вернулось первым: экран всё равно у того, кому его отдали
  await two.eval(() => { window.tv.socket.disconnect(); }); await t.restart(); await t.layer('busy'); await two.eval(() => { window.tv.socket.connect(); });
  await two.until(() => window.tv.socket.connected && window.tv.shell.top.name === 'home', 'экран вернулся'); await wait(300); assert.equal(await t.tv.eval(() => window.tv.shell.top.name), 'busy');
  // У копии вкладки тот же номер экрана, но и она без спроса ничего не отбирает
  await t.tv.eval(id => { sessionStorage.screen = id; window.tv.socket.disconnect().connect(); }, await two.eval(() => sessionStorage.screen)); await wait(800); assert.deepEqual([await t.tv.eval(() => window.tv.shell.top.name), await two.eval(() => window.tv.shell.top.name)], ['busy', 'home']);
});

scenario('«Пульт» перезапустили, а окно с экраном не вернулось: экран у того, кто спрашивал', async t => {
  const a = await t.phone(1); await t.open(); const two = await t.page('/tv'); await two.until(() => document.body.textContent.includes('Экран уже открыт'), 'второй экран спрашивает');
  await t.tv.goto('about:blank'); await t.restart(); await two.until(() => window.tv?.shell.top.name === 'home' && window.tv.socket.connected, 'экран достался ему', 20e3); await a.until(() => window.phone.view?.k === 'dpad', 'телефон снова с крестовиной');
});

scenario('«Пульт» запустили второй раз: игру это не обрывает, а в меню новое окно работает сразу', async t => {
  await t.play('solo', 0);
  const two = await t.page('/tv?launch'); await two.until(() => window.tv ?? document.body.textContent.includes('Экран уже открыт'), 'новое окно спрашивает');
  assert.equal(await two.eval(() => document.body.textContent.includes('Экран уже открыт')), true); assert.equal(await t.tv.eval(() => window.tv.match.phase), 'playing');
  await t.open(); const three = await t.page('/tv?launch'); await three.until(() => window.tv?.shell.top.name === 'home', 'в новом окне сразу меню'); await t.layer('taken');
});

scenario('чужое место: сел по ошибке, пересел на своё, и экран их не путает', async t => {
  const a = await t.phone(1); await t.phone(2); await t.open(); await t.online(2); await a.close(); await t.online(1);
  const c = await t.phone(3); await c.until(() => document.querySelector('.option')?.textContent.includes('Лера'), 'узнаёшь себя?'); await c.tap('.option'); await t.online(2);
  await c.until(() => window.phone.link.direct, 'прямая связь', 9000); assert.equal(await c.eval(() => window.phone.me.name), 'Лера');
  const other = async () => { await c.tap('#open'); await c.until(() => [...document.querySelectorAll('.line')].some(e => { if (e.textContent !== 'Я другой игрок') return false; e.click(); return true; }), 'я другой игрок'); await c.until(() => document.querySelector('.login input'), 'форма'); };
  // Передумал, а телефон за это время засыпал: место прежнее, и кнопки работают
  await other(); await c.eval(() => { window.phone.link.disconnect(); window.phone.link.connect(); }); await t.online(1); await c.eval(() => { [...document.querySelectorAll('.login .btn')].find(b => b.textContent === 'Назад').click(); });
  await c.until(() => window.phone.link.joined && window.phone.me.name === 'Лера', 'снова на месте'); await t.online(2); await c.until(() => window.phone.link.direct, 'прямая связь снова', 9000);
  await other(); await c.eval(() => { const f = document.querySelector('.login input'); f.value = 'Соня'; f.dispatchEvent(new Event('input')); document.querySelector('.login .btn.primary').click(); }); await c.until(() => window.phone.me.name === 'Соня', 'своё место');
  await t.tv.until(() => window.tv.shell.players.map(p => p.name + p.online).join() === 'Лераfalse,Александринаtrue,Соняtrue', 'Лера пропала, Соня на месте', 6000); await wait(600); await t.online(2);
});

scenario('экран открыли заново: первое же нажатие на телефоне доходит', async t => {
  const a = await t.phone(1); await t.open(); await t.online(1);
  for (let i = 0; i < 2; i++) {
    await t.open(); await a.until(() => window.phone.view?.k === 'dpad', 'стрелки'); await t.online(1); await wait(500); const was = await t.focus();
    await press(a, 'right'); await wait(300); assert.notEqual(await t.focus(), was);
  }
});

scenario('лобби: место занимает каждый, кого не посадили смотреть руками', async t => {
  const a = await t.phone(1); let b = await t.phone(2); await t.open(); await t.online(2);
  await t.tv.eval(() => { const g = window.tv.shell.games.find(g => g.id === 'team'); g.rules = [{ title: 'Жми', text: 'Трижды.' }]; window.tv.match.play(g); }); await t.layer('lobby'); await wait(450);
  await press(a, 'ok'); await t.phase('rules'); await t.phone(3); await t.online(3); await wait(450); await press(a, 'back'); await t.layer('lobby'); await wait(300);
  assert.equal(await t.focus(), 'Все тут, начинаем'); assert.match(await t.tv.eval(() => document.querySelector('.slots').textContent), /СоняНа месте/); // вошла, пока читали правила
  const slot = name => t.tv.eval(name => { const { focus } = window.tv.shell.top; focus.set([...document.querySelectorAll('.slot')].find(e => e.textContent.includes(name))); }, name);
  await slot('Соня'); await press(a, 'ok'); await wait(200); assert.match(await t.tv.eval(() => document.querySelector('.slots').textContent), /СоняСмотрит/);
  // «Освободить место?» закрывается само, если телефон вернулся
  await b.close(); await t.online(2); await slot('Александрина'); await press(a, 'ok'); await t.layer('free'); b = await t.phone(2); await t.layer('lobby'); await t.online(3);
  await t.tv.eval(() => { window.tv.shell.top.focus.set([...document.querySelectorAll('.btn')].find(e => e.textContent.includes('начинаем') || e.textContent.includes('Начать'))); }); await wait(450);
  await press(a, 'ok'); await t.phase('rules'); assert.equal(await t.tv.eval(() => window.tv.match.who.size), 2); // Соня смотрит
});

scenario('стенд /dev: два телефона держат кнопки сразу, потом один уходит насовсем', async t => {
  await t.tv.goto(`${t.base}/dev?game=team&phones=3&quick`);
  const inside = (fn, ...a) => t.tv.eval(`(${fn})(document.querySelector('#tv iframe').contentWindow.tv, ...${JSON.stringify(a)})`), until = async (fn, what) => { for (let i = 0; i < 160; i++) { if (await inside(fn).catch(() => false)) return; await wait(100); } throw new Error(`Не дождались: ${what}`); };
  await until(tv => tv?.match.phase === 'playing', 'партия на стенде'); await wait(300);
  await t.tv.eval(`hold(1, 'a'); hold(2, 'a')`); await wait(300); assert.deepEqual(await t.tv.game(() => Pult.players.map(p => p.isDown('a'))), [true, true, false]);
  await t.tv.eval('drop(1); drop(2)'); await wait(200); assert.deepEqual(await t.tv.game(() => Pult.players.map(p => p.isDown('a'))), [false, false, false]);
  await t.tv.eval(() => { document.getElementById('gone').click(); }); await until(tv => tv.match.who.size === 2, 'третий ушёл'); assert.equal(await t.tv.game(() => Pult.players.length), 2);
});
