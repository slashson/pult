// Угол Irisweg и Obere Steigstraße в Хегнахе (Вайблинген) после полуночи. Улица расставлена по одному снимку и плану квартала,
// сам снимок в игру не входит, номера машин придуманы. Светят луна и два фонаря, соседи спят.
import {T,pi,clamp,smooth,group,add,box,ball,tube,link,paint,shadow,texture,light,batch,mesh} from './model.js'
import {car} from './cars.js'

const tone=(color,k)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k)})
const plaster=paint(0xb3a78b,.95,0),trim=paint(0xd9d8d0,.6,0),pane=paint(0x0c1220,.12,.55),shutter=paint(0x8f8d84,.8,0),tile=paint(0x35302f,.9,0),dark=paint(0x14161b,.7,.1)
const curb=paint(0x77746c,.9,0),pole=paint(0xa3a49c,.6,.2),earth=paint(0x1d1a14,1,0)
const HILL=-12,RISE=.045 // отсюда улица идёт в горку
const lift=z=>Math.max(0,HILL-z)*RISE
function seed(n){return ()=>(n=n*16807%2147483647)/2147483647}
const path=points=>new T.CatmullRomCurve3(points.map(([x,z])=>new T.Vector3(x,0,z)),false,'centripetal')

/* ---------- небо и луна ---------- */
// Туман до неба не достаёт: иначе луна пропала бы за домами.
const far=(map,extra)=>new T.MeshBasicMaterial({map,fog:false,transparent:true,depthWrite:false,...extra})
const halo=texture((c,w)=>{const g=c.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);for(const [k,v] of [[0,'#ffffff'],[.2,'#ffffff70'],[.5,'#ffffff1c'],[1,'#ffffff00']])g.addColorStop(k,v);c.fillStyle=g;c.fillRect(0,0,w,w)},256,256)
function shine(g,color,x,y,z,size,power){
  const s=add(g,new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity:power,transparent:true,depthWrite:false,fog:false,blending:T.AdditiveBlending})),x,y,z);s.scale.setScalar(size);return s
}
function heavens(g,dyn){
  const rnd=seed(11)
  const night=texture((c,w,h)=>{
    const s=c.createLinearGradient(0,0,0,h);for(const [k,v] of [[0,'#04060f'],[.45,'#0a1020'],[.72,'#182138'],[.85,'#26304a'],[1,'#26304a']])s.addColorStop(k,v)
    c.fillStyle=s;c.fillRect(0,0,w,h)
    for(let i=0;i<420;i++){const r=rnd();c.fillStyle='rgba('+(r>.8?'255,226,190':'214,228,255')+','+(.25+rnd()*.7)+')';c.beginPath();c.arc(rnd()*w,rnd()**1.4*h*.72,.5+r**6*1.7,0,7);c.fill()}
  },2048,1024)
  mesh(g,new T.PlaneGeometry(96,40),far(night,{transparent:false}),0,14,-54)
  const face=texture((c,w)=>{
    const r=w*.49,m=w/2;c.beginPath();c.arc(m,m,r,0,7);c.clip();c.fillStyle='#f6f1e2';c.fillRect(0,0,w,w)
    // Лунные моря слева и сверху, кратеры с лучами внизу.
    for(const [x,y,s] of [[.34,.3,.15],[.27,.47,.15],[.5,.24,.1],[.61,.35,.11],[.68,.49,.09],[.4,.6,.1],[.75,.3,.06],[.24,.62,.07]]){const q=c.createRadialGradient(x*w,y*w,0,x*w,y*w,s*w*1.25);q.addColorStop(0,'#a9a7a5dd');q.addColorStop(.6,'#aeaba699');q.addColorStop(1,'#aeaba600');c.fillStyle=q;c.fillRect(0,0,w,w)}
    for(let i=0;i<90;i++){const s=1+rnd()*5;c.fillStyle=rnd()>.5?'#ffffff50':'#8f8c8840';c.beginPath();c.arc(rnd()*w,rnd()*w,s,0,7);c.fill()}
    c.strokeStyle='#ffffff55';for(let i=0;i<13;i++){const a=i*.48;c.lineWidth=1+rnd()*2;c.beginPath();c.moveTo(w*.46,w*.83);c.lineTo(w*.46+Math.cos(a)*w*(.1+rnd()*.2),w*.83+Math.sin(a)*w*(.1+rnd()*.2));c.stroke()}
    const edge=c.createRadialGradient(m*.92,m*.92,r*.6,m,m,r);edge.addColorStop(0,'#40485a00');edge.addColorStop(1,'#40485a88');c.fillStyle=edge;c.fillRect(0,0,w,w)
  },512,512)
  const moon=[-8.8,9.7,-53]
  shine(g,0x8fa9e8,...moon,30,.34);shine(g,0xdde6ff,...moon,11,.5)
  const disc=mesh(g,new T.PlaneGeometry(4.6,4.6),far(face,{color:new T.Color(1.25,1.25,1.25)}),moon[0],moon[1],-52.8);disc.renderOrder=1
  const wisp=texture((c,w,h)=>{for(let i=0;i<46;i++){const x=w*(.16+rnd()*.68),y=h*(.36+rnd()*.28),r=h*(.1+rnd()*.22);c.save();c.translate(x,y);c.scale(2.6,1);const q=c.createRadialGradient(0,0,0,0,0,r);q.addColorStop(0,'#ffffff2c');q.addColorStop(1,'#ffffff00');c.fillStyle=q;c.fillRect(-r,-r,r*2,r*2);c.restore()}},512,128)
  const clouds=[[0,9.9,26,4.6,.5,.16],[-19,13.2,30,5,.34,.11],[17,7.6,28,4,.4,.13]].map(([x,y,w,h,k,v])=>{const m=mesh(dyn,new T.PlaneGeometry(w,h),far(wisp,{color:0x8c9cc4,opacity:k}),x,y,-52);m.renderOrder=2;return {m,x,v}})
  return t=>clouds.forEach(({m,x,v})=>{m.position.x=(x+t*v+36)%72-36})
}

