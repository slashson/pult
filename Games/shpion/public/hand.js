// Карта в руке: та же, что на столе, только на телефоне. Прилетает сверху, переворачивается от касания, наклоняется за пальцем, улетает обратно вверх.
import { H, T, THICK, face, studio } from './card.js';
import { Actor, Q, V } from './deck.js';
import { PAINTS, flat, word } from './places.js';

const TAU = Math.PI * 2, HALF = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
export function hand(canvas, slot, button) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true }); renderer.setClearColor(0, 0);
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, .1, 60), key = new T.DirectionalLight(0xfff3e2, 2.3); scene.environment = studio(renderer); scene.environmentIntensity = 1; key.position.set(-1.4, 2.6, 4); scene.add(key, new T.HemisphereLight(0xffffff, 0xa89aa0, 2.3));
  const mine = new Actor(0, { shadow: false }), deck = Array.from({ length: 14 }, (_, i) => new Actor(i, { shadow: false })), all = [mine, ...deck]; for (const a of all) { scene.add(a.mesh); a.mesh.visible = false; }

  /* ---------- свечение и тень под картой, искры ---------- */
  const aura = new T.Mesh(new T.PlaneGeometry(4, 4.4), new T.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, uniforms: { tone: { value: new T.Color() }, power: { value: 0 }, wide: { value: .5 } }, vertexShader: 'varying vec2 p;void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 p;uniform vec3 tone;uniform float power,wide;float box(vec2 q,vec2 b){vec2 d=abs(q)-b;return length(max(d,0.))+min(max(d.x,d.y),0.);}void main(){float g=exp(-max(0.,box(p,vec2(wide,.7)))*3.4)*smoothstep(2.,1.2,length(p*vec2(1.,.92))),s=smoothstep(.34,-.12,box(p+vec2(-.04,.1),vec2(wide,.7)))*.55;gl_FragColor=vec4(tone*g*power,s*clamp(wide*3.,0.,1.));}' })); aura.renderOrder = -1; scene.add(aura);
  const BITS = 60, spark = Array.from({ length: BITS }, () => ({ life: 0 })), dots = new T.BufferGeometry(), at = new Float32Array(BITS * 3), tone = new Float32Array(BITS * 3); dots.setAttribute('position', new T.BufferAttribute(at, 3)); dots.setAttribute('color', new T.BufferAttribute(tone, 3)); let turn = 0;
  const points = new T.Points(dots, new T.ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true, vertexColors: true, uniforms: { size: { value: 10 } }, vertexShader: 'uniform float size;varying vec3 c;void main(){c=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=size;}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(exp(-d*d*9.)*1.4+smoothstep(1.,0.,d)*.25),0.);}' })); points.frustumCulled = false; scene.add(points);
  function burst(n, colors, { speed = 2.4, up = .4, from = [0, 0] } = {}) { if (still) return; for (let i = 0; i < n; i++) { const s = spark[turn = (turn + 1) % BITS], a = Math.random() * TAU, v = speed * (.3 + Math.random() * .7), c = new T.Color(colors[i % colors.length]); Object.assign(s, { life: .6 + Math.random() * .7, x: X + from[0] + Math.cos(a) * .4, y: Y + from[1] + Math.sin(a) * .6, vx: Math.cos(a) * v, vy: Math.sin(a) * v + up, c }); } awake(1.6); }

  /* ---------- размеры: карта встаёт ровно под кнопку ---------- */
  let X = 0, Y = 0, top = 2, size = '';
  function resize() {
    const w = innerWidth, h = innerHeight, r = slot.getBoundingClientRect(), next = [w, h, r.top, r.height, r.left, r.width].map(Math.round).join(); if (next === size || !w || !h || !r.height) return; size = next;
    const high = Math.min(r.height * .95, r.width * .84 * H), unit = high / H, see = h / unit; renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.position.z = see / 2 / Math.tan(camera.fov * Math.PI / 360); camera.updateProjectionMatrix();
    X = (r.left + r.width / 2 - w / 2) / unit; Y = (h / 2 - r.top - r.height / 2) / unit; top = see / 2; points.material.uniforms.size.value = unit * .11 * renderer.getPixelRatio(); button.style.width = `${unit}px`; button.style.height = `${high}px`; awake(.3);
  }

  /* ---------- где карта ---------- */
  const lean = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, up: 0, tup: 0 }; // наклон и сдвиг за пальцем, на пружине
  const rest = f => t => ({ p: V(X, Y + (still ? 0 : Math.sin(t * 1.3) * .014) + lean.up, 0), b: Q(lean.x + (still ? 0 : Math.sin(t * .9) * .045), lean.y + (still ? 0 : Math.sin(t * .65) * .085), 0), f });
  const PILE = Q(-.98, 0, 0).multiply(Q(0, 0, .5)), OUT = V(0, 0, 1).applyQuaternion(PILE);
  const pile = rank => ({ p: V(X, Y - .08, -.4).addScaledVector(OUT, rank * THICK * 1.25), b: PILE, f: HALF, s: .74 });
  let book = null, want = null, ready = Promise.resolve(), paint = 0, open = false, there = false, piled = false, power = 0, shine = 0;

  /* ---------- кадр. Когда ничего не происходит, рисуем вдвое реже: телефон не греется ---------- */
  let time = 0, before = 0, busy = 0, odd = 0, covered = false; const awake = s => { busy = Math.max(busy, time + s); };
  function frame(now) {
    requestAnimationFrame(frame); const dt = Math.min(.05, (now - before) / 1000 || 0); if (covered && time > busy) { before = now; return; } if (time > busy && (odd ^= 1)) return; before = now; time += dt; resize();
    for (const k of ['x', 'y']) { const v = `v${k}`; lean[v] += ((lean[`t${k}`] - lean[k]) * 170 - lean[v] * 17) * dt; lean[k] += lean[v] * dt; } lean.up += (lean.tup - lean.up) * (1 - 2 ** (-dt / .035));
    for (const a of all) if (a.mesh.visible) a.update(dt, time);
    if (shine && time >= shine) { shine = 0; power = 1.8; burst(26, [PAINTS[paint].y, PAINTS[paint].c, PAINTS[paint].a]); } // карта встала лицом
    const sweep = time * .3 % 2.4; mine.card.u.uSweep.value = clamp(sweep, 0, 1); power += ((there ? .34 : 0) - power) * (1 - 2 ** (-dt / .25)); aura.visible = mine.mesh.visible; aura.position.set(mine.mesh.position.x, mine.mesh.position.y, mine.mesh.position.z - .22); aura.material.uniforms.power.value = power; aura.material.uniforms.wide.value = .5 * Math.max(.04, Math.abs(Math.cos(mine.flip)));
    spark.forEach((s, i) => { if (s.life <= 0) { tone[i * 3] = tone[i * 3 + 1] = tone[i * 3 + 2] = 0; return; } s.life -= dt; const f = Math.exp(-2.2 * dt); s.vx *= f; s.vy = s.vy * f - 1.6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; const k = Math.min(1, Math.max(0, s.life) * 2.4); at.set([s.x, s.y, .3], i * 3); tone.set([s.c.r * k, s.c.g * k, s.c.b * k], i * 3); }); dots.attributes.position.needsUpdate = dots.attributes.color.needsUpdate = true;
    renderer.render(scene, camera);
  }
  const drop = b => { b?.frame.dispose(); b?.art.dispose(); };

  const api = {
    paint(i) { paint = i; for (const a of all) a.card.paint(i); aura.material.uniforms.tone.value.set(PAINTS[i].a); awake(.5); },
    // Карта прилетела. now: телефон перезагрузили, карта уже в руке
    arrive(id, now) {
      there = true; open = false; want = id; mine.card.wear(null); drop(book); book = null; mine.mesh.visible = true; lean.tup = lean.up = 0;
      ready = face(id, paint, 640).then(b => { if (want !== id) return drop(b); book = b; mine.card.wear(b); renderer.initTexture(b.frame); renderer.initTexture(b.art); }); resize();
      if (now) { mine.go(rest(HALF), { t: .01 }); return awake(.4); }
      mine.pos.set(X + .25, Y + top + 1.3, .4); mine.base.copy(Q(.7, .3, .2)); mine.flip = HALF; mine.go(rest(HALF), { t: .85, ease: 'back', roll: 1, kick: -.8, lift: .5, done: () => { power = 1.5; burst(14, [PAINTS[paint].y, PAINTS[paint].c], { speed: 1.8 }); } }); awake(1.4);
    },
    async flip(v) { if (open === v) return; open = v; await ready; if (open !== v || !there) return; mine.go(rest(v ? 0 : HALF), { t: v ? .68 : .5, ease: v ? 'back' : 'soft', lift: .9, kick: v ? .75 : -.5 }); awake(1.2); shine = v ? time + .23 : 0; },
    leave() { if (!there) return; there = open = false; want = null; lean.tx = lean.ty = 0; mine.go({ p: V(X, Y + top + 1.6, .6), b: Q(-.8, 0, .25), f: HALF, s: .92 }, { t: .46, ease: 'in', kick: 1, done: a => { a.mesh.visible = false; a.card.wear(null); drop(book); book = null; lean.up = lean.tup = 0; } }); awake(1); },
    // Палец ведёт карту: x и y от −1 до 1, up: на сколько карту потянули вверх, в высотах карты
    drag(x, y, up = 0) { lean.tx = clamp(y, -1, 1) * .5; lean.ty = clamp(x, -1, 1) * .62; lean.tup = up * H; awake(.8); },
    pile(on, fly) {
      if (on === piled) return; piled = on; resize();
      if (on) deck.forEach((c, i) => { c.rank = i; c.mesh.visible = true; c.pos.set(X, Y + top + 1 + i * .1, 0); c.base.copy(PILE); c.flip = HALF; c.go(pile(i), { t: .5, wait: i * .02, ease: 'out' }); });
      else deck.forEach(c => c.go({ p: V(X + (c.wild - .5) * .6, Y + top + 1.6, .4), b: Q(-.6, 0, c.wild), f: HALF, s: .92 }, { t: fly ? .42 : .01, wait: fly ? (13 - c.rank) * .018 : 0, ease: 'in', kick: .6, done: a => { a.mesh.visible = false; } })); awake(1.4);
    },
    // Верхняя карта вылетает вбок и ныряет под колоду
    shuffle(color) {
      if (!piled) return; const side = Math.random() < .5 ? -1 : 1, up = deck.reduce((a, b) => a.rank > b.rank ? a : b);
      for (const c of deck) if (c !== up) { c.rank++; c.go(pile(c.rank), { t: .22 }); c.fall += .5 + c.rank * .05; }
      up.rank = 0; up.glow(color, .5).go({ p: V(X + side * .46, Y + .44, .1), b: Q(-.5, side * .5, side * -.5), f: HALF, s: .74, bend: .3 }, { t: .17, ease: 'out', kick: .4 }).then(pile(0), { t: .24, ease: 'soft', done: c => c.glow(null) }); burst(6, [color], { speed: 1.6, from: [side * .5, .1] }); awake(1);
    },
    party(colors) { burst(BITS, colors, { speed: 4.2, up: 1.4 }); },
    cover(v) { covered = v; awake(.6); },
  };
  resize(); requestAnimationFrame(frame); return api;
}

/* ---------- запасная карта, если 3D в этом телефоне нет ---------- */
export function plain(slot, button) {
  button.classList.add('flat'); button.innerHTML = '<div class="leaf away"><div class="front"><div class="art"></div><b></b></div><div class="rear"></div></div>'; const leaf = button.firstChild; let paint = 0;
  const size = () => { const r = slot.getBoundingClientRect(), high = Math.min(r.height * .95, r.width * .84 * H); button.style.width = `${high / H}px`; button.style.height = `${high}px`; }; size(); addEventListener('resize', size);
  const set = name => { leaf.className = `leaf ${name}`; };
  let piled = false; return { paint(i) { paint = i; }, arrive(id) { leaf.querySelector('.art').innerHTML = flat(id, paint); leaf.querySelector('b').textContent = word(id); set('back'); }, flip(v) { set(v ? '' : 'back'); }, leave() { set('away'); }, pile(on) { if (on !== piled) { piled = on; set(on ? 'back' : 'away'); } }, drag() {}, shuffle() {}, party() {}, cover() {} };
}
