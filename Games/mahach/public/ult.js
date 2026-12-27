// Суперы Иры. Мини: трясёт «Корону» и обливает. Средний: затягивается айкосом, плюётся стиком и кидает сам айкос.
// Главный: из пола выезжает колонка Sony ULT TOWER 9AC, Ира садится на неё и включает Never Fake, на арене темнеет, как в клубе.
import {T,pi,clamp,smooth,group,box,ball,tube,hoop,lit,paint,sign,mesh,texture,glow,light} from './model.js'
import {moves,TAP,beats} from './moves.js'
import {hose} from './splash.js'
import {volna} from './volny.js'
const lerp=T.MathUtils.lerp
export const neon=[0xff2f92,0x7a4dff,0x35e0ff]
export const foam=[0xfff3cf,0xffd35a,0xffffff]

/* ---------- мини: «Корона» ---------- */
function corona(g){
  const glass=new T.MeshStandardMaterial({color:0xfff1c4,roughness:.05,metalness:.1,transparent:true,opacity:.45}),beer=paint(0xf2a71b,.16,.05)
  tube(g,beer,0,-.06,0,.1,.42);tube(g,glass,0,0,0,.125,.56);tube(g,beer,0,.33,0,.045,.16,.1);tube(g,glass,0,.36,0,.055,.18,.125);tube(g,glass,0,.52,0,.05,.18,.055);tube(g,0xf4f0dc,0,.52,0,.036,.17)
  // Белая надпись прямо на стекле и синяя корона над ней.
  for(const s of [-1,1]){
    const plate=mesh(g,new T.PlaneGeometry(.25,.27),label(),0,.0,s*.128);plate.rotation.y=s<0?pi:0
    sign(g,'EXTRA',0,.37,s*.09,.13,.04,'#1b4fb0').rotation.y=s<0?pi:0
  }
}
let paper
const label=()=>paper??=new T.MeshBasicMaterial({transparent:true,map:texture((c,w,h)=>{
  c.fillStyle='#1b4fb0';c.beginPath();c.moveTo(w*.34,h*.3);for(const [x,y] of [[.3,.08],[.4,.2],[.5,.04],[.6,.2],[.7,.08],[.66,.3]])c.lineTo(w*x,h*y);c.fill()
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle='#1b4fb0';c.lineWidth=16;c.fillStyle='#fffdf4'
  c.font='italic 900 '+h*.27+'px Georgia, serif';c.strokeText('Corona',w/2,h*.5,w*.95);c.fillText('Corona',w/2,h*.5,w*.95)
  c.font='900 '+h*.15+'px Georgia, serif';c.lineWidth=12;c.strokeText('EXTRA',w/2,h*.76);c.fillText('EXTRA',w/2,h*.76)
},512,512)})
// Брызги вокруг струи и пена у горлышка. Все капли одним вызовом.
const UP=new T.Vector3(0,1,0),DROPS=110,M=new T.Matrix4(),Q=new T.Quaternion(),P=new T.Vector3(),S=new T.Vector3(),NECK=new T.Vector3(),FACE=new T.Vector3()
const chance=Array.from({length:DROPS*3},(_,j)=>{const x=Math.sin(j*127.1+3.7)*43758.5;return x-Math.floor(x)})
function jet(g){
  const items=new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshStandardMaterial({roughness:.25,emissive:0x6a4a10,emissiveIntensity:.5}),DROPS),c=new T.Color()
  items.frustumCulled=false;for(let j=0;j<DROPS;j++)items.setColorAt(j,c.set(foam[j%5?j%2:2]));g.add(items);g.userData.items=items
}

/* ---------- средний: айкос ---------- */
function holder(g){
  // Держатель: бирюзовый корпус, медное кольцо, огонёк. Бирюзовый виден на любой арене.
  const body=paint(0x18b7bf,.25,.25),copper=paint(0xe0a070,.22,.7)
  tube(g,body,0,0,0,.075,.5,.075);ball(g,body,0,-.25,0,.075);tube(g,copper,0,.225,0,.079,.05);tube(g,0x11151d,0,.255,0,.06,.02);tube(g,copper,0,-.17,0,.0775,.018)
  const ember=box(g,new T.MeshBasicMaterial({color:0xfff2c8}),0,.09,.072,.024,.16,.012),sheen=glow(g,0xff8a3a,0,.28,.1,.5,.9);sign(g,'IQOS',0,-.06,.077,.12,.055,'#ffffff')
  g.userData.heat=k=>{ember.material.color.set(0xfff2c8).lerp(new T.Color(0xff5a1c),k).multiplyScalar(1+1.2*k);sheen.visible=k>.02;sheen.scale.setScalar(.02+.5*k)}
}
function stick(g){tube(g,0xf9f5ec,0,0,0,.042,.24);tube(g,0xe2a44e,0,.08,0,.043,.09);tube(g,0x4a3020,0,-.125,0,.04,.03)}

