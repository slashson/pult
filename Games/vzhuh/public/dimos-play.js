// «Квартира DiMos»: с чем играют. Батут (бархатная подушка перед лапой кота), кольца-венки, клавиши на финишной прямой,
// диско-шары на втором круге, жар над плитой, волны воздуха от колонок и звуки. Всё в метрах квартиры, как в dimos-rooms.js.
import { T, PI, TAU, C, blend, mix, clamp, Shape, ball, cyl, ring } from './world-kit.js';
import { NOISE, lens } from './light.js';
import { GRAB, SMEAR } from './trail.js';
import { M, X0, Y0, COUNTER, OVEN, DESK, CLOTH, METAL, toy, mesh as sew } from './dimos-kit.js';
import { SHOW, BALLS, HUE, PIANO, SONY, FADE } from './dimos-light.js';

const f = v => Number(v).toFixed(4), pick = (...names) => Object.fromEntries(names.map(k => [k, SHOW[k]]));

/* ---------- кольцо: рождественский венок ---------- */
// Сетка у колец без света, поэтому тени и блики в самих цветах. Внутри пусто до 2.75
export const wreath = (() => {
  const o = new Shape(), R = 3.4, up = new T.Vector3(0, 1, 0), d = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), rnd = i => Math.abs(Math.sin(i * 12.9898) * 43758.5) % 1;
  o.add(ring(R, .42, 5, 28), (x, y, z) => blend('#07301c', '#1d7440', clamp(.5 + z * 1.1)));
  for (let i = 0; i < 72; i++) { const a = i / 72 * TAU + rnd(i) * .05, b = (i * 2.4) % TAU, out = Math.cos(b); if (out < -.45) continue; d.set(Math.cos(a) * out - Math.sin(a) * .55, Math.sin(a) * out + Math.cos(a) * .55, Math.sin(b)).normalize(); e.setFromQuaternion(q.setFromUnitVectors(up, d), 'YXZ'); o.add(cyl(.24, .01, .85 + rnd(i + 7) * .35, 3, true), ['#0f5530', i % 3 ? '#4fc06a' : '#8fe08a'], { at: [Math.cos(a) * (R + out * .2), Math.sin(a) * (R + out * .2), Math.sin(b) * .22], turn: [e.x, e.y, e.z] }); }
  for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * TAU, [low, high] = [['#7a0c1c', '#ff5a64'], ['#8a5206', '#ffe07a'], ['#5a1470', '#f08aff']][i % 3]; for (const s of [-1, 1]) o.add(ball(.37, 6, 4), (x, y, z) => blend(low, high, clamp(.45 + (y * .7 + x * -.4 + z * s * .8) * 1.1)), { at: [Math.cos(a) * (R + .04), Math.sin(a) * (R + .04), s * .42] }); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, s = i % 2 ? 1 : -1; o.add(ball(.15, 5, 3), i % 3 ? '#fff3b0' : '#ffffff', { at: [Math.cos(a) * (R + .3), Math.sin(a) * (R + .3), s * .5] }); }
  for (const s of [-1, 1]) for (const k of [-1, 1]) o.add(ball(.5, 8, 5), (x, y, z) => blend('#a01028', '#ff4a5e', clamp(.5 + y * 1.2)), { at: [k * .52, R + .5, s * .3], turn: [0, 0, k * .45], size: [1.25, .72, .5] }).add(cyl(.12, .3, 1, 4), ['#c81c34', '#8a0c20'], { at: [k * .15, R + .4, s * .36], turn: [0, 0, PI - k * .5], size: [1, 1, .4] });
  return o.add(ball(.24, 7, 5), '#ff7a86', { at: [0, R + .5, 0], size: [1, 1, 2.2] });
})();

