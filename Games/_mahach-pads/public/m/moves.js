// Приёмы по ключевым кадрам. Здесь только числа: их читают и правила, и анимация.
//
// t       секунда от начала приёма, hold — сколько держать кадр, e — разгон к кадру ('in' резко, 'out' мягко)
// x y h   сдвиг тела вперёд, вверх и присед
// yaw lean  поворот корпуса и наклон (минус вперёд), nod look  голова
// turn roll оборот всего тела вокруг себя и сальто
// R L     ближний и дальний кулак [вперёд, вверх от пояса, к камере], rf lf  ближняя и дальняя стопа, rs ls  носок вверх
// Вместо числа можно цель: 'hit' (до соперника), 'head' 'chest' 'belly' 'shin' (высота на сопернике)
//
// hits: [секунда касания, урон]. wait: когда можно бить снова.
const same=(key,t)=>({...key,t})
const cross={x:1.02,yaw:.86,lean:-.2,h:-.1,R:['hit','chest',.08],L:[.34,.84,-.46],lf:[.6,0,-.24],nod:-.1}
const hook={x:1.0,yaw:-.56,lean:-.16,h:-.08,L:['hit','chest',.02],R:[.12,.72,.5],lf:[.62,0,-.24],look:.12}
const upper={x:.98,y:.12,h:.06,yaw:.74,lean:.08,R:['hit','head',.05],L:[.2,.6,-.48],lf:[.52,0,-.22],nod:.16}
const teep={x:.98,h:.03,yaw:.42,lean:.36,rf:['hit','belly',.06],rs:1.22,R:[.2,.5,.6],L:[.42,.9,-.42],nod:-.2}
const round={x:.94,h:.1,yaw:.94,lean:.5,rf:['hit','head',.04],rs:.66,R:[-.42,.42,.66],L:[.5,.74,-.4],nod:-.28,lf:[.1,0,-.1]}

