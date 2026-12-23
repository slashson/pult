// Ход партии: карта, уровни мира подряд, итоги. Телефоны, счёт, помощь застрявшим и память. Картинку и физику ведёт stage.js.
import { LEVELS } from './levels.js';
import { createStage } from './stage.js';
import { createSound, BPM } from './sound.js';
import { createHud } from './hud.js';
import { backTo } from './sim-run.js';

const WORLDS = { bor: 'Дудкин бор', gory: 'Струнные горы', disko: 'Диско-глубина', chas: 'Тихий час' }, AWAKE = { bor: 'Дудкин бор проснулся!', gory: 'Струнные горы звенят!', disko: 'В глубине снова диско!', chas: 'Цыц пляшет со всеми!' };
const PICK = 15, PICK_ALL = 50, RESULT = 8, QUIET = 50, STUCK = 75, AGAIN = 40; // секунд на выбор после последнего свайпа и на весь выбор; итог уровня; никто не трогает телефон; нет продвижения; то же в беге и когда уже помогали дважды подряд
const LONG = 540, LEG = 13; // партия не длиннее: под конец звук несёт героев от отметки к отметке, по столько секунд на каждую
const calm = Pult.settings.calm, seats = [...Pult.players], HEROES = ['tara', 'ram'], N = LEVELS.length, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const colors = () => seats.map(p => p.color), names = () => seats.map(p => p.name);

/* ---------- память ---------- */
const road = Pult.storage.get('road', {}), done = i => !!road[LEVELS[i]?.id]?.done, first = i => i === 0 || LEVELS[i].world !== LEVELS[i - 1].world && LEVELS[i].world !== 'chas', isOpen = i => first(i) || done(i) || done(i - 1);
let last = clamp(Pult.storage.get('last', 0), 0, N - 1); if (!isOpen(last)) last = 0;
const save = () => { Pult.storage.set('road', road); Pult.storage.set('last', last); };

const stage = await createStage(document.getElementById('view'), { calm, colors: colors(), names: names() }), sound = createSound({ calm }), hud = createHud(document.getElementById('hud'), { calm }), curtain = document.getElementById('curtain');
const run = { phase: 'wait', at: 0, time: 0, beat: 0, pick: last, index: 0, won: 0, over: false }, tally = { notes: 0, voices: 0, saves: 0, tararams: 0, time: 0 };
let me = [], play = null; const go = (phase) => { run.phase = phase; run.at = 0; };

/* ---------- телефоны ---------- */
const hands = seats.map(() => ({ x: 0, hold: 0, up: 0, side: 0, down: 0, tap: 0, n: null })), shown = seats.map(() => ''); let round = 0, quiet = 0;
const loose = h => Object.assign(h, { x: 0, hold: 0, up: 0, side: 0, down: 0, tap: 0 });
function view(i) {
  if (run.phase === 'map') { const l = LEVELS[run.pick], open = isOpen(run.pick); return { kind: 'pick', title: l.name, text: open ? 'Смахивай, чтобы листать. Коснись, чтобы начать' : 'Ещё спит. Сначала разбуди соседа слева' }; }
  if (run.phase === 'play' || run.phase === 'card') return { kind: 'play', hero: HEROES[i], state: stage.ready && stage.sim ? stage.sim.hint(i) : 'free' };
  if (run.phase === 'result') return { kind: 'pick', title: 'Готово!', text: run.next ? 'Коснись, чтобы бежать дальше' : 'Коснись, чтобы увидеть итоги' };
  return { kind: 'wait', title: run.phase === 'win' ? 'Проснулось!' : 'Тарарам', text: 'Смотри на большой экран' };
}
function show() { seats.forEach((p, i) => { const data = { color: p.color, go: round, ...view(i) }, json = JSON.stringify(data); if (json !== shown[i]) { shown[i] = json; p.pad({ type: 'page', key: 'tararam', early: true, data }); } }); }
Pult.on('message', ({ player, data: m }) => {
  const i = seats.findIndex(p => p.id === player.id), h = hands[i]; if (!h || !m || typeof m !== 'object') return;
  if (m.p) { quiet = 0; return choose(m.p); }
  if (Number.isFinite(m.v)) h.x = clamp(m.v, -1, 1); if (m.r !== undefined) h.hold = m.r === 2 ? 2 : m.r === 1 ? 1 : 0; if (h.x || h.hold || m.e) quiet = 0;
  if (m.e && Number.isFinite(m.n) && m.n !== h.n) { h.n = m.n; if (m.e === 'up') h.up++; else if (m.e === 'down') h.down++; else if (m.e === 'tap') h.tap++; else if (m.e === 'left' || m.e === 'right') h.side = m.e === 'left' ? -1 : 1; }
});
const take = () => hands.map(h => { const q = { x: Math.abs(h.x) < .04 ? 0 : h.x, hold: h.hold, up: h.up, side: h.side, down: h.down, tap: h.tap }; h.up = h.side = h.down = h.tap = 0; return q; });
Pult.on('pause', () => hands.forEach(loose)); Pult.on('resume', () => { round++; hands.forEach(loose); });
Pult.on('leave', ({ player }) => over({ win: false, title: 'Один не нашумит', text: `${player.name} уходит, а будить мир надо вдвоём` }));
const BUZZ = { hurt: 130, pop: [40, 30, 40], boing: 45, shot: 80, shove: 40, splat: 45, cage: 60, ready: [30, 40, 30], five: 60, tararam: [90, 40, 220], gong: 110, respawn: 60, rewind: 60 }, BOTH = new Set(['ready', 'five', 'tararam', 'gong', 'rewind']);
function buzz(e) { const v = BUZZ[e.type]; if (!v) return; if (BOTH.has(e.type)) seats.forEach(p => p.vibrate(v)); else if (seats[e.hero]) seats[e.hero].vibrate(v); }

