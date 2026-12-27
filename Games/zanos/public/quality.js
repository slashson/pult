// Качество картинки подстраивается под машину само: кадры не успевают, рисуем проще. Скорость игры от этого не меняется.
// Ступени, от 0 до 3, описаны в post.js.
const TOP = 3, WINDOW = 24, SLOW = 1 / 46;      // меряем по столько кадров подряд; дольше этого кадр длиться не должен
const SCREEN = [1 / 30, 1 / 25, 1 / 24];        // столько длится кадр на экранах, которые и сами чаще не умеют
const same = (a, b) => Math.abs(a - b) < .0015, step = (n, low = 0) => Number.isInteger(n) ? Math.max(low, Math.min(TOP, n)) : low;

export class Quality {
  #sum = 0; #frames = 0; #slow = 0; #rest = 0; #steady = false; #seen = [];
  // memory: чем кончилось в прошлый раз. good: ступень, на которой прошёл целый заезд, failed: сколько раз ступень не вытянула,
  // screen: сколько длится кадр на медленном экране. save: куда запомнить
  constructor(memory, save) {
    const { level = TOP, good = -1, failed = [], screen = 0 } = memory ?? {};
    this.save = () => save?.(this.memory); this.level = step(level); this.good = step(good, -1); this.screen = Number(screen) || 0;
    this.failed = Array.from({ length: TOP + 1 }, (_, i) => Math.min(1, failed?.[i] || 0));
  }
  get memory() { return { level: this.level, good: this.good, failed: this.failed, screen: this.screen }; }

  frame(dt) {
    if (!dt) return; if (this.#rest > 0) { this.#rest--; return; }
    this.#sum += dt; if (++this.#frames < WINDOW) return;
    const mean = this.#sum / this.#frames, proven = this.level <= this.good; this.#sum = this.#frames = 0;
    if (mean < this.screen * .8) this.screen = 0; // подключили экран побыстрее
    if (mean < Math.max(SLOW, this.screen * 1.1)) { this.#slow = 0; return; }
    if (++this.#slow < (proven ? 3 : mean < .04 ? 2 : 1)) return; // проверенной ступени прощаем короткую заминку
    this.#slow = 0; this.#seen[this.level] = mean;
    if (this.level) {
      this.failed[this.level]++; this.#steady = false; this.#rest = 16; if (proven) this.good = this.level - 1;
      this.level = Math.max(0, this.level - (mean > .045 && !proven ? 2 : 1)); return this.save();
    }
    // Проще некуда, а кадр ни на одной ступени не стал короче: столько показывает сам экран, и лучшее из этого ничего не стоит
    const screen = SCREEN.find(t => same(t, mean)), kept = this.#seen.findLastIndex(t => t && same(t, mean));
    if (screen && kept > 0) { this.screen = screen; this.level = this.good = kept; this.failed.fill(0); this.#rest = 16; this.save(); }
  }
  // Новый заезд, на экране темно: пробуем на ступень лучше, прошлая заминка могла быть случайной. Не вытянет дважды, до конца партии не пробуем.
  next() {
    if (this.#steady) { this.good = this.level; this.failed[this.level] = 0; } this.#steady = true;
    if (this.level < TOP && this.failed[this.level + 1] < 2) { this.level++; this.#rest = 24; } this.save();
  }
}
