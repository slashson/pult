// Картинка к «Дедоболу»: тарелка на острие карандаша, два надутых деда с маленькими ножками, бах при ударе, звёздочки счёта на самой тарелке, корона победителю.
// Тело общее с «Шариком» (ideya-sharik-ded.js). Все числа берём у правил, здесь ничего не решается.
import * as T from './lib/three.js';
import { AT, clamp, mix, soft } from './chernovik-pravila.js';
import { tilts } from './inoe-vid.js';
import { BACK, KIND, both, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { makeAir } from './chernovik-vozduh.js';
import { balloon } from './ideya-sharik-ded.js';
import { BODY, DESK, DISH, FLYBACK, GOAL, SPOTS } from './ideya-dedobol.js';
import { middle } from './ideya-sharik.js';
const { sin, cos, min, max, PI, exp, abs, hypot, ceil } = Math, near = (dt, k) => 1 - exp(-dt * k), R = DISH.r, FLY = middle(0), BLUE = '#2f5fae', MILK = '#fbf6ea', GOLD = '#f2c23c', TIP = .95;
export function makeView(group, m, { level } = {}) {
  stand(group); const t = m.T, X = t.X - AT, CZ = t.Z + DISH.w, z = t.zone, S = m.S, H = heap(), V = new T.Vector3(), Y = new T.Vector3(0, 1, 0);
  /* ---------- карандаш остриём вверх ---------- */
  { const y = DISH.y - TIP; H.set('#e0a23a', z).post(X, DESK, y - 2.3, CZ, .62, 6, KIND.crayon, { turn: .3 }).set('#e8c794', z).post(X, y - 2.3, y - .42, CZ, .62, 6, KIND.wood, { r1: .13, turn: .3 }).set('#3a3d48', z).post(X, y - .42, y + .04, CZ, .13, 6, KIND.crayon, { r1: .02, turn: .3 }); }
  group.add(H.mesh());
  /* ---------- тарелка: наклоняется целиком, поэтому всё, что на ней, живёт в её группе ---------- */
  const dish = new T.Group(); dish.matrixAutoUpdate = false; group.add(dish); const D = heap();
  D.set(MILK, z).post(0, -TIP, -.14, 0, 1.3, 64, KIND.crayon, { r1: R - .1, smooth: true, off: 'u' }).post(0, -.14, 0, 0, R - .1, 64, KIND.crayon, { r1: R, smooth: true, off: 'd' }).set('#8f949f', z).post(0, -TIP - .1, -TIP + .1, 0, .34, 20, KIND.crayon, { smooth: true });
  D.set(BLUE, z).cord(Array.from({ length: 73 }, (_, i) => { const a = i / 72 * 2 * PI; return [cos(a) * (R - .02), .03, sin(a) * (R - .02)]; }), .1, KIND.crayon, 8);
  const flat = (r, y, c, u = 0, w = 0, n = 64) => D.set(c, z).post(u, y - .012, y, w, r, n, KIND.crayon, { smooth: true, off: 'd' });
  flat(R - 1.42, .014, BLUE); flat(R - 1.52, .022, MILK); flat(R - 1.72, .03, BLUE); flat(R - 1.77, .038, MILK);
  for (let i = 0; i < 28; i++) { const a = i / 28 * 2 * PI, r = R - .78; if (i % 2) { D.set('#d8574f', z).ball(cos(a) * r, .012, sin(a) * r, .13, KIND.crayon, { sy: .12, n: 12 }); continue; } for (const s of [-1, 0, 1]) { const b = a + s * .052; D.set(BLUE, z).ball(cos(b) * (r + (s ? -.06 : .2)), .012, sin(b) * (r + (s ? -.06 : .2)), s ? .17 : .2, KIND.crayon, { sy: .1, n: 12 }); } } // кайма: трилистник, ягодка
  for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * 2 * PI; D.set(i % 2 ? BLUE : '#5d8fd6', z).ball(cos(a) * .62, .036, sin(a) * .62, .33, KIND.crayon, { sy: .06, n: 14 }); } D.set(GOLD, z).ball(0, .04, 0, .3, KIND.crayon, { sy: .12, n: 16 }); // ромашка посередине
  // Кружки, с которых начинают, и места под звёздочки: они появляются с каждым очком
  for (const s of SPOTS) { flat(1.02, .048, BLUE, s.u, 0, 40); flat(.86, .056, MILK, s.u, 0, 40); } const at = (side, j) => [side * 4.35, .06, (j - (GOAL - 1) / 2) * 1.2];
  for (const side of [-1, 1]) for (let j = 0; j < GOAL; j++) { const p = at(side, j); flat(.44, .046, '#9fb4da', p[0], p[2], 24); flat(.36, .052, MILK, p[0], p[2], 24); }
  dish.add(D.mesh());
  const lampM = heap().set(GOLD, z).post(0, .058, .07, 0, .8, 36, KIND.crayon, { smooth: true, off: 'd' }).mesh(), lamps = SPOTS.map((s, i) => { const q = i ? new T.Mesh(lampM.geometry, lampM.material) : lampM; q.position.x = s.u; q.receiveShadow = true; dish.add(q); return { q, k: 0 }; }); // встал на кружок: он загорелся
  const starM = stickers().put('star', { at: [0, 0, 0], w: 1.05, zone: z, own: 2 }).mesh(), stars = [-1, 1].map((side, i) => Array.from({ length: GOAL }, (_, j) => { const q = i + j ? new T.Mesh(starM.geometry, starM.material) : starM, p = at(side, j); q.position.set(p[0], .075, -p[2]); q.renderOrder = 2; q.frustumCulled = false; dish.add(q); return { q, k: 0, v: 0 }; }));
  const blotG = new T.CircleGeometry(1, 40).rotateX(-PI / 2), blotM = [0, 1].map(() => new T.MeshBasicMaterial({ color: '#2b2f45', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })), blots = blotM.map(q => { const b = new T.Mesh(blotG, q); b.renderOrder = 3; b.frustumCulled = false; dish.add(b); return b; }); // тень под мячом: видно, над чем летишь
  /* ---------- бах, звёздочки над головой, корона ---------- */
  const { puff, step: air } = makeAir(group, 80), pow = stickers().put('pow', { at: [0, -2.4, 0], w: 4.8, up: true, zone: z, own: 2 }).mesh(), hit = { t: 9, x: 0, y: 0, z: 0, k: 1 }; pow.renderOrder = 7; pow.frustumCulled = false; group.add(pow);
  const ringG = stickers(); for (let i = 0; i < 4; i++) { const a = i / 4 * 2 * PI; ringG.put('star', { at: [cos(a) * .5, 0, sin(a) * .5], w: .36, up: true, turn: a - PI / 2, zone: z, own: 2 }); } const ringM = ringG.mesh();
  const C = heap(), CR = .56; C.set(GOLD, z).post(0, 0, .34, 0, .5, 14, KIND.crayon, { r1: .56, smooth: true, off: 'ud' }); for (let i = 0; i < 7; i++) { const a = i / 7 * 2 * PI; C.set(GOLD, z).post(cos(a) * .53, .3, .72, sin(a) * .53, .19, 4, KIND.crayon, { r1: .02, off: 'd' }).set('#d8574f', z).ball(cos(a) * .54, .74, sin(a) * .54, .07, KIND.crayon, { n: 8 }); } const crownM = C.mesh(both());
  const men = new Map(), spots = [], E = new T.Euler(), A = new T.Quaternion(), Qt = new T.Quaternion(), back = new T.Matrix4(), B3 = new T.Matrix4(), ctr = new T.Vector3(), One = new T.Vector3(1, 1, 1), limb = (bones, name, x, y, zz, k) => { const b = bones?.[name]; if (b && k > 0) b.quaternion.slerp(A.setFromEuler(E.set(x, y, zz)), min(1, k)); };
  const add = p => { const q = { ball: balloon(p.ded, p.hero.kind), k: 0, v: 0, s: 0, sv: 0, step: 0, up: 0, reach: 0, roll: 0, dizzy: 0, was: false, q: new T.Quaternion(), M: new T.Matrix4(), axis: new T.Vector3(1, 0, 0), ring: men.size ? new T.Mesh(ringM.geometry, ringM.material) : ringM, crown: men.size ? new T.Mesh(crownM.geometry, crownM.material) : crownM }; q.ring.frustumCulled = q.crown.frustumCulled = false; q.crown.castShadow = true; q.ring.renderOrder = 7; group.add(q.ring, q.crown); men.set(p.ded, q); return q; };
  const calm = q => { q.k = q.v = q.s = q.sv = q.dizzy = 0; q.was = false; q.ball?.set(0, 0, 0, 0, 'dedobol'); }; if (level) (level.lively ??= []).push(here => { if (here.name !== m.place) for (const q of men.values()) if (q.k || q.v) calm(q); }); // стрелка на другую карту посреди матча: сдуть его там некому
  let clock = 0, tags = [], pop = 9;
  const draw = (dt, people) => {
    clock += dt; pop += dt; spots.length = 0; const first = dt === 0, of = e => [...men.values()].find(q => q.b && q.b === S.men[e.i]);
    for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'boing') { Object.assign(hit, { t: 0, x, y: e.y + .3, z: e.z, k: clamp(.2 + e.k / 30, .24, .58) }); for (const q of men.values()) if (q.b) { q.sv -= min(6, e.k * .55); if (e.k > 10) q.dizzy = max(q.dizzy, .6); } if (e.k > 5) puff(x, e.y, e.z, { n: 6, r: .26, wide: 5, long: .4 }); }
      else if (e.e === 'plyuh') { const q = of(e); if (q) q.sv += 7; for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; puff(x + cos(a) * .9, e.y + .15, e.z + sin(a) * .9, { r: .3, vx: cos(a) * 9, vz: sin(a) * 9, wide: .6, long: .5, rise: .25 }); } }
      else if (e.e === 'shlep') { const q = of(e); if (q) q.sv += min(4, e.k * .3); puff(x, e.y + .1, e.z, { n: 3, r: .18, wide: 3, long: .35 }); } else if (e.e === 'pryg') { for (const q of men.values()) if (q.b && abs(q.b.x - e.x) < .5 && abs(q.b.z - e.z) < .5) q.sv -= 3.6; puff(x, e.y - 1, e.z, { n: 3, r: .17, wide: 2.4, long: .32 }); }
      else if (e.e === 'upal') puff(x, e.y, e.z, { n: 4, r: .25, wide: 2, long: .5 }); else if (e.e === 'bomm') { for (const q of men.values()) if (q.b?.out === 2 && q.b.t < .1) q.sv += 9; for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI; puff(x + cos(a), DESK + .2, e.z + sin(a), { r: .42, vx: cos(a) * 8, vz: sin(a) * 8, wide: 1, long: .7, rise: .4 }); } }
      else if (e.e === 'ochko') { pop = 0; const j = S.score[e.i] - 1, q = stars[S.men[e.i]?.i ?? 0][j]; if (q) { q.k = 1.9; q.v = 0; } } else if (e.e === 'naduv' || e.e === 'sduv') for (const q of men.values()) { if (q.b) puff(q.b.x - AT, q.b.y - .7, q.b.z, { n: 6, r: .26, wide: 4, long: .45 }); }
      else if (e.e === 'final') { pop = 0; for (const s of [-1, 0, 1]) burst(X + s * 3.4, e.y - 1, CZ, { color: BLUE, more: [GOLD, '#d8574f', '#7fc06a'][s + 1], up: 12, wide: 7, n: 30, life: 2.6 }); } }
    /* тарелка: каждая её точка ровно на той высоте, где её считают правила */ dish.matrix.set(1, 0, 0, X, S.tilt.x, 1, -S.tilt.z, DISH.y, 0, 0, 1, -CZ, 0, 0, 0, 1); dish.matrixWorldNeedsUpdate = true;
    lamps.forEach((q, i) => { const on = S.at[i] && S.mode === 'wait'; q.k += ((on ? 1 : 0) - q.k) * near(dt, 16); q.q.visible = q.k > .02 || first; q.q.scale.set(max(.01, q.k), 1, max(.01, q.k)); });
    stars.forEach((row, i) => { const k = S.men.findIndex(b => b.i === i), have = k >= 0 ? S.score[k] : 0; row.forEach((q, j) => { const on = j < have ? 1 : 0; for (let n = max(1, ceil(dt / .01)), h = dt / n; n--;) { q.v += ((on - q.k) * 190 - q.v * 12) * h; q.k += q.v * h; } if (!on && q.k < .05) q.k = q.v = 0; q.q.visible = q.k > .05 || first; q.q.scale.setScalar(max(.01, q.k)); }); });
    blots.forEach((q, i) => { const b = S.men[i], high = b ? b.y - middle(b.k) - (DISH.y + S.tilt.x * (b.x - t.X) + S.tilt.z * (b.z - CZ)) : 0; q.visible = !!b && !b.out && b.k > .05 || first; if (b) { q.position.set(b.x - t.X, .085, CZ - b.z); q.scale.setScalar(BODY * b.k * (1 - clamp(high / 8) * .45)); blotM[i].opacity = .32 * (1 - clamp(high / 7) * .75); } });
    /* деды */ tags = S.men.map(b => people.find(p => p.hero === b.o)).map(p => p ? { label: p.label, color: p.color } : null);
    for (const p of people.slice(0, 2)) {
      const o = p.hero, bones = p.ded?.userData?.bones; if (!bones) continue; const q = men.get(p.ded) ?? add(p), b = q.b = S.men.find(b => b.o === o) ?? null, n = max(1, ceil(dt / .008)), dd = dt / n, to = b ? b.k : 0;
      for (let i = 0; i < n; i++) { q.v += ((to - q.k) * 420 - q.v * 19) * dd; q.k += q.v * dd; q.sv += (-q.s * 230 - q.sv * 9) * dd; q.s += q.sv * dd; } if (!b) { if (q.k || q.v) calm(q); } const k = clamp(q.k, 0, 1.2), kk = min(1, k * 1.6); q.dizzy = max(0, q.dizzy - dt); q.ball?.set(k, clamp(q.s, -.24, .26) * min(1, k * 2), 0, clock, 'dedobol'); q.ball?.warm(first); q.ring.visible = q.crown.visible = first; if (!b || k <= 0) continue;
      const other = S.men.find(c => c !== b), won = S.won === S.men.indexOf(b), over = S.mode === 'end' || S.mode === 'down', sp = hypot(b.vx, b.vz), on = b.ground && !b.out; q.up += ((on ? 0 : 1) - q.up) * near(dt, 13); q.step += dt * (on ? sp > .3 ? 4 + sp * 2.3 : 0 : 13); const run = clamp(sp / 3.6) * (1 - q.up), dx = other ? other.x - b.x : 0, dz = other ? other.z - b.z : 0, d = hypot(dx, dz) || 1, goes = (b.vx * dx + b.vz * dz) / d; q.reach += ((on && !over && other && !other.out && d < 3.6 && goes > 1.2 ? 1 : 0) - q.reach) * near(dt, 11);
      for (const name of ['root', 'hips', 'spine', 'chest', 'neck']) limb(bones, name, 0, 0, 0, kk); bones.hips.position.lerp(bones.hips.userData.home, kk);
      for (const i of [0, 1]) { const s = i ? 1 : -1, w = sin(q.step + i * PI), c = cos(q.step + i * PI), clap = over && !won, cheer = over && won, beat = .5 + .5 * sin(clock * 13), wave = sin(clock * 11 + i * 2);
        limb(bones, `leg${i}`, w * mix(.95 * run, .5, q.up), 0, s * mix(.06, .24, q.up), kk); limb(bones, `shin${i}`, mix(run * (.35 + .55 * max(0, c)), .55 + .45 * c, q.up), 0, 0, kk);
        limb(bones, `arm${i}`, clap ? -1.25 : cheer ? -.1 : mix(mix(-.15 - .45 * w * run, -.2 + .4 * w, q.up), -1.32, q.reach), 0, s * (clap ? mix(-.3, .32, beat) : cheer ? 2.35 + .22 * wave : mix(mix(1.12 + .1 * sin(clock * 3 + i), 1.75 + .35 * w, q.up), .42, q.reach)), kk); limb(bones, `fore${i}`, clap ? -.5 : cheer ? -.1 : mix(-.35, -.1, q.reach), 0, s * (clap ? -.25 : .12), kk); }
      limb(bones, 'head', -.08 + .1 * q.reach - .25 * clamp(q.up - run) * .5, .1 * sin(clock * .9) * (1 - run), 0, kk * .85);
      /* наклон: вперёд на бегу и вместе с тарелкой, а сорвался, кувыркается наружу */ const turn = p.body?.rotation.y ?? 0, lean = .034 * (1 - .4 * q.up); ctr.set(b.x - AT + AT, b.y, -b.z);
      if (b.out) { if (!q.fell) { q.fell = true; q.roll = 0; const l = hypot(b.x - t.X, b.z - CZ) || 1; q.axis.set(-(b.z - CZ) / l, 0, -(b.x - t.X) / l); q.end = null; } if (b.out === 1) q.roll += dt * (4 + 3 * b.t); else { q.end ??= (ceil(q.roll / (2 * PI)) + 1) * 2 * PI; q.from ??= q.roll; q.roll = mix(q.from, q.end, soft(clamp(b.t / FLYBACK))); } Qt.setFromAxisAngle(q.axis, q.roll).multiply(A.setFromAxisAngle(Y, turn)); }
      else { if (q.fell) { q.fell = false; q.from = null; q.dizzy = 1.3; q.sv += 3; } V.set(-b.vz * lean - S.tilt.z * -.45 * (on ? 1 : 0), 0, -b.vx * lean + S.tilt.x * .45 * (on ? 1 : 0)); const l = V.length(); Qt.setFromAxisAngle(Y, turn); if (l > 1e-4) Qt.premultiply(A.setFromAxisAngle(V.multiplyScalar(1 / l), min(.5, l))); }
      if (q.was) q.q.slerp(Qt, near(dt, b.out ? 60 : 13)); else q.q.copy(Qt); q.was = true; const B = p.body.position; q.M.compose(ctr, q.q, One).multiply(back.makeTranslation(0, -FLY, 0)).multiply(B3.makeRotationY(-turn)).multiply(back.makeTranslation(-B.x, -B.y, -B.z)); tilts.set(o, q.M);
      /* макушка: сколько от середины шара */ const crownY = (o.kind ? 1.19 : 1.31) * k; V.set(0, crownY, .03).applyQuaternion(q.q).add(ctr); q.top = [V.x, V.y + .3, V.z]; q.ring.visible = q.dizzy > 0 && !b.out && !over || first; q.ring.position.set(V.x - AT, V.y + .22, V.z); q.ring.rotation.y = clock * 5; q.ring.scale.setScalar(min(1, q.dizzy * 4) || .01);
      q.crown.visible = over && won || first; q.crown.position.set(V.x - AT, V.y, V.z); q.crown.quaternion.copy(q.q); q.crown.scale.setScalar(CR * (S.mode === 'end' ? mix(.01, 1, clamp(S.t * 5)) : 1 - clamp(S.t * 3) * .99));
    }
    air(dt, first); hit.t += dt; pow.visible = hit.t < .26 || first; pow.position.set(hit.x, hit.y, -hit.z); pow.scale.setScalar(max(.001, hit.k * (hit.t < .05 ? .45 + hit.t / .05 * .65 : 1.1 * (hit.t > .17 ? 1 - (hit.t - .17) / .09 : 1))));
  };
  // Бах стоит лицом к камере и чуть ближе дедов. Имена над надутыми пишем сами: обычные пришлись бы на живот. Правая половина рисуется первой
  draw.half = (hero, camera) => {
    if (pow.visible) { pow.quaternion.copy(camera.quaternion); V.set(0, 0, 1).applyQuaternion(camera.quaternion); pow.position.set(hit.x + V.x * 1.3, hit.y + V.y * 1.3, -hit.z + V.z * 1.3); }
    spots.unshift([...men.values()].filter(q => q.b && q.top && S.mode !== 'down').map(q => { V.set(...q.top).project(camera); return V.z < 1 ? { x: (V.x + 1) / 2, y: (1 - V.y) / 2, tag: tags[S.men.indexOf(q.b)] } : null; }));
  };
  // Счёт: сверху посередине, а когда кто-то свалился, подскакивает
  draw.words = (c, { w, h, rem, two }) => {
    if (S.men.length < 2) return; const wide = two ? w / 2 : w; c.save(); c.globalAlpha = 1; c.lineJoin = 'round'; c.textAlign = 'center'; c.font = `700 ${2.8 * rem}px "Golos Text"`; c.strokeStyle = BACK_; c.lineWidth = rem * .7; spots.forEach((list, i) => { for (const q of list) if (q?.tag && q.x > .02 && q.x < .98 && q.y > .16) { c.strokeText(q.tag.label, (i + q.x) * wide, q.y * h - rem); c.fillStyle = q.tag.color; c.fillText(q.tag.label, (i + q.x) * wide, q.y * h - rem); } }); c.restore();
    if (S.mode === 'wait' || S.mode === 'blow') return; const [l, r] = S.men[0].i ? [1, 0] : [0, 1], done = S.won >= 0, up = pop < .55 ? 1 + .55 * exp(-pop * 7) * cos(pop * 14) : 1, say = (text, x, y, size, color, align) => { c.textAlign = align; c.font = `800 ${size * rem}px Unbounded`; c.strokeStyle = BACK_; c.lineWidth = rem * 1.1; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); }, y = 12.5 * rem, X_ = w / 2; c.save(); c.lineJoin = 'round'; c.globalAlpha = S.mode === 'down' ? 1 - clamp(S.t * 3) : 1;
    say(':', X_, y - .7 * rem, 5, '#f4f1ea', 'center'); for (const [k, s] of [[l, -1], [r, 1]]) { const q = tags[k], big = done && S.won === k; say(String(S.score[k]), X_ + s * 5.8 * rem, y, 7.6 * up, q?.color ?? '#f4f1ea', 'center'); say(q?.label ?? '', X_ + s * 10.6 * rem, y - .8 * rem, big ? 4 : 3, q?.color ?? '#f4f1ea', s < 0 ? 'right' : 'left'); }
    if (done) { const k = clamp(S.mode === 'end' ? S.t * 4 : 1); c.globalAlpha *= k; say('Победа!', X_, h - 7 * rem, 7 * (1 + .3 * (1 - soft(k))), GOLD, 'center'); } c.restore();
  };
  return draw;
}
const BACK_ = 'rgb(38 34 30 / .85)';
