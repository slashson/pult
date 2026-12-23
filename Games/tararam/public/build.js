/* КОНСТРУКТОР УРОВНЕЙ. Шпаргалка целиком здесь.

   Всё в клетках (60 единиц). c вправо, h ВВЕРХ плюс. У земли (island, roof, ledge, block, crawl) c это ЛЕВЫЙ край. У предметов c это СЕРЕДИНА, h низ
   (у mover, bloom, crumble это верх, где стоят; у note, disc, seesaw середина). Высоту предмета можно не писать: b.put('drum', 14) встанет на землю под собой.
   Углы dir в радианах от вертикали: 0 вверх, PI/2 вправо, -PI/2 влево. Можно градусами: { deg: 30 }.

   import { Build } from './build.js';
   const b = new Build({ id: 'bor-1', n: 1, name: 'Подъём!', world: 'bor', song: 'bor', bpm: 112 });

   ЗЕМЛЯ от курсора вправо (курсор это конец последнего куска, b.mark() → { c, h })
     b.flat(12)                 ровно 12 клеток
     b.slope(8, 3)              прямой склон: 8 вправо, 3 вверх. Круче 50° нельзя, для этого step
     b.curve(8, 3)              то же, но плавной волной
     b.hill(10, 2)  b.dip(8, 2) бугор и ложбина: вернулись на ту же высоту
     b.step(2)  b.step(-3)      отвесная ступень вверх или вниз
     b.pit(6, 3)                яма с дном: 6 шириной, 3 глубиной
     b.gap(5)  b.gap(5, 1)      пропасть 5 клеток, вторая сторона на 1 выше. Дна нет: упал, значит пузырь
     b.crawl(6)                 ровные 6 клеток под низким потолком: пройти можно только клубком. { thick: 3 }
   ЗЕМЛЯ где угодно
     b.island(c, h, w, thick, { mat, round })   остров: верх на h. round: скругление низа в клетках
     b.roof(c, h, w, thick, { mat })            потолок: низ на h, толщина вверх
     b.block(c, h, w, tall, { mat })            ящик: стоит на h, вверх на tall
     b.ledge(c, h, w, { bow, mat, id })         полка: встать только сверху, вниз спрыгивают свайпом. bow: выгнута вверх, минус провисла
     b.solid([[c, h], …], { mat })              любой многоугольник по часовой стрелке
   mat: 'main' земля мира, 'alt' рукотворное, 'soft' вата. Куски не должны пересекаться. Нарочно слить два куска: { join: true }

   ПРЕДМЕТЫ: b.put(type, c, h, поля). Размеры w, h, half, r, power, path, pts в клетках, скорости в единицах в секунду (бег 620)
     b.put('cage', 20, 5, { voice: 0 })                       звучик. 0..4, каждый на уровне один раз
     b.put('drum', 14, null, { w: 2, power: 6 })              барабан. { deg: 30 } бросает вбок. Плюхом в полтора раза выше
     b.string([[10, 6], [18, 5], [26, 7]], { speed: 760 })    струна: точки слева направо, сама скруглит. speed < 0 едет влево
     b.sling(10, 4, 3, { tilt: 0, power: 7 })                 тугая струна от c шириной 3, tilt: правый конец выше на
     b.pipe([[10, 1], [12, 6], [20, 9]], { vx: 300, vy: -900 })  труба: вход первая точка, выплюнет с этой скоростью
     b.put('cannon', 30, null, { deg: 60, power: 14 })        пушка: летит прямо power клеток, потом падает
     b.put('wind', 40, 0, { w: 4, h: 12, force: 520 })        ветер вверх. { deg: 90 } вправо
     b.put('wall', 44, null, { w: 1, h: 4, hard: true })      вата. hard пробьёт только снаряд, пушка и ТАРАРАМ
     b.put('bell', 50, 4, { gate: 'g1', time: 6 })            колокол. time 0: навсегда. { duo: true } у двух колоколов: бить вместе, ставить дальше 14 клеток друг от друга
     b.put('gate', 55, null, { id: 'g1', w: 1, h: 5 })        ворота
     b.put('bloom', 60, 4, { w: 3, beats: 4, phase: 0 })      цветок: первую половину из beats долей раскрыт. Или { bell: id ворот или колокола }
     b.put('mover', 0, 0, { w: 3, path: [[70, 3], [76, 6]], beats: 8 })   ездит туда и обратно за beats. Первая точка = последней: по кругу
     b.put('crumble', 80, 3, { w: 2 })   b.put('disc', 85, 2, { r: 2, beats: 8 })   b.put('seesaw', 95, 2, { half: 2.5 })
     b.put('eq', 90, 0, { w: 1.5, h: 5, beats: 4, phase: .25 })
     b.put('thorns', 100, null, { w: 3, h: .8 })              шипы: прямоугольник, dir только для вида
     b.foe('tsyk', 60)  b.foe('tsyk', 60, null, { to: 66 })   враг: tsyk mol ezh pod. to: ходит до этой клетки (у mol [c, h])
     b.sign('jump', 5)  b.checkpoint(40)  b.gong(120)  b.start(2)
     b.zone('cam', c, h, w, tall, { high: 1400, dy: -100 })   камера: high высота вида в единицах, cx, cy место, dx, dy сдвиг. 'kill': смертельно
     b.chase({ from: 20, to: 90, speed: 560, dir: 'right' })  погоня: проснётся, когда герой пройдёт from, отстанет после to. dir 'up': from и to это высоты

   НОТЫ
     b.note(c, h, { big: true })   b.line(c0, h0, c1, h1, n)   b.arc(c0, h0, c1, h1, n, { high: 3 })   b.ring(c, h, r, n)
     b.jumpTrail(c, h, { glide, drop, every })   точно по прыжку на полном бегу с точки (c, h). drop: на сколько выше (+) или ниже (-) приземлится
     b.trail('boing', c, h, { … })   то же для батута, 'boingPlukh', 'shot' (снаряд), 'stomp' нет: это jump, 'drum' ({ power, dir }), 'jump' + { bac: 0.4 }
     b.reach('jump', { glide: true, drop: -2 })   сколько клеток пролетит: { cells, time }. Удобно ставить острова: b.gap(b.reach('jump').cells - 2)
     Справка, клетки. Прыжок 4,2 вверх и 8,2 вдаль, с парением 17 вдаль, с бацем в полёте 10,8. Пропасть: до 6 легко, 7 впритык, 8–14 с парением.
       Ступень: до 3,5 легко, 4,4 предел прыжка, до 7,5 прыжок и толчок от стены. Одну стену сколько угодно раз не перепрыгать, нужны две напротив (3–6 клеток между).
       Вдвоём: батут 8,5, плюхом на друга 11, и ещё 3,4, если рядом стена. Значит, «только вдвоём» это ступень 8,5–11 (у барабана, шкафа, моли считайте так же).
       Моли над пропастью через 8 клеток: палец вправо, и отскоки сами. Через 10–11: отскок, бац, отскок. Высота моли h − 0,9 от земли, с которой прыгали.

   УРОВЕНЬ-БЕГ: new Build({ …, kind: 'run', bpm: 150, beats: 216, hint: 'строка под названием' }). 1 доля = 4 клетки, прыжок = 2 доли. b.beat(17) клетка этой доли,
   b.now() доля под курсором. Кирпичики сами кладут землю от курсора, ноты и ударение для песни, ставьте их по порядку долей. Первый герой бежит на N.lane впереди доли, второй позади,
   запас у кирпичиков посчитан на обоих. Готовые примеры: levels-bor-3.js, levels-gory-3.js, levels-disko-3.js, levels-chas-2.js
     b.to(8)  b.to(8, -2)       ровно до доли 8, по дороге спуститься на 2. b.waves(16, .8) волнами до доли 16
     b.hop(8)                   прыжок на доле 8: пропасть, приземление на 10. { gap: 4.6, dh: 1 }. В первых 32 долях берите gap 4.2: запас 0,15 с
     b.hops(8, [1, -1, -2])     каскад: прыжок за прыжком, на сколько выше или ниже каждый кусок
     b.glide(8, { dh: -2 })     прыгнуть и держать: пропасть на 4,4 доли, на -5 уже 7,5
     b.gust(8, { rise: 5 })     то же, но ветер из пропасти выносит на 5 выше
     b.rail(8, 4, { dh, kink }) струна на 4 доли над пропастью, прыжок на неё на доле 8. b.rails(8, [{ beats: 2 }, { beats: 3, dh: 1, slope: -2 }]) со струны на струну
     b.moths(16, 3)             пропасть, над ней 3 моли через 2 доли: прыжок на 16, дальше отскоки сами. b.stomp(16, 2) то же по цыкам в канаве
     b.steps(8, [1, 1, -1], 'eq', { end: 0 })   прыжок каждые 2 доли по площадкам: 'eq' столбики, 'bloom' цветки, 'ledge' полки, 'isle' островки. list: высота против прошлой
     b.bac(12)  b.walls(12, 3)  бац на доле 12: стенка из ваты; три стенки через 2 доли
     b.foeOn(14, 'ezh')         враг: бац на доле 14
     b.spikes(20)               шипы: прыжок. { w: 2.4 }
     b.bell(22, { door: 2.5 })  колокол бацем, через 2,5 доли ворота
     b.plukh(26)                плюх на доле 26: барабан перед ступенью { rise: 4.6 }, простой отскок не достаёт. Прыжок за 1,25 доли, ставьте не раньше чем через 2 после прошлого
     b.toss(28, { beats: 3, dh: 1 })   барабан, на который просто забегают: подбросит и посадит через 3 доли на 1 выше
     b.spring(28, { beats: 3 }) прыжок на доле 28 на тугую струну, она стреляет на 30, посадит через 3 доли
     b.tube(28, { beats: 3, dh: 4, path: [[1.4, -2]] })   труба сама засосёт и выплюнет
     b.roll(30, 2, { dh: -3 })  клубком под низкий потолок с доли 30, 2 доли
     b.bridge(34, 3)            мостик сыплется за спиной
     b.float(3) … b.float(0)    земля между пропастями станет летающими островами толщиной 3
     b.high(57, 10, { rise: 3.3, holes: [61], dh })   верхняя дорога над уже построенной землёй: прыжок на 57, полка до 67, разрыв на 61. Понизу в это время бац, а не прыжки
     b.voice(0, 65, { up: 3.5 })   звучик, бац по нему на доле 65. Стоит на ahead клеток впереди доли, высота от земли или { h, up: 0 }
     b.dots(40, 44)  b.tell('bac', 13)   ноты по земле и табличка с жестом, землю под ними можно построить потом
     b.post(47)  b.post(47, 1)  отметка на доле 47. Начнут заново за 4 доли до неё (или за 1): там должна быть земля, а до следующего нажатия полторы доли
     b.end()                    после последнего кирпича: ровно до конца песни (beats) и гонг
     ЦЫЦ (sim-boss.js): b.tsyts(46) подлёт на доле 46, вторую попытку оставьте пустой: b.rest(54). Подлётов ровно три. b.finale(208) последний ТАРАРАМ, beats не меньше 216, гонг не нужен
   Ударения собираются в level.accents: [{ beat, kind }], смелые места в level.dares. Проверка: node Games/tararam/tools/sim-solve.mjs <id> покажет запас по времени на каждом
   ударении, пройдёт верхние дороги, звучики, начало с каждой отметки и посчитает, сколько раз вернутся обычные люди и новички.

   export default b.done();   проверит уровень и бросит ошибку с id и клеткой, если что-то не так. b.done({ soft: true }) не бросит, а положит список в level.errors */
