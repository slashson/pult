import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { needMore, plural, waitMore } from '../console/lib/dom.js';
import { standings } from '../console/tv/screens.js';
import { ROOT } from '../server/app.js';
import { withAdapter } from '../server/games.js';
import { ICONS, readGame } from '../server/manifest.js';
import { isGameHost, realCandidate, sameOrigin } from '../server/net.js';
import { Room } from '../server/room.js';
import { Store } from '../server/store.js';

const token = n => `phone-number-${n}`, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-unit-'));
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));

test('места: номер переживает обрыв, девятому отказ, имя не повторяется', () => {
  const room = new Room(), join = (n, m) => room.join({ token: token(n), name: `И${n}`, ...m });
  for (let n = 1; n <= 8; n++) assert.equal(join(n).player.number, n);
  assert.equal(join(9).error, 'full');
  const { id } = join(3).player; room.online(id, false); assert.equal(join(3).player.number, 3);
  assert.equal(room.rename(id, ' и4 ').error, 'taken'); assert.equal(room.rename(id, 'Ёж').player.name, 'Ёж'); assert.equal(room.rename(id, '').error, 'empty');
  room.online(id, false); assert.equal(room.join({ token: token(10), as: id }).player.name, 'Ёж'); // вернулся с другого телефона
  room.leave(id); assert.equal(join(9).player.number, 3);
});

test('чужое место: хозяин забирает его назад, а гость садится на своё', () => {
  const room = new Room(), [max, olya] = [token(1), token(2)], { id } = room.join({ token: max, name: 'Макс' }).player; room.online(id, false);
  assert.deepEqual([room.join({ token: olya, as: id }).player.name, room.peek(olya).guest], ['Макс', true]); // Оля ошиблась
  assert.deepEqual([room.peek(max).busy, room.peek(olya).busy], [true, false]); room.rename(id, 'Оля');
  assert.deepEqual([room.join({ token: max, name: 'Макс' }).player.name, room.peek(olya).busy], ['Макс', true]);
  assert.deepEqual([room.join({ token: olya, name: 'Оля', fresh: true }).player.number, room.peek(olya).guest, room.list().length], [2, false, 2]);
});

test('гость на чужом месте: ни отказ, ни перезапуск сервера место у него не отбирают', () => {
  const room = new Room(), [max, olya, sonya] = [token(1), token(2), token(3)], { id } = room.join({ token: max, name: 'Макс' }).player;
  room.online(id, false); room.join({ token: olya, as: id }); room.join({ token: sonya, name: 'Соня' });
  assert.equal(room.join({ token: olya, name: 'Соня', fresh: true }).error, 'taken'); assert.equal(room.peek(olya).name, 'Макс'); // пересесть не вышло: остаётся где был
  const after = new Room(), back = after.join({ token: olya, name: 'Макс', number: 1, was: id }); // телефон помнит, на чьём месте сидел
  assert.deepEqual([back.player.id, back.guest, after.peek(olya).guest, after.peek(max).busy], [id, true, true, true]);
  assert.notEqual(after.join({ token: sonya, name: 'Соня', was: id }).player.id, id); // это место уже занято
});

test('место пропавшего уступаем через минуту, но не посреди партии', () => {
  const room = new Room(); for (let n = 1; n <= 8; n++) room.join({ token: token(n), name: `И${n}` }, 0);
  const [first] = room.list(); room.online(first.id, false, 0);
  room.playing.add(first.id); assert.equal(room.join({ token: token(9), name: 'Новый' }, 90e3).error, 'full');
  room.playing.clear(); assert.equal(room.join({ token: token(9), name: 'Новый' }, 30e3).error, 'full'); assert.equal(room.join({ token: token(9), name: 'Новый' }, 90e3).player.number, 1);
});

