// Кухня: то, что шевелится само. Кошка на холодильнике, часы с кукушкой, капля из крана
import { ball, box, hash, line, shape, sheet, TAU } from './world-kit.js';

const soft = k => k * k * (3 - 2 * k), clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;

// Спит клубком, хвост свисает с холодильника. Изредка приоткрывает глаз
export function cat(ctx, c, x, y, t, calm) {
  const breath = Math.sin(t * 1.5) * (calm ? 1.5 : 3), sway = calm ? 0 : Math.sin(t * .9) * 16 + Math.sin(t * 2.3) * 4, peep = clamp(Math.min((t % 11 - 7) / .25, (9.4 - t % 11) / .25)), twitch = t % 5.3 < .22 ? .22 : 0;
  ctx.save(); ctx.translate(x, y);
  ctx.lineCap = 'round'; ctx.strokeStyle = c('#c9683a'); ctx.lineWidth = 30; ctx.beginPath(); ctx.moveTo(96, -26); ctx.bezierCurveTo(166, -34, 150, 60, 146 + sway * .3, 96); ctx.quadraticCurveTo(142 + sway * .6, 142, 118 + sway, 150); ctx.stroke();
  ctx.strokeStyle = c('#f5a05c'); ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(110, -36); ctx.bezierCurveTo(158, -36, 142, 60, 139 + sway * .3, 94); ctx.stroke(); ctx.strokeStyle = c('#fff0d8'); ctx.lineWidth = 28; ctx.beginPath(); ctx.moveTo(124 + sway * .94, 147); ctx.lineTo(117 + sway, 150); ctx.stroke();
  shape(ctx, c('#dd7f45'), `M-150 0 C-164 -60 -110 -${112 + breath} 0 -${122 + breath} C104 -${124 + breath} 146 -70 136 -14 Q132 0 110 0 Z`);
  shape(ctx, c('#ffbf7e', .75), `M-60 -${106 + breath} C0 -${128 + breath} 84 -${118 + breath} 114 -72 C80 -${100 + breath} 10 -${110 + breath} -60 -${106 + breath} Z`);
  for (const k of [0, 1, 2]) line(ctx, c('#a84a2a', .7), 11, 8 + k * 38, -(119 + breath) + k * k * 7, 18 + k * 38, -76 + k * 6);
  ctx.save(); ctx.translate(-104, -54 + breath * .5); ctx.rotate(-.1); // голова на лапах
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 38, -34); ctx.rotate(s * (.25 + (s > 0 ? twitch : 0))); shape(ctx, c('#dd7f45'), 'M-24 14 L0 -40 L24 14 Z'); shape(ctx, c('#ffb7a0'), 'M-12 10 L0 -22 L12 10 Z'); ctx.restore(); }
  ball(ctx, 0, 0, 66, 54, c('#ec9152')); ball(ctx, 0, 20, 36, 26, c('#fff0d8')); for (const k of [-1, 0, 1]) line(ctx, c('#a84a2a', .8), 7, k * 15, -50 + Math.abs(k) * 4, k * 12, -31); shape(ctx, c('#f0604a'), 'M-8 8 H8 L0 17 Z');
  ctx.lineWidth = 4.5; ctx.strokeStyle = c('#4a1c1c'); for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * 28, -7, 11, .3, Math.PI - .3); ctx.stroke(); }
  if (peep) { ctx.save(); ctx.translate(28, -4); ctx.scale(1, peep); ball(ctx, 0, 0, 13, 12, '#d8ff8a'); ball(ctx, -2, 0, 4, 11, '#1a2a1c'); ctx.restore(); }
  ctx.beginPath(); ctx.moveTo(0, 17); ctx.quadraticCurveTo(-2, 27, -13, 26); ctx.moveTo(0, 17); ctx.quadraticCurveTo(2, 27, 13, 26); ctx.lineWidth = 3.5; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = c('#fff0d8', .8); for (const s of [-1, 1]) for (const k of [0, 1]) { ctx.beginPath(); ctx.moveTo(s * 34, 16 + k * 8); ctx.lineTo(s * 84, 8 + k * 17); ctx.stroke(); }
  ctx.restore(); box(ctx, -152, -20, 60, 24, 12, c('#ffd9ae')); box(ctx, -100, -18, 56, 22, 11, c('#ec9152')); ctx.restore();
}

