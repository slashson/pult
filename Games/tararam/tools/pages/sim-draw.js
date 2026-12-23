// Рисует полигон линиями: только то, что лежит в полях sim. Нужен проверочным страницам, в игру не входит.
import { hitBox } from '/sim-hits.js';
const C = ['#ff7a2f', '#38b6ff'], TAU = Math.PI * 2;

export function draw(ctx, sim, { w, h, trails = [], names = true } = {}) {
  const { cam, level } = sim, k = h / cam.h, line = (pts, close) => {
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); if (close) ctx.closePath();
  };
  const x0 = cam.x - w / k / 2 - 200, x1 = cam.x + w / k / 2 + 200, near = t => (t.r ?? t.x) > x0 && (t.l ?? t.x) < x1;
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#f4f1ea'; ctx.fillRect(0, 0, w, h); ctx.setTransform(k, 0, 0, k, w / 2 - cam.x * k, h / 2 - cam.y * k);
  ctx.lineWidth = 1; ctx.strokeStyle = '#e2ddd0';
  for (let x = Math.floor(x0 / 60) * 60; x < x1; x += 60) line([[x, cam.y - 900], [x, cam.y + 900]]), ctx.stroke();
  for (let y = Math.floor((cam.y - 900) / 60) * 60; y < cam.y + 900; y += 60) line([[x0, y], [x1, y]]), ctx.stroke();
  ctx.lineWidth = 4;
  for (const s of level.solids) {
    line(s.pts, true); ctx.fillStyle = s.mat === 'main' ? '#c9d6c3' : '#dccbb0'; ctx.fill(); ctx.strokeStyle = '#5c6b57'; ctx.stroke();
  }
  ctx.strokeStyle = '#a5682a'; ctx.lineWidth = 8; for (const l of level.ledges) line(l.pts), ctx.stroke();
  if (sim.run) {
    ctx.lineWidth = 2; const per = sim.run.speed * 60 / sim.run.bpm;
    for (let n = Math.floor((x0 - sim.run.from) / per); sim.run.from + n * per < x1; n++) {
      const x = sim.run.from + n * per; ctx.strokeStyle = n % 4 ? '#0002' : '#0007';
      line([[x, cam.y - 700], [x, cam.y + 700]]); ctx.stroke(); ctx.fillStyle = '#0008'; ctx.font = '22px sans-serif';
      ctx.fillText(n, x + 5, cam.y - cam.h / 2 + 90);
    }
  }
  for (const z of level.zones) {
    ctx.strokeStyle = z.type === 'kill' ? '#f004' : '#00f5'; ctx.lineWidth = 3; ctx.strokeRect(z.x - z.w / 2, z.y - z.h, z.w, z.h);
  }
  for (const t of sim.things) if (near(t)) thing(ctx, sim, t, line, names);
  if (sim.chase) {
    ctx.fillStyle = '#3338';
    if (level.chase.dir === 'up') ctx.fillRect(x0, sim.chase.y, x1 - x0, 2000); else ctx.fillRect(x0, cam.y - 900, sim.chase.x - x0, 1800);
  }
  if (sim.wave) { ctx.strokeStyle = '#d0f'; ctx.lineWidth = 14; ctx.beginPath(); ctx.arc(sim.wave.x, sim.wave.y, sim.wave.r, 0, TAU); ctx.stroke(); }
  trails.forEach((tr, i) => { ctx.strokeStyle = C[i] + '99'; ctx.lineWidth = 3; line(tr); ctx.stroke(); });
  sim.heroes.forEach((q, i) => hero(ctx, q, C[i])); if (sim.boss) boss(ctx, sim.boss);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#222'; ctx.font = '20px sans-serif';
  ctx.fillText(`доля ${sim.beat.toFixed(1)}  ноты ${sim.notes}  сила ${sim.meter.toFixed(2)}${sim.power ? ` кураж ${sim.power.toFixed(1)}` : ''}  отметка ${sim.checkpoint}  ${sim.phase}  вид ${cam.h.toFixed(0)}  погоня ${sim.near.toFixed(2)}  ${sim.heroes.map((q, i) => `${q.pose} ${Math.hypot(q.vx, q.vy).toFixed(0)} (${(q.x / 60).toFixed(1)}, ${(-q.y / 60).toFixed(1)}) ${sim.hint(i)}`).join(' | ')}`, 20, 30);
}

