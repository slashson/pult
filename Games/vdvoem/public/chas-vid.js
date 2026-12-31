// Мастерская на закате. Подвижные детали живут по времени игры, по одному шагу на обе камеры.
import * as T from './lib/three.js';
import { lamp, book } from './chas-lampa.js';
import { clock } from './chas-budilnik.js';
import { gear, pencil, blueprint } from './chas-detali.js';
import { sunWay, motes, shaders, KIND } from './chas-svet.js';
import { glasses } from './chas-steklo.js';
import { RIM } from './dedy-skin.js';
import { makeHours } from './chas-vremya.js';
import { makeKomnatyView } from './komnaty-vid.js';

const { PI, sin, cos } = Math, TAU = 2 * PI;
const vec = (x, y, z) => new T.Vector3(x, y, z);
const lathe = (points, n = 32) => new T.LatheGeometry(points.map(p => new T.Vector2(...p)), n);

// У обложки десятки деталей, но на видеокарту весь стол уходит несколькими сетками.
function builder(root, material) {
  const batches = new Map(), normal = new T.Matrix3(), mat = new T.Matrix4(), c = new T.Color(), v = vec();
  function at(x = 0, y = 0, z = 0, yaw = 0, cast = true) {
    const base = new T.Matrix4().makeRotationY(yaw).setPosition(x,y,z);
    function add(g, color, kind, dx = 0, dy = 0, dz = 0, rx = 0, ry = 0, rz = 0, texture = null) {
      const group = texture ?? (cast ? 'objects' : 'room');
      if (!batches.has(group)) batches.set(group, {
        position: [], norm: [], uv: [], tint: [], index: [], texture, cast
      });
      const b = batches.get(group), start = b.position.length / 3;
      mat.makeRotationFromEuler(new T.Euler(rx,ry,rz)).setPosition(dx,dy,dz).premultiply(base);
      normal.getNormalMatrix(mat);
      c.set(color);
      if (!g.attributes.normal) g.computeVertexNormals();
      const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
      for (let i=0; i<p.count; i++) {
        v.fromBufferAttribute(p,i).applyMatrix4(mat);
        b.position.push(v.x,v.y,v.z);
        v.fromBufferAttribute(n,i).applyNormalMatrix(normal);
        b.norm.push(v.x,v.y,v.z);
        b.uv.push(uv?.getX(i) ?? 0,uv?.getY(i) ?? 0);
        b.tint.push(c.r,c.g,c.b,KIND[kind] ?? 0);
      }
      for (let i=0; i<(g.index?.count ?? p.count); i++) b.index.push(start+(g.index?.getX(i) ?? i));
    }
    const print = (g,t,x,y,z,rx,ry,rz) => add(g,'white','plain',x,y,z,rx,ry,rz,t);
    const box = (w,h,d,col,k,...pos) => add(new T.BoxGeometry(w,h,d),col,k,...pos);
    return { add, print, box };
  }
  function finish() {
    const meshes = [];
    for (const b of batches.values()) {
      const g = new T.BufferGeometry();
      for (const [k,p,n] of [['position',b.position,3],['normal',b.norm,3],['tint',b.tint,4],['uv',b.uv,2]]) g.setAttribute(k,new T.Float32BufferAttribute(p,n));
      g.setIndex(b.index);
      const m = new T.Mesh(g,material(b.texture));
      m.castShadow = b.cast;
      root.add(m); meshes.push(m);
    }
    batches.clear(); return meshes;
  }
  return { at, finish };
}

