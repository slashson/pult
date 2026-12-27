// Всё для приёмов Альбины: баночки с химией, бельевая верёвка с трусиками, кусты и кабаны.
// Живёт в координатах арены, как и остальные вещи из stunts.js. s — куда смотрит боец: 1 вправо, −1 влево.
import {T,pi,clamp,smooth,group,box,ball,tube,hoop,lit,mesh,paint,sign,texture} from './model.js'
import {curve,dice} from './sculpt.js'
import {between,thrown,TRAY} from './hvat.js'
const lerp=T.MathUtils.lerp

// Много одинаковых шариков одной сеткой: капли за баночкой и пыль из-под копыт.
function swarm(root,n,material){
  const m=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),material,n),at=new T.Matrix4();m.frustumCulled=false;root.add(m)
  return {m,set(k,x,y,z,r){at.makeScale(r,r,r).setPosition(x,y,z);m.setMatrixAt(k,at);m.instanceMatrix.needsUpdate=true}}
}
const none=1e-5

/* ---------- баночки ---------- */
export const brews=[0x6dff2e,0xff3fae,0x2fd0ff,0xffa01c,0xa94dff,0xfff02e]
// Цвет n-й баночки броска, который начался в секунду at: каждый раз другая тройка, и цвета в ней не похожи.
const trios=[[0,1,2],[4,3,0],[2,5,1],[3,2,4],[1,0,5],[5,4,2],[0,3,4]]
export const brew=(at,n)=>brews[trios[Math.floor(at*1000)%trios.length][n]]
// Баночка: стекло, цветная жидкость и крышка.
export function jar(root,size=1){
  const g=group(root);g.scale.setScalar(size)
  const fill=new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.5,roughness:.25})
  tube(g,fill,0,-.02,0,.132,.26);tube(g,new T.MeshStandardMaterial({color:0xe8f6ff,roughness:.05,metalness:.1,transparent:true,opacity:.34,depthWrite:false}),0,.01,0,.145,.34)
  tube(g,0xeef3f8,0,.2,0,.115,.07);tube(g,0x23262e,0,.255,0,.125,.06)
  // Пузыри внутри: жидкость кипит. На поясе баночки мелкие, там их не видно.
  if(size>1)for(const [x,y,r] of [[-.05,.05,.026],[.045,.085,.02],[.01,.0,.016],[-.02,.11,.014]])ball(g,0xffffff,x,y,.118,r)
  box(g,0xfdfdfb,0,-.05,.13,.11,.09,.03,.006);mesh(g,new T.CircleGeometry(.036,3),lit(0xffb400),0,-.055,.148).rotation.z=pi/2
  return {g,tint(col){fill.color.set(col);fill.emissive.set(col)}}
}
// Лоток под три баночки: борта, лунки и предупреждение спереди. Держат за торцы.
function rack(g){
  const steel=paint(0xdfe7ee,.3,.35),rim=paint(0x2f9fe0,.45,.1)
  box(g,steel,0,0,0,1.44,.05,.44,.02);for(const z of [-.215,.215])box(g,rim,0,.07,z,1.44,.15,.03,.012);for(const x of [-.705,.705])box(g,rim,x,.05,0,.03,.3,.44,.012)
  for(const x of [-.45,0,.45])hoop(g,rim,x,.035,0,.19,.018).rotation.x=pi/2
  sign(g,'НЕ ПИТЬ!',0,.07,.233,.62,.125,'#15161a','#ffd23f')
}
// Кляксы на том, в кого попали. Лежат перед бойцом, как ценник: лицо закрывают только наполовину.
export function stains(root){
  const all=group(root),blot=texture((c,w,h)=>{
    const rand=dice(5);c.fillStyle='#fff';c.translate(w/2,h*.4)
    c.beginPath();for(let k=0;k<=26;k++){const a=k*2*pi/26,r=w*(k%2?.24:.3+.09*rand());c.lineTo(Math.cos(a)*r,Math.sin(a)*r)}c.fill()
    for(let k=0;k<7;k++){const x=(k-3)*w*.075,l=h*(.2+.26*rand());c.beginPath();c.roundRect(x-w*.028,0,w*.056,l,w*.028);c.fill()}
    for(let k=0;k<9;k++){const a=rand()*7,r=w*(.36+.08*rand());c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r*.9,w*(.018+.022*rand()),0,7);c.fill()}
  },256,256)
  const list=[[.12,.27,.54],[.2,-.72,.8],[.02,.12,.74]].map(([x,y,size])=>({x,y,size,m:mesh(all,new T.PlaneGeometry(1,1.1),new T.MeshBasicMaterial({map:blot,transparent:true,depthWrite:false}),0,0,0)}))
  all.visible=false
  return {root:all,update(head,dyed,t,s){
    all.visible=!!dyed&&dyed.some(d=>t-d.at<1.5)
    if(!all.visible)return
    list.forEach(({x,y,size,m},n)=>{
      const d=dyed.find(d=>d.n===n),a=d?t-d.at:9;m.visible=a>=0&&a<1.5
      if(!m.visible)return
      m.material.color.set(d.col);m.material.opacity=.92*(1-smooth((a-1.05)/.45))
      m.position.set(head.x+s*x,head.y+y-.12*a,head.z+.72+.02*n);m.scale.set(size*(1+.5*Math.exp(-a*16)),size*(1+.25*a),1)
    })
  }}
}

