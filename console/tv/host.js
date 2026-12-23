// Игра в iframe: загрузка, пауза, проверка, что она жива. Правил самой игры лаунчер не знает.
const READY = 20e3, HUNG = 5e3, MUTE = 4e3;
const ALLOW = "autoplay; gamepad; screen-wake-lock; accelerometer; gyroscope; magnetometer; keyboard-map; focus-without-user-activation 'none'; media-playback-while-not-visible 'none'";

// У игры свой адрес: zanos.localhost. Для браузера это другой сайт, поэтому игра живёт в своём процессе и не подвесит лаунчер.
// Если браузер таких имён не понимает, выручает пара localhost и 127.0.0.1. С другого компьютера второго имени нет, там адрес общий.
const { protocol, hostname, port } = location, tail = port ? `:${port}` : '', loopback = ['localhost', '127.0.0.1'].includes(hostname);
const at = name => `${protocol}//${name}${tail}`;
const named = loopback && fetch(`${at('pult.localhost')}/api/ping`, { mode: 'no-cors', signal: AbortSignal.timeout(2000) }).then(() => true, () => false);

export class Host {
  #box; #frame = null; #timer = null; #mute = null; #ping = null; #n = 0; #heard = 0; #asked = 0; #answered = 0; #hung = false; #runs = new Map(); #loads = 0;
  ready = false; time = 0; frames = 0; // сколько игра уже идёт и сколько кадров нарисовала
  // Что слушает партия: ready, finish, pause, countdown, pad, fx, store, error, warn, fail, hung, alive, broken, key, mouse
  on = {};

  constructor(box) {
    this.#box = box;
    addEventListener('message', e => {
      if (!this.#frame || e.source !== this.#frame.contentWindow || e.data?.pult !== 1) return;
      const { t } = e.data; clearTimeout(this.#mute);
      if (t === 'ready') { if (this.ready) return; this.ready = true; clearTimeout(this.#timer); this.#watch(); }
      if (t === 'finish') { this.time = e.data.time ?? this.time; this.#rest(); }
      if (t === 'pong') { this.#heard = e.data.n; this.time = e.data.time; this.frames = e.data.frames; this.#answered = Math.max(this.#answered, performance.now()); if (this.#hung) { this.#hung = false; this.on.alive?.(); } return; }
      this.on[t]?.(e.data);
    });
  }

  get open() { return !!this.#frame; }

  async load(game, init, again = false) {
    this.close();
    const turn = ++this.#loads, ok = await named;
    if (turn !== this.#loads) return;
    const run = this.#runs.get(game.id), name = game.id.replace(/^_/, '') + (run ? `-${run}` : '');
    const origin = !loopback ? location.origin : ok ? at(`${name}.localhost`) : at(hostname === 'localhost' ? '127.0.0.1' : 'localhost');
    const frame = this.#frame = document.createElement('iframe');
    frame.name = JSON.stringify({ pult: 1, ...init() }); // игра читает это сразу, без ожидания
    frame.allow = ALLOW; frame.dataset.game = game.id;
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-pointer-lock allow-forms');
    frame.src = `${origin}/games/${game.id}/`;
    this.#box.append(frame);
    this.#timer = setTimeout(() => { this.#hung = true; this.on.fail?.(); }, READY);
    // SDK отзывается сразу. Молчит: кадр попал в процесс игры, которая зависла в прошлый раз. Один раз пробуем с новым адресом.
    if (loopback && ok && !again) this.#mute = setTimeout(() => { this.#hung = true; this.load(game, init, true); }, MUTE);
  }

  post(t, m) { this.#frame?.contentWindow?.postMessage({ pult: 1, t, ...m }, '*'); }
  show(on) { this.#box.classList.toggle('on', on); }
  // Клавиатура нужна игре, пока идёт игра, и лаунчеру во всех остальных случаях
  focus(on) { if (on) this.#frame?.focus(); else { this.#frame?.blur(); window.focus(); } }
  wait(ms) { this.#answered = performance.now() + ms; this.#hung = false; }

  #watch() {
    this.#answered = performance.now();
    let before = performance.now();
    this.#ping = setInterval(() => {
      const now = performance.now(), slept = now - before > 3000 || document.hidden;
      before = now;
      if (slept) this.#answered = Math.max(this.#answered, now);
      if (this.#heard === this.#n) this.#asked = now;
      this.post('ping', { n: ++this.#n });
      if (!this.#hung && now - this.#answered > HUNG) { this.#hung = true; this.on.hung?.(); }
    }, 1000);
  }
  #rest() { clearInterval(this.#ping); this.#ping = null; }

  close() {
    clearTimeout(this.#timer); clearTimeout(this.#mute); this.#rest(); this.#loads++;
    // Зависшая игра ещё секунд десять держит свой адрес, поэтому в следующий раз берём новый. Молчит на последний вопрос: похоже, тоже зависла.
    if (this.#hung || this.ready && this.#heard < this.#n && performance.now() - this.#asked > 200) { const id = this.#frame.dataset.game; this.#runs.set(id, (this.#runs.get(id) ?? 1) + 1); }
    this.#frame?.remove(); this.#frame = null;
    this.ready = false; this.time = this.frames = 0; this.#hung = false; this.#heard = this.#n; this.show(false);
  }
}
