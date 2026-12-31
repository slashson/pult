// Картинка в карточке вопроса, а на её обороте картинка или видео с ответом. Верный ответ переворачивает снимок.
const $ = id => document.getElementById(id), W = 84, H = 49.2, film = name => name.endsWith('.mp4'), file = name => `pics/${film(name) ? name : `${name}.webp`}`; // W и H: самый большой снимок, в rem
const BANG = { 'glass.mp4': 1.72, 'nuts.mp4': 2.62, 'bowling.mp4': 1.72, 'paper.mp4': 4.82 }; // видео немые, взрыв озвучиваем сами: на какой секунде он случается

export function pictures(game, tell) {
  const { S } = game, ready = new Map(); let wave = null, now = null, turned = false, reel = null, shows = 0, quiet = true; // reel: видео, которое сейчас идёт
  function take(name) {
    if (ready.has(name)) return ready.get(name); const el = document.createElement(film(name) ? 'video' : 'img');
    if (film(name)) { Object.assign(el, { muted: true, playsInline: true, preload: 'auto' }); el.onended = () => { if (reel === el && ++shows < 2 && el.duration < 5) roll(); }; } // короткое показываем дважды
    else el.decoding = 'sync'; // иначе после переворота снимок появится на миг позже рамки
    el.src = file(name); ready.set(name, el); return el;
  }
  // Файлы всей волны просим, пока на экране её название. Раскрываем снимок, когда вопрос уже выбран
  function ahead() { wave = S.themes; ready.clear(); for (const t of wave) for (const c of t.cells) if (!c.done) for (const name of [c.pic, c.shot]) if (name) take(name); }
  function open(q) { now = q; for (const [side, name] of [['front', q?.pic], ['back', q?.shot]]) { const el = name ? take(name) : null; $(side).replaceChildren(...el ? [el] : []); el?.decode?.().catch(() => {}); } }
  function roll() { quiet = !(now.shot in BANG); reel.currentTime = 0; reel.play().catch(() => {}); }
  // Рамка одна на обе стороны, поэтому при перевороте слова рядом не прыгают
  function measure() {
    let w = 0; for (const el of [$('front').firstChild, $('back').firstChild]) { if (!el) continue; const a = el.naturalWidth || el.videoWidth, b = el.naturalHeight || el.videoHeight; if (!a) continue; const k = Math.min(W / a, H / b); w = Math.max(w, a * k); if (!el.style.width) el.style.cssText = `width:${(a * k).toFixed(2)}rem;height:${(b * k).toFixed(2)}rem`; }
    const text = `${(w || W).toFixed(2)}rem`; if ($('shot').style.width !== text) $('shot').style.width = text;
  }
  return {
    draw(on) {
      if (S.themes !== wave && S.themes.length) ahead(); if (S.q !== now) open(S.q); const q = on ? S.q : null, answer = !!q?.shot && S.phase === 'reveal', card = $('card').classList;
      card.toggle('pic', !!q && (!!q.pic || answer)); card.toggle('late', !!q && !q.pic); $('flip').classList.toggle('turned', answer); if (q?.pic || q?.shot) measure();
      if (turned !== answer) { turned = answer; if (answer) tell({ type: 'turn' }); }
      const el = answer && film(q.shot) && S.total - S.left > .7 ? $('back').firstChild : null; if (el !== reel) { reel?.pause(); reel = el; if (el) { shows = 0; roll(); } } // .7: снимок уже повернулся
      if (reel && !quiet && reel.currentTime >= BANG[q.shot]) { quiet = true; tell({ type: 'bang' }); }
    },
  };
}
