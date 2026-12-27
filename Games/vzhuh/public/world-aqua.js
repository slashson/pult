// «Аквапарк»: остров, где дорога сама стала горкой. Вода с горы течёт поперёк плато, жёлоб обрывается в лагуну, дорога огибает водоворот,
// уходит в пасть акулы и сворачивается в стеклянную трубу внутри огромного аквариума. На последнем круге закат, и вода светится.
// Вода в aqua-water.js, звери в aqua-beasts.js, вещи и гости в aqua-things.js.
import { T, PI, TAU, C, blend, clamp, mix, smooth, noise, DECK, Shape, Land, picture, ball, cyl, cube, ring, pipe, cut } from './world-kit.js';
import { jets as spurt, flow as cascade, lens } from './light.js';
import { SEA, AQ, EYE, AIR, sheet, sea, whirl, tank, shafts, splash, sunset } from './aqua-water.js';
import { shark, tentacle, octopus, whale, hunter, manta, turtle, dolphin, fish, jelly } from './aqua-beasts.js';
import { CORAL, SUN, SKY, PINK, LIME, VIOLET, CHEER, plate, Boards, soft, tube, helix, donut, duck, flamingo, palm, umbrella, lounger, beach, board, juice, guard, kiosk, bush, guest, fan, brain, tubes, plume, kelp, stone, wreck, chest, crab, puffer, boat, buoy, roll } from './aqua-things.js';

const X0 = -330, X1 = 130, Z0 = -290, Z1 = 214, sand = new T.Color(), inTank = (x, z, m = 0) => x > AQ.x0 + m && x < AQ.x1 - m && z > AQ.z0 + m && z < AQ.z1 - m;
// Гора с источником: плато под дорогой, отрог под подъёмом, пик
const mount = (x, z) => 36 * smooth(1 - Math.hypot(Math.max(0, x - 5, -165 - x), z + 152) / 96), spur = (x, z) => 25 * clamp((42 - z) / 150) * smooth(1 - Math.abs(x - 12) / 52), peak = (x, z) => 50 * Math.exp(-(((x + 78) / 46) ** 2) - ((z + 214) / 38) ** 2);
const SIGNS = { aqua: [0, 0, 1536, 300, plate('АКВАПАРК', '#2fd0ff', '#1478e8', '#fff27a')], ice: [0, 300, 768, 212, plate('ПЛОМБИР', '#ffb43a', '#ff6a3c', '#ffffff', '#8a1f3a')], bite: [768, 300, 768, 212, plate('НЕ КОРМИТЬ!', '#ff7a6a', '#d8283a', '#ffffff', '#5a0a1a')] };