/* ---------- карта ---------- */
const mapData = () => ({ levels: LEVELS.map((l, i) => { const r = road[l.id] ?? {}; return { id: l.id, name: l.name, world: l.world, worldName: WORLDS[l.world], kind: l.kind, notes: r.notes ?? 0, total: l.total.notes, voices: Array.from({ length: l.total.cages }, (_, k) => !!r.voices?.[k]), done: !!r.done, open: isOpen(i), art: `levels/${l.id}.webp` }; }), at: run.pick, names: names(), colors: colors(), wait: 1 - clamp(run.at / PICK, 0, 1) });
function openMap() { go('map'); run.all = 0; run.beat = 0; curtain.className = 'on'; sound.song('map'); sound.layers(1 + Math.min(5, LEVELS.filter((_, i) => done(i)).length)); hud.show('map', mapData()); }
function choose(p) {
  if (run.phase === 'result' && p === 'tap' && run.at > 1.6) run.at = RESULT;
  if (run.phase !== 'map' || run.at < .35 && run.all < .4) return;
  if (p === 'tap') { if (isOpen(run.pick)) { sound.play('choose', {}); begin(run.pick); } else sound.play('shield', {}); return; }
  const to = clamp(run.pick + (p === 'left' ? 1 : -1), 0, N - 1); if (to === run.pick) { hud.nudge(p === 'left' ? 1 : -1); return; } run.pick = to; run.at = run.all < PICK_ALL - PICK ? 0 : run.at; sound.play('move', {}); hud.show('map', mapData());
}

/* ---------- уровень ---------- */
async function begin(index) {
  const level = LEVELS[index]; run.index = last = index; save(); go('card'); play = null; curtain.className = 'on'; stage.colors = colors(); stage.names = names();
  sound.song(null); hud.hide();
  try { await stage.open(level); } catch (e) { console.error(e); return over({ win: false, title: 'Мир не открылся', text: 'Попробуйте ещё раз' }); }
  if (run.over) return; hud.show('card', { name: level.name, world: level.world, worldName: WORLDS[level.world], n: index + 1, kind: level.kind, hint: level.hint ?? '' }); Pult.audio.say(level.name).catch(() => {});
  for (let i = 0; i < 5; i++) await new Promise(r => requestAnimationFrame(r)); /* первые кадры самые долгие, их рисуем за занавесом */
  if (run.over) return; if (level.run) { stage.beat = -6; stage.sim.jump(-6); stage.sim.events.length = 0; }
  play = { level, time: 0, far: 0, stuck: 0, helped: 0, checkpoint: 0, count: 4, me: seats.map(() => ({ notes: 0, foes: 0, saves: 0, falls: 0 })) }; hands.forEach(loose); quiet = 0;
  sound.song(level.song, { accents: level.accents }); if (level.run) sound.seek(-6); layers(); curtain.className = ''; go('play');
}
function layers() { const { sim, level } = stage; if (!sim) return; const cps = sim.kit.checkpoints.length || 1; sound.layers(level.run ? 6 : clamp(Math.round(1 + sim.got.length * .8 + sim.checkpoint / cps * 2.4 + (sim.power > 0 ? 2 : 0)), 1, 6)); }

