import {studio,SPREAD} from './studio.js'
import {T,pi,clamp,smooth,group,add,box,ball,tube,lit,sign} from './model.js'
import {arena} from './arenas.js'
import {pastaFinish} from './kitchen.js'
import {duckFinish} from './homestudio.js'
import {fighter,aimAt} from './fighters.js'
import {effects} from './fx.js'
import {crowd} from './crowd.js'
import {pipeline,puddle,lens} from './post.js'
import {sway} from './volny.js'
import {drawHud} from './hud.js'
import {pairUp} from './bot.js'
import {heroes,stages,ring,crash} from './rules.js'
import {petals} from './yanchik.js'
import {chips} from './nastya.js'
import {brew,leaves} from './kabany.js'
import {shards,parkingOf} from './larek.js'
import {crumbs} from './hotdogs.js'
import {scrap,runway} from './booth.js'
import {clay,panes} from './stunts.js'
import {foam,neon} from './ult.js'
import {moves} from './moves.js'
import {finales} from './finales.js'
import {sceneOf} from './cues.js'
import {things} from './gear.js'
import {kulisy} from './kulisy.js'
import {mood,footing} from './svet.js'

const canvas=document.querySelector('#world'),hud=document.querySelector('#hud')
const calm=Pult.settings.calm,GAP=ring.home,{lerp}=T.MathUtils
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const camera=new T.PerspectiveCamera(33,16/9,.06,72)
const cast=group(new T.Scene()),fighters=[],sets=[],home=[-GAP,GAP] // home — где бойцы стоят сейчас
const colors=pairUp(Pult.players).map(p=>p.color),fx=effects(cast,colors,calm)
const gear=things(cast)
const post=pipeline(renderer),pool=puddle(renderer)
// Затемнение за бойцами на время суперудара.
const veil=add(cast,new T.Mesh(new T.PlaneGeometry(60,30),new T.MeshBasicMaterial({color:0x05040c,transparent:true,opacity:0,depthWrite:false})),0,4,-1.7)
const steps=footing(cast) // тени под стопами
const scenery=kulisy(cast,calm) // свой фон у каждого супера
let current,quality=2,sluggish=0
function resize(force){
  const limit=[1280,1600,1920][quality],width=Math.min(limit,Math.round(canvas.clientWidth*devicePixelRatio))
  if(!width||width===canvas.width&&force!==true)return
  const height=Math.round(width*9/16),sharp=Math.min(1920,Math.round(canvas.clientWidth*devicePixelRatio))
  renderer.setSize(width,height,false);post.resize(width,height,quality);pool.resize(width,height,quality>1&&post.rich)
  hud.width=sharp;hud.height=Math.round(sharp*9/16)
  if(current)render(current)
}
window.addEventListener('resize',resize);resize()

/* ---------- отражения на пластике: маленькая комната из светящихся панелей ---------- */
const rooms=new Map()
function surroundings(name,[sky,floor,left,right,top]){
  if(!rooms.has(name)){
    const room=new T.Scene(),panel=(color,power,x,y,z,w,h,d)=>{
      const m=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power),side:T.DoubleSide}));m.position.set(x,y,z);room.add(m)
    }
    room.background=new T.Color(sky).multiplyScalar(.2)
    panel(floor,.22,0,-3,0,20,.1,20);panel(left,2.6,-7,2.4,1.5,.1,4.6,3);panel(right,2.6,7,2.4,1.5,.1,4.6,3)
    panel(top,2.2,0,7,1,6,.1,3);panel(0xffffff,1.7,2.4,3.6,8,2.4,1.5,.1);panel(sky,.6,0,1.5,-9,18,4,.1)
    const maker=new T.PMREMGenerator(renderer);rooms.set(name,maker.fromScene(room,.03).texture);maker.dispose()
  }
  return rooms.get(name)
}

function props(){
  const all=group(cast),carton=group(all),stamp=group(all),spray=group(all)
  box(carton,0xd3984b,0,0,0,1.982,1.871,1.854,.047)
  box(carton,0xffcf76,0,0,0,.338,1.893,1.881)
  sign(carton,'DHL',0,0,.949,1.357,.527,'#d91023','#ffcf00','900',true)
  box(stamp,0x552c25,0,0,0,2.254,.445,1.892,.086)
  box(stamp,0xb32c26,0,-.224,0,2.181,.097,1.881)
  tube(stamp,0x751727,0,.653,0,.195,.92,.376)
  ball(stamp,0xcd2830,0,1.126,0,.472,.323,.445)
  sign(stamp,'BEZAHLT',0,0,.957,1.616,.388,'#ffe9a4','#812017')
  const pasta=pastaFinish(all),duck=duckFinish(all)
  const debris=Array.from({length:52},(_,j)=>{
    const p=group(spray)
    const drop=ball(p,j%2?0x2daeea:0x9fe5fb,0,0,0,.066,.192,.066)
    const card=box(p,j%2?0xffcc00:0xff4226,0,0,0,.119,.182,.014)
    const paper=box(p,j%3?0xffefcf:0x97be92,0,0,0,.261,.351,.015)
    const noodle=box(p,j%2?0xffba24:0xffe154,0,0,0,.042,.38,.042)
    const crumb=j%3?box(p,0x2b2d36,0,0,0,.17,.17,.12):ball(p,0xffc81f,0,0,0,.05,.17,.02)
    return {p,drop,card,paper,noodle,crumb}
  })
  return (g,loss,move)=>{
    all.visible=g.phase==='result'&&g.fatal==='arena'&&!sceneOf('arena',null,null,g.stage)
    if(!all.visible)return
    const t=g.time-g.since-(g.stage===0?.09:.34),s=loss?-1:1,x=home[loss]
    const pier=g.stage===0,office=g.stage===2,kitchen=g.stage===3,room=g.stage===5
    carton.visible=g.stage===1;stamp.visible=office
    pasta(kitchen,x,t,move,calm);duck(room,x,s,t,move,calm)
    const crash=smooth((t-.18)/.536),escape=smooth((t-1.184)/1.52)
    if(pier){
      const f=clamp((t-.149)/1.186)
      move.pivot=1.48
      move.x=-.63*f;move.y=4*f*(1-f)*2.02-3.74*f**5;move.z=-6.67*f
      move.rz=calm?0:pi*1.92*f;move.ry=calm?0:f*4.85
      move.scale=1-smooth((f-.93)/.07)
    }else if(office){
      stamp.position.set(x,5.83-5.164*crash+smooth((t-1.17)/.565)*5.5,0)
      // Печать плющит соперника в блин и оставляет его на полу.
      move.flat=smooth((crash-.56)/.44)
    }else if(carton.visible){
      move.scale=1-smooth((crash-.53)/.47)
      carton.position.set(x-s*7*escape,5.4-4.457*crash+.29*Math.sin(pi*clamp((t-.712)/.45)),0)
      carton.rotation.y=calm?0:.36*crash+escape*pi
    }
    const time=(t-(pier?1.194:.66))
    spray.visible=time>=0&&time<2.6
    spray.position.set(pier?x-s*.71:x,pier ? 0.03:kitchen?1.44:1,pier?-5.34:.326)
    if(spray.visible)debris.forEach(({p,drop,card,paper,noodle,crumb},j)=>{
      drop.visible=pier;paper.visible=office;card.visible=carton.visible
      noodle.visible=kitchen;crumb.visible=room
      const u=time/(1.3+(j%8)*.16),a=j*2.4,r=(.86+j%7*.514)*u
      p.position.set(Math.sin(a)*r,4*u*(1-u)*(1.6+j%9*.26)-u*.965,Math.cos(a)*r)
      p.rotation.set(u*4+a,u*3,a+u*5)
      p.scale.setScalar((calm ? 0.54:1)*(1-smooth((u-.71)/.32)))
    })
  }
}
const animateProps=props()
const bow=finales(cast,colors,{...fx,jolt:v=>{jolt=Math.max(jolt,v);kick=Math.max(kick,v*.7)}})