function boss(ctx, b) {
  ctx.save(); ctx.translate(b.x, b.y); ctx.lineWidth = b.open ? 10 : 4; ctx.strokeStyle = b.open ? '#e00' : '#222'; ctx.fillStyle = '#3a2166cc';
  ctx.beginPath(); ctx.roundRect(-75, -190, 150, 190, 60); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.fillRect(b.face * 40 - 10, -150, 20, 20); ctx.restore();
  ctx.fillStyle = '#222'; ctx.font = '26px sans-serif'; ctx.fillText(`${b.pose} осталось ${b.left}`, b.x - 70, b.y - 200);
  if (b.aim) { ctx.setLineDash([12, 12]); ctx.beginPath(); ctx.moveTo(b.x, b.y - 90); ctx.lineTo(b.aim.x, b.aim.y - 40); ctx.stroke(); ctx.setLineDash([]); }
}

function hero(ctx, h, color) {
  ctx.save(); ctx.translate(h.x, h.y); ctx.fillStyle = color; ctx.strokeStyle = '#222'; ctx.lineWidth = 3;
  if (h.safe > 0) ctx.globalAlpha = .6; if (h.pose === 'pipe') ctx.globalAlpha = .25;
  if (h.pose === 'ball' || h.pose === 'shot') {
    ctx.translate(0, -40); ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.fill(); ctx.stroke(); ctx.rotate(h.spin);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(40, 0); ctx.stroke();
  }
  else if (h.pose === 'bubble') { ctx.beginPath(); ctx.arc(0, -52, 66, 0, TAU); ctx.globalAlpha = .3; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke(); }
  else {
    if (h.ground || h.pose === 'grind') ctx.rotate(h.slope); const s = 1 + h.land * .3; ctx.scale(s, 1 / s);
    ctx.beginPath(); ctx.roundRect(-28, -104, 56, 104, 26); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff';
    ctx.fillRect(h.face * 12 - 6, -88, 12, 12);
    if (h.pose === 'glide') { ctx.beginPath(); ctx.arc(0, -120, 50, Math.PI, 0); ctx.stroke(); }
    if (h.strike > 0) { ctx.strokeStyle = '#d00'; ctx.strokeRect(h.dir > 0 ? 0 : -118, -110, 118, 116); }
  }
  ctx.restore(); ctx.fillStyle = '#222'; ctx.font = '18px sans-serif'; ctx.fillText(h.pose, h.x - 22, h.y - 116);
}

