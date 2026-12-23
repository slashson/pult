import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { press, scenario, swipe, wait } from './helpers.js';

const at = (page, selector, text) => page.eval((s, x) => {
  const el = [...document.querySelectorAll(s)].find(e => !e.closest('.layer.off') && (!x || e.textContent.includes(x)));
  const r = el?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2];
}, selector, text);
const click = async (page, selector, text) => { const p = await at(page, selector, text); assert.ok(p, `нет ${selector} ${text ?? ''}`); for (const d of [60, 4]) { await page.mouse('mouseMoved', p[0] - d, p[1]); await wait(250); } await page.click(...p); await wait(450); };

scenario('одной мышью: выбрать игру, играть, выйти', async t => {
  await t.open(); await wait(400);
  await click(t.tv, '.tile', 'Для двоих'); assert.equal(await t.tv.eval(() => window.tv.shell.top.name), 'home'); // первый щелчок только выбирает
  await click(t.tv, '.tile', 'Для одного'); await click(t.tv, '.tile', 'Для одного');
  await t.phase('rules'); await wait(500); await click(t.tv, '.btn', 'Понятно'); await t.phase('playing'); await wait(200);
  await t.tv.key('Space'); await wait(200); assert.match(await t.tv.game(() => document.getElementById('t').textContent), /^1 /);
  await click(t.tv, '.corner-btn', 'Пауза'); await t.phase('paused'); await wait(400);
  await click(t.tv, '.menu-row', 'Выйти в меню'); await click(t.tv, '.btn', 'Выйти'); await t.layer('home');
  assert.equal(await t.tv.eval(() => window.tv.match.game), null);
});

scenario('настройки с телефона сохраняются, выключение спрашивает', async t => {
  const phone = await t.phone(1); await t.open(); await t.online(1); await wait(400);
  await press(phone, 'menu'); await t.layer('settings'); await wait(400);
  await press(phone, 'left', 'left'); assert.equal(await t.tv.eval(() => window.tv.shell.settings.music), 5);
  await wait(400); assert.equal(JSON.parse(fs.readFileSync(path.join(t.dataDir, 'settings.json'))).music, 5);
  await press(phone, 'up'); assert.match(await t.focus(), /Выключить/);
  await press(phone, 'ok'); await t.layer('power'); await wait(450); await press(phone, 'ok'); await t.layer('settings'); assert.equal(t.off, 0);
  await wait(450); await press(phone, 'ok'); await t.layer('power'); await wait(450); await press(phone, 'right', 'ok'); await wait(300); assert.equal(t.off, 1);
});

scenario('свайпы в меню: один взмах один шаг, лежащий палец листает дальше, касание выбирает', async t => {
  const phone = await t.phone(1); await t.open(); await t.online(1); await press(phone, 'menu'); await t.layer('settings'); await wait(400);
  const music = () => t.tv.eval(() => window.tv.shell.settings.music), start = await music();
  await swipe(phone, 'left', { length: 170 }); await wait(700); assert.equal(await music(), start - 1); // длинный, но один
  await swipe(phone, 'right', { length: 26 }); await wait(200); assert.equal(await music(), start); // короткий тоже считается
  await swipe(phone, 'left', { hold: 1400 }); await wait(200); const low = await music(); assert.ok(low <= start - 3, `стало ${low}`); await wait(400); assert.equal(await music(), low); // палец убрали: стоит
  const field = await phone.eval(() => { const r = document.querySelector('.dpad .area').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }), [x, y] = field;
  await phone.touch('touchStart', [field]); for (const d of [20, 40, 60, 40, 20, 0, -20]) { await phone.touch('touchMove', [[x + d, y]]); await wait(15); } await phone.touch('touchEnd', []); await wait(200); assert.equal(await music(), low); // туда и обратно не отрывая: шаг вправо и шаг влево
  await press(phone, 'down'); assert.match(await t.focus(), /Звуки/); await press(phone, 'ok'); assert.equal(await t.tv.eval(() => window.tv.shell.settings.sounds), 0);
  await press(phone, 'back'); await t.layer('home');
});
