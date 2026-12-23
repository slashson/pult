// Экраны между забегами: название уровня, счёт в такт, итог уровня, конец всей игры.
import { splash, voice, logoLetters, LOGO, mix, hash, clamp } from './hud-art.js';
import { WORLDS, note, medal, sign } from './hud-props.js';
import { horn, HORN } from './hud-views.js';
import { Spring, lerp, smooth, out3, in3, back, plural, clock } from './hud-kit.js';

const kindText = kind => kind === 'run' ? 'Бег под музыку' : 'Свободный уровень';

/* ---------- название уровня: буквы падают на струну, и она поёт ---------- */
export function createCard(kit) {
  const { box, pic, copy, once, move, fade, k } = kit, el = box('screen'), M = { el, name: 'card' }; box('dusk', el).style.opacity = .62; const root = box('mid', el), string = kit.string(root, { wide: 9 }), letters = box('group', root), top = box('group', root), foot = box('group', root); let t = 0, out = 0, gone = 0, name = null, data = {};
  M.set = d => { if (name) return; data = d; const w = WORLDS[d.world] ?? Object.values(WORLDS).find(q => q.name === d.world) ?? WORLDS.bor; name = kit.title(d.name.toUpperCase(), letters, { size: 168, max: Math.min(1560, kit.W - 260), lines: 2, paint: w.paint }); kit.ribbon(d.n ? `${w.name}, уровень ${d.n}` : w.name, mix(w.cloth, '#ffffff', .22), top, { size: 36, ink: '#fff6e0' });
    const line = box('ink show center', foot, d.hint ?? kindText(d.kind)); line.style.top = '-2.4rem'; M.sign = pic(copy(once(`знак ${d.kind} 84`, () => sign(d.kind, 84, k))), 107.5, 107.5, foot);
    if (d.kind === 'run') { const off = box('group', el); off.style.visibility = 'hidden'; for (const n of [3, 2, 1, 0]) countTitle(kit, n, off); } }; // цифры счёта понадобятся сразу после названия
  M.leave = () => { gone = 1; };
  M.update = dt => {
    t += dt; if (gone) out += dt / .4; const calm = kit.calm, base = -40 + name.h / 2, push = in3(out); let land = 0; name.list.forEach(q => { const from = .12 + q.i * .055, p = clamp((t - from) / .3), y0 = q.y; if (p >= 1 && !q.down) { q.down = true; if (!calm) string.hit(q.x, 26); } const drop = calm ? 0 : (1 - p * p) * -760, sq = p < 1 || calm ? 0 : Math.exp(-(t - from - .3) * 7) * Math.sin((t - from - .3) * 26) * .16, dip = p < 1 ? 0 : string.at(q.x); move(q.el, q.x, -40 + y0 + drop + dip - (calm ? 0 : push * 900 * (1 + hash(q.i) * .5)), 1 + sq, q.tilt + (gone && !calm ? push * 50 * (hash(q.i * 3) - .5) : 0), 1 - sq); fade(q.el, calm ? t * 3 : p * 6); land += p; });
    const reach = out3(t / .28); string.draw(dt, -kit.W / 2 * reach - 20, kit.W / 2 * reach + 20, base + 30, gone && !calm ? push * 0 + Math.max(0, 1 - out) * 14 : 0); fade(string.svg, 1 - out);
    const s = back((t - .5) / .4); move(top, 0, -40 - name.h / 2 - 92, .4 + s * .6, -2 * s); fade(top, (t - .5) * 6 - out * 3); const f = out3((t - .8) / .4); move(foot, 0, base + 214 + (1 - f) * 40); fade(foot, f * (1 - out * 3)); move(M.sign, 0, -86, 1, calm ? 0 : Math.sin(t * 4) * 5); fade(el, 1 - smooth(out - .2)); return out < 1.2;
  };
  return M;
}

