import { FEEL } from './sim.js';
import { makeHands } from './shove.js';
import * as film from './plyonka-pol.js';
import { placeOf } from './places.js';
import { makeKola } from './kola.js'; // drop: вещь, которую вдвоём скидывают со стола
// Предметы с настоящей физикой. Движок Rapier (lib/rapier.js), что где лежит: stuff.js, рисунок: props.js.
// Дед для движка это тело, которое не вращается. Скорость ему задаёт sim.js, а движок отвечает, насколько предметы не пустили: отсюда и чувствуется вес.
const MAN = 80, G = 30, PUSH = 75, { min, max, hypot, exp, abs } = Math; // вес деда, тяжесть, разгон деда: сила, с которой он толкает
// Кто с кем сталкивается. WALL стены, FULL обычный предмет, TIP домино, THIN доски и горки, STAND на это можно встать, CHIP осколки стекла: падают на пол и на вещи, а деды, лучи камеры и рук их не замечают
const WALL = 1, FULL = 2, TIP = 4, THIN = 8, BODY = 16, LEGS = 32, CHEST = 64, STAND = 256, CHIP = 512, meet = (who, whom) => who << 16 | whom, ANY = FULL | TIP | THIN;
const FEET = [[0, 0], [.3, 0], [-.3, 0], [0, .3], [0, -.3]], FLY = .75, CRACK = 3.4; // CRACK: с какого расстояния удар вниз бьёт стекло, туда же доходит рябь

const turned = (q, x, y, z) => { const a = 2 * (q.y * z - q.z * y), b = 2 * (q.z * x - q.x * z), c = 2 * (q.x * y - q.y * x); return [x + q.w * a + q.y * c - q.z * b, y + q.w * b + q.z * a - q.x * c, z + q.w * c + q.x * b - q.y * a]; }, back = q => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });
const yaw = a => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) }), turn = (a, b) => ({ x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z }), LIE = { x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 };

