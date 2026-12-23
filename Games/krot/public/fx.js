// Искры, дым, брызги лавы, летящие кристаллы и числа над лебёдкой. Всё из запаса: во время смены новых предметов не создаём.
import { T, TAU, clamp, smooth, ease, mix, dice, texture, plane, glow, put } from './model.js';
import { crystal } from './cave.js';

export function effects(scene, top, world, calm) {
  const rnd = dice(77), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), S = new T.Vector3(), UP = new T.Vector3(0, 1, 0), D = new T.Vector3(), C = new T.Color();
  const cloud = (geometry, material, count) => { const m = new T.InstancedMesh(geometry, material, count); m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3); m.frustumCulled = false; m.count = 0; scene.add(m); return m; };
  const pool = n => Array.from({ length: n }, () => ({ t: 9, life: 1, p: new T.Vector3(), v: new T.Vector3(), c: new T.Color() })), free = list => list.reduce((old, s) => s.t / s.life > old.t / old.life ? s : old);

  /* ---------- искры и капли: вытянуты вдоль полёта ---------- */
  const drops = pool(calm ? 90 : 240), dropMesh = cloud(new T.SphereGeometry(1, 6, 5), new T.MeshBasicMaterial({ blending: T.AdditiveBlending, transparent: true, depthWrite: false }), drops.length);
  function spray(x, y, z, n, { color = 0xffb23c, power = 2.6, speed = 5, up = 1, size = .04, life = .7, fall = 11, wide = 1 } = {}) {
    for (let i = 0; i < (calm ? n * .4 : n); i++) { const s = free(drops), a = rnd() * TAU, k = speed * (.35 + rnd() * .8); Object.assign(s, { t: 0, life: life * (.6 + rnd() * .7), size: size * (.6 + rnd() * .9), fall }); s.p.set(x + (rnd() - .5) * .2, y, z + (rnd() - .5) * .2); s.v.set(Math.cos(a) * k * wide, (rnd() * .9 + .25) * k * up, Math.sin(a) * k * .6); s.c.set(color).multiplyScalar(power); }
  }
  /* ---------- дым и сажа ---------- */
  const puff = texture((c, w) => { for (let i = 0; i < 26; i++) { const a = rnd() * TAU, r = rnd() * w * .26, x = w / 2 + Math.cos(a) * r, y = w / 2 + Math.sin(a) * r, q = w * (.1 + rnd() * .14), g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, w); } }, 128);
  const smokes = Array.from({ length: calm ? 26 : 64 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false })); m.visible = false; scene.add(m); return { m, t: 9, life: 1, v: new T.Vector3() }; });
  function smoke(x, y, z, n, { color = 0x15100f, size = 1, speed = 1.6, life = 1.3, power = .85, wide = .7 } = {}) {
    for (let i = 0; i < (calm ? n * .5 : n); i++) { const s = free(smokes), a = rnd() * TAU; Object.assign(s, { t: 0, life: life * (.7 + rnd() * .6), size: size * (.6 + rnd() * .8), power, turn: (rnd() - .5) * 1.6 }); s.m.position.set(x + (rnd() - .5) * wide, y + (rnd() - .5) * wide * .7, z + rnd() * .5); s.v.set(Math.cos(a) * speed, (.3 + rnd()) * speed, Math.sin(a) * speed * .3); s.m.material.color.set(color); s.m.material.rotation = a; }
  }
  /* ---------- вспышки ---------- */
  const flashes = Array.from({ length: 8 }, () => { const m = glow(0xffffff, 1, 0); m.visible = false; scene.add(m); return { m, t: 9, life: 1 }; }), light = new T.PointLight(0xffa040, 0, 9, 1.6); scene.add(light); let heat = 0;
  function flash(x, y, z, size, color = 0xffd08a, life = .3, power = 1.6) { const s = free(flashes); Object.assign(s, { t: 0, life, size }); s.m.position.set(x, y, z); s.m.material.color.set(color).multiplyScalar(power); light.position.set(x, y + .2, z + 1.2); light.color.set(color); heat = calm ? .4 : 1; }

  /* ---------- кристаллы летят наверх, к счётчику ---------- */
  const gems = Array.from({ length: 44 }, () => ({ t: 9, life: 1, a: new T.Vector3(), b: new T.Vector3(), c: new T.Color() })), gemMesh = cloud(crystal(), new T.MeshStandardMaterial({ roughness: .16, metalness: .1, emissive: 0xffffff, emissiveIntensity: .0 }), gems.length); let target = new T.Vector3(0, 6, 4);
  gemMesh.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*1.7;'); };
  function fly(x, y, z, n, gold) { for (let i = 0; i < n; i++) { const s = free(gems); Object.assign(s, { t: -i * .035, life: .8 + rnd() * .25, spin: rnd() * 9 }); s.a.set(x + (rnd() - .5) * .7, y, z); s.b.set(x + (rnd() - .5) * 3.4, y + 1.6 + rnd() * 1.6, z + 1.5); s.c.set(gold ? 0xffbf2a : 0x45d9ff); } }

  /* ---------- числа ---------- */
  const words = new Map(), word = (text, color) => { if (!words.has(text)) words.set(text, texture((c, w, h) => { c.font = '800 128px Unbounded, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 30; c.strokeStyle = '#0c0609'; c.strokeText(text, w / 2, h / 2 + 6); c.fillStyle = color; c.fillText(text, w / 2, h / 2 + 6); }, 384, 192)); return words.get(text); };
  const notes = Array.from({ length: 6 }, () => { const m = new T.Sprite(new T.SpriteMaterial({ transparent: true, depthTest: false, depthWrite: false })); m.visible = false; m.renderOrder = 30; top.add(m); return { m, t: 9, life: 1 }; });
  function say(x, y, text, color) { const s = free(notes); Object.assign(s, { t: 0, life: 1.5, y }); s.m.material.map = word(text, color); s.m.material.needsUpdate = true; s.m.position.set(x, y, 1.4); }

  return {
    spray, smoke, flash, fly, say, lava: () => world.height,
    aim(v) { target.copy(v); },
    splash(x, z, gold) {
      const y = world.height; world.splash(x, z); spray(x, y + .1, z, 46, { color: 0xff7a1e, power: 3.2, speed: 7.5, up: 1.15, size: .075, life: 1.1, fall: 13, wide: .42 }); spray(x, y + .1, z, 16, { color: gold ? 0xffc93a : 0x45d9ff, power: 2.4, speed: 6, size: .06, life: .9, wide: .6 });
      flash(x, y + .5, z + .4, 5.2, 0xff8a2c, .5, 2); smoke(x, y + .8, z, 9, { color: 0x3a1a12, size: 1.6, speed: 1.4, life: 1.6, power: .6 });
    },
    bang(x) { const y = 2.75; flash(x, y, .6, 3.4, 0xffe0a0, .22, 2.4); spray(x, y, .5, 34, { color: 0xffd27a, power: 3, speed: 6.5, size: .035, life: .6 }); smoke(x, 1.15, .4, 20, { color: 0x0d0a0b, size: 1.75, speed: 2, life: 1.5, wide: 2.6, power: .95 }); spray(x, 1.2, .5, 18, { color: 0x3a2a22, power: .5, speed: 4.5, size: .06, life: .8 }); },
    update(dt) {
      let n = 0;
      for (const s of drops) { if ((s.t += dt) >= s.life) continue; s.v.y -= s.fall * dt; s.p.addScaledVector(s.v, dt); const u = s.t / s.life, k = s.size * (1 - u * u), l = clamp(s.v.length() * .035, .02, .3); dropMesh.setMatrixAt(n, M.compose(s.p, Q.setFromUnitVectors(UP, D.copy(s.v).normalize()), S.set(k, k + l, k))); dropMesh.setColorAt(n++, C.copy(s.c).multiplyScalar(1 - u * .6)); }
      dropMesh.count = n; dropMesh.instanceMatrix.needsUpdate = dropMesh.instanceColor.needsUpdate = true;
      for (const s of smokes) { s.t += dt; const u = s.t / s.life; s.m.visible = u < 1; if (u >= 1) continue; s.v.multiplyScalar(1 - dt * 1.7); s.m.position.addScaledVector(s.v, dt); s.m.scale.setScalar(s.size * (.5 + u * 1.3)); s.m.material.opacity = s.power * smooth(u * 9) * (1 - u) ** 1.2; s.m.material.rotation += s.turn * dt; }
      for (const s of flashes) { s.t += dt; const u = s.t / s.life; s.m.visible = u < 1; if (u < 1) { s.m.scale.setScalar(s.size * (.55 + .45 * smooth(u * 4))); s.m.material.opacity = (1 - u) ** 1.6; } }
      heat = Math.max(0, heat - dt * 3.4); light.intensity = heat * heat * 60; n = 0;
      for (const s of gems) { if ((s.t += dt) >= s.life || s.t < 0) continue; const u = smooth(s.t / s.life), i = 1 - u; P.set(0, 0, 0).addScaledVector(s.a, i * i).addScaledVector(s.b, 2 * i * u).addScaledVector(target, u * u); gemMesh.setMatrixAt(n, M.compose(P, Q.setFromEuler(E.set(s.t * 7, s.spin + s.t * 9, 0)), S.set(.1, .2, .1).multiplyScalar(1 - u * .45))); gemMesh.setColorAt(n++, s.c); }
      gemMesh.count = n; gemMesh.instanceMatrix.needsUpdate = gemMesh.instanceColor.needsUpdate = true;
      for (const s of notes) { s.t += dt; const u = s.t / s.life; s.m.visible = u < 1; if (u < 1) { s.m.position.y = s.y + 1.1 * (1 - (1 - u) ** 3); const k = 1.15 * (u < .15 ? .4 + 4 * u : 1); s.m.scale.set(k * 2, k, 1); s.m.material.opacity = 1 - smooth((u - .65) / .35); } }
    },
  };
}
