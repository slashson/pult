// Искры, дым, обломки, кольца и вспышки. Всё берётся из заранее созданных запасов, на ходу ничего не создаём.
import { T, PI, clamp, smooth, rnd, add, group, glow, texture } from './kit.js';

const M = new T.Matrix4(), Q = new T.Quaternion(), S = new T.Vector3(), V = new T.Vector3(), C = new T.Color(), UP = new T.Vector3(0, 1, 0);

// Светящиеся точки и клубы дыма
function dots(root, count, soft) {
  const geo = new T.BufferGeometry(), pos = new Float32Array(count * 3), col = new Float32Array(count * 4), size = new Float32Array(count);
  geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('tone', new T.BufferAttribute(col, 4)); geo.setAttribute('size', new T.BufferAttribute(size, 1));
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: soft ? T.NormalBlending : T.AdditiveBlending, uniforms: { tall: { value: 1080 } },
    vertexShader: 'attribute vec4 tone;attribute float size;uniform float tall;varying vec4 c;void main(){c=tone;vec4 p=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(700.,size*tall*1.69/max(.4,-p.z));}',
    fragmentShader: soft ? 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.05,d));}' : 'varying vec4 c;void main(){float d=length(gl_PointCoord-.5)*2.,g=max(0.,1.-d);gl_FragColor=vec4(c.rgb*c.a*(g*g*.9+smoothstep(.34,.12,d)*1.4),1.);}' });
  const cloud = add(root, new T.Points(geo, mat)); cloud.frustumCulled = false; cloud.renderOrder = soft ? 2 : 4;
  const live = Array.from({ length: count }, () => ({ life: 0, p: new T.Vector3(), s: new T.Vector3(), c: new T.Color() })); let next = 0;
  return {
    mat,
    spawn(p, vx, vy, vz, color, big, life, { fall = 0, drag = 1.5, alpha = 1, grow = 0, wind = 1, power = 1 } = {}) { const d = live[next++ % count]; d.p.copy(p); d.s.set(vx, vy, vz); d.c.set(color).multiplyScalar(power); Object.assign(d, { big, life, span: life, fall, drag, alpha, grow, wind }); },
    step(dt, wind, floor) {
      live.forEach((d, i) => {
        if (d.life <= 0) { size[i] = 0; return; }
        d.life -= dt; d.s.y -= d.fall * dt; d.s.multiplyScalar(Math.exp(-d.drag * dt)); d.p.addScaledVector(d.s, dt); d.p.x -= wind * d.wind * dt; if (floor && d.p.y < .03) { d.p.y = .03; d.s.y *= -.35; }
        const u = clamp(d.life / d.span); d.p.toArray(pos, i * 3); d.c.toArray(col, i * 4); col[i * 4 + 3] = d.alpha * (soft ? Math.min(1, (1 - u) * 6) * u : u); size[i] = d.big * (soft ? 1 + d.grow * (1 - u) : .35 + .65 * u);
      });
      for (const a in geo.attributes) geo.attributes[a].needsUpdate = true;
    },
    clear() { for (const d of live) d.life = 0; },
  };
}

