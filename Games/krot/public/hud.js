// Всё, что написано поверх сцены: счёт смены, инструкции, табель летучки, приговор и развязка. Телевизор говорит со всеми на «вы».
import { SHIFTS, TIME } from './numbers.js';
import { NOBODY } from './votes.js';

const $ = id => document.getElementById(id);
function h(what, ...inside) { // h('b.big', 'текст')
  const [tag, ...names] = what.split('.'), el = document.createElement(tag); if (names.length) el.className = names.join(' ');
  for (const x of inside.flat()) if (x !== null && x !== undefined && x !== false) el.append(x); return el;
}
const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', `#${name}`); s.append(u); return s; };
const chip = p => { const el = h('b.chip', String(p.number)); el.style.setProperty('--c', p.color); return el; };
const HINTS = ['Вагонетку поднимают вдвоём. Крот рвёт цепи.', 'Свет будет гаснуть. Следите, кто где стоял.', 'Золотая вагонетка стоит двух. Лава поднимается.'];

// Клякса сажи: неровный круг и брызги, десять разных
const blots = Array.from({ length: 10 }, (_, n) => {
  let s = n * 7919 + 13; const r = () => (s = s * 16807 % 2147483647) / 2147483647, round = (x, y, k, m) => { let d = ''; for (let i = 0; i < m; i++) { const a = i / m * 6.283, q = k * (.78 + r() * .44); d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}`; } return `${d}Z`; };
  let d = round(50, 50, 32, 15); for (let i = 0; i < 6; i++) { const a = r() * 6.283, q = 40 + r() * 7; d += round(50 + Math.cos(a) * q, 50 + Math.sin(a) * q, 2 + r() * 5, 7); } return d;
});
const blot = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('class', 'blot'); p.setAttribute('d', blots[n % 10]); s.append(p); return s; };

export function hud(game) {
  const w = game.world, marks = new Map(), person = id => game.seats.find(s => s.id === id)?.player, seats = () => game.seats.filter(s => !s.gone).map(s => s.player), miner = id => w.miners.find(m => m.id === id);
  // Перерисовываем часть экрана, только когда она изменилась
  const fresh = (name, value) => { const v = JSON.stringify(value); if (marks.get(name) === v) return false; marks.set(name, v); return true; };
  const text = (el, value) => { if (el.textContent !== value) el.textContent = value; }, show = (el, on) => { if (el.hidden === on) el.hidden = !on; };
  // Широкое имя сжимаем, а не обрезаем
  const fit = list => { for (const el of list) { const k = el.clientWidth / el.scrollWidth; el.style.transform = k < 1 ? `scaleX(${k.toFixed(3)})` : ''; } };
  const left = () => Math.max(0, Math.ceil(game.until - game.now - .05));

  /* ---------- смена: время, план, люди ---------- */
  function bar() {
    if (!fresh('bar', [game.plan, game.charges, w.crystals, game.best])) return; const best = game.best, got = w.crystals, old = Number($('fill').dataset.got ?? 0); $('fill').dataset.got = got;
    $('fill').style.width = `${Math.min(100, got / game.plan * 100)}%`; text($('got'), String(got)); text($('need'), `из ${game.plan}`);
    $('marks').replaceChildren(...game.charges.map(c => { const el = h(`i.charge${best >= c ? '.on' : ''}`, icon('lamp')); el.style.left = `${c / game.plan * 100}%`; return el; }));
    if (got !== old) { const cls = got > old ? 'up' : 'down'; $('plan').classList.remove('up', 'down'); void $('plan').offsetWidth; $('plan').classList.add(cls); }
  }
  function crew() {
    const people = seats(); if (!fresh('crew', people.map(p => [p.number, p.name, p.color, p.online, miner(p.id)?.soot, game.clean.has(p.id), ['role', 'warm'].includes(game.phase) && game.ready.has(p.id), game.phase]))) return;
    $('crew').className = `n${people.length}`;
    $('crew').replaceChildren(...people.map(p => { const soot = miner(p.id)?.soot ?? 0; return h(`div.man${p.online ? '' : '.away'}`, h('div.top', chip(p), game.clean.has(p.id) ? h('em', 'не крот') : h('span.soot', Array.from({ length: Math.min(soot, 4) }, (_, i) => blot(i + p.number)), soot > 4 && h('small', `+${soot - 4}`)), game.phase === 'role' && game.ready.has(p.id) && h('em', 'готово'), game.phase === 'warm' && game.ready.has(p.id) && h('em', 'умеет')), h('span.name', p.name)); })); fit($('crew').querySelectorAll('.name'));
  }

  /* ---------- табель летучки: кто держал рукоять, когда лопалась цепь ---------- */
  let shown = 0; // столько обрывов люди уже видели на прошлой летучке: новые появляются по одному
  function sheet() {
    const { phase, ballot } = game, people = seats(), voting = phase !== 'talk', votes = phase === 'count' ? ballot.votes : null, snaps = w.snaps, t = game.now - game.since, told = votes && t > .5 + order.length * .2, /* голоса открылись все, можно говорить итог */ next = game.charges.find(c => game.best < c), left = ballot?.left ?? 0;
    text($('sheet-title'), voting ? 'Кто крот?' : 'Летучка');
    text($('sheet-text'), votes ? told ? verdict() : 'Считаем голоса…' : !voting ? `Прожектор не заряжен${next ? `: ${game.best} из ${next}` : ''}. Обсудите, кому верить, и жмите «Дальше» на телефоне.`
      : ballot.last ? `${left === 1 ? 'Последняя проверка' : `Последние проверки: ${left}`}. Спорьте вслух и голосуйте на телефоне.` : 'Прожектор заряжен. Кого проверим? Спорьте вслух и голосуйте на телефоне.');
    if (!fresh('sheet', [phase, people.map(p => [p.number, p.name, p.color, p.online]), snaps.length, [...game.ready], [...game.clean], votes && [...votes], told, game.shift])) return;
    const cols = snaps.map((s, i) => ({ ...s, first: !i || snaps[i - 1].round !== s.round, wait: i < shown || votes ? null : .35 + (i - shown) * .22 - t })), grid = $('sheet-grid'), end = cols.length + 3; grid.className = `n${people.length}${votes ? ' votes' : ''}`; grid.style.setProperty('--n', Math.max(1, cols.length)); grid.style.setProperty('--rows', people.length);
    const cell = (what, inside, col, row) => { const el = h(what, inside); el.style.gridArea = `${row} / ${col}`; return el; }, ballots = who => [...votes].filter(([, v]) => v === who).map(([id]) => { const c = chip(person(id)); c.style.animationDelay = `${.2 + order.indexOf(id) * .2 - t}s`; return c; }), late = (el, c) => { if (c.wait !== null) { el.classList.add('new'); el.style.animationDelay = `${c.wait}s`; } return el; };
    const out = [cell('span.head.ask', cols.length ? 'Держали рукоять, когда лопнула цепь' : 'Ни одна цепь не лопнула', 1, 1), cell('span.head', 'Сажа', end, 1), cell('span.head', 'Подъёмы', end + 1, 1)];
    cols.forEach((s, i) => out.push(cell(`span.head.winch${s.first ? '.first' : ''}${s.dark ? '.dark' : ''}`, late(h('b', String(s.winch + 1)), s), i + 2, 1)));
    people.forEach((p, k) => {
      const m = miner(p.id), row = k + 2, clean = game.clean.has(p.id), line = cell(`div.line${k % 2 ? '.odd' : ''}${clean ? '.clean' : ''}${told && ballot.who === p.id ? '.accused' : ''}`, null, 1, row); line.style.gridColumn = '1 / -1'; out.push(line);
      out.push(cell(`div.person${p.online ? '' : '.away'}`, [chip(p), h('span.name', p.name), clean ? h('em', 'не крот') : !votes && h(`i.done${game.ready.has(p.id) ? '.on' : ''}`)], 1, row));
      cols.forEach((s, i) => out.push(cell(`span.cell${s.first ? '.first' : ''}${s.dark ? '.dark' : ''}`, s.dark ? h('b', '?') : s.ids.includes(p.id) ? late(blot(i * 3 + k), s) : null, i + 2, row)));
      out.push(cell('b.sum', String(m?.soot ?? 0), end, row), cell('b.sum.soft', String(m?.loads ?? 0), end + 1, row));
      if (votes) { const by = ballots(p.id); if (by.length) out.push(cell('div.ballots', by, 2, row)); }
    });
    grid.replaceChildren(...out); fit(grid.querySelectorAll('.person .name')); show($('dark-note'), snaps.some(s => s.dark));
    const waits = votes ? ballots(NOBODY) : []; show($('waiters'), !!waits.length); show($('legend'), !waits.length); $('waiters').replaceChildren('Пока никого:', ...waits);
  }
  let order = []; // в каком порядке открываются голоса
  function verdict() { const { how, last, who } = game.ballot;
    return { accused: `Больше всего голосов: ${person(who)?.name ?? ''}`, tie: last ? `Голоса разделились. Жребий: ${person(who)?.name ?? ''}` : 'Голоса разделились. Прожектор ждёт следующей смены.', wait: 'Больше всего за «Пока никого». Прожектор ждёт следующей смены.', silent: last ? 'Никто не голосовал. Крот уходит!' : 'Никто не голосовал. Прожектор ждёт следующей смены.' }[how]; }

  /* ---------- кадр ---------- */
  return {
    event(e) { if (e.type === 'phase' && e.phase === 'count') order = [...game.ballot.votes.keys()]; if (e.type === 'phase' && e.phase === 'brief') shown = w.snaps.length; },
    draw() {
      const { phase } = game, t = game.now - game.since, act = game.reveal?.acts.findLast(a => t >= a.at), play = ['warm', 'brief', 'shift'].includes(phase), paper = ['talk', 'vote', 'count'].includes(phase), body = document.body;
      if (body.dataset.phase !== phase) body.dataset.phase = phase; if (body.dataset.act !== (act?.type ?? '')) body.dataset.act = act?.type ?? ''; body.classList.toggle('dark', w.dark);
      show($('clock'), phase === 'shift'); show($('plan'), phase === 'shift'); show($('crew'), play || phase === 'role' || phase === 'lobby'); show($('school'), phase === 'warm'); show($('roles'), phase === 'role'); show($('banner'), phase === 'brief'); show($('sheet'), paper); show($('judge'), phase === 'drum' || phase === 'verdict' || phase === 'finale' && act?.type === 'unmask'); show($('film'), act?.type === 'replay'); show($('end'), act?.type === 'end');
      if (play || phase === 'role' || phase === 'lobby') crew();
      if (phase === 'shift') { bar(); const s = left(); text($('time'), String(s)); $('clock').classList.toggle('hurry', s <= 10); text($('shift-name'), `${SHIFTS[game.shift].name} смена`); }
      if (phase === 'warm') { text($('school-time'), String(left())); }
      if (phase === 'role') { text($('role-time'), String(left())); text($('role-plan'), `Бригаде нужно поднять ${game.plan} ${Pult.plural(game.plan, ['кристалл', 'кристалла', 'кристаллов'])} или поймать крота. Крот рвёт цепи.`); }
      if (phase === 'brief') { text($('banner-name'), `${SHIFTS[game.shift].name} смена`); text($('banner-text'), HINTS[game.shift]); text($('banner-n'), `${game.shift + 1} из ${SHIFTS.length}`); }
      if (paper) { sheet(); text($('sheet-time'), phase === 'count' ? '' : String(left())); $('sheet-time').classList.toggle('hurry', phase === 'vote' && left() <= 9); }
      if (!$('judge').hidden) {
        const mole = phase === 'finale', id = mole ? game.reveal.mole : game.verdict.who, p = person(id), open = phase === 'verdict' || mole && t >= (game.reveal.how === 'caught' ? 0 : 2.1), known = phase !== 'finale' || open;
        if (fresh('judge', [phase, open, p.number, p.name, p.color])) { $('judge').className = open ? mole ? 'guilty' : 'free' : ''; $('judge').replaceChildren(h('strong', open ? mole ? 'Крот!' : 'Не крот!' : mole ? 'И крот — это…' : 'Снимаем каску…'), known ? h('div.who', chip(p), h('span', p.name)) : h('div.who.blank', '\u00a0')); }
      }
      if (act?.type === 'replay' && fresh('film', [act.at])) { const n = game.reveal.acts.filter(a => a.type === 'replay').indexOf(act) + 1, p = person(game.reveal.mole); $('film').replaceChildren(h('div.rec', h('i'), h('b', 'Повтор')), h('div.caption', h('small', `${SHIFTS[act.trick.round - 1].name} смена, лебёдка ${act.trick.winch + 1}`), h('div', chip(p), h('span', p.name), h('em', n === 1 ? 'крутит против стрелки' : n === 2 ? 'и опять против стрелки' : 'и снова')))); }
      if (act?.type === 'end' && fresh('end', 1)) {
        const { how, tricks, slips, mole } = game.reveal, total = w.snaps.length, p = person(mole);
        $('end').className = how === 'escaped' ? 'mole' : 'crew'; $('end').replaceChildren(h('strong', how === 'escaped' ? 'Крот победил' : 'Бригада победила'), h('p', { plan: `План ${w.crystals > game.plan ? 'перевыполнен' : 'готов'}: ${w.crystals} из ${game.plan}`, caught: 'Крот пойман', escaped: `Крот не пойман, план сорван: ${w.crystals} из ${game.plan}` }[how]),
          h('div.sums', h('div.who', chip(p), h('span', p.name)), [['Порвал крот', tricks], ['Лопнули сами', Math.max(0, total - tricks - slips)], ['По ошибке', slips]].map(([label, n]) => h('div', h('b', String(n)), h('span', label)))));
      }
    },
  };
}
