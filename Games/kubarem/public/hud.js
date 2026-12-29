// Надписи на телевизоре. Дорога на экране идёт снизу вверх, поэтому и полоса гонки стоит слева снизу вверх: там всегда пусто, а верх кадра, где дорога впереди, чистый
const el = (cls, parent) => { const e = document.createElement('div'); e.className = cls; parent.append(e); return e; };
const PIPS = { 1: [4], 2: [2, 6], 3: [2, 4, 6], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8], 7: [0, 2, 3, 4, 5, 6, 8], 8: [0, 1, 2, 3, 5, 6, 7, 8] };
export const die = n => `<svg viewBox="0 0 30 30">${(PIPS[n] ?? PIPS[1]).map(i => `<circle cx="${7 + i % 3 * 8}" cy="${7 + Math.floor(i / 3) * 8}" r="${n > 5 ? 2.9 : n === 1 ? 4.6 : 3.4}"/>`).join('')}</svg>`;

// Раздвигает надписи, чтобы не налезали друг на друга и на героев. list: [{ of, x, y, w, h }], середина по x и верх по y. solid: что закрывать нельзя, в тех же мерах.
// Занято: встаёт на ближайшее свободное место, охотнее ниже, чем выше. low: ниже этого нельзя, и если места нет, none: надпись прячем
const STAY = 4; // во сколько раз дороже уйти с места, где надпись уже стоит: иначе соседи скачут
export function spread(list, high, solid = [], gap = 4) {
  const set = [];
  for (const a of [...list].sort((p, q) => p.y - q.y)) {
    const walls = [...set, ...solid.filter(s => s.of !== a.of)].filter(b => Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap), free = y => y >= (a.low ?? 0) && y + a.h <= high && !walls.some(b => y < b.y + b.h + gap - .01 && b.y < y + a.h + gap - .01), cost = y => (y < a.y ? (a.y - y) * 3 : y - a.y) + (a.was === undefined ? 0 : Math.abs(y - a.y - a.was) * STAY);
    const spots = [Math.min(a.y, high - a.h), ...walls.flatMap(b => [b.y + b.h + gap, b.y - a.h - gap])].filter(free).sort((p, q) => cost(p) - cost(q)); a.none = !spots.length && a.low !== undefined; a.y = spots[0] ?? Math.min(a.y, high - a.h); if (!a.none) set.push(a);
  }
  return list;
}
// at: где надпись стояла бы одна. Отступ от этого места меняется плавно, поэтому соседи расходятся, а не прыгают
const put = (e, x, y, at) => { const d = y - at; e.off = e.live ? e.off + (d - e.off) * .25 : d; e.live = true; e.style.transform = `translate3d(${x.toFixed(1)}px, ${(at + e.off).toFixed(1)}px, 0) translate(-50%, 0)`; return at + e.off; }, text = (e, s) => { if (e.said !== s) { e.said = s; e.textContent = s; e.wide = e.offsetWidth; e.tall = e.offsetHeight; } };

