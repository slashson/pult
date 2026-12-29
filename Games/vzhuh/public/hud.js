// Всё, что написано поверх картинки. Узлы создаются один раз, дальше меняется только то, что изменилось.
import { LAPS, FIELD, ITEMS, DRIFT, DRIVERS, HELP } from './numbers.js';
import { VIEWS } from './views.js';
import { TUBE } from './track.js';
import { itemIcon, signIcon, cupIcon, jamLayers, speedLines } from './icons.js';
import { driverIcon, iconReady } from './kart.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), out = t => 1 - (1 - clamp(t)) ** 3, soft = t => (t = clamp(t), t * t * (3 - 2 * t));
const sway = (time, half) => { const t = time / half % 2; return soft(t > 1 ? 2 - t : t); }; // качается от 0 до 1 и обратно, в одну сторону за half секунд
const make = (tag, name, ...kids) => { const el = document.createElement(tag); if (name) el.className = name; el.append(...kids); return el; };
const text = (el, v) => { v = String(v); if (el.v !== v) el.textContent = el.v = v; };
const show = (el, on) => { on = !!on; if (el.on !== on) { el.on = on; el.toggleAttribute('hidden', !on); } };
const flag = (el, name, on) => { on = !!on; const k = `is_${name}`; if (el[k] !== on) { el[k] = on; el.classList.toggle(name, on); } };
const style = (el, name, v) => { const k = `_${name}`; if (el[k] !== v) { el[k] = v; if (name.startsWith('--')) el.style.setProperty(name, v); else el.style[name] = v; } };
const seconds = n => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'секунда' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'секунды' : 'секунд'}`;

const INK = '#2a1445', CREAM = '#fff6e0', SUN = '#ffd02e', RED = '#ff6a5c', MINT = '#5cf0a4', SKY = '#6fdcff';
const SPARK = ['#fff6e0', '#6fdcff', '#ffa63d', '#ff6fb0'], IDS = Object.keys(ITEMS);

/* ---------- портреты ---------- */
const FACE = 384, faces = new Map();
function face(id) {
  if (faces.has(id)) return faces.get(id);
  if (id === 'car:random') { const el = any(); faces.set(id, el); return el; }
  let art; try { art = driverIcon(id, FACE); if (!art?.width) art = null; } catch { art = null; }
  if (!art) {
    const d = DRIVERS.find(x => x.id === id) ?? { name: '?', color: '#999' }, c = (art = make('canvas')).getContext('2d'); art.width = art.height = FACE;
    c.fillStyle = d.color; c.strokeStyle = INK; c.lineWidth = 20; c.beginPath(); c.arc(192, 192, 168, 0, 7); c.fill(); c.stroke();
    c.fillStyle = c.strokeStyle = INK; c.font = '800 190px Unbounded, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 24; c.lineJoin = 'round'; c.strokeText(d.name[0], 192, 202); c.fillStyle = '#fff'; c.fillText(d.name[0], 192, 202);
  }
  faces.set(id, art); return art;
}
// «Рандом»: игральный кубик с вопросами
function any() {
  const el = make('canvas'), c = el.getContext('2d'); el.width = el.height = FACE; c.lineJoin = 'round'; c.lineWidth = 16; c.strokeStyle = INK;
  const side = (pts, fill, m) => { c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.closePath(); c.fillStyle = fill; c.fill(); c.stroke(); c.save(); c.transform(...m); c.font = '900 118px Unbounded, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = INK; c.fillText('?', 0, 6); c.restore(); };
  side([[192, 60], [318, 122], [192, 184], [66, 122]], '#ffe27a', [.8, .4, -.8, .4, 192, 122]); side([[66, 122], [192, 184], [192, 336], [66, 268]], '#ff8fc0', [.85, .43, 0, 1, 129, 228]); side([[192, 184], [318, 122], [318, 268], [192, 336]], '#6fdcff', [.85, -.43, 0, 1, 255, 228]);
  return el;
}
const portrait = () => { const el = make('canvas', 'face'); el.width = el.height = FACE; return el; };
const paint = (el, id) => { if (el.id_ === id) return; el.id_ = id; const c = el.getContext('2d'); c.clearRect(0, 0, FACE, FACE); if (id) c.drawImage(face(id), 0, 0, FACE, FACE); };

// Метка игрока: номер на его цвете и имя
const badge = () => { const num = make('b', 'num'), name = make('span', 'name'), el = make('div', 'badge', num, name); return { el, num, name }; };
const sign = (b, p) => { style(b.el, '--c', p.color); text(b.num, p.number ?? ''); text(b.name, p.name); };

// Слова дебаффов: что случилось, чьим цветом
const TROUBLE = { spin: ['Закрутило!', '#ffb03a'], rain: ['Ливень!', SKY], jam: ['Варенье!', '#ff6fa8'], magnet: ['Магнит!', RED] };
// Чем сбить: с пальца и с клавиатуры. Каждому дебаффу своё движение
const RID = { spin: ['Повторите свайпами', 'Жмите 3'], rain: ['Быстро стучите справа', 'Стучите пробелом'], jam: ['Трите вбок, туда-сюда', 'Жмите 3'], magnet: ['Два касания и\u00a0свайп вверх', 'Дважды пробел, потом 3'] };
const TRICKS = { left: 'Бочка!', right: 'Бочка!', up: 'Сальто!', down: 'Кувырок!', any: 'Трюк!' };
// Две стороны только у киселя и хот-дога (tomato): касание вперёд, свайп вниз назад. Остальным хватает касания, под ним что будет
const TWO = { kisel: 1, tomato: 1 }, DOES = { pepper: 'ускорение', bee: 'в погоню', lid: 'щит', cloud: 'на первого', magnet: 'тянет вперёд', broom: 'всех смести', jam: 'всем впереди' };
// Подсказки, каждая один раз на человека. На огнях, с пальца и с клавиатуры
const TIPS = { launch: ['Касание прямо перед зелёным\u00a0— рывок', 'Пробел прямо перед зелёным\u00a0— рывок'], fly: ['Ведите палец туда, куда лететь', 'Летите! Стрелки вверх и вниз\u00a0— высота'], tube: ['Крутитесь по стенкам!'], drift: ['Держите поворот\u00a0— искры, выпрямили\u00a0— рывок'] };
const TIP = 4, SOON = 2.2, FORK = 2.5, RACES = 2; // сколько держится подсказка; за сколько секунд до полёта и трубы; за сколько до срезки; в скольких первых заездах есть знак срезки
const THREAT = { bee: 1, tomato: 1 }, LOOK = 75; // кто опасен сзади и с какого расстояния, м
const KNOWN = 3, PIPS = [0, ...DRIFT.levels], CELLS = 6; // после стольких раз подсказка сжимается

export class Hud {
  constructor({ seats, calm, keys }) {
    Object.assign(this, { seats, calm, keys }); this.time = 0; this.on_ = { intro: false, results: null, pick: null, garage: null, cups: null, tracks: null };
    this.skill = Array.from({ length: seats }, () => ({ use: 0, trick: 0, shaken: 0, rid: {}, fork: 0, launch: false, fly: false, tube: false, drift: false })); // что человек уже умеет, на всю партию
    const root = this.root = document.getElementById('hud'); root.classList.toggle('calm', !!calm); root.dataset.seats = seats;
    this.game = make('div', 'layer');
    this.views = VIEWS[seats].map(v => this.#view(v));
    this.map = new MiniMap(seats); this.game.append(...this.views.map(v => v.el));
    if (seats > 1) this.game.append(make('i', 'seam down')); if (seats > 2) this.game.append(make('i', 'seam across'));
    this.game.append(this.map.el);
    this.title = make('div', 'layer intro', make('b', 'ribbon'), make('h1', 'ink')); this.faces = Array.from({ length: FIELD }, (_, i) => { const pic = portrait(), b = badge(), el = make('div', 'racer', make('div', 'mug', pic), b.el); style(el, '--n', i); return { el, pic, b }; });
    this.lineup = make('div', 'lineup', ...this.faces.map(r => r.el)); this.veil = make('div', 'layer veil', make('i'), make('i'), make('i', '', make('u')), this.lineup);
    this.table = new Table(calm); this.choice = new Pick(keys, 'Кто за рулём?', 'heroes'); this.park = new Pick(keys, 'На чём поедете?', 'garage'); this.cup = new Cups(keys); this.road = new Roads(keys);
    root.replaceChildren(this.game, this.table.el, this.choice.el, this.park.el, this.cup.el, this.road.el, this.veil, this.title); this.#mode();
  }

  #view([x, y, w, h]) {
    const el = make('section', 'view'), { keys } = this, tag = badge(), lap = make('div', 'lap', 'Круг ', make('b')), auto = make('div', 'auto', 'Ведёт компьютер'), place = make('div', 'place ink', make('b'), make('i', '', '-е'));
    const reel = make('div', 'reel', ...[...IDS, IDS[0]].map(itemIcon)), box = make('div', 'box', reel), label = make('span', 'label');
    const aims = [make('div', 'aim tap', keys ? make('kbd', '', 'пробел') : signIcon('hold'), make('span', '', keys ? 'вперёд' : 'касание')), make('div', 'aim back', keys ? make('kbd', '', '2') : signIcon('arrow', 'down'), make('span', '', keys ? 'назад' : 'свайп вниз\u00a0— назад'))], does = make('div', 'does');
    const item = make('div', 'item', box, label, make('div', 'aims', ...aims, does));
    const lamps = make('div', 'lamps', make('i'), make('i'), make('i')), shout = make('div', 'shout', make('b', 'ink'), make('span', 'ink'));
    // Дебафф: слово и ряд шагов, в каждом стрелка, касание или «тереть». Трюк: слово, вокруг него четыре стрелки
    const cells = Array.from({ length: CELLS }, () => { const arrow = signIcon('arrow', ''), swipe = keys ? make('b', '', '3') : arrow, tap = signIcon(keys ? 'space' : 'hold'), rub = keys ? swipe : signIcon('sides'); return { el: make('div', 'cell', ...new Set([swipe, tap, rub]), signIcon('check', 'tick')), arrow, swipe, tap, rub }; });
    const quest = make('div', 'quest', make('b', 'ink'), make('div', 'cells', ...cells.map(c => c.el)), make('span', 'tip'));
    // Одна строка под предметом, всегда выше гонщика: слово, подсказка или значок трюка
    const leap = make('div', 'tip leap', keys ? make('kbd', '', '3') : signIcon('four'), make('span', '', keys ? 'трюк' : 'Трюк\u00a0— свайп')), hint = make('div', 'tip hint'), slot = make('div', 'slot', leap, hint, shout), fork = make('div', 'fork', signIcon('fork'), make('span', '', 'Срезка'));
    const alarm = make('div', 'alarm', ...[...Object.keys(THREAT), 'cloud'].map(itemIcon), make('span')), pips = [1, 2, 3].map(() => make('i', 'pip', make('u'), signIcon('star'))), drift = make('div', 'drift', ...pips);
    const gust = make('u'), draft = make('div', 'draft', signIcon('wind'), make('i', 'bar', gust));
    const jams = jamLayers(w, h), jam = make('div', 'jam', ...jams), lines = this.calm ? [] : [speedLines(5), speedLines(91)], speed = make('div', 'speed', ...lines), teach = this.#teach();
    Object.assign(el.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
    for (const [name, on] of Object.entries({ solo: w === 1, left: !x, right: x + w === 1, top: !y, bottom: y + h === 1, tall: h === 1 && w < 1, flip: x && y })) el.classList.toggle(name, !!on);
    el.append(speed, jam, make('div', 'who', tag.el, lap, auto), place, fork, item, lamps, make('div', 'under', alarm, drift, draft), quest, teach, slot);
    const view = { el, tag, lap: lap.lastChild, lapBox: lap, auto, place, digit: place.firstChild, item, reel, box, label, aims, does, lamps, shout, quest, cells, leap, hint, fork, alarm, drift, pips, draft, gust, jams, speed, lines, teach };
    this.#fresh(view); return view;
  }
  // Телефон боком: что делает левый палец, что правый
  #teach() {
    if (this.keys) return make('div', 'teach board', ...[[[make('kbd', 'arrow'), make('kbd', 'arrow back')], 'руль'], [[make('kbd', '', 'пробел')], 'предмет'], [[make('kbd', '', '2')], 'предмет назад'], [[make('kbd', '', '3')], 'трюк, толчок']].map(([k, t]) => make('div', 'way', ...k, make('b', '', t))));
    const way = (sign, turn, does, what) => make('div', 'way', signIcon(sign, turn), make('span', '', `${does}\u00a0— `, make('b', '', what)));
    return make('div', 'teach phone', make('div', 'half', make('div', 'slider', signIcon('arrow', 'left'), make('i'), signIcon('arrow', 'right')), make('span', '', 'Левый\u00a0— ', make('b', '', 'руль'))),
      make('div', 'half', way('hold', 'up', 'Правый: касание', 'предмет'), way('sides', 'up', 'Свайп вбок', 'толчок')));
  }
  #fresh(v) { Object.assign(v, { was: 0, kick: 0, roll: 0, got: 0, had: null, said: '', sub: '', tone: '', till: 0, trickTill: 0, passed: -99, tip: null, tipTill: 0, tipSeen: 0, cut: null, born: -9, wrongFor: 0, words: '', threat: null, gap: 0, wiped: 3, jamEnd: -9, wind: 0, taught: false, warm: 4 }); }

  race({ track, index, people }) {
    this.views.forEach(v => this.#fresh(v)); this.track = track; this.lit = 0; this.goAt = null; this.first = !index; this.index = index; this.cuts = (track.lanes ?? []).slice(1); this.map.track(track);
    this.views.forEach((v, i) => people?.[i] && sign(v.tag, people[i])); this.#mode();
  }
  // Что видно на закрытой шторке: название следующей трассы и кто на ней едет, с первого ряда старта
  name({ name, index = 0, count = 1, cup, racers = [] }) {
    this.faces.forEach((r, i) => { const p = racers[i]; show(r.el, p); if (!p) return; paint(r.pic, p.driver); sign(r.b, p); style(r.el, '--c', p.color); flag(r.el, 'human', p.human); }); show(this.lineup, racers.length);
    const kind = cup?.name ?? cup; text(this.title.children[0], count > 1 ? `${kind ? `${kind}. ` : ''}Заезд ${index + 1} из ${count}` : kind ?? ''); text(this.title.children[1], name);
    style(this.title.children[1], 'fontSize', `${Math.min(17, 200 / name.length)}rem`);
  }
  // Шторка между трассами: за ней собирается новый мир. Полосы ведёт сам браузер, поэтому они едут, даже пока игра занята
  curtain(on) { const { veil } = this, { classList } = veil; if (on) { show(this.lineup, false); classList.remove('open'); void veil.offsetWidth; } classList.toggle('shut', on); classList.toggle('open', !on); }
  intro(on) { this.on_.intro = !!on; this.#mode(); }
  results(data) { this.on_.results = data; if (data) this.table.set(data); else this.table.clear(); this.#mode(); }
  pick(data) { this.on_.pick = data; if (data) this.choice.set(data); this.#mode(); }
  garage(data) { this.on_.garage = data; if (data) this.park.set(data); this.#mode(); } // машины: то же, что pick
  cups(data) { this.on_.cups = data; if (data) this.cup.set(data); this.#mode(); }
  tracks(data) { this.on_.tracks = data; if (data) this.road.set(data); this.#mode(); } // одна трасса на выбор
  #mode() {
    const { pick, garage, cups, tracks, results, intro } = this.on_, menu = pick || garage || cups || tracks;
    show(this.road.el, tracks); show(this.cup.el, cups); show(this.choice.el, pick && !cups); show(this.park.el, garage && !pick && !cups); show(this.table.el, results && !menu); show(this.title, intro && !results && !menu); show(this.game, this.track && !intro && !results && !menu);
  }

  say(i, words, tone = CREAM, time = 1.2, sub = '') { const v = this.views[i]; if (v) Object.assign(v, { said: words, tone, sub, till: this.time + time }); }
  on(e, race) {
    const { type, i } = e;
    if (type === 'light') this.lit = 4 - e.n;
    if (type === 'go') { this.goAt = this.time; this.lit = 4; this.views.forEach((v, n) => { if (v.tip === 'launch') v.tipTill = 0; this.say(n, 'Вжух!', SUN, .9); }); }
    if ((type === 'hit' || type === 'jam') && e.by !== i && e.by >= 0) this.say(e.by, 'Попадание!', MINT, 1);
    if (type === 'end') race?.karts.forEach((k, n) => { if (this.views[n] && k.finished === null) this.say(n, 'Время вышло!', RED, 4, `${k.place}-е место`); });
    const v = this.views[i], can = this.skill[i]; if (!v) return;
    if (type === 'launch') { can.launch = true; this.say(i, 'Рывок!', SPARK[2], 1); }
    if (type === 'early') this.say(i, 'Рано!', RED, 1.1);
    // Рывки, поток и обгоны видно и слышно и так: слова только о том, чего не увидеть
    if (type === 'boost' && e.why === 'drift') can.drift = true;
    if (type === 'fork') { can.fork++; this.say(i, 'Срезка!', SUN, .8); }
    if (type === 'ring' && !race?.karts[i].item) this.say(i, e.n > 1 ? `Кольцо ×${e.n}` : 'Кольцо!', SUN, .7);
    if (type === 'block') this.say(i, 'Крышка спасла!', SKY, 1.2);
    if (type === 'shoved') this.say(i, 'Толкнули!', RED, .9);
    if (type === 'shaken') { can.shaken++; can.rid[e.why] = (can.rid[e.why] ?? 0) + 1; if (can.shaken <= KNOWN) this.say(i, 'Чисто!', MINT, .7); }
    if (type === 'trick') { can.trick++; this.say(i, TRICKS[e.dir] ?? TRICKS.any, SUN, .75, e.n > 1 ? `×${e.n}` : ''); v.trickTill = v.till; }
    if (type === 'use') can.use++;
    if (type === 'step') { const cell = v.cells[v.quest.is_lone ? 0 : e.n - 1]; if (cell) cell.hit = this.time; }
    if (type === 'lap' && e.lap === LAPS) this.say(i, 'Последний круг!', SUN, 2.2);
    // Вышел вперёд: только когда больше сказать нечего, и не подряд
    if (type === 'place' && e.place === 1 && e.was > 1 && race?.phase === 'race' && race.time > 4 && this.time > v.till && this.time - v.passed > 15) { v.passed = this.time; this.say(i, 'Впереди всех!', MINT, .9); }
  }

  update(race, people, dt) {
    this.time += dt; const { pick, garage, cups, tracks, results, intro } = this.on_;
    if (pick || garage || cups || tracks) return;
    if (results) return this.table.step(dt, people);
    if (intro || !race || !this.track) return;
    this.views.forEach((v, i) => this.#step(v, race.karts[i], people[i], race, dt, i)); this.map.step(race, people, dt);
  }

  #step(v, k, p, race, dt, i) {
    const done = k.finished !== null && k.finished !== undefined, lights = race.phase === 'lights', gone = p.away || k.gone, { calm, time } = this, can = this.skill[i];
    sign(v.tag, p); flag(v.el, 'away', gone); show(v.auto, k.gone && !done); text(v.lap, `${clamp(k.lap, 1, LAPS)}/${LAPS}`); flag(v.lapBox, 'last', k.lap >= LAPS);
    // Место: при смене подпрыгивает, вверх сильнее
    if (v.was && v.was !== k.place) { v.kick = 1; v.up = k.place < v.was; } v.was = k.place; v.kick *= Math.exp(-dt / .16); if (v.kick < .01) v.kick = 0;
    text(v.digit, k.place); style(v.place, '--tone', [SUN, '#e9f0ff', '#ffab5e'][k.place - 1] ?? CREAM); show(v.place, !done);
    style(v.place, 'transform', `rotate(-5deg)${v.kick && !calm ? ` translateY(${(v.kick * (v.up ? -2.4 : 1.2)).toFixed(2)}rem) scale(${(1 + v.kick * (v.up ? .45 : .2)).toFixed(3)})` : ''}`);
    // Как управлять: первый заезд, огни и начало дороги. С первым предметом, трюком или бедой уступает место им
    if (k.item || k.shake || k.leap || race.time > 6 || done) v.taught = true;
    const teach = this.first && !v.taught && !gone; show(v.teach, teach); flag(v.el, 'teaching', teach && race.time <= 1); if (teach) style(v.teach, 'transform', `translateY(calc(var(--low) * ${(1 - out((race.time - 1) / .25)).toFixed(3)}))`); show(v.tag.el.parentNode, !(teach && race.time > 1));
    // Беда важнее всего, в полёте предмет тоже ждёт: свайпы сейчас не про него
    const shake = !done && !gone && k.shake || null, leap = !done && !gone && !shake && !!k.leap && !!k.air && !k.fly && time >= v.trickTill;
    this.#shake(v, shake, can); flag(v.leap, 'known', can.trick >= KNOWN); flag(v.el, 'busy', shake);
    this.#fork(v, k, done || gone || race.phase !== 'race', can);
    this.#jam(v, k, shake, done, dt);
    // Огни стоят там же, где потом предмет, и не занимают середину: там 3-2-1 от лаунчера
    show(v.lamps, lights || this.goAt !== null && time - this.goAt < .9); if (v.lamps.on) [...v.lamps.children].forEach((l, n) => { flag(l, 'red', this.lit > n && this.lit < 4); flag(l, 'go', this.lit === 4); });
    show(v.item, !v.lamps.on && !done && !teach && !shake); this.#item(v, k, dt, !lights && !done, can);
    // Строка под предметом одна на всех: финиш важнее всего, потом «Не туда!», подсказка, событие, трюк. Рядом со стрелками дебаффа её нет
    v.wrongFor = k.wrong ? v.wrongFor + dt : 0;
    const wrong = v.wrongFor > .35, full = teach && race.time <= 1, tip = this.#tip(v, k, race, can, dt, done || gone || shake || wrong || full, teach);
    const [words, tone, sub] = done ? ['Финиш!', SUN, `${k.place}-е место`] : shake || full ? ['', v.tone, ''] : wrong ? ['Не туда!', RED, ''] : tip ? ['', v.tone, ''] : time < v.till ? [v.said, v.tone, v.sub] : ['', v.tone, ''];
    // Больше сказать нечего: кто не рулит, тому напомнить руль, кто едет последним, тому сколько осталось
    const nudge = done || gone || shake || full || words || tip || race.phase !== 'race' ? '' : k.idle > HELP.sleep + 1 && !k.fly ? this.keys ? 'Рулите стрелками' : 'Рулите: левый палец вбок' : race.rest !== null && race.rest !== undefined ? `До конца заезда ${seconds(Math.ceil(race.rest))}` : '', line = tip || nudge;
    const key = words + sub; if (key !== v.words) { v.words = key; v.born = time; if (words) { text(v.shout.firstChild, words); style(v.shout, '--tone', tone); flag(v.shout, 'long', words.length > 11); } }
    show(v.hint, line); if (line) text(v.hint, line); show(v.leap, leap && !words && !line);
    flag(v.el, 'aloft', !done && k.air && (k.fly ? line || !k.item && !(k.roulette > 0) : k.leap)); // в воздухе гонщик выше: строка встаёт на место предмета
    flag(v.el, 'talk', words || line || leap); // сбоку от предмета тогда ничего нет
    show(v.shout, words); show(v.shout.lastChild, sub); flag(v.shout, 'done', done); if (sub) text(v.shout.lastChild, sub);
    if (words) {
      const t = out((time - v.born) / .18), hold = done || words === 'Не туда!' ? 1 : clamp((v.till - time) * 6);
      style(v.shout, 'opacity', (t * hold).toFixed(2)); style(v.shout, 'transform', calm ? 'none' : `scale(${(1.25 - .25 * t).toFixed(3)}) rotate(-2deg)`);
    }
    this.#low(v, k, race, i, done || lights || gone); this.#wind(v, k, dt, done); if (v.warm) v.warm--; // первые кадры, ещё на огнях, варенье и полосы лежат почти невидимые: иначе видеокарта брала бы их картинки посреди заезда
  }
  // Подсказки: по одной, каждая один раз. Засчитываем, только если её успели прочесть
  #tip(v, k, race, can, dt, off, teach) {
    const { time, track, keys } = this, soon = q => track.wrap(q.s - k.s) < Math.max(k.v, 12) * SOON;
    if (v.tip && time >= v.tipTill) { can[v.tip] ||= v.tipSeen > 1.4; v.tip = null; }
    if (off) return ''; if (!v.tip) {
      const kind = race.phase === 'lights' ? this.index === 1 && !can.launch && 'launch' : race.phase !== 'race' ? null : !can.fly && (k.fly || !k.lane && track.skies?.some(soon)) ? 'fly'
        : !can.tube && !k.lane && track.tubes?.some(q => q.fold === 1 && soon(q)) ? 'tube' : !can.drift && !teach && k.drift && !k.air && 'drift';
      if (!kind) return ''; v.tip = kind; v.tipTill = time + TIP; v.tipSeen = 0;
    }
    v.tipSeen += dt; return TIPS[v.tip][keys ? 1 : 0] ?? TIPS[v.tip][0];
  }
  // Знак срезки у того края, куда она уходит. Раз показался, стоит до самой развилки, а не мигает на границе
  #fork(v, k, off, can) {
    let cut = null; if (!off && this.index < RACES && !k.lane && !k.wrong) for (const b of this.cuts) { const g = this.track.apart(b.s, k.s); if (g > -10 && g < (v.cut === b ? 200 : Math.max(k.v, 16) * FORK)) { cut = b; break; } }
    v.cut = cut; show(v.fork, cut); if (cut) { flag(v.fork, 'l', cut.from < 0); show(v.fork.lastChild, can.fork < KNOWN); }
  }
  // Шаги дебаффа. Дышат, стучат, ходят вбок и подскакивают они от нас, а не от animation в css: на её старте и в конце браузер опаздывал с кадром
  #shake(v, shake, can) {
    show(v.quest, shake); if (!shake) return;
    const [word, tone] = TROUBLE[shake.why] ?? ['Стряхните!', SUN], { need, done } = shake; text(v.quest.firstChild, word); style(v.quest, '--tone', tone); text(v.quest.lastChild, (RID[shake.why] ?? RID.spin)[this.keys ? 1 : 0]); show(v.quest.lastChild, this.keys || (can.rid[shake.why] ?? 0) < KNOWN); flag(v.quest, 'many', need.length > 4 && shake.why !== 'rain');
    const lone = shake.why === 'jam' || shake.why === 'rain'; flag(v.quest, 'lone', lone); show(v.quest.firstChild, !lone); if (lone) show(v.quest.lastChild, false); // варенье и туча: ни слов, ни счёта, одна иконка дёргается, пока не сотрут или не разгонят
    v.cells.forEach((c, n) => {
      const seen = n < (lone ? 1 : need.length); show(c.el, seen); if (!seen) return; if (c.dir !== need[n]) { const now = c.dir = need[n], on = c[now] ?? c.swipe; for (const el of [c.swipe, c.tap, c.rub]) show(el, el === on); if (on === c.arrow) c.arrow.setAttribute('class', `sign ${now}`); }
      const past = !lone && n < done, now = lone || n === done, tap = c.dir === 'tap', { calm, time } = this, rub = now && !calm && c.dir === 'rub', go = half => sway(time, half); flag(c.el, 'done', past); flag(c.el, 'now', now);
      const size = past ? .78 : !now ? 1 : calm ? 1.22 : rub ? 1.18 : lone && tap ? 1.3 - .35 * go(.2) : 1.22 - .1 * go(tap ? .2 : .4), jump = calm ? 0 : .5 * clamp(1 - (time - (c.hit ?? -9)) / .22) ** 1.7;
      style(c.el, 'transform', `${rub ? `translateX(${(go(.28) * 1.8 - .9).toFixed(2)}rem) ` : ''}scale(${(size * (1 + jump)).toFixed(3)})`);
    });
  }
  // Варенье: каждая треть сбитых стрелок уносит свой слой, время вышло — сползает остальное
  #jam(v, k, shake, done, dt) {
    const on = k.jam > 0 && !done; if (on) { v.jamEnd = this.time; if (shake?.why === 'jam') v.wiped = Math.floor(shake.done / shake.need.length * 3 + .01); else if (v.wiped === 3) v.wiped = 0; } else v.wiped = 3;
    const seen = on || this.time - v.jamEnd < .6;
    v.jams.forEach((l, n) => {
      if (!seen) { l.come = l.gone = 0; style(l, 'opacity', v.warm ? '.01' : '0'); return; } // come и gone: сколько секунд слой шлёпается и сползает. Чистое стекло не прячем, а делаем прозрачным: слой остаётся у видеокарты готовым
      if (n < v.wiped) l.gone += dt; else { if (l.gone) l.come = l.gone = 0; l.come += dt; }
      const t = clamp(l.gone / .55), a = this.calm ? 1 - soft(l.gone / .4) : 1 - (1 - clamp(l.come / .2)) ** 1.7;
      style(l, 'opacity', a.toFixed(2)); if (!this.calm) style(l, 'transform', `translateY(${(96 * t * t * (.8 + .2 * t ** 8)).toFixed(1)}%) scale(${(.5 + .5 * a).toFixed(3)})`);
    });
  }
  // Снизу одно из трёх: опасность сзади, искры заноса, попутный поток
  #low(v, k, race, i, off) {
    // На срезке s бежит быстрее метров, а в трубе d идёт по кругу
    let threat = null, gap = LOOK, cloud = false; const lane = k.lane ?? 0, cut = lane && this.track.lanes?.[lane], rate = cut ? cut.len / cut.own : 1, round = !lane && this.track.tube?.(k.s) > .9 ? 2 * Math.PI * TUBE : 0, aside = t => { const g = t.d - k.d; return round ? g - Math.round(g / round) * round : g; };
    if (!off) for (const t of race.things) {
      if (t.kind === 'cloud') { if (t.target === i && !(k.wet > 0)) cloud = true; continue; }
      if (!THREAT[t.kind] || t.owner === i || t.kind === 'bee' && t.target !== i || t.kind === 'tomato' && ((t.lane ?? 0) !== lane || Math.abs(aside(t)) > 5)) continue;
      const far = this.track.wrap(k.s - t.s) / ((t.lane ?? 0) === lane ? rate : 1); if (far < gap) { gap = far; threat = t; }
    }
    const same = threat && v.threat === threat; if (same ? gap > v.gap + .01 : v.leaving || !v.threat) v.leaving = true; else if (!same || gap < v.gap - .01) v.leaving = false; v.threat = threat; v.gap = gap; // отстаёт: уже не страшно. Новая сначала один кадр молчит: иначе та, что улетает прочь, успевала мигнуть
    if (v.leaving) threat = null;
    const kind = threat?.kind ?? (cloud ? 'cloud' : null), drift = !off && !kind && !!k.drift, draft = !off && !kind && !drift && k.draft > .12; show(v.alarm, kind); show(v.drift, drift); show(v.draft, draft);
    if (kind) {
      if (v.kind !== kind) { v.kind = kind; [...Object.keys(THREAT), 'cloud'].forEach((id, n) => show(v.alarm.children[n], id === kind)); }
      text(v.alarm.lastChild, threat ? `${Math.max(5, Math.ceil(gap / 5) * 5)} м` : 'Туча!'); const close = !!threat && gap < 25; if (close !== v.close) { v.close = close; v.near = this.time; } flag(v.alarm, 'close', close);
      style(v.alarm, 'transform', close && !this.calm ? `scale(${(1 + .1 * sway(this.time - v.near, .4)).toFixed(3)})` : '');
    }
    if (drift) v.pips.forEach((e, n) => { const part = clamp((k.charge - PIPS[n]) / (PIPS[n + 1] - PIPS[n])); style(e.firstChild, 'width', `${Math.round(part * 20) * 5}%`); flag(e, 'lit', k.level > n); style(e, '--c', SPARK[n + 1]); });
    if (draft) style(v.gust, 'width', `${Math.round(clamp(k.draft) * 25) * 4}%`);
  }
  // Полосы скорости: два слоя по очереди разбегаются от середины
  #wind(v, k, dt, done) {
    if (this.calm) return; const want = done ? 0 : k.boost > 0 ? .5 : k.draft > .4 ? (k.draft - .4) * .5 : 0; v.wind += (want - v.wind) * (1 - Math.exp(-dt / .12)); if (v.wind < .02 && !want) v.wind = 0; show(v.speed, v.wind || v.warm);
    if (v.wind || v.warm) v.lines.forEach((l, n) => { const t = (this.time * 1.9 + n / 2) % 1; style(l, 'opacity', v.wind ? (v.wind * Math.sin(t * Math.PI)).toFixed(2) : '.01'); style(l, 'transform', `scale(${(1 + t * .5).toFixed(3)})`); });
  }
  // Рулетка: лента иконок едет сверху вниз и встаёт на том, что выпало
  #item(v, k, dt, on, can) {
    if (!on) return; const spin = k.roulette > 0 && !k.item;
    flag(v.item, 'spin', spin); flag(v.item, 'full', k.item); flag(v.item, 'none', !k.item && !spin); show(v.label, k.item);
    if (k.item !== v.had) {
      v.had = k.item;
      if (k.item) { v.roll = IDS.indexOf(k.item); v.got = 1; text(v.label, ITEMS[k.item].name); const two = TWO[k.item]; show(v.aims[1], two); if (this.keys) show(v.aims[0].lastChild, two); else text(v.aims[0].lastChild, two ? 'касание\u00a0— вперёд' : 'касание'); show(v.does, !two); }
    }
    if (k.item) text(v.does, k.item === 'jam' && k.place === 1 ? 'тому, кто сзади' : DOES[k.item] ?? '');
    flag(v.item, 'known', can.use >= KNOWN);
    if (spin) v.roll = (v.roll + dt * (this.calm ? 3 : 9 + 9 * clamp(k.roulette))) % IDS.length;
    v.got *= Math.exp(-dt / .13); if (v.got < .01) v.got = 0;
    const at = spin && !this.calm ? IDS.length - v.roll : Math.floor(v.roll) % IDS.length;
    if (k.item || spin) style(v.reel, 'transform', `translateY(${(-at * 100 / (IDS.length + 1)).toFixed(2)}%)`);
    style(v.box, 'transform', this.calm ? '' : v.got ? `scale(${(1 + v.got * .4).toFixed(3)}) rotate(${(v.got * -9).toFixed(1)}deg)` : spin ? `rotate(${(Math.sin(this.time * 17) * 4).toFixed(1)}deg)` : '');
  }
}

/* ---------- карта трассы ---------- */
// Главная дорога кремовая, срезки тоньше и жёлтые, труба розовая с рёбрами, полёт голубым пунктиром: дороги там нет
const DISC = { 1: 32, 2: 29, 4: 28 };
class MiniMap {
  constructor(seats) {
    this.seats = seats; this.panel = seats === 3; this.back = make('canvas'); this.dots = make('canvas'); this.pic = make('div', 'pic', this.back, this.dots);
    this.el = make('div', this.panel ? 'map panel' : 'map disc', this.pic); this.at = {}; this.size = '';
    if (!this.panel) this.el.style.setProperty('--d', `${DISC[seats]}rem`);
    else {
      this.rows = Array.from({ length: FIELD }, () => { const rank = make('b', 'rank'), b = badge(), el = make('div', 'line', rank, b.el); return { el, rank, b, y: null }; });
      this.el.append(make('div', 'list', ...this.rows.map(r => r.el)));
    }
  }
  track(track) { this.road = track; this.size = ''; if (this.rows) for (const r of this.rows) r.y = null; }
  #fit() {
    const W = innerWidth, H = innerHeight, k = Math.min(2, devicePixelRatio || 1), size = `${W}×${H}×${k}`; if (size === this.size) return; this.size = size;
    const rem = this.rem = Math.min(W / 192, H / 108) * k, d = DISC[this.seats], w = this.panel ? W * k / 2 - 52 * rem : d * rem, h = this.panel ? H * k / 2 - 9 * rem : d * rem, { road } = this, { x, z, count, length, skies = [], tubes = [] } = road, cuts = (road.lanes ?? []).slice(1), all = [{ x, z }, ...cuts];
    for (const c of [this.back, this.dots]) { c.width = Math.round(w); c.height = Math.round(h); }
    let [l, r, t, b] = [Infinity, -Infinity, Infinity, -Infinity]; for (const q of all) for (let i = 0; i < q.x.length; i++) { l = Math.min(l, q.x[i]); r = Math.max(r, q.x[i]); t = Math.min(t, q.z[i]); b = Math.max(b, q.z[i]); }
    const cx = (l + r) / 2, cz = (t + b) / 2, pad = 3.1 * rem; let far = 0; for (const q of all) for (let i = 0; i < q.x.length; i++) far = Math.max(far, Math.hypot(q.x[i] - cx, q.z[i] - cz));
    const s = this.panel ? Math.min((w - pad * 2) / (r - l), (h - pad * 2) / (b - t)) : (w / 2 - pad) / far;
    this.to = p => [(p.x - cx) * s + w / 2, (p.z - cz) * s + h / 2];
    const c = this.back.getContext('2d'); const wide = this.panel ? 2.6 : 1.9, o = {};
    const line = (list, color, size, cap = 'round', dash = []) => { // куски дороги [откуда, длина, полоса]
      c.strokeStyle = color; c.lineWidth = size * rem; c.lineCap = cap; c.lineJoin = 'round'; c.setLineDash(dash.map(v => v * rem));
      for (const [from, len, lane] of list) { const n = Math.max(2, Math.ceil(len / 3)); c.beginPath(); for (let j = 0; j <= n; j++) c.lineTo(...this.to(road.at(from + len * j / n, o, lane))); c.stroke(); } c.setLineDash([]);
    };
    const fly = [...skies].sort((a, b) => a.s - b.s), main = fly.length ? fly.map((q, i) => { const from = q.s + q.len; return [from, road.wrap((fly[i + 1] ?? fly[0]).s - from), 0]; }) : [[0, length, 0]], pipe = tubes.map(q => [q.s, q.len, 0]), air = fly.map(q => [q.s, q.len, 0]), side = cuts.map(b => [b.s, b.len, b.i]);
    line(side, INK, wide * .5 + 1); line(main, INK, wide + 1.1); line(side, SUN, wide * .5); line(main, CREAM, wide);
    line(pipe, INK, wide + 1.9, 'butt'); line(pipe, '#ff8fc0', wide + .9, 'butt'); line(pipe, INK, wide + .9, 'butt', [.35, 1.15]);
    line(air, INK, wide * .62 + .9, 'round', [0, wide * 1.45]); line(air, SKY, wide * .62, 'round', [0, wide * 1.45]);
    const [sx, sy] = this.to(this.road.at(0)), a = this.road.at(0).a, g = wide * .55 * rem; // черта старта
    c.lineCap = 'butt'; c.lineWidth = .9 * rem; c.strokeStyle = '#ff4f7a'; c.beginPath(); c.moveTo(sx - Math.cos(a) * g, sy - Math.sin(a) * g); c.lineTo(sx + Math.cos(a) * g, sy + Math.sin(a) * g); c.stroke();
  }
  step(race, people, dt) {
    this.#fit(); const { rem } = this, c = this.dots.getContext('2d'); c.clearRect(0, 0, this.dots.width, this.dots.height);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${2.8 * rem}px Unbounded`; c.strokeStyle = INK;
    for (const human of [false, true]) for (let i = race.karts.length - 1; i >= 0; i--) {
      const k = race.karts[i], p = people[i]; if (!!k.human !== human) continue;
      const [x, y] = this.to(this.road.place(k.s, k.d, 0, this.at, k.lane ?? 0)); c.beginPath(); c.arc(x, y, (human ? 2.15 : 1.15) * rem, 0, 7); c.fillStyle = p.color; c.fill(); c.lineWidth = .5 * rem; c.stroke();
      if (human) { c.fillStyle = '#07080b'; c.fillText(p.number, x, y + .15 * rem); }
    }
    if (this.rows) race.karts.forEach((k, i) => {
      const r = this.rows[i], want = k.place - 1; if (!r) return; r.y = r.y === null ? want : r.y + (want - r.y) * (1 - Math.exp(-dt / .12)); if (Math.abs(want - r.y) < .005) r.y = want;
      style(r.el, 'transform', `translateY(${(r.y * 100).toFixed(1)}%)`); text(r.rank, k.place); sign(r.b, people[i]); flag(r.el, 'human', k.human); flag(r.el, 'away', people[i].away);
    });
  }
}

