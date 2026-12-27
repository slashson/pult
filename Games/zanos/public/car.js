// Машины, собранные из округлых форм, как на обложке. У каждого места свой кузов: цвет различают не все.
import { T, PI, hull, box, tube, put, join, picture, color } from './model.js';

const GLASS = 0x07070d, DARK = 0x15141c, RUBBER = 0x0b0b0f, METAL = 0xb9c2de, STEEL = 0x4a4c60;
export const BASE = 1.36, TRACK = .9;  // половина базы и колеи: отсюда же тянутся следы
const WHEEL = .43, MIDDLE = .62;       // радиус колеса, высота середины машины

// Стекло по четырём углам, чуть приподнятое над кузовом
function pane(a, b, c, d, lift = .012) {
  const g = new T.BufferGeometry(), p = [a, b, c, a, c, d].flat(), u = new T.Vector3(...b).sub(new T.Vector3(...a)),
    v = new T.Vector3(...d).sub(new T.Vector3(...a)), n = u.cross(v).normalize();
  for (let i = 0; i < p.length; i += 3) { p[i] += n.x * lift; p[i + 1] += n.y * lift; p[i + 2] += n.z * lift; }
  g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3));
  g.setAttribute('normal', new T.BufferAttribute(new Float32Array(Array(6).fill([n.x, n.y, n.z]).flat()), 3)); return g;
}
// Кабина: снизу и сверху прямоугольник, между ними стойки. Стёкла чуть меньше граней.
function cabin({ low, high, y0, y1, r = .1, split = .5 }) {
  const [w0, a0, b0] = low, [w1, a1, b1] = high,
    shell = hull([[w0 - r, y0, a0 + r], [w0 - r, y0, b0 - r], [w1 - r, y1 - r, a1 + r], [w1 - r, y1 - r, b1 - r]], r), glass = [];
  const at = (side, u, v) => {
    const w = w0 + (w1 - w0) * v, a = a0 + (a1 - a0) * v, b = b0 + (b1 - b0) * v; return [side * w, y0 + (y1 - y0) * v, a + (b - a) * u];
  }, lo = .2, hi = .84;
  for (const s of [-1, 1]) for (const [u, v] of [[.1, split - .025], [split + .025, .92]]) {
    const q = [at(s, u, lo), at(s, v, lo), at(s, v - (u > split ? .05 : 0), hi), at(s, u + (u < split ? .05 : 0), hi)];
    glass.push(s > 0 ? pane(q[3], q[2], q[1], q[0], .016) : pane(...q, .016));
  }
  const across = (z0, z1, front) => {
    const p = (side, v) => [side * (w0 + (w1 - w0) * v) * .84, y0 + (y1 - y0) * v, z0 + (z1 - z0) * v];
    return front ? pane(p(1, lo), p(-1, lo), p(-1, hi), p(1, hi), .02) : pane(p(-1, lo), p(1, lo), p(1, hi), p(-1, hi), .02);
  };
  glass.push(across(a0, a1, true), across(b0, b1, false));
  return { shell, glass };
}
// Крыло над колесом, приметная деталь машины с обложки: широкая скруглённая дуга, внутренний край утоплен в кузов
const arch = (x, z, r = .53, thick = .085) => {
  const side = Math.sign(x), wide = .25, round = .06, ring = [];
  for (const [far, along, from] of [[r + thick - round, wide - round, 0], [r - thick + round, wide - round, 1], [r - thick + round, round - wide, 2],
    [r + thick - round, round - wide, 3]]) for (let i = 0; i < 4; i++) {
    const a = (from + i / 3) * PI / 2; ring.push(new T.Vector2(far + Math.cos(a) * round, along + Math.sin(a) * round));
  }
  ring.push(ring[0].clone());
  return put(new T.LatheGeometry(ring, 24, PI, PI), { at: [x + side * (.13 - wide), WHEEL, z], turn: [0, 0, -PI / 2] });
};
const arches = (x = .93, r, thick) => [-1, 1].flatMap(s => [arch(s * x, -BASE, r, thick), arch(s * x, BASE, r, thick)]);
// Тёмная ниша за колесом: повёрнутое колесо прячется в неё, а не в крашеный борт
const wells = x => [-1, 1].flatMap(s => [-BASE, BASE].map(z => put(tube(.47, .02, 24), { at: [s * x, WHEEL + .02, z], turn: [0, 0, PI / 2] })));
const skirts = (x, y = .27) => [-1, 1].map(s => hull([[s * x, y, -.78], [s * x, y, .78]], .075, { mirror: false }));