/* ---------- земля ---------- */
let grain
function asphalt(color){
  if(!grain){grain=texture((c,s)=>{
    const rnd=seed(91);c.fillStyle='#6b6761';c.fillRect(0,0,s,s)
    for(let i=0;i<26000;i++){const v=rnd();c.fillStyle=v>.72?'#a39c9188':v>.36?'#3a383799':'#8a7f7466';c.fillRect(rnd()*s,rnd()*s,1+rnd()*3.4,1+rnd()*3.4)}
  },1024,1024);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(1/3.4,1/3.4);grain.anisotropy=8}
  return new T.MeshStandardMaterial({map:grain,color,roughness:.92,metalness:0})
}
function land(g,points,mat,y){
  const s=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z))),m=mesh(g,new T.ShapeGeometry(s),mat,0,y,0);m.rotation.x=-pi/2;m.receiveShadow=true;return m
}
const kerb=path([[34,-1.75],[14,-1.75],[7,-1.75],[3.2,-1.8],[.7,-2.15],[-.8,-3.1],[-1.45,-4.8],[-1.55,-7],[-1.55,-9.5],[-1.55,HILL]])
const bed=path([[34,-3.35],[14,-3.35],[8,-3.35],[5,-3.5],[3.2,-4],[2.35,-5],[2.2,-6.4]])
function ground(g){
  const road=asphalt(0xd2c4b2),walk=asphalt(0xf2e4ca),hill=group(g,0,0,HILL);hill.rotation.x=RISE
  land(g,[[-34,18],[34,18],[34,HILL],[-34,HILL]],road,0);land(hill,[[-34,0],[34,0],[34,-42],[-34,-42]],road,0)
  const edge=kerb.getPoints(70).map(p=>[p.x,p.z])
  land(g,[...edge,[3.6,HILL],[3.6,-6],[34,-6]],walk,.07);land(hill,[[-1.55,0],[3.6,0],[3.6,-42],[-1.55,-42]],walk,.07)
  // Гранитный бордюр из отдельных камней, на повороте они короче.
  const n=58,p=new T.Vector3(),q=new T.Vector3()
  for(let i=0;i<n;i++){kerb.getPointAt(i/n,p);kerb.getPointAt((i+1)/n,q);const m=box(g,curb,(p.x+q.x)/2,.045,(p.z+q.z)/2,p.distanceTo(q)-.02,.13,.19);m.rotation.y=-Math.atan2(q.z-p.z,q.x-p.x);m.receiveShadow=true}
  box(hill,curb,-1.55,.045,-21,.19,.13,42);box(hill,curb,-7.3,.045,-21,.19,.13,42);box(g,curb,-7.3,.045,-8.5,.19,.13,7.2)
  land(g,[[-34,-4.9],[-7.3,-4.9],[-7.3,HILL],[-34,HILL]],walk,.07);land(hill,[[-34,0],[-7.3,0],[-7.3,-42],[-34,-42]],earth,.09)
  box(g,curb,-20.7,.045,-4.9,26.9,.13,.19)
  // Решётка стока у бордюра, трещина, мох и заплатка: всё как на снимке.
  const grate=texture((c,w,h)=>{c.fillStyle='#4e4a43';c.fillRect(0,0,w,h);c.fillStyle='#0b0b0c';for(let i=0;i<11;i++)c.fillRect(14+i*21.5,14,12,h-28)},256,160)
  const lid=mesh(g,new T.PlaneGeometry(1.15,.7),new T.MeshStandardMaterial({map:grate,roughness:.6,metalness:.4}),-2.2,.012,-4.5);lid.rotation.x=-pi/2;lid.rotation.z=.12
  const marks=texture((c,w,h)=>{
    const rnd=seed(23);c.lineCap='round'
    const crack=(x,y,a,len)=>{c.beginPath();c.moveTo(x,y);for(let i=0;i<len;i++){a+=(rnd()-.5)*.7;x+=Math.cos(a)*13;y+=Math.sin(a)*13;c.lineTo(x,y)}c.stroke()}
    c.strokeStyle='#17151488';c.lineWidth=3;crack(620,20,.75,44);c.lineWidth=2;crack(800,190,1.6,14);crack(80,300,.3,30)
    for(let i=0;i<7;i++){c.fillStyle='#1c1a1a38';c.beginPath();c.ellipse(rnd()*w,rnd()*h,10+rnd()*24,8+rnd()*13,rnd()*3,0,7);c.fill()}
  },1024,512)
  const worn=mesh(g,new T.PlaneGeometry(14,7),new T.MeshStandardMaterial({map:marks,transparent:true,depthWrite:false,roughness:1}),0,.008,1.8);worn.rotation.x=-pi/2
}

