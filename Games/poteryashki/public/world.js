// Миры «Потеряшек»: фон с параллаксом, твёрдое, передний план
import { createStrip, seedOf, sheet, alpha, rad, lin } from './world-kit.js';
import { createTerrain } from './world-terrain.js';
import * as bath from './world-bath.js';
import * as balcony from './world-balcony.js';
import * as room from './world-room.js';
import * as kitchen from './world-kitchen.js';
import * as dream from './world-dream.js';

const THEMES = { bath, balcony, room, kitchen, dream };

export function createWorld(level, { calm = false } = {}) {
  const theme = THEMES[level.theme] ?? bath, seed = seedOf(level.id), width = level.cols * 60, lift = Math.max(0, level.rows * 60 - 1080);
  const scene = theme.createScene({ seed, width, lift, calm }), strips = scene.layers.map(l => l.paint && createStrip(l, { width, lift }));
  const nearby = scene.near && createStrip(scene.near, { width, lift });
  const terrain = createTerrain(level, theme.look, { calm }), job = { free: true };
  let shade = null, dawnNow = 0;

  return {
    lights: (cam, t) => (scene.lights ?? theme.lights)?.(cam, calm ? t * .4 : t, { width, lift }) ?? [], // огни фона для общей обработки
    back(ctx, cam, t, dawn = 0) {
      job.free = true; dawnNow = dawn;
      const time = calm ? t * .4 : t;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cam.w, cam.h); ctx.clip();
      scene.sky(ctx, cam, time, dawn);
      scene.layers.forEach((l, i) => {
        strips[i]?.draw(ctx, cam, dawn, job);
        if (l.live) { ctx.save(); ctx.translate(-cam.x * l.p, -(cam.y - lift) * (l.pv ?? l.p)); l.live(ctx, { x0: cam.x * l.p, x1: cam.x * l.p + cam.w, y0: (cam.y - lift) * (l.pv ?? l.p), t: time, dawn, w: cam.w, h: cam.h }); ctx.restore(); }
      });
      ctx.restore();
    },
    terrain(ctx, cam, t, scale = 1) { terrain.draw(ctx, cam, t, scale, job); },
    front(ctx, cam, t) {
      const time = calm ? t * .4 : t;
      nearby?.draw(ctx, cam, dawnNow, job);
      scene.front?.(ctx, cam, time, dawnNow);
      if (!shade || shade.w !== cam.w) { // виньетка: мягкая, поэтому хватает четверти размера
        const c = sheet(cam.w / 4, cam.h / 4), g = c.getContext('2d'); g.scale(.25, .25);
        g.save(); g.translate(cam.w / 2, cam.h * .52); g.scale(cam.w / cam.h, 1);
        g.fillStyle = rad(g, 0, 0, cam.h * .78, [0, alpha(theme.look.shadow, 0)], [.6, alpha(theme.look.shadow, 0)], [.85, alpha(theme.look.shadow, .24)], [1, alpha(theme.look.shadow, .52)]); g.fillRect(-cam.w, -cam.h, cam.w * 2, cam.h * 2); g.restore();
        g.fillStyle = lin(g, 0, 0, 0, 130, alpha(theme.look.shadow, .3), alpha(theme.look.shadow, 0)); g.fillRect(0, 0, cam.w, 130);
        shade = { c, w: cam.w };
      }
      ctx.globalAlpha = 1 - dawnNow * .4; ctx.drawImage(shade.c, 0, 0, cam.w, cam.h); ctx.globalAlpha = 1;
    },
  };
}
