// Правила: заезд, карт на дороге и в воздухе, предметы. Ни Pult, ни Three.js здесь нет, поэтому всё проверяется без браузера.
// Внутри время идёт ровными шагами TICK, поэтому заезд одинаковый при любой частоте кадров. Наружу s, d, h, up отдаются
// сглаженными между двумя шагами (на шаг позже), чтобы картинка не дрожала: настоящие лежат в now, прошлые в was, перед расчётом настоящие возвращаются.
import { LAPS, TIME, KART, DRIFT, SLIDE, CUTS, PIPE, FLY, BOOST, PAD, SPRING, START, HIT, SWIPE, SHAKE, TRICK, SHOVE, DRAFT, ICE, BELT, ROULETTE, BOX_BACK, ITEMS, REACH, PUDDLE, HELP } from './numbers.js';
import { random, TUBE } from './track.js';
import { Driver } from './bot.js';

// Полосы: s у всех меряется по главной дороге, d и h по своей полосе lane. Меняются они только в #move, и прошлое место (was) пересчитывается туда же, поэтому сглаживание не прыгает.

export const TICK = 1 / 120;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = time => 1 - Math.exp(-TICK / time);
const less = v => Math.max(0, v - TICK);
const RIM = [-1, -.5, 0, .5, 1].flatMap(a => [[a, 1], [a, -1], [1, a], [-1, a]]); // точки по краю прямоугольника, в долях
const copy = (to, from) => { to.s = from.s; to.d = from.d; to.h = from.h; to.up = from.up; };
const DIRS = ['up', 'down', 'left', 'right'], HAND = ease(KART.hand), ICY = ease(KART.hand * ICE.hand), PUSH = Math.exp(-TICK / .22), HELPING = ease(1.5), SLIDING = ease(SLIDE.ease), WING = ease(FLY.hand), LEAD = ease(.08);
const ROUND = 2 * Math.PI * TUBE, FULL = .999; // один оборот по трубе; с какой доли труба уже сомкнулась

export class Race {
  phase = 'lights'; time = -TIME.lights; springs = []; karts = []; things = []; boxes = []; movers = [];
  #events = []; #left = 0; #rnd; #order = []; #drivers = []; #inputs = []; #lamps = 4; #id = 0; #done = 0; #pace = []; #joints = []; #first = null; #alone = null; rest = null; // rest: столько секунд осталось тем, кто ещё едет; null: не торопим
  #bumped = new Map();

