// Диктор: фраза → Fish Audio → звук в игре. Вместо Fish Audio свой сервер на этом компьютере, в интернет проверки не ходят
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import v8 from 'node:v8';
import vm from 'node:vm';
import { ANNOUNCER, goodKey, readSpeech, Speech, voiceId, writeSpeech } from '../server/speech.js';
import { scenario, wait } from './helpers.js';

const KEY = 'sk-test-0123456789abcdef', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-speech-')), asked = [];
// Тон в формате wav: длина звука известна, браузер его понимает. Края плавные: щелчок на обрыве громче самого тона
function wav(seconds) {
  const rate = 8000, n = Math.round(rate * seconds), b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(Math.sin(i / 4) * 9000 * Math.min(1, i / 80, (n - i) / 80), 44 + i * 2);
  return b;
}
let reply = () => ({ body: wav(.6) }), now = 0, most = 0;
const fish = http.createServer((req, res) => {
  let body = ''; req.on('data', d => { body += d; }); req.on('end', async () => {
    const m = { method: req.method, url: req.url, headers: req.headers, ...JSON.parse(body) }; asked.push(m); most = Math.max(most, ++now);
    const { status = 200, body: out, headers = {}, delay = 0, stuck } = reply(m); await wait(delay); now--;
    res.writeHead(status, headers); if (stuck) { res.write(out); res.on('close', stuck); } else res.end(out);
  });
});
await new Promise(done => fish.listen(0, '127.0.0.1', done));
const api = `http://127.0.0.1:${fish.address().port}`;
test.after(() => { fish.close(); fish.closeAllConnections(); fs.rmSync(dir, { recursive: true, force: true }); });

const TOOL = path.join(import.meta.dirname, '../tools/voice.js');
let files = 0;
function speaker(config = { key: KEY }, options) {
  const file = path.join(dir, `${++files}/speech.json`), log = []; if (config) writeSpeech(file, config);
  asked.length = 0; most = 0; reply = () => ({ body: wav(.6) });
  return { file, log, speech: new Speech(file, { api, log: l => log.push(l), ...options }) };
}
// Файл мог смениться в ту же миллисекунду: в жизни так не бывает
const touch = (file, value) => { writeSpeech(file, value); const t = Date.now() / 1000 + ++files; fs.utimesSync(file, t, t); };

test('фраза уходит с ключом, голосом и моделью, повтор берётся из памяти', async () => {
  const { speech, log } = speaker();
  const [a, b] = await Promise.all([speech.say('Раунд  один\n'), speech.say('Раунд один')]);
  assert.ok(a.length > 1000); assert.equal(a, b); assert.equal(await speech.say('Раунд один'), a); assert.equal(asked.length, 1);
  const { method, url, headers, ...body } = asked[0];
  assert.deepEqual([method, url, headers.authorization, headers.model, headers['content-type']], ['POST', '/v1/tts', `Bearer ${KEY}`, 's3-pro-free', 'application/json']);
  assert.deepEqual(body, { text: 'Раунд один', reference_id: ANNOUNCER, format: 'mp3' }); assert.deepEqual(log, []);
  const other = 'a'.repeat(32); await speech.say('Раунд один', { voice: other }); assert.equal(asked[1].reference_id, other);
  await speech.say('Бой', { voice: '../../etc' }); assert.equal(asked[2].reference_id, ANNOUNCER);
});

test('без ключа, с испорченным файлом и длинной фразой молчит и никуда не ходит', async () => {
  for (const config of [null, {}, { key: 'с пробелом и русский' }, { key: 5 }, { key: `${KEY}\nx: y` }]) { const { speech } = speaker(config); assert.equal(await speech.say('Бой!'), null); }
  const { speech, file } = speaker(); for (const text of ['', '  ', null, undefined, 'а'.repeat(201)]) assert.equal(await speech.say(text), null);
  fs.writeFileSync(file, '{"key":'); fs.utimesSync(file, 9, 9); assert.equal(await speech.say('Бой!'), null); assert.equal(asked.length, 0);
});

