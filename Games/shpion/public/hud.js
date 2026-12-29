// Слова поверх сцены: заголовок, часы и таблички игроков. Говорит только то, что можно знать всем.
import { PLACES } from './places.js';

const $ = id => document.getElementById(id), ASK = ['Как часто вы здесь бываете?', 'Что вы сюда надели?', 'Кто тут главный?', 'Сюда пускают с детьми?', 'Чем здесь пахнет?', 'Сколько стоит вход?', 'Что здесь делают ночью?', 'Вы бы привели сюда бабушку?', 'Здесь громко?', 'Что вы видите вокруг?', 'Здесь можно поесть?', 'Вам за это платят?', 'Что сюда брать нельзя?', 'Здесь можно уснуть?', 'Сюда приходят одни?', 'Что тут может пойти не так?'];
const icon = name => `<svg><use href="${['eye', 'vote'].includes(name) ? '#' : '/sdk/icons.svg#'}${name}"/></svg>`;

export function hud(game, solo) {
  const plates = new Map(game.seats.map(s => { const el = document.createElement('div'); el.className = 'plate'; el.innerHTML = '<div class="top"><span class="num"></span><span class="pts"></span></div><div class="name"></div>'; $('plates').append(el); return [s.id, el]; }));
  $('plates').classList.toggle('many', game.seats.length > 6);
  const said = {}, set = (id, text) => { if (said[id] === text) return false; said[id] = text; $(id).textContent = text; return true; };
  const name = id => game.seats.find(s => s.id === id)?.player.name ?? '', place = id => PLACES[id][0], questions = [...ASK].sort(() => Math.random() - .5), votes = n => `${n} ${Pult.plural(n, ['голос', 'голоса', 'голосов'])}`;

  // Заголовок, строка над ним, пояснение, строка над табличками
  function words() {
    const { phase, reveal } = game, t = game.now - game.since, first = game.round === 1;
    if (phase === 'lobby') return { title: '' };
    if (phase === 'mix') {
      const show = first ? 2.2 : 1.4, hide = first ? 5.1 : 4;
      if (t < show) return { kicker: `Раунд ${game.round} из ${game.rounds}`, title: first ? 'Шпион' : 'Собираем карты' }; if (t < hide) return { title: 'Вы в одном из этих мест', text: first ? 'В каком именно, будет на вашей карте' : '' }; if (first && t < hide + 1.8) return { title: 'И один шпион', text: 'Он не знает, где вы' };
      return t < (first ? hide + 2.9 : hide + 1.1) ? { title: '' } : { title: 'Тасуем', text: 'Жмите на колоду в телефоне: помогайте!' };
    }
    if (phase === 'deal') return { title: 'Раздаём' };
    if (phase === 'look') return { title: 'Откройте свою карту', text: 'Она в телефоне. Нажмите, посмотрите и спрячьте', clock: true };
    if (phase === 'talk') {
      const n = Math.floor((t - 14) / 9), calls = game.calls.size, more = calls ? `Готовы голосовать: ${calls} из ${game.need}` : '';
      if (solo) return { side: true, clock: true, title: 'Разговор', text: 'Боты молчат. Готовы? Нажмите «Голосовать»', hint: more };
      if (game.left <= 15) return { side: true, clock: true, title: 'Время заканчивается', text: 'Кого вы подозреваете?', hint: more }; if (n < 0) return { side: true, clock: true, title: `Начинает: ${name(game.first)}`, text: 'Спросите любого про это место. Кто ответил, спрашивает дальше', hint: more };
      return { side: true, clock: true, title: 'Спрашивайте друг друга', text: `Например: «${questions[n % questions.length]}»`, hint: more };
    }
    if (phase === 'vote') return { title: 'Кто шпион?', text: 'Выберите на телефоне', clock: true };
    if (phase === 'give') return { kicker: game.how === 'named' ? 'Шпион раскрыл себя и называет место' : '', title: 'Верните карты', text: 'Смахните карту вверх, прямо в телевизор' };
    if (phase === 'split') return { title: game.votes.size ? 'Голоса разделились' : 'Никто не голосовал', text: 'Шпион остаётся на свободе' };
    if (phase === 'drum') return t < 1.4 ? { title: 'Считаем голоса' } : { kicker: votes([...game.votes.values()].filter(v => v === game.accused).length), title: `Под подозрением: ${name(game.accused)}` };
    if (phase === 'shown') return t < .55 ? { kicker: said.kicker, title: said.title } : game.shown.spy ? { title: `Попался шпион: ${name(game.shown.id)}` } : { title: `${name(game.shown.id)}: не шпион`, text: 'Вы ошиблись' };
    if (phase === 'unmask') return t < (game.how === 'named' || game.how === 'split' ? 1.05 : 1.45) ? { title: 'А шпион…' } : { title: `Шпион: ${name(reveal.spy)}` };
    if (phase === 'guess') return { clock: true, side: true, title: 'Последний шанс шпиона', text: game.aim === null ? 'Угадает место: победит' : `Шпион думает на «${place(game.list[game.aim])}»` };
    if (phase === 'verdict') {
      const { won, how, guess, right } = reveal, real = `Место: ${place(reveal.place)}`;
      return { kicker: real, title: won === 'agents' ? 'Агенты победили' : 'Шпион победил', text: how === 'fled' ? `Шпион вышел из игры: ${name(reveal.spy)}` : right ? 'Место названо верно' : guess ? `Шпион назвал «${place(guess)}» и ошибся` : how === 'caught' ? 'Шпион не назвал место' : `Шпион: ${name(reveal.spy)}` };
    }
    return { title: 'Карты сданы', text: `За все игры: агенты ${game.wins.agents}, шпионы ${game.wins.spies}` };
  }
  const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

  function plate(s, el) {
    const h = game.hands.get(s.id), { phase } = game, p = s.player, gain = game.phase === 'verdict' && game.now - game.since > 1.3 ? game.gains.get(s.id) ?? 0 : 0;
    let mark = '', kind = '', on = false; if (!s.gone && h) {
      if (['deal', 'look'].includes(phase) && h.dealt) [mark, kind, on] = h.open ? ['eye', '', true] : h.seen ? ['check', 'done'] : ['phone', 'live', true];
      if (phase === 'talk') [mark, kind, on] = h.open ? ['eye', ''] : game.calls.has(s.id) ? ['vote', 'done'] : game.first === s.id && game.now - game.since < 14 ? ['mic', 'live', true] : [];
      if (phase === 'vote') [mark, kind] = game.votes.has(s.id) ? ['check', 'done'] : ['vote', 'live']; if (phase === 'give') [mark, kind] = h.given ? ['check', 'done'] : ['up', 'live'];
      if (phase === 'drum') on = game.accused === s.id && game.now - game.since > 1.4; if (phase === 'shown') on = game.shown.id === s.id; if (phase === 'guess' || phase === 'verdict') on = game.reveal.spy === s.id;
    }
    el.style.setProperty('--c', p.color); el.className = `plate${on ? ' on' : ''}${s.gone ? ' gone' : p.online ? '' : ' away'}`; const [num, pts] = el.firstChild.children, title = el.children[1], points = game.points.get(s.id) - (gain || phase !== 'verdict' ? 0 : game.gains.get(s.id) ?? 0);
    if (num.textContent !== String(p.number)) num.textContent = p.number; if (pts.textContent !== String(points)) pts.textContent = points; if (title.textContent !== p.name) { title.textContent = p.name; title.classList.toggle('long', [...p.name].length > 9); }
    const key = `${mark ?? ''} ${kind ?? ''} ${gain}`; if (el.dataset.key !== key) { el.dataset.key = key; el.firstChild.querySelector('svg')?.remove(); el.querySelector('.plus')?.remove(); if (gain) el.insertAdjacentHTML('beforeend', `<b class="plus">+${gain}</b>`); else if (mark) { el.firstChild.insertAdjacentHTML('beforeend', icon(mark)); el.firstChild.lastChild.setAttribute('class', kind ?? ''); } }
  }
  return {
    // Середина таблички на экране, от −1 до 1
    at(id) { const r = plates.get(id).getBoundingClientRect(); return innerWidth ? (r.left + r.width / 2) / innerWidth * 2 - 1 : 0; },
    draw() {
      const w = words(), left = game.phase === 'talk' ? game.left : Math.min(game.left, 99); document.body.classList.toggle('side', !!w.side); document.body.classList.toggle('mix', ['lobby', 'mix', 'finale'].includes(game.phase)); document.body.classList.toggle('calm', !!Pult.settings.calm);
      const a = set('kicker', w.kicker ?? ''), b = set('title', w.title ?? ''); set('text', w.text ?? ''); set('hint', w.hint ?? ''); if (a || b) { $('words').classList.remove('in'); void $('words').offsetWidth; $('words').classList.add('in'); }
      $('clock').hidden = !w.clock; if (w.clock) { set('clock', clock(Math.ceil(left))); $('clock').classList.toggle('hot', left <= 10); }
      for (const s of game.seats) plate(s, plates.get(s.id));
    },
  };
}
