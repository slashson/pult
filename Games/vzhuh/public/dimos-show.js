// Новогодняя ночь в «Квартире DiMos»: три круга, три света. Первый круг вечер, второй вечеринка, на последнем гаснет свет: луна, салют, фары и неон.
// Здесь крутятся числа SHOW из dimos-light.js, прожекторы сцены (они светят на машинки), туман и отделка кадра. Круг берём у первого из людей (live.lap).
import * as T from './lib/three.js';
import { NOISE } from './light.js';
import { C, clamp, mix, smooth } from './world-kit.js';
import { SHOW, SHOT, TICK, HEAD, HEADV, GLOW, TAP, SPOTS, GRAIN } from './dimos-light.js';

const COLORS = ['#ff5a4d', '#3fa9f0', '#ffc83a', '#4fc06a', '#9a6be0', '#ff8ac0', '#38c8c0', '#ff9a3c'], NIGHT = { fog: C('#0b0d26'), haze: C('#1a2050'), lamp: C('#a9b8ff') };
const css = i => typeof document === 'undefined' ? '' : getComputedStyle(document.documentElement).getPropertyValue(`--player-${i + 1}`).trim();
// Свет гаснет, моргнув два раза. k: сколько прошло от второго круга к третьему, 0…1 (это две секунды)
const flicker = k => k < .16 ? 1 : k < .34 ? mix(1, .12, smooth(k, .16, .2)) : k < .5 ? mix(.12, .85, smooth(k, .34, .38)) : mix(.85, 0, smooth(k, .5, .56));
export const hue = (x, c = new T.Color()) => c.setRGB(.5 + .5 * Math.cos(TAU * x), .5 + .5 * Math.cos(TAU * x + 2.1), .5 + .5 * Math.cos(TAU * x + 4.2));
const TAU = Math.PI * 2;

