// Средний супер Янчика: с неба падает ларёк, она берёт из окошка водку и кидает бутылки. История из PERSONAZHI.md.
import {T,pi,clamp,smooth,group,box,ball,tube,lit,paint,sign,roll,mesh} from './model.js'
import {between,thrown} from './hvat.js'
const lerp=T.MathUtils.lerp
// Вывеска: просто название ларька, как в жизни. Меняется здесь.
const NAME='ГИТЛЕР'

export const shards=[0xe6f6ff,0xbfe6f5,0xffffff,0xd4202c]
export function vodka(g){
  const glass=new T.MeshStandardMaterial({color:0xd6f1fb,roughness:.05,metalness:.15,transparent:true,opacity:.55})
  tube(g,paint(0xc4e9f7,.1,.1),0,-.05,0,.1,.36);tube(g,glass,0,0,0,.13,.52);tube(g,glass,0,.32,0,.055,.14,.12);tube(g,glass,0,.45,0,.052,.14);tube(g,0xd4202c,0,.54,0,.062,.09)
  // Этикетка приклеена криво: водка палёная.
  const label=group(g,0,-.03,0);label.rotation.z=.09;tube(label,0xf8f8f4,0,0,0,.134,.27);for(const y of [-.12,.12])tube(label,0x1f4fa8,0,y,0,.136,.03)
  for(const s of [-1,1])roll(sign(label,'ВОДКА',0,0,s*.1365,.31,.14,'#c8141f','#f8f8f4'),.1365).rotation.y=s<0?pi:0
}
// turn(s) — с какой стороны окошко: зеркалится всё, кроме надписей.
function kiosk(all){
  const g=group(all)
  const tin=paint(0x2f7f78,.55,.25),trim=paint(0xe9e4d2,.6,.05),dark=paint(0x1c2028,.5,.2),shelf=paint(0x6a4a30,.8,0)
  box(g,tin,0,.46,0,2.5,.92,1.3,.03);box(g,tin,0,2.5,0,2.5,.3,1.3,.03);for(const x of [-1.17,1.17])box(g,tin,x,1.6,0,.16,1.6,1.3,.02);box(g,tin,0,1.6,-.6,2.4,1.6,.1)
  for(let j=0;j<9;j++)box(g,paint(0x276a64,.55,.25),-1.08+j*.27,.46,.655,.035,.8,.02)
  box(g,trim,0,.93,.67,2.56,.08,.14,.02);box(g,dark,0,2.7,.1,2.86,.1,1.7,.03)
  // Витрина: полки, товар, лампа и решётка. Справа окошко, через него подают.
  box(g,lit(0x8f6a35),0,1.65,-.53,2.2,1.4,.03);box(g,lit(0xfff0c0),0,2.3,.2,1.9,.05,.1)
  for(const y of [1.32,1.78])box(g,shelf,-.3,y,-.2,1.6,.05,.5)
  const goods=[0xd4202c,0xffc62b,0x2f9a4a,0x2b62d0,0xf07a1c,0xf4f4f0]
  for(let j=0;j<8;j++)box(g,goods[j%6],-1+j*.2,1.45,-.1,.13,.2,.12,.01)
  for(let j=0;j<7;j++){tube(g,0xcfeefa,-1+j*.22,1.95,-.1,.055,.26);tube(g,j%2?0xd4202c:0x1f4fa8,-1+j*.22,2.12,-.1,.025,.1)}
  for(let j=0;j<7;j++)tube(g,trim,-1.05+j*.235,1.64,.62,.016,1.34);for(const y of [1.3,1.75])box(g,trim,-.32,y,.62,1.5,.025,.025)
  box(g,trim,.78,1.62,.64,.62,.72,.05,.02);box(g,dark,.78,1.58,.665,.48,.5,.03);box(g,shelf,.78,1.27,.8,.62,.05,.34,.015)
  const open=sign(all,'ОТКРЫТО',.78,2.08,.68,.52,.13,'#d4202c','#fff8e6')
  // Ценник на витрине: по нему сразу понятно, что за водка.
  const offer=group(all,-.52,1.5,.66);offer.rotation.z=.07;sign(offer,'ВОДКА',0,.13,0,.86,.24,'#fff3cf','#d4202c');sign(offer,'0,99 €',0,-.11,0,.86,.26,'#d4202c','#ffd83a')
  // Полосатый козырёк и вывеска.
  for(let j=0;j<10;j++){const m=box(g,j%2?0xf4efe2:0xc62f2f,-1.17+j*.26,2.5,.92,.26,.04,.62);m.rotation.x=.42}
  box(g,dark,0,3.05,.5,2.5,.62,.12,.03);sign(all,NAME,0,3.05,.568,2.3,.5,'#fff3cf','#20466e')
  for(const x of [-.8,.8])box(g,dark,x,2.8,.4,.06,.2,.06)
  box(g,0xb98352,-1.5,.2,.4,.44,.4,.4,.02);box(g,0xa9713f,-1.46,.56,.38,.36,.32,.34,.02)
  // Лампочка над вывеской и рука продавца: высовывается из окошка с бутылкой.
  tube(g,dark,.95,3.42,.5,.03,.2);ball(g,lit(0xffd98a),.95,3.34,.56,.09)
  const hand=group(g,.78,1.52,.3),knit=paint(0x5b4636,.95,0),skin=paint(0xd99a78,.6,.02),sleeve=tube(hand,knit,0,0,.0,.125,.7);sleeve.rotation.x=pi/2;tube(hand,paint(0x3d2f25,.95,0),0,0,.36,.14,.09).rotation.x=pi/2
  ball(hand,skin,0,0,.52,.16,.14,.17);for(let j=0;j<4;j++)ball(hand,skin,.13,.09-j*.06,.58,.06,.035,.06)
  Object.assign(all.userData,{hand,turn(s){g.scale.x=s;open.position.x=s*.78;offer.position.x=-s*.52}})
}
// Не дальше стены: x ларька, если бойцу досталось место pos, а соперник в сторону s.
export const parkingOf=(pos,s)=>T.MathUtils.clamp(pos-s*2.2,-5.3,5.3)
export function yanchikActs(thing,s){
  const shop=thing(kiosk),{hand:seller,turn}=shop.userData,bottles=[1.8,1.6,2.1].map(k=>{const g=thing(vodka);g.userData.k=k;return g})
  const flights=bottles.map(thrown),FROM=new T.Vector3(),TO=new T.Vector3(),still=new T.Quaternion()
  let spot=0,shift=0 // где стоит ларёк и его окошко
  return {
    hide(){},
    mid(a,def,X,dist,aim,hand,other,first,pos,lips,show,grip){
      // Ларёк сбоку от неё, окошком к ней. В углу арены места нет: он за спиной, а окошко с другого края.
      if(first)flights.forEach(f=>f.forget())
      if(first){const x=parkingOf(pos,s),side=Math.abs(x-pos)<1.6?-s:s;spot=x;shift=x+side*.78;turn(side)}
      // Падает, приседает от удара и под конец уезжает вниз.
      const fall=clamp(a/.17),squash=a>.17?.13*Math.exp(-(a-.17)*13)*Math.cos((a-.17)*34):0,gone=smooth((a-def.dur+.24)/.24)
      shop.visible=a<def.dur;shop.position.set(spot,7*(1-fall*fall)-3.6*gone,-1.75);shop.scale.set(1+squash*.6,1-squash,1)
      const take=[.18,.44,.72],free=[.4,.6,.94]
      // Рука подаёт каждую бутылку и прячется обратно.
      const out=Math.max(...take.map((at,n)=>smooth((a-at+(n?.1:.03))/.05)*(1-smooth((a-at-.05)/.07))));seller.visible=out>.02;seller.position.z=.25+.72*out
      bottles.forEach((g,n)=>{
        const hit=def.hits[n][0];if(a<take[n]-(n?.05:.0)||a>=hit)return
        // Из окошка сразу в руку: первые две за горлышко, третью двумя ладонями, в замахе она запрокинута за голову.
        const w=smooth((a-take[n]-.01)/.05),u=clamp((a-free[n])/(hit-free[n])),back=.9*smooth((a-.77)/.08)*(1-smooth((a-.87)/.07))
        g.visible=true;g.scale.setScalar(g.userData.k)
        flights[n].go(g,n===2?()=>between(grip,g,{at:[0,-.02,0],lift:[-s*Math.sin(back),Math.cos(back),0]}):()=>grip[n?'L':'R'].put(g,.38),u,TO.set(X(dist-.2),[aim.head,aim.chest,aim.head+.1][n],.25),.4,-s*u*8.6)
        if(w<1){g.position.lerpVectors(FROM.set(shift,1.78,-.75),g.position,w);g.quaternion.slerpQuaternions(still,g.quaternion,w)}
      })
    }
  }
}