const REST = Object.freeze({ x: 0, y: 0, z: 0 }); // скорость того, что лежит: одна на всех
export async function makeThings(level) {
  const { default: R } = await import('./lib/rapier.js'); await R.init(); const { list, plates, keep } = level.stuff, world = new R.World({ x: 0, y: -G, z: 0 }), D = R.ColliderDesc, men = new Map(), loaded = new Set(), knocks = [], bulky = [];
  const rock = world.createRigidBody(R.RigidBodyDesc.fixed()), fixed = (d, rub = .6) => world.createCollider(d.setFriction(rub).setCollisionGroups(meet(WALL, ANY | CHIP)), rock);
  for (const s of level.solids) fixed(s.q ? D.cuboid(...s.e).setTranslation(s.p.x, s.p.y, s.p.z).setRotation(s.q) : D.cuboid((s.x1 - s.x0) / 2, (s.y1 - s.y0) / 2, (s.z1 - s.z0) / 2).setTranslation((s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, (s.z0 + s.z1) / 2));
  for (const { room } of level.places ?? [level]) { const X = (room.x0 + room.x1) / 2, Z = (room.z0 + room.z1) / 2, W = (room.x1 - room.x0) / 2, L = (room.z1 - room.z0) / 2; for (const [x, z, w, l] of [[room.x0 - 1, Z, 1, L + 2], [room.x1 + 1, Z, 1, L + 2], [X, room.z0 - 1, W + 2, 1], [X, room.z1 + 1, W + 2, 1]]) fixed(D.cuboid(w, 20, l).setTranslation(x, 20, z)); } // за край локации предметы не улетают
  // Клин: снизу ровный, верх спускается от высоты h в сторону z
  const wedge = ([w, h, l]) => D.convexHull(new Float32Array([-w / 2, 0, 0, w / 2, 0, 0, -w / 2, h, 0, w / 2, h, 0, -w / 2, 0, l, w / 2, 0, l])), prism = ([w, h, l]) => D.convexHull(new Float32Array([-w / 2, 0, -l / 2, w / 2, 0, -l / 2, -w / 2, 0, l / 2, w / 2, 0, l / 2, 0, h, -l / 2, 0, h, l / 2]));
  const shape = t => t.shape === 'box' ? D.cuboid(...t.size.map(v => v / 2)) : t.shape === 'ball' ? D.ball(t.r) : t.shape === 'wedge' ? wedge(t.size) : t.shape === 'stand' ? prism(t.size) : D.cylinder(t.h / 2, t.r);
  const byId = new Map();
  function born(t) {
    const kind = t.tip ? TIP : t.thin || t.shape === 'wedge' ? THIN : FULL, b = t.body = world.createRigidBody((t.kin || t.drop ? R.RigidBodyDesc.kinematicPositionBased() : t.fixed || t.skin || t.pair || t.still ? R.RigidBodyDesc.fixed() : R.RigidBodyDesc.dynamic()).setTranslation(t.home.x, t.home.y, t.home.z).setRotation(t.rest).setLinearDamping(t.air ?? .02).setAngularDamping(t.spin ?? .15).setGravityScale(t.light ?? 1).setCcdEnabled(!!t.fast)); if (t.pair && !t.drop) { const along = Math.abs(turned(t.rest, 0, 1, 0)[2]) > .7; b.setEnabledTranslations(along, true, !along, false); b.setEnabledRotations(!along, false, along, false); } // катится прямо, как по рельсам
    if (t.heavy) b.setEnabledRotations(false, true, false, false); // стоит ровно, кренится только картинка (tip): иначе низ отстаёт от верха и снова упирается деду в живот
    const c = world.createCollider(shape(t).setMass(t.mass).setFriction(t.rub).setRestitution(t.bounce).setCollisionGroups(meet(kind | (t.stand === false ? 0 : STAND), WALL | ANY | CHIP | (t.film ? 0 : kind === TIP ? CHEST : kind === THIN ? BODY : BODY | LEGS) | STAND)), b); byId.set(c.handle, t); t.id = c.handle; t.extra = []; for (const [end, s] of [[t.neck, 1], [t.tail, -1]]) if (end) { const n = world.createCollider(D.cylinder(end.h / 2, end.r).setTranslation(0, (t.h + end.h) / 2 * s, 0).setMass(t.mass * .04).setFriction(t.rub).setRestitution(t.bounce).setCollisionGroups(c.collisionGroups()), b); byId.set(n.handle, t); t.extra.push(n.handle); }
    if (t.hinge) world.createImpulseJoint(R.JointData.revolute({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }), pin(t.home), b, true);
    t.p = { ...t.home }; t.q = { ...t.rest }; t.up = 1; t.v = { x: 0, y: 0, z: 0 }; if (t.drop) (t.rule ??= makeKola(t, { R, turned, times: turn, groups: meet(CHIP, WALL | ANY | CHIP), drop: q => hands.drop(men.keys(), q), table: placeOf(level, { x: t.home.x }).school ?? { x0: -1e9, x1: 1e9, z0: -1e9, z1: 1e9, y: -1e9 } })).born(); else if (!t.fixed) b.sleep();
  }
  const pins = new Map(), pin = ({ x, y, z }) => { const key = `${x} ${y} ${z}`; if (!pins.has(key)) pins.set(key, world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(x, y, z))); return pins.get(key); }; // ось качелей
  list.forEach((t, i) => { const [x, y, z] = t.at; Object.assign(t, { i, home: { x, y, z }, rest: t.lie ? turn(yaw(t.turn), LIE) : yaw(t.turn), place: placeOf(level, { x }), gone: 0, fly: null, reach: t.shape === 'ball' ? t.r : t.shape === 'can' || t.shape === 'pin' ? hypot(t.r, t.h / 2) : hypot(...t.size) / 2 }); born(t); });
  for (const t of list) { const long = t.shape === 'wedge' || t.shape === 'stand' ? [t.reach, t.reach, t.reach] : t.shape === 'box' ? t.size.map(v => v / 2) : t.shape === 'ball' ? [t.r, t.r, t.r] : [t.r, t.h / 2 + max(t.neck?.h ?? 0, t.tail?.h ?? 0), t.r], [a, b, c] = [[long[0], 0, 0], [0, long[1], 0], [0, 0, long[2]]].map(v => turned(t.rest, ...v)); t.room = [0, 1, 2].map(i => abs(a[i]) + abs(b[i]) + abs(c[i]) + (i === 1 ? 0 : .45)); } // сколько места вещь занимает дома, с запасом на деда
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
    m = { body, as: null, free: false, wild: 0, legs: [part(LEGS, FULL, .05, .36, MAN)], tall: [part(BODY, FULL | THIN, .37, .85, 0), part(CHEST, TIP, 1.3, 1.55, 0)], short: [part(BODY, FULL | THIN, .2, .52, 0), part(CHEST, TIP, .3, .55, 0)] }; men.set(o, m); return m;
  }
  // Деду вверх и вниз движок двигаться не даёт. Но дрезина и люлька не уступают, и если настил чуть задел ноги сверху, движок ищет выход вбок и выстреливает им через всю карту. Рядом с ними отпускаем: высоту после шага всё равно считает sim.js. И в прыжке тоже: пола под ногами нет, стукнулся головой о доску, вбок не уносит
  function loosen(o, m, h) { m.wild = max(0, m.wild - h); const free = m.wild > 0 || !o.ground || led.some(t => t.goal && hypot(o.x - t.goal.p.x, o.z - t.goal.p.z) < t.reach + 1.2 && abs(o.y - t.goal.p.y) < 3); if (free !== m.free) { m.free = free; m.body.setEnabledTranslations(true, free, true, true); } }
  // Тяжесть того, кто стоит на предмете: добавляем её к весу самого предмета там, где ступни. Так качели и шары не дрожат
  function weigh(heroes) {
    const now = new Map(); for (const o of heroes) if (o.on && !o.on.thing.fixed && !o.on.thing.kin && !o.on.thing.drop && o.on.thing.body && !o.on.thing.body.isFixed()) now.set(o.on.thing, [...(now.get(o.on.thing) ?? []), o]);
    for (const t of loaded) if (!now.has(t)) { loaded.delete(t); shift(t, 0, { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }); }
    for (const [t, on] of now) { const p = t.body.translation(), q = back(t.body.rotation()), feet = on.map(o => turned(q, o.x - p.x, o.y - p.y, o.z - p.z)), n = feet.length, mid = [0, 1, 2].map(k => feet.reduce((s, f) => s + f[k], 0) / n), far = k => feet.reduce((s, f) => s + (f[k] - mid[k]) ** 2, 0) * MAN; loaded.add(t);
      shift(t, MAN * n, { x: mid[0], y: mid[1], z: mid[2] }, { x: far(1) + far(2) + 2, y: far(0) + far(2) + 2, z: far(0) + far(1) + 2 });
      for (const o of on) if (o.bump) { t.body.applyImpulseAtPoint({ x: 0, y: -MAN * o.bump, z: 0 }, { x: o.x, y: o.y, z: o.z }, true); o.bump = 0; } }
    for (const o of heroes) if (!o.on) o.bump = 0;
  }
  // Середина тяжести сдвинулась, а скорость у движка записана для неё: пересчитываем, иначе предмет дёрнется
  function shift(t, mass, at, spread) { const b = t.body, own = t.mass, q = b.rotation(), p = b.translation(), k = mass / (mass + own), c = turned(q, at.x * k, at.y * k, at.z * k), v = b.velocityAtPoint({ x: p.x + c[0], y: p.y + c[1], z: p.z + c[2] }); b.setAdditionalMassProperties(mass, at, spread, { x: 0, y: 0, z: 0, w: 1 }, true); b.recomputeMassPropertiesFromColliders(); b.setLinvel(v, true); }

  // Для двоих (pair): один упирается, а она стоит как вкопанная. Взялись двое и толкают в одну сторону: поехала. Кто-то бросил: снова встала
  const heavy = list.filter(t => t.pair && !t.drop), rolls = list.filter(t => t.drop).map(t => t.rule), led = list.filter(t => t.kin); // led: едут сами, куда скажет вещь с точками (goal из lyulka.js и drezina.js)
  function yoke(heroes) { for (const t of heavy) { const b = t.body; if (!b) continue; const team = heroes.filter(o => o.grip?.t === t && o.grip.s > 0 && o.grip.power > .6).map(o => o.grip.a), go = team.length > 1 && team.every(a => Math.cos(a - team[0]) > .5); if (go !== b.isFixed()) continue; if (!go) { b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); t.p = b.translation(); t.q = b.rotation(); t.v = { x: 0, y: 0, z: 0 }; t.moved = true; } b.setBodyType(go ? R.RigidBodyType.Dynamic : R.RigidBodyType.Fixed, true); } }

  // Один упёрся: подаётся на палец и тут же возвращается, видно, что не прибита, а силы не хватает. Качается только картинка. Доехала до стены: не качается, дальше некуда
  function strain(t, heroes, dt) {
    const b = t.body; if (!b?.isFixed()) { t.sway = 0; return; } const one = heroes.find(o => o.grip?.t === t && o.grip.s > 0), s = t.sway ?? 0; if (one) { t.swayA = one.grip.a; t.swayT = (t.swayT ?? 0) + dt; } else { t.swayT = 0; if (s < .002) { if (s) { t.sway = 0; t.p = b.translation(); t.q = b.rotation(); t.moved = true; } return; } }
    const at = b.translation(), wall = one && world.castRay(aim(at.x, at.y, at.z, Math.sin(one.grip.a), 0, Math.cos(one.grip.a)), (t.r ?? 1) + .15, true, undefined, meet(0xffff, WALL)), goal = one && !wall ? .12 * one.grip.power * (.55 + .45 * Math.sin(t.swayT * 8 - 1.5)) : 0, k = t.sway = s + (goal - s) * (1 - exp(-dt * 16)), x = Math.sin(t.swayA), z = Math.cos(t.swayA), p = b.translation(), a = k / (t.r ?? 1) / 2, w = Math.sin(a); t.p = { x: p.x + x * k, y: p.y, z: p.z + z * k }; t.q = turn({ x: z * w, y: 0, z: -x * w, w: Math.cos(a) }, b.rotation()); t.moved = true;
  }

  // Еле держится на краю (perch: { r: с какого расстояния, x, z: куда вываливается }): пока рядом кто-то живой, покачивается и постукивает, будто вот-вот выпадет. Качается только картинка, тело спит на месте, поэтому толкают его как всё остальное
  const perched = list.filter(t => t.perch), LURCH = 2.3;
  function teeter(t, heroes, dt) {
    const b = t.body; if (!b) { t.rock = 0; return; } const { r, x = 0, z = 0 } = t.perch, p = b.translation(), h = t.home, still = b.isSleeping() && hypot(p.x - h.x, p.y - h.y, p.z - h.z) < .3, near = still && heroes.some(o => !o.dead && hypot(o.x - h.x, o.z - h.z) < r && abs(o.y - h.y) < 4);
    if (!near && !t.rock) return; t.rock = (t.rock ?? 0) + ((near ? 1 : 0) - (t.rock ?? 0)) * (1 - exp(-dt * (near ? 4 : 16))); if (!near && t.rock < .01) { t.rock = 0; t.p = p; t.q = b.rotation(); t.moved = true; return; }
    const was = t.beat ?? LURCH * .7, beat = t.beat = (was + dt) % LURCH; if (beat < was) knocks.push({ look: t.look, mass: 14, power: 3, ...p }); // качнулся: стукнул о рейку
    const d = .42 * t.rock * exp(-beat * 1.5) * Math.sin(beat * 8), a = d / t.r / 2, w = Math.sin(a); t.p = { x: p.x + x * d, y: p.y, z: p.z + z * d }; t.q = turn({ x: z * w, y: 0, z: -x * w, w: Math.cos(a) }, b.rotation()); t.moved = true;
  }

  // Гнездо (nest: { x, z, turn, r: [по x, по z] }): доехала сюда, последние сантиметры съезжает сама, встаёт ровно, и дальше её не сдвинуть ни с какой стороны: села между соседями. Толкают ещё: подаётся на палец и возвращается. Унесло на место: снова свободна
  const nests = list.filter(t => t.nest);
  function sit(t, heroes, dt) {
    const b = t.body, n = t.nest; if (!b) { n.k = 0; return; } const { x, z, turn: a = 0, r } = n, y = t.home.y;
    if (!n.k) { const p = b.translation(), [w, , d] = t.size; if (abs(p.x - x) > r[0] || abs(p.z - z) > r[1] || abs(p.y - y) > .8 || heroes.some(o => !o.dead && o.y < y && abs(o.x - x) < w / 2 + .3 && abs(o.z - z) < d / 2 + .3)) return; // кто-то стоит на её месте: ждёт, пока отойдёт
      const q = b.rotation(), one = yaw(a), two = yaw(a + Math.PI), dot = e => q.x * e.x + q.y * e.y + q.z * e.z + q.w * e.w, to = abs(dot(one)) >= abs(dot(two)) ? one : two, side = dot(to) < 0 ? -1 : 1; Object.assign(n, { k: 1e-6, p: { ...p }, q: { ...q }, to: { x: to.x * side, y: to.y * side, z: to.z * side, w: to.w * side }, secs: max(.16, hypot(p.x - x, p.z - z) / 5), push: 0, time: 0 }); b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); b.setBodyType(R.RigidBodyType.Fixed, true); }
    if (n.k < 1) { n.k = min(1, n.k + dt / n.secs); const k = 1 - (1 - n.k) ** 2, q = {}; let l = 0; for (const c of 'xyzw') { q[c] = n.q[c] + (n.to[c] - n.q[c]) * k; l += q[c] ** 2; } l = Math.sqrt(l) || 1; for (const c of 'xyzw') q[c] /= l; t.p = { x: n.p.x + (x - n.p.x) * k, y: n.p.y + (y - n.p.y) * k, z: n.p.z + (z - n.p.z) * k }; t.q = q; b.setTranslation(t.p, true); b.setRotation(t.q, true); t.v = { x: 0, y: 0, z: 0 }; t.moved = true; if (n.k === 1) knocks.push({ look: t.look, mass: t.mass, power: 6, ...t.p }); return; }
    const one = heroes.find(o => o.grip?.t === t && o.grip.s > 0); if (one) { n.a = one.grip.a; n.time += dt; } else n.time = 0; const goal = one ? .05 * one.grip.power * (.55 + .45 * Math.sin(n.time * 8 - 1.5)) : 0, was = n.push; if (!goal && was < .001) { if (was) { n.push = 0; t.p = { x, y, z }; t.moved = true; } return; }
    n.push += (goal - was) * (1 - exp(-dt * 16)); t.p = { x: x + Math.sin(n.a) * n.push, y, z: z + Math.cos(n.a) * n.push }; t.moved = true;
  }

  // Высокая и тяжёлая (heavy): от рук верх кренится вперёд, тормозит о скатерть и качается назад. Качается только картинка вокруг нижнего ребра, тело стоит ровно
  const tippy = list.filter(t => t.heavy && t.size);
  function tip(t, heroes, dt) {
    const b = t.body, l = t.leanBy ??= { x: 0, z: 0, vx: 0, vz: 0, wx: 0, wz: 0 }; if (!b || t.nest?.k && !(abs(l.x) + abs(l.z) > .002)) { l.x = l.z = l.vx = l.vz = l.wx = l.wz = 0; return; } const v = t.nest?.k ? { x: 0, z: 0 } : b.linvel(), one = !t.nest?.k && heroes.find(o => o.grip?.t === t && o.grip.s > 0), n = Math.ceil(dt * 240) || 1, d = dt / n;
    for (const [q, w, u] of [['x', 'wx', 'vx'], ['z', 'wz', 'vz']]) { const push = one ? .05 * one.grip.power * (q === 'x' ? Math.sin(one.grip.a) : Math.cos(one.grip.a)) : 0, kick = clampLean((v[q] - l[w]) * .15); l[w] = v[q]; l[u] -= kick; for (let i = 0; i < n; i++) { l[u] += ((push - l[q]) * 95 - l[u] * 5) * d; l[q] = max(-.13, min(.13, l[q] + l[u] * d)); } }
    const a = hypot(l.x, l.z); if (a < .0008) return; const p = b.translation(), H = t.size[1] / 2, W = min(t.size[0], t.size[2]) / 2, x = l.x / a, z = l.z / a, s = Math.sin(a / 2), q = turn({ x: z * s, y: 0, z: -x * s, w: Math.cos(a / 2) }, b.rotation()), up = Math.sin(a) * W - H * (1 - Math.cos(a)), far = Math.sin(a) * H + W * (1 - Math.cos(a)); t.p = { x: p.x + x * far, y: p.y + up, z: p.z + z * far }; t.q = q; t.moved = true;
  }
  const clampLean = v => max(-.4, min(.4, v));

  function step(heroes, h) {
    weigh(heroes); yoke(heroes); for (const k of rolls) k.before(heroes, h); hands.push(heroes, h); world.timestep = h; film.step(films, heroes, h); for (const t of led) if (t.goal && t.body) { const p = t.body.translation(), g = t.goal.p; if (hypot(p.x - g.x, p.y - g.y, p.z - g.z) > 2.5) t.body.setTranslation(g, true); /* перенесли, а не проехала: никого не сбивает */ t.body.setNextKinematicTranslation(t.goal.p); t.body.setNextKinematicRotation(t.goal.q); }
    for (const o of heroes) { const m = man(o), { vx, vz } = o.grip ?? o; loosen(o, m, h); m.body.setTranslation({ x: o.x, y: o.y, z: o.z }, true); m.body.setLinvel({ x: vx, y: 0, z: vz }, true); const as = o.dead || o.seat ? 'none' : o.low ? 'short' : 'tall'; if (m.as !== as) { m.as = as; for (const [parts, on] of [[m.legs, as !== 'none'], [m.tall, as === 'tall'], [m.short, as === 'short']]) for (const { c, groups } of parts) c.setCollisionGroups(on ? groups : 0); } } // выключенную через setEnabled часть движок всё равно считает, поэтому убираем её из групп
    world.step(); for (const k of rolls) k.after(h);
    for (const o of heroes) { if (o.dead || o.seat) continue; const m = man(o), { body } = m, p = body.translation(), v = body.linvel(), want = hypot(o.vx, o.vz), most = max(40, want * 1.5); if (!(max(hypot(v.x, v.z), hypot(p.x - o.x, p.z - o.z) / h) < most)) { o.dx = o.dz = 0; m.wild = .3; continue; } /* так не толкают: этому касанию не верим. Скорость бывает и ноль, а перенесло за сто клеток */ const lost = o.grip ? o.load : want > .01 ? max(0, ((o.vx - v.x) * o.vx + (o.vz - v.z) * o.vz) / want) / (PUSH * h) : 0; o.load = (o.load ?? 0) + (min(1, lost) - (o.load ?? 0)) * (1 - exp(-h * 10)); if (o.load < .004) o.load = 0; o.dx = p.x - o.x; o.dz = p.z - o.z; o.vx = v.x; o.vz = v.z; }
  }
  // На чём стоит дед: самая высокая точка предметов под ступнями между top и bottom
  function support(o, top, bottom) {
    let best = null; const through = o.slam && new Set(), left = through ? c => !through.has(c.handle) : undefined; // through: что удар вниз пробивает насквозь, до пола или до тяжёлого
    for (const [dx, dz] of FEET) {
      const x = o.x + dx, z = o.z + dz, down = () => world.castRayAndGetNormal(aim(x, top, z, 0, -1, 0), top - bottom, true, undefined, RAY, undefined, undefined, left); let hit = down(), thing = hit && byId.get(hit.collider.handle);
      while (through && hit && (thing.glass || thing.mass <= 20 && !thing.spring)) { through.add(hit.collider.handle); if (hit.timeOfImpact > 1e-4) { if (thing.glass) crack(thing, { x, y: top - hit.timeOfImpact, z }, true); else if (thing.film) rip(thing, { x, y: top - hit.timeOfImpact, z }, o); else if (thing.skin) torn.set(thing, { x, y: top - hit.timeOfImpact, z }); } hit = down(); thing = hit && byId.get(hit.collider.handle); }
      if (!hit || hit.timeOfImpact <= 1e-4 || hit.normal.y < .55 || thing.skin && !thing.body.isFixed()) continue; const y = thing.film ? film.tread(thing, o) : top - hit.timeOfImpact; if (!best || y > best.y + .001) best = { y, thing, x, z };
    }
    if (!best) return null; const v = best.thing.body.velocityAtPoint({ x: best.x, y: best.y, z: best.z }), roll = best.thing.tip ? { x: 0, z: 0 } : best.thing.roll ? best.thing.body.linvel() : v; return Object.assign(best, { vx: roll.x, vy: v.y, vz: roll.z }); // домино под ногами падает само по себе и деда не везёт
  }
  // Плёнка, которая рвётся (film): держит с прогибом (plyonka-pol.js), и дед телом о неё не цепляется, она у него под ступнями. Пробили ударом вниз: тела больше нет, есть broken, как у стекла, а лоскуты рисует plyonka-scena.js
  // broken: at куда пришёлся удар (середина деда, а если она над рамой, то ступня, которая попала), v с какой скоростью он летел, by он сам, остальное как у стекла
  const films = list.filter(t => t.film), rips = new Map(), rip = (t, p, o) => { if (rips.has(t)) return; world.getCollider(t.id).setCollisionGroups(0); rips.set(t, { at: p, near: p, direct: true, v: { x: 0, y: o.vy, z: 0 }, by: o }); };
  function split() { for (const [t, hit] of rips) if (t.body) { t.broken = { ...hit, p: { ...t.body.translation() }, q: { ...t.body.rotation() }, age: 0, back: 0, call: false }; out(t); } rips.clear(); }
  // Плёнка (skin) держит, как пол, пока её не пробили ударом вниз. Пробили: её срывает и отбрасывает туда, куда смотрит skin: [x, z], и на сорванной уже не постоять. Вернули на место: снова целая
  const torn = new Map(); function tear() { for (const [t, at] of torn) if (t.body?.isFixed()) { if (t.part === 'kryshka') { t.broken = { at, near: at, direct: true, p: { ...t.home }, q: { ...t.rest }, v: { x: 0, y: 0, z: 0 }, age: 0, back: 0, call: false }; out(t); knocks.push({ look: t.look, mass: 40, power: 9, ...at }); continue; } /* картон рвётся и остаётся висеть: stol-karton.js */ t.body.setBodyType(R.RigidBodyType.Dynamic, true); t.body.setLinvel({ x: t.skin[0] * 9, y: 10, z: t.skin[1] * 9 }, true); t.body.setAngvel({ x: t.skin[1] * 7, y: 1.5, z: -t.skin[0] * 7 }, true); knocks.push({ look: t.look, mass: 40, power: 9, x: t.p.x, y: t.p.y, z: t.p.z }); } torn.clear(); }
  // Стекло (glass: true, а still: true значит ещё и не сдвинуть) держит, как всё остальное, пока в него или рядом не ударили вниз. Разбилось: тела больше нет, есть broken, по нему осколки рисует steklo-vid.js
  // broken: at куда пришёлся удар (рядом: где приземлился дед), near ближайшая к нему точка стекла, direct прямо в него, p и q где стояло, v с какой скоростью ехало, age сколько секунд назад, back 0..1 собирается обратно
  const glass = list.filter(t => t.glass), cracks = new Map(), crack = (t, at, direct, near = at) => { if (!cracks.has(t)) for (const id of [t.id, ...t.extra]) world.getCollider(id).setCollisionGroups(0); if (!cracks.get(t)?.direct) cracks.set(t, { at, near, direct }); }; // не держит и не толкает сразу, а тела не станет в конце кадра
  function burst() { for (const [t, hit] of cracks) if (t.body) { const p = { ...t.body.translation() }, q = { ...t.body.rotation() }; t.broken = { ...hit, p, q, v: { ...t.body.linvel() }, age: 0, back: 0, call: false }; out(t); knocks.push({ look: 'glass', mass: t.mass, power: 9, x: p.x, y: p.y, z: p.z }); } cracks.clear(); }
  // Ближайшая к удару точка вещи и сколько до неё: длинное стекло бьётся и с краю
  function edge(t, x, y, z, p = t.body.translation(), q = t.body.rotation()) { const l = turned(back(q), x - p.x, y - p.y, z - p.z), cut = (v, e) => max(-e, min(e, v)), far = t.shape === 'ball' ? hypot(...l) : hypot(l[0], l[2]), k = min(1, t.r / (far || 1)), c = t.shape === 'box' ? l.map((v, i) => cut(v, t.size[i] / 2)) : t.shape === 'ball' ? l.map(v => v * k) : [l[0] * k, cut(l[1], t.h / 2), l[2] * k], w = turned(q, ...c); return [hypot(l[0] - c[0], l[1] - c[1], l[2] - c[2]), { x: p.x + w[0], y: p.y + w[1], z: p.z + w[2] }]; }
  // Кто стоит на месте вставшего листа, того он мягко отодвигает в свою сторону, а если там сразу стена, то в другую: иначе напарник, прислонившийся к листу, держал бы его в трещинах. Лежачий лист (пол) ждёт, пока из него уйдут, а кто стоит вровень на раме, тот не мешает
  function busy(t, heroes) { if (t.film) return heroes.some(o => film.astride(t, o)); let shut = false; for (const o of heroes) { if (!t.still || t.shape !== 'box' || abs(t.rest.w) < .9999) { if (edge(t, o.x, o.y + .6, o.z, t.home, t.rest)[0] < .75) shut = true; continue; } const { x, y, z } = t.home, [a, b, c] = t.size; if (o.y > y + b / 2 - .05 || o.y + 1.2 < y - b / 2 || hypot(max(0, abs(o.x - x) - a / 2), max(0, abs(o.z - z) - c / 2)) > .46) continue; shut = true; if (min(a, c) > b || o.dead || o.seat) continue; const n = (a < c ? o.x < x : o.z < z) ? -1 : 1, wall = world.castRay(a < c ? aim(x, o.y + .5, o.z, n, 0, 0) : aim(o.x, o.y + .5, z, 0, 0, n), .9, true, undefined, meet(0xffff, WALL)), way = wall ? -n : n, v = 3 - (a < c ? o.vx : o.vz) * way; if (v > 0) o[a < c ? 'vx' : 'vz'] += way * v; } return shut; }
  function mend(t, heroes, dt) { const b = t.broken; b.age += dt; if (!b.call || (b.wait -= dt) > 0) return; b.back = min(1, b.back + dt / FLY); if (b.back === 1 && !busy(t, heroes)) { t.broken = null; born(t); t.moved = true; } }
  // Высота предмета под дедом: для тени и для движений в воздухе
  function floor(o) { const deep = o.on?.thing.film ? film.sink(o.on.thing, o) : 0, hit = world.castRay(aim(o.x, o.y + .3 + deep, o.z, 0, -1, 0), 40, true, undefined, RAY); return hit && hit.timeOfImpact > 1e-4 ? o.y + .3 - hit.timeOfImpact : -Infinity; }
  // Над присевшим висит то, что само не сдвинется (ручка скалки): встать нельзя, пока не выползет
  function over(o) { for (const [dx, dz] of FEET) { const hit = world.castRay(aim(o.x + dx * 1.35, o.y + .5, o.z + dz * 1.35, 0, 1, 0), .4, true, undefined, RAY), t = hit && byId.get(hit.collider.handle); if (t && (t.pair || !t.body.isDynamic())) return true; } return false; }
  // Низ того, что нависает над присевшим: для движений, чтобы пригнул голову. Под ручку скалки пригибается заранее, не доходя
  function lid(o) { let low = Infinity; for (const far of [1.35, 2.8]) for (const [dx, dz] of FEET) { const hit = world.castRay(aim(o.x + dx * far, o.y + .5, o.z + dz * far, 0, 1, 0), .5, true, undefined, RAY), t = hit && hit.timeOfImpact > 1e-4 && byId.get(hit.collider.handle); if (t && (t.pair || far < 2 && !t.body.isDynamic())) low = min(low, o.y + .5 + hit.timeOfImpact); } return low; }
  // Лист над головой, пока он цел, такой же потолок, как и стена: снизу сквозь стекло не прыгнуть. top: где окажется макушка, tall: рост
  const stills = list.filter(t => t.still && t.shape === 'box'); function roof(o, top, tall) { let low = film.lid(films, o, top, tall); for (const t of stills) { if (!t.body || cracks.has(t)) continue; const { x, y, z } = t.home, [a, b, c] = t.size, y0 = y - b / 2; if (y0 < low && y0 < top && y0 > o.y + tall - .05 && abs(o.x - x) < a / 2 + .42 && abs(o.z - z) < c / 2 + .42) low = y0; } return low; }
  // Сколько до тяжёлого предмета прямо по взгляду: у него дед упирается руками
  function ahead(o) { const hit = world.castRay(aim(o.x, o.y + (o.low ? .3 : .6), o.z, o.fx, 0, o.fz), 1.42, true, undefined, RAY); return hit && byId.get(hit.collider.handle).mass >= 40 ? hit.timeOfImpact : Infinity; }
  // Сколько до предмета, который можно толкать руками: руки поднимаются заранее
  function handy(o) { if (o.grip) return Infinity; const hit = world.castRay(aim(o.x, o.y + (o.low ? .3 : .6), o.z, o.fx, 0, o.fz), 1.42, true, undefined, RAY); return hit && byId.get(hit.collider.handle).grab ? hit.timeOfImpact : Infinity; }
  // Свободно ли по лучу от предметов: камере в трубе
  // Глазами камеры из a в b: закрывает ли предмет дорогу. Тот, внутри которого камера, не в счёт: изнутри его не видно
  function hides(a, b) { const v = b.map((q, i) => q - a[i]), l = Math.hypot(...v) || 1; let shut = false; world.intersectionsWithRay(aim(...a, v[0] / l, v[1] / l, v[2] / l), l, true, hit => { shut = hit.timeOfImpact > 1e-4 && !byId.get(hit.collider.handle)?.glass; return !shut; }, undefined, meet(0xffff, ANY)); return shut; }
  function inside(x, y, z) { let hit = false; world.intersectionsWithPoint({ x, y, z }, c => { hit = !byId.get(c.handle)?.glass; return !hit; }, undefined, meet(0xffff, ANY)); return hit; }
  function clear(x, y, z, dx, dy, dz, len) { const hit = world.castRay(aim(x, y, z, dx, dy, dz), len, false, undefined, meet(0xffff, ANY)); return hit ? hit.timeOfImpact : len; }
  // Удар вниз: всё вокруг подбрасывает, лёгкое дальше, а стекло бьётся. under: оно этажом ниже, под сплошным полом, туда не достаёт
  function wave(o, floor = o.y) { for (const t of list) { if (!t.body || t.fixed || t.kin || t.hinge) continue; if (t.drop) { t.rule.bump(o); continue; } if (t.glass) { const [d, near] = edge(t, o.x, floor, o.z), under = near.y < floor - .3 && world.castRay(aim(near.x, near.y + .02, near.z, 0, 1, 0), floor - near.y, true, undefined, meet(0xffff, WALL)); if (d < CRACK && !under) { crack(t, { x: o.x, y: floor, z: o.z }, false, near); continue; } } const p = t.body.translation(), dx = p.x - o.x, dz = p.z - o.z, d = hypot(dx, dz), gap = max(0, hypot(d, (p.y - o.y) * .6) - t.reach * .6); if (gap > 3.4) continue; const k = 11 * (1 - gap / 3.6) * min(1, 26 / t.mass) * t.mass, u = 1 / (d || 1); t.body.applyImpulse({ x: dx * u * k * .7, y: k * .75, z: dz * u * k * .7 }, true); } }
  // Прыгнул с предмета: предмет толкнуло вниз
  function kick(o, speed) { const t = o.on?.thing; if (t?.body && !t.fixed) t.body.applyImpulseAtPoint({ x: 0, y: -MAN * min(speed, 12) * .6, z: 0 }, { x: o.x, y: o.y, z: o.z }, true); }

  /* ---------- вернуть на место ---------- */
  function out(t) { hands.drop(men.keys(), t); loaded.delete(t); byId.delete(t.id); for (const n of t.extra) byId.delete(n); world.removeRigidBody(t.body); t.body = null; }
  function lift(t, wait = 0) { if (t.fixed || t.kin || !t.body) return; t.fly = { t: -wait, p: { ...t.body.translation() }, q: { ...t.body.rotation() } }; out(t); } // летит уже без тела, а на месте родится новое: у старого движок помнит прежние касания
  function reset(zone) { let n = 0; for (const t of list) if ((!zone || t.zone === zone) && !t.fixed && !t.kin) { if (t.fly) continue; if (t.broken) { if (!t.broken.call) Object.assign(t.broken, { call: true, wait: n++ * .012 }); continue; } const p = t.body.translation(), q = t.body.rotation(), r = t.rest; if (hypot(p.x - t.home.x, p.y - t.home.y, p.z - t.home.z) > .02 || abs(q.x * r.x + q.y * r.y + q.z * r.z + q.w * r.w) < .9999) lift(t, n++ * .012); } return n; }
  function fly(t, heroes, dt) {
    const f = t.fly; f.t += dt; const k = min(1, max(0, f.t / FLY)), s = k * k * (3 - 2 * k), { home, rest } = t, up = Math.sin(Math.PI * s) * 1.6, side = f.q.x * rest.x + f.q.y * rest.y + f.q.z * rest.z + f.q.w * rest.w < 0 ? -1 : 1; t.p = { x: f.p.x + (home.x - f.p.x) * s, y: f.p.y + (home.y - f.p.y) * s + up, z: f.p.z + (home.z - f.p.z) * s };
    const q = {}; let l = 0; for (const c of 'xyzw') { q[c] = f.q[c] + (rest[c] * side - f.q[c]) * s; l += q[c] ** 2; } l = Math.sqrt(l) || 1; for (const c of 'xyzw') q[c] /= l; t.q = q;
    if (k < 1 || heroes.some(o => t.drop ? t.rule.taken(o) : abs(o.x - home.x) < t.room[0] && abs(o.z - home.z) < t.room[2] && o.y < home.y + t.room[1] && o.y + 1.2 > home.y - t.room[1])) return; // кто-то стоит на его месте: ждёт, пока отойдёт. Место самой вещи, а не круг по её диагонали: у пачки сока круг был пять клеток, и дед проходил её насквозь
    t.fly = null; born(t);
  }

  // Раз в кадр: где что лежит, кто обо что стукнулся, кто встал на плиту. Кость домино щёлкает, когда наклонилась до соседней
  function frame(heroes, dt) {
    knocks.length = 0; bulky.length = 0; if (!dt) return; tear(); split(); burst(); hands.feel(heroes, dt); for (const o of heroes) o.kicked = max(0, (o.kicked ?? 0) - dt);
    for (const t of list) {
      if (t.broken) { mend(t, heroes, dt); continue; } if (t.fly) { fly(t, heroes, dt); t.moved = true; continue; } const b = t.body; if (t.drop) { t.rule.frame(dt); if (!t.fallen) bulky.push(t.rule.box()); continue; } if (t.fixed) continue; if (t.kin) { t.p = b.translation(); t.q = b.rotation(); t.moved = true; continue; } t.gone = t.p.y < (t.below ?? (t.place.top ?? -9) - 1.5) ? t.gone + dt : 0; if (t.gone > 2.6) { lift(t); continue; } // упало со стола: полежит на полу и вернётся
      if (!b.isSleeping()) { t.moved = true; t.p = b.translation(); t.q = b.rotation(); const v = b.linvel(), hit = hypot(v.x - t.v.x, v.y - t.v.y + G * (t.light ?? 1) * dt, v.z - t.v.z); if (hit > 1.6 + G * dt) knocks.push({ look: t.look, mass: t.mass, power: hit, x: t.p.x, y: t.p.y, z: t.p.z }); t.v = v; if (hit > 1.4 && (t.look === 'football' || t.look === 'beach' || t.look === 'bowl')) for (const o of heroes) if (!(o.kicked > 0) && hypot(o.x - t.p.x, o.z - t.p.z) < t.r + .6 && abs(t.p.y - o.y) < 1.1) { o.news.push('kick'); o.kicked = .35; } if (t.look === 'domino') { const up = 1 - 2 * (t.q.x ** 2 + t.q.z ** 2); if (t.up > .86 && up <= .86) knocks.push({ look: t.look, mass: t.mass, power: 6, x: t.p.x, y: t.p.y, z: t.p.z }); t.up = up; } const { room } = t.place; if (t.p.y < -2 || t.p.x < room.x0 - 9 || t.p.x > room.x1 + 9) lift(t); } else t.v = REST;
      if (t.big && (hypot(t.v.x, t.v.y, t.v.z) < 2 || heroes.some(o => o.grip?.t === t))) { const e = t.shape === 'ball' ? [t.r, t.r, t.r] : [[1, 0, 0], [0, 1, 0], [0, 0, 1]].reduce((s, d, i) => turned(t.q, ...d.map(v => v * (t.size ?? [t.r * 2, t.h, t.r * 2])[i] / 2)).map((v, k) => s[k] + abs(v)), [0, 0, 0]); bulky.push({ x0: t.p.x - e[0], x1: t.p.x + e[0], y0: t.p.y - e[1], y1: t.p.y + e[1], z0: t.p.z - e[2], z1: t.p.z + e[2], ...t.shape !== 'ball' && { p: t.p, q: t.q, e: (t.size ?? [t.r * 2, t.h, t.r * 2]).map(v => v / 2) } }); } // p, q, e: лежит косо, камера считает сам предмет, а не ящик вокруг него
    }
    for (const t of heavy) { strain(t, heroes, dt); if (t.tag) { t.tag.x = t.p.x; t.tag.z = t.p.z; } } // подпись едет вместе с вещью
    for (const t of tippy) tip(t, heroes, dt);
    for (const t of nests) sit(t, heroes, dt);
    for (const t of perched) teeter(t, heroes, dt);
    for (const p of plates) { const on = heroes.some(o => o.ground && !o.dead && abs(o.y - (p.y ?? 0)) < .2 && hypot(o.x - p.x, o.z - p.z) < p.r); p.glow = max(0, (p.glow ?? 0) - dt * 1.5); if (on && !p.on) { p.glow = 1; if (reset(p.zone)) knocks.push({ look: 'plate', mass: 1, power: 9, x: p.x, y: p.y ?? 0, z: p.z }); } p.on = on; }
  }
  return { list, glass, kola: rolls[0] ?? null, plates, keep, bulky, knocks, step, support, floor, ahead, over, lid, roof, handy, clear, hides, inside, wave, kick, reset, frame, world, men, R };
}
