// Что игра получает с пультов. Игра «Для двоих» открыта, а пульты и слушателей подставляем прямо в неё.
import assert from 'node:assert/strict';
import { press, scenario, wait } from './helpers.js';

const listen = t => t.tv.game(() => { n = -1e6; window.got = []; // n: сама игра кончается после третьего нажатия, а нам это не нужно
  for (const n of ['press', 'release', 'answer', 'join', 'leave']) Pult.on(n, m => window.got.push([n, m.button ?? m.value ?? m.player.name, m.player.number, m.forced ?? null])); });
const took = t => t.tv.game(() => window.got.splice(0));
const pad = (t, p) => t.tv.game(p => Pult.pad(p), p);
const middle = (page, selector) => page.eval(s => { const r = document.querySelector(s).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, selector);
const write = (page, text) => page.eval(text => { const f = document.querySelector('.view:not([hidden]) input, .view:not([hidden]) textarea'); f.value = text; f.dispatchEvent(new Event('input', { bubbles: true })); }, text);
const field = page => page.eval(() => document.querySelector('.view:not([hidden]) input')?.value);

scenario('кнопка погасла под пальцем: чтобы нажать её снова, палец надо поднять', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2); await listen(t);
  const show = enabled => pad(t, { type: 'buttons', buttons: [{ id: 'x', label: 'Жми', enabled }, { id: 'y', label: 'Щит' }] });
  await show(true); await a.until(() => document.querySelectorAll('.grid button').length === 2, 'две кнопки'); const at = await middle(a, '.grid button');
  await a.touch('touchStart', [at]); await wait(200); await show(false); await wait(250); await show(true); await wait(350);
  assert.deepEqual(await took(t), [['press', 'x', 1, null], ['release', 'x', 1, true]]); // палец лежит, но кнопка больше не нажата
  await a.touch('touchEnd', []); await wait(100); await a.touch('touchStart', [at]); await wait(150); await a.touch('touchEnd', []); await wait(200);
  assert.deepEqual(await took(t), [['press', 'x', 1, null], ['release', 'x', 1, false]]);
  // Палец лёг на кнопку во время 3-2-1: нажатие приходит, как только пошло время
  await t.tv.game(() => { Pult.countdown(); }); await t.phase('countdown'); await a.touch('touchStart', [at]); await t.phase('playing'); await wait(200); await a.touch('touchEnd', []); await wait(150);
  assert.deepEqual((await took(t)).map(e => e[0]), ['press', 'release']);
});

scenario('вопросы: ответ без кнопки уходит сразу, начатое переживает чужую паузу', async t => {
  const a = await t.phone(1), b = await t.phone(2); await t.play('team', 2); await listen(t);
  await pad(t, { type: 'choice', key: 1, title: 'Чай?', confirm: false, options: [{ id: 'da', label: 'Да' }, { id: 'net', label: 'Нет' }] });
  await a.until(() => document.querySelector('.option'), 'варианты'); await a.eval(() => { for (const o of document.querySelectorAll('.option')) o.click(); }); await wait(300); assert.deepEqual(await took(t), [['answer', 'da', 1, null]]); // один вопрос, один ответ
  await t.tv.game(() => { Pult.pad({ type: 'choice', key: 'who', title: 'Кто?', options: Pult.players }); }); await a.until(() => document.querySelector('.option')?.textContent.includes('Лера'), 'имена игроков в вариантах');
  await pad(t, { type: 'text', key: 2, title: 'Как назовём?', max: 20 }); await b.until(() => document.querySelector('.view:not([hidden]) input'), 'поле'); await write(b, 'Кот в сапо');
  await a.tap('#open'); await t.phase('paused'); await b.until(() => window.phone.view.k === 'notice', 'пауза на втором телефоне'); await wait(450); await press(a, 'ok'); await t.phase('playing');
  await b.until(() => window.phone.view.k === 'pad', 'пульт вернулся'); assert.equal(await field(b), 'Кот в сапо'); assert.equal(await t.tv.game(() => Pult.players[1].draft), 'Кот в сапо');
  await write(b, 'Кот в сапогах'); await b.tap('.view:not([hidden]) .btn'); await wait(250); assert.deepEqual(await took(t), [['answer', 'Кот в сапогах', 2, null]]);
  await pad(t, { type: 'text', key: 3, title: 'А теперь?', max: 20 }); await b.until(() => window.phone.view.pad.key === 3, 'новый вопрос'); assert.equal(await field(b), '');
});

