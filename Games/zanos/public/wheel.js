// Руль: что пришло с телефона, превращаем в спокойный поворот от −1 до 1.
const DEAD = .07, FULL = .92; // держать телефон ровно до градуса никто не умеет; полный поворот чуть раньше упора

export const shape = x => { const a = Math.min(1, Math.max(0, (Math.abs(x) - DEAD) / (FULL - DEAD))); return Math.sign(x) * a * (.55 + .45 * a); };

// Повернул телефон больше чем на 60° и держит: «Пульт» решает, что его перехватили, и руль прыгает из упора в другую сторону.
// Прыжок узнаём по первому же шагу: из долгого упора сразу дальше половины. Рука так не умеет, она сначала разгоняется.
// Узнали: держим прежний поворот, пока не станет ясно, где телефон на самом деле.
export class Wheel {
  #last = 0; #out = 0; #full = 0; #dir = 0; #over = 0; #jump = 0; #held = 0; #back = 0; #level = 0;
  read(x, dt) {
    const step = Math.abs(x - this.#last); this.#last = x; if (this.#over) return this.#keep(x, dt, step);
    if (Math.abs(x) > .985) { this.#full = Math.sign(x) === this.#dir ? this.#full + dt : 0; this.#dir = Math.sign(x); }
    else if (this.#full > .33 && step > .58) {
      this.#over = this.#dir; this.#jump = step; this.#held = this.#back = this.#level = 0; return this.#keep(x, dt, 0);
    } else this.#full = 0;
    return this.#out = shape(x);
  }
  #keep(x, dt, step) {
    const hand = this.#jump && step > this.#jump * .55, // следующий шаг почти такой же: связь запнулась, а рука летит в другую сторону сама
      home = x * this.#over < -.985;                    // телефон возвращается: точного угла не знаем, но это уже почти ровно
    if (step) this.#jump = 0; this.#held += dt; if (home) this.#back += dt;
    this.#level = Math.abs(x) < .1 ? this.#level + dt : 0; // держат ровно и спокойно
    if (hand || this.#back && !home || this.#back > .5 || this.#level > .15 || this.#held > 2.6) { this.#over = this.#full = 0; return this.#out = shape(x); }
    return this.#out += ((home ? 0 : this.#over) - this.#out) * (1 - Math.exp(-dt / .06));
  }
  reset() { this.#last = this.#out = this.#full = this.#over = 0; }
}
