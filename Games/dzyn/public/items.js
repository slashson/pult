// Бонусы: картонная подставка, золотой свет и крутящийся предмет. Золотое на столе всегда значит: беги подбирать.
import * as T from './lib/three.js';
import * as N from './numbers.js';
import { TAU, clamp, cut, halo, mesh, paint, parts, std } from './kit.js';

const ball = new T.SphereGeometry(1, 16, 12), cyl = (a, b, h, n = 18) => new T.CylinderGeometry(a, b, h, n), UP = [0, 0, 0], LIE = [0, 0, Math.PI / 2];
const curve = (points, n, r) => new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p => new T.Vector3(...p))), n, r, 8);
export const buoy = r => { const p = parts(); for (let i = 0; i < 8; i++) p.add(new T.TorusGeometry(r, r * .24, 10, 8, TAU / 8), i % 2 ? '#ff7a1f' : '#ffffff', [0, 0, 0], [Math.PI / 2, 0, i * TAU / 8]); return p; };
const shapes = {
  big: () => { const p = parts().add(cyl(.17, .17, 1.9), '#e8edf6', UP, LIE); for (const s of [-1, 1]) p.add(cyl(.68, .68, .34, 24), '#3f6bff', [s * .62, 0, 0], LIE).add(cyl(.5, .5, .3, 24), '#ffd23d', [s * .92, 0, 0], LIE); return p; },
  pepper: () => parts().add(ball, '#ff3524', [-.05, .32, 0], UP, [.46, .5, .46]).add(ball, '#ff3524', [.02, -.1, 0], [0, 0, .2], [.36, .5, .36]).add(new T.ConeGeometry(.29, .85, 14), '#ff3524', [.22, -.62, 0], [0, 0, Math.PI + .45]).add(cyl(.34, .4, .16), '#37b34a', [-.05, .76, 0]).add(curve([[-.05, .8, 0], [0, 1.02, 0], [.22, 1.15, 0]], 8, .09), '#37b34a').add(ball, '#ffd9cf', [.16, .45, .38], UP, [.09, .17, .06]),
  shield: () => buoy(.72),
  boom: () => { const p = parts().add(new T.CylinderGeometry(.62, .16, 1.35, 20), '#ff5fae', [0, -.25, 0]).add(cyl(.5, .42, .2, 20), '#ffe04a', [0, -.05, 0]).add(cyl(.34, .27, .2, 20), '#ffe04a', [0, -.5, 0]); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = .12 + i * .04; p.add(new T.IcosahedronGeometry(.13, 0), ['#ffe04a', '#4fd8e8', '#ffffff', '#8fe070'][i % 4], [Math.cos(a) * r, .55 + (i % 5) * .13, Math.sin(a) * r]); } return p; },
  ice: () => parts().add(new T.BoxGeometry(1.05, 1.05, 1.05), '#8fe3ff', UP, [.3, .4, .1]).add(new T.BoxGeometry(.7, .7, .7), '#e6fbff', [.62, .45, .3], [.5, .2, .6]).add(new T.BoxGeometry(.5, .5, .5), '#c0f1ff', [-.6, .55, .25], [.2, .9, .3]),
  swirl: () => { const p = parts().add(cyl(.08, .08, 1.2, 8), '#ffffff', [0, -.95, 0]).add(cyl(.78, .78, .22, 30), '#ffffff', [0, .15, 0], [Math.PI / 2, 0, 0]); for (const z of [-.12, .12]) p.add(curve(Array.from({ length: 26 }, (_, i) => { const a = i * .5, r = .05 + i * .026; return [Math.cos(a) * r, .15 + Math.sin(a) * r, z]; }), 60, .085), '#a43cf0'); return p; },
  spare: () => { const p = parts().add(cyl(.55, .52, 1, 24), '#ffb52e', [0, -.15, 0]).add(new T.TorusGeometry(.33, .1, 8, 18, Math.PI), '#ffb52e', [.55, -.1, 0], [0, 0, -Math.PI / 2]).add(cyl(.6, .6, .12, 24), '#ffd98a', [0, -.65, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; p.add(ball, '#fff8ea', [Math.cos(a) * .34, .42, Math.sin(a) * .34], UP, .26); } return p.add(ball, '#fff8ea', [0, .55, 0], UP, .36); },
};

