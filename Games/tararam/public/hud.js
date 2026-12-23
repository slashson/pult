// Всё, что стоит поверх мира: карта, название уровня, счёт, итоги, конец игры и скромные приборы во время бега.
// createHud(root, { calm }) → { ready, prepare, show, hide, update, event, picks, nudge }. Время приходит в update, на паузе dt 0 и всё стоит.
import { createKit } from './hud-kit.js';
import * as art from './hud-art.js';
import { createMap, preparePictures, rehearseMap } from './hud-map.js';
import { createCard, createCount, createResult, createFinale } from './hud-screens.js';
import { createPlay } from './hud-play.js';

export { logo, logoLetters, voice, voiceSvg, bust } from './hud-art.js';
export { titlesFor } from './hud-screens.js';
const MAKE = { map: createMap, card: createCard, count: createCount, result: createResult, finale: createFinale }, OVER = new Set(['map', 'result', 'finale', 'card']); // под ними приборы прячутся
const breath = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); }); // отпустить страницу между кусками лепки

export function createHud(root, { calm = false } = {}) {
  root.classList.add('hud'); const kit = createKit(root, calm), faces = new Map(), hud = {}; let play = null, now = null, old = [], wish = null, last = {};
  // Портрет лепится один раз на цвет и размер
  hud.bust = (hero, color, size) => { const key = `${hero} ${color} ${size}`; if (!faces.has(key)) faces.set(key, art.bust(hero, color, size, kit.k)); return faces.get(key); };
  // Репетиция: каждый экран один раз собирается за кулисами, и всё тяжёлое вылеплено до начала игры
  const rehearse = (make, data) => () => { const s = make(kit, hud); for (const d of data) s.set(d); s.update(0, {}); kit.work(Infinity); s.el.remove(); };
  const five = odd => [0, 1, 2, 3, 4].map(i => i % 2 === odd), none = { notes: 1, players: [], name: 'А' };
  const scenes = () => [() => { play.warm(); kit.work(Infinity); }, ...rehearseMap.map(d => rehearse(createMap, [d])), rehearse(createCard, [{ ...none, world: 'bor', kind: 'free' }]), rehearse(createCard, [{ ...none, world: 'bor', kind: 'run' }]), ...[3, 2, 1, 0].map(n => rehearse(createCount, [{ n }])), rehearse(createResult, [{ ...none, total: 9, voices: five(0), next: 'А', wait: 1 }]), rehearse(createResult, [{ ...none, total: 9, voices: five(1) }]), rehearse(createFinale, [none])];
  hud.ready = art.fonts().then(async () => { play = createPlay(kit, hud); root.prepend(play.el); if (wish) { const [n, d] = wish; wish = null; hud.show(n, d); } for (const step of scenes()) { await breath(); step(); } });
  // Заранее, пока грузится игра: картины уровней и портреты, чтобы карта открылась без рывка
  hud.prepare = async ({ levels = [], colors = [], heroes = ['tara', 'ram'] } = {}) => { await hud.ready; await preparePictures(levels); await Promise.all(colors.slice(0, 2).flatMap((c, i) => [128, 240, 400, 440].map(s => hud.bust(heroes[i], c, s)))); };

  hud.show = (name, data = {}) => {
    if (!MAKE[name]) throw new Error(`нет такого экрана: ${name}`); if (!play) { wish = [name, { ...(wish?.[0] === name ? wish[1] : {}), ...data }]; return; }
    if (now?.name === name) { now.set(data); return; } hud.hide(); now = MAKE[name](kit, hud); root.append(now.el); now.set(data); now.update(0, last);
  };
  hud.hide = () => { wish = null; if (!now) return; now.leave(); old.push(now); now = null; };
  hud.update = (dt, ctx = {}) => {
    last = ctx; if (!play) return; kit.t += dt; kit.measure(); old = old.filter(s => { const on = s.update(dt, ctx); if (!on) s.el.remove(); return on; }); now?.update(dt, ctx); play.update(dt, ctx, !now || !OVER.has(now.name)); kit.work();
  };
  hud.event = (e, ctx = last) => play?.event(e, ctx);
  hud.nudge = dir => now?.nudge?.(dir);
  Object.defineProperty(hud, 'picks', { get: () => now?.name === 'map' ? now.at : null });
  return hud;
}
