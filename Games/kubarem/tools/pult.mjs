// Настоящий «Пульт», настоящие страницы телефонов и настоящие касания, всё невидимое. Обвязка для проверок.
//   import { open } from './pult.mjs';
//   const p = await open({ phones: 2, hooks: 'window.__k = () => race.heroes[0];' });
//   await p.play(); await p.hand(0).run(0, 1); await p.hand(0).jump(); console.log(await p.game(() => window.__k())); await p.shot('бег'); await p.close();
// Запуск из корня проекта: node Games/kubarem/tools/real.mjs
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { createPult } from '../../../server/app.js'; import { launch } from '../../../tools/lib/chrome.js';
const ROOT = path.join(import.meta.dirname, '../../..'), wait = ms => new Promise(r => setTimeout(r, ms));

/**
 * game: папка в Games. phones: сколько телефонов, 0 это клавиатура. tv: размер экрана. phone: размер телефона, [844, 390] лежит боком, [390, 844] поворот экрана выключен.
 * hooks: код, который допишется в конец main.js копии игры: так проверка видит внутренности, а в самой игре лазейки нет.
 * quick: без правил и отсчёта. shots: куда снимки. quiet: не печатать ошибки сразу, они остаются в p.errors.
 */
export async function open({ game = 'kubarem', phones = 1, tv: [W, H] = [1920, 1080], scale = 1, phone = [844, 390], hooks = '', quick = false, shots = path.join(ROOT, '.data/check', `${game}-real`), quiet = false, args = [] } = {}) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'pult-check-stol-')), games = path.join(data, 'games'), copy = path.join(games, game), errors = [];
  fs.cpSync(path.join(ROOT, 'Games', game), copy, { recursive: true }); if (hooks) fs.appendFileSync(path.join(copy, 'public/main.js'), `\n${hooks}\n`);
  const say = (who, text) => { errors.push(`${who}: ${text}`); if (!quiet) console.log(`!! ${who}: ${text}`); };
  const chrome = await launch({ args }), pult = await createPult({ port: 0, dataDir: path.join(data, 'data'), gamesDir: games, dev: true, log: l => say('лаунчер', l) }), base = `http://localhost:${pult.port}`;
  const watch = (page, who) => { page.onlog = l => { if (l.level === 'error' && !/favicon|GPU stall/.test(l.text)) say(who, l.text.slice(0, 400)); }; return page; };
  const hands = [];
  for (let i = 0; i < phones; i++) hands.push(new Hand(watch(await chrome.page(`${base}/p?dev=${i + 1}`, { width: phone[0], height: phone[1], scale: 1, mobile: true }), `телефон ${i + 1}`)));
  const tv = watch(await chrome.page('', { width: W, height: H, scale }), 'телевизор');
  await tv.goto(`${base}/tv?play=${game}&phones=${phones}${quick ? '&quick' : ''}`);
  const phase = () => tv.eval(() => window.tv?.match?.phase ?? null).catch(() => null);
  const self = {
    tv, hands, errors, base, phase, wait, hand: i => hands[i],
    // Доводит до самой игры: правила закрывает сам
    async play(ms = 60e3) {
      const end = Date.now() + ms; for (;;) { const now = await phase(); if (now === 'playing') break; if (['rules', 'prepare'].includes(now)) await tv.eval(() => { window.tv.shell.command('ok'); }); if (Date.now() > end) throw new Error(`Игра не началась, сейчас ${now}: ${await tv.eval(() => document.getElementById('layers').innerText.slice(0, 200)).catch(() => '')}`); await wait(150); }
      for (const h of hands) await h.find();
    },
    // Код внутри страницы игры на телевизоре
    game: (fn, ...a) => tv.game(fn, ...a),
    speed: n => tv.eval(speed => { window.tv.host.post('speed', { speed }); }, n), // время игры быстрее, для длинных прогонов
    pause: () => tv.eval(() => { window.tv.match.pause(null); }), resume: () => tv.eval(() => { window.tv.shell.command('back'); }),
    shot: name => tv.shot(path.join(shots, `${name}.png`)), phoneShot: (i, name) => hands[i].page.shot(path.join(shots, `${name}.png`)),
    async until(fn, what, ms = 8000, ...a) { const end = Date.now() + ms; for (;;) { const v = await tv.game(fn, ...a).catch(() => null); if (v) return v; if (Date.now() > end) throw new Error(`Не дождались: ${what}`); await wait(25); } },
    // Кадры: сколько мс между ними. Невидимый Chrome рисует без видеокарты экрана, поэтому сравнивайте только свои замеры между собой
    frames: (ms = 3000) => tv.game(ms => new Promise(done => { const t = []; let last = performance.now(); const end = last + ms, step = now => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(step); else { t.sort((a, b) => a - b); done({ кадров: t.length, медиана: +t[t.length >> 1].toFixed(1), худшие5: +t[Math.floor(t.length * .95)].toFixed(1), самый: +t.at(-1).toFixed(1) }); } }; requestAnimationFrame(step); }), ms),
    async close() { await chrome.close().catch(() => {}); await pult.close(); fs.rmSync(data, { recursive: true, force: true }); },
  };
  return self;
}

