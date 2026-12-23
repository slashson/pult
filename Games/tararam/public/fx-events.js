// Что рисовать на каждое событие физики. k это набор кистей из fx.js: dust, paint, notes, stars, debris, wool, ring, slash, splat, lamp, shake, kick, stop, wave, stir
import { rnd, span, pick, KIND } from './fx-bits.js';
const TAU = Math.PI * 2, UP = -Math.PI / 2;
const GOLD = [1, .78, .28], CREAM = [1, .95, .8], PINK = [1, .4, .66], SKY = [.35, .82, 1], VIOLET = [.68, .45, 1], MINT = [.45, .92, .55], COLD = [.62, .7, 1], CORAL = [1, .45, .35], BRONZE = [1, .62, .25];
export const SHINE = [GOLD, PINK, SKY, VIOLET, MINT, CORAL];

export const ON = {
  step(k, e, h) {
    const run = e.power ?? 1, back = -Math.sign(h?.vx ?? 1); k.dust(e.x + back * 14, e.y - 8, 1, back * 90 * run, -50, 14, .26 + .2 * run); k.splat(e.x, e.y + 3, span(.3, .46), k.color(e.hero), .8, KIND.puddle); k.debris(e.x, e.y - 4, 2, UP + back * .7, .5, 120, 340 * run, .42);
    k.paint(e.x, e.y - 6, 3, UP + back * .8, .5, 160, 420 * run, .36, k.color(e.hero)); if (h?.power) k.notes(e.x, e.y - 20, 1, UP + back * .8, .5, 160, 300, .42, .8);
  },
  skid(k, e, h) { const d = Math.sign(h?.vx ?? 1) || 1; for (let i = 0; i < 5; i++) k.dust(e.x + d * (10 + i * 12), e.y - 10, 1, d * span(180, 420), -span(20, 150), 6, span(.3, .52)); k.debris(e.x + d * 24, e.y - 6, 8, UP + d * .8, .45, 240, 620, .6); k.paint(e.x + d * 24, e.y - 6, 7, UP + d * .9, .4, 260, 640, .45, k.color(e.hero)); k.kick(d * 5, 0); },
  jump(k, e) { for (const d of [-1, 1]) k.dust(e.x + d * 16, e.y - 6, 1, d * 210, -20, 6, .34); k.ring(e.x, e.y - 4, 16, 92, 24, .3, CREAM, .2).alpha = .7; k.paint(e.x, e.y - 8, 6, UP, .55, 180, 460, .36, k.color(e.hero)); k.debris(e.x, e.y - 4, 4, UP, .9, 160, 380, .42); },
  walljump(k, e) { const s = e.side ?? 1; for (let i = 0; i < 3; i++) k.dust(e.x + s * 24, e.y - 20 - i * 22, 1, -s * span(80, 200), span(-60, 120), 6, .34); const r = k.ring(e.x + s * 26, e.y - 44, 14, 86, 20, .3, CREAM, .3); r.turn = Math.PI / 2; k.paint(e.x + s * 24, e.y - 40, 8, s > 0 ? Math.PI + .5 : -.5, .6, 180, 480, .38, k.color(e.hero)); k.debris(e.x + s * 24, e.y - 40, 5, UP - s * .9, .7, 140, 360, .5); },
  land(k, e) {
    const p = e.power ?? .5; for (const d of [-1, 1]) for (let i = 0; i < 1 + p * 3; i++) k.dust(e.x + d * (12 + i * 16), e.y - 8, 1, d * span(160, 420) * (.5 + p), -span(10, 90), 6, (.24 + .28 * p) * span(.8, 1.2)); k.ring(e.x, e.y - 2, 20, 90 + 130 * p, 20 + 26 * p, .3 + .1 * p, k.color(e.hero), .18).alpha = .85;
    k.paint(e.x, e.y - 8, 4 + 12 * p, UP, 1.15, 180, 320 + 420 * p, .3 + .22 * p, k.color(e.hero)); k.debris(e.x, e.y - 4, 3 + 7 * p, UP, 1.1, 160, 300 + 340 * p, .45 + .2 * p); if (p > .6) { k.shake(.14 * p); k.kick(0, 9 * p); } k.stir(e.x, e.y - 40, 90, 1.05 + .55 * p);
  },
  glide(k, e) { if (e.on) { const r = k.ring(e.x, e.y - 118, 26, 96, 14, .35, CREAM, .34); r.alpha = .7; k.petals(e.x, e.y - 110, 5, UP, 1.2, 60, 200, .6); } },
  bac(k, e, h) {
    const d = e.dir ?? h?.face ?? 1, c = k.color(e.hero); k.slash(e.hero, e.x, e.y - 54, d, c); for (let i = 0; i < 3; i++) k.dust(e.x - d * (20 + i * 14), e.y - 14 - i * 26, 1, -d * span(80, 260), -30, 6, span(.24, .4));
    for (let i = 0; i < 6; i++) k.bits.tint(k.bits.add(KIND.streak, k.A.spark, e.x - d * span(0, 60), e.y - span(8, 100), d * span(500, 1100), 0, span(.7, 1.3), span(.14, .26)), CREAM); k.paint(e.x + d * 40, e.y - 54, 9, d > 0 ? 0 : Math.PI, .7, 300, 760, .42, c); k.kick(-d * 4, 0);
  },
  slap(k, e, h) { const c = k.color(e.hero), d = h ? Math.sign(e.x - h.x) || h.face : 1; hit(k, e.x, e.y, c, .72); k.debris(e.x, e.y, 6, d > 0 ? Math.PI : 0, 1, 200, 460, .55); k.shake(.2); k.kick(d * 9, 0); k.stop(.04); k.stir(e.x, e.y, 90, 1.35); },
  plukh(k, e) { const r = k.ring(e.x, e.y - 54, 84, 26, 18, .16, CREAM, .5); r.alpha = .8; k.stars(e.x, e.y - 60, 3, 50, .5); },
  splat(k, e) {
    const c = k.color(e.hero), { x, y } = e; k.ring(x, y - 2, 26, 330, 62, .5, c, .17); const r = k.ring(x, y - 2, 20, 230, 40, .42, CREAM, .15); r.age = -.05; k.splat(x, y, 1.3, c, .6, KIND.puddle); k.paint(x, y - 14, 26, UP, 1.2, 300, 980, .56, c); k.paint(x, y - 14, 10, UP, 1.1, 260, 900, .5, k.world.colors);
    // волна по земле: трава и камешки встают по очереди, всё дальше и ниже
    for (const d of [-1, 1]) for (let i = 0; i < 6; i++) { const q = x + d * (34 + i * 38 + span(-8, 8)), f = k.floor.at(q, y - 90, 0), t = i * .034, s = 1 - i * .13; if (Math.abs(f - y) > 170) break; if (k.world.tuft) k.bits.wait(k.bits.add(KIND.tuft, k.A.tuft, q, f + 9, 0, 0, s * span(.95, 1.35), span(.36, .5)), t); for (let j = 0; j < 2; j++) k.bits.wait(k.bits.add(KIND.chunk, k.A[pick(k.world.big)], q + span(-14, 14), f - 8, d * span(20, 190), -span(420, 960) * s, span(.4, .8) * (.6 + .4 * s), 1), t); k.bits.wait(k.puff(q, f - 12, d * span(90, 260), -span(60, 220), span(.55, .85) * s), t); }
    k.shake(.42); k.kick(0, 26); k.stop(.05); k.wave(x, y, .5, .8, 420); k.stir(x, y - 40, 160, 1.9);
  },
  ball(k, e) { if (e.on) { const r = k.ring(e.x, e.y - 40, 70, 34, 15, .2, k.color(e.hero), 1); r.arc = .7; r.alpha = .8; k.dust(e.x, e.y - 6, 2, 0, -20, 26, .24); } },
  boing(k, e) {
    const p = e.power ?? 1, { x, y } = e; for (let i = 0; i < 3; i++) { const r = k.ring(x, y - i * 20, 24, 150 + i * 46 + 60 * p, 34 - i * 6, .42, i ? SHINE[i] : k.color(e.by ?? 0), .3); r.age = -i * .055; r.rise = 150 + i * 60; } k.splat(x, y, .7, k.color(e.by ?? 0), .3);
    k.notes(x, y - 10, 7, UP, .7, 380, 900, .62, .9); k.paint(x, y, 18, UP, 1, 300, 900, .5, k.color(e.hero)); for (let i = 0; i < 9; i++) k.bits.tint(k.bits.add(KIND.streak, k.A.spark, x + span(-46, 46), y - span(0, 40), 0, -span(700, 1500), span(.8, 1.5), span(.18, .34)), CREAM);
    k.stars(x, y - 20, 5, 90, .7); k.shake(.2 * p); k.kick(0, 14); k.stop(.04); k.wave(x, y, .4, .55, 300); k.stir(x, y, 120, 1.7);
  },
  head(k, e) { k.ring(e.x, e.y, 18, 120, 24, .34, k.color(e.by ?? 0), .3); k.stars(e.x, e.y - 14, 4, 60, .55); k.notes(e.x, e.y, 2, UP, .7, 260, 460, .5, .7); k.paint(e.x, e.y, 8, UP, 1.1, 200, 520, .38, k.color(e.hero)); k.stir(e.x, e.y, 90, 1.3); },
  shot(k, e, h) {
    const d = e.dir ?? h?.face ?? 1, y = e.y - 44, c = k.color(e.hero); const r = k.ring(e.x - d * 20, y, 26, 190, 44, .36, CREAM, .34); r.turn = Math.PI / 2; const q = k.ring(e.x - d * 44, y, 20, 130, 30, .34, c, .34); q.turn = Math.PI / 2; q.age = -.05; hit(k, e.x - d * 30, y, c, .9);
    for (let i = 0; i < 6; i++) k.puff(e.x - d * 30, y + span(-30, 30), -d * span(160, 640), span(-120, 90), span(.36, .62)); k.notes(e.x, y, 6, d > 0 ? Math.PI : 0, .8, 260, 700, .55, .8); k.lamp(e.x, y, 420, CREAM, .7, .3); k.shake(.34); k.kick(-d * 22, 0); k.stop(.06); k.wave(e.x, y, .4, .7, 360); k.stir(e.x, y, 120, 1.7);
  },
  shotwall(k, e) { const s = e.side ?? 1, c = k.color(e.hero); hit(k, e.x, e.y, c, 1.15); const r = k.ring(e.x, e.y, 24, 240, 50, .4, c, .32); r.turn = Math.PI / 2; for (let i = 0; i < 5; i++) k.puff(e.x, e.y + span(-60, 60), -s * span(120, 480), span(-160, 60), span(.4, .7)); k.chunks(e.x, e.y, 9, s > 0 ? Math.PI : 0, .9, 240, 720, .7); k.shake(.4); k.kick(s * 24, 0); k.stop(.06); k.wave(e.x, e.y, .4, .7, 380); k.stir(e.x, e.y, 140, 1.9); },
  shove(k, e) { hit(k, e.x, e.y - 60, k.color(e.by ?? e.hero), .62); k.dust(e.x, e.y - 10, 3, -(e.dir ?? 1) * 160, -30, 20, .32); k.stars(e.x, e.y - 90, 3, 50, .5); k.shake(.12); k.stop(.035); },
  note(k, e) {
    const c = GOLD, big = e.big; k.fly(e.x, e.y, big); k.bits.tint(k.bits.add(KIND.star, k.A.star, e.x, e.y, 0, 0, big ? 2.1 : 1.05, big ? .5 : .32), CREAM); const r = k.ring(e.x, e.y, 12, big ? 150 : 58, big ? 28 : 11, big ? .42 : .26, c, 1); r.alpha = .9; r.lay = 0;
    for (let i = 0; i < (big ? 12 : 4); i++) k.bits.tint(k.bits.add(KIND.speck, k.A.blobG, e.x, e.y, Math.cos(i * 2.4 + e.x) * span(120, 340), Math.sin(i * 2.4 + e.x) * span(120, 340) - 60, span(.16, .34), span(.25, .45)), [1, 1, 1]);
    if (big) { k.notes(e.x, e.y, 9, UP, 3.1, 260, 620, .6, 1); k.stars(e.x, e.y, 8, 130, .7); k.lamp(e.x, e.y, 380, c, .5, .5); k.shake(.1); k.stir(e.x, e.y, 90, 1.9); }
  },
  foe(k, e) { // хлопок: синяя тишина лопается, наружу ноты
    const c = k.color(e.hero ?? 0), { x, y } = e; k.splat(x, y, 1, [.42, .4, .95], .22); hit(k, x, y, c, .8); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + rnd(); k.bits.tint(k.puff(x + Math.cos(a) * 20, y + Math.sin(a) * 16, Math.cos(a) * span(160, 380), Math.sin(a) * span(120, 300) - 40, span(.34, .58)), [.72, .72, 1]); }
    k.wool(x, y, 5, UP, 1.6, 160, 480, .55); k.notes(x, y, e.how === 'wave' ? 2 : 4, UP, .9, 300, 640, .6, 1); k.stars(x, y, 4, 80, .6); if (e.how !== 'wave') { k.shake(.2); k.kick((e.dir ?? 0) * 10, 6); k.stop(.05); } k.stir(x, y, 110, 1.6);
  },
  shield(k, e, h) { const d = h ? Math.sign(e.x - h.x) || 1 : 1, r = k.ring(e.x, e.y, 26, 116, 26, .28, COLD, .4); r.turn = Math.PI / 2; k.wool(e.x, e.y, 6, d > 0 ? Math.PI : 0, .9, 160, 420, .5); k.kick(d * 7, 0); k.stop(.03); },
  break(k, e) {
    const { x, y } = e, d = e.dir ?? 1; for (let i = 0; i < 16; i++) k.bits.tint(k.puff(x + span(-40, 40), y + span(-120, 130), d * span(-120, 900), span(-420, 160), span(.5, 1.15)), [.86, .88, 1]); k.wool(x, y, 16, d > 0 ? 0 : Math.PI, 1.3, 300, 1300, .85, 130); k.plumes(x, y, 16, d > 0 ? 0 : Math.PI, 1.4, 300, 1500, .85, 130);
    hit(k, x - d * 20, y, k.color(e.hero ?? 0), 1.15); if (e.hard) k.chunks(x, y, 8, d > 0 ? 0 : Math.PI, 1, 200, 700, .7); k.notes(x, y, 4, UP, 1.2, 200, 520, .6, 1.1); k.shake(e.hard ? .45 : .28); k.kick(d * 18, 0); k.stop(e.hard ? .07 : .05); k.wave(x, y, .4, .6, 360); k.stir(x, y, 150, 2);
  },
  crack(k, e) { k.wool(e.x, e.y, 5, UP, 1.5, 100, 320, .45); k.plumes(e.x, e.y, 3, UP, 1.5, 100, 300, .6); const r = k.ring(e.x, e.y, 16, 90, 20, .26, COLD, .4); r.turn = Math.PI / 2; k.shake(.12); k.stop(.03); },
  cage(k, e) {
    const { x, y } = e; k.beams(x, y, 12, 560, 1.1, GOLD, .75); for (let i = 0; i < 4; i++) { const r = k.ring(x, y, 20, 220 + i * 120, 46 - i * 7, .6 + i * .08, SHINE[i], 1); r.age = -i * .08; } k.bits.tint(k.bits.add(KIND.flash, k.A.glow, x, y, 0, 0, 1.5, .3), CREAM); k.splat(x, y, 2, 'G', .3); k.bits.wait(k.splat(x, y, 1.5, 'P', .28), .05);
    k.notes(x, y, 16, UP, 3.14, 300, 980, .78, 1.7); k.paint(x, y, 20, UP, 3.1, 300, 860, .5, k.world.colors); k.stars(x, y, 12, 190, .85); k.petals(x, y, 12, UP, 3.1, 260, 720, .8); k.chunks(x, y, 4, UP, 2, 200, 460, .4); k.lamp(x, y, 760, GOLD, .8, 1); k.shake(.26); k.stop(.06); k.wave(x, y, .7, .9, 700); k.stir(x, y, 160, 1.95);
  },
  drum(k, e) { const p = e.power ?? .6, { x, y } = e; for (let i = 0; i < 2 + p * 2; i++) { const r = k.ring(x, y - 4, 30, 150 + i * 50, 30 - i * 5, .36, i ? CREAM : CORAL, .24); r.age = -i * .05; r.rise = 90 * i; } k.dust(x, y - 8, 4, 0, -160, 50, .3); k.notes(x, y, 2 + p * 4, UP, .5, 360, 820, .55, .8); k.paint(x, y, 8 + p * 8, UP, .8, 260, 760, .42, k.color(e.hero)); k.kick(0, 14 * p); k.shake(.12 * p); k.wave(x, y, .3, .4, 240); k.stir(x, y - 30, 110, 1.4 + .3 * p); },
  spring(k, e, h) { ON.drum(k, { ...e, power: e.power ?? .7 }, h); },
  grind(k, e) { k.stars(e.x, e.y, 2, 40, .5); for (let i = 0; i < 10; i++) k.sparkle(e.x, e.y - 2, UP + span(-1.3, 1.3), span(200, 620)); },
  pipein(k, e) { const r = k.ring(e.x, e.y - 50, 130, 20, 26, .26, SKY, 1); r.arc = .8; const q = k.ring(e.x, e.y - 50, 180, 24, 18, .32, CREAM, 1); q.arc = .6; k.stir(e.x, e.y - 40, 80, 1.2); },
  pipeout(k, e, h) { const a = h && (h.vx || h.vy) ? Math.atan2(h.vy, h.vx) : UP, c = k.color(e.hero), r = k.ring(e.x, e.y - 50, 24, 170, 40, .36, GOLD, .34); r.turn = a + Math.PI / 2; for (let i = 0; i < 7; i++) k.puff(e.x, e.y - 50, Math.cos(a) * span(100, 620) + span(-80, 80), Math.sin(a) * span(100, 620), span(.36, .62)); k.notes(e.x, e.y - 50, 9, a, .5, 360, 1000, .62, 1); k.paint(e.x, e.y - 50, 12, a, .5, 400, 1000, .5, c); k.kick(-Math.cos(a) * 12, -Math.sin(a) * 12); k.shake(.18); k.stir(e.x, e.y - 50, 110, 1.7); },
  bell(k, e) { for (let i = 0; i < 4; i++) { const r = k.ring(e.x, e.y, 40, 260 + i * 60, 30 - i * 4, .7, i % 2 ? CREAM : GOLD, .92); r.age = -i * .12; r.alpha = .85; } k.stars(e.x, e.y, 9, 120, .8); k.notes(e.x, e.y, 5, UP, 1.6, 200, 520, .62, 1.2); k.lamp(e.x, e.y, 460, GOLD, .7, .6); k.bits.tint(k.bits.add(KIND.flash, k.A.glow, e.x, e.y, 0, 0, 1.1, .3), GOLD); k.shake(.1); k.stop(.04); k.wave(e.x, e.y, .8, .6, 420); k.stir(e.x, e.y, 110, 2); },
  gate(k, e) { for (let i = 0; i < 6; i++) k.puff(e.x + span(-40, 40), e.y - 10, span(-160, 160), -span(20, 200), span(.3, .52)); k.debris(e.x, e.y - 8, 6, UP, 1, 160, 420, .5); k.kick(0, 8); k.stir(e.x, e.y - 80, 100, 1.6); },
  bloom(k, e) { if (!e.on || !k.near(e.x, e.y, 200)) return; k.petals(e.x, e.y - 20, 8, UP, 1.2, 160, 460, .7); k.stars(e.x, e.y - 30, 2, 60, .45); },
  crumble(k, e) { for (let i = 0; i < 5; i++) k.puff(e.x + span(-60, 60), e.y, span(-50, 50), span(-20, 120), span(.3, .5)); k.chunks(e.x, e.y, 9, Math.PI / 2, 1.4, 40, 220, .6); },
  checkpoint(k, e) { // метроном: щелчок волной вверх, ноты спиралью
    const { x, y } = e; for (let i = 0; i < 4; i++) { const r = k.ring(x, y - 40 - i * 34, 30, 190 - i * 24, 32 - i * 5, .6, [SKY, GOLD, PINK, CREAM][i], .34); r.age = -i * .09; r.rise = 170; } k.beams(x, y - 90, 9, 440, .9, SKY, .55);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU * 2; k.bits.wait(k.note(x + Math.cos(a) * 60, y - 20 - i * 9, Math.cos(a) * 190, -span(300, 560), .62, 1.4), i * .025); } k.stars(x, y - 110, 9, 120, .75); k.petals(x, y - 60, 8, UP, 1.4, 200, 520, .8); k.lamp(x, y - 90, 640, SKY, .8, .9); k.wave(x, y - 60, .7, .5, 640); k.stir(x, y - 60, 140, 2.7);
  },
  gong(k, e) {
    const { x, y } = e, two = e.n > 1; for (let i = 0; i < (two ? 6 : 4); i++) { const r = k.ring(x, y, 60, 420 + i * 190, 74 - i * 8, .85 + i * .09, i % 2 ? CREAM : i % 4 ? BRONZE : GOLD, .96); r.age = -i * .11; } k.beams(x, y, 16, 820, 1.4, GOLD, .7); k.bits.tint(k.bits.add(KIND.flash, k.A.glow, x, y, 0, 0, 2, .4), GOLD);
    k.stars(x, y, 14, 240, 1); k.notes(x, y, two ? 26 : 14, UP, 3.1, 340, 1200, .8, 1.8); k.lamp(x, y, 1000, GOLD, .9, 1.2); k.shake(two ? .6 : .42); k.kick(0, 18); k.stop(.07); k.wave(x, y, 1, 1.4, 1100); k.wave(x, y, .8, 1, 900, -.18); k.stir(x, y, 180, two ? 4.5 : 3.4);
  },
  win(k, e) { k.party(e.x, e.y - 260, 130, .8); k.rain(90, 1.6); k.flash(.25, CREAM); },
  powerend(k, e, h) { for (const q of k.heroes) { k.ring(q.x, q.y - 52, 90, 24, 20, .35, CREAM, 1).alpha = .7; k.dust(q.x, q.y - 40, 3, 0, -60, 40, .34); } },
  hurt(k, e) { // тишина: кольцо сжимается внутрь, цвет гаснет, ноты сыплются
    const x = e.x, y = e.y - 52; const r = k.ring(x, y, 210, 30, 54, .3, [.34, .32, .85], 1); r.alpha = .95; k.splat(x, y, 1.15, [.36, .34, .9], .28); k.bits.tint(k.bits.add(KIND.star, k.A.star, x, y, 0, 0, 2, .26), CREAM); k.paint(x, y, 14, UP, 2.4, 240, 700, .46, k.color(e.hero)); k.wool(x, y, 5, UP, 1.6, 160, 420, .5); k.notes(x, y, 3, UP, 1.4, 160, 380, .5, .9);
    k.shake(.46); k.stop(.07); k.punch(.35); k.wave(x, y, .5, -.9, 420);
  },
  bubble(k, e) { const x = e.x, y = e.y - 52; const r = k.ring(x, y, 24, 104, 16, .32, [.75, .95, 1], 1); r.alpha = .8; for (let i = 0; i < 12; i++) { const a = rnd() * TAU; k.bits.add(KIND.bubble, k.A.bub, x + Math.cos(a) * 60, y + Math.sin(a) * 60, Math.cos(a) * span(40, 190), Math.sin(a) * span(40, 190), span(.2, .62), span(.6, 1.4)); } },
  pop(k, e) { // пузырь лопнул: плёнка клочьями, брызги, радуга
    const { x, y } = e; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + span(-.2, .2), v = span(220, 520); k.bits.turn(k.bits.add(KIND.film, pick([k.A.film1, k.A.film2]), x + Math.cos(a) * 62, y + Math.sin(a) * 62, Math.cos(a) * v, Math.sin(a) * v - 60, span(.6, 1), span(.35, .6)), a + Math.PI / 2, span(-5, 5)); }
    const r = k.ring(x, y, 70, 190, 18, .34, [.78, .96, 1], 1), q = k.ring(x, y, 60, 150, 12, .3, PINK, 1); r.alpha = .9; q.age = -.03; for (let i = 0; i < 26; i++) { const a = rnd() * TAU, v = span(200, 760); k.bits.tint(k.bits.add(KIND.drop, k.A.dropW, x + Math.cos(a) * 58, y + Math.sin(a) * 58, Math.cos(a) * v, Math.sin(a) * v - 120, span(.24, .5), span(.5, .9)), [.62, .92, 1]); }
    for (let i = 0; i < 7; i++) { const a = rnd() * TAU; k.bits.add(KIND.bubble, k.A.bub, x + Math.cos(a) * 70, y + Math.sin(a) * 70, Math.cos(a) * 120, Math.sin(a) * 120, span(.2, .44), span(.5, 1.1)); } k.stars(x, y, 6, 90, .7); k.notes(x, y, 4, UP, 1.6, 260, 520, .55, .9); k.shake(.14); k.stop(.035); k.wave(x, y, .35, .7, 260); k.stir(x, y, 100, 1.6);
  },
  respawn(k, e) { k.fade(0, .4); k.beams(e.x, e.y - 50, 8, 300, .7, CREAM, .5); k.ring(e.x, e.y - 4, 20, 150, 28, .45, k.color(e.hero), .28); k.stars(e.x, e.y - 60, 6, 80, .6); k.dust(e.x, e.y - 8, 3, 0, -40, 40, .34); k.stir(e.x, e.y - 40, 120, 1.6); },
  wipe(k) { k.fade(1, .32, .62); k.punch(.3); },
  rewind(k) { k.punch(.5); k.fade(0, .45); },
  ready(k) { k.gather(); for (const h of k.heroes) { k.beams(h.x, h.y - 60, 10, 380, .8, GOLD, .6); const r = k.ring(h.x, h.y - 54, 24, 200, 38, .5, GOLD, 1), q = k.ring(h.x, h.y - 54, 20, 150, 24, .45, k.color(h.i), 1); q.age = -.08; r.alpha = .95; k.stars(h.x, h.y - 60, 8, 110, .8); k.notes(h.x, h.y - 60, 8, UP, 3.1, 260, 640, .6, .9); k.stir(h.x, h.y - 40, 110, 1.8); } k.flash(.12, GOLD); },
  five(k, e) { k.five(e.x, e.y); },
  tararam(k, e) { k.boom(e.x, e.y); },
};
// Всё, чего нет в таблице (события боссов): хлопок по силе
export const other = (k, e) => { if (!e.x && !e.y) return; const p = Math.min(1.4, e.power ?? .7); hit(k, e.x, e.y, 'G', p); k.ring(e.x, e.y, 30, 260 * p, 44 * p, .45, CREAM, 1); k.shake(.3 * p); };

// Удар: клякса, белая искра в сердце, кольцо, брызги
function hit(k, x, y, c, s) {
  k.splat(x, y, s, c, .2); k.bits.tint(k.bits.add(KIND.star, k.A.star, x, y, 0, 0, 1.9 * s, .2), CREAM); k.bits.tint(k.bits.add(KIND.flash, k.A.glow, x, y, 0, 0, .75 * s, .14), CREAM); const r = k.ring(x, y, 22 * s, 135 * s, 24 * s, .27, CREAM, 1); r.alpha = .85; r.wob = .8; k.paint(x, y, 12 * s, 0, 3.14, 260, 760, .44 * s, c); k.stars(x, y, 3, 70 * s, .5);
}
