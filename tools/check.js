// npm run check -- zanos: читает паспорт и код, потом сама играет в игру наименьшим и наибольшим составом, делает снимки и пишет, что не так.
// После обычной партии жмёт «Ещё раз»: малым составом никто ничего не нажимает, потом людей становится меньше, чем нужно; большим люди уходят по одному.
// Другой экран вместо 1920×1080: --size 1280x1024
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createPult, ROOT } from '../server/app.js';
import { GAME_ID, readGame } from '../server/manifest.js';
import { bot, cut, look } from './lib/bot.js';
import { launch } from './lib/chrome.js';

const SPEED = 8, QUIET = 20;                      // во сколько раз быстрее идёт время игры: обычно и когда никто не нажимает
const LONG = 615, LIMIT = 150e3, ALL = 400e3;     // сколько секунд игры может длиться партия, сколько мс по-настоящему ждём партию и всю проверку
const PHONES = [[360, 640], [375, 553]], PHONE = [390, 664]; // первые два телефона маленькие: на них и видно, что не помещается
const GAPS = [2, 4, 6, 8, 1, 3, 5, 7];            // номера малого состава. С пропусками: так бывает, когда кто-то уже ушёл
const args = process.argv.slice(2).flatMap(a => /^--size=/.test(a) ? a.split('=') : a), at = args.indexOf('--size'), [width, height] = at >= 0 ? (args.splice(at, 2)[1] ?? '').split('x').map(Number) : [1920, 1080];
const id = args[0], dir = path.join(ROOT, 'Games', id ?? ''), wait = ms => new Promise(r => setTimeout(r, ms));
if (!(width > 0 && height > 0)) { console.error('Размер экрана пишут так: --size 1280x1024'); process.exit(1); }
if (args.length > 1) { console.error(`Лишнее: ${args.slice(1).join(' ')}. Нужно так: npm run check -- zanos --size 1280x1024`); process.exit(1); }
if (!id || !GAME_ID.test(id) || !fs.existsSync(path.join(dir, 'game.json'))) {
  console.error(id ? `Нет файла Games/${id}/game.json` : 'Нужно имя игры: npm run check -- zanos'); process.exit(1);
}
const errors = new Set(), notes = new Set(), shots = path.join(ROOT, '.data/check', id), clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/* ---------- паспорт и код ---------- */
const { game, errors: bad, warnings } = readGame(dir), pub = path.join(dir, 'public');
for (const e of bad) errors.add(`game.json: ${e}`); for (const w of warnings) notes.add(`game.json: ${w}`);
if (!bad.length && !fs.existsSync(path.join(pub, 'index.html'))) errors.add('Нет public/index.html');
const LOOKS = [
  [/(?<![\w$.])(window\.)?(alert|confirm|prompt)\s*\(/, 'если это окно браузера, в «Пульте» оно не откроется'],
  [/\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b/, 'память игры это Pult.storage: браузерная может стереться'],
  [/\bsetTimeout\s*\(|\bsetInterval\s*\(/, 'на паузе не остановится. Для событий игры нужны Pult.after и Pult.every'],
  [/\brequestAnimationFrame\s*\(/, 'на паузе не остановится. Кадры игры рисует Pult.loop'],
  [/\bDate\.now\s*\(|\bperformance\.now\s*\(/, 'на паузе не остановится. Время партии приходит в Pult.loop вторым числом'],
  [/new\s+(window\.)?(webkit)?AudioContext|new\s+Audio\s*\(/, 'громкость из настроек на такой звук не действует. Берите Pult.audio'],
  [/https?:\/\/(?!localhost|127\.0\.0\.1|www\.w3\.org|fish\.audio\/(\w+\/)?m\/)[\w.-]+/, 'адрес в интернете: игра должна работать без него'],
];
const files = fs.existsSync(pub) ? fs.readdirSync(pub, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.relative(pub, path.join(f.parentPath, f.name))) : [];
// Файлы телефона: phone.html и скрипты, которые подключает только она
const page = f => files.includes(f) ? fs.readFileSync(path.join(pub, f), 'utf8') : '', names = (html, file) => [`"${file}"`, `'${file}'`, `/${file}"`, `/${file}'`].some(s => html.includes(s)), onPhone = file => file === 'phone.html' || names(page('phone.html'), file) && !names(page('index.html'), file);
const PHONE_WHY = why => !why.includes('Pult.') ? why : why.includes('Pult.audio') ? 'на звук в телефоне громкость из настроек «Пульта» не действует' : 'на телефоне это годится только для анимации. Время и память игры держите на телевизоре, присылайте в data';
if (!game.adapter) for (const file of files) {
  const full = path.join(pub, file);
  if (!/\.(m?js|html|css)$/.test(file) || /\.min\.|(^|[\\/])(vendor|lib|libs)[\\/]/.test(file) || fs.statSync(full).size > 3e5) continue; // чужие библиотеки не читаем
  fs.readFileSync(full, 'utf8').split('\n').forEach((line, i) => { const code = line.replace(/\/\/ .*$|^\s*\*.*$/, ''); for (const [what, why] of LOOKS) { const m = what.exec(code); if (m && !/function\s+$/.test(code.slice(0, m.index))) notes.add(`public/${file}:${i + 1} ${m[0].replace(/\s*\($/, '')}: ${onPhone(file) ? PHONE_WHY(why) : why}`); } });
}
const size = files.reduce((n, f) => n + fs.statSync(path.join(pub, f)).size, 0);
if (size > 60e6) notes.add(`Папка public весит ${Math.round(size / 1e6)} МБ, загрузка будет долгой`);

/* ---------- партии одним составом ---------- */
async function play(chrome, count, { silent, leaving }) {
  const people = n => `${n} ${n === 1 ? 'телефон' : n < 5 ? 'телефона' : 'телефонов'}`, who = count ? people(count) : 'без телефонов', tag = count || 'computer', small = count === game.players.min;
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-check-data-')), pages = [], phones = [], words = new Set(), types = new Set(), kinds = new Set(), done = [], missed = [], report = {};
  let tv, part = '', taken = 0, over = false; // over: партия кончилась, страницы закрываются, и обрывы связи уже не про игру
  const say = (set, text) => { if (!over && ![...set].some(l => l.startsWith(who) && l.endsWith(`: ${text}`))) set.add(`${who}${part}: ${text}`); };
  const fail = text => say(errors, text), note = text => say(notes, text), shot = (page, name) => page.shot(path.join(shots, `${tag}-${name}.png`)).catch(() => {});
  const pult = await createPult({ port: 0, dataDir: data, dev: true, log: line => { const text = line.replace(/^[\w-]+: /, ''); if (/^Pult|^pad|: на телефоне может не поместиться/.test(text)) note(text); else fail(text.split('\n').slice(0, 3).join(' ')); } });
  const base = `http://localhost:${pult.port}`, outside = (url, from) => { if (/^https?:/.test(url) && !/^https?:\/\/([\w-]+\.)?(localhost|127\.0\.0\.1)(:|\/|$)/.test(url)) game.adapter ? note(`просит файлы из интернета: ${new URL(url).origin}`) : fail(`просит файл из интернета: ${url}`); };
  const phone = async () => {
    const i = phones.length, [width, height] = PHONES[i] ?? PHONE, p = await chrome.page(`${base}/p?dev=${small ? GAPS[i] : i + 1}${small && !i ? `&name=${encodeURIComponent('Константинов')}` : ''}`, { width, height, scale: 2, mobile: true });
    p.onlog = l => { if (l.level === 'error') fail(`телефон: ${l.text.slice(0, 300)}`); }; p.onrequest = outside; pages.push(p); phones.push(p); return p;
  };
  const phase = () => tv.eval(() => window.tv?.match?.phase ?? null), layer = () => tv.eval(() => window.tv.shell.top.name), time = () => tv.eval(() => window.tv.host.time);
  const text = () => tv.eval(() => document.getElementById('layers').lastElementChild.innerText.replace(/\s+/g, ' ').slice(0, 160));
  const until = async (list, ms) => { const end = Date.now() + ms; for (;;) { const now = await phase(); if (list.includes(now)) return now; if (Date.now() > end) return null; await wait(80); } };
  const hurry = speed => tv.eval(speed => { window.tv.host.post('speed', { speed }); }, speed);
  const goes = async why => { if (!await until(['playing', 'results'], 9000)) fail(why); };

  // Дошли ли до игры. По дороге могут спросить про наклон и микрофон: начинаем без них. Экран правил снимаем и закрываем.
  const begun = async () => {
    const steps = ['prepare', 'rules', 'playing', 'results']; let now = await until(steps, 35e3);
    while (now === 'prepare' || now === 'rules') {
      await wait(600); if (now === 'rules') await shot(tv, '0-правила'); await tv.eval(() => { window.tv.shell.command('ok'); });
      now = await until(steps.slice(steps.indexOf(now) + 1), 25e3);
    }
    if (!now) { fail(`игра не началась. На экране: ${await tv.eval(() => document.getElementById('layers').innerText.replace(/\s+/g, ' ').slice(0, 200))}`); await shot(tv, 'не-началась'); }
    return now;
  };
  const again = async speed => { await wait(1300); await tv.eval(speed => { window.tv.match.speed = speed; window.tv.shell.command('ok'); }, speed); return begun(); };

  // Что сейчас на телефонах. Каждый новый вид пульта снимаем и смотрим, поместились ли слова. Вернёт все виды разом: сменились они, значит в игре новый шаг.
  const pads = async () => {
    const now = new Set();
    for (const p of phones) {
      const v = await p.eval(() => { const v = window.phone.view; return v?.k === 'pad' && v.live ? { ...v.pad, done: v.done } : null; }).catch(() => null); if (!v) continue;
      const { type } = v, key = JSON.stringify([p.size.height, v.title, v.text, v.buttons?.map(b => b.label), v.options?.map(o => o.label), v.confirm]); now.add(v.done || !v.enabled ? `${type}-ждёт` : type); p.waited = v.enabled && !v.done && !['notice', 'secret'].includes(type);
      if (!words.has(key) && words.size < 180) { words.add(key); for (const line of await p.eval(cut).catch(() => [])) note(line); }
      if (types.has(type)) continue;
      types.add(type); await shot(p, `телефон-${type}`);
      for (const q of phones) await q.eval(type => { window.bot?.shot.push(type); }, type).catch(() => {}); // снято, можно нажимать
      if (type === 'tilt' && !game.needs.includes('tilt')) fail('есть пульт tilt, а в game.json нет "needs": ["tilt"]: на iPhone наклон не включится');
      if (type === 'voice' && !game.needs.includes('mic')) fail('есть пульт voice, а в game.json нет "needs": ["mic"]');
    }
    return [...now].sort().join('+');
  };
  const picture = async name => { await shot(tv, name); if (!game.adapter) for (const line of await tv.game(look).catch(() => [])) note(line); };
  // Телевизор снимаем на каждом новом шаге игры
  const watch = async () => { const kind = await pads(); if (kind && !kinds.has(kind) && kinds.size < 10 && await phase() === 'playing') { kinds.add(kind); await picture(`4-игра-${++taken}-${kind}`); } return kind; };

  // Ждём конца партии, а each каждые четверть секунды делает своё. Вернёт 'results', 'few' (людей стало меньше, чем нужно игре) или null.
  const finish = async (each, endless) => {
    const from = Date.now(), stop = async (why, name) => { fail(why); await shot(tv, name); return null; };
    for (;;) {
      const now = await phase(), passed = now ? await time() : 0;
      if (now === 'results') return now;
      if (now === null) return stop('партия прервалась раньше итогов', 'прервалась');
      if (now === 'paused') return await layer() === 'few' ? 'few' : stop(`игра остановилась: ${await text()}`, 'остановилась');
      if (passed >= LONG) return stop(endless(clock(passed)), 'не-закончилась');
      if (game.adapter && Date.now() > from + LIMIT) { missed.push(`конец партии: за ${LIMIT / 1000} с до него не дошли (доиграйте сами)`); await shot(tv, 'не-досмотрел'); return null; }
      if (Date.now() > from + LIMIT) return stop(`проверка не успела: за ${LIMIT / 1000} с прошло только ${clock(passed)} времени игры. Она рисует слишком медленно`, 'не-успела');
      await each(Date.now() - from); await wait(200);
    }
  };
  const lose = async (p, name) => {
    await p.eval(() => { window.phone.link.disconnect(); }); await wait(3300);
    const here = ['playing', 'paused'].includes(await phase()); if (here && name) await shot(tv, name);
    await p.eval(() => { window.phone.link.connect(); }); await wait(700); if (!here) return false;
    if (await phase() === 'paused' && await layer() === 'pause') await tv.eval(() => { window.tv.shell.command('back'); });
    await goes('после возвращения телефона игра не продолжилась');
  };

  // Обычная партия: сначала шаги в обычном темпе, потом быстро до итогов. Кончилась раньше: шага не было, и так и пишем.
  const usual = async () => {
    const step = async (name, run) => { (await phase() === 'playing' && await run() !== false ? done : missed).push(name); if (count) await watch(); };
    await wait(300); await picture('1-начало');
    for (const p of phones) await p.eval(bot, phones.indexOf(p) + 1);
    await watch();
    if (!count) for (let i = 0; i < 8; i++) { await tv.key(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp'][i % 4], { hold: 60 }); await wait(80); }
    await step('пауза', async () => { // картинка и время должны замереть
      await tv.eval(() => { window.tv.match.pause(null); }); await wait(900); if (await phase() !== 'paused') return false;
      const running = () => tv.game(() => document.getAnimations().filter(a => a.playState === 'running').length).catch(() => 0);
      const a = await tv.send('Page.captureScreenshot', { format: 'png' }), moving = await running(); await wait(700); const b = await tv.send('Page.captureScreenshot', { format: 'png' });
      if (a.data !== b.data) { fail(`на паузе картинка двигается${moving ? '' : ': что-то рисуется мимо Pult.loop'}`); fs.mkdirSync(shots, { recursive: true }); fs.writeFileSync(path.join(shots, `${tag}-пауза-до.png`), Buffer.from(a.data, 'base64')); fs.writeFileSync(path.join(shots, `${tag}-пауза-после.png`), Buffer.from(b.data, 'base64')); }
      await shot(tv, '2-пауза');
      await tv.eval(() => { window.tv.shell.command('back'); }); await goes('после паузы игра не продолжилась');
    });
    if (count) await step('телефон пропал и вернулся', () => lose(phones[0], '3-пропал-телефон'));
    if (count && count < game.players.max && game.lateJoin) await step('вошёл ещё один', async () => {
      const late = await phone(); await wait(1200);
      const id = await late.eval(() => window.phone.me?.id), plays = await tv.eval(who => window.tv.match.who.has(who), id);
      if (await phase() !== 'playing') return false;
      if (!plays) fail('в паспорте "lateJoin": true, а новый человек в партию не вошёл');
      else if (await late.eval(() => window.phone.view?.k) !== 'pad') note('у вошедшего посреди партии нет пульта: дайте его по событию join или задайте всем через Pult.pad()');
      await late.eval(bot, phones.length, [...types]); await shot(tv, '3-вошёл-ещё-один');
    });
    if (!game.adapter) await hurry(SPEED); // у готовой игры часы свои, их не ускорить
    const end = await finish(async passed => {
      if (count) await watch(); else await tv.key(['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Digit1', 'Digit2'][Math.floor(Math.random() * 7)], { hold: 40 });
      if (taken < 5 && passed > 1500 + taken * 7000 && await phase() === 'playing') await picture(`4-игра-${++taken}`);
    }, passed => `за ${passed} времени игры партия не закончилась. Ей нужен предел: по времени, раундам или очкам`);
    if (!end) return false;
    report.time = await time(); if (!silent && report.time < 20) note(`партия кончилась за ${Math.round(report.time)} с времени игры. Если так не задумано, проверьте условие конца`); // тихой партии у этого состава нет, сравнить будет не с чем
    await wait(900); await shot(tv, '5-итоги'); if (phones[0]) await shot(phones[0], 'телефон-итоги');
    report.results = await text(); return true;
  };

  // Телефоны лежат на столе: партия всё равно обязана кончиться
  const quiet = async () => {
    part = ', на «Ещё раз», когда никто ничего не нажимает'; for (const p of phones) await p.eval(() => { window.bot.on = false; });
    if (!await again(QUIET)) return false;
    if (!await finish(async () => {}, passed => `за ${passed} времени игры партия не закончилась. Ей нужен предел по времени: у каждого хода или у всей партии`)) return false;
    const took = await time(); if (took < 20 && (report.time < 20 || took < report.time / 5)) note(`партия кончилась за ${Math.round(took)} с времени игры. Если так не задумано, проверьте условие конца`);
    done.push(`никто ничего не нажимает (партия кончилась сама за ${clock(took)})`); await wait(900); await shot(tv, '6-итоги-без-нажатий');
    for (const p of phones) await p.eval(() => { window.bot.on = true; }); return true;
  };

  // Уходит тот, чьего ответа игра ждёт: на каждом новом шаге, а если шаг один, то просто со временем. И не в самом начале. Второй по счёту телефон не уходит, а пропадает на три секунды.
  const thin = async () => {
    const all = phones.length, { min } = game.players, least = all > min ? min : Math.max(1, min - 1), from = report.time / 3, pace = (report.time - from) / (all - least + 2), speed = Math.min(SPEED, Math.max(1, Math.round(report.time / 25))); let turn = 0, last = from, before = '';
    part = ', на «Ещё раз», когда люди уходят'; for (const p of phones) await p.eval(() => { window.bot.think = 1200; });
    if (!await again(speed)) return false; // короткую партию не торопим: иначе уйти успеет один
    const end = await finish(async () => {
      const kind = await pads(), now = await time();
      if (now > Math.max(60, report.time) || phones.length <= least) return void await hurry(QUIET); // все, кто мог, уже ушли
      const p = phones.find(p => p.waited) ?? phones.at(-1);
      if (!kind || now < last || now - last < pace && (kind === before || !p.waited)) return;
      before = kind; last = now;
      if (++turn === 2) return void await lose(p);
      phones.splice(phones.indexOf(p), 1); const id = await p.eval(() => window.phone.me?.id); await tv.eval(who => { window.tv.socket.emit('kick', who); }, id); await wait(300); if (turn === 1) await shot(tv, '7-один-ушёл');
    }, passed => `за ${passed} времени игры партия не закончилась. Не ждёт ли она ответа ушедшего? Проверьте это в событии leave`);
    if (!end) return false;
    if (phones.length === all) missed.push('люди уходят по одному (партия кончилась раньше)'); else done.push(`люди уходят по одному (${all - phones.length} из ${all}${end === 'few' ? ', дальше играть было некому' : ''})`);
    return true;
  };

  // Ушёл тот, без кого играть нельзя: игра подводит итог сама, или партию закрывает лаунчер
  const few = async () => {
    part = ', на «Ещё раз», когда людей стало меньше, чем нужно'; for (const p of phones) await p.eval(() => { window.bot.on = false; });
    if (!await again(1)) return false; // молча и без спешки: иначе партия кончится раньше, чем кто-то уйдёт
    await wait(800); if (await phase() !== 'playing') { missed.push('людей стало меньше, чем нужно (партия кончилась раньше)'); return true; }
    while (phones.length >= game.players.min) { const id = await phones.pop().eval(() => window.phone.me?.id); await tv.eval(who => { window.tv.socket.emit('kick', who); }, id); } // при lateJoin людей на одного больше
    await wait(1800); await hurry(QUIET); // первую секунду не торопим: столько лаунчер ждёт итога от самой игры
    const end = await finish(async () => {}, passed => `за ${passed} времени игры партия не закончилась`); if (!end) return false;
    if (end === 'few') note('игра не подвела итог, партию закрыл лаунчер, и счёт пропал. Зовите Pult.finish() прямо в событии leave');
    done.push('людей стало меньше, чем нужно'); return true;
  };

  try {
    for (let i = 0; i < count; i++) await phone();
    tv = await chrome.page('', { width, height }); pages.push(tv); tv.onrequest = outside;
    tv.onlog = l => { if (/Content Security Policy/.test(l.text)) fail(`просит файл из интернета или из чужой папки: ${/'?(https?:[^\s']+)/.exec(l.text)?.[1] ?? l.text.slice(0, 200)}`); else if (l.level === 'error' && l.from !== 'page' && !/favicon/.test(l.text)) fail(l.text.split('\n').slice(0, 3).join(' ').slice(0, 400)); };
    await tv.goto(`${base}/tv?play=${id}&phones=${count}`);
    let on = await begun() && await usual();
    // У готовой игры с адаптером время своё, его не ускорить
    for (const [run, need, name] of [[quiet, silent, 'никто ничего не нажимает'], [few, small && count > 1 && !leaving, 'людей стало меньше, чем нужно'], [thin, leaving, 'люди уходят по одному']]) if (need) { if (on && !game.adapter) on = await run(); else missed.push(game.adapter ? `${name} (посмотрите сами)` : name); }
  } catch (e) { fail(`проверка споткнулась: ${e.message.split('\n')[0]}`); } finally {
    over = true;
    console.log(`  ${who}: ${report.results ? `доиграли за ${clock(report.time)} времени игры. Итоги: ${report.results}` : 'до итогов не дошли'}`);
    if (done.length) console.log(`      проверено: ${done.join(', ')}${types.size ? `. Пульты: ${[...types].join(', ')}` : ''}`);
    if (missed.length) console.log(`      НЕ проверено: ${missed.join(', ')}`);
    await Promise.all(pages.map(p => p.close())); await pult.close(); fs.rmSync(data, { recursive: true, force: true });
  }
}

// Одна ошибка приходит и от браузера, и от игры: оставляем ту строку, где написано больше
const print = (title, set) => { const list = [...set].filter(t => ![...set].some(o => o !== t && o.startsWith(t))); if (list.length) console.log(`\n${title}\n${list.map(t => `  - ${t}`).join('\n')}`); };
function verdict() {
  print('ОШИБКИ, их нужно исправить:', errors); print('Замечания, проверьте каждое:', notes);
  if (fs.existsSync(shots)) console.log(`\nСнимки, посмотрите все: .data/check/${id}/\n${fs.readdirSync(shots).sort().map(f => `  ${f}`).join('\n')}`);
  console.log(errors.size ? '\nИгра не готова.\n' : '\nОшибок нет. Проверка жмёт наугад: победу, долгие нажатия и действия вдвоём посмотрите сами, npm run dev.\n');
  process.exit(errors.size ? 1 : 0);
}

if (!errors.size) {
  setTimeout(() => { errors.add(`Проверка остановлена через ${Math.round(ALL / 60e3)} минут: игра держит браузер и не отвечает`); verdict(); }, ALL).unref();
  fs.rmSync(shots, { recursive: true, force: true });
  const { min, max } = game.players, counts = new Set([game.computer ? 0 : min, min, max]);
  console.log(`\n«${game.title}»: играю за всех, это от минуты до пяти\n`);
  const chrome = await launch();
  await Promise.all([...counts].map(n => play(chrome, n, { silent: n === min || n !== max, leaving: n === max && max > 1 })));
  await chrome.close();
}
verdict();
