// Настоящий «Пульт» с двумя телефонами и настоящими касаниями: выбор уровня, бег, прыжок, хват, прищепка, взлёт к напарнику, пауза. Снимки в .data/poteryashki/real-*.png
// node tools/real.mjs [small]: small берёт самые маленькие телефоны.
// Первый телефон лежит боком, у второго поворот экрана выключен: пульт там повёрнут сам.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createPult } from '../../../server/app.js'; import { launch } from '../../../tools/lib/chrome.js';
const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../.data/poteryashki'), wait = ms => new Promise(r => setTimeout(r, ms)), data = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-test-poter-')), games = path.join(data, 'games'), copy = path.join(games, 'poteryashki');
// Играем в копию: в ней видно, где носки, и их можно переставить. В самой игре таких лазеек нет
fs.mkdirSync(copy, { recursive: true }); fs.cpSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../public'), path.join(copy, 'public'), { recursive: true }); fs.copyFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../game.json'), path.join(copy, 'game.json'));
fs.appendFileSync(path.join(copy, 'public/main.js'), "\nwindow.__sim = () => ({ socks: sim.socks.map(a => ({ ...a })), phase: run.phase, x: hands.map(h => h.x), falls: run.falls });\nwindow.__put = list => list.forEach((q, i) => { if (q) Object.assign(sim.socks[i], { x: q[0] * 60, y: q[1] * 60, px: q[0] * 60, py: q[1] * 60, vx: 0, vy: 0, on: null, hook: -1, grip: false, orb: false, fly: false, wish: 0, rest: 0, yank: 0, coyote: 0 }); });\n");
const chrome = await launch(), pult = await createPult({ port: 0, dataDir: path.join(data, 'data'), gamesDir: games, dev: true, log: l => console.log('лаунчер:', l) }), base = `http://localhost:${pult.port}`;
const small = process.argv[2] === 'small', tag = small ? 'real-small' : 'real'; let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); };
try {
  const phones = await Promise.all([chrome.page(`${base}/p?dev=1`, { ...(small ? { width: 568, height: 320 } : { width: 844, height: 390 }), scale: 1, mobile: true }), chrome.page(`${base}/p?dev=2`, { ...(small ? { width: 320, height: 568 } : { width: 375, height: 667 }), scale: 1, mobile: true })]);
  const tv = await chrome.page('', { width: 1280, height: 720 }); for (const [name, p] of [['экран', tv], ['телефон 1', phones[0]], ['телефон 2', phones[1]]]) p.onlog = l => l.level === 'error' && !/favicon/.test(l.text) && check(`${name} без ошибок`, false, l.text.slice(0, 300));
  const phase = () => tv.eval(() => window.tv?.match?.phase ?? null), begin = async () => { for (let i = 0; i < 160; i++) { const p = await phase().catch(() => null); if (p === 'playing') return; if (p === 'rules' || p === 'prepare') { await wait(300); await tv.eval(() => { window.tv.shell.command('ok'); }); } await wait(150); } throw new Error(`не началась: ${await phase()}`); };
  const shots = async name => { await Promise.all([phones[0].shot(path.join(out, `${tag}-${name}-1.png`)), phones[1].shot(path.join(out, `${tag}-${name}-2.png`)), tv.shot(path.join(out, `${tag}-${name}-экран.png`))]); };
  await tv.goto(`${base}/tv?play=poteryashki&phones=2`); await begin();
  await tv.game(() => { Pult.storage.set('road', { open: 5, found: [3, 1, 0, 2, 0, 0], best: null }); }); await wait(500);
  await tv.goto(`${base}/tv?play=poteryashki&phones=2`); await begin(); await wait(700); await shots('выбор');

  // Пульт в своих координатах, 0…1 по ширине и высоте лежащего телефона. frame: где страница игры на телефоне
  const box = p => p.eval(() => { const r = document.querySelector('.page iframe').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), boxes = await Promise.all(phones.map(box));
  const spot = (i, x, y) => { const [bx, by, w, h] = boxes[i]; return h > w ? [bx + w - y * w, by + x * h] : [bx + x * w, by + y * h]; }, px = i => { const [, , w, h] = boxes[i]; return h > w ? [1 / h, 1 / w] : [1 / w, 1 / h]; };
  const now = [[], []]; // какие пальцы лежат: [левый, правый]
  const put = async (i, l, r) => { const was = now[i], next = [l, r]; now[i] = next; const list = next.map((q, id) => q && { x: spot(i, ...q)[0], y: spot(i, ...q)[1], id }).filter(Boolean), more = next.some((q, k) => q && !was[k]), less = next.some((q, k) => !q && was[k]); await phones[i].send('Input.dispatchTouchEvent', { type: more ? 'touchStart' : less ? 'touchEnd' : 'touchMove', touchPoints: list }); };
  const L = [.22, .6], R = [.76, .62], slide = (i, k) => [L[0] + 40 * k * px(i)[0], L[1]];
  const run = async (i, k, r = null) => { await put(i, L, r); await put(i, slide(i, k / 2), r); await put(i, slide(i, k), r); };
  const swipe = async (i, l, stay = false) => { const from = now[i][1] ?? R; if (!now[i][1]) await put(i, l, from); for (const n of [1, 2, 3, 4]) { await wait(12); await put(i, l, [from[0], from[1] - n * 18 * px(i)[1]]); } if (!stay) { await wait(8); await put(i, l, null); } };
  const label = i => phones[i].eval(() => { const doc = document.querySelector('.page iframe').contentDocument, t = s => doc.querySelector(s)?.textContent ?? ''; return { title: t('#right h2'), cls: doc.querySelector('#right').className, grip: doc.querySelector('#grip').classList.contains('on'), say: t('#grip') }; });
  const until = async (name, fn, ms = 2500) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await fn(); if (v) break; await wait(30); } check(name, v); return v; };

  // Выбор уровня свайпом и касанием
  const flick = async (i, dx) => { await put(i, null, [.5, .5]); for (const n of [1, 2, 3, 4]) { await wait(12); await put(i, null, [.5 + dx * n * 18 * px(i)[0], .5]); } await put(i, null, null); await wait(250); };
  check('открыт выбор на последнем уровне', (await label(0)).title.startsWith('6.'), (await label(0)).title);
  for (let n = 0; n < 5; n++) await flick(n % 2, -1); check('оба телефона листают', (await label(1)).title.startsWith('1.'), (await label(1)).title);
  await put(0, null, [.5, .5]); await wait(60); await put(0, null, null); await until('касание начинает уровень', async () => (await label(0)).title === 'Прыжок'); await shots('пульт');

  // Что делают носки, видно по тому, что телевизор шлёт телефонам, и по самой картине
  const spy = () => tv.game(() => window.__sim?.() ?? null), socks = await spy(); check('виден ход игры', !!socks);
  const S = async () => (await spy()).socks, x0 = (await S()).map(a => a.x);
  await Promise.all([run(0, 1), run(1, 1)]); await wait(600); let s = await S(); check('слева палец ведёт, носки бегут', s[0].x > x0[0] + 100 && s[1].x > x0[1] + 100, s.map((a, i) => Math.round(a.x - x0[i])).join(' и ')); await shots('бег');
  await Promise.all([put(0, null, null), put(1, null, null)]); await wait(250); s = await S(); await wait(200); check('подняли палец, стоят', (await S()).every((a, i) => Math.abs(a.x - s[i].x) < 2));
  for (const i of [0, 1]) { const y = (await S())[i].y; let top = y; swipe(i, null); for (let n = 0; n < 16; n++) { await wait(30); top = Math.min(top, (await S())[i].y); } check(`носок ${i + 1} прыгает от свайпа`, y - top > 120, `на ${Math.round(y - top)}`); await wait(500); }
  await tv.game(() => { const [a, b] = window.__sim().socks; if (Math.abs(a.x - b.x) < 70) window.__put([[a.x / 60 - 2, 13.9], null]); }); await wait(300); // не на голове ли: там держаться не за что
  await put(0, null, R); await until('палец лежит: держится, и телефон это пишет', async () => (await S())[0].grip && (await label(0)).grip); if (!(await S())[0].grip) console.log('  ', JSON.stringify((await S())[0]), JSON.stringify(await label(0))); await shots('держится'); await put(0, null, null); await until('поднял: отпустил', async () => !(await S())[0].grip);

  // Прищепка: первый уже держит палец и пролетает мимо неё, второй стоит на краю
  await put(0, null, R); await wait(200); await tv.game(() => { window.__put([[42.5, 6.6], [38.4, 9.9]]); }); await until('в воздухе палец лежит: схватил прищепку', async () => (await S())[0].hook >= 0); await wait(400); check('и висит', (await S())[0].hook >= 0); await shots('прищепка');
  // Сполз вбок и вниз: висит. Смахнул вверх тем же пальцем: спрыгнул
  for (const n of [1, 2, 3, 4]) { const f = now[0][1]; await wait(12); await put(0, null, [f[0] + 14 * px(0)[0], f[1] + 8 * px(0)[1]]); } await wait(300); check('палец съехал, носок не упал', (await S())[0].hook >= 0);
  // Второй снизу взлетает к тому, кто висит
  await tv.game(() => { const a = window.__sim().socks[0]; window.__put([null, [(a.x - 40) / 60, (a.y + 230) / 60]]); }); await until('телефон второго зовёт взлететь', async () => (await label(1)).title === 'Взлетай!', 700); await shots('взлёт');
  const before = await S(); await tv.game(() => { const a = window.__sim().socks[0]; window.__put([null, [(a.x - 40) / 60, (a.y + 200) / 60]]); }); swipe(1, null); let top = 1e9; for (let n = 0; n < 16; n++) { await wait(30); top = Math.min(top, (await S())[1].y); } check('свайп, и он взлетел выше висящего', top < before[0].y, Math.round(before[0].y - top));
  await swipe(0, null); await until('свайп с прищепки: спрыгнул', async () => (await S())[0].hook < 0, 500);

  // Пауза посреди бега: после неё сам не бежит, а лежащий палец снова ведёт
  await tv.game(() => { window.__put([[4, 13], [5, 13]]); }); await wait(200); await run(0, 1); await wait(200); await tv.eval(() => { window.tv.shell.command('pause'); }); check('бежит', (await spy()).x[0] === 1);
  const pause = async () => { await tv.eval(() => { window.tv.match.pause(null); }); for (let i = 0; i < 40 && await phase() !== 'paused'; i++) await wait(50); await wait(300); await tv.eval(() => { window.tv.shell.command('back'); }); for (let i = 0; i < 100 && await phase() !== 'playing'; i++) await wait(50); };
  await tv.eval(() => { window.tv.match.pause(null); }); await wait(700); check('на паузе пульт отпущен', await phase() === 'paused' && (await spy()).x[0] === 0, await phase()); await put(0, null, null);
  await tv.eval(() => { window.tv.shell.command('back'); }); await wait(400); await put(0, L, null); await put(0, slide(0, -.5), null); await put(0, slide(0, -1), null); // палец лёг во время 3-2-1 и больше не двигается
  await until('палец, который лёг в отсчёт, ведёт с первой секунды', async () => await phase() === 'playing' && (await spy()).x[0] === -1, 6000); await put(0, null, null); await until('поднял: стоит', async () => (await spy()).x[0] === 0);

  // Вертушка: первый держит, второй ведёт вбок и раскручивается, телефон первого говорит «Отпускай!», оба летят на другой край
  await tv.game(() => { Pult.storage.set('road', { ...Pult.storage.get('road', {}), last: 6 }); }); await wait(300); await tv.goto(`${base}/tv?play=poteryashki&phones=2`); await begin(); await wait(700);
  check('кухня открыта сразу', (await label(0)).title.startsWith('7.'), (await label(0)).title); await put(0, null, [.5, .5]); await wait(60); await put(0, null, null); await until('седьмой уровень начался', async () => (await label(0)).title === 'Прыжок');
  await put(0, null, R); await wait(200); await tv.game(() => { window.__put([[39.1, 9.2], [39.4, 13.1]]); }); await until('схватил вертушку', async () => (await S())[0].hook >= 0); await run(1, 1);
  await until('второй летает по кругу', async () => (await S())[1].orb, 1500); await until('телефон второго говорит «Быстрее»', async () => (await label(1)).title === 'Быстрее'); await swipe(1, slide(1, 1)); await run(1, 1); await shots('вертушка');
  await until('телефон первого говорит «Отпускай!»', async () => (await label(0)).say === 'Отпускай!', 8000); await put(0, null, null); await until('летят оба', async () => (await S()).every(a => a.fly), 400); await shots('полёт'); await put(1, null, null);
  await until('долетели до катушки за пропастью', async () => (await S()).every(a => a.x > 55 * 60 && a.on !== null), 4000); check('никто не упал', (await spy()).falls === 0);
} catch (e) { bad++; console.log('споткнулась:', e.stack); } finally { await chrome.close().catch(() => {}); await pult.close(); try { fs.rmSync(data, { recursive: true, force: true }); } catch { /* ещё занята */ } }
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;
