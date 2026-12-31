// Плёнка, которая рвётся, на экране: берёт вещи с полем film, считает их в plyonka.js и рисует материалом из plyonka-vid.js. Одна и та же для тестовой площадки и для торта на столе.
import * as T from './lib/three.js'; import { makeFilm } from './plyonka.js'; import { makeFilmLook } from './plyonka-vid.js'; import { tread } from './plyonka-pol.js'; import { sheer } from './dal.js';
const { max, min, abs, hypot } = Math;
// Сетка: числа в ней каждый кадр меняет физика
function skin(sheet) { const g = new T.BufferGeometry(); for (const [k, n] of [['position', 3], ['normal', 3], ['rest', 2], ['state', 3]]) g.setAttribute(k, new T.BufferAttribute(sheet[k], n).setUsage(T.DynamicDrawUsage)); g.setIndex(new T.BufferAttribute(sheet.index, 1)); return g; }
const fresh = g => { for (const k of ['position', 'normal', 'state', 'rest']) g.attributes[k].needsUpdate = true; };

// warm: рвём каждую разок ещё до игры, иначе первый настоящий разрыв стоит в пять раз дороже: браузер только разбирает, что тут считают
// root: куда ставить (сцена или место), where: на каком уровне, light: 'dvor' или свет стола (light.state из stol-svet.js), floor: на какой высоте под плёнкой пол, если он не на нуле. Отдаёт список: { t, group, whole, torn, film, look }
export function makePlyonki(root, level, { where = 'yard', light = 'dvor', floor = .12, lid = .4, first = 4 } = {}) {
  const list = (level.things?.list ?? []).filter(t => t.film && t.place?.name === where).map((t, i) => {
    const [w, h, d] = t.size, group = new T.Group(), top = t.home.y + h / 2, seed = i + 1, look = makeFilmLook(light, { half: [w / 2, d / 2], seed }), film = makeFilm({ w, d, seed, floor: floor - top + .015, lid }); film.warm(i ? 3 : 24); group.position.set(t.home.x, top, -t.home.z); group.quaternion.set(-t.rest.x, -t.rest.y, t.rest.z, t.rest.w);
    const [whole, torn] = [film.whole.mesh, film.torn.mesh].map(s => { const m = new T.Mesh(skin(s), look); m.renderOrder = 3.5; m.frustumCulled = false; m.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, -1, 0), 6); group.add(m); return m; }); root.add(group); group.updateMatrixWorld(); if (light !== 'dvor') sheer.push(whole, torn); // там дальнее размыто (fokus.js), и стеклу с плёнкой он сам дописывает глубину
    return { t, group, whole, torn, film, look, top, back: group.quaternion.clone().invert(), at: new T.Vector3(), men: new Map(), count: 0 };
  });
  if (!list.length) return list; (level.plyonki ??= []).push(...list); let left = first; // первые кадры рисуем обе сетки: видеокарта собирает всё заранее
  const into = (L, x, y, z) => L.at.set(x, y, z).sub(L.group.position).applyQuaternion(L.back);
  (level.lively ??= []).push((here, people, balls, dt) => {
    for (const L of list) {
      const { t, film, look, whole, torn } = L; L.group.visible = here === t.place; if (here !== t.place) continue; const B = t.broken, feet = [], air = level.air, [w, , d] = t.size; let near = false;
      people.forEach(({ hero: o }, i) => {
        const { x, y, z } = into(L, o.x, o.y, -o.z), m = L.men.get(o) ?? { x: 9, z: 9, way: 0 }, on = !B && o.ground && !o.dead && o.on?.thing === t, over = abs(x) < w / 2 + .7 && abs(z) < d / 2 + .7 && !o.dead; if (over && y > -.5 && y < 3) near = true; L.men.set(o, m); m.was = m.was ?? { x, y, z }; m.way += on ? hypot(x - m.was.x, z - m.was.z) : 0; const land = on && m.air ? max(4, abs(o.hit ?? 8)) : 0, step = on && m.way > 1.05; if (step || land) m.way = 0;
        if (over && !B) feet.push({ x, z, y: on ? tread(t, o) - L.top : y, v: on ? 0 : o.vy ?? 0, on, land, step, moved: hypot(x - m.was.x, z - m.was.z) > .002 || abs(y - m.was.y) > .002 }); m.was.y = y; m.was.x = x; m.was.z = z; m.air = !o.ground; m.on = on; if (i < 2) { const v = look.uniforms.feet.value[i], want = on ? min(1, .55 + (L.top - tread(t, o)) * 1.6) : 0; m.k = (m.k ?? 0) + (want - (m.k ?? 0)) * min(1, dt * 14); v.set(on ? x : v.x, on ? z : v.y, m.k < .01 ? 0 : m.k, 0); } });
      const hit = B && (L.hit ??= (({ x, z }) => ({ x, z }))(into(L, B.at.x, L.top, -B.at.z))); if (!B) L.hit = null;
      const near_ = []; for (const b of balls) if (b.r > 0) { const p = into(L, b.x, b.y, b.z), q = { x: p.x, y: p.y, z: p.z, r: b.r }; into(L, b.px, b.py, b.pz); near_.push(Object.assign(q, { px: L.at.x, py: L.at.y, pz: L.at.z })); }
      const G = L.group.position, puffs = air?.near(G.x, G.y - 1, G.z, 3.4) ?? [], wind = air && ((x, i) => { L.at.set(x[i], x[i + 1], x[i + 2]).applyQuaternion(L.group.quaternion).add(G); const W = air.at(L.at.x, L.at.y, L.at.z, puffs); L.at.set(W.x, W.y, W.z).applyQuaternion(L.back); return [L.at.x, L.at.y, L.at.z]; });
      const blow = puffs.some(p => p.kind !== 0 || p.k > .3 && hypot(p.vx, p.vy, p.vz) > 2.5); const awake = film.awake, stage = film.stage; film.step(dt, { feet, balls: near_, hit, back: B?.back ?? 0, wind, windy: blow, shake: air?.quakes.length ? air.tremor(G.x, G.z) : 0 });
      for (const n of film.news) { const x = n.x ?? hit?.x ?? 0, z = n.z ?? hit?.z ?? 0; L.at.set(x, 0, z).applyQuaternion(L.group.quaternion).add(G); level.alive?.news.push({ ...n, look: 'plyonka', x: L.at.x, y: L.at.y, z: -L.at.z }); }
      if (awake || film.awake || stage !== film.stage || L.count++ < 2) fresh((film.stage === 'whole' ? whole : torn).geometry);
      whole.visible = left > 0 || film.stage === 'whole'; torn.visible = left > 0 || film.stage === 'torn'; for (const m of [whole, torn]) m.renderOrder = near ? -1 : 3.5; // деды на плёнке рисуются поверх неё: их тени и кольца лежат на ней
    }
    if (left && here === list[0].t.place) left--;
  });
  return list;
}