// Вытянутые искры и твёрдые обломки
function bits(root, count, material, streak) {
  const items = add(root, new T.InstancedMesh(new T.BoxGeometry(), material, count)); items.frustumCulled = false; if (streak) items.renderOrder = 4;
  const live = Array.from({ length: count }, () => ({ life: -9, p: new T.Vector3(), s: new T.Vector3(), r: new T.Vector3(), w: new T.Vector3() })); let next = 0;
  M.makeScale(0, 0, 0); live.forEach((_, i) => { items.setMatrixAt(i, M); items.setColorAt(i, C.set(0xffffff)); });
  return {
    items,
    spawn(p, vx, vy, vz, color, w, h, d, life, fall = 0, power = 1) { const i = next++ % count, b = live[i]; b.p.copy(p); b.s.set(vx, vy, vz); b.w.set(w, h, d); Object.assign(b, { life, span: life, fall, a: rnd(6) }); b.r.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); b.spin = rnd(3, 13); items.setColorAt(i, C.set(color).multiplyScalar(streak ? 2.6 * power : 1)); items.instanceColor.needsUpdate = true; },
    step(dt, wind, floor) {
      live.forEach((b, i) => {
        if (b.life <= -9) return; b.life -= dt; const u = clamp(b.life / b.span); if (b.life <= 0) b.life = -9;
        b.s.y -= b.fall * dt; b.s.multiplyScalar(Math.exp(-(streak ? 2.4 : .35) * dt)); b.p.addScaledVector(b.s, dt); b.p.x -= wind * dt * (streak ? .3 : .7); b.a += dt; if (floor && b.p.y < .05) { b.p.y = .05; b.s.y *= -.4; b.s.x *= .7; b.s.z *= .7; b.spin *= .7; }
        if (streak) { Q.setFromUnitVectors(UP, V.copy(b.s).normalize()); S.set(b.w.x * u, b.w.y * Math.min(1.8, .2 + b.s.length() * .13) * u, b.w.x * u); } else { Q.setFromAxisAngle(b.r, b.a * b.spin); S.copy(b.w).multiplyScalar(smooth(u * 4)); }
        items.setMatrixAt(i, M.compose(b.p, Q, S));
      });
      items.instanceMatrix.needsUpdate = true;
    },
  };
}

const burst = () => texture(512, 512, (c, w) => {
  c.translate(w / 2, w / 2); const spike = (n, a, b, color, turn) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a * (.62 + .38 * Math.abs(Math.sin(i * 7.3))), q = i * PI / n + turn; c.lineTo(Math.cos(q) * r, Math.sin(q) * r); } c.closePath(); c.fill(); };
  c.shadowBlur = 40; c.shadowColor = '#ff8a2a'; spike(13, 240, 84, '#ff7a1e', .1); spike(11, 190, 72, '#ffd23f', .16); c.shadowBlur = 0; spike(9, 130, 58, '#ffffff', .3);
});