import { T } from './numbers.js';
import { flight, until, along, inBeat, reach } from './sim-trails.js';
import { verify } from './sim-verify.js';
import { bricks } from './sim-bricks.js';

const u = v => Math.round(v * T * 100) / 100, pt = ([c, h]) => [u(c), u(-h) || 0], STEEP = 1.19;
const SIZES = ['w', 'h', 'half', 'r'];

// Какие предметы бывают и без каких полей их не поставить
const NEEDS = {
  note: [], cage: ['voice'], drum: ['w', 'power'], string: ['pts'], sling: ['pts'], pipe: ['path'], cannon: [], wind: ['w', 'h'], wall: ['w', 'h'], bell: ['gate'], gate: ['w', 'h'], bloom: ['w'],
  mover: ['w', 'path'], crumble: ['w'], disc: ['r'], eq: ['w', 'h'], seesaw: ['half'], thorns: ['w', 'h'], foe: ['kind'], sign: ['say'], checkpoint: ['n'], gong: []
};

export class Build {
  constructor({ id = 'test', n = 1, name = '', world = 'bor', kind = 'free', song = world, bpm = 120, h = 0, beats = 64, lead = 44, hint, ...more } = {}) {
    Object.assign(this, { c: 0, h, base: { id, n, name, world, kind, song, bpm, ...(hint ? { hint } : {}) }, more, lands: [], ledges: [], things: [], zones: [], gaps: [], accents: [], names: {}, cps: 0, begin: null, hunt: null, top: [[0, h]], run: null, dares: [], boss: null, thick: 0, later: [] });
    if (kind === 'run') {
      this.run = { bpm, speed: bpm / 60 * 4 * T, from: u(lead), beats }; this.flat(lead);
    } // lead: клеток до нулевой доли, хватает на отсчёт с доли -6
  }
  fail(text) { throw new Error(`${this.base.id}: ${text}`); }
  mark() { return { c: this.c, h: this.h }; }