// Днище: в прыжке и в полёте машина показывает его в замедлении. Матовое, иначе фонарь горел бы в нём белым шаром
const belly = (y, side = .34) => [put(box(1.5, .04, 3.6), { at: [0, y, 0], paint: DARK }), put(box(.3, .07, 2.5), { at: [0, y - .03, 0], paint: STEEL }),
  ...[-BASE, BASE].map(z => put(tube(.055, 1.6, 10), { at: [0, y - .02, z], turn: [0, 0, PI / 2], paint: STEEL })),
  put(tube(.05, 2.3, 10), { at: [side, y - .03, .55], turn: [PI / 2, 0, 0], paint: METAL }),
  put(tube(.1, .62, 14), { at: [side, y + .02, 1.45], turn: [PI / 2, 0, 0], paint: METAL })];

// Кузова. paint: цвет игрока, dark: стёкла и пластик, rough: матовое, tail и head: огни. number: где на крыше номер.
const BODIES = [
  () => { // Купе с антикрылом: та самая, с обложки
    const top = cabin({ low: [.88, -.72, 1.42], high: [.68, -.02, .98], y0: .74, y1: 1.29 });
    return {
      paint: [hull([[.8, .34, -2.02], [.76, .55, -2.04], [.84, .7, -.9], [.86, .32, 2.02], [.84, .76, 2.04], [.86, .76, .6]], .1), top.shell,
        ...arches(),
        hull([[.98, 1.2, 1.98], [.98, 1.2, 2.24]], .035), put(box(.05, .2, .34), { at: [.99, 1.2, 2.1] }),
          put(box(.05, .2, .34), { at: [-.99, 1.2, 2.1] })],
      dark: [...top.glass, hull([[.8, .24, -2.02], [.8, .24, 2.04]], .09, { detail: 5 }), ...skirts(.92), ...wells(.955),
        put(box(.09, .36, .18), { at: [.55, 1.0, 2.06] }), put(box(.09, .36, .18), { at: [-.55, 1.0, 2.06] })],
      rough: belly(.15),
      tail: [hull([[.76, .66, 2.12], [.76, .72, 2.12]], .045)],
        head: [-1, 1].map(s => hull([[s * .72, .52, -2.13], [s * .42, .5, -2.15]], .05, { mirror: false })), number: [0, 1.295, .48, 0],
        pipes: [[-.5, .27, 2.18], [.5, .27, 2.18]],
    };
  },
  () => { // Хэтчбек: короткий, высокий, с люстрой фар на крыше
    const top = cabin({ low: [.9, -.78, 1.84], high: [.74, -.14, 1.58], y0: .8, y1: 1.46, r: .12, split: .54 });
    return {
      paint: [hull([[.8, .34, -1.9], [.76, .66, -1.88], [.84, .8, -.9], [.86, .34, 1.84], [.86, .84, 1.86]], .12), top.shell, ...arches(.93, .54, .1),
        hull([[.72, 1.5, 1.72], [.72, 1.47, 1.98]], .04)],
      dark: [...top.glass, hull([[.8, .25, -1.92], [.82, .25, 1.88]], .1), ...skirts(.92), ...wells(.975), hull([[.56, 1.55, .1], [.56, 1.55, .16]], .05)],
      rough: belly(.15),
      tail: [-1, 1].map(s => hull([[s * .8, .72, 1.99], [s * .8, 1.0, 1.95], [s * .58, .72, 2.0]], .05, { mirror: false })).concat(hull([[.5, .78, 1.99]], .032)),
      head: [...[-1, 1].map(s => put(tube(.15, .08, 20), { at: [s * .6, .62, -2.0], turn: [PI / 2, 0, 0] })),
        ...[-.42, -.14, .14, .42].map(x => put(tube(.1, .07, 16), { at: [x, 1.6, .05], turn: [PI / 2, 0, 0] }))],
      number: [0, 1.468, .74, 0], pipes: [[.55, .27, 2.02]],
    };
  },
  () => { // Пикап: кабина спереди, сзади кузов с дугами
    const top = cabin({ low: [.9, -.98, .42], high: [.74, -.42, .26], y0: .82, y1: 1.44, split: .62 });
    return {
      paint: [hull([[.82, .38, -2.08], [.8, .68, -2.06], [.86, .82, -1.0], [.88, .38, .3], [.88, .84, .3]], .11), top.shell,
        hull([[.9, .4, .4], [.9, .5, 2.04], [.9, .4, 2.04]], .1),
        ...[-1, 1].map(s => hull([[s * .91, .55, .3], [s * .91, .84, .3], [s * .91, .55, 2.05], [s * .91, .84, 2.05]], .075, { mirror: false })),
        hull([[.86, .55, 2.05], [.86, .82, 2.05]], .075), ...arches(.95, .55, .1)],
      dark: [...top.glass, hull([[.82, .27, -2.06], [.84, .27, 2.08]], .1), ...skirts(.94), ...wells(.99),
        ...[.62, 1.1].flatMap(z => [put(tube(.045, .66, 10), { at: [.7, 1.12, z] }), put(tube(.045, .66, 10), { at: [-.7, 1.12, z] }),
          put(tube(.045, 1.48, 10), { at: [0, 1.45, z], turn: [0, 0, PI / 2] })])],
      // Пол кузова и запаска матовые: блестящий пол вспыхивал бы белым под каждым фонарём
      rough: [...belly(.17, -.34), put(box(1.62, .06, 1.6), { at: [0, .63, 1.2], paint: DARK }),
        put(new T.TorusGeometry(.25, .11, 10, 26), { at: [0, .8, 1.5], turn: [PI / 2 + .3, 0, 0], paint: RUBBER }),
        put(tube(.17, .12, 20), { at: [0, .8, 1.5], turn: [.3, 0, 0], paint: METAL })],
      tail: [hull([[.74, .72, 2.14], [.74, .76, 2.14]], .05)],
      head: [-1, 1].map(s => hull([[s * .7, .58, -2.18], [s * .52, .7, -2.17]], .07, { mirror: false })), number: [0, 1.448, -.08, 0],
      pipes: [[-.92, .3, 1.2], [.92, .3, 1.2]],
    };
  },
  () => { // Фургончик: высокий и смешной, когда идёт боком
    const top = cabin({ low: [.93, -1.62, 1.98], high: [.82, -1.02, 1.88], y0: .86, y1: 1.78, r: .15, split: .36 });
    return {
      paint: [hull([[.84, .36, -1.96], [.84, .76, -1.94], [.88, .36, 1.96], [.88, .88, 1.98]], .13), top.shell, ...arches(.95, .53, .09)],
      dark: [...top.glass, hull([[.86, .26, -1.98], [.88, .26, 2.0]], .1), ...skirts(.94), ...wells(1.005),
        ...[-.72, 1.62].map(z => put(box(1.5, .07, .09), { at: [0, 1.87, z] })),
        ...[-1, 1].map(s => put(box(.06, .06, 2.42), { at: [s * .72, 1.87, .45] }))],
      rough: belly(.16),
      tail: [-1, 1].map(s => hull([[s * .84, .74, 2.1], [s * .84, 1.24, 2.05]], .055, { mirror: false })),
        head: [-1, 1].map(s => put(tube(.17, .08, 22), { at: [s * .62, .68, -2.1], turn: [PI / 2, 0, 0] })), number: [0, 1.792, .5, 0],
        pipes: [[.6, .27, 2.12]],
    };
  },
];