test('ключ вставили, не выключая «Пульт»: голос появляется сам', async () => {
  const { speech, file } = speaker(null); assert.equal(await speech.say('Бой!'), null);
  touch(file, { key: KEY, model: 's3-pro', voice: 'https://fish.audio/ru/m/' + 'b'.repeat(32) + '/' }); assert.ok(await speech.say('Бой!')); assert.deepEqual([asked[0].headers.model, asked[0].reference_id], ['s3-pro', 'b'.repeat(32)]);
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600); // на Windows таких прав нет
  fs.rmSync(file); assert.equal(await speech.say('Ещё!'), null); assert.equal(asked.length, 1);
});

test('не больше трёх запросов сразу, срочная фраза идёт вперёд', async () => {
  const { speech } = speaker(); reply = () => ({ body: wav(.1), delay: 60 });
  const soon = Array.from({ length: 9 }, (_, i) => speech.say(`Заранее ${i}`, { soon: true })), urgent = speech.say('Бой!');
  await urgent; assert.ok(asked.findIndex(m => m.text === 'Бой!') <= 3); await Promise.all(soon); assert.equal(asked.length, 10); assert.equal(most, 3);
});

test('причины молчания: понятные слова, один раз, и ключа в них нет', async () => {
  for (const [status, body, words, more] of [[401, '{"message":"Invalid Token"}', /не принял ключ/, 0], [402, '{"message":"No payment"}', /нет денег/, 0], [402, '{"code":"api_key_spend_limit_exceeded"}', /лимит/, 0], [403, '{}', /tts:write/, 0], [500, 'oops', /ошибкой 500/, 1]]) {
    const { speech, log } = speaker(); reply = () => ({ status, body }); assert.equal(await speech.say('Бой!'), null); assert.equal(asked.length, 1 + more); // после 500 пробуем ещё раз
    assert.equal(await speech.say('Ещё!'), null); assert.equal(asked.length, 1 + more); assert.equal(log.length, 1); assert.match(log[0], words); assert.ok(!log[0].includes(KEY));
  }
  // Просят подождать: пробуем ещё раз и только потом замолкаем
  const busy = speaker(); let n = 0; reply = () => n++ ? { body: wav(.1) } : { status: 429, body: '{}', headers: { 'retry-after': '0' } }; assert.ok(await busy.speech.say('Бой!')); assert.equal(asked.length, 2);
  // Нет одного голоса: остальные говорят
  const lost = speaker(); reply = m => m.reference_id === ANNOUNCER ? { body: wav(.1) } : { status: 400, body: '{"message":"Reference not found"}' };
  assert.equal(await lost.speech.say('Раз', { voice: 'c'.repeat(32) }), null); assert.equal(await lost.speech.say('Два', { voice: 'c'.repeat(32) }), null); assert.equal(asked.length, 1); assert.ok(await lost.speech.say('Раз')); assert.match(lost.log[0], /не найден/);
  // Исправили ключ: снова говорит
  const fixed = speaker(); reply = m => m.headers.authorization.endsWith('new') ? { body: wav(.1) } : { status: 401, body: '{}' }; assert.equal(await fixed.speech.say('Бой!'), null); touch(fixed.file, { key: `${KEY}-new` }); assert.ok(await fixed.speech.say('Бой!'));
  // Интернета нет, а по чужому адресу ключ не уходит
  const off = new Speech(fixed.file, { api: 'http://127.0.0.1:9', log: l => fixed.log.push(l) }); assert.equal(await off.say('Бой!'), null); assert.match(fixed.log.at(-1), /нет связи/);
  const moved = speaker(); reply = m => m.url === '/v1/tts' ? { status: 307, headers: { location: '/elsewhere' } } : { body: wav(.1) }; assert.equal(await moved.speech.say('Бой!'), null); assert.ok(asked.every(m => m.url === '/v1/tts'));
});