/* ---------- три, два, раз: в такт ---------- */
const COUNT = ['fire', 'berry', 'sun', 'sea'], countTitle = (kit, n, parent) => kit.title(n ? String(n) : 'БЕГОМ!', parent, { k: kit.k * (n ? .6 : .8), size: n ? 380 : 210, max: 1300, paint: COUNT[n % 4], wild: .8 });
export function createCount(kit) {
  const { box, pic, once, move, fade, k } = kit, el = box('screen'), M = { el, name: 'count' }, root = box('mid', el), blobs = box('group', root), digits = box('group', root); let t = 0, now = null, gone = 0, stay = 0;
  M.set = d => { if (now?.n === d.n) return; now = { n: d.n }; t = 0; const n = Math.max(0, d.n | 0), blot = kit.copy(once(`клякса ${n}`, () => splash(760, 560, .6, ['#ff7a2a', '#7a2fc8', '#e0397a', '#ffb02a'][n % 4], n + 2))); blobs.replaceChildren(); digits.replaceChildren(); pic(blot, 760, 560, blobs); now.blot = blot; now.title = countTitle(kit, n, digits); };
  M.leave = () => { if (now?.n === 1) { M.set({ n: 0 }); stay = .62; } gone = Math.max(gone, 1e-4); };
  M.update = dt => { t += dt; if (stay > 0) stay -= dt; else if (gone) gone += dt / .22; const calm = kit.calm, p = calm ? 1 : back(t / .2, 2.6), late = smooth((t - .42) / .3) * (now.n ? 1 : .7), y = -60; move(now.blot, 0, y + 10, calm ? 1 : .3 + .7 * back(t / .16, 1.6) + t * .05, now.n * 40 + t * 6); fade(now.blot, (1 - late * .7) * (1 - gone)); now.title.list.forEach(q => { const w = calm ? 0 : Math.exp(-t * 6) * Math.sin(t * 30) * .12; move(q.el, q.x, y + q.y, .3 + p * .7 + w, q.tilt + w * 60, .3 + p * .7 - w); fade(q.el, clamp(t * 14) * (1 - gone)); }); return gone < 1; };
  return M;
}

/* ---------- кто есть кто: смешное звание по цифрам ---------- */
const TITLES = [
  { on: p => p.notes, need: 10, names: ['Нотный пылесос', 'Гроза всех нот', 'Копилка с ушами'], line: v => `${v} ${plural(v, ['нота', 'ноты', 'нот'])}` },
  { on: p => p.foes, need: 3, names: ['Кошмар тишины', 'Будильник для врагов', 'Лоб судьбы'], line: v => `${v} ${plural(v, ['враг проснулся', 'врага проснулись', 'врагов проснулись'])}` },
  { on: p => p.saves, need: 1, names: ['Скорая помощь', 'Лопатель пузырей', 'Друг с большой буквы'], line: v => `${v} ${plural(v, ['спасение', 'спасения', 'спасений'])}` },
  { on: (p, q) => p.falls ?? p.pops ?? q?.saves ?? 0, need: 2, names: ['Пузырь года', 'Воздухоплаватель', 'Магнит для шипов'], line: v => `${v} ${plural(v, ['полёт', 'полёта', 'полётов'])} в пузыре` },
];
export function titlesFor(players, seed = 0) { // двум игрокам два разных звания: сначала тому, у кого перевес заметнее
  const all = players.flatMap((p, i) => { const q = players[1 - i]; return TITLES.map((t, j) => { const v = t.on(p, q) ?? 0, w = q ? t.on(q, p) ?? 0 : 0; return { i, j, v, edge: v < t.need ? -9 : (v - w) / Math.max(v, w, 1) + (j === 0 ? .02 : j === 3 ? .1 : .15) }; }); }).sort((a, b) => b.edge - a.edge), won = [], used = new Set();
  for (const c of all) if (!won[c.i] && !used.has(c.j) && c.edge > -9 && c.edge >= -.2) { won[c.i] = c; used.add(c.j); }
  return players.map((p, i) => { const c = won[i]; if (!c) return { name: ['Душа тарарама', 'Тайный дирижёр'][i], line: `${p.notes ?? 0} ${plural(p.notes ?? 0, ['нота', 'ноты', 'нот'])}` }; const t = TITLES[c.j]; return { name: t.names[Math.floor(hash(seed * 3.7 + c.j + 1) * t.names.length)], line: t.line(c.v) }; });
}

