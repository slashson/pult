// Модель людей: играет в настоящие правила (public/game.js) и показывает, как часто экипаж долетает.
//   node people.mjs            новички, все составы
//   node people.mjs 400        больше партий
//   node people.mjs 200 all    ещё медленные, путаники, опытные, следующие рейсы и те, кто молча жмёт наугад
//
// Человек в модели делает одно дело за раз: читает своё слово, кричит, слушает, ищет кнопку, жмёт.
// Крик слышат не всегда: чем больше людей кричит одновременно, тем хуже. Своё слово узнают не сразу, иногда путают и жмут не туда.
import { pathToFileURL } from 'node:url';
import { Game } from './public/game.js';
import { ROUTE, EVENTS } from './public/rules.js';
import { seeded } from './public/luck.js';

export const NOVICE = {
  slow: 1,                 // во сколько раз медленнее всё делает
  notice: [.4, 1.4],       // заметить новое слово на телефоне
  say: { plain: .65, echo: .6, count: .8, stuff: .8, sign: 1.3, face: 1.2 }, // сколько длится один крик
  again: [.5, 1.5],        // пауза перед повтором
  hear: .8, noise: .78,    // услышать крик в тишине; во сколько раз хуже с каждым, кто кричит одновременно
  busy: .72,               // и во сколько раз хуже, если сам занят
  find: { plain: [.5, 1.4], echo: [.6, 1.6], count: [.5, 1.4], stuff: [.6, 1.6], sign: [.8, 2], face: [.8, 2.2] }, // понять, что это моё, и найти кнопку
  mix: { plain: .02, echo: .1, count: .09, stuff: .05, sign: .08, face: .1 }, // нажать не ту
  alien: { plain: .004, echo: .03, count: .025, stuff: .012, sign: .025, face: .03 }, // принять чужое за своё
  dream: .08,              // отвлёкся: засмеялся, спорит, смотрит на телевизор
  sync: .78,               // нажать вместе с первого раза
  rock: .8, whale: .05,    // попасть по астероиду; не удержаться и разбудить кита
  learn: .04,              // насколько быстрее с каждым отрезком
};
const twice = list => Object.fromEntries(Object.entries(list).map(([kind, odds]) => [kind, odds * 2]));
export const KINDS = {
  новички: NOVICE,
  медленные: { ...NOVICE, slow: 1.25, hear: .78 },
  путаники: { ...NOVICE, mix: twice(NOVICE.mix), alien: twice(NOVICE.alien) },
  втянулись: { ...NOVICE, slow: .9, hear: .86, dream: .05 }, // те же новички, но партию-другую уже отыграли
  опытные: { ...NOVICE, slow: .78, hear: .92, dream: .03, sync: .9, rock: .93, whale: .01 },
  спецы: { ...NOVICE, slow: .62, hear: .96, noise: .9, dream: .01, sync: .96, rock: .98, whale: 0 },
};


export function route(random, pick = Math.floor(random() * 4)) { return ROUTE.map((leg, i) => Array.isArray(leg) ? leg[(pick >> (i - 1)) & 1] : leg); }