test('после сбоя готовое звучит из памяти, а пополнили баланс, и голос вернулся сам', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { speech, log } = speaker(); let money = true; reply = () => money ? { body: wav(.1) } : { status: 402, body: '{}' };
  const ready = await speech.say('Бой!'); money = false; assert.equal(await speech.say('Раз'), null); assert.equal(await speech.say('Бой!'), ready); assert.equal(await speech.say('Два'), null); assert.equal(asked.length, 2);
  money = true; t.mock.timers.tick(61e3); assert.ok(await speech.say('Раз')); assert.equal(log.length, 1);
});

test('одна плохая или медленная фраза не заглушает остальные', async () => {
  const words = ['Раз', 'Плохая', 'Два', 'Три', 'Четыре', 'Пять'], all = speech => Promise.all(words.map(w => speech.say(w, { soon: true }))).then(list => list.map(Boolean));
  for (const bad of [{ status: 400, body: '{"message":"Bad text"}' }, { body: Buffer.alloc(0) }]) {
    const { speech, log } = speaker(); reply = m => m.text === 'Плохая' ? bad : { body: wav(.01) };
    assert.deepEqual(await all(speech), words.map(w => w !== 'Плохая')); assert.equal(log.length, 1); assert.ok(await speech.say('Бой!'));
    for (let i = 0; i < 5; i++) assert.equal(await speech.say('Плохая'), null); assert.equal(asked.filter(m => m.text === 'Плохая').length, 3); // трижды не взяли, и хватит
  }
  const slow = speaker(undefined, { wait: 300 }); reply = m => ({ body: wav(.01), delay: m.text === 'Плохая' ? 700 : 80 });
  assert.deepEqual(await all(slow.speech), words.map(w => w !== 'Плохая')); assert.ok(await slow.speech.say('Бой!')); assert.match(slow.log[0], /не ответил/);
  reply = () => ({ body: wav(.01), delay: 700 }); const from = asked.length; await Promise.all(['а', 'б', 'в', 'г', 'д', 'е'].map(w => slow.speech.say(w))); assert.equal(asked.length - from, 3); // не отвечает никто: ждём, а не долбим
});

test('фразу, которую трижды не взяли, просим снова через десять минут', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  const { speech } = speaker(); reply = () => ({ status: 404, body: '{}' }); for (let i = 0; i < 5; i++) assert.equal(await speech.say('Раз'), null); assert.equal(asked.length, 3);
  reply = () => ({ body: wav(.01) }); assert.equal(await speech.say('Раз'), null); assert.ok(await speech.say('Два')); t.mock.timers.tick(601e3); assert.ok(await speech.say('Раз'));
});

test('ответ застрял на полпути: ждём не дольше срока, соединение закрываем', async () => {
  v8.setFlagsFromString('--expose-gc'); const clean = setInterval(vm.runInNewContext('gc'), 40); // после уборки памяти fetch забывает о сроке
  try {
    const { speech, log } = speaker(undefined, { wait: 400 }); let closed = 0; reply = () => ({ body: wav(.1), stuck: () => { closed++; } });
    const from = Date.now(); assert.deepEqual(await Promise.all(['Раз', 'Два', 'Три', 'Четыре'].map(w => speech.say(w))), [null, null, null, null]); assert.ok(Date.now() - from < 3000); assert.match(log[0], /не ответил/);
    await wait(200); assert.equal(asked.length, 3); assert.equal(closed, 3);
  } finally { clearInterval(clean); }
});

test('сайт моргнул или пускает по одному: готово всё равно всё', async () => {
  const twelve = speech => Promise.all(Array.from({ length: 12 }, (_, i) => speech.say('а'.repeat(i + 1), { soon: true }))).then(list => list.every(Boolean));
  const blink = speaker(); let n = 0; reply = () => ++n === 2 ? { status: 503, body: 'high load' } : { body: wav(.01) }; assert.ok(await twelve(blink.speech)); assert.deepEqual(blink.log, []);
  const narrow = speaker(); reply = () => now > 1 ? { status: 429, body: '{}' } : { body: wav(.01), delay: 30 }; assert.ok(await twelve(narrow.speech)); assert.deepEqual(narrow.log, []);
});

