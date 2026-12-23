// Воздух: во сне висит холодная пыль, наяву пыльца, светлячки, пушинки, листья и бабочки-ноты. Без памяти: место каждой пылинки считается от времени, поэтому стоит на паузе и не стоит ничего
import { quad, pack } from './fx-draw.js';
const PX = 3200, PY = 1900, h = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); }, clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
const wrap = (v, c, p) => v + p * Math.round((c - v) / p);

// У каждого мира своё: colors краски и ноты, petals и leaves летят по кромке пробуждения, bits летит из-под ног, dust цвет пыли, tuft: растёт ли трава
// air: [вид, сколько, размер, цвета]. wind: куда несёт, единиц в секунду
export const WORLDS = {
  bor: { colors: 'GPMBR', petals: ['petal1', 'petal2'], leaves: ['leaf1', 'leaf2'], bits: ['blade1', 'blade2', 'blade1', 'clod1', 'peb2'], big: ['clod1', 'clod2', 'peb2', 'peb1'], dust: [1, .95, .8], tuft: true, wind: 26, air: [['mote', 62, .85, [[1, .9, .5], [1, .97, .75]]], ['seed', 22, .95, null], ['fly', 11, 1.1, [[.85, 1, .4], [1, .9, .4]]], ['leaf', 26, .85, ['leaf2', 'petal1', 'leaf1', 'leaf3', 'petal2']], ['wing', 5, .62, ['wing1', 'wing2', 'wing3']]] },
  gory: { colors: 'BVPGR', petals: ['petal3', 'petal1'], leaves: ['leaf3', 'leaf2'], bits: ['peb1', 'peb3', 'blade2'], big: ['peb1', 'peb3', 'peb2'], dust: [.97, .9, 1], wind: 90, air: [['mote', 44, .8, [[1, .93, .8], [.8, .95, 1]]], ['seed', 20, .85, null], ['leaf', 22, .85, ['leaf3', 'petal3', 'petal1']], ['wing', 4, .62, ['wing2', 'wing1']]] },
  disko: { colors: 'PVBG', petals: ['petal3', 'tile'], leaves: ['curl1', 'curl3'], bits: ['tile', 'peb3'], big: ['tile', 'peb3', 'peb1'], dust: [.95, .84, 1], wind: 10, air: [['mote', 48, .95, [[1, .45, .85], [.45, .85, 1], [1, .85, .4]]], ['leaf', 22, .95, ['tile', 'curl2', 'tile']], ['fly', 10, 1.2, [[1, .4, .9], [.4, .8, 1]]], ['wing', 4, .62, ['wing1', 'wing2']]] },
  chas: { colors: 'GRBV', petals: ['petal2', 'gear'], leaves: ['leaf3', 'gear'], bits: ['gear', 'peb2', 'peb2'], big: ['gear', 'peb2', 'peb1'], dust: [1, .92, .78], wind: 14, air: [['mote', 60, .8, [[1, .8, .4], [1, .92, .7]]], ['leaf', 18, .6, ['gear', 'leaf3']], ['fly', 7, 1, [[1, .75, .35]]], ['wing', 4, .62, ['wing1', 'wing3']]] },
};

