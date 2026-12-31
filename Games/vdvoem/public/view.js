// Картинка: площадка и деды. Один человек: весь экран его. Двое: экран пополам, мир рисуется два раза, каждый своей камерой. Где камера, решает eye.js, кому какая половина, решает main.js.
import * as T from './lib/three.js';
import { floorUnder, nearby, roofOver, wallAhead } from './sim.js';
import { BACK, makeStage } from './stage.js';
import { placeOf } from './places.js';
import { makeProps } from './props.js';
import { makeHell } from './hell.js';
import { makeAir, makeCarry } from './air.js';
import { makeSoul } from './soul.js';
import { makeDed } from './dedy.js';
import { makeSense } from './body.js';
import { makeAnim as sedoy } from './anim-sedoy.js';
import { makeAnim as borodatyy } from './anim-borodatyy.js';
import { makeChihView, makePero } from './chih-vid.js';
import { makeToothView } from './zub-vid.js';
import { makeUdarView } from './udar-vid.js';
import { makePryzhokView } from './pryzhok-vid.js';
import { makeTapay } from './tapay.js';
import { makePointsView } from './tochki-vid.js';
import { makeGlassView } from './steklo-vid.js';
import { makeAlive } from './zhivoe-vid.js';
import { makePlyonki } from './plyonka-scena.js';
import { makeSharp } from './sharp.js';
import { FOKUS, makeFokus } from './fokus.js';
import { farMan } from './dal.js';
import { drawTip, warmTips } from './podskazki.js';

const TALL = 1.2; // рост деда
const ROWS = { vorot: [[2, 'крути пальцем'], [1, 'спрыгнуть']], kachalka: [[-1, 'качай вниз'], [1, 'спрыгнуть']] }; // за что взялся и что теперь делает палец: 2 по кругу, 1 вверх, -1 вниз, 0 тап

