// Как герой двигается по земле и в воздухе. Правила просты: старое место всегда свободно, и если новое не освободить, остаёмся на старом.
import { N, DT } from './numbers.js';
import { floorAt, floor, touch, hit, roomFor, wallAt } from './sim-ground.js';

export const curled = h => h.pose === 'ball' || h.pose === 'shot';
export const halfOf = h => curled(h) ? N.ballHalf : N.half;
export const tallOf = h => curled(h) ? N.ballTall : N.tall;

// Пол под ногами: посередине, а на самом краю держит и носок
function footing(sim, h, x, top, bottom, ox, oy) {
  if (floorAt(sim, x, top, bottom, ox, oy, h.skip)) return true;
  for (let o = -N.half / 2; o <= N.half / 2; o += N.half) if (floorAt(sim, x + o, top - 17, bottom + 17, ox + o, oy, h.skip)) {
    const y = floor.y - floor.k * o; if (y < top || y > bottom) continue; // пол продолжаем до середины тела, чтобы на краю горки не подскочить
    floor.y = y; return true;
  }
  return false;
}
const aside = r => hit.corner ? Math.sqrt(Math.max(0, r * r - hitDy() ** 2)) - hitDx() : hit.depth / Math.max(.05, Math.abs(hit.nx)); // насколько отойти вбок, чтобы не касаться
const hitDx = () => Math.abs(hit.nx) * (hitR - hit.depth), hitDy = () => hit.ny * (hitR - hit.depth);
let hitR = N.half;

// Встать на пол, который только что нашёл floorAt. under: полка или площадка, с которой можно спрыгнуть вниз
export function stand(sim, h) {
  const { plate, seg } = floor; h.ground = true; h.k = floor.k; h.slope = Math.atan(floor.k); h.mat = seg ? seg.mat : 'alt';
  h.on = plate ? plate.id : seg.thing >= 0 ? sim.things[seg.thing].id : null; h.under = plate ? plate.full ? null : plate.id : seg.ledge ? seg.id : null;
}
export function lift(h) { h.ground = false; h.climb = 0; h.slope = 0; h.k = 0; h.on = null; h.under = null; }

// Шаг по земле. Вернёт сторону стены, если упёрлись
export function moveGround(sim, h) {
  const r = hitR = halfOf(h), tall = tallOf(h), x0 = h.x, y0 = h.y, dx = h.vx * DT + h.carryX, slack = Math.abs(dx) * 1.3 + 3, up = slack + Math.max(0, -h.carryY) + 9, down = slack + Math.max(0, h.carryY) + 9;
  let x = x0 + dx, wall = 0;
  if (!footing(sim, h, x, y0 - up, y0 + down, x0, y0)) { leave(sim, h); moveAir(sim, h); return 0; }
  let y = floor.y, k = floor.k; stand(sim, h);
  for (let i = 0; ; i++) {
    if (!touch(sim, x, y, r, tall, y - 18)) break;
    if (i === 4 || Math.abs(hit.nx) < .08) { x = x0; y = y0; wall ||= Math.sign(dx); break; }
    wall = -Math.sign(hit.nx); x += Math.sign(hit.nx) * (aside(r) + .02);
    if (!footing(sim, h, x, y0 - up - 6, y0 + down + 6, x0, y0)) { x = x0; y = y0; break; }
    y = floor.y; k = floor.k; stand(sim, h);
  }
  h.x = x; h.y = y; h.vy = h.vx * k;
  if (wall && h.vx * wall > 0) return wall;
  return 0;
}
// Земля кончилась: скорость остаётся, с горки вверх подбросит
function leave(sim, h) {
  h.vy = Math.max(-700, h.vx * h.k) + Math.min(0, h.carryY / DT * .6); h.vx += h.carryX / DT; h.carryX = h.carryY = 0; lift(h);
}

