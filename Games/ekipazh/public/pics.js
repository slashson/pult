// Картинки на кнопках: знаки («рыба с усами») и рожи. Одни и те же на телефоне и на телевизоре.
// pic('fish.beard') или pic('tongue') вернёт готовый <svg>, размер задаёт стиль.
const INK = '#21131c', LINE = `stroke="${INK}" stroke-width="4.4" stroke-linejoin="round" stroke-linecap="round"`;
const eye = (x, y, r = 5.4) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="2.6"/><circle cx="${x + .6}" cy="${y + .8}" r="${r * .45}" fill="${INK}"/>`;
const put = (x, y, body, k = 1, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">${body}</g>`;

/* ---------- знаки ---------- */
// top, face, side, foot: куда крепятся рога и корона, усы, крылья, колёса и ножки
const THING = {
  fish: { top: [36, 37, .9], face: [27, 65, .72], side: [36, 66, 46], foot: [34, 60, 72],
    body: `<path d="M72 55 95 37 90 55 95 73Z" fill="#2394cf" ${LINE}/><path d="M40 38Q54 22 66 40Z" fill="#2394cf" ${LINE}/><ellipse cx="46" cy="55" rx="31" ry="20" fill="#47bdf0" ${LINE}/><path d="M50 45Q58 55 50 66M61 46Q68 55 61 64" fill="none" stroke="#1f7fb5" stroke-width="3.4" stroke-linecap="round"/>${eye(31, 50, 6.4)}<path d="M17 62Q22 66 28 63" fill="none" ${LINE}/>` },
  pot: { top: [50, 33, .92], face: [50, 65, .78], side: [27, 73, 50], foot: [38, 62, 77],
    body: `<path d="M73 47Q94 44 90 60 86 72 71 68" fill="none" stroke="${INK}" stroke-width="11.5" stroke-linecap="round"/><path d="M73 47Q94 44 90 60 86 72 71 68" fill="none" stroke="#c93b28" stroke-width="4.6" stroke-linecap="round"/><path d="M30 66Q12 60 8 41L19 38Q23 50 36 50Z" fill="#c93b28" ${LINE}/><ellipse cx="50" cy="58" rx="27" ry="21" fill="#ee5a3f" ${LINE}/><path d="M33 41Q50 33 67 41Q50 48 33 41Z" fill="#ff8367" ${LINE}/>${eye(41, 54)}${eye(59, 54)}` },
  shroom: { top: [50, 25, .95], face: [50, 74, .6], side: [22, 78, 50], foot: [42, 58, 82],
    body: `<path d="M38 52 35 79Q50 87 65 79L62 52Z" fill="#fdeed2" ${LINE}/><path d="M15 54Q14 22 50 22 86 22 85 54 50 66 15 54Z" fill="#e23b3b" ${LINE}/><circle cx="33" cy="41" r="6.5" fill="#fff"/><circle cx="55" cy="33" r="5.4" fill="#fff"/><circle cx="70" cy="46" r="6.2" fill="#fff"/>${eye(43.5, 64.5, 4.6)}${eye(56.5, 64.5, 4.6)}` },
  heart: { top: [50, 33, .95], face: [50, 61, .82], side: [22, 78, 44], foot: [43, 57, 77],
    body: `<path d="M50 82C16 60 10 42 20 31 31 19 46 26 50 38 54 26 69 19 80 31 90 42 84 60 50 82Z" fill="#ff77ab" ${LINE}/><path d="M25 38Q29 31 35 32" fill="none" stroke="#ffd1e3" stroke-width="4" stroke-linecap="round"/>${eye(40, 48)}${eye(60, 48)}` },
  cactus: { top: [50, 23, .85], face: [50, 54, .62], side: [36, 64, 40], foot: [43, 57, 85],
    body: `<path d="M40 60H29Q22 60 22 52V45M60 52H70Q78 52 78 43V35" fill="none" stroke="${INK}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><path d="M40 60H29Q22 60 22 52V45M60 52H70Q78 52 78 43V35" fill="none" stroke="#3fa757" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><rect x="36.5" y="20" width="27" height="56" rx="13" fill="#53c26d" ${LINE}/><path d="M35 71H65L61 87H39Z" fill="#e08a45" ${LINE}/>${eye(44, 42, 4.8)}${eye(56, 42, 4.8)}` },
  boot: { top: [46, 23, .85], face: [47, 52, .62], side: [33, 61, 42], foot: [44, 72, 82],
    body: `<path d="M33 26H60V52Q62 61 75 62 89 64 88 80H33Z" fill="#9a643c" ${LINE}/><path d="M31 76H90V84H31Z" fill="#4b3325" ${LINE}/><path d="M30 19H63V30H30Z" fill="#d79a5c" ${LINE}/>${eye(41, 41, 4.8)}${eye(53, 41, 4.8)}` },
};
const horn = `<path d="M-3 4C10 6 25 0 24 -21 18 -12 9 -9 -4 -8Z" fill="#fbf0d3" ${LINE}/><path d="M7 -7 10 3M14 -10 18 -2" fill="none" stroke="#c9b27c" stroke-width="2.6" stroke-linecap="round"/>`, wing = `<path d="M4 6C12 10 26 6 31 -6 27 -6 26 -8 32 -16 27 -16 25 -18 29 -27 14 -26 3 -18 0 -6Z" fill="#fff" ${LINE}/><path d="M9 -3Q17 -5 23 -14" fill="none" stroke="#b9c4d6" stroke-width="3" stroke-linecap="round"/>`;
const wheel = `<circle r="9.6" fill="#343a49" ${LINE}/><circle r="3.4" fill="#e6ebf2"/>`, leg = `<path d="M0 -3V9" fill="none" stroke="${INK}" stroke-width="9.5" stroke-linecap="round"/><path d="M0 -3V9" fill="none" stroke="#ffd9b0" stroke-width="3.6" stroke-linecap="round"/><path d="M-5 13Q-5 7 1 7 9 7 10 13Z" fill="#ff7a2f" ${LINE}/>`;
// back рисуется за предметом, front поверх
const EXTRA = {
  horns: ({ top: [x, y, k] }) => ({ front: put(x + 8 * k, y + 3, horn, k) + put(x - 8 * k, y + 3, `<g transform="scale(-1 1)">${horn}</g>`, k) }),
  crown: ({ top: [x, y, k] }) => ({ front: put(x, y + 1, `<path d="M-15 1 -18 -17 -8 -9 0 -21 8 -9 18 -17 15 1Q0 5 -15 1Z" fill="#ffd23c" ${LINE}/><circle cx="0" cy="-5" r="2.8" fill="#e23b3b"/>`, k) }),
  beard: ({ face: [x, y, k] }) => ({ front: put(x, y, `<path d="M0 -1C5 -8 14 -8 18 -2 21 2 26 1 28 -5 30 9 15 14 7 8 4 6 2 4 0 4 -2 4 -4 6 -7 8 -15 14 -30 9 -28 -5 -26 1 -21 2 -18 -2 -14 -8 -5 -8 0 -1Z" fill="#3a2118" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke"/>`, k) }),
  wings: ({ side: [l, r, y] }) => ({ back: put(r - 3, y, wing, .98) + put(l + 3, y, `<g transform="scale(-1 1)">${wing}</g>`, .98) }),
  wheels: ({ foot: [a, b, y] }) => ({ front: put(a - 3, y + 6, wheel) + put(b + 3, y + 6, wheel) }),
  legs: ({ foot: [a, b, y] }) => ({ back: put(a, y + 2, `<g transform="scale(-1 1)">${leg}</g>`) + put(b, y + 2, leg) }),
};

