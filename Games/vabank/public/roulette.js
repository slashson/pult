// Колесо «Лудки»: чаша из чёрного лака с золотом, пятнадцать секторов и шарик слоновой кости. Ось колеса это y, угол считаем против часовой, зритель смотрит с угла −90°.
import * as T from './lib/three.js';
import { TIME, WHEEL, sideOf } from './rules.js';
import { SECTOR, ball } from './wheel.js';
import { FAR } from './layout.js';

const TAU = Math.PI * 2, TILT = .92, RING = 28, POCKET = 20.4, CONE = 15.6, FLOOR = -4.3, TRACK = 33.4, SIZE = 1.6, PAINT = { red: ['#c4183a', '#8c0c24'], black: ['#111117', '#060609'], zero: ['#12a066', '#0a6b43'] };
const GLOW = { red: [1.5, .16, .22], black: [.5, .36, .15], zero: [.18, 1.5, .75] };

// Сектора с номерами: один рисунок и на кольцо, и на дно лунок
function face() {
  const n = 1536, k = n / 2 / RING, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.translate(n / 2, n / 2);
  WHEEL.forEach((number, i) => {
    const a = -i * SECTOR, side = sideOf(i), ink = x.createRadialGradient(0, 0, CONE * k, 0, 0, RING * k); ink.addColorStop(0, PAINT[side][1]); ink.addColorStop(.38, PAINT[side][1]); ink.addColorStop(.42, PAINT[side][0]); ink.addColorStop(.8, PAINT[side][0]); ink.addColorStop(1, PAINT[side][1]);
    x.fillStyle = ink; x.beginPath(); x.arc(0, 0, RING * k, a - SECTOR / 2, a + SECTOR / 2); x.arc(0, 0, CONE * k, a + SECTOR / 2, a - SECTOR / 2, true); x.fill();
    x.save(); x.rotate(a - Math.PI / 2); x.translate(0, 24.2 * k); x.fillStyle = '#fbf1da'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `600 ${4.7 * k}px Unbounded`; x.fillText(number, 0, .25 * k); x.restore();
  });
  const shade = x.createRadialGradient(0, 0, CONE * k, 0, 0, POCKET * k); shade.addColorStop(0, 'rgba(0,0,0,.6)'); shade.addColorStop(.3, 'rgba(0,0,0,.12)'); shade.addColorStop(.75, 'rgba(0,0,0,.12)'); shade.addColorStop(1, 'rgba(0,0,0,.62)'); x.fillStyle = shade; x.beginPath(); x.arc(0, 0, POCKET * k, 0, TAU); x.arc(0, 0, CONE * k, 0, TAU, true); x.fill();
  x.strokeStyle = '#e9c06a'; x.lineWidth = .2 * k; for (let i = 0; i < WHEEL.length; i++) { x.save(); x.rotate((i + .5) * SECTOR); x.beginPath(); x.moveTo(POCKET * k, 0); x.lineTo(RING * k, 0); x.stroke(); x.restore(); }
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; return map;
}

