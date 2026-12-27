// Головы, костюмы и реквизит новых бойцов. Все надписи создаются локально.
import {T,pi,group,box,ball,tube,link,hoop,paint,mesh,texture,smooth} from './model.js'
import {mane,eye,brow,nose,mouth,blush,yell} from './sculpt.js'
import * as Pavel from './pavel.js'
import {skull} from './body.js'

const lerp=T.MathUtils.lerp
const ink=0x211c30,white=0xfffbf2,red=0xc51a32,yellow=0xffc42c,berry=0xa11149,
      cocoa=0x47202a,brass=paint(0xffbf45,.28,.48)
export const skinTone={pasha:Pavel.skin,yulia:0xf8ac82}
const decals=new Map()
function lettering(root,kind,mirror,x,y,z,w,h){
  if(!decals.has(kind)){
    const map=texture((c,W,H)=>{
      if(kind==='dhl'){
        c.fillStyle='#cc0026';c.font='italic 1000 135px Arial'
        c.textAlign='center';c.textBaseline='middle'
        c.fillText('DHL',256,86,336)
        for(let j=0;j<3;j++)for(const a of [0,407])c.fillRect(a+5-j*2,74+15*j,98,9)
      }else if(kind==='back'){
        c.fillStyle='#cc0026';c.font='italic 1000 128px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('DHL',256,62,330)
        for(let j=0;j<3;j++)for(const a of [0,407])c.fillRect(a+5-j*2,50+14*j,98,8)
        c.fillStyle='#141424';c.font='900 44px Arial';c.fillText('ПАВЕЛ',256,146,300)
      }else if(kind==='dog'){
        c.fillStyle='#ffd21a';c.fillRect(0,0,W,H);c.strokeStyle='#15161a';c.lineWidth=12;c.strokeRect(12,12,W-24,H-24)
        c.fillStyle='#15161a';c.font='900 62px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ОСТОРОЖНО,',W/2,60,W-60);c.fillText('ЗЛАЯ СОБАКА',W/2,122,W-60)
      }else if(kind==='badge'){
        // Пропуск курьера: логотип, фото в шапке с линзами, имя и штрихкод.
        c.fillStyle='#fffdf6';c.fillRect(0,0,W,H);c.fillStyle='#ffcc00';c.fillRect(0,0,W,58);c.fillStyle='#cc0026';c.font='italic 1000 50px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('DHL',W/2,32)
        c.save();c.beginPath();c.rect(50,72,156,158);c.clip();c.fillStyle='#a9cbe0';c.fillRect(50,72,156,158);c.translate(128,150)
        const oval=(col,x,y,rx,ry)=>{c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fill()}
        oval('#ffcc00',0,96,72,40);oval('#e59a78',-46,6,9,15);oval('#e59a78',46,6,9,15);oval('#f2ab85',0,8,45,56)
        c.fillStyle='#5f6b46';c.beginPath();c.ellipse(0,-22,49,46,0,Math.PI,2*Math.PI);c.rect(-49,-24,98,14);c.fill();oval('#15161a',-20,-36,18,13);oval('#15161a',20,-36,18,13)
        for(const q of [-1,1]){oval('#fffdf6',q*18,4,9,7);oval('#3a261e',q*18,5,5,6)}
        c.strokeStyle='#3a261e';c.lineWidth=6;c.lineCap='round';for(const q of [-1,1]){c.beginPath();c.moveTo(q*8,-7);c.lineTo(q*30,-8);c.stroke()}
        c.strokeStyle='#d98a66';c.lineWidth=5;c.beginPath();c.moveTo(0,4);c.lineTo(3,24);c.stroke();c.strokeStyle='#8a3a2e';c.beginPath();c.arc(0,26,17,.35,Math.PI-.35);c.stroke();c.restore()
        c.fillStyle='#141424';c.font='900 40px Arial';c.fillText('ПАВЕЛ',W/2,254,170);for(let j=0,x=40;x<212;j++){const w=2+j*7%5;c.fillRect(x,280,w,28);x+=w+3+j*3%4}
      }else if(kind==='waybill'){
        // Наклейка с адресом: «КОМУ: ПОДБОРОДКУ».
        c.fillStyle='#fffdf6';c.fillRect(0,0,W,H);c.fillStyle='#cc0026';c.fillRect(0,0,W,16);c.fillStyle='#141424';c.textAlign='left';c.textBaseline='middle'
        c.font='900 46px Arial';c.fillText('КОМУ: ПОДБОРОДКУ',18,50,476);for(let j=0,x=18;x<350;j++){const w=3+(j*7%5)*2;c.fillRect(x,86,w,74);x+=w+4+j*5%7}
        c.font='900 78px Arial';c.fillText('1',402,124,90);c.strokeStyle='#141424';c.lineWidth=6;c.strokeRect(374,84,116,78)
      }else if(kind==='post'){
        c.fillStyle='#141424';c.font='bold 62px Arial';c.fillText('Deutsche Post',21,106,470)
      }else{
        const g=c.createLinearGradient(0,0,0,H)
        ;['#b36112','#ffce46','#fff6ae','#e89812','#ffc83c','#a95d19'].forEach((col,j)=>g.addColorStop(j/5,col))
        c.fillStyle=g;c.fillRect(0,0,W,H)
        for(const x of [0,W-44])for(let i=0;i<6;i++){
          c.fillStyle=i%2?'#9c40185c':'#fff4b180';c.fillRect(x+i*7,0,7,H)
        }
        c.textAlign='center';c.textBaseline='middle'
        c.font='italic 1000 156px Arial'
        c.lineJoin='round'
        for(const [color,width] of [['#6d250e',29],['#fff9d9',19]]){
          c.strokeStyle=color;c.lineWidth=width;c.strokeText('TWIX',250,95,374)
        }
        c.fillStyle='#d20b24';c.fillText('TWIX',250,95,374)
      }
    },...kind==='badge'?[256,320]:[512,176])
    decals.set(kind,new T.MeshBasicMaterial({map,transparent:!['twix','dog','badge','waybill'].includes(kind)}))
  }
  const label=mesh(root,new T.PlaneGeometry(w,h),decals.get(kind),x,y,z)
  if(mirror)label.scale.x=-1
  return label
}
function yulia(head){
  const skin=skinTone.yulia,roots=0x5b4028,mid=0x84633f,light=0xb08a58
  const face=skull(head,skin,[
    [-.565,0,0,.1],[-.55,.1,.11,.1],[-.5,.19,.2,.088],[-.41,.285,.298,.06],
    [-.27,.375,.396,.026],[-.09,.43,.456],[.05,.444,.47],[.2,.438,.458],
    [.32,.413,.424],[.43,.358,.358],[.515,.274,.261],[.566,.176,.178],[.583,0,0]
  ])
  head.userData.eyes=[]
  for(const s of [-1,1]){
    hoop(head,brass,s*.47,-.207,.034,.078,.018).rotation.y=s*.59
    head.userData.eyes.push(eye(head,face,s,{x:.18,y:.006,w:.114,h:.094,open:.62,low:.62,tilt:.2,skin,lid:0xe0a07a,iris:0x7a4a28,size:.064,lash:.014,wing:.036}))
    brow(head,face,s,{col:0x5b4028,from:[.075,.14],peak:[.235,.19],to:[.33,.13],thick:.025})
    blush(head,face,s,0xef7a66,{power:.45})
    for(let j=0;j<4;j++)ball(head,0xc8704e,...face(s*(.15+j*.04),-.1+j%2*.022,.001),.007,.007,.003)
  }
  nose(head,face,skin,{top:.06,end:-.155,tip:.086,wide:.074,bridge:.026,round:.042,lift:.012})
  mouth(head,face,{y:-.226,w:.17,curve:.055,gap:.06,teeth:.046,upper:.032,lower:.044,bow:.012,lips:0xcf3f58,puff:.024})
  yell(head,face,{y:-.26,w:.116,h:.108,lips:0xcf3f58})
  // Волосы стянуты к хвосту: полюс сетки сзади сверху, край идёт по лбу, за ушами и по шее.
  // Тёмно-русые волосы зачёсаны в высокий хвост, у лица две выпущенные пряди.
  const m=mane(),all=[roots,mid,light],deep=[roots,roots,mid]
  const at=(a,t)=>{
    const x=Math.sin(t)*Math.sin(a),h=Math.cos(t),f=Math.sin(t)*Math.cos(a),dy=h*.74+f*.67,dz=f*.74-h*.67
    return [.5*x,.05+.585*dy,-.025+.52*dz]
  },edge=new Map(),limit=a=>{
    const key=a.toFixed(4)
    if(!edge.has(key)){let t=.2;for(;t<2.6;t+=.02){const [x,y,z]=at(a,t),c=z/Math.hypot(x,z);if(y<(c>0?lerp(.02,.4,smooth(c*1.5)):lerp(.02,-.36,smooth(-c*2))))break}edge.set(key,t)}
    return edge.get(key)
  }
  m.cap((u,v)=>{const a=(u-.5)*2*pi;return at(a,(1-v)*limit(a))},[mid,roots,mid],90,22)
  for(const s of [-1,1])m.lock({points:[[s*.08,.57,.24],[s*.24,.52,.4],[s*.4,.3,.38],[s*.46,.02,.33],[s*.47,-.26,.33],[s*.44,-.5,.39]],r:.055,flat:.5,colors:[mid,light,light],curl:.05,turns:1.6,phase:s,rings:26,tip:.1})
  m.build(head)
  const tail=group(head,0,.516,-.479),t=mane()
  ball(tail,berry,0,.02,.02,.15,.13,.13);ball(tail,brass,0,.02,-.03,.14,.12,.1)
  for(let j=0;j<19;j++){
    const a=j*2.4,k=.04+.0095*j,x=Math.cos(a)*k,y=Math.sin(a)*k
    t.lock({points:[[x*.4,.02+y*.4,.02],[x,.16+y,-.16],[x*1.6,.02+y,-.4],[x*2,-.34+y*.5,-.54],[x*1.8,-.72,-.6+y],[x*1.3,-1.02-.05*(j%3),-.52+y]],r:.085,flat:.5,colors:j%3?all:deep,curl:.05,turns:1.7,phase:j*.5,rings:26,tip:.08,centre:[0,-.3,-.3]})
  }
  t.build(tail)
  return tail
}
function wrapper(parent,mirror){
  const p=group(parent)
  box(p,brass,0,0,0,.63,.213,.086,.036)
  for(const s of [-1,1]){
    for(let k=0;k<4;k++){
      const pleat=box(p,k%2?brass:0xffe083,s*.331,(k-1.5)*.052,0,.064,.052,.026)
      pleat.rotation.y=s*(k%2 ? 0.46:-.46)
    }
    const label=lettering(p,'twix',mirror,0,0,s*.044,.652,.212)
    if(s<0)label.rotation.y=pi
  }
  return p
}
function handbag(parent,mirror){
  const bag=group(parent,-.534,-.013,-.086)
  bag.rotation.y=-.87
  box(bag,0x681b36,0,0,0,.886,.55,.323,.114)
  box(bag,0xb5204e,0,-.013,.11,.874,.474,.177,.079)
  box(bag,brass,0,.226,0,.901,.047,.325,.019)
  box(bag,ink,0,.253,0,.821,.019,.243,.008)
  lettering(bag,'twix',mirror,0,-.022,.204,.679,.225)
  for(const s of [-1,1]){
    hoop(bag,brass,s*.419,.239,0,.054,.018)
    const bar=wrapper(bag,mirror)
    bar.scale.setScalar(.68);bar.position.set(s*.189,.312,0);bar.rotation.z=s*.67
  }
  return bag
}
export function customLook(base,waist,head,hero,side,color){
  if(hero==='pasha')return Pavel.outfit(waist,head,side,color,{fence:planks(base,side),...courier(waist,head,side)})
  const tail=yulia(head);Pavel.friend(waist,color)
  const bag=handbag(waist,side)
  return {tail,bag,spill:spill(base,bag,side)}
}
// Мелочи курьера: бейдж на поясе и бумажная пилотка для хот-догов.
function courier(waist,head,side){
  // Бейдж качается на ремешке.
  const badge=group(waist,.27,-.0,.335);link(badge,red,[0,0,0],[0,-.1,.0],.014);box(badge,0xfffdf6,0,-.22,0,.19,.24,.02,.008);lettering(badge,'badge',side,0,-.22,.0115,.18,.225)
  const cap=group(head,0,.6,-.02);cap.rotation.set(-.1,0,.1);cap.visible=false
  tube(cap,0xfffdf6,0,.02,0,.36,.27,.43,32);tube(cap,0xefe9dc,0,.157,0,.32,.012,.34,32);tube(cap,red,0,-.07,0,.417,.07,.432,32);tube(cap,yellow,0,-.018,0,.408,.022,.413,32)
  return {badge,cap}
}
// Жёлтая посылка: картон, скотч, наклейка с адресом. Паша держит её на ладони и бьёт крышкой снизу в подбородок,
// а дальше она летит сама: вверх, кувырком и на пол.
export function packet(root,side){
  const g=group(root),LOW=.25,GRAVITY=9.8;g.visible=false
  box(g,0xffcc00,0,0,0,.56,.42,.46,.04);box(g,0xe9a820,0,0,0,.567,.427,.095,.04)
  for(const s of [-1,1]){lettering(g,'dhl',side,0,.055,s*.2312,.44,.151).rotation.y=s<0?pi:0;lettering(g,'waybill',side,s*.13,-.115,s*.2312,.22,.0756).rotation.y=s<0?pi:0}
  const top=lettering(g,'waybill',side,.0,.2142,.13,.34,.117);top.rotation.x=-pi/2
  const from=new T.Vector3(),turn=new T.Quaternion(),spin=new T.Quaternion(),axle=new T.Vector3(.45,.2,-1).normalize();let gone=-9,kick=0
  // a — секунда удара или −1, grip — ближняя рука. Сбили раньше удара — посылка просто падает.
  g.userData.carry=(t,a,grip)=>{
    if(a>=0&&a<.21){
      const k=1.2*smooth(a/.045)+.001,dent=.2*Math.exp(-(((a-.17)/.025)**2));g.visible=true
      g.scale.set(k*(1+.5*dent),k*(1-dent),k*(1+.5*dent));grip.put(g,{at:[0,-.21,0],axis:[0,1,0]});from.copy(g.position);turn.copy(g.quaternion);gone=t;kick=a>.14?6.4:1;return
    }
    const u=t-gone,land=(kick+Math.sqrt(kick*kick+4*GRAVITY*Math.max(0,from.y-LOW)))/(2*GRAVITY),old=Math.max(0,u-land)
    g.visible=u>=0&&old<.26;if(!g.visible)return
    g.position.set(from.x-.5*u,old?LOW+2.4*old-GRAVITY*old*old:from.y+kick*u-GRAVITY*u*u,from.z+.9*u)
    g.quaternion.copy(spin.setFromAxisAngle(axle,-(kick>2?11:4)*Math.min(u,land)-3*old)).multiply(turn);g.scale.setScalar(1.2*(1-smooth((old-.1)/.16))+.001)
  }
  return g
}
function spill(base,bag,side){
  const pool=Array.from({length:14},()=>({obj:wrapper(base,side),start:-9,origin:new T.Vector3()}))
  let count=0,last=-2,action=-5
  const source=new T.Vector3()
  return (g,f)=>{
    const t=g.time,calm=Pult.settings.calm
    const active=['pick','select','fight','knock'].includes(g.phase)
    const attack=f.last!==action&&f.last>=0
    action=f.last
    if(active&&(attack||t-last>(calm?2.45:1.04))){
      last=t
      source.set(0,.307,.045)
      bag.localToWorld(source);base.worldToLocal(source)
      const n=attack&&f.burst&&!calm?8:attack&&!calm?3:1
      for(let j=0;j<n;j++){
        const w=pool[count++%pool.length]
        w.start=t+j*.028;w.origin.copy(source);w.id=count
        w.kick=f.burst&&attack;w.angle=(count%5-2)*.22
      }
    }
    for(const {obj,start,origin,id,kick,angle} of pool){
      const a=t-start
      obj.visible=active&&a>=0&&a<1.53
      if(!obj.visible)continue
      // По высокой дуге фантики летят за спиной, низкие уходят в стороны.
      const forward=kick&&id%2===0
      const speed=kick?2.54+(id%4)*.91:1.7+(id%4)*.36
      const air=(speed+Math.sqrt(speed*speed+19.6*(origin.y-.09)))/9.8
      const u=Math.min(a,air),v=Math.max(0,a-air)
      const dx=forward?3.16+(id%3)*1.045:kick?-1.643-(id%4)*.605:-1.57+angle
      const dz=forward?-3.32:.57+angle
      obj.position.set(origin.x+dx*(u+.19*v),origin.y+speed*u-4.9*u*u+Math.max(0,1.37*v-4.9*v*v),origin.z+dz*u)
      obj.rotation.set(-1.28*smooth(v/.38),.21*Math.sin(u*4),angle+u*(calm ? 0.4:1.38)*(id%2?1:-1))
      obj.scale.setScalar((kick ? 0.856:.902)*(1-smooth((a-1.09)/.44)))
    }
  }
}
// Забор, через который лезут Паша и Юля. x — где он стоит относительно Паши в начале приёма, top — верх досок.
// Стоит он наискосок (TILT), run — куда идёт вдоль него ближний край. grip — за какие доски держится каждая рука: место от середины забора.
const TILT=.6,run=[Math.cos(TILT),0,Math.sin(TILT)],board=(u,y)=>[u*run[0],y,u*run[2]]
export const fence={x:-.4,top:2.04,run,grip:{R:board(.16,1.91),L:board(-.38,1.93)}}
// Дворовый забор: ближний край короткий, чтобы не закрывать бойцов, дальний уходит вглубь арены.
function planks(base,side){
  const g=group(base),wood=[0xd58743,0xa9582a,0xc27336,0xb86a30],near=.66,far=-3.05,mid=(near+far)/2,long=near-far
  g.rotation.y=-TILT
  for(let j=0;j<13;j++){
    // Штакетина с острым верхом: по нему и видно, что это забор.
    const x=far+.24+j*.27,h=1.83+(j*7%5)*.02,p=group(g,x,0,.02),col=wood[(j*3)%4];p.rotation.z=((j*5%7)-3)*.005
    box(p,col,0,h/2+.02,0,.212,h,.08,.018);box(p,col,0,h+.01,0,.152,.152,.08,.014).rotation.z=pi/4
    for(const y of [.5,1.5])ball(g,0x4a3830,x,y,.065,.022,.022,.012)
    if(j%3===1)ball(g,0x7a4322,x+.03,.75+j%2*.4,.055,.035,.055,.008) // сучки
  }
  for(const y of [.5,1.5])box(g,0x71351e,mid,y,-.08,long,.17,.11,.02)
  for(const x of [far,near]){
    box(g,0x773d22,x,1.04,-.03,.2,2.08,.22,.03)
    box(g,brass,x,2.11,-.03,.25,.1,.28,.03)
  }
  // Предупреждение для курьеров висит на одном гвозде.
  const plate=group(g,-1.62,1.05,.085);plate.rotation.z=-.07
  box(plate,0x15161a,0,0,0,1.64,.59,.02,.008);lettering(plate,'dog',side,0,0,.013,1.6,.55);ball(plate,0xb9c2cc,0,.24,.02,.03)
  // Трава и вывороченная земля у низа.
  const tuft=[0x4f8a35,0x6aa844,0x3f7330]
  for(let j=0;j<26;j++){const x=far+.05+j*.137,b=link(g,tuft[j%3],[x,0,.1+j%3*.03],[x+((j*5%7)-3)*.03,.13+(j*3%5)*.035,.15+j%2*.05],.016);b.scale.x=b.scale.z=1}
  for(let j=0;j<9;j++)ball(g,j%2?0x5a3d28:0x4a3122,far+.2+j*.4,.02,.1,.2,.06,.13)
  return g
}
