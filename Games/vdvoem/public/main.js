// «За Догоном»: пробные уровни, их список в level.js, листают стрелками на компьютере. Два деда, у каждого своя способность: седой кидает золотой зуб на нитке (zub.js), бородатый щекочет нос и чихает (chih.js). Второго ведёт бот, пока нет второго телефона. Телефона два: экран пополам, у каждого своя камера.
import { makeHero, stepAll } from './sim.js';
import { makeLevel } from './level.js';
import { makeThings } from './things.js';
import { makeChih } from './chih.js';
import { makeTooth } from './zub.js';
import { makePoints } from './tochki.js';
import { makeBot } from './bot.js';
import { Eye, swinging } from './eye.js';
import { makeAim } from './aim.js';
import { makeView } from './view.js';
import { crumble, cry, drag, knock, lag, loadCries, play, tick } from './noise.js';
import { FATE, seen } from './fate.js';
import { makePace, makeShots } from './pace.js';
import { makeZvuk } from './zvuk.js';
import { makeLessons } from './uroki.js';
import { makeKolaSound } from './kola-zvuk.js';
import { makeTips } from './podskazki.js';
import { glance } from './plyonka-glaz.js';
import { ZAPAS, ready, tidy } from './zapas.js';

await ready; // запас открылся (zapas.js): что считается долго, дальше берём оттуда готовым. Физика и сама трёхмерка в это время уже едут, их зовёт index.html
const LIMIT = 60 * 60, BOT = '#a9adb8', level = makeLevel(), cries = loadCries(); [level.things] = await Promise.all([makeThings(level).catch(e => { console.error('предметы не загрузились:', e); return null; }), level.mechs.load()]); // без предметов остаётся сама локация. mechs: свои механики карт, mehaniki.js
level.chih = makeChih(level); level.tooth = makeTooth(level); level.points = makePoints(level);
const kolaSound = makeKolaSound(), zvuk = makeZvuk(), lessons = makeLessons(), tips = makeTips(), draw = makeView(document.getElementById('view'), document.getElementById('words'), level);
let place = level.places[0]; // где деды сейчас
const seats = [0, 1].map(i => ({ hero: makeHero(i, ...place.start[i]), id: Pult.players[i]?.id ?? null, stick: { x: 0, z: 0, low: false, u: 0, aim: 0, down: false, tilt: false }, armed: false, lay: 0, aim: null, heard: 0, last: null, look: null, busy: null, busyAt: 0, grips: 0, hauled: 0, freed: 0, rides: {}, skill: {}, spun: 0, crank: null, spot: false, events: [], think: makeBot(level), way: {}, eye: new Eye(level) })), heroes = seats.map(s => s.hero), aim = makeAim(level);
const owner = s => Pult.players.find(p => p.id === s.id) ?? null; // человек ушёл: место ведёт бот
// views: по одному на человека, слева первый по списку. box: его часть экрана в долях, [x, y, ширина, высота]. eye: камера первого
let views = [], eye = seats[0].eye; function share() {
  const men = Pult.players.map(p => seats.find(s => s.id === p.id)).filter(Boolean), list = men.length ? men : [seats[0]], n = list.length;
  if (n !== views.length || list.some((s, i) => views[i].seat !== s || views[i].eye !== s.eye)) views = list.map((seat, i) => ({ seat, hero: seat.hero, eye: seat.eye, camera: null, box: [i / n, 0, 1 / n, 1] })); // camera: ставит view.js
  for (const v of views) v.eye.fit(n > 1 ? innerWidth / n / innerHeight : 1.6); eye = views[0].eye;
  for (const s of seats) s.side = n < 2 ? 0 : s === views[0].seat ? -1 : 1; // с какой половины экрана его слышно
}
const look = o => o.hang ? swinging(o) : seen(o);
// За кем следит камера. Один, и напарник-бот повис рядом: она держит и его, иначе не чихнуть ему в такт
const watched = ({ hero: o } = views[0]) => { const me = o.hang ? swinging(o) : o, hung = views.length > 1 ? null : heroes.find(q => q !== o && (q.hang || o.hang) && Math.hypot(q.x - me.x, q.z - me.z) < 16); return (hung ? [o, hung] : [o]).map(look); };
const ears = () => views.length > 1 ? views.map(v => look(v.hero)) : watched(); // кто слышит: чем ближе к кому-то из них, тем громче
const settle = view => { for (const v of views) v.eye.reset(watched(v), view); }; // сразу на место, без разгона
share();
let now = 0, over = false;

