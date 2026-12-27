// Сцена: тёмный зал, мокрый пол, неоновые кольца, хромированный Микрофон, искры. Всё, как на обложке.
import * as T from './lib/three.js';
import { pipeline, wetFloor, lens } from './post.js';
import { inkTime, stillInk } from './ink.js';

export { T, lens };
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)),
  lerp = (a, b, k) => a + (b - a) * k,
  smooth = x => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  },
  ease = x => 1 - (1 - clamp(x)) ** 3,
  back = x => {
    x = clamp(x);
    return 1 + 2.6 * (x - 1) ** 3 + 1.6 * (x - 1) ** 2;
  };
export const near = (now, goal, speed, dt) => lerp(now, goal, 1 - Math.exp(-speed * dt));
const FOV = 35,
  FAR = 17.13; // с такого расстояния 1 единица сцены это ровно 100 точек макета

// Настроения: цвета колец от внутреннего к внешнему, дымка, свет
export const MOODS = {
  fun: { rings: ['#ff6a2b', '#ff2d6b', '#c22bff', '#3d5bff'], haze: '#5a1230' },
  scary: { rings: ['#c8ff3d', '#2bff8a', '#7a3dff', '#5a1fff'], haze: '#1c0f3f' },
  tender: { rings: ['#ffb36b', '#ff7aa8', '#ff8fe0', '#8aa8ff'], haze: '#54203c' },
  mad: { rings: ['#ffe53d', '#ff3dbb', '#3dffe0', '#7a4bff'], haze: '#4a1050' },
  epic: { rings: ['#ffc23d', '#ff4a1f', '#e0122f', '#6a1fff'], haze: '#5a1410' },
  mystery: { rings: ['#5fffe0', '#2bb8ff', '#3d5bff', '#8a3dff'], haze: '#0f2450' },
};