export function roulette(gold, lacquer, soft, calm) {
  const g = new T.Group(), rotor = new T.Group(), both = lacquer.clone(); both.side = T.DoubleSide; g.add(rotor);
  const put = (to, geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; }, hoop = (to, r, y, tube) => { put(to, new T.TorusGeometry(r, tube, 12, 160), gold, 0, y).rotation.x = Math.PI / 2; }, lathe = (to, mat, points) => put(to, new T.LatheGeometry(points.map(([r, y]) => new T.Vector2(r, y)), 128), mat);
  const ring = (from, to, height) => { const geo = new T.RingGeometry(from, to, 120, 2), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, x / RING / 2 + .5, y / RING / 2 + .5); p.setXYZ(i, x, height(Math.hypot(x, y)), -y); } geo.computeVertexNormals(); return geo; };

  /* чаша: борт, дорожка шарика и скат с ромбиками */
  lathe(g, both, [[28.2, -9], [35, -7.6], [38.2, -3], [39, .8], [38.9, 2.8], [38.2, 3.7], [37, 4], [36, 3.7], [35.4, 2.8], [35, 1.5], [34.4, .7], [33.4, .4], [32.2, .3], [28.3, -1.8], [28.2, -3]]);
  hoop(g, 38.5, 3.5, .34); hoop(g, 35.7, 3.35, .22); hoop(g, 32.1, .34, .16); hoop(g, 28.35, -1.6, .26);
  const stud = gold.clone(); stud.emissive.set(0x8a5a1c); for (let i = 0; i < 8; i++) { const a = (i + .5) * TAU / 8, m = put(g, new T.OctahedronGeometry(1.3), stud, Math.cos(a) * 30.3, -.45, -Math.sin(a) * 30.3); m.rotation.y = a; m.scale.set(i % 2 ? .55 : 1.5, .55, i % 2 ? 1.5 : .55); }

  /* сердцевина: номера, лунки, перегородки, конус и золотая рукоять */
  const map = face(), paint = new T.MeshStandardMaterial({ map, emissiveMap: map, emissive: 0x6a6a6a, roughness: .3, metalness: 0, envMapIntensity: .3 });
  put(rotor, ring(POCKET, RING, r => -1.75 - (RING - r) * .12), paint); put(rotor, ring(CONE, POCKET, () => FLOOR), paint);
  lathe(rotor, both, [[POCKET, -2.66], [POCKET, FLOOR]]); lathe(rotor, both, [[CONE, FLOOR], [CONE, -2.2], [13, -1.7], [8, -.2], [4.6, 1.5], [3.1, 2.2]]); hoop(rotor, POCKET, -2.6, .2); hoop(rotor, CONE, -2.2, .24); hoop(rotor, 10.6, -.95, .12); hoop(rotor, 4.7, 1.5, .16);
  const walls = new T.InstancedMesh(new T.BoxGeometry(POCKET - CONE, 1.9, .34), gold, WHEEL.length), dummy = new T.Object3D(); WHEEL.forEach((_, i) => { const a = (i + .5) * SECTOR, r = (POCKET + CONE) / 2; dummy.position.set(Math.cos(a) * r, FLOOR + .95, -Math.sin(a) * r); dummy.rotation.y = a; dummy.updateMatrix(); walls.setMatrixAt(i, dummy.matrix); }); rotor.add(walls);
  lathe(rotor, gold, [[3.1, 2.1], [2.7, 2.7], [1.5, 3.6], [1.25, 5], [1.7, 5.7], [2.5, 6.3], [2.7, 7.1], [2.2, 8], [1.1, 8.7], [.5, 9.4], [0, 9.6]]);
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + SECTOR / 2, arm = put(rotor, new T.CylinderGeometry(.34, .5, 6.4, 14), gold, Math.cos(a) * 4, 5.4, -Math.sin(a) * 4); arm.rotation.set(0, a, -Math.PI / 2, 'YXZ'); put(rotor, new T.SphereGeometry(1.05, 24, 18), gold, Math.cos(a) * 7.5, 5.4, -Math.sin(a) * 7.5); }

  /* шарик, его тень и след на дорожке, свет над выпавшим сектором */
  const pearl = put(g, new T.SphereGeometry(SIZE, 36, 28), new T.MeshStandardMaterial({ color: 0xfff7e6, roughness: .1, metalness: 0, emissive: 0x7a705c })), shadow = put(g, new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: soft, color: 0x000000, transparent: true, opacity: .8, depthWrite: false })); shadow.rotation.x = -Math.PI / 2; shadow.scale.setScalar(6.5);
  const arc = new T.RingGeometry(TRACK - .75, TRACK + .75, 48, 1, 0, 1.5), tail = new Float32Array(arc.attributes.position.count * 3); for (let i = 0; i < arc.attributes.position.count; i++) { const x = arc.attributes.position.getX(i), y = arc.attributes.position.getY(i), f = (1 - Math.atan2(y, x) / 1.5) ** 2.2; tail.set([1.7 * f, 1.15 * f, .5 * f], i * 3); arc.attributes.position.setXYZ(i, x, 0, -y); } arc.setAttribute('color', new T.BufferAttribute(tail, 3));
  const trail = put(g, arc, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }), 0, 1.2);
  const beam = new T.Mesh(new T.RingGeometry(CONE + .1, RING - .1, 14, 1, -SECTOR / 2, SECTOR), new T.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })), aim = new T.Group(); beam.rotation.x = -Math.PI / 2; beam.position.y = -1.5; aim.add(beam); rotor.add(aim);
  const back = new T.Sprite(new T.SpriteMaterial({ map: soft, color: new T.Color(.62, .38, .14), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));

  let turn = .4, from = 0, way = 0, last = -1, shown = 0; const at = (a, r, y) => [Math.cos(a) * r, y, -Math.sin(a) * r];
  return {
    group: g, back,
    // Где на экране выпавший сектор: оттуда летит фольга
    spot() { return g.localToWorld(new T.Vector3(...at(-Math.PI / 2, 24, 0))); },
    // on: колесо на сцене. home: откуда вылетает плитка, x и y: где стоит колесо
    draw(dt, S, on, home, x, y, time) {
      shown = on ? Math.min(1, shown + dt / (calm ? .01 : .75)) : Math.max(0, shown - dt / .25); g.visible = back.visible = shown > .001; if (!g.visible) return;
      const f = 1 - (1 - shown) ** 3, q = S.q, spin = S.phase === 'spin', t = spin ? S.total - S.left : TIME.spin;
      if (spin && last !== S.n) { last = S.n; from = turn % TAU; way = ((-Math.PI / 2 - q.pocket * SECTOR - from) % TAU + TAU) % TAU; if (way < TAU * .8) way += TAU; if (calm) way = 0; } // к концу выпавший сектор стоит перед зрителем
      if (spin) turn = from + way * (1 - (1 - t / S.total) ** 2); else if (S.phase === 'wheel' && !calm) turn += dt * (.32 + (1 - f) * 5);
      rotor.rotation.y = turn; g.position.set(home.x + (x - home.x) * f, home.y + (y - home.y) * f, -2 + Math.sin(f * Math.PI) * 20); g.scale.setScalar(.05 + .95 * f); g.rotation.set(TILT + (1 - f) * (Math.PI / 2 - TILT), Math.atan2(-g.position.x, FAR), calm ? 0 : Math.sin(time * .4) * .012, 'YXZ'); back.position.set(g.position.x, g.position.y - 2, -34); back.scale.set(150 * f, 108 * f, 1); back.material.opacity = .34 * f;

      const thrown = spin || S.phase === 'reveal' && !!q?.side; pearl.visible = shadow.visible = thrown; trail.visible = false; beam.material.opacity = 0;
      if (thrown) {
        const b = ball(t), a = turn + q.pocket * SECTOR + b.rel, fly = Math.max(0, 1 - t / .3), r = TRACK + (18 - TRACK) * b.fall + fly * fly * 12, floor = .4 + (FLOOR - .4) * b.fall ** 2; pearl.position.set(...at(a, r, floor + SIZE + b.hop + fly * 9)); shadow.position.set(...at(a, r, floor + .12)); shadow.material.opacity = .8 * (1 - fly) / (1 + b.hop * .5); pearl.rotation.set(a * 9, 0, a * 5);
        trail.visible = !calm && b.fall < .5; trail.rotation.y = a; trail.material.opacity = Math.min(1, b.speed / 11) * (1 - b.fall * 2) * (1 - fly);
        if (q.side) { aim.rotation.y = q.pocket * SECTOR; beam.material.color.setRGB(...GLOW[q.side]); const p = S.total - S.left; beam.material.opacity = Math.min(1, p / .25) * (calm ? .5 : .42 + .2 * Math.cos(p * 5)); }
      }
    },
  };
}
