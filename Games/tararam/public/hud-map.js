// Карта: ряд картин за занавесом. Спящий мир синий и тихий, пройденный в цвете, закрытый под ватой.
import { sheet, clamp, hash, mix, sleepy, voice } from './hud-art.js';
import { WORLDS, WINDOW, worldOf, frame, curtain, cotton, note, sign } from './hud-props.js';
import { view, wing, WING } from './hud-views.js';
import { Spring, lerp, smooth, out3, in3, back } from './hud-kit.js';

const PIC = [704, 396], X = 0, Y = -207, BIG = .87, NS = 'http://www.w3.org/2000/svg';
const loadArt = url => new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => fail(new Error(`картина уровня не нашлась: ${url}`)); i.src = url; });
// Картина в цвете и во сне. Заглушка у каждого уровня своя: зеркало и сдвиг
function pictures(level, n, img) {
  const awake = sheet(...PIC), g = awake.getContext('2d'); g.imageSmoothingQuality = 'high'; if (img) g.drawImage(img, 0, 0, ...PIC); else { const v = view(level.world), z = 1 + hash(n * 3.1) * .22, w = PIC[0] * z, h = PIC[1] * z; if (n % 2) { g.translate(PIC[0], 0); g.scale(-1, 1); } g.drawImage(v, -(w - PIC[0]) * hash(n * 5.7), -(h - PIC[1]) * (.4 + .6 * hash(n * 7.1)), w, h); }
  const asleep = sheet(...PIC); asleep.getContext('2d').drawImage(awake, 0, 0); return { awake, asleep: sleepy(asleep) };
}
const sums = new Map(); // картины остаются в памяти: на карту возвращаются после каждого уровня
export async function preparePictures(levels) { for (const key of sums.keys()) if (key.startsWith('проба')) sums.delete(key); await Promise.all(levels.map(async (l, i) => { const key = `${l.id} ${l.art ?? ''}`; if (sums.has(key)) return; let img = null; if (l.art) img = await loadArt(l.art).catch(e => { console.warn(e.message); return null; }); sums.set(key, pictures(l, i, img)); })); }
// Для репетиции: по два уровня на мир, открытый и под ватой
const sample = Object.keys(WORLDS).flatMap((world, i) => [true, false].map(open => ({ id: `проба ${world}`, name: 'А', world, kind: i % 2 ? 'run' : 'free', notes: 0, total: 9, voices: open ? [0, 1, 2, 3, 4].map(v => v % 2 === i % 2) : [], done: i % 2 > 0, open })));
for (const l of sample) sums.set(`${l.id} `, { awake: sheet(1, 1), asleep: sheet(1, 1) });
export const rehearseMap = sample.map((l, at) => ({ levels: sample, at }));
const pictureOf = (l, i) => { const key = `${l.id} ${l.art ?? ''}`; if (!sums.has(key)) { sums.set(key, pictures(l, i, null)); if (l.art) loadArt(l.art).then(img => { const now = sums.get(key), fresh = pictures(l, i, img); for (const q of ['awake', 'asleep']) now[q].getContext('2d').drawImage(fresh[q], 0, 0); now.late = true; }).catch(e => console.warn(e.message)); } return sums.get(key); };

