// Сцена игры целиком: мир, физика, герои, предметы, эффекты и часы песни. Про «Пульт» и телефоны не знает: их ведёт main.js, а для снимков tools/pages/play.html.
import { createScene } from './scene.js';
import { createSim } from './sim.js';
import { createHeroes } from './heroes.js';
import { createThings } from './things.js';
import { createVillain } from './villain.js';
import { createFx } from './fx.js';
import { SOFT } from './world-soft.js';

const ALWAYS = ['common', 'heroes', 'fx', 'tsyts'], LIMIT = 2560 * 1440; // больше точек не считаем: на 4K разницы с дивана не видно
export async function createStage(canvas, { calm = false, colors = ['#ff5a5f', '#2ec4ff'], names = ['', ''] } = {}) {
  const scene = await createScene(canvas, { calm }), worlds = new Map(), things = createThings(scene, { calm }), tsyts = createVillain(scene, { calm }), heroes = createHeroes(scene, { calm }), fx = createFx(scene, { calm }), parts = [things, tsyts, heroes, fx];
  const each = (m, ...a) => { for (const p of parts) p[m]?.(...a); };
  let best = 1, slow = 0; fx.goal = null; // ноты к счётчику летят в hud
  const stage = { scene, sim: null, level: null, beat: 0, time: 0, stop: 0, colors, names, fx, tsyts, ready: false };
  const ctx = { get sim() { return stage.sim; }, get level() { return stage.level; }, get beat() { return stage.beat; }, get time() { return stage.time; }, get colors() { return stage.colors; }, get names() { return stage.names; }, get view() { return scene.view ?? [0, 0, 960, 540]; }, get meter() { return stage.sim?.meter ?? 0; }, calm };
  stage.ctx = ctx;

  const worldOf = async id => { if (!worlds.has(id)) { const w = (await import(`./world-${id}.js`)).default; worlds.set(id, { ...w, atlas: [...new Set([...w.atlas, ...ALWAYS])], terrain: { soft: SOFT, ...w.terrain } }); } return worlds.get(id); };
  stage.preload = async id => scene.load(await worldOf(id));
  stage.open = async level => {
    stage.ready = false; await scene.load(await worldOf(level.world)); stage.level = level; scene.level(level); scene.asleep(); stage.sim = createSim(level, { heroes: 2 }); stage.time = 0; stage.stop = 0; stage.beat = 0; each('level', level); stage.ready = true;
  };
  // Один кадр времени. inputs по герою. Отдаёт события: звук, экраны и вибрация слушают их снаружи
  stage.step = (dt, inputs) => {
    const { sim, level } = stage; if (!stage.ready) return []; stage.beat += dt * level.bpm / 60; stage.time += dt;
    const held = level.run ? 0 : Math.min(stage.stop, dt); stage.stop = Math.max(0, stage.stop - dt); // удар замирает, песня идёт. В беге место привязано к песне, там не замираем
    sim.aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight); sim.step(dt - held, inputs, stage.beat); const events = sim.events.splice(0);
    for (const e of events) { if (e.type === 'rewind') { stage.beat = e.beat; sim.jump(e.beat); events.push(...sim.events.splice(0)); } each('event', e, ctx); }
    if (fx.stop) { stage.stop = Math.max(stage.stop, fx.stop); fx.stop = 0; } return events;
  };
  // Перескочить в беге на другую долю песни
  stage.leap = beat => { stage.beat = beat; stage.sim.jump(beat); each('event', { type: 'rewind', beat }, ctx); };
  stage.draw = dt => {
    const { sim } = stage; if (!sim || !stage.ready) return; each('update', dt, ctx); const f = fx.frame ?? {};
    scene.frame({ cam: sim.cam, time: stage.time, dt, beat: stage.beat, heroes: sim.heroes, fx: f, draw: {
      behind: b => each('behind', b, ctx), actors: b => each('actors', b, ctx), front: b => each('front', b, ctx), fx: b => { each('fx', b, ctx); if (fx.loud) heroes.actors(b, ctx); }, /* в ТАРАРАМЕ герои поверх салюта */ light: add => each('light', add, ctx) } });
  };
  // Слабый компьютер: рисуем меньше точек, картинка растягивается. ms: сколько прошло между кадрами
  stage.pace = ms => {
    const px = innerWidth * innerHeight * Math.min(devicePixelRatio || 1, 2) ** 2, top = Math.min(1, Math.sqrt(LIMIT / px)); slow = slow * .96 + Math.min(80, ms) * .04;
    if (slow > 21 && best > .5) { best = Math.max(.5, best - .12); slow = 16; } scene.quality = Math.min(top, best);
  };
  stage.where = (x, y) => scene.where(x, y);
  return stage;
}