// Кольца из мягких клубов: каждый клуб — круглое пятно лицом к камере, все одним вызовом.
const PUFFS=22,RINGS=3
let haze
function smoke(g){
  haze??=texture((c,w,h)=>{const r=c.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);r.addColorStop(0,'#fffffff0');r.addColorStop(.45,'#ffffff90');r.addColorStop(1,'#ffffff00');c.fillStyle=r;c.fillRect(0,0,w,h)},64,64)
  const items=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:haze,color:0xf1f4fa,transparent:true,opacity:.8,depthWrite:false}),PUFFS*RINGS),at=new T.Vector3()
  items.frustumCulled=false;g.add(items)
  g.userData.blow=(a,s,from,to)=>{
    for(let r=0;r<RINGS;r++){
      const u=(a-.02-r*.15)/.46,k=clamp(u),fade=smooth(u/.12)*(1-smooth((u-1)/.4)),wide=.13+.42*k**.8+.2*Math.max(0,u-1)
      at.lerpVectors(from,to,1-(1-k)**1.5);at.y+=.12*Math.sin(pi*k)+.12*Math.max(0,u-1)
      for(let j=0;j<PUFFS;j++){
        const w=j/PUFFS*2*pi+r,n=chance[j+r*PUFFS],own=wide*(1+.1*Math.sin(w*3+a*9+r))
        // Кольцо повёрнуто вполоборота к камере, иначе сбоку оно было бы чертой.
        P2.set(at.x+Math.cos(w)*own*.5,at.y+Math.sin(w)*own,at.z+Math.cos(w)*own*.8*-s)
        items.setMatrixAt(r*PUFFS+j,M.compose(P2,Q,S2.setScalar((.11+.1*k+.04*n)*fade+1e-5)))
      }
    }
    items.instanceMatrix.needsUpdate=true
  }
}
const P2=new T.Vector3(),S2=new T.Vector3()
// Пивная лужа: янтарное пятно, по краю пена и пузырьки.
function puddle(g){
  const flat=new T.Shape(),edge=w=>.62*(1+.13*Math.sin(w*3+1)+.08*Math.sin(w*5));for(let j=0;j<=48;j++){const w=j/48*2*pi,r=edge(w);j?flat.lineTo(Math.cos(w)*r*1.35,Math.sin(w)*r*.72):flat.moveTo(Math.cos(w)*r*1.35,Math.sin(w)*r*.72)}
  const beer=mesh(g,new T.ShapeGeometry(flat),new T.MeshStandardMaterial({color:0xe9960f,roughness:.08,metalness:.1,emissive:0x7a3c00,emissiveIntensity:.35,transparent:true,opacity:.86,depthWrite:false}),0,0,0);beer.rotation.x=-pi/2
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,10,7),paint(0xfff6dc,.7,0),64)
  for(let j=0;j<64;j++){const w=chance[j]*2*pi,r=edge(w)*(j<44?.9+.12*chance[j+64]:.8*chance[j+64]),k=.026+.04*chance[j+128];bubbles.setMatrixAt(j,M.compose(P2.set(Math.cos(w)*r*1.35,.008,-Math.sin(w)*r*.72),Q,S2.set(k,k*.55,k)))}
  bubbles.frustumCulled=false;g.add(bubbles)
}