// Герой в медальоне: выглядывает из кольца, под ним лента с именем и звание
function hero(kit, hud, p, parent) {
  const { box, pic, copy, once, k } = kit, g = box('group', parent), q = { g, ring: pic(copy(once(`медаль ${p.color} 340`, () => medal(p.color, 340, k))), 408, 408, g), face: box('group', g), tag: box('group', g), rank: box('group', g) }; kit.ribbon(p.name, p.color, q.tag, { size: 40 });
  hud.bust(p.hero, p.color, 400).then(img => pic(copy(img), 400, 400, q.face)); return q;
}
// Дождь нот: каждая знает, когда и куда падает
function rain(kit, parent, n, size) { const kinds = ['#ffb52a', '#ff6a4a', '#4fd8c8', '#ff7ac0'].map(c => kit.once(`нота ${size} ${c}`, () => note(size, kit.k, c))); return Array.from({ length: n }, (_, i) => ({ i, el: kit.pic(kit.copy(kinds[i % 4]), size * 1.04, size * 1.32, parent) })); }

/* ---------- итог уровня ---------- */
export function createResult(kit, hud) {
  const { box, pic, copy, once, move, fade, k } = kit, el = box('screen'), M = { el, name: 'result' }; box('dusk', el); const root = box('mid', el), string = kit.string(root), head = box('group', root), people = box('group', root), behind = box('group', root), falling = box('group', root), front = box('group', root), choir = box('group', root), sum = box('group', root), foot = box('group', root); let t = 0, out = 0, gone = 0, data = null, title, drops = [], voices = [], pair = [], count, landed = 0, squash = new Spring(0, 260, 11);
  M.set = d => {
    if (data) { Object.assign(data, d); return; } data = { ...d }; const all = d.notes >= d.total && (d.voices ?? []).every(Boolean); title = kit.title(all ? 'ПОЛНЫЙ ТАРАРАМ!' : 'ПОДНЯЛИ ТАРАРАМ!', head, { size: 104, max: Math.min(1240, kit.W - 680), paint: all ? 'fire' : 'sun' });
    const h = once('раструб', () => horn(k)); M.back = pic(copy(h.back), HORN.w, HORN.h, behind); M.front = pic(copy(h.front), HORN.w, HORN.h, front); drops = rain(kit, falling, Math.min(26, Math.max(4, Math.round(d.notes / 4))), 62);
    const num = box('group pad', sum); count = kit.counter(num, { size: 118, paint: 'cream', align: .5 }); M.num = num; count.set(0); M.of = box('ink center', sum, `из ${d.total} ${plural(d.total, ['ноты', 'нот', 'нот'])}`);
    voices = (d.voices ?? []).map((on, i) => ({ on, i, el: pic(copy(once(`звучик ${i} 116 ${+on}`, () => voice(i, 116, k, on))), 130, 130, choir) })); const ranks = titlesFor(d.players, d.notes + Math.round(d.time ?? 0)); pair = d.players.slice(0, 2).map((p, i) => { const q = hero(kit, hud, p, people), r = ranks[i]; q.title = kit.title(r.name, q.rank, { size: 44, max: 540, lines: 2, paint: 'cream', rim: .07, deep: .13 }); q.line = box('ink center', q.rank, r.line); return q; });
    const more = typeof d.best === 'number' && d.notes > d.best, less = typeof d.best === 'number' && d.notes < d.best; M.time = box('ink center', foot, [d.time === undefined ? '' : `Время ${clock(d.time)}`, more ? `Рекорд! Было ${d.best}` : less ? `Рекорд ${d.best}` : ''].filter(Boolean).join('. '));
    const next = typeof d.next === 'string' ? d.next : d.next?.name; if (next) { M.next = box('group', foot); M.nextW = kit.ribbon(`Дальше: ${next}`, '#ffc531', M.next, { size: 36 }).$w; M.wick = pic(copy(once('запал', () => note(64, k, '#fff0a0'))), 66, 84, M.next); M.bar = kit.string(M.next, { wide: 6 }); }
  };
  M.leave = () => { gone = 1; };
  M.update = (dt, ctx) => {
    t += dt; if (gone) out += dt / .45; const calm = kit.calm, W = Math.min(kit.W, 2200), side = Math.min(W / 2 - 330, 640), low = Math.min(kit.H, 1300) / 2, rim = low - 330, push = in3(out);
    title.list.forEach(q => { const p = clamp((t - .05 - q.i * .025) / .36), z = calm ? 1 : back(p, 2.6); move(q.el, q.x, -low + 122 + q.y - (calm ? 0 : Math.abs(Math.sin(t * 3 - q.i * .4)) * 7 * smooth(t - .6)), z, q.tilt); fade(q.el, p * 4); });
    // Ноты сыплются в раструб, счётчик отзывается на каждую
    const N = drops.length, span = 1.7; let in_ = 0; drops.forEach(d => { const from = .45 + d.i / N * span, p = clamp((t - from) / .62), x0 = (hash(d.i * 3.3) - .5) * 520, x = lerp(x0, (hash(d.i * 7.1) - .5) * 210, p), y = lerp(-low + 190, rim + 34, p * p); move(d.el, x, y, lerp(1, .72, p), (hash(d.i * 5) - .5) * 140 * p + Math.sin(t * 6 + d.i) * 8); fade(d.el, p > 0 && p < 1 ? Math.min(1, p * 8) : 0); if (p >= 1) in_++; }); if (in_ > landed) { if (!calm) squash.kick(1.5); landed = in_; hud.say?.('drop', landed); } const sq = squash.tick(dt) * .1;
    for (const h of [M.back, M.front]) move(h, 0, low - 118 + 24 + sq * 30 + (1 - out3(t / .4)) * 420 + push * 500, 1 + sq, calm ? 0 : Math.sin(t * 9) * .5 * smooth((t - .4) * 3) * (t < 2.6 ? 1 : 0), 1 - sq);
    count.set(N ? Math.round(data.notes * smooth(landed / N)) : data.notes); move(M.num, 0, rim - 168, 1 + Math.max(0, sq) * 1.1); move(M.of, 0, rim - 88); fade(M.num, (t - .3) * 5); fade(M.of, (t - .3) * 5);
    // Звучики выскакивают из раструба и садятся на струну
    const Ys = -low + 312, n = voices.length, gap = Math.min(138, (side * 2 - 460) / Math.max(1, n)); string.draw(dt, -gap * n / 2 - 70, gap * n / 2 + 70, Ys + 52, 0); fade(string.svg, n ? (t - .4) * 4 - out * 3 : 0); voices.forEach(v => { const from = 2.1 + v.i * .17, x1 = (v.i - (n - 1) / 2) * gap; if (!v.on) { move(v.el, x1, Ys + string.at(x1), 1, 0); fade(v.el, (t - .5 - v.i * .05) * 5); return; } const p = calm ? 1 : clamp((t - from) / .55); if (p >= 1 && !v.sat) { v.sat = true; if (!calm) string.hit(x1, 18); } const hop = p < 1 || calm ? 0 : Math.max(0, Math.sin(t * 7.5 - v.i * .9)) ** 2 * 16; move(v.el, lerp(0, x1, p), lerp(rim + 40, Ys, p) - Math.sin(p * Math.PI) * 170 + string.at(x1) - hop, p < 1 ? .5 + p * .5 : 1 + hop * .002, p < 1 ? (1 - p) * -320 : Math.sin(t * 7.5 - v.i) * 4); fade(v.el, p * 9); });
    pair.forEach((q, i) => { const s = i ? 1 : -1, p = back((t - .2 - i * .1) / .5, 1.4), x = pair.length > 1 ? s * side : -side, y = Math.max(-low + 372, -168); move(q.g, x + s * push * 700, y, calm ? 1 : Math.max(.01, p)); fade(q.g, (t - .2) * 6); move(q.ring, 0, 0); move(q.face, 0, -22 + (calm ? 0 : Math.sin(t * 3 + i * 2) * 5), 1, calm ? 0 : Math.sin(t * 2.2 + i * 2) * 2.5); move(q.tag, 0, 172, 1, s * 1.6);
      const r = clamp((t - 2.9 - i * .28) / .34), z = calm ? 1 : r < 1 ? lerp(2.3, 1, out3(r)) : 1 + Math.exp(-(t - 3.24 - i * .28) * 9) * Math.sin((t - 3.24 - i * .28) * 34) * .08; move(q.rank, 0, 272 + q.title.h / 2 - 22, z, s * (1 - out3(r)) * 9); fade(q.rank, r * 3); for (const l of q.title.list) move(l.el, l.x, l.y, 1, l.tilt * .7); move(q.line, 0, q.title.h / 2 + 22); });
    move(M.time, 0, rim - 44 + 4); fade(M.time, (t - 2.7) * 4); if (M.next) { const f = back((t - 3.6) / .4, 1.4), now = ctx.wait ?? data.wait, w = now === undefined || now === null ? null : (M.from ??= t > 3.6 ? Math.max(now, .01) : undefined, clamp(now / (M.from ?? 1))), L = M.nextW / 2 - 40; move(M.next, 0, low - 128, Math.max(.01, f)); fade(M.next, (t - 3.6) * 6); fade(M.wick, w === null ? 0 : 1); fade(M.bar.svg, w === null ? 0 : 1); if (w !== null) { M.bar.draw(dt, -L, Math.max(-L + 1, L - 2 * L * (1 - w)), 62, 0); move(M.wick, L - 2 * L * (1 - w), 52, .8, Math.sin(t * 6) * 10); } }
    fade(foot, 1); fade(el, smooth(t * 4) * (1 - smooth(out))); return out < 1;
  };
  return M;
}