scenario('телефон застрял на старом событии: новые всё равно доходят по одному разу', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2); await listen(t);
  await a.eval(() => { window.phone.link.disconnect(); }); await wait(400); for (let i = 0; i < 3; i++) await a.tap('.grid button'); // сервера нет, идёт напрямую или ждёт
  await a.eval(() => { window.phone.link.connect(); }); await a.until(() => window.phone.link.joined, 'связь вернулась', 9000); await wait(900);
  const n = await t.tv.game(() => window.got.filter(e => e[0] === 'press').length); assert.ok(n <= 3 && n > 0, `нажатий ${n}`);
});

scenario('начатое переживает перезагрузку телефона: слова, выбор и рисунок', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2); await listen(t);
  const again = async () => { await a.reload(); await a.until(() => window.phone?.view?.k === 'pad', 'пульт после перезагрузки'); await t.phase('playing'); await wait(300); };
  await pad(t, { type: 'text', key: 1, title: 'Как назовём?', max: 20 }); await a.until(() => document.querySelector('.view:not([hidden]) input'), 'поле'); await write(a, 'Кот в сапо'); await wait(500);
  await again(); assert.equal(await field(a), 'Кот в сапо'); assert.equal(await t.tv.game(() => Pult.players[0].draft), 'Кот в сапо');
  await pad(t, { type: 'choice', key: 2, title: 'Чай?', options: [{ id: 'da', label: 'Да' }, { id: 'net', label: 'Нет' }] }); await a.until(() => document.querySelector('.option'), 'варианты'); await a.tap('.option:nth-child(2)'); await wait(200);
  await again(); await a.tap('.ask > .btn'); await wait(300); assert.deepEqual(await took(t), [['answer', 'net', 1, null]]);
  await pad(t, { type: 'draw', key: 3, title: 'Кот', confirm: 'Готово' }); await a.until(() => document.querySelector('canvas'), 'лист');
  const line = async dy => { const [x, y] = await middle(a, 'canvas'); await a.touch('touchStart', [[x - 60, y + dy]]); for (let i = 1; i <= 6; i++) { await a.touch('touchMove', [[x - 60 + i * 20, y + dy]]); await wait(30); } await a.touch('touchEnd', []); await wait(150); };
  await line(-40); await again(); await line(40); await a.tap('.ask > .btn'); await wait(300); assert.equal((await took(t)).find(e => e[0] === 'answer')[1].length, 2); // в ответе обе линии
  await pad(t, { type: 'text', key: 4, title: 'Новый вопрос' }); await a.until(() => document.querySelector('.view:not([hidden]) input'), 'поле'); assert.equal(await field(a), '');
});

scenario('рисунок: точка видна, лист под пальцем не сдвигается, палец с отсчёта рисует сразу', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2);
  await t.tv.game(() => { n = -1e6; window.drawn = []; Pult.on('draw', m => window.drawn.push([m.points.length, m.start, m.end])); });
  const show = title => pad(t, { type: 'draw', key: 1, title }); await show('Кот'); await a.until(() => document.querySelector('canvas'), 'лист'); const [x, y] = await middle(a, 'canvas');
  const ink = () => a.eval(() => { const c = document.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 100; return n; });
  assert.equal(await ink(), 0); await a.touch('touchStart', [[x, y]]); await a.touch('touchEnd', []); await wait(200); assert.deepEqual(await t.tv.game(() => window.drawn.splice(0)), [[1, true, true]]); assert.ok(await ink() > 20);
  const top = () => a.eval(() => document.querySelector('canvas').getBoundingClientRect().top), before = await top();
  await a.touch('touchStart', [[x, y]]); await show('Очень длинное название рисунка в две строки'); await wait(300); assert.equal(await top(), before); await a.touch('touchEnd', []); await wait(100); assert.notEqual(await top(), before);
  await t.tv.game(() => { window.drawn = []; Pult.countdown(); }); await t.phase('countdown'); const at = await middle(a, 'canvas'); await a.touch('touchStart', [at]); await t.phase('playing'); await wait(200);
  for (let i = 1; i <= 5; i++) { await a.touch('touchMove', [[at[0] + i * 10, at[1]]]); await wait(40); } await a.touch('touchEnd', []); await wait(200);
  const got = await t.tv.game(() => window.drawn); assert.ok(got.length > 0 && got[0][1] && got.at(-1)[2], JSON.stringify(got));
});