test('чего не отправили, того не потратили: пропавший голос не заглушает другие игры', async () => {
  const { speech } = speaker(), lost = 'c'.repeat(32); reply = m => m.reference_id === lost ? { status: 400, body: '{"message":"Reference not found"}' } : { body: wav(.01) };
  await Promise.all(Array.from({ length: 111 }, (_, i) => speech.say(`${i} `.padEnd(180, 'а'), { voice: lost, soon: true }))); assert.ok(asked.length <= 3); assert.ok(await speech.say('Раунд один'.padEnd(180, '!')));
});

test('файл с ключом не читается: причина в окне, а починили права, и голос вернулся', { skip: process.platform === 'win32' }, async () => {
  const { speech, file, log } = speaker(); fs.chmodSync(file, 0); assert.equal(await speech.say('Бой!'), null); assert.match(log.join(), /не читается/); fs.chmodSync(file, 0o600); assert.ok(await speech.say('Бой!'));
});

test('сломанная игра не потратит всё: за запуск не больше 20 000 знаков', async () => {
  const { speech, log } = speaker(); reply = () => ({ body: wav(.01) }); let made = 0;
  for (let i = 0; i < 140; i++) made += !!await speech.say(`${i} `.padEnd(180, 'а')); assert.equal(made, 111); assert.equal(asked.length, 111); assert.equal(log.length, 1);
});

test('номер голоса из ссылки', () => {
  assert.equal(voiceId(`https://fish.audio/ru/m/${ANNOUNCER}/`), ANNOUNCER); assert.equal(voiceId(ANNOUNCER), ANNOUNCER);
  for (const bad of ['', null, 'https://fish.audio/m/', ANNOUNCER + '0', 'привет']) assert.equal(voiceId(bad), null);
  assert.ok(goodKey(KEY)); for (const bad of ['', 'коротко', 'https://fish.audio/app/api-keys/', `${KEY} ${KEY}`]) assert.ok(!goodKey(bad), bad); // вместо ключа вставили ссылку
});

/* ---------- фразы, записанные в игру ---------- */
test('запись в игру: только новое, лишнее удаляется, звучит без ключа и сети', async () => {
  const data = path.join(dir, 'rec'), games = path.join(dir, 'games'), home = path.join(games, 'fight'), voice = path.join(home, 'voice'), file = path.join(data, 'speech.json'); fs.mkdirSync(home, { recursive: true });
  const words = list => fs.writeFileSync(path.join(home, 'voice.mjs'), `export default ${JSON.stringify(list)}`), mp3 = () => fs.readdirSync(voice).filter(f => f.endsWith('.mp3')).length;
  const run = async (...args) => { const p = spawn(process.execPath, [TOOL, ...args], { env: { ...process.env, PULT_DATA: data, PULT_GAMES: games, FISH_API: api } }); let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; }); const code = await new Promise(done => p.on('close', done)); assert.ok(!out.includes('sk-test'), out); return { code, out }; };
  speaker(); words(['Раз', 'Два', 'Раз']); assert.equal((await run('fight')).code, 1); assert.equal(asked.length, 0); // ключа нет
  writeSpeech(file, { key: KEY }); assert.equal((await run('../fight')).code, 1); assert.equal((await run('fight')).code, 0); assert.equal(asked.length, 2); assert.equal(mp3(), 2);
  await run('fight'); assert.equal(asked.length, 2); words(['Два', 'Три']); assert.equal((await run('fight')).code, 0); assert.equal(asked.length, 3); assert.equal(asked[2].text, 'Три'); assert.equal(mp3(), 2);
  await run('fight', 'Два'); assert.equal(asked.length, 4); assert.equal(asked[3].text, 'Два'); assert.equal((await run('fight', 'Нет такой')).code, 1);
  asked.length = 0; const silent = new Speech(path.join(data, 'none.json'), { api, games }); assert.ok(await silent.say(' Два ')); assert.equal(await silent.say('Раз'), null); assert.equal(await silent.say('Два', { voice: 'e'.repeat(32) }), null);
  const live = new Speech(file, { api, games }); assert.ok(await live.say('Три')); assert.equal(asked.length, 0); assert.ok(await live.say('Раз')); assert.equal(asked.length, 1);
  // Сменили голос, а сайт отказал: прежняя запись цела, но звучит она только там, где голос не выбран
  writeSpeech(file, { key: KEY, voice: 'e'.repeat(32) }); reply = () => ({ status: 402, body: '{}' }); assert.equal((await run('fight')).code, 1); assert.equal(mp3(), 2); assert.ok(await silent.say('Два'));
  reply = () => ({ body: wav(.1) }); assert.equal((await run('fight')).code, 0); assert.equal(mp3(), 2);
});

