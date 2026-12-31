// Место для золотого зуба: озеро опасного пола. Над ним крюк, на том берегу мост, скатанный в рулон, под рулоном клин с кольцом.
// Седой цепляется за крюк, бородатый чихом раскачивает его, седой перелетает, рывками выдёргивает клин, мост раскатывается, и бородатый переходит. Дальше стена с крюком.
// makeToothPlace(X, Z, room) отдаёт то же, что makeStuff(), и ещё hooks, deadly, moving. (X, Z): правый край озера напротив крюка. Озеро уходит от него влево, занято x от X − 29 до X, z от Z − 13 до Z + 9.
// room: края локации. Лаву и стены дотягиваем до них, иначе озеро обходят сбоку.
// Картинка моста и колец в zub-vid.js.
const { min, max, hypot, PI, sqrt } = Math;
export const PLACE = {
  hook: [4.5, 7],     // крюк: сколько от берега и как высоко
  lake: 16,           // ширина озера: один не перелетит, с чихом да
  land: [16, 26],     // остров
  step: .3,           // низкая ступень сбоку от острова: выше нельзя, прижмёт камеру
  wall: [26, 29, 6.2], // стена за островом: откуда, докуда, высота
  bridge: { from: 18.2, to: -.8, w: [4.2, 7.2], y: .3, thick: .22, step: .8 },
};

let R = null; import('./lib/rapier.js').then(m => { R = m.default; }).catch(() => {});

export function makeToothPlace(X = 0, Z = 0, room = null) {
  const P = PLACE, zone = 'zub', solids = [], signs = [], list = [], plates = [], [HU, HY] = P.hook, [WU, , WH] = P.wall, WE = max(P.wall[1], room ? X - room.x0 : 0), S = min(-13, room ? room.z0 - Z : 0);
  // u: сколько клеток от правого берега влево, w: вглубь
  const box = (u0, u1, w0, w1, y0, y1, look = 'yard') => { const s = { x0: X - u1, x1: X - u0, z0: Z + w0, z1: Z + w1, y0, y1, look }; solids.push(s); return s; }, at = (u, w) => ({ x: X - u, z: Z + w }), add = (look, u, w, size, mass, more) => { const t = { zone, look, shape: 'box', size, at: [X - u, (more.y ?? 0) + size[1] / 2, Z + w], turn: 0, mass, rub: .5, bounce: .05, grab: true, ...more }; list.push(t); return t; };
  box(0, WE, 8, 9, 0, WH); box(WU, WE, S, 8, 0, WH); box(P.land[0], WU, S, -4, 0, P.step); // стена за озером, стена в конце острова, ступень вдоль острова
  box(HU - .3, HU + .3, 8.2, 8.8, WH, HY + 2, 'beams'); box(HU - .25, HU + .25, -.35, 8.8, HY + 1.55, HY + 2, 'beams'); // балка, на ней крюк
  box(WU + 2.2, WU + 2.7, -.25, .25, WH, HY + 2.4, 'beams'); box(WU - 1.95, WU + 2.7, -.2, .2, HY + 1.95, HY + 2.4, 'beams');
  box(21, 25, 6.7, 8, 3.4, 3.8, 'beams'); // полка на стене
  const hooks = [{ ...at(HU, 0), y: HY }, { ...at(WU - 1.7, 0), y: HY + .5 }];
  // Клин под рулоном: тремя рывками выходит на себя, к середине острова
  const plug = add('crate', 16.75, 4.35, [.6, .56, 1.7], 25, { grab: false, ring: [0, .02, -.98], plug: { need: 3, way: [0, 0, -1], len: .85 } });
  add('crate', 22.2, 7.3, [1.2, 1.2, 1.2], 60, { y: 3.8, label: '60 кг', ring: [0, 0, -.63] }); add('card', 23.9, 7.3, [1.1, 1.1, 1.1], 5, { y: 3.8, label: '5 кг', ring: [0, 0, -.58] });
  const deadly = [{ x0: X - P.land[0], x1: X, z0: Z + S, z1: Z + 8 }];
  plates.push({ zone, ...at(-3.4, 5.7), r: 1.1 }); const sign = (text, u, y, w, more) => signs.push({ text, x: X - u, y, z: Z + w, ...more });
  sign('Крюк', HU, HY + 2.9, 0); sign('Мост заново', -3.4, .5, 5.7, { near: 9 }); sign('Клин', 16.75, 2.6, 3.4, { near: 9 }); sign('Полка', 23, 5.6, 7.3, { near: 12 }); sign('Стена', WU, WH + 2.4, 2, { near: 14 });
  const bridge = makeBridge({ x0: X - P.bridge.from, x1: X - P.bridge.to, z0: Z + P.bridge.w[0], z1: Z + P.bridge.w[1], y: P.bridge.y, thick: P.bridge.thick, step: P.bridge.step, plug });
  // Что нужно знать боту: где стоять, куда лететь, что выдернуть
  bridge.task = { hook: hooks[0], way: { x: -1, z: 0 }, start: at(-1.7, 0), blow: at(-.7, 0), land: at(18.5, 0), pull: at(18, 1.2), deck: [at(-1.9, 5.7), at(17.6, 5.7)], plug, bridge, near: o => { const u = X - o.x, w = o.z - Z; return u < .2 && u > -9 && w > -7 && w < 8; }, far: o => { const u = X - o.x, w = o.z - Z; return u > 15.8 && u < WE && w > S && w < 8; } };
  return { solids, signs, list, plates, keep: [], hooks, deadly, moving: [bridge], plug, box: { x0: X - WE, x1: X, z0: Z + S, z1: Z + 9 } };
}