/* ---------- трусики ---------- */
const looks=[
  (c,w,h)=>{c.fillStyle='#fff1f5';c.fillRect(0,0,w,h);c.fillStyle='#f0325a';for(let j=0;j<24;j++){const x=(j%6+.5+(j>>2)%2*.0+(Math.floor(j/6)%2)*.5)*w/6.2,y=70+Math.floor(j/6)*82,r=17;c.beginPath();c.moveTo(x,y+r*1.5);c.bezierCurveTo(x-r*2.4,y-r*.2,x-r*.9,y-r*1.7,x,y-r*.5);c.bezierCurveTo(x+r*.9,y-r*1.7,x+r*2.4,y-r*.2,x,y+r*1.5);c.fill()}return '#f0325a'},
  (c,w,h)=>{c.fillStyle='#28b7c9';c.fillRect(0,0,w,h);c.fillStyle='#fff';for(let j=0;j<40;j++){c.beginPath();c.arc((j%8+.3+(Math.floor(j/8)%2)*.5)*w/8,60+Math.floor(j/8)*66,15,0,7);c.fill()}return '#fff'},
  (c,w,h)=>{c.fillStyle='#ffcc00';c.fillRect(0,0,w,h);c.fillStyle='#d40511';c.font='italic 900 150px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('DHL',w/2,h*.44);return '#d40511'}
]
const cloths=[]
const cloth=n=>cloths[n]??=new T.MeshStandardMaterial({roughness:.8,side:T.DoubleSide,alphaTest:.5,map:texture((c,w,h)=>{
  c.save();c.beginPath();c.moveTo(44,14);c.lineTo(w-44,14);c.quadraticCurveTo(w-10,90,w-8,170);c.bezierCurveTo(w*.76,190,w*.66,270,w*.62,h-14);c.lineTo(w*.38,h-14);c.bezierCurveTo(w*.34,270,w*.24,190,8,170);c.quadraticCurveTo(10,90,44,14);c.closePath();c.clip()
  const trim=looks[n](c,w,h);c.fillStyle=trim;c.fillRect(0,0,w,44);c.fillStyle='#0002';for(let j=0;j<w;j+=12)c.fillRect(j,14,4,30)
  c.strokeStyle=trim;c.lineWidth=26;c.beginPath();c.moveTo(w-8,170);c.bezierCurveTo(w*.76,190,w*.66,270,w*.62,h-14);c.moveTo(w*.38,h-14);c.bezierCurveTo(w*.34,270,w*.24,190,8,170);c.stroke();c.restore()
},512,400)})
function briefs(g,n){
  const geo=new T.PlaneGeometry(1.12,.875,14,8),{position}=geo.attributes
  for(let j=0;j<position.count;j++){const x=position.getX(j),y=position.getY(j);position.setZ(j,.1*Math.cos(x*2.6)+.035*Math.sin(x*9+y*5))}
  geo.computeVertexNormals();return mesh(g,geo,cloth(n),0,0,0)
}
// Последние трусики накрывают голову: резинка на глазах, дырки для ног торчат вверх.
export function hat(root){
  const g=group(root),geo=new T.SphereGeometry(1,72,18,0,2*pi,0,pi*.56),{position:p}=geo.attributes;g.visible=false
  // Ткань, а не каска: складки по бокам, резинка собрана волной и поджата.
  for(let j=0;j<p.count;j++){const x=p.getX(j),y=p.getY(j),z=p.getZ(j),a=Math.atan2(z,x),low=smooth((.35-y)/.45),k=1+.022*Math.sin(a*9+y*4)*(1-low)+low*(.026*Math.sin(a*26)-.03);p.setXYZ(j,x*k,y-.05*Math.cos(a*2)*(1-Math.abs(y))-.03*low,z*k)}
  geo.computeVertexNormals()
  mesh(g,geo,new T.MeshStandardMaterial({roughness:.8,alphaTest:.5,map:texture((c,w,h)=>{
    c.fillStyle='#ffcc00';c.fillRect(0,0,w,h);c.fillStyle='#d40511';c.fillRect(0,h-64,w,64)
    c.font='italic 900 104px Arial';c.textAlign='center';c.textBaseline='middle';for(const x of [.25,.75])c.fillText('DHL',w*x,h*.71)
    c.fillStyle='#0003';for(let j=0;j<w;j+=16)c.fillRect(j,h-54,5,44);c.fillStyle='#000'
    // По бокам дырки для ног.
    for(const x of [0,.5,1]){c.lineWidth=34;c.strokeStyle='#d40511';c.beginPath();c.ellipse(w*x,h*.27,136,158,0,0,7);c.stroke();c.globalCompositeOperation='destination-out';c.fill();c.globalCompositeOperation='source-over'}
  },1024,512)}),0,0,0).scale.set(.67,.7,.69)
  return g
}
const pegs=[-1.62,-.84,.74],LINE=3.02

/* ---------- кусты ---------- */
// Складываем много мелких деталей в одну сетку с цветом в вершинах: иначе одиннадцать кабанов стоили бы сотни вызовов.
const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.02,side:T.DoubleSide})
function fuse(root,draw,extra){
  const kit=group(root),pos=[],nor=[],col=[];draw(kit);kit.updateMatrixWorld(true)
  const inv=root.matrixWorld.clone().invert(),M=new T.Matrix4(),N=new T.Matrix3(),p=new T.Vector3(),n=new T.Vector3()
  kit.traverse(o=>{
    if(!o.isMesh)return
    M.multiplyMatrices(inv,o.matrixWorld);N.getNormalMatrix(M)
    const {position,normal}=o.geometry.attributes,{index}=o.geometry,{color}=o.material
    for(let j=0;j<(index?.count??position.count);j++){
      const k=index?index.getX(j):j;p.fromBufferAttribute(position,k).applyMatrix4(M);n.fromBufferAttribute(normal,k).applyMatrix3(N).normalize()
      pos.push(p.x,p.y,p.z);nor.push(n.x,n.y,n.z);col.push(color.r,color.g,color.b)
    }
  })
  extra?.(pos,nor,col);kit.removeFromParent()
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('normal',new T.Float32BufferAttribute(nor,3));geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  return geo
}
export const leaves=[0x2f7d32,0x4da343,0x1f5f2a,0x79bd4f]
function thicket(g,lumps,seed){
  const rand=dice(seed),shades=leaves.map(x=>new T.Color(x)),v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3()
  g.updateMatrixWorld(true)
  return mesh(g,fuse(g,k=>{for(const [x,y,z,w,h,d] of lumps)ball(k,0x24602b,x,y,z,w,h,d)},(pos,nor,col)=>{
    for(const [x,y,z,w,h,d] of lumps)for(let j=0;j<150;j++){
      // Листок: ромб, повёрнут наружу от своего куста.
      v.set(rand()*2-1,rand()*1.7-.7,rand()*2-1).normalize();const px=x+v.x*w*1.02,py=y+v.y*h*1.02,pz=z+v.z*d*1.02;if(py<.02)continue
      a.set(rand()-.5,rand()-.5,rand()-.5).cross(v).normalize().multiplyScalar(.1+.07*rand());b.crossVectors(v,a).normalize().multiplyScalar(.055+.03*rand())
      const lift=.03+.09*rand(),tip=[px+a.x+v.x*lift*1.6,py+a.y+v.y*lift*1.6,pz+a.z+v.z*lift*1.6],root=[px-a.x,py-a.y,pz-a.z],l=[px+b.x+v.x*lift,py+b.y+v.y*lift,pz+b.z+v.z*lift],r=[px-b.x+v.x*lift,py-b.y+v.y*lift,pz-b.z+v.z*lift]
      const c=shades[Math.floor(rand()*4)]
      for(const q of [root,l,tip,root,tip,r]){pos.push(...q);nor.push(v.x,v.y*.8+.3,v.z);col.push(c.r,c.g,c.b)}
    }
  }),coat,0,0,0)
}