scenario('кнопки и люди приходят в игру такими, какими она их дала', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2); await listen(t);
  await pad(t, { type: 'buttons', buttons: [{ id: 0, label: 'Ноль' }, { id: 1, label: 'Один' }] }); await a.until(() => document.querySelectorAll('.grid button').length === 2, 'две кнопки');
  await a.touch('touchStart', [await middle(a, '.grid button')]); await wait(150); assert.equal(await t.tv.game(() => Pult.players[0].isDown(0)), true); await a.touch('touchEnd', []); await wait(150);
  assert.deepEqual(await took(t), [['press', 0, 1, null], ['release', 0, 1, false]]);
  // Ушёл: имя в вариантах остаётся. Вернулся: это тот же объект, и всё, что игра о нём помнит, на месте.
  await t.tv.game(() => { window.left = Pult.players[1]; }); const who = await t.tv.eval(() => { const p = window.tv.shell.players[1]; window.tv.host.post('leave', { id: p.id }); return p; }); await wait(100);
  await t.tv.game(() => { Pult.pad({ type: 'choice', key: 5, title: 'Кто?', options: [window.left] }); }); await a.until(() => document.querySelector('.option')?.textContent.includes('Александрина'), 'имя ушедшего');
  await t.tv.eval(p => { window.tv.host.post('join', { player: p }); }, who); await wait(150); assert.deepEqual(await t.tv.game(() => [Pult.players.length, Pult.players[1] === window.left, window.left.online]), [2, true, true]);
});

scenario('палец остался на листе: лист погасили или сменили вопрос, и лишнего не осталось', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2); await listen(t);
  const sheet = (key, enabled = true) => pad(t, { type: 'draw', key, title: 'Кот', confirm: 'Готово', enabled }); await sheet(1); await a.until(() => document.querySelector('canvas'), 'лист');
  const [x, y] = await middle(a, 'canvas'), half = await a.eval(() => document.querySelector('canvas').getBoundingClientRect().width / 2), move = async (from, to) => { for (let i = from; i <= to; i += 10) { await a.touch('touchMove', [[x + i, y]]); await wait(25); } };
  await a.touch('touchStart', [[x - 60, y]]); await move(-50, -20); await sheet(1, false); await wait(250); await move(-10, 60); await sheet(1); await wait(250); await a.touch('touchEnd', []); await wait(150);
  await a.tap('.ask > .btn'); await wait(300); const [[, lines]] = await took(t); assert.equal(lines.length, 1); assert.ok(Math.max(...lines[0].map(p => p[0])) < -10 / half, JSON.stringify(lines)); // на погашенном листе линии нет
  await sheet(2); await a.until(() => window.phone.view.pad.key === 2 && document.querySelector('.view:not([hidden]) canvas'), 'новый лист'); await a.touch('touchStart', [[x - 60, y]]); await move(-50, -20);
  await pad(t, { type: 'text', key: 3, title: 'Как назовём?', max: 20 }); await a.until(() => document.querySelector('.view:not([hidden]) input'), 'поле'); await write(a, 'Кот в сапо'); await a.touch('touchEnd', []); await wait(400);
  await a.reload(); await a.until(() => window.phone?.view?.k === 'pad', 'пульт после перезагрузки'); await wait(300); assert.equal(await field(a), 'Кот в сапо');
  // Отправил сразу после последней буквы: черновика следом уже нет
  await t.phase('playing'); await wait(200); await write(a, 'Кот в сапогах'); await a.eval(() => { document.querySelector('.view:not([hidden]) input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' })); }); await wait(500);
  assert.deepEqual([(await took(t)).at(-1)[1], await t.tv.game(() => Pult.players[0].draft)], ['Кот в сапогах', null]);
});

scenario('своя страница на телефоне: пауза посреди жеста отменяет касание', async t => {
  const a = await t.phone(1), b = await t.phone(2); await t.play('team', 2); await t.tv.game(() => { window.said = []; Pult.on('message', m => window.said.push(m.data)); }); await pad(t, { type: 'page', data: 1 });
  await a.until(() => document.querySelector('.page iframe')?.contentWindow.seen && !document.querySelector('.page.off'), 'страница игры'); const at = await middle(a, '.page iframe'), seen = () => a.eval(() => document.querySelector('.page iframe').contentWindow.seen.splice(0));
  const width = () => a.eval(() => document.querySelector('.page iframe').contentWindow.card.offsetWidth), wide = await width(); await a.eval(() => { document.querySelector('.page iframe').contentWindow.word.focus(); });
  await a.touch('touchStart', [at]); await wait(150); await b.tap('#open'); await t.phase('paused'); await wait(300); assert.deepEqual(await seen(), ['pointerdown', 'pointercancel', 'lostpointercapture']);
  // Спрятанная страница сохраняет размеры: игра на них делит. Клавиатура закрыта, и палец ей больше не слышен.
  assert.deepEqual([wide > 0, await width(), await a.eval(() => document.querySelector('.page iframe').contentDocument.activeElement.tagName)], [true, wide, 'BODY']);
  await a.touch('touchMove', [[at[0] + 30, at[1] + 10]]); await wait(100); assert.deepEqual(await seen(), []);
  await a.touch('touchEnd', []); await wait(450); await press(b, 'ok'); await t.phase('playing'); await wait(200); await seen(); assert.deepEqual(await t.tv.game(() => window.said), []);
  await a.touch('touchStart', [at]); await wait(100); await a.touch('touchEnd', []); await wait(250); assert.deepEqual([await seen(), await t.tv.game(() => window.said)], [['pointerdown', 'pointerup', 'lostpointercapture'], ['сыграна']]);
});

