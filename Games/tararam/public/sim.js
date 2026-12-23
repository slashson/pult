// Правила и физика «Тарарама» без экрана. Шаг всегда 1/120 с, одинаковый вход даёт одинаковый исход.
// Части: sim-ground (земля), sim-move (шаг тела), sim-hero (позы), sim-pair (вдвоём), sim-things (предметы, там таблица полей), sim-foes, sim-hits, sim-cam, sim-run.
import { N, DT, JUMP_TIME } from './numbers.js';
import { buildGround, makeSeg } from './sim-ground.js';
import { curled, tallOf, halfOf, canStand } from './sim-move.js';
import { freshHero, listen, stepHero, setPose, caught, busy } from './sim-hero.js';
import { HITS, hitBox } from './sim-hits.js';
import { initThing, tickThings, layPlates, meetThings, lateThings, treadOn, letGo, PLATES, SOLID, MEETS, LIVE } from './sim-things.js';
import { resetFoe } from './sim-foes.js';
import { stepPair, stepCaught, stepTeam, hurt } from './sim-pair.js';
import { stepRun, jumpTo, lane } from './sim-run.js';
import { freshBoss, stepBoss, throwsOf } from './sim-boss.js';
import { freshCam, stepCam, snapCam } from './sim-cam.js';

export { N, DT, curled, caught, tallOf, halfOf };
const NONE = { x: 0, hold: 0, up: 0, side: 0, down: 0, tap: 0 }, NOTE_BIN = 240, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

class Sim {
  constructor(level, { heroes = 2 } = {}) {
    Object.assign(this, { level, run: level.run ?? null, aspect: 16 / 9, beat: 0, was: 0, t: 0, rest: 0, bps: (level.bpm || 120) / 60, phase: 'play', checkpoint: 0, meter: 0, power: 0, notes: 0, got: [], near: level.chase ? -1 : 0, events: [], wave: null, wiped: 0, chase: null,
      plates: [], posts: [], tops: [], duoTime: 1.2, gongTime: level.run ? 3 : 6, pace: level.run ? JUMP_TIME / (2 * 60 / level.run.bpm) : 1, cam: freshCam(), pend: [], fresh: [] }); // pace: тяготение уровня-бега подогнано так, чтобы прыжок длился ровно 2 доли
    this.things = level.things.map(t => ({ ...t })); this.heroes = [];
    const blocks = this.things.flatMap((t, thing) => t.type === 'disc' ? [{ thing, pts: Array.from({ length: 40 }, (_, i) => [t.x + Math.cos(i * Math.PI / 20) * t.r, t.y + Math.sin(i * Math.PI / 20) * t.r]) }]
      : SOLID.has(t.type) ? [{ thing, pts: [[t.x - t.w / 2, t.y - t.h], [t.x + t.w / 2, t.y - t.h], [t.x + t.w / 2, t.y], [t.x - t.w / 2, t.y]] }] : []);
    this.ground = buildGround(level, blocks); this.kit = kitOf(this.things); for (const t of this.things) initThing(this, t);
    this.kit.pristine = this.things.map(t => ({ ...t }));
    this.heroes = Array.from({ length: heroes }, (_, i) => {
      const h = freshHero(i, level.start.x + (heroes > 1 ? this.run ? lane({ i }) : i ? -34 : 34 : 0), level.start.y); if (this.run) h.off = lane(h); return h;
    });
    this.settle(); if (this.run) for (const h of this.heroes) h.vx = this.run.speed; this.snap(); this.boss = null;
    if (level.boss && this.run) { this.kit.throws = throwsOf(this.things); freshBoss(this); }
  }

