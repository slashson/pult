// Кого встречаем по дороге: астероид и лазеры по нему, спящий кит, шлюпка с экипажем, космонавты на посадке.
import { T, PI, NOISE, clamp, smooth, chase, rnd, paint, add, group, mesh, box, ball, tube, hoop, pill, rod, glow, canvas, texture } from './kit.js';
import { stone, rockPaint } from './space.js';
import { flame } from './ship.js';
import { seeded } from './luck.js';

/* ---------- астероид ---------- */
// Раскалённые трещины: по ним камень видно издалека и не спутать с теми, что летят мимо
const cracks = () => texture(1024, 512, (c, w, h) => {
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h); const r = seeded(9); c.lineCap = 'round'; c.shadowColor = '#fff';
  const vein = (x, y, a, size, depth) => { for (let i = 0; i < 9 && size > .8; i++) { const nx = x + Math.cos(a) * (16 + r() * 26), ny = y + Math.sin(a) * (12 + r() * 20); c.lineWidth = size; c.shadowBlur = size * 2.2; c.strokeStyle = `rgb(255 255 255 / ${.55 + r() * .45})`; c.beginPath(); c.moveTo(x, y); c.lineTo(nx, ny); c.stroke(); if (depth && r() < .36) vein(nx, ny, a + (r() < .5 ? -1 : 1) * (.7 + r() * .7), size * .6, depth - 1); x = nx; y = ny; a += (r() - .5) * 1.1; size *= .9; } };
  for (let i = 0; i < 17; i++) vein(r() * w, h * (.14 + r() * .72), r() * 2 * PI, 5 + r() * 6, 2);
});
export function asteroid(root) {
  const all = group(root), geos = [stone(5, 21, .4), stone(5, 34, .46)], coat = rockPaint(); coat.color.set(0x8a6a58); coat.emissive.setRGB(1, .36, .08); coat.emissiveMap = cracks();
  const rock = mesh(all, geos[0], coat, 0, 0, 0); rock.castShadow = true; const halo = glow(all, 0xff6a2a, 0, 0, 0, 6.4, .34), tail = group(all), fire = flame(tail, 1.45, 0xff6a24, 0, .4, 0);
  const parts = Array.from({ length: 20 }, (_, i) => { const m = mesh(all, geos[i % 2], coat, 0, 0, 0); m.visible = false; return { m, v: new T.Vector3(), w: new T.Vector3(), size: rnd(.16, .5) }; });
  // from: откуда летит. mark: где его расстреливают, на счёт «Огонь!». to: борт, если кто-то проспал
  const from = new T.Vector3(), mark = new T.Vector3(), to = new T.Vector3(), way = new T.Vector3(), up = new T.Vector3(0, 1, 0), show = on => { rock.visible = halo.visible = tail.visible = on; }, it = { all, rock, live: false, broke: -1, spin: new T.Vector3(), size: 1.75, hot: 0,
    launch(k, target) { it.live = true; it.broke = -1; show(true); rock.geometry = geos[k % 2]; from.set(...(k ? [46, -9, -44] : [44, 6, -30])); mark.set(...(k ? [9.6, -.9, -1.2] : [10, .5, -3])); to.copy(target); it.spin.set(rnd(.3, .9), rnd(.4, 1), rnd(.2, .8)); for (const p of parts) p.m.visible = false; },
    // u: сколько пролетел до выстрела. miss: сколько от выстрела до борта
    fly(u, miss, dt, clock) {
      if (!it.live) return; const near = clamp(miss); rock.position.lerpVectors(from, mark, clamp(u)).lerp(to, near); way.copy(near > 0 ? to : mark).sub(near > 0 ? mark : from).normalize(); rock.scale.setScalar(it.size); rock.rotation.x += it.spin.x * dt; rock.rotation.y += it.spin.y * dt;
      halo.position.copy(rock.position); tail.position.copy(rock.position); tail.quaternion.setFromUnitVectors(up, way); fire.set(6.5, .8, clock); it.hot = chase(it.hot, 0, 5, dt); coat.emissiveIntensity = 2.1 + .5 * Math.sin(clock * 5) + 3 * it.hot;
    },
    // past: осколки расходятся кольцом и летят мимо корабля. Иначе рвётся прямо о борт
    burst(past) {
      it.live = false; it.broke = 0; show(false); coat.emissiveIntensity = 1.6;
      for (const p of parts) { const a = rnd(2 * PI), r = past ? rnd(2.8, 7) : rnd(1.5, 5); p.m.visible = true; p.v.set(past ? rnd(-17, -7) : rnd(-7, 2), Math.cos(a) * r, Math.sin(a) * r + 1); p.m.position.copy(rock.position).addScaledVector(p.v, .05); p.w.set(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)); }
    },
    step(dt) { if (it.broke < 0) return; it.broke += dt; for (const p of parts) { p.m.position.addScaledVector(p.v, dt); p.v.x -= dt * 5; p.m.rotation.x += p.w.x * dt; p.m.rotation.y += p.w.y * dt; p.m.scale.setScalar(p.size * it.size * (1 - smooth((it.broke - 1.3) / 1.2))); if (it.broke > 2.5) p.m.visible = false; } if (it.broke > 2.5) it.broke = -1; },
    hide() { it.live = false; it.broke = -1; show(false); for (const p of parts) p.m.visible = false; } };
  it.hide(); return it;
}
export function lasers(root) {
  const geo = new T.CylinderGeometry(1, 1, 1, 10, 1, true), list = Array.from({ length: 6 }, () => { const mk = () => add(root, new T.Mesh(geo, new T.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }))); const a = mk(), b = mk(); a.renderOrder = b.renderOrder = 5; a.visible = b.visible = false; return { a, b, life: 0 }; });
  const d = new T.Vector3(), up = new T.Vector3(0, 1, 0); let next = 0;
  return {
    shoot(from, to, color, hit) { const l = list[next++ % 6]; l.life = .34; for (const m of [l.a, l.b]) { d.copy(to).sub(from); m.position.copy(from).addScaledVector(d, .5); m.len = d.length(); m.quaternion.setFromUnitVectors(up, d.normalize()); } l.a.material.color.set(color).lerp(new T.Color(0xffffff), .55).multiplyScalar(hit ? 3.2 : 1.3); l.b.material.color.set(color).multiplyScalar(hit ? 1.5 : .6); },
    step(dt) { for (const l of list) { l.life = Math.max(0, l.life - dt); const u = l.life / .34; l.a.visible = l.b.visible = u > 0; if (u <= 0) continue; l.a.scale.set(.035 * u, l.a.len, .035 * u); l.b.scale.set(.13 * u, l.b.len, .13 * u); } },
  };
}

