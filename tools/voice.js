// npm run voice -- <игра>: записать фразы диктора в игру, см. record ниже.
// npm run voice, «Голос.command» или «Голос.bat»: ключ Fish Audio для диктора. Ключ спрашивает у человека здесь и кладёт в .data/speech.json, больше его никто не видит.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { clean, readList, voiceFile, writeList } from '../server/recorded.js';
import { ANNOUNCER, ask, FREE, goodKey, PAID, readSpeech, voiceId, writeSpeech } from '../server/speech.js';

const file = path.join(path.resolve(process.env.PULT_DATA ?? path.join(import.meta.dirname, '../.data')), 'speech.json');
const api = /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.FISH_API ?? '') ? process.env.FISH_API : 'https://api.fish.audio'; // другой адрес только для проверок, и только на этом компьютере
const plays = process.platform === 'darwin'; // на Windows голос услышат уже в игре
const say = (...lines) => console.log(lines.map(l => `  ${l}`).join('\n'));

const lines = []; let asked = null, closed = false, hidden = false;
const screen = new Writable({ write(chunk, _, done) { if (!hidden) process.stdout.write(chunk); done(); } });
const input = readline.createInterface({ input: process.stdin, output: screen, terminal: !!process.stdin.isTTY, historySize: 0 }); // без истории: стрелка вверх показала бы ключ
input.on('line', line => { if (asked) { const done = asked; asked = null; done(line.trim()); } else lines.push(line.trim()); });
input.on('close', () => { closed = true; asked?.(null); });
input.on('SIGINT', () => { console.log(); process.exit(); });
// secret: то, что вставили, на экране не видно. Показывать набранное снова начинает только следующий вопрос: ключ могли вставить дважды или с разрывом строки.
async function question(text, secret = false) {
  console.log();
  if (hidden && !closed && input.terminal) { lines.length = 0; input.write(null, { ctrl: true, name: 'u' }); } // остаток вставки это не ответ
  hidden = false; if (lines.length) return lines.shift();
  if (closed) return null;
  if (secret) process.stdout.write(`  ${text} `);
  hidden = secret; input.setPrompt(secret ? '' : `  ${text} `); input.prompt(); // строку вопроса ведёт сам readline: написанное до него он стирает
  const answer = await new Promise(done => { asked = done; });
  if (secret) console.log();
  return answer;
}

// Говорит вслух. Ответ: true, false или null, если дело в самом ключе. Звук нигде не остаётся.
async function listen(config, text = 'Раунд один. Бой!') {
  say('', 'Проверяю…');
  const { sound, why, wrong } = await ask(api, config, text, config.voice);
  if (!sound) { say(`Не вышло: ${why}.`); return wrong ? null : false; }
  if (plays && !process.env.FISH_API) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-voice-')), temp = path.join(dir, 'voice.mp3');
    try { fs.writeFileSync(temp, sound, { mode: 0o600 }); spawnSync('afplay', [temp]); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    await new Promise(done => setTimeout(done, 50)); // пока диктор говорил, ключ могли вставить ещё раз: забираем это, пока экран молчит
  }
  say(plays ? `Диктор сказал: «${text}»` : 'Всё работает: Fish Audio прислал голос. Как он звучит, услышите в игре.');
  return true;
}
const save = config => writeSpeech(file, config);
const current = () => { const { key, voice, model } = readSpeech(file); return { key: goodKey(key) ? key : null, voice: voiceId(voice) ?? ANNOUNCER, model: model === PAID ? PAID : FREE }; };

async function newKey(config) {
  say('', '1. Откройте https://fish.audio/app/api-keys/ и войдите в свой аккаунт.', '2. Нажмите Create API Key, отметьте право Text to Speech (tts:write), создайте ключ и скопируйте его: сайт показывает его один раз.', `3. Вставьте его сюда и нажмите Enter. На экране ключ не появится.${process.platform === 'win32' ? ' Не вставляется через Ctrl+V: щёлкните в этом окне правой кнопкой мыши.' : ''}`);
  for (;;) {
    const key = await question('Ключ:', true) || [...lines, input.line ?? ''].map(l => l.trim()).find(goodKey); // вместе с ключом могли скопировать и пустую строку над ним
    if (!key) return say('Ничего не изменилось.');
    if (!goodKey(key)) { say('Это не похоже на ключ: в нём не бывает пробелов и русских букв.', 'Скопируйте его ещё раз и вставьте сюда. Передумали: просто Enter.'); continue; }
    const next = { ...config, key }, heard = await listen(next);
    if (heard === null) { say('Этот ключ не сохранён. Вставьте другой. Передумали: просто Enter.'); continue; }
    if (!heard && config.key && !(await ask(api, config, 'Бой!', config.voice)).wrong) return say('Новый ключ не сохранён, остался прежний.'); // прежний уже не действует: новый лучше
    save(next);
    if (heard) return say('', 'Голос включён. Если «Пульт» уже работает, перезапускать его не нужно.');
    say('Ключ сохранён, но голоса пока нет. Ниже можно попробовать ещё раз, сменить голос или модель.');
    return config.key ? null : menu(); // меню уже открыто, если пришли из него
  }
}