export function createStage(host) {
  let calm = false; // спокойный режим: main.js сверяет его с настройками каждый кадр
  const renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = T.LinearSRGBColorSpace;
  renderer.toneMapping = T.NoToneMapping;
  host.append(renderer.domElement);
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(FOV, 16 / 9, 0.5, 90),
    post = pipeline(renderer),
    wet = wetFloor(renderer);
  scene.background = new T.Color('#050306');
  scene.add(wet.floor);

  /* ---------- кольца и дымка ---------- */
  const RINGS = 8,
    rings = Array.from({ length: RINGS }, (_, i) => ({ color: new T.Color('#fff'), goal: new T.Color('#fff'), power: 0, want: 0.8, wave: 0.05, extra: 0 }));
  const back1 = new T.ShaderMaterial({
      uniforms: {
        time: { value: 0 },
        color: { value: rings.map(r => r.color) },
        power: { value: new Float32Array(RINGS) },
        wave: { value: new Float32Array(RINGS) },
        at: { value: new T.Vector2(0, 4) },
        size: { value: 1 },
        gap: { value: 1.18 },
        haze: { value: new T.Color('#5a1230') },
        glow: { value: 1 },
        thick: { value: 0.072 },
      },
      vertexShader: 'varying vec2 p;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xy;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec2 p;uniform float time,size,gap,glow,thick;uniform vec2 at;uniform vec3 color[8],haze;uniform float power[8],wave[8];
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
void main(){
  vec2 d=(p-at)/size;float r=length(d),a=atan(d.y,d.x);vec3 c=vec3(0.),air=vec3(0.);
  for(int i=0;i<8;i++){
    float k=float(i),R=2.75+k*gap,m=wave[i];
    float w=sin(a*8.+k*1.9+time*(.35+.05*k))*m+sin(a*13.-k*2.7-time*(.5-.04*k))*m*.55+sin(a*5.+k*4.1+time*.22)*m*.8;
    float e=abs(r-R*(1.+w))*.93;
    float core=smoothstep(thick,thick*.45,e),halo=exp(-e*5.2),wide=exp(-e*1.7);
    float on=min(1.,power[i]);c+=(mix(color[i],vec3(1.),.68*on)*core*.95+color[i]*(halo*.95+wide*.11))*power[i];air+=color[i]*exp(-abs(r-R)*.62)*power[i];
  }
  float fog=.55+.75*n(p*.21+vec2(time*.02,0.))*n(p*.09-vec2(0.,time*.013));
  c+=air*.055*fog+haze*fog*(.06+.2*glow*exp(-r*.16));
  gl_FragColor=vec4(c,1.);
}`,
    }),
    wall = new T.Mesh(new T.PlaneGeometry(90, 44), back1);
  wall.position.set(0, 18, -6);
  wall.renderOrder = -10;
  scene.add(wall);
  const ru = back1.uniforms;

  /* ---------- Микрофон ---------- */
  const env = new T.Scene();
  for (const [color, x, y, z, w, h, k] of [
    ['#ff5238', -6, 2, 2, 1, 9, 5],
    ['#ff4d90', -4, 5, -5, 7, 0.7, 5],
    ['#6a78ff', 6, 1, 1, 1.1, 9, 5],
    ['#ffffff', 2, 7, 5, 5, 0.8, 9],
    ['#ffd2b0', -2, 1, 7, 0.9, 7, 7],
    ['#a86aff', 4, -3, 5, 5, 0.6, 3],
    ['#ffffff', 5, 3, 6, 0.6, 6, 8],
    ['#e8d8d8', 0, 0, 8, 1.4, 5, 2],
  ]) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(k), side: T.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    env.add(m);
  }
  env.background = new T.Color('#2a1a20');
  const pmrem = new T.PMREMGenerator(renderer),
    light = pmrem.fromScene(env, 0.015).texture;
  const chrome = new T.MeshStandardMaterial({ color: '#f1e6e2', metalness: 1, roughness: 0.17, envMap: light, envMapIntensity: 1 }),
    dark = new T.MeshStandardMaterial({ color: '#1c0709', metalness: 0.5, roughness: 0.24, envMap: light, envMapIntensity: 0.8 }),
    ember = new T.MeshBasicMaterial({ color: '#ff5a2a' }),
    core = new T.MeshBasicMaterial({ color: '#100305' });
  const mic = new T.Group(),
    head = new T.Group();
  mic.add(head);
  const put = (g, geo, mat, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const rib = new T.CatmullRomCurve3(
      [
        [0.1, 1.34],
        [0.62, 1.2],
        [1, 0.72],
        [1.1, 0.1],
        [1.02, -0.45],
        [0.78, -0.98],
      ].map(([x, y]) => new T.Vector3(x, y, 0))
    ),
    wires = new T.InstancedMesh(new T.TubeGeometry(rib, 26, 0.037, 6), chrome, 46),
    m4 = new T.Matrix4();
  for (let i = 0; i < 46; i++) wires.setMatrixAt(i, m4.makeRotationY((i / 46) * Math.PI * 2));
  wires.frustumCulled = false;
  head.add(wires);
  put(head, new T.SphereGeometry(0.93, 28, 20), core, 0, 0.15).scale.y = 1.12;
  put(head, new T.TorusGeometry(1.13, 0.085, 12, 60), chrome, 0, 0.1).rotation.x = Math.PI / 2;
  put(head, new T.TorusGeometry(0.82, 0.075, 12, 48), chrome, 0, -1).rotation.x = Math.PI / 2;
  for (const s of [0, Math.PI]) {
    const bar = put(head, new T.TubeGeometry(rib, 24, 0.105, 10), chrome);
    bar.rotation.y = -Math.PI / 2 + s;
    bar.scale.setScalar(1.035);
  }
  put(head, new T.SphereGeometry(0.13, 16, 12), chrome, 0, 1.38);
  put(mic, new T.CylinderGeometry(0.74, 0.53, 2.1, 40), dark, 0, -2.08);
  const belt = put(mic, new T.TorusGeometry(0.695, 0.042, 10, 56), ember, 0, -1.72);
  belt.rotation.x = Math.PI / 2;
  put(mic, new T.CylinderGeometry(0.54, 0.5, 0.1, 32), chrome, 0, -3.16);
  put(mic, new T.CylinderGeometry(0.24, 0.24, 2.6, 20), chrome, 0, -4.4);
  const base = put(mic, new T.CylinderGeometry(1.15, 1.25, 0.13, 40), chrome, 0, -5.4);
  base.visible = false;
  scene.add(mic);
  const m = { x: 4.2, z: -2.6, lean: 0.1, size: 1, y: 0, hop: 0, voice: 0, talk: 0, gone: 0, pos: { x: 4.2, z: -2.6, y: 0, size: 1 }, tilt: 0 };

  /* ---------- искры и вспышки ---------- */
  const COUNT = 760,
    bits = Array.from({ length: COUNT }, () => ({ life: 0 })),
    spark = new T.InstancedBufferGeometry();
  {
    const p = new T.PlaneGeometry(1, 1);
    spark.index = p.index;
    spark.setAttribute('position', p.getAttribute('position'));
    spark.setAttribute('uv', p.getAttribute('uv'));
  }
  const pos = new T.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3),
    vel = new T.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3),
    tone = new T.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
  for (const a of [pos, vel, tone]) a.setUsage(T.DynamicDrawUsage);
  spark.setAttribute('at', pos);
  spark.setAttribute('go', vel);
  spark.setAttribute('tone', tone);
  const sparks = new T.Mesh(
    spark,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader:
        'attribute vec3 at,go;attribute vec4 tone;varying vec4 c;varying vec2 v;void main(){vec4 a=viewMatrix*vec4(at,1.);vec2 d=(viewMatrix*vec4(go,0.)).xy;float l=length(d);vec2 t=l>.001?d/l:vec2(0.,1.);vec2 s=position.xy*vec2(1.,1.+min(l*1.9,9.))*tone.a;a.xy+=t*s.y+vec2(-t.y,t.x)*s.x;c=tone;v=uv;gl_Position=projectionMatrix*a;}',
      fragmentShader: 'varying vec4 c;varying vec2 v;void main(){float d=length((v-.5)*2.);gl_FragColor=vec4(c.rgb*pow(max(0.,1.-d),1.6),1.);}',
    })
  );
  sparks.frustumCulled = false;
  sparks.renderOrder = 20;
  scene.add(sparks);
  let nextBit = 0;
  const col = new T.Color();
  function bit(x, y, z, vx, vy, vz, color, size, life, o = {}) {
    const b = bits[(nextBit = (nextBit + 1) % COUNT)];
    col.set(color);
    Object.assign(b, { x, y, z, vx, vy, vz, r: col.r, g: col.g, b: col.b, size, life, full: life, fall: o.fall ?? 9, drag: o.drag ?? 1.6, soft: !!o.soft });
  }
  // Сноп искр. wide: насколько в стороны
  const burst = (x, y, z, color, n = 26, { speed = 5, size = 0.1, life = 0.8, up = 0.6, fall = 9 } = {}) => {
    if (calm) n = Math.ceil(n / 3);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 7,
        u = Math.random() * 2 - 1,
        s = speed * (0.35 + Math.random() * 0.75),
        k = Math.sqrt(1 - u * u);
      bit(
        x,
        y,
        z,
        Math.cos(a) * k * s,
        (u + up) * s,
        Math.sin(a) * k * s * 0.6,
        Math.random() < 0.3 ? '#ffffff' : color,
        size * (0.6 + Math.random()),
        life * (0.5 + Math.random() * 0.8),
        { fall }
      );
    }
  };
  const ember2 = () =>
    bit(
      (Math.random() - 0.5) * 20,
      Math.random() * 8,
      -4 + Math.random() * 7,
      (Math.random() - 0.5) * 0.5,
      0.25 + Math.random() * 0.5,
      0,
      Math.random() < 0.7 ? '#ffb04a' : '#ff6a3a',
      0.05 + Math.random() * 0.05,
      3 + Math.random() * 3,
      { fall: -0.05, drag: 0.05, soft: true }
    );

  /* ---------- камера ---------- */
  const shot = { x: 0, y: 3, z: FAR, look: 3, lx: 0 },
    want = { ...shot };
  let shake = 0,
    time = 0,
    W = 0,
    H = 0,
    level = 2,
    scale = 1,
    slow = 0,
    seen = 0;
  const view = { pos: new T.Vector3(), aim: new T.Vector3() };
  // Куда едет камера. cut: сразу, без проезда
  function look(o = {}, cut = false) {
    Object.assign(want, { x: 0, y: 3, z: FAR, look: 3, lx: 0 }, o);
    if (cut) Object.assign(shot, want);
  }
  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5) * scale,
      w = Math.max(2, host.clientWidth),
      h = Math.max(2, host.clientHeight);
    if (w === W && h === H && resize.dpr === dpr && resize.level === level) return;
    W = w;
    H = h;
    resize.dpr = dpr;
    resize.level = level;
    renderer.setPixelRatio(1);
    const pw = Math.round(w * dpr),
      ph = Math.round(h * dpr);
    renderer.setSize(pw, ph, false);
    post.resize(pw, ph, level);
    wet.resize(pw, ph, level > 0 || scale > 0.8);
  }
  function frame() {
    const a = W / H;
    camera.aspect = a; // Экран уже, чем 16:9: отъезжаем, чтобы края сцены остались в кадре
    camera.fov = a >= 16 / 9 ? FOV : (2 * Math.atan((Math.tan((FOV * Math.PI) / 360) * (16 / 9)) / a) * 180) / Math.PI;
    camera.updateProjectionMatrix();
  }
  const stage = {
    scene,
    camera,
    renderer,
    rings,
    mic: m,
    burst,
    bit,
    look,
    get calm() {
      return calm;
    },
    set calm(on) {
      if (on !== calm) stillInk((calm = on));
    },
    get time() {
      return time;
    },
    get level() {
      return level;
    },
    mood(name) {
      const p = MOODS[name] ?? MOODS.fun,
        list = p.rings.map(x => new T.Color(x));
      rings.forEach((r, i) => {
        const k = (i / (RINGS - 1)) * (list.length - 1),
          j = Math.min(list.length - 2, Math.floor(k));
        r.goal.copy(list[j]).lerp(list[j + 1], k - j);
      });
      stage.haze = new T.Color(p.haze);
      stage.moodName = name;
    },
    ringsAt(x, y, size = 1, gap = 1.18) {
      stage.ringGoal = { x, y, size, gap };
    },
    shake(k) {
      if (!calm) shake = Math.min(1, shake + k);
    },
    flash(k, color = '#fff') {
      lens.flash.value = Math.max(lens.flash.value, calm ? k * 0.3 : k);
      lens.tint.value.set(color);
    },
    dim: 0,
    // Точка сцены на экране, в долях
    project(x, y, z) {
      view.pos.set(x, y, z).project(camera);
      return [view.pos.x * 0.5 + 0.5, 0.5 - view.pos.y * 0.5];
    },
    // Точка экрана в долях на глубине z
    lift(u, v, z = 0) {
      view.pos
        .set(u * 2 - 1, 1 - v * 2, 0.5)
        .unproject(camera)
        .sub(camera.position);
      const k = (z - camera.position.z) / view.pos.z;
      return [camera.position.x + view.pos.x * k, camera.position.y + view.pos.y * k];
    },
    // real: сколько прошло на самом деле. Партия на проверке идёт быстрее, а картинке важны настоящие кадры
    update(dt, t, real = 0) {
      time = t;
      inkTime(t);
      resize();
      for (const k in want) shot[k] = near(shot[k], want[k], 2.6, dt);
      shake *= Math.exp(-5 * dt);
      const j = shake * shake * 0.5,
        sway = calm ? 0 : 1;
      camera.position.set(
        shot.x + Math.sin(t * 0.23) * 0.22 * sway + Math.sin(t * 61) * j,
        shot.y + Math.sin(t * 0.31) * 0.1 * sway + Math.cos(t * 53) * j,
        shot.z
      );
      camera.lookAt(shot.lx, shot.look, shot.z - FAR);
      frame();
      camera.updateMatrixWorld();
      ru.time.value = t;
      wet.uniforms.time.value = calm ? 0 : t;
      const g = stage.ringGoal ?? { x: 0, y: 4, size: 1, gap: 1.18 };
      ru.at.value.set(near(ru.at.value.x, g.x, 2.4, dt), near(ru.at.value.y, g.y, 2.4, dt));
      ru.size.value = near(ru.size.value, g.size, 2.4, dt);
      ru.gap.value = near(ru.gap.value, g.gap, 2.4, dt);
      rings.forEach((r, i) => {
        r.color.lerp(r.goal, 1 - Math.exp(-2.2 * dt));
        r.power = near(r.power, r.want, 3.5, dt);
        r.extra *= Math.exp(-3.2 * dt);
        ru.power.value[i] = r.power + r.extra * 0.5;
        ru.wave.value[i] = calm ? 0.022 : r.wave + r.extra * 0.035;
      });
      if (stage.haze) {
        ru.haze.value.lerp(stage.haze, 1 - Math.exp(-1.5 * dt));
        wet.uniforms.haze.value.copy(ru.haze.value);
      }
      m.x = near(m.x, m.pos.x, 3, dt);
      m.z = near(m.z, m.pos.z, 3, dt);
      m.size = near(m.size, m.pos.size, 3, dt);
      m.y = near(m.y, m.pos.y, 3, dt);
      m.hop *= Math.exp(-6 * dt);
      m.talk = near(m.talk, m.voice, 18, dt);
      m.voice *= Math.exp(-7 * dt);
      const bob = Math.sin(t * 1.7) * 0.02 * sway;
      mic.position.set(m.x, m.y + 5.46 * m.size + m.hop * 0.5 + bob, m.z);
      mic.scale.setScalar(m.size);
      mic.rotation.z = -m.lean + Math.sin(t * 0.9) * 0.02 * sway + m.tilt * 0.2 + m.talk * Math.sin(t * 21) * 0.035;
      mic.rotation.y = Math.sin(t * 0.37) * 0.28 * sway + 0.35;
      head.scale.set(1 + m.talk * 0.07, 1 - m.talk * 0.05 + m.hop * 0.1, 1 + m.talk * 0.07);
      mic.visible = m.size > 0.03;
      ember.color.setRGB(3.4 + m.talk * 4, 0.95 + m.talk * 1.8, 0.3 + m.talk * 0.8);
      core.color.setRGB(0.06 + m.talk * 1.7, 0.012 + m.talk * 0.42, 0.018 + m.talk * 0.13);
      if (dt > 0) {
        if (!calm && Math.random() < dt * 9) ember2();
        for (let i = 0; i < COUNT; i++) {
          const b = bits[i];
          if (b.life <= 0) {
            tone.array[i * 4 + 3] = 0;
            continue;
          }
          b.life -= dt;
          const k = Math.exp(-b.drag * dt);
          b.vx *= k;
          b.vz *= k;
          b.vy = b.vy * k - b.fall * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          if (b.y < 0.03 && b.vy < 0 && !b.soft) {
            b.y = 0.03;
            b.vy *= -0.35;
          }
          const a = clamp((b.life / b.full) * 2.2) * (b.soft ? Math.min(1, (b.full - b.life) * 2) * 1.4 : 2.6);
          pos.array.set([b.x, b.y, b.z], i * 3);
          vel.array.set([b.vx * 0.06, b.vy * 0.06, b.vz * 0.06], i * 3);
          tone.array.set([b.r * a, b.g * a, b.b * a, b.size * 1.7], i * 4);
        }
        pos.needsUpdate = vel.needsUpdate = tone.needsUpdate = true;
      }
      lens.flash.value *= Math.exp(-7 * dt);
      lens.dim.value = near(lens.dim.value, stage.dim, 4, dt);
      // Не успеваем рисовать: сначала снижаем точность, потом сглаживание, в самом конце отражение
      if (real > 0 && real < 0.25) {
        slow = lerp(slow, real, 0.02);
        if (++seen > 200 && slow > 0.0235) {
          seen = 0;
          if (scale > 0.72) scale -= 0.14;
          else if (level) level--;
        }
      }
    },
    render() {
      wet.render(scene, camera);
      post.render(scene, camera);
    },
    // Заранее собирает все шейдеры, чтобы первый показ не дёрнулся
    warm() {
      resize();
      frame();
      renderer.compile(scene, camera);
      stage.render();
    },
  };
  stage.mood('fun');
  rings.forEach(r => r.color.copy(r.goal));
  return stage;
}
