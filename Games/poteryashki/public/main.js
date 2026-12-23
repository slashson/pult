import { LEVELS } from './levels.js';
import { createSim, step, shot, robotAt, held, stands, DT } from './sim.js';
import { Scene } from './scene.js';
import { Finale } from './finale.js';
import { createSound } from './sound.js';
import { createPost } from './post.js';

const LIMIT = 300, PICK = 15, PICK_ALL = 45; // секунд на уровень, на выбор уровня после последнего свайпа и на весь выбор
const $ = id => document.getElementById(id), canvas = $('view'), ctx = canvas.getContext('2d', { alpha: false }), calm = Pult.settings.calm;
const TALES = ['Двое выпали из машинки. Дом далеко, в комоде', 'Полы намыли, а сушить не стали', 'Через балкон ближе. И страшнее', 'Вниз не смотреть', 'Здесь кто-то ездит и глотает носки', 'Он проснулся. Бегите!',
  'Дверь захлопнулась. В обход, через кухню', 'На столе всё забыли. Пригодится', 'Молоко закипело. Лезьте выше!', 'В детской даже тяжесть уснула', 'Звёздный трамвай, без остановок', 'Комод уже видно. Последний рывок'];
const TINTS = { bath: '#1f6f78', balcony: '#4a3f92', room: '#8a3d5c', kitchen: '#1d6145', dream: '#4340b8' };
const levels = LEVELS.map(make => make()), seats = [...Pult.players], sound = createSound();
const N = levels.length, LAST = N - 1, DOORS = [0, 6, 9]; // с этих уровней начать можно всегда: ванная, кухня, ночник
const old = Pult.storage.get('road', {}), saved = { last: Math.min(old.open ?? 0, 5), best: null, ...old }; // open и best остались от дороги из шести уровней
saved.won = levels.map((_, i) => old.won?.[i] ?? (i < (old.open ?? 0) || i === 5 && old.best != null)); saved.found = levels.map((_, i) => old.found?.[i] ?? 0); if (!old.won) saved.best = null; delete saved.open;
const isOpen = i => DOORS.includes(i) || saved.won[i - 1];
const save = () => Pult.storage.set('road', saved);

const STEP = { left: -1, right: 1, up: -4, down: 4 }; // по табличкам выбора, их по четыре в ряд
const run = { pick: isOpen(saved.last) ? saved.last : 0, since: 0, index: isOpen(saved.last) ? saved.last : 0, from: 0, phase: 'wait', at: 0, time: 0, falls: 0, pulls: 0, found: 0, over: false }; // phase: wait → pick → play → clear → … → home | dawn
let level, sim, scene, finale = null, left = LIMIT, acc = 0, now = 0, warned = false;

/* ---------- телефоны ---------- */
// Весь пульт одна своя страница phone.html, жесты как в «Махаче». Слева ползунок, справа свайп это прыжок, а лежащий палец держит.
// Телефон шлёт v: ползунок, r: правый палец (0 поднят, 1 только что лёг, 2 лежит), j: прыжок. При выборе уровня s: свайп, t: касание.
const hands = seats.map(() => ({ x: 0, r: 0, jump: false, heard: 0 })), shown = seats.map(() => ''), loose = h => Object.assign(h, { x: 0, r: 0, jump: false });
let go = 0, thaw = false; // go растёт, когда время пошло снова: телефон сразу говорит, где лежат пальцы
function view(i) {
  if (run.phase === 'pick') return { kind: 'pick', mark: 'all', title: `${run.pick + 1}. ${levels[run.pick].title}`, text: 'Смахивай, чтобы листать. Коснись, чтобы начать' };
  if (run.phase === 'dawn') return { kind: 'wait', mark: 'sun', title: 'Рассвело', text: 'Продолжите с этого же уровня' };
  if (run.phase === 'home') return { kind: 'wait', mark: 'home', title: 'Ты дома', text: 'И пара на месте' };
  const a = sim.socks[i], pal = sim.socks[1 - i], keep = held(a);
  return { kind: 'play', keep, lift: !sim.dead && !a.orb && a.hook < 0 && !a.yank && held(pal) && pal.y < a.y - 60, spin: a.orb, free: keep && pal.orb && !!scene.shot?.ready }; // spin: летает вокруг вертушки, free: пора отпускать
}
function show() {
  seats.forEach((p, i) => { const data = { color: p.color, go, ...view(i) }, json = JSON.stringify(data); if (json !== shown[i]) { shown[i] = json; p.pad({ type: 'page', key: 'nitka', early: true, data }); } });
}
Pult.on('message', ({ player, data: m }) => {
  const i = seats.findIndex(p => p.id === player.id), h = hands[i]; if (!h || !m || typeof m !== 'object') return;
  if (run.phase === 'pick') return thaw ? undefined : choose(m);
  h.heard = now; if (Number.isFinite(m.v)) h.x = Math.max(-1, Math.min(1, m.v)); h.r = m.r === 2 ? 2 : m.r === 1 ? 1 : 0;
  if (m.j === 1 && !thaw && run.phase === 'play') h.jump = true;
});
Pult.on('pause', () => { thaw = true; hands.forEach(loose); }); // что телефон успел послать до паузы, приходит после неё: первый кадр это сотрёт
// Носок держится, пока палец лежит. В воздухе цепляется сразу, а на земле ждём: вдруг палец сейчас смахнёт вверх, и сбивать разбег нельзя
const hand = (h, i) => { const { x, r, jump } = h; h.jump = false; return { x, jump, hold: r === 2 || r === 1 && !stands(sim.socks[i]) }; };

