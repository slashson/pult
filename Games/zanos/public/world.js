// Мир вокруг дороги: небо, город, фонари, отбойники, знаки, трамплины, вещи темы. Всё одинаковое рисуется одним вызовом.
import { T, PI, clamp, smooth, mix, hull, box, tube, put, join, picture, many, color } from './model.js';
import { random, FROM, STEP } from './track.js';
import { NO_MIRROR } from './post.js';
import { air, ribbon, roadMeshes, LAMP_GAP, EDGE } from './road.js';

const basic = (hex, power = 1, extra) => new T.MeshBasicMaterial({ color: color(hex, power), ...extra });
const solid = (hex, rough = .6, metal = .1) => new T.MeshStandardMaterial({ color: hex, roughness: rough, metalness: metal });

/* ---------- небо ---------- */
function sky(look, storm) {
  const m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false,
    uniforms: { top: { value: color(look.top) }, mid: { value: color(look.mid) }, low: { value: color(look.low) }, ...air },
    vertexShader: 'varying vec3 dir;void main(){dir=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: `
      varying vec3 dir;uniform vec3 top,mid,low;uniform float time,flash,rain;
      float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
      float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}
      void main(){vec3 d=normalize(dir);float y=max(d.y,0.);
        vec3 c=mix(low,mid,smoothstep(0.,.2,y));c=mix(c,top,smoothstep(.13,.62,y));
        vec2 q=d.xz/(y+.22); float cloud=smoothstep(.45,.85,n(q*1.7+time*.012)*.6+n(q*4.1-time*.02)*.4);
        c=mix(c,mix(low*.34,top*1.3,smoothstep(.05,.5,y)),cloud*(.3+.35*rain)*smoothstep(.03,.16,y));
        float star=step(.9972,h(floor(d.xz/(y+.35)*150.)))*smoothstep(.2,.5,y)*(1.-rain);c+=star*.35;
        c+=vec3(.55,.6,.85)*flash*(.25+cloud*.8);gl_FragColor=vec4(c,1.);}` });
  const mesh = new T.Mesh(new T.SphereGeometry(1, 32, 24), m); mesh.renderOrder = -10; mesh.frustumCulled = false; return mesh;
}

/* ---------- город: коробки с окнами, окна рисует шейдер ---------- */
function city(track, look, rnd, tall) {
  const list = [], near = (x, z, gap) => {
    for (let i = 0; i < track.count; i += 6) if ((track.x[i] - x) ** 2 + (track.z[i] - z) ** 2 < gap * gap) return true; return false;
  };
  for (let s = FROM - 60; s < track.end + 260; s += 15) for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
    if (rnd() < [.5, .16, .2][row]) continue;
    const p = track.at(s), over = Math.max(0, s - track.end) + Math.min(0, s - FROM), d = side * ([88, 142, 215][row] + rnd() * [34, 50, 90][row]),
      w = mix(15, 34, rnd()), l = mix(15, 32, rnd()), burst = rnd() < .14 ? 1.6 : 1, high = mix(13, 38 + row * 15, rnd() ** 1.4) * burst * tall;
    const x = p.x + Math.cos(p.a) * d + Math.sin(p.a) * over, z = p.z + Math.sin(p.a) * d - Math.cos(p.a) * over;
    if (near(x, z, track.half + 58 + Math.max(w, l) * .7)) continue;
    list.push({ at: [x, -1.4, z], size: [w, high, l], turn: [0, -p.a + (rnd() - .5) * .3, 0] });
  }
  const g = new T.BoxGeometry(1, 1, 1); g.translate(0, .5, 0);
  const m = new T.ShaderMaterial({ uniforms: { ...air, body: { value: color(look.city) }, warm: { value: color(look.lit[0]) },
    cold: { value: color(look.lit[1]) }, low: { value: color(look.low) } },
    vertexShader: `
      varying vec3 vWorld;varying vec2 vWall;varying float vRoof,vHigh;flat varying float vSeed;
      void main(){
      vec3 size=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vSeed=fract(instanceMatrix[3].x*.137+instanceMatrix[3].z*.071);
      vRoof=abs(normal.y);vHigh=position.y*size.y;vWall=vec2((abs(normal.x)>.5?position.z*size.z+31.:position.x*size.x),
        vHigh);vec4 w=modelMatrix*instanceMatrix*vec4(position, 1.);vWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `
      varying vec3 vWorld; varying vec2 vWall; varying float vRoof,vHigh; flat varying float vSeed; uniform vec3 body,warm,cold,low,fogColor;
      uniform float fogFar,flash;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      void main(){vec2 g=vWall/vec2(3.6,3.3),id=floor(g),f=fract(g),e=max(fwidth(g),vec2(.001));
        float r=h(id+vSeed*91.),on=step(.7,r)*(1.-vRoof)*step(1.,id.y);
        vec2 a=smoothstep(vec2(.16,.26)-e,vec2(.16,.26)+e,f)*(1.-smoothstep(vec2(.84,.74)-e,vec2(.84,.74)+e,f));
        float glass=mix(a.x*a.y,.33,smoothstep(.45,1.1,max(e.x,e.y)));float pick=h(id*1.7+vSeed*37.);
        vec3 c=body+low*.05*smoothstep(26.,0.,vHigh)+vec3(.3,.34,.5)*flash*.35;c+=mix(warm,cold,step(.6,pick))*on*glass*(.5+.8*h(id+5.3));
        float far=distance(cameraPosition,vWorld),
          k=far/fogFar;gl_FragColor=vec4(mix(c,fogColor,(1.-exp(-k*k*.55))*mix(1.,.55,smoothstep(0.,60.,vHigh))),1.);}` });
  return many(g, m, list);
}