export function effects(root, calm) {
  const all = group(root), sparks = dots(all, 640, false), smoke = dots(all, 260, true), wires = bits(all, 220, new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false }), true), chips = bits(all, 150, new T.MeshStandardMaterial({ roughness: .4, metalness: .6 }), false); // тени от обломков не нужны: для размноженных фигур собирался бы ещё один шейдер посреди партии
  const map = burst(), ringGeo = new T.RingGeometry(.955, 1, 96), flashes = [], rings = [], lamps = [];
  for (let i = 0; i < 9; i++) {
    const m = add(all, new T.Sprite(new T.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending }))), g = glow(all, 0xff9a3a, 0, 0, 0, 1); m.renderOrder = g.renderOrder = 6; flashes.push({ m, g, life: 0, span: 1, size: 1 });
    const r = add(all, new T.Mesh(ringGeo, new T.MeshBasicMaterial({ transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }))); r.renderOrder = 5; rings.push({ m: r, life: 0, span: 1, size: 1 });
  }
  for (let i = 0; i < 2; i++) { const l = add(all, new T.PointLight(0xffa050, 0, 14, 1.5)); lamps.push({ l, heat: 0 }); }
  let nf = 0, nr = 0, nl = 0;
  const api = {
    all, sparks, smoke, wires, chips,
    flash(p, size, color = 0xffa040, span = .16) { const f = flashes[nf++ % 9]; Object.assign(f, { life: span, span, size: size * (calm() ? .7 : 1) }); f.m.position.copy(p); f.g.position.copy(p); f.m.material.rotation = rnd(6); f.m.material.color.set(0xffffff).multiplyScalar(calm() ? .9 : 1.7); f.g.tint.set(color); },
    ring(p, size, color, span = .5, face = null, power = 1.8) { const r = rings[nr++ % 9]; Object.assign(r, { life: span, span, size }); r.m.position.copy(p); r.m.material.color.set(color).multiplyScalar(power); r.face = face; if (face === 'x') r.m.rotation.set(0, PI / 2, 0); else if (face === 'floor') r.m.rotation.set(-PI / 2, 0, 0); },
    light(p, color, power) { const l = lamps[nl++ % 2]; l.l.position.copy(p); l.l.color.set(color); l.heat = Math.max(l.heat, power); },
    // Огненный шар: вспышка, искры, дым, осколки
    blast(p, power = 1, colors = [0xb9c0cb, 0xd22a16, 0x3a3f49], fall = 0) {
      api.flash(p, 1.9 * power, 0xff8a2a, .17 + .05 * power); api.light(p, 0xffa050, power); api.ring(p, 2.5 * power, 0xffa552, .42);
      for (let i = 0; i < 20 * power; i++) { const a = rnd(2 * PI), z = rnd(-1, 1), r = Math.sqrt(1 - z * z), s = rnd(2, 9) * (.6 + .4 * power); wires.spawn(p, Math.cos(a) * r * s, z * s, Math.sin(a) * r * s, i % 3 ? 0xffa030 : 0xffffff, rnd(.014, .03), rnd(.25, .5), 0, rnd(.3, .8), fall); }
      for (let i = 0; i < 16 * power; i++) { const a = rnd(2 * PI), z = rnd(-1, 1), r = Math.sqrt(1 - z * z), s = rnd(.4, 2.6) * power; sparks.spawn(p, Math.cos(a) * r * s, z * s, Math.sin(a) * r * s, [0xff6a1a, 0xffb03a, 0xffe08a][i % 3], rnd(.3, .8) * power, rnd(.25, .7), { drag: 2.4, wind: .4, power: .8 }); if (i % 2) smoke.spawn(p, Math.cos(a) * r * s * .7, z * s * .7, Math.sin(a) * r * s * .7, i % 4 ? 0x2a2430 : 0x4d3a36, rnd(.4, .9) * power, rnd(.8, 1.7), { drag: 2, alpha: .5, grow: 1.8, wind: .5 }); }
      for (let i = 0; i < 7 * power; i++) { const a = rnd(2 * PI), s = rnd(1, 4) * (.6 + .4 * power); chips.spawn(p, rnd(-3, 1), Math.cos(a) * s, Math.sin(a) * s + 1, colors[i % colors.length], rnd(.06, .22), rnd(.05, .18), .03, rnd(1.2, 2.6), fall); }
    },
    spray(p, count, color, force = 1, dir = null, fall = 0) { for (let i = 0; i < count; i++) { const a = rnd(2 * PI), z = rnd(-1, 1), r = Math.sqrt(1 - z * z), s = rnd(1.5, 6) * force; V.set(Math.cos(a) * r * s, z * s, Math.sin(a) * r * s); if (dir) V.addScaledVector(dir, s * 1.4); wires.spawn(p, V.x, V.y, V.z, i % 3 ? color : 0xffffff, rnd(.01, .022), rnd(.16, .34), 0, rnd(.2, .5), fall); if (i % 2) sparks.spawn(p, V.x * .5, V.y * .5, V.z * .5, color, rnd(.07, .16), rnd(.3, .8), { drag: 1.4, fall }); } },
    step(dt, wind, floor = false) {
      sparks.step(dt, wind, floor); smoke.step(dt, wind, false); wires.step(dt, wind, floor); chips.step(dt, wind, floor);
      for (const f of flashes) { f.life -= dt; f.m.visible = f.g.visible = f.life > 0; if (f.life > 0) { const u = 1 - f.life / f.span; f.m.scale.setScalar(f.size * (.55 + .8 * Math.sqrt(u))); f.m.material.opacity = 1 - u ** 3; f.g.scale.setScalar(f.size * (2 + 1.6 * u)); f.g.material.color.copy(f.g.tint).multiplyScalar((1 - u) * (calm() ? .5 : 1)); } }
      for (const r of rings) { r.life -= dt; r.m.visible = r.life > 0; if (r.life > 0) { const u = 1 - r.life / r.span; r.m.scale.setScalar(r.size * (.12 + .95 * Math.sqrt(u))); r.m.material.opacity = (1 - u) ** 2 * .9; } }
      for (const l of lamps) { l.heat *= Math.exp(-dt * 7); l.l.intensity = l.heat * (calm() ? 12 : 30); }
    },
    aim(camera, tall) { sparks.mat.uniforms.tall.value = smoke.mat.uniforms.tall.value = tall; for (const r of rings) if (r.m.visible && !r.face) r.m.quaternion.copy(camera.quaternion); },
    clear() { sparks.clear(); smoke.clear(); },
  };
  return api;
}
