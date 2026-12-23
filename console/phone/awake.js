// Телефон не должен гаснуть посреди партии. По HTTPS об этом можно попросить прямо,
// по HTTP экран держит только видео со звуковой дорожкой: в файле чёрный кадр и тишина.
let wanted = false, lock = null, video = null;

function hold() {
  if (!wanted || document.hidden) return;
  if (navigator.wakeLock) { if (!lock) { lock = navigator.wakeLock.request('screen'); lock.then(l => l.addEventListener('release', () => { lock = null; }), () => { lock = null; }); } return; }
  if (!video) {
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch { /* старый iPhone */ } // не выключать музыку, которая играет в телефоне
    video = document.createElement('video');
    video.src = '/console/phone/awake.mp4'; video.playsInline = true; video.setAttribute('aria-hidden', 'true');
    video.style.cssText = 'position:fixed;left:0;bottom:0;width:2px;height:2px;opacity:.01;pointer-events:none';
    // С loop iPhone считает ролик картинкой и гаснет, поэтому перематываем сами
    video.addEventListener('timeupdate', () => { if (video.currentTime > video.duration - 1.5) video.currentTime = 0; });
    document.body.append(video);
  }
  if (video.paused) video.play().catch(() => {});
}

export function keepAwake(on) {
  if (on === wanted) return;
  wanted = on;
  if (on) return hold();
  lock?.then(l => l.release()).catch(() => {}); video?.pause();
}
// Видео можно запустить только касанием, а после блокировки телефона его надо запускать заново
addEventListener('pointerup', hold);
document.addEventListener('visibilitychange', hold);
