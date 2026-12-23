// Код для входа в меню: виден сразу, ничего не закрывает, открывается крупно, уходит, когда мест нет
import assert from 'node:assert/strict';
import { press, scenario, wait } from './helpers.js';

const look = page => page.eval(() => {
  const el = document.querySelector('.entry'), card = el.querySelector('.qr'), r = card.getBoundingClientRect(), last = [...document.querySelectorAll('.tile')].at(-1).getBoundingClientRect();
  const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
  return { hidden: el.hidden, text: el.innerText.trim(), d: card.querySelector('path')?.getAttribute('d'), join: window.tv.shell.join?.qr.d, none: card.classList.contains('none'), onTop: el.contains(top),
    x: r.left / innerWidth, y: r.top / innerHeight, right: r.right / innerWidth, bottom: r.bottom / innerHeight, last: last.right / innerWidth, full: document.querySelector('.home').classList.contains('full') };
});

scenario('код в меню виден сразу и ведёт туда же, куда крупный', async t => {
  await t.open(); await wait(700);
  const c = await look(t.tv);
  assert.ok(!c.hidden && c.onTop && c.d && c.d === c.join); assert.equal(c.text, 'Наведите камеру');
  assert.ok(c.x > .8 && c.y > .7 && c.right < 1 && c.bottom < 1, JSON.stringify(c)); // угол, а не пол-экрана
  // Стрелками: последняя игра, код, крупный код и назад
  const n = await t.tv.eval(() => document.querySelectorAll('.tile').length);
  for (let i = 0; i < n; i++) { await t.tv.key('ArrowRight'); await wait(120); }
  await wait(500); const f = await look(t.tv);
  assert.match(await t.focus(), /Показать крупно/); assert.ok(f.last <= f.x, `игра заехала под код: ${f.last} и ${f.x}`);
  await t.tv.key('Enter'); await t.layer('join'); await wait(400);
  const big = await t.tv.eval(() => ({ d: document.querySelector('.join .qr path').getAttribute('d'), help: [...document.querySelectorAll('.layer:not(.off) .btn')].filter(b => b.offsetParent).map(b => b.textContent.trim()), address: !!document.querySelector('.address-note').offsetParent }));
  assert.equal(big.d, c.d); assert.ok(big.address && big.help.some(x => x.includes('Не подключается?')), JSON.stringify(big));
  // Помощь закрывает и крупный код, и меню под ним, а «назад» возвращает их по одному
  const seen = () => t.tv.eval(() => window.tv.shell.layers.filter(l => !l.el.classList.contains('off')).map(l => l.name).join());
  await t.tv.key('ArrowDown'); await wait(150); await t.tv.key('Enter'); await t.layer('help'); assert.equal(await seen(), 'help');
  await wait(400); await t.tv.key('Escape'); await t.layer('join'); assert.equal(await seen(), 'home,join');
  await wait(400); await t.tv.key('Escape'); await t.layer('home'); await wait(300); assert.equal(await seen(), 'home'); assert.match(await t.focus(), /Показать крупно/);
  await t.tv.key('ArrowLeft'); await wait(200); assert.doesNotMatch(await t.focus(), /Показать крупно/);
});