export function createAir(wake, floor) {
  let list = [], A = null, wind = 20; const lamps = Array.from({ length: 4 }, () => [0, 0, 0, null]); let lit = 0;
  const me = {
    lamps, get lit() { return lit; },
    level(art, world) {
      A = art; wind = world.wind; list = []; let i = 0; for (const [kind, n, size, looks] of world.air) for (let k = 0; k < n; k++, i++) { const look = looks?.[Math.floor(h(i, 9) * looks.length)]; list.push({ kind, i, back: kind !== 'wing' && kind !== 'fly' && i % 5 < 2, x: h(i, 1) * PX, y: h(i, 2) * PY, s: size * (.65 + h(i, 3) * .7), p: h(i, 4) * 6.28, v: .5 + h(i, 5), art: kind === 'leaf' || kind === 'wing' ? art[look] : art[kind], c: Array.isArray(look) ? look : [1, 1, 1], fluff: h(i, 6) < .3 }); }
      while (i < 190) { list.push({ kind: 'cold', i, back: i % 3 === 0, x: h(i, 1) * PX, y: h(i, 2) * PY, s: .5 + h(i, 3) * .6, p: h(i, 4) * 6.28, v: .5 + h(i, 5), art: art.mote, c: [1, 1, 1], fluff: h(i, 6) < .2 }); i++; }
    },
    draw(b, back, T, beat, view, near) {
      const [cx, cy, vw, vh] = view, pulse = Math.max(0, 1 - (beat % 1) * 2.2) ** 2; if (!back) lit = 0;
      for (let n = 0; n < list.length; n++) {
        const q = list[n]; if (q.back !== back) continue; let { kind } = q; const p = q.p, v = q.v;
        if (kind === 'wing') { butterfly(b, q, T, cx, cy, vw, vh, near); continue; }
        const fall = kind === 'leaf' ? 46 : kind === 'seed' ? 12 : -7, x = wrap(q.x + T * wind * v + Math.sin(T * .4 * v + p) * 60, cx, PX), y = wrap(q.y + T * fall * v + Math.sin(T * .6 * v + p * 2) * 34, cy, PY); if (Math.abs(x - cx) > vw + 60 || Math.abs(y - cy) > vh + 60) continue;
        const open = back ? 1 : (1 - wake.earth(x, y) * 1.6) * near(x, y); if (open <= 0) continue; const age = wake.since(x, y), k = clamp(age * 1.6), cold = 1 - k, deep = back ? .7 : open; // в толще земли воздуха нет
        if (cold > .02) { const a = cold * deep * (.34 + .16 * Math.sin(T * .7 + p)); if (q.fluff) quad(b, A.seed, x, y, p + T * .1, .34, .34, pack(.62, .72, 1, a * .8, 0), .5); else quad(b, A.mote, x, y, 0, q.s * .62 * deep, q.s * .62 * deep, pack(.55, .7, 1, a, .5), .8); }
        if (k < .02 || kind === 'cold') continue; const jump = 1 + .8 * Math.exp(-age * 3) * Math.sin(Math.min(age, 1) * 9), s = q.s * jump * deep, c = q.c; // проснулся: подпрыгнул
        if (kind === 'mote') quad(b, q.art, x, y, 0, s, s, pack(c[0], c[1], c[2], k * (.55 + .4 * Math.sin(T * 1.7 * v + p)) * deep, .8), 1.15);
        else if (kind === 'seed') quad(b, q.art, x, y, Math.sin(T * .9 + p) * .5, s, s, pack(1, 1, 1, k * .9 * deep, 0), .5);
        else if (kind === 'fly') { const on = clamp(Math.sin(T * 1.1 * v + p) * 1.6 + .5) * (.8 + .4 * pulse), y1 = y + Math.sin(T * 2.1 + p) * 14; quad(b, A.glow, x, y1, 0, .34 * s, .34 * s, pack(c[0], c[1], c[2], k * on * .5, 1), 1); quad(b, A.mote, x, y1, 0, .62 * s, .62 * s, pack(1, 1, .85, k * (.3 + on * .7), .6), 1.5); if (lit < 4 && on > .3) { const l = lamps[lit++]; l[0] = x; l[1] = y1; l[2] = k * on * .55; l[3] = c; } }
        else { const f = Math.cos(T * 1.5 * v + p); quad(b, q.art, x, y, Math.sin(T * .8 * v + p) * .9 + p, s, s * (.3 + .7 * Math.abs(f)) * (f < 0 ? -1 : 1), pack(1, 1, 1, k * deep, 0), .15); }
      }
    },
  };
  // Бабочка-нота: тельце нота, крылья хлопают
  function butterfly(b, q, T, cx, cy, vw, vh, near) {
    const p = q.p, home = wrap(q.x, cx, PX), ground = floor.at(home, cy - vh, 0), y0 = ground < cy + vh + 200 ? ground - 190 - 130 * h(q.i, 7) : cy - vh * .3; const x = home + Math.sin(T * .37 * q.v + p) * 210 + Math.sin(T * 1.1 + p) * 40, y = y0 + Math.sin(T * .53 * q.v + p * 2) * 80 + Math.sin(T * 2.3 + p) * 16; if (Math.abs(x - cx) > vw + 60) return;
    const age = wake.since(x, y); const clear = near(x, y); if (age <= 0 || clear < .02) return; const s = q.s * clamp(age * 2) * (1 + .5 * Math.exp(-age * 3) * Math.sin(age * 12)), flap = .25 + .75 * Math.abs(Math.sin(T * 7.5 + p)), side = Math.cos(T * .37 * q.v + p) < 0 ? -1 : 1, tilt = Math.sin(T * 1.1 + p) * .25, col = pack(1, 1, 1, clear, 0);
    quad(b, q.art, x - side * 3 * s, y, tilt - side * .5, side * -flap * s * .82, s * .9, pack(.8, .8, .92, clear, 0), .3); quad(b, q.art, x + side * 1 * s, y, tilt + side * .1, side * flap * s, s, col, .4); quad(b, A.note1G, x, y + 3 * s, tilt + side * .3, s * .8, s * .8, col, .6);
  }
  return me;
}