// mode: 'talk' говорят как люди, 'mash' молча жмут наугад, 'sleep' ничего не делают
export function party(crew, who = NOVICE, seed = 1, { rank = 0, mode = 'talk', legs, watch } = {}) {
  const random = seeded(seed), ids = Array.from({ length: crew }, (_, i) => `p${i + 1}`), game = new Game({ ids, random: seeded(seed + 7777), rank, legs: legs ?? route(random) });
  const rnd = ([a, b]) => a + (b - a) * random(), dt = .05, stat = { spent: [], work: 0, played: 0, perLeg: [], doubles: 0 };
  const people = ids.map(id => ({ id, busy: 0, order: null, sayAt: Infinity, saying: null, plans: [], did: null }));
  const speed = () => who.slow * (1 - who.learn * game.leg), shout = [];
  let guard = 0;
  while (!game.done && guard++ < 60 * 20 / dt) {
    game.step(dt); watch?.(game);
    for (const e of game.events.splice(0)) { if (e.type === 'fix') { stat.spent.push(e); if (e.double) stat.doubles++; } if (e.type === 'break' || e.type === 'landing' || e.type === 'lost') stat.perLeg.push({ hull: game.hull, at: game.time }); }
    const { phase, time } = game; if (phase === 'play') stat.played += dt;
    if (mode === 'sleep') continue;
    if (phase === 'landing') { if (random() < dt * 6) game.press(ids[Math.floor(random() * crew)], 'brake'); continue; }
    if (mode === 'mash') { for (const p of people) if (time >= p.busy) { p.busy = time + .15 + random() * .25; const s = game.seats.get(p.id); game.press(p.id, phase === 'event' ? game.event.name === 'rock' ? 'fire' : 'hush' : s.keys[Math.floor(random() * 4)].id, game.dealt); for (const k of s.keys) game.release(p.id, k.id); } continue; }
    if (phase === 'event') {
      const e = game.event;
      for (const p of people) {
        if (p.did === e) continue;
        if (e.name === 'rock') { const at = e.waves[e.wave]; p.wave ??= {}; if (at !== undefined && e.t >= at && p.wave[`${game.leg}-${game.fired}-${e.wave}`] === undefined) { const ok = p.wave[`${game.leg}-${game.fired}-${e.wave}`] = random() < who.rock; if (ok) game.press(p.id, 'fire'); } }
        else if (e.t > EVENTS.whale.grace + 1) { p.did = e; if (random() < who.whale) game.press(p.id, 'hush'); }
      }
      for (const p of people) { p.saying = null; p.busy = Math.max(p.busy, time + .3); } continue;
    }
    if (phase !== 'play') { for (const p of people) { p.plans = []; p.saying = null; p.order = null; } continue; }
    for (const p of people) {
      const s = game.seats.get(p.id), o = s.order;
      if (o || game.orders.some(x => x.owner === p.id)) stat.work += dt / crew;
      // Новое слово на своём телефоне
      if (o && p.order !== o.id) { p.order = o.id; p.sayAt = time + rnd(who.notice) * speed() + (random() < who.dream ? 1.5 + random() * 1.5 : 0); }
      if (!o) { p.order = null; p.saying = null; p.sayAt = Infinity; }
      // Кричит: рот не мешает рукам, но мешает слушать
      if (p.saying && time >= p.saying.end) {
        const { order, noise } = p.saying, kind = game.key(order.key)?.kind; p.saying = null; p.sayAt = time + rnd(who.again) * speed();
        if (game.orders.includes(order)) for (const q of people) if (q !== p) {
          const mine = order.owner === q.id, ok = random() < who.hear * who.noise ** noise * (q.saying || time < q.busy ? who.busy : 1);
          if (!ok) continue;
          if (mine && !q.plans.some(x => x.order === order)) q.plans.push({ order, kind, at: 0 });
          else if (!mine && random() < who.alien[kind]) q.plans.push({ order, kind, at: 0, wrong: true });
        }
      }
      if (o && !p.saying && time >= p.sayAt) { const kind = game.key(o.key).kind; p.saying = { order: o, end: time + who.say[kind] * Math.sqrt(speed()), noise: people.filter(q => q !== p && q.saying).length }; p.sayAt = Infinity; }
      // Услышал своё: ищет кнопку и жмёт, по одному делу за раз
      p.plans = p.plans.filter(x => game.orders.includes(x.order) || x.at);
      const plan = p.plans[0]; if (!plan) continue;
      if (!plan.at) { if (time < p.busy) continue; plan.at = time + rnd(who.find[plan.kind]) * speed() + (random() < who.dream ? 1 + random() : 0); p.busy = plan.at; continue; }
      if (time < plan.at) continue;
      p.plans.shift(); if (s.lock > 0) { p.busy = time + .3; if (!plan.wrong) p.plans.push({ ...plan, at: 0 }); continue; }
      const slip = plan.wrong || random() < who.mix[plan.kind], others = s.keys.filter(k => k.id !== plan.order.key);
      if (slip) { const k = others[Math.floor(random() * others.length)]; game.press(p.id, k.id, game.dealt); game.release(p.id, k.id); if (!plan.wrong) p.plans.push({ ...plan, at: 0 }); p.busy = time + .4; continue; }
      if (plan.order.own && random() > who.sync) { p.busy = time + .5; p.plans.push({ ...plan, at: 0 }); continue; }
      if (plan.order.own) game.press(plan.order.by, plan.order.own, game.dealt);
      game.press(p.id, plan.order.key, game.dealt); game.release(p.id, plan.order.key); if (plan.order.own) game.release(plan.order.by, plan.order.own);
      p.busy = time + .25;
    }
  }
  return { game, stat, won: game.phase === 'won', time: game.time, hull: game.hull };
}

const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), pct = x => `${Math.round(x * 100)}%`.padStart(4);
export function many(crew, who, n, options = {}, from = 1) {
  const runs = Array.from({ length: n }, (_, i) => party(crew, who, from + i * 101, options)), won = runs.filter(r => r.won), lost = runs.filter(r => !r.won);
  return { win: won.length / n, time: mean(runs.map(r => r.time)), wonTime: mean(won.map(r => r.time)), lostTime: mean(lost.map(r => r.time)), hull: mean(won.map(r => r.hull)), fixed: mean(runs.map(r => r.game.fixed)), missed: mean(runs.map(r => r.game.missed)), shorts: mean(runs.map(r => r.game.shorts)),
    rate: mean(runs.map(r => r.game.fixed / r.stat.played * 60)), work: mean(runs.map(r => r.stat.work / r.stat.played)), pace: mean(runs.map(r => r.game.pace)), doubles: mean(runs.map(r => r.stat.doubles)), legs: [1, 2, 3, 4, 5].map(k => runs.filter(r => r.stat.perLeg.length >= k && (r.won || r.stat.perLeg.length > k)).length / n), runs };
}
export const line = (name, r) => `${name.padEnd(30)} долетели ${pct(r.win)}  | партия ${Math.round(r.time)} с, победная ${Math.round(r.wonTime)} с | корпус в победах ${Math.round(r.hull)} | починили ${r.fixed.toFixed(0)}, проспали ${r.missed.toFixed(1)}, замкнуло ${r.shorts.toFixed(1)} | ${r.rate.toFixed(0)} кнопок в минуту, при деле ${pct(r.work)} | темп ×${r.pace.toFixed(2)} | прошли отрезки ${r.legs.map(pct).join('')}`;

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = Number(process.argv[2]) || 200, all = process.argv[3] === 'all';
  for (const [name, who] of Object.entries(all ? KINDS : { новички: NOVICE })) for (const crew of [2, 3, 4]) console.log(line(`${name}, ${crew}`, many(crew, who, n)));
  if (all) for (const crew of [2, 3, 4]) console.log(line(`молча жмут наугад, ${crew}`, many(crew, NOVICE, Math.min(n, 100), { mode: 'mash' })));
  if (all) for (const crew of [2, 3, 4]) console.log(line(`не делают ничего, ${crew}`, many(crew, NOVICE, 20, { mode: 'sleep' })));
  if (all) for (const [name, rank] of [['новички', 1], ['втянулись', 1], ['втянулись', 2], ['втянулись', 3], ['опытные', 4]]) for (const crew of [2, 3, 4]) console.log(line(`${name}, рейс ${rank + 1}, ${crew}`, many(crew, KINDS[name], n, { rank })));
}
