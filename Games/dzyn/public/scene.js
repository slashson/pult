// Сцена: свет, камера, текущая локация, частицы. Локации в arena-*.js, столешница в board.js, метки в marks.js, кружки в mug.js,
// бонусы в items.js, стрелки в arrows.js, вода в water.js. Всё берёт из состояния игры, сама ничего не решает.
import * as T from './lib/three.js';
import * as N from './numbers.js';
import { CUT, TAU, clamp, ease, halo, mesh, paint, rand, std } from './kit.js';
import { bar } from './arena-bar.js';
import { raft } from './arena-raft.js';
import { rink } from './arena-rink.js';
import { roof } from './arena-roof.js';
import { board } from './board.js';
import { mugs } from './mug.js';
import { marks } from './marks.js';
import { items } from './items.js';
import { arrows } from './arrows.js';

export function stage(canvas, game, calm) {
  const { S } = game, gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }), scene = new T.Scene(), camera = new T.PerspectiveCamera(27, 16 / 9, 5, 220);
  gl.toneMapping = T.CustomToneMapping; gl.toneMappingExposure = 1; gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; scene.background = new T.Color(); scene.fog = new T.Fog(0, 62, 110);
  let size = '', quality = 1, slow = 0, time = 0, shake = 0; const v3 = new T.Vector3();

  /* ---------- отражения и свет: одни на все локации, меняются только цвет, сила и место ---------- */
  { const room = new T.Scene(), box = (c, k, x, y, z, w, h) => { const m = mesh(room, new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide }), x, y, z); m.lookAt(0, 0, 0); }; mesh(room, new T.SphereGeometry(50, 16, 8), new T.MeshBasicMaterial({ color: 0x2a2030, side: T.BackSide })); box(0xffd8a8, 7, 0, 20, 4, 14, 6); box(0xff9a6a, 4, -20, 8, -6, 5, 12); box(0x8ab4ff, 4, 20, 9, 6, 5, 12); box(0xffe9cc, 3, 0, 6, 22, 16, 3); const maker = new T.PMREMGenerator(gl); scene.environment = maker.fromScene(room, .03).texture; maker.dispose(); room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
  const sky = new T.HemisphereLight(); scene.add(sky);
  const lamp = new T.SpotLight(0xffffff, 2500, 90, .62, .6, 2); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.camera.near = 8; lamp.shadow.camera.far = 60; lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .04; scene.add(lamp, lamp.target);
  const flash = new T.PointLight(0xffa040, 0, 30, 1.6), accent = new T.PointLight(0xffffff, 0, 36, 1.7); scene.add(flash, accent);

  /* ---------- частицы ---------- */
  const MAX = 420, bits = Array.from({ length: MAX }, () => ({ life: 0, color: new T.Color() })), dummy = new T.Object3D(); let nextBit = 0;
  const [shards, drops] = [new T.TetrahedronGeometry(.3), new T.IcosahedronGeometry(.2, 1)].map(g => { const m = new T.InstancedMesh(g, std(0xffffff, .3), MAX); m.setColorAt(0, new T.Color()); m.frustumCulled = false; m.count = 0; scene.add(m); return m; }); // осколки острые, капли и пена круглые
  function burst(n, x, y, z, color, power, up, s = 1, stay = 0, sharp = false) { for (let i = 0; i < n; i++) { const b = bits[nextBit = (nextBit + 1) % MAX], a = rand(0, TAU), v = rand(.2, 1) * power; Object.assign(b, { x, y, z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, vy: rand(.3, 1) * up, life: i < stay ? 99 : rand(.6, 1.5), s: rand(.4, 1.2) * s, r: rand(0, 6), w: rand(-14, 14), sharp }); b.color.set(Array.isArray(color) ? color[i % color.length] : color); } }
  const blot = paint(128, 128, (x, w) => { x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * TAU, d = i % 2 ? 42 : 33, r = rand(8, 14); x.moveTo(64 + Math.cos(a) * d + r, 64 + Math.sin(a) * d); x.arc(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, r, 0, TAU); } x.moveTo(104, 64); x.arc(64, 64, 40, 0, TAU); x.fill(); });
  const flat = new T.PlaneGeometry(2, 2), puddles = Array.from({ length: 16 }, () => { const m = mesh(scene, flat, new T.MeshStandardMaterial({ map: blot, transparent: true, opacity: .85, roughness: .1, depthWrite: false }), 0, N.FLOOR + .03, 0); m.rotation.set(-Math.PI / 2, 0, rand(0, TAU)); m.visible = false; m.grow = 1; return m; }); let nextPuddle = 0;
  const puffs = Array.from({ length: 80 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map: halo(), transparent: true, depthWrite: false })); m.visible = false; m.life = 0; m.v = new T.Vector3(); scene.add(m); return m; }); let nextPuff = 0;
  function puff(x, y, z, color, big, life, glow, spread) { const p = puffs[nextPuff = (nextPuff + 1) % puffs.length]; p.position.set(x + rand(-1, 1) * spread * .3, y, z + rand(-1, 1) * spread * .3); p.v.set(rand(-1, 1) * spread, rand(.4, 1) * spread, rand(-1, 1) * spread); p.material.color.set(color); p.material.blending = glow ? T.AdditiveBlending : T.NormalBlending; p.life = p.full = life; p.big = big; }
  const waves = Array.from({ length: 10 }, () => { const m = mesh(scene, new T.RingGeometry(.86, 1, 64), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; m.life = 0; m.renderOrder = 4; return m; }); let nextWave = 0;
  function wave(x, y, z, color, big, life = .42) { const w = waves[nextWave = (nextWave + 1) % waves.length]; w.position.set(x, y, z); w.material.color.set(color); w.big = big; w.life = w.full = life; }
  const fx = { puff, floor: N.FLOOR, splash(x, z, color) { const y = fx.floor; if (y < -100) return; burst(color ? 26 : 5, x, y + .3, z, [...now.drops, ...(color ? [color] : [])], color ? 7 : 4, color ? 17 : 8, color ? 1.5 : .9); if (color) { shake = Math.max(shake, .16); wave(x, y + .75, z, '#ffffff', 4.6, .9); wave(x, y + .7, z, '#ffffff', 2.6, .6); for (let i = 0; i < 4; i++) puff(x, y + 1, z, '#ffffff', 3.4, .5, false, 3); } } };

  /* ---------- локации: все собраны заранее, видна и рисуется одна ---------- */
  const table = new T.Group(); scene.add(table); const places = Object.fromEntries(Object.entries({ bar, raft, rink, roof }).map(([id, make]) => { const p = make(scene); p.board = board(table, N.ARENAS[id], p, (x, z) => fx.splash(x, z)); p.group.visible = false; return [id, p]; })); let now = null, shown = '';
  const cups = mugs(table, S, calm, fx), drawMarks = marks(table, S, calm), bonus = items(table, S, calm), darts = arrows(table, calm);
  function show(id) {
    if (shown === id) return; if (now) now.group.visible = now.board.group.visible = false; shown = id; now = places[id]; now.group.visible = now.board.group.visible = true; const l = now.light, [color, power, x, y, z] = l.accent; fx.floor = now.floor;
    scene.background.set(l.back); scene.fog.color.set(l.back); [scene.fog.near, scene.fog.far] = l.fog; sky.color.set(l.sky); sky.groundColor.set(l.ground); sky.intensity = l.hemi; lamp.color.set(l.lamp); lamp.intensity = l.power; lamp.position.set(...l.from); accent.color.set(color); accent.intensity = power; accent.position.set(x, y, z);
    for (const p of puddles) p.visible = false; for (const b of bits) b.life = 0;
  }

  const bottle = new T.Group(), tube = new T.LatheGeometry([[0, -1], [.13, -1], [.155, -.97], [.155, .15], [.13, .32], [.062, .5], [.055, .9], [.075, .91], [.075, .97], [0, .97]].map(p => new T.Vector2(...p)), 32); { const glass = std(0x128a4c, .1, { envMapIntensity: 1.4 }), paper = std(0xfff0cf, .6), red = std(0xe2384a, .5), gold = std(0xffc93d, .4), band = (r, h, mat, x, open) => { mesh(bottle, new T.CylinderGeometry(r, r, h, 32, 1, open), mat, x, 0, 0).rotation.z = Math.PI / 2; }; const m = mesh(bottle, tube, glass); m.rotation.z = -Math.PI / 2; m.castShadow = true; band(.158, .5, paper, -.45, true); band(.162, .16, red, -.45, true); band(.079, .09, gold, .94, false); } bottle.visible = false; table.add(bottle);
  const nutGeo = new T.CapsuleGeometry(.32, .5, 6, 12), nutMat = std(0xf0c078, .7), nuts = Array.from({ length: 16 }, () => { const m = mesh(table, nutGeo, nutMat); m.castShadow = true; m.visible = false; return m; });
  const colorOf = id => S.mugs.find(m => m.id === id)?.player?.color ?? '#b9bcc6', cup = id => S.mugs.find(m => m.id === id); let party = 0; const trails = new Map();

  /* ---------- камера: стол как можно крупнее, но руки и бирки в кадре, а бока отданы карточкам. Пока голосуют, стол уходит выше: внизу карточки локаций ---------- */
  const rise = 47 * Math.PI / 180, ringOf = (r, y) => Array.from({ length: 24 }, (_, i) => [Math.cos(i / 24 * TAU) * r, y, Math.sin(i / 24 * TAU) * r]), play = { far: 60, z: 0, points: [...ringOf(N.HANDS, .4), ...ringOf(N.TABLE, 4.1)] }, vote = { far: 80, z: 0, points: [...ringOf(N.TABLE + 1, -1), ...ringOf(N.START, 3.6)] };
  const place = (far, z, x = 0, orbit = 0) => { camera.position.set(x + Math.sin(orbit) * Math.cos(rise) * far, Math.sin(rise) * far, z + Math.cos(orbit) * Math.cos(rise) * far); camera.lookAt(x, 0, z); camera.updateMatrixWorld(); };
  function fit(pose, sideRem, topRem, bottomRem, w, h) {
    const rem = Math.min(w / 192, h / 108), side = 1 - 2 * sideRem * rem / w, top = 1 - 2 * topRem * rem / h, bottom = -1 + 2 * bottomRem * rem / h; let near = 25, away = 160;
    for (let i = 0; i < 24; i++) { const far = (near + away) / 2; let z = pose.z, ok = false; for (let j = 0; j < 10; j++) { place(far, z); let lo = 9, hi = -9, wide = 0; for (const p of pose.points) { v3.set(...p).project(camera); lo = Math.min(lo, v3.y); hi = Math.max(hi, v3.y); wide = Math.max(wide, Math.abs(v3.x)); } z -= ((lo + hi) / 2 - (top + bottom) / 2) * far * .33; ok = wide <= side && hi - lo <= top - bottom; } if (ok) { away = far; pose.far = far; pose.z = z; } else near = far; }
  }
  function resize() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), key = [w, h, quality, devicePixelRatio].join(); if (key === size) return; size = key;
    gl.setPixelRatio(Math.min(devicePixelRatio, Math.max(1, Math.sqrt(3.7e6 / (w * h)))) * quality); gl.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); fit(play, 35.5, 5.6, 7.5, w, h); fit(vote, 30, 20, 36, w, h); // больше 2560×1440 точек не рисуем
  }
  let zoom = 0, choosing = 1; const aim = new T.Vector3();

  function draw(dt) {
    resize(); show(S.arena); time += dt; if (dt) { slow = dt > .03 ? slow + dt : Math.max(0, slow - dt * .5); if (slow > 2 && quality > .5) { quality -= .17; slow = 0; if (quality < .7 && lamp.shadow.mapSize.x > 1024) { lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.map?.dispose(); lamp.shadow.map = null; } } }
    const arena = N.ARENAS[S.arena], early = S.phase === 'idle' || S.phase === 'choose', hole = early ? arena.hole ?? 0 : S.hole, square = arena.shape === 'square', half = square ? S.radius * N.SQUARE : S.radius; CUT.uShape.value.set(square ? 1 : 0, half, hole, Math.min(N.CORNER, half));
    flash.intensity *= 1 - ease(dt, .12); table.rotation.set(S.tilt.y * now.tilt, 0, -S.tilt.x * now.tilt); table.position.y = square && !calm ? Math.sin(time * .9) * .1 : 0; table.updateMatrixWorld(); CUT.uTab.value.copy(table.matrixWorld).invert();
    cups.draw(dt, time); now.board.draw(dt, time, { ring: S.ring, last: S.last, cracking: S.cracking, radius: S.radius, open: hole > 0 }, calm); now.draw(calm ? 0 : time, { cat: !!S.rule.cat && !early, fallen: S.radius ? 0 : now.board.rings.at(-1).t }); drawMarks(dt, time, now.paw, cups.throb); bonus.draw(time); drawArrows(); drawBits(dt);
    const b = S.bottle; bottle.visible = !!b && S.radius > 0; if (b) { bottle.scale.setScalar(b.half); bottle.position.y = .86; bottle.rotation.y = -b.a; }
    nuts.forEach((m, i) => { const n = S.nuts[i]; m.visible = !!n; if (n) { m.position.set(n.x, 1.2, n.y); m.rotation.set(time * 12, time * 9, 0); } });
    shake *= 1 - ease(dt, .13); const s = calm ? 0 : shake, won = S.phase === 'over' && S.result?.winner && cup(S.result.winner);
    zoom += ((won && !calm ? 1 : 0) - zoom) * ease(dt, .5); choosing += ((early ? 1 : 0) - choosing) * ease(dt, .3); if (won) aim.set(won.x, 0, won.y); const u = early ? 1 : choosing < .002 ? 0 : choosing, far = play.far + (vote.far - play.far) * u, z = play.z + (vote.z - play.z) * u;
    place(far * (1 - zoom * .06), z + (aim.z - z) * zoom * .1, aim.x * zoom * .1, calm ? 0 : Math.sin(time * .22) * .3 * u);
    if (s > .004) { camera.position.x += Math.sin(time * 91) * s; camera.position.y += Math.sin(time * 113 + 1) * s; camera.updateMatrixWorld(); }
    table.updateMatrixWorld(true); const hot = cups.spark(v3); if (hot) { flash.position.copy(hot); flash.intensity = Math.max(flash.intensity, 16); if (dt && Math.random() < dt * 40) burst(1, hot.x, hot.y, hot.z, '#ffd040', 4, 6, .4); }
    gl.render(scene, camera);
  }
  function drawArrows() {
    darts.start(); if (S.phase === 'play') {
      for (const m of S.mugs) if (m.aim && m.player && !m.out && !m.air) darts.one(m.x, .34, m.y, m.aim.a + (m.swirl > 0 ? Math.PI : 0), m.r + .5, m.charge, m.player.color, now.line, time, m.swirl > 0, .35 + .65 * clamp(m.aim.t * 9));
      for (const [id, h] of S.hands) { const p = h.aim && Pult.players.find(p => p.id === id); if (!p) continue; const c = Math.cos(h.a), s = Math.sin(h.a); let dx = Math.cos(h.aim.a), dy = Math.sin(h.aim.a); const inward = -(dx * c + dy * s); if (inward < .45) { dx -= c * (.6 - inward); dy -= s * (.6 - inward); } darts.one(c * N.HANDS, .5, s * N.HANDS, Math.atan2(dy, dx), .9, .3, p.color, now.line, time, false, .4 + .6 * clamp(h.aim.t * 7)); } // орех летит только к столу, стрелка показывает так же
    } darts.end();
  }
  function drawBits(dt) {
    const arena = N.ARENAS[S.arena], floor = fx.floor; for (const [m, t] of trails) { if (!dt) break; t.left -= dt; if (t.left <= 0 || m.out || !S.mugs.includes(m)) { trails.delete(m); continue; } if ((t.next -= dt) <= 0) { t.next = .025; puff(m.x, .9, m.y, t.color, 2.6 + 2.2 * t.power, .5, false, .2); puff(m.x, .7, m.y, '#fff6e2', 1.8 + 1.6 * t.power, .4, false, .2); burst(2, m.x, .5, m.y, '#fff6e2', 2.5, 5, .8); } }
    shards.count = drops.count = 0; for (const p of bits) { if (p.life <= 0) continue; if (p.life < 90) p.life -= dt;
      { p.vy -= 30 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; const on = p.y > -1.4 && S.radius && N.edge(arena, S.radius, S.hole, p.x, p.z).d < 0 ? .1 : floor + .1; if (now.kind === 'water' && p.y < floor && p.vy < 0) p.life = 0; if (p.y < on && p.y > on - 1.5 && p.vy < 0) { p.y = on; p.vy *= -.35; p.vx *= .6; p.vz *= .6; p.w *= .6; } }
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(p.r, p.r * .7, 0); dummy.scale.setScalar(Math.max(0, p.s * clamp(p.life * 3))); dummy.updateMatrix(); const to = p.sharp ? shards : drops; to.setMatrixAt(to.count, dummy.matrix); to.setColorAt(to.count++, p.color); }
    for (const m of [shards, drops]) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
    for (const p of puddles) if (p.visible) { p.grow = Math.min(1, p.grow + dt * 3); const s = p.big * (1 - (1 - p.grow) ** 3); p.scale.set(s, s * .85, 1); }
    for (const p of puffs) { if (p.life > 0) { p.life -= dt; p.position.addScaledVector(p.v, dt); p.v.multiplyScalar(1 - ease(dt, .35)); } p.visible = p.life > 0; if (p.visible) { const t = 1 - p.life / p.full; p.scale.setScalar(p.big * (.5 + t * .9)); p.material.opacity = (1 - t) ** 1.3 * .9; } }
    for (const w of waves) { if (w.life > 0) w.life -= dt; w.visible = w.life > 0; if (w.visible) { const t = 1 - w.life / w.full; w.scale.setScalar(1 + (w.big - 1) * Math.sqrt(t)); w.material.opacity = 1 - t; } }
    const win = S.phase === 'over' && cup(S.result?.winner); if (win && dt && (party -= dt) <= 0) { party = calm ? .5 : .16; burst(calm ? 3 : 7, win.x + rand(-4, 4), rand(5, 8), win.y + rand(-3, 3), ['#ffd23d', '#ffffff', win.player?.color ?? '#ffd23d'], 4, 7, .75, 0, true); }
  }

  /* всё, что появится позже, готовим сразу: показываем каждую локацию один раз, иначе первая смена, лапа или взрыв дёрнут картинку */
  const others = o => Object.values(places).some(p => p !== now && (p.board.group === o || p.group === o)); // шейдеры собираются все разом, а не по одному
  resize(); cups.warm(); show('bar'); gl.compile(scene, camera); for (const id of Object.keys(places)) { show(id); const hidden = [], open = o => { if (others(o)) return; if (!o.visible) { hidden.push(o); o.visible = true; } o.children.forEach(open); }; open(scene); scene.traverse(o => { const m = o.material; for (const t of [m?.map, m?.emissiveMap]) if (t) gl.initTexture(t); }); place(play.far, play.z); gl.render(scene, camera); for (const o of hidden) o.visible = false; }

  return {
    draw, hands: N.HANDS,
    at(x, y, z) { v3.set(x, y, z); if (y > -1) v3.applyMatrix4(table.matrixWorld); v3.project(camera); return { x: (v3.x + 1) / 2 * innerWidth, y: (1 - v3.y) / 2 * innerHeight }; },
    event(e) {
      switch (e.type) {
        case 'intro': for (const p of puddles) p.visible = false; for (const b of bits) b.life = Math.min(b.life, .3); break;
        case 'vote': cups.kick(e.id, 7); break;
        case 'arena': show(S.arena); for (const m of S.mugs) { cups.kick(m.id, 6); burst(4, m.x, .3, m.y, '#fff6e2', 4, 5, .6); } break;
        case 'push': { const p = e.power ?? 0, wet = S.rule.wet; burst(4 + p * 16 + (wet ? 5 : 0) | 0, e.x, .3, e.y, wet ? ['#ffbe3a', '#fff6e2'] : '#fff6e2', 3 + p * 5, 4 + p * 5, .5 + p * .4); if (p > .35) { const m = cup(e.id); if (m) trails.set(m, { left: .12 + p * .3, next: 0, power: p, color: m.player?.color ?? '#ffffff' }); wave(e.x, .2, e.y, '#fff6e2', 1.5 + p * 2.4, .3); shake = Math.max(shake, p * .17); } cups.kick(e.id, -(1 + p * 5)); break; }
        case 'brace': cups.kick(e.id, 4); break;
        case 'hit': { const hard = clamp((e.v - 9) / 14); shake = Math.max(shake, Math.min(.3, e.v * .014) + hard * .35); burst(Math.min(40, 4 + e.v + hard * 14 | 0), e.x, 2.2, e.y, ['#fff6e2', '#ffffff', colorOf(e.a), e.b ? colorOf(e.b) : '#fff6e2'], 7 + hard * 6, 9 + hard * 5, .7 + hard * .3); if (e.v > 7) puff(e.x, 1.8, e.y, '#ffe6a0', Math.min(6, e.v * .3) + hard * 3, .16 + hard * .1, true, 0); if (hard > .15) wave(e.x, 1.4, e.y, '#ffffff', 2.5 + hard * 3.5, .3); cups.kick(e.a, Math.min(8, e.v * .35)); if (e.b) cups.kick(e.b, Math.min(8, e.v * .35)); break; }
        case 'land': cups.kick(e.id, 7); burst(10, e.x, .3, e.y, '#fff6e2', 6, 6, .6); break;
        case 'smash': { if (now.kind !== 'floor') break; burst(34, e.x, N.FLOOR + .5, e.y, ['#dff4ff', '#ffffff', colorOf(e.id), '#fff6e2'], 11, 17, 1.3, 14, true); shake = Math.max(shake, .22); const p = puddles[nextPuddle = (nextPuddle + 1) % puddles.length]; p.position.set(e.x, N.FLOOR + .03 + nextPuddle * .004, e.y); p.material.color.set(colorOf(e.id)); p.visible = true; p.grow = 0; p.big = rand(2.6, 3.6); break; }
        case 'nut': burst(6, e.x, 1.4, e.y, '#f0c078', 5, 6, .5); break;
        case 'ring': shake = .3; { const dust = { bar: ['#d08a4c', '#8a4e26'], raft: ['#d8b078', '#8a5a34'], rink: ['#ffffff', '#a4d8ee'], roof: ['#8b96b4', '#4c5674'] }[shown], r = N.RINGS[S.ring - 1] ?? 4; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; burst(1, Math.cos(a) * r * .94, 0, Math.sin(a) * r * .94, dust[i % 2], 3, 5, 1, 0, true); } } break;
        case 'paw': shake = Math.max(shake, .2); break;
        case 'itemland': burst(9, e.x, .3, e.y, ['#ffe27a', '#ffffff'], 5, 5, .5); wave(e.x, .2, e.y, '#ffd23d', 2.6, .35); break;
        case 'save': { const m = cup(e.id); burst(24, e.x, 1, e.y, ['#ff7a1f', '#ffffff'], 9, 11, .9); wave(e.x, .3, e.y, '#ffffff', 4.5, .5); puff(e.x, 1.6, e.y, '#ffffff', 5, .3, true, 0); if (m) cups.kick(m.id, -7); break; }
        case 'pick': cups.kick(e.id, -5); if (e.kind === 'boom') { const m = cup(e.id) ?? e; burst(64, m.x, 2, m.y, ['#ff5fae', '#ffe04a', '#4fd8e8', '#ffffff', '#8fe070'], 16, 16, 1.1, 0, true); wave(m.x, .25, m.y, '#fff0c0', 9, .5); wave(m.x, .3, m.y, '#ff9ad0', 6, .4); puff(m.x, 2, m.y, '#ffd0f0', 8, .3, true, 0); shake = Math.max(shake, .5); } else { burst(18, e.x, 1.4, e.y, ['#ffd23d', '#fff3b0', '#ffffff'], 6, 10, .7); wave(e.x, .25, e.y, '#ffd23d', 3.2, .4); puff(e.x, 1.6, e.y, '#ffd23d', 4.5, .3, true, 0); } break;
        case 'boom': burst(70, e.x, 1.5, e.y, ['#ffdf60', '#ff8a20', '#ff4020', '#ffffff'], 17, 17, 1.3, 0, true); for (let i = 0; i < 9; i++) puff(e.x, 1.6, e.y, '#4a4048', rand(4, 7), rand(.8, 1.3), false, 6); for (let i = 0; i < 7; i++) puff(e.x, 1.8, e.y, i % 2 ? '#ff7a18' : '#ffc040', rand(4, 7), rand(.25, .5), true, calm ? 3 : 7); wave(e.x, .2, e.y, '#fff0c0', 7); flash.position.set(e.x, 4, e.y); flash.intensity = calm ? 150 : 450; shake = .7; break;
      }
    },
  };
}
