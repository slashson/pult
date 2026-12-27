import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

// Фразы диктора, записанные в игру: Games/<игра>/voice/*.mp3 и список phrases.json вида { "Бой!": { file, voice } }. Пишет их tools/voice.js.
// Им не нужны ни ключ, ни интернет. Чего здесь нет, диктор скажет живьём, как раньше.
const LIST = 'phrases.json', FRESH = 2e3; // мс: столько не перечитываем списки, их просят десятками подряд
export const clean = text => String(text ?? '').replace(/\s+/g, ' ').trim();
export const voiceFile = (words, voice) => `${createHash('sha256').update(`${voice} ${words}`).digest('hex').slice(0, 16)}.mp3`;
const good = e => /^[0-9a-f]{16}\.mp3$/.test(e?.file) && /^[0-9a-f]{32}$/.test(e.voice);
export function readList(dir) { try { return new Map(Object.entries(JSON.parse(fs.readFileSync(path.join(dir, LIST), 'utf8'))).filter(([, e]) => good(e))); } catch { return new Map(); } }
export function writeList(dir, list) {
  fs.mkdirSync(dir, { recursive: true }); const file = path.join(dir, LIST);
  fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(Object.fromEntries(list), null, 2)}\n`); fs.renameSync(`${file}.tmp`, file);
}

export class Recorded {
  #games; #at = 0; #lists = [];
  constructor(games) { this.#games = games; }

  // voice не назван (ключа на этом компьютере нет): подойдёт любой записанный голос
  get(words, voice) {
    if (!this.#games) return null;
    if (Date.now() - this.#at > FRESH) { this.#at = Date.now(); this.#lists = this.#scan(); }
    for (const [dir, list] of this.#lists) {
      const e = list.get(words); if (!e || voice && e.voice !== voice) continue;
      try { const sound = fs.readFileSync(path.join(dir, e.file)); if (sound.length) return sound; } catch { /* файл пропал: скажем живьём */ }
    }
    return null;
  }

  #scan() {
    try { return fs.readdirSync(this.#games).map(id => path.join(this.#games, id, 'voice')).map(dir => [dir, readList(dir)]).filter(([, list]) => list.size); } catch { return []; }
  }
}