  /* ---------- земля от курсора ---------- */
  go(dc, dh) { this.c += dc; this.h += dh; this.top.push([this.c, this.h]); return this; }
  flat(n) { if (!(n > 0)) this.fail(`flat(${n}): длина должна быть больше нуля`); return this.go(n, 0); }
  slope(n, dh) {
    if (Math.abs(dh) > n * STEEP) this.fail(`slope(${n}, ${dh}) на клетке ${this.c}: круче 50°, это уже стена. Сделайте длиннее или возьмите step`);
    return this.go(n, dh);
  }
  shape(n, f, name) {
    const { c, h } = this, parts = Math.max(6, Math.ceil(n * 1.5)); let was = 0;
    for (let i = 1; i <= parts; i++) {
      const v = f(i / parts);
      if (Math.abs(v - was) > n / parts * STEEP) this.fail(`${name} на клетке ${c}: круче 50°, сделайте длиннее`); was = v;
      this.top.push([c + n * i / parts, h + v]);
    }
    this.c = c + n; this.h = h + f(1); return this;
  }
  curve(n, dh) { return this.shape(n, k => dh * (.5 - .5 * Math.cos(Math.PI * k)), `curve(${n}, ${dh})`); }
  hill(n, dh) { return this.shape(n, k => k === 1 ? 0 : dh * (.5 - .5 * Math.cos(2 * Math.PI * k)), `hill(${n}, ${dh})`); }
  dip(n, dh) { return this.hill(n, -dh); }
  step(dh) { return this.go(0, dh); }
  pit(n, deep) { return this.step(-deep).flat(n).step(deep); }
  gap(n, dh = 0) {
    this.close(); this.gaps.push([this.c, this.c + n, Math.min(this.h, this.h + dh)]); this.c += n; this.h += dh; this.top = [[this.c, this.h]]; return this;
  }
  crawl(n, { thick = 4, mat = 'main' } = {}) { const { c, h } = this; this.roof(c + .5, h + 1.32, n - 1, thick, { mat }); return this.flat(n); }
  close() { if (this.top.length > 1) this.lands.push({ top: this.top, mat: 'main', thick: this.thick }); this.top = []; }
  // Дальше земля от курсора это летающие острова толщиной thick, каждый до следующей пропасти. b.float(0): снова до самого низа
  float(thick = 3) { this.thick = thick; return this; }

