// Образец игры для «Пульта». Скопируйте его командой: npm run new-game -- имя "Название"
const ROUNDS = 5, LATE = 1.5; // раундов в партии, секунд на нажатие
const $ = id => document.getElementById(id);

// Всё, что игра знает о партии. Экран рисуется только отсюда.
const state = { round: 0, phase: 'wait', at: 0, winner: null, scores: new Map(), notes: new Map() }; // phase: wait → go → done
let best = Pult.storage.get('best', null); // рекорд прошлых партий, мс
const seats = [...Pult.players]; // места на экране раздаём один раз: кто-то уйдёт, а остальные останутся, где были

function nextRound() {
  if (state.round === ROUNDS) return finish();
  Object.assign(state, { round: state.round + 1, phase: 'wait', notes: new Map() });
  Pult.pad({ type: 'buttons', buttons: [{ id: 'hit', label: 'Жми!' }] });
  Pult.after(1.5 + Math.random() * 3, () => {
    state.phase = 'go'; state.at = now; tone(880);
    Pult.after(LATE, () => { if (state.phase === 'go') endRound(null); });
  });
}

function endRound(winner) {
  Object.assign(state, { phase: 'done', winner });
  if (winner) state.scores.set(winner.id, (state.scores.get(winner.id) ?? 0) + 1);
  Pult.after(2, nextRound);
}

Pult.on('press', ({ player }) => {
  if (state.notes.has(player.id)) return; // в этом раунде уже нажал
  if (state.phase === 'wait') { state.notes.set(player.id, 'Рано!'); player.vibrate([80, 60, 80]); }
  if (state.phase === 'go') {
    const ms = Math.round((now - state.at) * 1000);
    if (best === null || ms < best) Pult.storage.set('best', best = ms); // сразу: выйти могут в любую секунду
    state.notes.set(player.id, `${ms} мс`); player.vibrate(60); tone(1320); endRound(player);
  }
});

// Ушедших здесь учитывать не нужно: Pult.players живой список, а ответа каждого игра не ждёт. Если ждёт, проверяйте это и в событии leave.
const finish = () => Pult.finish({ text: best === null ? '' : `Рекорд ${best} мс`, scores: Pult.players.map(p => ({ player: p, score: state.scores.get(p.id) ?? 0 })), unit: ['раунд', 'раунда', 'раундов'] });

/* ---------- экран ---------- */
let now = 0; // время партии: на паузе стоит
Pult.loop((dt, time) => {
  now = time;
  document.body.classList.toggle('go', state.phase === 'go');
  $('round').textContent = state.round ? `Раунд ${state.round} из ${ROUNDS}` : '';
  $('signal').textContent = { wait: 'Ждём…', go: 'Жмите!', done: state.winner ? 'Есть!' : 'Никто не успел' }[state.phase]; // телевизор говорит всем «вы»
  $('players').replaceChildren(...seats.map(card));
});

function card(p) {
  const el = document.createElement('div'), name = document.createElement('span'), score = document.createElement('b'), note = document.createElement('small');
  el.className = `player${p.online ? '' : ' away'}`; el.style.setProperty('--c', p.color);
  name.textContent = `${p.number}. ${p.name}`; score.textContent = state.scores.get(p.id) ?? 0; note.textContent = state.notes.get(p.id) ?? '\u00a0';
  el.append(name, score, note);
  return el;
}

/* ---------- звук: генерируем сами, файлов не нужно ---------- */
// Голос диктора: Pult.audio.say('Начали!'). Есть он не у всех, поэтому то же самое пишите на экране.
function tone(freq) {
  const { context, sounds } = Pult.audio, o = context.createOscillator(), g = context.createGain(), t = context.currentTime;
  o.frequency.value = freq; g.gain.setValueAtTime(.3, t); g.gain.exponentialRampToValueAtTime(.001, t + .25);
  o.connect(g).connect(sounds); o.start(t); o.stop(t + .25);
}

Pult.on('start', nextRound);
Pult.pad({ type: 'buttons', buttons: [{ id: 'hit', label: 'Жми!' }] }); // виден уже в правилах, можно попробовать
Pult.ready();