export function makeView(canvas, paper, level, { shadows = true } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true }), scene = new T.Scene(), c = paper.getContext('2d'), stage = makeStage(scene, renderer, level, { shadows });
  // Шейдеры отдаём видеокарте заранее, сначала мир, в конце всё остальное: она собирает их параллельно, пока мы строим дальше и пока едут звуки и карта света. light сначала надевает на материалы свет (svet.js), без него собрались бы не те
  const lens = new T.PerspectiveCamera(), [x0, y0, z0] = (level.places ?? [level])[0].start[0], ahead = () => { stage.light(x0, y0, z0, 9, 0, false); renderer.compile(scene, lens); }; ahead();
  const show = level.things ? makeProps(scene, level.things, level) : null, hell = makeHell(scene, level), carry = makeCarry(renderer), toys = makePointsView(scene, level), glass = level.things?.glass.length ? makeGlassView(scene, level) : null, alive = makeAlive(scene, level), mechs = level.mechs?.views(() => { const g = new T.Group(); scene.add(g); return g; }, { scene, level, sun: stage.sun, sky: stage.sky, lamps: stage.lamps }); makePlyonki(scene, level);
  // Половина экрана: своя камера, свой воздух и свои эффекты, ведь прицел, размытие и встряска у каждого свои. Всё, что эффекты ставят в мир, лежит в home, и пока рисуют чужую половину, его не видно. worn: что они надели на самих дедов
  // Кто играет один, пользуется только первой. Вторая появляется вместе со вторым человеком
  const panes = [], makePane = () => { const camera = new T.PerspectiveCamera(46, 1, .5, 420), home = new T.Group(), air = makeAir(renderer, panes[0]?.air), tapay = makeTapay(home, camera, level, air); scene.add(home); return { camera, home, air, tapay, tricks: [makeUdarView(home, camera, level, air), makePryzhokView(home, camera, level, air), makeToothView(home, camera, level, air), tapay, makeChihView(home, camera, level, air)], worn: [], glow: 0, under: 0, hush: 1 }; };
  panes.push(makePane()); const mist = { scene: new T.Group(), uniforms: panes[0].air.uniforms, want: false }; // воздух вокруг погибшего один на обе половины: какую рисуем, в той он и лежит
  const heroes = level.start.map(() => null), make = kind => {
    const ded = makeDed(kind, .3, { rig: true }); if (kind === 1) makePero(ded); const step = ded.userData.bones ? [sedoy, borodatyy][kind](ded) : null, lean = new T.Group(), body = new T.Group(); lean.add(ded); body.add(lean); ded.scale.setScalar(TALL / 12);
    const shade = new T.Mesh(new T.CircleGeometry(.5, 32), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .26, depthWrite: false })), ring = new T.Mesh(new T.RingGeometry(.5, .6, 40), new T.MeshBasicMaterial({ transparent: true, opacity: .95, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2; ring.position.z = .004; shade.add(ring); scene.add(body, shade); const v = { ded, step, sense: makeSense(), body, lean, shade, ring, low: 0, squash: 0, soul: makeSoul(scene, mist, ded), life: 'here', under: 0, plain: true }; farMan(ded, TALL / 12, () => v.plain); return v; // кольцо цвета игрока: где кто и куда приземлится
  };

  // Целится, бьёт вниз, погиб: размытия вдали нет, и цель, и эффекты видны как были (fokus.js)
  const blur = makeFokus(renderer), busy = p => p.cross || p.hero.dead || p.hero.slam || p.hero.chih || p.hero.tooth;
  const spot = new T.Vector3(), sharp = makeSharp(); let before = 0, size = '', count = 1, parted = 9, begun = false, tipped = false;
  // Дед и его тень: где стоит, как повёрнут, что делает. Раз в кадр, сколько бы раз его потом ни рисовали
  function move({ hero: o, color, events = [], lag = 0 }, i, eye, dt, px) {
    const v = heroes[i] ??= make(o.kind), near = v.near = nearby(level, o, 2, v.near), under = v.under = floorUnder(near, o); v.ring.material.color.set(color); if (events.includes('die')) hell.strike(o.dead?.from.x ?? o.x, o.dead?.from.z ?? o.z);
    v.plain = !!o.ground && !o.dead && !o.slam && !o.chih && !o.tooth && !(o.vy > 1); v.life = v.soul(o, v.body, eye, dt, px, lag); if (v.life === 'still') return; // погиб: застыл, потом рассыпался (soul.js)
    // Движения костей в anim-*.js. Пока их нет, дед тянется в прыжке и приседает от удара: так видно, что жест сработал
    v.low += ((o.low ? 1 : 0) - v.low) * .4; if (o.ground && !v.was) v.squash = o.y < v.top - 3 ? 1 : .6; v.was = o.ground; v.top = o.ground ? o.y : Math.max(v.top ?? o.y, o.y); v.squash *= .8;
    const high = 1 - v.low * .45 - v.squash * .22 + (o.ground ? 0 : Math.min(.12, Math.abs(o.vy) * .006)); if (o.on?.thing.kin && v.y != null) v.y += o.on.vy * dt; v.y = !o.seat && o.ground && Math.abs(o.y - (v.y ?? o.y)) < .5 ? (v.y ?? o.y) + (o.y - (v.y ?? o.y)) * .35 : o.y; v.body.position.set(o.x, v.y, -o.z); // по ступенькам плавно
    const to = Math.atan2(o.fx, -o.fz); let turn = to - (v.turn ?? to); turn -= Math.round(turn / 6.2832) * 6.2832; v.turn = (v.turn ?? to) + turn * (o.seat?.t > .2 ? 1 : .4); v.body.rotation.y = v.turn; v.lean.rotation.x = -(o.seat?.d.lean?.(o.seat.i) ?? 0); if (v.step) { const s = v.sense(o, under, v.turn, events, dt, Math.min(roofOver(near, o), o.low && level.things?.lid(o) || Infinity), wallAhead(near, o), level.things?.handy(o), level.tooth, !!v.step.seat); try { v.step(s, dt); } catch (e) { console.error('движения деда:', e); v.step = null; } } else v.body.scale.set(1 + (1 - high) * .4, high, 1 + (1 - high) * .4);
    v.shade.position.set(o.x, under + .07 + i * .01, -o.z);
  }
  // people: [{ hero, color, label, events, lag, tilt, cross }] по местам. lag: на сколько секунд звук отстаёт от картинки, tilt: есть ли датчик наклона, cross: точка под прицелом чиха (aim.js), let: сколько секунд зуб уже держится, пока человек не научился им пользоваться
  // views: [{ hero, eye, box }], по одному на человека, слева направо. box: его часть экрана в долях. Сюда же кладём camera. Можно дать просто камеру: тогда весь экран её
  // title: { text, age }, название уровня и сколько секунд назад его показали
  level.start.forEach((_, i) => { heroes[i] = make(i); }); ahead();
  draw.sharp = sharp.list; draw.ready = stage.ready; draw.warm = stage.warm; draw.made = q => { const { programs, memory } = renderer.info; q[0] = programs.length; q[1] = memory.textures; q[2] = memory.geometries; }; return draw; function draw(people, views, dt = 0, title = null) {
    if (!Array.isArray(views)) views = [{ hero: (people.find(p => !p.bot) ?? people[0]).hero, eye: views, box: [0, 0, 1, 1] }];
    const k = devicePixelRatio, w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k)), rem = Math.min(w / 192, h / 108), two = views.length > 1;
    if (paper.width !== w || paper.height !== h) { paper.width = w; paper.height = h; }
    const t = performance.now(), gap = t - before; before = t; // не успевает рисовать: картинка становится чуть мягче (sharp.js)
    const q = Math.min(1, 1440 / h) * sharp(placeOf(level, views[0].hero).name, gap), now = [Math.round(w * q), Math.round(h * q)]; if (now.join() !== size) { size = now.join(); renderer.setPixelRatio(1); renderer.setSize(...now, false); }
    if (count !== views.length) { count = views.length; parted = 0; } else parted += dt;

    /* мир: сначала правая половина, потом левая */
    const [W, H] = now, half = W >> 1, focus = eye => H / (2 * Math.tan(eye.fov * Math.PI / 360)), mine = (view, p) => !two || p.hero === view.hero; let fresh = true; mist.want = false;
    for (const i of two ? [1, 0] : [0]) {
      const view = views[i], { eye, hero: man } = view, pane = panes[i] ??= makePane(), { camera, air } = pane, px = focus(eye); view.camera = camera; hell.step(fresh ? dt : 0, px);
      if (fresh) { const here = placeOf(level, man); people.forEach((p, n) => move(p, n, eye, dt, px)); show?.(here); stage.live?.(here, dt, people); glass?.(here, dt); toys(here, people.filter(p => !p.bot).map(p => { const at = level.points?.near(p.hero); return at && { ...at, color: p.color }; }).filter(Boolean), dt); alive(here, people, dt, heroes.map(v => v?.ded)); mechs?.(here, dt, people.map((p, n) => ({ ...p, ded: heroes[n].ded, body: heroes[n].body, shade: heroes[n].shade }))); } else { mist.want = false; people.forEach((p, n) => heroes[n].soul(p.hero, heroes[n].body, eye, 0, px, p.lag ?? 0)); } fresh = false; // привидение повёрнуто к камере, а камеры две
      people.forEach(({ hero: o }, n) => { const v = heroes[n], hid = eye.hides(o); v.body.visible = v.life !== 'away' && !hid; v.shade.visible = v.under > -Infinity && v.life === 'here' && !hid; });
      const [x, y, z] = eye.place, [tx, ty, tz] = eye.target; camera.fov = eye.fov; camera.near = eye.close; camera.aspect = two ? half / H : w / h; camera.position.set(x, y, -z); camera.lookAt(tx, ty, -tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      pane.under = stage.light(man.x, man.y + .5, man.z, eye.tube ? 11 : eye.far, dt, roofOver(heroes[people.findIndex(p => p.hero === man)]?.near ?? level, man, 0) < man.y + 5, pane);
      mechs?.half(placeOf(level, man), man, camera); // своя механика карты (mehaniki.js) может показать половинам разное
      for (const q of panes) { q.home.visible = q === pane; if (q !== pane) for (const m of q.worn) m.visible = false; } if (mist.scene.parent !== air.scene) air.scene.add(mist.scene); if (mist.want) air.want = true;
      // mine: этот дед хозяин половины. Прицел, размытие скорости и слово «ТАПАЙ!» только у него, а искры, пыль и нитка видны в обеих
      const list = people.map((p, n) => ({ hero: p.hero, ded: heroes[n].ded, bot: p.bot, color: p.color, tilt: p.tilt, cross: mine(view, p) ? p.cross ?? null : null, events: p.events ?? [], mine: mine(view, p) })), had = heroes.map(v => v.ded.children.length);
      for (const trick of pane.tricks) trick(trick === pane.tapay ? list.map(p => p.mine ? p : null) : list, dt); // зуб, слово «ТАПАЙ!» у погибшего и чих. Чих последний: он закрывает общий удар по экрану
      heroes.forEach((v, n) => { if (v.ded.children.length > had[n]) pane.worn.push(...v.ded.children.slice(had[n])); });
      // Эффекты считают точки экрана от левого нижнего угла. Поэтому правую половину с эффектами рисуем в нём, а потом переносим на место
      const away = two && i === 1, corner = away && air.want, put = x => { renderer.setViewport(x, 0, half, H); renderer.setScissor(x, 0, half, H); renderer.setScissorTest(true); }; if (two) put(away && !corner ? W - half : 0); else { renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H); }
      if (!begun) { begun = true; renderer.compile(scene, camera); } // самый первый кадр: то, что появилось после сборки. Иначе при первом рисовании ждали бы каждый шейдер по очереди
      renderer.render(scene, camera); blur(camera, Math.hypot(x - man.x, y - man.y, z - man.z), pane, FOKUS.places.has(placeOf(level, man).name) && !air.want && !people.some(p => mine(view, p) && !p.bot && busy(p)), dt); air.draw(camera, two ? half : 0, H); if (corner) carry(half, H, () => put(W - half));
    }

    /* слова поверх, всегда одного размера */
    if (!tipped) { tipped = true; warmTips(c, { w, h, rem, color: '#ffd36b', back: BACK, calm: true }); }
    c.clearRect(0, 0, w, h); c.lineJoin = 'round'; c.textAlign = 'center';
    views.forEach((view, i) => {
      const [x, , wide] = view.box; if (two) { c.save(); c.beginPath(); c.rect(x * w, 0, wide * w, h); c.clip(); c.translate(x * w, 0); }
      label(people, view, panes[i], p => mine(view, p), wide * w, h, rem, dt); if (two) c.restore();
    });
    if (two) { // черта посередине, заметная: в торте и у стены обе половины одного цвета. А первые секунды на каждой половине написано, чья она
      c.globalAlpha = 1; c.fillStyle = BACK; c.fillRect(w / 2 - rem * .6, 0, rem * 1.2, h);
      if (parted < 3.2) for (const { hero, box: [x, , wide] } of views) { const p = people.find(p => p.hero === hero); if (p.tip) continue; c.globalAlpha = Math.min(1, (3.2 - parted) * 2.5); words(p.label, (x + wide / 2) * w, h - 7 * rem, `800 ${5 * rem}px Unbounded`, p.color, rem); }
    }
    if (title?.age < 2.6) { const X = w / 2, Y = 15 * rem, font = c.font = `800 ${6.4 * rem}px Unbounded`, side = c.measureText(title.text).width / 2 + 6 * rem; c.globalAlpha = Math.min(1, (2.6 - title.age) * 2.5); words(title.text, X, Y, font, '#f4f1ea', rem); c.lineCap = 'round'; for (const s of [-1, 1]) for (const [color, line] of [[BACK, 2], ['#f4f1ea', 1.05]]) { c.strokeStyle = color; c.lineWidth = line * rem; c.beginPath(); c.moveTo(X + s * side, Y - 4.4 * rem); c.lineTo(X + s * (side + 2.2 * rem), Y - 2.2 * rem); c.lineTo(X + s * side, Y); c.stroke(); } }
    mechs?.words(placeOf(level, views[0].hero), c, { w, h, rem, two }); // своя механика карты (mehaniki.js) поверх всего: итог комнаты
    c.globalAlpha = 1;
  };

  function words(text, x, y, font, color, rem) { c.font = font; c.strokeStyle = BACK; c.lineWidth = rem * .8; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); }
  // Подписи одной половины. w, h: её размер, own: чей дед здесь хозяин, rem: одна сотая с лишним высоты экрана, на обеих половинах та же
  function label(people, { eye, hero: man }, pane, own, w, h, rem, dt) {
    const { camera, tapay, under } = pane, here = placeOf(level, man), at = (px, py, pz) => { spot.set(px, py, -pz).project(camera); return [(spot.x + 1) / 2 * w, (1 - spot.y) / 2 * h]; };
    // Зуб держится: у ног деда написано, что с ним делать. Кружок: тап, стрелка качается туда, куда смахнуть
    const letGo = p => {
      const o = p.hero, [px, py] = at(o.x, o.y, o.z); if (spot.z > 1) return; const rows = o.seat ? ROWS[o.seat.d.kind] : o.hang ? o.tooth?.target?.hook?.short ? [[0, 'отпустить']] : [[0, 'отпустить'], [-1, 'подтянуться']] : [[0, 'забрать зуб'], [-1, 'тянуть к себе']], font = c.font = `800 ${2.9 * rem}px Unbounded`, wide = Math.max(...rows.map(r => c.measureText(r[1]).width)), bob = globalThis.Pult?.settings?.calm ? 0 : Math.max(0, Math.sin(p.let * 5)) * .7 * rem;
      const mate = o.seat?.d.spots[1 - o.seat.i], [mx, my] = mate ? at(mate.x, mate.y, mate.z) : [0, 0], aside = mate && my > py + 2 * rem; // место напарника ближе к камере: слова сбоку от деда, а не поверх напарника
      const x = aside ? mx < px ? Math.min(w - wide - 2 * rem, px + 11.5 * rem) : Math.max(8 * rem, px - wide - 7.5 * rem) : Math.min(w - wide - 8 * rem, Math.max(8 * rem, px - (wide - 5 * rem) / 2)), y = aside ? py - 1.6 * rem : Math.min(py + 5.6 * rem, h - 11 * rem); c.globalAlpha = Math.min(1, (p.let - .7) * 6); c.textAlign = 'left'; c.lineCap = 'round';
      rows.forEach(([up, text], i) => { const Y = y + i * 5.4 * rem, a = Y - rem - up * bob, X = x - 4 * rem, r = 1.8 * rem; for (const [color, line] of [[BACK, 2], [p.color, 1.05]]) { c.strokeStyle = c.fillStyle = color; c.lineWidth = line * rem; c.beginPath(); if (up === 2) { const q = p.let * 5, R = 1.75 * rem; c.arc(X, Y - rem, R, q, q + 4.9); c.moveTo(X + Math.cos(q + 5.5) * R * 1.0, Y - rem + Math.sin(q + 5.5) * R); c.lineTo(X + Math.cos(q + 4.9) * R * 1.45, Y - rem + Math.sin(q + 4.9) * R * 1.45); c.moveTo(X + Math.cos(q + 5.5) * R * 1.0, Y - rem + Math.sin(q + 5.5) * R); c.lineTo(X + Math.cos(q + 4.9) * R * .5, Y - rem + Math.sin(q + 4.9) * R * .5); c.stroke(); continue; } if (!up) { c.arc(X, Y - rem, (1.95 - bob / rem * .4) * rem, 0, 7); c.stroke(); c.beginPath(); c.arc(X, Y - rem, (line > 1.5 ? .4 : .95) * rem, 0, 7); c.fill(); continue; } c.moveTo(X, a + up * r); c.lineTo(X, a - up * r); c.moveTo(X - r * .85, a - up * r * .15); c.lineTo(X, a - up * r); c.lineTo(X + r * .85, a - up * r * .15); c.stroke(); } words(text, x, Y, font, '#f4f1ea', rem); }); c.textAlign = 'center';
    };
    // Цифры видно рядом, названия мест всегда: место за кадром подписано у того края, в какую сторону до него бежать. В туннеле подписей нет: сквозь стены не видно ничего
    const cross = people.filter(p => p.cross && own(p)).map(p => p.cross); pane.hush += ((cross.length || people.some(p => !p.bot && own(p) && p.hero.tooth?.state === 'aim') ? 0 : 1) - pane.hush) * (1 - Math.exp(-dt * 12)); // целится чихом или зубом: названий мест нет, на экране один прицел
    const { x: hx, z: hz } = man, placed = tapay.boxes(w, h).concat(cross.flatMap(q => { const [px, py] = q.mid ? [w / 2, h / 2] : at(q.x, q.y, q.z); return [-.16, -.08, 0, .08, .16, .24].map(k => [px, py + k * h, .17 * h]); })), far = q => Math.hypot(q.x - hx, q.z - hz);
    let away = 0; for (const q of level.signs.filter(q => !q.place || q.place === here.name).sort((a, b) => (b.hot | 0) - (a.hot | 0) || far(a) - far(b))) { // hot: здесь есть за что взяться, такое место видно первым, а новое (hot: 2) ещё раньше
      const d = far(q), big = !q.near && /[А-Яа-я]/.test(q.text); if (!big && (d > (q.near ?? 26) || q.y < man.y - 12) || d < (q.far ?? 0)) continue; /* далеко внизу: со стола подписей на полу не видно, они просвечивали бы сквозь него */ let [px, py] = at(q.x, q.y, q.z); const seen = spot.z < 1 && px > 14 * rem && px < w - 14 * rem && py > 7 * rem && py < h - 5 * rem; if (!seen && !big) continue;
      if (!seen && ++away > (w < h * 1.2 ? 4 : 99)) continue; // на половине экрана у края только ближние места
      if (!seen) { const s = Math.sin(eye.yaw), k = Math.cos(eye.yaw), dx = q.x - hx, dz = q.z - hz, rx = dx * k - dz * s, ry = dx * s + dz * k, out = Math.max(Math.abs(rx) / (w / 2 - 15 * rem), Math.abs(ry) / (h / 2 - 8 * rem)) || 1; px = w / 2 + rx / out; py = h / 2 - ry / out + 1.5 * rem; }
      // Ближняя подпись важнее: дальняя на неё не ложится
      const font = c.font = `800 ${(seen ? 3.4 : 2.6) * rem}px Unbounded`, half = c.measureText(q.text).width / 2 + rem; if (placed.some(([x, y, s]) => Math.abs(x - px) < half + s && Math.abs(y - py) < 4.6 * rem)) continue; placed.push([px, py, half]);
      c.globalAlpha = (seen || q.hot ? .9 : .5) * (1 - under) * pane.hush; words(q.text, px, py, font, q.hot ? '#ffd36b' : '#f4f1ea', rem);
    }
    // Имя мешает прицелу: своё, пока целится, и напарника, когда он в прицеле
    const aims = people.filter(p => !p.bot && own(p) && p.hero.tooth?.state === 'aim').map(p => p.hero.tooth.aim?.o), inside = (x, y) => cross.some(q => { const [a, b] = q.mid ? [w / 2, h / 2] : at(q.x, q.y, q.z); return Math.hypot(a - x, b - y) < .14 * h; });
    // Дед у самого плеча заслонил напарника: чужое имя у него на спине только путает
    const backs = people.filter(p => !p.bot && !p.hero.dead).map(({ hero: o }) => { const [, low] = at(o.x, o.y, o.z), [x, top] = at(o.x, o.y + (o.low ? 1 : TALL), o.z); return { o, x, top, low, z: spot.z, tall: low - top }; }).filter(q => q.z < 1 && q.tall > .3 * h);
    for (const p of people) {
      const o = p.hero, [px, py] = at(o.x, o.y + (o.low ? 1.15 : TALL + .25), o.z), { z } = spot; if (backs.some(q => q.o !== o && q.z < z && Math.abs(px - q.x) < q.tall * .36 && py > q.top - rem && py < q.low)) continue; if (z > 1 || o.held?.by?.unnamed || aims.includes(o) || !(p.cross && own(p)) && inside(px, py) || o.dead || own(p) && (p.cross?.mid || !p.bot && (o.tooth?.state === 'out' || o.tooth?.state === 'aim'))) continue; c.globalAlpha = 1 - under; words(p.label, px, py, `700 ${2.8 * rem}px "Golos Text"`, p.color, rem);
    }
    for (const p of people) if (p.let > .7 && own(p)) letGo(p);
    for (const p of people) if (p.tip && own(p) && !p.bot) drawTip(c, p.tip, { w, h, rem, color: p.color, back: BACK, calm: !!globalThis.Pult?.settings?.calm }); // какой жест здесь нужен
    // Рядом точка, за которую можно взяться: над ней написано, что делать
    const near = !under || under < .5 ? level.points?.near(man) : null; if (near && people.some(p => !p.bot && p.hero === man)) { const q = near.d.bar(near.i), [px, py] = at(q.x, q.y + .95, q.z), me = people.find(p => p.hero === man); if (spot.z < 1) { c.globalAlpha = 1; words('Тапни', px, py, `800 ${3.8 * rem}px Unbounded`, me.color, rem); } }
  }
}
