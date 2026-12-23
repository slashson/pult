import fs from 'node:fs';
import path from 'node:path';
import { ADAPTER, readGame } from './manifest.js';

// Список игр из папки Games. Следит за изменениями: новая игра появляется в меню без перезапуска.
export class Games {
  #dir; #watcher; #timer; #all = new Map();
  onchange = () => {};

  constructor(dir) { this.#dir = dir; this.scan(); }

  scan() {
    this.#all = new Map();
    let names = [];
    try { names = fs.readdirSync(this.#dir, { withFileTypes: true }).filter(d => !d.name.startsWith('.') && (d.isDirectory() || d.isSymbolicLink())).map(d => d.name); } catch { /* папки ещё нет */ }
    for (const name of names) if (fs.existsSync(path.join(this.#dir, name, 'game.json'))) this.#all.set(name, readGame(path.join(this.#dir, name)));
    return this;
  }

  get(id) { const g = this.#all.get(id); return g && !g.errors.length ? g.game : null; }
  dir(id) { return this.#all.has(id) ? path.join(this.#dir, id, 'public') : null; }

  // Что показать в меню. Папка с подчёркиванием в начале в меню не попадает: это шаблон и проверочные игры.
  list() {
    return [...this.#all].filter(([id, g]) => !g.errors.length && !id.startsWith('_')).map(([, g]) => g.game)
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title, 'ru'));
  }

  problems() { return [...this.#all].filter(([, g]) => g.errors.length).map(([id, g]) => `Games/${id}: ${g.errors.join('; ')}`); }

  watch() {
    try {
      this.#watcher = fs.watch(this.#dir, { recursive: true }, (_, file) => {
        if (file && file.includes(path.sep) && !/[\\/](game\.json|public|art\.jpg|thumb\.jpg|index\.html|pult-adapter\.js)$/.test(file)) return;
        clearTimeout(this.#timer);
        this.#timer = setTimeout(() => { const old = JSON.stringify([this.list(), this.problems()]); this.scan(); if (JSON.stringify([this.list(), this.problems()]) !== old) this.onchange(); }, 300);
      });
      this.#watcher.on('error', () => {});
    } catch { /* без слежения новая игра появится после перезапуска */ }
    return this;
  }

  close() { this.#watcher?.close(); clearTimeout(this.#timer); }
}

// Готовая игра с адаптером: SDK встаёт первым, адаптер последним. defer: чтобы и модули игры отработали раньше него. Файлы самой игры не меняются.
export function withAdapter(html) {
  const sdk = '<script src="/sdk/pult.js"></script>', own = `<script defer src="${ADAPTER}"></script>`;
  const out = /<head\b[^>]*>/i.test(html) ? html.replace(/<head\b[^>]*>/i, t => `${t}\n${sdk}`) : html.replace(/^\s*(<!doctype[^>]*>)?/i, t => `${t}\n${sdk}`); // без doctype в начале браузер включил бы старый режим вёрстки
  return /<\/body>/i.test(out) ? out.replace(/<\/body>(?![\s\S]*<\/body>)/i, `${own}\n</body>`) : out + own;
}