function thing(ctx, sim, t, line, names) {
  const box = (w, h, y = t.y) => ctx.strokeRect(t.x - w / 2, y - h, w, h), dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); };
  ctx.lineWidth = 4; ctx.strokeStyle = '#333'; ctx.globalAlpha = t.gone ? .15 : 1;
  switch (t.type) {
    case 'note': if (!t.gone) { dot(t.x, t.y, t.big ? 26 : 13); ctx.fillStyle = '#e8b400'; ctx.fill(); } break;
    case 'drum': {
      const top = t.y - t.h + t.on * 16; ctx.fillStyle = '#e4572e'; ctx.fillRect(t.x - t.w / 2, top, t.w, t.y - top);
      line([[t.x, top], [t.x + Math.sin(t.dir) * 60, top - Math.cos(t.dir) * 60]]); ctx.stroke(); break;
    }
    case 'string': case 'sling': {
      ctx.strokeStyle = '#7a3cff'; ctx.lineWidth = 6;
      const out = [], bend = x => t.type === 'sling' ? t.bend * Math.max(0, 1 - Math.abs(x - t.at) / 90) : t.riders.reduce((n, r) => n + (r ? r.d * Math.max(0, 1 - Math.abs(x - r.x) / 160) : 0), 0);
      for (let i = 1; i < t.pts.length; i++) for (let k = 0; k < 1; k += .1) {
        const x = t.pts[i - 1][0] + (t.pts[i][0] - t.pts[i - 1][0]) * k; out.push([x, t.pts[i - 1][1] + (t.pts[i][1] - t.pts[i - 1][1]) * k + bend(x)]);
      }
      out.push(t.pts.at(-1)); line(out); ctx.stroke(); break;
    }
    case 'pipe': ctx.strokeStyle = '#0a8f6a55'; ctx.lineWidth = 90; ctx.lineJoin = 'round'; line(t.path); ctx.stroke(); break;
    case 'cannon': dot(t.x, t.y - 65, 65); ctx.stroke(); ctx.lineWidth = 24; line([[t.x, t.y - 65], [t.x + Math.sin(t.dir) * 110, t.y - 65 - Math.cos(t.dir) * 110]]); ctx.stroke(); break;
    case 'wind': ctx.fillStyle = '#7fd4ff33'; ctx.fillRect(t.x - t.w / 2, t.y - t.h, t.w, t.h); break;
    case 'wall': ctx.fillStyle = t.hard ? '#6d6f86' : '#b9bccf'; if (!t.gone) ctx.fillRect(t.x - t.w / 2, t.y - t.h, t.w, t.h); box(t.w, t.h); break;
    case 'gate': ctx.fillStyle = '#b8860b88'; ctx.fillRect(t.x - t.w / 2, t.y - t.h, t.w, t.h * (1 - t.on)); box(t.w, t.h); break;
    case 'bell': dot(t.x, t.y - 45, 40); ctx.fillStyle = `rgba(255,190,0,${t.on})`; ctx.fill(); ctx.stroke(); break;
    case 'bloom': case 'mover': case 'crumble': ctx.lineWidth = 14; ctx.strokeStyle = { bloom: `rgba(230,60,140,${.15 + .85 * (t.on ?? 1)})`, mover: '#1b7f3a', crumble: '#9a6a3a' }[t.type]; line([[t.x - t.w / 2, t.y + 7], [t.x + t.w / 2, t.y + 7]]); ctx.stroke(); break;
    case 'disc': dot(t.x, t.y, t.R); ctx.fillStyle = '#4448'; ctx.fill(); ctx.stroke(); line([[t.x, t.y], [t.x + Math.cos(t.a) * t.R, t.y + Math.sin(t.a) * t.R]]); ctx.stroke(); break;
    case 'eq': ctx.fillStyle = '#1b7f3a88'; ctx.fillRect(t.x - t.w / 2, t.y - t.top, t.w, t.top); break;
    case 'seesaw': ctx.lineWidth = 12; line([[t.x - Math.cos(t.a) * t.half, t.y - Math.sin(t.a) * t.half + 6], [t.x + Math.cos(t.a) * t.half, t.y + Math.sin(t.a) * t.half + 6]]); ctx.stroke(); break;
    case 'thorns': ctx.fillStyle = '#c0184a77'; ctx.fillRect(t.x - t.w / 2, t.y - t.h, t.w, t.h); break;
    case 'foe': {
      const b = hitBox(t); ctx.fillStyle = { tsyk: '#5b2a86', mol: '#8a8fb5', ezh: '#a03030', pod: '#2a5b86' }[t.kind];
      ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0); ctx.fillStyle = '#fff';
      ctx.fillRect(t.x + t.face * 26 - 7, b.y0 + 12, 14, 14);
      if (names) { ctx.fillStyle = '#222'; ctx.font = '16px sans-serif'; ctx.fillText(`${t.kind} ${t.do}`, b.x0, b.y0 - 8); }
      break;
    }
    case 'gong': box(220, 270); dot(t.x, t.y - 150, 90); ctx.fillStyle = `rgba(255,150,0,${t.on})`; ctx.fill(); ctx.stroke(); break;
    case 'checkpoint': line([[t.x - 30, t.y], [t.x, t.y - 120], [t.x + 30, t.y]], true); ctx.fillStyle = t.on ? '#3c3' : '#ccc'; ctx.fill(); ctx.stroke(); break;
    case 'cage': box(90, 100); ctx.fillStyle = '#ff9'; ctx.fillRect(t.x - 25, t.y - 70, 50, 50); break;
    case 'sign': ctx.fillStyle = '#222'; ctx.font = '26px sans-serif'; ctx.fillText(`[${t.say}]`, t.x - 30, t.y - 150); break;
  }
  ctx.globalAlpha = 1;
}
