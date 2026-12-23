// Надписи поверх стола: карточки игроков по бокам, номера над кружками, лента падений, объявления
import * as N from './numbers.js';
const $ = id => document.getElementById(id), make = (tag, cls, parent) => { const el = document.createElement(tag); if (cls) el.className = cls; parent?.append(el); return el; };
const text = (el, s) => { if (el.textContent !== String(s)) el.textContent = s; }, icon = id => `<svg><use href="/sdk/icons.svg#${id}"/></svg>`;
const LOOSE = [['Стол победил всех', 'Никто не устоял'], ['Одни осколки', 'Никто не устоял']];

export function hud(game, scene) {
  const { S } = game, cards = [], tags = new Map(), pops = [], feed = [];
  const who = id => S.seats.find(p => p.id === id), nobody = '#b9bcc6';
  const label = id => { const p = who(id), b = document.createElement('b'); b.style.setProperty('--c', p?.color ?? nobody); b.textContent = p ? `${p.number}. ${p.name}` : 'Ничья кружка'; return b; };
  function say(...parts) { const el = make('div'); el.append(...parts); $('feed').append(el); feed.push({ el, left: 2.6 }); if (feed.length > 2) feed.shift().el.remove(); }

  const powers = m => { if (!m || m.out) return null; const on = Object.keys(N.ITEMS).filter(k => k === 'shield' ? m.shield : m[k] > 0 && N.ITEMS[k].time); return on.length ? ['star', on.map(k => N.ITEMS[k].title).slice(0, 1) + (on.length > 1 ? ` +${on.length - 1}` : '')] : null; }; // что сейчас действует на кружку
  function drawCards() {
    $('cards').hidden = S.phase === 'choose';
    S.seats.forEach((p, i) => {
      let c = cards[i]; if (!c) { const el = make('div', 'card', $('cards')); c = cards[i] = { el, name: make('span', 'name', el), score: make('b', 'score', el), plus: make('b', 'plus', el), state: make('div', 'state', el) }; }
      const right = i % 2, row = i >> 1, m = S.mugs.find(m => m.id === p.id), here = Pult.players.some(q => q.id === p.id), hand = S.hands.has(p.id);
      c.el.classList.toggle('right', !!right); c.el.classList.toggle('out', hand); c.el.classList.toggle('away', !here || !p.online && !p.computer);
      c.el.style.cssText = `--c:${p.color};${right ? 'right' : 'left'}:4rem;top:${18 + row * 18.6}rem`;
      text(c.name, `${p.number}. ${p.name}`); text(c.score, game.score(p.id)); const got = S.gained.get(p.id); text(c.plus, got ? `+${got}` : '');
      const state = !here ? ['exit', 'Нет в игре'] : hand ? ['star', 'Орехи'] : powers(m) ?? (m?.spare ? ['', 'Две кружки'] : ['', 'Одна кружка']), key = state.join(); if (c.key !== key) { c.key = key; c.state.innerHTML = state[0] ? icon(state[0]) : ''; c.state.append(state[1]); }
    });
  }
  function drawTags() {
    const seen = new Set(), early = S.phase === 'choose' || S.phase === 'intro' && S.left > 1.3, full = S.phase === 'intro' || S.phase === 'idle' || S.phase === 'play' && S.time < 1.5;
    const put = (p, at, hand) => {
      seen.add(p.id); let t = tags.get(p.id); if (!t) { const el = make('div', 'tag', $('tags')); tags.set(p.id, t = { el, n: el.appendChild(document.createTextNode('')), name: make('span', '', el) }); }
      if (t.n.data !== String(p.number)) t.n.data = p.number; text(t.name, full && !hand ? p.name : ''); t.name.hidden = !full || !!hand; t.el.className = `tag${hand ? ' hand' : ''}${hand?.cool > 0 ? ' wait' : ''}`; t.el.style.setProperty('--c', p.color); const rem = Math.min(innerWidth / 192, innerHeight / 108), side = 36 * rem; t.el.style.transform = `translate(${Math.max(side, Math.min(innerWidth - side, at.x))}px,${Math.max(3 * rem, Math.min(innerHeight - 3 * rem, at.y))}px) translate(-50%,-50%)`; // под карточки по бокам бирка не заходит
    };
    $('tags').classList.toggle('early', early); // сначала читают задание, потом ищут себя
    for (const m of S.mugs) if (m.player && !m.smashed) put(m.player, scene.at(m.x, m.h + 4.1 * m.r / N.MUG, m.y)); 
    for (const [id, h] of S.hands) { const p = Pult.players.find(p => p.id === id); if (p) put(p, scene.at(Math.cos(h.a) * 12.7, .4, Math.sin(h.a) * 12.7), h); }
    for (const [id, t] of tags) if (!seen.has(id)) { t.el.remove(); tags.delete(id); }
  }
  /* выбор локации: пять карточек внизу, над ними сама локация */
  const CHOICES = [...Object.entries(N.ARENAS), ['any', { title: 'Всё равно', text: 'Решит большинство' }]], picks = new Map();
  function drawVote() {
    const on = S.phase === 'choose'; $('vote').hidden = !on; if (!on) return;
    if (!picks.size) { make('h2', '', $('vote')).textContent = 'Где играем?'; const row = make('div', 'row', $('vote')); CHOICES.forEach(([id, a], i) => { const el = make('div', 'place', row); make('b', '', el).textContent = `${i + 1}. ${a.title}`; make('p', '', el).textContent = a.text; picks.set(id, { el, who: make('div', 'who', el), key: '' }); }); picks.time = make('div', 'time', $('vote')); }
    for (const [id, c] of picks) { c.el.classList.toggle('now', id === S.arena); const voters = Pult.players.filter(p => S.votes.get(p.id) === id), key = voters.map(p => p.number + p.color).join(); if (c.key !== key) { c.key = key; c.who.replaceChildren(...voters.map(p => { const i = make('i'); i.textContent = p.number; i.style.background = p.color; return i; })); } }
    picks.time.style.transform = `scaleX(${Math.max(0, S.left / N.CHOOSE)})`;
  }
  function drawBanner() {
    let round = '', title = '', sub = '';
    if (S.phase === 'intro' && S.left > 1.3) { round = S.round === S.rounds ? 'Финал' : `Раунд ${S.round} из ${S.rounds}`; title = S.rule.title; sub = S.rule.text; }
    if (S.phase === 'play' && S.time < .7) title = 'Дзынь!';
    if (S.phase === 'over' && S.left < 4.3 && S.result) {
      const p = who(S.result.winner), first = who(S.result.first);
      round = p ? 'На столе' : LOOSE[S.round % 2][1]; title = p ? p.name : LOOSE[S.round % 2][0];
      if (S.solo) sub = p ? 'Стол ваш' : 'Этот раунд за чужими кружками'; else if (first) sub = first.id === S.result.winner ? '' : `Тост говорит: ${first.name}`;
    }
    $('banner').classList.toggle('on', !!title); if (title) $('banner').classList.toggle('low', S.phase === 'over'); text($('round'), round); text($('title'), title); text($('text'), sub); const p = S.phase === 'over' && who(S.result?.winner); $('title').style.color = p ? p.color : '';
  }
  const pop = (id, s, x, y, word) => { const el = make('b', word ? 'pop word' : 'pop', $('tags')); el.textContent = s; el.style.setProperty('--c', who(id)?.color ?? nobody); pops.push({ el, x, y, t: 0, up: word ? 5.6 : 2 }); };

  return {
    event(e) {
      if (e.type === 'intro') { for (const f of feed) f.el.remove(); feed.length = 0; }
      if (e.type === 'drop') { if (e.by) { say(label(e.by), ' сбивает: ', label(e.id)); pop(e.by, `+${e.n}`, e.x * .94, e.y * .94); } else if (who(e.id)) say(label(e.id), ' летит без помощи'); }
      if (e.type === 'pick') pop(e.id, N.ITEMS[e.kind].title, e.x, e.y, true); if (e.type === 'save') pop(e.id, 'Спасение!', e.x, e.y, true);
      if (e.type === 'boom') say('Бабах! ', label(e.id));
    },
    draw(dt) {
      drawCards(); drawTags(); drawBanner(); drawVote();
      for (const f of [...feed]) if ((f.left -= dt) <= 0) { f.el.remove(); feed.splice(feed.indexOf(f), 1); }
      for (const p of [...pops]) { p.t += dt; const a = scene.at(p.x, p.up + p.t * 3, p.y); p.el.style.transform = `translate(${a.x}px,${a.y}px) translate(-50%,-50%) scale(${Math.min(1, p.t * 7)})`; p.el.style.opacity = Math.min(1, (1.3 - p.t) * 3); if (p.t > 1.3) { p.el.remove(); pops.splice(pops.indexOf(p), 1); } }
      text($('keys'), Pult.players[0]?.computer && Pult.players.length === 1 && S.phase !== 'over' ? S.phase === 'choose' ? '' : 'Мышь: зажмите, ведите и отпустите. Щелчок: упор. Стрелки: быстрый толчок' : '');
    },
  };
}
