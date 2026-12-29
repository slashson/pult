// Бездна: самое тёмное место кадра, но не чёрное. Глубоко внизу огромная доска, на ней стоят фигуры с дом, выше плывут забытые кости. Они дают высоту и скорость
import { T, DEEP, merge, turned } from './kit.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';

export function abyss(scene) {
  scene.background = new T.Color(DEEP);
  const time = { value: 0 }, board = new T.Mesh(new T.PlaneGeometry(260, 520), new T.ShaderMaterial({ depthWrite: false, uniforms: { time },
    vertexShader: 'varying vec2 v; void main(){ vec4 w = modelMatrix * vec4(position, 1.); v = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 v; uniform float time;
      void main(){ vec2 p = v / 13.; vec2 f = abs(fract(p) - .5); float d = max(f.x, f.y), cell = smoothstep(.5, .44, d), odd = mod(floor(p.x) + floor(p.y), 2.);
        float glow = .5 + .5 * sin(p.y * .55 + time * .12) * cos(p.x * .7 - time * .08); vec3 a = mix(vec3(.013, .010, .060), vec3(.050, .012, .085), glow); gl_FragColor = vec4(mix(a * .55, a, cell * (.25 + .75 * odd)), 1.);
        #include <colorspace_fragment>
      }` }));
  board.rotation.x = -Math.PI / 2; board.position.set(0, -26, -120); board.renderOrder = -10; board.frustumCulled = false; scene.add(board);
  // Фигуры великанов по сторонам: макушки чуть светлее, низ тонет в темноте
  const tall = (list, top) => { const g = new T.LatheGeometry(list.map(p => new T.Vector2(...p)), 28), p = g.attributes.position, col = [], a = new T.Color(top), b = new T.Color('#1b1240'), c = new T.Color(); for (let i = 0; i < p.count; i++) { c.copy(b).lerp(a, Math.max(0, Math.min(1, (p.getY(i) - 5) / 13)) ** 1.5); col.push(c.r, c.g, c.b); } g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); return g; };
  const ball = (y, r, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const f = -1.1 + i / n * (Math.PI / 2 + 1.1); return [Math.max(0, Math.cos(f) * r), y + Math.sin(f) * r]; });
  const skin = new T.MeshLambertMaterial({ vertexColors: true }), MANY = 9, STEP = 17, giants = [tall([[0, 0], [5.2, 0], [5.4, 1.2], [4.4, 2.2], [3.2, 4], [1.9, 9], [1.6, 12], [2.7, 12.6], [2.7, 13.2], [1.5, 13.6], ...ball(15.6, 2.7)], '#43377c'), tall([[0, 0], [5.2, 0], [5.4, 1.4], [4.2, 2.6], [3, 5], [2.6, 12], [3.6, 13.6], [3.6, 17], [2.7, 17], [2.7, 15.8], [0, 15.8]], '#37407a')].map(g => { const m = new T.InstancedMesh(g, skin, MANY); m.frustumCulled = false; scene.add(m); return m; }); // пешка и ладья
  // Великанские кости: темнее любой плиты и без белой кромки, спутать с полом нельзя
  const pip = new T.CylinderGeometry(.1, .1, .02, 14), k = .24, a = .5, faces = [[[0, 0]], [[-k, k], [k, -k]], [[-k, k], [0, 0], [k, -k]], [[-k, k], [k, k], [-k, -k], [k, -k]], [[-k, k], [k, k], [-k, -k], [k, -k], [0, 0]], [[-k, k], [-k, 0], [-k, -k], [k, k], [k, 0], [k, -k]]], sides = [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2], [0, -Math.PI / 2], [-Math.PI / 2, 0], [Math.PI, 0]];
  const shape = merge([[new RoundedBoxGeometry(1, 1, 1, 3, .16), [0, 0, 0], '#4a4470'], ...faces.flatMap((dots, i) => dots.map(([x, z]) => [pip, new T.Matrix4().makeRotationFromEuler(new T.Euler(sides[i][0], 0, sides[i][1])).multiply(turned(x, a, z)), '#0d0828']))]);
  const n = 22, big = new T.InstancedMesh(shape, new T.MeshBasicMaterial({ vertexColors: true }), n), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(), at = new T.Vector3(), s = new T.Vector3(), rnd = i => { const r = Math.sin(i * 91.7 + 3) * 4731.3; return r - Math.floor(r); };
  big.frustumCulled = false; for (let i = 0; i < n; i++) big.setColorAt(i, c.setHSL([.70, .80, .62][i % 3], .55, .24 + rnd(i + 50) * .1)); scene.add(big);
  // Фигур немного: ушедшие за спину встают впереди, поэтому дно не кончается. z: где камера, в осях three
  const loop = (z, at, long) => { const ahead = z + 24; return ahead - (((ahead - at) % long) + long) % long; };
  return (t, z) => {
    time.value = t; board.position.z = z - 100;
    giants.forEach((g, k) => { for (let i = 0; i < MANY; i++) { const q = i * 2 + k, side = (q * 7 % 4) < 2 ? 1 : -1, f = 1 + (q * 5 % 7) * .07; g.setMatrixAt(i, m.makeScale(f, f, f).setPosition(side * (17 + q * 3 % 8), -26, loop(z, -q * STEP, MANY * 2 * STEP))); } g.instanceMatrix.needsUpdate = true; });
    for (let i = 0; i < n; i++) { const r = rnd(i), size = 3 + r * 4, x = (i % 2 ? 1 : -1) * (7 + rnd(i + 9) * 17); e.set(t * .07 + i, t * .05 + i * 2, r * 6); m.compose(at.set(x, -14 - rnd(i + 20) * 6, loop(z, -i * 13.5, n * 13.5)), q.setFromEuler(e), s.set(size, size, size)); big.setMatrixAt(i, m); }
    big.instanceMatrix.needsUpdate = true;
  };
}
