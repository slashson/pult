// Метки на столе. Красное: здесь сейчас опасно. Всё обрезано по форме стола и дыре.
import * as T from './lib/three.js';
import * as N from './numbers.js';
import { TAU, clamp, cut, mesh, paint, rand } from './kit.js';
import { paws } from './paws.js';

export function marks(table, S, calm) {
  const decal = (geo, mat, y) => { const m = mesh(table, geo, mat, 0, y, 0); m.visible = false; m.renderOrder = 2; return m; }, basic = more => new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, ...more }), field = () => new T.PlaneGeometry(24, 24).rotateX(-Math.PI / 2);
  const arrows = edge => paint(256, 256, (x, w) => { x.fillStyle = edge ? '#fff' : 'rgb(232 20 24 / .86)'; x.fillRect(0, 0, w, w); x.strokeStyle = edge ? '#000' : '#fff4e0'; x.lineWidth = 30; x.beginPath(); x.moveTo(70, 52); x.lineTo(170, 128); x.lineTo(70, 204); x.stroke(); if (edge) { x.fillStyle = '#000'; x.fillRect(0, 0, w, 13); x.fillRect(0, w - 13, w, 13); } });

  /* полоса лапы: ровно та зона, где цепляет. Жёлтая ползёт за жертвой, красная замерла */
  const LONG = 14 + N.PAW_FAR + N.PAW_WIDE, laneMap = arrows(true), uFill = { value: new T.Color() }, uFlash = { value: 0 }, lane = decal(new T.PlaneGeometry(LONG, N.PAW_WIDE * 2).rotateX(-Math.PI / 2), cut(basic({ map: laneMap }), 'lane', 'float ink = texture2D( map, vMapUv ).r; diffuseColor = vec4( mix( vec3( 1., .9, .74 ), uFill, ink ) + uFlash, opacity * mix( 1., .84, ink ) );', { uFill, uFlash }, 'uniform vec3 uFill; uniform float uFlash;'), .08); laneMap.repeat.x = 7;
  const beasts = paws(table); let locked = 0;
  function rimAt(w) { const arena = N.ARENAS[S.arena], ox = -w.dy * w.off, oy = w.dx * w.off; let lo = 0, hi = 15; for (let i = 0; i < 18; i++) { const t = (lo + hi) / 2; if (N.edge(arena, S.radius, 0, ox - w.dx * t, oy - w.dy * t).d < 0) lo = t; else hi = t; } return lo; }

  /* качка: красный край со стрелками там, куда сползают */
  const slideMap = arrows(false); slideMap.generateMipmaps = false; slideMap.minFilter = T.LinearFilter; const uDir = { value: new T.Vector2(1, 0) }, uRun = { value: 0 }, uWide = { value: 2.9 };
  const slide = decal(field(), cut(basic({ map: slideMap }), 'slide', 'float into = rimOut( vTab ) / uWide + 1., bear = atan( vTab.x * uDir.y - vTab.y * uDir.x, dot( vTab, uDir ) ); vec4 sign4 = texture2D( map, vec2( into - uRun, bear * 3. + .5 ) ); diffuseColor *= sign4; diffuseColor.a *= step( 0., into ) * ( 1. - smoothstep( .55, .9, abs( bear ) ) );', { uDir, uRun, uWide }, 'uniform vec2 uDir; uniform float uRun, uWide;'), .07);

  /* бутылка: куда она сейчас придёт */
  const g = new T.RingGeometry(.2, 1.06, 24, 1, -.55, 1.1), p = g.attributes.position, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) c.set([1, 1, 1, (Math.atan2(p.getY(i), p.getX(i)) / 1.1 + .5) * .9 + .1], i * 4); g.setAttribute('color', new T.BufferAttribute(c, 4)); g.rotateX(-Math.PI / 2);
  const sweep = [0, 1].map(() => decal(g, cut(basic({ vertexColors: true, color: 0xf01818 }), 'sweep'), .075));

  /* горячая кружка */
  const zone = decal(new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), cut(basic({ map: paint(256, 256, (x, w) => { const g = x.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgb(255 30 10 / .15)'); g.addColorStop(.86, 'rgb(255 30 10 / .5)'); g.addColorStop(.9, 'rgb(255 244 224 / 1)'); g.addColorStop(.97, 'rgb(255 244 224 / 1)'); g.addColorStop(1, 'rgb(255 244 224 / 0)'); x.fillStyle = g; x.fillRect(0, 0, w, w); }) })), .06);

  /* пролитое пиво */
  const spill = paint(1024, 1024, (x, w) => {
    const blots = Array.from({ length: 25 }, (_, i) => [(i % 5 + .5 + rand(-.3, .3)) * w / 5, ((i / 5 | 0) + .5 + rand(-.3, .3)) * w / 5, rand(w * .05, w * .1), Array.from({ length: 5 }, () => [rand(0, TAU), rand(.5, .95), rand(.3, .6)])]);
    const pass = (grow, color) => { x.fillStyle = color; x.beginPath(); for (const [cx, cy, r, ears] of blots) { x.moveTo(cx + r + grow, cy); x.arc(cx, cy, r + grow, 0, TAU); for (const [a, d, s] of ears) { const ex = cx + Math.cos(a) * r * d, ey = cy + Math.sin(a) * r * d; x.moveTo(ex + r * s + grow, ey); x.arc(ex, ey, r * s + grow, 0, TAU); } } x.fill(); };
    pass(9, '#fff6e2'); x.globalCompositeOperation = 'destination-out'; pass(0, '#000'); x.globalCompositeOperation = 'source-over'; pass(1, 'rgb(240 162 16 / .66)'); for (let i = 0; i < 260; i++) { const [cx, cy, r] = blots[i % blots.length], a = rand(0, TAU), d = rand(.2, 1) * r; x.fillStyle = 'rgb(255 250 232 / .75)'; x.beginPath(); x.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rand(2, 6), 0, TAU); x.fill(); }
  });
  const wet = decal(new T.PlaneGeometry(22, 22).rotateX(-Math.PI / 2), cut(new T.MeshStandardMaterial({ map: spill, transparent: true, opacity: 0, roughness: .08, envMapIntensity: .55, depthWrite: false })), .025); wet.receiveShadow = true; wet.renderOrder = 1;

  return function draw(dt, time, beast, throb) {
    const on = S.radius > 0, w = S.paw; for (const [id, m] of Object.entries(beasts)) m.visible = !!w && id === beast; lane.visible = !!w && on;
    if (w) { // сначала лапа выглядывает и целится, потом замахивается назад и бьёт
      const a = Math.atan2(-w.dy, w.dx), ox = -w.dy * w.off, oy = w.dx * w.off, firm = w.t >= N.PAW_AIM, since = w.t - N.PAW_AIM, half = on ? rimAt(w) : 4, wait = -half - 2.2 - (firm ? Math.min(1.5, since * 5) : 0) - 2.5 * (1 - clamp(w.t * 4)) + (calm || firm ? 0 : Math.sin(time * 20) * .12), tip = !w.struck ? wait : w.t < N.PAW_WARN + N.PAW_HIT ? Math.max(w.tip, wait) : w.tip, m = beasts[beast];
      m.position.set(ox + w.dx * tip, 1.5, oy + w.dy * tip); m.rotation.y = a; const mid = N.PAW_FAR + N.PAW_WIDE - LONG / 2; lane.position.set(ox + w.dx * mid, .08, oy + w.dy * mid); lane.rotation.y = a;
      if (dt) locked = firm ? Math.max(0, locked - dt * 5) : 1; laneMap.offset.x = -(firm ? since * 2.6 : w.t * .5) % 1; uFill.value.set(firm ? 0xe81216 : 0xffa318); uFlash.value = firm ? locked * (calm ? .35 : .9) : 0; lane.scale.z = 1 + (firm ? locked * .22 : 0); lane.material.opacity = w.struck ? .6 : firm ? 1 : clamp(w.t * 8) * .72;
    }
    const b = S.bottle; sweep.forEach((m, i) => { m.visible = !!b && on && S.phase !== 'over'; if (!m.visible) return; const sign = b.w ? Math.sign(b.w) : b.sign ?? 1; m.scale.set(b.half, 1, sign * b.half); m.rotation.y = -b.a + i * Math.PI - sign * .55; m.material.opacity = .75 + Math.min(.25, Math.abs(b.w) * .08); });
    const lean = Math.hypot(S.tilt.x, S.tilt.y); slide.visible = lean > .4 && on; if (slide.visible) { uDir.value.set(S.tilt.x / lean, S.tilt.y / lean); uWide.value = Math.min(2.9, S.radius * .36); slide.material.opacity = clamp(lean / 3.5, 0, .9); uRun.value = (uRun.value + dt * (.5 + lean * .2)) % 1; }
    const hot = S.bomb && S.mugs.find(m => m.id === S.bomb.id && !m.out && !m.air); zone.visible = !!hot; if (hot) { const t = 1 - S.bomb.left / N.FUSE; zone.position.set(hot.x, .06, hot.y); zone.scale.setScalar(2.4 + 1.9 * t + .15 * Math.sin(throb)); zone.material.opacity = .55 + .45 * t; }
    wet.material.opacity += ((S.rule.wet && S.phase !== 'idle' && S.phase !== 'choose' ? 1 : 0) - wet.material.opacity) * (1 - Math.exp(-dt / .3)); wet.visible = wet.material.opacity > .02;
  };
}
