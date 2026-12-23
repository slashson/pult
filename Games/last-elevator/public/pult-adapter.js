'use strict';
/* «Последний лифт» внутри «Пульта». Лаунчер подключает этот файл последним, сама игра о нём не знает и работает отдельно как раньше.
   Меню, пауза, итоги и связь с телефоном здесь от «Пульта», поэтому свои у игры спрятаны. */
(() => {
  const css = document.createElement('style');
  css.textContent = `#menu, #end, #pause, #mute, #join, #soundHint { display: none !important; }
    #hud { zoom: var(--zoom, 1); } #bubble { font-size: calc(18px * var(--zoom, 1)); max-width: calc(320px * var(--zoom, 1)); }
    .by-phone .act small { display: none; } .by-phone #view { cursor: none; }`;
  document.head.append(css);
  // Надписи рассчитаны на монитор, на телевизоре их смотрят с трёх метров
  const fit = () => document.documentElement.style.setProperty('--zoom', Math.max(1, innerHeight / 720));
  addEventListener('resize', fit); fit();

  /* ---------- время: цикл игры останавливаем и крутим сами, тогда пауза и отсчёт работают без её участия ---------- */
  frame = () => {};
  Pult.loop(dt => {
    if (dt) { control(); tick(dt); }
    const maniac = G.group.find(m => m.saw), gain = Math.max(.0001, (Pult.settings.sounds / 10) ** 1.5);
    if (dt) Sound.saw(maniac ? clamp(1.1 + maniac.g.position.z / 16, .25, 1) : 0);
    if (Sound.master && Sound.master.gain.value !== gain) Sound.master.gain.value = gain;
    draw(dt);
    if (dt) pads();
  });
  // Её собственная пауза: по P, по Esc и когда вкладку спрятали
  document.addEventListener('visibilitychange', e => e.stopImmediatePropagation(), true);
  addEventListener('keydown', e => { if (['KeyP', 'KeyM'].includes(e.code)) e.stopImmediatePropagation(); }, true);

  /* ---------- телефон: фонарик и кнопки ---------- */
  const player = Pult.players[0], phone = player && !player.computer;
  document.body.classList.toggle('by-phone', !!phone);
  let was = '', stops = 0, moving = false, chased = false;

  // Мышь тоже ведёт луч, поэтому телефон слушаем, только когда он двигается
  function control() {
    if (!phone) return;
    const now = `${player.x} ${player.y} ${player.touching}`;
    if (now === was) return;
    was = now; ptr.x = player.x; ptr.y = -player.y; ptr.down = player.touching;
  }
  const BUTTONS = { close: ['Закрыть', 'lock'], ask: ['Спросить', 'mic'], enter: ['Впустить', 'check'], left: ['Левого', 'left'], right: ['Правого', 'right'] };
  function pads() {
    if (moving && !G.moving) stops++; // приехали: луч снова по центру, а нажатие с прошлого этажа не сработает
    moving = !!G.moving;
    const chase = G.phase === 'decide' && G.kind === 'saw' && G.group.length > 0;
    if (chase && !chased) player.vibrate([200, 60, 200]);
    chased = chase;
    if (!phone) return;
    const duel = G.phase === 'decide' && G.kind === 'duel', can = id => !$('hud').hidden && !$(id).disabled && !$(id).hidden;
    player.pad({ type: 'tilt', mode: 'aim', key: stops, title: 'Свети телефоном', text: 'Наклон ведёт луч, палец приближает',
      buttons: ['close', 'ask', ...duel ? ['left', 'right'] : ['enter']].map(id => ({ id, label: BUTTONS[id][0], icon: BUTTONS[id][1], enabled: can(id) })) });
  }
  Pult.on('press', ({ button }) => { if (button === 'ask') ask(); else press(button); });
  for (const [name, pattern] of [['heart', 40], ['bang', 120], ['ding', 30], ['scream', [400, 80, 500]]]) {
    const own = Sound[name]; Sound[name] = function () { player.vibrate(pattern); return own.call(this); };
  }

  /* ---------- начало и конец ---------- */
  Pult.on('start', () => start());
  const own = finish;
  finish = (win, killer) => {
    const { floors, blocked, left } = G.stats, saved = G.saved;
    own(win, killer);
    Pult.finish({ win, title: $('endTitle').textContent, text: $('endText').textContent, stats: [
      { label: 'Спасено людей', value: `${saved} из ${NEED}` }, { label: 'Пройдено этажей', value: floors },
      { label: 'Монстров не впустил', value: blocked }, { label: 'Осталось за дверью', value: left }] });
  };
  pads(); Pult.ready();
})();