/* ---------- в игре ---------- */
scenario('игра говорит голосом: ждёт, обрывает, молчит на паузе, музыка тише', async t => {
  const { file } = speaker(); fs.copyFileSync(file, path.join(t.dataDir, 'speech.json')); reply = m => ({ body: wav(m.text === 'Длинно' ? 3 : .5), delay: m.text === 'Опоздал' ? 900 : 60 });
  await t.play('solo', 0); const game = (...a) => t.tv.game(...a), say = (...a) => game((...a) => Pult.audio.say(...a), ...a), last = () => game(() => window.last);
  const begin = text => game(text => { window.last = null; Pult.audio.say(text).then(v => { window.last = v; }); }, text), until = async (fn, what, ms) => { const end = Date.now() + ms; while (!await fn()) { assert.ok(Date.now() < end, what); await wait(100); } };
  assert.equal(await say('Бой!'), true); assert.equal(asked.length, 1); assert.equal(await say('Бой!'), true); assert.equal(asked.length, 1);
  const from = Date.now(); assert.equal(await say('Опоздал', { wait: .3 }), false); assert.ok(Date.now() - from < 800, 'ответ раньше звука'); await wait(900); assert.equal(await say('Опоздал', { wait: .3 }), true); // во второй раз звук уже есть
  await begin('Длинно'); await wait(700); assert.equal(await last(), null); assert.equal(await say('Бой!'), true); assert.equal(await last(), false); // новая фраза обрывает прошлую
  assert.equal(await game(() => Pult.audio.prepare(['Раз', 'Два'])), true); assert.equal(asked.length, 5); assert.equal(await say('Раз', { wait: .05 }), true);
  await begin('Длинно');
  // Пауза останавливает и диктора
  await wait(500); await t.tv.eval(() => window.tv.match.pause(null)); await t.phase('paused'); await wait(3200); assert.equal(await last(), null, 'на паузе диктор молчит');
  await t.tv.key('Enter'); await t.phase('playing'); await until(async () => await last() === true, 'после паузы диктор договорил', 6000);
  // Звук выключен в настройках: молчим и в интернет не ходим
  await t.tv.eval(() => window.tv.host.post('settings', { settings: { sounds: 0 } })); await wait(100); assert.equal(await say('Тихо'), false); assert.equal(await say('Бой!'), false); assert.equal(asked.length, 5);
  assert.ok(!(await game(() => window.name)).includes('sk-test')); // ключа у игры нет
}, { speechApi: api });