/* ---------- зелень ---------- */
// Перо из острых долек: из него сложены можжевельник, туя и сосна.
const frond=(()=>{
  const s=new T.Shape(),half=[];for(let i=0;i<5;i++){const y=i*.2;half.push([.05,y],[.34-.05*i,y+.24])}
  s.moveTo(0,-.1);for(const [x,y] of half)s.lineTo(x,y);s.lineTo(0,1.25);for(const [x,y] of half.reverse())s.lineTo(-x,y);s.closePath();return new T.ShapeGeometry(s)
})()
// spots: [x, y, z, наклон наружу, поворот, размер, оттенок, насыщенность, светлота]
function fronds(g,spots){
  const m=add(g,new T.InstancedMesh(frond,new T.MeshStandardMaterial({roughness:.85,side:T.DoubleSide}),spots.length)),M=new T.Matrix4(),Q=new T.Quaternion(),E=new T.Euler(0,0,0,'YXZ'),P=new T.Vector3(),S=new T.Vector3(),C=new T.Color()
  spots.forEach(([x,y,z,tilt,turn,size,h,s,l],i)=>{m.setMatrixAt(i,M.compose(P.set(x,y,z),Q.setFromEuler(E.set(tilt,turn,0)),S.setScalar(size)));m.setColorAt(i,C.setHSL(h,s,l))})
  m.frustumCulled=false;return m
}
function cone(list,rnd,[x,y,z],r,h,n,size,[hue,sat,light],up=.9){
  for(let i=0;i<n;i++){const v=rnd()**1.25,a=rnd()*2*pi,q=r*(1-v)*(.65+.35*rnd());list.push([x+Math.sin(a)*q,y+v*h,z+Math.cos(a)*q,up+rnd()*.5-.2,a,size*(.7+rnd()*.6),hue+(rnd()-.5)*.03,sat,light*(.55+rnd()*.9)])}
}
function garden(g){
  const rnd=seed(67),list=[],stone=[0x6d5140,0x7c5f49,0x5f4a40,0x86705a,0x6a5a50].map(c=>paint(c,.95,0)),p=new T.Vector3(),q=new T.Vector3(),long=bed.getLength()
  // Подпорная стенка из песчаника: камни разной длины, верхний ряд неровный.
  for(let row=0;row<3;row++)for(let d=16;d<long-.1;){
    const w=.3+rnd()*.55,u=Math.min(.999,d/long),v=Math.min(1,(d+w)/long);bed.getPointAt(u,p);bed.getPointAt(v,q)
    const m=box(g,stone[Math.floor(rnd()*5)],(p.x+q.x)/2,.16+row*.165,(p.z+q.z)/2,p.distanceTo(q)-.015,.15+rnd()*.012,.26+rnd()*.08,.025);m.rotation.y=-Math.atan2(q.z-p.z,q.x-p.x)+(rnd()-.5)*.05;m.receiveShadow=true;d+=w
  }
  const soil=bed.getPoints(40).map(v=>[v.x,v.z]);land(g,[...soil,[3.4,-6.6],[3.4,-10.2],[34,-10.2]],earth,.5)
  // Можжевельник стелется через стенку, местами рыжий.
  for(let i=0;i<1500;i++){
    const x=2.6+rnd()*11,z=-3.45-rnd()*4.7;if(x<3.6&&z>-4.4)continue
    const hump=.55+.42*Math.sin(x*1.35+1)*Math.sin(z*1.1)+.3*smooth((-3.4-z)/2),dry=x<4.3&&rnd()>.45
    list.push([x,.42+hump*(.35+rnd()*.75),z,.75+rnd()*.7,(rnd()-.5)*3.6,.34+rnd()*.34,dry?.09:.25+rnd()*.07,dry?.36:.55,(dry?.24:.2)+rnd()*.2])
  }
  for(let i=0;i<13;i++)ball(g,paint(0x10190d,1,0),3.7+i*.8,.55,-5.4-rnd()*1.5,.95,.5,1.3)
  cone(list,rnd,[3.55,.5,-7.3],.95,2.75,430,.42,[.05,.55,.24]) // высохшая туя
  cone(list,rnd,[2.75,.1,-7],.42,.95,90,.3,[.2,.45,.14])
  // Сосна справа: ветки шарами.
  tube(g,paint(0x2c211a,1,0),9.3,1.9,-6.4,.1,3.8,.16)
  for(const [x,y,z,r] of [[9.2,3.9,-6.3,.8],[8.4,3.1,-6,.75],[10.1,3.2,-6.2,.85],[8.7,2.3,-5.8,.7],[9.8,2.1,-5.9,.8],[9.4,4.7,-6.6,.6]])for(let i=0;i<120;i++){const a=rnd()*7,b=Math.acos(rnd()*2-1);list.push([x+Math.sin(b)*Math.sin(a)*r*.7,y+Math.cos(b)*r*.5,z+Math.sin(b)*Math.cos(a)*r*.7,b,a,.3+rnd()*.16,.28,.4,.1+rnd()*.14])}
  // Живая изгородь вдоль улицы: слева и дальше за машиной.
  for(const [x0,z0,x1,z1,h,n] of [[-8.3,-6,-8.3,-12,1.2,380],[-8.4,-13,-8.4,-34,1.5,460],[.9,-20,.7,-31,1.8,300]])for(let i=0;i<n;i++){const u=rnd(),z=z0+(z1-z0)*u;list.push([x0+(x1-x0)*u+(rnd()-.3)*.8*Math.sign(-x0||1),lift(z)+rnd()*h,z+rnd()*.3,.4+rnd()*.7,rnd()*7,.45+rnd()*.35,.26+rnd()*.08,.34,.07+rnd()*.12])}
  for(const [x,z,h] of [[1.1,-19.5,3.6],[-10.6,-11.2,3.9],[.6,-28,4.4],[-9.8,-23,5]])cone(list,rnd,[x,lift(z),z],.75,h,230,.5,[.24,.28,.1],.5)
  for(const [x,z,s] of [[-8.5,-9,.62],[-8.6,-11,.62]])ball(g,earth,x,.45,z,s,.6,1.4)
  fronds(g,list)
  // Голый куст между домами.
  const twig=paint(0x4a4038,1,0);for(let i=0;i<26;i++){const a=rnd()*7,b=.25+rnd()*.6,l=1+rnd()*1.3,x=1.6,z=-17.2,y=lift(z)+.3,m=[x+Math.sin(a)*b*.5*l,y+l*.8,z+Math.cos(a)*b*.5*l];link(g,twig,[x,y,z],m,.022);for(let k=0;k<2;k++)link(g,twig,m,[m[0]+(rnd()-.5)*.9,m[1]+.3+rnd()*.7,m[2]+(rnd()-.5)*.6],.011)}
  // Несколько листьев на асфальте.
  const leaves=[];for(let i=0;i<46;i++){const u=rnd(),k=i%3;kerb.getPointAt(.35+u*.6,p);leaves.push(k?[p.x-.15-rnd()*.3,.014,p.z+.2+rnd()*.3,-pi/2,rnd()*7,.07+rnd()*.05,.08+rnd()*.06,.6,.24]:[(rnd()-.5)*12,.014,rnd()*5-1.4,-pi/2,rnd()*7,.07+rnd()*.05,.07+rnd()*.12,.6,.26])}
  fronds(g,leaves)
}

