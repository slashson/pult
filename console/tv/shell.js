import { h, icon } from '../lib/dom.js';
import { Avatar } from './parts.js';
import { play } from './sound.js';

const $ = id => document.getElementById(id);
const TOAST = 5000, IDLE_CURSOR = 2500, LEAD_LOST = 10e3, SAVER = 180e3, GUARD = 400;

/**
 * Каркас экрана: стопка слоёв, фокус, фон, уведомления, и кто сейчас листает меню.
 *
 * Слой: { name, el, scrim: 'launcher'|'menu'|'pause'|'count'|'plain'|'none', focus: Focus|null, over: не прятать слой под собой,
 *   low: уведомления внизу, hold: мс, которые нажатия не считаются, corner(): кнопки для мыши, pause(player): может ли он поставить паузу,
 *   back(from), menu(from), phone(player, chooser): что видят остальные телефоны, awake(player): не давать телефону гаснуть, refresh(), shown(), closed() }
 */
export class Shell {
  layers = []; players = []; games = []; problems = []; settings = {}; join = null; local = true; dev = false; version = '';
  lead = null;   // кто листает меню
  steer = null;  // кто листает прямо сейчас вместо него: тот, кто поставил паузу
  screen = 0;    // номер экрана: нажатие с прошлого экрана на новом не сработает
  phones; inMatch = () => false; onscreen = () => {}; used = () => {}; padOf = () => undefined; // подставляет main.js. used: чем управляли последним, от этого зависят подсказки внизу
  #leadLost = 0; #mouse = null; #saver = null; #art = ''; #artTimer = null; #openedAt = 0; #fresh = true; #toasts = new Map();

