// Прогон правил без экрана.
//   node Games/dzyn/sim.mjs           проверки ошибок и короткая таблица
//   node Games/dzyn/sim.mjs 60        то же, но по 60 партий на строку, это минуты три
//   node Games/dzyn/sim.mjs 100 table только таблица, checks только проверки
import { play } from './public/game.js';
import * as N from './public/numbers.js';

const GAMES = +process.argv[2] || 20, ONLY = process.argv[3], ARENA = process.argv[4]; // четвёртым словом локация: bar, raft, rink, roof
let seed = 1; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; // прогон повторяется один в один
const FRAME = 1 / 60, rand = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)], pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–', avg = l => l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0;

/* ---------- стенд: поддельный Pult ---------- */
function bench(count, onEvent = () => {}, store = {}) {
  const on = {}, person = i => ({ id: `p${i}`, number: i + 1, name: `И${i}`, color: '#fff', online: true, pad(p) { this.now = p; }, vibrate(v) { for (const n of [v].flat()) if (!Number.isFinite(n) || n < 0) throw new Error(`вибрация ${v}`); } });
  const b = { t: 0, players: Array.from({ length: count }, (_, i) => person(i)), result: null, finishes: 0, log: [] };
  const Pult = { players: b.players, storage: { get: (k, d) => store[k] ?? d, set: (k, v) => { store[k] = v; } }, pad(p) { b.players.forEach(q => q.pad(p)); }, plural: () => 'очков', on: (n, f) => (on[n] ??= []).push(f), finish: r => { b.result = r; b.finishes++; } };
  b.fire = (n, e) => { if (!b.result) on[n]?.forEach(f => f(e)); if (n === 'start' && !b.voting) { b.S.left = 0; b.g.tick(.0001); if (b.arena || ARENA) b.S.arena = b.arena ?? ARENA; b.S.hole = b.S.rule.bottle ? 0 : N.ARENAS[b.S.arena].hole ?? 0; b.S.last = N.RINGS.length - (b.S.hole ? 2 : 1); } };
  b.g = play(Pult, e => { b.log.push(e.type); onEvent(e, b); }); b.S = b.g.S;
  b.tick = (dt = FRAME) => { if (!b.result) { b.t += dt; b.g.tick(dt); } };
  b.leave = p => { b.players.splice(b.players.indexOf(p), 1); b.fire('leave', { player: p }); };
  b.join = (p = person(b.next = (b.next ?? count) + 1)) => { b.players.push(p); b.fire('join', { player: p }); return p; };
  b.until = (test, max = 90) => { const end = b.t + max; while (!test() && b.t < end && !b.result) b.tick(); if (!test()) throw new Error('не дождались: ' + test); };
  b.swipe = (p, dx, dy, speed = .5) => { const l = Math.hypot(dx, dy) || 1; b.fire('swipe', { player: p, dx: dx / l, dy: dy / l, speed }); };
  b.tap = p => b.fire('tap', { player: p, x: 0, y: 0 });
  b.mug = p => b.S.mugs.find(m => m.id === p.id);
  return b;
}

