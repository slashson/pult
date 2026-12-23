// Связь телефона с экраном. Нажатия идут напрямую, а если прямой связи нет или она молчит, то через сервер.
const BEAT = 50, IDLE = 700, SLOW = 500, DEAD = 5000, BIG = 12e3;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export class Link {
  joined = false;
  active = false; // открыт пульт игры: подаём голос чаще
  on = {};        // connect, disconnect, view, fx, tv, bye
  #socket; #s = 0; #q = 0; #n = 0; #events = []; #state = { v: 0, x: 0, y: 0, d: 0 }; #sentAt = 0; #slowAt = 0; #later = null;
  #pc = null; #dc = null; #k = null; #queue = Promise.resolve(); #probe = 0; #askedAt = -1e9; #tries = 0; #hiddenAt = 0; #id = null;

  constructor() {
    // Самоподписанному сертификату iPhone верит для страниц, но не для веб-сокетов, поэтому по HTTPS он опрашивает сервер
    const transports = ios && location.protocol === 'https:' ? ['polling'] : ['polling', 'websocket'];
    const s = this.#socket = io({ path: '/io', transports, auth: { role: 'phone' }, reconnectionDelay: 300, reconnectionDelayMax: 2000, timeout: 5000, autoConnect: false });
    s.on('connect', () => this.on.connect?.());
    s.on('disconnect', why => { this.joined = false; this.on.disconnect?.(why); });
    s.on('ack', n => this.#acked(n));
    s.on('rtc', m => this.#signal(m));
    s.on('tv', on => { if (on) { this.#closeDirect(); this.#tries = 0; this.#askedAt = -1e9; this.send({}); } }); // экран открыли или обновили: прямую связь просим сразу
    for (const name of ['view', 'fx', 'tv', 'bye']) s.on(name, m => this.on[name]?.(m));
    setInterval(() => this.#tick(), BEAT);
    const hidden = () => document.hidden ? this.#hide() : this.#show();
    document.addEventListener('visibilitychange', hidden);
    addEventListener('pagehide', () => this.#hide()); addEventListener('pageshow', e => { if (e.persisted) this.#show(); });
    addEventListener('online', () => { if (!s.connected) s.disconnect().connect(); });
  }

  get connected() { return this.#socket.connected; }
  get direct() { return this.#dc?.readyState === 'open'; }
  connect() { this.#socket.connect(); }
  disconnect() { this.joined = false; this.#closeDirect(); this.#socket.disconnect(); }
  reconnect() { this.#socket.disconnect().connect(); }
  ask(name, ...a) { return this.#socket.timeout(6000).emitWithAck(name, ...a); }
  emit(name, ...a) { this.#socket.emit(name, ...a); }

  // Ответ применяем сразу, а не через промис: событие, пришедшее следом за ним, новее и должно примениться позже
  join(who, apply) {
    return new Promise((done, fail) => this.#socket.timeout(6000).emit('join', { ...who, s: this.#s }, (e, r) => {
      if (e) return fail(e);
      if (!r.error) {
        if (r.me.id !== this.#id) { this.#id = r.me.id; this.#closeDirect(); } // место другое: прежний прямой канал принадлежит старому
        // Новая страница или место другого телефона: счёт нажатий с начала, неподтверждённые едут заново
        if (r.s !== this.#s) { this.#s = r.s; this.#q = 0; this.#events = this.#events.map((e, i) => [i + 1, ...e.slice(1)]); this.#n = this.#events.length; }
        this.joined = true; this.#tries = 0; this.#askedAt = -1e9; if (this.#hiddenAt) this.#socket.emit('away', true); this.send({});
      }
      apply(r); done(r);
    }));
  }
  forget() { this.#s = 0; this.#events = []; this.#closeDirect(); }

  /* ---------- пакеты: { s, q, n, v, x, y, d, e } ---------- */
  // Стрелки, «Пауза» и ответы лаунчеру едут той же очередью, что и нажатия игры: обрыв связи их не теряет.
  // Только новые нажатия стрелок без связи не копим, иначе потом меню пролистнётся само.
  act(type, m) { if (type !== 'key' || !m.d || this.joined || this.direct) this.event(0, 'up', { t: type, ...m }); }
  event(v, type, ...args) { this.#events.push([++this.#n, v, type, ...args]); if (this.#events.length > 200) this.#events.shift(); this.send(); }
  state(v, x = 0, y = 0, d = false) {
    this.#state = { v, x: +x.toFixed(3), y: +y.toFixed(3), d: d ? 1 : 0 };
    const wait = this.#sentAt + (this.direct ? 14 : 30) - performance.now();
    if (wait <= 0) this.send(); else this.#later ??= setTimeout(() => this.send(), wait);
  }

  send(extra) {
    clearTimeout(this.#later); this.#later = null;
    if (!this.#s) return;
    const now = this.#sentAt = performance.now(), e = this.#events, packet = { s: this.#s, q: ++this.#q, n: this.#n, ...this.#state, ...(e.length && { e }), ...(this.#hiddenAt && { a: 1 }), ...extra }; // спрятанный телефон не должен выглядеть вернувшимся
    const json = this.direct ? JSON.stringify(packet) : '', small = json && json.length < BIG;
    if (small) { try { this.#dc.send(json); this.#probe ||= now; } catch { /* канал закрывается */ } }
    if (small && !extra && !(this.#probe && now - this.#probe > SLOW)) return;
    if (!this.joined) return;
    if (!e.length && !extra) return this.#socket.volatile.emit('mv', packet);
    if (!extra && e.at(-1)[0] === this.#lastSure && now - this.#slowAt < 250) return this.#socket.volatile.emit('mv', { ...packet, e: undefined }); // эти нажатия уже в пути
    this.#lastSure = e.at(-1)?.[0]; this.#slowAt = now; this.#socket.emit('in', packet);
  }
  #lastSure = 0;
  #acked(n) { while (this.#events.length && this.#events[0][0] <= n) this.#events.shift(); }

  // Запись голоса большая, поэтому идёт отдельно и повторяется, пока сервер не подтвердит
  async voice(v, type, seconds, data) {
    const id = Math.random().toString(36).slice(2);
    for (let i = 0; i < 5; i++) { try { if (await this.ask('voice', { id, v, type, seconds, data })) return true; } catch { /* ещё раз */ } await new Promise(r => setTimeout(r, 600)); }
    return false;
  }

  #tick() {
    if (document.hidden || !this.#s) return;
    if (this.#hiddenAt) this.#show(); // событие «страница вернулась» пришло не всем
    const now = performance.now();
    if (this.active || this.#events.length ? now - this.#sentAt > BEAT - 5 : now - this.#sentAt > IDLE) this.send();
    if (this.direct && this.#probe && now - this.#probe > DEAD) this.#closeDirect();
    if (!this.direct && this.joined && now - this.#askedAt > Math.min(60e3, 6e3 * 2 ** this.#tries)) this.#want();
  }

  /* ---------- страницу спрятали или вернули ---------- */
  #hide() { if (this.#hiddenAt) return; this.#hiddenAt = performance.now(); this.#state.d = 0; this.send({ a: 1 }); if (this.joined) this.#socket.emit('away', true); }
  #show() {
    const away = this.#hiddenAt ? performance.now() - this.#hiddenAt : 0; this.#hiddenAt = 0;
    if (!this.#s) return;
    if (!this.#socket.connected || away > 4000) return this.reconnect(); // iPhone усыпляет страницу вместе со связью: заново быстрее, чем ждать
    this.#socket.emit('away', false); this.send();
  }

  /* ---------- прямая связь: экран предлагает, телефон отвечает ---------- */
  #want() { if (!window.RTCPeerConnection) return; this.#askedAt = performance.now(); this.#tries++; this.#socket.emit('rtc', { want: true }); }
  #closeDirect() { this.#pc?.close(); this.#pc = this.#dc = null; this.#probe = 0; }
  #signal(m) {
    if (m?.sdp) {
      this.#closeDirect();
      const pc = this.#pc = new RTCPeerConnection({ iceServers: [] }), { k } = m; this.#k = k;
      pc.onicecandidate = e => { if (e.candidate && this.#pc === pc) this.#socket.emit('rtc', { k, ice: e.candidate.toJSON() }); };
      pc.ondatachannel = ({ channel }) => {
        channel.onopen = () => { if (this.#pc === pc) { this.#dc = channel; this.#tries = 0; this.send(); } };
        channel.onmessage = e => { if (this.#dc === channel) { this.#probe = 0; this.#acked(Number(e.data)); } };
        channel.onclose = () => { if (this.#dc === channel) this.#closeDirect(); };
      };
      this.#queue = this.#queue.then(async () => {
        await pc.setRemoteDescription(m.sdp); await pc.setLocalDescription(await pc.createAnswer());
        if (this.#pc === pc) this.#socket.emit('rtc', { k, sdp: pc.localDescription.toJSON() });
      }).catch(() => {});
    } else if (m?.ice && m.k === this.#k && this.#pc) { const pc = this.#pc; this.#queue = this.#queue.then(() => pc.addIceCandidate(m.ice)).catch(() => {}); }
  }
}
