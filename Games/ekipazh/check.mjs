// Проверка правил без браузера: node check.mjs. Играет сотни партий как попало и ищет, где правила врут.
//   node check.mjs 1000    больше случайных партий
import assert from 'node:assert/strict';
import { Game } from './public/game.js';
import { route, party } from './people.mjs';
import { seeded } from './public/luck.js';
import { LEGS, KEYS, HULL, PACE, SHORT, ORDER, EVENTS, BRAKE, TIME, BACK, LOSS, PLANETS, SAY, SAY_SILENT, PAIR_TIP, MIX } from './public/rules.js';
import { PLAIN, ECHO, COUNT, STUFF, THINGS, EXTRAS, FACES, deal, nameOf } from './public/words.js';
import { pic } from './public/pics.js';

const N = Number(process.argv[2]) || 300, DT = .05, CREWS = [2, 3, 4];
let done = 0;
function test(name, run) { const note = run(); done++; console.log(`  ${name}${note ? `: ${note}` : ''}`); }
const ids = crew => Array.from({ length: crew }, (_, i) => `p${i + 1}`);
const make = (crew, seed = 1, more = {}) => new Game({ ids: ids(crew), random: seeded(seed), legs: route(seeded(seed + 5)), ...more });

/* ---------- то, что обязано быть верно в любую секунду ---------- */
let beat = 0;
function honest(g) {
  beat++;
  assert.ok(Number.isFinite(g.hull) && g.hull >= 0 && g.hull <= HULL.full, `корпус ${g.hull}`);
  assert.ok(g.pace >= PACE.min * PACE.rank ** PACE.ranks - 1e-9 && g.pace <= PACE.max, `темп ${g.pace}`);
  assert.ok(g.total >= 0 && g.total <= 1 && Number.isFinite(g.way), `путь ${g.total}`);
  assert.ok(g.hull <= 0 || g.gone === LOSS.length || g.hull >= LOSS[g.gone].below, `кусок должен был отвалиться: ${g.hull}`);
  assert.equal(new Set(g.list().map(s => s.window)).size, g.crew, 'двое в одном окне');
  const used = new Set(), readers = new Set();
  for (const o of g.orders) {
    const by = g.seats.get(o.by), owner = g.seats.get(o.owner);
    assert.ok(by && owner && by !== owner, 'слово без хозяина или своё же');
    assert.ok(owner.keys.some(k => k.id === o.key), 'кнопки нет у того, у кого должна быть');
    assert.ok(!o.own || by.keys.some(k => k.id === o.own), 'своей кнопки для двойного нет');
    assert.equal(by.order, o); assert.ok(!readers.has(o.by), 'два слова на одном телефоне'); readers.add(o.by);
    for (const k of o.keys) { assert.ok(!used.has(k), 'одна кнопка в двух поручениях'); used.add(k); }
    assert.ok(o.total >= 2.2 && o.left <= o.total && o.left > -ORDER.late - DT, `время слова ${o.left} из ${o.total}`);
  }
  for (const s of g.seats.values()) {
    assert.ok(s.keys.length === KEYS || ['landing', 'won', 'lost'].includes(g.phase)); assert.ok(!s.order || g.orders.includes(s.order), 'повисшее слово');
    assert.ok(s.lock <= SHORT.time.at(-1), 'пульт замкнуло навсегда');
    if (beat % 9) continue;
    const v = g.view(s.id), text = JSON.stringify(v); if (!v) { assert.ok(['won', 'lost'].includes(g.phase)); continue; } assert.deepEqual(JSON.parse(text), JSON.parse(JSON.stringify(v))); assert.ok(text.length < 6000);
    // Телефон не знает, у кого кнопка: подсмотреть нельзя
    if (v.order) assert.deepEqual(Object.keys(v.order).sort(), ['art', 'half', 'id', 'left', 'own', 'say', 'sync', 'text', 'total']);
  }
}
// Играет без ошибок: каждое слово исполняет через slow секунд
function perfect(g, slow = 1.5) {
  if (g.phase === 'play') for (const o of [...g.orders]) if (o.total - o.left >= slow) { if (o.own) g.press(o.by, o.own, g.dealt); g.press(o.owner, o.key, g.dealt); if (o.own) g.release(o.by, o.own); g.release(o.owner, o.key); }
  if (g.phase === 'event' && g.event.name === 'rock' && g.event.t >= (g.event.waves[g.event.wave] ?? 99)) for (const id of g.seats.keys()) g.press(id, 'fire');
  if (g.phase === 'landing') for (const id of g.seats.keys()) if (g.soft < 1) g.press(id, 'brake');
}
function play(g, until = () => false, act = perfect) { let n = 0; while (!g.done && !until(g) && n++ < 900 / DT) { g.step(DT); act?.(g); honest(g); g.events.length = 0; } return g; }
// Портит корабль до нужного корпуса, как если бы куски уже отвалились
const wear = (g, hull) => { g.hull = hull; g.gone = LOSS.filter(l => hull < l.below).length; };
const to = (g, phase) => play(g, x => x.phase === phase), wait = (g, t, act = null) => { const end = g.time + t; return play(g, x => x.time >= end, act); };
const order = (g, ok = () => true) => { play(g, x => x.phase === 'play' && x.orders.some(ok), null); return g.orders.find(ok); };