export const moves={
  right:{hits:[[.14,2]],wait:.72,dur:.56,trail:'R',keys:[
    {t:.06,x:-.07,yaw:-.36,h:-.07,R:[.06,.6,.58]},{...cross,t:.14,e:'in',hold:.07}]},
  left:{hits:[[.15,2]],wait:.72,dur:.58,trail:'L',keys:[
    {t:.065,x:-.03,yaw:.36,h:-.08,L:[.36,.72,-.86]},{...hook,t:.15,e:'in',hold:.07}]},
  up:{hits:[[.15,2]],wait:.72,dur:.6,trail:'R',keys:[
    {t:.07,x:.16,h:-.24,yaw:-.22,lean:-.2,R:[.34,.1,.46]},{...upper,t:.15,e:'in',hold:.08}]},
  down:{hits:[[.17,2]],wait:.72,dur:.62,trail:'rf',keys:[
    {t:.075,x:.18,h:.02,lean:.1,yaw:.2,rf:[.22,.72,.3],rs:.3},{...teep,t:.17,e:'in',hold:.07}]},

  // Третий удар серии с разных сторон.
  right3:{hits:[[.24,5]],wait:.92,dur:.86,trail:'rf',big:true,keys:[
    {t:.1,x:.2,h:-.1,yaw:-.3,lean:-.06,rf:[-.3,.3,.7],R:[.3,.6,.5]},
    {t:.17,x:.6,h:.06,yaw:.5,lean:.24,rf:[.42,1.12,.78],rs:.4,R:[.1,.5,.64]},
    {...round,t:.24,e:'in',hold:.1},{t:.52,x:.5,rf:[.34,.7,.3],rs:.2,lean:.12}]},
  left3:{hits:[[.26,5]],wait:.92,dur:.86,trail:'L',big:true,keys:[
    {t:.08,x:.12,h:-.14,yaw:.4,turn:-.5,L:[.3,.7,-.4],R:[.3,.8,.4]},
    {t:.26,e:'in',x:1.0,h:-.02,yaw:-.3,turn:-6.283,lean:-.06,L:['hit','head',-.02],R:[-.3,.5,.5],hold:.1},
    {t:.52,turn:-6.283,x:.6},{t:.86,turn:-6.283}]},
  up3:{hits:[[.24,5]],wait:.98,dur:.94,trail:'R',big:true,keys:[
    {t:.12,x:.5,h:-.42,yaw:-.4,lean:-.32,R:[.3,-.06,.5],L:[.36,.72,-.4]},
    {...upper,t:.24,e:'in',x:1.02,y:.2,yaw:.9,turn:0},
    {t:.4,e:'out',x:1.0,y:.56,h:.04,yaw:1.1,turn:-3.1,lean:.1,R:[.3,1.6,.16],L:[-.1,.1,-.4],rf:[-.1,.5,.2],lf:[.24,.86,-.2],rs:-.7,ls:-.3},
    {t:.62,e:'in',x:.8,y:0,h:-.24,turn:-6.283,R:[.5,.5,.44]},{t:.94,turn:-6.283}]},
  down3:{hits:[[.26,5]],wait:.98,dur:.9,trail:'rf',big:true,keys:[
    {t:.12,x:.4,h:-.5,yaw:-.3,lean:-.3,turn:.5,R:[.5,.1,.5],L:[.3,.2,-.6],rf:[-.6,.1,.5]},
    {t:.26,e:'in',x:.86,h:-.62,turn:-6.283,lean:.2,rf:['hit','shin',.1],rs:.2,lf:[-.1,0,-.1],R:[-.3,-.1,.6],L:[.2,.5,-.5],hold:.09},
    {t:.5,x:.6,h:-.4,turn:-6.283},{t:.9,turn:-6.283}]},

  // Клинки. s — наклон лезвия в кулаке.
  slashR:{hits:[[.13,3]],wait:.62,dur:.54,trail:'blade',keys:[
    {t:.05,x:.1,h:.02,yaw:-.36,lean:.12,R:[-.16,1.36,.4],s:1.0},
    {t:.13,e:'in',x:.92,h:-.12,yaw:.72,lean:-.24,R:[.98,.72,.12],s:-1.36},
    {t:.21,e:'out',x:.94,h:-.17,yaw:.95,lean:-.28,R:[.72,.12,.0],s:-2.2}]},
  slashL:{hits:[[.13,3]],wait:.62,dur:.54,trail:'blade',keys:[
    {t:.05,x:.1,h:-.18,yaw:.5,lean:-.18,R:[.1,.08,.1],s:-2.5},
    {t:.13,e:'in',x:.92,h:-.02,yaw:.2,lean:-.02,R:[1.02,.84,.24],s:-1.24},
    {t:.21,e:'out',x:.92,h:.05,yaw:-.36,lean:.12,R:[.62,1.44,.5],s:.16}]},

  // Стенд: быстрый удар касанием
  jab:{hits:[[.09,1]],wait:.3,dur:.34,trail:'L',keys:[{t:.09,e:'in',x:.9,yaw:-.3,lean:-.16,h:-.06,L:['hit','head',-.08],R:[.24,.8,.44],lf:[.52,0,-.24],nod:-.08,hold:.04}]},

  // Ложный выпад на каждую верную стрелку, чтобы серия была видна до последнего нажатия.
  feint:{hits:[],wait:0,dur:.26,keys:[{t:.08,e:'out',x:.24,yaw:.3,lean:-.1,R:[1.1,.8,.24]}]},
  // Замах компьютера: его видно, поэтому удар можно успеть встретить блоком.
  windup:{hits:[],wait:0,dur:.9,keys:[{t:.14,e:'out',x:-.2,h:-.14,yaw:-.5,lean:.12,R:[-.1,.92,.62],L:[.62,.96,-.3],s:.9,hold:.6}]},
  feint2:{hits:[],wait:0,dur:.26,keys:[{t:.08,e:'out',x:.3,yaw:-.3,lean:-.1,L:[1.2,.92,-.2]}]}
}
// Комбинация со стрелок: два быстрых удара и добивающий по последней стрелке.
const flurry=(end,last,extra={})=>({hits:[[.1,2],[.24,2],[.42,4]],wait:.86,dur:.92,trail:last,big:true,keys:[
  {t:.04,x:.24,yaw:-.3,R:[.1,.6,.56]},{...cross,t:.1,e:'in',hold:.03},
  {t:.17,x:.94,yaw:.4,L:[.36,.7,-.7],R:[.4,.6,.4]},{...hook,t:.24,e:'in',hold:.03},
  {t:.33,x:.9,h:-.2,yaw:-.2,R:[.2,.2,.5],rf:[.1,.5,.6],...extra},{...end,t:.42,e:'in',hold:.1}]})
