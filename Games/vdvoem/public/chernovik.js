// Карта «Черновик»: огромная тетрадь, где на каждой странице своя идея. Посередине дорога из деревянной линейки, по обе стороны полосы идей: зашёл с линейки, попробовал, вышел на неё же дальше.
// Идея это одна строка в IDEAS и свой файл ideya-*.js (правила) с картинкой ideya-*-vid.js. Общее у всех: chernovik-pravila.js (ящики, бот, возврат) и chernovik-look.js (вид). Упал: возвращаешься туда, где стоял, смертей здесь нет.
import { AT, PITCH, SIDE, prune, strip } from './chernovik-pravila.js';
import { follow, inoeOf, places } from './inoe.js';
import { makeSound } from './chernovik-zvuk.js';
import { makeOglavlenie } from './ideya-oglavlenie.js';
import { makePotolok } from './ideya-potolok.js';
import { makeStakany } from './ideya-stakany.js';
import { makePodtyazhki } from './ideya-podtyazhki.js';
import { makeStop } from './ideya-stop.js';
import { makeRost } from './ideya-rost.js';
import { makeMost } from './ideya-most.js';
import { makeDzyn } from './ideya-dzyn.js';
import { makeKasseta } from './ideya-kasseta.js';
import { makeDoska } from './ideya-doska.js';
import { makeSamolet } from './ideya-samolet.js';
import { makeFonar } from './ideya-fonar.js';
import { makeElochka } from './ideya-elochka.js';
import { makeObman } from './ideya-obman.js';
import { makeTen } from './ideya-ten.js';
import { makeYadro } from './ideya-yadro.js';
import { makeFoto } from './ideya-foto.js';
import { makeSharik } from './ideya-sharik.js';
import { makeDedobol } from './ideya-dedobol.js';
import { makeVchera } from './ideya-vchera.js';

export const title = 'Черновик', tilt = .46, at = AT;
// side: -1 слева от линейки, 1 справа. row: который по счёту ряд. how: одна фраза, что делать, её пишет карандашом chernovik-risunki
export const IDEAS = [
  { key: 'potolok', name: 'Вверх ногами', how: 'наступи на стрелку, и ты на потолке', color: '#4f8bd6', side: -1, row: 0, make: makePotolok },
  { key: 'stakany', name: 'Два стакана', how: 'в один прыгнул, из другого вылетел', color: '#e08a3c', side: 1, row: 0, make: makeStakany },
  { key: 'podtyazhki', name: 'Одни подтяжки', how: 'друг стоит, ты отбеги, натяни и прыгай', color: '#cf5a4a', side: -1, row: 1, make: makePodtyazhki },
  { key: 'stop', name: 'Стоп-время', how: 'один держит время, другой бежит по каплям', color: '#5a6fb8', side: 1, row: 1, make: makeStop },
  { key: 'rost', name: 'Кто большой', how: 'присел и держишь: ты мышонок, друг великан', color: '#6f9a56', side: -1, row: 2, make: makeRost },
  { key: 'most', name: 'Мост пальцем', how: 'один рисует на телефоне, другой по линии бежит', color: '#2f9c95', side: 1, row: 2, make: makeMost },
  { key: 'dzyn', name: 'Дзынь', how: 'вместе прыгнули и вместе ещё раз: чокнулись', color: '#c9862e', side: -1, row: 3, make: makeDzyn },
  { key: 'kasseta', name: 'Кассета', how: 'пять секунд пишут тебя, потом двойник повторяет', color: '#a2557f', side: 1, row: 3, make: makeKasseta },
  { key: 'doska', name: 'Подкидная доска', how: 'друг стоит на краю, а ты бей вниз по другому', color: '#c4524a', side: -1, row: 4, make: makeDoska },
  { key: 'samolet', name: 'Самолётик', how: 'верхом вдвоём: один рулит вбок, другой вверх и вниз', color: '#3f86c9', side: 1, row: 4, make: makeSamolet },
  { key: 'fonar', name: 'Фонарик', how: 'темно, и настоящее только то, на что светит друг', color: '#d08a1e', side: -1, row: 5, make: makeFonar },
  { key: 'elochka', name: 'Ёлочка', how: 'играйте ногами: кто ближе, тот и наступает на цветную', color: '#3f8f5a', side: 1, row: 5, make: makeElochka },
  { key: 'ten', name: 'Тень', how: 'подойди к лампе: тень вырастет и поднимет друга', color: '#c07a2c', side: -1, row: 6, make: makeTen },
  { key: 'obman', name: 'Обман зрения', how: 'тащи кубик вдаль: чем дальше, тем он больше', color: '#7a5cb0', side: 1, row: 6, make: makeObman },
  { key: 'yadro', name: 'Дед-ядро', how: 'раскрути друга на верёвке, а он отпустится: кегли', color: '#c43d66', side: -1, row: 7, make: makeYadro },
  { key: 'foto', name: 'Фотокарточка', how: 'друг прыгнул, ты щёлкнул: он стоит на своём снимке', color: '#2f7f8f', side: 1, row: 7, make: makeFoto },
  { key: 'sharik', name: 'Шарик', how: 'друга надули, и он несёт тебя вверх за нитку', color: '#d8574f', side: -1, row: 8, make: makeSharik },
  { key: 'dedobol', name: 'Дедобол', how: 'вы оба мячи: столкни друга с тарелки', color: '#2f6fb0', side: 1, row: 8, make: makeDedobol },
  { key: 'vchera', name: 'Вчера и сегодня', how: 'вчера посадил жёлудь, а сегодня друг уже на дубе', color: '#8a5a2f', side: -1, row: 9, make: makeVchera },
];
export const ROWS = Math.max(...IDEAS.map(q => q.row)) + 1, ROAD = { x: 3.5, z0: -28, z1: ROWS * PITCH + 8 };