console.log('«Экипаж», проверка правил');

test('слова и подписи', () => {
  const words = [...PLAIN, ...ECHO.flat(), ...STUFF, ...COUNT.flat().map(String)];
  for (const w of words) assert.ok(w.length <= 12, `длинно: ${w}`);
  for (const [name, list] of Object.entries({ PLAIN, STUFF, COUNT: COUNT.flat(), ...ECHO })) assert.equal(new Set(list).size, list.length, `повтор в ${name}`);
  for (const l of Object.values(LEGS)) { assert.ok(l.title.length <= 19 && l.tip.length <= 60, l.title); for (const [at, name] of l.events) assert.ok(at > 0 && at < .9 && ['rock', 'rocks', 'whale'].includes(name)); }
  for (const p of PLANETS) assert.ok(p.name.length <= 12);
  for (const l of LOSS) assert.ok(l.title.length <= 18 && l.tip.length <= 40); assert.ok(PAIR_TIP.length <= 60);
  for (const t of [...Object.values(SAY), SAY_SILENT]) assert.ok(t.length <= 16);
  for (const f of Object.keys(FACES)) assert.match(pic(f), /^<svg.+<\/svg>$/s);
  for (const a of Object.keys(THINGS)) for (const b of Object.keys(EXTRAS)) assert.match(pic(`${a}.${b}`), /^<svg.+<\/svg>$/s);
  assert.ok(!/undefined|NaN/.test(Object.keys(FACES).map(pic).join('') + pic('fish.crown')));
  return `${words.length} слов, ${Object.keys(FACES).length} рож, ${Object.keys(THINGS).length * Object.keys(EXTRAS).length} картинок`;
});

test('раздача кнопок', () => {
  for (const kind of [...new Set([...Object.values(LEGS).map(l => l.kind), ...MIX])]) for (const crew of CREWS) for (let i = 0; i < 200; i++) {
    const hands = deal(kind, crew, seeded(i * 7 + crew)), all = hands.flat();
    assert.equal(hands.length, crew); assert.ok(hands.every(h => h.length === KEYS));
    assert.ok(all.every(k => (k.text || k.art) && k.kind && nameOf(k)), kind); assert.equal(new Set(all.map(nameOf)).size, all.length, `две одинаковые кнопки, ${kind}: ${all.map(nameOf)}`);
    if (kind === 'plain') for (const part of [w => w.slice(0, 2), w => w.slice(-3)]) assert.equal(new Set(all.map(k => part(k.text))).size, all.length, `на первом отрезке слова похожи: ${all.map(nameOf)}`);
    if (kind === 'sign') for (const part of [0, 1]) { const n = {}; for (const k of all) n[k.art.split('.')[part]] = (n[k.art.split('.')[part]] ?? 0) + 1; assert.ok(Object.values(n).every(x => x > 1), 'картинку можно назвать одним словом'); }
  }
});

test('без ошибок долетает любой экипаж', () => {
  const time = [];
  for (const crew of CREWS) for (let i = 0; i < 4; i++) for (const rank of [0, 3, 12]) { const g = play(make(crew, 40 + i, { legs: route(null, i), rank })); assert.equal(g.phase, 'won', `экипаж ${crew}, рейс ${rank + 1}: ${g.phase}`); assert.ok(g.done && g.landed > .9); time.push(g.time); }
  return `партия ${Math.round(Math.min(...time))}–${Math.round(Math.max(...time))} с`;
});

