// Рисунки пульта: герои, значки, спящий и проснувшийся мир, кляксы и искры. Мир рисуется один раз на размер экрана, дальше его только открывают.
const INK = '#26103a', CREAM = '#fff3dc';

/* ---------- цвет и случай ---------- */
const probe = document.createElement('canvas').getContext('2d');
const rgb = c => { probe.fillStyle = '#ff9a3d'; probe.fillStyle = c; const n = parseInt(probe.fillStyle.slice(1, 7), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
export const mix = (a, b, k) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, i) => Math.round(v + (q[i] - v) * k).toString(16).padStart(2, '0')).join('')}`; };
export const fade = (c, k) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${k})`; };
export const hash = n => { const v = Math.sin(n * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };

/* ---------- герои: от плеч и выше, 200×200 ---------- */
const spiral = (cx, cy, r0, r1, a0, turns, way) => Array.from({ length: 56 }, (_, i) => { const k = i / 55, a = a0 + way * k * turns * Math.PI * 2, r = r0 + (r1 - r0) * k; return `${i ? 'L' : 'M'}${(cx + Math.cos(a) * r).toFixed(1)} ${(cy + Math.sin(a) * r).toFixed(1)}`; }).join('');
const line = (d, w, c, more = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const eye = (x, y, look, r = 1) => `<g transform="translate(${x} ${y}) scale(${r})"><g class="eye"><ellipse rx="15" ry="19" fill="#fffdf6" stroke="${INK}" stroke-width="5"/><ellipse cx="${look}" cy="3" rx="7" ry="9.5" fill="${INK}"/><circle cx="${look + 2.6}" cy="-1.5" r="3" fill="#fff"/></g></g>`;
const scarf = `<path d="M46 170c20 15 84 17 108 0l9 20c-32 22-96 20-126 0z" fill="var(--c)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M56 183c26 11 66 11 90 0" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/>`;
const tip = (d, shine) => `<g><path d="${d}" fill="var(--c)" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="${shine}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/></g>`;
function ram() {
  const horn = way => { const d = spiral(100 + way * 66, 84, 31, 6, way > 0 ? -2.3 : -.84, 1.55, way), b = way > 0 ? 'translate(180 40) rotate(36)' : 'translate(20 40) rotate(-36)';
    return `<path d="M-16 -14Q0 -23 16 -14L6 16H-6Z" transform="${b}" fill="#ffc64a" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>${line(d, 26, INK)}${line(d, 16, '#f7a823')}${line(d, 5, '#fff0a8', 'transform="translate(-2 -3)"')}`; };
  const wool = [[52, 118, 21], [56, 90, 22], [70, 64, 23], [100, 52, 26], [130, 64, 23], [144, 90, 22], [148, 118, 21], [134, 142, 20], [66, 142, 20], [100, 100, 44]], puff = (r, c) => wool.map(([x, y, q]) => `<circle cx="${x}" cy="${y}" r="${q + r}" fill="${c}"/>`).join('');
  return `${tip('M140 176c20-4 34 8 52-8-2 18-10 22-8 32-18 0-38 2-50-6z', 'M150 185c10 0 18 3 28-1')}
    <path d="M48 200c-16-44 8-56 52-56s68 12 52 56z" fill="#f6dcb8" stroke="${INK}" stroke-width="6"/>
    ${puff(6, INK)}${puff(0, CREAM)}<path d="M40 126c-2 10 6 20 16 18M160 126c2 10-6 20-16 18M46 84c-4-8 0-18 9-20" fill="none" stroke="#e2c096" stroke-width="5" stroke-linecap="round"/>
    <path d="M66 98C52 96 40 102 34 114c12 8 26 6 36-4zM134 98c14-2 26 4 32 16-12 8-26 6-36-4z" fill="#7a3b52" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <path d="M100 76c-26 0-36 16-34 36 2 12 4 20 2 30-2 18 14 28 32 28s34-10 32-28c-2-10 0-18 2-30 2-20-8-36-34-36z" fill="#7a3b52"/>
    <path d="M100 124c-18 0-30 9-30 23s13 21 30 21 30-7 30-21-12-23-30-23z" fill="#ffd9b0"/>
    <path d="M72 82c4 10 15 11 20 3 3 9 14 9 18 0 5 8 16 7 19-3 2-12-8-24-29-24S69 70 72 82z" fill="${CREAM}"/><path d="M72 82c4 10 15 11 20 3 3 9 14 9 18 0 5 8 16 7 19-3" fill="none" stroke="#dcb98f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${horn(-1)}${horn(1)}
    ${eye(84, 106, 4)}${eye(116, 106, -3)}${line('M70 89l19 2M130 89l-19 2', 6, INK)}
    <path d="M92 133c4-3 12-3 16 0 1 5-4 9-8 9s-9-4-8-9z" fill="${INK}"/><path d="M100 142v6M84 146c2 12 28 14 32 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>
    ${scarf}`;
}
function tara() {
  const tail = 'M140 196c46-6 54-46 34-70-18-22-6-52 14-60', fur = '#e79a58', dark = '#6b2f4a';
  const ear = way => { const m = way < 0 ? '' : 'transform="matrix(-1 0 0 1 200 0)"'; return `<g ${m}><path d="M76 86C40 72 14 38 20 6c34 2 66 24 76 62z" fill="${fur}" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/><path d="M74 74C50 62 34 42 34 22c20 6 38 22 48 44z" fill="#ff9fa8"/><path d="M20 6c14 1 26 5 38 12L31 42C22 30 18 18 20 6z" fill="${dark}"/></g>`; };
  return `<g>${line(tail, 40, INK)}${line(tail, 29, CREAM)}<path d="${tail}" fill="none" stroke="${dark}" stroke-width="29" stroke-dasharray="17 19" stroke-dashoffset="-10"/></g>
    ${tip('M60 176c-20-4-34 8-52-8 2 18 10 22 8 32 18 0 38 2 50-6z', 'M50 185c-10 0-18 3-28-1')}
    <path d="M58 200c-10-36 8-52 42-52s52 16 42 52z" fill="${fur}" stroke="${INK}" stroke-width="6"/>
    ${ear(-1)}${ear(1)}
    <path d="M44 112c0-36 24-54 56-54s56 18 56 54c0 20-14 30-24 42-10 14-22 20-32 20s-22-6-32-20c-10-12-24-22-24-42z" fill="${fur}" stroke="${INK}" stroke-width="6"/>
    <path d="M100 172c-10 0-20-6-28-18-8-10-20-16-24-30 12-2 22 2 30 10 8-14 36-14 44 0 8-8 18-12 30-10-4 14-16 20-24 30-8 12-18 18-28 18z" fill="${CREAM}"/>
    <path d="M92 60l8 26 8-26M74 66l6 16M126 66l-6 16" fill="none" stroke="${dark}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    ${eye(78, 112, 4, 1.12)}${eye(122, 112, -3, 1.12)}${line('M58 98l-11-7M60 90l-7-10M142 98l11-7M140 90l7-10', 5, INK)}
    <path d="M91 134q9-7 18 0-2 9-9 9t-9-9z" fill="${INK}"/><path d="M82 149c4 6 13 6 18 0 5 6 14 6 18 0" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    ${scarf}`;
}
export const HEROES = { ram: { name: 'Рам', draw: ram }, tara: { name: 'Тара', draw: tara } };
export const portrait = id => `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${HEROES[id].draw()}</svg>`;

/* ---------- значки: мазки кистью ---------- */
const svg = (w, h, body) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
const TURN = { right: 0, down: 90, left: 180, up: 270 };
// Стрелка одним движением кисти: хвост тонкий и сухой, наконечник жирный
const arrow = 'M4 30C16 25 30 23 47 23.500C42 17 37 12 34 7C37 3 42 3 45 6C52 13 60 21 67 28C69 30.500 69 33 67 35C60 42 53 49 45 56C41 59 36 57 35 53C38 47 43 42 47 37C32 38 18 36 4 33Z', dry = 'M2 24.500C10 22 17 20.500 25 20M7 39.500C14 41 20 41.500 27 41.500';
export const stroke = (dir, size = 64) => svg(size, size, `<g transform="scale(${size / 72}) rotate(${TURN[dir]} 36 31) translate(0 ${dir === 'up' || dir === 'down' ? 0 : 3})"><path d="${arrow}" fill="var(--c)"/>${line(dry, 3, 'var(--c)', 'stroke-opacity=".7"')}${line('M18 28C28 26.500 40 26.500 54 28', 3, '#fff', 'stroke-opacity=".55"')}</g>`);
const ball = (x, y, r) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="${CREAM}" stroke="${INK}" stroke-width="5"/>${line(spiral(0, 0, r * .78, r * .12, .6, 1.7, 1), 5, '#d9a273')}</g>`;
const rays = (x, y, a, b, n, c, turn = 0) => Array.from({ length: n }, (_, i) => { const q = turn + i / n * Math.PI * 2; return `M${(x + Math.cos(q) * a).toFixed(1)} ${(y + Math.sin(q) * a).toFixed(1)}L${(x + Math.cos(q) * b).toFixed(1)} ${(y + Math.sin(q) * b).toFixed(1)}`; }).join('');
const GOLD = '#ffd45e', palm = `<path d="M-15 40C-24 22-25 6-23-8c1-7 9-7 10 0l1 8-1-24c0-8 10-8 11 0l1 21 2-26c1-8 11-7 11 1l-1 27 5-17c2-7 11-5 10 2L10 12c-1 12-3 18-6 28z" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
export const PICS = {
  // Друг свернулся клубком: с него взлетают
  boost: () => svg(120, 108, `<g transform="translate(60 0)"><path d="M-7 62C-9 46-9 36-8 28C-14 33-20 37-25 39C-30 37-30 32-27 28C-18 20-10 11-3 2C-1 0 2 0 4 2C11 11 19 20 28 28C31 32 30 37 25 39C20 37 14 33 9 28C10 38 9 48 7 62Z" fill="${GOLD}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/></g>${ball(60, 84, 21)}${line('M22 74l-12-7M20 92H6M98 74l12-7M100 92h14', 6, GOLD)}`),
  // По клубку бьют, и он летит
  kick: () => svg(136, 100, `<path d="M40 14l8 20 20-10-6 22 22 6-20 11 10 21-22-7-8 21-10-20-21 9 7-22-20-7 19-11-9-20 22 7z" fill="${GOLD}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>${ball(96, 50, 25)}${line('M62 22h22M58 80h26', 6, CREAM)}`),
  // Ладонь в ладонь
  five: () => svg(136, 108, `${line(rays(68, 48, 40, 54, 12, GOLD, .26), 6, GOLD)}<g transform="translate(44 62) rotate(24)" fill="var(--c)">${palm}</g><g transform="translate(92 62) rotate(-24) scale(-1 1)" fill="${CREAM}">${palm}</g>`),
  // Сидишь в трубе, видны одни глаза
  inside: () => svg(132, 104, `<g transform="rotate(-14 66 60)"><path d="M10 48h58v36H10c-8 0-8-36 0-36z" fill="#d98413" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M64 46C84 42 98 30 108 14v104C98 102 84 90 64 86z" fill="#ffb52e" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><ellipse cx="108" cy="66" rx="17" ry="52" fill="#3a1748" stroke="${INK}" stroke-width="5"/>${line('M22 58h34', 5, '#ffe69a')}</g><g transform="translate(104 48) scale(.62)">${eye(-6, 0, 5)}${eye(20, -4, 5)}</g>`),
  tv: () => svg(112, 88, `<rect x="6" y="8" width="100" height="62" rx="12" fill="#3a2a83" stroke="var(--c)" stroke-width="6"/>${line('M38 82h36', 6, 'var(--c)')}<path d="M48 27l22 12-22 12z" fill="${CREAM}"/>`),
  tap: () => svg(56, 56, `<circle cx="28" cy="28" r="22" fill="none" stroke="var(--c)" stroke-width="4" stroke-opacity=".6"/><circle cx="28" cy="28" r="11" fill="var(--c)"/>`),
};

/* ---------- мир: спит или проснулся ---------- */
const palettes = {
  sleep: c => ({ sky: ['#110a30', '#231655', '#3b2a86'], sun: '#4a3a9c', sun2: '#584aae', glow: mix(c, '#6b57d0', .55), glowK: .3, staff: '#7a6ad6', staffK: .34, far: '#30247a', mid: '#271c66', near: '#1b124c', ground: '#120b37', rim: '#5243a8',
    brass: '#40368f', lit: '#6a5fc4', shade: '#281d63', skin: '#4c419f', cap: '#382c84', band: '#5b4fb4', stem: '#33297a', leaf: '#1e1552', petal: '#4b3e9d' }),
  awake: c => ({ sky: [mix(c, '#5a1fae', .42), c, mix(c, '#fff0bd', .72)], sun: '#fff0a6', sun2: '#fffbe0', glow: '#fff4c2', glowK: .85, staff: '#fffdf0', staffK: .8, far: mix(c, '#ff5f92', .62), mid: '#23b3a6', near: '#4fc25a', ground: '#1f8f63', rim: '#f6ff9e',
    brass: '#ffb02b', lit: '#fff3ac', shade: '#c4600f', skin: '#fff3dc', cap: '#ff4a78', band: '#ffd75a', stem: '#ffd9a8', leaf: '#12805c', petal: '#ff77b7' }),
};
export function paintWorld(g, W, H, color, awake) {
  const p = palettes[awake ? 'awake' : 'sleep'](color), u = H / 360; let seed = 1; const rnd = () => hash(seed++), sway = v => (rnd() * 2 - 1) * v;
  // Мазки внутри контура: одна краска, чуть светлее и чуть темнее. На них и держится «рисованное»
  const dabs = (path, c, n, x0, y0, w, h, angle = 0, size = 1) => {
    g.save(); g.clip(path); g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const x = x0 + rnd() * w, y = y0 + rnd() * h, l = (16 + rnd() * 40) * u * size, a = angle + sway(.5); g.strokeStyle = fade(rnd() < .5 ? mix(c, '#ffffff', .22) : mix(c, awake ? '#7a1f8f' : '#05021a', .28), (.05 + rnd() * .13) * (awake ? 1.3 : 1)); g.lineWidth = (1.5 + rnd() * 5) * u * size;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .5 + sway(5) * u, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.restore();
  };
  const fill = (path, c) => { g.fillStyle = c; g.fill(path); };

  // Небо и солнце-пластинка
  const sky = g.createLinearGradient(0, 0, 0, H * .85); p.sky.forEach((c, i) => sky.addColorStop([0, .5, 1][i], c)); g.fillStyle = sky; g.fillRect(0, 0, W, H);
  const all = new Path2D(); all.rect(0, 0, W, H); dabs(all, p.sky[1], 240, -40, 0, W + 40, H * .8, -.12, 1.5);
  const sx = W / 2, sy = H * .5, sr = H * .4, glow = g.createRadialGradient(sx, sy, sr * .4, sx, sy, H * .95); glow.addColorStop(0, fade(p.glow, p.glowK)); glow.addColorStop(1, fade(p.glow, 0)); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  const disc = new Path2D(); disc.arc(sx, sy, sr, 0, 7); fill(disc, p.sun); dabs(disc, p.sun, 90, sx - sr, sy - sr, sr * 2, sr * 2, -.4);
  for (let i = 0; i < 6; i++) { g.strokeStyle = fade(p.sun2, .5); g.lineWidth = 1.6 * u; g.beginPath(); g.arc(sx, sy, sr * (.36 + i * .11), hash(i) * 6, hash(i) * 6 + 4.4); g.stroke(); }

  // Нотный стан плывёт через всё небо
  g.lineCap = 'round'; const wave = (x, k) => H * (.23 + .075 * k * (1 + .25 * Math.sin(x / W * 5))) + Math.sin(x / W * 7 + .6) * 20 * u;
  for (let k = 0; k < 5; k++) { g.strokeStyle = fade(p.staff, p.staffK); g.lineWidth = (1.3 + hash(k + 9) * 1.5) * u; g.beginPath(); for (let x = -10; x <= W + 10; x += 14) g[x < 0 ? 'moveTo' : 'lineTo'](x, wave(x, k * .62)); g.stroke(); }
  for (let i = 0; i < 9; i++) { const x = W * (.05 + i * .112), y = wave(x, Math.floor(hash(i + 40) * 5) * .62); if (Math.abs(x - sx) < sr) continue; note(g, x, y, 7.5 * u, fade(p.staff, Math.min(1, p.staffK * 1.7)), i % 3 === 0); }

  // Холмы, дальний, средний, ближний
  const hill = (base, amp, f, shift, c, rim) => {
    const y = x => H * base - Math.sin(x / W * f + shift) * amp * u - Math.sin(x / W * f * 2.3 + shift * 2) * amp * .35 * u, path = new Path2D(); path.moveTo(-10, H + 10); for (let x = -10; x <= W + 10; x += 8) path.lineTo(x, y(x)); path.lineTo(W + 10, H + 10); path.closePath();
    const q = g.createLinearGradient(0, H * base - amp * u, 0, H); q.addColorStop(0, mix(c, p.rim, .24)); q.addColorStop(.5, c); g.fillStyle = q; g.fill(path); dabs(path, c, 150, -20, H * base - amp * u, W, H * (1.05 - base), .12);
    g.strokeStyle = fade(p.rim, rim); g.lineWidth = 3 * u; g.beginPath(); for (let x = -10; x <= W + 10; x += 8) g[x < 0 ? 'moveTo' : 'lineTo'](x, y(x) + 1.5 * u); g.stroke(); return y;
  };
  hill(.72, 34, 8, 1.2, p.far, .35); const mid = hill(.8, 24, 6, 3.6, p.mid, .45);

  // Трубы-деревья: ствол изогнут, крона раструб
  const horn = (x, y, h, bend, s) => {
    const X = x, Y = y + 60 * u, tx = x + bend, ty = y - h, trunk = new Path2D(); trunk.moveTo(X, Y); trunk.bezierCurveTo(X - bend * .5, Y - h * .45, tx - bend * .8, ty + h * .5, tx, ty + 10 * u * s);
    for (const [w, c, dx] of [[19, p.shade, 0], [14, p.brass, -1.5], [4, p.lit, -4]]) { g.save(); g.translate(dx * u * s, 0); g.strokeStyle = c; g.lineWidth = w * u * s; g.stroke(trunk); g.restore(); }
    g.save(); g.translate(tx, ty); g.rotate(bend / h * 1.4); g.scale(u * s, u * s);
    const bell = new Path2D('M-9 34C-9 8-20-10-44-20H44C20-10 9 8 9 34Z'); fill(bell, p.brass); g.save(); g.clip(bell); g.fillStyle = p.shade; g.fillRect(12, -30, 40, 80); g.fillStyle = fade(p.lit, .9); g.beginPath(); g.ellipse(-15, -10, 5, 22, .75, 0, 7); g.fill(); g.restore();
    g.fillStyle = p.shade; g.beginPath(); g.ellipse(0, -20, 45, 11, 0, 0, 7); g.fill(); g.strokeStyle = p.lit; g.lineWidth = 4; g.stroke(); g.fillStyle = awake ? '#7c2c12' : '#160d3f'; g.beginPath(); g.ellipse(0, -19, 34, 7, 0, 0, 7); g.fill();
    g.fillStyle = p.lit; g.fillRect(-12, 34, 24, 6); g.restore();
  };
  horn(W * .035, mid(W * .035), 196 * u, 14 * u, 1.05); horn(W * .968, mid(W * .968), 214 * u, -16 * u, 1.12);

  const near = hill(.91, 13, 9, .4, p.near, .6);
  // Грибы-барабаны
  const drum = (x, y, s, lean) => {
    g.save(); g.translate(x, y + 8 * u); g.rotate(lean); g.scale(u * s, u * s);
    fill(new Path2D('M-10 6C-7-10-9-22-13-34H13C9-22 7-10 10 6Z'), p.stem);
    const side = new Path2D('M-42-66V-40C-42-26 42-26 42-40V-66Z'); fill(side, p.cap); g.save(); g.clip(side); g.fillStyle = fade(awake ? '#8a1452' : '#0c0628', .35); g.fillRect(16, -80, 40, 70); g.restore();
    g.strokeStyle = p.skin; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); [-40, -26, -12, 2, 16, 30, 41].forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q, i % 2 ? -35 : -59)); g.stroke();
    for (const [y0, w] of [[-38, 6], [-63, 7]]) { g.strokeStyle = p.band; g.lineWidth = w; g.beginPath(); g.ellipse(0, y0, 42, 10, 0, 0, Math.PI); g.stroke(); }
    g.fillStyle = p.skin; g.beginPath(); g.ellipse(0, -66, 43, 12, 0, 0, 7); g.fill(); g.strokeStyle = p.band; g.lineWidth = 4; g.stroke(); g.restore();
  };
  drum(W * .125, near(W * .125), .74, -.05); drum(W * .875, near(W * .875), .8, .06); drum(W * .39, near(W * .39), .4, .08); drum(W * .615, near(W * .615), .44, -.08);
  // Цветы: во сне бутоны, наяву раскрыты
  const flower = (x, s, i) => {
    const y = near(x) + 6 * u, h = (24 + hash(i) * 22) * u * s, bend = (hash(i + 50) - .5) * 14 * u; g.strokeStyle = p.leaf; g.lineWidth = 3 * u * s; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - h * .6, x + bend, y - h); g.stroke();
    g.save(); g.translate(x + bend, y - h); g.scale(u * s, u * s);
    if (awake) { for (let k = 0; k < 6; k++) { g.save(); g.rotate(k * Math.PI / 3 + i); g.fillStyle = [p.petal, p.band, p.skin][i % 3]; g.beginPath(); g.ellipse(0, -9, 5.5, 8, 0, 0, 7); g.fill(); g.restore(); } g.fillStyle = i % 3 === 1 ? p.cap : p.brass; g.beginPath(); g.arc(0, 0, 5, 0, 7); g.fill(); }
    else { g.fillStyle = p.petal; g.beginPath(); g.ellipse(0, -4, 4.5, 8, bend * .03, 0, 7); g.fill(); }
    g.restore();
  };
  for (let i = 0; i < 16; i++) { const x = W * (.02 + i * .064); if (Math.abs(x - sx) > 66 * u) flower(x, .8 + hash(i + 7) * .5, i); }
  hill(.985, 8, 14, 2, p.ground, .5);
  // Края темнее: взгляд держится в середине
  const edge = g.createRadialGradient(sx, H * .5, H * .5, sx, H * .5, W * .62); edge.addColorStop(0, 'rgba(10,4,34,0)'); edge.addColorStop(1, `rgba(10,4,34,${awake ? .12 : .5})`); g.fillStyle = edge; g.fillRect(0, 0, W, H);
}
export function note(g, x, y, r, c, pair) {
  g.save(); g.translate(x, y); g.fillStyle = g.strokeStyle = c; g.lineWidth = r * .36; g.lineCap = 'round'; g.lineJoin = 'round';
  const head = q => { g.beginPath(); g.ellipse(q, 0, r, r * .74, -.4, 0, 7); g.fill(); g.beginPath(); g.moveTo(q + r * .82, -r * .2); g.lineTo(q + r * .82, -r * 3.4); g.stroke(); };
  head(0); if (pair) { head(r * 2.9); g.lineWidth = r * .8; g.beginPath(); g.moveTo(r * .9, -r * 3.3); g.lineTo(r * 3.6, -r * 3.5); g.stroke(); } else { g.lineWidth = r * .5; g.beginPath(); g.moveTo(r * .9, -r * 3.3); g.quadraticCurveTo(r * 1.5, -r * 2.3, r * 2.1, -r * 1.7); g.stroke(); }
  g.restore();
}