const theme = {
  quiet: .3,
  look: { shade: .22, rim: ['#dff8ff', .3], haze: ['#fff6cf', .6], glow: { cut: .93, power: .32 }, grade: { sat: 1.12, tone: [1, 1, 1], deep: .16, edge: .14 }, air: AIR },
  drift: { n: 150, box: 48, size: [.05, .14], colors: ['#ffffff', '#c8f6ff'], speed: [.5, .5, .3], sway: .7, shape: 'flake', power: .6 }, // брызги
  cut: { low: '#4aa8c4', high: '#6cc4d8', side: '#e8efe6',
    draw(c, { half, edge, tile, rnd }) { // лоток горки: голубой пластик, светлые борта, стрелки
      c.fillStyle = '#e4ece4'; c.fillRect(-edge, 0, edge * 2, tile); const n = 6, h = tile / n; for (let i = 0; i < n; i++) { c.fillStyle = i % 2 ? '#3f9cba' : '#49a8c4'; c.fillRect(-half, i * h, half * 2, h + .02); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(-half, i * h, half * 2, .1); }
      for (let k of [-1, 1]) { c.fillStyle = '#ffd84a'; c.fillRect(k * (half - .3) - .25, 0, .5, tile); c.fillStyle = 'rgba(20,60,80,.3)'; c.fillRect(k * (half + .08) - .08, 0, .16, tile); for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#ff8f84' : '#ffffff'; c.fillRect(k * (half + .9) - .35, i * tile / 12, .7, tile / 12); } }
      for (let i = 0; i < 30; i++) { c.fillStyle = 'rgba(225,246,250,.3)'; c.beginPath(); c.ellipse((rnd() * 2 - 1) * (half - 1), rnd() * tile, .1 + rnd() * .16, .1 + rnd() * .12, 0, 0, TAU); c.fill(); }
      c.globalAlpha = .65; c.fillStyle = '#ffe25a'; for (const q of [1.6, 8.1]) { c.beginPath(); for (const [x, y] of [[-1.5, 0], [0, 1.6], [1.5, 0], [1.5, 1.1], [0, 2.7], [-1.5, 1.1]]) c.lineTo(x, y + q); c.fill(); } c.globalAlpha = 1; },
    // По лотку навстречу бежит вода: струи и ступеньки пены
    skin: `float y_=way.y+time*6.,a_=n2(vec2(way.x*1.5,y_*.33)),b_=n2(vec2(way.x*3.2+7.,y_*.62)),in_=smoothstep(-.1,.5,side),st_=smoothstep(.52,.74,a_*.6+b_*.4);
      c=mix(c,lit*vec3(.10,.46,.66),.45*in_);c=mix(c,mix(vec3(.80,.97,1.),vec3(1.,.74,.62),last_*.6),st_*in_*(.22+.5*smoothstep(2.6,.3,side)));float q_=fract(way.y/6.5+a_*.12);c+=vec3(.5,.62,.6)*smoothstep(.16,.0,q_)*in_*(.25+.5*b_);
      c+=last_*vec3(.0,.55,.7)*st_*in_*.5;`,
    get curb() { return { step: 2.2, wide: .7, pieces: [roll('#c8d4e0', '#ffffff'), roll('#d88a80', '#ffc2b4')] }; }, get nose() { return new Shape().shape(beach(CORAL, SKY), { size: .38 }); },
    gate: p => { const o = new Shape(); for (const k of [-1, 1]) { for (let i = 0; i < 8; i++) o.add(ring(.62, .52, 7, 12), i % 2 ? '#ffffff' : '#ff8f84', { at: [k * p, .3 + i * .92, 0], turn: [PI / 2, 0, 0] }); o.add(cyl(.34, .34, 11, 8), '#ffffff', { at: [k * p, 0, 0] }).add(ball(1, 12, 8), SUN, { at: [k * p, 11.2, 0] }); } return o.add(cube(p * 2, 3.3, .4), '#0b4ab0', { at: [0, 8.3, 0] }); },
    sign: { back: '#1478e8', ink: '#fff27a', rim: '#ffffff' } },
  bowl: { low: '#36b6e0', high: '#8fe2f2', line: '#ffffff', out: [CORAL, '#fff6ea'], lip: '#ffcf3a', lamp: '#fff2a0',
    draw(c, { wide, half, tile }) { // гладкий пластик: дно голубое, стенки в косую полосу
      const n = 24, q = wide * 2 / n; for (let i = 0; i < n; i++) { const x = -wide + i * q, m = Math.abs(x + q / 2) / wide; c.fillStyle = '#' + blend(blend('#2f9fd0', '#59c8e4', m), '#ffffff', .04 * (i % 2)).getHexString(); c.fillRect(x, 0, q + .02, tile); }
      for (const k of [-1, 1]) { c.save(); c.beginPath(); c.rect(k > 0 ? half + 1.4 : -wide, 0, wide - half - 1.4, tile); c.clip(); for (let i = -3; i < 6; i++) { c.fillStyle = i % 2 ? '#ff8a7c' : '#fff3e2'; c.beginPath(); const y = i * tile / 4; c.moveTo(k * (half + 1.4), y); c.lineTo(k * wide, y + 4); c.lineTo(k * wide, y + 4 + tile / 4); c.lineTo(k * (half + 1.4), y + tile / 4); c.fill(); } c.restore(); c.fillStyle = '#ffd84a'; c.fillRect(k * (half + 1.1) - .3, 0, .6, tile); } },
    // Поток несётся вместе с картами, у стенок вскипает
    skin: `float x_=abs(way.x),d_=smoothstep(12.5,8.5,x_),y_=way.y*.16-time*1.9,a_=n2(vec2(way.x*.9+sin(way.y*.09)*1.4,y_)),b_=n2(vec2(way.x*2.1-sin(way.y*.07),y_*2.3+5.)),f_=smoothstep(.50,.78,a_*.55+b_*.45);
      c=mix(c,lit*vec3(.07,.42,.62),.4*d_);c=mix(c,mix(vec3(.86,.98,1.),vec3(1.,.76,.66),last_*.6),f_*mix(.16,.62,smoothstep(5.,11.,x_))*smoothstep(15.5,11.5,x_));c+=last_*vec3(.0,.5,.66)*f_*d_*.6;` },
  tube: { windows: false, arch: false, legs: false, ring: '#ffffff', line: '#ffffff', ink: '#d8fbff', low: '#8e1f3d', high: '#c23a56', out: ['#8a3ad0', '#ff9ad0'], rib: '#fff6e0',
    // Пока дорога в акуле, внутри глотка с языком, дальше стекло с дорожкой из плит, на выезде щупальца
    skin: `float fl=smoothstep(33.5,30.5,p.y),ex=smoothstep(226.,229.,p.y),gl=(1.-fl)*(1.-ex),q0=n2(vec2(p.x*26.,p.y*.8-time_*2.4)),q1=n2(vec2(p.x*22.+5.,p.y*.7-time_*1.7+4.)),net=pow(1.-abs(q0-q1),8.);
      vec3 meat=mix(vec3(.52,.10,.17),vec3(.23,.02,.08),smoothstep(.15,.9,u));meat*=1.+.35*smoothstep(-.2,.6,sin(p.y*1.7))*smoothstep(.2,.42,u);meat=mix(meat,vec3(.78,.22,.28)*(.88+.2*q0),smoothstep(.40,.33,u));meat*=1.-.45*smoothstep(.035,.0,u)*smoothstep(.0,.6,1.);
      vec3 ink_=mix(vec3(.36,.05,.55),vec3(.80,.16,.48),smoothstep(.1,.9,u)*.7+.3*sin(p.y*.8+u*5.)*.5);float v_=fract(p.y/3.2),r_=length(vec2((fract(u*5.)-.5)*4.2,(v_-.5)*3.2));ink_=mix(ink_,vec3(1.,.62,.82),smoothstep(1.05,.95,r_)*smoothstep(.55,.65,r_)*step(.42,u));
      vec3 way_=mix(vec3(.05,.36,.56),vec3(.16,.62,.74),smoothstep(.0,.2,u));float tile_=band(fract(p.y/2.5),wy/2.5,.03,2.)*band(fract(p.x*10.+.5),wu*10.,.02,2.);way_*=.86+.14*tile_;way_+=vec3(.4,.72,.66)*net*.34;
      float deck_=smoothstep(.215,.207,u),rail_=smoothstep(.207,.212,u)*smoothstep(.236,.231,u);c=mix(vec3(.55,.95,1.),way_,deck_);c=mix(c,vec3(1.,.86,.35),rail_);
      float sh_=smoothstep(.02,.0,abs(u-.62))*.35+smoothstep(.045,.0,abs(u-.80))*.20;a=mix(.045+.05*net+sh_*.5,mix(.80,.95,rail_),max(deck_,rail_));c=mix(c,vec3(.95,1.,1.),sh_*(1.-deck_));
      #ifdef NIGHT
        c=mix(c,vec3(.03,.10,.30)+vec3(.05,.75,.95)*net,deck_*last_*.62);c+=last_*gl*vec3(.0,.55,.75)*rail_;
      #endif
      c=mix(c,meat,fl);c=mix(c,ink_,ex);a=mix(a,1.,max(fl,ex));`,
    gate: R => { const o = new Shape(); o.add(ring(R + .75, 1.05, 10, 40), ['#d89a1e', '#ffe48a']); for (let i = 0; i < 14; i++) { const q = i / 14 * TAU; o.add(ball(.42, 8, 6), '#fff8dc', { at: [Math.cos(q) * (R + .8), Math.sin(q) * (R + .8), 1] }); } return o; } },
  gorge: { deep: 21, floor: null, wall: ['#8a6a62', '#e0b894'] },
  ring: { get shape() { const o = new Shape().shape(buoy(3.75, .82)); for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU; o.add(ring(.55, .16, 5, 8), '#ffd23a', { at: [Math.cos(a) * 4.7, Math.sin(a) * 4.7, 0], turn: [0, 0, a] }); } return o; }, a: '#ffd23a', b: '#ffffff', trail: '#c8fbff' },
  landing: { low: '#2f9fc8', high: '#fff2b0', long: 30 },
  sky: { top: '#1583ec', mid: '#5cc6ff', low: '#d2f5ff', sun: [.45, .72, -.55], glow: '#fff4c8' },
  fog: ['#c8f1ff', 230, 900], light: { hemi: ['#dff3ff', '#f0c49c', 1.65], sun: ['#fff0c8', 2.75, [.5, .8, -.42]] }, shade: '#5a3a6a',
  ground: { x0: X0, x1: X1, z0: Z0, z1: Z1, cell: 3.8, tile: 11, reach: 14,
    base(x, z) {
      const n = noise(x * .03, z * .03), m = noise(x * .085 + 5, z * .085); if (inTank(x, z, 1)) return AQ.y0 + 2.4 * n + 1.1 * m; const eye = Math.hypot(x - EYE.x, z - EYE.z);
      const land = smooth(76 + 26 * (n - .5) - x, 0, 38) * smooth(94 - z, 0, 24) * smooth(x + 150, 0, 12) * smooth(z + 262, 0, 40), low = mix(-9 + 2 * m, .8 + 1.2 * n, land), high = (mount(x, z) ** 4 + spur(x, z) ** 4) ** .25 + peak(x, z), y = mix(low, high + 1.4 * m, smooth(high, .4, 7));
      return eye < EYE.r + 3 ? Math.min(y, mix(-22, -5, smooth(eye, EYE.r - 6, EYE.r + 3))) : y; },
    paint(x, z, d, h, k) {
      const n = noise(x * .032 + 7, z * .032), m = noise(x * .11, z * .11); if (inTank(x, z, -1)) return sand.copy(C('#f2e4b8')).lerp(C('#c4d4a4'), m * .7).lerp(C('#8a9c94'), smooth(k, .9, .7) * .6);
      const rock = smooth(1 - k, .16, .36) * smooth(h, 2, 5), green = smooth(h + 3 * n, 2.4, 5) * smooth(n + .3 * m, .3, .5); sand.copy(C('#ffdf9c')).lerp(C('#fff0c4'), m).lerp(C('#86d64c'), green).lerp(C('#4fbb48'), green * smooth(m, .45, .8));
      return sand.lerp(C('#a87c6c'), rock).lerp(C('#efc8a0'), rock * smooth(Math.sin(h * 1.05 + n * 7), -.1, .7) * .8).lerp(C('#bfe0c0'), smooth(SEA - h, 0, 5) * .5); },
    map: () => picture(512, 512, (c, W, H) => { c.fillStyle = '#f7f4ec'; c.fillRect(0, 0, W, H); let a = 9; const r = () => (a = a * 16807 % 2147483647) / 2147483647; for (let i = 0; i < 16; i++) { const y = (i + .5) * H / 16; c.strokeStyle = i % 2 ? 'rgba(190,150,110,.10)' : 'rgba(255,255,255,.28)'; c.lineWidth = 7; c.beginPath(); for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x / W * TAU * 2 + i) * 6); c.stroke(); } for (let i = 0; i < 900; i++) { c.fillStyle = r() < .5 ? 'rgba(150,110,80,.16)' : 'rgba(255,255,255,.5)'; c.fillRect(r() * W, r() * H, 1 + r() * 2.4, 1 + r() * 2.4); } }, true) },
  road: { ink: '#ffffff', dark: '#1a4fae', soft: .45,
    // Дорога лежит под тонкой водой: сетка света, брод, причал из досок, за каждым картом расходится кильватер
    skin: `float s=way.y,ford=smoothstep(262.,268.,s)*smoothstep(298.,291.,s),wood=smoothstep(1066.,1067.,s)*smoothstep(1127.,1126.,s),wet_=(.42+.58*max(smoothstep(566.,590.,s)*smoothstep(764.,752.,s),smoothstep(1004.,1012.,s)*smoothstep(1066.,1048.,s)))*(1.-wood);
      if(wood>0.){float x=way.y/1.5,id=floor(x),f=abs(fract(x)-.5),w=fwidth(x);float far=smoothstep(.6,.15,w),r=h2(vec2(id,3.));vec3 k=lit*mix(vec3(.50,.36,.26),vec3(.66,.50,.36),r)*(.9+.2*n2(vec2(way.x*.7+id*7.,way.y*5.)));k=mix(k,lit*vec3(.27,.19,.16),smoothstep(.44,.49,f)*far);k=mix(k,lit*vec3(.9,.93,.95),smoothstep(.35,.25,abs(side-.2)));c=mix(c,k,wood*.94);}
      float a=n2(at.xz*.46+vec2(time*.45,time*.2)),b=n2(at.xz*.52-vec2(time*.3,-time*.35)+9.),net=pow(1.-abs(a-b),9.),rim=smoothstep(3.4,-1.,side);
      c=mix(c,c*vec3(.62,.90,1.)+vec3(.0,.035,.055),wet_*.7);c+=mix(vec3(.50,.74,.70),vec3(.9,.45,.4),last_*.6)*net*wet_*mix(.11,.42,rim);
      if(ford>0.){float e=n2(vec2(way.y*.9,way.x*.22+time*2.6)),g=n2(vec2(way.y*2.1+4.,way.x*.5+time*4.4)),j=smoothstep(.48,.76,e*.6+g*.4);c=mix(c,lit*vec3(.05,.42,.60),ford*.62);c=mix(c,vec3(.88,.98,1.),j*ford*mix(.30,.8,rim));}
      vec2 gx=dFdx(at.xz),gy=dFdy(at.xz);float sx=dFdx(s),sy=dFdy(s);vec2 F=vec2(gy.y*sx-gx.y*sy,gx.x*sy-gy.x*sx);F/=max(length(F),1e-6)*sign(gx.x*gy.y-gx.y*gy.x+1e-9);
      float V_=0.,W_=0.;for(int i=0;i<8;i++){vec2 r=at.xz-karts_[i].xz;float q=-dot(r,F),x=abs(r.x*F.y-r.y*F.x),v=karts_[i].w*step(abs(at.y-karts_[i].y),2.5);if(q>-1.&&q<30.&&x<11.){float e=x-(.75+q*.27);V_+=exp(-e*e*3.4)*exp(-q*.085)*v*smoothstep(-1.,.5,q);W_+=exp(-x*x*1.1)*exp(-q*.2)*v*smoothstep(0.,1.6,q);}}
      V_=min(V_,1.2);W_=min(W_,1.);c+=(vec3(.42,.60,.62)*(.35+.9*a)+last_*vec3(-.1,.35,.6))*V_*min(1.,wet_*1.2+ford);c+=vec3(.30,.40,.42)*smoothstep(.35,.75,b)*W_*min(1.,wet_+ford);
      c+=last_*vec3(.05,.75,.95)*smoothstep(.5,.0,abs(side+.15))*(.55+.45*sin(s*.7-time*5.))*.55;`,
    draw(c, { edge, half, tile, rnd }) {
      const blob = (x, y, r, col, k = 1) => { c.fillStyle = col; for (const o of [-tile, 0, tile]) { c.beginPath(); c.ellipse(x, y + o, r, r * k, 0, 0, TAU); c.fill(); } };
      c.fillStyle = '#fff3da'; c.fillRect(-edge, 0, edge * 2, tile); const n = 24, q = tile / n; for (const k of [-1, 1]) for (let i = 0; i < n; i++) for (let j = 0; j < 5; j++) { const u = (edge - half) / 5; c.fillStyle = (i + j) % 3 === 0 ? '#ffffff' : (i * 2 + j) % 5 === 0 ? '#ffb9a8' : j % 2 ? '#7fd0dc' : '#a5e0e4'; c.fillRect(k > 0 ? half + j * u + .04 : -half - (j + 1) * u + .04, i * q + .04, u - .08, q - .08); }
      c.fillStyle = '#8f86bc'; c.fillRect(-half, 0, half * 2, tile); const m = 26, v = tile / m, cols = 18, u = half * 2 / cols; // мозаика из мелкой плитки
      for (let i = 0; i < m; i++) for (let j = 0; j < cols; j++) { const w = Math.abs((j + .5) / cols * 2 - 1); c.fillStyle = w > .86 ? (i % 2 ? '#6fb4dc' : '#ffffff') : ['#aaa4d0', '#a29ccc', '#a8a2d2', '#b2acd8', '#9fa4d4'][Math.floor(rnd() * 5)]; c.beginPath(); c.roundRect(-half + j * u + .05, i * v + .05, u - .1, v - .1, .14); c.fill(); }
      for (let i = 0; i < 26; i++) blob((rnd() * 2 - 1) * (half - 1), rnd() * tile, .05 + rnd() * .07, 'rgba(236,232,255,.35)', 12 + rnd() * 10); // мокрые блики
      for (const k of [-1, 1]) { c.fillStyle = '#ffffff'; c.fillRect(k * (half - .35) - .35, 0, .7, tile); c.fillStyle = '#1f8fe8'; c.beginPath(); c.moveTo(k * (half + .1), 0); for (let i = 0; i <= 60; i++) { const y = i / 60 * tile; c.lineTo(k * (half + .45 + .3 * Math.sin(y / tile * TAU * 6)), y); } c.lineTo(k * (half + .1), tile); c.fill(); }
      c.strokeStyle = '#ffffff'; c.lineWidth = .4; c.lineCap = 'round'; for (let i = 0; i < 4; i++) { c.beginPath(); for (let p = 0; p <= 12; p++) { const y = (i + .22) * tile / 4 + p / 12 * tile / 7; c.lineTo(Math.sin(p / 12 * TAU) * .22, y); } c.stroke(); }
    } },
  curb: { step: 2.7, wide: 1.1, get pieces() { return [['#e83a50', '#ff8a8a'], ['#d8e4f4', '#ffffff'], ['#1683e0', '#6fd0ff'], ['#d8e4f4', '#ffffff']].map(([a, b]) => new Shape().add(new T.CylinderGeometry(.6, .6, 2.7, 9, 1, true), (x, y, z) => blend(a, b, smooth(-z, -.35, .5)), { at: [0, .5, 0], turn: [PI / 2, 0, 0], size: [.92, 1, 1] })); } },
  spring: { base: '#ff3d7a', cap: '#ffcf3a', ink: '#ffffff' }, pad: { low: '#ff3d7a', high: '#ffee5a', rim: '#ffffff' }, ramp: { low: '#5f8fc0', high: '#f0dc8a' }, sign: { post: '#ffffff', rim: '#ffffff', back: '#1f7df0', ink: '#ffe83a' },
  arch: { back: '#1f8fff', edge: '#0b3a9a', ink: '#fff27a', check: ['#ffffff', '#1a4fae'],
    post: k => { const o = new Shape(); for (let i = 0; i < 6; i++) o.add(ring(.8, .62, 8, 14), CHEER[i], { at: [0, .6 + i * 1.2, 0], turn: [PI / 2, 0, 0] }); return o.add(cyl(.7, .7, 15, 8), '#ffffff').shape(duck(), { at: [0, 15, 0], size: .55 }); },
    beam: p => { const o = new Shape().add(cube(p * 1.72 + .6, 4.1, .5), '#0b4ab0', { at: [0, 11.9, 0] }); for (const y of [9.7, 14.1]) for (let i = 0; i < 12; i++) o.add(cyl(.5, .5, p / 6 + .02, 8).translate(0, -p / 12, 0), i % 2 ? '#ffffff' : CORAL, { at: [(i - 5.5) * p / 6, y, 0], turn: [0, 0, PI / 2] }); return o; } },
  belt: ['#4a94c4', '#c4ecf4'],
  mover: (w, m) => runner(m.kind),
  build,
};
export default theme;