test('никто ничего не нажимает', () => {
  const time = [];
  for (const crew of CREWS) for (let i = 0; i < 10; i++) { const g = play(make(crew, i), undefined, null); assert.equal(g.phase, 'lost'); assert.ok(g.done && g.missed > 3 && g.gone === LOSS.length); time.push(g.time); }
  assert.ok(Math.max(...time) < 130); return `корабль гибнет за ${Math.round(Math.min(...time))}–${Math.round(Math.max(...time))} с`;
});

test('любой выходит в любую секунду', () => {
  let n = 0;
  for (const crew of [3, 4]) for (let at = .3; at < 330; at += 2.9) {
    const g = play(make(crew, Math.round(at * 10)), x => x.time >= at); if (g.done) break;
    const gone = ids(crew)[n % crew], hull = g.hull, phase = g.phase, old = g.dealt; g.leave(gone); honest(g); n++;
    assert.equal(g.hull, hull, 'за уход никого не наказываем'); assert.ok(!g.seats.has(gone) && !g.owner('нет'));
    if (!['landing', 'won', 'lost'].includes(phase)) { assert.ok(g.dealt > old, 'кнопки должны раздаться заново'); assert.equal(g.orders.length, 0); }
    if (crew === 4 && n % 3 === 0) { g.leave([...g.seats.keys()][0]); honest(g); }
    play(g); assert.equal(g.phase, 'won', `после ухода на ${at.toFixed(1)} с (${phase}) партия не доиграна`);
  }
  return `${n} партий`;
});

test('входят и возвращаются в любую секунду', () => {
  let n = 0;
  for (let at = .3; at < 330; at += 3.7) { const g = play(make(2 + n % 2, Math.round(at * 10)), x => x.time >= at); if (g.done) break; const hull = g.hull; g.join('p9'); g.join('p9'); honest(g); wait(g, .4, null); assert.ok(g.hull > hull - 12); play(g); assert.equal(g.phase, 'won'); n++; }
  // Вошёл за миг до астероида: этот камень ему не засчитывают
  const g = make(2, 3), rock = play(g, x => x.event?.name === 'rock' && x.event.t > EVENTS.rock.first - .2); rock.join('p9'); for (const id of ['p1', 'p2']) rock.press(id, 'fire'); wait(rock, 1); assert.equal(rock.event.results[0].late.length, 0);
  return `${n} партий`;
});

test('остались вдвоём, потом один', () => { for (let at = 1; at < 320; at += 23) { const g = play(make(2, at), x => x.time >= at); g.leave('p1'); for (let i = 0; i < 400; i++) { g.step(DT); g.view('p2'); g.press('p2', 'fire'); } assert.ok(Number.isFinite(g.hull)); } });

test('на паузе ничего не меняется', () => {
  for (let at = 1; at < 330; at += 9) { const g = play(make(3, at), x => x.time >= at), snap = () => JSON.stringify([g, [...g.seats.values()].map(s => ({ ...s, down: [...s.down] })), ids(3).map(id => g.view(id))]), was = snap(); for (let i = 0; i < 30; i++) g.step(0); assert.equal(snap(), was); assert.equal(g.events.length, 0); }
});

test('опоздал чуть-чуть, нажал дважды, палец застрял', () => {
  for (let i = 0; i < 40; i++) {
    const crew = CREWS[i % 3]; let g = make(crew, i), o = order(g);
    play(g, () => o.left <= -ORDER.late * .6, null); const fixed = g.fixed; g.press(o.owner, o.key, g.dealt); assert.equal(g.fixed, fixed + 1, 'маленькое опоздание прощаем');
    g.press(o.owner, o.key, g.dealt); assert.equal(g.seats.get(o.owner).lock, 0, 'двойное нажатие не замыкает'); assert.equal(g.seats.get(o.owner).flash.kind, 'late');
    g = make(crew, i + 500); o = order(g); play(g, x => !x.orders.includes(o), null); g.press(o.owner, o.key, g.dealt); assert.equal(g.seats.get(o.owner).lock, 0, 'нажал сразу после провала: не замыкает');
  }
});

