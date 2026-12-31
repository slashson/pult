// «Час свечи»: свеча гаснет и загорается, живая спичка, её пламя, свет, тени, искры и дым. Правила пишут place.fire (spichka.js), здесь только читаем.
// Пока свечу не трогали, все сдвиги нулевые и комната рисуется ровно так, как без этого файла.
import * as T from './lib/three.js';
import { FLAME, NIGHT, VOLUME } from './komnaty-chasy.js';

const { sin, cos, min, max, abs, hypot, exp, sqrt, PI } = Math, LEN = 5, soft = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export const OGON = { power: 62, soft: 5, warm: [1, .36, .085], white: [1, .66, .34] }; // огонь спички: сила, как у свечи 125; цвет ровного огня и вспышки серы
const DOTS = 220;

export function makeOgon({ fire: F, X, Z, all, group, builder, material, contact, cubeOf }) {
  let seed = 4242; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, R = F.rod, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), stuff = own => (n, o) => material(n, { ...o, contact, own });
  /* ---------- Спичка ---------- */
  const mine = () => ({ rod: { value: new T.Vector4() }, tail: { value: V() }, rodWay: { value: V(1, 0, 0) } }), live = mine(), rodB = builder(group, 'svecha', stuff(live)), trayB = builder(group, 'svecha', stuff(null)); let home = null, sticks = [], tray = [], slide = V(), rest = true, stale = false;
  const frame = (a, f) => new T.Matrix4().makeBasis(V(sin(a) * cos(f), sin(f), -cos(a) * cos(f)), V(-sin(a) * sin(f), cos(f), cos(a) * sin(f)), V(cos(a), 0, sin(a))); // вдоль спички, вверх, вбок
  const place = (list, own, q, still) => { for (const m of list) { if (still) m.matrix.identity(); else m.matrix.makeTranslation(q.x - X, q.y, -(q.z - Z)).multiply(frame(q.a, q.f ?? 0)).multiply(home.back); m.matrixWorldNeedsUpdate = true; } own.tail.value.set(q.x - X, q.y, -(q.z - Z)); own.rodWay.value.set(sin(q.a) * cos(q.f ?? 0), sin(q.f ?? 0), -cos(q.a) * cos(q.f ?? 0)); };
  const built = () => {
    const fix = m => { m.matrixAutoUpdate = false; return m; }; sticks = rodB.finish().map(fix); tray = trayB.finish().map(fix); const { m } = home, tail = V(m.x - cos(m.a) * m.length / 2, .1, -m.z + sin(m.a) * m.length / 2), way = V(cos(m.a), 0, -sin(m.a)), a = Math.atan2(way.x, -way.z); home.back = frame(a, 0).transpose().multiply(new T.Matrix4().makeTranslation(-tail.x, -tail.y, -tail.z)); Object.assign(home, { x: tail.x + X, z: Z - tail.z, a });
    for (const o of sticks) { const { position: p, tint, uv } = o.geometry.attributes; for (let i = 0; i < p.count; i++) { uv.setXY(i, p.getX(i) + p.getY(i) * .41, p.getZ(i) + p.getY(i) * .91); if (abs(tint.getW(i) - 21) < .1) tint.setW(i, 21 + .4 * min(1, max(0, ((p.getX(i) - tail.x) * way.x + (p.getZ(i) - tail.z) * way.z) / LEN))); } }
    for (const o of old) o.meshes = sticks.map(s => { const m = fix(new T.Mesh(s.geometry, material('svecha', { contact, own: o.own }))); m.castShadow = true; m.visible = false; group.add(m); return m; });
  };
  const old = [0, 1, 2].map(() => ({ own: mine(), meshes: [] }));
  /* ---------- Пламя ---------- */
  const flameOf = own => { const { at, finish } = builder(group, 'svecha', stuff(own)), b = at(), f = new T.LatheGeometry(new T.SplineCurve([[0, 0], [.2, .1], [.31, .36], [.29, .7], [.18, 1.15], [.07, 1.6], [0, 1.9]].map(q => new T.Vector2(...q))).getPoints(40).map(q => new T.Vector2(max(0, q.x), q.y)), 20); b.add(f, '#ff8a24', 'flame', 0, 0, 0, 0, 0, 0, null, 2.5); b.add(f.clone().scale(.6, .66, .6), '#fff0b8', 'flame', 0, .07, 0, 0, 0, 0, null, 3); return finish(); };
  const torch = { glow: { value: 1 }, lively: { value: 1 }, gust: { value: new T.Vector4(0, 0, 0, 0) }, seat: { value: V() } }, tongue = flameOf(torch), wick = { glow: { value: 0 } }, coal = (() => { const { at, finish } = builder(group, 'svecha', stuff(wick)); at().add(new T.SphereGeometry(.085, 10, 8), '#ff4a12', 'flame', FLAME.x + .1, 4.93, -FLAME.z, 0, 0, 0, null, 3); return finish(); })();
  /* ---------- Искры и дым: одна пачка листочков ---------- */
  const dots = Array.from({ length: DOTS }, () => ({ age: 1, life: 0 })), quad = new T.InstancedBufferGeometry(), at = new Float32Array(DOTS * 3), go = new Float32Array(DOTS * 3), look = new Float32Array(DOTS * 4), hue = new Float32Array(DOTS * 3); quad.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); quad.setIndex([0, 1, 2, 0, 2, 3]); const sheets = Object.entries({ at: [at, 3], go: [go, 3], look: [look, 4], hue: [hue, 3] }).map(([k, [list, n]]) => { const a = new T.InstancedBufferAttribute(list, n); a.setUsage(T.DynamicDrawUsage); quad.setAttribute(k, a); return a; }); quad.instanceCount = 1; at[1] = -50;
  const haze = new T.Mesh(quad, new T.ShaderMaterial({ uniforms: { grain: all.grain }, transparent: true, depthWrite: false, premultipliedAlpha: true, side: T.DoubleSide,
    vertexShader: `attribute vec3 at, go, hue; attribute vec4 look; varying vec2 uv_; varying vec4 look_; varying vec3 hue_; void main() { uv_ = position.xy; look_ = look; hue_ = hue; vec4 v = modelViewMatrix * vec4(at, 1.); vec2 a = vec2(0., 1.); float l = 1.;
      if (look.z < .5) { vec3 w = mat3(modelViewMatrix) * go * .022; l = length(w.xy) / look.x; a = l > .01 ? normalize(w.xy) : a; l = 1. + min(l, 14.); } else { float c = look.w * 6.28; a = vec2(cos(c), sin(c)); }
      v.xy += (vec2(a.y, -a.x) * position.x + a * position.y * l) * look.x; gl_Position = projectionMatrix * v; }`,
    fragmentShader: `uniform sampler2D grain; varying vec2 uv_; varying vec4 look_; varying vec3 hue_; void main() { float r = dot(uv_, uv_); vec4 c; if (look_.z < .5) c = vec4(hue_ * exp(-r * 3.2) * smoothstep(1., .6, r) * look_.y, 0.);
      else { float q = texture2D(grain, uv_ * .021 + look_.w).x * .6 + texture2D(grain, uv_ * .049 - look_.w).x * .4; float a = look_.y * smoothstep(1., .1, r + (q - .5) * 1.1); c = vec4(hue_ * a, a); }
      c.rgb = c.rgb * (1.22 + .26 * c.rgb) / (1. + .62 * c.rgb + .095 * c.rgb * c.rgb); gl_FragColor = c; #include <colorspace_fragment>
    }`.replace(' #include', '\n#include') })); haze.frustumCulled = false; haze.renderOrder = 5; group.add(haze);
  let turn = 0; const born = o => { dots[turn = (turn + 1) % DOTS] = { age: 0, ...o }; }, owed = { rub: 0, hot: 0, wick: 0, burn: 0 }, due = (k, n) => { owed[k] = min(9, owed[k] + n); const c = owed[k] | 0; owed[k] -= c; return c; };
  const spark = (x, y, z, vx, vy, vz, big = 1) => born({ x, y, z, vx, vy, vz, life: .25 + .55 * rnd() * big, size: (.014 + .02 * rnd()) * (.7 + .3 * big), heat: 1 + 1.6 * rnd() }), smoke = (x, y, z, s, a, up = 1, life = 2.4) => born({ smoke: 1, x, y, z, vx: (rnd() - .5) * .25, vy: up * (.7 + .5 * rnd()), vz: (rnd() - .5) * .25, life: life * (.7 + .6 * rnd()), size: s, alpha: a, id: rnd() });
  /* ---------- Мягкий свет без свечи ---------- */
  const { ny, cell, top } = { ...VOLUME, top: NIGHT.top }, A = NIGHT.nx, C = NIGHT.nz, size = A * ny * 3 * C * 4, data = new Uint8Array(size).fill(128); for (let i = 3; i < size; i += 4) data[i] = 30; const dark = new T.Data3DTexture(data, A, ny * 3, C); dark.minFilter = dark.magFilter = T.LinearFilter; dark.needsUpdate = true; all.dark_ = { value: dark };
  const done = key => fetch(new URL('./komnaty-temno.bin', import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(a => { if (a.byteLength !== size + 32) throw new Error('размер не тот'); if (new TextDecoder().decode(new Uint8Array(a, 0, 32)).trim() !== key) console.warn('комнаты: вещи сдвинули, а свет без свечи старый. DARK=1 node Games/vdvoem/tools/komnaty-svet.mjs'); data.set(new Uint8Array(a, 32)); dark.needsUpdate = true; }).catch(e => console.error('комнаты: свет без свечи не загрузился', e.message));
  const shade = (x, y, z) => { const i = min(A - 1, max(0, (x - X - VOLUME.x0) / cell - NIGHT.i0 | 0)), j = min(ny - 1, max(0, y / cell | 0)), k = min(C - 1, max(0, (z - Z - VOLUME.z0) / cell - NIGHT.k0 | 0)), out = []; for (let h = 0; h < 3; h++) { const q = ((k * ny * 3 + h * ny + j) * A + i) * 4; out.push([(data[q + 3] / 255) ** 2 * top, ...[0, 1, 2].map(c => data[q + c] / 127.5 - 1)]); } return out; };

  const P = V(), now = { change: false, lit: false, level: 1, front: 99 }, flick = t => .5 * sin(t * 23) * sin(t * 7.1 + 1) + .3 * sin(t * 41 + 2) + .2 * sin(t * 11.7); let was = { on: 1, lit: 0, key: '' }, wind = V();
  const candleAt = (x, y, z) => now.change ? F.candle * soft(now.front + 1, now.front - 5, hypot(x - X - FLAME.x, y - FLAME.y, z - Z - FLAME.z)) : 1;
  function step(time, dt, burn, warm, seen) {
    const on = F.candle, wave = F.wave ?? 1; now.change = on < 1 || wave < 1; now.front = wave < 1 ? 2 + wave * 34 : 99; all.change.value.set(now.change ? 1 : 0, on, now.front); all.burn.value = burn * on; all.glow.value = burn;
    const p = F.puff, lean = p ? 1.7 * (p.k ?? 1) * min(1, p.t / .07) * exp(-p.t * 2.2) : 0; if (on === 1 && lean < .004) all.gust.value.set(0, 0, 1, 1); else all.gust.value.set((p?.x ?? 0) * lean, -(p?.z ?? 0) * lean, on ** .45, on ** .8 * (1 - .35 * min(1, lean)));
    const e = F.ember ?? 0; for (const m of coal) m.visible = warm || e > 0 && on < .4; wick.glow.value = e * (.75 + .25 * sin(time * 2.3) * sin(time * 5.1));
    // Спичка: в покое ровно там, где её собрали
    const box = (F.box ?? .33) - .33; rest = R.on && !(R.burn > 0) && !R.held && !R.f && hypot(R.x - home.x, R.z - home.z) < .02 && abs(R.y - .1) < .006 && abs(sin((R.a - home.a) / 2)) < .004; for (const m of sticks) m.visible = warm || R.on; place(sticks, live, R, rest); live.rod.value.set(R.burn, rest ? 0 : 1, max(R.lit, .75 * soft(.35, 1, R.hot ?? 0) * (R.burn > 0 ? 1 : 0)), 0);
    for (const m of tray) { if (abs(box) < .003) m.matrix.identity(); else m.matrix.makeTranslation(slide.x * box * 4, 0, slide.z * box * 4); m.matrixWorldNeedsUpdate = true; }
    old.forEach((o, i) => { const q = F.old?.[F.old.length - 1 - i]; for (const m of o.meshes) m.visible = warm || !!q; if (!q) return; place(o.meshes, o.own, q, false); o.own.rod.value.set(q.burn, 1, exp(-q.t * .7), soft(18, 24.5, q.t)); });
    // Огонь на границе угля. Пламя тянется вверх и отстаёт на бегу
    const h = R.on ? R.lit * min(1, max(0, (LEN - R.burn) / .5)) : 0, cf = cos(R.f), dx = sin(R.a) * cf, dy = sin(R.f), dz = -cos(R.a) * cf, L = LEN - R.burn + .1, f = flick(time), flare = R.flare ?? 0; P.set(R.x - X + dx * L, R.y + dy * L + .03, -(R.z - Z) + dz * L);
    const k = 1 - exp(-dt * 9), sp = hypot(R.vx, R.vz), cap = sp > 9 ? 9 / sp : 1; wind.x += (-R.vx * cap * .12 - wind.x) * k; wind.z += (R.vz * cap * .12 - wind.z) * k; now.lit = h > .003; for (const m of tongue) { m.visible = warm || now.lit; m.position.copy(P); } torch.seat.value.copy(P);
    const tall = (.7 + .07 * f) * (1 + .75 * flare), W = hypot(wind.x, wind.z); torch.gust.value.set(wind.x + .07 * sin(time * 9.1), wind.z + .06 * sin(time * 7.7 + 2), sqrt(h) * (.82 + .7 * flare), h * tall * (1 - .22 * min(1, W))); torch.glow.value = 1 + .1 * f + .5 * flare;
    all.spark.value.set(P.x + wind.x * .35 + .05 * sin(time * 17) * (1 + flare), P.y + 1.1 * h * tall * .62 + .05 * f, P.z + wind.z * .35 + .05 * sin(time * 13.3 + 1), now.lit ? OGON.power * h * (1 + 1.5 * flare) * (.93 + .09 * f) : 0); all.sparkTint.value.set(...OGON.warm.map((v, i) => v + (OGON.white[i] - v) * min(1, flare)));
    if (dt > 0) { // искры от тёрки, вспышка, дым
      const q = R.rub; if (q) { const n = due('rub', dt * min(260, 26 * abs(q.v)) * (.4 + .6 * (R.hot ?? 0))), tx = R.vx / (sp || 1), tz = -R.vz / (sp || 1); for (let i = 0; i < n; i++) { const s = 1.5 + 3.5 * rnd(), w = (rnd() - .3) * abs(q.v) * .7; spark(q.x - X, q.y + (rnd() - .5) * .2, -(q.z - Z), q.nx * s + tx * w + (rnd() - .5) * 2, 1 + 3.6 * rnd(), -q.nz * s + tz * w + (rnd() - .5) * 2, 1); } }
      if (now.lit && !was.lit) for (let i = 0; i < 46; i++) { const a = rnd() * PI * 2, s = 1.5 + 4 * rnd(); spark(P.x, P.y, P.z, cos(a) * s, 1 + 4 * rnd(), sin(a) * s, 1.3); } if (flare > .15) for (let i = due('burn', dt * 26 * flare); i > 0; i--) smoke(P.x + (rnd() - .5) * .5, P.y + .5 + .5 * rnd(), P.z + (rnd() - .5) * .5, .13, .085, .7 + 1.3 * rnd(), 1.7);
      if (now.lit && flare < .1) { for (let i = due('burn', dt * 2.2); i > 0; i--) spark(P.x, P.y + .3, P.z, wind.x * 2 + (rnd() - .5), 1.2 + 1.5 * rnd(), wind.z * 2 + (rnd() - .5), 1.6); } if ((R.hot ?? 0) > .15 && !now.lit && R.burn === 0) for (let i = due('hot', dt * 16 * R.hot); i > 0; i--) smoke(P.x, P.y + .1, P.z, .07, .16 * R.hot, .9, 1.3);
      for (const o of F.old ?? []) if (o.t < 3) { const l = LEN - o.burn; for (let i = due('hot', dt * 12 * (1 - o.t / 3)); i > 0; i--) smoke(o.x - X + sin(o.a) * l, o.y + .1, -(o.z - Z) - cos(o.a) * l, .07, .22, 1, 2.2); }
      if (on < .5 && e > .02) for (let i = due('wick', dt * (3.5 + 20 * soft(.9, 1, e))); i > 0; i--) smoke(FLAME.x + .1, 5, -FLAME.z, .07 + .05 * soft(.9, 1, e), .1 + .2 * e, 1.15, 2.6);
      was.lit = now.lit;
    }
    let n = 0; const S = all.spark.value; for (const d of dots) { if (d.age >= d.life) continue; d.age += dt; const u = min(1, d.age / d.life); d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; const o = n * 3, w = n * 4;
      if (d.smoke) { d.vx += (.5 * sin(d.y * 1.7 + time * 1.3 + d.id * 3) - d.vx) * dt * 1.4; d.vz += (.5 * cos(d.y * 1.4 - time + d.id * 3) - d.vz) * dt * 1.4; look[w] = d.size * (1 + 5.5 * sqrt(u)); look[w + 1] = d.alpha * min(1, u * 9) * (1 - u) ** 1.4; look[w + 2] = 1; look[w + 3] = d.id; const r = (d.x - S.x) ** 2 + (d.y - S.y) ** 2 + (d.z - S.z) ** 2, m = min(.13, S.w * .006 / (r + 2)), c = on * .5 * burn; hue[o] = .1 + m + c; hue[o + 1] = .125 + m * .45 + c * .5; hue[o + 2] = .19 + m * .16 + c * .2; }
      else { d.vy -= 10 * dt; const g = exp(-dt * 1.1); d.vx *= g; d.vz *= g; if (d.y < .03 && d.vy < 0) { d.y = .03; d.vy *= -.35; d.vx *= .6; d.vz *= .6; } const q = d.heat * (1 - u) ** .7; look[w] = d.size; look[w + 1] = 1; look[w + 2] = 0; look[w + 3] = 0; hue[o] = 3.4 * q; hue[o + 1] = 1.25 * q * q; hue[o + 2] = .3 * q * q * q; }
      at[o] = d.x; at[o + 1] = d.y; at[o + 2] = d.z; go[o] = d.vx; go[o + 1] = d.vy; go[o + 2] = d.vz; n++; }
    if (!n) at[1] = -50; quad.instanceCount = max(1, n); haze.visible = warm || n > 0; if (n || warm) for (const a of sheets) a.needsUpdate = true;
    // Круговые карты: у спички каждый кадр, у свечи только когда рядом с ней сдвинулась спичка или лоток
    const key = `${rest} ${abs(box) < .003 ? 0 : box.toFixed(2)}`; if (key !== was.key) { if (was.key) stale = true; was.key = key; } if (stale && on > 0) { stale = false; cubeOf('candle', { x: FLAME.x, y: FLAME.y, z: -FLAME.z }, rest ? [...sticks, ...tray] : tray); } if (now.lit && seen) cubeOf('fire', S, tray);
  }
  return { done, step, built, now, shade, candleAt, still: () => [...sticks, ...tray],
    // Кисти для вещей из общей расстановки: целая спичка и лоток верхнего коробка ездят отдельно
    rodAt: m => { home = { m }; return rodB.at(m.x, 0, -m.z, m.a); }, trayAt: m => { slide.set(cos(m.a), 0, -sin(m.a)); return trayB.at(m.x, m.y, -m.z, m.a); } };
}