export function createMap(kit, hud) {
  const { box, pic, copy, once, move, fade, k } = kit, el = box('screen'), M = { el, name: 'map' }; let data = null, sig = '', cards = [], pos = null, vel = 0, shown = -1, age = 0, gone = 0, title = null, bump = 0;
  const far = [sheet(320, 180), sheet(320, 180)].map(c => { c.className = 'far'; el.append(c); return c; }); let front = 0, tint = 1; const night = box('night', el);
  const root = box('mid', el), sides = [1, -1].map(() => pic(copy(once('кулиса', () => sleepy(wing(Math.min(.7, k * .7)), { deep: [12, 8, 54], mid: [38, 38, 124], high: [112, 126, 214] }))), WING.w, WING.h, root)), fluff = pic(once('вата снизу', () => sleepy(cotton(2300, 260, .6, 8, { from: .42, n: 90, big: .36 }), { deep: [16, 12, 70], mid: [58, 62, 168], high: [150, 164, 238] })), 2300, 260, root), row = box('group row', root), low = box('group', root);
  const staff = document.createElementNS(NS, 'svg'); staff.setAttribute('class', 'staff'); staff.setAttribute('viewBox', '-600 -50 1200 100'); low.append(staff); const beads = box('group', low), heads = box('group', low), info = box('group', low), names = box('group', low);
  const hint = box('ink center', low); const glow = document.createElementNS(NS, 'svg'); glow.setAttribute('class', 'glow'); glow.setAttribute('viewBox', `${-WINDOW.w / 2 - 110} ${-WINDOW.h / 2 - 110} ${WINDOW.w + 220} ${WINDOW.h + 220}`);
  // Свет обходит раму: сколько его осталось, столько до начала
  const RW = WINDOW.w + 38, RH = WINDOW.h + 38, R = 50, lap = 2 * (RW + RH) - 8 * R + 2 * Math.PI * R, trail = [[40, .8], [9, 1]].map(([w, a]) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', `M0 ${-RH / 2}H${RW / 2 - R}A${R} ${R} 0 0 1 ${RW / 2} ${-RH / 2 + R}V${RH / 2 - R}A${R} ${R} 0 0 1 ${RW / 2 - R} ${RH / 2}H${-RW / 2 + R}A${R} ${R} 0 0 1 ${-RW / 2} ${RH / 2 - R}V${-RH / 2 + R}A${R} ${R} 0 0 1 ${-RW / 2 + R} ${-RH / 2}Z`); for (const [n, v] of [['fill', 'none'], ['stroke-width', w], ['stroke-opacity', a], ['stroke-linecap', 'round'], ['stroke-dasharray', `${lap} ${lap}`]]) p.setAttribute(n, v); glow.append(p); return p; });
  const spark = pic(copy(once('запал', () => note(64, k, '#fff0a0'))), 46 + 20, 64 + 20);
  const busts = [0, 1].map(i => { const g = box('group', root); return { g, face: box('group', g), tag: box('group', g), key: '' }; }); root.insertBefore(fluff, low);

  function card(l, i) {
    const g = box('group live', row), p = pictureOf(l, i), veil = box('veil', g), win = box('view', g), c = { g, l, i, cover: new Spring(1, 60, 13), color: l.done ? 1 : 0, veil };
    c.asleep = win.appendChild(kit.copy(p.asleep)); c.awake = win.appendChild(kit.copy(p.awake)); c.src = p; const cloth = once(`занавес ${l.world}`, () => curtain(440, 515, Math.min(.8, k * .8), worldOf(l.world).cloth, 3)), half = side => { const q = kit.copy(cloth); q.className = `drape ${side}`; win.append(q); return q; };
    if (l.open) c.drapes = [half('left'), half('right')]; else { const w = kit.copy(once(`вата ${i % 3}`, () => sleepy(cotton(880, 495, Math.min(.8, k * .8), 3 + i % 3 * 7), { deep: [40, 36, 128], mid: [106, 118, 220], high: [206, 218, 255] }))); win.append(w); c.wool = w; }
    box('shade', win); const wood = once(`рама ${l.world}`, () => frame(l.world, Math.min(1.1, k * .9))), f = l.open ? wood : once(`рама ${l.world} спит`, () => { const q = kit.copy(wood); return sleepy(q, { deep: [24, 18, 84], mid: [72, 78, 188], high: [176, 192, 250] }); }); pic(kit.copy(f), WINDOW.w + 220, WINDOW.h + 220, g); return c;
  }
  function drawFar(l, i) { front ^= 1; const c = far[front], g = c.getContext('2d'), p = pictureOf(l, i), t = sheet(24, 14), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.filter = l.done ? 'saturate(1.5) contrast(1.1)' : 'none'; q.drawImage(l.done ? p.awake : p.asleep, 0, 0, 24, 14); const m = sheet(80, 45), o = m.getContext('2d'); o.imageSmoothingQuality = 'high'; o.drawImage(t, 0, 0, 80, 45); g.imageSmoothingQuality = 'high'; g.drawImage(m, 0, 0, 320, 180); el.insertBefore(c, el.querySelector('.night')); tint = 0; }
  function drawStaff() {
    staff.replaceChildren(); beads.replaceChildren(); const n = data.levels.length, wide = Math.min(960, n * 88), x = i => n < 2 ? 0 : -wide / 2 + 46 + (wide - 92) * i / (n - 1), y = i => Math.round(Math.sin(i * 1.9 + .6) * 2) * 12, add = (d, c, w) => { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', c); p.setAttribute('stroke-width', w); p.setAttribute('stroke-linecap', 'round'); staff.append(p); };
    for (const [c, w] of [['rgba(20,8,60,.7)', 6], ['#8f8ae0', 2.4]]) for (let j = -2; j <= 2; j++) add(`M${-wide / 2 - 30} ${j * 12 + 3}C${-wide / 4} ${j * 12 - 5} ${wide / 4} ${j * 12 + 7} ${wide / 2 + 30} ${j * 12 - 3}`, c, w);
    data.levels.forEach((l, i) => { if (i && l.world !== data.levels[i - 1].world) { const q = (x(i) + x(i - 1)) / 2; add(`M${q} -25V25`, '#1c0b38', 8); add(`M${q} -24V24`, '#b8b0f4', 3.4); } });
    M.beads = data.levels.map((l, i) => { const c = pic(copy(once(`метка ${l.done ? 2 : l.open ? 1 : 0}`, () => { const q = note(66, k, l.done ? '#ffb52a' : l.open ? '#9fb0ff' : '#4a4aa8'); return l.done ? q : sleepy(q, l.open ? { deep: [40, 40, 130], mid: [140, 156, 250], high: [236, 242, 255] } : { deep: [16, 12, 66], mid: [58, 60, 156], high: [110, 118, 210] }); })), 47.5 + 21, 66 + 21, beads); return { c, x: x(i) + 6, y: y(i) - 20 }; });
  }
  function choose(i) {
    const l = data.levels[i]; shown = i; M.at = i; drawFar(l, i); const w = worldOf(l.world); heads.replaceChildren(); info.replaceChildren(); names.replaceChildren(); trail[0].setAttribute('stroke', '#a8682a'); trail[1].setAttribute('stroke', '#ffe9a8');
    title = { ...kit.title(l.name.toUpperCase(), heads, { size: 84, max: 1180, paint: l.open ? l.done ? w.paint : 'cream' : 'sleep' }), t: 0 }; M.tag = kit.ribbon(w.name, l.open ? mix(w.cloth, '#ffffff', .22) : '#6f78cc', names, { size: 32, ink: l.open ? '#fff6e0' : '#160a3a' });
    const parts = []; let x = 0; const put = (node, wide, dy = 0) => { parts.push({ node, x: x + wide / 2, y: dy }); x += wide; }, words = (s, size = 32) => { const q = box('ink', info, s), wide = kit.once(`ширина ${s} ${size}`, () => { const g = sheet(1, 1).getContext('2d'); g.font = `700 ${size}px "Golos Text"`; return g.measureText(s).width; }); q.style.margin = `-2rem 0 0 ${-wide / 20}rem`; put(q, wide); };
    if (l.open) {
      put(pic(copy(once(`знак ${l.kind}`, () => sign(l.kind, 58, k))), 74, 74, info), 74); x += 8; words(l.kind === 'run' ? 'Бег под музыку' : 'Свободный уровень'); x += 56;
      put(pic(copy(once('нота в строку', () => note(54, k))), 56, 71, info), 56, -2); x += 4; words(`${l.notes ?? 0} из ${l.total}`); if (l.voices?.length) x += 56; (l.voices ?? []).forEach((on, j) => { put(pic(copy(once(`звучик ${j} 62 ${+on}`, () => voice(j, 62, k, on))), 69.5, 69.5, info), 68, -2); });
    } else { const prev = data.levels.slice(0, i).reverse().find(q => q.open && !q.done) ?? data.levels[i - 1]; words(prev ? `Спит под ватой. Сначала разбудите «${prev.name}»` : 'Спит под ватой', 32); }
    M.info = parts.map(p => ({ ...p, x: p.x - x / 2 })); kit.text(hint, l.open ? 'Листайте свайпом. Касание начинает' : 'Листайте свайпом');
  }
  async function face(b, i) { const hero = data.heroes?.[i] ?? ['tara', 'ram'][i], color = data.colors?.[i] ?? ['#4fd8e8', '#ff9a3d'][i], name = data.names?.[i] ?? '', key = `${hero} ${color} ${name}`; if (b.key === key) return; b.key = key; b.face.replaceChildren(); b.tag.replaceChildren(); if (!name) return; const img = await hud.bust(hero, color, 240); if (b.key !== key) return; pic(kit.copy(img), 240, 240, b.face); b.rib = kit.ribbon(name, color, b.tag, { size: 32 }); }

  M.set = next => {
    data = { ...data, ...next }; const s = data.levels.map(l => `${l.id}${l.open ? 1 : 0}${l.done ? 1 : 0}${l.notes}${(l.voices ?? []).map(Number).join('')}`).join('|') + (data.art ?? ''), at = clamp(data.at ?? 0, 0, data.levels.length - 1);
    if (s !== sig) { sig = s; for (const c of cards) c?.g.remove(); cards = []; shown = -1; drawStaff(); } if (pos === null) pos = at; if (at !== shown) choose(at); busts.forEach(face); };
  M.nudge = dir => { bump = dir * 60; }; // дальше некуда или закрыто: картина упирается
  M.leave = () => { gone = 1e-4; }; let out = 0;
  M.update = (dt, ctx) => {
    age += dt; if (gone) out = Math.min(1, out + dt / .55); const calm = kit.calm, at = data.at ?? 0, d0 = at - pos; vel += (d0 * 90 - vel * 17) * dt; pos += vel * dt; if (calm) { pos = at; vel = 0; } if (Math.abs(at - pos) > 3) pos = at - Math.sign(at - pos) * 3; bump *= Math.exp(-dt * 9);
    const come = out3(age / .7), beat = ctx.beat ?? kit.t * 1.8, hop = calm ? 0 : Math.pow(1 - (beat % 1), 3), W = kit.W, H = kit.H;
    tint = Math.min(1, tint + dt / .6); fade(night, M.lit = lerp(M.lit ?? 1, data.levels[at].done ? .62 : 1, Math.min(1, dt * 5))); fade(far[front], tint); fade(far[front ^ 1], 1);
    sides.forEach((c, i) => { const s = i ? -1 : 1, v = (1 - come) * 260 + in3(out) * 420; const tall = H / 1080 * 1.05; move(c, -s * (W / 2 - 190 * tall + v), 0, s * tall, calm ? 0 : Math.sin(kit.t * .5 + i * 2) * .5, tall); fade(c, 1 - out); }); move(fluff, Math.sin(kit.t * .12) * 40 - (pos / Math.max(1, data.levels.length - 1) - .5) * 240, H / 2 - 62 + (1 - come) * 200 + out * 260, Math.max(1, (W + 340) / 2300));
    // Картины: средняя крупная, соседние тише и дальше
    data.levels.forEach((l, i) => {
      const d = i - pos, near = Math.abs(d) < 2.3; let c = cards[i]; if (!near) { if (c) { c.g.remove(); cards[i] = undefined; } return; } if (!c) c = cards[i] = card(l, i);
      const a = Math.min(1, Math.abs(d)), s = Math.sign(d), x = s * (a * 800 + Math.max(0, Math.abs(d) - 1) * 520) + (i === at ? bump : 0), zoom = lerp(BIG, .5, smooth(a)) * (1 + (i === at ? hop * .006 : 0)), t = clamp((age - .1 * a) / .7), rise = (1 - back(t, 1.2)) * 520, dive = i === at ? out : 0;
      move(c.g, X + x * (1 + out * .5), Y + a * 34 + rise + dive * dive * 150, zoom * (1 + (calm ? .1 : 1.7) * in3(dive)), d * 2.4 + (calm || i !== at ? 0 : Math.sin(kit.t * .8) * .35)); fade(c.g, i === at ? 1 - smooth((out - .55) / .45) : 1 - out * 1.8); c.g.style.zIndex = 20 - Math.round(Math.abs(d) * 4);
      fade(c.awake, l.done ? 1 : dive * 1.6); if (c.drapes) { c.cover.to = gone && i === at ? .02 : i === at ? l.done ? .24 : .34 : l.done ? .5 : .78; if (!dt) { /* пауза */ } else if (calm || age < .05) c.cover.v = c.cover.to; else c.cover.tick(dt); const v = Math.max(.02, c.cover.v), sway = calm ? 0 : Math.sin(kit.t * .9 + i) * .008; move(c.drapes[0], 0, 0, v * 1.02 + sway, 0, 1); move(c.drapes[1], 0, 0, -(v * 1.02 - sway), 0, 1); }
      if (c.wool) move(c.wool, 0, 0, 1.03 + (calm ? 0 : Math.sin(kit.t * .7 + i) * .012)); if (c.src.late) { c.asleep.getContext('2d').drawImage(c.src.asleep, 0, 0); c.awake.getContext('2d').drawImage(c.src.awake, 0, 0); }
    });
    if (glow.parentNode !== cards[at]?.g) { cards[at]?.g.append(glow, spark); } const wait = ctx.wait ?? data.wait, lit = wait === undefined || wait === null || !data.levels[at].open ? 0 : clamp(wait); fade(glow, lit > 0 && !gone ? smooth(age * 2 - 1) * (1 - smooth(Math.abs(d0) * 3)) : 0); fade(spark, lit > 0 && !gone ? 1 - smooth(Math.abs(d0) * 3) : 0);
    if (lit > 0) { const v = (lap * (1 - lit)).toFixed(1); if (glow.$v !== v) { glow.$v = v; for (const p of trail) p.setAttribute('stroke-dashoffset', v); } const p = trail[0].getPointAtLength(lap * lit); move(spark, p.x, p.y, 1 + hop * .15, Math.sin(kit.t * 5) * 9); }
    // Подписи
    const fall = out3((age - .25) / .5) * (1 - out * 2); fade(low, fall); move(low, 0, 0); title.t += dt; title.list.forEach(q => { const t = calm ? 1 : clamp((title.t - q.i * .035) / .42), z = back(t, 2.4); move(q.el, q.x, 186 + q.y + (1 - z) * 46 - (calm ? 0 : hop * 5 * Math.max(0, Math.sin(q.i * 1.7 + Math.floor(beat) * 2.1))), .5 + z * .5, q.tilt); fade(q.el, t * 3); });
    move(names, 0, 79, 1, -1.2); fade(names, title.t * 5); move(info, 0, 281); fade(info, (title.t - .08) * 5); for (const p of M.info) move(p.node, p.x, p.y); move(staff, 0, 372); M.beads.forEach((b, i) => { const on = i === shown; b.z = lerp(b.z ?? (on ? 1.42 : .92), on ? 1.42 : .92, Math.min(1, dt * 12)); move(b.c, b.x, 372 + b.y - (on ? hop * 12 : 0), b.z, on ? Math.sin(beat * Math.PI) * 7 : 0); }); move(hint, 0, 440);
    busts.forEach((b, i) => { const s = i ? 1 : -1, w = b.rib?.$w ?? 200; move(b.g, s * (W / 2 - 84 - Math.max(130, w / 2)), H / 2 + (1 - come) * 300 + in3(out) * 340); move(b.face, s * 8, -206 + (calm ? 0 : Math.sin(kit.t * 1.5 + i * 2) * 3 - hop * 4), 1, s * -2); move(b.tag, 0, -54 - 34, 1, s * -2); });
    fade(el, gone ? 1 - smooth((out - .6) / .4) : smooth(age * 3)); return out < 1;
  };
  return M;
}
