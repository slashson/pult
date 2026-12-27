// Общий экран: ставит карты по местам, ведёт камеру и свет, показывает события партии. Тайну узнаёт только из события flip.
import { H, T, W, face, studio } from './card.js';
import { Actor, COUNT, DECK, HAND, Q, SPY, V, WALL, places, whirl } from './deck.js';
import { linear, world } from './world.js';
import { lens, pipeline } from './post.js';

const ease = (dt, half) => 1 - 2 ** (-dt / half), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), GOLD = '#ffc861', RED = '#ff3b2f', GREEN = '#69e08a';
// Откуда смотрим: камера, куда, угол
const SHOTS = {
  wide: { p: [0, 2.55, 9.2], l: [0, 2.3, 0], fov: 32 }, deck: { p: [0, 2.35, 4.9], l: [0, .62, .25], fov: 34 }, lobby: { p: [0, 1.75, 4.6], l: [0, .72, .2], fov: 34 }, deal: { p: [0, 3.5, 6.4], l: [0, .75, .1], fov: 34 }, look: { p: [0, 2.05, 5.9], l: [0, 1.0, .25], fov: 34 }, hero: { p: [0, 2.5, 8.5], l: [0, 2.32, 0], fov: 32 },
};

export async function stage(canvas, game, hud, sound) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(32, 16 / 9, .1, 60), post = pipeline(renderer), set = world(renderer, scene); scene.environment = studio(renderer);
  const cards = Array.from({ length: COUNT }, (_, i) => new Actor(i)), order = game.seats.map(s => s.id), hand = id => cards[HAND + order.indexOf(id)]; for (const c of cards) scene.add(c.mesh);
  let time = 0, calm = !!Pult.settings.calm;

  /* ---------- лица карт: на раунд двенадцать мест и шпион ---------- */
  const books = new Map(); // раунд → { list: лица мест, spy }
  function book(round) {
    const { list, paint } = game.plan[round - 1]; if (!books.has(round)) books.set(round, { list: [], spy: null, ready: (async () => { const b = { list: [], spy: await face('spy', paint, 640) }; for (const id of list) b.list.push(await face(id, paint, 512)); return b; })() }); // по одной: чтобы кадры не дёргались
    return books.get(round);
  }
  const wear = b => { cards.forEach((c, i) => c.card.wear(i === SPY ? b.spy : b.list[i % WALL])); };
  async function open(round) { const b = Object.assign(book(round), await book(round).ready); for (const f of [b.spy, ...b.list]) { renderer.initTexture(f.frame); renderer.initTexture(f.art); } return b; }

  /* ---------- камера ---------- */
  const eye = { p: V(...SHOTS.lobby.p), l: V(...SHOTS.lobby.l), fov: 34 }, look = new T.PerspectiveCamera(); let shot = 'lobby', slow = .45, shake = 0;
  const wideEnough = fov => camera.aspect >= 16 / 9 ? fov : 2 * Math.atan(Math.tan(fov * Math.PI / 360) * 16 / 9 / camera.aspect) * 180 / Math.PI; // узкий экран: по бокам видно столько же
  const go = (name, half = .45) => { shot = name; slow = half; };
  // Точка на экране (от −1 до 1) на расстоянии dist от камеры, лицом к ней
  function spot(name, x, y, dist, more) {
    const s = SHOTS[name]; look.position.set(...s.p); look.up.set(0, 1, 0); look.lookAt(...s.l); look.fov = wideEnough(s.fov); look.aspect = camera.aspect; look.updateProjectionMatrix(); look.updateMatrixWorld();
    const h = Math.tan(look.fov * Math.PI / 360) * dist, p = V(x * h * look.aspect, y * h, -dist).applyMatrix4(look.matrixWorld); return { p, b: look.quaternion.clone(), f: 0, ...more };
  }
  const sway = (pose, i = 0, k = 1) => t => ({ ...pose, p: pose.p.clone().add(V(0, Math.sin(t * 1.1 + i * 1.9) * .03 * k, 0)), b: pose.b.clone().multiply(Q(Math.sin(t * .8 + i) * .05 * k, Math.sin(t * .65 + i * 2.3) * .13 * k, Math.sin(t * .5 + i) * .015 * k)) });
  const closed = pose => t => ({ ...pose(t), f: Math.PI });
  const slot = id => hud.at(id); // где на экране табличка игрока, от −1 до 1
  const row = id => { const n = game.seats.length, s = clamp(9.4 / n / 1.18, .82, 1.32); return sway(spot('wide', slot(id) * .985, -.1, 9, { s, f: Math.PI }), order.indexOf(id), .7); };
  const far = id => closed(sway(spot('hero', slot(id) * .94, .1, 11, { s: clamp(9.4 / game.seats.length / 1.18, .82, 1.2) }), order.indexOf(id), .7)); // отошли в тень
  const hero = (x = 0, s = 1, y = -.03) => sway(spot('hero', x, y, 5.1, { s }), x * 3, .8);

  /* ---------- фишки голосов ---------- */
  const chips = new Map(game.seats.map(({ id, player }) => {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = cv.height = 160; c.fillStyle = player.color; c.fillRect(0, 0, 160, 160); c.strokeStyle = 'rgba(7,8,11,.85)'; c.lineWidth = 9; c.setLineDash([18, 14]); c.beginPath(); c.arc(80, 80, 66, 0, 7); c.stroke(); c.setLineDash([]); c.fillStyle = '#07080b'; c.font = '800 84px Unbounded'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(player.number, 80, 85);
    const map = new T.CanvasTexture(cv); map.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.CylinderGeometry(.2, .2, .045, 40).rotateY(Math.PI / 2), [new T.MeshStandardMaterial({ color: player.color, roughness: .4 }), new T.MeshStandardMaterial({ map, roughness: .45 }), new T.MeshStandardMaterial({ map, roughness: .45 })]); m.visible = false; m.castShadow = true; scene.add(m); return [id, { m, k: 2 }];
  }));
  function throwChip(from, to, n, wait) { const c = chips.get(from), a = spot('wide', slot(from), -.72, 7.6), end = row(to)(0); end.p.add(V((n % 3 - 1) * .2, -.5 * end.s - Math.floor(n / 3) * .19, .22 + n * .03)); Object.assign(c, { k: -wait / .6, a: a.p, b: end.p, q: end.b, gone: 0 }); }
  function moveChips(dt) {
    for (const c of chips.values()) { if (c.k >= 2) { c.m.visible = false; continue; } const was = c.k; c.k = Math.min(1, c.k + dt / .6); if (c.gone) { c.gone += dt; c.fall = (c.fall ?? 0) - dt * 9; c.m.position.y += c.fall * dt; if (c.gone > 1) c.k = 2; continue; } c.m.visible = c.k > 0; if (c.k <= 0) continue;
      const e = 1 - (1 - c.k) ** 3; c.m.position.lerpVectors(c.a, c.b, e); c.m.position.y += Math.sin(Math.PI * e) * .7; c.m.position.z += Math.sin(Math.PI * e) * .8; c.m.quaternion.copy(c.q).multiply(Q(Math.PI / 2 + (1 - e) * 9, 0, 0)); if (was < 1 && c.k >= 1) { sound?.play('chip'); set.burst(c.m.position, 6, { size: .03, speed: 1.4 }); } }
  }
  const dropChips = () => { for (const c of chips.values()) if (c.k < 2) { c.gone = .001; c.fall = 1.5 + Math.random(); } };

  /* ---------- пустые места на столе: сюда вернутся карты ---------- */
  const edge = (() => { const p = [], r = .075, a = W / 2 - r, b = H / 2 - r; for (const [x, y, from] of [[a, b, 0], [-a, b, 1], [-a, -b, 2], [a, -b, 3]]) for (let i = 0; i <= 6; i++) { const t = (from + i / 6) * Math.PI / 2; p.push(V(x + Math.cos(t) * r, y + Math.sin(t) * r, 0)); } p.push(p[0].clone()); return new T.TubeGeometry(new T.CatmullRomCurve3(p, true, 'catmullrom', .1), 160, .009, 6, true); })();
  const wells = new Map(game.seats.map(({ id, player }) => { const m = new T.Mesh(edge, new T.MeshBasicMaterial({ color: linear(player.color), transparent: true, opacity: 0, depthWrite: false })); m.visible = false; scene.add(m); return [id, m]; }));
  function showWells(dt) { for (const [id, m] of wells) { const h = game.hands.get(id), on = game.phase === 'give' && h && !h.given, a = m.material.opacity += ((on ? .5 + .3 * Math.sin(time * 5 - order.indexOf(id) * .7) : 0) - m.material.opacity) * ease(dt, .09); m.visible = a > .01; if (!m.visible) continue; const p = row(id)(time); m.position.copy(p.p); m.quaternion.copy(p.b); m.scale.setScalar(p.s); } }

  /* ---------- расписание внутри части партии ---------- */
  let cues = []; const cue = (wait, fn) => cues.push({ at: time + wait, fn });
  let beam = .1, mood = 0, flash = 0, dark = 0, last = null, aimed = null;

  const thud = (power = 1) => { set.shock(); shake = calm ? 0 : .8 * power; sound?.play('thud'); set.burst(V(0, .3, DECK.z), calm ? 10 : 46, { colors: [0xffcf6a, 0xffe9b0], speed: 4.2, up: 1.6, size: .035, long: 2.4 }); };
  // Все карты слетаются в колоду
  function gather(wait = 0, step = .012, t = .55) { cards.forEach((c, i) => { c.rank = i; c.glow(null); c.shake = 0; c.mesh.visible = true; c.go(places.stack(i), { t, wait: wait + i * step, ease: 'slam', arc: .5, kick: .5, turns: i % 2 ? 1 : 0 }); }); cue(wait + COUNT * step + t - .02, () => thud()); }
  // Колоду делят пополам и вкладывают карту через карту
  function riffle(wait = 0) {
    cue(wait, () => sound?.play('riffle')); const half = Math.ceil(COUNT / 2);
    for (const c of cards) { const left = c.rank < half, r = left ? c.rank : c.rank - half, rank = Math.min(COUNT - 1, left ? r * 2 : r * 2 + 1); c.go(places.half(r, left ? -1 : 1), { t: .24, wait }).then(places.stack(rank), { t: .2, wait: .03 + rank * .0095, arc: .34, kick: left ? .9 : -.9, ease: 'soft' }); c.rank = rank; }
  }
  const storm = (step = .02, t = 1, list = cards) => list.forEach((c, n) => { c.mesh.visible = true; c.glow(null); c.shake = 0; c.go(places.whirl(c.i), { t, wait: n * step, arc: .7, kick: .9, ease: 'soft' }); });
  const wall = (step = .06, big = false, o) => { for (let k = 0; k < WALL; k++) { cards[k].mesh.visible = true; cards[k].glow(null).go(places.wall(k, big), { t: .85, wait: k * step, arc: .35, turns: 1, kick: .5, ...o }); } };

  /* ---------- части партии ---------- */
  const enter = {
    mix() {
      const first = game.round === 1, turn = open(game.round); set.dye(game.paint); whirl.wide = 0; whirl.goal = 0; go('wide', .5); aimed = null; mood = .3; beam = .12; dropChips(); sound?.play('whoosh');
      storm(first ? .02 : .01, first ? 1 : .9); cards.forEach((c, i) => cue(.45 + i * .012, () => c.card.paint(game.paint))); turn.then(b => { wear(b); for (const [r, old] of books) if (r < game.round) { for (const f of [old.spy, ...old.list]) f?.dispose(); books.delete(r); } });
      const show = first ? 2.2 : 1.4, hide = first ? 5.1 : 4;
      cue(show - .2, () => { whirl.goal = 1; }); cue(show, () => { wall(.06, true); sound?.play('spread'); }); cue(hide, () => { for (let k = 0; k < WALL; k++) cards[k].go(places.whirl(k), { t: .8, wait: k * .02, kick: .7, turns: 1 }); });
      if (first) { cue(hide, () => { whirl.goal = .7; cards[SPY].glow(RED, .5).go(hero(0, .92), { t: .95, turns: 1, arc: .3, kick: .6, ease: 'out' }); sound?.play('spy'); mood = 1; dark = .35; set.alarm('#e02a22'); }); cue(hide + 1.5, () => { cards[SPY].card.u.uSweep.value = .2; }); cue(hide + 1.75, () => { cards[SPY].glow(null).go(closed(hero(0, .92)), { t: .3 }); set.dye(game.paint); mood = .3; dark = 0; }); }
      const fall = first ? hide + 1.95 : hide + .15; cue(fall, () => { whirl.goal = 0; go('deck', .32); gather(0, .010, .55); sound?.play('suck'); }); const shuffle = fall + 1.18; cue(shuffle, () => riffle()); if (first) cue(shuffle + .98, () => riffle()); cue(game.until - game.since - .35, () => go('deal', .3));
    },
    deal() { go('deal', .3); beam = .2; },
    look() { go('look', .8); beam = .24; mood = .15; const c = cards[SPY]; c.go(t => ({ p: V(0, 1.36 + Math.sin(t * 1.2) * .04, DECK.z), b: Q(.1, Math.sin(t * .7) * .5, 0), f: Math.PI, s: .86 }), { t: 1, arc: .3 }); if (game.round < game.rounds) open(game.round + 1); },
    talk() { go('wide', .5); beam = .08; mood = 0; cards[SPY].go(places.stack(cards[SPY].rank), { t: .6 }); wall(.07); sound?.play('spread'); },
    vote() { go('wide', .5); mood = .8; dark = .3; for (let k = 0; k < WALL; k++) cards[k].go(places.whirl(k), { t: 1, wait: k * .02, kick: .6 }); for (const c of cards) if (c.i > SPY + game.seats.length) c.go(places.whirl(c.i), { t: 1.1, wait: c.wild * .3, kick: .6 }); whirl.goal = 1; cards[SPY].glow(RED, .4).go(t => ({ p: V(0, 2.12, 2.2), b: Q(Math.sin(t * .8) * .08, 0, Math.sin(t * .6) * .05), f: t * 1.5, s: 1.3 }), { t: 1, arc: .4, kick: .5 }); sound?.play('spy'); },
    give() { go('wide', .5); mood = .3; dark = .15; whirl.goal = 1; for (const c of cards) if (c.i < HAND || c.i > SPY + game.seats.length) { c.glow(null).go(places.stack(c.i), { t: .7, wait: c.wild * .35, arc: .4, kick: .5 }); c.rank = c.i; } },
    split() { go('wide', .5); votes(); cue(1.9, dropChips); },
    drum() { go('wide', .6); mood = .5; dark = .45; votes(); const c = hand(game.accused); cue(1.35, () => { dropChips(); go('hero', .5); c.glow(game.seats.find(s => s.id === game.accused).player.color, .35).go(closed(hero(0, 1)), { t: .7, ease: 'out', kick: .4 }); sound?.play('drum', 2.05); for (const s of game.seats) if (s.id !== game.accused) hand(s.id).glow(null).go(far(s.id), { t: .8 }); }); cue(2, () => { c.shake = .5; }); cue(2.7, () => { c.shake = 1.1; }); },
    shown() {}, unmask() {},
    guess() { go('wide', .5); mood = .2; dark = .1; const me = game.reveal.spy; for (const s of game.seats) if (s.id !== me) hand(s.id).go(places.stack(HAND + order.indexOf(s.id)), { t: .6, arc: .3 }); peek(me); wall(.04); },
    verdict() {
      const { place, guess, won, how, spy } = game.reveal, k = game.list.indexOf(place), g = guess === null ? -1 : game.list.indexOf(guess), pair = g >= 0 && g !== k, both = ['wrong', 'split'].includes(how), good = won === 'agents'; go('hero', .5); mood = good ? .3 : 1; dark = .25; beam = .16; if (!good) set.alarm('#d8261f');
      for (const s of game.seats) { const c = hand(s.id); if (s.id === spy && both) c.shake = 0, c.glow(RED, .35).go(hero(-.3, .92), { t: .8, ease: 'out' }); else if (s.id === spy && how !== 'fled') peek(spy); else c.go(places.stack(HAND + order.indexOf(s.id)), { t: .7, arc: .4, kick: .4 }); }
      for (let i = 0; i < WALL; i++) { const c = cards[i]; c.mesh.visible = true; if (i !== k && i !== g) c.glow(null).go(places.stack(i), { t: .7, wait: c.wild * .4, arc: .3, turns: 1, kick: .5 }); }
      if (pair) cards[g].glow(RED, .4).go(hero(-.3, .84), { t: .8, ease: 'out', kick: .4 }); cards[k].glow(good && !pair ? GOLD : pair ? GREEN : GOLD, .4).go(hero(pair || both ? .3 : 0, pair ? .96 : both ? .92 : 1.05), { t: .95, wait: .25, turns: 2, arc: .4, ease: 'out', kick: .5 }); sound?.play(good ? 'win' : 'lose');
      cue(.95, () => { flash = calm ? .15 : .6; lens.flare.value.set(good ? 0xffdf9a : 0xff5a40); const p = cards[k].pos, colors = good ? [0xffcf5a, 0xfff0c8, 0x52d6c8, 0xff6a5a] : [0xff4a35, 0x1a1016, 0xffb09a]; set.burst(p, calm ? 24 : 120, { colors, speed: 6, up: 2.4, size: .075, life: 3, gravity: 2.4, spread: .5, glow: 1.2 }); });
      if (good && !calm) for (const at of [1.6, 2.3, 3]) cue(at, () => set.burst(V((Math.random() - .5) * 8, 4.6, 1), 46, { colors: [0xffcf5a, 0xfff0c8, 0x52d6c8, 0xff6a5a], speed: 2.6, up: 0, size: .07, life: 3.4, gravity: 1.2, spread: 1.6, glow: 1.1 }));
    },
    finale() { go('wide', .5); mood = .2; dark = 0; dropChips(); set.dye(game.paint); whirl.goal = 0; storm(.008, .8); sound?.play('whoosh'); cue(1.35, () => { go('deck', .4); gather(0, .012, .6); sound?.play('suck'); }); },
  };
  function votes() { const n = new Map(); let i = 0; for (const [from, to] of game.votes) { const k = n.get(to) ?? 0; n.set(to, k + 1); throwChip(from, to, k, .15 + i++ * .1); } }
  // Пойманный шпион выглядывает из-за своей таблички
  function peek(id) { hand(id).glow(RED, .25).shake = 0; hand(id).go(sway(spot('hero', slot(id), -.52, 7, { s: .56 }), 1, .5), { t: .8, ease: 'out' }); }
  function boom(id, spy, wait) {
    cue(wait, () => { const p = hand(id).pos, c = hand(id); c.shake = 0; flash = calm ? .2 : 1; lens.flare.value.set(spy ? 0xff3a28 : 0xbfd4ff); shake = calm ? 0 : spy ? 1 : .5; set.burst(p, calm ? 20 : spy ? 110 : 50, { colors: spy ? [0xff3b2a, 0xffb35a, 0xffffff] : [0xdfe8ff, 0x9fb4e8], speed: spy ? 7 : 4, up: .6, size: .05, long: spy ? 3 : 1, life: 1.4, gravity: 1.4 }); sound?.play(spy ? 'caught' : 'clean'); if (spy) { mood = 1; set.alarm('#e02a22'); c.glow(RED, .5); } else c.glow(null); });
  }

  function event(e) {
    if (e.type === 'phase') { cues = []; for (const c of cards) c.shake = 0; enter[e.phase]?.(); }
    if (e.type === 'throw') { const c = hand(e.id), x = slot(e.id), color = game.seats.find(s => s.id === e.id).player.color; c.mesh.visible = true; c.card.wear(null); c.pos.copy(places.stack(COUNT).p); c.glow(color, .55).go(spot('deal', x * .84, -.02, 5.6, { f: Math.PI, bend: -.15 }), { t: .5, arc: .5, roll: -1, kick: .8, ease: 'out' }).then(spot('deal', x, -1.9, 4.5, { f: Math.PI, bend: .2 }), { t: .36, ease: 'in', done: c => { c.mesh.visible = false; } }); sound?.play('deal', order.indexOf(e.id)); }
    if (e.type === 'given') { const c = hand(e.id), color = game.seats.find(s => s.id === e.id).player.color, from = spot('wide', slot(e.id), -1.75, 6.6, { f: Math.PI }); c.queue = []; c.move = null; c.pos.copy(from.p); c.base.copy(from.b); c.flip = Math.PI; c.mesh.visible = true; c.card.wear(null); c.glow(color, .5).go(row(e.id), { t: .95, roll: 1, arc: .55, kick: -.9, ease: 'out' }); cue(.9, () => c.glow(color, .12)); sound?.play('deal', order.indexOf(e.id)); set.burst(from.p, 12, { colors: [color], up: 3, speed: 1.6, size: .035 }); }
    if (e.type === 'flip') {
      const c = hand(e.id), spy = e.face === 'spy', b = books.get(game.round), art = spy ? b?.spy : b?.list[game.list.indexOf(e.face)]; c.mesh.visible = true;
      if (game.phase === 'drum') { c.card.wear(art); c.go(hero(0, 1), { t: .8, turns: 2, ease: 'back', kick: .5 }); boom(e.id, spy, .32); last = e.id; }
      else { c.card.wear(art); for (const s of game.seats) if (s.id !== e.id && s.id !== last && game.hands.has(s.id)) hand(s.id).glow(null).go(far(s.id), { t: .8 }); if (last && last !== e.id) { const back = far(last); hand(last).glow(null).go(t => ({ ...back(t), f: 0 }), { t: .7 }); } const at = last ? .9 : .5; c.shake = .9; dark = .5; go('hero', .5); sound?.play('drum', at + .5); c.go(row(e.id), { t: .3 }).then(hero(0, 1), { wait: Math.max(0, at - .3), t: .95, turns: 2, arc: .5, ease: 'out', kick: .6 }); boom(e.id, true, at + .5); last = null; }
    }
    if (e.type === 'mix') { const c = cards[HAND + game.seats.length + Math.floor(Math.random() * (COUNT - HAND - game.seats.length))], color = game.seats.find(s => s.id === e.id).player.color; c.fall += 3.4; c.halo.set(color).multiplyScalar(1.2); whirl.speed = Math.min(4.5, whirl.speed + .5); set.burst(c.pos, 8, { colors: [color], speed: 2.4, size: .04, long: 2 }); sound?.play('tap', order.indexOf(e.id)); }
    if (e.type === 'aim') { if (aimed !== null) cards[aimed].glow(null).go(places.wall(aimed), { t: .3 }); aimed = e.at; const k = e.at; cards[k].glow(GOLD, .5).go(t => { const w = places.wall(k)(t); w.p.z += 1.1; w.p.y -= .02; w.s = 1.1; return w; }, { t: .35, ease: 'back' }); sound?.play('aim'); }
    if (e.type === 'gone' && game.hands.get(e.id)?.given) hand(e.id).go(places.stack(HAND), { t: .5 });
  }

  /* ---------- размер и качество ---------- */
  let quality = 2, lag = 0, size = '';
  function resize() {
    const wide = Math.max(1, innerWidth), high = Math.max(1, innerHeight), k = Math.min(devicePixelRatio, [1200, 1600, 2240][quality] / wide), a = Math.round(wide * k), b = Math.round(high * k), next = [a, b, quality].join(); if (next === size) return; size = next;
    renderer.setPixelRatio(1); renderer.setSize(a, b, false); post.resize(a, b, quality); set.resize(a, b, quality); camera.aspect = wide / high; set.key.shadow.mapSize.setScalar([768, 1024, 2048][quality]); set.key.shadow.map?.dispose(); set.key.shadow.map = null;
  }

  /* ---------- кадр ---------- */
  function step(dt) {
    time += dt; const due = cues.filter(c => c.at <= time); if (due.length) { cues = cues.filter(c => c.at > time); for (const c of due) c.fn(); }
    whirl.wide += ((whirl.goal ?? 0) - whirl.wide) * ease(dt, .3); whirl.speed += (1 - whirl.speed) * ease(dt, .5); whirl.turn += dt * .85 * whirl.speed; for (const c of cards) c.update(dt, time); moveChips(dt); showWells(dt); set.update(dt, { mood: mood + (game.phase === 'talk' && game.left < 10 ? .5 + .5 * Math.sin(time * 6) : 0), beam, calm });
    flash = Math.max(0, flash - dt * 2.2); shake = Math.max(0, shake - dt * 2.6); lens.dark.value += (dark - lens.dark.value) * ease(dt, .2); lens.flash.value = flash * flash * .7;
    const s = SHOTS[shot], q = ease(dt, slow * .6); eye.p.lerp(look.position.set(...s.p), q); eye.l.lerp(look.position.set(...s.l), q); eye.fov += (s.fov - eye.fov) * q;
    // По картам на стене пробегает блик, по очереди
    const sweep = time * .22 % 1.6; for (let k = 0; k < WALL; k++) cards[k].card.u.uSweep.value = clamp(sweep - (k % 6) * .05) * .9;
  }
  function render() {
    resize(); calm = !!Pult.settings.calm; const j = shake * shake * .09; camera.position.copy(eye.p); if (!calm) { camera.position.x += Math.sin(time * .23) * (shot === 'deck' || shot === 'lobby' ? .7 : .16); camera.position.y += Math.sin(time * .31) * .05; } camera.position.x += Math.sin(time * 67) * j; camera.position.y += Math.sin(time * 59 + 1) * j; camera.fov = wideEnough(eye.fov); camera.updateProjectionMatrix(); camera.lookAt(eye.l); camera.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true; set.reflect(camera); post.render(scene, camera);
  }

  const b = await open(1); wear(b); set.dye(game.paint, true); for (const c of cards) { c.card.paint(game.paint); const s = places.stack(c.i); c.pos.copy(s.p); c.base.copy(s.b); }
  { const c = cards[SPY]; c.go(t => ({ p: V(0, 1.42 + Math.sin(t * 1.1) * .05, DECK.z), b: Q(.12, Math.sin(t * .6) * .6, .05), f: Math.PI, s: 1 }), { t: .01 }); } // пока читают правила, одна карта парит над колодой
  step(0); step(.02); resize(); post.warm(scene, camera);
  let owed = 0, queued = false; // в проверке лаунчер считает за кадр много шагов: рисуем один раз, когда все они посчитаны
  return {
    event, cards, renderer, camera, set, game,
    draw(dt) { if (dt) { lag = dt > .034 ? lag + 1 : Math.max(0, lag - .5); if (lag > 45 && quality) { quality--; lag = 0; } } owed += dt; if (queued) return; queued = true; queueMicrotask(() => { queued = false; let left = owed; owed = 0; do { const d = Math.min(left, .034); step(d); left -= d; } while (left > .0001); render(); }); },
  };
}