export function items(table, S, calm) {
  const coaster = paint(256, 256, (x, w) => { x.fillStyle = '#e9d3a4'; x.fillRect(0, 0, w, w); x.lineWidth = 12; x.strokeStyle = '#b98a3e'; x.beginPath(); x.arc(128, 128, 100, 0, TAU); x.stroke(); x.fillStyle = '#ffc531'; x.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 36 : 84; x.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } x.fill(); });
  const target = paint(256, 256, x => { x.strokeStyle = '#ffd23d'; x.lineWidth = 18; for (let i = 0; i < 8; i++) { x.beginPath(); x.arc(128, 128, 112, i / 8 * TAU, i / 8 * TAU + .5); x.stroke(); } x.fillStyle = 'rgb(40 20 10 / .4)'; x.beginPath(); x.arc(128, 128, 78, 0, TAU); x.fill(); });
  const beamMap = paint(4, 64, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgb(255 214 80 / 0)'); g.addColorStop(1, 'rgb(255 214 80 / .3)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }), beamGeo = new T.CylinderGeometry(1.35, 1.05, 3.4, 28, 1, true), padGeo = new T.CylinderGeometry(N.ITEM_R, N.ITEM_R, .16, 32), flat = new T.PlaneGeometry(2, 2), skin = std(0xffffff, .3, { vertexColors: true, emissive: 0xffffff, emissiveIntensity: .06 }), side = std(0xc99a55, .8), top = std(0xffffff, .8, { map: coaster });
  const all = {}; for (const [id, make] of Object.entries(shapes)) {
    const root = new T.Group(), body = new T.Group(); root.visible = false; table.add(root); root.add(body); const pad = mesh(root, padGeo, [side, top, side], 0, .09, 0), thing = mesh(body, make().build(), skin); pad.receiveShadow = true; thing.castShadow = true; thing.scale.setScalar(1.3); thing.rotation.x = .22;
    const glow = mesh(root, flat, cut(new T.MeshBasicMaterial({ map: halo(), color: 0xffd23d, transparent: true, depthWrite: false })), 0, .03, 0), aim = mesh(root, flat, cut(new T.MeshBasicMaterial({ map: target, transparent: true, depthWrite: false })), 0, .1, 0), beam = mesh(root, beamGeo, new T.MeshBasicMaterial({ map: beamMap, transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending }), 0, 1.75, 0); glow.rotation.x = aim.rotation.x = -Math.PI / 2; glow.scale.setScalar(2.1); beam.renderOrder = 0; all[id] = { root, body, thing, pad, glow, aim, beam };
  }
  return { all, draw(time) {
    for (const [id, k] of Object.entries(all)) {
      const it = S.items.find(i => i.type === id); k.root.visible = !!it; if (!it) continue; const down = it.h > 0, going = !down && it.left < 2; k.root.position.set(it.x, 0, it.y);
      k.body.position.y = down ? it.h + 1.3 : 1.35 + (calm ? 0 : Math.sin(time * 3 + it.id) * .14); k.thing.rotation.y = time * 1.7; const on = !going || Math.sin(it.left * 18) > -.35; k.body.visible = k.beam.visible = on; k.body.scale.setScalar(going ? .8 + it.left * .1 : 1);
      k.pad.visible = k.glow.visible = !down; k.beam.visible &&= !down; k.aim.visible = down; k.aim.scale.setScalar(1 + clamp(it.h / 16) * 1.3); k.glow.material.opacity = .7 + .2 * Math.sin(time * 4);
    }
  } };
}
