// Настоящий «Пульт», телефон и касания: каждое движение, пауза, финиш. Снимки в .data/vdvoem/
// node Games/vdvoem/tools/real.mjs [tall] [fast] [two]   tall: поворот экрана на телефоне выключен. two: два телефона, только общий экран. fast: экран поменьше, если компьютер не успевает рисовать
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { createPult } from '../../../server/app.js'; import { launch } from '../../../tools/lib/chrome.js';
const here = path.dirname(fileURLToPath(import.meta.url)), out = path.join(here, '../../../.data/vdvoem'), wait = ms => new Promise(r => setTimeout(r, ms)), data = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-vdvoem-')), games = path.join(data, 'games'), copy = path.join(games, 'vdvoem');
// Играем в копию: в ней героя можно переставить. В самой игре такой лазейки нет
fs.mkdirSync(out, { recursive: true }); fs.cpSync(path.join(here, '..'), copy, { recursive: true });
fs.appendFileSync(path.join(copy, 'public/main.js'), `
const plain = o => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v !== 'object')); // без предмета под ногами: он в ответ не помещается
window.__t = () => ({ me: plain(seats[0].hero), bot: plain(seats[1].hero), far: eye.far, yaw: eye.yaw, pitch: eye.pitch, now });
window.__put = (i, x, y, z) => { Object.assign(seats[i].hero, makeHero(i, x, y, z)); eye.reset(watched()); };
window.__grip = () => { const g = seats[0].hero.grip; return g ? { mass: g.t.mass, speed: g.speed, a: g.a, both: g.both } : null; };
window.__turn = yaw => { eye.turn(yaw - eye.yaw, 0); };
window.__things = () => { const l = level.things?.list ?? [], off = t => Math.hypot(t.p.x - t.home.x, t.p.y - t.home.y, t.p.z - t.home.z); return { count: l.length, fell: l.filter(t => t.look === 'domino' && 1 - 2 * (t.q.x ** 2 + t.q.z ** 2) < .75).length, away: l.filter(t => t.zone === 'domino' && off(t) > .05).length, rest: l.filter(t => t.zone !== 'domino' && off(t) > .05).map(t => t.zone + ' ' + t.look).join(), box: off(l.find(t => t.zone === 'boxes')) }; };`);
const small = process.argv.includes('fast'), chrome = await launch(), pult = await createPult({ port: 0, dataDir: path.join(data, 'data'), gamesDir: games, dev: true, log: l => console.log('лаунчер:', l) }), base = `http://localhost:${pult.port}`, tall = process.argv.includes('tall'), two = process.argv.includes('two');
 const check = (name, ok, more = '') => { if (!ok) bad++; console.log(`${ok ? 'Верно' : 'НЕ ТАК'}: ${name}${more === '' ? '' : ` (${more})`}`); };
