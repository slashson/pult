import fs from 'node:fs';
import path from 'node:path';
import { clean, Recorded } from './recorded.js';

export const FREE = 's3-pro-free', PAID = 's3-pro';
export const ANNOUNCER = 'd13f84b987ad4f22b56d2b47f4eb838e'; // голос с https://fish.audio/m/<номер>, его выбрал хозяин «Пульта»
export const voiceId = text => String(text ?? '').match(/(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/)?.[0] ?? null;
export const goodKey = text => /^(?!\w+:\/\/)[\x21-\x7e]{16,300}$/.test(text ?? ''); // вместо ключа по ошибке вставляют ссылку
export const TOOL = process.platform === 'win32' ? '«Голос.bat»' : '«Голос.command»';
const LONG = 200, TOGETHER = 3, WAIT = 15e3, KEEP = 24e6; // знаков в одной фразе, запросов сразу (сайт разрешает пять), мс на ответ, байт в памяти
const LATER = Symbol('later');                            // фразу вернули в очередь
const SPEND = 20e3;                                       // знаков за один запуск: сломанная игра не потратит все деньги

// Диктор: превращает короткую фразу в звук через Fish Audio, живьём. Повтор берётся из памяти, а записанное в игру из её файлов (recorded.js).
// Ключ лежит в .data/speech.json, туда его кладёт сам человек (tools/voice.js). Из сервера он не выходит: экран и игры получают только звук.
export class Speech {
  #file; #log; #api; #wait; #seen = null; #config = null; #kept = new Map(); #size = 0; #jobs = new Map(); #queue = []; #busy = 0; #lanes = TOGETHER; #pause = null;
  #spent = 0; #rest = 0; #heard = 0; #told = new Set(); #recorded; #lost = new Set(); #bad = new Map();

  constructor(file, { log = () => {}, api = 'https://api.fish.audio', wait = WAIT, games } = {}) { this.#recorded = new Recorded(games); this.#file = file; this.#log = log; this.#api = api; this.#wait = wait; }

  // Звук в mp3 или null: нет ключа, интернета, денег. Игра без голоса идёт как обычно. soon: понадобится позже, пропускаем вперёд срочное.
  say(text, { voice, soon = false } = {}) {
    const config = this.#read(), words = clean(text);
    if (!words || [...words].length > LONG) return Promise.resolve(null);
    const ready = this.#recorded.get(words, voiceId(voice) ?? config?.voice);
    if (ready || !config) return Promise.resolve(ready);
    const id = voiceId(voice) ?? config.voice, key = `${config.model} ${id} ${words}`, kept = this.#kept.get(key), same = this.#jobs.get(key);
    if (kept) { this.#kept.delete(key); this.#kept.set(key, kept); return Promise.resolve(kept); }
    if (same) { same.soon &&= soon; return same.promise; }
    const bad = this.#bad.get(key); // готовое отдали выше. Сайт отдыхает после сбоя или трижды не взял эту фразу: её попросим снова через десять минут
    if (Date.now() < this.#rest || bad?.n > 2 && Date.now() - bad.at < 600e3) return Promise.resolve(null);
    if (this.#spent + words.length > SPEND) { this.#tell(`игры попросили больше ${SPEND} знаков за один запуск, до следующего запуска молчу`); return Promise.resolve(null); }
    this.#spent += words.length;
    const job = { words, id, key, config, soon, tries: 0, sent: false }; job.promise = new Promise(done => { job.done = done; });
    this.#jobs.set(key, job); this.#queue.push(job); this.#next();
    return job.promise;
  }

  // Файл перечитываем сами: ключ можно вставить, не выключая «Пульт»
  #read() {
    let at = 0; try { at = fs.statSync(this.#file).ctimeMs; } catch { /* ключа ещё нет */ }
    if (at !== this.#seen) {
      this.#seen = at; this.#rest = 0; this.#lanes = TOGETHER; for (const list of [this.#told, this.#lost, this.#bad]) list.clear(); this.#config = null;
      const { key, voice, model } = at ? readSpeech(this.#file) : {};
      if (goodKey(key)) this.#config = { key, voice: voiceId(voice) ?? ANNOUNCER, model: model === PAID ? PAID : FREE };
      else if (at) this.#tell(`ключ не читается. Вставьте его снова: ${TOOL}`);
    }
    return this.#config;
  }

  #next() {
    while (!this.#pause && this.#busy < this.#lanes && this.#queue.length) {
      const [job] = this.#queue.splice(Math.max(0, this.#queue.findIndex(j => !j.soon)), 1);
      this.#busy++;
      this.#make(job).catch(() => null).then(sound => {
        this.#busy--;
        if (sound === LATER) this.#queue.unshift(job);
        else {
          this.#jobs.delete(job.key); if (!job.sent) this.#spent -= job.words.length; // не отправили, значит, и не потратили
          if (sound) this.#keep(job.key, sound);
          job.done(sound);
        }
        this.#next();
      });
    }
  }

  #keep(key, sound) {
    this.#kept.set(key, sound); this.#size += sound.length;
    for (const [old, { length }] of this.#kept) { if (this.#size <= KEEP) break; this.#kept.delete(old); this.#size -= length; }
  }

  async #make(job) {
    if (Date.now() < this.#rest || this.#lost.has(job.id) || job.config !== this.#config) return null;
    job.sent = true; const from = Date.now(), r = await ask(this.#api, job.config, job.words, job.id, this.#wait);
    if (r.sound) { this.#told.clear(); this.#heard = Date.now(); return r.sound; }
    if (job.tries < (r.again ?? 0)) { // заминка: ждём всё дольше и просим ту же фразу ещё раз
      job.tries++; if (r.busy) this.#lanes = Math.max(1, this.#lanes - 1);
      this.#pause ??= setTimeout(() => { this.#pause = null; this.#next(); }, Math.min(5e3, r.after ?? 500 * 2 ** job.tries));
      return LATER;
    }
    if (r.lost) this.#lost.add(job.id); // нет одного голоса, остальные говорят
    else if (r.bad) this.#bad.set(job.key, { n: (this.#bad.get(job.key)?.n ?? 0) + 1, at: Date.now() }); // не взяли одну фразу, остальные идут дальше
    else if (job.config === this.#config && !(r.slow && this.#heard > from)) this.#rest = Math.max(this.#rest, r.rest === Infinity ? Infinity : Date.now() + r.rest);
    this.#tell([r.why, r.fix].filter(Boolean).join('. '));
    return null;
  }

  #tell(why) { if (!this.#told.has(why)) { this.#told.add(why); this.#log(`Диктор: ${why}`); } }
}

export function readSpeech(file) { try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); return v && typeof v === 'object' ? v : {}; } catch { return {}; } }
// Ключ видит только хозяин компьютера. Пишем рядом и переименовываем: обрыв питания файл не испортит.
export function writeSpeech(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, JSON.stringify(value, null, 2), { mode: 0o600 }); fs.renameSync(`${file}.tmp`, file);
}

// Один запрос. Ответ: { sound } или { why, fix: что делать } и что это значит для остальных фраз. again: сколько раз попробовать ещё, after: через сколько мс, rest: сколько мс потом не спрашивать,
// busy: просят не частить, slow: не дождались ответа, bad: не взяли только эту фразу, lost: нет такого голоса, wrong: дело в самом ключе
export async function ask(api, { key, model }, text, voice, wait = WAIT) {
  let status = 0, said = '';
  try {
    const late = AbortSignal.timeout(wait), r = await fetch(`${api}/v1/tts`, {
      method: 'POST', redirect: 'error', signal: late, // по чужому адресу ключ не уйдёт
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', model }, body: JSON.stringify({ text, reference_id: voice, format: 'mp3' }),
    });
    status = r.status;
    const body = new Response(r.body?.pipeThrough(new TransformStream(), { signal: late })); // ответ может застрять на полпути, а fetch после уборки памяти о сроке забывает
    if (r.ok) { const sound = Buffer.from(await body.arrayBuffer()); return sound.length ? { sound } : { why: 'Fish Audio прислал пустой звук', bad: true }; }
    said = (await body.text()).slice(0, 300);
    if (status === 429) { const after = 1e3 * Number.parseFloat(r.headers.get('retry-after')); return { why: 'Fish Audio просит подождать: слишком много фраз', busy: true, again: 3, after: after >= 0 ? after : undefined, rest: 20e3 }; }
  } catch (e) { const slow = e.name === 'TimeoutError'; return { why: slow ? `Fish Audio не ответил за ${wait / 1e3} секунд` : 'нет связи с Fish Audio', slow, again: slow ? 0 : 1, rest: 30e3 }; }
  if (status === 401) return { why: 'Fish Audio не принял ключ', fix: `Вставьте новый: ${TOOL}, пункт 4`, wrong: true, rest: Infinity };
  if (status === 403) return { why: 'Fish Audio не разрешает этому ключу озвучку', fix: 'Право tts:write дают ключу на fish.audio', wrong: true, rest: 60e3 };
  if (status === 402) return { ...(/limit/i.test(said) ? { why: 'у ключа Fish Audio кончился лимит трат', fix: 'Его меняют на fish.audio' } : { why: 'на балансе Fish Audio нет денег', fix: `Пополните его или включите бесплатную модель: ${TOOL}` }), rest: 60e3 }; // пополнят, и голос вернётся сам
  if (/reference/i.test(said)) return { why: `голос ${voice} на Fish Audio не найден`, fix: `Другой выбирают здесь: ${TOOL}`, lost: true };
  return { why: `Fish Audio ответил ошибкой ${status}`, ...status < 500 ? { bad: true } : { again: 1, rest: 30e3 } };
}
