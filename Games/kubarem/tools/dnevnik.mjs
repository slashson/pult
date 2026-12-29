// Что рассказал дневник: где и почему было неудобно. Читает память игры, которую ведёт лаунчер.
//   node Games/kubarem/tools/dnevnik.mjs            партии из npm start (.data/games/kubarem.json)
//   node Games/kubarem/tools/dnevnik.mjs --dev      партии из npm run dev
//   node Games/kubarem/tools/dnevnik.mjs файл.json  любой другой файл
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { HELP } from '../public/diary.js'; import { makeCourse } from '../public/course.js';

const PLACE = makeCourse(() => .5).places.map(p => p.name);
const num = (v, n = 1) => (+v).toFixed(n).replace('.', ','), pct = (a, b) => b ? `${Math.round(a / b * 100)}%` : '0%', sum = a => a.reduce((s, v) => s + v, 0), mid = (a, p = .5) => a.length ? [...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0;
const many = (n, one, few, lots) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? few : lots}`, times = n => many(n, 'раз', 'раза', 'раз');
const WHO = { arm: 'стрелка', guy: 'человечек', ball: 'бочонок', card: 'карта' }, LONG = 5.2; // метров в прыжке
const where = (list, z) => { const i = list.places?.findLastIndex(p => z >= p) ?? -1; return i >= 0 ? PLACE[i] ?? '?' : '?'; };
const starts = { places: makeCourse(() => .5).places.map(p => p.z0) }, at = z => `${where(starts, z)}, ${Math.round(z)} м`;
const jumps = f => f.ev.filter(e => e[0] === 'j' && e[6] !== 3).map(([, t, z, x, lead, gap, end, help]) => ({ t, z, x, lead, gap, end, help })), falls = f => f.ev.filter(e => e[0] === 'x').map(([, t, z, x, why, n, lead, gap]) => ({ t, z, x, why, n, lead, gap }));

function reason({ why, n, lead, gap }) {
  const when = lead === null || lead === undefined ? '' : lead < 0 ? `, прыгнул через ${num(-lead, 2)} с после края` : `, прыгнул за ${num(lead, 2)} с до края, яма ${num(gap)} м`;
  return { soon: `прыгнул рано, за ${num(n, 2)} с до края, сел у ямы и сбежал в неё`, late: `нажал поздно, через ${num(n, 2)} с после края`, none: 'не прыгал, пробежал прямо в яму', edge: 'не прыгал, сошёл вбок', slip: 'съехал с края, палец был поднят', hit: `сбили: ${WHO[n] ?? n}`, short: `не долетел ${num(n)} м${when}`, far: `перелетел на ${num(n)} м${when}`, side: `улетел вбок мимо на ${num(n)} м${when}` }[why] ?? 'непонятно как';
}

export function report(memory) {
  const out = [], runs = Object.keys(memory).filter(k => /^dnevnik\d+$/.test(k)).map(k => memory[k]).filter(r => r?.v === 1).sort((a, b) => a.n - b.n); if (!runs.length) return ['Партий в дневнике пока нет.'];
  for (const r of runs) {
    const all = sum(r.frames), race = r.gate === null ? 0 : r.t - r.gate;
    out.push('', `Партия ${r.n}, ${new Date(r.at).toLocaleString('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}: ${r.gate === null ? 'вышли ещё на разминке' : `ворота упали на ${num(r.gate)}-й секунде, забег ${num(race, 0)} с${r.end ? '' : ', вышли не доиграв'}`}. Кадры: вовремя ${pct(r.frames[0], all)}, дольше 34 мс ${pct(r.frames[2] + r.frames[3], all)}, самый долгий ${r.worst} мс`);
    r.men.forEach((f, i) => {
      const j = jumps(f), x = falls(f), ok = j.filter(q => q.end === 1 || q.end === 2), lost = sum(Object.values(f.lost)), turn = sum(f.dir), part = (...k) => sum(k.map(n => f.dir[n]));
      out.push(`  Человек ${i + 1}${f.keys ? ' с клавиатуры' : ''}: ${f.done !== null ? `дошёл, место ${f.place}` : 'не дошёл'}. Первый шаг на ${num(f.run ?? 0)}-й секунде, первый прыжок на ${num(f.leap ?? 0)}-й`);
      out.push(`    Касаний ${f.taps}: прыжков ${f.jumps}, вторых в воздухе ${f.lifts}, впустую ${lost}${lost ? ` (в воздухе ${f.lost.air}, пока катился ${f.lost.roll}, пока его не было ${f.lost.out})` : ''}`);
      if (j.length) out.push(`    Через ямы прыгал ${times(j.length)}: обычно ${lead(mid(j.map(q => q.lead)))}, уже за краем ${j.filter(q => q.lead < 0).length}, раньше чем за 0,35 с ${j.filter(q => q.lead > .35).length}. Перелетел ${ok.length}, упал ${j.filter(q => q.end === 0).length}, сбили в полёте ${j.filter(q => q.end === 4).length}`);
      const helped = [['касание после края', HELP.late], ['раннее касание', HELP.early], ['вскарабкался', HELP.climb], ['магнит', HELP.magnet], ['второе касание', HELP.lift], ['простили удар', HELP.grace]].map(([name, bit]) => [name, j.filter(q => q.help & bit).length]).filter(q => q[1]); if (helped.length) out.push(`    Помогла игра: ${helped.map(q => `${q[0]} ${q[1]}`).join(', ')}`);
      for (const q of x) out.push(`    Упал: ${at(q.z)}: ${reason(q)}`); if (f.falls > x.length) out.push(`    и ещё ${times(f.falls - x.length)}`);
      const k = {}; for (const e of f.ev) if (e[0] === 'k') { const name = `${where(starts, e[2])}, ${WHO[e[4]] ?? e[4]}`; k[name] = (k[name] ?? 0) + 1; } if (f.hits) out.push(`    Сбили ${times(f.hits)}: ${Object.entries(k).map(([a, b]) => `${a} ${b}`).join('; ')}`);
      out.push(`    Стик: вёл ${num(f.go, 0)} с, в забеге стоял ${num(f.stand, 0)} с, палец отрывал ${times(f.ups)}. Прямо вперёд ${pct(part(0), turn)}, наискось ${pct(part(1, 2, 10, 11), turn)}, вбок ${pct(part(3, 9), turn)}, назад ${pct(part(4, 5, 6, 7, 8), turn)}. Не в полный ход ${pct(f.len[0] + f.len[1], sum(f.len))}. Дрожь ${f.turn}° в секунду, резких разворотов ${f.flips}`);
      for (const e of f.ev) if (e[0] === 's') out.push(`    Стоял, хотя вёл: ${at(e[2])}, ${num(e[4])} с, ${e[5] === 'rim' ? 'держал край' : 'упёрся'}`);
      if (f.cups) out.push(`    Стаканчик забирал ${times(f.cups)}`); if (f.walls) out.push(`    Лбом в тяжёлую карту ${times(f.walls)}`);
    });
  }
  return [...out, '', 'Выводы по всем партиям:', ...verdict(runs).map(s => `  ${s}`)];
}
const lead = v => v < 0 ? `${num(-v, 2)} с после края` : `${num(v, 2)} с до края`;

