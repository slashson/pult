// Космос: туманность, далёкие звёзды, летящие навстречу звёзды, планета, камни вдоль дороги.
import { T, PI, NOISE, rnd, clamp, add, group } from './kit.js';

const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
// Дорогой шум считаем один раз и дальше берём готовую картинку
export function bake(renderer, w, h, fragment, uniforms, type = T.HalfFloatType) {
  const target = new T.WebGLRenderTarget(w, h, { type, depthBuffer: false, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping }), old = renderer.getRenderTarget();
  target.texture.anisotropy = 8;
  quad.material = new T.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${NOISE}varying vec2 v;vec3 globe(){float a=v.x*6.2831853,b=(v.y-.5)*3.14159265;return vec3(-cos(a)*cos(b),sin(b),sin(a)*cos(b));}${fragment}` });
  renderer.setRenderTarget(target); renderer.render(quad, flat); renderer.setRenderTarget(old); quad.material.dispose(); return target.texture;
}

/* ---------- небо ---------- */
export function sky(root, renderer) {
  const box = new T.WebGLCubeRenderTarget(1024, { type: T.HalfFloatType }), studio = new T.Scene();
  const ball = new T.Mesh(new T.SphereGeometry(10, 48, 32), new T.ShaderMaterial({ side: T.BackSide, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `${NOISE}varying vec3 d;
    void main(){
      vec3 p=normalize(d)*1.5;vec3 w=vec3(fbm(p*1.4+3.,5),fbm(p*1.4+17.7,5),fbm(p*1.4+42.1,5))-.5;
      float a=fbm(p*1.25+w*1.9+5.,7),b=fbm(p*1.05-w*1.7+31.,7),dust=fbm(p*4.+w*2.6+9.,6);
      float wine=smoothstep(.44,.78,a),blue=smoothstep(.42,.76,b),veil=smoothstep(.3,.75,dust);
      vec3 c=vec3(.0022,.0034,.0085);
      c+=vec3(.17,.018,.06)*wine*wine*(.35+.9*veil);c+=vec3(.007,.04,.105)*blue*blue*(.35+.9*veil);
      c+=vec3(.34,.15,.3)*pow(wine*blue,2.)*veil;c*=.55+.9*smoothstep(.25,.7,dust);
      gl_FragColor=vec4(c,1.);}` })); studio.add(ball); new T.CubeCamera(.1, 20, box).update(renderer, studio); ball.geometry.dispose(); ball.material.dispose();
  const turn = new T.Matrix3(), m4 = new T.Matrix4(), e = new T.Euler();
  const dome = add(root, new T.Mesh(new T.SphereGeometry(300, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { map: { value: box.texture }, turn: { value: turn }, power: { value: 1 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform samplerCube map;uniform mat3 turn;uniform float power;void main(){gl_FragColor=vec4(textureCube(map,turn*normalize(d)).rgb*power,1.);}' })));
  dome.renderOrder = -10; dome.frustumCulled = false;
  // Далёкие звёзды: мягкие кружки, как на обложке
  const n = 3400, spot = new Float32Array(n * 3), look = new Float32Array(n * 4), color = new T.Color();
  for (let i = 0; i < n; i++) {
    const z = rnd(-1, 1), a = rnd(2 * PI), r = Math.sqrt(1 - z * z), big = Math.random() ** 7; spot.set([Math.cos(a) * r * 280, z * 280, Math.sin(a) * r * 280], i * 3);
    color.setHSL(Math.random() < .7 ? .58 : .08, rnd(.1, .7), .82); look.set([color.r, color.g, color.b, 1.7 + big * 8 + rnd(1.5)], i * 4);
  }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(spot, 3)); geo.setAttribute('look', new T.BufferAttribute(look, 4));
  const points = add(root, new T.Points(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tall: { value: 1080 }, clock: { value: 0 }, power: { value: 1 } }, vertexShader: 'attribute vec4 look;uniform float tall,clock,power;varying vec3 c;void main(){float tw=.82+.18*sin(clock*(1.+fract(position.x)*2.)+position.y);float s=look.w*tall/1080.;c=look.rgb*tw*power*min(1.,s/1.6)*1.25;gl_PointSize=max(1.6,s)*1.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*(smoothstep(.75,.25,d)+.25*max(0.,1.-d)),1.);}' })));
  points.renderOrder = -9; points.frustumCulled = false;
  return { dome, points, set(clock, tall, x, y, power) { dome.material.uniforms.turn.value.setFromMatrix4(m4.makeRotationFromEuler(e.set(x, y, 0))); dome.material.uniforms.power.value = power; Object.assign(points.material.uniforms.tall, { value: tall }); points.material.uniforms.clock.value = clock; points.material.uniforms.power.value = Math.min(1, power); } };
}

/* ---------- звёзды, мимо которых летим ---------- */
export function rush(root, n = 620, span = 70) {
  const geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  const spot = new Float32Array(n * 4), tone = new Float32Array(n * 3), color = new T.Color();
  for (let i = 0; i < n; i++) {
    const a = rnd(2 * PI), r = 5.5 + 34 * Math.sqrt(Math.random()); spot.set([rnd(-span, span), Math.sin(a) * r * .8, Math.cos(a) * r, rnd(.55, 1.6)], i * 4);
    color.setHSL(Math.random() < .75 ? .57 : .06, rnd(.2, .8), .84); tone.set([color.r, color.g, color.b], i * 3);
  }
  geo.setAttribute('spot', new T.InstancedBufferAttribute(spot, 4)); geo.setAttribute('tone', new T.InstancedBufferAttribute(tone, 3));
  const u = { scroll: { value: 0 }, streak: { value: 0 }, aspect: { value: 16 / 9 }, power: { value: 1 } };
  const m = add(root, new T.Mesh(geo, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: u,
    vertexShader: `attribute vec4 spot;attribute vec3 tone;uniform float scroll,streak,aspect,power;varying vec2 q;varying float len,rad;varying vec3 c;
      void main(){
        vec3 a=spot.xyz;a.x=mod(a.x-scroll+${span}.,${2 * span}.)-${span}.;vec3 b=a;b.x+=streak;
        vec4 A=projectionMatrix*viewMatrix*vec4(a,1.),B=projectionMatrix*viewMatrix*vec4(b,1.);
        if(A.w<1.||B.w<1.){gl_Position=vec4(3.,3.,3.,1.);return;}
        vec2 k=vec2(aspect,1.),pa=A.xy/A.w*k,pb=B.xy/B.w*k,d=pb-pa;len=length(d);vec2 t=len>.0001?d/len:vec2(1.,0.),n=vec2(-t.y,t.x);
        rad=clamp(spot.w*.055/A.w,.0016,.012);vec2 p=(position.x<0.?pa-t*rad:pb+t*rad)+n*rad*position.y;
        q=vec2(position.x<0.?-rad:len+rad,position.y*rad);
        c=tone*power*smoothstep(${span}.,${span - 14}.,abs(a.x))*1.5/(1.+len*3.2);gl_Position=vec4(p/k,A.z/A.w,1.);
      }`,
    fragmentShader: 'varying vec2 q;varying float len,rad;varying vec3 c;void main(){float x=clamp(q.x,0.,len),d=length(vec2(q.x-x,q.y))/rad;gl_FragColor=vec4(c*smoothstep(1.,.15,d)*mix(1.,.25+.75*(1.-x/max(len,.0001)),step(.01,len)),1.);}' })));
  m.frustumCulled = false; m.renderOrder = -5;
  return { mesh: m, u };
}

/* ---------- планета ---------- */
export function globe(root, renderer, look) {
  const c = name => ({ value: new T.Color(look[name]) });
  const ground = bake(renderer, 2048, 1024, `uniform vec3 land,dry,sea;void main(){
      vec3 p=globe()*1.7;vec3 w=vec3(fbm(p*1.6+2.,6),fbm(p*1.6+13.,6),fbm(p*1.6+27.,6))-.5;
      float h=fbm(p*1.15+w*1.5,8),s=fbm(p*3.2+w*4.4+8.,7),shore=smoothstep(.47,.53,h);
      vec3 water=sea*(.38+.9*smoothstep(.2,.5,h)),soil=mix(dry,land,smoothstep(.3,.66,s));soil*=.62+.8*fbm(p*7.+w*7.,5);
      gl_FragColor=vec4(mix(water,soil,shore),shore);}`, { land: c('land'), dry: c('dry'), sea: c('sea') });
  const cover = bake(renderer, 2048, 1024, `void main(){vec3 p=globe()*2.1;vec3 w=vec3(fbm(p*1.3+50.,5),fbm(p*1.3+61.,5),fbm(p*1.3+73.,5))-.5;
      float a=fbm(p*vec3(1.2,2.1,1.2)+w*2.6+4.,8);gl_FragColor=vec4(vec3(smoothstep(.5,.72,a)),1.);}`, {}, T.UnsignedByteType);
  const sun = { value: new T.Vector3(-.35, .55, .75).normalize() }, clock = { value: 0 }, heat = { value: 0 }, all = group(root);
  const vertexShader = 'varying vec3 n,e,o;varying vec2 v;void main(){v=uv;n=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);e=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}';
  const body = add(all, new T.Mesh(new T.SphereGeometry(1, 96, 64), new T.ShaderMaterial({ uniforms: { ground: { value: ground }, cover: { value: cover }, sun, clock, air: c('air'), cloud: c('cloud') }, vertexShader, fragmentShader: `varying vec3 n,e;varying vec2 v;uniform sampler2D ground,cover;uniform vec3 sun,air,cloud;uniform float clock;
    void main(){
      vec3 N=normalize(n),E=normalize(e);float day=dot(N,sun),l=smoothstep(-.18,.75,day);
      vec4 g=texture2D(ground,v);vec2 k=vec2(clock*.0016,0.);float s=texture2D(cover,v+k+vec2(.004,-.004)).r,w=texture2D(cover,v+k).r;
      vec3 c=g.rgb*(1.-.6*s);c+=air*pow(max(0.,dot(reflect(-sun,N),E)),26.)*(1.-g.a)*.7;c=mix(c,cloud*.95,w*.92);
      c*=l*1.12;c+=air*(.018+.1*l)*(.35+w*.3);
      float rim=pow(1.-max(0.,dot(N,E)),3.2);c=mix(c,air*(.5+1.15*l),rim*(.28+.72*smoothstep(-.35,.3,day)));
      gl_FragColor=vec4(c,1.);}` })));
  const shell = add(all, new T.Mesh(new T.SphereGeometry(1.075, 96, 64), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { sun, air: c('air'), heat }, vertexShader, fragmentShader: `varying vec3 n,e;uniform vec3 sun,air;uniform float heat;
    void main(){float f=-dot(normalize(n),normalize(e)),a=pow(clamp(f*2.65,0.,1.),2.6);float day=smoothstep(-.45,.35,dot(-normalize(n)*-1.,sun));gl_FragColor=vec4(air*a*(.25+1.25*day),1.);}` })));
  return { all, body, shell, sun: sun.value, step(dt) { body.rotation.y += dt * .004; clock.value += dt; } };
}

/* ---------- камни ---------- */
export function stone(detail = 4, seed = 1, rough = .34) {
  const geo = new T.IcosahedronGeometry(1, detail), p = geo.attributes.position, v = new T.Vector3(), at = (x, y, z) => { const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + seed * 11.13) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), m = (p, q, t) => p + (q - p) * t; return m(m(m(at(i, j, k), at(i + 1, j, k), a), m(at(i, j + 1, k), at(i + 1, j + 1, k), a), b), m(m(at(i, j, k + 1), at(i + 1, j, k + 1), a), m(at(i, j + 1, k + 1), at(i + 1, j + 1, k + 1), a), b), c); };
  const holes = Array.from({ length: 9 }, (_, i) => ({ d: new T.Vector3(at(i, 1, 0) - .5, at(i, 2, 0) - .5, at(i, 3, 0) - .5).normalize(), r: .16 + .3 * at(i, 4, 0) }));
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize(); let r = 1 + rough * (noise(v.x * 1.7 + 9, v.y * 1.7 + 9, v.z * 1.7 + 9) - .5) * 1.7 + rough * .35 * (noise(v.x * 5 + 30, v.y * 5 + 30, v.z * 5 + 30) - .5) + rough * .1 * (noise(v.x * 14 + 60, v.y * 14 + 60, v.z * 14 + 60) - .5);
    for (const h of holes) { const d = v.distanceTo(h.d) / h.r; if (d < 1.25) r += d < 1 ? -.13 * h.r * 1.6 * (1 - d ** 4) : .05 * h.r * (1.25 - d) * 4; }
    p.setXYZ(i, v.x * r, v.y * r, v.z * r);
  }
  geo.computeVertexNormals();
  // Вершины икосаэдра не общие: сглаживаем нормали сами
  const sum = new Map(), n = geo.attributes.normal, key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), s = sum.get(k) ?? new T.Vector3(); s.x += n.getX(i); s.y += n.getY(i); s.z += n.getZ(i); sum.set(k, s); }
  for (const s of sum.values()) s.normalize(); for (let i = 0; i < p.count; i++) { const s = sum.get(key(i)); n.setXYZ(i, s.x, s.y, s.z); }
  return geo;
}
export const rockPaint = () => new T.MeshStandardMaterial({ color: 0x6e635e, roughness: .93, metalness: .05 });
export function belt(root, n = 22, span = 60) {
  const all = group(root), sets = [0, 1, 2].map(k => { const m = add(all, new T.InstancedMesh(stone(3, k + 3), rockPaint(), Math.ceil(n / 3))); m.frustumCulled = false; return m; });
  const list = Array.from({ length: Math.ceil(n / 3) * 3 }, (_, i) => { const near = i % 5 === 0, a = rnd(2 * PI), r = near ? rnd(7.5, 10) : rnd(13, 34); return { set: sets[i % 3], i: Math.floor(i / 3), x: rnd(-span, span), y: Math.sin(a) * r * .75, z: -Math.abs(Math.cos(a) * r) - (near ? 0 : 4), size: near ? rnd(.14, .34) : rnd(.35, 1.5), spin: rnd(.1, .6), turn: rnd(6), axis: new T.Vector3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), gate: Math.random(), show: 0 }; });
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3();
  return { step(dt, speed, density) {
    for (const s of list) {
      s.x -= speed * dt * .55; if (s.x < -span) s.x += 2 * span; s.turn += s.spin * dt; s.show += ((s.gate < density ? 1 : 0) - s.show) * Math.min(1, dt * 1.4);
      M.compose(P.set(s.x, s.y, s.z), Q.setFromAxisAngle(s.axis, s.turn), S.setScalar(s.size * s.show * clamp((span - Math.abs(s.x)) / 8))); s.set.setMatrixAt(s.i, M);
    }
    for (const m of sets) m.instanceMatrix.needsUpdate = true;
  }, all };
}
