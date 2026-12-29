// Картинка: площадка и деды. Экран и камера на всех одни, где камера, решает eye.js.
import * as T from './lib/three.js';
import { floorUnder, roofOver, wallAhead } from './sim.js';
import { BACK, makeStage } from './stage.js';
import { makeProps } from './props.js';
import { makeDed } from './dedy.js';
import { makeSense } from './body.js';
import { makeAnim as sedoy } from './anim-sedoy.js';
import { makeAnim as borodatyy } from './anim-borodatyy.js';

const TALL = 1.2; // рост деда

export function makeView(canvas, paper, level, { shadows = true } = {}) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true }), scene = new T.Scene(), camera = new T.PerspectiveCamera(46, 1, .5, 260), c = paper.getContext('2d'), stage = makeStage(scene, renderer, level, { shadows }), show = level.things ? makeProps(scene, level.things) : null;
  const heroes = level.start.map(() => null), make = kind => {
    const ded = makeDed(kind, .3, { rig: true }), step = ded.userData.bones ? [sedoy, borodatyy][kind](ded) : null, lean = new T.Group(), body = new T.Group(); lean.add(ded); body.add(lean); ded.scale.setScalar(TALL / 12);
    const shade = new T.Mesh(new T.CircleGeometry(.5, 32), new T.MeshBasicMaterial({ color: '#000', transparent: true, opacity: .26, depthWrite: false })), ring = new T.Mesh(new T.RingGeometry(.5, .6, 40), new T.MeshBasicMaterial({ transparent: true, opacity: .95, depthWrite: false }));
    shade.rotation.x = -Math.PI / 2; ring.position.z = .004; shade.add(ring); scene.add(body, shade); return { step, sense: makeSense(), body, lean, shade, ring, low: 0, squash: 0 }; // кольцо цвета игрока: где кто и куда приземлится
  };

  const spot = new T.Vector3(); let sharp = 1, before = 0, size = '', frames = 0, spent = 0, worst = 0, fixed = false;
  // people: [{ hero, color, label, events }] по местам
  return function draw(people, eye, dt = 0) {
    const k = devicePixelRatio, w = Math.max(1, Math.round(innerWidth * k)), h = Math.max(1, Math.round(innerHeight * k)), rem = Math.min(w / 192, h / 108);
    if (paper.width !== w || paper.height !== h) { paper.width = w; paper.height = h; }
    // Управление портит не только палец, но и пропущенные кадры: не успевает рисовать, картинка становится чуть мягче
    const t = performance.now(), gap = t - before; before = t; if (gap < 200) { frames++; spent += gap; }
    if (!fixed && frames === 90) { // раз в полторы секунды. Убавили, а быстрее не стало: дело не в картинке, возвращаем как было
      const mean = spent / frames; frames = spent = 0;
      if (mean > 21) { if (worst && mean > worst * .92) { sharp = Math.min(1, sharp / .8); fixed = true; } else if (sharp > .6) { sharp *= .8; worst = mean; } else fixed = true; } else worst = 0;
    }
    const q = Math.min(1, 1440 / h) * sharp, now = [Math.round(w * q), Math.round(h * q)]; if (now.join() !== size) { size = now.join(); renderer.setPixelRatio(1); renderer.setSize(...now, false); }
    people.forEach(({ hero: o, color, events = [] }, i) => {
      const v = heroes[i] ??= make(o.kind), under = floorUnder(level, o); v.ring.material.color.set(color);
      // Движения костей в anim-*.js. Пока их нет, дед тянется в прыжке и приседает от удара: так видно, что жест сработал
      v.low += ((o.low ? 1 : 0) - v.low) * .4; if (o.ground && !v.was) v.squash = o.y < v.top - 3 ? 1 : .6; v.was = o.ground; v.top = o.ground ? o.y : Math.max(v.top ?? o.y, o.y); v.squash *= .8;
      const high = 1 - v.low * .45 - v.squash * .22 + (o.ground ? 0 : Math.min(.12, Math.abs(o.vy) * .006)); v.y = o.ground && Math.abs(o.y - (v.y ?? o.y)) < .5 ? (v.y ?? o.y) + (o.y - (v.y ?? o.y)) * .35 : o.y; v.body.position.set(o.x, v.y, -o.z); // по ступенькам плавно
      const to = Math.atan2(o.fx, -o.fz); let turn = to - (v.turn ?? to); turn -= Math.round(turn / 6.2832) * 6.2832; v.turn = (v.turn ?? to) + turn * .4; v.body.rotation.y = v.turn; if (v.step) { const s = v.sense(o, under, v.turn, events, dt, roofOver(level, o), wallAhead(level, o), level.things?.handy(o)); try { v.step(s, dt); } catch (e) { console.error('движения деда:', e); v.step = null; } } else v.body.scale.set(1 + (1 - high) * .4, high, 1 + (1 - high) * .4);
      v.shade.visible = under > -Infinity; v.shade.position.set(o.x, under + .07 + i * .01, -o.z);
    });
    const [x, y, z] = eye.place, [tx, ty, tz] = eye.target; camera.fov = eye.fov; camera.near = eye.tube ? .06 : Math.max(.1, Math.min(.5, eye.arm * .06)); camera.aspect = w / h; camera.position.set(x, y, -z); camera.lookAt(tx, ty, -tz); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    show?.(); const man = (people.find(p => !p.bot) ?? people[0]).hero, under = stage.light(man.x, man.y + .5, man.z, eye.tube ? 11 : eye.far, dt, roofOver(level, man, 0) < man.y + 5);
    renderer.render(scene, camera);

    /* слова поверх, всегда одного размера */
    c.clearRect(0, 0, w, h); c.lineJoin = 'round'; c.textAlign = 'center';
    const words = (text, x, y, font, color) => { c.font = font; c.strokeStyle = BACK; c.lineWidth = rem * .8; c.strokeText(text, x, y); c.fillStyle = color; c.fillText(text, x, y); };
    const at = (px, py, pz) => { spot.set(px, py, -pz).project(camera); return [(spot.x + 1) / 2 * w, (1 - spot.y) / 2 * h]; };
    // Цифры видно рядом, названия мест всегда: место за кадром подписано у того края, в какую сторону до него бежать. В туннеле подписей нет: сквозь стены не видно ничего
    const { x: hx, z: hz } = man, placed = [], far = q => Math.hypot(q.x - hx, q.z - hz);
    for (const q of [...level.signs].sort((a, b) => far(a) - far(b))) {
      const d = far(q), big = !q.near && /[А-Яа-я]/.test(q.text); if (!big && d > (q.near ?? 26) || d < (q.far ?? 0)) continue; let [px, py] = at(q.x, q.y, q.z); const seen = spot.z < 1 && px > 14 * rem && px < w - 14 * rem && py > 7 * rem && py < h - 5 * rem; if (!seen && !big) continue;
      if (!seen) { const s = Math.sin(eye.yaw), k = Math.cos(eye.yaw), dx = q.x - hx, dz = q.z - hz, rx = dx * k - dz * s, ry = dx * s + dz * k, out = Math.max(Math.abs(rx) / (w / 2 - 15 * rem), Math.abs(ry) / (h / 2 - 8 * rem)) || 1; px = w / 2 + rx / out; py = h / 2 - ry / out + 1.5 * rem; }
      // Ближняя подпись важнее: дальняя на неё не ложится
      const font = c.font = `800 ${(seen ? 3.4 : 2.6) * rem}px Unbounded`, half = c.measureText(q.text).width / 2 + rem; if (placed.some(([x, y, s]) => Math.abs(x - px) < half + s && Math.abs(y - py) < 4.6 * rem)) continue; placed.push([px, py, half]);
      c.globalAlpha = (seen ? .9 : .5) * (1 - under); words(q.text, px, py, font, '#f4f1ea');
    }
    for (const p of people) {
      const o = p.hero, [px, py] = at(o.x, o.y + (o.low ? 1.15 : TALL + .25), o.z); if (spot.z > 1) continue; c.globalAlpha = 1 - under; words(p.label, px, py, `700 ${2.8 * rem}px "Golos Text"`, p.color);
    }
    c.globalAlpha = 1;
  };
}
