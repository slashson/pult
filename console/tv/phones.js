// Телефоны со стороны экрана: что показать каждому и что он нажал.
const SILENT = 2500; // мс тишины: телефон пропал, хотя сервер об этом ещё не знает

export class Phones {
  #socket; #views = new Map(); #links = new Map(); #checked = performance.now();
  onkey = () => {}; oninput = () => {}; onask = () => {}; onlink = () => {};

  constructor(socket) {
    this.#socket = socket;
    socket.on('in', (id, m) => { const n = this.#receive(id, m); if (n !== null && m.e?.length) socket.emit('ack', id, n); });
    socket.on('up', (id, m) => this.#up(id, m ?? {}));
    socket.on('voice', (id, m) => { // запись может прийти дважды: телефон повторяет, пока не узнает, что она дошла
      const l = this.#link(id);
      if (!m || l.voices.has(m.id)) return;
      l.voices.add(m.id); this.oninput(id, null, [[m.v, 'voice', m.data, String(m.type), Number(m.seconds)]]);
    });
    socket.on('rtc', (id, m) => this.#signal(id, m ?? {}));
    setInterval(() => this.#watch(), 500);
  }

  // Вид хранится: одинаковый не шлём, а после обрыва сервер попросит всё заново
  show(id, view) {
    const json = JSON.stringify(view);
    if (this.#views.get(id) === json) return;
    this.#views.set(id, json); this.#socket.emit('view', id, view);
  }
  again() { for (const [id, json] of this.#views) this.#socket.emit('view', id, JSON.parse(json)); }
  fx(id, fx) { this.#socket.emit('fx', id, fx); }
  forget(id) { this.#links.get(id)?.pc?.close(); this.#links.delete(id); this.#views.delete(id); }
  // true или false, если телефон хоть раз отзывался; иначе undefined, и верить надо серверу
  alive(id) { const l = this.#links.get(id); return l?.s ? !l.lost : undefined; }
  session(id) { return this.#links.get(id)?.s ?? 0; }

  #up(id, m) { if (m.t === 'key') this.onkey(id, m.k, !!m.d, m.s); else this.onask(id, m); }

  #link(id) {
    if (!this.#links.has(id)) this.#links.set(id, { s: 0, q: 0, n: 0, at: 0, lost: false, voices: new Set(), pc: null, queue: Promise.resolve() });
    return this.#links.get(id);
  }

  /**
   * Пакет: { s: когда открыли страницу телефона, q: номер пакета, n: сколько всего было событий, v: номер пульта, x, y, d: палец,
   *   e: [[номер, пульт, что, ...], ...] — события, о которых экран ещё не отчитался, a: 1 — телефон спрятали }.
   * Событие 'up' не для игры: это стрелки, «Пауза» и ответы лаунчеру.
   * Один и тот же пакет идёт напрямую и через сервер, поэтому каждое событие выполняем один раз. Возвращает номер последнего.
   */
  #receive(id, m) {
    const l = this.#link(id);
    if (!m || typeof m.s !== 'number' || m.s < l.s) return null; // старая вкладка того же телефона
    if (m.s > l.s) { const first = !l.s; Object.assign(l, { s: m.s, q: 0, n: first ? m.n : 0 }); this.onlink(id); } // экран обновили: старые нажатия не повторяем
    if (m.q > l.q) l.at = performance.now();
    const lost = !!m.a && m.q > l.q;
    if (l.lost !== lost && m.q > l.q) { l.lost = lost; this.onlink(id); }
    const fresh = (Array.isArray(m.e) ? m.e : []).filter(e => e[0] > l.n), newer = m.q > l.q;
    if (fresh.length) l.n = fresh.at(-1)[0];
    if (newer) l.q = m.q;
    const game = fresh.filter(e => e[2] !== 'up');
    if (newer || game.length) this.oninput(id, newer ? { v: m.v, x: +m.x || 0, y: +m.y || 0, d: !!m.d } : null, game.map(e => e.slice(1)));
    for (const e of fresh) if (e[2] === 'up') this.#up(id, e[3] ?? {});
    return l.n;
  }

  // Телефон подаёт голос не реже раза в секунду. Если вкладка экрана сама засыпала, тишину не считаем.
  #watch() {
    const now = performance.now(), slept = now - this.#checked > 1500;
    this.#checked = now;
    for (const [id, l] of this.#links) {
      if (slept) l.at = now;
      if (l.s && !l.lost && now - l.at > SILENT) { l.lost = true; this.onlink(id); }
    }
  }

  /* ---------- прямая связь: телефон просит, экран предлагает ---------- */
  #signal(id, m) {
    const l = this.#link(id), { pc } = l;
    if (m.want) return this.#offer(id, l);
    if (pc && m.k === pc.k) l.queue = l.queue.then(() => m.sdp ? pc.setRemoteDescription(m.sdp) : m.ice ? pc.addIceCandidate(m.ice) : null).catch(() => {});
  }
  async #offer(id, l) {
    l.pc?.close();
    if (!window.RTCPeerConnection) return;
    const pc = l.pc = new RTCPeerConnection({ iceServers: [] }), k = pc.k = Math.random(), ch = pc.createDataChannel('in', { ordered: false, maxRetransmits: 0 });
    ch.onmessage = e => {
      if (l.pc !== pc) return;
      let m; try { m = JSON.parse(e.data); } catch { return; }
      const n = this.#receive(id, m);
      if (n !== null && ch.readyState === 'open') ch.send(String(n));
    };
    pc.onicecandidate = e => { if (e.candidate && l.pc === pc) this.#socket.emit('rtc', id, { k, ice: e.candidate.toJSON() }); };
    try {
      await pc.setLocalDescription(await pc.createOffer());
      if (l.pc === pc) this.#socket.emit('rtc', id, { k, sdp: pc.localDescription.toJSON() });
    } catch { /* без прямой связи всё идёт через сервер */ }
  }
}
