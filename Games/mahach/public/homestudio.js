// Домашняя студия: комната с задёрнутым тюлем, рабочий стол с мониторами и поролон на стене и потолке.
// Собрана по одному снимку. Свет идёт из окна, поэтому мебель перед ним почти силуэтом,
// потолок у окна светлый, и на нём хорошо виден чёрный поролон, который отваливается от ударов.
import {T,pi,clamp,smooth,group,add,box,ball,tube,link,hoop,paint,sign,shadow,texture,glow,light,shade,batch,mesh} from './model.js'
import {wet} from './post.js'
import {ray,motes,clock} from './air.js'
import {unstick,thump} from './sound.js'
import {recoil} from './kraya.js'
import {fuse} from './kit.js'

const BACK=-5.2,LOW=3.8,RISE=.24 // задняя стена, высота потолка у неё и его подъём к зрителю
const tone=(color,k=1)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k)})
const black=paint(0x17181d,.42,.2),leather=paint(0x1d1e25,.36,.12),metal=paint(0x8b919c,.28,.8),dark=paint(0x24262d,.55,.25),wall=paint(0x8d8f92,.92,0),cone=paint(0xd9dde2,.5,.05)
const DAY=new T.Color(1.16,1.08,.95) // дневной свет сквозь тюль
const foam=paint(0x1d1e25,.97,0),gold=paint(0xffb91c,.26,.55),yellow=paint(0xffc81f,.38,.04),beak=paint(0xff6a1a,.42,.04)
function seed(n){return ()=>(n=n*16807%2147483647)/2147483647}

/* ---------- утка в короне: две стоят на колонках, большая падает в добивании ---------- */
function duck(root){
  const g=group(root)
  ball(g,yellow,0,.42,0,.52,.42,.6)
  const tail=ball(g,yellow,0,.66,-.52,.2,.13,.26);tail.rotation.x=.7
  for(const s of [-1,1]){const w=ball(g,yellow,s*.47,.5,-.04,.14,.24,.36);w.rotation.z=s*.24}
  ball(g,yellow,0,1.05,.16,.37)
  ball(g,beak,0,.98,.55,.2,.055,.17);ball(g,beak,0,.93,.52,.16,.04,.13)
  for(const s of [-1,1]){ball(g,black,s*.17,1.13,.47,.062,.085,.045);ball(g,cone,s*.155,1.165,.51,.022)}
  tube(g,gold,0,1.43,.12,.25,.16,.22,20);hoop(g,gold,0,1.36,.12,.225,.03).rotation.x=pi/2
  for(let i=0;i<6;i++){
    const a=i*pi/3,x=Math.sin(a)*.22,z=.12+Math.cos(a)*.22
    tube(g,gold,x,1.58,z,.004,.2,.085,8);ball(g,i%2?0xe2263c:0x35a7e8,x,1.7,z,.038)
  }
  return g
}

