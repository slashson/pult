// Маленький пульт к невидимому Chrome: открыть страницу, выполнить код, снять экран. Нужен только проверке и тестам.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { findChrome, FLAGS } from '../../server/browser.js';

// Ждём, но не дольше ms. Таймер не держит процесс, когда всё уже закончено.
const within = (ms, work, why) => Promise.race([work, new Promise((done, fail) => setTimeout(() => why ? fail(new Error(why)) : done(), ms).unref())]);

// Проверку могли оборвать на середине. Папки, которым больше трёх часов, уже ничьи.
function sweep() {
  const dir = os.tmpdir();
  for (const name of fs.readdirSync(dir)) if (/^pult-(check|test|unit)-/.test(name)) try { if (Date.now() - fs.statSync(path.join(dir, name)).mtimeMs > 3 * 3600e3) fs.rmSync(path.join(dir, name), { recursive: true, force: true }); } catch { /* чужая */ }
}

export async function launch({ args = [] } = {}) {
  const chrome = findChrome();
  if (!chrome) throw new Error('Не нашёлся Google Chrome. Путь можно указать так: PULT_BROWSER=/путь/к/chrome');
  sweep();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-check-'));
  // Команды идут по трубе, а не через порт: оборвалась проверка, оборвалась и труба, и Chrome закрывается сам
  const child = spawn(chrome, ['--headless=new', '--remote-debugging-pipe', `--user-data-dir=${profile}`, ...FLAGS, '--mute-audio', '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--hide-scrollbars', ...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'], detached: true });
  const kill = () => { try { process.kill(-child.pid, 'SIGKILL'); } catch { child.kill('SIGKILL'); } }; // всю группу: зависшая вкладка переживает сам Chrome
  const [, , errors, input, output] = child.stdio, calls = new Map(), sessions = new Map();
  let id = 0, said = '', parts = [], gone = null;
  const fail = why => { gone ??= why; for (const c of calls.values()) c.reject(new Error(gone)); calls.clear(); };
  errors.on('data', d => { said = (said + d).slice(-500); });
  input.on('error', () => {});
  child.on('error', e => fail(`Chrome не запустился: ${e.message}`)).on('exit', () => fail(`Chrome закрылся. ${said}`));
  const got = m => {
    if (!m.id) return sessions.get(m.sessionId)?.(m.method, m.params);
    const c = calls.get(m.id); calls.delete(m.id);
    if (m.error) c?.reject(new Error(`${c.method}: ${m.error.message}`)); else c?.resolve(m.result);
  };
  output.on('data', d => { // сообщения разделены нулевым байтом, большие приходят кусками
    for (let end; (end = d.indexOf(0)) >= 0; d = d.subarray(end + 1)) { parts.push(d.subarray(0, end)); const m = JSON.parse(Buffer.concat(parts)); parts = []; got(m); }
    if (d.length) parts.push(d);
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    if (gone) return reject(new Error(gone));
    calls.set(++id, { resolve, reject, method }); input.write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  });
  const slow = setTimeout(() => fail('Chrome не ответил за 20 секунд'), 20e3);
  try { await send('Browser.getVersion'); } catch (e) { kill(); throw e; } finally { clearTimeout(slow); }

  return {
    send, pid: child.pid, version: async () => (await send('Browser.getVersion')).product,
    async page(address, options) { return new Page(send, sessions, options).open(address); },
    async close() {
      const left = new Promise(r => { if (gone) r(); else child.once('exit', r); });
      send('Browser.close').catch(() => {}); await within(3000, left); kill();
      for (const s of child.stdio) s?.destroy();
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}

class Page {
  frames = new Map(); // адрес игры живёт в своём процессе, и у Chrome это отдельная цель
  logs = []; onlog = () => {}; onrequest = () => {};
  constructor(send, sessions, { width = 1920, height = 1080, scale = 1, mobile = false, context = true, agent, tilt } = {}) { Object.assign(this, { root: send, sessions, size: { width, height, deviceScaleFactor: scale, mobile }, mobile, context, agent, tilt }); }

  async open(address) {
    if (this.context) this.contextId = (await this.root('Target.createBrowserContext')).browserContextId;
    const { targetId } = await this.root('Target.createTarget', { url: 'about:blank', browserContextId: this.contextId });
    this.target = targetId;
    this.session = (await this.root('Target.attachToTarget', { targetId, flatten: true })).sessionId;
    await this.#listen(this.session, 'page');
    await this.send('Emulation.setDeviceMetricsOverride', this.size);
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (this.mobile) await this.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    if (this.agent) await this.send('Emulation.setUserAgentOverride', { userAgent: this.agent });
    if (this.contextId) await this.root('Browser.grantPermissions', { browserContextId: this.contextId, permissions: ['audioCapture', 'sensors', 'wakeLockScreen'] }).catch(() => {});
    if (this.tilt) await this.lean(this.tilt); // датчик наклона подставляют до загрузки страницы
    if (address) await this.goto(address);
    return this;
  }

  async #listen(session, name) {
    const send = (method, params) => this.root(method, params, session);
    this.sessions.set(session, (method, p) => {
      if (method === 'Runtime.consoleAPICalled') this.#log(p.type, p.args.map(a => a.value ?? a.description ?? a.type).join(' '), name);
      if (method === 'Runtime.exceptionThrown') this.#log('error', p.exceptionDetails.exception?.description ?? p.exceptionDetails.text, name);
      if (method === 'Log.entryAdded') this.#log(p.entry.level, `${p.entry.text} ${p.entry.url ?? ''}`, name);
      if (method === 'Network.requestWillBeSent') this.onrequest(p.request.url, name);
      if (method === 'Page.loadEventFired' && name === 'page') this.loaded?.();
      if (method === 'Target.attachedToTarget') { this.frames.set(p.sessionId, p.targetInfo); this.#listen(p.sessionId, p.targetInfo.url || 'frame'); }
      if (method === 'Target.detachedFromTarget') { this.frames.delete(p.sessionId); this.sessions.delete(p.sessionId); }
    });
    await Promise.all([send('Page.enable'), send('Runtime.enable'), send('Log.enable'), send('Network.enable'), send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true })].map(p => p.catch(() => {})));
    await send('Runtime.runIfWaitingForDebugger').catch(() => {});
  }
  #log(level, text, from) { const line = { level, text, from }; this.logs.push(line); this.onlog(line); }

  send(method, params) { return this.root(method, params, this.session); }
  async goto(address) { const done = new Promise(r => { this.loaded = r; }); await this.send('Page.navigate', { url: address }); await within(15e3, done); }
  async reload() { const done = new Promise(r => { this.loaded = r; }); await this.send('Page.reload'); await done; }

  async #run(session, fn, args) {
    const expression = typeof fn === 'function' ? `(${fn})(...${JSON.stringify(args)})` : fn;
    const { result, exceptionDetails: bad } = await this.root('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, session);
    if (bad) throw new Error(bad.exception?.description ?? bad.text);
    return result.value;
  }
  eval(fn, ...args) { return this.#run(this.session, fn, args); }
  // Код внутри игры. Зависшая игра не ответит никогда, поэтому ждём недолго.
  patience = 6000;
  async game(fn, ...args) { const session = [...this.frames.keys()].at(-1); if (!session) throw new Error('Игра не открыта'); return within(this.patience, this.#run(session, fn, args), `игра не ответила за ${this.patience / 1000} с, похоже, она зависла`); }

  async until(fn, what, ms = 8000, ...args) {
    const end = Date.now() + ms;
    for (;;) {
      const v = await this.eval(fn, ...args).catch(() => null);
      if (v) return v;
      if (Date.now() > end) throw new Error(`Не дождались: ${what ?? fn}`);
      await new Promise(r => setTimeout(r, 50));
    }
  }
  async shot(file, clip) {
    const { data } = await within(15e3, this.send('Page.captureScreenshot', { format: 'png', ...(clip && { clip: { scale: 1, ...clip } }) }), 'снимок не получился: страница не ответила');
    fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, Buffer.from(data, 'base64'));
    return file;
  }
  async key(code, { key = code, hold = 0 } = {}) {
    const m = { code, key, windowsVirtualKeyCode: { Enter: 13, Escape: 27, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Space: 32, Backspace: 8 }[code] ?? 0, ...(code === 'Space' && { key: ' ' }) };
    await this.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...m });
    if (hold) await new Promise(r => setTimeout(r, hold));
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...m });
  }
  async mouse(type, x, y, button = 'left') { await this.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : button, clickCount: type === 'mouseMoved' ? 0 : 1 }); }
  async click(x, y) { await this.mouse('mouseMoved', x, y); await this.mouse('mousePressed', x, y); await this.mouse('mouseReleased', x, y); }
  lean([alpha, beta, gamma]) { return this.send('DeviceOrientation.setDeviceOrientationOverride', { alpha, beta, gamma }); }
  touch(type, points) { return this.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) }); }
  async tap(selector) {
    const at = await this.eval(s => { const r = document.querySelector(s)?.getBoundingClientRect(); return r && [r.x + r.width / 2, r.y + r.height / 2]; }, selector);
    if (!at) throw new Error(`Нет элемента ${selector}`);
    if (!this.mobile) return this.click(...at);
    await this.touch('touchStart', [at]); await new Promise(r => setTimeout(r, 40)); await this.touch('touchEnd', []);
  }
  async close() { await this.root('Target.closeTarget', { targetId: this.target }).catch(() => {}); if (this.contextId) await this.root('Target.disposeBrowserContext', { browserContextId: this.contextId }).catch(() => {}); }
}
