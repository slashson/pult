import { createHash } from 'node:crypto';

export const SEATS = 8;
const FORGET = 15 * 60e3; // столько держим место за телефоном, который пропал из меню; место в партии держим до её конца

export const cleanName = raw => String(raw ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim();
const same = name => name.toLocaleLowerCase('ru').replaceAll('ё', 'е');

// Кто за каким номером. Игрока узнаём по ключу из памяти телефона, поэтому номер, имя и цвет переживают любой обрыв.
export class Room {
  players = new Map(); // id → { id, number, name, online, lostAt, by: какой телефон сейчас на этом месте }
  playing = new Set(); // кто сейчас в партии
  #moved = new Map();  // ключ другого телефона → id игрока, чьё место он занял

  static id(token) { return createHash('sha256').update(String(token)).digest('hex').slice(0, 10); }
  id(token) { const own = Room.id(token), taken = this.#moved.get(own); return this.players.has(taken) ? taken : own; }

  // Знаем ли этот телефон и кто сейчас пропал: вдруг это тот же человек с другим браузером.
  // guest: сидит на чужом месте. busy: на его месте сейчас другой телефон, молча его не выгоняем.
  peek(token) {
    const own = Room.id(token), id = this.id(token), player = this.players.get(id);
    return { name: player?.name ?? null, guest: !!player && id !== own, busy: !!player?.online && player.by !== own, missing: this.missing() };
  }

  list() { return [...this.players.values()].sort((a, b) => a.number - b.number).map(({ id, number, name, online }) => ({ id, number, name, online })); }
  missing() { return this.list().filter(p => !p.online).map(({ id, number, name }) => ({ id, number, name })); }

  // { player, guest } или { error }. as: место пропавшего игрока, если человек вернулся с другого телефона. fresh: это не он, нужно новое место.
  // was: сидел на чужом месте, а сервер перезапустился и этого не помнит. Не вышло пересесть: телефон остаётся где был.
  join({ token, name, number, as, fresh, was }, now = Date.now()) {
    if (typeof token !== 'string' || token.length < 8 || token.length > 64) return { error: 'token' };
    const own = Room.id(token);
    if (!fresh && this.players.get(as)?.online === false) this.#moved.set(own, as);
    const back = !fresh && /^[0-9a-f]{10}$/.test(was) && !this.players.has(was) && !this.players.has(this.id(token)); // этого места ещё никто не занял
    const id = fresh ? own : back ? was : this.id(token), known = this.players.get(id), guest = id !== own;
    const wanted = known && id === as ? known.name : cleanName(name) || known?.name || '';
    const bad = this.#badName(wanted, id);
    if (known) { if (fresh) this.#moved.delete(own); Object.assign(known, { name: bad ? known.name : wanted, online: true, lostAt: 0, by: own }); return { player: known, guest }; } // имя сменить не вышло, место прежнее
    if (bad) return { error: bad, twin: bad === 'taken' ? this.missing().find(p => same(p.name) === same(wanted)) : undefined }; // тёзка пропал: может, это он и есть
    this.sweep(now);
    const seat = this.#seat(number, now);
    if (!seat) return { error: 'full' };
    const player = { id, number: seat, name: wanted, online: true, lostAt: 0, by: own };
    this.players.set(id, player); if (id === own) this.#moved.delete(own); else this.#moved.set(own, id);
    return { player, guest };
  }

  rename(id, name) {
    const player = this.players.get(id), next = cleanName(name);
    if (!player) return { error: 'gone' };
    const bad = this.#badName(next, id);
    if (bad) return { error: bad };
    player.name = next;
    return { player };
  }

  online(id, on, now = Date.now()) {
    const player = this.players.get(id);
    if (!player || player.online === on) return false;
    player.online = on; player.lostAt = on ? 0 : now;
    return true;
  }

  leave(id) {
    for (const [token, to] of this.#moved) if (to === id) this.#moved.delete(token);
    return this.players.delete(id);
  }

  // Забываем тех, кто давно пропал. Возвращает их id.
  sweep(now = Date.now()) {
    const gone = [...this.players.values()].filter(p => !p.online && !this.playing.has(p.id) && now - p.lostAt > FORGET).map(p => p.id);
    for (const id of gone) this.leave(id);
    return gone;
  }

  #badName(name, id) {
    if (!name) return 'empty';
    if ([...name].length > 12) return 'long';
    return [...this.players.values()].some(p => p.id !== id && same(p.name) === same(name)) ? 'taken' : '';
  }

  #seat(number, now) {
    const used = new Set([...this.players.values()].map(p => p.number));
    const free = Array.from({ length: SEATS }, (_, i) => i + 1).filter(n => !used.has(n));
    if (free.includes(number)) return number;
    if (free.length) return free[0];
    // Все места заняты: уступает тот, кто не в партии и чей телефон пропал раньше всех, но не меньше минуты назад.
    const ghost = [...this.players.values()].filter(p => !p.online && !this.playing.has(p.id) && now - p.lostAt > 60e3).sort((a, b) => a.lostAt - b.lostAt)[0];
    if (!ghost) return 0;
    this.leave(ghost.id);
    return ghost.number;
  }
}
