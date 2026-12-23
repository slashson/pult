// Кухня ночью: изумруд и медь, огонь в плите, холодный луч из холодильника. Мебель в world-kitchen-props.js,
// огонь, пар и воздух в -fire.js, живые мелочи в -live.js, твёрдое в -earth.js
import { alpha, ball, box, clamp, dice, glow, hash, lerp, lin, line, lineup, mix, putAll, rgb, shape, sheet, TAU, tint } from './world-kit.js';
import { cloud, drawMoon, drawSky, drawStars } from './world-sky.js';
import { createFire } from './world-kitchen-fire.js';
import * as live from './world-kitchen-live.js';
import { buffet, cabinet, CANDLE, clock, CLOSE, COUNTER, enamel, fridge, HUNG, KETTLE, LAMP, LANTERN, leaf, ledge, pans, pipe, sink, stove, WARM, wood } from './world-kitchen-props.js';

export { look } from './world-kitchen-earth.js';

const ROWS = [[sink, stove, clock, fridge, pans, buffet], [buffet, fridge, pans, stove, clock, sink], [pans, stove, clock, buffet, fridge, sink]]; // порядок мебели вдоль стены
const WALL = { p: .1 }, ROOM = { p: .28 }, NEAR = { p: .46 }, FLOOR = 985, TOP = 930, AIR = .4; // AIR: насколько воздух светится от огней

// На кухне ночь почти до самого утра: рассвет заметен только в последней четверти
const late = dawn => { const k = clamp((dawn - .78) / .22); return k * k * (3 - 2 * k); };
// Краска слоя: родной цвет под слабым зелёным светом, дымка, потом всё темнее и глуше. Ярким остаются огонь и то, по чему ходят
function toneAt(dawn, k) {
  const light = mix('#b9c4a8', '#ffe8d8', dawn * .8), haze = mix('#0b3a31', '#a87f78', dawn * .6), dim = lerp(.62, .92, dawn), dull = lerp(.24, .08, dawn), copperLight = mix(light, '#ffc9a0', .6), seen = new Map();
  return (hex, a = 1) => {
    let v = seen.get(hex);
    if (!v) { const [r, , b] = rgb(hex), warm = r > b + 40, p = rgb(mix(tint(hex, warm ? copperLight : light), haze, warm ? k * .55 : k)), grey = p[0] * .3 + p[1] * .59 + p[2] * .11; seen.set(hex, v = '#' + p.map(n => Math.round(lerp(n, grey, warm ? dull * .2 : dull) * dim).toString(16).padStart(2, '0')).join('')); }
    return a === 1 ? v : alpha(v, a);
  };
}
const tones = new Map();
const tone = (dawn, k) => { const d = Math.round(dawn * 20) / 20, key = d + k * 100; if (!tones.has(key)) tones.set(key, toneAt(d, k)); return tones.get(key); };