/* ---------- что показать на каждое событие боя ---------- */
const scraps=[
  {colors:[0x8f5f38,0xb98352,0xffc46b],shape:[.05,.3,.07]},
  {colors:[0xcf9450,0xe8b26a,0xffcc00,0xd41020],shape:[.24,.2,.02]},
  {colors:[0xfff6dc,0xf1e3b8,0xffffff,0x97be92],shape:[.26,.36,.012]},
  {colors:[0xffc333,0xffe78a,0xffa726],shape:[.036,.23,.036]},
  {colors:[0xd9772a,0xb8551f,0xe0a03a,0x7d4a22],shape:[.2,.17,.012]},
  {colors:[0x2b2d36,0x3a3d48,0x1f2027,0xffc81f],shape:[.15,.15,.1]},
  {colors:[0x5c5854,0x3d3b3a,0x8a7f74,0x9a5a2a],shape:[.13,.07,.11]}
]
const tints={voviko:0x6fb0ff,pashaMini:0xd98a2b,vovikoMini:0x8fd0ff,dimosMini:0xff5fb0,yanchikMini:0xff7fae,nastyaMini:0xff4030,iraMini:0xffdf8a,albinaMini:0x9dff8a,pashaMid:0xff9a3a,vovikoMid:0xff5fa0,dimosMid:0x5f9bff,yanchikMid:0xbfe8ff,nastyaMid:0xffb23c,iraMid:0xe8ecf4,albinaMid:0xff9fc0}
// Куда вытянута вспышка: прямой, хук сбоку, апперкот, удар вниз.
const ways={right:s=>[s,.06],left:s=>[s*.9,.42],up:s=>[s*.32,1],down:s=>[s*.7,-.75]}
const gust={at:new T.Vector3(),age:9,force:0} // от сильного удара по кадру расходится сдвинутый воздух
let kick=0,twist=0,jolt=0,streaks=0,landing=null // landing — когда и где приземлится ларёк Янчика, Субару или стойка DiMos и где пробьёт пол забор Паши. live — считаем по часам картинки: бой стоит на крупном плане
const slammed=[-9,-9],slid=[0,0] // когда боец влетел спиной в край и насколько край сейчас держит его тело
const at=new T.Vector3(),tip=new T.Vector3()
function react(g,e,rigs){
  const by=e.by===undefined?null:rigs[e.by],to=e.to===undefined?null:rigs[e.to],set=sets[g.stage],heat=scraps[g.stage]
  const dir=e.by?-1:1
  if(e.type==='hit'){
    const prop=/Mi(ni|d)$/.test(e.name)
    const limb={R:'R',L:'L',rf:'rf',head:'head'}[by.trail]??'R'
    // Искра встаёт между ударом и телом соперника, чуть ближе к камере.
    at.copy((e.name==='pasha'&&e.last?by.guest.spots.rf:by.spots[limb])());tip.copy(to.spots[e.dir==='up'||e.power?'head':'chest']())
    at.lerp(tip,.45);at.z=Math.max(at.z,.2)+.35
    if(e.name==='dimos')at.set(tip.x-dir*.36,tip.y,.55)
    if(e.name==='albina')at.set(tip.x-dir*.36,tip.y-.3,.62)
    if(e.name==='ira')at.set(tip.x-dir*.36,tip.y-.2,.55)
    if(prop)at.set(tip.x-dir*(e.name==='dimosMini'&&e.heavy?-.3:.2),e.name==='vovikoMini'?to.hip-.2:tip.y+(e.name==='yanchikMini'?.4:0),.6)
    if(e.name==='voviko')at.set(tip.x-dir*.2,tip.y+.35,.7) // окна падают на голову, а не вылетают из его кулака
    if(e.dir==='down'&&e.kind==='swipe')at.y=e.heavy?.5:Math.min(at.y,to.hip+.3)
    // Мини и средний бьют вещью: общая жёлтая вспышка только прячет её, поэтому она слабее и в цвет приёма.
    const size=(e.last?3.4:e.heavy?2.1:e.light?1.05:1.6)*(prop?.45:e.name==='yanchik'?.55:e.name==='voviko'?.5:1),color=e.name==='ira'?neon[e.n]:tints[e.name]??(['dimos','yanchik','nastya','ira'].includes(e.name)?0xff478b:0xffb23c)
    if(e.toss){at.copy(tip).setX(tip.x-dir*.35);at.z=.6;gear.strike(e.by,g.time);const {c,s}=gear.crumbs[e.toss-1];fx.debris(at.x,at.y,.5,22,c,s,1)}
    g.fighters[e.to].flash=g.real
    if((!calm||e.heavy)&&!/^ira/.test(prop?e.name:''))fx.burst(at.setX(at.x-dir*(e.dir==='up'?.05:.14)),size*.72*(calm ? 0.6:1)*(e.name==='nastya'?.5:e.name==='ira'?.55:1),{way:ways[e.dir]?.(dir)??[dir,.1],color:e.name==='ira'?neon[e.n]:tints[e.name]??colors[e.by],force:e.last?1:e.heavy?.6:0,span:e.last?.24:e.heavy?.2:.15}) // у Анастейши вспышка вдвое меньше: за ней не было видно когтей
    fx.shower(at,dir,prop?8:e.last?46:e.heavy?26:e.light?6:12,color,e.last?1.5:e.heavy?1.2:.9)
    fx.light(at,color,prop?.12:e.last?.3:e.heavy?.2:.12)
    if(!e.light)fx.sweat(at,dir,e.last?16:e.heavy?9:4)
    if(e.heavy||e.last){
      const x=to.spots.feet().x
      if(!prop)fx.wave(at,e.last?4.2:2.1,color,e.last?.4:.26);fx.wave(at,e.last?5.4:3,0xffffff,.5,true);fx.puff(x,.2,e.last?22:10,e.last?1.7:1)
      fx.debris(x+dir*.4,.2,-.7,e.last?22:7,heat.colors,heat.shape,e.last?1.1:.75)
      set?.jolt?.(e.last?1:.5,g.round)
      gust.at.copy(at);gust.age=0;gust.force=e.last?1:.5
      if(e.power&&e.last)scenery.impact(e.by,colors[e.by],g.real)
    }
    kick=Math.max(kick,e.last?1:e.heavy?.62:e.light?.08:.2);twist=dir*(e.last?1:e.heavy?.6:.14)
    jolt=Math.max(jolt,e.last?1:e.heavy?.55:e.light?.07:.18);set?.people?.cheer(e.last?1.3:e.heavy?.7:e.light?.1:.24)
    // Букет разлетается лепестками.
    if(e.name==='yanchik'||g.fighters[e.by].hero==='yanchik'&&e.name==='up')fx.debris(tip.x,tip.y,.4,e.last?34:7,petals,[.13,.09,.02],e.last?1.3:.7)
    if(g.fighters[e.by].hero==='pasha'&&e.name==='up')fx.debris(tip.x-dir*.2,tip.y,.5,9,[0xffcc00,0xf2b800,0xd41020],[.2,.16,.015],.8) // посылка развалилась
    if(e.name==='yanchik')g.fighters[e.to].posied=g.time
    if(e.name==='nastya')fx.debris(tip.x,tip.y,.4,e.last?22:8,chips,[.1,.05,.02],1)
    const {id:foe}=g.fighters[e.to]
    if(e.name==='nastya')g.fighters[foe].clawed=g.time // царапины
    if(e.name==='nastyaMid'&&e.last)g.fighters[foe].shined=g.time // теперь фингал и у него
    if(e.name==='yanchikMini'){g.fighters[foe].planted=g.time;fx.debris(tip.x,tip.y+.3,.4,26,clay,[.17,.13,.05],1.1);fx.debris(tip.x,tip.y+.3,.5,10,petals,[.13,.09,.02],.9)}
    if(e.name==='nastyaMini')g.fighters[foe].tagged=g.time
    if(e.name==='pashaMini'||e.name==='yanchikMid'&&e.heavy)g.fighters[foe].tipsy=g.time
    if(e.name==='yanchikMid'&&e.heavy)g.fighters[foe].boozed=g.time
    if(e.name==='pashaMini')fx.debris(tip.x,tip.y-.1,.5,16,[0x6b3a12,0x8f5a1c,0xc98a2b],[.05,.1,.05],.8)
    if(e.name==='vovikoMini'){
      // Окатило из унитаза: капли во все стороны, на груди и лице мокрые кляксы.
      g.fighters[foe].dyed=[{at:g.time,n:1,col:0x8fd0ff},{at:g.time+.12,n:2,col:0xbfe6ff}];fx.debris(tip.x,to.hip,.6,30,[0x4fb4f0,0x9fdcff,0xe6f6ff],[.06,.11,.06],1.2);fx.sweat(at,dir,22)
    }
    if(e.name==='up'&&g.fighters[e.by].hero==='voviko')fx.debris(at.x,at.y,.5,7,[0x1546c4,0x6fa4ff,0xffffff],[.07,.07,.02],.7) // бутылка дзынькнула
    if(e.name==='voviko')fx.debris(tip.x,tip.y,.6,e.last?26:18,panes,[.2,.13,.015],1.2)
    if(e.name==='dimosMid'){fx.debris(tip.x,.8,.6,26,scrap,[.24,.12,.05],1.5);g.fighters[foe].memento={at:g.time,kind:'plate'}}
    if(e.name==='dimosMini'&&e.heavy){g.fighters[foe].memento={at:g.time,kind:'label'};fx.debris(tip.x,tip.y,.5,12,[0x1b1826,0xd73175,0x443c59],[.13,.1,.02],.8)}
    if(e.name==='dimos')for(let k=0;k<3;k++)fx.wave(at,2.4+k*1.3,[0xff388e,0x8e66ff,0x4feaff][k],.26+k*.12)
    if(e.name==='ira'&&!e.last)fx.puff(to.spots.feet().x,.2,7+5*e.n,.8) // саму волну рисует ult.js: кольца поверх неё только мешали
    if(e.name==='iraMini'){
      // Пиво в лицо: брызги во все стороны, пена стекает по голове.
      g.fighters[foe].foamed=g.time;g.fighters[foe].dyed=[{at:g.time,n:1,col:0xf2b23a}];fx.debris(tip.x,tip.y+.1,.5,34,foam,[.07,.1,.07],1.1);fx.sweat(at,dir,26)
      for(let j=0;j<12;j++){const a=j*.52;fx.dust.spawn(tip.x+Math.cos(a)*.2,tip.y+Math.sin(a)*.2,.55,Math.cos(a)*(.8+j%3*.4),.4+Math.sin(a),.2,0xfff3cf,.26+j%4*.07,.7,{drag:2.4,alpha:.7,fall:2})}
    }
    if(e.name==='iraMid'){if(!e.heavy)g.fighters[foe].stubbed=g.time;fx.debris(tip.x,tip.y,.5,e.heavy?20:6,e.heavy?[0x24324a,0xd9a26a,0xfff2c8]:[0xf6f1e6,0x6b4a2c],[.08,.12,.05],e.heavy?1:.6);fx.puff(tip.x,.3,4,.4,0xc9ccd4)}
    if(e.name==='albinaMini'){
      // Баночка разбилась: осколки, брызги и облако того же цвета.
      const col=brew(e.from,e.n),list=(g.fighters[foe].dyed??[]).filter(d=>d.n!==e.n);g.fighters[foe].dyed=[...list,{at:g.time,n:e.n,col}]
      fx.debris(tip.x,tip.y,.5,16,[col,col,0xffffff],[.09,.09,.06],.8);fx.light(at,col,.8);fx.wave(at,2,col,.3)
      for(let j=0;j<14;j++){const a=j*.45;fx.dust.spawn(tip.x+Math.cos(a)*.2,tip.y+Math.sin(a)*.2,.5,Math.cos(a)*(.6+j%3*.5),.5+Math.sin(a)*.8,Math.sin(a*2)*.4,col,.34+j%4*.1,.95,{drag:2,alpha:.5,grow:1.5})}
    }
    if(e.name==='yanchikMid'){fx.debris(tip.x,tip.y,.5,e.heavy?30:14,shards,[.12,.07,.015],e.heavy?1.2:.8);fx.sweat(at,dir,e.heavy?26:12)}
    if(e.name==='pashaMid'){fx.debris(tip.x,tip.y+.35,.5,e.heavy?30:14,crumbs,[.2,.024,.024],e.heavy?1.1:.7);if(e.heavy)g.fighters[foe].topped=g.time}
    if(e.name==='albinaMid'){fx.puff(tip.x,.3,6,.6,0xffffff);if(e.heavy)g.fighters[foe].veiled=g.time}
    if(e.name==='albina'){fx.debris(tip.x,tip.y-.3,.5,e.last?26:12,leaves,[.15,.08,.012],1.1);fx.puff(to.spots.feet().x,.3,12,1.3)}
    if(e.last&&e.name==='pasha')fx.debris(at.x,at.y,.3,30,[0xffc340,0xffe083,0xb5204e],[.24,.1,.03],1.4)
  }
  if(e.type==='block'){
    if(e.name==='yanchikMini'){at.copy(to.spots.R());fx.debris(at.x,at.y+.2,.5,22,clay,[.17,.13,.05],1)}
    at.copy(to.spots.R()).lerp(to.spots.L(),.5);at.z+=.4;to.shell?.hit(e.perfect)
    fx.burst(at,e.perfect?1.7:.72,{color:e.perfect?0xffc93a:colors[e.to],core:e.perfect?0xfff0b8:0xc9f6ff,way:[-dir,.15],force:e.perfect?.6:0});fx.wave(at,e.perfect?3.4:1.7,e.perfect?0xffd25d:colors[e.to],.3)
    fx.shower(at,-dir,e.perfect?26:9,e.perfect?0xffd25d:colors[e.to]);fx.light(at,e.perfect?0xffd25d:colors[e.to],e.perfect?.35:.16)
    kick=Math.max(kick,e.perfect?.5:.12);if(e.perfect)set?.people?.cheer(.6)
    // Супер в щит: щит трещит, но боец устоял.
    if(e.power){
      g.fighters[e.to].flash=g.real;jolt=Math.max(jolt,e.last?.6:.2);kick=Math.max(kick,e.last?.6:.2)
      if(e.last){fx.burst(at,1.7,{color:colors[e.to],core:0xffffff,way:[-dir,.1],force:1,span:.22});fx.wave(at,3.6,0x7fe0ff,.4);fx.shower(at,dir,24,0x8fe6ff,1.2);fx.puff(to.spots.feet().x,.2,12,1.1);set?.people?.cheer(.7)}
    }
  }
  if(e.type==='knock')scenery.impact(e.by,colors[e.by],g.real)
  // Влетел спиной в край арены: тело впечатывает в вещь, она гремит, из неё летит мелочь этой арены.
  if(e.type==='slam'){
    const s=e.to?1:-1;set?.edge.hit(e.to);set?.jolt?.(.6,g.round);slammed[e.to]=g.real;at.copy(to.spots.chest());fx.wave(at,2.6,colors[e.to],.3);fx.puff(to.spots.feet().x,.2,9,1)
    fx.debris(at.x+s*.7,at.y,.3,12,heat.colors,heat.shape,.8);jolt=Math.max(jolt,.55);kick=Math.max(kick,.4);g.fighters[e.to].flash=g.real;set?.people?.cheer(.8)
  }
  // Вещь упала, её подняли, бросили.
  if(e.type==='landed'&&g.thing){fx.puff(g.thing.x,.34,9,.9);fx.wave(at.set(g.thing.x,0,.34),1.8,0xffd25d,.4,true);jolt=Math.max(jolt,.22)}
  if(e.type==='picked'){at.copy(by.spots.R());fx.wave(at,1.7,0xffd25d,.32);fx.shower(at,dir,10,0xffd25d,.7);set?.people?.cheer(.4)}
  if(e.type==='dodge'&&e.fine){at.copy(by.spots.chest());fx.wave(at,3,0xffd25d,.4);fx.wave(by.spots.feet(),2.8,0xffd25d,.4,true);fx.light(at,0xffd25d,.6);kick=Math.max(kick,.35);set?.people?.cheer(.6)}
  // Сцепились: искры из-под рук, на каждое касание ещё.
  if(e.type==='clash'){at.set((home[0]+home[1])/2,2.05,.5);fx.burst(at,1.4);fx.wave(at,2.2,0xffffff,.3);fx.shower(at,1,16,0xffd25d);fx.shower(at,-1,16,0xffd25d);kick=.8;jolt=.6;set?.people?.cheer(1.2)}
  if(e.type==='tug'){at.set((home[0]+home[1])/2,2.05,.5);fx.shower(at,dir,3,colors[e.by],.7);jolt=Math.max(jolt,.16);set?.people?.cheer(.12)}
  if(e.type==='parted'){at.set((home[0]+home[1])/2,2.05,.5);fx.burst(at,2,{force:1,span:.24});fx.wave(at,4.4,0xffb23c,.4);fx.shower(at,dir,30,0xffb23c,1.3);kick=1;twist=dir;jolt=.9;if(to)g.fighters[e.to].flash=g.real;set?.people?.cheer(1.3)}
  if(e.type==='section')fx.wave(by.spots.feet(),2,0xffd25d,.4,true)
  if(e.type==='mini'||e.type==='mid'){fx.wave(by.spots.feet(),2.6,colors[e.by],.45,true);set?.people?.cheer(.4)}
  if(e.type==='mid'&&g.fighters[e.by].hero==='yanchik')landing=e.late?{at:g.time+.17,x:parkingOf(home[e.by],dir),z:-1}:{at:g.real+.17*moves.yanchikMid.prep/moves.yanchikMid.cut,x:parkingOf(home[e.by],dir),z:-1,live:true}
  if(e.type==='mid'&&g.fighters[e.by].hero==='dimos')landing=e.late?{at:g.time+.42,x:home[e.by]+dir*1.2,z:1}:{at:g.real+.42*moves.dimosMid.prep/moves.dimosMid.cut,x:home[e.by]+dir*1.2,z:1,live:true}
  if(e.type==='super'&&!e.late&&g.fighters[e.by].hero==='pasha')landing={at:g.real+.27,x:home[e.by]-dir*.4,z:.5,live:true} // забор Паши пробил пол
  if(e.type==='super'&&!e.late&&g.fighters[e.by].hero==='ira')landing={at:g.real+.42,x:home[e.by]-dir*.78,z:.5,live:true}
  if(e.type==='super'&&!e.late&&g.fighters[e.by].hero==='dimos')landing={at:g.real+.32,x:home[e.by],z:.7,live:true}
  if(e.type==='super'){fx.wave(by.spots.feet(),4,colors[e.by],.6,true);set?.people?.cheer(1)}
  if(e.type==='charged'){fx.wave(by.spots.chest(),2.8,0xffd25d,.5);fx.wave(by.spots.feet(),2.6,0xffd25d,.5,true)}
  if(e.type==='locked'){fx.wave(by.spots.feet(),3.4,colors[e.by],.5,true);fx.wave(by.spots.chest(),3,0xffffff,.35);fx.puff(by.spots.feet().x,.2,10,1)}
  if(e.type==='gong'||e.type==='result')set?.people?.cheer(e.fatal?1.5:.5)
  // Рывок: пыль из-под ног с той стороны, откуда сорвался. От края: оттолкнулся, и вещь за спиной качнулась.
  if(e.type==='dash')fx.puff(by.spots.feet().x-e.way*.3,.15,e.slung?14:7,e.slung?1.3:.9)
  if(e.slung){set?.edge.hit(e.by,.5);fx.wave(by.spots.chest(),2.6,colors[e.by],.35);kick=Math.max(kick,.25);set?.people?.cheer(.5)}
  // Поймал чужую руку: искра в ладони. Леща слышит вся арена.
  if(e.type==='catch'){at.copy(by.spots.L());at.z=Math.max(at.z,.2)+.35;fx.wave(at,2,0xffd25d,.3);fx.shower(at,dir,12,0xffd25d,.7);kick=Math.max(kick,.3)}
  if(e.type==='hit'&&e.name==='catch'){at.copy(to.spots.head());at.z=Math.max(at.z,.2)+.35;fx.wave(at,2.6,0xffffff,.25);fx.sweat(at,dir,10);jolt=Math.max(jolt,.4);twist=dir*.6;set?.people?.cheer(1)}
  if(e.type==='hit'&&e.running){fx.puff(by.spots.feet().x,.2,12,1.1);fx.wave(at,2.4,colors[e.by],.3);jolt=Math.max(jolt,.35)}
}