/* ---------- фонари ---------- */
// Лампа или неон у самой камеры засветили бы полэкрана, поэтому вблизи они тоньшают до нуля, а свет вокруг гаснет. b: с какого расстояния, м
const NEAR = 'float near(vec4 p,float b){return smoothstep(b*.27,b,distance(cameraPosition,p.xyz));}';
const HALO = { vertexShader: `
  ${NEAR}
  uniform float grow;varying vec2 v;varying vec3 tone;void main(){
  v=uv*2.-1.;vec4 at=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.),c=viewMatrix*at;float size=length(instanceMatrix[0].xyz);tone=vec3(1.);
  #ifdef USE_INSTANCING_COLOR
  tone=instanceColor;
  #endif
  tone*=near(at,15.);c.xy+=position.xy*size*grow;c.z+=.25;gl_Position=projectionMatrix*c;}`, fragmentShader: `
    varying vec2 v; varying vec3 tone; uniform vec3 hue;
    void main(){float r=length(v),k=max(0.,1.-r);gl_FragColor=vec4(hue*tone*(k*k*.5+k*k*k*k*1.6),1.);}` };
export const halo = (hex, power, list, grow = 1) => {
  const m = new T.ShaderMaterial({ ...HALO, uniforms: { hue: { value: color(hex, power) }, grow: { value: grow } }, transparent: true,
    depthWrite: false, blending: T.AdditiveBlending });
  const mesh = many(new T.PlaneGeometry(1, 1), m, list); mesh.renderOrder = 5; return mesh;
};

