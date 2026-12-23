// Кадр: небо, слои с параллаксом, земля, живое, сон и пробуждение, обработка. Что где растёт, решает мир (world-*.js), предметы и героев рисуют их файлы.
import { createGL, loadArt, Batch } from './gl.js';
import { SPRITE_VS, SPRITE_FS, SOLID_VS, SOLID_FS, MASK_FS, SKY_FS, AIR_FS, WAKE_FS, BLUR_FS } from './gl-shaders.js';
import { createPost } from './gl-post.js';
import { layout } from './scene-build.js';

const CELL = 16, REACH = 640, HALF = 540;   // точка карты пробуждения в единицах, как далеко растекается цвет от следа, половина обычной высоты вида
export async function createScene(canvas, { calm = false, quality = 1 } = {}) {
  const G = createGL(canvas), { gl } = G, post = createPost(G), noise = G.image(grain(), {});
  const P = { sprite: G.program(SPRITE_VS, SPRITE_FS, 'вещи'), solid: G.program(SOLID_VS, SOLID_FS, 'земля'), mask: G.program(SOLID_VS, MASK_FS, 'маска'), sky: G.program(null, SKY_FS, 'небо'), air: G.program(null, AIR_FS, 'воздух'), wake: G.program(null, WAKE_FS, 'пробуждение'), blur: G.program(null, BLUR_FS, 'размытие') };
  let art = null, world = null, map = null, brush = null, stage = null, wake = [], solid = null, left = 0, stamps = [], lights = [], loaded = '', clock = 0;
  const scene = { G, calm, quality, lights, get art() { return art; }, get world() { return world; } };

  scene.load = async w => {
    const key = w.atlas.join(); if (key !== loaded) { const next = await loadArt(G, w.atlas); art?.free(); art = next; loaded = key; brush?.free(); brush = new Batch(G, art, { max: 60000 }); }
    world = w;
  };
  scene.level = level => {
    map?.free(); const b = level.bounds, pad = 1200; map = layout(G, art, world, level); map.level = level; map.ref = level.start.y - 200;
    map.rect = [b.x0 - pad, b.y0 - pad, b.x1 - b.x0 + pad * 2, b.y1 - b.y0 + pad * 2]; const w = Math.min(4096, Math.ceil(map.rect[2] / CELL)), h = Math.min(2048, Math.ceil(map.rect[3] / CELL));
    for (const t of wake) t.free(); solid?.free(); wake = [G.target(w, h), G.target(w, h)]; stamps = []; left = 0;
    // Где твёрдое: маска, размытая широко. По ней темнеет толща и пещеры
    const a = G.target(w, h), c = G.target(w, h); G.blend(null); G.into(a, [0, 0, 0, 0]); const view = [map.rect[0] + map.rect[2] / 2, map.rect[1] + map.rect[3] / 2, map.rect[2] / 2, -map.rect[3] / 2]; G.use(P.mask, { uView: view, uCam: view }); map.fills.forEach(f => f.draw());
    G.into(c); G.full(P.blur, { t: a, px: [1.05 / w, 0] }); G.into(a); G.full(P.blur, { t: c, px: [0, 1.05 / h] }); solid = a; c.free();
  };
  // Разбудить круг мира. power: насколько дальше обычного побежит цвет (1 как от шага, 3 на весь экран)
  scene.wake = (x, y, r = 60, power = 1) => { if (stamps.length < 24) stamps.push([x, y, r, power]); const far = r + (power - .35) * REACH; for (const l of map?.lights ?? []) if (l.at === undefined) { const d = Math.hypot(l.x - x, l.y - y); if (d < far) l.at = clock + d / 820; } }; // лампы мира зажигаются, когда до них дошёл цвет
  scene.asleep = () => { for (const t of wake) G.into(t, [0, 0, 0, 0]); for (const l of map?.lights ?? []) l.at = undefined; };
  scene.light = (x, y, r, color, power = 1) => { lights.push({ x, y, r, color, power }); };

  function spread(dt) {
    left = Math.min(left + dt, .06); const [x0, y0, W, H] = map.rect;
    while (left >= 1 / 60) {
      left -= 1 / 60; const [from, to] = wake, u = new Float32Array(96); stamps.forEach(([x, y, r, p], i) => u.set([x - x0, y - y0, r, p], i * 4));
      G.blend(null); G.into(to); G.full(P.wake, { t: from, uNoise: noise, px: [1 / from.w, 1 / from.h], uSize: [W, H], uFall: CELL / REACH, uDt: 1 / 60, uCount: stamps.length, uStamp: u }); stamps = []; wake.reverse();
    }
  }

  // cam: { x, y, h }. draw: { behind(b), actors(b), front(b), fx(b) } получают кисть. heroes: [{ x, y, vx }]
  scene.frame = ({ cam, time, dt, beat = 0, heroes = [], fx = {}, draw = {} }) => {
    const k = Math.min(devicePixelRatio || 1, 2), W = Math.max(1, Math.round(innerWidth * k)), H = Math.max(1, Math.round(innerHeight * k)); if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const w = Math.max(2, Math.round(W * scene.quality)), h = Math.max(2, Math.round(H * scene.quality)), aspect = W / H; post.size(w, h); if (!map) { G.into(null, [.02, .02, .05, 1]); return; }
    clock += dt; spread(dt); const L = world.look, shake = fx.shake ?? [0, 0, 0], hh = cam.h / 2 * (1 - (fx.zoom ?? 0)), view = [cam.x + shake[0], cam.y + shake[1], hh * aspect, hh], pulse = Math.max(0, 1 - (beat % 1) * 2.2) ** 2;
    lights.length = 0; for (const l of map.lights) if (Math.abs(l.x - view[0]) < view[2] + l.r && Math.abs(l.y - view[1]) < view[3] + l.r) { const k = l.always ? 1 : l.at === undefined ? 0 : Math.max(0, Math.min(1, (clock - l.at) * 2)); if (k > 0) lights.push(k < 1 ? { ...l, power: l.power * k * (1.6 - .6 * k) } : l); }
    draw.light?.(scene.light); const lamps = lights.map(l => ({ ...l, far: Math.hypot(l.x - view[0], l.y - view[1]) / l.r - l.power })).sort((a, b) => a.far - b.far).slice(0, 16), uL = new Float32Array(64), uLC = new Float32Array(48); lamps.forEach((l, i) => { uL.set([l.x, l.y, l.r, l.power], i * 4); uLC.set(l.color, i * 3); });
    const hero = new Float32Array(8); heroes.slice(0, 2).forEach((q, i) => hero.set([q.x, q.y, q.vx ?? 0, 1], i * 4)); if (heroes.length < 2) hero.set([-1e6, 0, 0, 0], 4);
    const base = { uCam: view, uWorld: map.rect, uWake: wake[0], uSolid: solid, uNoise: noise, uTime: time, uBeat: pulse, uWind: L.wind ?? 1, uAspect: aspect, uRef: map.ref, uSleepA: L.sleep[0], uSleepB: L.sleep[1], uSleepC: L.sleep[2], uEdge: L.edge, uHero: hero, uN: lamps.length, uL, uLC };
    const sprite = { ...base, uColor: art.color, uNormal: art.normal };
    const paint = (batch, o, from, count) => { G.use(P.sprite, { ...sprite, uView: o.view ?? view, uPlay: o.play ?? 1, uFog: o.fog ?? [0, 0, 0, 0], uFogS: o.fogS ?? o.fog ?? [0, 0, 0, 0], uFogLow: o.fogLow ?? 0, uLit: o.lit ?? 1, uShade: o.shade ?? 1, uTone: o.tone ?? [1, 1, 1], uNear: o.f > 1 ? 1 : 0 }); G.blend('over'); batch.draw(from, count); };
    const air = (a, par) => { G.blend('over'); G.full(P.air, { ...base, uMist: a.mist, uMistS: a.mistS ?? a.mist, uRays: a.rays ?? [0, 0, 0, 0], uSun: L.sky.sun, uPar: par, uLow: a.low ?? .1 }); };
    const layer = l => {
      if (l.kind !== 'play') { const z = 1 + (hh / HALF - 1) * Math.min(1, l.f + .1), v = [view[0] * l.f, l.f > 1 ? Math.max(-70, Math.min(70, (view[1] - map.ref) * .12)) : (view[1] - map.ref) * l.fy, HALF * z * aspect, HALF * z]; /* ближний план держится у края экрана, на какой бы высоте ни бежали */ const [from, count] = l.range(v); if (count) paint(l.batch, { ...l, view: v, play: 0, lit: 0, shade: 0 }, from, count); }
      else { const [from, count] = l.range(view); if (count) paint(l.batch, l, from, count); }
      if (l.air) air(l.air, l.f);
    };
    const live = (fn, o = {}) => { if (!fn) return; brush.clear(); fn(brush); if (brush.i) paint(brush, o); };

    G.into(post.scene); G.blend(null); const S = L.sky; G.full(P.sky, { ...base, uTop: S.top, uMid: S.mid, uLow: S.low, uSunC: S.sunColor, uSun: S.sun, uCloud: S.cloud, uTopS: S.topS, uMidS: S.midS, uLowS: S.lowS, uCloudS: S.cloudS, uMoon: S.moon, uClouds: S.clouds ?? 1, uStars: S.stars ?? 1 });
    for (const l of map.far) layer(l);
    layer(map.back); live(draw.behind);
    G.blend(null); for (const f of map.fills) { const t = art.tiles.get(f.tile); G.use(P.solid, { ...base, uView: view, uTile: t.color, uTileN: t.normal, uSize: [t.w, t.h], uDeep: f.deep, uTone: f.tone ?? [1, 1, 1] }); f.draw(); }
    layer(map.edge); layer(map.mid); live(draw.actors, { shade: .25 }); layer(map.front); live(draw.fx, { shade: 0 });
    for (const l of map.near) layer(l); if (L.air) air(L.air, 1);
    post.render(noise, { ...L.grade, time, punch: fx.punch, flash: fx.flash, flashColor: fx.flashColor, speed: calm ? undefined : fx.speed, fade: fx.fade, waves: calm ? [] : (fx.waves ?? []).map(q => [(q.x - view[0]) / view[2] * .5 + .5, .5 - (q.y - view[1]) / view[3] * .5, q.r / view[3] * .5, q.power]) });
    scene.view = view;
  };
  // Место мира на экране, в долях
  scene.where = (x, y) => scene.view ? [(x - scene.view[0]) / scene.view[2] * .5 + .5, (y - scene.view[1]) / scene.view[3] * .5 + .5] : [.5, .5];
  return scene;
}

// Мягкий бесшовный шум 256×256: облака, туман, рваный край краски
function grain() {
  const n = 256, d = new ImageData(n, n), layer = (cells, seed) => { const g = Array.from({ length: cells * cells }, (_, i) => { const x = Math.sin((i + 1) * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); }); return (x, y) => { const u = x / n * cells, v = y / n * cells, i = Math.floor(u), j = Math.floor(v), s = t => t * t * (3 - 2 * t), a = s(u - i), b = s(v - j), at = (p, q) => g[(q % cells) * cells + p % cells]; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; }; };
  const L = [[4, .4], [8, .27], [16, .16], [32, .09], [64, .05], [128, .03]].map(([c, w], i) => [layer(c, i), w]);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0; for (const [f, w] of L) s += f(x, y) * w; const o = (y * n + x) * 4, v = Math.max(0, Math.min(255, ((s - .5) * 1.7 + .5) * 255)); d.data[o] = d.data[o + 1] = d.data[o + 2] = v; d.data[o + 3] = 255; }
  const c = new OffscreenCanvas(n, n); c.getContext('2d').putImageData(d, 0, 0); return c;
}