function open(index) {
  run.index = index; level = levels[index]; sim = createSim(level); left = LIMIT; acc = 0; for (const h of hands) h.jump = false;
  scene = new Scene(level, sim, { calm, dawn: index / LAST, last: index === LAST }); warned = false;
}
function phase(name) { run.phase = name; run.at = now; }
function begin(index) { if (index !== run.index || sim.t) open(index); saved.last = index; save(); phase('play'); sound.music(level.theme); }

Pult.on('start', () => { go++; if (!saved.won.some(Boolean)) { run.from = 0; begin(0); } else { run.since = now; sound.music('home'); phase('pick'); } });
function choose(m) {
  if (now - run.at < .35 && run.at === run.since) return; // касание, которым пропустили правила
  if (m.t === 1 && !isOpen(run.pick)) { sound.play('plateUp', {}); return; }
  if (m.t === 1) { sound.play('choose', {}); run.from = run.pick; return begin(run.pick); }
  const by = Object.hasOwn(STEP, m.s) ? STEP[m.s] : 0, to = run.pick + by; if (!by) return;
  if (to >= 0 && to < N) { run.pick = to; sound.play('tick', {}); }
  if (now - run.since < PICK_ALL - PICK) run.at = now;
}
Pult.on('leave', () => end({ win: false, title: 'Нитка порвалась', text: 'Второй носок ушёл, а поодиночке тут не пройти' }));

function end(result) {
  if (run.over) return; run.over = true;
  const whole = levels.reduce((n, l) => n + l.buttons.length, 0), mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  Pult.finish({ ...result, stats: [{ label: 'Время в пути', value: mmss(Math.round(run.time)) }, { label: 'Золотые пуговицы', value: `${saved.found.reduce((a, b) => a + b, 0)} из ${whole}` }, { label: 'Вытянули друг друга', value: run.pulls }, { label: 'Падения', value: run.falls }, run.record ? { label: 'Рекорд', value: mmss(saved.best) } : null] });
}

