// Всё, что написано поверх сцены: счёт смены, инструкции, табель летучки, приговор и развязка. Телевизор говорит со всеми на «вы».
import { LETTERS, SHIFTS } from './numbers.js';
import { NOBODY } from './votes.js';
import { sooted } from './shift.js';

const $ = id => document.getElementById(id);
function h(what, ...inside) { // h('b.big', 'текст')
  const [tag, ...names] = what.split('.'), el = document.createElement(tag); if (names.length) el.className = names.join(' ');
  for (const x of inside.flat()) if (x !== null && x !== undefined && x !== false) el.append(x); return el;
}
const icon = name => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', name.includes('#') ? name : `#${name}`); s.append(u); return s; };
const chip = p => { const el = h('b.chip', String(p.number)); el.style.setProperty('--c', p.color); return el; };
const HINTS = ['Вагонетку поднимают вдвоём. Крот рвёт цепи.', 'Свет будет гаснуть. Следите, кто где стоял.', 'Золото идёт за два. Стрелки меняются на ходу!'];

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
  const words = (n, list) => `${n}\u00a0${Pult.plural(n, list)}`;
  function bar() {
    if (!fresh('bar', [game.plan, game.charges, w.crystals, game.best, game.checks])) return; const best = game.best, got = w.crystals, old = Number($('fill').dataset.got ?? 0); $('fill').dataset.got = got;
    $('fill').style.width = `${Math.min(100, got / game.plan * 100)}%`; text($('got'), String(got)); text($('need'), `из ${game.plan}`);
    $('marks').replaceChildren(...game.charges.map(c => { const el = h(`i.charge${best >= c ? '.on' : ''}`, icon('lamp')); el.style.left = `${c / game.plan * 100}%`; return el; }));
    text($('left'), String(game.checks)); text($('left-word'), Pult.plural(game.checks, ['проверка', 'проверки', 'проверок'])); $('checks').classList.toggle('none', !game.checks);
    if (got !== old) { const cls = got > old ? 'up' : 'down'; $('plan').classList.remove('up', 'down'); void $('plan').offsetWidth; $('plan').classList.add(cls); }
  }
  function crew() {
    const people = seats(), ready = p => ['role', 'warm'].includes(game.phase) && game.ready.has(p.id), clean = p => game.clean.has(p.id); if (!fresh('crew', people.map(p => [p.number, p.name, p.color, p.online, miner(p.id)?.soot, clean(p), ready(p)]))) return;
    $('crew').className = people.length < 6 ? 'few' : '';
    $('crew').replaceChildren(...people.map(p => { const soot = miner(p.id)?.soot ?? 0; return h(`div.man${p.online ? '' : '.away'}`, chip(p), h('span.name', p.name), clean(p) && h('em', 'не крот'), ready(p) && h('i.tick', icon('/sdk/icons.svg#check')), soot > 0 && h('div.soot', blot(p.number), h('b', String(soot)))); }));
    // Не влезли все имена в строку: сжимаем их поровну, иначе короткие пропадут совсем
    const line = $('crew'), cards = [...line.children], names = cards.map(c => c.children[1]), css = getComputedStyle(names[0]), wide = names.map(n => n.offsetWidth), sum = list => list.reduce((s, v) => s + v, 0);
    const k = 1 + (line.clientWidth - sum(cards.map(c => c.offsetWidth)) - parseFloat(getComputedStyle(line).columnGap) * (cards.length - 1)) / sum(wide); if (k < 1) names.forEach((n, i) => { n.style.width = `${wide[i] * k / parseFloat(css.fontSize)}em`; n.style.transform = `scaleX(${k.toFixed(3)})`; });
  }

  /* ---------- табель летучки: кто держал рукоять, когда лопалась цепь ---------- */
  let shown = 0; // столько обрывов люди уже видели на прошлой летучке: новые появляются по одному
  function sheet() {
    const { phase, ballot } = game, people = seats(), voting = phase !== 'talk', votes = phase === 'count' ? ballot.votes : null, snaps = w.snaps, t = game.now - game.since, told = votes && t > .5 + order.length * .2; // голоса открылись все, можно говорить итог
    const news = snaps.length - shown, seen = votes ? snaps.length : shown + Math.max(0, Math.min(news, Math.floor((t - .35) / .22) + 1)), counted = votes || t > .35 + news * .22 + .25, wait = i => i < shown || votes ? null : .35 + (i - shown) * .22 - t; // сколько клякс уже легло на лист
    text($('sheet-title'), voting ? 'Кто крот?' : 'Летучка'); text($('sheet-checks').lastElementChild, String(game.checks)); text($('sheet-text'), votes ? told ? verdict() : 'Считаем голоса…' : voting ? question() : advice());
    if (!fresh('sheet', [phase, people.map(p => [p.number, p.name, p.color, p.online]), seen, counted, [...game.ready], [...game.clean], votes && [...votes], told, game.shift])) return;
    const n = Math.max(1, snaps.length), extra = voting && !ballot.last, grid = $('sheet-grid'); grid.className = `n${people.length}${votes ? ' votes' : ''}`; grid.style.setProperty('--n', n); grid.style.setProperty('--wide', `${n < 6 ? 14 : n < 9 ? 11 : 9}rem`); grid.style.setProperty('--rows', people.length + (extra ? 1 : 0));
    const cell = (what, inside, col, row) => { const el = h(what, inside); el.style.gridArea = `${row} / ${col}`; return el; }, late = (el, i) => { const at = wait(i); if (at !== null) { el.classList.add('new'); el.style.animationDelay = `${at}s`; } return el; };
    const ballots = (who, row) => { const by = votes ? [...votes].filter(([, v]) => v === who).map(([id]) => { const c = chip(person(id)); c.style.animationDelay = `${.2 + order.indexOf(id) * .2 - t}s`; return c; }) : []; if (by.length) out.push(cell('div.ballots', by, 2, row)); }, first = i => !i || snaps[i - 1].round !== snaps[i].round, look = i => `${first(i) ? '.first' : ''}${snaps[i].dark ? '.dark' : ''}`;
    const band = (kind, row) => { const el = cell(`div.line${row % 2 ? '.odd' : ''}${kind}`, null, 1, row); el.style.gridColumn = '1 / -1'; out.push(el); }, out = [cell('span.head.ask', snaps.length ? 'Держали рукоять, когда лопнула цепь' : 'Ни одна цепь не лопнула', 1, 1), cell('span.head.much', 'Лопнуло в\u00a0руках', n + 3, 1)];
    snaps.forEach((s, i) => out.push(cell(`span.head.winch${look(i)}`, late(h('b', LETTERS[s.winch]), i), i + 2, 1)));
    people.forEach((p, k) => {
      const m = miner(p.id), row = k + 2, clean = game.clean.has(p.id), soon = snaps.slice(seen).filter(s => !s.dark && s.ids.includes(p.id)).length, soot = (m?.soot ?? 0) - soon; band(`${clean ? '.clean' : ''}${told && ballot.who === p.id ? '.accused' : ''}`, row);
      out.push(cell(`div.person${p.online ? '' : '.away'}`, [chip(p), h('span.name', p.name), clean && h('em', 'не крот'), !votes && h(`i.done${game.ready.has(p.id) ? '.on' : ''}`)], 1, row));
      snaps.forEach((s, i) => out.push(cell(`span.cell${look(i)}`, s.dark ? late(h('b', '?'), i) : s.ids.includes(p.id) ? late(blot(i * 3 + k), i) : null, i + 2, row)));
      out.push(cell('span.sum', [h('b', String(soot)), `из\u00a0${soot + (m?.loads ?? 0)}`], n + 3, row)); ballots(p.id, row);
    });
    if (extra) { const row = people.length + 2; band('', row); out.push(cell('div.person.nobody', h('span.name', 'Пока никого'), 1, row)); ballots(NOBODY, row); }
    grid.replaceChildren(...out); fit(grid.querySelectorAll('.person .name')); show($('dark-note'), snaps.some(s => s.dark)); show($('winch-note'), snaps.length > 0);
    // Сколько цепей порвали руками, говорим сразу после смены, а чьими, не говорим
    const torn = snaps.filter(s => s.torn).length, old = snaps.length - torn; $('tally').replaceChildren(...(counted && snaps.length ? [`Лопнуло цепей: ${snaps.length}. Старых: `, h('b', String(old)), '. ', h('span.torn', 'Порвали руками: ', h('b', String(torn)))] : ['\u00a0']));
  }
  function question() {
    const { last, left } = game.ballot; return `${last ? left < 2 ? 'Последняя проверка.' : 'Последние проверки.' : 'Кого поставим под прожектор?'} Спорьте вслух и голосуйте на телефоне.`;
  }
  function advice() {
    const more = game.charges.find(c => game.best < c); return `${more ? `Ещё проверка за ${words(more, ['кристалл', 'кристалла', 'кристаллов'])}` : 'Проверок больше не будет'}. Решите, за кем следить дальше.`;
  }
  let order = []; // в каком порядке открываются голоса
  function verdict() {
    const { how, last, who, tied } = game.ballot, name = id => id === NOBODY ? '«Пока\u00a0никого»' : person(id)?.name ?? '', keep = 'Проверка остаётся.';
    return { accused: `Больше всего голосов: ${name(who)}`, tie: last ? `Голоса поровну. Жребий: ${name(who)}` : `${tied.length === 2 ? `Поровну: ${name(tied[0])} и ${name(tied[1])}` : 'Голоса разделились поровну'}. ${keep}`, wait: `Больше всего за «Пока\u00a0никого». ${keep}`, silent: last ? 'Никто не голосовал: проверять некого.' : `Никто не голосовал. ${keep}` }[how];
  }

  /* ---------- кадр ---------- */
  return {
    event(e) { if (e.type === 'phase' && e.phase === 'count') order = [...game.ballot.votes.keys()]; if (e.type === 'phase' && ['brief', 'verdict'].includes(e.phase)) shown = w.snaps.length; },
    draw() {
      const { phase } = game, t = game.now - game.since, act = game.reveal?.acts.findLast(a => t >= a.at), play = ['warm', 'brief', 'shift'].includes(phase), paper = ['talk', 'vote', 'count'].includes(phase), body = document.body;
      if (body.dataset.phase !== phase) body.dataset.phase = phase; if (body.dataset.act !== (act?.type ?? '')) body.dataset.act = act?.type ?? ''; body.classList.toggle('dark', w.dark); body.classList.toggle('calm', !!Pult.settings.calm);
      show($('clock'), phase === 'shift'); show($('plan'), phase === 'shift'); show($('crew'), play || phase === 'role' || phase === 'lobby'); show($('school'), phase === 'warm'); show($('roles'), phase === 'role'); show($('banner'), phase === 'brief'); show($('sheet'), paper); show($('judge'), phase === 'drum' || phase === 'verdict' || phase === 'finale' && act?.type === 'unmask'); show($('film'), act?.type === 'replay'); show($('end'), act?.type === 'end');
      if (play || phase === 'role' || phase === 'lobby') crew();
      if (phase === 'shift') { bar(); const s = left(); text($('time'), String(s)); $('clock').classList.toggle('hurry', s <= 10); text($('shift-name'), `${SHIFTS[game.shift].name} смена`); }
      if (phase === 'warm') { text($('school-time'), String(left())); }
      if (phase === 'role') { text($('role-time'), String(left())); const [more] = game.charges; text($('role-plan'), `Крот рвёт цепи. Бригада победит, если поймает его или поднимет ${words(game.plan, ['кристалл', 'кристалла', 'кристаллов'])}.`); text($('role-check'), `Прожектор проверит только одного.${more ? ` За ${words(more, ['кристалл', 'кристалла', 'кристаллов'])} дадут ещё одну проверку.` : ''}`); }
      if (phase === 'brief') { text($('banner-name'), `${SHIFTS[game.shift].name} смена`); text($('banner-text'), HINTS[game.shift]); text($('banner-n'), `${game.shift + 1} из ${SHIFTS.length}`); }
      if (paper) { sheet(); text($('sheet-time'), phase === 'count' ? '' : String(left())); $('sheet-time').classList.toggle('hurry', phase === 'vote' && left() <= 9); }
      if (!$('judge').hidden) {
        const mole = phase === 'finale', id = mole ? game.reveal.mole : game.verdict.who, p = person(id), open = phase === 'verdict' || mole && t >= (game.reveal.how === 'caught' ? 0 : 2.1), known = phase !== 'finale' || open;
        if (fresh('judge', [phase, open, p.number, p.name, p.color])) { $('judge').className = open ? mole ? 'guilty' : 'free' : ''; $('judge').replaceChildren(h('strong', open ? mole ? 'Крот!' : 'Не крот!' : mole ? 'И крот — это…' : 'Снимаем каску…'), known ? h('div.who', chip(p), h('span', p.name)) : h('div.who.blank', '\u00a0')); }
      }
      const torn = act?.type === 'replay' && game.now - game.since - act.at + act.from >= act.trick.snap.at; // цепь уже лопнула
      if (act?.type === 'replay' && fresh('film', [act.at, torn])) { const n = game.reveal.acts.filter(a => a.type === 'replay').indexOf(act) + 1, p = person(game.reveal.mole); $('film').replaceChildren(h('div.rec', h('i'), h('b', 'Повтор')), h('div.caption', h('small', `${SHIFTS[act.trick.round - 1].name} смена, лебёдка ${LETTERS[act.trick.winch]}`), h('div', chip(p), h('span', p.name), h('em', torn ? act.trick.snap.dark ? 'и никто не видел' : act.trick.snap.ids.includes(p.id) ? sooted(w, p.id, act.trick.snap) ? 'и снова в саже' : 'теперь в саже' : 'уже ни при чём' : n === 1 ? 'крутит против стрелки' : n === 2 ? 'и опять против стрелки' : 'и снова')))); }
      if (act?.type === 'end' && fresh('end', 1)) {
        const { how, tricks, slips, mole } = game.reveal, total = w.snaps.length, p = person(mole);
        $('end').className = how === 'escaped' ? 'mole' : 'crew'; $('end').replaceChildren(h('strong', how === 'escaped' ? 'Крот победил' : 'Бригада победила'), h('p', { plan: `План ${w.crystals > game.plan ? 'перевыполнен' : 'готов'}: ${w.crystals} из ${game.plan}`, caught: 'Крот пойман', escaped: `Крот не пойман, план сорван: ${w.crystals} из ${game.plan}` }[how]),
          h('div.sums', h('div.who', chip(p), h('span', p.name)), [['Порвал крот', tricks], ['Лопнули сами', Math.max(0, total - tricks - slips)], ['По ошибке', slips]].map(([label, n]) => h('div', h('b', String(n)), h('span', label)))));
      }
    },
  };
}