let bad = 0; try {
  const phone = await chrome.page(`${base}/p?dev=1`, { ...(tall ? { width: 375, height: 667 } : { width: 844, height: 390 }), scale: 1, mobile: true }), tv = await chrome.page('', small ? { width: 640, height: 360 } : { width: 1920, height: 1080 });
  for (const p of [phone, tv]) p.onlog = l => l.level === 'error' && !/favicon|GPU/.test(l.text) && check('без ошибок', false, l.text.slice(0, 300));
  const phase = () => tv.eval(() => window.tv?.match?.phase ?? null), T = () => tv.game(() => window.__t()), put = (i, x, y, z) => tv.game(`window.__put(${i}, ${x}, ${y}, ${z})`), shot = n => tv.shot(path.join(out, `${small ? 'fast-' : ''}${tall ? 'tall-' : ''}${n}.png`));
  // Время меряем по часам игры: без видеокарты она идёт медленнее, чем настоящие часы
  const until = async (name, fn, ms = 2500) => { const t = Date.now(), from = (await T()).now; let v; do { v = await fn(); if (v) break; await wait(15); } while (((await T()).now - from) * 1000 < ms && Date.now() - t < 3000 + ms * 12); check(name, !!v); }, go = async ms => { const t = Date.now(), from = (await T()).now; while (((await T()).now - from) * 1000 < ms && Date.now() - t < 3000 + ms * 12) await wait(15); };
  const mate = two ? await chrome.page(`${base}/p?dev=2`, { width: 844, height: 390, scale: 1, mobile: true }) : null;
  await tv.goto(`${base}/tv?play=vdvoem&phones=${two ? 2 : 1}`);
  for (let i = 0; i < 260 && await phase().catch(() => null) !== 'playing'; i++) { if (['rules', 'prepare'].includes(await phase().catch(() => null))) await tv.eval(() => { window.tv.shell.command('ok'); }); await wait(200); }
  const [bx, by, bw, bh] = await phone.eval(() => { const r = document.querySelector('.page iframe').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }), turned = bh > bw, W = turned ? bh : bw, H = turned ? bw : bh;
  let l = null, r = null; const spot = (q, id) => ({ x: turned ? bx + bw - q[1] : bx + q[0], y: turned ? by + q[0] : by + q[1], id }), touch = (type, touchPoints) => phone.send('Input.dispatchTouchEvent', { type, touchPoints });
  // Поднимаем именно тот палец, который назван в touchEnd: второй при этом остаётся лежать
  const send = async (nl, nr) => { const gone = [l && !nl && spot(l, 0), r && !nr && spot(r, 1)].filter(Boolean), fresh = nl && !l || nr && !r; l = nl; r = nr; for (const q of gone) await touch('touchEnd', [q]); const list = [l && spot(l, 0), r && spot(r, 1)].filter(Boolean); if (list.length && (fresh || !gone.length)) await touch(fresh ? 'touchStart' : 'touchMove', list); };
  // Пальцы каждый раз ложатся в новое место: искать ничего не нужно
  const near = (a, b, d = .15) => Math.abs(a - b) < d; let n = 0; const LEFT = () => [[90, 60], [W * .3, H * .5], [W * .36, H - 50], [100, H - 60]][n++ % 4], RIGHT = () => [[W * .62, H * .5], [W * .75, H * .6], [W * .85, H * .45]][n++ % 3]; let home = null;
  const walk = async (x, z) => { if (!l) { home = LEFT(); await send(home, r); } await send([home[0] + 46 * x, home[1] - 46 * z], r); }, off = async () => { if (l || r) await send(null, null); };
  const swipe = async (dx, dy, keep = false) => { const [x, y] = RIGHT(); await send(l, [x, y]); for (let i = 1; i <= 4; i++) { await wait(12); await send(l, [x + dx * i * 17, y + dy * i * 17]); } if (!keep) await send(l, null); }, up = () => swipe(.2, -.98), down = keep => swipe(.1, .99, keep);
  const name = n => `${small ? 'fast-' : ''}${tall ? 'tall-' : ''}${n}`, snap = n => phone.shot(path.join(out, `${name(n)}.png`));

  await snap('phone'); await shot('start'); const me = async () => (await T()).me;
  if (two) { await wait(300); await shot('two-near'); const a = await T(); await put(0, -36, 5, 16); await put(1, 40, 0, -20); await wait(2500); await shot('two-far'); check('разошлись: камера отъехала', (await T()).far > a.far + 3); }
  else {
  for (const [name, x, z] of [['вправо', 1, 0], ['влево', -1, 0], ['вглубь', 0, 1], ['к себе', 0, -1]]) { await off(); await put(0, 0, 0, 0); await walk(x, z); await until(`идёт ${name}`, async () => { const o = await me(); return o.vx * x + o.vz * z > 6; }, 900); if (x > 0) await snap('phone-walk'); }
  await off(); await until('отпустил: стоит', async () => { const o = await me(); return !o.vx && !o.vz; }, 500);
  await put(0, 0, 0, -3); await up(); await until('вверх: прыжок', async () => (await me()).y > 1.5, 700); await up(); await until('ещё раз: второй прыжок', async () => (await me()).y > 3.3, 700); await shot('jump'); await wait(700);
  await put(0, -4, 0, -3);
  await down(true); await until('вниз и держать: присел', async () => (await me()).low, 600); await snap('phone-low'); await walk(1, 0); await until('крадётся', async () => { const { vx } = await me(); return vx > 2 && vx < 3.2; }, 600); await shot('low'); await send(l, null); await until('отпустил: встал', async () => !(await me()).low, 600); await off();
  await put(0, 0, 0, -3); await up(); await until('в воздухе', async () => (await me()).y > 1.8, 700); await down(); await until('удар вниз', async () => (await me()).y === 0, 400);
  // Камера: ведём вбок долго, потом «вперёд» должно быть туда, куда она смотрит
  const drag = async (dx, dy) => { const [x, y] = [W * .7, H * .5]; await send(l, [x, y]); for (let i = 1; i <= 24; i++) { await wait(16); await send(l, [x + dx * i / 24, y + dy * i / 24]); } await send(l, null); };
  await off(); await put(0, 0, 0, -3); await wait(200); const was = await me(); { const { yaw } = await T(); await drag(120, 0); await wait(300); const t = await T(); check('повёл вбок: камера повернулась, дед стоит', t.yaw > yaw + .9 && Math.hypot(t.me.x - was.x, t.me.z - was.z) < .05, (t.yaw - yaw).toFixed(2)); }
  await snap('phone'); await shot('turned'); await walk(0, 1); await wait(350); { const { me: o, yaw } = await T(); check('вперёд: туда, куда смотрит камера', Math.abs(o.vx - 7 * Math.sin(yaw)) < 1 && Math.abs(o.vz - 7 * Math.cos(yaw)) < 1); } await drag(-90, 0); { const { me: o, yaw } = await T(); check('на бегу камера крутится, дед бежит дальше', Math.hypot(o.vx, o.vz) > 5 && yaw < .5, yaw.toFixed(2)); } await off();
  await wait(600);
  { const { yaw } = await T(); await put(0, 0, 0, -3); await up(); await wait(600); await down(); await wait(300); check('прыжок и присед камеру не дёргают', Math.abs((await T()).yaw - yaw) < .02, ((await T()).yaw - yaw).toFixed(3)); }
  // Предметы: домино от настоящего касания, плита «Заново», ящик
  const things = () => tv.game(() => window.__things()); check('предметы на месте', (await things()).count > 150 && (await things()).away === 0, JSON.stringify(await things()));
  await put(0, 0, 0, -80); await tv.game('window.__turn(0)'); await walk(0, 1); await until('толкнул домино', async () => (await things()).fell > 2, 5000); await off(); await go(1500); await shot('domino'); await until('упала вся змейка', async () => (await things()).fell === 62, 40000); await shot('domino-end');
  await put(0, -4, 0, -80.2); await tv.game('window.__turn(0)'); await walk(0, 1); await go(500); await off(); await until('плита вернула всё на место', async () => (await things()).away === 0, 15000); if ((await things()).away) console.log('   ', JSON.stringify(await things()), JSON.stringify(await me()));
  await put(0, 14, 0, -78.5); await walk(0, 1); await until('ящик едет', async () => (await things()).box > 2, 4000); await shot('box'); await off();
  // Руки: ведём ящик и поворачиваем палец, он идёт следом. Тяжёлый толкает и бот
  const grip = () => tv.game(() => window.__grip());
  await put(0, 16.4, 0, -78.6); await walk(0, 1); await go(700); await walk(.7, .7); await go(900); { const g = await grip(); check('ящик в руках и повернул вместе с дедом', g?.mass === 60 && g.a > .6, JSON.stringify(g)); } await shot('push'); await off(); await until('отпустил палец: руки убрал', async () => !await grip(), 400);
  await put(0, 24, 0, -78.6); await put(1, 22, 0, -80); await walk(0, 1); await go(500); { const g = await grip(); check('600 кг один не сдвинуть', g?.mass === 600 && Math.abs(g.speed) < .1, JSON.stringify(g)); } await until('бот прибежал, вдвоём поехало', async () => { const g = await grip(); return g?.both && g.speed > .6; }, 4000); await shot('push-two'); await off();
  // Снимки всех мест
  const look = async (name, x, y, z, turn = 0) => { await put(0, x, y, z); await tv.game(`window.__turn(${turn})`); await go(900); await shot(name); };
  await look('roofs', -13, 0, 0, -1.57); await look('roofs-top', -28, 3, 9, -.6); await look('tower', 0, 0, 22); await look('tower-top', 0, 14, 34, 2.6); await look('gaps', -40.5, 1.2, -24, 1.2); await look('poles', 24, 0, -28); await look('heights', 29, 0, 17); await look('beams', 20, 2, 36, 1); await look('hill', -29, 0, 27); await look('yard', 0, 0, -87); await look('yard-left', -8, 0, -84, -.6); await look('yard-right', 20, 0, -84, .1); await look('behind', 0, 0, 39.5);
  await look('laz', -22, 0, -84); await look('tunnel-big', 37, 0, -70);
  // Лаз: одно направление пальцем, и дед проползает все повороты
  await put(0, -22, 0, -82.5); await tv.game('window.__turn(0)'); await down(true); await walk(0, 1); await go(1800); await shot('laz-in'); await go(2300); await shot('laz-turn'); await until('прополз весь лаз', async () => { const o = await me(); return o.z > -53.4 && Math.abs(o.x + 23) < 1.5; }, 14000); { const o = await me(); if (o.z < -53.4) console.log('   где он', o.x.toFixed(1), o.z.toFixed(1), 'присел', o.low, 'скорость', Math.hypot(o.vx, o.vz).toFixed(1)); } await send(l, null); await off();
  await put(0, 28, 0, 2); await tv.game('window.__turn(0)'); await down(true); await walk(0, 1); await go(1300); await shot('tunnel'); await send(l, null); await off();
  await put(0, -13, 0, 0); await tv.game('window.__turn(-1.57)'); await wait(500); await walk(0, 1); await until('взбежал по лестнице', async () => (await me()).y > 2.9, 4000); await off();
  await tv.eval(() => { window.tv.match.pause(null); }); await wait(500); await tv.eval(() => { window.tv.shell.command('back'); }); await wait(4500); await put(0, 0, 0, 0); await walk(1, 0); await until('после паузы ходит', async () => { const o = await me(); return Math.hypot(o.vx, o.vz) > 3; }, 900); await off();
  }
} catch (e) { bad++; console.log('споткнулась:', e.stack); } finally { await chrome.close().catch(() => {}); await pult.close(); fs.rmSync(data, { recursive: true, force: true }); }
console.log(bad ? `Не так: ${bad}` : 'Всё верно'); process.exitCode = bad ? 1 : 0;