/* ---------- таблица ---------- */
const COUNT = 1.3, MOVE = 2.1, SLIDE = .9; // когда прибавляются очки, когда строки едут по местам, сколько едут
class Table {
  constructor(calm) {
    this.calm = calm; this.head = make('h2', 'ink');
    this.rows = Array.from({ length: FIELD }, () => {
      const rank = make('b', 'rank'), pic = portrait(), b = badge(), gain = make('b', 'gain'), sum = make('b', 'sum');
      return { rank, pic, b, gain, sum, el: make('div', 'row', rank, pic, b.el, gain, sum) };
    });
    // Награждение: тройка подписана под своими картами на пьедестале (он в самой сцене), остальные строкой ниже
    this.champ = make('b', 'ink champ'); this.fin = make('div', 'fin');
    this.steps = Array.from({ length: FIELD }, (_, n) => {
      const rank = make('b', 'rank', String(n + 1)), pic = portrait(), b = badge(), sum = make('b', 'sum');
      return { pic, b, sum, el: make('div', n < 3 ? `step s${n + 1}` : 'step low', rank, pic, b.el, sum) };
    });
    const [one, two, three, ...rest] = this.steps.map(s => s.el); this.fin.append(make('div', 'top', three, one, two), make('div', 'rest', ...rest));
    this.sheet = make('div', 'sheet', make('div', 'cap', make('span', '', 'За заезд'), make('span', '', 'Всего')), make('div', 'rows', ...this.rows.map(r => r.el)));
    this.el = make('div', 'layer table', this.head, this.champ, this.sheet, this.fin);
  }
  clear() { this.key = ''; }
  set({ rows, title, last }) {
    this.data = rows; text(this.head, title); flag(this.el, 'last', last); show(this.champ, last); show(this.fin, last); show(this.sheet, !last);
    const key = `${title}|${rows.map(r => `${r.driver}:${r.place}:${r.total}`)}`; if (key !== this.key) { this.key = key; this.t = 0; }
    const order = rows.map((r, i) => i).sort((a, b) => rows[b].total - rows[a].total || rows[a].place - rows[b].place); this.goal = []; order.forEach((i, n) => { this.goal[i] = n; });
    this.top = order; if (last && order.length) text(this.champ, `Победа: ${rows[order[0]].name}`); this.step(0);
  }
  step(dt) {
    const { data, t: was, calm } = this; if (!data) return; const t = this.t = was + dt, k = soft((t - COUNT) / .7), m = soft((t - MOVE) / SLIDE);
    if (this.fin.on) return this.steps.forEach((s, n) => {
      const d = data[this.top[n]]; show(s.el, d); if (!d) return;
      const a = out((t - (n < 3 ? .3 + .35 * (2 - n) : 1.3)) / .45); paint(s.pic, d.driver); sign(s.b, d); flag(s.el, 'human', d.human); text(s.sum, d.total); style(s.el, '--c', d.color);
      style(s.el, 'opacity', a.toFixed(2)); style(s.el, 'transform', calm ? '' : `translateY(${((1 - a) * 5).toFixed(2)}rem)`);
    });
    this.rows.forEach((r, i) => {
      const d = data[i]; show(r.el, d); if (!d) return; const from = d.place - 1, to = this.goal[i], y = calm ? m < .5 ? from : to : from + (to - from) * m;
      sign(r.b, d); style(r.el, '--c', d.color); flag(r.el, 'human', d.human); paint(r.pic, d.driver); text(r.rank, m < .5 ? d.place : to + 1); flag(r.el, 'gold', m >= .5 && !to);
      text(r.gain, `+${d.gain}`); text(r.sum, Math.round(d.total - d.gain * (1 - k))); style(r.el, 'zIndex', to < from ? 2 : 1);
      style(r.el, 'transform', `translateY(${(y * 100).toFixed(2)}%)`); style(r.el, 'opacity', (calm && from !== to ? Math.abs(m * 2 - 1) : 1).toFixed(2));
    });
  }
}