test('жать наугад невыгодно', () => {
  const g = make(3, 8), o = order(g), s = g.seats.get(o.by), locks = [];
  for (let i = 0; i < 6; i++) { play(g, () => !s.lock, null); g.hull = 100; wait(g, 1.3); const k = s.keys.find(k => !g.orders.some(x => x.keys.includes(k.id))); g.press(s.id, k.id, g.dealt); if (s.lock) { locks.push(s.lock); const f = g.fixed; for (const q of g.orders.filter(x => x.owner === s.id)) g.press(s.id, q.key, g.dealt); assert.equal(g.fixed, f, 'замкнувший пульт молчит'); } }
  assert.ok(locks.length > 2 && locks.at(-1) > locks[0]); for (const crew of CREWS) for (let i = 0; i < 20; i++) assert.ok(!party(crew, undefined, i, { mode: 'mash' }).won, 'наугад долетать нельзя');
  return `замыкает на ${locks.join(', ')} с`;
});

test('двойные поручения', () => {
  let n = 0;
  for (let i = 0; n < 25; i++) {
    const g = make(CREWS[i % 3], i, { legs: ['start', 'echo', 'signs', 'vacuum', 'landing'] }); play(g, x => x.leg === 2 && x.phase === 'play' && x.orders.some(o => o.own)); const o = g.orders.find(o => o.own); if (!o) continue; n++;
    const f = g.fixed; g.press(o.owner, o.key, g.dealt); assert.equal(g.fixed, f, 'одной кнопки мало'); assert.ok(g.view(o.by).order.half);
    if (n % 3 === 0) { g.release(o.owner, o.key); wait(g, ORDER.together + .3); if (!g.orders.includes(o)) continue; assert.ok(!o.parts[o.key], 'разошлись: начинаем заново'); g.press(o.by, o.own, g.dealt); assert.ok(g.orders.includes(o)); g.press(o.owner, o.key, g.dealt); assert.ok(!g.orders.includes(o)); }
    else if (n % 3 === 1) { wait(g, 1.7); if (!g.orders.includes(o)) continue; g.press(o.by, o.own, g.dealt); assert.ok(!g.orders.includes(o), 'удерживал, второй нажал: готово'); }
    else { g.release(o.owner, o.key); wait(g, .5); if (!g.orders.includes(o)) continue; g.press(o.by, o.own, g.dealt); assert.ok(!g.orders.includes(o), 'почти вместе: готово'); }
  }
  for (let i = 0; i < 30; i++) play(make(3, i), x => { assert.ok(!x.orders.some(o => o.own) || x.leg >= ORDER.pairFrom && !x.silent); return false; });
});

test('астероид и кит', () => {
  for (const crew of CREWS) for (let i = 0; i < 12; i++) {
    const legs = route(null, i), g = make(crew, i, { legs }); play(g, x => x.event?.name === 'rock'); wear(g, 60);
    for (const id of ids(crew)) g.press(id, 'fire');                       // рано: мимо, но попробовать ещё раз можно
    play(g, x => x.event.t >= EVENTS.rock.first - .2, null); const lazy = i % 2 ? null : 'p2'; for (const id of ids(crew)) if (id !== lazy) g.press(id, 'fire'); wait(g, 1);
    const r = g.event.results[0]; assert.deepEqual(r.late, lazy ? ['p2'] : []); assert.ok(lazy ? g.hull < 60 : g.hull > 60);
    play(g, x => x.event?.name === 'whale'); wear(g, 60); for (const id of ids(crew)) g.press(id, 'hush'); assert.equal(g.event.woke, null, 'сначала дают убрать пальцы');
    wait(g, EVENTS.whale.grace + .2, null); if (i % 2) { g.press('p1', 'hush'); g.press('p2', 'hush'); assert.equal(g.event.woke, 'p1'); assert.ok(g.hull < 60); } else { wait(g, EVENTS.whale.hold); assert.equal(g.event.woke, null); assert.ok(g.hull > 60); }
    play(g, x => !x.event); assert.equal(g.phase, 'play');
  }
});