/* ---------- батут ---------- */
const VELVET = ['#5e0b2e', '#ff5d95'];
// Бархатная подушка со складками от пуговицы
const cushion = toy(o => {
  const g = new T.LatheGeometry([[.0915, .013], [.09, .02], [.08, .0285], [.062, .0345], [.036, .0365], [.012, .033], [0, .0315]].map(([a, b]) => new T.Vector2(a * M, b * M)), 96), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) / M, k = Math.abs(Math.sin(Math.atan2(z, x) * 12)); p.setY(i, p.getY(i) * (1 - .17 * (1 - k ** .5) * clamp(r / .03))); } g.computeVertexNormals();
  o.of(CLOTH).put(g, (x, y, z) => { const k = Math.abs(Math.sin(Math.atan2(z, x) * 12)) ** .6, r = Math.hypot(x, z) / M; return blend(VELVET[0], VELVET[1], clamp(.18 + .72 * k * clamp(r / .025))); }).spin([[.0915, .013], [.085, .004], [.07, 0], [0, 0]], 0, 0, 0, VELVET[0], 40);
  o.of(METAL).put(ring(.0915 * M, .0042 * M, 6, 60), (x, y) => Math.sin(Math.atan2(y, x) * 46) > 0 ? '#ffe6a0' : '#c8942e', 0, .0135, 0, [PI / 2, 0, 0]).ball(0, .034, 0, .0105, ['#b07a1c', '#ffe9a0'], .55, 14);
});
function bouncers(w, { solid, only }) {
  const { track, calm } = w, old = w.group.children.filter(q => q.name === 'spring'); w.group.remove(old[0], old[1]); // обод и шляпка у нас свои, стрелки над ними остаются
  const parts = track.springs.map(p => { const q = track.place(p.s, p.d), g = new T.Group(), o = only(sew(cushion, solid), 4); g.position.set(q.x, q.y + .02, q.z); g.rotation.y = -q.a; g.add(o); w.own(g); return o; });
  w.tick((time, { race, beat }) => parts.forEach((o, i) => { const gone = race ? race.time - (race.springs?.[i] ?? -99) : 99, k = gone >= 0 && gone < 1.4 && !calm ? Math.exp(-gone * 3.6) * Math.cos(gone * 22) : 0, party = w.show?.party ?? 0; o.scale.set(1 + k * .07, Math.max(.2, 1 - k * .75 + .07 * beat * party), 1 + k * .07); }));
}

/* ---------- диско-шары ---------- */
// На втором круге спускаются с потолка, на последнем уезжают обратно
function balls(w, off) {
  const r = .115, g = new T.SphereGeometry(1, 26, 18), rod = new T.CylinderGeometry(.045, .045, 5, 6).translate(0, 3.45, 0), all = new T.BufferGeometry(), p = [...g.attributes.position.array, ...rod.attributes.position.array], id = [...g.index.array, ...Array.from(rod.index.array, i => i + g.attributes.position.count)]; all.setAttribute('position', new T.Float32BufferAttribute(p, 3)); all.setIndex(id);
  const m = new T.ShaderMaterial({ uniforms: { time_: w.air.u.time_, ...pick('party_') }, vertexShader: `varying vec3 o,n0,n1,n2_,at,eye;void main(){o=position;mat3 r=mat3(normalize(instanceMatrix[0].xyz),normalize(instanceMatrix[1].xyz),normalize(instanceMatrix[2].xyz));n0=r[0];n1=r[1];n2_=r[2];vec4 q=instanceMatrix*vec4(position,1.);at=q.xyz;eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*q;}`,
    fragmentShader: `varying vec3 o,n0,n1,n2_,at,eye;uniform float time_,party_;${NOISE}${HUE}
      void main(){if(o.y>1.02){gl_FragColor=vec4(.32,.33,.38,1.);return;}vec3 d=normalize(o);float la=asin(clamp(d.y,-1.,1.))/.196,r=floor(la),m=max(3.,floor(32.*cos((r+.5)*.196))),lo=atan(d.z,d.x)/6.2832*m,q=floor(lo),y=(r+.5)*.196,a=(q+.5)/m*6.2832,s=h2(vec2(q,r)+3.7);
        vec3 N=vec3(cos(y)*cos(a),sin(y),cos(y)*sin(a));N=normalize(n0*N.x+n1*N.y+n2_*N.z);vec3 R=reflect(normalize(at-eye),N);vec2 g=abs(vec2(fract(lo),fract(la))-.5);float seam=smoothstep(.5,.4,max(g.x,g.y));
        vec3 c=mix(vec3(.10,.10,.16),vec3(.62,.68,.82),.5+.5*R.y)*(.45+.8*n2(R.xz*2.6+R.y*3.+s*.7));c+=hue_(s*2.3+time_*.07)*(pow(max(dot(R,normalize(vec3(.5,.7,.4))),0.),5.)*1.5+pow(max(dot(R,normalize(vec3(-.6,.5,-.5))),0.),7.)*1.3+.12);
        c+=vec3(1.4)*smoothstep(.96,1.,n2(vec2(q*7.3+time_*.9,r*5.1-time_*.7)));gl_FragColor=vec4(c*mix(.12,1.,seam),1.);\n#include <colorspace_fragment>\n}` });
  const o = new T.InstancedMesh(all, m, BALLS.length), pose = new T.Object3D(), size = r * M; o.name = 'disco'; o.frustumCulled = false; o.visible = false;
  const set = (time, k) => { BALLS.forEach(([x, y, z], i) => { pose.position.set(x * M + off[0], (y + (1 - k) * .62) * M + off[1], z * M + off[2]); pose.rotation.y = -time * .5 + i * 1.3; pose.scale.setScalar(size); pose.updateMatrix(); o.setMatrixAt(i, pose.matrix); }); o.instanceMatrix.needsUpdate = true; }; set(0, 0);
  w.own(o); w.tick(time => { const k = w.show?.party ?? 0; o.visible = k > .02; if (o.visible) set(w.calm ? 1 : time, 1 - (1 - k) ** 2); });
}