/* ---------- выбор кубка, гонщика и машины ---------- */
const clock = (el, left) => { show(el, Number.isFinite(left)); text(el, seconds(Math.max(0, Math.ceil(left ?? 0)))); };
const CUP = { home: '#ffc42c', far: '#6fdcff', any: '#ff8fc0', one: '#8fe86a' };
class Cups {
  constructor(keys) {
    this.clock = make('b', 'clock'); this.who = badge(); this.by = make('div', 'by', 'Выбирает', this.who.el); this.row = make('div', 'cups'); this.cards = [];
    this.el = make('div', 'layer pick', make('header', '', make('h2', 'ink', 'Выберите кубок'), this.clock, this.by), this.row, make('div', 'tip', keys ? 'Стрелки листают, пробел выбирает' : 'Листайте свайпом, касание выбирает'));
  }
  set({ cups, at, left, who }) {
    while (this.cards.length < cups.length) {
      const c = cups[this.cards.length], id = CUP[c.id] ? c.id : c.tracks ? ['home', 'far'][this.cards.length % 2] : 'any', name = make('span', 'title'), list = make('div', 'tracks'), el = make('div', 'cup', cupIcon(id, CUP[id]), name, list);
      el.style.setProperty('--d', CUP[id]); this.cards.push({ el, name, list }); this.row.append(el);
    }
    this.cards.forEach((c, i) => {
      const d = cups[i]; show(c.el, d); if (!d) return; text(c.name, d.name); flag(c.el, 'at', i === at); const key = d.tracks?.join('|') ?? '';
      if (c.key !== key) { c.key = key; c.list.replaceChildren(...(d.tracks ? d.tracks.map((t, n) => make('div', '', make('b', '', String(n + 1)), t)) : [make('p', '', d.text ?? 'Четыре трассы наугад')])); }
    });
    clock(this.clock, left); show(this.by, who); if (who) sign(this.who, typeof who === 'string' ? { name: who, color: 'transparent' } : who);
  }
}
// Выбор одной трассы: карточка с её рисунком сверху, два ряда, последняя карточка выход. Рисунок берём из точек трассы, поэтому новая появится сама
const shape = ({ points }) => {
  const n = points.length, xs = points.map(p => p[0]), zs = points.map(p => p[1]), l = Math.min(...xs), t = Math.min(...zs), w = Math.max(...xs) - l, h = Math.max(...zs) - t, k = 78 / Math.max(w, h);
  const q = points.map(([x, z]) => [50 + (x - l - w / 2) * k, 50 + (z - t - h / 2) * k]), mid = i => q[i % n].map((v, j) => ((v + q[(i + 1) % n][j]) / 2).toFixed(1)).join(' ');
  const d = `M${mid(0)}${q.map((_, i) => `Q${q[(i + 1) % n].map(v => v.toFixed(1)).join(' ')} ${mid(i + 1)}`).join('')}Z`, [x, y] = q[0];
  return `<svg class="plan" viewBox="0 0 100 100" fill="none" stroke-linejoin="round"><path d="${d}" stroke="${INK}" stroke-width="11"/><path d="${d}" stroke="${CREAM}" stroke-width="6"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="#ff4f7a" stroke="${INK}" stroke-width="2.5"/></svg>`;
};
class Roads {
  constructor(keys) {
    this.clock = make('b', 'clock'); this.head = make('h2', 'ink'); this.grid = make('div', 'cards'); this.cards = [];
    this.el = make('div', 'layer pick roads', make('header', '', this.head, this.clock), this.grid, make('div', 'tip', keys ? 'Стрелки листают, пробел выбирает' : 'Листайте свайпом, касание выбирает'));
  }
  set({ tracks, exit, again, at, left }) {
    if (!this.cards.length) {
      style(this.grid, '--wide', Math.ceil((tracks.length + 1) / 2));
      this.cards = [...tracks, null].map((t, i) => {
        const pic = make('div', 'art'), name = make('span', 'title', t?.name ?? ''), tag = make('b', 'again', 'Ещё раз'), el = make('div', t ? 'card' : 'card out', make('div', 'in', pic, name), tag);
        if (t) pic.innerHTML = shape(t); else pic.append(signIcon('arrow', 'left')); el.style.setProperty('--d', t ? `hsl(${i * 137 % 360} 85% 68%)` : '#cdbfe8'); this.grid.append(el); return { el, name, tag, id: t?.id };
      });
    }
    text(this.head, again ? 'Куда теперь?' : 'Выберите трассу'); text(this.cards.at(-1).name, exit);
    this.cards.forEach((c, i) => { flag(c.el, 'taken', i === at); style(c.el, '--frame', i === at ? 'var(--sun)' : 'var(--ink)'); show(c.tag, again && c.id === again); }); clock(this.clock, left);
  }
}
class Pick {
  constructor(keys, title, kind = '') {
    this.clock = make('b', 'clock'); this.grid = make('div', 'cards'); this.cards = []; this.crew = make('div', 'crew'); this.list = [];
    this.el = make('div', `layer pick ${kind}`, make('header', '', make('h2', 'ink', title), this.clock), this.grid, this.crew, make('div', 'tip', keys ? 'Стрелки листают, пробел выбирает' : 'Листайте свайпом, касание выбирает'));
  }
  set({ drivers, seats, left }) {
    while (this.cards.length < drivers.length) {
      const pic = portrait(), name = make('span', 'title'), who = make('div', 'nums'), el = make('div', 'card', make('div', 'in', pic, name), who); this.cards.push({ el, pic, name, who, nums: [] }); this.grid.append(el);
    }
    let fresh = 1; // новый портрет снимается десятки миллисекунд, поэтому за кадр один: карточки заполняются по очереди
    this.cards.forEach((c, i) => {
      const d = drivers[i], who = d ? seats.filter(p => p.at === i) : []; show(c.el, d); if (!d) return;
      if (c.pic.id_ !== d.id && (iconReady(d.id) || fresh-- > 0)) paint(c.pic, d.id); text(c.name, d.name); flag(c.el, 'long', d.name.length > 13); style(c.el, '--d', d.color); flag(c.el, 'taken', who.length); flag(c.el, 'ready', who.length && who.every(p => p.ready));
      // Рамка поровну у всех, кто здесь стоит
      style(c.el, '--frame', who.length ? `linear-gradient(115deg, ${who.map((p, n) => `${p.color} ${n * 100 / who.length}% ${(n + 1) * 100 / who.length}%`).join(', ')})` : 'var(--ink)');
      while (c.nums.length < who.length) { const num = make('b'), el = make('div', 'pin', num, signIcon('check', 'tick')); c.nums.push({ el, num }); c.who.append(el); }
      c.nums.forEach((e, n) => { const p = who[n]; show(e.el, p); if (p) { text(e.num, p.number); style(e.el, '--c', p.color); flag(e.el, 'ready', p.ready); } });
    });
    while (this.list.length < seats.length) { const b = badge(), el = make('div', 'mate', b.el, signIcon('check', 'tick')); this.list.push({ b, el }); this.crew.append(el); }
    this.list.forEach((e, i) => { const p = seats[i]; show(e.el, p); if (p) { sign(e.b, p); flag(e.el, 'ready', p.ready); } }); clock(this.clock, left);
  }
}
