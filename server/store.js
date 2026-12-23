import fs from 'node:fs';
import path from 'node:path';

export const DEFAULTS = { music: 7, sounds: 8, hints: true, calm: false };
const GAME_LIMIT = 256 * 1024;

// Настройки и память игр. Файл сначала пишется рядом, потом переименовывается: обрыв питания его не испортит.
export class Store {
  #dir; #fail; #cache = new Map(); #timers = new Map();

  constructor(dir, fail = () => {}) { this.#dir = dir; this.#fail = fail; } // fail: нет места или прав, играем дальше без записи

  get settings() { return { ...DEFAULTS, ...this.#read('settings') }; }

  set settings(next) {
    const level = (v, old) => Number.isFinite(+v) ? Math.min(10, Math.max(0, Math.round(+v))) : old, old = this.settings;
    this.#write('settings', {
      music: level(next.music ?? old.music, old.music), sounds: level(next.sounds ?? old.sounds, old.sounds),
      hints: !!(next.hints ?? old.hints), calm: !!(next.calm ?? old.calm),
    });
  }

  game(id) { return this.#read(`games/${id}`); }

  // false, если игра просит больше места, чем ей положено
  setGame(id, key, value) {
    const next = { ...this.game(id) };
    if (value === undefined || value === null) delete next[key]; else next[key] = value;
    if (Buffer.byteLength(JSON.stringify(next)) > GAME_LIMIT) return false;
    this.#write(`games/${id}`, next);
    return true;
  }

  flush() { for (const name of [...this.#timers.keys()]) this.#save(name); }

  #read(name) {
    if (!this.#cache.has(name)) {
      let value = {};
      try { value = JSON.parse(fs.readFileSync(this.#file(name), 'utf8')); } catch { /* файла ещё нет или он испорчен */ }
      this.#cache.set(name, value && typeof value === 'object' && !Array.isArray(value) ? value : {});
    }
    return this.#cache.get(name);
  }

  #write(name, value) {
    this.#cache.set(name, value);
    if (!this.#timers.has(name)) this.#timers.set(name, setTimeout(() => this.#save(name), 200));
  }

  #save(name) {
    clearTimeout(this.#timers.get(name)); this.#timers.delete(name);
    const file = this.#file(name);
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(this.#cache.get(name), null, 2));
      fs.renameSync(`${file}.tmp`, file);
    } catch (e) { this.#fail(e); }
  }

  #file(name) { return path.join(this.#dir, `${name}.json`); }
}
