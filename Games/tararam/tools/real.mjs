// Настоящий «Пульт» с двумя телефонами и настоящими касаниями: первый запуск, бег, прыжок, бац, клубок, плюх, батут из друга, пузырь, ладонь в ладонь, пауза,
// конец уровня, итог, следующий уровень, карта, ушедший игрок. Снимки в .data/tararam/real-*.png
// node Games/tararam/tools/real.mjs [small]   Первый телефон лежит боком, у второго поворот экрана выключен: пульт там повёрнут сам.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createPult } from '../../../server/app.js'; import { launch } from '../../../tools/lib/chrome.js';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '../../../.data/tararam'), wait = ms => new Promise(r => setTimeout(r, ms)), data = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-test-tararam-')), games = path.join(data, 'games'), copy = path.join(games, 'tararam');
// Играем в копию: в ней видно, где герои, и их можно переставить. В самой игре таких лазеек нет
fs.mkdirSync(copy, { recursive: true }); fs.cpSync(path.join(here, '../public'), path.join(copy, 'public'), { recursive: true }); fs.copyFileSync(path.join(here, '../game.json'), path.join(copy, 'game.json'));
fs.appendFileSync(path.join(copy, 'public/main.js'), `
window.__t = () => ({ phase: run.phase, pick: run.pick, index: run.index, over: run.over, x: hands.map(h => h.x), meter: stage.sim?.meter, power: stage.sim?.power, hero: stage.sim?.heroes.map(h => ({ x: h.x, y: h.y, vx: h.vx, vy: h.vy, pose: h.pose, ground: h.ground })) ?? [] });
window.__put = (i, x, y) => { const h = stage.sim.heroes[i]; Object.assign(h, { x: x * 60, y: -y * 60, vx: 0, vy: 0, ground: null, held: -1 }); };
window.__fill = () => stage.sim.fill(1); window.__hurt = i => stage.sim.hurt(stage.sim.heroes[i], 'test', true); window.__finish = () => stage.sim.finish(); window.__pace = () => { const a = []; let t = performance.now(), n = 0; return new Promise(r => { const f = () => { const q = performance.now(); a.push(q - t); t = q; if (++n < 240) requestAnimationFrame(f); else { a.sort((x, y) => x - y); r({ mid: +a[120].toFixed(1), late: +a[228].toFixed(1), worst: +a[239].toFixed(1), quality: +stage.scene.quality.toFixed(2) }); } }; requestAnimationFrame(f); }); };
`);
const chrome = await launch({ args: ['--ignore-gpu-blocklist', '--enable-gpu', '--use-angle=d3d11'] }), pult = await createPult({ port: 0, dataDir: path.join(data, 'data'), gamesDir: games, dev: true, log: l => console.log('лаунчер:', l) }), base = `http://localhost:${pult.port}`;
const small = process.argv[2] === 'small', tag = small ? 'real-small' : 'real'; let bad = 0; const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); };
try {
  const phones = await Promise.all([chrome.page(`${base}/p?dev=1`, { ...(small ? { width: 568, height: 320 } : { width: 844, height: 390 }), scale: 1, mobile: true }), chrome.page(`${base}/p?dev=2`, { ...(small ? { width: 320, height: 568 } : { width: 375, height: 667 }), scale: 1, mobile: true })]);
  const tv = await chrome.page('', { width: 1920, height: 1080 }); for (const [name, p] of [['экран', tv], ['телефон 1', phones[0]], ['телефон 2', phones[1]]]) p.onlog = l => l.level === 'error' && !/favicon|GPU stall/.test(l.text) && check(`${name} без ошибок`, false, l.text.slice(0, 400));
  const phase = () => tv.eval(() => window.tv?.match?.phase ?? null), begin = async () => { for (let i = 0; i < 260; i++) { const p = await phase().catch(() => null); if (p === 'playing') return; if (p === 'rules' || p === 'prepare') { await wait(300); await tv.eval(() => { window.tv.shell.command('ok'); }); } await wait(150); } throw new Error(`не началась: ${await phase()}`); };
  const shots = async name => { await Promise.all([phones[0].shot(path.join(out, `${tag}-${name}-1.png`)), phones[1].shot(path.join(out, `${tag}-${name}-2.png`)), tv.shot(path.join(out, `${tag}-${name}-экран.png`))]); };
  const spy = () => tv.game(() => window.__t?.() ?? null), H = async i => (await spy()).hero[i], until = async (name, fn, ms = 2500) => { const t = Date.now(); let v; while (Date.now() - t < ms) { v = await fn(); if (v) break; await wait(25); } check(name, !!v); return v; };
  const t0 = Date.now(); await tv.goto(`${base}/tv?play=tararam&phones=2`); await begin(); console.log(`загрузка и правила: ${((Date.now() - t0) / 1000).toFixed(1)} с`);
  await until('самый первый запуск сразу в уровень', async () => (await spy())?.phase === 'play', 9000); check('это первый уровень', (await spy()).index === 0); await wait(1300); await shots('старт');

  // Пульт в своих координатах, 0…1 по ширине и высоте лежащего телефона
  const box = p => p.eval(() => { const r = document.querySelector('.page iframe').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), boxes = await Promise.all(phones.map(box));
  const spot = (i, x, y) => { const [bx, by, w, h] = boxes[i]; return h > w ? [bx + w - y * w, by + x * h] : [bx + x * w, by + y * h]; }, px = i => { const [, , w, h] = boxes[i]; return h > w ? [1 / h, 1 / w] : [1 / w, 1 / h]; };
  const now = [[], []], put = async (i, l, r) => { const was = now[i], next = [l, r]; now[i] = next; const list = next.map((q, id) => q && { x: spot(i, ...q)[0], y: spot(i, ...q)[1], id }).filter(Boolean), more = next.some((q, k) => q && !was[k]), less = next.some((q, k) => !q && was[k]); await phones[i].send('Input.dispatchTouchEvent', { type: more ? 'touchStart' : less ? 'touchEnd' : 'touchMove', touchPoints: list }); };
  const L = [.22, .6], R = [.74, .55], lay = (i, k) => [L[0] + 46 * k * px(i)[0], L[1]], go = async (i, k, r = null) => { await put(i, L, r); await put(i, lay(i, k / 2), r); await put(i, lay(i, k), r); }, off = i => put(i, null, null);
  const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }, swipe = async (i, dir, stay = false) => { const l = now[i][0] ?? null, from = now[i][1] ?? R, d = DIR[dir]; if (!now[i][1]) await put(i, l, from); for (const n of [1, 2, 3, 4]) { await wait(12); await put(i, l, [from[0] + d[0] * n * 18 * px(i)[0], from[1] + d[1] * n * 18 * px(i)[1]]); } if (!stay) { await wait(8); await put(i, l, null); } }, tap = async i => { const l = now[i][0] ?? null; await put(i, l, R); await wait(60); await put(i, l, null); };

  const home = await H(0), x0 = [home.x, (await H(1)).x]; await Promise.all([go(0, 1), go(1, 1)]); await wait(700); check('палец слева ведёт, бегут оба', (await H(0)).x > x0[0] + 150 && (await H(1)).x > x0[1] + 150, `${Math.round((await H(0)).x - x0[0])} и ${Math.round((await H(1)).x - x0[1])}`); await shots('бег'); console.log('кадры, мс:', JSON.stringify(await tv.game(() => window.__pace())));
  await Promise.all([off(0), off(1)]); await until('подняли пальцы: стоят', async () => (await spy()).hero.every(h => Math.abs(h.vx) < 20), 1500);
  for (const i of [0, 1]) { await until('на земле', async () => (await H(i)).ground, 2500); const y = (await H(i)).y; let top = y; swipe(i, 'up'); for (let n = 0; n < 14; n++) { await wait(25); top = Math.min(top, (await H(i)).y); } check(`герой ${i + 1} прыгает от свайпа`, y - top > 90, `на ${Math.round(y - top)}`); await until('приземлился', async () => (await H(i)).ground, 3000); }
  for (const i of [0, 1]) { tap(i); await until(`герой ${i + 1} бьёт от касания`, async () => (await H(i)).pose === 'bac', 700); await wait(500); }
  await tv.game(`window.__put(0, ${home.x / 60}, ${-home.y / 60 + .2})`); await wait(500); // у начала уровня ровно и над головой пусто
  await put(0, null, R); await until('палец лежит: клубок', async () => (await H(0)).pose === 'ball', 900); await wait(150); await shots('клубок');
  // Батут: второй падает на клубок
  { const a = await H(0); await tv.game(`window.__put(1, ${a.x / 60}, ${-a.y / 60 + 4})`).catch(() => {}); let top = 1e9; for (let n = 0; n < 45; n++) { await wait(25); top = Math.min(top, (await H(1)).y); } check('с клубка друга подбросило высоко', a.y - top > 400, Math.round(a.y - top)); } await off(0); await wait(700);
  swipe(0, 'up'); await wait(260); swipe(0, 'down'); await until('вниз в воздухе: плюх', async () => (await H(0)).pose === 'plukh', 600); await wait(700);
  // Пузырь: друг лопает
  await tv.game(() => window.__hurt(0)); await until('попался: в пузыре', async () => (await H(0)).pose === 'bubble', 900); await wait(300); await shots('пузырь');
  { const a = await H(0); await tv.game(`window.__put(1, ${a.x / 60 - .6}, ${-a.y / 60 - .4})`); await tap(1); await until('друг лопнул пузырь', async () => (await H(0)).pose !== 'bubble', 4000); } await wait(900);
  // Сила полна: ладонь в ладонь
  await tv.game(() => window.__fill()); await wait(350); { const b = await H(1); await tv.game(`window.__put(0, ${b.x / 60 - 1}, ${-b.y / 60 + .1})`); await wait(120); swipe(0, 'right'); swipe(1, 'left'); } await until('ладонь в ладонь: тарарам', async () => (await spy()).power > 0, 1500); await wait(260); await shots('тарарам'); console.log('кадры в тарараме, мс:', JSON.stringify(await tv.game(() => window.__pace())));

  // Пауза посреди бега
  await go(0, 1); await wait(200); await tv.eval(() => { window.tv.match.pause(null); }); await wait(700); check('на паузе пульт отпущен', await phase() === 'paused' && (await spy()).x[0] === 0, await phase()); const still = await H(0); await wait(400); check('на паузе всё стоит', (await H(0)).x === still.x); await off(0);
  await tv.eval(() => { window.tv.shell.command('back'); }); await wait(400); await put(0, L, null); await put(0, lay(0, .5), null); await put(0, lay(0, 1), null); await until('палец лёг в отсчёт и ведёт с первой секунды', async () => await phase() === 'playing' && (await spy()).x[0] > .8, 6000); await off(0);

  // Конец уровня, итог, следующий
  await tv.game(() => window.__finish()); await until('уровень пройден', async () => ['win', 'result'].includes((await spy()).phase), 6000); await until('итог', async () => (await spy()).phase === 'result', 6000); await wait(2600); await shots('итог'); await tap(1); await until('касание ведёт на следующий уровень', async () => (await spy()).index === 1 && (await spy()).phase === 'play', 9000); await wait(900); await shots('второй');
  // Второй запуск: карта
  await tv.goto('about:blank'); await wait(300); await tv.goto(`${base}/tv?play=tararam&phones=2`); await begin(); await until('второй запуск открывает карту', async () => (await spy())?.phase === 'map', 4000); await wait(1200); const at = (await spy()).pick; check('на следующем уровне', at === 1, at); await shots('карта');
  await swipe(0, 'right'); await wait(500); check('свайп листает назад', (await spy()).pick === at - 1, (await spy()).pick); await swipe(1, 'left'); await wait(500); check('и вперёд, с любого телефона', (await spy()).pick === at, (await spy()).pick); await tap(0); await until('касание начинает', async () => (await spy()).phase === 'play', 9000);
  await phones[1].goto('about:blank'); await until('ушёл игрок: партия кончилась или ждёт его', async () => ['results', 'paused', 'finished', 'waiting'].includes(await phase()) || (await spy())?.over, 20000); console.log('фаза после ухода:', await phase()); await wait(600); await tv.shot(path.join(out, `${tag}-ушёл-экран.png`));
} catch (e) { bad++; console.log('споткнулась:', e.stack); } finally { await chrome.close().catch(() => {}); await pult.close(); try { fs.rmSync(data, { recursive: true, force: true }); } catch { /* ещё занята */ } }
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;