// Что крутить. Пороги грубые, меньше десяти прыжков через ямы выводов не дают
function verdict(runs) {
  const men = runs.flatMap(r => r.men), j = men.flatMap(jumps), x = men.flatMap(falls), out = [], F = runs.at(-1).feel, late = j.filter(q => q.lead < 0).map(q => -q.lead).concat(x.filter(q => q.why === 'late').map(q => q.n)), n = j.length, mash = men.filter(f => f.go > 10 && f.taps / f.go > 1), calm = men.filter(f => !mash.includes(f)), taps = sum(calm.map(f => f.taps)), lost = sum(calm.map(f => f.lost.air)), go = sum(men.map(f => f.go)), stand = sum(men.map(f => f.stand));
  if (n < 10) out.push(`Прыжков через ямы всего ${n}: для выводов мало, нужна ещё партия.`);
  else {
    out.push(`Прыжков через ямы ${n}. Обычно жмёт ${lead(mid(j.map(q => q.lead)))}, девять из десяти между ${lead(mid(j.map(q => q.lead), .95))} и ${lead(mid(j.map(q => q.lead), .05))}.`);
    const need = mid(late, .9); if (late.length / n > .15) out.push(`Жмёт поздно: ${pct(late.length, n)} касаний уже за краем. ${need > .3 ? 'Часть опаздывает больше чем на 0,3 с, запасом это не лечится: край и яму надо показывать раньше.' : `Сейчас FEEL.late ${num(F.late, 2)}, девяти из десяти опозданий хватит ${num(need, 2)}.`}`);
    const short = x.filter(q => q.why === 'short'), soon = short.filter(q => q.lead > 0 && q.lead * F.run + q.gap > LONG).concat(x.filter(q => q.why === 'soon')); if (soon.length > 1) out.push(`Прыгает рано: не долетел или сел у ямы и сбежал в неё ${times(soon.length)}. Ямы короче, прыжок длиннее (FEEL.jump) или край после приземления держит дольше.`);
  }
  const why = {}; for (const q of x) why[q.why] = (why[q.why] ?? 0) + 1; const names = { soon: 'прыгнул рано', late: 'нажал поздно', none: 'не прыгал', edge: 'сошёл вбок', slip: 'съехал', hit: 'сбили', short: 'не долетел', far: 'перелетел', side: 'улетел вбок', odd: 'непонятно' };
  if (x.length) out.push(`Падений ${x.length}: ${Object.entries(why).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${names[k]} ${v}`).join(', ')}.`);
  const spots = {}; for (const f of men) for (const e of f.ev) if (e[0] === 'k' || e[0] === 'x' && e[4] !== 'hit') { const p = where(starts, e[2]); spots[p] = (spots[p] ?? 0) + 1; } const worst = Object.entries(spots).sort((a, b) => b[1] - a[1])[0]; if (worst) out.push(`Труднее всего: ${worst[0]}, упал или сбили ${times(worst[1])}.`);
  if ((why.none ?? 0) > 1) out.push('Бежит в яму и не жмёт: её не видно или не успевает понять. Это к картинке, а не к пальцам.');
  if ((why.side ?? 0) + (why.edge ?? 0) > 1) out.push('Уходит вбок: площадки шире или в полёте слабее руль (FEEL.air).');
  if (mash.length) out.push(`Долбит прыжок ${mash.length} из ${men.length}: ${num(sum(mash.map(f => f.taps)) / sum(mash.map(f => f.go)))} касания в секунду бега. Его касания в воздухе не в счёт: это не про память о касании, а про то, что ждать нужного мига неинтересно или непонятно.`);
  if (taps && lost / taps > .15) out.push(`Каждое ${Math.round(taps / lost)}-е касание пропадает в воздухе: помнить дольше, сейчас FEEL.early ${num(F.early, 2)}.`);
  const rim = men.flatMap(f => f.ev.filter(e => e[0] === 's' && e[5] === 'rim')); if (rim.length > 1) out.push(`Край держал, а человек давил дальше: ${times(rim.length)}. Проверить, не мешает ли.`);
  if (go + stand > 20 && stand / (go + stand) > .15) out.push(`Много стоит: ${pct(stand, go + stand)} забега без пальца.`);
  const frames = runs.reduce((s, r) => s.map((v, i) => v + r.frames[i]), [0, 0, 0, 0]); if ((frames[2] + frames[3]) / sum(frames) > .03) out.push(`Картинка дёргается: ${pct(frames[2] + frames[3], sum(frames))} кадров дольше 34 мс. Это тоже чувствуется как неудобное управление.`);
  return out.length ? out : ['Ничего не выделяется.'];
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const arg = process.argv[2], data = process.env.PULT_DATA ?? path.join(import.meta.dirname, '../../../.data'), file = arg && arg !== '--dev' ? arg : path.join(data, arg ? 'dev' : '', 'games/kubarem.json');
  if (!fs.existsSync(file)) console.log(`Дневника пока нет: ${path.resolve(file)}`); else console.log(report(JSON.parse(fs.readFileSync(file, 'utf8'))).join('\n').trim());
}
