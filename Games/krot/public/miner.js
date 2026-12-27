// Шахтёр: комбинезон цвета игрока, каска с фонарём, очки и платок на всё лицо. Снаружи все одинаковые, поэтому крот ничем не отличается, пока не снимет каску.
import { T, TAU, clamp, smooth, ease, dice, Part, part, put, group, glow, blot, texture, plane, clayWith, mood } from './model.js';

const YELLOW = 0xffc414, HOOD = 0x2d2a33, STEEL = { shine: .16, metal: 1 }, CLOTH = { shine: .86 }, DYED = { shine: .86, glow: .16 }, SKIN = [0xf0b48a, 0xc98a5e, 0x8d5a3b, 0xf4c7a1, 0xa86f49, 0xe3a274, 0x6f4630, 0xd9996b];

/* ---------- каска, очки, платок ---------- */
function helmet(p, color, k = 1) {
  const gloss = { shine: .27, metal: .03 };
  p.dome(YELLOW, [0, .02 * k, -.015 * k], [.375 * k, .325 * k, .41 * k], undefined, gloss); p.hoop(YELLOW, [0, .025 * k, .015 * k], .405 * k, .035 * k, [Math.PI / 2, 0, 0], gloss); p.tube(YELLOW, [0, .02 * k, .015 * k], .4 * k, .41 * k, .02 * k, undefined, gloss, 32);
  if (color) p.add(new T.TorusGeometry(1, .24, 8, 30, Math.PI * .69), color, [0, .02 * k, -.015 * k], [.42 * k, .318 * k, .39 * k], [0, Math.PI / 2, 0], { shine: .4, glow: .3 }); // широкая полоса цвета игрока, от затылка до фонаря: сажа на неё не садится
  for (const [x, y, a] of [[0, .345, .1], [-.13, .32, .06], [.13, .32, .06]].slice(color ? 1 : 0)) p.add(new T.TorusGeometry(1, a, 8, 26, Math.PI), 0xf0b00c, [x * k, .02 * k, -.015 * k], [.41 * k, y * k, x ? .37 * k : .405 * k], [0, Math.PI / 2, 0], gloss);
  p.tube(0x33343d, [0, .16 * k, .33 * k], .1 * k, .115 * k, .13 * k, [Math.PI / 2 - .25, 0, 0], { shine: .4, metal: .6 }, 20); p.hoop(0xe8edf5, [0, .178 * k, .395 * k], .098 * k, .02 * k, [-.25, 0, 0], STEEL); p.ball(0xfff3d6, [0, .178 * k, .385 * k], [.08 * k, .08 * k, .035 * k], [-.25, 0, 0], { shine: .3, glow: 2 }, 16);
}
function goggles(p, r, x, y, z, yaw = .24) {
  for (const s of [-1, 1]) { p.hoop(0xdfe5ee, [s * x, y, z], r, r * .2, [0, s * yaw, 0], STEEL); p.ball(0xd3121b, [s * x, y, z - r * .1], [r * .93, r * .93, r * .32], [0, s * yaw, 0], { shine: .07, metal: .12, glow: .32 }, 20); p.ball(0xffffff, [s * x - r * .32, y + r * .36, z + r * .2], [r * .15, r * .1, r * .06], [0, s * yaw, 0], { shine: .2, glow: 1.2 }, 8); }
  p.rod(0xc3cad6, [-x + r * .9, y, z + r * .04], [x - r * .9, y, z + r * .04], r * .14, STEEL, 8);
}
const hoodHead = color => part(p => {
  p.ball(HOOD, [0, 0, 0], [.305, .3, .295], undefined, CLOTH); goggles(p, .118, .132, .02, .255); p.add(new T.TorusGeometry(.306, .036, 8, 30, Math.PI * 1.36), 0x17161b, [0, .02, 0], 1, [Math.PI / 2, 0, Math.PI * .82], { shine: .7 });
  p.ball(color, [0, -.155, .012], [.318, .17, .312], undefined, DYED); p.add(new T.ConeGeometry(.2, .3, 4, 1).rotateX(Math.PI), color, [0, -.27, .16], [1.15, 1, .5], [-.12, 0, 0], DYED); p.ball(color, [0, -.12, -.3], [.09, .07, .07], undefined, DYED, 10);
}, clayWith());