/* ---------- бегуны: утка, рыба-ёж в трубе, краб на причале ---------- */
function runner(kind) {
  const g = new T.Group(), b = new T.Mesh((kind === 'crab' ? crab() : kind === 'puffer' ? puffer() : new Shape().shape(duck(), { size: .46 })).geometry(), new T.MeshLambertMaterial({ vertexColors: true })); b.name = kind; b.rotation.order = 'YXZ'; g.add(b);
  if (kind === 'crab') return { group: g, pose(d, way, time) { b.rotation.set(0, Math.sin(d * 2.6) * .12, Math.sin(d * 5.2) * .09); b.position.y = Math.abs(Math.sin(d * 2.6)) * .28; b.scale.setScalar(1.12); } }; // боком, мордой к гонщикам
  if (kind === 'puffer') return { group: g, pose(d, way, time) { const k = 1 + .10 * Math.sin(time * 3.2); b.rotation.set(Math.sin(time * 2.3) * .08, PI / 2 * clamp(way / .35, -1, 1) * .55, Math.sin(time * 3.1) * .1); b.scale.setScalar(k); b.position.y = .25 + .15 * Math.sin(time * 2.6); } };
  return { group: g, pose(d, way) { b.rotation.set(Math.sin(d * 1.6) * .07, PI / 2 * clamp(way / .35, -1, 1), Math.sin(d * 1.9) * .14); b.position.y = .12 + Math.abs(Math.sin(d * 1.9)) * .3; } };
}