moves.flurryU=flurry({...upper,y:.3},'R',{rf:undefined})
moves.flurryR=flurry(round,'rf')
moves.flurryL=flurry({...cross,yaw:1.1,R:['hit','head',.06]},'R',{rf:undefined})

// Суперудары. Удар в сумме 18, у каждого героя свой рисунок.
Object.assign(moves,{
  // С опорой на перекладину и двумя ногами вперёд.
  pasha:{hits:[[.56,18]],wait:1.34,dur:1.3,trail:'rf',big:true,air:[.17,.54],keys:[
    {t:.12,x:.2,h:-.26,lean:-.34,L:'bar',R:[.4,.3,.5]},
    {t:.32,e:'out',x:.72,y:1.02,h:.04,lean:-.3,roll:-.5,L:'bar',R:[.1,.9,.6],rf:[-.4,.9,.44],lf:[-.2,1.0,.1],rs:-.6,ls:-.5},
    {t:.45,x:.98,y:1.36,roll:.5,lean:.1,L:[.1,.5,-.7],R:[-.2,.5,.7],rf:[.5,.95,.24],lf:[.5,.9,-.16],rs:.5,ls:.5},
    {t:.56,e:'in',x:1.12,y:.94,roll:.74,lean:.2,rf:['hit','head',.14],lf:['hit','head',-.14],rs:1.2,ls:1.2,R:[-.5,.8,.7],L:[-.3,.8,-.7],hold:.07},
    {t:.86,e:'in',x:.86,y:0,h:-.36,roll:0,lean:-.3,R:[.6,.2,.5],L:[.6,.3,-.5]}]},
  yulia:{hits:[[.16,8],[.46,10]],wait:1.12,dur:1.06,trail:'R',big:true,keys:[
    {t:.07,x:.1,h:-.2,yaw:.4,L:[.2,.6,-.7]},{...hook,t:.16,e:'in',turn:0,hold:.05},
    {t:.3,x:.7,h:-.3,yaw:-.5,turn:-2.4,R:[.1,.3,.6],L:[.3,.7,-.5]},
    {...cross,t:.46,e:'in',x:1.1,yaw:1.12,turn:-6.283,R:['hit','head',.04],L:[-.5,.6,-.6],hold:.12},
    {t:1.06,turn:-6.283}]},
  granny:{hits:[[.26,4],[.42,4],[.7,10]],wait:1.26,dur:1.2,trail:'pin',big:true,keys:[
    {t:.1,x:.1,h:-.18,yaw:-.5,turn:.6,R:[-.3,.8,.7],s:.3},
    {t:.26,e:'in',x:.8,turn:-6.283,yaw:.2,R:[1.0,.72,.3],L:[-.6,.7,-.5],s:-1.5},
    {t:.42,x:.96,turn:-12.566,yaw:.2,R:[1.0,.72,.3],L:[-.6,.7,-.5],s:-1.5},
    {t:.57,e:'out',x:.8,y:.56,turn:-12.566,yaw:-.2,lean:.3,R:[-.14,1.72,.24],L:[.1,1.56,-.1],s:.66,rf:[-.5,.6,.3],lf:[.3,.5,-.2]},
    {t:.7,e:'in',x:1.04,y:0,h:-.3,turn:-12.566,yaw:.66,lean:-.42,R:[.86,.6,.14],L:[.7,.52,-.1],s:-1.5,hold:.14},
    {t:1.2,turn:-12.566}]},
  hardhat:{hits:[[.6,18]],wait:1.3,dur:1.24,trail:'',big:true,cargo:.6,keys:[
    {t:.16,x:0,h:-.4,lean:-.3,yaw:.4,R:[.62,.1,.46],L:[.62,.1,-.46]},
    {t:.4,e:'out',x:.62,y:.66,h:.05,yaw:.5,lean:.3,R:[.12,1.62,.5],L:[.12,1.62,-.5],rf:[-.6,.7,.3],lf:[-.3,.8,-.2],rs:-.8,ls:-.6},
    {t:.5,x:.86,y:.7,yaw:.5,lean:.34,R:[.06,1.62,.5],L:[.06,1.62,-.5],rf:[-.6,.72,.3],lf:[-.3,.84,-.2],rs:-.8,ls:-.6},
    {t:.6,e:'in',x:1.06,y:.2,h:-.26,yaw:.56,lean:-.5,R:[1.18,.5,.46],L:[1.18,.5,-.46],hold:.16}]},
  voviko:{hits:[[.4,18]],wait:1.16,dur:1.1,trail:'rf',big:true,keys:[
    {t:.1,x:.06,h:-.34,yaw:-.4,lean:-.2,R:[-.2,.3,.6],L:[.3,.3,-.6]},
    {t:.26,e:'out',x:.62,y:.6,turn:-3.3,yaw:.2,roll:.1,rf:[.1,.8,.4],lf:[-.3,.5,-.2],ls:-.6,R:[-.5,.9,.5],L:[.4,.9,-.5]},
    {t:.4,e:'in',x:1.1,y:.58,turn:-6.283,yaw:.7,roll:.46,lean:.16,rf:['hit','head',.05],rs:1.05,lf:[-.42,.42,-.22],ls:-.7,R:[-.84,.7,.5],L:[.3,.96,-.5],hold:.1},
    {t:.72,e:'in',x:.8,y:0,h:-.3,turn:-6.283,roll:0,lean:-.2},{t:1.1,turn:-6.283}]}
})

