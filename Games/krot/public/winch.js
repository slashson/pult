// Лебёдка: козлы, большая шестерня со стрелкой, рукояти, цепь и вагонетка.
import { T, TAU, clamp, smooth, spring, ease, mix, Part, part, put, group, glow, texture, plane, clayWith, mood } from './model.js';
import { crystal, LAVA } from './cave.js';
import { SLOTS } from './shift.js';

export const GEAR = 2.98, WHEEL = { y: .84, z: .56, r: .22, dx: .46 }; // высота шестерни; рукояти: высота, вынос к зрителю, радиус, расстояние от человека
export const LOW = -3.55, HIGH = -.12, GRAVITY = 15; // вагонетка внизу и наверху; с каким ускорением падает
const IRON = 0x474b59, DARK = 0x272a33, WOOD = 0x7a4a28, BRASS = 0xc98f3a, PITCH = .17, LINKS = 46;
const metal = { shine: .38, metal: .85 }, wood = { shine: .84 };

/* ---------- формы ---------- */
let gearShape, arrowShape;
function gear() {
  if (gearShape) return gearShape;
  const s = new T.Shape(), n = 16, a = i => i / n * TAU; for (let i = 0; i < n; i++) for (const [k, r] of [[-.3, .74], [-.17, .87], [.17, .87], [.3, .74]]) { const t = a(i + k), f = i || k !== -.3 ? 'lineTo' : 'moveTo'; s[f](Math.cos(t) * r, Math.sin(t) * r); } s.closePath();
  for (let i = 0; i < 5; i++) { const h = new T.Path(), m = (i + .5) / 5 * TAU; h.absarc(Math.cos(m) * .43, Math.sin(m) * .43, .165, 0, TAU, true); s.holes.push(h); }
  return gearShape = new T.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSize: .022, bevelThickness: .025, bevelSegments: 2, curveSegments: 10 });
}
// Две дуги со стрелками, по часовой. Для другой стороны переворачиваем
function arrow() {
  if (arrowShape) return arrowShape;
  const make = (r, half, head, from, to, tip) => { const s = new T.Shape(); s.absarc(0, 0, r + half, from, to, true); s.lineTo(Math.cos(to) * (r + head), Math.sin(to) * (r + head)); s.lineTo(Math.cos(to - tip) * r, Math.sin(to - tip) * r); s.lineTo(Math.cos(to) * (r - head), Math.sin(to) * (r - head)); s.absarc(0, 0, r - half, to, from, false); s.closePath(); return s; };
  const arcs = grow => [0, Math.PI].map(t => make(1.06, .075 + grow, .235 + grow * 1.5, t + 1.2 + grow, t - .85 - grow * .4, .42 + grow * 1.6));
  return arrowShape = { face: new T.ShapeGeometry(arcs(0), 20), edge: new T.ShapeGeometry(arcs(.05), 20) };
}
const plate = letter => texture((c, w) => {
  c.fillStyle = '#1a1207'; c.beginPath(); c.arc(w / 2, w / 2, w * .5, 0, TAU); c.fill(); c.fillStyle = '#ffd95a'; c.beginPath(); c.arc(w / 2, w / 2, w * .455, 0, TAU); c.fill(); c.strokeStyle = '#1a1207'; c.lineWidth = w * .035; c.beginPath(); c.arc(w / 2, w / 2, w * .4, 0, TAU); c.stroke();
  c.fillStyle = '#1a1207'; c.font = `800 ${w * .56}px Unbounded, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(letter, w / 2, w * .53);
}, 256);
// Тёмная обводка: на огненной лаве без неё тонут и вагонетка, и золото
const outline = (mesh, k) => { const m = new T.MeshBasicMaterial({ color: 0x120604, side: T.BackSide }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position+normal*${k};`); }; return new T.Mesh(mesh.geometry, m); };
const twice = () => texture((c, w) => { c.fillStyle = '#160a04'; c.beginPath(); c.arc(w / 2, w / 2, w * .5, 0, TAU); c.fill(); c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(w / 2, w / 2, w * .43, 0, TAU); c.fill(); c.fillStyle = '#160a04'; c.font = `800 ${w * .42}px Unbounded, "Arial Black", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('×2', w / 2, w * .53); }, 192);

function frame(p) {
  for (const s of [-1, 1]) {
    p.rod(WOOD, [s * 1.02, -.05, -1.02], [s * .6, 4.02, -.6], .1, wood); p.rod(WOOD, [s * .92, -.05, -.42], [s * .6, 4.02, -.5], .085, wood);
    p.rod(0x5f381d, [s * .88, 1.35, -.9], [s * .86, 1.35, -.42], .05, wood); p.box(IRON, [s * .97, .03, -.72], [.34, .1, .86], .02, undefined, metal);
    p.box(IRON, [s * .6, 3.98, -.55], [.24, .3, .34], .03, undefined, metal);
  }
  p.box(0x85522e, [0, 4.05, -.55], [1.9, .23, .27], .05, undefined, wood); p.rod(0x5f381d, [-.86, 1.75, -.8], [.86, 1.75, -.8], .05, wood);
  p.box(0x85522e, [0, GEAR, -.56], [1.5, .2, .2], .04, undefined, wood);
  p.tube(DARK, [0, GEAR, -.28], .075, .075, .62, [Math.PI / 2, 0, 0], metal); p.tube(0x5a5e6c, [0, GEAR, -.3], .24, .24, .3, [Math.PI / 2, 0, 0], metal, 22); for (const z of [-.14, -.46]) p.tube(DARK, [0, GEAR, z], .33, .33, .035, [Math.PI / 2, 0, 0], metal, 22);
}
// Стойки рукоятей и ремни к шестерне. Перед развязкой они уходят под мост, чтобы не заслонять людей
function stands(p) {
  for (const x of SLOTS) { const s = Math.sign(x), at = x - s * WHEEL.dx; p.rod(DARK, [at, 0, .1], [at, WHEEL.y, .22], .05, metal); p.box(IRON, [at, .03, .1], [.26, .07, .26], .02, undefined, metal); p.tube(DARK, [at, WHEEL.y, .3], .05, .05, .34, [Math.PI / 2, 0, 0], metal); }
  for (const s of [-1, 1]) { const a = s * (1 - WHEEL.dx), b = s * (1.86 - WHEEL.dx); for (const y of [.07, -.07]) p.rod(0x2b2019, [a, WHEEL.y + y, .2], [b, WHEEL.y + y, .2], .016, { shine: .9 }, 6); for (const d of [.06, -.06]) p.rod(0x2b2019, [a + d, WHEEL.y, .16], [s * .3 + d * 2.6, GEAR - .1, -.2], .016, { shine: .9 }, 6); }
}
const wheel = () => part(p => {
  p.hoop(BRASS, [0, 0, 0], WHEEL.r, .032, undefined, { shine: .32, metal: .8 }); for (let i = 0; i < 3; i++) p.rod(BRASS, [0, 0, 0], [Math.cos(i * TAU / 3 + Math.PI / 2) * WHEEL.r, Math.sin(i * TAU / 3 + Math.PI / 2) * WHEEL.r, 0], .022, { shine: .32, metal: .8 }, 8);
  p.ball(DARK, [0, 0, .02], .055, undefined, metal, 10); p.tube(0xa5292a, [0, WHEEL.r, .11], .045, .045, .2, [Math.PI / 2, 0, 0], { shine: .4 }, 12);
});

// Вагонетка и груз. Кристаллы светятся: холодные обычные, жёлтые золотые
function cartRig(root) {
  const g = group(root), body = part(p => {
    const steel = { shine: .5, metal: .7 }; p.add(new T.CylinderGeometry(.66, .47, .56, 4, 1, true, Math.PI / 4), 0x3f6fa8, [0, 0, 0], [1, 1, .8], undefined, { shine: .45, metal: .2, glow: .22 }); p.add(new T.CylinderGeometry(.6, .44, .5, 4, 1, true, Math.PI / 4).scale(-1, 1, 1), 0x20222b, [0, .02, 0], [1, 1, .8], undefined, { shine: .9 });
    p.box(0x3b3f4c, [0, -.27, 0], [.66, .06, .53], .02, undefined, steel);
    for (const s of [-1, 1]) { p.box(0xd9912e, [0, .28, s * .375], [1.02, .09, .07], .025, undefined, { shine: .42, metal: .5 }); p.box(0xd9912e, [s * .475, .28, 0], [.07, .09, .8], .025, undefined, { shine: .42, metal: .5 }); for (const x of [-.24, .24]) { p.tube(0x23252e, [x, -.36, s * .27], .13, .13, .08, [Math.PI / 2, 0, 0], steel, 16); p.ball(BRASS, [x, -.36, s * .315], .04, undefined, steel, 8); } }
    for (const [x, z] of [[-.46, .36], [.46, .36], [-.46, -.36], [.46, -.36]]) p.rod(DARK, [x, .3, z], [0, .86, 0], .022, metal, 6); p.hoop(DARK, [0, .9, 0], .075, .025, undefined, metal);
  }); g.add(body, outline(body, .035));
  const stones = (colors, power) => part(p => { for (let i = 0; i < 11; i++) { const a = i * 2.4, r = i ? .1 + (i % 4) * .085 : 0, s = .1 + (i * 7 % 5) * .022; p.add(crystal(), colors[i % colors.length], [Math.cos(a) * r, .3 + (i % 3) * .05 + (i ? 0 : .12), Math.sin(a) * r * .75], [s, s * 2, s], [(i % 5 - 2) * .22, a, -Math.cos(a) * r * 2.3], { shine: .15, metal: .1, glow: power }); } }, undefined, false);
  const cold = stones([0x38dcff, 0x59a8ff, 0x7df0ff], 1.9), warm = stones([0xffc22e, 0xffe27a, 0xffa51f], 1.8), halo = { cold: glow(0x3cc9ff, 2.3, .42), warm: glow(0xffe08a, 2.6, .42) }, badge = new T.Mesh(plane(), new T.MeshBasicMaterial({ map: twice(), transparent: true })); badge.scale.setScalar(.62); put(g, badge, 0, -.02, .56); cold.add(outline(cold, .03)); warm.add(outline(warm, .045)); g.add(cold, warm); put(g, halo.cold, 0, .42, .2); put(g, halo.warm, 0, .42, .2);
  return { g, stones: on => { cold.scale.setScalar(on || .001); warm.scale.setScalar(on || .001); }, kind(gold) { cold.visible = halo.cold.visible = !gold; warm.visible = halo.warm.visible = badge.visible = gold; }, halo };
}

export function winch(scene, x, letter, chains, fx) {
  const root = group(scene, x), low = group(root); root.add(part(frame)); low.add(part(stands)); const lid = part(p => { for (const at of [-.46, 0, .46]) p.box(0x7c4a28, [at, -.09, .13], [.43, .15, 1.62], .03, undefined, wood); }); root.add(lid); // крышка люка: на развязке бригада стоит на ней
  const big = group(root, 0, GEAR, -.06), disc = part(p => { p.add(gear(), 0xa6763a, [0, 0, 0], 1, undefined, { shine: .4, metal: .75 }); p.tube(DARK, [0, 0, .1], .2, .2, .14, [Math.PI / 2, 0, 0], metal, 20); for (let i = 0; i < 5; i++) p.ball(0xe5b768, [Math.cos(i * TAU / 5) * .14, Math.sin(i * TAU / 5) * .14, .175], .028, undefined, metal, 8); }); big.add(disc);
  // Стрелка: в какую сторону крутить. Светится сильнее всего на экране: на неё смотрят каждую секунду
  const sign = group(root, 0, GEAR, .24), face = new T.Mesh(arrow().face, new T.MeshBasicMaterial({ color: new T.Color(1.7, 1.15, .16), transparent: true, side: T.DoubleSide })), edge = new T.Mesh(arrow().edge, new T.MeshBasicMaterial({ color: 0x140a04, transparent: true, side: T.DoubleSide })); edge.position.z = -.02; sign.add(edge, face); face.renderOrder = 3; edge.renderOrder = 2;
  const name = new T.Mesh(plane(), new T.MeshBasicMaterial({ map: plate(letter), transparent: true })); name.scale.setScalar(.78); name.renderOrder = 4; put(root, name, 0, GEAR, .3); // буква в середине шестерни, стрелка бежит вокруг неё
  const wheels = SLOTS.map(at => { const w = wheel(); put(low, w, at - Math.sign(at) * WHEEL.dx, WHEEL.y, WHEEL.z); return w; }), cart = cartRig(root), spin = [0, 0, 0, 0], seen = [0, 0, 0, 0]; cart.g.visible = false;
  const state = { mode: 'none', t: 0, y: LOW, from: LOW, v: 0, dir: 1, side: 1, alarm: 0, arrow: 0, turn: 0, gold: false, tilt: 0, whip: 0, shake: 0, sway: 0, down: 0 };

  return {
    root, state, sign,
    knob(i) { const a = spin[i]; return [x + SLOTS[i] - Math.sign(SLOTS[i]) * WHEEL.dx + Math.sin(a) * WHEEL.r, WHEEL.y + Math.cos(a) * WHEEL.r, WHEEL.z + .14]; }, // где сейчас рукоять, в мире
    event(e) {
      if (e.type === 'load') { Object.assign(state, { mode: 'unload', t: 0 }); }
      if (e.type === 'snap') { Object.assign(state, { mode: 'fall', t: 0, from: state.y, v: 0, whip: 1, tilt: (e.winch % 2 ? 1 : -1) * 2.2 }); }
      if (e.type === 'hook') { Object.assign(state, { mode: 'lift', t: 0, alarm: 0 }); }
      if (e.type === 'flip') state.alarm = 1; // стрелка переворачивается и на миг раскаляется
    },
    // l: лебёдка из правил, people: кто за какой рукоятью (turned у каждого), back: в повторе показываем, кто крутит не туда
    update(dt, l, people, { back = null, quiet = false } = {}) {
      const s = state, c = l.cart, { calm } = mood; s.t += dt; name.visible = !quiet; lid.visible = quiet; s.down = quiet ? 1 : s.down * (1 - ease(dt, .16)); low.visible = s.down < .98; low.scale.y = Math.max(.01, 1 - s.down);
      if (c) { if (s.mode !== 'lift') Object.assign(s, { mode: 'lift', t: 9 }); s.dir = c.dir; s.gold = c.gold; s.y = mix(LOW, HIGH, c.h) - (1 - spring(s.t / .55)) * 2.2; s.tilt = 0; s.shake = c.crack && c.crack.left < .5 ? 1 : 0; } else { s.shake = 0; if (s.mode === 'lift') s.mode = 'none'; }
      s.sway += dt * (1.6 + (c ? c.v * 9 : 0)); const swing = calm ? 0 : Math.sin(s.sway) * .035, rattle = s.shake && !calm ? Math.sin(s.t * 70) * .05 : 0;
      cart.kind(s.gold); cart.g.visible = s.mode !== 'none'; cart.stones(1); cart.g.rotation.set(0, 0, swing + rattle);
      if (s.mode === 'lift') cart.g.position.set(swing * 1.4 + rattle * .6, s.y, .3);
      if (s.mode === 'unload') { const u = s.t / .8, tip = smooth(u / .3) * (1 - smooth((u - .55) / .2)); cart.g.position.set(0, s.y + tip * .32 - smooth((u - .6) / .4) * 4.4, .3 + tip * .1); cart.g.rotation.x = tip * 1.5; cart.stones(1 - smooth(u / .22)); if (u >= 1) s.mode = 'none'; }
      if (s.mode === 'fall') { s.y = s.from - GRAVITY * s.t * s.t / 2; cart.g.position.set(swing, s.y, .3); cart.g.rotation.set(s.t * 1.6, 0, s.tilt * s.t); if (s.y < fx.lava() - .3) { s.mode = 'none'; fx.splash(x, .3, s.gold); } }
      cart.halo.cold.material.opacity = .34 + .08 * Math.sin(s.sway * 2);

      const work = c ? c.v : 0; s.turn += s.dir * dt * (.5 + work * 26); disc.rotation.z -= s.dir * dt * work * 22;
      s.arrow += ((c ? 1 : 0) - s.arrow) * ease(dt, .1); s.side = s.arrow < .3 ? s.dir : s.side + (s.dir - s.side) * ease(dt, .075); s.alarm = Math.max(0, s.alarm - dt * .9); const size = (.7 + .3 * s.arrow) * (1 + s.alarm * s.alarm * .3); sign.visible = s.arrow > .02; sign.scale.set(s.side * size, size, 1); face.material.color.setRGB(1.7 + s.alarm * 1.4, 1.15 + s.alarm * 1.4, .16 + s.alarm * 2); sign.rotation.z = -s.turn; face.material.opacity = edge.material.opacity = s.arrow;
      for (let i = 0; i < 4; i++) { const m = people[i]; if (m) { const d = m.turned - (seen[i] ?? m.turned); if (d > 0 && d < 1) spin[i] += d * TAU * (back === m.id ? -s.dir : s.dir); seen[i] = m.turned; } else seen[i] = undefined; wheels[i].rotation.z = -spin[i]; }

      // Цепь: звенья едут вместе с грузом. После обрыва нижняя часть падает с вагонеткой, верхняя хлещет вверх
      const top = GEAR - .24, hook = s.y + .93, cut = s.mode === 'fall' ? mix(s.from + .93, top, .45) : null; s.whip = Math.max(0, s.whip - dt * 1.3);
      for (let i = 0; i < LINKS; i++) {
        let y = hook + i * PITCH, px = swing * 1.4 * (1 - clamp((y - hook) / 4)), show = s.mode === 'lift' && y < top;
        if (s.mode === 'fall') show = y < cut - (s.from - s.y);
        if (s.mode === 'unload') show = s.t < .5 && y < top;
        chains.link(x + px + rattle * .5, y, .3, i % 2, show, s.shake ? 1 : 0);
      }
      for (let i = 0; i < 12; i++) { const u = 1 - s.whip, y = top - i * PITCH * (1 - u * .75), a = Math.sin(s.t * 21 + i * .55) * .035 * i; chains.link(x + (calm ? 0 : a), y, .3, i % 2, s.whip > 0 && s.mode !== 'lift', 0); }
    },
  };
}

// Все звенья всех цепей одним вызовом
export function chainLinks(scene, count) {
  const max = count * (LINKS + 12), geo = new Part().add(new T.TorusGeometry(.055, .021, 6, 12), 0x8a8f9e, [0, 0, 0], [.85, 1.75, 1], undefined, { shine: .3, metal: .9 }).geometry(), mat = clayWith({}), mesh = new T.InstancedMesh(geo, mat, max), M = new T.Matrix4(), Q = [new T.Quaternion(), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2)], P = new T.Vector3(), S = new T.Vector3(1, 1, 1), hot = new T.Color(3.4, .5, .2), cold = new T.Color(1, 1, 1); let n = 0;
  mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); mesh.frustumCulled = false; mesh.castShadow = true; scene.add(mesh);
  return { begin() { n = 0; }, link(x, y, z, turn, show, red) { if (!show) return; mesh.setMatrixAt(n, M.compose(P.set(x, y, z), Q[turn], S)); mesh.setColorAt(n, red ? hot : cold); n++; }, end() { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; } };
}