/* ---------- кит ---------- */
function join(list) { const pos = [], nor = []; for (const [geo, m] of list) { const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m); g.computeVertexNormals(); if (geo.type !== 'ExtrudeGeometry') { const s = geo.index ? geo.clone().applyMatrix4(m).toNonIndexed() : g; nor.push(...s.attributes.normal.array); } else nor.push(...g.attributes.normal.array); pos.push(...g.attributes.position.array); } const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return geo; }
export function whale(root) {
  const all = group(root), M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
  const body = new T.LatheGeometry(new T.SplineCurve([[-8, .16], [-6.4, .5], [-4, 1.35], [-1, 2.35], [2.2, 2.8], [5, 2.62], [6.8, 1.95], [7.7, .95], [7.95, .01]].map(([y, r]) => new T.Vector2(r, y))).getPoints(60), 56);
  const fluke = new T.Shape(); fluke.moveTo(0, 0); fluke.bezierCurveTo(-.6, 1.2, -1.9, 2.6, -2.9, 3.4); fluke.bezierCurveTo(-2.7, 2.1, -2.2, .9, -1.5, 0); fluke.bezierCurveTo(-2.2, -.9, -2.7, -2.1, -2.9, -3.4); fluke.bezierCurveTo(-1.9, -2.6, -.6, -1.2, 0, 0); const flukeGeo = new T.ExtrudeGeometry(fluke, { depth: .14, bevelEnabled: true, bevelSize: .08, bevelThickness: .1, bevelSegments: 2, curveSegments: 14 });
  const fin = new T.SphereGeometry(1, 24, 14), geo = join([[body, M(0, 0, 0, 0, 0, -PI / 2, 1, 1, .92)], [flukeGeo, M(-7.5, .1, 0, PI / 2, 0, 0)], [fin.clone(), M(2.6, -1.8, 2.5, .75, -.55, -.5, 1.9, .16, .7)], [fin.clone(), M(2.6, -1.8, -2.5, -.75, .55, -.5, 1.9, .16, .7)], [fin.clone(), M(-2.6, 1.95, 0, 0, 0, -.35, .85, .5, .12)]]);
  const u = { clock: { value: 0 }, flap: { value: 1 }, anger: { value: 0 }, fade: { value: 1 } };
  const m = mesh(all, geo, new T.ShaderMaterial({ uniforms: u, vertexShader: `uniform float clock,flap;varying vec3 p,n,e;void main(){p=position;vec3 q=position;float t=clamp((1.5-q.x)/9.5,0.,1.);float a=sin(clock*1.25-t*2.1)*t*t*flap;q.y+=a*1.7;q.y+=sin(clock*1.25)*.12;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(q,1.);e=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${NOISE}uniform float clock,anger,fade;varying vec3 p,n,e;void main(){vec3 N=normalize(n),E=normalize(e);float belly=smoothstep(.25,-1.5,p.y+.12*sin(p.x*1.1)-.12*p.x*.6),groove=.72+.28*smoothstep(-.2,.5,sin(p.z*7.5+p.x*.35));
      vec3 c=mix(vec3(.022,.05,.135),vec3(.03,.1,.24),noise(p*.9));c=mix(c,vec3(.3,.56,.72)*groove,belly*step(-4.6,p.x));
      vec3 g=p*3.4,i=floor(g),f=fract(g)-.5;float h=h31(i),s=smoothstep(.17*fract(h*57.),.0,length(f-(vec3(fract(h*13.),fract(h*29.),fract(h*41.))-.5)*.6))*step(.5,h);
      c+=vec3(.75,.9,1.)*s*(1.-belly)*(1.1+.9*sin(clock*2.+h*40.));
      float l=max(0.,dot(N,normalize(vec3(-.35,.8,.55)))),b=max(0.,dot(N,normalize(vec3(.2,-.9,.4)))),r=pow(1.-max(0.,dot(N,E)),2.6);
      c=c*(.42+1.05*l+.35*b)+vec3(.12,.42,.95)*r*(.7+.5*l)+vec3(.9,.12,.05)*r*anger;gl_FragColor=vec4(c,1.);}` }), 0, 0, 0);
  const eye = group(all, 4.75, .15, 2.5); eye.rotation.set(-.05, .42, 0); const ink = paint(0x05060c, .4), lid = hoop(eye, new T.MeshBasicMaterial({ color: new T.Color(0xbfe6ff).multiplyScalar(1.1) }), 0, .2, 0, .46, .06, PI); lid.rotation.z = PI; const lashes = [-.8, 0, .8].map(a => rod(eye, new T.MeshBasicMaterial({ color: new T.Color(0xbfe6ff) }), [Math.sin(a) * .46, .2 - Math.cos(a) * .46, 0], [Math.sin(a) * .7, .2 - Math.cos(a) * .7, .05], .035));
  const wide = group(eye); ball(wide, new T.MeshBasicMaterial({ color: 0xffffff }), 0, 0, -.2, .58, .56, .26); const pupil = ball(wide, ink, .06, 0, .04, .25, .27, .08); const brow = box(wide, ink, .02, .56, .06, 1.3, .2, .14); brow.rotation.z = .38;
  const mouth = rod(all, new T.MeshBasicMaterial({ color: 0x0a1a38 }), [5.2, -.85, 2.2], [7.2, -.55, 1.15], .045), zmap = texture(128, 128, c => { c.font = '800 104px Unbounded'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('Z', 64, 70); });
  const zs = [0, 1, 2].map(() => add(all, new T.Sprite(new T.SpriteMaterial({ map: zmap, transparent: true, depthWrite: false, color: 0xcfeeff })))); all.visible = false;
  return { all, eye, step(dt, clock, { awake = 0, flap = 1 } = {}) {
    if (!all.visible) return; u.clock.value = clock; u.flap.value = flap; u.anger.value = awake; eye.position.y = .15 + Math.sin(clock * 1.25) * .12; lid.visible = awake < .5; for (const l of lashes) l.visible = awake < .5; wide.visible = awake >= .5; pupil.position.x = -.12 + .05 * Math.sin(clock * 9); mouth.position.y = -.7 + Math.sin(clock * 1.25) * .12;
    zs.forEach((z, i) => { const k = (clock * .42 + i / 3) % 1; z.visible = awake < .5; z.position.set(6.6 + k * 3.2, 2.2 + k * 1.5, 1.8); z.scale.setScalar(.35 + k * .9); z.material.opacity = Math.sin(k * PI); });
  } };
}