export function make(X, Z) {
  places.length = 0; const road = strip({ zone: 0, name: '', color: '#d9b36a', side: 0, row: 0 }), all = IDEAS.map((q, i) => { const T = strip({ ...q, zone: i + 1 }); return { ...q, T, m: q.make(T) }; }); // zone 0 это сама линейка
  const sheets = [-1, 1].map((side, i) => strip({ zone: IDEAS.length + 1 + i, name: 'Оглавление', color: '#8a93a8', side, row: -21.4 / PITCH })), names = makeOglavlenie(sheets, all, X, Z);
  road.box(-ROAD.x, ROAD.x, ROAD.z0 - 2, ROAD.z1 - 2, -.5, 0, { kind: 'wood', color: '#dcb670' });
  for (let z = ROAD.z0 + 4; z < ROAD.z1; z += 18) for (const x of [-2.4, 2.4]) road.draw({ t: 'pencil', x, z, y0: -9, y1: -.5, color: ['#d9534a', '#4f9a5e', '#3f73c4', '#e0a23a'][Math.abs(Math.round(z / 18)) % 4] });
  for (const { T, side } of all) for (const [a, b] of T.tabs ?? [[3, 6.4], [38.8, 42]]) { const x = side > 0 ? [ROAD.x - SIDE, -6] : [6, SIDE - ROAD.x]; T.box(x[0], x[1], a, b, -.3, 0, { kind: 'ruled', color: '#efe7d2' }); } // закладки: с линейки на страницу и обратно
  // Своя «механика» карты: следит, чтобы упавшие возвращались туда, где ещё есть пол, и рисует саму карту
  const karta = {
    name: 'Черновик', ideas: [{ T: sheets[0], m: names, sheet: true }, ...all], road: ROAD, spots: [[X, Z - 20, 0]],
    step(level, heroes) { if (karta.level !== level) { karta.level = level; for (const q of all) q.m.level = level; } for (const o of heroes) { const p = inoeOf(o); if (o.inoe !== p) { o.inoe = p; if (o.dead && [o.dead.from, o.dead.to, o.dead.eye].some(q => inoeOf(q) !== p)) { for (const q of [o.dead.from, o.dead.to, o.dead.eye]) follow(q, p); o.news.push('table'); } if (!o.moved) o.safe = []; o.moved = false; for (const q of heroes) if (q !== o && q.tooth?.target?.o === o) level.tooth.drop(q); } if (!o.ground && (p ? o.y < p.to.y - 2 : o.y < -2)) prune(level, o); } const [a, b] = heroes, human = heroes.findIndex(o => !o.bot); if (b && human !== karta.human) { if (karta.human >= 0 && human >= 0 && inoeOf(a) !== inoeOf(b)) heroes[human].news.push('table'); karta.human = human; } }, // поменялись дедами, а второй в другом месте: камера сразу там
    hear(men) { sound ??= makeSound(); for (const { m } of karta.ideas) sound.step(m, men); }, quiet() { sound?.quiet(); },
    vid: () => import('./chernovik-vid.js'),
  }; let sound = null;
  for (const { T } of all) { T.ends = [Z + ROAD.z0, Z + ROAD.z1]; T.line = X; } // где кончается линейка: дальше неё самолётик не улетает
  for (const { m } of all) { const { bot } = m; m.level = null; if (bot) m.bot = (me, friend, dt) => m.level && !(me.held?.by && me.held.by !== m) && (!m.T || me.held || inoeOf(me) || !m.T.on(friend, -.5, PITCH - 1, 10) || me.y > -1 && m.T.on(me, -3.5, PITCH - 2.5, 14)) ? bot(me, friend, dt) : null; } // друг уже на этой странице, а бот ещё на другой: дела ему здесь нет, пусть сначала догонит, как везде. Друг не здесь: механика сама скажет null и забудет, что задумала. А если бота держит другая идея (везёт самолётик), эта его не зовёт, иначе он спрыгивает к ней на лету. // бот спрашивает пол и стены у уровня, а уровень известен с первого шага
  const bottom = { x0: X - 80, x1: X + 80, y0: -15, y1: -14, z0: Z - 96, z1: Z + ROAD.z1 + 86, look: 'bumaga', color: '#e6dfcd', hidden: true }; // дно ниже черты, за которой игра возвращает упавшего: на него не встают, но тени деда есть куда лечь
  const mechs = [karta, names, ...all.map(q => q.m)], strips = [road, ...sheets, ...all.map(q => q.T)], of = k => strips.flatMap(s => s[k]);
  const roads = [[[X, ROAD.z0, 0], [X, ROAD.z1 - 3, 0]], ...all.map(({ T }) => [[T.X, T.Z + 2, 0], [T.X, T.Z + (T.road ?? 41), 0]])];
  return { X, Z, room: { x0: X - 75, x1: X + 75, z0: Z - 90, z1: Z + ROAD.z1 + 80 }, start: [[X - 1.2, 0, Z - 22], [X + 1.2, 0, Z - 22]], solids: [...of('solids'), bottom], signs: of('signs'), list: of('list'), plates: [], roads, mechs, strips };
}
