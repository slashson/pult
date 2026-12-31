// Картинка к «Кассете»: двойники из старой видеозаписи, кассета на полу и мост из плёнки.
// Двойник это та же модель, что у деда: каждый кадр записи помнит, где стояли все его кости, и потом они повторяются.
import * as T from './lib/three.js';
import { AT } from './chernovik-pravila.js';
import { KIND, heap, stand, stickers } from './chernovik-look.js';
import { burst } from './chernovik-iskry.js';
import { GAP, PAD, R, RATE, SECS, WIDE } from './ideya-kasseta.js';
const { sin, max, min, floor, ceil, PI } = Math, N = SECS * RATE + 1;
const VHS = () => new T.ShaderMaterial({ vertexColors: true, uniforms: { time: { value: 0 }, wild: { value: 0 }, gone: { value: 0 } }, vertexShader: `
#include <common>
#include <skinning_pars_vertex>
uniform float time, wild; varying vec3 vC, vN, vP;
float hash(float n) { return fract(sin(n * 91.7) * 43758.5); }
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.); float tick = floor(time * 11.), row = floor(w.y * 7. + tick * 3.); // помеха: строка уехала вбок
  vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])); w.xyz += side * (step(.93 - wild * .5, hash(row + tick)) * (hash(row * 1.7 + tick) - .5) * (.34 + wild * .7));
  vC = color; vP = w.xyz; vN = normalize(mat3(viewMatrix) * mat3(modelMatrix) * objectNormal); gl_Position = projectionMatrix * viewMatrix * w;
}`, fragmentShader: `
uniform float time, wild, gone; varying vec3 vC, vN, vP;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  if (hash(floor(gl_FragCoord.xy * .5) + floor(time * 24.)) < gone) discard;
  vec3 n = normalize(vN); float v = pow(dot(vC, vec3(.35, .5, .15)), .55) * (.52 + .5 * max(0., dot(n, normalize(vec3(.35, .8, .5))))); vec3 c = mix(vec3(.045, .03, .16), vec3(.62, .80, .92), smoothstep(.05, .95, v));
  float e = pow(1. - abs(n.z), 1.4) * abs(n.x); c += e * (n.x > 0. ? vec3(.0, .62, .75) : vec3(.95, .06, .34)) * 1.5; // цвета разъехались по краям, как на старой кассете
  c *= .80 + .20 * sin(vP.y * 95.); float roll = fract(vP.y * .42 - time * .55); c += smoothstep(.07, .0, abs(roll - .5)) * .22; c += (hash(floor(gl_FragCoord.xy * .7) + time * 60.) - .5) * (.10 + wild * .35); gl_FragColor = vec4(c, 1.);
  #include <colorspace_fragment>
}` });
export function makeView(group, m) {
  stand(group); const t = m.T, X = t.X - AT, Z = t.Z, z = t.zone, tag = (pic, opt) => stickers().put(pic, { zone: z, own: 1, ...opt }).mesh(), H = heap(), w = Z + PAD.w;
  // Кассета: корпус, окошко, две бобины крутятся
  H.set('#3f3a4e', z).box(X - PAD.hu, X + PAD.hu, 0, PAD.y, w - PAD.hw, w + PAD.hw, KIND.crayon).set('#f3ecda', z).box(X - PAD.hu + .25, X + PAD.hu - .25, PAD.y, PAD.y + .02, w - .5, w + PAD.hw - .2, KIND.crayon).set(t.color, z).box(X - PAD.hu + .25, X + PAD.hu - .25, PAD.y + .02, PAD.y + .03, w + .72, w + PAD.hw - .2, KIND.crayon).set('#5b4a3c', z).box(X - 1.25, X + 1.25, PAD.y + .02, PAD.y + .035, w - .38, w + .5, KIND.crayon); group.add(H.mesh()); group.add(tag('kasseta', { at: [X, PAD.y + .04, w - .98], w: 2.9, tint: '#ffffff' }));
  const reels = [-.72, .72].map(u => { const q = heap().set('#f3ecda', z).post(0, 0, .05, 0, .34, 6, KIND.crayon).set('#3f3a4e', z).post(0, .05, .07, 0, .15, 6, KIND.crayon).mesh(); q.position.set(X + u, PAD.y + .03, -(w + .06)); group.add(q); return q; });
  const caps = m.plates.map((p, i) => { group.add(heap().set('#8d8f98', z).post(p.x - AT, 0, .06, p.z, R, 34, KIND.card).mesh()); const c = heap().set(t.color, z).post(0, .06, .22, 0, R * .84, 34, KIND.crayon).mesh(); c.add(tag(`c${i + 1}`, { at: [0, .235, 0], w: 1.1 })); c.position.set(p.x - AT, 0, -p.z); group.add(c); return c; });
  // Мост: плёнка разматывается с рулона
  const long = GAP[1] - GAP[0] + .6, tape = heap().set('#6a4b38', z).box(-WIDE, WIDE, -.16, .04, 0, long, KIND.crayon, { off: '' }).set('#efe3c4', z); for (let k = .5; k < long; k += 1.1) for (const s of [-1, 1]) tape.box(s * (WIDE - .3) - .1, s * (WIDE - .3) + .1, .04, .046, k, k + .5, KIND.crayon); const strip = tape.mesh(); strip.position.set(X, 0, -(Z + GAP[0] - .4)); group.add(strip);
  const roll = heap().set('#6a4b38', z).post(0, -WIDE, WIDE, 0, 1, 22, KIND.crayon, { axis: 'x', smooth: true }).set('#f3ecda', z).post(0, -WIDE - .1, WIDE + .1, 0, .3, 6, KIND.crayon, { axis: 'x' }).mesh(); group.add(roll);
  const star = tag('star', { at: [0, -.9, 0], w: 1.8, up: true }), marks = [0, 1].map(() => Object.fromEntries(['rec', 'play', 'back', 'c1', 'c2', 'c3', 'c4', 'c5'].map(n => { const q = tag(n, { at: [0, 0, 0], w: n === 'rec' ? 2 : n[0] === 'c' ? 1 : .72, up: true, tint: n[0] === 'c' ? '#c8433a' : '#ffffff' }); group.add(q); return [n, q]; }))); group.add(star);
  const men = []; let clock = 0; // на каждого деда: его двойник и все позы записи
  function build(i, ded) { const parts = ded.children.filter(q => q.isSkinnedMesh); if (!parts.length) return null; const from = parts[0].skeleton, size = from.bones.length * 16, skel = new T.Skeleton(from.bones, from.boneInverses), skin = VHS(); skel.computeBoneTexture(); skel.update = () => {}; const g = new T.Group(); for (const p of parts) { const q = new T.SkinnedMesh(p.geometry, skin); q.bind(skel, p.bindMatrix); q.frustumCulled = false; q.castShadow = true; q.receiveShadow = false; g.add(q); } group.add(g); return { ded, g, from, skel, skin, size, poses: new Float32Array(size * N), n: 0, take: -1, gone: 1 }; }
  const draw = (dt, people) => {
    clock += dt; for (const e of m.news.splice(0)) { const x = e.x - AT; if (e.e === 'gotovo') for (const s of [-3, 0, 3]) burst(X + s, .6, e.z, { color: t.color, more: '#6a4b38', up: 12, wide: 6, n: 24, life: 1.8 }); else if (e.e === 'zvezda') burst(x, e.y, e.z, { color: '#f2c23c', more: '#ffffff', up: 5, wide: 7, n: 26 }); else if (e.e === 'zapis') burst(x, e.y + .3, e.z, { color: '#c8433a', n: 12, up: 5, wide: 4 }); else if (e.e === 'zapisal') burst(x, e.y + .7, e.z, { color: '#6a4b38', more: '#9fe0ee', n: 16, up: 6, wide: 5 }); else if (e.e === 'knopka') burst(x, .3, e.z, { color: t.color, n: 8, up: 4, wide: 3 }); }
    let spin = 0; people.slice(0, 2).forEach((p, i) => {
      const q = m.tapes[i]; let b = men[i]; if (p.ded && (!b || b.ded !== p.ded)) { if (b) group.remove(b.g); b = men[i] = build(i, p.ded); } if (!b) return; const src = b.from.boneMatrices; if (b.take !== q.take) { b.take = q.take; b.n = 0; } while (b.n < q.n && q.state === 'rec') b.poses.set(src.subarray(0, b.size), b.size * b.n++);
      const on = q.state === 'play' && b.n > 1; b.gone += ((on ? q.phase === 'back' ? .45 : 0 : 1) - b.gone) * min(1, dt * 9); b.g.visible = on || dt === 0; if (dt === 0) b.skel.boneMatrices.set(src.subarray(0, b.size)); else if (on) { const k = min(b.n - 1, q.at), a = floor(k), c = min(b.n - 1, a + 1), f = k - a, P = b.poses, O = b.skel.boneMatrices, A = a * b.size, C = c * b.size; for (let j = 0; j < b.size; j++) O[j] = P[A + j] + (P[C + j] - P[A + j]) * f; } b.skel.boneTexture.needsUpdate = true; Object.assign(b.skin.uniforms.time, { value: clock + i * 7 }); b.skin.uniforms.wild.value = q.phase === 'back' ? 1 : b.gone * .8; b.skin.uniforms.gone.value = dt === 0 ? 0 : b.gone > .04 ? b.gone : 0;
      const left = max(1, min(5, ceil(SECS - q.t))), show = q.state === 'rec' ? ['rec', `c${left}`] : q.state === 'play' ? [q.phase === 'back' ? 'back' : 'play'] : []; for (const [n, v] of Object.entries(marks[i])) { v.visible = show.includes(n) || dt === 0; if (!v.visible) continue; const o = q.state === 'rec' ? p.hero : q, beat = n[0] === 'c' ? 1 + .35 * max(0, 1 - ((SECS - q.t) % 1 > 0 ? (1 - (SECS - q.t) % 1) * 4 : 0)) : 1; v.position.set(o.x - AT, o.y + (n === 'rec' ? 2.75 : n[0] === 'c' ? 1.75 : 1.8) + (q.phase === 'hold' ? .05 * sin(clock * 3) : 0), -o.z); v.scale.setScalar(beat * (n === 'rec' && clock % 1 > .55 ? .92 : 1)); }
      if (q.state === 'rec' || q.phase === 'play') spin = 3; else if (q.phase === 'back') spin = -14;
    });
    for (const r of reels) r.rotation.y -= spin * dt; caps.forEach((c, i) => { c.position.y = -.12 * m.plates[i].dip; }); const L = m.S.len; strip.visible = L > .05 || dt === 0; strip.scale.z = max(.001, (L + .4) / long); const r = max(.28, .95 * Math.sqrt(1 - .92 * L / long)); roll.visible = L < long - .1; roll.scale.set(1, r, r); roll.position.set(X, r + .02, -(Z + GAP[0] - .5 + L)); roll.rotation.x = -L * 1.4;
    star.visible = !m.star.got; star.position.set(m.star.x - AT, m.star.y + sin(clock * 2) * .12, -m.star.z);
  };
  return Object.assign(draw, { half(hero, camera) { for (const q of marks) for (const v of Object.values(q)) if (v.visible) v.quaternion.copy(camera.quaternion); star.rotation.y = Math.atan2(camera.position.x - m.star.x, camera.position.z + m.star.z) + sin(clock * 1.4) * .25; } });
}