/* ---------- мир проснулся ---------- */
export function createFinale(kit, hud) {
  const { box, pic, copy, once, move, fade, k } = kit, el = box('screen'), M = { el, name: 'finale' }; box('dawn', el); const root = box('mid', el), sun = box('group', root), sky = box('group', root), string = kit.string(root, { wide: 9 }), choir = box('group', root), people = box('group', root), word = box('group', root), sub = box('group', root), sums = box('group', root); let t = 0, out = 0, gone = 0, data = null, letters = [], voices = [], drops = [], pair = [], line, stats = [];
  M.set = d => {
    if (data) { Object.assign(data, d); return; } data = { ...d }; M.blot = pic(copy(once('клякса логотипа', () => splash(1500, 560, .6, '#14a89a', 5))), 1500, 560, sun); letters = once('логотип', () => logoLetters(Math.min(k, 1))).map(l => ({ ...l, el: pic(copy(l.el), l.w, l.h, word) })); line = kit.title(d.title ?? 'МИР ПРОСНУЛСЯ!', sub, { size: 74, max: 1100, paint: 'cream' });
    drops = rain(kit, sky, 22, 62); const n = 5; voices = Array.from({ length: n }, (_, i) => ({ i, el: pic(copy(once(`звучик ${i} 150 1`, () => voice(i, 150, k, true))), 168, 168, choir) }));
    const players = d.players ?? [0, 1].map(i => ({ name: d.names?.[i] ?? '', color: d.colors?.[i] ?? ['#4fd8e8', '#ff9a3d'][i], hero: d.heroes?.[i] ?? ['tara', 'ram'][i] })); pair = players.slice(0, 2).map((p, i) => { const g = box('group', people), q = { g, face: box('group', g), tag: box('group', g) }; hud.bust(p.hero, p.color, 440).then(img => pic(copy(img), 440, 440, q.face)); q.w = p.name ? kit.ribbon(p.name, p.color, q.tag, { size: 40 }).$w : 0; return q; });
    const add = (value, of, words, icon) => { if (value === undefined) return; const g = box('group', sums), num = box('group pad', g), c = kit.counter(num, { size: 62, paint: 'sun', align: .5 }); c.set(value); const label = box('ink center', g, (of ? `из ${of} ` : '') + words); stats.push({ g, num, label, c }); };
    add(d.notes, d.total, plural(d.total ?? d.notes ?? 0, d.total ? ['ноты', 'нот', 'нот'] : ['нота', 'ноты', 'нот'])); const free = Array.isArray(d.voices) ? d.voices.filter(Boolean).length : d.voices, cages = d.voicesTotal ?? (Array.isArray(d.voices) ? d.voices.length : undefined); add(free, cages, plural(cages ?? free ?? 0, cages ? ['звучика', 'звучиков', 'звучиков'] : ['звучик', 'звучика', 'звучиков'])); if (d.tararams) add(d.tararams, 0, plural(d.tararams, ['тарарам', 'тарарама', 'тарарамов'])); else if (d.time !== undefined) add(clock(d.time), 0, 'всё время');
  };
  M.leave = () => { gone = 1; };
  M.update = (dt, ctx) => {
    t += dt; if (gone) out += dt / .6; const calm = kit.calm, W = Math.min(kit.W, 2300), low = kit.H / 2, beat = ctx.beat ?? t * 2, hop = calm ? 0 : Math.pow(1 - (beat % 1), 2.4), z = .86, Y = -Math.min(low, 620) + 236;
    move(M.blot, 0, Y + 6, (calm ? 1 : .2 + .8 * back(t / .5, 1.5)) * (1 + hop * .012), -1); letters.forEach(l => { const p = clamp((t - .15 - l.i * .09) / .38), s = calm ? 1 : back(p, 2.8), mid = Math.abs(l.i - 3), up = calm ? 0 : Math.max(0, Math.sin((beat - mid * .16) * Math.PI)) ** 3 * (16 - mid * 2.4) * smooth(t - 1.2); move(l.el, (l.x + l.w / 2 - LOGO.w / 2) * z, Y + (l.y + l.h / 2 - LOGO.h / 2) * z - up + (1 - s) * 160, z * s, l.turn + (1 - s) * (l.i % 2 ? 40 : -40), z * s * (1 + up * .002)); fade(l.el, p * 5); });
    line.list.forEach(q => { const p = clamp((t - 1.1 - q.i * .03) / .3); move(q.el, q.x, Y + 238 + q.y, calm ? 1 : back(p, 2.4), q.tilt); fade(q.el, p * 4); });
    const cx = pair.length > 1 ? Math.max(235, pair[0].w / 2) - Math.max(235, pair[1].w / 2) : 0, Ys = Y + 452, gap = 162, n = voices.length; string.draw(dt, -kit.W / 2 - 20, kit.W / 2 + 20, Ys + 72, 0); fade(string.svg, (t - 1.2) * 3); voices.forEach(v => { const p = calm ? 1 : clamp((t - 1.5 - v.i * .13) / .5), x = (v.i - (n - 1) / 2) * gap + cx * .6; if (p >= 1 && !v.sat) { v.sat = true; if (!calm) string.hit(x, 24); } const up = p < 1 || calm ? 0 : Math.max(0, Math.sin((beat + v.i * .5) * Math.PI)) ** 2 * 30; if (up < 1 && v.up >= 1 && !calm) string.hit(x, 7); v.up = up; move(v.el, x, Ys - (1 - p * p) * 700 + string.at(x) - up, 1 - (up ? 0 : hop * .04), Math.sin((beat + v.i) * Math.PI) * 5, 1 + (up ? .03 : 0)); fade(v.el, p * 8); });
    drops.forEach(d => { const life = 5 + hash(d.i) * 4, a = ((calm ? 0 : t) / life + hash(d.i * 3.7)) % 1, x = (hash(d.i * 5.9) - .5) * kit.W; move(d.el, x + Math.sin(t + d.i) * 30, low + 60 - a * (kit.H + 160), .6 + hash(d.i * 9) * .6, Math.sin(t * 1.6 + d.i) * 22); fade(d.el, smooth(t - 1) * Math.sin(a * Math.PI) * .95); });
    pair.forEach((q, i) => { const s = i ? 1 : -1, p = back((t - .7 - i * .12) / .6, 1.3); move(q.g, s * (W / 2 - 84 - Math.max(235, q.w / 2)), low + (1 - p) * 640); move(q.face, s * 6, -314 - (calm ? 0 : Math.max(0, Math.sin((beat + i) * Math.PI)) * 14), 1, s * -3 + (calm ? 0 : Math.sin(beat * Math.PI / 2 + i) * 2.4)); move(q.tag, 0, -104, 1, s * -2.4); });
    stats.forEach((q, i) => { const p = calm ? 1 : back((t - 2.2 - i * .16) / .4, 1.8), x = (i - (stats.length - 1) / 2) * 262 + cx; move(q.g, x, low - 196, Math.max(.01, p)); fade(q.g, (t - 2.2 - i * .16) * 5); move(q.num, 0, -30); move(q.label, 0, 36); });
    fade(el, smooth(t * 3) * (1 - smooth(out))); return out < 1;
  };
  return M;
}