/* ---------- главный: колонка, телефон и клубный свет ---------- */
// Настоящая: 41 на 91 сантиметр, вуфер внизу, две середины и твитеры сверху, свет вокруг, колёсики и ручка сзади.
export const TALL=1.72
const WIDE=.98,DEEP=1.0
// Колонка огромная. Насколько, решает поза: крышка ровно там, куда Ира поднялась в moves.js.
const HUGE=(moves.ira.keys.find(k=>k.t===1).y+.95)/TALL,FACING=.62 // FACING — насколько колонка повёрнута к сопернику
function tower(g){
  const shell=paint(0x14141a,.42,.2),edge=paint(0x23232c,.35,.35),cone=paint(0x3d3d4c,.6,.05),metal=paint(0x8d93a3,.3,.7)
  box(g,shell,0,TALL/2+.03,0,WIDE,TALL-.06,DEEP,.09);box(g,edge,0,.05,0,WIDE*.92,.1,DEEP*.92,.03)
  // Решётка с дырочками между световыми поясами.
  mesh(g,new T.PlaneGeometry(WIDE-.13,1.27),grille(),0,.825,DEEP/2+.003)
  const rings=[],cones=[]
  const driver=(x,y,r,col,big)=>{
    const c=group(g,x,y,DEEP/2+.012);tube(c,edge,0,0,0,r,.03,r,40).rotation.x=pi/2
    const m=group(c,0,0,.012);tube(m,cone,0,0,0,r*.86,.03,r*.86,40).rotation.x=pi/2;ball(m,paint(0xb9bccb,.25,.5),0,0,.012,r*.34,r*.34,r*.2);hoop(m,0x6d6d80,0,0,.016,r*.62,r*.04)
    const ring=hoop(c,new T.MeshBasicMaterial({color:col}),0,0,.02,r*1.04,big?.036:.016);cones.push({m,big});rings.push(ring)
  }
  driver(0,.58,.345,neon[0],true);driver(-.21,1.12,.16,neon[1]);driver(.21,1.12,.16,neon[2]);driver(-.34,1.37,.06,neon[1]);driver(.34,1.37,.06,neon[2])
  // Свет, как у настоящей: пояса вокруг корпуса сверху и снизу и кольцо вокруг верхней панели.
  const belt=(y,z,w,d,h)=>{
    const a=w/2,b=d/2,r=.1,s=new T.Shape();s.moveTo(r-a,-b);s.lineTo(a-r,-b);s.quadraticCurveTo(a,-b,a,r-b);s.lineTo(a,b-r);s.quadraticCurveTo(a,b,a-r,b);s.lineTo(r-a,b);s.quadraticCurveTo(-a,b,-a,b-r);s.lineTo(-a,r-b);s.quadraticCurveTo(-a,-b,r-a,-b)
    const m=mesh(g,new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:6}),new T.MeshBasicMaterial({color:neon[2]}),0,y,z);m.rotation.x=-pi/2;return m
  }
  const strips=[belt(1.475,0,WIDE+.02,DEEP+.02,.075),belt(.1,0,WIDE+.02,DEEP+.02,.075),belt(TALL-.004,.1,WIDE-.13,.57,.01)]
  logo(g,'SONY',0,TALL-.11,DEEP/2+.008,.3,.085);logo(g,'ULT',.33,.255,DEEP/2+.016,.18,.08);for(const k of [-1,1])logo(g,'ULT',k*(WIDE/2+.004),.86,0,.62,.28).rotation.y=k*pi/2
  // Верх: гладкая панель и круглая кнопка ULT.
  box(g,paint(0x0c0c11,.12,.3),0,TALL+.004,.1,WIDE-.2,.012,.5,.004);tube(g,lit(neon[0]),.3,TALL+.014,.24,.07,.016)
  for(const k of [-1,1]){tube(g,0x0d0d12,k*.36,.1,-DEEP/2+.02,.1,.07).rotation.z=pi/2;box(g,metal,k*.33,1.5,-DEEP/2-.05,.05,.3,.05,.01)}
  box(g,metal,0,1.63,-DEEP/2-.05,.7,.05,.05,.01)
  Object.assign(g.userData,{rings,cones,strips,halo:light(g,neon[0],0,.6,DEEP/2+.06,2.5,2.5,.6)})
}
let net
const grille=()=>net??=new T.MeshStandardMaterial({roughness:.6,metalness:.35,map:texture((c,w,h)=>{
  c.fillStyle='#262630';c.fillRect(0,0,w,h);c.fillStyle='#07070a';for(let y=0,j=0;y<h;y+=9,j++)for(let x=j%2*5;x<w;x+=10){c.beginPath();c.arc(x,y,3,0,7);c.fill()}
},512,900)})
// Надписи: SONY белыми засечками, ULT с переливом.
function logo(g,word,x,y,z,w,h){
  return mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture((c,W,H)=>{
    c.textAlign='center';c.textBaseline='middle'
    if(word==='SONY'){c.fillStyle='#f3f5fb';c.font='900 '+H*.86+'px Georgia, serif'}
    else{const a=c.createLinearGradient(0,0,W,H);['#8fc0ff','#bfa8f4','#a9d4ff','#c9b2ea','#f2b3a4','#9ff0dc'].forEach((v,i)=>a.addColorStop(i/5,v));c.fillStyle=a;c.font='900 '+H+'px Arial'}
    c.fillText(word,W/2,H*.54,W*.96)
  },512,Math.round(512*h/w))}),x,y,z)
}
// Обложка нарисована своя: только название и имя.
function phone(g){
  box(g,paint(0x111118,.25,.5),0,0,0,.36,.7,.045,.02);const face=(on)=>new T.MeshBasicMaterial({map:texture((c,w,h)=>{
    const a=c.createLinearGradient(0,0,w,h);a.addColorStop(0,'#2a0f52');a.addColorStop(1,'#0b0b18');c.fillStyle=a;c.fillRect(0,0,w,h)
    const b=c.createLinearGradient(0,0,w,w);b.addColorStop(0,'#ff2f92');b.addColorStop(.5,'#7a4dff');b.addColorStop(1,'#35e0ff');c.fillStyle=b;c.fillRect(w*.08,h*.05,w*.84,w*.6)
    c.strokeStyle='#ffffffc0';c.lineWidth=9;for(const r of [.08,.16,.24]){c.beginPath();c.arc(w/2,h*.05+w*.3,w*r,0,7);c.stroke()}
    c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 '+w*.165+'px Arial';c.fillText('Never Fake',w/2,h*.42,w*.92);c.fillStyle='#c9bdf2';c.font='700 '+w*.11+'px Arial';c.fillText('Pavel Petrov',w/2,h*.505,w*.9)
    // Кнопка на полэкрана: видно с дивана, что она нажимает «играть».
    const Y=h*.765,k=w*.3;c.fillStyle=on?'#35e0ff':'#fff';c.beginPath();c.arc(w/2,Y,k,0,7);c.fill();c.fillStyle='#1a0f33'
    if(on){for(const z of [-1,1])c.fillRect(w/2+z*k*.3-k*.15,Y-k*.45,k*.3,k*.9)}
    else{c.beginPath();c.moveTo(w/2-k*.34,Y-k*.52);c.lineTo(w/2+k*.6,Y);c.lineTo(w/2-k*.34,Y+k*.52);c.fill()}
  },384,768)})
  const [off,on]=[face(false),face(true)],glass=mesh(g,new T.PlaneGeometry(.33,.66),off,0,0,.026);g.userData.play=k=>{glass.material=k?on:off}
}
// Волна баса: дуги «)))» расходятся от вуфера и растут по дороге. Звук между ударами показывает общая лента из volny.js, а дуги — сами удары.
// blow(from, to, k, power, color): k — доля пути (1 — дошла до соперника, дальше уходит сквозь него и гаснет), power 0..1 — сила удара.
const ARCS=5,SLICES=28,ACROSS=[0,.5,1]
function wave(g){
  const size=ARCS*(SLICES+1)*ACROSS.length,pos=new Float32Array(size*3),col=new Float32Array(size*3),index=[]
  for(let a=0;a<ARCS;a++)for(let j=0;j<SLICES;j++)for(let k=0;k<2;k++){const o=(a*(SLICES+1)+j)*3+k;index.push(o,o+1,o+3,o+1,o+4,o+3)}
  const geo=new T.BufferGeometry(),place=new T.BufferAttribute(pos,3),paintOf=new T.BufferAttribute(col,3);geo.setAttribute('position',place);geo.setAttribute('color',paintOf);geo.setIndex(index)
  const m=new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide}));m.frustumCulled=false;m.renderOrder=4;g.add(m)
  const hue=new T.Color()
  g.userData.blow=(from,to,k,power,color)=>{
    const far=from.distanceTo(to),way=Math.atan2(to.y-from.y,to.x-from.x),head=lerp(.3,far,k),gap=.23+.05*power,fade=1-smooth((k-1)/.32);hue.set(color)
    g.position.copy(from);let n=0
    for(let a=0;a<ARCS;a++){
      const r=head-a*gap,near=a/(ARCS-1),alive=a<3+2*power?smooth((r-.22)/.16)*fade:0
      // Дуга не выше соперника: чем дальше ушла, тем уже угол.
      const wide=Math.min(1.05,(1.0+.42*power)/Math.max(.4,r)),thick=(.115+.085*power)*(1-.5*near)*Math.min(1,.45+r*.35)
      for(let j=0;j<=SLICES;j++){
        const u=j/SLICES*2-1,w=way+u*wide,body=(1-u*u)**.6,z=.02*a
        for(let c=0;c<3;c++,n++){
          const R=r+(ACROSS[c]-.5)*thick*2*body,mid=c===1?1:0,glow=alive*(1-.62*near)*(.25+.75*body)
          pos[n*3]=Math.cos(w)*R;pos[n*3+1]=Math.sin(w)*R;pos[n*3+2]=z
          // Середина дуги почти белая, края в цвет удара и сходят на нет.
          const white=mid*.22;col[n*3]=(hue.r*(1-white)+white)*glow*mid*1.2;col[n*3+1]=(hue.g*(1-white)+white)*glow*mid*1.2;col[n*3+2]=(hue.b*(1-white)+white)*glow*mid*1.2
        }
      }
    }
    place.needsUpdate=paintOf.needsUpdate=true
  }
}
// Нотки: вылетают из колонки, когда заиграла музыка.
let noteMap
function note(g,j){
  noteMap??=texture((c,w,h)=>{
    c.strokeStyle='#fff';c.fillStyle='#fff';c.lineWidth=w*.075;c.lineCap='round';c.lineJoin='round'
    for(const x of [.27,.69]){c.save();c.translate(w*x,h*.76);c.rotate(-.35);c.beginPath();c.ellipse(0,0,w*.135,h*.1,0,0,7);c.fill();c.restore();c.beginPath();c.moveTo(w*(x+.1),h*.73);c.lineTo(w*(x+.1),h*(x<.5?.24:.17));c.stroke()}
    c.lineWidth=w*.13;c.lineCap='butt';c.beginPath();c.moveTo(w*.335,h*.26);c.lineTo(w*.825,h*.19);c.stroke()
  },128,128)
  mesh(g,new T.PlaneGeometry(.46,.46),new T.MeshBasicMaterial({map:noteMap,color:neon[j%3],transparent:true,depthWrite:false}),0,0,0)
}
// Лучи с потолка, лазеры за спиной и пятна на полу.
function club(g){
  const beams=[-5,-3,-1,1,3,5].map((x,j)=>{const pivot=group(g,x,7,-1.25);const m=light(pivot,neon[j%3],0,-3.7,0,1.5,8.6,.5);return {pivot,m}})
  const lasers=Array.from({length:10},(_,j)=>{const pivot=group(g,0,.4,-1.4);const m=box(pivot,new T.MeshBasicMaterial({color:neon[j%3],transparent:true,blending:T.AdditiveBlending,depthWrite:false}),0,4.5,0,.02,9,.02);return {pivot,m}})
  const spots=[-3.6,-1.2,1.2,3.6].map((x,j)=>light(g,neon[(j+1)%3],x,.03,.5,3.4,2.4,.6,true))
  Object.assign(g.userData,{beams,lasers,spots})
}