function play(dt) {
  acc += dt;
  while (acc >= DT) {
    acc -= DT;
    const input = hands.map(hand);
    const events = step(level, sim, input); scene.react(events, sim, seats, sound);
    sim.socks.forEach((a, i) => { if (a.on !== null && Math.floor(a.walk / 74) !== scene.look[i].foot) { if (scene.look[i].foot !== undefined && Math.abs(a.vx) > 60) sound.play('step', { pan: 0, power: .3 }); scene.look[i].foot = Math.floor(a.walk / 74); } });
    for (const e of events) {
      if (e.name === 'yank') { run.pulls++; for (const p of seats) p.vibrate(40); }
      if (['hook', 'bounce', 'spinHook', 'rideStart', 'boost'].includes(e.name)) seats[e.who]?.vibrate(30);
      if (e.name === 'launch' || e.name === 'toast') for (const p of seats) p.vibrate([30, 30, 70]);
      if (e.name === 'crumble' || e.name === 'saw') for (const p of seats) p.vibrate(25);
      if (e.name === 'pop') { run.falls++; for (const p of seats) p.vibrate([60, 50, 90]); }
      if (e.name === 'button') { saved.found[run.index] = Math.max(saved.found[run.index], sim.taken.filter(Boolean).length); save(); }
      if (e.name === 'exitBoth') { saved.won[run.index] = true; saved.last = Math.min(LAST, run.index + 1); save(); for (const p of seats) p.vibrate(120); }
      if (e.name === 'swoosh') sound.music(level.flood ? 'flood' : 'chase');
    }
    const free = !!shot(level, sim)?.ready; if (free && !warned) { sound.play('ready', {}); seats[sim.socks.findIndex(a => a.hook >= 0)]?.vibrate(35); } warned = free; // пора отпускать
    if (sim.won) break;
  }
  const hungry = level.robots.some(m => { const r = robotAt(m, sim.t); return sim.socks.some(a => a.on === 'floor' && Math.abs(a.y - r.y - r.h) < 30 && Math.abs(a.x - r.x - r.w / 2) < 330); });
  if (hungry && !run.hungry) sound.play('robot', { pan: 0, power: .7 }); run.hungry = hungry; // заметил носок
  run.time += dt; const was = left; left -= dt;
  if (left < 11 && Math.ceil(left) !== Math.ceil(was) && left > 0) sound.play('tick', {});
  if (sim.won) { sound.play('win', {}); phase('clear'); }
  else if (left <= 0) { sound.play('dawn', {}); sound.music(null); phase('dawn'); }
}

function flow(dt) {
  const since = now - run.at;
  if (run.phase === 'pick' && since > PICK) { run.from = run.pick; begin(isOpen(run.pick) ? run.pick : 0); }
  else if (run.phase === 'play') play(dt);
  else if (run.phase === 'clear' && since > 2.3) {
    if (run.index < LAST) { open(run.index + 1); phase('play'); sound.music(level.theme); }
    else {
      finale = new Finale(calm); sound.music('home'); phase('home');
      if (run.from === 0 && (saved.best === null || run.time < saved.best)) { run.record = true; saved.best = Math.round(run.time); save(); }
    }
  }
  else if (run.phase === 'home' && since > 7.5) end({ win: true, title: 'Дома!', text: 'Оба носка в комоде, и пара снова вместе' });
  else if (run.phase === 'dawn' && since > 3) end({ win: false, title: 'Рассвело', text: `Дошли до уровня ${run.index + 1} из ${N}. «Ещё раз» продолжит отсюда` });
}

