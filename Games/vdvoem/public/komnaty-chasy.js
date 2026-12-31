// Числа света комнат: одни и те же для шейдера (komnaty-shader.js), дедов (komnaty-vid.js) и расчёта (tools/komnaty-svet.mjs). z здесь вперёд, как в игре
import { ROOMS } from './komnaty.js';
const unit = v => { const l = Math.hypot(...v); return v.map(q => q / l); };
export const MOON = { way: unit([-.8, .52, -.26]), color: '#b4cdff', power: 5.2 }; // откуда светит луна
export const FLAME = { get x() { return ROOMS.svecha.x; }, y: 5.75, get z() { return ROOMS.svecha.z; }, /* по запросу: komnaty.js тоже читает этот файл */ color: '#ffa04a', power: 125, soft: 14 }; // огонь свечи
export const VOLUME = { cell: .8, x0: -76, z0: -72, nx: 185, ny: 18, nz: 123, top: 6, dark: { luna: [.05, .08, .16], aqua: [.03, .06, .075], svecha: [.022, .034, .075], neon: [.03, .025, .075] } }; // dark: еле заметный свет из щелей, чтобы чёрного не было
export const NIGHT = { i0: 69, k0: 0, nx: 57, nz: 55, top: 1.5 }; // кусок того же объёма вокруг «Часа свечи», посчитанный без свечи (komnaty-temno.bin): в кубиках от начала VOLUME
export const TOKA = { i0: 125, k0: 18, nx: 60, nz: 83, top: 6, hot: 3.4, warm: [1, .139, .012], cold: [.03, .574, 1], pink: [1, .071, .27] }; // то же вокруг «Неонового часа» без вывески (komnaty-tok.bin): три слоя темноты, тепло цифр и ламп, свет вывески. warm: их цвет, cold: кольца часов, pink: вывески
// Сдвинули вещь, а свет не пересчитали: сумма не сойдётся, и игра напишет об этом в консоль
export function keyOf({ solids, lights, X, Z }) { let h = 5381; const eat = v => { h = Math.imul(h, 33) + Math.round(v * 100 + .013) | 0; }; for (const s of solids) { eat(s.x0 - X); eat(s.z1 - Z); eat(s.y1); eat(s.turn?.a ?? 0); } for (const l of lights) { eat(l.x); eat(l.y); eat(l.z); eat(l.power); } for (const o of [MOON, FLAME]) eat(o.power); eat(MOON.way[0]); eat(FLAME.y); return `komnaty-${(h >>> 0).toString(16)}-${solids.length}`; }