  /* ---------- шаг ---------- */
  step(dt, inputs = [], beat = this.beat + dt * this.bps) {
    this.heroes.forEach((h, i) => {
      const me = inputs[i] ?? NONE, p = this.pend[i] ?? NONE;
      this.pend[i] = { x: me.x ?? 0, hold: me.hold ?? 0, up: p.up + (me.up || 0), side: me.side || p.side, down: p.down + (me.down || 0), tap: p.tap + (me.tap || 0) };
    });
    this.rest += dt; let n = Math.floor(this.rest / DT + .2); if (n < 0) n = 0;
    this.rest = clamp(this.rest - n * DT, -DT, DT); // чуть неровный кадр не должен терять шаг
    const from = this.beat; for (let i = 1; i <= n; i++) this.tick(from + (beat - from) * i / n);
    if (n) { this.beat = beat; for (const p of this.pend) p.up = p.side = p.down = p.tap = 0; }
  }
  tick(beat) {
    this.was = this.beat; this.beat = beat; this.t += DT; const { heroes } = this;
    if (this.power > 0 && (this.power -= DT) <= 0) {
      this.power = 0; for (const h of heroes) h.safe = Math.max(h.safe, .8); this.say('powerend', null, heroes[0]);
    }
    tickThings(this); layPlates(this);
    heroes.forEach((h, i) => {
      const p = this.pend[i]; listen(h, this.phase === 'play' ? p ?? NONE : NONE, this.run ? N.earlyRun : N.early); if (p) p.up = p.side = p.down = p.tap = 0;
    });
    // нижний первым: верхний может на него опереться
    for (const h of heroes.length > 1 && heroes[1].y > heroes[0].y ? [heroes[1], heroes[0]] : heroes) {
      stepHero(this, h);
      if (caught(h)) {
        if (h.held >= 0) letGo(this, h); if (h.pose === 'bubble' || h.t > N.hurt) stepCaught(this, h); if (h.pose !== 'hurt') { this.collect(h, 70); continue; }
      }
      if (h.ground && h.on) treadOn(this, h); meetThings(this, h); this.edges(h); if (h.pose !== 'hurt') this.collect(h, 38);
    }
    stepPair(this); lateThings(this); if (this.boss) stepBoss(this);
    if (this.run) stepRun(this); else if (this.level.chase) this.stepChase(); stepTeam(this); this.fade(); stepCam(this);
  }

  /* ---------- мелочи, которыми пользуются остальные части ---------- */
  say(type, at, more) { this.events.push({ type, x: at?.x ?? 0, y: at?.y ?? 0, ...(at && at.i !== undefined ? { hero: at.i } : {}), ...more }); }
  index(id) { return id === null ? -1 : this.kit.byId.get(id) ?? -1; }
  near2(x, reach) { return Math.abs(this.cam.x - x) < reach + 700 || this.heroes.some(h => Math.abs(h.x - x) < reach); }
  fill(by) {
    if (this.power > 0 || this.meter >= 1) return; this.meter = Math.min(1, this.meter + by);
    if (this.meter > .9999) { this.meter = 1; this.say('ready', this.heroes[0]); }
  }
  hurt(h, why, now) { hurt(this, h, why, now); }
  snap() { snapCam(this); }
  jump(beat) { jumpTo(this, beat); }
  riding(h) { return h.on === null ? null : this.plates.find(p => p.id === h.on) ?? null; }
  carry(h) { // площадка везёт с собой, пластинка поворачивает
    h.carryX = h.carryY = 0; if (!h.ground || h.on === null) return; const p = this.riding(h);
    if (p) { h.carryX = p.dx; h.carryY = p.dy; return; }
    const th = this.things[this.index(h.on)]; if (th?.type === 'disc') { const a = th.w * DT; h.carryX = -(h.y - th.y) * a; h.carryY = (h.x - th.x) * a; }
  }
  addPost(x, bottom, top, side) { const s = side < 0 ? makeSeg(x, bottom, x, top) : makeSeg(x, top, x, bottom); this.posts.push(s); }
  // Враг чуть выше или ниже впереди: рывок сам доводит
  aimBac(h, dir) {
    let best = N.bacAim, dy = 0;
    for (const i of this.kit.hits) {
      const th = this.things[i]; if (th.gone || th.type === 'wall' || th.type === 'gong') continue;
      const b = hitBox(th), dx = (th.x - h.x) * dir, y = (b.y0 + b.y1) / 2 - (h.y - 50);
      if (dx > 20 && dx < best && Math.abs(y) < 135) { best = dx; dy = y; }
    }
    return clamp(dy / N.bacTime * .8, -560, 560);
  }

