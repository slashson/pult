// Бросок шарика: где он в каждый миг. Числа одни и те же у картинки и у звука, поэтому щелчки попадают ровно в перегородки.
import { WHEEL } from './rules.js';
export const SECTOR = Math.PI * 2 / WHEEL.length, DROP = 4.3, LAND = 5.8;   // DROP: шарик сходит с дорожки, LAND: перескакивает последнюю перегородку
const RUN = Math.PI * 2 * 6, LAST = .9, SWING = 9, DAMP = .32, soft = x => x * x * (3 - 2 * x), clamp = x => Math.max(0, Math.min(1, x));

// t: секунды от броска. rel: угол до середины своего сектора, speed: как быстро он убывает, fall: 0 на дорожке, 1 в лунках, hop: прыжок над перегородкой, walls: сколько перегородок впереди
export function ball(t) {
  let rel, speed; const s = LAND - t;
  if (s > 0) { rel = SECTOR / 2 + LAST * s + RUN * (s / LAND) ** 2; speed = LAST + 2 * RUN * s / LAND ** 2; }
  else { const w = SWING * Math.sqrt(1 - DAMP * DAMP), e = Math.exp(DAMP * SWING * s); rel = e * (SECTOR / 2 * Math.cos(w * s) + (LAST - DAMP * SWING * SECTOR / 2) / w * Math.sin(w * s)); speed = 0; } // качается в лунке и затихает
  const u = rel / SECTOR, bump = clamp((t - DROP - .1) / .36), low = clamp((t - DROP - .45) / .25); // bump: по дороге вниз задевает ромбик, low: уже среди перегородок
  return { rel, speed, fall: soft(clamp((t - DROP) / .75)), hop: Math.sin(bump * Math.PI) * 1.6 + low * Math.sin(Math.PI * u) ** 2 * (1.9 + 1.2 * Math.max(0, s)), walls: Math.max(0, Math.ceil(u - .5)) };
}