// Как соперник принимает удар. Числа прибавляются к его позе, limp — насколько обмякли руки и ноги.
export const reacts={
  up:{dur:.5,keys:[{t:.05,e:'out',x:-.24,y:.07,lean:.34,nod:.62,limp:.4,hold:.03}]},
  down:{dur:.52,keys:[{t:.05,e:'out',x:-.3,h:-.13,lean:-.46,nod:-.42,limp:.45,hold:.05}]},
  right:{dur:.48,keys:[{t:.05,e:'out',x:-.26,yaw:.5,lean:.16,look:-.72,nod:.2,limp:.35,hold:.03}]},
  left:{dur:.48,keys:[{t:.05,e:'out',x:-.24,yaw:-.5,lean:.12,look:.72,nod:.16,limp:.35,hold:.03}]},
  slash:{dur:.44,keys:[{t:.05,e:'out',x:-.3,h:-.05,lean:.22,yaw:.24,nod:.2,limp:.3,hold:.03}]},
  block:{dur:.36,keys:[{t:.04,e:'out',x:-.2,h:-.07,lean:.08,hold:.04}]},
  clash:{dur:.5,keys:[{t:.07,e:'out',x:-.42,lean:.3,nod:.1,hold:.05}]},
  parried:{dur:1,keys:[{t:.1,e:'out',x:-.36,lean:.36,yaw:-.7,nod:.3,limp:.8,hold:.3},{t:.7,h:-.14,lean:-.16,nod:-.3,limp:.5}]},
  // Третьи удары серии закручивают, подбрасывают и подсекают.
  right3:{dur:.86,keys:[{t:.08,e:'out',x:-.3,look:-1,nod:.3,limp:.7},{t:.42,e:'out',x:-.62,turn:6.283,lean:.1,h:-.18,limp:.8},{t:.86,turn:6.283}]},
  left3:{dur:.86,keys:[{t:.08,e:'out',x:-.3,look:1,nod:.3,limp:.7},{t:.42,e:'out',x:-.62,turn:-6.283,lean:.1,h:-.18,limp:.8},{t:.86,turn:-6.283}]},
  up3:{dur:.94,keys:[{t:.2,e:'out',x:-.34,y:.62,roll:.5,nod:.6,limp:1},{t:.44,e:'in',x:-.58,y:0,roll:.12,h:-.36,nod:-.2,limp:.6},{t:.94}]},
  down3:{dur:.94,keys:[{t:.12,e:'out',x:-.1,y:.4,roll:-.9,limp:1},{t:.34,e:'in',x:-.28,y:-.24,roll:-1.1,limp:.9,hold:.1},{t:.94}]},
  // Суперудар: полёт, удар о землю и подъём.
  super:{dur:1.5,keys:[{t:.3,e:'out',x:-.62,y:1.2,roll:1.3,limp:1},{t:.62,e:'in',x:-1.0,y:'lie',roll:1.5,limp:1},{t:.7,e:'out',x:-1.06,y:'bounce',roll:1.6,limp:1},
    {t:.8,e:'in',x:-1.1,y:'lie',roll:1.52,limp:1,hold:.18},{t:1.24,e:'out',x:-.6,y:.1,h:-.34,roll:.1,limp:.3},{t:1.5}]},
  fall:{dur:99,keys:[{t:.34,e:'out',x:-.5,y:1.02,roll:1.1,nod:.4,limp:1},{t:.7,e:'in',x:-.9,y:'lie',roll:1.52,limp:1},{t:.82,e:'out',x:-.98,y:'bounce',roll:1.6,limp:1},
    {t:.94,e:'in',x:-1.04,y:'lie',roll:1.54,limp:1},{t:99,x:-1.04,y:'lie',roll:1.54,limp:1}]}
}

