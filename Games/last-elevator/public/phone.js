'use strict';
const $ = id => document.getElementById(id);
const room = new URLSearchParams(location.search).get('room');
const store = { get: k => { try { return localStorage[k]; } catch { return undefined; } }, set: (k, v) => { try { localStorage[k] = v; } catch { /* приватный режим */ } } };
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- состояние ---------- */
let tv = null, tvAt = 0;            // последнее, что прислал телевизор
let link = 'wait';                  // wait | on | taken | nohost
let installing = !standalone && !store.get('skipInstall'), installPrompt = null;
let name = store.get('name') || '', naming = !name, menuOpen = false, endAt = 0;
let vibro = store.get('vibro') !== '0', buzzed = null;
const out = { seq: 0, name, aim: null, zoom: false, acts: [] };
let actId = 0;

/* ---------- связь ---------- */
const socket = io({ autoConnect: false });
let pc, dc, peerId, queue = Promise.resolve(), sentAt = 0;
const join = () => socket.emit('join', { role: 'phone', code: room || undefined }, r => {
  if (!r.error) { link = 'on'; return render(); }
  link = 'nohost'; render();
  setTimeout(() => socket.connected && link === 'nohost' && join(), 1500);
});
socket.on('connect', join);
socket.on('replaced', () => { link = 'taken'; socket.disconnect(); pc?.close(); pc = dc = null; render(); });
socket.on('data', receive);
socket.on('signal', m => {
  if (m.sdp) {
    pc?.close(); pc = dc = null; peerId = m.id; tv = null; // новый экран начинает счёт пакетов заново
    let conn; try { conn = pc = new RTCPeerConnection(); } catch { return; } // тогда всё идёт через сервер
    conn.onicecandidate = e => { if (e.candidate && pc === conn) socket.emit('signal', { id: m.id, candidate: e.candidate }); };
    conn.ondatachannel = ({ channel }) => {
      channel.onmessage = e => { if (pc === conn) receive(JSON.parse(e.data)); };
      channel.onclose = () => { if (dc === channel) dc = null; };
      if (pc === conn) dc = channel;
    };
    queue = queue.then(async () => {
      await conn.setRemoteDescription(m.sdp); await conn.setLocalDescription(await conn.createAnswer());
      if (pc === conn) socket.emit('signal', { id: m.id, sdp: conn.localDescription });
    }).catch(console.warn);
  } else if (m.id === peerId && pc) { const conn = pc; queue = queue.then(() => conn.addIceCandidate(m.candidate)).catch(console.warn); }
});
function push() {
  if (link !== 'on') return;
  out.seq++; sentAt = performance.now();
  if (dc?.readyState === 'open') dc.send(JSON.stringify(out)); else if (socket.connected) socket.volatile.emit('data', out);
}
// Нажатия едут в нескольких пакетах подряд, экран выполняет каждое один раз.
function act(type, value = null) { out.acts = [...out.acts, [++actId, type, value, tv?.turn ?? 0]].slice(-5); push(); }

function receive(m) {
  if (!m.seq || (tv && m.seq <= tv.seq)) return;
  const old = tv; tv = m; tvAt = performance.now();
  if (old?.moving && !m.moving) recenter();              // приехали: луч снова по центру
  if (old?.paused && !m.paused) menuOpen = false;
  if (m.screen === 'end' && old?.screen !== 'end') endAt = tvAt;
  if (buzzed !== null && m.buzz[0] !== buzzed && vibro) navigator.vibrate?.(m.buzz[1]);
  buzzed = m.buzz[0];
  render();
}
setInterval(() => { if (performance.now() - sentAt > 45) push(); if (tv && performance.now() - tvAt > 3000) { tv = null; render(); } }, 50);

