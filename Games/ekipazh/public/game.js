// Правила «Экипажа» без экрана, звука и телефонов. Время подаёт step(), нажатия press() и release().
// Поэтому в одну и ту же игру играют люди, проверка check.mjs и модель людей people.mjs.
import { HULL, ORDER, PACE, SHORT, LEG, EVENTS, BRAKE, TIME, BACK, LOSS, LEGS, SAY, SAY_SILENT, by } from './rules.js';
import { deal } from './words.js';

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export class Game {
  // intro → play ⇄ event → break → play … → landing → won, или lost. Отвалился кусок корабля: shock. Кто-то вошёл или вышел: redeal
  phase = 'intro'; left = TIME.intro; since = 0; time = 0; done = false;
  leg = 0; way = 0;                    // какой отрезок и сколько его пройдено, от 0 до 1
  hull = HULL.full; pace = 1; gone = 0; // корпус; темп: множитель времени на слово, меньше значит быстрее; сколько кусков отвалилось
  orders = []; event = null; fired = 0; // поручения; что случилось со всеми сразу; сколько событий отрезка уже было
  fixed = 0; missed = 0; shorts = 0; series = 0; best = 0;
  slips = []; last = null;             // пропущенные за отрезок слова; что ударило последним
  taps = 0; events = [];               // нажатия на тормоз; что показать и озвучить
  #count = 0; #sync = 0; #recent = []; #hurt = -9; #flown = -1; #changedBy = null;

  constructor({ ids, random = Math.random, rank = 0, legs }) {
    Object.assign(this, { random, rank, legs, seats: new Map() });
    for (const id of ids) this.#sit(id, ids.length > 2 ? [0, 1, 2, 3] : undefined);
    this.pace = this.#hard; this.#deal();
  }

  /* ---------- люди и пульты ---------- */
  // window: окно корабля, считая от хвоста. Оно за человеком до конца партии; двоих сажаем посередине
  #sit(id, order = [1, 2, 0, 3]) {
    const busy = this.list().map(s => s.window);
    this.seats.set(id, { id, window: order.find(w => !busy.includes(w)) ?? 0, keys: [], order: null, next: 0, lock: 0, level: 0, lastShort: -99, calm: 0, down: new Map(), flash: null, yelled: 0, pressed: 0, shorts: 0 });
  }
  get crew() { return this.seats.size; }
  get now() { return LEGS[this.legs[this.leg]]; }          // паспорт отрезка
  get silent() { return this.legs[this.leg] === 'vacuum' && ['play', 'event', 'shock', 'redeal'].includes(this.phase); }
  get briefing() { return this.phase === 'break' && this.left > TIME.title; } // первая половина остановки: «Разбор» и ремонт, потом название отрезка
  get total() { return (Math.min(this.leg, this.legs.length) + clamp(this.way)) / this.legs.length; } // весь путь, от 0 до 1
  list = () => [...this.seats.values()];
  owner(key) { return this.list().find(s => s.keys.some(k => k.id === key)); }
  key(id) { for (const s of this.seats.values()) for (const k of s.keys) if (k.id === id) return k; }
  say(type, data) { this.events.push({ type, ...data }); if (this.events.length > 80) this.events.shift(); }

  // Новые пульты всем. Старые поручения снимаем без штрафа: их кнопок больше нет
  #deal() {
    this.orders = []; this.#recent = []; this.dealt = ++this.#count;
    const hands = deal(this.now.kind, this.crew, this.random);
    this.list().forEach((s, i) => { s.keys = hands[i].map(k => ({ ...k, id: `k${++this.#count}` })); s.order = null; s.lock = 0; s.down.clear(); s.flash = null; });
  }
  // Слова в начале отрезка приходят по одному, а в самой игре ещё и с большими паузами
  #stagger(wait = .4) {
    const step = this.leg ? .8 : ORDER.first;
    this.list().sort(() => this.random() - .5).forEach((s, i) => { s.next = this.time + wait + i * step; s.calm = this.time + SHORT.calm; });
  }

  // Ушёл или вошёл: кнопки сразу раздаются заново, чтобы ни одна не осталась без хозяина
  leave(id) { if (!this.seats.delete(id)) return; this.#changed('left', id); if (this.phase === 'landing' && this.crew < 2) this.#touchdown(); } // до земли всё равно долетели
  join(id) { if (this.seats.has(id)) return; this.#sit(id); this.#changed('joined', id); }
  #changed(why, id) {
    this.say(why, { who: id });
    if (['landing', 'won', 'lost'].includes(this.phase)) return;
    if (this.crew < 2) { this.orders = []; for (const s of this.seats.values()) s.order = null; return; } // кричать больше некому, партию закончит main.js
    this.#deal();
    if (this.phase === 'event' || this.phase === 'shock') { this.#changedBy = why; if (this.event && why === 'joined') this.event.hits.add(id); } // вошёл посреди астероида: этот камень не его
    else if (!['intro', 'break'].includes(this.phase) || this.left < TIME.redeal) this.#redeal(why); // пульт сменился на глазах: дать его рассмотреть
  }
  #redeal(why) { this.reason = why; this.#go('redeal', TIME.redeal); this.say('redeal', { why }); }

  /* ---------- время ---------- */
  #go(phase, left) { this.phase = phase; this.left = left; this.since = this.time; }
  step(dt) {
    if (dt <= 0 || this.done) return;
    this.time += dt; this.left -= dt;
    for (const s of this.seats.values()) if (s.lock > 0) s.lock = Math.max(0, s.lock - dt);
    if (this.phase === 'play') return this.#play(dt);
    if (this.phase === 'event') return this.#event(dt);
    if (this.left > 0) return;
    if (['intro', 'break', 'redeal'].includes(this.phase)) { this.#go('play', Infinity); this.#stagger(); if (this.#flown < this.leg) { this.#flown = this.leg; this.say('go', { leg: this.leg }); } }
    else if (this.phase === 'shock') this.#back();
    else if (this.phase === 'landing') this.#touchdown();
    else this.done = true;
  }

  #play(dt) {
    this.way += dt / LEG.time;
    for (const o of [...this.orders]) { o.left -= dt; for (const k in o.parts) if (!o.parts[k].down && this.time - o.parts[k].at > ORDER.together) this.#unhalf(o, k); if (o.left <= -ORDER.late) this.#miss(o); }
    if (this.hull <= 0) return this.#lose();
    if (this.phase !== 'play') return;                    // отвалился кусок: слова замерли, все смотрят
    const next = this.now.events[this.fired];
    if (next && this.way >= next[0]) { this.fired++; return this.#begin(next[1]); }
    if (this.way >= 1) return this.#arrive();
    for (const s of this.seats.values()) if (!s.order && this.time >= s.next) this.#ask(s);
  }

  /* ---------- поручения ---------- */
  #ask(s) {
    const taken = new Set(this.orders.flatMap(o => o.keys)), load = id => this.orders.filter(o => o.owner === id).length;
    const free = this.list().filter(x => x !== s && load(x.id) < ORDER.ownLoad).flatMap(x => x.keys.filter(k => !taken.has(k.id)).map(k => ({ k, x })));
    if (!free.length) { s.next = this.time + .5; return; }
    // Чаще зовём того, кто сейчас свободнее, и не повторяем слово, которое только что было
    const weight = ({ k, x }) => (this.#recent.some(r => r.key === k.id) ? .08 : 1) / (1 + 2.5 * load(x.id)) ** 2;
    let roll = this.random() * free.reduce((sum, f) => sum + weight(f), 0), one = free.at(-1);
    for (const f of free) { roll -= weight(f); if (roll <= 0) { one = f; break; } }
    const spare = s.keys.filter(k => !taken.has(k.id)), alone = !this.orders.some(o => o.own);
    const own = this.leg >= ORDER.pairFrom && !this.silent && alone && spare.length && this.random() < ORDER.pairOdds ? spare[Math.floor(this.random() * spare.length)].id : null;
    const total = by(ORDER.time, this.crew)[this.leg] * ORDER.kind[one.k.kind] * (own ? ORDER.pair : 1) * this.pace;
    const order = { id: ++this.#count, by: s.id, owner: one.x.id, key: one.k.id, own, keys: own ? [one.k.id, own] : [one.k.id], parts: {}, total, left: total, mark: { left: total, sync: this.#sync } };
    s.order = order; this.orders.push(order); this.say('order', { by: s.id, order: order.id, double: !!own });
  }
  #drop(o) { this.orders.splice(this.orders.indexOf(o), 1); const s = this.seats.get(o.by); if (s) s.order = null; }
  // Справились быстро: летим быстрее. Еле успели: почти не меняем. Проспали: дадим перевести дух
  #learn(part) { const k = part > 1 ? 1 + by(PACE.down, this.crew) : 1 - by(PACE.up, this.crew) * (part < PACE.easy ? 1 : .35); this.pace = clamp(this.pace * k, PACE.min * this.#hard, PACE.max); }
  get #hard() { return PACE.rank ** Math.min(this.rank, PACE.ranks); }
  #flash(s, key, kind) { if (s) s.flash = { n: ++this.#count, key, kind }; }
  #wait(s, more = 0) { const [a, b] = ORDER.gap; s.next = this.time + a + (b - a) * this.random() + more; }

  #fix(o, presser) {
    const s = this.seats.get(o.by), owner = this.seats.get(o.owner);
    this.#drop(o); this.#recent = [...this.#recent.filter(r => r.key !== o.key), ...o.keys.map(key => ({ key, at: this.time, ok: true }))].slice(-7);
    this.fixed++; this.series++; this.best = Math.max(this.best, this.series);
    s.yelled++; owner.pressed++;
    this.hull = Math.min(HULL.full, this.hull + HULL.heal);
    this.way += LEG.boost / by(LEG.orders, this.crew) * (o.own ? 1.6 : 1);
    this.#learn(Math.min(1, 1 - o.left / o.total)); this.#wait(s);
    this.#flash(s, null, 'done'); for (const key of o.keys) this.#flash(this.owner(key), key, 'ok');
    this.say('fix', { by: o.by, owner: o.owner, presser, double: !!o.own, series: this.series, close: o.left < 0 });
  }
  #miss(o) {
    const s = this.seats.get(o.by), again = this.time - this.#hurt < HULL.crowdFor, damage = by(HULL.miss, this.crew) * (1 + HULL.rank * Math.min(this.rank, PACE.ranks)) * (again ? HULL.crowd : 1), slip = { by: o.by, owner: o.owner, key: this.key(o.key) };
    this.#drop(o); this.#recent = [...this.#recent, ...o.keys.map(id => ({ key: id, at: this.time, ok: false }))].slice(-7);
    this.#hurt = this.time; this.missed++; this.series = 0; this.slips.push(slip);
    this.#learn(2); this.#wait(s, ORDER.afterMiss); this.#flash(s, null, 'lost');
    const gone = this.gone; this.say('miss', { ...slip, ...this.#damage(damage, { kind: 'slip', ...slip }) });
    if (this.gone > gone) this.#go('shock', TIME.shock);
  }
  // cause: кто или что ударило, это «последняя капля» на экране гибели. gone: сколько кусков корабль потерял к этой секунде
  #damage(n, cause) {
    const was = this.hull; this.hull = Math.max(0, was - n * (HULL.low + HULL.slope * was / HULL.full)); if (this.hull < .5) this.hull = 0; this.last = cause;
    while (this.hull > 0 && this.hull < LOSS[this.gone]?.below) this.gone++;
    return { damage: Math.ceil(was) - Math.ceil(this.hull), gone: this.gone };
  }
  #unhalf(o, key) { delete o.parts[key]; this.say('unhalf', { order: o.id }); }

  /* ---------- нажатия ---------- */
  // n: номер раздачи. Нажатие со старого пульта к новому не подойдёт
  press(id, key, n) {
    const s = this.seats.get(id); if (!s) return;
    if (this.phase === 'event') return this.#eventPress(s, key);
    if (this.phase === 'landing') { if (key === 'brake' && this.left > 0) { this.taps++; s.taps = (s.taps ?? 0) + 1; this.say('tap', { who: id }); } return; }
    if (this.phase !== 'play' || n !== this.dealt || s.lock > 0 || !s.keys.some(k => k.id === key)) return;
    s.down.set(key, this.time);
    const o = this.orders.find(o => o.keys.includes(key));
    if (o) return this.#hit(s, o, key);
    // Чуть опоздали, нажали дважды или палец ещё от прошлого экрана: молчим
    const r = this.#recent.findLast(r => r.key === key);
    if (this.time < s.calm || r && this.time - r.at < (r.ok ? SHORT.doneGrace : SHORT.lateGrace)) return this.#flash(s, key, 'late');
    s.level = this.time - s.lastShort < SHORT.memory ? Math.min(s.level + 1, SHORT.time.length - 1) : 0;
    s.lastShort = this.time; s.lock = s.jam = SHORT.time[s.level]; s.shorts++; this.shorts++; s.down.clear();
    this.#flash(s, key, 'bad'); this.say('short', { who: id, level: s.level });
  }
  #hit(s, o, key) {
    if (!o.own) return this.#fix(o, s.id);
    // Двойное: обе кнопки зажаты разом или нажаты почти вместе
    o.parts[key] = { at: this.time, down: true };
    if (o.keys.every(k => o.parts[k])) return this.#fix(o, s.id);
    this.#flash(s, key, 'half'); this.say('half', { order: o.id, who: s.id });
  }
  release(id, key) {
    const s = this.seats.get(id); if (!s) return;
    s.down.delete(key);
    for (const o of this.orders) if (o.parts[key]) Object.assign(o.parts[key], { down: false, at: this.time });
  }
  releaseAll(id) { const s = this.seats.get(id); if (s) for (const key of [...s.down.keys()]) this.release(id, key); }

  /* ---------- события для всех ---------- */
  #begin(name) {
    const rock = name !== 'whale', e = EVENTS[rock ? 'rock' : 'whale'];
    this.event = { name: rock ? 'rock' : 'whale', t: 0, shots: new Map(), hits: new Set(), waves: rock ? (name === 'rocks' ? [e.first, e.first + e.next] : [e.first]) : [], wave: 0, results: [], woke: null, end: null };
    for (const s of this.seats.values()) { s.lock = 0; s.level = 0; s.flash = null; this.releaseAll(s.id); }
    this.#go('event', Infinity); this.say(this.event.name, { waves: this.event.waves });
  }
  #event(dt) {
    const e = this.event, E = EVENTS[e.name], before = e.t; e.t += dt;
    if (e.name === 'rock') {
      const at = e.waves[e.wave];
      if (at !== undefined) {
        for (let i = 3; i >= 0; i--) { const beat = at - i * E.beat; if (before < beat && e.t >= beat) this.say('beat', { left: i }); }
        if (e.t >= at + E.window || e.t >= at && !this.#asleep(e).length) this.#blast(e, E);
      }
    } else if (e.end === null && e.t >= E.grace + E.hold) { e.end = e.t + E.after; this.hull = Math.min(HULL.full, this.hull + E.heal); this.way = Math.min(.97, this.way + E.gift); this.say('asleep'); }
    if (e.end !== null && e.t >= e.end) this.#over();
  }
  #asleep(e) { return this.list().filter(s => !e.hits.has(s.id)).map(s => s.id); }
  // Попали все: камень рвётся вдали, сразу. Кто-то проспал: долетает до борта
  #blast(e, E) {
    const late = this.#asleep(e); let hit = {};
    if (late.length) hit = this.#damage(E.damage * late.length / Math.max(1, this.crew), { kind: 'rock', late }); else this.hull = Math.min(HULL.full, this.hull + E.heal);
    e.results.push({ late, t: e.t }); this.say('blast', { late, wave: e.wave, ...hit }); e.hits = new Set(); e.wave++; if (this.hull <= 0) e.waves.length = e.wave; // корабля больше нет, второй камень уже ни к чему
    if (e.wave >= e.waves.length) e.end = e.t + E.after;
  }
  #eventPress(s, key) {
    const e = this.event, E = EVENTS[e.name];
    if (e.name === 'rock' && key === 'fire') {
      const at = e.waves[e.wave], last = e.shots.get(s.id) ?? -9;
      if (at === undefined || e.t < 1 || e.hits.has(s.id) || e.t - last < E.reload && e.t < at - E.window) return; // перезарядка мешает только стрелять наугад
      const hit = Math.abs(e.t - at) <= E.window; e.shots.set(s.id, e.t); if (hit) e.hits.add(s.id);
      this.#flash(s, 'fire', hit ? 'ok' : 'early'); this.say('shot', { who: s.id, hit });
    }
    if (e.name === 'whale' && key === 'hush' && e.end === null && e.t >= E.grace) {
      e.woke = s.id; e.end = e.t + E.after; this.say('woke', { who: s.id, ...this.#damage(E.damage, { kind: 'whale', who: s.id }) });
    }
  }
  #over() { this.event = null; if (this.hull <= 0) return this.#lose(); this.#back(); this.say('calm'); }
  // Все смотрели на телевизор: возвращаем словам секунду и сверяем часы
  #back() {
    const why = this.#changedBy; this.#changedBy = null;
    for (const s of this.seats.values()) { s.flash = null; s.calm = this.time + SHORT.calm; if (!s.order) s.next = Math.max(s.next, this.time + .5 + this.random()); }
    for (const o of this.orders) o.left = Math.min(o.total, o.left + BACK);
    this.resync(); if (why) this.#redeal(why); else this.#go('play', Infinity);
  }

  /* ---------- отрезок, посадка, развязка ---------- */
  #arrive() {
    this.orders = []; for (const s of this.seats.values()) { s.order = null; s.lock = 0; s.flash = null; }
    this.report = { leg: this.leg, slips: this.slips.slice(-2), count: this.slips.length, healed: 0 }; this.slips = [];
    if (this.leg === this.legs.length - 1) { this.way = 1; this.taps = 0; this.#go('landing', BRAKE.time); return this.say('landing'); }
    const was = this.hull; this.hull = Math.min(HULL.full, this.hull + HULL.rest); this.report.healed = Math.ceil(this.hull) - Math.ceil(was);
    this.leg++; this.way = 0; this.fired = 0; this.#deal(); this.#go('break', TIME.briefing + TIME.title); this.say('break', { leg: this.leg });
  }
  get soft() { return clamp(this.taps / (BRAKE.taps * Math.max(1, this.crew))); } // мягкость посадки, от 0 до 1
  #touchdown() { this.landed = this.soft; this.#go('won', TIME.won); this.say('won', { soft: this.landed }); }
  #lose() {
    this.orders = []; this.event = null; for (const s of this.seats.values()) { s.order = null; s.lock = 0; s.flash = null; }
    this.#go('lost', TIME.lost); this.say('lost');
  }

  /* ---------- что видит телефон ---------- */
  // Время на телефоне идёт само, поэтому шлём его, только когда оно могло разойтись: новое слово, конец паузы, телефон вернулся
  resync() { this.#sync++; for (const o of this.orders) o.mark = { left: Math.max(0, o.left), sync: this.#sync }; for (const s of this.seats.values()) if (s.lock > 0) s.jam = s.lock; }
  view(id) {
    const s = this.seats.get(id), { phase, event: e } = this, base = { n: this.dealt, flash: s?.flash ?? null }; if (!s || phase === 'won' || phase === 'lost') return null;
    if (this.briefing) return { mode: 'repair' };
    if (phase === 'shock' || e?.end && (e.woke || e.results.at(-1)?.late.length)) return { mode: 'oops' };
    if (e?.end) return { mode: 'good' };
    if (e) return { ...base, mode: e.name === 'rock' ? 'fire' : 'hush', key: `${this.leg}-${this.fired}-${e.wave}` }; // новый камень, новая кнопка
    if (phase === 'landing') return { ...base, mode: 'brake' };
    const o = s.order, k = o && this.key(o.key), half = o?.own ? o.parts[o.key] ? 'them' : o.parts[o.own] ? 'me' : null : null;
    return { ...base, mode: 'keys', live: phase === 'play', look: phase === 'play' ? null : phase, keys: s.keys.map(({ id, text, art }) => ({ id, text, art })), jam: s.lock > 0 ? { n: s.lastShort, for: s.jam } : null,
      order: o && { id: o.id, say: this.silent ? SAY_SILENT : SAY[k.kind], text: k.text, art: k.art, own: o.own, half, total: o.total, left: o.mark.left, sync: o.mark.sync } };
  }
}
