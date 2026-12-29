// Сцена и камеры: мир один, окон до четырёх. Мир, карты, предметы и частицы собирают свои модули.
import * as THREE from './lib/three.js';
import { turn, TUBE, SCALE } from './track.js';
import { VIEWS } from './views.js';
import { buildWorld } from './world.js';
import { KartView, MASK } from './kart.js';
import { Things } from './things.js';
import { Fx } from './fx.js';
import { KART } from './numbers.js';
import { Finish } from './light.js';
import { SUNK } from './polish.js';
import { Trails, GRAB } from './trail.js';

const WIDTHS = [960, 1280, 1600, 1920]; // сколько точек по ширине самое большее, по ступеням качества
// Камера. size: каким карт виден в окне: расстояние до него = size / tan(половины поля зрения), поэтому при любом поле зрения размер один и тот же.
// fov: широкое и узкое высокое окно; fast, rush: прибавка от скорости и рывка; far: на сколько при рывке дальше; low: на какой угол смотрим сверху; at: насколько ниже середины окна стоит карт, в долях половины высоты
const VIEW = { size: [4.1, 4.3], fov: [60, 66], fast: 4, rush: 11, far: .05, low: [.41, .43], at: [.3, .26], fly: { size: 1.2, low: .2, at: .2 } };
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, soft = (rate, dt) => 1 - Math.exp(-rate * dt), V3 = () => new THREE.Vector3(), look = V3(), p = {}, q = {}, w = {};
const A = V3(), F = V3(), X = V3(), U = V3(), F0 = V3(), X0 = V3(), U0 = V3(), K = V3(), D = V3(), M = new THREE.Matrix4();
const fresh = () => ({ yaw: null, turn: 0, d: 0, up: 0, v: 0, fast: 0, wide: 0, fly: 0, hill: 0, roll: 0, bank: 0, shake: 0, dip: 0, vdip: 0, kick: 0, vkick: 0, round: 0, push: 0, lag: 0, lane: 0, was: 0, wave: 9, last: V3(), move: V3(), off: V3() });
// Полосы скорости по краям окна: бегут от середины наружу, середина всегда чистая
const rushLines = () => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { power: { value: 0 }, time: { value: 0 }, wide: { value: 1 } },
  vertexShader: 'varying vec2 v; void main(){v=position.xy; gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 v; uniform float power,time,wide; float h(float n){return fract(sin(n*91.7)*4731.3);}
    void main(){vec2 q=vec2(v.x*max(1.,wide),(v.y-.12)*max(1.,1./wide)); float r=length(q)/length(vec2(max(1.,wide),max(1.,1./wide))),a=(atan(q.y,q.x)/6.28318+.5)*96.,n=floor(a),f=abs(fract(a)-.5)*2.,own=h(n);
      float run=fract(own*7.-time*(1.3+own)+r*1.1),line=smoothstep(.75,0.,f)*smoothstep(0.,.25,run)*smoothstep(.75,.35,run)*step(.45,own); gl_FragColor=vec4(1.,1.,1.,line*smoothstep(.5,1.05,r)*power*.62);}` });

// Обводка своего карта. Маска: силуэты своих карт всех окон, снятые в холст того же размера. По ней вокруг карта светлый край, цвет игрока и мягкая тень, а где карт чем-то закрыт (в трафарете не его метка), просвечивает его силуэт
const outline = (mask, inside) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, stencilWrite: inside, stencilFunc: THREE.NotEqualStencilFunc, defines: inside ? { INSIDE: 1 } : {}, uniforms: { mask, box: { value: new THREE.Vector4() }, size: { value: new THREE.Vector2() }, wide: { value: 3 }, tone: { value: new THREE.Color() } },
  vertexShader: 'uniform vec4 box; void main(){gl_Position=vec4(box.xy+position.xy*box.zw,0.,1.);}',
  fragmentShader: `uniform sampler2D mask; uniform vec2 size; uniform float wide; uniform vec3 tone;
    float at(vec2 o){return texture2D(mask,(gl_FragCoord.xy+o)/size).a;}
    float around(float r){float m=0.; for(int i=0;i<12;i++){float a=float(i)*.5236; m=max(m,at(vec2(cos(a),sin(a))*r));} return m;}
    void main(){ float own=at(vec2(0.));
    #ifdef INSIDE
      if(own<.5) discard; float s=step(.5,fract((gl_FragCoord.x+gl_FragCoord.y)/(wide*5.))); gl_FragColor=vec4(mix(tone,vec3(1.),.06+.2*s),.8);
    #else
      if(own>.98) discard; float near=around(wide*.55),mid=max(near,around(wide*1.1)),far=max(mid,around(wide*2.3)),out_=max(far,around(wide*3.)),dim=max(out_,around(wide*4.2)); if(dim<.02) discard;
      vec3 c=mix(tone,vec3(1.),mid); float a=max(far,max(out_*.55,dim*.22)); c=mix(vec3(.07,.05,.14),c,far); gl_FragColor=vec4(c,a*(1.-own));
    #endif
    }` });

export class Stage {
  constructor(canvas, { seats, calm, level = 3 }) {
    this.canvas = canvas; this.calm = calm; this.level = level; this.slow = 0; this.frames = 0; this.last = 0; this.time = 0;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setScissorTest(true); this.finish = new Finish(this.renderer); const { shadowMap } = this.renderer; shadowMap.enabled = true; shadowMap.type = THREE.PCFSoftShadowMap; shadowMap.autoUpdate = false; this.scene = new THREE.Scene(); this.views = VIEWS[seats];
    this.cams = this.views.map(() => ({ camera: new THREE.PerspectiveCamera(65, 1, .3, 900 * SCALE), ...fresh() }));
    this.film = new THREE.PerspectiveCamera(55, 1, .3, 900 * SCALE); this.mode = 'film'; this.karts = []; this.from = 0; this.high = null;
    this.lines = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), rushLines()); this.lines.frustumCulled = false; this.over = new THREE.Scene(); this.over.add(this.lines);
    // Обводка: маска на весь холст, в каждом окне два прямоугольника вокруг карта
    this.renderer.setClearColor(0x000000, 0); this.mask = new THREE.WebGLRenderTarget(8, 8, { depthBuffer: false, stencilBuffer: false }); this.mask.scissorTest = true; const sheet = { value: this.mask.texture }, plate = new THREE.PlaneGeometry(2, 2);
    this.rims = [true, false].map(inside => { const m = new THREE.Mesh(plate, outline(sheet, inside)); m.frustumCulled = false; return m; }); this.rim = new THREE.Scene(); this.rim.add(...this.rims);
    this.air = new THREE.Scene(); // то, сквозь что видно искажённый кадр: шлейфы картов и марево мира
  }
  // Новый заезд: другой мир, те же гонщики
  race(track, people) {
    this.#forget(); this.world?.dispose(); this.old = [this.things, this.fx, this.trails, ...this.karts]; this.air.clear(); this.podium = null; this.scene.clear(); this.queue = null;
    this.track = track; this.world = buildWorld(track, { calm: this.calm, cue: (name, o) => this.cue?.(name, o) }); this.scene.add(this.world.group); this.renderer.shadowMap.needsUpdate = true; // тени стоят: считаются один раз
    SUNK.way.value.copy(this.world.way); SUNK.dark.value.set('#14122a').lerp(new THREE.Color(this.world.shade ?? '#14122a'), .35); this.scene.background = this.world.sky; this.scene.fog = this.world.fog;
    this.dress = people.map(() => ''); this.karts = people.map((o, index) => new KartView({ ...o, calm: this.calm, index })); this.karts.forEach(k => this.scene.add(k.group));
    this.things = new Things(this.scene, track, { calm: this.calm }); this.fx = new Fx(this.scene, { calm: this.calm }); this.karts.forEach((k, i) => this.fx.tread(i, k.tread)); this.trails = new Trails({ calm: this.calm }); this.air.add(this.world.glass, this.trails.mesh);
    for (const c of this.cams) Object.assign(c, fresh(), { round: this.calm ? 0 : 1 }); this.from = this.time; this.high = null; // round: пока горят огни, камера обходит карт от лица гонщика за спину
  }
  on(e, race) {
    this.fx.on(e, race, this.track); this.karts[e.i]?.on(e); const c = this.cams[e.i]; if (!c || this.calm) return;
    const power = e.power ?? .5, shake = { hit: .55, wall: .4 * power, bump: .22 * power, shoved: .3, rain: .15 }[e.type]; if (shake) c.shake = Math.max(c.shake, shake); if (e.type === 'hit') c.wave = 0; // удар: от карта расходится та же волна воздуха, что от рывка
    if (e.type === 'land' || e.type === 'touchdown') c.vdip -= 2.5 + 4 * power; if (e.type === 'boost' || e.type === 'launch') { if (c.wave > .7) c.wave = 0; c.vdip -= 1.2; c.shake = Math.max(c.shake, .12); }
    if (e.type === 'shove') c.vkick -= e.dir === 'left' || e.dir === -1 ? -5 : 5; if (e.type === 'shaken') c.vdip += 1.6;
  }
  // mode: 'film' облёт трассы, 'race' окна гонщиков, 'podium' награждение
  // beat: толчок музыки 0…1, без неё мир качается сам
  update(race, people, dt, beat) {
    this.time += dt;
    race.karts.forEach((k, i) => {
      const o = people[i], look = `${o.color} ${o.number}`; if (this.dress[i] !== look) { this.dress[i] = look; this.karts[i].paint(o.color, o.number); this.fx.color(i, o.color); this.trails.color(i, o.color); this.world.live.colors[i] = o.color; }
      if (this.mode !== 'podium') { this.karts[i].pose(k, this.track, dt, this.time); if (i < this.cams.length) this.karts[i].arcs(k, race.canShove(k), dt); }
    });
    this.world.update(this.time, race, beat);
    if (this.mode === 'podium') this.#stand(dt); else { this.things.update(race, dt, this.time); if (this.mode === 'race') this.cams.forEach((c, i) => this.#follow(c, race.karts[i], dt)); }
    this.fx.update(this.mode === 'podium' ? null : race, this.track, dt, this.time); this.trails.update(this.mode === 'race' ? race : null, this.karts, dt, this.time); for (const c of this.cams) c.wave += dt;
    if (this.mode === 'film') this.#fly(dt);
  }
  // Камера стоит в осях карта: назад по дороге, вверх от полотна. Поэтому в трубе она кренится вместе с ним, а карт всегда в одном месте окна и одного размера.
  // Разгоняется поле зрения: камера ровно настолько подъезжает. Ушёл вбок, прыгнул, получил толчок: карт чуть сдвигается в окне, камера догоняет
  #follow(c, k, dt) {
    const { camera } = c, { track, calm } = this, live = calm ? 0 : 1, done = k.finished !== null, lane = k.lane || 0, up = k.up || 0, fly = !!k.fly, tall = camera.aspect < 1.2 ? 1 : 0, first = c.yaw === null;
    track.place(k.s, k.d, 0, p, lane); track.at(k.s + (done ? 0 : clamp(k.v * .13, 0, 6)), w, lane); const lead = w.a, seen = Math.atan((track.at(k.s + 20, q, lane).y - track.at(k.s, w, lane).y) / 20), roll = p.roll || 0;
    const nx = -Math.cos(p.a) * Math.sin(roll), ny = Math.cos(roll), nz = -Math.sin(p.a) * Math.sin(roll);
    if (first) { c.yaw = lead; c.turn = 0; c.d = c.was = k.d; c.v = k.v; c.hill = seen; c.up = up; c.lane = lane; c.bank = roll; }
    // Сменилась полоса или d перескочило через потолок трубы: числа прыгнули, место в мире нет. Сдвигаем сглаженное d вслед, а остаток, если он есть, плавно гасим в мире
    const jump = !first && (lane !== c.lane || Math.abs(k.d - c.was) > 5); if (jump) c.d += k.d - c.was; c.lane = lane; c.was = k.d;
    c.up += (up - c.up) * soft(fly ? 9 : 10, dt); c.up = up - clamp(up - c.up, -.55 - c.fly * .6, .75 + c.fly * .6); A.set(p.x + nx * c.up, p.y + ny * c.up, p.z + nz * c.up);
    if (jump) { D.copy(c.last).addScaledVector(c.move, dt).sub(A); if (D.length() < 6) c.off.add(D); } c.off.multiplyScalar(Math.exp(-7 * dt)); if (!first && dt && !jump) c.move.copy(A).sub(c.last).divideScalar(dt); c.last.copy(A); A.add(c.off);
    const quick = soft(done ? 3 : 6.5, dt); c.yaw += turn(lead - c.yaw) * quick; c.turn += turn((k.h || 0) * (.7 - c.fly * .45) + (k.drift || 0) * .08 - c.turn) * quick; c.hill += (seen * .8 + (fly ? (k.pitch || 0) * .1 : 0) - c.hill) * soft(4.5, dt);
    // Крен: полный оборот остаётся непрерывным и через потолок. При calm на стенке меньше и мягче
    c.bank += turn(roll - (calm ? Math.sin(roll) * .45 : 0) - c.bank) * soft(calm ? 4.5 : 9, dt);
    c.v += (k.v - c.v) * soft(2.6, dt); c.d += (k.d - c.d) * soft(9, dt); c.fast += (clamp((k.v - 12) / (KART.top - 12)) - c.fast) * soft(3, dt); c.fly += ((fly ? 1 : 0) - c.fly) * soft(2.6, dt);
    const rush = k.boost > 0 || k.broom > 0 ? 1 : 0; c.wide += (rush - c.wide) * soft(rush ? 9 : 2.4, dt); c.roll += ((k.drift || 0) * .022 + (fly ? clamp((k.steer || 0) * .16, -.16, .16) : 0) - c.roll) * soft(4, dt); c.shake *= Math.exp(-7 * dt);
    for (let rest = dt; rest > 0; rest -= .016) { const g = Math.min(rest, .016); c.vdip += (-c.dip * 190 - c.vdip * 17) * g; c.dip += c.vdip * g; c.vkick += (-c.kick * 150 - c.vkick * 16) * g; c.kick += c.vkick * g; }
    c.round = done ? Math.min(1, c.round + dt * .6) : Math.max(0, c.round - dt * .5); // финишировал: камера отплывает вбок и заглядывает гонщику в лицо. На старте наоборот
    // Оси: по дороге, потом крен вокруг неё, потом поворот вокруг нормали
    const near = c.round * c.round * (3 - 2 * c.round), sa = Math.sin(c.yaw), ca = Math.cos(c.yaw), sh = Math.sin(c.hill), ch = Math.cos(c.hill), sb = Math.sin(c.bank), cb = Math.cos(c.bank), a = c.turn + near * 2.5, sn = Math.sin(a), cs = Math.cos(a);
    F0.set(sa * ch, sh, -ca * ch); X0.set(ca, 0, sa); U0.set(-sa * sh, ch, ca * sh); X.copy(X0).multiplyScalar(cb).addScaledVector(U0, sb); U.copy(U0).multiplyScalar(cb).addScaledVector(X0, -sb); F.copy(F0).multiplyScalar(cs).addScaledVector(X, sn); X.multiplyScalar(cs).addScaledVector(F0, -sn);
    const fov = VIEW.fov[tall] + (calm ? 2 : c.fast * VIEW.fast + c.wide * VIEW.rush), tan = Math.tan(fov * Math.PI / 360), air = VIEW.fly; c.lag += (live * clamp((k.v - c.v) * .012, -.05, .06) * (1 - c.round) - c.lag) * soft(9, dt);
    const far = VIEW.size[tall] / tan * (1 + c.fly * (air.size - 1) + c.wide * VIEW.far * live + c.lag - near * .12), low = VIEW.low[tall] + (air.low - VIEW.low[tall]) * c.fly - live * c.wide * .03 - near * .12, at = (VIEW.at[tall] + (air.at - VIEW.at[tall]) * c.fly) * (1 - near * .5);
    let side = live * (tall || fly ? .65 : 1) * (.85 * Math.tanh((c.d - k.d) / .85) + c.kick) * (1 - near); K.copy(A).addScaledVector(U, .85); // середина карта
    const pos = camera.position.copy(K).addScaledVector(F, -Math.cos(low) * far).addScaledVector(U, Math.sin(low) * far + c.dip * .35).addScaledVector(X, side);
    this.#inside(c, k, done ? k.s : k.s - far * Math.cos(low) * (1 - near), lane, pos, dt);
    // Наклон головы: карт всегда на своей высоте в окне. Боковой сдвиг не трогаем, он и показывает толчок
    D.copy(K).sub(pos); const down = Math.atan2(-D.dot(U), D.dot(F)), v = Math.atan(at * tan) - down, sv = Math.sin(v), cv = Math.cos(v); D.copy(F).multiplyScalar(cv).addScaledVector(U, sv); U.multiplyScalar(cv).addScaledVector(F, -sv);
    camera.quaternion.setFromRotationMatrix(M.makeBasis(X, U, D.negate()));
    if (live) { const t = this.time * 41; camera.rotateZ(-c.roll - c.kick * .03); camera.rotateX(Math.sin(t) * c.shake * .035); camera.rotateY(Math.cos(t * 1.3) * c.shake * .03); }
    if (Math.abs(camera.fov - fov) > .05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    c.lines = live * (1 - c.round) * clamp(c.wide * .7 + (k.draft || 0) * .3 + Math.max(0, c.fast - .85) * .7 + c.fly * .25);
  }
  // Камера не проваливается под дорогу, не вылезает за бортик и за стенку трубы
  #inside(c, k, s, lane, pos, dt) {
    const { track } = this, clear = 1.15, deep = lane ? 0 : track.deep(s), m = lane ? 0 : track.tube(s); track.at(s, w, lane); const cos = Math.cos(w.a), sin = Math.sin(w.a), side = (pos.x - w.x) * cos + (pos.z - w.z) * sin; let push = 0;
    if (m > .02) { // полотно здесь дуга радиуса r, её середина над дорогой
      const r = TUBE / m, y = pos.y - w.y - r, rho = Math.hypot(side, y), most = r - clear; if (rho > most) { const f = most / rho - 1; pos.x += cos * side * f; pos.z += sin * side * f; pos.y += y * f; }
    } else if (deep < .5) {
      const floor = w.y + (track.shelf(s, lane) || track.ramp(s, lane) * .9) + clear; if (pos.y < floor) pos.y = floor;
      const lim = track.lim(s, lane) - .5; if (Math.abs(side) > lim && !(this.mode === 'race' && track.join(s, side, lane, .5))) push = Math.sign(side) * lim - side; // у развилки соседняя полоса тоже своя
    }
    c.push += (clamp(push, -4, 4) - c.push) * soft(4.5, dt); pos.x += cos * c.push; pos.z += sin * c.push;
  }
  #fly(dt) { // над дорогой по ходу от самого старта, каждый заезд сначала. В трубе ниже и по середине, иначе упрёмся в потолок
    const { track, calm } = this, t = this.time - this.from, s = 10 + (calm ? 0 : t * 20 % (track.length - 40)), m = track.tube(s); track.at(s, p); track.at(s + 34, q); const d = calm ? -5 : -5 * Math.cos(t * .35);
    const x = Math.cos(p.a) * d * (1 - m * .6), z = Math.sin(p.a) * d * (1 - m * .6), y = Math.max(p.y, track.at(s + 12, w).y - 2) + Math.max(track.ramp(s), track.ramp(s + 5)) + 9.5 - m * 2.8; this.high = this.high === null || Math.abs(y - this.high) > 6 ? y : this.high + (y - this.high) * soft(3, dt);
    this.film.position.set(p.x + x, this.high, p.z + z); this.film.lookAt(look.set(q.x + Math.cos(q.a) * 2, q.y + 1.5, q.z + Math.sin(q.a) * 2));
  }
  // Пьедестал на стартовой прямой: order — номера картов с первого места
  celebrate(order) {
    this.mode = 'podium'; this.podium = order.slice(0, 3); this.party = { time: 0, next: .3, side: 1 }; this.things.dispose(); this.things = { update() {}, dispose() {} };
    const colors = ['#ffcf3f', '#cfd8e6', '#d9935a'], high = [1.5, 1, .6], at = this.track.plan.podium ?? 26; // где стоит пьедестал: обычно сразу за стартом. В «Квартире» там трамплин, поэтому перед стартом
    this.karts.forEach((k, i) => { k.group.visible = this.podium.includes(i); });
    this.podium.forEach((i, n) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.9, high[n], 28), new THREE.MeshLambertMaterial({ color: colors[n] }));
      const d = [0, -4.1, 4.1][n]; this.track.place(at, d, high[n] / 2, p); m.position.set(p.x, p.y, p.z); this.scene.add(m);
    });
  }
  #stand(dt) {
    const at = this.track.plan.podium ?? 26;
    this.podium.forEach((i, n) => {
      const k = { s: at, d: [0, -4.1, 4.1][n], h: Math.PI + [0, .3, -.3][n], v: 0, up: [1.5, 1, .6][n], vy: 0, steer: 0, drift: 0, charge: 0, level: 0, boost: 0, lid: 0, broom: 0, wet: 0, magnet: 0, spin: 0, safe: 0, rough: false, air: false, roulette: 0, item: null, place: n + 1, finished: 1 };
      this.karts[i].pose(k, this.track, dt, this.time); this.karts[i].cheer(this.time + n * .4);
    });
    // Залпы конфетти по очереди с двух сторон, первый сразу с обеих
    const o = this.party; o.time += dt; if (dt && o.time > o.next) { const both = o.next < 1; o.next = o.time + (this.calm ? 3 : 1.15); for (const s of both ? [-1, 1] : [o.side]) { this.track.place(at + 1, s * 7.5, .4, p); this.fx.volley(p, -s, p.a, both ? 90 : 60); } o.side *= -1; }
    const a = this.calm ? 0 : Math.sin(this.time * .5) * .24, near = this.calm ? 0 : Math.max(0, 1 - o.time / 1.8) ** 3, far = 11 + near * 9; this.track.at(at, p);
    this.film.position.set(p.x + Math.sin(-p.a + a) * -far, p.y + 3.6 + near * 3, p.z - Math.cos(-p.a + a) * far); this.film.lookAt(look.set(p.x, p.y + 2, p.z));
  }
  #size() {
    const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight), k = Math.min(devicePixelRatio, WIDTHS[this.level] / w), key = `${w} ${h} ${k}`;
    if (key !== this.key) { this.key = key; this.renderer.setPixelRatio(k); this.renderer.setSize(w, h, false); } return [w, h];
  }
  // Силуэты своих карт всех окон одним проходом в маску
  #masks(w, h) {
    const r = this.renderer, { mask } = this, W = r.domElement.width, H = r.domElement.height, kx = W / w, ky = H / h; if (mask.width !== W || mask.height !== H) mask.setSize(W, H);
    mask.scissor.set(0, 0, W, H); mask.viewport.set(0, 0, W, H); r.setRenderTarget(mask); r.setClearColor(0x000000, 0); r.clear(true, false, false); r.autoClear = false;
    this.cams.forEach((c, i) => {
      const k = this.karts[i], [x, y, ww, hh] = this.views[i], vw = w * ww * kx, vh = h * hh * ky; mask.viewport.set(w * x * kx, H - h * y * ky - vh, vw, vh); mask.scissor.copy(mask.viewport); r.setRenderTarget(mask); this.#shape(c.camera, vw / vh);
      c.camera.layers.set(MASK); k.group.visible = true; r.render(k.group, c.camera); c.camera.layers.set(0);
    });
    r.setRenderTarget(null); r.autoClear = true;
  }
  #shape(camera, aspect) { if (Math.abs(camera.aspect - aspect) > 1e-4) { camera.aspect = aspect; camera.updateProjectionMatrix(); } }
  // Обводка поверх готового окна: только вокруг карта
  #rim(c, i, tall) {
    const k = this.karts[i], r = this.renderer, { camera } = c; look.copy(k.group.position); D.set(0, k.wing.visible ? 1.4 : .95, 0).applyQuaternion(k.turn.quaternion); look.add(D); const far = Math.max(1.5, look.distanceTo(camera.position)); look.project(camera); if (look.z > 1) return;
    const half = (k.wing.visible ? 3.1 : k.broom.visible || k.feathers.visible || k.can.visible ? 2.6 : 1.95) / (far - 1) / Math.tan(camera.fov * Math.PI / 360), wide = Math.max(1.5, tall * r.getPixelRatio() * .0036);
    this.rims.forEach((m, n) => { const u = m.material.uniforms; u.box.value.set(look.x, look.y, half / camera.aspect, half); u.size.value.set(this.mask.width, this.mask.height); u.wide.value = wide; u.tone.value.setStyle(k.color, THREE.LinearSRGBColorSpace); if (!n) m.material.stencilRef = i + 1; });
    r.autoClear = false; r.render(this.rim, camera); r.autoClear = true;
  }
  #hide(i) { const { position: eye } = this.cams[i].camera, far = Math.max(4.2, this.karts[i].group.position.distanceTo(eye) - 1.4); this.karts.forEach((k, j) => { k.group.visible = i === j || k.group.position.distanceTo(eye) > far; }); }
  draw() {
    if (this.old) this.#forget(); const [w, h] = this.#size(), r = this.renderer;
    const place = ([x, y, ww, hh]) => { const vw = w * ww, vh = h * hh, bottom = h - h * y - vh; r.setViewport(w * x, bottom, vw, vh); r.setScissor(w * x, bottom, vw, vh); return vw / vh; };
    const shots = cams => cams.map(c => { const { camera } = c, wide = camera.aspect; look.copy(this.world.sun).multiplyScalar(500).add(camera.position); D.copy(this.world.sun).transformDirection(camera.matrixWorldInverse); look.project(camera); const front = clamp((-D.z - .15) / .35); // солнце сбоку за краем окна ещё светит, дальше гаснет
      return { sun: { x: clamp(look.x * .5 + .5, -1, 2), y: clamp(look.y * .5 + .5, -1, 2) }, light: front * clamp(1.6 - Math.max(Math.abs(look.x), Math.abs(look.y)) * .7), rush: this.calm || !(c.wide > 0) ? 0 : clamp(c.wide * .85 + c.fly * .12), wave: clamp(c.wave / .5), punch: this.calm || !(c.wave < .5) ? 0 : (1 - c.wave / .5) * (this.views.length > 2 ? .8 : 1), wide }; });
    const polish = (views, cams) => { if (this.level < 2 || !this.world.look) return; place([0, 0, 1, 1]); this.finish.draw(this.world.look, views, shots(cams)); }; // слабый экран обходится без свечения
    const shot = (camera, view) => { this.#shape(camera, place(view)); r.render(this.scene, camera);
    }, lines = (c) => { if (!(c.lines > .03)) return; const u = this.lines.material.uniforms; u.power.value = c.lines; u.time.value = this.time; u.wide.value = c.camera.aspect; r.autoClear = false; r.render(this.over, c.camera); r.autoClear = true; };
    // Шлейфы и марево: в каждом окне то, что преломляет копию кадра, снятую последним проходом. Слабому экрану остаётся только свечение
    const glass = () => { const some = this.world.glass.children.length; if (!some && !this.trails.on) return; const full = this.level >= 2; this.world.glass.visible = full; if (!full && !this.trails.on) return;
      GRAB.bend.value = full ? 1 : 0; if (full) GRAB.grab.value = this.finish.copy; GRAB.screen.value.set(r.domElement.width, r.domElement.height); r.autoClear = false;
      this.cams.forEach((c, i) => { const v = this.views[i]; place(v); GRAB.rect.value.set(v[0], 1 - v[1] - v[3], v[0] + v[2], 1 - v[1]); own(i, true); r.render(this.air, c.camera); }); r.autoClear = true; };
    const near = [2000, 1300, 700, 700][this.cams.length - 1] ?? 700; // тень картом: вблизи, дальше хватает мягкого пятна
    const own = (i, hide) => { if (hide) this.#hide(i); this.trails.own(i, this.karts); this.eye = (i < 0 ? this.film : this.cams[i].camera).position; this.karts.forEach((k, j) => k.own(i === j, this.level > 0 && k.group.position.distanceToSquared(this.eye) < near)); this.things.own?.(i); this.fx.own(i, this.karts); };
    if (this.mode === 'race') { this.scene.updateMatrixWorld(); this.#masks(w, h); this.cams.forEach((c, i) => { // чужой карт вплотную к камере закрыл бы полэкрана: в этом окне его нет
      this.#hide(i); own(i); shot(c.camera, this.views[i]); }); polish(this.views.length, this.cams); glass();
      this.cams.forEach((c, i) => { place(this.views[i]); own(i); lines(c); this.#rim(c, i, h * this.views[i][3]); });
    } else { if (this.mode === 'film') this.karts.forEach(k => { k.group.visible = true; }); own(-1); shot(this.film, [0, 0, 1, 1]); polish(1, [{ camera: this.film, wide: 0 }]); }
    // экран не успевает полторы секунды подряд: картинка мельче, скорость игры прежняя
    const now = performance.now(), ms = now - this.last; this.last = now;
    if (ms < 200) { this.slow += ((ms > 24 ? 1 : 0) - this.slow) * .02; if (++this.frames > 90 && this.slow > .6 && this.level) { this.level--; this.slow = this.frames = 0; } }
  }
  // Новый мир выходит на экран в три шага, порознь: warm просит собрать шейдеры, ready говорит, что они готовы, prime прячет в кадр то, что покажется позже. Иначе первый кадр стоит секунду
  warm() { this.#size(); for (const c of [this.film, ...this.cams.map(c => c.camera)]) this.renderer.compile(this.scene, c); this.renderer.compile(this.over, this.film); this.renderer.compile(this.rim, this.film); this.renderer.compile(this.air, this.film); this.#forget(); }
  // Прежние карты и эффекты уходят, когда новые уже попросили шейдеры: они те же самые, и собирать их заново не придётся
  #forget() { for (const o of this.old ?? []) o?.dispose(); this.old = null; }
  // Мир выходит в кадр по частям, по одной за вызов: видеокарта готовит краски прямо во время рисования, и разом это до секунды. Скажет true, когда показаны все.
  // Части равны по труду, а не по числу вещей: дорого стоит первая встреча с новой краской, дешевле новая картинка, вещь знакомой краски почти даром
  piece(parts = 8) {
    const r = this.renderer; if (!this.queue) {
      const met = new Set(), fresh = k => !met.has(k) && !!met.add(k); let sum = 0; this.queue = []; this.seen = [];
      this.scene.traverse(o => {
        if (!o.isMesh || o.layers.mask !== 1) return; const shape = Object.keys(o.geometry.attributes).join(); let cost = o.geometry.attributes.position.count / 4e5;
        for (const m of [o.material].flat()) { if (fresh(`${r.properties.get(m).currentProgram?.id ?? m.uuid} ${m.blending} ${m.side} ${shape}`)) cost++; for (const v of [m.map, ...Object.values(m.uniforms ?? {}).map(u => u?.value)]) if (v?.isTexture && fresh(v.uuid)) cost += .3; }
        sum += cost; this.queue.push([o, o.frustumCulled, cost]); o.layers.mask = 0; o.frustumCulled = false;
      }); this.share = sum / parts; r.shadowMap.needsUpdate = false;
    }
    const now = []; for (let cost = 0; this.queue.length && cost < this.share;) { const q = this.queue.shift(); cost += q[2]; q[0].layers.mask = 1; now.push(q); }
    // То, что до своего часа спрятано (предметы, щит, крыло, диско-шар), показываем здесь же, за шторкой: иначе краску для него видеокарта готовит посреди заезда, и картинка дёргается
    const back = [], show = o => { for (let q = o; q; q = q.parent) if (!q.visible) { q.visible = true; back.push(() => { q.visible = false; }); } const g = o.geometry; if (o.frustumCulled) { o.frustumCulled = false; back.push(() => { o.frustumCulled = true; }); } if (o.isInstancedMesh && !o.count) { o.count = 1; back.push(() => { o.count = 0; }); } if (g.instanceCount === 0) { g.instanceCount = 1; back.push(() => { g.instanceCount = 0; }); } if (!g.drawRange.count) { g.setDrawRange(0, 3); back.push(() => g.setDrawRange(0, 0)); } };
    for (const [o] of now) show(o); if (!this.queue.length) this.scene.traverse(o => { if (o.isPoints || o.isLine) show(o); }); r.setScissorTest(false); r.setViewport(0, 0, innerWidth, innerHeight); r.render(this.scene, this.film);
    if (!this.queue.length) { GRAB.grab.value = this.finish.grab(); for (const s of [this.air, this.over, this.rim]) { s.traverse(o => { if (o.isMesh) show(o); }); r.render(s, this.film); } } for (const f of back) f(); r.setScissorTest(true);
    for (const [o, cull] of now) { o.frustumCulled = cull; o.layers.mask = 0; this.seen.push(o); }
    if (this.queue.length) return false; for (const o of this.seen) o.layers.mask = 1; this.queue = this.seen = null; r.shadowMap.needsUpdate = true; return true;
  }
  get ready() { return this.renderer.info.programs.every(p => p.isReady()); }
  prime() { const hidden = this.karts.flatMap(k => [k.wing, k.broom, ...k.snacks]).filter(o => !o.visible); for (const o of hidden) o.visible = true; this.scene.updateMatrixWorld(); this.#masks(...this.#size()); for (const o of hidden) o.visible = false; }
}