/* ---------- дома ---------- */
// Окно смотрит на +z. rolled: опущенные рольставни.
function glazing(g,x,y,z,w,h,parts=1,rolled=0){
  box(g,trim,x,y,z,w+.18,h+.18,.1);box(g,trim,x,y-h/2-.12,z+.07,w+.3,.05,.2)
  const each=w/parts
  for(let i=0;i<parts;i++)box(g,pane,x+(i-(parts-1)/2)*each,y,z+.04,each-.1,h-.06,.06)
  if(rolled){const d=h*rolled,n=Math.round(d/.13);for(let i=0;i<n;i++)box(g,shutter,x,y+h/2-(i+.5)*d/n,z+.08,w-.04,d/n-.022,.04)}
}
function gable(g,mat,w,d,y,rise,over=.35){
  // Двускатная крыша: щипец смотрит на ±x, скаты на ±z.
  const s=new T.Shape([[-d/2,0],[d/2,0],[0,rise]].map(p=>new T.Vector2(...p))),geo=new T.ExtrudeGeometry(s,{depth:w,bevelEnabled:false}),m=mesh(g,geo,mat,-w/2,y,0);m.rotation.y=pi/2
  const len=Math.hypot(d/2,rise)+over,a=Math.atan2(rise,d/2)
  for(const k of [-1,1]){const r=box(g,tile,0,y+rise/2-over*.25*Math.sin(a),k*(d/4+over*.4*Math.cos(a)),w+over*2,.14,len);r.rotation.x=k*a}
}
function corner(g){
  // Бежевый дом на углу. Стена x = 3,4 смотрит на улицу, z = −10 на перекрёсток.
  const h=group(g,8.4,0,-15.5);box(h,plaster,0,3.1,0,10,6.2,11);gable(h,plaster,10,11,6.2,3.4)
  box(h,dark,0,.35,0,10.04,.7,11.04)
  const face=group(g,0,0,-10)
  glazing(face,5.1,2.2,.02,1.75,1.5,2,1);glazing(face,8.7,2.2,.02,1.7,1.5,2,.62);glazing(face,11.6,2.2,.02,1.2,1.5,1,1)
  glazing(face,8.1,4.75,.02,1.7,1.35,2);glazing(face,11.2,4.75,.02,1.6,1.35,2,.3)
  tube(face,trim,6.75,3.1,.09,.055,6.1)
  // Угловой эркер на втором этаже.
  box(g,plaster,4.35,4.86,-10.1,2.5,2.7,1.9);box(g,trim,4.35,3.5,-10.1,2.56,.07,1.96)
  glazing(g,4.45,4.85,-9.13,1.7,1.5,1)
  const side=group(g,3.4,0,-15.5);side.rotation.y=-pi/2 // местная x идёт к зрителю
  const bay=group(g,3.1,0,-10.1);bay.rotation.y=-pi/2;glazing(bay,0,4.85,.02,1.2,1.5,1)
  glazing(side,2.35,4.85,.02,2.7,1.25,3);glazing(side,2.3,2,.02,2,1.4,2,1);tube(side,trim,4.15,3.1,.09,.055,6.1)
  // Солнечные панели наклонно под окном.
  const cell=texture((c,w,H)=>{c.fillStyle='#0d1526';c.fillRect(0,0,w,H);c.strokeStyle='#5d6c86';c.lineWidth=2;for(let i=0;i<=4;i++){c.beginPath();c.moveTo(i*w/4,0);c.lineTo(i*w/4,H);c.stroke()}for(let i=0;i<=6;i++){c.beginPath();c.moveTo(0,i*H/6);c.lineTo(w,i*H/6);c.stroke()}c.lineWidth=9;c.strokeStyle='#8d949e';c.strokeRect(0,0,w,H)},128,192)
  const glass=new T.MeshStandardMaterial({map:cell,roughness:.2,metalness:.5});for(let i=0;i<4;i++){const m=box(side,glass,.95+i*.92,3.5,.42,.88,1.25,.05);m.rotation.x=-.5}
  // Балкон из тёмных и белых досок, полосатый навес, под ним закрытый зонт.
  box(side,dark,-2.9,3.05,.8,4,.14,1.6);for(let i=0;i<26;i++)box(side,i%2?trim:dark,-4.8+i*.155,3.6,1.58,.1,1.05,.05);for(let i=0;i<10;i++)box(side,i%2?trim:dark,-.93,3.6,.1+i*.155,.05,1.05,.1)
  box(side,paint(0x4a4038,.9,0),-2.9,5.15,.02,3.3,2,.04);const awn=box(side,trim,-2.9,5.7,.8,3.9,.07,1.7);awn.rotation.x=.22;for(const x of [-4.8,-1])tube(side,dark,x,2.9,1.5,.05,5.6)
  tube(g,paint(0x5b7a3c,.8,0),2.35,2.1,-13.6,.02,1.5,.2,10);tube(g,trim,2.35,.8,-13.6,.03,1.5)
}
function row(g){
  // Соседние дома вдоль улицы: щипцом к дороге, дальше темнее.
  const shades=[0x8e8676,0x6e6a66,0x7d7263,0x5f6068].map(c=>paint(c,.95,0))
  for(const [i,[x,z,w,d,h]] of [[7.2,-27,8,8,4.6],[7,-38,8,9,5.2],[-14.2,-15.5,8,8,4.8],[-14,-27,8,9,4.4],[-14.4,-39,8,9,5.4],[-22,-12,7,8,4.6],[19.5,-16,8,10,5],[-3,-51,12,7,3.4]].entries()){
    const y=lift(z),h2=group(g,x,y,z),wall=shades[i%4];box(h2,wall,0,h/2,0,w,h,d);gable(h2,wall,w,d,h,2.9)
    for(const fy of [1.5,h-1.1])for(const fx of [-.3,.02,.3])if(fy<h-.6)glazing(h2,fx*w,fy,d/2+.02,1.1,1.15,2,(i+fx*10)%2>1?1:0)
    const flank=group(h2,-Math.sign(x)*w/2,0,0);flank.rotation.y=-Math.sign(x)*pi/2;for(const fx of [-.25,.25])for(const fy of [1.5,h-1.1])glazing(flank,fx*d,fy,.02,1.2,1.15,2,fy<2?1:0)
    tube(h2,dark,w*.2,h+2.9,-.6,.22,1.2)
  }
}
// Окна, которые загораются от сильных ударов: соседей разбудили. Одни смотрят из-за штор.
function neighbours(dyn){
  const looks=[0,1,2].map(n=>texture((c,w,h)=>{
    const g=c.createRadialGradient(w/2,h*.1,10,w/2,h*.4,h);g.addColorStop(0,'#ffe9b8');g.addColorStop(1,'#d98f3f');c.fillStyle=g;c.fillRect(0,0,w,h)
    if(n<2){
      // Силуэт соседа: голова, плечи, руки в боки или телефон у уха.
      const x=n?w*.6:w*.42;c.fillStyle='#2a1a14';c.beginPath();c.arc(x,h*.42,h*.13,0,7);c.fill();c.beginPath();c.ellipse(x,h*.98,h*.27,h*.42,0,0,7);c.fill()
      if(n){c.lineWidth=h*.09;c.strokeStyle='#2a1a14';c.beginPath();c.moveTo(x+h*.2,h*.78);c.lineTo(x+h*.33,h*.62);c.lineTo(x+h*.15,h*.45);c.stroke()}else for(const s of [-1,1]){c.beginPath();c.arc(x+s*h*.1,h*.33,h*.06,0,7);c.fill()}
    }
    for(const s of [0,1]){const d=w*.2;c.fillStyle='#f3d9a0dd';c.fillRect(s?w-d:0,0,d,h);c.strokeStyle='#a8703a88';c.lineWidth=3;for(let i=1;i<4;i++){c.beginPath();c.moveTo((s?w-d:0)+i*d/4,0);c.lineTo((s?w-d:0)+i*d/4,h);c.stroke()}}
  },256,220))
  const spots=[[8.1,4.75,-9.86,1.5,1.24,0,0],[-11.8,3.7+lift(-15.5),-11.38,1,1.05,0,2],[4.45,4.85,-9.0,1.55,1.4,0,1],[7.04,3.5+lift(-27),-22.88,1,1.05,0,2],[3.27,4.85,-13.15,2.5,1.15,-pi/2,0],[-14.04,3.7+lift(-15.5),-11.38,1,1.05,0,1],[3,4.85,-10.1,1.05,1.4,-pi/2,2],[11.2,4.5,-9.84,1.4,.8,0,2]]
  return spots.map(([x,y,z,w,h,turn,n])=>{
    const g=group(dyn,x,y,z);g.rotation.y=turn;mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:looks[n],color:new T.Color(1.15,1.15,1.15)}),0,0,.05);light(g,0xffb65c,0,-.1,.3,w*2.6,h*2.6,.34);g.visible=false;return g
  })
}