// Две недорогие карты: шум для волокон и тень прямо у основания каждой вещи.
function maps(rnd) {
  const N = 128, bytes = Uint8Array.from({ length: N*N }, () => rnd()*255);
  const grain = new T.DataTexture(bytes,N,N,T.RedFormat);
  grain.wrapS = grain.wrapT = T.RepeatWrapping;
  grain.minFilter = T.LinearMipmapLinearFilter; grain.magFilter = T.LinearFilter;
  grain.generateMipmaps = grain.needsUpdate = true;

  const sheet = document.createElement('canvas');
  sheet.width = sheet.height = 1024;
  const c = sheet.getContext('2d');
  c.fillStyle = '#fff'; c.fillRect(0,0,1024,1024);
  c.translate(512,512); c.scale(1024/48,1024/48);
  function shade(x,z,w,d,a = 0,round = false,power = .8) {
    c.save(); c.translate(x,z); c.rotate(-a);
    for (const r of [1.32,.56,.25,.12,.065,.03,0]) {
      c.fillStyle = 'rgba(0,0,0,'+power*(.23-.13*r)+')';
      c.beginPath();
      if (round) c.ellipse(0,0,w/2+r,d/2+r,0,0,TAU);
      else c.roundRect(-w/2-r,-d/2-r,w+2*r,d+2*r,r);
      c.fill();
    }
    c.restore();
  }
  const contact = new T.CanvasTexture(sheet);
  contact.flipY = false;
  return { grain, contact, shade };
}

function spool(b,r,h,col) {
  const oak = '#ba783e', border = '#d9a761', edge = r*.13;
  b.add(lathe([[r*.8,.02],[r*.8,h-.02]]),col,'cloth');
  for (const y of [0,h-edge]) {
    b.add(lathe([[.26,0],[r-.06,0],[r,.05],[r,edge-.05],[r-.06,edge],[.26,edge],[.26,0]]),oak,'wood',0,y,0);
    b.add(new T.TorusGeometry(r-.17,.023,5,40),border,'brass',0,y+edge,0,PI/2);
  }
  b.add(new T.CylinderGeometry(.26,.26,h*.9,16),'#472628','plain',0,h*.45,0);
  const string = new T.TorusGeometry(r*.808,.022,5,28);
  for (let i=0;i<18;i++) b.add(string,col,'plain',0,edge+.17+(h-2*edge-.34)*i/17,0,PI/2+.065*sin(i),0,cos(i));
}

// Изогнутые листья, с продольной жилкой и немного подвёрнутым кончиком.
function plant(b,r,h,color,rnd) {
  b.add(lathe([[r*.67,0],[r*.72,.12],[r*.91,h-.82],[r,h-.77],[r,h-.1],[r-.1,h],[r-.29,h],[r-.33,h-.45]]),color,'plain');
  b.add(new T.CylinderGeometry(r*.91,r*.9,.2,32),'#45231a','plain',0,h-.42,0);
  for (const y of [h-.19,h-.65]) b.add(new T.TorusGeometry(r,.042,6,40),'#ffb665','paint',0,y,0,PI/2);
  const greens = ['#327544','#468434','#155a47','#6e9928','#006650'];
  for (let i=0;i<40;i++) {
    const a = i*2.4, radius = (.45+rnd()*1.5)*r, len = r*(2.45-radius/r+.6*rnd()), w = r*(.19+.23*rnd());
    const g = new T.PlaneGeometry(1,1,6,10), p = g.attributes.position;
    for (let j=0;j<p.count;j++) {
      const u = p.getX(j)*2, t = p.getY(j)+.5;
      const span = Math.pow(Math.max(.001,sin(t*PI)),.68);
      p.setXYZ(j,u*w*span+.34*sin(t*4.),len*(1.71*t-.71*t*t) - .45*radius*t**5 + .21*span*Math.abs(u),radius*(.21+.79*t*t));
    }
    g.computeVertexNormals();
    b.add(g,greens[i%5],'leaf',0,h-.46,0,0,a);
  }
}