  constructor(phones) {
    this.phones = phones;
    for (const kind of ['launcher', 'menu', 'pause', 'count', 'plain']) $('scrim').append(h(`i.${kind}`));
    this.touch();
    setInterval(() => { this.updateLead(); this.#clock(); }, 1000);
    addEventListener('click', e => {
      const el = e.target.closest?.('.f');
      if (!el || !this.top?.el.contains(el) || el.classList.contains('off')) return;
      const choose = el.classList.contains('tile') && !el.classList.contains('big'); // первый щелчок по игре выбирает, второй запускает
      this.top.focus?.set(el);
      if (choose) play('focus'); else this.command('ok');
    });
    addEventListener('contextmenu', e => e.preventDefault());
  }

  /* ---------- слои ---------- */
  // Экран открылся сам и только что. Вернулись на него из вложенного: ждать незачем.
  get #held() { return this.#fresh && performance.now() - this.#openedAt < (this.top?.hold ?? 0); }
  get top() { return this.layers.at(-1) ?? null; }
  has(name) { return this.layers.some(l => l.name === name); }
  find(name) { return this.layers.find(l => l.name === name) ?? null; }

  open(layer) {
    const under = this.top;
    if (layer.scrim === 'plain') this.hushToasts();
    layer.el.classList.add('layer', 'off'); $('layers').append(layer.el);
    this.layers.push(layer); layer.el.offsetWidth;
    if (under && !layer.over) { under.el.classList.add('off'); if (under.over) this.layers.at(-3)?.el.classList.add('off'); } // под «over» виден ещё один слой
    layer.el.classList.remove('off');
    this.#fresh = true; this.#settle();
    return layer;
  }

  close(layer = this.top) {
    const at = this.layers.indexOf(layer);
    if (at < 0) return;
    for (const l of this.layers.splice(at).reverse()) { l.el.classList.add('off'); setTimeout(() => l.el.remove(), 300); l.closed?.(); }
    const [below, top] = [this.layers.at(-2), this.top];
    top?.el.classList.remove('off'); if (top?.over) below?.el.classList.remove('off');
    this.#fresh = false; this.#settle();
  }
  closeTo(name) { const at = this.layers.findIndex(l => l.name === name); if (at >= 0 && this.layers[at + 1]) this.close(this.layers[at + 1]); }

  #settle() {
    const { top } = this; if (!top) return;
    this.wake(); // новый экран не должен открываться тёмным
    this.updateLead(); // партия началась, а ведущий спит: меню сразу у другого
    const scrim = (top.over ? this.layers.at(-2) : top)?.scrim ?? 'menu';
    for (const i of $('scrim').children) i.classList.toggle('on', i.classList.contains(scrim));
    $('toasts').classList.toggle('low', !!top.low); $('toasts').classList.toggle('single', top.name === 'results'); // под восемью строками счёта помещается одно
    this.#openedAt = performance.now(); this.screen++;
    this.#cornerButtons(); this.#clock(); this.onscreen();
    top.shown?.(); this.refresh();
  }

  // Всё, что зависит от игроков, настроек и списка игр
  refresh() {
    for (const l of [...this.layers]) l.refresh?.();
    this.top?.focus?.keep();
    this.showPhones();
  }

  /* ---------- игроки ---------- */
  get online() { return this.players.filter(p => p.online); }
  player(id) { return this.players.find(p => p.id === id) ?? null; }
  get leader() { return this.player(this.lead); }
  get holder() { return this.player(this.steer)?.online ? this.steer : this.leader?.online ? this.lead : null; }

  // Ведущий пропал: в меню немного ждём, в партии передаём сразу, иначе некому будет нажать «Продолжить»
  updateLead() {
    const now = performance.now(), lead = this.leader;
    if (lead?.online) { this.#leadLost = 0; return; }
    if (!lead) this.lead = null;
    const next = this.online[0];
    if (!next) return;
    if (lead && !this.#leadLost) this.#leadLost = now;
    if (!lead || this.inMatch() || now - this.#leadLost > LEAD_LOST) this.setLead(next.id, !!lead && !this.inMatch()); // посреди игры меню никто не листает
  }
  setLead(id, tell = true) {
    if (id === this.lead) return;
    this.lead = id; this.#leadLost = 0;
    if (tell && this.online.length > 1 && !this.player(this.steer)?.online) this.toast({ key: 'lead', player: this.player(id), title: `Меню листает ${this.player(id).name}` });
    this.refresh();
  }
  // «Взять меню себе»
  take(id) { if (!this.player(id)?.online || !this.top?.focus) return; if (this.steer) { this.steer = id; this.refresh(); } else this.setLead(id); }
  // «Отдать меню другому»: следующему по номеру
  give() { const list = this.online, at = list.findIndex(p => p.id === this.holder); if (list.length > 1) this.take(list[(at + 1) % list.length].id); }

  /* ---------- что видно на телефонах ---------- */
  showPhones() {
    const { top, holder } = this; if (!top) return;
    const chooser = this.player(holder)?.name, asleep = document.body.classList.contains('dim');
    for (const p of this.players) {
      const own = top.phone?.(p, chooser), mine = p.id === holder && !!top.focus && own?.k !== 'need'; // сначала включить наклон, потом листать
      const view = mine ? { k: 'dpad', give: this.online.length > 1 || undefined } : { ...own ?? { k: 'notice', icon: 'check', title: 'Ты в игре', text: chooser ? `Игру выбирает ${chooser}. Пульт появится здесь сам.` : 'Пульт появится здесь сам.' } };
      if (view.k === 'notice' && !view.act && top.focus) view.act = { id: 'take', label: 'Взять меню себе' };
      if (view.k !== 'pad') { view.s = this.screen; view.wait = this.padOf(p.id); } // wait: какой пульт телефону придержать до конца паузы
      view.pause = !!top.pause?.(p); view.awake = !asleep && !!top.awake?.(p);
      this.phones.show(p.id, view);
    }
  }

  /* ---------- команды: стрелки, ОК, Назад, Меню ---------- */
  command(cmd, from = null) {
    const { top } = this;
    if (!top || (from && from !== this.holder)) return;
    if (this.wake()) return;
    const age = performance.now() - this.#openedAt;
    if (this.#held || (cmd === 'ok' && age < GUARD)) return; // палец ещё от прошлого экрана
    if (cmd === 'esc') cmd = top.back ? 'back' : 'menu';
    if (cmd === 'back') return top.back ? (top.quiet || play('back'), top.back(from)) : this.edge();
    if (cmd === 'menu') return top.menu ? top.menu(from) : top.back ? (play('back'), top.back(from)) : this.edge();
    const { focus } = top, el = focus?.current;
    if (!focus) return;
    if (cmd === 'ok') {
      if (!el) return;
      if (el.act.stuck) return this.edge();
      el.classList.add('press'); setTimeout(() => el.classList.remove('press'), 130);
      play(el.act.sound ?? 'ok'); el.act.ok?.(from);
    } else if (focus.move(cmd)) play('focus'); else this.edge(cmd);
  }

  // Дальше некуда или нельзя: глухой стук, и кольцо чуть качнулось
  edge(dir = 'right') {
    play('edge');
    const el = this.top?.focus?.current; if (!el) return;
    el.style.setProperty('--nx', { left: -1, right: 1 }[dir] ?? 0); el.style.setProperty('--ny', { up: -1, down: 1 }[dir] ?? 0);
    el.classList.remove('nudge'); el.offsetWidth; el.classList.add('nudge');
  }

  // Мышь двигали по меню или по игре. Наведение ставит фокус на кнопку, игру в ряду меняет только щелчок: иначе ряд уезжает из-под курсора.
  moved(target) {
    document.body.classList.remove('idle'); clearTimeout(this.#mouse);
    $('corner').classList.toggle('on', $('corner').childElementCount > 0);
    this.#mouse = setTimeout(() => { document.body.classList.add('idle'); $('corner').classList.remove('on'); }, IDLE_CURSOR);
    this.wake();
    const el = target?.closest?.('.f');
    if (el && this.top?.el.contains(el) && !el.classList.contains('off') && !el.classList.contains('tile')) this.top.focus?.set(el);
  }
  #cornerButtons() {
    const list = this.top?.corner?.() ?? [];
    $('corner').replaceChildren(...list.map(([name, label, onclick]) => h('button.corner-btn', { type: 'button', tabIndex: -1, onclick: () => { this.touch(); if (!this.#held) onclick(); } }, icon(name, 's'), label)));
    $('corner').classList.toggle('lower', this.top?.name === 'home'); // в меню сверху справа уже стоят игроки и часы
  }

  /* ---------- экран долго не трогали ---------- */
  touch() { clearTimeout(this.#saver); this.#saver = setTimeout(() => this.#sleep(), SAVER); }
  wake() {
    this.touch();
    const { classList } = document.body, slept = classList.contains('saver') || classList.contains('dim');
    if (slept) { classList.remove('saver', 'dim'); if (this.top?.name === 'home') this.top.shown(); else this.showPhones(); }
    return slept;
  }
  #sleep() {
    if (this.inMatch() && !this.top?.focus || ['join', 'lobby', 'lost'].includes(this.top?.name) && performance.now() - this.#openedAt < 20 * 60e3) return this.touch(); // тёмный код камера не прочитает
    if (this.top?.name !== 'home') { document.body.classList.add('dim'); return this.showPhones(); }
    document.body.classList.add('saver');
    const arts = this.games.filter(g => g.art); let i = Math.max(0, arts.findIndex(g => g.art === this.#art));
    const next = () => { if (!document.body.classList.contains('saver')) return; i = (i + 1) % arts.length; this.art(arts[i], 0); setTimeout(next, 20e3); };
    if (arts.length > 1) setTimeout(next, 5e3);
  }

  /* ---------- фон ---------- */
  art(game, delay = null) {
    const src = game?.art ?? '';
    clearTimeout(this.#artTimer);
    if (src === this.#art) return;
    const swap = () => {
      this.#art = src;
      let img = [...$('art').children].find(i => i.dataset.src === src);
      if (!img && src) { img = h('img', { alt: '', src }); img.dataset.src = src; $('art').append(img); img.offsetWidth; }
      const on = () => { if (this.#art !== src) return; for (const i of $('art').children) i.classList.toggle('on', i === img); };
      if (!img || img.complete) on(); else img.decode().then(on, on);
    };
    if (delay === null && this.#art) delay = document.body.classList.contains('calm') ? 0 : 200;
    if (delay) this.#artTimer = setTimeout(swap, delay); else swap();
  }

  /* ---------- уведомления ---------- */
  toast({ key, player, iconName, title, text, ms = TOAST }) {
    if (key) this.dismiss(key, 0);
    const el = h('div.toast', player ? Avatar(player) : icon(iconName ?? 'info'), h('div', h('div.menu-text', title), text && h('div.note.dim', text)));
    $('toasts').append(el);
    while ($('toasts').childElementCount > (this.top?.name === 'join' ? 1 : 3)) $('toasts').firstElementChild.remove(); // на экране с кодом рядом заголовок
    if (key) this.#toasts.set(key, el);
    if (ms) setTimeout(() => this.#fade(el), ms);
  }
  dismiss(key, wait = 170) { const el = this.#toasts.get(key); if (el) { this.#toasts.delete(key); if (wait) this.#fade(el); else el.remove(); } }
  hushToasts() { for (const key of [...this.#toasts.keys()]) if (key !== 'sound') this.dismiss(key); }
  #fade(el) { el.classList.add('bye'); setTimeout(() => el.remove(), 200); }

  #clock() { const now = new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }); for (const el of document.querySelectorAll('time')) if (el.textContent !== now) el.textContent = now; }
}