const part = v => Number.isFinite(v) ? Math.max(-1, Math.min(1, v)) : 0, stop = s => { release(s); Object.assign(s.stick, { x: 0, z: 0, low: false, u: 0, aim: 0, down: false, hand: false }); };
// Палец ушёл не сам: пауза, телефон замолчал, поменялись дедами. Щекотка и замах прекращаются, а кто висит или держит нитку, держится дальше
function release(s) { const o = s.hero; level.chih.drop(o); if (o.tooth?.state === 'out' || o.tooth?.state === 'aim') level.tooth.drop(o); }
// Деда переставили: погиб или возродился
const forget = o => { level.points.leave(o, null); level.chih.drop(o); level.tooth.drop(o); level.mechs.forget(o); };
Pult.on('message', ({ player, data }) => {
  const s = seats.find(q => q.id === player.id); if (!s || !data || typeof data !== 'object') return;
  s.stick.x = part(data.v?.[0]); s.stick.z = -part(data.v?.[1]) || 0; turn(s, data); Object.assign(s.stick, { low: data.c === 1, u: data.u === 2 ? 2 : data.u === 1 ? 1 : 0, aim: part(data.a), down: data.d === 1, tilt: data.g === 1, hand: data.t === 1 }); s.heard = now; if (data.cam) tune(player, data.cam);
  if (Number.isFinite(data.q)) { if (s.crank?.b === data.b) s.spun += Math.max(-9, Math.min(9, data.q - s.crank.q)); s.crank = { q: data.q, b: data.b }; } // ворот: телефон шлёт сумму, нам нужна разница
  if (Array.isArray(data.m) && !over && !s.hero.dead) for (const x of data.m) level.mechs.got(s.hero, x); // свой жест механики карты
  const id = `${data.b} ${data.n}`; if (!['up', 'down', 'haul', 'drop', 'tap', 'swap', 'quit'].includes(data.e) || id === s.last) return; s.last = id;
  // Зуб летит или вцепился: тап его забирает, смах вниз тянет. Телефон узнаёт об этом на миг позже телевизора, поэтому решает телевизор
  const state = s.hero.dead ? null : s.hero.tooth?.state, out = OUT.has(state), e = out ? { tap: 'drop', down: 'haul' }[data.e] ?? data.e : data.e; if (!out && (e === 'drop' || e === 'haul')) return; // зуб уже вернулся сам
  if (GRIP.has(state)) { if (e === 'haul') s.hauled++; else if (e === 'drop' || e === 'up') s.freed++; }
  if (e === 'swap') swap(); else if (e === 'quit') release(s); else if (s.hero.dead) s.hero.asked.push(e); else if (s.hero.seat) { if (e === 'up' || e === 'down') s.hero.asked.push(e); else if (e === 'tap' && s.hero.seat.d.kind === 'kachalka') s.hero.asked.push('down'); } else if (e === 'tap' && level.points.take(s.hero)) release(s); else if (s.hero.chih?.phase === 'tickle') return; else if (e === 'tap' && level.mechs.tap(s.hero)) return; else s.hero.asked.push(e === 'tap' ? 'up' : e); // коснулся: прыжок. Щекочет нос: второй палец ему не мешает
});
// Поменяться дедами: люди и бот меняются местами, сами деды стоят, где стояли. Один: его камера доедет сама. Двое: камеры остаются при дедах, половины просто меняются
let swapped = -9; function swap() {
  if (over || now - swapped < .4) return; swapped = now; seats.forEach(release); for (const o of heroes) level.points.leave(o, null); const [a, b] = seats; for (const k of ['id', 'stick', 'heard', 'last', 'look', ...views.length > 1 ? [] : ['eye']]) [a[k], b[k]] = [b[k], a[k]]; share();
  for (const s of seats) { Object.assign(s, { armed: false, way: {}, think: makeBot(level) }); s.hero.asked.length = 0; s.hero.hands = true; } pads();
}
// На другой уровень: оба деда сразу стоят у его начала, а название видно пару секунд. shown: когда его показали
let shown = 0; function travel(step) {
  if (over) return; const all = level.places; shown = now; place = all[(all.indexOf(place) + step + all.length) % all.length];
  for (const s of seats) { const o = s.hero; release(s); forget(o); s.cry?.stop(.2); s.cry = null; Object.assign(o, makeHero(o.kind, ...place.start[o.kind]), { chih: o.chih, tooth: o.tooth, news: o.news }); o.news.length = 0; o.safe = []; Object.assign(s, { armed: false, way: {}, think: makeBot(level), busy: null }); }
  settle([place.yaw ?? 0, place.tilt]); pads();
}
// На паузе лаунчер стрелки сюда не пускает: ими ходят по меню паузы
addEventListener('keydown', e => { const step = { ArrowLeft: -1, ArrowRight: 1 }[e.code]; if (!step || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); travel(step); });
// Способность: палец лежит. armed: после смерти и обмена его надо положить заново
const HOT = new Set(['out', 'aim']), GRIP = new Set(['zip', 'hang', 'pull']), OUT = new Set([...GRIP, 'fly']); // GRIP: зуб за что-то держится, OUT: или ещё летит
function holds(s, dt) { const { u } = s.stick; if (!u) { s.armed = true; s.lay = 0; } else s.lay += dt; return s.armed && (u === 2 || u === 1 && s.lay > .07 && HOT.has(s.hero.tooth?.state)); }
// Телефон шлёт сумму поворотов с начала страницы, камере нужна разница
// Камера у каждого своя, выбирает на телефоне: [2 поворачивается сама, 1 чуть помогает, 0 только палец; ближе, обычно, дальше; скорость под пальцем]. Помним по имени, а сейчас у каждого телефона своё: двое бывают тёзками
const cams = { ...Pult.storage.get('kamera', {}) }, chosen = new Map(), camOf = p => { if (p && !chosen.has(p.id)) chosen.set(p.id, cams[p.name] ?? [2, 1, 1]); return chosen.get(p?.id) ?? [2, 1, 1]; }, SIZE = [.78, 1, 1.28], tune = (p, k) => { if (!Array.isArray(k) || k.length !== 3 || !k.every(q => q === 0 || q === 1 || q === 2)) return; chosen.set(p.id, k); cams[p.name] = k; Pult.storage.set('kamera', cams); pads(); };
const taste = s => { const man = owner(s), [help, far] = camOf(man); return man ? { hand: s.stick.hand, rest: s.stick.u > 0, help, far: SIZE[far] * (place.robot?.rides?.(s.hero) ? 1.3 : 1) } : {}; }; // едет на пылесосе быстро: камера чуть дальше
function turn(s, { r, b }) { if (!Array.isArray(r) || !r.every(Number.isFinite)) return; const old = s.look; s.look = { r, b }; if (old?.b === b) aim.turn(s, r[0] - old.r[0], r[1] - old.r[1]); }
Pult.on('pause', () => seats.forEach(stop)); Pult.on('resume', () => seats.forEach(stop));
Pult.on('leave', ({ player }) => { const s = seats.find(q => q.id === player.id); if (s) { release(s); s.think = makeBot(level); } share(); if (!Pult.players.length) finish(); });
// Второй телефон подключился посреди игры: садится за деда, которого вёл бот, и экран делится. Его камера встаёт за дедом и смотрит туда же, куда первая
Pult.on('join', ({ player }) => {
  const s = seats.find(q => q.id === player.id) ?? seats.find(q => !owner(q)); if (!s) return; const first = eye; release(s); Object.assign(s, { id: player.id, stick: { x: 0, z: 0, low: false, u: 0, aim: 0, down: false, tilt: false }, armed: false, lay: 0, aim: null, heard: now, last: null, look: null, way: {} }); s.hero.asked.length = 0;
  share(); const v = views.find(q => q.seat === s); if (s.eye !== first) v?.eye.reset(watched(v), [first.yaw, place.tilt]); pads();
});
// taps: погиб, и телефон весь стал одной кнопкой. Число: сколько собрано, дробное. known: сколько раз уже и тянул, и отпускал зуб, после двух подсказка тише
const pads = () => { for (const p of Pult.players) { const s = seats.find(q => q.id === p.id); if (s) p.pad({ type: 'page', early: true, data: { color: p.color, taps: s.hero.dead ? s.hero.dead.taps : null, need: FATE.taps, who: s.hero.kind, busy: s.busy, ...s.busy === 'hang' && s.hero.tooth?.target?.hook?.short && { bare: true }, known: known(s), lesson: s.lesson ?? null, cam: camOf(p), spot: s.spot, ...s.say && { say: s.say }, seat: s.hero.seat?.d.kind ?? null } }); } }, known = s => Math.min(s.hauled, s.freed);
function finish() { if (!over) { over = true; Pult.finish({ win: true, title: 'Погуляли', text: 'Можно ещё раз' }); } }

