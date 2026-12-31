// Картинка спички (spichka.js), своя её часть: короткие слова у ног, как «отпустить» у того, кто висит на зубе. Саму спичку, огонь, тени и темноту рисуют комнаты (spichka-ogon.js)
import * as T from './lib/three.js';
const { min, max, sin, cos } = Math, INK = '#f4f1ea', BACK = 'rgb(24 17 12 / .82)'; // как у подписей в view.js

export function makeView(group, m) {
  const V = new T.Vector3(), age = new WeakMap(); let men = [], halves = [], dt = 0;
  // Что сделать этому деду прямо сейчас: значок и два-три слова, или null. Уже зажигали свечу: дальше он знает сам, остаётся только «взяться»
  function advice(o) {
    if (o.dead) return null; if (!m.own(o)) return m.reaches(o) ? ['tap', 'взяться'] : null; if (m.done) return null; const R = m.fire.rod;
    if (m.mode === 'raise') return ['up', 'жми вперёд']; if (R.lit) return m.since < 2.6 ? ['fire', 'к свече'] : null; if (m.held < 2) return m.lonely > 1.2 ? ['two', 'нужен второй'] : null; return m.pair > 2 ? ['fire', 'чиркни о коробок'] : null;
  }
  const draw = (h, people) => { dt = h; men = people.filter(p => !p.bot); halves = []; for (const p of men) { const tip = advice(p.hero), a = age.get(p.hero) ?? { t: 0, tip: null, k: 0 }; if (tip && tip[1] === a.tip?.[1]) a.t += h; else if (tip) { a.t = 0; a.tip = tip; } a.k = max(0, min(1, a.k + (tip && a.t > .15 ? h : -h) / .16)); age.set(p.hero, a); } };
  draw.half = (hero, camera) => { V.set(hero.x, hero.y, -hero.z).project(camera); halves.unshift({ hero, x: (V.x + 1) / 2, y: (1 - V.y) / 2, on: V.z < 1 }); }; // правая половина рисуется первой
  draw.words = (c, { w, h, rem, two }) => { const n = two ? 2 : 1, wide = w / n; halves.forEach((s, i) => { const p = men.find(p => p.hero === s.hero), a = p && age.get(p.hero); if (!a?.k || !s.on) return; c.save(); c.beginPath(); c.rect(i * wide, 0, wide, h); c.clip(); c.translate(i * wide, 0); c.globalAlpha = a.k; say(c, a.tip, a.t, s.x * wide, s.y * h, wide, h, rem, p.color); c.restore(); }); };
  // Одна строка у ног: значок слева, слова справа
  function say(c, [icon, text], t, px, py, w, h, rem, color) {
    const calm = globalThis.Pult?.settings?.calm, bob = calm ? 0 : max(0, sin(t * 5)) * .7 * rem; c.font = `800 ${2.9 * rem}px Unbounded`; c.textAlign = 'left'; c.lineJoin = c.lineCap = 'round'; const wide = c.measureText(text).width, x = min(w - wide - 8 * rem, max(8 * rem, px - (wide - 5 * rem) / 2)), y = min(py + 5.6 * rem, h - 11 * rem), X = x - 4 * rem, Y = y - rem;
    for (const [ink, line] of [[BACK, 2], [color, 1.05]]) {
      c.strokeStyle = c.fillStyle = icon === 'fire' && ink !== BACK ? '#ffc04a' : ink; c.lineWidth = line * rem; c.beginPath();
      if (icon === 'tap') { c.arc(X, Y, (1.95 - bob / rem * .4) * rem, 0, 7); c.stroke(); c.beginPath(); c.arc(X, Y, (line > 1.5 ? .4 : .95) * rem, 0, 7); c.fill(); }
      else if (icon === 'up') { const r = 1.8 * rem, a = Y - bob; c.moveTo(X, a + r); c.lineTo(X, a - r); c.moveTo(X - r * .85, a - r * .15); c.lineTo(X, a - r); c.lineTo(X + r * .85, a - r * .15); c.stroke(); }
      else if (icon === 'two') { for (const s of [-1, 1]) { c.moveTo(X + s * 1.3 * rem + .7 * rem, Y); c.arc(X + s * 1.3 * rem, Y, .7 * rem, 0, 7); } c.stroke(); }
      else { const r = 1.7 * rem, k = calm ? 0 : sin(t * 11) * .16 * rem; c.moveTo(X + k, Y - r * 1.35); c.bezierCurveTo(X + r * .35, Y - r * .6, X + r, Y - r * .1, X + r * .8, Y + r * .55); c.arc(X, Y + r * .35, r * .82, .25, Math.PI - .25); c.bezierCurveTo(X - r, Y - r * .1, X - r * .2, Y - r * .3, X + k, Y - r * 1.35); c.closePath(); if (line > 1.5) c.stroke(); else c.fill(); }
    }
    c.strokeStyle = BACK; c.lineWidth = rem * .8; c.strokeText(text, x, y); c.fillStyle = INK; c.fillText(text, x, y);
  }
  return draw;
}