/* ---------- машины, фонари, указатель ---------- */
// Стоят с выключенными огнями: гасим стёкла фонарей и пятна света, поворотники не трогаем.
const cold=paint(0x4a0d0c,.2,.2)
function parked(g,kind,color,plate,x,z,turn=-pi/2,size=1.2){
  const slope=group(g,x,lift(z)+(x>-1.6?.07:0),z);if(z<HILL)slope.rotation.x=RISE
  slope.scale.setScalar(size);const c=car(slope,kind,color,plate,{x:0,z:0,turn});let off=[]
  c.all.traverseVisible(o=>{if(o.isSprite||o.material?.blending===T.AdditiveBlending)off.push(o);else if(o.material?.color?.r>2)o.material=cold});off.forEach(o=>o.removeFromParent());return c
}
function van(g,x,z){
  // Белый фургон задом к нам: распашные двери, багажник на крыше.
  const v=group(g,x,lift(z),z),white=paint(0xc9ccc9,.35,.15);v.rotation.x=RISE;v.scale.setScalar(1.15)
  box(v,white,0,1.12,0,1.82,1.55,4.1,.16);box(v,white,0,.72,-2.35,1.78,.75,.9,.16);box(v,dark,0,.4,0,1.84,.26,4.2,.05)
  for(const s of [-1,1]){
    box(v,pane,s*.42,1.42,2.04,.62,.42,.04,.05);box(v,cold,s*.83,.98,2.03,.13,.42,.06,.03);box(v,dark,s*.98,1.2,-1.5,.18,.26,.1,.04)
    for(const wz of [-1.45,1.35]){const w=tube(v,dark,s*.8,.33,wz,.33,.24);w.rotation.z=pi/2}
    box(v,dark,s*.72,1.98,0,.05,.05,3.4);box(v,dark,s*.08,.95,2.06,.03,.2,.03)
  }
  box(v,dark,0,1.1,2.05,.02,1.4,.02);for(let i=0;i<4;i++)box(v,dark,0,2,-1.4+i*.95,1.6,.05,.07)
  plate(v,'WN NACHT 0',.52,2.07);shadow(v,0,.03,.1,3,5.6,.9)
}
function plate(g,text,y,z){
  const map=texture((c,w,h)=>{c.fillStyle='#e4e6e8';c.fillRect(0,0,w,h);c.fillStyle='#1546b0';c.fillRect(0,0,w*.08,h);c.fillStyle='#15161a';c.font='bold '+h*.72+'px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,w*.54,h*.55,w*.86)},256,56)
  mesh(g,new T.PlaneGeometry(.52,.115),new T.MeshStandardMaterial({map,roughness:.5}),0,y,z)
}
function lantern(g,x,z,h,arm,power){
  const y=lift(z);tube(g,dark,x,y+h/2,z,.055,h,.09);link(g,dark,[x,y+h-.05,z],[x+arm,y+h+.18,z],.035);box(g,dark,x+arm*1.12,y+h+.17,z,.62,.09,.26,.03);box(g,tone(0xfff3dc,5),x+arm*1.12,y+h+.11,z,.46,.03,.18)
  shine(g,0xffe9c4,x+arm*1.12,y+h+.1,z+.15,power*2.1,.95);shine(g,0x9fb4dc,x+arm*1.12,y+h+.1,z+.1,power*6,.32)
  light(g,0xffe6c0,x+arm*1.3,y+.1,z+.6,power*5,power*4,.3,true)
}
// Белый столб с двумя эмалевыми табличками. Центр внизу, у земли.
export function signpost(g){
  const plates=group(g)
  tube(g,pole,0,1.86,0,.062,3.72);tube(g,pole,0,3.74,0,.07,.05)
  for(const [text,s,w] of [['Irisweg',-1,1.12],['Obere Steigstraße',1,2.02]]){
    const map=texture((c,W,H)=>{
      c.fillStyle='#cfc49a';c.fillRect(0,0,W,H);const rnd=seed(w*100|0)
      for(let i=0;i<60;i++){c.fillStyle='#7d6f4522';c.beginPath();c.arc(rnd()*W,rnd()<.5?rnd()*20:H-rnd()*20,4+rnd()*16,0,7);c.fill()}
      c.strokeStyle='#8f8560';c.lineWidth=7;c.strokeRect(9,9,W-18,H-18);c.fillStyle='#17171a';c.font='bold '+H*.58+'px "Arial Narrow", Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(text,W/2,H*.54,W*.88)
    },Math.round(w*400),152)
    const p=group(plates,s*(w/2+.1),3.42-(s<0?.1:0),0);box(p,paint(0x9c936f,.7,.1),0,0,0,w,.38,.035,.015)
    for(const k of [-1,1]){const f=mesh(p,new T.PlaneGeometry(w-.03,.35),new T.MeshStandardMaterial({map,roughness:.55}),0,0,k*.021);f.rotation.y=k<0?pi:0}
    tube(plates,dark,s*.04,3.42,0,.085,.12)
  }
  return plates
}

/* ---------- арена ---------- */
let taken=false // указатель сорвали для добивания: на клумбе его нет, пока оно идёт
export function street(scene,g,dyn){
  scene.background=new T.Color(0x070b16)
  const drift=heavens(g,dyn);ground(g);garden(g);corner(g);row(g)
  parked(g,'suv',0x39424d,'WN MOND 8',1,-9.7);van(g,-3,-15.6)
  parked(g,'estate',0xd3d6d8,'WN LEISE 2',-2.8,-25);parked(g,'mini',0xb9bcc0,'WN GUTE 9',-2.8,-31.5);parked(g,'estate',0x20252e,'WN SCHLAF 1',-6.3,-22.5,pi/2)
  lantern(g,-7.75,-14.5,5.2,1.35,1);lantern(g,-7.75,-37,5.2,1.35,1.1)
  const post=group(dyn,4.1,.5,-3.75);signpost(post);tube(post,pole,0,-.2,0,.06,.6);const lean=-.12
  const windows=neighbours(dyn)
  let shake=0,anger=0,lit=0
  function tick(t,dt){
    post.visible=!taken;taken=false
    drift(t);shake*=Math.exp(-dt*2.4);post.rotation.z=lean+Math.sin(t*17)*.075*shake;post.rotation.y=Math.sin(t*11)*.12*shake
  }
  // Сильный удар качает указатель, а каждый второй будит ещё одно окно. Пока листают меню, все спят.
  tick.jolt=(k,round)=>{
    shake=Math.max(shake,k);if(!round)return
    anger+=k;if(anger>=1&&lit<windows.length){anger=0;windows[lit++].visible=true}
  }
  tick(0,0);return tick
}

/* ---------- добивание «По шляпку!» ---------- */
// Уличный указатель бьёт сверху, как молоток, и за три удара забивает соперника в асфальт. Потом встаёт на это место сам.
const HITS=[.3,.78,1.26],DEEP=[1.05,2.15,3.5]
export function postFinish(root){
  const all=group(root),post=group(all),plates=signpost(post),hole=group(all),rnd=seed(19)
  const pit=mesh(hole,new T.CircleGeometry(.62,28),new T.MeshBasicMaterial({color:0x060607}),0,.02,0);pit.rotation.x=-pi/2
  for(let i=0;i<11;i++){const a=i/11*2*pi,m=box(hole,paint(0x5c5854,.95,0),Math.sin(a)*.78,.08,Math.cos(a)*.78,.42,.1,.34+rnd()*.16);m.rotation.set(.4+rnd()*.3,a,0,'YXZ')}
  return (active,x,s,t,move,calm)=>{
    all.visible=active
    if(!active)return
    taken=true
    let down=0
    if(calm)down=DEEP[2]*smooth((t-HITS[0])/(HITS[2]-HITS[0]))
    else HITS.forEach((h,i)=>{down+=(DEEP[i]-(DEEP[i-1]??0))*smooth((t-h)/.09)})
    move.y=-down
    // Замах перед каждым ударом: 0 — табличка бьёт по голове, 1 — столб поднят.
    let up=calm?1-smooth(t/HITS[0]):1
    if(!calm&&t>HITS[0]){const next=HITS.find(h=>h>t),last=HITS.findLast(h=>h<=t);up=next?Math.sin(pi*clamp((t-last)/(next-last)))**.8*.62:0}else if(!calm)up=1-clamp(t/HITS[0])**2
    const stand=smooth((t-1.62)/.5),wob=calm?0:Math.sin((t-2.1)*15)*Math.exp(-Math.max(0,t-2.1)*3.2)*Number(t>2.1)
    const angle=(pi/2-up*1.15)*(1-stand)
    post.position.set(x-s*3.15*(1-stand),(Math.max(0,3.2-down)+1.24)*(1-stand)+Math.sin(pi*stand)*1.1,.1)
    post.rotation.z=-s*angle+stand*(-.07*s+wob*.09)
    // Бьёт торцом короткой таблички, а когда столб встал, таблички крутятся и замирают лицом к нам.
    const start=s>0?pi:0,spin=smooth((t-1.62)/1);plates.rotation.y=start+spin*((calm?0:pi*4)-start)
    hole.position.set(x,0,.1);hole.scale.setScalar(Math.max(.001,smooth((t-HITS[0])/.12)));hole.visible=t>HITS[0]
  }
}
