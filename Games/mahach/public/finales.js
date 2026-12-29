// Добивания бойцов: подпись победителя (Fatal) и своё у каждого, кого добивают (Doom). Арена со своей сценой тоже здесь (arena и её номер), остальные арены стоят в scene.js.
// Все вещи живут в местах того, кого добивают: ноль у его ног, +X смотрит на победителя, поэтому с обеих сторон всё одинаково.
// Позы пишем в move.act: они ложатся поверх стойки, см. fighters.js.
import {T,pi,clamp,smooth,group,add,box,ball,tube,hoop,lit,paint,link,mesh,texture,shadow,batch,roll} from './model.js'
import {rod,thrown} from './hvat.js'
import {hose} from './splash.js'
import {align} from './sculpt.js'
import {bus} from './avtobus.js'
import {crayfish} from './rak.js'
import {project} from './homestudio.js'
import {volna} from './volny.js'
import {trolley} from './trolley.js'
import {petals} from './yanchik.js'
import {vodka,shards} from './larek.js'
import {fighter,aimAt,statures} from './fighters.js'
import {scenes,sceneOf,warped} from './cues.js'
const {lerp}=T.MathUtils,ramp=(t,a,b)=>smooth((t-a)/(b-a)),rnd=(a,b)=>a+Math.random()*(b-a)
const drop=(t,at=.32)=>7*(1-clamp(t/at))**2*Number(t<at)+.12*Math.exp(-Math.max(0,t-at)*9)*Math.abs(Math.sin((t-at)*26))*Number(t>at) // упало сверху и подпрыгнуло
const calmPose=(k=1)=>({k,R:[.36,-.02,.46],L:[.42,.0,-.34],nod:.02}) // стоит и смотрит, руки опущены
const twitch=(t,f,k=1)=>Math.sin(t*f)*k
// Рука держится за то, что стоит на месте: стойку, столб, край тележки. Кулак подводим, пока вещь не пройдёт ровно сквозь него: gap прибавляют к месту вещи.
const latch=()=>{const gap=new T.Vector3(),seen=new T.Vector3();return {gap,free(){gap.set(0,0,0)},on(grip,x,y,z,local){local(grip.at(seen));gap.x+=(x-seen.x)*.4;gap.y+=(y-seen.y)*.4;gap.z+=(z-seen.z)*.4;if(gap.length()>.35)gap.setLength(.35)}}}
// Вторая рука на той же вещи: вещь наклонена вперёд на tilt, рука дальше первой на fwd вдоль вещи и выше на up. Места в координатах бойца, x вперёд.
const beside=(p,tilt,fwd,up,z=p[2])=>[p[0]+fwd*Math.cos(tilt)+up*Math.sin(tilt),p[1]-fwd*Math.sin(tilt)+up*Math.cos(tilt),z]

/* ---------- Павел DHL: «Сука, шея!» ---------- */
// Победитель выкатывает вентилятор с него ростом. Жест с видео Вовы: большим пальцем в шею, рука в сторону, снова в шею.
function draught(root){
  const all=group(root),fan=group(all),TURN=-.86,drum=group(fan,0,1.78,0),blades=group(drum),yellow=paint(0xffc71f,.35,.1),dark=paint(0x1b1d26,.6,.15),steel=paint(0xc9d1de,.2,.8),R=1.42
  const shell=mesh(drum,new T.CylinderGeometry(R,R,.86,48,1,true),new T.MeshStandardMaterial({color:0xffc71f,roughness:.4,side:T.DoubleSide}),0,0,0);shell.rotation.x=pi/2
  hoop(drum,dark,0,0,.44,R,.085);hoop(drum,dark,0,0,-.44,R,.085)
  for(const r of [.42,.76,1.1])hoop(drum,steel,0,0,.46,r,.022);for(let k=0;k<6;k++){const a=k*pi/6,s=link(drum,steel,[Math.cos(a)*R,Math.sin(a)*R,.46],[-Math.cos(a)*R,-Math.sin(a)*R,.46],.02);s.castShadow=false}
  for(let k=0;k<5;k++){const arm=group(blades);arm.rotation.z=k*2*pi/5;const b=ball(arm,paint(0x3fb4ff,.3,.1),0,.76,0,.36,.62,.05);b.rotation.y=.5}
  ball(blades,dark,0,0,.06,.26,.26,.2);const blur=mesh(drum,new T.CircleGeometry(R*.96,40),new T.MeshBasicMaterial({color:0xbfe6ff,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}),0,0,.12)
  // Тележка: рама, колёса, ручка сзади, табличка.
  for(const s of [-1,1]){link(fan,dark,[s*1.3,1.5,0],[s*1.05,.32,.0],.09);link(fan,dark,[s*1.05,.32,-.7],[s*1.05,.32,.55],.08);link(fan,dark,[s*.62,.35,-.7],[s*.62,1.75,-1.15],.06);for(const z of [-.6,.45]){const w=tube(fan,dark,s*1.1,.2,z,.2,.16);w.rotation.z=pi/2}}
  link(fan,dark,[-1.05,.32,.5],[1.05,.32,.5],.08);link(fan,yellow,[-.72,1.75,-1.15],[.72,1.75,-1.15],.08)
  const plate=mesh(fan,new T.PlaneGeometry(1.7,.36),new T.MeshBasicMaterial({map:texture((c,w,h)=>{c.fillStyle='#17181f';c.fillRect(0,0,w,h);c.fillStyle='#ffc71f';c.font='900 78px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('СКВОЗНЯК 3000',w/2,h*.54,w-24)},640,136)}),0,.42,.62)
  // Полосы ветра.
  const gust=new T.MeshBasicMaterial({color:0xe6f6ff,transparent:true,depthWrite:false,side:T.DoubleSide,map:texture((c,w,h)=>{const g=c.createLinearGradient(0,0,w,0);g.addColorStop(0,'#ffffff00');g.addColorStop(.4,'#ffffffe0');g.addColorStop(1,'#ffffff00');c.fillStyle=g;c.fillRect(0,h*.25,w,h*.5)},256,32)})
  const winds=Array.from({length:12},(_,j)=>({j,m:mesh(all,new T.PlaneGeometry(1,1,24,1),gust,0,0,0)}))
  let spin=0,fell=false
  const ON=1.12,DOWN=4.35
  return {root:all,update({t,me,foe,hip,fx,x,s,D,dt,calm}){
    if(t<ON){spin=0;fell=false}
    const blow=ramp(t,ON,ON+.45)*(1-ramp(t,4.75,5.0)),gale=1+.6*ramp(t,3.7,4.1)
    const roll=ramp(t,.1,.85),AT=2.75,fx0=lerp(Math.max(D+2.2,6),AT,roll);const off=clamp((t-4.95)/.6)**1.5;fan.position.set(fx0+6.5*off,0,.05+4.6*off);fan.rotation.y=TURN-.9*off;fan.visible=off<1; // отдул своё: победитель откатывает его мимо камеры, чтобы не закрывал победу
    fan.scale.setScalar(.88);plate.scale.x=s
    spin+=(dt||0)*26*blow*gale*(calm?.35:1);blades.rotation.z=spin;blur.material.opacity=.34*blow;drum.rotation.z=calm?0:.02*blow*Math.sin(t*53)
    for(const {j,m} of winds){
      const u=(t*1.5+j*.29)%1,p=m.geometry.attributes.position,y0=.75+j*.2
      m.visible=blow>.05&&!(calm&&j%2);if(!m.visible)continue
      for(let k=0;k<p.count;k++){const w=k%25/24,a=2.3-u*6.8-w*2.1;p.setXYZ(k,Math.min(a,2.3),y0+.13*Math.sin(a*2+j)+(k<25?.1:-.1),.75-.08*j%1)}p.needsUpdate=true;m.renderOrder=3
    }
    gust.opacity=blow
    if(blow>.3&&dt)for(let k=0;k<(calm?1:3);k++)fx.dust.spawn(x+s*2.1,rnd(.7,3),rnd(-.6,.7),-s*rnd(7,12),rnd(-.5,.6),rnd(-.2,.5),0xffffff,rnd(.05,.11),rnd(.5,.8),{drag:.3,alpha:.9})
    if(dt&&blow>.4&&Math.random()<(calm?.05:.22))fx.debris(x+s*1.7,rnd(1,2.6),.4,2,[0xffffff,0xffc71f,0xf3ead8],[.2,.14,.01],.9)
    // Павел: упёрся, его тащит назад, тычет в шею, отводит руку, тычет снова и так и падает.
    const push=ramp(t,ON+.1,ON+.6),brace=push*(1-ramp(t,2.0,2.2)),neck=ramp(t,2.0,2.2),away=ramp(t,2.85,3)*(1-ramp(t,3.3,3.42)),fall=clamp((t-DOWN)/.4)**2,shiver=push*(1-fall)*twitch(t,58,.022)*(calm?.3:1)*gale
    const bounce=t>DOWN+.4?.12*Math.exp(-(t-DOWN-.4)*7)*Math.abs(Math.sin((t-DOWN-.4)*15)):0
    me.x=-.35*ramp(t,ON+.2,3.4)-.3*fall-.15*ramp(t,DOWN+.4,DOWN+.8)
    me.act={yaw:-.55*neck,look:-.5*neck,nod:lerp(.02,.14,neck)-.12*brace,roll:0,lean:-.34*brace+(.12+.1*(gale-1))*neck,h:-.16*brace+shiver,
      R:[lerp(lerp(.62,.44,neck),1.0,away),lerp(lerp(lerp(-.02,.95,brace),.86,neck),1.12,away)+shiver,lerp(.36,.78,away)],L:[lerp(lerp(.42,.66,brace),.2,neck),lerp(lerp(0,.8,brace),.3,neck)+shiver,lerp(-.2,-.62,neck)],
      call:neck>.3,palm:away>.5?[0,.6,1.2]:[0,.75,1.45],shut:push>.3?neck>.5?.6:.25:1,yell:t>ON+.15&&t<5.3}
    if(t<ON)me.act={...calmPose(),nod:.02+.1*roll}
    me.rz=1.5*fall;me.y=-(hip-.4)*fall+bounce;me.z=.4*fall
    if(!fell&&t>DOWN+.4){fell=true;fx.puff(x-s*1.6,.2,18,1.2);fx.jolt(.7)}
    // Победитель толкает вентилятор за ручку и держит, чтобы не уехал.
    const X=fx0+1.72,hold=1-ramp(t,5.05,5.25);foe.x=D-X;foe.z=.5*hold;const kick=ramp(t,.86,.98)*(1-ramp(t,1.12,1.3))
    foe.act={walk:t>.1&&t<.85?1:0,gait:-X*3,R:[lerp(.36,.82,hold),lerp(-.02,.36-(hip-1.3),hold),.42],L:[lerp(.42,.82,hold),lerp(0,.36-(hip-1.3),hold),-.42],lean:-.2*hold*(t<.9?1:.6),nod:.04,h:shiver*.5*blow}
    if(kick>0)foe.act.rf=[lerp(.2,.85,kick),lerp(0,.5,kick),.2]
  },cam:t=>{const near=ramp(t,1.9,2.25)*(1-ramp(t,3.75,4.1)),down=ramp(t,4.2,4.6);return [lerp(lerp(1.5,.55,near),.6,down),2.4,lerp(10.6,7.9,near),lerp(lerp(1.5,.5,near),.45,down),lerp(lerp(2.0,2.25,near),1.7,down)]}}
}

/* ---------- добивают Вовико: «Аккаунт забанен» ---------- */
// Идея Вовы, 28 декабря: Вовико вайб-кодит в Claude, соперник присылает подарочек, и на весь экран выскакивает «Ваш аккаунт в Claude забанен».
// Вова попросил кровожаднее. Дальше придумал Claude: знак запрета раскручивается, вылетает из экрана пилой и режет Вовико пополам, а молот «БАН» расплющивает верхнюю половину.
// PRESS — курсор нажал «Открыть», BAN — экран покраснел, SPIN — знак закрутился, FLY — вылетел, BITE и THRU — пила вошла и вышла, SAT — верх упал на пол, BONKS — удары молота, TOPPLE — падают ноги.
const TOSS=5.85,CAUGHT=6.35,GIFT=6.75,PRESS=7.65,BAN=7.95,SPIN=8.55,FLY=10.0,BITE=10.62,THRU=11.55,SAT=12.2,BONKS=[13.15,13.75],TOPPLE=14.2
function banned(root){
  const all=group(root),desk=group(all),dark=paint(0x20222b,.5,.2),steel=paint(0xb9c0cf,.25,.7),wood=paint(0x8a5a33,.6,.02),red=paint(0xe0182d,.35,.05),gold=paint(0xffc93a,.3,.1),TURN=-.58,M=new T.Vector3(1.72,2.12,-.62),TOP=1.16,W=2.5,H=1.42
  // Стол, клавиатура, монитор. Экран повёрнут и к Вовико, и к зрителю.
  const set=group(desk,M.x,0,M.z);set.rotation.y=TURN;box(set,wood,0,TOP-.05,.42,2.7,.1,1.35,.03);for(const q of [-1,1])for(const z of [-.12,.95])link(set,dark,[q*1.2,TOP-.1,z],[q*1.27,.02,z],.05)
  box(set,dark,0,M.y,-.07,W+.16,H+.16,.12,.05);tube(set,steel,0,TOP+.12,-.1,.08,.35);box(set,steel,0,TOP+.03,-.02,.8,.05,.45,.02)
  const keys=group(set,-.5,TOP+.03,.72);keys.rotation.y=-.5;box(keys,dark,0,0,0,1.15,.07,.42,.03);for(let y=0;y<3;y++)for(let k=0;k<9;k++)box(keys,k===8&&y===1?0xff8a4a:0x565c70,-.47+k*.118,.05,-.12+y*.12,.095,.04,.095,.01)
  const mug=group(set,1.05,TOP,.6);tube(mug,0xe5253c,0,.15,0,.13,.3,.12,24);const ear=hoop(mug,0xe5253c,.16,.15,0,.08,.025);ear.scale.y=1.2
  const face=group(set,0,M.y,0),flat=(map,o={})=>new T.MeshBasicMaterial({map,...o}),sheet=(w,h,x,y,z,W0,H0,draw,o)=>mesh(face,new T.PlaneGeometry(w,h),flat(texture(draw,W0,H0),o),x,y,z)
  const star=(c,x,y,r,col='#d97757')=>{c.strokeStyle=col;c.lineCap='round';c.lineWidth=r*.24;for(let k=0;k<6;k++){const a=k*pi/6;c.beginPath();c.moveTo(x-Math.cos(a)*r,y-Math.sin(a)*r);c.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r);c.stroke()}}
  sheet(W,H,0,0,0,1280,727,(c,w,h)=>{c.fillStyle='#26241f';c.fillRect(0,0,w,h);c.fillStyle='#35322b';c.fillRect(0,0,w,104);star(c,62,52,28);c.fillStyle='#f6f1e6';c.font='900 60px Arial';c.textBaseline='middle';c.fillText('Claude',112,55);for(let k=0;k<3;k++){c.fillStyle=['#5f5a4e','#5f5a4e','#e5584a'][k];c.beginPath();c.arc(w-150+k*50,52,15,0,7);c.fill()}})
  // Просьба печатается по буквам: видно только левую часть полоски.
  const ASK='Сделай мне игру на миллион!',ask=group(face,-1.13,.32,.006),paper=mesh(ask,new T.PlaneGeometry(1,1),flat(texture((c,w,h)=>{c.fillStyle='#4a463c';c.fillRect(0,0,w,h);c.fillStyle='#fff8ea';c.font='900 72px Arial';c.textBaseline='middle';c.fillText(ASK,26,h*.54,w-52)},1200,130))),caret=mesh(ask,new T.PlaneGeometry(.025,.19),flat(null,{color:0xff9a62}),0,0,.003)
  const code=sheet(2.26,.62,0,-.17,.006,1130,310,(c,w,h)=>{c.fillStyle='#14130f';c.fillRect(0,0,w,h);const f=['#ff9a62','#8ed6ff','#b6f08a','#ffd76a','#e6a8ff'];for(let y=0;y<8;y++){let x=26+(y*3%4)*34;for(let k=0;k<6;k++){const l=50+(y*37+k*61)%130;if(x+l>w-20)break;c.fillStyle=f[(y+k*2)%5];c.beginPath();c.roundRect(x,14+y*h/8,l,20,9);c.fill();x+=l+18}}});code.material.map.wrapT=T.RepeatWrapping
  const done=sheet(2.26,.62,0,-.17,.012,1130,310,(c,w,h)=>{c.fillStyle='#1f7a3d';c.beginPath();c.roundRect(0,0,w,h,36);c.fill();c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 112px Arial';c.fillText('Готово!',w/2,h*.31);c.font='900 100px Arial';c.fillStyle='#ffe27a';c.fillText('+1 000 000 €',w/2,h*.71)},{transparent:true})
  const pop=sheet(1.72,1.24,0,-.02,.02,1100,793,(c,w,h)=>{c.fillStyle='#fffaf0';c.beginPath();c.roundRect(4,4,w-8,h-8,56);c.fill();c.lineWidth=12;c.strokeStyle='#ffc93a';c.stroke();c.fillStyle='#e0182d';c.beginPath();c.roundRect(w/2-125,206,250,215,16);c.fill();c.fillStyle='#b81024';c.fillRect(w/2-145,180,290,62);c.fillStyle='#ffc93a';c.fillRect(w/2-24,180,48,241);c.lineWidth=26;for(const q of [-1,1]){c.beginPath();c.ellipse(w/2+q*58,150,56,30,q*.45,0,7);c.stroke()}c.fillStyle='#221d18';c.textAlign='center';c.textBaseline='middle';c.font='900 104px Arial';c.fillText('Вам подарок!',w/2,500);c.fillStyle='#2f9e4f';c.beginPath();c.roundRect(w/2-255,580,510,150,46);c.fill();c.fillStyle='#fff';c.font='900 88px Arial';c.fillText('ОТКРЫТЬ',w/2,659)},{transparent:true})
  const ban=sheet(W,H,0,0,.03,1280,727,(c,w,h)=>{const g=c.createRadialGradient(w/2,h/2,40,w/2,h/2,w*.62);g.addColorStop(0,'#ff2b3d');g.addColorStop(1,'#8d0011');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#fff';c.textAlign='center';c.textBaseline='middle';c.font='900 92px Arial';c.fillText('Ваш аккаунт в Claude',w/2,324,w-70);c.font='900 236px Arial';c.fillText('ЗАБАНЕН',w/2,528,w-60)})
  const arrow=group(face,0,0,.026);{const o=new T.Shape();o.moveTo(0,0);o.lineTo(0,-.21);o.lineTo(.05,-.165);o.lineTo(.088,-.245);o.lineTo(.128,-.228);o.lineTo(.093,-.148);o.lineTo(.16,-.143);o.closePath();mesh(arrow,new T.ShapeGeometry(o),flat(null,{color:0xffffff}),0,0,.002);const b=mesh(arrow,new T.ShapeGeometry(o),flat(null,{color:0x101010}),-.012,.022,0);b.scale.setScalar(1.24)}
  const glow=new T.PointLight(0xff2030,0,6);glow.position.set(M.x-.7,M.y,M.z+1.1);all.add(glow)
  // Кресло на колёсиках.
  const chair=group(all),cloth=paint(0x2b2d38,.7,.02);box(chair,cloth,0,.86,0,.95,.2,.95,.09);const back=box(chair,cloth,-.5,1.75,0,.2,1.7,.95,.09);back.rotation.z=.1;box(chair,red,-.39,1.75,0,.04,1.45,.3,.02).rotation.z=.1;tube(chair,steel,0,.5,0,.07,.6);for(let k=0;k<5;k++){const a=k*2*pi/5;link(chair,dark,[0,.2,0],[Math.cos(a)*.52,.12,Math.sin(a)*.52],.05);ball(chair,dark,Math.cos(a)*.52,.08,Math.sin(a)*.52,.08)}
  // Подарок с биркой «БАН»: зритель уже знает, что внутри.
  const gift=group(all),tie=group(gift,0,.36,0);box(gift,red,0,0,0,.78,.62,.78,.03);box(gift,paint(0xb81024,.4,.03),0,.27,0,.86,.16,.86,.03);box(gift,gold,0,0,0,.17,.64,.8,.01);box(gift,gold,0,.27,0,.18,.18,.88,.01);for(const q of [-1,1]){const o=hoop(tie,gold,q*.17,.08,0,.14,.045);o.scale.y=.65;o.rotation.z=q*.45}ball(tie,gold,0,.02,0,.08)
  const tag=mesh(gift,new T.PlaneGeometry(.62,.32),flat(texture((c,w,h)=>{c.fillStyle='#fff';c.beginPath();c.roundRect(4,4,w-8,h-8,24);c.fill();c.lineWidth=12;c.strokeStyle='#17131c';c.stroke();c.fillStyle='#d8101e';c.font='900 128px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('БАН',w/2,h*.55)},320,165),{transparent:true}),0,-.07,.41);tag.rotation.z=.08
  // Молот вылезает из монитора на пружинной руке.
  const ham=group(all),head=group(ham,-1.95,0,0),barrel=tube(head,red,0,.58,0,.82,.95,.82,40);tube(head,gold,0,.1,0,.87,.18,.87,40);tube(head,gold,0,1.06,0,.87,.18,.87,40);link(ham,wood,[-1.3,.58,0],[.1,.58,0],.12);ball(ham,steel,.12,.58,0,.2)
  const sign=mesh(head,new T.CylinderGeometry(.835,.835,.7,40,1,true,-.95,1.9),flat(texture((c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#fff';c.font='900 215px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('БАН',w/2,h*.55,w-40)},600,270),{transparent:true}),0,.58,0)
  const coil=group(all),loops=Array.from({length:14},()=>hoop(coil,steel,0,0,0,.17,.045))
  // Знак запрета: сначала плоский на экране, потом настоящая пила с зубьями.
  const badge=mesh(ban,new T.PlaneGeometry(.42,.42),flat(texture((c,w,h)=>{c.strokeStyle='#fff';c.lineWidth=30;c.lineCap='round';c.beginPath();c.arc(w/2,h/2,96,0,7);c.stroke();c.beginPath();c.moveTo(w/2-66,h/2-66);c.lineTo(w/2+66,h/2+66);c.stroke()},236,236),{transparent:true}),0,.433,.004)
  const saw=group(all),disc=group(saw),blade=paint(0x9aa3b4,.35,.6);tube(disc,blade,0,0,0,.93,.05,.93,48);for(let k=0;k<22;k++){const a=k*pi/11,o=mesh(disc,new T.ConeGeometry(.1,.26,4),blade,Math.cos(a)*1.0,0,Math.sin(a)*1.0);o.scale.z=.35;o.rotation.set(pi/2,0,-a-pi/2-.45,'YXZ');o.rotation.set(0,-a,-pi/2+.0,'YXZ')}
  for(const q of [-1,1]){const o=mesh(disc,new T.CircleGeometry(.9,48),new T.MeshStandardMaterial({color:0xb9b9b9,roughness:.55,map:texture((c,w,h)=>{c.fillStyle='#fff';c.beginPath();c.arc(w/2,h/2,w/2,0,7);c.fill();c.strokeStyle='#e0101f';c.lineWidth=w*.15;c.beginPath();c.arc(w/2,h/2,w*.41,0,7);c.stroke();c.beginPath();c.moveTo(w*.21,h*.21);c.lineTo(w*.79,h*.79);c.stroke()},512,512)}),0,q*.032,0);o.rotation.x=-q*pi/2}
  const {blood,stains,spill,dry,flow,used}=gore(all,340,95),pools=[0,1,2].map(()=>{const o=mesh(all,new T.CircleGeometry(1,40),stains.material,0,.014,0);o.rotation.x=-pi/2;return o}),split=halves(root)
  // На диске, на мониторе и на молоте остаётся кровь.
  const smears=[0,1,2,3,4,5].map(k=>ball(disc,blood,Math.cos(k*1.05)*(.45+.1*(k%3)),.04,Math.sin(k*1.05)*(.45+.1*(k%3)),.2+.05*(k%2),.02,.12)),stuck=Array.from({length:11},(_,k)=>ball(head,blood,Math.cos(k*.57)*.76,.02-.05*(k%3),Math.sin(k*.57)*.76,.13,.1+.1*(k%3),.12))
  const wetGlass=[[-.95,.4,.62,BITE+.2],[.98,-.38,.6,BITE+.45],[.75,.5,.5,THRU],[-1.0,-.42,.66,BONKS[0]],[.15,-.62,.46,BONKS[1]],[-.45,.1,.34,BONKS[1]]].map(([a,b,r,at],k)=>{const o=mesh(face,new T.PlaneGeometry(r,r),flat(splash(k%3+1),{transparent:true,depthWrite:false}),a,b,.036+k*.001);return {o,at,b}})
  // Каша, которая остаётся под молотом: комки, рёбра, зубы.
  const mash=group(all,-.95,.1,.75),bone=paint(0xfff3dc,.35,.02),flesh=paint(0xff4a55,.2,.02);for(let k=0;k<26;k++){const a=k*2.4,q=.25+.95*Math.sqrt(k/26);ball(mash,k%4?blood:flesh,Math.cos(a)*q*1.05,.06+.07*(k%3),Math.sin(a)*q*.62,.2+.06*(k%3),.08+.05*(k%2),.16)}for(let k=0;k<5;k++)link(mash,bone,[-.5+k*.25,.12,.1],[-.6+k*.3,.36+.06*(k%2),.32],.035);for(let k=0;k<7;k++)box(mash,bone,-.7+k*.24,.2,.5+.06*(k%3),.08,.1,.06,.015)
  const eyes=[0,1].map(q=>{const g=group(all);ball(g,paint(0xfffdf6,.12,.02),0,0,0,.17,.17,.17);ball(g,paint(0x6b4a2a,.2,.02),0,0,.105,.1,.1,.075);ball(g,paint(0x0c0a0c,.1,.02),0,0,.155,.05,.05,.03);ball(g,blood,0,-.02,-.15,.09,.09,.12);for(let k=0;k<3;k++)ball(g,blood,.03*(k-1),-.03*k,-.27-.09*k,.045,.045,.07);return g})
  const HEAD=new T.Vector3(0,2.6,.1),w=new T.Vector3(),v=new T.Vector3(),Z=new T.Vector3(0,0,1),hold=new T.Vector3();let n=0,sent=false,lit0=false,owed=0,took=false,cut0=1.7,fell=0,ripped=false,HIGH=3.2
  const BX=-.95,BZ=.75 // куда падает верхняя половина
  return {root:all,M,TURN,hide(){if(used())dry();split.clear();took=false},update({t,me,foe,hip,fx,x,s,D,dt,calm}){
    if(t<.3){n=fell=0;sent=lit0=ripped=false;owed=0;if(took){split.clear();took=false}if(used())dry()}
    const down=drop(t),red0=t>BAN,far=Math.max(D,3.95),amp=calm?.4:1;desk.position.y=down;face.scale.x=s;tag.scale.x=sign.scale.x=s
    /* экран */
    const u=Math.floor(ASK.length*clamp((t-.95)/1.25))/ASK.length,L=2.12*u+.0001;paper.scale.set(L,.24,1);paper.position.x=L/2;paper.material.map.repeat.x=u||.001;caret.position.x=L+.03;caret.visible=t%.4<.25&&t<2.4
    code.visible=t>2.3;code.material.map.offset.y=-(t*1.7%1);done.visible=t>3.1;done.scale.setScalar(.6+.4*ramp(t,3.1,3.22)+.06*Math.exp(-Math.max(0,t-3.2)*6)*Math.sin((t-3.2)*24))
    const g=ramp(t,GIFT,GIFT+.16);pop.visible=t>GIFT&&!red0;pop.scale.setScalar(g*(1+.05*Math.sin(t*9)*(t<PRESS?1:0))*(t>PRESS?1+1.2*ramp(t,PRESS+.1,BAN):1)+.001);const go=ramp(t,GIFT+.3,PRESS-.12);arrow.visible=t>GIFT+.1&&!red0;arrow.position.set(lerp(.95,.05,go),lerp(.55,-.42,go)-.03*(t>PRESS-.04&&t<PRESS+.09?1:0),.026)
    const since=t-BAN;ban.visible=red0;ban.scale.setScalar(red0?1+.35*Math.exp(-since*11)*amp:1);const blink=red0?.78+.22*Math.cos(since*(calm?5:13)):1;ban.material.color.setScalar(blink);glow.intensity=red0?lerp(14,4,ramp(t,9.7,9.95))*blink*(1-ramp(t,14.9,15.3)):0;badge.visible=t<FLY+.05;badge.rotation.z=-9*Math.max(0,t-SPIN)**2;badge.scale.setScalar(1+.35*ramp(t,SPIN,9.05))
    for(const q of wetGlass){q.o.visible=t>q.at;q.o.position.y=q.b-.03*Math.min(2,Math.max(0,t-q.at))}
    /* Вовико: печатает, радуется, жмёт «Открыть», каменеет, вскакивает, и его пилят */
    const sit=ramp(t,.38,.62)*(1-ramp(t,9.75,9.95)),cheer=ramp(t,3.6,3.75)*(1-ramp(t,4.9,5.1)),shock=ramp(t,BAN,BAN+.12),up0=ramp(t,9.75,9.95),tap=t<PRESS+.2?1:0,pain=ramp(t,BITE-.12,BITE),shake=pain*amp*twitch(t,67)
    me.x=(-.12*sit-.1)*(1-pain)+.05*shake;me.z=.12*(1-pain);me.ry=-.5-.35*cheer-.55*shock+.62*up0;me.y=0
    const type=q=>[1.0,.42+.07*Math.abs(twitch(t,q>0?23:19)),q*.28],mixed=(a,b,q)=>a.map((o,j)=>lerp(o,b[j],q))
    let R=mixed([.36,-.02,.46],type(1),sit*tap),Lh=mixed([.42,0,-.34],type(-1),sit*tap);R=mixed(R,[.1,1.75+.15*Math.abs(twitch(t,11)),.62],cheer);Lh=mixed(Lh,[.1,1.75+.15*Math.abs(twitch(t,11)),-.62],cheer)
    const grab=[.05,1.62,.62];R=mixed(R,grab,shock);Lh=mixed(Lh,[grab[0],grab[1],-grab[2]],shock);{const f=ramp(t,FLY+.1,FLY+.35);R=mixed(R,[.12,1.6+.14*twitch(t,23)*amp*(.3+pain),1.18],f);Lh=mixed(Lh,[.12,1.6-.14*twitch(t,23)*amp*(.3+pain),-1.18],f)}
    me.act={yaw:0,h:-.36*sit,lean:.1*sit*(1-shock)-.1*sit*tap*(1-cheer)-.12*shock*sit+.1*up0*(1-pain),look:.18*sit*tap*(1-cheer),nod:.02-.05*cheer-.26*pain,roll:shock*twitch(t,43,.03)*amp+.1*cheer*twitch(t,11)+.05*shake,R,L:Lh,rf:[lerp(.1,.62,sit),0,.3],lf:[lerp(.1,.62,sit),0,-.3],grasp:cheer>.5?'fist':shock>.5?'open':null,yell:cheer>.5||shock>.5,shut:1}
    if(t<.3)me.act=calmPose()
    if(took)me.scale=0;cut0=hip+.42
    // Кресло откатывается, когда он вскочил.
    const roll0=ramp(t,9.75,10.25);chair.position.set(-.2-2.9*roll0,down,.12);chair.rotation.set(0,-.5-5*roll0,0)
    /* соперник: показывает подарок, бросает в монитор, смеётся */
    const show=ramp(t,4.45,4.7),wind=ramp(t,TOSS-.3,TOSS-.08),thrown0=ramp(t,TOSS-.04,TOSS+.1),laugh=ramp(t,BAN+.9,BAN+1.1);foe.x=D-far;foe.ry=-.55-.3*show*(1-wind)
    let A=mixed([.36,-.02,.46],[.8,.36+.05*twitch(t,6),.42],show),B=mixed([.42,0,-.34],[.8,.36+.05*twitch(t,6),-.42],show);A=mixed(A,[.25,1.5,.42],wind);B=mixed(B,[.25,1.5,-.42],wind);A=mixed(A,[1.0,.8,.35],thrown0);B=mixed(B,[1.0,.8,-.35],thrown0);A=mixed(A,[.55,.9,.55],laugh);B=mixed(B,[.42,.35,-.5],laugh)
    foe.act={yaw:0,h:.05*laugh*Math.abs(twitch(t,12)),lean:.12*wind-.24*thrown0*(1-laugh)+.1*laugh,nod:.02-.1*laugh,roll:0,look:0,R:A,L:B,grasp:t>4.2&&t<TOSS?'open':laugh>.5?null:'open',yell:t>5.05&&t<5.5||laugh>.5&&twitch(t,12)>-.2&&t<14.8,shut:t>5.15&&t<5.45?.35:1}
    /* подарок влетел в экран */
    if(!sent&&t>CAUGHT){sent=true;fx.jolt(.5);fx.light(w.set(x+s*M.x,M.y,M.z+.5),0xffe27a,3);fx.ring?.(w.set(x+s*M.x,M.y,M.z+.3),1.5,0xffd21f,.4,false);for(let j=0;j<(calm?6:18);j++)fx.dust.spawn(x+s*M.x,M.y,M.z+.2,rnd(-3,3),rnd(-1,3),rnd(0,2.4),[0xffd21f,0xffffff,0xe0182d][j%3],rnd(.05,.12),rnd(.3,.6),{drag:.6,alpha:.95})}
    if(!lit0&&red0){lit0=true;fx.jolt(.9);if(!calm)fx.light(w.set(x+s*(M.x-.6),M.y,M.z+1),0xff2030,3)}
    /* пила: вырвалась из экрана, выросла, легла набок и прошла Вовико насквозь */
    const born=ramp(t,FLY,FLY+.4),into=ramp(t,BITE-.12,THRU-.05),gone=Math.max(0,t-THRU);saw.visible=t>FLY&&gone<.6;const arc=Math.sin(pi*born)
    saw.position.set(lerp(lerp(M.x,1.62,born),-.2,into)-9*gone,lerp(M.y+.43,cut0,born)+.35*arc+.02*shake,lerp(M.z+.1,.12,born)+.9*arc);disc.scale.setScalar(lerp(.2,1,born));saw.rotation.set(lerp(pi/2,.46,born)+.03*shake,0,lerp(0,.06,born));disc.rotation.y=-t*(calm?9:27);for(const o of smears)o.visible=t>BITE+.12
    if(!ripped&&t>FLY){ripped=true;fx.jolt(.8);fx.ring?.(w.set(x+s*M.x,M.y+.4,M.z+.3),1.6,0xff3046,.4,false);fx.debris(x+s*M.x,M.y+.4,M.z+.2,14,[0xffffff,0xe0182d,0x20222b],[.12,.1,.02],1)}
    /* половинки: верх съезжает и шлёпается на пол, ноги стоят и бьют фонтаном */
    const slide=ramp(t,THRU+.12,SAT-.28),falls=clamp((t-THRU-.3)/(SAT-THRU-.3))**2,plop=t>SAT?Math.exp(-(t-SAT)*8)*Math.cos((t-SAT)*22):0,[P,Q]=split.sides,squash=[.5,.36].reduce((a,q,j)=>a-q*clamp((t-BONKS[j])/.05),1),back0=t>BONKS[0]&&t<BONKS[1]?.09*Math.exp(-(t-BONKS[0])*7)*Math.cos((t-BONKS[0])*30):0,flatY=squash+back0
    P.g.visible=Q.g.visible=took;P.g.position.set(BX*slide+.03*twitch(t,41)*amp*Number(t<BONKS[0]),lerp(cut0,.13,falls),BZ*slide);P.g.rotation.set(0,.25*slide,.32*slide*(1-falls)+.05*twitch(t,13)*Number(t>SAT&&t<BONKS[0]));P.g.scale.set(1+.65*(1-flatY)-.08*plop,Math.max(.1,flatY)*(1+.16*plop),1+.5*(1-flatY)-.08*plop)
    const tip=clamp((t-TOPPLE)/.4)**2,knees=.06*twitch(t,17)*amp*Number(t>THRU)*(1-tip);Q.g.position.set(.75*tip,lerp(cut0,.36,tip),-.1*tip);Q.g.rotation.set(0,0,-1.5*tip+knees);if(!tip)Q.g.position.x=-cut0*Math.sin(knees)
    /* молот: вылез, замахнулся, два удара по половинке */
    const out=ramp(t,SAT+.15,SAT+.5),away=ramp(t,BONKS[1]+.55,BONKS[1]+.95);ham.visible=out>.01&&away<.99;coil.visible=ham.visible
    let raise=1;for(const b of BONKS)raise=Math.min(raise,t<b?1-clamp((t-b+.11)/.11)**2:b===BONKS[1]?ramp(t,b+.3,b+.6):ramp(t,b+.12,b+.34));const topY=.13+(HIGH-cut0)*Math.max(.1,flatY)
    ham.position.set(lerp(lerp(M.x,BX+1.95,out),M.x,away),lerp(lerp(M.y-.3,topY+.06,Math.max(0,out)),M.y-.4,away)+.12*raise*out,lerp(lerp(M.z,BZ,out),M.z,away));ham.rotation.z=-.46*raise*out;ham.scale.setScalar(Math.max(.001,out*(1-away)));ham.updateMatrix();for(const o of stuck)o.visible=t>BONKS[0]
    v.set(.2,.58,0).applyMatrix4(ham.matrix);w.set(M.x,M.y,M.z+.05);const len=v.distanceTo(w);coil.position.copy(w);coil.quaternion.setFromUnitVectors(Z,hold.copy(v).sub(w).normalize());loops.forEach((o,j)=>{o.position.set(0,.05*Math.sin(j*2+t*30)*amp,len*j/13);o.scale.setScalar(.75+.25*Math.sin(j*pi/13))})
    mash.visible=t>BONKS[1];mash.scale.setScalar(.7+.35*ramp(t,BONKS[1],BONKS[1]+.12));
    // Глаза вылетают со вторым ударом, катятся к зрителю и смотрят на него.
    eyes.forEach((g,j)=>{const a=t-BONKS[1],f=clamp(a/.75);g.visible=a>0;if(a<=0)return;const hop=a<.75?1.5*4*f*(1-f):.28*Math.abs(Math.sin((a-.75)*9))*Math.exp(-(a-.75)*4),roll=1-ramp(a,.3,1.25);g.scale.setScalar(1.2);g.position.set(BX+(j?1.75:.6)*ramp(a,0,1.0),.2+hop+.35*(1-f),BZ+.35+(j?.75:1.35)*ramp(a,0,1.05));g.rotation.set(-9*roll-.12,(j?-.25:.2),4*roll*(j?1:-1))})
    /* кровь */
    const heavy=calm?.4:1,burst=(count,X,Y,Z0,push,lift,big)=>{for(let j=0;j<count*heavy;j++){const a=rnd(0,2*pi),q=rnd(.5,push);spill(w.set(X+Math.cos(a)*.35,Y+rnd(-.1,.2),Z0+Math.sin(a)*.3),Math.cos(a)*q,rnd(.4,lift),Math.sin(a)*q*.6+.6,.03+big*Math.random()**2.2)}}
    while(fell<4&&t>[THRU,SAT,TOPPLE+.4,THRU+.02][fell]){const k=fell++;if(k===0){fx.jolt(1.1*amp);burst(110,0,cut0,.1,5,4.4,.1)}if(k===1){fx.jolt(.7*amp);fx.puff(x+s*BX,.15,14,1.1);burst(50,BX,.15,BZ,3.4,2,.07)}if(k===2){fx.jolt(.6*amp);fx.puff(x+s*1.2,.15,16,1.1);burst(40,1.7,.4,0,3,2,.07)}}
    while(n<BONKS.length&&t>BONKS[n]){const big=n===1;n++;fx.jolt((big?1.5:1)*amp);fx.puff(x+s*BX,.15,big?22:12,big?1.6:1.1,0xd4061c);fx.debris(x+s*BX,.5,BZ,big?22:9,[0xfff3dc,0xd4061c,0xfff3dc],[.1,.09,.08],1.1);burst(big?170:80,BX,topY*.6,BZ,big?6.5:4.2,big?5:3.4,big?.13:.09)}
    if(dt>0){
      if(t>BITE&&t<THRU){owed+=dt*heavy*260;const e=lerp(.45,-.35,into);while(owed>1){owed--;const q=Math.random();q<.7?spill(w.set(e+rnd(-.1,.2),cut0+rnd(-.05,.08),rnd(.1,.4)),rnd(.8,5.2),rnd(.2,3.4),rnd(-.4,2.2),rnd(.022,.07)):spill(w.set(rnd(-.3,.3),cut0,.38),rnd(-1,1),rnd(-.3,1.4),rnd(.5,1.8),rnd(.025,.06))}}
      if(took&&t<15.6){owed+=dt*heavy*(t<TOPPLE?150:70);const beat=.55+.45*Math.sin(t*13);while(owed>1){owed--;if(Math.random()<.72)t<TOPPLE+.2?spill(w.set(rnd(-.24,.24),cut0+.05,rnd(-.1,.22)),rnd(-.9,.9),rnd(2,5.4)*beat,rnd(-.4,1),rnd(.03,.085)):spill(w.set(.75+cut0*.0+rnd(0,.1),.4,rnd(-.2,.2)),-rnd(.4,1.8),rnd(.2,1.4)*beat,rnd(-.3,.8),rnd(.03,.07));else if(t<THRU+.3||t>SAT)spill(w.set(t>SAT?BX+rnd(-.45,.45):rnd(-.3,.3),t>SAT?.2:cut0,(t>SAT?BZ:0)+.25),rnd(-.6,.6),rnd(.1,.8),rnd(.2,.9),rnd(.025,.05))}}
      flow(dt)}
    const wet=ramp(t,BITE+.4,THRU+.9),big=ramp(t,SAT,SAT+.8),huge=ramp(t,BONKS[1],BONKS[1]+1);pools.forEach((o,j)=>{const z=[1.05*wet,.7*big+.75*huge,.9*ramp(t,TOPPLE+.4,TOPPLE+1.2)][j]+.001;o.visible=z>.01;o.position.set([.1,BX,.9][j],.012+j*.001,[.3,BZ+.1,.35][j]);o.scale.set(z*1.3,z*.75,1)})
  },after({t,rig,local,hands,s}){
    if(!took&&t>=THRU){took=true;split.take(rig,root,cut0)}
    if(!took&&rig.head){local(rig.head.getWorldPosition(HEAD));HIGH=HEAD.y+.62;for(const e of rig.head.userData.eyes??[])e.scale.setScalar(1+.35*ramp(t,BAN+.02,BAN+.14))}
    // Коробка лежит на ладонях, потом летит в монитор и сжимается.
    gift.visible=t>4.4&&t<CAUGHT;const f=clamp((t-TOSS)/(CAUGHT-TOSS));if(t<TOSS){hold.copy(hands.R).add(hands.L).multiplyScalar(.5);gift.position.copy(hold);gift.position.y+=.28;gift.rotation.set(0,-.25,0);gift.scale.setScalar(ramp(t,4.4,4.6)*1.05+.001)}else{gift.position.copy(hold).lerp(M,f);gift.position.y+=1.5*4*f*(1-f)*.6+.28*(1-f);gift.rotation.set(f*5,0,f*7);gift.scale.setScalar(lerp(1.05,.3,f*f))}
  },cam:()=>[1.5,2.4,10,1.5,2,0]}
}

/* ---------- Янчик: горшок ---------- */
function planting(root){
  const all=group(root),pot=group(all),stem=group(all),can=group(all),RIM=1.34
  tube(pot,0xc1622f,0,.6,0,1.0,1.2,.72,36);tube(pot,0xd9773d,0,1.22,0,1.12,.28,1.08,36);tube(pot,0x3f2a1c,0,RIM-.02,0,1.0,.06,1,36)
  for(let j=0;j<20;j++){const a=j*2.4,r=.92*Math.sqrt((j+3)/23);ball(pot,j%3?0x4a3122:0x5d3f2a,Math.cos(a)*r,RIM+.02,Math.sin(a)*r,.16,.1,.15)}
  const heart=new T.Shape();heart.moveTo(0,-.2);heart.bezierCurveTo(-.36,.05,-.2,.32,0,.13);heart.bezierCurveTo(.2,.32,.36,.05,0,-.2);const h=mesh(pot,new T.ShapeGeometry(heart),lit(0xfff0dc),0,.62,.9);h.rotation.x=.24;h.scale.setScalar(1.3)
  // Цветок из макушки.
  const green=paint(0x3f9a4a,.6,0),stalk=group(stem);tube(stalk,green,0,.55,0,.075,1.1,.095)
  for(const s of [-1,1]){const l=ball(stalk,0x57b45a,s*.32,.5,0,.34,.07,.17);l.rotation.z=s*.55}
  const bloom=group(stem,0,1.1,0);for(let j=0;j<9;j++){const a=j*2*pi/9;ball(bloom,j%2?0xff5f9a:0xff86b4,Math.cos(a)*.42,Math.sin(a)*.42,0,.25,.25,.11)}ball(bloom,0xffc62e,0,0,.07,.27,.27,.15)
  for(const s of [-1,1])ball(bloom,0x5a2f1a,s*.09,.06,.21,.032);const grin=hoop(bloom,0x5a2f1a,0,-.03,.2,.1,.018);grin.scale.y=.6
  const tin=paint(0x2f8fe0,.3,.25);tube(can,tin,0,0,0,.36,.62,.4);link(can,tin,[-.3,-.16,0],[-.95,.3,0],.07);const rose=tube(can,0xffd23f,-1.0,.34,0,.19,.12,.09);rose.rotation.z=.95;const grip=hoop(can,0xffd23f,.3,.12,0,.27,.045);grip.scale.set(.9,1.1,1)
  const water=group(all);hose(water,[0x3fb4ff,0xbfeaff],16,8);const FROM=new T.Vector3(),TO=new T.Vector3()
  const pouring=t=>ramp(t,1.55,1.75)*(1-ramp(t,2.75,2.95))
  let thud=false,plop=false
  return {root:all,wide:.55,update({t,me,foe,hip,fx,x,D,dt,calm}){
    if(t<.2)thud=plop=false
    const rise=ramp(t,.18,.42),u=clamp((t-.12)/.64),inside=t>.76,grown=ramp(t,2.45,3.4)
    pot.position.y=-1.75*(1-rise)+(inside?-.05*Math.exp(-(t-.76)*9)*Math.cos((t-.76)*30):0)
    const deep=RIM-.02-hip;me.y=inside?deep-.12*Math.exp(-(t-.76)*8)*Math.sin((t-.76)*24):t>.12?deep*u+4*u*(1-u)*2.0:0
    const legs=inside||u>.4?1:0,wave=twitch(t,3.2,.05),bob=grown*twitch(t,2.4,.05)
    me.act={h:0,yaw:-.5*rise,look:-.35*rise,nod:.14*grown+(t<1.5?.1:0),roll:bob,lean:0,
      R:inside?[lerp(.3,-1.0,grown),lerp(.16,1.05,grown)+wave,lerp(.7,.3,grown)]:[-.7,1.35,.5],L:inside?[lerp(.8,1.05,grown),lerp(.16,1.15,grown)-wave,lerp(-.2,.1,grown)]:[.8,1.4,0],
      yell:t>.12&&t<1.1,shut:grown>.6?.2:1}
    if(legs){me.act.rf=[.16,.32-me.y,.24];me.act.lf=[-.16,.32-me.y,-.24]}
    if(t<.12)me.act=calmPose()
    if(!thud&&t>.2){thud=true;fx.puff(x,.3,20,1.3)}
    if(!plop&&inside){plop=true;fx.debris(x,RIM+.1,.2,26,[0x4a3122,0x6b4a30,0x2f2018],[.12,.1,.12],.6);fx.jolt(.5)}
    // Подошла, полила, отошла.
    const near=D-3.05,go=ramp(t,.85,1.4)-ramp(t,3.3,4),walk=t>.85&&t<1.4?1:t>3.3&&t<4?-1:0,up=ramp(t,.62,.95)*(1-ramp(t,3.0,3.3)),p=pouring(t),tilt=.52*p
    // Лейка: ближняя рука на ручке, дальняя ладонь под дном. Льёт — наклоняется вся вместе с руками.
    const top=[lerp(.44,.68,p),lerp(.84,1.22,p),.28],under=beside(top,tilt,.56,-.55,.05),way=[Math.sin(tilt),Math.cos(tilt),0]
    foe.x=near*go;foe.act={walk,gait:near*go*3.2,h:.06*up,lean:.04*up,nod:.16*up,R:[.36,0,.46].map((v,k)=>lerp(v,top[k],up)),L:[.42,0,-.34].map((v,k)=>lerp(v,under[k],up)),hold:t>.7&&t<2.42?{R:{r:.052,up:way,bend:.97},L:{pose:'cup',palm:way}}:null}
    can.visible=t>.75&&t<2.42
    stem.visible=grown>.01;stalk.scale.set(1,grown+.001,1);bloom.position.y=1.12*grown;bloom.scale.setScalar(Math.max(.001,ramp(t,2.9,3.35)*(1+.25*Math.exp(-Math.max(0,t-3.35)*7)*Math.sin((t-3.35)*22))));bloom.rotation.z=calm?0:.14*twitch(t,2.4)
    if(dt&&t>3.35&&t<3.42)fx.debris(x,4,.4,16,petals,[.13,.09,.02],.8)
  // На крупном плане макушки лейка мешает, поэтому её уже нет.
  },after({t,head,own,local}){
    stem.position.copy(head);stem.position.y+=.46
    const p=pouring(t);can.scale.setScalar(1.15*smooth((t-.75)/.2)+.001);if(can.visible)own.grips.R.put(can,{at:[.543,.12,0],axis:[0,1,0],front:[-1,0,0]})
    can.updateMatrixWorld(true);local(FROM.set(-1.06,.38,0).applyMatrix4(can.matrixWorld));TO.set(.55,RIM,.42)
    water.visible=p>.9&&can.visible;if(water.visible)water.userData.pour(FROM,TO,.12,0,1,u=>.13+.13*u,t)
  },cam:t=>{const up=ramp(t,2.4,3.2);return [1.1,2.5,lerp(9.6,11.2,up),1.1,lerp(2.35,3.0,up)]}}
}

// Что переходит двойнику бойца: и наклейки (татуировки, надписи, синяки), но не тень под ногами. facing переводит точку сцены в координаты бойца, повёрнутого на ry.
const copied=o=>o.isMesh&&!o.isInstancedMesh&&o.name!=='тень'&&o.geometry.attributes.normal&&!(o.material.transparent&&o.material.opacity<.02)
const facing=(x,y,z,ry)=>[x*Math.cos(ry)-z*Math.sin(ry),y,x*Math.sin(ry)+z*Math.cos(ry)]

/* ---------- Янчик: «Позвать бомжих» ---------- */
// Сюжет Вовы, 26 декабря: бомжихи держат Янчика под мышки, победитель жёстко избивает, разбивает о голову бутылку водки, и её уносят в отключке, ноги волочатся по полу.
const GRAB=2.5,BLOWS=[[3.72,'R','gut'],[4.2,'R','left'],[4.52,'L','right'],[4.95,'L','gut'],[5.3,'R','left'],[5.46,'L','right'],[5.62,'R','left'],[6.1,'R','up']],SMASH=7.6,LIMP=7.72,HAUL=8.55,AWAY=11.6
function friends(root,world,i,color){
  const all=group(root),crew=['lida','toma'].map((id,n)=>({rig:fighter(group(world),i,color,id,true),n,at:new T.Vector3(),body:{id:i,player:{color},hero:id,hp:100,energy:0,guard:0,last:-9}}))
  for(const {rig} of crew)rig.root.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true})
  // Клетчатая сумка челнока, мухи, бутылка водки и розочка от неё, звёзды вокруг головы.
  const bag=group(all),check=new T.MeshStandardMaterial({roughness:.8,map:texture((c,w,h)=>{c.fillStyle='#f3f1ea';c.fillRect(0,0,w,h);for(let k=0;k<8;k++){c.fillStyle=k%2?'#c8283acc':'#2b4fa8cc';c.fillRect(k*w/8,0,w/18,h);c.fillRect(0,k*h/8,w,h/18)}},256,256)})
  box(bag,check,0,.36,0,.95,.68,.42,.07);for(const z of [-.12,.12]){const o=hoop(bag,0x2b4fa8,0,0,0,.2,.025);o.scale.y=1.3;const strap=group(bag,0,.7,z);strap.rotation.x=z<0?.43:-.43;strap.add(o)}box(bag,0x2b2b33,0,.705,0,.9,.02,.04) // ручки сходятся наверху, в одном кулаке
  const flies=Array.from({length:8},(_,j)=>({o:ball(all,0x14141a,0,0,0,.022),j}))
  const bottle=group(all),tail=group(all),clear=new T.MeshStandardMaterial({color:0xd6f1fb,roughness:.05,metalness:.15,transparent:true,opacity:.75});vodka(bottle);bottle.scale.setScalar(1.5);if(i)bottle.traverse(o=>{if(o.geometry?.type==='PlaneGeometry')o.scale.x=-1}) // сцена отражена, надпись нет
  tube(tail,clear,0,.62,0,.08,.4,.1);for(let k=0;k<7;k++){const a=k*.9,o=mesh(tail,new T.ConeGeometry(.045,.16+.1*(k%3)/2,5),clear,Math.cos(a)*.1,.36,Math.sin(a)*.1);o.rotation.set(Math.sin(a)*.4,0,pi-Math.cos(a)*.4)}
  const five=new T.Shape();for(let k=0;k<10;k++){const a=k*pi/5+pi/2,r=k%2?.07:.16;five[k?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}
  const stars=Array.from({length:6},(_,j)=>({o:mesh(all,new T.ExtrudeGeometry(five,{depth:.03,bevelSize:.015,bevelThickness:.015,bevelSegments:2}),lit(0xffd23f),0,0,0),j}))
  const {blood,spill,dry,flow,used,stains}=gore(all,240,90),wet=gore(all,160,40);wet.blood.color.set(0xc4ecff);wet.blood.transparent=true;wet.blood.opacity=.6;wet.blood.emissive.set(0x5a94a8);wet.stains.material.color.set(0x9fc6d6);wet.stains.material.emissive.set(0x0a1a22);wet.stains.material.transparent=true;wet.stains.material.opacity=.55
  const tooth=[0,1].map(()=>ball(all,0xfffbf0,0,0,0,.05,.065,.04)),HIM=new T.Vector3(0,2.6,.3),HOLD=new T.Vector3(),w=new T.Vector3(),v=new T.Vector3(),UP=new T.Vector3(0,1,0),Y=new T.Vector3();let marks=[],beats=0,smashed=false,owed=0,steps=0,winner=1.17
  const mix=(a,b,k)=>a.map((q,j)=>lerp(q,b[j],k)),RY=-1.02,TRAVEL=.42
  const wipe=()=>{for(const {rig} of crew)rig.root.visible=false;for(const o of marks){o.removeFromParent();o.geometry.dispose()}marks=[];if(used())dry();if(wet.used())wet.dry()}
  const bump=(t,a,k=7)=>t<a?0:Math.exp(-(t-a)*k)
  return {root:null,wide:.5,hide:wipe,update(c){
    const {t,g,me,foe,hip,fx,x,s,D,dt,calm}=c,amp=calm?.35:1
    if(t<.3){beats=steps=0;smashed=false;if(used())dry();if(wet.used())wet.dry()}
    const held=ramp(t,GRAB,GRAB+.16),limp=ramp(t,LIMP,LIMP+.3),haul=ramp(t,HAUL-.35,HAUL+.1),go=clamp((t-HAUL)/(AWAY-HAUL)),far=6.6*(go*.75+.25*go*go),pull=1+.12*Math.sin(t*9)
    /* Янчик: держат, бьют, обмякла, волокут пятками по полу */
    const ry=lerp(RY*ramp(t,1.95,2.3),TRAVEL,haul),tilt=.72*haul,H=hip+.52,front=[Math.cos(ry),-Math.sin(ry)],side=[Math.sin(ry),Math.cos(ry)]
    me.ry=ry;me.rz=tilt;me.x=-far*Math.cos(TRAVEL)+(haul?-.05*pull:0);me.z=.15+far*Math.sin(TRAVEL);me.y=lerp(.3*held+.05*held*twitch(t,8)*(1-limp)*amp,.02,limp*(1-haul)*.6+haul);if(t>AWAY)me.scale=0
    const hit=type=>BLOWS.reduce((m,[a,,k])=>k===type?Math.max(m,bump(t,a)):m,0),gut=hit('gut'),left=hit('left'),right=hit('right'),jaw=t>6.1?Math.exp(-(t-6.1)*2.2):0,bonk=bump(t,SMASH,5)
    const kick=held*(1-limp)*(t<3.6?1:.45)*amp,q=twitch(t,13),weak=ramp(t,4.2,6.2)
    const arms=z=>mix(mix([.36,-.02,z*.46],[.02,.62,z*.92],held),[.06,.3,z*.86],limp)
    me.act={yaw:-.22*left+.22*right,look:(-.62*left+.62*right)*(1-.4*jaw)+.18*(1-held)*ramp(t,2,2.2)*twitch(t,11),roll:.16*left-.16*right+.2*limp*(1-haul)-.25*haul+.03*limp*twitch(t,3),nod:.05+.12*gut+.55*jaw-.34*bonk-.3*weak*(1-jaw)*(1-limp)*.4-.42*limp,lean:-.42*gut+.2*jaw-.12*limp*(1-haul),h:0,
      R:arms(1),L:arms(-1),rf:[.1+.34*kick*q+.3*gut,held*(.02+.16*kick*(1+q))+.1*gut,.2],lf:[.1-.34*kick*q+.3*gut,held*(.02+.16*kick*(1-q))+.1*gut,-.2],
      yell:t>1.98&&t<LIMP,shut:t>LIMP?.02:Math.max(left,right,gut)>.35?.15:lerp(1,.55,weak),grasp:held>.5&&t<LIMP?'open':'relax'}
    if(t<1.95)me.act=calmPose();if(t>4.2)me.tint=[.75,.12,.16,.07]
    if(haul>0){me.act.rf=[.12,.04+.05*Math.abs(twitch(t,7)),.3];me.act.lf=[.02,.04+.05*Math.abs(twitch(t,7.7)),-.12]}
    /* бомжихи */
    const back=[me.x-front[0]*Math.sin(tilt)*H,me.y+Math.cos(tilt)*H,me.z-front[1]*Math.sin(tilt)*H]
    for(const {rig,n,at,body} of crew){
      const e=n?1:-1 // −1 стоит слева и ближе к камере, +1 справа и дальше
      const gap=lerp(n?1.16:1.0,.9,haul),rear=n?.2:.5,home=[back[0]-e*side[0]*gap-front[0]*rear,back[2]-e*side[1]*gap-front[1]*rear],came=clamp((t-.75)/(GRAB-.2-.75)),slow=ramp(came,0,1)
      // Идут плечом к плечу на камеру, потом расходятся по бокам.
      const px=lerp(-5.6+n*1.25,home[0],slow),pz=lerp(.9-n*.35,home[1],slow)+(n?-1.0:.35)*Math.sin(pi*slow),turn=ramp(t,HAUL-.3,HAUL+.05)
      at.set(px,0,pz);const face=lerp(lerp(-.95,RY+(n?-.3:.25),ramp(came,.6,1)),-(pi-TRAVEL),turn),walk=came<1&&t>.75||t>HAUL
      const pit=[back[0]-e*side[0]*.24,back[1]-.06,back[2]-e*side[1]*.24],grip=ramp(t,GRAB-.16,GRAB),near=facing(pit[0]-px,pit[1]-rig.hip,pit[2]-pz,face),inner=near[2]>0?'R':'L',outer=inner==='R'?'L':'R',z=outer==='R'?1:-1
      const swing=.2*Math.sin(t*9+n*pi)*Number(walk),reach=facing(pit[0]+front[0]*.3-px,pit[1]-.12-rig.hip,pit[2]+front[1]*.3-pz,face),strain=gut+left+right+bonk
      // Лида несёт сумку: сначала в ближней руке, на обратном пути в свободной. Пока держит Янчика, сумка стоит на полу.
      const load=t<GRAB?'R':outer,carry=n?0:t<GRAB?1-ramp(t,GRAB-.42,GRAB-.24):ramp(t,HAUL-.12,HAUL+.1);Object.assign(crew[n],{load,face})
      const act={h:-.05-.12*haul,lean:-.1*Number(walk)-.12*haul+.05*strain,yaw:0,roll:.05*Math.sin(t*9+n)*Number(walk),look:(near[2]>0?.3:-.3)*grip*(1-turn)*-1,nod:.02+.05*strain+(t>3.2&&t<HAUL?.05*Math.abs(twitch(t,8,1)):0),shut:1,yell:strain>.35||t>1.1&&t<1.7,
        [inner]:mix([.42,.12+swing,inner==='R'?.44:-.44],near,grip),[outer]:mix([.4,.1-swing,z*.48],reach,grip*(1-turn)),grasp:grip>.5?'grip':'relax'}
      if(carry>0){act[load]=mix(act[load],[.2,-.12+.02*twitch(t,18),load==='R'?.5:-.5],carry);act.hold={[load]:{r:.045,up:[1,0,0]}}}
      rig.root.visible=t>.7&&t<AWAY;if(!rig.root.visible)continue
      body.walk=walk?1:0;body.gait=(t>HAUL?far*2.6:slow*13)+n*pi
      rig.update(body,g,x+s*px,{x:0,y:0,z:pz,rx:0,ry:face,rz:0,scale:1,flat:0,act},aimAt('ira',3));rig.root.updateMatrixWorld(true)
    }
    /* победитель */
    winner=statures[g.winner.hero];const X=lerp(lerp(D,1.72,ramp(t,2.9,3.5)),2.35,ramp(t,6.35,6.7)),X2=lerp(X,1.62,ramp(t,7.2,7.5)),Xf=lerp(X2,2.7,ramp(t,8.0,8.5)),z0=.85*ramp(t,2.9,3.5),face=lerp(0,.5,ramp(t,6.4,6.7)*(1-ramp(t,7.15,7.35))+ramp(t,HAUL,HAUL+.3)*.6)
    foe.x=D-Xf;foe.z=z0;foe.ry=-face+(t<.95?-.6*ramp(t,.05,.25):0)
    const to=(px,py,pz)=>{const dx=px-Xf,dz=pz-z0,th=face;return [-dx*Math.cos(th)+dz*Math.sin(th),py-winner-.02,dx*Math.sin(th)+dz*Math.cos(th)]}
    let R=[.42,.42,.4],L=[.48,.42,-.36],lean=0,yaw=0
    if(t<3){R=[.36,-.02,.46];L=[.42,0,-.34]}
    if(t<.95){const u=ramp(t,.05,.22)*(1-ramp(t,.75,.92));R=mix(R,[.36,1.02,.14],u)}
    for(const [a,h,k] of BLOWS){const z=h==='R'?1:-1,wind=ramp(t,a-.26,a-.09)*(1-ramp(t,a-.09,a-.01)),out=ramp(t,a-.09,a)*(1-ramp(t,a+(k==='up'?.2:.07),a+(k==='up'?.4:.24)));if(wind+out<=0)continue
      const goal=k==='gut'?to(.28,me.y+hip+.28,.4):k==='up'?to(HOLD.x+.3+.12*ramp(t,a,a+.14),HOLD.y-.3+.95*ramp(t,a-.02,a+.14),HOLD.z+.1):to(HIM.x+.26,HIM.y,HIM.z+z*-.1),from=k==='up'?[.25,-.1,z*.5]:[-.3,k==='gut'?.35:.85,z*.72];const p=mix(mix(h==='R'?R:L,from,wind),goal,out);if(h==='R')R=p;else L=p;lean+=.1*wind-.24*out;yaw+=z*(-.3*wind+.35*out)}
    const show=ramp(t,6.5,6.8)*(1-ramp(t,7.15,7.3)),cock=ramp(t,7.15,7.42)*(1-ramp(t,7.5,SMASH)),down=ramp(t,7.5,SMASH)*(1-ramp(t,7.9,8.3))
    // Бутылка в кулаке горлышком вниз. Y — куда смотрит донышко: сначала вверх, в замахе назад, в ударе на голову.
    const turn=lerp(lerp(pi*.6,pi*.3,ramp(t,7.15,7.42)),pi*1.02,ramp(t,7.5,SMASH));Y.set(Math.cos(turn),Math.sin(turn),.05).normalize();const glassUp=[-Y.x*Math.cos(face)+Y.z*Math.sin(face),Y.y,Y.x*Math.sin(face)+Y.z*Math.cos(face)]
    R=mix(R,[.62,.95,.34],show);R=mix(R,[-.12,1.5,.42],cock);R=mix(R,to(HIM.x+.62,HIM.y+.42,HIM.z+.06),down);lean+=.14*cock-.24*down;yaw+=-.3*cock+.25*down
    if(t>8.3){R=[.36,-.02,.46];L=[.42,0,-.34]}
    const step=t>2.9&&t<3.5||t>6.35&&t<6.7||t>8&&t<8.5
    foe.act={walk:step?1:0,gait:Xf*3,R,L,lean,yaw,h:-.05*Number(t>3.5&&t<6.3),nod:t<.95?.04:.02,look:0,roll:0,shut:1,yell:t<.9||BLOWS.some(([a])=>t>a-.12&&t<a+.14)||cock+down>.3||show>.5,grasp:t>3?'fist':null,hold:t>6.42&&t<8.4?{R:{r:.08,up:glassUp,bend:.95}}:null}
    /* кровь, осколки, шаги */
    const S=(n,p,dx,dy,spread,vmax,size)=>{for(let j=0;j<n*(calm?.4:1);j++)spill(p,dx*rnd(.4,1)*vmax+rnd(-spread,spread),dy*rnd(.3,1)*vmax+rnd(0,spread),rnd(-.3,1)*spread+.4,rnd(size*.4,size))}
    while(beats<BLOWS.length&&t>BLOWS[beats][0]){const [,h,k]=BLOWS[beats++];fx.jolt(k==='up'?1:k==='gut'?.6:.55);v.copy(HIM);v.z+=.25;w.set(x+s*(k==='gut'?.2:HIM.x+.2),k==='gut'?hip+.5:HIM.y,.8);fx.flash(w,k==='up'?2.4:1.3,0xffe0c0);if(k!=='gut')v.y-=.15
      S(k==='up'?80:k==='gut'?12:26,v,k==='up'?-.35:k==='left'?-.9:k==='right'?.8:.5,k==='up'?1:.4,k==='up'?1.4:.9,k==='up'?4.6:3.2,.07)}
    if(!smashed&&t>SMASH){smashed=true;fx.jolt(1.2);w.set(x+s*HIM.x,HIM.y+.45,HIM.z+.3);fx.flash(w,3.2,0xe6f8ff);fx.debris(x+s*HIM.x,HIM.y+.5,HIM.z+.25,44,shards,[.17,.12,.02],1.3);v.copy(HIM);v.y+=.45;for(let j=0;j<(calm?50:130);j++){const a=rnd(0,2*pi),r=rnd(.8,4.6);wet.spill(v,Math.cos(a)*r,rnd(.4,3.4),Math.sin(a)*r*.6+.6,rnd(.018,.055))}S(36,v,0,.8,2,3,.065)}
    if(dt){flow(dt);wet.flow(dt)
      if(t>LIMP&&t<AWAY){owed+=dt*14;while(owed>1){owed--;v.copy(HIM);v.y-=.2;v.z+=.3;spill(v,rnd(-.1,.1),0,rnd(0,.15),rnd(.025,.045));if(t<8.4)wet.spill(v,rnd(-.3,.3),0,rnd(0,.2),rnd(.02,.04))}}
      if(t>HAUL&&t>steps){steps=t+.17;fx.puff(x+s*(me.x+.2),.1,2,.35)}}
    tooth.forEach((o,j)=>{const a=t-6.1,d=j?1.15:.8;o.visible=a>0&&a<1.4;o.position.set(HOLD.x-d*a*1.3,Math.max(.05,HOLD.y+3.4*a*d-4.9*a*a),HOLD.z+.5+.9*a);o.rotation.set(a*9,a*7,j)});if(t<6.1)HOLD.copy(HIM)
  },after(c){
    const {t,rig,own,local,hands,s}=c;local(rig.head.getWorldPosition(HIM))
    // Сумку Лида несёт в свободной руке, пока держит, сумка стоит рядом.
    const {rig:lida,load,face}=crew[0],stands=ramp(t,GRAB-.42,GRAB-.24)*(1-ramp(t,HAUL-.12,HAUL+.1));bag.visible=t>.7&&t<AWAY;local(lida.grips[load].at(w))
    bag.position.set(lerp(w.x,-1.75,stands),lerp(Math.max(0,w.y-.93),0,stands),lerp(w.z,1.05,stands));bag.rotation.set(0,lerp(face,.35,stands),.06*twitch(t,9)*(1-stands))
    flies.forEach(({o,j})=>{const {rig:b}=crew[j%2];o.visible=t>.7&&t<AWAY;if(!o.visible)return;local(w.copy(b.spots.head()));o.position.set(w.x+.62*Math.sin(t*(3+j*.4)+j*2),w.y+.42+.22*Math.sin(t*(5+j*.3)+j),w.z+.5*Math.cos(t*(3.4+j*.3)+j*1.7))})
    // Бутылка: горлышком в кулаке, донышком вверх, на ударе вытянута к голове.
    bottle.visible=t>6.5&&t<SMASH;tail.visible=t>=SMASH&&t<8.4;if(bottle.visible){bottle.scale.setScalar(1.5*ramp(t,6.5,6.66)+.001);own.grips.R.put(bottle,{at:[0,.45,0],axis:[0,-1,0]})}if(tail.visible)own.grips.R.put(tail,{at:[0,.6,0],axis:[0,-1,0]})
    stars.forEach(({o,j})=>{const a=t*3.4+j*pi/3,k=ramp(t,LIMP+.05,LIMP+.25);o.visible=k>0&&t<AWAY;o.scale.setScalar(k*(.8+.2*twitch(t,6,j%2?1:-1))+.001);o.position.set(HIM.x+.72*Math.cos(a),HIM.y+.62+.08*Math.sin(a*2),HIM.z+.5*Math.sin(a));o.rotation.y=a*.6})
    if(!marks.length){let face=null;rig.root.traverse(o=>{if(o.userData.face)face=o});if(face)[[.05,-.17,.028,4.2],[.06,-.23,.03,4.24],[.055,-.3,.026,4.55],[-.2,-.05,.04,4.53],[.2,.08,.045,5.32],[.23,-.02,.032,5.5],[-.1,-.36,.03,5.5],[.02,-.42,.036,6.12],[-.06,-.46,.028,6.14],[.12,.3,.06,SMASH+.02],[.1,.2,.045,SMASH+.08],[.09,.1,.034,SMASH+.2],[-.08,.32,.045,SMASH+.05]].forEach(([a,b,r,at])=>{const o=ball(face,blood,...face.userData.face(a,b,.002),r,r*1.35,.012);o.rotation.y=a*1.7;o.userData.at=at;marks.push(o)})}
    for(const o of marks)o.visible=t>o.userData.at
  }}
}
/* ---------- Альбина победила: «Губки бантиком» ---------- */
// Сюжет Вовы, 28 декабря, второй порядок: сначала жестоко избивает, потом колет себе губы (не сильно), тот же шприц всаживает в лоб сопернику и остатком
// накачивает ему голову, достаёт из кармана телефон, и дальше мы смотрим его камерой: трясёт, поднимает вверх, ловит кадр, губки, два пальца, снимок.
// Потом снимок застывает и улетает в инсту: лайки и комментарии. Люди и ники в ленте выдуманы.
// Рука с телефоном тянется к самой камере и уходит за край кадра, поэтому пустого кулака на экране нет. Кадр считает selfie, по нему же ставим руку.
const PRICK=6.3,PUNCH=[[1.5,'R','right'],[1.8,'L','left'],[2.12,'R','gut'],[2.52,'R','up']],DOWN=3.25,POUND=[3.95,4.25,4.52,4.78,5.04],STAB=7.95,SQUEEZE=8.3,PUFFED=9.15,POUCH=9.75,LIVE=10.4,POISED=11.75,CHEESE=12.6,FEED=13.6,POSTED=14.6,SAVED=18.1
const REPLIES=[['kisa_92','Губы огонь!','#ff5f93'],['doktor_vlad','Шприц верните','#3aa0e6'],['mama','Шапку надень!','#f0a020'],['sosed_snizu','Живые есть?','#5fb04a'],['beauty.stuttgart','Беру запись','#a05fe0'],['himik_ok','Чем колола?','#e0563a']].map((v,k)=>[...v,14.85+k*.4])
const selfie=(t,P,H)=>{
  const up=ramp(t,LIVE+.35,POISED-.1),k=1-ramp(t,LIVE+.4,POISED+.25),q=.018+.1*k,over=.12*Math.sin(clamp((t-POISED+.35)/.7)*pi),a=[H.x+.75,.95,H.z+2.5,H.x-.1,H.y+.25],b=[P.x+.3,2.95,4.1,P.x+.24,1.4]
  const c=a.map((v,n)=>lerp(v,b[n],up));c[1]+=over;c[4]+=over*.6
  return [c[0]+q*Math.sin(t*9.1),c[1]+q*.8*Math.sin(t*11.7+1),c[2],c[3]+q*1.5*Math.sin(t*7.3+2),c[4]+q*1.6*Math.sin(t*13.1)]
}
function filler(root,world,i){
  const all=group(root),needle=group(all),phone=group(all),pout=group(all),pool=group(all),glassy=new T.MeshStandardMaterial({color:0xdff2ff,transparent:true,opacity:.42,roughness:.08,metalness:.1,depthWrite:false}),juice=new T.MeshStandardMaterial({color:0xff5fa2,emissive:0xd81b6a,emissiveIntensity:.5,roughness:.15}),steel=paint(0xdfe6ee,.18,.9),white=paint(0xf6f8fb,.4,.03),black=paint(0x15171e,.25,.2)
  // Шприц: ось y от иглы к поршню, кончик иглы в нуле.
  tube(needle,steel,0,.17,0,.013,.34);tube(needle,white,0,.36,0,.05,.07,.03);tube(needle,glassy,0,.68,0,.12,.58,.12,24);hoop(needle,white,0,.97,0,.13,.022).rotation.x=pi/2
  const dose=tube(needle,juice,0,.68,0,.1,.54,.1,24),rodder=group(needle);tube(rodder,black,0,0,0,.105,.05,.105,24);tube(rodder,white,0,.27,0,.03,.54);tube(rodder,white,0,.55,0,.12,.035,.12,24)
  for(let k=0;k<5;k++)box(needle,black,0,.5+k*.09,.121,.07,.012,.006)
  // Губы: верхняя с выемкой из двух половин, нижняя одной подушкой. Начало у рта.
  const gloss=new T.MeshStandardMaterial({color:0xe23a68,roughness:.12,metalness:.02,emissive:0x8a1038,emissiveIntensity:.25}),shine=new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.75,depthWrite:false}),upper=group(pout),lower=group(pout)
  for(const q of [-1,1]){const o=ball(upper,gloss,q*.15,.115,.05,.2,.125,.16);o.rotation.z=-q*.2;ball(upper,gloss,q*.31,.02,0,.1,.08,.1);ball(upper,shine,q*.13,.17,.185,.05,.018,.012).rotation.z=-q*.3}
  ball(lower,gloss,0,-.12,.06,.3,.15,.18);ball(lower,shine,-.09,-.08,.232,.07,.022,.012);box(pout,paint(0x6e1030,.6,0),0,0,.14,.5,.022,.05,.01)
  // Телефон и то, что он показывает, пока его видно со стороны.
  box(phone,black,0,0,0,.42,.82,.06,.05);box(phone,lit(0xbfe2ff),0,0,.034,.37,.75,.006,.03);for(const [a,b] of [[-.11,.3],[-.11,.19],[-.02,.3]])tube(phone,steel,a,b,-.035,.04,.03,.04,16).rotation.x=pi/2
  // Экран селфи целиком: рамка телефона, вырез камеры, кнопка съёмки. Лежит прямо на экране, поэтому не зеркалится.
  const sheet=(map,order,z=1)=>{const o=mesh(all,new T.PlaneGeometry(2,2),new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthTest:false,depthWrite:false,uniforms:{map:{value:map},at:{value:new T.Vector4(0,0,1,1)},k:{value:0}},vertexShader:'varying vec2 u;uniform vec4 at;void main(){u=uv;gl_Position=cameraPosition.y<0.?vec4(2.,2.,2.,1.):vec4(position.xy*at.zw+at.xy,0.,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D map;uniform float k;void main(){vec4 c=texture2D(map,u);gl_FragColor=vec4(min(c.rgb,1.2),min(c.a,1.)*k);\n#include <colorspace_fragment>\n}'}),0,0,0);o.frustumCulled=false;o.castShadow=false;o.renderOrder=order;o.visible=false;return {o,u:o.material.uniforms}}
  const frame=sheet(texture((c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#07080c';c.fillRect(0,0,w,h);c.globalCompositeOperation='destination-out';c.beginPath();c.roundRect(w*.035,h*.05,w*.93,h*.9,70);c.fill();c.globalCompositeOperation='source-over'
    c.strokeStyle='#4a505f';c.lineWidth=7;c.beginPath();c.roundRect(w*.012,h*.018,w*.976,h*.964,100);c.stroke();c.fillStyle='#07080c';c.beginPath();c.roundRect(w*.05,h*.38,w*.026,h*.24,24);c.fill()
    c.fillStyle='rgba(0,0,0,.35)';c.fillRect(w*.865,h*.05,w*.07,h*.9);c.beginPath();c.roundRect(w*.92,h*.05,w*.045,h*.9,[0,70,70,0]);c.fill();c.lineWidth=9;c.strokeStyle='#fff';c.beginPath();c.arc(w*.912,h*.5,50,0,7);c.stroke();c.fillStyle='#fff';c.beginPath();c.arc(w*.912,h*.5,38,0,7);c.fill()
    c.lineWidth=6;c.beginPath();c.arc(w*.912,h*.73,22,.6,5.6);c.stroke();c.fillStyle='#ff5f93';c.beginPath();c.roundRect(w*.912-24,h*.27-24,48,48,12);c.fill()},1600,900),42)
  const flash=sheet(texture((c,w,h)=>{c.fillStyle='#fff';c.fillRect(0,0,w,h)},8,8),48),love=texture((c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#ff2f5f';c.strokeStyle='#fff';c.lineWidth=9;c.beginPath();c.moveTo(w/2,h*.86);c.bezierCurveTo(-w*.12,h*.45,w*.2,h*-.02,w/2,h*.3);c.bezierCurveTo(w*.8,h*-.02,w*1.12,h*.45,w/2,h*.86);c.fill();c.stroke()},160,160)
  const hearts=Array.from({length:26},(_,k)=>({...sheet(love,47),x:-.86+1.04*((k*7)%26)/26,d:k*.11,r:.04+.02*(k%3),w:k}))
  // Заслонка: сама не видна, но пишет глубину «вплотную к стеклу» там, где лежит экран телефона. Без неё размытие дальнего плана и тени в углах (post.js) считаются по спрятанной за экраном сцене, и сквозь ленту проступает силуэт.
  const shield=mesh(all,new T.PlaneGeometry(2,2),new T.ShaderMaterial({side:T.DoubleSide,transparent:true,colorWrite:false,depthTest:true,depthWrite:true,depthFunc:T.AlwaysDepth,uniforms:{map:{value:frame.u.map.value},whole:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=cameraPosition.y<0.?vec4(2.,2.,2.,1.):vec4(position.xy,(projectionMatrix[3][2]-.1*projectionMatrix[2][2])/.1,1.);}',fragmentShader:'varying vec2 u;uniform sampler2D map;uniform float whole;void main(){if(whole<.5&&texture2D(map,u).a<.5)discard;gl_FragColor=vec4(1.);}'}),0,0,0);shield.frustumCulled=false;shield.castShadow=false;shield.renderOrder=39;shield.visible=false
  // Снимок: в миг вспышки ещё раз рисуем кадр без рамки и кнопок и держим его картинкой. Отражение в лужах рисует та же сцена камерой из-под пола, её пропускаем.
  let film=null,taken=false;const photo=sheet(null,41)
  frame.o.onBeforeRender=(renderer,scene,camera)=>{
    if(taken||!photo.ready||camera.position.y<0)return;taken=true;const off=[],back=renderer.getRenderTarget(),full=back??renderer.getDrawingBufferSize(new T.Vector2());film??=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4});film.setSize(full.width,full.height) // размер как у экрана: по нему пол считает отражения
    const shade=renderer.shadowMap.autoUpdate;scene.traverse(o=>{if(o.isMesh&&o.visible&&o.renderOrder>=20){o.visible=false;off.push(o)}})
    renderer.shadowMap.autoUpdate=false;renderer.setRenderTarget(film);renderer.state.buffers.depth.setMask(true);renderer.clear();renderer.render(scene,camera);renderer.setRenderTarget(back);renderer.shadowMap.autoUpdate=shade;for(const o of off)o.visible=true;photo.u.map.value=film.texture
  }
  // Лента. Всё в точках экрана 1600×900, place переводит их в координаты листа.
  const place=(o,x,y,w,h,k=1)=>o.u.at.value.set(x/800-1,1-y/450,w/1600*k,h/900*k),font=(c,px,w=800)=>{c.font=w+' '+px+'px Arial';c.textBaseline='middle'}
  const face=(c,x,y,q)=>{c.fillStyle='#ff5f93';c.beginPath();c.arc(x,y,q,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(x,y,q*.84,0,7);c.fill();c.fillStyle='#4aa9e6';c.beginPath();c.ellipse(x,y+q*.04,q*.62,q*.68,0,0,7);c.fill();c.fillStyle='#e2ab86';c.beginPath();c.ellipse(x,y+q*.04,q*.53,q*.6,0,0,7);c.fill();c.fillStyle='#2c1a14';for(const z of [-1,1]){c.beginPath();c.arc(x+z*q*.2,y-q*.1,q*.08,0,7);c.fill()}c.fillStyle='#e23a68';c.beginPath();c.ellipse(x,y+q*.3,q*.33,q*.17,0,0,7);c.fill()}
  const heart=(c,x,y,q)=>{c.beginPath();c.moveTo(x,y+q*.9);c.bezierCurveTo(x-q*1.7,y-q*.1,x-q*.8,y-q*1.2,x,y-q*.45);c.bezierCurveTo(x+q*.8,y-q*1.2,x+q*1.7,y-q*.1,x,y+q*.9);c.fill()}
  const page=sheet(texture((c,w,h)=>{c.fillStyle='#07080c';c.fillRect(0,0,w,h);c.strokeStyle='#4a505f';c.lineWidth=7;c.beginPath();c.roundRect(w*.012,h*.018,w*.976,h*.964,100);c.stroke();c.fillStyle='#161922';c.beginPath();c.roundRect(w*.035,h*.05,w*.93,h*.9,70);c.fill()
    face(c,132,112,42);font(c,44);c.fillStyle='#fff';c.textAlign='left';c.fillText('albina',194,112);c.textAlign='right';const g=c.createLinearGradient(1240,0,1500,0);g.addColorStop(0,'#f0782a');g.addColorStop(.5,'#e02f7a');g.addColorStop(1,'#8a3ad0');c.fillStyle=g;c.font='italic 900 62px Georgia';c.fillText('инста',1496,112)
    c.fillStyle='#2c3140';c.fillRect(1022,176,3,650);c.fillStyle='#3a4052';c.fillRect(80,176,906,510)
    c.fillStyle='#ff2f5f';heart(c,124,758,34)},1600,900),42)
  const loading=sheet(texture((c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='rgba(12,14,20,.82)';c.beginPath();c.roundRect(0,0,w,h,34);c.fill();c.fillStyle='#ffffff40';c.beginPath();c.roundRect(40,92,w-80,18,9);c.fill();font(c,42);c.fillStyle='#fff';c.textAlign='center';c.fillText('Загружаю фото…',w/2,50)},600,136),44),bar=sheet(texture((c,w,h)=>{c.fillStyle='#ff5f93';c.fillRect(0,0,w,h)},8,8),45)
  const talk=REPLIES.map(([who,say,tone,at],k)=>({at,...sheet(texture((c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#2b3040';c.beginPath();c.roundRect(4,4,w-8,h-8,32);c.fill();c.fillStyle=tone;c.beginPath();c.arc(56,h/2,34,0,7);c.fill();c.textAlign='center';font(c,38);c.fillStyle='#fff';c.fillText(who[0].toUpperCase(),56,h/2+2);c.textAlign='left';font(c,25,700);c.fillStyle='#9aa3b8';c.fillText(who,106,31);font(c,37);c.fillStyle='#fff';c.fillText(say,106,69,w-126)},450,100),44)}))
  const tally=document.createElement('canvas');tally.width=700;tally.height=90;const pen=tally.getContext('2d'),score=new T.CanvasTexture(tally);score.colorSpace=T.SRGBColorSpace;const likes=sheet(score,44);let shown=-1
  const count=n=>{if(n===shown)return;shown=n;pen.clearRect(0,0,700,90);font(pen,64,900);pen.fillStyle='#fff';pen.textAlign='left';pen.fillText(String(n).replace(/\B(?=(\d{3})+$)/g,' '),4,48);score.needsUpdate=true}
  // Те же сердечки уже в самой сцене: летят из телефона, когда она смотрит на него в конце.
  const glad=new T.MeshBasicMaterial({map:love,transparent:true,depthWrite:false}),puffs=Array.from({length:12},(_,k)=>{const o=mesh(all,new T.PlaneGeometry(1,1),glad);o.castShadow=false;o.visible=false;return {o,k}}),SPOT=new T.Vector3(),screens=[frame,flash,photo,page,loading,bar,likes,...talk]
  const edge=new T.Shape();for(let k=0;k<=48;k++){const a=k*pi/24,r=1+.12*Math.sin(a*3+1)+.08*Math.sin(a*5)+.05*Math.sin(a*8);edge[k?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}
  const {blood,spill,dry,flow,used}=gore(all,420,110),flat=mesh(pool,new T.ExtrudeGeometry(edge,{depth:.03,bevelSize:.05,bevelThickness:.035,bevelSegments:3,curveSegments:4}),blood,0,.012,0);flat.rotation.x=-pi/2
  const teeth=[0,1,2,3].map(()=>ball(all,0xfffbf0,0,0,0,.05,.07,.04)),mine=statures.albina
  const HIM=new T.Vector3(0,2.6,.2),LAID=new T.Vector3(-1.5,.5,0),HER=new T.Vector3(2,2.6,0),LIPS=new T.Vector3(2,2.4,.4),OUT=new T.Vector3(.86,.05,.5),TIP=new T.Vector3(),UP=new T.Vector3(0,1,0),w=new T.Vector3(),v=new T.Vector3(),HOLD=new T.Vector3(),STUCK=new T.Vector3(),MISS=new T.Vector3(),AIMED=new T.Vector3(),SHAFT=new T.Vector3(0,1,0),PIN=new T.Vector3(.32,.9,.3).normalize()
  const mix=(a,b,k)=>a.map((q,j)=>lerp(q,b[j],k)),bump=(t,a,k=7)=>t<a?0:Math.exp(-(t-a)*k)
  let puffed=null,marks=[],mine2=[],beats=0,pounds=0,jabs=0,laid=false,stuck=false,ooze=0,fell=false
  // Лоб надувается: вершины головы рядом с уколом едут наружу. Работаем с копией, настоящую форму возвращаем в wipe.
  const inflate=(head,k)=>{
    if(!puffed){puffed=[];head.updateWorldMatrix(true,true);const inv=new T.Matrix4().copy(head.matrixWorld).invert(),m=new T.Matrix4(),q=new T.Vector3(),C=new T.Vector3(.08,.36,.26),R=.62
      head.traverse(o=>{const g=o.geometry,a=g?.attributes.position;if(!o.isMesh||o.isInstancedMesh||!a||a.isInterleavedBufferAttribute)return
        m.multiplyMatrices(inv,o.matrixWorld);const back=m.clone().invert().elements,at=[],way=[]
        for(let n=0;n<a.count;n++){q.fromBufferAttribute(a,n).applyMatrix4(m);const d=q.distanceTo(C)/R;if(d>=1)continue;const f=(1-d*d)**2;q.y-=.05;q.normalize().multiplyScalar(f);at.push(n);way.push(back[0]*q.x+back[4]*q.y+back[8]*q.z,back[1]*q.x+back[5]*q.y+back[9]*q.z,back[2]*q.x+back[6]*q.y+back[10]*q.z)}
        if(at.length){const twin=g.clone();o.geometry=twin;puffed.push({o,g,twin,at,way,from:a})}})}
    for(const {twin,at,way,from} of puffed){const a=twin.attributes.position;for(let n=0;n<at.length;n++){const v=at[n];a.setXYZ(v,from.getX(v)+way[n*3]*k,from.getY(v)+way[n*3+1]*k,from.getZ(v)+way[n*3+2]*k)}a.needsUpdate=true}
  },pumped=t=>ramp(t,SQUEEZE,PUFFED)
  const wipe=()=>{if(puffed){for(const {o,g,twin} of puffed){o.geometry=g;twin.dispose()}puffed=null}for(const o of [...marks,...mine2]){o.removeFromParent();o.geometry.dispose()}marks=[];mine2=[];pout.removeFromParent();all.add(pout);pout.visible=false;for(const o of [...screens,...hearts,...puffs])o.o.visible=false;taken=photo.ready=false;if(used())dry()}
  const swell=t=>t<PRICK?0:.42*(ramp(t,PRICK+.08,PRICK+.7)+.3*Math.exp(-(t-PRICK)*4)*Math.sin((t-PRICK)*19)*ramp(t,PRICK+.08,PRICK+.25)),jabOf=t=>ramp(t,PRICK-.1,PRICK)*(1-ramp(t,PRICK+.75,PRICK+.92))
  return {root:all,stay:true,HER,LAID,hide:wipe,update({t,g,me,foe,hip,fx,x,s,D,dt,calm}){
    if(t<.3){if(used())dry();beats=pounds=jabs=0;laid=stuck=fell=false}
    const amp=calm?.35:1,air=clamp((t-PUNCH[3][0])/(DOWN-PUNCH[3][0])),gone=t>PUNCH[3][0]
    /* соперник: смотрит в ужасе, получает, взлетает, лежит */
    const hit=type=>PUNCH.reduce((m,[a,,k])=>k===type?Math.max(m,bump(t,a)):m,0),gut=hit('gut'),left=hit('left'),right=hit('right'),jaw=gone?bump(t,PUNCH[3][0],2.4):0,scare=ramp(t,.35,.55)*(1-ramp(t,1.35,1.5)),pump=ramp(t,STAB,STAB+.1)*(1-ramp(t,PUFFED+.1,PUFFED+.35)),weak=ramp(t,1.5,2.4),slam=POUND.reduce((m,a)=>Math.max(m,bump(t,a,9)),0)+1.3*bump(t,STAB,7),side=pounds%2?1:-1
    const arms=z=>gone?mix([.2,1.1,z*.75],[.1,.42,z*.98],ramp(t,DOWN-.25,DOWN+.1)):mix([.36,-.02,z*.46],z>0?[.5,.8,.4]:[.55,.75,-.35],scare)
    me.ry=-.42*ramp(t,.3,.6);me.rz=1.5*ramp(air,.05,.9);me.x=lerp(-.12*weak,1.05,air);me.z=.05*air;me.y=gone?-(hip-.42)*ramp(air,.3,1)+4*1.05*air*(1-air)+.1*Math.max(0,Math.sin((t-DOWN)*16))*Math.exp(-(t-DOWN)*7)*Number(t>DOWN):0
    me.act={h:-.05*scare,lean:.12*scare-.42*gut+.2*jaw*(1-air),yaw:-.25*left+.25*right,look:(-.65*left+.65*right)+(gone?.55*ramp(t,DOWN,DOWN+.2)*(1+.0*side)+.5*slam*side:0),roll:.18*left-.18*right+.2*slam*side*Number(t<STAB)+.012*pump*twitch(t,37)*amp,nod:.02+.14*gut+.55*jaw*(1-air)-.1*slam,R:arms(1),L:arms(-1),
      yell:scare>.3||t>1.45,shut:pump>0?pump:t>STAB?.02:Math.max(left,right,gut)>.35||slam>.3?.12:lerp(1,.45,weak),grasp:gone?'relax':scare>.3?'open':null}
    if(air>0){const kick=(1-ramp(t,DOWN,DOWN+.2))*twitch(t,11)*amp,jerk=.2*slam;me.act.rf=[.12+.3*kick,.12*Math.abs(kick)+jerk+.02,.26];me.act.lf=[.12-.3*kick,.1*Math.abs(kick)+jerk*.6+.02,-.26]}
    if(t>1.6)me.tint=[.8,.1,.14,.05+.1*ramp(t,3.9,5.4)]
    if(!laid&&t>DOWN+.12){laid=true;LAID.copy(HIM)}
    /* Альбина */
    const P=laid?LAID:HIM,jab=jabOf(t),sting=ramp(t,5.4,5.75)*(1-ramp(t,7.2,7.45)),shoot=ramp(t,5.6,5.95)*(1-ramp(t,7.15,7.35))
    const walk1=ramp(t,.9,1.38),near1=ramp(t,3.05,3.7),pose=ramp(t,9.3,9.65),X=lerp(lerp(lerp(D,1.74,walk1)+.55*ramp(t,2.6,2.85),P.x+.98,near1),P.x+.5,pose),Z=lerp(-.68*ramp(t,2.58,2.82),-.55,pose),th=lerp(lerp(lerp(.7*ramp(t,.05,.3)*(1-ramp(t,.7,1.0)),.42,near1),1.1,sting),pi/2,pose)
    foe.x=D-X;foe.z=Z;foe.ry=-th;const hop=t<3?Math.max(0,HOLD.y-2.65)*PUNCH.reduce((m,[a,,k])=>k==='gut'?m:Math.max(m,ramp(t,a-.2,a-.02)*(1-ramp(t,a+.1,a+.28))),0):0;foe.y=hop
    const to=(px,py,pz)=>{const dx=px-X,dz=pz-Z;return [-dx*Math.cos(th)+dz*Math.sin(th),py-mine-hop-.02,dx*Math.sin(th)+dz*Math.cos(th)]}
    let R=[.42,.42,.4],L=[.48,.42,-.36],lean=0,yaw=0,roll=0,nod=.02,h=-.04*Number(t>1.3),look=0
    if(t<.95){const q=.1*Math.abs(Math.sin(t*12));R=[.62,1.0,.16+q];L=[.62,1.0,-.1-q];nod=.1}
    // Шприц у губ: кулак держит цилиндр, второй рукой она придерживает щёку.
    TIP.copy(LIPS).addScaledVector(OUT,lerp(.3,.02,jab));w.copy(TIP).addScaledVector(OUT,.62);R=mix(R,to(w.x,w.y,w.z),shoot);L=mix(L,[.62,.62,-.62],shoot);nod+=-.08*jab+.1*shoot*(1-jab);roll+=.05*jab*twitch(t,31)*amp
    for(const [a,q,k] of PUNCH){const z=q==='R'?1:-1,wind=ramp(t,a-.24,a-.08)*(1-ramp(t,a-.08,a-.01)),out=ramp(t,a-.08,a)*(1-ramp(t,a+(k==='up'?.22:.07),a+(k==='up'?.45:.22)));if(wind+out<=0)continue
      const goal=k==='gut'?to(.3,hip+.28,.3):k==='up'?to(HOLD.x+.28,HOLD.y-.35+1.0*ramp(t,a-.02,a+.16),HOLD.z+.1):to(HIM.x+.3,HIM.y-.05,HIM.z-z*.08),from=k==='up'?[.3,-.25,z*.5]:[-.3,k==='gut'?.35:.85,z*.72],p=mix(mix(q==='R'?R:L,from,wind),goal,out);if(q==='R')R=p;else L=p;lean+=.1*wind-.26*out;yaw+=z*(-.35*wind+.4*out);h+=k==='up'?-.2*wind+.1*out:0}
    // На полу: стоит над ним на коленях и молотит по очереди, последний удар шприцем.
    const kneel=ramp(t,3.4,3.75)*(1-ramp(t,5.25,5.55)*(1-ramp(t,7.35,7.7)))*(1-ramp(t,9.25,9.4));h-=.42*kneel;lean-=.34*kneel;nod-=.1*kneel;R=mix(R,[.25,1.25,.5],kneel);L=mix(L,[.25,1.25,-.5],kneel)
    POUND.forEach((a,k)=>{const z=k%2?-1:1,both=k===4,up=ramp(t,a-.2,a-.07)*(1-ramp(t,a-.07,a)),out=ramp(t,a-.07,a)*(1-ramp(t,a+.08,a+.24)),goal=to(P.x+.05,P.y+.32,P.z-.05+z*.08);if(up+out<=0)return;if(z>0||both)R=mix(mix(R,[-.05,1.62,.45],up),goal,out);if(z<0||both)L=mix(mix(L,[-.05,1.62,-.45],up),goal,out);lean+=.2*up-.2*out;yaw+=z*(-.2*up+.25*out)*Number(!both)})
    const raise=ramp(t,7.4,7.7)*(1-ramp(t,STAB-.1,STAB-.01)),stab=ramp(t,STAB-.1,STAB-.01)*(1-ramp(t,PUFFED+.05,PUFFED+.3)),thumb=ramp(t,STAB+.08,SQUEEZE)*(1-ramp(t,PUFFED+.05,PUFFED+.3));v.copy(STUCK).addScaledVector(SHAFT,.62);R=mix(R,[.05,1.62,.35],raise);R=mix(R,to(v.x,v.y,v.z),stab);lean+=.22*raise-.22*stab;v.copy(STUCK).addScaledVector(SHAFT,.86+.28*(1-pumped(t)));AIMED.copy(v);v.add(MISS);R=mix(R,to(v.x,v.y,v.z),thumb);L=mix(L,[.42,.5,-.5],thumb);nod+=.02*pump*twitch(t,29)*amp
    // Селфи: присела рядом, рука в карман на бедре, телефон, экран. Пока смотрим телефоном, рука тянется к нему за край кадра.
    const dig=ramp(t,9.4,POUCH-.08)*(1-ramp(t,POUCH+.08,POUCH+.32)),out=ramp(t,POUCH+.08,POUCH+.36),selfing=t>LIVE&&t<SAVED,vee=ramp(t,POISED,POISED+.28)*Number(t<SAVED),kiss=ramp(t,POISED+.1,POISED+.4)*(1-ramp(t,SAVED-.1,SAVED))
    h=lerp(h,-.72,pose);lean=lerp(lean,-.12,pose);roll=lerp(roll,.2*vee+.03*twitch(t,2.4),pose);nod=lerp(nod,.06+.14*out*(1-ramp(t,LIVE-.05,LIVE))+.1*Number(t>SAVED)+.03*Number(t>SAVED)*Math.sin(t*7),pose);look=look*(1-pose)+.38*Number(selfing)*ramp(t,LIVE+.35,POISED)
    R=mix(R,[.02,.02,.5],dig);R=mix(R,[.68,.66-.14*Number(t>SAVED),.36],out);L=mix(L,[.42,.2,-.42],pose);L=mix(L,[.6,1.2,-1.02],vee)
    if(selfing){const c=selfie(t,P,HER);v.set(c[3]-c[0],c[4]-c[1],-c[2]+.2).normalize();w.set(-v.z,0,v.x).normalize();const far=lerp(.55,.95,ramp(t,LIVE+.35,POISED));R=to(c[0]+v.x*far+w.x*far*1.02,c[1]+v.y*far+.06,c[2]+v.z*far+w.z*far*1.02)}
    const front=t>5.5&&t<7.4,dagger=t>=7.4&&t<PUFFED+.2,held=t>POUCH&&!selfing,ax=q=>[-q.x*Math.cos(th)+q.z*Math.sin(th),q.y,q.x*Math.sin(th)+q.z*Math.cos(th)]
    foe.act={walk:t>.9&&t<1.38||t>3.05&&t<3.65?1:0,gait:X*3,R,L,lean,yaw,h,nod,look,roll,yell:false,shut:jab>.4?.35:1,grasp:t<5.4||t>7.4&&t<9.3?'fist':'relax',
      hold:front?{R:{r:.12,up:ax(w.copy(OUT).negate()),bend:1},L:{pose:'open',palm:[0,.2,1]}}:dagger?{R:thumb>.35?{pose:'tray',palm:ax(w.copy(SHAFT).negate()),bend:1}:{r:.12,up:raise>.4?[-.3,1,0]:ax(SHAFT),bend:1}}:held||vee>0?{R:held?{pose:'plate',palm:[-1,.12,0],face:[0,1,.1],bend:1}:undefined,L:vee>.2?{pose:'peace',palm:[1,0,0],bend:1}:undefined}:null}
    if(h<-.3){const k=ramp(-h,.3,.7);foe.act.rf=mix([.1,0,.25],[.22,0,.42],k);foe.act.lf=mix([.1,0,-.25],[.05,0,-.42],k)}
    /* кровь и звуковые удары */
    const S=(n,p,dx,dy,spread,vmax,size)=>{for(let j=0;j<n*(calm?.4:1);j++)spill(p,dx*rnd(.4,1)*vmax+rnd(-spread,spread),dy*rnd(.3,1)*vmax+rnd(0,spread),rnd(-.3,1)*spread+.4,rnd(size*.35,size))}
    while(jabs<1&&t>PRICK){jabs++;fx.jolt(.35);S(10,LIPS,.3,.4,.6,1.6,.035);for(let j=0;j<8;j++)fx.dust.spawn(x+s*LIPS.x,LIPS.y,LIPS.z+.1,s*rnd(-.8,1.2),rnd(-.2,1.4),rnd(.2,1),0xff7fb4,rnd(.04,.08),.5,{drag:.6,alpha:.95,fall:5})}
    while(beats<PUNCH.length&&t>PUNCH[beats][0]){const k=PUNCH[beats++][2];fx.jolt(k==='up'?1.1:.6);v.copy(HIM);v.z+=.25;w.set(x+s*(k==='gut'?.25:HIM.x+.2),k==='gut'?hip+.45:HIM.y,.8);fx.flash(w,k==='up'?2.5:1.4,0xffe0c0);if(k!=='gut')v.y-=.15;S(k==='up'?110:k==='gut'?16:42,v,k==='up'?-.3:k==='left'?-.9:k==='right'?.8:.5,k==='up'?1:.4,k==='up'?1.5:1,k==='up'?4.8:3.4,.065)}
    if(!fell&&t>DOWN){fell=true;fx.jolt(.9);fx.puff(x+s*(me.x-1.4),.12,16,1.1);S(40,HIM,-.4,.6,1.6,2.4,.06)}
    while(pounds<POUND.length&&t>POUND[pounds]){const k=pounds++;fx.jolt(k===4?1.1:.6);v.copy(P);v.y+=.25;v.z+=.15;w.set(x+s*P.x,P.y+.3,P.z+.6);fx.flash(w,k===4?2:1.1,0xffd0c0);burst(spill,w.clone().setX(0),v.x,v.y,v.z,(calm?20:k===4?90:46),k===4?4.6:3.4,k===4?2.8:2.1,.07)}
    if(!stuck&&t>STAB-.02){stuck=true;fx.jolt(.9);v.copy(P);v.y+=.4;burst(spill,w,v.x,v.y,v.z+.1,calm?16:50,2.4,3.4,.055)}
    if(t>SQUEEZE&&t<PUFFED&&dt&&Math.random()<dt*22){v.copy(STUCK);S(1,v,rnd(-.6,.6),.8,.4,1.3,.035)}
    pool.visible=t>DOWN;const wide=.25+.35*ramp(t,DOWN,4)+.75*ramp(t,4,8);pool.position.set(P.x-.05,0,P.z+.15);pool.scale.set(1.25*wide,1,.95*wide)
    if(dt){flow(dt);if(t>DOWN+.2&&t<CHEESE){ooze+=dt*10;while(ooze>1){ooze--;v.copy(P);v.z+=.35;v.y-=.05;spill(v,rnd(-.3,.3),.1,rnd(.1,.4),rnd(.02,.04))}}}
    if(t<PUNCH[3][0])HOLD.copy(HIM)
    teeth.forEach((o,j)=>{const a0=j<2?PUNCH[3][0]:POUND[j===2?1:4],a=t-a0,from=j<2?HOLD:P,d=[.8,1.15,1,.7][j];o.visible=a>0&&(j<2?a<1.6:t<8);o.position.set(from.x+(j%2?1:-1)*Math.min(a,.75)*d*.9,Math.max(.05,from.y+3.4*a*d-4.9*a*a),from.z+.4+.8*Math.min(a,.8));o.rotation.set(Math.min(a,.9)*9,Math.min(a,.9)*7,j)})
  },after({t,rig,own,local,s,calm}){
    local(rig.head.getWorldPosition(HIM));const h=own.head;h.updateWorldMatrix(true,false);local(HER.copy(h.getWorldPosition(w)))
    if(!marks.length&&t>.3){let face=null;rig.head.traverse(o=>{if(typeof o.userData.face==='function')face=o});if(face)[[.05,-.17,.03,1.52],[.06,-.24,.032,1.82],[.055,-.31,.028,1.85],[-.2,-.05,.05,1.82],[.2,.08,.055,2.54],[-.1,-.36,.034,2.54],[.02,-.42,.04,3.96],[.23,-.04,.05,3.96],[-.16,.2,.06,4.26],[-.24,-.2,.05,4.53],[.16,-.28,.05,4.80],[-.06,.34,.05,5.06],[0,.1,.05,5.06],[-.26,.06,.045,5.06],[.1,-.12,.07,4.54],[-.12,-.14,.06,4.80],[.28,.16,.06,5.06],[-.3,-.3,.06,5.06],[.1,.22,.07,7.96],[.14,.12,.05,8.10],[.15,.02,.04,8.25]].forEach(([a,b,r,at])=>{const o=ball(face,blood,...face.userData.face(a,b,.004),r*1.25,r*1.7,.02);o.rotation.y=a*1.7;o.userData.at=at;marks.push(o)})}
    if(!mine2.length&&t>.3){let face=null;own.head.traverse(o=>{if(typeof o.userData.face==='function')face=o});if(face)[[.2,.2,.03,2.56],[-.26,-.12,.035,3.97],[.29,-.08,.028,4.27],[-.1,.3,.04,4.80],[.06,.18,.022,4.80],[-.22,.24,.03,5.07],[.3,.08,.03,5.07],[.02,-.42,.03,7.97]].forEach(([a,b,r,at])=>{const o=ball(face,blood,...face.userData.face(a,b,.002),r,r*1.35,.01);o.rotation.y=a*1.7;o.userData.at=at;mine2.push(o)})}
    for(const o of [...marks,...mine2])o.visible=t>o.userData.at
    // Губы.
    const big=swell(t),wob=(calm?.3:1)*(.05*Math.sin(t*15)*big*Math.max(...PUNCH.map(([a])=>bump(t,a,4)),...POUND.map(a=>bump(t,a,4)),bump(t,POISED+.2,3)));if(pout.parent!==h)h.add(pout);pout.visible=big>.03;const lp=h.userData.lips??[-.27,.45];pout.position.set(0,lp[0]+.01,lp[1]-.05);const kissy=ramp(t,POISED+.1,POISED+.4)*(1-ramp(t,SAVED-.1,SAVED));pout.scale.set(.35+.65*big+wob-.1*kissy,.25+.8*big-wob+.1*kissy,.35+.75*big+wob+.4*kissy);pout.rotation.z=wob*.8
    local(LIPS.copy(own.spots.lips()));local(v.copy(h.localToWorld(w.set(0,-.26,1.6)))).sub(LIPS).normalize();OUT.copy(v).multiplyScalar(.62).add(w.set(.72,.12,0)).normalize()
    // Шприц: у губ, в кулаке над головой, потом торчит изо лба.
    const jab=jabOf(t),done=.45*ramp(t,PRICK+.05,PRICK+.7)+.55*pumped(t);needle.visible=t>5.4;needle.scale.setScalar(.95*ramp(t,5.4,5.6)+.001)
    dose.scale.y=Math.max(.02,1-done);dose.position.y=.41+.27*(1-done);rodder.position.y=.41+.54*(1-done)+.02
    if(t>DOWN+.4){const f=rig.head;f.updateWorldMatrix(true,false);local(STUCK.copy(f.localToWorld(w.set(.12,.3+.1*pumped(t),.36+.24*pumped(t)))));local(SHAFT.copy(f.localToWorld(w.set(.3,.62,1.25)))).sub(STUCK).normalize();if(t>=STAB-.02)inflate(f,.44*pumped(t)*(1+(calm?0:.05)*twitch(t,33)*(1-ramp(t,PUFFED,PUFFED+.2))))}
    // Тело наклонено, поэтому ладонь промахивается мимо поршня: меряем промах и на следующем кадре добавляем его к цели.
    if(t<STAB)MISS.set(.02,.52,-.06);else if(t>STAB+.12&&t<PUFFED+.05){local(own.grips.R.at(v));const seen=ramp(t,STAB+.08,SQUEEZE);if(seen>.4)MISS.addScaledVector(v.negate().add(AIMED),.1).clampLength(0,.9)}
    if(t<5.95||t>=7.1&&t<7.4)own.grips.R.put(needle,{at:[0,.66,0],axis:[0,-1,0]})
    else if(t<7.1){needle.position.copy(LIPS).addScaledVector(OUT,lerp(.28,-.06,jab));needle.quaternion.setFromUnitVectors(UP,OUT)}
    else if(t<STAB-.02)own.grips.R.put(needle,{at:[0,.66,0],axis:[0,1,0]})
    else{needle.position.copy(STUCK).addScaledVector(SHAFT,-.12);needle.quaternion.setFromUnitVectors(UP,SHAFT)}
    // Телефон: спинка лежит на ладони, экран к ней. Когда смотрим его камерой, самого телефона в кадре нет.
    const selfing=t>LIVE&&t<SAVED;phone.visible=t>POUCH&&!selfing;if(phone.visible){phone.scale.setScalar(1.05*ramp(t,POUCH,POUCH+.12)+.001);own.grips.R.put(phone,{at:[0,-.2,-.03],axis:[0,0,1],front:[0,1,0]})}
    // Экран: камера, вспышка, застывший снимок, лента. На склейке в начале сцены всё один раз показываем прозрачным, чтобы картинки заранее попали в видеокарту.
    const warm=t>.6&&t<.72,feed=t>FEED&&selfing,fit=ramp(t,FEED,FEED+.35),f=t>CHEESE?1-ramp(t,CHEESE+.04,CHEESE+.45):0
    shield.visible=warm||selfing;shield.material.uniforms.whole.value=Number(!warm&&(taken||feed||f>0))
    if(warm){count(0);for(const o of screens)if(o!==photo){o.o.visible=true;o.u.k.value=0}return}
    if(t<LIVE)taken=false;photo.ready=t>=CHEESE-.1&&selfing // до вспышки, иначе она отразится в мокром полу
    frame.o.visible=selfing&&!feed;frame.u.k.value=1;flash.o.visible=f>0;flash.u.k.value=f*(calm?.5:1)
    photo.o.visible=selfing&&taken;photo.o.renderOrder=feed?43:41;photo.u.k.value=1;place(photo,lerp(800,533,fit),lerp(450,431,fit),lerp(1600,890,fit),lerp(900,500,fit))
    page.o.visible=feed;page.u.k.value=ramp(t,FEED,FEED+.12)
    const sent=ramp(t,FEED+.4,POSTED-.1),busy=t>FEED+.35&&t<POSTED;loading.o.visible=bar.o.visible=busy;if(busy){loading.u.k.value=bar.u.k.value=1;place(loading,533,600,480,109);place(bar,533-208+208*sent,600+28,416*sent+.01,14)}
    likes.o.visible=t>FEED+.35&&selfing;likes.u.k.value=1;const run=clamp((t-POSTED)/3.1),bounce=1+.05*Math.abs(Math.sin(t*16))*Number(run>0&&run<1);place(likes,180+350*bounce,760,700,90,bounce);if(feed)count(run>=1?1000000:Math.floor(1000000*run**3.2))
    for(const o of talk){const a=(t-o.at)/.28,k=talk.indexOf(o);o.o.visible=feed&&a>0;if(!o.o.visible)continue;const q=clamp(a);o.u.k.value=q;place(o,1268,226+k*106,450,100,q+.22*Math.sin(q*pi))}
    hearts.forEach(({o,u,x,d,r,w:n})=>{const a=(t-POSTED-d)/1.1%1.6;o.visible=feed&&t>POSTED+d&&a<1&&!(calm&&n%3);if(o.visible){u.at.value.set(x+.03*Math.sin(a*7+n),-.95+1.75*a,r*(.6+.4*ramp(a,0,.2)),r*1.78*(.6+.4*ramp(a,0,.2)));u.k.value=.92*(1-ramp(a,.6,1))}})
    if(phone.visible)SPOT.copy(phone.position)
    for(const {o,k} of puffs){const a=(t-SAVED-k*.13)/1.5%1;o.visible=t>SAVED+k*.13&&!(calm&&k%3);if(o.visible){o.position.set(SPOT.x+.32*Math.sin(k*2.4)*(.4+a)+.05*Math.sin(t*5+k),SPOT.y+.3+1.5*a,SPOT.z+.12+.1*(k%3));o.scale.setScalar((.2+.07*(k%3))*Math.sin(Math.min(1,a*1.02)*pi)**.6+.001)}}
  },cam:()=>[1,2.2,9,1,2,0]}
}

/* ---------- Павел DHL победил: «Хрупкое» ---------- */
// Складываем настоящее тело: в нужный миг копируем бойца в неподвижную фигуру и перегибаем её вершины пополам, как лист бумаги.
// Вершин десятки тысяч каждый кадр, поэтому сгиб описан числами и считается в одном цикле без лишних объектов.
// Сгибаем плоскость осей u и v вокруг точки crease: всё, что по оси side дальше неё, поворачивается на угол w. to — размер после сгиба.
const FOLDS=[
  // Голова с грудью валится набок рядом с ногами, вниз лицом к зрителю.
  {to:[1.5,1.35,.84],u:0,v:1,side:1,soft:.1,crease:b=>[b.min.x,(b.min.y+b.max.y)/2]},
  // Ноги уходят назад за спину.
  {to:[1.02,1.3,1],u:2,v:0,side:0,soft:.08,crease:b=>[b.min.z,(b.min.x+b.max.x)/2]},
  // Дальше уже не гнётся, поэтому прессует: спереди остаётся всё лицо.
  {to:[1.1,.82,.95]}
]
function origami(root){
  const all=group(root),core=box(all,0xffffff,0,.41,-.06,1,1,1,.12),p=new T.Vector3(),m=new T.Matrix4();let parts=[],stage=0,last=-1,bounds=new T.Box3()
  const boxOf=key=>{const b=new T.Box3();for(const o of parts)for(let k=0;k<o[key].length;k+=3)b.expandByPoint(p.fromArray(o[key],k));return b}
  // Перегиб на долю u от последнего сложенного вида. В конце сгиба фигуру ещё и сминаем до размеров to.
  function fold(f,u,write){
    const {u:U,v:V,side,soft,to}=f,[cu,cv]=f.crease?.(bounds)??[0,0],mid=side===U?cu:cv,squash=smooth((u-.55)/.45),q=[0,0,0]
    const turn=(P,k,a)=>{
      q[0]=P[k];q[1]=P[k+1];q[2]=P[k+2];if(!f.crease)return 0
      const w=smooth((q[side]-mid+soft)/(2*soft))*a;if(!w)return 0
      const c=Math.cos(w),s=Math.sin(w),x=q[U]-cu,y=q[V]-cv;q[U]=cu+x*c-y*s;q[V]=cv+x*s+y*c;return w
    }
    if(!f.done){ // где окажется середина и какой разброс, когда согнём целиком
      // Со второго сгиба спереди должно остаться лицо во всю сторону, поэтому ширину и высоту меряем по голове.
      const spread=list=>{const sum=[0,0,0],sq=[0,0,0];let count=0;for(const o of list)for(let k=0;k<o.P.length;k+=9){turn(o.P,k,pi);count++;for(let c=0;c<3;c++){sum[c]+=q[c];sq[c]+=q[c]*q[c]}}return sum.map((v,c)=>[v/count,Math.sqrt(sq[c]/count-(v/count)**2)*1.25])}
      const whole=spread(parts),face=f===FOLDS[0]?whole:spread(parts.filter(o=>o.face));f.done=[face[0],face[1],whole[2]]
    }
    const [[mx,sx],[my,sy],[mz,sz]]=f.done,[tx,ty,tz]=to
    for(const o of parts){
      const P=o.geo.attributes.position.array,N=o.geo.attributes.normal.array,from=o.P,rest=o.N
      for(let k=0;k<from.length;k+=3){
        const w=turn(from,k,pi*u)
        if(squash>0){ // мягкий предел: торчащие руки и пряди прижимает к стенкам, и выходит плотный брикет
          const x=(q[0]-mx)/sx,y=(q[1]-my)/sy,z=(q[2]-mz)/sz
          q[0]+=(tx/2*x/Math.sqrt(Math.sqrt(1+x*x*x*x))-q[0])*squash;q[1]+=(ty/2*(1+y/Math.sqrt(Math.sqrt(1+y*y*y*y)))-q[1])*squash;q[2]+=(tz/2*z/Math.sqrt(Math.sqrt(1+z*z*z*z))-q[2])*squash
        }
        P[k]=q[0];P[k+1]=q[1];P[k+2]=q[2];N[k]=rest[k];N[k+1]=rest[k+1];N[k+2]=rest[k+2]
        if(w){const c=Math.cos(w),s=Math.sin(w),x=rest[k+U],y=rest[k+V];N[k+U]=x*c-y*s;N[k+V]=x*s+y*c}
      }
      o.geo.attributes.position.needsUpdate=o.geo.attributes.normal.needsUpdate=true
      if(write){o.P=P.slice();o.N=N.slice()}
    }
    if(write){bounds=boxOf('P');f.done=null}
  }
  return {all,get ready(){return parts.length>0},
    clear(){for(const o of parts){o.geo.dispose();o.mesh.removeFromParent()}parts=[];stage=0;last=-1;for(const f of FOLDS)f.done=null},
    // Снимок того, как боец стоит прямо сейчас.
    take(rig,home){
      this.clear();m.copy(home.matrixWorld).invert()
      const walk=(o,face)=>{
        face||=o===rig.head
        if(!o.visible||rig.spare.includes(o))return
        if(copied(o)){
          const geo=o.geometry.clone(),own=new T.Matrix4().multiplyMatrices(m,o.matrixWorld);geo.applyMatrix4(own)
          // Зеркальная деталь вывернулась бы наизнанку.
          if(own.determinant()<0){const list=geo.index?.array??Uint32Array.from({length:geo.attributes.position.count},(_,k)=>k),turned=list.slice();for(let k=0;k<turned.length;k+=3)[turned[k],turned[k+1]]=[turned[k+1],turned[k]];geo.setIndex(new T.BufferAttribute(turned,1))}
          if(geo.attributes.position.isInterleavedBufferAttribute)return
          const twin=new T.Mesh(geo,o.material);twin.castShadow=!o.material.transparent;twin.renderOrder=o.renderOrder;twin.frustumCulled=false;all.add(twin)
          parts.push({geo,mesh:twin,face,P:geo.attributes.position.array.slice(),N:geo.attributes.normal.array.slice()})
        }
        for(const c of o.children)walk(c,face)
      }
      walk(rig.root,false);bounds=boxOf('P')
      // Начинка брикета цвета одежды, чтобы между складками не было дыр.
      const size=o=>{o.geo.computeBoundingBox();const v=o.geo.boundingBox.getSize(p);return v.x*v.y*v.z},torso=parts.filter(o=>!o.face).sort((a,b)=>size(b)-size(a))[0];core.material=torso.mesh.material;core.visible=false
    },
    // Сколько раз сложен: 1.4 — один раз целиком и второй на сорок процентов.
    set(k){
      if(k===last||!parts.length)return
      while(stage<Math.min(3,Math.floor(k+1e-6)))fold(FOLDS[stage++],1,true)
      if(stage<3&&k>stage)fold(FOLDS[stage],k-stage,false)
      const full=smooth((k-1.7)/.3),[w,h,d]=FOLDS[1].to.map((v,c)=>lerp(v,FOLDS[2].to[c],smooth((k-2.5)/.5)));core.visible=full>0;core.scale.set(w*.86*full+.001,h*.86*full+.001,d*.7*full+.001);core.position.set(0,h/2,-.08)
      last=k
    }}
}
function fragile(root){
  const TURN=.62,all=group(root),post=group(all,-2.55,0,-.5),pack=group(all),paper=origami(pack),yellow=paint(0xffcc00,.35,.05),black=paint(0x17181f,.6,.1),SLOT=1.72;post.rotation.y=TURN
  // Почтовый ящик на ноге.
  const shell=group(post);tube(post,paint(0x4a4e5a,.4,.5),0,.3,0,.16,.6,.24);box(post,paint(0x3a3d48,.7,.2),0,.05,0,1.2,.1,.9,.03)
  box(shell,yellow,0,1.55,0,1.95,2.0,1.3,.12);const lid=tube(shell,yellow,0,2.5,0,.66,1.95,.66,36);lid.rotation.z=pi/2;lid.scale.set(.42,1,1)
  box(shell,black,0,SLOT,.64,1.36,.68,.06);box(shell,paint(0xe0ac00,.4,.1),0,SLOT+.4,.72,1.56,.12,.26,.04)
  const label=(w,h,px,py,draw)=>mesh(shell,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture(draw,px,py)}),0,0,.665)
  const word=label(1.2,.32,512,136,(c,w,h)=>{c.fillStyle='#ffcc00';c.fillRect(0,0,w,h);c.fillStyle='#17181f';c.font='900 118px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ПОЧТА',w/2,h*.54,w-20)});word.position.y=2.33
  const sticker=label(1.72,.86,768,384,(c,w,h)=>{
    c.fillStyle='#fff';c.fillRect(0,0,w,h);c.fillStyle='#e2232e';c.fillRect(16,16,w-32,h-32);c.fillStyle='#fff';c.font='900 150px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ХРУПКОЕ',w/2,h*.71,w-80)
    // Бокал и стрелки вверх, как на коробках.
    c.beginPath();c.moveTo(w/2-44,44);c.lineTo(w/2+44,44);c.quadraticCurveTo(w/2+40,122,w/2+8,130);c.lineTo(w/2+8,172);c.lineTo(w/2+36,184);c.lineTo(w/2-36,184);c.lineTo(w/2-8,172);c.lineTo(w/2-8,130);c.quadraticCurveTo(w/2-40,122,w/2-44,44);c.fill()
    for(const x of [w*.2,w*.8]){c.beginPath();c.moveTo(x,44);c.lineTo(x+54,108);c.lineTo(x+20,108);c.lineTo(x+20,184);c.lineTo(x-20,184);c.lineTo(x-20,108);c.lineTo(x-54,108);c.fill()}
  });sticker.position.set(0,.98,.68)
  // Рука, которая так и осталась торчать.
  const arm=group(shell,.2,SLOT-.02,.6);let hand=null,took=false
  const folds=[[1.0,.3],[1.6,.3],[2.2,.28]],KICKS=[3.0,3.75,4.2],bang=(t,at,k=1)=>t>at?k*Math.exp(-(t-at)*9)*Math.sin((t-at)*38):0,from=new T.Vector3(0,.43,0),to=new T.Vector3();let beats=0
  return {root:all,wide:.45,hide(){if(paper.ready)paper.clear();hand?.removeFromParent();hand=null;took=false;beats=0},update({t,me,foe,fx,x,s,D,hip,calm}){
    post.position.y=drop(t);word.scale.x=sticker.scale.x=s
    if(t<.5)beats=0
    me.act=t<.9?{...calmPose(),yell:t>.55}:{k:1,R:[.1,-.2,.5],L:[.1,-.2,-.5],nod:0,look:0,yaw:0,lean:0,roll:0,h:0,yell:1};me.ry=-1.15*ramp(t,.55,.85)
    if(took){me.scale=0;if(t>4.3){me.x=-2.6;me.y=1}} // тела уже нет, но облачко со словами держится у ящика
    paper.all.visible=took
    // Павел: подошёл, трижды сложил, забил ногами, наклеил, ушёл.
    const go=[[.3,.85,D,1.62],[2.62,2.86,1.62,1.2],[3.2,3.55,1.2,-.72],[4.42,4.6,-.72,-1.02],[5.1,5.85,-1.02,Math.min(D,2.4)]];let X=D,walk=0
    for(const [a,b,p,q] of go)if(t>a){X=lerp(p,q,ramp(t,a,b));walk=t<b?Math.sign(p-q):0}
    foe.x=D-X;foe.ry=(ramp(t,5.02,5.2)+ramp(t,5.68,5.88))*pi
    const act={...calmPose(),walk:Math.abs(walk),gait:Math.abs(foe.x)*3,nod:-.12*ramp(t,.6,.9)*(1-ramp(t,4.9,5.1))}
    // Сначала давит сверху, потом хлопает сбоку и снова сверху.
    const raise=folds.map(([a,d])=>ramp(t,a-.22,a-.04)*(1-ramp(t,a+d*.95,a+d+.14))),press=folds.map(([a,d])=>ramp(t,a,a+d))
    for(let k=0;k<3;k++)if(raise[k]>0){const u=press[k],hi=k===0?1.35:k===1?.15:.5,lo=k===0?-.35:k===1?-.35:-.75
      act.R=[lerp(.36,.95,raise[k]),lerp(-.02,lerp(hi,lo,u),raise[k]),lerp(.46,lerp(.6,.28,u),raise[k])];act.L=[lerp(.42,.95,raise[k]),lerp(0,lerp(hi,lo,u),raise[k]),lerp(-.34,lerp(-.6,-.28,u),raise[k])]
      act.lean=-.34*u*raise[k];act.h=-.26*u*raise[k]*(k===0?.7:1)}
    for(const at of KICKS){const w=clamp((t-at+.24)/.18)*(1-ramp(t,at+.06,at+.28)),hit=ramp(t,at-.09,at);if(w>0){act.rf=[lerp(.2,lerp(-.35,1.28,hit),w),lerp(.02,lerp(.55,at===3?.55:1.45,hit),w),.24];act.lean=.2*w*hit;act.R=[.2,.4,.7];act.L=[.5,.5,-.6]}}
    const slap=ramp(t,4.5,4.66)*(1-ramp(t,4.9,5.05)),hit=ramp(t,4.66,4.75);if(slap>0){act.R=[lerp(.36,lerp(.5,1.05,hit),slap),lerp(0,lerp(.35,-.45,hit),slap),lerp(.46,.62,slap)];act.lean=-.22*slap*hit}
    foe.act=act
    paper.set(folds.reduce((n,[a,d])=>n+clamp((t-a)/d),0))
    // Свёрток: лежит, взлетает от первого пинка и застревает в щели лицом наружу, со вторым и третьим уходит внутрь.
    const fly=clamp((t-KICKS[0])/.3),deep=[lerp(.62,.3,ramp(t,KICKS[1],KICKS[1]+.07)),-.75],d=lerp(deep[0],deep[1],ramp(t,KICKS[2],KICKS[2]+.1)),stuck=fly>=1
    to.set(post.position.x+Math.sin(TURN)*(.62+d),SLOT,post.position.z+Math.cos(TURN)*(.62+d))
    pack.position.lerpVectors(from,to,fly);pack.position.y+=4*fly*(1-fly)*.75;pack.position.y-=.43*(1-fly)
    pack.rotation.set(0,TURN*fly,pi*fly);paper.all.position.y=-.43*fly
    const pulse=folds.reduce((n,[a,q])=>n+bang(t,a+q,.12),0);pack.scale.set(1+pulse,1-pulse,1+pulse)
    if(stuck)pack.scale.set(1.12,.74+bang(t,KICKS[0]+.3,.1),1)
    pack.visible=t<KICKS[2]+.12
    const shake=(calm?.3:1)*(bang(t,3.3,.05)+bang(t,KICKS[1],.08)+bang(t,KICKS[2],.12)+bang(t,4.75,.05));shell.rotation.z=shake;shell.scale.set(1+Math.abs(shake)*.5,1-Math.abs(shake)*.4,1)
    const out=ramp(t,4.36,4.5);arm.visible=out>0&&!!hand;arm.scale.setScalar(.6+.5*out);arm.rotation.set(-.35-.2*twitch(t,9)*(calm?.4:1),.25*twitch(t,7),.35*twitch(t,11)*(calm?.4:1))
    const peel=ramp(t,4.68,4.76);sticker.visible=peel>0;sticker.rotation.z=.07*s;sticker.scale.set(s*lerp(1.5,1,peel),lerp(1.5,1,peel),1)
    const marks=[...folds.map(([a,q])=>a+q),...KICKS,4.75];while(beats<marks.length&&t>marks[beats]){const k=beats++,at=k<3?[x,.7,.5]:k===3?[x,.5,.4]:[x-s*2.1,k===6?1:1.7,.3];fx.debris(...at,k<3?16:10,k<3?[0xffffff,0xffe08a,0xd8dde8]:[0xffcc00,0xffffff],[.12,.1,.05],.7);fx.jolt(k===6?.3:.6);if(k<3)fx.puff(x,.2,8,.8)}
  },after({t,rig}){
    if(took||t<.96)return
    took=true;paper.take(rig,root);paper.set(0)
    // Кисть берём у самого бойца, рукав того же цвета.
    hand=group(arm);const copy=rig.hand.clone(true);copy.visible=true;copy.traverse(o=>{if(o.material?.transparent)o.visible=false});copy.children[rig.hand.children.indexOf(rig.hand.userData.pose.flesh)].quaternion.identity();copy.position.set(0,0,.74);copy.rotation.set(0,-pi/2,0);copy.scale.setScalar(1);hand.add(copy)
    const skin=rig.hand.userData.pose.flesh.children.find(o=>o.isMesh).material,fore=tube(hand,skin,0,0,.24,.13,.8,.16);fore.rotation.x=pi/2
  },cam:t=>{const side=ramp(t,2.95,3.4),back=ramp(t,4.95,5.4);return [lerp(lerp(.45,-1.0,side),-.6,back),2.3,lerp(lerp(8.4,7.6,side),8.6,back),lerp(lerp(.2,-1.35,side),-.9,back),lerp(1.95,1.85,side)]}}
}

/* ---------- Ирина Викторовна: пылесос ---------- */
// Сцена идёт под запись irina.mp3. START — когда она начинается: грохот в ней приходится ровно на удар, второй грохот на упавшую трубу.
// TALK — громкость записи по 80 мс, от 0 до 9: по ней победитель открывает рот. Перезаписали звук — снимите её заново.
const START=1,TALK='6000539988656552265431976532178998305778867679208978830745166633840720776664018789255540440401677400047587654886450007610444562366430'
function hoover(root){
  const all=group(root),vac=group(all),pipe=group(all),runaway=group(all),red=paint(0xd3202f,.22,.12),dark=paint(0x1b1d26,.6,.1),chrome=paint(0xd7dde8,.16,.85)
  const HIT=START+.504,CLANG=START+1.774,SAY=START+2.38,KICK=START+9.98
  // Большой старый пылесос: корпус, хромированная полоса, колёса, ручка, гофрированный шланг.
  box(vac,red,0,.05,0,1.75,.78,1.02,.3);ball(vac,red,.42,.3,0,.5,.36,.46);box(vac,chrome,0,-.1,0,1.8,.1,1.07,.05);box(vac,dark,0,-.32,0,1.6,.16,.94,.06)
  const wheel=(g,x,y,z)=>{const w=group(g,x,y,z),a=tube(w,dark,0,0,0,.38,.2,.38,28),b=tube(w,chrome,0,0,0,.18,.23,.18);a.rotation.x=b.rotation.x=pi/2;box(w,red,0,0,0,.5,.07,.21);return w}
  const front=wheel(vac,-.55,-.24,.58);wheel(vac,-.55,-.24,-.58);ball(vac,dark,.66,-.42,0,.14)
  link(vac,dark,[-.45,.42,0],[-.35,.68,0],.06);link(vac,dark,[-.35,.68,0],[.15,.68,0],.07);link(vac,dark,[.15,.68,0],[.22,.44,0],.06)
  const hoseLine=new T.CatmullRomCurve3([[.88,.1,0],[1.2,.2,.1],[1.42,-.05,.35],[1.2,-.35,.62],[.8,-.38,.78]].map(p=>new T.Vector3(...p)));for(let k=0;k<=26;k++)ball(vac,k%2?dark:paint(0x343846,.5,.1),...hoseLine.getPoint(k/26).toArray(),.1)
  // Ценник: уценили, а всё равно не берут.
  const tag=mesh(vac,new T.PlaneGeometry(.86,.52),new T.MeshBasicMaterial({map:texture((c,w,h)=>{c.fillStyle='#ffd21f';c.fillRect(0,0,w,h);c.strokeStyle='#17181f';c.lineWidth=14;c.strokeRect(12,12,w-24,h-24);c.fillStyle='#d3202f';c.font='900 170px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('−90%',w/2,h*.54,w-60)},448,272)}),.2,.12,.525);tag.rotation.z=.08
  tube(pipe,chrome,0,0,0,.07,2.0,.07);box(pipe,dark,0,-1.08,.1,.86,.18,.36,.06);box(pipe,red,0,-.97,.05,.5,.1,.24,.04);tube(pipe,dark,0,1.0,0,.1,.34,.1)
  wheel(runaway,0,0,0)
  // Пылесос стоит на поднятых ладонях: BOTTOM — до его дна. Труба держится за свой шланг.
  const stay=new T.Vector3(),BOTTOM=.4,hang=()=>{pipe.position.set(-.22,-.34,.8).multiplyScalar(vac.scale.x).applyEuler(vac.rotation).add(vac.position);pipe.rotation.set(0,0,vac.rotation.z-pi/2)};let hits=0
  return {root:all,update({t,me,foe,hip,fx,x,s,D,calm}){
    if(t<HIT)hits=0
    tag.scale.x=s
    const down=clamp((t-HIT)/.42),fall=down**2,land=HIT+.42,loud=Number(TALK[Math.floor((t-START)/.08)]??0),talk=t>SAY?loud/9:0
    // Она: увидела, получила, лежит под пылесосом лицом к зрителю.
    me.ry=-1.0*ramp(t,HIT,land);me.rz=1.5*fall;me.y=-(hip-.42)*fall;me.z=.1*fall
    const twitchy=t>land?Math.exp(-(t-land)*1.2)+(t>CLANG?Math.exp(-(t-CLANG)*2):0)+(t>KICK?Math.exp(-(t-KICK)*2):0):0,kick=(calm?.4:1)*Math.min(1,twitchy)*twitch(t,21)
    me.act={h:0,yaw:0,roll:0,lean:0,nod:t>HIT?.05+.12*kick:.3*ramp(t,.3,.7),look:0,R:t<HIT?[lerp(.4,.6,ramp(t,.9,1.2)),lerp(0,1.15,ramp(t,.9,1.2)),.5]:[.35,.55+.12*kick,.75],L:t<HIT?[lerp(.42,.6,ramp(t,.9,1.2)),lerp(0,1.2,ramp(t,.9,1.2)),-.4]:[.35,.5-.12*kick,-.75],
      yell:t>.95&&t<land+.5||t>CLANG&&t<CLANG+.4||t>KICK&&t<KICK+.4,shut:t>CLANG?.45:1}
    if(down>0){me.act.rf=[.12+.25*Math.max(0,kick),.0+.1*Math.abs(kick),.3];me.act.lf=[.12+.25*Math.max(0,-kick),.0,-.3]}
    // Победитель: пылесос над головой, бросок, подошёл и высказывается. Рот и рука идут за голосом.
    const X=t<2.5?lerp(D,Math.min(D,3.1),ramp(t,.1,.7)):lerp(Math.min(D,3.1),1.95,ramp(t,2.7,3.25)),lift=ramp(t,.1,.45)*(1-ramp(t,HIT-.02,HIT+.3)),cast=ramp(t,1.08,1.28),say=ramp(t,3.0,3.3),point=ramp(t,START+4.1,START+4.4)*(1-ramp(t,START+7.8,START+8.05)),shrug=ramp(t,START+8.0,START+8.25)*(1-ramp(t,START+9.5,START+9.7)),boot=ramp(t,KICK-.3,KICK-.1)*(1-ramp(t,KICK+.12,KICK+.4)),on=1-ramp(t,START+10.4,START+10.7)
    foe.x=D-X;const beat=talk*(calm?.5:1),R=[.36,-.02,.46],L=[.42,0,-.34],mixTo=(a,b,k)=>a.forEach((v,j)=>a[j]=lerp(v,b[j],k))
    const push=[Math.sin(1.25*cast),Math.cos(1.25*cast),0],px=lerp(.08,1.12,Math.sin(cast*pi/2))+.75*Math.sin(pi*lift)*Number(t<1),py=lerp(1.84,1.05,1-Math.cos(cast*pi/2));mixTo(R,[px,py,.46],lift);mixTo(L,[px,py,-.46],lift)
    mixTo(R,[.8,.2+.5*beat,.62],say*on);mixTo(L,[.12,.02,-.6],say*on);mixTo(R,[.98,.02+.2*beat,.3],point);mixTo(R,[.42,.62+.12*beat,.95],shrug);mixTo(L,[.42,.62+.12*beat,-.95],shrug)
    foe.act={walk:X<D&&(t<.7||t>2.7&&t<3.25)?1:0,gait:foe.x*3,R,L,lean:lerp(.16*lift*(1-cast)-.3*cast*lift,-.16-.05*beat,say*on)+.12*shrug,nod:lerp(.1*lift,-.24+.14*beat,say*on),look:.12*shrug*twitch(t,7),yaw:0,h:-.05*lift,roll:0,yell:talk>.5,hold:t>.08&&t<1.32?{R:{pose:'tray',palm:push},L:{pose:'tray',palm:push}}:null}
    if(boot>0)foe.act.rf=[lerp(.2,lerp(-.3,1.0,ramp(t,KICK-.08,KICK)),boot),lerp(0,.55,boot),.2]
    // Пылесос: летит, вместе с ней падает и остаётся на ней.
    if(t>=1.28){
      const u=clamp((t-1.28)/(HIT-1.28)),chest=hip+.35
      if(u<1){vac.position.set(lerp(stay.x,.7,u),lerp(stay.y,chest,u)+.3*u*(1-u),lerp(stay.z,.1,u));vac.rotation.set(0,0,.35*u)}
      else{const q=smooth(down),hop=t>land?.42*Math.exp(-(t-land)*4.2)*Math.abs(Math.sin((t-land)*7.2)):0,jab=t>KICK?Math.exp(-(t-KICK)*8)*Math.sin((t-KICK)*30):0;vac.position.set(lerp(.7,-.35,q)-.12*jab,lerp(chest,1.2,q)+hop+.05*Math.abs(jab),lerp(.1,.05,q));vac.rotation.set(.1*q,.18*q,lerp(.35,-.1,q)+.35*hop*(calm?.3:1)+.12*jab)}
    }
    vac.visible=t>.05;vac.scale.setScalar(1.12*ramp(t,.05,.3)+.001);pipe.scale.setScalar(vac.scale.x)
    // Труба отлетает вверх и вторым грохотом бьёт по голове.
    const HEAD=[-(hip+.62),1.12,.35],w=clamp((t-HIT)/(CLANG-HIT)),r=clamp((t-CLANG)/.4)
    pipe.visible=vac.visible
    if(t<HIT)hang()
    else if(w<1){pipe.position.set(lerp(.55,HEAD[0]+.3,w),lerp(hip+.0,HEAD[1],w)+4*w*(1-w)*2.3,lerp(.95,HEAD[2],w));pipe.rotation.set(0,0,-pi/2+.35*(1-w)+pi*5*w+.1*w)}
    else{pipe.position.set(HEAD[0]+.3+.1*r,lerp(HEAD[1]+.7*r*(1-r)*2,.14,r*r),lerp(HEAD[2],1.25,r));pipe.rotation.set(.0,.25*r,pi/2+.1*(1-r))}
    // Колесо отвалилось и укатилось.
    const roll=t-land;front.visible=roll<0;runaway.visible=roll>0&&roll<2.6;runaway.position.set(-.6-2.1*roll,.42+.5*Math.exp(-roll*3)*Math.abs(Math.sin(roll*8)),.9+.35*roll);runaway.rotation.z=roll*5.4
    const marks=[HIT,land,CLANG,KICK];while(hits<4&&t>marks[hits]){const k=hits++;fx.jolt([1,.8,.6,.3][k]);if(k<2)fx.puff(x-s*.2*k,.4,k?26:14,1.3);fx.debris(k===2?x-s*(hip+.6):x,k===0?hip+.5:1.1,.5,[22,16,14,8][k],[0xd3202f,0xd7dde8,0x8d8a86],[.13,.1,.08],.7)}
  },after({t,own,local}){
    if(t<1.28){const {grips}=own;local(grips.R.at(vac.position));vac.position.add(local(grips.L.at(stay))).multiplyScalar(.5);vac.rotation.set(0,0,.05*Math.sin(t*9)*Number(t<1.05));vac.position.y+=BOTTOM*vac.scale.x+.02;stay.copy(vac.position);hang()}
  },cam:t=>{const near=ramp(t,2.75,3.5),out=ramp(t,START+10.3,START+10.75);return [lerp(.9,.3,near),lerp(2.5,2.35,near),lerp(lerp(10.2,8.3,near),9.2,out),lerp(.95,-.05,near),lerp(2.35,1.65,near)]}}
}

/* ---------- Альбина: водный баланс ---------- */
// Сюжет Вовы, 28 декабря, вторая версия: пьяная пьёт воду, победитель приносит катушку со шлангом, вставляет шланг ей прямо в рот и даёт напор.
// Из носа капает, потом льёт вода, она раздувается и взрывается. Голова с катающимся шлангом во рту — наша добавка.
// Голова и здесь настоящая, rig.head: на взрыве мы забираем её у бойца, а потом возвращаем (give).
const BRING=.1,SLAM=1.15,SHOVE=2.55,VALVE=3.4,FLOW=3.65,CHOKE=4.05,GROW=4.35,POP=6.7,THUD=8.0,SLOW=.5
function balance(root){
  const all=group(root),nozzle=group(all),belly=group(all),pool=group(all),reel=group(all),red=paint(0xd3202f,.35,.12),brass=paint(0xe3b04b,.22,.75),white=paint(0xeef3fa,.55,.03),dark=paint(0x23262f,.5,.2),meat=paint(0xc20a1e,.18,.02),core=paint(0xff4a55,.2,.02),bone=paint(0xfff3dc,.35,.02)
  const RX=2.65,RZ=.3
  // Катушка: барабан на раме, на нём витки рукава, спереди манометр, сверху вентиль.
  for(const z of [-.42,.42]){for(const q of [-1,1])link(reel,dark,[q*.5,-.72,z],[0,.05,z],.05);link(reel,dark,[-.55,-.72,z],[.55,-.72,z],.05)}
  for(const q of [-1,1])link(reel,dark,[q*.5,-.72,-.42],[q*.5,-.72,.42],.045)
  const drum=group(reel,0,.05,0);for(const z of [-.34,.34]){const o=tube(drum,red,0,0,z,.66,.06,.66,40);o.rotation.x=pi/2;for(let k=0;k<6;k++){const a=k*pi/3,c=tube(drum,dark,Math.cos(a)*.42,Math.sin(a)*.42,z+Math.sign(z)*.032,.11,.012,.11,20);c.rotation.x=pi/2}}
  const canvas=paint(0xf0523a,.7,.02);for(let k=0;k<5;k++){hoop(drum,canvas,0,0,-.24+k*.12,.5,.075);hoop(drum,canvas,0,0,-.18+k*.12,.4,.07)}
  const wheel=group(reel,0,.98,.12);tube(reel,brass,0,.82,.12,.06,.3);hoop(wheel,red,0,0,0,.24,.045).rotation.x=pi/2;for(let k=0;k<3;k++){const a=k*2*pi/3;link(wheel,red,[0,0,0],[Math.cos(a)*.23,0,Math.sin(a)*.23],.03)}ball(wheel,brass,0,.02,0,.07)
  const gauge=group(reel,0,.1,.47),needle=group(gauge,0,0,.06);{const o=tube(gauge,brass,0,0,0,.36,.08,.36,40);o.rotation.x=pi/2}
  const dial=mesh(gauge,new T.CircleGeometry(.32,48),new T.MeshBasicMaterial({map:texture((c,w)=>{const m=w/2;c.fillStyle='#fdfdf6';c.fillRect(0,0,w,w);for(const [a,b,col] of [[.75,1.35,'#39b54a'],[1.35,1.8,'#ffb52e'],[1.8,2.25,'#e0142a']]){c.strokeStyle=col;c.lineWidth=w*.1;c.beginPath();c.arc(m,m,m*.78,a*pi,b*pi);c.stroke()}c.strokeStyle='#20242c';c.lineWidth=5;for(let k=0;k<=10;k++){const a=(.75+.15*k)*pi;c.beginPath();c.moveTo(m+Math.cos(a)*m*.62,m+Math.sin(a)*m*.62);c.lineTo(m+Math.cos(a)*m*.9,m+Math.sin(a)*m*.9);c.stroke()}c.fillStyle='#20242c';c.font='900 42px Arial';c.textAlign='center';c.fillText('НАПОР',m,m*1.62)},256,256)}),0,0,.045);box(needle,0x20242c,.1,0,0,.28,.035,.012);ball(needle,red,0,0,.01,.04)
  // Ствол: латунь впереди, красная ручка сзади. Ось y смотрит из рукава в рот, кончик в точке 0.
  tube(nozzle,brass,0,-.2,0,.075,.4,.12,24);tube(nozzle,brass,0,-.5,0,.13,.22,.13,24);tube(nozzle,red,0,-.8,0,.12,.4,.12,24);for(const y of [-.4,-.6,-.99])hoop(nozzle,brass,0,y,0,.135,.03).rotation.x=pi/2
  // Рукав одной оболочкой: точки кривой, толщина с волной от напора.
  const SEG=70,SIDE=10,RN=(SEG+1)*(SIDE+1),rp=new Float32Array(RN*3),rn=new Float32Array(RN*3),ri=[];for(let i=0;i<SEG;i++)for(let j=0;j<SIDE;j++){const a=i*(SIDE+1)+j,b=a+SIDE+1;ri.push(a,b,a+1,b,b+1,a+1)}
  const rg=new T.BufferGeometry();rg.setAttribute('position',new T.BufferAttribute(rp,3));rg.setAttribute('normal',new T.BufferAttribute(rn,3));rg.setIndex(ri);const line=mesh(all,rg,new T.MeshStandardMaterial({color:0xf0523a,roughness:.62,side:T.DoubleSide}),0,0,0);line.frustumCulled=false
  const curve=new T.CatmullRomCurve3(Array.from({length:6},()=>new T.Vector3()),false,'catmullrom',.5),c0=new T.Vector3(),ct=new T.Vector3(),cs=new T.Vector3(),cu=new T.Vector3()
  const snake=(t,push)=>{for(let i=0;i<=SEG;i++){const u=i/SEG;curve.getPoint(u,c0);curve.getTangent(u,ct);cs.set(-ct.z,0,ct.x);if(cs.lengthSq()<.0004)cs.set(0,0,1);cs.normalize();cu.crossVectors(cs,ct).normalize();const r=.075+push*.05*Math.max(0,Math.sin(u*22-t*20));for(let j=0;j<=SIDE;j++){const a=j/SIDE*2*pi,k=(i*(SIDE+1)+j)*3,x=cs.x*Math.cos(a)+cu.x*Math.sin(a),y=cs.y*Math.cos(a)+cu.y*Math.sin(a),z=cs.z*Math.cos(a)+cu.z*Math.sin(a);rn[k]=x;rn[k+1]=y;rn[k+2]=z;rp[k]=c0.x+x*r;rp[k+1]=c0.y+y*r;rp[k+2]=c0.z+z*r}}rg.attributes.position.needsUpdate=rg.attributes.normal.needsUpdate=true}
  // Живот раздувается шаром в цвет комбинезона. Под конец он наливается красным, и по нему бегут трещины.
  const skin=new T.MeshStandardMaterial({color:0xeaf3fb,roughness:.35,emissive:0x2f9ae8,emissiveIntensity:0}),pale=new T.Color(0xeaf3fb),sore=new T.Color(0xff8f8a),glowA=new T.Color(0x2f9ae8),glowB=new T.Color(0xd0101c),ballon=ball(belly,skin,0,0,0,1);for(const a of [0,pi/2])hoop(belly,white,0,0,0,1.0,.014).rotation.y=a;const belt=hoop(belly,0x2a2f3a,0,-.1,0,.998,.03);belt.rotation.x=pi/2
  const LEAKS=[[.45,.35],[-.5,.2],[.1,-.35],[-.2,.62],[.62,-.15],[-.62,-.3]].map(([a,b])=>new T.Vector3(a,b,Math.sqrt(1-a*a-b*b))),rips=LEAKS.map((p,k)=>{const g=group(belly,p.x*1.005,p.y*1.005,p.z*1.005);g.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),p);for(let j=0;j<5;j++){const a=j*1.26+k,l=.1+.07*(j%3);link(g,meat,[0,0,0],[Math.cos(a)*l,Math.sin(a)*l,-.012],.016)}ball(g,core,0,0,0,.035,.035,.02);return g})
  // Лужа: сначала вода, потом кровь пополам с водой.
  const water=new T.MeshStandardMaterial({color:0x4fb8f5,emissive:0x1d6fc0,emissiveIntensity:.35,roughness:.05,metalness:.1,transparent:true,opacity:.86}),gorey=new T.MeshStandardMaterial({color:0xc80a20,emissive:0x7a0010,emissiveIntensity:.5,roughness:.06,metalness:.05}),edge=new T.Shape();for(let k=0;k<=48;k++){const a=k*pi/24,r=1+.11*Math.sin(a*3+2)+.08*Math.sin(a*5)+.05*Math.sin(a*7+1);edge[k?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}
  const flatGeo=new T.ExtrudeGeometry(edge,{depth:.04,bevelSize:.05,bevelThickness:.04,bevelSegments:3,curveSegments:4}),wet1=mesh(pool,flatGeo,water,0,.02,0),wet2=mesh(pool,flatGeo,gorey,-.1,.035,.05);wet1.rotation.x=wet2.rotation.x=-pi/2
  const waves=[0,1].map(k=>{const o=hoop(all,(k?gorey:water).clone(),0,.1,0,1,.13);o.material.transparent=true;o.rotation.x=pi/2;return o})
  // Мультяшные органы: гладкие, яркие, каждый узнаётся по силуэту. land — где лежит потом, up — насколько высоко взлетает, long — сколько летит.
  const cord=(g,mat,pts,r,n=60)=>mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),n,r,10),mat,0,0,0),gut=paint(0xff8f9f,.18,.02),blue=paint(0x3f7fe0,.25,.02),wine=paint(0x9c2430,.16,.02),rosy=paint(0xffa3b4,.3,.0),bean=paint(0xb5303c,.18,.02),sack=paint(0xffb08a,.2,.02)
  const heartOf=g=>{for(const q of [-1,1])ball(g,meat,q*.13,.1,0,.19,.19,.17);const o=ball(g,meat,.0,-.07,0,.21,.27,.18);o.rotation.z=.12;cord(g,red,[[.02,.2,0],[.04,.4,0],[.16,.46,0],[.24,.36,0]],.06,20);cord(g,blue,[[-.1,.2,.02],[-.12,.42,.02]],.055,8);cord(g,core,[[-.05,.1,.17],[.02,-.02,.18],[-.02,-.18,.15]],.014,14);ball(g,white,-.15,.16,.155,.05,.03,.012)}
  const brainOf=g=>{const fold=paint(0xf0788f,.3,.0);for(const q of [-1,1]){ball(g,rosy,q*.115,0,0,.165,.2,.27);for(let k=0;k<6;k++)cord(g,k%2?gut:fold,Array.from({length:15},(_,j)=>{const a=-1.3+j*2.6/14,b=.22+k*.42+.16*Math.sin(j*1.9+k*2+q)*Math.cos(a);return [q*(.115+.168*Math.sin(b)*Math.cos(a)),.203*Math.cos(b)*Math.cos(a)**.4,.275*Math.sin(a)]}),.029,60)}tube(g,rosy,0,-.22,-.08,.06,.16)}
  const gutsOf=(g,n=5)=>{const pts=[];for(let k=0;k<n;k++){const y=.02+.03*(k%2);pts.push([-.42,y,k*.17-.34],[0,y+.05,k*.17-.32],[.42,y,k*.17-.3],[.5,y,k*.17-.22])}cord(g,gut,pts,.088,150)}
  const lungOf=q=>g=>{ball(g,rosy,0,-.02,0,.19,.32,.15).rotation.z=q*.16;ball(g,rosy,q*.05,-.2,0,.2,.16,.15);cord(g,blue,[[-q*.12,.16,0],[-q*.2,.32,0],[-q*.2,.46,0]],.05,12)}
  const liverOf=g=>{ball(g,wine,-.12,0,0,.27,.18,.16);ball(g,wine,.2,.04,0,.22,.12,.13);ball(g,paint(0x5fae3c,.2,.02),.0,-.15,.08,.07,.1,.06)}
  const beanOf=g=>{mesh(g,new T.TorusGeometry(.12,.095,14,24,pi*1.05),bean,0,0,0);for(const a of [0,pi*1.05])ball(g,bean,.12*Math.cos(a),.12*Math.sin(a),0,.095);cord(g,blue,[[0,.02,0],[0,-.12,0],[.05,-.26,0]],.03,12)}
  const stomachOf=g=>{ball(g,sack,-.08,.05,0,.23,.24,.18);ball(g,sack,.1,-.1,0,.19,.14,.15);cord(g,sack,[[-.12,.2,0],[-.1,.36,0],[-.04,.46,0]],.055,12);cord(g,sack,[[.2,-.1,0],[.34,-.04,0],[.4,.08,0]],.055,12)}
  const boneOf=g=>{link(g,bone,[-.2,0,0],[.2,0,0],.05);for(const q of [-1,1])for(const e of [-1,1])ball(g,bone,q*.22,e*.05,0,.068)}
  const bits=[[heartOf,.45,2.15,2.7,1.15,.2],[brainOf,-.75,1.75,3.3,1.3,.2],[g=>gutsOf(g),-.1,1.15,2.2,1.0,.09],[lungOf(-1),-1.75,.75,2.9,1.2,.16],[lungOf(1),-2.45,1.35,1.9,1.0,.16],[liverOf,2.35,2.1,2.5,1.25,.17],[beanOf,-1.35,2.2,2.3,1.05,.1],[beanOf,.9,.9,3.7,1.4,.1],[stomachOf,-2.0,2.3,3.5,1.35,.18],[boneOf,1.2,-.6,3.2,1.25,.07],[boneOf,-.9,-.5,2.6,1.1,.07],[boneOf,-3.0,.2,2.2,1.0,.07]].map(([build,lx,lz,up,long,low],k)=>{const g=group(all);build(g);g.scale.setScalar(1.45);return {g,lx,lz,up,long,low:low*1.45,k,sp:(k%2?1:-1)*(4+k%3)}})
  // Кишки, которые повисли на победителе шарфом.
  const scarf=group(all);cord(scarf,gut,[[-.36,-.95,.4],[-.42,-.7,.42],[-.3,-.42,.42],[-.42,-.14,.18],[-.3,.02,-.22],[0,.05,-.36],[.3,.02,-.22],[.42,-.14,.18],[.26,-.4,.44],[.4,-.62,.44],[.3,-.82,.42]],.095,110);for(const [a,b] of [[-.36,-.95],[.3,-.82]])ball(scarf,gut,a,b,.41,.1)
  // Ботинки с обрубками остаются стоять.
  const boots=slices(root,2),{spill,dry,flow,used}=gore(all,420,110),stumps=[-1,1].map(()=>{const g=group(all);ball(g,meat,0,0,0,.15,.06,.15);ball(g,core,0,.03,0,.1,.05,.1);tube(g,bone,0,.09,0,.035,.14);return g})
  const cheeks=group(all),flesh=paint(0xf9c5a9,.55,.0),puffs=[-1,1].map(q=>ball(cheeks,flesh,q*.27,-.27,.33,.01))
  const bed=group(all),gash=group(all),plug=group(gash);ball(plug,meat,0,0,0,.24,.1,.23);ball(plug,core,0,-.05,0,.16,.07,.15);tube(plug,bone,0,-.12,0,.055,.2)
  const flown=group(all),was={};let mine0=null
  const give=()=>{if(!mine0)return;was.parent.add(mine0);mine0.position.copy(was.p);mine0.quaternion.copy(was.q);mine0.scale.copy(was.s);mine0=null}
  const FROM=new T.Vector3(),TO=new T.Vector3(),w=new T.Vector3(),dir=new T.Vector3(-1,0,0),UP=new T.Vector3(0,1,0),src=new T.Vector3(),LIPS=new T.Vector3(.45,2.3,.2),FWD=new T.Vector3(.7,0,.7),OUT=new T.Vector3(.86,-.4,.3).normalize(),TIP=new T.Vector3(),TAIL=new T.Vector3(),HEAD=new T.Vector3(0,2.5,0),NECK=new T.Vector3(),GR=new T.Vector3(),GL=new T.Vector3(),Q=new T.Quaternion(),E=new T.Euler(),S0=new T.Vector3()
  const LEG=[[0,.6,-.25],[0,.6,.25]]
  let popped=false,r=0,took=false,leak=0,spurt=0,stub=0,slam=false,thud=false,poke=false,full=0
  const reset=()=>{give();boots.clear();took=false}

  return {root:all,HEAD,GR,GL,RX,hide(){if(used())dry();if(took||mine0)reset();cheeks.removeFromParent();all.add(cheeks)},update({t,g,me,foe,hip,fx,x,s,D,dt,calm}){
    if(t<.3){popped=slam=thud=poke=false;leak=spurt=stub=0;if(used())dry();if(mine0)reset()}
    const amp=calm?.35:1,mine=statures[g.winner.hero],drunk=(1-ramp(t,1.9,2.3))*(calm?.4:1),strain=ramp(t,5.4,POP-.1),shake=(t<POP?strain:0)*twitch(t,60,.035)*amp,alive=t<POP
    full=ramp(t,GROW,POP-.25);r=.42+1.0*full+.05*full*twitch(t,15)+.06*strain*twitch(t,29)*amp;belly.visible=t>GROW-.1&&alive
    const rise=full>0?Math.max(0,2*r-hip-1.02):0;me.x=.12*twitch(t,2.6)*drunk;me.y=rise;me.ry=-.85*ramp(t,0,.3);me.scale=alive?1:.001
    belly.position.set(shake,Math.max(r,lerp(hip+.25,r,full))+shake,0);belly.scale.setScalar(r);const bad=ramp(t,5.2,POP-.1);skin.color.copy(pale).lerp(sore,bad*(.75+.25*Math.sin(t*17)));skin.emissive.copy(glowA).lerp(glowB,bad);skin.emissiveIntensity=.35*full;belly.rotation.y=me.ry;rips.forEach((o,k)=>o.scale.setScalar(ramp(t,5.1+k*.2,5.35+k*.2)*(1+.15*twitch(t,23+k))+.001))
    const mouth=facing(LIPS.x-me.x,LIPS.y-hip,LIPS.z,me.ry),grab=ramp(t,SHOVE,SHOVE+.2)*(1-ramp(t,CHOKE-.35,CHOKE)),fl=ramp(t,CHOKE-.35,CHOKE+.1),shy=ramp(t,SLAM,SLAM+.25)*(1-ramp(t,SHOVE,SHOVE+.15))
    const arm=(q,z)=>[lerp(lerp(lerp(.4,.55,shy),mouth[0]+.42,grab),.2,fl),lerp(lerp(lerp(.05,.6,shy),mouth[1]-.12,grab),.95,fl)+.12*fl*twitch(t,q?24:21)*(q?-1:1)+.05*shy*twitch(t,17+q),lerp(lerp(lerp(z*.5,z*.62,shy),mouth[2]+z*.2,grab),z*1.0,fl)]
    me.act={yaw:0,h:-.04*shy,look:.15*twitch(t,2)*drunk,nod:.05-.12*ramp(t,SHOVE,SHOVE+.1)*(1-ramp(t,SHOVE+.1,SHOVE+.5)),roll:.13*twitch(t,2.6)*drunk+shake*1.5+.05*grab*twitch(t,22)*amp,lean:.05*drunk*twitch(t,3.1)+.1*shy-.1*grab,L:arm(0,-1),R:arm(1,1),yell:t>SLAM,shut:t<SLAM?.5:t<FLOW?1.15:1.25-.35*Math.max(0,twitch(t,19))*strain,grasp:shy>.5?'open':null}
    if(full>.05){const kick=.1*full*twitch(t,20);me.act.rf=[.1,Math.max(0,kick)-rise,.5];me.act.lf=[.1,Math.max(0,-kick)-rise,-.5]}
    me.tint=[1.35,.45,.45,.5*ramp(t,4.9,6.4)]
    /* победитель: несёт катушку, ставит, берёт ствол, вставляет в рот, возвращается и крутит вентиль */
    const AT=RX+.62,NEAR=LIPS.x+OUT.x*.6+.8,FZ=lerp(lerp(lerp(lerp(0,1.05,ramp(t,1.4,1.75)),.55,ramp(t,1.95,2.25)),-.65,ramp(t,SHOVE+.3,SHOVE+.55)),-.38,ramp(t,VALVE-.45,VALVE-.25)),X=t<SHOVE+.35?lerp(lerp(D+3.6,AT,clamp(t/(SLAM-.12))**.8),NEAR,ramp(t,1.6,2.2)):lerp(NEAR,AT,ramp(t,SHOVE+.35,VALVE-.35)),walk=t>BRING&&t<SLAM-.1||t>1.6&&t<2.2||t>SHOVE+.35&&t<VALVE-.35
    const toAct=p=>[X-p.x,p.y-mine,p.z-FZ],carry=ramp(t,BRING-.2,BRING-.1)*(1-ramp(t,SLAM+.05,SLAM+.3)),put=ramp(t,SLAM-.18,SLAM),turn=ramp(t,VALVE-.4,VALVE-.12)*(1-ramp(t,GROW+.1,GROW+.5)),duck=ramp(t,GROW+.4,GROW+1.2)*(alive?1:0),blast=ramp(t,POP,POP+.08)*(1-ramp(t,POP+.7,POP+1.2))
    // Катушка: в руках перед грудью, потом с размаху на пол.
    reel.visible=t>BRING-.15;const hx=X-.8,hy=mine+.5+.06*twitch(t,11)*(1-put);reel.position.set(lerp(hx,RX,put),lerp(hy,.76,put**2)+(t>SLAM?.1*Math.exp(-(t-SLAM)*9)*Math.abs(Math.sin((t-SLAM)*24)):0),lerp(.12,RZ,put));reel.rotation.set(0,0,.12*(1-put)+(t>VALVE&&alive?.012*twitch(t,47)*amp:0))
    gauge.scale.x=s;drum.rotation.z=-6*ramp(t,1.6,2.25)-1.2*ramp(t,SHOVE+.35,VALVE);wheel.rotation.y=-5.2*ramp(t,VALVE-.1,VALVE+.5);const press=ramp(t,VALVE+.02,VALVE+.45);needle.rotation.z=-(.75*pi+1.4*pi*press*(alive?1:0))-(press*alive?.06*twitch(t,37):0)
    // Ствол.
    const have=ramp(t,1.24,1.5),aim=ramp(t,1.9,2.38),shove=ramp(t,SHOVE-.12,SHOVE);if(alive){dir.set(-1,.12,-.05).lerp(w.copy(OUT).negate(),aim).normalize();TIP.copy(LIPS).addScaledVector(OUT,lerp(.5,-.1,shove));src.set(X-1.12,mine+.62,FZ+.42);TIP.lerpVectors(src,TIP,aim)}
    GR.copy(TIP).addScaledVector(dir,-.7);GL.copy(TIP).addScaledVector(dir,-.44);nozzle.visible=t>1.28
    const rest=calmPose(),mix=(a,b,q)=>a.map((v,k)=>lerp(v,b[k],q)),grip=have*(1-ramp(t,SHOVE+.12,SHOVE+.4)),vx=[X-RX+.24*Math.cos(wheel.rotation.y),1.76-mine,RZ+.12+.2*Math.sin(wheel.rotation.y)-FZ]
    let R=mix(rest.R,[.78,.4,.52],carry),L=mix(rest.L,[.78,.4,-.46],carry);R=mix(R,toAct(GR),grip);L=mix(L,toAct(GL),grip);R=mix(R,vx,turn);R=mix(R,[.45,1.25,.3],duck*.9);L=mix(L,[.45,1.2,-.25],duck*.9);R=mix(R,[-.2,1.0,.95],blast);L=mix(L,[-.2,1.0,-.95],blast)
    const up=dir.clone();up.x*=-1;foe.x=D-X;foe.y=0;foe.z=FZ;foe.ry=0;foe.act={walk:walk?1:0,gait:-X*3,lean:-.1*carry+.06*grip*(1-shove)-.16*shove*grip-.12*turn+.3*blast+.1*duck,yaw:.25*turn,R,L,hold:grip>.5?{R:{r:.1,up:up.toArray(),bend:1},L:{r:.1,up:up.toArray(),bend:1}}:null,look:0,nod:.03,grasp:turn>.5?'fist':'open',yell:t>SHOVE-.15&&t<SHOVE+.3||duck>.5||blast>.4,shut:blast>.3||duck>.7&&twitch(t,9)>.4?.15:1}
    foe.tint=[1.5,.1,.14,.62*ramp(t,POP,POP+.1)*(1-ramp(t,POP+2.6,POP+3.2))]
    /* лужи и волна */
    const spread=ramp(t,POP,POP+.7),before=ramp(t,CHOKE+.5,POP)*(1-spread);pool.visible=t>CHOKE+.4;pool.position.set(alive?.5:0,0,.35);wet1.scale.set(.05+.55*before+2.3*spread,.05+.3*before+1.3*spread,1);wet2.visible=t>POP;wet2.scale.set(.3+1.75*spread,.2+1.0*spread,1)
    waves.forEach((o,j)=>{const u=clamp((t-POP-j*.12)/.75);o.visible=u>0&&u<1;o.scale.set(.6+7*u,(.6+7*u)*.6,1+5*Math.sin(u*pi));o.material.opacity=.8*(1-u)})
    bits.forEach(({g,lx,lz,up,long,low,k,sp})=>{const u=(t-POP)/long,q=clamp(u),bob=u>1?.32*Math.exp(-(u-1)*4)*Math.abs(Math.sin((u-1)*8)):0;g.visible=u>0;if(!g.visible)return;const o=q**.55;g.position.set(lerp(.0,lx,o),lerp(1.5,low,q)+4*up*.5*q**.8*(1-q)+bob,lerp(.5,lz,q)+1.9*Math.sin(q**.7*pi));const spin=sp*(1-q)**1.4;g.rotation.set(k===2?0:-.25+spin*.6,.3*(k%3-1)+spin,k===2?spin*.4:.35*(k%2?1:-1)+spin);if(!k)g.scale.setScalar(1.45*(1+.16*Math.max(0,Math.sin(t*9))**3))})
    boots.parts[1].visible=false;boots.parts[0].visible=!alive&&boots.ready;boots.parts[0].position.set(0,hip-.42,0);stumps.forEach((o,k)=>{o.visible=!alive})
    /* удары */
    if(!slam&&t>SLAM){slam=true;fx.jolt(.6);fx.puff(x+s*RX,.15,12,.9)}
    if(!poke&&t>SHOVE-.02){poke=true;fx.jolt(.45);for(let k=0;k<14;k++)fx.dust.spawn(x+s*LIPS.x,LIPS.y,LIPS.z+.1,s*rnd(-1.5,1.5),rnd(-.5,2),rnd(.2,1.6),0xbfeaff,rnd(.03,.08),.45,{drag:.5,alpha:.95,fall:7})}
    if(!popped&&t>POP){popped=true;fx.jolt(1.2);const c=[0x3fa9f5,0xff2a3f,0xff4055];for(const [dx,y,n] of [[0,1.7,12],[-.7,1.2,7],[.7,1.2,7]])fx.debris(x+dx,y,.5,n,[0xf2f6fb,0xdfe8f2,0xc20a1e],[.15,.2,.03],1.35)
      for(let k=0;k<(calm?70:190);k++){const a=rnd(0,2*pi),v=rnd(1.5,7.5);spill(w.set(Math.cos(a)*rnd(.1,.9),1.5+Math.sin(a)*rnd(.1,.9),rnd(.1,.8)),Math.cos(a)*v,Math.sin(a)*v+2.4,rnd(-.4,3.6),rnd(.03,.12))}
      for(let k=0;k<(calm?30:110);k++){const a=rnd(0,2*pi),v=rnd(3,10);fx.dust.spawn(x+Math.cos(a)*.6,1.6+Math.sin(a)*.6,rnd(0,.8),Math.cos(a)*v,Math.sin(a)*v+2.4,rnd(0,4),c[k%3],rnd(.14,.42),rnd(.5,1.1),{drag:1,alpha:.9,fall:9})}fx.ring({x,y:1.6,z:.4},5.4,0xff5a6a,.45);if(!calm)fx.light(w.set(x,2,2.4),0xff2036,3)}
    if(!thud&&t>THUD){thud=true;fx.jolt(.5);for(let k=0;k<50;k++){const a=rnd(0,2*pi);spill(w.set(HEAD.x,.25,HEAD.z),Math.cos(a)*rnd(.6,2.6),rnd(.8,2.6),Math.sin(a)*rnd(.4,1.6),rnd(.02,.06))}}
    if(dt>0){
      // Прорехи в животе бьют кровью с водой.
      if(alive&&t>5.2){leak+=dt*(calm?20:90)*bad;while(leak>1){leak--;const k=Math.random()*Math.min(6,1+(t-5.1)/.2)|0,p=w.copy(LEAKS[k]).applyAxisAngle(UP,belly.rotation.y),nx=p.x,ny=p.y,nz=p.z;spill(p.multiplyScalar(r).add(belly.position),nx*rnd(1.6,3),ny*1.2+rnd(0,.7),nz*rnd(1,2),rnd(.022,.05))}}
      // Обрубки ног фонтанируют, шея летящей головы тоже.
      if(!alive&&t<POP+2.6){stub+=dt*(calm?30:130)*(1-ramp(t,POP+1.2,POP+2.6)*.8);while(stub>1){stub--;const o=stumps[Math.random()*2|0].position;spill(w.copy(o),rnd(-.5,.5),rnd(2,4.6)*(1-.5*ramp(t,POP+.8,POP+2.6)),rnd(-.2,.7),rnd(.022,.06))}}
      if(!alive&&t<THUD){spurt+=dt*(calm?40:150);while(spurt>1){spurt--;const k=Math.random()<.65;if(k)spill(w.copy(NECK),(NECK.x-HEAD.x)*rnd(3,7),(NECK.y-HEAD.y)*rnd(3,7),(NECK.z-HEAD.z)*rnd(2,5)+.3,rnd(.022,.07));else fx.dust.spawn(x+s*NECK.x,NECK.y,NECK.z,s*(NECK.x-HEAD.x)*8,(NECK.y-HEAD.y)*8,1,0x9fe2ff,rnd(.07,.16),.5,{drag:.6,alpha:.95,fall:7})}}
      flow(dt)}
  },after({t,own,local,rig,hip,calm,x,s}){
    {const u=clamp((t-POP-.75)/.3);scarf.visible=t>POP+.75;if(scarf.visible){const h=own.head;h.updateWorldMatrix(true,false);local(scarf.position.copy(h.localToWorld(w.set(0,-.5,0))));scarf.quaternion.copy(h.getWorldQuaternion(Q));if(s<0){scarf.quaternion.y*=-1;scarf.quaternion.z*=-1}const z=h.getWorldScale(cs).y*1.15,jig=u<1?0:.14*Math.exp(-(t-POP-1.05)*4)*Math.sin((t-POP-1.05)*20);scarf.position.y+=2.2*(1-u);scarf.scale.set(z*(1-jig),z*(1+jig),z)}}
    const amp=calm?.35:1,alive=t<POP
    if(!took&&t>.12&&t<1){took=true;bed.position.set(0,hip,0);bed.updateWorldMatrix(true,false);boots.take(rig,bed,[-.42])}else if(took)boots.work()
    stumps.forEach((o,k)=>{o.position.set(...LEG[k]);})
    const H=mine0??rig.head
    if(alive&&t>1)H.getWorldScale(S0);if(!alive&&!mine0){was.parent=H.parent;was.p=H.position.clone();was.q=H.quaternion.clone();was.s=H.scale.clone();mine0=H;flown.add(H)}
    if(mine0){
      // Голова на рукаве: шланг хлещет, как змея, и мотает её по арене, потом роняет перед камерой.
      const u=clamp((t-POP)/(THUD-POP)),a=u*3.4*pi,wild=(1-u)**.6*amp,LX=1.45,LZ=1.7;flown.position.set(lerp(.1,LX,u)+1.35*Math.sin(a)*wild*Math.min(1,u*6),lerp(lerp(2.6,3.4,Math.sin(Math.min(1,u*2)*pi/2)),.5,u**2.4)+.55*Math.sin(a*2)*wild,lerp(.1,LZ,ramp(t,POP+.2,THUD)))
      const roll=t<THUD?1.4*Math.sin(a+.6)*wild*2:.1*Math.exp(-(t-THUD)*3)*Math.sin((t-THUD)*18);flown.rotation.set(-.08,.35*(1-u)*Math.sin(a)+.0,roll+.18*u);flown.scale.set(1,1,1);mine0.position.set(0,0,0);mine0.quaternion.identity();mine0.scale.set(S0.y,S0.y,S0.y)}
    // Лицо раздувает: щёки, вся голова на напоре.
    const head=mine0??rig.head,puffy=ramp(t,FLOW,FLOW+.5)*(alive?1:.55),beat=1+.07*twitch(t,17)*puffy;if(cheeks.parent!==head)head.add(cheeks);cheeks.visible=puffy>.02;puffs.forEach((o,k)=>{const q=k?1:-1;o.position.set(q*(.25+.03*puffy),-.215,.215+.02*puffy);o.scale.set(.2*puffy*beat+.001,.185*puffy*beat+.001,.215*puffy*beat+.001)})
    head.updateWorldMatrix(true,true);local(TO.copy(rig.spots.lips()));LIPS.copy(TO);local(FWD.copy(head.localToWorld(w.set(0,-.26,1.5)))).sub(LIPS).normalize();mine0?OUT.set(.52,-.36,.8).normalize():OUT.copy(FWD).multiplyScalar(.8).add(w.set(.52,-.36,0)).normalize();local(HEAD.copy(head.localToWorld(w.set(0,0,0))));local(NECK.copy(head.localToWorld(w.set(0,-.62,0))))
    if(t>SHOVE-.02){dir.copy(OUT);if(mine0)dir.applyQuaternion(flown.quaternion);w.copy(dir);dir.negate();TIP.copy(LIPS);TIP.y-=.03;TIP.addScaledVector(w,-.14+(alive?.02*twitch(t,33)*puffy*amp:0))}
    gash.visible=!!mine0;if(mine0){gash.position.copy(NECK);gash.quaternion.copy(flown.quaternion)}
    nozzle.scale.setScalar(.82);nozzle.position.copy(TIP);nozzle.quaternion.setFromUnitVectors(UP,dir);TAIL.copy(TIP).addScaledVector(dir,-.82)
    // Рукав от катушки до ствола.
    line.visible=t>1.28;if(line.visible){const P=curve.points,h=reel.position,slack=ramp(t,SHOVE,VALVE),whip=alive?0:(1-ramp(t,POP,THUD))*amp;P[0].set(h.x-.3,h.y-.42,h.z);P[1].set(h.x-.75,Math.max(.12,h.y-.62),h.z+.35);P[5].copy(TAIL);P[4].copy(TAIL).addScaledVector(dir,-.4);P[4].y-=.12;P[2].lerpVectors(P[1],P[4],.33);P[3].lerpVectors(P[1],P[4],.68);P[2].y=lerp(P[2].y,.12,.9);P[3].y=lerp(P[3].y,.3,.65*(1-whip));P[2].z+=.5*slack;P[3].z+=.35*slack;P[2].y+=whip*.8*(1+Math.sin(t*21));P[3].x+=whip*.6*Math.sin(t*17);for(const p of P)p.y=Math.max(.1,p.y);snake(t,t>FLOW&&t<THUD?1:0)}
  },cam:()=>[1,2.2,9,1,2,0]}
}

/* ---------- Ирина Викторовна победила: «Лови рака!» ---------- */
// Она стоит спиной к камере, пальто целое в каждом кадре: видны только рывок и клочки ткани. Кидает гладкий кружок без деталей.
// Снято по планам: рывок, бросок, превращение, лицо соперника, приземление, хватка, разрыв, её лицо, финал. Кровь мультяшная, внутри гладкая красная начинка и косточка, никакой анатомии.
function halves(root){
  const all=group(root),m=new T.Matrix4(),p=new T.Vector3(),meat=paint(0xc20a1e,.18,.02),core=paint(0xff4a55,.2,.02),bone=paint(0xfff3dc,.35,.02);let made=[]
  const sides=[0,1].map(k=>{const g=group(all),wad=group(g),q=k?1:-1;ball(wad,meat,0,-q*.02,0,.4,.13,.33);ball(wad,core,0,q*.05,0,.29,.1,.23)
    for(let j=0;j<14;j++){const a=j/14*2*pi;ball(wad,meat,Math.cos(a)*.37,q*(.02-.05*(j%3)),Math.sin(a)*.3,.075+.02*(j%3),.09+.05*(j%3),.07)}
    if(k){tube(wad,bone,.04,.26,0,.055,.36);for(const d of [-.06,.06])ball(wad,bone,.04+d,.46,0,.085)}
    return {g,wad}})
  return {sides,get ready(){return made.length>0},clear(){for(const o of made){o.geometry.dispose();o.removeFromParent()}made=[]},
    // Разрез на высоте cut: каждый треугольник целиком достаётся верху (0) или низу (1), край выходит рваный.
    take(rig,home,cut){
      this.clear();home.updateWorldMatrix(true,false);rig.root.updateWorldMatrix(true,true);m.copy(home.matrixWorld).invert()
      const walk=o=>{
        if(!o.visible||rig.spare.includes(o))return
        if(copied(o)){
          const own=new T.Matrix4().multiplyMatrices(m,o.matrixWorld),geo=o.geometry.clone().applyMatrix4(own),P=geo.attributes.position,list=geo.index?.array??Uint32Array.from({length:P.count},(_,k)=>k),turn=own.determinant()<0,part=[[],[]]
          for(let k=0;k<list.length;k+=3){const a=list[k],b=list[k+1],c=list[k+2],low=(P.getY(a)+P.getY(b)+P.getY(c))/3<cut?1:0;turn?part[low].push(b,a,c):part[low].push(a,b,c)}
          part.forEach((idx,k)=>{if(!idx.length)return
            const g=new T.BufferGeometry();for(const n in geo.attributes)g.setAttribute(n,geo.attributes[n]);g.setIndex(idx)
            const twin=new T.Mesh(g,o.material);twin.position.y=-cut;twin.castShadow=!o.material.transparent;twin.renderOrder=o.renderOrder;twin.frustumCulled=false;sides[k].g.add(twin);made.push(twin)})
        }
        for(const c of o.children)walk(c)
      }
      walk(rig.root)
    }}
}
// Кружок трескается, как яйцо: трещины ползут по нему, потом скорлупа разлетается, и наружу лезет рак. Сам рак лежит в rak.js.
function egg(root){
  const all=group(root),flesh=new T.MeshStandardMaterial({color:0xf0bd98,roughness:.55,side:T.DoubleSide}),raw=new T.MeshStandardMaterial({color:0xb8101c,roughness:.2,side:T.BackSide}),geo=new T.SphereGeometry(1,48,32),rest=geo.attributes.position.array.slice(),ball0=mesh(all,geo,flesh,0,0,0)
  const cracks=texture((c,w,h)=>{c.clearRect(0,0,w,h);const go=(x,y,a,l,wide,k)=>{for(let j=0;j<l;j++){const u=x+Math.cos(a)*15,v=y+Math.sin(a)*15;c.strokeStyle=`rgba(150,8,16,${1-.85*(k+j/l*(1-k))})`;c.lineWidth=wide*(1-.6*j/l);c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();x=u;y=v;a+=rnd(-.75,.75);if(j%4===2&&k<.5)go(x,y,a+(j%8>3?1:-1),l*.5,wide*.6,k+j/l*(1-k))}};c.lineCap='round'
    for(const [x,y] of [[w*.2,h*.45],[w*.3,h*.55],[w*.72,h*.5]])for(let j=0;j<5;j++)go(x,y,j*1.26+rnd(-.3,.3),15,9,0)},1024,512)
  const web=mesh(all,geo,new T.MeshBasicMaterial({map:cracks,transparent:true,alphaTest:.99,depthWrite:false}),0,0,0);web.scale.setScalar(1.006)
  const N=14,bits=Array.from({length:N},(_,j)=>{const a=j%7/7*2*pi,top=j<7,g=group(all),piece=new T.SphereGeometry(1,8,8,a,2*pi/7,top?0:pi/2,pi/2);piece.computeBoundingBox();const mid=new T.Vector3(-Math.cos(a+pi/7)*.7,top?.6:-.6,Math.sin(a+pi/7)*.7);piece.translate(-mid.x,-mid.y,-mid.z);mesh(g,piece,flesh,0,0,0);const inner=mesh(g,piece,raw,0,0,0);inner.scale.setScalar(.985);return {g,mid,spin:rnd(-9,9),fast:rnd(2.2,3.6)}})
  const bumps=[[.75,.35,.55],[-.7,.5,.5],[.2,-.75,.6],[-.35,.1,.95],[.5,-.2,.85],[-.8,-.4,.3]].map(v=>new T.Vector3(...v).normalize())
  // push 0…1 — как сильно изнутри толкаются, crack 0…1 — сколько треснуло, gone — секунды после взрыва.
  return {all,set(t,push,crack,gone){
    const whole=gone<=0;ball0.visible=whole;web.visible=whole&&crack>0;web.material.alphaTest=Math.max(.02,1-crack*.98)
    if(whole){const P=geo.attributes.position;for(let k=0;k<P.count;k++){const x=rest[k*3],y=rest[k*3+1],z=rest[k*3+2];let r=1;if(push>.001)bumps.forEach((b,j)=>{const d=x*b.x+y*b.y+z*b.z;if(d>.6)r+=push*.34*Math.max(0,Math.sin(t*(15+j*2.3)+j*2))*smooth((d-.6)/.4)});P.setXYZ(k,x*r,y*r,z*r)}P.needsUpdate=true;geo.computeVertexNormals()}
    for(const {g,mid,spin,fast} of bits){g.visible=gone>0&&gone<.9;g.position.copy(mid).multiplyScalar(1+gone*fast*2);g.position.y-=5*gone*gone;g.rotation.set(spin*gone,spin*.7*gone,0);g.scale.setScalar(1-ramp(gone,.5,.9)+.001)}
  }}
}
function crab(root,world){
  const all=group(root),beast=crayfish(all),shellEgg=egg(all),split=halves(root),TEARS=[.62,1.0],OUT=1.42,THROW=2.08,GONE=THROW+.1,CUT=[0,1.38,2.36,4.35,5.2,6.05,6.95,8.4,9.35],BURST=3.3,LAND=5.42,GRAB=6.25,RIP=7.65,END=9.35,BITES=[10.0,10.4,10.8]
  const cloth=[0xa5a7ae,0x8c8f98,0x3f6fb5]
  const {blood,stains,spill,dry,flow:pour,used}=gore(all,320,90),pool=[0,1,2,3,4].map(()=>{const o=mesh(all,new T.CircleGeometry(1,40),stains.material,0,.014,0);o.rotation.x=-pi/2;return o})
  const lens=glass(all,[[BURST+.04,-.3,.12,.13],[BURST+.1,.31,-.08,.1],[GRAB+.06,.24,-.09,.15],[GRAB+.36,-.27,.08,.12],[RIP+.05,-.24,.09,.22],[RIP+.12,.26,-.05,.2],[RIP+.22,.05,.15,.13],[RIP+.36,-.1,-.15,.15],[RIP+.5,.3,.13,.12],[BITES[0]+.05,-.36,.13,.14],[BITES[1]+.05,.36,.1,.12]],[CUT[3],CUT[6],CUT[7],99])
  // Холодный занавес за спиной: красный рак и кровь на нём горят. В полёте по нему бегут полосы скорости.
  const veil=mesh(all,new T.PlaneGeometry(34,17),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture((c,w,h)=>{const g=c.createRadialGradient(w/2,h*.5,0,w/2,h*.5,w*.36);g.addColorStop(0,'#2f8fa6');g.addColorStop(.3,'#12485f');g.addColorStop(.65,'#071b2b');g.addColorStop(1,'#02060d');c.fillStyle=g;c.fillRect(0,0,w,h)},512,256)}),0,2,-2.9)
  const rush=Array.from({length:22},(_,j)=>{const o=mesh(all,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color:j%3?0x9fe6f5:0xffffff,transparent:true,opacity:.5,depthWrite:false}),0,0,0);o.castShadow=false;return o})
  const w=new T.Vector3(),q3=new T.Vector3(),hold=new T.Vector3(),FACE=new T.Vector3(0,2.5,.2),hers=new T.Vector3(4,2.4,.2),stump=[new T.Vector3(),new T.Vector3()];let far=4,took=false,torn1=0,landed=false,beats=0,owed=0,marks=[],look=null
  const pop=(t,at)=>t<at?0:1-Math.exp(-(t-at)*9)*Math.cos((t-at)*20),shot=t=>{let n=0;while(n<CUT.length-1&&t>=CUT[n+1])n++;return n}
  // Разрыв замедлен: четверть скорости сразу после рывка, потом время догоняет.
  const SLOW=.62,warp=t=>{const u=t-RIP-.09;return u<=0?t:RIP+.09+(u<SLOW?u*.25:SLOW*.25+(u-SLOW))}
  // SKY — где кружок трескается: ниже потолка кухни. Бойцов в этом плане прячем, чтобы рак никого не задел. BASE — где рак стоит: AHEAD отодвигает от него соперника, и тела не пересекаются.
  const SKY=[0,3.55,.9],BASE=[0,4.0,-1.62],BIG=1.22,AHEAD=.62,mix=(a,b,k)=>a.map((v,j)=>lerp(v,b[j],k))
  const wipe=()=>{split.clear();took=false;for(const o of marks){o.removeFromParent();o.geometry.dispose()}marks=[];if(look){dry();look=null}}
  return {root:all,wide:.7,stay:false,hide:wipe,update(c){
    const {t,me,foe,hip,fx,x,s,D,dt,calm}=c,n=shot(t),amp=calm?.3:1,u=warp(t);look=c
    if(t<.3){torn1=beats=0;landed=false;if(used())dry()}
    far=Math.max(D,3.9);foe.x=D-far;SKY[0]=far*.5
    // Она: спиной к камере, два рывка, поднимает кружок, замахивается с ноги и швыряет через себя. Потом стоит и смотрит, не моргнув.
    const back=ramp(t,.02,.32)*(1-ramp(t,1.72,1.88)),grab=ramp(t,.25,.45),yank=Math.max(...TEARS.map(a=>ramp(t,a-.05,a+.05)*(1-ramp(t,a+.13,a+.27)))),show=ramp(t,OUT,OUT+.16)*(1-ramp(t,1.74,1.86)),wind=ramp(t,1.74,1.94)*(1-ramp(t,THROW-.04,THROW+.12)),fling=ramp(t,THROW-.04,THROW+.12)*(1-ramp(t,THROW+.4,THROW+.75)),proud=ramp(t,3,3.4),cold=n>=7?1:0,kick=ramp(t,1.76,1.94)*(1-ramp(t,THROW-.08,THROW))
    let R=[.36,-.02,.46],L=[.42,0,-.34]
    R=mix(R,[.5,.5,.14],grab);L=mix(L,[.5,.5,-.14],grab);R=mix(R,[.1,.85,1.02],yank);L=mix(L,[.1,.85,-1.02],yank);L=mix(L,[.1,.05,-.62],ramp(t,1.4,1.6))
    R=mix(R,[.05,1.72,.5],show);R=mix(R,[-.72,1.42,.42],wind);L=mix(L,[.85,1.05,-.2],wind);R=mix(R,[1.12,1.12,.1],fling);L=mix(L,[-.4,.3,-.5],fling);R=mix(R,[.1,.05,.62],proud);L=mix(L,[.42,0,-.34],proud)
    foe.ry=1.45*back-.35*proud-.3*cold;foe.act={yaw:-.45*wind+.35*fling,look:0,nod:.02+.1*show-.1*wind+.1*fling-.04*cold+.1*cold*ramp(t,8.8,9.0),lean:.14*yank-.1*grab*back*(1-yank)*(1-show)+.24*wind-.34*fling,h:-.05*grab*back*(1-yank)*(1-show)-.08*fling,roll:.06*cold*ramp(t,8.75,9.0),R,L,yell:wind>.6||fling>.3,shut:n===7?t>8.52&&t<8.66?.1:.68:1,grasp:grab>.6&&t<1.3?'fist':null,
      hold:t>OUT-.12&&t<GONE?{R:{pose:'cup',palm:[-.5*wind+1.1*fling,1,.05]}}:t>=GONE&&t<THROW+.6?{R:{pose:'open',palm:[.7,-.6,.1]}}:null}
    if(kick>0)foe.act.rf=[lerp(.2,.75,kick),lerp(0,.62,kick),.2]
    while(torn1<2&&t>TEARS[torn1]){torn1++;for(const z of [-.5,.9])fx.debris(x+s*far,2+.2*torn1,z,16,cloth,[.24,.17,.02],1.4);fx.jolt(.45)}
    /* соперник: смотрит вверх, на него падает тень, его хватают, тянут и рвут */
    const fear=ramp(t,CUT[3]-.05,CUT[3]+.25),hurt=ramp(t,GRAB,GRAB+.06),pull=ramp(t,CUT[6]+.05,RIP);me.ry=-.75*ramp(t,CUT[3]-.02,CUT[3]);me.z=AHEAD*ramp(t,CUT[2],CUT[2]+.02);me.flat=-.3*pull*(1+.07*twitch(t,60)*amp)
    if(n===3)me.tint=[.02,.05,.1,.5*ramp(t,4.45,5.0)];else if(n>4)me.tint=[.7,.1,.1,.08]
    const up=[.15,1.15+.12*twitch(t,17),1.02],up2=[.15,1.15-.12*twitch(t,17),-1.02]
    me.act={...calmPose(),yaw:0,h:0,lean:.08*fear*(1-hurt),roll:.05*twitch(t,40)*(pull+.4*hurt)*amp,nod:lerp(.02,-.16,fear)+.2*hurt*(1-pull),look:0,yell:t>4.6,grasp:fear>.5?'open':'relax',R:mix([.36,-.02,.46],n===3||n===4?[.42,.5+.06*twitch(t,31)*amp,.95]:up,fear),L:mix([.42,0,-.34],n===3||n===4?[.42,.5-.06*twitch(t,29)*amp,-.95]:up2,fear)}
    if(took||n===2)me.scale=0;if(n===2)foe.scale=0
    if(!landed&&t>LAND){landed=true;fx.jolt(1);fx.puff(x,.2,30,1.8);fx.debris(x,.3,-.6,26,[0x6d727d,0x4a4e58,0x9aa0ad],[.22,.16,.14],1.5)}
    /* кружок: вертится, пухнет, изнутри толкаются, трескается */
    const rise=1-(1-clamp((t-GONE)/.55))**2,push=t<GONE?.25*ramp(t,OUT+.1,OUT+.25):ramp(t,2.45,2.9),born=t-BURST
    shellEgg.all.visible=t>OUT-.02&&t<BURST+1&&n<3;shellEgg.set(t,push*(calm?.5:1),ramp(t,2.62,BURST),born)
    if(t>=GONE){const shake=ramp(t,2.8,BURST)*.05*amp*Number(born<0);shellEgg.all.position.set(lerp(hold.x,SKY[0],rise**.75)+shake*twitch(t,71),lerp(hold.y,SKY[1],rise)+shake*twitch(t,83),lerp(hold.z,SKY[2],rise));const size=lerp(.34,1.12,ramp(t,GONE,2.75))*(1+.07*ramp(t,3.1,BURST));shellEgg.all.scale.set(size*(1+.2*(1-rise)),size*(1-.12*(1-rise)),size);shellEgg.all.rotation.set(0,-.6*(1-ramp(t,GONE,2.7)),(1-ramp(t,GONE,2.7))*7)}
    /* рак: вырывается из скорлупы в небе, глыбой падает за спину соперника */
    const flying=t<CUT[3],leap=clamp((t-5.2)/(LAND-5.2)),clap=t>LAND?.2*Math.exp(-(t-LAND)*7)*Math.cos((t-LAND)*24):0,rage=ramp(t,END,END+.35),heave=n===6?pull*(1-ramp(u,RIP,RIP+.1)):0,out=pop(t,BURST),grown=ramp(t,BURST+.1,BURST+.5)
    const bite=BITES.reduce((m,a)=>Math.max(m,Math.exp(-(((t-a)/.06)**2))),0),chew=t>BITES[2]?.5+.5*twitch(t,15):0,feed=ramp(t,END+.05,BITES[0]-.08),done=ramp(t,BITES[2]+.12,BITES[2]+.45),eaten=BITES.reduce((m,a)=>m+ramp(t,a,a+.1)/3,0)
    beast.root.visible=t>=BURST&&n!==3&&n!==7
    const size=flying?(.42+.5*out)*1:BIG;if(flying)beast.root.position.set(SKY[0],SKY[1]+.35*grown+.06*twitch(t,7),SKY[2]);else beast.root.position.set(BASE[0]+.05*heave*twitch(t,47)*amp,lerp(9,BASE[1],leap*leap)+.12*rage,BASE[2]);beast.root.scale.set(size*(1+clap*.4),size*(1-clap),size);beast.root.rotation.set(flying?-.12:0,flying?.35*(1-ramp(t,BURST,BURST+.5)):0,flying?.12*twitch(t,8)*amp:.02*twitch(t,3))
    const B=beast.root.position,snaps=[3.75,3.93,4.1,5.62,5.78],shutter=snaps.reduce((m,a)=>Math.max(m,Math.exp(-(((t-a)/.045)**2))),0),roar=flying?ramp(t,3.6,3.8):n===4?ramp(t,LAND+.1,LAND+.3):n===5?.55+.2*twitch(t,9):n===6?.5+.5*pull:0,reachIn=ramp(t,GRAB-.24,GRAB),torn=u>RIP?1-Math.exp(-(u-RIP)*7):0,wave=t>RIP+.8?twitch(t,5):0,cut=hip*(1+.3*pull)+.2
    const at=(o,X,Y,Z0)=>o.set((X-B.x)/size,(Y-B.y)/size,(Z0-B.z)/size)
    beast.pose({t,jaw:rage>0?Math.max(.12,(1-bite)*(1-eaten)*.95+.1*chew*eaten):roar,look:t<LAND?0:n===8?-.4:.5*twitch(t,3),nod:flying?-.1:.28+.12*heave*twitch(t,31)*amp-.1*rage+.12*bite,tilt:.06*twitch(t,2.3),curl:flying?.1+.12*twitch(t,8):.8,sway:flying?1:.2,fury:t>3.6?1:0,limbs:flying?Math.max(.01,pop(t,BURST+.08)):1,claws:flying?Math.max(.01,pop(t,BURST+.02)):1,
      foot(l){flying?l.foot.set(l.s*(1.45-.12*l.j+.1*twitch(t,21,l.j%2?1:-1)),-1.1-.32*l.j+.12*twitch(t+l.j,24),.15):at(l.foot,l.s*(1.75+.42*l.j),0,-1.9+.42*l.j*(l.j>2?.6:1));if(!flying&&heave)l.foot.y+=Math.max(0,.08*twitch(t+l.j*.8+l.s,26)*heave)},
      hand(a){const q=a.s,open=.62*(1-shutter)
        if(flying){a.at.set(q*(1.45+.1*twitch(t,9,q)),.95+.12*twitch(t,7,q),.55);return {dir:pi/2-q*.25,roll:q<0?pi:0,open,out:.5}}
        // Ждёт с поднятыми клешнями, потом обхватывает поперёк: один палец спереди, другой сзади. Одна клешня держит верх, другая низ.
        a.at.set(q*1.85,-.1+.1*twitch(t,6,q),1.0);const top=q<0,Y=top?cut+.52+.5*torn+.1*wave:cut-.55+.45*torn-.1*wave;let X=lerp(1.62,2.62,torn)+(top?.75*feed:0),go=q3;at(go,q*X,Y+.1*rage,AHEAD-.02);a.at.lerp(go,reachIn)
        let dir=lerp(pi/2-q*.6,top?0:pi,reachIn),roll=lerp(top?pi:0,pi/2,reachIn)
        if(!top&&feed>0){at(go,q*(1.72-.3*eaten+.7*done),B.y-1.55+.35*eaten-.8*done,.5-.2*eaten);a.at.lerp(go,feed);dir=lerp(dir,pi-.3-.25*eaten,feed)}
        return {dir,roll,open:lerp(open,.34-.1*hurt+(top?0:.3*eaten),reachIn),out:lerp(.45,.7,reachIn),lift:lerp(-.35,-.15,reachIn)}}})
    // Половинки висят в клешнях и болтаются. Потом нижнюю рак в три укуса заталкивает в пасть, срезом вперёд.
    split.sides.forEach(({g},k)=>{const q=k?1:-1;g.visible=took&&n!==7&&!(k&&eaten>.99);g.position.set(q*(torn+(k?0:.75*feed)),cut+(k?.45*torn-.1*wave:.5*torn+.1*wave)+.1*rage*size,.12*torn);g.rotation.set(0,0,(k?.3:.22)*torn+.1*wave*q);g.scale.setScalar(1)
      if(k&&feed>0){w.set(.05,B.y-.68+.3*eaten,-.05-.95*eaten);g.position.lerp(w,feed);g.rotation.set(lerp(0,.45+.55*eaten,feed),0,lerp(g.rotation.z,.12*twitch(t,13)*(1-eaten),feed));g.scale.setScalar(lerp(1,.86-.3*eaten,feed))}
      stump[k].copy(g.position);stump[k].z+=AHEAD})
    /* занавес, полосы, свет */
    veil.visible=n>1;veil.material.opacity=[0,0,.97,.95,.5,.92,.93,.96,.72][n]*(n===8?ramp(t,END,END+.1):1);veil.position.set(n===2?SKY[0]:n===7?far:0,n===2?SKY[1]+.3:2.6,-2.9);veil.scale.setScalar(n===2||n===3||n===7?.6:.85)
    rush.forEach((o,j)=>{const v=(t*(1.9+.23*(j%5))+j*.37)%1;o.visible=n===2&&!(calm&&j%2);const wide=1-ramp(t,3.2,3.35);o.material.opacity=.5*wide;o.position.set(SKY[0]+7-14*v,SKY[1]-2.6+j*.26,-1.6+.5*(j%4));o.scale.set(1.5+.5*(j%3),.018+.012*(j%3),1)})
    if(n>1){w.set(x+s*(n===2?SKY[0]-1.6:n===7?far-1:-1.6),n===2?SKY[1]+1:n===3?3.4:n===4?.7:3.6,n===2?3.4:2.2);fx.light(w,n===3||n===7?0xff3a30:0xffb08a,(n===3?.4+.2*twitch(t,9):.42)*(calm?.6:1))}
    /* кровь */
    const events=[BURST,GRAB,GRAB+.36,RIP,RIP+.05,...BITES],kicks=[.6,.8,.6,1,.8,.55,.55,.7];while(beats<events.length&&t>events[beats]){const b=beats++,eat=b>4;fx.jolt(kicks[b])
      const many=[46,34,26,120,70,46,46,60][b]*(calm?.5:1);for(let j=0;j<many;j++){const a=rnd(0,2*pi),v=b===3||b===4?rnd(1.5,7):eat?rnd(1,4.4):b?rnd(1,3.6):rnd(2,6);w.set(0,hip*1.1+.2,AHEAD+.15);if(!b)w.set(SKY[0],SKY[1],SKY[2]+.5);else if(eat)w.set(rnd(-.6,.6),B.y-.35,-.35);else if(b<3)w.set(j%2?.42:-.42,cut+(j%2?-.4:.35),AHEAD+.3);spill(w,Math.cos(a)*v,Math.sin(a)*v*.7+1.6,eat?rnd(.6,3.4):rnd(-.6,2.6),b===3||b===4?.03+.13*Math.random()**2.5:rnd(.03,.08))}
      if(b===3){fx.puff(x,hip+.3,14,1.3,0xd4061c);fx.debris(x,hip+.3,.7,10,[0xfff3dc,0xd4061c],[.12,.09,.09],1)}if(eat)fx.debris(x,B.y-.4,.2,5,[0xfff3dc,0xd4061c],[.1,.08,.08],1)}
    if(dt>0){
      const heavy=calm?.4:1
      if(t>GRAB&&t<RIP){owed+=dt*heavy*(60+170*pull);const beat=.6+.4*Math.sin(t*21);while(owed>1){owed--;const q=Math.random()<.5?-1:1;w.set(q*.4,cut+rnd(-.35,.3)*(1-pull),AHEAD+.28);spill(w,q*rnd(.6,2.6)*beat,rnd(.2,2.2)*beat,rnd(.2,2),rnd(.022,.06))}}
      if(took&&n!==7){owed+=dt*heavy*(t<CUT[7]?320:300*(.35+.65*Math.exp(-(t-END)*.4)));const beat=.65+.35*Math.sin(u*15);while(owed>1){owed--;const k=Math.random()<.5?0:1;if(k&&feed>.6){w.set(rnd(-.85,.85),B.y-.75,rnd(-.5,-.1));spill(w,rnd(-.4,.4),rnd(-1.2,.1),rnd(.1,.8),rnd(.03,.08));continue}w.copy(stump[k]);w.x+=rnd(-.28,.28);w.z+=rnd(-.1,.25);k?spill(w,rnd(-.9,.9),rnd(1.6,4.6)*beat,rnd(-.3,1.1),rnd(.03,.08)):spill(w,rnd(-.5,.5),rnd(-1.5,.2),rnd(-.2,.8),rnd(.03,.085))}}
      // Волна крови долетает до неё.
      if(n===7&&t<CUT[7]+.45){owed+=dt*heavy*240*(1-ramp(t,CUT[7]+.05,CUT[7]+.45));while(owed>1){owed--;spill(w.set(hers.x-1.15,hers.y+rnd(-.5,.7),rnd(-.1,.9)),rnd(3.4,6.5),rnd(.2,1.9),rnd(-.6,.5),rnd(.025,.075))}}
      pour(dt*(t>RIP+.09&&t<RIP+.09+SLOW?.25:1))
    }
    const wet=ramp(t,GRAB+.4,RIP),big=ramp(t,RIP+.3,END+1.6);pool.forEach((o,j)=>{const z=(j?.42+.12*j:1)*(.4*wet+1.05*big)+.001;o.visible=t>GRAB+.4;o.position.set([0,-1.25,1.2,.5,-.55][j]*(.4+.6*big),.012+j*.001,.55+[0,.35,.25,.75,.8][j]*(.4+.6*big));o.scale.set(z*1.3,z*.75,1)})
  },after({t,rig,own,local,hip,me,s}){
    if(t<GONE){const k=ramp(t,OUT-.02,OUT+.12);own.grips.R.at(q3);local(hold.copy(q3).addScaledVector(own.grips.R.axis(w),.34*k));hold.x-=.5*ramp(t,THROW-.02,GONE);shellEgg.all.position.copy(hold);shellEgg.all.scale.setScalar(.34*k+.001);shellEgg.all.rotation.set(0,-.6,.12*twitch(t,9)*k+7)}
    if(!took&&t>=RIP-.02){took=true;split.take(rig,root,hip*(1-.94*me.flat)+.2)}
    if(!took&&me.scale!==0&&rig.head)local(rig.head.getWorldPosition(FACE))
    if(!marks.length){let face=null;own.root.traverse(o=>{if(o.userData.face)face=o});if(face)[[.2,-.12,.075],[.26,-.06,.055],[.15,-.17,.05],[.27,-.17,.045],[.21,-.23,.03],[.17,-.3,.022],[.1,.3,.06],[.16,.27,.045],[.05,.33,.035],[.12,.22,.022],[-.02,.2,.018],[-.12,-.34,.026],[.02,-.42,.032],[-.24,-.12,.02],[-.2,.24,.024],[.31,.1,.03]].forEach(([a,b,r],j)=>{const o=ball(face,blood,...face.userData.face(a,b,.002),r,r*1.3,.012);o.rotation.y=a*1.7;o.userData.at=CUT[7]+.17+j*.03;marks.push(o)})}
    for(const o of marks)o.visible=t>o.userData.at
    if(marks[0])local(hers.setFromMatrixPosition(marks[0].parent.matrixWorld))
    if(look)lens(t,s,this.cam(t,look))
  },cam(t,{s,hip}){
    const n=shot(t),u=ramp(t,CUT[n],CUT[n+1]??11.6),sky=ramp(t,BURST-.05,BURST+.4),to=[
      ()=>[far-1.1,1.3,lerp(7.4,6.5,u),far-.2,1.95,0],
      ()=>[far-1.7,.9,lerp(6.4,5.6,u),far-.45,2.5,1],
      ()=>[SKY[0]-.4,SKY[1]-lerp(.5,1.6,sky),lerp(lerp(6.4,5.2,ramp(t,2.4,3.25)),lerp(10.6,9.4,ramp(t,3.5,4.2)),sky),SKY[0],SKY[1]+.1*sky,2,.4],
      ()=>[FACE.x+.25,FACE.y-.35,lerp(4.1,3.2,u),FACE.x,FACE.y+.02,3,.7],
      ()=>[1.2,.45,lerp(11.4,10.6,u),.3,lerp(3.3,3.05,u),4],
      ()=>[.7,hip+.7,lerp(8.4,7.5,u),.05,hip+1.65,5],
      ()=>t<RIP?[-.6,1.4,lerp(9.8,8.6,ramp(t,CUT[6],RIP)),0,3.05,6]:[-.6+.5*ramp(t,RIP,CUT[7]),1.4,lerp(8.6,10.6,ramp(t,RIP,RIP+.35)),0,3.1,6],
      ()=>[hers.x-.75,hers.y-.1,lerp(3.7,3.0,u),hers.x-.03,hers.y-.02,7,.2],
      ()=>{const near=ramp(t,END+.1,BITES[0])*(1-ramp(t,BITES[2]+.15,BITES[2]+.6));return [lerp(-.5,.1,u),lerp(1.3,2.2,near),lerp(11.8,8.4,near),lerp(.4,-.35,near),lerp(3.1,3.7,near),0]}
    ][n]();to[5]=[0,1,2,3,1,2,3,1,2][n];return to // план меняется склейкой
  }}
}

/* ---------- Вовико победил: «Живой концерт» ---------- */
// Просьба Вовы от 28 декабря: Вовико ведёт себя как герой «Маски». Вихрем исчезает, вырастает за спиной соперника, надевает ему наушники, вихрем же возвращается, достаёт из-за пазухи целую стойку с микрофоном и поёт.
// Трек Вовы, pesnya.mp3, играет всю сцену. SONG — когда он начинается: первые 1,8 с тихие, под них диктор говорит «Фаталити!», потом бьёт первый удар. Тот же SONG стоит в cues.js.
// SUNG — громкость голоса по 80 мс, от 0 до 9: по ней Вовико открывает рот. BEATS — сильные удары от начала трека, на них держится весь монтаж. BEAT140 — доля. Поменяли трек — снимите всё заново.
const SONG=.25,SUNG='04440055400045400554039885200000097862356861863007753498770278830877300001009866000087887110587849874006853078863774803975600003338760168534974614987446873055400798320455008850027541098630488504788400008688722200',BEATS=[1.79,3.06,3.49,3.93,8.0,8.64,10.79,11.43,12.07,14.86,15.5],BEAT140=60/140,POOFED=BEATS[0]+SONG
// Ретромикрофон с фото: хромированные рёбра, под ними чёрный поролон. Ноль — середина головы.
function microphone(root){
  const g=group(root),head=group(g),chrome=paint(0xd5dae4,.2,.85),foam=paint(0x15161b,.95,0),W=.5,H=.62,Z=.44
  box(head,foam,0,0,0,W-.05,H+.1,Z-.05,.16)
  for(let k=0;k<7;k++)box(head,chrome,0,-H/2+.045+k*(H-.09)/6,0,W,.042,Z,.018)
  for(const z of [-1,1])box(head,chrome,0,0,z*(Z/2-.004),.065,H,.03,.012)
  for(const x of [-1,1])box(head,chrome,x*(W/2-.03),0,0,.075,H,Z-.2,.02)
  // Купол сверху и чаша снизу: чёрная середина и дуги рёбер.
  for(const q of [1,-1]){
    const cap=group(head,0,q*H/2,0);cap.scale.y=q;ball(cap,foam,0,0,0,W/2-.02,.2,Z/2-.02)
    for(let k=-3;k<=3;k++){const u=k/3.6,r=Math.sqrt(1-u*u),arc=mesh(cap,new T.TorusGeometry(1,.075,8,24,pi),chrome,u*W/2,0,0);arc.rotation.y=pi/2;arc.scale.set(r*Z/2,r*.225,.3)}
    const rim=hoop(cap,chrome,0,0,0,1,.07);rim.rotation.x=pi/2;rim.scale.set(W/2,Z/2,.3)
  }
  // Шарнир, стойка и тяжёлое основание.
  box(g,chrome,0,-.58,0,.2,.2,.18,.04);const bolt=tube(g,chrome,0,-.64,0,.085,.34,.085);bolt.rotation.z=pi/2;box(g,foam,0,-.8,0,.17,.22,.19,.03)
  return {g,head,chrome,foam}
}
// Вихрь, как в мультике: полосы шубы, спортивного костюма и чуть-чуть «Маски» — жёлтая и зелёная.
function twister(root){
  const all=group(root),streak=texture((c,w,h)=>{c.clearRect(0,0,w,h);for(let j=0;j<46;j++){const y=rnd(0,h),x=rnd(0,w),l=rnd(.25,.8)*w;c.fillStyle=`rgba(255,255,255,${rnd(.5,1)})`;for(const q of [0,-w])c.fillRect(x+q,y,l,rnd(3,13))}},512,128);streak.wrapS=T.RepeatWrapping
  // Смерч раскрашен по одежде Вовико снизу вверх: светлые кроссовки, чёрные штаны с белыми лампасами, серая шуба с красной подкладкой, чёрная кепка в меху.
  const WEAR=[0xf4f0e6,0xe2ddd2,0x1d1c24,0x2b2a35,0x1d1c24,0x60626a,0x7f8189,0x52535a,0x8c8f98,0x60626a,0x7f8189,0x1b1b20,0x6a6c75],TRIM=[0xcacccd,0x2b2a35,0xfffcf4,0x2b2a35,0xfffcf4,0x969aa2,0xd2304c,0x969aa2,0x40424a,0xd2304c,0x969aa2,0x35333b,0x969aa2],N=13,bands=Array.from({length:N},(_,j)=>{const u=j/N,r=v=>.22+.95*v**1.25,g=group(all,0,.05+u*3.3,0),geo=new T.CylinderGeometry(r(u+1.6/N),r(u),3.3/N*1.7,36,1,true),body=mesh(g,geo,new T.MeshStandardMaterial({color:WEAR[j],roughness:.6,transparent:true,opacity:.9,side:T.DoubleSide,map:streak,alphaTest:.08}),0,0,0);const edge=mesh(g,new T.TorusGeometry(r(u+.8/N)*1.04,.045,8,40,pi*1.35),paint(TRIM[j],.7,.02),0,0,0);edge.rotation.x=pi/2;return {g,body,edge,j}})
  // k 0…1 — насколько раскрутился, x, z — где стоит, lean — куда гнётся.
  return {all,set(t,k,x,z,lean=0,calm=false){all.visible=k>.02;if(!all.visible)return;all.position.set(x,0,z);all.scale.set(.35+.65*k,k,.35+.65*k);for(const {g,body,edge,j} of bands){const a=t*(calm?12:27)-j*.55;g.position.x=.1*Math.sin(t*11-j*.7)*(j/N)*2+lean*(j/N)**1.5;g.position.z=.08*Math.cos(t*9-j*.6);body.rotation.y=-a;edge.rotation.z=a*1.2+j;g.rotation.z=.1*Math.sin(t*13+j)}}}
}
// Большие наушники по мерке головы вместе с причёской, кепкой или капюшоном.
function headset(root){
  const g=group(root),rubber=paint(0x17151f,.5,.1),gold=paint(0xffc91f,.28,.15),neon=new T.MeshBasicMaterial({color:0xff3a5c}),cups=[-1,1].map(q=>{const o=group(g);o.rotation.z=-q*pi/2;tube(o,rubber,0,-.05,0,.36,.15,.33,32);tube(o,gold,0,.1,0,.29,.18,.34,32);const ring=hoop(o,neon,0,.2,0,.2,.035);ring.rotation.x=pi/2;const cone=ball(o,rubber,0,.19,0,.14,.05,.14);return {o,q,cone}}),bow=mesh(g,new T.BufferGeometry(),gold);let W=.62,H=.8
  const v=new T.Vector3(),w=new T.Vector3(),ray=new T.Raycaster()
  return {g,cups,neon,get W(){return W},get H(){return H},fit(h){
    h.updateWorldMatrix(true,true);const seen=o=>{for(let p=o;p&&p!==h;p=p.parent)if(!p.visible)return false;return true},meet=(a,b)=>{const p=h.localToWorld(v.set(...a)).clone(),d=h.localToWorld(w.set(...b)).sub(p).normalize();ray.set(p,d);return ray.intersectObjects(h.children,true).find(c=>c.object.isMesh&&!c.object.material.transparent&&seen(c.object))}
    const side=[-1,1].map(q=>meet([q*4,-.02,0],[0,-.02,0])).filter(Boolean).map(c=>Math.abs(h.worldToLocal(c.point).x)),top=meet([0,5,-.02],[0,0,-.02]);W=clamp(Math.max(...side,.5))<1?Math.max(...side,.5):1.02;H=top?Math.min(1.2,Math.max(.55,h.worldToLocal(top.point).y)):.75
    h.add(g);g.position.set(0,0,0);g.rotation.set(0,0,0);g.scale.setScalar(1);bow.geometry.dispose();bow.geometry=new T.TubeGeometry(new T.CatmullRomCurve3([[-W-.13,.12],[-W-.13,H*.5],[-W*.72,H+.02],[0,H+.16],[W*.72,H+.02],[W+.13,H*.5],[W+.13,.12]].map(([a,b])=>new T.Vector3(a,b,-.02))),40,.085,10)},
    pose(open,thump){for(const {o,q,cone} of cups){o.position.set(q*(W+.07+open),0,0);cone.scale.y=.05+.09*thump}}}
}
function concert(root){
  const all=group(root),whirl=twister(all),phones=headset(all),stand=group(all),mic=microphone(stand),TALL=1.86,HOLD=1.02,MX=.66,MZ=.62,HIT=BEATS.map(b=>b+SONG),[POOF,SLAP,LEAVE,HOME,,,,,,FALL,END]=HIT
  mic.g.position.set(0,TALL,0);tube(stand,mic.chrome,0,(TALL-.85)/2,0,.05,TALL-.85,.05);tube(stand,mic.foam,0,.05,0,.46,.1,.5,36);tube(stand,mic.chrome,0,.13,0,.12,.1,.2,24)
  const PULL=4.6,PLANT=5.47,TURN=1.5,SHOW=2.7,POPS=[POOF,SHOW,LEAVE,HOME],waves=[volna(all,{colors:[0xffe27a,0xff5fa8,0x3fd0ff]}),volna(all,{colors:[0xff3a5c,0xffd21f,0x35d06a]})],blast=volna(all,{kind:'rings',colors:[0xffd21f,0xff3a5c,0xffffff]})
  const notes=Array.from({length:7},(_,k)=>{const g=group(all),m=paint([0xffd21f,0x3fd0ff,0xff5fa8,0x35d06a][k%4],.35,.05);const bean=(x,y)=>{const o=ball(g,m,x,y,0,.15,.11,.08);o.rotation.z=.4;box(g,m,x+.12,y+.27,0,.045,.56,.05)};bean(0,0);if(k%2){bean(.38,.06);const bar=box(g,m,.31,.57,0,.42,.1,.05);bar.rotation.z=.15}return g})
  const {stains,spill,dry,flow,used}=gore(all,300,90),pool=[0,1,2].map(()=>{const o=mesh(all,new T.CircleGeometry(1,40),stains.material,0,.014,0);o.rotation.x=-pi/2;return o})
  const v=new T.Vector3(),w=new T.Vector3(),hand=new T.Vector3(),HEAD=new T.Vector3(0,2.6,0),EAR=[new T.Vector3(),new T.Vector3()],pole1=latch();let rig=null,base=1,sized=false,far=3.7,count=0,puffs=0,planted=false,landed=false,owed=0
  const shake=(t,k=7)=>HIT.reduce((n,a)=>t>=a?Math.max(n,Math.exp(-(t-a)*k)):n,0),voice=t=>Number(SUNG[Math.floor((t-SONG)/.08)]??0)/9,pop=(t,a)=>t<a?0:1-Math.exp(-(t-a)*11)*Math.cos((t-a)*17)
  const drop=()=>{if(rig){rig.head.scale.setScalar(base);for(const e of rig.head.userData.eyes??[])e.scale.setScalar(1);rig=null}all.add(phones.g);phones.g.visible=false;sized=false;if(used())dry()}
  // Где он: дома, нигде, за спиной, в пути, снова дома. Крутится перед каждым исчезновением и после каждого появления.
  // Всё быстро, так попросил Вова: пол-оборота, и он уже превращается в вихрь, к концу оборота его нет. Появляется так же: выкрутился из частиц и стоит.
  const spinOf=t=>Math.max(ramp(t,TURN+.2,POOF-.08)*(1-ramp(t,POOF-.02,POOF+.06)),ramp(t,SHOW-.02,SHOW+.04)*(1-ramp(t,SHOW+.1,SHOW+.26)),ramp(t,LEAVE-.18,LEAVE-.06)*(1-ramp(t,LEAVE-.01,LEAVE+.07)),ramp(t,HOME-.02,HOME+.04)*(1-ramp(t,HOME+.1,HOME+.26)))
  const whirlTurn=t=>2*pi*(clamp((t-TURN)/(POOF-TURN))**1.6+1-(1-clamp((t-SHOW)/.34))**2+clamp((t-LEAVE+.24)/.24)**1.5+1-(1-clamp((t-HOME)/.34))**2)
  return {root:all,wide:.6,hide:drop,update({t,me,foe,hip,fx,x,s,D,dt,calm}){
    if(t<.3){count=puffs=0;planted=landed=false;owed=0;if(used())dry();for(const o of [...waves,blast])o.hide()}
    const amp=calm?.4:1,hit=shake(t),sing=t>PLANT?voice(t):0,beat=(t-HIT[0])/BEAT140,k=Math.floor(beat),f=beat-k,kick=Math.exp(-f*4),odd=k%2?1:-1,mine=statures.voviko,worn=t>=SLAP;far=Math.max(D,3.7)
    /* Вовико */
    const spin=spinOf(t),behind=t>POOF+.2&&t<LEAVE+.1,X=behind?.02:far,Z=behind?-1.0:0,out=t>PLANT-.1?1:0
    foe.x=D-X;foe.z=Z;foe.y=behind?Math.max(.3,hip-mine+.75)+.2:0;foe.scale=t<POOF?1-ramp(t,POOF-.14,POOF-.02):t<SHOW+.04?0:behind?ramp(t,SHOW+.04,SHOW+.12)*(1-ramp(t,LEAVE-.1,LEAVE-.01)):ramp(t,HOME+.02,HOME+.1);if(foe.scale<.02)foe.scale=0
    whirl.set(t,spin,X,Z,0,calm)
    if(dt&&spin>.4)for(let j=0;j<(calm?1:3);j++){const a=rnd(0,2*pi);fx.dust.spawn(x+s*(X+Math.cos(a)*.9),rnd(.1,.9),Z+Math.sin(a)*.6,s*-Math.sin(a)*5,rnd(.5,3),Math.cos(a)*2,[0xffffff,0xffd21f,0xb9b2c4][j%3],rnd(.06,.16),rnd(.3,.6),{drag:.8,alpha:.85})}
    const turn=calm?0:whirlTurn(t),face=t<.7?.35:.75,wind=ramp(t,.9,1.4)*(1-ramp(t,POOF-.12,POOF))
    if(behind){
      const put=1-ramp(t,SLAP-.13,SLAP),after=ramp(t,SLAP+.08,SLAP+.25),up=HEAD.y-mine-foe.y;foe.ry=-pi/2-turn
      foe.act={yaw:0,h:.03*twitch(t,9),lean:-.12-.1*(1-put)*(1-after),roll:.1*Math.sin(t*5)*put,nod:.1-.12*put,look:.5,R:[1.0-.75*put-.3*after,up+1.9*put+.35*after,phones.W+.22+.6*after],L:[1.0-.75*put-.3*after,up+1.9*put+.35*after,-phones.W-.22-.6*after],grasp:'open',shut:t>SLAP+.1?.5:1,yell:t>SLAP}
    }else{
      const reach=ramp(t,PULL-.2,PULL)*(1-ramp(t,PULL+.12,PULL+.5)),lift=ramp(t,PULL+.12,PULL+.5)*(1-ramp(t,PLANT-.2,PLANT)),on=ramp(t,PLANT-.05,PLANT+.1)*(1-ramp(t,END+.1,END+.4)),elvis=ramp(t,12.75,13.0)*(1-ramp(t,FALL-.1,FALL+.1)),rock=Math.max(hit,ramp(t,9.4,9.6)*(1-ramp(t,10.7,10.9))*(.5+.5*Math.sin(beat*pi))),fin=ramp(t,END+.05,END+.25),ta=ramp(t,HOME,HOME+.12)*(1-ramp(t,PULL-.3,PULL-.15))
      // Стойка: достаёт из-за пазухи, ставит, потом наклоняет в такт и под конец валит на себя, как рок-звезда.
      const mx=far-MX,mz=MZ,tip=(-.05*Math.sin(beat*pi)*amp-.12*elvis)*out;stand.userData.tip=tip
      const {gap}=pole1,px=mx-Math.sin(tip)*HOLD+gap.x-far,pz=mz+gap.z,py=HOLD*Math.cos(tip)-1.19+gap.y,cf=face,post=[-px*Math.cos(cf)+pz*Math.sin(cf),py,px*Math.sin(cf)+pz*Math.cos(cf)];if(on<.02)pole1.free()
      let R=[.36,-.02,.46],L=[.42,0,-.34];const mix=(a,b,q)=>a.map((q0,j)=>lerp(q0,b[j],q))
      R=mix(R,[.75,1.05,.7],wind);L=mix(L,[-.55,.75,-.7],wind);R=mix(R,[.35,1.25,1.05],ta);L=mix(L,[.35,1.25,-1.05],ta)
      R=mix(R,[.34,.42,-.02],reach);R=mix(R,[1.2,.55,.15],lift);R=mix(R,mix([.74,.34,.3],[.15,1.6,1.0],rock),on);L=mix(L,post,on);R=mix(R,[.2,1.95,.55],fin)
      foe.ry=-face-turn;foe.act={yaw:t<1.4?-.5*wind:0,h:(-.12*kick*amp*on)-.16*wind+.05*sing,lean:-.2*on-.05*sing*on+.06*hit*on-.08*elvis+.2*lift-.1*fin,roll:.05*odd*(1-kick)*on*amp+.08*wind,look:0,nod:.03-.1*on-.05*sing*on+.08*reach-.1*ta,yell:on>.3?sing>.35||fin>.5:ta>.4||lift>.3,shut:sing>.6?.4:t>PULL-.4&&t<PULL+.1?.7:1,
        R,L,grasp:ta>.4||fin>.4?'open':on>.5?'fist':null,hold:lift>.1||reach>.8?{R:{r:.052,up:[0,1,0]}}:on>.4?{L:{r:.052,up:[-Math.sin(tip)*-1,Math.cos(tip),0]}}:null}
      if(on>.5&&f<.5&&!fin)foe.act[k%2?'rf':'lf']=[.1,.16*Math.sin(f*2*pi)*amp,k%2?.3:-.3]
      if(ta>.3){foe.act.rf=[.12,0,.5];foe.act.lf=[.12,0,-.5]}
    }
    /* соперник: озирается, получает наушники, дёргается на каждый удар */
    const lost=ramp(t,POOF,POOF+.1)*(1-ramp(t,SLAP-.05,SLAP)),after=worn?1:0,ache=ramp(t,8.1,8.3),hurt=ramp(t,HIT[4],HIT[8]),q=clamp((t-FALL-.12)/.42)**2,jerk=hit*after*(1-q)*amp,tug=(.35+.65*hurt)*kick*ache*(1-q)*amp
    me.ry=lerp(lerp(0,-1.15,ramp(t,2.0,2.1)),-1.05,after)+.15*q;me.x=-.25*jerk*ache-.7*q;me.rz=1.5*q;me.y=-(hip-.42)*q+(t>FALL?1.1*Math.sin(pi*clamp((t-FALL)/.54))*(1-q*.3):0)*(t<FALL+.54?1:0);me.z=.2*q;me.tint=[.95,.12,.12,.42*hurt*(1-.5*q)]
    const W=phones.W,z=W*.82+.12+.2*tug,hy=1.32+.12*hurt,arms=g=>ache>0&&t<FALL+.1?mix2([.36,.1,g*.6],[-.04,hy+.12*tug,g*z],ache):q>0?[.25,.1,g*.8]:worn?[.45,.75+.1*twitch(t,12,g),g*.85]:[.42,.1+.25*lost,g*.6]
    me.act={yaw:lost*.35*Math.sin((t-POOF)*7),h:-.1*jerk-.25*hurt*(1-q)*(.6+.4*kick)-.34*lost,lean:.1*jerk-.12*hurt*(1-q),roll:(.16*tug*odd+.06*hurt*twitch(t,41)*amp)*(1-q),nod:.14*tug-.05*ache+.2*jerk*Number(!ache),look:lost*Math.sin((t-POOF)*7),R:arms(1),L:arms(-1),grasp:ache>.5&&!q?'claw':'open',yell:t>SLAP&&(t<SLAP+.5||t>HIT[4])&&t<END+.6,shut:t>SLAP&&t<SLAP+.14?.1:1}
    if(q>0){me.act.rf=[.14,0,.3];me.act.lf=[.14,0,-.3]}
    while(puffs<POPS.length&&t>POPS[puffs]){const j=puffs++,at=j===1||j===2?0:far,zz=j===1||j===2?-1:0;for(let k=0;k<(calm?14:52);k++){const a=k*2.4,q=rnd(1.2,4.6);fx.dust.spawn(x+s*(at+Math.cos(a)*.45),rnd(.3,2.9),zz+Math.sin(a)*.4,s*(Math.cos(a)*q-Math.sin(a)*2),rnd(-.4,3),Math.sin(a)*q*.6+Math.cos(a)*2,[0x60626a,0xd2304c,0x969aa2,0x2b2a35,0xfffcf4,0x7f8189][k%6],rnd(.06,.2),rnd(.4,.85),{drag:.9,alpha:.95,fall:3})}}
    /* удары трека */
    while(count<HIT.length&&t>HIT[count]){const j=count++;fx.jolt([.8,.9,.5,.6,.7,.7,.8,.9,1,1.2,.8][j]*(calm?.5:1))
      if(j===0||j===2){const at=j?0:far,zz=j?-1:0;fx.puff(x+s*at,1.2,34,1.7,j?0xffd21f:0xe9e4f2);fx.puff(x+s*at,.3,20,1.3);fx.ring?.(w.set(x+s*at,1.7,zz+.2),2.2,0xd2d3da,.45,false)}
      if(j===1){for(const p of EAR)fx.spray(w.set(x+s*p.x,p.y,p.z),s*Math.sign(p.x),calm?3:9,0xffd21f,.5)}
      if(j===3)fx.puff(x+s*far,.25,22,1.4)
      if(j>3&&j<10)for(const [n,p] of EAR.entries()){const g=n?1:-1;for(let i=0;i<[0,0,0,0,14,16,20,26,34,60][j]*(calm?.4:1);i++)spill(p,g*rnd(.8,j>8?5:3.4),rnd(.2,j>8?4:2.6),rnd(-.4,1.6),rnd(.03,j>7?.1:.075))}}
    if(!planted&&t>PLANT){planted=true;fx.jolt(.55);fx.puff(x+s*(far-MX),.12,16,.9)}
    if(!landed&&t>FALL+.54){landed=true;fx.puff(x-s*1.8,.2,22,1.4);fx.jolt(.8)}
    if(dt>0){if(t>HIT[4]&&t<END+1.2){owed+=dt*(calm?20:30+90*hurt);while(owed>1){owed--;const n=Math.random()<.5?0:1,g=n?1:-1;spill(EAR[n],q?rnd(-.6,.6):g*rnd(.05,.7),rnd(-.4,.9)*(.4+kick),rnd(.05,.6),rnd(.025,.055))}}flow(dt)}
    const wet=ramp(t,HIT[5],HIT[8]),flood=ramp(t,FALL+.5,FALL+1.7);pool.forEach((o,j)=>{const r=(j?.34*wet:.95*flood)+.001;o.visible=t>HIT[5];o.position.set(j?[0,-.8,.7][j]:-(hip+1.6),.012+j*.001,j?.55:.6);o.scale.set(r*1.3,r*.8,1)})
    // Ноты летят из микрофона, а на ударах вокруг наушников расходятся круги.
    notes.forEach((o,j)=>{const n=(t-PLANT)*.8+j/notes.length,u=n-Math.floor(n),born=t-u/.8;o.visible=born>=PLANT&&born<FALL;o.position.set(lerp(far-MX-.35,.1,u),lerp(TALL,HEAD.y,u)+.8*Math.sin(u*pi)+.12*twitch(t,9,j%2?1:-1),lerp(MZ,.5,u));o.scale.setScalar(Math.min(1,u*6,(1-u)*6)+.001);o.scale.x*=s;o.rotation.z=.25*twitch(t,7,j%2?1:-1)})
    stand.visible=t>PULL&&t<99
  },after({t,s,rig:own0,own,local,hands}){
    rig=own0;const h=rig.head,hit=shake(t),kick=Math.exp(-(((t-HIT[0])/BEAT140)%1)*4)
    if(!sized&&t<2.9){sized=true;base=h.scale.x;phones.fit(h)}
    const swell=t<SLAP?0:.07*ramp(t,HIT[4],HIT[5])+.1*ramp(t,HIT[6],HIT[7])+.14*ramp(t,HIT[7],HIT[8])-.2*ramp(t,FALL,FALL+.3),bump=t>HIT[4]?.12*hit:0
    h.scale.set(base*(1+swell+bump*1.2),base*(1+swell-bump*.6),base*(1+swell+bump*.4));for(const e of h.userData.eyes??[]){const k=t>SLAP?1+.45*hit+.9*swell:1+.18*ramp(t,POOF,POOF+.1);e.scale.setScalar(k)}
    phones.g.visible=t>3.22;{const up=1-ramp(t,SLAP-.13,SLAP);phones.g.position.set(0,2.2*up,1.6*up*(1-up)-.3*up)}phones.pose(t<SLAP?.16:.05*hit,t>SLAP?Math.max(hit,.5*kick):0);phones.neon.color.set([0xff3a5c,0xffd21f,0x35ff7a,0x3fd0ff][Math.max(0,Math.floor((t-HIT[0])/BEAT140))%4])
    local(h.getWorldPosition(HEAD));phones.cups.forEach(({o},n)=>local(o.getWorldPosition(EAR[n])))
    // Стойка лезет из-за пазухи: сначала с палец, потом в полный рост, потом бьёт в пол.
    const grow=ramp(t,PULL+.02,PULL+.55),down=ramp(t,PLANT-.2,PLANT),mx=far-MX,tip=stand.userData.tip??0
    if(t<PLANT){local(own.grips.R.at(hand));const k=.12+.88*grow,a=lerp(1.5,-.3,grow)*(1-down);stand.scale.setScalar(k);stand.rotation.set(0,0,a);v.set(-Math.sin(a)*HOLD*k,Math.cos(a)*HOLD*k,0);stand.position.set(lerp(hand.x-v.x,mx,down),lerp(hand.y-v.y,0,down),lerp(hand.z,MZ,down))}
    else{stand.scale.setScalar(1);stand.position.set(mx,0,MZ);stand.rotation.set(0,0,tip)
      if(t<END+.1)pole1.on(own.grips.L,mx-Math.sin(tip)*HOLD,HOLD*Math.cos(tip),MZ,local);mic.g.rotation.set(.12,-.35,0)}
    // Звук: из микрофона лентой в голову, на сильных ударах круги от наушников.
    const sing=voice(t),on=ramp(t,PLANT,PLANT+.2)*(1-ramp(t,END+.3,END+.9)),mic0=[mx-Math.sin(tip)*TALL-.24,TALL*Math.cos(tip),MZ-.3]
    if(on<.02)for(const o of waves)o.hide();else{waves[0].show({t,within:all,from:mic0,to:[HEAD.x+.5,HEAD.y,-.3],width:1.0,travel:.2,beat:Math.max(hit,.8*sing),power:on*(.55+.45*Math.max(hit,sing)),push:.7});waves[1].show({t,within:all,from:[HEAD.x-.6,HEAD.y,-.45],to:[HEAD.x-4.6,HEAD.y+.5,-.8],width:1.2,travel:.2,beat:Math.max(hit,.6*sing),power:on*(.4+.6*hit),push:0})}
    const last=HIT.filter(a=>a<=t&&a>=SLAP-.01&&a!==LEAVE&&a!==HOME).pop();if(last!==undefined&&t-last<.55&&t<END){const a=t-last;blast.show({t,within:all,from:[HEAD.x,HEAD.y,-.5],dir:[0,0,1],size:lerp(1,4.2,1-(1-clamp(a/.4))**2),travel:.2,beat:Math.exp(-a*5),power:1-ramp(a,.2,.55),push:.8})}else blast.hide()
  },cam:()=>[1.5,2.4,10,1.5,2,0]}
}
const mix2=(a,b,q)=>a.map((v,j)=>lerp(v,b[j],q))

/* ---------- Ночная улица: «Опустошение» ---------- */
// Победитель вливает бутылку егермейстера, потом кадр с фото Вовы: он на корточках у бордюра слева, проигравший держится за указатель, и его тошнит в кусты.
// Второй кадр стоит в координатах улицы, а не бойца, поэтому с обеих сторон выглядит одинаково: at переводит точку улицы в места сцены.
function liquor(root){
  // Ноль у горлышка, бутылка растёт вверх по Y: перевёрнутая, она стоит дном к небу.
  const g=group(root),glass=new T.MeshStandardMaterial({color:0x1d5a2c,roughness:.12,metalness:.1,transparent:true,opacity:.72}),cream=paint(0xf3e6c4,.7,0),brown=paint(0x3a1608,.2,.05)
  const drink=box(g,brown,0,.86,0,.38,.74,.26,.03);box(g,glass,0,.86,0,.46,.82,.34,.07);tube(g,glass,0,.38,0,.17,.2,.1);tube(g,glass,0,.17,0,.09,.3,.085);const rim=hoop(g,paint(0x1a4224,.3,.1),0,.03,0,.09,.03);rim.rotation.x=pi/2
  const label=texture((c,w,h)=>{
    c.fillStyle='#e8762b';c.fillRect(0,0,w,h);c.fillStyle='#f6e8c3';c.fillRect(14,14,w-28,h-28);c.fillStyle='#1f4a2a';c.beginPath();c.arc(w/2,h*.36,h*.24,0,7);c.fill()
    // Голова оленя с рогами.
    c.fillStyle=c.strokeStyle='#f0c25a';c.lineWidth=9;c.lineCap='round';c.beginPath();c.ellipse(w/2,h*.45,20,34,0,0,7);c.fill()
    for(const q of [-1,1]){const x=w/2;c.beginPath();c.moveTo(x+q*10,h*.37);c.quadraticCurveTo(x+q*62,h*.33,x+q*52,h*.18);c.moveTo(x+q*40,h*.32);c.lineTo(x+q*26,h*.2);c.moveTo(x+q*55,h*.27);c.lineTo(x+q*76,h*.2);c.stroke()}
    c.fillStyle='#1f4a2a';c.font='900 64px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ЕГЕРМЕЙСТЕР',w/2,h*.78,w-50)
  },384,420)
  const paper=[-1,1].map(q=>{const o=mesh(g,new T.PlaneGeometry(.41,.5),new T.MeshStandardMaterial({map:label,roughness:.7}),0,.88,q*.177);o.rotation.set(0,q<0?pi:0,pi);return o}) // вверх ногами, пока бутылка перевёрнута
  return {g,drink,paper}
}
function toast(root){
  const all=group(root),bottle=liquor(all),CUT=3.3,SIDE=5.5,BACK=7.3,FULL=.62,DRY=2.55,RETCH=[[4.75,5.15],[5.6,6.05],[6.45,7.25]],POST=[3.7,2.4,-3.75],SICK=[3.28,-3.1],SIT=[-.15,-2.0]
  const slime=[paint(0xa9bf3c,.3,.02),paint(0xc9c65a,.3,.02),paint(0xd98a35,.5,0)],flow=Array.from({length:30},(_,k)=>ball(all,slime[k%7===3?2:k%2],0,0,0,.1)),mess=Array.from({length:11},(_,k)=>ball(all,slime[k%5===2?2:k%2],0,0,0,1))
  // Егермейстера держит за плечо бутылки, HAND — сколько от горлышка до кулака. tilt — куда бутылка повёрнута: стоит, в рот, снова стоит.
  const lips=new T.Vector3(.1,1.9,.2),fall=new T.Vector3(),pole=latch(),HAND=.4,tilt=t=>lerp(lerp(-pi,-.85,ramp(t,.32,FULL)),-pi*1.02,ramp(t,DRY,DRY+.3));let spilt=0
  const vomit=t=>RETCH.reduce((n,[a,b])=>Math.max(n,ramp(t,a-.12,a)*(1-ramp(t,b,b+.18))),0)
  return {root:all,stay:true,update({t,me,foe,hip,fx,x,s,D,i,calm,g}){
    if(t<.3){spilt=0;pole.free()}
    const amp=calm?.4:1,tall=statures[g.fighters[1-i].hero],at=X=>(X-x)*s
    // Куда смотреть, чтобы видеть точку улицы: у бойца справа всё отражено.
    const face=(own,dx,dz)=>Math.atan2(-dz,own?-dx:dx)
    if(t<CUT){
      // Крупно: подошёл, запрокинул голову, вылил до дна.
      const near=ramp(t,.05,.5),pour=ramp(t,FULL-.15,FULL+.12)*(1-ramp(t,DRY,DRY+.25)),grab=ramp(t,.3,.6)*(1-ramp(t,DRY+.05,DRY+.3)),sick=ramp(t,DRY+.1,DRY+.35),gulp=pour*twitch(t,15)*amp,low=-(hip-.78)*ramp(t,0,.35)
      me.ry=-.45*ramp(t,.1,.4)-.35*sick;me.tint=[.5,.85,.25,.1*ramp(t,1,DRY)+.12*sick]
      me.act={yaw:0,h:low+.03*gulp,lean:lerp(.02,.16,grab)-.1*sick,roll:.1*sick*twitch(t,6),nod:.05+.42*grab-.12*sick+.04*gulp,look:.14*sick*twitch(t,5),
        R:[lerp(.36,.5,sick),lerp(-.02+.2*Math.abs(gulp),.92,sick),lerp(.7,.12,sick)],L:[.3,.1+.25*Math.abs(twitch(t,13))*pour,-.75],yell:grab>.4&&t<DRY+.1,shut:sick?.55:grab>.4?.25:1}
      const X=lerp(D,1.55,near),Z=-.3*near,th=.3*near,to=(px,py,pz)=>{const dx=px-X,dz=pz-Z;return [-dx*Math.cos(th)+dz*Math.sin(th),py-tall-.02,dx*Math.sin(th)+dz*Math.cos(th)]};foe.x=D-X;foe.z=Z;foe.ry=-th
      const away=ramp(t,DRY,DRY+.3),a=tilt(t),fist=to(lips.x-HAND*Math.sin(a),lips.y+HAND*Math.cos(a)+.02*gulp,lips.z+.02),chin=to(lips.x+.05,lips.y-.33,lips.z+.02)
      foe.act={yaw:0,h:0,roll:0,look:0,walk:near<1&&D>1.9?1:0,gait:foe.x*3,lean:-.1*pour,nod:.02,yell:t>.55&&t<1.6&&twitch(t,16)>0,
        R:blend(blend([.5,.75,.45],fist,ramp(t,.32,FULL)),[.45,.3,.5],away),L:blend([.42,0,-.34],chin,grab),hold:{R:{r:.145,up:[-Math.sin(a)*Math.cos(th),-Math.cos(a),Math.sin(a)*Math.sin(th)],bend:.95},...grab>.3?{L:{pose:'cup',palm:[.3,1,0]}}:null}}
    }else{
      // Общий план с фото. Проигравший добредает до столба, победитель садится у бордюра.
      const go=ramp(t,CUT,4.35),W=lerp(1.95,SICK[0],go),Z=lerp(-1.75,SICK[1],go),hold=ramp(t,4.15,4.45),heave=vomit(t),pre=RETCH.reduce((n,[a])=>Math.max(n,ramp(t,a-.38,a-.1)*(1-ramp(t,a-.1,a))),0)
      // Стойка бойцов вывернута вбок, слева и справа по-разному: поправка держит лицо и струю на виду.
      const walk=face(i,.72,-.69),aim=face(i,-.45,-.89)+(i?0:.35),turn=lerp(walk,aim,ramp(t,4.0,4.5)),low=-.12*hold-.05*heave
      me.x=at(W);me.z=Z;me.y=.07;me.ry=turn+.12*(1-hold)*twitch(t,7);me.tint=[.5,.85,.25,.2]
      const side=i?-1:1,dx=POST[0]-W+side*pole.gap.x,dz=POST[2]-Z+pole.gap.z,cos=Math.cos(turn),sin=Math.sin(turn),fwd=side*cos*dx-sin*dz,wide=side*sin*dx+cos*dz,h=hip+low,grip=[fwd,POST[1]-.07-h,wide],belly=q=>[.42,.12+.08*heave,q*.22],up=wide>0
      const mix=(a,b)=>a.map((v,k)=>lerp(v,b[k],hold))
      // Крупно сбоку лицо закрывают длинные волосы, а слева и капюшон с затылком: на это время голова повёрнута к камере.
      const show=t>SIDE&&t<BACK?({nastya:1.15,ira:.7})[g.fighters[i].hero]??(i?0:1.05):0
      me.act={walk:hold<1?1-hold:0,gait:go*7.5,yaw:0,h:low,roll:.13*(1-hold)*twitch(t,7),lean:-.3-.55*hold+.22*pre-.2*heave,nod:-.2-.3*hold+.3*pre-.1*heave+.05*heave*twitch(t,38)*amp+.2*show,look:(i?-1:1)*show,R:up?mix([.55,.75,.2],grip):belly(1),L:up?belly(-1):mix([.55,.75,-.2],grip),yell:heave>.15,shut:.2,hold:hold>.4?{[up?'R':'L']:{r:.06,up:[0,1,0]}}:null}
      pole.hand=up?'R':'L'
      if(hold>.5){me.act.rf=[-.12,0,.3];me.act.lf=[.16,0,-.3]}
      const step=ramp(t,CUT,3.95),down=ramp(t,3.8,4.2),peek=ramp(t,BACK-.05,BACK+.2)*(1-ramp(t,8.4,8.7))
      foe.x=D-at(lerp(.45,SIT[0],step));foe.z=lerp(-1.5,SIT[1],step);foe.y=0;foe.ry=lerp(i?face(0,-.9,-.3)-2*pi:face(1,-.9,-.3),face(1-i,.22,.97),ramp(t,3.65,4.05))
      const sit=(tall-.5)*down
      // Руки сцеплены впереди между коленями, голова опущена. Раз оглянулся на товарища.
      foe.act={walk:step<1?1:0,gait:step*4,yaw:0,roll:0,h:-sit,lean:-.3*down,nod:lerp(.02,-.14+.03*twitch(t,2),down)+.14*peek,look:peek*(i?.85:-.35),
        R:[lerp(.36,1.02,down),lerp(-.02,-.02,down),lerp(.46,.07,down)],L:[lerp(.42,1.02,down),lerp(0,-.06,down),lerp(-.34,-.07,down)],yell:t>7.4&&t<8&&twitch(t,18)>0}
      if(down>0){foe.act.rf=[lerp(0,.3,down),0,lerp(.29,.42,down)];foe.act.lf=[lerp(0,.3,down),0,lerp(-.27,-.42,down)]}
      const laid=RETCH.reduce((n,[a,b])=>n+ramp(t,a+.3,b+.35),0)/RETCH.length
      mess.forEach((o,k)=>{const a=k*2.4,r=.13*Math.sqrt(k);o.visible=laid>.01;o.position.set(at(2.85)+Math.cos(a)*r*1.25,1.0-.016*k,-4.5+Math.sin(a)*r);const z=Math.max(.001,clamp(laid*1.7-k*.06));o.scale.set(.2*z,.12*z,.18*z)})
      while(spilt<RETCH.length&&t>RETCH[spilt][0]){spilt++;fx.jolt(.35);if(!calm)fx.puff(2.6,.9,5,.5,0xc9d27a)}
    }
    if(t<CUT)for(const o of [...flow,...mess])o.visible=false
  },after({t,s,x,rig,own,local}){
    local(lips.copy(rig.spots.lips()));if(t>4.5)pole.on(rig.grips[pole.hand],(POST[0]-x)*s,POST[1],POST[2],local);pole.gap.y=0
    const g=bottle.g,at=X=>(X-x)*s;for(const o of bottle.paper)o.scale.x=s
    if(t<CUT){
      // Сначала показывает бутылку, потом горлышком в рот.
      g.scale.setScalar(ramp(t,.02,.2)+.001);own.grips.R.put(g,{at:[0,HAND,0],axis:[0,-1,0],front:[1,0,0]})
      const left=1-ramp(t,FULL,DRY-.05);bottle.drink.scale.y=Math.max(.001,.74*left);bottle.drink.position.y=lerp(.5,.86,left);bottle.drink.visible=left>.02
    }else{g.position.set(at(.78),1.27,-1.72);g.rotation.set(0,s*.25,pi);g.scale.setScalar(1);bottle.drink.visible=false
      // Струя летит от рта и ложится на можжевельник.
      const f=fall.set(-.42*s,0,-.9)
      flow.forEach((o,k)=>{const u=(k+.5)/flow.length*.62,b=t-u,on=RETCH.some(([a,c])=>b>a&&b<c);o.visible=on&&t>4.6;const y=lips.y-.05-.35*u-4.6*u*u;if(y<.9)o.visible=false;o.position.set(lips.x+f.x*(.12+1.5*u)+.05*twitch(t*31+k*2.1,1),y,lips.z+f.z*(.12+1.5*u)+.05*twitch(t*27+k*1.7,1));o.scale.setScalar(.11+.06*Math.abs(Math.sin(k*2.3+t*13)))})
    }
  },cam:(t,{x,s,hip})=>{
    if(t<CUT){const u=ramp(t,.1,DRY);return [.95,2.35,lerp(7.9,6.9,u),.85,2.0,0]}
    if(t>SIDE&&t<BACK){const u=ramp(t,SIDE,BACK);return [(lerp(-1.6,-1.25,u)-x)*s,2.25,-3.0,(2.75-x)*s,1.5+.7*(hip-1.12),2,-4.05]} // сбоку: видно, что происходит
    const u=ramp(t,CUT,BACK+.3);return [(1.15-x)*s,lerp(3.05,2.95,u),lerp(6.2,5.7,u),(1.45-x)*s,2.12,t<SIDE?1:3]
  }}
}

/* ---------- мультяшная кровь для добиваний ---------- */
// Капли летят по местным осям сцены, на полу становятся пятнами. flow(dt, пол) двигает их каждый кадр.
function gore(all,ND=240,NS=70){
  const blood=new T.MeshStandardMaterial({color:0xd4061c,roughness:.12,metalness:.02,emissive:0x8a0010,emissiveIntensity:.55}),drops=add(all,new T.InstancedMesh(new T.SphereGeometry(1,10,8),blood,ND)),stains=add(all,new T.InstancedMesh(new T.CircleGeometry(1,18),new T.MeshStandardMaterial({color:0xa80416,roughness:.15,emissive:0x5a000a,emissiveIntensity:.5,side:T.DoubleSide}),NS)),flying=Array.from({length:ND},()=>({p:new T.Vector3(),v:new T.Vector3(),r:0,on:false}))
  drops.frustumCulled=stains.frustumCulled=false
  const M=new T.Matrix4(),Q=new T.Quaternion(),S=new T.Vector3(),W=new T.Vector3(),UP=new T.Vector3(0,1,0),FLAT=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-pi/2);let nd=0,ns=0
  const spill=(p,vx,vy,vz,r)=>{const d=flying[nd++%ND];d.on=true;d.p.copy(p);d.v.set(vx,vy,vz);d.r=r}
  const stain=(x,z,r)=>{M.compose(S.set(x,.016+ns%9*.0006,z),FLAT,W.set(r,r*rnd(.6,1),1));stains.setMatrixAt(ns++%NS,M);stains.instanceMatrix.needsUpdate=true}
  const dry=()=>{nd=ns=0;M.makeScale(0,0,0);for(let k=0;k<ND;k++){flying[k].on=false;drops.setMatrixAt(k,M)}for(let k=0;k<NS;k++)stains.setMatrixAt(k,M);drops.instanceMatrix.needsUpdate=stains.instanceMatrix.needsUpdate=true};dry()
  const flow=(dt,catches)=>{
    flying.forEach((d,j)=>{if(!d.on)return;d.v.y-=9.2*dt;d.p.addScaledVector(d.v,dt)
      if(d.p.y<.03||catches?.(d)){d.on=false;if(d.p.y<.03)stain(d.p.x,d.p.z,d.r*rnd(1.6,3.4));M.makeScale(0,0,0)}
      else{const v=d.v.length();Q.setFromUnitVectors(UP,S.copy(d.v).divideScalar(v||1));M.compose(d.p,Q,S.set(d.r,d.r*(1+Math.min(2.2,v*.3)),d.r))}
      drops.setMatrixAt(j,M)});drops.instanceMatrix.needsUpdate=true}
  return {blood,stains,spill,dry,flow,used:()=>nd>0}
}
const splash=(n,[A,B,C]=['#ff3148','#cc0419','#8d0010'])=>texture((c,w,h)=>{
    let q=n*7919+13;const r=()=>(q=q*16807%2147483647)/2147483647;c.translate(w/2,h*.4);const g=c.createRadialGradient(-20,-30,10,0,0,w*.42);g.addColorStop(0,A);g.addColorStop(.5,B);g.addColorStop(1,C);c.fillStyle=g
    c.beginPath();for(let k=0;k<=64;k++){const a=k/64*2*pi,d=w*(.17+.05*Math.sin(a*3+n)+.035*Math.sin(a*7+n*2)+(k%4?0:.05*r()));c.lineTo(Math.cos(a)*d,Math.sin(a)*d)}c.fill()
    for(let k=0;k<26;k++){const a=r()*2*pi,d=w*(.2+.27*r()),z=w*(.008+.03*r()*(1-d/w));c.save();c.rotate(a);c.beginPath();c.ellipse(d,0,z*(1+2.2*r()),z,0,0,7);c.fill();c.restore()}
    for(let k=0;k<4;k++){const x=w*(-.13+.085*k),l=h*(.18+.34*r()),z=w*.013*(1+r());c.beginPath();c.roundRect(x-z,0,z*2,l,z);c.fill();c.beginPath();c.ellipse(x,l,z*1.7,z*2.4,0,0,7);c.fill()}
    c.fillStyle='#ffffff70';c.beginPath();c.ellipse(-w*.06,-h*.08,w*.045,w*.014,-.6,0,7);c.fill()
  },512,512)
// Брызги на стекле камеры: list — [когда, вправо, вверх, размер], ends — когда кончаются планы, на которых они видны.
function glass(all,list,ends,tones){
  const w=new T.Vector3(),side=new T.Vector3(),top=new T.Vector3(),M=new T.Matrix4(),maps=[1,2,3].map(n=>splash(n,tones))
  const drops=list.map(([at,u,v,r],k)=>{const o=mesh(all,new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:maps[k%3],transparent:true,depthTest:false,depthWrite:false}),0,0,0);o.renderOrder=20;return {o,at,u,v,r}})
  return (t,s,[a,b,c,d,e,,f=0])=>{
    w.set(d-a,e-b,f-c).normalize();side.crossVectors(w,top.set(0,1,0)).normalize();top.crossVectors(side,w)
    for(const l of drops){const end=ends.find(q=>q>l.at),k=t-l.at,z=l.r*(.6+.4*ramp(k,0,.07));l.o.visible=k>0&&t<end;if(!l.o.visible)continue;l.o.position.set(a,b,c).addScaledVector(w,.8).addScaledVector(side,l.u*s).addScaledVector(top,l.v-.018*k);l.o.quaternion.setFromRotationMatrix(M.makeBasis(side,top,w.clone().negate()));l.o.scale.set(z,z,1);l.o.material.opacity=1-ramp(t,end-.15,end)}
  }
}

/* ---------- Анастейша победила: «Аппаратный маникюр» ---------- */
// Снято как в кино, по планам: тумблер, она с фрезером, испуганный глаз, сверление, её лицо, второй глаз, общий план, ноготь, конец.
// Кровь мультяшная, яркая. Под веками пусто: дырка, никакой анатомии. Глаз на насадке похож на игрушечный.
const SHOTS=[0,.95,1.75,2.45,3.05,4.3,4.85,5.65,7.2,8.75] // начало каждого плана
function manicure(root){
  const all=group(root),unit=group(all),pen=group(all),pink=paint(0xf2a7c3,.28,.05),white=paint(0xf7f3f5,.3,.03),dark=paint(0x24212b,.5,.1),chrome=paint(0xd5dae4,.2,.85),grit=paint(0xb9bfca,.35,.7),PLACED=.75,CLICK=1.2,IN=3.3,IN2=5.0,OUT=5.42,KNEEL=6.35,PAINT=7.7,BLOW=8.35,DROP=9.05,FLOOR=9.42,SIZE=1.15
  const shot=t=>{let n=0;while(n<SHOTS.length-1&&t>=SHOTS[n+1])n++;return n}
  // Коробка: табло, крутилка, тумблер, ручка для переноски.
  box(unit,pink,0,.36,0,1.15,.72,.66,.1);box(unit,white,0,.36,.3,1.0,.56,.12,.05);box(unit,dark,-.2,.47,.37,.5,.24,.03,.02)
  const speeds=['0','9000','18000','27000','35000'].map((v,k)=>mesh(unit,new T.PlaneGeometry(.46,.2),new T.MeshBasicMaterial({map:texture((c,w,h)=>{c.fillStyle='#12060a';c.fillRect(0,0,w,h);c.fillStyle=k?k<3?'#ffb52e':'#ff2a3c':'#5a2028';c.font='900 80px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText(v,w/2,h*.54,w-20)},256,110)}),-.2,.47,.39))
  const knob=tube(unit,chrome,.3,.45,.4,.13,.1,.15,24);knob.rotation.x=pi/2;box(knob,dark,0,.055,-.07,.03,.02,.1);const lever=group(unit,.3,.2,.37);tube(lever,chrome,0,.0,.05,.03,.16).rotation.x=pi/2;ball(lever,paint(0xe0284f,.3,.05),0,0,.14,.05);const lampOn=ball(unit,lit(0xff2a3c),.12,.2,.37,.028)
  mesh(unit,new T.PlaneGeometry(.42,.11),new T.MeshBasicMaterial({transparent:true,map:texture((c,w,h)=>{c.fillStyle='#d13d73';c.font='900 60px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ФРЕЗЕР',w/2,h*.54,w-10)},256,64)}),-.22,.22,.365)
  link(unit,chrome,[-.38,.72,0],[-.38,.95,0],.035);link(unit,chrome,[.38,.72,0],[.38,.95,0],.035);link(unit,chrome,[-.4,.95,0],[.4,.95,0],.045)
  // Палец для крупного плана тумблера.
  const finger=group(all);let skin=null
  // Ручка: ноль на кончике фрезы, тело уходит вверх по Y.
  const bit=group(pen);mesh(bit,new T.CylinderGeometry(.07,.012,.26,20),grit,0,.13,0);for(let k=0;k<6;k++){const o=hoop(bit,chrome,0,.045+k*.036,0,.026+k*.0085,.008);o.rotation.set(pi/2,.4,0)}
  tube(pen,chrome,0,.31,0,.035,.12);tube(pen,chrome,0,.42,0,.1,.12,.06,24);tube(pen,pink,0,.78,0,.115,.62,.095,28);for(let k=0;k<4;k++)hoop(pen,white,0,.52+k*.035,0,.103,.01).rotation.x=pi/2;tube(pen,dark,0,1.12,0,.06,.1,.1)
  const LINKS=46,wire=Array.from({length:LINKS},()=>ball(all,dark,0,0,0,.034)),curve=new T.CatmullRomCurve3([0,1,2,3].map(()=>new T.Vector3()))
  // Кровь: капли, пятна на полу, лужа, подтёки на лице, брызги на Анастейше и на экране.
  const {blood,stains,spill,dry,flow:pour,used}=gore(all),pool=[0,1,2,3].map(()=>{const o=mesh(all,new T.CircleGeometry(1,40),stains.material,0,.014,0);o.rotation.x=-pi/2;return o}),M=new T.Matrix4(),Q=new T.Quaternion(),UP=new T.Vector3(0,1,0)
  const lens=glass(all,[[3.52,-.17,.07,.2],[3.78,.2,-.02,.15],[4.02,.06,.1,.12],[5.1,.2,.08,.2],[5.24,-.2,-.03,.17],[5.42,-.02,.1,.14]],[4.3,SHOTS[7]])
  // Дырка на месте глаза.
  const bore=texture((c,w,h)=>{const m=w/2,blob=(r,k,y,f)=>{c.beginPath();for(let a=0;a<48;a++){const q=a/48*pi*2,d=r*(1+k*(a%2?.5:-.5)+k*.8*Math.sin(a*2.7));c.lineTo(m+Math.cos(q)*d,m+y+Math.sin(q)*d)}c.closePath();c.fillStyle=f;c.fill()}
    c.clearRect(0,0,w,h);blob(m*.86,.16,0,'#b00417');blob(m*.72,.08,0,'#e8132c');blob(m*.6,.05,-w*.01,'#6d0010');blob(m*.5,.03,-w*.03,'#1c0004');blob(m*.4,.02,-w*.045,'#040001')},256,256)
  const holes=[0,1].map(()=>{const g=group(all);mesh(g,new T.PlaneGeometry(.34,.34),new T.MeshBasicMaterial({map:bore,transparent:true,depthWrite:false}),0,0,.07);for(let k=0;k<9;k++){const a=k*.7+.3;ball(g,blood,Math.cos(a)*.125,Math.sin(a)*.11,.062,.026+.012*(k%3),.024+.01*(k%2),.02)}return g})
  // Глаз на насадке, как игрушечный.
  const orb=group(bit,0,.07,0);ball(orb,paint(0xfdf8f2,.12,.02),0,0,0,.135);const iris=ball(orb,paint(0x5f7f8f,.2,.05),0,.02,.105,.062,.062,.04);ball(orb,paint(0x08070a,.1,.05),0,.02,.13,.032,.032,.025);ball(orb,lit(0xffffff),.02,.045,.145,.011);const tail=mesh(orb,new T.TubeGeometry(new T.CatmullRomCurve3([[0,0,-.1],[.05,-.06,-.2],[-.04,-.13,-.24],[.06,-.22,-.22],[0,-.3,-.27]].map(p=>new T.Vector3(...p))),24,.022,8),blood,0,0,0);for(const y of [-.06,.03])hoop(orb,blood,0,y,0,.13,.018).rotation.x=pi/2+.2
  // Тёмно-красный занавес света: прячет суету за спиной.
  const veil=mesh(all,new T.PlaneGeometry(30,15),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture((c,w,h)=>{const g=c.createRadialGradient(w/2,h*.5,0,w/2,h*.5,w*.36);g.addColorStop(0,'#c01026');g.addColorStop(.28,'#6a0716');g.addColorStop(.65,'#1d0208');g.addColorStop(1,'#080104');c.fillStyle=g;c.fillRect(0,0,w,h)},512,256)}),0,2,-2.7)

  const EYE=[new T.Vector3(-.05,2.4,.5),new T.Vector3(.25,2.4,.4)],OUTWARD=[new T.Vector3(.6,0,.8),new T.Vector3(.8,0,.6)],hers=new T.Vector3(2,2.8,.2),nail=new T.Vector3(1.6,2.2,.9),palm=new T.Vector3(1,2.2,.6),dir=new T.Vector3(),tip=new T.Vector3(),q=new T.Vector3(),w=new T.Vector3(),spot=new T.Vector3(),worn=[];let sockets=null,runs=[],marks=[],left=null,claw=null,lacquer=null,varnish=null,beats=0,owed=0,look=null,last=-1;const X8=2.45
  const mix=(a,b,k)=>a.map((v,j)=>lerp(v,b[j],k)),dug=(t,k)=>k?ramp(t,IN2,IN2+.12):ramp(t,IN,IN+.45),flow=(t,k)=>k?(t>IN2+.04?t<OUT+.3?1:.75*Math.exp(-(t-OUT-.3)*.75):0):(t>IN+.12?t<4.3?1:.7*Math.exp(-(t-4.3)*.42):0)
  const bored=t=>t>IN&&t<4.35||t>IN2&&t<OUT
  const drop=()=>{for(const h of holes){h.visible=false;all.add(h)}if(sockets)for(const e of sockets){e.scale.setScalar(1);e.userData.squint?.(1)}sockets=null;for(const o of [...runs,...marks]){o.removeFromParent();o.geometry.dispose?.()}runs=[];marks=[];if(claw)claw.material=lacquer;claw=left=null;if(look){dry();look=null}}
  return {root:all,hide:drop,update(c){
    const {t,me,foe,hip,fx,x,s,D,dt,calm}=c,n=shot(t),amp=calm?.3:1,mine=statures.nastya;look=c
    if(t<.3){beats=0;if(used())dry()}
    if(n!==last){last=n;if(n===8)palm.set(X8+.75,mine+1.0,.9)}
    /* соперник */
    const low=-Math.max(0,hip-1.12)*ramp(t,.4,.9),busy=bored(t)?1:0,kneel=ramp(t,KNEEL-.2,KNEEL),fall=clamp((t-DROP)/(FLOOR-DROP))**2,stagger=n===7?1-kneel:0,fear=t>1.3?1:0
    me.ry=[-.5,-.5,-.6,-1.12,-.3,-.3,-.98,-1.0,-1.0,-1.0][n];me.x=n===7?-.12*twitch(t,6)*stagger-.25*ramp(t,5.65,6.2):n>7?-.25:0
    const sunk=.62-hip-(c.g.fighters[c.i].hero==='yanchik'?.28:0),buck=busy*amp;me.rz=-1.5*fall;me.y=-(hip-.42)*fall+.1*Math.exp(-Math.max(0,t-FLOOR)*7)*Math.abs(Math.sin(Math.max(0,t-FLOOR)*15));me.z=.25*fall
    me.act={yaw:0,h:lerp(low-.05*fear,sunk,kneel)*(1-fall),lean:lerp(.1*fear+.16*busy,.02,kneel)+.12*stagger*twitch(t,7)-.12*(n>7?1:0)*(1-fall),roll:.05*buck*twitch(t,67)+.12*stagger*twitch(t,5.3)+.03*kneel*twitch(t,2.4)*(1-fall),nod:.05+.14*busy+.05*buck*twitch(t,79)+.12*stagger-.16*(n>7?1:0),look:.03*buck*twitch(t,53),
      grasp:busy||t>CLICK&&t<KNEEL?'open':'relax',yell:t>2.45&&t<6.9||t>DROP&&t<FLOOR,
      R:mix(mix([.4,.1,.5],[.42,.42+.1*twitch(t,31)*amp,1.0],fear),n>7?[.18,-.3,.5]:[.45,1.5+.12*twitch(t,17)*amp,.32],n>=7?ramp(t,5.65,5.95):0),L:mix(mix([.4,.1,-.4],[.42,.42-.1*twitch(t,27)*amp,-1.0],fear),n>7?[.18,-.3,-.5]:[.45,1.45-.12*twitch(t,19)*amp,-.32],n>=7?ramp(t,5.65,5.95):0)}
    if(kneel>0){const a=1-fall;me.act.rf=[lerp(.1,-.62,kneel),.02+.12*kneel*a,.3];me.act.lf=[lerp(.1,-.62,kneel),.02+.12*kneel*a,-.3]}
    if(n>=7)me.tint=[.62,.05,.07,.16];if(n===3||n===4||n===6)me.tint=[.7,.12,.12,.07]
    /* Анастейша */
    const near=Math.max(2.05,Math.min(D,2.4)),X=[lerp(D,near,ramp(t,.05,.45)),near+.5,2.3,3.9,2.0,2.0,2.02,2.45,2.45,2.45][n],th=[0,0,.75,0,.22,.72,.3,.6,.95,lerp(.5,1.0,ramp(t,9.1,9.5))][n];foe.x=D-X;foe.ry=-th
    const reach=v=>{const dx=v.x-X,dz=v.z;return [-dx*Math.cos(th)+dz*Math.sin(th),v.y-mine-.02,dx*Math.sin(th)+dz*Math.cos(th)]},lift=ramp(t,.05,.2)*(1-ramp(t,PLACED,PLACED+.12)),put=ramp(t,.38,PLACED),bend=ramp(t,.42,PLACED)*(1-ramp(t,PLACED+.1,PLACED+.3)),high=1.3-1.15*put
    let R=[.42,.1,.5],L=[.45,.05,-.4];if(n===0){R=mix(R,[.72,high,.42],lift);L=mix(L,[.72,high,-.1],lift)}
    if(n===2)R=[.55,lerp(.55,1.02,ramp(t,1.75,2.15)),.52];if(n===4||n===5||n===6){R=reach(palm);L=[.75,.55+.05*twitch(t,33)*amp,-.35]}
    if(n===7)R=[.5,1.0+.05*twitch(t,3),.55];const puffing=ramp(t,BLOW-.2,BLOW)*(1-ramp(t,8.7,8.75));if(n===8){L=mix([.62,.62,-.2],[.5,1.02,-.06],puffing);R=mix(reach(palm),[.5,.25,.62],ramp(t,PAINT+.45,BLOW-.15))}if(n===9){R=[.42,.42,.55];L=[.2,.1,-.55]}
    const laugh=n===5||n===6&&t>OUT||n===7&&t<6.5
    foe.act={walk:t<.45?1:0,gait:foe.x*3,yaw:0,h:-.4*bend-(n===4||n===6?.05:0),lean:-.1*lift-.4*bend-(n===4?.14:n===6?.2:0)-.03*buck*twitch(t,29)+(laugh?.12:0),roll:n===5?.13:laugh?.05*twitch(t,16)*amp:n===8?.07:0,nod:-.1*bend+(n===2?-.1:n===5?.1+.05*twitch(t,16)*amp:n===8?-.16+.1*puffing:.02),look:0,R,L,grasp:n===0?'open':n===1?'point':'grip',yell:n===6&&t>OUT||n===7&&t<6.2&&twitch(t,16)>-.4||puffing>.6,shut:n===5?.62:n===8?.6:n===2?.72:1}
    /* коробка, пол, свет */
    const bump=t>PLACED?.05*Math.exp(-(t-PLACED)*9)*Math.abs(Math.sin((t-PLACED)*26)):0,live=t>CLICK&&t<9.4,home=near-.85
    unit.position.set(lerp(X-.75,home,put),lerp(mine+1.3,0,put*put)+bump,lerp(.35,1.15,put));if(n>1)unit.position.set(home+(n===9||n===7?1.75:0),0,n===7||n===9?.9:1.15);unit.visible=n<3||n===7||n===9
    const k=SIZE*ramp(t,.03,.16)+.001;unit.scale.set(s*k,k,k);unit.rotation.set(0,0,.005*(live?1:0)*twitch(t,90)*amp)
    const rpm=live?Math.min(4,Math.floor(ramp(t,CLICK,CLICK+.45)*4.4)):0;speeds.forEach((o,j)=>{o.visible=j===rpm});lampOn.visible=live;lever.rotation.x=lerp(.55,-.55,ramp(t,CLICK-.04,CLICK+.03));knob.rotation.y=-2.4*ramp(t,CLICK+.05,CLICK+.5)
    finger.visible=n===1&&!!skin;const press=ramp(t,1.0,CLICK+.02)*(1-ramp(t,CLICK+.12,CLICK+.35));finger.position.set(home+s*.3*SIZE+.02,lerp(.75,.34,press),1.15+(.37+.16)*SIZE+.12*(1-press));finger.rotation.set(-.55,0,-.5)
    veil.visible=n>1;veil.material.opacity=n===9||n===7?.86:.95;veil.position.set([0,0,2,.1,.6,1.8,.2,.8,2.2,.9][n],[0,0,2.8,2.4,2.4,2.8,2.4,2.0,2.3,2.0][n],-2.7);veil.scale.setScalar(n===7||n===9?1:.62)
    bit.rotation.y=live?t*(calm?14:61):0;orb.visible=t>OUT-.02;orb.rotation.y=-bit.rotation.y+(t<5.9?t*9:.4*twitch(t,1.3))-.2;orb.rotation.x=.1
    if(n>1&&!calm){const strobe=busy?.6+.4*twitch(t,40):.5;w.set(x+s*(n===5||n===8||n===2?X-1.2:.9),2.4,n===4?1.4:1.1);fx.light(w,0xff2036,(busy?2.6:1.5)*strobe)}
    /* кровь */
    const events=[PLACED,IN,3.52,3.78,4.02,IN2,5.1,5.24,OUT,KNEEL,FLOOR],kicks=[.4,.55,.6,.45,.45,.8,.6,.5,.9,.6,.8];while(beats<events.length&&t>events[beats]){const b=beats++;fx.jolt(kicks[b]);if(b===0)fx.puff(x+s*home,.15,10,.8)
      if(b===8)for(let j=0;j<34;j++)spill(EYE[1],rnd(.5,3.6),rnd(.2,3.4),rnd(-.4,2.4),rnd(.03,.075));if(b===10){fx.puff(x,.15,10,.8,0xc0283a);for(let j=0;j<26;j++)spill(w.set(.35,.2,1.2),rnd(-2.2,2.2),rnd(1,3),rnd(-.6,1.8),rnd(.03,.06))}}
    if(dt>0){
      const down=fall>.6?.15:1;[0,1].forEach(j=>{const f=flow(t,j)*down;if(!f)return;const pulse=.65+.35*Math.sin(t*19+j*2),hard=bored(t)&&(j?t>IN2:t<4.35);owed+=dt*f*(calm?45:hard?170:90);const o=OUTWARD[j]
        while(owed>1){owed--;const v=(hard?rnd(1.6,4.2):rnd(2.1,3))*f*pulse+.35,wide=hard?1.5:.22;spill(EYE[j],o.x*v+rnd(-wide,wide),(hard?rnd(-.6,2.6):1.9*f*pulse)+rnd(0,.3),o.z*v+rnd(-wide,wide)*.7,rnd(.022,hard?.07:.055))}})
      // При входе насадки ещё и искры от мотора.
      if(t>IN-.06&&t<IN+.16||t>IN2-.05&&t<IN2+.08)fx.spray(w.set(x+s*EYE[n===6?1:0].x,EYE[n===6?1:0].y,EYE[n===6?1:0].z),s,calm?2:6,0xffc36a,.45)
      pour(dt)
    }
    const wet=ramp(t,5.8,8.6),big=ramp(t,FLOOR,FLOOR+1.2);pool.forEach((o,j)=>{const z=(j?.5+.13*j:1)*(.55*wet+.75*big)+.001;o.visible=t>5.8;o.position.set(-.1+[0,.62,-.5,.2][j]*(.6+.6*big),.012+j*.001,.75+[0,.25,.3,-.45][j]*(.6+.6*big)+.35*big);o.scale.set(z*1.25,z*.8,1)})
  },after({t,rig,own,hands,local,s,x}){
    const n=shot(t)
    if(!skin){skin=own.hand.userData.pose.flesh.children.find(o=>o.isMesh).material;const f=tube(finger,skin,0,.34,0,.062,.62,.075);f.castShadow=true;ball(finger,skin,0,.03,0,.062,.07,.06);const m=ball(finger,paint(0xff1450,.1,.05),0,-.03,.045,.045,.13,.018);m.rotation.x=-.15}
    const found=rig.head.userData.eyes;if(!sockets&&found?.length>1&&t<SHOTS[3]){sockets=[...found].sort((a,b)=>local(a.getWorldPosition(q)).x-local(b.getWorldPosition(w)).x);sockets.forEach((e,k)=>e.add(holes[k]))
      // Подтёки ложатся по коже.
      let face=null;rig.head.traverse(o=>{if(o.userData.face)face=o});sockets.forEach((e,k)=>{const at=(face??e.parent).worldToLocal(e.getWorldPosition(new T.Vector3()));for(const [d,l,r] of [[-.05,.3,.022],[.015,.42,.03],[.07,.22,.018]]){const pts=Array.from({length:9},(_,j)=>{const u=j/8,X=at.x+d+.02*Math.sin(j*1.3+k),Y=at.y-.07-l*u;return new T.Vector3(...(face?face.userData.face(X,Y,.008):[X,Y,at.z+.02]))});const o=mesh(face??e.parent,new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,r,8),blood,0,0,0);o.userData.k=k;o.userData.slow=1+l*2;runs.push(o)}})}
    if(!sockets)return
    // Глаза: сначала распахнуты, потом пусто.
    sockets.forEach((e,k)=>{const d=dug(t,k);local(e.getWorldPosition(EYE[k]));local(w.set(0,0,1).applyMatrix4(e.matrixWorld));OUTWARD[k].subVectors(w,EYE[k]).normalize();e.scale.setScalar(1+.3*ramp(t,CLICK,CLICK+.3)*(1-ramp(t,k?IN2:IN,(k?IN2:IN)+.1)));if(d<=.05&&t>CLICK)e.userData.squint?.(1);holes[k].visible=d>.02;holes[k].scale.setScalar(.3+.7*d);if(d>.05)for(const o of e.children)if(o!==holes[k])o.visible=false})
    for(const o of runs){const u=ramp(t,(o.userData.k?IN2:IN)+.2,(o.userData.k?IN2:IN)+.2+.7*o.userData.slow);o.visible=u>0;o.geometry.setDrawRange(0,Math.floor(u*24)*48)}
    // Брызги на её лице.
    if(!marks.length){let face=null;own.head?.traverse(o=>{if(o.userData.face)face=o});if(!face)own.root.traverse(o=>{if(o.userData.face)face=o});if(face)[[-.22,-.12,.05],[-.28,.02,.03],[-.12,.2,.034],[.05,.27,.045],[.2,-.14,.036],[.27,-.05,.022],[-.08,-.42,.03],[.13,-.36,.024],[-.18,-.26,.022],[.22,.2,.026],[-.3,-.2,.02],[.0,.17,.018]].forEach(([a,b,r],j)=>{const o=ball(face,blood,...face.userData.face(a,b,.002),r,r*1.25,.012);o.rotation.y=a*1.7;o.userData.at=IN+.35+j*.1;marks.push(o)});hers.set(2,2.8,.2)}
    for(const o of marks)o.visible=t>o.userData.at
    if(marks[0])local(hers.setFromMatrixPosition(marks[0].parent.matrixWorld))
    // Её левая рука раскрыта, указательный ноготь ждёт цвета.
    if(!left)own.root.traverse(o=>{if(o.userData.pose&&o.userData.tips&&o!==own.hand&&o.visible)left??=o})
    if(left&&n===8){left.userData.pose('open');left.userData.pose.flesh.quaternion.identity();const p=left.parent;left.quaternion.copy(p.getWorldQuaternion(Q).invert());left.rotation.set(0,0,1.15);left.rotateY(-.35);left.updateMatrixWorld(true);const finger=left.userData.tips[0];if(!claw){finger.traverse(o=>{if(o.isMesh&&o.material.vertexColors)claw=o});if(claw){lacquer=claw.material;varnish??=new T.MeshStandardMaterial({color:0xf6e3dc,roughness:.12,side:T.DoubleSide});claw.material=varnish}}
      if(claw)local(claw.getWorldPosition(nail));const u=ramp(t,PAINT-.1,PAINT+.4);varnish.color.set(0xf6e3dc).lerp(worn[0]??=new T.Color(0xd4061c),u);varnish.emissive.setRGB(.5*u,0,.03*u)}
    // Фрезер: в руке, у глаза, в глазу, у ногтя.
    pen.visible=n>1;let grip=false
    if(n===3){dir.set(-.42,.3,.86).normalize();tip.copy(EYE[0]).addScaledVector(dir,lerp(.95,.14,ramp(t,2.45,3.0)));tip.x+=.02*twitch(t,37);tip.y+=.015*twitch(t,29)}
    else if(n===4||n===5){dir.copy(OUTWARD[0]).add(w.set(.55,.12,-.1)).normalize();const deep=lerp(.35,.05,ramp(t,3.05,IN-.02))-.05*ramp(t,IN-.02,IN)-.17*ramp(t,IN,4.0)+.04*twitch(t,13);tip.copy(EYE[0]).addScaledVector(dir,deep)}
    else if(n===6){dir.copy(OUTWARD[1]).add(w.set(.5,.1,.05)).normalize();const deep=lerp(.6,-.2,ramp(t,4.86,IN2+.04))+.05*twitch(t,21)*ramp(t,IN2,IN2+.05)+1.0*ramp(t,OUT-.04,OUT+.14);tip.copy(EYE[1]).addScaledVector(dir,deep)}
    else if(n===8&&t<PAINT+.45){dir.set(.86,-.32,.38).normalize();const u=clamp((t-PAINT+.1)/.5);tip.copy(nail).addScaledVector(dir,.1+.35*(1-ramp(t,7.35,PAINT-.1)));tip.y+=.07*Math.sin(u*2*pi*1.5)}
    else grip=true
    if(n>=4&&!grip||n===8)palm.copy(tip).addScaledVector(dir,.76)
    if(grip)dir.set(...(n===2?[-.12,-1,.1]:n===9?[-.5,-.75,.2]:[.22,-1,-.12])).normalize()
    // Кисть обхватывает ручку: ось хвата вдоль фрезера, а не как у пустого кулака.
    if(n>1&&n!==3){const h=own.hand,p=h.parent,to=v=>p.worldToLocal(w.set(x+s*v.x,v.y,v.z)).clone(),o=to(spot.set(0,0,0)),Y=to(dir).sub(o).normalize().negate(),A=h.position.clone().sub(p.worldToLocal(own.spots.elbow().clone())).normalize(),Xx=A.addScaledVector(Y,-A.dot(Y)).normalize(),Z=new T.Vector3().crossVectors(Xx,Y);h.quaternion.setFromRotationMatrix(M.makeBasis(Xx,Y,Z));h.userData.pose.flesh.quaternion.identity();h.updateMatrixWorld(true);if(grip){local(tip.set(.12,0,.05).applyMatrix4(h.matrixWorld));tip.addScaledVector(dir,-.74)}}
    pen.position.copy(tip);pen.quaternion.setFromUnitVectors(UP,dir);pen.scale.setScalar(SIZE)
    const P=curve.points,u=unit.position;P[0].set(u.x+.45,.35,u.z+.1);P[1].set(u.x+.95,.12,u.z+.25);P[3].copy(tip).addScaledVector(dir,1.33);P[2].copy(P[3]).lerp(P[1],.5);P[2].x+=.35;P[2].y-=.25
    wire.forEach((b,k)=>{b.visible=n>1&&n!==3;curve.getPoint(k/(LINKS-1),b.position)})
    lens(t,s,this.cam(t,look))
  },cam(t,{s,hip}){
    const n=shot(t),u=ramp(t,SHOTS[n],SHOTS[n+1]??10.2),[a,b]=EYE,mx=(a.x+b.x)/2,my=(a.y+b.y)/2,home=unit.position.x
    return [
      ()=>[1.2,2.3,8.9,1.1,1.95,0],
      ()=>[home+s*.12,lerp(.86,.78,u),lerp(3.7,3.45,u),home+s*.06,.46,1,1.5],
      ()=>[hers.x-.75,hers.y-.85,lerp(3.9,3.4,u),hers.x-.02,hers.y-.18,2,.2],
      ()=>[mx+.12,my-.05,lerp(3.0,2.35,u),mx,my-.04,3,.3],
      ()=>[a.x+.5,a.y+.12,lerp(3.7,3.0,u),a.x+.42,a.y-.06,1,.3],
      ()=>[hers.x-.7,hers.y-.25,lerp(3.5,3.1,u),hers.x-.05,hers.y-.05,2,.2],
      ()=>[mx+.55,my-.12,lerp(3.8,3.2,u),mx+.32,my-.08,3,.3],
      ()=>[lerp(.7,.95,u),.75,lerp(8.6,8.0,u),1.05,1.75,1,0],
      ()=>[hers.x-.5,hers.y-.35,lerp(3.9,3.5,u),hers.x-.22,hers.y-.36,2,.3],
      ()=>[1.2,lerp(.8,1.3,u),lerp(8.4,9.2,u),1.05,1.65,3,0]
    ][n]()
  }}
}

/* ---------- Парковка Lidl: «Бус фарер!» ---------- */
// Приезжает автобус 60, водитель выходит, бьёт проигравшего в лицо, садится обратно и уезжает.
function terminus(root,world,i,color){
  const all=group(root),{all:coach,wheels,open,roll}=bus(all,i?-1:1),STOP=1.5,LANE=-1.95,PARK=1.45,HIT=3.1,GO=5.3,LAND=3.8
  // Водитель смотрит туда же, куда победитель: на проигравшего.
  const rig=fighter(group(world),1-i,color,'driver',true),body={id:1-i,player:{color},hero:'driver',hp:100,energy:0,guard:0,last:-9};rig.root.traverse(o=>{if(o.isMesh&&!o.material.transparent)o.castShadow=true})
  const mix=(a,b,k)=>a.map((v,j)=>lerp(v,b[j],k)),way=t=>t<GO?-19*(1-clamp(t/PARK))**2.1:21*clamp((t-GO)/1.75)**2;let hit=false,fell=false,wet=0
  return {root:all,hide:()=>{rig.root.visible=false},update({g,t,me,foe,hip,fx,x,s,D,calm,dt}){
    if(t<HIT)hit=false;if(t<LAND)fell=false;if(t<wet)wet=0
    const amp=calm?.4:1,off=way(t),moving=t<PARK||t>GO,brake=t>PARK?Math.exp(-(t-PARK)*5)*Math.sin((t-PARK)*16):0
    coach.visible=t<GO+1.75;coach.position.set(STOP+off,.02*(moving?twitch(t,43):twitch(t,60)*.4)*amp,LANE);coach.rotation.z=-.012*brake*amp+(t>GO?.01*Math.exp(-(t-GO)*2):0);roll(off);open(ramp(t,1.5,1.85)*(1-ramp(t,4.95,5.2)))
    if(dt&&moving&&t-wet>.05){wet=t;for(const w of wheels){const X=STOP+off+w.position.x;if(Math.abs(X)<9)for(let k=0;k<(calm?1:4);k++)fx.dust.spawn(x+s*X,.15,LANE+1.1,s*rnd(-2,1),rnd(1,2.8),rnd(.2,1.6),k%2?0xcfe6ff:0x9fc4e6,rnd(.08,.2),rnd(.35,.65),{fall:8,drag:.6,alpha:.75})}}
    // Проигравший машет автобусу, получает и летит кубарем.
    const fly=clamp((t-HIT)/(LAND-HIT)),down=ramp(t,HIT+.2,LAND),hail=ramp(t,.35,.6)*(1-ramp(t,1.6,1.9)),glad=ramp(t,1.9,2.2)*(1-ramp(t,2.7,2.9)),scared=ramp(t,2.7,2.95),slide=1-(1-clamp((t-LAND)/.5))**2
    me.z=.3;me.x=-2.5*fly-.45*slide*Number(t>LAND);me.ry=-.55*(1-fly)-.95*fly+(calm?0:2*pi*fly);me.rz=1.5*down;me.y=2.1*fly*(1-fly)*(calm?.6:1)*1.4-(hip-.42)*down
    const shake=t>HIT&&t<LAND
    me.act={yaw:-.2*hail,h:-.06*scared*(1-down),lean:.14*scared*(1-down)+.2*Number(shake),roll:shake?.2*twitch(t,20)*amp:0,nod:.05+.12*hail+.2*ramp(t,HIT-.02,HIT+.05)*(1-down),look:shake?.5:0,
      R:t>HIT?mix([.5+.3*twitch(t,21),.9,.7],[.1,.75,.7],down):mix(mix([.36,-.02,.46],[.1,1.5,1.0+.16*twitch(t,14)],hail),[.5,.85,.4],scared),
      L:t>HIT?mix([.4,1-.3*twitch(t,17),-.7],[.05,.3,-.75],down):mix(mix([.42,0,-.34],[.6,.45,-.5],glad),[.5,.8,-.3],scared),yell:t>.45&&t<1.5&&twitch(t,15)>-.2||t>2.75&&t<LAND+.1||t>4.35&&t<4.9,shut:t>HIT&&t<LAND+.5?.1:t>LAND?.6:1}
    if(down>0){me.act.rf=[.14,0,.3];me.act.lf=[.12+.3*Number(shake)*twitch(t,18),0,-.3]}
    if(!hit&&t>HIT){hit=true;fx.jolt(1);const y=hip+1.4;fx.puff(x,y,14,.9);fx.debris(x,y,.6,14,[0xffffff,0xffe45c,0xffb52e],[.13,.13,.05],1);fx.debris(x-s*.1,y-.2,.7,3,[0xffffff],[.08,.12,.07],1)}
    if(!fell&&t>LAND){fell=true;fx.jolt(.7);fx.puff(x-s*2.8,.2,16,1.1);if(!calm)for(let k=0;k<26;k++)fx.dust.spawn(x-s*2.8,.15,.4,s*rnd(-3,3),rnd(1.5,4),rnd(-1,2.4),k%2?0xcfe6ff:0x9fc4e6,rnd(.08,.2),rnd(.4,.8),{fall:9,drag:.5,alpha:.8})}
    // Победитель отошёл в сторону, смотрит и машет вслед.
    const X=lerp(D,Math.max(D,3.45),ramp(t,.4,1)),wave=ramp(t,5.35,5.6),wow=ramp(t,HIT,HIT+.12)*(1-ramp(t,3.9,4.2))
    foe.x=D-X;foe.z=.35*ramp(t,.4,1);foe.ry=-.45*ramp(t,.4,1);foe.act={...calmPose(),walk:t>.4&&t<1&&X>D+.1?1:0,gait:-X*3,look:0,lean:.12*wow,nod:.02+.05*wow,R:mix([.36,-.02,.46],[.05,1.45,1.05+.16*twitch(t,13)],wave),L:mix([.42,0,-.34],[.45,.95,-.3],wow),yell:wow>.4||t>5.45&&t<6.1&&twitch(t,16)>0}
    // Водитель.
    const seen=t>1.45&&t<5.2;rig.root.visible=seen;if(!seen)return
    const outside=ramp(t,1.85,2.5),back=ramp(t,4.25,4.9),here=outside*(1-back),lunge=ramp(t,HIT-.14,HIT)*(1-ramp(t,HIT+.3,HIT+.6)),cock=ramp(t,2.6,2.88)*(1-ramp(t,HIT-.14,HIT-.02)),dust=ramp(t,3.65,3.8)*(1-ramp(t,4.1,4.25)),tall=rig.hip
    const at=lerp(STOP,1.42,here)-.32*lunge+.1*cock,z=lerp(LANE-.1,.3,here),ry=t<3.5?lerp(-1.5,0,ramp(t,2.3,2.6)):lerp(-.55*dust,1.5,ramp(t,4.05,4.35)),step=here>0&&here<1,face=[at-.3,hip+1.36-tall,.0]
    body.walk=step?1:0;body.gait=here*5.5
    const act={walk:step?1:0,gait:here*5.5,h:-.08*cock-.05*lunge,yaw:.5*cock-.45*lunge,lean:.1*cock-.22*lunge-.12*Number(step),roll:0,nod:.02-.1*Math.max(0,tall-hip)*ramp(t,2.4,2.7),look:0,
      R:mix(mix(mix([.3,.02,.42],[-.75,.75,.62],cock),face,lunge),[.55,.42+.16*twitch(t,24),.1],dust),L:mix(mix([.3,.02,-.42],[.62,.6,-.3],Math.max(cock,lunge)),[.55,.42-.16*twitch(t,24),-.1],dust),yell:t>HIT-.2&&t<HIT+.35}
    if(cock+lunge>.02){act.rf=[-.4,0,.32];act.lf=[.42,0,-.3]}
    rig.update(body,g,x+s*at,{x:0,y:.42*(1-ramp(z,-1.15,-.55)),z,rx:0,ry,rz:0,scale:1,flat:0,act},aimAt('pasha',at));rig.root.updateMatrixWorld(true)
  },cam:t=>{
    const near=ramp(t,1.8,2.5)*(1-ramp(t,HIT+.02,HIT+.4)),low=ramp(t,HIT+.02,HIT+.5)*(1-ramp(t,4.6,5.3)),S=[1.1,2.7,11.2,.9,2.35],N=[.9,2.6,7.5,.75,2.2],L=[-.1,2.5,10.6,-.1,2.05],w=1-near-low
    return S.map((v,k)=>v*w+N[k]*near+L[k]*low)
  }}
}

/* ---------- Анастейша: «Свободная касса!» ---------- */
// Победитель лупит её двумя батонами, сверху падает тележка NETTO колёсами вверх. Он ставит её на колёса, засовывает туда Анастейшу и ногой отправляет вдаль.
function checkout(root,world,i){
  const all=group(root),flip=group(all),cart=group(flip,0,-1.3,0),SIZE=2.45,MID=1.32,HITS=[[1.0,1],[1.32,-1],[1.64,1],[1.94,-1],[2.36,0]],FALL=2.4,SKY=2.78,LAND=3.1,TURN=[3.85,4.4],PICK=[4.72,5.12],STUFF=5.32,KICK=6.1,HOME=-1.35,BACK=-1.15,crust=paint(0xc9813a,.7,0),pale=paint(0xf0cf94,.85,0),red=paint(0xd3141c,.35,.1),yellow=paint(0xffdd00,.4,.05)
  cart.rotation.y=pi;const frame=trolley(cart);frame.scale.setScalar(SIZE)
  // Красная ручка поверх синей и большие таблички с обоих бортов.
  link(cart,red,[-1.84,2.62,-.95],[-1.84,2.62,.95],.085)
  const face=texture((c,w,h)=>{c.fillStyle='#ffdd00';c.fillRect(0,0,w,h);c.fillStyle='#d3141c';c.fillRect(0,h*.86,w,h*.14);c.font='900 190px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('NETTO',w/2,h*.47,w-50)},768,256),print=new T.MeshBasicMaterial({map:face})
  for(const v of [-1,1]){const g=group(cart,.02,1.56,v*.95);g.rotation.y=v<0?pi:0;box(g,yellow,0,0,0,1.9,.62,.05,.02);const m=mesh(g,new T.PlaneGeometry(1.84,.56),print,0,0,.032);m.scale.x=i?-1:1}
  batch(frame);const spot=shadow(all,0,.02,0,3.9,2.4,.6)
  // Два батона: ноль там, где держат, тело вверх по Y.
  const loaf=()=>{const g=group(all),b=ball(g,crust,0,.72,0,.2,.88,.18);for(let k=0;k<5;k++){const cut=ball(g,pale,0,.2+k*.26,.135-.012*Math.abs(k-2),.13,.045,.06);cut.rotation.z=.5}return g},bread={R:loaf(),L:loaf()}
  const dir=new T.Vector3(),aim=new T.Vector3(),mix=(a,b,k)=>a.map((v,j)=>lerp(v,b[j],k)),fall={R:thrown(),L:thrown()},crumbs=[0xc9813a,0xf0cf94,0xe3a860]
  // Замах, удар и возврат для одной руки. Последний удар двумя сразу.
  const swing=(t,side)=>HITS.reduce((r,[at,w])=>{if(w&&w!==side)return r;const up=ramp(t,at-.26,at-.09)*(1-ramp(t,at+.12,at+.24)),hit=ramp(t,at-.1,at-.01);return up>r.up?{up,hit}:r},{up:0,hit:0})
  // Куда смотрит батон в кулаке, в координатах бойца: в стойке вверх, в замахе назад, в ударе вперёд.
  const loafWay=(t,v)=>{const {up,hit}=swing(t,v);dir.set(.42,1,v*.18);aim.set(lerp(-.5,1,hit),lerp(.9,.12,hit),lerp(v*.35,-v*.12,hit));return dir.lerp(aim,up).normalize().toArray()}
  const roll=t=>clamp((t-KICK)/1.15),ride=t=>[HOME-8.2*roll(t)**1.6,BACK+4.3*roll(t)**1.3]
  let done=0,landed=false,set=false,stuffed=false,kicked=false
  return {root:all,update({t,me,foe,hip,fx,x,s,D,g,calm,dt}){
    if(t<.3){done=0;landed=set=stuffed=kicked=false}
    const amp=calm?.4:1,tall=statures[g.fighters[1-i].hero],[cx,cz]=ride(t),turned=ramp(t,...TURN),lift=ramp(t,...PICK),tuck=ramp(t,PICK[1],STUFF),inside=t>STUFF,down=clamp((t-FALL)/.34)**1.5,bump=t>LAND?.06*Math.exp(-(t-LAND)*7)*Math.sin((t-LAND)*30):0
    // Анастейша: получает слева и справа, падает, лежит под тележкой, потом сидит в ней.
    const hurt=HITS.reduce((n,[at,w])=>t>at?n+(w||1)*Math.exp(-(t-at)*7):n,0),pain=Math.abs(hurt),flat=down*(1-lift),dizzy=ramp(t,1.1,2)*(1-down),sway=inside?.05*twitch(t,t>KICK?31:3)*amp:0
    me.rz=1.5*flat;me.x=lerp(-.16*ramp(t,1,2.3),cx+.1,lift);me.z=lerp(.1*down,cz,lift);me.y=-(hip-.42)*flat+lerp(0,1.62-hip+(1-tuck)*1.15,lift);me.ry=-.45*(1-lift)-1.05*lift
    me.act={yaw:-.35*hurt*(1-down),h:-.12*dizzy,lean:.1*pain*(1-down)+.12*sway,roll:.34*hurt*(1-down)+.1*dizzy*twitch(t,6)+sway,nod:.05-.1*pain,look:.5*hurt*(1-down),
      R:mix(mix(mix([.36,-.02,.46],[.55,.95,.45],ramp(t,.9,1.1)),[.15,.75,.7],down),t>KICK?[.35,1.45+.2*twitch(t,19),.75]:[.55,.62,.62],lift),L:mix(mix(mix([.42,0,-.34],[.5,.85,-.4],ramp(t,.9,1.1)),[.1,.3,-.75],down),t>KICK?[.35,1.45-.2*twitch(t,23),-.75]:[.55,.62,-.62],lift),
      yell:pain>.25||t>3.05&&t<3.7||lift>0&&t<STUFF+.2||t>KICK,shut:pain>.3?.2:down>.9&&t<SKY+.1?.3:1}
    if(down>0){me.act.rf=mix([.14,0,.3],[.12,hip-.3,.26],lift);me.act.lf=mix([.12,0,-.3],[.12,hip-.3,-.26],lift)}
    if(t>KICK+1.12){me.scale=0;me.x=-9;me.y=2.1;me.z=0} // тела уже нет, но крик слышен с края кадра, куда уехала тележка
    while(done<HITS.length&&t>HITS[done][0]){const w=HITS[done++][1],y=hip+1.45;fx.debris(x+s*.25,y,.5,w?12:26,crumbs,[.11,.08,.09],w?.8:1.3);fx.puff(x+s*.2,y,w?4:9,.5,0xf0d9a8);fx.jolt(w?.35:.8)}
    // Тележка: падает вверх колёсами, переворачивается, стоит, уезжает.
    const u=clamp((t-SKY)/(LAND-SKY)),q=roll(t);flip.visible=t>SKY&&q<1;spot.visible=flip.visible
    flip.position.set(cx,MID+8*(1-u*u)*Number(u<1)+Math.max(0,bump)+1.5*Math.sin(pi*turned)+(calm?0:.05*Math.abs(twitch(t,37))*Number(q>0)),lerp(0,cz,turned))
    flip.rotation.set(0,.5*ramp(q,0,.5),pi*(1-turned)+(u<1?.25*(1-u):bump)+(t>STUFF-.05?.05*Math.exp(-(t-STUFF)*6)*Math.sin((t-STUFF)*30):0)+(q>0?-.16*Math.exp(-q*5)+.02*twitch(t,33)*amp:0))
    spot.position.set(cx,.02,flip.position.z)
    if(!landed&&t>LAND){landed=true;fx.jolt(1);fx.puff(x+s*HOME,.2,20,1.3);fx.debris(x+s*HOME,.5,.6,10,[0xc4ccd6,0xffdd00,0xd3141c],[.1,.05,.05],.9)}
    if(!set&&t>TURN[1]){set=true;fx.jolt(.5);fx.puff(x+s*HOME,.15,10,.9)}
    if(!stuffed&&t>STUFF){stuffed=true;fx.jolt(.4);fx.debris(x+s*HOME,2.3,-.6,8,crumbs,[.1,.07,.08],.5)}
    if(!kicked&&t>KICK){kicked=true;fx.jolt(.9);fx.puff(x+s*.2,1.4,12,.8);fx.debris(x+s*.2,1.5,-.8,10,[0xffffff,0xffe45c],[.12,.12,.05],.8)}
    if(dt&&q>0&&q<1)for(let k=0;k<(calm?1:4);k++)fx.dust.spawn(x+s*(cx+rnd(-1.1,1.3)),.1,cz+rnd(-.6,.8),s*rnd(.5,4),rnd(.3,2),rnd(-.4,.6),k%2?0xffd27a:0xe8e2d8,rnd(.05,.16),rnd(.25,.5),{fall:6,drag:.6,alpha:.9})
    // Победитель.
    const go=[[.35,.85,D,1.95],[3.4,3.78,1.95,.95],[4.45,4.68,.95,.62],[STUFF+.08,STUFF+.4,.62,1.72],[KICK+.45,KICK+.8,1.72,Math.min(D,2.3)]];let X=D,walk=0;for(const [a,b,p,r] of go)if(t>a){X=lerp(p,r,ramp(t,a,b));walk=t<b?1:0}
    foe.x=D-X;foe.z=lerp(0,BACK,ramp(t,STUFF+.08,STUFF+.4))*(1-ramp(t,KICK+.45,KICK+.8));foe.ry=-.2*ramp(t,.15,.4)*(1-ramp(t,.6,.85))
    const act={...calmPose(),walk,gait:foe.x*3,look:0},hold=ramp(t,.12,.35)*(1-ramp(t,2.62,2.8)),head=hip+1.42-tall
    act.R=mix(act.R,[.86,.55,.6],hold);act.L=mix(act.L,[.84,.62,-.5],hold)
    for(const [c,v] of [['R',1],['L',-1]]){const {up,hit}=swing(t,v);act[c]=mix(act[c],mix([-.1,1.55,v*.75],[1.0,head-.05,v*.12],hit),up);act.lean=(act.lean??0)-.12*up*hit;act.yaw=(act.yaw??0)-v*.22*up*(hit-.4)}
    // Берётся за край, переворачивает, потом сгребает её и пихает внутрь.
    const grip=ramp(t,3.68,3.85)*(1-ramp(t,TURN[1]+.02,TURN[1]+.18)),rise=Math.sin(pi*clamp((t-TURN[0])/(TURN[1]-TURN[0])*.8)),bow=ramp(t,3.62,3.84)*(1-ramp(t,3.9,4.1))+ramp(t,4.5,4.7)*(1-ramp(t,PICK[0]+.05,PICK[1]-.08)),scoop=ramp(t,4.5,4.7)*(1-ramp(t,STUFF+.04,STUFF+.2))
    for(const [c,v] of [['R',1],['L',-1]]){act[c]=mix(act[c],[.95,lerp(-.55,1.35,rise),v*.42],grip);act[c]=mix(act[c],[1.0,lerp(-.75,1.75,lift)-1.15*tuck,v*.4],scoop)}
    act.h=-.38*bow;act.lean=(act.lean??0)-.36*bow-.22*tuck*scoop;act.nod=-.1*bow
    const wind=ramp(t,KICK-.32,KICK-.12)*(1-ramp(t,KICK+.12,KICK+.4)),boot=ramp(t,KICK-.1,KICK);if(wind>0){act.rf=[lerp(.2,lerp(-.55,1.35,boot),wind),lerp(.02,lerp(.5,1.5,boot),wind),.24];act.lean=.24*wind*boot-.08*wind;act.R=mix(act.R,[-.1,.7,.8],wind);act.L=mix(act.L,[.6,.7,-.7],wind)}
    act.yell=t>.3&&t<.9&&twitch(t,17)>0||t>2.1&&t<2.5||t>KICK-.35&&t<KICK+.5;foe.act=act
    if(t<2.66)act.hold={R:{r:.112,up:loafWay(t,1),bend:.95},L:{r:.112,up:loafWay(t,-1),bend:.95}};else if(grip>.4)act.hold={R:{r:.06,up:[0,0,-1]},L:{r:.06,up:[0,0,1]}};else if(scoop>.4)act.hold={R:{pose:'cup',palm:[.5,.8,0]},L:{pose:'cup',palm:[.5,.8,0]}}
  },after({t,own}){
    for(const [c,v] of [['R',1],['L',-1]]){
      const g=bread[c],toss=clamp((t-2.66)/.55),back=clamp((t-5.42)/.24)
      g.visible=t>.16&&toss<1||t>5.42&&t<KICK+1.12
      if(toss<1){g.scale.setScalar(1.12*ramp(t,.14,.34)+.001);const f=fall[c];f.go(g,()=>own.grips[c].put(g,-.03),toss,aim.copy(f.p).add(dir.set(1.2,6,0)),0,-9*toss*(v>0?1:.8))}
      // Батоны падают следом в тележку, как покупки.
      else{const q=ride(t);g.position.set(q[0]+(v>0?.78:-.82),lerp(6,1.35,back*back)+(back<1?0:.03*twitch(t,t>KICK?29:0)),q[1]+.12*v);g.rotation.set(0,0,-v*.24);g.scale.setScalar(1.12)}
    }
  },cam:t=>{
    const wide=ramp(t,2.42,2.95),near=ramp(t,.4,.95)*(1-wide),out=ramp(t,KICK,KICK+.6),S=[1.1,2.4,8.8,1.1,2.0],N=[1.0,2.5,7.2,.95,2.25],W=[-.25,2.5,9.3,-.3,2.0],O=[-.5,2.4,9.8,-.6,2.0]
    return S.map((v,k)=>lerp(v*(1-near-wide)+N[k]*near+W[k]*wide,O[k],out))
  }}
}

/* ---------- DiMos победил: «Гвоздь программы» ---------- */
// Ноут с той же программой, что на мониторе в «Домашней студии», наушники на гвоздях, пробел — и трек DiMos. Всё движение идёт по долям BEAT от PLAY,
// трек лежит в dimos.mp3, запускает его rave в sound.js, доля .48 с. Голова взрывается на BOOM, это бочка номер 12.
const PLAY=4.45,BEAT=.48,BOOM=PLAY+12*BEAT,TAKES=[0,1.05,2,2.75,4.05,4.75,6.86,8.15,9.12,10.61],NAILS=[2.98,3.32,3.66]
function headliner(root){
  const all=group(root),desk=group(all),lap=group(desk),dark=paint(0x23252e,.4,.35),steel=paint(0xc3c9d6,.22,.85),rubber=paint(0x171524,.55,.1),wood=paint(0x8a5a33,.6,.02),HIGH=1.12,LX=1.42,LZ=.75
  const shot=t=>{let n=0;while(n<TAKES.length-1&&t>=TAKES[n+1])n++;return n}
  // Диджейская стойка крест-накрест и ноутбук.
  for(const z of [-.36,.36]){link(desk,dark,[-.62,.03,z],[.62,HIGH-.05,z],.045);link(desk,dark,[.62,.03,z],[-.62,HIGH-.05,z],.045)}box(desk,dark,0,HIGH-.03,0,1.5,.06,.95,.03)
  lap.position.y=HIGH;box(lap,steel,0,.045,.0,1.5,.08,.98,.04);const lid=group(lap,0,.08,-.46);box(lid,steel,0,.5,-.03,1.56,1.0,.06,.04);box(lid,rubber,0,.5,.0,1.5,.94,.02,.02)
  const flat=(map,o={})=>new T.MeshBasicMaterial({map,...o}),SW=1.42,SH=.8,screen=group(lid,0,.51,.014)
  // Рабочий стол с ярлыком, потом поверх него раскрывается программа.
  mesh(screen,new T.PlaneGeometry(SW,SH),flat(texture((c,w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,'#1b3a8f');g.addColorStop(.55,'#7a2fa8');g.addColorStop(1,'#e2557f');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle='#0008';c.fillRect(0,h-34,w,34);for(let k=0;k<6;k++){c.fillStyle=['#7fd1ff','#ffd166','#8ef0a5','#ff8fa3','#c9b6ff','#fff'][k];c.beginPath();c.roundRect(w/2-120+k*42,h-28,24,22,6);c.fill()}
    c.fillStyle='#14161c';c.beginPath();c.roundRect(w/2-75,h/2-105,150,150,34);c.fill();['#e5484d','#f5a524','#3fb6a8','#5b8def','#b06ae0'].forEach((k,i)=>{const l=[44,90,120,78,36][i];c.fillStyle=k;c.beginPath();c.roundRect(w/2-54+i*23,h/2-30-l/2,15,l,7);c.fill()});c.fillStyle='#fff';c.font='900 38px Arial';c.textAlign='center';c.fillText('ТЕХНО.exe',w/2,h/2+92)},768,432)),0,0,0)
  const app=group(screen,0,0,.004),view=mesh(app,new T.PlaneGeometry(SW,SH),flat(project()),0,0,0),line=mesh(app,new T.PlaneGeometry(.012,SH*.9),flat(null,{color:0xffffff}),0,-.03,.004)
  const HUE=[0xe5484d,0xf5a524,0x3fb6a8,0x5b8def,0xb06ae0],meters=Array.from({length:14},(_,k)=>mesh(app,new T.PlaneGeometry(.07,1),flat(null,{color:HUE[k%5]}),-.6+k*.0925,0,.006))
  const arrow=group(screen,0,0,.012);{const o=new T.Shape();o.moveTo(0,0);o.lineTo(0,-.13);o.lineTo(.032,-.1);o.lineTo(.055,-.15);o.lineTo(.08,-.14);o.lineTo(.058,-.09);o.lineTo(.1,-.088);o.closePath();mesh(arrow,new T.ShapeGeometry(o),flat(null,{color:0xffffff}));const b=mesh(arrow,new T.ShapeGeometry(o),flat(null,{color:0x101010}),-.008,.014,-.002);b.scale.setScalar(1.25)}
  // Клавиатура: пробел отдельной кнопкой.
  const keys=mesh(lap,new T.PlaneGeometry(1.34,.44),flat(texture((c,w,h)=>{c.fillStyle='#8d93a1';c.fillRect(0,0,w,h);const R=['1234567890-=','ЙЦУКЕНГШЩЗХЪ','ФЫВАПРОЛДЖЭ\\','ЯЧСМИТЬБЮ.,/'];c.font='900 36px Arial';c.textAlign='center';c.textBaseline='middle';R.forEach((r,y)=>[...r].forEach((k,x)=>{const X=10+x*(w-20)/12,Y=8+y*(h-12)/4;c.fillStyle='#191b22';c.beginPath();c.roundRect(X+3,Y+3,(w-20)/12-8,(h-12)/4-9,9);c.fill();c.fillStyle='#e9ecf5';c.fillText(k,X+(w-20)/24,Y+(h-12)/8)}))},1024,336)),0,.088,-.17);keys.rotation.x=-pi/2
  const space=group(lap,0,.1,.24);box(space,rubber,0,0,0,.98,.05,.24,.025);const label=mesh(space,new T.PlaneGeometry(.8,.18),flat(texture((c,w,h)=>{c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff';c.font='900 84px Arial';c.fillText('ПРОБЕЛ',w/2,h*.54,w-30)},512,116),{transparent:true}),0,.027,0);label.rotation.x=-pi/2
  const finger=group(all);let skin=null
  // Наушники: чашки, дужка по мерке головы, гвозди.
  const phones=group(all),cups=[-1,1].map(q=>{const g=group(phones);g.rotation.z=-q*pi/2;tube(g,rubber,0,-.05,0,.33,.14,.3,32);tube(g,paint(0x2a2c3a,.3,.3),0,.09,0,.27,.16,.3,32);const ring=hoop(g,null,0,.175,0,.2,.03);ring.rotation.x=pi/2;const nail=group(g);tube(nail,steel,0,.28,0,.034,.62);tube(nail,steel,0,.6,0,.12,.05,.12,20);return {g,q,ring,nail}}),bow=mesh(phones,new T.BufferGeometry(),rubber);
  const neon=new T.MeshBasicMaterial({color:0x4feaff});for(const c of cups)c.ring.material=neon
  const waves=[0,1].map(()=>volna(all)),blast=volna(all,{kind:'rings',colors:[0xff1030,0xff7a5a,0xffffff]})
  const hammers=[-1,1].map(q=>{const g=group(all);tube(g,wood,0,.34,0,.05,.9);const h=group(g,0,.8,0);h.rotation.x=0;tube(h,dark,0,0,0,.15,.42,.15,20).rotation.x=pi/2;return {g,q}})
  // Кровь и свет.
  const {blood,stains,spill,dry,flow,used}=gore(all,260,80),pool=[0,1,2].map(()=>{const o=mesh(all,new T.CircleGeometry(1,40),stains.material,0,.014,0);o.rotation.x=-pi/2;return o}),stump=group(all),lens=glass(all,[[3.0,-.24,.09,.1],[3.68,.25,.05,.12],[BOOM+.02,-.16,.05,.24],[BOOM+.05,.17,.09,.2],[BOOM+.09,.04,-.08,.17]],[4.05,TAKES[9]+.9])
  ball(stump,blood,0,0,0,.2,.13,.2);for(let k=0;k<7;k++){const a=k*.9;ball(stump,blood,Math.cos(a)*.17,-.05-.04*(k%3),Math.sin(a)*.17,.055,.12+.03*(k%3),.055)}
  const veil=mesh(all,new T.PlaneGeometry(30,15),new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture((c,w,h)=>{const g=c.createRadialGradient(w/2,h*.5,0,w/2,h*.5,w*.4);g.addColorStop(0,'#c8c8c8');g.addColorStop(.3,'#6c6c6c');g.addColorStop(.7,'#1d1d1d');g.addColorStop(1,'#070707');c.fillStyle=g;c.fillRect(0,0,w,h)},512,256)}),0,2,-2.75)
  const RAYS=8,rays=Array.from({length:RAYS},(_,k)=>{const g=group(all,1.2,.1,-2.6);const o=mesh(g,new T.PlaneGeometry(.09,11),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),0,5.5,0);return {g,o}})
  const NEON=[0xff2f8f,0x27d8ff,0x8cff4a,0xffb52e,0x9a5bff].map(c=>new T.Color(c)),RED=new T.Color(0xe0061a),flashy=new T.Color(),shades=[0,1,2].map(()=>new T.Color())

  const palmAt=new T.Vector3(),v=new T.Vector3(),w=new T.Vector3(),dir=new T.Vector3(),UP=new T.Vector3(0,1,0),HEAD=new T.Vector3(0,2.6,0),NECK=new T.Vector3(0,2,0),NAIL=[-1,1].map(q=>new T.Vector3(q*1.2,2.6,0));const shaft={R:[0,1,0],L:[0,1,0]};let W=.62,H=.8,sized=false,swap=null,base=1,count=0,nails=0,burst=false,landed=false,rig=null,gone=null
  const drop=()=>{if(swap){for(const [o,m] of swap)o.material=m;swap=null}if(rig){rig.head.visible=true;rig.head.scale.setScalar(base);for(const e of rig.head.userData.eyes??[])e.scale.setScalar(1);rig=null}all.add(phones);phones.visible=false;sized=false;gone=null}
  const swellOf=t=>clamp((t-PLAY-.5)/(BOOM-PLAY-.5))
  return {root:all,hide:drop,update({t,g,me,foe,hip,fx,x,s,D,dt,calm}){
    if(t<.3){count=nails=0;burst=landed=false;if(used())dry();for(const o of [...waves,blast])o.hide()}
    const n=shot(t),amp=calm?.4:1,k=Math.floor((t-PLAY)/BEAT),f=(t-PLAY)/BEAT-k,on=t>=PLAY,kick=on?Math.exp(-f*4.5):0,odd=k%2?1:-1,mine=statures.dimos,swell=swellOf(t),dead=t>BOOM,FALL=PLAY+15*BEAT,q=clamp((t-FALL)/.42)**2
    /* соперник: держится за наушники и дёргает их в бит, всё отчаяннее */
    const front=[-.5,-.5,-1.22,-1.22,-1.22,-1.0,-1.2,-1.1,-1.2,-1.05][n],tug=kick*(.35+.65*swell)*amp,grope=dead?1-q:0
    me.ry=front;me.x=-.15*Number(dead)*(1-q);me.rz=1.5*q;me.y=-(hip-.42)*q;me.z=.2*q
    const y=1.3+(hip-1.3)*.05+.25*swell,z=W*(1+.45*swell)*.82+.1+.26*tug,hold=ramp(t,3.0,3.15),hands=(sgn)=>dead?[.25+.2*tug,(1.2+.16*twitch(t,9,sgn))*(1-q)+.1*q,sgn*(.42+.2*kick)]:n<3?[.42,.35+.25*ramp(t,2.1,2.4),sgn*.75]:[-.04,lerp(.5,y+.08*tug,hold),sgn*lerp(.8,z,hold)]
    me.act={yaw:0,h:(-.1*kick-.12*swell*(1-Number(dead))+.012*swell*twitch(t,60))*(1-q),lean:(-.06-.12*tug+(dead?.1*twitch(t,6):0))*(1-q),roll:(.2*tug*odd+(dead?.12*twitch(t,5):.03*swell*twitch(t,43)))*(1-q),nod:.16*tug-.04,look:.1*tug*odd,R:hands(1),L:hands(-1),grasp:n<3||dead?'open':'claw',yell:t>NAILS[0]&&!dead,shut:1}
    if(q>0){me.act.rf=[.14,0,.3];me.act.lf=[.14,0,-.3]}
    /* Дима: ноут, наушники, два молотка из-за спины, пробел, танцы */
    const behind=n===2||n===3,X=behind?.02:n===0?LX+lerp(1.5,1.12,ramp(t,.1,.5)):n===1||n===4?LX+1.5:LX+1.45,bent=ramp(t,.15,.4)*(1-ramp(t,.75,1.0));foe.x=D-X;foe.z=behind?-1.0:0
    foe.ry=behind?-pi/2:n===0?-.35:-.85;const hop=on&&!behind&&n!==4?Math.sin(pi*clamp((f-.12)/.88))*(calm?.12:.34):0;foe.y=behind?Math.max(.3,hip-mine+.8):hop
    if(n===0)foe.act={yaw:0,h:-.12*bent,lean:-.22*bent,nod:-.1*bent,R:[.9,lerp(1.25,.42,ramp(t,.1,.32))*ramp(t,0,.1)+.1,.42],L:[.9,lerp(1.25,.42,ramp(t,.1,.32))*ramp(t,0,.1)+.1,-.3],grasp:'open'}
    else if(behind){
      // Замах и удар: молотки ходят вместе.
      let wind=0;for(const h of NAILS)wind=Math.max(wind,ramp(t,h-.27,h-.1)*(1-ramp(t,h-.05,h)));const put=1-ramp(t,2.1,2.6),near=n===3||t>2.62?1:0
      foe.act={yaw:0,h:.02,lean:-.1+.08*wind,nod:.02-.1*(1-wind),R:near?[.72,HEAD.y-mine-foe.y-.6+.35*wind,lerp(1.32,1.5,wind)]:[1.0,HEAD.y-mine-foe.y+1.0*put,W+.22],L:near?[.72,HEAD.y-mine-foe.y-.6+.35*wind,-lerp(1.32,1.5,wind)]:[1.0,HEAD.y-mine-foe.y+1.0*put,-W-.22],grasp:near?'grip':'open',shut:near&&wind<.5?.8:1,yell:false,hold:near?{R:{r:.055,up:shaft.R},L:{r:.055,up:shaft.L}}:null};foe.act.wind=wind
    }else{
      const pump=.5+.5*Math.cos(f*2*pi);foe.act={yaw:.1*odd*kick*amp,h:-.16*kick*amp,lean:-.05+.05*pump,roll:.09*odd*(1-kick)*amp,nod:-.16*kick*amp+.05,look:0,R:[.55,1.25+.5*(1-pump),.6],L:k%4<2?[.4,.35+.15*pump,-.55]:[.3,1.2+.4*pump,-.6],grasp:'fist',yell:on&&k%4===3}
      if(on)foe.act.rf=[.1+.05*odd,hop>.02?.12:0,.3]
    }
    if(t>g.reveal-.3)foe.act.grasp=null
    /* ноут и экран */
    desk.position.set(LX,drop0(t),LZ);desk.rotation.y=s*-.12*Number(n===0||n>4);desk.scale.setScalar(ramp(t,.02,.12)+.001);desk.scale.x*=s;desk.visible=n<2||n===4||n===5||n===7||n===9;lid.rotation.x=lerp(1.5,-.2,ramp(t,.45,.85))
    const open=ramp(t,1.5,1.72);app.visible=open>.01;app.scale.setScalar(open*(1+.03*kick)+.001);arrow.visible=n===1;const go=ramp(t,1.08,1.36);arrow.position.set(lerp(.55,.02,go),lerp(-.28,.06,go)-.02*(t>1.38&&t<1.46?1:0),.012)
    line.position.x=on?-.55+((t-PLAY)/(BEAT*16)%1)*1.24:-.55;meters.forEach((o,j)=>{const a=on?(.12+.5*kick*(1-j/22)+.1*Math.abs(twitch(t,11+j*1.7))):.03;o.scale.y=a*.8;o.position.y=-SH/2+a*.4;o.visible=t>1.7})
    space.position.y=.1-.035*(t>PLAY-.02&&t<PLAY+.16?1:0);label.material.color.set(on&&f<.6?0x7dffb0:0xffffff)
    finger.visible=n===4&&!!skin;const press=ramp(t,4.2,PLAY)*(1-ramp(t,PLAY+.14,PLAY+.32));finger.position.set(LX+s*.05,lerp(1.95,HIGH+.145,press),LZ+.27);finger.rotation.set(-.5,0,-.32)
    /* свет в бит */
    const col=NEON[((k%5)+5)%5],party=on&&n>4;veil.visible=n>1&&n!==4;veil.position.set([0,0,0,0,0,1,0,2,0,1][n],2.3,-2.75);veil.material.opacity=party?.8:.9;veil.material.color.copy(party?flashy.copy(col).lerp(RED,n===6||n===8?swell*.8:0).multiplyScalar(lerp(.45,1,calm?.5:kick)):flashy.setRGB(.55,.3,.62))
    rays.forEach(({g:o,o:m},j)=>{o.visible=party;o.rotation.z=(j-(RAYS-1)/2)*.27+.2*twitch(t,2.2,j%2?1:-1);m.material.color.copy(NEON[(j+Math.max(0,k))%5]);m.material.opacity=(calm?.25:.2+.55*kick)*(j%2===(Math.max(0,k)%2)?1:.4)})
    neon.color.copy(on?col:NEON[1])
    /* удары */
    while(nails<NAILS.length&&t>NAILS[nails]){nails++;fx.jolt(.6);for(const p of NAIL){fx.spray(w.set(x+s*p.x,p.y,p.z),s*Math.sign(p.x),calm?3:7,0xffd27a,.5);for(let j=0;j<9;j++)spill(v.copy(p).multiplyScalar(1).setX(p.x*.8),Math.sign(p.x)*rnd(.3,2.4),rnd(.4,2.6),rnd(.2,1.8),rnd(.025,.055))}}
    while(count<18&&t>PLAY+count*BEAT){fx.jolt(n===4?.25:.28+.2*swell);if(!calm&&!dead)fx.light(w.set(x+s*(count%2?2.6:.2),2.8,1.3),NEON[count%5].getHex(),1.8);if(count>5&&!dead)for(const q2 of [-1,1])for(let j=0;j<3;j++)fx.dust.spawn(x+s*q2*W,HEAD.y+.1,.1,s*q2*rnd(1,2.4),rnd(.6,1.6),rnd(0,.5),0xffffff,rnd(.08,.16),.6,{drag:.8,alpha:.8});if(dead&&!landed)for(let j=0;j<16;j++)spill(NECK,rnd(-.8,.8),rnd(2.2,4.2),rnd(-.4,.9),rnd(.035,.07));count++}
    if(dead&&!burst){burst=true;fx.jolt(1.2);fx.flash?.(w.set(x+s*HEAD.x,HEAD.y,HEAD.z+.3),3,0xff5a6a);fx.light(w,0xff2030,4);fx.ring(w,2.6,0xff3046,.5,false);for(let j=0;j<150;j++){const a=rnd(0,2*pi),e=rnd(-.7,1.3),r=rnd(1.5,5.5);v.copy(HEAD);v.x+=Math.cos(a)*.2;v.y+=rnd(-.3,.3);spill(v,Math.cos(a)*r,e*r*.8+1.4,Math.sin(a)*r*.7+1,rnd(.035,.12))}fx.debris(w.x,w.y,w.z,18,[0xd4061c,0xff5a6a,0xa80416],[.14,.12,.12],1)}
    if(!landed&&t>FALL+.42){landed=true;fx.puff(x-s*1.4,.2,18,1.2);fx.jolt(.8)}
    if(dt>0){if(landed&&t<FALL+2)for(let j=0;j<2;j++)spill(NECK,-rnd(.4,1.6),rnd(.3,1.4),rnd(-.2,.6),rnd(.03,.05));flow(dt)}
    const wet=ramp(t,BOOM+.3,BOOM+1.2),big=ramp(t,FALL+.4,FALL+1.5);pool.forEach((o,j)=>{const L=j===0?-(hip+.75):[0,-.7,.45][j],r=(j===0?.95*big:.42*wet)+.001;o.visible=dead;o.position.set(L,.012+j*.001,j===0?.55:.6-.2*j);o.scale.set(r*1.2,r*.75,1)})
  },after({t,s,x,g,rig:own0,own,local,hands,dt}){
    const n=shot(t);rig=own0;const h=rig.head
    if(!skin){skin=own.hand.userData.pose.flesh.children.find(o=>o.isMesh).material;const f=tube(finger,skin,0,.4,0,.075,.75,.09);ball(finger,skin,0,.03,0,.075,.08,.075);f.castShadow=true}
    if(!sized&&t<TAKES[4]){
      // Мерка головы вместе с причёской, кепкой или капюшоном: наушники садятся поверх.
      sized=true;base=h.scale.x;h.updateWorldMatrix(true,true);const ray=new T.Raycaster(),seen=o=>{for(let p=o;p&&p!==h;p=p.parent)if(!p.visible)return false;return true},meet=(a,b)=>{const p=h.localToWorld(v.set(...a)),d=h.localToWorld(w.set(...b)).sub(p).normalize();ray.set(p.clone(),d.clone());return ray.intersectObjects(h.children,true).find(c=>c.object!==phones&&c.object.isMesh&&!c.object.material.transparent&&seen(c.object))}
      const side=[-1,1].map(q=>meet([q*4,-.02,0],[0,-.02,0])).filter(Boolean).map(c=>Math.abs(h.worldToLocal(c.point).x)),top=meet([0,5,-.02],[0,0,-.02]);W=clamp(Math.max(...side,.5),.5,1.05);H=clamp(top?h.worldToLocal(top.point).y:.75,.55,1.2)
      h.add(phones);phones.position.set(0,0,0);phones.rotation.set(0,0,0);phones.scale.setScalar(1);bow.geometry.dispose();bow.geometry=new T.TubeGeometry(new T.CatmullRomCurve3([[-W-.12,.1],[-W-.12,H*.5],[-W*.72,H+.0],[0,H+.14],[W*.72,H+.0],[W+.12,H*.5],[W+.12,.1]].map(([a,b])=>new T.Vector3(a,b,-.02))),40,.075,10)
      // Копии красок, чтобы покраснела только эта голова.
      const twins=new Map();swap=[];const red=[];h.traverse(o=>{let p=o,skip=false;while(p&&p!==h){if(p===phones||h.userData.eyes?.includes(p))skip=true;p=p.parent}if(skip||!o.isMesh||!o.material?.isMeshStandardMaterial)return;const m=o.material;if(!twins.has(m)){const c=m.clone();c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;twins.set(m,c);red.push([c,m.color.clone(),m.emissive.clone(),m.emissiveIntensity])}swap.push([o,m]);o.material=twins.get(m)});swap.red=red
    }
    phones.visible=n>1;const k=Math.floor((t-PLAY)/BEAT),f=(t-PLAY)/BEAT-k,on=t>=PLAY,kick=on?Math.exp(-f*4.5):0,sw=swellOf(t),dead=t>BOOM,big=1+.5*sw*sw+.12*sw+.09*kick*(.3+sw)*Number(!dead)
    if(!dead&&swap){h.visible=true;h.scale.setScalar(base*big);for(const [c,color,glow,power] of swap.red){c.color.copy(color).lerp(RED,.82*sw);c.emissive.copy(glow).lerp(RED,.35*sw);c.emissiveIntensity=lerp(power,.6+.5*kick,sw)}for(const e of h.userData.eyes??[]){e.scale.setScalar(1+.3*sw+.1*kick*sw);if(on)e.userData.squint?.(1)}}
    if(t<BOOM){
      local(h.getWorldPosition(HEAD));local(h.localToWorld(NECK.set(0,-.42,0)));phones.position.y=1.7*(1-ramp(t,2.15,2.6));const deep=NAILS.reduce((a,b)=>a+ramp(t,b-.01,b+.03)/3,0),pull=on?.16*kick*(.4+sw):0
      cups.forEach(({g:c,q,nail},j)=>{c.position.set(q*(W+.06+pull),0,0);nail.visible=t>2.7;nail.position.y=lerp(.42,-.26,deep);local(NAIL[j].set(0,.62,0).applyMatrix4(nail.matrixWorld))})
    }else{
      // Головы больше нет: чашки разлетаются с гвоздями, дужка улетает вверх.
      if(!gone){gone=phones.getWorldScale(new T.Vector3()).x;h.visible=false;all.attach(phones);phones.position.copy(HEAD);phones.rotation.set(0,0,0);phones.scale.set(gone,gone,gone)}
      h.visible=false;const a=t-BOOM,floor=-HEAD.y/gone+.32;cups.forEach(({g:c,q})=>{const y=3.2*a-4.6*a*a;c.position.set(q*(W+Math.min(a,1.4)*2.4),Math.max(floor,y),.5*Math.min(a,1.2));c.rotation.z=-q*pi/2-q*Math.min(a,1.4)*7});bow.position.set(0,Math.max(floor,5*a-4.6*a*a),.6*Math.min(a,1.3));bow.rotation.x=Math.min(a,1.35)*8
      local(own0.head.localToWorld(NECK.set(0,-.4,0)))
    }
    stump.visible=dead;stump.position.copy(NECK);stump.rotation.z=1.5*clamp((t-PLAY-15*BEAT)/.42)**2
    // Молотки в обеих руках.
    const act=ramp(t,2.62,2.72)*Number(n===2||n===3);hammers.forEach(({g:o,q},j)=>{o.visible=act>.01;if(!o.visible)return;const arm=Math.abs(hands.R.x-NAIL[j].x)<Math.abs(hands.L.x-NAIL[j].x)?'R':'L',near=local(own.grips[arm].at(palmAt));let wind=0;for(const b of NAILS)wind=Math.max(wind,ramp(t,b-.27,b-.1)*(1-ramp(t,b-.05,b)));o.position.copy(near);dir.copy(NAIL[j]).sub(near);dir.x+=q*.08;dir.normalize().lerp(w.set(q*.35,1,.15).normalize(),wind*.85).normalize();shaft[arm]=[dir.z,dir.y,dir.x];o.quaternion.setFromUnitVectors(UP,dir);v.set(0,0,1).applyQuaternion(o.quaternion);o.children[1].rotation.set(0,Math.atan2(1,0)*1,0);o.scale.setScalar(1.05)})
    // Волны звука: на общих планах из ноута в обе стороны, на крупных из чашек. Перед взрывом они чаще и краснее, на взрыве один большой круг.
    const wide=n===5||n===7||n===9,fast=!dead&&t>PLAY+8*BEAT,thump=on?Math.exp(-(fast?f*2%1/2:f)*BEAT*9):0,end=1-ramp(t,PLAY+16.4*BEAT,PLAY+17.4*BEAT),tone=[neon.color,NEON[(Math.max(0,k)+2)%5],NEON[(Math.max(0,k)+4)%5]].map((c,j)=>shades[j].copy(c).lerp(RED,dead?0:sw*sw*.85))
    waves.forEach((o,j)=>{const q=j?1:-1;if(!on||n===4||!wide&&dead||end<.01){o.hide();return}
      o.show({t,within:all,from:wide?[LX+q*.72,HIGH+.62,LZ-.75]:[HEAD.x+q*(W*big+.12),HEAD.y-.05,-.35],to:wide?[LX+q*5.6,HIGH+1.35,-1.1]:[HEAD.x+q*4.4,HEAD.y+.1,-.7],width:wide?1.15:.95,travel:.2,beat:thump,power:end*(.7+.3*thump),color:tone,push:j?0:.5+.5*sw})})
    const after=t-BOOM;if(dead&&after<1.1)blast.show({t,within:all,from:[HEAD.x,HEAD.y,-.5],dir:[0,0,1],size:lerp(1.2,5,1-(1-clamp(after/.5))**2),travel:.3,beat:Math.exp(-after*4),power:1-ramp(after,.45,1.1),push:1});else blast.hide()
    lens(t,s,this.cam(t))
  },cam(t){
    const n=shot(t),u=ramp(t,TAKES[n],TAKES[n+1]??12.7),hy=Math.min(HEAD.y,3.4)
    return [
      ()=>[1.5,2.3,8.6,1.35,1.8,0],
      ()=>[LX-.05,1.95,lerp(3.35,2.85,u),LX,1.68,1,.3],
      ()=>[.25,hy+.1,lerp(6.6,6.0,u),.05,hy-.05,2],
      ()=>[.1,hy+.05,lerp(5.2,4.6,u),0,hy+.02,3],
      ()=>[LX+.12,2.45,lerp(2.75,2.6,u),LX,HIGH+.22,1,LZ+.05],
      ()=>[1.35,2.2,lerp(9.4,8.8,u),1.35,2.0,2],
      ()=>[.15,hy-.1,lerp(5.5,4.9,u)+(W-.6)*1.6,0,hy+.02,3],
      ()=>[2.1,1.7,lerp(6.4,5.9,u),2.75,2.3,1],
      ()=>[.1,hy-.05,lerp(5.6,5.3,u)+(W-.6)*2.2,0,hy+.08,2],
      ()=>[lerp(.9,.7,u),2.2,lerp(9.2,9.8,u),lerp(1.0,.7,u),1.75,3]
    ][n]()
  }}
}
// Ноут на стойке падает на место и подпрыгивает.
const drop0=t=>drop(t+.06,.32)


/* ---------- добивают DiMos: «На фейдеры!» ---------- */
// Идея Вовы, 28 декабря: слева дека, справа дека, по центру микшер с четырьмя фейдерами. Дима лежит поперёк: голова на первом, ноги на последнем, тело на двух средних.
// Победитель по одному двигает фейдеры от ног к голове, каждый увозит свой кусок, а головой он играется вверх-вниз, как диджей. Голова живая: это настоящая голова бойца, снятая с тела ровно по шее.
// Всё стоит на долях музыки: beatAt(n) — когда звучит n-я доля. Ход вверх по пульту (к победителю) — минус, к зрителю — плюс.
const beatAt=n=>1.2+n*.48,PULLS=[beatAt(4),beatAt(7),beatAt(10)],TEAR=beatAt(13),FLING=beatAt(24),LANDED=beatAt(25)+.12,SWAY=.85
// Что делает голова: [доля, куда]. Те же доли лежат в cues.js, там к ним привязан звук.
const STROKES=[[13,-1],[15,1],[16,-1],[17,1],[17.5,-1],[18,1],[19,-1],[19.5,.1],[20,-1],[20.5,1],[21,-1],[21.5,1],[22,-.2],[22.25,.8],[22.5,-.2],[22.75,.8],[23,1]].map(([n,z])=>[beatAt(n),z*SWAY])
function faders(root){
  const all=group(root),desk=group(all),CX=.95,CZ=1.0,HY=1.86,TILT=1.05,dark=paint(0x1c1e27,.7,.1),steel=paint(0xaab1c0,.35,.5),black=paint(0x0b0b10,.7,0),deckTop=paint(0x5a5f78,.75,.1),PINK=0xff2f8f
  const LAND=1.05,SPLAT=LAND+.3,HIP=.6,LIE=.62,BIG=1.25,SLOT=[1.62,.6,-.36,-1.52],WIDTH=[1.12,.84,1.0,1.24],COL=[0x35d06a,0xffb52e,0x27d8ff,0xff2f5f],NAMES=['НОГИ','ТАЗ','ГРУДЬ','ГОЛОВА'],BAR=-2.45,ROD=.5 // BAR и ROD — где у бегунка ручка, за которую берётся победитель
  // Пульт: микшер по центру, деки по бокам, круто наклонён к зрителю.
  box(desk,dark,0,-.22,0,4.7,.44,4.0,.08);box(desk,deckTop,0,-.02,0,4.76,.05,4.06,.02);for(const q of [-1,1]){box(desk,dark,q*3.76,-.28,0,2.7,.4,3.4,.1);box(desk,deckTop,q*3.76,-.09,0,2.74,.04,3.44,.02)}
  const base=group(all,CX,0,CZ-.45);box(base,black,0,.3,0,8.2,.6,1.3,.08)
  const write=(txt,w,h,col='#fff',bg=null)=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture((c,W,H)=>{if(bg){c.fillStyle=bg;c.beginPath();c.roundRect(2,2,W-4,H-4,H*.22);c.fill()}c.fillStyle=col;c.font=`900 ${H*.78|0}px Arial`;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,W/2,H*.55,W-14)},w,h)}),signs=[]
  const label=(g,txt,x,y,z,w,h,col,bg)=>{const o=mesh(g,new T.PlaneGeometry(w,h),write(txt,Math.round(w*300),Math.round(h*300),col,bg),x,y,z);o.rotation.x=-pi/2;signs.push(o);return o}
  // Пластинки.
  const PLATE=3.76,decks=[-1,1].map(q=>{const g=group(desk,q*PLATE,-.02,.05);tube(g,steel,0,0,0,1.28,.06,1.3,56);const disc=group(g,0,.06,0);tube(disc,black,0,0,0,1.2,.05,1.2,64);const face=mesh(disc,new T.CircleGeometry(1.19,64),new T.MeshStandardMaterial({roughness:.6,map:texture((c,w)=>{const m=w/2;c.fillStyle='#0d0d13';c.fillRect(0,0,w,w);for(let r=m*.36;r<m;r+=5){c.strokeStyle=(r/5|0)%2?'#22232f':'#13141b';c.lineWidth=2.4;c.beginPath();c.arc(m,m,r,0,7);c.stroke()}for(const a of [.4,.4+pi]){const k=c.createConicGradient(a-.22,m,m);k.addColorStop(0,'#9aa6d800');k.addColorStop(.035,'#aab6e870');k.addColorStop(.07,'#9aa6d800');c.fillStyle=k;c.beginPath();c.arc(m,m,m,0,7);c.fill()}c.fillStyle=q<0?'#ff2f8f':'#27d8ff';c.beginPath();c.arc(m,m,m*.34,0,7);c.fill();c.fillStyle='#fff';c.textAlign='center';c.font='900 64px Arial';c.fillText('DiMos',m,m-18);c.font='900 32px Arial';c.fillText(q<0?'сторона А':'сторона Б',m,m+52)},512,512)}),0,.03,0);face.rotation.x=-pi/2;tube(disc,steel,0,.07,0,.035,.12)
    const arm=group(g,q*1.14,.18,-1.25);tube(arm,steel,0,0,0,.11,.3);link(arm,steel,[0,.1,0],[-q*.42,.03,1.0],.035);box(arm,PINK,-q*.44,.0,1.06,.12,.09,.2,.02);return {g,disc,face,q}})
  // Ручки каналов крутятся вместе со своим фейдером. Над деками экраны с волной, по краям неон.
  const knobs=SLOT.map((x,k)=>[0,1].map(j=>{const g=group(desk,x+WIDTH[k]*(j?.27:-.27),.05,-1.74);tube(g,black,0,.03,0,.12,.1,.135,20);tube(g,paint(COL[k],.35,.05),0,.09,0,.085,.05,.095,20);box(g,lit(0xffffff),0,.12,-.05,.022,.012,.07);return g}))
  const strip=texture((c,w,h)=>{c.fillStyle='#070912';c.fillRect(0,0,w,h);for(let k=0;k<w/6;k++){const a=h*.44*Math.abs(Math.sin(k*pi*6/w*8)*Math.cos(k*1.7))*(.35+.65*Math.abs(Math.sin(k*.21)))+3;c.fillStyle=['#ff2f8f','#ffb52e','#4feaff'][k/9%3|0];c.fillRect(k*6,h/2-a,4,a*2)}},768,96);strip.wrapS=T.RepeatWrapping
  const screens=[-1,1].map(q=>{const g=group(desk,q*PLATE,.3,-1.82);box(g,dark,0,0,-.04,1.9,.62,.08,.04);g.rotation.x=-.45;const map=strip.clone();map.repeat.x=.6;map.needsUpdate=true;mesh(g,new T.PlaneGeometry(1.76,.48),new T.MeshBasicMaterial({map}),0,0,.006);return map})
  const neon=new T.MeshBasicMaterial({color:PINK});box(desk,neon,0,-.12,2.02,4.6,.05,.03);for(const q of [-1,1])box(desk,neon,q*PLATE,-.17,1.73,2.54,.05,.03)
  const beams=Array.from({length:7},(_,k)=>{const g=group(all,CX,1.0,-2.55),o=mesh(g,new T.PlaneGeometry(.13,10),new T.MeshBasicMaterial({color:[PINK,0x4feaff,0xffb52e][k%3],transparent:true,opacity:.3,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),0,5,0);o.castShadow=false;return {g,o}})
  // Четыре цветные дорожки со шкалой, на каждой бегунок во всю ширину куска тела и подпись снизу.
  const rails=SLOT.map((x,k)=>{const W=WIDTH[k],tone=new T.Color(COL[k]);box(desk,paint(tone.clone().multiplyScalar(.2).getHex(),.8,0),x,.008,-.02,W*.97,.02,3.2,.01);box(desk,black,x,.022,-.02,.14,.03,3.1,.01);for(let j=0;j<11;j++)for(const q of [-1,1])box(desk,steel,x+q*W*.38,.022,-1.45+j*.29,j%5?.12:.2,.012,.022,.002);label(desk,NAMES[k],x,.035,1.76,Math.min(W*1.0,1.02),.32,'#fff','#'+COL[k].toString(16).padStart(6,'0'))
    const cap=group(desk,x,0,0);box(cap,paint(COL[k],.35,.05),0,.15,0,W*.88,.22,1.0,.05);box(cap,lit(0xffffff),0,.265,.44,W*.72,.02,.05);for(const q of [-1,1]){link(cap,steel,[q*.17,.2,-.45],[q*.17,ROD-.05,-1.0],.036);link(cap,steel,[q*.17,ROD-.05,-1.0],[q*.17,ROD,BAR],.036)}link(cap,paint(COL[k],.4,.05),[-.27,ROD,BAR],[.27,ROD,BAR],.075);for(const q of [-1,1])ball(cap,steel,q*.27,ROD,BAR,.09);return {cap,x,k}})
  const HUE=[0x35ff7a,0x35ff7a,0x35ff7a,0xffd21f,0xff2a4a],lamps=[-1,1].flatMap(q=>Array.from({length:10},(_,j)=>({o:box(desk,new T.MeshBasicMaterial({color:HUE[j/2|0]}),q*2.29,.03,1.35-j*.27,.1,.05,.18,.01),j,q})))
  const {spill,dry,flow,used}=gore(all,360,90),smear=SLOT.map((x,k)=>{const o=mesh(desk,new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({color:0xb00618,roughness:.18,transparent:true,depthWrite:false,map:texture((c,w,h)=>{c.clearRect(0,0,w,h);c.fillStyle='#fff';for(let j=0;j<26;j++){const y=h*.06+rnd(0,h*.72);c.beginPath();c.roundRect(rnd(.04,.86)*w,y,rnd(8,30),rnd(.15,1)*(h*.94-y),14);c.fill()}},160,256)}),x,.042+k*.001,0);o.rotation.x=-pi/2;return o})
  const pool=[0,1,2,3].map(k=>{const o=mesh(desk,new T.PlaneGeometry(1,1),new T.MeshStandardMaterial({color:0xb80519,roughness:.12,transparent:true,depthWrite:false,map:texture((c,w,h)=>{c.fillStyle='#fff';c.beginPath();for(let j=0;j<=60;j++){const a=j/60*2*pi,q=w*(.33+.07*Math.sin(a*3+k)+.05*Math.sin(a*5+k*2)+.03*Math.sin(a*9));c.lineTo(w/2+Math.cos(a)*q,h/2+Math.sin(a)*q)}c.fill();for(let j=0;j<9;j++){const a=j*.7+k,q=w*(.42+.03*(j%3));c.beginPath();c.arc(w/2+Math.cos(a)*q,h/2+Math.sin(a)*q,w*(.012+.01*(j%3)),0,7);c.fill()}},256,256)}),0,.27+.002*k,0);o.rotation.x=-pi/2;return o})
  // Кровать: оси как у стоящего Димы, поэтому резать можно поперёк роста. Верх тела смотрит на левую деку. Кусков три: ноги, таз, грудь с руками и наушниками.
  const bed=group(desk,HIP,LIE,0);bed.rotation.z=pi/2;const CUTS=[-.34,.24],NECK=1.0,twin=slices(bed,3),meat=paint(0xc20a1e,.3,0),core=paint(0xff4a55,.3,0),bone=paint(0xfff3dc,.4,0)
  const stump=(g,y,r)=>{ball(g,meat,0,y,0,r,r*.3,r*.9);ball(g,core,0,y+r*.12,0,r*.68,r*.26,r*.6);tube(g,bone,0,y+r*.3,0,r*.24,r*.4)}
  stump(twin.parts[1],CUTS[1]-CUTS[0],.34);stump(twin.parts[2],NECK+.12-CUTS[1],.2)
  const raw=twin.parts.map(g=>[...g.children]) // срезы видно, только когда кусок поехал
  // Голова: на время сцены забираем её у бойца, потом возвращаем. Лицо живое, поэтому она орёт, жмурится и косится.
  const skull=group(desk),nest=group(skull),plug=group(skull);plug.rotation.z=-pi/2;stump(plug,.44*BIG,.2*BIG);const headAt=new T.Vector3(),headQ=new T.Quaternion(),headS=new T.Vector3(),was={},M=new T.Matrix4(),NOD=new T.Euler();let mine0=null
  const pad=new T.Group();pad.rotation.y=-pi/2 // оси тела: x — вперёд, y — к макушке
  const grab=rig=>{const h=rig.head;h.updateWorldMatrix(true,false);M.copy(pad.matrixWorld).invert().multiply(h.matrixWorld).decompose(headAt,headQ,headS);was.parent=h.parent;was.p=h.position.clone();was.q=h.quaternion.clone();was.s=h.scale.clone();mine0=h;headQ.setFromRotationMatrix(M.makeBasis(new T.Vector3(0,0,-1),new T.Vector3(-1,0,0),new T.Vector3(0,1,0)));headS.set(Math.abs(headS.x),headS.y,headS.z)} // лицом вверх, макушкой к левой деке
  const give=()=>{if(!mine0)return;was.parent.add(mine0);mine0.position.copy(was.p);mine0.quaternion.copy(was.q);mine0.scale.copy(was.s);mine0=null}
  // Жилы между кусками: тянутся, истончаются и рвутся.
  const cords=[0,1,2].flatMap(k=>Array.from({length:6},(_,j)=>({o:mesh(desk,new T.CylinderGeometry(1,1,1,8),[meat,core][j%2],0,0,0),k,a:j*1.05+k,j}))),ya=new T.Vector3(),yb=new T.Vector3(),UP=new T.Vector3(0,1,0)
  const wave=[0,1].map(()=>volna(all,{colors:[PINK,0xffb52e,0x4feaff]})),pulse=volna(all,{kind:'rings',colors:[0xff1030,0xffb52e,0xffffff]})
  const v=new T.Vector3(),w=new T.Vector3(),HEADAT=new T.Vector3(),GR=new T.Vector3(),GL=new T.Vector3();let took=false,k0=0,turns=0,landed=false,off=false,down1=false,owed=0,jet=0,sparks=0,mist=0,smoke=0,drip=0,bound=0
  const ALONG=[-SWAY,SWAY,-SWAY],TUG=.13,SPREAD=[-.12,0,.14] // SPREAD — на сколько кусок отъезжает вдоль тела, чтобы между ними было видно пульт
  // В конце фейдеры сами прыгают в такт, как эквалайзер: party(k,t) — добавка к месту куска.
  const party=(k,t)=>ramp(t,LANDED+.2,LANDED+.7)*(.62*Math.sin((t-LANDED)*2*pi/.96+k*2.1)-ALONG[k]*.75)
  const track=t=>{let z=0;if(t<TEAR)return -TUG*2*ramp(t,TEAR-.4,TEAR-.04);z=-TUG*2;STROKES.forEach(([at,to],k)=>{if(t<=at)return;const gap=(STROKES[k+1]?.[0]??FLING)-at;z=lerp(z,to,ramp(t,at,at+Math.min(.22,gap*.92)))});return t>FLING?lerp(z,-SWAY,ramp(t,FLING,FLING+.13)):z}
  const place=(k,t)=>k===3?track(t):lerp(Math.sign(ALONG[k])*TUG*ramp(t,PULLS[k]-.4,PULLS[k]-.04),ALONG[k],ramp(t,PULLS[k],PULLS[k]+.2))+party(k,t)
  // Руки победителя: у каждой свой путь, [начало, конец, куда]. Правая рука на экране справа: ноги и грудь. Левая: таз и голова. Между ними шаг вбок.
  const STEP=[beatAt(7)+.45,beatAt(10)-.55],SHOULDER=HY+2.08,bar=(k,t,out)=>out.set(SLOT[k],ROD,place(k,t)+BAR).applyMatrix4(desk.matrix),tmp=new T.Vector3()
  const paths={R:[[1.55,1.95,(t,px,o)=>o.set(px+.6,SHOULDER-.35,-.2)],[2.1,2.6,(t,px,o)=>bar(0,t,o)],[3.75,4.15,(t,px,o)=>o.set(px+.7,SHOULDER-.1,-.2)],[5.0,5.5,(t,px,o)=>bar(2,t,o)],[6.55,7.0,(t,px,o)=>o.set(px+.68,SHOULDER+.8,-.42)]],
    L:[[1.55,1.95,(t,px,o)=>o.set(px-.6,SHOULDER-.35,-.2)],[3.5,4.0,(t,px,o)=>bar(1,t,o)],[4.95,5.3,(t,px,o)=>o.set(px-.65,SHOULDER-.1,-.2)],[6.3,6.8,(t,px,o)=>bar(3,t,o)]]}
  const hold=(t,list)=>{let k=0;for(const [a,b] of list)k=Math.max(k,ramp(t,a-.12,a)*(1-ramp(t,b,b+.12)));return k}
  const last=t=>{let k=-1;while(k<STROKES.length-1&&t>STROKES[k+1][0])k++;return k}
  const reset=()=>{twin.clear();give();took=false}
  return {root:all,stay:true,HEADAT,GR,GL,hide(){if(used())dry();if(took)reset()},update({t,me,foe,hip,fx,x,s,D,dt,calm,g,i}){
    if(t<.3){k0=turns=bound=0;landed=off=down1=false;owed=jet=0;if(used())dry();if(took)reset();for(const o of [...wave,pulse])o.hide()}
    const amp=calm?.4:1,mine=statures[g.fighters[1-i].hero],rise=ramp(t,.08,.42),down=t>LAND,cut=down&&twin.ready&&t>SPLAT,beat=(t-1.2)/.48,kick=t>1.2?Math.exp(-(beat-Math.floor(beat))*4.5):0
    desk.position.set(CX,lerp(-3.4,HY,rise)+.05*twitch(t,60)*(1-rise)*rise*4,CZ);desk.rotation.x=TILT;base.position.y=lerp(-3.4,0,rise);desk.updateMatrix();const at=(a,b,c,out)=>out.set(a,b,c).applyMatrix4(desk.matrix)
    for(const o of signs)o.scale.x=s
    const n0=last(t),scratching=t>TEAR&&t<FLING,hz=place(3,t),speed=clamp((place(3,t+.02)-place(3,t-.02))/.04/8,-1,1)
    for(const {disc,face,q} of decks){disc.rotation.y=-(t*2.6)+(scratching?.6*hz*q:0);face.scale.x=s}
    lamps.forEach(({o,j,q})=>{o.visible=j<(t<1.2?0:(.35+.65*kick)*(q<0?.92:1)*10)})
    rails.forEach(({cap,k})=>{cap.position.z=t>FLING&&k===3?lerp(-SWAY,.62*Math.sin((t-LANDED)*2*pi/.96+6.3),ramp(t,LANDED+.2,LANDED+.7)):place(k,t)})
    smear.forEach((o,k)=>{const from=k===3?TEAR:PULLS[k],on=t>from,z=k===3?0:ALONG[k]/2,len=k===3?.6+2.2*ramp(t,TEAR,beatAt(15)+.2):.6+SWAY*ramp(t,from,from+.2)+(t>LANDED?.9*ramp(t,LANDED+.2,LANDED+1.2):0);o.visible=on;o.scale.set(WIDTH[k]*.82,len,1);o.position.z=z})
    /* Дима: подняли над головой, швырнули на пульт, от удара он растянулся на все четыре фейдера */
    const X=CX+.1,held=ramp(t,.08,.52),fly=clamp((t-.68)/(LAND-.68)),hx=lerp(0,X,held),hy=lerp(hip,mine+2.05,held),hzz=lerp(0,-1.6,held);at(HIP,LIE-.12,0,v);const jump=down?0:.75*4*fly*(1-fly)
    me.x=down?v.x:lerp(hx,v.x,fly);me.y=(down?v.y:lerp(hy,v.y,fly)+jump)-hip;me.z=down?v.z:lerp(hzz,v.z,fly);me.rz=1.5*(down?1:held)+(down?.07:0);me.rx=TILT*fly;me.ry=down?0:-(calm?0:2*pi)*(1-fly)*held;me.scale=cut?.001:1
    // Лицо: перед рывком косится и дрожит, на рывке орёт. Когда голову гоняют, вверх — глаза на лоб и крик, вниз — жмурится и сжимает зубы.
    const next=[...PULLS,TEAR].find(q=>t<q+.75)??TEAR,since=t-next,wait=since<0,up=scratching&&hz<0,dizzy=ramp(t,LANDED,LANDED+.3)
    const yell=!cut?t>.1:t<TEAR+.75?since>-.06||[0,1,2].some(k=>t>PULLS[k]&&t<PULLS[k]+1.12):scratching?up:dizzy>.5?Math.sin(t*3)>.2:true,shut=!cut?1.1:t<TEAR?(since>-.1?1.2:.95+.1*twitch(t,31)*amp):scratching?(up?1.25:.12):dizzy>.5?.55+.35*Math.sin(t*5):1.2
    me.act={yaw:0,h:0,lean:0,nod:-.05,roll:0,look:0,R:[.2,.42,.92],L:[.2,.42,-.92],rf:[.05,.02,.24],lf:[.05,.02,-.24],grasp:'open',yell,shut}
    const kk=cut?lerp(1,BIG,ramp(t,SPLAT,SPLAT+.14))+.12*Math.sin(clamp((t-SPLAT)/.3)*pi)*(t<SPLAT+.3?1:0):1;bed.visible=cut;bed.scale.setScalar(kk);bed.position.y=LIE-.12*(1-ramp(t,SPLAT,SPLAT+.14))
    twin.parts.forEach((g,k)=>{g.visible=cut;for(const o of raw[k])o.visible=t>(k===2?PULLS[1]:PULLS[0]);const q=ramp(t,PULLS[k],PULLS[k]+.2);g.position.set(.03*kick*ramp(t,1.6,2),(k?CUTS[k-1]:CUTS[0])+SPREAD[k]*q,place(k,t)/kk);g.rotation.set(0,0,0);g.rotation.x=(t<PULLS[k]?.03*twitch(t,37+k*5)*ramp(t,PULLS[k]-.4,PULLS[k]-.1)*amp:0)+.1*Math.sin(clamp((t-PULLS[k])/.5)*3*pi)*(1-clamp((t-PULLS[k])/.5))})
    /* голова */
    skull.visible=cut&&!!mine0;plug.visible=t>TEAR
    if(mine0){
      const tear=ramp(t,TEAR,TEAR+.2),px=HIP-kk*headAt.y-.2*tear,py=bed.position.y+kk*headAt.x+.06*tear,stretch=scratching?.2*Math.abs(speed):0;let tilt=0,spin=0
      if(t<=FLING+.1)skull.position.set(px,py,kk*headAt.z+hz);else{const u=clamp((t-FLING-.1)/(LANDED-FLING-.1));spin=t>LANDED?(t-LANDED)*2.6:0;const cx=-PLATE;skull.position.set(lerp(px,cx,u),lerp(py,.62*BIG,u)+2.1*4*u*(1-u),lerp(-SWAY,.05,u));tilt=u<1?2*pi*u:0}
      skull.rotation.set(-tilt+(scratching?.32*speed*amp:0),-spin,0);skull.scale.set(1-stretch*.6,1-stretch*.3,1+stretch)
      const sh=wait&&t>next-.4?.035*twitch(t,43)*amp:0;skull.position.z+=sh
      // Косится вниз на свои ноги после каждого рывка, головой мотает.
      NOD.set(0,0,0);if(t<TEAR){const peek=[0,1,2].reduce((a,k)=>Math.max(a,ramp(t,PULLS[k]+.1,PULLS[k]+.3)*(1-ramp(t,PULLS[k]+1.05,PULLS[k]+1.25))),0);skull.rotation.z+=-.34*peek;skull.rotation.y+=.07*twitch(t,24)*peek*amp}
      skull.rotation.x+=dizzy*.1*Math.sin(t*5)*amp
    }
    /* победитель за пультом: берётся за ручку, тянет, пауза */
    const back=ramp(t,0,.52),up1=ramp(t,1.08,1.6),step=ramp(t,...STEP),fin=ramp(t,LANDED,LANDED+.35),dj=ramp(t,1.5,1.85)*(1-fin),groove=t>1.68?.5-.5*Math.cos((t-1.68)*2*pi/.96):0
    const px=lerp(D,lerp(X,CX+lerp(1.1,-.94,step),ramp(t,1.15,1.75)),back),high=SHOULDER-mine-.67,bob=(-.05*groove-.05*Math.sin(pi*step))*dj;foe.x=D-px;foe.ry=-pi/2*ramp(t,0,.52);foe.y=lerp(lerp(0,.25,back),high,up1);foe.z=lerp(lerp(0,-1.6,back),-.44,up1)
    const heave=ramp(t,.1,.5)*(1-ramp(t,.7,.95)),pulls=[...PULLS,TEAR,FLING],effort=pulls.reduce((a,b)=>Math.max(a,ramp(t,b-.22,b+.02)*(1-ramp(t,b+.22,b+.6))),0),ready=pulls.reduce((a,b)=>Math.max(a,ramp(t,b-.5,b-.12)*(1-ramp(t,b-.06,b+.08))),0),mixed=(a,b,q)=>a.map((o,j)=>lerp(o,b[j],q))
    // Из точки на арене в координаты кулака: вперёд, вверх, вбок.
    const arm0=(list,start,out)=>{let hand=start;for(const [a,b,go] of list){const q=ramp(t,a,b);if(q<=0)break;go(t,px,tmp);const lift=.16*Math.sin(pi*q);hand=mixed(hand,[tmp.z-foe.z-.06,tmp.y-foe.y-mine-bob+lift,tmp.x-px],q)}if(out)out.set(px+hand[2],foe.y+mine+bob+hand[1],foe.z+hand[0]+.06);return hand}
    let R=arm0(paths.R,[.3,lerp(.2,1.75,heave),.42],GR),Lh=arm0(paths.L,[.1,lerp(.2,1.75,heave),-.56],GL);const cheer0=.12*Math.sin((t-LANDED)*2*pi/.96);R=mixed(R,[0,1.6+cheer0,.88],fin);Lh=mixed(Lh,[0,1.6-cheer0,-.88],fin)
    const gripR=hold(t,[[2.55,3.8],[5.45,6.6]]),gripL=hold(t,[[3.95,5.0],[6.75,LANDED-.05]])
    foe.act={walk:t<.4||step>0&&step<1?1:0,gait:t*4,yaw:.14*(ramp(t,2.1,2.6)-ramp(t,3.6,4.1)*2+ramp(t,5.0,5.5)*2-ramp(t,6.3,6.8)*1.8)*dj,h:bob-.08*groove*fin,lean:-.2*ramp(t,.62,.8)*(1-ramp(t,.95,1.2))+(-.16-.12*ready+.3*effort)*dj,nod:.12*dj-.1*effort+(scratching?.12*groove:0),roll:-.07*Math.sin(pi*step)+.09*fin*Math.sin((t-LANDED)*pi/.96),look:0,R,L:Lh,hold:t>1.5&&t<LANDED?{R:gripR>.5?{r:.07,up:[0,0,-1]}:null,L:gripL>.5?{r:.07,up:[0,0,1]}:null}:null,grasp:fin>.5?'fist':'open',yell:t>.55&&t<1||effort>.55||t>beatAt(19)&&t<FLING||fin>.4,shut:1-.3*ready}
    /* удары и кровь */
    if(!landed&&down){landed=true;fx.jolt(.9);at(0,.4,.3,w);fx.puff(x+s*w.x,w.y,18,1.2)}
    const gash=(gx,gz,n,q)=>{for(let j=0;j<n*(calm?.4:1);j++){at(gx+rnd(-.1,.1),.6,gz+rnd(-.2,.2),w);spill(w,rnd(-1,1)*q*.55,rnd(.4,1)*q,rnd(.1,1)*q*.6,rnd(.022,.07))}}
    const seam=k=>HIP-kk*(k<2?CUTS[k]:NECK)
    while(k0<4&&t>[...PULLS,TEAR][k0]+.03){const k=k0++;fx.jolt((k===3?1:.75)*amp);gash(seam(Math.min(k,2)),0,k===3?120:80,k===3?5:4.2);if(k)gash(seam(Math.min(k,2)-1),0,30,3);if(!calm){at(seam(Math.min(k,2)),1.2,0,w);fx.light(w.setX(x+s*w.x),0xff2036,2.2)}}
    if(scratching&&n0>=turns){turns=n0+1;if(n0>0){fx.jolt(.3*amp);gash(SLOT[3]+.5,hz,22,3.2)}}
    if(!off&&t>FLING+.05){off=true;fx.jolt(1);gash(SLOT[3]+.3,-SWAY,60,4.6)}
    if(!down1&&t>LANDED){down1=true;fx.jolt(.7);at(-PLATE,.3,.1,w);fx.puff(x+s*w.x,w.y,10,.9);for(let j=0;j<30;j++)spill(w,rnd(-2,2),rnd(.8,2.6),rnd(-.6,1.6),rnd(.03,.08))}
    if(dt>0){
      if(t>PULLS[0]){owed+=dt*(calm?8:20);while(owed>1){owed--;const k=Math.random()*Math.min(3,k0)|0;gash(seam(k)+(k===2?.1:0),place(k,t),1.01,1.4)}}
      // Из шеи бьёт фонтан, на каждую долю сильнее.
      if(t>TEAR+.1){jet+=dt*(calm?24:120)*(.15+.85*kick);while(jet>1){jet--;at(seam(2)-.1,.6,place(2,t)+rnd(-.05,.05),w);spill(w,-rnd(.6,1.5)*(1+kick),rnd(1.8,3.2)*(.7+.5*kick),rnd(.2,1.1),rnd(.022,.06))}}
      flow(dt)}
    // Лужи на бегунках у срезов растут, пока кусок лежит.
    pool.forEach((o,k)=>{const from=[PULLS[0],PULLS[0],PULLS[1],PULLS[2]][k],n=[0,1,2,2][k];o.visible=cut&&t>from+.1;if(!o.visible)return;const q=.35+.75*ramp(t,from+.1,from+3);o.position.x=[seam(0)+.2,seam(0)-.22,seam(1)-.2,seam(2)+.12][k];o.position.z=place(n,t)+.18;o.scale.set(q,q*.9,1)})
    /* волны из дек */
    wave.forEach((o,j)=>{const q=j?1:-1,on=ramp(t,1.2,1.4)*(1-ramp(t,g.reveal-.5,g.reveal));if(on<.02){o.hide();return}at(q*3.4,.6,-1.2,w);o.show({t:scratching?t+.2*hz:t,within:all,from:[w.x,w.y+.3,-1.2],to:[w.x+q*3.4,w.y+1.5,-2.2],width:1.2,travel:.24,beat:Math.max(kick,Math.abs(speed)),power:on*(.6+.4*kick),color:t>TEAR?[0xff1a38,0xff9a3a,0xffe3c0]:[PINK,0xffb52e,0x4feaff],push:0})})
    knobs.forEach((q,k)=>q.forEach((g,j)=>{g.rotation.y=(j?1:-1)*(.7+2.0*place(k,t))}));screens.forEach((m,j)=>{m.offset.x=(t*.22+(scratching?hz*.08:0))*(j?1:-1)})
    const hot=t>TEAR;neon.color.set(hot?0xff1a38:PINK).multiplyScalar(.65+.5*groove);beams.forEach(({g:o,o:m},k)=>{o.rotation.z=(k-3)*.3+.13*Math.sin(t*1.7+k);m.visible=t>1.2;m.material.opacity=ramp(t,1.2,1.6)*(1-ramp(t,g.reveal-.6,g.reveal))*(.1+(calm?.08:.22)*groove*(k%2?1:.5))})
    /* жилы */
    for(const {o,k,a,j} of cords){const from=k===2?TEAR:PULLS[k],a0=k===2?PULLS[2]:from,z0=place(k,t),z1=place(k+1,t),limit=from+.22+.07*j,live=cut&&t>a0-.1&&t<limit+.22;o.visible=live;if(!live)continue
      const snap=ramp(t,limit,limit+.22),x0=seam(k),x1=k===2?x0-.12-(skull.position.x<x0?0:0):x0-.1,fat=k===2?.13:.2;ya.set(x0+.14,LIE+fat*Math.sin(a),z0+fat*Math.cos(a));yb.set(x1,LIE+fat*Math.sin(a+.5),z1+fat*Math.cos(a+.5));if(j%2)ya.lerp(yb,snap*.96);else yb.lerp(ya,snap*.96)
      const len=ya.distanceTo(yb)+.001,thick=.09/(1+1.1*Math.abs(z0-z1));o.position.copy(ya).add(yb).multiplyScalar(.5);o.quaternion.setFromUnitVectors(UP,yb.sub(ya).normalize());o.scale.set(thick,len,thick)}
    /* частицы: искры из дорожки, кровавая пыль, дым по краям пульта */
    if(dt>0){const spawn=(a,b,c,vx,vy,vz,col,size,life,o)=>{at(a,b,c,w);fx.dust.spawn(x+s*w.x,w.y,w.z,s*vx,vy,vz,col,size,life,o)},busyK=t<PULLS[0]?-1:t<PULLS[1]?0:t<PULLS[2]?1:t<TEAR?2:3,run=busyK<0||t>FLING+.2?0:busyK===3?Math.abs(speed):1-ramp(t,PULLS[busyK]+.12,PULLS[busyK]+.4)
      sparks+=dt*(calm?25:160)*run;while(sparks>1){sparks--;const z=place(busyK,t);spawn(SLOT[busyK]+(Math.random()<.5?-1:1)*WIDTH[busyK]*.46+rnd(-.06,.06),.12,z+rnd(-.5,.5),rnd(-1.6,1.6),rnd(1.2,3.8),rnd(.2,2.2),[0xfff2c0,COL[busyK],0xffb52e][Math.random()*3|0],rnd(.03,.075),rnd(.25,.6),{drag:.5,alpha:1,fall:7})}
      mist+=dt*(calm?5:22)*(t>PULLS[0]&&t<LANDED?1:0);while(mist>1){mist--;const k=Math.random()*Math.min(3,k0)|0;spawn(seam(k),.7,place(k,t),rnd(-.7,.7),rnd(.5,1.6),rnd(-.2,.6),0xc20a1e,rnd(.06,.16),rnd(.4,.8),{drag:1.2,alpha:.4})}
      const puff=[1.2,...PULLS,TEAR,beatAt(20),FLING].reduce((a,b)=>Math.max(a,t>b?1-ramp(t,b+.2,b+.45):0),0);smoke+=dt*(calm?20:110)*puff;while(smoke>1){smoke--;const q=Math.random()<.5?-1:1;spawn(q*5.0,.1,-1.5,q*rnd(.1,.6),rnd(4.5,7.5),rnd(-.4,.1),[0xffffff,0xd9ccff,0xffd6ea][Math.random()*3|0],rnd(.14,.34),rnd(.45,.8),{drag:1.6,alpha:.5})}
      if(t>LANDED+.1&&t<g.reveal){drip+=dt*(calm?10:46);while(drip>1){drip--;const a=rnd(0,2*pi);at(-PLATE+Math.cos(a)*.6,.25,.05+Math.sin(a)*.6,w);spill(w,-Math.sin(a)*2.1+Math.cos(a)*.9,rnd(.5,1.7),Math.cos(a)*1.6+rnd(0,.6),rnd(.025,.06))}}}
    if(scratching){at(SLOT[3],.1,hz,w);pulse.show({t,within:all,from:[w.x,w.y,w.z],dir:[0,Math.cos(TILT),Math.sin(TILT)],size:1.9,travel:.25,beat:Math.abs(speed),power:.45,push:.4})}else pulse.hide()
    at(skull.position.x,skull.position.y,skull.position.z,HEADAT)
  },after({t,rig}){
    if(!took&&t>LAND+.12&&t<4){took=true;rig.head.parent.parent.add(pad);pad.position.set(0,0,0);pad.updateWorldMatrix(true,false);v.copy(rig.head.getWorldPosition(v));pad.worldToLocal(v);pad.position.y=v.y-1.475;pad.updateWorldMatrix(true,false);grab(rig);twin.take(rig,pad,CUTS,{skip:rig.head,pick:(a,y,z)=>y>-.3&&Math.abs(z)>.4?2:undefined})}else if(took)twin.work(t>SPLAT-.05)
    // Пока тело ещё целое, голова остаётся на нём, потом переезжает на фейдер.
    if(mine0&&t>SPLAT){const h=mine0;if(h.parent!==nest)nest.add(h);nest.quaternion.copy(headQ);nest.scale.setScalar(bed.scale.x);h.position.set(0,0,0);h.quaternion.identity();h.scale.copy(headS)}
  },cam:()=>[1,3,10,1,2,0]}
}


/* ---------- съёмка: склейки, свет, фон ---------- */
// Сцена живёт по своему времени, а film показывает её как кино: замедляет, задерживает и режет на планы.
// warp в cues.js — пары [время фильма, время сцены], по ним же сдвигаются звуки и реплики.
// shots — [начало плана, занавес 0…1, камера(e,u)]; камера отдаёт глаз и точку взгляда [x,y,z,lx,ly,lz], u идёт от 0 до 1 за план.
// e.him и e.her — головы проигравшего и победителя в местах сцены. extra и late дописывают своё после сцены.
const curtain=(a,b,c)=>new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:texture((q,w,h)=>{const g=q.createRadialGradient(w/2,h*.5,0,w/2,h*.5,w*.36);g.addColorStop(0,a);g.addColorStop(.32,b);g.addColorStop(.68,c);g.addColorStop(1,'#030306');q.fillStyle=g;q.fillRect(0,0,w,h)},512,256)})
function film(make,key,{colors,shots,setup,light}){
  return (root,world,i,color)=>{
    const own=make(root,world,i,color),all=group(root),clock=warped(scenes[key].warp),veil=mesh(all,new T.PlaneGeometry(34,17),curtain(...colors),0,2.2,-2.9);veil.castShadow=false
    // Чёрные полосы и мягкая виньетка прямо на экране, поэтому камера им не нужна.
    const bars=mesh(all,new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{k:{value:0}},vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 p;uniform float k;void main(){float a=step(1.-.17*k,abs(p.y));gl_FragColor=vec4(0.,0.,0.,max(a,k*.42*smoothstep(.75,1.5,length(p))));}'}),0,0,0);bars.frustumCulled=false;bars.castShadow=false;bars.renderOrder=40
    const e={him:new T.Vector3(0,2.5,.1),her:new T.Vector3(3,2.5,.1),film:0,n:0,u:0},w=new T.Vector3(),more=setup?.(all,e,i)??{},end=scenes[key].reveal
    const look=t=>{let n=0;while(n<shots.length-1&&t>=shots[n+1][0])n++;e.n=n;e.u=clamp((t-shots[n][0])/((shots[n+1]?.[0]??end+1)-shots[n][0]));return shots[n]}
    return {root:own.root,wide:own.wide??.35,stay:own.stay,hide(){own.hide?.();more.hide?.()},update(c){
      const t=e.film=c.t;Object.assign(e,{D:c.D,hip:c.hip,s:c.s,calm:c.calm,own,c});c.t=clock(t);if(c.dt)c.dt*=clamp((clock(t+.02)-clock(t-.02))/.04)
      own.update(c);const [,dim]=look(t);more.update?.(c,e)
      veil.visible=dim>0;veil.material.opacity=dim*(1-ramp(t,end-.5,end));bars.material.uniforms.k.value=ramp(t,.05,.4)*(1-ramp(t,end-.55,end-.1));bars.visible=bars.material.uniforms.k.value>0
      const L=light?.(e);if(L&&!c.calm)c.fx.light(w.set(c.x+c.s*L[0],L[1],L[2]),L[3],L[4])
    },after(c){own.after?.(c);if(c.rig.head)c.local(c.rig.head.getWorldPosition(e.him));if(c.own.head)c.local(c.own.head.getWorldPosition(e.her));more.after?.(c,e)
      const to=this.cam(0,c);veil.position.set(to[3],to[4],more.back??-2.9);more.lens?.(e.film,c.s,to)
    },cam(){const p=look(e.film)[2](e,e.u);return [p[0],p[1],p[2],p[3],p[4],e.n?1+(e.n-1)%3:0,p[5]??0]}}
  }
}
// Портрет: камера чуть сбоку от лица и медленно подъезжает. a — куда сдвинуться, far — с какого расстояния.
const portrait=(who,a,b,far,near,dy=0)=>(e,u)=>{const p=e[who];return [p.x+a,p.y+b,p.z+lerp(far,near,u),p.x+dy,p.y,p.z]}
// Павел: ящик падает с неба, свёрток летит прямо в камеру, из щели смотрят глаза, рука просит выпустить.
const parcel=film(fragile,'pashaFatal',{colors:['#c98a12','#6b3d08','#1c0e04'],
  shots:[
    [0,0,(e,u)=>[-.6,.5,lerp(8.4,7.4,u),-.75,lerp(2.3,1.9,u)]],
    [1.05,.93,portrait('her',-.55,-.25,3.7,3.1)],
    [1.8,.93,portrait('him',.45,-.05,3.7,2.9)],
    [2.65,.55,(e,u)=>[.9,1.0,lerp(7.6,6.8,u),.45,1.65]],
    [3.4,.8,(e,u)=>[-.35,.9,lerp(5.6,5.0,u),.35,1.2]],
    [3.95,.9,(e,u)=>[.5,.75,lerp(4.4,3.7,u),.12,.62]],
    [4.55,.35,(e,u)=>[-2.0,1.0,lerp(4.7,4.3,u),.25,1.25]],
    [5.2,.8,(e,u)=>[-1.0+.1*e.s,1.72,lerp(3.5,2.9,u),-2.12,1.72]],
    [6.45,.6,(e,u)=>[-1.3,1.45,lerp(4.4,3.9,u),-1.95,1.45]],
    [7.35,.3,(e,u)=>[-.2,.8,lerp(8.2,9.4,u),-.55,1.9]]],
  light:e=>e.n===1||e.n===2?[e.n===1?e.her.x-1.2:1.4,3.2,2.2,0xffc046,.4]:null,
  setup(all,e){
    const {spill,dry,flow,used,stains}=gore(all,200,60),w=new T.Vector3(),mess=mesh(all,new T.CircleGeometry(1,36),stains.material,-2.1,.02,.35);mess.rotation.x=-pi/2
    const lens=glass(all,[[2.98,.24,.07,.13],[3.68,-.25,-.06,.12],[5.95,.24,.08,.13]],[3.4,3.95,6.45]);let beats=0,owed=0
    return {hide:dry,lens,update({t,dt,foe,me,calm},{n}){
      if(t<.3){beats=0;if(used())dry()}
      if(n===1&&foe.act){foe.act.shut=.62;foe.act.nod=-.05;foe.act.R=[.62,.92,.12];foe.act.L=[.62,.92,-.12];foe.act.lean=-.05;foe.ry-=.35}
      // Хрустнул — брызнуло, забил в щель — потекло.
      const marks=[1.24,1.86,2.44,3.3,3.76,4.22],many=[30,34,26,10,26,34];while(beats<6&&t>marks[beats]){const b=beats++;for(let j=0;j<many[b]*(calm?.4:1);j++){const a=rnd(0,2*pi),v=rnd(.8,3.4);b<3?spill(w.set(Math.cos(a)*.3,[1.3,.95,.55][b],.4),Math.cos(a)*v,rnd(.3,2.6),rnd(.1,2),rnd(.025,.07)):spill(w.set(-2.1+rnd(-.35,.35),1.7,.12),rnd(-1.2,1.6),rnd(0,1.9),rnd(.8,2.6),rnd(.025,.06))}}
      if(dt&&t>4.2){owed+=dt*(calm?9:34);while(owed>1){owed--;spill(w.set(-2.1+rnd(-.42,.42),1.44,.08+rnd(0,.1)),0,-.2,.1,rnd(.03,.055))}}
      if(dt)flow(dt);const wet=ramp(t,4.4,6);mess.visible=wet>0;mess.scale.set(.95*wet+.001,.5*wet+.001,1)
    }}
  }})
// Вовико: люк, крупно у микрофона, силуэт в лучах, волна в лицо, кровь из уха, последний хлопок. Время не трогаем: песня идёт по-настоящему.
const encore=film(concert,'vovikoFatal',{colors:['#a02a86','#471052','#120420'],
  shots:[
    [0,.35,(e,u)=>[1.7,1.0,lerp(9.6,8.8,u),1.9,2.0]],
    [1.0,.6,(e,u)=>[e.stage-.7,.8,lerp(7.6,6.6,u),e.stage-.1,1.85]],
    [2.12,.85,(e,u)=>[e.him.x+.25,e.him.y-.15,lerp(5.0,4.6,u),e.him.x,e.him.y-.12]],
    [2.6,.85,(e,u)=>[.25,e.him.y+.2,lerp(7.9,7.3,u),.05,e.him.y+.78]],
    [3.62,.4,(e,u)=>[1.6,.9,lerp(9.4,9.0,u),1.8,2.0]],
    [4.35,.75,(e,u)=>[e.stage-1.0,1.5,lerp(6.6,6.0,u),e.stage-.35,2.15]],
    [5.6,.9,(e,u)=>[e.stage-1.3,2.15,lerp(4.9,4.3,u),e.stage-.35,2.4]],
    [6.95,.45,(e,u)=>[1.9,.7,lerp(9.0,8.4,u),1.8,2.05]],
    [8.2,.9,portrait('him',.35,-.1,4.9,4.2,.02)],
    [9.15,.45,(e,u)=>[1.3,.7,lerp(9.6,8.8,u),1.6,2.1]],
    [10.98,.9,portrait('him',-.35,-.05,4.8,4.3,.02)],
    [11.64,.85,(e,u)=>[e.stage-1.6,1.3,lerp(5.4,5.0,u),e.stage-.45,2.4]],
    [12.28,.92,portrait('him',.3,-.1,4.6,4.0,.02)],
    [12.85,.55,(e,u)=>[2.6,1.0,lerp(8.0,7.2,u),1.9,2.15]],
    [14.0,.9,(e,u)=>[e.stage-1.4,1.9,lerp(4.7,3.9,u),e.stage-.4,2.5]],
    [15.05,.5,(e,u)=>[.6,.6,lerp(8.2,9.4,u),.8,2.0]]],
  setup(all,e){
    // Прожекторы над сценой бьют в такт.
    const rays=Array.from({length:6},(_,j)=>{const g=group(all,(j-2.5)*1.7+1.6,6.4,-1.9),o=mesh(g,new T.CylinderGeometry(.06,.75,8,20,1,true),new T.MeshBasicMaterial({color:[0xff4fb0,0x5a7dff,0xffc24a][j%3],transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),0,-4,0);o.castShadow=false;return {g,o,j}})
    const hits=BEATS.map(b=>b+SONG),lens=glass(all,[[8.29,-.26,.09,.15],[8.93,.27,-.05,.16],[11.08,-.27,-.06,.15],[12.36,.25,.08,.2],[12.42,-.28,.03,.17]],[9.15,11.64,12.85]);e.stage=3.7
    return {lens,update({t,calm}){
      e.stage=Math.max(e.D,3.7);const hit=hits.reduce((m,a)=>t>=a?Math.max(m,Math.exp(-(t-a)*5)):m,0),on=ramp(t,POOFED,POOFED+.2)*(1-ramp(t,15.9,16.6))
      for(const {g,o,j} of rays){g.rotation.z=(j-2.5)*.1+.3*Math.sin((t-SONG)*(calm?.8:2.2)+j*1.3);o.material.opacity=on*(.05+.16*hit*((j+Math.floor(t*2.33))%2?1:.45))}
    }}
  },light:e=>[2,3,8,10,12].includes(e.n)?[1.6,2.8,2,0xff7ad0,.36]:[1,5,6,11,14].includes(e.n)?[e.stage-1.3,3,2.2,0xffc890,.34]:null})
// Янчик: горшок из-под земли, полёт, вода крупно, росток пробивает макушку, цветок раскрывается в лучах.
const garden=film(planting,'yanchikFatal',{colors:['#e0a63a','#5e6a1e','#0f2412'],
  shots:[
    [0,.25,(e,u)=>[.75,.55,lerp(8.9,9.2,u),.45,lerp(2.75,3.0,u)]],
    [1.0,.85,(e,u)=>[e.him.x+.35,e.him.y+.1,lerp(4.4,3.6,u),e.him.x+.05,e.him.y-.12]],
    [1.75,.85,portrait('her',-.75,-.3,4.6,3.8,-.35)],
    [2.6,.7,(e,u)=>[1.5,2.15,lerp(5.3,4.7,u),.7,2.1]],
    [3.6,.92,(e,u)=>[e.him.x+.3,e.him.y+.75,lerp(4.4,3.7,u),e.him.x,e.him.y+.42]],
    [4.75,.9,(e,u)=>[e.him.x-.4,e.him.y+.7,lerp(5.4,4.6,u),e.him.x,e.him.y+1.35]],
    [5.9,.35,(e,u)=>[.7,.9,lerp(8.6,10.2,u),.95,2.75]]],
  light:e=>e.n===1||e.n===4?[1.3,4,2,0xffe08a,.36]:e.n===2?[e.her.x-1,3,2.4,0xffd090,.36]:null,
  setup(all,e){
    // Солнечные лучи за цветком.
    const sun=group(all),beam=new T.MeshBasicMaterial({color:0xffdf7a,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});for(let k=0;k<14;k++){const a=k/14*2*pi,g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,Math.cos(a-.1)*9,Math.sin(a-.1)*9,0,Math.cos(a+.1)*9,Math.sin(a+.1)*9,0],3));mesh(sun,g,beam,0,0,0).castShadow=false}
    const lens=glass(all,[[1.02,-.24,.08,.15],[1.1,.26,-.07,.12]],[1.75],['#7a5030','#4c2f1c','#2c190e']),{spill,dry,flow,used}=gore(all,120,30),w=new T.Vector3();let burst=false,rain=0
    return {lens,hide:dry,update({t,dt,foe,me,fx,x,s,calm},{n,film:f}){
      if(t<.3){burst=false;rain=0;if(used())dry()}
      if(n===2&&foe.act){foe.act.nod=.02;foe.act.shut=.85;foe.ry-=.5}
      if(n===4&&me.act){me.act.nod-=.1;me.act.yell=t>2.55;me.act.shut=1;me.act.roll=calm?0:.05*twitch(f,43)*(1-ramp(t,2.7,2.9));me.act.yaw=0}
      if(!burst&&t>2.56){burst=true;fx.jolt(.6);for(let j=0;j<(calm?14:44);j++){const a=rnd(0,2*pi),v=rnd(.5,2.1);spill(w.set(e.him.x+Math.cos(a)*.12,e.him.y+.5,e.him.z+.1),Math.cos(a)*v,rnd(1.2,3.6),Math.sin(a)*v*.6+.3,rnd(.022,.055))}fx.debris(x+s*e.him.x,e.him.y+.5,.2,10,[0x4a3122,0x57b45a],[.08,.07,.05],.5)}
      if(dt)flow(dt)
      sun.position.set(e.him.x,e.him.y+1.6,-1.6);sun.rotation.z=f*.18;beam.opacity=.17*ramp(f,4.9,5.4)*(1-ramp(f,7.4,8.2));sun.visible=beam.opacity>0
      // Дождь из лепестков.
      if(dt&&n===6&&f>rain){rain=f+(calm?.4:.09);fx.debris(x+rnd(-3,3.5),rnd(4.6,5.4),rnd(-.8,1),2,petals,[.15,.1,.02],.25)}
    }}
  }})
// Разминает кулаки, соперник в ужасе, удары, апперкот снизу, вид с пола, добивание сбоку, укол себе, замах, лоб крупно, карман, камера телефона, общий план.
const lips=film(filler,'albinaFatal',{colors:['#ff5f9c','#8c1650','#22051a'],
  shots:[
    [0,.8,portrait('her',-.35,-.15,4.3,3.8,-.02)],
    [.6,.8,portrait('him',.35,.05,3.9,3.4,.06)],
    [1.12,.2,(e,u)=>[1.0,1.95,lerp(6.6,6.0,u),.75,2.05]],
    [PUNCH[3][0]-.14,.15,(e,u)=>[.5,.8,lerp(7.2,8.0,u),.1,1.95]],
    [3.7,.5,(e,u)=>[e.own.LAID.x-.75,.5,2.5,e.her.x-.25,lerp(1.75,1.6,u)]],
    [4.45,.3,(e,u)=>[e.own.LAID.x+.7,1.3,lerp(6.6,6.0,u),e.own.LAID.x+.45,1.4]],
    [5.45,.9,(e,u)=>[e.her.x-.12,e.her.y-.08,e.her.z+lerp(3.7,2.8,u),e.her.x+.12,e.her.y-.14]],
    [7.35,.6,(e,u)=>[e.own.LAID.x+.3,1.45,lerp(6.2,5.4,u),e.own.LAID.x+.35,1.35]],
    [8.18,.8,(e,u)=>[e.own.LAID.x+.05,1.6,lerp(4.7,4.0,u),e.own.LAID.x+.16,1.24]],
    [9.3,.3,(e,u)=>[e.own.LAID.x+.9,1.35,lerp(5.2,4.5,u),e.own.LAID.x+.45,1.2]],
    [LIVE,0,e=>selfie(e.film,e.own.LAID,e.own.HER)],
    [SAVED,.55,(e,u)=>[e.own.LAID.x+.95,1.5,lerp(5.4,6.0,u),e.own.LAID.x+.55,1.2]]],
  light:e=>e.n===0||e.n===6?[e.her.x-.8,2.6,2.6,0xffd9ea,.36]:e.n===1?[1.2,3,2.4,0xffe0ea,.3]:e.n===10?[e.own.LAID.x+.4,2.4,3.6,0xffffff,.2]:null,
  setup(all){return {lens:glass(all,[[PUNCH[0][0]+.03,.28,.1,.1],[PUNCH[3][0]+.05,-.27,.12,.15],[PUNCH[3][0]+.1,.3,-.04,.12],[POUND[0]+.02,-.24,.1,.17],[POUND[1]+.02,.27,-.06,.2],[POUND[2]+.03,-.28,.08,.13],[POUND[4]+.03,.26,.11,.18],[STAB+.02,-.29,-.05,.12]],[PUNCH[3][0]-.14,3.7,4.45,5.45,8.18])}}})

const mob=film(friends,'yanchikDoom',{colors:['#a8642a','#472010','#0f0807'],
  shots:[
    [0,.6,portrait('her',-.4,-.25,4.2,3.6,-.1)],
    [.9,.55,(e,u)=>[-1.9,.5,lerp(7.2,6.6,u),-3.4+1.2*u,1.75]],
    [2.0,.8,portrait('him',1.2,-.1,4.8,4.1)],
    [2.85,.25,(e,u)=>[1.0,1.0,lerp(8.6,7.8,u),.75,1.85]],
    [3.6,.8,(e,u)=>[.75,1.6,lerp(5.4,5.0,u),.45,1.85]],
    [4.05,.93,portrait('him',1.3,-.15,4.0,3.6,.12)],
    [4.75,.7,(e,u)=>[1.2,.55,lerp(6.6,6.0,u),.65,2.0]],
    [5.15,.9,(e,u)=>[e.him.x+1.4,e.him.y-.25,lerp(4.7,4.1,u),e.him.x+.3,e.him.y-.1]],
    [5.92,.9,(e,u)=>[1.0,1.3,lerp(5.4,6.0,u),.3,2.6]],
    [6.98,.9,portrait('her',-.7,-.15,4.4,3.7,-.3)],
    [7.9,.93,(e,u)=>[e.him.x+1.3,e.him.y+.05,lerp(4.9,4.2,u),e.him.x+.3,e.him.y+.12]],
    [9.0,.92,portrait('him',1.1,-.1,3.9,3.3,.02)],
    [9.8,.7,(e,u)=>[e.feet.x+.5,.4,lerp(4.4,4.0,u)+e.feet.z,e.feet.x-.35,.62]],
    [10.7,.25,(e,u)=>[-.4,lerp(1.0,1.4,u),lerp(9.4,10.2,u),lerp(-.9,.2,u),1.9]]],
  light:e=>[2,5,7,10,11].includes(e.n)?[1.6,3.2,2.2,0xffc79a,.36]:e.n===0||e.n===9?[e.her.x-1.2,3,2.2,0xffc79a,.36]:null,
  setup(all,e){
    e.feet=new T.Vector3();const lens=glass(all,[[4.24,-.26,.09,.17],[4.56,.27,-.05,.15],[5.32,-.28,-.06,.14],[5.48,.25,.1,.17],[5.64,-.1,.16,.13],[6.3,.26,.1,.18],[8.6,-.3,.1,.13]],[4.75,5.92,6.98,9.0])
    return {lens,update({me}){e.feet.set(me.x??0,0,me.z??0)}}
  }})

// Павел: вентилятор выкатывают, рубильник ногой, щёки трепещут, холод крупно, шея вспыхивает, падение в замедлении.
const gale=film(draught,'pashaDoom',{colors:['#4fa6d8','#1c4a78','#07121f'],
  shots:[
    [0,0,(e,u)=>[.2,.55,lerp(8.6,7.8,u),1.7,lerp(2.1,1.8,u)]],
    [.95,.75,(e,u)=>[1.0,1.0,lerp(5.4,4.6,u),2.5,1.75]],
    [1.75,.9,portrait('him',.55,-.15,4.1,3.3,.05)],
    [2.65,.55,(e,u)=>[.2,1.0,lerp(7.6,6.8,u),1.05,1.9]],
    [3.35,.94,(e,u)=>[e.him.x+.75,e.him.y-.55,lerp(3.7,2.9,u),e.him.x+.05,e.him.y-.42]],
    [4.35,.9,portrait('him',.5,-.1,4.0,3.5,.05)],
    [5.1,.5,(e,u)=>[-1.0,.7,lerp(7.4,6.6,u),-.35,lerp(2.05,1.1,u)]],
    [6.35,.2,(e,u)=>[.2,.8,lerp(8.4,9.6,u),.6,1.8]]],
  light:e=>e.n===2||e.n===5?[1.7,3,2.2,0x9fdcff,.36]:e.n===4?[1.0,2.4,2,0xff6a4a,.4]:null,
  setup(all,e){
    // Больное место: красный пульс и молнии из шеи.
    const sore=group(all),hot=new T.MeshBasicMaterial({color:0xff2a1c,transparent:true,opacity:0,depthTest:false,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),rings=[0,1,2].map(()=>{const o=mesh(sore,new T.RingGeometry(.8,1,40),hot.clone(),0,0,0);o.renderOrder=12;o.castShadow=false;return o})
    const zap=new T.Shape([[0,0],[.1,.3],[.02,.3],[.14,.72],[-.08,.36],[.0,.36],[-.09,0]].map(p=>new T.Vector2(...p))),bolts=Array.from({length:7},(_,k)=>{const g=group(sore);g.rotation.z=k/7*2*pi+.3;const o=mesh(g,new T.ShapeGeometry(zap),new T.MeshBasicMaterial({color:0xffd23c,transparent:true,depthTest:false,depthWrite:false}),0,.3,0);o.renderOrder=13;o.castShadow=false;return o})
    let snow=0,crack=false
    return {update({t,dt,me,foe,fx,x,s,calm},{n,film:f}){
      if(t<.3){snow=0;crack=false}
      const cold=ramp(t,1.3,2.3);if(me.act)me.tint=[.62,.86,1.2,.42*cold]
      if(n===2&&me.act){me.act.shut=.35;me.act.yell=true;me.act.roll=calm?0:.05*twitch(f,31);me.act.look=0}
      if((n===4||n===5)&&me.act){me.act.yell=true;me.act.shut=n===5?.35:.7;me.act.roll=calm?0:.035*twitch(f,37)}
      if(dt&&t>1.2&&t<4.9&&f>snow){snow=f+(calm?.12:.03);fx.dust.spawn(x+s*2.2,rnd(.6,3.4),rnd(-.5,1.2),-s*rnd(4,9),rnd(-.9,.4),rnd(-.2,.6),0xffffff,rnd(.05,.13),rnd(.6,1),{drag:.3,alpha:.95})}
      if(!crack&&t>2.95){crack=true;fx.jolt(.5)}
    },after({t,calm},{film:f,n}){
      const on=ramp(t,2.05,2.2)*(1-ramp(t,4.35,4.5));sore.visible=on>0&&n>1;sore.position.set(e.him.x+.22,e.him.y-.56,e.him.z+.5)
      rings.forEach((o,k)=>{const u=(f*1.6+k/3)%1;o.scale.setScalar(.1+.36*u);o.material.opacity=on*.85*(1-u)})
      bolts.forEach((o,k)=>{const u=(f*2.4+k*.37)%1;o.visible=(!calm||k%2===0)&&Math.cos(k/7*2*pi+.3)<.6;o.position.y=.24+.22*u;o.scale.setScalar(.55*(1-.5*u));o.material.opacity=on*(1-u)})
    }}
  }})
// Вовико: печатает, экран во весь кадр, радость, соперник с подарком, бросок, «Вам подарок!» и «ЗАБАНЕН» одним планом, ужас, знак-пила из экрана, распил крупно, верх съезжает, молот по нему, глаза катятся к зрителю, общий.
const locked=film(banned,'vovikoDoom',{colors:['#3d3a8c','#1c1a4e','#080718'],
  shots:(()=>{const M=new T.Vector3(1.72,2.12,-.62),A=-.58,face=(d,dy=0)=>[M.x+Math.sin(A)*d,M.y+dy,M.z+Math.cos(A)*d,M.x,M.y,M.z];return [
    [0,.35,(e,u)=>[1.3,1.6,lerp(8.8,8.0,u),1.45,1.95]],
    [1.45,.6,(e,u)=>face(lerp(2.75,2.5,u),.03)],
    [3.7,.8,portrait('him',.75,-.05,4.3,3.7,.12)],
    [4.55,.85,(e,u)=>[e.her.x-.9,e.her.y-.45,lerp(5.1,4.4,u),e.her.x-.3,e.her.y-.42]],
    [5.55,.4,(e,u)=>[1.9,1.6,lerp(8.0,7.6,u),1.95,2.1]],
    [6.5,.6,(e,u)=>face(lerp(2.75,2.42,u),.03)],
    [9.05,.9,portrait('him',.55,-.1,4.4,3.3,.05)],
    [9.95,.5,(e,u)=>[1.0,2.3,lerp(8.9,8.2,u),.95,2.05]],
    [10.62,.6,(e,u)=>[.6,2.5,lerp(6.7,5.7,u),.15,2.15]],
    [11.5,.55,(e,u)=>[-.5,1.7,lerp(8.6,7.9,u),-.3,1.6]],
    [12.75,.6,(e,u)=>[-.5,.9,lerp(6.2,5.6,u),-.8,1.25]],
    [13.75,.55,(e,u)=>[-.2,1.3,lerp(8.8,8.2,u),-.2,1.35]],
    [14.85,.4,(e,u)=>[.7,1.5,lerp(8.6,7.8,u),.6,1.4]]]})(),
  setup(all,e){return {lens:glass(all,[[10.85,.3,.1,.12],[11.2,-.3,-.07,.14],[11.62,.27,.09,.2],[11.7,-.26,.1,.15],[13.48,.3,.02,.2],[13.54,-.31,.09,.15],[14.12,-.26,-.06,.24],[14.18,.29,.1,.19],[14.25,.12,-.15,.13]],[11.5,12.75,13.75,14.85]),update({me,foe},{n}){if(n===1||n===5)me.scale=foe.scale=.001/* экран во весь кадр: никто не заслоняет надпись */}}},
  light:e=>e.n===2?[1.6,2.6,2,0x9fd0ff,.34]:e.n===3?[e.her.x-1.2,3,2.2,0xffe0b0,.34]:e.n===6?[1.2,2.2,2,0xff2a3a,.3]:e.n>7?[-1.6,3.0,3.0,0xffe2d0,.3]:null})
// DiMos: пульт стоит круто и повёрнут к камере, поэтому он как на ладони, а камера остаётся под потолком кухни и студии. План не прыгает, чтобы было ясно, где чей фейдер. Между рывками лицо крупно.
const FACEUP=(near,far)=>(e,u)=>{const p=e.own.HEADAT,d=lerp(far,near,u);return [p.x+.12,p.y+.48*d,p.z+.877*d,p.x+.12,p.y,p.z]}
const OVER=(cx,cy,cz,far,near,lift=.38)=>(e,u)=>{const d=lerp(far,near,u),y=cy+.72,up=Math.min(lift*d,5-y);return [cx,y+up,cz+Math.sqrt(d*d-up*up),cx,y,cz]} // выше 5 нельзя: там потолок
const mixdown=film(faders,'dimosDoom',{colors:['#6a2fc0','#2a1260','#0a0418'],
  shots:[
    [0,.3,(e,u)=>[1.0,2.6,lerp(11.2,10.4,u),1.0,2.35]],
    [1.3,.5,OVER(.95,2.1,.6,12.4,11.6)],
    [2.45,.5,OVER(1.0,2.08,.6,11.6,11.0)],
    [PULLS[0]+.62,.6,FACEUP(3.3,3.9)],
    [PULLS[1]-.55,.5,OVER(1.0,2.08,.6,11.6,11.0)],
    [PULLS[1]+.62,.6,FACEUP(3.1,3.7)],
    [PULLS[2]-.55,.5,OVER(.8,2.08,.6,11.6,11.0)],
    [PULLS[2]+.65,.6,FACEUP(3.0,3.6)],
    [TEAR-.3,.5,OVER(.3,2.0,.55,9.8,8.8)],
    [beatAt(14.4),.6,OVER(-.4,1.6,.8,7.9,7.5)],
    [beatAt(18.4),.5,OVER(.1,2.35,.35,9.6,9.0,.32)],
    [beatAt(20.4),.6,OVER(-.6,1.65,.75,6.6,6.2,.4)],
    [beatAt(22.9),.5,OVER(-.6,2.5,.4,10.6,10.2)],
    [LANDED+.3,.6,(e,u)=>{const d=lerp(4.6,4.0,u);return [-2.75,2.05+.45*d,1.0+.89*d,-2.75,2.05,1.0]}],
    [LANDED+1.5,.4,OVER(.95,2.2,.5,11.6,12.4,.34)]],
  setup(all,e){return {lens:glass(all,[[PULLS[0]+.08,-.28,.09,.14],[PULLS[1]+.08,.28,.08,.14],[PULLS[2]+.08,-.27,-.06,.14],[TEAR+.1,.29,.1,.16],[TEAR+.16,-.3,-.06,.13],[beatAt(20.5),-.29,.08,.16],[beatAt(21.5),.3,-.05,.14]],[PULLS[0]+.62,PULLS[1]+.62,PULLS[2]+.65,beatAt(14.4),beatAt(22.9)]),update(){}}},
  light:e=>e.n===3||e.n===5||e.n===7||e.n===9||e.n===11?[-1.2,4.4,3.6,0xffe0d0,.26]:e.n===2||e.n===4||e.n===6?[1.2,5,3.4,0xffe0c0,.26]:null})
// Альбина: победитель вбегает с катушкой, идёт к ней со стволом, ствол в рот, вентиль и стрелка, щёки, живот растёт, лицо перед взрывом, взрыв с органами в замедлении, голова на шланге среди органов.
const flood=film(balance,'albinaDoom',{colors:['#2f8fd8','#14407e','#061226'],
  shots:[
    [0,.2,(e,u)=>[2.0,1.7,lerp(9.6,8.6,u),1.95,2.0]],
    [1.4,.35,(e,u)=>[1.5,1.9,lerp(7.4,6.6,u),1.3,1.95]],
    [SHOVE-.4,.8,(e,u)=>[e.him.x-.1,e.him.y+.05,e.him.z+lerp(4.6,3.8,u),e.him.x+.4,e.him.y-.15]],
    [VALVE-.35,.5,(e,u)=>[2.75,1.35,lerp(5.1,4.4,u),2.75,1.22]],
    [CHOKE-.15,.85,(e,u)=>[e.him.x-.15,e.him.y-.1,e.him.z+lerp(3.4,2.8,u),e.him.x+.18,e.him.y-.18]],
    [GROW+.75,.35,(e,u)=>[1.3,1.0,lerp(8.6,9.6,u),1.25,2.1]],
    [6.0,.9,(e,u)=>[e.him.x-.15,e.him.y-.1,e.him.z+lerp(3.5,2.8,u),e.him.x+.15,e.him.y-.2]],
    [POP-.1,.45,(e,u)=>[.5,1.7,lerp(8.0,9.2,u),.45,2.15]],
    [THUD+SLOW-.05,.6,(e,u)=>[e.him.x-.45,1.55,e.him.z+lerp(4.6,4.0,u),e.him.x-.55,.5]],
    [THUD+SLOW+1.35,.2,(e,u)=>[1.0,1.5,lerp(8.6,9.4,u),.95,1.6]]],
  light:e=>e.n===2||e.n===4||e.n===6?[1.4,3,2.4,0xd8f0ff,.34]:e.n===8?[1.2,2.4,3.6,0xffe0d0,.34]:null,
  setup(all){const blue=glass(all,[[SHOVE+.02,-.28,.09,.12],[FLOW+.6,.27,.12,.15]],[VALVE-.35,GROW+.75],['#f2fbff','#8fd4ff','#2f86d8']),red=glass(all,[[6.2,-.27,.1,.13],[6.4,.28,-.07,.12],[POP+.1,.3,.1,.17],[POP+.2,-.3,-.09,.16],[POP+.35,-.31,.12,.12],[THUD+SLOW+.05,.3,.1,.12]],[POP-.1,THUD+SLOW-.05,THUD+SLOW+1.35]);return {lens(...a){blue(...a);red(...a)}}}})
// Анастейша: батоны в кадр, удары по лицу, двойной в замедлении, тень на полу, грохот, лицо за решёткой, пинок.
const till=film(checkout,'nastyaDoom',{colors:['#e0b21a','#a3241c','#1f0808'],
  shots:[
    [0,.7,portrait('her',-.5,-.4,4.6,3.9,-.2)],
    [.95,.9,(e,u)=>[e.him.x+1.0,e.him.y-.1,lerp(4.7,4.3,u),e.him.x+.3,e.him.y]],
    [1.75,.6,(e,u)=>[.7,.9,lerp(6.6,6.0,u),.75,2.0]],
    [2.35,.92,(e,u)=>[e.him.x+.6,1.6,lerp(4.9,5.5,u),.35,2.35]],
    [3.4,.6,(e,u)=>[-1.3,2.9,lerp(5.4,4.7,u),-1.2,.35]],
    [4.1,.2,(e,u)=>[-.6,.6,lerp(8.0,7.4,u),-.8,1.7]],
    [4.85,.55,(e,u)=>[-.9,.85,lerp(5.4,4.7,u),-1.3,1.0]],
    [5.5,.35,(e,u)=>[.1,.7,lerp(8.0,7.5,u),-.55,2.0]],
    [6.5,.5,(e,u)=>[-1.7,1.9,lerp(7.2,6.4,u),-1.0,2.1]],
    [7.3,.85,portrait('her',-.7,-.15,4.2,3.6,-.1)],
    [8.0,.35,(e,u)=>[1.4,.7,lerp(6.4,7.2,u),-.1,1.5]],
    [8.9,0,(e,u)=>[.3,1.1,lerp(8.8,9.8,u),-.3,2.0]]],
  light:e=>e.n===0||e.n===9?[e.her.x-1.2,3,2.2,0xffd98a,.36]:e.n===1||e.n===3?[1.5,3.2,2.2,0xffd98a,.36]:null,
  setup(all,e){
    const lens=glass(all,[[1.08,-.27,.09,.15],[1.42,.26,.1,.13],[2.05,-.26,-.05,.13],[2.86,.24,.05,.19],[2.95,-.25,.09,.15]],[1.75,2.35,3.4]),{spill,dry,flow,used}=gore(all,200,70),w=new T.Vector3(),at=[1.0,1.32,1.64,1.94,2.36];let k=0,drip=0
    const dark=mesh(all,new T.CircleGeometry(1,36),new T.MeshBasicMaterial({color:0x05030a,transparent:true,opacity:0,depthWrite:false}),-1.35,.03,.1);dark.rotation.x=-pi/2;dark.castShadow=false
    return {lens,hide:dry,update({t,dt,foe,me,calm},{n,film:f}){
      if(t<.3){k=0;drip=0;if(used())dry()}
      if((n===0||n===9)&&foe.act){foe.act.nod=-.02;foe.ry=(foe.ry??0)-.35}
      while(k<5&&t>at[k]){const v=k%2?-1:1,big=k===4;k++;for(let j=0;j<(big?70:24)*(calm?.4:1);j++){const a=rnd(0,2*pi),q=rnd(.8,big?4.2:2.8);spill(w.set(e.him.x+.12,e.him.y-.1,e.him.z+.45),-Math.abs(Math.cos(a))*q*.7,Math.sin(a)*q*.8+1.2,v*Math.sin(a)*q*.5+.7,rnd(.025,big?.08:.06))}}
      if(dt&&t>1.7&&t<2.75&&f>drip){drip=f+.06;spill(w.set(e.him.x+.1,e.him.y-.25,e.him.z+.5),rnd(-.2,.2),0,.2,rnd(.02,.04))}
      if(dt)flow(dt)
      const u=ramp(t,2.5,3.08);dark.visible=t>2.5&&t<3.1;dark.material.opacity=.6*u;dark.scale.set(.5+1.7*u,.3+.95*u,1)
    }}
  }})


/* ---------- Арены: пять сцен, снятых заново ---------- */
const blend=(a,b,k)=>a.map((v,j)=>lerp(v,b[j],k)),SCARED={R:[.5,1.15,.75],L:[.5,1.15,-.75]}
// Победитель подходит на расстояние X, k — ход шага.
const stand=(foe,D,X,walk,act={})=>{foe.x=D-X;foe.act={...calmPose(),walk:walk?1:0,gait:-X*3,look:0,...act}}
const lying=(me,hip,k,y=0)=>{me.rz=1.5*k;me.y=-(hip-.42)*k+y}
// Брызги во все стороны из точки: n капель, сила q, вверх up.
const burst=(spill,w,x,y,z,n,q,up,big=.07)=>{for(let j=0;j<n;j++){const a=rnd(0,2*pi),v=rnd(.3,1)*q;spill(w.set(x+Math.cos(a)*.15,y+Math.sin(a)*.12,z),Math.cos(a)*v,Math.sin(a)*v*.7+up,rnd(-.1,1)*q*.6,rnd(.025,big))}}

/* Палуба: «За борт!». Пинок за борт, а в Неккаре ждёт огромный сом. */
function overboard(root){
  const all=group(root),lake=group(all,-10,0,0),fish=group(lake),skin=paint(0x567a4c,.3,.0),dark=paint(0x2c4335,.3,.0),pale=paint(0xf0e2b0,.4,.0),lipc=paint(0x7d5a3c,.35,.0),gum=paint(0xb3162c,.35,.0),ivory=paint(0xfff6dc,.3,.0),ink=paint(0x120d14,.15,.1)
  const KICK=.95,LEAP=2.75,SNAP=3.12,CHEW=3.3,TOSS=4.25,GULPS=[4.9,5.25,5.6],DIVE=6.1,UP=6.85,S=1.25
  const sea=new T.MeshStandardMaterial({color:0x14637d,emissive:0x0a3550,emissiveIntensity:.7,roughness:.12,metalness:.25,transparent:true,opacity:.97}),geo=new T.PlaneGeometry(36,12,90,30);geo.rotateX(-pi/2);const water=mesh(lake,geo,sea,0,.24,3);water.receiveShadow=true;water.castShadow=false
  const foam=new T.MeshBasicMaterial({color:0xd8f6ff,transparent:true,opacity:.7,depthWrite:false}),rings=[0,1,2].map(()=>{const o=mesh(lake,new T.RingGeometry(.86,1,56),foam.clone(),0,.24,0);o.rotation.x=-pi/2;o.castShadow=false;return o})
  const round=(g,m,x,y,z,a,b=a,c=a)=>{const o=mesh(g,new T.SphereGeometry(1,48,32),m,x,y,z);o.scale.set(a,b,c);return o}
  // Сом по пояс торчит из воды мордой вправо, как в профиль: голова на шарнире у «шеи», поэтому он и хватает, и запрокидывается, и глотает.
  const trunk=round(fish,skin,0,-1.1,0,.98,2.0,.9),chest=round(fish,pale,.32,-1.0,.12,.78,1.75,.84);for(let k=0;k<4;k++)round(fish,dark,-.74+.03*k,.1-k*.5,.42,.17,.13,.34)
  const fin=mesh(fish,new T.ConeGeometry(.5,1.5,4),dark,-1.05,-.3,0);fin.rotation.z=.75;fin.scale.z=.2;const arms=[-1,1].map(z=>{const g=group(fish,.15,-.25,z*.82),f=round(g,dark,.35,-.3,z*.1,.6,.26,.08);f.rotation.z=-.7;return {g,z}})
  const lump=round(fish,skin,0,0,0,.01),head=group(fish,0,.55,0)
  round(head,skin,.05,.1,0,.92,.72,.9)
  const upper=group(head,.1,.12,0),lower=group(head,.1,-.08,0)
  round(upper,skin,.62,.18,0,1.02,.36,.86);round(upper,lipc,.72,.02,0,1.0,.13,.84);round(upper,gum,.6,-.02,0,.92,.11,.74)
  round(lower,pale,.55,-.2,0,.98,.32,.82);round(lower,lipc,.66,-.02,0,.98,.13,.82);round(lower,gum,.55,.03,0,.9,.11,.72)
  for(let k=0;k<11;k++){const a=(k/10-.5)*2.7,X=.68+.86*Math.cos(a),Z=.72*Math.sin(a),u=mesh(upper,new T.ConeGeometry(.065,.24,12),ivory,X,-.1,Z),l=mesh(lower,new T.ConeGeometry(.055,.2,12),ivory,X-.05,.1,Z*.95);u.rotation.x=pi}
  const eyes=[-1,1].map(z=>{const g=group(upper,.12,.5,z*.52);round(g,ivory,0,0,0,.27);round(g,ink,.09,.0,z*.19,.13,.16,.1);round(g,ivory,.13,.07,z*.27,.04);const lid=round(g,dark,-.02,.12,z*.02,.29,.2,.29);lid.rotation.z=-.4;return {g,lid}})
  for(const z of [-1,1]){mesh(upper,new T.TubeGeometry(new T.CatmullRomCurve3([[1.45,.16,z*.4],[1.9,.75,z*.7],[1.7,1.35,z*1.0],[1.1,1.6,z*1.25]].map(v=>new T.Vector3(...v))),32,.05,10,false),dark,0,0,0);for(const q of [.55,.95])mesh(lower,new T.TubeGeometry(new T.CatmullRomCurve3([[q+.3,-.34,z*.3],[q+.4,-.75,z*.36],[q+.2,-1.05,z*.42]].map(v=>new T.Vector3(...v))),16,.035,8,false),dark,0,0,0)}
  const tail=group(lake),fluke=mesh(tail,new T.SphereGeometry(1,32,20),dark,0,1.0,0);fluke.scale.set(.62,.75,.12);const stalk=round(tail,skin,0,.1,0,.34,1.0,.24)
  const bone=group(lake),skull=round(bone,ivory,0,.38,0,.4,.38,.36);round(bone,ivory,.06,.12,0,.26,.2,.27);for(const z of [-1,1]){round(bone,ink,.31,.4,z*.18,.1,.13,.12)}round(bone,ink,.36,.24,0,.05,.06,.045);for(let k=0;k<4;k++)box(bone,ink,.31,.05,-.12+.08*k,.03,.1,.012)
  const {spill,dry,flow,used}=gore(all,280,60),w=new T.Vector3(),q=new T.Vector3();let hit=false,snap=false,wet=0,in1=false,gone=false,bites=0,out=false
  const wave=(x,z,t)=>.09*Math.sin(x*1.3+t*2.4)+.07*Math.sin(z*1.7-t*1.9)+.05*Math.sin((x+z)*2.6+t*3.1)
  const splash=(fx,x,s,n,q,at=0)=>{for(let k=0;k<n;k++){const a=rnd(0,2*pi),v=rnd(.6,1)*q;fx.dust.spawn(x+s*(-10+at+Math.cos(a)*.7),.3,Math.sin(a)*.5+.2,s*Math.cos(a)*v*.45,rnd(.5,1)*q,Math.sin(a)*v*.4,k%3?0xbfeeff:0xffffff,rnd(.1,.34),rnd(.6,1.1),{fall:9,drag:.4,alpha:.95})}}
  return {root:all,hide:dry,update({t,dt,me,foe,hip,fx,x,s,D,calm}){
    if(t<.3){hit=snap=in1=gone=out=false;wet=bites=0;if(used())dry()}
    const amp=calm?.35:1,X=lerp(D,1.35,ramp(t,.12,.55)),wind=ramp(t,.6,.8)*(1-ramp(t,1.3,1.6)),boot=ramp(t,KICK-.1,KICK),hh=hip+1.28
    stand(foe,D,lerp(X,Math.max(1.35,D),ramp(t,4.8,5.3)),t>.12&&t<.55);if(wind){const a=foe.act;a.rf=[lerp(.2,lerp(-.7,1.35,boot),wind),lerp(.02,lerp(.6,1.75,boot),wind),.2];a.lean=.3*wind*boot-.1*wind;a.R=blend(a.R,[-.2,.8,.8],wind);a.L=blend(a.L,[.6,.75,-.7],wind);a.yell=t>KICK-.2&&t<KICK+.4}
    const f=clamp((t-KICK)/1.0);lake.visible=t>1.95&&t<7.95;fish.visible=lake.visible
    if(lake.visible){const P=geo.attributes.position;for(let k=0;k<P.count;k++)P.setY(k,wave(P.getX(k),P.getZ(k),t));P.needsUpdate=true;geo.computeVertexNormals()}
    // Сом: кружит, выпрыгивает раскрытой пастью вверх, хватает, жуёт, запрокидывает голову, глотает, облизывается, ныряет, всплывает и плюёт черепом.
    const lurk=ramp(t,2.0,2.7),leap=ramp(t,LEAP-.1,LEAP+.22),dive=ramp(t,DIVE,DIVE+.4),again=ramp(t,UP-.35,UP),turn=ramp(t,CHEW-.08,CHEW+.14),toss=ramp(t,TOSS,TOSS+.3),level=ramp(t,GULPS[2]+.14,GULPS[2]+.4),chew=t>CHEW&&t<TOSS?Math.max(0,Math.sin((t-CHEW)*17)):0,gulp=Math.max(...GULPS.map(g=>ramp(t,g-.12,g)*(1-ramp(t,g,g+.2)))),spitK=ramp(t,UP+.2,UP+.28)*(1-ramp(t,UP+.55,UP+.75))
    const prowl=t<LEAP-.1;fish.scale.setScalar(S);fish.position.set(prowl?lerp(-4.4,-1.6,lurk):-.9,prowl?-.62+.05*twitch(t,5):lerp(lerp(lerp(-2.4,1.5,leap),-4.2,dive),.35,again)-.12*gulp,0)
    const pitch=prowl?0:lerp(lerp(lerp(1.35,-.2,turn),.62,toss),.0,level)+.55*gulp*toss*(1-level)+.1*twitch(t,17)*amp*(t>CHEW&&t<TOSS?1:0);head.rotation.z=pitch;head.rotation.y=prowl?-.35:lerp(0,-.4,level)+.12*twitch(t,13)*amp*(t>CHEW&&t<TOSS?1:0);fish.rotation.set(0,0,prowl?0:.05*twitch(t,3)*amp-.08*toss*(1-level))
    const gape=prowl?.02:t<SNAP?ramp(t,LEAP-.08,LEAP+.12):t<CHEW?.22:t<TOSS?.16+.34*chew:t<GULPS[2]+.1?.3+.4*gulp:Math.max(.85*spitK,.12*Math.max(0,twitch(t,16))*(1-ramp(t,DIVE-.1,DIVE))*level);upper.rotation.z=.62*gape;lower.rotation.z=-.62*gape
    for(const {g,z} of arms)g.rotation.z=.35*twitch(t,9+z)*amp*(t>SNAP&&t<TOSS?1:.35);for(const {g,lid} of eyes){const joy=ramp(t,GULPS[2]+.2,GULPS[2]+.45)*(1-ramp(t,UP-.1,UP+.1));lid.scale.y=.2+.12*joy;lid.position.y=.12-.05*joy;g.scale.setScalar(1+.18*gulp)}
    const slide=clamp((t-GULPS[2]-.02)/.55);lump.scale.setScalar(slide>0&&slide<1?1.02*Math.sin(pi*clamp(slide*1.1+.04))**.3+.01:.01);lump.position.set(.12,lerp(.45,-1.6,slide),0)
    tail.position.set(fish.position.x-1.9,prowl?-.75+.12*twitch(t,6):lerp(-1.6,.15,ramp(t,DIVE+.3,DIVE+.5)*(1-ramp(t,DIVE+.62,DIVE+.8))),-.1);tail.rotation.set(0,.3*twitch(t,9),.25*twitch(t,11));tail.visible=prowl||t>DIVE+.2&&t<UP
    rings.forEach((o,k)=>{const u=((t*.8+k/3)%1);o.scale.setScalar(1.1+3.2*u);o.material.opacity=.6*(1-u);o.position.x=fish.position.x})
    // Проигравший: летит с палубы, падает головой вниз, дальше его держит пасть. Голова внутри, ноги снаружи.
    const act={R:t>KICK?[.3+.4*twitch(t,17),1.3,.8]:SCARED.R,L:t>KICK?[.3-.4*twitch(t,14),1.3,-.8]:SCARED.L,rf:t>KICK?[.35*twitch(t,16),.25,.35]:undefined,lf:t>KICK?[-.35*twitch(t,16),.25,-.35]:undefined,yell:t>.5,shut:1.1,nod:.05,look:0,lean:t<KICK?.1*ramp(t,.4,.7):0};if(t<KICK){delete act.rf;delete act.lf}me.act=act;me.scale=1
    if(t<1.98){me.x=-4.6*f;me.y=3.1*f*(1.3-.55*f);me.rz=t>KICK?(calm?1.5*f:.4+7.2*f):0}
    else if(t>GULPS[2]+.1)me.scale=0
    else{
      fish.updateMatrixWorld(true);head.localToWorld(q.set(.1,.02,0));q.x=(q.x-x)*s
      const [a,b,c]=GULPS,sink=(ramp(t,a-.06,a+.08)+ramp(t,b-.06,b+.08)+1.3*ramp(t,c-.06,c+.12))/3.3,k=1-.18*sink,depth=lerp(1.25,-1.5,sink)-.08*chew,th=pitch+pi,fall=clamp((t-LEAP+.02)/(SNAP-LEAP+.02)),held=t>=SNAP,ux=held?Math.cos(th):Math.cos(1.35+pi),uy=held?Math.sin(th):Math.sin(1.35+pi),kick=t<c?1:0
      const px=q.x-ux*depth+(held?0:.0),py=q.y-uy*depth+(held?0:t<LEAP-.05?9:5.2*(1-fall))
      me.rz=Math.atan2(uy,ux)-pi/2;me.x=px-ux*k*hh+hip*ux;me.y=py-uy*k*hh-hip+hip*uy;me.z=q.z;me.ry=-.25;me.scale=k
      if(held){act.R=[.2,-.5,.4];act.L=[.2,-.5,-.4];act.rf=[.55*twitch(t,16)*kick,.3+.22*twitch(t,21),.22];act.lf=[-.55*twitch(t,16)*kick,.3-.22*twitch(t,21),-.22]}}
    const spray=(n,v,up)=>burst(spill,w,q.x+1.25*Math.cos(pitch),q.y+1.25*Math.sin(pitch),.75,calm?n*.3:n,v,up,.09)
    if(!hit&&t>KICK){hit=true;fx.jolt(1);fx.puff(x,hip+.8,10,.8);burst(spill,w,.1,hip+1.2,.4,calm?20:60,3.4,1.8)}
    if(!in1&&t>LEAP-.05){in1=true;fx.jolt(.6);splash(fx,x,s,calm?24:90,9,-.9)}
    if(!snap&&t>SNAP){snap=true;bites=1;fx.jolt(1);spray(130,4.8,1.8)}
    for(let k=1;k<4;k++)if(bites===k&&t>CHEW+.02+k*.24){bites=k+1;fx.jolt(.5);spray(44,3.2,1.2)}
    GULPS.forEach((g,k)=>{if(bites===k+4&&t>g){bites=k+5;fx.jolt(.35);spray(k<2?28:12,2.4,2.2)}})
    if(!gone&&t>DIVE+.24){gone=true;fx.jolt(.6);splash(fx,x,s,calm?24:90,9,-.9)}
    if(dt&&t>UP-.3&&t<UP+.9&&t>wet){wet=t+.05;fx.dust.spawn(x+s*(-10.6+rnd(-.5,.5)),.2,rnd(0,.7),0,rnd(.4,1),0,0xe8fbff,rnd(.12,.26),.5,{alpha:.9})}
    const spit=clamp((t-UP-.24)/.62),float=t>UP+.86;bone.visible=t>UP+.24&&lake.visible;bone.position.set(lerp(.6,2.1,spit),float?.3+.07*twitch(t,5):1.35+3.2*spit*(1-spit)-1.2*spit,.4+.9*spit);bone.rotation.set(float?.12*twitch(t,4):spit*4*pi*amp,float?-1.2:-1.2*spit,float?.16*twitch(t,3):0)
    if(!out&&float){out=true;splash(fx,x,s,calm?10:34,4.5,2.1)}
    if(dt)flow(dt)
  }}
}
const catfish=film(overboard,'arena0',{colors:['#1f8aa0','#0d4660','#041420'],
  shots:[
    [0,.2,(e,u)=>[1.0,.7,lerp(8.0,7.0,u),.75,1.9]],
    [.62,.7,portrait('him',.4,-.15,4.2,3.6,.1)],
    [1.05,.55,(e,u)=>[.7,.9,lerp(6.2,5.7,u),.45,2.0]],
    [1.75,.0,(e,u)=>[e.at.x+1.6,Math.max(.6,e.at.y-.2),6.0,e.at.x,e.at.y+1.5]],
    [2.45,.9,(e,u)=>[-10.6,1.15,lerp(6.6,5.8,u),-11.2,.75]],
    [3.4,.9,(e,u)=>[-9.4,1.2,lerp(9.8,9.2,u),-10.2,3.2]],
    [4.15,.9,(e,u)=>[-9.0,1.7,lerp(8.0,7.2,u),-9.75,2.1]],
    [5.35,.9,(e,u)=>[-9.0,1.4,lerp(8.6,8.0,u),-9.9,2.85]],
    [6.85,.9,(e,u)=>[-9.4,2.1,lerp(7.0,6.2,u),-10.4,2.25]],
    [8.15,.9,(e,u)=>[-9.0,1.2,lerp(7.4,7.0,u),-9.7,1.35]],
    [9.45,.9,(e,u)=>[-7.8,.85,lerp(3.6,3.1,u),-7.95,.62]],
    [10.1,.0,(e,u)=>[1.6,1.1,lerp(7.6,8.2,u),e.D-.4,1.9]]],
  light:e=>e.n===1?[1.4,3,2.2,0xffd0a0,.34]:e.n>4&&e.n<11?[-8.0,4,3.2,0xbfeaff,.36]:null,
  setup(all,e){e.at=new T.Vector3();const lens=glass(all,[[1.35,.24,.06,.17],[4.02,-.28,.1,.2],[4.35,.28,-.06,.17],[4.9,-.26,-.1,.14]],[1.75,5.35]),drip=glass(all,[[8.6,-.26,.09,.2],[8.65,.24,.04,.2]],[9.45],['#f2fdff','#a8e6f8','#4fa6c8'])
    return {lens(...a){lens(...a);drip(...a)},update({me}){e.at.set(me.x??0,me.y??0,0)}}}})

/* DHL: «Экспресс-доставка». Лента, рентген, пилы и четыре посылки, в последней голова. */
// Боец, нарезанный по высотам cuts: часть 0 нижняя. Нулевая точка каждой части стоит на её нижнем разрезе, у ног — на верхнем.
function slices(root,N){
  const all=group(root),m=new T.Matrix4(),meat=paint(0xc20a1e,.3,.0),core=paint(0xff4a55,.3,.0);let made=[],todo=[],pace=1
  const parts=Array.from({length:N},(_,k)=>{const g=group(all),wad=group(g);for(const q of [-1,1])if(k||q>0){const y=0;ball(wad,meat,0,y,0,.38,.1,.32);ball(wad,core,0,y+(k?-.04:.04),0,.27,.09,.22)}return g})
  return {parts,get ready(){return made.length>0},clear(){for(const o of made){o.geometry.dispose();o.removeFromParent()}made=[];todo=[]},
    // Позу запоминаем за один кадр, а режем по нескольку частей за кадр: целиком боец давал заминку. Гнущиеся части идут первыми.
    work(all){for(const f of todo.splice(0,all?todo.length:pace))f()},
    take(rig,home,cuts,{skip,pick}={}){ // skip — что не резать, pick(x,y,z) — какому куску отдать точку вместо обычного среза
      this.clear();home.updateWorldMatrix(true,false);rig.root.updateWorldMatrix(true,true);m.copy(home.matrixWorld).invert() // первый кадр бывает длинным: сцену ещё ни разу не рисовали
      const walk=o=>{
        if(!o.visible||o===skip||rig.spare.includes(o))return
        if(copied(o)){
          const own=new T.Matrix4().multiplyMatrices(m,o.matrixWorld),bends=o.geometry.attributes.position.version>0
          const slice=()=>{const geo=o.geometry.clone().applyMatrix4(own),Y=geo.attributes.position.array,size=geo.attributes.position.itemSize,list=geo.index?.array,total=list?list.length:geo.attributes.position.count,turn=own.determinant()<0,at=k=>list?list[k]:k,where=new Uint8Array(total/3),many=parts.map(()=>0)
          for(let k=0,n=0;k<total;k+=3,n++){const y=(Y[at(k)*size+1]+Y[at(k+1)*size+1]+Y[at(k+2)*size+1])/3;let p=0;for(const v of cuts)if(y>v)p++;if(pick){const mid=c=>(Y[at(k)*size+c]+Y[at(k+1)*size+c]+Y[at(k+2)*size+c])/3;p=pick(mid(0),y,mid(2))??p}where[n]=p;many[p]+=3}
          const cut=many.map(n=>new Uint32Array(n)),fill=many.map(()=>0)
          for(let k=0,n=0;k<total;k+=3,n++){const p=where[n],q=cut[p];let f=fill[p];q[f]=at(turn?k+1:k);q[f+1]=at(turn?k:k+1);q[f+2]=at(k+2);fill[p]=f+3}
          cut.forEach((idx,k)=>{if(!idx.length)return
            const g=new T.BufferGeometry();for(const n in geo.attributes)g.setAttribute(n,geo.attributes[n]);g.setIndex(new T.BufferAttribute(idx,1))
            const twin=new T.Mesh(g,o.material);twin.position.y=-(k?cuts[k-1]:cuts[0]);twin.castShadow=!o.material.transparent;twin.renderOrder=o.renderOrder;twin.frustumCulled=false;parts[k].add(twin);made.push(twin)})}
          bends?slice():todo.push(slice)
        }
        for(const c of o.children)walk(c)
      }
      walk(rig.root);pace=Math.ceil(todo.length/12)
    }}
}
function express(root,world,i){
  const all=group(root),belt=group(all),plant=group(belt,-3.1,0,0),yellow=paint(0xffcc00,.35,.05),red=paint(0xd40511,.35,.05),dark=paint(0x23262f,.5,.2),steel=paint(0xb9c3cf,.22,.8),card=paint(0xd3984b,.7,0),blade=paint(0x8f98a6,.75,.1),TOP=.95,TIP=.62,GO=1.75,IN=2.9,OUT=4.55,flipped=i?-1:1
  // Лента с роликами.
  box(belt,dark,-3.6,TOP-.1,0,11.6,.16,1.7,.05);for(const z of [-.92,.92])box(belt,yellow,-3.6,TOP-.06,z,11.7,.3,.12,.04);for(let k=0;k<6;k++)for(const z of [-.75,.75])tube(belt,steel,1.8-k*2.15,TOP/2-.1,z,.07,TOP)
  const ribs=Array.from({length:24},()=>{const o=box(belt,paint(0x3b404d,.5,.1),0,TOP,0,.06,.03,1.62);o.castShadow=false;return o})
  // Машина: корпус, арки, лампы, табло с рентгеном.
  box(plant,yellow,0,2.35,-.98,2.9,3.2,.2,.06);box(plant,yellow,0,3.55,0,2.9,.95,2.1,.1);box(plant,yellow,0,2.0,1.0,2.9,2.4,.14,.06);box(plant,red,0,3.18,1.06,2.92,.14,.1);for(const q of [-1,1]){box(plant,dark,q*1.42,2.02,0,.08,2.1,1.9);box(plant,red,q*1.5,3.1,0,.1,.16,2.1)}
  const saws=[-1,1].map(q=>{const g=group(plant,q*.62,3.98,.25);mesh(g,new T.CylinderGeometry(.62,.62,.05,40),blade,0,0,0).rotation.x=pi/2;for(let k=0;k<18;k++){const a=k/18*2*pi,o=mesh(g,new T.ConeGeometry(.09,.2,4),blade,Math.cos(a)*.66,Math.sin(a)*.66,0);o.rotation.z=a-pi/2-.5}ball(g,red,0,0,.05,.14,.14,.05);return g})
  const lamps=[-1,1].map(q=>{const m=new T.MeshBasicMaterial({color:0xff2a1c});ball(plant,m,q*1.2,4.2,.6,.14);return m})
  const pic=document.createElement('canvas');pic.width=512;pic.height=320;const c2=pic.getContext('2d',{willReadFrequently:true}),map=new T.CanvasTexture(pic);map.colorSpace=T.SRGBColorSpace
  box(plant,dark,0,2.12,1.1,2.36,1.56,.08,.05);const screen=mesh(plant,new T.PlaneGeometry(2.2,1.4),new T.MeshBasicMaterial({map}),0,2.12,1.15);screen.scale.x=flipped
  const logo=mesh(plant,new T.PlaneGeometry(1.5,.5),new T.MeshBasicMaterial({map:texture((c,w,h)=>{c.fillStyle='#ffcc00';c.fillRect(0,0,w,h);c.fillStyle='#d40511';c.font='italic 900 120px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('DHL',w/2,h*.54)},384,128)}),0,3.62,1.07);logo.scale.x=flipped
  // Рентген: скелет едет, рисуется каждые пару кадров.
  let drawn=-1
  // Картинки скелета со свечением рисуем один раз заранее: размытие на каждом кадре давало заминки.
  const bone=(draw,...a)=>{const k=document.createElement('canvas');k.width=360;k.height=150;const c=k.getContext('2d');c.translate(190,75);c.strokeStyle=c.fillStyle='#a8fbff';c.lineCap='round';c.shadowColor='#4fe8ff';c.shadowBlur=14;draw(c,...a);return k}
  const skull=bone(c=>{c.beginPath();c.arc(-120,0,44,0,7);c.fill();c.shadowBlur=0;c.fillStyle='#04222e';for(const y of [-15,17]){c.beginPath();c.arc(-128,y,11,0,7);c.fill()}c.fillRect(-92,-14,8,28)})
  const chest=bone(c=>{c.lineWidth=9;c.beginPath();c.moveTo(-68,0);c.lineTo(20,0);c.stroke();c.lineWidth=7;for(let k=0;k<4;k++){c.beginPath();c.ellipse(-48+k*20,0,7,36-k*4,0,0,7);c.stroke()}})
  const pelvis=bone(c=>{c.lineWidth=9;c.beginPath();c.moveTo(28,0);c.lineTo(66,0);c.stroke();c.lineWidth=12;c.beginPath();c.ellipse(60,0,12,28,0,0,7);c.stroke()})
  const shins=Array.from({length:8},(_,n)=>bone(c=>{c.lineWidth=11;for(const y of [-18,18]){c.beginPath();c.moveTo(70,y);c.lineTo(112,y+Math.sin(n/8*2*pi+y)*12);c.lineTo(155,y);c.stroke()}}))
  const grid=document.createElement('canvas');grid.width=512;grid.height=320;{const c=grid.getContext('2d');c.fillStyle='#04222e';c.fillRect(0,0,512,320);c.strokeStyle='#0d5a6c';c.lineWidth=1;for(let x=0;x<512;x+=32){c.beginPath();c.moveTo(x,0);c.lineTo(x,320);c.stroke()}for(let y=0;y<320;y+=32){c.beginPath();c.moveTo(0,y);c.lineTo(512,y);c.stroke()}}
  const xray=t=>{const f=t<2.55?0:Math.floor(t*20);if(f===drawn)return;drawn=f;const c=c2,u=clamp((t-2.55)/1.0),cut=clamp((t-3.45)/.7),shake=4*Math.sin(t*40);c.drawImage(grid,0,0)
    if(u>0)[skull,chest,pelvis,shins[Math.floor(t*22/(2*pi)*8)%8]].forEach((k,n)=>c.drawImage(k,lerp(790,250,u)+[-34,0,0,34][n]*cut-190+(n===3?10:0),85+shake+[-10,9,9,-10][n]*cut))
    if(cut>0){c.strokeStyle='#ff3b2a';c.lineWidth=5;c.setLineDash([14,10]);[150,344].forEach((x,k)=>{if(cut>k*.4){c.beginPath();c.moveTo(x,60);c.lineTo(x,300);c.stroke()}});c.setLineDash([])}
    c.fillStyle=cut>0?'#ff5a3a':'#7df7ff';c.font='900 30px Arial';c.textAlign='left';c.fillText(cut>0?'РАЗДЕЛЕНИЕ: 3 МЕСТА':u>0?'СКАНИРОВАНИЕ…':'ЖДУ ПОСЫЛКУ',18,38);map.needsUpdate=true}
  // Три открытые посылки: ноги вверх подошвами, туловище с руками, голова.
  const label=new T.MeshBasicMaterial({map:texture((c,w,h)=>{c.fillStyle='#ffcc00';c.fillRect(0,0,w,h);c.fillStyle='#d40511';c.font='900 62px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('ЭКСПРЕСС',w/2,h/2,w-20)},384,96)}),soak=paint(0xa80416,.3,.02),H=.85
  const parcels=[0,1,2].map(k=>{const g=group(all);box(g,card,0,.03,0,1.2,.06,1.2,.01);for(const q of [-1,1]){box(g,card,q*.58,H/2,0,.05,H,1.2,.01);box(g,card,0,H/2,q*.58,1.2,H,.05,.01)}box(g,soak,0,.62,0,1.1,.03,1.1);for(let j=0;j<5;j++)ball(g,soak,-.42+j*.21,.16+.05*((j+k)%3),.6,.07,.16+.06*((j+k)%2),.02);const l=mesh(g,new T.PlaneGeometry(.95,.25),label,0,H*.66,.615);l.scale.x=flipped;for(const q of [-1,1]){const f=box(g,card,q*.79,H+.12,0,.5,.03,1.15);f.rotation.z=q*.6;const v=box(g,card,0,H-.17,q*.68,1.15,.42,.03);v.rotation.x=-q*.3}return g})
  const post=group(all),knob=group(post,0,1.42,0);tube(post,dark,0,.7,0,.1,1.4,.2);box(post,yellow,0,1.36,0,.5,.2,.5,.05);tube(knob,red,0,.12,0,.19,.16)
  const twin=slices(root,3),{spill,dry,flow,used,stains}=gore(all,300,70),w=new T.Vector3();let took=false,k=0,spray=0,smack=false,press=false,sat=false
  const seat=k=>OUT+k*.62,ride=(t,k)=>-4.7-2.35*(t-seat(k))
  return {root:all,hide(){dry();twin.clear();took=false},update({t,dt,me,foe,hip,fx,x,s,D,calm}){
    if(t<.03){if(took){twin.clear();took=false}k=0;spray=0;smack=press=sat=false;drawn=-1;if(used())dry()}
    const amp=calm?.35:1,rise=ramp(t,.3,.55),run=t>GO?t-GO:0,work=ramp(t,IN-.25,IN)*(1-ramp(t,OUT+1.1,OUT+1.4)),tip=ramp(t,TIP,TIP+.3)
    belt.position.y=-(TOP+4.6)*(1-rise)+(t<.7?.08*Math.sin((t-.55)*30)*Math.exp(-Math.max(0,t-.55)*9):0);belt.position.z=0;plant.position.x=-3.1+.025*work*twitch(t,71)*amp
    ribs.forEach((o,j)=>{const q=((j/24-run*.2)%1+1)%1;o.position.x=-9.2+q*11.2})
    saws.forEach((g,j)=>{g.rotation.z=(j?-1:1)*t*(8+16*work);g.position.y=4.02+.14*work*twitch(t,9)});lamps.forEach((m,j)=>m.color.setHex(work>0&&Math.floor(t*9+j)%2?0xff4a30:0x5a0c08))
    if(t<4.3)xray(t)
    // Проигравшего подбивает лентой, он падает на неё и едет головой вперёд.
    const slide=clamp((t-GO)/(IN+.35-GO))**1.4;me.x=lerp(-.05,-3.5,slide);lying(me,hip,tip,TOP*ramp(t,.38,.55)+.06*tip);me.scale=t<IN+.4?1:0;me.z=.05
    me.ry=t<.35?-1.25:-1.25*(1-ramp(t,.35,.55))-.35*tip
    me.act={R:tip>.5?[.5+.35*twitch(t,17),.9,.5]:[.35,1.2,.95],L:tip>.5?[.5-.35*twitch(t,14),.9,-.5]:[.35,1.2,-.95],rf:tip>.5?[.2+.35*twitch(t,16),.1,.3]:undefined,lf:tip>.5?[.2-.35*twitch(t,16),.1,-.3]:undefined,yell:t>.45,shut:1.1,nod:.05,look:0};if(tip<=.5){delete me.act.rf;delete me.act.lf}
    if(t<.3){me.act.R=[.5,.42,1.0];me.act.L=[.5,.42,-1.0]}
    if(t>=IN+.4){me.scale=0;me.x=Math.max(ride(t,2),-6.2)-.62;me.y=TOP+1.15}
    // Победитель: шлёпает наклейку и жмёт красную кнопку.
    const X=lerp(D,1.95,ramp(t,.75,1.05)),slap=ramp(t,1.08,1.16)*(1-ramp(t,1.25,1.4)),hit=ramp(t,1.42,1.58)*(1-ramp(t,1.72,1.72+.2)),bang=ramp(t,1.6,1.68),out=ramp(t,5.4,5.9);post.position.set(2.75,-2*(1-ramp(t,.6,.8)),.75);post.visible=t<6.1
    stand(foe,D,lerp(X,Math.max(D,2.6),out),t>.75&&t<1.05||t>5.4&&t<5.9);foe.act.R=blend(blend(foe.act.R,[.95,TOP+.45-hip,.2],slap),[-.1,lerp(1.25,.32,bang),.62],hit);foe.act.yell=hit>.4||slap>.5;foe.act.lean=-.14*slap;foe.ry=-.45*hit
    knob.scale.y=1-.5*bang*hit;if(!smack&&t>1.14){smack=true;fx.jolt(.35);fx.puff(x+s*.4,TOP+.6,6,.5)}if(!press&&t>1.66){press=true;fx.jolt(.4)}
    // Пилы работают: кровь бьёт из обоих концов и сверху.
    if(dt&&work>.5&&t<OUT+.6&&t>spray){spray=t+.045;const n=calm?3:9;burst(spill,w,-1.5,1.7,.55,n,3,1.6,.08);burst(spill,w,-4.7,1.7,.55,n,2.6,1.4,.08);if(t>3.35)burst(spill,w,-3.1+rnd(-.6,.6),4.1,.5,n,2.6,3.6,.09);fx.jolt(.22)}
    parcels.forEach((g,j)=>{const u=t-seat(j);g.visible=u>0&&t<7.9;const zip=0;g.position.set(lerp(-4.0,ride(t,j),clamp(u/.3)),TOP+.0,0);g.position.x=Math.max(g.position.x,-9.2+1.5*j-20*zip);g.rotation.y=.1*Math.sin(j*3);g.scale.setScalar(.95)})
    while(k<3&&t>seat(k)+.1){k++;fx.puff(x-s*4.8,1.5,6,.6)}
    // Сами куски: ноги дрыгаются, руки машут, голова озирается.
    twin.parts.forEach((g,n)=>{const j=n,p=parcels[j],u=t-seat(j),up=ramp(u,.5,.85),y=TOP+.68+.05*twitch(t,9+j)*amp*up;g.visible=p.visible&&twin.ready&&t>1;g.position.set(p.position.x,y-(1-up)*.5,0)
      if(n===0){g.rotation.set(.12*twitch(t,11)*amp,.5,pi+.13*twitch(t,14)*amp);g.position.y=y-.08;g.scale.set(1,up*.98+.02,1)}
      else if(n===1){g.rotation.set(0,.35*twitch(t,4)*amp,.16*twitch(t,8)*amp);g.position.y=y+.06;g.scale.set(1,up*.98+.02,1)}
      else{g.rotation.set(0,.3*twitch(t,3.2)*amp,.08*twitch(t,5)*amp);g.position.y=y+.02;g.scale.set(1,up*.98+.02,1)}})
    if(dt)flow(dt)
  },after({t,rig,me,hip}){if(!took&&t>.03&&t<.55){took=true;twin.take(rig,root,[hip+.12,hip+.86])}else if(took)twin.work(t>1.5)}}
}
const courier=film(express,'arena1',{colors:['#d99a0c','#8a1a10','#1c0606'],
  shots:[
    [0,.35,portrait('him',.3,-.2,4.6,4.0,.05)],
    [.42,.1,(e,u)=>[.5,.7,lerp(8.2,7.6,u),.2,1.7]],
    [1.12,.5,(e,u)=>[1.0,1.9,lerp(6.2,5.7,u),.75,1.7]],
    [2.0,.15,(e,u)=>[lerp(-.4,-1.4,u),1.6,lerp(8.0,7.2,u),lerp(-1.0,-2.0,u),1.85]],
    [3.0,.7,(e,u)=>[-2.95,2.15,lerp(4.6,3.8,u),-3.1,2.15]],
    [4.2,.55,(e,u)=>[-2.7,1.1,lerp(8.4,7.8,u),-3.1,2.5]],
    [5.2,.55,(e,u)=>[-6.9,1.7,lerp(8.0,7.2,u),-7.0,1.9]],
    [7.35,.75,(e,u)=>[-6.4,2.1,lerp(5.6,4.7,u),-6.75,2.15]],
    [8.7,.1,(e,u)=>[1.4,1.2,lerp(8.4,8.8,u),.9,1.95]]],
  light:e=>e.n===4||e.n===5?[-2.4,3,2.6,0xff8a5a,.36]:e.n===7?[e.box.x+1.2,3.6,2.2,0xffd98a,.36]:null,
  setup(all,e){e.box=new T.Vector3(-6,0,0);const lens=glass(all,[[4.5,-.27,.08,.18],[4.85,.25,.1,.2],[5.1,-.1,-.12,.14],[5.6,.28,-.05,.13]],[5.2,7.35]);return {lens,update(){e.box.x=-6.2}}}})

/* Налоговая: «Печать поставлена». Каждый удар кулаком роняет печать, на полу остаётся бумажный человек с оттиском. */
function sealed(root,world,i){
  const all=group(root),stamp=group(all),wood=paint(0x6b2f22,.3,.08),red=paint(0xb8202a,.3,.05),gold=paint(0xf0b83c,.2,.75),rubber=paint(0x8a0f1c,.5,.02),HITS=[1.15,1.75,2.55],FREE=3.35,PEEL=4.35,flipped=i?-1:1
  box(stamp,rubber,0,.09,0,2.9,.18,2.3,.05);box(stamp,red,0,.42,0,3.0,.5,2.4,.1);box(stamp,gold,0,.7,0,3.04,.1,2.44,.04);const stem=mesh(stamp,new T.LatheGeometry([[.95,.72],[.7,.86],[.36,1.15],[.27,1.6],[.36,2.0],[.6,2.3],[.68,2.65],[.5,3.0],[.0,3.12]].map(p=>new T.Vector2(...p)),40),wood,0,0,0);stem.castShadow=true;hoop(stamp,gold,0,1.16,0,.38,.05).rotation.x=pi/2
  const plate=mesh(stamp,new T.PlaneGeometry(2.4,.42),new T.MeshBasicMaterial({map:texture((c,w,h)=>{c.fillStyle='#ffe9a4';c.fillRect(0,0,w,h);c.fillStyle='#8a0f1c';c.font='900 84px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('BEZAHLT',w/2,h*.54)},640,112)}),0,.42,1.22);plate.scale.x=flipped
  const shade=mesh(all,new T.PlaneGeometry(3.4,2.8),new T.MeshBasicMaterial({color:0x05030a,transparent:true,opacity:0,depthWrite:false}),0,.03,0);shade.rotation.x=-pi/2;shade.castShadow=false
  // Бумажный двойник: весь боец, сплющенный до листа, и оттиск на нём.
  const twin=halves(root),sheet=group(all),man=group(sheet),mark=mesh(sheet,new T.PlaneGeometry(2.1,1.0),new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,map:texture((c,w,h)=>{c.strokeStyle=c.fillStyle='#d8101e';c.lineWidth=16;c.strokeRect(18,18,w-36,h-36);c.lineWidth=5;c.strokeRect(38,38,w-76,h-76);c.font='900 128px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('BEZAHLT',w/2,h*.44,w-100);c.font='900 40px Arial';c.fillText('31 ДЕК  •  FINANZAMT',w/2,h*.76,w-110);c.globalCompositeOperation='destination-out';for(let k=0;k<240;k++){c.globalAlpha=.5;c.beginPath();c.arc(Math.random()*w,Math.random()*h,Math.random()*5,0,7);c.fill()}},640,300)}),0,1.45,.12);mark.rotation.z=.22;mark.renderOrder=6
  for(const h of twin.sides){man.add(h.g);h.wad.visible=false}man.position.y=-1;mark.scale.x=flipped;man.scale.z=.035
  const {spill,dry,flow,used,stains}=gore(all,280,90),pool=mesh(all,new T.CircleGeometry(1,44),stains.material,0,.02,.1);pool.rotation.x=-pi/2;const w=new T.Vector3();let took=false,k=0
  return {root:all,hide(){dry();twin.clear();took=false},update({t,dt,me,foe,hip,fx,x,s,D,calm}){
    if(t<.03){k=0;if(took){twin.clear();took=false}if(used())dry()}
    const n=HITS.filter(a=>t>=a).length,next=HITS[n],prev=HITS[n-1]??-1,fall=next?clamp((t-next+.17)/.17)**2:0,lift=ramp(t,prev+.08,prev+.38),HIGH=n?3.6:5.6,rest=[0,1.55,.62,.12][n]
    stamp.visible=t>.35&&t<4.1;const up=n===3?(t<FREE?0:9*ramp(t,FREE,FREE+.6)):lift*(HIGH-rest);stamp.position.set(0,n===0?lerp(lerp(8,HIGH,ramp(t,.35,.75)),1.55,fall):n===3?rest+up:lerp(rest+up,[0,.62,.12][n],fall),.05);stamp.rotation.z=(calm?.3:1)*(.03*twitch(t,5)*(1-fall)+(prev>0?.05*Math.exp(-(t-prev)*9)*Math.sin((t-prev)*40):0))
    shade.visible=t>.3&&t<FREE;shade.material.opacity=.5*ramp(t,.3,.9)
    me.flat=n===0?0:n===1?lerp(0,.42,ramp(t,HITS[0],HITS[0]+.05)):n===2?.78:.97;me.scale=t<HITS[2]+.25?1:0;me.ry=-1.3;me.z=.05;me.x=.1*twitch(t,40)*Math.exp(-Math.max(0,t-prev)*7)*Number(n>0)
    me.act={R:[.25,1.35,1.0+.08*twitch(t,15)],L:[.25,1.35,-1.0-.08*twitch(t,13)],yell:t>.4,shut:1.15,nod:.02+.3*ramp(t,.4,.6)*(1-ramp(t,HITS[0]-.02,HITS[0])),look:0}
    if(t<.35){me.act.nod=.02;me.act.yell=false}
    // Победитель стучит кулаком сверху вниз.
    const beat=HITS.reduce((m,a)=>{const u=ramp(t,a-.42,a-.2)*(1-ramp(t,a+.12,a+.26)),h=ramp(t,a-.12,a);return u>m.u?{u,h}:m},{u:0,h:0}),catchIt=ramp(t,5.0,5.2)
    stand(foe,D,Math.max(D,2.9),false);const a=foe.act;a.R=blend(a.R,[.62,lerp(1.75,.35,beat.h),.35],beat.u);a.L=blend(a.L,[.5,.2,-.4],beat.u);a.lean=-.16*beat.u*beat.h;a.yell=beat.u*beat.h>.4;a.h=-.12*beat.u*beat.h
    while(k<n){const last=k===2,y=[1.5,.6,.15][k];k++;fx.jolt(last?1:.75);fx.puff(x,.2,last?22:12,1.3);burst(spill,w,0,y,.9,(last?120:45)*(calm?.35:1),last?6.5:4,last?2.6:1.4,last?.1:.07);burst(spill,w,-1.2,y,.4,calm?6:18,3,1);burst(spill,w,1.2,y,.4,calm?6:18,3,1);fx.debris(x,2.2,.4,last?22:10,[0xfff6dc,0xf1e3b8,0xffffff],[.3,.4,.012],1.1)}
    const soak=ramp(t,HITS[2],HITS[2]+.8);pool.visible=t>HITS[2];pool.scale.set(.5+1.5*soak,.4+1.15*soak,1)
    // Лист: лежит, отлипает, порхает и шлёпает прямо в камеру.
    const peel=ramp(t,PEEL,PEEL+.45),fly=ramp(t,PEEL+.35,PEEL+1.0),stuck=ramp(t,5.35,6.1);sheet.visible=twin.ready&&t>HITS[2]+.2&&t<6.15
    sheet.rotation.set(-pi/2*(1-peel)+.18*twitch(t,7)*fly*(1-ramp(t,5.25,5.35)),0,.16*twitch(t,5)*fly*(1-ramp(t,5.25,5.35))+.05);sheet.position.set(.2*fly,lerp(.05+.35*peel,-.2,fly)-1.5*stuck,lerp(1.35*(1-peel)+.1,4.1,fly**2));mark.position.y=hip+.15
    if(dt)flow(dt)
  },after({t,rig,me}){if(!took&&t>.03&&t<.55){took=true;twin.take(rig,root,-1);}}}
}
const verdict=film(sealed,'arena2',{colors:['#a3262b','#4a1420','#12060c'],
  shots:[
    [0,.55,portrait('him',.25,-.2,4.6,3.7,.03)],
    [.85,.7,(e,u)=>[e.her.x-.7,e.her.y+.0,lerp(4.6,4.2,u),e.her.x-.1,e.her.y+.1]],
    [1.3,.35,(e,u)=>[.7,.6,lerp(8.6,8.2,u),.3,2.2]],
    [1.95,.75,(e,u)=>[-.5,1.0,lerp(6.2,5.7,u),0,1.4]],
    [2.6,.7,portrait('her',-.7,-.1,4.4,3.9,-.1)],
    [2.95,.45,(e,u)=>[.5,.7,lerp(7.6,8.2,u),.1,1.6]],
    [4.35,.25,(e,u)=>[.0,lerp(6.2,6.8,u),lerp(3.4,3.0,u),0,.1,.0]],
    [5.6,.6,(e,u)=>[.2,1.75,7.6,.2,1.85]],
    [7.35,.15,(e,u)=>[1.4,1.15,lerp(8.2,8.8,u),1.0,1.9]]],
  light:e=>e.n===1||e.n===4?[e.her.x-1.2,3,2.2,0xffd0a0,.36]:e.n===0?[1.2,3,2.2,0xffd0a0,.34]:null,
  setup(all){return {lens:glass(all,[[1.72,.26,.08,.14],[2.3,-.26,-.04,.16],[3.3,-.27,.09,.22],[3.42,.25,-.05,.2],[3.6,.04,.15,.14]],[1.95,2.6,4.35])}}})

/* Кухня: «Паста готова!». Варится в кастрюле, поднимается на вилке в клубке спагетти. */
const CLICK=[2.04,2.2] // когда ручку повернули на MAX
function boil(root,world,i){
  const all=group(root),pot=group(all),steel=paint(0xc3ccd8,.16,.85),dark=paint(0x1b1d26,.5,.2),R=1.45,RIM=1.98,FIRE=2.3,DUCKED=3.55,STAB=4.35,LIFT=4.75,flipped=i?-1:1
  const wall=mesh(pot,new T.CylinderGeometry(R,R*.96,1.75,56,1,true),new T.MeshStandardMaterial({color:0xc3ccd8,roughness:.16,metalness:.85,side:T.DoubleSide}),0,1.12,0);hoop(pot,steel,0,RIM,0,R,.07).rotation.x=pi/2;hoop(pot,steel,0,.3,0,R*.96,.05).rotation.x=pi/2;for(const q of [-1,1]){const h=hoop(pot,dark,q*(R+.12),1.55,0,.26,.075);h.rotation.y=0}
  box(pot,dark,0,.12,0,3.4,.2,2.9,.08)
  const water=new T.MeshStandardMaterial({color:0xe9d9a0,roughness:.12,metalness:.05,emissive:0x4a3a10,emissiveIntensity:.4}),SOUP=new T.Color(0xe9d9a0),SAUCE=new T.Color(0xc4121a),brew=mesh(pot,new T.CircleGeometry(R*.985,56),water,0,RIM-.22,0);brew.rotation.x=-pi/2
  const bubbles=Array.from({length:22},(_,j)=>({o:ball(pot,water,0,0,0,.1),j})),flames=Array.from({length:22},(_,j)=>{const a=j/22*2*pi,o=mesh(pot,new T.ConeGeometry(.13,.7,10),new T.MeshBasicMaterial({color:j%3?0x3fa8ff:0xffa02a,transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending}),Math.cos(a)*1.5,.4,Math.sin(a)*1.35);o.castShadow=false;return {o,j}})
  const dial=group(pot,0,.98,R+.03);tube(dial,dark,0,0,.04,.36,.12).rotation.x=pi/2;const pin=box(dial,paint(0xff3b2a,.3,.05),0,.2,.095,.075,.3,.05);const turn=group(dial);turn.add(pin);const max=mesh(dial,new T.PlaneGeometry(.9,.24),new T.MeshBasicMaterial({transparent:true,map:texture((c,w,h)=>{c.fillStyle='#17181f';c.font='900 70px Arial';c.textAlign='center';c.textBaseline='middle';c.fillText('0      MAX',w/2,h/2)},320,84)}),.05,.5,.02);max.scale.x=flipped
  // Спагетти: пучок в руке, пряди на голове, клубок на вилке.
  const pasta=paint(0xf6c94c,.4,.02),sauce=paint(0xc4121a,.18,.02),noodle=(g,pts,r=.045)=>mesh(g,new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p))),20,r,7,false),pasta,0,0,0)
  const bunch=group(all);for(let k=0;k<26;k++){const a=k*2.4,r=.032*Math.sqrt(k);tube(bunch,pasta,Math.cos(a)*r,.3,Math.sin(a)*r,.02,1.5)}box(bunch,paint(0xd3202f,.5,0),0,.1,0,.34,.2,.34,.05)
  const salt=group(all);tube(salt,paint(0xffffff,.2,.03),0,0,0,.17,.42,.2);tube(salt,steel,0,.28,0,.12,.16,.17);const loose=Array.from({length:16},(_,j)=>{const a=j/16*2*pi,g=group(pot,Math.cos(a)*R*.98,RIM,Math.sin(a)*R*.98);g.rotation.y=-a;noodle(g,[[-.35,-.15,0],[-.05,.1,0],[.1,.02,.02],[.13,-.35-.1*(j%4),.05],[.1,-.6-.14*(j%3),.0]]);return g})
  const wig=group(all);for(let j=0;j<18;j++){const a=j/18*2*pi,q=.5+.06*(j%3);const face=Math.sin(a)>.35?.42:0;noodle(wig,[[0,.42,0],[Math.cos(a)*.35,.42,Math.sin(a)*.33],[Math.cos(a)*q,.1+face*.55,Math.sin(a)*q],[Math.cos(a)*(q+.03),-.25-.1*(j%4)+face,Math.sin(a)*(q+.03)]],.05)}
  const fork=group(all),tine=paint(0xaab4c2,.6,.25);for(const q of [-1.5,-.5,.5,1.5]){const o=tube(fork,tine,q*.3,.75,0,.075,1.7,.045);o.castShadow=true}box(fork,tine,0,1.62,0,1.14,.26,.16,.07);tube(fork,tine,0,3.6,0,.13,3.9,.1)
  const nest=group(all);for(let k=0;k<30;k++){const y=(k/29-.5)*1.35,r=.86*Math.sqrt(1-(y/.95)**2)+.05*(k%3),o=hoop(nest,k%6===5?sauce:pasta,0,y,0,r,.062);o.rotation.set(pi/2+.16*Math.sin(k*2.1),.16*Math.cos(k*1.7),0)}for(let j=0;j<12;j++){const a=j/12*2*pi;noodle(nest,[[Math.cos(a)*.75,-.4,Math.sin(a)*.75],[Math.cos(a)*.82,-.8,Math.sin(a)*.8],[Math.cos(a+.2)*.72,-1.25-.16*(j%4),Math.sin(a+.2)*.7]],.055)}
  const {spill,dry,flow,used}=gore(all,260,70),w=new T.Vector3(),flung=thrown();let fell=false,stab=false,steam=0,drip=0,grain=0
  return {root:all,hide:dry,update({t,dt,me,foe,hip,fx,x,s,D,calm}){
    if(t<.3){fell=stab=false;steam=drip=grain=0;if(used())dry()}
    const amp=calm?.35:1,hot=ramp(t,FIRE,FIRE+.35),red1=ramp(t,DUCKED,DUCKED+.4),land=.42,boil1=(.25+.75*hot)*ramp(t,.6,.9),lift=ramp(t,LIFT,LIFT+.85),out=ramp(t,.5,.72)
    pot.position.y=drop(t,land);pot.position.x=.012*hot*twitch(t,63)*amp;if(!fell&&t>land){fell=true;fx.jolt(.8);fx.puff(x,.2,18,1.3)}
    water.color.copy(SOUP).lerp(SAUCE,red1);water.emissive.setHex(red1>.5?0x5a0008:0x4a3a10)
    for(const {o,j} of bubbles){const u=(t*(1.1+j%5*.22)*(.5+hot)+j*.137)%1,a=j*2.4,r=R*.9*Math.sqrt((j+.5)/22);o.position.set(Math.cos(a)*r,RIM-.24+.1*u,Math.sin(a)*r);o.scale.setScalar((.04+.17*u*(j%3===0?1.3:.8))*boil1*(u<.94?1:0)+.001)}
    for(const {o,j} of flames){const k=.35+.95*hot+.22*twitch(t*17+j*2.3,1);o.scale.set(1,k,1);o.position.y=.16+.33*k;o.visible=t>.5}
    turn.rotation.z=flipped*(.9-2.0*ramp(t,...CLICK))
    loose.forEach((g,j)=>{g.visible=t>1.75;g.position.y=RIM+.02+.03*twitch(t*9+j,1)*boil1;g.scale.setScalar(clamp((t-1.75-.01*j)/.12)+.001)})
    // Проигравший стоит в кастрюле, краснеет, уходит под воду и возвращается на вилке.
    const gasp=ramp(t,3.82,4.0),sink=t<LIFT?ramp(t,DUCKED-.25,DUCKED+.1)-.68*gasp+.12*ramp(t,STAB-.03,STAB+.05):.44*(1-lift),bob=.05*twitch(t,11)*hot*amp
    me.z=0;me.x=0;me.ry=-1.15+.25*twitch(t,3)*(1-lift)+(t>LIFT-.3?(calm?0:2)*pi*ramp(t,LIFT-.35,LIFT+.9):0);me.y=t<LIFT-.3?bob-.35*(1-out)-(hip+.2)*sink:lerp(-.44*(hip+.2),1.35,lift);me.rz=.05*twitch(t,7)*hot*(1-lift)
    me.tint=[1.6,.3,.22,.72*ramp(t,FIRE+.1,DUCKED-.1)*(1-.35*lift)]
    const up=t>FIRE?1:0;me.act={R:[.45,lerp(.75,1.35+.12*twitch(t,17),up),.95],L:[.45,lerp(.75,1.35-.12*twitch(t,15),up),-.95],yell:t>.75,shut:t>STAB?.12:t>FIRE?1.2:.9,nod:.05+.12*up,look:0,roll:.1*twitch(t,9)*hot*(1-lift),rf:[.1+.2*twitch(t,6)*lift,lerp(0,.1,lift),.3],lf:[.1-.2*twitch(t,6)*lift,lerp(0,.1,lift),-.3]}
    if(t>LIFT){me.act.R=[.35,.0,.75];me.act.L=[.35,.0,-.75];me.act.yell=true}
    // Победитель: кидает пасту, солит, крутит ручку, пробует.
    const throw1=ramp(t,1.1,1.35)*(1-ramp(t,1.85,2.0)),shake=ramp(t,2.75,2.95)*(1-ramp(t,3.4,3.6)),twist=ramp(t,1.95,2.05)*(1-ramp(t,2.45,2.6)),kiss=ramp(t,5.75,5.95),X=Math.max(2.55,D);stand(foe,D,lerp(D,2.6,ramp(t,.7,1.05)),t>.7&&t<1.05&&D>2.7)
    const a=foe.act;a.R=blend(blend(a.R,[.7,1.25-.25*ramp(t,1.6,1.75),.2],throw1),[1.05,1.02+.14*twitch(t,24),.34],shake);a.R=blend(a.R,[.8,-.1,.55],twist);a.lean=-.12*Math.max(throw1,shake)-.2*twist;a.h=-.25*twist;a.yell=t>1.2&&t<1.6||t>5.8&&t<6.3
    if(kiss){a.R=blend(a.R,[lerp(.34,.75,ramp(t,6.05,6.2)),1.0+.2*ramp(t,6.05,6.2),.1],kiss)}
    // Пачка в кулаке, солонка дырочками вниз, ручку крутит щепотью, в конце щепоть у губ и раскрытая ладонь.
    a.hold=t>1&&t<1.66?{R:{r:.16,up:[.48,.88,0]}}:t>2.72&&t<3.5?{R:{r:.185,up:[.745+.1*twitch(t,24),-.667,0],bend:.95}}:twist>.3?{R:{pose:'pinch',palm:[.75,-.3,-.6]}}:kiss>.4&&t<7?{R:{pose:t<6.06?'pinch':'open',palm:t<6.06?[-.7,.5,0]:[-.2,1,.2]}}:null
    if(dt&&shake>.5&&t>grain){grain=t+.02;fx.dust.spawn(x+s*rnd(.5,1.0),RIM+1.6,rnd(-.1,.5),0,-1.5,0,0xffffff,.05,.6,{fall:6,alpha:1})}
    if(dt&&t>.8&&t<5.2&&t>steam){steam=t+(calm?.16:.05)/(.5+hot);fx.dust.spawn(x+rnd(-1.1,1.1),RIM+.1,rnd(-.6,.9),rnd(-.2,.2),rnd(1.1,2.4),0,red1>.5?0xffb0a8:0xffffff,rnd(.2,.5),rnd(.7,1.2),{drag:.3,alpha:.32,grow:.6})}
    if(dt&&t>DUCKED&&t<LIFT&&t>drip){drip=t+.06;burst(spill,w,rnd(-.8,.8),RIM,.6,calm?2:7,2.2,2.6,.08)}
    // Вилка втыкается, накручивает и поднимает.
    const down=ramp(t,STAB-.22,STAB);fork.visible=t>STAB-.3;const base=lerp(lerp(7.5,hip+.3,down),hip+2.05,lift);fork.position.set(-.05,base,-.42*lift);fork.rotation.y=me.ry*1.0
    if(!stab&&t>STAB){stab=true;fx.jolt(.9);burst(spill,w,0,RIM+.55,.6,calm?40:130,4.6,3.4,.1)}
    nest.visible=t>LIFT-.05;nest.position.set(0,lerp(.4,hip+1.35+.05,lift),0);nest.rotation.y=me.ry*1.2;nest.scale.setScalar(.95)
    if(dt&&t>LIFT+.2&&t>drip){drip=t+.05;spill(w.set(rnd(-.7,.7),hip+.6,rnd(0,.7)),0,0,0,rnd(.03,.07))}
    if(dt)flow(dt)
  },after({t,head,own}){
    wig.visible=t>1.85&&t<DUCKED+.05||t>3.82;wig.position.set(head.x,head.y+.12,head.z);
    const go=clamp((t-1.62)/.24);bunch.visible=t>1.02&&go<1;bunch.scale.setScalar(ramp(t,1.02,1.14)+.001);flung.go(bunch,()=>own.grips.R.put(bunch,-.15),go,w.set(.1,RIM-.3,.3),.3,2.2*go)
    salt.visible=t>2.75&&t<3.5;if(salt.visible){salt.scale.setScalar(ramp(t,2.75,2.86)+.001);own.grips.R.put(salt,-.02)}
  }}
}
const chef=film(boil,'arena3',{colors:['#d9741a','#8a2412','#1c0806'],
  shots:[
    [0,.1,(e,u)=>[.8,.8,lerp(8.4,7.6,u),.5,2.0]],
    [.8,.7,(e,u)=>[.35,2.6,lerp(5.0,4.5,u),.1,2.65]],
    [1.55,.45,(e,u)=>[1.4,2.3,lerp(7.2,6.6,u),1.15,2.3]],
    [2.45,.8,(e,u)=>[.35,1.0,lerp(4.4,3.9,u),.05,.95,.8]],
    [3.0,.85,(e,u)=>[e.him.x+.3,e.him.y+.05,lerp(4.6,3.7,u),e.him.x+.05,e.him.y]],
    [4.05,.6,(e,u)=>[1.0,3.1,lerp(6.6,6.0,u),.55,2.3]],
    [4.65,.8,(e,u)=>[.5,2.8,lerp(5.7,5.1,u),.05,2.4]],
    [5.95,.45,(e,u)=>[.5,1.5,lerp(8.4,9.0,u),.2,lerp(2.4,3.3,u)]],
    [6.95,.85,(e,u)=>[e.him.x+.4,e.him.y-.1,lerp(5.2,4.4,u),e.him.x,e.him.y-.3]],
    [7.9,.2,(e,u)=>[1.6,1.4,lerp(9.2,9.8,u),1.2,2.6]]],
  light:e=>e.n===3||e.n===4?[.8,1.6,2.8,0xff7a2a,.4]:e.n===8?[1.2,4.4,2.4,0xffd09a,.36]:null,
  setup(all){return {lens:glass(all,[[5.32,-.26,.08,.18],[5.4,.26,.1,.2],[5.52,-.05,-.13,.14],[7.2,.28,-.08,.13]],[5.95,7.9]),update({t,g,foe,D,s},{n}){
    // Крупно ручка: на этот план победитель стоит спереди у плиты и сам поворачивает её.
    if(n!==3||!foe.act)return
    const tall=statures[g.winner.hero],h=Math.min(0,1.2-tall),X=.95,Z=2.05,off=ramp(t,CLICK[1]+.01,CLICK[1]+.11),u=ramp(t,...CLICK),a=lerp(4.5,2.95,s>0?u:1-u);foe.x=D-X;foe.z=Z;foe.ry=0
    foe.act={...calmPose(),walk:0,look:0,h,lean:-.12,R:[-.05,.12,.62],L:[X-.35*off,.98-tall-h-.3*off,1.67-Z+.1*off],hold:{L:{pose:'cup',palm:[0,0,-1],face:[-Math.cos(a),Math.sin(a),0]}}}
  }}}})

/* Студия: «Кря!». Уточку сжали, она обиделась. */
function quack(root){
  const all=group(root),bird=group(all),yolk=paint(0xffc81f,.5,.0),amber=paint(0xf0a010,.5,.0),orange=paint(0xff7a1a,.3,.02),ink=paint(0x17131c,.1,.1),gum=paint(0xb3162c,.35,.0),white=paint(0xffffff,.25,.0),gold=paint(0xffc93c,.15,.8),shell=paint(0xfff1d6,.45,.0);shell.side=T.DoubleSide
  const GROW=2.05,BIG=2.8,REAR=2.95,BITE=3.3,TOSS=4.3,GULPS=[4.95,5.35,5.75],DOWN=5.95,LAY=7.35,CRACK=8.3,S=2.1,SIT=.62,LET=.13,FOOT=.24
  const round=(g,m,x,y,z,a,b=a,c=a)=>{const o=mesh(g,new T.SphereGeometry(1,48,32),m,x,y,z);o.scale.set(a,b,c);return o}
  // Утка смотрит в −X, на проигравшего.
  const belly=round(bird,yolk,0,SIT,0,.92,.62,.72),tail=round(bird,yolk,.88,.98,0,.3,.2,.3);tail.rotation.z=.7;const wings=[-1,1].map(z=>{const g=group(bird,.1,.78,z*.62);round(g,amber,.12,-.02,z*.08,.5,.32,.12);return {g,z}})
  const kicks=[0,1].map(()=>round(bird,yolk,0,0,0,.16)) // проглоченный колотится изнутри
  const neck=group(bird,-.42,.92,0),throat=mesh(neck,new T.CylinderGeometry(.36,.43,1,36),yolk,0,.3,0),craw=round(neck,yolk,.12,-.12,0,.52,.5,.52),lump=round(neck,yolk,0,0,0,.01),head=group(neck,0,.6,0);round(head,yolk,0,0,0,.56,.54,.54)
  const upper=group(head,-.4,-.02,0),lower=group(head,-.38,-.12,0);const ub=round(upper,orange,-.3,.05,0,.46,.13,.4);ub.rotation.z=-.08;round(lower,orange,-.26,-.04,0,.4,.1,.35);round(lower,gum,-.24,.02,0,.33,.06,.28);round(upper,gum,-.26,-.02,0,.36,.06,.3)
  const fangs=[];for(let k=0;k<7;k++){const a=(k/6-.5)*2.5,px=-.28-.4*Math.cos(a),pz=.34*Math.sin(a),u=mesh(upper,new T.ConeGeometry(.045,.17,12),white,px,-.05,pz),l=mesh(lower,new T.ConeGeometry(.04,.14,12),white,px+.05,.05,pz*.88);u.rotation.x=pi;fangs.push(u,l)}
  const glow=new T.MeshBasicMaterial({color:0xff2410}),eyes=[-1,1].map(z=>{const g=group(head,-.32,.17,z*.36),calmEye=group(g),mad=group(g);ball(calmEye,ink,0,0,0,.115,.14,.1);ball(calmEye,white,-.04,.05,z*.07,.035);ball(mad,glow,0,0,0,.14,.14,.11);ball(mad,ink,-.05,0,z*.07,.05,.09,.05);const brow=box(mad,ink,-.05,.13,z*.03,.28,.07,.12,.03);brow.rotation.z=.45;return {calmEye,mad}})
  const crown=group(head,.02,.5,0);tube(crown,gold,0,.06,0,.32,.14,.3,28);for(let k=0;k<7;k++){const a=k/7*2*pi,c=mesh(crown,new T.ConeGeometry(.075,.24,8),gold,Math.cos(a)*.28,.23,Math.sin(a)*.28);ball(crown,k%2?0xff3a5a:0x4ab4ff,Math.cos(a)*.29,.36,Math.sin(a)*.29,.05)}
  // Яйцо: низ с рваным краем стоит, верх с таким же краем становится шапкой.
  const jag=up=>{const N=48,R=10,P=[],I=[],rim=a=>.06+.075*(Math.abs((a/(2*pi)*11)%1-.5)*2-.5);for(let j=0;j<=R;j++)for(let k=0;k<=N;k++){const a=k/N*2*pi,y0=rim(a),y=up?lerp(y0,1,j/R):lerp(-1,y0,j/R),r=Math.sqrt(Math.max(0,1-y*y))*(y>0?1-.12*y:1);P.push(Math.cos(a)*r*.68,y*.82,Math.sin(a)*r*.68)}for(let j=0;j<R;j++)for(let k=0;k<N;k++){const a=j*(N+1)+k,b=a+N+1;I.push(a,b,a+1,b,b+1,a+1)}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();return g}
  const egg=group(all),cup=mesh(egg,jag(false),shell,0,.82,0),cap=mesh(all,jag(true),shell,0,0,0),goo=round(egg,paint(0xb00a1e,.2,.0),0,.74,0,.6,.1,.6)
  const cracks=[];for(let k=0;k<11;k++){const c=box(egg,ink,0,0,0,.2,.018,.02);const a=(k/11-.5)*3+pi/2;c.position.set(Math.cos(a)*.69,.85+(k%2?.04:-.04),Math.sin(a)*.69);c.rotation.set(0,-a+pi/2,k%2?.5:-.5);cracks.push(c)}
  const shade=shadow(all,0,.02,0,2,1.6,.5),nest=shadow(all,0,.02,0,1.5,1.2,.5),{spill,dry,flow,used}=gore(all,300,80),w=new T.Vector3(),q=new T.Vector3();let bit=false,bites=0,born=false,open1=false,eggX=0,capAt=0,carried=.9
  return {root:all,hide:dry,update({t,dt,me,foe,hip,fx,x,s,D,calm}){
    if(t<.3){bit=born=open1=false;bites=0;if(used())dry()}
    const amp=calm?.35:1,big=clamp((t-GROW)/(BIG-GROW)),grow=big<=0?0:big*(1+.12*Math.sin(big*22)*(1-big)),size=lerp(.52,S,grow),mad=t>1.55,squeeze=ramp(t,.95,1.05)*(1-ramp(t,1.2,1.35)),roll=ramp(t,FOOT-.02,.62),hh=hip+1.28
    const rear=ramp(t,REAR,REAR+.2)*(1-ramp(t,BITE-.12,BITE)),bite=ramp(t,BITE-.12,BITE),toss=ramp(t,TOSS,TOSS+.32),back=ramp(t,DOWN,DOWN+.35),hold=bite*(1-toss),sky=toss*(1-back)
    // Шея сама вытягивается так, чтобы клюв накрыл проигравшего любого роста по пояс.
    const need=(hh+1.34)/S-.92,LEN=need/Math.cos(.42),BX=.68*S+Math.sin(.42)*LEN*S,len=lerp(lerp(.6,LEN,hold)+.2*hold*ramp(t,BITE+.1,BITE+.5),.42,sky),hop=clamp((t-LAY)/.42),strain=ramp(t,6.95,7.2)*(1-ramp(t,LAY,LAY+.1))
    const X1=lerp(1.05,BX,grow),gulp=Math.max(...GULPS.map(g=>ramp(t,g-.12,g)*(1-ramp(t,g,g+.2))))
    bird.position.set(lerp(lerp(D-.72,X1,roll),BX-2.9,smooth(hop)),(1-roll)*(t<FOOT?lerp(carried,.1,clamp((t-LET)/(FOOT-LET))**2):.1+.8*Math.abs(Math.sin((t-FOOT)*8.5)))+1.1*Math.sin(pi*hop)+.03*strain*twitch(t,60)*amp,lerp(.25,0,grow));const sq=.42*squeeze+.13*strain-.05*gulp-.12*Math.sin(pi*hop)
    bird.scale.set(size*(1+.6*sq),size*(1-sq),size*(1+.6*sq));bird.rotation.y=(roll<1?-roll*(1-roll)*7*amp:0)+lerp(.42,.16,bite*(1-back));bird.visible=true;if(t<.12)bird.scale.multiplyScalar(ramp(t,-.02,.08)+.001)
    for(const e of eyes){e.calmEye.visible=!mad;e.mad.visible=mad;e.mad.scale.setScalar(1+.35*strain)}for(const f of fangs)f.visible=t>GROW;crown.visible=t>8.95;crown.position.y=.5+5*(1-clamp((t-8.95)/.25))**2
    const chew=t>BITE+.12&&t<TOSS?Math.max(0,Math.sin((t-BITE-.12)*17)):0
    neck.position.x=lerp(-.42,-.68,grow);neck.rotation.z=-.32*rear+.42*hold-.12*sky+.05*hold*twitch(t,17)*amp;neck.rotation.y=.1*hold*twitch(t,13)*amp;head.position.y=len;head.rotation.z=-.12*rear+1.15*hold-(.37+.75*ramp(t,GULPS[2]+.02,GULPS[2]+.16))*sky+.12*strain;throat.scale.y=len+.05;throat.position.y=len/2-.02
    const gape=t<REAR?0:t<BITE?rear:t<TOSS?.2+.32*chew:t<DOWN?.36+.45*gulp:0;upper.rotation.z=-.72*gape;lower.rotation.z=.68*gape+(t>1.03&&t<1.35?.3:0)
    // Ком едет вниз по шее, брюхо раздувается, внутри кто-то пинается.
    const slide=clamp((t-GULPS[2]-.02)/.6),full=ramp(t,DOWN+.25,DOWN+.5)*(1-ramp(t,LAY,LAY+.12));lump.scale.setScalar(slide>0&&slide<1?.56*Math.sin(pi*clamp(slide*1.1+.04))**.4+.01:.01);lump.position.y=lerp(len-.25,-.35,slide)
    belly.scale.set(.92*(1+.1*full),.62*(1+.2*full),.72*(1+.2*full));belly.position.y=SIT*(1+.2*full)
    kicks.forEach((o,k)=>{const p=full*Math.max(0,twitch(t*1.0+k*.37,15-k*3))*(1-strain*.6);o.position.set(-.3+.55*k+.05*twitch(t,7+k),SIT+.16-.22*k,.42+.36*p);o.scale.set(.25,.2,.25)})
    for(const {g,z} of wings)g.rotation.x=-z*(.15+.5*Math.max(0,twitch(t,14))*(t>GROW&&t<BITE+.3||hop>0&&hop<1?1:.1))
    shade.position.set(bird.position.x,.02,bird.position.z);shade.scale.setScalar(size*(1-.3*Math.sin(pi*hop)))
    // Проигравший: присел, сжал утку, отпрянул. Потом его держит клюв: голова внутри, ноги снаружи.
    const crouch=ramp(t,.6,.85)*(1-ramp(t,1.6,1.85)),fear=ramp(t,GROW,GROW+.3)
    if(t<BITE){me.x=-.55*ramp(t,GROW+.1,BIG)+.55*ramp(t,REAR,BITE-.05);me.act={R:blend(blend([.4,1.0,.7],[.78,-.35-.25*squeeze,.24],crouch),[.35,1.55,.5],ramp(t,REAR,REAR+.2)),L:blend(blend([.4,1.0,-.7],[.78,-.35-.25*squeeze,-.12],crouch),[.35,1.55,-.5],ramp(t,REAR,REAR+.2)),h:-.55*crouch-.12*ramp(t,REAR,BITE),lean:-.42*crouch+.22*fear,nod:-.1*crouch+.18*fear,look:0,yell:t>GROW+.1,shut:fear>.3?1.2:.9};me.ry=-.3;if(t<.6){me.act.R=[.36,-.02,.46];me.act.L=[.42,0,-.34]}}
    else if(t<DOWN){
      bird.updateMatrixWorld(true);head.localToWorld(q.set(0,0,0));q.x=(q.x-x)*s
      const [a,b,c]=GULPS,sink=(ramp(t,a-.06,a+.08)+ramp(t,b-.06,b+.08)+1.35*ramp(t,c-.06,c+.12))/3.35,th=neck.rotation.z+head.rotation.z,k=1-.18*sink,depth=lerp(1.34,-1.35,sink)+.05*chew,ux=Math.cos(th),uy=Math.sin(th),kick=t<c?1:0
      me.rz=th-pi/2;me.ry=-.25*(1-toss)+.12*twitch(t,13)*amp;me.x=q.x-ux*depth-ux*k*hh+hip*ux;me.y=q.y-uy*depth-uy*k*hh-hip+hip*uy;me.z=q.z;me.scale=k
      me.act={R:[.2,-.5,.4],L:[.2,-.5,-.4],rf:[.55*twitch(t,16)*kick,.3+.22*twitch(t,21),.22],lf:[-.55*twitch(t,16)*kick,.3-.22*twitch(t,21),-.22],yell:true}}
    else if(!open1&&t<CRACK){me.scale=.3;me.x=bird.position.x-.2;me.y=.95;me.z=0;me.rz=0;me.act=calmPose()}
    // Снесла: в скорлупе уменьшенный проигравший.
    eggX=BX+.1;const laid=t>LAY+.02,shaky=ramp(t,7.85,8.0)*(1-ramp(t,CRACK,CRACK+.05)),pop=clamp((t-LAY)/.3),spring=1+.3*Math.sin(pop*pi*2.5)*(1-pop);egg.visible=nest.visible=laid;egg.position.set(eggX,0,0);egg.scale.set(2-spring,spring,2-spring);egg.rotation.z=.16*shaky*twitch(t,31)*amp;nest.position.set(eggX,.02,0)
    cracks.forEach((c,k)=>c.visible=t>7.95+k*.03&&t<CRACK);goo.visible=t>=CRACK;const off=clamp((t-CRACK)/.4)
    cap.visible=laid;if(t<CRACK){cap.position.set(eggX,.82*spring,0);cap.scale.copy(egg.scale);cap.rotation.set(0,0,egg.rotation.z)}
    if(t>=CRACK){const up=ramp(t,CRACK+.05,CRACK+.3),turn=twitch(t,3)*.25*amp;me.scale=.52;me.rz=0;me.ry=-1.05+turn;me.x=eggX;me.z=0;me.y=lerp(-.45,.12,up)+.06*Math.abs(twitch(t,9))*(t<9?1:0)*amp;me.act={...calmPose(),R:[.3,.35,.35],L:[.3,.35,-.35],nod:.05,look:0,yell:t>8.6&&t<8.95,shut:.15}}
    capAt=off
    if(!bites&&t>BIG-.1){bites=1;fx.jolt(.8);fx.puff(x+s*BX,.2,20,1.4)}
    const spray=(n,v,up,z=.75)=>burst(spill,w,q.x-1.5*toss,Math.max(.6,q.y-1.75*bite*(1-toss)+.75*toss),z,calm?n*.3:n,v,up,.09)
    if(!bit&&t>BITE+.01){bit=true;fx.jolt(1);spray(130,4.6,1.6)}
    for(let k=1;k<4;k++)if(bites===k&&t>BITE+.18+k*.25){bites=k+1;fx.jolt(.5);spray(46,3.4,1)}
    GULPS.forEach((g,k)=>{if(bites===k+4&&t>g){bites=k+5;fx.jolt(.35);spray(k<2?34:14,2.6,2.6,.5)}})
    if(!born&&t>LAY+.05){born=true;fx.jolt(.6);fx.puff(x+s*eggX,.2,16,1.1)}
    if(!open1&&t>=CRACK){open1=true;fx.jolt(.7);burst(spill,w,eggX,.95,.3,calm?14:44,3,3,.06);fx.debris(x+s*eggX,1,.3,14,[0xfff1d6,0xffffff,0xffdf9e],[.14,.03,.12],1.1)}
    const kick=ramp(t,FOOT-.08,FOOT+.01)*(1-ramp(t,FOOT+.1,FOOT+.26)),awe=ramp(t,GROW+.1,BIG)*(1-ramp(t,6.2,6.5)),far=Math.max(D,BX+1.2*S+.25);stand(foe,D,lerp(lerp(D,far,ramp(t,GROW,BIG)),BX+1.75,ramp(t,LAY+.3,LAY+1)),t>GROW&&t<BIG||t>LAY+.3&&t<LAY+1);foe.act.look=0;if(t<LET+.04){const k=1-ramp(t,LET-.02,LET+.04);foe.act.R=blend(foe.act.R,[.72,.28,.36],k);foe.act.L=blend(foe.act.L,[.72,.28,-.36],k);foe.act.hold={R:{pose:'cup',palm:[.1,.25,-1]},L:{pose:'cup',palm:[.1,.25,1]}}}if(kick)foe.act.rf=[lerp(.2,.9,kick),lerp(0,.45,kick),.2];foe.act.lean=.14*awe;foe.act.nod=.02+.12*awe;foe.act.yell=awe>.5&&t<BITE+.9||t>CRACK&&t<CRACK+.5
    if(dt)flow(dt)
  },after({t,head:h,calm,own,local}){
    // Сначала утка у победителя в ладонях.
    if(t<LET){local(own.grips.R.at(w));local(own.grips.L.at(q));w.add(q).multiplyScalar(.5);bird.position.x=w.x;bird.position.z=w.z;bird.position.y=carried=w.y-SIT*.52}
    if(capAt<=0)return;const k=smooth(capAt);cap.scale.setScalar(.92);cap.position.set(h.x+.02,h.y+.12+.9*Math.sin(pi*k)*(k<1?1:0),h.z);cap.rotation.set(.1,0,.22+(calm?0:4*(1-k)))}}
}
const monster=film(quack,'arena5',{colors:['#e8a913','#7a3a0c','#170904'],
  shots:[
    [0,.1,(e,u)=>[1.1,.6,lerp(7.6,6.8,u),.9,1.5]],
    [.65,.75,(e,u)=>[.95,1.5,lerp(5.4,4.8,u),.5,1.35]],
    [1.6,.9,(e,u)=>[1.15,1.35,lerp(3.6,2.7,u),1.0,.62,.25]],
    [2.45,.5,(e,u)=>[1.1,.7,lerp(8.2,9.6,u),1.3,lerp(1.4,2.4,u)]],
    [3.35,.8,(e,u)=>[-1.9,1.5,lerp(6.8,6.2,u),.25,2.65]],
    [3.8,.75,(e,u)=>[-.5,1.5,lerp(8.9,8.3,u),.6,2.3]],
    [5.35,.7,(e,u)=>[-1.4,1.7,lerp(8.8,8.2,u),-.2,2.75]],
    [6.98,.85,(e,u)=>[-1.0,2.0,lerp(6.6,6.0,u),.05,3.1]],
    [7.75,.8,(e,u)=>[1.2,1.7,lerp(7.8,6.6,u),2.05,1.75]],
    [8.85,.45,(e,u)=>[2.0,1.0,lerp(9.6,9.2,u),2.0,2.1]],
    [9.75,.8,(e,u)=>[3.4,1.15,lerp(4.6,4.0,u),2.7,lerp(.95,1.2,u)]],
    [11.15,.1,(e,u)=>[1.5,1.2,lerp(11.2,11.8,u),1.45,2.4]]],
  light:e=>e.n===2?[.4,1.6,2.2,0xff5a3a,.36]:e.n>=4&&e.n<8?[.3,3.0,3.0,0xffc070,.36]:null,
  setup(all){return {lens:glass(all,[[3.98,-.3,.1,.2],[4.15,.3,-.06,.18],[4.7,.02,.19,.14],[5.0,-.26,-.1,.16]],[5.35,6.98])}}})

// Lidl: «Бус фарер!» по планам: фары, радость, водитель в дверях, взгляд сверху вниз, удар в замедлении, асфальт, ладони, отъезд.
const lastStop=film(terminus,'arena4',{colors:['#b3262c','#4a1220','#10060c'],
  shots:[
    [0,0,(e,u)=>[-.7,.55,lerp(8.2,7.4,u),.5,2.05]],
    [1.15,.0,portrait('him',.35,-.2,4.0,3.5,.1)],
    [1.8,.0,(e,u)=>[2.2,2.1,lerp(4.6,3.9,u),1.5,2.4,-1.5]],
    [2.75,.0,(e,u)=>[1.2,2.0,lerp(5.4,4.9,u),.8,2.35]],
    [3.4,.0,(e,u)=>[.9,1.7,lerp(5.2,5.8,u),.25,2.35]],
    [4.35,.0,(e,u)=>[-1.0,.6,lerp(6.8,6.2,u),-1.9,1.15]],
    [5.15,.0,(e,u)=>[2.0,2.35,lerp(4.4,4.0,u),1.4,2.5]],
    [5.95,.0,(e,u)=>[-2.3,.7,lerp(4.4,3.9,u),-3.1,.6]],
    [6.75,.0,(e,u)=>[.7,1.5,lerp(10.0,10.6,u),.4,2.1]]],
  light:e=>e.n===3||e.n===4||e.n===6?[1.0,3.6,2.8,0xffd0a0,.34]:null,
  setup(all){const {spill,dry,flow,used}=gore(all,190,60),w=new T.Vector3(),lens=glass(all,[[3.62,-.25,.09,.19],[3.75,.26,-.06,.15],[4.7,-.27,-.03,.13]],[4.35,5.15]);let hit=false,down=false,drip=0
    return {lens,hide:dry,update({t,dt,hip,calm}){if(t<.3){hit=down=false;drip=0;if(used())dry()}
      if(!hit&&t>3.1){hit=true;burst(spill,w,-.1,hip+1.35,.5,calm?35:105,4.6,1.8,.09)}if(!down&&t>3.8){down=true;burst(spill,w,-3.0,.35,.4,calm?10:34,2.6,1.4)}
      if(dt&&t>3.9&&t<5.2&&t>drip){drip=t+.09;spill(w.set(-3.7+rnd(-.1,.1),.45,.75),rnd(-.4,.2),.5,rnd(.1,.5),rnd(.025,.045))}if(dt)flow(dt)}}}})
// Ночная улица: «Опустошение». Начало снято крупно, дальше кадр с фото Вовы и крупный план сбоку, их не меняли.
const same=e=>{const p=e.own.cam(e.c.t,e.c);return [p[0],p[1],p[2],p[3],p[4],p[6]??0]}
const nightcap=film(toast,'arena6',{colors:['#2f7a3a','#123c2a','#050f12'],
  shots:[
    [0,.0,same],
    [.75,.8,portrait('him',.7,.25,4.5,3.8,.25)],
    [1.55,.75,portrait('her',-.7,-.2,4.5,4.0,-.35)],
    [2.15,.85,portrait('him',.5,-.15,4.0,3.4,.1)],
    [2.72,.9,portrait('him',.3,.0,3.9,3.0)],
    [3.3,.0,same],[5.5,.0,same],[7.3,.0,same]],
  light:e=>e.n>0&&e.n<5?[1.3,3,2.4,0xc8ffb0,.32]:null,
  setup(all){return {lens:glass(all,[[5.95,-.25,.09,.15],[6.7,.25,.06,.17]],[7.3],['#e6f08a','#a9bf3c','#66801c'])}}})

const makers={arena0:catfish,arena1:courier,arena2:verdict,arena3:chef,arena5:monster,dimosDoom:mixdown,dimosFatal:headliner,pashaDoom:gale,vovikoDoom:locked,yanchikFatal:garden,yanchikDoom:mob,albinaFatal:lips,pashaFatal:parcel,iraDoom:hoover,albinaDoom:flood,iraFatal:crab,vovikoFatal:encore,arena6:nightcap,arena4:lastStop,nastyaFatal:manicure,nastyaDoom:till}
export function finales(world,colors,fx){
  // Прогрев: крошечные копии под полом заставляют видеокарту заранее принять модели, картинки и шейдеры. По нескольку за кадр.
  const primer=group(world),queue=[];primer.position.y=-40;primer.scale.setScalar(1e-4)
  const prime=root=>{const seen=new Set();root.traverse(o=>{if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||Array.isArray(o.material)||o.material.isShaderMaterial&&o.renderOrder!==40)return;const id=o.geometry.id+'/'+o.material.id;if(!seen.has(id)){seen.add(id);queue.push(o)}})}
  const warmup=()=>{primer.clear();for(const o of queue.splice(0,10)){const twin=new T.Mesh(o.geometry,o.material);twin.frustumCulled=false;primer.add(twin)}}
  const ready=new Map(),still=new Map(),v=new T.Vector3(),hands={R:new T.Vector3(),L:new T.Vector3()},head=new T.Vector3();let now=null,ctx=null
  function get(key,i){
    const id=key+i
    if(!ready.has(id)){const root=group(world),own=makers[key](root,world,i,colors[i]);root.traverse(o=>{if(o.isMesh&&!o.material.transparent&&!o.material.isMeshBasicMaterial)o.castShadow=true});ready.set(id,{root,...own,base:root});prime(root)}
    return ready.get(id)
  }
  const keyOf=(kind,w,l,stage)=>{const scene=sceneOf(kind,w,l,stage);if(!scene)return;return Object.keys(scenes).find(k=>scenes[k]===scene)}
  const hide=s=>{s.base.visible=false;s.hide?.()}
  return {
    // Пока победитель рисует, собираем сцены, из которых он выбирает: само добивание начнётся без заминки.
    update(g,home,moves,calm,dt){
      now=null;if(queue.length||primer.children.length)warmup()
      if(g.phase==='trace'&&g.victor){const w=g.victor,l=g.fighters[1-w.id],next=g.picks.map(p=>keyOf(p.kind,w,l,g.stage)).find(k=>k&&!ready.has(k+l.id));if(next)hide(get(next,l.id))}
      const w=g.winner,key=g.phase==='result'&&w&&g.fatal&&keyOf(g.fatal,w,g.fighters[1-w.id],g.stage)
      for(const [id,s] of ready)if(!key||id!==key+(1-w.id))if(s.base.visible||s.hide)hide(s)
      if(!key)return
      const i=1-w.id,s=i?-1:1,x=home[i],l=g.fighters[i];now=get(key,i);now.base.visible=true;now.base.position.x=x;now.base.scale.x=s
      const t=g.time-g.since,me=moves[i],foe=moves[1-i]
      ctx={g,t,x,s,me,foe,fx,calm,dt,D:Math.abs(home[1]-home[0]),hip:statures[l.hero],i,hands,head,turn:0,local:p=>p.set((p.x-x)*s,p.y,p.z)}
      now.update(ctx);ctx.turn=me.rz
      // Сцена кончается, и победитель снова сам: дальше его победная поза. stay — остаётся в позе сцены до конца.
      if(foe.act&&!now.stay)foe.act.k=(foe.act.k??1)*(1-ramp(t,g.reveal-.35,g.reveal))
      if(foe.act?.k===0)foe.act=null
    },
    after(rigs){
      if(!now?.after)return
      const {i,local}=ctx;ctx.rig=rigs[i];ctx.own=rigs[1-i];for(const c of ['R','L'])local(hands[c].copy(rigs[1-i].spots[c]()));local(head.copy(rigs[i].spots.head()));now.after(ctx)
    },
    get cam(){if(!now)return null;const [x,y,z,lx,ly,cut=0,lz=0]=now.cam(ctx.t,ctx);return {cut,stay:now.stay,wide:now.wide??0,eye:v.set(ctx.x+ctx.s*x,y,z),look:[ctx.x+ctx.s*lx,ly,lz]}}
  }
}
