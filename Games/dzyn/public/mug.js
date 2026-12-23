// Живая кружка: сборка из общих форм и вся её мимика. Кружки не пересоздаются: ушла со стола, ляжет в запас и вернётся в новом раунде.
import * as T from './lib/three.js';
import * as N from './numbers.js';
import { TAU, clamp, cut, ease, halo, mesh, paint, parts, rand, std } from './kit.js';
import { buoy } from './items.js';

const lathe = (points, n = 40) => new T.LatheGeometry(points.map(p => new T.Vector2(...p)), n), ball = new T.SphereGeometry(1, 18, 14);

export function mugs(table, S, calm, fx) { // fx: брызги и дым сцены
  const foam = parts().add(ball, '#fff', [0, 0, 0], [0, 0, 0], [1.02, .36, 1.02]).add(ball, '#fff', [0, .34, 0], [0, 0, 0], .6); // потёки по бокам, лицо чистое
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; foam.add(ball, '#fff', [Math.cos(a) * .72, .18, Math.sin(a) * .72], [0, 0, 0], i % 2 ? .4 : .47); }
  foam.add(ball, '#fff', [-1.02, -.4, .3], [0, 0, .06], [.17, .52, .22]).add(ball, '#fff', [-.88, -.24, .62], [0, 0, 0], [.17, .3, .17]).add(ball, '#fff', [.7, -.4, -.8], [0, 0, 0], [.2, .45, .2]);
  const trim = parts().add(new T.TorusGeometry(.64, .2, 12, 28, Math.PI), '#fff', [1.06, 1.35, 0], [0, 0, -Math.PI / 2]).add(new T.TorusGeometry(1.06, .1, 10, 40), '#fff', [0, .12, 0], [Math.PI / 2, 0, 0]);
  const eyes = parts(), pupil = parts().add(ball, '#0b0b10').add(ball, '#fff', [-.3, .42, .8], [0, 0, 0], .3), shout = parts().add(ball, '#1a0a10', [0, 0, 0], [0, 0, 0], [.27, .3, .1]).add(ball, '#e8566a', [0, -.13, .06], [0, 0, 0], [.17, .11, .07]);
  for (const s of [-1, 1]) eyes.add(ball, '#fff', [s * .43, 0, 0], [0, 0, 0], .38);
  const smile = parts().add(new T.TorusGeometry(.24, .06, 8, 18, Math.PI), '#1a0a10', [0, .1, 0], [0, 0, Math.PI]), grit = parts().add(new T.CapsuleGeometry(.13, .34, 4, 12), '#1a0a10', [0, 0, 0], [0, 0, Math.PI / 2], [1.25, 1.15, .7]).add(new T.CapsuleGeometry(.1, .34, 4, 12), '#fff', [0, 0, .06], [0, 0, Math.PI / 2], [1, 1, .7]);
  for (const x of [-.16, 0, .16]) grit.add(new T.BoxGeometry(.03, .22, .04), '#1a0a10', [x, 0, .13]);
  const crown = parts().add(new T.CylinderGeometry(1.42, 1.3, .5, 36, 1, true), '#ffc21a').add(new T.TorusGeometry(1.31, .09, 8, 40), '#ffd75a', [0, -.25, 0], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + Math.PI / 2, c = Math.cos(a), s = Math.sin(a); crown.add(new T.ConeGeometry(.42, .85, 4), '#ffc21a', [c * 1.42, .55, s * 1.42], [0, -a, 0], [.3, 1, 1]).add(ball, '#fff3c4', [c * 1.42, 1.02, s * 1.42], [0, 0, 0], .15).add(ball, i % 2 ? '#35d0e0' : '#ff3b5c', [c * 1.4, -.02, s * 1.4], [0, 0, 0], .15); }
  /* что видно от бонусов */
  const fire = parts(), frost = parts(), stars = parts(), starShape = new T.Shape(Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU + Math.PI / 2, r = i % 2 ? .17 : .4; return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r); })), starGeo = new T.ExtrudeGeometry(starShape, { depth: .1, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 1 });
  for (const [x, z, s] of [[0, 0, 1.25], [-.55, .25, .85], [.5, .3, .9], [.1, -.5, .8]]) fire.add(new T.ConeGeometry(.42, 1.5, 10), '#ff6a12', [x, .55 * s, z], [0, 0, 0], s).add(new T.ConeGeometry(.24, .95, 10), '#ffe04a', [x, .36 * s, z + .2 * s], [0, 0, 0], s);
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, l = i % 2 ? .75 : .45; frost.add(new T.ConeGeometry(.17, l, 6), '#7fd6ff', [Math.cos(a) * 1.16, -l / 2, Math.sin(a) * 1.13], [Math.PI, 0, 0]); } for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; frost.add(new T.OctahedronGeometry(.3), i % 2 ? '#5cc4ff' : '#c4f0ff', [Math.cos(a) * 1.12, .06, Math.sin(a) * 1.12], [a, a, 0]); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; stars.add(starGeo, i ? '#ffe04a' : '#e7a6ff', [Math.cos(a) * 1.65, 0, Math.sin(a) * 1.65], [-Math.PI / 2, 0, 0], 1.4); }
  const G = {
    fire: fire.build(), frost: frost.build(), star: stars.build(), buoy: buoy(1.36).build(),
    glass: lathe([[.98, .02], [1.13, .1], [1.1, .5], [1.05, 1.3], [1.11, 2.4], [1.16, 2.56], [1.1, 2.62], [1.02, 2.5]]), beer: new T.CylinderGeometry(1.03, .99, 2.2, 36), foam: foam.build(), trim: trim.build(), eyes: eyes.build(), pupil: pupil.build(), shout: shout.build(), smile: smile.build(), grit: grit.build(), crown: crown.build(),
    brow: new T.CapsuleGeometry(.075, .36, 4, 8), base: new T.RingGeometry(1.12, 1.46, 48), guard: new T.CylinderGeometry(1.62, 1.62, 1.7, 40, 1, true), hoop: new T.TorusGeometry(1.62, .17, 8, 48),
  };
  const fizz = paint(256, 128, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff'); g.addColorStop(.5, '#e4e4e4'); g.addColorStop(1, '#a2a2a2'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { x.fillStyle = `rgb(255 255 255 / ${rand(.25, .7)})`; x.beginPath(); x.arc(rand(0, w), rand(0, h), rand(.8, 2.4), 0, TAU); x.fill(); } });
  const wall = paint(8, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgb(255 255 255 / 0)'); g.addColorStop(1, 'rgb(255 255 255 / .75)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  // стекло только добавляет блики и не разбавляет цвет напитка
  const M = { fire: new T.MeshBasicMaterial({ vertexColors: true }), star: std(0xffffff, .3, { vertexColors: true, emissive: 0xffffff, emissiveIntensity: .15 }), frost: std(0xffffff, .15, { vertexColors: true }), buoy: std(0xffffff, .4, { vertexColors: true }), glass: new T.MeshStandardMaterial({ color: 0x0c0e12, roughness: .06, envMapIntensity: 1.5, transparent: true, blending: T.AdditiveBlending, depthWrite: false }), foam: std(0xfff8ea, .85, { emissive: 0xfff0d0, emissiveIntensity: .1 }), face: std(0xffffff, .22, { vertexColors: true, envMapIntensity: .5 }), brow: std(0x2a1512, .6), gold: std(0xffffff, .25, { vertexColors: true, metalness: .35, side: T.DoubleSide, emissive: 0xff9a00, emissiveIntensity: .28 }) };

  /* фитиль один на всех: горячая кружка всегда одна */
  const path = new T.CatmullRomCurve3([[-.35, 2.5, .1], [-.7, 3.4, .15], [-1.5, 3.75, .2], [-2, 3.3, .3]].map(p => new T.Vector3(...p))), SEG = 24, wick = new T.Mesh(new T.TubeGeometry(path, SEG, .13, 8), std(0x3a2416, .8)), tip = new T.Vector3();
  const glow = color => { const s = new T.Sprite(new T.SpriteMaterial({ map: halo(), color, transparent: true, depthWrite: false, blending: T.AdditiveBlending })); wick.add(s); return s; }, spark = glow(0xff7a10), core = glow(0xffffff); let throb = 0;

  const axis = new T.Vector3(), com = new T.Vector3(), pivot = new T.Vector3(), turn = new T.Quaternion(), chill = new T.Color(0xdcf8ff), red = new T.Color(0xff2a0c), live = new Map(), spare = [];
  function build() {
    const root = new T.Group(), hold = new T.Group(), body = new T.Group(), k = { root, hold, body, roll: new T.Quaternion(), slip: new T.Vector3(), nx: 1, nz: 0, lean: new T.Vector2(), lv: new T.Vector2(), old: new T.Vector2() , pupils: [], brows: [] }; root.add(hold); hold.add(body); table.add(root);
    k.beer = std(0xffffff, .3, { map: fizz, envMapIntensity: .35 }); k.trim = std(0xffffff, .28, { envMapIntensity: .5 }); k.ground = cut(new T.MeshBasicMaterial({ transparent: true, opacity: .9, depthWrite: false })); k.shell = new T.MeshBasicMaterial({ map: wall, transparent: true, depthWrite: false, side: T.BackSide });
    mesh(body, G.beer, k.beer, 0, 1.24, 0).castShadow = true; mesh(body, G.trim, k.trim).castShadow = true; mesh(body, G.glass, M.glass).renderOrder = 3; k.foam = mesh(body, G.foam, M.foam, 0, 2.36, 0); k.foam.castShadow = true;
    k.eyes = new T.Group(); k.eyes.position.set(0, 1.55, .98); body.add(k.eyes); mesh(k.eyes, G.eyes, M.face); for (const s of [-1, 1]) { k.pupils.push(mesh(k.eyes, G.pupil, M.face)); const b = mesh(body, G.brow, M.brow); b.userData.s = s; k.brows.push(b); }
    k.mouths = { smile: mesh(body, G.smile, M.face, 0, .82, 1.02), shout: mesh(body, G.shout, M.face, 0, .76, 1), grit: mesh(body, G.grit, M.face, 0, .8, 1.02) };
    k.crown = mesh(body, G.crown, M.gold, 0, 2.62, 0); k.crown.castShadow = true;
    k.base = mesh(root, G.base, k.ground); k.base.rotation.x = -Math.PI / 2; k.base.renderOrder = 1;
    k.guard = new T.Group(); mesh(k.guard, G.guard, k.shell, 0, .9, 0).renderOrder = 4; k.hoop = new T.MeshBasicMaterial({ color: 0xfffaf0, transparent: true, depthWrite: false }); mesh(k.guard, G.hoop, k.hoop, 0, .14, 0).rotation.x = Math.PI / 2; root.add(k.guard);
    k.fire = mesh(body, G.fire, M.fire, 0, 2.75, 0); k.frost = mesh(body, G.frost, M.frost, 0, 2.5, 0); k.star = mesh(body, G.star, M.star, 0, 3, 0); k.buoy = mesh(body, G.buoy, M.buoy, 0, 1.05, 0); k.buoy.castShadow = true; return k;
  }
  function take(m) {
    const k = spare.pop() ?? build(); k.root.visible = true; for (const v of [k.lean, k.lv, k.old]) v.set(0, 0); k.roll.identity(); k.slip.set(0, 0, 0); Object.assign(k, { squash: 0, sv: 0, turn: 0, blink: rand(1, 4), landed: false, tip: 0, fell: 0, deep: 0, wet: false }); live.set(m, k); return k;
  }

  function drawOne(m, i, dt, time) {
    const k = live.get(m) ?? take(m), color = m.player?.color ?? '#a3a8b6', bomb = S.bomb?.id === m.id && !m.out, won = S.phase === 'over' && S.result?.winner === m.id;
    let y = m.h, hidden = m.smashed; const size = m.r / N.MUG, water = fx.floor > N.FLOOR, charge = S.phase === 'play' && !m.out ? m.charge : 0, wild = calm ? 0 : clamp((charge - .35) / .65);
    if (m.smashed && fx.floor < -100) { k.deep += dt; y = N.FLOOR - 27 * k.deep - 17 * k.deep ** 2; hidden = y < -44; } else k.deep = 0; // с крыши летит до самого города
    if (m.out && water && !k.wet && y < fx.floor) { k.wet = true; fx.splash(m.x, m.y, color); } if (!m.out) k.wet = false; if (m.out && water && y < fx.floor - 3.4) hidden = true;
    if (S.phase === 'intro') { const t = N.INTRO - S.left - .1 - i * .09; if (t < 0) hidden = true; y = t < .3 ? 14 * (1 - clamp(t / .3) ** 2) : 0; if (t > .3 && !k.landed) { k.landed = true; k.sv = -7; } }
    k.root.visible = !hidden; if (hidden) return;
    if (won && !calm) { const t = time * 2.1 % 1; y += 4 * t * (1 - t) * 2; if (dt && t < k.jump) k.sv = -5; k.jump = t; }
    k.beer.color.set(color); k.trim.color.set(color); k.beer.emissive.set(bomb ? 0xff2000 : color); const heat = bomb ? .5 + .5 * Math.sin(throb) : 0; k.beer.emissiveIntensity = bomb ? .35 + .5 * heat : .3; if (bomb) { k.beer.color.lerp(red, .4 + .5 * heat); k.trim.color.lerp(red, .4 + .5 * heat); } k.ground.color.set(bomb ? 0xff2410 : color);
    k.root.position.set(m.x + wild * Math.sin(time * 83 + i) * .07, y, m.y + wild * Math.sin(time * 97 + i * 2) * .05);
    if (dt) { // наклон от разгона и пружина сжатия
      const ax = clamp((m.vx - k.old.x) / dt * .0045, -.7, .7), az = clamp((m.vy - k.old.y) / dt * .0045, -.7, .7); k.old.set(m.vx, m.vy); k.lv.x += (-ax * 16 - k.lean.x * 190 - k.lv.x * 9) * dt; k.lv.y += (-az * 16 - k.lean.y * 190 - k.lv.y * 9) * dt; k.lean.addScaledVector(k.lv, dt);
      k.sv += ((m.brace > 0 ? -.2 : -.24 * charge) * 260 - k.squash * 260 - k.sv * 13) * dt; k.squash = clamp(k.squash + k.sv * dt, -.45, .4); k.turn += (clamp(m.vx * .05, -.6, .6) - k.turn) * ease(dt, .1); k.blink -= dt; if (k.blink < -.12) k.blink = rand(1.5, 5);
      if (m.out) { // перевалилась и кувыркается наружу, а не вниз сквозь доски
        if (!k.fell) { const v = Math.hypot(m.vx, m.vy) || 1; k.nx = m.vx / v; k.nz = m.vy / v; } k.fell += dt; axis.set(k.nz, 0, -k.nx); k.roll.premultiply(turn.setFromAxisAngle(axis, Math.min(9, 4.5 + Math.hypot(m.vx, m.vy) * .25) * dt)); k.slip.multiplyScalar(1 - ease(dt, .12)); k.tip = 0;
      } else { // свесилась: кренится вокруг кромки и балансирует
        const over = m.air ? 0 : m.lean; k.fell = 0; if (over > 0) { k.nx = m.nx; k.nz = m.ny; } k.tip += ((over ? .1 + over * .5 : 0) - k.tip) * ease(dt, .05); const a = k.tip * (1 + (calm ? 0 : .22 * Math.sin(time * 15))), out = over * N.EDGE;
        axis.set(k.nz, 0, -k.nx); k.roll.setFromAxisAngle(axis, a); com.set(0, 1.3 * size, 0); pivot.set(-k.nx * out, 0, -k.nz * out); k.slip.copy(com).sub(pivot).applyQuaternion(k.roll).add(pivot).sub(com);
      }
    }
    com.set(0, 1.3 * size, 0); k.hold.quaternion.copy(k.roll); k.hold.position.copy(com).add(k.slip).sub(axis.copy(com).applyQuaternion(k.roll));
    k.body.rotation.set(k.lean.y, k.turn, -k.lean.x); k.body.scale.set(1 - k.squash * .6, 1 + k.squash, 1 - k.squash * .6).multiplyScalar(size); if (bomb) k.body.scale.multiplyScalar(1.05 + .06 * heat); k.foam.rotation.set(-k.lean.y * 1.5, 0, k.lean.x * 1.5);

    /* лицо */
    const brace = m.brace > 0 && !m.air, panic = !won && (m.out || m.air || bomb || m.lean > 0 || S.phase === 'play' && S.radius && N.edge(N.ARENAS[S.arena], S.radius, S.hole, m.x, m.y).d > -1.2), angry = !panic && !won && (brace || m.cool > 0 || charge > 0); let gx = 0, gy = 0, best = 1e9;
    for (const o of S.mugs) { if (o === m || o.out) continue; const d = Math.hypot(o.x - m.x, o.y - m.y); if (d < best) { best = d; gx = (o.x - m.x) / (d || 1); gy = (o.y - m.y) / (d || 1); } } if (won) gx = gy = 0;
    k.eyes.scale.y = k.blink < 0 ? .1 : brace ? .62 : panic ? 1.18 : 1; k.pupils.forEach((p, j) => { p.position.set((j ? .43 : -.43) + gx * .13, -gy * .12 + .02, .245); p.scale.setScalar(panic ? .13 : .2); });
    for (const b of k.brows) { const s = b.userData.s; b.position.set(s * .45, angry ? 1.87 : panic ? 2.08 : 2.05, 1.24); b.rotation.set(0, 0, Math.PI / 2 + s * (angry ? .42 : panic ? -.4 : -.2)); }
    k.mouths.shout.visible = panic || won; k.mouths.grit.visible = angry; k.mouths.smile.visible = !panic && !won && !angry;

    /* упор, круг под кружкой, корона */
    k.shell.opacity = clamp(m.brace * 5) * (m.air ? 0 : 1); k.hoop.opacity = k.shell.opacity; k.guard.visible = k.shell.opacity > 0; k.guard.scale.setScalar(size + .05 * Math.sin(time * 30) * (calm ? 0 : 1));
    k.base.visible = !m.out && S.phase !== 'intro' || S.phase === 'intro' && y < .5; k.base.position.y = .05 - y; k.base.scale.setScalar(size * (m.air ? 1 + m.h * .16 : won ? 1.35 : 1)); k.crown.visible = S.crown === m.id;
    const flick = calm ? 1 : 1 + .16 * Math.sin(time * 31 + i) + .1 * Math.sin(time * 47); k.fire.visible = m.pepper > 0; k.fire.scale.set(1, flick, 1); k.star.visible = m.swirl > 0; k.star.rotation.y = calm ? 0 : time * 3.2; k.buoy.visible = !!m.shield; k.frost.visible = m.ice > 0; if (m.ice > 0) k.beer.color.lerp(chill, .5);
    if (m.pepper > 0 && dt && Math.random() < dt * 9) fx.puff(m.x, y + 4 * size, m.y, '#d8ccd0', 1.6, .6, false, 1);
    if (bomb) { if (wick.parent !== k.body) k.body.add(wick); const left = clamp(S.bomb.left / N.FUSE, .02); wick.geometry.setDrawRange(0, Math.ceil(left * SEG) * 48); path.getPoint(Math.ceil(left * SEG) / SEG, tip); for (const s of [spark, core]) s.position.copy(tip); const f = .85 + .15 * Math.sin(time * 37) * Math.sin(time * 23); spark.scale.setScalar(3.6 * f); core.scale.setScalar(1.5 * f); }
  }
  return {
    draw(dt, time) { for (const [m, k] of live) if (!S.mugs.includes(m)) { k.root.visible = false; live.delete(m); spare.push(k); } wick.visible = !!S.bomb; if (S.bomb) throb += dt * Math.min(18, 7 + (1 - S.bomb.left / N.FUSE) * 12); S.mugs.forEach((m, i) => drawOne(m, i, dt, time)); },
    kick(id, v) { const k = live.get(S.mugs.find(m => m.id === id)); if (k) k.sv = Math.max(k.sv - v, -9); },
    spark(out) { return S.bomb && wick.parent && wick.parent.parent.parent.visible ? wick.localToWorld(out.copy(tip)) : null; },
    warm() { while (spare.length < 8) { const k = build(); k.root.visible = false; spare.push(k); } if (!wick.parent) spare[0].body.add(wick); },
    get throb() { return throb; },
  };
}
