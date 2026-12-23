// Поле на телефоне. Повёл пальцем: стрелка на телевизоре. Держишь: копится сила. Отпустил: толчок. Коротко коснулся: упор.
const pad = document.getElementById('pad'), ink = document.getElementById('ink'), ctx = ink.getContext('2d'), help = document.getElementById('help').children;
const DEAD = 14, REACH = 84, FULL = 1100, TAP = 260;   // пикселей до стрелки, длина поводка, мс до полной силы (как CHARGE в numbers.js), мс на касание
const WORDS = { push: ['Веди и отпускай', 'Держи дольше: удар сильнее', 'Коротко коснись: упор'], nuts: ['Кидай орехи', 'Веди в сторону чужой кружки', 'и отпускай'] };
let mode = 'push', f = null; // f: палец {id, x0, y0, x, y, t0, a, t, trail}

Phone.on('data', d => { mode = WORDS[d?.mode] ? d.mode : 'push'; WORDS[mode].forEach((w, i) => { help[i].textContent = w; }); });

function down(e) { if (f) return; f = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now(), a: null, sent: 0, full: false, trail: [] }; try { pad.setPointerCapture(e.pointerId); } catch { /* палец уже поднят */ } pad.classList.add('on'); requestAnimationFrame(draw); }
function move(e) {
  if (!f && e.buttons & 1) down(e); if (!f || e.pointerId !== f.id) return; // палец лежал ещё до старта
  const now = performance.now(); f.x = e.clientX; f.y = e.clientY; f.trail.push([now, f.x, f.y]); while (f.trail.length > 2 && now - f.trail[0][0] > 110) f.trail.shift();
  let dx = f.x - f.x0, dy = f.y - f.y0; const d = Math.hypot(dx, dy); if (d < DEAD && f.a === null) return;
  if (d > REACH) { f.x0 = f.x - dx / d * REACH; f.y0 = f.y - dy / d * REACH; } // поводок: повернул палец, и стрелка повернулась сразу
  if (f.a === null) f.t = now; if (d > 6) f.a = Math.atan2(dy, dx); if (now - f.sent > 33) say(now);
}
const say = now => { f.sent = now; Phone.send({ k: 'aim', a: +f.a.toFixed(3) }); };
function up(e) {
  if (!f || e.pointerId !== f.id) return; const g = f, now = performance.now(); stop();
  if (g.a === null) { if (now - g.t0 < TAP) { Phone.send({ k: 'tap' }); Phone.vibrate(25); } return; }
  const [t, x, y] = g.trail[0] ?? [now, g.x, g.y], speed = Math.hypot(g.x - x, g.y - y) / Math.max(16, now - t); // пикселей за мс
  Phone.send({ k: 'go', a: +g.a.toFixed(3), f: +Math.min(1, speed / 1.6).toFixed(2) }); Phone.vibrate(g.full ? 60 : 20);
}
function stop() { f = null; pad.classList.remove('on'); }
const off = e => { if (f && e.pointerId === f.id) { stop(); Phone.send({ k: 'off' }); } };
pad.addEventListener('pointerdown', down); pad.addEventListener('pointermove', move); pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', off);
addEventListener('touchmove', e => e.preventDefault(), { passive: false });

function draw(now) {
  const k = devicePixelRatio, w = Math.round(ink.clientWidth * k), h = Math.round(ink.clientHeight * k); if (ink.width !== w || ink.height !== h) { ink.width = w; ink.height = h; } ctx.setTransform(k, 0, 0, k, 0, 0); ctx.clearRect(0, 0, w, h); if (!f) return;
  if (f.a !== null) {
    if (now - f.sent > 300) say(now); const c = mode === 'push' ? Math.min(1, (now - f.t) / FULL) : .3; if (c === 1 && !f.full) { f.full = true; Phone.vibrate(35); }
    const r = pad.getBoundingClientRect(), long = 60 + 110 * c, wide = 14 + 22 * c, hot = `hsl(${46 - 40 * c} 100% ${72 - 12 * c}%)`; ctx.save(); ctx.translate(f.x0 - r.left, f.y0 - r.top); ctx.rotate(f.a); ctx.fillStyle = ctx.strokeStyle = hot; ctx.lineWidth = wide; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(long, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(long + wide * 1.9, 0); ctx.lineTo(long - 4, -wide * 1.35); ctx.lineTo(long - 4, wide * 1.35); ctx.fill(); ctx.restore();
  }
  requestAnimationFrame(draw);
}