  // Ноты лежат в корзинах, смотрим только рядом
  collect(h, reach) {
    const { bins, from } = this.kit.notes, x = h.x, y = h.y - (curled(h) ? 36 : 52), half = curled(h) ? 0 : 26;
    for (let b = Math.floor((x - 110) / NOTE_BIN) - from, e = Math.floor((x + 110) / NOTE_BIN) - from; b <= e; b++) for (const i of bins[b] ?? []) {
      const th = this.things[i]; if (th.gone) continue;
      const r = reach + (th.big ? 34 : 14), dx = th.x - x, dy = Math.max(0, Math.abs(th.y - y) - half);
      if (dx * dx + dy * dy > r * r) continue;
      this.things[i] = { ...th, gone: true, on: 1, hit: 0, who: h.i }; this.fresh = [...this.fresh, i];
      const n = th.big ? 10 : 1; this.notes += n; h.streak++; h.streakT = 1.4; this.fill(N.perNote * n);
      this.say('note', h, { x: th.x, y: th.y, id: th.id, n: this.notes, streak: h.streak, big: !!th.big });
    }
  }
  fade() {
    if (this.fresh.length) this.fresh = this.fresh.filter(i => {
      const th = this.things[i] = { ...this.things[i] }; th.hit += DT; if (th.hit < 1) return true; th.hit = 99; return false;
    });
  }

  edges(h) { // края уровня, пропасть, зажало
    const b = this.level.bounds;
    if (h.x < b.x0 + N.half) { h.x = b.x0 + N.half; h.vx = Math.max(0, h.vx); } else if (h.x > b.x1 - N.half) { h.x = b.x1 - N.half; h.vx = Math.min(0, h.vx); }
    if (h.y > b.y1 + 130) { this.hurt(h, 'pit', true); return; }
    if (this.level.zones.length) for (const z of this.level.zones) if (z.type === 'kill' && Math.abs(h.x - z.x) < z.w / 2 && h.y <= z.y && h.y > z.y - z.h) {
      this.hurt(h, 'pit', true); return;
    }
    for (const p of this.plates) if (p.full && h.x > p.x0 + 6 && h.x < p.x1 - 6 && h.y > p.y + 14 && h.y < p.foot + 4) {
      this.hurt(h, 'crush', true); return;
    } // столбик прижал к потолку
    h.crushed = this.posts.length && h.ground && !canStand(this, h) && !curled(h) ? h.crushed + DT : 0;
    if (h.crushed > .25) { h.crushed = 0; this.hurt(h, 'crush', true); }
  }

  // Кто впереди: по дороге от последней отметки к следующей
  leader() {
    const free = this.heroes.filter(h => !caught(h)); if (free.length < 2) return free[0] ?? this.heroes[0];
    const { way } = this.kit, at = way.findIndex(p => p.n > this.checkpoint), to = way[at < 0 ? way.length - 1 : at], from = way[Math.max(0, (at < 0 ? way.length : at) - 1)] ?? this.level.start, ref = to ?? { x: from.x + 1000, y: from.y };
    const dx = ref.x - from.x, dy = ref.y - from.y, d = Math.hypot(dx, dy) || 1, far = h => (h.x * dx + h.y * dy) / d;
    return far(free[0]) >= far(free[1]) ? free[0] : free[1];
  }

  // Погоня: { dir: 'right' | 'up' | 'left', from, speed, start }. from: где герой её будит, start: откуда она выходит
  stepChase() {
    const { chase: c } = this.level, up = c.dir === 'up', sign = c.dir === 'left' || up ? -1 : 1, at = h => (up ? h.y : h.x) * sign, list = this.heroes.filter(h => !caught(h));
    if (!list.length) return;
    const first = Math.max(...list.map(at)), tail = Math.min(...list.map(at)); let q = this.chase;
    if (!q) {
      if (first < c.from * sign) { this.near = -1; return; }
      q = { at: Math.min((c.start ?? c.from - sign * 1100) * sign, tail - 500), v: 0 };
      this.say('chase', null, { x: this.cam.x, y: this.cam.y, on: true });
    }
    if (c.to !== undefined && tail > c.to * sign) { if (!q.off) this.say('chase', null, { x: this.cam.x, y: this.cam.y, on: false }); q = { ...q, off: true }; }
    const v = q.off ? -500 : c.speed; q = { ...q, v: q.v + clamp(v - q.v, -900 * DT, 500 * DT) }; q.at += q.v * DT;
    if (!q.off) q.at = Math.max(q.at, first - (c.gap ?? 1250));
    q.x = up ? this.cam.x : q.at * sign; q.y = up ? q.at * sign : this.cam.y; this.chase = q; this.near = q.off ? -1 : clamp(1 - (tail - q.at) / 520, -1, 1);
    if (!q.off) for (const h of list) if (at(h) - 24 < q.at) this.hurt(h, 'chase', true);
  }