/* ---------- люди под каской: у каждого своя смешная причёска ---------- */
const HAIR = [
  p => { for (let i = 0; i < 8; i++) { const a = (i - 1.6) * .29; p.add(new T.ConeGeometry(.075, .32, 7), 0x35d07f, [0, Math.cos(a) * .4, Math.sin(-a) * .33 + .02], [.8, 1, 1.1], [-a, 0, 0], { shine: .5 }); } },
  p => { const r = dice(3); for (let i = 0; i < 46; i++) { const a = r() * TAU, y = r(), k = Math.sqrt(1 - y * y * .7); p.ball(0x24130c, [Math.cos(a) * .3 * k, .12 + y * .34, Math.sin(a) * .28 * k - .07], .125, undefined, CLOTH, 8); } },
  p => { for (let i = 0; i < 26; i++) p.ball(0xe2571e, [Math.sin(i * .62) * (.09 - i * .0022), .27 + i * .017, Math.cos(i * .62) * (.09 - i * .0022)], .04, undefined, { shine: .5 }, 8); p.ball(0xe2571e, [0, .2, -.03], [.26, .11, .26], undefined, CLOTH); },
  p => { p.rod(0x6b3f1f, [0, .27, 0], [.02, .42, .02], .018, CLOTH, 6); for (const s of [-1, 1]) p.ball(0x5ab84a, [s * .085 + .02, .45, .02], [.1, .03, .05], [0, 0, s * .5], { shine: .45 }, 10); },
  p => { p.ball(0x6a35b8, [0, .1, -.04], [.31, .24, .3], undefined, CLOTH); for (const s of [-1, 1]) { p.ball(0x6a35b8, [s * .25, .32, -.02], .135, undefined, CLOTH, 12); p.hoop(0xffd24a, [s * .2, .25, -.02], .06, .02, [Math.PI / 2, s * .9, 0], { shine: .4 }); } },
  p => { p.ball(0xff6fae, [0, .17, -.05], [.35, .24, .33], undefined, { shine: .55 }); p.tube(0xff6fae, [0, .2, -.02], .335, .35, .09, undefined, { shine: .55 }, 26); },
  p => { const r = dice(9); for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 1 - i / 26 * .75, k = Math.sqrt(1 - y * y); V.set(Math.cos(a) * k, y, Math.sin(a) * k - .25).normalize(); p.rod(0x2f6fe0, [V.x * .2, .02 + V.y * .2, V.z * .2], [V.x * .42, .05 + V.y * (.42 + r() * .12), V.z * .42], .035, CLOTH, 5); } },
  p => { p.rod(0x7a4a26, [0, .24, 0], [.03, .5, 0], .05, CLOTH, 8); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; p.ball(0x3fae52, [.03 + Math.cos(a) * .15, .5 - .03, Math.sin(a) * .15], [.17, .025, .06], [0, -a, -.45], { shine: .5 }, 10); } },
];
const V = new T.Vector3(), SIZE = 1.18; // во столько раз человек крупнее, чем вылеплен
const manHead = i => {
  const skin = SKIN[i % 8], soft = { shine: .6 }, head = part(p => {
    p.ball(skin, [0, 0, 0], [.3, .3, .285], undefined, soft); p.ball(skin, [0, -.03, .3], [.062, .055, .07], undefined, soft, 12); for (const s of [-1, 1]) {
      p.ball(skin, [s * .3, -.01, 0], [.05, .075, .05], undefined, soft, 10); p.ball(0xffffff, [s * .105, .06, .245], [.062, .075, .045], undefined, { shine: .2 }, 14); p.ball(0x15100f, [s * .1, .055, .283], [.03, .038, .02], undefined, { shine: .1 }, 10); p.ball(0xe8745f, [s * .185, -.06, .222], [.05, .035, .025], undefined, soft, 10); p.rod(0x2a1710, [s * .06, .16, .262], [s * .155, .185, .235], .016, CLOTH, 6);
    }
    HAIR[i % 8](p);
  });
  head.mouth = put(head, part(p => { p.add(new T.TorusGeometry(.085, .02, 8, 16, Math.PI), 0x5b1512, [0, .042, 0], 1, [-.15, 0, Math.PI], { shine: .5 }); }), 0, -.127, .262); // рот отдельно: перевернётся, если бригада проиграла
  return head;
};

