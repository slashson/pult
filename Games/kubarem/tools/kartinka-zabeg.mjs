// Картинка на целом забеге без браузера: видеокарта понарошку, остальной код настоящий. Ловит ошибки секунд за десять, но не видит ни цвета, ни шейдеров
//   node Games/kubarem/tools/kartinka-zabeg.mjs [сколько людей]
import path from 'node:path'; import { pathToFileURL } from 'node:url'; const pub = path.join(import.meta.dirname, '../public'), get = f => import(pathToFileURL(path.join(pub, f)).href);
const G = { VERSION: 7938, SHADING_LANGUAGE_VERSION: 35724, RENDERER: 7937, VENDOR: 7936, MAX_TEXTURE_IMAGE_UNITS: 34930, SCISSOR_BOX: 3088, VIEWPORT: 2978, LINK_STATUS: 35714, COMPILE_STATUS: 35713, ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35721, FRAMEBUFFER_COMPLETE: 36053 };
let drawn = 0; const canvas = { width: 1920, height: 1080, style: {}, addEventListener() {}, removeEventListener() {}, setAttribute() {}, getContext(kind) { return kind === '2d' ? flat(this) : gl; } };
const gl = new Proxy({ constructor: { name: 'WebGL2RenderingContext' }, canvas, drawingBufferWidth: 1920, drawingBufferHeight: 1080 }, { get(o, k) {
  if (k in o) return o[k]; if (k in G) return G[k]; if (typeof k === 'symbol') return undefined; if (/^[A-Z0-9_]+$/.test(k)) return o[k] = 1e6 + [...k].reduce((s, c) => (s * 31 + c.charCodeAt()) % 9e8, 7);
  return o[k] = (...a) => {
    if (k === 'getParameter') return a[0] === G.VERSION ? 'WebGL 2.0' : a[0] === G.SHADING_LANGUAGE_VERSION ? 'WebGL GLSL ES 3.00' : a[0] === G.SCISSOR_BOX || a[0] === G.VIEWPORT ? [0, 0, 1920, 1080] : a[0] === G.RENDERER || a[0] === G.VENDOR ? 'понарошку' : 16;
    if (k === 'getShaderPrecisionFormat') return { precision: 23, rangeMin: 127, rangeMax: 127 }; if (k === 'getContextAttributes') return { alpha: false, stencil: true, antialias: true }; if (k === 'getExtension') return null; if (k === 'getSupportedExtensions') return [];
    if (k === 'getProgramParameter') return a[1] === G.LINK_STATUS ? true : 0; if (k === 'getShaderParameter') return true; if (/InfoLog$/.test(k)) return ''; if (k === 'checkFramebufferStatus') return G.FRAMEBUFFER_COMPLETE; if (/^create/.test(k)) return {}; if (/^draw/.test(k)) drawn++; if (k === 'getError') return 0; if (k === 'isContextLost') return false; return undefined;
  };
} });
const flat = c => new Proxy({ canvas: c }, { get: (o, k) => k in o ? o[k] : k === 'measureText' ? s => ({ width: s.length * 60 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : k === 'getImageData' ? () => ({ data: new Uint8ClampedArray(4) }) : () => {}, set: (o, k, v) => { o[k] = v; return true; } });
const node = () => { const n = { style: { setProperty() {} }, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, children: [], append(...x) { n.children.push(...x); }, prepend() {}, remove() {}, replaceChildren() {}, setAttribute() {}, querySelector: () => node(), addEventListener() {}, getBoundingClientRect: () => ({ width: 120, height: 40 }), offsetWidth: 120, offsetHeight: 40, animate() {}, insertAdjacentHTML() {} }; return n; };
Object.assign(globalThis, { innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 2, self: globalThis, document: { createElement: k => k === 'canvas' ? { ...canvas } : node(), createElementNS: k => ({ ...canvas }), fonts: { load: () => Promise.resolve() } } });
globalThis.WebGL2RenderingContext = class {};
const errs = []; for (const k of ['error', 'warn']) { const was = console[k]; console[k] = (...a) => { const s = a.join(' ').slice(0, 200); if (!/extension not supported/.test(s) && !errs.includes(s)) { errs.push(s); was('в консоли:', s); } }; }
const { Race } = await get('race.js'), { View } = await get('view.js'), { Hud } = await get('hud.js'); 
for (const MEN of process.argv[2] ? [Number(process.argv[2])] : [1, 4]) {
  const ids = ['a', 'b', 'c', 'd'].slice(0, MEN); let time = 0, n = 0, js = 0, seen = {}, most = 0, tri = 0, calls = 0, view; let seed = 7; const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const race = new Race(ids, { random, aspect: 16 / 9, say: (what, o, v) => { seen[what] = (seen[what] ?? 0) + 1; if (o && what !== 'press') view.say(what, o, v); } }), { heroes, course, cam, cups, world, m } = race; view = new View(canvas, course, {}); const hud = new Hud(node()); const men = heroes.slice(0, MEN); men.forEach((o, i) => { o.man = false; view.seat(i, { man: i, number: i + 1, color: ['#ff9a3d', '#4fd8e8', '#8273ff', '#f8495d'][i] }); });
  while (world.t < 110 && !(n > 300 && men.every(o => o.done !== null))) {
    time += 1 / 60; n++; ids.forEach((id, i) => { const s = race.seat(id); s.jumps = Math.max(s.jumps, m.now > 3 ? 2 : 0); const quiet = MEN > 1 && i === 3 && world.t > 12 && world.t < 30; men[i].man = quiet; race.hear(id, { v: [0, 0], n: 0, b: 1, t: quiet && world.t > 20 ? 0 : 1 }); }); race.step(1 / 60, 16 / 9);
    const s = performance.now(); view.draw({ dt: 1 / 60, time, w: world, heroes, cam, cups: men.map(o => ({ seat: o.seat, ...cups.at(o.seat, cam) })).filter(c => c.x !== undefined) });
    hud.draw({ men: men.map((o, i) => { const q = cam.at(o.x, o.y, o.z); return { seat: o.seat, name: 'Лера', number: i + 1, color: '#ff9a3d', place: i + 1, part: .5, x: q.x, y: q.row, size: q.size, show: true, tip: world.t < 5 ? 'Бегите' : null }; }), bots: [.1, .2], big: 'Разминка', small: '', t: world.t });
    const d = performance.now() - s; if (n > 60) { js += d; most = Math.max(most, d); } if (n % 30 === 0) { calls = Math.max(calls, view.renderer.info.render.calls); tri = Math.max(tri, view.renderer.info.render.triangles); if (cups.at(men.at(-1).seat, cam)?.x !== undefined) seen['стаканчик'] = (seen['стаканчик'] ?? 0) + 1; }
    for (const c of view.cast) { const p = c.view.root.position; if (![p.x, p.y, p.z].every(Number.isFinite)) { console.log('НЕ ТАК: герой без места', c.i, p); process.exit(1); } }
  }
  console.log(`Людей ${MEN}: ${n} кадров, мир ${world.t.toFixed(0)} с, код картинки ${(js / (n - 60)).toFixed(2)} мс на кадр, худший ${most.toFixed(1)}, вызовов до ${calls}, треугольников до ${(tri / 1000).toFixed(0)} тыс. События:`, Object.entries(seen).map(([k, v]) => `${k} ${v}`).join(', '));
}
console.log(errs.length ? 'НЕ ТАК: ошибки в консоли' : 'Верно: картинка прошла весь забег без ошибок'); process.exitCode = errs.length ? 1 : 0;