  finish() {
    if (this.phase !== 'play') return; this.phase = 'win';
    for (const h of this.heroes) {
      letGo(this, h); if (h.pose === 'bubble') { h.bub = 0; Object.assign(h, freshHero(h.i, h.x, h.y)); } setPose(h, 'win'); h.t = .6 - h.i * .2;
    }
    this.say('win', this.heroes[0]);
  }

  // Оба у последней отметки. Ноты, звучики, стены и ворота остаются как были, враги возвращаются
  respawn() {
    const cp = this.things[this.kit.checkpoints.find(i => this.things[i].n === this.checkpoint)] ?? this.level.start;
    this.wiped = 0; this.chase = null; if (this.level.chase) this.near = -1;
    this.heroes.forEach((h, i) => {
      const { finger } = h; Object.assign(h, freshHero(i, cp.x + (i ? -34 : 34), cp.y - 4), { finger, safe: 1.2, line: cp.y });
    });
    for (const i of this.kit.live) {
      const t = this.things[i];
      if (t.type === 'foe') resetFoe(t); else if (t.type === 'crumble' || t.type === 'cannon') this.things[i] = { ...this.kit.pristine[i] };
    }
    layPlates(this); this.settle(); this.snap(); for (const h of this.heroes) this.say('respawn', h);
  }
  restore(where) {
    this.things.forEach((t, i) => { if (t.type !== 'note' && t.type !== 'cage' && where(t.x)) this.things[i] = { ...this.kit.pristine[i] }; });
    this.phase = 'play'; this.power = 0; this.wave = null; this.tops = [];
  }
  settle() {
    layPlates(this);
    for (const h of this.heroes) {
      h.pose = 'fall'; h.vy = 60; for (let i = 0; i < 40 && !h.ground; i++) stepHero(this, h); h.land = 0; if (h.ground) setPose(h, 'idle'); h.t = 1;
    }
    this.events.length = 0;
  }

  // Что сейчас можно: для подсказок на телефоне
  hint(i) {
    const h = this.heroes[i], pal = this.heroes[1 - i]; if (caught(h)) return 'bubble';
    if (h.held >= 0 && this.things[h.held].type === 'cannon') return 'inside'; if (!pal || busy(pal)) return 'free';
    const dx = Math.abs(pal.x - h.x), dy = pal.y - h.y; if (this.meter >= 1 && dx < 420 && Math.abs(dy) < 200) return 'five';
    if (pal.pose === 'ball') { if (dx < 150 && Math.abs(dy) < 90) return 'kick'; if (dx < 420 && dy > -90 && dy < 600) return 'boost'; } return 'free';
  }

  // Копия для поиска прохождения: земля и ноты общие, живое своё
  clone() {
    const s = Object.assign(Object.create(Sim.prototype), this); s.heroes = this.heroes.map(h => ({ ...h }));
    s.things = this.things.slice(); for (const i of this.kit.live) s.things[i] = { ...s.things[i] };
    s.cam = { ...this.cam }; s.boss = this.boss && { ...this.boss }; s.pend = this.pend.map(p => ({ ...p }));
    s.got = [...this.got]; s.events = []; s.plates = [];
    s.posts = []; s.tops = this.tops.slice(); return s;
  }
}

// Кто какого рода, чтобы на каждом шаге не перебирать весь уровень
function kitOf(things) {
  const pick = ok => things.flatMap((t, i) => ok(t) ? [i] : []), notes = pick(t => t.type === 'note'), xs = notes.map(i => Math.floor(things[i].x / NOTE_BIN)), from = Math.min(0, ...xs), bins = [];
  notes.forEach((i, n) => (bins[xs[n] - from] ??= []).push(i));
  const checkpoints = pick(t => t.type === 'checkpoint'), way = [...checkpoints.map(i => things[i]).sort((a, b) => a.n - b.n), ...things.filter(t => t.type === 'gong').map(t => ({ x: t.x, y: t.y, n: 1e6 }))].map(t => ({ x: t.x, y: t.y, n: t.n }));
  return { notes: { bins, from }, checkpoints, way, live: pick(t => LIVE.has(t.type)), plates: pick(t => PLATES.has(t.type)), hits: pick(t => HITS.has(t.type)), meet: pick(t => MEETS.has(t.type)), foes: pick(t => t.type === 'foe'), signs: pick(t => t.type === 'sign'), winds: pick(t => t.type === 'wind'), byId: new Map(things.map((t, i) => [t.id, i])) };
}

export const createSim = (level, options) => new Sim(level, options);
