// Итог комнаты на белом свету: заголовок, время, рекорд, три строки счёта и что дальше. Общий для двери «Зала» (dver-vid.js), банки «Погреба» (banka-vid.js) и часов «Золотого часа» (strelka-vid.js).
// makeItog({ key, title, best, foot, list }): key: под каким именем рекорд лежит в «Пульте», best: начало строки «Раньше выходили за», list(score): строки [значок, сколько, слова], foot: последняя строка или функция, которая её скажет.
// settle(card, names): посчитать рекорд, card { time, … }. fresh: рекорд побит. draw(c, view, t, alpha): t сколько итог уже на экране, строки выскакивают по одной
export const INK = '#2a1b10', RED = '#c8372d', GOLD = '#c98512', PAPER = '#fff1d2';
const { sin, cos, min, max, floor, PI } = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v));
export const clock = s => `${floor(s / 60)}:${String(floor(s % 60)).padStart(2, '0')}`, many = (n, one, few, lots) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 || b === 0 || b > 4 ? lots : b === 1 ? one : few; };
export const calm = () => !!globalThis.Pult?.settings?.calm;
const ICON = {
  chih(c, t) { c.beginPath(); for (const [i, a] of [-.62, -.31, 0, .31, .62].entries()) { const r = i % 2 ? 2.3 : 2.9, k = .25 * sin(t * 9 + i); c.moveTo(-1.6 + cos(a) * .8, sin(a) * .8); c.lineTo(-1.6 + cos(a) * (r + k + .4), sin(a) * (r + k + .4)); } c.lineWidth = .62; c.stroke(); c.beginPath(); c.arc(-2, 0, .62, 0, 7); c.fill(); },
  zub(c, t) { c.rotate(.12 * sin(t * 3)); c.beginPath(); c.moveTo(-1.5, -1.5); c.bezierCurveTo(-1.2, -2.5, -.4, -1.9, 0, -1.8); c.bezierCurveTo(.4, -1.9, 1.2, -2.5, 1.5, -1.5); c.bezierCurveTo(1.8, -.3, 1.1, .2, 1, 1.2); c.bezierCurveTo(.9, 2.3, .4, 2.2, .3, 1.2); c.bezierCurveTo(.2, .4, -.2, .4, -.3, 1.2); c.bezierCurveTo(-.4, 2.2, -.9, 2.3, -1, 1.2); c.bezierCurveTo(-1.1, .2, -1.8, -.3, -1.5, -1.5); c.fillStyle = GOLD; c.fill(); c.lineWidth = .4; c.stroke(); },
  robot(c, t) { c.beginPath(); c.arc(0, 0, 2.2, 0, 7); c.fill(); c.fillStyle = PAPER; c.beginPath(); c.arc(0, 0, 1.25, 0, 7); c.fill(); c.fillStyle = RED; c.beginPath(); c.arc(1.1 * sin(t * 2.4), -.1, .42, 0, 7); c.fill(); },
  // Часы идут назад: стрелка по кругу, а по краю стрелочка в обратную сторону
  nazad(c, t) { c.beginPath(); c.arc(0, 0, 2.35, -2.2, 2.75); c.lineWidth = .56; c.stroke(); c.beginPath(); c.moveTo(-2.5, -2.75); c.lineTo(-1.35, -1.95); c.lineTo(-2.55, -1.05); c.closePath(); c.fill(); c.save(); c.rotate(-t * 1.7); c.beginPath(); c.moveTo(0, .35); c.lineTo(0, -1.5); c.strokeStyle = RED; c.lineWidth = .5; c.stroke(); c.restore(); c.beginPath(); c.moveTo(0, 0); c.lineTo(.85, .5); c.lineWidth = .5; c.stroke(); },
  // Крышку вспучило, она дышит, из-под края брызжет
  krysha(c, t) { const up = .9 + .35 * sin(t * 7); c.beginPath(); c.moveTo(-2.5, .1); c.quadraticCurveTo(0, -up * 2.4, 2.5, .1); c.lineTo(2.5, 1.5); c.lineTo(-2.5, 1.5); c.closePath(); c.fillStyle = GOLD; c.fill(); c.lineWidth = .5; c.stroke(); c.beginPath(); for (const x of [-1.5, -.5, .5, 1.5]) { c.moveTo(x, .45); c.lineTo(x, 1.4); } c.lineWidth = .34; c.stroke(); c.beginPath(); for (const s of [-1, 1]) { c.moveTo(s * 2.9, -.2); c.lineTo(s * 3.6, -1 - .3 * sin(t * 7)); } c.lineWidth = .5; c.stroke(); },
};

