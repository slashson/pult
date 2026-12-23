'use strict';
/* Телефон как пульт. Файл дополняет game.js: водит фонариком (ptr), жмёт те же действия и сообщает телефону, что сейчас на экране.
   Обе стороны шлют полное состояние, поэтому потерянный пакет не страшен. */
(() => {
  if (typeof io === 'undefined') return; // игру открыли без сервера
  const LOST = 2000; // мс тишины, после которых считаем, что телефон пропал
  const code = sessionStorage.code ??= [...crypto.getRandomValues(new Uint8Array(4))].map(n => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[n % 32]).join('');
  const socket = io();
  let pc, dc, peerId, queue = Promise.resolve();
  let phone = null, lastAt = 0, linked = false, name = '', lastAct = 0;

  /* ---------- связь ---------- */
  socket.on('connect', () => socket.emit('join', { role: 'host', code }, r => { if (!r.error) { $('qr').src = r.qr; $('qr').title = r.url; } }));
  socket.on('replaced', () => socket.disconnect());
  socket.on('peer', async id => {
    pc?.close(); dc = null; peerId = id; phone = null;
    const conn = pc = new RTCPeerConnection();
    const ch = conn.createDataChannel('input', { ordered: false, maxRetransmits: 0 });
    ch.onopen = () => { if (pc === conn) dc = ch; };
    ch.onclose = () => { if (dc === ch) dc = null; };
    ch.onmessage = e => { if (pc === conn) receive(JSON.parse(e.data)); };
    conn.onicecandidate = e => { if (e.candidate && pc === conn) socket.emit('signal', { id, candidate: e.candidate }); };
    await conn.setLocalDescription(await conn.createOffer());
    if (pc === conn) socket.emit('signal', { id, sdp: conn.localDescription });
  });
  socket.on('signal', m => {
    const conn = pc; if (!conn || m.id !== peerId) return;
    queue = queue.then(() => m.sdp ? conn.setRemoteDescription(m.sdp) : conn.addIceCandidate(m.candidate)).catch(console.warn);
  });
  socket.on('data', receive);

  /* ---------- с телефона ---------- */
  let turn = 0; // номер остановки: запоздавшее нажатие не должно сработать на следующем этаже
  const actions = {
    close: () => press('close'), enter: () => press('enter'), left: () => press('left'), right: () => press('right'), ask: () => ask(),
    start: () => { if (!$('menu').hidden || (!$('end').hidden && performance.now() - endAt > 1000)) start(); },
    pause: on => { if (G.paused !== on) pause(); },
    sound: on => { if (Sound.on !== on) mute(); },
  };
  const DOOR = ['close', 'enter', 'left', 'right', 'ask'];
  function receive(m) {
    if (!m.seq || (phone && m.seq <= phone.seq)) return;
    if (!phone) lastAct = Math.max(0, ...m.acts.map(a => a[0])); // старые нажатия не повторяем
    phone = m; lastAt = performance.now(); name = String(m.name || 'Игрок').slice(0, 12);
    if (m.aim) { ptr.x = clamp(+m.aim[0] || 0, -1, 1); ptr.y = clamp(+m.aim[1] || 0, -1, 1); ptr.down = !!m.zoom; }
    for (const [id, act, value, at] of m.acts) {
      if (id <= lastAct) continue; lastAct = id;
      if (Object.hasOwn(actions, act) && (!DOOR.includes(act) || at === turn)) actions[act](value);
    }
  }

  /* ---------- на телефон ---------- */
  let buzz = [0, 0], endAt = 0, was = {}, sent = '', sentAt = 0, seq = 0;
  const vibrate = p => buzz = [buzz[0] + 1, p];
  for (const [k, p] of [['heart', 40], ['bang', 120], ['ding', 30], ['scream', [400, 80, 500]]]) {
    const play = Sound[k]; Sound[k] = function () { vibrate(p); return play.call(this); };
  }
  function tick() {
    const now = performance.now(), screen = !$('menu').hidden ? 'menu' : !$('end').hidden ? 'end' : 'play';
    const decide = G.phase === 'decide', saw = decide && G.kind === 'saw' && G.group.length > 0;
    if (decide && !was.decide) turn++;
    if (saw && !was.saw) vibrate([200, 60, 200]);
    if (screen === 'end' && was.screen !== 'end') endAt = now;
    was = { decide, saw, screen };

    const alive = !!phone && now - lastAt < LOST;
    if (linked && !alive) {
      ptr.down = false;
      if (!$('hud').hidden && !G.paused) { pause(); say(`Нет связи: ${name}. Игра на паузе`, 1e5); }
    }
    linked = alive;

    const away = $('hud').hidden || !G.paused; // QR нужен в меню и когда телефон потерялся
    $('join').hidden = !$('qr').src || (screen !== 'menu' && (linked || away));
    $('qr').hidden = linked;
    const text = linked ? `${name} держит фонарик. Жми «Поехали» на телефоне` : 'Наведи камеру: телефон станет фонариком';
    if ($('joinText').textContent !== text) $('joinText').textContent = text;
    $('soundHint').hidden = !linked || !Sound.on || (navigator.userActivation?.hasBeenActive ?? true);

    if (!peerId) return;
    const title = $('endTitle').textContent;
    const state = {
      screen, turn, paused: G.paused, moving: !!G.moving, duel: decide && G.kind === 'duel', sound: Sound.on, buzz,
      can: DOOR.filter(id => screen === 'play' && !$('hud').hidden && !$(id).disabled && !$(id).hidden),
      end: screen === 'end' ? { title, text: $('endText').textContent, icon: title === 'Вы выбрались' ? 'trophy' : title === 'Слишком мало людей' ? 'players' : 'warning' } : null,
    };
    const json = JSON.stringify(state);
    if (json === sent && now - sentAt < 100) return;
    sent = json; sentAt = now; state.seq = ++seq;
    if (dc?.readyState === 'open') dc.send(JSON.stringify(state)); else socket.volatile.emit('data', state);
  }
  setInterval(tick, 33);

  // Браузер включает звук только после клика по самой странице, нажатие на телефоне не считается.
  addEventListener('pointerdown', () => Sound.init());
})();