// Стрелки идут, маятник качается, раз в 24 секунды выглядывает кукушка
export function clock(ctx, c, x, y, t, calm) {
  const turn = t / 60 * TAU, out = clamp(Math.min((t % 24 - 9) / .4, (14 - t % 24) / .5)), nod = out && !calm ? Math.max(0, Math.sin(t * TAU / 1.1)) : 0;
  ctx.save(); ctx.translate(x, y);
  ctx.save(); ctx.translate(0, 8); ctx.rotate(Math.sin(t * Math.PI) * (calm ? .06 : .15)); line(ctx, c('#e8a268'), 7, 0, 0, 0, 170); shape(ctx, c('#b5532e'), 'M0 250 C-58 226 -52 172 0 150 C52 172 58 226 0 250 Z'); shape(ctx, c('#ffc48c'), 'M-4 240 C-46 218 -42 178 -4 160 Z'); line(ctx, c('#7c3420'), 3, 0, 160, 0, 240); ctx.restore();
  ctx.save(); ctx.translate(0, -128); for (const [q, L, w] of [[turn / 12 - .9, 46, 11], [turn + 1.1, 72, 7]]) { ctx.save(); ctx.rotate(q); shape(ctx, c('#3a1418'), `M${-w / 2} 10 L${-w * .8} ${-L * .55} L0 ${-L} L${w * .8} ${-L * .55} L${w / 2} 10 Z`); ctx.restore(); } ball(ctx, 0, 0, 9, 9, c('#e4573f')); ctx.restore();
  // ставни и птица
  ctx.save(); ctx.translate(0, -306);
  if (out) { ctx.save(); ctx.translate(-4 - soft(out) * 20, 4 + nod * 5); ctx.scale(soft(out) * .4 + .6, soft(out) * .4 + .6); ctx.rotate(nod * .18); shape(ctx, c('#4fa3b8'), 'M34 14 C20 34 -22 34 -30 6 C-36 -22 -10 -36 6 -26 C22 -18 24 0 40 2 Z'); ball(ctx, -10, -8, 18, 17, c('#7fd0d8')); shape(ctx, c('#ffcf48'), `M-26 ${-10 - nod * 3} L-52 ${-6 - nod * 7} L-26 0 Z M-26 -3 L${-48 + nod * 4} ${2 + nod * 9} L-24 4 Z`); ball(ctx, -14, -12, 4.5, 4.5, c('#1a2a30')); ball(ctx, -15, -14, 1.6, 1.6, '#ffffff'); ctx.restore(); }
  for (const s of [-1, 1]) { ctx.save(); ctx.translate(s * 38, 0); ctx.scale(1 - soft(out) * 1.5, 1); shape(ctx, c('#d6834e'), s < 0 ? 'M0 32 V-8 Q4 -34 37 -38 V32 Z' : 'M0 32 V-8 Q-4 -34 -37 -38 V32 Z'); ball(ctx, -s * 15, 2, 5, 5, c('#e4573f')); ctx.restore(); }
  ctx.restore(); ctx.restore();
}

export function drop(ctx, x, y, fall, t) {
  const k = t % 2.4 / 2.4, grow = clamp(k / .62), down = clamp((k - .62) / .16), ring = clamp((k - .78) / .22); ctx.save(); ctx.translate(x, y);
  if (!ring) { ctx.translate(0, down * down * fall); const s = 9 * soft(grow); shape(ctx, 'rgba(190,240,255,.9)', `M0 ${-s * 1.9} C${s * .4} ${-s} ${s} ${-s * .4} ${s} ${s * .2} C${s} ${s * 1.3} ${-s} ${s * 1.3} ${-s} ${s * .2} C${-s} ${-s * .4} ${-s * .4} ${-s} 0 ${-s * 1.9} Z`); ball(ctx, -s * .3, s * .1, s * .25, s * .35, '#ffffff'); }
  else { ctx.strokeStyle = `rgba(200,244,255,${.8 * (1 - ring)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, fall + 4, 8 + ring * 40, 2 + ring * 7, 0, 0, TAU); ctx.stroke(); }
  ctx.restore();
}

// Искорка: светлая точка с ореолом, одна заготовка на все
const sparks = new Map();
export function spark(hex, rgb) {
  let s = sparks.get(hex); if (s) return s; s = sheet(48, 48); const g = s.getContext('2d'), f = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  f.addColorStop(0, `rgba(255,255,255,1)`); f.addColorStop(.12, `rgba(${rgb},.95)`); f.addColorStop(.35, `rgba(${rgb},.28)`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(0, 0, 48, 48); sparks.set(hex, s); return s;
}
// Пылинки муки и пряностей плывут по свету. lights: огни в координатах экрана, от них пылинка светлеет
export function dust(ctx, cam, t, lights, seed, calm, lift) {
  const span = cam.w + 200, n = calm ? 26 : 46;
  for (let i = 0; i < n; i++) {
    const p = .5 + hash(i, seed, 1) * .75, v = 9 + hash(i, seed, 2) * 22, x = ((hash(i, seed, 3) * 4000 + Math.sin(t * .4 + i) * 40 + t * (hash(i, 5) - .4) * 14 - cam.x * p) % span + span) % span - 100, y = ((hash(i, seed, 4) * 3000 - t * v - (cam.y - lift) * p) % 1240 + 1240) % 1240 - 80;
    let near = 0, warm = 0; for (const l of lights) { const d = 1 - Math.hypot(x - l.x, y - l.y) / l.r; if (d > near) { near = d; warm = l.color[0] > l.color[2]; } }
    const a = (.10 + near * 1.15) * (.55 + .45 * Math.sin(t * (1 + hash(i, 7)) + i * 2)); if (a < .04) continue;
    const s = 9 + hash(i, seed, 6) ** 2 * 26; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(warm || !near ? spark('w', '255,206,120') : spark('c', '176,236,255'), x - s / 2, y - s / 2, s, s);
  }
  ctx.globalAlpha = 1;
}