/* ---------- клякса и искры: рисуются один раз, дальше только штампуются ---------- */
const sheet = (w, h = w) => Object.assign(document.createElement('canvas'), { width: w, height: h });
// Клякса открывает проснувшийся мир: мягкая середина, рваный мокрый край и брызги
export function blot(k) {
  const el = sheet(256), g = el.getContext('2d'), dot = (x, y, r, a, soft) => { const q = g.createRadialGradient(x, y, r * soft, x, y, r); q.addColorStop(0, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  dot(128, 128, 96, 1, .6);
  for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283 + hash(i + k * 31) * .3, d = 66 + hash(i * 3 + k * 7) * 24; dot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 12 + hash(i * 5 + k) * 22, .95, .72); }
  for (let i = 0; i < 12; i++) { const a = hash(i + k * 13) * 6.283, d = 100 + hash(i * 7 + k) * 20; dot(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 2.5 + hash(i * 11 + k) * 5, .95, .7); }
  return el;
}
export function sparks(color) {
  const tints = [color, CREAM, mix(color, '#ffffff', .5), GOLD];
  return tints.flatMap((c, i) => {
    const one = sheet(64), a = one.getContext('2d'); a.shadowColor = 'rgba(20,6,50,.55)'; a.shadowBlur = 5; note(a, 24, 46, 9.5, c, false);
    const two = sheet(64), b = two.getContext('2d'); b.shadowColor = 'rgba(20,6,50,.55)'; b.shadowBlur = 5; if (i % 2) note(b, 14, 48, 8.5, c, true); else { b.fillStyle = c; b.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? 7 : 22, q = k * Math.PI / 4; b.lineTo(32 + Math.cos(q) * r, 32 + Math.sin(q) * r); } b.fill(); }
    return [one, two];
  });
}

/* ---------- настоящий герой ---------- */
// Снимок куклы с шарфом цвета игрока. Снимки делает tools/pages/faces.html
const shots = new Map(), load = name => { if (!shots.has(name)) shots.set(name, new Promise((done, fail) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => { shots.delete(name); fail(new Error(`нет ${name}`)); }; i.src = new URL(`./art/${name}.webp`, import.meta.url).href; })); return shots.get(name); };
export async function face(id, color, px = 480) {
  const [body, dye] = await Promise.all([load(`face-${id}`), load(`face-${id}-c`)]), sheet = () => Object.assign(document.createElement('canvas'), { width: px, height: px }), el = sheet(), g = el.getContext('2d'), c = sheet(), q = c.getContext('2d');
  g.imageSmoothingQuality = q.imageSmoothingQuality = 'high'; q.drawImage(dye, 0, 0, px, px); q.globalCompositeOperation = 'multiply'; q.fillStyle = color; q.fillRect(0, 0, px, px); q.globalCompositeOperation = 'destination-in'; q.drawImage(dye, 0, 0, px, px);
  g.drawImage(body, 0, 0, px, px); g.globalCompositeOperation = 'lighter'; g.drawImage(c, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(body, 0, 0, px, px); return el;
}
