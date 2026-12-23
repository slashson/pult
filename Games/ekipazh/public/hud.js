// Табло поверх корабля: корпус, путь, экипаж, большие слова. Рисуется из состояния игры, свои таймеры не заводит.
import { LEGS, EVENTS, TIME, ORDER, BRAKE } from './rules.js';
import { pic } from './pics.js';

const clamp = x => Math.max(0, Math.min(1, x)), out = u => 1 - (1 - clamp(u)) ** 3, spring = u => u <= 0 ? 0 : u >= 1 ? 1 : 1 - Math.cos(u * Math.PI * 1.5) * Math.exp(-u * 3.4);
const root = document.getElementById('hud'), alarm = document.getElementById('alarm'), visor = document.getElementById('visor');

// Стиль и текст трогаем, только когда они правда изменились
const memo = new WeakMap();
function set(el, key, value) {
  let m = memo.get(el); if (!m) memo.set(el, m = {}); if (m[key] === value) return; m[key] = value;
  if (key === 'text') el.textContent = value; else if (key === 'html') el.innerHTML = value; else if (key === 'class') el.className = value; else if (key === 'hidden') el.hidden = value;
  else if (key.startsWith('--')) el.style.setProperty(key, value); else el.style[key] = value;
}
function h(name, ...kids) { const [tag, ...cls] = name.split('.'), el = document.createElement(tag || 'div'); if (cls.length) el.className = cls.join(' '); el.append(...kids); return el; }
const svg = (box, body, cls = '') => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" class="${cls}">${body}</svg>`; return t.content.firstChild; };
const mix = (a, b, u) => a.map((x, i) => Math.round(x + (b[i] - x) * clamp(u))), rgb = c => `rgb(${c.join(' ')})`;
const heat = u => rgb(u > .5 ? mix([255, 197, 46], [132, 236, 255], (u - .5) * 2) : mix([255, 75, 52], [255, 197, 46], u * 2)); // от красного через янтарь к голубому

/* ---------- из чего собрано ---------- */
const hull = { box: h('.hull'), label: h('small', 'Корпус'), num: h('b'), bar: h('.bar'), ghost: h('i.ghost'), fill: h('i.fill'), drop: h('em') };
hull.bar.append(hull.ghost, hull.fill); hull.box.append(hull.label, h('.row', hull.num, h('u', '%'), hull.drop), hull.bar);
const route = { box: h('.route'), line: h('.line'), parts: [], ship: svg('0 0 64 32', '<path d="M4 16 14 4h22c12 0 20 6 24 12-4 6-12 12-24 12H14z" fill="#eef2f8"/><path d="M42 5c9 1 15 6 18 11-3 5-9 10-18 11z" fill="#ff5a45"/><path d="M14 4 6 -2h12l6 6zM14 28l-8 6h12l6-6z" fill="#ff5a45"/><circle cx="30" cy="16" r="4.5" fill="#ffc52e"/><path d="M4 16-8 9v14z" fill="#5fdcff"/>', 'ship'), planet: h('.planet'), name: h('small'), leg: h('p') };
route.box.append(route.line, route.ship, route.planet, route.name, route.leg);
const slip = h('.slip'), crew = h('.crew'), chips = new Map();
const card = { box: h('.card'), over: h('p.over'), title: h('h1'), tip: h('p.tip'), rows: h('.rows') }; card.box.append(card.over, card.title, card.tip, card.rows);
const call = { box: h('.call'), title: h('h1'), tip: h('p') }; call.box.append(call.title, call.tip);
const aim = { box: svg('-200 -200 400 400', '<circle r="92" class="goal"/><path d="M-120 0h46M120 0h-46M0 -120v46M0 120v-46" class="cross"/><circle r="92" class="ring"/>', 'aim'), count: h('.count') }; aim.ring = aim.box.querySelector('.ring'); aim.goal = aim.box.querySelector('.goal');
const brake = { box: h('.brake'), num: h('b'), bar: h('.bar'), fill: h('i.fill') }; brake.bar.append(brake.fill); brake.box.append(h('.row', brake.num, h('u', 'км/ч')), brake.bar);
root.append(hull.box, route.box, slip, crew, card.box, call.box, aim.box, aim.count, brake.box);
aim.box.classList.add('aim');