/* ---------- человек: видит стол с опозданием, мажет, бывает наглым и осторожным ---------- */
const DELAY = .2;
function human(p, style = {}) {
  const h = { p, bold: style.bold ?? Math.random(), wild: style.wild ?? rand(.15, .45), brace: style.brace ?? 1, turtle: style.turtle, wait: rand(.2, .8), guard: 0, seen: null };
  h.act = (b, view, dt) => {
    h.wait -= dt; h.guard -= dt; const me = view.mugs.find(m => m.id === p.id && !m.out);
    if (!me) { // выбыл: кидает орехи
      const hand = view.hands.find(a => a.id === p.id); if (!hand || h.wait > 0) return; h.wait = rand(.9, 1.8); const m = pick(view.mugs.filter(m => !m.out)); if (!m) return;
      const a = Math.atan2(m.y - Math.sin(hand.a) * N.HANDS, m.x - Math.cos(hand.a) * N.HANDS) + rand(-h.wild, h.wild); return b.swipe(p, Math.cos(a), Math.sin(a), rand(.3, 1));
    }
    if (me.air) return;
    if (h.hold && (h.hold.left -= dt) <= 0) { b.fire('message', { player: p, data: { k: 'go', a: h.hold.a, f: .3 } }); h.hold = null; h.wait = rand(.3, .8); return; }
    const go = (x, y, s) => { if (Math.random() < .08) return; const a = Math.atan2(y, x) + rand(-h.wild, h.wild) + (Math.random() < .06 ? rand(-1.5, 1.5) : 0); if (s > .3 && Math.random() < .5) { h.hold = { a, left: rand(.25, 1.1) }; h.wait = 9; return b.fire('message', { player: p, data: { k: 'aim', a } }); } b.swipe(p, Math.cos(a), Math.sin(a), s); }; // иногда палец соскочил
    const foes = view.mugs.filter(m => m.id !== p.id && !m.out && !m.air), far = Math.hypot(me.x, me.y), R = view.radius;
    // испуг: на меня летят или сейчас ударит бутылка
    if (h.guard <= 0) {
      const scary = foes.some(f => { const dx = me.x - f.x, dy = me.y - f.y, d = Math.hypot(dx, dy) || 1; return d < 4.6 && ((f.vx - me.vx) * dx + (f.vy - me.vy) * dy) / d > 5; });
      let sweep = false; const o = view.bottle; if (o && far < o.half + 1.8) { let d = (Math.atan2(me.y, me.x) - o.a) * o.sign % Math.PI; if (d < 0) d += Math.PI; sweep = d * far / Math.max(1, Math.abs(o.w) * far) < .4; }
      if (scary || sweep) { h.guard = .5; if (Math.random() < h.brace * (h.turtle ? 1 : .62 - .4 * h.bold)) { b.tap(p); h.wait = Math.max(h.wait, .35); return; } if (sweep && Math.random() < .6) { h.wait = .4; return go(me.x, me.y, .1); } }
    }
    if (view.paw && view.paw !== h.seen) { h.seen = view.paw; const w = view.paw, across = me.x * -w.dy + me.y * w.dx, side = across - w.off; if (Math.abs(side) < 2.6 && Math.random() < .75) { let q = Math.sign(side || 1); if (Math.abs(across + q * 4) > R) q = -q; h.wait = .45; return go(-w.dy * q, w.dx * q, .2); } }
    if (h.wait > 0) return; h.wait = rand(.35, .75) + (1 - h.bold) * rand(.1, .5);
    const nx = me.x + me.vx * .35, ny = me.y + me.vy * .35; if (Math.hypot(nx, ny) > R * (.8 - .18 * (1 - h.bold))) { if (!view.hole) return go(-nx, -ny, rand(.1, .5)); const q = Math.random() < .5 ? 1 : -1; return go(-nx * .5 - ny * q, -ny * .5 + nx * q, 0); } // вокруг дыры, а не через неё
    if (view.hole && Math.hypot(nx, ny) < view.hole + 1.1) return go(nx, ny, .1);
    if (!foes.length) return;
    if (h.turtle) return b.tap(p);
    const near = [...foes].sort((a, c) => Math.hypot(a.x - me.x, a.y - me.y) - Math.hypot(c.x - me.x, c.y - me.y)), dist = Math.hypot(near[0].x - me.x, near[0].y - me.y);
    if (view.bomb === p.id) return go(near[0].x - me.x, near[0].y - me.y, 1);
    const hot = foes.find(f => f.id === view.bomb); if (hot && Math.hypot(hot.x - me.x, hot.y - me.y) < 5) return go(me.x - hot.x - me.x * .6, me.y - hot.y - me.y * .6, .4);
    if (Math.random() > .45 + .5 * h.bold && dist > 3) return far > 2.5 ? go(-me.x, -me.y, .1) : undefined;
    const prey = near.slice(0, 3).map(f => ({ f, w: Math.hypot(f.x, f.y) * .5 - Math.hypot(f.x - me.x, f.y - me.y) + (f.id === view.crown ? 2 : 0) + rand(0, 3) })).sort((a, c) => c.w - a.w)[0].f;
    go(prey.x - me.x, prey.y - me.y, Math.min(1, rand(.2, .7) + .3 * h.bold));
  };
  return h;
}
const look = S => ({ mugs: S.mugs.map(m => ({ id: m.id, x: m.x, y: m.y, vx: m.vx, vy: m.vy, out: m.out, air: m.air })), hands: [...S.hands].map(([id, h]) => ({ id, a: h.a })), hole: S.hole, radius: S.radius, bottle: S.bottle && { ...S.bottle }, paw: S.paw, bomb: S.bomb?.id, crown: S.crown, radius: S.radius });

