// Картинка банки «Погреба» (banka.js), своя её часть: деды проседают вместе с мятой крышкой, свет из форточки заливает экран, и на нём итог. Саму банку, пену, струю и форточку рисует карта (pogreb-*.js).
import * as T from './lib/three.js';
import { calm as still, makeItog, many } from './itog-vid.js';
const { min, max } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), soft = v => { v = clamp(v); return v * v * (3 - 2 * v); };

export function makeView(group, m) {
  const itog = makeItog({ key: 'pogreb', title: 'Вылетели в форточку', best: 'Раньше вылетали за', foot: 'На улице минус двадцать. Вернулись греться', list: s => [['krysha', s.hits, many(s.hits, 'удар по крышке', 'удара по крышке', 'ударов по крышке')], ['chih', s.chih, many(s.chih, 'чих', 'чиха', 'чихов')], ['zub', s.zub, many(s.zub, 'бросок зубом', 'броска зубом', 'бросков зубом')]] });
  const { vent } = m.brew, V = new T.Vector3(), GLOW = new T.Vector3((vent.x0 + vent.x1) / 2, (vent.y0 + vent.y1) / 2, -(vent.z + 10)); let spots = [], was = 'calm', names = '';
  const draw = (dt, people) => {
    spots = []; const own = people.filter(p => !p.bot); names = own.map(p => p.label).join(' и '); m.duo = own.length > 1;
    // Кто на крышке, тот вместе с ней: ноги на ней, а не там, где она была. В полёте тень под ногами прячем: крышка наклонная
    for (const p of people) { const o = p.hero, drop = m.sway(o); if (drop) { p.body.position.y += drop; p.shade.position.y += drop; } if (o.held?.by === m && m.mode === 'fly') { p.body.position.y = o.y; p.shade.position.y = -60; } }
    if (m.mode !== was) { if (m.mode === 'card') { const { had, fresh } = itog.settle(m.card, names); m.fresh = !!(had && fresh); } was = m.mode; }
  };
  draw.half = (hero, camera) => { V.copy(GLOW).project(camera); spots.unshift(V.z < 1 ? { x: clamp((V.x + 1) / 2), y: clamp((1 - V.y) / 2) } : { x: .5, y: .5 }); }; // где на этой половине форточка: оттуда и слепит. Правая половина рисуется первой
  draw.words = (c, { w, h, rem, two }) => {
    const k = m.brew.white; if (k <= .001) return; const tone = still() ? '214 224 236' : '240 246 255'; c.save(); // зимний свет холоднее, чем из-за двери «Зала»
    if (m.mode === 'fly') { const n = two ? 2 : 1, wide = w / n; for (let i = 0; i < n; i++) { const s = spots[i] ?? { x: .5, y: .5 }, cx = (i + s.x) * wide, cy = s.y * h, g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(max(s.x, 1 - s.x) * wide, max(s.y, 1 - s.y) * h)); for (let j = 0; j <= 12; j++) g.addColorStop(j / 12, `rgb(${tone} / ${soft(k * 1.7 - .7 * soft(j / 12)).toFixed(4)})`); c.save(); c.beginPath(); c.rect(i * wide, 0, wide, h); c.clip(); c.fillStyle = g; c.fillRect(i * wide, 0, wide, h); c.restore(); } c.restore(); return; }
    c.globalAlpha = k; c.fillStyle = `rgb(${tone})`; c.fillRect(0, 0, w, h); itog.draw(c, { w, h, rem }, m.mode === 'card' ? m.time : 99, m.mode === 'back' ? clamp(1 - m.time / .28) : 1); c.restore();
  };
  return draw;
}
