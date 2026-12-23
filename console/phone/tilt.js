// Наклон телефона. wheel: руль, считается от силы тяжести и не уплывает. aim: луч, считается от позы, в которой начали.
const { sin, cos, atan2, asin, abs, PI } = Math, RAD = PI / 180;
const unit = v => Math.max(-1, Math.min(1, v)), wrap = a => ((a + 540) % 360) - 180;
const mul = (a, b) => a.map((_, i) => a.map((_, j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]));
const dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const WHEEL = 35 * RAD, AIM_X = .42, AIM_Y = .3; // углы, на которых выходит полный ход
const SIDES = [0, 90, -90];                      // телефон стоит, лежит на правом боку, лежит на левом

// Поворот телефона из углов браузера: столбцы это оси телефона, третья строка показывает, где для него верх
export function poseOf({ alpha, beta, gamma }) {
  const a = (alpha ?? 0) * RAD, b = beta * RAD, g = gamma * RAD;
  return mul(mul([[cos(a), -sin(a), 0], [sin(a), cos(a), 0], [0, 0, 1]], [[1, 0, 0], [0, cos(b), -sin(b)], [0, sin(b), cos(b)]]), [[cos(g), 0, sin(g)], [0, 1, 0], [-sin(g), 0, cos(g)]]);
}

// Руль. Телефон можно держать и стоя, и боком: за ноль берём ближайшее ровное положение, даже если сама страница не повернулась.
export class Wheel {
  side = null; #since = 0;
  read([, , up], now) {
    const roll = atan2(-up[0], up[1]) / RAD, near = SIDES.reduce((a, b) => abs(wrap(roll - a)) < abs(wrap(roll - b)) ? a : b);
    const flat = abs(up[2]) > .9; // лежит на столе: где у него верх, не понять
    if (this.side === null) this.side = flat ? 0 : near;
    // Так круто не рулят: человек перехватил телефон
    if (flat || abs(wrap(roll - this.side)) < 60) this.#since = 0; else if (!this.#since) this.#since = now; else if (now - this.#since > 350) { this.side = near; this.#since = 0; }
    const a = this.side * RAD, right = [cos(a), sin(a), 0];
    return unit(-asin(unit(dot(up, right))) / WHEEL);
  }
}

// Луч идёт и за поворотом телефона, и за завалом на бок: люди наклоняют по-разному. В полулежачем телефоне эти движения
// частично гасят друг друга, поэтому поворот весит вдвое больше, а у стоячего телефона (выше 60°) завал меняет знак.
export function aim(pose, ref, angle) {
  const s = angle * RAD, up = [sin(s), cos(s), 0], right = [cos(s), -sin(s), 0]; // верх и право экрана в осях телефона
  const rel = mul(ref[0].map((_, j) => ref.map(r => r[j])), pose), to = v => rel.map(r => dot(r, v)), nose = to(up), face = to([0, 0, 1]);
  const roll = unit((60 - asin(unit(dot(ref[2], up))) / RAD) / 15);
  return [unit((2 * atan2(dot(nose, right), dot(nose, up)) + roll * atan2(dot(face, right), face[2])) / AIM_X), unit(-asin(unit(nose[2])) / AIM_Y)];
}

export class Tilt {
  state = 'idle';   // idle: ещё не спрашивали, wait: ждём датчик, on: работает, off: нет датчика или отказ
  onchange = () => {};
  onturn = () => {}; // на сколько градусов повернуть картинку, чтобы она стояла ровно для человека
  #wheel = null; #ref = null; #out = [0, 0]; #send = null; #mode = 'wheel'; #turn = 0;

  // Без HTTPS браузер датчик не отдаёт, на iPhone нужно ещё и разрешение
  static get blocked() { return !isSecureContext || !window.DeviceOrientationEvent; }
  static get asks() { return typeof window.DeviceOrientationEvent?.requestPermission === 'function'; }

  // Вызывать прямо в обработчике касания: иначе iPhone откажет. quiet: включить, если разрешение не нужно или уже есть, а вопросов не задавать.
  async ask(quiet = false) {
    if (this.state === 'on') return true;
    if (Tilt.blocked) return this.#set('off');
    if (Tilt.asks) {
      let answer = 'denied';
      try { answer = await DeviceOrientationEvent.requestPermission(); } catch { /* отказ или вопрос без касания */ }
      if (answer !== 'granted') return this.#set(quiet ? 'idle' : 'off');
    }
    this.#set('wait');
    addEventListener('deviceorientation', this.#read);
    for (let i = 0; i < 15 && this.state === 'wait'; i++) await new Promise(r => setTimeout(r, 100));
    if (this.state === 'wait') { removeEventListener('deviceorientation', this.#read); return this.#set('off'); }
    return true;
  }

  start(mode, send) { this.#mode = mode; this.#send = send; this.center(); }
  stop() { this.#send = null; this.#turned(0); }
  center() { this.#ref = null; this.#wheel = new Wheel(); this.#out = [0, 0]; }

  #set(state) { this.state = state; this.onchange(); return state === 'on'; }
  #turned(angle) { if (angle !== this.#turn) { this.#turn = angle; this.onturn(angle); } }

  #read = e => {
    if (e.beta === null) return;
    if (this.state !== 'on') this.#set('on');
    if (!this.#send) return;
    const pose = poseOf(e), angle = screen.orientation?.angle ?? window.orientation ?? 0;
    let next;
    if (this.#mode === 'wheel') { next = [this.#wheel.read(pose, performance.now()), 0]; this.#turned(wrap(-angle - this.#wheel.side)); }
    else next = aim(pose, this.#ref ??= pose, angle);
    this.#out = next.map((v, i) => this.#out[i] + (v - this.#out[i]) * .6);
    this.#send(...this.#out);
  };
}