/* ---------- камера ---------- */
const eye=new T.Vector3(0,2,9.3),look=new T.Vector3(0,1.8,0),wantEye=new T.Vector3(),wantLook=new T.Vector3()
let shot='',fov=33
function direct(g,rigs,dr){
  const phase=g.phase,t=g.real,since=g.real-(g.sinceReal??0),x=fx.push,tall=rigs.some(r=>r.hip>1.4),pan=calm?0:Math.sin(.59*t)*.32
  let name=phase,speed=5,lens=33
  // В меню бойцы стоят справа, слева место для текста.
  if(phase==='menu'){wantEye.set(-1.86+pan*1.1,1.62+(calm?0:.16*Math.sin(.37*t)),9.9);wantLook.set(-2.06,1.74,0);speed=2.4}
  else if(phase==='pick'){wantEye.set(0,2.24,8.5);wantLook.set(0,1.98,0)}
  else if(phase==='select'){
    const kitchen=g.stage===3
    wantEye.set(calm?0:Math.sin(.54*t)*1.9,2.36,kitchen?15.6:13);wantLook.set(0,kitchen ? .925 : 1.0,0)
  }
  else{
    // Разошлись — камера отъезжает, чтобы в кадре были оба.
    wantEye.set(x+pan,1.86+apart*.1,(tall?9.35:8.9)+apart*1.15);wantLook.set(x,(tall?1.92:1.8)-.18*clamp(apart),0)
    const air=Math.max(...rigs.map(r=>r.lift));wantEye.z+=air*1.1;wantLook.y+=air*.26
    if(phase==='intro'&&!calm){const u=smooth(since/1.5);wantEye.set(x+4.4*(1-u),5.2-3.3*u,14.5-5.4*u);speed=30}
    // Мини и средний: сперва крупно герой с вещью, потом оба бойца теснее, потом чуть ближе к тому, кому досталось.
    const own=g.fighters.findIndex(f=>f.move&&!f.move.late&&moves[f.move.name]?.cam&&g.time-f.move.at<moves[f.move.name].hits.at(-1)[0]+(moves[f.move.name].cam.linger??.5)),close=g.cine&&g.real<g.cine.until&&g.cine.id===own
    if(own>=0&&!calm&&phase==='fight'){
      const s=own?-1:1,m=g.fighters[own].move,def=moves[m.name],hx=home[own],foe=home[1-own],{cam}=def,done=smooth((g.time-m.at-def.hits.at(-1)[0]+.06)/.22)
      if(close){const u=smooth((g.real-g.cine.at)/def.prep);wantEye.set(hx+s*((cam.x??1.1)-.25*u),cam.y??2.2,(cam.z??7.2)-.45*u);wantLook.set(hx+s*(cam.at??.45),(cam.look??0)+(cam.follow?rigs[own].spots.chest().y+.3:rigs[own].hip+.8),0);speed=10;lens=31;name='show'+own}
      else{const mid=(hx+foe)/2;wantEye.set(lerp(mid,foe,.34*done),1.95,lerp(tall?8.9:8.5,tall?8:7.5,done)+apart*(1.15-.5*done)+(cam.far??0));wantLook.set(lerp(mid,foe,.3*done),(tall?2.06:1.9)+(cam.up??0),0);speed=8;name='act'+own}
    }else if(g.cine&&g.real<g.cine.until&&!calm&&['albina','dimos','ira'].includes(g.fighters[g.cine.id].hero)){
      // Она присядет, а он крутит пульт: камера дальше и ниже, видно и голову, и кусты, и руки.
      const s=g.cine.id?-1:1,{hero}=g.fighters[g.cine.id],hx=home[g.cine.id],u=smooth((g.real-g.cine.at)/.8),dj=hero==='dimos'?1:0,box=hero==='ira'?smooth((g.real-g.cine.at-.05)/.35):0 // колонка Иры целиком в кадре, над плашкой
      wantEye.set(hx+s*(1.5-.6*u),2.1+.3*dj+.3*box,7.9-.7*u+2.5*dj+6.3*box);wantLook.set(hx+s*(.1+.35*box),2.1-.32*u+.3*dj+.36*box,0);name='cine'+g.cine.id;speed=9;lens=31
    }else if(g.cine&&g.real<g.cine.until&&!calm&&g.fighters[g.cine.id].hero!=='pasha'){
      // Крупный план на того, кто бьёт суперударом.
      const s=g.cine.id?-1:1,u=(g.real-g.cine.at)/.85,r=rigs[g.cine.id],hx=home[g.cine.id]
      const top=r.hip+1.12;wantEye.set(hx+s*(2.7-.5*u),top-.25,5.4-.55*u);wantLook.set(hx+s*.2,top+.06,0);name='cine'+g.cine.id;speed=9;lens=31
    }
    if(phase==='knock'){
      // Камера опускается к полу и провожает падающего, победитель остаётся в кадре.
      const loser=g.fighters[0].hp?1:0,u=smooth(since/1.9),s=loser?1:-1,c=rigs[loser].spots.chest()
      wantEye.set(x+s*(.2+1.5*u),1.5-.55*u,8.9-1.1*u);wantLook.set(x+s*(.35+.75*u),Math.max(1.35,1.1+c.y*.35)+(tall?.3:0),0);name='knock';speed=7
      // Нокаут как повтор по телевизору: крупно от пола, потом сверху сбоку и только потом общий план.
      if(!calm&&since<1.25){
        const one=since<.62,k=one?since/.62:(since-.62)/.63,to=rigs[loser].spots.head()
        // Голова держится между шкалами и крупной надписью, как бы высоко он ни взлетел.
        if(one){wantEye.set(to.x-s*(1.5+.25*k),.7,5.5-.3*k);wantLook.set(to.x-s*.45,to.y-.12,0)}
        else{wantEye.set(s*Math.min(sets[g.stage].edge.room,s*c.x+2.3-.3*k),c.y+1.5-.2*k,6.3);wantLook.set(c.x-s*.55,c.y-.1,0)}
        name=one?'ko1':'ko2';speed=20
      }
    }
    if(phase==='clash'){wantEye.set(x+pan*2,1.7,tall?7.7:7.2);wantLook.set(x,tall?2:1.86,0);speed=6;lens=31}
    // Паша лезет через забор, за ним Юля: оба поднимаются на 4,7, поэтому камера дальше и смотрит выше, чтобы головы не ушли под шкалы.
    const climber=rigs.findIndex(r=>r.climbing)
    if(climber>=0){const s=climber?1:-1;wantEye.set(x+s*.75,2.3,12.2+apart*1.1);wantLook.set(x+s*.75,2.72,0);name='fight';speed=7}
    // За пультом Дима вскидывает руки, Ира сидит высоко на колонке: им тоже нужно место под шкалами.
    if(phase==='fight'&&name==='fight'&&g.fighters.some(f=>['dimos','ira'].includes(f.move?.name)&&g.time-f.move.at<moves[f.move.name].dur)){const onTop=g.cine&&g.real<g.cine.until&&g.fighters[g.cine.id].hero==='ira',club=onTop?1:Math.max(...rigs.map(r=>r.club));wantEye.z=Math.max(wantEye.z,10.6+.9*club);wantLook.y+=.3+.42*club}
    // Субару длинная: отъезжаем и сдвигаемся так, чтобы влезли и багажник, и соперник.
    const driver=rigs.findIndex(r=>r.driving)
    if(driver>=0&&!calm){
      const s=driver?-1:1,dist=Math.abs(home[1]-home[0]),tail=home[driver]+s*(runway(dist)-3.3),nose=home[1-driver]+s*1.1,mid=(tail+nose)/2
      wantEye.set(mid,2.4,Math.max(12.4,Math.abs(nose-tail)/1.054+.4));wantLook.set(mid,2.3,0);speed=14
    }
    if(phase==='trace'){wantEye.set(x+pan*1.4,2.05,10.9);wantLook.set(x,tall?2.12:2,0)}
    if(phase==='result'){
      const w=g.winner,age=g.time-g.since
      if(w){
        const s=w.id?-1:1,hx=home[w.id]
        const own=bow.cam
        if(own){
          // Добивание бойца: камеру ведёт сама сцена, под конец она уходит к победителю. wide — какая доля пути остаётся сцене, чтобы высокий реквизит не ушёл из кадра.
          const late=own.stay?0:(1-own.wide)*smooth((age-g.reveal+.15)/.8);name='own'+own.cut;wantEye.copy(own.eye);wantLook.set(...own.look)
          wantEye.lerp(tip.set(hx+s*1.2,1.7,7.8),late);wantLook.lerp(at.set(hx+s*.2,rigs[w.id].hip+(w.hero==='yanchik'?.92:.72),0),late)
        }else if(g.fatal){
          // Сначала видны оба, под конец камера уходит к победителю.
          const focus=Math.sin(clamp(age/3)*pi)*-s*-1,late=smooth((age-2.9)/.9),pier=g.stage===0
          wantEye.set(x+focus*1.3,1.95+Math.abs(focus)*(pier?1.9:.7),9.2);wantLook.set(x+focus*1.0,1.8,0)
          wantEye.lerp(tip.set(hx+s*1.2,1.7,7.8),late);wantLook.lerp(at.set(hx+s*.2,rigs[w.id].hip+(w.hero==='yanchik'?.92:.72),0),late)
        }else{
          const u=smooth((age-.5)/.9)
          wantEye.lerp(tip.set(hx+s*1.2,1.7,7.8),u);wantLook.lerp(at.set(hx+s*.2,rigs[w.id].hip+(w.hero==='yanchik'?.92:.72),0),u)
        }
        speed=own?age<g.reveal?9:5:4.5
      }
    }
  }
  const cut=shot===''||shot!==name&&['menu','pick','select','intro','ko1','ko2','own1','own2','own3'].includes(name)||shot==='ko2'&&name==='knock'
  shot=name
  // При уменьшенном движении камера только плавно доезжает до места.
  const k=cut?1:1-Math.exp(-dr*(calm?2.4:speed))
  eye.lerp(wantEye,k);look.lerp(wantLook,k);fov+=(lens-fov)*k
  camera.position.copy(eye);camera.up.set(0,1,0)
  const shake=calm?0:jolt*jolt*.17
  camera.position.x+=shake*Math.sin(t*71);camera.position.y+=shake*Math.sin(t*83+1)
  tip.copy(look);tip.x+=shake*.7*Math.sin(t*64+2);tip.y+=shake*.7*Math.sin(t*91)
  camera.lookAt(tip)
  if(!calm)camera.rotateZ(twist*kick*.028)
  camera.fov=fov-(calm?0:kick*2.6);camera.updateProjectionMatrix();camera.updateMatrixWorld()
}

