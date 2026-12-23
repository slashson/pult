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
// Каждую можно показать лицом и одной рукой: в другой телефон
const SKIN = '#ffcf3d', HAND = '#ffb02e', dot = (x, y, r = 4.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/>`, arc = (d, w = 5) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const head = (skin = SKIN) => `<circle cx="50" cy="51" r="35" fill="${skin}" ${LINE}/>`, HEAD = head(), blush = `<ellipse cx="27" cy="60" rx="6" ry="4" fill="#ff9a4a"/><ellipse cx="73" cy="60" rx="6" ry="4" fill="#ff9a4a"/>`;
const shut = `${arc('M31 47Q37 52 43 47')}${arc('M57 47Q63 52 69 47')}`, squint = `${arc('M29 38 42 44 29 50')}${arc('M71 38 58 44 71 50')}`;
// Рука: сначала общий контур, потом заливка, чтобы между пальцами не было лишних линий. Запястье в нуле, пальцы вверх
const hand = parts => { const s = parts.map(([x, y, w, h, r, turn = 0]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" transform="rotate(${turn} ${x + w / 2} ${y + h})"/>`).join(''); return `<g fill="${INK}" stroke="${INK}" stroke-width="7" stroke-linejoin="round">${s}</g><g fill="${HAND}">${s}</g>`; };
const FIST = [[-8, -15, 16, 15, 5]], POINT = [...FIST, [-6.5, -34, 7, 24, 3.5]], LONG = [...FIST, [-5, -62, 9, 52, 4.4]], PINCH = [...FIST, [-9, -35, 7, 24, 3.5, 10], [2, -35, 7, 24, 3.5, -10]];
const PALM = [[-9, -17, 18, 17, 6], [-10, -31, 5.2, 19, 2.6, -12], [-4.7, -34, 5.2, 21, 2.6, -3], [.6, -33, 5.2, 20, 2.6, 6], [5.5, -29, 5, 17, 2.5, 16], [-14, -18, 5.5, 14, 2.7, -48]];
const MITT = [[-9, -33, 18, 33, 8], [-14, -20, 6, 16, 3, -30]];
const FACE = {
  tongue: `${HEAD}${blush}${dot(37, 43, 5)}${dot(63, 43, 5)}<path d="M30 57Q50 64 70 57 67 74 50 74 33 74 30 57Z" fill="#7c1f2b" ${LINE}/><path d="M41 67V82Q41 92 50 92 59 92 59 82V67Z" fill="#ff6d86" ${LINE}/>${arc('M50 70V82', 2.6)}`,
  wink: `${HEAD}${blush}${arc('M28 46Q37 38 45 46', 6)}${dot(64, 44, 5.6)}${arc('M56 33Q64 28 72 33', 4.4)}${arc('M36 63Q54 76 68 58', 5.5)}`,
  puff: `<path d="M50 14C70 14 80 27 81 41 96 44 100 63 91 74 82 86 66 87 50 87 34 87 18 86 9 74 0 63 4 44 19 41 20 27 30 14 50 14Z" fill="${SKIN}" ${LINE}/><ellipse cx="21" cy="64" rx="10" ry="9" fill="#ff9a4a"/><ellipse cx="79" cy="64" rx="10" ry="9" fill="#ff9a4a"/>${arc('M35 58Q41 66 35 75', 3.6)}${arc('M65 58Q59 66 65 75', 3.6)}${dot(38, 42, 5)}${dot(62, 42, 5)}${arc('M30 30Q38 25 44 30', 4.4)}${arc('M56 30Q62 25 70 30', 4.4)}<ellipse cx="50" cy="66" rx="4.6" ry="4" fill="#7c1f2b" ${LINE}/>`,
  kiss: `${HEAD}${blush}${shut}<path d="M50 60C46 55 38 58 41 64 38 71 46 76 50 71 54 76 62 71 59 64 62 58 54 55 50 60Z" fill="#ff4b63" ${LINE}/><path d="M86 30C80 25 80 17 86 18 89 14 97 18 94 24 92 28 89 30 86 30Z" fill="#ff4b63" ${LINE}/>`,
  hush: `${HEAD}${dot(37, 42, 5)}${dot(63, 42, 5)}${arc('M29 33 43 31', 4.4)}${arc('M71 33 57 31', 4.4)}<ellipse cx="50" cy="66" rx="8" ry="5" fill="#ff4b63" ${LINE}/>${put(51, 98, hand(POINT), 1.05, 2)}`,
  pig: `${HEAD}${dot(35, 40)}${dot(65, 40)}<ellipse cx="50" cy="56" rx="15" ry="11" fill="#ff9db0" ${LINE}/>${dot(44.5, 56, 3.4)}${dot(55.5, 56, 3.4)}${put(50, 101, hand(POINT), .95, 0)}`,
  mustache: `${HEAD}${dot(36, 38, 5)}${dot(64, 38, 5)}${arc('M27 27Q36 22 43 27', 4.4)}${arc('M57 27Q64 22 73 27', 4.4)}<ellipse cx="50" cy="49" rx="7" ry="5.4" fill="#ff9a4a" ${LINE}/>${arc('M39 76Q50 83 61 76', 5)}${put(99, 64, hand(LONG), 1.18, -90)}`,
  listen: `<g transform="translate(-13 0) rotate(-9 50 51)">${HEAD}${dot(35, 45)}${dot(60, 45)}${arc('M27 34 41 36', 4.4)}${arc('M54 30Q61 26 68 31', 4.4)}<ellipse cx="45" cy="68" rx="6" ry="7" fill="#7c1f2b" ${LINE}/></g>${put(76, 82, `<g transform="scale(-1 1)">${hand(PALM)}</g>`, 1.18, 2)}`,
  phone: `<g transform="translate(-7 0)">${HEAD}${blush}${dot(34, 44, 5)}${dot(60, 44, 5)}<ellipse cx="50" cy="69" rx="9" ry="7" fill="#7c1f2b" ${LINE}/></g><path d="M77 30Q101 52 74 80" fill="none" stroke="${INK}" stroke-width="16" stroke-linecap="round"/><path d="M72 33 84 22M68 77 80 88" fill="none" stroke="${INK}" stroke-width="21" stroke-linecap="round"/><path d="M77 30Q101 52 74 80" fill="none" stroke="#e23b3b" stroke-width="8" stroke-linecap="round"/><path d="M72 33 84 22M68 77 80 88" fill="none" stroke="#e23b3b" stroke-width="13" stroke-linecap="round"/>${put(100, 58, hand([[-9, -20, 18, 20, 6]]), .9, -84)}`,
  sleep: `<g transform="rotate(20 50 51)">${HEAD}${blush}${shut}<ellipse cx="50" cy="68" rx="6" ry="5" fill="#7c1f2b" ${LINE}/></g><path d="M30 86Q26 95 32 96 38 95 34 86Z" fill="#7fd8ff" ${LINE}/><path d="M70 8H86L71 23H88" fill="none" ${LINE}/><path d="M91 28H100L92 37H101" fill="none" stroke="${INK}" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round"/>`,
  palm: `${HEAD}${arc('M37 81Q50 75 63 81', 4.6)}${put(54, 74, hand(PALM), 1.36, -8)}`,
  scream: `${HEAD}${eye(35, 42, 10)}${eye(65, 42, 10)}${arc('M25 25Q33 18 42 24', 4.4)}${arc('M75 25Q67 18 58 24', 4.4)}<ellipse cx="50" cy="71" rx="10" ry="12" fill="#7c1f2b" ${LINE}/><path d="M91 20Q85 31 92 32 99 31 91 20ZM9 20Q15 31 8 32 1 31 9 20Z" fill="#7fd8ff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  unicorn: `<g transform="translate(0 13)"><path d="M20 34Q8 10 34 12 50 -2 66 12 92 10 80 34Z" fill="#ff8fc7" ${LINE}/>${HEAD}${blush}${dot(35, 50, 5)}${dot(65, 50, 5)}${arc('M34 64Q50 80 66 64', 5.5)}</g><path d="M39 47Q50 53 61 47L50 -1Z" fill="#fff6d8" ${LINE}/>${arc('M42 37 57 32M45 24 54 20', 3.6)}`,
  spy: `<g transform="translate(-9 0)">${HEAD}${arc('M23 45Q31 51 39 45', 5.4)}${arc('M38 71Q50 77 60 70', 5)}<circle cx="64" cy="44" r="15" fill="#fff" stroke="${INK}" stroke-width="13"/><circle cx="64" cy="44" r="15" fill="none" stroke="${HAND}" stroke-width="6.4"/>${dot(64, 45, 6)}</g>${put(85, 80, hand([...FIST, [-9, -31, 6, 20, 3, 4], [-2.4, -33, 6, 22, 3, 12], [4, -30, 6, 20, 3, 20]]), 1, -10)}`,
  cross: `${HEAD}<circle cx="35" cy="43" r="12" fill="#fff" ${LINE}/><circle cx="65" cy="43" r="12" fill="#fff" ${LINE}/>${dot(42, 46, 5)}${dot(58, 46, 5)}${arc('M33 72Q41 62 50 70 59 78 67 67', 5.5)}`,
  yawn: `${HEAD}${squint}<ellipse cx="50" cy="69" rx="15" ry="14.5" fill="#7c1f2b" ${LINE}/><path d="M39 77Q50 68 61 77 57 83 50 83 43 83 39 77Z" fill="#ff6d86"/><path d="M80 44Q74 54 81 55 88 54 80 44Z" fill="#7fd8ff" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`,
  cry: `${HEAD}<path d="M31 47H43V84Q37 90 31 83ZM57 47H69V83Q63 90 57 84Z" fill="#6fd3ff" ${LINE}/>${arc('M26 46Q36 38 46 46', 5.4)}${arc('M54 46Q64 38 74 46', 5.4)}${arc('M27 34 41 27', 4.4)}${arc('M73 34 59 27', 4.4)}<path d="M44 74Q50 64 56 74Z" fill="#7c1f2b" ${LINE}/>`,
  rage: `${head('#ff7a4a')}${arc('M23 32 44 42', 7)}${arc('M77 32 56 42', 7)}${dot(35, 49, 5)}${dot(65, 49, 5)}<path d="M30 61Q50 56 70 61V73Q50 79 30 73Z" fill="#fff" ${LINE}/>${arc('M40 60V75M50 59V76M60 60V75', 3)}${arc('M30 67H70', 3)}`,
  salute: `<g transform="translate(-12 5)">${HEAD}${dot(36, 48, 5)}${dot(62, 48, 5)}${arc('M38 69H62', 5.4)}<path d="M17 33Q18 9 50 9 82 9 83 33Q50 24 17 33Z" fill="#2f7fd0" ${LINE}/><path d="M22 34Q50 25 78 34 66 41 50 41 34 41 22 34Z" fill="#1d3f6e" ${LINE}/><circle cx="50" cy="19" r="4.4" fill="#ffd23c" ${LINE}/></g>${put(95, 68, hand(MITT), 1.1, -52)}`,
  stink: `${head('#c6d957')}${squint}${arc('M37 76Q43 70 50 76 57 82 63 76', 5)}${put(50, 100, hand(PINCH), 1.16, 0)}<ellipse cx="50" cy="57" rx="6" ry="5" fill="#ff9a4a" ${LINE}/>`,
};

export function pic(name) {
  let body = FACE[name];
  if (!body) { const [thing, extra] = name.split('.'), t = THING[thing], e = EXTRA[extra](t); body = (e.back ?? '') + t.body + (e.front ?? ''); }
  return `<svg viewBox="-7 -5 114 114" aria-hidden="true">${body}</svg>`;
}
export const isFace = name => name in FACE;
