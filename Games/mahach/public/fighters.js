import * as Voviko from './voviko.js'
import * as DiMos from './dimos.js'
import {customLook,skinTone} from './portraits.js'
import {T,pi,clamp,smooth,group,box,ball,tube,paint,lit,hoop,link,glow,shadow} from './model.js'
import {moves,reacts,sample} from './moves.js'
const night=0x171629,bronze=0x80402a,red=0xd62337,ivory=0xfff2d3,orange=0xfc4919,teal=0x047878
const metal=paint(0xffc356,.22,.62),black=paint(0x171425,.22,.19)
function face(head,i){
  const skin=i?0xc4774a:0xffae79
  ball(head,skin,0,0,0,.512,.54,.504)
  for(const s of [-1,1]){
    ball(head,skin,s*.48,-.04,0,.11,.14,.12)
    if(!i)hoop(head,metal,s*.531,-.186,.04,.063,.022).rotation.y=s*.8
    ball(head,skin,s*.235,-.107,.354,.214,.143,.13)
  }
  ball(head,skin,0,-.067,.49,.136,.108,.13)
  // Лицо, очки и платок.
  if(!i){
    ball(head,red,0,.019,-.154,.579,.615,.54)
    ball(head,red,0,.387,-.015,.49,.22,.427)
    ball(head,0xf5ebd6,-.13,.345,.258,.313,.126,.184).rotation.z=.34
    ball(head,0xe7d2b2,.26,.33,.238,.192,.11,.14).rotation.z=-.33
    for(const s of [-1,1]){
      const knot=ball(head,red,s*.123,-.33,-.683,.114,.27,.12)
      knot.rotation.x=.8;knot.rotation.z=s*.74
      const lens=group(head,s*.218,.06,.478);lens.rotation.y=s*.39
      ball(lens,ivory,0,0,0,.181,.18,.051)
      hoop(lens,0x732024,0,0,.038,.184,.029)
      ball(lens,night,.048*s,.008,.057,.05,.083,.022)
      ball(lens,lit(0xffffff),.048*s-.017,.043,.081,.017)
      const brow=box(lens,0x41232b,0,.144,.069,.29,.055,.045,.02);brow.rotation.z=s*.33
      link(head,0x70262b,[s*.39,.076,.413],[s*.52,.06,.012],.023)
    }
    for(let j=0;j<5;j++)for(let k=0;k<8;k++){
      const a=1.16+j*.448,b=k*.43+j*.16+.14
      ball(head,ivory,.591*Math.sin(a)*Math.sin(b),.019+.612*Math.cos(a),-.154+.554*Math.sin(a)*Math.cos(b),.031)
    }
    ball(head,red,0,-.219,-.65,.151)
    ball(head,0x942137,0,-.244,.445,.11,.035,.028).rotation.z=.12
  }else{
    ball(head,night,0,-.21,-.105,.517,.34,.44)
    box(head,black,0,.058,.365,.997,.236,.249,.1)
    for(const s of [-1,1]){
      box(head,night,s*.443,.082,.131,.088,.097,.45,.04)
      box(head,lit(0x86d2e8),s*.203,.115,.494,.242,.019,.009).rotation.z=.07
      ball(head,night,s*.122,-.206,.471,.173,.068,.071).rotation.z=-s*.22
      ball(head,night,s*.254,-.201,.43,.098,.039,.045).rotation.z=s*.57
    }
    ball(head,ivory,0,.23,-.032,.57,.415,.576)
    tube(head,ivory,0,.228,.078,.602,.075).scale.z=1.12
    box(head,ivory,0,.483,-.02,.148,.35,.782,.07)
    for(const s of [-1,1])box(head,ivory,s*.25,.44,-.04,.07,.29,.66,.033)
    tube(head,orange,0,.297,0,.561,.044)
    ball(head,metal,0,.399,.512,.085,.085,.035)
  }
}
function coat(g,i,color){
  const fabric=i?orange:teal
  ball(g,fabric,0,.407,0,.602,.658,.396)
  tube(g,fabric,0,.288,0,.54,.65,.489).scale.z=.73
  if(!i){
    tube(g,teal,0,-.101,0,.47,.666,.685).scale.z=.79
    tube(g,0x084b55,0,-.421,0,.682,.07,.694).scale.z=.79
    box(g,ivory,0,.468,.365,.512,.675,.075,.037)
    box(g,ivory,0,-.105,.402,.678,.62,.074,.035).rotation.x=-.26
    box(g,0xe1b789,0,-.173,.467,.366,.201,.058,.028).rotation.x=-.26
    for(const s of [-1,1]){
      link(g,ivory,[s*.22,.68,.362],[s*.295,.911,-.146],.06)
      ball(g,red,s*.17,.945,.167,.24,.093,.162)
    }
  }else{
    box(g,night,0,.346,-.517,1.067,1.28,.6,.135)
    box(g,0x35384c,0,.396,-.72,1.08,.775,.25,.082)
    box(g,lit(0x62e3ed),0,.587,-.543,1.098,.07,.55,.033)
    for(const s of [-1,1]){
      box(g,night,s*.355,.602,.249,.124,.735,.115,.049).rotation.z=-s*.19
      box(g,ivory,s*.333,.52,.326,.124,.099,.057,.025)
    }
    box(g,night,0,.515,.402,.035,.76,.032)
    tube(g,night,0,.922,0,.338,.18,.382)
  }
  tube(g,night,0,.035,0,.526,.206,.52).scale.z=.802
  tube(g,lit(color),0,.04,0,.534,.108,.525).scale.z=.811
  box(g,metal,0,.042,.429,.229,.171,.061,.029)
}
const axis=new T.Vector3(0,1,0),v=new T.Vector3()
function segment(obj,a,b){
  obj.position.lerpVectors(a,b,.5)
  v.subVectors(b,a);obj.scale.y=v.length()
  obj.quaternion.setFromUnitVectors(axis,v.normalize())
}
function styledLimb(root,hero,isArm){
  const courier=hero==='pasha'
  const upperColor=isArm?(courier?0xfffbf2:0xffae24):night
  const lowerColor=isArm?(courier?skinTone.pasha:0xfbb337):(courier?skinTone.pasha:night)
  const r=isArm ? 0.151:.176
  const upper=tube(root,upperColor,0,0,0,r,1,r*1.16)
  const lower=tube(root,lowerColor,0,0,0,r*.81,1,r)
  const joint=ball(root,lowerColor,0,0,0,r)
  const shoulder=ball(root,upperColor,0,0,0,r*1.16)
  const cuff=tube(root,courier?(isArm?0xffc330:0xf7f7ff):0x9b1740,0,0,0,r*(isArm?1.15:.98),courier&&!isArm ? 0.31:.087)
  const trim=tube(root,courier?(isArm?night:0xffbe24):0xffc340,0,0,0,r,.032)
  const shorts=courier&&!isArm?tube(root,0x151526,0,0,0,.203,.098,.205):null
  const hem=courier&&isArm?tube(root,lowerColor,0,0,0,r,1,r*.981):null
  const mid=new T.Vector3()
  return (a,b,d)=>{
    mid.lerpVectors(a,b,hem ? 0.66:1)
    segment(upper,a,mid);segment(lower,b,d)
    if(hem)segment(hem,mid,b)
    joint.position.copy(b);shoulder.position.copy(a)
    if(shorts){
      shorts.position.lerpVectors(a,b,.974);shorts.quaternion.copy(upper.quaternion)
      joint.scale.setScalar(.166)
    }
    if(hem){cuff.position.copy(mid);cuff.quaternion.copy(upper.quaternion)}
    else{cuff.position.lerpVectors(b,d,courier ? 0.728:.806);cuff.quaternion.copy(lower.quaternion)}
    trim.position.lerpVectors(b,d,.598);trim.quaternion.copy(lower.quaternion)
  }
}
function limb(root,i,isArm){
  const color=isArm?(i?orange:teal):night
  const r=isArm ? 0.187:.205
  const upper=tube(root,color,0,0,0,r,1,r*1.14)
  const lower=tube(root,color,0,0,0,r*.91,1,r)
  const joint=ball(root,color,0,0,0,r),shoulder=ball(root,color,0,0,0,r*1.138)
  const cuff=tube(root,isArm?(i?night:ivory):black,0,0,0,r*1.04,.132)
  return (a,b,d)=>{
    segment(upper,a,b);segment(lower,b,d)
    joint.position.copy(b);shoulder.position.copy(a)
    cuff.position.lerpVectors(b,d,.75);cuff.quaternion.copy(lower.quaternion)
  }
}
export function fighter(root,i,color,hero){
  const voviko=hero==='voviko',pasha=hero==='pasha',yulia=hero==='yulia',dimos=hero==='dimos'
  const modern=pasha||yulia||voviko||dimos
  const granny=hero==='granny',hat=hero==='hardhat'
  const accent=pasha?0xffc42c:yulia?0xb5204e:hat?orange:teal
  const base=group(root),body=group(base),waist=group(body),head=group(waist,0,1.402,.075)
  if(voviko){head.position.y=1.321;Voviko.outfit(waist,head,i,color)}
  const mat=dimos?DiMos.skin:voviko?Voviko.skin:modern?skinTone[hero]:hat?ivory:0xffae79
  const props=dimos?DiMos.outfit(waist,head,i,color):pasha||yulia?customLook(base,waist,head,hero,i,color):{}
  if(dimos){
    props.record=DiMos.record(body,i)
    props.wave=DiMos.soundwave(base)
  }
  if(!modern){coat(waist,hat,color);face(head,hat)}
  const arms=[],legs=[]
  for(const s of [-1,1]){
    const hand=group(body)
    const leg=dimos?DiMos.leg(body,s,i):voviko?Voviko.coatLimbs(body,false):modern?styledLimb(body,hero,false):limb(body,hat,false)
    const arm=dimos?DiMos.sleeve(body,s,color):voviko?Voviko.coatLimbs(body,true,hand):modern?styledLimb(body,hero,true):limb(body,hat,true)
    const shoe=group(body)
    if(dimos)DiMos.slipper(shoe)
    else if(voviko)Voviko.flightClub(shoe,i)
    else{
      box(shoe,modern?0xf9f6ec:black,.044,.159,0,.711,.299,.44,.144)
      box(shoe,night,.044,.071,0,.739,.142,.451,.065)
      box(shoe,accent,.027,.154,0,.705,.062,.448,.03)
    }
    ball(hand,mat,0,0,0,.238,.237,.235)
    for(let j=0;j<3;j++)ball(hand,mat,.116,.107-j*.093,.063,.115,.082,.143)
    ball(hand,mat,.052,-.051,.166,.114,.128,.097)
    if(modern){
      hand.scale.setScalar(.85)
      if(!voviko&&!dimos)box(shoe,accent,-.204,.223,0,.104,.135,.433,.026)
    }
    arms.push({s,hand,arm});legs.push({s,shoe,leg})
  }
  const pin=group(arms[1].hand)
  tube(pin,bronze,0,.478,0,.07,1.637)
  tube(pin,0xd78c46,0,.757,0,.149,.834)
  for(const y of [.34,1.174]){
    ball(pin,0xd78c46,0,y,0,.148,.059,.148)
    tube(pin,metal,0,y,0,.151,.03)
  }
  const shield=group(body,1,1.92,0)
  const guardMat=new T.MeshBasicMaterial({color:0x86e9ff,transparent:true,opacity:.29,depthWrite:false})
  ball(shield,guardMat,0,0,0,.156,.99,.843)
  hoop(shield,lit(0x98faff),0,0,0,.94,.024).rotation.y=pi/2
  const shade=shadow(base,0,.011,0,2.95,1.5,.84)
  const charge=glow(voviko?legs[1].shoe:arms[1].hand,0xff9a22,.021,0,.285,1.51,.7)
  // Груз для суперудара Курьера и рот, который открывается от удара.
  const cargo=group(body)
  if(hat){
    box(cargo,0xc58a45,0,0,0,1.16,.96,1.02,.05);box(cargo,0xf6c174,0,0,0,.2,.975,1.035)
    box(cargo,0xffcc00,0,.05,.52,.62,.3,.02);box(cargo,0xd41020,0,.05,.532,.4,.09,.012)
  }
  const shout=group(head,0,hat?-.34:-.25,hat?.4:voviko?.478:.445)
  ball(shout,0x4a1020,0,0,0,.155,.12,.062);ball(shout,0xe0566a,0,-.05,.03,.09,.05,.04);shout.visible=false
  const aura=group(base,0,.031,0)
  const circle=hoop(aura,lit(0xffbf42),0,0,0,.92,.013)
  circle.rotation.x=pi/2
  for(let n=0;n<16;n++){
    const a=pi*n/8
    box(aura,lit(0xffde80),1.01*Math.sin(a),0,1.01*Math.cos(a),.046,.012,n%4 ? 0.075:.16).rotation.y=a
  }
  root.rotation.order='YXZ';body.rotation.order='ZYX';waist.rotation.order='ZXY'
  base.scale.x=i?-1:1
  const look=enliven(root,color)
  const hip=statures[hero]??1.166,reach=.56,shin=hip*.5
  const gaze=voviko ? 0.834:modern ? 0.94:1.13,twist=pasha||voviko||dimos ? 0.82:1.02
  const eyes=head.userData.eyes??[]
  const p={},from={},limbs={R:new T.Vector3(),L:new T.Vector3(),rf:new T.Vector3(),lf:new T.Vector3()}
  const rest={R:new T.Vector3(),L:new T.Vector3(),rf:new T.Vector3(),lf:new T.Vector3()}
  const old={R:new T.Vector3(),L:new T.Vector3(),rf:new T.Vector3(),lf:new T.Vector3()}
  const a3=new T.Vector3(),b3=new T.Vector3(),unroll=new T.Quaternion(),Q=new T.Quaternion(),P=new T.Quaternion()
  let stamp='',since=-9,spell=.05,trail=''
  // Точки для искр и следов в координатах арены.
  const spots={R:()=>arms[1].hand.localToWorld(a3.set(.12,0,0)),L:()=>arms[0].hand.localToWorld(a3.set(.12,0,0)),
    rf:()=>legs[1].shoe.localToWorld(a3.set(.26,.12,0)),lf:()=>legs[0].shoe.localToWorld(a3.set(.26,.12,0)),
    pin:()=>pin.localToWorld(a3.set(0,1.24,0)),grip:()=>pin.localToWorld(a3.set(0,.2,0)),
    elbow:()=>arms[1].hand.localToWorld(a3.set(-.4,0,0)),elbowL:()=>arms[0].hand.localToWorld(a3.set(-.4,0,0)),
    knee:()=>legs[1].shoe.localToWorld(a3.set(-.36,.3,0)),head:()=>head.localToWorld(a3.set(0,.1,0)),
    chest:()=>waist.localToWorld(a3.set(0,.5,0)),feet:()=>base.localToWorld(a3.set(body.position.x,0,0))}
  function update(f,g,pos,move,aim){
    const t=g.time,calm=Pult.settings.calm,phase=g.phase,pick=phase==='pick'
    let m=f.move&&moves[f.move.name],age=m?t-f.move.at:0
    if(age>=(m?.dur??0))m=null
    let r=f.react&&reacts[f.react.name],hurt=r?t-f.react.at:0
    if(hurt>=(r?.dur??0))r=null
    const guard=smooth((f.guard-t)*8)*Number(f.guard>t)
    const beaten=phase==='trace'&&f.hp<=0,winner=phase==='result'&&g.winner===f
    const entry=phase==='intro'?g.time-g.since:9

    // Слой 1: стойка. Бойцы пружинят, переступают и дышат.
    for(const c of ['x','y','h','yaw','lean','turn','roll','nod','look','rs','ls','limp'])p[c]=0
    p.s=-.486
    const beat=t*5.4+i*1.7,bounce=calm?0:Math.abs(Math.sin(beat))*.055,wave=Math.sin(t*4+i*2.7)*(calm ? 0.012:.03)
    if(pick){
      p.yaw=(modern ? 0.225:.225)-twist+.067*Math.sin(1.7*t+i);p.h=wave
      const near=modern?[-.546,yulia ? 0.348:voviko ? 0.52:.173,.34]:[-.456,.324,.578]
      rest.R.set(voviko?-.134:near[0],near[1],voviko ? 0.678:near[2]);rest.L.set(voviko ? 0.562:modern ? 0.619:.673,voviko ? 0.32:modern ? 0.208:.568,voviko ? 0.678:.35)
      if(dimos){
        const groove=calm?0:Math.sin(t*11.35)
        p.nod=.055*groove;p.lean=.035*groove;p.look=.09
        rest.R.set(-.54,.41+.067*groove,.43);rest.L.set(.576,.12,.343)
      }
      const cheer=f.locked?smooth((g.real-(f.lockedAt??-9))/.22):0
      // Кулак вверх, сбоку от головы: лицо должно быть видно.
      rest.R.lerp(a3.set(dimos?-.6:-.9,1.6,.3),cheer);rest.L.lerp(a3.set(.7,.6,.4),cheer*.6)
      p.y=calm?0:cheer*Math.max(0,Math.sin(Math.min(1,(g.real-(f.lockedAt??0))/.5)*pi))*.32
    }else{
      const fighting=phase==='fight'||phase==='intro'||phase==='knock'||phase==='menu'
      p.x=fighting&&!calm?.1*Math.sin(t*1.9+i*2.1)+.05*Math.sin(t*3.3+i):0
      p.h=wave*.6-(calm?0:.03)+bounce*.6-(f.rage&&fighting ? 0.05:0)
      p.lean=-.07-(f.rage&&fighting ? 0.1+.02*Math.sin(t*13):0)
      p.yaw=.05*Math.sin(t*2.3+i*3)
      rest.R.set(.5+.03*Math.cos(t*4),.64+.05*Math.sin(beat+.6),.44);rest.L.set(.76,.98+.045*Math.sin(beat),-.34)
      rest.R.lerp(a3.set(.62,.96,.26),guard);rest.L.lerp(a3.set(.7,1.16,-.1),guard)
      p.h-=guard*.16;p.lean+=guard*.04;p.nod-=guard*.16
      if(beaten||phase==='trace'&&g.fighters[1-i].hp>0&&f.hp<=0){
        p.h=-.36+.05*Math.sin(t*2);p.lean=-.3+.12*Math.sin(t*1.7);p.nod=-.35+.25*Math.sin(t*2.6);p.look=.4*Math.sin(t*2.1)
        rest.R.set(.16,-.1,.5);rest.L.set(.34,-.06,-.44)
      }
      if(winner){
        const u=smooth((t-g.since-(g.fatal ? 0.9:.5))/.3),hop=calm?0:Math.abs(Math.sin((t-g.since)*6.4))
        rest.R.lerp(a3.set(-.86,1.52+.2*hop,.2),u);rest.L.lerp(a3.set(.88,1.52+.2*(1-hop),.2),u)
        p.y=.26*hop*u;p.yaw-=.7*u;p.nod=.14*u;p.look=-.62*u
      }
      if(entry<2.3){
        // Выход: прыжок с кувырком из-за края экрана, приземление, вызов сопернику.
        const u=clamp(entry/.78),land=clamp((entry-.78)/.3)
        p.x=-3.4*(1-u);p.y=calm?0:Math.sin(pi*u)*1.5;p.roll=calm||u===1?0:6.283*(1-u)**1.2;p.limp=.4*Math.sin(pi*u)
        p.h-=.4*Math.sin(pi*land)*Number(land<1)
        const dare=smooth((entry-1.1)/.2)*(1-smooth((entry-1.8)/.26))
        rest.R.lerp(a3.set(.96,.9+.07*Math.sin(t*16),.3),dare);p.yaw+=.4*dare
      }
    }
    rest.R.y+=hip;rest.L.y+=hip
    const step=calm?0:.05
    // Ходьба: walk от −1 (назад) до 1 (вперёд), gait — фаза шага. Опорная стопа едет назад так же быстро, как тело идёт вперёд, поэтому не скользит.
    const go=pick?0:f.walk??0,sway=Math.abs(go),reachStep=.4*go,lift=.24*sway,gait=f.gait??0
    if(sway>.02){p.lean-=go*.13;p.h-=.05*sway;p.y+=calm?0:.05*sway*Math.abs(Math.sin(gait));p.x+=.03*go}
    rest.rf.set(-.5-p.x*.5+Math.cos(gait)*reachStep,Math.max(0,Math.sin(beat))*step*Number(!pick)*(1-sway)+Math.max(0,-Math.sin(gait))*lift,.29)
    rest.lf.set(pick?.385:.5-p.x*.5-Math.cos(gait)*reachStep,Math.max(0,-Math.sin(beat))*step*Number(!pick)*(1-sway)+Math.max(0,Math.sin(gait))*lift,-.27)

    // Слой 2: приём. Слой 3: отдача от удара прибавляется сверху.
    const word=v=>v==='lie'?.42-hip:v==='bounce'?.74-hip:v
    if(m)sample(m,age,(c,a,b,u)=>{
      if(typeof(a??b)==='object'||c in limbs)return
      p[c]=T.MathUtils.lerp(a??p[c],b??p[c],u)
    })
    if(m)p.x*=clamp((aim.dist-1.15)/1.95) // вплотную выпад короче, иначе тела пройдут друг сквозь друга
    if(r)sample(r,hurt,(c,a,b,u)=>{p[c]+=T.MathUtils.lerp(word(a)??0,word(b)??0,u)})
    const sudden=(m?f.move.name+f.move.at:'')+(r?f.react.name+f.react.at:'')+phase
    if(sudden!==stamp){
      // Новый приём подхватывает тело там, где его застал прежний.
      spell=stamp.endsWith(phase)?.05:.3;stamp=sudden;since=t
      if(phase==='intro'||pick||!from.ready)since=-9
      for(const c in old)old[c].copy(limbs[c])
      Object.assign(from,from.next);from.turn=Math.atan2(Math.sin(from.turn||0),Math.cos(from.turn||0))
    }
    const carry=smooth((t-since)/spell)
    if(carry<1)for(const c of ['x','y','h','yaw','lean','turn','roll','nod','look','s'])p[c]=T.MathUtils.lerp(from[c]??0,p[c],carry)
    from.next={...p};from.ready=true

    // Тело целиком: сальто и обороты вокруг пояса.
    const h=hip+p.h
    base.position.set(pos,0,i?-.075:.075)
    body.rotation.set(move.rx,move.ry+p.turn,move.rz+p.roll)
    a3.set(0,hip,0);b3.copy(a3).applyEuler(body.rotation)
    body.position.set(p.x+move.x,p.y+move.y,move.z).add(a3).sub(b3)
    body.scale.set(1+.32*move.flat,1-.94*move.flat,1+.32*move.flat).multiplyScalar(move.scale);body.visible=move.scale>.01
    waist.position.set(.05*Math.sin(t*2.7+i),h,0);waist.rotation.set(0,twist+p.yaw,p.lean)
    // Голова всегда смотрит на соперника, как бы ни повернулся корпус.
    P.setFromEuler(E.set(0,(pick ? 0.122:gaze)+p.look,p.nod+.03*Math.sin(t*3+i),'ZXY'))
    head.quaternion.copy(Q.copy(waist.quaternion).invert()).multiply(P)

    // Руки и ноги. Цель на сопернике переводим в координаты тела.
    unroll.setFromEuler(E.set(0,0,-p.roll,'XYZ'))
    const inside=(x,y,z,out)=>out.set(x-p.x,y-p.y-hip,z).applyQuaternion(unroll).setY(out.y+hip)
    const point=(c,v,out)=>{
      if(v===null||v===undefined)return out.copy(rest[c])
      if(v==='bar')return inside(1.253,1.267,-.103,out)
      const foot=c==='rf'||c==='lf',[x,y,z]=v
      if(x==='hit')return inside(aim.dist-(foot ? 0.66:.46),aim[y]-(foot ? 0.1:0),z,out)
      return out.set(x,foot?y:hip+y,z)
    }
    for(const c in limbs)limbs[c].copy(rest[c])
    if(m)sample(m,age,(c,a,b,u)=>{if(c in limbs)limbs[c].copy(point(c,a,a3)).lerp(point(c,b,b3),u)})
    if(p.limp>0){
      const tumble=clamp(Math.abs(p.roll)+p.y)*p.limp
      limbs.R.lerp(a3.set(-.3,h+.62+.5*tumble,.8),p.limp*.72);limbs.L.lerp(a3.set(-.1,h+.74+.5*tumble,-.8),p.limp*.72)
      limbs.rf.lerp(a3.set(.2,.34,.4),tumble*.8);limbs.lf.lerp(a3.set(.5,.56,-.34),tumble*.8)
    }
    if(carry<1)for(const c in limbs)limbs[c].lerpVectors(old[c],b3.copy(limbs[c]),carry)
    // На земле подошвы не проваливаются под пол.
    if(Math.abs(p.roll)<.2&&p.y<.05)for(const c of ['rf','lf'])limbs[c].y=Math.max(limbs[c].y,0)

    for(const {s,shoe,leg} of legs){
      const near=s===1,foot=near?limbs.rf:limbs.lf,toe=near?p.rs:p.ls
      const start=new T.Vector3(-s*.225,0,0).applyEuler(E.set(0,(twist+p.yaw)*.8,0,'XYZ')).add(a3.set(waist.position.x,h-.04,0))
      const lifted=clamp(foot.y*1.4)
      shoe.rotation.set(0,(pick&&(voviko||dimos)?s*.312-1.165:s*.29-.32)*(1-lifted*.8),toe-(1-Math.min(1,lifted*3))*0)
      shoe.position.copy(foot)
      const ankle=new T.Vector3(-.09,.3,0).applyEuler(shoe.rotation).add(foot)
      const knee=bend(start,ankle,shin*.86,a3.set(1,.25+lifted*.6,s*.32),b3)
      leg(start,knee.clone(),ankle)
    }
    const swingArm=clamp((limbs.R.x-.8)/.6)
    for(const {s,hand,arm} of arms){
      const near=s===1,fist=near?limbs.R:limbs.L
      const shoulder=new T.Vector3(-s*.472,.704,0).applyEuler(waist.rotation).add(waist.position)
      const elbow=bend(shoulder,fist,reach,a3.set(-.5,-1,s*.72),b3).clone()
      arm(shoulder,elbow,fist);hand.position.copy(fist)
      a3.subVectors(fist,elbow).normalize()
      const line=Math.atan2(a3.y,Math.max(.05,a3.x)),far=clamp((fist.distanceTo(shoulder)-.72)/.34)
      const tool=near&&granny
      hand.rotation.set(near?-.14*(1-far):.186*(1-far),0,tool?(m&&'s' in m.tracks?p.s:p.s-swingArm*.9):T.MathUtils.lerp(near?-.486:-.311,line,far))
      if((winner||pick)&&near&&!(voviko&&pick))hand.rotation.set(0,pick&&f.locked?0:-.72,pick&&f.locked?.2:-1.396)
      if(voviko){hand.userData.prop.visible=pick;if(pick)hand.rotation.set(0,0,near?-.192:.161)}
    }
    if(hat){
      cargo.visible=!!m?.cargo&&age>.12&&age<m.cargo
      if(cargo.visible){
        cargo.position.addVectors(limbs.R,limbs.L).multiplyScalar(.5);cargo.position.y+=.36
        cargo.scale.setScalar(smooth((age-.12)/.16));cargo.rotation.z=p.lean
      }
    }

    // Лицо: моргание, прищур в замахе, открытый рот от удара.
    const pain=r&&f.react.name!=='block'?1-smooth((hurt-.3)/.3):0,blink=(t*.7+i*.37)%2.6<.055?1:0
    for(const eye of eyes)eye.scale.y=Math.max(.12,1-.8*Math.max(blink,pain,beaten?.62:0)-(m ? 0.22:0))
    shout.visible=pain>.25||winner||!!m?.big&&age<.5
    shout.scale.setScalar(pain>.25?.7+.5*pain:.8)

    // Вещи и свечение.
    if(dimos){
      props.smile.visible=!shout.visible
      props.record.visible=pick
      if(pick){
        props.record.position.copy(limbs.R)
        props.record.position.x-=.147
        props.record.position.y+=.286
        props.record.position.z+=.042
        props.record.rotation.set(-.12,.36,calm?0:.14*Math.sin(t*5.675))
      }
      props.wave(m&&f.move.name===hero?age:-1,moves.dimos.hits[0][0],aim,calm)
    }
    if(pasha){
      props.fence.visible=!!m&&f.move.name==='pasha'&&age<.98
      props.fence.scale.y=Math.max(.001,smooth(age/.1)*(1-smooth((age-.7)/.26)))
    }
    if(yulia){
      props.tail.rotation.x=.21*Math.sin(t*4)+.3*clamp(p.x)-p.y*.5
      props.bag.rotation.z=.074*Math.sin(t*3)-clamp(p.x)*.3
      props.spill(g,{last:f.last,burst:f.move?.name==='yulia'})
    }
    pin.visible=granny
    shield.visible=guard>.02;shield.scale.setScalar(.9+.1*guard+(calm?0:.02*Math.sin(t*30)))
    const ready=f.energy===100&&phase==='fight'
    charge.visible=ready||!!m&&f.move.name===hero
    charge.scale.setScalar(1.6+(calm?0:.25*Math.sin(g.real*9)))
    aura.visible=ready||!!m&&f.move.name===hero;aura.position.x=body.position.x
    aura.rotation.y=calm?0:t*1.6;aura.scale.setScalar(1+(calm?0:.07*Math.sin(g.real*6)))
    shade.visible=body.visible&&move.y>-.4;shade.position.x=body.position.x;shade.position.z=move.z
    const high=1/(1+Math.max(0,body.position.y+(p.y>0?p.y*.4:0)))
    shade.scale.set(2.85*move.scale*high,1.4*move.scale*high,1)

    // Белая вспышка в момент касания, контровой свет в цвет игрока.
    const since0=g.real-(f.flash??-9)
    look.uFlash.value=since0<.09?.42*(1-since0/.09)*(calm ? 0.5:1):0
    look.uEdge.value=.62+(ready ? 0.7+.35*Math.sin(g.real*8):0)+(f.rage&&phase==='fight' ? 0.55+.45*Math.sin(g.real*10):0)
    look.uRim.value.copy(look.own)
    if(ready)look.uRim.value.lerp(gilt,.7)
    else if(f.rage&&phase==='fight')look.uRim.value.lerp(ember,.72)
    trail=m&&age<(m.hits.at(-1)?.[0]??0)+.12&&age>.03?m.trail:''
  }
  return {update,spots,head,root,hip,get trail(){return trail},get tall(){return hip+1.42}}
}
// Насколько высок пояс героя: от этого зависят шаг, взмах и куда по нему бить.
export const statures={pasha:1.528,yulia:1.117,voviko:1.19,dimos:1.43}
export function aimAt(hero,dist){
  const h=statures[hero]??1.166
  return {dist,head:h+1.4,chest:h+.66,belly:h+.2,shin:.34}
}
const E=new T.Euler(),gilt=new T.Color(0xffc14a),ember=new T.Color(0xff3a2a),along=new T.Vector3(),side=new T.Vector3()
// Сустав между двумя костями длины l. Сгибается в сторону pole, а при нехватке длины рука чуть вытягивается.
function bend(a,b,l,pole,out){
  along.subVectors(b,a);const d=along.length()||.001;along.divideScalar(d)
  if(d>=l*1.995)return out.lerpVectors(a,b,.5)
  side.copy(pole).addScaledVector(along,-pole.dot(along)).normalize()
  return out.copy(a).addScaledVector(along,d/2).addScaledVector(side,Math.sqrt(l*l-d*d/4))
}
// Свои копии материалов: каждому бойцу нужны собственные вспышка и контровой свет.
function enliven(root,color){
  const own=new T.Color(color),u={uFlash:{value:0},uEdge:{value:1},uRim:{value:own.clone()}},twins=new Map()
  const patch=shader=>{
    Object.assign(shader.uniforms,u)
    shader.fragmentShader='uniform float uFlash,uEdge;uniform vec3 uRim;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge=pow(1.-clamp(abs(dot(normalize(vViewPosition),normal)),0.,1.),2.7);
      outgoingLight+=uRim*edge*uEdge*(.45+.55*clamp(normal.y+.35,0.,1.));
      outgoingLight=mix(outgoingLight,vec3(1.15,1.05,.95),uFlash);
      #include <opaque_fragment>`)
  }
  root.traverse(o=>{
    if(!o.isMesh||!o.material.isMeshStandardMaterial)return
    if(!twins.has(o.material)){
      const copy=o.material.clone();copy.onBeforeCompile=patch;twins.set(o.material,copy)
    }
    o.material=twins.get(o.material)
  })
  return {...u,own}
}