/* ---------- кабаны ---------- */
// Нос смотрит в +X. Туловище одной сеткой, две пары ног отдельно: ими он скачет.
const parts={}
const hide=piglet=>piglet?{fur:0xb87a42,dark:0x6d4524,pale:0xe6bd84}:{fur:0x7a5236,dark:0x38241a,pale:0xa17a58}
// Голова клином, пятачок, клыки, злые глаза. Крупная: по ней кабана и узнают.
function face(k,piglet){
  const {fur,dark,pale}=hide(piglet)
  ball(k,fur,.78,.86,0,.38,.35,.31).rotation.z=-.25;tube(k,pale,1.08,.74,0,.15,.42,.24).rotation.z=-pi/2-.22
  tube(k,0xf09a92,1.3,.69,0,.165,.08,.17).rotation.z=-pi/2-.22;for(const z of [-1,1])ball(k,0x3a1a1a,1.345,.685,z*.065,.018,.04,.03)
  if(!piglet)for(const z of [-1,1]){const t=mesh(k,new T.ConeGeometry(.058,.4,8),0xfff6e2,1.12,.84,z*.24);t.rotation.set(z*.45,0,-.35)}
  for(const z of [-1,1]){
    ball(k,0xffffff,.95,1.01,z*.2,.09,.1,.075);ball(k,0x140d0a,1.022,1.0,z*.232,.042,.05,.04)
    const brow=box(k,dark,.98,1.12,z*.2,.24,.06,.13);brow.rotation.z=-.5
    const ear=mesh(k,new T.ConeGeometry(.14,.34,4),dark,.62,1.24,z*.23);ear.rotation.set(z*.45,0,.35)
  }
}
// Шерсть: короткие клочья, прижатые к хвосту.
const shag=(fur,dark)=>(pos,nor,col)=>{
  const rand=dice(17),tones=[fur,dark,fur,0x9a6d49].map(x=>new T.Color(x)),n=pos.length/9
  for(let j=0;j<420;j++){
    const k=Math.floor(rand()*n)*9,x=pos[k],y=pos[k+1],z=pos[k+2];if(x>.62||y<.62||Math.abs(z)<.05&&y>1.2)continue
    const nx=nor[k],ny=nor[k+1],nz=nor[k+2],c=tones[Math.floor(rand()*4)],w=.025+.02*rand(),l=.13+.1*rand()
    for(const q of [[x,y,z-w],[x,y,z+w],[x-l,y+ny*.07-.02,z+nz*.07]]){pos.push(...q);nor.push(nx,ny,nz);col.push(c.r,c.g,c.b)}
  }
}
function boar(g,piglet){
  const {fur,dark,pale}=hide(piglet)
  const set=parts[piglet]??=(()=>{
    const tmp=new T.Group();tmp.updateMatrixWorld(true)
    return {
      body:fuse(tmp,k=>{
        ball(k,fur,-.12,.78,0,.74,.4,.36);ball(k,fur,.3,.86,0,.5,.47,.4);ball(k,pale,-.05,.6,0,.62,.25,.3)
        face(k,piglet)
        if(piglet)for(const z of [-1,1])for(let j=0;j<3;j++)ball(k,0xf3d9a8,-.08,.72+j*.13,z*(.35-.05*j),.56,.028,.03)
        // Щетина вдоль хребта.
        else for(let j=0;j<13;j++){const u=j/12,c=mesh(k,new T.ConeGeometry(.075,.3-.12*u,5),dark,.72-1.4*u,1.27-.17*u-.1*Math.sin(u*pi)*0,(j%2-.5)*.07);c.rotation.z=.5+.3*u}
        const tail=tube(k,dark,-.9,.86,0,.025,.34);tail.rotation.z=.9;ball(k,dark,-1.03,.97,0,.06)
      },piglet?null:shag(fur,dark)),
      legs:fuse(tmp,k=>{for(const z of [-1,1]){tube(k,dark,z*.05,-.2,z*.2,.1,.36,.065);tube(k,0x120c0a,z*.05,-.42,z*.2,.075,.09,.085)}})
    }
  })()
  mesh(g,set.body,coat,0,0,0)
  const front=group(g,.42,.5,0),rear=group(g,-.5,.5,0);mesh(front,set.legs,coat,0,0,0);mesh(rear,set.legs,coat,0,0,0)
  return k=>{front.rotation.z=.85*Math.sin(k);rear.rotation.z=-.85*Math.sin(k+.6)}
}
// Одиннадцать, как в истории. Первые три сносят соперника, остальные бегут мимо. t — когда выскочил, z — по какой дорожке.
const herd=[
  {hit:0,t:.02,z:.12,k:1.08},{hit:1,t:.16,z:-.3,k:1.16},{hit:2,t:.3,z:.2,k:1.3},
  {t:.1,z:-1.15,k:1,v:10},{t:.24,z:1.05,k:.55,v:9,piglet:true},{t:.36,z:-1.35,k:1.12,v:11},{t:.5,z:.95,k:.5,v:8.4,piglet:true},
  {t:.56,z:-.7,k:1.05,v:11},{t:.66,z:-1.3,k:.95,v:10},{t:.76,z:1.15,k:.55,v:9,piglet:true},{t:.88,z:.1,k:.5,v:8,piglet:true}
]

