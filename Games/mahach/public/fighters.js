import * as Pavel from './pavel.js'
import * as Voviko from './voviko.js'
import * as DiMos from './dimos.js'
import * as Yanchik from './yanchik.js'
import * as Nastya from './nastya.js'
import * as Albina from './albina.js'
import * as Ira from './ira.js'
import * as Liza from './liza.js'
import {extra as walkOn} from './extras.js'
import {customLook,skinTone,fence,packet} from './portraits.js'
import {build,palm} from './body.js'
import {shape,bruise,plaster} from './sculpt.js'
import {T,pi,clamp,smooth,group,box,ball,lit,hoop,glow,shadow} from './model.js'
import {moves,reacts,sample,headstart,moment} from './moves.js'
import {holds,things as grabs,holdOf,align,gripOf,SIP} from './hvat.js'
import {suds,planted,stub} from './splash.js'
import {manner,enter,spring,span,tread} from './motion.js'
import {stunts,pricetag} from './stunts.js'
import {stains,hat} from './kabany.js'
import {wig} from './hotdogs.js'
import {souvenir} from './booth.js'
import {guardShell,fullPower} from './udar.js'
import {stage as sceneLight,heights,finish} from './svet.js'
// helper — двойник для чужого супера: та же Настя, но без приёмов и синяков.
export function fighter(root,i,color,hero,helper=false){
  const voviko=hero==='voviko',pasha=hero==='pasha',yulia=hero==='yulia',dimos=hero==='dimos',yanchik=hero==='yanchik',nastya=hero==='nastya',albina=hero==='albina',ira=hero==='ira',liza=hero==='liza',extraKit=walkOn(hero),cameo=yulia||liza||helper // cameo — не боец, живёт внутри чужого супера
  // Фигура бойца лежит у него в файле, чего там нет, берётся из body.js.
  const fig=build(extraKit?extraKit.figure:liza?Liza.figure:ira?Ira.figure:albina?Albina.figure:nastya?Nastya.figure:yanchik?Yanchik.figure:dimos?DiMos.figure:voviko?Voviko.figure:pasha?Pavel.figure:Pavel.friendFigure)
  const base=group(root),body=group(base),waist=group(body),head=group(waist,0,fig.head[0],.075);head.scale.setScalar(fig.head[1])
  if(voviko)Voviko.outfit(waist,head,i,color)
  const mat=extraKit?extraKit.skin:liza?Liza.skin:ira?Ira.skin:albina?Albina.glove:nastya?Nastya.skin:yanchik?Yanchik.skin:dimos?DiMos.skin:voviko?Voviko.skin:skinTone[hero]
  const props=extraKit?extraKit.outfit(waist,head,i):liza?Liza.outfit(waist,head,i,color):ira?Ira.outfit(waist,head,i,color):dimos?DiMos.outfit(waist,head,i,color):pasha||yulia?customLook(base,waist,head,hero,i,color):yanchik?Yanchik.outfit(waist,head,i,color):nastya?Nastya.outfit(waist,head,i,color):albina?Albina.outfit(waist,head,i,color):{}
  if(fig.neck){const w=fig.neck;shape(waist,fig.skin??mat,[[.6,w*1.7,w*1.3],[.78,w*1.35,w*1.15,.01],[.88,w,w,.025],[1,w*.94,w*.96,.045],[1.14,w,w,.05],[1.15,0,0,.05]])}
  if(nastya)Object.assign(props,{marks:[0,1].map(()=>Nastya.scratches(base)),nails:[]})
  if(yanchik)props.bouquet=Yanchik.bouquet(body,color)
  if(dimos){
    props.record=DiMos.record(body,i)
  }
  const arms=[],legs=[]
  for(const s of [-1,1]){
    const hand=group(body)
    const leg=extraKit?extraKit.leg(body):liza?Liza.leg(body):ira?Ira.leg(body):albina?Albina.leg(body):nastya?Nastya.leg(body):yanchik?Yanchik.leg(body):dimos?DiMos.leg(body,s,i):voviko?Voviko.coatLimbs(body,false):pasha?Pavel.leg(body):Pavel.friendLeg(body)
    const arm=extraKit?extraKit.arm(body):liza?Liza.arm(body):ira?Ira.arm(body,s):albina?Albina.arm(body,s):nastya?Nastya.arm(body,s):yanchik?Yanchik.arm(body,s):dimos?DiMos.sleeve(body,s,color):voviko?Voviko.coatLimbs(body,true,hand,s):pasha?Pavel.arm(body,s>0):Pavel.friendArm(body)
    const shoe=group(body)
    if(extraKit)extraKit.shoe(shoe)
    else if(dimos)DiMos.slipper(shoe)
    else if(nastya)Nastya.shoe(shoe)
    else if(albina)Albina.shoe(shoe)
    else if(ira)Ira.shoe(shoe)
    else if(liza)Liza.shoe(shoe)
    else if(yanchik)Yanchik.shoe(shoe)
    else if(voviko)Voviko.flightClub(shoe,i)
    else Pavel.shoe(shoe,yulia?{stripe:0xb5204e,line:0xffc42c}:{})
    palm(hand,{skin:mat,size:fig.hand,finger:fig.finger,slim:fig.slim,nail:fig.nail,side:-s})
    const {socket}=hand.userData // то, что лежит в кулаке, см. hvat.js
    if(voviko)socket.add(hand.userData.prop)
    if(ira){if(s>0)props.peace={visible:false};else props.mug=Ira.mug(socket)}
    if(nastya){props.nails.push(Nastya.nails(hand));if(s>0)props.file=Nastya.file(hand)}
    if(albina&&s>0)props.water=Albina.water(socket)
    if(pasha&&s>0){props.call={visible:false};props.packet=packet(base,i)}
    arms.push({s,hand,arm});legs.push({s,shoe,leg})
  }
  const shell=guardShell(body,color) // выгнутое поле с сотами, рисует udar.js
  const shade=shadow(base,0,.011,0,2.95,1.5,.84)
  const charge=glow(arms[1].hand,0xff9a22,.021,0,.285,1.51,.7)
  const {shout,mouth,grin}=head.userData
  const aura=fullPower(base) // полная шкала: круг и пламя у ног
  root.rotation.order='YXZ';body.rotation.order='ZYX';waist.rotation.order='ZXY'
  base.scale.x=i?-1:1
  const look=enliven(root,color)
  const extra=cameo?null:stunts(root,i,hero),tag=cameo?null:pricetag(root),stained=cameo?null:stains(root),veil=cameo?null:hat(root),mop=cameo?null:wig(root),froth=cameo?null:suds(root),bloom=cameo?null:planted(root),butt=cameo?null:stub(root),gash=cameo?null:Nastya.clawed(head),shiner=cameo?null:Liza.shiner(head),posy=cameo?null:Yanchik.posy(root),boozy=cameo?null:Yanchik.boozy(root),memento=cameo?null:souvenir(root),handAt=new T.Vector3(),otherAt=new T.Vector3(),lipsAt=new T.Vector3()
  // Юля Твикс живёт внутри Паши, Лиза внутри Насти, а внутри Вовико вторая Настя: они выходят только в чужих суперах.
  const pal=helper?null:{pasha:'yulia',nastya:'liza',voviko:'nastya'}[hero],guest=pal?fighter(group(root),i,color,pal,true):null,ally={hp:100,energy:0,guard:0,last:-9},stage={x:0,y:0,z:0,rx:0,ry:0,rz:0,scale:1,flat:0}
  let frown=0,raised=0 // брови
  let climbing=false,began=-9,plant=null,shift=0,rail=0 // plant — где в мире врыт забор, rail — где его верх для рук
  if(guest)guest.root.visible=false
  const comet=nastya&&!helper?Nastya.comet(base):null;let seen=0
  const hip=statures[hero]??1.166,reach=fig.arm,shin=hip*.5*fig.leg
  const gaze=voviko ? 0.834:.94,twist=yulia ? 1.02:.82
  const eyes=head.userData.eyes??[]
  const p={},from={},limbs={R:new T.Vector3(),L:new T.Vector3(),rf:new T.Vector3(),lf:new T.Vector3()}
  const rest={R:new T.Vector3(),L:new T.Vector3(),rf:new T.Vector3(),lf:new T.Vector3()}
  const old={R:new T.Vector3(),L:new T.Vector3(),rf:new T.Vector3(),lf:new T.Vector3()}
  const pelvis=new T.Vector3(),a3=new T.Vector3(),b3=new T.Vector3(),unroll=new T.Quaternion(),Q=new T.Quaternion(),P=new T.Quaternion()
  let stamp='',since=-9,spell=.05,trail=''
  // Живость поверх приёмов: way — своя манера бойца, foot — добавки к стопам. Пружины: squash сжимает тело, whip догоняет корпусом и головой, locks качает волосы.
  const way=manner[hero]??manner.yulia,foot={rf:new T.Vector3(),lf:new T.Vector3()},squash=spring(520,17),whip=spring(210,13),locks=spring(120,7.5),trailing=spring(95,8.5) // trailing — руки и одежда, доезжают последними
  shell.root.position.x+=way.wall
  const late={R:new T.Vector3(),L:new T.Vector3()},grip=[{to:'relax',k:0},{to:'relax',k:0}],wrist=new T.Vector3(),wring=[.45,.45];let struck=-9,begun=-9
  // Хват: чем занята каждая рука, см. hvat.js. hug — насколько кисть уже повёрнута по вещи, turned — как именно.
  const grips={R:gripOf(arms[1].hand),L:gripOf(arms[0].hand)},hug=[0,0],turned=[new T.Quaternion(),new T.Quaternion()],fore=new T.Vector3();let lately=-9,stash=0
  const stars=dizzy(root),drops=helper||cameo?null:sweat(root,{voviko:1.32,nastya:1.05,albina:1.16,ira:1.05}[hero]??1),wounds=cameo?null:bruises(head,hero)
  const ridden={x:0,y:0} // где Дима, пока он в машине
  let wound=0
  let before=-9,quiet=0,worn=0,went=0,pace=0,aloft=0,crown=0,rush=0,stung=null
  const leap={at:-9,way:1,k:0} // последний рывок: когда, вперёд 1 или назад −1, сколько от его позы сейчас видно
  // Точки для искр и следов в координатах арены.
  const spots={R:()=>arms[1].hand.localToWorld(a3.set(.12,0,0)),L:()=>arms[0].hand.localToWorld(a3.set(.12,0,0)),
    rf:()=>legs[1].shoe.localToWorld(a3.set(.26,.12,0)),lf:()=>legs[0].shoe.localToWorld(a3.set(.26,.12,0)),
    elbow:()=>arms[1].hand.localToWorld(a3.set(-.4,0,0)),elbowL:()=>arms[0].hand.localToWorld(a3.set(-.4,0,0)),
    knee:()=>legs[1].shoe.localToWorld(a3.set(-.36,.3,0)),head:()=>head.localToWorld(a3.set(0,.1,0)),
    chest:()=>waist.localToWorld(a3.set(0,.5,0)),lips:()=>lips(a3),feet:()=>base.localToWorld(a3.set(body.position.x,0,0))}
  // Юля: бежит из-за экрана, перелезает следом, прыгает на соперника и убегает обратно. x считаем от Паши, вперёд — к сопернику.
  function follow(a,g,pos,aim){
    guest.root.visible=a>=0
    if(a<0){ally.move=null;return}
    const jump=moves.pasha.hits[1][0]-.64,mount=rail-.72,hop=smooth((a-jump-.09)/.24),fly=clamp((a-jump-.33)/.31),land=smooth((a-jump-.7)/.32),away=clamp((a-2.12)/1)
    const over=T.MathUtils.lerp(mount,rail+.1,hop),near=T.MathUtils.lerp(over,aim.dist-1.05,fly)
    const x=T.MathUtils.lerp(near,-1.05,land)
    const run=clamp((a-.2)/(jump-.2)),spot=a<jump?T.MathUtils.lerp(mount-7.6,mount,run):x-away*away*9
    ally.walk=a<jump?1:away>0?1:0;ally.gait=ally.walk?spot*(away>0?-1:1)*2.6:0
    ally.rail=rail-spot;ally.move=a>=jump?{name:'ally',at:began+jump}:null
    ally.last=a>=jump+.6?began+jump+.6:-9
    stage.z=.3-.95*smooth(clamp(fly/.45))+.25*fly-.3*land+.9*away; // летит и садится за Пашей, чтобы не закрыть ему лицо
    stage.ry=-2.05*smooth((a-1.98)/.2) // поворачивается лицом к камере
    guest.update(ally,g,pos+(i?-1:1)*spot,stage,{...aim,dist:aim.dist-spot})
  }
  // Лиза: прибегает из-за спины Насти, та поднимает её за шкирку, кидает, Лиза бьёт и убегает обратно.
  // Ростом она 1,30 м: взрослая фигура, уменьшенная целиком (LITTLE).
  // Поднятой Лизой Настя прицеливается, как дротиком: Лиза всё время лежит боком к зрителю, головой к сопернику.
  const GRAB=.24,LIFT=.36,LOOSE=.735,LITTLE=.8,NAPE=[-.2,.93,-.19],SIDE=[.02,.74,-.37] // загривок и бок от её пояса: за капюшон берёт, на ладони держит
  const E2=new T.Euler(0,0,0,'ZYX'),fist=new T.Vector3(),chest=new T.Vector3(),spin3=new T.Vector3()
  let opened=-9,fled=-9,spun=0,hurry=0,loft=null // fled — когда приём сорвали, а spun — где тогда была Лиза; hurry — насколько Лиза торопится уйти, если соперник уже отвечает супером; loft — откуда её отпустили
  // Сдвиг тела, при котором её точка q (в её росте) попадёт в место at. Тело крутится вокруг пояса.
  const pin=(at,x,y,z)=>{
    E2.set(stage.rx,stage.ry,stage.rz);const h=guest.hip;spin3.set(x*LITTLE,(h+y)*LITTLE-h,z*LITTLE).applyEuler(E2)
    stage.x=at.x-spin3.x;stage.y=at.y-h-spin3.y;stage.z=at.z-spin3.z
  }
  // Приём сорвал чужой супер: Лиза шлёпается на ноги и удирает, а не пропадает из рук.
  function flee(a,g,pos,aim){
    const down=clamp(a/.22),go=Math.max(0,a-.26),spot=spun-9*go*go
    guest.root.visible=true;ally.move=null;ally.walk=go>0?1:0;ally.gait=-spot*3.2;stage.scale=LITTLE
    stage.x=0;stage.y=1.5*(1-down*down);stage.z=.7;stage.rx=stage.rz=0;stage.ry=-2.05*smooth(go/.12)
    guest.update(ally,g,pos+(i?-1:1)*spot,stage,{...aim,dist:9})
  }
  function hurl(run0,g,pos,aim){
    guest.root.visible=run0>=0
    if(run0<0){ally.move=null;comet.visible=false;if(g.time-fled<1.3)flee(g.time-fled,g,pos,aim);return}
    const calm=Pult.settings.calm,[[hit]]=moves.nastyaMid.hits
    const a=run0+hurry,dist=aim.far??aim.dist,run=clamp(a/GRAB),far=-1.15,fly=clamp((a-LOOSE)/(hit-LOOSE)),land=smooth((a-hit-.02)/.12),away=clamp((a-1.62)/.95)
    const spot=a<GRAB?T.MathUtils.lerp(-7.4,far,run):a<LOOSE?far:dist-.98-away*away*(dist+7)
    ally.walk=a<GRAB?1:away>0?1:0;ally.gait=ally.walk?spot*(away>0?-1:1)*3.2:0;spun=spot
    ally.move=a>=GRAB?{name:'liza',at:began+GRAB,age:a-GRAB}:null
    const held=smooth((a-GRAB)/.07)*Number(a<LOOSE),up=smooth((a-LIFT-.01)/.08),u=smooth((a-LIFT-.02)/.1),shake=calm?0:1
    stage.scale=LITTLE;stage.rx=stage.ry=stage.rz=0;comet.visible=false
    if(a<GRAB){stage.x=stage.y=0;stage.z=.5}
    else if(a<LOOSE){
      // Висит лицом к зрителю и качается маятником, потом ложится головой к сопернику: ею целятся, как дротиком.
      stage.rx=(-1.45+.1*shake*Math.sin(a*30))*up;stage.ry=T.MathUtils.lerp(-1.05,-pi/2,u);stage.rz=(1-up)*.14*Math.sin(a*34)
      fist.copy(limbs.R).applyEuler(body.rotation).add(body.position).setX(fist.x-spot);pin(fist,...NAPE.map((v,k)=>T.MathUtils.lerp(v,SIDE[k],up)))
      stage.x*=held;stage.y*=held;stage.z=T.MathUtils.lerp(.5,stage.z,held)
      chest.set(0,(guest.hip+.7)*LITTLE-guest.hip,0).applyEuler(E2);loft=[stage.x+chest.x+spot,stage.y+guest.hip+chest.y,stage.z+chest.z]
    }else{
      // Летит боком к зрителю, кулаками вперёд, и встаёт на ноги уже у соперника.
      const [x0,y0,z0]=loft??[.4,2.6,.4],k=1-land,e=fly*(1.25-.25*fly),wob=calm?0:.05*Math.sin(a*46)*k
      stage.rx=(-1.42+wob)*k;stage.ry=-pi/2*k-2.05*smooth((a-1.5)/.16)
      chest.set(T.MathUtils.lerp(x0,dist-1.42,e),T.MathUtils.lerp(y0,aim.head-.16,e)+1.3*fly*(1-fly),T.MathUtils.lerp(z0,.3,e))
      pin(chest.setX(chest.x-spot),0,.7,0);stage.x*=k;stage.y*=k;stage.z=T.MathUtils.lerp(.35+.6*away,stage.z,k)
      // Хвост за ней: видно, откуда и куда летит.
      const tail=calm?0:smooth(fly/.2)*(1-smooth((a-hit)/.07))
      if(tail>.01){const long=Math.min(2.3,.5+e*Math.abs(dist-1.4-x0));comet.visible=true;comet.position.set(chest.x+spot-.5-long/2,chest.y-.04,chest.z-.25);comet.scale.set(long,1.15,1);comet.material.opacity=tail}
    }
    guest.update(ally,g,pos+(i?-1:1)*spot,stage,{...aim,dist:(dist-spot)/LITTLE,head:aim.head/LITTLE,chest:aim.chest/LITTLE,belly:aim.belly/LITTLE})
  }
  // Настя на помощь: выскакивает из-за спины сидящего Вовико, бьёт джеб и убегает обратно.
  const POP=.34
  function rescue(a,g,pos,aim){
    guest.root.visible=a>=POP
    if(a<POP){ally.move=null;return}
    const dist=aim.far??aim.dist,[[hit]]=moves.vovikoMid.hits,u=clamp((a-POP)/(hit-POP)),land=smooth((a-hit-.08)/.16),away=clamp((a-1.55)/1)
    const spot=T.MathUtils.lerp(-.62,dist-1.12,u**1.35)-away*away*(dist+7)
    ally.walk=away>0?1:0;ally.gait=-ally.walk*spot*2.6;ally.move={name:'rescue',at:began+POP,age:a-POP}
    stage.y=(-1.9*(1-u)**3+1.3*u*(1-u)+.24*u)*(1-land)
    stage.z=-.62+.62*smooth((u-.25)/.6)-.8*away
    stage.ry=2.05*smooth((a-1.45)/.16)
    guest.update(ally,g,pos+(i?-1:1)*spot,stage,{...aim,dist:dist-spot,head:aim.head-stage.y})
  }
  // Секунда приёма для помощника: пока идёт крупный план, он уже двигается.
  const clockOf=(name,g=now)=>g.time-began<0?-1:moment(moves[name],g.time-began+(g.fighters[i].move?.at===began?headstart(moves[name],g,i):moves[name].prep))
  // Следующий крупный план останавливает бой: помощник не застывает в кадре, а убегает по обычным часам. from — с какой секунды ему уже пора.
  const hasten=(run,from,g)=>{if(run>from&&g.cine&&g.real<g.cine.until)hurry+=Math.min(.05,Math.max(0,g.real-seen));seen=g.real;return run+hurry}
  let now=null
  const GRIP=new T.Vector3(.39,-.86,.34).setLength(SIP) // кулак с айкосом держит так, чтобы конец стика был в губах
  const lips=v=>{head.updateWorldMatrix(true,false);return head.localToWorld(v.set(0,...head.userData.lips??[-.26,.5]))}
  function update(f,g,pos,move,aim){
    const t=g.time,calm=Pult.settings.calm,phase=g.phase,pick=phase==='pick';now=g
    let m=f.move&&(moves[hero+f.move.name[0].toUpperCase()+f.move.name.slice(1)]??moves[f.move.name]),age=m?f.move.age??t-f.move.at:0 // age даёт хозяин, если помощник живёт по его часам
    if(age>=(m?.dur??0))m=null
    const show=age+headstart(m,g,i) // часы картинки: на крупном плане идут, хотя бой стоит
    let r=f.react&&reacts[f.react.name],hurt=r?t-f.react.at:0
    if(hurt>=(r?.dur??0))r=null
    const guard=smooth((f.guard-t)*8)*Number(f.guard>t)
    const {act}=move // поза из добивания, см. finales.js
    const beaten=phase==='trace'&&g.victor!==f, // проиграл матч: еле стоит и ждёт добивания
      winner=phase==='result'&&g.winner===f&&!act
    const entry=phase==='intro'?g.time-g.since:9

    // Слой 1: стойка. Бойцы пружинят, переступают и дышат.
    for(const c of ['x','y','h','yaw','lean','turn','roll','nod','look','rs','ls','limp','bx','by','fx','fy'])p[c]=0 // bx by, fx fy — шаг задней и передней ногой, когда шатнуло
    const pose={p,R:rest.R,L:rest.L,rf:foot.rf.set(0,0,0),lf:foot.lf.set(0,0,0),t:(calm?t*.35:t)+i*1.3,calm},foot2=lead=>lead?foot.lf:foot.rf // двое одинаковых бойцов качаются не в такт
    let stride=null // фаза шага, если на бой выходят шагом
    const beat=t*5.4+i*1.7,bounce=calm?0:Math.abs(Math.sin(beat))*.055,wave=Math.sin(t*4+i*2.7)*(calm ? 0.012:.03)
    if(pick){
      p.yaw=.225-twist+.067*Math.sin(1.7*t+i);p.h=wave
      const near=[-.546,yulia ? 0.348:voviko ? 0.52:.173,.34]
      rest.R.set(voviko?-.134:near[0],near[1],voviko ? 0.678:near[2]);rest.L.set(voviko ? 0.562:.619,voviko ? 0.32:.208,voviko ? 0.678:.35)
      if(dimos){
        const groove=calm?0:Math.sin(t*11.35)
        p.nod=.055*groove;p.lean=.035*groove;p.look=.09
        rest.R.set(-.54,.41+.067*groove,.43);rest.L.set(.576,.12,.343)
      }
      if(yanchik)rest.R.set(-.2,.36,.62)
      if(nastya){rest.R.set(-.62,1.06+.02*Math.sin(t*2),.5);rest.L.set(.8,.42,.42)}
      if(albina){rest.R.set(-.5,.24,.5);rest.L.set(.62,.24,.42)}
      if(ira){rest.R.set(-.62,1.22+.02*Math.sin(t*2.4),.56);rest.L.set(.7,.5+.03*Math.sin(t*2.4+1),.5)}
      const cheer=f.locked?smooth((g.real-(f.lockedAt??-9))/.22):0
      // Кулак вверх, сбоку от головы: лицо должно быть видно.
      rest.R.lerp(a3.set(dimos?-.6:yanchik?-.72:-.9,yanchik?1.2:1.6,.3),cheer);rest.L.lerp(a3.set(.7,.6,.4),cheer*.6)
      p.y=calm?0:cheer*Math.max(0,Math.sin(Math.min(1,(g.real-(f.lockedAt??0))/.5)*pi))*.32
    }else{
      const fighting=phase==='fight'||phase==='intro'||phase==='knock'||phase==='menu'||phase==='clash'
      p.x=fighting&&!calm?.1*Math.sin(t*1.9+i*2.1)+.05*Math.sin(t*3.3+i):0
      p.h=wave*.6-(calm?0:.03)+bounce*.6-(f.rage&&fighting ? 0.05:0)
      p.lean=-.07-(f.rage&&fighting ? 0.1+.02*Math.sin(t*13):0)
      p.yaw=.05*Math.sin(t*2.3+i*3)
      rest.R.set(.5+.03*Math.cos(t*4),.64+.05*Math.sin(beat+.6),.44);rest.L.set(.76,.98+.045*Math.sin(beat),-.34)
      // Своя манера бойца. Постоял без дела, развлекается по-своему.
      if(fighting&&!beaten){
        way.stand?.(pose)
        // Мало здоровья: перестаёт пружинить, тяжело дышит ртом, пот градом. На ходу поднимает руки обратно.
        worn+=((phase==='fight'&&!m&&!r&&!act?smooth((34-f.hp)/12)*(1-.75*clamp(Math.abs(f.walk??0)*1.6)):0)-worn)*(1-Math.exp(-clamp((t-before)/.1)*(m||r?2:.7)))
        if(worn>.01&&way.tire){
          const q=(pose.t*(calm?.6:1.15))%1,b=q<.38?smooth(q/.38):1-smooth((q-.38)/.62)
          p.y*=1-worn;p.rs*=1-.8*worn;p.ls*=1-.8*worn;foot.rf.multiplyScalar(1-.85*worn);foot.lf.multiplyScalar(1-.85*worn)
          way.tire(pose,worn,b);pose.brow=.8*worn;pose.angry=-.7*worn;pose.pant=worn>.4?b:null
        }
        if(worn>.4||m||r||f.item||guard>.05||Math.abs(f.walk??0)>.2||phase!=='fight'||calm||t-(f.dashed??-9)<.6)quiet=t
        const idle=(t-quiet-2.4)%4
        pose.turn=Math.floor((t-quiet-2.4)/4) // которая по счёту забава
        if(idle>0&&idle<1.2)way.fidget?.(pose,idle,span(idle,0,1.2,.2))
      }
      if(f.item)rest.R.set(...grabs[f.item].at).y+=.03*Math.sin(beat)
      if(guard>.001&&!beaten)(way.guard??manner.pasha.guard)({...pose,jolt:r&&f.react.name==='block'&&!calm?Math.exp(-hurt*11):0},guard)
      // Рывок: ноги шагают, а не едут. gone — сколько боец уже проехал с начала рывка, far — сколько проедет всего: main.js гасит скорость как exp(−7t).
      if((f.dashed??-9)!==leap.at){leap.at=f.dashed??-9;leap.way=(i?-1:1)*Math.sign(f.kick||(i?-1:1))}
      const u=t-leap.at,open=fighting&&!beaten&&!act&&!m?.prep&&!(r&&f.react.name!=='sway');leap.k=0
      if(u>=0&&u<.46&&open){
        const gone=(f.x-f.from)*(i?-1:1),far=gone+f.kick/7*(i?-1:1),k=calm?0:smooth(u/.035)*(1-smooth((u-.34)/.12)),arc=(a,b)=>Math.sin(pi*clamp((u-a)/(b-a)))
        // Стопа стоит на полу до from, перелетает и с till снова стоит. [[from, till, на какую долю пути], …] — если шагов несколько.
        const foot=(limb,steps,high=.14)=>{let on=0,was=0;for(const [a,b,share=1] of steps){on+=(share-was)*smooth((u-a)/(b-a));was=share;limb.y+=high*arc(a,b)}limb.x+=on*far-gone}
        leap.k=m?0:k
        if(m||calm||!way.dash){foot(foot2(leap.way>0),[[0,.17]]);foot(foot2(leap.way<0),[[.07,.3]])}
        else way.dash(pose,{u,k,way:leap.way,foot,arc,hard:!!f.slung})
      }
      if(beaten){
        // Еле стоит: его ведёт то вперёд, то назад, нога подставляется в последний миг, руки висят плетьми, голова кругом.
        const a=t*(calm?.8:2.1)+i,lurch=Math.sin(a)*.8+.3*Math.sin(a*2.3+1),late=Math.sin(a-.7)
        p.x=.2*lurch;p.h=-.3-.1*Math.abs(lurch);p.lean=-.3-.2*lurch;p.roll=.05*Math.sin(a*.7);p.yaw=.3*Math.sin(a*.8+1);p.nod=-.3+.3*late;p.look=.5*Math.sin(a*1.1)
        foot.lf.x=.3*smooth(lurch*1.4);foot.lf.y=.16*Math.max(0,Math.cos(a))*Number(lurch>0);foot.rf.x=-.26*smooth(-lurch*1.4);foot.rf.y=.14*Math.max(0,-Math.cos(a))*Number(lurch<0)
        rest.R.set(.2-.22*late,-.34+.04*lurch,.56);rest.L.set(.36-.22*late,-.32,-.46)
      }
      if(winner){
        const from=g.since+(g.reveal>2?g.reveal-.1:g.fatal ? 0.9:.5),u=smooth((t-from)/.3)
        p.yaw-=.7*u;p.nod=.14*u;p.look=-.62*u
        way.win?.({...pose,t},(t-from)*(calm?.4:1),u)
      }
      if(entry<2.3){
        // Выход: прыжок с кувырком из-за края экрана, приземление, вызов сопернику.
        const u=clamp(entry/.78),land=clamp((entry-.78)/.3)
        if(u<1)stride=enter(way.enter,p,u,calm)
        if(!calm&&entry<1)way.come?.(pose,u,1-smooth((entry-.66)/.3))
        p.h-=(way.enter==='walk'?.2:.4)*Math.sin(pi*land)*Number(land<1)
        way.dare?.(pose,entry-1.05,span(entry,1.05,2.15))
      }
    }
    rest.R.y+=hip;rest.L.y+=hip
    const step=calm?0:.05
    // Ходьба: walk от −1 (назад) до 1 (вперёд), gait — фаза шага. Опорная стопа едет назад так же быстро, как тело идёт вперёд, поэтому не скользит.
    // У кого шаг короче, тот чаще перебирает ногами: иначе стопы скользили бы.
    const go=(pick?0:stride===null?act?.walk??f.walk??0:1)*(1-leap.k),sway=Math.abs(go),reachStep=way.stride*sway,lift=way.lift*sway,gait=(stride??act?.gait??f.gait??0)*.4/way.stride,[near,nearUp,nearToe]=tread(gait),[other,otherUp,otherToe]=tread(gait+pi)
    if(sway>.02){
      const swing=Math.cos(gait)*sway*(calm?.4:1)
      p.lean-=go*way.lean;p.h-=.05*sway;p[yanchik?'y':'h']+=calm?0:way.bob*sway*Math.abs(Math.sin(gait));p.x+=.03*go
      const heel=sway*Math.min(1,way.lift/.24)*(calm?.4:1);p.rs+=nearToe*heel;p.ls+=otherToe*heel // перекат с пятки на носок
      p.yaw-=way.roll*1.5*swing;rest.R.x-=.16*swing;rest.L.x+=.1*swing;p.look+=way.roll*.8*swing
    }
    const wide=way.wide*(pick?1:1-.1*way.narrow)*(1-.3*(1-fig.crouch)),line=1-way.narrow*sway
    const slip=entry<.78?0:p.x // тело качается, а стопы стоят; при выходе едет весь боец, ноги не отстают
    rest.rf.set((pick?yanchik?-.34:-.5:-wide)-slip+near*reachStep,Math.max(0,Math.sin(beat))*step*Number(!pick)*(1-sway)+nearUp*lift,.29*line)
    rest.lf.set(pick?.385*(yanchik?.68:1):wide-slip+other*reachStep,Math.max(0,-Math.sin(beat))*step*Number(!pick)*(1-sway)+otherUp*lift,-.27*line)
    if(yanchik&&sway>.02&&!calm){const hop=way.bob*sway*Math.abs(Math.sin(gait));rest.rf.y=Math.max(rest.rf.y-hop,-hop);rest.lf.y=Math.max(rest.lf.y-hop,-hop)} // подпрыгивает на шаге телом, а опорная стопа остаётся на полу
    rest.rf.add(foot.rf);rest.lf.add(foot.lf)

    // Слой 2: приём. Слой 3: отдача от удара прибавляется сверху.
    const word=v=>v==='lie'?.42-hip:v==='bounce'?.74-hip:v
    if(m)sample(m,show,(c,a,b,u)=>{
      if(typeof(a??b)==='object'||c in limbs)return
      p[c]=T.MathUtils.lerp(a??p[c],b??p[c],u)
    })
    if(m&&!((m.climb||m===moves.ira)&&p.x<0))p.x*=clamp((aim.dist-1.15)/1.95) // вплотную выпад короче, иначе тела пройдут друг сквозь друга
    if(m===moves.dimosMid){extra.seat(moment(m,show),aim.far??aim.dist,ridden);p.x=ridden.x;p.y=ridden.y} // едет в Субару
    // Янчик ниже всех: чтобы достать до головы, подпрыгивает.
    let hoist=0
    if(yanchik&&m?.hits.length&&(m===moves.yanchik||!m.prep)&&!['down','down3','jab3','toss'].includes(f.move.name)){const at=m.hits[0][0],from=m.prep?at-.24:0;hoist=clamp((aim.head-hip-1.4)*1.1)*.62*smooth((age-from)/(at-from))*(1-smooth((age-at-.1)/.2));p.y+=hoist}
    rail=f.rail??0
    if(pasha){
      if(f.move?.name==='pasha'&&f.move.at!==began){began=f.move.at;plant=null;hurry=0}
      if(t-began<moves.pasha.hits[1][0]-.04&&f.move?.at!==began)began=-9 // супер сорвали: Юля не придёт
      if(show>=.2&&m?.climb)plant??=pos*(i?-1:1) // забор встаёт ещё на крупном плане
      shift=plant===null?0:plant-pos*(i?-1:1)
      rail=fence.x+shift
      // Лезет через врытый забор, а прыгает уже к сопернику, даже если тот отошёл.
      if(m?.climb)p.x+=shift*(1-smooth((age-.78)/.2))
    }
    if(r)sample(r,hurt,(c,a,b,u)=>{if(!(c in limbs))p[c]+=T.MathUtils.lerp(word(a)??0,word(b)??0,u)})
    if(m===moves.windup&&!calm){const k=smooth((age-.12)/.5);p.x+=.022*k*Math.sin(t*74);p.yaw-=.12*k} // дрожит от натуги и дотягивает замах
    if(voviko&&m===moves.vovikoMid&&!calm)p.roll+=.022*Math.sin(show*58)*smooth((show-.5)/.2)*(1-smooth((age-.7)/.1)) // сидит и трясётся
    if(m&&f.move.at!==begun){begun=f.move.at;if(m.hits.length&&!m.prep)squash.push(m.hits[0][1]<2?-.8:m.big?-2:-1.5)} // сжался, прежде чем ударить
    // Отдача: после касания тело пружинит назад и докручивается. Сам кулак остаётся на цели.
    if(m?.hits.length&&!calm&&!m.climb)for(const [at] of m.hits){const a=age-at;if(a>0&&a<.5){const k=(m.big?1.5:1)*Math.exp(-a*9);p.x-=.085*k*Math.sin(a*24);p.yaw+=.1*k*Math.sin(a*21)*Math.sign(p.yaw||1);p.h-=.05*k*Math.sin(a*19);if(struck>t+1)struck=-9;if(f.move.at+at>struck){struck=f.move.at+at;squash.push(m.big?2:1.2);trailing.push(m.big?3:1.8)}}}
    if(act)for(const c of ['h','yaw','lean','roll','nod','look'])if(act[c]!==undefined)p[c]=T.MathUtils.lerp(p[c],act[c],act.k??1)
    const sudden=(m?f.move.name+f.move.at:'')+(r?f.react.name+f.react.at:'')+phase
    if(sudden!==stamp){
      // Новый приём подхватывает тело там, где его застал прежний.
      spell=stamp.endsWith(phase)?.05:.3;stamp=sudden;since=t
      if(phase==='intro'||pick||!from.ready)since=-9
      for(const c in old)old[c].copy(limbs[c])
      Object.assign(from,from.next);for(const c of ['turn','roll'])from[c]=Math.atan2(Math.sin(from[c]||0),Math.cos(from[c]||0))
    }
    const carry=smooth(Math.max((t-since)/spell,m?.prep?show/.14:0))
    if(carry<1)for(const c of ['x','y','h','yaw','lean','turn','roll','nod','look'])p[c]=T.MathUtils.lerp(from[c]??0,p[c],carry)
    from.next={...p};from.ready=true

    // Пружины. Резко остановился или получил удар: корпус и голова догоняют, тело сжимается, волосы летят следом.
    const dt=clamp((t-before)/.1)*.1,lively=calm||pick&&!m?0:1
    before=t
    if(dt>0){
      const speed=(pos-went)*(i?-1:1)/dt,jerk=Math.abs(speed)>30?0:speed-pace
      if(Math.abs(speed)<=30)pace+=jerk*Math.min(1,dt*22)
      whip.push(-jerk*.5);locks.push(-jerk*1.1);trailing.push(-jerk*.8)
      const high=Math.max(0,p.y)
      if(aloft>.12&&high<=.02)squash.push(-Math.min(5.5,1.8+aloft*5)) // приземлился
      aloft=high>.02?Math.max(aloft,high):0
      if(r&&f.react.at!==stung){stung=f.react.at;const k=f.react.name==='block'?.45:f.react.name.length>5||/3|super|fall/.test(f.react.name)?1.6:1;squash.push(-2.4*k);whip.push(3.4*k);trailing.push(5*k)}
      locks.push((crown-(p.x+p.lean*-1.2))*6);crown=p.x+p.lean*-1.2
      squash.step(dt);whip.step(dt);locks.step(dt);trailing.step(dt)
    }
    went=pos
    const press=lively*Math.max(-.22,Math.min(.2,squash.x)),lag=lively*Math.max(-.34,Math.min(.34,whip.x))
    p.lean+=lag*.55;p.nod+=lag*.75

    // Тело целиком: сальто и обороты вокруг пояса.
    const h=hip+p.h+(1-fig.crouch)*.11*(1-clamp(-p.h*2-.2))
    // Пока время стоит на ударе, того, кому попало, мелко трясёт.
    const held=!calm&&r&&hurt<.12&&f.react.name!=='block'&&g.real<g.stop?Math.sin(g.real*115)*(f.heavy?.075:.035):0
    base.position.set(pos+held,0,i?-.075:.075)
    body.rotation.set(move.rx,move.ry+p.turn,move.rz+p.roll)
    a3.set(0,hip,0);b3.copy(a3).applyEuler(body.rotation)
    body.position.set(p.x+move.x,p.y+move.y,move.z).add(a3).sub(b3)
    body.scale.set(1+.32*move.flat-press*.55,(1-.94*move.flat)*(1+press),1+.32*move.flat-press*.55).multiplyScalar(move.scale);body.visible=move.scale>.01
    waist.position.set(.05*Math.sin(t*2.7+i),h,0);// Вес переходит с ноги на ногу: таз едет вбок, плечи наклоняются навстречу.
    const shift1=calm||r||act?0:Math.sin(beat*.5+i),heavy1=pick?.35:1-.6*Number(!!m)
    waist.position.x+=.035*shift1*heavy1;waist.rotation.set((.05*shift1*heavy1+way.roll*.45*Math.cos(gait)*sway*(calm?.3:1)),twist+p.yaw,p.lean)
    // Голова всегда смотрит на соперника, как бы ни повернулся корпус.
    P.setFromEuler(E.set(0,(pick ? 0.122:gaze)+p.look,p.nod+.03*Math.sin(t*3+i),'ZXY'))
    head.quaternion.copy(Q.copy(waist.quaternion).invert()).multiply(P)

    // Руки и ноги. Цель на сопернике переводим в координаты тела.
    unroll.setFromEuler(E.set(0,0,-p.roll,'XYZ'))
    const inside=(x,y,z,out)=>out.set(x-p.x,y-p.y-hip,z).applyQuaternion(unroll).setY(out.y+hip)
    // Выпад: задняя нога сама остаётся сзади на носке, если приём её не ведёт.
    if(m?.hits.length&&!m.prep&&!m.tracks.rf&&p.y<.05){const k=clamp(p.x);rest.rf.x-=.4*k;p.rs-=.75*k*Number(!m.tracks.rs)}
    const point=(c,v,out)=>{
      if(v===null||v===undefined)return out.copy(rest[c])
      if(v==='bar'){const [x,y,z]=fence.grip[c];return inside(rail+x,y,z,out)} // верх доски в кулаке
      const foot=c==='rf'||c==='lf',[x,y,z]=v
      if(x==='lips'){body.updateWorldMatrix(true,false);return body.worldToLocal(lips(out)).add(GRIP)}
      if(x==='pour'){const to=mouths[1-i];return inside(Math.min((to.x-pos)*(i?-1:1),aim.dist-.2)+y[0],to.y+y[1],z,out)} // y — отступ от губ соперника
      if(x==='hit')return inside(aim.dist-(foot ? 0.66:.46),aim[y]-(foot ? 0.1:0),z,out)
      return out.set(x,foot?y:hip+y,z)
    }
    for(const c in limbs)limbs[c].copy(rest[c])
    if(m)sample(m,show,(c,a,b,u)=>{if(c in limbs){
      // Кулак идёт по дуге, а не по линейке: в начале и в конце кадра он ровно там, где задано.
      limbs[c].copy(point(c,a,a3)).lerp(point(c,b,b3),u);const far=calm||typeof a==='string'||typeof b==='string'?0:Math.min(.2,a3.distanceTo(b3)*.17)*Math.sin(pi*u)
      if(c==='R'||c==='L'){limbs[c].z+=(c==='R'?1:-1)*far;limbs[c].y+=far*.45}else limbs[c].y+=far*.5
    }})
    if(p.limp>0){
      // Обмяк: руки болтаются. В полёте их и ноги тянет туда, откуда прилетело, а на земле они лежат, даже когда тело подпрыгнуло.
      const tilt=Math.atan2(Math.sin(p.roll),Math.cos(p.roll)),up=hip+p.y,tumble=clamp(Math.abs(p.roll)+p.y)*p.limp,down=smooth((Math.abs(tilt)-.9)/.4)*(1-smooth((up-.5)/.7)),w=calm?0:t*17+i,floor=-Math.sign(tilt||1)*Math.max(.3,up-.07)
      limbs.R.lerp(a3.set(-.3,h+.62,.8),p.limp*.72*(1-tumble));limbs.L.lerp(a3.set(-.1,h+.74,-.8),p.limp*.72*(1-tumble))
      const air=tumble*(1-down),lie=tumble*down
      limbs.R.lerp(a3.set(.62+.2*Math.sin(w),h+.98+.24*Math.cos(w),.62),air*.85);limbs.L.lerp(a3.set(.56-.2*Math.sin(w+.7),h+1.08+.24*Math.cos(w+2.4),-.6),air*.85)
      limbs.rf.lerp(a3.set(.62+.22*Math.sin(w*.8),.42,.3),air*.85);limbs.lf.lerp(a3.set(.5-.22*Math.sin(w*.8),.3,-.28),air*.85)
      if(lie>0){
        limbs.R.lerp(a3.set(floor,h+.44,1.02),lie);limbs.L.lerp(a3.set(floor,h+1.0,-.92),lie)
        limbs.rf.lerp(a3.set(floor+.12,.04,.4),lie);limbs.lf.lerp(a3.set(.1,.42,-.3),lie)
        p.rs-=.5*lie;p.ls-=.3*lie
      }
    }
    // В некоторых реакциях руки и ноги заняты делом: держится за живот, ловит равновесие, зажимает уши, встаёт. Пусто — остаются там, где были.
    if(r)sample(r,hurt,(c,a,b,u)=>{if(c in limbs){fist.copy(limbs[c]);const one=a?point(c,a,a3):a3.copy(fist),two=b?point(c,b,b3):b3.copy(fist);limbs[c].lerp(one.lerp(two,u),m?smooth(hurt/.08):1)}})
    limbs.rf.x+=p.bx;limbs.rf.y+=p.by;limbs.lf.x+=p.fx;limbs.lf.y+=p.fy
    if(hoist>0){const k=clamp(hoist*2.4)*(m.tracks.rf?.4:1);limbs.rf.x-=.3*k;limbs.rf.y+=.3*k;limbs.lf.x-=.12*k;limbs.lf.y+=.16*k;p.rs-=.8*k;p.ls-=.7*k} // в прыжке ноги поджаты
    if(act)for(const c in limbs)if(act[c]){const [x,y,z]=act[c];limbs[c].lerp(a3.set(x,c==='rf'||c==='lf'?y:h+y,z),act.k??1)}
    // Вовико стучит по клавишам, пока печатается просьба.
    if(voviko&&m===moves.voviko&&show>.26&&show<1.04&&!calm){limbs.R.y+=.06*Math.abs(Math.sin(show*31));limbs.R.x+=.09*Math.sin(show*17)} // печатает ближней: на дальней лежит ноутбук
    if(carry<1)for(const c in limbs)limbs[c].lerpVectors(old[c],b3.copy(limbs[c]),carry)
    // Руки догоняют тело: свободная рука отстаёт на рывке и мягко возвращается.
    const drag=lively*Math.max(-.3,Math.min(.3,trailing.x))
    if(!act&&!pick)for(const c of ['R','L']){
      const busy=m&&(m.trail===c||m.then===c||!m.hits.length||m.prep)
      if(!busy){limbs[c].x+=drag*(m?.35:.75);limbs[c].y-=Math.abs(drag)*.22;if(!m&&dt>0&&late.ready)limbs[c].lerpVectors(late[c],b3.copy(limbs[c]),1-Math.exp(-dt*24))}
      late[c].copy(limbs[c])
    }
    late.ready=!act&&!pick
    // На земле подошвы не проваливаются под пол.
    if(Math.abs(p.roll)<.2&&!act)for(const [c,toe] of [['rf',p.rs],['lf',p.ls]])limbs[c].y=Math.max(limbs[c].y,(toe<0?-Math.sin(Math.max(-1.4,toe))*TOE*fig.shoe:0)-Math.max(0,p.y))

    // Кулак или ботинок на миг вырастает прямо в ударе: видно, чем и куда попали.
    const swell=c=>{
      if(!m||!m.hits.length||calm)return 0
      let k=0
      m.hits.forEach(([at],n)=>{if((n&&m.then||m.trail)===c)k=Math.max(k,smooth((age-at+.075)/.06)*(1-smooth((age-at-.07)/.15)))})
      return k*(m.big?.62:m.hits[0][1]<2?.22:.42)
    }
    for(const {s,shoe,leg} of legs){
      const near=s===1,foot=near?limbs.rf:limbs.lf,toe=near?p.rs:p.ls
      const start=new T.Vector3(-s*fig.hips,0,0).applyEuler(E.set(0,(twist+p.yaw)*.8,0,'XYZ')).add(a3.set(waist.position.x,h-.04,0))
      const lifted=clamp(foot.y*1.4)
      shoe.rotation.set(0,(pick&&(voviko||dimos)?s*.312-1.165:s*.29-.32)*(1-lifted*.8),toe-(1-Math.min(1,lifted*3))*0)
      shoe.position.copy(foot);shoe.scale.setScalar(fig.shoe*(1+swell(near?'rf':'lf')*.62))
      const ankle=new T.Vector3(-.09,.3,0).multiplyScalar(fig.shoe).applyEuler(shoe.rotation).add(foot)
      const knee=bend(start,ankle,shin*.86,a3.set(1,.25+lifted*.6,s*.32),b3)
      leg(start,knee.clone(),ankle,pelvis.copy(start).lerp(a3.set(waist.position.x,h+.12,0),.42))
    }
    const poke=ira&&m===moves.iraUp // два пальца «виктория» прямо в лицо
    if(ira){props.peace.visible=pick||winner||entry>1.05&&entry<2.1||poke;props.mug.visible=pick||winner}
    if(albina)props.water.visible=winner
    // Пальцы и кисть живут по часам картинки: на крупном плане бой стоит, а вещь в руке уже лежит. leapt — время прыгнуло, плавного перехода нет.
    const since1=g.real-lately,leapt=since1<0||since1>.25,dh=clamp(since1/.1)*.1;lately=g.real
    // Что сейчас держит: в добивании говорит сцена, в приёме и в позах — holds, вещь с арены остаётся в руке и в стойке.
    const named=m&&(moves[hero+f.move.name[0].toUpperCase()+f.move.name.slice(1)]===m?hero+f.move.name[0].toUpperCase()+f.move.name.slice(1):f.move.name)
    const own=act?act.hold:m?holds[named]:pick?holds['pick:'+hero]:winner?holds['win:'+hero]:pose.hold,away=!!act||pick||winner||!!m?.big&&m!==moves.toss,load=away?0:m&&f.move.name==='toss'?age<.21&&f.move.item:f.item
    stash+=(Number(away)-stash)*(1-Math.exp(-dh*22)) // в супере, в победе и в добивании руки заняты своим: вещь с арены убрана
    const sec=m?moment(m,show):age // секунда приёма: как в stunts.js, идёт и на крупном плане
    // Вещь между ладонями: руки ровно на её ширине.
    if(own?.wide&&holdOf(own.R,show,sec)){const w=typeof own.wide==='function'?own.wide(show,sec):own.wide;if(w){a3.subVectors(limbs.L,limbs.R).normalize();b3.lerpVectors(limbs.R,limbs.L,.5);const half=w/2+.068*fig.hand;limbs.R.copy(b3).addScaledVector(a3,-half);limbs.L.copy(b3).addScaledVector(a3,half)}}
    for(const {s,hand,arm} of arms){
      const near=s===1,fist=near?limbs.R:limbs.L,spec=holdOf(own?.[near?'R':'L'],show,sec)??(near&&load?grabs[load]?.R:null)
      hand.userData.hold=spec
      const shoulder=new T.Vector3(-s*fig.shoulder[0],fig.shoulder[1],0).applyEuler(waist.rotation).add(waist.position)
      const elbow=bend(shoulder,fist,reach,a3.set(-.5,-1,s*.72),b3).clone()
      wrist.copy(fist).lerp(elbow,.075*fig.hand/Math.max(.2,fist.distanceTo(elbow))) // рука кончается у запястья, а не посреди ладони
      arm(shoulder,elbow,wrist,pelvis.set(-s*fig.shoulder[0]*.3,fig.shoulder[1]+.04,0).applyEuler(waist.rotation).add(waist.position));hand.position.copy(fist)
      hand.scale.setScalar(hand.userData.size*(1+swell(near?'R':'L')))
      a3.subVectors(fist,elbow).normalize();fore.copy(a3);palmX.copy(a3);palmY.copy(flex)
      const line=Math.atan2(a3.y,Math.max(.05,a3.x)),far=clamp((fist.distanceTo(shoulder)-.72)/.34)
      hand.rotation.set(near?-.14*(1-far):.186*(1-far),0,T.MathUtils.lerp(near?-.486:-.311,line,far))
      if((winner||pick)&&near&&!(voviko&&pick))hand.rotation.set(0,pick&&f.locked?0:-.72,pick&&f.locked?.2:-1.396)
      if(near&&props.call){const neck=pose.call&&!m&&!r&&!act;props.call.visible=!!act?.call||!!neck;if(props.call.visible)hand.rotation.set(...neck?[0,.75,1.45]:act.palm)}
      if(near&&props.peace?.visible&&!poke)hand.rotation.set(pi,-.3,-1.6) // «виктория» ладонью к зрителю
      const sign=!m&&!r&&!act&&(near?p.palm:p.palmL)||null // жест из motion.js: [поза, поворот кисти, сила], palmL — для дальней руки
      if(sign)hand.quaternion.slerp(Q.setFromEuler(E.set(...sign[1])),sign[2])
      // Кисть: в ударе кулак сжат, в стойке чуть расслаблен, вещь держит хватом.
      {
        const j=near?0:1,hold=near&&(load||m===moves.nastyaMini||ira&&(m===moves.iraMid||m?.purse||props.purse.root.visible))
        if(spec&&!spec.pose&&spec.r)hand.userData.pose.wrap(spec.r/(hand.scale.x*move.scale||1))
        const goal=spec?[spec.pose??(spec.r?'hold':'open'),1]:act?.grasp?[act.grasp,1]:sign?[sign[0],sign[2]]:near&&props.call?.visible?['call',1]:near&&props.peace?.visible?['peace',1]:hold?['grip',1]:m?.open?.includes(near?'R':'L')?['open',.9]:nastya?m?.claws||m?.big?['open',1]:['claw',1]:r&&f.react.name!=='block'?['open',.75]:m?['fist',0]:guard>.3?['relax',.3]:['relax',beaten?1:.55],g1=grip[j]
        const same=g1.to===goal[0],speed=leapt?9:dh*(spec?30:m?22:11);if(!same&&(g1.k<=.05||nastya||leapt||spec)){g1.to=goal[0];if(nastya)g1.k=1}else{const to=same?goal[1]:0;g1.k+=Math.max(-speed,Math.min(speed,to-g1.k))}
        hand.userData.pose(nastya?'claw':'fist',g1.to,nastya&&g1.to==='claw'?0:g1.k)
      }
      if(voviko){
        // Бутылка: в ударе вверх перевёрнута и бьёт донышком. В рукав уходит, пока рука не поднялась к лицу.
        const {prop}=hand.userData,swig=near&&m===moves.vovikoUp,neck=swig||pick&&!near,k=swig?1.35*smooth(age/.05)*(1-smooth((age-.38)/.1))+.001:1
        prop.visible=pick||winner||swig;prop.scale.setScalar(k);prop.rotation.z=swig?pi:0;prop.position.y=(neck?swig?.1:-.09:.42)*k // за что держит: горлышко или донышко
      }
      // Кисть продолжает предплечье, как у человека: большой палец со стороны сгиба локтя, ладонь внутрь. wring — насколько она довёрнута ладонью вниз.
      {
        const {flesh}=hand.userData.pose,j=near?0:1,own=m&&(m.trail===(near?'R':'L')||m.then===(near?'R':'L')),posed=sign?sign[2]:near&&(props.call?.visible||props.peace?.visible&&!poke)?1:0
        // Прямой удар приходит ладонью вниз, апперкот ладонью к себе.
        wring[j]+=((near&&poke?.1:own?T.MathUtils.lerp(1.05,-.7,smooth((palmX.y-.5)/.35)):.45)-wring[j])*(1-Math.exp(-dh*30))
        palmY.addScaledVector(palmX,-palmX.dot(palmY)).normalize();inner.crossVectors(palmX,palmY).multiplyScalar(-s);palmY.multiplyScalar(Math.cos(wring[j])).addScaledVector(inner,Math.sin(wring[j]))
        flesh.quaternion.setFromRotationMatrix(PM.makeBasis(palmX,palmY,palmZ.crossVectors(palmX,palmY))).premultiply(PQ.copy(hand.quaternion).invert())
        if(posed)flesh.quaternion.slerp(PQ.identity(),posed) // жест: поворот задан целиком
        // Держит вещь: кисть повёрнута по ней, но не дальше, чем гнётся запястье.
        hug[j]=leapt?Number(!!spec):hug[j]+((spec?1:0)-hug[j])*(1-Math.exp(-dh*30))
        if(spec){align(spec,fore,-s,show,sec,p,limbs,palmX,palmY);turned[j].setFromRotationMatrix(PM.makeBasis(palmX,palmY,palmZ.crossVectors(palmX,palmY)))}
        if(hug[j]>.01)flesh.quaternion.slerp(PQ.copy(hand.quaternion).invert().multiply(turned[j]),hug[j])
      }
    }
    p.palm=p.palmL=null;p.sip=0
    // Синяки: первые после 55 здоровья, вторые после 25.
    if(wounds){wound=pick||phase==='menu'||phase==='select'||phase==='intro'||f.hp>55?0:f.hp>25?1:2;wounds(wound,f.injury)}
    // Лицо: моргание, прищур в замахе, открытый рот от удара.
    const gasp=!!r&&(f.react.name==='miss'||f.react.name==='caught'),smug=!!r&&f.react.name==='sway' // промахнулся — удивлён, уклонился — доволен
    const pain=r&&f.react.name!=='block'&&!gasp&&!smug?1-smooth((hurt-.3)/.3):0,blink=(t*.7+i*.37)%2.6<.055?1:0
    for(const eye of eyes)eye.userData.squint(1-.8*Math.max(blink,pain,beaten?.62:0)-(m ? 0.22:0)-(albina&&m?.prep&&show>.62&&show<m.prep?.7:0)-(1-(act?.shut??1)))
    if(ira&&(pick||winner)&&t%3.2<.42)eyes[1].userData.squint(0) // подмигивает
    shout.visible=pain>.25||!!act?.yell||!!m?.big&&(m.prep?show>m.prep+.04&&age<1:age<.5) // победитель улыбается: с открытым ртом он выглядел испуганным
    if(gasp||beaten&&!act)shout.visible=true
    shout.scale.setScalar(pain>.25?.7+.5*pain:gasp?.55:beaten?.56+(calm?0:.12*Math.sin(t*6.5)):.8);mouth.visible=!shout.visible
    if(pose.pant!=null&&!m&&!r){shout.visible=true;shout.scale.setScalar(.64-.3*pose.pant);mouth.visible=false} // пыхтит: рот открыт, на выдохе шире
    // Ира закрывает глаза на затяжке, выпускает дым трубочкой и плюёт.
    if(ira&&m===moves.iraMid&&pain<.25){
      const a=show-m.prep,flow=a>.02&&a<.42
      shout.visible=flow||a>.72&&a<.84||a>1.06&&a<1.3;shout.scale.setScalar(a<1?.55:.8);mouth.visible=!shout.visible
      if(show>.72&&a<-.1)for(const eye of eyes)eye.userData.squint(.1)
    }
    if(ira&&m===moves.ira&&pain<.25){shout.visible=show>2.1&&show<2.3||show>2.95&&show<3.3;mouth.visible=!shout.visible}
    // Вовико зовёт Настю во весь голос, а после Enter и в победе ухмыляется.
    if(voviko){
      const glad=pain<.25&&(winner||pick&&f.locked||m===moves.voviko&&show>1.32)
      if(m===moves.vovikoMid&&pain<.25){shout.visible=show>.06&&show<m.prep-.08&&Math.sin(show*15)>-.55;shout.scale.setScalar(.95);mouth.visible=!shout.visible}
      grin.visible=!!glad;if(glad){shout.visible=mouth.visible=false;if(eyes[0].userData.squint&&t%3.7>.14)for(const eye of eyes)eye.userData.squint(.76)}
    }
    if(albina&&props.wear(m===moves.albinaMini))shout.visible=mouth.visible=false

    // Вещи и свечение.
    if(dimos){
      // Наушники: надел за пультом, перед боем и после победы, снял сам.
      const set=m===moves.dimos?smooth((show-.24)/.08)*(1-smooth((age-m.dur+.16)/.12)):0
      props.listen(Math.max(set,winner?smooth((t-g.since-(g.reveal>2?g.reveal-.1:g.fatal?.9:.5))/.2):0,entry<2.3?span(entry,1.05,2.2,.12):0))
      // Тапок слетает с ноги, переворачивается в воздухе и надевается обратно.
      const mule=legs[1].shoe.getObjectByName('mule'),fly=m===moves.dimosRight3?clamp((age-.25)/.42):0,arc=4*fly*(1-fly)
      mule.position.set(.8*arc,(calm?.4:1.85)*arc,.35*arc);mule.rotation.set(0,0,fly<1&&!calm?fly*4*pi:0)
      props.record.visible=pick
      if(pick){
        grips.R.put(props.record,{at:[0,-.33,0],axis:[0,0,1],front:[0,1,0]})
      }
    }
    if(yanchik){
      // Букет: на экране выбора и в победе в руке, в бою появляется только для удара.
      const {root:flowers,strip}=props.bouquet,power=m&&f.move.name===hero,hit=m===moves.yanchikUp||power
      flowers.visible=!!(pick||winner||hit)
      if(flowers.visible){
        const at=hit?m.hits[0][0]:0
        flowers.scale.setScalar(hit?(power?1.3*smooth((show-.12)/.14):smooth(age/.05))*(1-smooth((age-(power?m.dur-.1:.4))/.1))+.001:.9);grips.R.put(flowers,-.19)
        strip(power&&age>=at?.12:1)
      }
      // Нюхает букет: глаза закрыты.
      if(m===moves.yanchik&&show>.5&&show<.8&&pain<.25||winner&&p.shut>.5)for(const eye of eyes)eye.userData.squint(.1)
    }
    if(voviko&&guest){
      if(f.move?.name==='vovikoMid'&&f.move.at!==began){began=f.move.at;hurry=0}
      if(t-began<moves.vovikoMid.hits[0][0]-.02&&f.move?.at!==began)began=-9 // сорвали до джеба: Настя не выскочит
      const run=hasten(clockOf('vovikoMid'),1.3,g);rescue(run<2.6&&(phase==='fight'||phase==='knock')?run:-1,g,pos,aim)
    }
    if(nastya&&helper){for(const grow of props.nails)grow(1);for(const mark of props.marks)mark(-1,0,0,0)}
    else if(nastya){
      if(f.move?.name==='nastyaMid'&&f.move.at!==began){began=f.move.at;hurry=0;loft=null}
      if(t-began<moves.nastyaMid.hits[0][0]-.02&&f.move?.at!==began){if(began>0&&clockOf('nastyaMid')>GRAB*.6)fled=t;began=-9} // сорвали до броска: Лиза удирает
      const run=clockOf('nastyaMid');hurl(run>=0&&hasten(run,1.4,g)<2.7&&(phase==='fight'||phase==='knock')?run:-1,g,pos,aim)
      // Когти отрастают к удару. У приёма в claws: [секунда касания, наклон росчерка, размер, сколько держится].
      const power=m&&f.move.name===hero,claws=m?.claws,first=claws?.[0][0],done=claws?.at(-1)[0]
      const claw=power?smooth((show-.34)/.24)*(1-smooth((age-1)/.2)):claws?smooth((age-first+.12)/.08)*(1-smooth((age-done-.2)/.16)):0
      for(const grow of props.nails)grow((pick||winner?1.3:1)+claw*(power?2.1+(show<m.prep&&!calm?.25*Math.sin(clamp((show-.34)/.3)*pi):0):1))
      props.file.visible=p.file>.35;p.file=0;if(props.file.visible)grips.R.put(props.file,{at:[.05,0,0]})
      props.marks.forEach((mark,k)=>{const c=claws?.[k];c?mark(age-c[0]+.03,c[1],aim.dist-.3,aim.head-.05,c[2],c[3]):mark(-1,0,0,0)})
    }
    // Следы «Я мастер»: царапины на лице две с половиной секунды. Ногтей у соперника быть не должно: Вова принял их за ошибку.
    if(gash){
      const cut=t-(f.clawed??-9),live=phase==='fight'||phase==='knock';gash.visible=live&&cut>=0&&cut<2.6
      if(gash.visible)gash.userData.fade(1-smooth((cut-2.1)/.5))
      if(phase==='intro'||pick||phase==='menu')opened=t
      shiner.visible=f.shined>opened&&wound<2 // фингал как у Лизы, до конца раунда
      if(shiner.visible)shiner.scale.setScalar(1+.16*Math.exp(-(t-f.shined)*7))
    }
    // Брови: злые в ударе и в блоке, домиком от боли, вверх от радости.
    if(head.userData.brows){
      const hurtNow=pain>.05||beaten||gasp,want=hurtNow?-1:pose.angry??(smug?.2:m?m.mood?.[0]??1:f.rage||guard>.3?.7:0),lift=hurtNow?gasp?1.1:.5:smug?.9:pose.brow??m?.mood?.[1]??(winner||pick&&f.locked?.9:0),ease=1-Math.exp(-dt*(hurtNow||m?26:11))
      frown+=(want-frown)*ease;raised+=(lift-raised)*ease
      head.userData.brows.forEach((o,k)=>{const s=k?1:-1,one=(pose.brow||m?.mood)&&!winner&&k===0?.35:1;o.rotation.z=s*(.3*frown-.08*raised);o.position.y=.17-.028*Math.max(0,frown)+.055*raised*one})
    }
    head.userData.cheer?.(winner||pick&&f.locked||smug||m&&(!m.big||m.mood&&show>m.prep)) // в ударе и в победе видны зубы, в остальное время улыбка сомкнутыми губами
    if(pasha){
      const a=hasten(t-began,1.95,g),live=a>=0&&a<3.3&&(phase==='fight'||phase==='knock'),S=a+headstart(moves.pasha,g,i)-.16 // S — забор вылезает из земли ещё на крупном плане
      climbing=live&&a<2;props.fence.visible=climbing&&S>0&&a<1.95
      const up=smooth(S/.12)*(1+(calm?0:.16*Math.exp(-S*13)*Math.sin(S*34))),down=smooth((a-1.6)/.32)
      props.fence.position.set(rail,-2.3*down,0);props.fence.scale.y=Math.max(.001,up)
      // Дрожит, когда на него запрыгивают, и пока уходит в землю.
      props.fence.rotation.z=calm?0:.035*Math.sin(a*46)*(Math.exp(-Math.max(0,a-.33)*7)*Number(a>.3)+Math.exp(-Math.max(0,a-1.09)*7)*Number(a>1.06)+down)
      props.cap.visible=m===moves.pashaMid;if(props.cap.visible)props.cap.scale.setScalar(smooth((show-.08)/.12)*(1-smooth((show-m.prep-m.dur+.14)/.12))+.001)
      props.badge.rotation.set(.07*Math.sin(t*2.6),0,.1*Math.sin(t*3.1)-clamp(p.x)*.5+.4*Math.max(-.6,Math.min(.6,locks.x)))
      props.packet.userData.carry(t,m===moves.pashaUp?age:-1,grips.R)
      follow(live&&a>.2?a:-1,g,pos,aim)
    }
    if(!cameo)lips(mouths[i])
    if(extra){
      aim.lips=mouths[1-i];const dir=i?-1:1,out=(c,v)=>v.copy(limbs[c]).add(a3.set(body.position.x,p.y,0)).setX(pos+dir*(limbs[c].x+body.position.x)).setZ(limbs[c].z+base.position.z)
      extra.update(f,g,pos,aim.far??aim.dist,aim,out('R',handAt),out('L',otherAt),ira&&m?lips(lipsAt):lipsAt,grips)
      // Ценник держится на лбу полторы секунды.
      const old=t-(f.tagged??-9);tag.visible=old>=0&&old<1.5&&(phase==='fight'||phase==='knock')
      if(tag.visible){head.updateWorldMatrix(true,false);head.localToWorld(tag.position.set(.1,.3,0));tag.position.z+=voviko?1.12:.8;tag.position.y=Math.min(tag.position.y,3.12);tag.rotation.z=.1*dir+.25*Math.exp(-old*7)*Math.sin(old*34);tag.scale.setScalar(1.25+.9*Math.exp(-old*14))}
    }
    if(butt){
      // Окурок сидит на лбу, пока не прилетел сам айкос и ещё чуть-чуть.
      const old=t-(f.stubbed??-9);butt.visible=old>=0&&old<1.3&&(phase==='fight'||phase==='knock')
      if(butt.visible){head.updateWorldMatrix(true,false);head.localToWorld(butt.position.set(.04,.2,voviko?.72:.5));head.getWorldQuaternion(butt.quaternion);butt.rotateZ(.5*Math.exp(-old*9)*Math.sin(old*40));butt.scale.setScalar((1+.7*Math.exp(-old*14))*(1-smooth((old-1.1)/.2))+.001)}
    }
    if(memento){
      // Этикетка с пластинки или номер Субару прилипли ко лбу. Повёрнуты к зрителю сильнее головы, чтобы читались.
      const {at=-9,kind}=f.memento??{},old=t-at;memento.visible=old>=0&&old<1.5&&(phase==='fight'||phase==='knock')
      if(memento.visible){head.updateWorldMatrix(true,false);head.localToWorld(memento.position.set(.02,voviko?.16:.25,voviko?.8:.52));head.getWorldQuaternion(memento.quaternion).slerp(Q.identity(),.6);memento.position.z+=voviko?.3:.14;memento.scale.setScalar((1+.8*Math.exp(-old*14))*(1-smooth((old-1.3)/.2))+.001);memento.userData.show(kind,old,calm)}
    }
    if(stained){
      const on=phase==='fight'||phase==='knock',dir=i?-1:1
      head.updateWorldMatrix(true,false);head.localToWorld(a3.set(0,0,0));stained.update(a3,on&&f.dyed,t,dir)
      // Трусики или морковка держатся на голове, пока он не придёт в себя, потом слетают.
      for(const [cap,since] of [[veil,f.veiled],[mop,f.topped],[froth,f.foamed],[bloom,f.planted]]){
        const old=t-(since??-9);cap.visible=on&&old>=0&&old<1.5
        if(cap.visible){const off=clamp((old-1.12)/.38);cap.position.copy(a3).add(b3.set(-dir*1.6*off,.03+1.5*off-1.1*off*off,.02+.3*off));cap.rotation.set(0,dir*(gaze+p.look)+off*4,dir*(p.nod*.9-off*3));cap.scale.setScalar(({voviko:1.4,yanchik:1.08,nastya:1.05,albina:1.1,ira:1.05}[hero]??1)*(1+.35*Math.exp(-old*16))*(1-smooth((off-.7)/.3))+.001)}
      }
    }
    // Букет расплющило о лицо, потом цветы торчат в волосах и в зубах. После водки краснеют нос и щёки.
    if(posy){
      const on=phase==='fight'||phase==='knock'
      for(const [mark,since] of [[posy,f.posied],[boozy,f.boozed]]){
        const old=t-(since??-9);mark.root.visible=on&&old>=0&&old<mark.stay
        if(mark.root.visible){head.updateWorldMatrix(true,false);head.localToWorld(mark.root.position.set(0,0,0));head.getWorldQuaternion(mark.root.quaternion);mark.show(old,hero,calm)}
      }
    }
    if(ira){
      props.bag.rotation.set(.05*Math.sin(t*2.2)+clamp(p.x)*.3,0,.05*Math.sin(t*2.9)-clamp(p.x)*.35);props.strap.userData.tie()
      // Снимает сумку с плеча и бьёт ею, а в блоке держит её за ремень перед лицом.
      const swing=m?.purse,cover=!swing&&!m&&!act&&guard>.25&&phase==='fight'
      if(cover)props.purse.swing(limbs.R,a3.set(limbs.R.x+.06,limbs.R.y-.6,limbs.R.z-.02),1,1,99,false)
      else props.purse.swing(limbs.R,inside(aim.dist-.36,aim.head-.12,.56,a3),swing?age:-1,swing?m.hits[0][0]:0,swing?m.dur:0,m?.purse===2)
      props.bag.visible=props.strap.visible=!props.purse.root.visible
      props.drape(lively*Math.max(-.5,Math.min(.5,locks.x)),calm?0:t)
    }
    if(yulia){
      props.tail.rotation.x=.21*Math.sin(t*4)+.3*clamp(p.x)-p.y*.5
      props.bag.rotation.z=.074*Math.sin(t*3)-clamp(p.x)*.3
      props.spill(g,{last:f.last,burst:f.move?.name==='ally'})
    }
    // Кружится голова: боец открыт, самое время бить.
    drops?.step(phase==='fight'&&!act?worn:0,head,t,calm)
    stars(beaten&&!act||!!r&&f.react.name==='parried'||f.open>t||t-(f.tipsy??-9)<1.3&&(phase==='fight'||phase==='knock'),head,t,calm)
    look.uSway.value.set(lively*Math.max(-.5,Math.min(.5,locks.x))*(i?-1:1),0,0).transformDirection(E4.copy(head.matrixWorld).invert()).multiplyScalar(Math.abs(lively*Math.max(-.5,Math.min(.5,locks.x))))
    look.uCloth.value.set(drag*(i?-1:1),0,0).transformDirection(E4.copy(waist.matrixWorld).invert()).multiplyScalar(Math.abs(drag)*.9)
    shell.step(cameo||pick?0:guard,g.real,calm)
    const ready=f.energy===100&&phase==='fight'
    charge.visible=ready||!!m&&f.move.name===hero&&!nastya // у Анастейши свечение на кулаке прятало когти
    charge.scale.setScalar(1.6+(calm?0:.25*Math.sin(g.real*9)))
    aura.step(!helper&&!pick&&(ready||!!m&&!cameo&&f.move.name===hero),body.position.x,g.real,dt,calm)
    // Тень лежит под серединой тела, а не под ногами: у лежащего она длинная, у прыгнувшего меньше.
    b3.set(0,hip+.3,0).applyEuler(body.rotation)
    const high=1/(1+1.2*Math.max(0,p.y+move.y)),flat=clamp(Math.abs(b3.x)/(hip+.3))
    shade.visible=body.visible&&move.y>-.4;shade.position.x=body.position.x+b3.x;shade.position.z=move.z+b3.z
    shade.scale.set((2.85+1.1*flat)*move.scale*high,1.4*move.scale*high,1)

    // Белая вспышка в момент касания, контровой свет в цвет игрока.
    const since0=g.real-(f.flash??-9)
    if(move.tint)look.uTint.value.set(...move.tint);else look.uTint.value.w=0
    look.uFlash.value=since0<.1?(f.heavy?.95:.7)*(1-since0/.1)*(calm ? 0.5:1):0
    look.uEdge.value=.62+(ready ? 0.7+.35*Math.sin(g.real*8):0)+(f.rage&&phase==='fight' ? 0.55+.45*Math.sin(g.real*10):0)
    look.uRim.value.copy(look.own)
    if(ready)look.uRim.value.lerp(gilt,.7)
    else if(f.rage&&phase==='fight')look.uRim.value.lerp(ember,.72)
    trail=m&&age<(m.hits[m.climb?0:m.hits.length-1]?.[0]??0)+.12&&age>(m.from??.03)?(m.then&&age>m.hits[0][0]+.12?m.then:m.trail):''
  }
  // Для портрета: глаза открыты, рот закрыт, какой бы кадр ни застали.
  function calmFace(){for(const eye of eyes)eye.userData.squint(1);shout.visible=false;mouth.visible=true;if(grin)grin.visible=false;stars(false,head,0,true);drops?.step(0,head,0,true);if(tag)for(const g of [posy.root,boozy.root,tag,stained.root,veil,mop,froth,bloom,butt,memento,gash,shiner])g.visible=false;look.uFlash.value=0}
  return {update,calmFace,shell,grips,hand:arms[1].hand,get stash(){return stash},get wound(){return wound},spots,guest,spare:[shell.root,aura.root,...drops?[drops.root]:[],...guest?[guest.root]:[],...pasha?[props.fence,props.cap,props.packet]:[],...extra?.items??[],...comet?[comet]:[],...tag?[posy.root,boozy.root,tag,stained.root,veil,mop,froth,bloom,butt,memento,gash,shiner]:[]],get driving(){return !!extra?.driving},get wheels(){return extra?.wheels??null},get club(){return extra?.club??0},get beat(){return extra?.beat??0},get climbing(){return climbing},head,root,hip,get trail(){return trail},get tall(){return hip+1.42}}
}
// Следы боя на лице: пластырь и ссадина, потом фингал и повязка на лбу. Место берём от глаз, поэтому подходит всем.
function bruises(head,hero){
  const eyes=head.userData.eyes??[];if(eyes.length<2)return ()=>{}
  const one=plaster(head,{pasha:-.21,voviko:-.17}[hero]??-.2),two=bruise(head,[[0x571f6b,-.01,-.03,.24,.22,1],[0x3f1857,-.01,-.05,.21,.18,1],[0x8a2a55,-.05,-.12,.17,.1,.8]])
  return n=>{one.visible=n>0;two.visible=n>1;one.userData.eye?.userData.sore?.(n>1)}
}
// Звёздочки вокруг головы.
function dizzy(root){
  const all=group(root),five=new T.Shape()
  for(let k=0;k<10;k++)five[k?'lineTo':'moveTo'](Math.sin(k*pi/5)*(k%2?.045:.1),Math.cos(k*pi/5)*(k%2?.045:.1))
  const geo=new T.ExtrudeGeometry(five,{depth:.03,bevelEnabled:false}),items=Array.from({length:5},()=>{const m=new T.Mesh(geo,lit(0xffd23f));all.add(m);return m})
  let k=0;const v=new T.Vector3()
  return (on,head,t,calm)=>{
    k+=((on?1:0)-k)*.2;all.visible=k>.03
    if(!all.visible)return
    head.getWorldPosition(v);all.position.copy(root.worldToLocal(v)).y+=.74
    items.forEach((m,j)=>{const a=t*(calm?1:4.4)+j*pi*.4;m.position.set(Math.cos(a)*.6*k,.07*Math.sin(a*2),Math.sin(a)*.6*k);m.rotation.y=-a+pi/2;m.scale.setScalar(k)})
  }
}
// Пот градом: капли срываются с макушки и висков, пока боец еле дышит. k — насколько ему плохо, wide — ширина головы.
function sweat(root,wide){
  const all=group(root),mat=new T.MeshStandardMaterial({color:0x9fe2ff,roughness:.12,emissive:0x2a86c0}),v=new T.Vector3();all.visible=false
  // Капля: круглый низ, острый хвост.
  const geo=new T.LatheGeometry(Array.from({length:9},(_,n)=>{const u=n/8;return new T.Vector2(Math.sin(pi*u)**.8*(1-.62*u)*.5+.0001,(u-.36)*1.5)}),10)
  // Откуда, куда летит и когда: назад, вперёд, назад выше, вверх.
  const items=[[-.46,.42,.2,-1.1,.9,0],[.3,.6,.3,.8,1.1,.42],[-.24,.62,.36,-.8,1.4,.66],[.02,.7,.24,.1,1.5,.21]].map(way=>{const m=new T.Mesh(geo,mat);m.castShadow=false;all.add(m);return {m,way}})
  return {root:all,step(k,head,t,calm){
    all.visible=k>.35&&!calm;if(!all.visible)return
    head.getWorldPosition(v);all.position.copy(root.worldToLocal(v))
    for(const {m,way:[x,y,z,vx,vy,at]} of items){const u=(t*.95+at)%1,life=u/.72,a=u*.7;m.visible=life<1;if(!m.visible)continue
      m.position.set((x+vx*a)*wide,(y+vy*a-3.2*a*a)*wide,z*wide);m.rotation.z=Math.atan2(vy-6.4*a,vx)+pi/2;m.scale.setScalar(.15*k*smooth(life/.16)*(1-smooth((life-.7)/.3))+.001)}
  }}
}
// Насколько высок пояс героя: от этого зависят шаг, взмах и куда по нему бить.
export const statures={pasha:1.528,yulia:1.117,voviko:1.19,dimos:1.43,yanchik:.92,nastya:1.3,albina:1.12,liza:1.05,ira:1.17,driver:1.6,lida:1.14,toma:1.08}
export function aimAt(hero,dist,far=dist){
  const h=statures[hero]??1.166
  return {dist,far,head:h+1.4,chest:h+.66,belly:h+.2,shin:.34,toe:.16}
}
const mouths=[new T.Vector3(),new T.Vector3()] // где сейчас губы у каждого из двух бойцов: туда льют
const TOE=.34 // от щиколотки до носка: на столько поднимается стопа, которая стоит на носке
const E=new T.Euler(),E4=new T.Matrix4(),gilt=new T.Color(0xffc14a),ember=new T.Color(0xff3a2a),along=new T.Vector3(),side=new T.Vector3(),flex=new T.Vector3(),palmX=new T.Vector3(),palmY=new T.Vector3(),palmZ=new T.Vector3(),inner=new T.Vector3(),PM=new T.Matrix4(),PQ=new T.Quaternion()
// Сустав между двумя костями длины l. Сгибается в сторону pole, а при нехватке длины рука чуть вытягивается.
// В flex остаётся, куда смотрит сгиб второй кости: там у руки большой палец, если кисть не повёрнута.
function bend(a,b,l,pole,out){
  along.subVectors(b,a);const d=along.length()||.001;along.divideScalar(d)
  side.copy(pole).addScaledVector(along,-pole.dot(along)).normalize()
  if(d>=l*1.995){flex.copy(side).negate();return out.lerpVectors(a,b,.5)}
  const h=Math.sqrt(l*l-d*d/4);flex.set(0,0,0).addScaledVector(along,-h/l).addScaledVector(side,-d/2/l)
  return out.copy(a).addScaledVector(along,d/2).addScaledVector(side,h)
}
// Свои копии материалов: каждому бойцу нужны собственные вспышка и контровой свет.
function enliven(root,color){
  const own=new T.Color(color),u={uTint:{value:new T.Vector4()},uFlash:{value:0},uEdge:{value:1},uRim:{value:own.clone()},uSway:{value:new T.Vector3()}},cloth={value:new T.Vector3()},twins=new Map()
  // own — свои числа материала: сколько он ловит контрового света (material.userData.rim, у волос меньше), где ткань закреплена и где свободна, качается с головой или с корпусом.
  const patch=own=>shader=>{
    Object.assign(shader.uniforms,u,own,sceneLight)
    // Волосы качаются от корней к кончикам.
    shader.vertexShader='uniform vec3 uSway;uniform vec2 uSoft;\n'+heights.head+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef SOFT
      float loose=smoothstep(uSoft.x,uSoft.y,position.y);transformed+=uSway*loose;transformed.y+=length(uSway)*loose*.35;
      #endif`).replace('#include <project_vertex>','#include <project_vertex>\n'+heights.body)
    shader.fragmentShader=finish.head+shader.fragmentShader.replace('#include <opaque_fragment>',finish.body) // сам свет описан в svet.js
  }
  root.traverse(o=>{
    if(!o.isMesh||!o.material.isMeshStandardMaterial)return
    // soft: true — волосы. Для одежды [верх, низ]: по высоте y самой детали выше верха она неподвижна, у низа качается вовсю.
    const {soft}=o.userData,key=o.material.uuid+(soft?'soft'+soft:'')
    if(!twins.has(key)){
      const copy=o.material.clone();copy.onBeforeCompile=patch({uGlow:{value:o.material.userData.rim??1},uSoft:{value:new T.Vector2(...(Array.isArray(soft)?soft:[.1,-1]))},...(Array.isArray(soft)?{uSway:cloth}:{})});if(soft)copy.defines={...copy.defines,SOFT:1};twins.set(key,copy)
    }
    o.material=twins.get(key)
  })
  return {...u,own,uCloth:cloth}
}