/* ---------- фонарик ---------- */
let wantTilt = store.get('tilt') !== '0', tilt = 'idle'; // idle | wait | on | off
let pose = null, reference = null;
const recenter = () => { reference = pose; if (tilt === 'on' && wantTilt) out.aim = [0, 0]; };
const needsAsk = () => typeof window.DeviceOrientationEvent?.requestPermission === 'function';
function listen() {
  if (tilt === 'on' || tilt === 'wait') return;
  if (!isSecureContext || !window.DeviceOrientationEvent) { tilt = 'off'; return render(); }
  tilt = 'wait'; addEventListener('deviceorientation', onTilt);
  setTimeout(() => { if (tilt === 'wait') { tilt = 'off'; removeEventListener('deviceorientation', onTilt); render(); } }, 1500); // датчика нет
  render();
}
async function askTilt() { // iPhone спрашивает разрешение только в ответ на нажатие
  if (!wantTilt || tilt === 'on' || tilt === 'wait') return;
  if (!needsAsk()) return listen();
  let ok = false; try { ok = await DeviceOrientationEvent.requestPermission() === 'granted'; } catch { /* отказ */ }
  if (ok) listen(); else { tilt = 'off'; render(); }
}
const mul = (a, b) => a.map((_, i) => a.map((_, j) => a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]));
function onTilt(e) {
  if (e.beta === null) return;
  if (tilt !== 'on') { tilt = 'on'; reference = null; render(); }
  if (!wantTilt) return;
  const { sin, cos } = Math, [a, b, g] = [e.alpha ?? 0, e.beta, e.gamma].map(v => v * Math.PI / 180);
  pose = mul(mul([[cos(a), -sin(a), 0], [sin(a), cos(a), 0], [0, 0, 1]], [[1, 0, 0], [0, cos(b), -sin(b)], [0, sin(b), cos(b)]]), [[cos(g), 0, sin(g)], [0, 1, 0], [-sin(g), 0, cos(g)]]);
  if (!reference) { reference = pose; out.aim = [0, 0]; }
  const ref = reference, rel = mul(ref[0].map((_, j) => ref.map(r => r[j])), pose); // поворот от «ровного» положения
  // Верх и право экрана в осях телефона: работает и когда его держат боком.
  const s = (screen.orientation?.angle ?? window.orientation ?? 0) * Math.PI / 180, up = [sin(s), cos(s), 0], right = [cos(s), -sin(s), 0];
  const to = v => rel.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
  const nose = to(up), face = to([0, 0, 1]);
  // Луч идёт и за поворотом телефона, и за завалом на бок: люди наклоняют по-разному. В полулежачем телефоне эти движения
  // частично гасят друг друга, поэтому поворот весит вдвое больше, а у стоячего телефона (выше 60°) завал меняет знак.
  const lift = Math.asin(Math.max(-1, Math.min(1, dot(ref[2], up)))) * 180 / Math.PI, roll = Math.max(-1, Math.min(1, (60 - lift) / 15));
  const x = 2 * Math.atan2(dot(nose, right), dot(nose, up)) + roll * Math.atan2(dot(face, right), face[2]), y = Math.asin(Math.max(-1, Math.min(1, nose[2])));
  const lim = v => Math.max(-1, Math.min(1, v)), old = out.aim ?? [0, 0];
  out.aim = [lim(x / .42), lim(y / .3)].map((v, i) => +(old[i] + (v - old[i]) * .6).toFixed(4));
  push();
}
addEventListener('orientationchange', recenter);

let finger = null;
const pad = $('pad');
function aimFinger(e) {
  if (tilt === 'on' && wantTilt) return;
  const r = pad.getBoundingClientRect(), k = v => +Math.max(-1, Math.min(1, v)).toFixed(4);
  out.aim = [k((e.clientX - r.left) / r.width * 2 - 1), k(1 - (e.clientY - r.top) / r.height * 2)];
}
pad.addEventListener('pointerdown', e => { if (finger !== null) return; finger = e.pointerId; pad.setPointerCapture(finger); pad.classList.add('active'); out.aim ??= [0, 0]; out.zoom = true; aimFinger(e); push(); });
pad.addEventListener('pointermove', e => { if (e.pointerId === finger) { aimFinger(e); push(); } });
for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, e => { if (e.pointerId === finger) release(); });
pad.addEventListener('click', () => { if (tilt === 'idle') askTilt(); });
function release() { if (finger === null) return; finger = null; out.zoom = false; pad.classList.remove('active'); push(); }

/* ---------- кнопки ---------- */
for (const b of document.querySelectorAll('.key')) {
  b.addEventListener('pointerdown', () => { if (b.disabled) return; b.classList.add('down'); if (vibro) navigator.vibrate?.(12); act(b.dataset.act); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('down'));
  b.addEventListener('click', e => { if (e.detail === 0 && !b.disabled) act(b.dataset.act); }); // клавиатура и VoiceOver
}
$('menuBtn').onclick = () => { if (menuOpen) return closeMenu(); menuOpen = true; act('pause', true); render(); };
function closeMenu() { menuOpen = false; act('pause', false); render(); }
$('menuClose').onclick = closeMenu;
$('rowCal').onclick = () => { recenter(); push(); closeMenu(); };
$('rowTilt').onclick = () => { wantTilt = !(wantTilt && tilt !== 'off'); store.set('tilt', wantTilt ? '1' : '0'); if (wantTilt) { reference = null; askTilt(); } render(); };
$('rowVibro').onclick = () => { vibro = !vibro; store.set('vibro', vibro ? '1' : '0'); if (vibro) navigator.vibrate?.(30); render(); };
$('rowSound').onclick = () => act('sound', !tv?.sound);
$('rowName').onclick = () => { naming = true; render(); $('nameInput').focus(); };
$('nameInput').oninput = e => $('nameCount').textContent = `${e.target.value.length}/12`;
$('loginForm').onsubmit = e => {
  e.preventDefault(); const v = $('nameInput').value.trim().slice(0, 12);
  if (!v) return $('nameInput').focus();
  name = out.name = v; store.set('name', v); naming = false; $('nameInput').blur(); connect(); render();
};
function connect() { if (!installing && !naming && !socket.active && link !== 'taken') socket.connect(); }
function skipInstall() { installing = false; store.set('skipInstall', '1'); connect(); render(); }
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; render(); });
addEventListener('appinstalled', () => { installPrompt = 'done'; render(); });

