// Кирпичики уровня-бега для build.js: одна доля 4 клетки, прыжок ровно 2 доли. Каждый начинается на своей доле и кончается землёй.
// Здесь основа и то, что на земле и над пропастью. Подвижное, верхние дороги и Цыц: sim-bricks-more.js
import { more } from './sim-bricks-more.js';

const BEAT = 4;

export const bricks = {
  beat(n) { return (this.run ? this.run.from / 60 : 0) + n * BEAT; },
  now() { return (this.c - this.beat(0)) / BEAT; }, // на какой доле сейчас курсор
  // Ровно до доли n. dh: плавно подняться или спуститься по дороге
  to(n, dh = 0) {
    const need = this.beat(n) - this.c;
    if (need < -.01) this.fail(`доля ${n}: кирпич начинается раньше, чем кончился прошлый (курсор уже на доле ${this.now().toFixed(2)})`);
    return need < .02 ? this : dh ? this.curve(need, dh) : this.flat(need);
  },
  // До доли n волнами: бугры высотой high примерно по две доли
  waves(n, high = .8) {
    const need = this.beat(n) - this.c, k = Math.max(1, Math.round(need / 8)); for (let i = 0; i < k; i++) this.hill(need / k, high); return this;
  },
  // Ноты по земле от доли a до доли z через step доли. up: выше земли. Землю под ними можно построить и потом
  dots(a, z, step = .5, up = .9) {
    this.later.push(() => {
      for (let n = a; n < z - .01; n += step) { const c = this.beat(n) + 1; if (this.on(c) > -Infinity) this.note(c, this.on(c) + up); }
    });
    return this;
  },
  // Табличка с жестом на доле n, землю под ней можно построить потом
  tell(say, n) { this.later.push(() => this.sign(say, this.beat(n))); return this; },
  // Конец песни: ровное место и гонг. С Цыцем гонг не нужен
  end() {
    const { beats } = this.run; this.to(beats); if (this.boss) return this.flat(26); return this.flat(18).gong(this.beat(beats) + 2.5, this.h);
  },
  // kind: что нажать и какой звук в песне; long: сколько долей держать
  accent(beat, kind, long) { this.accents.push({ beat, kind, ...(long ? { long } : {}) }); return this; },
  // Отметка на доле n. Начинать заново будут за back долей до неё: там должна быть земля, а до следующего нажатия полторы доли
  post(n, back = 4) { this.to(Math.max(n, this.now())).flat(.6).put('checkpoint', this.beat(n) + .3, this.h, { n: ++this.cps, back }); return this; },

  /* ---------- пропасти ---------- */
  hop(n, { dh = 0, gap = dh > 0 ? 4.6 - dh * .5 : 4.6, notes = true, side, till } = {}) {
    this.to(n);
    const { h } = this, land = till ? (till - n) * BEAT : dh ? this.reach('jump', { drop: dh }).cells : 8, a = side ?? Math.min(1.6, (land - gap) / 2 - .3), z = land - gap - a;
    if (a < .6 || z < .6) this.fail(`доля ${n}: пропасть ${gap} слишком широка, прыжок летит ${land.toFixed(1)}`);
    this.flat(a).gap(gap, dh).flat(z); if (notes) this.jumpTrail(this.beat(n), h, { drop: dh }); return this.accent(n, 'jump');
  },
  double(n, more) { return this.hop(n, more).hop(n + 2, more); },
  // Каскад: прыжок за прыжком. list: на сколько выше или ниже каждый следующий кусок. До -1 прыжки ровно через 2 доли, глубже через 2,5 и 3
  hops(n, list, more) {
    let at = n, over = 0; // over: прошлый прыжок сел чуть позже доли, значит края ждать дальше
    for (const dh of list) {
      const land = this.reach('jump', { drop: dh }).cells / BEAT + over / BEAT, next = at + (land < 2.16 ? 2 : Math.ceil(land * 2 - .1) / 2);
      this.hop(at, { ...(over > .1 ? { gap: 4.2, side: 1.55 + over } : {}), ...more, dh, till: next });
      over = Math.max(0, land * BEAT - (next - at) * BEAT); at = next;
    }
    return this;
  },

  // Прыгнуть и держать: парение над широкой пропастью. Летит 4,4 доли до той же высоты
  glide(n, { dh = 0, slack = 3.4 } = {}) {
    this.to(n); const { h } = this, land = this.reach('jump', { glide: true, drop: dh }).cells;
    this.flat(1.3).gap(land - 1.3 - slack, dh).flat(slack + .4).trail('jump', this.beat(n), h, { glide: true, drop: dh });
    return this.accent(n, 'glide', land / BEAT - .5);
  },
  // Ветер из пропасти: прыгнуть, держать, и вынесет на rise клеток выше
  gust(n, { rise = 5, wide = 7, force = 560, slack = 3.6 } = {}) {
    this.to(n);
    const { h } = this, wind = { c: 4 + wide / 2, w: wide, force, top: rise + 3.5 }, land = this.reach('jump', { glide: true, wind, drop: rise }).cells;
    if (!(land > 12)) this.fail(`доля ${n}: ветер не поднимет на ${rise}, сделайте шире или сильнее`);
    this.put('wind', this.beat(n) + wind.c, h - 4, { w: wide, h: wind.top + 4, force }).flat(1.3).gap(land - 1.3 - slack, rise).flat(slack + .4);
    return this.trail('jump', this.beat(n), h, { glide: true, wind, drop: rise }).accent(n, 'glide', land / BEAT - .5);
  },

  // Пропасть, над ней моли: прыжок на доле n, дальше каждый отскок длится 2 доли
  moths(n, count = 2, { dh = 0 } = {}) {
    this.to(n); const { h } = this, end = (count + 1) * 2 * BEAT; this.flat(1.4).gap(end - 3.4, dh).flat(2).jumpTrail(this.beat(n), h, { last: 3 });
    this.accent(n, 'jump');
    for (let i = 1; i <= count; i++) this.foe('mol', this.beat(n + i * 2) + .3, h - 88 / 60).accent(n + i * 2, 'moth').jumpTrail(this.beat(n + i * 2), h, { last: 3 });
    return this;
  },

  // Струна над пропастью: прыжок на доле n, едем beats долей. dh: где кончится, sag: провис, kink: волна по дороге
  rail(n, beats = 4, { dh = 0, sag = .5, kink = 0 } = {}) {
    this.to(n); const { h } = this, a = this.beat(n) + 4.2, z = this.beat(n + beats + 1), k = Math.max(3, Math.round((z - a) / 5)), pts = [];
    for (let i = 0; i <= k; i++) {
      const s = i / k; pts.push([a + (z - a) * s, h + 1.4 + (dh - .4) * s * s * (3 - 2 * s) - sag * Math.sin(Math.PI * s) + (i % 2 && i < k ? kink : 0)]);
    }
    this.flat(1.4).gap(z - this.beat(n) - 2.4, dh).flat(1 + BEAT).string(pts, { speed: 760 }).jumpTrail(this.beat(n), h, { last: 2 });
    return this.overString(pts, n + 2, n + beats + .6).accent(n, 'jump').accent(n + 2, 'rail');
  },
  overString(pts, from, till) { // ноты над струной по половинкам
    for (let b = from; b < till; b += .5) {
      const c = this.beat(b) + 1, i = pts.findIndex((p, j) => j && c <= p[0]); if (i < 1) continue;
      const [p, q] = [pts[i - 1], pts[i]]; this.note(c, p[1] + (q[1] - p[1]) * (c - p[0]) / (q[0] - p[0]) + .95);
    }
    return this;
  },
  // Со струны на струну. list: [{ beats, dh, slope }], на конце каждой прыжок на следующую: она начинается на dh выше и сама уходит на slope
  rails(n, list) {
    this.to(n); const h0 = this.h; let { h } = this, at = n; this.flat(1.4).jumpTrail(this.beat(n), h0, { last: 2 }).accent(n, 'jump'); const from = this.c;
    list.forEach(({ beats, dh = 0, slope = 0 }, i) => {
      const a = this.beat(at) + (i ? 4.4 : 4.2), out = at + 2 + beats, z = this.beat(out) + 1.8, base = h + (i ? dh : 0) + 1, low = [0, -.35, -.45, -.3, 0];
      const pts = low.map((v, j) => [a + (z - a) * j / 4, base + slope * [0, .3, .5, .7, 1][j] + v]);
      this.string(pts, { speed: 760 }).overString(pts, at + 2, out).accent(at + 2, 'rail');
      if (i < list.length - 1) this.accent(out, 'jump').jumpTrail(this.beat(out), base + slope, { last: 3 });
      h = base + slope - 1; at = out;
    });
    const last = this.beat(at) + 1; this.gap(last - from, h - h0); return this.flat(1 + BEAT);
  },

  /* ---------- на земле ---------- */
  bac(n, { tall = 5, notes = true } = {}) {
    this.to(n); const { c } = this; this.flat(BEAT).put('wall', c + 2.8, this.h, { w: 1, h: tall, hard: false });
    if (notes) this.note(this.beat(n + 1) + .6, this.h + .9); return this.accent(n, 'bac');
  },
  walls(n, count, { every = 2, tall = 4 } = {}) { for (let i = 0; i < count; i++) this.bac(n + i * every, { tall }); return this; },
  foeOn(n, kind = 'tsyk') {
    this.to(n); this.flat(BEAT).foe(kind, this.beat(n) + 3.7, this.h).note(this.beat(n + 1) + .6, this.h + .9); return this.accent(n, 'foe');
  },
  // Канава с врагами: прыжок на доле n, дальше отскоки по головам через 2 доли. Кто упал в канаву, бьёт бацем и выпрыгивает
  stomp(n, count = 2, kind = 'tsyk') {
    const deep = kind === 'pod' ? 1.75 : 1.32, end = (count + 1) * 2 * BEAT; this.to(n); const { h } = this;
    this.flat(1.3).step(-deep).flat(end - 3.3).step(deep).flat(2).jumpTrail(this.beat(n), h, { last: 3 }).accent(n, 'jump');
    for (let i = 1; i <= count; i++) this.foe(kind, this.beat(n + i * 2) + .3, h - deep).accent(n + i * 2, 'moth').jumpTrail(this.beat(n + i * 2), h, { last: 3 });
    return this;
  },
  // Шипы на земле: перепрыгнуть
  spikes(n, { w = 2.4, at = 2.8 } = {}) {
    this.to(n); this.flat(8).put('thorns', this.beat(n) + at + w / 2, this.h, { w, h: .8 }).jumpTrail(this.beat(n), this.h); return this.accent(n, 'jump');
  },
  // Колокол на доле n открывает ворота через door долей
  bell(n, { door = 2.5 } = {}) {
    this.to(n); const id = `door${n}`;
    this.flat((door + 1) * BEAT).put('bell', this.beat(n) + 2.6, this.h + .5, { gate: id, time: 0 }).put('gate', this.beat(n + door) + 1, this.h, { id, w: .9, h: 5 });
    return this.dots(n + 1, n + door).accent(n, 'bell');
  },
  // Барабан на доле n: простой отскок ступени не достаёт, плюхом перелетает. Прыжок за долю с четвертью до него, вниз перед самой долей
  plukh(n, { rise = 4.6 } = {}) {
    const power = (rise + .7) / 1.5; this.to(n - 1); const { h } = this; this.accent(n, 'plukh').flat(BEAT + 3.3);
    this.put('drum', this.beat(n) + .05, h, { w: 4.9, power }).step(rise).flat(4.7);
    return this.line(this.beat(n), h + 4.4, this.beat(n), h + 2, 3).trail('drum', this.beat(n), h, { power, plukh: true, drop: rise, from: 1 });
  },
  // Барабан, на который просто забегают: сам подбросит и посадит через beats долей
  toss(n, { beats = 3, dh = 0, every } = {}) {
    this.to(n); const { h } = this, at = 1.35, power = this.powerFor(beats * BEAT, dh);
    this.flat(at + 1.6).put('drum', this.beat(n) + at, h, { w: 2.6, power }).gap(beats * BEAT - at - 1.6 - 1.9, dh).flat(2.3);
    return this.trail('drum', this.beat(n) + .1, h, { power, drop: dh, from: 1, step: every }).accent(n, 'drum');
  },
  powerFor(cells, dh) { // какой силы нужен барабан, чтобы пролететь cells клеток и сесть на dh выше
    let a = Math.max(1, dh + .2), z = 26;
    for (let i = 0; i < 24; i++) { const m = (a + z) / 2; if (m * .97 < dh || this.reach('drum', { power: m, drop: dh }).cells < cells) a = m; else z = m; }
    return Math.round(z * 100) / 100;
  },
  // Клубком под низкий потолок: beats долей, dh: тоннель идёт вниз или вверх
  roll(n, beats = 2, { dh = 0, thick = 4 } = {}) {
    this.to(n); const { c, h } = this, long = beats * BEAT; this.flat(1.4);
    if (!dh) this.crawl(long - 1.4, { thick });
    else {
      const a = c + 1.9, z = c + long - .5, k = dh / (long - 1.4), at = q => h + (q - c - 1.4) * k + 1.34;
      this.slope(long - 1.4, dh).solid([[a, at(a) + thick], [z, at(z) + thick], [z, at(z)], [a, at(a)]]);
    }
    this.flat(3.6); for (let b = n + .5; b < n + beats; b += .5) this.note(this.beat(b) + 1, this.on(this.beat(b) + 1) + .6);
    return this.accent(n, 'ball', beats);
  },
  ...more
};