const badge = p => { const el = h('span.badge', String(p.number)); el.style.setProperty('--c', p.color); return el; };
const who = p => { const el = h('span.who', badge(p), h('span', p.name)); return el; };
const face = key => { const el = h(key.text ? 'span.word' : 'span.word.art'); if (key.text) el.textContent = key.text; else el.innerHTML = pic(key.art); return el; };
// Кто кричал, что и у кого была кнопка
const story = (s, people) => h('.story', who(people.get(s.by)), h('span.says', 'кричит'), face(s.key), h('span.says', 'кнопка тут:'), who(people.get(s.owner)));

/* ---------- экипаж ---------- */
const R = 27, ROUND = 2 * Math.PI * R;
function chip(id) {
  if (chips.has(id)) return chips.get(id);
  const c = { id, box: h('.chip'), ring: svg('-32 -32 64 64', `<circle r="${R}" class="track"/><circle r="${R}" class="time" transform="rotate(-90)" stroke-dasharray="${ROUND}"/>`), num: h('b'), name: h('span'), note: h('small'), good: -9, bad: -9, short: -9 };
  c.time = c.ring.querySelector('.time'); c.box.append(h('.dial', c.ring, c.num), c.name, c.note); crew.append(c.box); chips.set(id, c); return c;
}
function drawCrew({ game, people, clock, calm }) {
  const show = !['lost', 'won'].includes(game.phase); set(crew, 'opacity', show ? '1' : '0');
  for (const c of chips.values()) if (!game.seats.has(c.id)) { c.box.remove(); chips.delete(c.id); }
  for (const [id, s] of game.seats) {
    const c = chip(id), p = people.get(id), o = game.phase === 'play' ? s.order : null, part = o ? clamp(o.left / o.total) : 0, jam = game.phase === 'play' && s.lock > 0, late = o && part < .3;
    const shake = calm ? 0 : jam ? Math.sin(clock * 60) * .35 : late ? Math.sin(clock * 44) * .18 : 0, pop = 1 + .1 * (1 - clamp((clock - c.good) / .3)) ** 2;
    set(c.box, 'class', `chip${o ? ' loud' : ''}${jam ? ' jam' : ''}${late ? ' late' : ''}${p.online ? '' : ' away'}`); set(c.box, '--c', p.color);
    set(c.box, 'transform', `translateX(${shake.toFixed(2)}rem) scale(${pop.toFixed(3)})`); set(c.box, '--good', (.9 * (1 - clamp((clock - c.good) / .5))).toFixed(2)); set(c.box, '--bad', (.9 * (1 - clamp((clock - c.bad) / .7))).toFixed(2));
    set(c.num, 'text', String(p.number)); set(c.name, 'text', p.name); set(c.note, 'text', !p.online ? 'нет связи' : jam ? 'замкнуло' : o ? game.silent ? 'показывает' : 'кричит' : '');
    set(c.time, 'strokeDashoffset', (ROUND * (1 - part)).toFixed(1)); set(c.time, 'stroke', part > .3 ? '#ffc52e' : '#ff4b34');
  }
}