test('попали все: астероид рвётся сразу, а второй камень просит нажать заново', () => {
  for (const crew of CREWS) {
    const g = to(make(crew, 5), 'event'), [first] = g.event.waves; play(g, x => x.event.t >= first - .3, null); for (const id of ids(crew)) g.press(id, 'fire');
    play(g, x => x.event.wave > 0, null); assert.ok(g.event.results[0].t < first + DT * 1.5, 'ждали зря'); assert.equal(g.view('p1').mode, 'good');
    const two = play(make(crew, 6), x => x.leg === 4 && x.event?.waves.length === 2), old = two.view('p1').key; play(two, x => x.event.wave === 1); assert.notEqual(two.view('p1').key, old); assert.equal(two.view('p1').mode, 'fire');
    play(two, x => x.event.wave === 2); assert.equal(two.phase, 'event'); play(two); assert.equal(two.phase, 'won');
  }
});

test('кусок отвалился: слова замирают и получают секунду назад', () => {
  for (const crew of CREWS) for (let i = 0; i < 12; i++) {
    const g = make(crew, i + 60, { legs: route(null, i) }); play(g, x => x.leg === i % 4 && x.phase === 'play' && x.orders.length > 1); wear(g, LOSS[i % 3].below + .5); const { gone } = g;
    play(g, x => x.phase !== 'play', null); if (g.phase !== 'shock') continue; assert.equal(g.gone, gone + 1); assert.equal(g.view('p1').mode, 'oops'); assert.equal(g.last.kind, 'slip');
    const left = g.orders.map(o => o.left), fixed = g.fixed; wait(g, TIME.shock / 2, x => { for (const o of x.orders) x.press(o.owner, o.key, x.dealt); }); assert.deepEqual(g.orders.map(o => o.left), left, 'часы слов идут'); assert.equal(g.fixed, fixed);
    if (i % 4 === 3 && crew < 4) { g.join('p9'); play(g, x => x.phase !== 'shock'); assert.equal(g.phase, 'redeal'); } else { play(g, x => x.phase !== 'shock', null); assert.equal(g.phase, 'play'); g.orders.forEach((o, k) => assert.ok(Math.abs(o.left - Math.min(o.total, left[k] + BACK)) < .1)); }
    g.hull = 100; play(g); assert.equal(g.phase, 'won');
  }
});

test('последняя капля названа честно', () => {
  const g = to(make(3, 5), 'event'); wear(g, 1); for (const id of ['p1', 'p3']) play(g, x => x.event.t >= x.event.waves[0], null).press(id, 'fire'); play(g, undefined, null); assert.equal(g.phase, 'lost'); assert.deepEqual(g.last, { kind: 'rock', late: ['p2'] });
  const w = play(make(3, 5), x => x.event?.name === 'whale'); wear(w, 2); wait(w, 2, null); w.press('p3', 'hush'); play(w, undefined, null); assert.deepEqual(w.last, { kind: 'whale', who: 'p3' });
  const d = play(make(2, 5), x => x.event?.waves.length === 2); wear(d, 1); play(d, x => x.event?.results.length, null); assert.equal(d.event.waves.length, 1, 'корабля нет, а второй камень летит');
});

test('на каждой остановке телефон сперва молчит, потом показывает новые кнопки', () => {
  const g = to(make(3, 11), 'break'); assert.equal(g.view('p1').mode, 'repair'); wait(g, TIME.briefing + .1, null); assert.equal(g.view('p1').look, 'break'); assert.equal(g.view('p1').keys.length, KEYS);
  // Вышел за миг до старта: кнопки новые у всех, поэтому показываем их заново, а отрезок всё равно объявляем один раз
  for (const phase of ['intro', 'break']) { const x = to(make(3, 12), phase); play(x, y => y.left < .5, null); x.leave('p1'); assert.equal(x.phase, 'redeal'); let go = 0; for (let i = 0; i < 6 / DT; i++) { x.step(DT); go += x.events.splice(0).filter(e => e.type === 'go').length; } assert.equal(go, 1); }
});

test('окно за человеком до конца партии', () => {
  const g = make(4, 1), at = id => g.seats.get(id).window; assert.deepEqual(ids(4).map(at), [0, 1, 2, 3]); g.leave('p1'); g.join('p1'); assert.deepEqual(ids(4).map(at), [0, 1, 2, 3]);
  const two = make(2, 1); assert.deepEqual(two.list().map(s => s.window), [1, 2]); two.join('p3'); two.join('p4'); assert.deepEqual(two.list().map(s => s.window), [1, 2, 0, 3]);
});