// Шаг по воздуху. Вернёт 'land', если приземлились; h.bonk: ударился головой; h.side: стена сбоку
export function moveAir(sim, h, g = 0) {
  const r = hitR = halfOf(h), tall = tallOf(h), x0 = h.x, y0 = h.y, v0 = h.vy;
  h.vy = Math.min(v0 + g * DT, Math.max(v0, h.pose === 'plukh' ? N.plukh : N.fall * sim.pace));
  const dx = h.vx * DT + h.carryX; let x = x0 + dx, y = y0 + (v0 + h.vy) / 2 * DT + h.carryY, pushed = 0;
  h.side = 0; h.bonk = false; h.carryX = h.carryY = 0;
  for (let i = 0; i < 5 && touch(sim, x, y, r, tall); i++) {
    const s = hit.seg, side = Math.sign(hit.nx) || 1, head = hit.ny > .3 && hit.py < y - tall + r, need = aside(r);
    if (i === 4) { x = x0; y = y0; h.vx *= .5; break; }
    if (head && !(hit.corner && need <= N.corner)) { // потолок
      y += hit.depth / Math.max(.3, hit.ny) + .02;
      if (h.vy < 0) {
        if (s.ceil && s.ny > .9 || hit.corner) h.vy = 0; else {
          const v = h.vx * hit.nx + h.vy * hit.ny; if (v < 0) { h.vx -= v * hit.nx; h.vy -= v * hit.ny; }
        }
        h.bonk = true;
      }
      continue;
    }
    if (head) { x += side * (need + .02); pushed = side; continue; } // задел угол: в сторону и дальше вверх
    if (s.steep && !hit.corner) { // круча: соскальзывает по ней
      x += hit.nx * (hit.depth + .02); y += hit.ny * (hit.depth + .02); const v = h.vx * hit.nx + h.vy * hit.ny;
      if (v < 0) { h.vx -= v * hit.nx; h.vy -= v * hit.ny; } continue;
    }
    // не долетел до края чуть-чуть: подтянуть
    if (h.vy > -260 && (h.vx * side < 0 || h.stick * side < 0) && floorAt(sim, x - side * (r + 3), y - N.lift, y + 1, x - side * (r + 3), y - N.lift - 1, h.skip)) {
      const ty = floor.y, tx = x - side * 8, vx = h.vx;
      if (roomFor(sim, tx, ty, r, tall)) {
        h.x = tx; h.y = ty; h.vx = vx; const fell = h.vy; stand(sim, h); h.vy = 0; h.fell = Math.max(0, fell); return 'land';
      }
      hitR = r; touch(sim, x, y, r, tall);
    }
    x += side * (need + .02); pushed = side; if (h.vx * side < 0) { if (!hit.corner || hit.py < y - r || need > 6) h.vx = 0; } h.side = -side;
  }
  // приземление: пол мог подняться навстречу, если бежим в горку
  const slack = Math.abs(x - x0) * 1.3 + 4;
  const under = footing(sim, h, x, Math.min(y, y0) - slack, y, x0, y0), lands = under && landing(h);
  if (under && !lands && floor.seg && !floor.seg.ledge) y = floor.y; // взлетает, но склон задевает подошвы
  if (lands) {
    const fy = floor.y, fell = h.vy - h.vx * floor.k;
    if (roomFor(sim, x, fy, r, tall)) { h.x = x; h.y = fy; h.fell = Math.max(0, fell); stand(sim, h); return 'land'; }
    x = x0; y = Math.min(y0, fy); h.vx = 0; // под потолок не пролезли
    if (footing(sim, h, x, y - 4, y + 4, x0, y0)) { h.x = x; h.y = floor.y; h.fell = Math.max(0, fell); stand(sim, h); return 'land'; }
  }
  h.jam = Math.abs(x - x0) + Math.abs(y - y0) < .4 && h.vy > 0 ? h.jam + 1 : 0;
  if (h.jam > 6) { h.coy = N.late; h.vy = Math.min(h.vy, 60); } // заклинило в воронке: отсюда можно прыгнуть
  h.x = x; h.y = y; if (!h.side) h.side = pushed ? -pushed : 0;
  return '';
}
// Летит вверх быстрее, чем поднимается склон: это ещё не приземление
const landing = h => h.vy >= h.vx * floor.k - 1 || floor.plate && h.vy >= floor.plate.dy / DT - 1;

// Падает почти туда, куда надо (на клубок друга, на моль): чуть подправить полёт. x, y куда, vx скорость цели
export function guide(sim, h, x, y, reach, limit, vx = 0) {
  const dy = y - h.y; if (h.ground || h.held >= 0 || h.vy < -220 || dy < 6 || dy > 460 || Math.abs(x - h.x) > 420) return;
  const t = h.pose === 'glide' ? dy / N.glide : (-h.vy + Math.sqrt(h.vy * h.vy + 2 * N.down * dy)) / N.down, miss = x + vx * t - (h.x + h.vx * t);
  if (Math.abs(miss) > reach) return;
  h.x += Math.max(-limit, Math.min(limit, miss / Math.max(.06, t))) * DT;
}

export const nearWall = (sim, h) => wallAt(sim, h.x, h.y, N.half + N.wallNear, N.tall);
export const canStand = (sim, h) => roomFor(sim, h.x, h.y, N.half, N.tall);