/* ---------- корпус и путь ---------- */
const state = { hull: 100, ghost: 100, drop: null, slip: null, last: null };
function drawHull({ game, clock, calm }, dt) {
  const target = game.hull; state.hull += (target - state.hull) * Math.min(1, dt * 14); if (Math.abs(target - state.hull) < .2 || !dt) state.hull = target;
  state.ghost = target >= state.ghost ? target : Math.max(target, state.ghost - dt * 16);
  const u = state.hull / 100, hit = state.drop ? clamp(1 - (clock - state.drop.at) / .5) : 0, low = target < 25 && target > 0 ? .5 + .5 * Math.sin(clock * 7) : 0;
  set(hull.num, 'text', String(Math.ceil(target))); set(hull.fill, 'transform', `scaleX(${u.toFixed(3)})`); set(hull.fill, 'background', heat(u)); set(hull.ghost, 'transform', `scaleX(${(state.ghost / 100).toFixed(3)})`); set(hull.num, 'color', hit > 0 ? '#ff6250' : target < 25 ? heat(u) : '#f4f1ea');
  set(hull.box, 'transform', `translate(${calm ? 0 : (Math.sin(clock * 70) * hit * .9).toFixed(2)}rem, 0) scale(${(1 + hit * .06 + low * .015).toFixed(3)})`);
  const d = state.drop && clock - state.drop.at < 1.3 ? state.drop : null; set(hull.drop, 'text', d ? `−${Math.max(1, Math.round(d.n))}` : ''); if (d) set(hull.drop, 'opacity', String(clamp((1.3 - (clock - d.at)) * 2).toFixed(2)));
  set(alarm, 'opacity', (Math.max(hit * .75, low * .3) * (game.phase === 'won' ? 0 : 1)).toFixed(2));
}
function drawRoute({ game, planet }) {
  if (!route.parts.length) for (const id of game.legs) { const fill = h('i'), part = h('.part', fill); part.title = LEGS[id].title; route.parts.push(fill); route.line.append(part); }
  route.parts.forEach((fill, i) => set(fill, 'transform', `scaleX(${i < game.leg ? 1 : i > game.leg ? 0 : clamp(game.way).toFixed(4)})`));
  set(route.ship, 'left', `${(game.total * 100).toFixed(2)}%`); set(route.planet, 'background', `radial-gradient(circle at 35% 30%, ${planet.cloud}, ${planet.land} 34%, ${planet.sea} 78%)`); set(route.planet, 'boxShadow', `0 0 2.4rem ${planet.air}`);
  set(route.name, 'text', planet.name); set(route.leg, 'text', game.phase === 'landing' ? 'Последний рывок' : `${game.leg + 1}. ${game.now.title}`);
  set(route.box, 'opacity', ['won', 'lost', 'intro', 'break'].includes(game.phase) ? '0' : '1');
}

/* ---------- большие слова ---------- */
// Длинные имена и слова: строку уменьшаем целиком, чтобы не залезла на корабль
const fit = () => { const most = innerWidth * .55; for (const row of card.rows.children) { row.style.zoom = 1; const w = row.getBoundingClientRect().width; if (w > most) row.style.zoom = most / w; } };
function rows(key, make) { if (state.last === key) return; state.last = key; card.rows.replaceChildren(...make()); if (key !== 'none') state.fit = true; }
function drawCard({ game, people, planet, rank, clock, fresh }) {
  const { phase, time, since } = game, t = time - since; let over = '', title = '', tip = '', at = t, list = 'none', make = () => [];
  if (phase === 'intro') { over = `Рейс ${rank + 1}. Планета ${planet.name}`; title = game.now.title; tip = game.now.tip; }
  if (phase === 'break') {
    const r = game.report;
    if (t < TIME.briefing) { over = `Отрезок ${r.leg + 1} из ${game.legs.length} позади`; title = r.count ? 'Разбор' : 'Чисто!'; tip = r.count ? `Проспали: ${r.count}. ${r.healed ? `Подлатали: +${r.healed} %` : ''}` : `Ни одного промаха${r.healed ? `. Подлатали: +${r.healed} %` : ''}`; list = `r${r.leg}`; make = () => r.slips.map(s => story(s, people)); }
    else { at = t - TIME.briefing; over = `Отрезок ${game.leg + 1} из ${game.legs.length}`; title = game.now.title; tip = game.now.tip; }
  }
  if (phase === 'redeal') { over = game.reason === 'left' ? 'Экипажа стало меньше' : 'В экипаже пополнение'; title = 'Кнопки новые'; tip = 'Посмотрите на телефоны'; }
  if (phase === 'lost') { at = t - 2.6; over = `До планеты ${planet.name} оставалось ${Math.max(1, Math.round((1 - game.total) * 100))} %`; title = 'Корабль погиб'; tip = 'Экипаж успел прыгнуть в шлюпку'; list = 'lost'; make = () => game.last ? [h('p.over', 'Последняя капля'), story(game.last, people)] : []; }
  if (phase === 'won') { at = t - 1.6; over = `Рейс ${rank + 1}. Планета ${planet.name}`; title = 'Долетели!'; tip = `${game.landed > .85 ? 'Мягкая посадка' : game.landed > .4 ? 'Сели' : 'Шлёпнулись'}, корпус ${Math.ceil(game.hull)} %${fresh ? '. Рекорд!' : ''}`; list = 'won'; make = () => awards({ game, people }).map(a => h('.story', h('span.says', a.label), who(a.player))); }
  rows(list, make);
  const on = !!title && at > 0, a = out(at / .35), long = phase === 'intro' ? TIME.intro : phase === 'break' ? (t < TIME.briefing ? TIME.briefing : TIME.title) : phase === 'redeal' ? TIME.redeal : 99, bye = clamp((long - at) / .3);
  set(card.box, 'hidden', !on); if (!on) return; if (state.fit) { state.fit = false; fit(); }
  set(card.over, 'text', over); set(card.title, 'text', title); set(card.tip, 'text', tip); set(card.box, 'class', `card ${phase}`);
  set(card.box, 'opacity', Math.min(a, bye).toFixed(2)); set(card.title, 'transform', `translateX(${(-(1 - spring(at / .5)) * 9).toFixed(2)}rem)`); set(card.tip, 'transform', `translateX(${(-(1 - out((at - .12) / .4)) * 6).toFixed(2)}rem)`);
  [...card.rows.children].forEach((row, i) => { const u = out((at - .5 - i * .28) / .35); set(row, 'opacity', u.toFixed(2)); set(row, 'transform', `translateX(${((1 - u) * -5).toFixed(2)}rem)`); });
}