/* ---------- комната ---------- */
// Тюль на просвет: складки, за ними окно, рольставни опущены на две трети и светятся щелями.
function curtain(){
  return texture((c,w,h)=>{
    const rnd=seed(41)
    const base=c.createLinearGradient(0,0,0,h);base.addColorStop(0,'#5d5b54');base.addColorStop(.3,'#67655f');base.addColorStop(.8,'#64635e');base.addColorStop(1,'#3b3b3a')
    c.fillStyle=base;c.fillRect(0,0,w,h)
    // Широкое сияние вокруг окна.
    const halo=c.createRadialGradient(w*.55,h*.56,h*.05,w*.55,h*.56,h*.72);halo.addColorStop(0,'#efe6d2');halo.addColorStop(.42,'#e6dcc496');halo.addColorStop(1,'#cfc9bc00');c.fillStyle=halo;c.fillRect(0,0,w,h)
    for(const [x,W] of [[.31,.33],[.69,.18]]){
      const X=x*w,B=W*w,top=h*.2,mid=h*.5,end=h*.72
      c.fillStyle='#f3f3ee';c.fillRect(X-14,top-14,B+28,end-top+28)
      c.fillStyle='#b4b5b0';c.fillRect(X,top,B,mid-top)
      for(let y=top;y<mid;y+=19){c.fillStyle='#8f918f';c.fillRect(X,y,B,3);if(y>h*.27)for(let k=X+8;k<X+B-10;k+=19){c.fillStyle='#fbfdff';c.fillRect(k,y+9,10,4)}}
      const day=c.createLinearGradient(0,mid,0,end);day.addColorStop(0,'#e6dfcf');day.addColorStop(1,'#cfcdc4');c.fillStyle=day;c.fillRect(X,mid,B,end-mid)
      // Ветки за стеклом едва угадываются.
      c.strokeStyle='#aebac04d';for(let i=0;i<16;i++){c.lineWidth=1+rnd()*3;const a=X+rnd()*B;c.beginPath();c.moveTo(a,end);c.lineTo(a+(rnd()-.5)*90,mid+rnd()*60);c.stroke()}
    }
    // Складки: каждая с тёмным и светлым краем, шаг немного гуляет.
    for(let x=0;x<w;){
      const p=30+rnd()*62,g=c.createLinearGradient(x,0,x+p,0);g.addColorStop(0,'#2b2a2899');g.addColorStop(.3,'#ffffff00');g.addColorStop(.62,'#fffdf455');g.addColorStop(1,'#2b2a2844')
      c.fillStyle=g;c.fillRect(x,0,p,h);x+=p
    }
    c.fillStyle='#55585c88';c.fillRect(0,0,w,h*.035)
  },2048,1152)
}
function floorMap(){
  const map=texture((c,w,h)=>{
    const rnd=seed(23);c.fillStyle='#5a5b5d';c.fillRect(0,0,w,h)
    for(let y=0;y<4;y++)for(let x=0;x<4;x++){
      const X=x*w/4,Y=y*h/4;c.fillStyle='hsl(212 4% '+(56+rnd()*5)+'%)';c.fillRect(X+2,Y+2,w/4-4,h/4-4)
      for(let i=0;i<46;i++){c.fillStyle=rnd()>.5?'#ffffff12':'#20242a12';const r=8+rnd()*46;c.beginPath();c.ellipse(X+rnd()*w/4,Y+rnd()*h/4,r,r*.22,rnd()*.5,0,7);c.fill()}
    }
  },1024,1024)
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(5.5,4);return map
}
// Боковая стена чуть раскрыта к зрителю, как в театре. Местный x идёт вдоль стены от дальнего угла, z смотрит в комнату.
// В бою стены подходят к самому краю: отлетевший боец бьётся спиной слева о стену, справа о шкаф. Отдельных ограждений в комнате нет.
// В добиваниях по бокам нужно место, чтобы укатить тележку или утащить тело: там стены раскрыты шире.
let swung=[]
const stands=(s,wide)=>-s*(wide?1.031:s<0?1.35:1.3),side=(root,s)=>{const g=group(root,s<0?-4.75:4.95,0,BACK);g.rotation.y=stands(s);swung.push([g,s]);return g}
function room(scene,g,walls){
  scene.background=new T.Color(0x2c2e33)
  const ground=mesh(g,new T.PlaneGeometry(33,24),wet(new T.MeshStandardMaterial({map:floorMap(),roughness:.5,metalness:.06}),.42,.009),0,0,6.7)
  ground.rotation.x=-pi/2;ground.receiveShadow=true
  box(g,wall,0,3,BACK-.15,13,6.2,.3)
  // Потолок поднимается к зрителю: так в кадр попадает поролон, а над бойцами остаётся место для прыжков.
  const top=group(g,0,LOW,BACK);top.rotation.x=pi/2-RISE
  box(top,paint(0x9c9d9e,.95,0),0,3.6,-.12,20,7.9,.24);box(g,0x4b4c50,0,LOW+7.5*Math.sin(RISE)+.1,8.1,20,.24,12)
  // Дневной свет от окна ложится на потолок и гаснет к зрителю.
  const wash=texture((c,w,h)=>{
    const up=c.createLinearGradient(0,h,0,0);for(const [k,v] of [[0,'#c9c7bd'],[.1,'#b5b4ad'],[.34,'#8b8c8a'],[.7,'#5c5e61'],[1,'#3e4044']])up.addColorStop(k,v);c.fillStyle=up;c.fillRect(0,0,w,h)
    for(const s of [0,1]){const q=c.createLinearGradient(s?w:0,0,s?w*.62:w*.38,0);q.addColorStop(0,'#26282dcc');q.addColorStop(1,'#26282d00');c.fillStyle=q;c.fillRect(0,0,w,h)}
  },256,256)
  mesh(top,new T.PlaneGeometry(20,7.9),new T.MeshBasicMaterial({map:wash,color:new T.Color(.74,.74,.74)}),0,3.6,.004)
  for(const s of [-1,1]){
    const p=side(walls,s);box(p,wall,s*4.3,3.1,-.12,9,6.4,.24);box(p,0xb9babb,s*4.3,.1,.03,9,.2,.05);fuse(p)
    // Ближе к зрителю комната шире: там встаёт камера нокаута.
    box(walls,wall,s*7.65,3.1,3.36,1.6,6.4,.24);box(walls,wall,s*8.3,3.1,11.4,.24,6.4,16)
  }
  box(g,0xb9babb,0,.1,BACK+.03,10,.2,.05)
  // Карниз с дорожками и сам тюль.
  for(const z of [.16,.27,.38])box(g,cone,.1,LOW-.03,BACK+z,9,.045,.045)
  light(g,0xdfeaf4,-4.1,2.4,BACK+.02,3.2,5,.12);shade(g,-4.4,2.4,BACK+.03,1.6,7,.5)
  light(g,0xf2ead8,.5,.02,-2.9,8.6,4.6,.34,true);light(g,0xfff6e4,.5,.024,-3.6,5,2,.34,true)
  shadow(g,0,.012,BACK+.25,10.5,1.1,.5)
}
// Чёрный глянцевый шкаф справа. В дверцах отражается окно.
function wardrobe(root){
  const out=group(root),p=side(out,1),w=5.4,h=3.5
  box(p,black,.35+w/2,h/2,.42,w,h,.8)
  const map=texture((c,W,H)=>{
    const g=c.createLinearGradient(0,0,W,H);g.addColorStop(0,'#1e2329');g.addColorStop(.5,'#14171c');g.addColorStop(1,'#0c0d11');c.fillStyle=g;c.fillRect(0,0,W,H)
    c.save();c.transform(1,.03,0,1,0,0);const shine=c.createLinearGradient(W*.08,0,W*.36,0);shine.addColorStop(0,'#aebdc800');shine.addColorStop(.5,'#aebdc84a');shine.addColorStop(1,'#aebdc800');c.fillStyle=shine;c.fillRect(W*.08,H*.1,W*.28,H*.8)
    c.fillStyle='#d9e6ee9c';c.fillRect(W*.2,H*.45,W*.05,H*.2);for(let y=H*.2;y<H*.45;y+=11){c.fillStyle='#b5c3cc55';c.fillRect(W*.2,y,W*.05,5)}c.restore()
    c.fillStyle='#8f9aa4';for(const y of [.25,.5,.75])c.fillRect(0,H*y-1.5,W,3)
    c.fillStyle='#b4bec7';for(const x of [.5])c.fillRect(W*x-4,0,8,H)
  },1024,768)
  // Две дверцы: ближняя от удара распахивается и хлопает.
  const face=new T.MeshStandardMaterial({map,roughness:.22,metalness:.35}),half=w/2-.04,door=k=>{const q=new T.PlaneGeometry(half,h-.08),uv=q.attributes.uv;for(let i=0;i<4;i++)uv.setX(i,(uv.getX(i)+k)/2);return q}
  mesh(p,door(0),face,.35+w*.25+.02,h/2,.83);const flap=group(p,.31+w,h/2,.83);mesh(flap,door(1),face,-half/2,0,0);box(flap,black,-half/2,0,-.03,half,h-.08,.04)
  for(const x of [.38,.33+w])box(p,metal,x,h/2,.84,.05,h,.05)
  shadow(p,.35+w/2,.014,1,w+1,1.5,.6)
  // На шкафу сидит третья утка: от удара подскакивает.
  const d=duck(group(p,4.5,h,.42));d.scale.setScalar(.42);d.rotation.y=-.35;batch(d)
  const body=recoil(260,11),swing=recoil(70,5),hop=recoil(150,6)
  return {hit(k){body.hit(k);swing.hit(k);hop.hit(k)},step(dt){
    const v=body.step(dt);out.position.x=v*.12;out.rotation.z=-v*.018
    flap.rotation.y=Math.abs(swing.step(dt))*.5;const j=hop.step(dt);d.position.y=Math.abs(j)*.5;d.rotation.z=j*.4
  }}
}
// Золотая пластинка в рамке висит на стене там, куда бьются спиной: качается на гвозде.
function record(root){
  const nail=group(side(root,-1),-5.15,3.0,.03);nail.rotation.z=.03
  box(nail,black,0,-.62,.03,1.16,1.24,.06,.012);const card=mesh(nail,new T.PlaneGeometry(1.04,1.12),new T.MeshStandardMaterial({roughness:.5,map:texture((c,w,h)=>{
    c.fillStyle='#17181d';c.fillRect(0,0,w,h);c.translate(w/2,h*.42)
    const shine=c.createConicGradient(.5,0,0);for(const [k,v] of [[0,'#8a5a12'],[.1,'#ffe9a0'],[.22,'#b57d1c'],[.4,'#8a5a12'],[.6,'#ffe9a0'],[.74,'#b57d1c'],[1,'#8a5a12']])shine.addColorStop(k,v)
    c.fillStyle=shine;c.beginPath();c.arc(0,0,w*.4,0,7);c.fill();c.strokeStyle='#5a3a0a66';c.lineWidth=1.5;for(let r=w*.17;r<w*.39;r+=6){c.beginPath();c.arc(0,0,r,0,7);c.stroke()}
    c.fillStyle='#d23a55';c.beginPath();c.arc(0,0,w*.14,0,7);c.fill();c.fillStyle='#17181d';c.beginPath();c.arc(0,0,w*.018,0,7);c.fill()
    c.fillStyle='#d9a93a';c.fillRect(-w*.24,h*.44,w*.48,h*.075);c.fillStyle='#17181d';c.font='800 '+w*.055+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('DiMos · GOLD',0,h*.479)
  },416,448)}),0,-.62,.062)
  batch(nail);const b=recoil(46,1.5);return {hit:b.hit,step(dt){nail.rotation.z=.03+b.step(dt)*.3}}
}
// Стол с электрическими ножками, на нём экран, колонки, клавиатура, карта и провода во все стороны.
function desk(g){
  const d=group(g,.35,0,-3.75)
  box(d,black,0,1.42,0,6.3,.09,1.42,.02);box(d,dark,0,1.32,-.1,4.6,.1,.3)
  for(const s of [-1,1]){box(d,dark,s*2.12,.74,-.1,.2,1.2,.28);box(d,dark,s*2.12,.3,-.1,.27,.56,.35);box(d,black,s*2.12,.06,-.02,.3,.1,1.5,.03)}
  shadow(d,0,.014,.1,6.4,2.3,.55)
  // Экран на ноге.
  box(d,dark,.02,1.5,-.24,.62,.05,.46,.02);box(d,metal,.02,1.83,-.34,.2,.7,.07);box(d,black,.02,2.52,-.24,1.86,1.12,.08,.03)
  box(d,black,-.05,1.51,.3,1.16,.05,.36,.015);for(let r=0;r<3;r++)for(let k=0;k<12;k++)box(d,dark,-.56+k*.092,1.543,.2+r*.095,.074,.02,.074)
  ball(d,leather,.78,1.52,.32,.085,.06,.13)
  box(d,metal,1.22,1.52,.14,.7,.045,.48,.015);box(d,dark,1.32,1.6,-.36,.62,.17,.42,.02)
  for(let k=0;k<3;k++)tube(d,metal,1.14+k*.17,1.61,-.14,.04,.05).rotation.x=pi/2
  // Наушники лежат слева, петличка и пульт справа.
  const ears=group(d,-1.24,1.62,.36);ears.rotation.set(-.5,.4,0);hoop(ears,leather,0,.1,0,.2,.035);for(const s of [-1,1])ball(ears,leather,s*.2,-.02,.02,.09,.14,.12)
  ball(d,leather,2.5,1.6,.3,.11,.12,.11);tube(d,dark,2.32,1.55,.34,.05,.34).rotation.z=pi/2
  // Провода под столом: каждый провисает по-своему.
  const rnd=seed(77)
  for(let i=0;i<11;i++){
    const x=-1.9+i*.4+rnd()*.2,to=x+(rnd()-.5)*1.5,sag=i%3?.5+rnd()*.5:1.34,z=.1+rnd()*.3
    const path=new T.CatmullRomCurve3([[x,1.36,z],[x+(to-x)*.2,1.36-sag*.62,z+.05],[x+(to-x)*.55,1.38-sag,z],[to,i%3?1.36:.04,z-.2]].map(p=>new T.Vector3(...p)))
    mesh(d,new T.TubeGeometry(path,16,.014,5),black,0,0,0)
  }
  return d
}
function chair(g){
  const c=group(g,-1.4,0,-3.3);c.rotation.y=pi+.3
  // Спинка с подголовником, сиденье, хромированные подлокотники и крестовина.
  const back=group(c,0,1.2,-.42);back.rotation.x=-.16
  box(back,leather,0,.72,0,1.02,1.62,.2,.09);box(back,leather,0,1.42,.05,.84,.42,.22,.09);for(const y of [.35,.75,1.13])box(back,black,0,y,.105,.9,.018,.012)
  box(c,leather,0,1.03,.12,1.06,.24,1.06,.1)
  for(const s of [-1,1]){
    link(c,metal,[s*.56,1.08,-.3],[s*.6,1.5,-.36],.03);link(c,metal,[s*.56,1.02,.42],[s*.6,1.5,.4],.03);box(c,leather,s*.6,1.53,.04,.13,.09,.92,.04)
  }
  tube(c,metal,0,.62,.08,.05,.7)
  for(let k=0;k<5;k++){const a=k*pi*.4;link(c,metal,[0,.26,.08],[Math.sin(a)*.56,.15,.08+Math.cos(a)*.56],.04);ball(c,black,Math.sin(a)*.58,.075,.08+Math.cos(a)*.58,.07)}
  shadow(c,0,.016,.08,1.9,1.9,.6)
}
// Экран: дорожки проекта. Бегунок и уровни живые, их двигает tick.
export function project(){
  return texture((c,w,h)=>{
    const rnd=seed(12);c.fillStyle='#14161c';c.fillRect(0,0,w,h);c.fillStyle='#20232c';c.fillRect(0,0,w,34);c.fillRect(0,34,120,h)
    const hue=['#e5484d','#f5a524','#3fb6a8','#5b8def','#b06ae0','#e5709b','#7fc35a']
    hue.forEach((k,i)=>{
      const y=44+i*46;c.fillStyle=k;c.fillRect(8,y+4,7,32);c.fillStyle='#4a4f5c';c.fillRect(24,y+8,70,7);c.fillRect(24,y+23,44,6)
      for(let x=128;x<w-30;){
        const l=50+rnd()*130;if(rnd()>.24){
          c.globalAlpha=.36;c.fillStyle=k;c.fillRect(x,y,Math.min(l,w-x-8)-4,38);c.globalAlpha=1
          for(let q=x+3;q<Math.min(x+l,w-8)-6;q+=3){const a=(3+rnd()*13)*(.5+.5*Math.abs(Math.sin(q*.05+i)));c.fillRect(q,y+19-a,2,a*2)}
        }
        x+=l
      }
    })
  },768,432)
}

