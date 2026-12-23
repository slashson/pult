// Правила боя для стенда: ходьба, расстояние, удары, блок, сила. Картинку рисует scene.js, надписи hud.js.
import { moves } from './m/moves.js';
import { clang, impact, roar, tone, whoosh } from './m/sound.js';

const SPEED = 3.3, RETREAT = 2.8;  // шаг вперёд и назад, единиц сцены в секунду
const NEAR = 2.15, REACH = 3.5;    // ближе бойцы не сходятся, дальше удар не достаёт
const EDGE = 4.4;                  // край арены
const WORDS = { up: 'БАЦ!', down: 'ХОБА!', left: 'ШМЯК!', right: 'ХРЯСЬ!' };
export const HEROES = [
  { id: 'pasha', name: 'Паша', special: 'Через забор' }, { id: 'yulia', name: 'Юля Твикс', special: 'Двойной хруст' }, { id: 'granny', name: 'Бабушка', special: 'Раскатка' },
  { id: 'hardhat', name: 'Курьер', special: 'Тяжёлый груз' }, { id: 'voviko', name: 'Вовико', special: 'Удар в полёте' },
];
const HOME = [-1.55, 1.55], rnd = (a, b) => a + Math.random() * (b - a), any = list => list[Math.floor(Math.random() * list.length)];
const ease = (dt, k) => 1 - Math.exp(-dt * k);

export class Fight {
  g = { phase: 'fight', mode: 'swipe', stage: 1, time: 0, real: 0, since: 0, sinceReal: 0, changedReal: 0, running: true, events: [], stop: 0, slow: 0, rate: 1, cine: null, lag: .016, winner: null, fatal: false, solo: false, fighters: [] };
  rule = {}; pop = () => {}; done = () => {}; // rule: что умеет упражнение. pop и done подставляет main.js
  constructor(players) { this.g.fighters = players.map((player, id) => ({ id, player, hero: ['pasha', 'yulia'][id], x: HOME[id], vx: 0, kick: 0, want: 0, gait: 0, walk: 0, tilt: 0, side: 0, wins: 0 })); this.reset({}); }

  foe = f => this.g.fighters[1 - f.id];
  ahead = f => f.id ? -1 : 1; // куда смотрит
  gap = () => this.g.fighters[1].x - this.g.fighters[0].x;
  tell(type, data) { const { events } = this.g; events.push({ type, ...data }); if (events.length > 60) events.shift(); }
  buzz(f, pattern) { f.player.vibrate(pattern); }

  reset(rule, { keep = false } = {}) {
    const { g } = this; this.rule = rule;
    Object.assign(g, { phase: rule.phase ?? 'fight', mode: rule.blades ? 'tilt' : 'swipe', since: g.time, sinceReal: g.real, changedReal: g.real, cine: null, stop: 0, slow: 0, winner: null, fatal: false });
    for (const f of g.fighters) {
      Object.assign(f, { hp: 100, energy: rule.full && !f.player.bot ? 100 : 0, injury: rule.injury && !f.id ? 'side' : '', guard: 0, guardAt: -9, cover: false, stamina: 1, blockReady: 0, ready: 0, chain: 0, last: -5, dir: '', move: null, react: null, pending: [], queue: [], swift: 0, palm: 0, counter: 0, rage: false,
        locked: false, lockedAt: -9, dash: 0, lunge: 0, emptyAt: -9, hurtAt: -9, seq: null, cursor: 0, error: -9, drawn: false, kick: 0, ai: { next: g.time + 1.4, goal: 2.9, turn: 0 } });
      if (!keep || Math.abs(f.x - HOME[f.id]) > 2.5) { f.x = HOME[f.id]; f.vx = 0; }
      if (rule.phase === 'trace' && f.id) f.hp = 0;
    }
    g.fighters.forEach(f => this.next(f));
  }
  // Следующая комбинация
  next(f) { f.cursor = 0; f.seq = this.rule.combo ? any([['left', 'up', 'right'], ['down', 'right', 'up'], ['right', 'left', 'right'], ['up', 'down', 'left'], ['left', 'right', 'up'], ['down', 'up', 'right']].filter(s => String(s) !== String(f.seq))) : null; }