function lamps(track, look, group) {
  const poles = [], heads = [], halos = [], cones = [], h = track.half + EDGE + .55;
  for (let s = Math.ceil(FROM / LAMP_GAP) * LAMP_GAP; s < track.end; s += LAMP_GAP) {
    const p = track.at(s); for (const side of [-1, 1]) {
      const c = Math.cos(p.a), n = Math.sin(p.a), place = (d, y) => [p.x + c * d * side, y, p.z + n * d * side],
        turn = [0, -p.a + (side > 0 ? PI : 0), 0];
      poles.push({ at: place(h, 0), turn }); heads.push({ at: place(h - 2.55, 7.42), turn });
      halos.push({ at: place(h - 2.55, 7.3), size: 5.2 }); cones.push({ at: place(h - 2.55, 7.3) });
    }
  }
  const dark = solid('#2a2032', .5, .4);
  const pole = join([
    put(tube(.13, 7, 10, .08), { at: [0, 3.5, 0] }), put(tube(.17, .7, 10), { at: [0, .35, 0] }),
    put(tube(.055, 2.1, 8), { at: [1.02, 7.16, 0], turn: [0, 0, -PI / 2 + .16] }),
  ], ['position', 'normal']);
  const bulb = new T.ShaderMaterial({ uniforms: { hue: { value: color(look.lamp, 5.2 * (look.shine ?? 1)) } }, vertexShader: `${NEAR}
      void main(){float f=near(instanceMatrix*vec4(0.,0.,0.,1.),15.);gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position*f,1.);}`,
    fragmentShader: 'uniform vec3 hue;void main(){gl_FragColor=vec4(hue,1.);}' });
  group.add(many(pole, dark, poles), many(hull([[.72, 0, .1]], .075, { detail: 3 }), bulb, heads), halo(look.lamp, .5 * (look.shine ?? 1), halos));
  const beam = new T.ShaderMaterial({ uniforms: { hue: { value: color(look.lamp, .05) } }, transparent: true, depthWrite: false, side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `${NEAR}
      varying float k,f; varying vec3 n,e;
      void main(){
        k=-position.y/7.3; f=near(instanceMatrix*vec4(0.,0.,0.,1.),15.);
        vec4 w=instanceMatrix*vec4(position,1.); n=normalize(mat3(instanceMatrix)*normal); e=normalize(cameraPosition-w.xyz);
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader: `
      varying float k,f; varying vec3 n,e; uniform vec3 hue;
      void main(){float a=pow(clamp(1.-k,0.,1.),1.4)*pow(abs(dot(n,e))+.0001,1.6);gl_FragColor=vec4(hue*a*f,1.);}` });
  const cone = new T.CylinderGeometry(.5, 3.6, 7.3, 18, 1, true); cone.translate(0, -3.65, 0);
  const beams = many(cone, beam, cones); beams.layers.set(NO_MIRROR); beams.renderOrder = 4; group.add(beams);
}

/* ---------- края: синяя полоса у отбойника, красная там, где можно улететь ---------- */
function edges(track, group) {
  const h = track.half, posts = [], rail = [], safe = [], open = [], signs = [];
  for (const side of [-1, 1]) {
    const flags = side > 0 ? track.right : track.left; let from = 0;
    for (let i = 1; i <= track.count; i++) if (i === track.count || flags[i] !== flags[from]) {
      const a = FROM + from * STEP, b = FROM + (Math.min(i, track.count - 1)) * STEP, d = side * (h + 1);
      if (b > a) if (flags[from]) {
        rail.push(ribbon(track, a, b,
          side > 0 ? [[d, .46], [d - .09, .58], [d, .68], [d - .09, .8], [d, .92]] : [[d, .92], [d + .09, .8], [d, .68], [d + .09, .58], [d, .46]]));
        safe.push(ribbon(track, a, b, side > 0 ? [[d - .1, .97], [d + .02, 1.03]] : [[d - .02, 1.03], [d + .1, .97]]));
        for (let s = a; s <= b; s += 4) {
          const p = track.at(s);
          posts.push({ at: [p.x + Math.cos(p.a) * (d + side * .1), .45, p.z + Math.sin(p.a) * (d + side * .1)], turn: [0, -p.a, 0] });
        }
      } else open.push(ribbon(track, a, b, side > 0 ? [[h + EDGE - .1, .05], [h + EDGE + .03, .05]] : [[-h - EDGE - .03, .05], [-h - EDGE + .1, .05]],
        2));
      from = i;
    }
  }
  const steel = new T.MeshStandardMaterial({ color: '#8d8fb0', roughness: .32, metalness: .75, side: T.DoubleSide, envMapIntensity: 1.2 }),
    add = (list, m) => { if (list.length) {
    const mesh = new T.Mesh(join(list, ['position', 'normal']), m); mesh.frustumCulled = false; group.add(mesh);
  } };
  add(rail, steel); add(safe, basic('#4ec9ff', 2.1, { side: T.DoubleSide }));
  add(open, basic('#ff2b3f', 2.6, { side: T.DoubleSide })); group.add(many(box(.12, .95, .14), solid('#3b3550', .5, .5), posts));
  // Знаки-стрелки там, где снаружи поворота ничего нет
  for (let i = 8; i < track.count - 8; i += 6) {
    const k = track.k[i], side = k > 0 ? -1 : 1; if (Math.abs(k) < .0075 || (side > 0 ? track.right : track.left)[i]) continue;
    const d = side * (h + 2), a = track.a[i];
    signs.push({ at: [track.x[i] + Math.cos(a) * d, 1.55, track.z[i] + Math.sin(a) * d], turn: [0, -a - side * .5, 0],
      size: [side > 0 ? -1 : 1, 1, 1] });
  }
  if (signs.length) {
    const map = picture((c, w, hh) => {
      c.fillStyle = '#120a18'; c.beginPath(); c.roundRect(0, 0, w, hh, 18); c.fill(); c.strokeStyle = '#ff5a3c'; c.lineWidth = 26;
      c.lineJoin = 'miter';
      for (const x of [40, 118]) { c.beginPath(); c.moveTo(x, 24); c.lineTo(x + 56, hh / 2); c.lineTo(x, hh - 24); c.stroke(); }
    }, 224, 160);
    group.add(many(new T.PlaneGeometry(2.1, 1.5), new T.MeshBasicMaterial({ map, color: color('#ffffff', 2), side: T.DoubleSide }), signs),
      many(tube(.05, 2.6, 6), solid('#2a2032'), signs.map(s => ({ ...s, at: [s.at[0], .1, s.at[2]] }))));
  }
}

/* ---------- ворота, старт и финиш, трамплин ---------- */
const banner = (text, ink, paper, accent) => picture((c, w, h) => {
  c.fillStyle = paper; c.fillRect(0, 0, w, h); const n = h / 4;
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) {
    c.fillStyle = accent; c.fillRect(i * n, j * n, n, n); c.fillRect(w - (i + 1) * n, j * n, n, n);
  }
  c.fillStyle = ink; c.font = `800 ${h * .62}px Unbounded, "Arial Black", sans-serif`; c.textAlign = 'center';
  c.textBaseline = 'middle'; c.fillText(text, w / 2, h * .54, w * .66);
}, 1024, 128);
// Перед камерой вывеска поднимается: камера едет на её высоте, и буквы на миг закрыли бы пол-экрана. Запас столбов спрятан под водой.
const LIFT = 4;
function gate(track, s, text, tone, group, high = 7.4) {
  const p = track.at(s), g = new T.Group(), sign = new T.Group(), h = track.half + 1.5, metal = solid('#2c2338', .45, .5);
  g.position.set(p.x, 0, p.z); g.rotation.y = -p.a;
  const frame = join([
    ...[-1, 1].map(k => put(box(.5, high + 1.2 + LIFT, .5), { at: [k * h, (high - LIFT) / 2, 0] })),
    put(box(h * 2 + .5, .28, .5), { at: [0, high + 1.1, 0] }), put(box(h * 2 + .5, .28, .5), { at: [0, high - .7, 0] }),
  ], ['position', 'normal']);
  const face = new T.Mesh(new T.PlaneGeometry(h * 2 - .6, 1.75),
    new T.MeshBasicMaterial({ map: banner(text, '#fff6e6', '#1a0f26', tone), color: color('#ffffff', 1.35) }));
  face.position.set(0, high + .2, .28);
  const tubes = join([-1, 1].map(k => put(box(.09, high + LIFT, .09), { at: [k * (h - .3), (high - LIFT) / 2, .27] })), ['position', 'normal']);
  sign.add(new T.Mesh(frame, metal), face, new T.Mesh(tubes, basic(tone, 3.2)));
  g.add(sign, new T.Mesh(join([-1, 1].map(k => put(box(1.2, .5, 1.2), { at: [k * h, .1, 0] })), ['position', 'normal']), metal));
  group.add(g); return { s, sign, at: g.position };
}
function ramps(track, group) {
  const list = [], map = picture((c, w, h) => {
    c.fillStyle = '#1b1030'; c.fillRect(0, 0, w, h); c.strokeStyle = '#59f0ff'; c.lineWidth = 26;
    for (const x of [w * .17, w * .5, w * .83]) for (const y of [.2, .52, .84]) {
      c.beginPath(); c.moveTo(x - 54, h * y + 34); c.lineTo(x, h * y - 22); c.lineTo(x + 54, h * y + 34); c.stroke();
    }
  }, 768, 512);
  const top = new T.MeshBasicMaterial({ map, color: color('#ffffff', 1.9), side: T.DoubleSide }), sideM = solid('#3a2b58', .4, .4),
    rim = basic('#59f0ff', 3.4);
  for (const r of track.ramps) {
    const p = track.at(r.s), g = new T.Group(), w = track.half + .1, L = r.len, H = r.high; g.position.set(p.x, 0, p.z); g.rotation.y = -p.a;
    const face = new T.BufferGeometry();
    face.setAttribute('position', new T.BufferAttribute(new Float32Array([-w, .03, 0, w, .03, 0, w, H, -L, -w, .03, 0, w, H, -L, -w, H, -L]), 3));
    face.setAttribute('uv', new T.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), 2));
    face.computeVertexNormals();
    const body = new T.BufferGeometry();
    body.setAttribute('position', new T.BufferAttribute(new Float32Array([
      ...[-w, w].flatMap(x => [x, 0, 0, x, 0, -L, x, H, -L]), -w, 0, -L, w, 0, -L, w, H, -L, -w, 0, -L, w, H, -L, -w, H, -L,
    ]), 3));
    body.computeVertexNormals(); sideM.side = T.DoubleSide;
    const long = Math.hypot(L, H), tilt = Math.atan2(H, L);
    g.add(new T.Mesh(face, top), new T.Mesh(body, sideM),
      new T.Mesh(join([
        ...[-1, 1].map(k => put(box(.14, .14, long), { at: [k * w, H / 2 + .06, -L / 2], turn: [tilt, 0, 0] })),
        put(box(w * 2, .12, .12), { at: [0, H + .05, -L] }),
      ], ['position', 'normal']), rim));
    group.add(g);
    // Светящееся кольцо, сквозь которое летят
    const q = track.at(r.s + L + 22), ring = new T.Group(); ring.position.set(q.x, 0, q.z); ring.rotation.y = -q.a;
    const hoop = (rad, thick, hex, power) => new T.Mesh(new T.TorusGeometry(rad, thick, 8, 56), new T.ShaderMaterial({
      uniforms: { hue: { value: color(hex, power) }, rad: { value: rad } }, vertexShader: `${NEAR}
        uniform float rad;void main(){vec3 core=vec3(normalize(position.xy)*rad,0.);float f=near(modelMatrix*vec4(core,1.),7.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(core+(position-core)*f,1.);}`,
      fragmentShader: 'uniform vec3 hue;void main(){gl_FragColor=vec4(hue,1.);}' }));
    ring.add(hoop(track.half + 1.6, .16, '#ff4fa8', 4), hoop(track.half + 2.2, .09, '#59f0ff', 3.4)); group.add(ring);
    list.push({ ring, top, r });
  }
  return list;
}

/* ---------- вещи темы ---------- */
// Улетевшая машина падает в воду не дальше стольких метров от края дороги. Ничего твёрдого там не ставим, иначе полёт кончался бы в стене.
const FALL = 12;
const spot = (track, s, d) => { const p = track.at(s); return [p.x + Math.cos(p.a) * d, p.z + Math.sin(p.a) * d, p.a]; };
const clear = (track, x, z, gap) => {
  for (let i = 0; i < track.count; i += 5) if ((track.x[i] - x) ** 2 + (track.z[i] - z) ** 2 < gap * gap) return false; return true;
};

function wheel(track, rnd, group, live) { // колесо обозрения, видно почти со всей набережной
  const s = track.finish * .5, side = track.at(s).a > 0 ? -1 : 1, R = 34; let at = null;
  for (const d of [92, 110, 130, -92, -112, -135]) {
    const [x, z] = spot(track, s, d * side); if (clear(track, x, z, 64)) { at = [x, z]; break; }
  }
  if (!at) return;
  const g = new T.Group(), turn = new T.Group(); g.position.set(at[0], 0, at[1]); g.rotation.y = PI / 2 - track.at(s).a + .5; turn.position.y = R + 5;
  const spokes = Array.from({ length: 12 }, (_, i) => put(box(.22, R * 2, .22), { turn: [0, 0, i * PI / 12] }));
  turn.add(new T.Mesh(join([...spokes, new T.TorusGeometry(R, .45, 6, 60)].map(m => put(m)), ['position', 'normal']), solid('#3a2c4c', .5, .5)));
  const bulbs = Array.from({ length: 96 }, (_, i) => ({ at: [Math.cos(i * PI / 48) * R, Math.sin(i * PI / 48) * R, .6], size: 2.6, color: i % 4 < 2 ? '#ff5fae' : '#6fe3f0' })),
    inner = Array.from({ length: 60 }, (_, i) => {
    const a = Math.floor(i / 5) * PI / 6, r = R * (.2 + (i % 5) * .17);
    return { at: [Math.cos(a) * r, Math.sin(a) * r, .6], size: 2, color: '#ffd27a' };
  });
  turn.add(halo('#ffffff', 2.2, [...bulbs, ...inner]));
  const legs = join([-1, 1].flatMap(k => [-1, 1].map(q => {
    const l = Math.hypot(R + 5, 12); return put(box(.9, l, .9), { at: [k * 6, (R + 5) / 2 - 1, q * 2.4], turn: [0, 0, k * Math.atan2(12, R + 5)] });
  })), ['position', 'normal']);
  g.add(turn, new T.Mesh(legs, solid('#2c2140', .5, .5))); group.add(g); live.push(t => { turn.rotation.z = t * .09; });
}
function boats(track, rnd, group, live, n = 14) {
  const hulls = [], cabins = [], lights = [];
  for (let i = 0; i < n * 3 && hulls.length < n; i++) {
    const [x, z] = spot(track, rnd() * track.finish, (rnd() < .5 ? -1 : 1) * mix(27, 50, rnd()));
    if (!clear(track, x, z, track.half + FALL + 6)) continue; const a = rnd() * 6.3, k = mix(.8, 1.5, rnd());
    hulls.push({ at: [x, -1.1, z], turn: [0, a, 0], size: k }); cabins.push({ at: [x, -1.1, z], turn: [0, a, 0], size: k });
    lights.push({ at: [x, 2.6 * k, z], size: 3, color: ['#ffd27a', '#ff6a5a', '#7df0c0'][i % 3] });
  }
  group.add(many(hull([[.2, .3, -4.2], [1.3, .9, -1.5], [1.3, .9, 3], [.8, .1, 3], [.5, .1, -2]], .22, { detail: 4 }), solid('#efe6f4', .5, .1), hulls),
    many(join([
      put(hull([[.75, 1.3, -.6], [.7, 2.1, -.1], [.7, 2.1, 1.7], [.75, 1.3, 1.9]], .15, { detail: 4 })), put(tube(.05, 2.4, 6), { at: [0, 3.2, 1] }),
    ], ['position', 'normal']), solid('#5a4574', .5, .1), cabins),
    halo('#ffffff', 1.5, lights));
}
function trees(track, rnd, group) { // деревья в гирляндах, каждое на своём островке вдоль набережной
  const crowns = [], trunks = [], pads = [], bulbs = [];
  for (let s = 6; s < track.finish; s += 38) for (const side of [-1, 1]) {
    const k = mix(1.1, 1.7, rnd()), [x, z] = spot(track, s + rnd() * 14, side * (track.half + FALL + mix(3, 10, rnd())));
    if (rnd() < .25 || !clear(track, x, z, track.half + FALL + 2)) continue;
    pads.push({ at: [x, -.8, z], size: [1.7 * k, 1, 1.7 * k] }); trunks.push({ at: [x, 1.6 * k, z], size: k });
    for (let i = 0; i < 6; i++) { // шар посередине и пять вокруг
      const a = i * PI * .4 + rnd() * .6, r = i ? 1.2 * k : 0;
      crowns.push({ at: [x + Math.cos(a) * r, (i ? 3.9 + i % 2 * .8 : 5) * k, z + Math.sin(a) * r], size: (i ? 1.25 : 1.6) * k,
        color: ['#7a3f9a', '#64337f', '#8b4aa8'][i % 3] });
    }
    for (let i = 0; i < 14; i++) {
      const a = i * 2.4, up = 1 - i / 6.5, r = Math.sqrt(Math.max(0, 1 - up * up)) * 2.5 * k;
      bulbs.push({ at: [x + Math.cos(a) * r, (4.5 + up * 2) * k, z + Math.sin(a) * r], size: 1.1, color: i % 3 ? '#ffd27a' : '#ff7ac0' });
    }
  }
  group.add(many(new T.IcosahedronGeometry(1, 2), solid('#ffffff', .85, 0), crowns), many(tube(.2, 4.4, 8, .13), solid('#2a1d38', .8), trunks),
    many(tube(1, .9, 24), solid('#33244a', .7), pads),
    many(put(new T.TorusGeometry(1.01, .035, 6, 36), { turn: [PI / 2, 0, 0], at: [0, .42, 0] }), basic('#ffb765', 1.7), pads), halo('#ffffff', 1.25, bulbs));
}
function containers(track, rnd, group) {
  const list = [], tones = ['#c8452f', '#2f7fb0', '#d99a2b', '#3b8f6a', '#7b4bb0', '#b8bccb'], pads = [];
  for (let s = 30; s < track.finish; s += 18) for (const side of [-1, 1]) {
    if (rnd() < .25) continue; const across = rnd() < .2, gap = FALL + (across ? 7.5 : 3.5), [x, z, a] = spot(track, s, side * (track.half + gap + 8 * rnd()));
    if (!clear(track, x, z, track.half + gap - .5)) continue;
    const n = 1 + Math.floor(rnd() * 3.9), turn = [0, -a + (across ? PI / 2 : 0) + (rnd() - .5) * .08, 0];
    pads.push({ at: [x, -.75, z], turn, size: [6.4, 1.2, 14.5] });
    for (let i = 0; i < n; i++) list.push({ at: [x + (rnd() - .5) * .3, 1.2 + i * 2.62, z + (rnd() - .5) * .3], turn,
      color: new T.Color(tones[Math.floor(rnd() * 6)]).multiplyScalar(.8) });
  }
  const ribs = Array.from({ length: 15 }, (_, i) => [-1, 1].map(k => put(box(.1, 2.3, .28), { at: [k * 1.25, 0, -5.6 + i * .8] }))).flat(),
    g = join([put(box(2.44, 2.58, 12.2)), ...ribs, put(box(2.5, .16, 12.3), { at: [0, 1.25, 0] })], ['position', 'normal']);
  group.add(many(g, new T.MeshStandardMaterial({ roughness: .55, metalness: .3 }), list), many(box(1, 1, 1), solid('#1d2038', .8), pads));
}
function cranes(track, rnd, group, live) {
  const list = [], reds = [], leg = (x, z) => put(box(1, 34, 1), { at: [x, 16, z] });
  const g = join([
    leg(-7, -5), leg(7, -5), leg(-7, 5), leg(7, 5), put(box(15, 1.2, 1.2), { at: [0, 14, -5] }), put(box(15, 1.2, 1.2), { at: [0, 14, 5] }),
    put(box(2.4, 2.2, 62), { at: [0, 34, -8] }), put(box(1, 16, 1), { at: [0, 42, 4] }), put(box(.3, .3, 40), { at: [0, 42, -14], turn: [-.36, 0, 0] }),
    put(box(4, 3.4, 5), { at: [0, 32, 8] }), put(box(.12, 16, .12), { at: [0, 25, -26] }), put(box(2.6, 2.5, 7), { at: [0, 17, -26] }),
  ], ['position', 'normal']);
  for (let s = 90; s < track.finish; s += 210) {
    const side = rnd() < .5 ? -1 : 1;
    for (const d of [40, 52, 66, -40, -54]) {
      const [x, z, a] = spot(track, s, side * d); if (!clear(track, x, z, 32)) continue;
      const turn = [0, -a + side * (d > 0 ? -1 : 1) * -PI / 2, 0]; list.push({ at: [x, -1, z], turn });
      reds.push({ at: [x, 50, z], size: 7 }); break;
    }
  }
  group.add(many(g, solid('#c06a2c', .6, .3), list));
  if (reds.length) {
    const r = halo('#ff2a2a', 2.6, reds); group.add(r);
    live.push(t => { r.material.uniforms.hue.value.setRGB(2.6 * (.35 + .65 * Math.max(0, Math.sin(t * 2.2))), .1, .1); });
  }
}
function ship(track, rnd, group) {
  for (const part of [.3, .72]) for (const d of [70, 84, 100, -72, -88, -104]) {
    const [x, z, a] = spot(track, track.finish * part, d); if (!clear(track, x, z, 58)) continue;
    const g = new T.Group(); g.position.set(x, -1.6, z); g.rotation.y = -a;
    const tones = ['#b5402c', '#2c6f9e', '#c98d26', '#357f5e'];
    g.add(new T.Mesh(hull([[.5, 7, -50], [8, 7.5, -36], [8, 7.5, 40], [6, 0, 38], [5, 0, -34]], .8), solid('#26305c', .6, .2)),
      new T.Mesh(join([put(box(12, 14, 9), { at: [0, 15, 32] }), put(box(16, 1.4, 5), { at: [0, 20, 30] })], ['position', 'normal']), solid('#d8dcea', .6)));
    const load = [];
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) for (let k = 0; k < 1 + Math.floor(rnd() * 4); k++) load.push({ at: [(j - 2) * 2.7, 10 + k * 2.7, -34 + i * 11],
      color: tones[Math.floor(rnd() * 4)] });
    g.add(many(box(2.5, 2.6, 10), new T.MeshStandardMaterial({ roughness: .6 }), load),
      halo('#ffd8a0', 1.8, Array.from({ length: 16 }, (_, i) => ({ at: [i % 2 ? 6.1 : -6.1, 13 + Math.floor(i / 8) * 4, 28 + (i % 8)], size: 1.6 }))));
    group.add(g); return;
  }
}
const WORDS = ['ШИНЫ 24', 'КИНО', 'БАР', 'ПЕЛЬМЕНИ', 'ОТЕЛЬ', 'ЧАЙ', 'БОУЛИНГ', 'АПТЕКА', 'КАРАОКЕ', 'РЕМОНТ'];
function neon(track, rnd, group) { // вывески на домах у самой дороги
  const walls = [], tones = ['#ff4fa8', '#59f0ff', '#ffd25d', '#9d7bff', '#ff6a4a'];
  let n = Math.floor(rnd() * 9);
  for (let s = 60; s < track.finish; s += 62) for (const side of [-1, 1]) {
    const d = side * (track.half + FALL + mix(8, 15, rnd())), [x, z, a] = spot(track, s + rnd() * 22, d);
    if (rnd() < .2 || !clear(track, x, z, track.half + FALL + 7)) continue;
    const high = mix(16, 34, rnd()); walls.push({ at: [x, -1.4, z], size: [12, high, 14], turn: [0, -a, 0] });
    const tone = tones[n % 5], word = WORDS[n++ % WORDS.length], map = picture((c, w, h) => {
      c.clearRect(0, 0, w, h); c.font = `800 ${h * .56}px Unbounded, "Arial Black", sans-serif`; c.textAlign = 'center';
      c.textBaseline = 'middle'; c.lineJoin = 'round'; c.fillStyle = '#0d0818'; c.beginPath();
      c.roundRect(8, 8, w - 16, h - 16, 24); c.fill(); c.fillStyle = c.strokeStyle = tone; c.lineWidth = 7;
      c.fillText(word, w / 2, h * .53, w * .82); c.beginPath(); c.roundRect(8, 8, w - 16, h - 16, 24); c.stroke();
    }, 512, 128);
    // надпись читается с обеих сторон
    const board = new T.Mesh(new T.PlaneGeometry(11.5, 2.9),
      new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: color('#ffffff', 1.7) }));
    const face = -side * 7.7; board.position.set(x + Math.cos(a) * face, mix(6, 10, rnd()), z + Math.sin(a) * face);
    board.rotation.y = -a + (side > 0 ? -PI / 2 : PI / 2) + side * .35;
    const back = board.clone(); back.rotation.y += PI; group.add(board, back);
  }
  return walls;
}
function rain(group, live) { // струи вокруг камеры
  const n = 1400, g = new T.InstancedBufferGeometry(), quad = new T.PlaneGeometry(1, 1), seed = new Float32Array(n * 3), rnd = random(9);
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); for (let i = 0; i < n * 3; i++) seed[i] = rnd();
  g.setAttribute('seed', new T.InstancedBufferAttribute(seed, 3)); g.instanceCount = n;
  const m = new T.ShaderMaterial({ uniforms: { ...air, run: { value: 0 }, wind: { value: new T.Vector3() } }, transparent: true, depthWrite: false,
    side: T.DoubleSide, blending: T.AdditiveBlending,
    vertexShader: `
      attribute vec3 seed;uniform float time;uniform vec3 wind;varying float a;varying float v;void main(){
      vec3 box=vec3(46.,20.,60.); vec3 c=cameraPosition; vec3 p=vec3(seed.x*box.x,-time*26.*(.85+seed.y*.3)+seed.y*133.,seed.z*box.z);
      p=mod(p-c,box)-box*vec3(.5,.35,.5)+c;
      vec3 fall=normalize(vec3(wind.x,-26.,wind.z)),eye=normalize(cameraPosition-p),side=normalize(cross(fall,eye));
      float far=distance(cameraPosition,p);vec3 w=p+side*position.x*(.016+far*.0011)-fall*position.y*1.35;
      v=position.y+.5;a=smoothstep(4.,11.,far)*(1.-smoothstep(24.,34.,far));
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader: 'varying float a,v;void main(){gl_FragColor=vec4(vec3(.5,.58,.8)*a*.7*sin(v*3.14),1.);}' });
  const mesh = new T.Mesh(g, m); mesh.frustumCulled = false; mesh.layers.set(NO_MIRROR); mesh.renderOrder = 8; group.add(mesh);
  live.push((t, view) => { if (view) m.uniforms.wind.value.copy(view).multiplyScalar(-.55); });
}

/* ---------- весь мир заезда ---------- */
export function buildWorld(track, settings) {
  const { look, id } = track.theme, rnd = random(track.seed + 5), scene = new T.Scene(), group = new T.Group(), live = [], storm = id === 'storm';
  scene.add(group);
  const dome = sky(look, storm), road = roadMeshes(track); scene.add(dome); group.add(road.group);
  lamps(track, look, group); edges(track, group);
  const start = gate(track, 24, 'СТАРТ', '#ffffff', group), end = gate(track, track.finish + 1, 'ФИНИШ', '#ffd25d', group),
    jumps = ramps(track, group);
  if (id === 'quay') { trees(track, rnd, group); boats(track, rnd, group, live); wheel(track, rnd, group, live); }
  if (id === 'port') { containers(track, rnd, group); cranes(track, rnd, group, live); ship(track, rnd, group); boats(track, rnd, group, live, 6); }
  const homes = city(track, look, rnd, id === 'port' ? .62 : storm ? 1.35 : 1); group.add(homes);
  if (storm) {
    const walls = neon(track, rnd, group);
    if (walls.length) { const near = many(homes.geometry, homes.material, walls); group.add(near); } rain(group, live);
  }

  // Свет: небо сверху, розовый из-за города и четыре фонаря рядом с машинами
  scene.add(new T.HemisphereLight(color(look.low, 1).lerp(new T.Color('#ffffff'), .35), color(look.asphalt, 2.4), 1.15));
  const back = new T.DirectionalLight(color(look.low).lerp(new T.Color('#ffffff'), .4), 1.25); back.position.set(.3, .5, -1);
  scene.add(back, back.target);
  const front = new T.DirectionalLight('#cfd6ff', .55); front.position.set(-.4, .9, 1); scene.add(front, front.target);
  const lights = Array.from({ length: 4 }, () => {
    const l = new T.PointLight(color(look.lamp).lerp(new T.Color('#ffffff'), .4), 0, 42, 1.5); scene.add(l); return l;
  });
  const drops = Array.from({ length: 3 }, (_, i) => new T.Mesh(new T.CircleGeometry(.62, 32), basic('#2a1020')));
  drops.forEach((m, i) => { m.position.set((i - 1) * 1.75, 5.72, .34); start.sign.add(m); });
  const box3 = new T.Mesh(box(5.6, 1.7, .3), solid('#120b1c', .5)); box3.position.set(0, 5.72, .14); start.sign.add(box3);

  let flash = 0, wait = 4 + rnd() * 5;
  return {
    scene, track, look, road: road.uniforms, jumps, start, end,
    // Настроить общие поля под этот мир: туман и дождь у шейдеров одни на всех
    enter() {
      air.fogColor.value.copy(color(look.low)).lerp(color(look.mid), .45); air.rain.value = storm ? 1 : 0;
      air.fogFar.value = storm ? 270 : 360; air.flash.value = 0;
    },
    lamps(n, green) {
      drops.forEach((m, i) => m.material.color.copy(green ? color('#2dff6a', 1.7) : i < n ? color('#ff1c08', 1.7) : color('#2a1020')));
    },
    // s: около какого места дороги сейчас смотрим, eye: над каким местом едет камера
    step(time, dt, s, eye, forward) {
      air.time.value = time; for (const f of live) f(time, forward);
      for (const g of [start, end]) g.sign.position.y = LIFT * smooth(eye, g.s - 30, g.s - 12);
      const row = Math.floor(s / LAMP_GAP) - 1;
      lights.forEach((l, i) => {
        const k = row + i, at = track.at(k * LAMP_GAP), far = Math.abs(k * LAMP_GAP - s - LAMP_GAP * .5) / (LAMP_GAP * 2);
        l.position.set(at.x, 10, at.z); l.intensity = 72 * clamp(1.25 - far) ** 1.2;
      });
      const p = track.at(s); road.water.position.x = p.x; road.water.position.z = p.z; // вода едет вместе с камерой, края не видно никогда
      back.position.set(Math.sin(p.a) + .35, .55, -Math.cos(p.a)); front.position.set(-Math.sin(p.a) - .3, 1, Math.cos(p.a));
      for (const j of jumps) j.ring.children.forEach((m, i) => m.scale.setScalar(1 + .012 * Math.sin(time * 5 + i * 2)));
      // далёкая молния, не чаще раза в шесть секунд
      if (storm && settings.calm) flash = air.flash.value = 0;
      else if (storm) { wait -= dt; if (wait < 0) { flash = 1; wait = 6 + rnd() * 9; } flash *= Math.exp(-dt * 3.2); air.flash.value = flash; }
    },
  };
}