function room(at,rnd) {
  const near = at(), far = at(0,0,0,0,false);
  near.box(48,1,48,'#a06544','wood',0,-.5,0);
  // Солнечное окно. У створок и жалюзи своя настоящая тень.
  far.box(56,43,.4,'#ffeaaa','sky',-20,20,-25);
  near.box(48,2,2.4,'#916842','wood',-19,.2,-23.9);
  near.box(48,36,1.2,'#204655','wall',27,17,-24);
  for (const x of [-39,-31,-22,-21,-14,-13,-5,3]) {
    near.box(.83,39,1.4,'#814729','wood',x,18,-23.7);
    near.box(.17,39,.2,'#dd9b50','paint',x+.31,18,-22.92);
  }
  for (let i=0;i<11;i++) {
    const y = 5.44 + i*3.65;
    near.box(49,1.32,1.36,'#aa6541','wood',-20,y,-23.3,-.24);
    near.box(49,.08,.23,'#d7a364','paint',-20,y+.71,-22.73);
  }
  // Деревянные ящички для запчастей и круглые ручки, за краем стола.
  for (const [x,z,a] of [[16,-24,0],[25,-10,-PI/2],[25,15,-PI/2],[-25,-10,PI/2],[-25,15,PI/2],[-13,25,PI],[13,25,PI]]) {
    const b = at(x,0,z,a,false);
    // Три прохода в комнаты вокруг (komnaty.js): нет одного ящичка слева, одного справа и одной книги сзади
    const gap = z===-10 ? { u: x<0 ? -5.18 : 5.18, w: 4.9, h: 2.9 } : x===-13 ? { u: -9.52, w: 2.5, h: 3.55 } : null;
    if (gap) { const l = gap.u-gap.w/2+13.5, r = 13.5-gap.u-gap.w/2; b.box(l,27,2,'#164554','wall',-13.5+l/2,10,-1); b.box(r,27,2,'#164554','wall',13.5-r/2,10,-1); b.box(gap.w,23.5-gap.h,2,'#164554','wall',gap.u,(23.5+gap.h)/2,-1); }
    else b.box(27,27,2,'#164554','wall',0,10,-1);
    const knob = new T.SphereGeometry(.26,10,7);
    if (x!==16 && z!==-10) {
      // Переплёты старых справочников за краем столешницы.
      const colors = ['#224350','#7c352a','#0d594e','#7c5444','#304053','#993826'];
      for (let i=-5; i<=5; i++) {
        const h = 9+7*rnd(), u = 2.38*i, f = .46+rnd()*.59, skin = colors[Math.floor(rnd()*colors.length)];
        if (gap && i===-4) continue;
        b.box(2.33,h,1,skin,'leather',u,h*.5,f);
        for (const yy of [.65,1.03,h-1,h-1.42,h*.68,h*.68-.42]) b.box(2.3,.09,.04,'#c28d45','brass',u,yy,f+.51);
        b.box(1.16,1.16,.04,'#ac7932','brass',u,h*.51,f+.51,0,0,PI/4);
      }
      continue;
    }
    for (let i=-2; i<=2; i++) for (let j=0; j<4; j++) {
      const u = 5.18*i, v = 1.65+j*3.06, d = rnd()*.52;
      if (gap && !j && u===gap.u) continue;
      b.box(5.1,2.99,1,'#563427','wood',u,v,d);
      b.box(4.79,2.69,.09,j%2 ? '#6d4031' : '#734530','wood',u,v,d+.51);
      b.box(2.15,.88,.12,'#b67e38','brass',u,v+.4,d+.58);
      b.box(1.95,.68,.12,'#cfb687','plain',u,v+.4,d+.61);
      b.add(knob,'#bb7431','brass',u,v-.56,d+.69);
    }
    b.box(26,.68,2,'#995332','wood',0,12.6,.38);
  }
}

// Размотанная нить и мелкие винты для масштаба. Ниже подошвы и кольца игрока.
function fittings(at,shade,rnd,loose) {
  const b = at(); let turn = 0;
  const thread = [[-3.1,.56,-4.18],[-2.64,.13,-4.5],[-2.43,.04,-4.38],
    [-2.32,.04,-3.3],[-1.42,.04,-3.1],[-.65,.04,-3.66],[-.25,.04,-4.77],
    [-.86,.04,-5.58],[-1.76,.04,-5.08],[-1.6,.04,-4.09],[-.9,.04,-3.25],
    [-.05,.04,-2.36],[.18,.04,-1.34],[1.16,.04,-.52],[2.13,.04,.68]];
  const path = new T.CatmullRomCurve3(thread.map(p => vec(...p)));
  b.add(new T.TubeGeometry(path,105,.033,6),'#da3620','plain');
  const pin = new T.CylinderGeometry(.22,.2,.11,14);
  const slit = new T.BoxGeometry(.37,.005,.044);
  const washer = new T.TorusGeometry(.24,.052,6,16);
  for (const [x,z] of [[-1.6,7.6],[2,11.38],[3.6,12.4],[-3.4,5.3],[-5.7,3.8],[5.3,6.6],[-6.3,-4.7],[.52,-10.65],[8,-13.6],[7,-14],[17.6,14.4],[-6.4,17.1],[12.3,5.6],[-14,-9]]) {
    const c = loose[turn++%2].at(); // мелочь подпрыгивает от толчка стола, двумя горстями
    if (rnd()<.52) {
      c.add(pin,'#b88851','brass',x,.056,z);
      c.add(slit,'#31222a','plain',x,.112,z,0,rnd()*PI);
    } else c.add(washer,'#d39b51','brass',x,.053,z,PI/2);
    shade(x,z,.43,.43,0,true,.51);
  }
}