/* ---------- люди ---------- */
export function critter(root, color, full = true) {
  const g = group(root), coat = new T.MeshStandardMaterial({ color, roughness: .5, emissive: color, emissiveIntensity: .18 }), ink = paint(0x120d16, .4), white = new T.MeshBasicMaterial({ color: 0xffffff }), head = group(g, 0, full ? 1.02 : 0, 0);
  ball(head, coat, 0, 0, 0, .34, .33, .3); for (const x of [-.12, .12]) { ball(head, white, x, .06, .25, .095, .11, .05); ball(head, ink, x, .06, .295, .045, .052, .02); } const mouth = ball(head, paint(0x2a0a12, .6), 0, -.13, .27, .1, .06, .04), arms = [], legs = []; let label = null;
  if (full) {
    mouth.visible = false; const smile = mesh(head, new T.CircleGeometry(.13, 20, PI, PI), new T.MeshBasicMaterial({ color: 0x5a0f1c }), 0, -.075, .285); smile.rotation.x = .28; const tongue = mesh(head, new T.CircleGeometry(.06, 14), new T.MeshBasicMaterial({ color: 0xff7a90 }), 0, -.15, .268); tongue.rotation.x = .28; tongue.scale.y = .62;
    const suit = paint(0xf0f3f8, .55); pill(g, suit, 0, .5, 0, .24, .26).castShadow = true; box(g, paint(0xc6ccd8, .6), 0, .54, -.24, .36, .42, .18); hoop(g, coat, 0, .78, 0, .2, .055).rotation.x = PI / 2; for (const s of [-1, 1]) { const a = group(g, s * .24, .66, 0); pill(a, suit, 0, -.17, 0, .075, .24); ball(a, coat, 0, -.35, 0, .09); arms.push(a); const l = group(g, s * .12, .28, 0); pill(l, suit, 0, -.12, 0, .085, .14); ball(l, coat, 0, -.25, .04, .1, .08, .14); legs.push(l); } head.children[0].castShadow = true;
    // Номер на груди: свою фигурку ищут по нему, а не по цвету
    const sheet = canvas(96, 96, () => {}), map = new T.CanvasTexture(sheet); map.colorSpace = T.SRGBColorSpace; label = { text: '', sheet, map }; mesh(g, new T.CircleGeometry(.135, 24), new T.MeshBasicMaterial({ map }), 0, .53, .246).rotation.x = -.04;
  }
  return { g, head, coat, mouth, arms, legs,
    paint(c, number) {
      coat.color.set(c); coat.emissive.set(c); const text = `${number}${c}`; if (!label || label.text === text) return;
      label.text = text; const k = label.sheet.getContext('2d'); k.fillStyle = c; k.fillRect(0, 0, 96, 96); k.fillStyle = '#12141c'; k.font = '800 62px "Golos Text"'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(number, 48, 52); label.map.needsUpdate = true;
    },
    dance(t, k) { const up = Math.abs(Math.sin(t * 4.2 + k)); g.position.y = up * .55; arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (2.5 + .4 * Math.sin(t * 9 + k)); }); legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 8.4 + k + i * PI) * .5 * up; }); head.rotation.z = Math.sin(t * 4.2 + k) * .16; } };
}
export function pod(root) {
  const all = group(root), red = paint(0xd22a16, .36, .25), chrome = paint(0xc9ced8, .22, 1); all.visible = false; const hull = group(all); hull.rotation.z = -PI / 2;
  ball(hull, paint(0xf2f4f8, .4, .1), 0, 0, 0, .74, 1.3, .8).castShadow = true; for (const y of [-.72, .72]) { const belt = hoop(hull, red, 0, y, 0, .64, .09); belt.rotation.x = PI / 2; belt.scale.set(1, 1.08, 1); } tube(hull, chrome, 0, -1.28, 0, .36, .3, .5); const fire = flame(hull, .34, 0xff9a3a, 0, -1.45, 0);
  const deck = group(all, 0, .3, 0), heads = [0, 1, 2, 3].map(i => { const c = critter(deck, 0xffffff, false); c.g.position.set((i - 1.5) * .46, .42, i % 2 ? .16 : -.04); c.g.scale.setScalar(.74); return c; }), dome = mesh(all, new T.SphereGeometry(1, 28, 16, 0, 2 * PI, 0, PI / 2), new T.MeshStandardMaterial({ color: 0xbfe8ff, transparent: true, opacity: .2, roughness: .05, depthWrite: false }), 0, .34, 0); dome.scale.set(1.12, .86, .68);
  const sos = add(all, new T.Mesh(new T.PlaneGeometry(1.5, .62), new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8, map: texture(384, 160, (c, w, h) => { c.fillStyle = '#fff4dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#d22a16'; c.font = '800 104px Unbounded'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SOS', w / 2, h * .54); }) })), -.42, 1.95, 0); rod(all, chrome, [-1.16, .5, 0], [-1.16, 2.28, 0], .03);
  return { all, heads, fire, step(dt, clock, crew) { if (!all.visible) return; fire.set(1.3 + .2 * Math.sin(clock * 31), 1, clock); sos.rotation.y = Math.sin(clock * 3) * .18; heads.forEach((h, i) => { const c = crew[i]; h.g.visible = !!c; if (!c) return; h.paint(c.color, c.number); h.g.position.y = .42 + Math.abs(Math.sin(clock * 7 + i * 1.3)) * .1; h.head.rotation.z = Math.sin(clock * 9 + i) * .2; h.mouth.scale.y = .08 + .04 * Math.sin(clock * 11 + i); }); } };
}