/* ---------- экран ---------- */
let shown = '';
function notice(icon, title, text, main, second) {
  const key = JSON.stringify([icon, title, text, main?.[0], second?.[0]]);
  if (key !== shown) {
    shown = key; $('noticeIcon').setAttribute('href', `#i-${icon}`); $('noticeTitle').textContent = title; $('noticeText').textContent = text;
    for (const [id, b] of [['noticeBtn', main], ['noticeBtn2', second]]) { $(id).hidden = !b; if (b) $(id).textContent = b[0]; }
    $('noticeBtn').classList.toggle('primary', !main?.[2]);
  }
  $('noticeBtn').onclick = main?.[1]; $('noticeBtn2').onclick = second?.[1];
  return 'notice';
}
const go = () => { if (tv?.screen === 'end' && performance.now() - endAt < 1000) return; askTilt(); act('start'); };
function view() {
  if (installing) {
    const later = ['Не сейчас', skipInstall];
    if (installPrompt === 'done') return notice('check', 'Готово', 'Открывай пульт с рабочего стола.', ['Продолжить тут', skipInstall, true]);
    if (installPrompt) return notice('phone', 'Поставь пульт на экран', 'Он встанет на рабочий стол и будет открываться сразу, без камеры.', ['Установить', () => { installPrompt.prompt(); installPrompt = null; render(); }], later);
    return notice('phone', 'Поставь пульт на экран', ios
      ? 'Нажми «Поделиться», потом «На экран „Домой“» и «Добавить». Дальше открывай пульт с рабочего стола.'
      : 'Открой меню браузера «⋮» и нажми «Добавить на главный экран». Дальше открывай пульт с рабочего стола.', [...later, true]);
  }
  if (naming) return 'loginForm';
  if (link === 'taken') return notice('phone-off', 'Пульт у другого', 'В этой игре фонарик один. Сейчас он на другом телефоне.', ['Забрать пульт', () => { link = 'wait'; connect(); render(); }]);
  if (link === 'nohost') return notice('phone', 'Смотри на телевизор', 'Открой там «Последний лифт». Пульт появится здесь сам.');
  if (!tv) return performance.now() < 3000 ? notice('phone', 'Подключаемся', 'Ищем телевизор.')
    : notice('wifi-off', 'Потеряли телевизор', 'Проверь Wi-Fi. Игра ждёт на паузе, люди в лифте на месте.', ['Подключиться', () => { socket.disconnect(); link = 'wait'; socket.connect(); }]);
  if (menuOpen) return 'menu';
  if (tv.screen === 'menu') return notice('tilt', 'Лифт ждёт', 'Собери 8 живых людей и не впусти монстра. Телефон станет фонариком.', ['Поехали', go]);
  if (tv.screen === 'end') return notice(tv.end.icon, tv.end.title, tv.end.text, ['Ещё раз', go]);
  if (tv.paused) return notice('pause', 'Пауза', 'Лифт стоит, за дверью тоже ждут. Продолжить можно отсюда или с клавиатуры.', ['Продолжить', () => { askTilt(); act('pause', false); }]);
  return 'play';
}
function render() {
  const v = view();
  for (const id of ['notice', 'loginForm', 'play', 'menu']) $(id).hidden = id !== v;
  if (v !== 'play') release();
  $('header').hidden = installing || naming; $('playerName').textContent = name; $('menuBtn').hidden = !tv || link !== 'on';
  if (v === 'play') {
    for (const b of document.querySelectorAll('.key')) {
      const a = b.dataset.act; b.disabled = !tv.can.includes(a); if (b.disabled) b.classList.remove('down');
      if (a === 'enter') b.hidden = tv.duel; if (a === 'left' || a === 'right') b.hidden = !tv.duel;
    }
    const [icon, title, hint] = wantTilt && tilt === 'idle' ? ['tilt', 'Включи фонарик', 'Коснись и разреши доступ к наклону']
      : wantTilt && tilt !== 'off' ? ['tilt', 'Свети телефоном', 'Наклон ведёт луч, палец приближает'] : ['swipe', 'Води пальцем', 'Палец ведёт луч и приближает'];
    $('padIcon').setAttribute('href', `#i-${icon}`); $('padTitle').textContent = title; $('padHint').textContent = hint;
  }
  if (v === 'menu') {
    $('rowTilt').setAttribute('aria-checked', wantTilt && tilt !== 'off'); $('rowVibro').setAttribute('aria-checked', vibro); $('rowSound').setAttribute('aria-checked', !!tv.sound);
    $('rowCal').hidden = !(wantTilt && tilt === 'on'); $('rowVibro').hidden = !navigator.vibrate; // на iPhone вибрации в браузере нет
    $('menuClose').textContent = tv.screen === 'play' ? 'Продолжить' : 'К пульту';
  }
}
$('nameInput').value = name; $('nameCount').textContent = `${name.length}/12`;
if (!needsAsk()) listen();
connect(); render(); setTimeout(render, 3100);

/* экран телефона не гаснет, пока играем */
const awake = () => { if (document.visibilityState === 'visible') navigator.wakeLock?.request('screen').catch(() => {}); };
addEventListener('pointerup', awake); document.addEventListener('visibilitychange', awake);