/* ---------- крот ---------- */
let fur;
function furry() { // мех: много прозрачных слоёв, в каждом остались только волоски
  if (fur) return fur;
  const SHELLS = 20, base = new T.SphereGeometry(1, 56, 36), n = base.attributes.position.count, pos = new Float32Array(n * 3 * SHELLS), nor = new Float32Array(n * 3 * SHELLS), layer = new Float32Array(n * SHELLS), idx = [];
  for (let s = 0; s < SHELLS; s++) { for (let i = 0; i < n; i++) { const o = (s * n + i) * 3; for (let k = 0; k < 3; k++) { pos[o + k] = base.attributes.position.array[i * 3 + k]; nor[o + k] = base.attributes.normal.array[i * 3 + k]; } layer[s * n + i] = s / (SHELLS - 1); } for (const i of base.index.array) idx.push(s * n + i); }
  const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.BufferAttribute(pos, 3)); geometry.setAttribute('normal', new T.BufferAttribute(nor, 3)); geometry.setAttribute('layer', new T.BufferAttribute(layer, 1)); geometry.setIndex(idx);
  const material = new T.MeshStandardMaterial({ color: 0x8a5a38, roughness: .88 }); material.onBeforeCompile = s => {
    s.vertexShader = `attribute float layer;varying float vLayer;varying vec3 vDir;\n${s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position*(1.+layer*.15);transformed.y-=layer*layer*.055;transformed+=.02*layer*sin(position.yzx*9.);vLayer=layer;vDir=position;')}`;
    s.fragmentShader = `varying float vLayer;varying vec3 vDir;float fh(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}\n${s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q=normalize(vDir)*46.;vec3 c=floor(q),f=fract(q)-.5;float len=.45+.55*fh(c),d=length(f);if(vLayer>.04&&(vLayer>len||d>.62*(1.-vLayer/len*.75)))discard;
        diffuseColor.rgb*=mix(.16,1.15,vLayer)*(.7+.6*fh(c+9.));`)}`;
  };
  return fur = { geometry, material };
}
export const beastly = () => ({ head: moleHead(), paw: pawShape() });
function moleHead() {
  const g = new T.Group(), f = furry(), ball = (x, y, z, w, h, d) => { const m = new T.Mesh(f.geometry, f.material); m.scale.set(w, h, d); m.castShadow = true; put(g, m, x, y, z); return m; };
  ball(0, -.06, -.02, .37, .42, .34); ball(0, -.115, .235, .2, .155, .17); for (const s of [-1, 1]) ball(s * .3, .2, -.05, .085, .085, .06);
  g.add(part(p => {
    goggles(p, .135, .165, .075, .315, .3); p.add(new T.TorusGeometry(.385, .036, 8, 34, Math.PI * 1.3), 0x201a1c, [0, .08, -.02], 1, [Math.PI / 2, 0, Math.PI * .85], { shine: .7 });
    p.ball(0xd8432f, [0, -.055, .43], [.1, .08, .075], undefined, { shine: .13, metal: .05 }, 20); for (const s of [-1, 1]) { p.box(0xf3e6c8, [s * .036, -.265, .345], [.066, .1, .035], .012, [-.1, 0, 0], { shine: .3 }); for (let i = 0; i < 3; i++) p.rod(0xe8d9bd, [s * .12, -.12 - i * .022, .36], [s * .4, -.07 - i * .07, .37], .0055, CLOTH, 5); }
    p.ball(0x3a0f0c, [0, -.225, .315], [.075, .035, .03], undefined, { shine: .6 }, 12);
  })); return g;
}
const pawShape = () => { const p = new Part(); p.ball(0x6d4227, [0, 0, 0], [.125, .1, .115], undefined, CLOTH, 14); for (let i = 0; i < 4; i++) p.add(new T.ConeGeometry(.026, .13, 7), 0xf0e2c4, [(i - 1.5) * .056, .075, .075], [1, 1, 1], [.85, 0, (1.5 - i) * .16], { shine: .3 }); return p.geometry(); };

/* ---------- номер над головой, а пока все знакомятся, номер и имя ---------- */
const ink = '#0b0b10', TAG = { w: 760, h: 96, tall: .42 }; // табличка с именем: размер картинки и высота в мире
const box = (c, x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }, font = (c, size) => { c.font = `800 ${size}px Unbounded, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; };
const badge = (number, color) => texture((c, w, h) => {
  c.fillStyle = ink; c.beginPath(); c.moveTo(w / 2 - 24, h - 40); c.lineTo(w / 2 + 24, h - 40); c.lineTo(w / 2, h - 2); c.fill(); box(c, 8, 4, w - 16, h - 40, 34, ink); box(c, 17, 13, w - 34, h - 58, 27, color); c.fillStyle = ink; font(c, w * .54); c.fillText(number, w / 2, (h - 32) / 2 + 3);
}, 160, 176);
function nameplate(number, color, name) {
  let wide = 0; const map = texture((c, w, h) => {
    let size = 62; font(c, size); const long = c.measureText(name).width, room = w - h - 34; if (long > room) font(c, size *= room / long); const text = Math.min(long, room), all = h + 10 + text + 24, x = (w - all) / 2; wide = all;
    box(c, x, 0, all, h, 30, 'rgba(8,6,10,.82)'); box(c, x + 9, 9, h - 18, h - 18, 23, color); c.fillStyle = '#fff6e6'; c.fillText(name, x + h + 10 + text / 2, h * .53); c.fillStyle = ink; font(c, 56); c.fillText(number, x + h / 2, h * .53);
  }, TAG.w, TAG.h); return { map, wide: wide / TAG.h * TAG.tall };
}