/* ---------- рожи ---------- */
const SKIN = '#ffcf3d', HAND = '#ffb02e', dot = (x, y, r = 4.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`, arc = (d, w = 5) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const HEAD = `<circle cx="50" cy="51" r="35" fill="${SKIN}" ${LINE}/>`, blush = `<ellipse cx="27" cy="60" rx="6" ry="4" fill="#ff9a4a"/><ellipse cx="73" cy="60" rx="6" ry="4" fill="#ff9a4a"/>`;
const shut = `${arc('M31 47Q37 52 43 47')}${arc('M57 47Q63 52 69 47')}`, open = `${dot(37, 45)}${dot(63, 45)}`;
// Рука: сначала общий контур, потом заливка, чтобы между пальцами не было лишних линий. Запястье в нуле, пальцы вверх
const hand = parts => { const s = parts.map(([x, y, w, h, r, turn = 0]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" transform="rotate(${turn} ${x + w / 2} ${y + h})"/>`).join(''); return `<g fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round">${s}</g><g fill="${HAND}">${s}</g>`; };
const FIST = [[-8, -15, 16, 15, 5]], POINT = [...FIST, [-6.5, -34, 7, 24, 3.5]], CALL = [...FIST, [-9, -27, 6.5, 19, 3.2, -38], [3.5, -26, 6, 18, 3, 34]];
const PALM = [[-9, -17, 18, 17, 6], [-10, -31, 5.2, 19, 2.6, -12], [-4.7, -34, 5.2, 21, 2.6, -3], [.6, -33, 5.2, 20, 2.6, 6], [5.5, -29, 5, 17, 2.5, 16], [-14, -18, 5.5, 14, 2.7, -48]];
const MITT = [[-9, -33, 18, 33, 8], [-14, -20, 6, 16, 3, -30]];
const FACE = {
  tongue: `${HEAD}${blush}${dot(37, 43, 5)}${dot(63, 43, 5)}<path d="M30 57Q50 64 70 57 67 74 50 74 33 74 30 57Z" fill="#7c1f2b" ${LINE}/><path d="M41 67V82Q41 92 50 92 59 92 59 82V67Z" fill="#ff6d86" ${LINE}/>${arc('M50 70V82', 2.6)}`,
  wink: `${HEAD}${blush}${arc('M28 46Q37 38 45 46', 6)}${dot(64, 44, 5.6)}${arc('M56 33Q64 28 72 33', 4.4)}${arc('M36 63Q54 76 68 58', 5.5)}`,
  puff: `<path d="M50 14C70 14 80 27 81 41 96 44 100 63 91 74 82 86 66 87 50 87 34 87 18 86 9 74 0 63 4 44 19 41 20 27 30 14 50 14Z" fill="${SKIN}" ${LINE}/><ellipse cx="21" cy="64" rx="10" ry="9" fill="#ff9a4a"/><ellipse cx="79" cy="64" rx="10" ry="9" fill="#ff9a4a"/>${arc('M35 58Q41 66 35 75', 3.6)}${arc('M65 58Q59 66 65 75', 3.6)}${dot(38, 42, 5)}${dot(62, 42, 5)}${arc('M30 30Q38 25 44 30', 4.4)}${arc('M56 30Q62 25 70 30', 4.4)}<ellipse cx="50" cy="66" rx="4.6" ry="4" fill="#7c1f2b" ${LINE}/>`,
  kiss: `${HEAD}${blush}${shut}<path d="M50 60C46 55 38 58 41 64 38 71 46 76 50 71 54 76 62 71 59 64 62 58 54 55 50 60Z" fill="#ff4b63" ${LINE}/><path d="M86 30C80 25 80 17 86 18 89 14 97 18 94 24 92 28 89 30 86 30Z" fill="#ff4b63" ${LINE}/>`,
  scream: `${HEAD}${eye(36, 41, 8)}${eye(64, 41, 8)}<ellipse cx="50" cy="69" rx="9" ry="13" fill="#7c1f2b" ${LINE}/>${put(20, 90, hand(PALM), .98, 6)}${put(80, 90, `<g transform="scale(-1 1)">${hand(PALM)}</g>`, .98, -6)}`,
  sleep: `<g transform="rotate(16 50 51)">${HEAD}${blush}${shut}${arc('M43 66Q50 70 57 66', 4.4)}</g>${put(30, 98, hand(MITT), 1.08, 66)}<path d="M72 8H86L73 22H88" fill="none" ${LINE}/><path d="M91 27H99L92 35H100" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/>`,
  horns: `<g transform="translate(0 9)">${HEAD}${arc('M29 40 43 46', 5)}${arc('M71 40 57 46', 5)}${dot(38, 50)}${dot(62, 50)}${arc('M36 68Q50 60 64 68', 5)}</g>${put(22, 36, hand(POINT), .95, -14)}${put(78, 36, `<g transform="scale(-1 1)">${hand(POINT)}</g>`, .95, 14)}`,
  glasses: `${HEAD}${arc('M38 73Q50 79 62 73', 5)}<circle cx="34" cy="46" r="14" fill="#fff" stroke="${INK}" stroke-width="12"/><circle cx="66" cy="46" r="14" fill="#fff" stroke="${INK}" stroke-width="12"/><circle cx="34" cy="46" r="14" fill="none" stroke="${HAND}" stroke-width="5.5"/><circle cx="66" cy="46" r="14" fill="none" stroke="${HAND}" stroke-width="5.5"/>${dot(35, 47, 5)}${dot(65, 47, 5)}${put(9, 74, hand(FIST), .9, 40)}${put(91, 74, hand(FIST), .9, -40)}`,
  hush: `${HEAD}${dot(37, 42, 5)}${dot(63, 42, 5)}${arc('M29 33 43 31', 4.4)}${arc('M71 33 57 31', 4.4)}<ellipse cx="50" cy="66" rx="8" ry="5" fill="#ff4b63" ${LINE}/>${put(51, 98, hand(POINT), 1.05, 2)}`,
  blind: `${HEAD}${arc('M37 72Q50 80 63 72', 5)}${put(24, 66, hand(PALM), 1.05, 24)}${put(76, 66, `<g transform="scale(-1 1)">${hand(PALM)}</g>`, 1.05, -24)}`,
  ears: `${put(25, 62, hand(PALM), 1.08, -30)}${put(75, 62, `<g transform="scale(-1 1)">${hand(PALM)}</g>`, 1.08, 30)}${HEAD}${blush}${dot(38, 45, 5)}${dot(62, 45, 5)}<path d="M36 62H64Q62 76 50 76 38 76 36 62Z" fill="#fff" ${LINE}/>${arc('M50 62V76', 3)}`,
  pig: `${HEAD}${dot(35, 40)}${dot(65, 40)}<ellipse cx="50" cy="56" rx="15" ry="11" fill="#ff9db0" ${LINE}/>${dot(44.5, 56, 3.4)}${dot(55.5, 56, 3.4)}${put(50, 101, hand(POINT), .95, 0)}`,
  listen: `<g transform="rotate(-9 50 51)">${HEAD}${dot(35, 45)}${dot(60, 45)}${arc('M27 34 41 36', 4.4)}${arc('M54 30Q61 26 68 31', 4.4)}<ellipse cx="45" cy="68" rx="6" ry="7" fill="#7c1f2b" ${LINE}/></g>${put(84, 82, `<g transform="scale(-1 1)">${hand(PALM)}</g>`, 1.2, -4)}`,
  mustache: `${HEAD}${dot(37, 40, 5)}${dot(63, 40, 5)}${arc('M28 28Q37 23 44 29', 4.4)}${arc('M56 29Q63 23 72 28', 4.4)}${arc('M38 73Q50 81 62 73', 5)}${put(95, 60, hand(POINT), 1.28, -90)}`,
  phone: `<g transform="rotate(-7 50 51)">${HEAD}${blush}${dot(34, 45, 5)}${dot(58, 45, 5)}${arc('M32 63Q44 73 56 64', 5)}</g>${put(79, 84, hand(CALL), 1.25, 2)}`,
  strong: `<path d="M30 92 9 80 17 50" fill="none" stroke="${INK}" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/><path d="M70 92 91 80 83 50" fill="none" stroke="${INK}" stroke-width="21" stroke-linecap="round" stroke-linejoin="round"/><path d="M30 92 9 80 17 50" fill="none" stroke="${HAND}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/><path d="M70 92 91 80 83 50" fill="none" stroke="${HAND}" stroke-width="13" stroke-linecap="round" stroke-linejoin="round"/>${put(18, 44, hand(FIST), 1.02, 10)}${put(82, 44, hand(FIST), 1.02, -10)}<g transform="translate(12 12) scale(.76)">${HEAD}${arc('M29 38 43 43', 5.5)}${arc('M71 38 57 43', 5.5)}${dot(38, 50)}${dot(62, 50)}<path d="M36 64H64V73H36Z" fill="#fff" ${LINE}/>${arc('M45 64V73M55 64V73', 3)}</g>`,
  moose: `<g transform="translate(0 13)">${HEAD}${blush}${shut}${arc('M39 66Q50 73 61 66', 5)}</g>${put(33, 41, hand(PALM), 1.02, -12)}${put(67, 41, `<g transform="scale(-1 1)">${hand(PALM)}</g>`, 1.02, 12)}`,
  think: `${HEAD}${arc('M28 34Q37 26 45 33', 4.6)}${arc('M56 37H71', 4.6)}${dot(39, 43, 5)}${dot(66, 43, 5)}${arc('M38 66Q47 61 56 65', 5)}${put(63, 99, hand(POINT), 1.05, -34)}`,
};

export function pic(name) {
  let body = FACE[name];
  if (!body) { const [thing, extra] = name.split('.'), t = THING[thing], e = EXTRA[extra](t); body = (e.back ?? '') + t.body + (e.front ?? ''); }
  return `<svg viewBox="-7 -5 114 114" aria-hidden="true">${body}</svg>`;
}
export const isFace = name => name in FACE;