// Вперёд это туда, куда смотрит камера. Целится чихом: look куда, down прицел у самых ног, face куда повёрнут сам, ноги при этом идут куда угодно
const steer = (s, use) => { const [x, z] = s.eye.steer(s.hero, s.way, s.stick), { low, aim: lean, down, tilt } = s.stick, a = s.aim, out = OUT.has(s.hero.tooth?.state); return { x, z, low: low && !out, use, aim: lean, tilt, down: a ? a.feet : out && (down || low), lift: s.rise ?? 0, look: a?.look, face: s.hero.chih?.fly ? undefined : a?.yaw, yaw: s.eye.yaw }; };
const REST = { x: 0, z: 0, low: false, use: false, aim: 0, down: false };
function input(s, i, dt) { const man = owner(s), o = s.hero, use = holds(s, dt), lying = q => q.x || q.z || q.u || q.low; if (man && (!man.online || now - s.heard > 1 && lying(s.stick))) stop(s); if (man) o.hands = true; o.bot = !man; const go = man ? steer(s, use && !o.dead) : s.think(o, heroes[1 - i], dt), spin = s.spun; s.spun = 0; if (o.seat) return { ...REST, yaw: eye.yaw, x: go.x, z: go.z, spin: man ? spin : go.spin ?? 0 }; return { ...REST, yaw: eye.yaw, ...go, ...(o.dead || o.held && !o.held.free) && { ...REST, ...!o.dead && o.held?.walk && { x: go.x ?? 0, z: go.z ?? 0 } } }; } // телефон замолчал, а палец на нём числится: значит, пропал, и палец не залипает. Без пальцев телефон молчит и так
const BUZZ = { thud: 40, budge: 30, stall: 25, die: 140, back: 60, itch: 12, lock: 10, full: [20, 40, 20], sneeze: 90, sneezeDown: 110, flop: [12, 50, 12], blown: 45, yank: 25, bite: 45, creak: 12, snap: 60, bonk: 90, catch: 15, bitten: 40, tug: 12, pop: 60, unroll: 30, bridge: 80, take: 24, pump: 14, beat: 22, clank: 10, hop: [12, 40, 12], clack: 70, top: [20, 40, 40], hunt: [35, 40, 35, 40, 35] }; // hunt: коснулся пола, где ездит пылесос
// Погиб и возродился: звук слышно и за бота, но тише. Подвис кадр: картинка догоняет звук
function fated(s, man, n) {
  if (n === 'die') s.cry = cry('die', man ? .9 : .4, s.side); else if (n === 'rise') { s.cry?.stop(.35); s.cry = cry('rise', man ? .9 : .4, s.side); } else if (n === 'tap' && man) tick(Math.floor((s.hero.dead?.taps ?? FATE.taps) + 1e-6), s.side);
  if (man && ['die', 'tap', 'loss', 'back'].includes(n)) pads();
}
function along({ hero: { dead: d }, cry: c }) { if (!d || !c) return; const k = d.rise < 0 ? 't' : 'rise', late = c.time - d[k]; if (late > .04 && late < 1.5) d[k] = c.time; }
// Рядом рухнуло тяжёлое: телефон вздрагивает
let shook = 0; function boom(list) { if (now - shook > .35) for (const s of seats) { const man = owner(s); if (man && list.some(k => k.mass >= 140 && k.power > 5 && Math.hypot(k.x - s.hero.x, k.z - s.hero.z) < 9)) { man.vibrate(35); shook = now; } } }
function run(dt) {
  share(); seats.forEach(along); aim.step(seats, owner); const inputs = seats.map((s, i) => input(s, i, dt)); level.chih.step(heroes, inputs, dt); level.tooth.step(heroes, inputs, dt, level.chih.gusts); stepAll(level, heroes, inputs, dt);
  for (const s of seats) { const man = owner(s); for (const n of s.events = s.hero.news.splice(0)) { if (n === 'pump') s.skill.kachalka = (s.skill.kachalka ?? 0) + 1; if (n === 'top') s.skill.vorot = 9; if (n === 'thud') s.hit = now; if (n === 'die' || n === 'back' || n === 'table' || n === 'flip') { forget(s.hero); s.armed = false; const v = (n === 'table' || n === 'flip') && views.find(v => v.seat === s); if (v) v.eye.reset(watched(v), n === 'flip' ? [-v.eye.yaw, v.eye.pitch] : undefined); if (n === 'flip') s.way = {}; } fated(s, man, n); if (man) { play(n, s.side); const buzz = BUZZ[n] ?? (n.startsWith('buzz:') ? Number(n.slice(5)) : 0); if (buzz) man.vibrate(buzz); } } }
  const men = ears(); zvuk.step(seats, men, dt, views.length > 1 ? null : eye.yaw); // чих и зуб: сам читает события и способности обоих. На двоих направления нет: каждый слышен со своей половины, s.side
  zvuk.things(level.points.list, men, dt, views.length > 1 ? null : eye.yaw); // люлька и дрезина: свои новости (d.news) забирает сама
  crumble(seats.map(s => owner(s) ? s.hero.dead : null), seats.map(s => s.side)); // собранное сыплется обратно
  if (level.things) { level.things.frame(heroes, dt); knock(level.things.knocks, men, now, views.length > 1); boom(level.things.knocks); drag(heroes, men, seats.map(s => s.side)); const cola = level.things.kola; if (cola) { kolaSound(cola, men); for (const e of cola.news) if (e.e === 'sorval' || e.e === 'shlep') for (const s of seats) if (cola.seen.includes(s.hero)) owner(s)?.vibrate(e.e === 'shlep' ? 90 : 40); } }
  for (const s of seats) { const c = s.hero.chih; if (c?.phase === 'tickle' && Math.abs(c.mark) > c.zone && now - (s.buzzed ?? 0) > .1) { s.buzzed = now; owner(s)?.vibrate(8); } } // метка ушла из середины: рука чувствует, не глядя
  let told = false; for (const s of seats) { const { hang, tooth, chih: c } = s.hero, busy = hang ? 'hang' : tooth?.state === 'pull' ? 'pull' : tooth?.state === 'out' || tooth?.state === 'aim' ? 'aim' : c?.phase === 'tickle' ? 'bar' : null; if (busy !== s.busy) { if ((busy === 'hang' || busy === 'pull') && owner(s)) s.grips++; s.busy = busy; s.busyAt = now; told = true; }
    const kind = s.hero.seat?.d.kind ?? null, say = owner(s) && !s.hero.dead && !kind ? level.mechs.phone(s.hero) : null, words = say ? JSON.stringify([say.right, say.left, say.tap, say.pad, say.full]) : null, own = say?.pad && say.own != null ? JSON.stringify(say.own) : null, spot = !!(owner(s) && level.points.near(s.hero) || say?.tap); if (words !== (s.words ?? null) || own !== (s.own ?? null) && now - (s.ownAt ?? -9) > .08) { Object.assign(s, { words, own, ownAt: now }); s.say = say && { right: say.right ?? null, left: say.left ?? null, tap: say.tap ?? null, ...say.pad && { pad: say.pad, full: !!say.full, own: say.own ?? null } }; told = true; } if (kind !== (s.kind ?? null)) { s.kind = kind; s.kindAt = now; told = true; if (kind) s.rides[kind] = (s.rides[kind] ?? 0) + 1; } if (spot !== s.spot) { s.spot = spot; told = true; } } // spot: рядом точка, тап возьмётся за неё. say: слова своей механики карты и её жест на телефоне (pad), own: что она ему показывает, не чаще 12 раз в секунду
  for (const s of seats) s.tip = owner(s) ? tips(s.id, place, s.hero, dt) : null; // крупная подсказка в середине его экрана: podskazki.js
  for (const s of seats) { const e = owner(s) ? lessons.step(s.id, place, s.hero, dt) : null; if (e !== (s.lesson ?? null)) { s.lesson = e; told = true; } } if (told) pads(); // подсказки на телефоне. lesson: застрял у преграды, и телефон крупно показывает жест
  for (const s of seats) if (owner(s)) { const { tooth: z, chih: c } = s.hero; shots.step(s.id, s.busy === 'aim' ? 'zub' : s.busy === 'bar' ? 'chih' : null, s.look?.r, now, z?.state === 'fly' ? z.target ? 'popal' : 'mimo' : c?.phase === 'inhale' || c?.phase === 'sneeze' ? 'chih' : 'ubral'); }
  for (const v of views) { const q = v.hero.seat, m = q ? null : level.mechs.look(v.hero, v.seat?.stick.hand), aims = aim.who(v.seat) || ['out', 'aim'].includes(v.hero.tooth?.state); /* целится: камеру ведёт только палец, иначе прицел уползал бы с цели */ if (m && !aims) v.eye.guide(m.yaw, m.pitch, m.more ?? 0, dt, m.speed); if (q) { const g = q.d.look(q.i, v.eye.yaw); v.eye.guide(g.yaw + (q.d.walk ? 0 : v.seat.stick.x * 1.2), g.pitch, g.more, dt, g.speed); } }
  for (const v of views) { const o = v.hero, q = level.things?.kola?.glance(o, v.seat?.stick.hand, dt) ?? glance(level, o, v.eye, v.seat?.stick.hand, dt); v.eye.peek = level.mechs.peek(o, dt, v.eye) ?? (q && Math.hypot(q.cam[0] - o.x, q.cam[1] - o.y, q.cam[2] - o.z) < 18 ? q : null); } // скинули колу: камера перегибается за ней через край, пробили плёнку: смотрит в окно. Дальше 18 клеток дед уже в другом месте (стрелка, обмен), показывать нечего
  for (const v of views) v.eye.step(watched(v), dt, aim.who(v.seat), aim.rise(v.seat, dt), taste(v.seat)); if (now > LIMIT) finish();
}
// Кадры меряем только на ходу. Прошлые партии остаются рядом, чтобы было с чем сравнить
let opened = 0; const steps = [], mark = () => steps.push(Math.round(performance.now())), past = Pult.storage.get('plavno', []), from = new Date().toISOString().slice(0, 16), pace = makePace(all => Pult.storage.set('plavno', [...(Array.isArray(past) ? past : []).slice(-7), { from, size: [innerWidth, innerHeight, devicePixelRatio], sharp: draw.sharp?.(), open: opened, steps, zapas: ZAPAS, people: views.length, sound: Math.round((Pult.audio.context.outputLatency || 0) * 1000), ...all, aims: [...shots.list], uroki: lessons.list }]), draw.made), shots = makeShots();
const heavy = () => seats.some(({ hero: o, hit }) => o.slam || now - hit < .5) ? 'udar' : heroes.some(o => o.chih?.phase === 'sneeze') ? 'chih' : heroes.some(o => o.dead) ? 'gibel' : ''; // что сейчас тяжёлого на экране
const paint = dt => draw(seats.map(s => { const man = owner(s); return { hero: s.hero, color: man?.color ?? BOT, label: man ? man.name : 'Бот', bot: !man, events: s.events.splice(0), tilt: man ? s.stick.tilt : undefined, cross: s.aim?.cross ?? null, tip: s.tip ?? null, let: !man ? 0 : s.kind ? s.rides[s.kind] < 4 && !(s.skill[s.kind] > 5) ? now - s.kindAt + .45 : 0 : known(s) < 2 && s.grips < 9 && (s.busy === 'hang' || s.busy === 'pull') ? now - s.busyAt : 0, lag: s.hero.dead || s.cry ? lag() : 0 }; }), views, dt, { text: place.title, age: now - shown });
Pult.loop((dt, time) => { const t0 = performance.now(); if (dt && !over) pace(seats[0].hero, heavy(), place.name + (views.length > 1 ? 2 : '')); now = time; if (dt && !over) run(dt); else { drag([], []); crumble([]); zvuk.quiet(); level.mechs.quiet(); } const t1 = performance.now(); paint(over ? 0 : dt); const t2 = performance.now(); if (dt && !over && level.things) zvuk.glass(level.things, ears(), dt, views.length > 1 ? null : eye.yaw); if (dt && !over) { const yaw = views.length > 1 ? null : eye.yaw; zvuk.world(level, ears(), dt, yaw); level.mechs.hear(ears(), dt, yaw); } pace.took(t1 - t0, t2 - t1, performance.now() - t2); }); // стекло после рисования: свои новости оно складывает там, и звучит в том же кадре
const PATIENCE = 13000, late = () => performance.now() > PATIENCE; // «Пульт» ждёт 20 с. На очень медленном компьютере лучше открыться вовремя, а остальное показать на ходу. В стендах без видеокарты PATIENCE ставь побольше
mark(); await Promise.all([cries, draw.ready?.(4000)]); mark(); paint(0); mark(); for (const _ of level.places) { travel(1); if (!late()) { paint(0); paint(0); } mark(); } // steps, мс от открытия страницы: загрузился код; звуки, карта света и рисунки материалов; первый кадр; каждая карта по очереди, начиная со следующей за первой; допечено то, чему не нашлось файла (обычно сразу).
// каждый уровень рисуем раз, пока игру ещё не видно: иначе его шейдеры собираются посреди игры, на первой стрелке. Самый первый кадр лишний: в нём three ещё не посчитал лампы, и шейдеры с тенями выходят не те. А по второму кадру на уровень, потому что отражение в луже снимается по следам первого
const cooked = await draw.warm?.(Math.min(4000, 7000 - performance.now())); mark(); if (cooked) for (const _ of level.places) { travel(1); if (!late()) paint(0); } // рисунки материалов и карта света готовы ещё до открытия, и видеокарта их уже видела. Открываемся дольше семи секунд: допечётся по ходу игры, «Пульт» ждёт только 20
settle([place.yaw ?? 0, place.tilt]); Pult.on('start', pads); pads(); opened = Math.round(performance.now()); Pult.ready(); tidy(); // opened: сколько мс игра открывалась. Дольше 20 с «Пульт» не ждёт