/* ---------- поролон ---------- */
// Квадрат с восемью клиньями. Местный z смотрит от стены.
const wedge=(()=>{
  const s=new T.Shape(),n=8;s.moveTo(-.5,0);for(let i=0;i<n;i++){s.lineTo(-.5+(i+.08)/n,.045);s.lineTo(-.5+(i+.5)/n,.14);s.lineTo(-.5+(i+.92)/n,.045)}s.lineTo(.5,0);s.closePath()
  const geo=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false});geo.rotateX(pi/2);geo.translate(0,.5,0);return geo
})()
// Куда ложатся куски: за бойцами, вокруг кресла. Каждый следующий на новое место.
const spots=[[.9,-1.75],[-4.4,-1.5],[2.9,-1.6],[-3.5,-1.2],[4.2,-1.7],[-.4,-1.3],[-4.6,-2.3],[2,-1.25],[-4.8,-1],[3.8,-1.05],[-3.6,-2.1],[.2,-2.05],[-2.4,-1.5],[4.5,-1.3],[-4.1,-1.8],[1.5,-1.9],[-1.4,-1.95]]
function panels(root,dyn,calm){
  const tiles=[],roof=group(root,0,LOW,BACK);roof.rotation.x=pi/2-RISE
  const left=side(root,-1),rnd=seed(9)
  const put=(face,x,y,size,ceiling,i)=>{
    // Кусок висит на ребре: за него он держится, когда остальное уже отклеилось.
    const hinge=group(face,x,y-size/2,.012),m=mesh(hinge,wedge,foam,0,size/2,0);m.scale.set(size-.015,size-.015,size);if(i%2)m.rotation.z=pi/2
    const tile={m,hinge,size,ceiling,mode:'glued',age:0,open:0,v:new T.Vector3()};tiles.push(tile);return tile
  }
  const up=[],wall=[]
  for(let r=0;r<2;r++)for(let k=0;k<4;k++)up.push(put(roof,.3+(k-1.5)*1.12,1.02+r*1.12,1.12,true,k+r))
  for(let r=0;r<3;r++)for(let k=0;k<3;k++)wall.push(put(left,-.85-k*.92,1.3+r*.92,.92,false,k+r))
  // Первым падает тот самый кусок с потолка, которого нет на снимке. Дальше потолок и стена по очереди.
  const order=[up[1],wall[0],up[7],wall[4],up[4],wall[8],up[2],wall[1],up[5],wall[3],up[0],wall[7],up[6],wall[2],up[3],wall[5],wall[6]]
  const down=new T.Quaternion(),yaw=new T.Quaternion(),E=new T.Euler(),axis=new T.Vector3(0,1,0)
  let next=0,shake=0,rest=0,landed=0
  const drop=t=>{
    dyn.attach(t.m);const [x,z]=spots[landed++%spots.length],h=t.m.position.y,time=.55+h*.17
    t.mode='falls';t.age=0;t.time=time;t.from=t.m.position.clone();t.to=new T.Vector3(x,.02+landed*.006,z);t.q0=t.m.quaternion.clone()
    // Кусок ложится клиньями вверх и немного повёрнут.
    down.setFromEuler(E.set(-pi/2,0,0));t.q1=yaw.setFromAxisAngle(axis,(rnd()-.5)*2.4).clone().multiply(down);t.sway=(rnd()-.5)*2
    t.shade=shadow(dyn,x,.018+landed*.001,z,.2,.2,.5);unstick()
  }
  return {
    // Один сильный удар отклеивает угол, следующий роняет этот кусок и берётся за новый.
    jolt(k){
      shake+=k;for(const t of tiles)if(t.mode==='lies')t.hop=Math.max(t.hop??0,k)
      if(shake<1||rest>0)return
      shake=0;rest=.5
      const loose=order[next-1];if(loose?.mode==='loose')drop(loose)
      const t=order[next++];if(t){t.mode='loose';t.age=0;unstick(true)}
    },
    step(dt){
      rest-=dt
      for(const t of tiles){
        if(t.mode==='glued')continue
        t.age+=dt
        if(t.mode==='loose'){
          const wobble=calm?0:.16*Math.sin(t.age*9)*Math.exp(-t.age*1.9)
          t.open=(t.ceiling?.5:.34)*smooth(t.age/.22);t.hinge.rotation.x=t.open+wobble;t.hinge.rotation.z=.05*smooth(t.age/.3)
        }else if(t.mode==='falls'){
          // Поролон лёгкий: сначала срывается, потом планирует, покачиваясь.
          const u=clamp(t.age/t.time),fall=u*u*(1.6-.6*u),glide=smooth(u),swing=calm?0:Math.sin(u*pi*2)*t.sway*(1-u)
          t.m.position.lerpVectors(t.from,t.to,glide);t.m.position.y=t.from.y+(t.to.y-t.from.y)*fall;t.m.position.x+=swing*.4
          t.m.quaternion.slerpQuaternions(t.q0,t.q1,smooth(u*1.15));if(!calm)t.m.rotateX(swing*.5)
          t.shade.scale.setScalar(.2+1.5*fall*t.size)
          if(u===1){t.mode='lies';t.m.quaternion.copy(t.q1);t.hop=.35;thump()}
        }else if(t.hop>.01){t.hop*=Math.exp(-dt*5);t.m.position.y=t.to.y+(calm?0:Math.abs(Math.sin(t.age*17))*.13*t.hop)}
      }
    }
  }
}