function drawCall({ game, people, aim: spot, clock, calm }) {
  const e = game.event; let title = '', tip = [], tone = '', big = 1, count = '', ring = null;
  if (game.phase === 'play' && game.leg === 0 && !game.fixed && game.time - game.since > .5 && !(state.slip && clock - state.slip.at < 2.2)) { title = 'Кричите слово!'; tip = ['Оно сверху на телефоне, а кнопка у другого']; tone = 'hint'; }
  if (game.phase === 'redeal') return void [call.box, aim.box, aim.count].forEach(x => set(x, x === aim.box ? 'visibility' : 'hidden', x === aim.box ? 'hidden' : true));
  if (e?.name === 'rock') {
    const E = EVENTS.rock, last = e.results.at(-1), since = last ? e.t - (e.waves[e.wave - 1] + E.window) : 9, at = e.waves[e.wave];
    title = 'Астероид!'; tip = ['Все вместе жмите «Огонь» по счёту']; tone = 'rock';
    if (last && since < 1.5) { title = last.all ? 'В щепки!' : 'Зацепило!'; tip = last.all ? ['Попали все'] : ['Мимо:', ...last.late.flatMap(id => people.has(id) ? [who(people.get(id))] : [])]; tone = last.all ? 'good' : 'bad'; big = spring(since / .35); }
    if (at !== undefined && !(last && since < .5)) { const left = at - e.t, n = Math.ceil(left / E.beat - .001); ring = clamp(left / (E.beat * 3.4)); count = left > E.beat * 3.02 ? '' : left > .02 ? String(n) : left > -E.window ? 'Огонь!' : ''; }
  }
  if (e?.name === 'whale') {
    title = 'Тсс! Кит спит'; tip = ['Никому ничего не жать']; tone = 'calm';
    if (e.woke) { title = 'Кит проснулся!'; tip = ['Кита будит', who(people.get(e.woke))]; tone = 'bad'; } else if (e.end !== null) { title = 'Не разбудили'; tip = ['Кит подтолкнул корабль хвостом']; tone = 'good'; }
  }
  if (game.phase === 'landing') { title = 'Тормозите!'; tip = ['Все вместе, часто-часто']; tone = 'rock'; }
  const key = title + tone + (e ? e.wave + (e.woke ?? '') : ''); if (state.call !== key) { state.call = key; state.callAt = clock; set(call.title, 'text', title); call.tip.replaceChildren(...tip); set(call.box, 'class', `call ${tone}`); }
  const u = spring((clock - state.callAt) / .4); set(call.box, 'hidden', !title); if (title) set(call.box, 'transform', `${game.phase === 'landing' ? '' : 'translateX(-50%) '}scale(${(calm ? 1 : .7 + .3 * u * big).toFixed(3)})`);
  // Кольцо сходится к прицелу: сошлось, значит огонь
  set(aim.box, 'visibility', ring === null ? 'hidden' : 'visible'); set(aim.count, 'hidden', !count);
  if (ring !== null) {
    const x = `${((spot?.x ?? .5) * 100).toFixed(2)}vw`, y = `${((spot?.y ?? .5) * 100).toFixed(2)}vh`, fire = count === 'Огонь!';
    for (const el of [aim.box, aim.count]) { set(el, 'left', x); set(el, 'top', y); }
    aim.ring.setAttribute('r', (92 + ring * 260).toFixed(1)); aim.ring.setAttribute('stroke-opacity', (1 - ring * .75).toFixed(2)); set(aim.box, 'color', fire ? '#ff5a45' : '#fff'); set(aim.count, 'text', count); set(aim.count, 'class', `count${fire ? ' fire' : ''}`);
  }
}