/* ---------- воздух ---------- */
// Волна от колонки: прозрачный пузырь расходится от динамика и гнёт картинку у своего края. Каждая сетка держит два пузыря, они бьют по очереди через такт
function thump(w, only, off, [x, y, z], wide, tone, room, lenses) {
  const one = new T.SphereGeometry(1, 40, 26), n = one.attributes.position.count, g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...one.attributes.position.array, ...one.attributes.position.array], 3)); g.setAttribute('way', new T.Float32BufferAttribute(Array.from({ length: n * 2 }, (_, i) => i < n ? 0 : 1), 1)); g.setIndex([...one.index.array, ...Array.from(one.index.array, i => i + n)]);
  const c = C(tone).getRGB({ r: 0, g: 0, b: 0 }, T.SRGBColorSpace), u = { ...GRAB, age: { value: new T.Vector2(9, 9) }, force: { value: .5 }, tint: { value: new T.Vector3(c.r, c.g, c.b) } };
  const o = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: `attribute float way;uniform vec2 age;uniform float force;varying vec3 n,e;varying float k;void main(){float a=(way<.5?age.x:age.y)/1.15,g=1.-a;k=a<1.?pow(max(g,0.),1.6)*smoothstep(0.,.06,a)*force:0.;vec4 q=modelViewMatrix*vec4(position*${f(M)}*mix(${f(wide)},.09,max(g,0.)*max(g,0.)),1.);n=normalMatrix*position;e=-q.xyz;gl_Position=k>0.?projectionMatrix*q:vec4(2.,2.,2.,1.);}`,
    fragmentShader: `varying vec3 n,e;varying float k;uniform vec3 tint;${SMEAR}void main(){vec3 N=normalize(n);float q=1.-abs(dot(N,normalize(e))),a=smoothstep(.42,.86,q)*smoothstep(1.,.95,q)*k*smoothstep(2.,7.,length(e));if(a<.012)discard;vec3 c=smear(-normalize(N.xy+.0001)*a*70.*screen.y/1080.,.8);c+=tint*a*a*.55;gl_FragColor=vec4(graded(c),min(1.,a*5.));}` }));
  o.name = 'lens'; o.userData.lens = true; o.renderOrder = 2; o.position.set(x * M + off[0], y * M + off[1], z * M + off[2]); o.frustumCulled = false; w.own(only(o, room)); lenses.push([o, x, z, room]); return u;
}
function air(w, { only, off }) {
  const lenses = [], veil = (x, y, z, wide, high, turn, room, more) => { const o = lens(new T.PlaneGeometry(wide * M, high * M, 1, 1), w.air, more); o.position.set(x * M + off[0], (y + high / 2) * M + off[1], z * M + off[2]); o.rotation.y = turn; w.own(only(o, room)); lenses.push([o, x, z, room]); };
  veil(4.82, COUNTER + .004, 1.13, .86, .36, .12, 2, { power: .011, chroma: .5, scale: 2.6, speed: 1.5, tint: '#ffc79a', glow: .035, edge: .3 }); // над конфорками
  veil(5.2, OVEN + .01, 2.5, .6, .42, PI / 2 - .5, 2, { power: .014, chroma: .6, scale: 2.4, speed: 1.7, tint: '#ff9a52', glow: .06, edge: .3 }); // из духовки
  // Чтобы гнуть картинку, нужна копия всего кадра, а она дорогая. Поэтому марево и волны есть в мире, только пока кто-то рядом и их видит
  const home = lenses[0][0].parent; home.addEventListener('removed', () => { for (const [o] of lenses) { o.geometry.dispose(); o.material.dispose(); } });
  w.tick((time, { race }) => { const eyes = only.eyes(); if (race && eyes.length) for (const [o, x, z, room] of lenses) { const near = eyes.some(e => e.mask >> room & 1 && Math.hypot(e.x - x, e.z - z) < 2); if (near && !o.parent) home.add(o); if (!near && o.parent) home.remove(o); } });
  if (w.calm) return; const waves = [thump(w, only, off, [.38, DESK + .165, .88], .62, '#58b8ff', 0, lenses), thump(w, only, off, [2.83, DESK + .165, .8], .62, '#ff5ad0', 0, lenses), thump(w, only, off, [SONY[0] + .14, SONY[1], SONY[2]], .85, '#9a6aff', 1, lenses)]; const born = [-9, -9]; let was = 0, last = -9, turn = 0;
  w.tick((time, { beat }) => { const { party = 0, night = 0 } = w.show ?? {}, on = (beat > .55 && was <= .55 && time - last > .55) || time - last > 1.6; was = beat; if (on) born[turn ^= 1] = last = time; for (const u of waves) { u.age.value.set(time - born[0], time - born[1]); u.force.value = .55 + .45 * Math.max(party, night); } });
}
/* ---------- звук из мира ---------- */
// Здесь только когда, сам звук в sound.js (`cue`): клавиша под колесом человека, выключатель и салют на последнем круге, кот, когда мимо него едет человек
function sounds(w) {
  const { x0, x1, z0, z1 } = PIANO, under = [], den = w.track.movers.find(m => m.kind === 'paw')?.s; let race = null, shot = 0, dark = false, quiet = 0;
  w.tick((time, live) => {
    race = live.race; if (!race) return; const { night = 0, shot: n = 0 } = w.show ?? {};
    if (night > 0 !== dark) { dark = !dark; if (dark) w.cue?.('click'); }
    if (n !== shot) { shot = n; if (night > .5 && n % 2) w.cue?.('boom', { power: .7 }); }
    race.karts.forEach((k, i) => {
      if (!k.human || k.gone || i > 7) return; const p = SHOW.cars_.value[i], x = p.x / M + X0, note = Math.floor((z1 - p.z / M - Y0) * 14 / (z1 - z0)), on = p.y < 1.4 && x > x0 && x < x1 && note >= 0 && note < 14 ? note : -1;
      if (on !== under[i]) { under[i] = on; if (on >= 0) w.cue?.('key', { i, note }); }
    });
  });
  if (den) w.pass(den - 60, (i, time) => { if (race?.karts[i]?.human && time > quiet) { quiet = time + 9; w.cue?.('meow', { i }); } });
}

// Венок, сквозь который пролетели, и огонёк на торте тают перед камерой: своя машинка видна всегда
export const melt = m => { m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('void main() {', `void main() {
    #ifdef USE_FOG
      ${FADE}
    #endif`); }; return m; };
export function play(w, tools) { bouncers(w, tools); balls(w, tools.off); air(w, tools); sounds(w); const hoops = w.group.children.find(q => q.name === 'ring'); if (hoops) melt(hoops.material); }