scenario('голос слышно: громкость ровная, музыка под ним тише и потом возвращается', async t => {
  const { file } = speaker(); fs.copyFileSync(file, path.join(t.dataDir, 'speech.json')); reply = () => ({ body: wav(1.6) }); // звук записан тихо, на четверть громкости
  await t.play('solo', 0); const game = (...a) => t.tv.game(...a), loud = () => game(() => window.ears.map(ear => { const d = new Float32Array(ear.fftSize); ear.getFloatTimeDomainData(d); return Math.max(...d.map(Math.abs)); }));
  // Слушаем то, что уходит в колонки: сначала музыка, потом звуки
  await game(() => {
    const outs = [], real = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...rest) { if (to === this.context.destination) outs.push(this); return real.call(this, to, ...rest); };
    const { context, music } = Pult.audio, hum = new ConstantSourceNode(context, { offset: .5 }); hum.connect(music); hum.start(); window.ears = outs.map(node => { const ear = new AnalyserNode(context, { fftSize: 8192 }); node.connect(ear); return ear; });
  });
  await wait(500); const [hum, hush] = await loud(); assert.ok(hum > .2 && hush < .001, `до голоса: музыка ${hum}, звуки ${hush}`);
  await game(() => { Pult.audio.say('Бой!').then(v => { window.said = v; }); }); await wait(900); const [under, voice] = await loud(); assert.ok(Math.abs(under / hum - .35) < .08, `музыка под голосом ${under / hum}`); assert.ok(Math.abs(voice - .9 * .8 ** 1.5) < .05, `голос ${voice}`);
  await wait(2000); assert.equal(await game(() => window.said), true); const [back, still] = await loud(); assert.ok(back / hum > .95 && still < .001, `после голоса: музыка ${back / hum}, звуки ${still}`);
}, { speechApi: api });

scenario('диктор не сдаётся: звук включили посреди партии, сбой прошёл, срочное идёт вперёд. После партии молчит', async t => {
  const { file } = speaker(); fs.copyFileSync(file, path.join(t.dataDir, 'speech.json')); reply = () => ({ body: wav(.3) });
  await t.play('solo', 0); const game = (...a) => t.tv.game(...a), say = (...a) => game((...a) => Pult.audio.say(...a), ...a), prepare = list => game(list => Pult.audio.prepare(list), list), loud = v => t.tv.eval(v => window.tv.host.post('settings', { settings: { sounds: v } }), v);
  await loud(0); await wait(100); assert.equal(await prepare(['Раз', 'Два']), false); assert.equal(asked.length, 0); await loud(8); await wait(600); assert.equal(asked.length, 2); assert.equal(await prepare(['Раз', 'Два']), true); assert.equal(await say('Раз', { wait: .1 }), true);
  const own = 'c'.repeat(32); assert.equal(await say('Раз', { voice: `https://fish.audio/m/${own}` }), true); assert.equal(asked.at(-1).reference_id, own);
  await game(() => { const real = window.setTimeout; window.setTimeout = (fn, ms, ...rest) => real(fn, ms > 3e4 ? 300 : ms, ...rest); }); // полминуты ждать незачем
  let n = 0; reply = () => n++ ? { body: wav(.3) } : { status: 400, body: '{}' }; assert.equal(await prepare(['Три']), false); await wait(900); assert.equal(await say('Три', { wait: .1 }), true);
  reply = () => ({ body: wav(.1), delay: 200 }); const from = asked.length, many = Array.from({ length: 15 }, (_, i) => 'я'.repeat(i + 1)); await game(list => { Pult.audio.prepare(list); }, many); assert.equal(await say(many.at(-1)), true); assert.ok(asked.slice(from).findIndex(m => m.text === many.at(-1)) < 7, 'срочная прошла вперёд');
  reply = () => ({ body: wav(4) }); assert.equal(await prepare(['Длинная']), true); await game(() => { Pult.finish({ win: true }); Pult.audio.say('Длинная').then(v => { window.cut = v; }); }); await wait(3600); assert.equal(await game(() => window.cut), false); // оборвали на полуслове, но ответили
  assert.equal(await say('Раз'), false); await wait(300); assert.equal(await game(() => Pult.audio.context.state), 'suspended');
}, { speechApi: api });

