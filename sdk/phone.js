/* Свой экран игры на телефоне: public/phone.html. Что умеет: docs/GAME-SPEC.md, раздел «Свой экран на телефоне» */
(() => {
  'use strict';
  const listeners = new Set(), post = (t, data) => { if (parent !== window) parent.postMessage({ phone: 1, t, data }, location.origin); };
  let last = null;
  // Пауза прячет страницу посреди жеста, а браузер об этом молчит: касание повисло бы. Отменяем его сами, как браузер отменяет при звонке.
  const fingers = new Map(); // палец → событие и на чём он лежит
  for (const name of ['pointerdown', 'gotpointercapture']) addEventListener(name, e => fingers.set(e.pointerId, [e, e.target]), true);
  for (const name of ['pointerup', 'pointercancel']) addEventListener(name, e => fingers.delete(e.pointerId), true);
  const cancel = () => {
    for (const [{ pointerId, pointerType, isPrimary }, el] of [...fingers.values()]) {
      const say = name => el.dispatchEvent(new PointerEvent(name, { bubbles: true, pointerId, pointerType, isPrimary }));
      say('pointercancel'); if (el.hasPointerCapture(pointerId)) { el.releasePointerCapture(pointerId); say('lostpointercapture'); }
    }
    fingers.clear();
  };
  addEventListener('message', e => {
    if (e.source !== parent || e.data?.phone !== 1) return;
    if (e.data.t === 'still') { cancel(); document.activeElement?.blur(); } // и клавиатуру закрыть
    if (e.data.t === 'data') { last = e.data; for (const fn of listeners) fn(last.data); }
  });
  addEventListener('error', e => post('error', e.error?.stack ?? e.message));
  addEventListener('unhandledrejection', e => post('error', String(e.reason?.stack ?? e.reason)));
  document.addEventListener('contextmenu', e => e.preventDefault());
  window.Phone = {
    // Данные из pad({ type: 'page', data }) на телевизоре: сразу последние и потом новые. Частые изменения сливаются в последнее.
    on(name, fn) { if (name !== 'data') throw new Error(`Phone.on: события «${name}» нет, есть только data`); listeners.add(fn); if (last) fn(last.data); return () => listeners.delete(fn); },
    // Придёт игре событием message
    send(data) { post('send', JSON.parse(JSON.stringify(data ?? null))); },
    vibrate(pattern = 50) { post('vibrate', pattern); },
  };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => post('ready')); else post('ready');
})();