export function makeItog({ key, title, best = 'Раньше выходили за', foot, list }) {
  let score = null;
  // Рекорд хранит «Пульт». Без него (в проверках) его просто нет
  function settle(card, names = '') { const s = globalThis.Pult?.storage, old = s?.get?.(key, null), had = Number.isFinite(old?.best) ? old : null, fresh = !had || card.time < had.best; try { s?.set?.(key, { best: fresh ? card.time : had.best, who: fresh ? names : had.who ?? '', n: (had?.n ?? 0) + 1 }); } catch { /* память полна: рекорд останется прежним */ } score = { ...card, had, fresh }; return score; }
  function draw(c, { w, h, rem }, t, alpha = 1) {
    if (!score) return; const still = calm(); c.translate(w / 2, h / 2); c.scale(rem, rem); c.textAlign = 'center'; c.lineJoin = c.lineCap = 'round'; c.globalAlpha = 1;
    const pop = from => { const u = clamp((t - from) / .34); return still ? u : u <= 0 ? 0 : 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2; }, at = (px, py, from, f) => { const s = pop(from), u = clamp((t - from) / .16); if (u <= 0) return; c.save(); c.translate(px, py); c.scale(still ? 1 : s, still ? 1 : s); c.globalAlpha = u * alpha; f(); c.restore(); };
    const say = (text, size, color = INK, font = 'Unbounded', weight = 800, room = 180) => { c.font = `${weight} ${size}px ${font}`; const k = min(1, room / max(1, c.measureText(text).width)); if (k < 1) c.scale(k, k); c.fillStyle = color; c.fillText(text, 0, 0); };
    at(0, -27, .12, () => say(title, 10.5)); at(0, -5, .5, () => say(clock(score.time), 20));
    const old = score.had; at(0, 6, .85, () => say(!old ? 'Первый раз, значит, рекорд' : score.fresh ? `${best} ${clock(old.best)}` : `Рекорд ${clock(old.best)}${old.who ? `, ${old.who}` : ''}`, 4.4, INK, '"Golos Text"', 700));
    c.font = '800 20px Unbounded'; if (old && score.fresh) at(c.measureText(clock(score.time)).width / 2 + 21, -17, 1.15, () => { c.rotate(-.14); const g = 13; c.strokeStyle = RED; c.lineWidth = .9; c.strokeRect(-g - 6, -4.4, 2 * g + 12, 7.6); c.translate(0, 1.2); say('НОВЫЙ РЕКОРД', 3.5, RED, 'Unbounded', 800, 34); });
    list(score).forEach(([icon, n, text], i) => at((i - 1) * 46, 26, 1.2 + i * .22, () => { c.save(); c.font = '800 8.4px Unbounded'; const half = c.measureText(String(n)).width / 2; c.translate(-4.4 - half + 1, -3); c.scale(1.6, 1.6); c.strokeStyle = c.fillStyle = INK; ICON[icon](c, still ? 0 : t); c.restore(); c.save(); c.translate(3, 0); say(String(n), 8.4); c.restore(); c.translate(0, 7); say(text, 3.9, INK, '"Golos Text"', 700, 44); }));
    at(0, 45, 2.1, () => { c.globalAlpha *= .62; say(typeof foot === 'function' ? foot() : foot, 3.4, INK, '"Golos Text"', 700); });
  }
  return { settle, draw, get score() { return score; } };
}
