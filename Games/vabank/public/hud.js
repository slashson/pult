// Надписи поверх студии. Каждый кадр из состояния партии, в страницу уходит только то, что изменилось
import { BET_FIRST, MODS, STEP, TIME, money } from './rules.js';
const $ = id => document.getElementById(id), put = (el, text) => { text = String(text ?? ''); if (el.textContent !== text) el.textContent = text; }, cls = (el, name, on) => { if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); };
const tint = (el, color) => { if (el.style.getPropertyValue('--c') !== (color ?? '')) color ? el.style.setProperty('--c', color) : el.style.removeProperty('--c'); };
const NAMES = ['Волна 1', 'Волна 2', 'Волна 3', 'Финал'];

export function hud(game) {
  const { S, find, say, score } = game, men = new Map(), shown = new Map(); document.documentElement.classList.toggle('calm', !!Pult.settings.calm); let chips = '', titled = '';
  const TITLES = {
    host: () => ['Кто ведущий?', 'Нажмите «Я ведущий». Он читает вопросы и судит, остальные отвечают'],
    length: () => ['Какую партию играем?', `Выбирает ${find(S.host)?.name ?? ''}: свайп и касание`],
    intro: () => S.final ? ['Финал', 'Убираем темы по одной. На последнюю поставьте сколько не жалко'] : [NAMES[S.wave], `Вопросы от ${money(STEP[S.wave])} до ${money(STEP[S.wave] * (S.themes[0]?.cells.length ?? 1))}. Где-то спрятаны сюрпризы`],
    mod: () => S.total - S.left > 1.3 ? [MODS[S.mod].name, MODS[S.mod].text] : ['', ''],
    target: () => [MODS[S.mod].need, ''], effect: () => [MODS[S.mod].name, S.note],
    last: () => [S.final.theme.name, S.final.queue.length ? 'Последняя тема. Готовьте ставки' : 'Ставить некому: ни у кого нет баллов'],
    win: () => { const top = game.order(), tie = top.filter(p => score(p.id) === score(top[0].id)); return tie.length > 1 ? ['Ничья!', tie.map(say).join(', ')] : [say(top[0]), `${money(score(top[0].id))} и победа`]; },
  };
  function draw(dt) {
    const { phase, q, final: F } = S, turn = find(S.turn), who = find(S.answerer); if (document.body.dataset.phase !== phase) document.body.dataset.phase = phase;
    put($('wave'), ['host', 'length'].includes(phase) ? 'Ва-банк' : NAMES[S.wave]); const choosing = turn && ({ pick: 'Выбирает', target: 'Решает', strike: 'Вычёркивает' })[phase];
    put($('turn'), S.edit ? 'Ведущий правит баллы' : choosing ? `${choosing} ${say(turn)}` : ''); tint($('turn'), S.edit ? '#ffd45e' : choosing ? turn.color : null);

    /* крупно посередине */
    const [title, text] = TITLES[phase]?.() ?? ['', '']; put($('title'), title); put($('text'), text); if (titled !== title) { titled = title; $('title').classList.remove('pop'); if (title) { void $('title').offsetWidth; $('title').classList.add('pop'); } }
    const list = phase === 'length' ? S.lengths.map((l, i) => ({ text: l.name, note: l.note, on: i === S.length })) : phase === 'target' ? S.targets.map(find).filter(Boolean).map((p, i) => ({ text: say(p), note: money(score(p.id)), on: i === S.aim, color: p.color })) : [], key = JSON.stringify(list);
    if (key !== chips) { chips = key; $('chips').replaceChildren(...list.map(c => { const el = document.createElement('div'), small = document.createElement('small'); el.className = `chip${c.on ? ' on' : ''}`; el.textContent = c.text; small.textContent = c.note; el.append(small); if (c.on) tint(el, c.color); return el; })); }

    /* карточка вопроса */
    const onCard = ['buzz', 'answer', 'reveal', 'bet', 'write', 'verdict', 'result', 'truth'].includes(phase); cls($('card'), 'on', onCard);
    if (onCard) {
      put($('theme'), F ? F.theme.name : q.theme); put($('price'), F ? '' : money(q.price)); put($('badge'), !F && S.mod ? MODS[S.mod].name : '');
      const answer = F && ['verdict', 'result'].includes(phase) ? F.answers.get(S.answerer) || 'Ответа нет' : null, ask = F ? phase === 'bet' && BET_FIRST ? 'Делайте ставки!' : answer ?? F.theme.text : q.ask; put($('ask'), ask); cls($('ask'), 'long', ask.length > 90);
      put($('answer'), phase === 'reveal' ? q.answer : phase === 'truth' ? F.theme.answer : '');
      const left = Math.ceil(phase === 'answer' ? S.left - TIME.judge : S.left), done = F && F.queue.filter(id => find(id) && (phase === 'bet' ? F.bets.get(id)?.done : F.answers.has(id))).length, all = F?.queue.filter(find).length; let line = '', color = null;
      if (phase === 'buzz') line = S.last && !S.last.right ? `Неверно: ${find(S.last.id)?.name ?? ''}. Кто ещё?` : q.only ? `Только: ${q.only.map(find).filter(Boolean).map(say).join(' и ')}` : 'Жмите, кто знает!';
      if (phase === 'answer') { line = left > 0 ? `Отвечает ${say(who)}` : `Время! ${say(who)}`; color = who.color; }
      if (phase === 'reveal') { const p = find(S.winner); line = p ? `${say(p)}: +${money(S.last?.d ?? 0)}` : 'Никто не ответил'; color = p?.color; }
      if (phase === 'bet') line = `Поставили: ${done} из ${all}`; if (phase === 'write') line = `Ответили: ${done} из ${all}`;
      if (phase === 'verdict') { line = `Ответ: ${say(who)}`; color = who.color; }
      if (phase === 'result') { const p = find(S.last.id); line = `${S.last.right ? 'Верно' : 'Неверно'}, ставка ${money(Math.abs(S.last.d))}`; color = p?.color; }
      put($('who'), line); tint($('who'), color); cls($('who'), 'plain', !color);
      const max = phase === 'answer' ? S.total - TIME.judge : S.total, part = Math.max(0, Math.min(1, (phase === 'answer' ? S.left - TIME.judge : S.left) / max)); $('time').style.transform = `scaleX(${part.toFixed(4)})`; cls($('time'), 'hot', left <= 5); $('track').style.visibility = ['buzz', 'answer', 'bet', 'write'].includes(phase) ? '' : 'hidden';
    }

    /* люди */
    const box = $('people'); S.seats.forEach((p, i) => {
      if (!men.has(p.id)) { const el = document.createElement('div'); el.className = 'man'; el.append(document.createElement('span'), document.createElement('b')); men.set(p.id, el); } const el = men.get(p.id); if (box.children[i] !== el) box.insertBefore(el, box.children[i] ?? null);
      const real = score(p.id), was = shown.get(p.id) ?? real, now = dt ? Math.abs(real - was) < 6 ? real : was + (real - was) * (1 - Math.exp(-dt / .14)) : real; shown.set(p.id, now); const here = find(p.id), text = money(Math.round(now));
      put(el.children[0], p.name); put(el.children[1], text); cls(el.children[1], 'long', text.length > 7); tint(el, p.color); cls(el, 'low', real < 0); cls(el, 'away', !here?.online); cls(el, 'hot', S.answerer === p.id || ['pick', 'strike', 'target'].includes(phase) && S.turn === p.id || phase === 'win' && S.champion === p.id); cls(el, 'edit', S.edit && game.here()[S.edit.i]?.id === p.id);
    });
    for (const [id, el] of men) if (!S.seats.some(p => p.id === id)) { el.remove(); men.delete(id); }
  }
  return { draw };
}