scenario('палец лёг на страницу игры во время отсчёта: с early он работает, как только время пойдёт', async t => {
  const a = await t.phone(1), b = await t.phone(2); await t.play('team', 2); await t.tv.game(() => { window.said = []; Pult.on('message', m => window.said.push(m.data)); });
  await a.eval(() => { addEventListener('pointerup', () => { window.ups++; }); });
  for (const early of [false, true]) {
    await pad(t, { type: 'page', key: String(early), data: 1, early }); await a.until(() => document.querySelector('.page iframe')?.contentWindow.seen && !document.querySelector('.page.off'), 'страница игры'); await wait(200);
    const at = await middle(a, '.page iframe'), seen = () => a.eval(() => [...document.querySelector('.page iframe').contentWindow.seen]);
    await b.tap('#open'); await t.phase('paused'); await wait(450); await press(b, 'ok'); await t.phase('countdown'); await wait(250);
    await a.touch('touchStart', [at]); await wait(100); assert.deepEqual(await seen(), early ? ['pointerdown'] : []);
    await a.eval(() => document.querySelector('.page iframe').contentWindow.Phone.send('рано')); // в отсчёт send молчит
    await t.phase('playing'); await wait(150); await a.eval(() => { window.ups = 0; }); await a.touch('touchEnd', []); await wait(250);
    // Отрыв пальца внутри рамки слышит и сама страница телефона: по нему она держит экран включённым
    assert.deepEqual([await seen(), await t.tv.game(() => window.said.splice(0)), await a.eval(() => window.ups)], early ? [['pointerdown', 'pointerup', 'lostpointercapture'], ['сыграна'], 1] : [[], [], 1]);
  }
});

scenario('игра убрала свою страницу из-под пальца: следующий пульт работает', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2); await listen(t); await pad(t, { type: 'page', data: 1 });
  await a.until(() => document.querySelector('.page iframe')?.contentWindow.seen && !document.querySelector('.page.off'), 'страница игры'); const at = await middle(a, '.page iframe');
  await a.touch('touchStart', [at]); await wait(150); await pad(t, { type: 'buttons', buttons: [{ id: 'x', label: 'Жми' }, { id: 'y', label: 'Щит' }] }); await a.until(() => document.querySelector('.grid button'), 'кнопки'); await a.touch('touchEnd', []); await wait(250);
  const button = await middle(a, '.grid button'); await a.touch('touchStart', [button]); await wait(100); await a.touch('touchEnd', []); await wait(200);
  assert.deepEqual([await took(t), await a.eval(() => document.querySelectorAll('iframe').length)], [[['press', 'x', 1, null], ['release', 'x', 1, false]], 0]);
});

scenario('погашенное поле на палец не отзывается, а включённое загорается под ним само', async t => {
  const a = await t.phone(1); await t.phone(2); await t.play('team', 2); const show = enabled => pad(t, { type: 'stick', enabled }), ring = () => a.eval(() => [getComputedStyle(document.querySelector('.area'), '::after').borderTopWidth, getComputedStyle(document.querySelector('.stick')).visibility]);
  await show(false); await a.until(() => document.querySelector('.area.off'), 'поле'); const at = await middle(a, '.area'); await a.touch('touchStart', [at]); await wait(200); assert.deepEqual(await ring(), ['2px', 'hidden']);
  await show(true); await a.until(() => !document.querySelector('.area.off'), 'поле включили'); await a.touch('touchMove', [[at[0] + 50, at[1]]]); await wait(200); assert.deepEqual(await ring(), ['4px', 'visible']); assert.ok(await t.tv.game(() => Pult.players[0].x) > .5); await a.touch('touchEnd', []);
});
