// Пещера: стены в отсветах лавы, сама лава, мост, камни впереди и искры.
import { T, TAU, clamp, smooth, mix, dice, noise, layers, part, put, glow, mood } from './model.js';

export const LAVA = -4.25; // высота лавы
const GLSL = `
  float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
  float f2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p=p*2.03+vec2(17.,9.);a*=.5;}return s;}`;

/* ---------- камень ---------- */
// Поверхность из шума: чем ближе к лаве и чем сильнее повёрнута вниз, тем жарче светится. Как на обложке.
function rock(point, w, h, { heat = 1, tone = 0x5a2114, deep = 0x160608 } = {}) {
  const g = new T.PlaneGeometry(1, 1, w, h), p = g.attributes.position, col = new Float32Array(p.count * 3), hot = new Float32Array(p.count), v = new T.Vector3(), a = new T.Color(tone), b = new T.Color(deep), c = new T.Color();
  for (let i = 0; i < p.count; i++) { point(p.getX(i) + .5, p.getY(i) + .5, v); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const pit = layers(v.x * .55, v.y * .55, v.z * .55, 3), up = Math.exp(-Math.max(0, v.y - LAVA) / 3.6), under = .45 - .55 * n.getY(i) + .25 * Math.abs(n.getX(i));
    c.copy(b).lerp(a, clamp(pit * 1.7 - .35)); col.set([c.r, c.g, c.b], i * 3); hot[i] = heat * up * clamp(under, .05, 1.2) * (.35 + pit * 1.1);
  }
  g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('hot', new T.BufferAttribute(hot, 1)); return g;
}
function stone(lava) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .93, side: T.DoubleSide });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, lava);
    s.vertexShader = `attribute float hot;varying float vHot;varying vec3 vAt;\n${s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHot=hot;vAt=(modelMatrix*vec4(position,1.)).xyz;')}`;
    // Складки камня с острыми тёмными трещинами: низ каждой складки ловит свет лавы, как на обложке
    s.fragmentShader = `varying float vHot;varying vec3 vAt;uniform float time,fire;${GLSL}
      float fold(vec2 q){q+=(vec2(n2(q*.8+3.),n2(q*.8+17.))-.5)*1.7;float a=1.-abs(2.*n2(q*1.15)-1.),b=1.-abs(2.*n2(q*2.7+a*.6)-1.);return pow(a,7.)*.8+pow(b,6.)*.26;}\n${s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q=vec2(vAt.x+vAt.z*.55,vAt.y*1.2-vAt.z*.25);float e=.045,gap=fold(q);vec2 slope=vec2(fold(q+vec2(e,0.))-gap,fold(q+vec2(0.,e))-gap)/e;diffuseColor.rgb*=mix(1.2,.3,min(1.,gap));`)
      .replace('#include <normal_fragment_maps>', `normal=normalize(normal+vec3(slope*.28,0.));`)
      .replace('#include <emissivemap_fragment>', `float beat=.8+.2*sin(time*.9+vAt.x*.35)+.35*(n2(vAt.xy*.5+vec2(time*.25,-time*.4))-.5);
        totalEmissiveRadiance+=mix(vec3(.75,.055,.012),vec3(1.7,.42,.06),clamp(vHot*1.15,0.,1.))*vHot*beat*fire*mix(1.1,.12,min(1.,gap))*clamp(.82-slope.y*.42,.25,1.9);`)}`;
  };
  return m;
}

/* ---------- лава ---------- */
function pool(uniforms) {
  const m = new T.ShaderMaterial({
    uniforms, vertexShader: 'varying vec3 at;void main(){vec4 p=modelMatrix*vec4(position,1.);at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `varying vec3 at;uniform float time,fire;uniform vec3 hits[4];${GLSL}
      void main(){
        vec2 p=at.xz*vec2(.42,.62);float t=time*.05,wave=0.;
        for(int i=0;i<4;i++){float age=time-hits[i].z,r=length((at.xz-vec2(hits[i].x,hits[i].y))*vec2(1.,1.6));if(age>0.&&age<4.)wave+=sin(r*4.-age*9.)*exp(-age*1.4)*exp(-abs(r-age*2.4)*.9)*1.6;}
        vec2 w=vec2(f2(p+vec2(t,-t*.6)),f2(p*1.1+vec2(-t*.8,t)+4.));p+=(w-.5)*2.1+wave*.05;
        float a=f2(p*1.5+t),b=f2(p*3.1-t*1.7);
        float crack=1.-smoothstep(.0,.16,abs(a-.47)),vein=1.-smoothstep(0.,.1,abs(b-.5));
        float heat=clamp(crack*.95+vein*.35+smoothstep(.55,.8,a)*.8+wave*.55,0.,1.6);
        vec3 c=mix(vec3(.045,.007,.006),vec3(.72,.055,.01),smoothstep(0.,.4,heat));
        c=mix(c,vec3(1.75,.37,.045),smoothstep(.3,.9,heat));c=mix(c,vec3(3.1,1.35,.3),smoothstep(1.,1.6,heat));
        float far=smoothstep(4.,-15.,at.z);c=mix(c,vec3(1.5,.3,.05),far*.45);
        gl_FragColor=vec4(c*fire,1.);
      }`,
  });
  return m;
}

/* ---------- мост ---------- */
const WOOD = [0x6b3d20, 0x7c4a28, 0x5a331b, 0x845230], IRON = 0x3a3d48, BOLT = 0xb0875a;
function bridge(root, holes) {
  const rnd = dice(5), deck = part(p => {
    for (let x = -11.6; x < 11.6; x += .44) {
      const near = holes.some(h => Math.abs(h - x) < .62); // под лебёдкой в настиле люк
      const look = { shine: .82 }, y = -.09 + (rnd() - .5) * .025, tilt = [0, (rnd() - .5) * .03, (rnd() - .5) * .02];
      if (near) { p.box(WOOD[Math.floor(rnd() * 4)], [x, y, -1.12], [.41, .15, .9], .03, tilt, look); continue; }
      p.box(WOOD[Math.floor(rnd() * 4)], [x, y, -.1], [.41, .15, 2.95], .03, tilt, look);
    }
    for (const z of [1.28, -1.5]) p.box(0x4a2a17, [0, -.3, z], [23.6, .3, .2], .04, undefined, { shine: .85 });
    for (const h of holes) { p.box(IRON, [h, -.03, .98], [1.5, .1, .1], .02, undefined, { shine: .4, metal: .8 }); for (const s of [-1, 1]) p.box(IRON, [h + s * .72, -.03, .15], [.1, .1, 1.74], .02, undefined, { shine: .4, metal: .8 }); }
    for (let x = -11; x <= 11; x += 1.1) for (const z of [1.39]) p.ball(BOLT, [x, -.3, z], .045, undefined, { shine: .35, metal: .8 }, 8);
  });
  root.add(deck);
  // Опоры уходят в лаву
  root.add(part(p => {
    for (const x of [-2.75, 2.75, -8.3, 8.3]) {
      const look = { shine: .88 };
      for (const s of [-1, 1]) { p.rod(0x46271a, [x + s * .28, -.35, .75], [x + s * .75, -5, .95], .13, look); p.rod(0x3a2016, [x + s * .28, -.35, -1.1], [x + s * .75, -5, -1.3], .13, look); }
      for (const [y, w] of [[-1.35, .9], [-2.9, 1.2]]) p.box(0x56301d, [x, y, .85], [w + .35, .15, .13], .03, [0, 0, .04], look);
      p.rod(0x46271a, [x - .42, -1.3, .8], [x + .62, -2.95, .9], .07, look); p.rod(0x46271a, [x + .42, -1.3, .8], [x - .62, -2.95, .9], .07, look);
    }
  }));
  // Перила сзади и верёвки
  root.add(part(p => {
    for (let x = -10.7; x <= 10.7; x += 1.78) p.rod(0x553019, [x, -.1, -1.45], [x, .82, -1.45], .06, { shine: .85 });
    for (const y of [.45, .8]) for (let x = -10.7; x < 10.6; x += 1.78) { p.rod(0xa9824e, [x, y, -1.45], [x + .89, y - .09, -1.45], .032, { shine: .95 }, 6); p.rod(0xa9824e, [x + .89, y - .09, -1.45], [x + 1.78, y, -1.45], .032, { shine: .95 }, 6); }
  }));
}

export function cave(scene, holes) {
  const uniforms = { time: { value: 0 }, fire: { value: 1 }, hits: { value: Array.from({ length: 4 }, () => new T.Vector3(0, 0, -99)) } }, rnd = dice(11), root = new T.Group(), wall = stone(uniforms); scene.add(root);
  // Дальняя стена: чаша со складками и тоннелем посередине
  const back = new T.Mesh(rock((u, v, out) => {
    const a = (u - .5) * 2.9, y = -6 + v * 17, r = 14.5 + 2.2 * Math.cos(a * 1.2) - Math.max(0, y - 3) * .62, x = Math.sin(a) * r * 1.16, z = -Math.cos(a) * r * .82 + 1.6;
    const big = layers(x * .16 + 3, y * .2, z * .16, 3) - .45, folds = Math.abs(noise(x * .42, y * .55, z * .42 + 8) - .5) * 2, small = layers(x * .9, y * .9, z * .9, 3) - .42, push = big * 5.4 + (folds - .5) * 1.5 + small * 1.3;
    const hole = Math.exp(-(((x - 1) / 4.3) ** 2 + ((y - 1.2) / 3.4) ** 2)) * 7.5; out.set(x * (1 - push * .05), y + push * .18, z + push * .8 - hole);
  }, 190, 110), wall); back.receiveShadow = false; root.add(back);
  // Свод и глыбы по бокам, ближе к зрителю
  const lump = (x, y, z, sx, sy, sz, seed, heat, tone) => { const m = new T.Mesh(rock((u, v, out) => {
    const a = u * TAU, b = v * Math.PI, dx = Math.sin(b) * Math.cos(a), dy = Math.cos(b), dz = Math.sin(b) * Math.sin(a), k = 1 + (layers(dx * 1.7 + seed, dy * 1.7, dz * 1.7, 4) - .46) * 1.15 + (Math.abs(noise(dx * 3.4 + seed, dy * 3.4, dz * 3.4) - .5) - .25) * .35; out.set(x + dx * k * sx, y + dy * k * sy, z + dz * k * sz);
  }, 60, 34, { heat, tone }), wall); m.castShadow = false; root.add(m); return m; };
  lump(-12.6, -2.6, -2.4, 3.2, 3.6, 3, 1, 1.15); lump(12.9, -2.2, -2.8, 3.4, 4, 3, 7, 1.15); lump(-13.8, 5.5, -3.5, 4, 3.4, 3.4, 3, .9); lump(13.4, 6.3, -4, 4.4, 3.2, 3.6, 5, .9);
  for (let i = 0; i < 9; i++) { const x = mix(-11, 11, i / 8) + (rnd() - .5) * 1.4, l = 1.3 + rnd() * 1.9; lump(x, 7.3 + rnd() * .5, -5.4 - rnd() * 3, .55 + rnd() * .5, l, .6, 20 + i, .8); } // сосульки свода
  for (let i = 0; i < 9; i++) { const x = (rnd() - .5) * 25, z = -3 - rnd() * 7; if (Math.abs(x) < 1.5) continue; lump(x, LAVA - .15, z, .5 + rnd() * .9, .35 + rnd() * .7, .5 + rnd() * .7, 40 + i, 1.5); } // камни в лаве

  const pond = new T.Mesh(new T.PlaneGeometry(60, 34), pool(uniforms)); pond.rotation.x = -Math.PI / 2; put(root, pond, 0, LAVA, -6);
  bridge(root, holes);

  // Рельсы вагонеток на дальней стороне не нужны: груз ходит вверх. Вместо них жила кристаллов в стене, холодный свет против горячей лавы
  const vein = part(p => {
    for (const [cx, cy, cz, n] of [[-10.4, 2.9, -8.2, 9], [9.4, 1.2, -8.6, 8], [-4.4, 3.6, -10, 6], [4.6, 3.9, -9.8, 6]]) for (let i = 0; i < n; i++) {
      const s = .16 + rnd() * .3, a = rnd() * TAU, r = rnd() * .95; p.add(crystal(), [0x49e6ff, 0x5b8dff, 0x8a6bff][Math.floor(rnd() * 3)], [cx + Math.cos(a) * r, cy + Math.sin(a) * r * .8, cz + .5 + rnd() * .5], [s, s * (1.6 + rnd() * 1.6), s], [(rnd() - .5) * 1.4, rnd() * 3, (rnd() - .5) * 1.8], { shine: .18, metal: .1, glow: 1.5 });
    }
  }, undefined, false); root.add(vein);
  for (const [x, y, z, c] of [[-10.4, 2.9, -7.4, 0x49bfff], [9.4, 1.2, -7.8, 0x6b7bff], [-4.4, 3.6, -9.2, 0x49e6ff], [4.6, 3.9, -9, 0x8a6bff]]) put(root, glow(c, 4.6, .32), x, y, z);

  // Жар над лавой: два слоя тёплого тумана
  const haze = [[-3.2, .5], [-9, .85]].map(([z, power]) => { const m = new T.Mesh(new T.PlaneGeometry(44, 8.5), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { ...uniforms, power: { value: power } },
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 v;uniform float time,fire,power;${GLSL}void main(){float s=f2(vec2(v.x*9.+time*.05,v.y*2.4-time*.12));gl_FragColor=vec4(vec3(1.,.2,.035)*pow(max(1.-v.y,0.),2.4)*(.25+s)*.5*power*fire,1.);}` })); put(root, m, 0, LAVA + 4.1, z); return m; });

  /* ---------- искры ---------- */
  const COUNT = 120, spots = Array.from({ length: COUNT }, () => ({ x: (rnd() - .5) * 26, z: -8 + rnd() * 13, t: rnd() * 9, life: 5 + rnd() * 6, sway: rnd() * 9, size: .018 + rnd() * .035 }));
  const sparks = new T.InstancedMesh(new T.PlaneGeometry(1, 2.2), new T.MeshBasicMaterial({ color: new T.Color(3.4, 1.35, .3), transparent: true, depthWrite: false, blending: T.AdditiveBlending }), COUNT); sparks.frustumCulled = false; root.add(sparks);
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), Z = new T.Vector3(0, 0, 1);

  return {
    uniforms, pond, height: LAVA,
    splash(x, z = .9) { const h = uniforms.hits.value; const v = h.shift(); v.set(x, z, uniforms.time.value); h.push(v); },
    update(dt, { fire = 1, rise = 0 }) {
      uniforms.time.value += dt; uniforms.fire.value = fire; pond.position.y = this.height = LAVA + rise; for (const m of haze) m.position.y = LAVA + 4.1 + rise;
      sparks.count = mood.calm ? 40 : COUNT;
      for (let i = 0; i < sparks.count; i++) {
        const s = spots[i]; s.t += dt; const u = (s.t % s.life) / s.life, x = s.x + Math.sin(u * 7 + s.sway) * .7, k = s.size * smooth(u * 8) * (1 - smooth((u - .7) / .3)) * (.6 + .4 * Math.sin(s.t * 11 + s.sway)) * Math.min(1, fire + .25);
        sparks.setMatrixAt(i, M.compose(P.set(x, this.height + u * 11, s.z), Q.setFromAxisAngle(Z, Math.sin(s.sway + u * 5) * .5), S.setScalar(k)));
      }
      sparks.instanceMatrix.needsUpdate = true;
    },
  };
}

// Кристалл: шестигранная призма с острым верхом
let gem; export const crystal = () => gem ??= (() => { const g = new T.LatheGeometry([[0, -1], [.62, -.86], [.8, .35], [0, 1]].map(([x, y]) => new T.Vector2(x, y)), 6).toNonIndexed(); g.computeVertexNormals(); return g; })();