/* ---------- всё вместе ---------- */
export function miner(scene, top, index, beast) { // beast: голова крота, одна на всех. Её делают заранее, чтобы развязка не споткнулась
  const root = group(scene), hips = group(root), neck = group(hips, 0, .98, 0), look = group(neck), lid = group(neck), beam = group(neck, 0, .1, 0), shade = blot(.95, .6, .6); put(root, shade, 0, .012, 0);
  const lamp = glow(0xfff1cf, .8, .85, 1.15), cone = new T.Mesh(new T.ConeGeometry(.62, 3.2, 20, 1, true).translate(0, -1.6, 0), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { power: { value: 0 } },
    vertexShader: 'varying float k;varying float e;void main(){k=-position.y/3.2;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'varying float k;varying float e;uniform float power;void main(){gl_FragColor=vec4(vec3(1.,.86,.6)*pow(clamp(1.-k,0.,1.),1.7)*pow(max(e,0.),1.6)*power,1.);}' }));
  put(beam, lamp, 0, .235, .5); put(beam, cone, 0, .235, .4); cone.rotation.x = -Math.PI / 2 + .12;
  const band = put(neck, part(p => { p.hoop(0x24222a, [0, .13, 0], .305, .034, [Math.PI / 2 - .1, 0, 0], { shine: .7 }); p.tube(0x33343d, [0, .165, .3], .062, .07, .09, [Math.PI / 2, 0, 0], { shine: .4, metal: .6 }, 16); p.ball(0xfff3d6, [0, .165, .345], [.055, .055, .03], undefined, { glow: 1.1 }, 12); })); band.visible = false;
  const cloth = clayWith(); let color = null, number = null, name = null, wide = 1, torso, hood, hat, man, tag, plateMesh, sleeves = [], legs = [], shown = 'hood';
  const tagMat = new T.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false }), nameMat = tagMat.clone(); plateMesh = new T.Mesh(plane(), tagMat); plateMesh.scale.set(.6, .66, 1); plateMesh.renderOrder = 20; tag = new T.Mesh(plane(), nameMat); tag.scale.set(TAG.w / TAG.h * TAG.tall, TAG.tall, 1); tag.renderOrder = 21; top.add(plateMesh, tag);

  function dress(p) { // цвет и номер могут смениться посреди партии
    if (color !== p.color) {
      color = p.color; const dark = new T.Color(color).multiplyScalar(.55); for (const m of [torso, hood, hat]) m?.removeFromParent(); for (const m of [...sleeves, ...legs]) m.removeFromParent();
      torso = part(q => {
        q.pill(0x565b68, [0, .74, 0], .235, .2, undefined, CLOTH); q.ball(color, [0, .565, 0], [.285, .235, .255], undefined, DYED); q.tube(color, [0, .7, .012], .24, .275, .2, undefined, DYED, 22); q.box(color, [0, .83, .2], [.27, .2, .07], .03, [-.12, 0, 0], DYED);
        for (const s of [-1, 1]) { q.ball(0x565b68, [s * .235, .86, .03], .098, undefined, CLOTH, 14); q.rod(color, [s * .12, .9, .2], [s * .16, .97, -.02], .032, DYED, 8); q.rod(color, [s * .16, .97, -.02], [s * .11, .74, -.24], .032, DYED, 8); q.ball(0xf0c04a, [s * .115, .885, .232], .024, undefined, { shine: .3, metal: .7 }, 8); }
        q.box(dark, [0, .78, .238], [.14, .085, .025], .01, [-.12, 0, 0], CLOTH); q.tube(0x3a2415, [0, .6, 0], .287, .288, .055, undefined, { shine: .6 }, 24); q.box(0xd9a53b, [0, .6, .285], [.09, .065, .03], .012, undefined, { shine: .3, metal: .8 }); q.box(0x5b3a22, [0, .76, -.27], [.3, .3, .14], .05, undefined, CLOTH); q.tube(0x8b909c, [0, .94, -.28], .055, .055, .34, [0, 0, Math.PI / 2], { shine: .4, metal: .6 }, 12);
      }, cloth); hips.add(torso); hood = hoodHead(color); look.add(hood); hood.visible = shown === 'hood'; put(lid, hat = part(p => helmet(p, color)), 0, .155, 0);
      sleeves = [-1, 1].map(() => { const m = part(q => { q.tube(0x565b68, [0, .5, 0], .062, .078, 1, undefined, CLOTH, 12); }, cloth); hips.add(m); m.hand = part(q => { q.ball(0xd8b98a, [0, 0, 0], [.088, .088, .088], undefined, CLOTH, 12); q.ball(0xd8b98a, [.03, .065, .02], [.035, .05, .035], undefined, CLOTH, 8); }, cloth); hips.add(m.hand); return m; });
      legs = [-1, 1].map(s => { const g = group(root, s * .125, .42, 0); g.add(part(q => { q.ball(color, [0, -.01, 0], .122, undefined, DYED, 14); q.tube(color, [0, -.15, 0], .12, .105, .28, undefined, DYED, 18); q.box(dark, [0, -.17, .1], [.12, .12, .03], .012, undefined, CLOTH); q.box(0x33241d, [0, -.345, .045], [.18, .15, .3], .06, undefined, { shine: .5 }); q.box(0x1c1512, [0, -.41, .045], [.19, .03, .31], .012, undefined, { shine: .8 }); }, cloth)); return g; });
      number = name = null;
    }
    if (number === p.number && name === p.name) return;
    number = p.number; name = p.name; for (const m of [tagMat, nameMat]) { m.map?.dispose(); m.needsUpdate = true; } tagMat.map = badge(number, color); ({ map: nameMat.map, wide } = nameplate(number, color, name));
  }
  function face(kind) { // hood: все одинаковые, man: человек, mole: крот
    if (kind === shown) return; shown = kind; hood.visible = kind === 'hood';
    if (kind === 'man' && !man) look.add(man = manHead(index)); if (man) man.visible = kind === 'man'; if (kind === 'mole') { look.add(beast.head); beast.head.position.set(0, 0, 0); beast.head.visible = true; for (const m of sleeves) m.hand.geometry = beast.paw; } else if (beast.head.parent === look) beast.head.visible = false;
  }

  const s = { x: 0, y: 0, z: 0, turn: 0, step: 0, lean: 0, t: Math.random() * 9, hop: 0, tumble: 0, soot: 0, up: [0, 0], lidUp: 0 }, hand = new T.Vector3(), from = new T.Vector3();
  function reach(i, x, y, z, k) { // рука тянется от плеча к точке, в координатах тела
    const m = sleeves[i], g = m.hand; g.position.lerp(hand.set(x, y, z), k); from.set((i ? 1 : -1) * .235, .86, .03); m.position.copy(from); V.copy(g.position).sub(from); const l = Math.max(.05, V.length()); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(hand.set(0, 1, 0), V.normalize());
  }
  return {
    root, state: s, dress, face, get shown() { return shown; }, get wide() { return wide; },
    spot: (h = 1.1) => new T.Vector3(s.x, s.y + h, s.z),
    kick() { s.hop = 1; }, fall(side) { s.tumble = 1; s.side = side; },
    // a: { x, z, y, v: скорость, turn: куда смотрит (0 на зрителя), knob: за что держится, wave: машет, bars: держится за прутья клетки, cheer: прыгает, sad: расстроен, soot, dark, lid: 0…1 каска снята, fast: без сглаживания }
    pose(dt, a) {
      const { calm } = mood; s.t += dt; const k = a.fast ? 1 : ease(dt, .07); s.x = a.fast || Math.abs(a.x - s.x) > 6 ? a.x : s.x + (a.x - s.x) * ease(dt, .035); s.z += ((a.z ?? 0) - s.z) * k; s.turn += (a.turn - s.turn) * (a.fast ? 1 : ease(dt, .06)); s.hop = Math.max(0, s.hop - dt * 1.9); s.tumble = Math.max(0, s.tumble - dt * 1.05); s.soot += (a.soot - s.soot) * ease(dt, .12);
      const run = clamp(Math.abs(a.v) / 6); s.step += Math.abs(a.v) * dt * 2.3; s.lean += (clamp(a.v / 6, -1, 1) * .2 - s.lean) * ease(dt, .07); const swing = Math.sin(s.step * 1.7), cheer = a.cheer ? Math.abs(Math.sin(s.t * 7 + index)) * .26 * (calm ? .4 : 1) : 0, hop = Math.sin(Math.PI * clamp(s.hop)) * .3;
      const u = 1 - s.tumble, down = s.tumble ? smooth(u / .22) * (1 - smooth((u - .55) / .4)) : 0, fly = s.tumble ? Math.sin(Math.PI * clamp(u / .4)) * .55 : 0; s.y = (a.y ?? 0) + cheer + hop + fly;
      root.scale.setScalar(SIZE); root.position.set(s.x + (s.side ?? 0) * down * .25, s.y, s.z); root.rotation.set(0, s.turn, 0); root.rotation.z = -s.lean * Math.cos(s.turn * .5) * (a.knob ? 0 : 1) - (s.side ?? 0) * down * 1.35; shade.position.y = .012 - s.y; shade.material.opacity = .6 * (1 - clamp(s.y * 1.2));
      const bob = run ? Math.abs(Math.cos(s.step * 1.7)) * .06 * run : Math.sin(s.t * 2.2 + index) * .008; hips.position.y = bob; hips.rotation.set(run * .12 + (a.knob ? .1 : 0), 0, 0); neck.rotation.set((a.nod ?? 0) + (a.knob ? .05 : 0), (a.look ?? 0) + (run || a.knob ? 0 : Math.sin(s.t * .7 + index * 2.1) * .16), Math.sin(s.t * 1.1 + index) * .02 + (a.tilt ?? 0));
      legs.forEach((g, i) => { g.rotation.x = (i ? 1 : -1) * swing * .95 * run + (cheer ? (i ? .35 : -.2) : 0) + (a.knob ? (i ? .12 : -.16) : 0); g.position.y = .42 + bob * .4; });
      const h = a.fast ? 1 : ease(dt, .03); if (man) man.mouth.scale.y += ((a.sad ? -1 : 1) - man.mouth.scale.y) * k;
      if (a.knob && !down) { V.set(a.knob[0], a.knob[1], a.knob[2]).sub(root.position).applyAxisAngle(hand.set(0, 1, 0), -s.turn).divideScalar(SIZE); const [x, y, z] = V.toArray(); reach(0, x - .05, y - bob, z, h); reach(1, x + .05, y - bob, z, h); }
      else for (const i of [0, 1]) { const side = i ? 1 : -1; if (a.cheer || down) reach(i, side * .36, 1.42 + Math.sin(s.t * 13 + i) * .06, .1, h); else if (a.bars) reach(i, side * .21, .6, .6, h); else if (a.wave && i) reach(1, .42, 1.3, .12 + Math.sin(s.t * 9) * .12, h); else if (a.lid > 0 && a.lid < 1.2) reach(i, side * .33, 1.12 + a.lid * .3, .12, h); else reach(i, side * (.34 - run * .05), .56 + run * .1 + Math.abs(swing) * .05 * run, side * swing * .3 * run + .05, h); }
      // Каску снимают: летит вверх, кувыркаясь, и больше не нужна
      const l = a.lid ?? 0; lid.position.set(0, .0 + (l > 1 ? (l - 1) * 7 - (l - 1) ** 2 * 3.2 : l * .16), 0); lid.rotation.set(l > 1 ? -(l - 1) * 5 : -l * .3, 0, l > 1 ? (l - 1) * 3 : Math.sin(s.t * 34) * .06 * clamp(l * 3)); lid.visible = l < 2.2; band.visible = shown === 'man' && !lid.visible; beam.position.set(lid.visible ? lid.position.x : 0, lid.visible ? .1 + Math.min(.3, lid.position.y) : -.01, lid.visible ? 0 : -.09); lamp.visible = cone.visible = shown !== 'mole' || lid.visible;
      cloth.uniforms.soot.value = hood.material.uniforms.soot.value = clamp(s.soot); cloth.uniforms.glowing.value = hood.material.uniforms.glowing.value = a.light ?? 1; lamp.material.opacity = a.dark ? 1 : band.visible ? .1 : .38; lamp.scale.setScalar(a.dark ? 1.35 : band.visible ? .34 : .7); cone.material.uniforms.power.value += ((a.dark ? .5 : .02) - cone.material.uniforms.power.value) * ease(dt, .2);
    },
    // Табличка висит над головой и всегда смотрит на зрителя. named: 1 номер с именем, 0 один номер
    label(y, show, named, camera, aside = 0) { // aside: насколько отодвинуть от края экрана
      const x = s.x + s.lean * 1.35 + aside; for (const [m, a] of [[plateMesh, show * (1 - named)], [tag, show * named]]) { m.visible = a > .01; m.material.opacity = a; m.quaternion.copy(camera.quaternion); m.position.set(x, s.y + y, s.z + .25); }
    },
    hide(gone) { root.visible = !gone; if (gone) plateMesh.visible = tag.visible = false; },
  };
}