/* ---------- одна партия ---------- */
function match(count, styles, stat) {
  const cause = new Map(); let from = 0, lead = null;
  const b = bench(count, (e, b) => {
    const S = b.S, why = (id, k) => cause.set(id, { k, t: S.time });
    if (e.type === 'intro') { cause.clear(); if (S.round === S.rounds) lead = new Map(b.players.map(p => [p.id, b.g.score(p.id)])); }
    if (e.type === 'go') from = b.t;
    if (e.type === 'hit' && e.b) { why(e.a, 'толчок'); why(e.b, 'толчок'); } if (e.type === 'hit' && e.thud) why(e.a, S.paw ? S.bottle && e.v !== 14 ? 'бутылка' : 'кот' : 'бутылка');
    if (e.type === 'nut') why(e.id, 'орех'); if (e.type === 'boom') for (const m of S.mugs) if (!m.out && Math.hypot(m.x - e.x, m.y - e.y) < 6.5) why(m.id, 'взрыв');
    if (e.type === 'drop' && b.players.some(p => p.id === e.id)) { const c = cause.get(e.id), k = c && S.time - c.t < 1.6 ? c.k : 'сам'; stat.falls++; if (e.by) stat.credit++; stat.why[k] = (stat.why[k] ?? 0) + 1; const r = stat.rounds[S.rule.title] ??= { lens: [], why: {}, falls: 0 }; r.falls++; r.why[k] = (r.why[k] ?? 0) + 1; cause.delete(e.id); if (S.rule.sway && S.time > 5) { stat.sway++; if (S.tilt.x * e.x + S.tilt.y * e.y > .5 * Math.hypot(S.tilt.x, S.tilt.y) * Math.hypot(e.x, e.y)) stat.down++; } }
    if (e.type === 'drop' && !b.players.some(p => p.id === e.id)) { stat.botFalls++; if (e.by) stat.botCredit++; }
    if (e.type === 'over') { const r = stat.rounds[S.rule.title] ??= { lens: [], why: {}, falls: 0 }; r.lens.push(b.t - from); r.wins = (r.wins ?? 0) + !!e.id; stat.lens.push(b.t - from); if (e.id) { stat.wins++; const i = +e.id.slice(1); stat.byStyle[i] = (stat.byStyle[i] ?? 0) + 1; } }
  });
  b.fire('start'); const minds = b.players.map((p, i) => human(p, styles?.[i])), past = [];
  while (!b.result && b.t < 1200) { b.tick(); if (b.S.phase !== 'play') { past.length = 0; continue; } past.push(look(b.S)); if (past.length > DELAY / FRAME) { const v = past.shift(); for (const h of minds) h.act(b, v, FRAME); } }
  if (!b.result) throw new Error(`зависло: ${count}`);
  stat.totals.push(b.t); const end = b.players.map(p => b.g.score(p.id)), top = Math.max(...end); stat.points.push(...end);
  if (count > 1) { const was = [...lead.values()].sort((a, c) => c - a), ahead = b.players.filter(p => lead.get(p.id) === was[0]), won = b.players.filter(p => b.g.score(p.id) === top); if (ahead.length === 1) { stat.led++; if (won.includes(ahead[0])) stat.held++; stat.gap += was[0] - was[1]; } const low = b.players.filter(p => lead.get(p.id) < was[(count - 1) >> 1] || count === 2 && lead.get(p.id) < was[0]); if (low.length) { stat.low++; if (won.some(p => low.includes(p))) stat.rose++; } b.players.forEach((p, i) => { if (won.includes(p)) stat.party[i] = (stat.party[i] ?? 0) + 1 / won.length; }); }
}
const fresh = () => ({ totals: [], lens: [], falls: 0, credit: 0, botFalls: 0, botCredit: 0, wins: 0, why: {}, rounds: {}, points: [], led: 0, held: 0, gap: 0, low: 0, rose: 0, sway: 0, down: 0, byStyle: {}, party: {} });
const whys = (w, n) => Object.entries(w).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pct(v, n)}`).join(', ');

function table() {
  const all = {}, tilt = { sway: 0, down: 0 };
  console.log('\nИгроков | партия, с (мин–макс) | раунд, с (10%–90%) | устоял | сбиты соперником | лидер перед финалом победил | победил кто-то из нижней половины | очков');
  for (const count of [1, 2, 3, 4, 5, 6, 8]) {
    const s = fresh(); for (let i = 0; i < GAMES; i++) match(count, null, s); const l = s.lens.sort((a, b) => a - b), at = q => l[Math.floor(q * (l.length - 1))].toFixed(0);
    console.log(`${count} | ${avg(s.totals).toFixed(0)} (${Math.min(...s.totals).toFixed(0)}–${Math.max(...s.totals).toFixed(0)}) | ${avg(l).toFixed(1)} (${at(.1)}–${at(.9)}) | ${pct(s.wins, l.length)} | ${pct(s.credit, s.falls)} | ${pct(s.held, s.led)}, отрыв ${(s.gap / (s.led || 1)).toFixed(1)} | ${pct(s.rose, s.low)} | ${avg(s.points).toFixed(1)}`);
    console.log(`    отчего падают: ${whys(s.why, s.falls)}; ничьи сбиты людьми ${pct(s.botCredit, s.botFalls)}\n    раунды: ${Object.entries(s.rounds).map(([k, r]) => `${k} ${avg(r.lens).toFixed(0)}`).join(', ')}`);
    tilt.sway += s.sway; tilt.down += s.down;
    if (count === 1) console.log('    победы: ' + Object.entries(s.rounds).map(([k, r]) => `${k} ${pct(r.wins ?? 0, r.lens.length)}`).join(', '));
    for (const [k, r] of Object.entries(s.rounds)) { if (count < 3) continue; const a = all[k] ??= { falls: 0, why: {} }; a.falls += r.falls; for (const [w, n] of Object.entries(r.why)) a.why[w] = (a.why[w] ?? 0) + n; }
  }
  console.log(`\nКачка: под уклон падают ${pct(tilt.down, tilt.sway)}, без качки было бы 33%`); console.log('\nОтчего падают люди в каждом раунде, от трёх игроков:'); for (const [k, r] of Object.entries(all)) console.log(`  ${k}: ${whys(r.why, r.falls)}`);
  // польза упора: один такой против трёх обычных. Поровну было бы 25%
  console.log('\nОдин особый игрок против трёх обычных, доля выигранных раундов и партий (поровну 25%):');
  for (const [name, style] of [['обычный', {}], ['никогда не упирается', { brace: 0 }], ['упирается почти всегда вовремя', { brace: 2 }], ['только упирается', { turtle: true }], ['наглый', { bold: 1 }], ['осторожный', { bold: 0 }], ['меткий', { wild: .08 }]]) {
    const s = fresh(); for (let i = 0; i < GAMES * 2; i++) match(4, [style], s); console.log(`  ${name}: ${pct(s.byStyle[0] ?? 0, s.wins) + ' и ' + pct(s.party[0] ?? 0, GAMES * 2)}`);
  }
}
/* ---------- проверки: каждая повторяет случай, который ломал или мог сломать правила ---------- */
const must = (ok, what) => { if (!ok) throw new Error(what); };
const sane = b => { for (const m of b.S.mugs) for (const k of ['x', 'y', 'vx', 'vy', 'h']) must(Number.isFinite(m[k]), `${k} кружки ${m.id}: ${m[k]}`); for (const n of b.S.nuts) must(Number.isFinite(n.x + n.y + n.vx + n.vy), 'орех: NaN'); must([...b.S.points.values()].every(Number.isFinite), 'счёт: NaN'); };
const started = (n, rule, store) => { const b = bench(n, undefined, store); b.fire('start'); if (rule) b.S.rule = N.ROUNDS[rule]; b.until(() => b.S.phase === 'play'); return b; };
const kill = (b, m, all) => { if (all) m.spare = 0; m.x = 30; m.y = 0; }, still = b => { for (const m of b.S.mugs) { m.think = 999; m.vx = m.vy = 0; } };
const wait = (b, s) => { const end = b.t + s; while (b.t < end && !b.result) { b.tick(); sane(b); } };
const winner = b => b.S.phase === 'over' ? b.S.result.winner : 'раунд идёт';
const lone = (arena, x, y) => { const b = started(2); b.S.arena = arena; b.S.hole = N.ARENAS[arena].hole ?? 0; still(b); for (const m of b.S.mugs) { m.spare = 9; m.x = 5; m.y = 5; } b.S.nextItem = 99; const m = b.mug(b.players[0]); m.x = x; m.y = y; return [b, m]; };
const CHECKS = {
  'край: никто не падает, пока середина кружки на столе, ни в одной локации'() { for (const arena of Object.keys(N.ARENAS)) for (let i = 0; i < 40; i++) { const b = bench(4); b.arena = arena; b.fire('start'); b.until(() => b.S.phase === 'play'); let last = null; const S = b.S; while (S.phase === 'play' && !b.result) { last = new Map(S.mugs.map(m => [m, { x: m.x, y: m.y, vx: m.vx, vy: m.vy, out: m.out, air: m.air, r: S.radius }])); b.log.length = 0; b.tick(); sane(b); for (const m of S.mugs) { const w = last.get(m); if (!m.out || !w || w.out || w.air || S.radius !== w.r || !S.radius) continue; const e = N.edge(N.ARENAS[arena], S.radius, S.hole, w.x, w.y); must(e.d > N.EDGE - 32 / 60 - .3, `${arena}: упала в ${(-e.d).toFixed(2)} от края`); } } } },
  'свесился с края и толкнулся назад: остался на столе'() { const [b, m] = lone('bar', N.TABLE + .3, 0); wait(b, .05); must(!m.out && m.lean > 0, 'уже упал'); b.fire('message', { player: b.players[0], data: { k: 'go', a: Math.PI, f: 1 } }); wait(b, .6); must(!m.out && m.lean === 0, 'не вернулся'); },
  'упавший летит наружу, а не сквозь доски'() { for (const [x, y] of [[N.TABLE + .7, 0], [0, -N.TABLE - .7], [-7.6, 7.6]]) { const [b, m] = lone('bar', x, y); wait(b, .02); must(m.out, 'стоит'); while (m.h > -1.2) b.tick(); must(Math.hypot(m.x, m.y) > N.TABLE + .7, 'прошёл сквозь стол'); } },
  'лапа цепляет всё, чего касается полоса'() { for (let i = 0; i < 400; i++) { const [b, m] = lone('bar', 0, 0), a = i * 2.4, off = Math.sin(i) * 6, dx = Math.cos(a), dy = Math.sin(a), along = -7 + (i % 14), side = (i % 9 - 4) / 4 * (N.PAW_WIDE + m.r * .8); m.x = dx * along - dy * (off + side); m.y = dy * along + dx * (off + side); if (Math.hypot(m.x, m.y) > N.TABLE - .5) continue; b.S.rule = N.ROUNDS.cat; b.S.paw = { dx, dy, off, aim: null, t: N.PAW_WARN - .01, tip: -N.PAW_REACH, hit: new Set(), struck: false }; for (const o of b.S.mugs) if (o !== m) { o.x = -m.x || 5; o.y = -m.y; o.out = true; o.smashed = true; o.back = 9; } wait(b, N.PAW_HIT + .05); must(Math.hypot(m.vx, m.vy) > 5 || m.out, `мимо: вдоль ${along}, вбок ${side.toFixed(2)}`); } },
  'держишь дольше: летишь быстрее'() { const speed = hold => { const [b, m] = lone('bar', 0, 0); b.fire('message', { player: b.players[0], data: { k: 'aim', a: 0 } }); wait(b, hold); must(m.aim, 'нет стрелки'); b.fire('message', { player: b.players[0], data: { k: 'go', a: 0, f: 0 } }); must(!m.aim, 'стрелка осталась'); return m.vx; }, [a, c, d] = [.05, .5, 1.3].map(speed); must(a < c && c < d && d > 19, [a, c, d].join()); },
  'мусор с телефона ничего не ломает'() { const [b] = lone('bar', 0, 0), p = b.players[0]; for (const data of [null, 5, 'x', {}, { k: 'aim' }, { k: 'aim', a: 'z' }, { k: 'go', a: NaN, f: 9 }, { k: 'go', a: 1, f: 'q' }, { k: 'nope' }]) { b.fire('message', { player: p, data }); wait(b, .05); } },
  'пауза отменяет замах'() { const [b, m] = lone('bar', 0, 0); b.fire('message', { player: b.players[0], data: { k: 'aim', a: 0 } }); wait(b, .5); b.fire('pause'); must(!m.aim && !m.charge, 'замах остался'); },
  'каждый бонус подбирается и действует'() { for (const type of Object.keys(N.ITEMS)) { const [b, m] = lone('bar', 0, 0), foe = b.mug(b.players[1]); foe.x = 4; foe.y = 0; m.spare = 0; b.S.items.push({ id: 1, type, x: .5, y: 0, h: 0, fall: 0, left: 5 }); wait(b, .1); must(!b.S.items.length && b.log.includes('pick'), type + ' не взят'); must({ big: m.big, pepper: m.pepper, shield: m.shield, boom: foe.vx > 3, ice: foe.ice && !m.ice, swirl: foe.swirl && !m.swirl, spare: m.spare === 1 }[type], type + ' не действует'); } },
  'спасатель возвращает один раз'() { const [b, m] = lone('bar', N.TABLE + 1, 0); m.shield = true; wait(b, .1); must(!m.out && !m.shield && N.edge(N.ARENAS.bar, b.S.radius, 0, m.x, m.y).d < 0, 'не спас'); m.x = 20; wait(b, .1); must(m.out, 'спас дважды'); },
  'голосование: большинство, ничья, никто не выбрал, ушедший'() { const go = votes => { const b = bench(3); b.voting = true; b.fire('start'); must(b.S.phase === 'choose', b.S.phase); votes.forEach((v, i) => v && b.fire('answer', { player: b.players[i], value: v })); return b; }; let b = go(['roof', 'roof', 'raft']); b.until(() => b.S.phase === 'intro', 2); must(b.S.arena === 'roof', b.S.arena); b = go([]); b.until(() => b.S.phase === 'intro', 20); must(b.S.arena === 'bar', b.S.arena); b = go(['rink', 'rink']); b.leave(b.players[2]); b.until(() => b.S.phase === 'intro', 2); must(b.S.arena === 'rink', b.S.arena); b = go(['any', 'any', 'nope']); b.until(() => b.S.phase === 'intro', 20); must(N.ARENAS[b.S.arena], b.S.arena); b = go(['raft']); b.join(); wait(b, 1); must(b.S.mugs.length === 4 && b.S.phase === 'choose', 'вошедший сломал выбор'); },
  'во всех локациях партия кончается сама'() { for (const arena of Object.keys(N.ARENAS)) for (const n of [1, 5]) { const b = bench(n); b.arena = arena; b.fire('start'); b.until(() => b.result, 500); } },
  'никто ничего не нажимает: партия кончается сама, итог один'() { for (const n of [1, 2, 4, 8]) { const b = bench(n); b.fire('start'); b.until(() => b.result, 500); must(b.finishes === 1 && b.result.scores.length === n, 'итог'); } },
  'пауза: при dt = 0 ничего не меняется'() { const b = started(3, 'final'), all = () => JSON.stringify([b.S.mugs, b.S.time, b.S.left, b.S.nuts, b.S.paw, b.S.bottle]); wait(b, 5); const was = all(); for (let i = 0; i < 50; i++) b.tick(0); must(was === all(), 'время идёт'); },
  'все ушли в любой фазе: итог ровно один'() { for (const phase of ['idle', 'intro', 'play', 'over']) { const b = bench(3); if (phase !== 'idle') { b.fire('start'); b.until(() => b.S.phase === phase); } for (const p of [...b.players]) b.leave(p); must(b.finishes === 1, `${phase}: итогов ${b.finishes}`); } },
  'вошли и вышли в любой фазе: партия идёт дальше'() { for (const phase of ['intro', 'play', 'over']) { const b = bench(3); b.fire('start'); b.until(() => b.S.phase === phase); const p = b.join(); wait(b, .5); b.swipe(p, 1, 0); b.tap(p); b.leave(p); b.join(p); b.leave(b.players[0]); b.until(() => b.result, 500); must(b.result.scores.length === 3, 'счёт'); } },
  'вошёл, пока читают задание: сразу с кружкой, всего не меньше четырёх'() { const b = bench(2); b.fire('start'); b.tick(); const p = b.join(); must(b.mug(p) && !b.S.hands.has(p.id) && b.S.mugs.length === 4, 'кружки нет'); b.leave(b.players[0]); must(b.S.mugs.length === 4 && b.S.mugs.filter(m => m.player).length === 2, 'не заменили ничьей'); must(new Set(b.S.mugs.map(m => m.id)).size === 4, 'повтор'); },
  'соперник ушёл до начала драки: раунд не достаётся даром'() { const b = bench(2); b.fire('start'); b.tick(); b.leave(b.players[1]); b.until(() => b.S.phase !== 'intro'); still(b); wait(b, 1); must(b.S.phase === 'play' && b.S.solo, 'раунд кончился'); },
  'соперник ушёл посреди драки: доигрываю против ничьих'() { const b = started(2); still(b); b.leave(b.players[1]); wait(b, .5); must(b.S.phase === 'play', 'раунд кончился'); for (const m of b.S.mugs) if (!m.player) kill(b, m); wait(b, .1); must(winner(b) === 'p0', 'не победил'); },
  'рекорд на одного не пишется, если играли вместе'() { const store = {}, b = started(2, null, store); b.leave(b.players[1]); b.until(() => b.result, 500); must(store.best === undefined && !/екорд/.test(b.result.text), 'рекорд в итогах: ' + b.result.text); },
  'ушёл держатель горячей кружки'() { const b = started(4, 'bomb'); still(b); b.until(() => b.S.bomb, 5); b.S.bomb.id = 'p1'; b.leave(b.players[1]); must(!b.S.bomb, 'фитиль без кружки'); b.tick(); must(!b.S.bomb, 'новая без передышки'); wait(b, 2); must(b.S.bomb, 'новой нет'); },
  'ушёл тот, кто передал горячую кружку: очко никому'() { const b = started(4, 'bomb'); still(b); b.until(() => b.S.bomb, 5); Object.assign(b.S.bomb, { id: 'p0', by: 'p1', left: .01 }); b.leave(b.players[1]); wait(b, 1); must(b.log.includes('boom') && b.g.score('p1') === 0, 'очко'); },
  'ушёл лидер: корона не остаётся у него'() { const b = bench(3); b.S.points.set('p0', 5).set('p1', 3); b.fire('start'); must(b.S.crown === 'p0', 'короны нет'); b.leave(b.players[0]); must(b.S.crown !== 'p0', 'до драки'); b.until(() => b.S.phase === 'play'); b.S.crown = 'p1'; b.leave(b.players[0]); must(b.S.crown === null, 'в драке'); },
  'ушёл задевший: очко никому'() { const b = started(3); still(b); b.mug(b.players[0]).last = { id: 'p1', t: b.S.time }; b.leave(b.players[1]); kill(b, b.mug(b.players[0])); wait(b, .1); must(![...b.S.points.values()].some(Boolean), 'очко'); },
  'все упали в один кадр: победителя нет'() { const b = started(4); for (const m of b.S.mugs) kill(b, m, true); wait(b, .1); must(winner(b) === null, winner(b)); },
  'упал с запасной ровно к концу раунда: победитель стоит на столе'() { const b = started(2); still(b); kill(b, b.mug(b.players[0])); kill(b, b.mug(b.players[1]), true); wait(b, 4); const m = b.mug(b.players[0]); must(winner(b) === 'p0' && !m.out && !m.air && Math.hypot(m.x, m.y) < b.S.radius, 'победителя не видно'); },
  'один: моя кружка в полёте, а ничья стоит: раунд не кончен'() { const b = started(1); still(b); const bots = b.S.mugs.filter(m => !m.player); kill(b, bots[0]); kill(b, bots[1]); kill(b, b.mug(b.players[0])); wait(b, 3); must(b.S.phase === 'play', 'раунд кончился'); kill(b, bots[2]); wait(b, .1); must(winner(b) === 'p0', 'не победил'); },
  'вторая кружка встаёт на сжатый стол'() { for (let i = 0; i < 30; i++) { const b = started(3); still(b); b.S.ring = 4; b.S.radius = N.RINGS[4]; b.S.time = N.LAST_CALL - 5; for (const p of b.players) Object.assign(b.mug(p), { x: 0, y: 0 }); kill(b, b.mug(b.players[0])); wait(b, 2.3); const m = b.mug(b.players[0]); must(!m.out && !m.air && Math.hypot(m.x, m.y) < b.S.radius, 'мимо стола'); } },
  'стол упал, пока вторая кружка в воздухе или ещё не поставлена'() { for (const ago of [1.7, .8]) { const b = started(3); still(b); b.S.ring = 4; b.S.radius = N.RINGS[4]; b.S.time = N.LAST_CALL - ago; for (const p of b.players) Object.assign(b.mug(p), { x: 0, y: 0 }); kill(b, b.mug(b.players[0])); wait(b, 1.9); must(winner(b) === null, `победил тот, кого нет на столе: ${winner(b)}`); } },
  'свайп и касание, пока кружка падает, и в полёте'() { const b = started(2); still(b); const p = b.players[0]; kill(b, b.mug(p)); wait(b, .2); b.swipe(p, 1, 0); b.tap(p); must(!b.mug(p).want && !b.S.nuts.length, 'падающая слушается'); b.until(() => b.mug(p).air, 3); b.swipe(p, 0, 1); must(!b.mug(p).vy, 'толкнулась в воздухе'); const was = b.log.length; b.until(() => !b.mug(p).air, 3); wait(b, .1); must(b.log.slice(was).includes('push'), 'свайп пропал'); },
  'касание отменяет отложенный свайп'() { const b = started(2); still(b); const p = b.players[0]; b.swipe(p, 1, 0); b.swipe(p, 1, 0); b.tap(p); wait(b, .42); must(b.mug(p).brace > 0, 'упор сорвался'); },
  'свайп нулевой длины и без силы'() { const b = started(2), p = b.players[0]; for (const [dx, dy, speed] of [[0, 0, 0], [NaN, 0, 1], [1, 0, undefined], [1, 0, NaN]]) { b.fire('swipe', { player: p, dx, dy, speed }); wait(b, .5); } },
  'кружки в одной точке и бутылка в самой середине'() { const b = started(4, 'bomb'); still(b); for (const m of b.S.mugs) m.x = m.y = 0; b.S.bottle = { a: 0, w: 0, half: 4, sign: 1 }; b.S.bomb = { id: 'p0', by: null, left: .01, safe: 9 }; wait(b, 1); },
  'взрыв ровно в середине стола: кружка улетает, а не скользит вечно'() { const b = started(4, 'bomb'); still(b); const m = b.mug(b.players[0]); m.x = m.y = 0; b.S.bomb = { id: 'p0', by: null, left: .001, safe: 9 }; b.tick(); must(Math.hypot(m.vx, m.vy) > 20, 'взорвалась и стоит'); },
  'после конца раунда никто не висит за краем стола'() { for (let i = 0; i < 20; i++) { const b = started(2), m = b.mug(b.players[0]); still(b); kill(b, b.mug(b.players[1]), true); m.x = -8.6; m.y = 0; b.tick(); m.vx = -20; must(winner(b) === 'p0', 'раунд идёт'); wait(b, 1.5); must(Math.hypot(m.x, m.y) <= b.S.radius, 'висит'); } },
  'случайные входы, выходы и свайпы: 150 партий'() { for (let i = 0; i < 150; i++) { const b = bench(1 + i % 8), gone = []; b.fire('start'); while (!b.result && b.t < 600) { b.tick(rand(.001, .05)); sane(b); if (b.result) break; if (Math.random() < .004 && b.players.length) { const p = pick(b.players); gone.push(p); b.leave(p); } else if (Math.random() < .004 && b.players.length < 8) b.join(gone.length && Math.random() < .5 ? gone.pop() : undefined); for (const p of b.players) if (Math.random() < .05) Math.random() < .2 ? b.tap(p) : b.swipe(p, rand(-1, 1), rand(-1, 1), Math.random()); must(b.S.mugs.every(m => !m.player || b.players.includes(m.player)), 'кружка ушедшего'); must(!b.S.crown || b.players.some(p => p.id === b.S.crown), 'корона ушедшего'); must(new Set(b.S.seats.map(p => p.id)).size === b.S.seats.length && b.S.seats.length <= 8, 'места'); } must(b.finishes === 1, `итогов ${b.finishes}`); } },
};
if (ONLY !== 'table') { let bad = 0; for (const [name, run] of Object.entries(CHECKS)) try { run(); console.log('  верно  ' + name); } catch (e) { bad++; console.log('  ОШИБКА ' + name + ': ' + e.message); } console.log(bad ? `Ошибок: ${bad}` : 'Проверки правил: ошибок нет'); if (bad) process.exitCode = 1; }
if (ONLY !== 'checks') table();
