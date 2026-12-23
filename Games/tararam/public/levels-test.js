// Полигон физики: здесь есть каждый предмет и каждый враг, и короткий уровень-бег на 32 доли. В игру не входит.
import { Build } from './build.js';

export function playground() {
  const b = new Build({ id: 'poligon', name: 'Полигон', world: 'bor', song: 'bor', bpm: 112 });
  // 0: разбег, волны и горки
  b.flat(12).start(4).sign('run', 6).slope(6, 3).flat(4).slope(5, -4).hill(10, 2.5).dip(8, 2).curve(8, 3).flat(5);
  b.line(13, 2.2, 17, 4.2, 4).line(32, 1.5, 38, 1.5, 4);
  // прыжок, парение
  b.sign('jump', 55).gap(5).jumpTrail(b.mark().c - 6.5, b.mark().h).flat(8).checkpoint(b.mark().c - 5).sign('glide', b.mark().c - 2);
  { const { c, h } = b.mark(); b.gap(13, -1).trail('jump', c - .5, h, { glide: true, drop: -1 }).flat(8); }
  // враги
  b.sign('bac', b.mark().c - 6).foe('tsyk', b.mark().c - 1).flat(12).foe('pod', b.mark().c - 4).flat(8).foe('ezh', b.mark().c - 3, null, { to: b.mark().c }).flat(5);
  {
    const { c, h } = b.mark(); b.gap(17); for (const d of [4.5, 9, 13.5]) b.foe('mol', c + d, h + .2);
    b.foe('mol', c + 9, h + 6, { to: [c + 14, h + 6] }).flat(8).checkpoint(c + 21);
  }
  // вата, шипы, звучик
  b.put('wall', b.mark().c - 1, null, { w: 1, h: 5 }).flat(8).put('thorns', b.mark().c - 2, null, { w: 3, h: .7 }).flat(6).put('cage', b.mark().c - 2, b.mark().h + 3, { voice: 0 });
  // щель для клубка
  b.sign('ball', b.mark().c - 1).slope(6, -4).crawl(9).flat(4);
  // колодец со стенами: прыжки от стен
  {
    const { c, h } = b.mark();
    b.flat(10).block(c + 4, h, 1.2, 0.01 + 7, { mat: 'main' }).roof(c + 8.2, h + 3, 1.4, 8).ledge(c + 5.2, h + 7, 3, { bow: -.3 });
    b.line(c + 6.7, h + 2, c + 6.7, h + 6, 4);
  }
  // барабаны
  b.flat(6).put('drum', b.mark().c - 3, null, { w: 2, power: 6 }).put('drum', b.mark().c + 3, b.mark().h, { w: 2, power: 5, deg: 35 }).flat(16).checkpoint(b.mark().c - 3);
  b.island(b.mark().c - 13, b.mark().h + 6.5, 4, 1, { round: .6 }).note(b.mark().c - 11, b.mark().h + 8, { big: true });
  // струна, рогатка
  {
    const { c, h } = b.mark();
    b.string([[c + 1, h + 1.5], [c + 8, h - 1], [c + 16, h + 2], [c + 24, h + .5]]).gap(26).flat(7).sling(c + 29, h + 1.2, 3, { power: 7 }).island(c + 34, h + 6, 5, 1, { mat: 'alt' }).flat(12).checkpoint(c + 44);
  }
  // труба и ветер
  {
    const { c, h } = b.mark();
    b.pipe([[c + 2, h + 1], [c + 5, h + 5], [c + 10, h + 9], [c + 16, h + 6]], { vx: 500, vy: -700 }).flat(6).gap(16).put('wind', c + 16, h - 5, { w: 8, h: 12, force: 520 }).flat(8).checkpoint(c + 27);
  }
  // колокол, ворота, парные колокола, цветки
  {
    const { c, h } = b.mark();
    b.flat(34).put('bell', c + 2, h + 3, { gate: 'g1', time: 6 }).put('gate', c + 8, h, { id: 'g1', w: 1, h: 6 }).roof(c + 7, h + 6, 2, 5).put('bell', c + 11, h + 1, { gate: 'g2', duo: true }).put('bell', c + 28, h + 1, { gate: 'g2', duo: true }).put('gate', c + 31, h, { id: 'g2', w: 1, h: 6 }).roof(c + 30, h + 6, 2, 5).checkpoint(c + 33);
  }
  {
    const { c, h } = b.mark();
    b.gap(18).put('bloom', c + 3, h, { w: 3, beats: 8 }).put('bloom', c + 8, h, { w: 3, beats: 8, phase: .5 }).put('bloom', c + 13, h + .5, { w: 3, bell: 'g2' }).flat(6).checkpoint(c + 21);
  }
  // площадки
  {
    const { c, h } = b.mark();
    b.gap(30).put('mover', 0, 0, { w: 3, path: [[c + 3, h], [c + 9, h + 2]], beats: 8 }).put('crumble', c + 13, h + 1, { w: 2.5 }).put('disc', c + 18, h - 1.5, { r: 2, beats: 8 }).put('eq', c + 23, h - 6, { w: 1.6, h: 8, beats: 8 }).put('eq', c + 26, h - 6, { w: 1.6, h: 8, beats: 8, phase: .3 }).flat(6).checkpoint(c + 34);
  }
  // вдвоём: батут на высокую полку, снаряд в твёрдую вату, качели, пушка
  {
    const { c, h } = b.mark();
    b.flat(10).sign('boing', c + 5).step(7).flat(9).sign('shot', c + 15).put('wall', c + 21, h + 7, { w: 1.4, h: 6, hard: true }).flat(10).roof(c + 20, h + 13, 2, 3).checkpoint(c + 27);
  }
  {
    const { c, h } = b.mark();
    b.flat(12).put('seesaw', c + 5, h + .7, { half: 2.4 }).step(6).flat(8).checkpoint(c + 14).put('cannon', c + 17, null, { deg: 18, power: 13 }).step(9).flat(10).put('wall', c + 26, null, { w: 1.2, h: 5, hard: true });
  }
  b.sign('five', b.mark().c - 2).flat(18).gong(b.mark().c - 7).step(4).flat(3);
  return b.done();
}

export function shortRun() {
  const b = new Build({ id: 'probezhka', name: 'Пробежка', world: 'bor', song: 'borRun', kind: 'run', bpm: 140, beats: 36 });
  b.hop(4).bac(7).foeOn(10).double(12).checkpoint(b.mark().c - .5).moths(18, 2).plukh(26).roll(29, 1).end(); return b.done();
}
export const LEVELS = [playground, shortRun];
