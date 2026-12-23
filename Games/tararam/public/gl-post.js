// Обработка готового кадра: сияние в пять размеров, волны от ударов, рывок камеры, цвет
import { DOWN_FS, UP_FS, FINAL_FS } from './gl-shaders.js';

export function createPost(G) {
  const down = G.program(null, DOWN_FS, 'сияние вниз'), up = G.program(null, UP_FS, 'сияние вверх'), final = G.program(null, FINAL_FS, 'кадр'), steps = [], scene = G.target(4, 4, { wrap: G.gl.MIRRORED_REPEAT });
  return {
    scene,
    size(w, h) { scene.size(w, h); let a = w, b = h; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); if (steps[i]) steps[i].size(a, b); else steps[i] = G.target(a, b); } },
    render(noise, o) {
      G.blend(null); let from = scene; steps.forEach((s, i) => { G.into(s); G.full(down, { t: from, px: [1 / from.w, 1 / from.h], uFirst: i ? 0 : o.threshold ?? .82 }); from = s; });
      G.blend('add'); for (let i = steps.length - 1; i; i--) { const a = steps[i], b = steps[i - 1]; G.into(b); G.full(up, { t: a, px: [1 / a.w, 1 / a.h], uK: .85 }); }
      G.blend(null); G.into(null); const wave = new Float32Array(24); (o.waves ?? []).slice(0, 6).forEach((w, i) => wave.set(w, i * 4));
      G.full(final, { t: scene, uBloom: steps[0], uNoise: noise, uRes: [scene.w, scene.h], uTime: o.time, uAspect: scene.w / scene.h, uPunch: o.punch ?? 0, uFlash: o.flash ?? 0, uFlashC: o.flashColor ?? [1, .97, .88], uVig: o.vignette ?? .5, uGrain: o.grain ?? .03, uBloomK: o.bloom ?? .16, uSat: o.sat ?? 1.08, uFade: o.fade ?? 0, uLift: o.lift ?? [.012, .008, .03], uGain: o.gain ?? [1, 1, 1], uWaves: Math.min(6, o.waves?.length ?? 0), uWave: wave, uSpeed: o.speed ?? [0, 0] });
    },
  };
}
