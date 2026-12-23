// Удары: кто до чего достал и что от этого стало. how: 'bac' | 'plukh' | 'ball' | 'shot' | 'wave' (волна тарарама) | 'stomp'
import { N, T, launchSpeed } from './numbers.js';
import { lift } from './sim-move.js';
import { setPose, caught } from './sim-hero.js';
import { hitFoe, FOES } from './sim-foes.js';

export const HITS = new Set(['cage', 'wall', 'bell', 'gong', 'cannon', 'foe']);
const SIZE = { cage: [108, 120], bell: [96, 110], gong: [220, 270], cannon: [130, 130] }; // ширина и высота, до которых достаёт удар

export function hitBox(th, out = {}) {
  const [w, h] = th.type === 'wall' ? [th.w, th.h] : th.type === 'foe' ? FOES[th.kind].size : SIZE[th.type];
  out.x0 = th.x - w / 2; out.x1 = th.x + w / 2; out.y0 = th.y - h; out.y1 = th.y; return out;
}
export const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

const box = {};
export function strike(sim, h, zone, how, dir) {
  let foes = 0;
  for (const i of sim.kit.hits) {
    const th = sim.things[i]; if (th.gone || Math.abs(th.x - h.x) > 900 || h.struck.includes(i) || !overlap(zone, hitBox(th, box))) continue;
    h.struck = [...h.struck, i]; if (hitThing(sim, th, how, h, dir) && th.type === 'foe') foes++;
  }
  return foes;
}

// Удар в полёте по врагу подбрасывает и возвращает «бац»: так из врагов складывается цепочка
export function bacStrike(sim, h) {
  const foes = strike(sim, h, { x0: h.x - (h.dir < 0 ? N.half + N.reach : 14), x1: h.x + (h.dir > 0 ? N.half + N.reach : 14), y0: h.y - N.height - 12, y1: h.y + 14 }, 'bac', h.dir);
  if (!foes || h.ground || sim.run || h.held >= 0) return;
  h.vx = h.dir * Math.max(h.keep, N.run); h.vy = -N.foeHop; h.dash = true; h.bacT = h.strike = 0; setPose(h, 'jump');
}

// Плюх об землю: волна в обе стороны, друг рядом подскакивает
export function wave(sim, h) {
  h.struck = []; strike(sim, h, { x0: h.x - N.wave, x1: h.x + N.wave, y0: h.y - 70, y1: h.y + 40 }, 'plukh', h.face);
  if (sim.run) return;
  for (const pal of sim.heroes) if (pal !== h && pal.ground && !caught(pal) && pal.pose !== 'ball' && Math.abs(pal.x - h.x) < N.waveFriend && Math.abs(pal.y - h.y) < 50) {
    lift(pal); pal.vy = -launchSpeed(N.friendUp); pal.dash = true; pal.coy = 0; pal.met = 0; setPose(pal, 'shove');
    sim.say('shove', pal, { up: true, by: h.i });
  }
}

// Вернёт true, если удар достиг цели
export function hitThing(sim, th, how, h, dir) {
  const hits = { cage, wall, bell, gong, cannon };
  return th.type === 'foe' ? hitFoe(sim, th, how, h, dir) : hits[th.type](sim, th, how, h, dir);
}
const middle = th => ({ x: th.x, y: th.y - (th.h ?? 90) / 2 });

function cage(sim, th, how, h) {
  th.gone = true; th.on = 1; th.hit = 0; sim.got.push(th.id); sim.fill(N.perCage);
  sim.say('cage', h, { ...middle(th), id: th.id, voice: th.voice }); return true;
}
export function breakWall(sim, th, h, dir) {
  th.gone = true; th.solid = false; th.on = 1; th.hit = 0; th.dir = dir;
  sim.say('break', h, { ...middle(th), id: th.id, kind: 'wall', hard: !!th.hard, dir }); return true;
}
function wall(sim, th, how, h, dir) {
  if (!th.hard || how === 'shot' || how === 'wave') return breakWall(sim, th, h, dir);
  th.hit = 0; th.crack = Math.min(1, th.crack + .34); th.dir = dir;
  sim.say('crack', h, { x: dir > 0 ? th.x - th.w / 2 : th.x + th.w / 2, y: h.y - 52, id: th.id }); return false;
}

function bell(sim, th, how, h, dir) {
  if (th.hit < .25) return false;
  th.hit = 0; th.swing = dir * 1; sim.say('bell', h, { ...middle(th), id: th.id });
  if (th.on >= 1 && !th.time) return true;
  if (!th.duo) { ring(sim, th); return true; }
  const pair = sim.things.filter(q => q.type === 'bell' && q.duo && q.gate === th.gate); th.wait = sim.duoTime; th.on = Math.max(th.on, .5);
  if (pair.every(q => q === th || q.wait > 0 || q.on >= 1)) for (const q of pair) { q.wait = 0; ring(sim, q); }
  return true;
}
function ring(sim, th) {
  th.on = 1; th.left = th.time || 0;
  for (const q of sim.things) if (q.type === 'gate' && q.id === th.gate || q.type === 'bloom' && q.bell && (q.bell === th.id || q.bell === th.gate)) {
    if (!q.want) sim.say(q.type, null, { x: q.x, y: q.y, id: q.id, on: true });
    q.want = true; q.left = th.time ? Math.max(q.left, th.time) : Infinity; q.time = th.time || 0;
  }
}

function gong(sim, th, how, h) {
  if (how === 'wave' || !h || th.who === h.i || th.hit < .2) return false;
  th.hit = 0; const both = th.who >= 0 || sim.heroes.length < 2; sim.say('gong', h, { ...middle(th), n: both ? 2 : 1 });
  if (both) { th.on = 1; sim.finish(); } else { th.who = h.i; th.on = .5; th.left = sim.gongTime; }
  return true;
}

function cannon(sim, th, how, h) {
  if (how === 'wave' || th.rider < 0 || th.rider === h?.i) return false;
  th.left = 0; th.hit = 0; // выстрелит на своём шаге
  if (h) h.struck = [...h.struck, -1]; // тем же бацем вылетевшего друга не сбить с пути
  return true;
}
export { T };
