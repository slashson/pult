import {studio,SPREAD} from './studio.js'
import {T,pi,clamp,smooth,group,add,box,ball,tube,lit,sign} from './model.js'
import {arena} from './arenas.js'
import {pastaFinish} from './kitchen.js'
import {cartFinish} from './lidl.js'
import {duckFinish} from './homestudio.js'
import {postFinish} from './street.js'
import {fighter,aimAt} from './fighters.js'
import {effects} from './fx.js'
import {crowd} from './crowd.js'
import {pipeline,puddle,lens} from './post.js'
import {drawHud} from './hud.js'
import {pairUp} from './bot.js'
import {heroes,stages,ring} from './rules.js'

const canvas=document.querySelector('#world'),hud=document.querySelector('#hud')
const calm=Pult.settings.calm,GAP=ring.home
const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const camera=new T.PerspectiveCamera(33,16/9,.06,72)
const cast=group(new T.Scene()),fighters=[],sets=[],home=[-GAP,GAP] // home — где бойцы стоят сейчас
const colors=pairUp(Pult.players).map(p=>p.color),fx=effects(cast,colors,calm)
const post=pipeline(renderer),pool=puddle(renderer)
// Затемнение за бойцами на время суперудара.
const veil=add(cast,new T.Mesh(new T.PlaneGeometry(60,30),new T.MeshBasicMaterial({color:0x05040c,transparent:true,opacity:0,depthWrite:false})),0,4,-1.7)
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
  const pasta=pastaFinish(all),cart=cartFinish(all),duck=duckFinish(all),post=postFinish(all)
  const debris=Array.from({length:52},(_,j)=>{
    const p=group(spray)
    const drop=ball(p,j%2?0x2daeea:0x9fe5fb,0,0,0,.066,.192,.066)
    const card=box(p,j%2?0xffcc00:0xff4226,0,0,0,.119,.182,.014)
    const paper=box(p,j%3?0xffefcf:0x97be92,0,0,0,.261,.351,.015)
    const noodle=box(p,j%2?0xffba24:0xffe154,0,0,0,.042,.38,.042)
    // Покупки: апельсины, банки, пачки и бутылки.
    const food=[()=>ball(p,0xff8a1c,0,0,0,.13),()=>tube(p,0xd0202a,0,0,0,.08,.22),()=>box(p,0xffd21a,0,0,0,.24,.3,.1),()=>tube(p,0x2f8a45,0,0,0,.04,.36,.07)][j%4]()
    const crumb=j%3?box(p,0x2b2d36,0,0,0,.17,.17,.12):ball(p,0xffc81f,0,0,0,.05,.17,.02)
    const grit=box(p,[0x5c5854,0x3d3b3a,0x77736c][j%3],0,0,0,.16+j%4*.04,.09,.14)
    return {p,drop,card,paper,noodle,food,crumb,grit}
  })
  return (g,loss,move)=>{
    all.visible=g.phase==='result'&&g.fatal
    if(!all.visible)return
    const t=g.time-g.since-(g.stage===0?.09:.34),s=loss?-1:1,x=home[loss]
    const pier=g.stage===0,office=g.stage===2,kitchen=g.stage===3,lidl=g.stage===4,room=g.stage===5,road=g.stage===6
    carton.visible=g.stage===1;stamp.visible=office
    pasta(kitchen,x,t,move,calm);cart(lidl,x,s,t,move,calm);duck(room,x,s,t,move,calm);post(road,x,s,t,move,calm)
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
    const time=(t-(pier?1.194:road?.78:.66))
    spray.visible=time>=0&&time<2.6
    spray.position.set(pier?x-s*.71:x,pier ? 0.03:road?.1:kitchen?1.44:1,pier?-5.34:.326)
    if(spray.visible)debris.forEach(({p,drop,card,paper,noodle,food,crumb,grit},j)=>{
      drop.visible=pier;food.visible=lidl;paper.visible=office;card.visible=carton.visible
      noodle.visible=kitchen;crumb.visible=room;grit.visible=road
      const u=time/(1.3+(j%8)*.16),a=j*2.4,r=(.86+j%7*.514)*u
      p.position.set(Math.sin(a)*r,4*u*(1-u)*(1.6+j%9*.26)-u*.965,Math.cos(a)*r)
      p.rotation.set(u*4+a,u*3,a+u*5)
      p.scale.setScalar((calm ? 0.54:1)*(1-smooth((u-.71)/.32)))
    })
  }
}
const animateProps=props()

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
let kick=0,twist=0,jolt=0,streaks=0
const at=new T.Vector3(),tip=new T.Vector3()
function react(g,e,rigs){
  const by=e.by===undefined?null:rigs[e.by],to=e.to===undefined?null:rigs[e.to],set=sets[g.stage],heat=scraps[g.stage]
  const dir=e.by?-1:1
  if(e.type==='hit'){
    const limb={R:'R',L:'L',rf:'rf'}[by.trail]??'R'
    // Искра встаёт между ударом и телом соперника, чуть ближе к камере.
    at.copy((e.name==='pasha'&&e.last?by.guest.spots.rf:by.spots[limb])());tip.copy(to.spots[e.dir==='up'||e.power?'head':'chest']())
    at.lerp(tip,.45);at.z=Math.max(at.z,.2)+.35
    if(e.name==='dimos')at.set(tip.x-dir*.36,tip.y,.55)
    if(e.dir==='down'&&e.kind==='swipe')at.y=e.heavy?.5:Math.min(at.y,to.hip+.3)
    const size=e.last?3.8:e.heavy?2.3:e.light?1.1:1.75,color=e.name==='dimos'?0xff478b:0xffb23c
    g.fighters[e.to].flash=g.real
    if(!calm||e.heavy)fx.flash(at,size*(calm ? 0.6:1),0xffffff)
    fx.spray(at,dir,e.last?46:e.heavy?26:e.light?6:12,color,e.last?1.5:e.heavy?1.2:.9)
    fx.light(at,color,e.last?1:e.heavy?.75:.32)
    if(!e.light)fx.sweat(at,dir,e.last?16:e.heavy?9:4)
    if(e.heavy||e.last){
      const x=to.spots.feet().x
      fx.ring(at,e.last?4.2:2.1,color,e.last?.4:.26);fx.ring(at,e.last?5.4:3,0xffffff,.5,true);fx.puff(x,.2,e.last?22:10,e.last?1.7:1)
      fx.debris(x+dir*.4,.2,-.7,e.last?22:7,heat.colors,heat.shape,e.last?1.1:.75)
      set?.jolt?.(e.last?1:.5,g.round)
    }
    kick=Math.max(kick,e.last?1:e.heavy?.62:e.light?.08:.2);twist=dir*(e.last?1:e.heavy?.6:.14)
    jolt=Math.max(jolt,e.last?1:e.heavy?.55:e.light?.07:.18);set?.people?.cheer(e.last?1.3:e.heavy?.7:e.light?.1:.24)
    if(e.last&&e.name==='pasha')fx.debris(at.x,at.y,.3,30,[0xffc340,0xffe083,0xb5204e],[.24,.1,.03],1.4)
  }
  if(e.type==='block'){
    at.copy(to.spots.R()).lerp(to.spots.L(),.5);at.z+=.4
    fx.flash(at,e.perfect?3:1.3,e.perfect?0xffe27a:0x9fe8ff);fx.ring(at,e.perfect?3.4:1.7,e.perfect?0xffd25d:0x7fe0ff,.3)
    fx.spray(at,-dir,e.perfect?26:9,e.perfect?0xffd25d:0x8fe6ff);fx.light(at,e.perfect?0xffd25d:0x7fe0ff,.7)
    kick=Math.max(kick,e.perfect?.5:.12);if(e.perfect)set?.people?.cheer(.6)
    // Супер в щит: щит трещит, но боец устоял.
    if(e.power){
      g.fighters[e.to].flash=g.real;jolt=Math.max(jolt,e.last?.6:.2);kick=Math.max(kick,e.last?.6:.2)
      if(e.last){fx.flash(at,2.6,0x9fe8ff);fx.ring(at,3.6,0x7fe0ff,.4);fx.spray(at,dir,24,0x8fe6ff,1.2);fx.puff(to.spots.feet().x,.2,12,1.1);set?.people?.cheer(.7)}
    }
  }
  if(e.type==='super'){fx.ring(by.spots.feet(),4,colors[e.by],.6,true);set?.people?.cheer(1)}
  if(e.type==='charged'){fx.ring(by.spots.chest(),2.8,0xffd25d,.5);fx.ring(by.spots.feet(),2.6,0xffd25d,.5,true)}
  if(e.type==='locked'){fx.ring(by.spots.feet(),3.4,colors[e.by],.5,true);fx.ring(by.spots.chest(),3,0xffffff,.35);fx.puff(by.spots.feet().x,.2,10,1)}
  if(e.type==='mode'||e.type==='result')set?.people?.cheer(e.fatal?1.5:.5)
  // Рывок: пыль из-под ног с той стороны, откуда сорвался.
  if(e.type==='dash')fx.puff(by.spots.feet().x-e.way*.3,.15,7,.9)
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
    wantEye.set(calm?0:Math.sin(.54*t)*1.9,2.36,kitchen?15.6:11.6);wantLook.set(0,kitchen ? .925 : .84,0)
  }
  else{
    // Разошлись — камера отъезжает, чтобы в кадре были оба.
    wantEye.set(x+pan,1.86+apart*.1,(tall?9.35:8.9)+apart*1.15);wantLook.set(x,(tall?1.92:1.8)-.18*clamp(apart),0)
    const air=Math.max(...rigs.map(r=>r.lift));wantEye.z+=air*1.1;wantLook.y+=air*.26
    if(phase==='intro'&&!calm){const u=smooth(since/1.5);wantEye.set(x+4.4*(1-u),5.2-3.3*u,14.5-5.4*u);speed=30}
    if(g.cine&&g.real<g.cine.until&&!calm&&g.fighters[g.cine.id].hero!=='pasha'){
      // Крупный план на того, кто бьёт суперударом.
      const s=g.cine.id?-1:1,u=(g.real-g.cine.at)/.85,r=rigs[g.cine.id],hx=home[g.cine.id]
      const top=r.hip+1.12;wantEye.set(hx+s*(2.7-.5*u),top-.35,5-.55*u);wantLook.set(hx+s*.2,top-.12,0);name='cine'+g.cine.id;speed=9;lens=31
    }
    if(phase==='knock'){
      // Камера опускается к полу и провожает падающего, победитель остаётся в кадре.
      const loser=g.fighters[0].hp?1:0,u=smooth(since/1.9),s=loser?1:-1,c=rigs[loser].spots.chest()
      wantEye.set(x+s*(.2+1.5*u),1.5-.55*u,8.9-1.1*u);wantLook.set(x+s*(.35+.75*u),Math.max(1.35,1.1+c.y*.35)+(tall?.3:0),0);name='knock';speed=7
    }
    // Паша лезет через забор, за ним Юля: оба поднимаются на 4,7, поэтому камера дальше и смотрит выше, чтобы головы не ушли под шкалы.
    const climber=rigs.findIndex(r=>r.climbing)
    if(climber>=0){const s=climber?1:-1;wantEye.set(x+s*.75,2.3,12.2+apart*1.1);wantLook.set(x+s*.75,2.72,0);name='fight';speed=7}
    if(phase==='trace'){wantEye.set(x+pan*1.4,2.05,10.9);wantLook.set(x,tall?2.12:2,0)}
    if(phase==='result'){
      const w=g.winner,age=g.time-g.since
      if(w){
        const s=w.id?-1:1,hx=home[w.id]
        if(g.fatal){
          // Сначала видны оба, под конец камера уходит к победителю.
          const focus=Math.sin(clamp(age/3)*pi)*-s*-1,late=smooth((age-2.9)/.9),pier=g.stage===0
          wantEye.set(x+focus*1.3,1.95+Math.abs(focus)*(pier?1.9:.7),9.2);wantLook.set(x+focus*1.0,1.8,0)
          wantEye.lerp(tip.set(hx+s*1.2,1.7,7.4),late);wantLook.lerp(at.set(hx+s*.2,rigs[w.id].hip+.62,0),late)
        }else{
          const u=smooth((age-.5)/.9)
          wantEye.lerp(tip.set(hx+s*1.2,1.7,7.4),u);wantLook.lerp(at.set(hx+s*.2,rigs[w.id].hip+.62,0),u)
        }
        speed=4.5
      }
    }
  }
  const cut=shot===''||shot!==name&&['menu','pick','select','intro'].includes(name)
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
function headshot(rig,i,environment){
  const n=192,studio=new T.Scene(),target=new T.WebGLRenderTarget(n,n,{samples:4}),lens=new T.PerspectiveCamera(27,1,.1,20),parent=rig.root.parent
  studio.environment=environment
  add(studio,new T.HemisphereLight(0xffffff,0x9a7a80,1.3));add(studio,new T.DirectionalLight(0xfff0dc,2.1),i?2:-2,4,6)
  studio.add(rig.root);studio.updateMatrixWorld(true)
  at.copy(rig.spots.head());lens.position.set(at.x+(i?-1:1)*1.5,at.y+.12,3.1);lens.lookAt(at.x+(i?-1:1)*.04,at.y-.02,at.z);lens.updateMatrixWorld()
  const back=renderer.getClearAlpha();renderer.setClearAlpha(0);renderer.setRenderTarget(target);renderer.clear();renderer.render(studio,lens)
  const raw=new Uint8Array(n*n*4);renderer.readRenderTargetPixels(target,0,0,n,n,raw);renderer.setRenderTarget(null);renderer.setClearAlpha(back)
  parent.add(rig.root);target.dispose()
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
  // Сначала собираем всё, потом разом отдаём шейдеры видеокарте: по одному она собирала бы их дольше.
  for(const {id} of heroes)for(const f of g.fighters)build(g,{...f,hero:id},f.id)
  const all=stages.map((_,i)=>place(i));scene.add(cast)
  for(const s of [sets.pick,...all])post.warm(s.scene,camera)
  for(const {id} of heroes){
    const pair=g.fighters.map((f,i)=>{
      const rig=build(g,{...f,hero:id},i);rig.update({...f,hero:id},stand,i?SPREAD:-SPREAD,still,aimAt(id,GAP*2));rig.root.updateMatrixWorld(true);return rig
    })
    view.roster[id]=headshot(pair[0],0,scene.environment)
    // Каждый один раз выходит на подиум: шейдеры готовятся сейчас, и экран бойцов открывается без заминки.
    for(const r of pair)if(r.guest)r.guest.root.visible=true
    scene.add(cast);aim(0,2.24,8.5,0,1.98,0);post.render(scene,camera)
    for(const r of pair)if(r.guest)r.guest.root.visible=false
  }
  cast.removeFromParent()
  view.cards=stages.map((_,stage)=>{
    const set=place(stage),card=document.createElement('canvas');card.width=560;card.height=315
    set.tick(1.2,0);set.people?.step(1.2,0)
    if(stage===3)aim(2.4,2.65,7.2,-.55,1.55,-1.8)
    else if(stage===4)aim(-2.4,2.5,4.4,-3.6,1.9,-9)
    else if(stage===5)aim(-.5,2.1,5.6,-.75,1.95,-4)
    else if(stage===6)aim(-.2,2,7.4,.7,2.75,-4)
    else aim(.6,2.3,10.4,0,2.15,-1)
    grade(stage);pool.render(set.scene,camera);post.render(set.scene,camera)
    card.getContext('2d').drawImage(canvas,0,0,560,315);return card
  })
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
  animateProps(g,loser,moves[loser])
  g.fighters.forEach((f,i)=>{
    rigs[i].update(f,g,home[i],moves[i],aimAt(g.fighters[1-i].hero,Math.min(3.2,home[1]-home[0])))
    rigs[i].root.updateMatrixWorld(true)
    rigs[i].lift=Math.max(0,rigs[i].spots.chest().y-rigs[i].hip-.7)
  })
  // Портреты для полос здоровья снимаем один раз, пока бойцы стоят спокойно.
  if(lineup||phase==='intro')g.fighters.forEach((f,i)=>{if(!view.faces[i+f.hero])view.faces[i+f.hero]=headshot(rigs[i],i,scene.environment)})
  while(g.events.length)react(g,g.events.shift(),rigs)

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
    if(phase==='intro'&&dg>0&&g.time-g.since>.78&&g.time-dg-g.since<=.78){fx.puff(home[i],.2,14,1.3);fx.ring(spots.feet(),2.6,f.player.color,.5,true);jolt=.5;set.people?.cheer(.6)}
    if(f.react?.name==='super'||f.react?.name==='fall'){
      const a=g.time-f.react.at,land=f.react.name==='super'?.62:.7
      if(a>=land&&a-dg<land){fx.puff(spots.chest().x,.1,20,1.6);jolt=Math.max(jolt,.6);set.jolt?.(.5,g.round)}
    }
  })
  // Жар в воздухе, как на обложке.
  if(!pick&&g.stage<3&&dr>0&&Math.random()<dr*(calm?5:15)){
    const c=[0xff9a48,0xffc35a,0xffe2a8][g.stage]
    fx.glows.spawn((Math.random()-.5)*10,Math.random()*.6,-2.6+Math.random()*4.4,(Math.random()-.5)*.6,.5+Math.random()*.7,0,c,.03+Math.random()*.045,3.6,{drag:0})
  }
  if(phase==='result'&&g.winner)set.people?.cheer(.75)
  fx.step(flow,renderer.domElement.height)
  set.tick(calm?0:g.real,dr);set.people?.step(calm?g.real*.4:g.real,dr)

  kick*=Math.exp(-dr*7.5);jolt*=Math.exp(-dr*6)
  direct(g,rigs,dr)
  const cine=g.cine&&g.real<g.cine.until?smooth((g.real-g.cine.at)/.14):0
  const busy=g.fighters.some(f=>f.move&&f.move.name===f.hero&&g.time-f.move.at<.7)?1:0
  streaks+=((cine?1:busy*.75)-streaks)*(1-Math.exp(-dr*12))
  veil.material.opacity=.72*streaks;veil.visible=streaks>.01;veil.position.x=fx.push
  lens.blur.value=calm?0:kick*.09+cine*.035;lens.split.value=calm?0:kick*.013;lens.dim.value=.45*streaks
  const focus=g.cine&&cine?g.cine.id:null
  at.set(focus===null?fx.push:home[focus],1.9,0).project(camera);lens.at.value.set(clamp(at.x*.5+.5),clamp(at.y*.5+.5))
  grade(pick?'pick':g.stage)
  if(!pick)pool.render(scene,camera)
  post.render(scene,camera)

  g.fighters.forEach((f,i)=>{
    at.copy(rigs[i].spots.head()).project(camera)
    view.spots[i].x=Math.max(170,Math.min(1750,(at.x*.5+.5)*1920));view.spots[i].y=Math.max(250,(.5-at.y*.5)*1080)
  })
  view.streaks=streaks
  drawHud(hud,g,view)
  // Слабый компьютер: снижаем качество, но не скорость боя.
  if(dr>0&&g.lag){
    sluggish=g.lag>.0245?sluggish+1:Math.max(0,sluggish-2)
    if(sluggish>150&&quality>0){quality--;sluggish=0;resize(true)}
  }
}