function hud() {
  const since = now - run.at, s = Math.max(0, Math.ceil(left)), on = ['wait', 'play', 'clear'].includes(run.phase), { phase } = run;
  $('hud').hidden = !on; $('clock').textContent = `До рассвета ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; $('clock').classList.toggle('late', left < 30);
  const key = sim.taken.join(); if ($('found').dataset.key !== `${run.index}${key}`) { $('found').dataset.key = `${run.index}${key}`; $('found').replaceChildren(...sim.taken.map(v => { const i = document.createElement('i'); i.className = v ? 'on' : ''; return i; })); }
  const card = phase === 'play' && sim.t < 3.6 ? [`Уровень ${run.index + 1} из ${N}`, level.title, TALES[run.index]] : phase === 'clear' && since > .3 ? ['', 'Вместе!', run.index < LAST ? `Дальше: ${levels[run.index + 1].title}` : 'Комод совсем рядом'] : phase === 'dawn' ? ['', 'Рассвело', 'Носки прячутся до следующей ночи'] : phase === 'home' && since > 3 ? ['', 'Дома!', ''] : null;
  $('card').hidden = !card; $('card').classList.toggle('high', phase === 'home');
  if (card) { const [a, b, c] = $('card').children; a.textContent = card[0]; b.textContent = card[1]; c.textContent = card[2]; }
  $('pick').hidden = phase !== 'pick';
  if (phase === 'pick') {
    if (!$('levels').children.length) $('levels').replaceChildren(...levels.map((l, i) => { const el = document.createElement('div'), n = document.createElement('b'), name = document.createElement('span'), got = document.createElement('small'); el.className = `level${isOpen(i) ? '' : ' shut'}`; el.style.setProperty('--c', TINTS[l.theme]); n.textContent = i + 1; name.textContent = l.title; got.textContent = !isOpen(i) ? 'Ещё не дошли' : !saved.won[i] && !saved.found[i] ? 'Новый' : `Пуговицы: ${saved.found[i]} из ${l.buttons.length}`; el.append(n, name, got); return el; }));
    [...$('levels').children].forEach((el, i) => el.classList.toggle('on', i === run.pick));
    $('wait').textContent = `Смахивайте, чтобы листать, коснитесь, чтобы начать. Через ${Math.max(0, Math.ceil(PICK - since))} начнём сами`;
  }
}

// Готовый кадр проходит через шейдеры: сияние, свет, волны. Нет WebGL2 или шейдеры отвалились: показываем кадр как есть
const post = createPost(canvas); let quality = calm ? 1 : 2, slow = 0; if (post) { post.canvas.id = 'post'; canvas.after(post.canvas); post.warm?.(); }
function finish(w, h, more) {
  if (!post) return;
  const ok = post.render({ t: now, w, h, calm, quality, dawn: run.phase === 'home' ? 1 : run.index / LAST, theme: level.theme, lights: [], waves: [], speed: { x: 0, y: 0 }, haze: 0, flash: 0, ...more }) !== false;
  post.canvas.hidden = !ok; // видеокарта отвалилась на секунду: пока показываем кадр без обработки
}
// Не успевает за экраном: шейдеры попроще
function pace(dt) { if (!dt) return; slow = Math.max(0, slow + (dt > .024 ? dt : -dt * .5)); if (slow > 2.5 && quality) { quality--; slow = 0; } }
let due = null; // проверка гонит много шагов за один кадр: рисуем только последний
function paint(dt) {
  pace(dt); if (run.phase === 'home') finale.update(dt); else { scene.aim(sim, dt, 1080 * innerWidth / Math.max(1, innerHeight)); scene.update(dt, sim); }
  if (!due) queueMicrotask(() => { due = null; render(); }); due = true;
}
function render() {
  const px = Math.min(devicePixelRatio, Math.max(1, 1440 / Math.max(1, innerHeight))), w = Math.max(1, Math.round(innerWidth * px)), h = Math.max(1, Math.round(innerHeight * px));
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  if (run.phase === 'home') { finale.draw(ctx, seats, w, h); finish(w, h, { theme: 'home' }); return; }
  const since = now - run.at, iris = run.phase === 'clear' ? since < 1.5 ? null : 1 - (since - 1.5) / .8 : run.phase === 'play' && sim.t < .7 && run.time > 1 ? sim.t / .7 : null;
  scene.draw(ctx, sim, seats, now, w, h, { k: run.phase === 'play' ? acc / DT : 1, iris }); finish(w, h, scene.shine(sim, seats, now));
}

Pult.loop((dt, time) => {
  now = time; if (dt && thaw) { thaw = false; go++; hands.forEach(loose); }
  hands.forEach((h, i) => { if (now - h.heard > .9 || !seats[i].online) loose(h); }); // телефон замолчал с пальцем на ползунке: дальше сам не бежит
  if (dt && !run.over) flow(dt); if (run.over) return;
  show();
  paint(dt); hud();
  const [a, b] = sim.socks; if (dt) sound.update(dt, { danger: run.phase === 'play' && sim.chasing && level.chase ? Math.max(0, Math.min(1, 1.3 - (Math.min(a.x, b.x) - sim.hoover) / 800)) : 0, taut: run.phase === 'play' && !scene.shot ? sim.taut : 0, spin: run.phase === 'play' && scene.shot ? scene.shot.fast : 0, ride: run.phase === 'play' ? level.hooks.reduce((n, h, i) => h.ride ? Math.max(n, sim.rides[i].v / h.ride) : n, 0) : 0 });
});

open(run.index); show();
await document.fonts.load('700 30px "Golos Text"', `Нитка Jump 12 ${seats.map(p => p.name).join('')}`).catch(() => {});
Pult.ready();
