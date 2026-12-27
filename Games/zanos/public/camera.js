// Камера одна на всех: едет за последним и смотрит вперёд по дороге. Поэтому «влево» всегда влево, а отставший крупнее всех и за край не уходит.
import { T, clamp, mix, smooth } from './model.js';

const FOV = 42;
const ease = (dt, time) => 1 - Math.exp(-dt / time);

export class Camera {
  constructor(settings) {
    this.settings = settings; this.eye = new T.PerspectiveCamera(FOV, 16 / 9, .3, 1500);
    this.pos = new T.Vector3(); this.look = new T.Vector3(); this.shake = 0; this.kick = 0; this.fresh = true; this.t = 0;
    this.stare = 0; this.v = new T.Vector3(); this.s = 0; this.d = 0; this.back = 12; this.high = 6; this.ahead = 14;
    this.turn = 0; this.wide = 0; this.fov = FOV;
  }
  get calm() { return this.settings.calm; }
  // Толчок: удар, посадка, рывок. В спокойном режиме камера не дрожит.
  hit(power) { if (!this.calm) this.shake = Math.min(1, this.shake + power); }
  cut() { this.fresh = true; }

  // list: за кем следим, [{ s, d, y }]. solo: играет один, камера ближе и ниже. crowd: соперник сзади заслоняет машину, поднимаемся над ним.
  race(track, list, dt, { solo = false, speed = 1, boost = 0, fly = null, crowd = 0 } = {}) {
    if (!list.length) return this.apply(dt);
    let tail = Infinity, lead = -Infinity; for (const c of list) { tail = Math.min(tail, c.s); lead = Math.max(lead, c.s); }
    const long = lead - tail, back = solo ? 13.2 + crowd : 13.6 + clamp(long / 30) * 1.4,
      high = solo ? 5.4 + crowd * 2 : 6.1 + clamp(long / 28) * 1.9,
      ahead = solo ? 15 : 9 + long * .4;
    // Ближние важнее: у самой камеры экран узкий
    let sum = 0, all = 0; for (const c of list) { const w = 1 / (back + c.s - tail) ** 2; sum += c.d * w; all += w; }
    const edge = track.half - 3, d = clamp(sum / all * (solo ? .78 : .86), -edge, edge), k = this.fresh ? 1 : 0, go = (name, to, time) => {
      this[name] += (to - this[name]) * (k || ease(dt, time));
    };
    // Хвост может скакнуть назад, когда кто-то вернулся на дорогу: догоняем его плавно
    this.s = k ? tail : this.s + speed * dt; go('s', tail, .32); go('back', back, .7); go('high', high, .7); go('ahead', ahead, .6); go('d', d, .34);
    const at = track.at(this.s - this.back, {}), to = track.at(this.s + this.ahead, {}), near = track.at(this.s, {});
    this.pos.set(at.x + Math.cos(at.a) * this.d, this.high, at.z + Math.sin(at.a) * this.d);
    const side = this.d * .55; this.look.set(to.x + Math.cos(to.a) * side, solo ? .8 : .6, to.z + Math.sin(to.a) * side);
    // за вылетевшим поворачиваем голову. В спокойном режиме нет: его и так видно сбоку
    if (this.calm) fly = null; if (fly) {
      const p = track.at(fly.s, {}); this.v.set(p.x + Math.cos(p.a) * fly.d, .6 + fly.y * .5, p.z + Math.sin(p.a) * fly.d);
    }
    this.stare += ((fly ? solo ? .5 : .34 : 0) - this.stare) * (k || ease(dt, fly ? .28 : .5));
    if (this.stare > .002) this.look.lerp(this.v, this.stare);
    const roll = this.calm ? 0 : clamp(near.k * 2.6, -.05, .05); this.turn += (roll - this.turn) * (k || ease(dt, .5));
    this.kick += ((this.calm ? 0 : boost) - this.kick) * (k || ease(dt, .25)); this.fov = FOV + this.kick * 5; this.apply(dt);
  }

  // Перед стартом: сначала кадр с обложки, низко и сбоку от машин, потом камера поднимается на своё место
  intro(track, t, list, solo) {
    this.fresh = true; this.race(track, list, 0, { solo }); if (this.calm) return; // конечная точка: обычное место за машинами
    const p = smooth(t, .3, 1), q = smooth(t, 0, .8), at = track.at(mix(-11.4, -8.8, q), {}), to = track.at(26, {}), c = Math.cos(at.a),
      n = Math.sin(at.a), d = mix(9.6, 7.4, q);
    this.pos.lerp(new T.Vector3(at.x + c * d, mix(1.25, 1.7, q), at.z + n * d), 1 - p);
    this.look.lerp(new T.Vector3(to.x - c * 9, 2.6, to.z - n * 9), 1 - p); this.fov = mix(47, FOV, p); this.turn = 0;
    this.apply(0);
  }
  // После финиша: обходим стоящие машины
  park(track, s, t, dt, wide = 1, up = 1.3) {
    const at = track.at(s, {}), a = at.a + Math.PI + (this.calm ? .25 : .55 - t * .11), r = 13.5 * wide, k = this.fresh ? 1 : ease(dt, .55);
    this.pos.lerp(new T.Vector3(at.x + Math.sin(a) * -r, 3.7 + wide, at.z + Math.cos(a) * r), k);
    this.look.lerp(new T.Vector3(at.x, up, at.z), k); this.turn = 0; this.kick = 0; this.fov += (38 - this.fov) * k;
    this.apply(dt);
  }

  apply(dt) {
    this.t += dt; this.shake *= Math.exp(-dt / .16); const e = this.eye, q = this.shake * this.shake * .5, t = this.t;
    e.position.copy(this.pos);
    if (q > .0004) { e.position.x += Math.sin(t * 71) * q; e.position.y += Math.sin(t * 83 + 1) * q * .8; e.position.z += Math.sin(t * 67 + 2) * q; }
    e.up.set(0, 1, 0); e.lookAt(this.look); e.rotateZ(-this.turn);
    if (Math.abs(e.fov - this.fov) > .01) { e.fov = this.fov; e.updateProjectionMatrix(); }
    e.updateMatrixWorld(); if (dt) this.fresh = false;
  }
  size(aspect) { // на узком экране берём шире, чтобы по бокам никого не срезать
    const e = this.eye, grow = aspect < 1.7 ? 1.7 / aspect : 1; if (e.aspect === aspect) return; e.aspect = aspect;
    e.zoom = 1 / grow; e.updateProjectionMatrix();
  }
}