scenario('код в меню нажимается мышью и с телефона', async t => {
  await t.open(); await wait(700);
  const [x, y] = await t.tv.eval(() => { const r = document.querySelector('.entry .qr').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  for (const d of [60, 4]) { await t.tv.mouse('mouseMoved', x - d, y); await wait(250); }
  await t.tv.mouse('mousePressed', x, y); await t.tv.mouse('mouseReleased', x, y); await t.layer('join');
  await t.tv.key('Escape'); await t.layer('home');
  const phone = await t.phone(1); await t.online(1); await wait(600);
  await press(phone, 'up'); assert.match(await t.focus(), /Играть/); await press(phone, 'right'); assert.match(await t.focus(), /Показать крупно/);
  await press(phone, 'ok'); await t.layer('join'); await wait(450); await press(phone, 'back'); await t.layer('home');
});

scenario('восемь игроков: код уходит, рамка возвращается на игру, место освободилось и код снова тут', async t => {
  await t.open(); const phones = [];
  for (let n = 1; n <= 7; n++) phones.push(await t.phone(n));
  await t.online(7); await wait(500); await t.tv.key('ArrowUp'); await wait(150); await t.tv.key('ArrowRight'); await wait(150);
  assert.match(await t.focus(), /Показать крупно/); assert.equal((await look(t.tv)).hidden, false);
  phones.push(await t.phone(8)); await t.online(8); await wait(500);
  const c = await look(t.tv); assert.ok(c.hidden && c.full); assert.ok(await t.tv.eval(() => !!document.querySelector('.tile.focus')));
  await phones.pop().goto('about:blank'); await t.online(7); await wait(500);
  const back = await look(t.tv); assert.ok(!back.hidden && !back.full);
});

scenario('нет домашней сети: вместо кода значок, «ОК» говорит, что делать', async t => {
  await t.open(); await wait(700);
  const c = await look(t.tv); assert.ok(c.none && !c.d && !c.hidden); assert.equal(c.text, 'Нет сети');
  await t.tv.key('ArrowUp'); await wait(150); await t.tv.key('ArrowRight'); await wait(150); assert.match(await t.focus(), /Что делать\?/);
  await t.tv.key('Enter'); await t.layer('join'); assert.match(await t.tv.eval(() => document.querySelector('.join').textContent), /Нет домашней сети/);
}, { address: () => null });

scenario('какую игру ни выбери, соседние видны целиком и до них можно дотянуться мышью', async t => {
  await t.open(); await wait(700); const n = await t.tv.eval(() => document.querySelectorAll('.tile').length);
  for (let i = 0; i < n; i++) {
    if (i) await t.tv.key('ArrowRight'); await wait(550);
    const bad = await t.tv.eval(i => { const code = document.querySelector('.entry').getBoundingClientRect().left;
      return [i - 1, i, i + 1].filter(k => { const r = document.querySelectorAll('.tile')[k]?.getBoundingClientRect(); return r && (r.left < 0 || r.right > code); }); }, i);
    assert.deepEqual(bad, [], `выбрана игра ${i + 1}, не видны: ${bad}`);
  }
});

scenario('пустое место у кода не нажимается, в заставке код виден и сдвигается', async t => {
  await t.open(); await wait(700); const title = () => t.tv.eval(() => document.querySelector('.title-game').textContent), first = await title();
  const spots = await t.tv.eval(() => { const r = document.querySelector('.entry').getBoundingClientRect(); return [[r.right + r.width / 12, r.bottom - 40], [r.left - 12, r.top + 8]]; });
  for (const [x, y] of spots) { await t.tv.mouse('mouseMoved', x - 4, y); await wait(200); await t.tv.click(x, y); await wait(300); assert.equal(await title(), first, `щелчок в ${x},${y}`); }
  const moved = await t.tv.eval(() => { document.body.classList.add('saver'); const el = document.querySelector('.entry'), a = el.getAnimations().find(a => a.animationName === 'drift'), x = el.getBoundingClientRect().left;
    if (!a) return null; a.currentTime = 299e3; return { by: x - el.getBoundingClientRect().left, opacity: getComputedStyle(el).opacity }; });
  assert.ok(moved && moved.by > 60 && moved.opacity === '1', JSON.stringify(moved));
});

let home = '192.168.7.7';
scenario('сеть пропала, пока открыт крупный код: рамка не теряется, код в меню меняется на значок', async t => {
  home = '192.168.7.7'; await t.open(); await wait(700); await t.tv.key('ArrowUp'); await wait(150); await t.tv.key('ArrowRight'); await wait(150); await t.tv.key('Enter'); await t.layer('join'); await wait(400);
  await t.tv.key('ArrowDown'); await wait(200); assert.match(await t.focus(), /Не подключается/);
  home = null; await t.tv.until(() => !window.tv.shell.join, 'сеть пропала', 20e3); await wait(300);
  assert.match(await t.focus(), /Назад в меню/); await t.tv.key('Enter'); await t.layer('home'); await wait(300);
  assert.ok((await look(t.tv)).none); assert.match(await t.focus(), /Что делать/);
  home = '192.168.7.8'; await t.tv.until(() => window.tv.shell.join, 'сеть вернулась', 20e3); await wait(300);
  const c = await look(t.tv); assert.ok(c.d && c.d === c.join);
}, { address: () => home });