// Числа шоу и функции света нужны каждому материалу мира: лампы считаются в вершинах (GLOW), остальное в точках. На улице (out_ из AIR) даль синяя, а не кремовая
function wire(w) {
  const seen = new Set(), glow = GLOW(w.air.scale), pics = { spots_: { value: SPOTS() }, grain_: { value: GRAIN() } }; w.group.traverse(o => { for (const m of [].concat(o.material ?? [])) { if (!m.isMeshLambertMaterial) continue; if (m.defines?.MIRROR || m.defines?.GLASS) o.receiveShadow = false; if (seen.has(m)) continue; seen.add(m); const dress = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => { dress(s, r); Object.assign(s.uniforms, SHOW, pics); s.vertexShader = s.vertexShader.replace('varying vec3 vAt;', `varying vec3 vAt;${HEADV}`).replace('#include <fog_vertex>', `#include <fog_vertex>\n${glow}`);
      s.fragmentShader = s.fragmentShader.replace(NOISE, `${NOISE}\n${HEAD}`).replace('void main() {', `${TAP}void main() {`).replace('getShadow( directionalShadowMap', 'tap_( directionalShadowMap').replace('mix(gl_FragColor.rgb,mix(fogColor,haze_.rgb,', 'mix(gl_FragColor.rgb,mix(mix(fogColor,vec3(.030,.040,.125),out_),mix(haze_.rgb,vec3(.10,.09,.20),out_),'); }; } });
}
export function show(w, theme) {
  const { calm } = w, { look } = theme, S = SHOW, rest = { cut: look.glow.cut, power: look.glow.power, sat: look.grade.sat, edge: look.grade.edge, deep: look.grade.deep }, fogs = C(theme.fog[0]).clone(), haze = new T.Vector4(), tint = new T.Color(), spot = {}, front = { value: 1 }; let lamps = null, fog = null, on = null;
  const state = { on: 1, party: 0, night: 0, tick: 60, shot: 0, age: 9, over: false }; // читают кот, шары и прочее живое
  w.tick((time, live) => {
    if (!lamps) { lamps = w.group.children.filter(o => o.isLight).map(o => ({ o, power: o.intensity, color: o.color.clone(), ground: o.groundColor?.clone() })); if (!lamps.length) lamps = null; else { wire(w); haze.copy(w.air.u.haze_.value); } }
    const { lap, race } = live, first = clamp(lap), last = clamp(lap - 1);
    state.on = calm ? mix(mix(1, .4, first), 0, last) : (last > 0 ? .36 * flicker(last) : mix(1, .36, first)); state.party = first * (1 - smooth(last, .2, .7)); state.night = smooth(last, .5, .72);
    const { night, party } = state; S.on_.value = state.on; S.party_.value = party; S.night_.value = night; S.spin_.value.set(Math.cos(time * .12), Math.sin(time * .12));
    // Залп салюта: вспышка быстро загорается и мягко гаснет, реже раза в секунду
    const n = Math.floor(time / SHOT), age = time - n * SHOT, power = calm ? .22 : Math.min(1, age * 9) * Math.exp(-2.5 * age); state.shot = n; state.age = age; S.shot_.value.set(calm ? 2 : n, calm ? .5 : age); hue((calm ? .1 : n * .37) + .08, tint); const fire = (.35 * party + night) * power; S.bang_.value.set(tint.r * fire, tint.g * fire, tint.b * fire);
    // Прожекторы сцены: ночью вполсилы и холоднее, но машинки видно всегда
    const dim = mix(mix(1, .86, party), .6, night); S.lamp_.value = dim; for (const q of lamps ?? []) { q.o.intensity = q.power * dim; q.o.color.copy(q.color).lerp(NIGHT.lamp, .45 * night); if (q.ground) q.o.groundColor.copy(q.ground).lerp(NIGHT.lamp, .3 * night); }
    fog ??= w.group.parent?.fog; if (fog) fog.color.copy(fogs).lerp(NIGHT.fog, Math.max(night, party * .75)); { const k = Math.max(night, party * .75), a = NIGHT.haze; w.air.u.haze_.value.set(mix(haze.x, a.r, k), mix(haze.y, a.g, k), mix(haze.z, a.b, k), haze.w); }
    look.glow.power = mix(mix(rest.power, .4, party), .5, night); look.glow.cut = mix(mix(rest.cut, .84, party), .76, night); look.grade.sat = mix(mix(rest.sat, 1.1, party), 1.12, night); look.grade.edge = mix(mix(rest.edge, .28, party), .36, night); look.grade.deep = mix(rest.deep, .04, Math.max(party, night));
    // Машинки: где, куда смотрят, чем светят
    const dark = Math.max(night, party * .3); race?.karts.forEach((k, i) => { if (i > 7) return; const p = race.track.place(k.s, k.d, k.up || 0, spot, k.lane || 0), a = p.a + (k.h || 0), K = race.track.scale; S.cars_.value[i].set(p.x / K, p.y / K, p.z / K, k.spin > 0 ? .4 : 1); S.nose_.value[i].set(Math.sin(a), -Math.cos(a), 0, 0);
      const c = live.colors?.[i] ?? (css(i) || COLORS[i]); if (S.tone[i] !== c) { S.tone[i] = c; S.paint[i] = new T.Color(c).getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace); } const q = S.paint[i], boost = k.boost > 0 ? 1.7 : 1; S.neon_.value[i].set(q.r, q.g, q.b).multiplyScalar(1.15 * boost); });
    // Сколько до полуночи: ноль, когда первый из людей у финиша
    if (race) { const men = race.karts.filter(k => k.human && !k.gone), k = (men.length ? men : race.karts).reduce((a, b) => b.s > a.s ? b : a), left = (race.finish - k.s) / race.track.length; state.tick = k.finished !== null || left <= 0 ? 0 : Math.max(1, Math.ceil(left * 40)); state.over = state.tick === 0; TICK.value = Math.min(99, state.tick); }
  });
  w.show = state; Object.assign(look.glow, { cut: rest.cut, power: rest.power }); return state;
}
