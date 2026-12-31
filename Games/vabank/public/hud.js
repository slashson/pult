// Надписи поверх студии. Каждый кадр из состояния партии, в страницу уходит только то, что изменилось
import { BET_FIRST, MODS, SIDES, STEP, TIME, WHEEL, money, pays, sideOf } from './rules.js';
import { pictures } from './pictures.js';
const $ = id => document.getElementById(id), put = (el, text) => { text = String(text ?? ''); if (el.textContent !== text) el.textContent = text; }, cls = (el, name, on) => { if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); };
const tint = (el, color) => { if (el.style.getPropertyValue('--c') !== (color ?? '')) color ? el.style.setProperty('--c', color) : el.style.removeProperty('--c'); };
const NAMES = ['Волна 1', 'Волна 2', 'Волна 3', 'Финал'], CROWD = ['', '', 'двое', 'трое', 'четверо', 'пятеро', 'шестеро', 'семеро'];

export function hud(game, tell) {
  const { S, find, say, score } = game, men = new Map(), shown = new Map(), shots = pictures(game, tell); document.documentElement.classList.toggle('calm', !!Pult.settings.calm); let chips = '', titled = '', placed = '';
  const sides = Object.fromEntries(Object.entries(SIDES).map(([id, { name }]) => { const el = document.createElement('div'), [spot, label, pay, who] = ['i', 'span', 'b', 'em'].map(t => document.createElement(t)); el.className = `side ${id}`; label.textContent = name; el.append(spot, label, pay, who); $('sides').append(el); return [id, { el, pay, who }]; }));
  const TITLES = {
    host: () => ['Кто ведущий?', 'Нажмите «Я ведущий». Он читает вопросы и судит, остальные отвечают'],
    length: () => ['Какую партию играем?', `Выбирает ${find(S.host)?.name ?? ''}: свайп и касание`],
    intro: () => S.final ? ['Финал', 'Убираем темы по одной. На последнюю поставьте сколько не жалко'] : [NAMES[S.wave], `Вопросы от ${money(STEP[S.wave])} до ${money(STEP[S.wave] * Math.max(...S.themes.map(t => t.cells.length)))}. Где-то спрятаны сюрпризы`],
    mod: () => S.total - S.left > 1.3 ? [MODS[S.mod].name, MODS[S.mod].text] : ['', ''],
    target: () => [MODS[S.mod].need, ''], effect: () => [MODS[S.mod].name, S.note],
    last: () => [S.final.theme.name, S.final.queue.length ? 'Последняя тема. Готовьте ставки' : 'Ставить некому: ни у кого нет баллов'],
    win: () => { const top = game.order(), tie = top.filter(p => score(p.id) === score(top[0].id)); return tie.length > 1 ? ['Ничья!', tie.map(say).join(', ')] : [say(top[0]), `${money(score(top[0].id))} и победа`]; },
  };
  function draw(dt) {
    const { phase, q, final: F } = S, turn = phase === 'reveal' ? game.nextUp() : find(S.turn), who = find(S.answerer); if (document.body.dataset.phase !== phase) document.body.dataset.phase = phase;
    put($('wave'), ['host', 'length'].includes(phase) ? 'Ва-банк' : NAMES[S.wave]); const choosing = turn && ({ pick: 'Выбирает', target: 'Решает', reveal: 'Дальше выбирает', strike: 'Вычёркивает' })[phase];
    put($('turn'), S.edit ? 'Ведущий правит баллы' : choosing ? `${choosing} ${say(turn)}` : ''); tint($('turn'), S.edit ? '#ffd45e' : choosing ? turn.color : null);

    /* крупно посередине */
    const [title, text] = TITLES[phase]?.() ?? ['', '']; put($('title'), title); put($('text'), text); if (titled !== title) { titled = title; $('title').classList.remove('pop'); if (title) { void $('title').offsetWidth; $('title').classList.add('pop'); } }
    const list = phase === 'length' ? S.lengths.map((l, i) => ({ text: l.name, note: l.note, on: i === S.length })) : phase === 'target' ? S.targets.map(find).filter(Boolean).map((p, i) => ({ text: say(p), note: money(score(p.id)), on: i === S.aim, color: p.color })) : [], key = JSON.stringify(list);
    if (key !== chips) { chips = key; $('chips').replaceChildren(...list.map(c => { const el = document.createElement('div'), small = document.createElement('small'); el.className = `chip${c.on ? ' on' : ''}`; el.textContent = c.text; small.textContent = c.note; el.append(small); if (c.on) tint(el, c.color); return el; })); }

    /* карточка вопроса */
    const luck = !!q?.luck && ['wheel', 'spin', 'reveal'].includes(phase), onCard = !luck && ['buzz', 'answer', 'reveal', 'bet', 'write', 'verdict', 'result', 'truth'].includes(phase); shots.draw(onCard && !F); cls($('card'), 'on', onCard); cls($('luck'), 'on', luck);
    if (onCard) {
      put($('theme'), F ? F.theme.name : q.theme); put($('price'), F ? '' : money(q.price)); put($('badge'), !F && S.mod ? MODS[S.mod].name : '');
      const answer = F && ['verdict', 'result'].includes(phase) ? F.answers.get(S.answerer) || 'Ответа нет' : null, ask = F ? phase === 'bet' && BET_FIRST ? 'Делайте ставки!' : answer ?? F.theme.text : q.ask; put($('ask'), ask); cls($('ask'), 'long', ask.length > ($('card').classList.contains('pic') ? 56 : 90)); cls($('ask'), 'huge', ask.length > 125);
      const truth = phase === 'reveal' ? q.answer : phase === 'truth' ? F.theme.answer : ''; put($('answer'), truth); cls($('answer'), 'long', truth.length > 27 || truth.split(' ').some(word => word.length > 14));
      const left = Math.ceil(phase === 'answer' ? S.left - TIME.judge : S.left), done = F && F.queue.filter(id => find(id) && (phase === 'bet' ? F.bets.get(id)?.done : F.answers.has(id))).length, all = F?.queue.filter(find).length; let line = '', color = null;
      if (phase === 'buzz') line = S.last && !S.last.right ? `${q.task ? 'Не засчитано' : 'Неверно'}: ${find(S.last.id)?.name ?? ''}. Кто ещё?` : q.only ? `Только: ${q.only.map(find).filter(Boolean).map(say).join(' и ')}` : q.task ? 'Жмите, кто готов!' : 'Жмите, кто знает!';
      if (phase === 'answer') { line = left > 0 ? `Отвечает ${say(who)}` : `Время! ${say(who)}`; color = who.color; }
      if (phase === 'reveal') { const p = find(S.winner); line = p ? `${say(p)}: +${money(S.last?.d ?? 0)}` : q.task ? 'Никто не взялся' : 'Никто не ответил'; color = p?.color; }
      if (phase === 'bet') line = `Поставили: ${done} из ${all}`; if (phase === 'write') line = `Ответили: ${done} из ${all}`;
      if (phase === 'verdict') { line = `Ответ: ${say(who)}`; color = who.color; }
      if (phase === 'result') { const p = find(S.last.id); line = `${S.last.right ? 'Верно' : 'Неверно'}, ставка ${money(Math.abs(S.last.d))}`; color = p?.color; }
      put($('who'), line); tint($('who'), color); cls($('who'), 'plain', !color);
      const max = phase === 'answer' ? S.total - TIME.judge : S.total, part = Math.max(0, Math.min(1, (phase === 'answer' ? S.left - TIME.judge : S.left) / max)); $('time').style.transform = `scaleX(${part.toFixed(4)})`; cls($('time'), 'hot', left <= 5); $('track').style.visibility = ['buzz', 'answer', 'bet', 'write'].includes(phase) ? '' : 'hidden';
    }

    /* «Лудка»: справа от колеса три ставки. Кто куда поставил, видно, только когда менять уже нельзя */
    if (luck) {
      const { bets, side } = q, here = game.here(), done = here.filter(p => bets.has(p.id)).length, open = phase !== 'wheel' || q.full, won = here.filter(p => side && bets.get(p.id) === side), sum = side && money(pays(side, q.price));
      put($('luckname'), q.theme); put($('luckprice'), money(q.price)); put($('luckask'), !open ? q.ask : phase !== 'reveal' ? 'Ставки сделаны' : side ? q.answer : 'Никто не поставил'); cls($('luckask'), 'big', !!side);
      put($('luckwho'), phase === 'wheel' ? `Поставили: ${done} из ${here.length}` : !side ? '' : !won.length ? 'Никто не угадал' : won.length === 1 ? `${say(won[0])}: +${sum}` : `Угадали ${CROWD[won.length]}: +${sum} каждому`); tint($('luckwho'), won.length === 1 ? won[0].color : null); cls($('luckwho'), 'plain', won.length !== 1);
      for (const [id, s] of Object.entries(sides)) { put(s.pay, `+${money(pays(id, q.price))}`); cls(s.el, 'won', side === id); cls(s.el, 'lost', side && side !== id); }
      const list = JSON.stringify(open ? [...bets].filter(([id]) => here.some(p => p.id === id)) : 'шансы'); if (list !== placed) { placed = list; for (const [id, s] of Object.entries(sides)) s.who.replaceChildren(...open ? JSON.parse(list).filter(([, x]) => x === id).map(([id]) => { const el = document.createElement('u'), p = find(id); el.textContent = p.number; tint(el, p.color); return el; }) : [`${WHEEL.filter((_, i) => sideOf(i) === id).length} из ${WHEEL.length}`]); }
      $('lucktime').style.transform = `scaleX(${Math.max(0, S.left / S.total).toFixed(4)})`; cls($('lucktime'), 'hot', S.left <= 5); $('lucktrack').style.visibility = open ? 'hidden' : '';
    }

    /* люди */
    const box = $('people'); S.seats.forEach((p, i) => {
      if (!men.has(p.id)) { const el = document.createElement('div'); el.className = 'man'; el.append(document.createElement('span'), document.createElement('b')); men.set(p.id, el); } const el = men.get(p.id); if (box.children[i] !== el) box.insertBefore(el, box.children[i] ?? null);
      const real = score(p.id), was = shown.get(p.id) ?? real, now = dt ? Math.abs(real - was) < 6 ? real : was + (real - was) * (1 - Math.exp(-dt / .14)) : real; shown.set(p.id, now); const here = find(p.id), text = money(Math.round(now));
      put(el.children[0], p.name); put(el.children[1], text); cls(el.children[1], 'long', text.length > 7); tint(el, p.color); cls(el, 'low', real < 0); cls(el, 'away', !here?.online); cls(el, 'hot', S.answerer === p.id || luck && (phase === 'wheel' ? q.bets.has(p.id) : phase === 'reveal' && q.side && q.bets.get(p.id) === q.side) || ['pick', 'strike', 'target'].includes(phase) && S.turn === p.id || phase === 'win' && S.champion === p.id); cls(el, 'edit', S.edit && game.here()[S.edit.i]?.id === p.id);
    });
    for (const [id, el] of men) if (!S.seats.some(p => p.id === id)) { el.remove(); men.delete(id); }
  }
  return { draw };
}