// Вещь, которая качается: нарисована один раз, в кадре только поворот
function hanging(item, seed) {
  const m = 40; let made = null;
  return (ctx, x, y, s, angle, dawn) => {
    const k = Math.min(ctx.getTransform().a, 1.5) * s, d = Math.round(dawn * 10) / 10; if (made?.k !== k || made.d !== d) { const c = sheet((item.w + m * 2) * k, (item.h + m) * k), g = c.getContext('2d'); g.setTransform(k, 0, 0, k, (item.ox ?? item.w / 2) * k + m * k, (item.oy ?? 6) * k); item.draw(g, tone(d, .16), dice(seed)); made = { c, k, d }; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(angle); ctx.drawImage(made.c, -((item.ox ?? item.w / 2) + m) * s, -(item.oy ?? 6) * s, made.c.width / k * s, made.c.height / k * s); ctx.restore();
  };
}

export function createScene({ seed, width, lift, calm }) {
  const tall = lift > 900, len = p => width * p + 2800, fire = createFire(), r = dice(seed, 41);
  WALL.pv = tall ? .26 : .1; const wallV = WALL.pv, roomV = tall ? .46 : .28, nearV = tall ? .66 : .46;
  const at = (pv, u, s) => s - lift * pv * u; // место в слое, которое на высоте u (0 дно, 1 верх уровня) стоит на экране в точке s
  const ceiling = at(roomV, 1, 128), WW = 430, WH = 600, windowX = tall ? 1330 : 1010 + hash(seed, 1) * 260, windowY = tall ? at(wallV, .52, 190) : 36;

  // мебель. В высоком уровне всё собрано вокруг плиты, выше неё шкафчики. Полок в фоне нет нигде: их не отличить от игровых
  const room = []; let end = tall ? 0 : r(-260, -60);
  if (tall) for (const [item, x] of [[clock, 170], [stove, 890], [fridge, 1740], [buffet, 2640], [pans, 3600]]) room.push({ item, x, seed: Math.floor(r(1, 1e6)) });
  else for (let i = 0; end < len(ROOM.p); i++) { const item = ROWS[Math.floor(hash(seed, 2) * ROWS.length)][i % 6]; room.push({ item, x: end + item.w / 2, seed: Math.floor(r(1, 1e6)) }); end += item.w + r(50, 170); }
  const cases = tall ? [[250, -210, 440, 430], [1610, -770, 560, 420], [300, -830, 500, 400], [2380, -300, 480, 440]].map(([x, y, w, h], i) => ({ x, y, w, h, seed: seed + i * 7 })) : [];

  // столешница ближе к нам, гирлянды, фонари, лампа
  const counter = lineup(COUNTER, len(NEAR.p), seed + 1, [70, 300], [KETTLE, CANDLE]), close = lineup(CLOSE, len(.7), seed + 2, [700, 1300]);
  const hung = []; const hang = (x, y, s, i) => { const item = HUNG[i % HUNG.length]; hung.push({ x, y, s, phase: hash(x | 0, 9) * TAU, draw: hanging(item, i + seed) }); };
  if (tall) { hang(520, at(nearV, 1, -60), .95, 0); hang(700, at(nearV, 1, -90), .8, 1); hang(1880, at(nearV, 1, -70), .9, 2); hang(230, -275, .74, 3); hang(1800, -695, .8, 0); hang(1960, -695, .7, 1); hang(180, -1155, .74, 2); hang(330, -1155, .66, 0); }
  const lamps = tall ? [{ x: 1330, y: at(nearV, 1, 250) }] : []; for (const l of lamps) l.draw = hanging(LAMP, 1);
  const lanterns = tall ? [{ x: 300, y: -440 }, { x: 1790, y: -860 }, { x: 430, y: -1330 }] : [{ x: 1500 + r(0, 260), y: -lift * nearV - 60 }, { x: 3050 + r(0, 300), y: -lift * nearV - 90 }]; for (const l of lanterns) l.draw = hanging(LANTERN, 1);
  if (!tall) for (let x = r(260, 620), i = seed & 3; x < len(NEAR.p); i++) { const free = v => lanterns.every(l => Math.abs(l.x - v) > 230); if (free(x)) hang(x, -lift * nearV - r(30, 130), r(.76, .92), i); const pal = x + r(150, 190); if (r() > .45 && free(pal)) hang(pal, -lift * nearV - r(90, 190), r(.66, .8), ++i); x += r(760, 1250); }

  // все огни кухни разом, в координатах своего слоя
  const fires = [];
  const gather = (list, p, pv, y) => { for (const o of list) for (const l of o.item.lights ?? []) fires.push({ ...l, x: o.x + l.x, y: y + l.y, p, pv }); };
  gather(room, ROOM.p, roomV, FLOOR); gather(counter, NEAR.p, nearV, TOP);
  for (const l of lamps) fires.push({ x: l.x, y: l.y + 130, r: 780, color: WARM, power: .8, p: NEAR.p, pv: nearV });
  for (const l of lanterns) fires.push({ x: l.x, y: l.y + 236, r: 440, color: WARM, power: .46, shake: 1, p: NEAR.p, pv: nearV });
  fires.push({ x: windowX + WW / 2, y: windowY + 260, r: 620, color: [.50, .66, 1], power: .34, p: WALL.p, pv: wallV });
  function visible(cam, t) {
    const out = []; for (const f of fires) {
      const x = f.x - cam.x * f.p, y = f.y - (cam.y - lift) * f.pv; if (x + f.r < 0 || x - f.r > cam.w || y + f.r < 0 || y - f.r > 1080) continue;
      const shake = f.shake && !calm ? 1 + f.shake * (.07 * Math.sin(t * 7.3 + f.x) + .05 * Math.sin(t * 12.7 + f.x * 2) + .05 * Math.sin(t * 3.1)) : 1, l = { x, y, r: f.r, color: f.color, power: f.power * shake }; if (f.dir !== undefined) { l.dir = f.dir; l.spread = f.spread; } out.push(l);
    }
    const far = l => Math.max(0, -l.x, l.x - cam.w) + Math.max(0, -l.y, l.y - 1080) - l.power * 200; return out.sort((a, b) => far(a) - far(b));
  }

  const span = { burner: 200, hearth: 200, steam: 300, curl: 300, candle: 60, cat: 200, clock: 260, drop: 30 }; let shown = [];
  function alive(ctx, v, list, y, k) {
    const c = tone(v.dawn, k); for (const o of list) for (const q of o.item.alive ?? []) {
      const s = o.flip ? -1 : 1, x = o.x + q.x * s, yy = y + q.y, m = span[q.kind]; if (x + m < v.x0 || x - m > v.x1 || yy + 260 < v.y0 || yy - 460 > v.y0 + v.h) continue;
      if (q.kind === 'cat') live.cat(ctx, c, x, yy, v.t, calm); else if (q.kind === 'clock') live.clock(ctx, c, x, yy, v.t, calm); else if (q.kind === 'drop') live.drop(ctx, x, yy, q.fall, v.t); else fire.put(ctx, q.kind, x, yy, q.w, q.h, q.a ?? 1, q.flip);
    }
  }

  return {
    // Огни для общей обработки, в координатах экрана: x 0..cam.w, y 0..1080, важные первыми. Луч из холодильника сюда не входит: круглым пятном он всё засветит
    lights: (cam, t) => visible(cam, t).filter(l => l.dir === undefined),
    sky(ctx, cam, t, day) {
      const dawn = late(day); shown = visible(cam, t); fire.update(t, ['air', 'steam', 'curl', 'hearth', 'burner', 'candle'], { lights: shown.map(l => ({ ...l, power: l.power * AIR })), w: cam.w, x: cam.x * ROOM.p, y: (cam.y - lift) * roomV });
      const x = windowX - cam.x * WALL.p, y = windowY - (cam.y - lift) * wallV; if (x > cam.w || x + WW < 0 || y > 1080 || y + WH < 0) return; // небо только в окне
      ctx.save(); ctx.beginPath(); ctx.rect(x - 4, y - 4, WW + 8, WH + 8); ctx.clip(); drawSky(ctx, x, y - 60, WW, WH + 100, dawn); drawStars(ctx, x, y, WW, WH, t, dawn, 34, 5); drawMoon(ctx, x + WW * .34, y + 178, 74, dawn);
      cloud(ctx, x + 300 + Math.sin(t * .03) * 60, y + 430, 330, mix('#54519c', '#ffc3bd', dawn), mix('#2a2a66', '#f29aa6', dawn));
      if (dawn < 1) { ctx.fillStyle = `rgba(7,24,44,${.62 * (1 - dawn)})`; ctx.fillRect(x - 4, y - 4, WW + 8, WH + 8); } ctx.restore(); // общее ночное небо сиреневое, здесь ему положено быть синим
    },
    layers: [
      { p: WALL.p, pv: wallV, res: .5, paint(g, a) { a.dawn = late(a.dawn); wall(g, a, tone(a.dawn, .1), { windowX, windowY, WW, WH, tall }); } },
      { p: ROOM.p, pv: roomV, res: .66, paint(g, a) {
        a.dawn = late(a.dawn); const c = tone(a.dawn, .3); for (const s of cases) if (s.x + s.w > a.x0 && s.x - s.w < a.x1) cabinet(g, c, s);
        putAll(g, room, a, FLOOR, c);
        g.fillStyle = lin(g, 0, FLOOR, 0, 1140, c('#7a4a34'), c('#2a1a1a')); g.fillRect(a.x0, FLOOR, a.x1 - a.x0, 160);
        if (tall) beams(g, c, a, ceiling);
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, 420, 0, 1060, 'rgba(6,40,34,0)', alpha(mix('#062c26', '#6a4a48', a.dawn * .55), .66)); g.fillRect(a.x0, 420, a.x1 - a.x0, 720); g.globalCompositeOperation = 'source-over';
      }, live(ctx, v) { v.dawn = late(v.dawn); alive(ctx, v, room, FLOOR, .3); ctx.save(); ctx.translate(v.x0, v.y0); fire.air(ctx, v.w, v.h, 1 - v.dawn * .5); ctx.restore(); } },
      { p: NEAR.p, pv: nearV, res: .8, paint(g, a) {
        a.dawn = late(a.dawn); const c = tone(a.dawn, .2); putAll(g, counter, a, TOP - 4, c);
        g.fillStyle = lin(g, 0, 922, 0, 962, c('#4a2c22'), c('#2a1614')); g.fillRect(a.x0, 922, a.x1 - a.x0, 40); g.fillStyle = lin(g, 0, 962, 0, 1140, c('#1c5c4a'), c('#08231e')); g.fillRect(a.x0, 962, a.x1 - a.x0, 180); g.fillStyle = lin(g, 0, 962, 0, 986, 'rgba(4,14,12,.6)', 'rgba(4,14,12,0)'); g.fillRect(a.x0, 962, a.x1 - a.x0, 24);
        g.globalCompositeOperation = 'source-atop'; g.fillStyle = lin(g, 0, 560, 0, 1080, 'rgba(5,30,26,0)', alpha(mix('#051f1b', '#5a3f40', a.dawn * .5), .62)); g.fillRect(a.x0, 560, a.x1 - a.x0, 580); g.globalCompositeOperation = 'source-over';
      }, live(ctx, v) {
        v.dawn = late(v.dawn); for (const l of lamps) if (l.x + 520 > v.x0 && l.x - 520 < v.x1 && l.y + 1040 > v.y0 && l.y - 90 < v.y0 + v.h) { line(ctx, '#2a1a1a', 7, l.x, v.y0 - 20, l.x, l.y - 50); l.draw(ctx, l.x, l.y, 1, calm ? 0 : Math.sin(v.t * .55 + l.x) * .012, v.dawn); }
        for (const o of hung) if (o.x + 160 > v.x0 && o.x - 160 < v.x1 && o.y + 560 > v.y0 && o.y < v.y0 + v.h) { if (o.y > v.y0) line(ctx, '#3a261c', 5, o.x, v.y0 - 20, o.x, o.y + 4); o.draw(ctx, o.x, o.y, o.s, calm ? 0 : Math.sin(v.t * .8 + o.phase) * .022 + Math.sin(v.t * 1.9 + o.phase) * .006, v.dawn); }
        for (const l of lanterns) if (l.x + 160 > v.x0 && l.x - 160 < v.x1 && l.y + 400 > v.y0 && l.y < v.y0 + v.h) { const q = calm ? 0 : Math.sin(v.t * .7 + l.x) * .02; if (l.y > v.y0) line(ctx, '#3a261c', 5, l.x, v.y0 - 20, l.x, l.y + 8); l.draw(ctx, l.x, l.y, 1, q, v.dawn); fire.put(ctx, 'candle', l.x - Math.sin(q) * LANTERN.flame, l.y + LANTERN.flame + 4, 40, 74); }
        alive(ctx, v, counter, TOP - 4, .2);
      } },
      { p: .7, res: .6, paint(g, a) { a.dawn = late(a.dawn); const c = tone(a.dawn, .2); g.save(); g.filter = 'blur(2px)'; putAll(g, close, a, 1100, c); g.restore(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = alpha(mix('#04211c', '#5a4040', a.dawn * .5), .74); g.fillRect(a.x0, 0, a.x1 - a.x0, 1140); g.globalCompositeOperation = 'source-over'; } },
    ],
    near: tall ? null : { p: 1.3, pv: 1.1, res: .35, paint(g, a) { // тёмные листья у верхнего края, край миски внизу
      const q = dice(seed, 31), c = hex => hex, top = -lift * 1.1; for (let x = 900; x < a.length; x += q(1700, 2700)) { if (x < a.x0 - 400 || x > a.x1 + 400) continue; for (let i = 0; i < 16; i++) leaf(g, () => '#04211c', x + (i - 8) * 32, top - 26 + Math.sin(i * 1.9) * 22 + (8 - Math.abs(i - 8)) * 6, 58, 1.2 + (i % 5) * .22, '#04211c'); }
    } },
    front(ctx, cam, t) { live.dust(ctx, cam, t, shown, seed, calm, lift); },
  };
}

// ---- стена: глазурованная чешуя, медная рейка, штукатурка с лимонными ветками, окно ----
function wall(g, a, c, { windowX, windowY, WW, WH, tall }) {
  const w = a.x1 - a.x0, seam = 330; g.fillStyle = lin(g, 0, a.top, 0, seam, c('#0a3a30'), c('#17604d')); g.fillRect(a.x0, a.top, w, seam - a.top); g.fillStyle = c('#0a2f28'); g.fillRect(a.x0, seam, w, a.bottom - seam);
  for (let j = Math.floor((a.top - 100) / 190); j * 190 < seam; j++) for (let i = Math.floor(a.x0 / 210) - 1; i * 210 < a.x1 + 210; i++) { // ветка с лимоном
    const x = i * 210 + (j & 1) * 105, y = j * 190 + 60; if (y > seam - 40) continue; g.save(); g.translate(x, y); g.rotate(hash(i, j) * .5 - .25); g.globalAlpha = .55; line(g, c('#2f8a68'), 4, 0, 52, 4, 10, -4, -46);
    for (const [u, v, s, q] of [[-24, 26, 25, -2.6], [26, 14, 25, -.5], [-22, -14, 22, -2.5], [16, -34, 20, -.9]]) leaf(g, c, u, v, s, q, '#2a8061'); g.globalAlpha = .62; ball(g, 24, -8, 0, 0); shape(g, c('#c9b44a'), 'M-20 -40 C-34 -44 -44 -60 -38 -74 C-34 -84 -18 -84 -12 -74 C-4 -62 -8 -44 -20 -40 Z'); g.restore();
  }
  // чешуя: верхние ряды лежат на нижних
  for (let y = 1120, j = 40; y > seam; y -= 38, j--) for (let i = Math.floor(a.x0 / 92) - 1; i * 92 < a.x1 + 92; i++) {
    const x = i * 92 + (j & 1) * 46, v = hash(i, j, 4); g.drawImage(scale(v > .94 ? 6 : Math.floor(v * 6.3), c), x - 3, y - 49, 98, 92);
  }
  g.fillStyle = 'rgba(3,18,15,.5)'; g.fillRect(a.x0, seam + 14, w, 26); g.fillStyle = lin(g, 0, seam - 14, 0, seam + 16, c('#0f3f34'), c('#0a2c25')); g.fillRect(a.x0, seam - 14, w, 30);
  if (tall) { g.fillStyle = lin(g, 0, a.top, 0, -372, 'rgba(6,30,24,.75)', 'rgba(6,30,24,.12)'); g.fillRect(a.x0, a.top, w, -372 - a.top); }
  // окно: арка, лунный ореол, подоконник с зеленью
  if (windowX - 900 > a.x1 || windowX + WW + 900 < a.x0) return; const x = windowX, y = windowY, arch = m => { const p = new Path2D(); p.moveTo(x - m, y + WH + m); p.lineTo(x - m, y + 200); p.bezierCurveTo(x - m, y - 60 - m, x + WW + m, y - 60 - m, x + WW + m, y + 200); p.lineTo(x + WW + m, y + WH + m); p.closePath(); return p; };
  glow(g, x + WW / 2, y + 260, 760, mix('#6f98f0', '#ffc6b8', a.dawn), lerp(.2, .34, a.dawn)); g.fillStyle = 'rgba(3,18,15,.45)'; g.save(); g.translate(10, 16); g.fill(arch(44)); g.restore(); g.fillStyle = wood(g, c, x - 40, x + WW + 40, '#a34e30'); g.fill(arch(38)); g.fillStyle = c('#6b2a20'); g.fill(arch(9)); g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.fill(arch(0)); g.restore();
  for (const q of [-7, 7]) line(g, c(q < 0 ? '#e08a55' : '#7c3420'), 11, x + WW / 2 + q, y - 4, x + WW / 2 + q, y + WH); for (const v of [200, 400]) { line(g, c('#7c3420'), 9, x, y + v + 6, x + WW, y + v + 6); line(g, c('#e08a55'), 9, x, y + v, x + WW, y + v); }
  // занавески до середины
  for (const s of [-1, 1]) { const x0 = s < 0 ? x - 18 : x + WW + 18; shape(g, lin(g, x0, 0, x0 - s * 130, 0, c('#c2a888'), c('#a8825f'), c('#7c4c38')), `M${x0} ${y + 6} L${x0 - s * 150} ${y - 4} C${x0 - s * 150} ${y + 210} ${x0 - s * 100} ${y + 320} ${x0 - s * 40} ${y + 380} L${x0} ${y + 392} Z`); g.save(); g.clip(new Path2D(`M${x0} ${y + 6} L${x0 - s * 150} ${y - 4} C${x0 - s * 150} ${y + 210} ${x0 - s * 100} ${y + 320} ${x0 - s * 40} ${y + 380} L${x0} ${y + 392} Z`)); g.fillStyle = c('#a83a30', .5); for (let k = 0; k < 12; k++) g.fillRect(x0 - 160, y + 10 + k * 36, 320, 15); for (let k = 0; k < 6; k++) g.fillRect(x0 - s * k * 30 - 7, y - 10, 14, 420); g.fillStyle = 'rgba(40,10,24,.22)'; for (let k = 0; k < 4; k++) g.fillRect(x0 - s * (20 + k * 36) - 8, y - 10, 16, 420); g.restore(); ball(g, x0 - s * 34, y + 384, 26, 13, c('#e9a637')); }
  box(g, x - 74, y - 20, WW + 148, 12, 6, pipe(g, c, y - 20, y - 8)); for (const s of [x - 78, x + WW + 78]) ball(g, s, y - 14, 17, 17, c('#e08a50'));
  box(g, x - 70, y + WH + 8, WW + 140, 34, 10, ledge(g, c, y + WH + 8, y + WH + 42)); g.fillStyle = 'rgba(3,18,15,.4)'; g.fillRect(x - 58, y + WH + 42, WW + 116, 18);
  for (const [u, h, n, q] of [[70, 86, 22, '#3f9a62'], [205, 70, 16, '#7fbf6a'], [340, 92, 24, '#2f8a5c']]) { const px = x + u, py = y + WH + 8; for (let i = 0; i < n; i++) { const an = i * 2.4, k = Math.sqrt(i / n) * 62; leaf(g, c, px + Math.cos(an) * k, py - h - 34 + Math.sin(an) * k * .7, 23, an, i % 3 ? q : mix(q, '#d9ffb0', .3)); } shape(g, enamel(g, c, px - 46, px + 46, u === 205 ? '#f0b83e' : '#c9553a'), `M${px - 48} ${py - h} H${px + 48} L${px + 36} ${py} H${px - 36} Z`); box(g, px - 54, py - h - 12, 108, 20, 7, c(u === 205 ? '#ffe08a' : '#e8815a')); }
}

// Одна чешуйка каждого оттенка рисуется заранее
const scales = new WeakMap();
function scale(n, c) {
  if (!scales.has(c)) scales.set(c, []); const set = scales.get(c); if (set[n]) return set[n]; const m = sheet(98, 92), g = m.getContext('2d'), v = n / 6, t = n === 6 ? '#d08a4a' : mix('#0f5444', '#2a8c6a', v); g.translate(3, 49);
  g.beginPath(); g.moveTo(0, -46); g.lineTo(92, -46); g.lineTo(92, -14); g.bezierCurveTo(92, 16, 66, 34, 46, 38); g.bezierCurveTo(26, 34, 0, 16, 0, -14); g.closePath(); g.fillStyle = lin(g, 0, -30, 40, 38, c(mix(t, '#ffffff', .1)), c(t), c(mix(t, '#04211c', .5))); g.fill(); g.strokeStyle = c('#062620', .8); g.lineWidth = 3; g.stroke(); g.strokeStyle = c('#c9ffe4', .10 + v * .16); g.lineWidth = 4; g.beginPath(); g.moveTo(14, 2); g.quadraticCurveTo(24, 22, 44, 28); g.stroke(); return set[n] = m;
}
// Потолок: доски, балки, медные крюки
function beams(g, c, a, y) {
  const w = a.x1 - a.x0; g.fillStyle = c('#2a1613'); g.fillRect(a.x0, a.top, w, y - a.top); for (let v = a.top; v < y; v += 46) { g.fillStyle = lin(g, 0, v, 0, v + 46, c('#5a2c20'), c('#3a1a16')); g.fillRect(a.x0, v, w, 43); }
  for (let i = Math.floor(a.x0 / 460) - 1; i * 460 < a.x1 + 460; i++) { const x = i * 460 + 120; box(g, x, a.top, 104, y + 74 - a.top, 10, wood(g, c, x, x + 104, '#8a4a30')); box(g, x + 6, y + 60, 92, 14, 6, c('#4a1f18')); }
  g.fillStyle = lin(g, 0, y - 16, 0, y + 52, c('#5a3024'), c('#7a4230'), c('#2c1416')); g.fillRect(a.x0, y - 16, w, 68); g.fillStyle = lin(g, 0, y + 52, 0, y + 110, 'rgba(3,18,15,.6)', 'rgba(3,18,15,0)'); g.fillRect(a.x0, y + 52, w, 58);
}
