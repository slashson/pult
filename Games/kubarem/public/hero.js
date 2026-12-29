// Герой на экране: скруглённый кубик с глазами на макушке и ножками, у бота фишка. Где он и как наклонён, решает pose.js. Тут же стаканчик
import { T, merge, turned, DEEP, INK, CREAM } from './kit.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { LOOK } from './pose.js';

const { size: S, round: R, leg: LEG } = LOOK, RIM = .055, SHOE = '#fbf6ea';
const DOTS = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, 1], [1, 1], [-1, -1], [1, -1]], 5: [[-1, 1], [1, 1], [-1, -1], [1, -1], [0, 0]], 6: [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1]], 7: [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1], [0, 0]], 8: [[-1, 1], [-1, 0], [-1, -1], [1, 1], [1, 0], [1, -1], [0, 1], [0, -1]] };
const RAD = [0, .15, .115, .1, .1, .09, .085, .08, .08];
// Точки номера: на спине, боках, снизу и на макушке. На макушке спереди глаза, поэтому точки сдвинуты назад и сжаты
function dots(n) {
  const r = RAD[n], pip = new T.CylinderGeometry(r, r, .03, 20), out = [], a = S / 2 - .008, k = n > 5 ? .2 : .19;
  for (const [u, v] of DOTS[n]) out.push([pip, turned(u * k, a, .1 - v * k * .82)], [pip, turned(u * k, v * k, a, Math.PI / 2)], [pip, turned(u * k, -a, v * k)], [pip, turned(a, v * k, u * k, 0, 0, Math.PI / 2)], [pip, turned(-a, v * k, u * k, 0, 0, Math.PI / 2)]);
  return merge(out);
}
const cube = (grow = 0) => new RoundedBoxGeometry(S + grow * 2, S + grow * 2, S + grow * 2, 4, R + grow);
const EYE = { r: .15, x: .185, y: .43, z: -.25 };
const shapes = {
  die: cube(), rim: cube(RIM),
  eye: merge([[new T.SphereGeometry(EYE.r, 20, 14), [0, 0, 0], '#ffffff'], [new T.SphereGeometry(EYE.r * .62, 16, 10), turned(0, 0, -EYE.r * .52), INK], [new T.SphereGeometry(EYE.r * .2, 8, 6), turned(EYE.r * .28, EYE.r * .34, -EYE.r * 1.0), '#ffffff']]),
  leg: merge([[new T.CapsuleGeometry(.08, LEG, 4, 10), [0, 0, 0], INK], [new T.SphereGeometry(.135, 14, 10), turned(0, -LEG / 2 - .01, -.04, 0, 0, 0, [1, .72, 1.4]), SHOE]]),
  paw: merge([[new T.CapsuleGeometry(.08, LEG, 4, 10), [0, 0, 0], '#8d88a3'], [new T.SphereGeometry(.12, 14, 10), turned(0, -LEG / 2 - .01, -.04, 0, 0, 0, [1, .7, 1.35]), '#8d88a3']]),
};
// Фишка: у ботов другой силуэт, та же высота и та же ширина
shapes.pawn = merge([[new T.LatheGeometry([[0, -.4], [.36, -.4], [.42, -.36], [.43, -.28], [.36, -.2], [.25, -.08], [.19, .06], [.2, .1]].map(p => new T.Vector2(...p)), 26), [0, 0, 0]], [new T.SphereGeometry(.29, 24, 16), [0, .19, 0]]]);
const pips = new Map(), pipsOf = n => { if (!pips.has(n)) pips.set(n, dots(n)); return pips.get(n); };
const hatch = color => { const m = new T.MeshBasicMaterial({ color, transparent: true, opacity: .8, depthFunc: T.GreaterDepth, depthWrite: false, stencilWrite: true, stencilRef: 0, stencilFunc: T.EqualStencilFunc }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= mix(.45, 1., step(.45, fract((gl_FragCoord.x + gl_FragCoord.y) / 13.)));\n#include <opaque_fragment>'); }; return m; };
const dark = new T.Color(DEEP);

export class HeroView {
  // man: место человека 0…3 или null у бота
  constructor(scene, { color, number = 0, man = null, env }) {
    const bot = man === null, mark = bot ? {} : { stencilWrite: true, stencilRef: man + 1, stencilZPass: T.ReplaceStencilOp }; this.scene = scene; this.mats = []; this.deep = 0;
    const keep = m => { this.mats.push({ m, base: m.color.clone() }); return m; }, std = (c, more) => keep(new T.MeshStandardMaterial({ color: c, roughness: bot ? .7 : .34, envMap: env, envMapIntensity: bot ? .3 : .55, ...mark, ...more }));
    this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); scene.add(this.root);
    const mesh = (parent, geo, mat, order = bot ? 0 : 2) => { const m = new T.Mesh(geo, mat); m.renderOrder = order; parent.add(m); return m; };
    this.skin = std(color); mesh(this.body, bot ? shapes.pawn : shapes.die, this.skin).castShadow = true;
    if (!bot && DOTS[number]) mesh(this.body, pipsOf(number), std(INK, { roughness: .6 }));
    const eyes = std('#ffffff', { vertexColors: true, roughness: .22 }); this.eyes = [-1, 1].map(s => { const e = mesh(this.body, shapes.eye, eyes); e.position.set(s * (bot ? .13 : EYE.x), bot ? .34 : EYE.y, bot ? -.17 : EYE.z); if (bot) e.scale.setScalar(.82); return e; });
    const foot = std('#ffffff', { roughness: .6, vertexColors: true }); this.legs = [0, 1].map(() => { const l = mesh(this.root, bot ? shapes.paw : shapes.leg, foot); l.castShadow = true; return l; });
    if (!bot) {
      this.rim = mesh(this.body, shapes.rim, keep(new T.MeshBasicMaterial({ color: '#ffffff', side: T.BackSide, ...mark })), 1);
      this.ghost = mesh(this.body, shapes.die, hatch(color), 3); // закрыт чужим телом или стеной: просвечивает силуэт своего цвета
    }
  }
  remove() { this.scene.remove(this.root); for (const { m } of this.mats) m.dispose(); this.ghost?.material.dispose(); }
  // k: числа из place(). deep: 0…1, насколько утонул в темноте. glow: 0…1, пока не трогают
  draw(k, { deep = 0, glow = 0 } = {}) {
    const { root, body } = this; root.position.set(k.x, k.y, k.z); root.scale.setScalar(Math.max(.001, k.grow)); body.position.y = k.h; body.scale.set(k.sx, k.sy, k.sx); body.quaternion.set(...k.q);
    if (deep || this.deep) for (const { m, base } of this.mats) { m.color.copy(base).multiplyScalar(1 - deep); if (m.emissive) m.emissive.copy(dark).multiplyScalar(deep); else m.color.lerp(dark, deep); } this.deep = deep;
    if (!deep) this.skin.emissive.setScalar(k.flash * .8 + glow * .34); this.rim?.scale.setScalar(1 + glow * .13);
    const c = Math.cos(k.yaw), s = Math.sin(k.yaw); // ножки поворачиваются вместе с телом, но не наклоняются
    k.feet.forEach((f, i) => { const l = this.legs[i], x = f.x, z = -f.go; l.position.set(x * c + z * s, f.y + LEG / 2 + .1 * k.legs, -x * s + z * c); l.rotation.y = k.yaw; l.scale.setScalar(Math.max(.001, k.legs)); l.visible = k.legs > .05; });
    // Смотрит вперёд и чуть вверх, чтобы зрачки были видны сзади. Стоит без дела: смотрит на людей
    for (const e of this.eyes) { e.rotation.x = k.idle ? .3 : 1.22; e.scale.y = e.scale.x * k.lid; }
    if (this.ghost) this.ghost.visible = !deep;
  }
}

/* ---------- стаканчик для костей: вверх дном, цвета хозяина и с его точками ---------- */
const CUP = { h: 1.42, low: .86, high: .66 }, line = (list, n = 40) => new T.LatheGeometry(list.map(p => new T.Vector2(...p)), n);
const cupShape = line([[0, CUP.h], [CUP.high - .1, CUP.h], [CUP.high, CUP.h - .09], [CUP.low, .1], [CUP.low - .09, .1], [CUP.high - .1, CUP.h - .12], [0, CUP.h - .12]]), cupRim = merge([[line([[CUP.low - .1, 0], [CUP.low + .05, 0], [CUP.low + .09, .08], [CUP.low + .05, .17], [CUP.low - .1, .17]]), [0, 0, 0]], [line([[CUP.high - .02, CUP.h - .1], [CUP.high + .05, CUP.h - .05], [CUP.high - .06, CUP.h + .03], [0, CUP.h + .03]]), [0, 0, 0]]]);
const cupDots = n => { const r = RAD[n] * 1.25, pip = new T.CylinderGeometry(r, r, .04, 18), out = [], tilt = Math.atan((CUP.low - CUP.high) / CUP.h); for (const side of [0, 2.1, -2.1]) for (const [u, v] of DOTS[n]) { const y = .74 + v * .25, at = CUP.low - (y - .1) / CUP.h * (CUP.low - CUP.high) - .01, a = side + u * .32; out.push([pip, new T.Matrix4().makeRotationY(a).multiply(turned(0, y, at, Math.PI / 2 - tilt))]); } return merge(out); };
export class CupView {
  constructor(scene, { color, number = 1, env }) {
    const std = (c, more) => new T.MeshStandardMaterial({ color: c, roughness: .5, envMap: env, envMapIntensity: .4, side: T.DoubleSide, ...more }); this.scene = scene; this.root = new T.Group(); this.root.rotation.order = 'YXZ'; this.slept = false; this.off = [0, 0, 0];
    for (const [g, m] of [[cupShape, std(new T.Color(color).multiplyScalar(.82))], [cupRim, std(CREAM)], [cupDots(DOTS[number] ? number : 1), std(INK)]]) { const x = new T.Mesh(g, m); x.castShadow = true; this.root.add(x); } scene.add(this.root); this.age = 0; this.gone = 0; this.at = { x: 0, y: 0, z: 0 };
  }
  remove() { this.scene.remove(this.root); for (const m of this.root.children) m.material.dispose(); }
  get covers() { return this.age > .13; } // уже накрыл: героя под ним не видно
  // at: где стаканчик, null: уже высыпал и улетает. Вернёт false, когда улетел совсем
  draw(at, dt) {
    const r = this.root, was = this.at; this.age += dt;
    if (at) {
      if (this.slept !== !!at.asleep) { this.slept = !!at.asleep; this.off = [was.x - at.x, was.y - at.y, was.z - at.z]; } // уснул или проснулся: переезжает, а не прыгает
      const k = Math.exp(-14 * dt), [dx, dy, dz] = this.off = this.off.map(v => v * k); at = { x: at.x + dx, y: at.y + dy, z: at.z + dz, asleep: at.asleep };
      const drop = Math.max(0, 1 - this.age / .13), vx = dt ? (at.x - was.x) / dt : 0, vz = dt ? (at.z - was.z) / dt : 0, e = 1 - Math.exp(-12 * dt), fly = at.asleep ? 0 : Math.min(1, Math.hypot(vx, vz) / 8), tilt = v => at.asleep ? 0 : Math.max(-.5, Math.min(.5, -v * .03));
      r.position.set(at.x, at.y + drop * drop * 3.4 + (at.asleep ? Math.abs(Math.sin(this.age * 1.6)) * .05 : 0), -at.z);
      r.rotation.x += (tilt(vz) - r.rotation.x) * e; r.rotation.z += (tilt(vx) + Math.sin(this.age * 40) * .1 * fly - r.rotation.z) * Math.min(1, e * 2); Object.assign(was, { x: at.x, y: at.y, z: at.z }); return true;
    }
    this.gone += dt; const k = Math.min(1, this.gone / .42), up = 1 - (1 - k) ** 2; r.position.set(was.x, was.y + up * 2.3, -was.z + up * .8); r.rotation.x = -up * 2.2; r.scale.setScalar(Math.max(.001, 1 - Math.max(0, k - .55) / .45)); return k < 1;
  }
}