scenario('без ключа игра идёт молча, ошибок нет', async t => {
  asked.length = 0; await t.play('solo', 0); assert.equal(await t.tv.game(() => Pult.audio.say('Бой!')), false); assert.equal(await t.tv.game(() => Pult.audio.prepare(['Раз', 'Два'])), false); assert.equal(asked.length, 0);
}, { speechApi: api });

/* ---------- «Голос.command» ---------- */
async function tool(data, ...answers) {
  const p = spawn(process.execPath, [TOOL], { env: { ...process.env, PULT_DATA: data, FISH_API: api } }); let out = ''; for (const s of [p.stdout, p.stderr]) s.on('data', d => { out += d; });
  p.stdin.end(answers.map(a => `${a}\n`).join('')); const code = await new Promise(done => p.on('close', done)); assert.equal(code, 0, out); assert.ok(!out.includes('sk-test'), out); return out;
}
test('ключ вставляют сами: проверяется, сохраняется закрытым файлом и на экране не виден', async () => {
  const data = path.join(dir, 'tool'), file = path.join(data, 'speech.json'); speaker(); reply = m => m.headers.authorization === `Bearer ${KEY}` ? { body: wav(.1) } : { status: 401, body: '{}' };
  assert.match(await tool(data, 'sk-test-wrong-0000000'), /не принял ключ.*\n.*не сохранён/); assert.ok(!fs.existsSync(file)); assert.match(await tool(data, 'ключ'), /не похоже на ключ/); assert.match(await tool(data), /Ничего не изменилось/);
  assert.match(await tool(data, KEY), /Голос включён/); assert.deepEqual(readSpeech(file), { key: KEY, voice: ANNOUNCER, model: 's3-pro-free' }); if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  const voice = 'd'.repeat(32); assert.match(await tool(data, '1', '2', `https://fish.audio/ru/m/${voice}/`, '3', '9', ''), /Голос сменён[^]*Модель сменена[^]*от 1 до 5/); assert.deepEqual(readSpeech(file), { key: KEY, voice, model: 's3-pro' });
  assert.match(await tool(data, '5'), /Ключ убран/); assert.ok(!fs.existsSync(file));
  // Ошибся: можно вставить ещё раз в то же окно. Вместе с ключом скопировали пустую строку: ключ всё равно найдётся
  assert.match(await tool(data, 'ключ', 'sk-test-wrong-0000000', KEY), /не похоже на ключ[^]*не принял ключ[^]*Голос включён/); assert.equal(readSpeech(file).key, KEY); fs.rmSync(file);
  assert.match(await tool(data, '', KEY), /Голос включён/); fs.rmSync(file);
  // Ключ верный, а бесплатная модель отказывает: ключ остаётся, и сразу можно выбрать платную
  reply = m => m.headers.model === 's3-pro' ? { body: wav(.1) } : { status: 503, body: 'high load' }; assert.match(await tool(data, KEY, '3', ''), /ошибкой 503[^]*Ключ сохранён, но голоса пока нет[^]*Модель сменена/); assert.deepEqual(readSpeech(file), { key: KEY, voice: ANNOUNCER, model: 's3-pro' });
  reply = () => ({ status: 503, body: 'high load' }); assert.match(await tool(data, '4', `${KEY}-new`, ''), /остался прежний/); assert.equal(readSpeech(file).key, KEY);
  // Прежний ключ уже не действует: новый остаётся, даже если модель пока отказывает. Меню при этом одно: пустая строка закрывает окно
  reply = m => m.headers.authorization === `Bearer ${KEY}` ? { status: 401, body: '{}' } : m.headers.model === 's3-pro' ? { status: 402, body: '{}' } : { body: wav(.1) };
  const mended = await tool(data, '4', `${KEY}-new`, '3', '', '9'); assert.match(mended, /нет денег[^]*Ключ сохранён, но голоса пока нет[^]*Модель сменена/); assert.doesNotMatch(mended, /от 1 до 5/); assert.deepEqual(readSpeech(file), { key: `${KEY}-new`, voice: ANNOUNCER, model: 's3-pro-free' });
});
