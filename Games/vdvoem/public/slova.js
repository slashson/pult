// Короткие слова у ног своего деда, поверх картинки: значок и два-три слова, как «отпустить» у того, кто висит на зубе. Для механик карт: makeSlova({ advice, icons }) отдаёт { draw, half, words }, их зовут из одноимённых мест картинки.
// advice(hero): [значок, слова, цвет?] или null. icons: свои значки, имя: (c, X, Y, rem, t, calm, back) => нарисовать путь; back: идёт тёмная подложка
const { min, max, sin } = Math, INK = '#f4f1ea', BACK = 'rgb(24 17 12 / .82)'; // как у подписей в view.js
const ICONS = {
  tap(c, X, Y, rem, t, calm, back) { const bob = calm ? 0 : max(0, sin(t * 5)) * .28 * rem; c.arc(X, Y, 1.95 * rem - bob, 0, 7); c.stroke(); c.beginPath(); c.arc(X, Y, (back ? .4 : .95) * rem, 0, 7); c.fill(); },
  up(c, X, Y, rem, t, calm) { const r = 1.8 * rem, a = Y - (calm ? 0 : max(0, sin(t * 5)) * .7 * rem); c.moveTo(X, a + r); c.lineTo(X, a - r); c.moveTo(X - r * .85, a - r * .15); c.lineTo(X, a - r); c.lineTo(X + r * .85, a - r * .15); c.stroke(); },
  two(c, X, Y, rem) { for (const s of [-1, 1]) { c.moveTo(X + s * 1.3 * rem + .7 * rem, Y); c.arc(X + s * 1.3 * rem, Y, .7 * rem, 0, 7); } c.stroke(); },
};
export function makeSlova({ advice, icons = {} }, V) { // V: пустой T.Vector3, чтобы не тянуть three сюда
  const age = new WeakMap(), all = { ...ICONS, ...icons }; let men = [], halves = [];
  function say(c, [icon, text, tint], t, px, py, w, h, rem, color) {
    const calm = !!globalThis.Pult?.settings?.calm; c.font = `800 ${2.9 * rem}px Unbounded`; c.textAlign = 'left'; c.lineJoin = c.lineCap = 'round'; const wide = c.measureText(text).width, x = min(w - wide - 8 * rem, max(8 * rem, px - (wide - 5 * rem) / 2)), y = min(py + 5.6 * rem, h - 11 * rem);
    for (const [ink, line] of [[BACK, 2], [tint ?? color, 1.05]]) { c.strokeStyle = c.fillStyle = ink; c.lineWidth = line * rem; c.beginPath(); all[icon]?.(c, x - 4 * rem, y - rem, rem, t, calm, ink === BACK); }
    c.strokeStyle = BACK; c.lineWidth = rem * .8; c.strokeText(text, x, y); c.fillStyle = INK; c.fillText(text, x, y);
  }
  return {
    draw(dt, people) { men = people.filter(p => !p.bot); halves = []; for (const p of men) { const tip = advice(p.hero), a = age.get(p.hero) ?? { t: 0, tip: null, k: 0 }; if (tip && tip[1] === a.tip?.[1]) a.t += dt; else if (tip) { a.t = 0; a.tip = tip; } a.k = max(0, min(1, a.k + (tip && a.t > .15 ? dt : -dt) / .16)); age.set(p.hero, a); } },
    half(hero, camera) { V.set(hero.x, hero.y, -hero.z).project(camera); halves.unshift({ hero, x: (V.x + 1) / 2, y: (1 - V.y) / 2, on: V.z < 1 }); }, // правая половина рисуется первой
    words(c, { w, h, rem, two }) { const n = two ? 2 : 1, wide = w / n; halves.forEach((s, i) => { const p = men.find(p => p.hero === s.hero), a = p && age.get(p.hero); if (!a?.k || !s.on) return; c.save(); c.beginPath(); c.rect(i * wide, 0, wide, h); c.clip(); c.translate(i * wide, 0); c.globalAlpha = a.k; say(c, a.tip, a.t, s.x * wide, s.y * h, wide, h, rem, p.color); c.restore(); }); },
  };
}
