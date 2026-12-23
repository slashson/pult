// Пух, искры и обрывки ниток. Живут только временем игры
export class Fx {
  list = []; waves = []; shake = 0; flash = 0;
  constructor(calm) { this.calm = calm; }
  add(n, make) { for (let i = 0; i < n && this.list.length < 240; i++) this.list.push({ age: 0, life: .7, size: 6, vx: 0, vy: 0, g: 0, drag: 2, spin: Math.random() * 6, kind: 'fluff', ...make(i) }); }
  dust(x, y, power = .5) { this.add(3 + Math.round(power * 7), i => ({ x: x + (Math.random() - .5) * 40, y: y - 4, vx: (i % 2 ? 1 : -1) * (40 + Math.random() * 130 * power), vy: -30 - Math.random() * 60, size: 5 + Math.random() * 7, color: '#ffffff', life: .5 + Math.random() * .3 })); }
  pop(x, y, color) { this.shake = this.calm ? 0 : 12; this.add(26, () => { const a = Math.random() * 6.28, v = 120 + Math.random() * 420; return { x, y: y - 35, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 500, size: 6 + Math.random() * 12, color: Math.random() < .5 ? color : '#fff3dc', life: .7 + Math.random() * .5 }; }); }
  stars(x, y, n = 14, color = '#ffd76a') { this.add(n, () => { const a = Math.random() * 6.28, v = 80 + Math.random() * 300; return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 260, size: 7 + Math.random() * 9, color, kind: 'star', life: .6 + Math.random() * .5 }; }); }
  wave(x, y, power = 1) { if (this.calm) return; this.waves.push({ x, y, power, age: 0 }); if (this.waves.length > 6) this.waves.shift(); } // круг искажения, его рисует post.js
  crumbs(x, y, w, color) { this.add(16, () => ({ x: x + (Math.random() - .5) * w, y: y + Math.random() * 20, vx: (Math.random() - .5) * 160, vy: -Math.random() * 160, g: 1300, size: 5 + Math.random() * 9, color, life: .7 + Math.random() * .4 })); }
  trail(x, y, color) { this.add(1, () => ({ x: x + (Math.random() - .5) * 26, y: y + (Math.random() - .5) * 26, vx: (Math.random() - .5) * 40, vy: (Math.random() - .5) * 40, size: 5 + Math.random() * 7, color, kind: Math.random() < .4 ? 'star' : 'fluff', life: .35 + Math.random() * .3 })); }
  streak(x, y) { this.add(9, () => ({ x: x + (Math.random() - .5) * 46, y: y - Math.random() * 20, vy: -90 - Math.random() * 160, size: 4 + Math.random() * 4, color: '#ffe28c', kind: 'line', life: .35 + Math.random() * .2 })); }
  update(dt) {
    this.shake = Math.max(0, this.shake - dt * 40); this.flash = Math.max(0, this.flash - dt * 2.2); for (const w of this.waves) w.age += dt; this.waves = this.waves.filter(w => w.age < .6);
    for (const p of this.list) { p.age += dt; p.vx *= 1 - p.drag * dt; p.vy = p.vy * (1 - p.drag * dt) + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    this.list = this.list.filter(p => p.age < p.life);
  }
  draw(ctx) {
    ctx.save();
    for (const p of this.list) {
      const k = 1 - p.age / p.life; ctx.globalAlpha = Math.min(1, k * 1.6) * (p.kind === 'fluff' ? .8 : 1); ctx.fillStyle = p.color;
      if (p.kind === 'star') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.spin + p.age * 3); ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? p.size * .36 : p.size, a = i * Math.PI / 4; ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k); } ctx.fill(); ctx.restore(); }
      else if (p.kind === 'line') ctx.fillRect(p.x - 2, p.y, 4, 26 * k);
      else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (.5 + k * .5), 0, 7); ctx.fill(); }
    }
    ctx.restore();
  }
}
