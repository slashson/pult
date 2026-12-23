// Актёры: герои, враги, вещи и слова на сцене. Рисунок игрока, готовый рисунок или само слово с ногами.
import { T, near, clamp } from './stage.js';
import { bakeLines, bakeWord, split, inkMesh } from './ink.js';
import { doodle } from './doodles.js';

export const FOE = '#ff3426', GOLD = '#ffc95c';

export class Actor {
  constructor(stage, art, color, o = {}) {
    this.stage = stage; this.art = art; this.group = new T.Group(); this.mesh = inkMesh(art.map, color, o); this.group.add(this.mesh); stage.scene.add(this.group); this.u = this.mesh.material.uniforms;
    Object.assign(this, { x: 0, y: 0, z: 0, tilt: 0, turn: 0, squash: 0, size: 1, face: 1, vy: 0, spin: 0, air: 0, fade: 1, pop: 1, flat: !!o.flat, goal: null, dead: false }); this.fit(o.w ?? 2, o.h ?? 2);
  }
  fit(w, h) { this.k = Math.min(w / this.art.w, h / this.art.h); return this; }
  // Другой рисунок тому же актёру: герой дорисован
  wear(art, w, h) { this.art = art; this.u.map.value = art.map; return this.fit(w, h); }
  get wide() { return this.art.w * this.k * this.size; } get high() { return this.art.h * this.k * this.size; }
  at(x, y = this.y, z = this.z) { this.x = x; this.y = y; this.z = z; return this; }
  go(x, y, z, speed = 5) { this.goal = { x, y: y ?? this.y, z: z ?? this.z, speed }; return this; }
  jump(v = 5) { this.vy = v; this.squash = -.18; return this; }
  update(dt) {
    if (this.goal) { const g = this.goal; this.x = near(this.x, g.x, g.speed, dt); this.y = near(this.y, g.y, g.speed, dt); this.z = near(this.z, g.z, g.speed, dt); }
    if (this.vy || this.air > 0) { this.vy -= 22 * dt; this.air += this.vy * dt; if (this.air <= 0) { this.air = 0; this.vy = 0; this.squash = .22; } }
    this.squash *= Math.exp(-9 * dt); this.turn += this.spin * dt; this.u.flash.value *= Math.exp(-6 * dt); this.pop = near(this.pop, 1, 10, dt); const k = this.k * this.size * this.pop, g = this.group, high = this.art.h * k, foot = this.flat ? 0 : this.art.foot * k;
    g.position.set(this.x, this.y + this.air, this.z); g.rotation.z = this.tilt; this.mesh.rotation.z = this.turn; this.mesh.scale.set(this.art.w * k * (1 + this.squash) * this.face, high * (1 - this.squash), 1); this.mesh.position.y = this.flat ? 0 : (high / 2 - foot) * (1 - this.squash); this.u.fade.value = this.fade; g.visible = this.fade > .01 && this.size > .001;
  }
  free() { this.dead = true; this.stage.scene.remove(this.group); this.mesh.material.dispose(); }
}

export function createCast(stage, game) {
  const arts = new Map(), actors = new Set(), keep = (key, make) => { if (!arts.has(key)) arts.set(key, make()); return arts.get(key); };
  const cast = {
    // Чем показать слово: рисунком игрока, готовым рисунком или словом с глазами и ногами
    art(word, live = true) { const drawn = game.picture(word); if (drawn) { const old = arts.get('drawn ' + word); if (old && old.of === drawn.lines && old.n === drawn.lines.length) return old; const a = bakeLines(drawn.lines); a.of = drawn.lines; a.n = drawn.lines.length; a.drawn = true; arts.set('drawn ' + word, a); return a; } const ready = doodle(word); return ready ? keep('ready ' + word, () => bakeLines(ready)) : keep((live ? 'face ' : 'word ') + word, () => Object.assign(bakeWord(word, { face: live, rows: split(word, live ? 7 : 9) }), { word: true })); },
    sign: (text, o = {}) => keep(`sign ${text} ${o.tube ? 1 : 0} ${o.rows?.length ?? 1}`, () => Object.assign(bakeWord(text, o), { word: true })),
    lines: (key, lines) => keep('lines ' + key, () => bakeLines(lines)),
    add(art, color, o) { const a = new Actor(stage, art, color, o); actors.add(a); return a; },
    remove(a) { if (a && !a.dead) { a.free(); actors.delete(a); } },
    clear() { for (const a of actors) a.free(); actors.clear(); },
    update(dt) { for (const a of actors) { a.update(dt); if (a.after?.(a, dt) === false) cast.remove(a); } },
    get count() { return actors.size; },
  };
  return cast;
}
export { clamp };