test('посадка', () => {
  for (const crew of CREWS) { const g = to(make(crew, 9), 'landing'); g.taps = 0; play(g, x => x.phase !== 'landing', null); assert.equal(g.phase, 'won', 'долетели, значит долетели: не тормозили, шлёпнулись'); assert.equal(g.landed, 0); }
  const g = to(make(2, 9), 'landing'); g.leave('p1'); assert.equal(g.phase, 'won', 'второй вышел на посадке, а победа пропала'); assert.equal(g.events.filter(e => e.type === 'won').length, 1);
  assert.ok(BRAKE.taps / BRAKE.time < 5, 'чаще пяти раз в секунду жать нечестно');
});

test('нажатие со старого пульта не считается', () => { const g = make(3, 2), o = order(g), n = g.dealt, s = g.seats.get(o.owner); g.leave(ids(3).find(id => id !== o.by && id !== o.owner)); g.press(o.owner, o.key, n); play(g, x => x.phase === 'play', null); g.press(o.owner, o.key, n); g.press(o.owner, g.seats.get(o.owner).keys[0].id, n); assert.equal(g.fixed, 0); assert.equal(s.lock, 0); });

test('мусор с телефона не роняет игру', () => { const g = make(3, 4); for (const key of ['', 'fire', 'brake', 'hush', '__proto__', 'k1', null, undefined, 5, {}]) for (const n of [0, NaN, null, 1e9, 'x']) play(g, () => true) && g.press('p1', key, n), g.press('чужой', key, n), g.release('p1', key), g.release('чужой', key); play(g); assert.equal(g.phase, 'won'); });

test('как попало', () => {
  const seen = { won: 0, lost: 0 }, kinds = new Set(); let time = 0;
  for (let i = 0; i < N; i++) {
    const r = seeded(i * 13 + 1), crew = CREWS[i % 3], g = new Game({ ids: ids(crew), random: seeded(i), rank: i % 9, legs: route(r) }), skill = r(), nerve = r() * .05; let next = 10, hand = 0;
    while (!g.done) {
      const dt = [.004, .016, .033, .05, 0][Math.floor(r() * 5)]; g.step(dt); if (g.time > 900) assert.fail('партия не кончается');
      if (r() < dt * 4 * skill) perfect(g, 1 + r() * 2);
      if (r() < nerve) { const s = g.list()[Math.floor(r() * g.crew)], k = ['fire', 'hush', 'brake', ...s.keys.map(x => x.id)][Math.floor(r() * 7)]; g.press(s.id, k, g.dealt); if (r() < .6) g.release(s.id, k); }
      if (r() < .001) g.resync(); if (r() < .002) g.releaseAll('p1');
      if (g.time > next) { next += 15 + r() * 90; if (r() < .5 && g.crew > 2) g.leave(g.list()[Math.floor(r() * g.crew)].id); else if (g.crew < 4) g.join(`q${++hand}`); }
      for (const e of g.events.splice(0)) kinds.add(e.type); honest(g);
    }
    seen[g.phase]++; time += g.time; assert.ok(['won', 'lost'].includes(g.phase));
  }
  for (const k of ['order', 'fix', 'miss', 'short', 'half', 'unhalf', 'rock', 'whale', 'beat', 'shot', 'blast', 'asleep', 'woke', 'calm', 'go', 'break', 'landing', 'tap', 'won', 'lost', 'left', 'joined', 'redeal']) assert.ok(kinds.has(k), `ни разу не случилось: ${k}`);
  return `${N} партий, долетели ${seen.won}, погибли ${seen.lost}, наиграно ${Math.round(time / 3600)} ч`;
});

test('новички долетают примерно в половине партий', () => { const out = CREWS.map(crew => { const n = 800; let won = 0; for (let i = 0; i < n; i++) won += party(crew, undefined, 900 + i * 17).won; const p = Math.round(won / n * 100); assert.ok(p >= 44 && p <= 61, `экипаж ${crew}: ${p} %`); return `${p} %`; }); return `вдвоём, втроём, вчетвером ${out.join(', ')}`; });

console.log(`Готово: проверок ${done}, ошибок нет`);