  constructor({ track, racers, seed = 1 }) {
    this.track = track; this.#rnd = random(seed * 7919 + 17); this.finish = track.length * LAPS;
    this.#pace = track.lanes.map(b => {
      if (!b.i) return 1; const missed = [...track.pads, ...track.ramps, ...track.springs].filter(o => { const w = track.apart(o.s, b.s); return !o.lane && !o.fly && w > 0 && w < b.len; }).length;
      let bends = 0, more = 0; for (let w = 0; w < b.len; w += 2) { const q = Math.abs(track.curve(b.s + w)) * 2; bends += q; more += q - Math.abs(track.curve(b.s + w, b.i)) * 2 * b.own / b.len; } const main = b.len - bends * CUTS.inside; // столько метров на самом деле едут по главной
      return clamp(b.own / (main - KART.top * ((b.gain ?? CUTS.gain) + missed * CUTS.bonus + Math.max(0, more) * CUTS.drift)), ...CUTS.pace);
    });
    const inside = (s, q) => track.apart(s, q[0]) >= 0 && track.apart(s, q[1]) <= 0; // по метрам: спрашивают часто
    this.#joints = track.lanes.map(b => Uint8Array.from({ length: Math.ceil(track.length) }, (_, m) => { for (const c of track.lanes) if (c.i && (!b.i || b === c)) { if (inside(m + .5, c.fork)) return 1; if (inside(m + .5, c.merge)) return 2; } return 0; }));
    const grid = this.#grid(racers);
    this.karts = racers.map((r, i) => ({
      i, human: !!r.human, gone: false, skill: r.skill ?? .5, s: -4 - grid[i] * 2.8, d: grid[i] % 2 ? 4.2 : -4.2, h: 0, v: 0, up: 0, vy: 0, shelf: 0, lap: 1,
      steer: 0, drift: 0, charge: 0, level: 0, boost: 0, item: null, roulette: 0, lid: 0, broom: 0, wet: 0, magnet: 0, magnetTo: null, spin: 0, safe: 0,
      rough: false, air: false, wrong: false, place: grid[i] + 1, finished: null,
      shake: null, jam: 0, trick: 0, trickDir: null, tricks: 0, leap: false, draft: 0, shoveIn: 0, shoveDir: 0,
      lane: 0, keep: 0, quit: 0, paved: false, fly: false, pitch: 0, slide: 0, // полоса; летит на крыле; куда носом в полёте −1…1; насколько вошёл в занос 0…1 (плавно)
      push: 0, help: 0, shoving: 0, shoved: false, asks: [], hush: 0, deaf: false, still: 0, idle: 0, grip: 0, rise: 0, rid: 0, cold: 0, held: false, armed: false, lean: 0, lead: 0, tapAt: -99, clean: false, forked: 0, guide: null, pipe: false, landing: false, ringAt: {}, wing: 0, hover: 0, pad: false, touch: 0, dragged: false, // служебное: картинке не нужно
    }));
    this.#order = [...this.karts].sort((a, b) => a.place - b.place); this.#order.forEach((k, n) => { k.place = n + 1; });
    this.#drivers = racers.map((r, i) => new Driver({ skill: r.human ? .4 : r.skill ?? .5, seed: seed * 131 + i * 17 + 5 }));
    this.boxes = track.boxes.map(b => ({ s: b.s, d: b.d, lane: b.lane, ready: true, back: 0 }));
    this.movers = track.movers.map((m, n) => ({ s: m.s, d: this.moverAt(n, this.time), lane: 0, h: 0, up: 0, kind: m.kind, r: m.r, still: m.still }));
    this.#keep();
  }

  // Места на старте: заданные, остальным как выпадет. Люди стартуют из середины, чтобы было кого догонять и от кого убегать
  #grid(racers) {
    const all = racers.map((_, n) => n), out = racers.map(r => r.grid), mix = a => a.map(v => [this.#rnd(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
    const free = new Set(all.filter(n => !out.includes(n))), from = Math.max(0, Math.floor((racers.length - racers.filter(r => r.human).length) / 2));
    const people = mix(all.filter(i => out[i] === undefined && racers[i].human)), rest = mix(all.filter(i => out[i] === undefined && !racers[i].human));
    const near = [...free].sort((a, b) => a - b), start = clamp(from, 0, Math.max(0, near.length - people.length));
    people.forEach((i, n) => { out[i] = near[start + n]; free.delete(out[i]); }); const left = [...free];
    rest.forEach((i, n) => { out[i] = left[n]; }); return out;
  }

  moverAt(n, time) { const m = this.track.movers[n], turns = time / m.period; if (m.still !== undefined) return m.still; if (m.round) return m.reach * (2 * (turns - Math.floor(turns)) - 1); return m.reach * Math.sin(2 * Math.PI * time / m.period); }
  drain() { return this.#events.splice(0); }
  leave(i) { const k = this.karts[i]; if (k) { k.gone = true; k.asks = []; if (k.shake) { k.shake = null; k.rid = this.#ridTime(k); } } }
  // Свайп человека: 'up' | 'down' | 'left' | 'right', с клавиатуры ещё 'any'. Что он значит, решает #act. Пришёл чуть рано: немного подождёт
  swipe(i, dir) { const k = this.karts[i]; if (k?.human && !k.gone && (dir === 'any' || DIRS.includes(dir))) this.#ask(k, dir); }
  use(i, back = false) { const k = this.karts[i]; if (k?.human && !k.gone) this.#ask(k, back ? 'back' : 'item'); } // только предмет: стрелки и трюки не трогает, а пока стрелки висят, ничего
  tap(i) { const k = this.karts[i]; if (k?.human && !k.gone) this.#ask(k, 'tap'); } // палец только что лёг справа: стучит по дебаффу. Больше ничего не значит, предмет бросает use
  launch(i) { const k = this.karts[i]; if (k?.human && !k.gone) this.#press(k); } // коснулся справа до зелёного
  // Рывок со старта: одно касание вовремя. Кто стучит без остановки, тому ничего
  #press(k) { if (this.phase !== 'lights') return; k.clean = this.time - k.tapAt > .8; k.tapAt = this.time; }
  #ask(k, dir) { if (this.phase === 'race' && k.finished === null && k.asks.length < 4) k.asks.push({ dir, left: SWIPE.wait, air: false }); }
  #tell(type, i, data) { this.#events.push({ type, i, ...data }); if (this.#events.length > 600) this.#events.shift(); }

  step(dt, inputs = []) {
    if (!(dt > 0)) return;
    this.#inputs = inputs; this.#left += dt; if (this.#left < TICK - 1e-9) return this.#show();
    this.#each(o => copy(o, o.now));
    while (this.#left >= TICK - 1e-9) { this.#left = Math.max(0, this.#left - TICK); this.#keep(); this.#tick(); }
    this.#each(o => { if (o.now) copy(o.now, o); else this.#born(o); }); this.#show();
  }
  #each(f) { this.karts.forEach(f); this.things.forEach(f); this.movers.forEach(f); }
  #born(o) { copy(o.now = {}, o); copy(o.was = {}, o); }
  #keep() { this.#each(o => { if (o.was) copy(o.was, o); else this.#born(o); }); } // где всё было шаг назад
  #show() {
    const t = clamp(this.#left / TICK);
    this.#each(o => { const { was, now } = o; o.s = was.s + (now.s - was.s) * t; o.d = was.d + (now.d - was.d) * t; o.h = was.h + (now.h - was.h) * t; o.up = was.up + (now.up - was.up) * t; });
  }

  /* ---------- ход заезда ---------- */
  #tick() {
    this.time += TICK; this.movers.forEach((m, n) => { m.d = this.moverAt(n, this.time); if (m.was && this.track.movers[n].round && Math.abs(m.d - m.was.d) > ROUND / 2) m.was.d += Math.sign(m.d - m.was.d) * ROUND; });
    if (this.phase === 'lights') {
      const n = Math.ceil(-this.time / (TIME.lights / 3) - 1e-6); if (n < this.#lamps && n > 0) { this.#lamps = n; this.#tell('light', -1, { n }); }
    }
    const green = this.phase === 'lights' && this.time >= -1e-9; if (green) { this.phase = 'race'; this.time = Math.max(0, this.time); this.#tell('go', -1); }
    for (const k of this.karts) {
      const bot = !k.human || k.gone || k.finished !== null || this.phase === 'done', raw = bot ? this.#drivers[k.i].think(k, this, TICK) : this.#inputs[k.i];
      const num = v => clamp(Number.isFinite(v) ? v : 0, -1, 1), x = num(raw?.x), hold = bot && !!raw?.drift; k.auto = !bot; k.wing = num(raw?.y);
      k.steer += (x - k.steer) * (this.track.zone(k.s, k.lane) === 'ice' && !k.air ? ICY : HAND); if (Math.abs(k.steer) < 1e-4) k.steer = 0; k.lead += (k.steer - k.lead) * LEAD;
      k.tap = hold && !k.held; k.held = hold; if (hold || Math.abs(x - k.grip) > .08 || Math.abs(k.wing - k.rise) > .08) { k.idle = 0; k.grip = x; k.rise = k.wing; } else k.idle += TICK; // не рулит: касания и свайпы за езду не считаются if (k.tap) this.#press(k); if (!hold) k.armed = false;
      if (bot && raw.swipe) this.#ask(k, raw.swipe);
      const early = this.time - k.tapAt; if (green && k.clean && early >= START.good[0] && early <= START.good[1]) { this.#tell('launch', k.i); this.#boost(k, 'start', 2, START.boost); }
    }
    if (this.phase === 'lights') return;
    this.#helping();
    for (const b of this.boxes) if (!b.ready && (b.back -= TICK) <= 0) b.ready = true;
    for (const k of this.karts) this.#timers(k); for (const k of this.karts) if (k.magnet > 0) this.karts[k.magnetTo].dragged = true;
    for (const k of this.karts) { this.#hang(k); this.#answer(k); this.#stream(k); } for (const k of this.karts) this.#drive(k);
    this.#touch(); this.#fly();
    if (this.phase === 'race') { for (const k of this.karts) if (k.finished === null) this.#meet(k); this.#line(); this.#places(); this.#over(); }
  }

  // Мягкая резинка. Компьютеры поделены между людьми по порядку на дороге и держатся каждый возле своего: и отставшему есть с кем бороться.
  // Людям достаётся чуть-чуть. Слабый компьютер ещё и не дожимает газ
  #helping() {
    const run = this.#order.filter(k => k.finished === null); if (!run.length) return;
    const awake = k => k.human && !k.gone && k.idle < HELP.sleep, men = run.filter(awake), bots = run.filter(k => !k.human || k.gone), lead = Math.max(...run.map(k => k.s)), mid = run.reduce((n, k) => n + k.s, 0) / run.length,
      easy = men.length || !run.some(k => k.human && !k.gone) ? HELP.weak : 0; // спящему не поддаются
    for (const k of this.karts) {
      const man = awake(k), ref = men.length ? men[Math.floor(Math.max(0, bots.indexOf(k)) * men.length / Math.max(1, bots.length))]?.s ?? mid : mid, gap = clamp((ref - k.s) / HELP.far, -1, 1),
        want = k.finished !== null ? -.12 : !man && k.human && !k.gone ? 0 : man ? clamp((lead - k.s - 20) / HELP.far) * HELP.human : gap * (gap > 0 ? HELP.behind : HELP.ahead) - (k.human ? 0 : easy * (1 - k.skill) ** 2);
      k.help += (want - k.help) * HELPING;
    }
  }

  #timers(k) {
    k.boost = less(k.boost); k.lid = less(k.lid); k.broom = less(k.broom); k.wet = less(k.wet); k.safe = less(k.safe); k.touch = less(k.touch); k.dragged = false;
    k.jam = less(k.jam); k.shoveIn = less(k.shoveIn); k.hush = less(k.hush); if (!(k.shoving = less(k.shoving))) k.shoveDir = 0;
    if (k.spin > 0 && !(k.spin = less(k.spin))) k.safe = HIT.safe;
    if (k.roulette > 0 && !(k.roulette = less(k.roulette))) { k.item = this.#pick(k); this.#tell('item', k.i, { item: k.item }); }
    if (k.magnet > 0) {
      const to = this.karts[k.magnetTo], gap = to.s - k.s; k.magnet = less(k.magnet);
      if (gap < 5 || gap > ITEMS.magnet.range * 1.5 || !k.magnet || to.finished !== null) { k.magnet = 0; k.magnetTo = null; if (gap < 5) this.#boost(k, 'magnet', 1, .5); }
    }
  }

  /* ---------- свайпы: дебаффы, трюки, толчки ---------- */
  #ill(k, why) { return why === 'magnet' ? k.dragged : why === 'rain' ? k.wet > 0 : k[why] > 0; }
  #ridTime(k) { const [slow, fast] = SHAKE.bot; return (slow + (fast - slow) * k.skill) * (.75 + this.#rnd() * .5); }
  // Повисло то, что сбивают. Кручение важнее всего; остальное: новое сменяет старое
  #sick(k, why) {
    if (!k.human || k.gone) { if (why === 'spin' || !(k.rid > 0)) k.rid = this.#ridTime(k); return; }
    if (k.shake?.why === 'spin' && why !== 'spin' || k.shake?.why === why && why === 'magnet') return;
    const need = []; for (const step of SHAKE[why]) { let dir = step; while (dir === 'any' || step === 'any' && dir === need.at(-1)) dir = DIRS[Math.floor(this.#rnd() * 4)]; need.push(dir); }
    k.shake = { why, need, done: 0, last: null }; k.asks = []; this.#tell('shake', k.i, { why, need: [...need] });
  }
  // Прошло само: стрелки пропадают. Под одним дебаффом был другой: его стрелки возвращаются, если ему ещё долго
  #hang(k) {
    if (k.shake && !this.#ill(k, k.shake.why)) this.#free(k);
    if (k.finished !== null) { k.shake = null; k.rid = 0; return; }
    if (!k.human || k.gone) { if (k.rid > 0 && !(k.rid = less(k.rid))) { for (const why of ['spin', 'jam', 'rain', 'magnet']) if (this.#ill(k, why)) { this.#rid(k, why); break; } }
      else if (!k.rid && (k.jam > .5 || k.wet > .5 || k.dragged)) k.rid = this.#ridTime(k); return; }
    if (!k.shake) { const why = k.jam > 1 ? 'jam' : k.wet > 1 ? 'rain' : k.dragged ? 'magnet' : null; if (why) this.#sick(k, why); }
  }
  // Дебаффа больше нет, а палец ещё стучит или трёт: лишнее не должно бросить предмет или толкнуть соседа
  #free(k) { k.deaf = k.shake.need.includes('tap') || k.wet > 0 || k.dragged; k.hush = k.deaf ? SHAKE.deaf : SHAKE.hush; k.still = this.time + SHAKE.still; k.shake = null; }
  #quiet(k) { if (this.time < k.still) k.hush = Math.max(k.hush, k.deaf ? SHAKE.deaf : SHAKE.hush); return true; }
  #rid(k, why) {
    if (k.shake) this.#free(k); this.#tell('shaken', k.i, { why });
    if (why === 'spin') { k.spin = 0; k.safe = HIT.safe; k.v = Math.max(k.v, KART.top * SHAKE.speed); this.#boost(k, 'shaken', 1, SHAKE.boost); }
    if (why === 'rain') k.wet = 0; if (why === 'jam') k.jam = 0;
    if (why === 'magnet') { k.dragged = false; for (const q of this.karts) if (q.magnetTo === k.i) { q.magnet = 0; q.magnetTo = null; } }
  }
  #answer(k) { if (k.asks.length) k.asks = k.asks.filter(ask => !this.#act(k, ask) && (ask.left -= TICK) > 0); }
  // Скоро край трамплина: свайп подождёт до полёта. Из того же расчёта он не выстрелит предметом под носом у трюка
  #edge(k) { return !k.air && !k.lane && (this.track.springs.some(p => { const g = this.#gap(p.s - p.r, k.s); return g > 0 && g < Math.max(k.v, 12) * SWIPE.ramp && Math.abs(p.d - k.d) < p.r; }) || this.track.ramps.some(r => { if (r.fly) return false; const g = this.#gap(r.s + r.len, k.s); return g > 0 && g < Math.max(k.v, 12) * SWIPE.ramp; })); }
  // true: свайп истрачен. Порядок: стрелка дебаффа, трюк, предмет или толчок
  #act(k, ask) {
    const { dir } = ask, any = dir === 'any', touch = dir === 'item' || dir === 'back';
    if (touch && k.shake) return true; if (dir === 'tap' && !k.shake) return k.hush && k.deaf ? this.#quiet(k) : true; if (touch && k.hush && k.deaf) return this.#quiet(k);
    if (!touch) {
      if (k.shake) {
        const { why, need } = k.shake; const step = need[k.shake.done], rub = step === 'rub' && (dir === 'left' || dir === 'right') && dir !== k.shake.last; if (!(any || rub || dir === step)) return true; // трут туда и обратно: дважды в одну сторону не в счёт
        k.shake.last = dir; k.shake.done++; this.#tell('step', k.i, { n: k.shake.done }); if (k.shake.done >= need.length) this.#rid(k, why); return true;
      }
      if (k.hush) return this.#quiet(k); // лишний взмах вдогонку стрелкам: предмет на него не тратим
      if (this.#edge(k)) { ask.left = Math.max(ask.left, TICK * 3); ask.air = true; return false; }
      if (k.leap) {
        ask.air = true; if (k.trick || k.spin || k.finished !== null) return false;
        k.trick = TICK; k.trickDir = any ? DIRS[Math.floor(this.#rnd() * 4)] : dir; this.#tell('trick', k.i, { dir: k.trickDir, n: k.tricks + 1 }); return true;
      }
      if (ask.air) return true; // хотел трюк, но уже сел: предмет не трогаем
    }
    if (k.spin || k.finished !== null) return false;
    if (dir === 'up' || dir === 'down' || touch) { if (!k.item) return !k.roulette; this.#use(k, dir === 'down' || dir === 'back'); return true; }
    if (!this.canShove(k)) return false;
    k.shoveDir = any ? Math.sign(k.steer) || this.#side(k) : dir === 'left' ? -1 : 1; k.shoving = SHOVE.time; k.shoveIn = SHOVE.every; k.push = k.shoveDir * SHOVE.speed; k.shoved = false; this.#tell('shove', k.i, { dir: k.shoveDir }); return true;
  }
  // Выйдет ли сейчас толчок боком. По этому же ответу полон тонкий кружок вокруг своего карта, поэтому он не врёт
  canShove(k) { return this.phase === 'race' && k.finished === null && !k.shoveIn && !(k.broom > 0) && !k.spin && !k.shake && !k.hush && !k.leap; }
  // Руль прямо, а толкнуть просят: туда, где сосед ближе
  #side(k) { let far = 6, side = 1; for (const q of this.karts) { const o = q !== k && this.#off(k, q), g = o ? Math.hypot(o.s, o.d) : 99; if (g < far) { far = g; side = Math.sign(o.d) || 1; } } return side; }
  // Попутный поток: держится сразу за чужим картом, копит и срывается
  #stream(k) {
    const on = this.phase === 'race' && k.finished === null && !k.spin && !k.boost && !k.broom && !k.magnet && k.v > KART.top * .7 && this.karts.some(q => {
      if (q === k || q.finished !== null || q.v < KART.top * .6 || Math.abs(q.up - k.up) > 3) return false; const o = this.#off(k, q); return o && o.s > DRAFT.from && o.s < DRAFT.far && Math.abs(o.d) < DRAFT.wide; });
    k.draft = clamp(k.draft + (on ? TICK / DRAFT.time : -TICK / .5)); if (k.draft < 1) return;
    k.draft = 0; this.#tell('draft', k.i); this.#boost(k, 'draft', 1, DRAFT.boost);
  }

  #boost(k, why, level, time) { k.boost = Math.max(k.boost, time); this.#tell('boost', k.i, { why, level }); }

  /* ---------- полосы, труба, кто от кого где ---------- */
  #rate(lane) { const b = this.track.lanes[lane]; return b.len / b.own; } // сколько s в одном метре пути
  #lim(s, lane) { return this.track.lim(s, lane) - KART.radius * (lane ? 1 : 1 - this.track.tube(s)); } // докуда доезжает середина карта. В трубе бортика нет
  // Здесь полосы лежат друг на друге: 1 развилка, 2 слияние, 0 нет
  joint(s, lane = 0) { return this.#joints[lane][Math.floor(this.track.wrap(s))]; }
  // Перейти на другую полосу. Место в мире то же, меняются координаты, и прошлый шаг пересчитан в них же
  #move(o, to) {
    const { track } = this, { was } = o, turn = to.turn ?? 0;
    if (was) {
      const p = (o.s - was.s) / this.#rate(o.lane) * (1 - track.curve(o.s, o.lane) * o.d), q = o.d - was.d, c = Math.cos(turn), n = Math.sin(turn);
      was.s = to.s - (p * c - q * n) * this.#rate(to.lane) / Math.max(.35, 1 - track.curve(to.s, to.lane) * to.d); was.d = to.d - (p * n + q * c); was.h += turn;
    }
    o.lane = to.lane; o.s = to.s; o.d = to.d; o.h += turn;
  }
  // Проехал от s = from: срезка кончилась, труба сворачивается или разворачивается, по потолку перевалил на другую сторону
  #settle(o, from) {
    const { track } = this;
    if (o.lane) { const b = track.lanes[o.lane], w = track.apart(o.s, b.s); if (w < 0 || w > b.len) this.#move(o, { lane: 0, s: o.s - (w < 0 ? w : w - b.len) * (1 - b.own / b.len), d: o.d + (w < 0 ? b.from : b.to) }); return; }
    const m = track.tube(o.s); if (!m && !track.tube(from)) return;
    o.d *= this.#lim(o.s, 0) / this.#lim(from, 0); this.#round(o, m);
  }
  #round(o, m = o.lane ? 0 : this.track.tube(o.s)) { if (m > FULL && Math.abs(o.d) > ROUND / 2) { const all = Math.sign(o.d) * ROUND; o.d -= all; if (o.was) o.was.d -= all; } }
  // Где b, если смотреть от a: метры вперёд и вправо. null: далеко или на другой дороге. turn: на сколько повёрнута его дорога
  #off(a, b) {
    let g = this.#gap(b.s, a.s), { d } = b, turn = 0; if (Math.abs(g) > 90) return null;
    if (a.lane !== b.lane) { const j = this.joint(b.s, b.lane) ? this.track.join(b.s, b.d, b.lane, -4) : null; if (!j || j.lane !== a.lane) return null; g = this.#gap(j.s, a.s); d = j.d; turn = j.turn; }
    d -= a.d; if (!a.lane && Math.abs(d) > ROUND / 2 && this.track.tube(a.s) > FULL) d -= Math.sign(d) * ROUND;
    return { s: g / this.#rate(a.lane), d, turn };
  }

  /* ---------- карт ---------- */
  #drive(k) {
    const { track } = this, { lane } = k, curve = track.curve(k.s, lane), tube = lane ? 0 : track.tube(k.s), roll = k.d * tube / TUBE, aside = tube ? Math.sin(roll) * TUBE / tube : k.d, bend = curve * Math.cos(roll), // в трубе по потолку поворот наоборот
      half = track.road(k.s, lane), sweep = k.broom > 0, spin = k.spin > 0, zone = k.air ? null : track.zone(k.s, lane), ice = zone === 'ice', rate = this.#rate(lane);
    this.#slide(k, tube); k.slide += ((k.drift && k.auto ? 1 : 0) - k.slide) * SLIDING;
    // Скорость
    const on = k.boost > 0 && !spin; k.rough = !k.air && !tube && Math.abs(k.d) > half + .3 && !k.paved;
    let top = on ? BOOST.speed : KART.top * (k.rough ? KART.rough : 1); if (sweep) top = ITEMS.broom.speed;
    else if (k.magnet > 0) top = Math.max(top, ITEMS.magnet.speed); if (zone === 'belt' && !spin) top += BELT; top *= this.#pace[lane];
    if (k.wet > 0) top *= ITEMS.cloud.slow; if (k.dragged) top *= ITEMS.magnet.slow;
    top *= 1 + k.help; const scrub = KART.scrub * Math.abs(k.steer); top *= 1 - (k.drift && !k.auto ? DRIFT.scrub : scrub + (SLIDE.scrub - scrub) * k.slide);
    if (spin) k.v += ((k.fly ? FLY.crawl : HIT.crawl) - k.v) * ease(.4);
    else if (k.v < top) k.v = Math.min(top, k.v + (on || sweep || k.magnet > 0 ? BOOST.accel : KART.accel * clamp((top - k.v) / 9, .12)) * TICK);
    else if (!k.air || k.fly) k.v = Math.max(top, k.v - ((k.v - top) * (k.rough ? 3.5 : 2.5) + 1.5) * TICK);
    // Поворот: руль минус изгиб дороги; часть изгиба карт берёт сам. Отпустил руль: сам выравнивается вдоль дороги
    const g = k.guide, along = k.v * Math.cos(k.h) / Math.max(.35, 1 - curve * aside), power = Math.abs(k.steer), out = Math.sign(k.d), old = k.drift && !k.auto;
    if (k.fly && !spin && !sweep) { // вертолётик: палец задаёт скорость вбок, а не поворот. Дорогу под собой держит сам, отпустил — повис, у края тормозит заранее
      const lim = this.#lim(k.s, lane), want = clamp(k.steer * FLY.side, -Math.max(0, lim + k.d) * FLY.soft, Math.max(0, lim - k.d) * FLY.soft);
      k.h += (Math.asin(clamp(want / Math.max(k.v, FLY.side), -.8, .8)) - k.h) * WING;
    } else if (sweep) k.h += (clamp(((tube ? k.d : half * .5 * clamp(curve * 64, -1, 1)) - k.d) * .06, -.4, .4) - k.h) * ease(.15);
    else {
      const turning = spin ? 0 : old ? k.drift * DRIFT.base + k.steer * DRIFT.range : k.steer * KART.turn * (1 + SLIDE.extra * k.slide), free = tube || k.fly || this.joint(k.s, lane) && !(k.keep && k.d * k.keep > 0), // края здесь нет: не доворачиваем
        edge = !free && Math.abs(k.d) > half * .8 && k.h * out > 0 && !old ? KART.guard * clamp(power * 3) : 0, // у самого края носом наружу: карт сам доворачивает
        home = !free && Math.abs(k.d) > half ? -out * .14 * (1 - power) : 0, back = spin ? 3 : old ? DRIFT.back : KART.back[0] + (KART.back[1] - KART.back[0]) * power + edge;
      k.h += (turning * (k.fly ? .9 : k.air && !k.drift ? .6 : ice ? ICE.turn : 1) + ((k.human && !k.gone && k.idle > HELP.sleep ? KART.doze : KART.assist) * (g ? track.curve(g.s, g.lane) : bend) - bend) * along * (spin ? .3 : 1) - (k.h + (g ? g.turn + clamp(g.d * CUTS.pull, -.4, .4) : 0) - home) * back * (ice && !edge ? ICE.back : 1)) * TICK;
    }
    k.h = clamp(k.h, -KART.angle, KART.angle); k.wrong = Math.cos(k.h) < 0;
    const from = k.s, step = along * rate * TICK; k.s += step; k.d += (k.v * Math.sin(k.h) + k.push - Math.sin(roll) * tube * PIPE.slide) * TICK; k.push *= PUSH; if (Math.abs(k.push) < .02) k.push = 0;
    this.#settle(k, from); this.#road(k); this.#wall(k); this.#height(k, step);
    const pipe = !k.lane && track.zone(k.s) === 'tube'; if (pipe !== k.pipe) { k.pipe = pipe; this.#tell('tube', k.i, { on: pipe }); }
  }

  #face(k) { k.h = clamp(k.h, -KART.angle, KART.angle); k.was.h = clamp(k.was.h, -KART.angle, KART.angle); } // та дорога идёт почти поперёк: довернуть нос
  // Насколько карт не хочет ехать вдоль этой полосы: куда смотрит нос и рулит рука (в среднем: дёрганье туда-сюда не в счёт) сверх того, что нужно на её изгиб
  #doubt(k, h, s, lane) { return Math.abs(h + CUTS.hand * (k.lead - (1 - KART.assist) * this.track.curve(s, lane) * k.v / KART.turn)); }
  // Свернул на срезку: у развилки её край со стороны главной дороги держит, и рывок руля обратно не выкидывает. Передумал: держит руль к главной дольше CUTS.hold секунд
  // keep: с какой стороны держит (±1, 0 не держит); quit: сколько уже рулит обратно; paved: под колёсами заодно и полотно главной, это не обочина
  #hold(k, at, j) {
    if (!k.lane || at !== 1) { k.keep = k.quit = 0; k.paved = false; return; }
    const main = -Math.sign(this.track.lanes[k.lane].from), lean = (k.steer - (1 - KART.assist) * this.track.curve(k.s, k.lane) * k.v / KART.turn) * main;
    k.quit = lean > CUTS.lean && !k.spin ? k.quit + TICK : 0; k.paved = !!j && Math.abs(j.d) < this.track.lanes[0].half; k.keep = k.quit > CUTS.hold ? 0 : main;
  }
  // Развилка и слияние: карт едет по той полосе, вдоль которой смотрит и рулит, а съехал со своего полотна на чужое — сразу по чужой.
  // С главной на срезку у слияния нос не считается: там она уже кончается
  #road(k) {
    const at = this.joint(k.s, k.lane); k.guide = null; if (!at && !k.lane) { k.forked = k.keep = k.quit = 0; k.paved = false; return; }
    const { lanes } = this.track, j = at ? this.track.join(k.s, k.d, k.lane, -4) : null; this.#hold(k, at, j); const wish = j && !k.keep && this.#doubt(k, k.h + j.turn, j.s, j.lane) < this.#doubt(k, k.h, k.s, k.lane) - (k.lane ? CUTS.back : CUTS.turn + (CUTS.late - CUTS.turn) * clamp((Math.abs(j.turn) - .12) / .25));
    if (j && !k.keep && Math.abs(j.d) < lanes[j.lane].half && (Math.abs(k.d) > lanes[k.lane].half || (k.lane || at === 1) && wish)) { this.#move(k, j); this.#face(k); }
    else {
      if (wish && at === 1) k.guide = j; // до того полотна ещё не доехал, но рулит туда: сам выравнивается уже вдоль него и к его середине
      if (k.lane && at !== 2 && k.forked !== k.lane && (!j || Math.abs(j.d) > lanes[0].half)) { k.forked = k.lane; this.#tell('fork', k.i, { lane: k.lane }); }
    }
  }

  // Занос. Человек: держит руль сильно в настоящем повороте, и он включается сам; выпрямил — рывок по искрам.
  // Компьютер по-старому: нажал — прыжок; держит и повернул — сторона закрепилась; отпустил — рывок
  #slide(k, tube) {
    const { track } = this, free = !k.spin && !k.broom && k.finished === null, ice = track.zone(k.s, k.lane) === 'ice';
    if (k.auto) {
      const bend = track.curve(k.s + k.v * .12, k.lane), sure = free && !tube && !k.fly && !k.leap && k.v > DRIFT.min;
      if (!sure) { if (k.drift) free ? this.#reward(k) : this.#drop(k); k.lean = 0; return; }
      if (!k.drift) {
        k.lean = !k.air && Math.abs(k.steer) > SLIDE.hold && bend * Math.sign(k.steer) > SLIDE.bend ? k.lean + TICK : 0; if (k.lean < SLIDE.wait) return;
        k.drift = Math.sign(k.steer); k.charge = k.level = k.lean = 0;
      }
      k.lean = bend * k.drift > SLIDE.bend * .4 ? 0 : k.lean + TICK; if (k.steer * k.drift < SLIDE.off || k.lean > .3) return this.#reward(k);
    } else {
      if (k.tap && free && !k.air) { k.vy = KART.jump + this.#slope(k); k.air = true; k.leap = false; k.armed = true; this.#tell('hop', k.i); }
      else if (k.tap && free) k.armed = true;
      if (!k.held && k.drift) return this.#reward(k);
      if (!free || k.v < DRIFT.min || tube || k.fly) { if (k.drift) this.#drop(k); return; }
      if (k.held && !k.drift && k.armed && !k.leap && Math.abs(k.steer) > DRIFT.turn) { k.drift = Math.sign(k.steer); k.charge = 0; k.level = 0; }
      if (!k.drift) return;
    }
    // На прямой искры копятся медленнее: вилять туда-сюда без поворота невыгодно
    k.charge += TICK * (ice ? ICE.charge : 1) * (DRIFT.straight + (1 - DRIFT.straight) * clamp(track.curve(k.s, k.lane) * k.drift / .0075)); const [a, b, c] = (k.auto ? SLIDE : DRIFT).levels, level = k.charge >= c ? 3 : k.charge >= b ? 2 : k.charge >= a ? 1 : 0; if (level > k.level) this.#tell('spark', k.i, { level }); k.level = level;
  }
  #drop(k) { k.drift = 0; k.charge = 0; k.level = 0; k.armed = false; k.lean = 0; }
  #reward(k) { const { level } = k; this.#drop(k); if (level) this.#boost(k, 'drift', level, (k.auto ? SLIDE : DRIFT).boost[level - 1]); }
  #slope(k) { const t = this.track; if (t.shelf(k.s, k.lane)) return 0; const a = t.ramp(k.s, k.lane), b = t.ramp(k.s + .1, k.lane); return b > a ? (b - a) * 10 * k.v * Math.cos(k.h) : 0; }

  // step: сколько s проехал за этот шаг
  #height(k, step) {
    const { track } = this, sky = track.sky(k.s, k.lane), shelf = track.shelf(k.s, k.lane); if (k.air && shelf) k.up += shelf - k.shelf; k.shelf = shelf; if (sky) return this.#glide(k, sky); // над столом у самого края высоту меряем от стола, а не от линии дороги, которая уже ныряет вниз
    if (k.fly) { k.fly = false; k.landing = true; k.pitch = 0; k.vy = clamp(k.vy, -3, -1.5); } // дорога уже под колёсами, осталось меньше метра
    const floor = track.ramp(k.s, k.lane), over = !k.air && k.up - floor > .8 ? 3 : step, edge = k.lane ? null : track.ramps.find(r => { if (r.fly) return false; const g = this.#gap(k.s, r.s + r.len); return g >= 0 && g < over; }); // over: через край могли и столкнуть
    if (edge && k.up > edge.high - .8 && !(k.leap && k.up > edge.high + 1)) { // трамплин кончился. В прыжке заноса тоже: иначе трюки пропали бы. А кто летит высоко над ним, летит себе дальше
      k.air = true; if (!k.leap) { k.leap = true; k.tricks = 0; k.trick = 0; } k.vy = Math.max(k.vy, edge.ledge ? 0 : edge.high / edge.len * Math.min(step / TICK, ITEMS.broom.speed)); this.#tell('jump', k.i);
    }
    if (!k.air) { k.up = floor; k.vy = 0; return; }
    k.vy -= KART.gravity * (k.landing ? .25 : track.gravity) * TICK; k.up += k.vy * TICK; // после полёта крыло опускает мягко
    if (k.trick && (k.spin || (k.trick += TICK) >= TRICK.time)) { if (!k.spin) k.tricks++; k.trick = 0; }
    if (k.up > floor) return;
    const power = clamp(-k.vy / 18), { leap, tricks } = k; k.up = floor; k.vy = 0; k.air = k.leap = false; k.trick = k.tricks = 0; if (k.landing) { k.landing = false; this.#tell('touchdown', k.i, { power }); return; } if (!leap) return;
    this.#tell('land', k.i, { power }); if (tricks && !k.spin && k.finished === null) { const n = Math.min(tricks, TRICK.boost.length); this.#boost(k, 'trick', n, TRICK.boost[n - 1]); } // недокрученный трюк просто не в счёт
  }

  // Над пропастью держит крыло, что бы ни случилось: оно раскрыто ровно там, где нет дороги. up: палец, без пальца к середине коридора; к концу коридор сам опускает на дорогу
  #glide(k, { low, top }) {
    const { track } = this;
    if (!k.fly) { k.vy = clamp(track.ramps.find(r => r.fly).high / track.ramps.find(r => r.fly).len * k.v, 0, 11); Object.assign(k, { hover: FLY.start, fly: true, air: true, leap: false, trick: 0, tricks: 0, landing: false }); this.#drop(k); this.#tell('glide', k.i); }
    // Палец задаёт скорость вверх и вниз. Отпустил: остаётся на той высоте, где был (hover). Пока высоту не трогали, сам поднимается от трамплина к середине
    const hand = k.spin ? 0 : k.wing; if (hand) k.hover = k.up + k.vy * FLY.glide;
    const want = clamp(hand ? hand * FLY.climb : (clamp(k.hover, low, top) - k.up) * FLY.home, -Math.min(FLY.climb, Math.max(0, k.up - low) * FLY.soft), Math.min(FLY.climb, Math.max(0, top - k.up) * FLY.soft));
    k.vy += (want - k.vy) * WING; k.up += k.vy * TICK; if (k.up > top) { k.up = top; k.vy = Math.min(0, k.vy); } if (k.up < low) { k.up = low; k.vy = Math.max(0, k.vy); }
    k.pitch = clamp(k.vy / FLY.climb, -1, 1); if (k.finished === null) this.#rings(k);
  }
  #rings(k) {
    const { track } = this, lap = Math.floor(k.s / track.length);
    track.rings.forEach((r, n) => { const g = this.#gap(k.s, r.s); if (g >= 0 && g < 1.5 && k.ringAt[n] !== lap && Math.hypot(k.d - r.d, k.up + .8 - r.up) < r.r + FLY.near) { k.ringAt[n] = lap; this.#tell('ring', k.i, { n }); if (!k.spin) this.#boost(k, 'ring', 2, FLY.ring); } });
  }

  #wall(k) {
    const { track } = this, lim = this.#lim(k.s, k.lane), side = Math.sign(k.d), tube = k.lane ? 0 : track.tube(k.s); if (Math.abs(k.d) < lim || tube > FULL) return;
    const held = k.keep === side, j = !tube && !held && this.joint(k.s, k.lane) ? track.join(k.s, k.d, k.lane, KART.radius) : null; if (j) { this.#move(k, j); return this.#face(k); } // между полосами стенки нет
    k.d = side * lim; const speed = (k.v * Math.sin(k.h) + (k.shoving ? 0 : k.push)) * side; if (k.shoving && speed <= 0) k.push = 0; if (speed <= 0) return;
    if (tube || k.fly || held) { k.h -= k.h * ease(.12); k.push = 0; k.touch = .6; return; } // бить не обо что: дальше просто не пускает. И сразу после посадки или трубы тоже скользит, а не бьётся
    const power = clamp(speed / 14);
    if (speed > 2.5 && !k.touch) { k.v *= 1 - (1 - KART.wall) * power; this.#drop(k); this.#tell('wall', k.i, { power }); k.h = -side * .05; k.push = -side * (1 + power * 3); } // дальше скользит вдоль
    else { k.h = side * Math.min(0, k.h * side); k.push = 0; }
    k.touch = .4;
  }

  /* ---------- карты друг о друга ---------- */
  #shift(k, ds, dd) { const from = k.s, m = k.lane ? 0 : this.track.tube(from); k.s += ds * this.#rate(k.lane); k.d += dd; if (ds < 0 && !k.air && !k.lane && this.track.ramp(k.s) - k.up > 1) k.s = from; this.#settle(k, from); if (m <= FULL) { const lim = this.#lim(k.s, k.lane); k.d = clamp(k.d, -lim, lim); } }
  #touch() {
    const { karts } = this, size = KART.radius * 2;
    for (const k of karts) if (k.shoving && !k.shoved) for (const q of karts) { // толчок боком достаёт чуть дальше обычного касания
      if (q === k || q.finished !== null || Math.abs(q.up - k.up) > 1.3 || Math.abs(q.s - k.s) > 60) continue;
      const o = this.#off(k, q); if (!o || o.d * k.shoveDir <= 0 || Math.abs(o.s) > size || Math.hypot(o.s, o.d) > size + SHOVE.reach) continue;
      k.shoved = true; k.push *= .3; if (q.broom > 0 || q.safe > 0) break;
      q.push = k.shoveDir * SHOVE.kick; q.v *= SHOVE.slow; q.boost = 0; q.shoving = 0; this.#drop(q); q.cold = this.time + .3; this.#tell('shoved', q.i, { by: k.i }); break;
    }
    for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j]; if (Math.abs(a.s - b.s) > (a.lane === b.lane ? size * 2 : 45) || Math.abs(a.up - b.up) > 1.3) continue;
      if ((a.finished === null) !== (b.finished === null)) continue; // кто уже доехал, остальным не мешает
      const o = this.#off(a, b); if (!o) continue; const ds = -o.s, dd = -o.d || .01, far = Math.hypot(ds, dd) || .01; if (far >= size) continue;
      if (this.phase === 'race' && (a.broom > 0) !== (b.broom > 0)) { const [me, he, way] = a.broom > 0 ? [a, b, -dd] : [b, a, dd]; if (this.#hit(he, 'broom', me.i)) he.push = Math.sign(way) * 6; }
      const deep = (size - far) / 2, ns = ds / far, nd = dd / far, c = Math.cos(o.turn), n = Math.sin(o.turn), bs = ns * c + nd * n, bd = nd * c - ns * n, bh = b.h + o.turn; // bs, bd: то же направление в координатах b, если полосы разные
      this.#shift(a, ns * deep, nd * deep); this.#shift(b, -bs * deep, -bd * deep);
      const close = (a.v * Math.cos(a.h) - b.v * Math.cos(bh)) * ns + (a.v * Math.sin(a.h) + a.push - b.v * Math.sin(bh) - b.push) * nd; if (close >= 0) continue;
      const kick = -close * .62, side = clamp(Math.abs(kick * nd) + .8, 0, 6) * Math.sign(nd);
      a.v = Math.max(0, a.v + clamp(kick * ns, -5, 5)); b.v = Math.max(0, b.v - clamp(kick * ns, -5, 5));
      const { time } = this; if (!(a.cold > time)) a.push = clamp(a.push + side, -6, 6); if (!(b.cold > time)) b.push = clamp(b.push - side, -6, 6);
      const key = i * 16 + j, power = clamp(-close / 10);
      if (power > .6) { if (a.drift) this.#drop(a); if (b.drift) this.#drop(b); }
      if (power > .08 && this.time - (this.#bumped.get(key) ?? -9) > .4) { this.#bumped.set(key, this.time); this.#tell('bump', i, { j, power }); }
    }
  }

  // Попало. Возвращает true, если закрутило
  #hit(k, why, by) {
    if (k.spin > 0 || k.safe > 0 || k.broom > 0 || k.finished !== null) return false;
    if (k.lid > 0) { k.lid = 0; k.safe = .7; this.#tell('block', k.i, { by }); return false; }
    k.spin = HIT.spin; k.boost = 0; k.magnet = 0; k.magnetTo = null; k.draft = k.shoving = 0; this.#drop(k); this.#tell('hit', k.i, { why, by }); this.#sick(k, 'spin'); return true;
  }

  /* ---------- что лежит и бегает на дороге ---------- */
  #gap(a, b) { const { length } = this.track, half = length / 2; let g = (a - b) % length; if (g > half) g -= length; else if (g <= -half) g += length; return g; } // кратчайшее по кругу
  #meet(k) {
    const { track } = this, over = k.up - track.shelf(k.s, k.lane), low = over < 1.4 && !k.fly, near = (o, far) => { if (o.lane !== k.lane || Math.abs(this.#gap(o.s, k.s)) > far * 2) return null; return this.#off(k, o); };
    if (low) for (const b of this.boxes) if (b.ready) { const o = near(b, 1.7); if (!o || Math.abs(o.d) >= REACH.box || Math.abs(o.s) >= 1.7) continue;
      b.ready = false; b.back = BOX_BACK; this.#tell('box', k.i); if (!k.item && !k.roulette) k.roulette = ROULETTE;
    }
    const on = over < .3 && track.pads.some(p => { const o = near(p, p.len); return o && o.s <= 0 && -o.s <= p.len && Math.abs(o.d) < p.wide / 2 + .4; });
    if (on && !k.pad && !k.spin) this.#boost(k, 'pad', 2, PAD); k.pad = on;
    if (!k.air && !k.fly && !k.spin) track.springs.forEach((p, i) => { // батут: подбросил, дальше всё как после трамплина, и трюки тоже
      const o = near(p, p.r); if (k.air || !o || Math.hypot(o.s, o.d) > p.r + .4) return;
      this.#drop(k); Object.assign(k, { vy: SPRING.lift * Math.sqrt(track.gravity), air: true, leap: true, trick: 0, tricks: 0 }); k.boost = Math.max(k.boost, SPRING.boost); this.springs[i] = this.time; this.#tell('spring', k.i);
    });
    if (k.air && !k.fly && !k.lane) this.#rings(k); // кольца над дорогой: только в прыжке
    if (low) for (const m of this.movers) { const o = near(m, 4); if (o && Math.hypot(o.s, o.d) < m.r + .75) this.#hit(k, 'mover', -1); }
  }

  /* ---------- предметы ---------- */
  // Чем дальше сзади, тем полезнее
  #pick(k) {
    const n = this.karts.length, seat = n > 1 ? Math.round((k.place - 1) * 7 / (n - 1)) : 0, list = Object.entries(ITEMS).map(([id, it]) => [id, it.at[seat]]);
    for (const e of list) if (e[0] === 'cloud' && (this.things.some(t => t.kind === 'cloud') || this.karts.some(q => q.wet > 0))) e[1] = 0; // одной тучи хватит
    let left = this.#rnd() * list.reduce((a, e) => a + e[1], 0); for (const [id, w] of list) if ((left -= w) < 0) return id; return 'pepper';
  }
  #thing(kind, k, ds, up, more) {
    const t = { id: ++this.#id, kind, s: k.s + ds * this.#rate(k.lane), d: k.d, lane: k.lane, up, h: 0, vy: 0, owner: k.i, target: null, age: 0, ...more }; this.things.push(t); this.#settle(t, k.s);
  }
  #ahead(k) { return this.#order.filter(q => q.finished === null && q.place < k.place).at(-1) ?? null; }

  #use(k, back = false) {
    const { item } = k; k.item = null; back &&= item === 'kisel' || item === 'tomato'; this.#tell('use', k.i, { item, back });
    if (item === 'pepper') this.#boost(k, 'pepper', 3, ITEMS.pepper.boost);
    if (item === 'kisel') back ? this.#thing('kisel', k, -2.4, k.air ? k.up : k.lane ? 0 : this.track.ramp(k.s - 2.4), k.air ? { v: .01 } : {}) : this.#thing('kisel', k, 2, k.up + 1, { h: k.h * .5, vy: ITEMS.kisel.lift, v: k.v + ITEMS.kisel.throw });
    if (item === 'tomato') this.#thing('tomato', k, back ? -2.4 : 2.4, k.up + .6, back ? { back } : { h: k.h * .5 });
    if (item === 'bee') this.#thing('bee', k, 2, k.up + 1.3, { target: this.#ahead(k)?.i ?? null, wing: k.fly, from: k.up }); // wing: брошена в полёте, from: с какой высоты
    if (item === 'lid') k.lid = ITEMS.lid.time;
    if (item === 'jam') for (const q of this.karts) if (q.finished === null && (this.#ahead(k) ? q.place < k.place : q.place === k.place + 1) && !q.broom) { // впереди никого: достаётся тому, кто сразу сзади
      if (q.lid > 0) { q.lid = 0; this.#tell('block', q.i, { by: k.i }); } else { q.jam = ITEMS.jam.time; this.#tell('jam', q.i, { by: k.i }); this.#sick(q, 'jam'); }
    }
    if (item === 'cloud') {
      const to = this.#order.find(q => q.finished === null && q !== k); if (to) this.#thing('cloud', k, 0, k.up + 3, { target: to.i });
    }
    if (item === 'magnet') {
      const to = this.#ahead(k);
      if (to && to.s - k.s < ITEMS.magnet.range) { k.magnet = ITEMS.magnet.time; k.magnetTo = to.i; to.dragged = true; this.#sick(to, 'magnet'); } else this.#boost(k, 'magnet', 1, .8); // тянуть не к кому: хоть подтолкнёт
    }
    if (item === 'broom') { k.broom = ITEMS.broom.time; k.wet = 0; this.#drop(k); }
  }

  // Предмету надо туда, где цель. Перед развилкой берёт к нужной срезке, на ней переходит. Где дороги врозь, едет по своей. Возвращает, к какому d стремиться
  #follow(t, to) {
    if (t.lane === to.lane) return to.d; const { track } = this, j = this.joint(t.s, t.lane) ? track.join(t.s, t.d, t.lane) : null;
    if (j && j.lane === to.lane) { this.#move(t, j); return to.d; }
    if (!t.lane) { const b = track.lanes[to.lane], g = this.#gap(b.s, t.s); if (g > -55 && g < 85) return b.from; } return 0;
  }
  #floor(s, lane) { return lane ? 0 : this.track.zone(s) === 'fly' ? -8 * this.track.deep(s) : this.track.ramp(s); } // над пропастью лежать не на чем
  // Пчела в полёте: цель уходит и вбок, и вверх, напролом в неё не попасть. Повторяет каждый её шаг, держится сзади, пока не поравняется, и только потом жалит. gap: сколько s до цели, top: быстрее не летит
  #stalk(t, to, gap, sky, top) {
    const { hang, agile } = ITEMS.bee, from = t.s, aim = this.#follow(t, to), rate = this.#rate(t.lane), side = this.#near(1, aim, t), floor = sky ? sky.low : this.track.ramp(t.s, t.lane), rise = clamp(to.air ? to.up : 0, floor, sky ? sky.top : 99) + .9 - t.up,
      ready = Math.max(Math.abs(side), Math.abs(rise)) < .8, lead = (to.s - to.was.s) / TICK / this.#rate(to.lane), speed = ready ? top : Math.min(top, lead + clamp((gap / rate - hang) * 6, -agile, agile)), pull = v => clamp(v * 10, -agile, agile) * TICK;
    t.s += speed * rate * TICK; t.d += (t.lane === to.lane ? to.d - to.was.d : 0) + pull(side); t.up = Math.max(floor + .6, t.up + (to.air ? to.up - to.was.up : 0) + pull(rise)); this.#settle(t, from);
  }
  // Колесо карта на луже? Прямоугольник колёс (в заносе кузов стоит боком) против нарисованного края: ближнее к середине лужи место и точки по бокам, край-то волнистый. Перепрыгнул — не наехал
  #soiled(q, t) {
    if (q.air && q.up - this.track.ramp(q.s, q.lane) > .5) return false; const o = this.#off(q, t); if (!o || Math.hypot(o.s, o.d) > PUDDLE.far) return false;
    const a = q.h + q.drift * KART.slip, c = Math.cos(a), n = Math.sin(a), [wide, long] = KART.wheels, f = o.s * c + o.d * n, w = o.d * c - o.s * n; // где лужа: вперёд и вправо от карта
    const wet = (x, y) => { x -= w; y -= f; return Math.hypot(x, y) < PUDDLE.edge(Math.atan2(y * n + x * c, y * c - x * n) - Math.PI / 2 - o.turn + PUDDLE.turn(t.id)); };
    return wet(clamp(w, -wide, wide), clamp(f, -long, long)) || RIM.some(([x, y]) => wet(x * wide, y * long));
  }
  #near(a, d, t) { let g = d - t.d; if (!t.lane && Math.abs(g) > ROUND / 2 && this.track.tube(t.s) > FULL) g -= Math.sign(g) * ROUND; return g * a; } // часть пути вбок, в трубе ближней стороной

  #fly() {
    if (!this.things.length) return; const { track } = this, gone = new Set();
    for (const t of this.things) {
      t.age += TICK; const from = t.s;
      if (t.kind === 'cloud') {
        let to = this.karts[t.target]; if (to.finished !== null) { to = this.#order.find(q => q.finished === null && q.i !== t.owner); if (!to) { gone.add(t); continue; } t.target = to.i; }
        const left = Math.max(TICK, ITEMS.cloud.fly - t.age), part = Math.min(1, TICK / left), d = this.#follow(t, to); t.s += (to.s - t.s) * part; t.d += this.#near(part, d, t); t.up += (to.up + 5 - t.up) * ease(.4); this.#settle(t, from); // from до перехода: у трубы полос нет
        if (t.age >= ITEMS.cloud.fly && this.phase !== 'race') gone.add(t);
        else if (t.age >= ITEMS.cloud.fly) {
          gone.add(t); if (to.lid > 0) { to.lid = 0; this.#tell('block', to.i, { by: t.owner }); } else if (!to.broom) { to.wet = ITEMS.cloud.time; this.#tell('rain', to.i, { by: t.owner }); this.#sick(to, 'rain'); }
        }
        continue;
      }
      if (t.age > ITEMS[t.kind].life) { gone.add(t); continue; }
      const tube = t.lane ? 0 : track.tube(t.s), roll = t.d * tube / TUBE, k = track.curve(t.s, t.lane), slow = Math.max(.35, 1 - k * (tube ? Math.sin(roll) * TUBE / tube : t.d)), rate = this.#rate(t.lane), sky = track.sky(t.s, t.lane), wall = () => track.lim(t.s, t.lane) - 1 + (t.lane ? 0 : track.tube(t.s));
      if (t.kind === 'kisel' && t.v) { // летит дугой, упал и растёкся
        t.s += t.v * Math.cos(t.h) / slow * rate * TICK; t.d += t.v * Math.sin(t.h) * TICK; this.#settle(t, from); const lim = wall(); t.d = clamp(t.d, -lim, lim); t.vy -= KART.gravity * track.gravity * TICK; t.up += t.vy * TICK;
        const floor = this.#floor(t.s, t.lane); if (t.up <= floor) { if (track.zone(t.s, t.lane) === 'fly') gone.add(t); t.up = floor; t.v = t.vy = t.h = 0; }
      } else if (t.kind === 'tomato') {
        const speed = t.back ? ITEMS.tomato.back : ITEMS.tomato.speed, ds = speed * Math.cos(t.h) / slow * TICK; t.s += (t.back ? -ds : ds) * rate; t.d += speed * Math.sin(t.h) * TICK; t.h = clamp(t.h - k * Math.cos(roll) * ds * .7, -1.2, 1.2); this.#settle(t, from);
        const lim = wall() + .4; if (Math.abs(t.d) > lim && !(track.tube(t.s) > FULL)) { const j = this.joint(t.s, t.lane) ? track.join(t.s, t.d, t.lane, .6) : null; if (j) this.#move(t, j); else { t.d = Math.sign(t.d) * lim; t.h = -Math.sign(t.d) * Math.max(.12, Math.abs(t.h) * .85); } }
        if (sky) t.up = clamp(t.up, sky.low + .6, sky.top + .6); else t.up += (track.ramp(t.s, t.lane) + .6 - t.up) * ease(.05); // над пропастью летит на той высоте, с какой брошен
      } else if (t.kind === 'bee') {
        const to = t.target === null ? null : this.karts[t.target], chase = to && to.finished === null, near = chase ? to.s - t.s : 99;
        if (near < -6 * rate) { gone.add(t); continue; } // промахнулась и устала
        if (chase && near < 60 && (sky || t.wing || to.fly)) this.#stalk(t, to, near, sky, ITEMS.bee.speed / slow);
        else {
          const aim = chase && near < 60 ? this.#follow(t, to) : tube ? t.d : track.road(t.s, t.lane) * .5 * clamp(k * 64, -1, 1), at = t.s; // #follow мог перевести на другую полосу
          t.s += ITEMS.bee.speed / slow * this.#rate(t.lane) * TICK; t.d += clamp(this.#near(5, aim, t), -16, 16) * TICK; this.#settle(t, at);
          const high = sky ? (sky.low + sky.top) / 2 : track.ramp(t.s, t.lane); t.up += (high + 1.3 - t.up) * ease(sky ? .2 : .05);
        }
        if (track.tube(t.s) <= FULL || t.lane) { const lim = wall(); t.d = clamp(t.d, -lim, lim); } // цель уже высоко на стенке трубы, а пчела ещё на ровном: за бортик не вылетает
      }
      if (t.kind === 'kisel' && !t.v) { // лужа одна на один наезд, кто бы ни проехал: неуязвимый, крученый и тот, кто уже доехал, её просто стирают
        const q = this.karts.find(q => (q.i !== t.owner || t.age >= .5) && this.#soiled(q, t)); if (!q) continue; // своя хозяина не крутит никогда: наехал, и её нет
        gone.add(t); if (this.phase !== 'race' || q.i === t.owner || !this.#hit(q, 'kisel', t.owner)) this.#tell('wipe', q.i, { s: t.s, d: t.d, lane: t.lane }); continue;
      }
      if (this.phase !== 'race') continue;
      for (const q of this.karts) {
        if (q.finished !== null || q.i === t.owner || Math.abs(q.up - t.up) > 1.6) continue;
        const o = this.#off(q, t); if (!o || Math.hypot(o.s, o.d) > REACH[t.kind]) continue;
        this.#hit(q, t.kind, t.owner); gone.add(t); break;
      }
    }
    if (gone.size) this.things = this.things.filter(t => !gone.has(t));
  }

  /* ---------- круги, места, конец ---------- */
  #line() {
    const { length } = this.track, now = [];
    for (const k of this.karts) if (k.finished === null) {
      const lap = clamp(Math.floor(k.s / length) + 1, 1, LAPS); if (lap > k.lap) { k.lap = lap; this.#tell('lap', k.i, { lap }); }
      if (k.s >= this.finish) now.push([this.time - (k.s - this.finish) / Math.max(1, k.v), k]);
    }
    for (const [at, k] of now.sort((a, b) => a[0] - b[0])) {
      Object.assign(k, { item: null, roulette: 0, broom: 0, magnet: 0, magnetTo: null, wet: 0, lid: 0, jam: 0, shake: null, trick: 0, tricks: 0, draft: 0, shoving: 0, shoveDir: 0, asks: [] }); this.#drop(k);
      const from = this.#order.indexOf(k); this.#order.splice(from, 1); this.#order.splice(this.#done++, 0, k); k.finished = at; this.#number();
      this.#tell('finish', k.i, { place: k.place }); if (k.human && !k.gone) this.#first ??= this.time;
    }
  }
  // Меняются местами, только когда один обошёл другого заметно: бок о бок цифра не мигает
  #places() {
    const o = this.#order; for (let n = o.length - 1; n > this.#done; n--) if (o[n].s > o[n - 1].s + 1.5) [o[n], o[n - 1]] = [o[n - 1], o[n]];
    this.#number();
  }
  #number() { this.#order.forEach((k, n) => { if (k.place !== n + 1) { const was = k.place; k.place = n + 1; this.#tell('place', k.i, { place: k.place, was }); } }); }
  #over() {
    const people = this.karts.some(k => k.human), road = this.karts.filter(k => k.finished === null), men = road.filter(k => k.human && !k.gone), rivals = this.karts.some(k => !k.human || k.gone),
      wait = people ? men.some(k => k.idle < HELP.gone) || men.length > 0 && this.#first === null && (!rivals || road.length > men.length) : road.length > 0; // телефон бросили: его никто не ждёт
    if (people && rivals && this.#first === null && road.length === men.length) this.#alone ??= this.time; // соперники доехали, а люди ещё нет
    const ends = this.#first !== null ? this.#first + TIME.wait : this.#alone !== null ? this.#alone + TIME.last : null; this.rest = ends === null ? null : Math.max(0, ends - this.time);
    if (wait && this.time < TIME.cap && this.rest !== 0) return;
    const rest = this.#order.splice(this.#done).sort((a, b) => b.s - a.s); this.#order.push(...rest); this.#number(); this.phase = 'done'; for (const k of this.karts) k.roulette = 0; this.#tell('end', -1);
  }
}