  /* ---------- земля где угодно ---------- */
  solid(pts, { mat = 'main', join = false } = {}) { this.lands.push({ pts: pts.map(pt), mat, join }); return this; }
  island(c, h, w, thick = 1, { mat = 'main', round = 0, join = false } = {}) {
    const r = Math.min(round, w / 2, thick), s = Math.min(.18, r / 2), pts = r ? [[c, h - s], [c + s, h], [c + w - s, h], [c + w, h - s]] : [[c, h], [c + w, h]];
    if (r) for (let i = 0; i <= 5; i++) {
      const a = i / 5 * Math.PI / 2; pts.push([c + w - r + Math.cos(a) * r, h - thick + r - Math.sin(a) * r]);
    } else pts.push([c + w, h - thick]);
    if (r) for (let i = 0; i <= 5; i++) {
      const a = i / 5 * Math.PI / 2; pts.push([c + r - Math.sin(a) * r, h - thick + r - Math.cos(a) * r]);
    } else pts.push([c, h - thick]);
    return this.solid(pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .01; }), { mat, join });
  }
  roof(c, h, w, thick = 2, more) { return this.island(c, h + thick, w, thick, more); }
  block(c, h, w, tall, more) { return this.island(c, h + tall, w, tall, { mat: 'alt', ...more }); }
  ledge(c, h, w, { bow = 0, mat = 'alt', id } = {}) {
    const n = bow ? Math.max(4, Math.ceil(w)) : 1;
    this.ledges.push({ id: id ?? this.name('ledge'), mat, pts: Array.from({ length: n + 1 }, (_, i) => pt([c + w * i / n, h + bow * Math.sin(Math.PI * i / n)])) });
    return this;
  }

  /* ---------- предметы ---------- */
  name(type) { this.names[type] = (this.names[type] ?? 0) + 1; return `${type}${this.names[type]}`; }
  // Высота земли в клетке c: самая верхняя из уже построенной курсором, потом острова и полки ниже under
  on(c, under = Infinity) {
    let best = -Infinity;
    const see = pts => {
      for (let i = 1; i < pts.length; i++) {
        const [a, ah] = pts[i - 1], [z, zh] = pts[i];
        if (z > a && c >= a && c <= z) { const v = ah + (zh - ah) * (c - a) / (z - a); if (v > best && v <= under) best = v; }
      }
    };
    see(this.top); for (const l of this.lands) if (l.top) see(l.top); return best;
  }
  put(type, c, h = null, { deg, ...more } = {}) {
    if (h === null || h === undefined) {
      h = this.on(c);
      if (h === -Infinity) this.fail(`${type} на клетке ${c}: под ним нет земли, укажите высоту. Сначала стройте землю, потом ставьте предметы`);
    }
    const th = { id: more.id ?? this.name(type), type, x: u(c), y: u(-h) || 0, ...more };
    for (const k of SIZES) if (more[k] !== undefined) th[k] = u(more[k]);
    if (deg !== undefined) th.dir = deg * Math.PI / 180;
    for (const k of ['path', 'pts']) if (more[k]) th[k] = more[k].map(pt);
    if (!(type in NEEDS)) this.fail(`«${type}» на клетке ${c}: такого предмета нет. Есть ${Object.keys(NEEDS).join(', ')}`);
    if (!Number.isFinite(c) || !Number.isFinite(h)) this.fail(`${type} «${th.id}»: клетка ${c}, высота ${h}. Это не числа`);
    const miss = NEEDS[type].filter(k => th[k] === undefined);
    if (miss.length) this.fail(`${type} «${th.id}» на клетке ${c}: не хватает полей ${miss.join(', ')}`);
    if (type === 'mover') [th.x, th.y] = th.path[0]; this.things.push(th); return this;
  }
  string(pts, more = {}) {
    const smooth = pts.length < 3 ? pts : spline(pts), mid = pts[pts.length >> 1]; return this.put('string', mid[0], mid[1], { ...more, pts: smooth });
  }
  sling(c, h, w, { tilt = 0, ...more } = {}) { return this.put('sling', c + w / 2, h + tilt / 2, { ...more, pts: [[c, h], [c + w, h + tilt]] }); }
  pipe(path, more = {}) { return this.put('pipe', path[0][0], path[0][1], { ...more, path: path.length > 2 ? spline(path) : path }); }
  foe(kind, c, h = null, { to, ...more } = {}) {
    const at = h ?? this.on(c);
    if (to !== undefined) {
      const [tc, th] = Array.isArray(to) ? to : [to, at]; more.path = [[Math.min(c, tc), c < tc ? at : th], [Math.max(c, tc), c < tc ? th : at]];
    }
    return this.put('foe', c, at, { kind, ...more });
  }
  sign(say, c, h = null) { return this.put('sign', c, h, { say }); }
  checkpoint(c, h = null) { return this.put('checkpoint', c, h, { n: ++this.cps }); }
  gong(c, h = null) { return this.put('gong', c, h); }
  start(c, h = this.on(c)) { this.begin = { x: u(c), y: u(-h) || 0 }; return this; }
  zone(type, c, h, w, tall, more = {}) { this.zones.push({ type, x: u(c), y: u(-h), w: u(w), h: u(tall), ...more }); return this; }
  chase({ dir = 'right', from, to, start, speed = 540, gap = 21 }) {
    const v = n => n === undefined ? undefined : u(dir === 'up' ? -n : n);
    this.hunt = { dir, from: v(from), to: v(to), start: v(start), speed, gap: u(gap) }; return this;
  }

  /* ---------- ноты ---------- */
  note(c, h, more) { return this.put('note', c, h, more); }
  line(c0, h0, c1, h1, n) { for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0; this.note(c0 + (c1 - c0) * k, h0 + (h1 - h0) * k); } return this; }
  arc(c0, h0, c1, h1, n, { high = 2 } = {}) {
    for (let i = 0; i < n; i++) { const k = n > 1 ? i / (n - 1) : 0; this.note(c0 + (c1 - c0) * k, h0 + (h1 - h0) * k + high * 4 * k * (1 - k)); } return this;
  }
  ring(c, h, r, n) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.note(c + Math.sin(a) * r, h + Math.cos(a) * r); } return this; }
  trail(how, c, h = this.on(c), { drop = 0, every = 1.4, skip = 0, last = Infinity, back = false, step = .5, from = 0, ...more } = {}) {
    const path = until(flight({ how, run: this.run, ...more }), drop), sign = back ? -1 : 1;
    (this.run ? inBeat(path, this.run.bpm / 60, step, from) : along(path, every * T)).forEach(([x, y], i) => {
      if (i < skip || i >= last) return; const nc = c + sign * x / T, nh = h - y / T + .85;
      if (nh - this.on(nc) > .45 || this.on(nc) === -Infinity) this.note(nc, nh);
    });
    return this;
  }
  jumpTrail(c, h, more) { return this.trail('jump', c, h, more); }
  reach(how, { drop = 0, ...more } = {}) { return reach({ how, run: this.run, ...more }, drop); }

  /* ---------- готово ---------- */
  done({ soft = false } = {}) {
    this.close(); for (const f of this.later) f(); this.later = [];
    const tops = this.lands.flatMap(l => l.top ? l.top.map(p => -p[1] * T) : l.pts.map(p => p[1])), led = this.ledges.flatMap(l => l.pts.map(p => p[1])), low = Math.max(...tops, ...led), high = Math.min(...tops, ...led, ...this.things.map(t => t.y)), cs = this.lands.flatMap(l => l.top ? l.top.map(p => p[0] * T) : l.pts.map(p => p[0]));
    const y1 = this.more.bottom !== undefined ? u(-this.more.bottom) : low + 5 * T, solids = this.lands.map(l => l.top ? { mat: l.mat, pts: clean([...l.top.map(pt), ...(l.thick ? belly(l) : this.roots(l, y1 + 900))]) } : { pts: clean(l.pts), mat: l.mat, ...(l.join ? { join: true } : {}) });
    const level = { ...this.base, bounds: { x0: Math.min(...cs), y0: this.more.ceiling !== undefined ? u(-this.more.ceiling) : Math.min(high - 9 * T, y1 - 27 * T), x1: Math.max(...cs), y1 }, start: this.begin ?? { x: this.run ? this.run.from : Math.min(...cs) + 3 * T, y: 0 }, solids, ledges: this.ledges, things: this.things, zones: this.zones, chase: this.hunt, run: this.run, accents: this.accents.sort((a, b) => a.beat - b.beat), ...(this.run ? { dares: this.dares, boss: this.boss } : {}), total: { notes: this.things.reduce((n, t) => n + (t.type === 'note' ? t.big ? 10 : 1 : 0), 0), cages: this.things.filter(t => t.type === 'cage').length } };
    if (!this.begin) level.start.y = u(-this.on(level.start.x / T));
    for (const [a, b, h] of this.gaps) if (!this.under(a, b, h) && u(-h) + 8 * T < y1) level.zones.push({ type: 'kill', x: u((a + b) / 2), y: y1 + 200, w: u(b - a), h: y1 + 200 - u(-h) - 8 * T }); // высокая бездонная пропасть: не ждать, пока долетит до самого низа
    const errors = verify(level);
    if (errors.length && !soft) this.fail(`уровень не собран, ошибок ${errors.length}:\n  ${errors.join('\n  ')}`);
    if (soft) level.errors = errors; return level;
  }
  // Низ земли. Бег уходит далеко вниз, и вглубь хватает того, что видно рядом
  roots(l, deep) {
    const a = l.top[0][0], b = l.top.at(-1)[0]; if (!this.run) return [[u(b), deep], [u(a), deep]];
    const low = Math.min(...this.lands.flatMap(q => q.top ? q.top.filter(p => p[0] > a - 34 && p[0] < b + 34).map(p => p[1]) : [])) - 20;
    return [[u(b), u(-low)], [u(a), u(-low)]];
  }
  under(a, b, h) {
    const x0 = a * T, x1 = b * T, y = -h * T + 30, below = pts => pts.some(p => p[1] > y) && Math.max(...pts.map(p => p[0])) > x0 && Math.min(...pts.map(p => p[0])) < x1;
    return this.lands.some(l => l.pts && below(l.pts)) || this.ledges.some(l => below(l.pts)) || this.things.some(t => t.type !== 'note' && t.x > x0 && t.x < x1 && t.y > y + 120);
  }
}
Object.assign(Build.prototype, bricks);

// Брюхо летающего острова: справа налево, у краёв тонко
function belly({ top, thick }) {
  const [a, ah] = top[0], [b, bh] = top.at(-1), out = [];
  for (let i = 0; i <= 8; i++) {
    const s = i / 8, c = b + (a - b) * s, h = bh + (ah - bh) * s, low = Math.min(h, ...top.filter(p => Math.abs(p[0] - c) < 1.5).map(p => p[1]));
    out.push(pt([c, low - Math.max(.55, thick * (1 - Math.abs(2 * s - 1) ** 2.4))]));
  }
  return out;
}
const clean = pts => pts.filter((p, i) => { const q = pts[(i + 1) % pts.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > .5; });
// Плавная линия через точки, слева направо не ломается
function spline(p) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(3, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) * 1.2));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(p.at(-1)); return out;
}