function bench(place, root, material, shade, rnd) {
  const { at, finish } = builder(root,material);
  room(at,rnd);
  const part = () => builder(root,material), body = part(), minute = part(), hour = part(), striker = part(), loose = [part(),part()]; let hand;
  for (const m of place.models) {
    const { type, x, z, y = 0, a = 0, w, d, h, color, r } = m;
    const b = at(x,y,-z,type === 'gear' ? x : a);
    switch (type) {
      case 'gear':
        gear(b,r,Math.round(9+r*11),rnd()>.27 ? '#de9e43' : '#ae6139');
        if (y<.1) shade(x,-z,r*1.9,r*1.9,0,true,.44);
        break;
      case 'book':
        book(b,w,d,h,color);
        if (!y) shade(x,-z,w,d,a);
        break;
      case 'clock': {
        const own = q => q.at(x,y,-z,a);
        clock(own(body),{ minute: own(minute), hour: own(hour), striker: own(striker) });
        shade(x,-z,5.6,2.4,a,true);
        const pivot = new T.Group();
        pivot.position.set(x,3.72,-z); pivot.rotation.y = a; root.add(pivot);
        hand = new T.Mesh(new T.BoxGeometry(.046,3.1,.017).translate(0,.84,0), new T.MeshBasicMaterial({ color: '#bd251e' }));
        hand.position.z = 1.15; pivot.add(hand);
        break;
      }
      case 'lamp': lamp(b); shade(x,-z,5.25,5.25,0,true); break;
      case 'glass': shade(x,-z,1.58,1.58,0,true,.36); break;
      case 'plant': plant(b,r,h,color,rnd); shade(x,-z,r*1.52,r*1.52,0,true); break;
      case 'spool': spool(b,r,h,color); shade(x,-z,r*2,r*2,0,true); break;
      case 'pencil': pencil(b,m.length,color); shade(x,-z,m.length-.5,.39,a,false,.59); break;
    }
  }
  blueprint(at(-4.55,0,11.44,-.21));
  shade(-4.55,11.44,10,7,-.21,false,.13);
  fittings(at,shade,rnd,loose);
  finish();
  const still = q => q.finish().map(m => { m.matrixAutoUpdate = false; return m; });
  return { hand, body: still(body), minute: still(minute), hour: still(hour), striker: still(striker), loose: loose.map(still) };
}

// Ход часов. В покое все сдвиги нулевые, и сетки стоят точка в точку там, где их собрали
function makeWorks(place, set) {
  const m = place.models.find(q => q.type === 'clock'), a = m.a, spin = new T.Matrix4(), move = new T.Matrix4(), shake = new T.Matrix4(), axis = vec(sin(a),0,cos(a)), side = vec(cos(a),0,-sin(a)), REST = .942;
  const about = (out,x,y,z,angle) => { const p = vec(x,y,z); out.makeRotationAxis(axis,angle); p.applyMatrix4(out); out.setPosition(x-p.x,y-p.y,z-p.z); return out; };
  const put = (list,...ms) => { for (const o of list) { o.matrix.identity(); for (const q of ms) o.matrix.multiply(q); o.matrixWorldNeedsUpdate = true; } };
  let t = 0;
  return (now,dt) => {
    t += dt; const { ring, jolt } = now, turn = (now.min ?? REST) - REST, base = -m.z;
    // Звон: корпус топчется на ножках и гудит, боёк бьёт по колоколам восемь раз в секунду
    const hop = ring*.045*Math.abs(sin(t*31)) + jolt*.16*Math.abs(sin(t*17)), lean = ring*.017*sin(t*53) + jolt*.02*sin(t*23);
    about(shake,m.x,0,base,lean); if (hop||ring) { shake.elements[13] += hop; shake.elements[12] += side.x*ring*.016*sin(t*71); }
    if (!hop && !lean) shake.identity();
    put(set.body,shake);
    put(set.minute,shake,turn ? about(spin,m.x,3.72,base,-turn) : spin.identity());
    put(set.hour,shake,turn ? about(spin,m.x,3.72,base,-turn/12) : spin.identity());
    put(set.striker,shake,ring ? about(spin,m.x+axis.x*.31,6.78,base+axis.z*.31,ring*.42*Math.max(-1,Math.min(1,1.7*sin(t*50)))) : spin.identity());
    set.loose.forEach((list,i) => put(list,move.makeTranslation(0,(jolt+ring*.12)*.34*Math.abs(sin(t*(13+i*4)+i)),0)));
    set.hand.parent.position.y = 3.72+hop; return turn;
  };
}

