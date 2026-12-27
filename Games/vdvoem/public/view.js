// Картинка: кубики, плиты и надписи. Где камера, решает eye.js. Людей двое: экран пополам, у каждого своя камера.
import * as T from './lib/three.js';
import { SIZE, floorUnder } from './sim.js';

const BLOCK = '#3a4052', WEAK = '#b9ae2c', GATE = '#f8495d', PLATE = '#edee31', LIT = '#adec97', BACK = '#0d0f15';

// Клетка на полу: по ней видно, как далеко прыгать
function grid() {
  const el = document.createElement('canvas'); el.width = el.height = 128; const c = el.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#e2e2e2'; c.fillRect(0, 0, 64, 64); c.fillRect(64, 64, 64, 64);
  const t = new T.CanvasTexture(el); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function boxGeometry(s) { // одна картинка на две клетки, и клетки соседних плит сходятся
  const w = s.x1 - s.x0, h = s.y1 - s.y0, d = s.z1 - s.z0, g = new T.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, m = [(s.x0 + s.x1) / 2, (s.y0 + s.y1) / 2, -(s.z0 + s.z1) / 2];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + m[0], y = p.getY(i) + m[1], z = p.getZ(i) + m[2]; uv.setXY(i, (Math.abs(n.getX(i)) > .5 ? z : x) / 2, (Math.abs(n.getY(i)) > .5 ? z : y) / 2); }
  return [g, m];
}

export function makeView(canvas, paper, level) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(42, 1, .5, 120), c = paper.getContext('2d'), tiles = grid();
  scene.background = new T.Color(BACK); scene.add(new T.HemisphereLight('#ffffff', '#5a6078', 1.9)); const sun = new T.DirectionalLight('#ffffff', 1.7); sun.position.set(-4, 10, 6); scene.add(sun);
  const solids = level.solids.map(s => {
    const [g, m] = boxGeometry(s), glass = s.glass, mesh = new T.Mesh(g, new T.MeshLambertMaterial({ color: s.gate ? GATE : s.weak ? WEAK : glass ? '#7aaaff' : BLOCK, map: s.gate || glass ? null : tiles, transparent: !!glass, opacity: glass ? .16 : 1, depthWrite: !glass }));
    mesh.position.set(...m); mesh.add(new T.LineSegments(new T.EdgesGeometry(g), new T.LineBasicMaterial({ color: glass ? '#7aaaff' : '#8b93a8', transparent: true, opacity: glass ? .7 : .5 }))); scene.add(mesh); return [s, mesh];
  });
  const flat = (w, color) => new T.Mesh(new T.BoxGeometry(w, .1, w), new T.MeshLambertMaterial({ color }));
  const plates = level.gates.flatMap(g => g.plates.map((p, i) => { const mesh = flat(p.w, PLATE); mesh.position.set(p.x, p.y + .05, -p.z); scene.add(mesh); return [g, i, mesh]; }));
  const finish = new T.Mesh(new T.BoxGeometry(8, .06, 6), new T.MeshLambertMaterial({ color: LIT })); finish.position.set(66, 5.43, -88.5); scene.add(finish);
  const heroes = [0, 1].map(() => {
    const body = new T.Group(), cube = new T.Mesh(new T.BoxGeometry(SIZE, SIZE, SIZE), new T.MeshLambertMaterial({ color: '#fff' })), nose = new T.Mesh(new T.BoxGeometry(.5, .16, .1), new T.MeshBasicMaterial({ color: '#07080b' })); // полоска показывает, куда смотрит
    nose.position.set(0, .2, -SIZE / 2); const cap = new T.Mesh(new T.BoxGeometry(.5, .04, .16), nose.material); cap.position.set(0, SIZE / 2, -.32); body.add(cube, nose, cap);
    const shade = new T.Mesh(new T.PlaneGeometry(SIZE, SIZE), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .5, depthWrite: false })); shade.rotation.x = -Math.PI / 2; scene.add(body, shade); return { body, cube, shade };
  });

  const spot = new T.Vector3(); renderer.setScissorTest(true);
  // people: [{ hero, color, label }] по местам. eyes: [{ eye, me, how }], me: чьё место смотрит, how: подсказки его управления
  return function draw(people, eyes) {
    const k = devicePixelRatio, w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k)), rem = Math.min(w / 192, h / 108);
    if (paper.width !== w || paper.height !== h) { paper.width = w; paper.height = h; renderer.setPixelRatio(1); renderer.setSize(w, h, false); }
    for (const [s, mesh] of solids) mesh.visible = !s.broken && !s.open;
    for (const [g, i, mesh] of plates) { mesh.material.color.set(g.on[i] ? LIT : PLATE); mesh.scale.y = g.on[i] ? .4 : 1; }
    people.forEach(({ hero: o, color }, i) => {
      const { body, cube, shade } = heroes[i], low = o.h / SIZE, under = floorUnder(level, o); cube.material.color.set(color);
      body.position.set(o.x, o.y + o.h / 2, -o.z); body.scale.set(1, low, 1); body.rotation.y = Math.atan2(-o.fx, o.fz);
      shade.visible = under > -Infinity; shade.position.set(o.x, under + .07 + i * .01, -o.z);
    });
    c.clearRect(0, 0, w, h); c.lineJoin = 'round';
    const words = (text, x, y, font, color) => { c.font = font; c.strokeStyle = BACK; c.lineWidth = rem * .8; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); };
    const part = Math.floor(w / eyes.length);
    eyes.forEach(({ eye, me, how }, n) => {
      const left = part * n, [x, y, z] = eye.place, [tx, ty, tz] = eye.target;
      camera.fov = eyes.length > 1 ? 62 : 52; camera.aspect = part / h; camera.position.set(x, y, -z); camera.lookAt(tx, ty, -tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      renderer.setViewport(left, 0, part, h); renderer.setScissor(left, 0, part, h); renderer.render(scene, camera);

      // Слова поверх, всегда одного размера
      c.save(); c.beginPath(); c.rect(left, 0, part, h); c.clip(); c.textAlign = 'center';
      const at = (px, py, pz) => { spot.set(px, py, -pz).project(camera); return spot.z < 1 && Math.abs(spot.x) < 1.3 ? [left + (spot.x + 1) / 2 * part, (1 - spot.y) / 2 * h] : null; };
      for (const s of level.signs) {
        if (Math.hypot(s.x - eye.x, s.z - eye.z) > 14) continue; const q = at(s.x, s.y, s.z); if (!q) continue; // дальние подсказки не мешают
        const row = Math.max(8 * rem, q[1]); words(s.title, q[0], row, `800 ${4.2 * rem}px Unbounded`, '#f4f1ea'); words(how[s.text] ?? s.text, q[0], row + 4.4 * rem, `500 ${3 * rem}px "Golos Text"`, '#c3c1bd');
      }
      // Свой кубик и так посередине, поэтому подписан только напарник
      people.forEach((p, i) => { const q = i !== me && at(p.hero.x, p.hero.y + SIZE + .5, p.hero.z); if (q) words(p.label, q[0], q[1], `700 ${2.8 * rem}px "Golos Text"`, p.color); });
      c.textAlign = 'left'; words(people[me].label, left + 5 * rem, h - 5.4 * rem, `700 ${3.2 * rem}px "Golos Text"`, people[me].color); c.restore();
    });
    if (eyes.length > 1) { c.fillStyle = BACK; c.fillRect(part - rem * .4, 0, rem * .8, h); }
  };
}
