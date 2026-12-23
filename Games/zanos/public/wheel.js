// Руль: что пришло с телефона, превращаем в спокойный поворот от −1 до 1.
const DEAD = .07, FULL = .92; // держать телефон ровно до градуса никто не умеет; полный поворот чуть раньше упора

export const shape = x => { const a = Math.min(1, Math.max(0, (Math.abs(x) - DEAD) / (FULL - DEAD))); return Math.sign(x) * a * (.55 + .45 * a); };

// Повернул телефон больше чем на 60° и держит: «Пульт» решает, что его перехватили, и руль прыгает из упора в другую сторону.
// Прыжок узнаём по рисунку: из долгого упора сразу далеко, а следующий шаг вдвое короче. Рука так не умеет: она сначала разгоняется.
// Узнали: держим прежний поворот, пока телефон не вернётся. Не уверены: верим телефону.
export class Wheel {
  #last = 0; #step = 0; #out = 0; #full = 0; #left = 9; #dir = 0; #over = 0; #held = 0; #back = 0;
  read(x, dt) {
    const step = Math.abs(x - this.#last), before = this.#step; this.#last = x; if (step) this.#step = step;
    if (this.#over) return this.#keep(x, dt);
    if (Math.abs(x) > .985) { this.#full = Math.sign(x) === this.#dir ? this.#full + dt : 0; this.#dir = Math.sign(x); this.#left = 0; }
    else {
      this.#left += dt; // сколько прошло, как вышли из упора
      if (this.#full > .33 && this.#left < .075 && x * this.#dir < -.12 && step && before > .33 && step < before * .55) {
        this.#over = this.#dir; this.#held = this.#back = 0; return this.#keep(x, dt);
      }
      if (this.#left > .075) this.#full = 0;
    }
    return this.#out = shape(x);
  }
  #keep(x, dt) {
    const home = x * this.#over < -.985; // телефон возвращается: точного угла не знаем, но это уже почти ровно
    this.#held += dt; if (home) this.#back += dt;
    if (this.#back && !home || this.#back > .65 || this.#held > 2.6) { this.#over = this.#full = 0; return this.#out = shape(x); }
    return this.#out += ((home ? 0 : this.#over) - this.#out) * (1 - Math.exp(-dt / .06));
  }
  reset() { this.#last = this.#step = this.#out = this.#full = this.#over = 0; }
}
