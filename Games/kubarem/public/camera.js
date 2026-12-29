// Камера «Кубарем»: одна на всех, сзади и сверху, никогда не поворачивается. Ни экрана, ни three здесь нет, поэтому её гоняет Node.
// x вправо, y вверх, z от зрителя, метры. Строка экрана: 0 верх, 1 низ. Крутить здесь.
export const VIEW = {
  tilt: 41, fov: 40,             // наклон вниз и угол по вертикали, градусы
  far: [17, 17, 19, 19, 19],     // расстояние по числу людей: 0, 1, 2, 3, 4
  lead: .62, rest: .86,          // окно: первый ходит между этими строками, и картинка не обязана двигаться. Бежит вперёд сам: назад за ним не едет, пока он не ниже low
  still: .6,                     // нижняя часть окна, где камера стоит, сколько ни топчись. Выше она постепенно набирает его скорость
  high: .22, low: .94,           // растянулись: первый поднимается до high, последний опускается до low
  roof: .1,                      // взлетел с блошки: выше этой строки не пускает
  shift: 4.5,                    // поднимает и опускает первого не быстрее, м/с: пока он бежит, картинка не встаёт и не пятится
  soft: 6, hard: 32,             // как охотно идёт; ускорение не больше, м/с²
  top: 7, back: 13,              // догоняет вперёд и возвращается к упавшему не быстрее, м/с
  long: 7, rush: 3,              // возвращаться дальше long метров: быстрее во столько раз, во сколько дальше, но не больше rush. Иначе человек бежит вслепую
  x: 2.5, y: 3, size: 1,         // то же вбок, вверх и для расстояния
  side: .4,                      // на какую долю идёт за людьми вбок
  ease: 4,                       // за столько метров до предела начинает тормозить
};
const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;

// Пружина без раскачки, точная при любом dt
function spring(o, key, to, w, dt) { const s = `v${key}`, gap = o[key] - to, b = o[s] + w * gap, e = Math.exp(-w * dt); o[key] = to + (gap + b * dt) * e; o[s] = (o[s] - w * b * dt) * e; }

export class Camera {
  constructor({ from = 0, to = Infinity, mid = () => 0, view = VIEW } = {}) {
    Object.assign(this, { from, to, mid, view, x: mid(from), y: 0, z: from, d: view.far[1], vx: 0, vy: 0, vz: 0, vd: 0, run: 0, was: null, wide: 0, rush: 1, more: 0, aspect: 16 / 9 }); // more: на сколько метров отойти дальше обычного
    this.S = Math.sin(view.tilt * RAD); this.C = Math.cos(view.tilt * RAD); this.K = Math.tan(view.fov / 2 * RAD);
  }
  // Сколько метров земли от точки взгляда до строки, на каждый метр расстояния
  ground(row) { const t = this.K * (1 - 2 * row); return t / (this.S - t * this.C); }
  // На сколько метров впереди точки взгляда то, что выше неё на y и видно на этой строке
  lift(row, y) { const { S, C, K, d } = this, t = K * (1 - 2 * row); return (t * d - y * (C + t * S)) / (S - t * C); }
  get reach() { return this.d * (this.ground(this.view.high) - this.ground(this.view.low)); } // насколько можно растянуться, чтобы все остались в кадре
  get look() { return [this.x, this.y, this.z]; }
  get eye() { return [this.x, this.y + this.d * this.S, this.z - this.d * this.C]; }
  // Где точка на экране: x и row от 0 до 1, size: какую долю высоты экрана занимает метр
  at(x, y, z) { const { S, C, K, d } = this, dy = y - this.y, dz = z - this.z, w = d + dz * C - dy * S, v = dz * S + dy * C; return { x: .5 + (x - this.x) / w / K / 2 / this.aspect, row: .5 - v / w / K / 2, size: 1 / w / K / 2 }; }

  // people: люди, которых держим в кадре: [{ x, z, floor, v, high }]. floor: высота земли, на которой стоял последней. Прыжок и падение сюда не попадают. v: с какой скоростью бежит вперёд. high: взлетел выше обычного прыжка, и вот на какую высоту
  step(dt, people, aspect = this.aspect) {
    this.aspect = aspect; if (!dt) return; const V = this.view, w = V.soft; let pull = -w * this.vz; // никого нет: плавно встаём
    if (people.length) {
      const flat = 1 / Math.tan((V.tilt + 5) * RAD), zs = people.map(p => p.z + (p.floor - this.y) * flat), first = Math.max(...zs), last = Math.min(...zs), comes = people[zs.indexOf(first)].v > 2; // выше стоит: на экране будто дальше
      const step = V.shift / this.d / (this.ground(V.high) - this.ground(V.lead)) * dt, want = Math.min(1, (first - last) / this.reach); this.wide += clamp((want - this.wide) * Math.min(1, dt * 8), -step, step); // насколько растянулись, 0…1
      const row = r => this.d * this.ground(r), stop = z => { const q = z - this.to + V.ease; return clamp(this.from < this.to && q > 0 ? z - Math.min(q, 2 * V.ease) ** 2 / 4 / V.ease : z, this.from, this.to); }; // к пределу подъезжает, а не втыкается
      const edge = r => stop(first - mix(row(r), row(V.high), this.wide)), keep = last - row(V.low), sky = Math.max(...people.map(p => p.high ? p.z - this.lift(V.roof, p.high - this.y) : -Infinity)); // keep: дальше последний уйдёт за нижний край. sky: ближе улетевший с блошки уйдёт за верхний
      const near = Math.max(edge(V.lead), Math.min(stop(sky), keep)), far = Math.max(near, stop(Math.min(first - row(comes ? V.low : V.rest), keep)));
      const pace = this.was === null ? 0 : (near - this.was) / dt; this.was = near; if (Math.abs(pace) < 14) this.run += (pace - this.run) * (1 - Math.exp(-dt / .08)); // упал, высыпали: это скачок, а не бег
      const e = this.z - near, out = e < 0 ? -e : Math.min(0, far - this.z), v = (this.run > 0 ? this.run * clamp(1 - e / (V.still * (edge(V.rest) - near) + .01), 0, 1) : out ? this.run : 0) - this.vz;
      this.rush = out < 0 ? Math.max(this.rush, Math.min(V.rush, -out / V.long)) : 1;
      pull = out ? w * w * clamp(out, -2 * V.back * this.rush / w, 2 * V.top / w) + 2 * w * v : w * v; // за краем окна тянет пружина
      spring(this, 'd', V.far[Math.min(4, people.length)] + this.more, V.size, dt);
      const mean = f => people.reduce((s, p) => s + f(p), 0) / people.length, mid = this.mid(this.z);
      spring(this, 'x', mid + (mean(p => p.x) - mid) * V.side, V.x, dt); spring(this, 'y', mean(p => p.floor), V.y, dt);
    }
    const hard = V.hard * this.rush; this.vz += clamp(pull, -hard, hard) * dt; this.z += this.vz * dt;
  }
  // Встать на место сразу: старт
  jump(people, aspect) { if (people.length) this.z = Math.max(...people.map(p => p.z)); for (let i = 0; i < 400; i++) this.step(1 / 30, people, aspect); Object.assign(this, { vx: 0, vy: 0, vz: 0, vd: 0, run: 0 }); }
}