// Разворачиваем кадры в дорожки: у каждой величины свои точки, между ними пустые места держат стойку.
const marks=new Set(['t','e','hold'])
function compile(def){
  const tracks={}
  const put=(key,t)=>{
    for(const c in key){
      if(marks.has(c)||key[c]===undefined)continue
      ;(tracks[c]??=[{t:0,v:null,e:''}]).push({t,v:key[c],e:key.e||''})
    }
  }
  for(const key of def.keys){
    put(key,key.t)
    if(key.hold)put(same(key),key.t+key.hold)
  }
  for(const c in tracks)if(tracks[c].at(-1).t<def.dur)tracks[c].push({t:def.dur,v:null,e:''})
  def.tracks=tracks
}
for(const def of [...Object.values(moves),...Object.values(reacts)])compile(def)

const ease=(u,e)=>e==='in'?u*u*u*.75+u*.25:e==='out'?1-(1-u)**2.4:u*u*(3-2*u)
// Вызывает put(имя, откуда, куда, доля) для каждой дорожки в момент age.
export function sample(def,age,put){
  for(const c in def.tracks){
    const list=def.tracks[c]
    let j=1
    while(j<list.length&&list[j].t<=age)j++
    if(j===list.length){put(c,list[j-1].v,list[j-1].v,1);continue}
    const a=list[j-1],b=list[j]
    put(c,a.v,b.v,ease((age-a.t)/(b.t-a.t),b.e))
  }
}