export function iraActs(thing,s){
  const calm=Pult.settings.calm,bottle=thing(corona),spray=thing(jet),stream=thing(g=>hose(g,[0xe88f0c,0xffc549])),pool=thing(puddle),rings=thing(smoke),cap=thing(g=>{tube(g,0xe9b93a,0,0,0,.085,.06,.1,14)}),device=thing(holder),butt=thing(stick)
  const box9=thing(tower),screen=thing(phone),lights=thing(club),waves=beats.slice(1,-1).map(()=>thing(wave)),notes=[0,1,2,3,4,5].map(j=>thing(g=>note(g,j))),press=thing(g=>hoop(g,lit(0xffffff),0,0,0,.2,.02)),sound=thing(g=>{g.userData.wave=volna(g,{colors:neon})})
  let spot=0,wet=0,glowing=0,beat=0,prize=null
  return {
    hide(){glowing=beat=0;prize=null},
    // Насколько на арене темно и как сильно сейчас бьёт бас: по ним живёт свет в scene.js.
    get club(){return glowing},get beat(){return beat},
    get prize(){return prize},
    mini(a,def,began,X,dist,aim,hand,other,show){
      // Под соперником натекла лужа с пеной. Остаётся, когда струя уже кончилась.
      const old=a-def.hits[0][0];if(old<0)wet=X(dist-.1)
      else if(old<1.7){pool.visible=true;pool.position.set(wet,.03,-.02);pool.scale.setScalar((.4+.85*smooth(old/.5))*(1-smooth((old-1.35)/.35))+.001)}
      if(a>=def.dur)return
      // На крупном плане трясёт двумя руками, пена копится, пробка вылетает. Потом горлышко смотрит на соперника, и струя бьёт в лицо.
      const [[hit]]=def.hits,{prep}=def,BIG=1.75,aimed=smooth((a-.07)/.13)*(1-smooth((a-def.dur+.2)/.16)),fizzy=smooth((show-.4)/.45),pop=show-prep+.12
      const grown=smooth((show-.12)/.12)*(1-smooth((a-def.dur+.12)/.12));bottle.visible=grown>.01;bottle.scale.setScalar(BIG*grown+.001)
      const tilt=-s*(.1+1.32*aimed+(aimed>.5&&a<hit+.3?.05*Math.sin(a*90):0));bottle.rotation.set(0,0,tilt)
      bottle.position.set(hand.x+s*(.02+.22*aimed),hand.y+.36*(1-aimed)+.02,hand.z+.12);if(show<prep)prize=bottle.position
      const along=.6*BIG*grown;NECK.set(bottle.position.x-Math.sin(tilt)*along,bottle.position.y+Math.cos(tilt)*along,bottle.position.z)
      // Пробка: вылетает вверх и крутится.
      if(pop<0){cap.visible=grown>.01;cap.position.copy(NECK);cap.rotation.set(0,0,tilt);cap.scale.setScalar(BIG*grown+.001)}
      else if(pop<.7){cap.visible=true;cap.position.set(NECK.x+s*1.5*pop,NECK.y+5*pop-6*pop*pop,NECK.z+.6*pop);cap.rotation.set(pop*13,0,pop*17);cap.scale.setScalar(BIG)}
      const from=.36,till=hit+.38;spray.visible=true
      // Соперник отшатнулся, а струя достаёт до лица.
      FACE.set(X(dist-.3+(a>hit?.22:0)),aim.head+.02,.36)
      const start=clamp((a-from)/.22),stop=smooth((a-till)/.12);stream.visible=start>.02&&stop<.98
      if(stream.visible)stream.userData.pour(NECK,FACE,.1,stop,start,u=>(.09+.1*u)*(1-.5*stop),a)
      const {items}=spray.userData
      for(let j=0;j<DROPS;j++){
        const n=chance[j],n2=chance[j+DROPS],spin=6.283*chance[j+DROPS*2];let k=0
        if(j<26){
          // Пена у горлышка: пока трясёт, лезет наружу и стекает.
          const w=spin,r=.06+.17*n;k=(.06+.09*n2)*fizzy*(1-smooth((a-.3)/.1));P.set(NECK.x+Math.cos(w)*r*fizzy,NECK.y-.02+(pop>0?.2*n:.0)-.34*n2*fizzy+.12*(1-n2),NECK.z+Math.sin(w)*r*fizzy)
        }else if(j<62){
          // Брызги вокруг струи.
          const u=((a-from)*3.4+n)%1;if(a>from&&u<start&&u>stop){const w=.1+.32*u*n2;P.lerpVectors(NECK,FACE,u);P.y+=.4*u*(1-u)+w*Math.sin(spin);P.z+=w*Math.cos(spin);k=.025+.05*n}
        }else{
          // Разбивается о лицо: капли разлетаются веером и падают.
          const age=(a-from-.22)-n*.42,old=age;if(old>0&&old<.34&&a-old<till+.1){const w=spin,v=1.6+2.2*n2;P.set(FACE.x-s*(.1+Math.abs(Math.cos(w))*v*old*.55),FACE.y+Math.sin(w)*v*old-5*old*old+.5*old,FACE.z+(.3+Math.cos(w*1.7))*v*old*.7);k=(.05+.06*n)*(1-old/.34)}
        }
        items.setMatrixAt(j,M.compose(P,Q,S.setScalar(k+1e-5)))
      }
      items.instanceMatrix.needsUpdate=true
    },
    mid(a,def,X,dist,aim,hand,other,first,pos,lips,show){
      const [[one],[two]]=def.hits,{prep}=def,BIG=2,grab=.58,spit=one-.19,free=two-.17,tip=.37*BIG
      const grown=smooth((show-.12)/.12);prize=device.position
      // Три кольца дыма летят от губ к лицу соперника и надеваются ему на голову.
      if(a>0&&a<1.05){rings.visible=true;rings.userData.blow(a,s,S.copy(lips).setX(lips.x+s*.12),P.set(X(dist-.12),aim.head+.02,.42))}
      // Затяжка: стик точно в губах, огонёк разгорается.
      const mouth=show<prep?smooth((show-.52)/.13)*(1-smooth((show-1.04)/.12)):smooth((a-.36)/.1)*(1-smooth((a-grab)/.06)),pull=smooth((show-.66)/.14)*(1-smooth((show-1.04)/.1))
      if(a>=two&&a<two+.6){
        // Отскочил ото лба и улетел вверх.
        const old=a-two;device.visible=true;device.scale.setScalar(BIG*1.45*(1-smooth((old-.4)/.2))+.001);device.position.set(X(dist-.2-1.5*old),aim.head+3.4*old-6.5*old*old,.5+old);device.rotation.set(old*4,0,s*old*15)
      }
      if(grown>.01&&a<two){
        const u=clamp((a-free)/(two-free));device.visible=true;device.scale.setScalar(BIG*grown*(1+.45*u));device.userData.heat(show<prep?pull:0)
        if(a<free){device.position.set(hand.x+s*.02,hand.y+.1,hand.z+.16);P.copy(lips).sub(device.position).normalize().lerp(S.set(s*.16,1,.06),1-mouth).normalize();device.quaternion.setFromUnitVectors(UP,P)}
        else{device.position.set(lerp(hand.x,X(dist-.2),u),lerp(hand.y,aim.head,u)+.45*Math.sin(pi*u),lerp(hand.z+.1,.45,u));device.rotation.set(0,0,-s*u*12.5)}
      }
      if(grown>.01&&a<one){
        butt.visible=true;butt.scale.setScalar(BIG*grown)
        if(show<prep||a<grab){butt.position.set(0,.33,0).multiplyScalar(BIG*grown).applyQuaternion(device.quaternion).add(device.position);butt.quaternion.copy(device.quaternion)}
        else{
          // Торчит из губ, потом летит кувырком и растёт: на соперника приходит крупным.
          const u=clamp((a-spit)/(one-spit)),wide=1+.16*Math.max(0,dist-2.6);butt.scale.setScalar(BIG*(1+(.7+.9*(wide-1))*Math.sin(pi*u*.7))*(1+(wide-1)*.6))
          butt.position.set(lerp(lips.x+s*.3,X(dist-.3),u),lerp(lips.y-.02,aim.head+.2,u)+.4*Math.sin(pi*u),lerp(lips.z+.14,.5,u));butt.rotation.set(0,0,s*(pi/2+.12)-s*u*9.4)
        }
      }
    },
    main(a,show,def,X,dist,first,pos,aim,hand,other){
      if(first)spot=pos
      const end=def.prep+def.dur,x=spot-s*.78,gone=smooth((show-end+.42)/.3)
      // Бас: каждый удар бочки толкает диффузоры и свет.
      let pulse=0;for(const at of beats)if(show>=at)pulse=Math.max(pulse,Math.exp(-(show-at)*8))
      beat=pulse;glowing=smooth((show-TAP+.02)/.1)*(1-smooth((show-end+.2)/.3))
      // Выезжает из пола, встряхивается и под конец уезжает обратно.
      const u=clamp((show-.4)/.3),up=1-(1-u)**3,shiver=u<1?.02*Math.sin(show*70):0
      box9.visible=show>.4&&show<end;box9.position.set(x+shiver,-TALL*HUGE*(1.04*(1-up)+1.1*gone),-.1);box9.rotation.y=s*FACING
      const hop=1+.035*pulse;box9.scale.set(1/hop**.5,hop,1/hop**.5).multiplyScalar(HUGE)
      const {rings,cones,strips,halo}=box9.userData,on=show>TAP?1:show>.5?.4:0 // до «играть» горит вполсилы
      // Перед долей диффузор втягивается, в долю бьёт наружу.
      let gasp=0;for(const at of beats)gasp=Math.max(gasp,smooth((show-at+.13)/.1)*Number(show<at))
      for(const {m,big} of cones){m.scale.set(1+.08*pulse,1+.08*pulse,1+(big?5:2)*pulse-.6*gasp);m.position.z=.012+(big?.07:.02)*pulse}
      rings.forEach((r,j)=>r.material.color.set(neon[(j+Math.floor(show*2.08))%3]).multiplyScalar(on*(.5+1.3*pulse)));strips.forEach((r,j)=>r.material.color.set(neon[(j+1+Math.floor(show*2.08))%3]).multiplyScalar(on*(.5+1.3*pulse)))
      halo.material.opacity=on*(.12+.75*pulse)
      // Телефон в дальней руке экраном к камере.
      screen.visible=show>.12&&show<end-.1;screen.scale.setScalar((1.6-.35*smooth((show-TAP-.2)/.25))*smooth((show-.12)/.1)*(1-smooth((show-end+.2)/.1))+.001)
      screen.position.set(other.x+s*.02,other.y+.3,other.z+.14);screen.rotation.set(-.12,s*.2,-s*.08);screen.userData.play(show>TAP)
      // Нажала: от кнопки расходится круг, из колонки летят нотки.
      const tapped=(show-TAP)/.24;press.visible=tapped>0&&tapped<1;if(press.visible){press.position.set(screen.position.x,screen.position.y-.26,screen.position.z+.08);press.scale.setScalar(.8+1.5*smooth(tapped))}
      if(!calm)notes.forEach((g,j)=>{
        const u=(show-beats[Math.floor(j/2)]-.03*(j%2))/.95;if(u<=0||u>=1)return
        const way=j%2?1:-1;g.visible=true;g.position.set(x+s*(way>0?.75:-.85)+s*way*(.35+.08*j)*u+.08*Math.sin(u*9+j),.9*HUGE+(1.5+.2*(j%3))*u,.75);g.rotation.z=.25*Math.sin(u*7+j);g.scale.setScalar((.8+.5*u)*smooth(u/.15)*(1-smooth((u-.7)/.3))+.001)
      })
      lights.visible=glowing>.01;lights.position.x=(spot+X(dist))/2
      const {beams,lasers,spots}=lights.userData,step=calm?0:beats.filter(at=>show>=at).length
      beams.forEach(({pivot,m},j)=>{pivot.rotation.z=(calm?.2:.42*Math.sin(show*2.1+j*1.7))*(j%2?1:-1);m.material.color.set(neon[(j+step)%3]);m.material.opacity=glowing*(calm?.2:.12+.2*pulse)})
      // Лазеры только на вступлении: когда пошли удары, главное в кадре волна, а не лучи.
      const intro=1-smooth((show-beats[1])/.25);lasers.forEach(({pivot,m},j)=>{pivot.position.x=x-lights.position.x;pivot.rotation.z=(j-4.5)*.3+(calm?0:.22*Math.sin(show*3.2+j));m.material.opacity=glowing*intro*(calm?.25:.25+.55*pulse)})
      spots.forEach((m,j)=>{m.material.color.set(neon[(j+step)%3]);m.material.opacity=glowing*(.25+.5*pulse)})
      // Живой звук: лента тянется из вуфера, с первым ударом дотягивается до соперника. travel равен доле, поэтому горб на ленте приходит вместе с дугами.
      if(first)sound.userData.wave.hide()
      const flow=smooth((show-TAP)/.12)*(1-smooth((show-beats.at(-1)-.12)/.3));P.set(x+s*Math.sin(FACING)*DEEP/2*HUGE,.58*HUGE,-.1+Math.cos(FACING)*DEEP/2*HUGE)
      if(flow>.01){const reach=lerp(.34,1,clamp((show-beats[1])/(beats[2]-beats[1])));sound.visible=true;FACE.set(X(dist+.2),aim.chest+.05,-.4);sound.userData.wave.show({t:show,beat:pulse,travel:.43*reach,power:flow,width:.95+.3*pulse,from:P,to:S.lerpVectors(P,FACE,reach),push:.8})}
      // Каждая доля выталкивает из вуфера волну, и к следующей доле она приходит к сопернику: толчок, полёт, удар. Последняя доля только добивает.
      waves.forEach((g,j)=>{
        const from=beats[j+1],k=(show-from)/(beats[j+2]-from);if(k<=0||k>1.35)return
        g.visible=true;FACE.set(X(dist-.15),aim.chest+.1,.5);g.userData.blow(P,FACE,k**.9,j/2,neon[j])
      })
    }
  }
}