/* ---------- кадр ---------- */
fx.push=0 // середина между бойцами
let clock=0,real=0,apart=0 // apart — насколько они дальше обычного
const view={spots:[{x:0,y:0},{x:0,y:0}],faces:{}}
function build(g,f,i){
  const bank=fighters[i]??=new Map()
  if(!bank.has(f.hero)){
    const root=group(cast),rig=fighter(root,i,f.player.color,f.hero)
    root.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true})
    bank.set(f.hero,Object.assign(rig,{lift:0}))
  }
  for(const [id,rig] of bank)rig.root.visible=id===f.hero
  return bank.get(f.hero)
}
function place(stage){
  if(!sets[stage]){
    const s=sets[stage]=arena(stage)
    // Всё прозрачное, что стоит далеко (небо, луна, холмы, деревья, вывеска), рисуем первым: иначе оно закрашивает дым, пыль и стекло перед собой. Между собой порядок прежний.
    s.scene.traverse(o=>{if(o.material?.transparent&&o.getWorldPosition(at).z<-15)o.renderOrder-=20})
    s.scene.environment=surroundings(stage,[[0xff6f7c,0x5a2638,0xff7a3c,0x5fd0ff,0xffd9c0],[0x7f9cc4,0x3a4250,0xffc257,0x7fdcff,0xeaf6ff],[0xffd59a,0x5b4636,0xffb45e,0x8fd8ff,0xfff2d8],[0xb5b6d7,0x354fff,0x7291ff,0xffbf93,0xe3fff9],[0x4a5f94,0x2a2c38,0xff9440,0xffcf8a,0xdcebff],[0x8a96a8,0x2c2d33,0xcfdcf0,0xf2e6d2,0xe8eef8],[0x2c3a66,0x1c1c20,0x9fb8ff,0xffd9a0,0xc4d4ff]][stage])
    if(![3,5,6].includes(stage))s.people=crowd(s.scene,stage,colors)
  }
  return sets[stage]
}
// Цвет кадра: у каждой арены свой.
function grade(stage){
  const [shade,tint]=stage==='pick'?[[.94,.95,1.08],[1.03,1,.97]]:[[[.95,.9,1.1],[1.05,1,.94]],[[.9,.97,1.1],[1.05,1.01,.92]],[[.95,.97,1.02],[1.04,1.01,.94]],[[.9,.91,1.14],[1.03,1,.99]],[[.86,.95,1.16],[1.04,1.01,.95]],[[.93,.97,1.07],[1.03,1.01,.98]],[[.88,.95,1.14],[1.04,1.01,.95]]][stage]
  lens.shade.value.set(...shade);lens.tint.value.set(...tint)
}
function headshot(rig,i,environment,fov=27){
  const n=192,studio=new T.Scene(),pivot=group(studio),figure=group(pivot),target=new T.WebGLRenderTarget(n,n,{samples:4}),lens=new T.PerspectiveCamera(fov,1,.1,20),parent=rig.root.parent
  studio.environment=environment
  add(studio,new T.HemisphereLight(0xffffff,0x9a7a80,1.3));add(studio,new T.DirectionalLight(0xfff0dc,2.1),i?2:-2,4,6)
  figure.add(rig.root);rig.calmFace();studio.updateMatrixWorld(true);at.copy(rig.spots.head())
  // Голова на портрете всегда стоит ровно, что бы боец сейчас ни делал: поворачиваем вокруг неё всю фигуру.
  if(rig.still){pivot.quaternion.copy(rig.still).multiply(rig.head.getWorldQuaternion(new T.Quaternion()).invert());pivot.position.copy(at);figure.position.copy(at).negate();studio.updateMatrixWorld(true)}
  lens.position.set(at.x+(i?-1:1)*1.5,at.y+.12,3.1);lens.lookAt(at.x+(i?-1:1)*.04,at.y-.02,at.z);lens.updateMatrixWorld()
  const back=renderer.getClearAlpha();renderer.setClearAlpha(0);renderer.setRenderTarget(target);renderer.clear();renderer.render(studio,lens)
  const raw=new Uint8Array(n*n*4);renderer.readRenderTargetPixels(target,0,0,n,n,raw);renderer.setRenderTarget(null);renderer.setClearAlpha(back)
  parent.add(rig.root);rig.root.updateMatrixWorld(true);target.dispose()
  const card=document.createElement('canvas');card.width=card.height=n
  const c=card.getContext('2d'),img=c.createImageData(n,n)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const a=((n-1-y)*n+x)*4,b=(y*n+x)*4
    for(let k=0;k<3;k++)img.data[b+k]=255*Math.pow(raw[a+k]/255,1/2.2)
    img.data[b+3]=raw[a+3]
  }
  c.putImageData(img,0,0);return card
}
const aim=(x,y,z,tx,ty,tz)=>{camera.position.set(x,y,z);camera.lookAt(tx,ty,tz);camera.fov=33;camera.updateProjectionMatrix();camera.updateMatrixWorld()}
// Портреты для ряда бойцов и открытки арен снимаем до начала: потом экраны открываются без заминки.
export function prepare(g){
  const still={x:0,y:0,z:0,rx:0,ry:0,rz:0,scale:1,flat:0},stand={...g,phase:'pick',time:1,real:1}
  stagePick(g);view.roster={}
  const {scene}=sets.pick
  const heap=[...gear.all(),scenery.all,...fx.shaped]
  // Сначала собираем всё, потом разом отдаём шейдеры видеокарте: по одному она собирала бы их дольше.
  for(const {id} of heroes)for(const f of g.fighters)build(g,{...f,hero:id},f.id)
  // Лампа вспышек ездит вместе с бойцами, а от числа ламп зависит каждый шейдер. Поэтому арены готовим и снимаем сразу с ней, а бойцов со всеми вещами приёмов ещё и под светом арены: он у всех арен устроен одинаково.
  const all=stages.map((_,i)=>place(i)),home=fx.lamp.parent
  for(const s of all){s.scene.add(fx.lamp);post.warm(s.scene,camera)}
  // Края арены впервые выходят только в бою, на открытках их нет: картинки с них отдаём видеокарте заранее.
  for(const s of all)for(const e of s.edge.groups)e.traverse(o=>{if(o.material?.map)renderer.initTexture(o.material.map)})
  post.warm(cast,camera,all.at(-1).scene);home.add(fx.lamp);scene.add(cast);post.warm(scene,camera)
  for(const {id} of heroes){
    const pair=g.fighters.map((f,i)=>{
      const rig=build(g,{...f,hero:id},i);rig.update({...f,hero:id},stand,i?SPREAD:-SPREAD,still,aimAt(id,GAP*2));rig.root.updateMatrixWorld(true);rig.still=rig.head.getWorldQuaternion(new T.Quaternion());return rig
    })
    view.roster[id]=headshot(pair[0],0,scene.environment)
    // Синяк и пластырь тоже показываем заранее: иначе их шейдеры собирались бы в миг первого нокаута, когда переснимается портрет.
    pair[1].update({...g.fighters[1],hero:id,hp:9},{...stand,phase:'fight'},SPREAD,still,aimAt(id,GAP*2));pair[1].root.updateMatrixWorld(true);if(id===heroes[0].id)headshot(pair[1],1,scene.environment)
    // Каждый один раз выходит на подиум: шейдеры готовятся сейчас, и экран бойцов открывается без заминки.
    for(const r of pair)for(const o of r.spare)o.visible=true
    for(const o of heap)o.visible=true
    scene.add(cast);aim(0,2.24,8.5,0,1.98,0);post.render(scene,camera)
    for(const r of pair)for(const o of r.spare)o.visible=false
    for(const o of heap)o.visible=false
  }
  // У теней свои шейдеры, и готовит их только настоящий кадр: один раз ставим под свет арены всех сразу, камера смотрит мимо.
  const spare=[...heap,...fighters.flatMap(bank=>[...bank.values()].flatMap(r=>[r.root,...r.spare]))],shown=spare.map(o=>o.visible)
  for(const o of spare)o.visible=true
  all.at(-1).scene.add(cast);aim(0,90,0,0,99,1);renderer.setRenderTarget(null);renderer.render(all.at(-1).scene,camera)
  spare.forEach((o,k)=>{o.visible=shown[k]})
  cast.removeFromParent()
  view.cards=stages.map((_,stage)=>{
    const set=place(stage),card=document.createElement('canvas');set.scene.add(fx.lamp);card.width=560;card.height=315
    set.tick(1.2,0);set.people?.step(1.2,0)
    if(stage===3)aim(2.4,2.65,7.2,-.55,1.55,-1.8)
    else if(stage===4)aim(-2.4,2.5,4.4,-3.6,1.9,-9)
    else if(stage===5)aim(-.5,2.1,5.6,-.75,1.95,-4)
    else if(stage===6)aim(-.2,2,7.4,.7,2.75,-4)
    else aim(.6,2.3,10.4,0,2.15,-1)
    grade(stage);pool.render(set.scene,camera);post.render(set.scene,camera)
    card.getContext('2d').drawImage(canvas,0,0,560,315);return card
  })
  home.add(fx.lamp)
}
function stagePick(g){
  if(!sets.pick){sets.pick=studio(g.fighters);sets.pick.scene.environment=surroundings('pick',[0x2a2c48,0x181828,colors[0],colors[1],0xfff0dc])}
}
export function render(g){
  const dg=Math.max(0,g.time-clock),dr=Math.min(.12,Math.max(0,g.real-real));clock=g.time;real=g.real;current=g
  const phase=g.phase,pick=phase==='pick',lineup=phase==='select'
  const rigs=g.fighters.map((f,i)=>build(g,f,i))
  if(pick)stagePick(g)
  // Соперника ещё не выбрали: его место пустое.
  if(pick&&g.solo&&!g.fighters[0].locked)rigs[1].root.visible=false
  const set=pick?sets.pick:place(g.stage),{scene}=set
  if(cast.parent!==scene)scene.add(cast)

  // Бойцы: место на арене, поза, движение в фаталити.
  const [a,b]=g.fighters,posed=pick||lineup,cut=phase==='intro'||posed
  for(const i of [0,1])home[i]=pick?(i?1:-1)*SPREAD:lineup?(i?1:-1)*1.75:g.fighters[i].x
  // Чуть отстаёт от края: там за спиной уже кончаются декорации.
  fx.push+=((posed?0:(a.x+b.x)/2*.86)-fx.push)*(cut?1:1-Math.exp(-dr*5))
  apart+=(Math.max(0,posed?0:home[1]-home[0]-GAP*2)-apart)*(cut?1:1-Math.exp(-dr*4))
  const moves=[0,1].map(()=>({x:0,y:0,z:0,rx:0,ry:0,rz:0,scale:1,flat:0})),loser=g.winner?.id===0?1:0
  animateProps(g,loser,moves[loser]);bow.update(g,home,moves,calm,dg)
  // Спиной в край: тело доезжает до самой вещи и отскакивает.
  for(const i of [0,1]){const a=g.real-slammed[i];if(a>=0&&a<.42&&phase!=='result')moves[i].x-=(calm?.2:.46)*(a<.05?a/.05:1-smooth((a-.09)/.33))}
  g.fighters.forEach((f,i)=>{
    // Нокаут у края: влетает спиной в вещь и сползает по ней. Кто просто упал рядом, тот в неё упирается, а не проходит насквозь.
    const {root}=rigs[i],hurt=set.edge&&f.react&&(['fight','knock','clash'].includes(phase)||phase==='result'&&!g.fatal),age=hurt?g.time-f.react.at:0,wall=hurt&&f.react.wall
    if(wall){const {y,act}=set.edge.slump(rigs[i],f.hero,age);moves[i].x=0;moves[i].y+=y;moves[i].act=act}
    root.position.x=0;rigs[i].update(f,g,home[i],moves[i],aimAt(g.fighters[1-i].hero,Math.min(3.2,home[1]-home[0]),home[1]-home[0]))
    root.updateMatrixWorld(true)
    const aside=hurt?set.edge.keep(rigs[i],f,i,age,wall?Math.max(.001,clamp(age/crash)):0):0
    slid[i]=wall||cut||Math.abs(aside)>=Math.abs(slid[i])-.004?aside:aside+(slid[i]-aside)*Math.exp(-dr*7) // поднимается: возвращается на своё место плавно
    if(slid[i]){root.position.x=slid[i];root.updateMatrixWorld(true)}
    rigs[i].lift=Math.max(0,rigs[i].spots.chest().y-rigs[i].hip-.7)
  })
  bow.after(rigs)
  // Портреты для полос здоровья снимаем один раз, пока бойцы стоят спокойно.
  // Побитый боец побит и на портрете: переснимаем, пока время стоит на ударе.
  if(lineup||['intro','fight','knock'].includes(phase))g.fighters.forEach((f,i)=>{
    const key=i+f.hero,hurt=lineup?0:rigs[i].wound
    if(view.faces[key]?.hurt===hurt||view.faces[key]&&phase==='fight'&&g.real>=g.stop)return
    view.faces[key]=headshot(rigs[i],i,scene.environment,33);view.faces[key].hurt=hurt
  })
  while(g.events.length)react(g,g.events.shift(),rigs)
  // Края стоят, пока идёт бой: в меню их место занимает текст, а в добивания заезжают тележка, автобус и лента склада.
  set.edge?.step(dr,calm?0:g.real,['intro','fight','knock','clash'].includes(phase)||phase==='result'&&!g.victor,scenery.closed,phase!=='result'||!g.fatal?0:bow.cam?.cut?2:1)
  if(phase==='intro')gear.clear();gear.step(g,rigs,calm)

  // Следы ударов и сияние заряженного бойца.
  const flow=Math.max(dg,dr*.25)
  g.fighters.forEach((f,i)=>{
    const {spots,trail}=rigs[i],pairs={R:['elbow','R'],L:['elbowL','L'],rf:['knee','rf']}[trail]
    if(pairs&&!calm){at.copy(spots[pairs[0]]());tip.copy(spots[pairs[1]]());fx.trails[i].step(flow,at,tip,.15)}
    else fx.trails[i].step(flow,null,null,.15)
    const fire=f.energy===100&&phase==='fight'
    if(dr>0&&!calm&&(fire||f.rage&&phase==='fight')&&Math.random()<dr*(fire?34:16)){
      const p=spots.feet(),a=Math.random()*7
      fx.glows.spawn(p.x+Math.cos(a)*.62,.1+Math.random()*1.4,Math.sin(a)*.5,0,1.4+Math.random()*1.6,0,fire?0xffb02e:0xff3b22,.1+Math.random()*.12,.7,{drag:.3})
    }
    if(phase==='intro'&&dg>0&&g.time-g.since>.78&&g.time-dg-g.since<=.78){fx.puff(home[i],.2,14,1.3);fx.wave(spots.feet(),2.6,f.player.color,.5,true);jolt=.5;set.people?.cheer(.6)}
    if(f.react?.name==='super'||f.react?.name==='fall'){
      const a=g.time-f.react.at,land=f.react.name==='super'?.62:.7
      if(a>=land&&a-dg<land){fx.puff(spots.chest().x,.1,20,1.6);jolt=Math.max(jolt,.6);set.jolt?.(.5,g.round)}
    }
  })
  if(landing&&(landing.live?g.real:g.time)>=landing.at){fx.puff(landing.x,landing.z,22,1.6);jolt=Math.max(jolt,.8);set.jolt?.(.6,g.round);landing=null}
  // Ноутбук Вовико дымится.
  for(const [i,f] of g.fighters.entries())if(phase==='fight'&&f.move?.name==='voviko'&&dg>0&&g.time-f.move.at>.36&&Math.random()<dg*70){
    const q=rigs[i].spots.L();fx.dust.spawn(q.x+(i?-1:1)*(.2+Math.random()*.3),q.y+.75,q.z+.05,(i?-1:1)*(.15+Math.random()*.4),1.5+Math.random(),-.4,0x4a4e5a,.14+Math.random()*.14,.75,{drag:.8,alpha:.6,grow:1.8})
  }
  // Ира выпускает дым: густая струя изо рта долетает до лица соперника, где бы он ни стоял, и там остаётся. Пока окурок у него на лбу, он тоже дымит.
  for(const [i,f] of g.fighters.entries())if(phase==='fight'&&dg>0){
    const s=i?-1:1
    if(f.move?.name==='iraMid'&&g.time-f.move.at>.06&&g.time-f.move.at<.42)for(let k=Math.ceil(dg*110);k--;){const q=rigs[i].spots.lips(),face=rigs[1-i].spots.lips(),way=Math.abs(face.x-q.x)+.3;fx.dust.spawn(q.x+s*.12,q.y,q.z+.08,s*way*(2+1.35*Math.sqrt(Math.random())),(face.y-q.y)*2.6-.3+Math.random()*1.1,.3+Math.random()*1.3,Math.random()<.4?0xffffff:0xe4e9f4,.2+Math.random()*.22,.8+Math.random()*.5,{drag:3,alpha:.5,grow:2.6})}
    if(g.time-(f.stubbed??-9)<1&&Math.random()<dg*26){const q=rigs[i].spots.head();fx.dust.spawn(q.x-s*-.3,q.y+.35,q.z+.8,s*.4,.9+Math.random()*.6,0,0xffffff,.1+Math.random()*.08,.9,{drag:1,alpha:.55,grow:2.2})}
  }
  // Жар в воздухе, как на обложке.
  if(!pick&&g.stage<3&&dr>0&&Math.random()<dr*(calm?5:15)){
    const c=[0xff9a48,0xffc35a,0xffe2a8][g.stage]
    fx.glows.spawn((Math.random()-.5)*10,Math.random()*.6,-2.6+Math.random()*4.4,(Math.random()-.5)*.6,.5+Math.random()*.7,0,c,.03+Math.random()*.045,3.6,{drag:0})
  }
  if(phase==='result'&&g.winner)set.people?.cheer(.75)
  fx.step(flow,renderer.domElement.height,Math.max(flow,dr*.6))
  set.tick(calm?0:g.real,dr);set.people?.step(calm?g.real*.4:g.real,dr)

  kick*=Math.exp(-dr*7.5);jolt*=Math.exp(-dr*6)
  direct(g,rigs,dr);scenery.step(g,rigs,camera,dr);const film=phase==='result'&&!!g.fatal;mood(scene,scenery.theme,scenery.power,film);steps.step(rigs,!pick&&!film) // добивания сняты под свой свет: их не трогаем
  const cine=g.cine&&g.real<g.cine.until?smooth((g.real-g.cine.at)/.14):0
  const busy=g.fighters.some(f=>f.move&&f.move.name===f.hero&&g.time-f.move.at<(f.hero==='dimos'?.5:.7))?1:0
  streaks+=((cine?1:busy*.75)-streaks)*(1-Math.exp(-dr*12))
  // Ира включила клуб: фон уходит в темноту, а бас толкает кадр.
  const disco=Math.max(...rigs.map(r=>r.club)),thud=Math.max(...rigs.map(r=>r.beat))*disco
  veil.material.color.setRGB(lerp(.0015,.012,disco),lerp(.0012,.002,disco),lerp(.0037,.04,disco));veil.material.opacity=Math.max(.72*streaks*(1-scenery.power),.84*disco);veil.visible=veil.material.opacity>.007;veil.position.x=fx.push
  lens.blur.value=calm?0:kick*.09+cine*.035;lens.split.value=calm?0:kick*.013;lens.dim.value=.45*streaks
  const focus=g.cine&&cine?g.cine.id:null
  at.set(focus===null?fx.push:home[focus],1.9,0).project(camera);lens.at.value.set(clamp(at.x*.5+.5),clamp(at.y*.5+.5))
  // Дальний план чуть размыт: бойцы отделяются от декораций. На выборе арены всё резкое, там смотрят на место.
  lens.focus.value=-tip.set(fx.push,1.2,0).applyMatrix4(camera.matrixWorldInverse).z
  lens.soft.value+=((lineup||pick?0:cine?9:phase==='knock'?6.5:3.4)-lens.soft.value)*(1-Math.exp(-dr*7))
  grade(pick?'pick':g.stage)
  if(disco>0){lens.tint.value.lerp(tip.set(1.06,.8,1.2),disco*(calm?.4:.35+.4*thud));lens.shade.value.lerp(tip.set(.95,.78,1.35),disco*.7)}
  sway(camera,lens.ripple.value);lens.wide.value=camera.aspect
  if(!calm&&gust.age<.34&&lens.ripple.value.w<.003){const u=(gust.age+=dr)/.34;tip.copy(gust.at).project(camera);lens.ripple.value.set(tip.x*.5+.5,tip.y*.5+.5,.05+.6*u,.016*gust.force*Math.max(0,1-u))}
  if(!pick)pool.render(scene,camera)
  post.render(scene,camera)

  g.fighters.forEach((f,i)=>{
    at.copy(rigs[i].spots.head()).project(camera);if(at.z>1)return // улетел за камеру: реплика остаётся там, где его видели последний раз
    view.spots[i].x=Math.max(170,Math.min(1750,(at.x*.5+.5)*1920));view.spots[i].y=Math.max(250,(.5-at.y*.5)*1080)
  })
  view.streaks=streaks*(1-scenery.power) // у супера со своим фоном лишние линии не нужны
  view.thing=g.thing?.down?(at.set(g.thing.x,1.25,.34).project(camera),{x:(at.x*.5+.5)*1920,y:(.5-at.y*.5)*1080}):null
  drawHud(hud,g,view)
  // Слабый компьютер: снижаем качество, но не скорость боя.
  if(dr>0&&g.lag){
    sluggish=g.lag>.0245?sluggish+1:Math.max(0,sluggish-2)
    if(sluggish>150&&quality>0){quality--;sluggish=0;resize(true)}
  }
}