export function makeChasView(scene,level,sun,sky,lamps) {
  const place = level.places?.find(p => p.name === 'chas');
  if (!place) return null;
  let seed = 42;
  const rnd = () => (seed = seed * 16807 % 2147483647)/2147483647;
  const root = new T.Group();
  root.position.set(place.X,0,-place.Z); root.visible = false;
  scene.add(root);
  const { grain, contact, shade } = maps(rnd);
  const base = place.models.find(m => m.type === 'lamp'), point = vec(base.x-4,6.95,1-base.z);
  const hours = makeHours(place,sunWay), red = new T.Color('#bd251e');
  const { material, uniforms, defines } = shaders(place,sun,point,grain,contact,hours.uniforms);
  const set = bench(place,root,material,shade,rnd);
  glasses(root, uniforms);
  motes(root, uniforms, defines, rnd);
  const hemi = sky.color.clone(), earth = sky.groundColor.clone(), intensity = sky.intensity;
  let was = false; const { hand } = set, works = makeWorks(place,set);
  const komnaty = makeKomnatyView(scene,place,sun,sky,lamps,root);
  return {
    done: komnaty?.done, komnaty,
    direction: (here,x,y,z,own) => here === place ? komnaty?.aim(here,x,y,z,own) ?? sunWay : null,
    step(here,dt,people) {
      root.visible = here === place;
      if (root.visible) hours.step(); // раньше комнат: они смотрят на солнце стола
      komnaty?.step(here,dt,people);
      if (!root.visible) return;
      const t = uniforms.time.value += dt;
      const f = Math.min(1,t%1*9);
      const turn = works(hours.now,dt);
      hand.rotation.z = -(36+Math.floor(t)+f*f*(3-2*f))*TAU/60 - turn*7; // время летит, и секундная сливается в круг
      hand.material.color.copy(red).multiplyScalar(hours.now.dim);
    },
    light(here,x,y,z,own) {
      RIM.value.setRGB(0,0,0);
      if (komnaty?.light(here,x,y,z,own)) { was = true; return; } // дед не у стола, а в одной из комнат
      // Солнце и две лампы уже есть в игре. Не меняем число источников и шейдеры других карт.
      if (here !== place) {
        if (was) { sky.color.copy(hemi); sky.groundColor.copy(earth); sky.intensity = intensity; was = false; }
        return;
      }
      was = true;
      const { now } = hours; sun.color.copy(now.sun[0]); sun.intensity = now.sun[1];
      sky.color.copy(now.sky[0]); sky.groundColor.copy(now.sky[1]); sky.intensity = now.sky[2];
      lamps[0].position.copy(point).add(root.position);
      lamps[0].intensity = now.bulb;
      // Ночью деду нужен край: голубой от луны, у часов ещё и зеленоватый от циферблата, в салют цвет залпа
      const lume = uniforms.lume.value, dial = Math.max(0,1-Math.hypot(x-place.X-2.7,y-3.72,z-place.Z-13)/6), b = uniforms.blaze.value;
      if (lume > 0) RIM.value.setRGB(lume*(.3+.5*dial)+b.x*.7,lume*(.52+.55*dial)+b.y*.7,lume*(1.1-.05*dial)+b.z*.7);
    }
  };
}
