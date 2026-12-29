// Ровный шаг кадров. Быстрый экран (120 Гц) ждёт картинку каждые 8 мс. Если она не успевает хотя бы в одном кадре из десяти, кадры ложатся то через 8, то через 17 мс:
// в среднем их девяносто в секунду, а глаз видит рывки. Тогда сначала берём картинку чуть мельче, а не помогло, до конца заезда рисуем ровно через раз: шестьдесят одинаковых шагов.
// Экранов до 80 Гц это не касается: там пропускать нечего, за них отвечает ступень качества в stage.js.
const LOOK = 120, FAST = 12.5, LATE = .09; // по скольким кадрам судим; сколько мс между кадрами у ещё быстрого экрана; какая доля опозданий уже видна
export class Pace {
  constructor() { this.gaps = new Float32Array(LOOK); this.reset(); }
  // Новый заезд: первые полторы секунды кадры не судим, видеокарта ещё знакомится с трассой
  reset(rest = 180) { this.n = -rest; this.bad = 0; this.step = 0; this.wait = 0; this.half = false; }
  // dt: сколько секунд прошло с прошлого кадра экрана. true: пора рисовать. smaller(): попросить картинку мельче, вернёт false, если мельче уже нельзя
  due(dt, smaller) {
    const ms = dt * 1000; if (!(ms > 1 && ms < 49)) return true; // пауза, вкладка спала
    if (this.half) { this.wait += ms; if (this.wait < this.step * 1.6) return false; this.wait = 0; return true; }
    if (this.n++ < 0) return true; this.gaps[(this.n - 1) % LOOK] = ms; if (this.n < LOOK || this.n % 40) return true;
    const list = Float32Array.from(this.gaps).sort(), step = list[LOOK * .1], late = list.reduce((n, v) => n + (v > step * 1.5), 0) / LOOK;
    this.bad = step < FAST && late > LATE ? this.bad + 1 : 0; if (this.bad < 3) return true; // это почти две секунды подряд
    if (smaller?.()) this.reset(60); else { this.half = true; this.step = step; } return true;
  }
}
// Чёрный ящик: как шли кадры заезда и где были самые долгие. Лежит в памяти игры на этом же компьютере (ключ plavno): по нему видно, плавно ли было на самом деле. Паузу не считает
export class Box {
  constructor() { this.bins = new Uint32Array(100); this.last = 0; this.on = this.still = false; this.worst = []; }
  // on: идёт заезд. where(): [круг, место на круге 0…1]. dt: сколько прошло для игры, на паузе 0. Когда заезд кончился, один раз вернёт итог, до этого null
  frame(on, where, dt = 1) {
    const now = performance.now(), ms = now - this.last, fresh = on && !this.on, over = !on && this.on, idle = !dt || this.still || ms > 1500; this.still = !dt; this.last = now; this.on = on; if (fresh) { this.bins.fill(0); this.worst = []; this.from = now; return null; }
    if (on) {
      if (idle) { this.from += ms; return null; } this.bins[Math.min(99, Math.round(ms))]++;
      if (ms > 28 && (this.worst.length < 10 || ms > this.worst.at(-1).ms)) { const [lap, at] = where(); this.worst.push({ ms: Math.round(ms), sec: Math.round((now - this.from) / 100) / 10, lap, at: Math.round(at * 1000) / 1000 }); this.worst.sort((a, b) => b.ms - a.ms); this.worst.length = Math.min(10, this.worst.length); }
      return null;
    }
    if (!over) return null; const all = this.bins.reduce((a, b) => a + b, 0), to = part => { let sum = 0; for (let i = 0; i < 100; i++) if ((sum += this.bins[i]) >= all * part) return i; return 99; }, more = from => this.bins.slice(from).reduce((a, b) => a + b, 0);
    return all < 120 ? null : { frames: all, mid: to(.5), p90: to(.9), p99: to(.99), over12: more(13), over20: more(20), over28: more(28), over50: more(50), worst: this.worst };
  }
}