test('паспорт: понятные ошибки, а игры из папки Games без них', () => {
  const make = (name, json, file = true) => { const d = path.join(dir, name); fs.mkdirSync(path.join(d, 'public'), { recursive: true }); fs.writeFileSync(path.join(d, 'game.json'), typeof json === 'string' ? json : JSON.stringify(json)); if (file) fs.writeFileSync(path.join(d, 'public/index.html'), ''); return readGame(d); };
  const good = { title: 'Игра', description: 'Текст', players: { min: 1, max: 4 } };
  assert.deepEqual(make('good', good).errors, []); assert.equal(make('good', good).game.playersText, '1-4 игрока');
  assert.match(make('bad-json', '{').errors[0], /не читается/); assert.match(make('Плохая', good).errors[0], /Имя папки/);
  assert.match(make('no-page', good, false).errors[0], /index\.html/); assert.match(make('few', { ...good, players: { min: 3, max: 2 } }).errors[0], /players/);
  assert.match(make('icon', { ...good, rules: [{ icon: 'нет', title: 'а', text: 'б' }] }).errors[0], /нет иконки/); assert.equal(make('soon', { ...good, status: 'soon' }, false).game.soon, true);
  for (const name of ['_template', '_pulty']) assert.deepEqual(readGame(path.join(ROOT, 'Games', name)).errors, []);
  // Что бы ни написали в паспорте, это ошибка в списке, а не падение «Пульта»
  for (const rules of [[{ title: 2048, text: 'Складывай.' }], [{ title: 'Т', text: { a: 1 } }], [null], [7], 'правила', { 0: 'а' }]) assert.match(make('rules', { ...good, rules }).errors[0], /rules/);
  for (const m of [[], 7, null, { ...good, title: 5 }, { ...good, title: null }, { ...good, players: 'два' }, { ...good, needs: 'tilt' }, { ...good, order: '1' }]) assert.ok(make('odd', m).errors.length, JSON.stringify(m));
});

test('иконки паспорта есть в файле, а спецификация называет их все', () => {
  const svg = fs.readFileSync(path.join(ROOT, 'sdk/icons.svg'), 'utf8'), spec = fs.readFileSync(path.join(ROOT, 'docs/GAME-SPEC.md'), 'utf8');
  for (const name of ICONS) { assert.ok(svg.includes(`id="${name}"`), `нет рисунка ${name}`); assert.ok(spec.includes(`\`${name}\``), `спецификация не называет ${name}`); }
});

test('готовая игра: SDK первым, адаптер последним', () => {
  const out = withAdapter('<html><head><script src="a.js"></script></head><body><b></b></body></html>');
  assert.ok(out.indexOf('/sdk/pult.js') < out.indexOf('a.js')); assert.ok(out.indexOf('pult-adapter.js') > out.indexOf('</b>')); assert.ok(out.indexOf('pult-adapter.js') < out.indexOf('</body>'));
});

test('чужие сайты и адреса игр меню не откроют', () => {
  const ask = (host, origin) => sameOrigin({ headers: { host, origin } });
  assert.ok(ask('192.168.0.5:7777', 'http://192.168.0.5:7777')); assert.ok(ask('localhost:7777')); assert.ok(!ask('localhost:7777', 'https://evil.example')); assert.ok(!ask('evil.example:7777')); assert.ok(isGameHost({ headers: { host: 'zanos.localhost:7777' } }));
  assert.equal(realCandidate({ ice: { candidate: 'candidate:1 1 udp 2 abc.local 5000 typ host' } }, '10.0.0.2').ice.candidate, 'candidate:1 1 udp 2 10.0.0.2 5000 typ host');
});

test('настройки и память игр переживают перезапуск, лишнее не помещается', () => {
  const d = path.join(dir, 'store'), a = new Store(d);
  a.settings = { music: 99, calm: 1 }; assert.ok(a.setGame('x', 'best', 5)); assert.ok(!a.setGame('x', 'big', 'я'.repeat(200e3))); a.flush();
  const b = new Store(d); assert.deepEqual(b.settings, { music: 10, sounds: 8, hints: true, calm: true }); assert.deepEqual(b.game('x'), { best: 5 });
  fs.writeFileSync(path.join(d, 'settings.json'), '{испорчен'); assert.equal(new Store(d).settings.music, 7);
});

test('итоги: места, ничья, «меньше лучше», не дошёл', () => {
  const p = ['a', 'b', 'c'].map((id, i) => ({ id, number: i + 1, name: id })), rows = (...s) => s.map((score, i) => ({ id: p[i].id, score }));
  assert.deepEqual(standings({ rows: rows(1, 3, 3) }, p).rows.map(r => [r.id, r.place]), [['b', 1], ['c', 1], ['a', 3]]);
  assert.equal(standings({ rows: rows(2, 2, 2) }, p).title, 'Ничья'); assert.equal(standings({ rows: rows(30, 20, null), lowWins: true }, p).title, 'Победа: b');
  assert.deepEqual(standings({ rows: rows(5, null, 0) }, p).rows.map(r => r.place), [1, 2, 0]); assert.equal(standings({ rows: [], win: false }, p).title, 'Не вышло');
});

test('русские слова', () => {
  assert.deepEqual([1, 2, 5, 11, 21, 1.5].map(n => plural(n, ['очко', 'очка', 'очков'])), ['очко', 'очка', 'очков', 'очков', 'очко', 'очка']);
  assert.deepEqual([needMore(1), needMore(2), waitMore(1), waitMore(3)], ['нужен ещё один', 'нужно ещё двое', 'ждём ещё одного', 'ждём ещё троих']);
});