// Кто-то смотрит из кустов: пары глаз и любопытная морда.
const peeks=[[-1.02,.98,.42,0],[-.42,.86,.56,.1],[.44,.72,.56,.2],[1.12,.72,.36,.06],[.02,.42,.58,.27]]
function watcher(g){
  for(const s of [-1,1]){ball(g,lit(0xffe45c),s*.105,0,0,.082,.098,.05);ball(g,0x140d0a,s*.095,-.01,.045,.034,.05,.02);const b=box(g,0x1b2a14,s*.11,.1,.03,.2,.055,.06);b.rotation.z=s*.42}
}

/* ---------- всё вместе ---------- */
export function albinaActs(thing,s){
  const jars=[0,1,2].map(()=>{let j;const g=thing(g=>{j=jar(g,1.25)});return {g,tint:j.tint,flight:thrown(),from:new T.Vector3()}})
  const tray=thing(rack),fell=new T.Vector3(),spun=new T.Quaternion(),AHEAD=new T.Vector3(0,0,1),turn=new T.Quaternion()
  const pants=looks.map((_,n)=>thing(g=>briefs(g,n)))
  const line=thing(g=>{
    for(const x of [-2.15,1.3]){tube(g,0x8a5a34,x,1.6,0,.065,3.2);box(g,0x8a5a34,x,3.06,0,.09,.09,.5,.02);tube(g,0x5d3c22,x,.06,0,.2,.12,.24)}
    curve(g,0xf4efe4,[[-2.15,3.1,0],[-1.2,LINE,0],[-.4,LINE-.03,0],[.5,LINE,0],[1.3,3.1,0]],.022)
    for(const x of pegs)for(const d of [-.36,.36])box(g,0xffb03b,x+d,LINE+.03,.02,.05,.15,.07,.01)
  })
  const back=thing(g=>thicket(g,[[-.95,.6,-.1,.66,.95,.5],[.05,.8,-.25,.86,1.1,.5],[1.0,.56,-.1,.64,.9,.5]],31))
  const front=thing(g=>{
    thicket(g,[[-1.12,.5,-.12,.58,.84,.45],[-.46,.72,.1,.62,.92,.42],[.36,.68,.12,.66,.92,.42],[1.1,.46,-.12,.56,.8,.45]],77)
    // Рулон бумаги на ветке: сразу ясно, зачем она туда села.
    curve(g,0x6b4a2c,[[-.86,1.2,.2],[-1,1.44,.5],[-1,1.46,.95]],.032)
    const roll=group(g,-1,1.42,.72);for(const [r,w,col] of [[.23,.3,0xffffff],[.17,.31,0xe9edf2],[.15,.32,0xffffff],[.075,.33,0x8a6a48],[.05,.34,0x3a2a1c]])tube(roll,col,0,0,0,r,w).rotation.x=pi/2
    curve(roll,0xffffff,[[.225,0,0],[.235,-.2,0],[.2,-.42,0],[.27,-.62,0]],.012).scale.z=12
    for(const y of [-.22,-.44])box(roll,0xc9d0da,.23,y,0,.03,.012,.29)
  })
  const eyes=peeks.map(()=>thing(watcher)),scout=thing(g=>{const tmp=new T.Group();tmp.updateMatrixWorld(true);mesh(g,fuse(tmp,k=>{ball(k,hide(false).fur,.42,.84,0,.42,.4,.36);face(k,false)}),coat,0,0,0)})
  // Капли за каждой баночкой её цвета и пыль из-под копыт.
  const drips=jars.map(()=>{let d;const g=thing(g=>{d=swarm(g,9,new T.MeshStandardMaterial({color:0xffffff,emissive:0xffffff,emissiveIntensity:.5,roughness:.3}))});return {g,...d}})
  let dust;const cloud=thing(g=>{dust=swarm(g,herd.length*4,new T.MeshStandardMaterial({color:0xd9c3a3,roughness:1,transparent:true,opacity:.42,depthWrite:false}))})
  const boars=herd.map(b=>{let run;const g=thing(g=>{run=boar(g,!!b.piglet)});return {...b,g,run}})
  let spot=0,lead=null
  const P=new T.Vector3(),P2=new T.Vector3(),BIG=1.15,cuts=pants.map(thrown),P3=new T.Vector3(),Q1=new T.Quaternion(),E=new T.Euler()
  const act={
    get rushing(){return lead!==null},get lead(){return lead},
    prize:null,
    hide(){lead=null;act.prize=null},
    // a — секунда приёма, first — только начался: запоминаем место. hand и other — кулаки, dist — до соперника.
    mini(a,def,began,X,dist,aim,hand,other,show,grip,first){
      const free=[.26,.42,.58],{prep}=def,k=smooth((show-.1)/.14)
      if(first)for(const j of jars)j.flight.forget()
      // На крупном плане баночки стоят в лотке и кипят. Потом лоток летит вниз, а сами они подпрыгивают: первую взяла, остальные ловит и кидает.
      if(show<TRAY){
        tray.visible=k>.01;tray.scale.setScalar(k+.001);between(grip,tray,{lift:[.06*Math.sin(show*19),1,.1]});act.prize=tray.position
        fell.copy(tray.position);spun.copy(tray.quaternion)
      }else{
        const old=show-TRAY;tray.visible=old<.42
        if(tray.visible){tray.position.set(fell.x+s*.5*old,Math.max(.05,fell.y+.4*old-13*old*old),fell.z+.5*old);tray.quaternion.setFromAxisAngle(AHEAD,-s*3.4*old).multiply(spun);tray.scale.setScalar(1-smooth((old-.3)/.12)+.001)}
      }
      jars.forEach(({g,tint,flight,from},n)=>{
        const hit=def.hits[n][0];tint(brew(began,n));if(a>=hit)return
        g.visible=k>.01
        const slot=()=>{g.position.set((n-1)*.45,.3+.05*Math.abs(Math.sin(show*13+n*2)),0).applyQuaternion(tray.quaternion).add(tray.position);g.quaternion.copy(tray.quaternion);g.scale.setScalar(BIG*k+.001)}
        if(show<TRAY){slot();from.copy(g.position);return}
        const wake=drips[n],u=clamp((a-free[n])/(hit-free[n])),caught=[TRAY+.08,prep+.32,prep+.47][n],v=clamp((show-TRAY)/(caught-TRAY)),end=P.set(X(dist-.25),[aim.head+.1,aim.chest,aim.head][n],.3)
        g.scale.setScalar(lerp(BIG,1.45,smooth(u*3)))
        flight.go(g,()=>grip[n===1?'L':'R'].put(g,-.02),u,end,.55,-s*u*9)
        // Ещё в воздухе: от лотка вверх и точно в руку, на лету переворачивается.
        if(v<1){g.position.lerpVectors(from,g.position,v);g.position.y+=[.1,.8,1.25][n]*4*v*(1-v);g.position.z+=[0,.3,.7][n]*4*v*(1-v);if(n)g.quaternion.premultiply(turn.setFromAxisAngle(AHEAD,-s*2*pi*(1-v)))}
        wake.g.visible=u>.04;if(wake.g.visible){wake.m.material.color.set(brew(began,n));wake.m.material.emissive.set(brew(began,n));for(let j=0;j<9;j++){const q=u-.055*(j+1);if(q<0)wake.set(j,0,0,0,none);else{P2.lerpVectors(flight.p,end,q);P2.y+=.55*Math.sin(pi*q);wake.set(j,P2.x+.05*Math.sin(j*5),P2.y+.06*Math.cos(j*3)-.012*j*j*.4,P2.z,.105*(1-j/10))}}}
      })
    },
    mid(a,def,X,dist,aim,hand,other,first,pos,lips,show,grip){
      if(first){spot=pos;for(const c of cuts)c.forget()}
      const up=smooth(a/.13)*(1-smooth((a-def.dur+.3)/.22))
      line.visible=up>.01;line.position.set(spot,(up-1)*3.4,-.85);line.scale.x=s
      const take=[.2,.44,.68],free=[.33,.56,.82]
      pants.forEach((g,n)=>{
        const hit=def.hits[n][0],hx=spot+s*pegs[n],hy=LINE-.42+(up-1)*3.4,by=grip[n===1?'L':'R']
        // Висят из кулака за середину резинки.
        const hang=tilt=>{by.at(P);g.rotation.set(0,-s*.7,tilt);g.position.copy(P).sub(P2.set(0,.41*g.scale.y,0).applyQuaternion(g.quaternion))}
        g.scale.setScalar(1)
        if(!n&&show<def.prep){
          // Крупный план: сняла первые, растянула перед собой за резинку, она щёлкает.
          // Углы резинки точно в кулаках, сама она тянется между ними.
          const got=smooth((show-.26)/.16),loose=smooth((show-def.prep+.14)/.14);grip.R.at(P);grip.L.at(P2);if(P2.x>P.x)P.copy(P2).sub(grip.R.at(P2)).add(P2),grip.R.at(P2)
          const dx=P.x-P2.x,dy=P.y-P2.y,dz=P.z-P2.z,far=Math.hypot(dx,dy,dz);g.visible=up>.01;g.scale.set(lerp(far/.98,1.1,loose),1.25,1)
          E.set(0,-Math.atan2(dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),'YZX');g.quaternion.setFromEuler(E);g.position.lerpVectors(P2,P,.5).sub(P.set(0,.41*g.scale.y,0).applyQuaternion(g.quaternion))
          if(loose>0){Q1.copy(g.quaternion);P3.copy(g.position);hang(0);g.position.lerpVectors(P3,g.position,loose);g.quaternion.slerpQuaternions(Q1,g.quaternion,loose)}
          if(got<1){g.position.lerpVectors(P3.set(hx,hy,-.83),g.position,got);g.scale.set(lerp(1,g.scale.x,got),lerp(1,1.25,got),1);g.quaternion.slerpQuaternions(Q1.identity(),g.quaternion,got)}
          if(got>.5)act.prize=g.position
          return
        }
        if(a<take[n]){g.visible=up>.01;g.position.set(hx,hy,-.83);g.rotation.set(.12*Math.sin(a*9+n),0,.05*Math.sin(a*7+n*2));return}
        const end=n===2?X(dist-.1):X(dist-.34),to=n===2?aim.head+.1:aim.chest+.1*n
        if(a<hit){
          const w=smooth((a-take[n])/(free[n]-take[n])*1.6),u=clamp((a-free[n])/(hit-free[n]))
          g.visible=true;g.scale.set(1.1,1.25,1);cuts[n].go(g,()=>hang(s*.5*w),u,P3.set(end,to,.45),.35,-s*u*(n===2?6.28:9.4))
          if(w<1)g.position.lerpVectors(P2.set(hx,hy,-.83),g.position,w)
          return
        }
        // Первые двое сползают на пол, последние остаются на голове: их рисует fighters.js.
        const old=a-hit;if(n===2||old>.7)return
        g.visible=true;g.position.set(end-s*.5*old,Math.max(.06,to-3.4*old*old),.5);g.rotation.set(-1.45*smooth(old/.6),0,s*(.5+old));g.scale.setScalar(1-smooth((old-.5)/.2)+.001)
      })
    },
    // clock — часы картинки: в паузе перед ударом они идут, хотя бой стоит. Сначала кусты, потом кабаны.
    main(a,clock,def,X,dist,first,pos){
      if(first)spot=pos
      const grow=smooth(clock/.2)*(1+.16*Math.exp(-clock*7)*Math.sin(clock*26))*(1-smooth((a-1.3)/.25)),shake=.05*Math.sin(clock*47)*clamp((a+.02)*30)*(1-smooth((a-.9)/.3))+.012*Math.sin(clock*19)
      for(const [g,z] of [[back,-.62],[front,.62]]){g.visible=grow>.01;g.position.set(spot,0,z);g.scale.set(s*Math.max(.01,grow),Math.max(.01,grow*(1+shake)),Math.max(.01,grow));g.rotation.z=shake*.5}
      // Она присела, а из кустов уже смотрят. Как только побежали, глаза гаснут.
      const {prep}=def,gone=1-smooth((clock-prep-.03)/.1)
      eyes.forEach((g,n)=>{
        const [x,y,z,wait]=peeks[n],k=smooth((clock-.56-wait)/.09)*gone,wink=(clock+n*.37)%.62<.05?.1:1
        g.visible=k>.02;g.position.set(spot+s*x,y,.62+z);g.rotation.y=s*x*.35;g.scale.set(1.25*k,Math.max(.01,1.25*k*wink),k)
      })
      const nose=smooth((clock-.62)/.16)*gone;scout.visible=nose>.02
      if(scout.visible){scout.scale.set(s*.92,.92,.92);scout.position.set(spot+s*.5,-.6+1.4*nose+.03*Math.sin(clock*22),.12);scout.rotation.set(0,-s*(.55+.2*Math.sin(clock*7)),s*.1)}
      cloud.visible=a>0&&a<2;if(cloud.visible)boars.forEach((b,n)=>{for(let j=0;j<4;j++)dust.set(n*4+j,0,0,0,none)})
      lead=null
      for(const b of boars){
        const age=a-b.t;if(age<0)continue
        const at=b.hit===undefined?0:def.hits[b.hit][0],far=dist-.5-(spot-pos)*s,v=b.v??Math.max(4,far/(at-b.t)),x=b.v||a<at?v*age:far+Math.max(10,v)*(a-at)
        if(x>15)continue
        const jump=Math.sin(pi*clamp(age/.24)),gait=a*(b.piglet?34:25)+b.t*20
        b.g.visible=true;b.g.position.set(spot+s*(.25+x),.75*jump+(b.piglet?.1:.13)*Math.abs(Math.sin(gait*.5)),lerp(0,b.z,smooth(age/.25)))
        b.g.scale.set(s*b.k,b.k,b.k).multiplyScalar(lerp(.55,1,smooth(age/.12)));b.g.rotation.z=s*(.35*Math.cos(pi*clamp(age/.24))*Number(age<.24)+.1*Math.sin(gait*.5));b.run(gait)
        // Клубы пыли остаются там, где он только что пробежал.
        const no=boars.indexOf(b),pace=b.v??v
        for(let j=0;j<4;j++){const old=((age*9+j*.25*4)%4)/9+.03,gx=b.g.position.x-s*(.7*b.k+pace*old*.45);if(age>.12&&(gx-spot)*s>.5)dust.set(no*4+j,gx,.1+.5*old,b.z,Math.max(none,b.k*(.2+.75*old)*(1-smooth((old-.26)/.2))))}
        if(b.hit===2||lead===null)lead=b.g.position.x
      }
    }
  }
  return act
}