// Две руки на одном телефоне. Координаты поля всегда как у телефона, который держат боком: x вдоль длинной стороны, y вниз.
class Hand {
  l = null; r = null; #ids = { l: 0, r: 1 }; #next = 2;
  constructor(page) { this.page = page; }
  async find() { // где на экране рамка с нашей страницей и повёрнута ли она
    const b = await this.page.eval(() => { const r = document.querySelector('.page iframe')?.getBoundingClientRect() ?? document.querySelector('.view')?.getBoundingClientRect(); return r && [r.x, r.y, r.width, r.height]; }); if (!b) return;
    [this.bx, this.by, this.bw, this.bh] = b; this.turned = this.bh > this.bw; this.W = this.turned ? this.bh : this.bw; this.H = this.turned ? this.bw : this.bh; this.home = [this.W * .2, this.H * .62]; this.thumb = [this.W * .8, this.H * .6];
  }
  #spot([x, y], id) { return { x: this.turned ? this.bx + this.bw - y : this.bx + x, y: this.turned ? this.by + x : this.by + y, id }; }
  #touch(type, touchPoints) { return this.page.send('Input.dispatchTouchEvent', { type, touchPoints }); }
  // l, r: где палец [x, y] или null, если поднят
  async set(l, r) {
    const ids = this.#ids, gone = [this.l && !l && this.#spot(this.l, ids.l), this.r && !r && this.#spot(this.r, ids.r)].filter(Boolean);
    if (l && !this.l) ids.l = this.#next++ % 10; if (r && !this.r) { ids.r = this.#next++ % 10; if (ids.r === ids.l) ids.r = this.#next++ % 10; }
    const fresh = l && !this.l || r && !this.r; this.l = l; this.r = r;
    for (const q of gone) await this.#touch('touchEnd', [q]);
    const list = [l && this.#spot(l, ids.l), r && this.#spot(r, ids.r)].filter(Boolean); if (list.length && (fresh || !gone.length)) await this.#touch(fresh ? 'touchStart' : 'touchMove', list);
  }
  // Стик: x вправо, up от зрителя, длина до 1. reach: на сколько px уводим палец
  async run(x, up, reach = 60) { if (!this.l) await this.set(this.home, this.r); await this.set([this.home[0] + x * reach / 2, this.home[1] - up * reach / 2], this.r); await this.set([this.home[0] + x * reach, this.home[1] - up * reach], this.r); }
  async stop() { if (this.l) await this.set(null, this.r); }
  async jump(ms = 60) { await this.set(this.l, this.thumb); await wait(ms); await this.set(this.l, null); }
  async off() { if (this.l || this.r) await this.set(null, null); }
}