/* ---------- арена ---------- */
export function homestudio(scene,g,dyn){
  const calm=Pult.settings.calm
  const turns=swung=[],walls=group(dyn);room(scene,g,walls);desk(g);chair(g);const closet=wardrobe(walls),disc=record(walls)
  const veil=new T.PlaneGeometry(8.1,3.7,90,1),still=veil.attributes.position.array.slice(),hang=mesh(dyn,veil,new T.MeshBasicMaterial({map:curtain(),color:DAY.clone()}),.1,LOW-1.88,BACK+.36)
  glow(dyn,0xfff2dc,-.3,1.75,BACK+.5,5.4,.12);glow(dyn,0xfff2dc,2.2,1.75,BACK+.5,3.6,.1)
  // Лучи из-под рольставен: видны благодаря пыли в воздухе, за облаком гаснут. Стоят между столом и спинкой кресла: стол не режут, а кресло на них темнеет силуэтом.
  const rays=[[-1.7,1.0,-3.9,.32],[-.7,1.1,-1.8,.38],[.35,1.0,-.1,.34],[1.35,1.1,2.0,.38],[2.2,.95,4.3,.36]].map(([x,w,to,k])=>{const m=ray(dyn,0xffeccb,[x,2.95,-2.98,w],[to,.03,-2.97,w*2.1],k);m.power=k;return m})
  motes(dyn,{count:150,area:[-4.6,.05,-4.6,9.6,3.3,1.45],size:.032,fall:.035,sway:.22,base:0x15120d,reach:.22,seed:8,lamps:[[-.6,1.7,-4,.95,0xfff0d6],[2.1,1.6,-4,.8,0xfff0d6],[.6,.8,-2.9,.5,0xffeccb]]})
  // Живой экран.
  const screen=group(dyn,.37,2.52,-3.94);mesh(screen,new T.PlaneGeometry(1.76,1.02),new T.MeshBasicMaterial({map:project()}),0,0,0)
  // Внизу экрана пляшут полоски громкости, бегущая дорожка подсвечивается.
  const meters=[0,1,2].map(k=>add(screen,new T.InstancedMesh(new T.PlaneGeometry(1,1),tone([0x3fe0a8,0xffc83a,0xff4a5a][k],1.5),24))),bar=new T.Matrix4();for(const m of meters)m.frustumCulled=false
  box(screen,tone(0x0d0f14),0,-.41,.002,1.74,.2,.002)
  const cursor=box(screen,tone(0xffffff,1.1),0,-.04,.004,.008,.92,.002)
  // Колонки с белыми диффузорами, на каждой своя утка.
  const speakers=[-1,1].map(s=>{
    const p=group(dyn,.35+s*2.45,1.465,-3.86);p.rotation.y=-s*.14
    box(p,black,0,.62,0,.92,1.24,.78,.03);const ring=tube(p,dark,0,.42,.39,.33,.03);ring.rotation.x=pi/2;tube(p,dark,0,.97,.39,.15,.03).rotation.x=pi/2;ball(p,black,0,.97,.4,.06,.06,.03)
    const woofer=group(p,0,.42,.4);const c=tube(woofer,cone,0,0,0,.27,.05,.2);c.rotation.x=pi/2;ball(woofer,paint(0xb9bec6,.5,.05),0,0,.025,.1,.1,.03)
    box(p,tone(0xf4f7ff,1.3),0,.1,.395,.05,.02,.01)
    const d=duck(group(p,0,1.24,.06));d.scale.setScalar(.31);d.rotation.y=s*-.2;batch(d);return {woofer,d}
  })
  // Микрофон на стойке у левого края стола, провод уходит под стол.
  const mic=group(dyn,-3.35,0,-3.5)
  tube(mic,black,0,.05,0,.34,.05,.36);tube(mic,black,0,1.35,0,.026,2.6);tube(mic,dark,0,1.4,0,.045,.16)
  const head=group(mic,.02,2.72,0);head.rotation.z=.1;box(head,metal,0,-.1,0,.12,.1,.1,.02);tube(head,black,0,.12,0,.12,.32);tube(head,leather,0,.34,0,.125,.18);ball(head,leather,0,.43,0,.125,.13)
  const lead=new T.CatmullRomCurve3([[.06,2.6,.03],[.22,2.1,.05],[.42,1.35,0],[.7,.86,-.1],[1,1.33,-.3]].map(p=>new T.Vector3(...p)));mesh(mic,new T.TubeGeometry(lead,26,.017,6),black,0,0,0);shadow(mic,0,.015,0,1.1,1.1,.5)
  const sponge=panels(dyn,dyn,calm)
  let shake=0
  function tick(t,dt){
    clock.value=t;shake*=Math.exp(-dt*3.4);sponge.step(dt);closet.step(dt);disc.step(dt)
    // За окном плывут облака: комната то светлеет, то темнеет.
    const sun=.93+.1*Math.sin(t*.31+1)+.05*Math.sin(t*.83);hang.material.color.copy(DAY).multiplyScalar(sun);rays.forEach((m,i)=>{m.material.uniforms.power.value=m.power*clamp(.15+1.5*(sun-.5)+.12*Math.sin(t*.5+i*1.9))})
    // Тюль чуть дышит, от ударов по нему идёт волна.
    const p=veil.attributes.position,a=p.array
    for(let i=0;i<a.length;i+=3){const low=still[i+1]<0?1:.1;a[i]=still[i]+low*(.03*Math.sin(t*.9+still[i]*1.7)+.05*shake*Math.sin(t*13+still[i]*3))}
    p.needsUpdate=true
    cursor.position.x=-.58+(t*.09%1)*1.42
    // Бас: диффузоры ходят в темпе музыки боя, 126 ударов в минуту.
    const beat=t?Math.exp(-(t*2.1%1)*5):0
    for(let i=0;i<24;i++){
      const wave=.5+.5*Math.sin(t*(3.1+i*.37)+i*1.7),h=clamp((.16+.5*wave+.55*beat*Math.exp(-i*.13))*(1-i*.017))
      for(let k=0;k<3;k++){const low=[0,.62,.86][k],high=[.62,.86,1][k],part=clamp((h-low)/(high-low))*(high-low);meters[k].setMatrixAt(i,bar.makeScale(.05,Math.max(.0001,part*.17),1).setPosition(-.8+i*.0695,-.495+(low+part/2)*.17,.006))}
    }
    for(const m of meters)m.instanceMatrix.needsUpdate=true
    speakers.forEach(({woofer,d},i)=>{
      woofer.position.z=.4+.035*beat
      d.position.y=Math.abs(Math.sin(t*19+i))*.12*shake;d.rotation.z=Math.sin(t*15+i*2)*.3*shake;d.scale.y=.31*(1+.04*beat)
    })
    mic.rotation.z=Math.sin(t*8)*.055*shake
  }
  // Пока листают меню, поролон держится: в бой все куски выходят на своих местах.
  tick.jolt=(k,round)=>{shake=Math.max(shake,k);if(round)sponge.jolt(k)}
  // Спиной о стену: слева тут же отстаёт кусок поролона, справа хлопает дверца шкафа.
  tick.bump=(i,k)=>{if(i)closet.hit(k);else{disc.hit(k);if(k>.8)sponge.jolt(1)}};tick.walls=walls;tick.wide=on=>{for(const [g,s] of turns)g.rotation.y=stands(s,on)}
  return tick
}

/* ---------- добивание «Кря!» ---------- */
// Огромная утка падает сверху, расплющивает соперника, подпрыгивает и остаётся сидеть.
export function duckFinish(root){
  const all=group(root),body=duck(all);body.scale.setScalar(1.75);batch(body)
  return (active,x,s,t,move,calm)=>{
    all.visible=active
    if(!active)return
    const hit=clamp((t-.1)/.5),u=Math.max(0,t-.6),hop=calm?0:Math.abs(Math.sin(u*5.6))*Math.exp(-u*2.3)*Number(u>0)
    // В воздухе утка вытянута, при ударе сминается и пружинит, как резиновая.
    const squash=calm?0:.36*Math.exp(-u*4.6)*Math.cos(u*17)*Number(u>0)
    move.flat=smooth((t-.55)/.09)
    all.position.set(x,6.6*(1-hit*hit)+.16*move.flat+1.1*hop,.1);all.scale.set(1+squash*.6,1-squash+(u?0:.1*hit),1+squash*.6)
    all.rotation.set(0,s*.5+(calm?0:(1-hit)*1.4*s),calm?0:.1*Math.sin(u*7)*Math.exp(-u*1.6)*Number(u>0))
  }
}