function frame(dt) {
  const { sim, level } = stage, events = stage.step(dt, take()); play.time += dt; if (play.time > 2.4 && play.card !== true) { play.card = true; hud.hide(); }
  for (const e of events) {
    const pan = clamp((stage.where(e.x ?? 0, 0)[0] - .5) * 1.4, -.8, .8), who = play.me[e.hero]; sound.play(e.type, e, { pan }); hud.event(e, ctx()); buzz(e);
    if (who) { if (e.type === 'note') who.notes += e.big ? 10 : 1; else if (e.type === 'foe') who.foes++; else if (e.type === 'hurt') who.falls++; else if (e.type === 'pop' && play.me[1 - e.hero]) play.me[1 - e.hero].saves++; }
    if (e.type === 'tararam') tally.tararams++; if (e.type === 'rewind') { sound.seek(e.beat); play.count = 4; }
    if (['cage', 'checkpoint', 'tararam', 'powerend', 'gong'].includes(e.type)) layers();
  }
  if (level.run && stage.beat < 0) { const n = Math.ceil(-stage.beat); if (n < play.count && n <= 3) { play.count = n; hud.show('count', { n }); sound.play('count', { n }); play.card = true; } } else if (play.count < 4) { play.count = 4; hud.hide(); }
  sound.update(dt, { beat: stage.beat, danger: Math.max(0, sim.near), grind: sim.heroes.map(h => h.pose === 'grind' ? clamp(Math.abs(h.vx) / 900, .3, 1) : 0), glide: sim.heroes.map(h => h.pose === 'glide' ? 1 : 0), power: sim.power > 0 ? 1 : 0 });
  if (sim.phase === 'win') { go('win'); hud.hide(); sound.end('win'); return; }
  help(dt); if (quiet > QUIET) over({ win: false, title: 'Цыц доволен', text: 'Никто не шумит, и мир снова уснул' });
}
// Никуда не продвинулись: звук подхватывает обоих и несёт к следующей отметке. Проиграть нельзя, пока хоть кто-то шумит
function help(dt) {
  const { sim, level } = stage; if (level.run) { if (run.time > LONG) return over({ win: run.won > 0, title: 'Отлично пошумели!', text: `Осталось разбудить «${level.name}»` }); if (sim.beat > play.far + 1) { play.far = sim.beat; play.stuck = 0; } else play.stuck += dt; if (play.stuck < AGAIN) return; play.stuck = 0;
    const beats = sim.kit.checkpoints.map(i => sim.things[i]).filter(t => t.n > sim.checkpoint).map(t => backTo(sim.run, t)); if (!beats.length) return sim.finish();
    const beat = play.far = Math.min(...beats); stage.leap(beat); sound.seek(beat); play.count = 4; hud.event({ type: 'help' }, ctx()); return; }
  const ahead = sim.kit.checkpoints.map(i => sim.things[i].n).filter(n => n > sim.checkpoint), hurry = run.time > LONG - LEG * (ahead.length + 1);
  const at = Math.max(...sim.heroes.map(h => Math.abs(h.x - level.start.x) + Math.abs(h.y - level.start.y) * .7)); if (at > play.far + 500 && !hurry || sim.checkpoint > play.checkpoint) { if (sim.checkpoint > play.checkpoint) play.helped = 0; play.far = Math.max(at, play.far); play.checkpoint = sim.checkpoint; play.stuck = 0; return; }
  play.stuck += dt; if (play.stuck < (hurry ? LEG : play.helped > 1 ? AGAIN : STUCK)) return; play.stuck = 0; play.helped++;
  const next = Math.min(...ahead); if (!Number.isFinite(next)) { sim.finish(); return; }
  sim.checkpoint = play.checkpoint = next; sim.respawn(); hud.event({ type: 'help' }, ctx()); sound.play('checkpoint', { n: next });
}

