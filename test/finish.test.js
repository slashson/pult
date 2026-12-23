// Конец партии, «Ещё раз» и состав
import assert from 'node:assert/strict';
import { press, scenario, wait } from './helpers.js';

const title = t => t.tv.eval(() => document.querySelector('.layer:not(.off) h1').textContent);

scenario('итоги: что бы игра ни прислала, экран есть и с него можно уйти', async t => {
  await t.play('solo', 0); await t.tv.eval(() => { window.tv.shell.settings.hints = false; }); // без правил перед каждой партией
  for (const bad of ['null', '{ stats: [null, false, { label: "Рекорд", value: 3 }], scores: [{ player: Pult.players[0], score: NaN }, null] }', '{ scores: "все", winners: [null], stats: {} }']) {
    await t.tv.game(code => (0, eval)(`Pult.finish(${code})`), bad); await t.phase('results'); assert.ok(await title(t), bad);
    if (bad.includes('Рекорд')) assert.match(await t.tv.eval(() => document.querySelector('.results').textContent), /Рекорд3$/);
    await wait(1300); await t.tv.key('Enter'); await t.phase('playing'); await wait(200);
  }
  // Телефон пропал с нажатой кнопкой, а игра на release заканчивает партию и ещё раз на leave
  await t.tv.game(() => { window.ends = 0; const end = () => { window.ends++; Pult.finish({ title: 'Всё' }); }; Pult.on('release', end); Pult.on('leave', end); });
  await t.tv.key('Space', { hold: 150 }); await t.phase('results'); assert.equal(await title(t), 'Всё'); assert.equal(await t.tv.game(() => window.ends), 1);
});

scenario('уснувший телефон: в лобби садится сам, а после «Ещё раз» его ждут', async t => {
  const a = await t.phone(1); let b = await t.phone(2); await t.open(); await t.online(2);
  await b.close(); await t.online(1); await t.tv.eval(() => window.tv.match.play(window.tv.shell.games.find(g => g.id === 'team'))); await t.layer('lobby'); assert.equal(await t.focus(), 'Нужен ещё один');
  b = await t.phone(2); await t.online(2); await wait(300); assert.equal(await t.focus(), 'Все тут, начинаем'); await wait(300); await press(a, 'ok'); await t.phase('playing');
  for (const p of [a, b, a]) { await p.tap('.grid button'); await wait(120); } await t.phase('results'); await b.close(); await t.online(1); await wait(1300);
  await press(a, 'ok'); await t.layer('lost'); assert.match(await t.tv.eval(() => document.querySelector('.lost h1').textContent), /Александрина/); assert.equal(await t.tv.eval(() => window.tv.match.who.size), 2);
  await t.phone(2); await t.phase('playing');
});

scenario('вышел и вернулся, пока читали правила: для игры он никуда не уходил', async t => {
  const a = await t.phone(1); let b = await t.phone(2); await t.open(); await t.online(2);
  await t.tv.eval(() => { const g = window.tv.shell.games.find(g => g.id === 'team'); window.tv.match.load({ ...g, rules: [{ title: 'Жми', text: 'Трижды.' }] }, window.tv.shell.online.map(p => p.id)); }); await t.phase('rules');
  await t.tv.game(() => { window.got = []; for (const n of ['join', 'leave', 'start']) Pult.on(n, m => window.got.push(`${n} ${m?.player?.name ?? ''}`)); });
  await b.eval(() => { window.phone.link.disconnect(); }); await t.online(1); await b.eval(() => { window.phone.link.connect(); }); await t.online(2); await wait(300);
  await press(a, 'ok'); await t.phase('playing'); await wait(200); assert.deepEqual(await t.tv.game(() => window.got), ['start ']); assert.equal(await t.tv.game(() => Pult.players.filter(p => p.online).length), 2);
});
