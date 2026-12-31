// Живое в комнате: гирлянда мигает, телевизор показывает, рыбки плавают, за окном снег. Всё это кубики одной пачкой: видеокарте это одна вещь,
// а деды, камера и физика о них не знают. Кубик: { x, y, z, size: [по x, вверх, по z], color, soft, play }. soft: на нём свет и тень, без него он светится сам.
// play(t, q): что с ним в эту секунду. Меняет q.x, q.y, q.z, q.k (во сколько раз больше) и q.turn (поворот, как у стрелки часов), отдаёт новый цвет или ничего. q.s: сколько мира в одной клетке комнаты.
import * as T from './lib/three.js';
import { makeRobotView } from './pylesos-vid.js';

export function makeLive(scene, level) {
  const inks = new Map(), ink = c => inks.get(c) ?? inks.set(c, new T.Color(c)).get(c), q = {}, m = new T.Matrix4(), r = new T.Matrix4(); let time = 0;
  const packs = (level.places ?? [level]).flatMap(place => [false, true].map(soft => { const list = (place.lights ?? []).filter(l => !!l.soft === soft); if (!list.length) return null;
    const mesh = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), soft ? new T.MeshLambertMaterial() : new T.MeshBasicMaterial(), list.length); mesh.frustumCulled = false; mesh.receiveShadow = soft; scene.add(mesh); const pack = { place, mesh, list, moving: list.map((l, i) => i).filter(i => list[i].play) }; list.forEach((_, i) => put(pack, i)); return pack; }).filter(Boolean));
  const robots = (level.places ?? [level]).filter(p => p.robot).map(place => [place, makeRobotView(scene, place.robot)]);
  function put({ mesh, list }, i) {
    const l = list[i]; q.x = l.x; q.y = l.y; q.z = l.z; q.k = 1; q.turn = 0; q.s = l.s ?? 1; const c = l.play?.(time, q) ?? l.color, [w, h, d] = l.size, { k } = q;
    m.makeScale(w * k, h * k, d * k); if (q.turn) m.premultiply(r.makeRotationZ(q.turn)); mesh.setMatrixAt(i, m.setPosition(q.x, q.y, -q.z)); mesh.setColorAt(i, ink(c));
  }
  // Раз в кадр, а не на каждую половину экрана. here: место, где сейчас деды
  return (here, dt) => { time += dt; for (const [place, show] of robots) show(place === here, dt); for (const pack of packs) { const { mesh, place, moving } = pack; mesh.visible = place === here; if (!mesh.visible || !moving.length) continue; for (const i of moving) put(pack, i); mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; } };
}