export class Hud {
  constructor(root) { this.root = root; this.bar = el('way', root); el('flag', this.bar); this.men = new Map(); this.dots = []; this.top = el('top', root); this.big = el('big', this.top); this.small = el('small', this.top); }
  // men: [{ seat, name, number, color, place, part, x, y, feet, show, tip }]. place: 0 на разминке, там мест ещё нет. t: время забега, с. part: доля пути 0…1. x, y: точка на полу под героем в долях экрана, feet: его подошвы, в прыжке они выше. bots: доли пути
  draw({ men, bots, big = '', small = '', t = 0 }) {
    const W = innerWidth, H = innerHeight, rem = Math.min(W / 192, H / 108), high = 56 * rem, gap = 7 * rem; if (this.rem !== rem) { this.rem = rem; this.big.said = this.small.said = null; for (const m of this.men.values()) m.name.said = m.tip.said = null; }
    text(this.big, big); text(this.small, small);
    for (const [seat, m] of this.men) if (!men.some(q => q.seat === seat)) { for (const e of [m.chip, m.name, m.tip, m.tail]) e.remove(); this.men.delete(seat); }
    while (this.dots.length > bots.length) this.dots.pop().remove(); bots.forEach((part, i) => { const d = this.dots[i] ??= el('dot', this.bar); d.style.transform = `translate3d(0, ${-part * high}px, 0)`; });
    const spots = men.map(q => ({ q, y: q.part * high })).sort((a, b) => a.y - b.y || b.q.place - a.q.place); // фишки не налезают друг на друга, порядок сохраняется
    for (let k = 1; k < spots.length; k++) spots[k].y = Math.max(spots[k].y, spots[k - 1].y + gap); for (let k = spots.length - 1; k >= 0; k--) spots[k].y = Math.min(spots[k].y, high - gap * (spots.length - 1 - k));
    const names = [], tips = [], bodies = [], heads = [], cap = big || small ? (big ? this.big.tall : 0) + (small ? this.small.tall : 0) + rem * 4 : 0, wide = Math.max(big ? this.big.wide : 0, small ? this.small.wide : 0); // cap: докуда сверху занято надписью, имена и облачка на неё не лезут
    if (cap) { bodies.push({ x: W / 2, y: 0, w: wide, h: cap }); heads.push({ x: W / 2, y: H - cap, w: wide, h: cap }); }
    for (const { q, y } of spots) {
      let m = this.men.get(q.seat); if (!m) this.men.set(q.seat, m = { chip: el('chip', this.bar), tail: el('tail', this.root), name: el('name', this.root), tip: el('tip', this.root) });
      const look = `${q.number}${q.color}${q.place}`; if (m.look !== look) { m.look = look; for (const e of [m.chip, m.name, m.tip, m.tail]) e.style.setProperty('--c', q.color); m.chip.innerHTML = `<i>${die(q.number)}</i>${q.place ? `<b>${q.place}<small>-е</small></b>` : ''}`; }
      m.chip.style.transform = `translate3d(0, ${-y}px, 0)`; text(m.name, q.name); if (q.tip) text(m.tip, q.tip);
      const feet = (q.feet ?? q.y) * H, x = Math.max(m.name.wide / 2 + rem, Math.min(W - m.name.wide / 2 - rem, q.x * W)), here = q.x > -.05 && q.x < 1.05 && q.y > 0 && q.y < 1.02, size = (q.size ?? .07) * H; m.name.classList.toggle('on', !!q.show && here); m.name.live &&= !!q.show && here; if (!q.tip || !here) { m.tip.live = false; for (const e of [m.tip, m.tail]) e.classList.remove('on'); }
      if (here) { bodies.push({ of: q.seat, x: q.x * W, y: q.y * H - size * 1.05, w: size, h: size * 1.5 }); heads.push({ of: q.seat, x: q.x * W, y: H - feet - size * .4, w: size, h: size * 1.6 }); }
      if (q.show && here) names.push({ of: q.seat, e: m.name, was: m.name.live ? m.name.aim : undefined, x, y: q.y * H + size * .5, at: q.y * H + size * .5, w: m.name.wide, h: m.name.tall }); if (q.tip && here) tips.push({ of: q.seat, e: m.tip, was: m.tip.live ? m.tip.aim : undefined, tail: m.tail, head: feet - size * 1.2, x: Math.max(m.tip.wide / 2 + rem, Math.min(W - m.tip.wide / 2 - rem, q.x * W)), y: H - feet + size * 1.25, at: H - feet + size * 1.25, low: H - feet + size * 1.25 - 1, w: m.tip.wide, h: m.tip.tall });
    }
    for (const a of spread(names, H - rem, bodies)) { a.e.aim = a.y - a.at; put(a.e, a.x, a.y, a.at); }
    for (const a of spread(tips, H - rem, heads)) { if (a.none) a.e.shut = t + .4; const open = !(a.e.shut > t); for (const e of [a.e, a.tail]) e.classList.toggle('on', open); if (!open) { a.e.live = false; continue; } a.e.aim = a.y - a.at; const y = put(a.e, a.x, H - a.y - a.h, a.head - rem * 2 - a.h); a.tail.style.transform = `translate3d(${a.x.toFixed(1)}px, ${(y + a.h).toFixed(1)}px, 0)`; a.tail.style.height = `${Math.max(0, a.head - y - a.h).toFixed(0)}px`; } // подсказки раздвигаются вверх, поэтому считаем их от низа. Хвостик до героя идёт под чужими облачками. Между кубиком и верхней надписью не влезло: прячем, кубик важнее слов, и возвращаем, когда место есть уже 0,4 с
  }
}
