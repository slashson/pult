// Всё, чем управляют меню с компьютера: клавиатура, пульт от телевизора, геймпад, мышь. Телефоны приходят отдельно, через сервер.
const KEYS = {
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Select: 'ok',
  Escape: 'esc', Backspace: 'back', BrowserBack: 'back', GoBack: 'back', ContextMenu: 'menu', KeyM: 'menu',
};
const PAD = { 0: 'ok', 1: 'back', 8: 'menu', 9: 'menu', 12: 'up', 13: 'down', 14: 'left', 15: 'right' };
const REPEAT = new Set(['left', 'right', 'up', 'down']), DELAY = 420, EVERY = 110;

// Удержание стрелки: первый шаг сразу, дальше бег. Один на все источники.
export class Repeater {
  #timers = new Map();
  constructor(send) { this.send = send; }
  down(source, cmd) {
    this.up(source, cmd); this.send(cmd, source);
    if (!REPEAT.has(cmd)) return;
    const key = source + cmd, again = () => { this.#timers.set(key, setTimeout(again, EVERY)); this.send(cmd, source); };
    this.#timers.set(key, setTimeout(again, DELAY));
  }
  up(source, cmd) { clearTimeout(this.#timers.get(source + cmd)); this.#timers.delete(source + cmd); }
  clear(source = '') { for (const [key, t] of this.#timers) if (key.startsWith(source)) { clearTimeout(t); this.#timers.delete(key); } }
}

// used('keys'): последними нажимали клавиши. От этого зависят значки в подсказках. Мышь их не меняет.
export function listenComputer({ command, moved, used }) {
  const hold = new Repeater(cmd => command(cmd));
  const cmdOf = e => KEYS[e.code] ?? KEYS[e.key];
  addEventListener('keydown', e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const cmd = cmdOf(e);
    if (!cmd) return;
    e.preventDefault(); used('keys');
    if (!e.repeat) hold.down('key', cmd);
  });
  addEventListener('keyup', e => { const cmd = cmdOf(e); if (cmd) hold.up('key', cmd); });
  addEventListener('blur', () => hold.clear());
  let x = -1, y = -1; // Chrome шлёт mousemove и без движения, когда под курсором меняется вёрстка
  addEventListener('mousemove', e => { if (e.screenX === x && e.screenY === y) return; const first = x < 0; x = e.screenX; y = e.screenY; if (!first) moved(e); });

  const was = new Set();
  const poll = () => {
    const now = new Set();
    for (const pad of navigator.getGamepads?.() ?? []) {
      if (!pad?.connected) continue;
      for (const [i, cmd] of Object.entries(PAD)) if (pad.buttons[i]?.pressed) now.add(cmd);
      const [ax = 0, ay = 0] = pad.axes;
      if (Math.hypot(ax, ay) > .6) now.add(Math.abs(ax) > Math.abs(ay) ? (ax < 0 ? 'left' : 'right') : (ay < 0 ? 'up' : 'down'));
    }
    for (const cmd of now) if (!was.has(cmd)) { was.add(cmd); hold.down('pad', cmd); }
    for (const cmd of [...was]) if (!now.has(cmd)) { was.delete(cmd); hold.up('pad', cmd); }
  };
  let timer = null;
  const watch = () => { const any = [...navigator.getGamepads?.() ?? []].some(Boolean); if (any && !timer) timer = setInterval(poll, 16); else if (!any && timer) { clearInterval(timer); timer = null; hold.clear('pad'); was.clear(); } };
  addEventListener('gamepadconnected', watch); addEventListener('gamepaddisconnected', watch); watch();
  return { release: () => hold.clear() };
}
