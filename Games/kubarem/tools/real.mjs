// Настоящий «Пульт», настоящие страницы телефонов, настоящие касания. Сам играет до финиша и пробует всё, что ломает игры.
// node Games/kubarem/tools/real.mjs [одна|стоя|четверо|клавиши|пауза|уход]   без слова: всё по очереди. Снимки в .data/check/kubarem-real
import { open } from './pult.mjs';
// Дописывается в конец main.js копии игры. ghost(i): куда на месте человека бежал бы бот. Он видит трассу, а пальцами по стеклу водим мы
const HOOKS = `
import { Crowd as __Crowd } from './bots.js';
const __seat = i => race.seat(Pult.players[i]?.id)?.i ?? -1, __ghosts = new Map();
function __ghost(seat) {
  if (!__ghosts.has(seat)) { const own = { ix: 0, iz: 0, tap: 0, ago: 9 }, fake = (o, mine) => new Proxy(o, { get: (t, k) => k === 'man' ? false : k === 'done' && !mine ? 1 : mine && k in own ? own[k] : t[k], set: (t, k, v) => { if (mine && k in own) own[k] = v; return true; } });
    const list = heroes.map((o, i) => fake(o, i === seat)), crowd = new __Crowd(course, 40 + seat), g = { own, taps: 0 }; let was = race.world.t;
    const tick = () => { requestAnimationFrame(tick); const dt = race.world.t - was; was = race.world.t; if (dt <= 0) return; own.tap = 0; crowd.step(Math.min(.05, dt), race.world, list); if (own.tap > 0) g.taps++; }; tick(); __ghosts.set(seat, g); }
  const g = __ghosts.get(seat); return { x: g.own.ix, up: g.own.iz, taps: g.taps };
}
const __small = () => document.querySelector('#hud .small')?.textContent ?? ''; let __mute = 0; (function tick() { requestAnimationFrame(tick); if (m.phase === 'race' && m.tail !== null && !__small().includes('Осталось')) __mute++; })(); // __mute: кадров, где счёт пошёл, а на экране его нет
window.__k = { small: __small, mute: () => __mute, race, m, heroes, cam, course, diary, view, see: i => { const s = __seat(i), o = heroes[s]; return o && { seat: s, x: o.x, y: o.y, z: o.z, vz: o.vz, on: !!o.on, roll: o.roll, out: o.out, held: !!o.held, done: o.done, falls: o.falls, phase: m.phase, now: m.now, line: cam.at(o.x, o.y, o.z), stick: { ...race.sticks[s] }, place: m.order.indexOf(s) + 1, ghost: __ghost(s) }; } };`;
const say = (ok, what) => { console.log(`${ok ? 'Верно  ' : 'НЕ ТАК'} ${what}`); if (!ok) bad++; }; let bad = 0;
const see = (p, i = 0) => p.game(i => window.__k.see(i), i), clean = p => say(!p.errors.length, `ошибок нет${p.errors.length ? `: ${p.errors[0]}` : ''}`);
const gate = p => p.until(() => window.__k.m.phase === 'race', 'ворота упали', 25e3), results = async (p, ms = 30e3) => { const end = Date.now() + ms; while (await p.phase() !== 'results' && Date.now() < end) await p.wait(200); return await p.phase() === 'results'; };

// Два пальца на стекле: левый ведёт, куда советует ghost, правый жмёт, когда тот прыгает. Уснул в стаканчике: касается, как просит телефон
async function drive(p, i, { ms = 170e3 } = {}) {
  const h = p.hand(i), end = Date.now() + ms, reach = 40; let taps = null, lift = 0, last = '';
  for (;;) {
    const s = await see(p, i).catch(() => null); if (!s || s.done !== null || s.phase === 'show' || Date.now() > end) { await h.off().catch(() => {}); return s; }
    const { x, up, taps: n } = s.ghost, l = Math.hypot(x, up) > .1 ? [h.home[0] + x * reach, h.home[1] - up * reach] : h.l || s.held ? h.home : null; if (!h.l && l) await h.set(h.home, h.r);
    let r = h.r; if (taps !== null && n > taps) { if (h.r) await h.set(l, null); r = h.thumb; lift = Date.now() + 70; } else if (r && Date.now() > lift) r = null; taps = n;
    const now = `${l?.map(Math.round)} ${!!r}`; if (now !== last) { last = now; await h.set(l, r); } await p.wait(12);
  }
}