/* ---------- мост ---------- */
// Рулон из досок: пока клин на месте, стоит. Выдернули: раскатывается через озеро. s: сколько уже легло, roll: радиус рулона
export function makeBridge({ x0, x1, z0, z1, y, thick, step, plug }) {
  const len = x1 - x0, T = thick * 1.12, core = .28, wide = s => sqrt(max(0, len - s) * T / PI + core * core), nowhere = { y0: -99, y1: -98 };
  const deck = { x0, x1: x0, z0, z1, ...nowhere, look: 'bridge' }, roll = { x0: x0 - wide(0), x1: x0 + wide(0) - .12, z0, z1, y0: 0, y1: wide(0) * 2, look: 'bridge' }; let in_ = false, solid = null;
  const b = { kind: 'roll', x0, x1, z0, z1, y, thick, plank: step, len, core, T, s: 0, v: 0, open: false, shake: 0, plug, wide,
    // Раз в кадр из zub.js, до stepAll
    step(dt, level, heroes) {
      if (!in_) { in_ = true; level.solids.push(deck, roll); } const near = heroes.filter(o => o.x > x0 - 30 && o.x < x1 + 30), say = e => { for (const o of near) o.news.push(e); }; b.shake *= Math.exp(-dt * 3.2);
      const free = !!plug.plug?.loose, busy = !free && b.s > 0 && heroes.some(o => o.ground && o.z > z0 - .4 && o.z < z1 + .4 && o.x > x0 && o.x < x0 + b.s + .4 && o.y > .1 && o.y < y + .6); // кто-то на мосту: сворачивать подождёт
      if (free && !b.open) { b.open = true; say('unroll'); } if (!free && b.open && !busy) { b.open = false; b.v = 0; }
      if (b.open && b.s < len) { b.v = min(15, b.v + dt * (4 + b.v * 1.6)); b.s += b.v * dt; if (b.s >= len) { b.s = len; b.v = 0; b.shake = 1; say('bridge'); } } else if (!b.open && b.s > 0) { b.v = max(-20, b.v - dt * 16); b.s = max(0, b.s + b.v * dt); if (!b.s) b.v = 0; }
      Object.assign(deck, b.s > .3 ? { x1: x0 + b.s, y0: 0, y1: y } : nowhere); const still = b.s < .01 && !heroes.some(o => o.x > roll.x0 - .5 && o.x < roll.x1 + .5 && o.z > z0 - .5 && o.z < z1 + .5 && o.y < 2.3 && roll.y1 < 0); if (still) Object.assign(roll, { y0: 0, y1: wide(0) * 2 }); else Object.assign(roll, nowhere);
      const world = level.things?.world, want = b.s >= len; if (world && R && want !== !!solid) { if (want) solid = world.createCollider(R.ColliderDesc.cuboid(len / 2, y / 2, (z1 - z0) / 2).setTranslation(x0 + len / 2, y / 2, (z0 + z1) / 2).setFriction(.6).setCollisionGroups(1 << 16 | 14)); else { world.removeCollider(solid, true); solid = null; } } // чтобы и ящики по мосту ездили
    } };
  return b;
}
