import { FEEL } from './sim.js';
import { makeHands } from './shove.js';
// Предметы с настоящей физикой. Движок Rapier (lib/rapier.js), что где лежит: stuff.js, рисунок: props.js.
// Дед для движка это тело, которое не вращается. Скорость ему задаёт sim.js, а движок отвечает, насколько предметы не пустили: отсюда и чувствуется вес.
const MAN = 80, G = 30, PUSH = 75, { min, max, hypot, exp, abs } = Math; // вес деда, тяжесть, разгон деда: сила, с которой он толкает
// Кто с кем сталкивается. WALL стены, FULL обычный предмет, TIP домино, THIN доски и горки, STAND на это можно встать
const WALL = 1, FULL = 2, TIP = 4, THIN = 8, BODY = 16, LEGS = 32, CHEST = 64, STAND = 256, meet = (who, whom) => who << 16 | whom, ANY = FULL | TIP | THIN;
const FEET = [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]], FLY = .75;

const turned = (q, x, y, z) => { const a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x); return [x + q.w * a + q.y * c - q.z * b, y + q.w * b + q.z * a - q.x * c, z + q.w * c + q.x * b - q.y * a]; }, back = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const yaw = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }), LIE = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };

export async function makeThings(level) {
  const { default: R } = await import('./lib/rapier.js'); await R.init(); const { list, plates, keep } = level.stuff, world = new R.World({ x: 0, y: -G, z: 0 }), D = R.ColliderDesc, men = new Map(), loaded = new Set(), knocks = [], bulky = [];
  const rock = world.createRigidBody(R.RigidBodyDesc.fixed()), fixed = (d, rub = .6) => world.createCollider(d.setFriction(rub).setCollisionGroups(meet(WALL, ANY)), rock), { room } = level;
  for (const s of level.solids) fixed(D.cuboid((s.x1 - s.x0) / 2, (s.y1 - s.y0) / 2, (s.z1 - s.z0) / 2).setTranslation((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2));
  { const X = (room.x0 + room.x1) / 2, Z = (room.z0 + room.z1) / 2, W = (room.x1 - room.x0) / 2, L = (room.z1 - room.z0) / 2; for (const [x, z, w, l] of [[room.x0 - 1, Z, 1, L + 2], [room.x1 + 1, Z, 1, L + 2], [X, room.z0 - 1, W + 2, 1], [X, room.z1 + 1, W + 2, 1]]) fixed(D.cuboid(w, 20, l).setTranslation(x, 20, z)); } // за край локации предметы не улетают
  // Клин: снизу ровный, верх спускается от высоты h в сторону z
  const wedge = ([w, h, l]) => D.convexHull(new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, -w / 2, h, 0, w / 2, h, 0, -w / 2, 0, l, w / 2, 0, l])), prism = ([w, h, l]) => D.convexHull(new Float32Array([-w / 2, 0, -l / 2, w / 2, 0, -l / 2, -w / 2, 0, l / 2, w / 2, 0, l / 2, 0, h, -l / 2, 0, h, l / 2]));
  const shape = t => t.shape === 'box' ? D.cuboid(...t.size.map(v => v / 2)) : t.shape === 'ball' ? D.ball(t.r) : t.shape === 'wedge' ? wedge(t.size) : t.shape === 'stand' ? prism(t.size) : D.cylinder(t.h / 2, t.r);
  const byId = new Map();
  function born(t) {
    const kind = t.tip ? TIP : t.thin || t.shape === 'wedge' ? THIN : FULL, b = t.body = world.createRigidBody((t.fixed ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic()).setTranslation(t.home.x, t.home.y, t.home.z).setRotation(t.rest).setLinearDamping(t.air ?? .02).setAngularDamping(t.spin ?? .15).setGravityScale(t.light ?? 1).setCcdEnabled(!!t.fast));
    const c = world.createCollider(shape(t).setMass(t.mass).setFriction(t.rub).setRestitution(t.bounce).setCollisionGroups(meet(kind | (t.stand === false ? 0 : STAND), WALL | ANY | (kind === TIP ? CHEST : kind === THIN ? BODY : BODY | LEGS) | STAND)), b); byId.set(c.handle, t); t.id = c.handle;
    if (t.hinge) world.createImpulseJoint(R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), pin(t.home), b, true);
    t.p = { ...t.home }; t.q = { ...t.rest }; t.up = 1; t.v = { x: 0, y: 0, z: 0 }; if (!t.fixed) b.sleep();
  }
  const pins = new Map(), pin = ({ x, y, z }) => { const key = `${x} ${y} ${z}`; if (!pins.has(key)) pins.set(key, world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z))); return pins.get(key); }; // ось качелей
  list.forEach((t, i) => { const [x, y, z] = t.at; Object.assign(t, { i, home: { x, y, z }, rest: t.lie ? { ...LIE } : yaw(t.turn), fly: null, reach: t.shape === 'ball' ? t.r : t.shape === 'can' || t.shape === 'pin' ? hypot(t.r, t.h / 2) : hypot(...t.size) / 2 }); born(t); });
  const RAY = meet(0xffff, STAND), ray = new R.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), aim = (x, y, z, dx, dy, dz) => { Object.assign(ray.origin, { x, y, z }); Object.assign(ray.dir, { x: dx, y: dy, z: dz }); return ray; };

  /* ---------- руки ---------- */
  // Стены вплотную к предмету: чего касается и что рядом сбоку, если ехать по h. Отдаёт, куда стена его не пускает
  function walls(t, hx, hz) {
    const out = [], c = world.getCollider(t.id), p = t.body.translation(), q = t.body.rotation(), note = (n, k) => { const l = hypot(n.x, n.z); if (l > .85) out.push({ x: n.x / l * k, z: n.z / l * k }); };
    world.contactPairsWith(c, other => { if (other.parent()?.isFixed()) world.contactPair(c, other, (m, flipped) => { if (m.numContacts()) note(m.normal(), flipped ? 1 : -1); }); });
    for (const k of [1, -1]) { const x = hz * k, z = -hx * k, half = t.shape === 'box' ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]].reduce((s, v, i) => { const a = turned(q, ...v); return s + abs(a[0] * x + a[2] * z) * t.size[i] / 2; }, 0) : t.r, hit = world.castRayAndGetNormal(aim(p.x, p.y, p.z, x, 0, z), half + .07, true, undefined, meet(0xffff, WALL)); if (hit) note(hit.normal, 1); }
    return out;
  }
  const hands = makeHands({ turned, runs: [FEEL.run, FEEL.sneak], look: (x, y, z, dx, dz, far) => { const hit = world.castRayAndGetNormal(aim(x, y, z, dx, 0, dz), far, true, undefined, RAY); return hit && hit.timeOfImpact > 1e-4 ? { t: byId.get(hit.collider.handle), d: hit.timeOfImpact, n: hit.normal } : null; }, walls });

  /* ---------- дед как тело ---------- */
  function man(o) {
    let m = men.get(o); if (m) return m; const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x, o.y, o.z).lockRotations().enabledTranslations(true, false, true).setGravityScale(0).setCanSleep(false));
    const part = (who, whom, lo, hi, mass) => ({ groups: meet(who, whom), c: world.createCollider(D.cylinder((hi - lo) / 2, .4).setTranslation(0, (lo + hi) / 2, 0).setMass(mass).setFriction(0).setFrictionCombineRule(R.CoefficientCombineRule.Min).setRestitution(0).setCollisionGroups(meet(who, whom)), body) });
    part(LEGS, FULL, .05, .36, MAN); m = { body, low: null, tall: [part(BODY, FULL | THIN, .37, .85, 0), part(CHEST, TIP, 1.3, 1.55, 0)], short: [part(BODY, FULL | THIN, .2, .52, 0), part(CHEST, TIP, .3, .55, 0)] }; men.set(o, m); return m;
  }
  // Тяжесть того, кто стоит на предмете: добавляем её к весу самого предмета там, где ступни. Так качели и шары не дрожат
  function weigh(heroes) {
    const now = new Map(); for (const o of heroes) if (o.on && !o.on.thing.fixed && o.on.thing.body) now.set(o.on.thing, [...(now.get(o.on.thing) ?? []), o]);
    for (const t of loaded) if (!now.has(t)) { loaded.delete(t); shift(t, 0, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }); }
    for (const [t, on] of now) { const p = t.body.translation(), q = back(t.body.rotation()), feet = on.map(o => turned(q, o.x - p.x, o.y - p.y, o.z - p.z)), n = feet.length, mid = [0, 1, 2].map(k => feet.reduce((s, f) => s + f[k], 0) / n), far = k => feet.reduce((s, f) => s + (f[k] - mid[k]) ** 2, 0) * MAN; loaded.add(t);
      shift(t, MAN * n, { x: mid[0], y: mid[1], z: mid[2] }, { x: far(1) + far(2) + 2, y: far(0) + far(2) + 2, z: far(0) + far(1) + 2 });
      for (const o of on) if (o.bump) { t.body.applyImpulseAtPoint({ x: 0, y: -MAN * o.bump, z: 0 }, { x: o.x, y: o.y, z: o.z }, true); o.bump = 0; } }
    for (const o of heroes) if (!o.on) o.bump = 0;
  }
  // Середина тяжести сдвинулась, а скорость у движка записана для неё: пересчитываем, иначе предмет дёрнется
  function shift(t, mass, at, spread) { const b = t.body, own = t.mass, q = b.rotation(), p = b.translation(), k = mass / (mass + own), c = turned(q, at.x * k, at.y * k, at.z * k), v = b.velocityAtPoint({ x: p.x + c[0], y: p.y + c[1], z: p.z + c[2] }); b.setAdditionalMassProperties(mass, at, spread, { x: 0, y: 0, z: 0, w: 1 }, true); b.recomputeMassPropertiesFromColliders(); b.setLinvel(v, true); }

  function step(heroes, h) {
    weigh(heroes); hands.push(heroes, h); world.timestep = h;
    for (const o of heroes) { const m = man(o), { vx, vz } = o.grip ?? o; m.body.setTranslation({ x: o.x, y: o.y, z: o.z }, true); m.body.setLinvel({ x: vx, y: 0, z: vz }, true); if (m.low !== o.low) { m.low = o.low; for (const [parts, on] of [[m.tall, !o.low], [m.short, o.low]]) for (const { c, groups } of parts) c.setCollisionGroups(on ? groups : 0); } } // выключенную через setEnabled часть движок всё равно считает, поэтому убираем её из групп
    world.step();
    for (const o of heroes) { const { body } = man(o), p = body.translation(), v = body.linvel(), want = hypot(o.vx, o.vz), lost = o.grip ? o.load : want > .01 ? max(0, ((o.vx - v.x) * o.vx + (o.vz - v.z) * o.vz) / want) / (PUSH * h) : 0; o.load = (o.load ?? 0) + (min(1, lost) - (o.load ?? 0)) * (1 - exp(-h * 10)); if (o.load < .004) o.load = 0; o.dx = p.x - o.x; o.dz = p.z - o.z; o.vx = v.x; o.vz = v.z; }
  }
  // На чём стоит дед: самая высокая точка предметов под ступнями между top и bottom
  function support(o, top, bottom) {
    let best = null; for (const [dx, dz] of FEET) { const hit = world.castRayAndGetNormal(aim(o.x + dx, top, o.z + dz, 0, -1, 0), top - bottom, true, undefined, RAY); if (!hit || hit.timeOfImpact <= 1e-4 || hit.normal.y < .55) continue; const y = top - hit.timeOfImpact, thing = byId.get(hit.collider.handle); if (o.slam && thing.mass <= 20 && !thing.spring) continue; if (!best || y > best.y + .001) best = { y, thing, x: o.x + dx, z: o.z + dz }; } // ударом вниз лёгкое пробивает до пола
    if (!best) return null; const v = best.thing.body.velocityAtPoint({ x: best.x, y: best.y, z: best.z }), roll = best.thing.tip ? { x: 0, z: 0 } : best.thing.roll ? best.thing.body.linvel() : v; return Object.assign(best, { vx: roll.x, vy: v.y, vz: roll.z }); // домино под ногами падает само по себе и деда не везёт
  }
  // Высота предмета под дедом: для тени и для движений в воздухе
  function floor(o) { const hit = world.castRay(aim(o.x, o.y + .3, o.z, 0, -1, 0), 40, true, undefined, RAY); return hit && hit.timeOfImpact > 1e-4 ? o.y + .3 - hit.timeOfImpact : -Infinity; }
  // Сколько до тяжёлого предмета прямо по взгляду: у него дед упирается руками
  function ahead(o) { const hit = world.castRay(aim(o.x, o.y + (o.low ? .3 : .6), o.z, o.fx, 0, o.fz), 1.42, true, undefined, RAY); return hit && byId.get(hit.collider.handle).mass >= 40 ? hit.timeOfImpact : Infinity; }
  // Сколько до предмета, который можно толкать руками: руки поднимаются заранее
  function handy(o) { if (o.grip) return Infinity; const hit = world.castRay(aim(o.x, o.y + (o.low ? .3 : .6), o.z, o.fx, 0, o.fz), 1.42, true, undefined, RAY); return hit && byId.get(hit.collider.handle).grab ? hit.timeOfImpact : Infinity; }
  // Свободно ли по лучу от предметов: камере в трубе
  function clear(x, y, z, dx, dy, dz, len) { const hit = world.castRay(aim(x, y, z, dx, dy, dz), len, false, undefined, meet(0xffff, ANY)); return hit ? hit.timeOfImpact : len; }
  // Удар вниз: всё вокруг подбрасывает, лёгкое дальше
  function wave(o) { for (const t of list) { if (t.fixed || t.fly || t.hinge) continue; const p = t.body.translation(), dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz), gap = max(0, hypot(d, (p.y - o.y) * .6) - t.reach * .6); if (gap > 3.4) continue; const k = 11 * (1 - gap / 3.6) * min(1, 26 / t.mass) * t.mass, u = 1 / (d || 1); t.body.applyImpulse({ x: dx * u * k * .7, y: k * .75, z: dz * u * k * .7 }, true); } }
  // Прыгнул с предмета: предмет толкнуло вниз
  function kick(o, speed) { const t = o.on?.thing; if (t?.body && !t.fixed) t.body.applyImpulseAtPoint({ x: 0, y: -MAN * min(speed, 12) * .6, z: 0 }, { x: o.x, y: o.y, z: o.z }, true); }

  /* ---------- вернуть на место ---------- */
  function lift(t, wait = 0) { if (t.fixed || t.fly) return; hands.drop(men.keys(), t); t.fly = { t: -wait, p: { ...t.body.translation() }, q: { ...t.body.rotation() } }; loaded.delete(t); byId.delete(t.id); world.removeRigidBody(t.body); t.body = null; } // летит уже без тела, а на месте родится новое: у старого движок помнит прежние касания
  function reset(zone) { let n = 0; for (const t of list) if ((!zone || t.zone === zone) && !t.fixed) { if (t.fly) continue; const p = t.body.translation(), q = t.body.rotation(), r = t.rest; if (hypot(p.x - t.home.x, p.y - t.home.y, p.z - t.home.z) > .02 || abs(q.x * r.x + q.y * r.y + q.z * r.z + q.w * r.w) < .9999) lift(t, n++ * .012); } return n; }
  function fly(t, heroes, dt) {
    const f = t.fly; f.t += dt; const k = min(1, max(0, f.t / FLY)), s = k * k * (3 - 2 * k), { home, rest } = t, up = Math.sin(Math.PI * s) * 1.6, side = f.q.x * rest.x + f.q.y * rest.y + f.q.z * rest.z + f.q.w * rest.w < 0 ? -1 : 1; t.p = { x: f.p.x + (home.x - f.p.x) * s, y: f.p.y + (home.y - f.p.y) * s + up, z: f.p.z + (home.z - f.p.z) * s };
    const q = {}; let l = 0; for (const c of 'xyzw') { q[c] = f.q[c] + (rest[c] * side - f.q[c]) * s; l += q[c] ** 2; } l = Math.sqrt(l) || 1; for (const c of 'xyzw') q[c] /= l; t.q = q;
    if (k < 1 || heroes.some(o => hypot(o.x - home.x, o.z - home.z) < t.reach + .5 && o.y < home.y + t.reach && o.y + 1.2 > home.y - t.reach)) return; // кто-то стоит на его месте: ждёт, пока отойдёт
    t.fly = null; born(t);
  }

  // Раз в кадр: где что лежит, кто обо что стукнулся, кто встал на плиту. Кость домино щёлкает, когда наклонилась до соседней
  function frame(heroes, dt) {
    knocks.length = 0; bulky.length = 0; if (!dt) return; hands.feel(heroes, dt); for (const o of heroes) o.kicked = max(0, (o.kicked ?? 0) - dt);
    for (const t of list) {
      if (t.fly) { fly(t, heroes, dt); t.moved = true; continue; } const b = t.body; if (t.fixed) continue;
      if (!b.isSleeping()) { t.moved = true; t.p = b.translation(); t.q = b.rotation(); const v = b.linvel(), hit = hypot(v.x - t.v.x, v.y - t.v.y + G * (t.light ?? 1) * dt, v.z - t.v.z); if (hit > 1.6 + G * dt) knocks.push({ look: t.look, mass: t.mass, power: hit, x: t.p.x, y: t.p.y, z: t.p.z }); t.v = v; if (hit > 1.4 && (t.look === 'football' || t.look === 'beach' || t.look === 'bowl')) for (const o of heroes) if (!(o.kicked > 0) && hypot(o.x - t.p.x, o.z - t.p.z) < t.r + .6 && abs(t.p.y - o.y) < 1.1) { o.news.push('kick'); o.kicked = .35; } if (t.look === 'domino') { const up = 1 - 2 * (t.q.x ** 2 + t.q.z ** 2); if (t.up > .86 && up <= .86) knocks.push({ look: t.look, mass: t.mass, power: 6, x: t.p.x, y: t.p.y, z: t.p.z }); t.up = up; } if (t.p.y < -2 || !(abs(t.p.x) < 60)) lift(t); } else t.v = { x: 0, y: 0, z: 0 };
      if (t.big && hypot(t.v.x, t.v.y, t.v.z) < 2) { const e = t.shape === 'ball' ? [t.r, t.r, t.r] : [[1, 0, 0], [0, 1, 0], [0, 0, 1]].reduce((s, d, i) => turned(t.q, ...d.map(v => v * t.size[i] / 2)).map((v, k) => s[k] + abs(v)), [0, 0, 0]); bulky.push({ x0: t.p.x - e[0], x1: t.p.x + e[0], y0: t.p.y - e[1], y1: t.p.y + e[1], z0: t.p.z - e[2], z1: t.p.z + e[2] }); }
    }
    for (const p of plates) { const on = heroes.some(o => o.ground && o.y < .2 && hypot(o.x - p.x, o.z - p.z) < p.r); p.glow = max(0, (p.glow ?? 0) - dt * 1.5); if (on && !p.on) { p.glow = 1; if (reset(p.zone)) knocks.push({ look: 'plate', mass: 1, power: 9, x: p.x, y: 0, z: p.z }); } p.on = on; }
  }
  return { list, plates, keep, bulky, knocks, step, support, floor, ahead, handy, clear, wave, kick, reset, frame, world, men };
}