const SCENES = {
  async одна() {
    const p = await open({ phones: 1, hooks: HOOKS }); try {
      await p.play(); await p.wait(400); await p.shot('1-разминка'); await p.phoneShot(0, '1-телефон'); const h = p.hand(0);
      await h.run(0, 1); await p.wait(350); let s = await see(p); say(s.vz > 6, `палец вверх: бежит от зрителя, ${s.vz.toFixed(1)} м/с`); await p.phoneShot(0, '1-телефон-бежит');
      await h.run(0, -1); await p.wait(250); s = await see(p); say(s.vz < -5, `палец вниз: бежит к зрителю, ${s.vz.toFixed(1)} м/с`); await h.run(0, 1); await p.wait(200);
      const from = (await see(p)).y; await h.jump(50); let top = 0; for (let i = 0; i < 12; i++) { top = Math.max(top, (await see(p)).y - from); await p.wait(30); } say(top > 1.2, `прыжок на бегу, не отпуская стик: поднялся на ${top.toFixed(2)} м`);
      for (let i = 0; i < 30 && !(await see(p)).on; i++) await p.wait(40); await h.stop(); await p.wait(300); s = await see(p); say(Math.hypot(s.vz) < .2, `палец подняли: стоит (${s.vz.toFixed(2)} м/с, стик ${s.stick.up})`);
      await gate(p); await p.wait(500); await p.shot('1-ворота');
      const watch = (async () => { for (const z of [20, 58, 66, 98, 118, 140, 166, 186, 214, 240, 262, 280, 290]) { try { await p.until(z => { const k = window.__k, o = k.heroes[k.race.m.seats.findIndex(s => s.id === Pult.players[0].id)]; return o.z > z || o.done !== null; }, `дошёл до ${z}`, 100e3, z); await p.shot(`1-бег-${String(z).padStart(3, '0')}`); } catch { return; } } })();
      s = await drive(p, 0); await watch; say(s?.done > 0, `дошёл до финиша: ${s?.done?.toFixed?.(1)} с, место ${s?.place}, падений ${s?.falls}`); await p.wait(500); await p.shot('1-финиш'); console.log('        кадры за весь забег: до 18 мс, до 34, до 60, дольше:', JSON.stringify(await p.game(() => [window.__k.diary.frames, Math.round(window.__k.diary.worst)])));
      say(await results(p), 'партия закончилась итогами'); await p.wait(700); await p.shot('1-итоги');
      const one = await p.game(() => { const n = Pult.storage.get('dnevnik', 0), r = Pult.storage.get(`dnevnik${n % 8}`, null); return r && { n: r.n, ворота: r.gate, конец: r.end, людей: r.men?.length }; }); say(!!one?.конец, `дневник записан и закрыт: ${JSON.stringify(one)}`); clean(p);
    } finally { await p.close(); }
  },
  async стоя() {
    const p = await open({ phones: 1, phone: [390, 844], hooks: HOOKS, quick: true }); try {
      await p.play(); const h = p.hand(0); say(h.turned, 'поворот экрана выключен: страница повернулась сама'); await h.run(1, 0); await p.wait(300); let s = await see(p); say(s.stick.x > .8 && Math.abs(s.stick.up) < .3, `вправо это вправо: ${s.stick.x} ${s.stick.up}`); await h.run(0, 1); await p.wait(250); s = await see(p); say(s.stick.up > .8, `вверх это от зрителя: ${s.stick.x} ${s.stick.up}`); await h.jump(50); await p.wait(80); say(!(await see(p)).on, 'прыгает'); await p.phoneShot(0, '2-телефон-стоя'); clean(p);
    } finally { await p.close(); }
  },
  async пауза() {
    const p = await open({ phones: 1, hooks: HOOKS, quick: true }); try {
      await p.play(); await gate(p); const h = p.hand(0); await h.run(0, 1); await p.wait(500); await h.set(h.l, h.thumb); await p.wait(60); await p.pause(); await p.wait(500); const a = await see(p); await p.wait(700); const b = await see(p); say(a.z === b.z && a.y === b.y, 'пауза посреди прыжка: всё стоит'); await h.off();
      await p.resume(); for (let i = 0; i < 40 && await p.phase() !== 'playing'; i++) await p.wait(200); await p.wait(300); const c = await see(p); say(Math.abs(c.stick.up) < .05, 'палец подняли на паузе: сам не бежит'); await h.run(0, 1); await p.wait(400); say((await see(p)).stick.up > .8, 'после паузы палец снова ведёт'); clean(p);
    } finally { await p.close(); }
  },
  async уход() {
    const p = await open({ phones: 2, hooks: HOOKS, quick: true }); try {
      await p.play(); await gate(p); await p.hand(0).run(0, 1); await p.hand(1).run(0, 1); await p.wait(400); const before = await see(p, 1); await p.hands[1].page.eval(() => { location.href = 'about:blank'; }).catch(() => {}); await p.wait(2500);
      const now = await p.game(seat => { const { heroes, m, race } = window.__k; return { z: heroes[seat].z, man: heroes[seat].man, online: m.seats[seat].online, up: race.sticks[seat].up }; }, before.seat).catch(e => e.message); say(now.up === 0, `телефон пропал: ${JSON.stringify(now)}, партия ${await p.phase()}`); await p.shot('5-телефон-пропал'); clean(p);
    } finally { await p.close(); }
  },
  async четверо() {
    const p = await open({ phones: 4, hooks: HOOKS, quick: true }); try {
      await p.play(); await p.wait(1200); await p.shot('3-разминка'); await gate(p);
      const all = [drive(p, 0, { ms: 130e3 }), (async () => { await p.wait(1500); return drive(p, 1, { ms: 128e3 }); })(), (async () => { await p.wait(6000); return drive(p, 2, { ms: 124e3 }); })()]; // четвёртый телефон лежит на столе
      const second = p.until(() => window.__k.m.tail !== null && window.__k.small().includes('место'), 'дошёл второй', 130e3).then(() => p.shot('3-финиш'), () => {});
      let was = 0; for (const sec of [2, 5, 9, 14, 22, 32, 45]) { await p.wait((sec - was) * 1000); was = sec; await p.shot(`3-гонка-${String(sec).padStart(2, '0')}`); }
      const end = await Promise.all(all); await second; const mute = await p.game(() => window.__k.mute()); say(mute < 3, `«Осталось N с» видно всё время: без него кадров ${mute}`); say(end.some(s => s?.done > 0), `кто дошёл: ${end.map(s => s?.done?.toFixed?.(1) ?? 'нет').join(', ')}`); say(await results(p, 60e3), 'партия закончилась, хотя один телефон лежал'); await p.wait(700); await p.shot('3-итоги'); clean(p);
    } finally { await p.close(); }
  },
  async клавиши() {
    const p = await open({ phones: 0, hooks: HOOKS, quick: true }); try {
      await p.play(); const key = (type, code, k) => p.tv.send('Input.dispatchKeyEvent', { type, code, key: k, windowsVirtualKeyCode: { ArrowUp: 38, ArrowRight: 39, Space: 32 }[code] });
      await key('keyDown', 'ArrowUp', 'ArrowUp'); await p.wait(400); let s = await see(p); say(s.vz > 6, `стрелка вверх: ${s.vz.toFixed(1)} м/с`); await key('keyDown', 'Space', ' '); await p.wait(120); s = await see(p); say(!s.on, 'пробел: прыжок'); await key('keyUp', 'Space', ' '); await key('keyUp', 'ArrowUp', 'ArrowUp'); await p.wait(1000); /* в воздухе не тормозит: ждём, пока приземлится */ s = await see(p); say(Math.abs(s.vz) < .5, 'отпустил: стоит'); await p.shot('4-клавиши'); clean(p);
    } finally { await p.close(); }
  },
};
const ask = process.argv.slice(2), list = ask.length ? ask : Object.keys(SCENES);
for (const name of list) { console.log(`\n${name}`); try { await SCENES[name](); } catch (e) { bad++; console.log('НЕ ТАК', e.stack.slice(0, 600)); } }
console.log(bad ? `\nНе так: ${bad}` : '\nВсё верно'); process.exit(bad ? 1 : 0);