const shapes = [];
function wheelShape() {
  const spokes = Array.from({ length: 5 },
    (_, i) => put(box(.05, .3, .085), { at: [.155, Math.cos(i * PI * .4) * .16, Math.sin(i * PI * .4) * .16], turn: [i * PI * .4, 0, 0], paint: METAL }));
  return { rubber: join([put(new T.TorusGeometry(WHEEL - .115, .115, 12, 30), { turn: [0, PI / 2, 0], size: [1, 1, 1.45], paint: RUBBER }),
    put(tube(WHEEL - .1, .26, 26), { turn: [0, 0, PI / 2], paint: 0x050508 })]),
    rim: join([...spokes, put(new T.TorusGeometry(.295, .028, 8, 28), { at: [.15, 0, 0], turn: [0, PI / 2, 0], paint: METAL }),
      put(tube(.07, .09, 14), { at: [.14, 0, 0], turn: [0, 0, PI / 2], paint: METAL })]) };
}
const paper = number => picture((c, w) => {
  c.clearRect(0, 0, w, w); c.fillStyle = 'rgba(255,250,240,.96)'; c.beginPath(); c.arc(w / 2, w / 2, w * .46, 0, 7); c.fill();
  c.fillStyle = '#0a0a12'; c.font = `800 ${w * (String(number).length > 1 ? .46 : .62)}px Unbounded, "Arial Black", sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(number, w / 2, w * .53);
}, 160);

export const paints = { gloss: null, matte: null };
let wheel = null;
// Блик фонаря не ярче limit. Иначе свечение раздуло бы его на всю крышу, и номер под ним пропал бы
function soften(material, limit) {
  const spot = 'vec3 totalSpecular = reflectedLight.directSpecular';
  material.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(spot, `${spot} / (1. + reflectedLight.directSpecular / ${limit.toFixed(2)})`);
  };
  material.customProgramCacheKey = () => `блик ${limit}`; return material;
}
function materials() {
  if (paints.matte) return;
  paints.matte = new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, metalness: .1 });
  paints.gloss = soften(new T.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .55 }), 1.6);
}

export class Car {
  constructor(seat, hex) {
    materials(); wheel ??= wheelShape();
    const kind = seat % BODIES.length; if (!shapes[kind]) {
      const b = BODIES[kind](), coat = g => put(g, { paint: 0xffffff });
      shapes[kind] = { paint: join(b.paint, ['position', 'normal']), dark: join(b.dark.map((g, i) => put(g, { paint: i < 6 ? GLASS : DARK }))),
        rough: join(b.rough),
        tail: join(b.tail.map(coat), ['position', 'normal']), head: join(b.head.map(coat), ['position', 'normal']), number: b.number,
        pipes: b.pipes };
    }
    const shape = shapes[kind]; this.kind = kind; this.pipes = shape.pipes;
    // root едет по дороге, flip кувыркается вокруг середины, body кренится
    this.root = new T.Group(); this.flip = new T.Group(); this.whole = new T.Group(); this.body = new T.Group();
    this.root.add(this.flip); this.flip.add(this.whole); this.whole.add(this.body);
    this.flip.position.y = MIDDLE; this.whole.position.y = -MIDDLE;
    // чуть светится своим цветом: под фонарём свою машину всё равно узнают
    this.coat = soften(new T.MeshStandardMaterial({ color: hex, roughness: .46, metalness: .1, envMapIntensity: 1.1, emissiveIntensity: .16 }), .6);
    this.tail = new T.MeshBasicMaterial({ color: color('#ff3a24', 3) }); this.head = new T.MeshBasicMaterial({ color: color('#eaf6ff', 2.3) });
    this.body.add(new T.Mesh(shape.paint, this.coat), new T.Mesh(shape.dark, paints.gloss), new T.Mesh(shape.tail, this.tail),
      new T.Mesh(shape.head, this.head), new T.Mesh(shape.rough, paints.matte));
    this.plate = new T.Mesh(new T.PlaneGeometry(.92, .92),
      new T.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    this.plate.position.set(...shape.number.slice(0, 3)); this.plate.rotation.set(-PI / 2, 0, 0); this.body.add(this.plate);
    this.wheels = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => {
      const steer = new T.Group(), roll = new T.Group(); steer.position.set(x * TRACK, WHEEL, z * BASE); if (x < 0) roll.scale.x = -1;
      roll.add(new T.Mesh(wheel.rubber, paints.matte), new T.Mesh(wheel.rim, paints.gloss)); steer.add(roll);
      this.whole.add(steer); return { steer, roll, front: z < 0, x: x * TRACK, z: z * BASE };
    });
    this.turned = 0; this.number = null; this.hex = null; this.dress(hex, seat + 1);
  }
  // Цвет и номер могут смениться посреди партии
  dress(hex, number) {
    if (hex !== this.hex) { this.hex = hex; this.coat.color.set(hex); this.coat.emissive.set(hex); this.glow = new T.Color(hex); }
    if (number !== this.number) {
      this.number = number; this.plate.material.map?.dispose(); this.plate.material.map = paper(number); this.plate.material.needsUpdate = true;
    }
  }
  // steer: куда повёрнуты передние колёса, go: сколько метров проехали, brake: ярко ли горят стопы
  move({ steer = 0, go = 0, lock = false, brake = 0, lean = 0, pitch = 0, roll = 0, tumble = 0, bounce = 0 }) {
    this.turned -= go / WHEEL;
    for (const w of this.wheels) { w.steer.rotation.y = w.front ? -steer : 0; if (w.front || !lock) w.roll.rotation.x = this.turned; }
    this.tail.color.setRGB(2.4 + brake * 1.6, .3 + brake * .42, .18 + brake * .2);
    this.body.rotation.set(pitch, 0, lean); this.body.position.y = bounce; this.flip.rotation.set(tumble, 0, -roll, 'YXZ');
  }
}