  /* ---------- часы ---------- */
  freeze(s) { this.g.stop = Math.max(this.g.stop, this.g.real + s); }
  slow(s, rate) { this.g.slow = this.g.real + s; this.g.rate = rate; }
  #pace() { const { g } = this; return g.cine && g.real < g.cine.until ? .05 : g.real < g.stop ? 0 : g.real < g.slow ? g.rate : 1; }

  step(raw) {
    const { g } = this; g.real += raw; g.lag += (raw - g.lag) * .03;
    const dt = raw * this.#pace(); g.time += dt; if (!dt) return;
    if (g.phase === 'result' && g.time - g.since > 4.4) return this.done('fatal');
    if (g.phase === 'knock' && g.time - g.since > 2.6) return this.done('round');
    if (!['fight', 'trace'].includes(g.phase)) return;
    for (const f of g.fighters) { if (f.player.bot && g.phase === 'fight') this.#think(f, dt); this.#recover(f, dt); while (f.queue[0]?.until <= g.time) f.queue.shift(); if (f.queue[0] && g.time >= this.#free(f, f.queue[0]) && !this.#stunned(f)) { const q = f.queue.shift(); this.strike(f, q.dir, q); } }
    this.#move(dt);
    for (let i = 0; i < 12 && g.phase === 'fight'; i++) {
      const f = g.fighters.filter(f => f.pending[0]?.at <= g.time).sort((a, b) => a.pending[0].at - b.pending[0].at)[0]; if (!f) break;
      this.#connect(f, f.pending.shift());
    }
  }

  #busy(f) { const t = this.g.time, m = f.move && moves[f.move.name]; return !!m && t - f.move.at < Math.min(m.dur, m.wait || m.dur) * .8; }
  #stunned(f) { const r = f.react; return !!r && this.g.time - r.at < ({ block: .16, super: 1.2, fall: 99, parried: .9 }[r.name] ?? (r.name.endsWith('3') ? .6 : .2)); }
  #move(dt) {
    const { g } = this, [a, b] = g.fighters;
    for (const f of g.fighters) {
      const go = g.phase !== 'fight' || this.#stunned(f) ? 0 : f.want * (this.#busy(f) ? .3 : f.cover && this.rule.block === 'hold' ? .45 : 1), fwd = go * this.ahead(f);
      f.vx += (go * (fwd < 0 ? RETREAT : SPEED) - f.vx) * ease(dt, 16);
      f.kick *= Math.exp(-dt * 7); if (Math.abs(f.kick) < .02) f.kick = 0;
      // Супер и серия сами подтягивают к сопернику, чтобы красивый приём не ушёл в воздух
      if (f.lunge > g.time) { const need = this.gap() - 3; if (need > 0) f.x += this.ahead(f) * Math.min(need, dt * 11); }
      f.x += (f.vx + f.kick) * dt;
      f.walk += (Math.max(-1, Math.min(1, f.vx * this.ahead(f) / SPEED)) - f.walk) * ease(dt, 18);
      f.gait += Math.sign(f.walk) * Math.min(1, Math.abs(f.walk) * 3) * dt * SPEED * Math.PI / .8;
    }
    // Друг сквозь друга не проходят: кто идёт, тот упирается, а второй чуть отступает
    const lack = NEAR - this.gap(); if (lack > 0) { const push = Math.sign(a.vx) > 0 && b.vx >= 0 ? [.35, .65] : b.vx < 0 && a.vx <= 0 ? [.65, .35] : [.5, .5]; a.x -= lack * push[0]; b.x += lack * push[1]; }
    a.x = Math.max(-EDGE, Math.min(EDGE - NEAR, a.x)); b.x = Math.max(a.x + NEAR, Math.min(EDGE, b.x)); a.x = Math.min(a.x, b.x - NEAR);
  }
  #recover(f, dt) {
    const { g, rule } = this, t = g.time;
    if (rule.heal && f.hp < 100 && t - f.hurtAt > 1.6) f.hp = Math.min(100, f.hp + dt * 45);
    if (rule.full && !f.player.bot && f.energy < 100 && t - f.emptyAt > 1.8) this.charge(f, dt * 90);
    // Блок, пока держат палец: щита хватает на полторы секунды, потом он копится заново
    if (f.cover) { f.stamina = Math.max(0, f.stamina - dt / 1.6); if (!f.stamina) f.cover = false; else if (!this.#busy(f)) f.guard = t + .14; } else if (t - f.guardAt > .4) f.stamina = Math.min(1, f.stamina + dt / 1.8);
    if (rule.block === 'back' && !f.player.bot) { const away = f.want * this.ahead(f) < -.3; if (away && f.guard < t) f.guardAt = t; if (away) f.guard = t + .12; }
  }

  /* ---------- действия: для телефона и для компьютера одни и те же ---------- */
  walk(f, v) { f.want = v; }
  dash(f, way) {
    const { g } = this; if (g.phase !== 'fight' || g.time < f.dash || this.#stunned(f)) return false;
    f.dash = g.time + .45; f.kick = way * 9.5; whoosh(false); this.tell('dash', { by: f.id }); this.buzz(f, 20); return true;
  }
  tap(f) {
    const { g } = this, t = g.time; if (g.phase !== 'fight' || this.rule.block !== 'tap' || t < f.blockReady || t < f.ready - .35) return false;
    f.guardAt = t; f.guard = t + .58; f.blockReady = t + 1; f.last = -5; tone(290, .12, 'triangle'); return true;
  }
  // Палец коснулся правой половины: закрыт сразу, а позу и щит показываем, только когда понятно, что это не свайп
  palm(f, on) { f.palm = this.rule.block === 'hold' && on && f.stamina > .12 ? this.g.time : 0; }
  hold(f, on) { const { g } = this; if (this.rule.block !== 'hold' || g.phase !== 'fight') return; if (on && f.stamina > .12) { f.cover = true; f.guardAt = f.palm || g.time; tone(290, .12, 'triangle'); } if (!on) f.cover = false; }
  // Быстрый лёгкий удар касанием
  jab(f) {
    const { g } = this, t = g.time; if (g.phase !== 'fight' || t < f.swift && t < f.ready || this.#stunned(f)) return false;
    Object.assign(f, { move: { name: 'jab', at: t }, last: t, dir: '', chain: 0, ready: t + .3, swift: t + .2, palm: 0 }); f.pending.push({ at: t + .09, name: 'jab', own: 'right', dir: 'right', last: true, kind: 'swipe', heavy: false, damage: 2 }); whoosh(false, 'swipe'); return true;
  }
  charge(f, v) { if (f.energy >= 100 || !this.rule.power) return; f.energy = Math.min(100, f.energy + v); if (f.energy === 100) { tone(523, .34, 'triangle', 1046, .15); this.tell('charged', { by: f.id }); this.buzz(f, [60, 36, 60]); } }
  // С какой секунды можно бить. Свайпы в разные стороны идут подряд, как провёл палец; тот же удар и после сильного ждут
  #free = (f, { dir, power, combo }) => f.chain && f.chain < 3 && dir !== f.dir && !power && !combo && !this.rule.blades ? f.swift : f.ready;
  power(f) {
    const { g } = this; if (g.phase !== 'fight' || f.energy < 100) return false;
    if (this.#stunned(f)) { f.queue = [{ power: true, dir: 'up', until: g.time + 1 }]; return true; }
    f.pending = []; f.queue = []; f.ready = g.time; return this.strike(f, 'up', { power: true }); // жест закончен: свой удар обрываем, супер ждут сразу
  }
  // dir: куда провели пальцем на экране. К сопернику прямой, от него хук.
  strike(f, dir, { power = false, angle = 0, combo = false, until = this.g.time + 1 } = {}) {
    const { g, rule } = this, t = g.time; if (g.phase !== 'fight') return false;
    if (t < this.#free(f, { dir, power, combo }) || this.#stunned(f)) { if (f.queue.length < 2) f.queue.push({ dir, power, angle, combo, until }); return false; } // чуть поторопился: удар выйдет следом, не потеряется
    const side = dir === 'left' || dir === 'right', own = side ? (dir === 'right') === (this.ahead(f) > 0) ? 'right' : 'left' : dir;
    f.chain = !power && !combo && !rule.blades && t - f.last < 1.7 && dir !== f.dir ? f.chain % 3 + 1 : 1;
    const third = f.chain === 3, name = power ? f.hero : combo ? `flurry${{ up: 'U', left: 'L' }[own] ?? 'R'}` : rule.blades ? Math.sin(angle) > 0 ? 'slashR' : 'slashL' : own + (third ? '3' : ''), m = moves[name];
    const weak = !power && f.injury === 'side' && side, counter = !power && f.counter > t;
    Object.assign(f, { move: { name, at: t }, last: t, dir, ready: t + m.wait * (rule.blades ? .8 : .86), swift: t + m.hits.at(-1)[0] + .13, counter: 0 }); f.palm = 0; if (!f.cover) f.guard = 0;
    if (power || combo) f.lunge = t + .5;
    m.hits.forEach(([at, damage], i) => { const last = i === m.hits.length - 1; f.pending.push({ at: t + at, name, own, dir, power, last, weak, kind: power ? 'power' : rule.blades ? 'tilt' : combo ? 'keys' : 'swipe', heavy: last && !!m.big, damage: Math.max(1, damage * (power ? 1.4 : 2) - (weak ? 3 : 0)) + (counter && last ? 6 : 0) }); });
    if (power) { f.energy = 0; f.emptyAt = t; g.cine = { id: f.id, at: g.real, until: g.real + .6 }; this.pop(null, HEROES.find(h => h.id === f.hero).special, 'big'); this.tell('super', { by: f.id }); tone(110, .8, 'sawtooth', 440, .1); roar(.8); } else whoosh(!!m.big, rule.blades ? 'tilt' : 'swipe');
    return true;
  }
  // Стрелка комбинации. Возвращает true, если верно
  arrow(f, dir) {
    const { g } = this; if (!f.seq || g.time < f.error + .25) return false;
    if (dir !== f.seq[f.cursor]) { f.cursor = 0; f.error = g.time; tone(130, .17, 'triangle', 75); this.buzz(f, [24, 32, 24]); return false; }
    f.cursor++; tone(350 + f.cursor * 118, .17);
    if (g.phase === 'trace') { if (f.cursor === f.seq.length) this.finish(f); return true; }
    if (f.cursor < f.seq.length) { if (g.time >= f.ready) f.move = { name: f.cursor === 1 ? 'feint' : 'feint2', at: g.time }; return true; }
    this.strike(f, dir, { combo: true }); this.next(f); return true;
  }
  finish(f) { const { g } = this; Object.assign(g, { phase: 'result', winner: f, fatal: true, since: g.time, sinceReal: g.real }); f.move = { name: 'right3', at: g.time }; f.wins++; this.tell('result', { fatal: true, by: f.id }); this.pop(null, 'Фаталити!', 'big'); roar(1); }

  /* ---------- касание ---------- */
  #connect(f, h) {
    const { g } = this, b = this.foe(f), t = g.time, drop = () => { f.pending = f.pending.filter(p => p.name !== h.name); };
    if (this.gap() > REACH + (h.power ? .6 : h.own === 'down' ? .25 : 0)) { if (h.last && !f.player.bot) this.pop(f, 'Далеко, подойдите', 'say'); return; }
    if (h.kind === 'tilt') { const rival = b.pending.find(p => p.at - t < .2); if (rival) { b.pending = []; for (const x of [f, b]) { x.react = { name: 'clash', at: t }; x.ready = Math.max(x.ready, t + .4); this.buzz(x, [40, 30, 60]); } this.freeze(.13); clang(true); this.pop(null, 'Дзынь!', 'word'); this.tell('clash'); return; } }
    const palm = b.palm && b.stamina > .12 && !this.#busy(b); if (palm && b.guard <= t) b.guardAt = b.palm;
    if ((b.guard > t || palm) && !h.power) {
      const perfect = t - b.guardAt <= .22; drop(); f.chain = 0; b.counter = t + 1.5; b.react = { name: 'block', at: t }; b.kick += this.ahead(f) * 1.6; this.charge(b, perfect ? 30 : 18); this.buzz(b, perfect ? [40, 30, 90] : 50);
      if (perfect) { f.react = { name: 'parried', at: t }; f.ready = Math.max(f.ready, t + 1); this.freeze(.1); this.slow(.5, .35); this.pop(b, 'Парирование!', 'gold'); } else { this.freeze(.05); this.pop(b, 'Блок', 'say'); }
      clang(perfect); this.tell('block', { by: f.id, to: b.id, perfect, name: h.name }); return;
    }
    this.#land(f, h);
  }
  #land(f, h) {
    const { g, rule } = this, b = this.foe(f), t = g.time, last = h.power && h.last, big = h.heavy && !h.power;
    b.hp = Math.max(rule.heal ? 6 : 0, b.hp - h.damage); b.hurtAt = t; if (!h.power) this.charge(f, big ? 16 : 11); this.charge(b, 5);
    b.react = { name: !b.hp ? 'fall' : last ? 'super' : big ? (h.kind === 'swipe' ? h.name : `${h.own}3`) : h.kind === 'tilt' ? 'slash' : h.own, at: t }; b.ready = Math.max(b.ready, t + (last ? 1.3 : big ? .55 : .16)); if (last || big) Object.assign(b, { pending: [], queue: [], move: null, chain: 0, guard: 0 });
    b.kick += this.ahead(f) * (h.weak ? 0 : last ? 6.5 : big ? 4 : 1.1);
    this.freeze(last ? .24 : big ? .12 : h.weak ? 0 : .055); if (last && b.hp) this.slow(.6, .35);
    this.pop(b, `−${Math.round(h.damage)}`, h.power ? 'super' : big ? 'heavy' : 'hit'); if (h.weak) this.pop(f, 'Слабо', 'say'); if (big || last) this.pop(b, last ? 'БА-БАХ!' : WORDS[h.own], 'word');
    impact(h.power ? 'power' : big ? 'heavy' : h.kind === 'tilt' ? 'tilt' : 'swipe'); if (big || last) roar(last ? .9 : .35); this.buzz(b, h.power ? 105 : 45);
    if (b.hp && b.hp <= 25 && rule.power) b.rage = true;
    this.tell('hit', { by: f.id, to: b.id, name: h.name, dir: h.own, power: h.power, heavy: big, last, damage: h.damage, kind: h.kind });
    if (!b.hp) { Object.assign(g, { phase: 'knock', since: t, sinceReal: g.real }); f.wins++; this.slow(1.3, .3); this.pop(null, 'Нокаут!', 'big'); this.tell('knock', { by: f.id, to: b.id }); roar(1); for (const x of g.fighters) { x.pending = []; x.queue = []; x.want = 0; } }
  }

  /* ---------- соперник ---------- */
  #think(f, dt) {
    const { g, rule } = this, { ai } = f, t = g.time, gap = this.gap(), way = this.ahead(f), foe = this.foe(f);
    if (this.#stunned(f)) { f.want = 0; ai.go = 0; return; }
    // Замахнулся: восклицательный знак уже горит, удар выйдет через rule.wind секунд
    if (ai.go) {
      f.want = gap > 2.9 ? way * .75 : 0;
      if (t >= ai.go) { ai.go = 0; ai.next = t + (rule.every ?? 2.4) * rnd(.8, 1.25); if (gap < REACH + .5) this.strike(f, ai.dir, { angle: rnd(-2, 2) }); }
      return;
    }
    if (rule.power && !rule.heal && f.energy === 100 && gap < 3.3 && Math.random() < dt * 1.5) { this.power(f); return; }
    if (t > ai.turn) { ai.turn = t + rnd(1.6, 3); ai.goal = any(rule.roam ? [2.8, 3.1, 4.4, 5] : [2.8, 3]); }
    // У края арены отступать некуда: возвращается к середине
    const edge = f.x * -way > EDGE - .5 && ai.goal > gap, off = gap - (edge ? 2.8 : ai.goal);
    f.want = Math.abs(off) < .18 ? 0 : way * Math.sign(off) * Math.min(1, Math.abs(off) * 1.4) * (rule.pace ?? .55);
    if (rule.guard && foe.pending.length && f.blockReady < t && Math.random() < dt * rule.guard) { f.guardAt = t - .3; f.guard = t + .5; f.blockReady = t + 1.6; }
    if (rule.wind && t > ai.next && t >= f.ready && gap < REACH + 1.4) { ai.dir = any(['left', 'right', 'up', 'down']); ai.go = t + rule.wind; f.move = { name: 'windup', at: t }; tone(700, .1, 'triangle', 1050, .12); }
  }
}
