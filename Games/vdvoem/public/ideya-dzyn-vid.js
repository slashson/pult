// Картинка к «Дзыню»: у каждого в руке рюмка, на чоканье кольцо по воздуху, брызги и надпись, наверху колокол.
import * as T from './lib/three.js';
import { AT } from './chernovik-pravila.js';
import { inoeOf } from './inoe.js';
import { KIND, both, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { BELL, FROM, IN, OUT, ROOF, SHELVES, TO } from './ideya-dzyn.js';
const { sin, cos, min, max, PI, exp } = Math;
export function makeView(group, m) {
  stand(group); const t = m.T, X = t.X - AT, Z = t.Z, z = t.zone, H = heap();
  // Рама из двух линеек, полки висят на верёвках
  H.set('#dcb670', z); for (const u of [-7.3, 7.3]) H.box(X + u - .5, X + u + .5, ROOF, ROOF + .5, Z + FROM - 2, Z + TO + 2, KIND.wood, { off: '' }); for (const w of [FROM + .4, BELL.w, TO - .4]) H.box(X - 8.4, X + 8.4, ROOF + .5, ROOF + .9, Z + w - .45, Z + w + .45, KIND.wood, { off: '' });
  H.set('#a08a62', z); for (const [s, y] of SHELVES) for (const u of [IN + .3, OUT - .3]) for (const w of [FROM + .4, TO - .4]) H.cord([[X + s * u, y - .3, Z + w], [X + s * u, ROOF + .5, Z + w]], .07, KIND.plain); H.cord([[X, BELL.y + 2, Z + BELL.w], [X, ROOF + .6, Z + BELL.w]], .1, KIND.plain); group.add(H.mesh());
  const bell = new T.Group(), B = heap().set('#d9a63e', z), prof = [[1.45, -1.25], [1.12, -.75], [.92, -.1], [.82, .5], [.55, .95], [.16, 1.15]]; for (let i = 0; i < prof.length - 1; i++) B.post(0, prof[i][1], prof[i + 1][1], 0, prof[i][0], 26, KIND.plain, { r1: prof[i + 1][0], smooth: true, off: 'ud' }); B.set('#8a6424', z).ball(0, -1.2, 0, .34, KIND.plain, { n: 14 }).cord([[0, -1, 0], [0, .9, 0]], .06, KIND.dark).cord([[0, 1.1, 0], [0, 2, 0]], .1, KIND.dark); bell.add(B.mesh(both())); bell.position.set(X, BELL.y + 2, -(Z + BELL.w)); bell.children[0].position.y = -2; group.add(bell);
  // Рюмка: ножка, чашечка и жёлтое внутри
  const glass = () => { const g = new T.Group(), q = heap().set('#eef4f6', z).post(0, -.5, -.44, 0, .26, 18, KIND.crayon, { smooth: true }).post(0, -.44, -.06, 0, .05, 10, KIND.crayon, { smooth: true }).post(0, -.06, .1, 0, .09, 18, KIND.crayon, { r1: .27, smooth: true, off: 'ud' }).post(0, .1, .52, 0, .27, 18, KIND.crayon, { r1: .33, smooth: true, off: 'ud' }).set('#e3a33c', z).post(0, -.02, .36, 0, .11, 18, KIND.crayon, { r1: .3, smooth: true }); g.add(q.mesh(both())); group.add(g); return g; };
  const glasses = [glass(), glass()], hands = [], held = [0, 0], swing = [0, 0], word = stickers().put('dzyn', { at: [0, -1.2, 0], w: 6.4, up: true, zone: z, own: 1 }).mesh(), pow = stickers().put('pow', { at: [0, -2.6, 0], w: 5.2, up: true, zone: z, own: 1 }).mesh(); group.add(pow, word); word.renderOrder = 3; pow.renderOrder = 2;
  const V = new T.Vector3(), W = new T.Vector3(), M = new T.Vector3(), show = { t: 9, x: X, y: -40, z: 0 }; let clock = 0, sway = 0;
  const draw = (dt, people) => {
    clock += dt; for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'gotovo') for (const s of [-4, 0, 4]) burst(X + s, BELL.y - 5, Z + BELL.w, { color: t.color, more: '#e8c35a', up: 9, wide: 8, n: 26, life: 2.2 }); else if (e.e === 'dzyn') { Object.assign(show, { t: 0, x, y: e.y, z: e.z, n: e.n }); burst(x, e.y, e.z, { color: '#e3a33c', more: '#ffffff', up: 9, wide: 7, n: 22, size: .13, life: .9 }); } else if (e.e === 'kolokol') { sway = 1; burst(X, BELL.y - .5, e.z, { color: '#e8c35a', more: '#ffffff', up: 4, wide: 8, n: 16 }); } }
    const near = people.map(p => t.on(p.hero, -1, 41.5, 7.6) && !inoeOf(p.hero) && !p.hero.dead); show.t += dt; const hit = show.t < .16 ? 1 - show.t / .16 : 0;
    people.slice(0, 2).forEach((p, i) => { const g = glasses[i], bone = hands[i] ??= p.ded?.userData?.bones?.[p.hero.kind ? 'hand0' : 'hand1']; held[i] += ((near[i] ? 1 : 0) - held[i]) * min(1, dt * 9); g.visible = held[i] > .02 || dt === 0; if (!g.visible) return; const up = m.S.t - m.S.press[i] < .3 || show.t < .3 ? 1 : 0; swing[i] += (up - swing[i]) * min(1, dt * 26); const k = swing[i];
      if (bone) { bone.getWorldPosition(V); V.x -= AT; } else V.set(p.hero.x - AT, p.hero.y + .7, -p.hero.z); const f = people[1 - i]?.hero ?? p.hero; W.set(p.hero.x - AT + (f.x - p.hero.x) * .28, p.hero.y + 1.75, -(p.hero.z + (f.z - p.hero.z) * .28)); if (show.t < .22) { M.set(show.x + (p.hero.x - AT - show.x) * .16, show.y + .5, -(show.z + (p.hero.z - show.z) * .16)); W.lerp(M, 1 - show.t / .22); }
      V.y += .2; g.position.lerpVectors(V, W, k); g.scale.setScalar(held[i] * (.46 + k * .62 + hit * .5)); const lean = (f.x - p.hero.x) * .5; g.rotation.set(0, 0, -max(-.5, min(.5, lean)) * k + sin(clock * 3 + i) * .05); });
    for (let i = people.length; i < 2; i++) glasses[i].visible = dt === 0;
    const w = show.t, on = w < .7 || dt === 0; word.visible = on; word.position.set(show.x, show.y + 2.3 + w * 1.6, -show.z); const pop = w < .1 ? w / .1 * 1.25 : 1.25 - .25 * min(1, (w - .1) / .1); word.scale.setScalar(max(.001, pop * (w > .5 ? 1 - (w - .5) / .2 : 1) * (.78 + .07 * min(6, (show.n ?? 1) - 1)))); pow.visible = w < .3 || dt === 0; pow.scale.setScalar(max(.001, w < .07 ? .4 + w / .07 * .75 : (1.15 - .15 * min(1, (w - .07) / .08)) * (w > .2 ? 1 - (w - .2) / .1 : 1)));
    sway = max(0, sway - dt * .28); const a = sway * sway * .75; bell.rotation.x = sin(clock * 5.2) * a; bell.rotation.z = cos(clock * 4.1) * a * .3;
  };
  return Object.assign(draw, { half(hero, camera) { word.quaternion.copy(camera.quaternion); pow.quaternion.copy(camera.quaternion); V.set(show.x + AT, show.y, -show.z).sub(camera.position).normalize(); pow.position.set(show.x, show.y, -show.z).addScaledVector(V, 1.6); } });
}
