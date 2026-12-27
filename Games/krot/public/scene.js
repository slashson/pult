// Сцена: ставит всех по местам, ведёт камеру и свет, показывает события. Берёт только то, что и так видно всем.
import { T, TAU, clamp, smooth, spring, ease, mix, put, group, glow, plane, texture, clay, mood } from './model.js';
import { cave } from './cave.js';
import { winch, chainLinks, GEAR, WHEEL } from './winch.js';
import { cage } from './cage.js';
import { beastly, miner } from './miner.js';
import { effects } from './fx.js';
import { pipeline, lens } from './post.js';
import { LETTERS } from './numbers.js';
import { SLOTS, sooted } from './shift.js';

export function stage(canvas, game) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.NoToneMapping;
  const scene = new T.Scene(), top = new T.Scene(), camera = new T.PerspectiveCamera(33, 16 / 9, .1, 90), post = pipeline(renderer), w = game.world; scene.background = new T.Color(0x120406); scene.fog = new T.Fog(0x3a0f07, 17, 46);

  /* ---------- отражения для блеска касок и очков: комнатка из светящихся панелей ---------- */
  const room = new T.Scene(), panel = (color, power, x, y, z, a, b, c) => put(room, new T.Mesh(new T.BoxGeometry(a, b, c), new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(power), side: T.DoubleSide })), x, y, z);
  room.background = new T.Color(0x1c0805); panel(0xff5a18, 2.2, 0, -4, 0, 24, .1, 24); panel(0xffe6c4, 3.6, -5, 5, 5, 4, .1, 3); panel(0xff7a30, 1.6, 8, 1, 0, .1, 5, 8); panel(0xff5418, 1.4, -8, 0, -1, .1, 4, 8); panel(0xfff3dc, 2.6, 3, 4, 8, 3, 1.6, .1);
  const maker = new T.PMREMGenerator(renderer); scene.environment = maker.fromScene(room, .04).texture; maker.dispose();

  /* ---------- свет ---------- */
  const sky = new T.HemisphereLight(0xc4bcd8, 0xe0683c, 1), key = new T.DirectionalLight(0xf3f4ff, 2), back = new T.DirectionalLight(0xff6a24, 1.6), low = [-5.5, 5.5].map(x => put(scene, new T.PointLight(0xff6a1e, 24, 14, 1.7), x, -2.6, 2.6)); scene.add(sky, key, key.target, back, back.target);
  key.position.set(-4.5, 9, 9); back.position.set(3, -1.5, -8); key.castShadow = true; Object.assign(key.shadow.camera, { left: -11, right: 11, top: 6.5, bottom: -6, near: 1, far: 26 }); key.shadow.bias = -.0006; key.shadow.normalBias = .03;
  const spot = new T.SpotLight(0xfff0d2, 0, 20, .2, .55, 1.2), beam = new T.Mesh(new T.CylinderGeometry(.25, 1.32, 9, 40, 1, true), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { power: { value: 0 } },
    vertexShader: 'varying vec2 v;varying float e;void main(){v=uv;vec3 n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);e=abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec2 v;varying float e;uniform float power;void main(){gl_FragColor=vec4(vec3(1.,.93,.78)*pow(max(e,0.),1.8)*(.12+.88*v.y)*power,1.);}' })), disk = new T.Mesh(plane(), new T.MeshBasicMaterial({ map: glow(0, 1).material.map, color: new T.Color(1.5, 1.35, 1.05), transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending })); disk.rotation.x = -Math.PI / 2; scene.add(spot, spot.target, beam, disk);

  /* ---------- мир ---------- */
  const world = cave(scene, w.winches.map(l => l.x)), fx = effects(scene, top, world), chains = chainLinks(scene, w.winches.length), winches = w.winches.map((l, i) => winch(scene, l.x, LETTERS[i], chains, fx)), trap = cage(scene), beast = beastly(), rigs = new Map(game.seats.map((s, i) => [s.id, miner(scene, top, i, beast)]));
  put(scene, beast.head, 0, 0, -30); // первый кадр рисует крота далеко за стеной: видеокарта готовит его заранее
  for (const m of w.miners) Object.assign(rigs.get(m.id).state, { x: m.x, z: .5 });
  const EDGE = 7.9, STAGE = 2.75; // под прожектором стоят между второй и третьей лебёдкой: за спиной чистая стена

  /* ---------- таблички над людьми и лебёдками ---------- */
  const board = (draw, a, b) => { const m = new T.Mesh(plane(), new T.MeshBasicMaterial({ map: texture(draw, a * 160, b * 160), transparent: true, depthTest: false, depthWrite: false })); m.scale.set(a, b, 1); m.renderOrder = 24; m.visible = false; top.add(m); return m; };
  const pill = (text, fill, ink) => (c, a, b) => { c.fillStyle = fill; c.beginPath(); c.roundRect(4, 4, a - 8, b - 8, b * .36); c.fill(); c.fillStyle = ink; c.font = `800 ${b * .46}px Unbounded, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, a / 2, b * .54, a - 40); };
  const hints = new Map(game.seats.map(s => [s.id, { done: board((c, a) => { c.fillStyle = '#0b0b10'; c.beginPath(); c.arc(a / 2, a / 2, a * .49, 0, TAU); c.fill(); c.fillStyle = '#63e07c'; c.beginPath(); c.arc(a / 2, a / 2, a * .4, 0, TAU); c.fill(); c.strokeStyle = '#0b0b10'; c.lineWidth = a * .13; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(a * .31, a * .52); c.lineTo(a * .45, a * .66); c.lineTo(a * .7, a * .37); c.stroke(); }, .44, .44), wrong: board(pill('Не туда!', '#ff4b3a', '#fff'), 2.3, .58) }])), pairs = w.winches.map(() => Object.assign(board(pill('Нужны двое', 'rgba(12,8,10,.86)', '#ffe08a'), 2.95, .58), { wait: 0 })), turns = w.winches.map(() => Object.assign(board(pill('Наоборот!', '#ffd43a', '#1a0d05'), 2.75, .62), { t: 9 }));

  /* ---------- камера ---------- */
  const eye = { p: new T.Vector3(0, 2.5, 17.6), l: new T.Vector3(0, .98, 0) }, goal = { p: new T.Vector3(), l: new T.Vector3() }, tmp = new T.Vector3(); let shake = 0, time = 0, night = 0, stageOn = 0, cut = true, focus = 0, asked = false;
  const shots = {
    wide: () => [0, 2.5, 17.6, 0, .98, 0], role: () => [0, 2.3, 14.6, 0, 2.75, 0], lobby: () => [Math.sin(time * .12) * 1.4, 2.1, 15.8, 0, 1.05, 0],
    close: () => [STAGE, 1.6, [7.6, 8.2, 8.6][w.miners.length < 6 ? 0 : w.miners.length < 8 ? 1 : 2], STAGE, 1.12, 1], crowd: () => [STAGE, 2, 9.8, STAGE, 1.6, 0], replay: (x, back) => [x + .6, 2, 9.4 + back, x, 1.35, 0],
  };

  /* ---------- качество: следим за кадрами и сбавляем, если видеокарта не тянет ---------- */
  let quality = 2, lag = 0, size = '';
  function resize() {
    const wide = Math.max(1, innerWidth), high = Math.max(1, innerHeight), k = Math.min(devicePixelRatio, [1280, 1600, 1920][quality] / wide), a = Math.round(wide * k), b = Math.round(high * k), next = [a, b, quality].join(); if (next === size) return; size = next;
    renderer.setPixelRatio(1); renderer.setSize(a, b, false); post.resize(a, b, quality); key.shadow.mapSize.setScalar([512, 1024, 2048][quality]); key.shadow.map?.dispose(); key.shadow.map = null; camera.aspect = wide / high;
  }

  /* ---------- события ---------- */
  function event(e) {
    const at = e.winch === undefined ? null : w.winches[e.winch], rig = e.id && rigs.get(e.id);
    if (e.type === 'hook') winches[e.winch].event(e);
    if (e.type === 'load') { winches[e.winch].event(e); fx.fly(at.x, .35, .4, e.gold ? 12 : 8, e.gold); fx.flash(at.x, .5, .8, 2.6, e.gold ? 0xffc23a : 0x4fd8ff, .35, 1.4); if (game.phase !== 'warm') fx.say(at.x * .93, 2.75, `+${e.value}`, e.gold ? '#ffcf3a' : '#8cecff'); for (const id of e.ids) rigs.get(id)?.kick(); }
    if (e.type === 'snap') { crash(e.winch, e.ids, e.dark); turns[e.winch].t = 9; if (e.fine) fx.say(at.x * .93, 2.75, `−${e.fine}`, '#ff5a45'); }
    if (e.type === 'flip') { winches[e.winch].event(e); turns[e.winch].t = 0; fx.flash(at.x, GEAR, .6, 3.4, 0xffe9a0, .3, 1.8); fx.spray(at.x, GEAR, .5, 22, { color: 0xffd75a, power: 3, speed: 5, size: .035, life: .5 }); }
    if (e.type === 'grab') { const k = rig?.spot(.95); if (k) fx.spray(k.x, k.y, .7, 4, { power: 1.6, speed: 1.8, size: .02, life: .35 }); }
    if (e.type === 'learned' && rig) { const p = rig.spot(1.7); fx.spray(p.x, p.y, .6, 18, { color: 0x7dff9a, power: 2, speed: 3.4, size: .03 }); rig.kick(); }
    if (e.type === 'gone' && rig) { const p = rig.spot(.8); fx.smoke(p.x, p.y, .4, 10, { color: 0x6a5146, size: 1.3 }); }
    if (e.type === 'phase' && ['drum', 'finale'].includes(e.phase)) cut = true;
  }
  function crash(i, ids, dark) { const at = w.winches[i]; winches[i].event({ type: 'snap', winch: i }); fx.bang(at.x); for (const id of ids) { const r = rigs.get(id); r?.fall(Math.sign(r.state.x - at.x) || 1); } if (!mood.calm) shake = Math.max(shake, dark ? .7 : 1); }

  /* ---------- кто где стоит ---------- */
  const list = () => w.miners.map(m => ({ m, rig: rigs.get(m.id), player: game.seats.find(s => s.id === m.id).player }));
  const dirt = m => .54 * (1 - .55 ** m.soot); // цвет комбинезона виден и под слоем сажи
  const row = (i, n) => (i - (n - 1) / 2) * Math.min(1.5, 11 / n);
  // Кто бежит рядом, расходится на шаг: правила это не меняет, а людей видно всех
  const apart = (me, all) => all.reduce((sum, o) => { const d = me.x - o.x; return o.id === me.id || o.winch !== null || Math.abs(d) >= .6 ? sum : sum + Math.sign(d || (me.id > o.id ? 1 : -1)) * (.6 - Math.abs(d)) * .5; }, 0);
  const seen = x => clamp(x, -EDGE, EDGE); // табличка с номером не уходит за край экрана
  let film = null, star = null; const gasped = new Set(); // какой повтор сейчас идёт, кто стоит под прожектором и кто уже ахнул

  function people(dt, open) {
    const all = list(), phase = game.phase, working = ['warm', 'brief', 'shift', 'lobby'].includes(phase), act = open?.act, on = ['drum', 'verdict'].includes(phase) ? game.verdict?.who ?? null : phase === 'finale' && open.t >= open.reveal ? open.mole : null, came = on !== star; star = on; if (came) gasped.clear();
    for (const s of game.seats) if (s.gone) rigs.get(s.id).hide(true);
    if (act?.type === 'replay') return replay(dt, open, all);
    if (film) { film = null; cut = true; lifted.clear(); } // после повтора склейка, как между повторами
    if (phase !== 'finale') trap.hide(); winches.forEach((v, i) => v.update(dt, phase === 'finale' ? { cart: null } : w.winches[i], w.winches[i].slots.map(id => w.miners.find(m => m.id === id)), { quiet: ['drum', 'verdict', 'finale'].includes(phase) }));
    all.forEach(({ m, rig, player }, i) => {
      rig.dress(player); rig.hide(false); const clean = game.clean.has(m.id), pose = { x: m.x, z: .62, v: 0, turn: 0, soot: dirt(m), dark: night > .5, light: 1 - night, lid: clean ? 9 : 0 }; let face = clean ? 'man' : 'hood';
      if (working) {
        const held = m.winch !== null; pose.v = held ? 0 : m.v; pose.z = held ? -.02 : .62 + (i % 3) * .28; pose.x = held ? m.x : seen(m.x + apart(m, w.miners)); pose.turn = held ? m.face * .62 : clamp(m.v / 3, -1, 1) * 1.1; if (held) { pose.knob = winches[m.winch].knob(m.slot); pose.tilt = m.work * .04 * m.face; }
      } else if (['drum', 'verdict', 'finale'].includes(phase)) {
        const others = all.filter(o => o.m.id !== on), n = others.length, k = others.findIndex(o => o.m.id === m.id), left = Math.ceil(n / 2), side = k < left ? -1 : 1, j = k < left ? left - 1 - k : k - left; pose.x = STAGE + side * (1.38 + j * Math.min(1.12, 2.1 / Math.max(1, left - 1))); pose.z = -.32 + (j % 2) * .4; pose.look = -side * .5; pose.dark = false;
        const t = game.now - game.since, late = phase === 'drum' ? -1 : t - (open?.reveal ?? 0), last = open?.act.type === 'end', free = open && open.how === 'escaped'; // late: сколько секунд прошло, как слетела каска
        if (m.id === on) {
          const show = late >= 0, mole = show && phase === 'finale'; pose.x = STAGE; pose.z = 1; pose.look = 0;
          pose.lid = show ? Math.min(2.3, 1 + late * 1.6) : clamp((t - .5) / 2.4) * .55; face = mole ? 'mole' : show ? 'man' : 'hood'; if (came) pose.fast = true; if (phase === 'verdict' && late > .8) pose.wave = true;
          if (mole) { // голова выскакивает на пружине. Не пойман: хохочет и пляшет. Бригада победила: сверху падает клетка, и он грустит за решёткой
            const pop = last ? 1 : .45 + .55 * spring(late / .7), laugh = free && late > 1.3, shut = !free && (last || late > 1.45); beast.head.scale.set(pop, pop * (1 + (laugh ? Math.sin(time * 26) * .035 : 0)), pop);
            pose.tilt = laugh ? Math.sin(time * 13) * .1 : shut ? Math.sin(time * 1.7) * .07 : 0; pose.nod = laugh ? -.16 : shut ? .3 : 0; pose.look = shut ? Math.sin(time * 2.6) * .3 : 0; if (free && last) pose.cheer = true; pose.bars = shut;
            if (free) trap.hide(); else if (trap.drop(STAGE, 1, last ? 9 : late - 1.05) && !last) { rig.kick(); fx.smoke(STAGE, .25, 1.2, 14, { color: 0xb59a80, size: 1, speed: 2.6, life: .8, wide: 1.8, power: .7 }); fx.spray(STAGE, .2, 1.6, 22, { color: 0xffd27a, speed: 5 }); if (!mood.calm) shake = .7; }
          }
          if (show && rig.shown !== face) { fx.flash(STAGE, 1.6, 1.5, 4, 0xfff2d0, .35, 1.5); fx.smoke(STAGE, 1.5, 1.1, 12, { color: phase === 'finale' ? 0x7a4a2c : 0xd8c8b4, size: 1.1, speed: 2.4, life: .9, power: .8 }); fx.spray(STAGE, 1.6, 1.3, 26, { color: 0xffd27a, speed: 5 }); if (!mood.calm) shake = .55; }
        } else {
          if (late >= j * .07 && !gasped.has(m.id)) { gasped.add(m.id); rig.kick(); } // ахнули: сначала ближние
          const clear = last || phase === 'finale' && late > 1.6 + j * .12; // поняли, чем кончилось: радуются или качают головой
          if (clear && free) { pose.sad = true; pose.nod = .38; pose.look = Math.sin(time * 2.6 + i * 1.7) * .3; } else if (clear) pose.cheer = true; else if (late > .6) pose.look += phase === 'verdict' ? Math.sin(time * 5 + i * 1.3) * .22 : 0;
        }
        if (cut) pose.fast = true;
      } else { pose.x = row(i, all.length); pose.z = .95; pose.dark = false; }
      rig.face(face); rig.pose(dt, pose);
    });
    tags = () => names(dt, all, working && night < .5 ? 1 : 0, ['warm', 'lobby', 'brief'].includes(phase) ? 1 : 0);
  }

  // Таблички: если люди рядом, вторую поднимаем над первой. named: пока все знакомятся, рядом с номером стоит имя
  const lifted = new Map(); let naming = 1, tags = null; // tags зовём, когда камера уже на месте
  function names(dt, all, show, named, only) {
    const placed = [], height = o => lifted.get(o.m.id)?.y ?? 0, k = ease(dt, .09); naming += (named - naming) * ease(dt, .12); for (const { m, rig } of [...all].sort((a, b) => height(a) - height(b) || a.rig.state.x - b.rig.state.x)) { // кто был ниже, там и остаётся: таблички не скачут
      if (only && !only(m)) { rig.label(0, 0, 0, camera); continue; }
      const near = eye.p.z - rig.state.z - .25, mid = mix(eye.p.x, eye.l.x, near / (eye.p.z - eye.l.z)), edge = Math.tan(camera.fov * Math.PI / 360) * camera.aspect * near * .9;
      const half = named ? rig.wide / 2 + .04 : .32, x = clamp(rig.state.x, mid - edge + half, mid + edge - half); let level = 0; // у края экрана табличка сдвигается внутрь
       while (placed.some(p => p.level === level && Math.abs(p.x - x) < p.half + half)) level++; placed.push({ x, level, half });
      const was = lifted.get(m.id) ?? { y: level, a: show }; was.y += (level - was.y) * k; was.a += (show - was.a) * k; lifted.set(m.id, was); const y = mix(2.2 + was.y * .68, 2.1 + was.y * .47, naming); rig.label(y, was.a, naming, camera, x - rig.state.x);
      const h = hints.get(m.id); for (const kind of ['done', 'wrong']) { h[kind].visible = game.phase === 'warm' && (kind === 'wrong' ? m.hint === kind : game.ready.has(m.id)); if (h[kind].visible) { h[kind].position.set(x + rig.state.lean * 1.35 + (kind === 'done' ? rig.wide / 2 + .12 : 0), y + (kind === 'done' ? 0 : .54), rig.state.z + .3); h[kind].quaternion.copy(camera.quaternion); } }
    }
    for (const [id, h] of hints) if (!all.some(o => o.m.id === id)) h.done.visible = h.wrong.visible = false;
  }

  /* ---------- повтор проделки ---------- */
  function replay(dt, open, all) {
    const { act, t, mole } = open, frames = act.frames, trick = act.trick, now = act.from + (t - act.at); if (film !== act) { film = act; trap.hide(); for (const v of winches) Object.assign(v.state, { mode: 'none', whip: 0, down: 0 }); lifted.clear(); stageOn = 0; act.done = false; act.turned = new Map(); act.reach = frames.map(f => (f.miners.find(m => m[0] === mole)?.[1] ?? 0) - w.winches[trick.winch].x).reduce((a, b) => Math.abs(b) > Math.abs(a) ? b : a, 0); for (const { m, rig } of all) Object.assign(rig.state, { tumble: 0, soot: dirt({ soot: sooted(w, m.id, trick.snap) }) }); cut = true; }
    let i = frames.findLastIndex(f => f.at <= now); i = clamp(i, 0, Math.max(0, frames.length - 2)); const a = frames[i], b = frames[i + 1] ?? a; if (!a) return; const k = clamp((now - a.at) / Math.max(.001, b.at - a.at));
    const at = id => { const p = a.miners.find(m => m[0] === id), q = b.miners.find(m => m[0] === id) ?? p; return p && { x: mix(p[1], q[1], k), v: (q[1] - p[1]) / Math.max(.02, b.at - a.at), winch: p[2], slot: p[3], spin: p[4], face: p[5] }; }, folk = new Map(all.map(({ m }) => [m.id, at(m.id)]));
    for (const [id, p] of folk) if (p) { act.turned.set(id, (act.turned.get(id) ?? 0) + Math.abs(p.spin) * dt); p.id = id; p.turned = act.turned.get(id); }
    winches.forEach((v, n) => { const c = a.carts[n], d = b.carts[n]; v.update(dt, { cart: c && { ...c, h: d?.n === c.n ? mix(c.h, d.h, k) : c.h, v: d?.n === c.n ? (d.h - c.h) / .05 : 0, crack: null } }, SLOTS.map((_, s) => [...folk.values()].find(p => p?.winch === n && p.slot === s)), { back: folk.get(mole)?.spin && Math.sign(folk.get(mole).spin) !== c?.dir ? mole : null }); });
    if (!act.done && now >= trick.snap.at) { act.done = true; crash(trick.winch, trick.snap.ids, false); }
    // Прохожих в повторе нет: они заслоняли бы крота. Кого отбросило обрывом, тот остаётся
    const hit = id => act.done && trick.snap.ids.includes(id), stays = id => id === mole || folk.get(id)?.winch === trick.winch || hit(id), near = [...folk.values()].filter(Boolean); all.forEach(({ m, rig, player }, i) => {
      rig.dress(player); const p = folk.get(m.id); if (!p) return; const held = p.winch !== null, guilty = m.id === mole; rig.hide(!stays(m.id)); rig.face(guilty ? 'mole' : 'hood'); if (guilty) beast.head.scale.setScalar(1); rig.pose(dt, { x: held ? p.x : seen(p.x + apart(p, near)), z: held ? -.02 : guilty ? 1.18 : .62 + (i % 2) * .28, v: held ? 0 : p.v, turn: held ? p.face * .62 : clamp(p.v / 3, -1, 1) * 1.1, knob: held ? winches[p.winch].knob(p.slot) : null, soot: dirt({ soot: sooted(w, m.id, trick.snap) + (hit(m.id) && !trick.snap.dark) }), dark: false, lid: 0, fast: cut });
    });
    tags = () => names(dt, all, 1, 0, m => stays(m.id)); const him = folk.get(mole), wrong = him?.winch === trick.winch && him.spin && Math.sign(him.spin) !== a.carts[trick.winch]?.dir; counter.visible = !!wrong; if (wrong) { const knob = w.winches[him.winch].x + SLOTS[him.slot] - Math.sign(SLOTS[him.slot]) * WHEEL.dx; counter.position.set(knob, WHEEL.y, .95); counter.scale.set(.46 * Math.sign(him.spin), .46, 1); counter.rotation.z = -act.turned.get(mole) * TAU * Math.sign(him.spin); }
    if (him) { act.x = him.x; act.v = him.winch === null ? him.v : 0; }
  }
  const counter = (() => { const g = group(top), from = winches[0].sign.children; g.add(...from.map(m => { const c = new T.Mesh(m.geometry, m.material.clone()); c.position.copy(m.position); c.material.opacity = 1; c.material.depthTest = false; c.renderOrder = m.renderOrder + 20; return c; })); g.children[1].material.color.set(0xff3a22); g.visible = false; return g; })();

  /* ---------- кадр ---------- */
  function frame(dt) {
    resize(); time += dt; const calm = mood.calm = !!Pult.settings.calm, phase = game.phase, r = game.reveal, t = game.now - game.since; let open = null;
    if (phase === 'finale' && r) { const act = r.acts.findLast(a => t >= a.at) ?? r.acts[0]; open = { ...r, act, t, reveal: r.how === 'caught' ? 0 : 2.1 }; }
    if (time > .3 && beast.head.parent === scene) beast.head.visible = false; counter.visible = false; tags = null; chains.begin(); people(dt, open); chains.end();

    const show = ['drum', 'verdict'].includes(phase) || open && open.act.type !== 'replay', ask = open && open.t < open.reveal, kind = show ? open?.act.type === 'end' || ask ? 'crowd' : 'close' : open ? 'replay' : phase === 'role' ? 'role' : phase === 'lobby' ? 'lobby' : 'wide';
    const at = open?.act.trick ? w.winches[open.act.trick.winch].x : 0, off = calm ? open?.act.reach ?? 0 : (open?.act.x ?? at) + (open?.act.v ?? 0) * .22 - at, far = Math.abs(off), [a, b, c, d, e, f] = shots[kind](at + Math.sign(off) * clamp((far - 2) * .7, 0, far / 2), Math.max(0, far - 5.5) * 1.1); // в повторе крот убегает: камера ведёт его и отъезжает, но лебёдку не теряет. «Меньше движения»: сразу стоит так, чтобы видно было и лебёдку, и крота
    goal.p.set(a, b, c); goal.l.set(d, e, f); if (kind === 'close' && !calm) goal.p.z -= Math.min(.8, t * .2);
    if (asked !== ask) { asked = ask; cut = true; } if (cut) { eye.p.copy(goal.p); eye.l.copy(goal.l); cut = false; } else { const q = ease(dt, kind === 'replay' ? .22 : .42); eye.p.lerp(goal.p, q); eye.l.lerp(goal.l, q); }
    shake = Math.max(0, shake - dt * 2.4); const j = shake * shake * .22; camera.position.copy(eye.p); camera.position.x += Math.sin(time * 61) * j + (calm ? 0 : Math.sin(time * .31) * .12); camera.position.y += Math.sin(time * 53 + 1) * j; camera.lookAt(eye.l);
    camera.fov = camera.aspect >= 16 / 9 ? 33 : 2 * Math.atan(Math.tan(33 * Math.PI / 360) * 16 / 9 / camera.aspect) * 180 / Math.PI; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); tags?.();
    fx.aim(tmp.set((clamp(w.crystals / game.plan) - .5) * .86, .86, .955).unproject(camera).clone());

    /* свет: ночь, прожектор, повтор */
    const dim = open?.act.type === 'end' ? .45 : show ? .8 : w.dark ? 1 : phase === 'role' ? .5 : ['talk', 'vote', 'count'].includes(phase) ? .35 : 0; night += (dim - night) * ease(dt, w.dark || show ? .18 : .4); stageOn += ((show ? 1 : 0) - stageOn) * ease(dt, .16); if (show && dt && t < .1) stageOn = Math.max(stageOn, .3);
    const day = 1 - night, hot = game.shift === 2 && !['talk', 'vote', 'count'].includes(phase) ? 1 : 0; focus += (hot - focus) * ease(dt, 2.5); sky.intensity = mix(.05, .85, day) + focus * .2; key.intensity = 2 * day * day; back.intensity = mix(.22, 1.5, day); for (const l of low) l.intensity = mix(4, 24 + focus * 22, day) * (.92 + .08 * Math.sin(time * 5.1 + l.position.x)); clay.envMapIntensity = mix(.12, 1, day);
    world.update(dt, { fire: mix(.2, 1, day) * (1 + focus * .22), rise: focus * .75 + Math.sin(time * .8) * .04 }); fx.update(dt);
    const z = 1, swing = open && t < open.reveal ? Math.sin(t * 4.4) * 4.6 * (1 - smooth(t / open.reveal) ** 3) : 0; spot.position.set(STAGE + swing * .4, 6.8, z + 6.6); spot.target.position.set(STAGE + swing, .8, z); spot.intensity = stageOn * 62; beam.position.set(STAGE + swing * .7, 4.55, z); beam.rotation.z = -swing * .06; beam.material.uniforms.power.value = stageOn * .22; disk.position.set(STAGE + swing, .03, z - .2); disk.scale.set(3.4, 2.4, 1); disk.material.opacity = stageOn * .4;
    lens.gray.value = open?.act.type === 'replay' ? .72 : 0; lens.dim.value += (((open?.act.type === 'replay' ? .55 : show ? .25 : 0)) - lens.dim.value) * ease(dt, .15); if (open?.act.type === 'replay') { tmp.set(open.act.x ?? 0, 1, .3).project(camera); lens.at.value.set(tmp.x / 2 + .5, tmp.y / 2 + .5); lens.ring.value = .3; } else { lens.at.value.set(.5, .5); lens.ring.value = .5; }

    pairs.forEach((m, i) => { const l = w.winches[i], n = l.slots.filter(Boolean).length; m.wait = l.cart && n === 1 && l.cart.hands > .2 && !w.dark ? m.wait + dt : 0; m.visible = m.wait > .9; if (m.visible) { m.position.set(l.x * .945, 1.62, 1.1); m.quaternion.copy(camera.quaternion); m.scale.set(2.95 * spring((m.wait - .9) * 3), .58 * spring((m.wait - .9) * 3), 1); } });
    turns.forEach((m, i) => { m.t += dt; m.visible = m.t < 1.15 && !w.dark; if (m.visible) { const k = spring(m.t * 4) * (1 - smooth((m.t - .95) / .2)); m.position.set(w.winches[i].x * .955, GEAR - .02, .9); m.quaternion.copy(camera.quaternion); m.scale.set(2.75 * k, .62 * k, 1); } });
    post.render(scene, top, camera);
  }

  mood.calm = !!Pult.settings.calm; resize(); post.warm(scene, top, camera);
  // Лаунчер в проверке считает за кадр много шагов. Рисуем один раз, когда все они посчитаны
  let owed = 0, queued = false;
  return {
    event, renderer, camera, rigs, winches,
    draw(dt) {
      owed += dt; if (queued) return; queued = true; if (dt) { lag = dt > .034 ? lag + 1 : Math.max(0, lag - .4); if (lag > 40 && quality) { quality--; lag = 0; } }
      queueMicrotask(() => { queued = false; const all = owed; owed = 0; frame(Math.min(all, .25)); });
    },
  };
}
