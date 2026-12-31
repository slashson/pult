// Стол для счёта света: какие ящики на нём стоят и где горят лампочки. Без three и без страницы: этим пользуются и игра (stol-svet.js), и tools/stol-karta.mjs.
// Всё от середины скатерти, в осях экрана: z с обратным знаком, верх скатерти это 0. Поэтому карта не зависит от того, где в мире стоит стол
import { sum } from './svet-schet.js';
export const HOW = { res: 4, rays: 192, soft: 20, bounce: 96, passes: 3, air: { step: .5, rays: 96 } };
// Свет в комнате вечером: тёплая люстра сзади слева, потолок мягкий, снизу отсвечивает пол
const lin = (hex, k) => [1, 3, 5].map(i => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4) * k; }), unit = v => { const l = Math.hypot(...v); return v.map(x => x / l); };
export const ROOM_SKY = { way: unit([-5, 10, 7]), sun: lin('#ffe2bd', 1.75), top: lin('#bcc4e4', .56), rim: lin('#d0b8a8', .36), gold: lin('#ffcf98', .74), under: lin('#8a6146', .34), lamp: lin('#ffb765', 3.0) };
// Круглое и мятое берёт свет из воздуха вокруг (объёмная карта): на нём плоская карта дала бы швы. Остальное с подробной карты по граням
const ROUND = new Set(['podol', 'nozhki', 'stul', 'radio', 'radio-ruchka', 'kolbasa', 'kolbasa-srez', 'kruzhok', 'pepel', 'buhanka', 'buhanka-srez', 'vobla', 'vobla-hvost', 'ikra', 'samovar', 'samovar-verh', 'chaynik', 'samovar-nos', 'tarelka', 'tort-kusok', 'tort-kroshka', 'shapka', 'kastryulya', 'kastryulya-ruchka', 'paket', 'bulka', 'luk', 'limon', 'voda', 'voda-gorlo', 'voda-kryshka', 'salo', 'nozh', 'nozh-ruchka', 'bant', 'pivo', 'pivo-gorlo', 'banka', 'shar', 'fitil', 'testo', 'muka-pyl', 'pelmen', 'muka', 'mandarin', 'mandariny', 'kurtka', 'olivye', 'lozhka', 'lozhka-ruchka', 'olivye-kubik', 'chay', 'nitka', 'yarlyk']);
const WHOLE = new Set(['radio', 'vodka', 'shapka', 'pizza', 'kastryulya', 'voda', 'podarok', 'pivo', 'igrushki', 'salyut', 'kurtka', 'samovar', 'muka']);
export const flatPart = part => !ROUND.has(part);
const tone = hex => lin(/^#[0-9a-f]{6}$/i.test(hex ?? '') ? hex : '#888888', .85);
// Повёрнутая вещь: flat это ящик, как он стоял бы ровно, turn: { x, z, a } точка и угол игры. На экране z перевёрнут, поэтому и угол с минусом
export const rotOf = (s, X, Z) => s.turn?.a ? { rot: { x: s.turn.x - X, z: Z - s.turn.z, c: Math.cos(s.turn.a), s: -Math.sin(s.turn.a) } } : {};
export function worldOf(place) {
  const t = place.solids.find(s => s.part === 'skatert'), top = t.y1, X = (t.x0 + t.x1) / 2, Z = (t.z0 + t.z1) / 2, W = (t.x1 - t.x0) / 2, L = (t.z1 - t.z0) / 2, solids = [], boxes = [];
  const put = (s, draw, lo, hi, color = s.color) => { solids.push(s); boxes.push({ lo, hi, color: tone(color), draw, ...rotOf(s, X, Z) }); }, at = s => { const f = s.flat ?? s; return [[f.x0 - X, s.y0 - top, Z - f.z1], [f.x1 - X, s.y1 - top, Z - f.z0]]; };
  const cloth = t; put(cloth, true, [-W, -1, -L], [W, 0, L], '#e6dcc6'); // первый ящик это пол
  // Вещь, сложенная из полосок и букв впритык (коробка с надписью), для света один ящик: иначе на ней швы
  const kin = new Map(); for (const s of place.solids) if (s.part && s !== cloth && WHOLE.has(s.part)) { const k = `${s.part} ${s.no}`; if (!kin.has(k)) kin.set(k, []); kin.get(k).push(s); }
  for (const list of kin.values()) { const all = list.map(at), lo = [0, 1, 2].map(k => Math.min(...all.map(b => b[0][k]))), hi = [0, 1, 2].map(k => Math.max(...all.map(b => b[1][k]))); solids.push(list); boxes.push({ lo, hi, color: tone(list.at(-1).color), draw: flatPart(list[0].part), ...rotOf(list[0], X, Z) }); }
  for (const s of place.solids) { if (s === cloth || s.part === 'provod' || s.part === 'muka-pyl' || s.part && WHOLE.has(s.part)) continue; const [lo, hi] = at(s); if (hi[1] <= .01) continue; if (s.part) put(s, flatPart(s.part), lo, hi); else if (hi[1] > 1 && lo[0] < W + 4 && hi[0] > -W - 4 && lo[2] < L + 4 && hi[2] > -L - 4) put(s, false, [lo[0], Math.max(-6, lo[1]), lo[2]], hi); } // спинки стульев только заслоняют
  const lamps = place.lamps.filter(l => l.part).map(l => ({ at: [l.x - X, l.y - top + .42, Z - l.z], size: [.3, .1, .3], power: l.strong ?? l.power }));
  return { origin: [X, top, -Z], solids, world: { boxes, lamps, lava: [], room: [-W - 4, -L - 4, W + 4, L + 4] } };
}
export const keyOf = world => `${sum(world, [HOW.res, HOW.rays, HOW.soft, HOW.bounce, HOW.passes, HOW.air.step, HOW.air.rays, ...Object.values(ROOM_SKY).flat(), ...world.boxes.flatMap(b => b.rot ? [b.rot.x, b.rot.z, b.rot.c * 100, b.rot.s * 100] : [])])}-1`;