function drawSlip({ clock, people }) {
  const s = state.slip, on = s && clock - s.at < 1.9; set(slip, 'hidden', !on); if (!on) return;
  if (state.slipShown !== s) { state.slipShown = s; slip.replaceChildren(h('small', 'Проспали'), face(s.key)); }
  const u = spring((clock - s.at) / .3); set(slip, 'transform', `translateX(${(-(1 - u) * 12).toFixed(2)}rem) rotate(-2deg)`); set(slip, 'opacity', clamp((1.9 - (clock - s.at)) * 4).toFixed(2));
}
function drawBrake({ game }) {
  const on = game.phase === 'landing'; set(brake.box, 'hidden', !on); if (!on) return;
  const u = clamp((game.time - game.since) / BRAKE.time), speed = Math.max(40 + 9000 * (1 - u) ** 2, 40 + 27960 * (1 - game.soft) ** 1.3 * (1 - .3 * u)); set(brake.num, 'text', (Math.round(speed / 10) * 10).toLocaleString('ru')); set(brake.fill, 'transform', `scaleX(${game.soft.toFixed(3)})`);
}

/* ---------- награды за партию ---------- */
function awards({ game, people }) {
  const seats = game.list().filter(s => people.has(s.id)), top = (value, least) => { const s = [...seats].sort((a, b) => value(b) - value(a))[0]; return s && value(s) >= least ? people.get(s.id) : null; };
  return [['Громче всех', top(s => s.yelled, 3)], ['Быстрые руки', top(s => s.pressed, 3)], ['Замыкает чаще всех', top(s => s.shorts, 3)]].filter(a => a[1]).map(([label, player]) => ({ label, player }));
}

export const hud = {
  awards,
  step(dt, world) {
    drawHull(world, dt); drawRoute(world); drawCrew(world); drawCard(world); drawCall(world); drawSlip(world); drawBrake(world);
    const { game } = world; set(visor, 'opacity', world.game.silent ? '1' : '0'); set(root, 'class', `${game.phase}${game.silent ? ' silent' : ''}`);
    set(hull.box, 'opacity', ['won', 'lost', 'intro'].includes(game.phase) ? '0' : '1');
  },
  react(e, { clock }) {
    if (e.type === 'fix') { for (const id of [e.by, e.owner]) if (chips.has(id)) chips.get(id).good = clock; }
    if (e.type === 'miss') { if (chips.has(e.by)) chips.get(e.by).bad = clock; state.slip = { key: e.key, at: clock }; }
    if (e.type === 'short' && chips.has(e.who)) chips.get(e.who).bad = clock;
    if (e.damage) state.drop = { n: e.damage, at: clock };
  },
};
