// Кто на каком месте: чужие места, гости, кого посадили смотреть
import assert from 'node:assert/strict';
import { press, scenario, wait } from './helpers.js';

const people = t => t.tv.eval(() => window.tv.shell.players.map(p => `${p.number} ${p.name}${p.online ? '' : ' нет'}`).join(', '));
const settled = (t, want) => t.tv.until(want => window.tv.shell.players.map(p => `${p.number} ${p.name}${p.online ? '' : ' нет'}`).join(', ') === want, want, 9000, want).catch(async e => { throw new Error(`${e.message}, а на экране: ${await people(t)}`); });
const button = async (page, text) => { await page.until(text => [...document.querySelectorAll('.btn, .line')].some(b => b.textContent === text), `кнопка «${text}»`, 9000, text); await page.eval(text => { [...document.querySelectorAll('.btn, .line')].find(b => b.textContent === text).click(); }, text); };
const enter = async (page, name) => { await page.until(() => document.querySelector('.login input'), 'форма имени'); await page.eval(name => { const f = document.querySelector('.login input'); f.value = name; f.dispatchEvent(new Event('input')); document.querySelector('.login .btn.primary').click(); }, name); };
const other = async page => { await page.tap('#open'); await button(page, 'Я другой игрок'); };
// Лера и Александрина вошли и пропали, а третий телефон по ошибке сел на место Леры
const mistake = async (t, gone) => {
  const a = await t.phone(1), b = await t.phone(2); await t.open(); await t.online(2); await a.close(); if (gone > 1) await b.close(); await t.online(2 - gone);
  const c = await t.phone(3); await c.until(() => [...document.querySelectorAll('.option')].some(o => o.textContent.includes('Лера')), 'узнаёшь себя?'); await c.tap('.option'); await t.online(3 - gone); return c;
};

scenario('гостья ушла с чужого места, и хозяину больше не мешает', async t => {
  const c = await mistake(t, 1); await c.eval(() => { window.phone.link.emit('leave'); }); await c.until(() => window.phone.screen.startsWith('ended'), 'отключилась');
  const a = await t.phone(1); await settled(t, '1 Лера, 2 Александрина'); await button(c, 'Вернуться'); await settled(t, '1 Лера, 2 Александрина, 3 Соня');
  await t.tv.eval(() => { const g = window.tv.shell.games.find(g => g.id === 'team'); window.tv.match.load(g, window.tv.shell.online.map(p => p.id), { quick: true }); }); await t.phase('playing');
  await a.until(() => window.phone.view?.k === 'pad', 'пульт у хозяина'); await a.tap('.grid button'); await wait(250); assert.match(await t.tv.game(() => document.getElementById('t').textContent), /^1 /);
});

scenario('«Я другой игрок»: чужое место остаётся чужим, что бы ни ввёл', async t => {
  const c = await mistake(t, 2); await other(c); await enter(c, 'Александрина'); await button(c, 'Я новый игрок'); await enter(c, 'Соня Б'); // имя совпало ещё с одним пропавшим
  await settled(t, '1 Лера нет, 2 Александрина нет, 3 Соня Б');
});

scenario('форма «Я другой игрок» открыта, а хозяин вернулся: «Играть здесь» сажает обратно', async t => {
  const c = await mistake(t, 1); await other(c); await c.until(() => document.querySelector('.login input'), 'форма');
  const a = await t.phone(1); await button(a, 'Играть здесь'); await button(c, 'Играть здесь'); await c.until(() => window.phone.view?.k === 'dpad' || window.phone.view?.k === 'notice', 'снова на месте'); assert.equal(await c.eval(() => window.phone.me.name), 'Лера');
});

scenario('форма «Я другой игрок» открыта, а «Пульт» перезапустили: она на месте', async t => {
  const c = await mistake(t, 1); await other(c); await c.until(() => document.querySelector('.login input'), 'форма');
  await t.restart(); await t.open(); await t.online(1); await c.until(() => window.phone.link.connected, 'сервер снова здесь'); await wait(400); await enter(c, 'Соня'); await t.online(2); assert.equal(await people(t), '2 Александрина, 3 Соня');
});

scenario('посадили смотреть: «Ещё раз» это помнит, а лобби не обещает место', async t => {
  const a = await t.phone(1); let b = await t.phone(2); const c = await t.phone(3); await t.open(); await t.online(3);
  await t.tv.eval(() => { const g = window.tv.shell.games.find(g => g.id === 'team'); g.players = { ...g.players, max: 2 }; window.tv.match.play(g); }); await t.layer('lobby'); await wait(450);
  const slots = () => t.tv.eval(() => [...document.querySelectorAll('.slot:not(.free)')].map(s => s.textContent).join(', ')), text = () => t.tv.eval(() => document.querySelector('.layer:not(.off) .title + p').textContent);
  const on = name => t.tv.eval(name => { window.tv.shell.top.focus.set([...document.querySelectorAll('.slot, .btn')].find(e => e.textContent.includes(name))); }, name);
  assert.equal(await slots(), '1ЛераНа месте, 2АлександринаНа месте, 3СоняСмотрит');
  await on('Александрина'); await press(a, 'ok'); await wait(200); assert.equal(await slots(), '1ЛераНа месте, 2АлександринаСмотрит, 3СоняНа месте');
  await b.close(); await t.online(2); await wait(200); assert.doesNotMatch(await text(), /Нет связи/); assert.match(await slots(), /АлександринаНет связи/); b = await t.phone(2); await t.online(3);
  await on('начинаем'); await wait(450); await press(a, 'ok'); await t.phase('playing'); await t.phone(4); await t.online(4); for (const p of [a, c, a]) { await p.tap('.grid button'); await wait(120); } await t.phase('results');
  await wait(1300); await press(a, 'ok'); await t.layer('lobby'); await wait(300);
  assert.match(await slots(), /1ЛераНа месте, 2АлександринаСмотрит, 3СоняСмотрит, 4\S+На месте/);
});