/* ---------- остров ---------- */
function build(w) {
  const { land, ground, track, rnd, air } = w, h = ground.height, { edge, length: L } = track, real = Object.getPrototypeOf(track), pipe0 = track.tubes.find(q => q.fold === 1), S0 = pipe0.s, S1 = S0 + pipe0.len, boards = new Boards(w, 1536, 512, SIGNS);
  const at = (s, d = 0) => { const p = track.at(s); return { x: p.x + Math.cos(p.a) * d, y: p.y, z: p.z + Math.sin(p.a) * d, a: p.a }; }, add = (shape, name = 'thing', mat = w.solid) => { const m = new T.Mesh(shape.isBufferGeometry ? shape : shape.geometry(), mat); m.name = name; return w.own(m); };
  for (const o of w.taken) if (o.r <= 1) o.r = 2.3; // щиты со стрелками ничем не заслонять
  // список обитателей: [x, y, z, полуоси rx и rz, скорость (рад/с), размер, фаза, качка, частота качки, крен, окраска]
  const pack = ([x, y, z, rx, rz, v, size, q = 0, sway = .6, f = 3, roll = .15, tone = 0]) => [[x, y, z, q], [rx, rz, v, size], [sway, f, roll, tone]], KEYS = ['home', 'path', 'more'];
  const river = { p: [], uv: [], i: [] }, wet = [], swirl = { value: 0 }, geyser = { value: new Float32Array(8) }, plume_ = new Float32Array(8).fill(-99);

  waters(); glassTube(); aquarium(); reef(); swimmers(); gates(); mountain(); lagoon(); shore(); skyline(); boards.build(); sunset(w, theme);
  w.own(splash(w, wet), () => 0); // капли на «объективе»

  function waters() { w.own(sea(w, { x0: X0, x1: X1, z0: Z0, z1: Z1 })); let was = 0; w.own(whirl(w, swirl), (t, live) => { swirl.value += clamp(t - was, 0, .1) * (1 + .7 * live.last) * (w.calm ? .35 : 1); was = t; }); for (const m of tank(w)) w.own(m); }

  /* ---------- труба становится стеклянной там, где идёт сквозь воду ---------- */
  function glassTube() {
    const [inner, outer] = w.group.children.filter(o => o.name === 'tube'), code = inner.material.fragmentShader, open_ = code.replace('uniform float time_;', 'uniform float time_,last_;'), split = (m, keep) => { const g = m.geometry, I = g.index.array, a = [], b = []; for (let i = 0; i < I.length; i += 3) (keep(g, [I[i], I[i + 1], I[i + 2]]) ? a : b).push(I[i], I[i + 1], I[i + 2]); const o = new T.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(b); g.setIndex(a); return o; };
    const pane = split(inner, (g, t) => t.every(i => { const u = g.attributes.uv; return Math.abs(u.getX(i)) < .26 || u.getY(i) < 34 || u.getY(i) > 225; })), NIGHT = open_ !== code ? (inner.material.fragmentShader = open_, inner.material.uniforms.last_ = air.u.last_, inner.material.defines.NIGHT = 1) : 0, m = inner.material.clone(); m.uniforms = inner.material.uniforms; m.depthWrite = false; const g = add(pane, 'pane', m); g.renderOrder = 7;
    const shell = split(outer, (g, t) => t.some(i => g.attributes.position.getZ(i) > AQ.z1 - .3)), out = sheet(w, shell, `vec3 V=normalize(cam-at),N=normalize(n_);float F=.05+.95*pow(1.-abs(dot(N,V)),2.6);vec3 R=reflect(-V,N);vec3 c=mix(vec3(.25,.80,.90),vec3(.95,1.,1.),smoothstep(.1,.9,R.y));float s=pow(max(dot(R,normalize(vec3(.35,1.,-.25))),0.),26.);c=drown(c+s,at);gl_FragColor=vec4(c,clamp(F*.6+s*.7+.06,0.,.9));`, { name: 'pane', vary: 'varying vec3 n_;', pars: 'varying vec3 n_;', move: 'n_=normal;', transparent: true, depthWrite: false }); out.renderOrder = 2; w.own(out);
  }

  /* ---------- аквариум: цоколь, рама, вывеска ---------- */
  function aquarium() {
    const { x0, x1, y1, z0, z1 } = AQ, tile = (long, i0 = 0) => { const o = new Shape(), n = Math.max(1, Math.round(long / 4)), q = long / n; for (let i = 0; i < n; i++) o.add(cube(q + .01, 5.4, 3.2), [['#1a6fc4', '#2f9fe4'], ['#23a4c8', '#5fd4e4'], ['#1a6fc4', '#2f9fe4'], ['#ff7a6a', '#ffb0a0']][(i + i0) % 4], { at: [(i + .5) * q - long / 2, -.7, 0] }); return o.add(cube(long + .4, .7, 4), '#ffffff', { at: [0, 2.2, 0] }); };
    const wall = (ax, az, bx, bz, low = 0) => { const long = Math.hypot(bx - ax, bz - az), turn = -Math.atan2(bz - az, bx - ax), n = Math.max(1, Math.round(long / 24)); for (let i = 0; i < n; i++) { const t = (i + .5) / n; land.put(tile(long / n, i * 6), { x: mix(ax, bx, t), y: low, z: mix(az, bz, t), turn }); } };
    wall(x1 + .8, z1, x1 + .8, z0); wall(x0 - .8, z0, x0 - .8, z1); wall(x1, z0 - .8, x0, z0 - .8); wall(x0, z1 + .8, -73, z1 + .8); wall(-51, z1 + .8, x1, z1 + .8);
    const post = new Shape().add(cube(1.1, y1 + 3, 1.1), ['#d8ecf4', '#ffffff'], { at: [0, (y1 - 1) / 2, 0] }), corner = new Shape().add(cube(2.6, y1 + 4, 2.6), ['#1a6fc4', '#3fb4f0'], { at: [0, y1 / 2, 0] }).add(ball(2.6, 14, 10), SUN, { at: [0, y1 + 4, 0] }).add(ring(2.7, .4, 6, 14), '#ffffff', { at: [0, y1 + 2, 0], turn: [PI / 2, 0, 0] });
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) land.put(corner, { x, y: 0, z });
    for (let z = z0 + 25.25; z < z1 - 5; z += 25.25) for (const x of [x0 - .5, x1 + .5]) land.put(post, { x, y: 0, z }); for (let i = 1; i < 5; i++) { const x = mix(x0, x1, i / 5); land.put(post, { x, y: 0, z: z0 - .5 }); if (Math.abs(x + 124) > 12 && Math.abs(x + 62) > 14) land.put(post, { x, y: 0, z: z1 + .5 }); }
    const rail = (ax, az, bx, bz) => { const long = Math.hypot(bx - ax, bz - az), n = Math.round(long / 5), turn = -Math.atan2(bz - az, bx - ax); for (let i = 0; i < n; i++) { const t = (i + .5) / n; land.put(new Shape().add(new T.CylinderGeometry(1.05, 1.05, long / n + .02, 9), i % 2 ? CORAL : '#ffffff', { turn: [0, 0, PI / 2] }), { x: mix(ax, bx, t), y: y1 + 1.2, z: mix(az, bz, t), turn }); } };
    rail(x0, z0, x1, z0); rail(x1, z0, x1, z1); rail(x1, z1, x0, z1); rail(x0, z1, x0, z0);
    // Вывеска на углу, лицом к финишной прямой
    const sx = x1 - 3, sz = 27, turn = .72, c = Math.cos(turn), s = Math.sin(turn), W = 40; for (const k of [-.36, .36]) land.put(new Shape().add(cyl(.7, .6, 14, 8), '#ffffff'), { x: sx + k * W * c - s * .8, y: y1 - 1, z: sz - k * W * s - c * .8 }); land.put(new Shape().add(cube(W + 1.6, 9.4, .8), '#0b4ab0').add(cube(W + 3, .9, 1.4), SUN, { at: [0, 5, 0] }).add(cube(W + 3, .9, 1.4), SUN, { at: [0, -5, 0] }), { x: sx - s * .5, y: y1 + 9.6, z: sz - c * .5, turn }); boards.add('aqua', sx + s * .05, y1 + 9.6, sz + c * .05, turn, W);
    boards.add('bite', -93, 13, z1 + 1.8, 0, 21); land.put(new Shape().add(cube(22.4, 7.2, .7), '#ffffff'), { x: -93, y: 13, z: z1 + 1.3 });
  }

  /* ---------- дно аквариума ---------- */
  function reef() {
    const kinds = [fan('#d8305a', '#ffa0b8'), fan('#f07a1e', '#ffd88a'), fan('#7a3ad0', '#d8a8ff', 6), brain('#c86a2a', '#ffd88a'), brain('#2f9a7a', '#a8f0c0'), tubes('#7a3ad0', '#ffd23a'), tubes('#e0407a', '#ffe0a0'), plume('#ff5f8a', '#fff0b0'), plume('#2fc0a0', '#e8ffd0')], rocks = [stone(), stone('#5a6a8a', '#a8b8c8', 4)], weed = [kelp(15), kelp(11, '#2a7a5a', '#b0e070'), kelp(18, '#7a5a1f', '#e8c050')];
    const put = (o, x, z, size, sink = .3) => { if (inTank(x, z, 3)) land.put(o, { x, y: h(x, z) - sink, z, turn: rnd() * TAU, size }); }, clear = (x, z) => { let d = 1e9; for (let s = S0 + 28; s < S1 - 28; s += 3) { const p = track.at(s); d = Math.min(d, Math.hypot(p.x - x, p.z - z)); } return d; };
    for (let s = S0 + 34, i = 0; s < S1 - 33; s += 4.2, i++) for (const k of [-1, 1]) { const d = 9.4 + rnd() * 2.4, a = at(s + rnd() * 2, k * d); put(kinds[(i * 2 + (k > 0 ? 1 : 0) * 3) % 9], a.x, a.z, .75 + rnd() * .4); const b = at(s + 2, k * (14 + rnd() * 5)); put(rnd() < .45 ? weed[rnd() * 3 | 0] : kinds[rnd() * 9 | 0], b.x, b.z, 1.1 + rnd() * .7); if (i % 3 === 0) put(rocks[i % 2], a.x + 1.5, a.z - 1.5, 1, .8); }
    for (let i = 0; i < 120; i++) { const x = mix(AQ.x0 + 5, AQ.x1 - 5, rnd()), z = mix(AQ.z0 + 5, AQ.z1 - 5, rnd()); if (clear(x, z) < 19) continue; const q = rnd(); put(q < .4 ? weed[rnd() * 3 | 0] : q < .55 ? rocks[rnd() * 2 | 0] : kinds[rnd() * 9 | 0], x, z, 1.2 + rnd() * 1.1); }
    land.put(wreck(), { x: -94, y: h(-94, 0) - 1.2, z: 0, turn: [.12, .35, .3], size: .95 }); land.put(chest(), { x: -103, y: h(-103, 28) - .3, z: 28, turn: 1.2, size: 1.3 });
    w.own(shafts(w, [[-142, 20, 5, 30, 9], [-132, -34, 6, 33, 12], [-108, 12, 5, 30, 8], [-96, -30, 7, 33, 11], [-84, 30, 5, 30, 9], [-74, -10, 6, 32, 10], [-50, 24, 5, 30, 8], [-48, -28, 6, 33, 11], [-100, -46, 6, 33, 9]]));
    w.own(spurt([[-103, 28, 60], [-94, 4, 40], [-114, -20, 30], [-73, -26, 30], [-48, 6, 30], [-138, 2, 30]].map(([x, z, n]) => ({ at: [x, h(x, z) + 1, z], dir: [0, 4.6, 0], spread: .7, n, wide: 1.2 })), air, { fall: -.9, life: 4.4, size: [.16, .42], colors: ['#d8ffff', '#a8f0ff'], power: .75, far: 160 }));
  }

  /* ---------- кто плавает: овалы, крен и изгиб тела считает шейдер ---------- */
  function herd(shape, list, bend, name, pose) { // одна вещь много раз
    const base = shape.geometry(), g = new T.InstancedBufferGeometry(), all = list.map(pack); g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); KEYS.forEach((k, i) => g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(all.flatMap(o => o[i])), 4))); return alive(g, bend, name, pose);
  }
  function flock(parts, bend, name, pose) { // разные вещи одной сеткой: [[вещь, её строка], …]
    const o = new Shape(), own = [[], [], []]; for (const [shape, row] of parts) { const p = pack(row); for (let n = shape.p.length / 3; n--;) p.forEach((v, i) => own[i].push(...v)); o.shape(shape); } const g = o.geometry(); KEYS.forEach((k, i) => g.setAttribute(k, new T.Float32BufferAttribute(own[i], 4))); return alive(g, bend, name, pose);
  }
  function alive(g, bend, name, pose = '') {
    const m = w.lam({ vertexColors: true }), old = m.onBeforeCompile, key = m.customProgramCacheKey; m.customProgramCacheKey = () => key() + name;
    m.onBeforeCompile = s => { old(s); s.uniforms.swirl = swirl; s.vertexShader = s.vertexShader.replace('varying vec3 vAt;', `varying vec3 vAt;attribute vec4 home,path,more;uniform float swirl;mat3 turn_;vec3 spot_;
      mat3 spin_(float yaw,float pitch,float roll){float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch),e=cos(roll),f=sin(roll);return mat3(a,0.,-b,0.,1.,0.,b,0.,a)*mat3(1.,0.,0.,0.,c,d,0.,-d,c)*mat3(e,f,0.,-f,e,0.,0.,0.,1.);}
      void swim_(){float q=home.w+time_*path.z,e=q*more.y+home.w*3.;spot_=home.xyz+vec3(cos(q)*path.x,sin(e)*more.x,sin(q)*path.y);vec3 f=normalize(vec3(-sin(q)*path.x,cos(e)*more.x*more.y,cos(q)*path.y)*sign(path.z)+vec3(0.,0.,1e-4)),r=normalize(cross(vec3(0.,1.,0.),f)),u=cross(f,r);float b=more.z*sign(path.z);vec3 r1=r*cos(b)+u*sin(b);turn_=mat3(r1,cross(f,r1),f);{${pose}}}`)
      .replace('#include <beginnormal_vertex>', 'swim_();vec3 objectNormal=turn_*normal;').replace('#include <begin_vertex>', `vec3 p=position;${bend}vec3 transformed=turn_*(p*path.w)+spot_;`); };
    const o = add(g, name, m); o.frustumCulled = false; return o;
  }
  function swimmers() {
    const list = (n, f) => Array.from({ length: n }, (_, i) => f(i)), tail = (k, v, a, z0, z1) => `p.x+=sin(p.z*${k}-time_*${v}+home.w*9.)*${a}*smoothstep(${z0},${z1},p.z);`;
    herd(whale(), [[-93, 20.7, -8, 45, 33, .11, 1, 2.4, .5, 2, .16]], 'p.y+=sin(time_*1.3-p.z*.14)*1.5*smoothstep(4.,-13.,p.z)+sin(time_*1.3)*.35*max(0.,abs(p.x)-3.);', 'whale');
    herd(hunter(), [[-93, 9, 10, 17, 24, .28, 1.15, 0, 2.5, 2], [-93, 13, 6, 21, 27, -.24, 1.3, 2.2, 1.5, 3], [-45, 8, -6, 4.5, 34, .2, 1.1, 1, 2, 2], [-141, 9, 2, 5, 36, -.2, 1.25, 4, 2, 2], [-93, 11, -47.6, 38, 2.4, .19, 1.2, 3, 2, 3], [-176, -1.5, 8, 14, 22, .3, 1.2, 0, .1, 2]], tail('.7', '4.6', '.55', '3.', '-4.'), 'hunter');
    herd(manta(), [[-93, 17, 12, 20, 24, .17, .95, 0, 1.4, 3, .3], [-93, 18.5, 4, 26, 20, -.15, .8, 2.6, 1, 2, .3], [-46, 13, 4, 4, 30, .16, .7, 1.4, 1.6, 2, .2], [-143, 13, 4, 3, 32, .15, .75, 5, 1.6, 2, .2]], 'p.y+=sin(time_*2.1+home.w*5.-abs(p.x)*.55)*1.7*pow(abs(p.x)/5.5,1.6);', 'manta');
    herd(turtle(), [[-46, 9, 10, 4, 24, -.16, .8, 0, 2, 3], [-140, 7, -14, 5, 24, .15, .85, 1.5, 2, 3], [-93, 6, -8, 15, 12, .2, .75, 3, 1.5, 2], [-93, 15, -46, 30, 2, -.14, .8, 4.4, 1, 3]], 'p.y+=sin(time_*2.5+home.w*5.)*.75*max(0.,abs(p.x)-1.7)*smoothstep(-1.,1.,p.z);', 'turtle');
    // Рыбы: клубок сардин между ветками трубы, стаи у кораллов, пары у самого стекла
    const small = fish(), ink = ['.95,.95,1.', '1.,.32,.03', '.05,.18,.95', '1.,.72,.05', '.95,.12,.42'], band = ['.45,.62,.80', '1.,1.,1.', '.01,.02,.10', '1.,.95,.55', '1.,.80,.30'], end = ['.55,.70,.85', '.70,.12,.0', '1.,.75,.02', '1.,.45,.0', '.30,.02,.45'], pick = (a, v) => a.slice(1).reduce((s, c, i) => `mix(${s},vec3(${c}),step(${(i + .5).toFixed(1)},${v}))`, `vec3(${a[0]})`);
    const dye = `vec3 c1=${pick(ink, 'more.w')},c2=${pick(band, 'more.w')},c3=${pick(end, 'more.w')};vColor.rgb=mix(mix(c1,c2,smoothstep(.2,.5,color.r)),c3,smoothstep(.6,1.,color.r))*(1.+.25*step(more.w,.5));`, school = [];
    for (let i = 0; i < 420; i++) { const v = rnd() * 2 - 1, r = 8.5 * Math.sqrt(Math.max(.02, 1 - v * v)) * (.72 + .28 * rnd()); school.push([-93 + rnd(), 10.5 + v * 6.5, 21 + rnd(), r, r, .75 + rnd() * .22, 1.15 + rnd() * .3, rnd() * TAU, .5, 2, .2, 0]); }
    for (let n = 0; n < 13; n++) { const s = mix(S0 + 40, S1 - 40, n / 12), k = n % 2 ? 1 : -1, c = at(s, k * (14 + (n % 3) * 2)), tone = 1 + n % 4, y = 4 + (n * 37 % 5) * 1.6; if (!inTank(c.x, c.z, 4)) continue; for (let i = 0; i < 20; i++) { const a = rnd() * .9; school.push([c.x + rnd() * 3 - 1.5, y + rnd() * 4, c.z + rnd() * 3 - 1.5, 3 + rnd() * 1.6, 7 + rnd() * 3, (n % 3 - 1 || 1) * (.34 + rnd() * .05), 1.3 + rnd() * .7, a + n * 2, .7, 3, .1, tone]); } }
    herd(small, school, `${tail('5.', '15.', '.10', '.4', '-.5')}${dye}`, 'fish');
    // Дельфины прыгают вдоль полёта
    herd(dolphin(), [[-245, -4, 0, .5, 1, 1, 1, 0], [-250, -4, 8, .5, 1, 1, .9, .7], [-196, -4, -14, .5, 1, 1, 1, 2.2], [-191, -4, -4, .5, 1, 1, .85, 3], [-243, -4, 20, .5, 1, 1, .95, 4.1], [-197, -4, 14, .5, 1, 1, .9, 5.1]].map(o => [...o, 0, 1, 0]), 'p.y+=sin(p.z*.5-time_*9.)*.25*smoothstep(0.,-6.,p.z);', 'dolphin',
      'float t=fract(time_*.21+home.w*.159),k=clamp(t/.5,0.,1.);spot_=home.xyz+vec3(0.,60.*k*(1.-k)-30.*step(.5,t),(k-.5)*34.);turn_=spin_(0.,-atan(60.*(1.-2.*k),34.),0.);');
    // Медузы: купол сжимается, щупальца тянутся следом. На последнем круге светятся
    const base = jelly(), g = new T.InstancedBufferGeometry(), home = [], size = []; g.index = base.index; for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); [[-134, 14, -44], [-128, 19, -47], [-112, 17, -40], [-104, 11, -30], [-86, 14, -24], [-78, 18, -44], [-60, 15, -44], [-52, 9, -40], [-46, 16, -18], [-44, 12, 22], [-142, 10, 24], [-146, 16, 6], [-108, 16, 34], [-80, 10, 38], [-101, 7, -14], [-74, 16, 8]].forEach(([x, y, z], i) => { home.push(x, y, z, i * 2.4); size.push(1.1 + (i * 37 % 5) * .28); }); g.setAttribute('home', new T.InstancedBufferAttribute(new Float32Array(home), 4)); g.setAttribute('big', new T.InstancedBufferAttribute(new Float32Array(size), 1));
    const m = sheet(w, g, `vec3 N=normalize(cross(dFdx(at),dFdy(at))),V=normalize(cam-at);float F=1.-abs(dot(N,V)),t=fract(q_.w*.16);vec3 c=mix(mix(vec3(1.,.42,.75),vec3(.62,.42,1.),smoothstep(.3,.5,t)),vec3(.35,.90,1.),smoothstep(.65,.85,t));float a=mix(.30+.55*F*F,.42*(1.-q_.z),step(.5,1.-q_.x));c=mix(c,vec3(1.),q_.x*smoothstep(.35,.0,q_.z)*.35);c=mix(c,(c*c*1.5+c*.35)*(1.05+.35*sin(time_*2.+q_.w)),last_);c=mix(drown(c,at),c,.35+.5*last_);gl_FragColor=vec4(c,min(1.,a*(1.+.7*last_)));`,
      { name: 'jelly', vary: 'varying vec4 q_;attribute vec4 home;attribute float big;attribute vec3 color;', pars: 'varying vec4 q_;', move: 'q_=vec4(color,home.w);float b=sin(time_*1.7+home.w);p.xz*=1.+.17*b*color.b*color.r;p.y-=.14*b*color.b*color.r;p.x+=sin(time_*1.9+home.w+p.y*1.4)*color.g*.4;p.z+=cos(time_*1.6+home.w+p.y*1.2)*color.g*.4;p=p*big+home.xyz+vec3(0.,sin(time_*.37+home.w)*2.2-b*.22,0.);', transparent: true, depthWrite: false, side: T.DoubleSide }); m.frustumCulled = false; m.renderOrder = 3; w.own(m);
  }

  /* ---------- ворота аквариума: акула глотает, осьминог выпускает ---------- */
  function gates() {
    const G = track.at(S0), far = G.z - AQ.z1 + .4, seen = new Map();
    // Глотка: овал, куда целиком помещается дорога, пока она сворачивается
    const need = z => { const u = Math.round(clamp(-z, 0, far)); if (!seen.has(u)) { const t = u / far, yc = mix(3, 6.4, smooth(t)), top = mix(15, 14.2, t) - yc, lim = real.lim(S0 + u); let a = 7.7; for (let i = 0; i <= 30; i++) { const p = real.place(S0 + u, lim * i / 30), x = Math.abs(p.x - G.x) + .9, y = (p.y - G.y - yc) / top; a = Math.max(a, x / Math.sqrt(Math.max(.2, .95 - y * y))); } seen.set(u, [Math.min(a, 18.4), yc, top]); } return seen.get(u); };
    const jaws = shark({ far, base: Math.max(-8, h(G.x - 24, G.z - 14) - G.y - 1), need }), m = add(jaws); m.position.set(G.x, G.y, G.z); m.name = 'thing';
    for (const k of [-1, 1]) for (const z of [-28, -20, -12, -4, 4]) w.taken.push({ x: G.x + k * 22, z: G.z + z, r: 7 });
    // Пар из пасти и слюна-капель у зубов
    w.own(spurt([-1, 1].map(k => ({ at: [G.x + k * 9, G.y + 12, G.z + 8], dir: [0, -1, 0], spread: .4, n: 26, wide: 7 })), air, { fall: 9, life: 1.5, size: [.16, .3], colors: ['#eaffff', '#a8e8ff'], power: .8, far: 120 }));

    // Осьминог сидит на стене над выездом. Одно щупальце держит завесу воды, другие стоят у дороги, два висят в аквариуме
    const E = track.at(S1), X = E.x, o = new Shape().shape(octopus(), { at: [0, 25.2, 48], size: 1 }), arm = (pts, r, inner) => tentacle(o, pts, r, inner), up = (u, p) => [0, -1, .25];
    arm([[-7, 26, 53], [-15, 25, 61], [-19.4, 19, 71], [-15, 15.4, 79], [0, 14.9, 81], [14, 15.2, 80.4], [19.6, 11, 81], [19.6, 5.4, 83], [22.5, 2.6, 86], [25.4, 4.4, 86], [24, 6.6, 84.4]], [2.7, .7], up);
    arm([[8, 26, 52], [19, 23, 56], [23, 14, 60], [21, 5.4, 65], [22.6, 1.8, 72], [27.5, 2.4, 77], [29.4, 5.8, 75], [27, 7.4, 72.6]], [2.6, .7], [-1, 0, 0]);
    arm([[-9, 26, 52], [-20, 22, 55], [-24, 12, 60], [-21.6, 4.6, 66], [-23.6, 1.8, 73], [-28.4, 2.8, 78], [-30, 6.2, 76], [-27.6, 7.6, 73.6]], [2.6, .7], [1, 0, 0]);
    arm([[-9, 27, 47], [-17, 31, 48], [-23, 28.6, 50], [-25, 22, 51.8], [-22, 18.6, 52], [-19.6, 20.6, 52]], [2.3, .7], [0, 0, 1]); arm([[9, 27, 47], [16, 32, 48], [20, 38, 48], [25, 40, 48], [27.4, 36.6, 48], [24.6, 34.8, 48]], [2.3, .7], [0, -1, .3]);
    arm([[-4, 25, 42], [-11, 18, 39], [-13.6, 9, 35], [-12.6, 1, 30], [-15.6, -3.6, 25], [-20, -3, 22], [-20.6, .4, 21]], [2.3, .6], [1, 0, .4]); arm([[4, 25, 42], [11.6, 19, 38], [14.4, 11, 32], [13.2, 4, 25], [16.6, .6, 19], [20.6, 2.4, 17], [20, 6, 17.4]], [2.3, .6], [-1, 0, .4]);
    add(o).position.set(X, 0, 0); for (const k of [-1, 1]) for (const [d, z] of [[22, 60], [22, 68], [24, 76], [26, 84]]) w.taken.push({ x: X + k * d, z, r: 5 });
    // Завеса: преломляет всё, что за ней, по бокам падает сплошной водой
    const z = 81.4, y = E.y, veil = lens(new T.PlaneGeometry(33, 15, 1, 1).translate(X, y + 7.3, z), air, { power: .034, chroma: .75, scale: 2.1, speed: 2.4, tint: '#c4f6ff', glow: .05, edge: .05 }); w.own(veil);
    for (const [dx, wide, alpha] of [[-12.4, 9, .95], [12.4, 9, .95], [0, 16, .2]]) { const g = new T.PlaneGeometry(wide, 15.2, 6, 8).translate(0, 7.6, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 1.5 * Math.sqrt(Math.max(0, 1 - p.getY(i) / 15.2))); g.computeVertexNormals(); const q = cascade(g, air, { low: '#4fc0ee', high: '#c8f6ff', speed: 11, scale: [wide, 15], alpha, edge: .16, body: alpha < .5 ? 'e*=smoothstep(.42,.8,g*.5+f*.5)*smoothstep(3.,14.,distance(at,cameraPosition));' : '' }); q.position.set(X + dx, y - .1, z - .3); q.renderOrder = 8; w.own(q); }
    w.own(spurt([-1, 1].flatMap(k => [6, 12].map(d => ({ at: [X + k * d, y + .4, z + .6], dir: [0, 5, 2.4], spread: 3, n: 34, wide: 3 }))), air, { fall: 13, life: .9, size: [.3, .7], colors: ['#ffffff', '#d8f8ff'], power: .6, soft: true, far: 170 }));
    w.pass(S1 + (z - E.z) + 1, (i, t) => { wet[i] = t; });
  }

  /* ---------- гора: источник, река поперёк дороги, водопады, радуга ---------- */
  function brook(pts, wide) { // поток по земле: точки [x, z] сверху вниз
    const line = new T.CatmullRomCurve3(pts.map(([x, z]) => new T.Vector3(x, 0, z))), n = Math.round(line.getLength() / 2.6), cols = 10, { p, uv, i: idx } = river, base = p.length / 3, q = new T.Vector3(), t = new T.Vector3(), run = [0], rows = []; let old = null;
    for (let i = 0; i <= n; i++) { line.getPointAt(i / n, q); line.getTangentAt(i / n, t); const W = Array.isArray(wide) ? mix(wide[0], wide[1], i / n) : wide, y0 = h(q.x, q.z), row = []; if (old) run.push(run.at(-1) + Math.hypot(q.x - old[0], y0 - old[1], q.z - old[2])); old = [q.x, y0, q.z]; for (let j = 0; j <= cols; j++) { const d = (j / cols - .5) * W, x = q.x + t.z * d, z = q.z - t.x * d, u = Math.abs(j / cols * 2 - 1); row.push([x, Math.max(h(x, z), y0 - 1.6) + .75 * (1 - u ** 3), z]); } rows.push(row); }
    rows.forEach((row, i) => row.forEach(([x, y, z], j) => { p.push(x, y, z); uv.push(j / cols, 3 - run[i] / 100); if (i && j) { const d = base + i * (cols + 1) + j; idx.push(d - cols - 2, d - 1, d - cols - 1, d - cols - 1, d - 1, d); } }));
  }
  function mountain() {
    const f = at(280), n = at(280, -edge - 2.6), s = at(280, edge + 2.6); // брод: вода приходит справа по ходу (с горы) и уходит влево, к обрыву
    brook([[-80, -209], [-84, -194], [-90, -178], [-93, -162], [s.x, s.z]], [7, 25]); brook([[n.x, n.z], [-94, -104], [-96, -92], [-95, -78], [-96, -64]], [25, 20]);
    brook([[-132, -160], [-150, -170], [-172, -180], [-196, -186], [-226, -196]], [5, 13]); brook([[-40, -176], [-14, -186], [14, -190], [46, -196], [80, -204]], [5, 14]);
    { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(river.p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(river.uv, 2)); g.setIndex(river.i); g.computeVertexNormals(); w.own(cascade(g, air, { low: '#2f9fd4', high: '#a8e8fb', speed: 11, scale: [18, 100], edge: .1, foamy: .56, body: 'float k_=1.-abs(nn.y);c=mix(c,foam,k_*smoothstep(.3,.7,g*.6+f*.4)*.7);c=mix(c,c*vec3(1.05,.72,.78),last_*.7);' })).renderOrder = 1; }
    const mist = [[-96, -68, 9], [-94, -100, 9], [-226, -192, 7], [74, -202, 7]].map(([x, z, wide]) => ({ at: [x, h(x, z) + 1, z], dir: [0, 5, 1], spread: 3.4, n: 60, wide })); w.own(spurt(mist, air, { fall: 4.5, life: 2, size: [1.6, 3.4], colors: ['#ffffff', '#dcfaff'], power: .34, soft: true, far: 420 }));
    // Чаша источника на вершине: кит-фонтан
    const top = h(-78, -214); add(new Shape().add(ring(6, 1.5, 9, 26), [CORAL, '#ffffff'], { at: [0, .8, 0], turn: [PI / 2, 0, 0] }).add(new T.CircleGeometry(5.8, 26), '#5fd8f0', { at: [0, 1.4, 0], turn: [-PI / 2, 0, 0] })).position.set(-78, top, -214);
    w.own(spurt([{ at: [-78, top + 1, -214], dir: [0, 24, 0], spread: 4.4, n: 320, wide: 1 }], air, { fall: 13, life: 3.4, size: [.8, 1.6], colors: ['#ffffff', '#bdf0ff'], power: .8, far: 900 }));
    // Радуга над горой, к закату тает
    const bow = sheet(w, new T.RingGeometry(150, 176, 60, 1, .12, PI - .24), `float r=(length(at.xy-vec2(${(-60).toFixed(1)},-34.))-150.)/26.;vec3 c=clamp(vec3(abs(r*6.-3.)-1.,2.-abs(r*6.-2.),2.-abs(r*6.-4.)),0.,1.);c=mix(vec3(dot(c,vec3(.33))),c,.85);gl_FragColor=vec4(c,smoothstep(0.,.18,r)*smoothstep(1.,.82,r)*smoothstep(-6.,60.,at.y)*.42*(1.-last_));`, { name: 'bow', transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }); bow.position.set(-60, -34, -300); bow.updateMatrix(); w.own(bow);
    // Деревья и горки на склонах
    const view = (x, z) => x > -40 && x < -6 && z > -66 && z < 66; const big = [palm(20), palm(26), palm(15)].map(o => Object.assign(o, { sway: .4 })), green = [bush(PINK), bush(SUN), bush('#ffffff')];
    for (let i = 0, q = 0; i < 900 && q < 84; i++) { const x = mix(-215, 70, rnd()), z = mix(-262, -52, rnd()), y = h(x, z), e = 3; if (y < 2.2 || view(x, z) || w.near(x, z) < edge + 11 || inTank(x, z, -6) || Math.abs(h(x + e, z) - h(x - e, z)) + Math.abs(h(x, z + e) - h(x, z - e)) > 7.5 || Math.abs(x + 92 - (z + 160) * -.12) < 20 && z > -212 && z < -60) continue; const o = rnd() < .55 ? big[rnd() * 3 | 0] : green[rnd() * 3 | 0], tall = green.includes(o) ? 3 : 22; if (w.set(o, x, z, { r: 2.2, high: tall, turn: rnd() * TAU, size: tall > 5 ? .8 + rnd() * .5 : 1 + rnd() * .7, shade: tall > 5 ? 6 : 4, sink: .5 })) q++; }
  }

  /* ---------- лагуна под полётом ---------- */
  function lagoon() {
    // Гейзеры: бьют навстречу пролетающим
    const spots = [[-199, -40], [-241, -30], [-198, -8], [-242, 4], [-200, 24], [-241, 34], [-246, -58], [-196, 48]], p = [], uv = [], n = [], idx = []; spots.forEach(([x, z], i) => { for (let a = 0; a <= 8; a++) for (let b = 0; b <= 12; b++) { const t = a / 8, q = b / 12 * TAU, r = mix(1.1, 2.6, t ** 2) + (t > .9 ? 1.2 : 0); p.push(x + Math.sin(q) * r, t, z + Math.cos(q) * r); uv.push(b / 12, t); n.push(i); if (a && b) { const d = p.length / 3 - 1; idx.push(d - 14, d - 13, d - 1, d - 13, d, d - 1); } } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('n', new T.Float32BufferAttribute(n, 1)); g.setIndex(idx);
    const m = sheet(w, g, `float t=q_.y,a=n2(vec2(q_.x*9.,t*6.-time_*7.)),b=n2(vec2(q_.x*17.,t*11.-time_*9.));vec3 c=mix(mix(vec3(.45,.86,.96),vec3(1.),smoothstep(.35,.7,a)),vec3(1.,.72,.62),last_*.5);gl_FragColor=vec4(c,smoothstep(1.,.62,t+.25*b)*(.35+.6*a)*smoothstep(.02,.14,q_.z));`, { name: 'geyser', vary: 'varying vec3 q_;attribute float n;uniform float up[8];', pars: 'varying vec3 q_;', uniforms: { up: geyser }, move: `float k=up[int(n+.5)];q_=vec3(uv,k);p.y=${(SEA - .4).toFixed(2)}+p.y*k*19.;`, transparent: true, depthWrite: false, side: T.DoubleSide }); m.frustumCulled = false; m.renderOrder = 4;
    w.own(m, t => { for (let i = 0; i < 8; i++) { const q = t - plume_[i], live = q >= 0 && q < 2.2 ? smooth(q, 0, .35) * (1 - smooth(q, 1.1, 2.2)) : 0, own = .16 + .1 * Math.sin(t * 1.3 + i * 2.1) + .5 * Math.max(0, Math.sin(t * .55 + i * 1.9)) ** 8; geyser.value[i] = Math.max(own, live); } });
    const S = track.skies[0].s; spots.forEach(([x, z], i) => { const q = track.find(x, z, 0); w.pass(q.s - 22, (k, t) => { if (t - plume_[i] > 2.6) plume_[i] = t; }); });
    // Вода жёлоба срывается с обрыва, с площадки посадки тоже льётся в лагуну
    const pour = (p, k, wide, high, out) => { const g = new T.PlaneGeometry(wide, high, 10, 8), v = g.attributes.position; for (let i = 0; i < v.count; i++) v.setZ(i, out * Math.sqrt(Math.max(0, .5 - v.getY(i) / high))); if (k < 0) g.rotateY(PI); g.computeVertexNormals(); const o = cascade(g, air, { low: '#3fb0e0', high: '#c4f3ff', speed: 12, scale: [wide, 19], edge: .07 }); o.position.set(p.x, p.y - high / 2 - .1, p.z); w.own(o); return { at: [p.x, SEA + .5, p.z + k * (out + .6)], dir: [0, 5, 2 * k], spread: 4, n: 60, wide: wide * .42 }; };
    const from = track.at(S + 1), to = track.at(S + track.skies[0].len - DECK); w.own(spurt([pour({ ...from, z: from.z + 1.6 }, 1, 27, 19, 3.6), pour({ ...to, z: to.z - .25 }, -1, 26.6, to.y - SEA + .8, 2.2)], air, { fall: 5, life: 1.8, size: [1.4, 3], colors: ['#ffffff', '#d8f8ff'], power: .4, soft: true, far: 420 }));
    // В водовороте кружат утки и круги
    flock([[duck(), 21, 1], [donut(CORAL, '#ffffff'), 17, .95], [duck(['#1f9bff', '#9fe4ff']), 12.5, .8], [donut(SUN, '#ffffff'), 25, 1], [flamingo(), 23, .9], [donut(LIME, '#ffffff'), 9.5, .8], [donut(PINK, '#ffffff'), 15, .9]].map(([o, r, size], i) => [o, [EYE.x, SEA, EYE.z, r, r, 6.2 / r ** .82, size, i * 2.3]]), '', 'float',
      `float r=path.x,a=home.w+swirl*path.z,k=1.-r/${EYE.r.toFixed(1)};spot_=vec3(home.x+cos(a)*r,home.y-16.*pow(k,2.1)-.15+sin(time_*1.7+home.w)*.12,home.z+sin(a)*r);turn_=spin_(-a+3.1416,sin(time_*1.3+home.w)*.07,-atan(${(16 * 2.1 / EYE.r).toFixed(3)}*pow(k,1.1))*.8);`);
  }

  /* ---------- берег, причал, гости ---------- */
  function shore() {
    const tint = o => soft(o, .22), surf = [board(CORAL, '#ffffff'), board(SUN, CORAL), board(SKY, SUN), board(PINK, '#ffffff'), board(LIME, VIOLET)].map(tint), shade = [umbrella(CORAL), umbrella(SUN, SKY), umbrella(PINK), umbrella(LIME)], beds = [lounger(CORAL), lounger(SKY), lounger(SUN), lounger(PINK)], palms = [palm(17), palm(22), palm(14)].map(o => Object.assign(o, { sway: .42 })), people = Array.from({ length: 8 }, (_, i) => guest(i, i % 2)), balls = [beach(CORAL, SKY), beach(SUN, PINK), beach(LIME, VIOLET)];
    const nest = i => { const o = new Shape().shape(shade[i % 4]).shape(beds[i % 4], { at: [-3.6, 0, 1.4] }).shape(beds[(i + 1) % 4], { at: [3.6, 0, 1.4] }); return o.shape(guest(i * 3 + 1, 0), { at: [3.6, 1.9, 3.6], turn: [-PI / 2, 0, 0], size: .95 }); }, nests = [0, 1, 2, 3].map(nest), dry = (x, z) => h(x, z) > SEA + .7;
    const row = (f0, f1, side, d, step, place) => { const n = Math.max(1, Math.floor((f1 - f0) / step)); for (let i = 0; i <= n; i++) { const s = f0 + i * step, p = at(s, side * (edge + d)); place(p.x, p.z, -p.a - side * PI / 2, i, s); } };
    // Доски частоколом мелькают у самой кромки: на подъёме, вокруг водоворота, на финише
    for (const [a, b, k] of [[62, 104, 1], [180, 232, 1], [300, 318, -1], [640, 690, -1], [1126, 1160, 1], [1142, 1160, -1]]) row(a, b, k, 3.2, 5, (x, z, t, i) => { if (dry(x, z) && !w.blocks(x, z, 1.4, 9)) w.set(surf[i % 5], x, z, { r: 1, turn: t + PI / 2 * .55 * k, shade: 2, sink: .2, size: .95 }); });
    // Пляж справа от старта и площадь у осьминога
    for (const d of [8, 21, 34]) for (const [a, b] of [[2, 118], [1120, 1162]]) row(a, b, 1, d, 13, (x, z, t, i) => { if (dry(x, z) && rnd() > .12) w.set(nests[(i + d) % 4], x, z, { r: 5.4, high: 9, turn: t, shade: 6 }); });
    for (const d of [5, 13]) for (const [a, b] of [[0, 34], [1128, 1160]]) row(a, b, -1, d, 11, (x, z, t, i) => { if (dry(x, z)) w.set(beds[(i + d) % 4], x, z, { r: 2.6, turn: t, shade: 3.4 }); });
    // Гости у стекла аквариума и вдоль дороги: стоят, машут
    for (let i = 0; i < 26; i++) { const z = mix(AQ.z1 - 4, -6, i / 25) + rnd() * 2, x = AQ.x1 + 5.4 + rnd() * 3; w.set(people[i % 8], x, z, { r: .9, turn: -PI / 2 + (rnd() - .5), shade: 1.6, force: true }); }
    for (const [a, b, k] of [[1128, 1162, 1], [2, 40, 1], [2, 28, -1], [1146, 1160, -1], [576, 640, 1], [700, 740, 1], [1060, 1116, 1]]) row(a, b, k, 3.1, 2.6, (x, z, t, i) => { if (rnd() < .34 || !dry(x, z)) return; w.set(people[(i * 3 + (k > 0 ? 1 : 0)) % 8], x, z, { r: .85, turn: t + (rnd() - .5) * .5, shade: 1.6 }); });
    for (const [s, k, d, o, wide, size = 1] of [[24, 1, 15, kiosk(PINK, '#8fe0c8'), 7.5], [80, 1, 14, juice('#ff8a1e', '#ffc83a'), 6], [1146, 1, 15, juice('#ff3d7a', '#ff9ac0'), 6], [1150, -1, 16, kiosk(SKY, '#ffd0a0'), 7.5], [206, 1, 15, juice('#3fb83a', '#c0f05a'), 6], [52, 1, 26, guard(), 4.5], [1120, 1, 17, guard(), 4.5], [612, 1, 6, guard(), 4], [716, 1, 7, juice('#ff8a1e', '#ffc83a'), 5]]) { const p = at(s, k * (edge + d)); if (dry(p.x, p.z)) w.set(o, p.x, p.z, { r: wide, high: 16, turn: -p.a - k * PI / 2 + .3, size, shade: wide * 1.2, sink: .3 }); }
    // Пальмы: вдоль дороги и по берегам
    for (const k of [-1, 1]) row(0, L - 6, k, 4.4, 23, (x, z, t, i, s) => { if ((k > 0 || s > 236 && s < 1090) && (s > 206 || s < 34) && dry(x, z) && w.free(x, z, 1.6, 17)) w.set(palms[i % 3], x, z, { r: 1.4, turn: t + PI / 2 + (rnd() - .5), shade: 7, size: .95 }); });
    w.scatter(110, { r: 2.4, high: 17, from: 5, to: 60, tries: 10 }, (x, z) => { if (h(x, z) > .3 && !inTank(x, z, -5) && !(x > -40 && x < 46 && z > -100 && z < 66)) w.set(palms[rnd() * 3 | 0], x, z, { r: 2, turn: rnd() * TAU, size: .85 + rnd() * .5, shade: 7 }); });
    w.scatter(30, { r: 3.2, high: 6, from: .5, to: 34, tries: 8 }, (x, z) => { if (dry(x, z) && !inTank(x, z, -4)) w.set(balls[rnd() * 3 | 0], x, z, { r: 3, turn: rnd() * TAU, size: .7 + rnd() * .5, shade: 3.6 }); }); const green = [bush(PINK), bush(SUN), bush('#ffffff')]; w.scatter(70, { r: 3, high: 3, from: .2, to: 40, tries: 8 }, (x, z) => { if (h(x, z) > .6 && !inTank(x, z, -4)) { const size = .8 + rnd() * .5; w.set(green[rnd() * 3 | 0], x, z, { r: 3.4 * size, turn: rnd() * TAU, size, shade: 4 }); } });
    // Причал: сваи с канатом и фонарями, лодки, надувные великаны на волнах
    const pile = new Shape().add(cyl(.62, .56, 11, 8), ['#5a3a28', '#a87850'], { at: [0, -8, 0] }).add(cyl(.72, .72, .5, 8), '#ffffff', { at: [0, 2.4, 0] }).add(ball(.55, 9, 7), SUN, { at: [0, 3.4, 0] }); for (const k of [-1, 1]) { let old = null; row(1036, 1122, k, 2.9, 6.2, (x, z, t, i, s) => { const y = track.at(s).y; land.put(pile, { x, y, z }); if (old) { const mid = [(old[0] + x) / 2, (old[1] + y) / 2 + 1.1, (old[2] + z) / 2]; land.put(new Shape().add(pipe([[old[0] - x, old[1] - y + 2, old[2] - z], [mid[0] - x, mid[1] - y, mid[2] - z], [0, 2, 0]], .16, 6, 5), '#fff0d0'), { x, y, z }); } old = [x, y, z]; }); }
    flock([[flamingo(), -30, 92, .5, 2.2], [duck(), 92, 6, -1.2, 3.6], [boat(CORAL), -5, 153, 2.2, 1], [boat(SKY), 52, 118, .4, 1.3], [boat(SUN), -108, 158, 1.9, 1.4], [duck(['#ff4f9a', '#ffc0dc']), -236, 134, 2.4, 2.7], [flamingo('#ff8a1e', '#ffe0a0'), 104, -66, -1.6, 2.6], [boat(VIOLET), -270, 34, 1.2, 1.4], [whale(), 88, 86, -2.4, 1.4]].map(([o, x, z, turn, size], i) => [o, [x, SEA - .2 * size, z, 0, 0, 1, size, i * 2, turn]]), '', 'float',
      'spot_=home.xyz+vec3(0.,sin(time_*.9+home.w)*.35,0.);turn_=spin_(more.x+sin(time_*.21+home.w)*.2,sin(time_*.8+home.w)*.05,sin(time_*.7+home.w*1.7)*.06);');
    // Пловцы в кругах
    const rider = i => new Shape().shape(donut(CHEER[i % 6], '#ffffff', 2.1, .8)).shape(guest(i, 2), { at: [0, -.9, -.3], size: .9 }); herd([0, 1, 2, 3].reduce((o, i) => o.shape(rider(i), { at: [Math.sin(i * 1.6) * 4.4, 0, Math.cos(i * 1.6) * 4.4], turn: [0, i * 2, 0] }), new Shape()), [[70, SEA, 30, 5, 5, .12, 1, 0], [66, SEA, -20, 4, 7, -.1, 1, 1], [-34, SEA, 162, 7, 4, .12, 1, 2], [-168, SEA, -30, 6, 8, .1, 1, 3], [-180, SEA, -2, 4, 6, -.12, 1, 4], [74, SEA, 62, 5, 6, .11, 1, 5]].map(o => [...o, .1, 3, 0]), '', 'swimmers');
  }

  /* ---------- вышки с горками, острова, облака, салют ---------- */
  function skyline() {
    const tower = (x, z, H, R, spirals) => {
      const y = Math.max(h(x, z), SEA) - 1, o = new Shape(); if (w.near(x, z) < edge + 3 + R) return; o.add(cyl(3.4, 3, H, 12), '#ffffff'); for (let i = 0; i < H / 6 - 1; i++) o.add(cyl(3.5, 3.5, 2.2, 12, true), i % 2 ? SKY : CORAL, { at: [0, 3 + i * 6, 0] }); o.add(cyl(8, 8, 1.4, 12), SUN, { at: [0, H, 0] }).add(ring(7.8, .3, 5, 20), '#ffffff', { at: [0, H + 4, 0], turn: [PI / 2, 0, 0] }); for (let i = 0; i < 6; i++) o.add(cyl(.35, .35, 9, 5), '#ffffff', { at: [Math.sin(i / 6 * TAU) * 7.6, H, Math.cos(i / 6 * TAU) * 7.6] });
      for (let i = 0; i < 12; i++) o.add(new T.ConeGeometry(10.5, 9, 2, 1, true, i / 12 * TAU, TAU / 12), i % 2 ? CORAL : '#ffffff', { at: [0, H + 13, 0] }).add(new T.ConeGeometry(10.4, .3, 2, 1, true, i / 12 * TAU, TAU / 12), i % 2 ? '#c04a5a' : '#c8b8d8', { at: [0, H + 8.6, 0], turn: [PI, 0, 0] }); o.add(ball(1.6, 10, 7), SUN, { at: [0, H + 18, 0] });
      spirals.forEach(([a, b, a0, turns, R0, R1, top = H - 1]) => { const pts = helix(R0, R1, top, 3.4, turns, a0); pts.unshift([Math.sin(a0) * 5, top + 1.6, Math.cos(a0) * 5]); const e = pts.at(-1), l = pts.at(-2), k = Math.hypot(e[0] - l[0], e[2] - l[2]); pts.push([e[0] + (e[0] - l[0]) / k * 9, 2.2, e[2] + (e[2] - l[2]) / k * 9]); tube(o, pts, 2.3, a, b, Math.round(turns * 30), 3); for (let q = 3; q < pts.length - 2; q += 5) o.add(cyl(.4, .4, pts[q][1] + 6, 5), '#ffffff', { at: [pts[q][0], -6, pts[q][2]] }); });
      land.put(o, { x, y, z }); w.spot({ x, z, r: R + 4, power: .4 }); w.taken.push({ x, z, r: R + 4 });
    };
    tower(64, -58, 54, 24, [[SUN, '#fff3a0', .4, 2.4, 12, 21], [PINK, '#ffd0ea', 2.6, 2, 10, 16, 42], [SKY, '#c0f0ff', 4.6, 1.6, 14, 22, 32]]); tower(-268, 84, 46, 22, [[LIME, '#e4ffc0', 1, 2.2, 11, 20], [CORAL, '#ffd0c8', 3.6, 1.7, 13, 20, 32]]); tower(-94, 118, 34, 16, [[VIOLET, '#e4d4ff', 0, 1.8, 9, 14], [SUN, '#fff3a0', 3, 1.3, 10, 15, 24]]);
    const cx = -100, cz = -30, far = new Land(w.solid, 'far', 1e5), hill = new Shape().add(ball(1, 14, 7), (x, y) => blend('#ffe2a0', '#5cc85a', smooth(y, .02, .22)), { size: [60, 30, 44] }).add(ball(1, 12, 6), ['#3fae52', '#9ae06a'], { at: [26, 3, 8], size: [34, 36, 30] }), sail = new Shape().add(cut([[-7, 2.6], [7, 2.6], [5, 0], [-5, 0]], 4, .3), [CORAL, '#ffffff']).add(cyl(.3, .3, 20, 5), '#ffffff', { at: [0, 2, 0] }).add(cut([[.8, 4], [9, 4], [.8, 20]], .3), SUN).add(cut([[-.8, 5], [-6, 5], [-.8, 18]], .3), '#ffffff');
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + .3, r = 540 + (i * 37 % 4) * 60; far.put(hill, { x: cx + Math.cos(a) * r, y: SEA - 3, z: cz + Math.sin(a) * r, turn: i * 1.7, size: 1.1 + (i % 3) * .3 }); } for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 370 + (i * 53 % 5) * 24; far.put(sail, { x: cx + Math.cos(a) * r, y: SEA - .5, z: cz + Math.sin(a) * r, turn: i * 2.3, size: 1.5 }); } far.build(w.group);
    const sky = new Shape(); for (let i = 0; i < 10; i++) { const q = i / 10 * TAU + (i % 3) * .12, r = 430 + (i * 37 % 5) * 50, y = 110 + (i * 53 % 7) * 16, k = 1.4 + (i % 4) * .4; for (let j = 0; j < 5; j++) sky.add(new T.IcosahedronGeometry(1, 2), (x, yy, z, t) => blend('#bfe4fa', '#ffffff', smooth(t, .05, .6)), { at: [Math.cos(q) * r - Math.sin(q) * (j - 2) * 12 * k, y + [0, 5, 8, 6, 1][j] * k * .7, Math.sin(q) * r + Math.cos(q) * (j - 2) * 12 * k], size: [[10, 14, 16, 13, 10][j] * k, [7, 10, 12, 9, 6][j] * k, [10, 12, 14, 12, 9][j] * k] }); }
    const cloudM = new T.MeshBasicMaterial({ vertexColors: true, fog: false }), clouds = w.own(new T.Mesh(sky.geometry(), cloudM), (t, live) => { clouds.rotation.y = w.calm ? 0 : t * .003; const k = smooth(live.last); cloudM.color.setRGB(1, 1 - .34 * k, 1 - .28 * k); }); clouds.position.set(cx, 0, cz); clouds.name = 'cloud';
    salute();
  }
  // Салют последнего круга: шесть шаров по очереди над аквариумом и финишем
  function salute() {
    const shots = [[-40, 62, 30], [-100, 70, 40], [24, 58, 20], [-70, 78, -10], [-150, 64, 30], [40, 66, -40]], n = 120, p = [], v = [], q = []; shots.forEach(([x, y, z], i) => { for (let k = 0; k < n; k++) { const a = Math.acos(1 - 2 * (k + .5) / n), b = k * 2.39996; p.push(x, y, z); v.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); q.push(i, rnd()); } });
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('v', new T.Float32BufferAttribute(v, 3)); g.setAttribute('q', new T.Float32BufferAttribute(q, 2)); const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time_: air.u.time_, last_: air.u.last_ },
      vertexShader: 'attribute vec3 v;attribute vec2 q;uniform float time_,last_;varying vec4 c;void main(){float u=time_/5.4+q.x/6.,t=fract(u)*5.4,n=floor(u)+q.x*3.,r=1.-exp(-t*2.6);vec3 p=position+v*r*(24.+4.*q.y);p.y-=t*t*2.4;float h=fract(n*.37);vec3 a=h<.33?vec3(1.,.45,.30):h<.66?vec3(.35,.90,1.):vec3(1.,.80,.30);c=vec4(mix(vec3(1.),a,smoothstep(0.,.5,t)),last_*smoothstep(0.,.05,t)*smoothstep(2.3,.9,t+q.y*.5));vec4 e=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*e;gl_PointSize=c.a>0.?clamp(1500./-e.z,2.,11.):0.;}',
      fragmentShader: 'varying vec4 c;void main(){float r=length(gl_PointCoord*2.-1.);float k=smoothstep(1.,.1,r)*c.a;if(k<.01)discard;gl_FragColor=vec4(c.rgb*k,k);}' }), o = new T.Points(g, m); o.name = 'jets'; o.frustumCulled = false; o.renderOrder = 6; w.own(o); if (w.calm) o.visible = false;
  }
}