async function menu() {
  for (;;) {
    const config = current(); if (!config.key) return;
    const free = config.model === FREE;
    say('', `Ключ есть. Модель ${free ? 'бесплатная' : 'платная, деньги идут с баланса Fish Audio'}.`, '',
      `1  ${plays ? 'послушать' : 'проверить'}`, '2  сменить голос', `3  ${free ? 'платная модель: если бесплатная отвечает медленно или отказывает' : 'бесплатная модель'}`, '4  сменить ключ', '5  убрать ключ, играть без голоса', 'Enter  закончить');
    const answer = await question('Что сделать?');
    if (!answer) return;
    if (answer === '1') await listen(config);
    else if (answer === '2') {
      const voice = voiceId(await question('Ссылка на голос с fish.audio:'));
      if (!voice) say('В ссылке нет номера голоса. Нужна такая: https://fish.audio/m/…');
      else if (await listen({ ...config, voice })) { save({ ...config, voice }); say('Голос сменён.'); } else say('Голос остался прежним.');
    } else if (answer === '3') {
      const next = { ...config, model: free ? PAID : FREE };
      if (await listen(next)) { save(next); say('Модель сменена.'); } else say('Модель осталась прежней.');
    } else if (answer === '4') await newKey(config);
    else if (answer === '5') { fs.rmSync(file, { force: true }); say('Ключ убран с этого компьютера. На fish.audio он ещё действует: ненужный удалите и там.'); return; }
    else say('Введите цифру от 1 до 5.');
  }
}

// Фразы игры перечисляет Games/<игра>/voice.mjs. Просим у сайта только те, которых ещё нет, лишние файлы удаляем.
// После имени игры можно назвать фразы, которые прозвучали плохо: их запишем заново.
async function record(game, again) {
  const home = path.resolve(process.env.PULT_GAMES ?? path.join(import.meta.dirname, '../Games'), game), source = path.join(home, 'voice.mjs'), dir = path.join(home, 'voice');
  if (!/^[\w-]+$/.test(game) || !fs.existsSync(source)) { say(`Нет списка фраз: Games/${game}/voice.mjs.`); return false; }
  const config = current(); if (!config.key) { say('Сначала нужен ключ: npm run voice.'); return false; }
  const words = [...new Set((await import(pathToFileURL(source))).default.map(clean))].filter(Boolean), list = readList(dir), redo = new Set(again.map(clean));
  if (!words.length) { say('Список фраз пуст, ничего не меняю.'); return false; }
  const strange = [...redo].filter(w => !words.includes(w)); if (strange.length) { say(`Таких фраз в игре нет: ${strange.join(', ')}`); return false; }
  const has = w => { const e = list.get(w); return !redo.has(w) && e?.voice === config.voice && fs.existsSync(path.join(dir, e.file)); };
  const need = words.filter(w => !has(w)), failed = []; let made = 0;
  say(`Фраз в игре ${words.length}, записать нужно ${need.length}.`);
  for (const w of need) {
    let r; for (let n = 0; n < 5; n++) { r = await ask(api, config, w, config.voice, 60e3); if (r.sound || r.wrong || r.lost || r.bad || !r.again && !r.slow) break; await new Promise(done => setTimeout(done, Math.min(20e3, r.after ?? 1e3 * 2 ** n))); }
    if (!r.sound) { failed.push(w); say(`✗ ${w}  ${r.why}`); if (r.bad) continue; break; } // не взяли одну фразу, идём дальше. Дело в ключе, деньгах или сети: остальные просить незачем
    const file = voiceFile(w, config.voice); fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(path.join(dir, `${file}.tmp`), r.sound); fs.renameSync(path.join(dir, `${file}.tmp`), path.join(dir, file));
    list.set(w, { file, voice: config.voice }); writeList(dir, list); made++; say(`✓ ${w}`); // список пишем сразу: оборвётся на середине, готовое не пропадёт
  }
  const kept = new Map(words.filter(w => list.has(w)).map(w => [w, list.get(w)])), files = new Set([...kept.values()].map(e => e.file)); let gone = 0;
  writeList(dir, kept);
  for (const f of fs.readdirSync(dir)) if (/^[0-9a-f]{16}\.mp3(\.tmp)?$/.test(f) && !files.has(f)) { fs.rmSync(path.join(dir, f)); gone++; }
  const left = words.filter(w => kept.get(w)?.voice !== config.voice);
  say('', `Записано новых: ${made}. Удалено лишних файлов: ${gone}. ${left.length ? `Не хватает: ${left.join(', ')}. Запустите ещё раз, готовое заново не запишется.` : 'Все фразы в игре.'}`);
  return !left.length && !failed.length;
}

const [game, ...again] = process.argv.slice(2);
if (game) { input.close(); process.exit(await record(game, again) ? 0 : 1); }
say('', 'Голос диктора', '', 'Игры говорят голосом через сайт Fish Audio. Туда уходят только фразы диктора, а ключ остаётся на этом компьютере.');
const now = current();
if (now.key) await menu(); else await newKey(now);
input.close();
say('');