// Что дальше в этой партии: тот же мир, пока хватает времени. Короткую партию продолжаем и в соседнем мире
function onward() { const level = LEVELS[run.index], next = LEVELS[run.index + 1]; return next && run.time + (next.run ? 130 : 210) < LONG && (next.world === level.world || run.time < 150) ? next : null; }
function finishLevel() {
  const { sim, level } = stage, was = road[level.id] ?? {}, voices = Array.from({ length: level.total.cages }, (_, k) => !!was.voices?.[k] || sim.things.some(t => t.type === 'cage' && t.voice === k && t.gone)); go('result');
  tally.notes += sim.notes; tally.voices += sim.got.length; tally.time += play.time; tally.saves += play.me.reduce((n, q) => n + q.saves, 0);
  road[level.id] = { done: true, notes: Math.max(was.notes ?? 0, sim.notes), voices, time: Math.min(was.time ?? 1e9, Math.round(play.time)) }; run.won++; const next = LEVELS[run.index + 1]; last = next ? run.index + 1 : run.index; save();
  hud.show('result', { name: level.name, notes: sim.notes, total: level.total.notes, best: was.notes ?? null, voices, time: play.time, players: seats.map((p, i) => ({ name: p.name, color: p.color, hero: HEROES[i], ...play.me[i] })), next: (run.next = onward())?.name ?? null, wait: 1 }); sound.song('map'); run.beat = 0; sound.layers(3);
}
function afterResult() {
  const level = LEVELS[run.index], next = LEVELS[run.index + 1]; if (run.next) return begin(run.index + 1);
  if (!next) { go('finale'); hud.show('finale', { names: names(), colors: colors(), heroes: HEROES, ...tally, levels: LEVELS.filter((_, i) => done(i)).length, all: N }); return; }
  if (next.world === level.world) return over({ win: true, title: 'Отлично пошумели!', text: `Дальше «${next.name}»` });
  over({ win: true, title: AWAKE[level.world], text: `Дальше ${WORLDS[next.world]}` });
}
function over(result) {
  if (run.over) return; run.over = true; hud.hide(); const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; if (!result.win) sound.end('lose');
  if (play && run.phase === 'play' && stage.sim) { tally.notes += stage.sim.notes; tally.voices += stage.sim.got.length; tally.time += play.time; }
  Pult.finish({ ...result, stats: [run.won ? { label: 'Разбудили уровней', value: run.won } : null, { label: 'Собрали нот', value: tally.notes }, { label: 'Освободили звучиков', value: tally.voices }, tally.saves ? { label: 'Спасли друг друга', value: tally.saves } : null, tally.tararams ? { label: 'Устроили тарарамов', value: tally.tararams } : null, { label: 'Время в пути', value: mmss(tally.time) }] });
}

/* ---------- время ---------- */
const ctx = () => ({ sim: stage.sim, level: stage.level, beat: stage.beat, time: run.time, colors: stage.colors, names: stage.names, heroes: HEROES, where: stage.where, calm, phase: run.phase });
let seen = 0;
Pult.loop(dt => {
  const now = performance.now(); if (dt > 0 && now > seen) stage.pace(now - seen); seen = now; run.time += dt; run.at += dt; if (dt > 0) quiet += dt; stage.colors = colors(); stage.names = names(); document.body.classList.toggle('still', dt === 0);
  if (dt > 0 && !run.over) switch (run.phase) {
    case 'map': run.all += dt; run.beat += dt * BPM.map / 60; sound.update(dt, { beat: run.beat }); if (run.at > PICK || run.all > PICK_ALL) { if (!isOpen(run.pick)) run.pick = last; begin(run.pick); } break;
    case 'play': frame(dt); break;
    case 'win': stage.step(dt, [{}, {}]); sound.update(dt, { beat: stage.beat }); if (run.at > 3) finishLevel(); break;
    case 'result': stage.step(dt, [{}, {}]); run.beat += dt * BPM.map / 60; sound.update(dt, { beat: run.beat }); if (run.at > RESULT) afterResult(); break;
    case 'finale': stage.step(dt, [{}, {}]); run.beat += dt * BPM.map / 60; sound.update(dt, { beat: run.beat }); if (run.at > 11) over({ win: true, title: 'Мир снова гремит!', text: 'Тара и Рам разбудили всех. Даже Цыца' }); break;
  }
  if (run.phase !== 'map') stage.draw(dt); hud.update(dt, { ...ctx(), wait: run.phase === 'map' ? 1 - clamp(run.at / PICK, 0, 1) : run.phase === 'result' ? 1 - clamp(run.at / RESULT, 0, 1) : 0 }); show();
});
Pult.on('start', () => { round++; Pult.audio.prepare(LEVELS.map(l => l.name)); if (LEVELS.some((_, i) => done(i))) openMap(); else begin(0); });
await Promise.race([Promise.all([sound.ready, stage.preload(LEVELS[LEVELS.some((_, i) => done(i)) ? last : 0].world), hud.prepare({ levels: mapData().levels, colors: colors(), heroes: HEROES })]), new Promise(r => setTimeout(r, 12000))]); curtain.className = 'on'; show(); Pult.ready();
